// 서도현's rival story (2026-12-03, play feedback 4: "is he a rival, or a thug?"). He is the one rival: always one on
// one, five chapters inside a season, each somewhere else under another rule with something on it, short scenes between
// them (rivalScenes.js), and 버릇 연구 — he studies the move you lean on, says so before the bell and now and then
// answers it in the match. A loss does not end it: the next chapter comes all the same, only the lines change.
// Career-side rules only (testable in Node). BLACK ROPE (blackRope.js) is the villains' crew, not a rival.
//   d.rv: ch (chapters told; 5 = the story is done), res ('w' | 'l' | 'd' by chapter), at (dayIndex of the last one),
//   declined (dayIndex of a challenge turned down), seen (in-between scenes played), final (he is the other finalist),
//   shot (he won the champion's ladder: the last chapter is for the belt), again (rematches after the story),
//   last (the last chapter: { n, key, v, res })
//   d.habit: what you leaned on lately, by habit key (data/habits.js); every match counts a little less than the next
import { CHARACTERS } from '../data/characters.js';
import { MOVES } from '../data/moves.js';
import { habitKind, habitName } from '../data/habits.js';
import { dayIndex } from './market.js';

export const RV = {
  from: 4,          // the first challenge: not in the first days of a first season, and the day after the dock gang's first visit (day 3)
  gap: 5,           // days between chapters
  retry: 2,         // ... and after a challenge turned down
  endGap: 3,        // the last chapter: a few days after the fourth at the soonest
  knotDay: 24,      // a vacant belt and no ticket by then: the last chapter will not wait for the final
  afterGap: 7,      // after the story: a rematch now and then
  decline: 35,      // 명성 for turning him down
  loss: 35,         // 명성 for losing to him
  habitKeep: .75,   // 버릇 연구: each earlier match counts x .75
  habitMin: 5,      // ... and it is a habit at this much
};
// what one use is worth to 버릇 연구: a landed grapple move or finisher says more than one more jumping attack
const HABIT_W = { air: 1, run: 1, dive: 1.3, aux: 1.3, move: 1.6, fin: 2.5 };
// the five chapters: where, under what rule, what is on it, and the 시너지 or 연계 he shows that night
export const RV_CH = [null,
  { n: 1, key: 'pier', title: '순서는 지켜', place: '부둣가 특설 링', rule: '싱글 매치', arena: 'pier', stake: '누가 먼저 올라가는가', syn: 'whipBelly', diff: 0 },
  { n: 2, key: 'gym', title: '공개 스파링', place: '백 관장 체육관 훈련장 링', rule: '핀폴 매치 · 심판 백 관장', arena: 'gym', mode: 'pin', stake: '이기면 백 관장의 시너지 수업 한 번 무료', syn: 'breakerStretch', diff: 0 },
  { n: 3, key: 'main', title: '메인 이벤트', place: '항구 체육관', rule: '3판 2선승', arena: 'hall', falls: 2, stake: '이기는 쪽이 랭킹 위로', syn: 'suplex2', diff: 1 },
  { n: 4, key: 'ladder', title: '사다리 위의 약속', place: '항구 체육관', rule: '래더 매치', arena: 'hall', special: 'ladder', stake: '', syn: 'german2', diff: 1 },
  { n: 5, key: 'knot', title: '마지막 매듭', place: '부둣가 특설 링 · 밤', rule: '장외 카운트 없음 · KO나 핀으로만', arena: 'pier', stake: '둘 사이의 매듭', syn: 'busterElbow', diff: 2 },
];
// the ladder's contract, by where the belt is: no ticket yet / a ticket already / somebody else wears it / you do
export const STAKE4 = { ticket: '먼저 떼는 쪽이 챔피언십 결승 직행', seat: '결승 맞상대 자리', shot: '먼저 떼는 쪽이 랭킹 1위', belt: '챔피언 도전권 (지면 마지막 장에 벨트가 걸린다)' };

export function rvState(d) { return d.rv || (d.rv = { ch: 0, res: [], at: -99, declined: null, seen: {}, final: 0, shot: 0, again: 0, last: null }); }
// careers from before the chapters: the bouts already fought count as chapters (the fifth waits for its own night)
export function rvMigrate(d) {
  if (d.rv) return;
  const R = rvState(d), f = d.flags || {}, n = Math.min(4, f.rivalBouts || 0), w = Math.min(n, f.rivalWins || 0);
  R.ch = n;
  for (let i = 0; i < n; i++) R.res.push(i < w ? 'w' : 'l');
  if (n) R.at = f.rivalAt ?? -99;
  if (n >= 4) R.final = 1;
}

// the next chapter as it stands today (the fourth and fifth depend on where the belt is)
export function rvNextChapter(c) {
  const d = c.d, R = rvState(d);
  if (R.ch >= 5) return rvAgain(c);
  const n = R.ch + 1, C = { ...RV_CH[n] };
  if (n === 4) { C.v = c.champion === 'player' ? 'belt' : d.champ ? 'shot' : d.flags.ticket ? 'seat' : 'ticket'; C.stake = STAKE4[C.v]; }
  if (n === 5) {
    const V = c.titleVenue;
    if (c.champion === 'player' && R.shot) Object.assign(C, { v: 'defense', title: '벨트를 건 매듭', place: V.name, rule: '챔피언 방어전 · 3판 2선승', belt: 1, defense: 1, falls: 2, arena: V.arena, stake: '항구 헤비급 벨트' });
    else if (d.champ === 'dohyun' && c.champion !== 'player') Object.assign(C, { v: 'belt', title: '벨트를 건 매듭', place: V.name, rule: '타이틀 매치 · 3판 2선승', belt: 1, falls: 2, arena: V.arena, stake: '서도현의 허리에 있는 벨트' });
    else C.v = 'knot';
  }
  return C;
}
// after the story: a rematch now and then, under one of three rules in turn
function rvAgain(c) {
  const R = rvState(c.d), k = R.again % 3;
  return { n: 6 + R.again, key: 'again', v: 'again', title: '다시 붙자', place: k ? '항구 체육관' : '부둣가 특설 링', rule: ['싱글 매치', '3판 2선승', '래더 매치'][k], arena: k ? 'hall' : 'pier', falls: k === 1 ? 2 : 0, special: k === 2 ? 'ladder' : null, stake: '전적', syn: ['whipBelly', 'suplex2', 'german2'][k], diff: 2 };
}
// is a challenge due today? (Career.rivalCall adds what keeps everybody else away: contracts, story matches, …)
export function rvDue(c) {
  const d = c.d, R = rvState(d), day = dayIndex(d);
  if (R.declined != null && day - R.declined < RV.retry) return false;
  if (R.ch >= 5) return day - R.at >= RV.afterGap;
  if (R.ch < 4) return day - R.at >= RV.gap;
  if (day - R.at < RV.endGap) return false;
  if (c.champion === 'player' || d.champ) return true;   // a belt on somebody: he calls the last one
  return d.day >= RV.knotDay && !d.flags.ticket;        // a vacant belt: the final is the last chapter, unless it cannot come
}
// the match as offered and booked (a booked one keeps its chapter: offer.rv)
export function rvTerms(c, offer = {}) {
  const d = c.d, s = d.season || 1, C = offer.rv || rvNextChapter(c), n = C.n, k = Math.min(n, 5);
  const tier = Math.min(2, (C.diff || 0) + (s >= 2 ? 1 : 0));
  const habit = offer.habit !== undefined ? offer.habit : n >= 2 ? topHabit(d) : null;
  return { ...offer, kind: 'rival', opp: 'dohyun', oppName: CHARACTERS.dohyun.name, rv: C, rival: n, crew: [],
    mode: C.mode || 'single', arena: C.arena, falls: C.falls || 0, special: C.special || null, title: C.belt ? 1 : 0, defense: C.defense ? 1 : 0,
    rank: c.rankOf('dohyun'), day: offer.day || d.day + 1, fame: 22 + (k - 1) * 6, reward: Math.round((110 + (k - 1) * 30) * (1 + (s - 1) * .3)) * 1000,
    difficulty: ['normal', 'hard', 'expert'][tier], habit,
    desc: `라이벌전 ${n}차 · 서도현과 1대1 · ${C.place} · ${C.rule}` + (C.stake ? ` · 걸린 것: ${C.stake}` : '') };
}
// the chapter's outcome (Career.applyResult, after the ranking points): what was on it changes hands, the story moves on
export function rvAfter(c, o, won, draw, lines) {
  const d = c.d, R = rvState(d), C = o.rv || rvNextChapter(c), res = draw ? 'd' : won ? 'w' : 'l';
  R.at = dayIndex(d); R.declined = null;
  R.last = { n: C.n, key: C.key, v: C.v || null, res };
  if (C.key === 'again') { R.again++; return; }
  R.ch = Math.max(R.ch, C.n); R.res[C.n - 1] = res;
  if (C.n === 4) R.final = 1;   // whatever the ladder says, the two of them meet in the final if both get there
  if (!draw) {
    if (C.n === 2 && won) { d.flags.synFree = 1; lines.push('공개 스파링 승리 — 백 관장의 시너지 수업 한 번 무료 (훈련장)'); }
    if (C.n === 3) rankStake(c, won, lines);
    if (C.n === 4) ladderStake(c, C.v, won, lines);
  }
  if (C.n === 5) lines.push('라이벌 이야기 — 마지막 장이 끝났다. 서도현: "다시 붙자."');
}
// the championship final against him while the story waits for it: the fifth chapter
export function rvFinal(c, won, draw, lines) {
  const d = c.d, R = rvState(d);
  if (R.ch >= 5) return false;
  R.ch = 5; R.res[4] = draw ? 'd' : won ? 'w' : 'l'; R.at = dayIndex(d); R.declined = null;
  R.last = { n: 5, key: 'final', v: 'final', res: R.res[4] };
  lines.push('라이벌 이야기 — 결승에서 마지막 장이 끝났다. 서도현: "다시 붙자."');
  return true;
}
function rankStake(c, won, lines) {
  const d = c.d, him = (d.league || []).find(e => e.id === 'dohyun');
  if (!him) return;
  const me = d.flags.rankPts || 0;
  if (won) { if (him.pts >= me) d.flags.rankPts = him.pts + 1; lines.push('메인 이벤트 승리 — 랭킹에서 서도현을 앞섰다'); }
  else { if (me >= him.pts) him.pts = me + 1; lines.push('메인 이벤트 패배 — 서도현이 랭킹에서 앞섰다'); }
}
function ladderStake(c, v, won, lines) {
  const d = c.d, R = rvState(d), L = d.league || [], him = L.find(e => e.id === 'dohyun');
  const top = Math.max(d.flags.rankPts || 0, ...L.map(e => e.pts || 0));
  if (v === 'ticket' || v === 'seat') {
    if (won && v === 'ticket' && !d.flags.ticket) { d.flags.ticket = 'league'; lines.push('사다리 위 계약서를 뗐다 — 항구 챔피언십 결승 직행! (공식 리그 대표)'); }
    else if (won) lines.push('결승 맞상대 자리를 지켰다 — 결승에서 서도현과 만난다');
    else lines.push(v === 'ticket' ? '서도현이 결승 직행권을 가져갔다 — 예선을 거쳐 결승으로 가자' : '서도현이 결승 맞상대 자리를 가져갔다 — 결승에서 만난다');
  } else if (v === 'shot') {
    if (won) { d.flags.rankPts = top + 2; lines.push('사다리 위 계약서를 뗐다 — 랭킹 1위!'); }
    else { if (him) him.pts = top + 2; lines.push('서도현이 랭킹 1위로 올라섰다'); }
  } else if (v === 'belt') {
    R.shot = won ? 0 : 1;
    lines.push(won ? '도전권을 지켜 냈다 — 벨트는 안전하다' : '서도현이 챔피언 도전권을 땄다 — 마지막 장에는 벨트가 걸린다');
  }
}

// ---- 버릇 연구
// a match's tries and landed moves into what you lean on lately (practice and lessons do not count)
export function habitAdd(d, uses, tries) {
  const H = d.habit || (d.habit = {});
  for (const k in H) { H[k] = Math.round(H[k] * RV.habitKeep * 100) / 100; if (H[k] < .3) delete H[k]; }
  const add = (k, n) => {
    const kind = habitKind(k), w = HABIT_W[kind];
    if (!w || !(n > 0) || !habitName(k)) return;
    if (kind === 'move' && !['front', 'rear', 'any'].includes(MOVES[k].pos)) return;   // grapple moves only: not counters, catches or follow-ups
    H[k] = Math.round(((H[k] || 0) + Math.min(n, 30) * w) * 100) / 100;
  };
  for (const k in tries || {}) add(k, tries[k]);
  for (const k in uses || {}) add(k, uses[k]);
}
export function topHabit(d) {
  let best = null, v = RV.habitMin - 1e-6;
  for (const k in d.habit || {}) if (d.habit[k] > v && habitName(k)) { best = k; v = d.habit[k]; }
  return best;
}

// ---- for the Tab page: the chapters with their results, the last one, what comes next
export function rvBoard(c) {
  const d = c.d, R = rvState(d), next = rvNextChapter(c), rows = [];
  for (let n = 1; n <= 5; n++) {
    const C = n === R.ch + 1 ? next : RV_CH[n], r = R.res[n - 1];
    const last = R.last && R.last.n === n ? R.last : null;
    rows.push({ n, title: last && last.key === 'final' ? '결승 · 마지막 매듭' : C.title, place: last && last.key === 'final' ? c.titleVenue.name : C.place, rule: last && last.key === 'final' ? '항구 챔피언십 결승' : C.rule, res: r || null, next: n === R.ch + 1 });
  }
  return { R, rows, next, done: R.ch >= 5, h2h: d.h2h && d.h2h.dohyun || { w: 0, l: 0 } };
}
// when the next chapter comes, in words
export function rvWhen(c) {
  const d = c.d, R = rvState(d), day = dayIndex(d);
  if (d.rivalCall) return '오늘 로비에서 기다린다';
  if (d.contract && d.contract.kind === 'rival') return `${d.contract.day}일차에 경기`;
  if (R.ch === 4 && !c.champion && !d.champ && (d.flags.ticket || d.day < RV.knotDay)) return d.flags.ticket ? '챔피언십 결승 (사장실에서 잡는다)' : '결승에서 만나거나, ' + RV.knotDay + '일차 이후 부둣가에서';
  const wait = R.ch >= 5 ? RV.afterGap : R.ch < 4 ? RV.gap : RV.endGap, left = Math.max(R.declined != null ? R.declined + RV.retry - day : 0, R.at + wait - day, (d.season || 1) === 1 ? RV.from - d.day : 0);
  return left > 0 ? `${left}일 뒤쯤 로비에 찾아온다` : '곧 로비에 찾아온다';
}
