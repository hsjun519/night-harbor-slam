// The collapsing deck drawn (CollapseDeck is the rules): the riveted plates in the middle of the mat with their hazard
// edge, the cracks a slam has left (a jagged line with branches and a dip in the plate, not just a darker colour), the
// holes with their torn edges, and what falls through just after one gives way. The girders and the ladders under the
// raised ring are baked with the ring (ArenaRenderer.deckFrame / deckLadder).
import { rect, line } from './painter.js';
import { RNG, clamp } from '../core/util.js';

function crack(g, T, x0, w, y0, y1) {
  const r = new RNG(T.seed + 1), pts = [];
  let px = x0 + 3, py = y0 + (y1 - y0) * (.3 + r.next() * .4);
  pts.push([px, py]);
  while (px < x0 + w - 4) { px += 4 + r.next() * 6; py = clamp(py + (r.next() - .5) * 11, y0 + 2, y1 - 6); pts.push([px, py]); }
  const fresh = T.t < .35, col = fresh ? '#ffffff' : '#07080e';
  for (let i = 1; i < pts.length; i++) { line(g, '#07080e', pts[i - 1][0], pts[i - 1][1] + 1, pts[i][0], pts[i][1] + 1, 2); line(g, col, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 1); }
  for (let i = 1; i < pts.length - 1; i += 2) {   // branches off the main line
    const [bx, by] = pts[i], up = r.next() < .5 ? -1 : 1, ex = bx + (r.next() - .5) * 10, ey = clamp(by + up * (5 + r.next() * 7), y0 + 1, y1 - 5);
    line(g, '#07080e', bx, by, ex, ey, 1);
  }
  for (let i = 0; i < 4; i++) rect(g, '#8a96b8', x0 + 4 + r.next() * (w - 8), y0 + 2 + r.next() * (y1 - y0 - 8), 2, 1);   // splinters lifted out of it
}
function hole(g, T, x0, w, y0, y1, floorY) {
  const r = new RNG(T.seed + 7);
  rect(g, '#020306', x0, y0, w, y1 - y0 + 2);
  for (let x = x0; x < x0 + w; x += 3) { const h = 1 + Math.floor(r.next() * 4); rect(g, '#3a4458', x, y0, 3, h); rect(g, '#2a3040', x, y1 - h + 1, 3, h); }   // the torn rim
  for (const ex of [x0, x0 + w - 3]) for (let y = y0; y < y1; y += 3) rect(g, '#3a4458', ex + (r.next() * 2 | 0), y, 2 + (r.next() * 2 | 0), 3);
  if (T.t < 1.1) for (let i = 0; i < 12; i++) {   // the plate's pieces going down to the lower deck
    const k = clamp(T.t * 1.5 - i * .04, 0, 1), y = y1 + k * k * (floorY - y1), x = x0 + 4 + (i * 13) % Math.max(4, w - 8) + Math.sin(i * 2 + T.t * 8) * 3;
    if (k > 0 && k < 1) rect(g, i % 2 ? '#4a5670' : '#8a96b8', x, y, 3 + (i % 3), 2);
  }
}
export function drawDeckBack(g, D, m, camX) {
  const ar = m.arena, back = ar.matY - 22, front = ar.matY + 16;
  for (const T of D.tiles) {
    const x0 = Math.round(T.x0 - camX), x1 = Math.round(T.x1 - camX), w = x1 - x0;
    if (x1 < -10 || x0 > 650) continue;
    if (T.hole) { hole(g, T, x0, w, back, front, ar.floorY); continue; }
    // a plate let into the mat: steel a shade off the canvas, a yellow-and-black border painted round it, rivets; a cracked
    // one sinks a little (darker inside the border)
    const sag = T.cracks ? 1 : 0;
    rect(g, T.cracks ? '#2c3448' : '#3a4660', x0, back, w, front - back);
    if (sag) rect(g, '#222838', x0 + 3, back + 3, w - 6, front - back - 6);
    for (let x = x0; x < x1; x += 4) { const c = (x - x0) % 8 < 4 ? '#e0b84a' : '#16161c'; rect(g, c, x, back, Math.min(4, x1 - x), 2); rect(g, c, x, front - 2, Math.min(4, x1 - x), 2); }
    for (let y = back; y < front; y += 4) { const c = (y - back) % 8 < 4 ? '#e0b84a' : '#16161c'; rect(g, c, x0, y, 2, Math.min(4, front - y)); rect(g, c, x1 - 2, y, 2, Math.min(4, front - y)); }
    for (const [rx, ry] of [[x0 + 5, back + 5], [x1 - 7, back + 5], [x0 + 5, front - 7], [x1 - 7, front - 7]]) rect(g, '#7a88a8', rx, ry, 2, 1);
    if (T.cracks) crack(g, T, x0, w, back + sag, front);
  }
}
