// Play feedback 2026-11-30 (second list): off the ropes x1.1, a broken guard staggers, a readied finisher lands, 백안's two
// pinfalls, a stronger 묵해, the long way out of the cage, 고동's rising tide in the iron man, injury eased by level and
// health, and the computer that means to kick out starting in time. Run: node tests/feedback1130b.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { CHARACTERS } from '../src/data/characters.js';
import { matchStep } from '../src/world/leviathan.js';
import { Career } from '../src/world/CareerManager.js';
import { Save } from '../src/core/SaveManager.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const mk = (a, b, o = {}) => { const m = new MatchManager(Object.assign({ mode: 'single', arena: 'hall', seed: 5, skipIntro: true, entrants: [{ char: a, ctrl: 'human' }, { char: b, ctrl: 'ai', difficulty: 'normal' }] }, o)); for (let i = 0; i < 20; i++) m.update(1 / 60); return m; };
{
  check(Math.abs(B.ropeBoost - 1.55) < 1e-9, 'off the ropes: running speed x1.55 (2026-12-01, back from x1.1)');
  const m = mk('rookie', 'dummy'), h = m.fighters[0], v = m.fighters[1]; v.ai.behavior = 'guard';
  v.x = h.x + 34; h.face = 1; v.face = -1; v.set('GUARD', { force: true }); v.stun = 1; for (let i = 0; i < 30; i++) m.update(1 / 60); v.stun = 1; v.regenDelay = 9;
  let broke = 0; m.on('guardBreak', () => broke++);
  h.intent.atk = true; for (let i = 0; i < 40; i++) { m.update(1 / 60); h.intent.atk = false; if (broke) break; }
  check(broke && v.st === 'STAGGER' && !v.strongDown && v.downs === 0, 'a broken guard staggers (no down)', JSON.stringify({ broke, st: v.st, downs: v.downs }));
}
{
  // a readied finisher over a downed foe: the moment they can be caught it goes, even if they come at you
  let landed = 0;
  for (let s = 1; s <= 6; s++) {
    const m = mk('rookie', 'taesan', { seed: s * 11 }), h = m.fighters[0], v = m.fighters[1];
    v.x = h.x + 50; h.face = 1; h.fin = 100; v.set('DOWN', { force: true }); v.downTime = 1.2; v.downClock = 0; v.grabImm = 60; v.postMove = true;
    let hit = false; m.on('finisherHit', e => { if (e.f === h && e.v === v) hit = true; });
    h.buf.fin = .2; for (let i = 0; i < 400 && !hit; i++) m.update(1 / 60);
    if (hit) landed++;
  }
  check(landed >= 3, `a readied finisher lands on a normal foe getting up (${landed}/6)`);
  // just up and still protected, they swing at the one waiting: the readied finisher reads it
  const m = mk('rookie', 'taesan'), h = m.fighters[0], v = m.fighters[1];
  v.x = h.x + 40; h.face = 1; v.face = -1; h.fin = 100; v.set('DOWN', { force: true }); v.downTime = .2; v.downClock = 0; v.grabImm = 60;
  h.buf.fin = .2; m.update(1 / 60);
  for (let i = 0; i < 80 && v.st !== 'IDLE'; i++) m.update(1 / 60);
  let hit = false; m.on('finisherHit', e => { if (e.f === h) hit = true; });
  v.ai = null; v.protect = .6; v.inv = .6; v.intent.atk = true; v.buf.atk = .2; m.update(1 / 60); v.intent.atk = false;
  for (let i = 0; i < 6 && !hit; i++) m.update(1 / 60);
  check(h.finPhase === null && hit, 'a wake-up swing under protection is caught by the readied finisher', JSON.stringify({ hit, vst: v.st }));
}
{
  const S = matchStep('baegan', 1);
  check(S.mode === 'pin' && S.falls === 2 && S.rules.ko === false, "백안's second match: two pinfalls, no KO");
  const k = c => c.stats.hp + c.stats.stun + 100 * (c.stats.atk + c.stats.grp);
  check(k(CHARACTERS.mukhae) > k(CHARACTERS.baegan) && CHARACTERS.mukhae.stats.hp < CHARACTERS.simyeon.stats.hp && matchStep('mukhae', 0).aiBoost > 0, '묵해 is stronger than 백안 below him, weaker than 심연 above');
}
{
  // the cage: over the top, then down the outside; the escape only counts on the floor, and a hand can be grabbed back
  const m = mk('rookie', 'taesan', { special: 'cage' }), h = m.fighters[0], v = m.fighters[1]; v.ai.behavior = 'idle';
  const S = m.special, ar = m.arena;
  h.x = ar.ropeR - 16; h.face = 1; h.intent.mx = 1;
  check(S.cageClimbStart(h, h.intent), 'up the cage wall');
  h.intent.mx = 0; h.intent.up = true; let out = 0, t = 0;
  m.on('cageOut', () => out++);
  while (!out && t < 12) { m.update(1 / 60); t += 1 / 60; }
  check(out === 1 && m.phase === 'fight' && h.climb && h.climb.out, `over the top after ${t.toFixed(1)} s, the match still on`);
  // the one inside comes up the same wall and grabs the hand
  v.climb = { kind: 'cage', p: .8, side: 1, slot: 1, rock: 0, over: null, look: 1 }; v.set('CAGE_CLIMB', { force: true }); S.place(v);
  let back = 0; m.on('cagePullBack', () => back++);
  S.climbGrab(v);
  check(back === 1 && h.climb && !h.climb.out && h.climb.p < 1, 'dragged back over by the hand');
  v.climb = null; v.set('IDLE', { force: true });
  h.climb.p = 1; h.climb.over = B.cageOver; t = 0;
  while (m.phase === 'fight' && t < 10) { m.update(1 / 60); t += 1 / 60; }
  check(m.result && m.result.how === 'escape' && m.result.winner === h && t > B.cageDown * .8, `down the outside: the escape counts on the floor (${t.toFixed(1)} s)`);
}
{
  const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 9, skipIntro: true, iron: 300, rules: { ko: false, ringOut: 'none' }, entrants: [{ char: 'rookie', ctrl: 'ai' }, { char: 'godong', ctrl: 'ai', difficulty: 'expert', boss: true }] });
  const g = m.fighters[1], atk0 = g.stats.atk; let rises = 0; m.on('bossRise', () => rises++);
  for (let i = 0; i < 60 * 240 && m.phase !== 'end' && m.clock < 125; i++) m.update(1 / 60);
  check(rises === 2 && g.stats.atk > atk0 * 1.09, `the iron man's boss: the tide rises each minute of the clock (${rises} by 2:05)`);
}
{
  for (const k of ['save3', 'save3.chk']) Save.del(k);
  const c = Career.create(3, { name: '파도', style: 'all' }), r1 = c.injuryResist;
  c.d.level = 15; c.d.lv.hp = 15; const r2 = c.injuryResist;
  check(r1 === 1 && r2 < .8, `injury: level and health ease it (x${r2.toFixed(2)} at level 15, health ${Math.round(c.stats.hp)})`);
  const hurt = lv => { const k = Career.create(3, { name: '파도', style: 'all' }); k.d.level = lv; k.d.lv.hp = lv; k.d.injury = 0; return k.applyResult('free', { won: false, draw: false, result: { how: 'ko' }, human: { dmgTaken: 100, finishersTaken: 1, ko: 1 } }).injury; };
  check(hurt(15) < hurt(1) * .8, `the same beating hurts less later (${hurt(1)} → ${hurt(15)})`);
}
{
  // the Irish whip from a strong down (the stun gauge broken): to the ropes and back, not flung like a doll
  const m = mk('rookie', 'taesan'), h = m.fighters[0], v = m.fighters[1]; v.ai.behavior = 'idle';
  h.x = m.arena.mid - 40; v.x = h.x + 30; h.face = 1; v.face = -1; v.set('DOWN', { force: true }); v.downTime = 4; v.downClock = 0; v.stun = 0; v.strongDown = true; m.update(1 / 60);
  h.intent.grab = true; m.update(1 / 60); h.intent.grab = false; for (let i = 0; i < 40; i++) m.update(1 / 60);
  h.intent.mx = 1; h.intent.grab = true; m.update(1 / 60); h.intent.grab = false; h.intent.mx = 0;
  let whipped = false, rag = false; for (let i = 0; i < 90; i++) { m.update(1 / 60); if (v.st === 'WHIPPED') whipped = true; if (v.rag && v.st === 'DOWN') rag = true; }
  check(whipped && !rag, 'the Irish whip from a strong down runs them into the ropes', JSON.stringify({ whipped, rag, st: v.st }));
}
{
  // the ship's infirmary on every third floor: paid, the harbour clinic's prices, no overnight stay on board
  const { LOCATIONS } = await import('../src/world/locations.js');
  await import('../src/world/leviathan.js');
  const { ClinicMenu } = await import('../src/world/menus.js');
  const at = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(n => LOCATIONS['ship' + n].objects.some(o => o.act === 'shipClinic'));
  check(at.join() === '3,6,9', `an infirmary on floors ${at.join(', ')}`);
  for (const k of ['save3', 'save3.chk']) Save.del(k);
  const c = Career.create(3, { name: '파도', style: 'all' }); c.d.injury = 50; c.d.money = 100000;
  const W = { c, game: { audio: { sfx() {} }, input: {} }, toast() {}, closeTop() {} };
  const ship = new ClinicMenu(W, { ship: 1 }), town = new ClinicMenu(W), so = ship.opts(), to = town.opts();
  check(so.length === to.length - 1 && !so.some(o => o.label === '입원 치료') && so[0].price === to[0].price && so[0].price > 0, 'the infirmary charges what the clinic does, without the overnight stay');
  so[0].act(); check(c.d.injury < 50 && c.d.money === 100000 - so[0].price, 'and treatment is paid for', JSON.stringify({ inj: c.d.injury, money: c.d.money }));
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
