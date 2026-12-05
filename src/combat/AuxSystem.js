// I: the situation key (2026-12-03). Moves that hang on where you are and what the foe is doing, kept off K (K had
// nine jobs in one priority chain, so a catch turned into a shove and a grab into a dash move):
//   - the dash move (번개 커터 / 돌파 태클): dashing into a standing foe; into one who just pressed L, their counter
//   - 로프에 걸기 (a 보조 기술, 8 s between hangs): a foe who is down, staggering, being knocked back, dashing or
//     coming off the ropes is whipped onto the nearest rope the way they were going and hangs there 3 s (the clock
//     starts when they are on it). A strike of yours that knocks them back can be cancelled into it (hitCancel). Their stun gauge cannot break while they hang, and nobody hangs them again for 5 s.
//     No mashing out (2026-12-03, second list): the one way out early is L against a move, like any other reversal:
//     in the 반동 회전 킥's window, or just before the 로프 드롭킥 lands. Both turn into 로프 반격 래리어트.
//   - 반동 회전 킥 (I on a hung foe, energy 25; L in its window turns it round): the runner goes to the far rope, comes back off it and
//     swings through for the 619. The hang clock stops meanwhile; a hit on the runner ends it (the foe gets free, the
//     energy is gone). The rebound's speed is in the move's damage already and is not added again.
//   - 반동 작살: coming off your own rope rebound, a low flight of about 170 px; a foe on their feet in the
//     way is taken down (the 돌파 태클's move), a miss lands face down for a long while
//   - 역습 커터 (the dash move's 6 s): somebody running or rebounding at you; the leap reaches 70 px for a
//     moment, so too early or too late lands on your back
//   - 파도 굴리기 (free): from the corner top onto a foe on their feet; a grab, so a guard does not stop it; rolls into a
//     pin where there are pins, otherwise damage and a down
// options(f) lists what I would do right now, in the order the HUD shows them: I alone takes the first, S + I the
// second. Every option says whether it can go now and why not.
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { MOVES } from '../data/moves.js';
import { AUX } from '../data/auxMoves.js';
import { attackMomentum, startAttack, topPick } from './CharacterController.js';
import { sgn, clamp } from '../core/util.js';
import { attackHabit, readsBlow } from '../data/habits.js';
import { habitReady, habitMark } from './HabitRead.js';

export class AuxSystem {
  constructor(m) { this.m = m; }
  options(f) {
    const m = this.m, out = [], S = f.auxSet || new Set();
    if (!f.alive || f.prop || f.link || f.autoRun || m.phase !== 'fight') return out;
    if (f.st === 'PERCH') {   // the corner top: only 파도 굴리기
      const t = S.has('wavePop') ? this.waveTarget(f) : null;
      if (t) out.push({ id: 'wavePop', move: 'wavePopMove', name: AUX.wavePop.name, cost: 0, ok: true, why: '', v: t, run: () => this.wavePop(f, t) });
      return out;
    }
    const G = m.grapple, dv = G.dashTarget(f), free = f.ground && f.fsm.is('IDLE', 'MOVE', 'GUARD');
    // (always: a perfect guard parries the dash move whether it could have gone or not)
    if (dv) { const c = G.dashCheck(f); out.push({ id: 'dashSig', move: c.id, name: MOVES[c.id].name, cost: B.dashSigCost, ok: c.ok, why: c.why, always: true, v: dv, run: () => this.dashSig(f, dv, c) }); }
    if (S.has('ropeSpear') && this.offRope(f)) { const why = f.sigCd > 0 ? `${Math.ceil(f.sigCd)}초 뒤에 다시` : f.fin < B.ropeSpearCost ? `에너지 ${B.ropeSpearCost} 필요` : ''; out.push({ id: 'ropeSpear', move: 'ropeSpearMove', name: AUX.ropeSpear.name, cost: B.ropeSpearCost, ok: !why, why, run: () => this.ropeSpear(f) }); }
    if (S.has('cutterCounter') && free) { const v = this.counterTarget(f); if (v) { const c = this.cutterCheck(f); out.push({ id: 'cutterCounter', move: 'cutterCounterMove', name: AUX.cutterCounter.name, cost: B.cutterCounterCost, ok: c.ok, why: c.why, v, run: () => this.cutterCounter(f, v) }); } }
    if (S.has('ropeHang') && free) {
      const hv = this.hungFoe(f);
      if (hv) { const c = this.reboundCheck(f, hv); out.push({ id: 'reboundKick', move: 'reboundKick', name: MOVES.reboundKick.name, cost: B.reboundKickCost, ok: c.ok, why: c.why, v: hv, run: () => this.reboundStart(f, hv) }); }
      const v = this.hangTarget(f);
      if (v) {
        const why = this.hangBlock(f);
        out.push({ id: 'ropeHang', move: 'ropeHang', name: MOVES.ropeHang.name, cost: B.ropeHangCost, ok: !why, why, v, run: () => this.ropeHang(f, v) });
      }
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
  // ---- the flights: 반동 작살, 역습 커터, 파도 굴리기 ----
  // just off your own rope rebound, still running out of it
  offRope(f) { return f.boost > 0 && f.ground && f.fsm.is('MOVE', 'IDLE') && Math.abs(f.vx) >= 150 && sgn(f.vx) === f.face; }
  ropeSpear(f) {
    if (f.fin < B.ropeSpearCost || f.sigCd > 0) return false;
    f.fin -= B.ropeSpearCost; f.sigCd = B.dashSigCd; f.running = false; f.dash = false;   // (the dash move's 6 s)
    // the run carries on into the dropped shoulder, then a low flight of about 160 px (AIR_ATTACK: load, launch)
    f.vx = f.face * Math.max(Math.abs(f.vx), 300);
    if (!startAttack(f, ATTACKS.ropeSpear)) { f.fin += B.ropeSpearCost; f.sigCd = 0; return false; }
    this.m.emit('auxStart', { f, id: 'ropeSpear' });
    return true;
  }
  // running at you: on their feet with speed toward you, coming back off the ropes, or a running attack on its way
  chargingAt(o, f) {
    const to = sgn(f.x - o.x);
    if (o.st === 'WHIPPED') return !!(o.whip && o.whip.back && o.whip.dir === to);
    if (o.st === 'ROPE') return !!(o.ropeRun && -o.ropeRun.dir === to);
    const fast = Math.abs(o.vx) >= 150 && sgn(o.vx) === to;
    if (o.fsm.is('MOVE', 'IDLE')) return fast && (o.running || o.dash || o.boost > 0);
    if (o.st === 'ATTACK') return fast && !!(o.atk && o.atk.def.run);
    return false;
  }
  counterTarget(f) { return f.side === 'in' || !this.m.arena.hasRing ? f.nearestFoe(B.cutterCounterRange, o => o.side === f.side && o.ground && !o.link && o.inv <= 0 && Math.abs(o.y - f.y) < 20 && Math.abs(o.x - f.x) > 24 && this.chargingAt(o, f)) : null; }
  cutterCheck(f) {
    if (f.sigCd > 0) return { ok: false, why: `${Math.ceil(f.sigCd)}초 뒤에 다시` };
    if (f.fin < B.cutterCounterCost) return { ok: false, why: `에너지 ${B.cutterCounterCost} 필요` };
    return { ok: true, why: '' };
  }
  cutterCounter(f, v) {
    const c = this.cutterCheck(f);
    if (!c.ok) { this.m.emit('deny', { f, why: c.why, mv: MOVES.cutterCounterMove }); return false; }
    if (f.st === 'GUARD') f.set('IDLE', { force: true });
    f.face = sgn(v.x - f.x) || f.face; f.running = false; f.dash = false;
    f.vy = -215; f.vx = f.face * 70; f.ground = false;   // up and a little forward: they have to run into it
    if (!startAttack(f, ATTACKS.cutterLeap)) { f.ground = true; f.vy = 0; return false; }
    f.fin -= B.cutterCounterCost; f.sigCd = B.dashSigCd;
    this.m.emit('auxStart', { f, id: 'cutterCounter' });
    return true;
  }
  // from the corner top: a foe on their feet in front, not right under the corner
  waveTarget(f) {
    const pk = topPick(f), t = pk.t;
    return pk.kind === 'stand' && t.fsm.is('IDLE', 'MOVE', 'GUARD', 'ATTACK', 'TAUNT', 'STAGGER') && Math.abs(t.x - f.x) > 30 && Math.abs(t.x - f.x) < 170 && !t.link ? t : null;
  }
  wavePop(f, t) {
    const dx = Math.max(0, Math.abs(t.x - f.x) - 22);
    f.vy = -200; f.vx = f.face * clamp(dx / .55, 60, 300); f.ground = false;
    if (!startAttack(f, ATTACKS.wavePopLeap)) { f.ground = true; f.vy = 0; return false; }
    this.m.emit('auxStart', { f, id: 'wavePop' });
    return true;
  }
  // a flight touches somebody (CombatSystem.resolve, after a dodge and before a guard): the move, or nothing
  grabHit(a, v, d, dir, facing, hx, hy) {
    const m = this.m;
    if (v.link || v.side !== a.side || !v.alive || v.ground === false || !v.fsm.is('IDLE', 'MOVE', 'GUARD', 'ATTACK', 'TAUNT', 'STAGGER', 'WHIPPED', 'ROPE', 'HITSTUN') || (v.st === 'HITSTUN' && v.hsKind !== 'stand')) return null;
    // read: a rival who studied this one, or a boss seeing it the third time this match, steps into it like a perfect guard
    const hk = attackHabit(d), seen = hk && a.habitTries ? a.habitTries[hk] || 0 : 0;
    const study = readsBlow(v.studied, d) && habitReady(m, v), boss = v.ai && v.boss && seen >= 3 && v.fsm.is('IDLE', 'MOVE', 'GUARD');
    const read = (study && m.rng.chance(B.habitAux)) || (!study && boss && m.rng.chance(B.auxBossRead));
    if (read && facing) {
      a.atk.connected = false; v.face = -a.face;
      m.combat.launch(a, -dir * 190, -130, dir * 4, null); m.hitstop(.11); m.emit('parry', { a, v, x: hx, y: hy, read: 1 });
      if (study) habitMark(m, v, a, 'aux');
      return 'parry';
    }
    // a perfect guard turns the spear and the cutter back; the roll from the corner is a grab and goes through
    if (!d.beatsGuard && v.st === 'GUARD' && v.guardT <= B.perfectGuard && facing) {
      a.atk.connected = false; m.combat.addFin(v, B.finPerfect); v.perfects++;
      m.combat.launch(a, -dir * 190, -130, dir * 4, null); m.hitstop(.11); m.emit('parry', { a, v, x: hx, y: hy });
      return 'parry';
    }
    a.atk.connected = true;
    const id = d.auxGrab, name = MOVES[id].name;
    if (MOVES[id].keepV != null) a.x = v.x - a.face * MOVES[id].keepV * a.dims.height / 94;   // the body met stays where it was met: the flier closes the last gap
    a.set('IDLE', { force: true });
    if (!m.wrestle.begin(a, v, [id], { noReverse: true, airFollow: true })) { a.set('FALL', { force: true }); return null; }
    m.hitstop(.07);
    m.emit('auxHit', { a, v, id, name });
    return 'grab';
  }
  // ---- 로프에 걸기 ----
  // who can be hung: lying still, staggering, being knocked back on their feet, dashing, at or coming off the ropes
  hangable(o) {
    if (!o || !o.alive || o.link || o.inv > 0 || o.unstoppable || o.grabImm > 0 || (o.hangImm || 0) > 0 || o.autoRun || o.side !== 'in') return false;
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
  hangBlock(f) {
    if (f.hangCd > 0) return `${Math.ceil(f.hangCd)}초 뒤에 다시`;
    if (f.fin < B.ropeHangCost) return `에너지 ${B.ropeHangCost} 필요`;
    return '';
  }
  ropeHang(f, v) {
    if (this.hangBlock(f)) return false;
    const m = this.m, dir = this.hangDir(v), lying = v.st === 'DOWN';
    if (Math.abs(v.x - f.x) > 2) f.face = sgn(v.x - f.x);
    const id = dir === f.face ? 'ropeHang' : 'ropeHangBack';   // the rope behind you: the reverse whip, spun round
    if (!m.wrestle.begin(f, v, lying ? ['liftUp', id] : [id], { noReverse: true, fromDown: lying })) return false;
    f.fin -= B.ropeHangCost;
    f.hangCd = B.ropeHangCd;
    m.emit('ropeHangStart', { a: f, v, dir });
    return true;
  }
  // I out of a strike that landed, in the window L and Space have (CharacterController ATTACK): 로프에 걸기 on a foe it
  // knocked back. Without it a foe reeling from your own hit was never in reach: the strike's recovery outlasts the reel
  hitCancel(f) {
    const S = f.auxSet, m = this.m;
    f.auxWant = null;
    if (!S || !S.has('ropeHang') || this.hangBlock(f) || !f.ground || f.prop || f.link || m.phase !== 'fight') return false;
    const v = this.hangTarget(f);
    if (!v) return false;
    f.atk = null; f.set('IDLE', { force: true });
    return this.ropeHang(f, v);
  }
  // the whipped body reaches the rope (CharacterController WHIPPED)
  hangOn(v, dir) {
    const m = this.m, ar = m.arena, side = dir < 0 ? 'L' : 'R';
    if (!ar.hasRing || v.side !== 'in' || ar.open[side] || !v.alive) return false;
    const rope = dir < 0 ? ar.ropeL : ar.ropeR, by = v.whip ? v.whip.by : null;
    v.whip = null;
    v.ropeHung = { dir, x: rope - dir * B.ropeHangIn, t: 0, pause: false, by, brace: 0, braceCd: 0 };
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
    // L: braced for a moment against the 로프 드롭킥 (hungCounter); pressed too early, not again for a moment
    h.brace = Math.max(0, h.brace - dt); h.braceCd = Math.max(0, h.braceCd - dt);
    if (v.consume('dodge') && h.braceCd <= 0) { h.brace = B.ropeHangBrace; h.braceCd = B.ropeHangBraceCd; }
    if (h.pause) return;   // the 반동 회전 킥 is on its way
    h.t += dt;
    if (h.t >= B.ropeHangTime) this.unhang(v);
  }
  // somebody coming at a hung foe fast (running, or already in the 로프 드롭킥): who, and about how long until a dropkick
  // would land (it meets the body some 60 px out; the jump itself is under 0.2 s, too quick to answer, so the read is the run-in)
  incoming(v) {
    const a = v.nearestFoe(320, o => o.side === v.side && !o.autoRun && Math.abs(o.vx) >= 150 && sgn(v.x - o.x) === sgn(o.vx) && ((o.atk && o.atk.def.overRope && !o.atk.connected) || (o.fsm.is('MOVE', 'IDLE') && (o.running || o.dash || o.boost > 0))));
    return a ? { a, eta: Math.max(0, Math.abs(v.x - a.x) - 60) / Math.abs(a.vx) } : null;
  }
  // the 로프 드롭킥 meets somebody braced (L just before it landed): off the rope into 로프 반격 래리어트
  hungCounter(v, a) {
    const m = this.m, h = v.ropeHung;
    if (!h || !(h.brace > 0) || a.link || !v.alive) return false;
    v.set('IDLE', { force: true });
    v.face = sgn(a.x - v.x) || v.face; v.ground = true;
    v.reversals = (v.reversals || 0) + 1; v.counters++;
    m.combat.addFin(v, B.finCounter); m.addHype(9); m.hitstop(.16);
    m.emit('reversal', { f: v, a });
    m.emit('sCounter', { f: v, a, name: MOVES.ropeLariat.name, kind: 'reverse', cost: 0 });
    return m.wrestle.begin(v, a, ['ropeLariat'], { noReverse: true, counter: true });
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
      if (!m.wrestle.begin(f, v, ['reboundKick'])) { f.autoRun = R; this.reboundCancel(f); }   // the hung foe has its reversal window (revAt)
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
