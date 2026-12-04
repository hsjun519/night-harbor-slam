// After the belt (2026-12-04, play feedback: "after becoming champion the office always offers the same wrestler, and
// there is little reason to keep wrestling"): the champion's offers (a non-title bout, an open challenge, a stipulation,
// from the league's top and away from the last faces met), the #1 contender (never the one who just had a shot; a
// non-title loss names one), 벨트 위상 and the royalty, defenses 3/5/10, 도전자 명부, the lobby call-out, the goal line.
// Run: node tests/champion.mjs
import { Save } from '../src/core/SaveManager.js';
import { LOOKS } from '../src/data/looks.js';
import { CHARACTERS } from '../src/data/characters.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { CHAMP, reign, noteOpp, champPool, contenderOf, royaltyK, champDay, champAfter, rosterBoard, nextMilestone, champGoal, callOutDue, callOutCine } from '../src/world/champion.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
for (const k of ['save3', 'save3.chk']) Save.del(k);
const toasts = [];
const world = c => { const W = Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, audio: { sfx() {} } }, player: { x: 600 }, cines: [], npcs: [] }); W.toast = t => toasts.push(t); W.playCine = s => W.cines.push(s); return W; };
const result = (won, extra = {}) => ({ won, draw: false, result: { how: 'ko', ...extra }, human: {} });
// a champion on day 10 of season 1, nothing booked
function champ(day = 10) {
  const c = Career.create(3, { name: '검증', style: 'all', look: LOOKS.rookie }), d = c.d;
  d.day = day; d.flags.metBoss = 1; d.flags.champion = true; d.flags.champDay = day; d.champ = null; d.contract = null;
  d.flags.rankPts = 999; d.fame = 70;
  reign(d); champDay(c, []);   // the reign starts on the first morning
  return c;
}
const others = c => c.rankList().filter(e => e.id !== 'player');
const top8 = c => others(c).filter(e => CHARACTERS[e.id] && !CHARACTERS[e.id].thug && !CHARACTERS[e.id].dummy).slice(0, 8).map(e => e.id);

// ---- the office as champion ----
{
  const c = champ(), d = c.d, O = c.makeOffers(), cid = c.contender;
  const nt = O.find(o => o.nonTitle), op = O.find(o => o.open), st = O.find(o => o.kind === 'stip'), df = O.find(o => o.defense);
  check(!!nt && nt.opp !== cid, 'champion: a non-title bout, not against the #1 contender', nt && nt.opp);
  check(!!op && op.oppName === '???' && op.kind === 'challenge' && CHARACTERS[op.opp], 'champion: an open challenge, the name hidden', op && op.oppName);
  check(!!st, 'champion: a stipulation match');
  check(!!df && df.opp === cid && df.title && df.desc.includes('1위 도전자'), 'champion: the defense is against the #1 contender', df && df.opp + ' vs ' + cid);
  const ids = [nt, op, st].filter(Boolean).map(o => o.opp);
  check(new Set(ids).size === ids.length, 'champion: three different faces in the office', ids.join(','));
  check(ids.every(id => top8(c).includes(id) || others(c).some(e => e.id === id)), 'champion: all from the league');
  check(nt.desc.includes('1위 도전자가 된다'), 'champion: the non-title bout says what a loss means');
  // a week in the office: the faces change (each day the non-title bout is played, so it goes to the recent list)
  const seen = new Set(), ntSeen = new Set();
  for (let k = 0; k < 7; k++) {
    d.day = 11 + k; d.offers = []; d.offersDay = 0;
    const L = c.makeOffers().filter(o => !o.defense && !o.title);
    L.forEach(o => seen.add(o.opp)); const n = L.find(o => o.nonTitle); if (n) { ntSeen.add(n.opp); noteOpp(d, n.opp); }
  }
  check(seen.size >= 6, 'champion: a week of offers shows at least six different wrestlers', [...seen].join(','));
  check(ntSeen.size >= 4, 'champion: the non-title bout rotates (recent faces go to the back)', [...ntSeen].join(','));
}

// ---- the pool and the contender ----
{
  const c = champ(), d = c.d, L = others(c);
  const P0 = champPool(c, L);
  noteOpp(d, P0[0].id);
  const P1 = champPool(c, L);
  check(P1[P1.length - 1].id === P0[0].id, 'pool: the face just met goes to the back', P1.map(e => e.id).join(','));
  check(P1.length <= CHAMP.pool, 'pool: the league top eight');
  noteOpp(d, 'galchi');   // a thug is never in the list
  check(!(d.recentOpp || []).includes('galchi'), 'pool: thugs are not counted as recent faces');
  // the contender: the best-ranked who has not had a shot this week
  const first = contenderOf(c, L);
  check(first === L.find(e => CHARACTERS[e.id] && !CHARACTERS[e.id].thug).id, 'contender: the best-ranked by default', first);
  const R = reign(d); R.defOpps.push({ id: first, at: c.dayIndex });
  const second = contenderOf(c, L);
  check(second && second !== first, 'contender: not the one who just had a shot', second);
  d.day += CHAMP.rest;
  check(contenderOf(c, L) === first, 'contender: back in line after a week', contenderOf(c, L));
  // a non-title loss names the contender
  d.day = 10; R.defOpps = [];
  const pick = L.find((e, i) => i > 4 && CHARACTERS[e.id] && !CHARACTERS[e.id].thug).id, lines = [];
  const p0 = R.prestige;
  champAfter(c, { opp: pick, oppName: CHARACTERS[pick].name, nonTitle: 1 }, false, false, lines);
  check(contenderOf(c, L) === pick && c.contender === pick, 'non-title loss: that wrestler is the #1 contender', c.contender + ' / ' + pick);
  check(R.prestige === p0 - CHAMP.nonTitleLoss && lines.some(l => l.includes('1위 도전자가 됐다')), 'non-title loss: the belt loses standing, the line says it', lines.join(' | '));
  d.offers = []; d.offersDay = 0; d.day = 12;
  const df = c.makeOffers().find(o => o.defense);
  check(df && df.opp === pick, 'non-title loss: the next defense is against them', df && df.opp);
  const nt2 = c.makeOffers().find(o => o.nonTitle);
  check(nt2 && nt2.opp !== pick, 'non-title loss: the contender is not offered a non-title bout', nt2 && nt2.opp);
}

// ---- defenses through the career: prestige, milestones, the royalty ----
{
  const c = champ(), d = c.d, R = reign(d), M0 = d.money, T0 = (d.honors || []).length;
  check(R.prestige === CHAMP.prestige0, 'reign: starts at the base standing', R.prestige);
  const defend = (hype, won = true) => {
    d.offers = []; d.offersDay = 0; d.contract = null;
    const o = c.defenseOffer(c.contender), bout = c.accept(o);
    return { bout, out: c.applyResult('official', result(won, { hype }), { offer: bout }) };
  };
  const a = defend(80), g1 = CHAMP.defGain + CHAMP.freshGain + CHAMP.hotGain;
  check(d.flags.defenses === 1 && R.prestige === CHAMP.prestige0 + g1, 'defense: a new face in a hot match raises the standing the most', R.prestige);
  check(a.out.lines.some(l => l.includes('벨트 위상 +' + g1) && l.includes('새 도전자') && l.includes('뜨거운 경기')), 'defense: the result says why', a.out.lines.join(' | '));
  check(R.defOpps.length === 1 && R.defOpps[0].id === a.bout.opp, 'defense: the challenger is noted (no shot again this week)');
  check(c.contender !== a.bout.opp, 'defense: the next #1 contender is somebody else', c.contender);
  const k1 = royaltyK(d);
  d.day += 1; defend(20); d.day += 1;
  const b = defend(20);
  check(d.flags.defenses === 3, 'defense: three defenses', d.flags.defenses);
  check((d.honors || []).length === T0 + 1 && (d.honors || [])[(d.honors || []).length - 1].name === CHAMP.milestones[0].title, 'milestone 3: the title', (d.honors || []).map(t => t.name).join(','));
  check(b.out.lines.some(l => l.includes('방어 3회 달성')), 'milestone 3: the line', b.out.lines.join(' | '));
  check(R.roy === CHAMP.milestones[0].roy && royaltyK(d) > k1, 'milestone 3: a better royalty contract', royaltyK(d) + ' > ' + k1);
  check(d.money - M0 >= CHAMP.milestones[0].money, 'milestone 3: the money', d.money - M0);
  check(nextMilestone(d) && nextMilestone(d).n === 5, 'milestone: the next is five');
  for (let k = 0; k < 2; k++) { d.day += 1; defend(20); }
  check(R.milestone === 5 && (d.honors || []).some(t => t.name === CHAMP.milestones[1].title), 'milestone 5: the title');
  for (let k = 0; k < 5; k++) { d.day += 1; defend(20); }
  check(R.milestone === 10 && (d.honors || []).some(t => t.name === CHAMP.milestones[2].title) && !nextMilestone(d), 'milestone 10: the last title', R.milestone);
  check(R.prestige <= 100, 'reign: the standing tops out at 100', R.prestige);
  check(d.titles.length === 0, 'honours are kept apart from the belts (the slot card counts belts)', d.titles.map(t => t.name).join(','));
  // a lost defense ends the reign; the next belt starts a new one
  d.day += 1; defend(20, false);
  check(!d.flags.champion, 'a lost defense: the belt goes');
  d.flags.champion = true; d.day += 2; d.flags.champDay = d.day; champDay(c, []);
  check(reign(d).prestige === CHAMP.prestige0 && reign(d).milestone === 0 && !Object.keys(reign(d).beat).length, 'a new belt: a new reign', JSON.stringify(reign(d)).slice(0, 120));
}

// ---- the morning: the royalty follows the standing, weeks without a defense wear it down ----
{
  const c = champ(), d = c.d, R = reign(d);
  R.prestige = 20; let m0 = d.money; d.slot = 3; c.nextDay(true); const low = d.money - m0;
  R.prestige = 90; m0 = d.money; c.nextDay(true); const high = d.money - m0;
  check(high > low * 1.5, 'royalty: a standing belt pays more', low + ' → ' + high);
  R.idleAt = c.dayIndex; R.prestige = 60;
  const msgs = [];
  for (let k = 0; k < CHAMP.idleDays; k++) { d.day++; champDay(c, msgs); }
  check(R.prestige === 60 && !msgs.length, 'idle: no loss inside the grace days', R.prestige);
  d.day++; champDay(c, msgs);
  check(R.prestige === 60 - CHAMP.idleLoss && msgs.some(m => m.includes('벨트 위상이 떨어졌다')), 'idle: the standing falls after the grace days', msgs.join(' | '));
  const nd = c.nextDay(true);
  check(nd.some(m => m.includes('챔피언 굿즈 로열티') && m.includes('벨트 위상')), 'idle: the morning says the royalty and the standing', nd.join(' | '));
}

// ---- the open challenge and 도전자 명부 ----
{
  const c = champ(), d = c.d, R = reign(d), lines = [], f0 = d.fame, p0 = R.prestige;
  const op = c.makeOffers().find(o => o.open);
  champAfter(c, op, true, false, lines);
  check(R.prestige === p0 + CHAMP.openGain && d.fame === f0 + 4 && lines.some(l => l.includes('오픈 챌린지 승리')), 'open challenge: a win raises fame and the standing', lines.join(' | '));
  check(!lines.some(l => l.includes('???')), 'open challenge: the result never says ???');
  const B0 = rosterBoard(c);
  check(B0.list.length === CHAMP.roster && B0.list.every(x => CHARACTERS[x.id]), 'roster: the league top eight', B0.list.map(x => x.id).join(','));
  const M0 = d.money; let L2 = [];
  for (const x of B0.list) { L2 = []; champAfter(c, { opp: x.id, oppName: x.name }, true, false, L2); }
  check(rosterBoard(c).done && R.roster === 1, 'roster: done after all eight');
  check((d.honors || []).some(t => t.name === CHAMP.rosterTitle) && d.money - M0 >= CHAMP.rosterMoney && L2.some(l => l.includes('도전자 명부 완성')), 'roster: the title, the money, the line', L2.join(' | '));
  const T = (d.honors || []).length; champAfter(c, { opp: B0.list[0].id, oppName: B0.list[0].name }, true, false, []);
  check((d.honors || []).length === T, 'roster: only once a reign');
}

// ---- the lobby call-out and the goal line ----
{
  const c = champ(), d = c.d, R = reign(d), cid = c.contender;
  check(!callOutDue(c, cid), 'call-out: not on the day the belt is won');
  d.day += CHAMP.callOutGap;
  check(callOutDue(c, cid) === cid, 'call-out: the #1 contender comes after a few days', callOutDue(c, cid));
  d.contract = { opp: 'x' };
  check(!callOutDue(c, cid), 'call-out: not with a match booked');
  d.contract = null; d.flags.champion = false;
  check(!callOutDue(c, cid), 'call-out: only the champion');
  d.flags.champion = true;
  const W = world(c), CO = callOutCine(W, cid, c.defenseOffer(cid), R);
  const says = CO.steps.flatMap(s => s.say || []), Q = says.find(s => s.choice);
  check(says.filter(s => s.who === cid && s.text).length >= 2, 'call-out: the contender talks');
  check(Q && Q.prompt.includes(CHARACTERS[cid].name) && Q.prompt.includes('벨트 위상'), 'call-out: the prompt names them and the standing', Q && Q.prompt);
  Q.choice[0].act(); CO.onEnd();
  check(d.contract && d.contract.defense && d.contract.opp === cid, 'call-out: taking it books the defense', JSON.stringify(d.contract || {}).slice(0, 100));
  check(toasts.some(t => t.includes('방어전 예약')), 'call-out: a toast says when');
  const ob = W.objective();
  check(ob.text.includes(c.titleVenue.name) && !ob.text.includes('챔피언 ·'), 'call-out: then the goal line points at the title venue', ob.text);
  d.contract = null;
  const g = W.objective();
  check(g.text.includes('챔피언 · 방어') && g.text.includes('위상') && g.text.includes(CHARACTERS[c.contender].name) && g.col === '#ffd65a', 'goal line: the champion has a line of their own', g.text);
  check(champGoal(c, null).includes("(3회: '단단한 챔피언')"), 'goal line: the next milestone', champGoal(c, null));
  // the lobby entry sets the day it happened (no second call-out the next day)
  R.callOut = -99; W.cines = []; W.endBusy = false;
  const due = callOutDue(c, c.contender);
  check(!!due, 'call-out: due again once the last one is old');
}

// ---- an old save (no reign, no recent list) ----
{
  const c = champ(), d = c.d; delete d.reign; delete d.recentOpp;
  let ok = true; try { c.makeOffers(); champDay(c, []); champAfter(c, { opp: others(c)[0].id }, true, false, []); rosterBoard(c); } catch (e) { ok = false; console.log(e); }
  check(ok && reign(d).prestige === CHAMP.prestige0, 'old save: a champion without the new fields works');
}

console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
