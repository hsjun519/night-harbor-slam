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
// ---- a spent body (2026-12-03): in a match without KO nothing more is taken from somebody at 0 health, so the damage
// terms of a pin stopped growing and the computer at 0 kicked out at one again and again (a weapons war ran past 6
// minutes). Pinned at 0 it is heavier by pinSpent; a person mashing still gets out
{
  const spent = hp0 => {
    const m = mk({ rules: { ko: false, pin: true } }), a = m.fighters[0], v = m.fighters[1];
    m.combat.damage(v, v.maxHp * (hp0 ? 1.3 : .999), 0, a); m.time += 8; v.set('DOWN', { force: true }); v.pinTries = 0; m.startPin(a, v, {});
    return { m, a, v };
  };
  const S = spent(true), L = spent(false);
  check(S.v.hp === 0 && L.v.hp > 0 && Math.abs(S.m.pin.need - L.m.pin.need - B.pinSpent) < .5, `pinned at 0 health (no KO): ${S.m.pin.need.toFixed(0)} to kick out, against ${L.m.pin.need.toFixed(0)} with a sliver left`);
  let ends = 0, kicks = 0;
  for (let s = 1; s <= 6; s++) {
    const m = mk({ seed: s, rules: { ko: false, pin: true } }), a = m.fighters[0], v = m.fighters[1];
    m.combat.damage(v, v.maxHp * 1.5, 0, a); m.time += 8; v.set('DOWN', { force: true }); m.startPin(a, v, {});
    m.on('kickout', () => kicks++);
    for (let i = 0; i < 60 * 4 && m.phase !== 'end' && m.pin; i++) m.update(1 / 60);
    if (m.phase === 'end') ends++;
  }
  check(ends >= 5 && kicks <= 1, `the computer spent at 0 health: pinned for three ${ends}/6 times (${kicks} kickouts)`);
  { // a person at 0 health, mashing about 8 a second, still kicks out
    const m = new MatchManager({ mode: 'pin', arena: 'hall', seed: 4, skipIntro: true, rules: { ko: false, pin: true }, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'taesan', ctrl: 'ai', difficulty: 'hard' }] });
    for (let i = 0; i < 20; i++) m.update(1 / 60);
    const h = m.fighters[0], a = m.fighters[1], I = h.intent;
    m.combat.damage(h, h.maxHp * 1.2, 0, a); m.time += 8; h.set('DOWN', { force: true }); a.x = h.x - 30; m.startPin(a, h, {});
    let kicked = false; m.on('kickout', () => { kicked = true; });
    for (let n = 0; n < 60 * 4 && m.phase !== 'end' && m.pin; n++) {
      I.atk = I.grab = I.dodge = false;
      if (n % 8 === 0) I[(h.mash && h.mash.key) || 'atk'] = true;
      m.update(1 / 60);
    }
    check(kicked && m.phase !== 'end', 'a person at 0 health mashing about 8 a second still kicks out');
  }
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
