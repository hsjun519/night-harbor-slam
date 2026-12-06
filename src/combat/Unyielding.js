// 고동's 불굴 (UNYIELDING). With a minute and a half left in his iron man he wakes to it: standing off from his foe, he
// spends 10 energy, brings both fists down on the deck, and pillars of fire burst up one after another toward them.
// Each pillar glows on the mat a moment before it erupts; a jump or a roll (the dodge's invincibility) gets through it,
// feet on the mat in its path are thrown up. Simulation only: SpecialRenderer draws the lines.
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { startAttack } from './CharacterController.js';
import { RNG } from '../core/util.js';

ATTACKS.unyieldSlam = { id: 'unyieldSlam', name: '불굴', startup: .5, active: .08, recover: .55, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: 'sp-16 hd-8 a176/20 b170/20 t12/12 u-16/12', hit: 'sp30 hd8 a70/4 b76/4 t36/30 u-30/18', sfx: 'slam' };

// 염경일격: the crouch, the leap and the fall are driven by Unyielding.yeomTick (startup is only a ceiling); the fist lands,
// then active + recover is the time on one knee and the rise. No hitbox: the fire is the hit (yeomErupt)
ATTACKS.yeomSlam = { id: 'yeomSlam', name: '염경일격', startup: 9, active: .12, recover: B.yeomRecover, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: 'sp14 hd-6 a150/90 b50/80 t60/90 u-10/80', hit: 'sp44 hd16 a62/0 b-30/40 t84/96 u-24/118', sfx: 'slam' };

// where pillar i stands and when it erupts (s after the fists land)
export const pillarX = (L, i) => L.x0 + L.dir * (B.unyieldFirst + i * B.unyieldGap);
export const pillarAt = i => B.unyieldLead + i * B.unyieldStep;

export class Unyielding {
  // seed: the match's (online, both sides draw the same moment); a stream of its own so the match's other draws stay as they were
  constructor(m, iron, seed = 1) {
    this.m = m; this.iron = iron; this.lines = []; this.geysers = []; this.waves = [];
    this.yeomLeft = B.yeomClockMin + new RNG((seed >>> 0) * 7 + 13).next() * (B.yeomClockMax - B.yeomClockMin);   // 염경일격's moment, s left
  }
  // the clock: at 1:30 left the boss wakes; then, apart from the foe, energy and the cooldown willing, the strike
  update(dt) {
    const m = this.m;
    for (const f of m.fighters) {
      if (!f.boss || f.charId !== 'godong' || !f.alive || f.eliminated) continue;
      if (f.yeom) this.yeomTick(f, dt); else this.yeomWatch(f);
      // in the middle of 염경일격 he wakes to 불굴 once he is up from the mat (its banner never on top of the card); a strike
      // due but held back (he is down, a foe outside) does not hold the awakening up: it is 염경일격 that waits then
      if (!f.unyield && m.phase === 'fight' && m.clock >= this.iron - B.unyieldAt && !f.yeom) this.wake(f);
      if (!f.unyield) continue;
      if (f.unyieldCd > 0) f.unyieldCd -= dt;
      const a = f.atk;
      if (a && a.def.id === 'unyieldSlam' && !a.fired && a.t >= a.def.startup) { a.fired = true; this.fire(f); }
      if (f.ai && m.phase === 'fight' && !f.yeom && f.yeomA !== 'due' && f.yeomB !== 'due') this.think(f, dt);
    }
    for (const W of this.waves) this.waveTick(W, dt);
    if (this.waves.some(W => W.done)) this.waves = this.waves.filter(W => !W.done);
    this.geyserWatch(dt);
    for (const G of this.geysers) this.geyserTick(G, dt);
    if (this.geysers.some(G => G.done)) this.geysers = this.geysers.filter(G => !G.done);
    for (const L of this.lines) this.tick(L, dt);
    if (this.lines.some(L => L.done)) this.lines = this.lines.filter(L => !L.done);
  }
  wake(f) {
    f.unyield = true; f.unyieldCd = B.unyieldWakeCd; f.wokeAt = this.m.time;   // the first pillars after the banner
    f.fin = Math.min(B.finMax, f.fin + B.unyieldWakeFin);
    if (this.m.special && f.stages) this.m.special.unveil(f);   // the mask comes off, all of it, before the banner names him
    this.m.emit('unyieldAwake', { f });
  }
  // ---- 염경일격 (2026-12-06). At yeomLeft s left (drawn for the match between 1:40 and 1:10, whatever the score): due once;
  // inside the last yeomLateAt s behind by yeomLateBehind or more: due once more. It goes off the first moment he stands free
  // in the ring with a foe on it (lying on the mat when it comes due, he does it when he is up). Later the same day the user
  // dropped the first rule it had (3 falls behind once in the match) for the clock.
  yeomWatch(f) {
    const m = this.m, S = m.special;
    if (!S || !S.score || m.phase !== 'fight') return;
    const foe = m.fighters.find(o => f.isFoe(o));
    if (!foe) return;
    const behind = (S.score[foe.team] || 0) - (S.score[f.team] || 0);
    if (!f.yeomA && m.rules.time > 0 && m.clock >= this.iron - this.yeomLeft) { f.yeomA = 'due'; m.emit('yeomDue', { f, key: 'A', behind }); }
    if (!f.yeomB && m.rules.time > 0 && m.clock >= this.iron - B.yeomLateAt && behind >= B.yeomLateBehind) { f.yeomB = 'due'; m.emit('yeomDue', { f, key: 'B', behind }); }
    const key = f.yeomA === 'due' ? 'A' : f.yeomB === 'due' ? 'B' : null;
    if (!key || m.time - (f.yeomAt != null ? f.yeomAt : -99) < B.yeomGap) return;
    if (f.wokeAt != null && m.time - f.wokeAt < B.yeomAfterWake) return;   // just woken to 불굴: its banner goes first
    if (!f.alive || f.st === 'KO' || f.side !== 'in' || !f.ground || f.link || f.rag || !f.fsm.is('IDLE', 'MOVE', 'GUARD', 'TAUNT')) return;
    if (!m.fighters.some(o => f.isFoe(o) && o.alive && o.st !== 'KO' && !o.eliminated && o.side === 'in')) return;
    this.yeomStart(f, key);
  }
  yeomStart(f, key) {
    const m = this.m, t = f.nearestFoe(4000, o => o.side === f.side && o.alive);
    if (t) f.face = Math.sign(t.x - f.x) || f.face;
    f.vx = 0;
    if (!startAttack(f, ATTACKS.yeomSlam)) return false;
    const spent = f.fin;
    f.fin = 0; f[key === 'A' ? 'yeomA' : 'yeomB'] = 'used';
    f.yeom = { t: 0, phase: 'crouch', key, spent, airT: 0, slamT: 0 };
    f.unstoppable = true; f.yeomAt = m.time; f.yeomUses = (f.yeomUses || 0) + 1;
    m.emit('yeomWind', { f, key, spent });
    return true;
  }
  yeomTick(f, dt) {
    const m = this.m, Y = f.yeom, a = f.atk;
    if (!a || a.def.id !== 'yeomSlam' || f.st !== 'ATTACK' || !f.alive) { this.yeomEnd(f); return; }
    Y.t += dt; f.vx = 0;
    if (Y.phase === 'crouch') {
      if (Y.t >= B.yeomCrouch) { Y.phase = 'air'; f.vy = -B.yeomLeap; f.ground = false; m.emit('yeomLeap', { f }); }
    } else if (Y.phase === 'air') {
      Y.airT += dt; a.t = Math.min(a.t, a.def.startup - .05);
      if ((f.ground && Y.airT > .12) || Y.airT > 2) { f.ground = true; f.vy = 0; Y.phase = 'slam'; a.t = a.def.startup; this.yeomErupt(f); }
    } else Y.slamT += dt;
  }
  yeomEnd(f) {
    if (!f.yeom) return;
    const was = f.yeom; f.yeom = null; f.unstoppable = false;
    this.m.emit('yeomEnd', { f, landed: was.phase === 'slam' });
  }
  // the fist lands: fire out of the whole ring, running out from the fist; everyone of his foes on the ring is caught
  yeomErupt(f) {
    const m = this.m, ar = m.arena;
    const victims = m.fighters.filter(o => f.isFoe(o) && o.alive && o.st !== 'KO' && !o.eliminated && o.side === 'in');
    this.waves.push({ by: f, x0: f.x, t: 0, victims, hit: new Set(), cols: new Set(), done: false });
    ar.slam(f.x, 2.4); m.hitstop(.14);
    m.emit('yeomSlam', { f, x: f.x + f.face * 18, y: ar.matY, n: victims.length });
  }
  waveTick(W, dt) {
    const m = this.m, ar = m.arena, reach = W.t * B.yeomWave;
    W.t += dt;
    // the columns of fire, every 26 px across the mat, as the wave reaches them
    for (let x = ar.ropeL + 14, i = 0; x <= ar.ropeR - 14; x += 26, i++) if (!W.cols.has(i) && Math.abs(x - W.x0) <= reach) { W.cols.add(i); m.emit('yeomPillar', { W, x, y: ar.matY, i }); }
    const far = Math.max(W.x0 - ar.ropeL, ar.ropeR - W.x0) / B.yeomWave + .05;
    for (const v of W.victims) if (!W.hit.has(v) && (Math.abs(v.x - W.x0) <= reach + 12 || W.t > far)) this.yeomHit(W, v);
    if (W.t > far + 1.2) W.done = true;
  }
  // caught: in the air, rolling, getting up, held or holding. The stun gauge is gone and it is a strong down.
  yeomHit(W, v) {
    const m = this.m, a = W.by, dir = Math.sign(v.x - W.x0) || a.face;
    W.hit.add(v);
    if (!v.alive || v.st === 'KO' || v.eliminated) return;
    if (v.link) { if (v.link.kind !== 'move') m.grapple.breakLink(v.link, 'hit'); else m.wrestle.cancel(v.link, 'hit'); }
    if (v.st === 'PIN' || v.st === 'PINNED') m.breakPin('hit');
    if (v.prop) m.props.drop(v, 'hit', -dir);
    v.inv = 0; v.protect = 0;
    m.combat.damage(v, B.yeomHp, 0, a, { src: 'fire' });
    if (!v.alive || v.st === 'KO') return;
    v.stun = 0; v.strongDown = false;
    m.stun.breakStun(v, a, dir * 70, -B.yeomLift, dir);
    v.yeomBurn = 2.2;
    m.emit('yeomBurn', { a, v, x: v.x, y: v.y - 50 });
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
