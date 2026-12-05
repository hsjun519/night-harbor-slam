// 2026-12-05 requests: the finisher's wider catch, 해무's crew (the boss down ends it), 쇄파 at the open edge (no punching
// across the flood, no running off a torn rope, the swing round and the whip into the sea), 고동's geyser (a foe lying or
// lingering outside the ring is thrown back in). Run: node tests/ship1205.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { matchStep } from '../src/world/leviathan.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };
const put = (m, f, x, side = 'in') => { const ar = m.arena; if (f.rag) f.dropRag(); f.side = side; f.x = x; f.y = side === 'in' ? ar.matY : ar.floorY; f.ground = true; f.vx = f.vy = 0; f.set('IDLE', { force: true }); };

// ---- the finisher's catch: a grab finisher's lunge takes a reeling foe further off than it used to (40 px past the run)
{
  const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 3, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'taesan', ctrl: 'dummy' }] });
  step(m, 20);
  const [a, v] = m.fighters;
  m.combat.rollCrit = () => false;
  check(a.finisher.type === 'grab', 'the rookie\'s finisher is a grab (lunge)');
  put(m, a, m.arena.mid - 60); put(m, v, a.x + 122);
  a.face = 1; v.face = -1;
  m.combat.stagger(v, 4, null);
  let hit = false, miss = null; m.on('finisherHit', e => { if (e.f === a) hit = true; }); m.on('finisherMiss', e => { miss = e.why; });
  a.fin = B.finMax; a.intent.fin = true; step(m); a.intent.fin = false;
  for (let i = 0; i < 90 && !hit && !miss; i++) step(m);
  check(hit && !miss, 'a lunge reaches a reeling foe 122 px off (it whiffed at 112 before)', JSON.stringify({ hit, miss, dx: v.x - a.x }));
  check(B.finLungeFront > 40 && B.finLeapHalf > 38, 'the lunge and the dive catch further than before');
}

// ---- 해무: the boss down ends the match, whoever of the crew is in or still to come
{
  const M = matchStep('haemu', 0);
  check(M.bossDownWins && M.crew && M.crew.k < .6 && M.crew.hp < .55, '해무\'s match: the boss down wins it, the crew weaker and later than before');
  const mk = bdw => new MatchManager({ mode: 'single', arena: 'hall', seed: 5, skipIntro: true, bossDownWins: bdw, entrants: [{ char: 'rookie', ctrl: 'human', team: 0 }, { char: 'haemu', ctrl: 'dummy', team: 1, boss: true }, { char: 'owsailor', ctrl: 'dummy', team: 1, late: 999 }] });
  for (const bdw of [1, 0]) {
    const m = mk(bdw), [h, b] = m.fighters;
    step(m, 20);
    m.combat.damage(b, 9999, 0, h, {});
    step(m, 30);
    if (bdw) check(m.phase === 'end' && m.result && m.result.winner === h, '해무 KO: the player wins at once, the crew still waiting', JSON.stringify({ phase: m.phase, st: b.st }));
    else check(m.phase !== 'end' && m.fighters.length === 3, 'without the rule (other gang matches): the last one waiting still runs in');
  }
}

// ---- 쇄파's wave match
const wv = (foeCtrl = 'dummy', seed = 6) => {
  const m = new MatchManager({ mode: 'single', special: 'wave', waveSide: 'R', arena: 'ship6', seed, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'whiteivory', ctrl: foeCtrl, difficulty: 'expert', boss: true }] });
  const [h, v] = m.fighters, ar = m.arena, W = m.special.wave;
  h.x = ar.mid - 80; v.x = ar.mid + 40; W.breakRope(); W.water = 1; W.nextTilt = 1e9; step(m, 3);
  return { m, h, v, ar, W };
};
{ // from the crates in front of the ring nobody reaches the one on the mat (and he could not answer)
  const { m, h, v, W } = wv();
  put(m, v, m.arena.mid); v.hp = v.maxHp;
  if (h.rag) h.dropRag();
  h.side = 'out'; h.x = v.x + 10; h.y = W.top(h.x) - 2; h.ground = false; h.laneAt = m.time; h.vx = h.vy = 0; h.set('IDLE', { force: true }); step(m, 4);
  check(h.onLane, 'the player stands on the crates in front of the ring');
  const hp = v.hp;
  for (let i = 0; i < 12; i++) { h.face = 1; h.intent.atk = true; step(m); h.intent.atk = false; step(m, 8); h.face = -1; h.intent.atk = true; step(m); h.intent.atk = false; step(m, 8); }
  check(v.hp === hp, 'punches from the crates do not reach 쇄파 on the mat', `${hp} -> ${v.hp}`);
}
{ // the computer never runs at a rope the wave tore away, nor goes into the sea by itself
  let bad = 0, selfFall = 0;
  for (let s = 0; s < 3; s++) {
    const { m, h, v, ar } = wv('ai', 40 + s);
    let whipped = -9; m.on('whip', e => { if (e.v === v) whipped = m.time; });
    m.on('edgeFall', e => { if (e.f === v && m.time - whipped > 2.5 && v.lastHitBy == null) selfFall++; });
    put(m, h, ar.mid - 120); put(m, v, ar.ropeR - 160);
    for (let i = 0; i < 60 * 25; i++) { step(m); if (v.ai && v.ai.goal && v.ai.goal.name === 'ropeRun' && !v.ai.goal.go && h.x < v.x) bad++; v.lastHitBy = null; if (h.hp < h.maxHp * .5) h.hp = h.maxHp; }
  }
  check(bad === 0, 'no rope run toward the torn-off rope', `${bad} frames`);
  check(selfFall === 0, '쇄파 does not walk or run into the sea by himself', `${selfFall}`);
}
{ // 쇄파 holding someone with his back to the water swings them round and whips them into it
  const { m, h, v, ar, W } = wv('ai', 9);
  put(m, v, ar.ropeR - 140); put(m, h, v.x - 30);
  v.face = -1; h.face = 1;
  m.combat.stagger(h, 2, v);
  let swung = false, whip = false, sea = false;
  m.on('waveSwing', e => { if (e.f === v) swung = true; }); m.on('whip', e => { if (e.a === v) whip = true; }); m.on('overEdge', e => { if (e.f === h) sea = true; });
  check(m.grapple.beginHold(v, h, 'front') && v.face === -1, '쇄파 holds the player, his back to the open edge');
  for (let i = 0; i < 60 * 5 && !sea; i++) { h.intent.mx = 0; step(m); }
  check(swung && v.face === W.dir || sea, 'he swings them round to face the water (휘돌리기)', JSON.stringify({ swung, face: v.face }));
  check(whip && sea, 'and whips them over the open edge into the sea', JSON.stringify({ whip, sea, hx: Math.round(h.x), edge: Math.round(W.edgeX()) }));
}

// ---- 고동's geyser in the iron man
const iron = () => {
  const G = matchStep('godong', 0);
  const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 8, skipIntro: true, iron: 300, rules: G.rules, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'godong', ctrl: 'dummy', boss: true }] });
  step(m, 20);
  return { m, h: m.fighters[0], g: m.fighters[1], ar: m.arena };
};
{ // lying on the floor outside: a glow under them, then the column throws them back over the ropes onto the mat
  const { m, h, g, ar } = iron();
  put(m, g, ar.mid); put(m, h, ar.ropeR + 70, 'out');
  h.downClock = 4; h.set('DOWN', { force: true });   // lying there
  let warn = null, thrown = false; m.on('geyserWarn', e => { if (e.v === h) warn = m.clock; }); m.on('geyserThrow', e => { if (e.v === h) thrown = true; });
  for (let i = 0; i < 60 * 3 && !thrown; i++) step(m);
  check(warn != null && thrown, 'downed outside: the warning, then the geyser throws them up', JSON.stringify({ warn, thrown }));
  const hp = h.hp; void hp;
  for (let i = 0; i < 60 * 2.5 && h.side !== 'in'; i++) step(m);
  check(h.side === 'in' && h.x > ar.ropeL && h.x < ar.ropeR, 'and they come down inside the ring', JSON.stringify({ side: h.side, x: Math.round(h.x) }));
}
{ // standing about outside long enough: the same
  const { m, h, g, ar } = iron();
  put(m, g, ar.mid); put(m, h, ar.ropeL - 80, 'out');
  let thrownAt = null; m.on('geyserThrow', e => { if (e.v === h) thrownAt = m.time; });
  const t0 = m.time;
  for (let i = 0; i < 60 * (B.geyserStand + 2) && thrownAt == null; i++) step(m);
  check(thrownAt != null && thrownAt - t0 >= B.geyserStand, `standing outside ${B.geyserStand} s: thrown back in too`, JSON.stringify({ dt: thrownAt && thrownAt - t0 }));
  for (let i = 0; i < 60 * 2.5 && h.side !== 'in'; i++) step(m);
  check(h.side === 'in', 'back on the mat');
}
{ // inside the ring nothing happens; nor for 고동 himself out there
  const { m, h, g, ar } = iron();
  put(m, h, ar.mid); put(m, g, ar.ropeR + 70, 'out');
  let any = false; m.on('geyserWarn', () => { any = true; });
  step(m, 60 * (B.geyserStand + 1));
  check(!any, 'no geyser for the one in the ring, none for 고동 outside');
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
