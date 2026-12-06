// Special matches: the ladder match (a folding A-frame ladder and a case hanging over the ring), the steel cage (climb
// the wall and get over the top), hell in a cell (walls round the whole floor), best of three falls and the iron man,
// and a boss that grows stronger as the match turns against it. The match manager asks this before it ends the match
// or calls time. Climbing is one system for the ladder and the cage: punch the one level with you, kick the one below,
// pull the one above down by the leg; a fall from up there keeps you down a long while.
import { sgn, clamp } from '../core/util.js';
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { STATES } from './StateMachine.js';
import { Unyielding } from './Unyielding.js';
import { WeaponWar } from './WeaponWar.js';
import { WaveMatch } from './WaveMatch.js';
import { CollapseDeck } from './CollapseDeck.js';
import { startAttack } from './CharacterController.js';

// 다리 잡아채기 from the floor: the arms go up for the leg, then pull it down (no hit box: the pull itself is the yank)
ATTACKS.legPull = { id: 'legPull', name: '다리 잡아채기', startup: .5, active: .08, recover: .4, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: 'sp6 hd-24 a166/8 b158/14 t10/10 u-8/14', hit: 'sp-24 hd10 a58/76 b48/86 t30/34 u-22/16' };

export const SPECIAL = {
  ladder: { name: '래더 매치', short: '래더', desc: '링 중앙의 접이식 사다리를 펼쳐 오르고, 꼭대기에서 타이밍을 맞춰 매달린 가방을 떼어 내면 승리.', rules: { ko: false, pin: false, ringOut: 'none', time: 480, ladder: true } },
  cage: { name: '스틸 케이지', short: '케이지', desc: '철창 안의 승부. KO·핀폴, 또는 철창 벽을 올라 꼭대기를 넘으면 승리.', rules: { ko: true, pin: true, ringOut: 'none', leave: false, ringOutThrow: false, time: 480, cage: true } },
  weapons: { name: '무기 소모전', short: '무기전', desc: '링 아래 두 보관칸의 무기를 둘이 함께 쓴다. 장외 카운트 없음. 링 안 3카운트 핀폴만이 승리.', rules: { ko: false, pin: true, ringOut: 'none', time: 480, weapons: true } },
  wave: { name: '파도 매치', short: '파도', desc: '첫 큰 파도가 한쪽 로프를 끊고, 물이 링 주위로 차오른다. 큰 파도마다 갑판이 한쪽으로 기운다. KO만 승리, 장외 카운트 없음.', rules: { ko: true, pin: false, ringOut: 'none', time: 480, wave: true } },
  deck: { name: '붕괴 갑판전', short: '갑판', desc: '링 가운데 판은 강한 메치기 두 번에 무너진다. 떨어지면 아래층 갑판, 양쪽 사다리로 돌아온다. 링 안 3카운트 핀폴만 승리.', rules: { ko: false, pin: true, ringOut: 'none', time: 600, deck: true } },
  cell: { name: '헬 인 어 셀', short: '셀', desc: '링 밖 바닥까지 덮은 거대한 철창. 장외 카운트가 없다. KO나 핀폴만이 끝.', rules: { ko: true, pin: true, ringOut: 'none', time: 480, cell: true } },
};
export function specialRules(cfg) {
  const S = SPECIAL[cfg.special], r = {};
  if (S) Object.assign(r, S.rules);
  if (cfg.falls || cfg.iron) Object.assign(r, { ko: true, pin: true });
  if (cfg.iron) r.time = cfg.iron;
  return r;
}
// the case dial: is the needle on the green arc (an arc may run past 12 o'clock); how far it is past the arc's start
export function caseIn(M, margin = 0) { const w = M.z[1] - M.z[0], off = ((M.n - M.z[0]) % 1 + 1) % 1; return off >= margin && off <= w - margin; }
const NAMES = ['첫 번째', '두 번째', '세 번째', '네 번째', '다섯 번째', '여섯 번째', '일곱 번째'];
const CLIMB = new Set(['LADDER', 'CAGE_CLIMB']);

// how high up a climber this one can still pull down: a giant reaches further up the cage wall (2026-12-06)
export const pullMax = (f, o) => o.st === 'CAGE_CLIMB' && f.char.brace ? B.cagePullTall : B.climbPullMax;
export class SpecialRules {
  constructor(m, cfg) {
    this.yanks = [];
    this.m = m; this.type = SPECIAL[cfg.special] ? cfg.special : null; this.def = SPECIAL[this.type] || null;
    this.falls = cfg.falls || 0; this.iron = cfg.iron || 0; this.score = {}; this.fallN = 0; this.sudden = false;
    this.boss = cfg.bossPhases ? Object.assign({ by: ['fall', 'kickout'], max: 3 }, typeof cfg.bossPhases === 'object' ? cfg.bossPhases : {}) : null;
    const ar = m.arena;
    if (this.type === 'ladder') {
      // folded and lying in the middle of the ring: somebody has to stand it up
      this.ladder = { x: ar.mid, state: 'folded', k: 0, t: 0, by: null, dir: 1, foldCd: 0 };
      this.prize = { x: ar.mid, y: ar.matY - B.ladderPrizeY, hits: 0, need: B.ladderHits, sway: 0, taken: null, kind: cfg.prize || 'case', name: cfg.prize === 'key' ? '열쇠' : cfg.prize === 'contract' ? '계약서' : '가방' };
    }
    if (this.type === 'cage') {
      ar.cageH = B.cageH; this.barbed = !!cfg.barbed;   // 흑린's cage: barbed wire on the walls (B.barb*)
      m.on('ropeBody', e => (this.barbed ? this.barb(e.f, B.barbThrownHp, B.barbThrownStun) : this.wallHit(e.f, 3, 8, 'cageHit')));
      if (this.barbed) m.on('rope', e => this.barb(e.f, B.barbRopeHp, B.barbRopeStun));   // run or whipped into the wall
    }
    if (this.type === 'weapons') this.war = new WeaponWar(m);
    if (this.type === 'wave') this.wave = new WaveMatch(m, cfg);
    if (this.type === 'deck') this.deck = new CollapseDeck(m);
    if (this.type === 'cell') m.on('wall', e => this.wallHit(e.f, 4, 10, 'cellHit'));
    if (this.iron && cfg.entrants && cfg.entrants.some(e => (e.char === 'godong' || e.char && e.char.id === 'godong') && e.boss)) this.unyield = new Unyielding(m, this.iron, m.seed);   // 고동's 불굴 at 1:30 left
    if (this.boss) m.on('kickout', e => { if (this.boss.by.includes('kickout') && e.v.boss) this.bossUp(e.v, 'kickout'); });
  }
  get multi() { return this.falls > 0 || this.iron > 0; }
  // ---- per frame
  update(dt) {
    const m = this.m;
    for (const f of m.fighters) if (f.cageCd > 0) f.cageCd -= dt;
    if (this.barbed) for (const f of m.fighters) if (f.alive && f.side === 'in' && f.touchRope && Math.abs(f.lastVx || 0) > B.barbSpeed && f.fsm.is('HITSTUN', 'STAGGER', 'MOVE', 'IDLE', 'ATTACK', 'GUARD')) this.barb(f, B.barbKnockHp, B.barbKnockStun);   // knocked or charging into it
    if (this.iron && m.phase === 'fight') this.ironTide(dt);
    if (this.unyield) this.unyield.update(dt);
    if (this.war) this.war.update(dt);
    if (this.wave) this.wave.update(dt);
    if (this.deck) this.deck.update(dt);
    if (this.yanks.length) this.yankTick(dt);
    const L = this.ladder;
    if (L) {
      if (this.prize) this.prize.sway += dt;
      if (L.foldCd > 0) L.foldCd -= dt;
      if (L.state === 'rising') {
        L.t += dt; L.k = Math.min(1, L.t / B.ladderSet);
        const by = L.by;
        if (!by || !by.alive || !by.fsm.is('IDLE', 'MOVE')) { L.state = 'folded'; L.k = 0; L.by = null; m.emit('ladderDrop', {}); }   // knocked away from it: it falls flat again
        else if (L.k >= 1) { L.state = 'open'; L.by = null; m.emit('ladderUp', { by }); }
      } else if (L.state === 'closing') {
        L.t += dt; L.k = Math.max(0, 1 - L.t / .55);
        if (L.k <= 0) { L.state = 'folded'; L.k = 0; }
      }
    }
    if (this.boss && this.boss.by.includes('hp') && m.phase === 'fight') for (const f of m.fighters) if (f.boss) { const k = f.hp / f.maxHp, want = 1 + (k <= .7 ? 1 : 0) + (k <= .35 ? 1 : 0); while ((f.bossPhase || 1) < Math.min(want, this.boss.max)) this.bossUp(f, 'hp'); }
    // the stage shows once he is back on his feet: the mask, the cloak (2026-12-06)
    if (this.boss) for (const f of m.fighters) if (f.stagePending && f.alive && f.st !== 'KO' && f.fsm.is('IDLE', 'MOVE', 'GUARD')) this.showStage(f);
  }
  showStage(f) {
    const k = f.stagePending, S = f.stages && f.stages[k];
    f.stagePending = 0;
    if (!S || k <= (f.stageShown || 1)) return;   // already worn (unveiled at 불굴's awakening): the phase is stats only
    f.stageShown = k;
    const was = f.look;
    if (S.look) f.look = S.look;
    if (S.name) f.name = S.name;
    if (S.burn != null) f.burn = S.burn;   // drawn by MatchScene: his fists, then his arms and back, on fire
    f.inv = Math.max(f.inv || 0, B.bossStageInv);   // a beat to see it: nothing lands on him while the cloak comes off
    this.m.emit('bossStage', { f, phase: k, S, was });
  }
  // 고동 at 불굴's awakening (2026-12-06, 'he never takes the mask off': it came off only with the falls he lost): every stage
  // not yet worn at once, down to his own face. The look only; his phase (the stats) still goes with the falls. No line of
  // words: the awakening's banner is up.
  unveil(f) {
    const keys = Object.keys(f.stages || {}).map(Number).filter(k => k > (f.stageShown || 1)).sort((a, b) => a - b);
    if (!keys.length) return;
    const S = {};
    for (const k of keys) { const s = f.stages[k]; for (const x of ['look', 'name', 'burn', 'throw', 'crack', 'shards', 'reveal']) if (s[x] != null) S[x] = s[x]; }
    f.stageShown = keys[keys.length - 1]; f.stagePending = 0;
    const was = f.look;
    if (S.look) f.look = S.look;
    if (S.name) f.name = S.name;
    if (S.burn != null) f.burn = S.burn;
    this.m.emit('bossStage', { f, phase: f.stageShown, S, was, unveil: true });
  }
  win(f, how) {
    const m = this.m, loser = m.fighters.find(o => o.isFoe(f) && !o.eliminated) || null;
    m.end({ winner: f, loser, how, team: f.team, final: true, score: this.multi ? Object.assign({}, this.score) : null });
  }
  // ---- falls: the match manager asks before it ends the match
  onEnd(r) {
    const m = this.m;
    if (this.multi && !r.final && r.draw && r.how === 'double countout') { this.nextFall({ loser: null }); m.emit('doubleOut', {}); return true; }   // nobody's fall: both back in the middle
    if (!this.multi || r.final || !r.winner || r.draw) return false;
    if (!['ko', 'pin', 'countout', 'ringout', 'escape'].includes(r.how)) return false;
    const t = r.winner.team;
    this.score[t] = (this.score[t] || 0) + 1; this.fallN++;
    r.score = Object.assign({}, this.score);
    m.emit('fall', { r, score: r.score, n: this.fallN, name: NAMES[this.fallN - 1] || `${this.fallN}번째`, winner: r.winner, loser: r.loser });
    if (this.falls && this.score[t] >= this.falls) { r.final = true; return false; }
    if (this.iron && this.sudden) { r.final = true; return false; }
    this.nextFall(r);
    return true;
  }
  onTimeUp() {
    const m = this.m;
    if (this.type === 'ladder' && m.cfg.mitb) {
      m.end({ draw: true, how: 'time', team: null, final: true });
      return true;
    }
    if (!this.multi) return false;
    const teams = [...new Set(m.fighters.map(f => f.team))], sc = teams.map(t => this.score[t] || 0);
    const best = Math.max(...sc), lead = teams.filter((t, i) => sc[i] === best);
    if (lead.length === 1 && best > 0) {
      const w = m.fighters.find(f => f.team === lead[0]), l = m.fighters.find(f => f.team !== lead[0]);
      m.end({ winner: w, loser: l, how: this.iron ? 'iron' : 'falls', team: w.team, final: true, score: Object.assign({}, this.score) });
      return true;
    }
    if (this.iron && !this.sudden) { this.sudden = true; m.rules.time = 0; m.emit('suddenDeath', {}); return true; }
    return false;
  }
  // a short break, both back on their feet in their corners, the loser of the fall with a little breath back
  nextFall(r) {
    const m = this.m, ar = m.arena, l = r.loser;
    if (m.pin) { const p = m.pin; m.pin = null; p.a.pin = p.v.pin = null; m.ref.act = 'watch'; m.ref.target = null; }
    for (const L of m.links.slice()) { if (L.kind === 'hold') m.grapple.breakLink(L, 'fall'); else m.wrestle.unlink(L); }
    for (const f of m.fighters) if (f.prop) m.props.drop(f, 'fall', -f.face);
    for (const f of m.fighters) {
      if (f.eliminated) continue;
      f.dropRag(); f.atk = null; f.follow = null; f.seat = null; f.climb = null; f.hang = null; f.koPending = null; f.link = null; f.pin = null;
      if (f === l) { f.hp = Math.min(f.maxHp, Math.max(f.hp, f.maxHp * .25) + f.maxHp * .15); f.stun = f.maxStun * .75; }
      else { f.hp = Math.min(f.maxHp, f.hp + f.maxHp * .06); f.stun = Math.max(f.stun, f.maxStun * .6); }
      f.side = ar.hasRing ? 'in' : f.side; f.y = ar.hasRing ? ar.matY : ar.ground(f.x, f.y, f.side); f.vx = f.vy = 0; f.ground = true; f.outCount = 0;
      f.x = f.team === 0 ? ar.mid - 100 : ar.mid + 100; f.face = f.team === 0 ? 1 : -1;
      f.expr = 'neutral'; f.exprT = 0; f.moveChain = 0; f.postMove = false; f.grabImm = 0; f.inv = .5;
      f.set('IDLE', { force: true });
    }
    if (this.boss && this.boss.by.includes('fall') && l && l.boss) this.bossUp(l, 'fall');
    m.phase = 'ready'; m.introT = -1.2;
    m.emit('fallReset', { score: Object.assign({}, this.score) });
  }
  // ---- the iron man's boss: the long match wears on him less (the tide rises with the clock, his breath comes back)
  ironTide(dt) {
    const m = this.m;
    for (const f of m.fighters) {
      if (!f.boss || !f.alive || f.eliminated) continue;
      const due = Math.min(B.ironRiseMax, Math.floor(m.clock / B.ironRiseEvery));
      if ((f.ironRise || 0) < due) {
        f.ironRise = (f.ironRise || 0) + 1;
        const s = f.stats; s.atk *= B.ironRiseK; s.grp *= B.ironRiseK; s.kbr *= 1.04; f.maxStun *= 1.04;
        f.hp = Math.min(f.maxHp, f.hp + f.maxHp * B.ironRiseHeal); f.stun = Math.max(f.stun, f.maxStun * .6);
        if (f.ai) { const D = Object.assign({}, f.ai.D); D.react *= .95; D.aggr = Math.min(1.35, D.aggr + .05); D.punish = Math.min(.95, D.punish + .04); f.ai.D = D; }
        m.emit('bossRise', { f, n: f.ironRise });
      }
      const L = f.dmgLog, last = L && L.length ? L[L.length - 2] : -99;
      if (m.time - last > B.ironRegenAfter && f.fsm.is('IDLE', 'MOVE', 'GUARD', 'ATTACK', 'TAUNT')) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * B.ironRegen * dt);
    }
  }
  // ---- the boss
  bossUp(f, why) {
    const k = (f.bossPhase || 1) + 1;
    if (!this.boss || k > this.boss.max) return;
    f.bossPhase = k;
    const s = f.stats;
    s.atk *= 1.12; s.kbr *= 1.08; s.rec *= 1.1; s.grp *= 1.06;
    f.maxStun *= 1.1; f.stun = Math.max(f.stun, f.maxStun * .55);
    if (f.ai) { const D = Object.assign({}, f.ai.D); D.react *= .85; D.counter = Math.min(.5, D.counter + .05); D.aggr = Math.min(1.35, D.aggr + .1); D.pick = Math.min(1, D.pick + .05); D.punish = Math.min(.95, D.punish + .08); D.rev = Math.min(.5, D.rev + .04); f.ai.D = D; }
    if (f.stages && f.stages[k]) f.stagePending = k;
    this.m.emit('bossPhase', { f, phase: k, why, names: this.boss.names || null, staged: !!(f.stages && f.stages[k]) });
  }
  // ---- walls
  // the barbs: one bite at a time (the same cooldown as any wall), sparks where it caught them
  barb(f, hp, stun) {
    if (!f || f.cageCd > 0 || !f.alive || f.st === 'KO') return;
    f.cageCd = .7;
    const ar = this.m.arena, x = f.x < ar.mid ? ar.ropeL + 6 : ar.ropeR - 6;
    this.m.combat.damage(f, hp, stun, f.lastHitBy || null, { src: 'barb' });
    this.m.emit('barbHit', { f, x, y: f.y - 54 });
  }
  wallHit(f, hp, stun, ev) {
    if (!f || f.cageCd > 0 || !f.alive) return;
    f.cageCd = .7;
    this.m.combat.damage(f, hp, stun, f.lastHitBy || null, { src: 'wall' });
    this.m.emit(ev, { f });
  }
  // before a fighter's state reads its input (the weapon war's stores)
  pre(f, dt) { return this.war ? this.war.pre(f, dt) : false; }
  // somebody is getting away with it: the one on the floor finds the strength to get up sooner
  rally(f) {
    if (!this.type) return 1;
    for (const o of this.m.fighters) if (f.isFoe(o) && ((o.climb && (o.st === 'CAGE_CLIMB' ? o.climb.p > .3 : o.st === 'LADDER' && o.climb.p >= 1)) || o.st === 'CASE_HANG')) return B.climbRally;
    return 1;
  }
  // ==================================================================== climbing (ladder and cage)
  climbers(f, kind) { return this.m.fighters.filter(o => o !== f && o.alive && o.climb && o.st === (kind === 'ladder' ? 'LADDER' : 'CAGE_CLIMB') && (kind === 'ladder' || o.climb.side === f.climb.side)); }
  place(f) {
    const c = f.climb, ar = this.m.arena;
    if (c.kind === 'ladder') {
      const L = this.ladder, top = c.p >= 1;
      f.x = L.x + c.side * (B.ladderSpread * (1 - c.p) + 13); f.y = ar.matY - c.p * B.ladderH;
      f.face = top ? (c.aim || -c.side) : -c.side;
    } else {
      const rx = c.side < 0 ? ar.ropeL : ar.ropeR, over = c.out ? 1 : c.over != null ? Math.min(1, c.over / B.cageOver) : 0;
      if (c.out) { const top = ar.matY - B.cageH - 8; f.x = rx + c.side * (26 + c.slot * 10); f.y = top + (ar.floorY - top) * c.down; f.face = -c.side; f.vx = f.vy = 0; f.ground = true; f.side = 'in'; return; }   // down the outside, facing the cage
      f.x = rx - c.side * (4 + c.slot * 26) + c.side * over * 26; f.y = ar.matY - c.p * B.cageH - over * 8;
      f.face = c.look || c.side;
    }
    f.vx = f.vy = 0; f.ground = true; f.side = 'in';
  }
  // W next to the open ladder: up the free side nearest to you
  ladderClimb(f, I) {
    if (this.deck) return this.deck.climbStart(f, I);   // the collapsing deck's ladders
    const L = this.ladder;
    if (!L || L.state !== 'open' || f.side !== 'in' || this.m.phase !== 'fight' || Math.abs(f.x - L.x) > B.ladderSpread + 22) return false;
    let side = (I && I.mx) || sgn(f.x - L.x) || -f.face;   // holding A/D: that side of the A-frame
    const taken = s => this.m.fighters.some(o => o !== f && o.st === 'LADDER' && o.climb && o.climb.side === s);
    if (taken(side)) { if (taken(-side)) return false; side = -side; }
    f.climb = { kind: 'ladder', p: 0, side, aim: 0, rock: 0, meter: null };
    f.set('LADDER', { force: true }); this.place(f);
    this.m.emit('ladderClimb', { f });
    return true;
  }
  // W against the ropes in the cage: up the wall (two can climb one wall)
  cageClimbStart(f, I) {
    const m = this.m, ar = m.arena;
    if (!m.rules.cage || f.side !== 'in' || m.phase !== 'fight') return false;
    const nr = ar.nearRope(f.x);
    if (nr.dist > 32 || (Math.abs(I.mx) > .3 ? sgn(I.mx) : f.face) !== nr.dir) return false;
    const used = m.fighters.filter(o => o !== f && o.st === 'CAGE_CLIMB' && o.climb && o.climb.side === nr.dir).map(o => o.climb.slot);
    const slot = used.includes(0) ? (used.includes(1) ? -1 : 1) : 0;
    if (slot < 0) return false;
    f.climb = { kind: 'cage', p: 0, side: nr.dir, slot, rock: 0, over: null, look: nr.dir };
    f.set('CAGE_CLIMB', { force: true }); this.place(f);
    m.emit('cageClimb', { f });
    return true;
  }
  // one frame on the ladder or the cage; false: they come off
  climbTick(f, I, dt) {
    const c = f.climb, m = this.m;
    if (!c) return false;
    if (c.kind === 'deck' && this.deck) return this.deck.climbTick(f, I, dt);
    if (c.kind === 'ladder' && (!this.ladder || this.ladder.state !== 'open')) return false;
    if (c.rock > 0) c.rock -= dt;
    if (c.slipT > 0) c.slipT -= dt;
    if (f.climbAnim > 0) f.climbAnim -= dt;
    const top = c.kind === 'ladder' ? c.p >= 1 : c.over != null;
    // facing: at the top of the ladder A/D picks the side to come down; on the cage A/D looks in or out
    if (Math.abs(I.mx) > .3) { if (c.kind === 'ladder' && top) c.aim = sgn(I.mx); else if (c.kind === 'cage' && c.over == null) c.look = sgn(I.mx); }
    if (c.out) {   // over the top: down the outside; the escape counts on the floor
      f.consume('atk'); f.consume('grab');
      if (c.rock <= 0) c.down = Math.min(1, c.down + dt / B.cageDown * (I.down ? 1.25 : 1));
      c.p = 1 - c.down * .9;   // how high the hand is, for the one climbing inside
      if (c.down >= 1) { const ar = m.arena, rx = c.side < 0 ? ar.ropeL : ar.ropeR; f.climb = null; f.side = 'out'; f.x = rx + c.side * 34; f.y = ar.floorY; f.ground = true; f.set('IDLE', { force: true }); m.emit('cageEscape', { f }); this.win(f, 'escape'); return true; }
      this.place(f);
      return true;
    }
    if (c.yank) {   // a leg held from below: no climbing; L at the right moment kicks free (one try)
      const Y = c.yank;
      f.consume('atk'); f.consume('grab');
      if (f.consume('dodge') && !Y.tried) { Y.tried = true; if (Y.t >= B.legPullRevFrom && Y.t <= B.legPullRevTo) this.yankKick(Y); else m.emit('legPullRevFail', { a: Y.a, v: f }); }
      this.place(f);
      return true;
    }
    if (c.yanking) { f.consume('atk'); f.consume('grab'); this.place(f); return true; }   // both hands on the leg above
    this.place(f);   // face the new way before an attack this frame
    if (f.consume('atk')) this.climbAttack(f);
    else if (f.consume('grab')) this.climbGrab(f);
    if (f.climb !== c || !CLIMB.has(f.st)) return true;   // the attack sent them off (a dive)
    if (this.barbed && c.kind === 'cage') { f.barbT = (f.barbT || 0) + dt; if (f.barbT >= .5) { f.barbT = 0; this.m.combat.damage(f, f.maxHp * B.barbClimb * .5, 0, null, { src: 'barb', noKO: true }); this.m.emit('barbScratch', { f }); } }   // the barbs scratch all the way
    const rate = c.kind === 'ladder' ? B.ladderClimb : B.cageClimb;
    if (c.over != null) {
      c.over += dt;
      if (c.over >= B.cageOver) { c.out = true; c.down = 0; c.over = null; c.rock = 0; m.emit('cageOut', { f }); }
    } else if (I.down && !I.up) {
      if (c.kind === 'ladder' && c.p >= 1 && c.aim && c.aim !== c.side && !this.climbers(f, 'ladder').some(o => o.climb.side === c.aim)) { c.side = c.aim; c.meter = null; m.emit('ladderCross', { f }); }   // over the top to the other side
      c.p -= dt * 1.7;
      if (c.p <= 0) { f.climb = null; this.place0(f, c); f.set('IDLE', { force: true }); return true; }
    } else if (I.up && c.rock <= 0 && !(c.kind === 'ladder' && c.p >= 1)) {
      c.p = Math.min(1, c.p + dt / rate * (.85 + .15 * f.stats.spd));
      if (c.kind === 'cage' && c.p >= 1) { c.over = 0; m.emit('cageTop', { f }); }
    } else if (c.kind === 'cage') c.p = Math.max(0, c.p - dt * .03);
    if (c.kind === 'ladder' && c.p >= 1 && this.prize) this.meterTick(f, dt);
    this.place(f);
    return true;
  }
  place0(f, c) { const ar = this.m.arena; f.y = ar.matY; f.ground = true; f.side = 'in'; if (c.kind === 'ladder') f.x = this.ladder.x + c.side * (B.ladderSpread + 14); else f.x = (c.side < 0 ? ar.ropeL : ar.ropeR) - c.side * 16; }
  // J up there: punch the one level with you, kick the one below, kick somebody standing underneath (low on it), or dive
  // at the nearest foe on the mat (from a third of the way up; on the ladder you turn to them). Nothing in reach: say so.
  climbAttack(f) {
    const c = f.climb, m = this.m, others = this.climbers(f, c.kind).filter(o => f.isFoe(o));
    const level = others.find(o => Math.abs(o.climb.p - c.p) <= B.climbReach * .5);
    if (level) { this.climbHit(f, level, 'punch'); return; }
    const below = others.find(o => o.climb.p < c.p && c.p - o.climb.p <= B.climbReach);
    if (below) { this.climbHit(f, below, 'kick'); return; }
    if (c.p < .7) {
      const g = m.fighters.find(o => f.isFoe(o) && o.alive && !o.climb && o.ground && o.side === 'in' && Math.abs(o.x - f.x) < 40 && STATES[o.st].hit && !o.link);
      if (g) { f.climbAnim = .3; m.combat.damage(g, 4, 10, f, { src: 'climb' }); if (g.alive && g.st !== 'KO') { m.combat.stagger(g, B.climbKickStagger, f); g.vx = (sgn(g.x - f.x) || -f.face) * 140; } m.emit('climbKick', { a: f, v: g }); return; }
    }
    if (c.p >= .3 && c.over == null && this.climbDive(f)) return;
    m.emit('climbNoTarget', { f });
  }
  // K up there: the one above you by the leg; at the top of the ladder, the case
  climbGrab(f) {
    const c = f.climb, m = this.m;
    const above = this.climbers(f, c.kind).find(o => f.isFoe(o) && o.climb.p > c.p + .06 && o.climb.p - c.p <= B.climbReach + .1);
    const outside = c.kind === 'cage' && c.p >= B.cageGrabFrom && this.climbers(f, 'cage').find(o => f.isFoe(o) && o.climb.out && o.climb.down <= B.cageGrabDown);   // only near the top: high up inside, the hand still on the rim
    if (outside && !c.out) { f.climbAnim = .35; const o = outside.climb; o.out = false; o.down = 0; o.over = null; o.p = B.cagePullBackP; o.rock = .7; m.combat.damage(outside, 4, 14, f, { src: 'climb' }); m.hitstop(.08); m.emit('cagePullBack', { a: f, v: outside }); return; }   // dragged back over the top by the hand
    if (above && !above.climb.out && c.kind === 'ladder') { this.startYank(f, above, 'ladder'); return; }
    if (above && !above.climb.out) { f.climbAnim = .35; this.knockOff(above, f, sgn(above.x - f.x) || c.side); c.p = Math.max(0, c.p - B.climbPullSlip); c.rock = .4; if (c.over != null) c.over = null; m.emit('legPull', { a: f, v: above }); return; }
    if (c.kind === 'ladder' && c.p >= 1 && this.prize) this.casePress(f);
  }
  // a blow up there slips them a step down and they wobble (no climbing for a moment); near the bottom, or after
  // ladderSlipsMax blows in a row, they come off
  climbHit(a, v, kind) {
    const m = this.m;
    a.climbAnim = .3;
    m.combat.damage(v, kind === 'punch' ? 4 : 5, 12, a, { src: 'climb' });
    if (v.st === 'KO' || !v.climb) return;
    if (v.climb.out) { v.climb.rock = B.cageOutRock; m.hitstop(.06); m.emit('climbHit', { a, v, kind }); return; }
    this.slip(v, a, kind === 'kick' ? B.ladderKickSlip : B.ladderPunchSlip, sgn(v.x - a.x) || -a.face);
    m.hitstop(.06);
    m.emit('climbHit', { a, v, kind });
  }
  slip(v, a, amt, dir) {
    const c = v.climb, top = c.p >= 1;
    c.slips = (c.slipT > 0 ? c.slips || 0 : 0) + 1; c.slipT = B.ladderSlipWindow;
    c.p = Math.max(0, c.p - amt);
    if (c.over != null) c.over = null;
    if (top && c.meter) c.meter.fumble = Math.max(c.meter.fumble, B.caseFumble);   // knocked off the case for a moment
    if (c.p <= B.ladderSlipOff || c.slips >= B.ladderSlipsMax) { this.knockOff(v, a, dir); return; }
    v.flash = .1; v.hitShake = .2;   // no freeze: you keep climbing, but enough blows in a row and you come off
    this.place(v);
    this.m.emit('climbSlip', { v, a, p: c.p, slips: c.slips });
  }
  // a strike from the floor (or a chair) on somebody up the ladder: low down, or a big blow, and they come off;
  // higher up they slip a step. On the cage wall any strike from the floor still pulls you off.
  struck(v, a, d, dir) {
    if (v.climb && v.climb.kind === 'deck') { if (this.deck.slipOrOff(v, a, d)) this.knockOff(v, a, -v.climb.side); return; }   // the deck's ladder: a step down, or off it
    if (v.st !== 'LADDER' || !v.climb || v.climb.p < .3 || (d && d.lv >= 4)) { this.knockOff(v, a, v.st === 'CAGE_CLIMB' && v.climb ? -v.climb.side : dir); return; }
    this.slip(v, a, B.ladderFloorSlip, dir);
    this.m.emit('climbHit', { a, v, kind: 'floor' });
  }
  climbDive(f) {
    const m = this.m, c = f.climb, lad = c.kind === 'ladder';
    const n = f.nearestFoe(340, o => o.side === 'in' && !o.climb && o.alive && o.st !== 'CASE_HANG' && (lad || (sgn(o.x - f.x) === f.face && Math.abs(o.x - f.x) > 24)));
    if (!n) return false;
    if (lad) f.face = sgn(n.x - f.x) || f.face;
    const down = n.st === 'DOWN' || n.st === 'GET_UP' || (n.st === 'HITSTUN' && n.hsKind === 'lie');
    const d = down ? (ATTACKS[f.char.dive] || ATTACKS.diveElbow) : (ATTACKS[f.char.topStand] || ATTACKS.missileDropkick);
    const h = c.kind === 'ladder' ? c.p * B.ladderH : c.p * B.cageH, dx = Math.abs(n.x - f.x), T = .62 + h / 400;
    f.climb = null;
    f.set('JUMP', { force: true });
    f.vy = -180; f.vx = f.face * clamp(dx / T, lad ? 20 : 60, 320); f.ground = false;
    f.set('AIR_ATTACK', { force: true });
    f.atk = { def: d, t: 0, hit: new Set(), connected: false, chain: -1, boost: 1 + h / 100 * B.climbDiveBoost, highDive: true, done: false };
    m.addHype(8);
    m.emit('dive', { f, high: true });
    m.emit('climbDive', { f, h });
    return true;
  }
  // ---- 다리 잡아채기 (2026-12-05): K at a climber's leg, from the floor or from lower on the ladder, costs legPullCost
  // energy. The hand reaches and grips (legPullGrip s), the leg is pulled straight, and at legPullAt s they come off. Between
  // legPullRevFrom and legPullRevTo s the one held can press L (once) to kick the hand away: the one pulling takes the boot
  // in the face (floor: knocked down; on the ladder: off it), and the climber is not taken again for legPullImm s.
  startYank(a, v, from) {
    const m = this.m, c = v.climb;
    if (!c || c.yank || (c.pullImm || 0) > m.time) return false;
    if (a.fin < B.legPullCost) { if (!(a.yankNagT > m.time)) { a.yankNagT = m.time + 1.5; m.emit('legPullNoEnergy', { f: a, need: B.legPullCost }); } return false; }
    if (from === 'floor') { a.face = sgn(v.x - a.x) || a.face; if (!startAttack(a, ATTACKS.legPull)) return false; a.vx = 0; }
    else a.climb.yanking = true;
    a.fin -= B.legPullCost;
    const Y = { a, v, from, t: 0, done: false, tried: false, aiAt: null };
    if (v.ai && v.ctrl === 'ai') { const D = v.ai.D, r = v.ai.rng; if (r.chance(clamp(D.rev * B.legPullAiRev + .05, 0, .8))) Y.aiAt = B.legPullRevFrom + (D.react * .6 + r.next() * .12); }
    c.yank = Y; this.yanks.push(Y);
    m.emit('legPullReach', { a, v, from });
    return true;
  }
  yankTick(dt) {
    const m = this.m;
    for (const Y of this.yanks) {
      if (Y.done) continue;
      const { a, v } = Y, c = v.climb;
      Y.t += dt;
      const holding = Y.from === 'floor' ? a.st === 'ATTACK' && a.atk && a.atk.def.id === 'legPull' : !!(a.climb && a.climb.yanking && CLIMB.has(a.st));
      if (!c || c.yank !== Y || !CLIMB.has(v.st) || !v.alive || !a.alive || !holding) { this.endYank(Y); continue; }
      if (!Y.gripped && Y.t >= B.legPullGrip) { Y.gripped = true; m.emit('legPullGrip', { a, v, from: Y.from }); }
      c.tug = clamp((Y.t - B.legPullGrip) / (B.legPullAt - B.legPullGrip), 0, 1);
      if (Y.aiAt != null && Y.t >= Y.aiAt && !Y.tried) { Y.tried = true; if (Y.t <= B.legPullRevTo) { this.yankKick(Y); continue; } }
      if (Y.t >= B.legPullAt) this.yankPull(Y);
    }
    this.yanks = this.yanks.filter(Y => !Y.done);
  }
  endYank(Y) {
    Y.done = true;
    const c = Y.v.climb; if (c && c.yank === Y) { c.yank = null; c.tug = 0; }
    if (Y.a.climb) Y.a.climb.yanking = false;
  }
  yankPull(Y) {
    const { a, v } = Y, m = this.m;
    this.endYank(Y);
    if (Y.from === 'ladder' && a.climb) { a.climbAnim = .35; a.climb.p = Math.max(0, a.climb.p - B.climbPullSlip); a.climb.rock = .4; if (a.climb.over != null) a.climb.over = null; }
    this.knockOff(v, a, sgn(v.x - a.x) || (v.climb ? v.climb.side : a.face));
    m.hitstop(.1);
    m.emit(Y.from === 'floor' ? 'pullDown' : 'legPull', { a, v });
  }
  yankKick(Y) {
    const { a, v } = Y, m = this.m, dir = sgn(a.x - v.x) || -(v.climb ? v.climb.side : 1);
    this.endYank(Y);
    v.climbAnim = .14;   // the kick (the pose's second half)
    if (v.climb) v.climb.pullImm = m.time + B.legPullImm;
    m.combat.damage(a, B.legPullKickHp, B.legPullKickStun, v, { src: 'climb' });
    if (a.alive && a.st !== 'KO') {
      if (Y.from === 'ladder' && a.climb) this.knockOff(a, v, dir);
      else { a.atk = null; m.combat.launch(a, dir * 130, -150, dir * 2, v); }
    }
    m.hitstop(.1);
    m.emit('legPullKick', { a, v, from: Y.from });
  }
  // off the ladder or the wall: hurt by the height, and down for a long while
  knockOff(v, a, dir) {
    const m = this.m, c = v.climb, h = c ? c.p : .5;
    v.climb = null; v.hang = null;
    m.combat.damage(v, 3 + h * 7, 8 + h * 18, a, { src: 'fall' });
    if (v.st === 'KO' || !v.alive) return;
    v.atk = null;
    v.set('DOWN', { force: true });
    v.ragdoll(dir * 110, -70, dir * 2.5);
    v.downClock = 0; v.downTime = B.climbFallDown * (.5 + .5 * h); v.grabImm = 1.2; v.postMove = true; v.downs++;
    m.hitstop(.08);
    m.emit('climbFall', { v, a, h });
  }
  // ---- from the floor: K stands the folded ladder up, folds it under the climbers, or (see pullDown) takes a low climber
  ladderGrab(f) {
    const L = this.ladder, m = this.m;
    if (!L || f.side !== 'in') return false;
    if (L.state === 'folded' && Math.abs(f.x - L.x) < 64) { L.state = 'rising'; L.t = 0; L.by = f; f.landT = B.ladderSet + .05; f.vx = 0; f.face = sgn(L.x - f.x) || f.face; m.emit('ladderRaise', { f }); return true; }
    if (L.state === 'open' && Math.abs(f.x - L.x) < B.ladderSpread + 26 && L.foldCd <= 0) {
      if (f.fin < B.ladderFoldCost) { if (!(f.foldNagT > m.time)) { f.foldNagT = m.time + 1.5; m.emit('ladderFoldNoEnergy', { f, need: B.ladderFoldCost }); } return false; }   // folding it takes energy
      f.fin -= B.ladderFoldCost;
      L.state = 'closing'; L.t = 0; L.dir = sgn(L.x - f.x) || 1; L.foldCd = B.ladderFoldCd; f.landT = .35;
      for (const o of m.fighters) if (o.st === 'LADDER' && o.climb) {
        if (o.climb.p >= 1 && o.climb.meter && o.climb.meter.used && this.prize) this.toHang(o);   // hands on the case: left hanging from it
        else this.knockOff(o, f, o.climb.side);
      }
      m.emit('ladderFold', { by: f });
      return true;
    }
    return false;
  }
  pullDown(f) {
    const m = this.m;
    for (const o of m.fighters) {
      if (!f.isFoe(o) || !CLIMB.has(o.st) || !o.climb || o.climb.out || o.climb.p > pullMax(f, o) || (o.st === 'LADDER' && this.ladder ? Math.abs(this.ladder.x - f.x) > B.ladderSideReach : Math.abs(o.x - f.x) > 46)) continue;
      if (o.st === 'LADDER') return this.startYank(f, o, 'floor');   // the ladder: the leg is grabbed, then pulled (energy; L kicks free)
      f.face = sgn(o.x - f.x) || f.face; f.landT = .35;
      this.knockOff(o, f, o.st === 'CAGE_CLIMB' ? -o.climb.side : sgn(o.x - f.x) || f.face);
      m.emit('pullDown', { a: f, v: o });
      return true;
    }
    return false;
  }
  // ==================================================================== the case: a round timing dial whose count stays with the case
  // The needle goes round; K while it is over the green arc is a hit. Each hit puts the arc somewhere ahead, narrower,
  // and the needle goes a little faster.
  meterTick(f, dt) {
    const c = f.climb;
    if (!c.meter) c.meter = { n: 0, z: this.zone(0), fumble: 0, used: false, wasIn: false, plan: null, planAt: .5 };
    this.meterRun(f, c.meter, dt);
  }
  meterRun(f, M, dt) {
    const P = this.prize;
    if (M.fumble > 0) M.fumble -= dt;
    M.n = (M.n + (B.caseSpeed + P.hits * B.caseSpeedUp) * dt) % 1;
    if (f.ctrl === 'ai' && f.ai && !P.taken) this.aiDial(f, M);
  }
  // the computer decides once per pass, as the needle comes onto the arc: a hit somewhere inside it, a beat too late, or let it go
  aiDial(f, M) {
    const D = f.ai.D, inZ = caseIn(M), w = M.z[1] - M.z[0];
    if (inZ && !M.wasIn) {
      const r = f.ai.rng.next(), hit = (B.caseAiHit + D.pick * B.caseAiPick) * Math.sqrt(w / B.caseZone);
      M.plan = r < hit ? 'hit' : r < hit + D.err * B.caseAiErr ? 'late' : null;
      M.planAt = .25 + f.ai.rng.next() * .5;
    }
    M.wasIn = inZ;
    if (M.fumble > 0 || !M.plan) return;
    const off = ((M.n - M.z[0]) % 1 + 1) % 1;
    if (M.plan === 'hit' && inZ && off >= w * M.planAt) { M.plan = null; this.casePress(f); }
    else if (M.plan === 'late' && !inZ && off > w && off < w + .08) { M.plan = null; this.casePress(f); }
  }
  zone(from = 0) {
    const P = this.prize, w = Math.max(B.caseZoneMin, B.caseZone - P.hits * B.caseZoneStep), r = this.m.rng.next();
    const a = (from + .22 + r * .5) % 1;   // somewhere ahead of the needle, never right under it
    return [a, a + w];
  }
  casePress(f) {
    const c = f.climb || f.hang, P = this.prize, m = this.m;
    const M = c && c.meter;
    if (!M || M.fumble > 0 || P.taken) return;
    M.used = true;
    if (caseIn(M)) {
      P.hits++; M.z = this.zone(M.n); M.wasIn = false; M.plan = null;
      m.emit('caseHit', { f, hits: P.hits, need: P.need });
      if (P.hits >= P.need) { P.taken = f; this.win(f, 'ladder'); }
    } else { M.fumble = B.caseFumble; m.emit('caseMiss', { f, hits: P.hits }); }
  }
  // the ladder folded under you while your hands were on the case: you hang there a while, and can still finish it
  toHang(f) {
    const c = f.climb;
    f.climb = null;
    f.hang = { t: B.caseHang, meter: c.meter };
    f.set('CASE_HANG', { force: true });
    this.hangPlace(f);
    this.m.emit('caseHang', { f });
  }
  hangPlace(f) { const P = this.prize; f.x = P.x; f.y = P.y + 16 + f.dims.height * .95; f.vx = f.vy = 0; f.ground = true; f.side = 'in'; }
  hangTick(f, I, dt) {
    const H = f.hang;
    if (!H) return false;
    H.t -= dt;
    if (H.meter) { this.meterRun(f, H.meter, dt); if (f.consume('grab')) this.casePress(f); }
    if (this.prize.taken) return true;
    this.hangPlace(f);
    if (H.t <= 0) this.dropHang(f, null);
    return true;
  }
  dropHang(f, a) {
    f.hang = null;
    f.set('DOWN', { force: true });
    f.ragdoll(0, 40, 0);
    f.downClock = 0; f.downTime = B.climbFallDown * .5; f.grabImm = .8; f.postMove = true;
    this.m.emit('climbFall', { v: f, a, h: .5 });
  }
}
