// The 2026-12-03 batch: the whip loop, the catch, and (as they land) the I key, the rope hang, the rope moves, the
// corner dives and the 보조 기술 slots. Run: node tests/moves1203.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { getUpStun } from '../src/combat/StunSystem.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const blank = I => { I.mx = 0; I.up = I.down = I.downEdge = I.jump = I.atk = I.grab = I.dodge = I.fin = false; I.slot = null; if ('sit' in I) I.sit = false; };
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

console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
