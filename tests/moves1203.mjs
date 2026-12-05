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
// ---- the Space moves: told by the one-time tip in a match (2026-12-04: no longer a step of the basics, which keep to
// what every match needs)
{
  const { TUTORIAL } = await import('../src/scenes/Tutorial.js');
  const { TIPS } = await import('../src/scenes/MatchScene.js').catch(() => ({ TIPS: null }));
  check(!TUTORIAL.some(s => /Space로 에너지/.test(s.goal)), 'the basics leave the Space moves to the match tip');
  if (TIPS) check(TIPS.some(t => t.id === 'space'), 'the one-time Space tip is there');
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
  h.fin = Math.max(h.fin, B.ropeHangCost);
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
  h.fin = 14;
  const o = m.aux.options(h).find(x => x.id === 'ropeHang');
  blank(I); I.aux = true; m.update(1 / 60);
  check(o && o.cost === 15 && !o.ok && o.why === '에너지 15 필요' && !h.link && h.fin === 14, 'below 15 energy: I shows the requirement and spends nothing', `${o?.why} fin=${h.fin}`);
  h.fin = 15;
  blank(I); I.aux = true; m.update(1 / 60);
  check(h.link && h.link.move && h.link.move.id === 'ropeHang' && h.hangCd > 7.9 && h.fin === 0, 'at 15 energy: I spends it and starts the whip and the 8 s cooldown', `${h.link?.move?.id} cd=${h.hangCd} fin=${h.fin}`);
  let whipped = false, maxGap = 0, last = v.x;
  for (let i = 0; i < 200 && v.st !== 'ROPE_HUNG'; i++) { blank(I); m.update(1 / 60); if (v.st === 'WHIPPED') whipped = true; maxGap = Math.max(maxGap, Math.abs(v.x - last)); last = v.x; }
  check(v.st === 'ROPE_HUNG' && whipped && maxGap < 12 && Math.abs(v.x - (ar.ropeR - B.ropeHangIn)) < 1 && v.face === -1 && h.fin === 0, 'they run to the right rope and hang there facing in; no energy is refunded', `${v.st} whipped=${whipped} gap=${maxGap.toFixed(1)} x=${v.x | 0} fin=${h.fin}`);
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
  h.fin = 15;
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
  const rev = h.link && !h.link.noReverse && h.link.move.revMove === 'ropeLariat';   // it can be turned round (this foe does not try)
  run(m, 150, () => blank(I));
  const dmg = hp0 - v.hp;   // health points: listed 26 x grappling power x the in-ring bonus (no crit on this seed)
  check(rev && dmg > 22 * B.stunPhase.hp && v.st !== 'ROPE_HUNG' && h.st === 'APRON', '반동 회전 킥 lands hard (reversible, not reversed here) and the runner ends on the apron', `rev=${rev} dmg=${dmg | 0} v=${v.st} h=${h.st}`);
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
  check(S.ropeKick === 15 && S.superGerman === 20 && M.ropeKick.hp === 20 && M.ropeKick.stun === 36 && M.superGerman.hp === 28, '로프 회전 킥 15 / hp 20 / stun 36, 슈퍼 저먼 20 / hp 28', `${S.ropeKick} ${S.superGerman} ${M.ropeKick.hp} ${M.ropeKick.stun} ${M.superGerman.hp}`);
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


// ---- 반동 작살 · 역습 커터 · 파도 굴리기 (2026-12-03): flights that become a move on contact
const AUX_ALL = () => new Set(['ropeHang', 'ropeSpear', 'cutterCounter', 'wavePop']);
const offRopeR = (m, h, I) => {   // into the right rope and back off it toward the middle, holding the way back
  h.x = m.arena.ropeR - 6; h.face = 1; h.set('IDLE', { force: true }); h.running = true; h.ropeRun = { dir: 1, x: h.x }; h.set('ROPE', { force: true });
  for (let i = 0; i < 60 && h.st === 'ROPE'; i++) { blank(I); I.mx = -1; m.update(1 / 60); }
  return h.st === 'MOVE' && h.boost > 0;
};
const perchR = (m, h, I) => {   // up the right corner, turned to face in
  const ar = m.arena;
  h.x = ar.ropeR - 24; h.face = 1; h.set('IDLE', { force: true });
  blank(I); I.mx = 1; I.jump = true; m.update(1 / 60);
  for (let i = 0; i < 60 && h.st !== 'PERCH'; i++) { blank(I); m.update(1 / 60); }
  for (let i = 0; i < 4; i++) { blank(I); I.mx = -1; m.update(1 / 60); }
  for (let i = 0; i < 8; i++) { blank(I); m.update(1 / 60); }
  return h.st === 'PERCH' && h.face === -1;
};
{
  // 반동 작살 lands: coming off the ropes, I with a foe on their feet about 150 px ahead
  const { m, h, v, I } = match(); const ar = m.arena;
  h.auxSet = AUX_ALL(); h.fin = 40;
  v.x = ar.ropeR - 330; v.face = 1;
  check(offRopeR(m, h, I), 'set up: coming back off the right rope', `${h.st} boost=${h.boost}`);
  for (let i = 0; i < 60 && Math.abs(v.x - h.x) > 160; i++) { blank(I); I.mx = -1; m.update(1 / 60); }
  const o = m.aux.options(h).map(x => x.id + ':' + x.ok), d = Math.abs(v.x - h.x) | 0, fin0 = h.fin, hp0 = v.hp;
  let hit = null, miss = 0; m.on('auxHit', e => { hit = e; }); m.on('auxMiss', () => miss++);
  blank(I); I.mx = -1; I.aux = true; m.update(1 / 60);
  const spent = fin0 - h.fin, def = h.atk && h.atk.def.id;
  for (let i = 0; i < 60 && !hit; i++) { blank(I); m.update(1 / 60); }
  check(o.includes('ropeSpear:true') && def === 'ropeSpear' && Math.abs(spent - 30) < .1, `off the rebound, I is 반동 작살 (energy ${B.ropeSpearCost})`, `${o.join()} def=${def} spent=${spent.toFixed(1)}`);
  check(hit && hit.id === 'ropeSpearMove' && !miss, `from ${d} px it reaches the foe and takes them down`, `hit=${hit && hit.id} miss=${miss}`);
  run(m, 100, () => blank(I));
  check(hp0 - v.hp > 15 && (v.st === 'DOWN' || v.st === 'GET_UP' || (v.st === 'HITSTUN' && v.hsKind === 'lie')), `반동 작살: a real takedown (hp 18 listed, ${(hp0 - v.hp).toFixed(1)} taken)`, v.st);
}
{
  // 반동 작살 misses: a fixed flight of about 170 px, then face down for a long while
  const { m, h, v, I } = match(); const ar = m.arena, AT = (await import('../src/data/balance.js')).ATTACKS;
  h.auxSet = AUX_ALL(); h.fin = 40;
  v.x = ar.ropeL + 30; v.face = 1;
  check(offRopeR(m, h, I), 'set up: coming back off the right rope');
  run(m, 4, () => { blank(I); I.mx = -1; });
  let miss = 0; m.on('auxMiss', () => miss++);
  const x0 = h.x;
  blank(I); I.mx = -1; I.aux = true; m.update(1 / 60);
  let landX = null, lie = null, hs = 0;
  for (let i = 0; i < 90 && landX == null; i++) { blank(I); I.mx = 1; m.update(1 / 60); if (h.st === 'HITSTUN') { landX = h.x; lie = h.lieClip; hs = h.hs; } }
  const fly = landX == null ? -1 : Math.abs(landX - x0);
  check(miss === 1 && fly > 140 && fly < 215, `a miss flies ${fly | 0} px (150-200 agreed) whatever you hold`, `miss=${miss} fly=${fly}`);
  check(lie === 'downProne' && hs >= AT.ropeSpear.recover * 1.45, `and lands face down for ${hs.toFixed(2)} s, open to punishment`, `${lie} ${hs}`);
  check(Math.abs(h.fin - 10) < .1, 'the energy is spent on a miss too', h.fin);
}
{
  // a perfect guard turns 반동 작살 back
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const ar = m.arena, J = v.intent;
  h.auxSet = AUX_ALL(); h.fin = 40;
  v.x = ar.ropeR - 330; v.face = 1;
  offRopeR(m, h, I);
  for (let i = 0; i < 60 && Math.abs(v.x - h.x) > 160; i++) { blank(I); I.mx = -1; blank(J); m.update(1 / 60); }
  let parry = 0, hit = 0; m.on('parry', () => parry++); m.on('auxHit', () => hit++);
  blank(I); I.mx = -1; I.aux = true; m.update(1 / 60);
  for (let i = 0; i < 40 && !parry && !hit; i++) { blank(I); blank(J); J.down = true; if (v.st !== 'GUARD') v.set('GUARD', { force: true }); v.guardT = 0; v.face = 1; m.update(1 / 60); }
  check(parry === 1 && !hit && v.st === 'GUARD', 'a perfect guard parries 반동 작살 (no move)', `parry=${parry} hit=${hit} ${v.st}`);
}
// a foe running in from the right at h standing still; returns the gap when `when(gap)` says press
const runIn = (m, h, v, I, when, aiH) => {
  const ar = m.arena, J = v.intent;
  if (!aiH) { h.x = ar.mid - 120; h.face = 1; h.set('IDLE', { force: true }); }
  v.x = ar.mid + 170; v.face = -1; v.set('IDLE', { force: true }); v.running = true; v.prevMx = -1; v.vx = -B.run;   // already running
  for (let i = 0; i < 120; i++) {
    if (!aiH) blank(I);
    blank(J); J.mx = -1; m.update(1 / 60);
    const gap = Math.abs(v.x - h.x);
    if (!aiH && m.aux.options(h).some(x => x.id === 'cutterCounter') && when(gap)) return gap;
    if (gap < 40) return gap;
  }
  return -1;
};
{
  // 역습 커터 on a foe running in, timed right
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  h.auxSet = AUX_ALL(); h.fin = 40; h.sigCd = 0;
  const gap = runIn(m, h, v, I, g => g < 118);
  let hit = null, miss = 0; m.on('auxHit', e => { hit = e; }); m.on('auxMiss', () => miss++);
  blank(I); I.aux = true; blank(J); J.mx = -1; m.update(1 / 60);
  const def = h.atk && h.atk.def.id, spent = 40 - h.fin, cd = h.sigCd;
  for (let i = 0; i < 50 && !hit && !miss; i++) { blank(I); blank(J); J.mx = -1; m.update(1 / 60); }
  check(def === 'cutterLeap' && Math.abs(spent - 25) < .1 && cd > B.dashSigCd - .1, `역습 커터: energy ${B.cutterCounterCost} and the dash move's ${B.dashSigCd} s`, `${def} spent=${spent} cd=${cd}`);
  check(hit && hit.id === 'cutterCounterMove', `pressed ${gap | 0} px out, it catches the runner`, `hit=${hit && hit.id} miss=${miss}`);
  const hp0 = v.hp; run(m, 90, () => { blank(I); blank(J); });
  check(hp0 - v.hp > 10 * B.stunPhase.hp || v.dmgTaken > 10 * B.stunPhase.hp, 'a full cutter', v.dmgTaken | 0);
  // a foe standing still is not a target
  h.sigCd = 0; h.fin = 40; h.set('IDLE', { force: true }); v.set('IDLE', { force: true }); v.x = h.x + 100; v.vx = 0; v.running = false;
  check(!m.aux.options(h).some(x => x.id === 'cutterCounter'), 'nobody running in: no 역습 커터');
}
{
  // too early: the leap is over before they arrive, and you land on your back
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  h.auxSet = AUX_ALL(); h.fin = 40; h.sigCd = 0;
  const gap = runIn(m, h, v, I, g => g > 150);
  let hit = 0, miss = 0; m.on('auxHit', () => hit++); m.on('auxMiss', () => miss++);
  blank(I); I.aux = true; blank(J); J.mx = -1; m.update(1 / 60);
  let lie = null;
  for (let i = 0; i < 60 && !lie; i++) { blank(I); blank(J); J.mx = -1; m.update(1 / 60); if (h.st === 'HITSTUN' && h.hsKind === 'lie') lie = h.lieClip; }
  check(!hit && miss === 1 && lie === 'downSup', `pressed ${gap | 0} px out (too early): a miss, flat on the back`, `hit=${hit} miss=${miss} lie=${lie}`);
}
{
  // a perfect guard turns 역습 커터 back too (somebody running in who stops and guards)
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  h.auxSet = AUX_ALL(); h.fin = 40; h.sigCd = 0;
  runIn(m, h, v, I, g => g < 118);
  let parry = 0, hit = 0; m.on('parry', () => parry++); m.on('auxHit', () => hit++);
  blank(I); I.aux = true; m.update(1 / 60);
  // they keep coming and guard at the last moment (a guard from far away would stop them short of the leap)
  for (let i = 0; i < 40 && !parry && !hit; i++) {
    blank(I); blank(J);
    if (Math.abs(v.x - h.x) > 84 && v.st !== 'GUARD') J.mx = -1;
    else { J.down = true; if (v.st !== 'GUARD') v.set('GUARD', { force: true }); v.guardT = 0; v.face = -1; }
    m.update(1 / 60);
  }
  check(parry === 1 && !hit, 'a perfect guard parries 역습 커터', `parry=${parry} hit=${hit} gap=${Math.abs(v.x - h.x) | 0}`);
}
{
  // 파도 굴리기 from the corner top onto a foe on their feet: in a pinfall match it rolls into a pin
  const m = new MatchManager({ mode: 'pin', arena: 'hall', seed: 3, skipIntro: true, entrants: [{ char: 'haneul', ctrl: 'human' }, { char: 'dohyun', ctrl: 'human' }] });
  for (let i = 0; i < 30; i++) m.update(1 / 60);
  const h = m.fighters[0], v = m.fighters[1], I = h.intent, J = v.intent, ar = m.arena;
  h.auxSet = AUX_ALL();
  v.x = ar.ropeR - 130; v.face = 1; v.set('IDLE', { force: true });
  check(perchR(m, h, I), 'set up: on the right corner, facing in', `${h.st} face=${h.face}`);
  const o = m.aux.options(h).map(x => x.id);
  let hit = null, pin = false; m.on('auxHit', e => { hit = e; });
  // guarding does not help: it is a grab
  blank(I); I.aux = true; blank(J); J.down = true; m.update(1 / 60);
  for (let i = 0; i < 60 && !hit; i++) { blank(I); blank(J); J.down = true; m.update(1 / 60); }
  check(o.join() === 'wavePop' && hit && hit.id === 'wavePopMove', '코너 위 I: 파도 굴리기 goes through a guard', `${o.join()} hit=${hit && hit.id} v=${v.st}`);
  for (let i = 0; i < 120 && !pin; i++) { blank(I); blank(J); m.update(1 / 60); if (m.pin || h.st === 'PIN') pin = true; }
  check(pin, 'and rolls straight into a pin', `${h.st} ${v.st}`);
}
{
  // with no pins (a single match): damage and a down
  const { m, h, v, I } = match(); const ar = m.arena;
  h.auxSet = AUX_ALL();
  v.x = ar.ropeR - 120; v.face = 1; v.set('IDLE', { force: true });
  check(perchR(m, h, I), 'set up: on the right corner, facing in');
  const hp0 = v.hp, st0 = v.stun;
  let hit = null; m.on('auxHit', e => { hit = e; });
  blank(I); I.aux = true; m.update(1 / 60);
  for (let i = 0; i < 60 && !hit; i++) { blank(I); m.update(1 / 60); }
  run(m, 80, () => blank(I));
  check(hit && hp0 - v.hp > 8 && st0 - v.stun > 25 && !m.pin && (v.st === 'DOWN' || v.st === 'GET_UP' || v.st === 'HITSTUN'), `single match: 파도 굴리기 deals ${(hp0 - v.hp).toFixed(1)} hp and ${(st0 - v.stun).toFixed(0)} stun, the foe ends down`, `${hit && hit.id} ${v.st}`);
  // a foe right under the corner or lying down is not a 파도 굴리기 target (J dives as before)
  h.set('PERCH', { force: true }); h.face = -1; v.set('IDLE', { force: true }); v.x = ar.ropeR - 20;
  const close = m.aux.options(h).length;
  v.x = ar.ropeR - 120; m.stun.breakStun(v, h, 0, -40, 1); run(m, 5, () => blank(I));
  const lying = m.aux.options(h).length;
  check(!close && !lying, 'nobody standing in front: no 파도 굴리기', `${close} ${lying}`);
}
{
  // 파도 굴리기 with nobody to meet: a miss, face down
  const { m, h, v, I } = match(); const ar = m.arena;
  h.auxSet = AUX_ALL();
  v.x = ar.ropeR - 120; v.face = 1; v.set('IDLE', { force: true });
  perchR(m, h, I);
  let miss = 0; m.on('auxMiss', () => miss++);
  blank(I); I.aux = true; m.update(1 / 60);
  m.combat.launch(v, -260, -200, -3, null);   // the foe is knocked away meanwhile
  let lie = null;
  for (let i = 0; i < 80 && !lie; i++) { blank(I); m.update(1 / 60); if (h.st === 'HITSTUN' && h.hsKind === 'lie') lie = h.lieClip; }
  check(miss === 1 && lie === 'downProne', '파도 굴리기 into nothing: face down on the mat', `miss=${miss} lie=${lie}`);
}
{
  // the AI: 역습 커터 on somebody running in, 파도 굴리기 from the top, 반동 작살 off the ropes, on the same terms
  let cut = 0, wave = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const m = new MatchManager({ mode: 'single', arena: 'hall', seed, skipIntro: true, entrants: [{ char: 'dohyun', ctrl: 'ai', difficulty: 'hard' }, { char: 'haneul', ctrl: 'human' }] });
    for (let i = 0; i < 30; i++) m.update(1 / 60);
    const a = m.fighters[0], v = m.fighters[1], ar = m.arena;
    a.auxSet = AUX_ALL(); a.fin = 60; a.sigCd = 0;
    m.on('auxStart', e => { if (e.f === a && e.id === 'cutterCounter') cut++; });
    a.x = ar.mid - 120; a.face = 1; a.set('IDLE', { force: true });
    runIn(m, a, v, null, null, true);
    run(m, 40, () => blank(v.intent));
  }
  for (let seed = 1; seed <= 8; seed++) {
    const m = new MatchManager({ mode: 'single', arena: 'hall', seed, skipIntro: true, entrants: [{ char: 'haneul', ctrl: 'ai', difficulty: 'hard' }, { char: 'dohyun', ctrl: 'human' }] });
    for (let i = 0; i < 30; i++) m.update(1 / 60);
    const a = m.fighters[0], v = m.fighters[1], ar = m.arena;
    a.auxSet = AUX_ALL();
    m.on('auxStart', e => { if (e.f === a && e.id === 'wavePop') wave++; });
    v.x = ar.ropeR - 130; v.face = 1; v.set('IDLE', { force: true });
    a.x = ar.ropeR - 4; a.climbDir = 1; a.face = -1; a.set('PERCH', { force: true });
    run(m, 90, () => blank(v.intent));
  }
  check(cut >= 2, `hard AI: 역습 커터 on a runner ${cut}/8`, cut);
  check(wave >= 2, `hard AI on the corner: 파도 굴리기 ${wave}/8`, wave);
  // 반동 작살: an AI on its way to the ropes (the rope run goal) comes back off them and uses it on the way in
  let spear = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const m = new MatchManager({ mode: 'single', arena: 'hall', seed, skipIntro: true, entrants: [{ char: 'dohyun', ctrl: 'ai', difficulty: 'hard' }, { char: 'haneul', ctrl: 'human' }] });
    for (let i = 0; i < 30; i++) m.update(1 / 60);
    const a = m.fighters[0], v = m.fighters[1], ar = m.arena;
    a.auxSet = AUX_ALL(); a.fin = 60;
    a.x = ar.mid + 60; a.face = -1; v.x = ar.mid - 60; v.face = 1; a.set('IDLE', { force: true }); v.set('IDLE', { force: true });
    a.ai.goal = { name: 'ropeRun', data: v, t: 0 }; a.ai.planT = 3;
    m.on('auxStart', e => { if (e.f === a && e.id === 'ropeSpear') spear++; });
    run(m, 150, () => blank(v.intent));
  }
  check(spear >= 3, `hard AI coming back off the ropes: 반동 작살 ${spear}/6`, spear);
}
{
  // numbers agreed 2026-12-03
  const M = (await import('../src/data/moves.js')).MOVES, AX = (await import('../src/data/auxMoves.js')).AUX;
  check(B.ropeSpearCost === 30 && M.ropeSpearMove.hp === 18 && M.ropeSpearMove.stun === 32, '반동 작살: energy 30, hp 18, stun 32');
  check(B.cutterCounterCost === 25 && B.dashSigCd === 6 && M.cutterCounterMove.hp === 14, '역습 커터: energy 25, 6 s (shared with the dash move), hp 14');
  check(AX.ropeHang.cost === 15 && AX.ropeSpear.cost === 30 && AX.cutterCounter.cost === 25, 'the lesson and move menus show the updated energy costs');
  check(M.wavePopMove.stun === 40 && M.wavePopMove.hp === 12 && M.wavePopMove.toPin, '파도 굴리기: hp 12, stun 40, into a pin');
  check(AX.ropeSpear && AX.cutterCounter && AX.wavePop && AX.ropeHang && !AX.spear, 'the four 보조 기술 by their in-game names', Object.keys(AX).join());
}


// ---- 로프에 걸림 (2026-12-03, second list): no mashing out; L against a move, like any other reversal
const dropkickIn = (m, h, v, I, each) => {   // h dashes at the hung foe and jumps into the rope dropkick from 120 px
  h.x = v.x - 230; h.face = 1; h.set('IDLE', { force: true });
  const step = () => { if (each) each(); m.update(1 / 60); };
  for (let i = 0; i < 3; i++) { blank(I); I.mx = 1; step(); } for (let i = 0; i < 2; i++) { blank(I); step(); }
  for (let i = 0; i < 90 && Math.abs(v.x - h.x) > 120; i++) { blank(I); I.mx = 1; step(); }
  blank(I); I.mx = 1; I.atk = true; step();
  for (let i = 0; i < 60 && h.atk && h.atk.def.id === 'ropeDropkick' && !h.atk.connected; i++) { blank(I); step(); }
};
{
  // J mashed does nothing now: the hang lasts its 3 s
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  const t0 = v.ropeHung.t; let n = 0;
  while (v.st === 'ROPE_HUNG' && n < 400) { blank(I); blank(J); J.atk = n % 2 === 0; m.update(1 / 60); n++; }
  const lasted = t0 + n / 60;
  check(Math.abs(lasted - B.ropeHangTime) < .1, `J mashed on the rope: still ${lasted.toFixed(2)} s (no mashing out)`, lasted.toFixed(2));
}
{
  // 반동 회전 킥: L in its window turns it into 로프 반격 래리어트, for no energy
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  h.set('IDLE', { force: true }); h.x = v.x - 120; h.face = 1; h.fin = 40; v.fin = 0;
  let rev = 0, sc = null; m.on('reversal', e => { if (e.f === v) rev++; }); m.on('sCounter', e => { if (e.f === v) sc = e.name; });
  blank(I); I.aux = true; m.update(1 / 60);
  let pressedAt = -1, lariat = false, sawCue = false;
  for (let i = 0; i < 480 && !lariat; i++) {
    blank(I); blank(J);
    const L = v.link;
    if (L && L.kind === 'move' && L.move.id === 'reboundKick' && L.rev.open && !L.rev.tried) { sawCue = true; if (pressedAt < 0) { J.dodge = true; pressedAt = L.t; } }
    m.update(1 / 60);
    if (v.link && v.link.a === v && v.link.move.id === 'ropeLariat') lariat = true;
  }
  check(sawCue && rev === 1 && lariat && sc === '로프 반격 래리어트', `L in the swing (${pressedAt.toFixed(2)} s in): 반동 회전 킥 turned into 로프 반격 래리어트 with 0 energy`, `cue=${sawCue} rev=${rev} lariat=${lariat} ${sc}`);
  run(m, 90, () => { blank(I); blank(J); });
  check(h.dmgTaken > 8, 'the runner takes the lariat', h.dmgTaken | 0);
}
{
  // pressed too early: no second try, the 619 lands
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  h.set('IDLE', { force: true }); h.x = v.x - 120; h.face = 1; h.fin = 40;
  let rev = 0, fail = 0; m.on('reversal', e => { if (e.f === v) rev++; }); m.on('revFail', e => { if (e.v === v) fail++; });
  const hp0 = v.hp;
  blank(I); I.aux = true; m.update(1 / 60);
  let pressed = false;
  for (let i = 0; i < 480; i++) {
    blank(I); blank(J);
    const L = v.link;
    if (L && L.kind === 'move' && L.move.id === 'reboundKick' && L.t > .05 && L.t < .15 && !pressed) { J.dodge = true; pressed = true; }
    if (L && L.kind === 'move' && L.rev.open) J.dodge = true;   // and again in the window: too late, it was tried
    m.update(1 / 60);
    if (pressed && !v.link && v.st !== 'GRABBED') break;
  }
  run(m, 60, () => { blank(I); blank(J); });
  check(pressed && fail === 1 && !rev && hp0 - v.hp > 22, 'L too early in the 619: "너무 일찍", no second try, the kick lands', `fail=${fail} rev=${rev} dmg=${(hp0 - v.hp) | 0}`);
}
{
  // the 로프 드롭킥: L just before it lands (the cue shows) turns it into 로프 반격 래리어트
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  let over = 0, rev = 0, lariat = false, cueEta = -1;
  m.on('ropeDropkickHit', () => over++); m.on('reversal', e => { if (e.f === v) rev++; });
  dropkickIn(m, h, v, I, () => {
    blank(J);
    const inc = m.aux.incoming(v);
    if (inc && inc.eta <= .2 && cueEta < 0) { J.dodge = true; cueEta = inc.eta; }
    if (v.link && v.link.a === v && v.link.move.id === 'ropeLariat') lariat = true;
  });
  run(m, 20, () => { blank(I); blank(J); if (v.link && v.link.a === v && v.link.move.id === 'ropeLariat') lariat = true; });
  check(!over && rev === 1 && lariat, `L as the dropkick came in (${cueEta.toFixed(2)} s out): 로프 반격 래리어트`, `over=${over} rev=${rev} lariat=${lariat}`);
}
{
  // braced too early: it has worn off when the dropkick lands, and L cannot be pressed again at once
  const { m, h, v, I } = match({ foeCtrl: 'human' }); const J = v.intent;
  check(hangFoe(m, h, v, I, 1), 'set up: foe hung on the right rope');
  let over = 0, rev = 0, n = 0;
  m.on('ropeDropkickHit', () => over++); m.on('reversal', e => { if (e.f === v) rev++; });
  dropkickIn(m, h, v, I, () => { blank(J); n++; if (n === 2 || n === 14) J.dodge = true; });   // the second press falls in the lockout
  run(m, 30, () => { blank(I); blank(J); });
  check(over === 1 && !rev, 'L pressed at the start of the run-in: worn off, the dropkick lands; a second press inside 0.7 s does nothing', `over=${over} rev=${rev}`);
}
{
  // the computer on the rope: no mashing, and it turns the 619 and the dropkick round now and then (expert)
  let r619 = 0, rDrop = 0, n619 = 0, nDrop = 0;
  for (let seed = 1; seed <= 8; seed++) {
    for (const kind of ['619', 'drop']) {
      const m = new MatchManager({ mode: 'single', arena: 'hall', seed, skipIntro: true, entrants: [{ char: 'haneul', ctrl: 'human' }, { char: 'dohyun', ctrl: 'ai', difficulty: 'expert' }] });
      for (let i = 0; i < 30; i++) m.update(1 / 60);
      const h = m.fighters[0], v = m.fighters[1], I = h.intent;
      if (!hangFoe(m, h, v, I, 1)) continue;
      let rev = 0; m.on('reversal', e => { if (e.f === v) rev++; });
      if (kind === '619') {
        n619++;
        h.set('IDLE', { force: true }); h.x = v.x - 120; h.face = 1; h.fin = 40;
        blank(I); I.aux = true; m.update(1 / 60);
        run(m, 300, () => blank(I));
        if (rev) r619++;
      } else {
        nDrop++;
        dropkickIn(m, h, v, I);
        run(m, 30, () => blank(I));
        if (rev) rDrop++;
      }
    }
  }
  check(r619 >= 1 && r619 <= n619 - 2, `expert on the rope turns the 619 round sometimes (${r619}/${n619})`, r619);
  check(rDrop >= 1 && rDrop <= nDrop - 2, `and meets the rope dropkick sometimes (${rDrop}/${nDrop})`, rDrop);
}


// ---- 공중 낚아채기 (2026-12-03, second list): a strong boss catches a jumping attack now and then, more often the more it
// is repeated (로프 반동 + 점프 + 드롭킥 beat 고동 too easily)
{
  const { ATTACKS } = await import('../src/data/balance.js');
  const bossMatch = (seed, boss = true, foe = 'godong') => {
    const m = new MatchManager({ mode: 'single', arena: 'hall', seed, skipIntro: true, entrants: [{ char: 'haneul', ctrl: 'human' }, { char: foe, ctrl: 'dummy', difficulty: 'expert', boss }] });
    for (let i = 0; i < 30; i++) m.update(1 / 60);
    const h = m.fighters[0], v = m.fighters[1]; v.ai.behavior = 'idle';
    return { m, h, v, I: h.intent };
  };
  // one jumping dropkick at the boss (from a run when `fast`): the result is read off the events
  const jumpKick = (m, h, v, I, fast) => {
    const ar = m.arena;
    v.set('IDLE', { force: true }); v.x = ar.mid + 60; v.face = -1; v.vx = 0;
    h.set('IDLE', { force: true }); h.x = v.x - (fast ? 200 : 92); h.face = 1; h.vx = 0; h.hp = h.maxHp; h.stun = h.maxStun; v.hp = v.maxHp; v.stun = v.maxStun;
    if (fast) { h.running = true; h.prevMx = 1; h.vx = B.run * h.stats.spd; for (let i = 0; i < 12; i++) { blank(I); I.mx = 1; m.update(1 / 60); } }
    blank(I); I.mx = 1; I.jump = true; m.update(1 / 60);
    for (let i = 0; i < 40 && h.st !== 'AIR_ATTACK' && !h.link; i++) { blank(I); I.mx = 1; if (i === 5) I.atk = true; m.update(1 / 60); }
    for (let i = 0; i < 60 && (h.st === 'AIR_ATTACK' || h.st === 'JUMP' || h.st === 'FALL'); i++) { blank(I); I.mx = 1; m.update(1 / 60); }
    run(m, 120, () => blank(I));
  };
  const tally = (boss, fast) => {
    let first = 0, within = 0, n = 0, slams = 0, hits = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const { m, h, v, I } = bossMatch(seed, boss);
      let caughtAt = 0, k = 0, hp0 = 0, landed = false;
      m.on('airCatch', e => { if (e.v === h && !caughtAt) { caughtAt = k; hp0 = h.hp; } });
      m.on('hit', e => { if (e.a === h && e.v === v) hits++; });
      m.on('moveEnd', e => { if (e.a === v && e.move.id === 'airCatch') landed = true; });
      for (k = 1; k <= 5 && !caughtAt; k++) { jumpKick(m, h, v, I, fast); if (caughtAt) break; }
      n++; if (caughtAt === 1) first++; if (caughtAt) within++; if (caughtAt && landed && h.dmgTaken > 0) slams++;
    }
    return { n, first, within, slams, hits };
  };
  const B1 = tally(true, false);
  check(B1.hits >= 10 && B1.first <= 6 && B1.within >= 8 && B1.slams === B1.within, `a boss catches a jumping dropkick now and then, more often when it is repeated: on the first try ${B1.first}/${B1.n}, within five ${B1.within}/${B1.n}, each one slammed`, JSON.stringify(B1));
  const B2 = tally(true, true);
  check(B2.within >= B1.within - 2 && B2.within >= 8, `off a run too (within five ${B2.within}/${B2.n}, first try ${B2.first}/${B2.n})`, JSON.stringify(B2));
  const B3 = tally(false, false);
  check(B3.within === 0 && B3.hits >= 40, `the same fighter not as a boss never catches it (${B3.hits} kicks landed)`, JSON.stringify(B3));
  // never a dive from the corner, a 보조 기술 flight or the rope dropkick
  const { m, h, v } = bossMatch(3);
  h.set('AIR_ATTACK', { force: true }); h.x = v.x - 40; h.face = 1; v.face = -1; v.set('IDLE', { force: true });
  let any = false; for (let i = 0; i < 60; i++) for (const id of ['missileDropkick', 'ropeSpear', 'ropeDropkick']) if (m.grapple.airCatch(h, v, ATTACKS[id])) any = true;
  check(!any, 'never a dive from the corner, a 보조 기술 flight or the rope dropkick');
}


// ---- the corner dives, each its own (2026-12-03, second list)
{
  const { ATTACKS } = await import('../src/data/balance.js');
  const { diveHitMul } = await import('../src/combat/Dives.js');
  const mm = (me, foe, o = {}) => {
    const m = new MatchManager({ mode: o.mode || 'pin', arena: 'hall', seed: o.seed || 5, skipIntro: true, entrants: [{ char: me, ctrl: 'human' }, ...(o.foes || [foe]).map(c => ({ char: c, ctrl: 'dummy', difficulty: 'normal' }))] });
    for (let i = 0; i < 30; i++) m.update(1 / 60);
    for (const f of m.fighters) if (f.ai) { f.ai.behavior = 'idle'; f.ai.pinMash = () => 0; }
    return { m, h: m.fighters[0], v: m.fighters[1], I: m.fighters[0].intent };
  };
  const perch = (m, h) => { const ar = m.arena; h.set('IDLE', { force: true }); h.side = 'in'; h.x = ar.ropeR - 4; h.y = ar.matY - ar.ropeH - 3; h.climbDir = 1; h.face = -1; h.set('PERCH', { force: true }); };
  const lay = (m, f, x) => { f.set('IDLE', { force: true }); f.side = 'in'; f.x = x; f.y = m.arena.matY; f.ground = true; f.set('DOWN', { force: true }); f.downTime = 9; f.downClock = 0; };
  const standAt = (m, f, x) => { f.set('IDLE', { force: true }); f.side = 'in'; f.x = x; f.y = m.arena.matY; f.ground = true; f.face = 1; f.vx = 0; };
  // J from the corner; returns the seconds to contact (or -1) and runs on `after` frames
  const dive = (m, h, I, each, after = 60) => {
    run(m, 10, () => blank(I));
    blank(I); I.atk = true; m.update(1 / 60);
    let t = 0, hitAt = -1;
    for (let i = 0; i < 90 && (h.st === 'AIR_ATTACK' || h.st === 'JUMP' || h.st === 'FALL'); i++) { blank(I); if (each) each(i); m.update(1 / 60); t += 1 / 60; if (hitAt < 0 && h.atk && h.atk.connected) hitAt = t; }
    run(m, after, () => blank(I));
    return hitAt;
  };
  { // 미사일 드롭킥: quicker than the crossbody over the same gap; the foe goes into the far ropes, comes back, and is caught
    const A = mm('rookie', 'dohyun'), B2 = mm('haneul', 'dohyun');
    for (const X of [A, B2]) { perch(X.m, X.h); standAt(X.m, X.v, X.m.arena.ropeR - 230); X.v.face = 1; }
    let whipped = false, back = false;
    const tA = dive(A.m, A.h, A.I, () => { if (A.v.st === 'WHIPPED') { whipped = true; } }, 0);
    const tB = dive(B2.m, B2.h, B2.I, null, 0);
    let caught = false;
    for (let i = 0; i < 200 && !caught; i++) {
      blank(A.I);
      if (A.v.st === 'WHIPPED') { whipped = true; if (A.v.whip && A.v.whip.back) back = true; }
      if (back && A.h.fsm.is('IDLE', 'MOVE') && A.m.grapple.whipTarget(A.h)) A.I.grab = true;
      A.m.update(1 / 60);
      if (A.h.link && A.h.link.a === A.h && A.h.link.kind === 'move') caught = true;
    }
    check(tA > 0 && tB > 0 && tA < tB - .05, `미사일 드롭킥 lands sooner than the 크로스바디 over the same gap (${tA.toFixed(2)} s against ${tB.toFixed(2)} s)`, `${tA} ${tB}`);
    check(whipped && back && caught, 'the 미사일 드롭킥 sends them into the far ropes; they come back off them and are caught (K)', JSON.stringify({ whipped, back, caught }));
  }
  { // 플라잉 크로스바디: both go down and a quick pin follows; somebody 1.5 times heavier catches it
    const { m, h, v, I } = mm('haneul', 'dohyun');
    perch(m, h); standAt(m, v, m.arena.ropeR - 150); v.face = 1;
    let pinAt = -1, t = 0; m.on('divePin', () => { pinAt = t; });
    dive(m, h, I, () => { t += 1 / 60; }, 0);
    for (let i = 0; i < 120 && !m.pin; i++) { blank(I); m.update(1 / 60); t += 1 / 60; }
    check(m.pin && m.pin.a === h && m.pin.v === v && pinAt > 0, `the 크로스바디 hits: both go down and the pin follows by itself (${pinAt.toFixed(2)} s after the jump)`, JSON.stringify({ pin: !!m.pin, pinAt }));
    const H = mm('haneul', 'taesan');
    perch(H.m, H.h); standAt(H.m, H.v, H.m.arena.ropeR - 150); H.v.face = 1;
    let heavy = false; H.m.on('airCatch', e => { if (e.heavy && e.v === H.h) heavy = true; });
    const hp0 = H.v.hp;
    dive(H.m, H.h, H.I, null, 10);
    check(heavy && H.v.hp === hp0 && H.h.link && H.h.link.move && H.h.link.move.id === 'airCatch', `강태산 (${H.v.stats.weight}) catches 운하늘's (${H.h.stats.weight}) crossbody and slams back`, JSON.stringify({ heavy, dmg: hp0 - H.v.hp }));
  }
  { // 다이빙 엘보: steered in the air (A/D); up again quickly after a miss, the splash long after one
    const land = steerDir => { const { m, h, v, I } = mm('rookie', 'dohyun'); perch(m, h); lay(m, v, m.arena.ropeR - 400); let x = 0; dive(m, h, I, () => { I.mx = steerDir; x = h.x; }, 0); return x; };
    const x0 = land(0), xL = land(-1), xR = land(1);
    check(x0 - xL > 30 && xR - x0 > 20, `다이빙 엘보 steered: the landing moves ${(x0 - xL) | 0} px further on, ${(xR - x0) | 0} px shorter`, JSON.stringify({ x0, xL, xR }));
    const missDown = who => { const { m, h, I } = mm(who, 'dohyun'); m.fighters[1].x = m.arena.ropeL - 200; m.fighters[1].side = 'out'; perch(m, h); dive(m, h, I, null, 0); let n = 0; while (h.st === 'HITSTUN' && n < 600) { blank(I); m.update(1 / 60); n++; } return n / 60; };
    const eMiss = missDown('rookie'), sMiss = missDown('taesan');
    check(eMiss > 0 && sMiss > eMiss * 2, `a missed dive: down ${eMiss.toFixed(2)} s after the elbow, ${sMiss.toFixed(2)} s after the splash`, `${eMiss} ${sMiss}`);
  }
  { // 바디 스플래시: two lying side by side both hit; the heavier, the harder
    const { m, h, I } = mm('taesan', null, { mode: 'royal', foes: ['dohyun', 'rookie'] });
    const [, a, b] = m.fighters; perch(m, h);
    const x = m.arena.ropeR - 200; lay(m, a, x); lay(m, b, x - 40);
    const ha = a.hp, hb = b.hp;
    dive(m, h, I, null, 10);
    check(a.hp < ha && b.hp < hb, `바디 스플래시 lands on two side by side (${(ha - a.hp) | 0} and ${(hb - b.hp) | 0})`, JSON.stringify({ a: ha - a.hp, b: hb - b.hp }));
    const heavyK = diveHitMul({ stats: { weight: 138 } }, { st: 'DOWN' }, ATTACKS.diveSplash).hp, lightK = diveHitMul({ stats: { weight: 90 } }, { st: 'DOWN' }, ATTACKS.diveSplash).hp;
    check(heavyK > lightK * 1.3, `the splash by weight: ×${heavyK.toFixed(2)} at 138 kg, ×${lightK.toFixed(2)} at 90 kg`);
  }
  { // 문설트: after a foe rolling away; a strong pin follows
    const { m, h, v, I } = mm('haneul', 'dohyun');
    perch(m, h); lay(m, v, m.arena.ropeR - 170);
    let hit = false; m.on('hit', e => { if (e.a === h && e.v === v) hit = true; });
    dive(m, h, I, i => { if (i > 4 && i < 26) v.x -= 3.2; }, 0);   // rolls 67 px away during the flight
    let bonus = 0; m.on('pinBonus', e => { bonus = e.bonus; });
    for (let i = 0; i < 120 && !m.pin; i++) { blank(I); m.update(1 / 60); }
    check(hit && m.pin && m.pin.a === h && m.pin.bonus === 1.25, '문설트 follows a foe rolling 67 px away, and pins hard (×1.25)', JSON.stringify({ hit, pin: !!m.pin, bonus: m.pin && m.pin.bonus }));
  }
  { // 다이빙 킥 on a foe getting up; 다이빙 헤드벗: the most stun, and a cost
    const kUp = diveHitMul({ stats: { weight: 80 } }, { st: 'GET_UP' }, ATTACKS.diveKick), kDown = diveHitMul({ stats: { weight: 80 } }, { st: 'DOWN' }, ATTACKS.diveKick);
    check(kUp.hp >= 1.5 * kDown.hp && kUp.st > kDown.st, `다이빙 킥 on a foe getting up: ×${kUp.hp} health, ×${kUp.st.toFixed(2)} stun`);
    const most = Object.values(ATTACKS).filter(d => d.dive && !d.topStand).sort((a, b) => b.stun - a.stun)[0];
    check(most.id === 'diveHead', `다이빙 헤드벗 has the most stun of the dives (${ATTACKS.diveHead.stun})`, most.id);
    const cost = miss => { const { m, h, v, I } = mm('dueok', 'dohyun'); perch(m, h); if (miss) { v.side = 'out'; v.x = m.arena.ropeL - 200; } else lay(m, v, m.arena.ropeR - 150); const hp0 = h.hp; dive(m, h, I, null, 10); return (hp0 - h.hp) / h.maxHp; };
    const hitCost = cost(false), missCost = cost(true);
    check(hitCost > .04 && hitCost < .06 && missCost > hitCost * 1.4, `다이빙 헤드벗 costs ${Math.round(hitCost * 100)}% of the diver's health on a hit, ${Math.round(missCost * 100)}% on a miss`);
  }
}

// ---- 보조 기술 slots (2026-12-03, second list): a new career has none and learns them as 파식대 학원 lessons; two I
// slots and a third at level 10; a career from before keeps its style's two and is told once; each lesson's situation,
// from where the lesson starts, can be made and the move lands
{
  const { Career } = await import('../src/world/CareerManager.js');
  const { WorldScene } = await import('../src/world/WorldScene.js');
  const { AUX_LESSON, AUX_SLOT3_LV, AUX_DEFAULT } = await import('../src/data/auxMoves.js');
  const { LOOKS } = await import('../src/data/looks.js');
  const PAD = { aux: 'RT', atk: 'X', grab: 'Y', dodge: 'B', up: 'A', info: 'Back', fin: 'RB' };
  const world = (c, lab) => Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, input: { label: a => (lab ? lab[a] : { aux: 'I', atk: 'J', grab: 'K', dodge: 'L', up: 'W' }[a]) || a } }, player: { x: 600 } });
  const c = Career.create(3, { name: '보조', style: 'tech', look: LOOKS.rookie });
  check(c.d.aux && !c.d.aux.known.length && c.d.aux.slots.length === 3 && c.d.aux.slots.every(s => !s) && c.entrant0().aux.length === 0, 'a new career starts with no 보조 기술 and three empty I slots', JSON.stringify(c.d.aux));
  {
    const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 3, skipIntro: true, entrants: [c.entrant0(), { char: 'dohyun', ctrl: 'dummy' }] });
    check(m.fighters[0].auxSet && m.fighters[0].auxSet.size === 0, 'in a match the new career carries none (the dash move is not a 보조 기술)');
  }
  check(c.learnAux('cutterCounter') && !c.learnAux('cutterCounter') && c.d.aux.known.join() === 'cutterCounter' && c.d.aux.slots[0] === 'cutterCounter' && c.newCount('aux') === 1 && c.tabNews().some(s => /보조 기술/.test(s)), 'a lesson learned: known once, straight into the first empty slot, marked new for Tab', JSON.stringify({ A: c.d.aux, news: c.tabNews() }));
  c.learnAux('ropeHang'); c.learnAux('wavePop');
  check(c.d.aux.known.length === 3 && c.d.aux.slots.join() === 'cutterCounter,ropeHang,' && c.auxEquipped().join() === 'cutterCounter,ropeHang', 'a third learned before level 10 waits: two slots', JSON.stringify(c.d.aux));
  check(!c.equipAux(2, 'wavePop') && c.d.aux.slots[2] === null, `the third slot is locked below level ${AUX_SLOT3_LV}`);
  c.d.level = AUX_SLOT3_LV;
  check(c.equipAux(2, 'wavePop') && c.auxEquipped().join() === 'cutterCounter,ropeHang,wavePop', `level ${AUX_SLOT3_LV}: the third slot takes 파도 굴리기`);
  check(c.equipAux(0, 'wavePop') && c.d.aux.slots.join() === 'wavePop,ropeHang,', 'one move, one slot: put in slot 1 it leaves slot 3', JSON.stringify(c.d.aux.slots));
  check(!c.equipAux(1, 'ropeSpear') && c.equipAux(1, null) && c.d.aux.slots[1] === null && c.equipAux(1, 'cutterCounter'), 'a move not learned does not go in; a slot can be emptied and filled again');
  {
    const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 3, skipIntro: true, entrants: [c.entrant0(), { char: 'dohyun', ctrl: 'dummy' }] });
    const S = m.fighters[0].auxSet;
    check(S.size === 2 && S.has('wavePop') && S.has('cutterCounter'), 'the match carries exactly what is in the slots', JSON.stringify([...S]));
  }
  c.seenTab(5);
  check(c.newCount('aux') === 0 && !c.tabNews().some(s => /보조 기술/.test(s)), 'opening 상황 기술 clears the new mark');
  {
    const o = Career.create(2, { name: '옛날', style: 'power', look: LOOKS.rookie });
    delete o.d.aux; delete o.d.flags.auxTip;
    o.migrate();
    const L = AUX_DEFAULT.power;
    check(o.d.aux.known.join() === L.join() && o.d.aux.slots.join() === L.join() + ',' && o.d.flags.auxTip === 'due' && o.auxEquipped().join() === L.join(), 'a career from before the slots keeps its style\'s two, equipped, and is told once', JSON.stringify(o.d.aux));
    o.d.flags.auxTip = 'seen'; o.migrate();
    check(o.d.aux.known.length === 2 && o.d.flags.auxTip === 'seen', 'loading it again changes nothing');
  }
  { // the lesson's match: the practice ring, the one move, full energy, the steps with the player's own keys
    const W = world(c, PAD);
    const bad = Object.keys(AUX_LESSON).filter(id => {
      const cfg = W.matchConfig('auxLesson', { aux: id, kind: 'auxLesson' }), L = cfg.lesson, me = cfg.entrants[0];
      return !(cfg.mode === 'practice' && cfg.arena === 'gym' && me.aux.join() === id && me.fin === 100 && !me.synergies && cfg.entrants[1].char === 'dummy' && L.aux === id && L.dummy === AUX_LESSON[id].dummy && L.steps.length === 2 && /RT/.test(L.how) && L.steps.every(s => !/(^|[^A-Za-z])[IJKW](?![A-Za-z])/.test(s)));
    });
    check(!bad.length, 'each lesson: the gym, only that move, full energy, the dummy\'s part, and the steps in the player\'s keys (a pad here)', bad.join());
  }
  // the lessons themselves, from where MatchScene.auxLessonSetup puts everybody
  const lesson = id => {
    const cfg = world(c).matchConfig('auxLesson', { aux: id, kind: 'auxLesson' }), L = cfg.lesson;
    const m = new MatchManager(Object.assign({}, cfg, { seed: 5 })), h = m.fighters[0], v = m.fighters[1], ar = m.arena;
    v.ai.behavior = L.dummy || 'idle';
    if (L.place === 'corner') { h.x = ar.ropeL + 26; h.face = -1; v.x = ar.ropeL + 150; v.face = -1; } else { h.x = ar.mid - 70; h.face = 1; v.x = ar.mid + 90; v.face = -1; }
    let hit = null; m.on('auxHit', e => { if (e.a === h && !hit) hit = e; }); m.on('ropeHung', e => { if (e.a === h && !hit) hit = { id: 'ropeHung' }; });
    return { m, h, v, ar, I: h.intent, hit: () => hit, opt: () => m.aux.options(h).find(x => x.id === id) };
  };
  { // 역습 커터: the dummy backs off and runs at you; I as it comes in
    const T = lesson('cutterCounter'), { m, h, v, I } = T;
    let seen = 0, n = 0, back = 0;
    for (; n < 60 * 12 && !T.hit(); n++) {
      blank(I);
      const o = T.opt(); if (o && o.ok) seen++;
      if (Math.abs(v.x - h.x) > 200) back = 1;
      if (o && o.ok && Math.abs(v.x - h.x) < 96) I.aux = true;
      m.update(1 / 60);
    }
    check(back && seen && T.hit() && T.hit().id === 'cutterCounterMove', `역습 커터 lesson: the dummy backs off, runs in, I lands (${(n / 60).toFixed(1)} s)`, JSON.stringify({ back, seen, hit: T.hit() && T.hit().id }));
  }
  { // 반동 작살: run to the rope behind you, come back off it, I in front of the dummy
    const T = lesson('ropeSpear'), { m, h, v, I } = T;
    let phase = 0, n = 0, seen = 0, tap = 0; m.on('rope', e => { if (e.f === h) phase = 2; });
    for (; n < 60 * 6 && !T.hit(); n++) {
      blank(I);
      if (phase < 2) { tap++; I.mx = tap === 1 || tap > 4 ? -1 : 0; }   // left, let go, left and hold: a run
      else { I.mx = 1; const o = T.opt(); if (o && o.ok) { seen++; if (v.x - h.x < 150) I.aux = true; } }
      m.update(1 / 60);
    }
    check(seen && T.hit() && T.hit().id === 'ropeSpearMove', `반동 작살 lesson: off the far rope and into the dummy (${(n / 60).toFixed(1)} s)`, JSON.stringify({ phase, seen, hit: T.hit() && T.hit().id, h: h.st, x: h.x | 0, v: v.x | 0 }));
  }
  { // 파도 굴리기: the lesson starts facing the corner: W climbs, I from the top onto the dummy
    const T = lesson('wavePop'), { m, h, I } = T;
    blank(I); I.jump = true; m.update(1 / 60);
    let n = 0; for (; n < 90 && h.st !== 'PERCH'; n++) { blank(I); m.update(1 / 60); }
    const up = h.st === 'PERCH', o = T.opt();
    for (let k = 0; k < 90 && !T.hit(); k++) { blank(I); if (k === 2) I.aux = true; m.update(1 / 60); }
    check(up && o && o.ok && T.hit() && T.hit().id === 'wavePopMove', '파도 굴리기 lesson: W at the start climbs, I from the top takes the dummy', JSON.stringify({ up, st: h.st, o: !!o, hit: T.hit() && T.hit().id }));
  }
  // 로프에 걸기: walk up, a strike (J, or the K shove), and I the moment it lands: the strike is cancelled into the hang
  // (before, the strike's recovery outlasted the reel: 0 frames to press I in)
  const strikeThenI = (key, o = {}) => {
    const T = lesson('ropeHang'), { m, h, v, I } = T;
    if (o.fin != null) h.fin = o.fin;
    if (o.cd) h.hangCd = o.cd;
    if (o.set) h.auxSet = new Set(o.set);
    let n = 0, struck = 0, stand = 0, landed = 0, spent = 0, energy = h.fin;
    m.on('ropeHangStart', () => { spent = energy - h.fin; });
    for (; n < 60 * 4 && !T.hit(); n++) {
      blank(I);
      if (!struck && Math.abs(v.x - h.x) > (o.far || 44)) I.mx = 1;
      else if (!struck && ++stand > 8) { I[key] = true; struck = n; }
      if (struck && h.atk && h.atk.connected) landed = 1;
      if (struck && n > struck + 2 && h.st === 'ATTACK') I.aux = true;
      energy = h.fin;
      m.update(1 / 60);
    }
    return { T, h, v, landed, n, spent };
  };
  {
    const J = strikeThenI('atk'), K = strikeThenI('grab');
    check(J.landed && J.T.hit() && J.T.hit().id === 'ropeHung', `로프에 걸기 lesson: J lands, I straight after hangs the dummy (${(J.n / 60).toFixed(1)} s)`, JSON.stringify({ landed: J.landed, hit: J.T.hit(), v: J.v.st }));
    check(K.landed && K.T.hit() && K.T.hit().id === 'ropeHung', `… and after the K shove (${(K.n / 60).toFixed(1)} s)`, JSON.stringify({ landed: K.landed, hit: K.T.hit(), v: K.v.st }));
    const miss = strikeThenI('atk', { far: 120 }), cd = strikeThenI('atk', { cd: 5 }), none = strikeThenI('atk', { set: ['cutterCounter'] });
    check(!miss.T.hit() && !cd.T.hit() && cd.landed && !none.T.hit() && none.landed, 'no hang out of a strike that missed, while the 8 s wait runs, or without 로프에 걸기 in the slots', JSON.stringify({ miss: !!miss.T.hit(), cd: !!cd.T.hit(), none: !!none.T.hit() }));
    const low = strikeThenI('atk', { fin: 0 });
    check(J.spent === 15 && K.spent === 15 && low.landed && !low.T.hit() && low.h.fin < 15, 'the J and K cancels both cost 15 and require enough energy', JSON.stringify({ J: J.spent, K: K.spent, low: low.h.fin }));
  }
  { // the AI under the same rule (hard, only 로프에 걸기, a dummy that stands there): with its dice for it forced it
    // cancels like a person; at its own rate it is rare (the 로프에 걸기 goal does most of its hanging)
    const ai = force => {
      const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 8, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'ai', difficulty: 'hard', aux: ['ropeHang'], fin: B.finMax }, { char: 'dohyun', ctrl: 'dummy' }] });
      const a = m.fighters[0], d = m.fighters[1]; d.ai.behavior = 'idle';
      if (force) a.ai.wantsHangCancel = () => true;
      const orig = m.aux.hitCancel.bind(m.aux); let cancels = 0, hung = 0;
      m.aux.hitCancel = f => { const r = orig(f); if (r && f === a) cancels++; return r; };
      m.on('ropeHung', e => { if (e.a === a) hung++; });
      for (let n = 0; n < 60 * 40; n++) { if (d.hp < 30) d.hp = d.maxHp; m.update(1 / 60); }
      return { cancels, hung };
    };
    const F = ai(true), N = ai(false);
    check(F.cancels > 0 && F.hung >= F.cancels, `the AI cancels its own strikes into 로프에 걸기 by the same rule (dice forced: ${F.cancels} cancels, ${F.hung} hangs in 40 s)`);
    check(N.cancels <= 2, `at its own rate it seldom does (${N.cancels} cancels, ${N.hung} hangs in 40 s)`);
  }
}
// ---- the 보조 기술 menus driven by keys (2026-12-03): Tab's 상황 기술 page puts a learned move in a slot (Enter there
// once did nothing: the rows keep their group in `g`); 파식대 학원's menu takes the fee once and checks fame and money;
// the lesson's result teaches the move or leaves the retake free
{
  const { Career } = await import('../src/world/CareerManager.js');
  const { WorldScene } = await import('../src/world/WorldScene.js');
  const { InfoMenu, AuxLessonMenu } = await import('../src/world/menus.js');
  const { LOOKS } = await import('../src/data/looks.js');
  const keys = new Set(), menuKeys = new Set(), toasts = [];
  const game = { settings: { entrance: 0 }, input: { pressed: k => keys.has(k), menuPressed: k => menuKeys.has(k), rawPressed: () => false, label: a => ({ aux: 'I', info: 'Tab', fin: 'Space', grab: 'K', dodge: 'L', atk: 'J', up: 'W' })[a] || a }, audio: { sfx() {} } };
  const mkW = c => { const W = Object.assign(Object.create(WorldScene.prototype), { c, game, closed: 0, lessonFor: null }); W.toast = t => toasts.push(t); W.closeTop = () => { W.closed++; }; W.auxLesson = id => { W.lessonFor = id; }; return W; };
  const press = (menu, k, conf) => { keys.clear(); menuKeys.clear(); (conf ? menuKeys : keys).add(k); menu.update(1 / 60); keys.clear(); menuKeys.clear(); };
  {
    const c = Career.create(1, { name: '메뉴', style: 'all', look: LOOKS.rookie }), W = mkW(c);
    c.learnAux('cutterCounter'); c.learnAux('ropeHang');
    const T = new InfoMenu(W, 5), R = T.rows();
    check(R.length === 16 && R.slice(0, 3).every((r, i) => r.g === 'aux' && r.i === i), `상황 기술: the three I slots first, ${R.length} rows in all`, JSON.stringify(R.slice(0, 4)));
    press(T, 'down'); press(T, 'confirm', true);
    const P = T.pickAux && { slot: T.pickAux.slot, list: T.pickAux.list.join(), i: T.pickAux.i };
    check(P && P.slot === 1 && P.list === ',cutterCounter,ropeHang' && P.i === 2, 'Enter on slot 2 opens the picker on what is in it', JSON.stringify(P));
    press(T, 'up'); press(T, 'confirm', true);
    check(!T.pickAux && c.d.aux.slots.join() === ',cutterCounter,', 'picking 역습 커터 for slot 2 moves it there from slot 1', JSON.stringify(c.d.aux.slots));
    press(T, 'confirm', true); press(T, 'up'); press(T, 'confirm', true);
    check(!T.pickAux && c.d.aux.slots.join() === ',,', '(비우기) empties the slot', JSON.stringify(c.d.aux.slots));
    toasts.length = 0; press(T, 'down'); press(T, 'confirm', true);
    check(!T.pickAux && toasts.some(t => /레벨 10/.test(t)), 'the locked third slot says when it opens', JSON.stringify(toasts));
    press(T, 'down'); press(T, 'confirm', true);
    check(!T.pickAux && T.sel === 3, 'Enter on a row that is not a slot does nothing');
  }
  {
    const c = Career.create(2, { name: '학원', style: 'all', look: LOOKS.rookie }), d = c.d, W = mkW(c);
    d.money = 60000; d.fame = 0;
    const M = new AuxLessonMenu(W);
    press(M, 'confirm', true);
    check(W.lessonFor === 'ropeHang' && d.money === 30000 && d.auxPaid.ropeHang === 1 && W.closed === 1, 'the lesson menu: 로프에 걸기 paid (₩30,000) and off to the practice ring', JSON.stringify({ money: d.money, paid: d.auxPaid, go: W.lessonFor }));
    W.lessonFor = null; press(M, 'confirm', true);
    check(W.lessonFor === 'ropeHang' && d.money === 30000, 'a lesson not finished is free the next time');
    W.lessonFor = null; toasts.length = 0; press(M, 'down'); press(M, 'confirm', true);
    check(!W.lessonFor && toasts.some(t => /명성 10/.test(t)), '역습 커터 wants fame 10', JSON.stringify(toasts));
    d.fame = 10; toasts.length = 0; press(M, 'confirm', true);
    check(!W.lessonFor && d.money === 30000 && toasts.some(t => /모자란다/.test(t)), 'and ₩45,000: not enough money, nothing taken', JSON.stringify(toasts));
    // the lesson's result
    const R = Object.assign(Object.create(WorldScene.prototype), { c, game });
    R.toast = t => toasts.push(t);
    toasts.length = 0; R.afterMatch({ kind: 'auxLesson', offer: { aux: 'ropeHang', kind: 'auxLesson' }, res: { lesson: false, quit: true } });
    check(!d.aux.known.length && toasts.some(t => /수업료 없이/.test(t)), 'quit before the move landed: not learned, the retake is free');
    toasts.length = 0; const day = d.day, fat = d.fatigue;
    R.afterMatch({ kind: 'auxLesson', offer: { aux: 'ropeHang', kind: 'auxLesson' }, res: { lesson: true } });
    check(d.aux.known.join() === 'ropeHang' && d.aux.slots[0] === 'ropeHang' && toasts.some(t => /습득: 로프에 걸기/.test(t)) && d.day === day && d.fatigue === fat, 'the move landed: learned, in slot 1, and the lesson costs no time or fatigue', JSON.stringify({ A: d.aux, toasts }));
    toasts.length = 0; press(M, 'up'); press(M, 'confirm', true);
    check(M.sel === 0 && !W.lessonFor && toasts.some(t => /이미 배운/.test(t)), 'a move already learned is not sold again', JSON.stringify({ sel: M.sel, toasts }));
  }
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
