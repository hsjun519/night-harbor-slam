// The LEVIATHAN at the pier, seen from the street: too big for the screen, its hull running past the edge of the
// world and its decks past the top of the sky. It changes with each wave (white and navy; then lit, flagged and with
// a board; then armoured, the blue whale on its side), leaves (shipGo), sinks (sink), and on the day of the omens it
// is only a shape on the horizon. The harbour's scars after the first invasion are drawn here too.
import { rect, bands, ellipse, poly, line, glow } from '../render/painter.js';
import { shade } from '../render/palette.js';
import { drawText } from '../render/pixelfont.js';
import { drawEmblem } from '../render/shipArt.js';
import { shipDocked, shipLook, oceanState, harborScarred, stateAtLeast, domeWrecked } from './ocean.js';

export const SHIP_GANGWAY = 2316;   // where the gangway comes down onto the old pier (the street's walkable end is 2330)
export const SHIP_X0 = 1880;   // the stern, behind the loading dock; the bow is somewhere past the end of the world
const HULL_TOP = 150, WATER = 330, DECK = 26;
// where the ship is drawn this frame: docked, or the cutscene's departure / sinking / arrival
function placement(d, W) {
  const fx = (W && W.cineFx) || {}, t = W ? W.t : 0;
  if (fx.shipArrive) { const k = Math.min(1, (t - fx.shipArriveT) / (fx.shipArrive.dur || 5)), e = 1 - Math.pow(1 - k, 3); return { dx: Math.round((1 - e) * 1400), dy: 0, tilt: 0, lights: 1, look: fx.shipArrive.look || 1 }; }
  if (fx.shipGo) { const k = Math.min(1, (t - fx.shipGoT) / (fx.shipGo.dur || 6)); return { dx: Math.round(k * k * 1500), dy: 0, tilt: 0, lights: 1, look: fx.shipGo.look || shipLook(d) || 1, damaged: fx.shipGo.damaged }; }
  if (fx.sink) { const k = Math.min(1, (t - fx.sinkT) / (fx.sink.dur || 9)); return { dx: 0, dy: Math.round(k * k * 420), tilt: k * .05, lights: Math.max(0, 1 - k * 1.6), look: 3, sinking: k }; }
  if (fx.shipGone || fx.silhouette) return null;
  if (!shipDocked(d)) return null;
  return { dx: 0, dy: 0, tilt: 0, lights: 1, look: shipLook(d), damaged: oceanState(d) === 'MANAGER_RESCUED' };
}
// behind the street's buildings: the hull and the decks
// the lighthouse lantern on top of 등대 돔 (lit at night), or the broken stump the first invasion left of it
function domeTop(g, d, cam, W, wrecked) {
  const cx = 2166 - Math.round(cam), base = 192, sl = W && W.skyOver != null ? W.skyOver : d.slot;
  if (cx < -40 || cx > 680) return;
  if (wrecked) {
    poly(g, '#05060f', [[cx - 9, base - 66], [cx - 9, base - 83], [cx - 4, base - 78], [cx, base - 87], [cx + 5, base - 79], [cx + 9, base - 85], [cx + 9, base - 66]]);
    poly(g, '#a8a49a', [[cx - 8, base - 67], [cx - 8, base - 81], [cx - 4, base - 76], [cx, base - 85], [cx + 5, base - 77], [cx + 8, base - 82], [cx + 8, base - 67]]);
    rect(g, '#4a4440', cx - 8, base - 74, 16, 3); rect(g, '#2a2424', cx - 3, base - 82, 2, 8);
    return;
  }
  rect(g, '#05060f', cx - 9, base - 96, 18, 28); rect(g, '#f2efe4', cx - 8, base - 95, 16, 26); rect(g, '#c2333f', cx - 8, base - 84, 16, 5);
  rect(g, '#05060f', cx - 11, base - 110, 22, 16); rect(g, '#2a2236', cx - 10, base - 109, 20, 14); rect(g, '#ffe27a', cx - 7, base - 107, 14, 10); rect(g, '#fff6d0', cx - 3, base - 106, 4, 8);
  poly(g, '#05060f', [[cx - 13, base - 109], [cx + 13, base - 109], [cx, base - 122]]); poly(g, '#c2333f', [[cx - 11, base - 110], [cx + 11, base - 110], [cx, base - 120]]);
  if (sl === 2) glow(g, cx, base - 102, 34, '#ffe27a', .35);
}
export function drawShipBack(g, c, cam, W) {
  const d = c.d, fx = (W && W.cineFx) || {}, t = W ? W.t : 0;
  if (fx.silhouette || (['INVASION_WARNING', 'FIRST_INVASION_PENDING'].includes(oceanState(d)) && !fx.shipArrive)) silhouette(g, cam, t, fx.silhouette ? 1 : .55);
  const P = placement(d, W);
  if (!P) return;
  const x0 = SHIP_X0 - Math.round(cam) + P.dx, top = HULL_TOP + P.dy, L = P.look, arm = L >= 3;
  if (x0 > 680) return;
  g.save();
  if (P.sinking != null) { g.beginPath(); g.rect(0, 0, 640, WATER + 4); g.clip(); }
  // the superstructure: ten decks of white, the rows of windows, the lifeboats, the bridge high above
  const sup = arm ? '#c9cfda' : '#eef1f6', supD = shade(sup, -.18);
  for (let k = 0; k < 7; k++) {
    const y = top - (k + 1) * DECK, inset = 20 + k * 14;
    if (y + DECK < -2) break;
    rect(g, '#05060f', x0 + inset - 2, y - 1, 1200, DECK + 1); rect(g, k % 2 ? sup : supD, x0 + inset, y, 1200, DECK); rect(g, shade(sup, .1), x0 + inset, y, 1200, 2);
    for (let wx = x0 + inset + 14; wx < 660; wx += 18) { const lit = P.lights > ((wx * 7 + k * 13) % 10) / 10 && ((wx + k * 7) % 5 !== 0); rect(g, '#05060f', wx - 1, y + 7, 11, 11); rect(g, arm && k < 2 ? '#3a404c' : lit ? (k % 3 ? '#ffe0a0' : '#fff3cf') : '#2a3040', wx, y + 8, 9, 9); }
    if (k === 1 || k === 3) for (let bx = x0 + inset + 40; bx < 660; bx += 150) { rect(g, '#05060f', bx - 1, y + DECK - 9, 52, 10); rect(g, arm ? '#a83a2a' : '#e8603a', bx, y + DECK - 8, 50, 8); rect(g, '#f2efe4', bx + 4, y + DECK - 8, 42, 2); }
  }
  // the hull: navy (armour plates in the last wave), the gold stripe, the portholes, the name
  rect(g, '#05060f', x0 - 2, top - 2, 1300, WATER - top + 30);
  bands(g, x0, top, 1300, WATER - top + 28, arm ? ['#262b36', '#20242e', '#1a1e28', '#14171f'] : ['#1c2a4e', '#182444', '#141e3a', '#101830']);
  poly(g, arm ? '#262b36' : '#1c2a4e', [[x0, top], [x0 - 40, top + 30], [x0 - 52, WATER - 30], [x0 - 30, WATER + 28], [x0, WATER + 28]]);   // the rounded stern
  rect(g, arm ? '#8a6a2a' : '#c9a22e', x0 - 40, top + 22, 1340, 4);
  for (let px = x0 + 26; px < 660; px += 34) { const lit = P.lights > ((px * 3) % 10) / 10; ellipse(g, '#05060f', px, top + 52, 6, 6); ellipse(g, arm ? '#5a606e' : '#c9a22e', px, top + 52, 5, 5); ellipse(g, lit ? '#ffe0a0' : '#1a2030', px, top + 52, 3, 3); }
  if (arm) { for (let px = x0; px < 680; px += 64) { rect(g, '#05060f', px, top + 70, 2, WATER - top - 40); for (let y = top + 78; y < WATER; y += 18) { rect(g, '#5a606e', px + 6, y, 2, 2); rect(g, '#5a606e', px + 54, y, 2, 2); } } rect(g, '#3a404c', x0 - 30, top + 66, 1330, 3); }
  drawText(g, arm ? 'THE BLUE WHALE' : 'LEVIATHAN', x0 + 40, top + 72, { scale: 2, color: arm ? '#9fd6ff' : '#eef1f6', outline: '#05060f' });
  drawText(g, '선항 레슬링', x0 + 44, top + 98, { size: 11, color: arm ? '#c9a22e' : '#c9a22e' });
  if (arm) drawEmblem(g, 'whale', x0 + 420, top + 110, 220, '#3f78c0', { belly: '#9fd6ff', dark: '#14306a' });
  else drawEmblem(g, 'crest', x0 + 330, top + 100, 60, '#c9a22e', { belly: '#eef1f6', dark: '#0e1628' });
  // the second wave: string lights, a board on the side, more flags
  if (L === 2) {
    for (let x = x0 + 30; x < 660; x += 8) { const y = top - 6 + Math.round(Math.sin((x - x0) * .03) * 5); rect(g, '#2a2440', x, y, 1, 1); if ((x / 8 | 0) % 2 === 0) rect(g, ['#ffd27a', '#ff8fc4', '#7fe0ff'][(x / 8 | 0) % 3], x, y + 1, 2, 2); }
    const bx = x0 + 520; rect(g, '#05060f', bx - 3, top + 34, 186, 40); rect(g, '#0a0e1c', bx - 1, top + 36, 182, 36); drawText(g, Math.floor(t * .5) % 2 ? 'THE SEVEN-FLOOR CHALLENGE' : 'OCEAN WRESTLING', bx + 90, top + 40, { size: 11, align: 'c', color: '#ffd65a' }); drawText(g, '두 번째 파도', bx + 90, top + 54, { size: 11, align: 'c', color: '#9fd6ff' });
  }
  if (P.damaged) for (const [x, y] of [[x0 + 160, top + 40], [x0 + 420, top + 20], [x0 + 300, top - 60]]) { ellipse(g, '#05060f', x, y, 18, 12); ellipse(g, '#2a1a1a', x, y, 14, 9); if (Math.floor(t * 8 + x) % 2) glow(g, x, y, 16, '#ff8a3a', .3); }
  // flags on the masts (some are off the top of the screen, so the stays run up out of sight)
  for (let i = 0; i < (L >= 2 ? 6 : 3); i++) { const fx2 = x0 + 120 + i * 120, fy = top - 7 * DECK + 6; if (fx2 > 660) break; rect(g, '#05060f', fx2 - 1, fy - 40, 3, 42); for (let k = 0; k < 18; k++) { const y = fy - 38 + Math.round(Math.sin(t * 3 + i + k * .4) * 2 * (k / 18)); rect(g, k < 2 ? '#0e1628' : arm ? '#2f5f92' : i % 2 ? '#16213e' : '#eef1f6', fx2 + 2 + k, y, 1, 12); } drawEmblem(g, 'whale', fx2 + 11, fy - 32, 12, arm ? '#ffd65a' : i % 2 ? '#eef1f6' : '#16213e'); }
  g.restore();
}
// in front of the street: the gangway onto the pier, the reflections of the ship's lights on the water
export function drawShipFront(g, c, cam, W) {
  const d = c.d, P = placement(d, W), t = W ? W.t : 0, ox = -Math.round(cam);
  if (!P) return;
  if (P.lights > .05) for (let i = 0; i < 26; i++) { const x = 2300 + ((i * 37) % 480) + ox + P.dx, y = 304 + ((i * 13) % 50), w = 4 + (i % 5) * 3, j = Math.round(Math.sin(t * 2 + i) * 3); if (x > -20 && x < 660) { g.globalAlpha = .35 * P.lights; rect(g, i % 4 ? '#ffe0a0' : '#9fd6ff', x + j, y, w, 1); g.globalAlpha = 1; } }
  if (P.dx || P.dy) return;   // no gangway while it moves
  const gx = 2316 + ox, L = P.look;
  if (gx < -80 || gx > 720) return;
  // the gangway, from an open door in the hull down to the pier
  rect(g, '#05060f', gx + 8, 222, 40, 42); rect(g, '#ffe0a0', gx + 10, 224, 36, 38); rect(g, '#2a3040', gx + 10, 224, 36, 4);
  poly(g, '#05060f', [[gx - 26, 302], [gx + 14, 258], [gx + 46, 258], [gx + 6, 302]]); poly(g, L === 2 ? '#a8323f' : '#8a94b0', [[gx - 22, 300], [gx + 15, 260], [gx + 43, 260], [gx + 6, 300]]);
  for (let k = 0; k < 6; k++) rect(g, '#05060f', gx - 18 + k * 6, 298 - k * 7, 30, 1);
  line(g, '#c9a22e', gx - 26, 282, gx + 14, 238); line(g, '#c9a22e', gx + 6, 282, gx + 46, 238);
  rect(g, '#05060f', gx - 40, 236, 54, 16); rect(g, L >= 3 ? '#9fd6ff' : '#c9a22e', gx - 39, 237, 52, 14); drawText(g, '승선구', gx - 13, 238, { size: 11, align: 'c', color: '#05060f' });
}
// the omens: a long shape far out on the sea, a few lights, the fog
function silhouette(g, cam, t, k) {
  const x = 980 - Math.round(cam * .4), y = 226;
  g.globalAlpha = .55 * k;
  rect(g, '#3a4466', x, y - 10, 240, 10); rect(g, '#3a4466', x + 30, y - 22, 170, 12); rect(g, '#3a4466', x + 60, y - 32, 100, 10); rect(g, '#3a4466', x + 96, y - 52, 16, 20);
  for (let i = 0; i < 9; i++) if ((Math.floor(t * 2) + i) % 4) rect(g, '#ffe0a0', x + 40 + i * 18, y - 18, 2, 2);
  g.globalAlpha = .22 * k; for (let i = 0; i < 5; i++) rect(g, '#c9d4ff', x - 60 + ((i * 70 + t * 10) % 380), y - 4 + (i % 2) * 4, 120, 3);
  g.globalAlpha = 1;
}
// what the first invasion left on the street: broken crates, a bent lamp, torn awnings, planks on the dock
export function drawScars(g, c, cam, W) {
  const d = c.d, fx = (W && W.cineFx) || {};
  domeTop(g, d, cam, W, domeWrecked(d) || !!fx.scars);
  // the lighthouse dome: a hole torn across the dome, the lantern broken off, the sign hanging by one corner, the
  // doors taped off, rubble at its foot (the dome is drawn in locations.js: base 2056..2276, its top at y 192)
  if (domeWrecked(d) || fx.scars) {
    const x = 2056 - Math.round(cam), cx = x + 110, base = 192;
    if (x > -260 && x < 700) {
      poly(g, '#05060f', [[cx - 74, base - 38], [cx - 52, base - 56], [cx - 30, base - 46], [cx - 8, base - 70], [cx + 18, base - 52], [cx + 44, base - 62], [cx + 70, base - 34], [cx + 46, base - 26], [cx + 22, base - 38], [cx - 6, base - 24], [cx - 40, base - 30]]);
      for (const [dx, dy] of [[-56, -44], [-14, -58], [30, -50], [58, -38]]) { rect(g, '#2a2246', cx + dx, base + dy, 12, 4); rect(g, '#4a3a70', cx + dx + 2, base + dy - 3, 7, 3); }
      rect(g, '#2a2236', cx - 58, base + 4, 116, 24); line(g, '#ffd65a', cx - 52, base + 10, cx + 40, base + 30, 3); line(g, '#ffd65a', cx - 52, base + 10, cx - 46, base + 4, 2);
      for (let i = 0; i < 3; i++) { rect(g, '#ffd65a', cx - 34, base + 46 + i * 18, 68, 4); for (let k = 0; k < 68; k += 10) rect(g, '#1a1a1a', cx - 34 + k, base + 46 + i * 18, 5, 4); }
      rect(g, '#120c1e', cx - 44, base + 28, 88, 16); rect(g, '#c2333f', cx - 43, base + 29, 86, 14); drawText(g, '붕괴 — 출입 금지', cx, base + 30, { size: 11, align: 'c', color: '#ffffff' });
      for (const [dx, w, h] of [[-20, 22, 9], [10, 12, 6], [190, 26, 10], [226, 14, 6]]) { rect(g, '#120c1e', x + dx - 1, 300 - h - 1, w + 2, h + 1); rect(g, '#6a6a7a', x + dx, 300 - h, w, h); }
    }
  }
  if (!harborScarred(d) && !fx.scars) return;
  const ox = -Math.round(cam), late = stateAtLeast(d, 'SHIP_SUNK');
  for (const [x, y, w, h, col] of [[1750, 286, 26, 14, '#6a4a2a'], [1786, 292, 18, 8, '#8a6a4a'], [1862, 288, 30, 12, '#5a3a22']]) { rect(g, '#05060f', x + ox - 1, y - 1, w + 2, h + 2); rect(g, col, x + ox, y, w, h); line(g, '#2a1a10', x + ox + 2, y + 1, x + ox + w - 3, y + h - 2); }
  for (const [x, w] of [[262, 60], [470, 44]]) { poly(g, '#a8323f', [[x + ox, 196], [x + w + ox, 196], [x + w - 8 + ox, 214], [x + w - 18 + ox, 204], [x + w - 30 + ox, 218], [x + 10 + ox, 206]]); }
  if (!late) { const lx = 1110 + ox; line(g, '#1a1d33', lx, 300, lx + 10, 214, 3); rect(g, '#1a1d33', lx + 4, 210, 16, 3); }
  for (const [x, y] of [[2120, 296], [2200, 297], [1990, 295]]) { rect(g, '#05060f', x + ox, y, 22, 4); rect(g, '#5a4a3e', x + ox + 1, y + 1, 20, 2); }
  for (const x of [600, 1200, 1650]) { line(g, '#14141e', x + ox, 301, x + 14 + ox, 312); line(g, '#14141e', x + 14 + ox, 312, x + 8 + ox, 322); }
}
