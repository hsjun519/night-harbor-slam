// 2026-12-06: the developer's test page (?dev): every LEVIATHAN gate match from a career made on the spot, never saved.
// Run: node tests/devlab.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { SHIP_MATCH } from '../src/world/leviathan.js';
import { STYLE_BASE, STAT_GROWTH } from '../src/world/CareerManager.js';
import { Save } from '../src/core/SaveManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { devMatches, devConfig, devCareer, devDefaults, devArrival, devZero, devStatText, devResultText, devKit, devPools } from '../src/scenes/DevLab.js';
import { AUX_DEFAULT } from '../src/data/auxMoves.js';
import { SYNERGY } from '../src/data/synergy.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const game = { settings: { entrance: 1 }, input: { label: a => a } };
const S0 = () => Object.assign(devDefaults(), { talk: 0, entrance: 0 });

{ // the list: every gate match, both matches of the two-match ones, in floor order
  const L = devMatches(), want = Object.values(SHIP_MATCH).reduce((n, M) => n + (M.steps ? M.steps.length : 1), 0);
  check(L.length === want && L.every((m, i) => !i || L[i - 1].floor <= m.floor), `${L.length} matches, floor by floor`);
  check(['baegan:0', 'baegan:1', 'mukhae', 'simyeonEx', 'simyeon:0', 'simyeon:1', 'godong'].every(id => L.some(m => m.id === id)), 'the two-match ones twice, 심연\'s exhibition on its own');
}
{ // each one builds as its gate builds it and plays
  let bad = [];
  for (const m of devMatches()) {
    try {
      const cfg = devConfig(Object.assign(S0(), { match: m.id }), game), M = new MatchManager(cfg);
      for (let i = 0; i < 400; i++) M.update(1 / 60);
      const foe = M.fighters[1];
      if (!foe || foe.char.id !== m.opp || !cfg.boss) bad.push(m.id + ':foe');
      if (m.id === 'simyeon:0' && !(M.rules.cage)) bad.push(m.id + ':cage');
      if (m.id === 'simyeon:1' && cfg.special !== 'deck') bad.push(m.id + ':deck');
      if (m.id === 'godong' && !(cfg.iron && cfg.bossPhases)) bad.push(m.id + ':iron');
      if (m.id === 'mukhae' && !cfg.events.some(e => e.kind === 'lightsOut')) bad.push(m.id + ':lights');
    } catch (e) { bad.push(m.id + ': ' + e.message); }
  }
  check(!bad.length, 'every match: the real config (cage, deck, iron man, lights out), 400 frames without an error', bad.join(', '));
}
{ // the stats: the slider levels are the fighter's
  const S = Object.assign(S0(), { match: 'godong', style: 'power', level: 12, lv: devZero(20) });
  const cfg = devConfig(S, game), me = cfg.entrants[0], base = STYLE_BASE.power.stats;
  check(Math.abs(me.stats.hp - (base.hp + 20 * STAT_GROWTH.hp[0])) < .01 && Math.abs(me.stats.atk - base.atk * (1 + 20 * STAT_GROWTH.atk[0])) < 1e-9, 'all at 20: health and base attack grown by 20 levels', `${me.stats.hp} ${me.stats.atk}`);
  check(me.char.style === 'power' && me.char.finisher === STYLE_BASE.power.finisher, 'the style\'s moves and finisher');
  const front = devCareer(S).d.moves.front;
  const low = devCareer(Object.assign({}, S, { level: 3 })).d.moves.front;
  check(front.q && front.e && front.r && !low.q, 'level 12: the Q, E and R grab slots are open and filled (none at level 3)', JSON.stringify(front));
  const one = devConfig(Object.assign({}, S, { match: 'jeokgap' }), game), M = new MatchManager(one); for (let i = 0; i < 30; i++) M.update(1 / 60);
  check(Math.abs(M.fighters[0].maxHp - one.entrants[0].stats.hp * (B.hpScale || 1)) < 1, 'and in a plain one-on-one', `${M.fighters[0].maxHp}`);
  const zero = devConfig(Object.assign(S0(), { lv: devZero(0), style: 'all' }), game).entrants[0];
  check(zero.stats.hp === STYLE_BASE.all.stats.hp, 'all at 0: the style\'s base');
  const t = devStatText(devCareer(S).stats);
  check(Object.keys(STAT_GROWTH).every(k => typeof t[k] === 'string' && t[k].length), 'the panel has a value for each stat');
}
{ // the options on top
  const hard = devConfig(Object.assign(S0(), { match: 'godong', ai: 'hard', fin: 60 }), game);
  check(hard.entrants[1].difficulty === 'hard' && hard.entrants[0].fin === 60, 'the AI and the energy at the bell');
  const auto = devConfig(Object.assign(S0(), { match: 'f1', season: 2 }), game);
  check(auto.entrants[1].difficulty === SHIP_MATCH.f1.lv[1], 'AI 원래대로: the gate\'s own by season');
  const quiet = devConfig(Object.assign(S0(), { match: 'godong' }), game), loud = devConfig(Object.assign(S0(), { match: 'godong', talk: 1, entrance: 1 }), game);
  check(!quiet.preTalk && !quiet.entrances && loud.entrances, 'the talk and the entrances only when asked for');
  const ex = devConfig(Object.assign(S0(), { match: 'simyeonEx' }), game);
  check(ex.exhibition && ex.entrances && ex.entrances.only[0] === 'simyeon', '심연\'s exhibition keeps his walk out');
}
{ // the moves: the style's own kit by default, every slot can be set, the I slots and the 시너지
  const def = devConfig(Object.assign(S0(), { style: 'tech', level: 16 }), game).entrants[0];
  check(def.aux.join() === AUX_DEFAULT.tech.join() && def.synergies.length === Object.keys(SYNERGY).length && def.char.finisher === 'anchor', "by default: the style's two 보조 기술, every 시너지, its finisher", JSON.stringify({ aux: def.aux, syn: def.synergies.length, fin: def.char.finisher }));
  const kit = devKit('all');
  Object.assign(kit, { catch: 'spinebuster', counter: 'armDrag', fin: 'blackwave', topStand: 'topCrossbody', topDown: 'diveMoon', aux: ['wavePop', 'cutterCounter', 'ropeHang'], syn: ['whipBomb', 'suplex2'] });
  Object.assign(kit.front, { n: 'piledriver', q: 'dragonSuplex', r: 'giantSwing', fk: null });
  const hi = devConfig(Object.assign(S0(), { level: 12, kit }), game).entrants[0], ch = hi.char;
  check(ch.moves.front.n === 'piledriver' && ch.moves.front.q === 'dragonSuplex' && ch.moves.front.r === 'giantSwing' && ch.moves.front.fk === null && ch.moves.catch === 'spinebuster' && ch.moves.counter === 'armDrag', 'the grab slots, the catch and the counter as chosen', JSON.stringify(ch.moves.front));
  check(ch.finisher === 'blackwave' && ch.dive === 'diveMoon' && ch.topStand === 'topCrossbody', 'the finisher and both corner moves');
  check(hi.aux.join() === 'wavePop,cutterCounter,ropeHang' && hi.synergies.join() === 'whipBomb,suplex2', 'level 12: three I slots; the 시너지 picked');
  const lo = devConfig(Object.assign(S0(), { level: 8, kit }), game).entrants[0];
  check(lo.aux.length === 2 && lo.char.moves.front.r === null && lo.char.moves.front.q === 'dragonSuplex', 'level 8: two I slots, R + K still closed');
  const none = devConfig(Object.assign(S0(), { kit: Object.assign(devKit('all'), { aux: [null, null, null], syn: [] }) }), game).entrants[0];
  check(!none.aux.length && Array.isArray(none.synergies) && !none.synergies.length, 'none at all, if asked');
  const bad = devConfig(Object.assign(S0(), { style: 'power', kit: { front: { n: 'nope' }, fin: 'abyss', catch: 'hipToss', aux: ['ropeHang', 'ropeHang'] } }), game).entrants[0];
  check(bad.char.moves.front.n === devKit('power').front.n && bad.char.finisher === devKit("power").fin && bad.char.moves.catch === devKit('power').catch && bad.aux.join() === 'ropeHang', "a move that does not fit its slot, a ship officer's finisher, one I move twice: put right", JSON.stringify({ n: bad.char.moves.front.n, fin: bad.char.finisher, aux: bad.aux }));
  const P = devPools();
  check(P.front.includes('f5') && P.front.includes('german') && !P.fin.includes('godong') && P.fin.includes('blackwave') && P.aux.length === 4, "the lists: evolved and rear grabs in the grab slots, no officer's finisher, all four I moves");
  const M = new MatchManager(devConfig(Object.assign(S0(), { match: 'jeokgap', level: 12, kit }), game)); for (let i = 0; i < 300; i++) M.update(1 / 60);
  const me = M.fighters[0];
  check(me.char.finisher === 'blackwave' && me.auxSet && me.auxSet.has('wavePop') && me.auxSet.size === 3, 'and in the match', JSON.stringify({ fin: me.char.finisher, aux: me.auxSet && [...me.auxSet] }));
}
{ // the arrival guess, the result line, nothing saved
  const A = devArrival(10), B1 = devArrival(2);
  check(A.level === 16 && Object.values(A.lv).reduce((a, b) => a + b, 0) === 30 && B1.level === 10, 'arriving at 10F: level 16, 30 points; at 2F: level 10');
  check(devResultText({ won: true, result: { how: 'pin' }, time: 83 }) === '직전 경기: 승리 · 핀폴 · 1:23' && devResultText({ won: false, result: { how: 'forfeit', forfeit: true }, time: 5 }) === '직전 경기: 패배 · 기권 · 0:05', 'the result line');
  check(Save.get('save0') == null && Save.get('save1') == null && Save.get('save0.chk') == null, 'no save slot written');
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
