import assert from 'node:assert/strict';
import { MatchManager } from '../src/combat/MatchManager.js';
import { ATTACKS, BALANCE as B } from '../src/data/balance.js';
import { MOVES } from '../src/data/moves.js';

const dt = 1 / 60;
function match(mode = 'single', special) {
  const m = new MatchManager({ mode, special, arena: 'hall', seed: 12, skipIntro: true,
    entrants: [{ char: 'dohyun', ctrl: 'human' }, { char: 'haneul', ctrl: 'human' }] });
  for (let i = 0; i < 30; i++) m.update(dt);
  m.combat.rollCrit = () => false;
  const [a, v] = m.fighters;
  a.x = m.arena.mid - 25; v.x = a.x + 32; a.face = 1; v.face = -1;
  return { m, a, v };
}
function until(m, done, frames = 300) {
  for (let i = 0; i < frames; i++) { if (done()) return i; m.update(dt); }
  assert.fail('expected transition did not happen');
}

function reverse(finisher) {
  const { m, a, v } = match();
  let finished = false;
  m.on('moveEnd', e => { if (e.a === v) finished = true; });
  a.fin = B.finMax;
  if (finisher) assert(m.finisher.connect(a, v, a.finisher, true));
  else {
    m.anim.update(dt);
    assert(m.combo.run(a, v, { id: 'backStretch' }, 'backbreaker'));
  }
  until(m, () => a.link.rev.open);
  v.intent.dodge = true; m.update(dt); v.intent.dodge = false;
  assert.equal(v.link?.a.idx, v.idx);
  assert.equal(v.link.move.id, v.moves.counter);
  assert(v.link.noReverse);
  const hp = a.hp;
  until(m, () => finished);
  if (finisher) {
    assert.equal(v.link.kind, 'hold');
    assert.equal(v.link.v.idx, a.idx);
    assert(a.fin >= 30);
    until(m, () => v.link.phase === 'hold');
    v.intent.grab = true; m.update(dt); v.intent.grab = false;
    assert.equal(v.link?.kind, 'move');
    assert(!v.link.noReverse, 'the move chosen from the new hold can be reversed');
  } else assert.equal(v.link, null);
  return hp - a.hp;
}
const regular = reverse(false), stronger = reverse(true);
assert(Math.abs(stronger - regular * B.finReversalHp) < .001, `${regular} → ${stronger}`);
{
  const { m, a, v } = match();
  m.anim.update(dt);
  assert(m.combo.run(a, v, { id: 'german', lift: 1 }));
  until(m, () => a.link.part === 1 && a.link.rev.open);
  v.intent.dodge = true; m.update(dt);
  assert.equal(v.link?.a.idx, v.idx);
}
console.log('ok   first and later follow-up reversal windows, finisher-only damage bonus and immediate hold');

function strike(id, state, dodge = false) {
  const { m, a, v } = match();
  const d = ATTACKS[id];
  v.set(state, { force: true }); v.inv = v.protect = 1;
  if (state === 'DOWN') v.downClock = 0;
  if (dodge) { v.invDodge = true; v.dodge = { dir: 1 }; }
  a.set('AIR_ATTACK', { force: true });
  a.atk = { def: d, t: d.startup + .01, hit: new Set(), boost: 1 };
  const hp = v.hp;
  m.combat.update();
  return hp - v.hp;
}
for (const d of Object.values(ATTACKS).filter(d => d.dive)) {
  assert(strike(d.id, 'IDLE') > 0, d.id);
  assert(strike(d.id, 'GET_UP') > 0, d.id);
  if (d.ground) assert(strike(d.id, 'DOWN') > 0, d.id);
  assert.equal(strike(d.id, 'DODGE', true), 0, d.id);
}
assert.equal(strike('jab', 'IDLE'), 0);
assert(strike('diveKick', 'GET_UP') > strike('diveKick', 'IDLE'));
{
  const { m, a: v, v: a } = match();
  v.inv = 4;
  a.fin = B.finMax;
  assert.equal(a.finisher.type, 'dive');
  assert(m.finisher.start(a));
  until(m, () => a.link?.fin);
  assert(v.inv > 0);
}
console.log('ok   each dive pierces temporary immunity and respects the roll, including the diving finisher');

function throwFrom(dist, face) {
  const { m, a, v } = match('rumble');
  a.x = m.arena.ropeR - dist; v.x = a.x + face * 24; a.face = face; v.face = -face;
  assert(m.grapple.check(a, v, MOVES.ringOut).ok);
  const x = a.x;
  assert(m.grapple.beginHold(a, v, 'front'));
  until(m, () => a.link.phase === 'hold');
  a.intent.mx = face; a.intent.grab = true; m.update(dt);
  a.intent.mx = 0; a.intent.grab = false;
  assert.equal(a.link?.move?.id, 'ringOut');
  until(m, () => !!v.rag);
  assert(Math.abs(a.x - x) < 5, 'the move did not slide toward a rope');
  for (let i = 0; i < 85 && !v.eliminated && v.side === 'in'; i++) m.update(dt);
  return v.side;
}
assert.equal(throwFrom(70, 1), 'out');
assert.equal(throwFrom(125, 1), 'in');
assert.equal(throwFrom(230, 1), 'in');
assert.equal(throwFrom(70, -1), 'in');
{
  const { m, a, v } = match('single', 'cage');
  a.stats.lift = 10;
  assert.equal(m.grapple.check(a, v, MOVES.ringOut).why, '규칙상 불가');
}
console.log('ok   throw distance and facing, and cage restriction');

{
  const { m, v } = match('rumble');
  m.toHang(v);
  const R = v.ropeRecovery, first = R.key;
  for (let i = 0; i < 58; i++) {
    Object.assign(v.intent, { up: true, mx: -1, atk: true, grab: true, dodge: true });
    m.update(dt);
  }
  assert.equal(R.progress, 0);
  assert.notEqual(R.key, first);
  const started = m.time - v.t;
  for (let i = 0; i < 90 && R.progress < B.hangMashTarget; i++) {
    Object.assign(v.intent, { atk: false, grab: false, dodge: false });
    v.intent[R.key] = true; m.update(dt);
    v.intent[R.key] = false;
  }
  assert.equal(R.progress, B.hangMashTarget);
  assert.equal(v.st, 'HANG');
  until(m, () => v.side === 'in' && v.st === 'IDLE');
  const elapsed = m.time - started;
  assert(elapsed >= 3 - .001 && elapsed <= 3 + 2 * dt, `mash return took ${elapsed}s`);
}
{
  const { m, v } = match('rumble');
  m.toHang(v); v.fin = 39; v.intent.fin = true;
  m.update(dt);
  assert.equal(v.fin, 39);
  assert.equal(v.ropeRecovery.paidAt, null);
  v.fin = 40;
  let spentAt;
  m.on('hangEnergy', () => { spentAt = m.time; });
  m.update(dt); v.intent.fin = false;
  assert.equal(v.fin, 0);
  until(m, () => v.side === 'in' && v.st === 'IDLE');
  assert(Math.abs(m.time - spentAt - 1) <= 2 * dt, `energy return took ${m.time - spentAt}s`);
}
{
  const { m, a, v } = match('rumble');
  v.x = m.arena.ropeR + 3; v.stun = 0; v.breakGuard = 5;
  m.toHang(v);
  assert.equal(v.stun, v.maxStun * B.hangStunFloor);
  m.combat.knock(v, 100, -80, 5, a, 3);
  assert.equal(v.st, 'HANG');
  v.fin = 40; v.intent.fin = true; m.update(dt); v.intent.fin = false;
  until(m, () => v.st === 'ENTER_RING');
  m.combat.knock(v, 180, -140, v.stun + 1, a);
  assert.equal(v.st, 'FALL');
  assert.equal(v.stun, 0);
  assert.equal(v.ropeRecovery, null);
  until(m, () => v.eliminated);
  assert.equal(v.outHow, 'ringout');
}
{
  const { m, v } = match('rumble');
  m.toHang(v);
  const frames = until(m, () => v.st === 'FALL', 310);
  assert(Math.abs(frames * dt - B.hangTime) <= 2 * dt);
}
{
  const { m, a, v } = match('rumble');
  a.x = m.arena.ropeR - 15; a.face = 1;
  v.x = m.arena.ropeR + 9; m.toHang(v);
  let hits = 0;
  m.on('hit', e => { if (e.v === v) hits++; });
  a.intent.atk = true; m.update(dt); a.intent.atk = false;
  until(m, () => hits === 1);
  assert.equal(v.st, 'HANG');
  assert(v.stun < v.maxStun && v.stun > 0);
  until(m, () => a.st === 'IDLE');
  v.stun = 1;
  a.intent.atk = true; m.update(dt); a.intent.atk = false;
  until(m, () => hits === 2);
  assert.equal(v.st, 'FALL');
}
console.log('ok   both rope return timings, key changes, enough energy, stun-break interruption and fall on timeout');
