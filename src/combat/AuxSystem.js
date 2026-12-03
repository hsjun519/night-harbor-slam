// I: the situation key (2026-12-03). Moves that hang on where you are and what the foe is doing, kept off K (K had
// nine jobs in one priority chain, so a catch turned into a shove and a grab into a dash move):
//   - the dash move (번개 커터 / 돌파 태클): dashing into a standing foe; into one who just pressed L, their counter
//   - 로프에 걸기 (a 보조 기술, free, 8 s between hangs): a foe who is down, staggering, being knocked back, dashing or
//     coming off the ropes is whipped onto the nearest rope the way they were going and hangs there 3 s (the clock
//     starts when they are on it). Their stun gauge cannot break while they hang, and nobody hangs them again for 5 s.
//   - 반동 회전 킥 (I on a hung foe, energy 25, no reversal): the runner goes to the far rope, comes back off it and
//     swings through for the 619. The hang clock stops meanwhile; a hit on the runner ends it (the foe gets free, the
//     energy is gone). The rebound's speed is in the move's damage already and is not added again.
// options(f) lists what I would do right now, in the order the HUD shows them: I alone takes the first, S + I the
// second. Every option says whether it can go now and why not.
import { BALANCE as B } from '../data/balance.js';
import { MOVES } from '../data/moves.js';
import { attackMomentum } from './CharacterController.js';
import { mashJ, pressK } from './Mash.js';
import { sgn } from '../core/util.js';

export class AuxSystem {
  constructor(m) { this.m = m; }
  options(f) {
    const m = this.m, out = [];
    if (!f.alive || f.prop || f.link || f.autoRun || m.phase !== 'fight') return out;
    const G = m.grapple, dv = G.dashTarget(f);
    // (always: a perfect guard parries the dash move whether it could have gone or not)
    if (dv) { const c = G.dashCheck(f); out.push({ id: 'dashSig', move: c.id, name: MOVES[c.id].name, cost: B.dashSigCost, ok: c.ok, why: c.why, always: true, v: dv, run: () => this.dashSig(f, dv, c) }); }
    if (f.auxSet && f.auxSet.has('ropeHang')) {
      const hv = this.hungFoe(f);
      if (hv) { const c = this.reboundCheck(f, hv); out.push({ id: 'reboundKick', move: 'reboundKick', name: MOVES.reboundKick.name, cost: B.reboundKickCost, ok: c.ok, why: c.why, v: hv, run: () => this.reboundStart(f, hv) }); }
      const v = this.hangTarget(f);
      if (v) out.push({ id: 'ropeHang', move: 'ropeHang', name: MOVES.ropeHang.name, cost: 0, ok: f.hangCd <= 0, why: f.hangCd > 0 ? `${Math.ceil(f.hangCd)}초 뒤에 다시` : '', v, run: () => this.ropeHang(f, v) });
    }
    return out;
  }
  // something for I to do right now? (a press with nothing to do stays in the input buffer a moment: dashing in, the
  // foe comes into reach a few frames later)
  ready(f) { return (f.dash && f.ground && Math.abs(f.vx) >= 150 && this.m.combo.dashCounter(f, true)) || this.options(f).length > 0; }
  tryAux(f, I) {
    const m = this.m, want = f.auxWant;
    f.auxWant = null;
    if (!want && f.dash && f.ground && Math.abs(f.vx) >= 150 && m.combo.dashCounter(f)) return true;   // into somebody who has just pressed L
    const o = this.options(f);
    if (!o.length) return false;
    const pick = want ? o.find(x => x.id === want) : I && I.down && o[1] ? o[1] : o[0];   // the AI names the one it means
    if (!pick) return false;
    if (!pick.ok && !pick.always) { m.emit('deny', { f, why: pick.why, mv: MOVES[pick.move] }); return false; }
    return pick.run(I);
  }
  // ---- the dash move ----
  dashSig(f, dv, c) {
    const m = this.m;
    if (dv.st === 'GUARD' && dv.guardT <= B.perfectGuard && dv.face === -f.face) { f.dash = false; m.combat.stagger(f, .8, dv); f.vx = -f.face * 120; m.combat.addFin(dv, B.finPerfect); dv.perfects++; m.hitstop(.11); m.emit('parry', { a: f, v: dv, x: (f.x + dv.x) / 2, y: dv.y - 60 }); return true; }
    if (!c.ok) { m.emit('deny', { f, why: c.why, mv: MOVES[c.id] }); return false; }
    const momentum = attackMomentum(f); f.fin -= B.dashSigCost; f.sigCd = B.dashSigCd; f.dash = false;
    m.emit('dashSig', { f, v: dv, id: c.id });
    return m.wrestle.start(f, dv, c.id, { momentum });
  }
  // ---- 로프에 걸기 ----
  // who can be hung: lying still, staggering, being knocked back on their feet, dashing, at or coming off the ropes
  hangable(o) {
    if (!o || !o.alive || o.link || o.inv > 0 || o.grabImm > 0 || (o.hangImm || 0) > 0 || o.autoRun || o.side !== 'in') return false;
    switch (o.st) {
      case 'DOWN': return !o.rag || !!o.rag.ground;
      case 'STAGGER': case 'ROPE': case 'WHIPPED': return true;
      case 'HITSTUN': return o.hsKind === 'stand' && o.ground;
      case 'MOVE': case 'IDLE': return o.ground && ((o.dash && Math.abs(o.vx) >= 150) || o.boost > 0);
    }
    return false;
  }
  // the rope they go onto: the one they were heading for; still, the nearest
  hangDir(o) {
    if (o.st === 'ROPE' && o.ropeRun) return o.ropeRun.dir;
    if (o.st === 'WHIPPED' && o.whip) return o.whip.dir;
    if (Math.abs(o.vx) > 60) return sgn(o.vx);
    return this.m.arena.nearRope(o.x).dir;
  }
  hangTarget(f, range = B.ropeHangRange, anyFace = false) {
    const m = this.m, ar = m.arena;
    if (!ar.hasRing || f.side !== 'in') return null;
    return f.nearestFoe(range, o => Math.abs(o.y - f.y) < 30 && (anyFace || sgn(o.x - f.x) === f.face || Math.abs(o.x - f.x) < 20) && this.hangable(o) && !ar.open[this.hangDir(o) < 0 ? 'L' : 'R']);
  }
  ropeHang(f, v) {
    const m = this.m, dir = this.hangDir(v), lying = v.st === 'DOWN';
    if (Math.abs(v.x - f.x) > 2) f.face = sgn(v.x - f.x);
    const id = dir === f.face ? 'ropeHang' : 'ropeHangBack';   // the rope behind you: the reverse whip, spun round
    if (!m.wrestle.begin(f, v, lying ? ['liftUp', id] : [id], { noReverse: true, fromDown: lying })) return false;
    f.hangCd = B.ropeHangCd;
    m.emit('ropeHangStart', { a: f, v, dir });
    return true;
  }
  // the whipped body reaches the rope (CharacterController WHIPPED)
  hangOn(v, dir) {
    const m = this.m, ar = m.arena, side = dir < 0 ? 'L' : 'R';
    if (!ar.hasRing || v.side !== 'in' || ar.open[side] || !v.alive) return false;
    const rope = dir < 0 ? ar.ropeL : ar.ropeR, by = v.whip ? v.whip.by : null;
    v.whip = null;
    v.ropeHung = { dir, x: rope - dir * B.ropeHangIn, t: 0, mash: 0, pause: false, by };
    v.x = v.ropeHung.x; v.vx = v.vy = 0; v.face = -dir; v.ground = true;
    v.set('ROPE_HUNG', { force: true });
    if (v.st !== 'ROPE_HUNG') { v.ropeHung = null; return false; }
    ar.press(side, 18); ar.twang(side, 170);
    m.emit('ropeHung', { a: by, v });
    return true;
  }
  hungTick(v, I, dt) {
    const m = this.m, ar = m.arena, h = v.ropeHung;
    if (!h) { this.unhang(v); return; }
    const side = h.dir < 0 ? 'L' : 'R';
    v.x = h.x; v.vx = v.vy = 0; v.ground = true; v.face = -h.dir; v.side = 'in';
    v.breakGuard = Math.max(v.breakGuard || 0, .1);   // the stun gauge holds at 1 while they hang (the 반동 회전 킥 can still break it)
    ar.press(side, 9 + Math.sin(m.time * 7) * 2);
    if (ar.open[side] || m.phase !== 'fight') { this.unhang(v); return; }
    if (h.pause) return;   // the 반동 회전 킥 is on its way
    h.t += dt; h.mash = Math.min(B.ropeHangMash, h.mash + mashJ(v) * pressK(v) * .06);
    if (h.t + h.mash >= B.ropeHangTime) this.unhang(v);
  }
  unhang(v) {
    if (v.st === 'ROPE_HUNG') { v.set('IDLE', { force: true }); v.inv = Math.max(v.inv, .25); v.grabImm = Math.max(v.grabImm, .5); this.m.emit('ropeFree', { v }); }
    v.ropeHung = null;
  }
  // ---- 반동 회전 킥 ----
  hungFoe(f) { return f.side === 'in' ? f.nearestFoe(600, o => o.st === 'ROPE_HUNG' && o.ropeHung && !o.ropeHung.pause && o.side === f.side) : null; }
  reboundCheck(f, v) {
    const ar = this.m.arena, far = v.ropeHung.dir < 0 ? 'R' : 'L';
    if (ar.open[far]) return { ok: false, why: '반대쪽 로프가 없다' };
    if (f.fin < B.reboundKickCost) return { ok: false, why: `에너지 ${B.reboundKickCost} 필요` };
    return { ok: true, why: '' };
  }
  reboundStart(f, v) {
    const m = this.m, h = v.ropeHung;
    if (!h || h.pause) return false;
    const c = this.reboundCheck(f, v);
    if (!c.ok) { m.emit('deny', { f, why: c.why, mv: MOVES.reboundKick }); return false; }
    f.fin -= B.reboundKickCost; h.pause = true; h.by = f;
    f.autoRun = { v, dir: -h.dir, phase: 'out', t: 0, stuck: 0 };
    f.face = -h.dir; f.running = true; f.dash = false;
    m.emit('reboundStart', { a: f, v });
    return true;
  }
  // every frame of the run, before the fighter reads its input: hold the way to go, run, nothing else
  autoTick(f, dt) {
    const m = this.m, R = f.autoRun, v = R.v, h = v.ropeHung;
    R.t += dt;
    if (!f.alive || f.link || !f.fsm.is('IDLE', 'MOVE', 'ROPE') || !v.alive || v.st !== 'ROPE_HUNG' || !h || R.t > B.reboundKickMax || m.phase !== 'fight') { this.reboundCancel(f); return; }
    const I = f.intent;
    I.up = I.down = I.downEdge = I.jump = I.atk = I.grab = I.dodge = I.fin = I.aux = false; I.slot = null;
    I.mx = R.phase === 'out' ? R.dir : -R.dir;
    f.clearBuf(); f.running = true;
    if (R.phase === 'out') {
      if (f.st === 'ROPE') { R.phase = 'back'; return; }
      // at the rope but too slow to bounce (started right next to it): lean in anyway
      if (f.touchRope && f.st !== 'ROPE') { R.stuck += dt; if (R.stuck > .3) { f.ropeRun = { dir: R.dir, x: f.x }; if (f.set('ROPE', { force: true })) m.emit('ropeHit', { f, side: f.touchRope }); } }
      return;
    }
    if (f.st === 'ROPE') return;
    const s = f.dims.height / 94 * .75 + .25, gap = 106 * s;
    if (sgn(v.x - f.x) === h.dir && Math.abs(v.x - f.x) <= gap + 6 && f.ground) {
      f.autoRun = null; f.x = v.x - h.dir * gap; f.face = h.dir; f.running = false; f.dash = false; f.vx = 0;
      if (!m.wrestle.begin(f, v, ['reboundKick'], { noReverse: true })) { f.autoRun = R; this.reboundCancel(f); }
    }
  }
  reboundCancel(f) {
    const R = f.autoRun;
    f.autoRun = null;
    if (!R) return;
    if (R.v.st === 'ROPE_HUNG') this.unhang(R.v);
    this.m.emit('reboundCancel', { a: f, v: R.v });
  }
}
