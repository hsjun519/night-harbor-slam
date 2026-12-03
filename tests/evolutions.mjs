import assert from 'node:assert/strict';
import { MatchManager } from '../src/combat/MatchManager.js';
import { MOVES } from '../src/data/moves.js';
import { EVOLVE, MASTERY, MAX_LV } from '../src/data/mastery.js';
import { SYNERGY } from '../src/data/synergy.js';
import { BALANCE as B } from '../src/data/balance.js';
import { J } from '../src/anim/skeleton.js';
import { Career } from '../src/world/CareerManager.js';

const pairs = Object.entries(EVOLVE).filter(([, id]) => MOVES[id].precise);
const dt = 1 / 60;

function scenario({ char = 'taesan', foe = 'neon', control = 'dummy', face = 1, corner = false, edge = 0, syn, arena = 'hall', special } = {}) {
  const m = new MatchManager({ mode: 'pin', arena, special, seed: 41, skipIntro: true, entrants: [
    { char, ctrl: 'human', synergies: syn, evolved: pairs.map(([, id]) => id) }, { char: foe, ctrl: control },
  ] });
  const [a, v] = m.fighters, ar = m.arena, events = [];
  for (const name of ['moveStart', 'moveLand', 'moveEvent', 'release', 'pin', 'seated', 'synergy', 'subEscape', 'chairSlam', 'rope', 'tableBreak']) {
    m.on(name, e => events.push({ name, ...e }));
  }
  for (let i = 0; i < 20; i++) m.update(dt);
  a.x = corner ? (face > 0 ? ar.ropeR - 73 : ar.ropeL + 73) : ar.mid - 13 * face;
  if (edge) a.x = edge < 0 ? ar.ropeL + 62 : ar.ropeR - 62;
  v.x = a.x + face * 22; a.y = v.y = ar.matY; a.face = face; v.face = -face;
  m.anim.update(dt);
  return { m, a, v, ar, events };
}

function advance(s, frames, before, until) {
  for (let i = 0; i < frames; i++) {
    before?.(i);
    s.m.update(dt);
    assert.equal(s.m.faults || 0, 0);
    for (const f of [s.a, s.v]) {
      assert.ok([f.x, f.y, ...f.joints.p].every(Number.isFinite), f.name + ' finite joints');
    }
    if (until?.()) return true;
  }
  return false;
}

function start(s, id) {
  assert.ok(s.m.grapple.check(s.a, s.v, MOVES[id]).ok, id + ' valid grab');
  assert.ok(s.m.wrestle.start(s.a, s.v, id, { noReverse: true, noCrit: true }), id + ' starts');
  assert.equal(s.a.link.power, s.a.stats.grp, id + ' uses its authored damage');
  return s.a.link;
}

function finish(s, after, frames = 240) {
  assert.ok(advance(s, frames, after, () => !s.a.link), 'the move finished');
}

for (const [base, id] of pairs) {
  for (const opts of [{ face: 1 }, { face: -1, char: 'bjorn', foe: 'haneul' }]) {
    const s = scenario({ ...opts, corner: id === 'turnbucklePowerbomb' });
    start(s, id);
    finish(s);
    assert.equal(s.a.moveUses[id], 1, id + ' registers one use');
    assert.equal(s.events.filter(e => e.name === 'moveLand' && e.move.id === id).length, 1);
    assert.ok(s.v.x >= s.ar.ropeL - 8 && s.v.x <= s.ar.ropeR + 8, id + ' stays in the ring');
    if (id === 'reverseWhip') assert.equal(s.v.hp, s.v.maxHp);
    else assert.ok(s.v.hp < s.v.maxHp, id + ' dealt damage');
    assert.equal(MOVES[id].evo, base);
  }
  console.log('ok', id, 'lands once from either facing and handles two body pairs');
}

{
  const s = scenario();
  start(s, 'irishWhip');
  finish(s);
  assert.equal(s.v.hp, s.v.maxHp);
  assert.equal(s.a.moveUses.irishWhip, 1, 'a successful hitless whip still builds mastery');
  console.log('ok base Irish whip builds mastery without HP damage');
}

for (const [id, dir, syn, catchId] of [
  ['reverseWhip', -1, ['whipBomb'], 'powerbomb'],
  ['reverseWhip', 1, ['whipChoke'], 'chokeslam'],
  ['reverseWhip', -1, ['harborStorm', 'busterElbow'], 'spinebuster'],
]) {
  const s = scenario({ syn, edge: -dir });
  const { m, a, v } = s;
  a.moves = { ...a.moves, catch: 'spinebuster' };
  start(s, id);
  finish(s, () => { a.intent.mx = dir; });
  a.intent.mx = 0;
  assert.equal(v.whip?.dir, dir, 'whip chooses the held world direction');
  assert.ok(advance(s, 300, null, () => m.grapple.whipTarget(a) === v), 'distant rope reaches catch range');
  const bounce = s.events.find(e => e.name === 'rope' && e.whip);
  assert.equal(bounce?.side, dir < 0 ? 'L' : 'R');
  a.intent.grab = true;
  assert.ok(advance(s, 4, null, () => a.link?.move.id === catchId), 'K starts the catch');
  a.intent.grab = false;
  const sid = syn[0];
  if (sid === 'harborStorm') {
    assert.ok(advance(s, 220, null, () => a.follow?.from === 'spinebuster'));
    a.intent.atk = true;
    assert.ok(advance(s, 220, null, () => a.link?.move.id === 'bigElbow'));
    a.intent.atk = false;
    assert.equal(a.link.synergy, sid);
  } else assert.equal(a.link.synergy, sid);
  assert.ok(Math.abs(a.link.power - a.stats.grp * SYNERGY[sid].power * B.moveChainScale ** (v.moveChain || 0)) < 1e-9);
  console.log('ok reverse whip with', dir, sid, 'retains the original catch or sequence');
}

for (const [id, action, next, syn] of [
  ['jumpingPiledriver', 'grab', 'anchorHammer', 'pileHammer'],
  ['slingshotSwing', 'atk', 'fElbow', 'swingElbow'],
  ['sitoutChokeslam', 'atk', 'bigElbow', 'chokeElbow'],
  ['rotatingBackbreaker', 'grab', 'backStretch', 'breakerStretch'],
]) {
  const s = scenario({ syn: [syn] });
  start(s, id);
  assert.ok(advance(s, 240, null, () => s.a.follow?.from === id), id + ' follow opened');
  s.a.intent[action] = true;
  assert.ok(advance(s, 220, null, () => s.a.link?.move.id === next), id + ' follow key works');
  assert.equal(s.a.link.synergy, syn);
  console.log('ok', id, 'chains to', next);
}

for (const id of ['swingDDT', 'sitoutChokeslam']) {
  const s = scenario();
  start(s, id);
  assert.ok(advance(s, 180, null, () => !!s.a.follow));
  if (id === 'swingDDT') assert.ok(s.v.x < s.a.x, 'the target changed sides');
  s.a.intent.down = true; s.a.intent.downEdge = true;
  advance(s, 2);
  s.a.intent.down = false; s.a.intent.downEdge = false;
  assert.ok(advance(s, 160, null, () => s.m.pin?.v === s.v));
  assert.equal(s.a.comboSeq.filter(x => x === 'pin').length, 1);
  console.log('ok', id, 'opens one cover using the down key');
}

for (const [face, dir] of [[1, -1], [-1, 1], [1, 1], [-1, -1]]) {
  const s = scenario({ face }), { a, v } = s;
  start(s, 'slingshotSwing');
  advance(s, 210, () => { a.intent.mx = a.link ? dir : 0; }, () => v.rag != null);
  assert.ok(v.rag && dir * v.rag.vel()[0] > 100, 'the ragdoll launches in the chosen direction');
  assert.ok(!a.follow && !v.thrownOut && !v.rag.over, 'long swing suppresses the short combo without a ring-out flag');
  assert.equal(s.events.filter(e => e.name === 'moveLand').length, 1);
  console.log('ok long slingshot facing', face, 'toward', dir);
}

for (const face of [-1, 1]) {
  const s = scenario({ face, corner: true }), { a, v, ar, m } = s;
  start(s, 'turnbucklePowerbomb');
  finish(s);
  assert.equal(v.st, 'SEATED');
  assert.equal(v.x, face < 0 ? ar.ropeL + 7 : ar.ropeR - 7);
  assert.equal(v.face, face);
  assert.ok(!a.follow && m.combo.seatedFoe(a) === v);
  a.intent.grab = true;
  assert.ok(advance(s, 16, null, () => a.link?.move.id === 'cornerBackdrop'), 'K starts the existing corner follow-up');
  console.log('ok corner powerbomb seats on side', face, 'and keeps the corner grab');
}

{
  const s = scenario(), { m, a, v } = s;
  const center = m.grapple.check(a, v, MOVES.turnbucklePowerbomb);
  assert.equal(center.ok, false);
  const noRing = scenario({ arena: 'alley' });
  assert.equal(noRing.m.grapple.check(noRing.a, noRing.v, MOVES.turnbucklePowerbomb).ok, false);
  console.log('ok corner powerbomb has a rope and range gate');
}

{
  const s = scenario(), { a, v, m } = s;
  a.moves = { ...a.moves, front: { ...a.moves.front, n: 'jumpingPiledriver' } };
  v.stun = 0; v.strongDown = true; v.downTime = 9; v.downClock = 0;
  v.set('DOWN', { force: true });
  a.intent.grab = true;
  assert.ok(advance(s, 4, null, () => a.link?.kind === 'hold'), 'K grabs the downed opponent');
  a.intent.grab = false;
  assert.ok(advance(s, 75, null, () => a.link?.phase === 'hold'));
  a.intent.grab = true;
  assert.ok(advance(s, 4, null, () => a.link?.move?.id === 'jumpingPiledriver'), 'K uses the equipped evolution');
  assert.equal(m.links.length, 1);
  console.log('ok standard grab controls reach an equipped evolution');
}

for (const dir of [-1, 1]) {
  const s = scenario({ face: dir, control: 'human' }), { a, v } = s;
  const origin = a.x, L = start(s, 'draggingAnchorHold');
  assert.ok(advance(s, 170, () => { a.intent.mx = dir; }, () => L.subOn));
  const moved = dir * (a.x - origin);
  assert.ok(moved > 30 && moved <= MOVES.draggingAnchorHold.drag.max + .1, 'held pair moved a bounded distance');
  const tightenedAt = a.x;
  assert.ok(advance(s, 120, i => {
    a.intent.mx = dir;
    for (const k of ['atk', 'grab', 'dodge']) v.intent[k] = k === (v.mash?.key || 'atk') && i % 2 === 1;
  }, () => s.events.some(e => e.name === 'subEscape')));
  assert.equal(a.x, tightenedAt, 'movement stops once tightening starts');
  assert.ok(!a.link && !v.link);
  console.log('ok the dragging hold steps side', dir, 'and can be escaped');
}

{
  const s = scenario(), { m, a } = s;
  const floor = m.props.spawn(a.x - 22, 0, { side: 'in', state: 'floor' });
  start(s, 'rotatingBackbreaker');
  finish(s);
  const e = s.events.find(e => e.name === 'moveEvent' && e.k === 'impact');
  assert.ok(e && e.o.contact === 'knee' && e.y < a.y - 14);
  assert.ok(!floor.gone && !s.events.some(e => e.name === 'chairSlam'));
  assert.ok(Math.abs(e.x - a.joints.x(J.pelvis)) < 80);
  console.log('ok knee contact resolves above the mat without a false chair hit');
}

function weaponSlam(id, withTable) {
  const corner = id === 'turnbucklePowerbomb';
  const s = scenario({ corner, special: 'weapons' });
  const { a, v, ar, m, events } = s, tables = m.special.war.tables;
  if (withTable) {
    const x = corner ? ar.ropeR - 25 : a.x + (id === 'rotatingBackbreaker' ? -26 : 31);
    tables.push({ id: 1, x, y: ar.matY, side: 'in', by: a, t: 0 });
  }
  const before = v.hp, stunBefore = v.stun;
  start(s, id);
  assert.ok(advance(s, 210, null, () => events.some(e => e.name === 'moveLand')));
  return { damage: before - v.hp, stun: stunBefore - v.stun, broke: events.filter(e => e.name === 'tableBreak').length, tables: m.special.war.tables.length };
}

{
  const plain = weaponSlam('jumpingPiledriver', false), onTable = weaponSlam('jumpingPiledriver', true);
  assert.ok(Math.abs(onTable.damage / plain.damage - 3) < 1e-8);
  assert.equal(onTable.stun, plain.stun);
  assert.equal(onTable.broke, 1);
  assert.equal(onTable.tables, 0);
  for (const id of ['rotatingBackbreaker', 'turnbucklePowerbomb']) {
    const withTable = weaponSlam(id, true);
    assert.equal(withTable.damage, weaponSlam(id, false).damage);
    assert.equal(withTable.tables, 1);
    assert.equal(withTable.broke, 0);
  }
  console.log('ok weapon war triples mat damage on a table and keeps knee and pad contact separate');
}

{
  const c = Career.create(2, { name: 'Evolution test', style: 'all' });
  c.d.known.push('piledriver');
  c.d.moves.front.n = 'piledriver';
  const at = MASTERY.levels[MAX_LV];
  c.d.mastery.piledriver = at - 1;
  c.d.mastery.powerbomb = at - 1;
  const out = c.gainMastery({ piledriver: 1, powerbomb: 1 });
  assert.deepEqual(out.evolved.map(e => e.to), ['jumpingPiledriver', 'turnbucklePowerbomb']);
  assert.equal(c.d.moves.front.n, 'jumpingPiledriver');
  assert.equal(c.d.moves.front.u, 'powerbomb');
  assert.ok(c.d.known.includes('piledriver') && c.d.known.includes('powerbomb'));
  c.equipMove('front', 'd', 'turnbucklePowerbomb');
  assert.equal(c.d.moves.front.d, 'turnbucklePowerbomb');
  c.d.mastery.irishWhip = at;
  c.save();
  const saved = Career.load(2);
  assert.ok(saved.d.known.includes('reverseWhip'));
  assert.equal(saved.d.moves.front.f, 'reverseWhip');
  assert.equal(saved.d.moves.front.u, 'powerbomb');
  console.log('ok fresh mastery and old saves unlock the moves, with corner powerbomb manually equipped');
}

{
  // the town screen points at Tab (2026-12-03): stat points, a new move, a new 시너지, an evolved move; looking clears them
  const c = Career.create(2, { name: 'Tab news test', style: 'all' });
  c.d.points = 0; c.d.tabNew = null;
  assert.deepEqual(c.tabNews(), []);
  c.d.points = 2;
  assert.ok(!c.d.known.includes('piledriver'));
  c.learn('piledriver');
  const sk = Object.keys(SYNERGY).find(k => !c.d.syn.includes(k));
  c.learnSynergy(sk);
  c.d.mastery.powerbomb = MASTERY.levels[MAX_LV] - 1;
  c.gainMastery({ powerbomb: 1 });
  assert.deepEqual(c.tabNews(), ['능력치 포인트 2', '새 기술 1', '새 시너지 1', '기술 진화 1']);
  c.learn('piledriver'); c.learnSynergy(sk);   // the same again counts once
  assert.equal(c.newCount('moves') + c.newCount('syn'), 2);
  c.seenTab(1);   // the career page shows none of them
  assert.equal(c.tabNews().length, 4);
  c.seenTab(2);   // the 기술 page: the new move and the evolution have been seen
  assert.deepEqual(c.tabNews(), ['능력치 포인트 2', '새 시너지 1']);
  c.seenTab(4);
  assert.deepEqual(c.tabNews(), ['능력치 포인트 2']);   // stat points stay until spent
  c.d.points = 0;
  assert.deepEqual(c.tabNews(), []);
  console.log('ok the town screen points at Tab for stat points, new moves, 시너지 and evolutions until the page is seen');
}
