// 선항 레슬링 — THE THREE WAVES: the state machine on the career (the clock after the belt, the beats in their order and
// only once, the floors of the LEVIATHAN, the ticket, old saves), the matches it adds (cut short, the special 1 vs 3,
// the downs match, the exhibition, the iron man) and the cutscene engine the story runs on. Run: node tests/ocean.mjs
import { Career } from '../src/world/CareerManager.js';
import { Save } from '../src/core/SaveManager.js';
import { OCEAN, oceanDue, oceanTick, oceanStep, oceanSpecial, oceanWin, oceanBeltLost, oceanMigrate, floorOpen, floorDone, maxFloor, nextNeed, hasTicket, giveTicket, ticketPrice, canBoard, chainOf, chainWin, chainReset, shipDocked, shipGone, bossMissing, waveOf } from '../src/world/ocean.js';
import { SHIP_MATCH, FLOORS, matchStep, shipPeople } from '../src/world/leviathan.js';
import { LOCATIONS } from '../src/world/locations.js';
import { peopleAt } from '../src/world/npcs.js';
import { CHARACTERS } from '../src/data/characters.js';
import { FINISHERS } from '../src/data/moves.js';
import { MatchManager } from '../src/combat/MatchManager.js';
import { ARENAS } from '../src/combat/arena.js';
import { Cutscene } from '../src/world/Cutscene.js';
import { Actor } from '../src/world/Actor.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const look = { build: 'athletic', skin: 'tan', head: { face: 'square', hair: 'side', hairCol: '#222' }, top: { kind: 'none' }, bottom: { kind: 'tights', c1: '#157f8c', c2: '#ffd65a' }, boots: { c1: '#222' } };
const fresh = () => { for (const k of ['save3', 'save3.chk']) Save.del(k); return Career.create(3, { name: '파도', style: 'all', look }); };
const res = (won, o = {}) => ({ human: { dmgTaken: 10, finishersTaken: 0, ko: false, ringOuts: 0, moves: 3, counters: 0, uses: {} }, won, draw: !!o.draw, result: Object.assign({ how: 'pin', winner: null }, o) });

// ---- before they come: the belt, the clock, the omens
{
  const c = fresh(), d = c.d;
  check(d.ow.state === 'LOCKED' && !oceanDue(d, 'street') && !oceanDue(d, 'lobby'), 'no belt: no 선항 레슬링');
  d.day = 10; d.contract = { opp: 'fogking', oppName: '안개왕', kind: 'title', title: 1, final: 1, reward: 300000, fame: 40, day: 12 };
  c.applyResult('title', res(true), {});
  check(d.flags.champion && d.ow.state === 'CHAMPION_CELEBRATION' && d.ow.firstDay === 10 + OCEAN.first, 'the first belt: CHAMPION_CELEBRATION, the first wave set for three days later', JSON.stringify(d.ow));
  d.day = 11; check(!oceanDue(d, 'street') && d.ow.state === 'CHAMPION_CELEBRATION', 'day 1: fans and royalties, nothing from the sea');
  d.day = 12; check(!oceanDue(d, 'lobby') && d.ow.state === 'INVASION_WARNING', 'day 2: the warning (in the lobby nothing plays)');
  check(oceanDue(d, 'street') === 'warning', 'day 2 on the street: the horn and the shape on the sea');
  check(oceanStep(d, 'heard') && !oceanDue(d, 'street'), 'heard once, not again');
  d.day = 13; oceanTick(d); check(d.ow.state === 'FIRST_INVASION_PENDING' && !oceanDue(d, 'lobby') && !oceanDue(d, 'street'), 'day 3: pending, waiting for the next official match (not a door)');
  // the belt lost before they come: they do not come; won back, the clock starts again
  oceanBeltLost(d); check(d.ow.state === 'LOCKED', 'the belt lost before the first wave: they never come for a former champion');
  d.day = 20; c.owBegin(); check(d.ow.state === 'CHAMPION_CELEBRATION' && d.ow.firstDay === 23, 'a new belt: three new days');
  d.day = 23; oceanTick(d); oceanTick(d);
  // the official match cut short: nothing on the record, the contract void
  const r0 = Object.assign({}, d.record); d.contract = { opp: 'taesan', oppName: '강태산', kind: 'official', reward: 30000, fame: 3, day: 23 };
  const out = c.applyResult('official', res(false, { draw: true, how: 'interrupted', interrupted: true }), {});
  check(d.record.w === r0.w && d.record.l === r0.l && d.record.d === r0.d && !d.contract && d.history[d.history.length - 1].nc === 1 && out.lines.some(l => l.includes('중단')), 'the match cut short: not a loss, not a draw, the contract void, noted as cut short');
  // the special match: lost, the injury goes to 90 (never down); the wave starts either way
  d.injury = 30; d.contract = null;
  c.applyResult('oceanSpecial', res(false), { offer: { kind: 'oceanSpecial', opp: 'owchief', oppName: '선항 레슬링', reward: OCEAN.special.money, fame: OCEAN.special.fame } });
  check(d.injury === 90, 'lost to the three: injury max(current, 90) = 90', d.injury);
  d.injury = 95; c.applyResult('oceanSpecial', res(false), { offer: { kind: 'oceanSpecial', reward: 0, fame: 0 } }); check(d.injury >= 95, 'an injury already past 90 stays where it was', d.injury);
  check(oceanSpecial(d, false) && d.ow.state === 'FIRST_INVASION' && shipDocked(d) && waveOf(d) === 1, 'win or lose, the first wave: the LEVIATHAN at the pier');
  check(!oceanSpecial(d, true) && d.ow.w1.won === false, 'and it happens only once');
}
// ---- the first wave: the ticket, the floors, 해무, the retreat
{
  const c = fresh(), d = c.d; d.flags.champion = true; d.day = 5; c.owBegin(); d.day = 8; oceanTick(d); oceanTick(d); oceanSpecial(d, true);
  check(ticketPrice(d) === OCEAN.tickets[1] && !hasTicket(d) && !canBoard(d), `a ticket costs ₩${OCEAN.tickets[1]}; no ticket, no boarding`);
  giveTicket(d); check(hasTicket(d) && canBoard(d), 'one ticket for the whole wave');
  check(maxFloor(d) === 3 && floorOpen(d, 1) && !floorOpen(d, 2) && !floorOpen(d, 4), 'wave 1: floors 1-3, the 2nd opens after the 1st');
  check(nextNeed(d).key === 'f1', 'the goal: the 1st floor\'s match first');
  oceanWin(d, 'f1'); check(floorOpen(d, 2) && !floorOpen(d, 3) && nextNeed(d).key === 'f2', 'the 1st done: the stairs to the 2nd');
  oceanWin(d, 'f2'); oceanWin(d, 'f1');
  check(floorOpen(d, 3) && !floorOpen(d, 4) && d.ow.state === 'FIRST_INVASION', 'up to the 3rd, never the 4th in this wave');
  check(oceanWin(d, 'haemu') === 'FIRST_FLOORS_CLEARED' && !oceanDue(d, 'lobby'), '해무 beaten: the first floors cleared (walk off the ship)');
  check(oceanDue(d, 'street') === 'departure1', 'stepping onto the pier: the ship casts off');
  check(oceanStep(d, 'departure1') && d.ow.state === 'FIRST_RETREAT' && !shipDocked(d) && d.ow.retreat1 === d.day, 'FIRST_RETREAT: the ship is gone');
  check(!oceanStep(d, 'departure1'), 'a beat never plays twice');
  // the calm, the offer, the second wave
  check(!oceanDue(d, 'office'), 'the day of the retreat: no offer yet');
  d.day += 1; check(oceanDue(d, 'office') === 'proposal', 'the next day: the offer on the boss\'s desk');
  d.ow.proposal = d.day;
  d.day = d.ow.retreat1 + OCEAN.calm1 - 1; oceanTick(d); check(d.ow.state === 'FIRST_RETREAT', 'still the calm');
  d.day += 1; oceanTick(d); check(d.ow.state === 'SECOND_INVASION_PENDING' && !oceanDue(d, 'street') && oceanDue(d, 'lobby') === 'second', `${OCEAN.calm1} days on: the second wave, the next time you walk into the lobby`);
  check(!oceanStep(d, 'final'), 'no skipping ahead');
  oceanStep(d, 'second'); check(d.ow.state === 'SECOND_INVASION' && bossMissing(d) && shipDocked(d), 'the second wave: the boss is gone');
  check(!peopleAt('office', c).some(p => p.id === 'boss'), 'and his office is empty');
  check(!hasTicket(d), 'the old ticket is no good for the new wave');
  oceanStep(d, 'letter'); check(d.ow.state === 'MANAGER_MISSING' && maxFloor(d) === 7, 'the letter: SAVE THE MANAGER, floors up to the 7th');
  check([1, 2, 3].every(n => floorDone(d, n)) && floorOpen(d, 4) && !floorOpen(d, 5), 'the floors of the first wave stay done; the 4th is next');
  oceanWin(d, 'heungnin'); check(!floorOpen(d, 5), 'both officers of the 4th, not one');
  oceanWin(d, 'jeokgap'); oceanWin(d, 'cheongchang'); oceanWin(d, 'whiteivory'); oceanWin(d, 'heugik');
  check(floorOpen(d, 7) && nextNeed(d).key === 'baegan', 'up to 백안');
  check(chainWin(d, 'baegan') === 1 && chainOf(d, 'baegan') === 1, '백안\'s first match won: halfway');
  chainReset(d); check(chainOf(d, 'baegan') === 0 && !floorDone(d, 7), 'a loss in the second: start again (nothing is added up wrong)');
  check(oceanWin(d, 'baegan') === 'MANAGER_RESCUED' && !bossMissing(d), 'both won: the boss is free');
  check(oceanDue(d, 'street') === 'retreat2' && oceanStep(d, 'retreat2') && d.ow.state === 'SECOND_RETREAT' && !shipDocked(d), 'the ship limps away: SECOND_RETREAT');
  check(oceanDue(d, 'lobby') === 'welcome', 'the boss\'s welcome in the lobby');
  d.ow.welcomed = d.day; d.day += 1; check(oceanDue(d, 'street') === 'cabin', 'the next day: 고동 and 심연 in the cabin');
  d.ow.cabin = d.day;
  check(!oceanDue(d, 'street'), '역조\'s past never forced on someone who did not help him');
  d.beggar = { help: OCEAN.pastHelp, lessons: 0 }; check(oceanDue(d, 'street') === 'past', 'helped him enough: THE ONE WHO DEFIED THE TIDE');
  d.ow.past = d.day;
  d.day = d.ow.retreat2 + OCEAN.calm2; oceanTick(d); check(d.ow.state === 'FINAL_INVASION_PENDING' && oceanDue(d, 'lobby') === 'final', `${OCEAN.calm2} days on: the final wave in the lobby`);
  oceanStep(d, 'final'); check(d.ow.state === 'FINAL_INVASION' && maxFloor(d) === 10 && floorOpen(d, 8) && !floorOpen(d, 9), 'the final wave: floors 8-10');
  check(oceanWin(d, 'mukhae') === 'FLOOR_8_CLEARED' && floorOpen(d, 9) && !d.ow.exhibition, '묵해: the 8th is kept, whatever the exhibition does');
  check(oceanWin(d, 'simyeon') === 'FLOOR_9_CLEARED' && floorOpen(d, 10), '심연 twice: the 10th');
  check(oceanStep(d, 'gate') && d.ow.state === 'GODONG_CHALLENGE', 'at the throne\'s gate: GODONG_CHALLENGE');
  check(!oceanStep(d, 'escape'), 'no escape before 고동 is beaten (a loss keeps the challenge)');
  check(oceanWin(d, 'godong') === 'GODONG_DEFEATED' && shipDocked(d), '고동 beaten: GODONG_DEFEATED');
  check(oceanStep(d, 'escape') && d.ow.state === 'ESCAPE_SEQUENCE' && oceanDue(d, 'street') === 'sinking', 'ESCAPE THE LEVIATHAN (a skipped escape sinks her on the pier)');
  check(oceanStep(d, 'sunk') && d.ow.state === 'SHIP_SUNK' && shipGone(d) && !shipDocked(d) && !canBoard(d), 'SHIP_SUNK: she never comes back');
  check(oceanDue(d, 'street') === 'fates' && oceanStep(d, 'rebuild') && d.ow.state === 'PORT_RECONSTRUCTION', 'the boats come in: PORT_RECONSTRUCTION');
  check(oceanStep(d, 'world') && d.ow.state === 'WORLD_WRESTLING_UNLOCKED' && !oceanStep(d, 'world'), 'WORLD_WRESTLING_UNLOCKED, once');
}
// ---- saves from before THE THREE WAVES
{
  const D = (o, champ) => ({ day: 9, flags: { champion: !!champ }, ow: o });
  const a = D({ state: 'SIGNS', at: 7 }, true); oceanMigrate(a); check(a.ow.state === 'CHAMPION_CELEBRATION' && a.ow.firstDay === 12, 'a champion in the old story: three new days, then the first wave');
  const b = D({ state: 'INVADED', day1: 5 }, false); oceanMigrate(b); check(b.ow.state === 'LOCKED', 'without the belt: they wait for the next champion');
  const e = D({ state: 'REBUILD', day3: 7 }, true); oceanMigrate(e); check(e.ow.state === 'PORT_RECONSTRUCTION' && e.ow.legacy === 'REBUILD', 'the old story finished: straight to the rebuilding');
  const f = Object.assign(D({ state: 'INTERNATIONAL_ROUTE_OPEN', day3: 7 }, true), { harbor: { stage: 'REPAIRED' } }); oceanMigrate(f); check(f.ow.state === 'WORLD_WRESTLING_UNLOCKED', 'and with the pier rebuilt: the world open');
  const g = D({ state: 'LOCKED' }, true); oceanMigrate(g); check(g.ow.state === 'CHAMPION_CELEBRATION', 'a champion from before the story: three days, then the first wave');
}
// ---- the LEVIATHAN as places and matches
{
  check([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].every(n => LOCATIONS['ship' + n] && LOCATIONS['ship' + n].doors.length >= 1 && LOCATIONS['ship' + n].objects.some(o => o.act === 'shipRing')), 'ten floors, each with its stairs and its ring gate');
  check(LOCATIONS.ship1.doors[0].to === 'street' && LOCATIONS.ship10.doors.length === 1 && LOCATIONS.ship3.doors.some(dr => dr.lock === 'ship4'), 'the gangway on the 1st, no stairs up from the 10th, the 4th locked from the 3rd');
  const gang = LOCATIONS.street.doors.find(dr => dr.to === 'ship1');
  check(gang && gang.when({ ow: { state: 'FIRST_INVASION' } }) && !gang.when({ ow: { state: 'FIRST_RETREAT' } }) && !gang.when({ ow: { state: 'SHIP_SUNK' } }), 'the gangway is there only while the ship is');
  for (const k in SHIP_MATCH) { const M = matchStep(k, 0), C = CHARACTERS[M.opp]; check(C && FINISHERS[C.finisher] && FLOORS[M.floor] && ARENAS['ship' + M.floor] && M.rule, `${k}: ${C ? C.name : '?'} on the ${M.floor}층, rule shown: ${M.rule}`); }
  check(ARENAS.ship10.width > ARENAS.ship1.width && ARENAS.ship10.ropeR - ARENAS.ship10.ropeL > ARENAS.ship1.ropeR - ARENAS.ship1.ropeL, 'the higher the floor, the bigger the ring');
  check(matchStep('baegan', 0).special === 'ladder' && matchStep('baegan', 1).falls === 2 && matchStep('baegan', 1).rules.ko === false && matchStep('simyeon', 0).special === 'cage', '백안: the ladder then two pinfalls; 심연: the cage first');
  const ppl = shipPeople('ship3', { d: { day: 3, ow: { state: 'FIRST_INVASION', cleared: {} } } });
  check(ppl.some(p => p.id === 'haemu'), '해무 waits on the 3rd floor');
}
// ---- the matches
const run = (cfg, max = 400, each) => { const m = new MatchManager(Object.assign({ seed: 5, skipIntro: true }, cfg)); let t = 0; while (m.phase !== 'end' && t < max) { m.update(1 / 60); t += 1 / 60; if (each) each(m, t); } return { m, t }; };
{
  // the official match cut short
  const { m } = run({ mode: 'single', arena: 'hall', entrants: [{ char: 'rookie', ctrl: 'ai', difficulty: 'normal' }, { char: 'taesan', ctrl: 'ai', difficulty: 'normal' }], events: [{ kind: 'oceanQuake', at: 4 }] }, 30);
  check(m.phase === 'end' && m.result.interrupted && m.result.how === 'interrupted' && !m.faults, 'the hall lurches: the match ends, cut short');
}
{
  // CHAMPION VS OCEAN WRESTLING: the original opponent lies on the floor the whole match
  const { m, t } = run({ mode: 'street', arena: 'hall', entrants: [{ char: 'rookie', ctrl: 'ai', difficulty: 'expert', team: 0 }, { char: 'owchief', ctrl: 'ai', difficulty: 'normal', team: 1, waitTurn: 4, armed: 1 }, { char: 'owsailor', ctrl: 'ai', difficulty: 'normal', team: 1, waitTurn: 4 }, { char: 'owsailor', ctrl: 'ai', difficulty: 'normal', team: 1, waitTurn: 4 }, { char: 'taesan', ctrl: 'dummy', team: 1, downed: 1 }] }, 300);
  const down = m.fighters.find(f => f.charId === 'taesan');
  check(down.st === 'KO' && down.eliminated && m.phase === 'end' && !m.faults, `1 VS 3 plays to the end (${Math.round(t)} s, ${m.result.how}); the beaten opponent never gets up`);
}
{
  // the downs match: the first to put the other down three times
  const { m, t } = run({ mode: 'single', arena: 'ship7', rules: { downs: 3, ringOut: 'none' }, entrants: [{ char: 'rookie', ctrl: 'ai', difficulty: 'expert' }, { char: 'baegan', ctrl: 'ai', difficulty: 'normal' }] }, 400);
  const L = m.result && m.result.loser;
  check(m.phase === 'end' && (m.result.how === 'downs' ? L.downs >= 3 : m.result.how === 'ko' || m.result.how === 'decision'), `3다운 매치 ends on the third down (${Math.round(t)} s, ${m.result && m.result.how}, downs ${L ? L.downs : '-'})`);
}
{
  // the iron man: no KO, a pin is a point, the captain grows with every fall
  const m = new MatchManager({ seed: 6, skipIntro: true, mode: 'single', arena: 'ship10', iron: 300, rules: { ko: false, ringOut: 'none' }, bossPhases: { by: ['fall'], max: 4 }, entrants: [{ char: 'rookie', ctrl: 'ai', difficulty: 'expert' }, { char: 'godong', ctrl: 'ai', difficulty: 'hard', boss: true }] });
  const g = m.fighters[1]; for (let i = 0; i < 30; i++) m.update(1 / 60);
  g.hp = 0; m.onZeroHp(g, m.fighters[0]); for (let i = 0; i < 30; i++) m.update(1 / 60);
  check(m.phase !== 'end' && m.rules.time === 300, 'the iron man: five minutes, and 고동 at 0 HP is not the end');
  m.end({ winner: m.fighters[0], loser: g, how: 'pin', team: 0 }); for (let i = 0; i < 20; i++) m.update(1 / 60);
  check(m.special.score[0] === 1 && m.phase !== 'end' && (g.bossPhase || 1) === 2, 'a pin: one point, the match goes on, the captain rises', JSON.stringify({ s: m.special.score, ph: g.bossPhase }));
  for (let i = 0; i < 400 && m.phase !== 'fight'; i++) m.update(1 / 60);
  m.clock = 300; m.update(1 / 60);
  check(m.phase === 'end' && m.result.winner === m.fighters[0] && m.result.how === 'iron', 'time: the one with more pins wins');
}
{
  // the exhibition: worn down enough, the story's finisher, nothing on the record
  let stop = 0, fin = 0;
  const m = new MatchManager({ seed: 8, skipIntro: true, mode: 'single', arena: 'ship8', rules: { ringOut: 'none' }, exhibition: { foe: 'simyeon', stopAt: .58, max: 95 }, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'simyeon', ctrl: 'ai', difficulty: 'hard', boss: true }] });
  m.on('exhibitionStop', () => stop++); m.on('storyFinisher', () => fin++);
  const s = m.fighters[1]; for (let i = 0; i < 20; i++) m.update(1 / 60);
  s.hp = s.maxHp * .5; let t = 0; while (m.phase !== 'end' && t < 20) { m.update(1 / 60); t += 1 / 60; }
  check(stop === 1 && fin === 1 && m.phase === 'end' && m.result.exhibition && m.result.draw && m.fighters[0].st !== 'KO', `the exhibition stops at 58%, 심연's finisher plays, it ends with no winner (${t.toFixed(1)} s)`);
}
{
  // 해무's sailors: they run in once he is losing
  let late = 0;
  const m = new MatchManager({ seed: 9, skipIntro: true, mode: 'single', arena: 'ship3', rules: { ringOut: 'none' }, entrants: [{ char: 'rookie', ctrl: 'ai', difficulty: 'hard' }, { char: 'haemu', ctrl: 'ai', difficulty: 'hard', boss: true }, { char: 'owsailor', ctrl: 'ai', team: 1, late: 70, lateHp: .55, waitTurn: 3 }, { char: 'owsailor', ctrl: 'ai', team: 1, late: 75, lateHp: .55, waitTurn: 3 }] });
  m.on('lateEntry', () => late++);
  for (let i = 0; i < 60; i++) m.update(1 / 60);
  check(m.fighters.length === 2, '1 vs 1 to begin with');
  m.fighters[1].hp = m.fighters[1].maxHp * .5; for (let i = 0; i < 30; i++) m.update(1 / 60);
  check(late === 2 && m.fighters.length === 4, '해무 below 55%: two sailors run in (1 vs 3)');
}
// ---- the cutscene engine the story runs on (as before): steps in order, a skip still applies the story
{
  const c = fresh();
  const W = { npcs: [], loc: 'lobby', camX: 0, dialog: null, player: new Actor(look, { x: 300 }), c, game: { audio: { sfx() {}, music() {} }, screen: { shake() {}, flash() {} }, input: { down: () => false } },
    say(steps) { this.dialog = { steps, update() {} }; }, enter(id, x) { this.loc = id; this.player.x = x; } };
  const log = [];
  const S = new Cutscene(W, [{ bars: 1 }, { spawn: 'haemu', x: 40, face: 1 }, { walk: 'haemu', to: 200, speed: 200 }, { act: () => log.push('walked') }, { say: [{ who: 'haemu', text: '…' }] }, { act: () => log.push('talked') }, { title: 'THE FIRST WAVE', dur: .3 }, { act: () => log.push('end') }]);
  S.start(); let t = 0; while (!S.done && t < 10) { S.update(1 / 60); t += 1 / 60; if (W.dialog && t > 2) W.dialog = null; }
  const a = W.npcs.find(n => n.id === 'haemu');
  check(S.done && log.join(',') === 'walked,talked,end' && a && a.gone, 'a script plays in order: walk, talk, card; its people leave');
  const log2 = [];
  const S2 = new Cutscene(W, [{ wait: 5 }, { say: [{ act: () => log2.push('talk-act') }, { who: 'me', text: '…' }] }, { act: () => log2.push('story') }, { wait: 5 }]);
  S2.start(); S2.update(1 / 60); S2.skip();
  check(S2.done && log2.includes('story') && log2.includes('talk-act'), 'skipping still applies the story');
  const S3 = new Cutscene(W, [{ spawn: 'maskedCaptain', x: 400, y: -150 }]); S3.start();
  check(W.npcs.some(n => n.id === 'maskedCaptain' && n.y < 200), 'somebody can be put up in a box (spawn y)');
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
