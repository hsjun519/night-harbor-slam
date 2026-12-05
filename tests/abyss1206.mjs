// 2026-12-06: 심연's 심해 낙하 in the ring goes through the mat. The head through the canvas, the body after it down under the
// ring (more damage at the bottom); a black hole stays 3 s and closes clean, lifting them back onto the mat in a strong down,
// where they can be pinned. Under the ring nobody can reach them. Outside the ring it is the old piledriver.
// Run: node tests/abyss1206.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B, ATTACKS } from '../src/data/balance.js';
import { FINISHERS, MOVES } from '../src/data/moves.js';
import { startAttack } from '../src/combat/CharacterController.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { LOOKS } from '../src/data/looks.js';
import { SHIP_MATCH } from '../src/world/leviathan.js';
import { abyssDepth } from '../src/combat/WrestlingMoveSystem.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };

function ship(stepN = 0, seed = 5, ai = false) {
  const c = Career.create(1, { name: '등대', style: 'all', look: LOOKS.rookie }); c.d.level = 16;
  const W = Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, input: { label: a => a } }, player: { x: 600 }, npcs: [] });
  const cfg = W.matchConfig('ship', { key: 'simyeon', step: stepN, kind: 'ship', opp: SHIP_MATCH.simyeon.opp });
  Object.assign(cfg, { seed, skipIntro: true, entrances: { short: 0, only: [] }, cageDrop: 0 });
  const m = new MatchManager(cfg);
  step(m, 30);
  const [me, b] = m.fighters;
  if (!ai) { b.ai = null; b.ctrl = 'dummy'; }
  return { m, me, b, ar: m.arena };
}
const face = (m, me, b, ar, x = ar.mid, side = 'in') => {
  for (const f of [me, b]) { if (f.rag) f.dropRag(); f.side = side; f.vx = f.vy = 0; f.ground = true; f.set('IDLE', { force: true }); f.y = side === 'in' ? ar.matY : ar.floorY; f.inv = 0; }
  b.x = x; me.x = x + 30; b.face = 1; me.face = -1;
};
const evs = (m, names) => { const E = {}; for (const k of names) m.on(k, e => (E[k] = E[k] || []).push(e)); return E; };

{ // the whole of it, in 심연's first match (the cage)
  const { m, me, b, ar } = ship(0);
  const E = evs(m, ['abyssBreak', 'abyssBottom', 'abyssClose', 'abyssShut', 'down']);
  face(m, me, b, ar);
  const hp0 = me.hp;
  check(m.finisher.connect(b, me, FINISHERS.abyss, false) && b.link && b.link.move.id === 'fAbyss', '심해 낙하 in the ring: the move that goes through the mat');
  let deepest = 0, legsUp = false, t = 0;
  for (let i = 0; i < 200 && !E.abyssBreak; i++) step(m);
  check(E.abyssBreak && ar.holes.length === 1, 'the head hits the mat and goes through it: a hole opens');
  const H = ar.holes[0];
  check(H && Math.abs(H.x - b.x) < H.w && H.w >= me.dims.height + 16 && Math.abs(H.x - b.x) > 10, `the hole (${H && Math.round(H.w)} px) where the head went in, in front of 심연, long enough for the body to lie in`);
  for (let i = 0; i < 60 && b.link; i++) { step(m); t += 1 / 60; deepest = Math.max(deepest, me.sinkY || 0); if (t > .12 && t < .3 && me.sinkY > 25 && me.sinkY < 50) legsUp = true; }
  check(legsUp, 'a beat stuck in it head first with the legs kicking above the mat');
  check(deepest > me.dims.height && E.abyssBottom, `then all of them goes down under the ring (${Math.round(deepest)} px), a boom at the bottom`);
  step(m, 2);
  check(me.hidden && me.abyss && me.abyss.phase === 'under' && me.st === 'DOWN' && me.strongDown, 'under the ring: out of sight, a strong down');
  const lost = hp0 - me.hp;
  check(lost >= me.maxHp * .4, `a huge blow: ${Math.round(lost)} of ${Math.round(me.maxHp)} health (${Math.round(lost / me.maxHp * 100)}%)`);
  // nobody reaches them under there
  b.set('IDLE', { force: true }); b.x = H.x - 30; b.face = 1;
  m.startPin(b, me);
  check(!m.pin && !me.grabbable, 'no pin and no pick-up while they are under the ring');
  b.set('IDLE', { force: true }); startAttack(b, ATTACKS.elbowdrop || ATTACKS[b.char.ground]); const hp1 = me.hp; step(m, 30);
  check(me.hp === hp1 && me.abyss, 'nothing that lands on the hole touches them');
  // the hole holds 3 s, black, and closes clean
  const tBreak = E.abyssBreak[0] && H;
  for (let i = 0; i < 400 && !E.abyssClose; i++) step(m);
  check(E.abyssClose && Math.abs(H.t - B.abyssHole) < .05, `the hole stays ${B.abyssHole} s, then starts to close`, H.t.toFixed(2));
  check(!me.hidden && me.abyss.phase === 'rise' && me.sinkY > 20, 'it closes lifting them back up from under the mat');
  for (let i = 0; i < 120 && !E.abyssShut; i++) step(m);
  check(E.abyssShut && !me.abyss && !me.sinkY && ar.holes.length === 0 && tBreak, 'closed clean: no hole left, they are on the mat');
  check(me.st === 'DOWN' && me.strongDown && me.downTime - me.downClock > 1, 'lying there in a strong down still');
  b.set('IDLE', { force: true }); b.x = me.x - 34;
  m.startPin(b, me);
  check(!!m.pin, 'and now they can be pinned');
}
{ // the old one off the mat: on the floor outside the ring
  const { m, me, b, ar } = ship(0, 7);
  face(m, me, b, ar, ar.ropeL - 120, 'out');
  m.finisher.connect(b, me, FINISHERS.abyss, false);
  check(b.link && b.link.move.id === 'fAbyssFloor', 'on the floor outside: the plain piledriver (심해 낙하 as it was)');
  for (let i = 0; i < 200 && b.link; i++) step(m);
  check(ar.holes.length === 0 && !me.abyss && !me.sinkY, 'no hole outside the ring');
}
{ // the collapsing deck (his second match): its own hole, the plates are not touched
  const { m, me, b, ar } = ship(1, 9);
  const D = m.special.deck;
  const T = D && D.tiles[Math.floor(D.tiles.length / 2)];
  face(m, me, b, ar, T ? (T.x0 + T.x1) / 2 - 20 : ar.mid);
  m.finisher.connect(b, me, FINISHERS.abyss, false);
  for (let i = 0; i < 200 && b.link; i++) step(m);
  check(D && ar.holes.length === 1 && D.tiles.every(q => !q.cracks && !q.hole) && me.abyss, '붕괴 갑판전: through the mat into the dark, no plate cracked by it');
  for (let i = 0; i < 300 && me.abyss; i++) step(m);
  check(!me.abyss && me.side === 'in' && me.y === ar.matY && me.st === 'DOWN', 'and back up on the ring floor, not on the lower deck');
}
{ // a reversal in its window still turns it round: no hole
  const { m, me, b, ar } = ship(0, 11);
  const E = evs(m, ['reversal']);
  face(m, me, b, ar);
  m.finisher.connect(b, me, FINISHERS.abyss, true);
  step(m, 16); me.intent.dodge = true; step(m); me.intent.dodge = false;
  step(m, 150);
  check(E.reversal && ar.holes.length === 0 && !me.abyss, 'turned round in time: no hole, nobody under the ring');
}
{ // the computer: waits at the edge looking down, goes after them the moment they are back (the collapsing deck: pins only)
  const { m, me, b, ar } = ship(1, 13, true);
  face(m, me, b, ar);
  me.ctrl = 'human';
  m.finisher.connect(b, me, FINISHERS.abyss, false);
  for (let i = 0; i < 200 && !me.abyss; i++) step(m);
  let onHole = 0, n = 0;
  for (let i = 0; i < 400 && me.abyss; i++) { step(m); const H = me.abyss && me.abyss.hole; if (H && b.st !== 'WRESTLING_MOVE') { n++; if (Math.abs(b.x - H.x) < H.w / 2) onHole++; } }
  check(n > 60 && onHole === 0, `the computer 심연 stands at the edge of the hole (${n} frames, none on it)`);
  let on = false;
  for (let i = 0; i < 90 && !on; i++) { step(m); if ((m.pin && m.pin.a === b) || (me.link && me.link.a === b)) on = true; }
  check(on, 'and is on them within 1.5 s of the floor closing (a pin or a pick-up)');
}
{ // the curve: through, stuck, gone
  check(abyssDepth(.05, 94) > 20 && abyssDepth(.2, 94) < 50 && abyssDepth(.64, 94) > 94 + 40, 'depth curve: through the canvas, a beat, then gone');
  check(MOVES.fAbyss.rel < MOVES.fAbyss.dur && MOVES.fAbyss.ev.some(e => e[1] === 'impact'), 'the move is whole');
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
