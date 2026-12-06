// 2026-12-06, after play: "고동 counters the running J far too much; countering even the plain J is too much (blocking is
// fine); kicking out of a pin is too hard, ease it a little". 고동 blocks the J strikes (no counter, no parry), reads a
// running J less; a person pinned needs pinPersonK of the kick-out, and a boss's pin on a person grips with pinBossK of
// his boss weight. Run: node tests/ease1206.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { LOOKS } from '../src/data/looks.js';
import { SHIP_MATCH } from '../src/world/leviathan.js';
import { CHARACTERS } from '../src/data/characters.js';
import { holdStrength } from '../src/combat/Mash.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };
function ship(key, seed, o = {}) {
  const c = Career.create(1, { name: '등대', style: o.style || 'power', look: LOOKS.rookie }); c.d.level = 16;
  const W = Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, input: { label: a => a } }, player: { x: 600 }, npcs: [] });
  const cfg = W.matchConfig('ship', { key, step: 0, kind: 'ship', opp: SHIP_MATCH[key].opp });
  Object.assign(cfg, { seed, skipIntro: true, entrances: { short: 0, only: [] }, special: null });
  if (o.dummy) cfg.entrants[1] = Object.assign({}, cfg.entrants[1], { ctrl: 'dummy' });
  const m = new MatchManager(cfg); step(m, 30);
  return m;
}
// the player keeps throwing J strikes at him from close (the whole chain), for s seconds
function jabAt(key, seed, s = 20) {
  const m = ship(key, seed), [h, g] = m.fighters, ar = m.arena, I = h.intent, T = { swings: 0, counter: 0, parry: 0, block: 0, hit: 0 };
  m.on('counter', e => { if (e.f === g) T.counter++; }); m.on('parry', e => { if (e.v === g) T.parry++; });
  m.on('block', e => { if (e.v === g) T.block++; }); m.on('hit', e => { if (e.v === g) T.hit++; });
  for (let i = 0; i < 60 * s && m.phase === 'fight'; i++) {
    I.atk = I.grab = I.dodge = false; I.mx = 0;
    h.hp = h.maxHp; g.hp = g.maxHp; g.stun = g.maxStun; h.stun = h.maxStun; g.fin = Math.max(g.fin, 40);
    if (h.side !== 'in' || g.side !== 'in' || h.st === 'DOWN' || g.st === 'DOWN') { if (i % 120 === 0) { for (const f of [h, g]) { if (f.rag) f.dropRag(); f.side = 'in'; f.y = ar.matY; f.ground = true; f.vx = 0; f.set('IDLE', { force: true }); } h.x = ar.mid - 60; g.x = ar.mid + 10; } step(m); continue; }
    const d = g.x - h.x; h.face = Math.sign(d) || 1;
    if (Math.abs(d) > 46) I.mx = Math.sign(d);
    else if ((h.fsm.is('IDLE', 'MOVE') || (h.st === 'ATTACK' && h.atk && h.atk.chain >= 0 && h.atk.t > .12)) && i % 9 === 0) { I.atk = true; T.swings++; }
    step(m);
  }
  return T;
}

{ // 고동 and the J strikes: blocked (or taken), never countered, never parried back
  const T = { swings: 0, counter: 0, parry: 0, block: 0, hit: 0 };
  for (const sd of [1, 2, 3, 4, 5, 6]) { const r = jabAt('godong', 200 + sd, 30); for (const k in T) T[k] += r[k]; }
  check(T.swings > 200 && T.counter === 0 && T.parry === 0 && T.block > 0 && T.hit > 0, `${T.swings} J strikes at 고동: ${T.counter} countered, ${T.parry} parried, ${T.block} blocked, ${T.hit} landed`, JSON.stringify(T));
  check(CHARACTERS.godong.ai.chainCounter === 0 && CHARACTERS.simyeon.ai.chainCounter == null, 'only 고동 is set so (the others as they were)');
}
{ // a running attack: he reads it less than before (.65 -> .25) and his energy counter for it is weaker
  check(CHARACTERS.godong.ai.runRead <= .25 && CHARACTERS.godong.ai.runCounter < 1, `runRead ${CHARACTERS.godong.ai.runRead}, runCounter ${CHARACTERS.godong.ai.runCounter}`);
}
{ // the pin: what a person needs to kick out, and a boss's grip on them
  const m = ship('godong', 9, { dummy: true }), [h, g] = m.fighters, ar = m.arena;
  for (const f of [h, g]) { if (f.rag) f.dropRag(); f.side = 'in'; f.y = ar.matY; f.ground = true; }
  h.x = ar.mid; g.x = ar.mid - 34; h.set('DOWN', { force: true }); h.pinTries = 0;
  m.startPin(g, h, {});
  const need = m.pin.need; m.breakPin('let');
  h.ctrl = 'ai'; g.set('IDLE', { force: true }); g.x = ar.mid - 34; h.set('DOWN', { force: true }); h.pinTries = 0; m.startPin(g, h, {});
  const needAi = m.pin.need; m.breakPin('let'); h.ctrl = 'human';
  check(Math.abs(need - needAi * B.pinPersonK) < .01, `a person pinned needs ${B.pinPersonK} of it (${need.toFixed(1)} against ${needAi.toFixed(1)} for the computer)`);
  const S = holdStrength(g, h, { pin: true }), Sh = holdStrength(g, h, {}), Sai = holdStrength(g, Object.assign({}, h, { ctrl: 'ai' }), { pin: true });
  check(S < Sh && Math.abs(Sh - S - B.mashBoss * (1 - B.pinBossK)) < 1e-9 && Sai === Sh, `고동's pin on a person grips less than his other holds (${S.toFixed(2)} against ${Sh.toFixed(2)}); on the computer as before`);
}
{ // after his big move with heavy damage, a person mashing 7-8 a second who takes .35 s to see a key change gets out mostly
  let out = 0, N = 8;
  for (let s = 0; s < N; s++) {
    const m = ship('godong', 60 + s, { dummy: true }), [h, g] = m.fighters, ar = m.arena, I = h.intent;
    for (const f of [h, g]) { if (f.rag) f.dropRag(); f.side = 'in'; f.y = ar.matY; f.ground = true; }
    h.x = ar.mid; g.x = ar.mid - 34; h.hp = h.maxHp * .3; h.dmgTaken = h.maxHp * .7; h.dmgLog = [m.time - 1, h.maxHp * .25]; h.bigAt = m.time;
    h.set('DOWN', { force: true }); h.downClock = 0; h.downTime = 5; m.startPin(g, h, {});
    const p = m.pin, seen = []; let t = 0, acc = 0;
    for (let i = 0; i < 60 * 4 && m.pin; i++) {
      I.atk = I.grab = I.dodge = false;
      acc += 1 / 60; if (acc >= 1 / 7.5) { acc -= 1 / 7.5; const ago = seen.find(x => t - x[0] <= .35); I[(ago ? ago[1] : h.mash && h.mash.key) || 'atk'] = true; }
      seen.push([t, (h.mash && h.mash.key) || 'atk']); while (seen.length > 2 && t - seen[1][0] > .35) seen.shift();
      step(m); t += 1 / 60;
    }
    if (p.kick >= p.need) out++;
  }
  check(out >= N * .6, `고동's pin after a big move, 70% of health gone: out ${out}/${N} (before this: none at this pace)`);
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
