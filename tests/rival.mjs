// 서도현's rival story (2026-12-03, play feedback: "is he a rival, or a thug?"): always one on one, five chapters inside a
// season (where, which rule, what is on it), the championship final as the fifth when both get there, a loss that does not
// end it, 버릇 연구 (counted in matches, warned about before the bell, answered in the match at most three times), the
// scenes between chapters, BLACK ROPE as the villains' crew (their own title, theme, a challenge a week), Tab → 라이벌.
// Run: node tests/rival.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { startAttack } from '../src/combat/CharacterController.js';
import { habitReady, habitMark } from '../src/combat/HabitRead.js';
import { ATTACKS, BALANCE as B } from '../src/data/balance.js';
import { LOOKS } from '../src/data/looks.js';
import { SYNERGY } from '../src/data/synergy.js';
import { attackHabit, habitName, readsMove } from '../src/data/habits.js';
import { resolveEntrance } from '../src/data/entrances.js';
import { TRACKS } from '../src/core/AudioManager.js';
import { Save } from '../src/core/SaveManager.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { RV, rvState, rvDue, rvBoard, rvWhen, habitAdd, topHabit } from '../src/world/rivalStory.js';
import { rivalCallCine, rivalPreTalk, rivalAfterSteps, habitWarn, nightGymDue, nightGymCine, raidHelpDue } from '../src/world/rivalScenes.js';
import { BR, brState, brOffer, brRunInDue, brRaidLineup } from '../src/world/blackRope.js';
import { meetCine } from '../src/world/brStory.js';
import { SynergyMenu } from '../src/world/menus.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
for (const k of ['save3', 'save3.chk']) Save.del(k);
const fresh = () => Career.create(3, { name: '검증', style: 'all', look: LOOKS.rookie });
const toasts = [];
const world = c => { const W = Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, audio: { sfx() {} } }, player: { x: 600 }, cines: [], npcs: [] }); W.toast = t => toasts.push(t); W.playCine = s => W.cines.push(s); return W; };
const result = (won, extra = {}, human = {}) => ({ won, draw: false, result: { how: 'ko', ...extra }, human });
const flat = steps => steps.flatMap(s => s.say ? s.say : [s]);
const texts = steps => flat(steps).map(s => s.text || s.prompt || s.title || s.caption || '').join(' / ');
// play a chapter: the call, accepted, the result
function chapter(c, won, human) {
  const call = c.rivalCall();
  if (!call) return null;
  const bout = c.accept(call), W = world(c), cfg = W.matchConfig('official', bout);
  c.applyResult('official', result(won, {}, human || {}), { offer: bout });
  return { bout, cfg };
}
const later = (c, n) => { c.d.day += n; c.d.rivalCall = null; };

// ---- the calendar: from the fourth day (the third is the dock gang's), five days apart, one on one, each chapter its own place and rule
{
  const c = fresh(), d = c.d;
  d.day = 3; check(!c.rivalCall(), 'not in the first three days of a career (the third is the dock gang\'s first visit)');
  d.day = 4; const R1 = c.rivalCall();
  check(R1 && R1.rival === 1 && R1.arena === 'pier' && R1.crew.length === 0 && R1.mode === 'single' && /서도현과 1대1/.test(R1.desc) && /부둣가 특설 링/.test(R1.desc), '1장: the pier, one on one, said so in the offer', R1 && R1.desc);
  const a = chapter(c, false);
  check(rvState(d).ch === 1 && rvState(d).res[0] === 'l' && a.cfg.entrants.length === 2 && a.cfg.music === 'rival' && a.cfg.rivalBoard[0] === 'RIVAL', 'lost the first: the story goes on (chapter 1 told, a loss), his own music and board');
  later(c, 4); check(!c.rivalCall(), 'four days later: not yet');
  later(c, 1); const R2 = c.rivalCall();
  check(R2 && R2.rival === 2 && R2.arena === 'gym' && R2.mode === 'pin', '2장 five days on: the open sparring in the gym, pins only', JSON.stringify(R2 && { n: R2.rival, a: R2.arena, m: R2.mode }));
  const b = chapter(c, true);
  check(b.cfg.refLook === 'trainer' && b.cfg.entrances === null && b.cfg.mode === 'pin' && b.cfg.rules.ringOut === 'none' && !b.cfg.rules.ko, '2장: 백 관장 in the stripes, no walk-outs, a pin and nothing else (no count-out)');
  check(d.flags.synFree === 1, '2장 won: one of 백 관장\'s lessons free');
  const M = new SynergyMenu(world(c), 'trainer'), id = Object.keys(SYNERGY).find(k => SYNERGY[k].kind === 'syn');
  check(M.free(id) && M.price(id) === 0, 'the free lesson shows at 백 관장 (price 0)');
  const A = new SynergyMenu(world(c), 'academy'), ch = Object.keys(SYNERGY).find(k => SYNERGY[k].kind === 'chain');
  check(!A.free(ch) && A.price(ch) === SYNERGY[ch].cost, 'and not at 파식대 학원');
  later(c, 5); const R3 = c.rivalCall();
  check(R3 && R3.rival === 3 && R3.falls === 2 && R3.arena === 'hall', '3장: the main event, two falls of three');
  const me0 = d.flags.rankPts || 0;
  chapter(c, true);
  const him = d.league.find(e => e.id === 'dohyun');
  check((d.flags.rankPts || 0) > him.pts && d.flags.rankPts >= me0, '3장 won: ahead of him in the ranking', `${d.flags.rankPts} vs ${him.pts}`);
  later(c, 5); const R4 = c.rivalCall();
  check(R4 && R4.rival === 4 && R4.special === 'ladder' && R4.rv.v === 'ticket' && /결승 직행/.test(R4.desc), '4장: the ladder, the contract for the final on it (no ticket yet)', R4 && R4.desc);
  const e = chapter(c, true);
  check(e.cfg.prize === 'contract' && e.cfg.special === 'ladder', 'a rolled contract hangs over the ring');
  check(d.flags.ticket === 'league' && rvState(d).final === 1 && c.finalist() === 'dohyun' && c.qualifierFoe() !== 'dohyun', '4장 won: straight to the final, and he is the other finalist');
  const fin = c.makeOffers().find(o => o.final);
  check(fin && fin.opp === 'dohyun' && fin.rvFinal === 1 && /마지막 장/.test(fin.desc), 'the final in the office: 서도현, the last chapter', fin && fin.desc);
  later(c, 6); check(!c.rivalCall(), 'with a ticket and a vacant belt he does not call the fifth: the final is the fifth');
  check(/결승/.test(rvWhen(c)), 'Tab → 라이벌 says so', rvWhen(c));
  const W = world(c), cfg = W.matchConfig('title', fin);
  check(cfg.music === 'rival' && cfg.rivalBoard[0] === 'FINAL' && cfg.preTalk && cfg.preTalk.opp === 'dohyun', 'the final against him: his theme, the board, his words');
  c.applyResult('title', result(true), { offer: fin });
  check(rvState(d).ch === 5 && rvState(d).last.key === 'final' && c.champion === 'player', 'the final won: champion, and the story is done');
  const steps = rivalAfterSteps(W, fin, { won: true, human: {} }, { final: true });
  steps.filter(s => s.act).forEach(s => s.act());
  check(W.cines.length === 1 && W.cines[0].some(s => s.title === 'RIVALS') && /다시 붙자/.test(texts(W.cines[0])), 'the handshake: RIVALS, "다시 붙자"');
  later(c, 6); check(!c.rivalCall(), 'after the story: not every few days');
  later(c, 1); const R6 = c.rivalCall();
  check(R6 && R6.rv.key === 'again' && R6.rival === 6, 'a week on: a rematch now and then', JSON.stringify(R6 && R6.rv));
}

// ---- a lost ladder: no ticket; the knot on the pier late in the season, no count-out
{
  const c = fresh(), d = c.d;
  d.day = 4; chapter(c, true); later(c, 5); chapter(c, true); later(c, 5); chapter(c, false); later(c, 5);
  const R4 = c.rivalCall(); check(R4 && R4.rival === 4, 'the fourth', R4 && R4.rival);
  chapter(c, false);
  check(!d.flags.ticket && rvState(d).final === 1, '4장 lost: no ticket for you');
  d.day = RV.knotDay - 1; d.rivalCall = null; check(!c.rivalCall(), 'before the last week: he waits (the final may still come)');
  d.day = RV.knotDay; d.rivalCall = null; const R5 = c.rivalCall();
  check(R5 && R5.rv.key === 'knot' && R5.rv.v === 'knot' && R5.arena === 'pier', '5장: the knot on the pier', JSON.stringify(R5 && R5.rv));
  const cfg = world(c).matchConfig('official', c.accept(R5));
  check(cfg.rules && cfg.rules.ringOut === 'none' && cfg.rules.ko && cfg.rules.pin, 'no count-out: KO or a pin only', JSON.stringify(cfg.rules));
  c.applyResult('official', result(false), { offer: d.contract });
  check(rvState(d).ch === 5 && rvState(d).res.length === 5, 'lost the last one too: the story still ends, five chapters told', JSON.stringify(rvState(d).res));
}

// ---- the belt: on him (the last one is for it), on you (he wins the shot, then the defense)
{
  const c = fresh(), d = c.d; d.champ = 'dohyun';
  rvState(d).ch = 4; rvState(d).at = -99;
  d.day = 20; const R5 = c.rivalCall();
  check(R5 && R5.rv.v === 'belt' && R5.title === 1 && R5.falls === 2 && R5.arena === c.titleVenue.arena, 'his belt: the last chapter is a title match', JSON.stringify(R5 && R5.rv));
  const c2 = fresh(), d2 = c2.d; d2.flags.champion = true; rvState(d2).ch = 3; rvState(d2).at = -99; d2.day = 10;
  const R4 = c2.rivalCall();
  check(R4 && R4.rv.v === 'belt' && /도전권/.test(R4.desc), 'your belt: the ladder is for a title shot', R4 && R4.desc);
  chapter(c2, false);
  check(rvState(d2).shot === 1, 'he took the shot');
  later(c2, RV.endGap); const R5b = c2.rivalCall();
  check(R5b && R5b.rv.v === 'defense' && R5b.title === 1 && R5b.defense === 1, 'the fifth: a defense against him', JSON.stringify(R5b && R5b.rv));
}

// ---- turning him down, a booked chapter missed, old careers
{
  const c = fresh(), d = c.d; d.day = 4; d.fame = 90;
  check(c.rivalCall() && c.declineRival() === RV.decline && rvState(d).declined != null, 'turned down: fame, and he remembers the day');
  later(c, 1); check(!c.rivalCall(), 'the next day: no');
  later(c, 1); const again = c.rivalCall(); check(again && again.rival === 1, 'two days on: the same chapter again');
  c.accept(again); d.day = again.day + 1; c.nextDay(false);
  check(rvState(d).ch === 1 && rvState(d).res[0] === 'l' && !d.contract, 'a booked chapter not turned up for counts as lost, and the story goes on', JSON.stringify(rvState(d)));
  const o = fresh(), od = o.d; delete od.rv; od.flags.rivalBouts = 3; od.flags.rivalWins = 2; od.flags.rivalAt = 40; o.migrate();
  check(rvState(od).ch === 3 && rvState(od).res.join() === 'w,w,l' && rvState(od).at === 40, 'an old career: three bouts fought are three chapters told', JSON.stringify(rvState(od)));
}

// ---- 버릇 연구: counting, fading, what he reads
{
  const d = { habit: {} };
  habitAdd(d, { suplex: 2, 'fin:dawn': 1, airCatch: 3 }, { 'air:dropkick': 3, 'run:lariat': 1, 'nope:x': 4 });
  check(d.habit['air:dropkick'] === 3 && d.habit.suplex === 3.2 && d.habit['fin:dawn'] === 2.5 && !d.habit.airCatch && !d.habit['nope:x'], 'a match counts tries and landed grapple moves, weighed (a catch or a counter is no habit)', JSON.stringify(d.habit));
  check(topHabit(d) === null, 'nothing is a habit until it reaches ' + RV.habitMin);
  habitAdd(d, {}, { 'air:dropkick': 4 });
  check(Math.abs(d.habit['air:dropkick'] - (3 * .75 + 4)) < 1e-9 && topHabit(d) === 'air:dropkick', 'older matches count less; the dropkick is the habit now', JSON.stringify(d.habit));
  check(attackHabit(ATTACKS.dropkick) === 'air:dropkick' && attackHabit(ATTACKS.lariat) === 'run:lariat' && attackHabit(ATTACKS.diveElbow) === 'dive:diveElbow' && attackHabit(ATTACKS.jab) === null, 'which attacks count (jumping, running, dives; not the J string)');
  const c = fresh(), cd = c.d; cd.habit = { 'air:dropkick': 9 }; cd.day = 4;
  check(c.rivalCall().habit === null, 'the first chapter: he has not studied you yet');
  chapter(c, true); later(c, 5);
  const R2 = c.rivalCall(), W = world(c), cfg = W.matchConfig('official', c.accept(R2));
  check(R2.habit === 'air:dropkick' && cfg.entrants[1].studied === 'air:dropkick', 'from the second: the habit is in the booking and in his corner');
  check(/드롭킥/.test(habitWarn(R2)) && cfg.preTalk.lines.some(l => /드롭킥/.test(l.text)) && /드롭킥/.test(cfg.habitText), 'he says so before the bell, and the bell says it again', cfg.habitText);
  check(texts(rivalCallCine(W, R2).steps).includes('드롭킥'), 'and when he comes to challenge you');
}

// ---- in the match: the jumping attack caught, the running one countered, the dive got up from, the move reversed
{
  const mk = studied => {
    const m = new MatchManager({ mode: 'single', seed: 5, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'dohyun', ctrl: 'ai', difficulty: 'normal', studied }] });
    for (let i = 0; i < 3; i++) m.update(1 / 60);
    const [h, v] = m.fighters; h.inv = v.inv = 0; v.x = 520; h.x = 470; v.face = -1; h.face = 1; v.set('IDLE', { force: true });
    const reads = []; m.on('habitRead', e => reads.push(e));
    return { m, h, v, reads };
  };
  const keep = { habitAir: B.habitAir, habitRun: B.habitRun, habitDive: B.habitDive };
  Object.assign(B, { habitAir: 1, habitRun: 1, habitDive: 1 });
  {
    const { m, h, v, reads } = mk('air:dropkick');
    h.set('AIR_ATTACK', { force: true }); h.ground = false; h.atk = { def: ATTACKS.dropkick, t: 0, hit: new Set(), boost: 1 };
    const r = m.combat.resolve(h, v, ATTACKS.dropkick, v.x, v.y - 60);
    check(r === 'counter' && reads.length === 1 && reads[0].kind === 'air' && v.habitReads === 1 && h.readBy === 1, 'the dropkick he studied: caught in the air (he is no boss)', `${r} ${JSON.stringify(reads.map(e => e.kind))}`);
    const s = m.summary();
    check(s[0].readBy === 1 && s[1].reads === 1 && s[0].tries, 'the summary carries tries, reads and readBy');
  }
  {
    const { m, h, v, reads } = mk('run:lariat');
    h.set('ATTACK', { force: true }); h.atk = { def: ATTACKS.lariat, t: 0, hit: new Set(), boost: 1 };
    const r = m.combat.resolve(h, v, ATTACKS.lariat, v.x, v.y - 60);
    check(r === 'counter' && reads[0] && reads[0].kind === 'run' && v.st === 'COUNTER', 'the lariat he studied: met as his counter', `${r} ${v.st}`);
    const { m: m2, h: h2, v: v2, reads: r2 } = mk('run:lariat');
    h2.set('ATTACK', { force: true }); h2.atk = { def: ATTACKS.jab, t: 0, hit: new Set(), boost: 1 };
    m2.combat.resolve(h2, v2, ATTACKS.jab, v2.x, v2.y - 60);
    check(!r2.length, 'a jab is not what he studied: nothing read');
  }
  {
    const { m, h, v, reads } = mk('dive:diveElbow');
    v.set('DOWN', { force: true }); v.rag = null; v.downClock = 0; v.downTime = 5;
    h.set('PERCH', { force: true });
    const ok = startAttack(h, ATTACKS.diveElbow);
    check(ok && h.habitTries['dive:diveElbow'] === 1, 'a dive started counts as a try', JSON.stringify(h.habitTries));
    check(reads[0] && reads[0].kind === 'dive' && v.st === 'GET_UP' && v.inv > .5, 'the dive he studied: he is up in time, and it passes through him', `${v.st} ${v.inv}`);
  }
  {
    const { m, h, v, reads } = mk('suplex');
    const L0 = m.wrestle.begin(h, v, ['suplex']);
    check(L0 && h.link && readsMove('suplex', h.link), 'a suplex in hand', String(!!h.link));
    if (h.link) m.wrestle.reverse(h.link);
    check(reads[0] && reads[0].kind === 'move', 'reversed, and it was the move he studied: read', JSON.stringify(reads.map(e => e.kind)));
  }
  {
    const { m, v } = mk('air:dropkick');
    for (let i = 0; i < B.habitMax; i++) { m.time += B.habitGap; habitMark(m, v, null, 'air'); }
    m.time += B.habitGap;
    check(!habitReady(m, v), `at most ${B.habitMax} a match`);
    const { m: m2, v: v2 } = mk('air:dropkick');
    habitMark(m2, v2, null, 'air');
    check(!habitReady(m2, v2), `and ${B.habitGap} s apart`);
  }
  Object.assign(B, keep);
}

// ---- the scenes: the challenge, after the match (the note, the question, the 시너지 he aimed for), the night gym, the raid
{
  const c = fresh(), d = c.d, W = world(c); d.day = 4;
  const R1 = c.rivalCall(), call = rivalCallCine(W, R1), all = texts(call.steps);
  check(/라이벌전 1차 · 서도현과 1대1 · 부둣가 특설 링 · 싱글 매치/.test(all) && /순서는 지켜/.test(all), 'the challenge says the chapter, where, the rule', all.slice(0, 160));
  for (const ch of [1, 2, 3, 4]) { rvState(d).ch = ch; const t = texts(rivalCallCine(W, c.rivalTerms({})).steps); check(new RegExp(`라이벌전 ${ch + 1}차 · 서도현과 1대1`).test(t), `the challenge for chapter ${ch + 1}`, t.slice(0, 120)); }
  rvState(d).ch = 0;
  const bout = c.accept(c.rivalCall());
  c.applyResult('official', result(false), { offer: bout });
  const p0 = d.points || 0, lost = rivalAfterSteps(W, bout, { won: false, human: {} });
  lost.filter(s => s.act).forEach(s => s.act());
  check((d.points || 0) === p0 + 1 && rvState(d).note === 1 && /노트/.test(texts(lost)), 'the first loss: his note, a stat point');
  check(/안아 던지기 받아치기/.test(texts(lost)) && /백 관장님/.test(texts(lost)), 'and the 시너지 he aimed for, and where to learn it');
  const won = rivalAfterSteps(W, { ...bout, rv: { ...bout.rv } }, { won: true, human: {} });
  const q = flat(won).find(s => s.choice);
  check(q && q.choice.length === 3 && /반격 타이밍/.test(texts(won)), 'the first win: where did you learn that timing (three answers)');
  const read = rivalAfterSteps(W, { ...bout, habit: 'air:dropkick' }, { won: false, human: { readBy: 2 } });
  check(/2번 읽었다/.test(texts(read)), 'what he read, counted', texts(read).slice(0, 200));
  check(!nightGymDue(c, 'gym', 1) && nightGymDue(c, 'gym', 2) && !nightGymDue(c, 'lobby', 2), 'the night gym: in the gym, in the evening, after the first chapter');
  const ng = nightGymCine(W); ng.filter(s => s.act).forEach(s => s.act(W));
  check(rvState(d).seen.night === 1 && /피니셔|던|'/.test(texts(ng)) && !nightGymDue(c, 'gym', 2), 'once: he works on your finisher', texts(ng).slice(0, 160));
  check(raidHelpDue(c), 'BLACK ROPE in the lobby: he will come in once');
  const raid = W.matchConfig('brRaid', { opp: 'brLeader', oppName: BR.name, kind: 'brRaid', lineup: brRaidLineup(c), reward: 0, fame: 0, help: 1 });
  const ally = raid.entrants.find(e => e.char === 'dohyun');
  check(ally && ally.team === 0 && ally.late > 0 && raid.allyLine && raid.music === 'blackrope', 'the raid: 서도현 on your side, late, with a line; BLACK ROPE\'s own music');
  const pt = rivalPreTalk({ rv: { key: 'gym' }, habit: 'fin:dawn' });
  check(pt.opp === 'dohyun' && pt.choices.length === 3 && pt.lines.some(l => /안 들어가/.test(l.text)), 'before the bell: the finisher he studied');
}

// ---- BLACK ROPE: the villains' crew — their title, theme, a challenge a week, never in his chapters
{
  const c = fresh(), d = c.d, W = world(c); W.npcs = [];
  const mc = meetCine(W);
  check(mc.some(s => s.title === 'BLACK ROPE') && !mc.some(s => s.title === 'NEW RIVAL') && mc.some(s => s.music === 'blackrope'), 'their first night: BLACK ROPE, not NEW RIVAL, their own music');
  mc.filter(s => s.act).forEach(s => { try { s.act(W); } catch (e) { /* the cine's walk helpers */ } });
  check(toasts.some(t => /악연/.test(t)) && !toasts.some(t => /라이벌 관계/.test(t)), 'the toast: 악연, not a rival', JSON.stringify(toasts.slice(-2)));
  const T = TRACKS.blackrope;
  check(T && T.lead.length === 8 && T.lead.every(l => l.split(/\s+/).length === 16) && T.bass.split(/\s+/).length === 16 && T.drums.split(/\s+/).length === 16 && T.chords.length === 8, 'their theme is a full eight-bar loop');
  check(resolveEntrance('brLeader').theme === 'blackrope' && resolveEntrance('dohyun').theme === 'rival' && resolveEntrance('dohyun').screen.icon === 'star', 'walk-outs: their theme for them, the rival theme for him');
  brState(d).stage = 'ACTIVE';
  const mk = (e, kind, x) => ({ opp: e.id, kind, ...x });
  const seen = [];
  for (let day = 5; day < 26; day++) { d.day = day; seen.push(brOffer(c, mk) ? day : null); }
  const days = seen.filter(x => x != null);
  check(days.join() === '5,6,12,13,19,20', 'a challenge a week, on the list for two days', days.join());
  d.day = 26; const o = brOffer(c, mk); brState(d).window.done = 1;
  check(o && !brOffer(c, mk), 'played: gone for the rest of the window');
  brState(d).rematch = 1; check(!!brOffer(c, mk), 'a rematch after a raid or a run-in comes at once');
  check(brRunInDue(c, 'official', { kind: 'rival', opp: 'dohyun' }) === null && brRunInDue(c, 'title', { kind: 'title', opp: 'dohyun', rvFinal: 1 }) === null, 'they never run in on his chapters');
}

// ---- Tab → 라이벌: the rows, what comes next
{
  const c = fresh(), d = c.d; d.day = 4;
  chapter(c, true); later(c, 5); chapter(c, false);
  const V = rvBoard(c);
  check(V.rows.length === 5 && V.rows[0].res === 'w' && V.rows[1].res === 'l' && V.rows[2].next && V.next.n === 3 && !V.done, 'five rows, two told, the third is next', JSON.stringify(V.rows.map(r => r.res || (r.next ? 'next' : '-'))));
  check(/일 뒤쯤|곧/.test(rvWhen(c)), 'when he comes, in words', rvWhen(c));
  check(V.h2h.w === 1 && V.h2h.l === 1, 'the head-to-head', JSON.stringify(V.h2h));
}

for (const k of ['save3', 'save3.chk']) Save.del(k);
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
