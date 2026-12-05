// 파도 매치 (the wave match, 6F 쇄파). The LEVIATHAN rides a storm. Before the first big wave a warning light shows which
// side's rope is in danger; the wave tears that rope off, and that edge of the ring stays open to the sea until the end.
// Then the water rises round the ring: standing in it costs health every second (B.waveWaterHp of the most a second), the
// cargo crates afloat in front of the ring are dry and lead to the other side. Every big wave after that is announced
// and leans the deck one way for a few seconds: downhill one runs faster and stops later, uphill slower, a body slides.
//   The open edge (PhysicsSystem.edge): slower than B.waveFall one stops at it; a run, a whip, a big blow take one over.
//   Back in: W by either apron (the existing way in), the near one quick but easy to guard; or up onto the crates (W from
//   the water) and along them to the other side.
// KO wins; no count-out. Simulation only: WaveRenderer draws the water, the crates, the warnings; MatchScene leans the
// picture by the same slope the bodies feel.
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { clamp, sgn } from '../core/util.js';
import { MOVES } from '../data/moves.js';
import { GRAB_SLOTS } from './CharacterController.js';

const DRY = new Set(['ENTER_RING', 'EXIT_RING', 'APRON', 'HANG', 'CLIMB', 'PERCH', 'TAGWAIT', 'INTRO']);
const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

export class WaveMatch {
  constructor(m, cfg = {}) {
    this.m = m; const ar = m.arena;
    this.side = cfg.waveSide === 'L' || cfg.waveSide === 'R' ? cfg.waveSide : (m.rng.next() < .5 ? 'L' : 'R');   // the rope the first wave takes
    this.state = 'calm'; this.warnT = 0; this.brokeAt = null;   // calm -> warn -> broken
    this.water = 0; this.t = 0;
    this.tilt = null; this.nextTilt = null; this.tilts = 0;
    ar.open = { L: false, R: false }; ar.flooded = false; ar.lane = this;
    this.x0 = ar.ropeL - ar.apron - B.laneOut; this.x1 = ar.ropeR + ar.apron + B.laneOut;   // the crate lane
    const n = Math.max(4, Math.round((this.x1 - this.x0) / 34));
    this.crates = Array.from({ length: n }, (_, i) => ({ x: this.x0 + (i + .5) * (this.x1 - this.x0) / n, w: (this.x1 - this.x0) / n - 2, ph: (i * 1.73) % 6.28, tint: i % 3 }));
    m.on('edgeFall', e => this.overEdge(e));
  }
  get open() { return this.state === 'broken' ? this.side : null; }
  get dir() { return this.side === 'L' ? -1 : 1; }
  get slope() { const T = this.tilt; return T && T.k > 0 ? T.dir * T.k : 0; }
  get laneOn() { return this.water > .6; }
  // the open edge (the apron's outer edge on that side), and the rope line it hangs from
  edgeX() { return this.m.arena.ledge(this.side); }
  ropeX(side = this.side) { const ar = this.m.arena; return side === 'L' ? ar.ropeL : ar.ropeR; }
  // the crates' top at x (they bob), whether x is along them
  surface() { return this.m.arena.floorY - B.waveDepth * this.water; }
  top(x) { return this.surface() - B.crateH + Math.sin(this.t * 2.2 + x * .045) * 1.5; }
  within(x) { return x >= this.x0 && x <= this.x1; }
  // ground for PhysicsSystem: on the crates for those riding them, or coming down onto them from a jump out of the water
  // (a fall from the ring goes past them, into the water: they float in front of the ring, not beside it)
  groundOf(f, g) {
    const ar = this.m.arena;
    if (ar.flooded && f.side === 'out' && f.x > ar.ropeL - ar.apron && f.x < ar.ropeR + ar.apron) g = ar.floorY;   // in front of the ring: no apron to land on
    if (!this.laneOn || f.side !== 'out' || !this.within(f.x)) return g;
    const top = this.top(f.x), m = this.m;
    if (f.onLane) return top;
    const fromBelow = m.time - Math.max(f.wetAt ?? -9, f.laneAt ?? -9) < 1.4;
    if (!f.ground && f.vy >= 0 && f.y <= top + 5 && fromBelow) return top;
    return g;
  }
  // standing (or lying) in the water: outside, on the floor, not on the crates, the apron or the way in
  submerged(f) {
    const ar = this.m.arena;
    return this.water > .5 && f.side === 'out' && !f.onLane && f.y >= ar.floorY - 8 && !DRY.has(f.st) && !f.link;
  }

  // ---- per frame
  update(dt) {
    const m = this.m, ar = m.arena;
    this.t += dt;
    if (m.phase === 'fight') {
      if (this.state === 'calm' && m.clock >= B.waveWarnAt) { this.state = 'warn'; this.warnT = 0; ar.warn = this.side; m.emit('waveWarn', { side: this.side, x: this.ropeX(), t: B.waveWarn }); }
      if (this.state === 'warn') { const a = Math.floor(this.warnT / 1.1); this.warnT += dt; if (Math.floor(this.warnT / 1.1) > a && this.warnT < B.waveWarn - .4) m.emit('waveAlarm', { side: this.side }); if (this.warnT >= B.waveWarn) this.breakRope(); }
      if (this.state === 'broken') {
        this.water = Math.min(1, this.water + dt / B.waveRise);
        this.tiltTick(dt);
      }
    }
    const S = this.slope;
    for (const f of m.fighters) {
      if (f.gone) continue;
      f.slope = S && !f.link ? S : 0;
      const top = this.laneOn && f.side === 'out' && this.within(f.x) ? this.top(f.x) : null;
      f.onLane = top != null && f.ground && !f.rag && !f.link && !DRY.has(f.st) && Math.abs(f.y - top) < 3;   // (climbing in passes the crates' height)
      if (f.onLane) f.laneAt = m.time;
      const wet = f.alive && this.submerged(f);
      if (wet) f.wetAt = m.time;
      f.wade = f.onLane ? B.crateSpeed : wet && !f.rag ? B.waterSpeed : 1;
      if (wet && !f.wet) m.emit('waterIn', { f, x: f.x, y: ar.floorY - B.waveDepth * this.water });
      else if (!wet && f.wet) m.emit('waterOut', { f, crate: f.onLane });
      f.wet = wet;
      if (wet && m.phase === 'fight' && f.st !== 'KO') { f.waterLost = (f.waterLost || 0) + f.maxHp * B.waveWaterHp * dt; m.combat.damage(f, f.maxHp * B.waveWaterHp * dt, 0, null, { src: 'water', pierce: true }); }
      // a body lying on the leaning deck slides downhill
      if (S && f.rag && f.rag.ground) for (let i = 0; i < 11; i++) f.rag.push(i, S * B.tiltRag * dt, 0);
      // the computer walking to the open edge does not run at it
      if (f.ai && f.ctrl === 'ai' && this.open && f.side === 'in' && f.running && f.fsm.is('MOVE', 'IDLE') && sgn(f.vx) === this.dir && Math.abs(this.edgeX() - f.x) < 100) f.running = false;
    }
  }
  breakRope() {
    const m = this.m, ar = m.arena, d = this.dir, rx = this.ropeX();
    this.state = 'broken'; this.brokeAt = m.clock; this.breakT = this.t; ar.open[this.side] = true; ar.flooded = true; ar.freeFloor = true; ar.warn = null;
    ar.ropes[this.side].d = 0; ar.ropes[this.side].v = 0;
    m.emit('waveBreak', { side: this.side, x: rx, y: ar.matY });
    // the wave over the side: anybody standing by that rope is knocked flat toward the middle
    for (const f of m.fighters) {
      if (!f.alive || f.st === 'KO' || f.link || f.gone) continue;
      const nearIn = f.side === 'in' && Math.abs(f.x - rx) < B.waveHitR, nearOut = f.side === 'out' && sgn(f.x - ar.mid) === d && Math.abs(f.x - rx) < B.waveHitR + ar.apron + 70;
      if (!nearIn && !nearOut) continue;
      m.combat.damage(f, B.waveHitHp, B.waveHitStun, null, { src: 'wave' });
      if (f.alive && f.st !== 'KO') m.combat.launch(f, -d * (nearIn ? 170 : 90), -150, -d * 2.5, null);
      m.emit('waveHit', { f, x: f.x, y: f.y - 60 });
    }
  }
  tiltTick(dt) {
    const m = this.m;
    if (this.nextTilt == null) this.nextTilt = this.brokeAt + B.tiltFirst;
    if (!this.tilt && m.clock >= this.nextTilt - B.tiltWarn) {
      const dir = m.rng.next() < B.tiltOpen ? this.dir : -this.dir;
      this.tilt = { dir, t: 0, k: 0, hit: false }; this.tilts++;
      m.emit('tiltWarn', { dir, t: B.tiltWarn });
    }
    const T = this.tilt;
    if (!T) return;
    T.t += dt;
    const w = B.tiltWarn, a = w + B.tiltIn, b = a + B.tiltHold, c = b + B.tiltOut;
    T.k = T.t < w ? 0 : T.t < a ? ease((T.t - w) / B.tiltIn) : T.t < b ? 1 : T.t < c ? 1 - ease((T.t - b) / B.tiltOut) : 0;
    if (T.t >= w && !T.hit) { T.hit = true; m.emit('tiltHit', { dir: T.dir }); }
    if (T.t >= c) { this.tilt = null; this.nextTilt = m.clock + B.tiltEvery + m.rng.next() * B.tiltRand; m.emit('tiltEnd', { dir: T.dir }); }
  }
  // gone over the open edge (PhysicsSystem): a whip, a blow or a run at that speed tumbles into the water
  overEdge(e) {
    const f = e.f, m = this.m;
    if (!f.alive || f.st === 'KO') return;
    const by = f.whip && f.whip.by || f.lastHitBy || null;
    if (f.fsm.is('WHIPPED', 'HITSTUN', 'STAGGER', 'ATTACK', 'MOVE', 'IDLE')) {
      f.whip = null;
      m.combat.launch(f, e.dir * Math.max(110, Math.abs(e.v) * .6), -90, e.dir * 2.6, by && by !== f ? by : null);
    }
    m.emit('overEdge', { f, dir: e.dir, by });
  }

  // ---- the computer
  // where they stand: the open edge's side, how far from it (inside), the near apron for one in the water
  guardedSide(t) {   // the side whose way in the other one (standing in the ring) covers, if any
    const ar = this.m.arena;
    if (!t || t.side !== 'in' || !t.fsm.is('IDLE', 'MOVE', 'GUARD', 'ATTACK', 'TAUNT')) return null;
    if (t.x - ar.ropeL < 120) return 'L';
    if (ar.ropeR - t.x < 120) return 'R';
    return null;
  }
  // choices beside the usual ones; true when it has settled on one outright
  aiChoose(ai, t, add) {
    const f = ai.f, m = this.m, ar = m.arena;
    const set = o => { if (!ai.goal || ai.goal.name !== o.name) { ai.goal = Object.assign({ t: 0 }, o); ai.goalT = 0; } ai.note = o.note; return true; };
    // in the water (or on the crates): back in, by the near apron, or along the crates to the other side if that one is covered
    if (f.side === 'out' && this.state === 'broken') {
      const g = ai.goal;
      if (g && g.name === 'waveBack' && g.t < 14) return true;
      return set({ name: 'waveBack', data: null, note: '링으로 복귀' });
    }
    if (f.side !== 'in') return false;
    // a wave is coming at the rope: away from it
    if (this.state === 'warn' && Math.abs(f.x - this.ropeX()) < B.waveHitR + 40) return set({ name: 'waveAvoid', data: { side: this.side }, note: '파도 피하기' });
    // the deck about to lean (or leaning) toward the open edge: not by it, unless the other one is the one in front of it
    const T = this.tilt;
    if (this.open && T && T.dir === this.dir && Math.abs(this.edgeX() - f.x) < 140 && !(t.side === 'in' && Math.abs(this.edgeX() - t.x) < Math.abs(this.edgeX() - f.x))) return set({ name: 'waveAvoid', data: { side: this.side }, note: '기우는 쪽 피하기' });
    // the other one in the water: wait where they will climb back
    if (t.side === 'out' && this.state === 'broken' && t.alive && t.st !== 'KO') return set({ name: 'waveGuard', data: t, note: '복귀 막기' });
    // the other one by the open edge with me further in: in close and hit them over it
    if (this.open && t.side === 'in' && !t.link && Math.abs(this.edgeX() - t.x) < 130 && Math.abs(this.edgeX() - f.x) > Math.abs(this.edgeX() - t.x) && Math.abs(t.x - f.x) < 220) add('waveShove', 7 * (.6 + ai.D.pick), t);
    // 쇄파 himself: whatever lies or reels in reach is taken up, to be swung round and sent into the sea (aiHold)
    if (this.open && this.shark(f) && t.side === 'in' && t.grabbable && Math.abs(t.x - f.x) < 200) add('grab', B.waveSharkGrab * (.6 + ai.D.pick), t);
    return false;
  }
  // every frame, before the usual defence: the one rushing at me at the open edge (a run, a running blow): step aside late
  aiReact(ai) {
    const f = ai.f, m = this.m;
    if (!this.open || f.side !== 'in' || !f.fsm.is('IDLE', 'MOVE', 'GUARD') || f.dodgeCd > 0) return false;
    const e = this.edgeX(), d = this.dir;
    if (Math.abs(e - f.x) > 150) return false;   // within a run's slide of the open edge
    for (const o of m.fighters) {
      if (!f.isFoe(o) || !o.alive || o.side !== 'in') continue;
      const s = ai.seen(o), toward = sgn(f.x - s.x) === d, fast = Math.abs(s.vx || 0) > 140 && sgn(s.vx) === d;
      const rush = s.atk && s.atk.d.run || fast && (s.st === 'MOVE' || s.st === 'ATTACK');
      if (!rush || !toward) continue;
      // where they are now, as far as one can tell from the delayed picture, and how soon they arrive
      const v = Math.max(140, Math.abs(s.vx || 200)), gap = Math.abs(s.x + d * v * ai.D.react - f.x), eta = gap / v;
      if (eta > .34 || gap < 14) continue;
      if (m.time < (ai.waveNoDodge || 0)) return false;   // already read this one wrong: no second guess for a moment
      if (!ai.rng.chance(.35 + ai.D.dodge * 1.3)) { ai.waveNoDodge = m.time + .45; return false; }
      f.intent.mx = -d; ai.tap('dodge'); ai.note = '피하기 — 물로!';   // roll back toward the middle, through them
      return true;
    }
    return false;
  }
  aiExec(ai, g, dt) {
    const f = ai.f, m = this.m, ar = m.arena, t = g.data;
    switch (g.name) {
      case 'waveBack': {
        if (f.side === 'in') { ai.planT = 0; ai.goal = null; return; }
        if (!f.fsm.is('IDLE', 'MOVE')) return;
        const foe = f.nearestFoe(9999), nearL = Math.abs(f.x - (ar.ropeL - ar.apron)) < Math.abs(f.x - (ar.ropeR + ar.apron)), near = nearL ? 'L' : 'R', far = nearL ? 'R' : 'L';
        // how bad a way in is: covered at the open edge (a blow sends one straight back into the water), covered where
        // the rope still holds (hit, but one stays in), or free
        const guard = this.guardedSide(foe), risk = s => s !== guard ? 0 : this.m.arena.open[s] ? 2 : 1;
        const pick = () => this.laneOn && risk(far) < risk(near) ? far : near;
        if (!g.way) { g.way = pick(); g.pickT = g.t; }
        else if (g.t > 10 && g.way !== near && !f.onLane) { g.way = near; g.pickT = g.t; }   // long enough in the water: the near one, whatever waits there
        else if (risk(g.way) === 2 && g.t - (g.pickT || 0) > 3 && g.t <= 10) { const w = pick(); if (w !== g.way) { g.way = w; g.pickT = g.t; } }
        const ax = g.way === 'L' ? ar.ropeL - ar.apron : ar.ropeR + ar.apron, d = Math.abs(f.x - ax);
        if (g.way === near && !f.onLane) {   // straight to the apron and up
          if (d > 26) { ai.move(ax + (g.way === 'L' ? -1 : 1) * 16, 8); return; }
          if (ai.wait <= 0) { ai.tap('jump'); ai.wait = .6; }
          return;
        }
        // the crates: onto them away from the apron (a jump by the apron is the way in), along them, and up at the far end
        if (!f.onLane) {
          const bx = clamp(f.x, ar.ropeL - ar.apron + 70, ar.ropeR + ar.apron - 70);
          if (Math.abs(f.x - bx) > 10) { ai.move(bx, 6); return; }
          if (ai.wait <= 0 && f.ground) { f.intent.mx = sgn(ax - f.x); ai.tap('jump'); ai.wait = .5; }
          return;
        }
        if (d > 26) { ai.move(ax + (g.way === 'L' ? -1 : 1) * 16, 8); return; }
        if (ai.wait <= 0) { ai.tap('jump'); ai.wait = .6; }
        return;
      }
      case 'waveAvoid': {   // away from the rope (or the low open edge), toward the middle
        const side = g.data.side, away = side === 'L' ? 1 : -1, spot = this.ropeX(side) + away * (B.waveHitR + 70);
        // somebody running at me from the way I would walk: stand and let them come (aiReact steps aside at the last moment)
        const o = f.nearestFoe(320, q => q.side === f.side);
        if (o && sgn(o.x - f.x) === away && Math.abs(o.vx) > 140 && sgn(o.vx) === -away) return;
        if (ai.move(clamp(spot, ar.ropeL + 40, ar.ropeR - 40), 12) || g.t > 3) ai.planT = 0;
        return;
      }
      case 'waveGuard': {   // inside the apron they will come up by, facing out; hit them as they come in
        if (!t || t.side === 'in' && !t.fsm.is('ENTER_RING')) { ai.planT = 0; ai.goal = null; return; }
        let side = t.x < ar.mid ? 'L' : 'R';
        if (t.onLane && Math.abs(t.vx) > 20) side = t.vx < 0 ? 'L' : 'R';
        const out = side === 'L' ? -1 : 1, spot = this.ropeX(side) - out * 38;
        if (Math.abs(f.x - spot) > 10 && !(t.st === 'ENTER_RING' && Math.abs(t.x - f.x) < 70)) { ai.move(spot, 8); return; }
        f.face = out;
        const reach = ATTACKS[f.chain[0]].reach * (f.dims.reach / 35) + 10;
        if ((t.side === 'in' || t.st === 'APRON') && Math.abs(t.x - f.x) < reach + 14 && ai.wait <= 0 && f.fsm.is('IDLE', 'MOVE')) { f.face = sgn(t.x - f.x) || out; ai.tap('atk'); ai.wait = .22; }
        if (g.t > 12) ai.planT = 0;
        return;
      }
      case 'waveShove': {   // close in from the middle side and hit them toward the open edge
        if (!t || t.side !== 'in' || !this.open) { ai.planT = 0; ai.goal = null; return; }
        const d = this.dir, want = t.x - d * 34;
        if (Math.abs(f.x - want) > 12 && sgn(t.x - f.x) === d) { ai.move(want, 8); return; }
        if (sgn(t.x - f.x) !== d) { ai.move(t.x - d * 60, 8); return; }   // get round to the middle side first
        f.face = d;
        if (ai.wait <= 0 && f.fsm.is('IDLE', 'MOVE', 'ATTACK')) { ai.tap('atk'); ai.wait = .16 + ai.rng.next() * .2; }
        if (g.t > 2.4) ai.planT = 0;
        return;
      }
    }
  }
  shark(f) { return !!(f.boss && f.charId === 'whiteivory'); }
  // holding the other one: with the open edge ahead (them between me and it), send them into it with the whip. 쇄파 turns
  // a front hold round to face the water first (휘돌리기, once a hold), then whips them; from behind, he throws them at it
  aiHold(ai, L) {
    const f = ai.f, m = this.m;
    if (!this.open || f.side !== 'in' || !L.v) return false;
    const shark = this.shark(f), toEdge = Math.abs(this.edgeX() - f.x);
    if (f.face !== this.dir) {
      if (!shark || L.pos !== 'front' || L.swingTried || L.t < .12 || toEdge > B.waveSwingFar) return false;
      L.swingTried = true;
      if (!ai.rng.chance(B.waveSwing)) return false;
      f.face = this.dir; L.switchT = B.waveSwingTime; ai.holdPlan = null;
      m.anim.freezeBlend(f, .14); m.anim.freezeBlend(L.v, .14);
      m.emit('waveSwing', { f, v: L.v });
      return true;
    }
    if (toEdge > (shark ? B.waveSwingFar : 360)) return false;
    if (shark && L.pos === 'rear' && toEdge < B.liftThrowRange + 60) {   // from behind: 들어 던지기 at the water
      const s = GRAB_SLOTS.find(k => MOVES[f.moves.rear[k]]?.tags?.includes('ringout'));
      if (s && m.grapple.check(f, L.v, MOVES[f.moves.rear[s]]).ok) { if (!ai.holdPlan || ai.holdPlan.id !== f.moves.rear[s]) ai.holdPlan = { s, id: f.moves.rear[s], w: 1, at: L.t, strikes: 0 }; ai.note = '물로 던지기!'; return false; }
    }
    for (const s of GRAB_SLOTS) {
      const id = f.moves.front[s], mv = MOVES[id];
      if (!mv || !(mv.tags && mv.tags.includes('whip')) || mv.chooseRope || !m.grapple.check(f, L.v, mv).ok) continue;
      if (!ai.holdPlan || ai.holdPlan.id !== id) ai.holdPlan = { s, id, w: 1, at: L.t, strikes: 0 };
      ai.note = '물 쪽으로 휩!';
      return false;
    }
    return false;
  }
}
