// After the belt (2026-12-04): a reason to keep wrestling, and other faces in the office.
//   - offers: at the top there is nobody 'above', so the rank-relative offers all fell on the same wrestler. A champion
//     gets a non-title bout (lose it and that wrestler is the #1 contender), an open challenge (who answers is shown at
//     the entrance) and a stipulation match, all from the field and away from the last few faces met.
//   - the defense: the #1 contender, never one who had a shot in the last week; a non-title loss names one.
//   - 벨트 위상 (prestige, 0-100): defenses raise it (more against a new face, more after a hot match), weeks without a
//     defense lower it; the daily royalty follows it.
//   - defenses 3 / 5 / 10: a title, money, fame and a better royalty contract.
//   - 도전자 명부: beat each of the league's top eight as champion.
//   - the #1 contender walks up in the lobby every few days and calls you out (book the defense there).
// Works on the career data only (testable): CareerManager and WorldScene call in; nothing here imports them.
import { CHARACTERS } from '../data/characters.js';
import { dayIndex } from './market.js';
import { clamp, fmtMoney, josa, pick } from '../core/util.js';

export const CHAMP = {
  prestige0: 50, defGain: 8, freshGain: 4, hotGain: 4, hotHype: 70, openGain: 3, idleDays: 6, idleLoss: 3, nonTitleLoss: 6,
  royMin: .6, royRange: .8,
  milestones: [
    { n: 3, title: '단단한 챔피언', money: 150000, fame: 10, roy: .15 },
    { n: 5, title: '항구의 벽', money: 300000, fame: 15, roy: .25 },
    { n: 10, title: '전설의 챔피언', money: 600000, fame: 25, roy: .4 },
  ],
  roster: 8, rosterMoney: 400000, rosterFame: 20, rosterTitle: '항구를 평정한 챔피언',
  recentKeep: 4, rest: 7, callOutGap: 4, pool: 8,
};
// the reign: d.reign (started again with each new belt)
export function reign(d) {
  const R = d.reign || (d.reign = { key: null, prestige: CHAMP.prestige0, beat: {}, defOpps: [], milestone: 0, roy: 0, callOut: -99, contender: null, idleAt: null, roster: 0 });
  if (!R.beat) R.beat = {}; if (!R.defOpps) R.defOpps = [];
  return R;
}
function startReign(d) {
  const R = reign(d), key = (d.season || 1) * 1000 + (d.flags.champDay || 0);
  if (R.key === key) return R;
  Object.assign(R, { key, prestige: CHAMP.prestige0, beat: {}, defOpps: [], milestone: 0, roy: 0, callOut: dayIndex(d), contender: null, idleAt: dayIndex(d), roster: 0 });
  return R;
}
// 칭호 (honours) go to d.honors: d.titles stays the belts (the slot card's '타이틀 N개', the endings, the entrance grade)
const honor = (d, name) => (d.honors || (d.honors = [])).push({ name, season: d.season, day: d.day });
const able = id => CHARACTERS[id] && !CHARACTERS[id].thug && !CHARACTERS[id].dummy;
// the last few faces met in official matches (d.recentOpp)
export function noteOpp(d, id) {
  if (!able(id)) return;
  const L = (d.recentOpp || []).filter(x => x !== id); L.unshift(id); d.recentOpp = L.slice(0, CHAMP.recentKeep);
}
// the field a champion draws from: the league's top (others = the ranking without the player), least recently met first
export function champPool(c, others) {
  const d = c.d, rec = d.recentOpp || [], top = others.filter(e => able(e.id)).slice(0, CHAMP.pool);
  return top.map((e, i) => ({ e, k: (rec.indexOf(e.id) < 0 ? 0 : CHAMP.recentKeep - rec.indexOf(e.id)) * 10 + i })).sort((a, b) => a.k - b.k).map(x => x.e);
}
// the #1 contender: named by a non-title win over you, otherwise the best-ranked who has not had a shot this week
export function contenderOf(c, others) {
  const d = c.d, R = reign(d), now = dayIndex(d), L = others.filter(e => able(e.id));
  const rested = id => !R.defOpps.some(x => x.id === id && now - x.at < CHAMP.rest);
  if (R.contender && able(R.contender) && L.some(e => e.id === R.contender)) return R.contender;
  const e = L.find(x => rested(x.id)) || L[0];
  return e ? e.id : null;
}
// an open challenge: somebody from the whole league who is not already on the board and not met lately
export function openFoe(c, others, r, taken) {
  const d = c.d, rec = d.recentOpp || [], L = others.filter(e => able(e.id) && !taken.includes(e.id));
  const fresh = L.filter(e => !rec.includes(e.id));
  return (fresh.length ? fresh : L)[Math.floor(r.next() * (fresh.length || L.length)) % Math.max(1, fresh.length || L.length)] || null;
}
export function royaltyK(d) {
  const R = reign(d);
  return CHAMP.royMin + CHAMP.royRange * clamp(R.prestige, 0, 100) / 100 + (R.roy || 0);
}
// the morning: weeks without a defense wear the belt's standing down (CareerManager.nextDay)
export function champDay(c, msgs) {
  const d = c.d;
  if (!d.flags.champion) return;
  const R = startReign(d), now = dayIndex(d), since = now - (R.idleAt != null ? R.idleAt : now);
  if (since > CHAMP.idleDays) { R.prestige = Math.max(0, R.prestige - CHAMP.idleLoss); msgs.push(`방어전이 뜸해 벨트 위상이 떨어졌다 (위상 ${Math.round(R.prestige)})`); }
}
// after any match (CareerManager.applyResult, once the belt is settled)
export function champAfter(c, o, won, draw, lines, hype = 0) {
  const d = c.d;
  if (o && o.opp) noteOpp(d, o.opp);
  if (!d.flags.champion) return;
  const R = startReign(d), now = dayIndex(d), name = o && o.oppName && o.oppName !== '???' ? o.oppName : CHARACTERS[o.opp] ? CHARACTERS[o.opp].name : '';
  if (won && able(o.opp)) R.beat[o.opp] = 1;
  if (o.title && o.defense && won) {
    const fresh = !R.defOpps.slice(-3).some(x => x.id === o.opp), hot = hype >= CHAMP.hotHype;
    const gain = CHAMP.defGain + (fresh ? CHAMP.freshGain : 0) + (hot ? CHAMP.hotGain : 0);
    R.prestige = Math.min(100, R.prestige + gain); R.idleAt = now; R.contender = null;
    R.defOpps.push({ id: o.opp, at: now }); if (R.defOpps.length > 12) R.defOpps.shift();
    lines.push(`벨트 위상 +${gain} (${Math.round(R.prestige)})` + (fresh ? ' · 새 도전자' : '') + (hot ? ' · 뜨거운 경기' : ''));
    const n = d.flags.defenses || 0, M = CHAMP.milestones.find(x => x.n === n);
    if (M && R.milestone < M.n) {
      R.milestone = M.n; R.roy = M.roy; c.earn(M.money); d.fame += M.fame;
      honor(d, M.title);
      lines.push(`방어 ${M.n}회 달성! 칭호 '${M.title}' · ${fmtMoney(M.money)} · 명성 +${M.fame} · 굿즈 로열티 계약 상향`);
    }
  }
  if (o.nonTitle && !won && !draw) { R.contender = o.opp; R.prestige = Math.max(0, R.prestige - CHAMP.nonTitleLoss); lines.push(`${josa(name, '이/가')} 1위 도전자가 됐다 — 다음 방어전 상대다 (벨트 위상 -${CHAMP.nonTitleLoss})`); }
  if (o.open && won) { R.prestige = Math.min(100, R.prestige + CHAMP.openGain); d.fame += 4; lines.push(`오픈 챌린지 승리 — 명성 +4 · 벨트 위상 +${CHAMP.openGain}`); }
  const B = rosterBoard(c);
  if (!R.roster && B.done) { R.roster = 1; c.earn(CHAMP.rosterMoney); d.fame += CHAMP.rosterFame; honor(d, CHAMP.rosterTitle); lines.push(`도전자 명부 완성! 리그 상위 ${CHAMP.roster}명을 모두 꺾었다 — 칭호 '${CHAMP.rosterTitle}' · ${fmtMoney(CHAMP.rosterMoney)} · 명성 +${CHAMP.rosterFame}`); }
  else if (won && able(o.opp) && B.list.some(x => x.id === o.opp) && !B.done) lines.push(`도전자 명부 ${B.n}/${B.list.length}`);
}
// 도전자 명부: the league's top eight now, each beaten as champion this reign
export function rosterBoard(c) {
  const d = c.d, R = reign(d), list = c.rankList().filter(e => e.id !== 'player' && able(e.id)).slice(0, CHAMP.roster).map(e => ({ id: e.id, name: CHARACTERS[e.id].name, beat: !!R.beat[e.id] }));
  const n = list.filter(x => x.beat).length;
  return { list, n, done: list.length >= CHAMP.roster && n >= list.length };
}
export function nextMilestone(d) { const n = d.flags.defenses || 0; return CHAMP.milestones.find(x => x.n > n) || null; }
// the town's goal line while the belt is yours and nothing is booked
export function champGoal(c, contenderName) {
  const d = c.d, R = reign(d), M = nextMilestone(d);
  return `챔피언 · 방어 ${d.flags.defenses || 0}회` + (M ? ` (${M.n}회: '${M.title}')` : '') + ` · 위상 ${Math.round(R.prestige)}` + (contenderName ? ` · 1위 도전자 ${contenderName}` : '');   // (the HUD adds where to go)
}
// the #1 contender calls you out in the lobby every few days (WorldScene), when nothing else is booked
export function callOutDue(c, contender) {
  const d = c.d;
  if (!d.flags.champion || d.contract || d.rivalCall || !contender || !CHARACTERS[contender]) return null;
  const R = reign(d);
  return dayIndex(d) - R.callOut >= CHAMP.callOutGap ? contender : null;
}
const CALL = [
  ['벨트 잘 어울리네. 근데 그거, 잠깐 빌려 간 거라는 거 알지?', '사장한테 말해 뒀다. 다음 방어전 상대는 나야.'],
  ['요즘 방어전 상대가 시시하더라. 진짜 도전자가 왔다.', '이틀 뒤. 도망치지 마라, 챔피언.'],
  ['관중들이 누굴 보러 오는지 생각해 봤어? 벨트야. 네가 아니라.', '그 벨트, 이제 내 허리에 맞춰 볼 차례다.'],
];
export function callOutCine(W, id, offer, R) {
  const c = W.c, x = W.player.x, s = t => ({ who: id, text: t, expr: 'fierce' }), L = pick(CALL);
  let booked = null;
  const steps = [{ bars: 1 }, { spawn: id, x: x - 240, face: 1 }, { walk: id, to: x - 50, speed: 150 }, { face: 'me', dir: id },
    { say: [s(L[0]), s(L[1]),
      { prompt: `방어전 · 1위 도전자 ${CHARACTERS[id].name} · 벨트 위상 ${Math.round(R.prestige)}`, choice: [
        { label: `방어전을 잡는다 (${offer.day}일 · ${fmtMoney(offer.reward)})`, act: () => { booked = c.accept(offer); } },
        { label: '지금은 아니다', act: () => {} },
      ] }] },
    { when: () => !!booked, say: [s('좋아. 그날 벨트 닦아 놓고 와라.')] },
    { when: () => !booked, say: [{ who: id, text: '피하는 거냐? 며칠 뒤에 또 오지.', expr: 'smug' }] },
    { walk: id, to: x - 320, speed: 140 }, { bars: 0 }];
  return { steps, onEnd: () => { if (booked) W.toast(`방어전 예약: ${CHARACTERS[id].name} · ${offer.day}일`, '#ffd65a'); } };
}
