// One match: owns the fighters and systems, runs the rules of each mode, the referee and the win conditions.
import { EntranceDirector } from './Entrance.js';
import { pinFollowTick } from './Dives.js';
import { catchTopRope } from './RopeRecovery.js';
import { mash, holdStrength, holdGrip, aiMashK, pressK, person } from './Mash.js';
import { Emitter, RNG, clamp, sgn } from '../core/util.js';
import { BALANCE as B } from '../data/balance.js';
import { CHARACTERS } from '../data/characters.js';
import { resolveEntrance } from '../data/entrances.js';
import { Arena, ARENAS } from './arena.js';
import { Fighter, beginEnter, standUp } from './CharacterController.js';
import { PhysicsSystem } from './PhysicsSystem.js';
import { CombatSystem } from './CombatSystem.js';
import { StunSystem } from './StunSystem.js';
import { GrappleSystem } from './GrappleSystem.js';
import { WrestlingMoveSystem } from './WrestlingMoveSystem.js';
import { FinisherSystem } from './FinisherSystem.js';
import { AnimationSystem } from '../anim/AnimationSystem.js';
import { AIController } from './AIController.js';
import { PropSystem } from './Props.js';
import { ComboSystem } from './ComboSystem.js';
import { AuxSystem } from './AuxSystem.js';
import { SpecialRules, specialRules } from './SpecialRules.js';
import { MatchEvents } from './MatchEvents.js';
import { MOVES } from '../data/moves.js';

// a rumble or a battle royal is won by throwing people over the top rope: everybody in one must have a throw that does it
// in a grab slot (the base K or any of the others). The computer's wrestlers get one; a career's player equips their own.
export const isThrow = id => !!(MOVES[id] && (MOVES[id].tags || []).includes('ringout'));
export const hasThrow = mv => !!(mv && mv.front && Object.values(mv.front).some(isThrow));
const THROW_SLOTS = ['fk', 'q', 'e', 'r', 'd'];
const CASH_IN_FALLBACK = 30;
// a quick match's player gets it on →+K (the quick-match screen says so); the computer's wrestlers in an empty slot
function giveThrow(f) { if (!f.moves || !f.moves.front) return; const F = f.moves.front; if (f.ctrl === 'human') { if (F.f && isThrow(F.f)) return; for (const k in F) if (isThrow(F[k])) F[k] = null; F.f = 'ringOut'; return; } if (hasThrow(f.moves)) return; const s = THROW_SLOTS.find(k => !F[k]) || 'd'; F[s] = 'ringOut'; }

export const MODES = {
  single: { name: '싱글 매치', desc: '1대1. 상대의 체력을 0으로 만들면 KO 승리.', rules: { ko: true, pin: false, ringOut: 'count', time: 300 } },
  pin: { name: '핀폴 매치', desc: '다운된 상대를 S로 눌러 3카운트를 세면 승리. 체력이 0이 되어도 끝나지 않는다.', rules: { ko: false, pin: true, ringOut: 'count', time: 360 } },
  rumble: { name: '로얄럼블', desc: '순차 입장 · 톱로프 너머로 떨어지면 탈락 · 들어 던지기 필수', rules: { ko: false, pin: false, ringOut: 'elim', time: 0 } },
  tag: { name: '태그팀 매치', desc: '2대2. 자기 코너에서 S로 동료와 교대. KO 또는 핀폴로 승리.', rules: { ko: true, pin: true, ringOut: 'count', time: 420 } },
  royal: { name: '배틀로얄', desc: '모두가 처음부터 링에. KO 또는 톱로프 너머로 떨어지면 탈락.', rules: { ko: true, pin: false, ringOut: 'elim', time: 0 } },
  practice: { name: '연습 모드', desc: '상대 행동과 체력을 바꿔 가며 기술을 시험한다. 기록에 남지 않는다.', rules: { ko: false, pin: true, ringOut: 'none', time: 0 } },
  street: { name: '길거리 승부', desc: '링 없는 뒷골목. 쓰러뜨리면 끝.', rules: { ko: true, pin: false, ringOut: 'none', time: 240 } },
};

export class MatchManager extends Emitter {
  constructor(cfg) {
    super();
    this.cfg = cfg; this.mode = cfg.mode || 'single';
    const M = MODES[this.mode] || MODES.single;
    this.rules = Object.assign({}, M.rules, specialRules(cfg), cfg.rules || {});
    const ad = Object.assign({}, ARENAS[cfg.arena || 'hall'] || ARENAS.hall, cfg.arenaOver || {});   // arenaOver: a backdrop, a watcher in the stands
    this.arenaDef = ad; this.arena = new Arena(ad);
    if (!this.arena.hasRing) { this.rules.ringOut = 'none'; this.rules.climb = false; }
    this.seed = cfg.seed || (Date.now() & 0xffffff); this.rng = new RNG(this.seed);   // seed: kept for the streams of their own (Unyielding)
    this.physics = new PhysicsSystem(this); this.combat = new CombatSystem(this); this.stun = new StunSystem(this);
    this.grapple = new GrappleSystem(this); this.wrestle = new WrestlingMoveSystem(this); this.finisher = new FinisherSystem(this); this.anim = new AnimationSystem(this);
    this.fighters = []; this.links = []; this.queue = []; this.time = 0; this.clock = 0; this.phase = 'intro'; this.result = null;
    this.freeze = 0; this.slowT = 0; this.slowK = 1; this.hype = 25; this.pin = null; this.endT = 0; this.introT = 0;
    this.ref = { x: this.arena.mid, y: this.arena.matY, face: 1, act: 'watch', t: 0, count: 0, target: null, vx: 0, gait: 0, raise: null, distract: null };
    this.props = new PropSystem(this);
    this.combo = new ComboSystem(this);
    this.aux = new AuxSystem(this);
    this.special = new SpecialRules(this, cfg);
    this.events = new MatchEvents(this, cfg.events);
    this.practice = cfg.practice || null;
    this.log = []; this.faults = 0; this.stats = { finishers: 0, reversals: 0, counters: 0, moves: 0 };
    this.on('fault', () => this.faults++);
    // for 백 관장's word after a first match (world/coach.js): follow-ups, guards, finishers
    this.on('followUp', e => { if (e.a) e.a.follows = (e.a.follows || 0) + 1; }); this.on('block', e => { if (e.v) e.v.guards = (e.v.guards || 0) + 1; }); this.on('parry', e => { if (e.v) e.v.guards = (e.v.guards || 0) + 1; }); this.on('dodge', e => { if (e.f) e.f.guards = (e.f.guards || 0) + 1; }); this.on('finisherStart', e => { if (e.f) e.f.finUses = (e.f.finUses || 0) + 1; });
    this.on('finisherHit', e => { if (e.v) e.v.bigAt = this.time; });
    this.on('synergy', e => { if (e.v) e.v.bigAt = this.time; });
    this.on('overRope', e => this.onOverRope(e.f));
    if (cfg.cashIn) this.on('down', ({ f }) => { if (this.cfg.cashIn && f === this.cashInTarget && f.hp > 0) this.cashInPending = true; });
    // a downs match: the first to knock the other down N times wins (KO still ends it)
    if (this.rules.downs) this.on('down', e => { if (this.phase !== 'fight' || !e.f || e.f.eliminated) return; const w = e.a && e.a.isFoe(e.f) ? e.a : this.fighters.find(o => o.isFoe(e.f) && o.alive); if (e.f.downs >= this.rules.downs && w) this.end({ winner: w, loser: e.f, how: 'downs', team: w.team }); });
    // what last hurt somebody badly, for the 'finished with a finisher / a move' bonus
    this.on('finisherHit', e => { this.lastBig = { by: e.f, kind: 'finisher', t: this.time }; });
    this.on('release', e => { if (e.a && e.move && !(this.lastBig && this.lastBig.kind === 'finisher' && this.time - this.lastBig.t < .6)) this.lastBig = { by: e.a, kind: 'move', t: this.time, name: e.move.name }; });
    this.setup();
    if (cfg.cashIn) {
      this.cashInTarget = cfg.beltHolder && cfg.beltHolder !== 'player' ? this.fighters.find(f => f.charId === cfg.beltHolder) : this.human;
    }
  }
  // ---- creation ----
  addFighter(e, i, pos) {
    const c = typeof e.char === 'string' ? CHARACTERS[e.char] : e.char;
    const f = new Fighter(this, c, Object.assign({}, e, pos, { idx: this.fighters.length, team: e.team ?? i }));
    if (f.badStats) this.emit('fault', { f, why: 'stats', info: { keys: f.badStats } });   // put right already; reported so the tests see it
    if (f.ctrl === 'ai' || f.ctrl === 'dummy') f.ai = new AIController(f, e.difficulty || 'normal', this.rng);
    this.fighters.push(f);
    if (this.rules.ringOut === 'elim' && this.arena.hasRing && !(f.ctrl === 'human' && this.cfg.career)) giveThrow(f);
    this.anim.solo(f, 0);
    if (e.reverseTide) f.reverseTide = true;   // the player learned 역류 from 역조
    if (e.downed) f.downedAtStart = true;
    if (e.unmask) f.unmaskTo = e.unmask;   // (old) a mask off right after the entrance
    if (e.stages) f.stages = e.stages;   // 고동 · 심연: the look for each boss phase (SpecialRules.showStage)
    if (e.armed) this.props.attach(this.props.spawn(f.x, 0, { side: f.side, state: 'floor' }), f);
    return f;
  }
  setup() {
    const ar = this.arena, E = this.cfg.entrants || [];
    const L = ar.ropeL + 110, R = ar.ropeR - 110;
    if (this.mode === 'rumble') {
      const n = Math.min(B.rumbleStart, E.length);
      E.forEach((e, i) => { e.team = e.team != null ? e.team : i; });
      for (let i = 0; i < n; i++) this.addFighter(E[i], i, { x: i ? R : L, y: ar.matY, face: i ? -1 : 1, side: 'in' });
      this.queue = E.slice(n);
      this.nextEntry = this.cfg.interval || B.rumbleInterval;
      this.total = E.length;
    } else if (this.mode === 'tag') {
      // entrants: [p, partner, foe, foePartner]
      const spots = [{ x: L, face: 1 }, { x: ar.ropeL - 9, face: 1, apron: 1 }, { x: R, face: -1 }, { x: ar.ropeR + 9, face: -1, apron: 1 }];
      E.slice(0, 4).forEach((e, i) => {
        const s = spots[i], f = this.addFighter(Object.assign({}, e, { team: i < 2 ? 0 : 1 }), i, { x: s.x, y: ar.matY, face: s.face, side: s.apron ? 'out' : 'in' });
        f.legal = !s.apron;
        if (s.apron) { f.fsm.set('TAGWAIT', { force: true }); f.y = ar.matY; }
      });
      const F = this.fighters;
      if (F.length === 4) { F[0].partner = F[1]; F[1].partner = F[0]; F[2].partner = F[3]; F[3].partner = F[2]; }
    } else {
      const now = E.filter(e => !e.late), n = now.length;
      this.lateQ = E.filter(e => e.late).map(e => Object.assign({}, e, { idx0: E.indexOf(e) })); this.lateT = 0;
      const xs = n === 2 ? [L, R] : Array.from({ length: n }, (_, i) => ar.ropeL + 60 + (ar.ropeR - ar.ropeL - 120) * (n === 1 ? .5 : i / (n - 1)));
      now.forEach((e, i) => this.addFighter(e, E.indexOf(e), { x: xs[i], y: ar.matY, face: xs[i] < ar.mid ? 1 : -1, side: 'in', lane: n > 2 ? (i % 3) * 3 - 3 : 0 }));
    }
    for (const f of this.fighters) { if (f.st !== 'TAGWAIT') f.fsm.set('INTRO', { force: true }); }
    // the belt: worn by the champion until the bell, held by the referee during the match, the winner's after a title match
    if (this.cfg.beltHolder) { const h = this.cfg.beltHolder === 'player' ? this.fighters.find(f => f.ctrl === 'human') : this.fighters.find(f => f.charId === this.cfg.beltHolder); if (h) this.belt = { on: h, owner: h, title: !!this.cfg.title }; }
    if (!this.belt && this.cfg.beltVacant) this.belt = { on: 'ref', owner: null, title: true };   // a vacant title: the referee holds it from the start
    // somebody already beaten before the bell (the opponent 선항 레슬링's sailors knocked out of the ring)
    for (const f of this.fighters) if (f.downedAtStart) { f.side = 'out'; f.x = f.x < ar.mid ? ar.ropeL - 70 : ar.ropeR + 70; f.y = ar.floorY; f.set('KO', { force: true }); f.ragdoll(0, 0, 0); f.expr = 'ko'; f.exprT = 999; f.eliminated = true; f.outHow = 'ko'; f.outAt = 0; }
    // props bought for the match wait in the player's corner (outside the ring, or beside them on a floor with no ring)
    for (const P of this.cfg.props || []) { const h = this.fighters.find(f => f.ctrl === 'human') || this.fighters[0], left = h.x < ar.mid, x = ar.hasRing ? (left ? ar.ropeL - 48 : ar.ropeR + 48) : h.x + (left ? 60 : -60); const p = this.props.spawn(x, 0, { side: ar.hasRing ? 'out' : 'in', state: 'floor', kind: P.kind || 'chair' }); p.owned = P.id || P.kind; if (P.uses != null) p.uses = P.uses; }
    if (this.cfg.playerCashIn && !this.cfg.skipIntro) {
      const h = this.human, others = this.fighters.filter(f => f !== h);
      h.hidden = h.guest = true;
      this.phase = 'fight';
      this.rules.ko = this.rules.pin = false;
      for (let i = 0; i < others.length; i++) {
        const f = others[i];
        f.x = ar.mid + (i === 0 ? -30 : 30); f.face = i === 0 ? 1 : -1;
        f.set('IDLE', { force: true });
      }
      this.cashInWarmup = { t: 0, h };
    } else if (this.cfg.skipIntro) {
      if (this.approvePlayerCashIn()) this.beginFight(true);
    }
    // entrances: singles in a ring (a cage match starts with both already inside)
    else if (this.cfg.entrances && this.arena.hasRing && this.fighters.length === 2 && !['cage', 'cell'].includes(this.cfg.special)) this.entrance = new EntranceDirector(this, this.cfg.entrances);
  }
  get human() { return this.fighters.find(f => f.ctrl === 'human' && (f.legal || this.mode !== 'tag')) || this.fighters.find(f => f.ctrl === 'human'); }
  // before the bell the champion hands the belt to the referee
  beltToRef() { if (this.belt && this.belt.on !== 'ref') { this.belt.on = 'ref'; this.emit('beltRef', { f: this.belt.owner }); } }
  beginFight(instant) {
    if (this.entrance && !this.entrance.done) this.entrance.skipAll();
    this.phase = instant ? 'fight' : 'ready'; this.introT = 0;
    this.beltToRef();
    for (const f of this.fighters) if (f.st === 'INTRO') f.set('IDLE', { force: true });
    if (instant) this.emit('bell', { start: true });
  }
  // ---- feedback hooks ----
  hitstop(s) { this.freeze = Math.max(this.freeze, Math.min(.2, s)); }
  slowmo(k, t) { this.slowK = Math.min(this.slowK, k); this.slowT = Math.max(this.slowT, t); }
  addHype(v) { this.hype = clamp(this.hype + v, 0, 100); if (this.hype > (this.peakHype || 0)) this.peakHype = this.hype; }
  // ---- per frame ----
  update(dtReal) {
    dtReal = Math.min(dtReal, 1 / 20);
    if (this.freeze > 0) { this.freeze -= dtReal; this.emit('frozen', dtReal); this.anim.update(0); return; }
    if (this.slowT > 0) { this.slowT -= dtReal; if (this.slowT <= 0) this.slowK = 1; }
    const dt = dtReal * this.slowK;
    this.time += dt;
    this.arena.update(dt);
    if (this.cashInShow) {
      this.tickCashIn(dt);
      this.anim.update(dt);
      return;
    }
    if (this.phase === 'intro' || this.phase === 'ready') this.introTick(dt);
    if (this.phase === 'fight' && !this.cashInShow && !this.cashInWarmup) { this.clock += dt; this.hype = Math.max(10, this.hype - dt * .8); }
    for (const f of this.fighters) {
      if (f.gone || this.cashInWarmup?.h === f) continue;
      if (this.entrance && this.entrance.drives(f)) this.entrance.drive(f, dt);
      else if (this.quake || this.storyHold) this.blankIntent(f);   // the ship lurches / a story moment: nobody acts
      else if (f.ai && (this.phase === 'fight' || f.st === 'INTRO')) f.ai.update(dt);
      else if ((f.ctrl !== 'human' && f.ctrl !== 'remote') || this.phase !== 'fight') this.blankIntent(f);
      if (this.practice && f.ctrl !== 'human') this.practiceTick(f, dt);
      f.tick(dt);
    }
    this.grapple.update(dt);
    this.wrestle.update(dt);
    this.physics.update(dt);
    this.props.update(dt);
    this.events.update(dt);
    this.special.update(dt);
    this.combat.update();
    for (const f of this.fighters) if (f.pinFollow) pinFollowTick(this, f, dt);   // the crossbody's and the moonsault's pin
    this.stun.update(dt);
    if (this.cashInWarmup) this.tickCashInWarmup(dt);
    if (this.cfg.cashIn && (this.cashInPending || this.cfg.cashIn.guaranteed && this.clock >= CASH_IN_FALLBACK)) {
      this.joinCashIn();
      if (this.cashInShow) { this.anim.update(dt); return; }
    }
    if (this.pin) this.pinTick(dt);
    if (this.phase === 'fight' && this.rules.ko && !this.practice) {
      for (const f of this.fighters) {
        if (this.phase !== 'fight') break;
        if (f.alive && f.hp <= 0 && !f.link && !f.abyss) this.onZeroHp(f, f.koPending || f.lastHitBy);
      }
    }
    this.rulesTick(dt);
    if (this.quake) this.quakeTick(dt);
    if (this.cfg.exhibition) this.exhibitionTick(dt);
    if (this.special.iron) this.ironTick(dt);
    this.refTick(dt);
    this.anim.update(dt);
    this.props.follow();
    // keep broken numbers from spreading: report once and put the body back together
    for (const f of this.fighters) {
      // HP, stun or gauge that stopped being a number: the bar would go blank, nothing could lower it and the computer
      // would lose its target. Back to the last good value (a full gauge if there never was one)
      if (!Number.isFinite(f.hp) || !Number.isFinite(f.stun) || !Number.isFinite(f.fin)) {
        this.emit('fault', { f, why: 'numbers', info: { hp: f.hp, stun: f.stun, fin: f.fin, st: f.st } });
        if (!Number.isFinite(f.hp)) f.hp = Number.isFinite(f.okHp) ? f.okHp : f.maxHp;
        if (!Number.isFinite(f.stun)) f.stun = Number.isFinite(f.okStun) ? f.okStun : f.maxStun;
        if (!Number.isFinite(f.fin)) f.fin = 0;
      }
      f.okHp = f.hp; f.okStun = f.stun;
      const P = f.joints.p;
      let bad = false;
      for (let i = 0; i < P.length; i++) if (!Number.isFinite(P[i])) { bad = true; break; }
      if (bad) { this.emit('fault', { f, why: 'joints', info: { st: f.st, prev: f.fsm.prev, rag: !!f.rag, link: f.link && f.link.kind, move: f.link && f.link.move && f.link.move.id, clip: f.clipName, hs: f.hsKind, x: f.x, y: f.y } }); f.rag = null; f.blend = null; if (!f.link) { f.x = Number.isFinite(f.x) ? f.x : this.arena.mid; f.y = this.arena.ground(f.x, f.y, f.side); this.anim.solo(f, 0); } }
    }
  }
  blankIntent(f) { const I = f.intent; I.mx = 0; I.up = I.down = I.downEdge = I.jump = I.atk = I.grab = I.dodge = I.fin = I.aux = false; I.slot = null; }
  introTick(dt) {
    if (this.entrance && !this.entrance.done) { if (this.phase === 'intro') this.entrance.update(dt); else this.entrance.skipAll(); }   // the bell never rings on somebody still in the aisle
    if (this.phase === 'intro' && this.cfg.claimPlayerCashIn && this.entrance?.done && !this.cashInRequested) {
      this.cashInRequested = true;
      this.introT = (this.cfg.introTime || 3.2) - .6;
      this.emit('cashInRequest', { f: this.human });
    }
    this.introT += dt;
    if (this.phase === 'intro' && this.introT > (this.cfg.introTime || 3.2) && !this.holdIntro && !this.holdPreTalk) {
      if (!this.approvePlayerCashIn()) return;
      this.phase = 'ready'; this.introT = 0; this.beltToRef(); this.emit('ready', {});
    }
    if (this.phase === 'ready' && this.introT > 1.3) { this.phase = 'fight'; for (const f of this.fighters) if (f.st === 'INTRO') f.set('IDLE', { force: true }); this.emit('bell', { start: true }); }
  }
  approvePlayerCashIn() {
    const claim = this.cfg.claimPlayerCashIn;
    if (!claim) return true;
    this.cfg.claimPlayerCashIn = null;
    if (!claim()) { this.end({ draw: true, how: 'nocontest', team: null, invalidCashIn: true }); return false; }
    this.playerCashInApproved = true;
    this.emit('cashIn', { f: this.human });
    return true;
  }
  practiceTick(f, dt) {
    const P = this.practice;
    if (P.infinite) { f.hp = Math.max(f.hp, f.maxHp * .05); if (f.st === 'IDLE' && f.t > 1) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * dt * .5); }
    if (P.stunLock) f.stun = Math.min(f.stun, f.maxStun * .02 + (f.st === 'DOWN' ? 0 : f.stun));
    const h = this.human;
    if (P.fullFin && h) h.fin = B.finMax;
    void dt;
  }
  // S pressed on the ground: pin, tag, or nothing.
  contextS(f, I) {
    const ar = this.arena;
    if (this.rules.pin && f.side === 'in') {
      const v = f.nearestFoe(58, o => o.st === 'DOWN' && !o.rag && o.side === 'in' && (!this.mode === 'tag' || o.legal));
      if (v && !this.pin && !(this.mode === 'tag' && !v.legal)) { this.startPin(f, v); return true; }
    }
    if (this.mode === 'tag' && f.legal && f.partner && f.partner.st === 'TAGWAIT') {
      const cx = f.team === 0 ? ar.ropeL : ar.ropeR;
      if (Math.abs(f.x - cx) < B.tagRange) { this.tag(f); return true; }
    }
    void I;
    return false;
  }
  // ---- pinfall ----
  startPin(a, v, o = {}) {
    if (v.abyss) return;   // under the ring until the floor closes (심해 낙하)
    if (!a.set('PIN', { force: !!o.follow && a.fsm.is('IDLE', 'MOVE', 'GUARD', 'GET_UP', 'WRESTLING_MOVE', 'COUNTER', 'HITSTUN') })) return;
    a.gettingUp = null;
    v.set('PINNED', { force: true });
    a.face = sgn(v.x - a.x) || a.face; a.x = v.x - a.face * 34; a.vx = 0;
    if (this.arena.deck) { const s = this.arena.deck.pinSpot(v, a.face, 34); a.x = s.x; a.face = s.face; }   // the collapsing deck: never over a hole
    v.pinTries = (v.pinTries || 0) + 1;
    // how hard it is to kick out: the damage of the last five seconds, all the damage taken so far, and a finisher or a
    // chain landed just before (a roll-up or a small package on a fresh foe is a gamble, not a sure thing)
    const now = this.time, log = v.dmgLog || [];
    let recent = 0; for (let i = 0; i < log.length; i += 2) if (now - log[i] <= 5) recent += log[i + 1];
    const total = Math.min(1, v.dmgTaken / Math.max(1, v.maxHp)), big = v.bigAt != null && now - v.bigAt <= B.pinBigWindow;
    const need = (B.pinBase + B.pinTotal * total + B.pinRecent * Math.min(B.pinRecentCap, recent / Math.max(1, v.maxHp)) + (big ? B.pinBig : 0) + (v.hp <= 0 ? B.pinSpent : 0) + B.pinPerTry * (v.pinTries - 1)) * (1 + ((o.bonus || 1) - 1) * B.pinFollowK) * (person(v) ? B.pinPersonK : 1);   // a person pinned: a little less (2026-12-06)
    this.pin = { a, v, t: 0, count: 0, next: o.quick ? .4 : .55, kick: 0, need, struggle: 0, bonus: o.bonus || 1, pressure: clamp((need - 30) / 150, 0, 1), big };
    a.pin = v.pin = this.pin;
    this.ref.act = 'count'; this.ref.target = v;
    if (v.ai) { const S = holdStrength(a, v, { big: this.pin.bonus >= 1.3 || this.pin.big, pin: true }); this.pin.rateK = holdGrip(S) * (.7 + .3 * v.stats.down) * (1 - .25 * S); v.ai.onPinned(this.pin); }   // rateK: what a press is worth here, for the computer's timing
    if (o.bonus > 1) this.emit('pinBonus', { a, v, bonus: o.bonus });
    this.emit('pin', { a, v });
  }
  pinControl(a, I, dt) {
    const p = this.pin;
    if (!p || p.a !== a) { a.set('IDLE', { force: true }); return; }
    if (a.consume('dodge') || a.consume('grab')) this.breakPin('let');
    void I; void dt;
  }
  pinTick(dt) {
    const p = this.pin, { a, v } = p;
    p.t += dt;
    // a pin counts in the ring only: one who goes through a hole in the deck (or off it) is out of it
    if (!a.alive || !v.alive || a.st !== 'PIN' || v.st !== 'PINNED' || a.side !== 'in' || v.side !== 'in') { this.breakPin('state'); return; }
    const S = holdStrength(a, v, { big: p.bonus >= 1.3 || p.big, pin: true });
    let n = mash(v, dt, S) * pressK(v);
    if (v.ai) n += v.ai.pinMash(p, dt) * aiMashK(v);
    n *= holdGrip(S);
    p.kick += n * B.pinMash * (.7 + .3 * v.stats.down) - dt * 6;
    p.kick = Math.max(0, p.kick);
    p.struggle = Math.max(0, p.struggle - dt * 4) + n * .35;
    if (p.kick >= p.need) { this.emit('kickout', { a, v, count: p.count }); this.breakPin('kickout'); return; }
    if (p.t >= p.next) {
      p.count++; p.next += B.pinStep;
      this.emit('count', { n: p.count, pin: true, a, v });
      if (p.count >= 3) { if (this.cfg.tutorial) this.breakPin('tut'); else this.end({ winner: a, loser: v, how: 'pin', team: a.team }); }   // (the basics: the three is heard, the practice goes on)
    }
  }
  breakPin(why) {
    const p = this.pin;
    if (!p) return;
    this.pin = null; p.a.pin = p.v.pin = null;
    this.ref.act = 'watch'; this.ref.target = null;
    if (this.arena.deck) this.arena.deck.settle(p.a, p.v);   // the collapsing deck: off the edge of a hole, back onto the floor
    if (this.phase === 'end') return;
    const { a, v } = p;
    if (v.alive && v.st === 'PINNED') {
      const rest = v.strongDown ? v.downTime - (v.downClock || 0) - p.t : 0;
      v.strongDown = rest > 0;
      if (!v.strongDown) v.stun = Math.max(v.stun, v.maxStun * .3);
      v.downClock = 0; v.downTime = v.strongDown ? rest : why === 'kickout' ? .25 : .5;
      v.set('DOWN', { force: true }); v.grabImm = 60; v.postMove = true;
    }
    if (a.alive && a.st === 'PIN') { a.lieClip = 'downProne'; standUp(a, 0, 'downProne'); a.inv = .3; if (why === 'kickout') a.vx = -a.face * 40; }
    if (this.arena.deck) this.arena.deck.settle(a, v);   // (nor shoved off the edge by the kick-out)
    this.emit('pinBreak', { a, v, why });
  }
  // ---- tag team ----
  tag(f) {
    const p = f.partner, ar = this.arena;
    f.legal = false; p.legal = true; p.legalAt = this.time;
    if (f.ctrl === 'human') { p.ctrl = 'human'; f.ctrl = 'ai'; if (!f.ai) f.ai = new AIController(f, 'normal', this.rng); p.ai = null; }
    else if (p.ctrl === 'ai' && !p.ai) p.ai = new AIController(p, this.cfg.entrants[p.idx].difficulty || 'normal', this.rng);
    f.exitTo = 'apron';
    f.enter = { x0: f.x, y0: f.y, x1: f.team === 0 ? ar.ropeL - 9 : ar.ropeR + 9, left: f.team === 0 };
    f.set('EXIT_RING', { force: true });
    p.inv = .8;
    beginEnter(p);
    p.wantTag = false;
    this.addHype(10);
    this.emit('tag', { f, p });
  }
  // ---- rules ----
  koAllowed() { return !!this.rules.ko; }
  onZeroHp(v, a) {
    if (this.phase === 'end') return;
    if (this.practice) { v.hp = this.practice.infinite ? v.maxHp * .05 : 0; return; }
    if (!this.rules.ko) { v.hp = 0; return; }
    if (v.link) { v.koPending = a; return; }
    v.koPending = null;
    if (v.rag && (v.st === 'HITSTUN' || v.st === 'DOWN')) { v.set('KO', { force: true }); v.koBy = a; this.afterKO(v, a); return; }
    this.knockOut(v, a, (a ? sgn(v.x - a.x) : 1) * 140, -160, 3);
  }
  knockOut(v, a, vx, vy, spin) {
    if (v.st === 'KO') return;
    if (v.link) { v.koPending = a; return; }
    v.set('KO', { force: true });
    if (!v.rag) v.ragdoll(vx, vy, spin);
    v.koBy = a;
    this.afterKO(v, a);
  }
  afterKO(v, a) {
    v.expr = 'ko'; v.exprT = 99;
    this.emit('ko', { v, a });
    if (a) a.kills++;
    if (a?.guest && a.charId === this.runIn?.who && this.runIn.special && v === this.human) {
      this.end({ winner: a, loser: v, how: 'ko', team: a.team, revengeRunIn: a.charId });
      return;
    }
    if (this.mode === 'royal' || this.mode === 'tag' && false) this.eliminate(v, 'ko');
    this.checkWin();
  }
  eliminate(f, how) {
    if (f.eliminated) return;
    f.eliminated = true; f.outHow = how; f.outAt = this.clock;
    if (f.st !== 'KO') f.set('OUT', { force: true });
    if (f.lastHitBy && f.lastHitBy !== f) f.lastHitBy.kills++;
    if (f.link) { if (f.link.kind === 'hold') this.grapple.breakLink(f.link, 'out'); }
    this.emit('eliminated', { f, how, left: this.alive().length });
    this.checkWin();
  }
  alive() { return this.fighters.filter(f => !f.guest && !f.eliminated && f.st !== 'KO'); }
  rulesTick(dt) {
    const ar = this.arena;
    for (const f of this.fighters) {
      if (f.gone) continue;
      // over the top rope and onto the floor
      if (ar.hasRing && f.side === 'out' && !f.eliminated && this.phase === 'fight') {
        const onFloor = f.y >= ar.floorY - 2 && (f.ground || (f.rag && f.rag.ground));
        if (this.rules.ringOut === 'elim' && onFloor && f.wasIn && f.st !== 'ENTER_RING' && f.st !== 'TAGWAIT') { f.ringOuts++; this.eliminate(f, 'ringout'); continue; }
        // (held in a grapple out there, the count waits for them: the one holding them is still counted, 2026-12-04)
        if (this.rules.ringOut === 'count' && onFloor && (this.mode !== 'practice' || this.tutCount) && f.st !== 'TAGWAIT' && f.st !== 'GRABBED' && (this.mode !== 'tag' || f.legal)) {
          f.outCount += dt / B.countStep;
          if (Math.floor(f.outCount) !== Math.floor(f.outCount - dt / B.countStep)) this.emit('count', { n: Math.floor(f.outCount), out: true, f });
          if (f.outCount >= B.countMax) this.countOut(f);
        }
      } else if (f.side === 'in') { f.outCount = Math.max(0, f.outCount - dt * (this.special && this.special.multi ? B.outBackMulti : 4)); f.wasIn = true; }   // (falls, the iron man: slowly, B.outBackMulti)
      // a ragdoll flying over the ropes may grab the top rope
      if (f.ropeChance > 0) { f.ropeChance -= dt; if (f.rag && f.has('dodge') && f.hp > 0) { f.ropeChance = 0; this.toHang(f); } else if (f.rag && f.hangRoll) { f.ropeChance = 0; this.toHang(f); } }
    }
    // a late entrant runs in after its time, or as soon as one of its team goes down
    if (this.lateQ && this.lateQ.length && this.phase === 'fight') {
      this.lateT += dt;
      const e = this.lateQ[0];
      if (this.lateT >= e.late || this.fighters.some(f => f.team === e.team && f.st === 'KO') || (e.lateHp && this.fighters.some(f => f.team === e.team && f.alive && f.boss && f.hp < f.maxHp * e.lateHp))) this.lateEntry();
    }
    // rumble entries
    if (this.mode === 'rumble' && this.phase === 'fight' && this.queue.length) {
      this.nextEntry -= dt;
      const inRing = this.alive().length;
      if (this.nextEntry <= 0 && inRing < B.rumbleMaxInRing || inRing < 2) { this.nextEntry = this.cfg.interval || B.rumbleInterval; this.rumbleEntry(); }
    }
    // tag partners heal on the apron
    if (this.mode === 'tag') for (const f of this.fighters) if (f.st === 'TAGWAIT' && f.alive) {
      const cap = f.maxHp * (1 - B.tagMaxHeal * 0) - 0;
      f.hp = Math.min(cap, f.hp + B.tagHeal * dt * (f.hp < f.maxHp * .5 ? 1.3 : 1) * .5);
      if (f.regenDelay <= 0) f.stun = Math.min(f.maxStun, f.stun + B.tagStun * dt);
      const mate = f.partner;
      f.wantTag = mate && mate.legal && mate.alive && Math.abs(mate.x - f.x) < 90;
    }
    if (this.rules.time && this.phase === 'fight' && this.clock >= this.rules.time) this.timeUp();
    // last two standing who cannot finish each other: the referee calls it after a long stalemate
    if ((this.mode === 'rumble' || this.mode === 'royal') && this.phase === 'fight' && !this.queue.length && this.alive().length === 2) {
      this.stalemate = (this.stalemate || 0) + dt;
      if (this.stalemate > 100) { const [x, y] = this.alive(), sc = f => f.hp / f.maxHp * 2 + Math.max(0, f.stun) / f.maxStun - f.downs * .02; const w = sc(x) >= sc(y) ? x : y; this.end({ winner: w, loser: w === x ? y : x, how: 'decision', team: w.team }); }
    } else this.stalemate = 0;
  }
  toHang(f) {
    catchTopRope(f);
  }
  onOverRope(f) { if (this.rules.ringOut === 'elim' && f.rag && !f.eliminated) { f.ropeChance = .32; f.hangRoll = !!(f.ai && f.ctrl !== 'dummy' && f.ai.wantsHang()); } }
  lateEntry() {
    const e = this.lateQ.shift(), ar = this.arena, h = this.human;
    const left = h ? h.x > ar.mid : this.rng.chance(.5);   // from the far side of the player
    const f = this.addFighter(e, e.idx0, { x: left ? (ar.hasRing ? ar.ropeL + 30 : ar.x0 + 24) : (ar.hasRing ? ar.ropeR - 30 : ar.x1 - 24), y: ar.matY, face: left ? 1 : -1, side: 'in', lane: 0 });
    f.inv = 1; f.fsm.set('IDLE', { force: true });
    this.emit('lateEntry', { f });
  }
  joinCashIn() {
    const offer = this.cfg.cashIn, champion = this.cashInTarget;
    if (!offer || this.phase !== 'fight' || this.quake || this.storyHold || this.runIn || this.pin || this.links.length || !champion?.alive || champion.hp <= 0) return;   // never in the middle of a move or a hold (the show freezes the ring)
    const active = this.alive();
    if (active.length !== 2 || active.some(f => f.hp <= 0)) return;
    this.cashInPending = false;
    this.cfg.cashIn = null;
    const ar = this.arena, left = champion.x > ar.mid, home = left ? ar.x0 + 25 : ar.x1 - 25;
    const team = Math.max(...this.fighters.map(f => f.team)) + 1;
    const f = this.addFighter({ ...offer.entrant, ctrl: 'script', guest: true, team }, this.fighters.length, { x: home, y: ar.floorY, face: left ? 1 : -1, side: 'out' });
    f.set('MOVE', { force: true });
    this.storyHold = true;
    this.cashInShow = { f, offer, left, home, t: 0 };
    this.emit('cashInEntrance', { f, theme: resolveEntrance(f.charId).theme });
  }
  tickCashIn(dt) {
    const C = this.cashInShow, ar = this.arena, { f, offer, left } = C;
    C.t += dt;
    const apron = left ? ar.ropeL - ar.apron - 18 : ar.ropeR + ar.apron + 18;
    f.x = C.home + (apron - C.home) * clamp(C.t / 1.15, 0, 1);
    f.vx = C.t < 1.15 ? (apron - C.home) / 1.15 : 0;
    if (C.t >= 1.15 && !C.requested) {
      C.requested = true;
      this.emit('cashInRequest', { f });
    }
    if (C.t < 1.7 && this.phase === 'fight') return;
    this.cashInShow = null;
    this.storyHold = false;
    if (this.phase !== 'fight' || !offer.claim()) { f.hidden = f.gone = true; this.emit('cashInCancelled', { f }); return; }
    f.x = left ? ar.ropeL + 28 : ar.ropeR - 28; f.y = ar.matY; f.side = 'in'; f.ground = true;
    f.set('IDLE', { force: true });
    f.guest = false; f.ctrl = 'ai'; f.ai = new AIController(f, offer.entrant.difficulty, this.rng);
    this.cashIn = f.charId;
    Object.assign(this.rules, { ko: true, pin: true, ringOut: 'none' });
    this.cfg.title = '머니 인 더 뱅크 · 3인 챔피언십 매치';
    if (this.belt) this.belt.title = true;
    this.addHype(20);
    this.emit('cashIn', { f });
  }
  tickCashInWarmup(dt) {
    const C = this.cashInWarmup;
    C.t += dt;
    if (C.t < 2.3 || this.links.length && C.t < 5) return;
    if (this.links.length) {
      for (const L of this.links.slice()) {
        if (L.kind === 'hold') this.grapple.breakLink(L, 'timeout');
        else if (L.kind === 'move') this.wrestle.cancel(L, 'cash-in');
      }
    }
    for (const f of this.fighters) {
      if (f === C.h) continue;
      if (f.atk) f.set(f.ground ? 'IDLE' : 'FALL', { force: true });
      f.clearBuf();
    }
    C.h.guest = false;
    this.cashInWarmup = null;
    Object.assign(this.rules, { ko: true, pin: true, ringOut: 'none' });
    this.phase = 'intro'; this.introT = 0;
    this.entrance = new EntranceDirector(this, this.cfg.entrances);
  }
  rumbleEntry() {
    const e = this.queue.shift(), ar = this.arena;
    const left = this.rng.chance(.5);
    const f = this.addFighter(e, this.fighters.length, { x: left ? ar.x0 + 30 : ar.x1 - 30, y: ar.floorY, face: left ? 1 : -1, side: 'out' });
    f.inv = 1.5;
    f.fsm.set('IDLE', { force: true });
    f.entering = { left, t: 0 };
    this.emit('entry', { f, left: this.queue.length });
  }
  countOut(f) {
    if (this.phase === 'end') return;
    const foes = this.fighters.filter(o => o.isFoe(f) && !o.eliminated && o.st !== 'KO');
    const inside = foes.filter(o => o.side === 'in');
    if (!inside.length && foes.every(o => o.outCount >= B.countMax - .05)) { this.end({ draw: true, how: 'double countout' }); return; }
    const w = inside[0] || foes[0];
    this.end({ winner: w, loser: f, how: 'countout', team: w ? w.team : null });
  }
  timeUp() {
    if (this.special && this.special.onTimeUp()) return;
    // decision: health percentage
    const teams = new Map();
    for (const f of this.fighters) { const t = teams.get(f.team) || { s: 0, f }; t.s += f.eliminated ? 0 : f.hp / f.maxHp; teams.set(f.team, t); }
    const list = [...teams.values()].sort((a, b) => b.s - a.s);
    if (list.length < 2 || Math.abs(list[0].s - list[1].s) < .04) { this.end({ draw: true, how: 'time' }); return; }
    const w = list[0].f;
    this.end({ winner: w, loser: list[1].f, how: 'decision', team: w.team });
  }
  checkWin() {
    if (this.phase === 'end' || this.practice) return;
    if (this.mode === 'tag') {
      for (const f of this.fighters) if (f.st === 'KO' && f.legal) { const w = this.fighters.find(o => o.team !== f.team && o.legal) || this.fighters.find(o => o.team !== f.team); this.end({ winner: w, loser: f, how: 'ko', team: w.team }); return; }
      return;
    }
    const alive = this.alive();
    if (this.mode === 'rumble' && this.queue.length) return;
    const teams = new Set(alive.map(f => f.team));
    // a boss whose crew only came to help (해무): the boss down is the end, whoever of the crew is still up or still to come
    if (this.cfg.bossDownWins) { const b = this.fighters.find(f => f.boss && f.st === 'KO'), w = b && alive.find(f => f.team !== b.team); if (w) { this.end({ winner: w, loser: b, how: 'ko', team: w.team }); return; } }
    if (teams.size <= 1 && this.lateQ && this.lateQ.some(e => !teams.has(e.team))) { this.lateEntry(); return; }   // their last hope runs in
    if (teams.size <= 1) {
      const w = alive[0] || null, loser = this.fighters.filter(f => f !== w).sort((a, b) => (b.outAt || 9999) - (a.outAt || 9999))[0];
      const how = loser ? (loser.st === 'KO' ? 'ko' : loser.outHow || 'ko') : 'ko';
      this.end({ winner: w, loser, how, team: w ? w.team : null });
    }
  }
  end(r) {
    if (this.phase === 'end') return;
    if (this.special && this.special.onEnd(r)) return;   // best of three falls / iron man: the match goes on
    if (this.cfg.playerCashIn && !this.playerCashInApproved) r.invalidCashIn = true;
    if (this.cashIn) r.cashIn = this.cashIn;
    r.hype = Math.round(this.peakHype || this.hype);   // how hot it got (a champion's defense: the belt's standing)
    this.phase = 'end'; this.result = r; this.endT = 0;
    const lb = this.lastBig;
    if (r.winner && (r.how === 'ko' || r.how === 'pin') && lb && lb.by && lb.by.team === r.winner.team && this.time - lb.t < 9) r.finishBy = lb.kind;
    if (this.pin) this.breakPin('end');
    this.slowmo(.3, 1.3);
    this.emit('end', r);
    this.ref.act = 'raise'; this.ref.raise = r.winner || null;
    if (this.belt) { const w = this.belt.title && r.winner && !r.draw ? r.winner : this.belt.owner; this.belt.on = w; this.emit('beltTo', { f: w, title: this.belt.title, changed: w !== this.belt.owner }); }
  }
  // ---- referee ----
  refTick(dt) {
    const r = this.ref, ar = this.arena;
    if (!ar.hasRing) return;
    r.t += dt;
    let tx = r.x;
    // a coach at the ropes has the referee's attention: he walks over and argues
    if (r.distract) { r.distract.t -= dt; if (r.distract.t <= 0 || r.act === 'count') r.distract = null; }
    if (r.distract && r.act !== 'count') tx = r.distract.x < ar.mid ? ar.ropeL + 30 : ar.ropeR - 30;
    else if (r.act === 'count' && r.target) tx = r.target.x + (r.target.x < ar.mid ? 40 : -40);
    else if (r.act === 'raise' && r.raise) tx = r.raise.x + (r.raise.x < ar.mid ? 30 : -30);
    else {
      const act = this.fighters.filter(f => f.alive && f.side === 'in');
      if (act.length) {
        const cx = act.reduce((s, f) => s + f.x, 0) / act.length;
        // stand clear of the action, on the emptier side
        const left = cx - ar.ropeL, right = ar.ropeR - cx;
        tx = Math.abs(r.x - (cx - 100)) < Math.abs(r.x - (cx + 100)) && left > 120 ? cx - 100 : right > 120 ? cx + 100 : cx - 100;
        for (let it = 0; it < 3; it++) for (const f of act) if (Math.abs(f.x - tx) < 46) tx = f.x + (tx >= f.x ? 48 : -48);
      }
    }
    tx = clamp(tx, ar.ropeL + 22, ar.ropeR - 22);
    const d = tx - r.x;
    const crowded = this.fighters.some(f => f.alive && f.side === 'in' && Math.abs(f.x - r.x) < 36);
    r.vx = Math.abs(d) > 6 ? sgn(d) * Math.min(crowded ? 210 : 150, Math.abs(d) * 4) : 0;
    r.x += r.vx * dt;
    if (r.vx) r.face = sgn(r.vx); else if (r.distract) r.face = sgn(r.distract.x - r.x) || r.face; else if (r.target) r.face = sgn(r.target.x - r.x) || r.face;
    r.gait += Math.abs(r.vx) * dt * .07;
  }
  // ---- 선항 레슬링's moments in a match ----
  // the whole hall lurches: a horn, nobody can stand straight; then the match is over, cut short (no result)
  oceanQuake() { if (this.quake || this.phase !== 'fight') return; this.quake = { t: 0 }; if (this.pin) this.breakPin('quake'); for (const L of this.links.slice()) { if (L.kind === 'hold') this.grapple.breakLink(L, 'quake'); else this.wrestle.unlink(L); } this.emit('oceanQuake', {}); }
  quakeTick(dt) {
    const q = this.quake; q.t += dt;
    this.arena.shake = Math.max(this.arena.shake, 1.2);
    for (const f of this.fighters) if (f.alive && f.ground && f.fsm.is('IDLE', 'MOVE', 'GUARD') && this.rng.next() < dt * 1.5) { f.expr = 'hurt'; f.exprT = 1; this.combat.stagger(f, .6, null); }
    if (q.t > 3.2 && this.phase === 'fight') this.end({ draw: true, how: 'interrupted', interrupted: true, team: null });
  }
  // a short exhibition (심연 on the 8th): once the guest is worn down enough (or time runs out, or you are), the
  // story takes over: their finisher, every time, then it is over with nothing on the record
  exhibitionTick(dt) {
    const X = this.cfg.exhibition, h = this.human, foe = this.fighters.find(f => f.charId === X.foe) || this.fighters.find(f => h && f.isFoe(h));
    if (!h || !foe || this.phase === 'end') return;
    const S = this.exStop;
    if (!S) {
      if (this.phase !== 'fight') return;
      if (foe.hp <= foe.maxHp * X.stopAt || this.clock >= X.max || h.hp <= h.maxHp * .2) this.exStop = { t: 0, stage: 'set', why: foe.hp <= foe.maxHp * X.stopAt ? 'worn' : this.clock >= X.max ? 'time' : 'you' };
      return;
    }
    S.t += dt;
    if (S.stage === 'set') {
      this.storyHold = true; this.rules.ko = false;
      if (this.pin) this.breakPin('story');
      for (const L of this.links.slice()) { if (L.kind === 'hold') this.grapple.breakLink(L, 'story'); else this.wrestle.unlink(L); }
      for (const f of [h, foe]) { f.dropRag(); f.atk = null; f.climb = null; f.side = 'in'; f.y = this.arena.matY; f.vx = f.vy = 0; f.ground = true; f.inv = 0; f.set('IDLE', { force: true }); }
      h.x = this.arena.mid - 30; foe.x = this.arena.mid + 30; h.face = 1; foe.face = -1; h.hp = Math.max(h.hp, h.maxHp * .12);
      this.emit('exhibitionStop', { f: foe, v: h, why: S.why });
      S.stage = 'wait'; S.t = 0;
    } else if (S.stage === 'wait' && S.t > 1.1) {
      foe.fin = B.finMax; S.stage = 'fin'; S.t = 0;
      if (!this.finisher.connect(foe, h, foe.finisher, false)) S.stage = 'after';
      this.emit('storyFinisher', { f: foe, v: h });
    } else if (S.stage === 'fin' && !this.links.some(L => L.a === foe || L.v === foe) && S.t > .6) { S.stage = 'after'; S.t = 0; }
    else if (S.stage === 'after' && S.t > 1.6) { this.storyHold = false; this.end({ draw: true, how: 'exhibition', exhibition: true, team: null }); }
  }
  // the iron man: the captain reads the score and the clock (a little more urgent behind, a little more careful ahead)
  ironTick(dt) {
    if (this.phase !== 'fight') return;
    this.ironT = (this.ironT || 0) + dt; if (this.ironT < 1) return; this.ironT = 0;
    const SP = this.special, left = (this.rules.time || 0) - this.clock;
    for (const f of this.fighters) {
      if (!f.boss || !f.ai) continue;
      const me = SP.score[f.team] || 0, them = Math.max(0, ...this.fighters.filter(o => o.team !== f.team).map(o => SP.score[o.team] || 0));
      const mood = me < them ? 'behind' : left > 0 && left < 60 ? (me > them ? 'guard' : 'last') : 'even';
      if (f.ironMood === mood) continue;
      f.ironMood = mood; f.ai.D0 = f.ai.D0 || Object.assign({}, f.ai.D);
      const D = Object.assign({}, f.ai.D0); if (mood === 'behind' || mood === 'last') { D.aggr = Math.min(1.4, D.aggr + .18); D.pick = Math.min(1, D.pick + .1); } else if (mood === 'guard') { D.def = Math.min(1, (D.def || .5) + .15); D.aggr = Math.max(.3, D.aggr - .08); }
      f.ai.D = D; this.emit('ironMood', { f, mood });
    }
  }
  summary() {
    return this.fighters.map(f => ({ name: f.name, char: f.charId, team: f.team, hp: f.hp, maxHp: f.maxHp, dmgTaken: f.dmgTaken, dmgDealt: f.dmgDealt, downs: f.downs, ko: f.st === 'KO', out: f.eliminated, finishersTaken: f.finishersTaken, ringOuts: f.ringOuts, kills: f.kills, perfects: f.perfects, counters: f.counters, hits: f.hitsLanded, moves: f.movesDone.size, uses: Object.assign({}, f.moveUses), tries: Object.assign({}, f.habitTries), reads: f.habitReads || 0, readBy: f.readBy || 0, follows: f.follows || 0, guards: f.guards || 0, finUses: f.finUses || 0 }));
  }
}
