// 백 관장's visits (2026-12-04): the first time something turns up in a career he is due once (a new move, a finisher, a
// 보조 기술, an evolution, a first 연계, stat points, a bad injury, tiredness, the street, the first match); his visit says
// two or three lines, offers the Tab page and leaves a note (Tab → 관장 노트); old careers get notes, never a visit; the
// first special match of each kind gets a card. Run: node tests/coach.mjs
import { Save } from '../src/core/SaveManager.js';
import { LOOKS } from '../src/data/looks.js';
import { Career } from '../src/world/CareerManager.js';
import { MatchManager } from '../src/combat/MatchManager.js';
import { MOVES, FINISHERS } from '../src/data/moves.js';
import { EVOLVE } from '../src/data/mastery.js';
import { AUX } from '../src/data/auxMoves.js';
import { SYNERGY } from '../src/data/synergy.js';
import { LESSONS, coachState, coachDue, coachCheck, coachSteps, coachQuiet, coachSeen, spCard, spKey, SP_CARDS, lessonText } from '../src/world/coach.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
for (const k of ['save3', 'save3.chk']) Save.del(k);
const key = a => ({ info: 'Tab', grab: 'K', aux: 'I', fin: 'Space', down: 'S', dodge: 'L', up: 'W', atk: 'J', interact: 'E' }[a] || a);
const fresh = () => { const c = Career.create(3, { name: '검증', style: 'all', look: LOOKS.rookie }); c.d.flags.metBoss = 1; return c; };
const W = c => { const opened = []; return { c, game: { input: { label: key } }, openInfo: t => opened.push(t), opened }; };
const ids = c => c.d.coach.due.map(x => x.id);

// ---- a new career: nothing due, nothing noted
{
  const c = fresh(), C = c.d.coach;
  check(C && !C.due.length && !C.notes.length, 'a new career starts with an empty 관장 state');
  const c2 = Career.load(3);
  check(c2.d.coach && !c2.d.coach.notes.length, 'loading a new career does not treat it as an old one (no notes made up)', JSON.stringify(c2.d.coach));
}
// ---- the hooks: once each
{
  const c = fresh(), d = c.d;
  const mv = Object.keys(MOVES).find(id => !d.known.includes(id) && MOVES[id].pos === 'front');
  c.learn(mv); const mv2 = Object.keys(MOVES).find(id => !d.known.includes(id) && MOVES[id].pos === 'front'); c.learn(mv2);
  check(ids(c).filter(x => x === 'move').length === 1 && d.coach.due.find(x => x.id === 'move').arg === mv, 'a new move: due once, with the first move', JSON.stringify(d.coach.due));
  const fin = Object.keys(FINISHERS).find(id => !c.finKnown().includes(id));
  c.learnFinisher(fin); c.learnFinisher(fin);
  check(ids(c).filter(x => x === 'fin').length === 1, 'a new finisher: due once');
  const ax = Object.keys(AUX)[0]; c.learnAux(ax);
  check(ids(c).includes('aux'), 'a 보조 기술: due');
  const from = Object.keys(EVOLVE).find(k => MOVES[EVOLVE[k]] && !d.known.includes(EVOLVE[k])); c.unlockEvolution(from);
  const ev = d.coach.due.find(x => x.id === 'evolve');
  check(ev && ev.arg.from === from && ev.arg.to === EVOLVE[from], 'an evolution: due, with both moves');
  const syn = Object.keys(SYNERGY)[0]; c.learnSynergy(syn);
  check(ids(c).includes('follow'), 'a first 연계/시너지: due');
  check(!ids(c).includes('stats') && !ids(c).includes('injury'), 'nothing else yet');
  d.points = 2; d.injury = 60; d.fatigue = 75; coachCheck(c);
  check(['stats', 'injury', 'fatigue'].every(x => ids(c).includes(x)), 'state: points, an injury past the warning, tiredness');
  coachCheck(c); check(ids(c).length === new Set(ids(c)).size, 'checked again: no duplicates');
}
// ---- the visit: his lines, the Tab page, a note; then never again
{
  const c = fresh(), d = c.d, w = W(c);
  const mv = Object.keys(MOVES).find(id => !d.known.includes(id) && MOVES[id].pos === 'front');
  c.learn(mv);
  const st = coachSteps(w, d.coach.due[0]);
  const said = st.filter(s => s.who === 'trainer').map(s => s.text).join(' ');
  check(said.includes(MOVES[mv].name) && /장착/.test(said) && /Tab/.test(said), 'the move visit names the move, says to equip it in Tab → 기술', said);
  const ch = st.find(s => s.choice);
  check(ch && /보여 주세요/.test(ch.choice[0].label), 'a choice: show me', ch && ch.choice[0].label);
  ch.choice[0].act();
  check(w.opened[0] === 2, 'show me: Tab opens on 기술', JSON.stringify(w.opened));
  check(/관장 노트/.test(JSON.stringify(ch.choice[1].go)), 'the first visit says where the notes are');
  check(!d.coach.due.length && coachSeen(d, 'move') && d.coach.notes.length === 1 && d.coach.notes[0].title.includes(MOVES[mv].name), 'after the visit: nothing due, a note kept', JSON.stringify(d.coach.notes));
  const mv2 = Object.keys(MOVES).find(id => !d.known.includes(id) && MOVES[id].pos === 'front'); c.learn(mv2);
  check(!d.coach.due.length, 'the next new move: no second visit');
  // a lesson with no Tab page: the notes line once
  coachDue(d, 'street');
  const st2 = coachSteps(w, d.coach.due[0]);
  check(!st2.some(s => s.choice) && /항구의원/.test(st2.map(s => s.text).join(' ')), 'the street visit: the clinic, the shops, the academy; no Tab page');
  check(!/관장 노트/.test(st2.map(s => s.text).join(' ')), 'the notes line only on the first visit');
  // every lesson has a title and two or three lines
  const all = Object.keys(LESSONS).every(id => { const T = lessonText(c, key, { id, arg: id === 'evolve' ? { from: Object.keys(EVOLVE)[0], to: EVOLVE[Object.keys(EVOLVE)[0]] } : undefined }); return T && T.title && T.lines.length >= 2 && T.lines.length <= 3 && T.lines.every(l => l.length > 10); });
  check(all, 'every lesson: a title and two or three lines');
}
// ---- the first match: what to work on
{
  const c = fresh(), f = a => LESSONS.first.lines(c, key, a).join(' ');
  check(/기술을 한 번도/.test(f({ won: false, moves: 0 })), 'no moves: grab them and use moves');
  check(/시너지/.test(f({ won: true, moves: 3, follows: 0, syn: 0 })), 'moves but no follow-ups: learn a 시너지 from him');
  check(/10카운트/.test(f({ won: false, how: 'countout', moves: 2, follows: 1 })), 'counted out: come back before ten');
  check(/패리/.test(f({ won: false, moves: 2, follows: 1, taken: .9, guards: 0 })), 'beaten up without a guard: S and the parry');
  check(LESSONS.first.lines(c, key, { won: false, moves: 0, follows: 0, taken: .9, how: 'countout' }).length === 3, 'two points at most (plus the opener)');
  check(/좋은 출발/.test(f({ won: true, moves: 4, follows: 2, guards: 3, taken: .2 })), 'nothing wrong: a good start');
}
// ---- the match counts follow-ups, guards and finishers for it
{
  const m = new MatchManager({ mode: 'single', arena: 'gym', seed: 2, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'dohyun', ctrl: 'dummy' }] });
  const [h, v] = m.fighters;
  m.emit('followUp', { a: h, v }); m.emit('followUp', { a: h, v }); m.emit('block', { a: v, v: h }); m.emit('parry', { a: v, v: h }); m.emit('dodge', { f: h, a: v }); m.emit('finisherStart', { f: h });
  const S = m.summary()[0];
  check(S.follows === 2 && S.guards === 3 && S.finUses === 1, 'summary: follows, guards, finisher uses', JSON.stringify({ f: S.follows, g: S.guards, u: S.finUses }));
}
// ---- an old career: what it has goes to the notes, nobody walks up
{
  const c = fresh(), d = c.d;
  d.level = 4; d.points = 1; d.record.w = 3; d.day = 6;
  const mv = Object.keys(MOVES).find(id => !d.known.includes(id) && MOVES[id].pos === 'front'); d.known.push(mv);
  d.aux.known.push(Object.keys(AUX)[0]); c.finKnown().push(Object.keys(FINISHERS).find(id => !c.finKnown().includes(id)));
  d.history = [{ won: true, sp: 'ladder' }];
  delete d.coach; c.save();
  const o = Career.load(3), C = o.d.coach, seen = Object.keys(C.seen);
  check(['stats', 'move', 'fin', 'aux', 'street', 'first'].every(x => seen.includes(x)), 'old career: what it already has is noted', seen.join(','));
  check(!C.due.length && C.notes.length >= 6, 'old career: no visits queued', JSON.stringify(C.due));
  check(!!C.seen['sp:ladder'] && !C.seen['sp:cage'], 'old career: special matches already fought get no card', JSON.stringify(C.seen));
  coachCheck(o); check(!C.due.length, 'old career: points to spend are not a visit (already noted)');
  check(C.notes.every(n => n.lines.every(l => !/undefined/.test(l))), 'old career notes read cleanly', JSON.stringify(C.notes.map(n => n.lines)).slice(0, 300));
}
// ---- a lesson in the practice ring: noted quietly
{
  const c = fresh(), d = c.d;
  c.learnSynergy(Object.keys(SYNERGY)[0]); coachQuiet(c, 'follow');
  check(!d.coach.due.length && coachSeen(d, 'follow'), 'a 시너지 lesson: the note without a visit');
}
// ---- the first special match of each kind: a card, once
{
  check(spKey({ special: 'cage' }) === 'cage' && spKey({ mode: 'rumble' }) === 'rumble' && spKey({ mode: 'tag' }) === 'tag' && spKey({ falls: 2 }) === 'falls' && spKey({ iron: 600 }) === 'iron' && spKey({ mode: 'single' }) === null, 'the kinds: special, rumble, tag, falls, iron; a plain single has none');
  const c = fresh();
  const card = spCard(c, { special: 'ladder', mode: 'single' }, key);
  check(card && card.rows.length === 3 && card.rows.map(r => r[0]).join() === '목적,방법,주의' && /가방/.test(card.rows[0][1]) && /K/.test(card.rows[1][1]), 'the ladder card: 목적 · 방법 · 주의, with the keys', JSON.stringify(card));
  check(spCard(c, { special: 'ladder' }, key) === null, 'the second ladder match: no card');
  check(c.d.coach.notes.some(n => n.id === 'sp:ladder'), 'the card is in the notes');
  const allCards = Object.keys(SP_CARDS).every(k => { const S = SP_CARDS[k]; return [S.goal(key), S.how(key), S.note(key)].every(t => t && t.length > 8 && !/undefined/.test(t)); });
  check(allCards, 'every card has its three lines');
  check(spCard(c, { mode: 'single' }, key) === null, 'a plain match: no card');
}
for (const k of ['save3', 'save3.chk']) Save.del(k);
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
