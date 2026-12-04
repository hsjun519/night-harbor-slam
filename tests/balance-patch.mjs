import assert from 'node:assert/strict';
import { MatchManager } from '../src/combat/MatchManager.js';
import { attackMomentum, ringOutSlot, standUp, tryBurst } from '../src/combat/CharacterController.js';
import { MOVES } from '../src/data/moves.js';
import { ATTACKS, BALANCE as B } from '../src/data/balance.js';
import { LOOKS } from '../src/data/looks.js';
import { Career, STAT_GROWTH, TOUGH } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { TRAINING_GAMES } from '../src/world/Training.js';
import { makeQuest } from '../src/world/quests.js';
import { discountPrice, discountStock, discountVisitor, marketMorning, visitor } from '../src/world/market.js';
import { MerchantMenu, ShopMenu } from '../src/world/menus.js';

const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };
const close = (a, b) => assert(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
function pair(mode = 'single', a = 'rookie', b = 'dohyun') {
  const m = new MatchManager({ mode, seed: 33, skipIntro: true, entrants: [{ char: a, ctrl: 'human' }, { char: b, ctrl: 'dummy' }] });
  const [h, v] = m.fighters;
  v.ai.behavior = 'idle';
  return { m, h, v };
}
const fresh = () => Career.create(3, { name: '검증', style: 'all', look: LOOKS.rookie });
const fakeResult = (won, extra = {}) => ({ won, draw: false, result: { how: 'ko', ...extra }, human: {} });
const world = c => Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 } } });

// Codex 2026-11-29 (merged 2026-11-30): critical stun, recovery, finishers, rumble, saves, rivals, quests, market, Fog King,
// run-ins and cash-ins. Run: node tests/balance-patch.mjs
// Measure the same strike in fresh fights, so only the critical component changes.
function strike(id, { crit = 0, boost = 1, outDive = false, down = false } = {}) {
  const { m, h, v } = pair(), d = ATTACKS[id];
  h.stats.crit = crit;
  if (down) { v.set('DOWN', { force: true }); v.downTime = 4; }
  h.atk = { def: d, boost, outDive };
  m.combat.resolve(h, v, d, v.x, v.y - 40);
  return { hp: v.maxHp - v.hp, stun: v.maxStun - v.stun, maxStun: v.maxStun };
}
{
  const normal = strike('jab'), crit = strike('jab', { crit: 1 });
  close(crit.hp, 2 * normal.hp);
  close(crit.stun - normal.stun, .7 * (1.4 * normal.stun + .1 * crit.maxStun));
  close(B.critBase, .05);
  const { h } = pair();
  h.vx = B.walk;
  close(attackMomentum(h), 1);
  h.vx = B.dash; h.dash = true;
  close(attackMomentum(h), B.moveDashHit);
  h.vx = B.run * B.ropeBoost; h.boost = 1;
  close(attackMomentum(h), B.moveRopeHit);
  assert(B.walk < B.run && B.run < h.vx && B.moveDashHit < B.moveRopeHit);   // off the ropes a little faster than a run (x1.1), and the hardest hit
  const stand = strike('diveElbow'), out = strike('diveElbow', { outDive: true });
  const down = strike('diveElbow', { down: true }), outDown = strike('diveElbow', { down: true, outDive: true });
  close(stand.hp, strike('dropkick').hp * .8);
  close(out.hp, stand.hp * 1.5); close(down.hp, stand.hp * 1.25);
  close(outDown.hp, stand.hp * B.diveHpCap);
  assert(stand.stun > stand.hp * 3);
}

// Pure HP damage and stun-only damage each restart the same lockout, on both sides.
{
  const { m, h, v } = pair();
  v.stun = h.stun = 20;
  m.combat.damage(h, 1, 0, v);
  m.combat.damage(v, 0, 3, h);
  step(m, 60);
  m.combat.damage(h, 1, 0, v);
  m.combat.damage(v, 1, 0, h);
  step(m, 119);
  close(h.stun, 20); close(v.stun, 17);
  step(m, 2);
  const before = [h.stun, v.stun];
  step(m, 60);
  close(h.stun - before[0], 5.95 * h.stats.down);
  close(v.stun - before[1], 5.95 * v.stats.down);
}

// Once the get-up animation has finished, the down-protection is 70% of the previous .95s.
{
  const { m, v } = pair();
  v.set('DOWN', { force: true });
  standUp(v);
  for (let i = 0; i < 60 && v.st === 'GET_UP'; i++) step(m);
  assert.equal(v.st, 'IDLE');
  close(v.protect, .665);
  close(v.inv, .665);
}

for (const fromHold of [false, true]) {
  const { m, h, v } = pair();
  h.x = m.arena.mid - 24; v.x = h.x + 27;
  h.fin = 100; v.stun = 0; v.downs = 3; v.downTime = 4; v.downClock = 1.2; v.strongDown = true;
  v.set('DOWN', { force: true });
  const press = key => { h.intent[key] = true; step(m); h.intent[key] = false; };
  let remaining, heldAt;
  m.on('moveStart', ({ fin }) => { if (fin) remaining = v.downTime - v.downClock - (m.time - (heldAt ?? m.time)); });
  if (fromHold) {
    press('grab');
    step(m, 30);
    assert.equal(h.link?.phase, 'hold');
    heldAt = h.link.heldAt;
  }
  press('fin');
  for (let i = 0; i < 240 && (h.link || remaining == null || v.rag || h.st !== 'IDLE'); i++) step(m);
  assert(remaining > 2, 'a finisher connected while the opponent was stunned');
  assert.equal(v.downs, 3);
  assert.equal(v.st, 'DOWN');
  assert(v.strongDown);
  close(v.downTime, remaining);
  assert.equal(v.grabbable, true);
  h.x = v.x - 26;
  press('grab');
  assert.equal(h.link?.v, v, 'a follow-up grapple really connects');
}

{
  const { m, h, v } = pair();
  h.fin = 80;
  m.stun.breakStun(h, v, 0, -80, 1);
  const n = h.downs, time = h.downTime;
  assert(h.strongDown);
  assert(!tryBurst(h));
  m.stun.breakStun(h, v, 0, -80, 1);
  assert.equal(h.downs, n); close(h.downTime, time);
  h.dropRag(); h.downClock = 0;
  step(m, 220);
  assert(!h.strongDown && h.st === 'IDLE');
}

for (const cancel of [false, true]) {
  const { m, h, v } = pair();
  h.x = m.arena.mid; v.x = h.x + 24;
  h.fin = 100; v.set('DOWN', { force: true }); v.downTime = .3; v.grabImm = 60;
  h.intent.fin = true; step(m); h.intent.fin = false;
  assert.equal(h.finPhase?.stage, 'wait');
  close(h.fin, 100);
  if (cancel) {
    h.intent.mx = -1; step(m); h.intent.mx = 0;
    assert(!h.finPhase); close(h.fin, 100);
    continue;
  }
  let hit = false;
  m.on('finisherHit', e => { if (e.f === h) { assert.equal(e.v, v); assert(v.inv <= 0); hit = true; } });
  for (let n = 0; n < 240 && !hit; n++) {
    if (v.inv > 0) assert.equal(h.finPhase?.stage, 'wait');
    step(m);
  }
  assert(hit);
  close(h.fin, 0);
}

// The bonus can be used by lightweight participants in the Rumble without changing singles.
{
  for (const mode of ['rumble', 'single']) {
    const { m, h, v } = pair(mode, 'haneul', 'godong');
    h.x = m.arena.ropeL + 45;
    assert.equal(m.grapple.check(h, v, MOVES.ringOut).ok, mode === 'rumble');
    if (mode === 'rumble') assert.equal(h.moves.front.f, 'ringOut', 'quick match throw works with directional grab');
  }
  const crew = ['rookie', 'dohyun', 'haneul', 'taesan', 'baekpa', 'godong'];
  const m = new MatchManager({ mode: 'rumble', seed: 45, skipIntro: true, entrants: crew.map(char => ({ char, ctrl: 'ai' })) });
  assert(m.fighters.every(f => ringOutSlot(f.moves.front)));
  while (m.queue.length) m.rumbleEntry();   // the ones still waiting get theirs as they come in (MatchManager giveThrow)
  assert(m.fighters.every(f => ringOutSlot(f.moves.front)));
}

// The saved level is migrated once. A locked extra slot does not qualify a career entrant.
{
  const c = Career.create(3, { name: 'QA', style: 'all' });
  const d = c.d, base = c.stats;
  delete d.lv.tough; d.lv.down = 4.75; d.lv.kbr = 7.5; d.points = 3;
  c.save(true);
  for (const restored of [Career.load(3), Career.loadCheckpoint(3)]) {
    assert.equal(restored.d.lv.tough, 7.5);
    assert.equal(restored.d.points, 7);
    assert(!('down' in restored.d.lv) && !('kbr' in restored.d.lv));
    close(restored.stats.down, base.down * (1 + 7.5 * TOUGH.down));   // 맷집 as it shipped on 2026-11-29 (+1.8% / +2% a level)
    close(restored.stats.kbr, base.kbr * (1 + 7.5 * TOUGH.kbr));
    restored.migrate();
    assert.equal(restored.d.points, 7);
  }
  assert.equal(STAT_GROWTH.tough[1], '맷집');
  assert(TRAINING_GAMES.breath.stats.includes('tough') && TRAINING_GAMES.bridge.stats.includes('tough'));
  assert(!c.rumbleReady(), 'a rear slot does not qualify');
  d.moves.front.q = 'ringOut';
  assert(!c.rumbleReady(), 'a locked slot does not qualify');
  d.level = 4;
  assert(c.rumbleReady(), 'an open extra slot qualifies');
  d.moves.front.q = null; d.moves.front.n = 'ringOut';
  assert(c.rumbleReady(), 'a base slot qualifies');
}

{
  const c = fresh(), d = c.d, base = c.stats, { m, h, v } = pair();
  const allowed = () => { Object.assign(h.stats, c.stats); return m.grapple.check(h, v, MOVES.powerbomb).ok; };
  v.stats.weight = base.lift * 1.10 * 100 / MOVES.powerbomb.lift;
  assert(!allowed());
  d.lv.rec = 1; assert(!allowed());
  d.lv.rec = 20; assert(allowed());
  d.lv.rec = 0;
  const cash = d.money;
  for (let n = 0; n < 3; n++) assert(c.buyWeightFood(6, 1000));
  assert(!c.buyWeightFood(6, 1000));
  assert.equal(d.money, cash - 3000);
  assert(allowed(), 'added weight can enable a nearby lift');
  v.stats.weight *= 1.6;
  d.lv.rec = 20;
  assert(!allowed());
  d.injury = NaN;
  const result = c.applyResult('free', { ...fakeResult(false), human: { dmgTaken: undefined, finishersTaken: 'NON' } });
  close(result.injury, 0);
  c.save();
  const saved = Career.load(3);
  assert.equal(saved.d.lv.rec, 20); assert.equal(saved.stats.weight, base.weight + 18);
  close(saved.d.injury, 0);
}

{
  const c = fresh(), d = c.d, w = world(c);
  d.day = 7; d.fame = 90; d.flags.rankPts = d.league.find(e => e.id === 'dohyun').pts;
  const first = c.rivalCall(), listed = c.makeOffers().find(o => o.kind === 'rival');
  assert.equal(listed.reward, first.reward);
  assert.equal(c.declineRival(), 35); assert.equal(c.declineRival(), 0);
  assert(!c.rivalCall());
  d.day += 5;
  const bout = c.accept(c.rivalCall());
  assert.equal(bout.crew.length, 0);
  assert(!c.rivalCall());
  const cfg = w.matchConfig('official', bout), m = new MatchManager({ ...cfg, skipIntro: true, seed: 29 });
  const [h, v] = m.fighters;
  for (let n = 0; n < 600 && h.dmgTaken === 0; n++) step(m);
  assert(v.isFoe(h) && v.ai && h.dmgTaken > 0, 'the rival attacks after the bell');
  h.dropRag(); v.dropRag(); v.set('IDLE', { force: true });
  assert(m.grapple.beginHold(v, h, 'front'));
  m.combat.damage(h, h.hp, 0, v);
  assert(h.link && m.phase === 'fight');
  m.grapple.breakLink(v.link, 'escape');
  for (let n = 0; n < 30 && !m.result; n++) step(m);
  assert.equal(m.result?.winner, v);
  assert.equal(m.result.how, 'ko');
  c.applyResult('official', fakeResult(true), { offer: bout });
  // 2026-12-03: always one on one; the next chapter is the open sparring in 백 관장's gym (pins only)
  const next = c.rivalTerms();
  assert.equal(next.crew.length, 0);
  assert.equal(next.rival, 2); assert.equal(next.arena, 'gym'); assert.equal(next.mode, 'pin');
  assert(next.reward > bout.reward && next.fame > bout.fame);
  const second = w.matchConfig('official', next);
  assert.equal(second.entrants.length, 2); assert.equal(second.refLook, 'trainer'); assert.equal(second.music, 'rival');
}

{
  const c = fresh(), d = c.d;
  d.fame = 60; d.aff = { dohyun: 60 };
  makeQuest(d, 'dohyun', ['bodySlam']);
  d.day = d.quest.until;
  d.ow.state = 'ESCAPE_SEQUENCE';
  c.sleep();
  assert(!d.quest.done && d.fame === 60);
  d.ow.state = 'LOCKED';
  c.sleep(); c.sleep();
  assert.equal(d.quest.done, 'expired');
  assert.equal(d.fame, 50);
  assert.equal(d.aff.dohyun, 45);
}

{
  const c = fresh(), d = c.d, w = world(c);
  let first = null, visits = 0;
  for (let day = 3; day <= 28; day++) {
    d.day = day;
    marketMorning(d);
    const deal = discountVisitor(d);
    if (!deal) continue;
    assert(!visitor(d), 'only one seller visits the lobby');
    const menu = deal.shop === 'shop' ? new ShopMenu(w, deal) : new MerchantMenu(w, deal);
    const products = () => deal.shop === 'shop' ? menu.list() : menu.stock();
    const shown = products();
    assert([2, 3].includes(shown.length));
    assert.deepEqual(products(), shown);
    assert.deepEqual(discountStock(deal, shown.slice().reverse()), shown);
    assert(menu.price(shown[0]) > 0);
    const signature = shown.map(it => it.id).join(',');
    first ??= signature;
    if (signature !== first) visits++;
  }
  assert(visits > 0);
  assert.equal(discountPrice(10000), 7500);
}

{
  const c = fresh(), d = c.d, w = world(c);
  d.flags.champion = true;
  c.awardMitb('neon');
  assert.equal(c.cashInCandidate(() => .049), 'neon');
  assert.equal(c.cashInCandidate(() => .05), null);
  c.awardMitb('neon', true);
  assert.equal(c.cashInCandidate(() => { assert.fail('a guaranteed case must not roll'); }), 'neon');
  const o = c.accept({ opp: 'dohyun', oppName: '서도현', reward: 100000, fame: 12, kind: 'normal' });
  const cfg = w.matchConfig('official', o);
  assert(w.canScheduleCashIn('official', o, cfg));
  assert(!w.canScheduleCashIn('official', o, { ...cfg, events: [{ kind: 'oceanQuake' }] }));
  const m = new MatchManager({ ...cfg, skipIntro: true, seed: 41, cashIn: { entrant: { char: 'neon', ctrl: 'ai' }, claim: () => c.consumeMitb('neon') } });
  const [h, v] = m.fighters;
  step(m, 30);
  assert.equal(m.fighters.length, 2); assert(c.mitbOpen);
  v.hp = v.maxHp * .44;
  m.stun.breakStun(h, v, 0, 0, 1);
  for (let n = 0; n < 20 && !m.cashInShow; n++) step(m);
  assert(m.cashInShow && c.mitbOpen, 'the reservation survives until referee approval');
  assert.equal(m.alive().length, 2);
  for (let n = 0; n < 140 && !m.cashIn; n++) step(m);
  assert.equal(m.fighters.length, 3);
  assert.equal(new Set(m.fighters.map(f => f.team)).size, 3);
  close(v.hp, v.maxHp * .44);
  assert(!c.mitbOpen && !c.consumeMitb('neon'));
  m.combat.damage(m.fighters[2], 999, 0, v);
  m.combat.damage(h, 999, 0, v);
  assert.equal(m.result.winner, v);
  c.applyResult('official', { ...fakeResult(false), result: m.result }, { offer: o });
  assert.equal(c.champion, 'dohyun');
  assert.equal(d.contract, null);
  assert.equal(d.record.official, 1);
}

{
  const c = fresh(), d = c.d;
  const before = c.fogMods({ difficulty: 'hard' });
  for (let n = 0; n < 6; n++) c.applyResult('yahangKing', fakeResult(true), { offer: { opp: 'fogking', oppName: '안개왕', reward: 0, fame: 0 } });
  const stronger = c.fogMods({ difficulty: 'hard' });
  assert.equal(d.flags.fogDefeats, 4);
  assert(stronger.stats.hp > before.stats.hp && stronger.synergies.length > before.synergies.length);
  assert.equal(stronger.moves.front.r, 'f5'); assert.equal(stronger.difficulty, 'expert');
  d.flags.champion = true;
  c.applyResult('title', fakeResult(false), { offer: { opp: 'fogking', oppName: '안개왕', title: 1, reward: 0, fame: 0 } });
  assert.equal(Career.load(3).champion, 'fogking');
}

{
  const c = fresh(), d = c.d, w = world(c);
  d.champ = 'dohyun'; c.awardMitb('player');
  const offer = { opp: 'dohyun', oppName: '서도현', cashIn: 'player', arena: 'pier', mode: 'single', title: 1, kind: 'title', reward: 200000, fame: 30 };
  const cfg = w.matchConfig('title', offer);
  const m = new MatchManager({ ...cfg, seed: 67 });
  const [player, original, other] = m.fighters;
  assert(m.cashInWarmup && player.hidden && !original.isFoe(player) && original.isFoe(other));
  const before = original.hp + other.hp;
  for (let n = 0; n < 410 && m.cashInWarmup; n++) step(m);
  assert(!m.cashInWarmup && c.mitbOpen);
  assert(original.hp + other.hp < before, 'the existing match really runs before the cash-in');
  const incumbentHp = original.hp, challengerHp = other.hp;
  m.entrance.skipAll();
  for (let n = 0; n < 180 && m.phase !== 'fight'; n++) step(m);
  assert.equal(m.phase, 'fight'); assert(!c.mitbOpen);
  assert.equal(incumbentHp, original.hp); assert.equal(challengerHp, other.hp);
  assert(player.isFoe(original) && player.isFoe(other) && original.isFoe(other));
  m.combat.damage(player, 999, 0, other); m.combat.damage(original, 999, 0, other);
  c.applyResult('title', fakeResult(false, { winner: m.result.winner }), { offer });
  assert.equal(c.champion, other.charId);
}

{
  const c = fresh(), d = c.d;
  d.flags.metBoss = true; d.fame = 250; d.flags.rankPts = 999;
  const o = { opp: 'neon', oppName: '네온 제이', kind: 'normal', reward: 10000, fame: 0 };
  const fight = (won, offer = o, kind = 'official') => {
    const contract = c.accept(offer);
    return c.applyResult(kind, fakeResult(won), { offer: contract });
  };
  for (let i = 0; i < 4; i++) fight(true);
  c.applyResult('practice', fakeResult(true), { offer: o });
  assert(!c.fogOffer(), 'practice is not a ranking defense');
  fight(true);
  const rank = c.fogOffer();
  assert.equal(rank.challenge, 'rank'); assert(!rank.title);
  c.applyResult('official', fakeResult(false), { offer: c.answerFog(rank, true) });
  assert(d.flags.fogForcedAt == null, 'rank one without a belt cannot be forced to defend it');
  assert(!c.fogOffer(), 'a resolved streak is not offered again on the next day');
  d.flags.fogRankOffered = false;
  assert.equal(c.answerFog(c.fogOffer(), false), 100);
  d.flags.champion = true;
  d.flags.fogRankOffered = false;
  for (let i = 0; i < 10; i++) fight(true);
  assert.equal(c.fogOffer().challenge, 'title', 'ten belt defenses take priority over five top ranks');
  assert.equal(c.answerFog(c.fogOffer(), false), 150);
  assert(!c.fogOffer());
  d.flags.fogTitleHold = 0; d.flags.fogRankOffered = false;
  const rankWhileChampion = c.fogOffer();
  assert.equal(rankWhileChampion.challenge, 'rank');
  c.applyResult('official', fakeResult(false), { offer: c.answerFog(rankWhileChampion, true) });
  assert(!c.fogOffer());
  c.sleep();
  assert.equal(c.fogOffer(true).challenge, 'forced');
  assert(c.fogOffer(true).title);
  fight(false, { ...c.fogOffer(true) }, 'title');
  assert.equal(c.champion, 'fogking');
  assert.equal(d.flags.retakeWins, 0);
  fight(true); fight(false); fight(true); fight(true);
  assert.equal(d.flags.retakeWins, 2);
  fight(true);
  assert(c.makeOffers().some(o => o.mitb && o.retake));
}

{
  const c = fresh(), d = c.d, w = world(c);
  const o = { opp: 'dohyun', oppName: '서도현', title: 1, kind: 'title', arena: 'pier', mode: 'single', reward: 120000, fame: 20 };
  d.aff = { neon: 60 };
  d.runInLosses = { neon: 0 };
  assert.equal(c.revengeRunIn([], () => 0), 'neon');
  assert.equal(c.revengeRunIn(['neon'], () => 0), null);
  d.aff.neon = 61; assert.equal(c.revengeRunIn([], () => 0), null);
  d.aff.neon = 60; d.flags.champion = true;
  const booked = c.accept(o), cfg = w.matchConfig('title', booked);
  const m = new MatchManager({ ...cfg, skipIntro: true, seed: 52, events: [{ kind: 'revengeFinisher', who: 'neon', claim: () => c.markRevengeRunIn('neon') }] });
  const h = m.human;
  h.hp = 1;
  step(m, 600);
  assert(m.runIn?.hit);
  assert.equal(m.result?.winner.charId, 'neon');
  assert.equal(m.result?.revengeRunIn, 'neon');
  const result = c.applyResult('title', fakeResult(false, m.result), { offer: booked });
  assert(result.lines.some(line => line.includes('난입')));
  assert.equal(c.champion, 'neon');
  assert(!d.runInLosses.neon);
}

console.log('ALL OK: critical, recovery, finishers, Rumble, saves, rivals, quests, market, Fog King, run-ins, and cash-ins');
