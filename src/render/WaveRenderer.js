// The wave match drawn (WaveMatch is the rules): the warning lights on the side in danger, the wave that comes over it
// and tears the rope off, the water round the ring (its dark body behind the wrestlers, its surface over their legs in
// front), the cargo crates afloat in front of the ring, the foam where somebody stands in it. The broken rope ends hang
// from the posts (ArenaRenderer). MatchScene leans the whole picture with the deck.
import { rect, line, glow, poly } from './painter.js';
import { drawText } from './pixelfont.js';
import { BALANCE as B } from '../data/balance.js';

const W640 = 640, H360 = 360;
// the warning on the side in danger: red lamps on its two posts, a red sweep over the floor out there
function warning(g, W, ar, camX) {
  const d = W.dir, k = W.warnT / B.waveWarn, on = Math.floor(W.t * 6) % 2 === 0;
  // the floor out there washed red, stronger as the wave comes
  const x0 = d < 0 ? 0 : Math.max(0, ar.ropeR + ar.apron - camX), x1 = d < 0 ? Math.min(W640, ar.ropeL - ar.apron - camX) : W640;
  if (x1 > x0) { g.globalAlpha = (on ? .16 : .08) + k * .12; rect(g, '#ff3b3b', x0, ar.floorY - 40, x1 - x0, H360 - ar.floorY + 40); g.globalAlpha = 1; }
  // the swell rising out at sea for the last stretch
  const r = Math.max(0, (W.warnT - (B.waveWarn - 1.2)) / 1.2);
  if (r > 0) wave(g, W, ar, camX, r * .85, 0);
}
// the wave: a wall of water rising beyond the rope, curling over it (k 0..1 coming in, crash 0..1 falling)
function wave(g, W, ar, camX, k, crash) {
  const d = W.dir, rx = (d < 0 ? ar.ropeL : ar.ropeR) - camX, far = rx + d * (260 - 200 * k), h = (40 + 110 * k) * (1 - crash * .9);
  const base = ar.floorY + 4, lip = rx + d * (30 - 50 * Math.min(1, k * 1.2));
  if (h < 4) return;
  const body = [[far + d * 60, base], [far, base - h * .55], [lip + d * 26, base - h], [lip, base - h * .82], [lip - d * 10, base - h * .55 + crash * 40], [rx - d * 6, base]];
  g.globalAlpha = .88; poly(g, '#1c5a8a', body); g.globalAlpha = .7; poly(g, '#2f86c4', body.map(([x, y]) => [x + d * 6, y + 8])); g.globalAlpha = 1;
  // the foam along the crest
  for (let i = 0; i < 14; i++) { const u = i / 13, x = far + (lip - far) * u, y = base - h * (.55 + .45 * Math.sin(u * Math.PI * .5)) - 2; rect(g, i % 3 ? '#e6f6ff' : '#ffffff', x - 2, y + Math.sin(W.t * 20 + i) * 2, 5, 3); }
  if (crash > 0) for (let i = 0; i < 10; i++) { const x = rx + d * (6 - i * 9), y = base - h * .4 - ((W.t * 160 + i * 23) % 50); rect(g, '#e6f6ff', x, y, 3, 3); }
}
function crate(g, x, y, w, tint) {
  const c = ['#8a5a2e', '#7a4f2a', '#946436'][tint], dark = '#4a2e16', lite = '#b07a44';
  rect(g, '#06070e', x - w / 2 - 1, y - 1, w + 2, 22); rect(g, c, x - w / 2, y, w, 20);
  rect(g, lite, x - w / 2, y, w, 2); rect(g, dark, x - w / 2, y + 9, w, 2);
  for (const sx of [x - w / 2 + 2, x + w / 2 - 4]) rect(g, dark, sx, y + 2, 2, 18);
  line(g, dark, x - w / 2 + 3, y + 3, x + w / 2 - 4, y + 18, 1);
}
export function drawWaveBack(g, W, m, camX) {
  const ar = m.arena;
  if (W.state === 'warn') warning(g, W, ar, camX);
  if (W.water > 0) {   // the dark body of the water round the ring, behind everyone
    const y = Math.round(W.surface());
    g.globalAlpha = .55 + .25 * W.water; rect(g, '#0a2a4a', 0, y, W640, H360 - y); g.globalAlpha = 1;
    for (let x = -((W.t * 18) % 24); x < W640; x += 24) rect(g, '#2f6f9f', x, y + 3 + Math.round(Math.sin((x + camX) * .05 + W.t * 2) * 1.5), 10, 1);
  }
  if (W.laneOn) for (const c of W.crates) { const x = Math.round(c.x - camX); if (x < -30 || x > W640 + 30) continue; crate(g, x, Math.round(W.top(c.x)), Math.round(c.w), c.tint); }
}
// the lamps on the two posts of the side in danger (over the front post, which is drawn over the wrestlers)
function lamps(g, W, ar, camX) {
  const d = W.dir, k = W.warnT / B.waveWarn, on = Math.floor(W.t * 6) % 2 === 0;
  const xf = (d < 0 ? ar.ropeL - 10 : ar.ropeR + 10) - camX, xb = (d < 0 ? ar.ropeL + 14 : ar.ropeR - 14) - camX, fr = ar.matY + 16, back = ar.matY - 22;
  for (const [x, y] of [[xf, fr - 70], [xb, back - 68]]) {
    rect(g, '#06070e', x - 5, y - 7, 11, 9); rect(g, on ? '#ff3b3b' : '#8a1a1a', x - 4, y - 6, 9, 7); rect(g, on ? '#ffd0d0' : '#c23a3a', x - 2, y - 5, 3, 2);
    if (on) { glow(g, x, y - 3, 26 + k * 14, '#ff3b3b', .6); const a = W.t * 7; line(g, 'rgba(255,90,90,.5)', x, y - 3, x + Math.cos(a) * 30, y - 3 + Math.sin(a) * 12, 1); }
  }
}
export function drawWaveFront(g, W, m, camX) {
  const ar = m.arena;
  if (W.state === 'warn') lamps(g, W, ar, camX);
  if (W.state === 'broken' && W.breakT != null && W.t - W.breakT < 1.1) wave(g, W, ar, camX, 1, (W.t - W.breakT) / 1.1);
  if (W.water <= 0) return;
  // the surface over the legs of those standing in it, and the foam round them
  const y = Math.round(W.surface());
  g.globalAlpha = .42 * W.water; rect(g, '#2f86c4', 0, y, W640, H360 - y); g.globalAlpha = .8 * W.water;
  for (let x = -((W.t * 30) % 16); x < W640; x += 16) rect(g, '#bfe6ff', x, y + Math.round(Math.sin((x + camX) * .08 + W.t * 3)), 7, 1);
  g.globalAlpha = 1;
  for (const f of m.fighters) {
    if (!f.wet) continue;
    const x = Math.round(f.x - camX), s = Math.sin(W.t * 9 + f.idx);
    rect(g, '#e6f6ff', x - 12 - s, y - 1, 7, 2); rect(g, '#e6f6ff', x + 5 + s, y - 1, 7, 2); rect(g, '#ffffff', x - 2, y - 2, 4, 1);
  }
}
// the lean coming: a big arrow over the ring (screen space, the HUD layer)
export function drawWaveHud(g, W, m) {
  const T = W.tilt;
  if (W.state === 'warn') {
    const left = B.waveWarn - W.warnT, on = Math.floor(W.t * 4) % 2 === 0;
    drawText(g, `파도 경보 · ${W.side === 'L' ? '왼쪽' : '오른쪽'} 로프 위험 ${left.toFixed(1)}`, 320, 50, { size: 11, align: 'c', color: on ? '#ff8a8a' : '#ffd0d0', outline: '#05060f' });
  }
  if (!T) return;
  const cx = 320, cy = 66, d = T.dir, warn = T.t < B.tiltWarn, on = Math.floor(W.t * 5) % 2 === 0;
  if (warn) drawText(g, `큰 파도! 갑판이 ${d < 0 ? '왼쪽' : '오른쪽'}으로 기운다 ${(B.tiltWarn - T.t).toFixed(1)}`, cx, 50, { size: 11, align: 'c', color: on ? '#9fd6ff' : '#e6f6ff', outline: '#05060f' });
  const len = warn ? 26 : 26 + 16 * T.k, col = warn ? (on ? '#9fd6ff' : '#4a8ab8') : '#49d6ff';
  rect(g, '#05060f', cx - len - 2, cy - 3, len * 2 + 4, 7); rect(g, col, cx - len, cy - 1, len * 2, 3);
  const tip = cx + d * (len + 6);
  poly(g, '#05060f', [[tip + d * 3, cy], [tip - d * 9, cy - 8], [tip - d * 9, cy + 8]]); poly(g, col, [[tip, cy], [tip - d * 7, cy - 6], [tip - d * 7, cy + 6]]);
  if (!warn) drawText(g, '기울어짐', cx, cy + 7, { size: 11, align: 'c', color: '#9fd6ff', outline: '#05060f' });
}
