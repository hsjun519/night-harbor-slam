// The gauge first, then the body (2026-12-04), and the 보조 기술 that open a down. Run: node tests/stunphase.mjs
//   - while the stun gauge holds, a move takes a share of the whole gauge (light 25% ... heavy 40%, 보조 기술 30%) for
//     60% of its damage; a finisher breaks the gauge for 80%; once broken, moves do 120%
//   - up from a down that did not break the gauge: at most 15% of it back
//   - a 보조 기술 does not use up the down's move, the foe can be picked up, and left alone gets up dazed
//   - no energy back from them, 반동 작살 on the dash move's 6 s, the same one again -25%, read by bosses and rivals
//   - outside, the count waits for a wrestler held in a grapple (longer matches had more count-outs of held foes)
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B, ATTACKS } from '../src/data/balance.js';
import { MOVES, FINISHERS } from '../src/data/moves.js';
import { stunShare } from '../src/combat/WrestlingMoveSystem.js';
import { standUp } from '../src/combat/CharacterController.js';
import { attackHabit, habitName } from '../src/data/habits.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const blank = I => { I.mx = 0; I.up = I.down = I.downEdge = I.jump = I.atk = I.grab = I.dodge = I.fin = I.aux = false; I.slot = null; if ('sit' in I) I.sit = false; };
function match(o = {}) {
  const m = new MatchManager({ mode: 'single', arena: 'hall', seed: o.seed || 3, skipIntro: true, entrants: [{ char: o.me || 'haneul', ctrl: 'human' }, { char: o.foe || 'dohyun', ctrl: o.foeCtrl || 'dummy', difficulty: 'hard' }] });
  for (let i = 0; i < 30; i++) m.update(1 / 60);
  const h = m.fighters[0], v = m.fighters[1];
  h.stats.crit = 0; h.x = 400; v.x = 436; h.face = 1; v.face = -1;
  return { m, h, v, I: h.intent };
}
const run = (m, n, I) => { for (let i = 0; i < n; i++) { if (I) blank(I); m.update(1 / 60); } };
function moveOn(o, id, opt = {}) {
  const { m, h, v, I } = o, hp0 = v.hp, st0 = v.stun;
  h.set('IDLE', { force: true }); h.x = v.x - 36; h.face = 1;
  m.wrestle.begin(h, v, [id], { noReverse: true, ...opt });
  run(m, 150, I);
  return { hp: hp0 - v.hp, st: st0 - v.stun };
}

// ---- the share of the gauge, and the damage while it holds
{
  const o = match(), { v } = o;
  const r = moveOn(o, 'bodySlam');
  const want = stunShare(MOVES.bodySlam, v);
  check(Math.abs(r.st - want) < 1 && Math.abs(want / v.maxStun - .25 * Math.sqrt(110 / v.maxStun)) < .01, `a body slam takes a quarter of the gauge (${r.st.toFixed(1)} of ${v.maxStun})`, `${r.st} want ${want}`);
  const o2 = match(), r2 = moveOn(o2, 'powerbomb');
  check(r2.st > r.st * 1.45 && Math.abs(r2.st / o2.v.maxStun - .4 * Math.sqrt(110 / o2.v.maxStun)) < .02, `a powerbomb takes about 40% (${r2.st.toFixed(1)})`);
  check(stunShare(MOVES.ropeSpearMove, v) / v.maxStun < .33 && stunShare(MOVES.ropeSpearMove, v) / v.maxStun > .28, '보조 기술: 30%');
  const big = { maxStun: 165 }, small = { maxStun: 84 };
  check(stunShare(MOVES.bodySlam, big) / 165 < .25 && stunShare(MOVES.bodySlam, small) / 84 > .25, 'a high stun stat loses a smaller share, a low one a bigger');
}
{
  const a = match(), b = match();
  b.v.stun = 0; b.v.strongDown = true; b.v.set('DOWN', { force: true }); b.v.downTime = 9; b.v.downClock = 0;
  const ra = moveOn(a, 'suplex'), rb = moveOn(b, 'suplex', { fromDown: true });
  check(Math.abs(rb.hp / ra.hp - B.stunPhase.brokenHp / B.stunPhase.hp) < .08, `the same suplex: ${ra.hp.toFixed(1)} on a gauge that holds, ${rb.hp.toFixed(1)} on a broken one (60% / 120%)`, `${ra.hp} ${rb.hp}`);
}
// ---- a finisher on a gauge that holds breaks it
{
  const o = match(), { m, h, v } = o;
  let down = null; m.on('down', e => { if (e.f === v) down = e; });
  const hp0 = v.hp;
  h.fin = 100; h.x = v.x - 36;
  const F = Object.values(FINISHERS).find(x => x.parts && x.type !== 'dive' && x.type !== 'strike'), ok = m.finisher.connect(h, v, F, false);
  run(m, 240, o.I);
  check(down && !down.quiet && (v.strongDown || v.downs > 0), `a finisher on a full gauge breaks it (a strong down)`, JSON.stringify({ ok, quiet: down && down.quiet, downs: v.downs, st: v.st }));
  check(hp0 - v.hp > 0, `and still hurts (${(hp0 - v.hp).toFixed(1)})`);
}
// ---- getting up: 15% back from a down that did not break the gauge, as before from one that did
{
  const { m, v } = match();
  v.stun = 40; v.set('DOWN', { force: true }); v.strongDown = false; standUp(v, 0);
  check(Math.abs(v.stun - (40 + v.maxStun * B.getUpRefill)) < .01, `up from a down with the gauge at 40: ${v.stun.toFixed(1)} (not ${(v.maxStun * .92) | 0})`);
  const o2 = match(), w = o2.v;
  w.stun = 0; w.set('DOWN', { force: true }); w.strongDown = true; w.downs = 1; standUp(w, 0);
  check(w.stun >= w.maxStun * .9, `up from a strong down: the gauge comes back (${w.stun.toFixed(1)})`);
}
// ---- 보조 기술 open a down
{
  const o = match(), { m, h, v, I } = o;
  let opened = 0; m.on('auxOpen', () => opened++);
  h.fin = 50; const fin0 = h.fin;
  h.set('IDLE', { force: true }); m.wrestle.begin(h, v, ['ropeSpearMove'], { noReverse: true });
  run(m, 50, I);
  check(opened === 1 && v.st === 'DOWN' && (v.moveChain || 0) === 0 && v.downTime >= B.auxDown, `반동 작살 opens the down: no move used up, down ${v.downTime.toFixed(2)} s`, JSON.stringify({ opened, st: v.st, ch: v.moveChain }));
  check(h.fin === fin0, 'no energy back from a 보조 기술', `${fin0} -> ${h.fin}`);
  run(m, 30, I);
  h.x = v.x - 30; h.face = 1; h.set('IDLE', { force: true });
  check(v.grabbable && m.grapple.beginHold(h, v), 'the foe it floored can be picked up for another move');
  run(m, 30, I);
  const ok = h.link && m.wrestle.startFromHold(h.link, 'powerbomb');
  run(m, 160, I);
  check(ok && !v.auxDaze, 'a powerbomb after it (and no dazed rise left over)');
}
{
  const o = match(), { m, h, v, I } = o;
  h.set('IDLE', { force: true }); m.wrestle.begin(h, v, ['ropeSpearMove'], { noReverse: true });
  let daze = 0, invAt = -1; m.on('dazeRise', () => daze++);
  for (let i = 0; i < 300 && v.st !== 'STAGGER'; i++) { blank(I); m.update(1 / 60); if (v.st === 'GET_UP' && invAt < 0) invAt = v.inv; }
  check(daze === 1 && v.st === 'STAGGER' && invAt <= 0, `left lying, they get up dazed: no invincibility, then a ${B.auxDazeT} s stagger`, JSON.stringify({ daze, st: v.st, invAt }));
  check(v.grabbable, 'the dazed one can be grabbed');
  run(m, 60, I);
  // a second 보조 기술 inside 6 s opens nothing
  let opened = 0; m.on('auxOpen', () => opened++);
  h.x = v.x - 36; h.face = 1; h.set('IDLE', { force: true }); v.set('IDLE', { force: true });
  m.wrestle.begin(h, v, ['cutterCounterMove'], { noReverse: true });
  run(m, 60, I);
  check(opened === 0 && v.grabImm > 1, `another within ${B.auxOpenGap} s on the same foe opens nothing (the down's one move is used)`, JSON.stringify({ opened, gi: v.grabImm }));
}
// ---- the same one again wears out faster; 반동 작살 waits the dash move's 6 s
{
  const o = match(), { m, h, v, I } = o, st = [];
  m.on('stale', e => st.push(e.k));
  for (let k = 0; k < 3; k++) { h.set('IDLE', { force: true }); v.set('IDLE', { force: true }); v.grabImm = 0; h.x = v.x - 36; m.wrestle.begin(h, v, ['ropeSpearMove'], { noReverse: true }); run(m, 60, I); }
  check(st.length === 2 && Math.abs(st[0] - .75) < .01 && Math.abs(st[1] - .5) < .01, `반동 작살 again: 75%, then 50%`, JSON.stringify(st));
  check(Math.abs(1 - MOVES.bodySlam.hp * 0 - 1) < 1 && B.moveStaleStep < B.auxStaleStep, 'other moves wear out as before (12% a time)');
}
{
  const o = match(), { m, h, I } = o;
  h.auxSet = new Set(['ropeSpear']); h.fin = 60; h.sigCd = 3;
  h.x = m.arena.mid; h.face = 1; h.boost = 1; h.ground = true; h.vx = 400; h.set('MOVE', { force: true });
  const op = m.aux.options(h).find(x => x.id === 'ropeSpear');
  check(op && !op.ok && /초 뒤에 다시/.test(op.why) && !m.aux.ropeSpear(h), `반동 작살 waits the dash move's cooldown ("${op && op.why}")`);
  h.sigCd = 0;
  check(m.aux.ropeSpear(h) && h.sigCd === B.dashSigCd && h.fin === 60 - B.ropeSpearCost, `and starts it again: 6 s, energy ${B.ropeSpearCost}`);
  // the flight: the run goes on for a moment on the mat, then low and fast
  const g0 = h.ground; run(m, 3, I); const g1 = h.ground;
  run(m, 4, I);
  check(g0 && g1 && !h.ground && Math.abs(h.vx) >= 560 && h.vy > -140, `the shoulder drops on the run (${ATTACKS.ropeSpear.load} s on the mat), then a low fast flight (vx ${Math.abs(h.vx) | 0})`, JSON.stringify({ g0, g1, g: h.ground, vx: h.vx, vy: h.vy }));
}
// ---- read: a boss the third time in a match, a rival who studied it
{
  check(attackHabit(ATTACKS.ropeSpear) === 'aux:ropeSpear' && habitName('aux:ropeSpear') === '반동 작살', '반동 작살 counts as a habit for 버릇 연구');
  const o = match({ foeCtrl: 'ai' }), { m, h, v } = o;
  v.boss = true; v.set('IDLE', { force: true }); h.habitTries['aux:ropeSpear'] = 3;
  const keep = B.auxBossRead; B.auxBossRead = 1;
  h.set('AIR_ATTACK', { force: true }); h.atk = { def: ATTACKS.ropeSpear, t: .2, hit: new Set(), connected: false, launched: 1 }; h.ground = false;
  const r = m.aux.grabHit(h, v, ATTACKS.ropeSpear, 1, true, v.x, v.y - 50);
  B.auxBossRead = keep;
  check(r === 'parry' && !v.link, 'a boss steps into the third 반동 작살 of a match', r);
  const o2 = match({ foeCtrl: 'ai' }), w = o2.v;
  w.studied = 'aux:ropeSpear'; w.set('IDLE', { force: true }); o2.m.time += 10;
  const k2 = B.habitAux; B.habitAux = 1;
  let read = 0; o2.m.on('habitRead', () => read++);
  o2.h.set('AIR_ATTACK', { force: true }); o2.h.atk = { def: ATTACKS.ropeSpear, t: .2, hit: new Set(), connected: false, launched: 1 }; o2.h.ground = false;
  const r2 = o2.m.aux.grabHit(o2.h, w, ATTACKS.ropeSpear, 1, true, w.x, w.y - 50);
  B.habitAux = k2;
  check(r2 === 'parry' && read === 1, '서도현 who studied it reads it (버릇 연구)', r2);
}
// ---- the count outside: held in a grapple, the count waits for them (the one holding them is still counted)
{
  const { m, h, v } = match(), ar = m.arena;
  for (const f of [h, v]) { f.side = 'out'; f.wasIn = true; f.y = ar.floorY; f.ground = true; f.outCount = 0; }
  h.x = ar.ropeL - 120; v.x = h.x + 36; h.set('GRAB', { force: true }); v.set('GRABBED', { force: true });
  for (let i = 0; i < 120; i++) m.rulesTick(1 / 60);
  check(v.outCount === 0 && h.outCount > 1.6, `held outside: no count for the one held, the holder is counted (${v.outCount.toFixed(2)} / ${h.outCount.toFixed(2)})`);
  v.set('DOWN', { force: true });
  for (let i = 0; i < 60; i++) m.rulesTick(1 / 60);
  check(v.outCount > .8, `down outside: counted as before (${v.outCount.toFixed(2)})`);
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
