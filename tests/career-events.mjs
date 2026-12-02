import assert from 'node:assert/strict';
import { MatchManager } from '../src/combat/MatchManager.js';
import { CHARACTERS } from '../src/data/characters.js';
import { LOOKS } from '../src/data/looks.js';
import { Career, visibleOffers } from '../src/world/CareerManager.js';
import { eventToday } from '../src/world/liveDecor.js';
import { WorldScene } from '../src/world/WorldScene.js';

function career(day = 10) {
  const c = Career.create(3, { name: '검증', style: 'all', look: LOOKS.rookie });
  c.d.flags.metBoss = 1;
  c.d.day = day;
  return c;
}

function world(c, loc = 'arena') {
  const w = Object.assign(Object.create(WorldScene.prototype), {
    c, loc, player: { x: 600 }, overlays: [], messages: [],
    say(lines) { this.messages.push(lines); },
    toast(msg) { this.messages.push(msg); },
    open(menu) { this.overlays.push(menu); },
    closeTop() { this.overlays.pop(); },
  });
  w.game = { settings: { entrance: 0 }, audio: { sfx() {} }, playMatch(cfg) { w.launched = cfg; } };
  return w;
}

function choose(w, label, desk = 'enter') {
  w.use({ kind: 'obj', o: { act: desk } });
  const menu = w.overlays.at(-1);
  assert.ok(menu, desk + ' opens the match menu');
  const item = menu.items.find(o => o.label.includes(label));
  assert.ok(item, label + ' is available at the arena');
  item.act();
  assert.ok(w.launched, label + ' starts a match');
  return w.launched;
}

function bookedResult(c, kind, match) {
  const r = match.result, h = match.human;
  return c.applyResult(kind, { result: r, human: match.summary()[h.idx], won: r.winner === h, draw: !!r.draw });
}

function takeCase(c, playerWins) {
  const w = world(c);
  const cfg = choose(w, '머니 인 더 뱅크 참가');
  const m = new MatchManager({ ...cfg, seed: 12, skipIntro: true });
  const winner = m.fighters[playerWins ? 0 : 1], { prize } = m.special;
  assert.equal(m.special.type, 'ladder');
  winner.hang = { meter: { n: .25, z: [.2, .4], fumble: 0 } };
  prize.hits = prize.need - 1;
  m.special.casePress(winner);
  assert.equal(m.result.winner, winner);
  assert.equal(m.result.how, 'ladder');
  bookedResult(c, 'event', m);
  assert.equal(c.d.contract, null);
  assert.equal(c.d.mitb.holder, playerWins ? 'player' : winner.charId);
  return winner.charId;
}

function advance(m, until, frames = 360) {
  for (let i = 0; i < frames && !until(); i++) m.update(1 / 60);
  assert.ok(until(), 'match advanced to the required phase');
  assert.equal(m.faults, 0);
}

{
  const c = career(10), { d } = c;
  const before = JSON.stringify(d);
  assert.equal(eventToday(c).offer.event, 'mitb1');
  assert.equal(JSON.stringify(d), before, 'drawing a banner has no career side effects');
  const w = world(c);
  const cfg = choose(w, '머니 인 더 뱅크 참가', 'card');
  assert.equal(cfg.special, 'ladder');
  assert.equal(cfg.arena, c.titleVenue.arena);
  assert.equal(eventToday(c).offer, d.contract);
  d.contract = null;
  d.events.mitb1 = 'done';
  assert.equal(eventToday(c).offer.event, 'rumble1');
  d.day = 14;
  d.moves.front.n = 'ringOut';
  assert.equal(choose(world(c), '만선 럼블 참가').mode, 'rumble');
  d.contract = null;
  d.events.rumble1 = 'done';
  assert.equal(eventToday(c), null);
  d.day = 21;
  assert.equal(eventToday(c).offer.event, 'tag1');
  assert.equal(choose(world(c), '항구 태그 대전 참가').mode, 'tag');
  d.contract = null;
  d.events.tag1 = 'done';
  assert.equal(eventToday(c), null);
  console.log('ok banners, calendar and arena passage use live eligibility for all three events');
}

{
  const c = career(8);
  c.d.flags.champion = true;
  const day = Array.from({ length: 20 }, (_, i) => i + 8).find(day => {
    c.d.day = day;
    return c.makeOffers().some(o => o.special === 'cell');
  });
  assert.ok(day, 'the office has a real cell offer');
  c.d.ow.state = 'FIRST_INVASION_PENDING';
  const cell = c.d.offers.find(o => o.special === 'cell');
  const w = world(c);
  assert.ok(w.scheduleLines().some(line => typeof line === 'string' && line.includes('헬 인 어 셀')));
  const offers = c.featuredMatches();
  assert.ok(offers.includes(cell));
  const cfg = choose(w, '헬 인 어 셀');
  assert.equal(c.d.contract.special, 'cell');
  assert.equal(eventToday(c).title, '헬 인 어 셀');
  assert.equal(choose(world(c), '계약 경기 · 헬 인 어 셀').special, 'cell', 'the signed contract launches too');
  assert.ok(!cfg.events.some(e => e.kind === 'oceanQuake'));
  const m = new MatchManager({ ...cfg, seed: 12, skipIntro: true });
  assert.equal(m.special.type, 'cell');
  assert.equal(m.rules.ringOut, 'none');
  assert.ok(m.rules.pin && m.rules.ko && m.rules.cell);
  m.end({ winner: m.human, how: 'pin', team: m.human.team });
  bookedResult(c, 'official', m);
  assert.equal(c.d.contract, null);
  assert.ok(!c.featuredMatches().some(o => o.special === 'cell'));
  console.log('ok the offered and signed Cell contracts launch the cage rules during the pending story event');
}

{
  const c = career(7);
  const oldDomeBooking = c.accept(c.eventOffers()[0]);
  assert.equal(oldDomeBooking.arena, 'dome');
  c.d.ow.state = 'FIRST_INVASION';
  const w = world(c, 'basement');
  w.use({ kind: 'obj', o: { act: 'undergroundRing' } });
  assert.equal(w.launched.arena, 'basement');
  const m = new MatchManager({ ...w.launched, seed: 20, skipIntro: true });
  m.human.hp = m.human.maxHp;
  m.fighters[1].hp = 1;
  m.timeUp();
  assert.equal(m.result.draw, true);
  bookedResult(c, 'event', m);
  assert.equal(c.d.mitb, null);
  assert.ok(c.eventOffers().some(o => o.mitb), 'an unclaimed case can be fought for again in the event window');
  console.log('ok a relocated MITB contract uses the basement and a timeout does not award the case');
}

for (const champion of [null, 'dohyun']) {
  let c = career(7);
  c.d.champ = champion;
  takeCase(c, true);
  c = Career.load(3);
  const other = c.accept({ opp: 'neon', oppName: CHARACTERS.neon.name, kind: 'normal', mode: 'single', arena: 'hall', day: 9, reward: 50000, fame: 6 });
  const w = world(c);
  assert.ok(w.canCashIn);
  const cfg = choose(w, champion ? '서도현에게 도전' : '공석 벨트 결정전');
  assert.equal(cfg.beltVacant, !champion);
  assert.equal(new Set(cfg.entrants.map(e => e.char)).size, 3);
  let m = new MatchManager({ ...cfg, seed: 39 });
  m.end({ forfeit: true, winner: m.fighters[1], team: 1, how: 'forfeit' });
  assert.ok(m.result.invalidCashIn && c.mitbOpen);
  assert.equal(c.d.contract, other);
  m = new MatchManager({ ...cfg, seed: 39 });
  let approved = 0;
  m.on('cashIn', () => { approved++; });
  assert.ok(m.cashInWarmup && c.mitbOpen);
  advance(m, () => !m.cashInWarmup);
  assert.ok(c.mitbOpen);
  m.entrance.skipAll();
  advance(m, () => m.phase === 'fight');
  assert.equal(approved, 1);
  assert.equal(c.d.mitb, null);
  m.end({ winner: m.human, how: 'pin', team: m.human.team });
  c.applyResult('title', { human: m.summary()[0], won: true, draw: false, result: m.result }, {
    offer: { opp: m.fighters[1].charId, oppName: m.fighters[1].name, kind: 'title', title: 1, cashIn: 'player', reward: 200000, fame: 30 },
  });
  assert.equal(c.champion, 'player');
  assert.equal(c.d.contract, other);
  console.log('ok a saved player case starts and resolves against', champion || 'a vacant title', 'with the old booking intact');
}

{
  const c = career(7), holder = takeCase(c, false);
  c.d.flags.champion = true;
  c.d.flags.lastDefense = 6;
  c.d.ow.state = 'FIRST_INVASION_PENDING';
  c.d.league.find(e => e.id === holder).pts = 999;
  const defense = c.makeOffers().find(o => o.defense);
  assert.ok(defense && defense.opp !== holder);
  c.accept(defense);
  const cfg = choose(world(c, 'dome'), '계약 경기');
  assert.equal(cfg.cashIn.entrant.char, holder);
  assert.equal(cfg.cashIn.guaranteed, true);
  const m = new MatchManager({ ...cfg, seed: 49, skipIntro: true });
  m.stun.breakStun(m.human, m.fighters[1], 0, 0, 1);
  advance(m, () => !!m.cashInShow);
  assert.equal(c.d.mitb.holder, holder, 'the case is held until approval');
  advance(m, () => m.cashIn === holder);
  assert.equal(c.d.mitb, null);
  const winner = m.fighters[2];
  assert.equal(winner.charId, holder);
  assert.equal(new Set(m.fighters.map(f => f.team)).size, 3);
  m.end({ winner, how: 'pin', team: winner.team });
  bookedResult(c, 'title', m);
  assert.equal(c.champion, holder);
  assert.equal(Career.load(3).champion, holder);
  console.log('ok the opponent who won the ladder match cashes in and takes the belt on a real defence');
}

{
  const c = career(7);
  c.d.champ = 'dohyun';
  const holder = takeCase(c, false);
  const ordinary = { opp: 'dohyun', oppName: CHARACTERS.dohyun.name, kind: 'normal', mode: 'single', arena: 'hall', day: 10, fame: 6, reward: 50000 };
  c.accept(ordinary);
  const cfg = choose(world(c), '계약 경기');
  const m = new MatchManager({ ...cfg, seed: 19, skipIntro: true });
  assert.equal(m.cashInTarget.charId, 'dohyun');
  m.stun.breakStun(m.human, m.fighters[1], 0, 0, 1);
  m.update(1 / 60);
  assert.ok(!m.cashInShow);
  m.clock = 30;
  advance(m, () => m.cashIn === holder);
  const winner = m.fighters[2];
  m.end({ winner, how: 'pin', team: winner.team });
  bookedResult(c, 'official', m);
  assert.equal(c.champion, holder);
  console.log('ok a guaranteed case also targets an NPC champion and has a safe fallback if there was no down');
}

{
  const c = career(14);
  c.d.flags.champion = true;
  c.d.events.mitb1 = 'done';
  c.d.mitb = { holder: 'neon', until: 14 };
  c.nextDay(false);
  assert.equal(c.mitbDays, 0);
  assert.equal(c.cashInCandidate(() => assert.fail('a promised cash-in does not roll')), 'neon');
  const same = c.accept({ opp: 'neon', oppName: CHARACTERS.neon.name, kind: 'normal', mode: 'single', arena: 'hall', day: 16, reward: 30000, fame: 6 });
  const cfg = choose(world(c), '계약 경기');
  assert.equal(cfg.cashIn, undefined);
  assert.equal(c.d.contract, same);
  assert.ok(c.mitbOpen);
  console.log('ok an expiring NPC case stays available for the next valid match without cloning a booked opponent');
}

// ---- Claude's review (2026-12-02): the parts below adapt or add to Codex's tests
{
  // the belt has nobody: the holder keeps the case for whoever the harbour championship crowns. The vacant belt is never
  // filled off-screen (the qualifier, 야항's ticket and the final stay on), and the case lapses with the season
  const c = career(7), holder = takeCase(c, false), name = CHARACTERS[holder].name;
  c.d.day = c.d.mitb.until;
  let msgs = c.nextDay(false);
  assert.ok(msgs.some(s => s.includes(name) && s.includes('새 챔피언')), 'the holder says they wait for a champion');
  assert.equal(c.champion, null, 'the vacant belt is not filled off-screen');
  assert.ok(c.mitbOpen && c.d.mitb.awaitingDefense);
  c.d.flags.ticket = 'league';
  assert.ok(c.makeOffers().some(o => o.final), 'the championship final is still offered');
  // the player wins the championship: the next morning the holder announces the cash-in for the next official match
  c.d.flags.champion = true;
  msgs = c.nextDay(false);
  assert.ok(msgs.some(s => s.includes(name) && s.includes('예고')), 'announced once the player holds the belt');
  assert.equal(c.cashInCandidate(() => assert.fail('a promised cash-in does not roll')), holder);
  assert.ok(!c.nextDay(false).some(s => s.includes('예고')), 'announced only once');
  // nobody crowned by the season's last day: the case is gone
  const c2 = career(7), h2 = takeCase(c2, false);
  c2.d.day = c2.d.mitb.until; c2.nextDay(false);
  c2.d.day = 28; msgs = c2.nextDay(false);
  assert.equal(c2.d.mitb, null);
  assert.ok(msgs.some(s => s.includes(CHARACTERS[h2].name) && s.includes('시즌')));
  console.log('ok with the belt vacant the holder waits for the championship to crown somebody; the case lapses with the season');
}

{
  // an NPC champion: the case is used off-screen at the deadline, in proper Korean either way
  for (const seed of [0, 1, 2, 3]) {
    const c = career(7);
    c.d.champ = 'dohyun'; c.d.season = 1 + seed;
    const holder = takeCase(c, false);
    c.d.day = c.d.mitb.until;
    const msgs = c.nextDay(false), line = msgs.find(s => s.includes(CHARACTERS[holder].name) && s.includes('가방을'));
    assert.equal(c.d.mitb, null);
    assert.ok(line && (c.champion === holder ? line.includes('서도현을 꺾었다') : line.includes('서도현이 벨트를 지켰다')), line);
  }
  console.log('ok against an NPC champion the case is cashed in off-screen at the deadline');
}

{
  // time running out with the case still hanging pays nothing and can be climbed for again; walking out ends the chance
  const c = career(8);
  let m = new MatchManager({ ...choose(world(c), '머니 인 더 뱅크 참가'), seed: 5, skipIntro: true });
  m.timeUp();
  const before = c.d.money, sum = bookedResult(c, 'event', m);
  assert.equal(sum.money, 0); assert.equal(sum.fame, 0); assert.equal(c.d.money, before);
  assert.ok(sum.lines.some(l => l.includes('다시 도전')));
  assert.ok(c.eventOffers().some(o => o.mitb), 'offered again');
  m = new MatchManager({ ...choose(world(c), '머니 인 더 뱅크 참가'), seed: 6, skipIntro: true });
  m.end({ forfeit: true, winner: m.fighters[1], loser: m.human, team: m.fighters[1].team, how: 'forfeit' });
  bookedResult(c, 'event', m);
  assert.equal(c.d.events.mitb1, 'done');
  assert.equal(c.d.mitb, null);
  assert.ok(!c.eventOffers().some(o => o.mitb), 'no second try after walking out');
  console.log('ok a ladder that runs out of time pays nothing and can be retried; walking out ends the chance');
}

{
  // the office's four: a drawn Hell in a Cell replaces the last ordinary match, never an event, the rival or BLACK ROPE
  const o = kind => ({ kind, opp: kind }), cell = { kind: 'stip', special: 'cell', opp: 'cell' };
  assert.deepEqual(visibleOffers([o('event'), o('event'), o('brmatch'), o('rival'), o('normal'), o('challenge'), cell]).map(x => x.kind), ['event', 'event', 'brmatch', 'rival']);
  assert.deepEqual(visibleOffers([o('title'), o('event'), o('normal'), o('challenge'), cell]).map(x => x.kind), ['title', 'event', 'normal', 'stip']);
  assert.deepEqual(visibleOffers([o('normal'), o('challenge'), cell]).map(x => x.kind), ['normal', 'challenge', 'stip']);
  console.log('ok a drawn Hell in a Cell takes the place of an ordinary match only');
}

{
  // the dome gate asks before the case is used or the ladder signed for; a booked title match still starts at once
  const c = career(7);
  takeCase(c, true);
  let w = world(c, 'dome');
  w.use({ kind: 'obj', o: { act: 'domeGate' } });
  assert.ok(!w.launched, 'walking up to the gate starts nothing');
  const q = w.overlays.at(-1);
  assert.ok(q && q.text.includes('가방'), 'a question about the case');
  q.yes();
  assert.ok(w.launched && w.launched.playerCashIn, 'yes: the cash-in');
  // the ladder sign-up at the gate
  const c2 = career(8);
  w = world(c2, 'dome');
  w.use({ kind: 'obj', o: { act: 'domeGate' } });
  assert.ok(!w.launched && !c2.d.contract && w.overlays.at(-1).text.includes('머니 인 더 뱅크'));
  // the underground ring while the dome is down: a revenge invitation comes before the case
  c.d.ow.state = 'FIRST_INVASION';
  assert.equal(c.titleVenue.loc, 'basement');
  c.d.revenge = { invited: true, opp: 'taesan', oppName: CHARACTERS.taesan.name };
  w = world(c, 'basement');
  w.use({ kind: 'obj', o: { act: 'undergroundRing' } });
  assert.ok(!w.overlays.length && w.messages.flat().some(s => s && s.prompt === '지하 리벤지 매치'), 'the revenge talk');
  console.log('ok the gate asks before the case or the ladder; the revenge invitation comes first in the underground ring');
}

{
  // the rumble's entry rule is checked before signing: no throw in a grab slot, nothing booked and nothing started
  const c = career(12), w = world(c);
  w.use({ kind: 'obj', o: { act: 'enter' } });
  const item = w.overlays.at(-1).items.find(o => o.label.includes('만선 럼블'));
  assert.ok(item);
  assert.ok(!c.rumbleReady());
  item.act();
  assert.equal(c.d.contract, null);
  assert.ok(!w.launched);
  // the schedule board keeps the season's calendar, the finished ones marked
  c.d.events.mitb1 = 'done';
  const cal = w.scheduleLines().find(l => typeof l === 'string' && l.startsWith('시즌 일정'));
  assert.ok(cal && cal.includes('머니 인 더 뱅크 6~10일 (끝)') && cal.includes('만선 럼블 10~14일') && cal.includes('항구 태그 대전 18~21일'), cal);
  console.log('ok the rumble is not signed without a throw; the schedule board shows the season');
}

{
  // the case holder never comes in during a move or a hold (the show freezes the ring)
  const c = career(7);
  c.d.champ = 'dohyun';
  const holder = takeCase(c, false);
  c.accept({ opp: 'dohyun', oppName: CHARACTERS.dohyun.name, kind: 'normal', mode: 'single', arena: 'hall', day: 10, fame: 6, reward: 50000 });
  const m = new MatchManager({ ...choose(world(c), '계약 경기'), seed: 19, skipIntro: true });
  m.clock = 30;
  m.links.push({ kind: 'hold', fake: true });
  m.joinCashIn();
  assert.ok(!m.cashInShow, 'waits while a link is on');
  m.links.pop();
  m.joinCashIn();
  assert.ok(m.cashInShow && m.cashInShow.f.charId === holder);
  console.log('ok the case holder waits for the ring to be free of moves and holds');
}

console.log('ALL OK');
