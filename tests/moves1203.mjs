// The 2026-12-03 batch: the whip loop, the catch, and (as they land) the I key, the rope hang, the rope moves, the
// corner dives and the 보조 기술 slots. Run: node tests/moves1203.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { getUpStun } from '../src/combat/StunSystem.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const blank = I => { I.mx = 0; I.up = I.down = I.downEdge = I.jump = I.atk = I.grab = I.dodge = I.fin = I.aux = false; I.slot = null; if ('sit' in I) I.sit = false; };
function match(o = {}) {
  const m = new MatchManager({ mode: 'single', arena: o.arena || 'hall', seed: o.seed || 3, skipIntro: true, entrants: [{ char: o.me || 'haneul', ctrl: 'human' }, { char: o.foe || 'dohyun', ctrl: o.foeCtrl || 'dummy', difficulty: o.diff || 'normal' }] });
  for (let i = 0; i < 30; i++) m.update(1 / 60);
  const h = m.fighters[0], v = m.fighters[1];
  if (v.ai) v.ai.behavior = o.behavior || 'idle';
  return { m, h, v, I: h.intent };
}
const run = (m, n, each) => { for (let i = 0; i < n; i++) { if (each) each(i); m.update(1 / 60); } };

// ---- the whip loop (2026-12-03: whip -> dropkick -> whip ... floored the foe again and again)
{
  const { m, h, v, I } = match();
  const ar = m.arena; h.x = ar.mid - 40; h.face = 1; v.x = h.x + 36; v.face = -1;
  m.stun.breakStun(v, h, 0, -40, 1);
  run(m, 70, () => blank(I));
  check(v.st === 'DOWN' && v.strongDown, 'the foe lies in a strong down', v.st);
  h.x = v.x - 36; h.face = 1; h.set('IDLE', { force: true });
  m.grapple.beginHold(h, v);
  run(m, 20, () => blank(I));
  const ok = m.wrestle.startFromHold(h.link, 'irishWhip');
  let whippedStun = -1, guard = -1;
  run(m, 120, () => { blank(I); if (v.st === 'WHIPPED' && whippedStun < 0) { whippedStun = v.stun; guard = v.breakGuard || 0; } });
  check(ok && whippedStun >= getUpStun(v) - .01, `a whip out of a strong down gives the stun gauge back as a get-up would (${whippedStun | 0} / ${v.maxStun | 0}, not 34%)`, `${ok} ${whippedStun}`);
  check(guard > 0, 'and the gauge cannot break again for a moment', guard);
  // even a blow that takes the whole gauge does not floor them again inside that window
  v.stun = 5; v.breakGuard = B.rebreakGuard;
  m.combat.damage(v, 3, 50, h, {});
  check(v.stun >= 1 && !v.strongDown, 'inside the window a big stun blow leaves 1, no second strong down', v.stun);
}
{
  // the whole loop with a strong dropkick: at most one strong down after the first
  const { m, h, v, I } = match({ foeCtrl: 'ai', diff: 'expert', behavior: null });
  h.stats.atk = 1.25;
  const ar = m.arena; h.x = ar.mid - 40; h.face = 1; v.x = h.x + 36; v.face = -1;
  m.stun.breakStun(v, h, 0, -40, 1);
  let strong = 0, jumpT = -1; m.on('down', e => { if (e.f === v && v.strongDown) strong++; });
  run(m, 60 * 25, i => {
    blank(I); const d = v.x - h.x;
    if (h.st === 'GRAB' && h.link && h.link.phase === 'hold') { I.mx = h.face; if (i % 3 === 0) I.grab = true; }
    else if (v.st === 'WHIPPED' && v.whip && v.whip.back) { if (Math.abs(d) < 95 && jumpT < 0 && h.ground && h.fsm.is('IDLE', 'MOVE')) { I.mx = Math.sign(d); h.running = true; I.jump = true; jumpT = 0; } }
    else if (h.fsm.is('IDLE', 'MOVE') && h.ground) { if (Math.abs(d) > 46) I.mx = Math.sign(d); else if (i % 2 === 0 && v.grabbable) I.grab = true; }
    if (jumpT >= 0) { jumpT++; if (jumpT === 3) I.atk = true; if (jumpT > 50) jumpT = -1; }
  });
  check(strong <= 1, `whip -> running dropkick against expert, 25 s: ${strong} strong downs after the first (was 2-3 in a row)`, strong);
}

// ---- the catch: an early K waits for the foe instead of shoving the air
{
  const tally = { catch: 0, shove: 0 };
  for (let seed = 1; seed <= 8; seed++) {
    const { m, h, v, I } = match({ foeCtrl: 'ai', diff: 'normal', behavior: null, seed, foe: ['dohyun', 'taesan'][seed % 2] });
    const ar = m.arena; h.x = ar.mid - 40; h.face = 1; v.x = h.x + 30; v.face = -1; h.set('IDLE', { force: true }); v.set('IDLE', { force: true });
    m.grapple.beginHold(h, v);
    let pressed = false, whipped = false, out = null;
    m.on('moveStart', e => { if (e.a === h && e.L && e.L.whipCatch) out = out || 'catch'; });
    m.on('swing', e => { if (e.f === h && e.def && e.def.id === 'shove') out = out || 'shove'; });
    run(m, 240, i => {
      if (out) return; blank(I);
      if (h.st === 'GRAB' && h.link && h.link.phase === 'hold' && !whipped) { I.mx = h.face; if (i % 3 === 0) I.grab = true; }
      if (v.st === 'WHIPPED') whipped = true;
      if (v.st === 'WHIPPED' && v.whip && v.whip.back && !pressed && Math.abs(v.x - h.x) <= 160 && h.fsm.is('IDLE', 'MOVE')) { I.grab = true; pressed = true; }
    });
    if (out) tally[out]++;
  }
  check(tally.shove === 0 && tally.catch >= 5, `K pressed 160 px early: ${tally.catch}/8 catches, ${tally.shove} shoves (it was a shove every time)`, JSON.stringify(tally));
  check(B.catchRange > 66 && B.catchEarly >= 160, `the catch reaches ${B.catchRange} px and an early press waits from ${B.catchEarly} px`);
}

// ---- the repeat penalty: 50% at the floor (was 60%), and a grapple's cuts its stun too; shown over the head
{
  const { m, h, v } = match();
  const ar = m.arena, stale = []; m.on('stale', e => stale.push(+e.k.toFixed(2)));
  const k = [];
  for (let n = 0; n < 7; n++) k.push(+m.wrestle.stale(h, 'bodySlam').toFixed(2));
  check(k[0] === 1 && k[6] === B.moveStaleMin && B.moveStaleMin === .5 && B.staleMin === .5, `the same grapple again: ${k.join(' → ')} (floor 50%)`);
  h.moveStale = {}; h.x = ar.mid - 30; h.face = 1; v.x = h.x + 30; v.face = -1; h.set('IDLE', { force: true }); v.set('IDLE', { force: true });
  h.moveStale.suplex = 3;
  m.grapple.beginHold(h, v); run(m, 10);
  m.wrestle.startFromHold(h.link, 'suplex');
  const L = h.link;
  check(L && L.stale < 1 && stale.length === 1, `a stale move is told to the screen (${stale.join()})`);
}
// ---- the tutorial teaches the Space moves; the one-time tip
{
  const { TUTORIAL } = await import('../src/scenes/Tutorial.js');
  const i = TUTORIAL.findIndex(s => s.goal === '잡고 Space로 에너지 기술');
  check(i > 0 && TUTORIAL[i].on.special && /로프 회전 킥/.test(TUTORIAL[i].say) && /어깨 메기/.test(TUTORIAL[i].say), 'the basics have a Space step (로프 회전 킥 near the ropes, 어깨 메기 in the middle)');
}

// ---- the I key (상황 기술): the dash move lives there now; K while dashing is a plain grab
{
  const dashTo = (m, h, v, I) => { for (let i = 0; i < 3; i++) { blank(I); I.mx = 1; m.update(1 / 60); } for (let i = 0; i < 3; i++) { blank(I); m.update(1 / 60); } for (let i = 0; i < 150 && Math.abs(v.x - h.x) > 54; i++) { blank(I); I.mx = 1; m.update(1 / 60); } };
  const set = o => { const r = match(o); const ar = r.m.arena; r.h.x = ar.mid - 150; r.h.face = 1; r.v.x = ar.mid + 20; r.v.face = -1; r.h.fin = 40; return r; };
  { // I: the dash move, listed first among the options while it can go
    const { m, h, v, I } = set();
    dashTo(m, h, v, I);
    const opts = m.aux.options(h);
    check(h.dash && opts[0] && opts[0].id === 'dashSig' && opts[0].ok, `dashing at a standing foe, I offers ${opts[0] && opts[0].name}`);
    let sig = 0; m.on('dashSig', () => sig++);
    blank(I); I.mx = 1; I.aux = true; m.update(1 / 60); I.aux = false;
    run(m, 30, () => blank(I));
    check(sig === 1, 'I into a standing foe while dashing = the dash move', sig);
  }
  { // K: no dash move any more, the plain grab
    const { m, h, v, I } = set();
    dashTo(m, h, v, I);
    let sig = 0; m.on('dashSig', () => sig++);
    blank(I); I.mx = 1; I.grab = true; m.update(1 / 60);
    run(m, 20, () => blank(I));
    check(sig === 0, `K while dashing is no longer the dash move (a grab or a shove: ${h.link ? 'grab' : h.st})`, sig);
  }
  { // S + I with only one option: still that one
    const { m, h, v, I } = set();
    dashTo(m, h, v, I);
    let sig = 0; m.on('dashSig', () => sig++);
    blank(I); I.mx = 1; I.down = true; I.aux = true; m.update(1 / 60);
    run(m, 20, () => blank(I));
    check(sig === 1, 'S + I with a single option takes it');
  }
  { // online: the I bit goes over the wire
    const { pack, unpack } = await import('../src/net/Lockstep.js');
    const { NET_V } = await import('../src/net/Net.js');
    const I = { mx: 1, up: false, down: true, downEdge: false, jump: false, atk: false, grab: false, dodge: false, fin: false, use: false, aux: true, slot: 'q' };
    const J = unpack(pack(I), {});
    const K = unpack(pack(Object.assign({}, I, { aux: false })), {});
    check(J.aux === true && J.down === true && J.slot === 'q' && J.mx === 1 && K.aux === false && NET_V >= 6, `the I key packs and unpacks (net version ${NET_V})`);
  }
}

{ // I pressed a little early (the foe not in reach yet): the press waits in the buffer and the dash move goes on arrival
  const { m, h, v, I } = match(); const ar = m.arena;
  h.x = ar.mid - 170; h.face = 1; v.x = ar.mid + 10; v.face = -1; h.fin = 40;
  for (let i = 0; i < 3; i++) { blank(I); I.mx = 1; m.update(1 / 60); } for (let i = 0; i < 3; i++) { blank(I); m.update(1 / 60); }
  for (let i = 0; i < 150 && Math.abs(v.x - h.x) > 95; i++) { blank(I); I.mx = 1; m.update(1 / 60); }
  const d = Math.abs(v.x - h.x) | 0;
  let sig = 0; m.on('dashSig', () => sig++);
  blank(I); I.mx = 1; I.aux = true; m.update(1 / 60);
  run(m, 30, () => { blank(I); I.mx = 1; });
  check(h.dash !== undefined && sig === 1, `I pressed ${d} px out while dashing still lands the dash move`, sig);
}

// ---- 로프에 걸기 · 로프 드롭킥 · 반동 회전 킥 (2026-12-03)
const hangFoe = (m, h, v, I, dir = 1) => {   // a staggered foe hung on the rope at `dir` (one rope or the other) by I
  const ar = m.arena;
  h.x = dir > 0 ? ar.ropeR - 150 : ar.ropeL + 150; h.face = dir; v.x = h.x + dir * 44; v.face = -dir; h.hangCd = 0;
  m.combat.stagger(v, 1.4, h); v.vx = 0;
  blank(I); I.aux = true; m.update(1 / 60);
  for (let i = 0; i < 200 && v.st !== 'ROPE_HUNG'; i++) { blank(I); m.update(1 / 60); }
  return v.st === 'ROPE_HUNG';
};
{
  const { m, h, v } = match(); const ar = m.arena, A = m.aux;
  // which rope: the one they were going for, otherwise the nearest
  v.x = ar.mid + 100; v.set('IDLE', { force: true }); v.vx = 0;
  const near = A.hangDir(v);
  v.vx = -220; const moving = A.hangDir(v);
  v.vx = 0; v.whip = { dir: -1 }; v.set('WHIPPED', { force: true }); const whipped = A.hangDir(v);
  v.ropeRun = { dir: 1, x: ar.ropeR }; v.set('ROPE', { force: true }); const rope = A.hangDir(v);
  check(near === 1 && moving === -1 && whipped === -1 && rope === 1, 'the rope: the one they were heading for, still the nearest', [near, moving, whipped, rope].join());
  // who can be hung: lying, staggering, knocked back, dashing, at the ropes; not a foe standing still
  v.set('IDLE', { force: true }); v.whip = null; v.vx = 0; v.dash = false; v.boost = 0; v.inv = 0; v.grabImm = 0;
  const still = A.hangable(v);
  v.set('MOVE', { force: true }); v.dash = true; v.vx = 280; const dashing = A.hangable(v); v.dash = false;
  m.combat.stagger(v, 1, h); const stag = A.hangable(v);
  check(!still && dashing && stag, 'hangable: a dashing or staggering foe yes, one standing still no', [still, dashing, stag].join());
  check(h.auxSet.has('ropeHang'), 'haneul (air) carries 로프에 걸기 by default', [...h.auxSet].join());
}
{
  const { m, h, v, I } = match(); const ar = m.arena;
  h.x = ar.ropeR - 150; h.face = 1; v.x = h.x + 44; v.face = -1;
  m.combat.stagger(v, 1.4, h); v.vx = 0;
  const o = m.aux.options(h).map(x => x.id);
  check(o.includes('ropeHang'), 'a staggering foe in front: I offers 로프에 걸기', o.join());
  blank(I); I.aux = true; m.update(1 / 60);
  check(h.link && h.link.move && h.link.move.id === 'ropeHang' && h.hangCd > 7.9, 'I whips them at the rope, and the 8 s cooldown starts', `${h.link && h.link.move && h.link.move.id} cd=${h.hangCd}`);
  let whipped = false, maxGap = 0, last = v.x;
  for (let i = 0; i < 200 && v.st !== 'ROPE_HUNG'; i++) { blank(I); m.update(1 / 60); if (v.st === 'WHIPPED') whipped = true; maxGap = Math.max(maxGap, Math.abs(v.x - last)); last = v.x; }
  check(v.st === 'ROPE_HUNG' && whipped && maxGap < 12 && Math.abs(v.x - (ar.ropeR - B.ropeHangIn)) < 1 && v.face === -1, 'they run to the right rope (no jump) and hang there facing in', `${v.st} whipped=${whipped} gap=${maxGap.toFixed(1)} x=${v.x | 0}`);
  // the stun gauge does not break while they hang; strikes still hurt
  const hp0 = v.hp; v.stun = 3;
  h.x = v.x - 40; h.face = 1; h.set('IDLE', { force: true });
  for (let i = 0; i < 40; i++) { blank(I); if (i % 12 === 0) I.atk = true; m.update(1 / 60); }
  check(v.st === 'ROPE_HUNG' && v.stun >= 1 && v.hp < hp0, 'strikes on a hung foe hurt but the stun gauge holds', `${v.st} stun=${v.stun.toFixed(1)} hp ${hp0 | 0}->${v.hp | 0}`);
  // three seconds from the moment they were on the rope, then free
  const t0 = v.ropeHung.t;
  run(m, Math.round((B.ropeHangTime - t0 - .15) * 60), () => blank(I));
  const still = v.st === 'ROPE_HUNG';
  run(m, 24, () => blank(I));
  check(still && v.st !== 'ROPE_HUNG', `hung ${B.ropeHangTime} s, then free`, `${still} ${v.st}`);
  // not again for 5 s, whatever state they are in; then again
  m.combat.stagger(v, 1, h); v.inv = 0; v.grabImm = 0;
  const again = m.aux.hangable(v);
  v.hangImm = 0; const later = m.aux.hangable(v);
  check(!again && later, 'the same foe cannot be hung again for 5 s', `${again} ${later}`);
  // and the cooldown says why
  h.hangCd = 4; h.set('IDLE', { force: true }); h.x = v.x - 40; h.face = sgn0(v.x - h.x);
  const op = m.aux.options(h).find(x => x.id === 'ropeHang');
  check(op && !op.ok && /초 뒤에 다시/.test(op.why), 'on cooldown: the HUD says how long', op && op.why);
}
function sgn0(x) { return x < 0 ? -1 : 1; }
{
  // a foe lying down is hauled up first and then whipped
  const { m, h, v, I } = match(); const ar = m.arena;
  h.x = ar.mid + 40; h.face = 1; v.x = h.x + 40; v.face = -1;
  m.stun.breakStun(v, h, 0, -40, 1); run(m, 80, () => blank(I));
  v.strongDown = false; v.inv = 0; v.grabImm = 0;
  h.x = v.x - 40; h.face = 1; h.set('IDLE', { force: true });
  const ok = v.st === 'DOWN' && m.aux.options(h).some(x => x.id === 'ropeHang');
  blank(I); I.aux = true; m.update(1 / 60);
  const parts = h.link && h.link.parts && h.link.parts.join();
  for (let i = 0; i < 260 && v.st !== 'ROPE_HUNG'; i++) { blank(I); m.update(1 / 60); }
  check(ok && parts === 'liftUp,ropeHang' && v.st === 'ROPE_HUNG', 'a downed foe: hauled up, then onto the rope', `${ok} ${parts} ${v.st}`);
}
{
  // the rope dropkick: run at the hung foe, J, over the top rope with them
  const { m, h, v, I } = match(); const ar = m.arena;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  h.x = v.x - 230; h.face = 1; h.set('IDLE', { force: true }); h.hangCd = 0;
  let hit = null; m.on('ropeDropkickHit', e => { hit = e; });
  for (let i = 0; i < 3; i++) { blank(I); I.mx = 1; m.update(1 / 60); } for (let i = 0; i < 2; i++) { blank(I); m.update(1 / 60); }
  for (let i = 0; i < 90 && Math.abs(v.x - h.x) > 120; i++) { blank(I); I.mx = 1; m.update(1 / 60); }
  blank(I); I.mx = 1; I.atk = true; m.update(1 / 60);
  const def = h.atk && h.atk.def && h.atk.def.id;
  for (let i = 0; i < 120 && !(v.side === 'out' && v.st !== 'HITSTUN'); i++) { blank(I); m.update(1 / 60); }
  check(def === 'ropeDropkick' && hit && hit.over && v.side === 'out', 'running J at a hung foe: the rope dropkick takes them over the top rope', `${def} over=${hit && hit.over} side=${v.side} ${v.st}`);
  const dmg = v.dmgTaken;
  check(dmg > 10 && dmg < 40, 'the rope dropkick: a fair hit (hp 9 listed)', dmg | 0);
}
{
  // in a cage it is a strong hit and nobody goes over
  const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 3, special: 'cage', skipIntro: true, entrants: [{ char: 'haneul', ctrl: 'human' }, { char: 'dohyun', ctrl: 'dummy', difficulty: 'normal' }] });
  for (let i = 0; i < 30; i++) m.update(1 / 60);
  const h = m.fighters[0], v = m.fighters[1], I = h.intent; if (v.ai) v.ai.behavior = 'idle';
  check(hangFoe(m, h, v, I, 1), 'cage: the hang works on the cage ropes');
  h.x = v.x - 230; h.face = 1; h.set('IDLE', { force: true });
  let hit = null; m.on('ropeDropkickHit', e => { hit = e; });
  for (let i = 0; i < 3; i++) { blank(I); I.mx = 1; m.update(1 / 60); } for (let i = 0; i < 2; i++) { blank(I); m.update(1 / 60); }
  for (let i = 0; i < 90 && Math.abs(v.x - h.x) > 120; i++) { blank(I); I.mx = 1; m.update(1 / 60); }
  blank(I); I.mx = 1; I.atk = true; m.update(1 / 60);
  run(m, 120, () => blank(I));
  check(hit && !hit.over && v.side === 'in', 'cage: the rope dropkick is a strong hit, nobody goes over', `over=${hit && hit.over} side=${v.side}`);
}
{
  // 반동 회전 킥: to the far rope, back off it, the 619; the hang clock stops meanwhile
  const { m, h, v, I } = match(); const ar = m.arena;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  h.set('IDLE', { force: true }); h.x = v.x - 120; h.face = 1; h.fin = 40;
  run(m, 60, () => blank(I));   // a second of the hang gone
  const o = m.aux.options(h);
  check(o[0] && o[0].id === 'reboundKick' && o[0].ok, 'I on a hung foe: 반동 회전 킥 first', o.map(x => x.id + ':' + x.ok).join());
  const hp0 = v.hp, tHung = v.ropeHung.t;
  let start = 0, cancel = 0, sawRope = false, mv = null; m.on('reboundStart', () => start++); m.on('reboundCancel', () => cancel++);
  blank(I); I.aux = true; m.update(1 / 60);
  check(start === 1 && h.fin <= 40 - B.reboundKickCost + 1 && v.ropeHung && v.ropeHung.pause, `I: the run starts, energy ${B.reboundKickCost} spent, the hang clock stopped`, `start=${start} fin=${h.fin | 0}`);
  let t = 0, hungLong = false;
  for (let i = 0; i < 480 && !mv; i++) { blank(I); I.mx = -1; I.atk = i % 7 === 0; m.update(1 / 60); t += 1 / 60; if (h.st === 'ROPE') sawRope = true; if (h.link && h.link.move) mv = h.link.move.id; if (v.st === 'ROPE_HUNG' && t + tHung > B.ropeHangTime + .2) hungLong = true; }
  check(sawRope && mv === 'reboundKick', 'the runner bounces off the far rope and comes back into the 619 (input ignored meanwhile)', `rope=${sawRope} mv=${mv} t=${t.toFixed(2)}`);
  check(hungLong, `the foe stays hung past ${B.ropeHangTime} s while the run goes on`, `t=${t.toFixed(2)} hung at ${tHung.toFixed(2)}`);
  const rev = h.link && h.link.noReverse;
  run(m, 150, () => blank(I));
  const dmg = hp0 - v.hp;   // health points: listed 26 x grappling power x the in-ring bonus (no crit on this seed)
  check(rev && dmg > 22 && v.st !== 'ROPE_HUNG' && h.st === 'APRON', '반동 회전 킥 lands hard (no reversal) and the runner ends on the apron', `rev=${rev} dmg=${dmg | 0} v=${v.st} h=${h.st}`);
  check(cancel === 0, 'nothing cancelled it', cancel);
}
{
  // a hit on the runner ends it: the foe gets free and the energy is gone
  const { m, h, v, I } = match(); const ar = m.arena;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  h.set('IDLE', { force: true }); h.x = v.x - 120; h.face = 1; h.fin = 40;
  let cancel = 0; m.on('reboundCancel', () => cancel++);
  blank(I); I.aux = true; m.update(1 / 60);
  run(m, 20, () => blank(I));
  m.combat.launch(h, 120, -150, 2, null);   // somebody else knocks the runner down
  run(m, 3, () => blank(I));
  check(cancel === 1 && !h.autoRun && v.st !== 'ROPE_HUNG' && h.fin < 40 - B.reboundKickCost + 1, 'a hit on the runner cancels it: the foe is free, no refund', `cancel=${cancel} v=${v.st} fin=${h.fin | 0}`);
}
{
  // numbers agreed 2026-12-03
  const S = (await import('../src/data/combos.js')).SPECIALS;
  const M = (await import('../src/data/moves.js')).MOVES, AT = (await import('../src/data/balance.js')).ATTACKS;
  check(S.ropeKick === 15 && S.superGerman === 30 && M.ropeKick.hp === 20 && M.ropeKick.stun === 36 && M.superGerman.hp === 28, '로프 회전 킥 15 / hp 20 / stun 36, 슈퍼 저먼 30 / hp 28', `${S.ropeKick} ${S.superGerman} ${M.ropeKick.hp} ${M.ropeKick.stun} ${M.superGerman.hp}`);
  check(M.reboundKick.hp === 26 && M.reboundKick.stun === 45 && B.reboundKickCost === 25 && AT.ropeDropkick.hp === 9 && AT.ropeDropkick.stun === 20 && B.ropeHangCd === 8, '반동 회전 킥 25 / hp 26 / stun 45, 로프 드롭킥 hp 9 / stun 20, hang cooldown 8 s');
}
{
  // the AI uses the hang and follows it up, on the same terms
  let hangs = 0, follow = 0;
  for (const seed of [2, 5, 9]) {
    const m = new MatchManager({ mode: 'single', arena: 'hall', seed, skipIntro: true, entrants: [{ char: 'haneul', ctrl: 'ai', difficulty: 'hard' }, { char: 'dohyun', ctrl: 'ai', difficulty: 'hard' }] });
    m.on('ropeHung', () => hangs++); m.on('reboundStart', () => follow++); m.on('ropeDropkickHit', () => follow++);
    for (let i = 0; i < 60 * 90 && m.phase !== 'over'; i++) m.update(1 / 60);
  }
  check(hangs >= 1, 'AI vs AI: the hang comes up in play', `hangs=${hangs} follow-ups=${follow}`);
}

// ---- basic strikes: no damage cut for repeats (2026-12-03); dives and grapples still wear out
{
  const { m, h, v, I } = match(); const ar = m.arena;
  const hits = [], stales = []; m.on('hit', e => { if (e.a === h) hits.push({ id: e.d.id, hp: e.hp }); }); m.on('stale', e => { if (e.f === h) stales.push(e.id); });
  for (let n = 0; n < 6; n++) {   // the same jab six times, the combo let go each time
    h.set('IDLE', { force: true }); h.x = ar.mid - 30; h.face = 1; h.chainN = 0; h.chainT = 0;
    v.set('IDLE', { force: true }); v.x = ar.mid + 10; v.face = -1; v.hp = v.maxHp; v.stun = v.maxStun; v.combo.n = 0; v.combo.t = 0; v.inv = 0;
    blank(I); I.atk = true; m.update(1 / 60);
    run(m, 70, () => blank(I));
  }
  const jabs = hits.filter(x => x.id === h.chain[0]).map(x => x.hp);
  check(jabs.length === 6 && Math.max(...jabs) - Math.min(...jabs) < .01 && !stales.length, `the same J six times: the same damage each time (${jabs.map(x => x.toFixed(1)).join(', ')})`, `stale events ${stales.join()}`);
  const C = m.combat, AT = (await import('../src/data/balance.js')).ATTACKS;
  check(C.basic(h, AT[h.chain[0]]) && C.basic(h, AT[h.char.run]) && C.basic(h, AT[h.char.air]) && C.basic(h, AT[h.char.ground || 'stomp']), 'the chain, running, jumping and ground attacks count as basics');
  check(!C.basic(h, AT[h.char.dive]) && !C.basic(h, AT.ropeDropkick), 'a corner dive and the rope dropkick do not: they still wear out', h.char.dive);
  // the repeat recovery still grows (the record is kept)
  check(h.staleList.filter(x => x === h.chain[0]).length >= 3, 'the repeats are still counted (recovery and crowd)', h.staleList.join());
}

console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
