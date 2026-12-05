// 고동's 불굴 (UNYIELDING). With a minute and a half left in his iron man he wakes to it: standing off from his foe, he
// spends 10 energy, brings both fists down on the deck, and pillars of fire burst up one after another toward them.
// Each pillar glows on the mat a moment before it erupts; a jump or a roll (the dodge's invincibility) gets through it,
// feet on the mat in its path are thrown up. Simulation only: SpecialRenderer draws the lines.
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { startAttack } from './CharacterController.js';

ATTACKS.unyieldSlam = { id: 'unyieldSlam', name: '불굴', startup: .5, active: .08, recover: .55, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: 'sp-16 hd-8 a176/20 b170/20 t12/12 u-16/12', hit: 'sp30 hd8 a70/4 b76/4 t36/30 u-30/18', sfx: 'slam' };

// where pillar i stands and when it erupts (s after the fists land)
export const pillarX = (L, i) => L.x0 + L.dir * (B.unyieldFirst + i * B.unyieldGap);
export const pillarAt = i => B.unyieldLead + i * B.unyieldStep;

export class Unyielding {
  constructor(m, iron) { this.m = m; this.iron = iron; this.lines = []; this.geysers = []; }
  // the clock: at 1:30 left the boss wakes; then, apart from the foe, energy and the cooldown willing, the strike
  update(dt) {
    const m = this.m;
    for (const f of m.fighters) {
      if (!f.boss || f.charId !== 'godong' || !f.alive || f.eliminated) continue;
      if (!f.unyield && m.phase === 'fight' && m.clock >= this.iron - B.unyieldAt) this.wake(f);
      if (!f.unyield) continue;
      if (f.unyieldCd > 0) f.unyieldCd -= dt;
      const a = f.atk;
      if (a && a.def.id === 'unyieldSlam' && !a.fired && a.t >= a.def.startup) { a.fired = true; this.fire(f); }
      if (f.ai && m.phase === 'fight') this.think(f, dt);
    }
    this.geyserWatch(dt);
    for (const G of this.geysers) this.geyserTick(G, dt);
    if (this.geysers.some(G => G.done)) this.geysers = this.geysers.filter(G => !G.done);
    for (const L of this.lines) this.tick(L, dt);
    if (this.lines.some(L => L.done)) this.lines = this.lines.filter(L => !L.done);
  }
  wake(f) {
    f.unyield = true; f.unyieldCd = 1.2;
    f.fin = Math.min(B.finMax, f.fin + B.unyieldWakeFin);
    this.m.emit('unyieldAwake', { f });
  }
  // the computer's choice: off from its foe (not too near, not across the ring), on the mat, free to act
  think(f, dt) {
    const t = f.nearestFoe(B.unyieldFar, o => o.side === f.side && o.alive && o.st !== 'KO');
    if (!t || f.unyieldCd > 0 || f.fin < B.unyieldCost || !f.ground || f.side !== 'in' || !f.fsm.is('IDLE', 'MOVE')) return;
    const d = Math.abs(t.x - f.x);
    if (d < B.unyieldNear || !f.ai.rng.chance(dt * B.unyieldRate)) return;
    this.use(f, Math.sign(t.x - f.x) || f.face);
  }
  // anybody may use it once they have it (the boss through think, a test through this)
  use(f, dir = f.face) {
    if (!f.unyield || f.fin < B.unyieldCost) return false;
    f.face = dir; f.vx = 0;
    if (!startAttack(f, ATTACKS.unyieldSlam)) return false;
    f.fin -= B.unyieldCost; f.unyieldCd = B.unyieldCd;
    this.m.emit('unyieldWind', { f });
    return true;
  }
  fire(f) {
    const m = this.m;
    this.lines.push({ by: f, dir: f.face, x0: f.x, t: 0, hit: new Set(), done: false, side: f.side, popped: new Set() });
    m.arena.slam(f.x + f.face * 20, 1.1);
    m.hitstop(.06);
    m.emit('unyieldSlam', { f, x: f.x + f.face * 24, y: m.arena.matY });
  }
  // ---- the geyser (분출, 2026-12-05): from the first bell, not only once awake. A foe of 고동 lying on the floor outside the
  // ring for geyserDown s (or standing about out there for geyserStand s: one fall up, then out of the ring to the bell) gets a
  // glow under them, and geyserLead s later a giant column of fire bursts up there and throws them back over the ropes onto
  // the mat (geyserHp, geyserStun). The same one again only after geyserCd s.
  geyserWatch(dt) {
    const m = this.m, ar = m.arena;
    const boss = m.fighters.find(f => f.boss && f.charId === 'godong' && f.alive && !f.eliminated);
    if (!boss || m.phase !== 'fight' || !ar.hasRing) return;
    for (const v of m.fighters) {
      if (!boss.isFoe(v) || !v.alive || v.st === 'KO') continue;
      if (v.geyCd > 0) v.geyCd -= dt;
      const floor = v.side === 'out' && !v.link && v.y >= ar.floorY - 6 && v.st !== 'ENTER_RING' && v.st !== 'APRON' && v.st !== 'HANG';
      const lying = floor && (v.st === 'DOWN' || v.st === 'GET_UP' || (v.st === 'HITSTUN' && (v.hsKind === 'lie' || (v.rag && v.rag.ground))));
      v.geyDown = lying ? (v.geyDown || 0) + dt : 0;
      v.geyOut = floor ? (v.geyOut || 0) + dt : 0;
      if (v.geyCd > 0 || this.geysers.some(G => G.v === v)) continue;
      if (v.geyDown >= B.geyserDown || v.geyOut >= B.geyserStand) this.geyser(boss, v);
    }
  }
  geyser(by, v) {
    const G = { by, v, x: v.x, t: 0, burst: false, done: false };
    this.geysers.push(G); v.geyCd = B.geyserCd; v.geyDown = v.geyOut = 0;
    this.m.emit('geyserWarn', { f: by, v, x: G.x, y: this.m.arena.floorY });
    return G;
  }
  geyserTick(G, dt) {
    const m = this.m, ar = m.arena, v = G.v;
    G.t += dt;
    if (!G.burst && v.side === 'out' && !v.link && v.alive && v.st !== 'ENTER_RING') G.x += (v.x - G.x) * Math.min(1, dt * 3);   // it finds them as they crawl
    if (!G.burst && G.t >= B.geyserLead) {
      G.burst = true;
      m.arena.slam(G.x, 1.2); m.hitstop(.07);
      m.emit('geyserBurst', { f: G.by, v, x: G.x, y: ar.floorY });
      if (v.alive && v.st !== 'KO' && v.side === 'out' && !v.link && Math.abs(v.x - G.x) < B.geyserHalf && v.y >= ar.floorY - 40) {
        m.combat.damage(v, B.geyserHp, B.geyserStun, G.by, { src: 'fire' });
        if (v.alive && v.st !== 'KO') {
          // up and over the ropes, down a little way inside them. A body lying on the floor starts its flight lifted clear of it
          // and off the apron's face (else the floor eats the push, or the apron throws it back out); the arc is how long the
          // flight takes from the floor to the mat at that lift, a little faster across for the air's drag
          m.combat.launch(v, 0, -B.geyserLift, 0, G.by);
          const r = v.rag, dirIn = v.x < ar.mid ? 1 : -1, face = dirIn > 0 ? ar.ropeL - ar.apron : ar.ropeR + ar.apron;
          if (r) {
            let lo = -1e9, near = 1e9;
            for (let i = 0; i < r.y.length; i++) { lo = Math.max(lo, r.y[i] + r.r[i]); near = Math.min(near, dirIn * (face - r.x[i]) - r.r[i]); }
            const up = Math.max(0, lo - (ar.floorY - 6)), back = Math.max(0, 14 - near) * -dirIn;
            for (let i = 0; i < r.y.length; i++) { r.y[i] -= up; r.py[i] -= up; r.x[i] += back; r.px[i] += back; }
            const cx = (r.x[0] + r.x[1]) / 2, tx = dirIn > 0 ? ar.ropeL + B.geyserIn : ar.ropeR - B.geyserIn, vy = -B.geyserLift, rise = ar.floorY - ar.matY;
            const t = (-vy + Math.sqrt(vy * vy - 2 * B.gravity * rise)) / B.gravity;
            r.kick((tx - cx) / t * B.geyserCarry, vy, dirIn * .5);
            v.x = r.cx;
          }
          m.emit('geyserThrow', { f: G.by, v, x: v.x, y: v.y - 60 });
        }
      }
    }
    if (G.t > B.geyserLead + B.geyserLife) G.done = true;
  }
  live(L, i) { const t = L.t - pillarAt(i); return t >= 0 && t < B.unyieldBite; }   // it bites as it bursts up; the rest is flame
  tick(L, dt) {
    const m = this.m, ar = m.arena;
    L.t += dt;
    for (let i = 0; i < B.unyieldPillars; i++) {
      const x = pillarX(L, i);
      if (x < ar.ropeL + 8 || x > ar.ropeR - 8) continue;   // the fire stays inside the ropes
      if (L.t >= pillarAt(i) && !L.popped.has(i)) { L.popped.add(i); m.emit('unyieldPillar', { L, i, x, y: ar.matY }); }
      if (!this.live(L, i)) continue;
      for (const v of m.fighters) {
        if (L.hit.has(v) || !v.alive || v.st === 'KO' || !L.by.isFoe(v) || v.side !== L.side || v.link) continue;
        if (Math.abs(v.x - x) > B.unyieldHalf) continue;
        if (!v.ground || v.inv > 0 || v.fsm.is('DODGE', 'JUMP', 'FALL', 'AIR_ATTACK')) continue;   // over it, or rolling through it
        L.hit.add(v);
        m.combat.damage(v, B.unyieldHp, B.unyieldStun, L.by, { src: 'fire' });
        if (v.alive && v.st !== 'KO' && !v.link) m.combat.launch(v, L.dir * 70, -B.unyieldLift, L.dir * 2.5, L.by);
        m.hitstop(.08);
        m.emit('unyieldBurn', { a: L.by, v, x, y: v.y - 40 });
      }
    }
    if (L.t > pillarAt(B.unyieldPillars - 1) + B.unyieldLife) L.done = true;
  }
}
