// 2026-12-05 (second list): the ladder's 다리 잡아채기 costs energy, is a real grip-then-pull, and L kicks free in time;
// 묵해's theatre goes dark more often. Run: node tests/ladder1205.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { LOOKS } from '../src/data/looks.js';
import { SHIP_MATCH } from '../src/world/leviathan.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };
const press = (m, f, k) => { f.intent[k] = true; step(m); f.intent[k] = false; };

// the human on the floor (or below on the ladder), the other one up it
function ladder(o = {}) {
  const m = new MatchManager({ mode: 'single', special: 'ladder', arena: 'hall', seed: o.seed ?? 7, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'taesan', ctrl: o.foeAi ? 'ai' : 'human', difficulty: o.lv || 'expert' }] });
  step(m, 20);
  const [h, v] = m.fighters, S = m.special, L = S.ladder;
  L.state = 'open'; L.k = 1;
  v.x = L.x + 30; S.ladderClimb(v); v.climb.p = o.vp ?? .4; S.place(v);
  if (o.below) { h.x = L.x - 30; S.ladderClimb(h); h.climb.p = o.below; S.place(h); }
  else { h.x = L.x - 34; h.face = 1; }
  h.fin = o.fin ?? 40;
  const ev = {}; for (const k of ['legPullReach', 'legPullGrip', 'legPull', 'pullDown', 'legPullKick', 'legPullNoEnergy', 'legPullRevFail']) m.on(k, e => { (ev[k] = ev[k] || []).push(e); });
  return { m, h, v, S, L, ev };
}

{ // from the floor: the arms go up, the hand grips, then the pull; energy spent
  const { m, h, v, S, ev } = ladder();
  press(m, h, 'grab');
  check(h.st === 'ATTACK' && h.atk && h.atk.def.id === 'legPull' && v.climb && v.climb.yank, 'K by the ladder: the reach for the leg starts (no instant pull)', JSON.stringify({ st: h.st, atk: h.atk && h.atk.def.id }));
  check(Math.abs(h.fin - (40 - B.legPullCost)) < .5, `it costs ${B.legPullCost} energy`, `${h.fin}`);
  step(m, Math.round(B.legPullGrip * 60) + 2);
  check((ev.legPullGrip || []).length === 1 && v.st === 'LADDER' && v.climb.tug > 0, 'the hand grips the leg: still on the ladder, the leg pulled straight');
  const p0 = v.climb.p; v.intent.up = true; step(m, 10); v.intent.up = false;
  check(v.climb && v.climb.p === p0, 'a held leg cannot climb on');
  step(m, Math.round((B.legPullAt - B.legPullGrip) * 60));
  check((ev.pullDown || []).length === 1 && v.st === 'DOWN' && !v.climb, 'then the pull: off the ladder and down', JSON.stringify({ st: v.st }));
  void S;
}
{ // not enough energy: nothing happens but the warning
  const { m, h, v, ev } = ladder({ fin: B.legPullCost - 1 });
  press(m, h, 'grab'); step(m, 40);
  check(v.st === 'LADDER' && !v.climb.yank && (ev.legPullNoEnergy || []).length === 1 && h.fin === B.legPullCost - 1, `under ${B.legPullCost} energy: no grab, a warning`);
}
{ // L in time: the climber kicks the hand away, the one pulling goes down, the climber stays
  const { m, h, v, ev } = ladder();
  press(m, h, 'grab');
  step(m, Math.round((B.legPullRevFrom + .1) * 60));
  press(m, v, 'dodge');
  check((ev.legPullKick || []).length === 1 && v.st === 'LADDER' && !v.climb.yank, 'L in the window: kicked free, still on the ladder');
  step(m, 6);
  check(h.st === 'HITSTUN' || h.st === 'DOWN', 'the one pulling takes the boot and goes down', h.st);
  press(m, h, 'grab');
  check(!v.climb.yank, `and cannot take the same leg again for ${B.legPullImm} s`);
}
{ // L too early: that was the one try, the pull goes through
  const { m, h, v, ev } = ladder();
  press(m, h, 'grab');
  press(m, v, 'dodge');   // before the hand is even on the leg
  step(m, 10); press(m, v, 'dodge');
  step(m, Math.round(B.legPullAt * 60) + 4);
  check((ev.legPullRevFail || []).length === 1 && (ev.legPullKick || []).length === 0 && v.st === 'DOWN', 'L too early: one try only, pulled off anyway', JSON.stringify({ fail: (ev.legPullRevFail || []).length, st: v.st }));
}
{ // on the ladder: the one below takes the leg above (energy), the same grip and the same kick back
  const { m, h, v, ev } = ladder({ vp: .85, below: .45 });
  press(m, h, 'grab');
  check(v.climb.yank && h.climb.yanking && Math.abs(h.fin - (40 - B.legPullCost)) < .5, 'below on the ladder: K takes the leg above, energy spent');
  step(m, Math.round((B.legPullRevFrom + .08) * 60)); press(m, v, 'dodge'); step(m, 4);
  check((ev.legPullKick || []).length === 1 && v.st === 'LADDER' && !h.climb, 'kicked free: the one below comes off the ladder instead', JSON.stringify({ hs: h.st, vs: v.st }));
}
{ // the computer up the ladder kicks free some of the time (expert more than easy)
  const rate = lv => { let k = 0; for (let s = 0; s < 30; s++) { const { m, h, ev } = ladder({ foeAi: true, lv, seed: 100 + s }); press(m, h, 'grab'); step(m, 50); if ((ev.legPullKick || []).length) k++; } return k; };
  const e = rate('expert'), z = rate('easy');
  check(e > z && e > 3 && e < 27, `the computer kicks free: expert ${e}/30, easy ${z}/30`);
}
{ // 묵해: the lights go out from early on and keep going out
  const c = Career.create(1, { name: '등대', style: 'all', look: LOOKS.rookie }); c.d.level = 16;
  const W = Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, input: { label: a => a } }, player: { x: 600 }, npcs: [] });
  const cfg = W.matchConfig('ship', { key: 'mukhae', step: 0, kind: 'ship', opp: SHIP_MATCH.mukhae.opp });
  const at = cfg.events.filter(e => e.kind === 'lightsOut').map(e => e.at);
  check(at[0] <= 20 && at.filter(t => t < 90).length >= 4 && at[1] - at[0] <= 20, `묵해's theatre goes dark at ${at.slice(0, 5).join(', ')} … s (was 34, 82)`);
  cfg.entrants[0] = Object.assign({}, cfg.entrants[0], { ctrl: 'ai', difficulty: 'hard' });
  const m = new MatchManager(Object.assign(cfg, { seed: 3, skipIntro: true, entrances: { short: 0, only: [] } }));
  let n = 0; m.on('lightsOut', () => n++);
  for (let i = 0; i < 60 * 60 && m.phase !== 'end'; i++) step(m);
  check(n >= Math.min(3, at.filter(t => t <= m.clock).length) && n === at.filter(t => t <= m.clock).length, `in a real match every one of them goes off (${n} by ${m.clock.toFixed(0)} s)`);
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
