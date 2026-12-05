// 2026-12-06: 고동's second finisher, 염경일격. Once he has been three falls behind (once, even if the gap closes), and once
// more inside the last 30 s if he is two or more behind, he spends all his energy, leaps and drives his fist into the mat:
// fire out of the whole ring, every foe on it caught, their stun gauge gone, a strong down. Nothing stops him while he does
// it. Run: node tests/yeom1206.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B, ATTACKS } from '../src/data/balance.js';
import { startAttack } from '../src/combat/CharacterController.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { LOOKS } from '../src/data/looks.js';
import { SHIP_MATCH } from '../src/world/leviathan.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };

// the tenth floor's real iron man; 고동 driven by nothing but this (dummy), the player human
function iron(seed = 4, ai = false) {
  const c = Career.create(1, { name: '등대', style: 'all', look: LOOKS.rookie }); c.d.level = 16;
  const W = Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, input: { label: a => a } }, player: { x: 600 }, npcs: [] });
  const cfg = W.matchConfig('ship', { key: 'godong', step: 0, kind: 'ship', opp: SHIP_MATCH.godong.opp });
  Object.assign(cfg, { seed, skipIntro: true, entrances: { short: 0, only: [] } });
  if (!ai) cfg.entrants[1] = Object.assign({}, cfg.entrants[1], { ctrl: 'dummy' });
  const m = new MatchManager(cfg);
  step(m, 30);
  const [h, g] = m.fighters, ar = m.arena, S = m.special;
  return { m, h, g, ar, S, U: S.unyield };
}
const place = (m, h, g, ar, dx = 150) => { for (const f of [h, g]) { if (f.rag) f.dropRag(); f.side = 'in'; f.y = ar.matY; f.vx = f.vy = 0; f.ground = true; f.set('IDLE', { force: true }); } g.x = ar.mid; h.x = ar.mid - dx; h.face = 1; g.face = -1; };
const evs = (m, names) => { const E = {}; for (const k of names) m.on(k, e => (E[k] = E[k] || []).push(e)); return E; };

{ // two behind early: nothing; three behind: he goes at once, with all his energy
  const { m, h, g, ar, S } = iron();
  const E = evs(m, ['yeomWind', 'yeomLeap', 'yeomSlam', 'yeomBurn', 'yeomEnd']);
  place(m, h, g, ar);
  S.score[h.team] = 2; S.score[g.team] = 0; g.fin = 37;
  step(m, 60);
  check(!E.yeomWind && !g.yeom, 'two falls behind with minutes left: no 염경일격');
  S.score[h.team] = 3; step(m, 2);
  check(E.yeomWind && g.yeom && g.fin === 0 && E.yeomWind[0].spent === 37 && g.unstoppable, 'three behind: 염경일격 at once, all 37 energy spent, nothing can stop him now', JSON.stringify({ fin: g.fin, sp: E.yeomWind && E.yeomWind[0].spent }));
  // the crouch, the leap, the fall
  const y0 = g.y; let top = g.y;
  for (let i = 0; i < 120 && !E.yeomSlam; i++) { step(m); top = Math.min(top, g.y); }
  check(E.yeomLeap && y0 - top > 60 && E.yeomSlam, `he leaps (${Math.round(y0 - top)} px up) and lands fist first`);
  step(m, 30);
  check(E.yeomBurn && h.st === 'DOWN' && h.strongDown && h.stun === 0, 'the player on the ring is caught: stun gauge gone, a strong down', JSON.stringify({ st: h.st, sd: h.strongDown, stun: h.stun }));
  for (let i = 0; i < 120 && g.yeom; i++) step(m);
  check(!g.yeom && !g.unstoppable && E.yeomEnd && g.yeomA === 'used', 'he gets up from the mat; it is spent');
  // three behind again later: not twice
  step(m, 60 * 10); S.score[h.team] = 4; step(m, 60 * 3);
  check(E.yeomWind.length === 1, 'the three-falls one only once a match');
}
{ // three behind, then back to two before he could use it: it still comes
  const { m, h, g, ar, S } = iron(6);
  const E = evs(m, ['yeomWind', 'yeomBurn']);
  place(m, h, g, ar);
  g.set('DOWN', { force: true }); g.downClock = 0; g.downTime = 3;   // lying there when the third fall goes against him
  S.score[h.team] = 3; S.score[g.team] = 0; step(m, 2);
  check(g.yeomA === 'due' && !g.yeom, 'three behind while he lies on the mat: due, waiting');
  S.score[g.team] = 1; step(m, 2);
  g.set('IDLE', { force: true }); step(m, 2);
  check(E.yeomWind && E.yeomWind.length === 1, 'back to two behind, but it had been three: on his feet, he goes');
}
{ // nothing stops it: a dropkick, a running attack, a grab, a finisher, a chair
  const { m, h, g, ar, S } = iron(8);
  place(m, h, g, ar, 40);
  S.score[h.team] = 3; S.score[g.team] = 0; step(m, 2);
  check(g.yeom, 'he starts it with the player right in front of him');
  const hp = g.hp;
  h.face = 1; startAttack(h, ATTACKS[h.char.air] || ATTACKS.dropkick); h.vy = -200; h.ground = false; h.vx = 200;
  for (let i = 0; i < 20; i++) step(m);
  h.set('IDLE', { force: true }); h.x = g.x - 30; h.y = ar.matY; h.ground = true; h.vx = h.vy = 0;
  h.running = true; startAttack(h, ATTACKS[h.char.run] || ATTACKS.lariat); step(m, 16);
  h.set('IDLE', { force: true }); h.x = g.x - 30; h.intent.grab = true; step(m); h.intent.grab = false; step(m, 4);
  h.set('IDLE', { force: true }); h.fin = B.finMax; h.x = g.x - 34; h.intent.fin = true; step(m); h.intent.fin = false; step(m, 10);
  check(g.hp === hp && g.st === 'ATTACK' && g.yeom && !g.link && !g.rag, 'a dropkick, a running attack, a grab and a finisher all go through nothing: he is not hurt, not moved, not held', JSON.stringify({ st: g.st, hp: g.hp - hp, link: !!g.link }));
  let slammed = false; m.on('yeomSlam', () => { slammed = true; });
  for (let i = 0; i < 120 && !slammed; i++) step(m);
  check(slammed, 'and the fist still comes down');
}
{ // everyone on the ring: in the air, rolling, getting up; not the one outside
  const { m, h, g, ar, S } = iron(10);
  place(m, h, g, ar, 120);
  S.score[h.team] = 3; S.score[g.team] = 0; step(m, 2);
  const U = S.unyield;
  for (let i = 0; i < 120 && g.yeom.phase !== 'slam'; i++) { if (g.yeom.phase === 'air' && h.ground) { h.set('JUMP', { force: true }); h.vy = -330; h.ground = false; } step(m); }
  step(m, 30);
  check(h.st === 'DOWN' && h.strongDown && h.stun === 0, 'jumping as the fist comes down does not get you out of it', h.st);
  void U;
  const r2 = iron(12); place(r2.m, r2.h, r2.g, r2.ar, 150);
  r2.h.side = 'out'; r2.h.x = r2.ar.ropeL - 60; r2.h.y = r2.ar.floorY;
  r2.S.score[r2.h.team] = 3; r2.S.score[r2.g.team] = 0; step(r2.m, 2);
  check(!r2.g.yeom, 'with the player outside the ring he waits for them to come back in');
  r2.h.side = 'in'; r2.h.x = r2.ar.mid - 150; r2.h.y = r2.ar.matY; r2.h.set('IDLE', { force: true }); r2.h.inv = 2; r2.h.protect = 2;
  for (let i = 0; i < 240 && r2.h.st !== 'DOWN'; i++) step(r2.m);
  check(r2.h.st === 'DOWN' && r2.h.strongDown, 'back in, even with the get-up invincibility on: caught');
}
{ // the last 30 s: two behind, once more; once only
  const { m, h, g, ar, S } = iron(14);
  const E = evs(m, ['yeomWind']);
  place(m, h, g, ar);
  S.score[h.team] = 3; S.score[g.team] = 0; step(m, 2);
  for (let i = 0; i < 300 && g.yeom; i++) step(m);
  check(E.yeomWind.length === 1, 'the first one (three behind)');
  S.score[g.team] = 1;   // two behind now
  step(m, 60 * 10);
  check(E.yeomWind.length === 1, 'two behind with minutes left: not again');
  m.clock = S.iron - B.yeomLateAt - .5; step(m, 20);
  check(E.yeomWind.length === 1, 'not before the last 30 s');
  for (const f of [h, g]) { if (f.rag) f.dropRag(); f.set('IDLE', { force: true }); f.side = 'in'; f.y = ar.matY; f.ground = true; }
  m.clock = S.iron - B.yeomLateAt + 1; step(m, 2);
  check(E.yeomWind.length === 2 && g.yeomB === 'used', 'inside the last 30 s, two behind: 염경일격 once more');
  for (let i = 0; i < 300 && g.yeom; i++) step(m);
  for (const f of [h, g]) { if (f.rag) f.dropRag(); f.set('IDLE', { force: true }); }
  step(m, 60 * 10);
  check(E.yeomWind.length === 2, 'and no third');
}
{ // the late one alone (never three behind), and the computer really uses it in a match
  const { m, h, g, ar, S } = iron(16, true);
  const E = evs(m, ['yeomWind', 'yeomSlam']);
  place(m, h, g, ar, 200);
  S.score[h.team] = 2; S.score[g.team] = 0; m.clock = S.iron - 25;
  h.ctrl = 'human';
  for (let i = 0; i < 60 * 6 && !E.yeomSlam; i++) step(m);
  check(E.yeomWind && E.yeomWind[0].key === 'B' && E.yeomSlam, 'never three behind, two behind with 25 s left: the computer 고동 goes for it and lands it', JSON.stringify({ w: !!E.yeomWind, s: !!E.yeomSlam }));
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
