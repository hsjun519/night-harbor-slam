// 2026-12-06: 고동's second finisher, 염경일격. Once at a moment drawn for the match between 1:40 and 1:10 left (whatever the
// score; it was 'three falls behind' until later the same day), and once more inside the last 30 s if he is two or more
// behind, he spends all his energy, leaps and drives his fist into the mat:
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
// to its moment: just past the drawn time left (U.yeomLeft)
// (a jump of the clock past 1:30 wakes 불굴 as the clock would have, long before, so 염경일격 need not wait out its banner)
const due = (m, S, dt = .1) => {
  const g = m.fighters[1];
  if (!g.unyield && S.unyield.yeomLeft - dt <= B.unyieldAt) { S.unyield.wake(g); g.wokeAt = -99; }
  m.clock = S.iron - S.unyield.yeomLeft + dt;
};
const evs = (m, names) => { const E = {}; for (const k of names) m.on(k, e => (E[k] = E[k] || []).push(e)); return E; };

{ // the moment: drawn per match between 1:40 and 1:10 left, the same for the same seed
  const L = [3, 5, 7, 9, 11, 13, 15, 17].map(sd => iron(sd).U.yeomLeft);
  check(L.every(t => t >= B.yeomClockMin && t <= B.yeomClockMax) && new Set(L.map(t => Math.round(t))).size >= 4, `drawn between ${B.yeomClockMax} and ${B.yeomClockMin} s left: ${L.map(t => Math.round(t)).join(', ')}`);
  check(iron(5).U.yeomLeft === iron(5).U.yeomLeft, 'the same match seed, the same moment (both sides of an online match)');
}
{ // three behind with minutes left: nothing now; at its moment he goes at once, whatever the score, with all his energy
  const { m, h, g, ar, S, U } = iron();
  const E = evs(m, ['yeomWind', 'yeomLeap', 'yeomSlam', 'yeomBurn', 'yeomEnd']);
  place(m, h, g, ar);
  S.score[h.team] = 3; S.score[g.team] = 0;
  step(m, 60);
  check(!E.yeomWind && !g.yeom, 'three falls behind with minutes left: no 염경일격 (that rule is gone)');
  S.score[h.team] = 0; S.score[g.team] = 2;   // and now he is ahead
  U.yeomLeft = 80; m.clock = S.iron - 85; step(m, 60 * 3);   // 불굴 has woken (its energy in), its banner gone
  check(!E.yeomWind && g.unyield, 'at 1:22 left with it drawn for 1:20: not yet');
  place(m, h, g, ar);   // (his 불굴 slam in those 3 s may have rocked the player back)
  g.fin = 37; due(m, S); step(m, 2);
  check(E.yeomWind && g.yeom && g.fin === 0 && E.yeomWind[0].spent === 37 && g.unstoppable && E.yeomWind[0].key === 'A', 'at 1:20, two falls ahead: 염경일격 at once, all 37 energy spent, nothing can stop him now', JSON.stringify({ fin: g.fin, sp: E.yeomWind && E.yeomWind[0].spent }));
  // the crouch, the leap, the fall
  const y0 = g.y; let top = g.y;
  for (let i = 0; i < 120 && !E.yeomSlam; i++) { step(m); top = Math.min(top, g.y); }
  check(E.yeomLeap && y0 - top > 60 && E.yeomSlam, `he leaps (${Math.round(y0 - top)} px up) and lands fist first`);
  step(m, 30);
  check(E.yeomBurn && h.st === 'DOWN' && h.strongDown && h.stun === 0, 'the player on the ring is caught: stun gauge gone, a strong down', JSON.stringify({ st: h.st, sd: h.strongDown, stun: h.stun }));
  for (let i = 0; i < 120 && g.yeom; i++) step(m);
  check(!g.yeom && !g.unstoppable && E.yeomEnd && g.yeomA === 'used', 'he gets up from the mat; it is spent');
  for (const f of [h, g]) { if (f.rag) f.dropRag(); f.set('IDLE', { force: true }); }
  step(m, 60 * 10);
  check(E.yeomWind.length === 1, 'that one only once a match');
}
{ // with 불굴's awakening (1:30): never on screen together
  const r = iron(20), E = evs(r.m, ['yeomWind', 'yeomEnd', 'unyieldAwake']);
  place(r.m, r.h, r.g, r.ar, 150);
  r.U.yeomLeft = 90.2; r.m.clock = r.S.iron - 90.3;
  let woke = -1, wind = -1, end = -1;
  for (let i = 0; i < 60 * 8; i++) { step(r.m); if (E.yeomWind && wind < 0) wind = i; if (E.yeomEnd && end < 0) end = i; if (E.unyieldAwake && woke < 0) woke = i; }
  check(wind >= 0 && end > wind && woke >= end, `염경일격 at 1:30.2, 불굴 due at 1:30: the strike first, the awakening once he is up (frames ${wind}, ${end}, ${woke})`);
  const q = iron(22), E2 = evs(q.m, ['yeomWind', 'unyieldAwake']);
  place(q.m, q.h, q.g, q.ar, 150);
  q.U.yeomLeft = 89.4; q.m.clock = q.S.iron - 90.05;
  let w2 = -1, k2 = -1;
  for (let i = 0; i < 60 * 8; i++) { step(q.m); if (E2.unyieldAwake && w2 < 0) w2 = i; if (E2.yeomWind && k2 < 0) k2 = i; }
  check(w2 >= 0 && k2 > w2 && (k2 - w2) / 60 >= B.yeomAfterWake - .05, `woken first (1:30), 염경일격 due at 1:29.4: it waits out the awakening's banner (${((k2 - w2) / 60).toFixed(2)} s)`);
}
{ // due but held back (he lies on the mat) past 1:30: 불굴 wakes all the same; 염경일격 when he is up, after its banner
  const r = iron(24), E = evs(r.m, ['yeomWind', 'unyieldAwake']);
  place(r.m, r.h, r.g, r.ar, 150);
  r.U.yeomLeft = 95; r.m.clock = r.S.iron - 96;
  r.g.set('DOWN', { force: true }); r.g.downClock = 0; r.g.downTime = 99;
  for (let i = 0; i < 60 * 9.5; i++) { step(r.m); if (r.g.st !== 'DOWN') r.g.set('DOWN', { force: true }); }
  check(r.g.yeomA === 'due' && E.unyieldAwake && !E.yeomWind, 'down from 1:36 to 1:26: 염경일격 due, waiting; 불굴 woke at 1:30 anyway');
  r.g.set('IDLE', { force: true }); step(r.m, 2);
  check(E.yeomWind && E.yeomWind.length === 1, 'up after the banner: he goes at once');
}
{ // its moment comes while he lies on the mat: it waits for him to stand
  const { m, h, g, ar, S } = iron(6);
  const E = evs(m, ['yeomWind', 'yeomBurn']);
  place(m, h, g, ar);
  g.set('DOWN', { force: true }); g.downClock = 0; g.downTime = 3;
  due(m, S); step(m, 2);
  check(g.yeomA === 'due' && !g.yeom, 'down on the mat at its moment: due, waiting');
  g.set('IDLE', { force: true }); step(m, 2);
  check(E.yeomWind && E.yeomWind.length === 1, 'on his feet, he goes');
}
{ // nothing stops it: a dropkick, a running attack, a grab, a finisher, a chair
  const { m, h, g, ar, S } = iron(8);
  place(m, h, g, ar, 40);
  due(m, S); step(m, 2);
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
  due(m, S); step(m, 2);
  const U = S.unyield;
  for (let i = 0; i < 120 && g.yeom.phase !== 'slam'; i++) { if (g.yeom.phase === 'air' && h.ground) { h.set('JUMP', { force: true }); h.vy = -330; h.ground = false; } step(m); }
  step(m, 30);
  check(h.st === 'DOWN' && h.strongDown && h.stun === 0, 'jumping as the fist comes down does not get you out of it', h.st);
  void U;
  const r2 = iron(12); place(r2.m, r2.h, r2.g, r2.ar, 150);
  r2.h.side = 'out'; r2.h.x = r2.ar.ropeL - 60; r2.h.y = r2.ar.floorY;
  due(r2.m, r2.S); step(r2.m, 2);
  check(!r2.g.yeom, 'with the player outside the ring he waits for them to come back in');
  r2.h.side = 'in'; r2.h.x = r2.ar.mid - 150; r2.h.y = r2.ar.matY; r2.h.set('IDLE', { force: true }); r2.h.inv = 2; r2.h.protect = 2;
  for (let i = 0; i < 240 && r2.h.st !== 'DOWN'; i++) step(r2.m);
  check(r2.h.st === 'DOWN' && r2.h.strongDown, 'back in, even with the get-up invincibility on: caught');
}
{ // the last 30 s: two behind, once more; once only
  const { m, h, g, ar, S } = iron(14);
  const E = evs(m, ['yeomWind']);
  place(m, h, g, ar);
  S.unyield.yeomLeft = 95; due(m, S); step(m, 2);
  for (let i = 0; i < 300 && g.yeom; i++) step(m);
  check(E.yeomWind.length === 1, 'the first one, at its moment');
  S.score[h.team] = 2; S.score[g.team] = 0;   // two behind now
  for (const f of [h, g]) { if (f.rag) f.dropRag(); f.set('IDLE', { force: true }); }
  step(m, 60 * 10);
  check(E.yeomWind.length === 1, 'two behind with a minute left: not again');
  m.clock = S.iron - B.yeomLateAt - .5; step(m, 20);
  check(E.yeomWind.length === 1, 'not before the last 30 s');
  for (const f of [h, g]) { if (f.rag) f.dropRag(); f.set('IDLE', { force: true }); f.side = 'in'; f.y = ar.matY; f.ground = true; }
  m.clock = S.iron - B.yeomLateAt + 1;
  for (let i = 0; i < 90 && E.yeomWind.length < 2; i++) step(m);   // (a 불굴 strike of his own may be ending)
  check(E.yeomWind.length === 2 && g.yeomB === 'used', 'inside the last 30 s, two behind: 염경일격 once more');
  for (let i = 0; i < 300 && g.yeom; i++) step(m);
  for (const f of [h, g]) { if (f.rag) f.dropRag(); f.set('IDLE', { force: true }); }
  step(m, 60 * 10);
  check(E.yeomWind.length === 2, 'and no third');
}
{ // the computer 고동 in a real match: the clock runs into its moment, he goes for it and lands it
  const { m, h, g, ar, S } = iron(16, true);
  const E = evs(m, ['yeomWind', 'yeomSlam']);
  place(m, h, g, ar, 200);
  m.clock = S.iron - S.unyield.yeomLeft - 1;
  h.ctrl = 'human';
  for (let i = 0; i < 60 * 8 && !E.yeomSlam; i++) step(m);
  check(E.yeomWind && E.yeomWind[0].key === 'A' && E.yeomSlam && Math.abs((S.iron - m.clock) - S.unyield.yeomLeft) < 6, 'the clock running: at its moment the computer 고동 goes for it and lands it', JSON.stringify({ w: !!E.yeomWind, s: !!E.yeomSlam, left: S.iron - m.clock, at: S.unyield.yeomLeft }));
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
