// 심연's 심해 낙하 (2026-12-06): the hole a body was driven through, in the mat at the fighters' depth (WrestlingMoveSystem
// abyssBreak). Torn canvas round a black pit, the padding and the broken boards in its far wall, cracks running out over the
// mat and the apron split below it, a deep-sea glow far down. After H.open s it closes clean in H.close s: the dark shrinks
// to nothing under new canvas behind a white seam that fades, and nothing of it is left. Whoever is going down through it
// (or coming back up) is cut off at its near lip, darkened inside it, and the lip is drawn again over them (FighterRenderer).
import { rect, line, poly } from './painter.js';
import { RNG, clamp01 } from '../core/util.js';

const HD = 12;   // half the hole's depth on screen: the mat is seen from a little above
const N = 24;
export function holeGeom(H) {
  if (H.pts) return H.pts;
  const r = new RNG(H.seed + 1), hw = H.w / 2, pts = [];
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, j = i === 0 || i === N / 2 ? 1 : .86 + r.next() * .2, k = .8 + r.next() * .32; pts.push([Math.cos(a) * hw * j, Math.sin(a) * HD * k]); }
  H.pts = pts;
  H.cracks = Array.from({ length: 10 }, (_, i) => ({ side: i % 2 ? 1 : -1, a: (r.next() - .5) * .9, len: 12 + r.next() * 34, y0: (r.next() - .5) * HD * 1.2, br: r.next() }));
  H.boards = Array.from({ length: Math.ceil(H.w / 3) + 2 }, () => 2 + Math.floor(r.next() * 5));
  H.flaps = Array.from({ length: N }, () => r.next());
  return pts;
}
export const holeY = ar => ar.matY + 1;
// the dark holds while the body comes back up out of it (WrestlingMoveSystem RISE_PART), then shrinks to nothing under them
const LAG = .35;
export function holeShut(H) { return H.t <= H.open ? 0 : clamp01((H.t - H.open - H.close * LAG) / (H.close * (1 - LAG))); }
const smooth = k => k * k * (3 - 2 * k);
// the back arc's height at x (relative to the centre), for the far wall
function backY(pts, x) {
  let best = 0, bd = 1e9;
  for (const [px, py] of pts) if (py <= 0) { const d = Math.abs(px - x); if (d < bd) { bd = d; best = py; } }
  return best;
}
export function drawHole(g, ar, H, camX, M, apron) {
  const pts = holeGeom(H), cx = Math.round(H.x - camX), cy = holeY(ar), k = holeShut(H), e = smooth(k), fade = 1 - e, hw = H.w / 2, t = H.t;
  const at = s => pts.map(([px, py]) => [cx + px * s, cy + py * s]);
  const C = M || ['#0b1630', '#2f4f8f', '#1f3a7a', '#162a58', '#0c1838'];
  // the apron split below it (a ring with a skirt): the blow went right through to the floor
  if (apron && fade > 0) {
    const r = new RNG(H.seed + 5), front = ar.matY + 16;
    g.globalAlpha = fade;
    for (const dx of [-hw * .35, hw * .2]) {
      let x = cx + dx, y = front + 1;
      for (let i = 0; i < 6; i++) { const nx = x + (r.next() - .5) * 8, ny = y + 3 + r.next() * 4; line(g, '#020306', x, y, nx, ny, 2); line(g, '#5a6684', x + 1, y, nx + 1, ny, 1); x = nx; y = ny; }
    }
    g.globalAlpha = 1;
  }
  // cracks running out over the mat
  if (fade > 0) {
    g.globalAlpha = fade;
    for (const c of H.cracks) {
      const x0 = cx + c.side * hw * .92, y0 = cy + c.y0 * .5, x1 = x0 + c.side * Math.cos(c.a) * c.len, y1 = y0 + Math.sin(c.a) * c.len * .28;
      line(g, '#05060c', x0, y0, x1, y1, 1); line(g, C[1], x0, y0 - 1, x1, y1 - 1, 1);
      if (c.br > .45) { const bx = (x0 + x1) / 2, by = (y0 + y1) / 2; line(g, '#05060c', bx, by, bx + c.side * 7, by + (c.br - .7) * 10, 1); }
    }
    g.globalAlpha = 1;
  }
  // closing: new canvas comes in under the dark as it shrinks
  if (k > 0) poly(g, C[2], at(1.02));
  const s = 1 - e;
  if (s > .02) {
    poly(g, '#05060c', at(s * 1.06));   // the torn edge's shadow
    poly(g, '#010205', at(s));
    // the far wall: canvas, the padding under it, the boards broken off with their splinters hanging
    if (fade > .05) {
      for (let x = -hw * s + 2, i = 0; x < hw * s - 2; x += 3, i++) {
        const y = cy + backY(pts, x / s) * s, n = H.boards[i % H.boards.length];
        rect(g, C[3], cx + x, y + 1, 3, 1);
        rect(g, '#252b3a', cx + x, y + 2, 3, 2);
        rect(g, (i & 1) ? '#5a3c22' : '#4a3020', cx + x, y + 4, 3, Math.min(n, HD * s));
        if (n >= 5) rect(g, '#2e1e12', cx + x + 1, y + 4 + n, 1, 2);
      }
      // far down: the deep sea's glow, breathing
      const a = (.22 + Math.sin(t * 3.1) * .06) * fade;
      g.globalAlpha = a; poly(g, '#0e2a6a', at(s * .5).map(([x, y]) => [x, y + 3])); g.globalAlpha = a * .6; poly(g, '#3a7ad8', at(s * .2).map(([x, y]) => [x, y + 4])); g.globalAlpha = 1;
    }
    // the torn rim: flaps of canvas bent in over the edge
    for (let i = 0; i < N; i++) {
      if (H.flaps[i] < .35) continue;
      const [px, py] = pts[i], x = cx + px * s, y = cy + py * s, inx = -px / hw, iny = -py / HD;
      rect(g, C[1], x, y, 2, 1); rect(g, C[2], x + inx * 2, y + iny * 1.5, 2, 1);
    }
  }
  // the seam of the new canvas, white, fading
  if (k > 0 && k < 1) {
    g.globalAlpha = 1 - k; g.strokeStyle = '#e8f6ff'; g.lineWidth = 1; g.beginPath(); at(1.02).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); g.globalAlpha = 1;
  }
}
// the near lip again, over a body going down through the hole
export function drawHoleLip(g, ar, H, camX, M) {
  const pts = holeGeom(H), cx = Math.round(H.x - camX), cy = holeY(ar), s = 1 - smooth(holeShut(H));
  if (s <= .02) return;
  const C = M || ['#0b1630', '#2f4f8f', '#1f3a7a', '#162a58', '#0c1838'];
  for (let i = 0; i <= N / 2; i++) {
    const [px, py] = pts[i], [qx, qy] = pts[(i + 1) % N], x0 = cx + px * s, y0 = cy + py * s, x1 = cx + qx * s, y1 = cy + qy * s;
    line(g, C[2], x0, y0 + 1, x1, y1 + 1, 2); line(g, C[1], x0, y0, x1, y1, 1);
    if (H.flaps[i] > .5) rect(g, C[1], x0, y0 - 1, 2, 1);
  }
}
// a body going through it is cut off at the near lip: above the mat everywhere, and inside the pit down to its front edge
export function clipAboveHole(g, ar, H, camX) {
  const pts = holeGeom(H), cx = H.x - camX, cy = holeY(ar), mat = ar.matY + 1, s = Math.max(.02, 1 - smooth(holeShut(H)));
  g.beginPath(); g.moveTo(-4000, -4000); g.lineTo(4000, -4000); g.lineTo(4000, mat); g.lineTo(cx + pts[0][0] * s, mat);
  for (let i = 0; i <= N / 2; i++) g.lineTo(cx + pts[i][0] * s, cy + pts[i][1] * s);
  g.lineTo(-4000, mat); g.closePath(); g.clip();
}
// darkness inside the pit, on the body canvas (source-atop): deeper is darker
export function darkenInHole(bg, ox, oy, ar, H, camX) {
  const cx = H.x - camX, cy = holeY(ar), s = 1 - smooth(holeShut(H)), hw = H.w / 2 * s, top = cy - HD * .7 * s;
  if (s <= .02) return;
  bg.save(); bg.globalCompositeOperation = 'source-atop'; bg.fillStyle = '#010205';
  const steps = [.3, .5, .7, .88], bh = (cy + HD * s - top) / steps.length;
  steps.forEach((a, i) => { bg.globalAlpha = a; bg.fillRect(Math.round(cx - hw - ox), Math.round(top + i * bh - oy), Math.round(hw * 2), Math.ceil(bh)); });
  bg.globalAlpha = .96; bg.fillRect(Math.round(cx - hw - ox), Math.round(cy + HD * s - oy), Math.round(hw * 2), 400);
  bg.restore();
}
