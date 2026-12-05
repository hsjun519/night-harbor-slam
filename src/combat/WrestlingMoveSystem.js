// Plays two-person moves: timing, position lock, timed damage, reversals, release into ragdoll. Data driven.
import { clamp, clamp01, sgn } from '../core/util.js';
import { getUpStun } from './StunSystem.js';
import { mash, holdStrength, holdGrip, aiMashK, pressK } from './Mash.js';
import { BALANCE as B } from '../data/balance.js';
import { MOVES } from '../data/moves.js';
import { STATES } from './StateMachine.js';
import { moveExtent, yawAt, compileMove } from '../anim/paired.js';
import { J, PF } from '../anim/skeleton.js';
import { readsMove } from '../data/habits.js';
import { habitReady, habitMark } from './HabitRead.js';

const routeMoves = new WeakMap();

// 심해 낙하 (2026-12-06): px under the mat, s after the head went in (h: the body's height). Through the canvas in a blink, stuck
// a beat with the legs kicking, then down and gone (all of it below the hole's lip by about .55 s); ABYSS_GONE: the bottom.
// ABYSS_RISE: how deep they lie when the floor starts to close and lift them back up (a lying body is ~35 px thick and the
// hole's near lip ~13 px in front of the mat line, so all of them starts out of sight); RISE_PART: the share of the close
// they take to come up; the hole shrinks under them after that (HoleRenderer.holeShut holds back as long)
const ABYSS_GONE = .64, ABYSS_RISE = 54, RISE_PART = .6;
export function abyssDepth(s, h) {
  if (s <= 0) return 0;
  if (s < .07) return 34 * s / .07;
  if (s < .34) return 34 + 10 * (s - .07) / .27;
  const u = Math.min(1, (s - .34) / .3);
  return 44 + (h + 50) * u * u;
}

// How many moves this down may carry (see BALANCE.moveChainByDown) and its index for the other per-down tables.
// the share of the stun gauge a move takes while the gauge holds (B.stunPhase)
export function stunShare(move, v) {
  const P = B.stunPhase, pct = move.pos === 'aux' ? P.aux : clamp(P.light + ((move.hp || 0) - P.hpFrom) * P.hpStep, P.light, P.heavy);
  return v.maxStun * pct * clamp(Math.sqrt(P.statRef / Math.max(1, v.maxStun)), P.statMin, P.statMax);
}
export function chainAllow(v) { const i = Math.max(0, Math.min(v.downs || 1, B.moveChainByDown.length) - 1); return { i, n: Math.min(B.moveChainMax, B.moveChainByDown[i]) }; }

export class WrestlingMoveSystem {
  constructor(match) { this.m = match; }
  startFromHold(L, id) {
    const { a, v } = L, i = this.m.links.indexOf(L);
    if (i >= 0) this.m.links.splice(i, 1);
    a.link = v.link = null;
    return this.begin(a, v, [id], { fromDown: L.fromDown, heldAt: L.heldAt });
  }
  start(a, v, id, o = {}) { return this.begin(a, v, [id], o); }
  // a move made from behind, out of a front hold: spin the foe round first
  faceFor(a, v, mv) { if (mv && mv.pos === 'rear' && v.face !== a.face) { v.face = a.face; this.m.emit('spinRound', { a, v }); } }
  // parts: move ids run back to back without letting go.
  begin(a, v, parts, o = {}) {
    const m = this.m;
    // 심해 낙하 goes through the mat only in the ring: on the floor outside, or with no ring, it is the plain piledriver
    if (MOVES[parts[0]] && MOVES[parts[0]].offRing && !(m.arena.hasRing && a.side === 'in')) parts = [MOVES[parts[0]].offRing, ...parts.slice(1)];
    const mv = MOVES[parts[0]];
    if (!mv || !v.alive || v.link && v.link.kind === 'move') return false;
    const heldTime = m.time - (o.heldAt ?? v.link?.heldAt ?? m.time);
    const remainingDown = (v.strongDown || o.fin && v.stun <= 0) && (v.strongDown || v.st === 'DOWN' || o.fromDown)
      ? Math.max(0, (v.downTime || 0) - (v.downClock || 0) - heldTime) : 0;
    if (v.link) m.grapple.breakLink(v.link, 'move');
    if (!a.fsm.is(o.state || 'WRESTLING_MOVE') && !a.set(o.state || 'WRESTLING_MOVE', { force: a.fsm.is('GRAB', 'IDLE', 'MOVE', 'FINISHER', 'COUNTER', 'DODGE', 'GUARD') || o.airFollow && a.fsm.is('JUMP', 'FALL') })) return false;
    if (o.airFollow && !a.ground) a.y = m.arena.ground(a.x, a.y, a.side);
    v.dropRag(); v.atk = null; v.auxDaze = 0;   // (a move on them: no dazed rise left over from a 보조 기술)
    v.set('GRABBED', { force: true });
    if (mv.need === 'rope' || mv.toRope) { const nr = m.arena.nearRope(a.x); a.face = nr.dir; }
    this.faceFor(a, v, mv);
    const stale = this.stale(a, parts[parts.length - 1], o.fin);
    if (stale < 1) m.emit('stale', { f: a, k: stale, id: parts[parts.length - 1] });   // shown over the head: the same move again is weaker
    const L = {
      kind: 'move', a, v, dV: v.dims, vName: v.name, move: mv, parts: parts.slice(), part: 0, t: 0, evI: 0, committed: !!o.noReverse, noReverse: !!o.noReverse, fin: o.fin || null, counter: !!o.counter,
      power: a.stats.grp * stale * (o.power || 1) * (o.fin ? 1 : Math.pow(B.moveChainScale, v.moveChain || 0)), stunAlive: v.stun > 0, released: false, x0: a.x, shift: 0, rev: { tried: false, done: false }, swept: new Set(), front: false, mirror: o.mirror, follow: !!o.follow,
    };
    L.crit = !o.noCrit && m.combat.rollCrit(a);   // one roll for the whole move
    L.remainingDown = remainingDown;
    L.stale = stale;
    L.fromStrong = !!v.strongDown;   // picked up out of a strong down (the stun gauge was broken)
    L.broken = L.fromStrong || !(v.stun > 0);   // the gauge already gone: the body takes it all (B.stunPhase)
    L.started = m.time;
    L.momentum = o.momentum || 1;
    L.synergy = o.synergy;
    L.counterHold = !!o.counterHold;
    L.noFollow = !!o.noFollow;
    if (o.fixedPower) L.power = a.stats.grp * (o.power || 1);
    if (a.evolved?.has(mv.id)) L.power *= mv.evolvedPower ?? B.evolvedPower;
    L.whipCatch = !!o.whipCatch;
    a.link = v.link = L;
    m.links.push(L);
    a.vx = a.vy = v.vx = v.vy = 0; v.y = a.y; v.side = a.side; v.ground = true; a.ground = true;
    v.expr = 'hurt'; v.exprT = mv.dur + 1; a.expr = 'fierce'; a.exprT = mv.dur;
    this.planShift(L);
    m.anim.freezeBlend(a, .14); m.anim.freezeBlend(v, .18);
    m.emit('moveStart', { a, v, mv, L, fin: L.fin });
    return true;
  }
  stale(a, id, fin) {
    if (fin) return 1;
    for (const k in a.moveStale) if (k !== id) a.moveStale[k] = Math.max(0, a.moveStale[k] - .5);
    const step = MOVES[id] && MOVES[id].pos === 'aux' ? B.auxStaleStep : B.moveStaleStep;   // 보조 기술 wear out faster
    const n = a.moveStale[id] || 0;
    a.moveStale[id] = n + 1;
    if (!a.movesDone.has(id)) { a.movesDone.add(id); this.m.addHype(5); } else this.m.addHype(Math.max(0, 3 - n));
    return Math.max(B.moveStaleMin, 1 - n * step);
  }
  // Slide the pair so the whole move stays inside the ring.
  planShift(L) {
    const ar = this.m.arena, { a, move } = L;
    L.shift = 0;
    if (move.noShift) return;   // placed by hand (the 반동 회전 킥 starts where the runner met the hung foe)
    if (move.push) { const tx = a.face > 0 ? ar.ropeR - 38 : ar.ropeL + 38; L.shift = tx - a.x; return; }
    const e = moveExtent(move), k = a.dims.height / 94;
    const lo = ar.hasRing && a.side === 'in' ? ar.ropeL + 8 : ar.x0 + 12, hi = ar.hasRing && a.side === 'in' ? ar.ropeR - 8 : ar.x1 - 12;
    let x0 = a.x + (a.face > 0 ? e.lo : -e.hi) * k, x1 = a.x + (a.face > 0 ? e.hi : -e.lo) * k;
    if (move.yaw) { const r = Math.min(120, Math.max(Math.abs(e.lo), e.hi) * k); x0 = a.x - r; x1 = a.x + r; }
    if (ar.hasRing && a.side === 'out') return;
    if (x0 < lo) L.shift = lo - x0; else if (x1 > hi) L.shift = hi - x1;
  }
  update(dt) {
    for (const L of this.m.links.slice()) if (L.kind === 'move') this.tick(L, dt);
    for (const f of this.m.fighters) if (f.abyss) this.abyssTick(f, dt);
  }
  tick(L, dt) {
    const m = this.m, { a } = L;
    L.t += dt;
    if (L.v && L.move.route && !L.routeChosen) this.chooseRoute(L);
    let mv = L.move;
    // eased slide into position
    if (L.shift) { const T = mv.push ? .46 : .4, k = clamp01(L.t / T), s = k * k * (3 - 2 * k); a.x = L.x0 + L.shift * s; if (k >= 1) { L.x0 = a.x; L.shift = 0; } }
    if (L.v && mv.drag) this.drag(L, dt);
    if (L.v && mv.precise && (L.t >= mv.rel || mv.ev[L.evI]?.[0] <= L.t)) m.anim.link(L, 0);
    if (L.v) this.placeVictim(L);
    if (L.abyss) this.abyssSink(L);
    this.reversal(L, dt);
    if (a.link !== L) return; // reversed or cancelled
    while (L.evI < mv.ev.length && mv.ev[L.evI][0] <= L.t) { const e = mv.ev[L.evI++]; this.event(L, e[0], e[1], e[2] || {}); if (a.link !== L) return; }
    if (mv.sweep && mv.yaw && L.t > mv.yaw[0][0] && L.t < mv.rel) this.sweep(L, mv);
    if (L.v && !L.released && L.t >= mv.rel && L.part === L.parts.length - 1) this.release(L);
    if (a.link !== L) return;
    if (L.t >= mv.dur) {
      if (L.part < L.parts.length - 1) {
        const c = compileMove(mv), last = c.A[c.A.length - 1].p;
        a.x += a.face * last[PF.ox];
        L.part++; L.move = mv = MOVES[L.parts[L.part]]; L.t = 0; L.evI = 0; L.x0 = a.x;
        L.committed = !L.follow || L.noReverse;
        L.rev = { tried: false, done: false };
        L.routeChosen = false; L.routeDir = 0; L.dragStep = 0; L.dragTravel = 0; L.dragOrigin = null;
        this.planShift(L);
        m.anim.freezeBlend(a, .1); if (L.v) m.anim.freezeBlend(L.v, .1);
        return;
      }
      if (mv.toHold && L.v && !L.released) { this.toHold(L); return; }
      if (L.v && !L.released) this.release(L);
      this.finish(L);
    }
  }
  chooseRoute(L) {
    const { a, move } = L, { route } = move, ar = this.m.arena;
    if (L.t < route.start) return;
    if (a.ctrl !== 'ai') {
      if (a.intent.mx) L.routeDir = sgn(a.intent.mx) * a.face;
    } else if (a.side === 'in' && ar.hasRing) {
      const near = ar.nearRope(a.x);
      if (move.whip || near.dist < 160 && L.v.hp < L.v.maxHp * .65) L.routeDir = near.dir * a.face;
    }
    if (L.t < route.end) return;
    L.routeChosen = true;
    const branch = L.routeDir < 0 ? route.back : L.routeDir > 0 ? route.forward : null;
    if (!branch) return;
    if (!routeMoves.has(branch)) routeMoves.set(branch, { ...move, ...branch, route: null });
    L.move = routeMoves.get(branch);
    L.noFollow ||= !!branch.noFollow;
  }
  drag(L, dt) {
    const { a, move, t } = L, D = move.drag, ar = this.m.arena;
    if (t < D.start || t > D.end || L.shift) { L.dragStep = 0; return; }
    const inside = ar.hasRing && a.side === 'in', near = ar.nearRope(a.x);
    const dir = a.ctrl === 'ai' ? (inside && near.dist < 95 ? -near.dir : 0) : sgn(a.intent.mx);
    if (L.dragOrigin == null) L.dragOrigin = a.x;
    const scale = a.dims.height / 94;
    const lo = Math.max(L.dragOrigin - D.max, (inside ? ar.ropeL : ar.x0) + (a.face > 0 ? 30 : 46) * scale);
    const hi = Math.min(L.dragOrigin + D.max, (inside ? ar.ropeR : ar.x1) - (a.face > 0 ? 46 : 30) * scale);
    const from = a.x;
    if (dir && lo <= hi) a.x = clamp(from + dir * D.speed * dt, lo, hi);
    L.dragStep = (a.x - from) * a.face / (D.speed * dt || 1);
    L.dragTravel = (L.dragTravel || 0) + Math.abs(a.x - from);
  }
  placeVictim(L) {
    const { a, v } = L;
    if (!v) return;
    // rough body position for cameras and targeting; the drawing uses the exact pose
    const j = v.joints; void j;
    v.x = clamp(v.pelvisX != null && v.pelvisLink === L ? v.pelvisX : a.x + a.face * 24, this.m.arena.x0, this.m.arena.x1);
    v.y = a.y; v.side = a.side;
  }
  reversalTiming(L) {
    const { v, move } = L, n = v.reversals || 0;
    if (move.revAt) return [move.revAt[0], (move.revAt[1] - move.revAt[0]) * Math.max(.6, 1 - n * .1)];
    const lead = L.fin ? .2 : B.reversalLead;
    const window = B.reversalWindow * Math.max(.5, 1 - n * .14) * (L.fin ? .7 : 1) * (v.char.style === 'tech' ? 1.2 : 1);
    return [lead, window];
  }
  reversal(L, dt) {
    const v = L.v, mv = L.move;
    if (!v || L.released) return;
    if (mv.sub) this.subCheck(L, dt);
    if (mv.roll) { this.rollCheck(L); return; }
    if (L.committed || v.strongDown && L.remainingDown > this.m.time - L.started) return;
    const [lead, win] = this.reversalTiming(L);
    L.rev.open = L.t >= lead && L.t <= lead + win;
    if (L.t > lead + win) { L.committed = true; L.rev.open = false; return; }
    if (v.has('dodge') && !L.rev.tried) {
      v.consume('dodge');
      L.rev.tried = true;
      if (L.rev.open) this.reverse(L); else this.m.emit('revFail', { v });
    }
    void dt;
  }
  reverse(L) {
    const m = this.m, { a, v } = L, mv = L.move;
    let id = v.moves.counter || 'hipToss';
    if (mv.revMove) {   // this one is only turned around with energy
      if (v.fin < (mv.revCost || 0)) { m.emit('revFail', { v, why: `에너지 ${mv.revCost} 필요` }); return; }
      v.fin -= mv.revCost || 0; id = mv.revMove;
      m.emit('sCounter', { f: v, a, name: MOVES[id].name, kind: 'reverse', cost: mv.revCost || 0 });
    }
    v.reversals = (v.reversals || 0) + 1;
    this.unlink(L);
    v.face = sgn(a.x - v.x) || -a.face; v.side = a.side; v.y = a.y; v.ground = true;
    v.stun = Math.max(v.stun, v.maxStun * .45);
    v.set('IDLE', { force: true });
    m.combat.addFin(v, B.finCounter); v.counters++;
    if (L.fin) a.fin = Math.max(a.fin, B.finMax * .3);
    m.addHype(9);
    m.hitstop(.16);
    m.emit('reversal', { f: v, a, fin: L.fin });
    if (v.studied && readsMove(v.studied, L) && habitReady(m, v)) habitMark(m, v, a, L.fin ? 'fin' : 'move');   // 버릇 연구: the move he studied
    // 역류 (REVERSE TIDE): learned from 역조, it rides a reversal when the energy is there. It strips 선항's blessing for
    // a while and drains the stun gauge; the captain and his vice captain shrug it off sooner
    if (v.reverseTide && v.fin >= B.tideCost) {
      v.fin -= B.tideCost;
      const ocean = !!(a.char && a.char.ow), top = ocean && (a.charId === 'godong' || a.charId === 'simyeon');
      if (ocean) a.oceanOff = top ? B.tideOffBoss : B.tideOff;
      a.stun = Math.max(1, a.stun - a.maxStun * (top ? B.tideStunBoss : ocean ? B.tideStun : B.tideStunPlain));
      a.regenDelay = B.stunRegenDelay;
      m.emit('reverseTide', { f: v, a, ocean });
    }
    const finisher = !!L.fin;
    this.begin(v, a, [id], { noReverse: true, counter: true, power: finisher ? B.finReversalHp : 1, counterHold: finisher });
  }
  // L in the window: roll out of the way, the attacker hits the mat
  rollCheck(L) {
    const v = L.v, mv = L.move, [t0, t1] = mv.roll;
    L.rev.open = L.t >= t0 && L.t <= t1;
    if (L.rev.tried || L.t > t1) return;
    if (v.ai && v.ctrl === 'ai') {
      if (L.rollAi == null) L.rollAi = v.ai.rng.chance(v.ai.D.rev * 1.5) ? t0 + v.ai.D.react * .25 + v.ai.rng.next() * (t1 - t0) * .5 : -1;
      if (L.rollAi > 0 && L.t >= L.rollAi) { L.rev.tried = true; this.rollAway(L); }
      return;
    }
    if (v.has('dodge')) { v.consume('dodge'); L.rev.tried = true; if (L.rev.open) this.rollAway(L); else this.m.emit('revFail', { v }); }
  }
  rollAway(L) {
    const m = this.m, { a, v } = L, ar = m.arena;
    this.unlink(L);
    const away = sgn(v.x - a.x) || a.face;
    const lo = ar.hasRing && v.side === 'in' ? ar.ropeL + 16 : ar.x0 + 20, hi = ar.hasRing && v.side === 'in' ? ar.ropeR - 16 : ar.x1 - 20;
    v.x = clamp(v.x + away * 36, lo, hi); v.y = ar.ground(v.x, a.y, v.side); v.ground = true;
    v.downClock = 0; v.downTime = .45; v.grabImm = 1; v.inv = .6; v.postMove = true;
    v.set('DOWN', { force: true }); m.anim.freezeBlend(v, .22);
    a.lieClip = 'downProne'; a.hs = .75; a.hsKind = 'lie'; a.x += a.face * 12;
    a.set('HITSTUN', { force: true, clip: 'downProne' }); m.anim.freezeBlend(a, .12);
    m.combat.damage(a, 2, 8, null, { src: 'self' });
    m.emit('rollAway', { a, v, move: L.move });
  }
  // holds on the mat: mash to break out
  subCheck(L, dt) {
    const v = L.v, mv = L.move;
    if (L.t < mv.sub[0] || L.t > mv.sub[1]) { L.subOn = false; return; }
    L.subOn = true;
    const S = holdStrength(L.a, v, { big: !!L.fin || mv.hp >= 14 });
    let n = mash(v, dt, S) * pressK(v);
    if (v.ai && v.ctrl === 'ai') n += v.ai.rng.chance(dt * v.ai.D.mash * .8 * aiMashK(v)) ? 1 : 0;
    n *= holdGrip(S);
    const power = (.5 + .5 * v.hp / v.maxHp) * Math.sqrt(v.stats.grp / L.a.stats.grp);
    L.esc = Math.max(0, (L.esc || 0) + n * 8.5 * power - dt * 9);
    if (L.esc >= 100) this.subEscape(L);
  }
  subEscape(L) {
    const m = this.m, { a, v } = L;
    this.unlink(L);
    v.downClock = 0; v.downTime = .35; v.grabImm = 1.2; v.inv = .5; v.postMove = true;
    v.set('DOWN', { force: true }); m.anim.freezeBlend(v, .2);
    if (a.alive) { a.gettingUp = { wait: .1, dur: .5 / a.stats.rec, prot: .2, clip: 'getupSup' }; a.set('GET_UP', { force: true }); m.anim.freezeBlend(a, .15); }
    m.emit('subEscape', { a, v, move: L.move });
  }
  // end of a lift: keep holding them (어깨 메기 -> carrying)
  toHold(L) {
    const m = this.m, { a, v, move } = L;
    this.unlink(L);
    m.anim.freezeBlend(a, .08); m.anim.freezeBlend(v, .08);
    m.emit('moveEnd', { a, move });
    if (!m.grapple.beginCarry(a, v)) { a.set('IDLE', { force: true }); v.set('IDLE', { force: true }); }
  }
  unlink(L) {
    const i = this.m.links.indexOf(L);
    if (i >= 0) this.m.links.splice(i, 1);
    if (L.a.link === L) L.a.link = null;
    if (L.v && L.v.link === L) L.v.link = null;
  }
  cancel(L, why) {
    const { a, v } = L;
    this.unlink(L);
    if (v && L.abyss && !L.released) {   // half through the mat already: they go on down
      L.released = true; L.relV = v; this.abyssUnder(L, v);
      if (a.alive && a.st === 'WRESTLING_MOVE') a.set('IDLE', { force: true });
      this.m.emit('moveCancel', { a, v, why });
      return;
    }
    if (v) {
      this.m.anim.freezeBlend(v, .15); v.y = this.m.arena.ground(v.x, v.y, v.side); v.ground = true;
      const rest = v.strongDown ? L.remainingDown - (L.fin ? 0 : this.m.time - L.started) : 0;
      if (v.alive && rest > 0) { v.downTime = rest; v.downClock = 0; v.grabImm = .45; v.set('DOWN', { force: true }); }
      else if (v.alive) { v.grabImm = 1; v.inv = .4; v.stun = Math.max(v.stun, v.maxStun * .3); v.set('IDLE', { force: true }); }
    }
    if (a.alive && a.st === 'WRESTLING_MOVE') a.set('IDLE', { force: true });
    this.m.emit('moveCancel', { a, v, why });
  }
  event(L, t, k, o) {
    const m = this.m, { a, move } = L, v = L.v || L.relV;
    if (o.d && v?.alive) {
      // slammed onto a chair lying on the mat: the chair breaks and the rest of the move hits twice as hard
      const matImpact = k === 'impact' && !(move.precise && o.contact);
      if (matImpact && !L.chairK) { const ch = m.props.under(v); if (ch) { L.chairK = L.fin ? B.chairSlamFin : B.chairSlam; m.emit('chairSlam', { a, v, x: ch.x, y: ch.y, k: L.chairK }); if (!ch.owned) m.props.breakProp(ch, 'slam'); } }
      // career mastery: a little more damage per level; each landed move (a finisher once) counts as one use
      const key = L.fin ? 'fin:' + L.fin.id : move.id, tag = L.fin ? 'fin' : L.part;
      // slammed onto the mat in the ring: a bonus that grows with how big the foe is next to you
      const ring = matImpact && v.side === 'in' && m.arena.hasRing ? B.slamBonus + B.slamBonusStrong * clamp(v.maxHp / Math.max(1, a.maxHp) - .8, 0, 1) : 0;
      if (ring && !L.slamSaid) { L.slamSaid = 1; if (ring >= .2) m.emit('slamBonus', { a, v, k: ring }); }
      if (L.crit && k === 'impact' && !L.critSaid) { L.critSaid = 1; m.emit('crit', { a, v, x: v.x, y: v.y - 40, move }); }
      let ck = L.crit ? B.critMul : 1, hp = move.hp * L.power * o.d * (1 + (a.mastery && a.mastery[key] || 0)) * (L.chairK || 1) * (1 + ring) * ck, st = move.stun * o.d * (L.stale || 1) * (L.chairK ? 1.3 : 1) * (L.crit ? B.critStun : 1) + (L.crit && k === 'impact' ? v.maxStun * B.critStunFlat * o.d : 0);
      // the gauge first, then the body: a share of the whole gauge for 60% of the damage; once it is broken, 120%
      if (!L.broken) { if (!L.fin && move.stun > 0) st = stunShare(move, v) * o.d * (L.stale || 1) * (L.chairK ? 1.3 : 1) * (L.crit ? B.critStun : 1); hp *= L.fin ? B.stunPhase.finHp : B.stunPhase.hp; }
      else if (!L.fin) hp *= B.stunPhase.brokenHp;
      if (L.usedTag !== tag) { L.usedTag = tag; a.moveUses[key] = (a.moveUses[key] || 0) + 1; }
      const tide = !!(v.char && v.char.ow && B.tideMoves.includes(move.id)), tks = tide ? B.tideMoveStun : 1;   // 역조's moves on 선항 레슬링
      // the weapon war: the body comes down on an unfolded table: this blow, exactly x3 health (the stun as it is), and the table is gone
      let tk = tide ? B.tideMoveHp : 1;
      const W = m.special && m.special.war, T = W && matImpact && !L.tableHit ? W.tableUnder(v) : null;
      if (T) { L.tableHit = true; tk *= B.tableK; W.breakTable(T, a, v); }
      if (tide && !L.tideSaid && (hp > 0 || st > 0)) { L.tideSaid = 1; m.emit('tideBite', { a, v, x: v.x, y: v.y - 50, move }); }
      m.combat.damage(v, hp * L.momentum * tk, st * L.momentum * tks, a, { move, pierce: tide, impact: k === 'impact', table: !!T });
      if (matImpact && m.special && m.special.deck && !move.abyss) m.special.deck.impact(L, a, v, move, o);   // the collapsing deck: the plate under the body cracks or breaks (심해 낙하 makes its own hole)   // the collapsing deck: the plate under the body cracks or breaks
      if (L.hitPart !== L.part && (hp > 0 || st > 0)) {
        L.hitPart = L.part;
        m.emit('moveLand', { L, a, v, move });
      }
      if (!L.fin) m.combat.addFin(a, move.gain * o.d); else if (v) v.finishersTaken += o.d > .4 ? 1 : 0;
      v.combo.n = Math.max(1, v.combo.n); v.flash = .12; v.hitShake = .2;
    }
    const pos = this.contactPoint(L, o);
    m.emit('moveEvent', { L, a, v, move, k, o, x: pos[0], y: pos[1], fin: L.fin });
    if (k === 'impact') {
      m.hitstop(L.fin ? .16 + .03 * o.p : .06 + .04 * o.p);
      m.addHype(2 + o.p * 2);
      if (move.quake) this.quake(L, move.quake);
      if (move.abyss && !L.abyss && L.v && L.v.alive && a.side === 'in' && m.arena.hasRing) this.abyssBreak(L);
    } else if (k === 'smack') m.hitstop(.07);
  }
  // ---- 심해 낙하 through the mat (2026-12-06) ----
  // the head goes through the canvas: the hole opens where it went in, wide enough for the body to lie in when it comes back up
  abyssBreak(L) {
    const m = this.m, ar = m.arena, { a, v } = L, hw = Math.max(B.abyssHoleW, v.dims.height + 16) / 2, head = v.joints.x(J.head);
    const x = clamp(head + a.face * (hw - 14), ar.ropeL + hw + 6, ar.ropeR - hw - 6);
    const H = { x, w: hw * 2, t: 0, open: B.abyssHole, close: B.abyssClose, seed: (Math.round(x) * 31 + m.fighters.indexOf(v) * 7 + 3) % 997 };
    ar.holes.push(H);
    L.abyss = { t0: L.t, hole: H, bottom: false };
    ar.slam(x, 2.6);
    m.emit('abyssBreak', { a, v, H, x: head, y: ar.matY });
  }
  // how far under the mat the body is: through the canvas at once, stuck a beat with the legs kicking, then all of it gone
  abyssSink(L) {
    const v = L.v, A = L.abyss;
    if (!v) return;
    const s = L.t - A.t0;
    v.sinkY = abyssDepth(s, v.dims.height); v.sinkHole = A.hole;
    if (!A.bottom && s >= ABYSS_GONE) { A.bottom = true; this.abyssBottom(L, v); }
  }
  abyssBottom(L, v) {   // the bottom under the ring: more damage, a boom from under the apron
    const m = this.m, H = L.abyss.hole;
    if (v.alive) m.combat.damage(v, B.abyssBottomHp * (L.a.stats.grp || 1), 0, L.a, { src: 'abyss' });
    m.emit('abyssBottom', { a: L.a, v, H, x: H.x, y: m.arena.floorY });
  }
  // the move ends with the body under the ring: nothing to land on and nobody can reach them; they lie down there until the
  // floor closes and lifts them back up (abyssTick)
  abyssUnder(L, v) {
    const m = this.m, ar = m.arena, H = L.abyss.hole;
    if (!L.abyss.bottom) { L.abyss.bottom = true; this.abyssBottom(L, v); }
    v.link = null; v.dropRag(); v.side = 'in'; v.x = H.x; v.y = ar.matY; v.ground = true; v.vx = v.vy = 0;
    if (L.fin && !L.broken && v.stun > 0) v.stun = 0;   // a finisher on a gauge that held: broken outright
    v.strongDown = true; v.downs++; v.downClock = 0; v.postMove = false; v.moveChain = 0;
    v.downTime = Math.max(0, H.open - H.t) + H.close + B.abyssLie;
    v.grabImm = 99; v.inv = 99; v.protect = 0; v.lieClip = 'downProne';
    v.set('DOWN', { force: true });
    v.hidden = true; v.sinkY = 0; v.sinkHole = null;
    v.abyss = { hole: H, phase: 'under', t: 0, by: L.a };
    v.expr = 'dizzy'; v.exprT = 1.6;
    m.emit('down', { f: v, a: L.a, n: v.downs, quiet: false, fin: !!L.fin });
    m.emit('release', { a: L.a, v, move: L.move, L });
  }
  abyssTick(f, dt) {
    const m = this.m, A = f.abyss, H = A.hole;
    A.t += dt;
    if (A.phase === 'under') {
      f.downClock = 0;   // the down counts from when they are back on the mat
      if (H.t >= H.open || !m.arena.holes.includes(H)) {
        A.phase = 'rise'; A.t = 0; f.hidden = false; f.x = H.x; f.y = m.arena.matY; f.sinkHole = H; f.sinkY = ABYSS_RISE; f.downTime = H.close + B.abyssLie;
        m.emit('abyssClose', { f, H });
      }
      return;
    }
    const k = clamp01(A.t / (H.close * RISE_PART));
    f.sinkY = ABYSS_RISE * (1 - k * k * (3 - 2 * k));
    if (A.t >= H.close) { f.abyss = null; f.sinkY = 0; f.sinkHole = null; f.inv = 0; f.grabImm = 0; f.hidden = false; m.emit('abyssShut', { f, H }); }
  }
  contactPoint(L, o) {
    const v = L.v || L.relV || L.a;
    if (o.contact === 'knee') return [L.a.joints.x(J.kN), L.a.joints.y(J.kN)];
    if (o.contact === 'pelvis') return [v.joints.x(J.pelvis), v.joints.y(J.pelvis)];
    if (v.joints) { const j = v.joints, i = o.body ? 1 : 0; return [j.x(i), o.body || L.move.vf === undefined ? j.y(i) : L.a.y]; }
    return [v.x, v.y];
  }
  quake(L, r) {
    const m = this.m, cx = L.v ? L.v.x : L.a.x;
    for (const o of m.fighters) if (o !== L.a && o !== L.v && L.a.isFoe(o) && o.alive && !o.link && o.ground && o.inv <= 0 && Math.abs(o.x - cx) < r && STATES[o.st].hit && Math.abs(o.y - L.a.y) < 24) m.combat.knock(o, sgn(o.x - cx) * 150, -150, 14, L.a, 2);
  }
  sweep(L, mv) {
    const m = this.m, { a } = L, y = yawAt(mv, L.t) * Math.PI / 180, reach = mv.sweep + 34, vx = a.x + a.face * Math.cos(y) * reach;
    for (const o of m.fighters) {
      if (o === a || o === L.v || !a.isFoe(o) || !o.alive || o.link || o.inv > 0 || o.unstoppable || L.swept.has(o) || !STATES[o.st].hit) continue;
      const lo = Math.min(a.x, vx), hi = Math.max(a.x, vx);
      if (o.x > lo - 8 && o.x < hi + 8 && Math.abs(o.y - a.y) < 40) { L.swept.add(o); m.combat.knock(o, sgn(o.x - a.x) * 260, -170, 20, a, 4); m.hitstop(.08); m.emit('sweep', { a, o }); }
    }
  }
  release(L) {
    const m = this.m, { a, v, move } = L;
    L.released = true; L.committed = true;
    if (!v) return;
    v.link = null; L.v = null; L.relV = v;
    if (L.abyss) { this.abyssUnder(L, v); return; }   // 심해 낙하: they went through the mat
    // what is left of a strong down carries on after the move, unless the move stands them up and sends them off (the whip to the
    // ropes, onto the turnbuckle, a stagger): 2026-11-30, a whip from a strong down used to fling them like a doll
    const standsUp = !!(move.whip || move.toSeat || move.stagger);
    const remaining = standsUp ? 0 : Math.max(0, L.remainingDown - (L.fin ? 0 : m.time - L.started));
    if (standsUp) v.strongDown = false;
    // stood up out of a strong down: the gauge comes back as if they had got up, and cannot break again at once
    if (standsUp && L.fromStrong && !remaining) v.breakGuard = B.rebreakGuard;
    if (!remaining && move.toSeat && v.hp > 0) { m.combo.seat(v, a, move.seatAlign ? a.face : undefined); m.emit('release', { a, v, move, L }); return; }
    // a victim spun half way round (yaw) faces the other way when let go
    const yawFlip = move.yaw && Math.cos(yawAt(move, L.t) * Math.PI / 180) < 0 ? -1 : 1;
    v.side = a.side; v.ground = false; v.face = a.face * move.vf * (L.faceFlip || 1) * yawFlip;
    const vel = move.vel || [0, -60, 0], k = 1 / Math.sqrt(v.stats.kbr);
    if (!remaining && move.whip) {
      const dir = a.face * (move.throwDir || 1);
      if (L.usedTag !== L.part && !L.fin) a.moveUses[move.id] = (a.moveUses[move.id] || 0) + 1;
      v.face = dir; v.ground = true; v.y = a.y;
      v.whip = { dir, t: 0, speed: 290, back: false, lean: 0, max: .85, by: a };
      if (move.chooseRope) {
        const rope = dir < 0 ? m.arena.ropeL : m.arena.ropeR;
        v.whip.outMax = Math.max(1.6, Math.abs(rope - v.x) / 290 + .2);
        v.whip.max = Math.max(.85, Math.abs(rope - a.x) / 262 + .15);
      }
      if (move.hangRope) { const rope = dir < 0 ? m.arena.ropeL : m.arena.ropeR; v.whip.hang = true; v.whip.outMax = Math.max(1.2, Math.abs(rope - v.x) / 290 + .35); }   // 로프에 걸기: they stay on the rope
      v.set('WHIPPED', { force: true }); v.stun = Math.max(v.stun, L.fromStrong ? getUpStun(v) : v.maxStun * .34); v.vx = dir * 290;
      m.emit('whip', { a, v });
      return;
    }
    if (!remaining && move.stagger && v.hp > 0 && (v.grabCount || 0) < 2 && L.part === L.parts.length - 1) { v.ground = true; v.y = a.y; v.stun = Math.max(L.fromStrong ? getUpStun(v) : 6, v.stun); m.combat.stagger(v, 1.0, a); v.vx = a.face * 110; v.face = move.vf > 0 ? a.face : -a.face; m.emit('release', { a, v, move, L }); return; }
    const ringout = move.tags?.includes('ringout') && this.throwRopeDistance(a) <= B.liftThrowRange;
    if (v.hp <= 0 && m.koAllowed(v)) m.knockOut(v, a, a.face * vel[0] * k, vel[1], vel[2] * a.face);
    else {
      if (L.fin && !L.broken && v.stun > 0) v.stun = 0;   // a finisher on a gauge that held: broken outright
      const broke = L.stunAlive && v.stun <= 0;
      v.downClock = 0;
      if (remaining > 0) {
        v.downTime = remaining;
        if (!L.fin && !L.counterHold) v.moveChain = (v.moveChain || 0) + 1;
        v.grabImm = L.fin ? 0 : v.moveChain < chainAllow(v).n ? .45 : 60;
      } else if (broke) {
        v.strongDown = true;
        v.downs++; v.downTime = m.stun.downTime(v); v.grabImm = 0; v.postMove = false;
      }
      else {
        if (v.strongDown) v.stun = Math.max(v.stun, v.maxStun * B.stunAfterMove);
        v.strongDown = false;
        // one down can carry a short chain of moves; after the last one the body is left alone until it stands
        v.postMove = true; v.moveChain = (v.moveChain || 0) + (L.counterHold ? 0 : 1);
        const ca = chainAllow(v), more = !L.fin && v.moveChain < ca.n;
        v.grabImm = more ? .45 : 60;
        v.downTime = (B.moveDownTimes[ca.i] || B.moveDownTime) * (L.fin ? 1.6 : 1);
        // a 보조 기술 opens the down: the move is not counted, they can be picked up, and left lying they get up dazed
        if (move.pos === 'aux' && !v.auxOpened && m.time - (v.auxOpenAt != null ? v.auxOpenAt : -99) >= B.auxOpenGap) {
          v.moveChain--; v.grabImm = .45; v.auxOpened = 1; v.auxOpenAt = m.time; v.auxDaze = 1; v.downTime = Math.max(v.downTime, B.auxDown);
          m.emit('auxOpen', { a, v, move });
        }
        if (L.fin) v.downs++;
      }
      v.set('DOWN', { force: true });
      // A finisher counter keeps the landing close enough to pick them up once the animation ends.
      v.ragdoll(L.counterHold ? 0 : a.face * vel[0] * k, L.counterHold ? 0 : vel[1], vel[2] * a.face, ringout);
      if (move.tags?.includes('ringout')) v.thrownOut = { by: a, t: m.time };
      m.emit('down', { f: v, a, n: v.downs, quiet: !broke, fin: !!L.fin });
    }
    v.expr = 'dizzy'; v.exprT = 1.6;
    m.emit('release', { a, v, move, L });
  }
  finish(L) {
    const { a, move } = L, m = this.m;
    this.unlink(L);
    if (!a.alive) return;
    const c = compileMove(move), last = c.A[c.A.length - 1].p;
    m.anim.freezeBlend(a, .12);
    if (move.turnWithYaw && Math.cos(yawAt(move, move.dur) * Math.PI / 180) < 0) a.face *= -1;
    a.x += a.face * last[PF.ox];
    a.ground = true; a.y = m.arena.ground(a.x, a.y, a.side);
    const v = L.relV;
    if (L.counterHold && m.phase === 'fight' && v?.alive && !v.link && v.st === 'DOWN' && v.side === a.side && Math.abs(v.x - a.x) <= B.finReversalGrabRange) {
      a.set('IDLE', { force: true });
      m.anim.freezeBlend(v, .16);
      if (m.grapple.beginHold(a, v, 'front')) { m.emit('moveEnd', { a, move }); return; }
    }
    const selfT = (move.self || .2) / a.stats.rec * .5;
    if (move.sitout || last[0] < -45 || last[0] > 45) { a.gettingUp = { wait: selfT * .5, dur: .5 / a.stats.rec, prot: .25, clip: last[0] < 0 || move.sitout ? 'getupSup' : 'getupProne' }; a.set('GET_UP', { force: true }); }
    else { a.landT = Math.max(.07, selfT * .6); a.set('IDLE', { force: true }); }
    if (move.endApron && m.arena.hasRing) { const ar = m.arena, left = a.x < ar.mid; a.side = 'out'; a.x = left ? ar.ropeL - 9 : ar.ropeR + 9; a.y = ar.matY; a.ground = true; a.vx = a.vy = 0; a.set('APRON', { force: true }); }
    m.emit('moveEnd', { a, move });
  }
  throwRopeDistance(f) {
    const ar = this.m.arena;
    return f.face > 0 ? ar.ropeR - f.x : f.x - ar.ropeL;
  }
}
