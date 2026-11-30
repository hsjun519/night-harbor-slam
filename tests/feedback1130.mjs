// Play feedback 2026-11-30: the pin's weight (recent damage, all damage, a finisher before it), the small package no
// longer a sure thing, bought weapons that do not break on the floor, names for every prop, an evolved move twice as
// strong and keeping its chains, the dome wrecked by the LEVIATHAN, 백안's two downs. Run: node tests/feedback1130.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { propKind, PROP_KINDS } from '../src/combat/Props.js';
import { synergyOf } from '../src/data/synergy.js';
import { FOLLOW } from '../src/data/combos.js';
import '../src/combat/ComboSystem.js';
import { Career } from '../src/world/CareerManager.js';
import { Save } from '../src/core/SaveManager.js';
import { domeWrecked } from '../src/world/ocean.js';
import { matchStep } from '../src/world/leviathan.js';
import { slotPay, hiloMult, STRIP } from '../src/world/casino.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const mk = (o = {}) => { const m = new MatchManager(Object.assign({ mode: 'pin', arena: 'hall', seed: 4, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'taesan', ctrl: 'ai', difficulty: 'hard' }] }, o)); for (let i = 0; i < 10; i++) m.update(1 / 60); return m; };
{
  const m = mk(), a = m.fighters[0], v = m.fighters[1];
  v.set('DOWN', { force: true }); m.startPin(a, v, { bonus: 1.3, quick: true }); const fresh = m.pin.need; m.breakPin('test');
  const m2 = mk(), a2 = m2.fighters[0], v2 = m2.fighters[1];
  m2.combat.damage(v2, v2.maxHp * .3, 0, a2); m2.time += 3; m2.combat.damage(v2, v2.maxHp * .2, 0, a2); v2.bigAt = m2.time;
  v2.set('DOWN', { force: true }); v2.pinTries = 0; m2.startPin(a2, v2, {}); const hard = m2.pin.need;
  check(hard > fresh * 2.2, `a small package on a fresh foe (${fresh.toFixed(0)}) is far lighter than a pin after 50% damage and a finisher (${hard.toFixed(0)})`);
  check(m2.pin.pressure > .5, 'and the computer reads it as a heavy pin');
  const m3 = mk(), a3 = m3.fighters[0], v3 = m3.fighters[1]; m3.combat.damage(v3, v3.maxHp * .5, 0, a3); m3.time += 8; v3.set('DOWN', { force: true }); m3.startPin(a3, v3, {});
  check(m3.pin.need < hard && m3.pin.need > fresh, 'old damage counts, but less than damage just now');
}
{
  check(B.mashShiftSlow >= 2.5 && B.mashShiftFast >= 1.1 && B.mashHuman > 2.2 && B.mashCarry < .62, 'mashing out: the key changes slower, each press counts more, the shoulders are easier');
  for (const k in PROP_KINDS) check(PROP_KINDS[k].name && PROP_KINDS[k].shot && (k === 'chair' || PROP_KINDS[k].shot !== '체어샷'), `${k}: called ${PROP_KINDS[k].name}, swung as ${PROP_KINDS[k].shot}`);
  check(propKind({ kind: 'wrench' }).shot === '스패너 내려치기', 'a wrench is not a chair shot');
}
{
  // a bought prop: swinging it at a downed foe does not wear it; a slam onto it does not break it
  const m = mk({ props: [{ id: 'wrench', kind: 'wrench' }] }), a = m.fighters[0], v = m.fighters[1], p = m.props.list.find(q => q.owned);
  const u0 = p.uses; m.props.attach(p, a); v.x = a.x + 30; a.face = 1; v.set('DOWN', { force: true });
  a.intent.atk = true; a.buf.atk = .2; for (let i = 0; i < 50; i++) { m.update(1 / 60); a.intent.atk = false; }
  check(p.uses === u0 && !p.gone, `a bought weapon on the floor: not worn (${u0} → ${p.uses})`);
}
{
  check(synergyOf('powerSlam', 'fElbow', 'follow') === 'slamElbow' && synergyOf('f5', 'suplex', 'follow') === 'suplex2', 'an evolved move keeps the chains of the one it grew out of');
  check(FOLLOW.powerSlam && FOLLOW.powerSlam.length >= (FOLLOW.bodySlam || []).length && (!FOLLOW.suplex || FOLLOW.f5), 'and its follow-ups');
  for (const k of ['save3', 'save3.chk']) Save.del(k);
  const c = Career.create(3, { name: '파도', style: 'all', look: { build: 'athletic', skin: 'tan', head: { face: 'square', hair: 'side' }, top: { kind: 'none' }, bottom: { kind: 'tights', c1: '#157f8c' }, boots: { c1: '#222' } } });
  c.d.mastery = { bodySlam: 99999 }; const e = c.entrant('human');
  check(e.evolved && e.evolved.includes('powerSlam') && B.evolvedPower === 2, 'a mastered move: its evolution hits twice as hard');
}
{
  check(!domeWrecked({ ow: { state: 'FIRST_INVASION_PENDING' } }) && domeWrecked({ ow: { state: 'FIRST_INVASION' } }) && domeWrecked({ ow: { state: 'GODONG_CHALLENGE' } }) && !domeWrecked({ ow: { state: 'SHIP_SUNK' } }), 'the dome falls when the LEVIATHAN comes in and stands again once she sinks');
  check(matchStep('baegan', 1).falls === 2 && matchStep('baegan', 1).mode === 'pin', '백안\'s second match: two pinfalls (2026-11-30, was two downs)');
  let ev = 0, n = 0; for (const x of STRIP) for (const y of STRIP) for (const z of STRIP) { ev += slotPay([x, y, z], 1000); n++; }
  check(ev / n < 1000 && ev / n > 600 && hiloMult(1, false) === 0 && hiloMult(7, true) > 1, `the tables: the slot pays back ${Math.round(ev / n / 10)}%, high-low pays by the odds`);
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
