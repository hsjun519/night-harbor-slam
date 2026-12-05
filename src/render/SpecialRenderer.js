// Special-match structures: the steel cage round the ring, the cell round the whole floor, the ladder and the case
// hanging over the ring. Mesh walls are baked once per arena; the ladder and the case are drawn every frame.
import { rect, line, glow } from './painter.js';
import { drawText } from './pixelfont.js';
import { BALANCE as B } from '../data/balance.js';
import { J } from '../anim/skeleton.js';
import { pillarX, pillarAt } from '../combat/Unyielding.js';
import { drawWaveBack, drawWaveFront } from './WaveRenderer.js';
import { drawDeckBack } from './DeckRenderer.js';

const mk = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
const cache = new WeakMap();
// chain link: two diagonal dot lattices
function mesh(g, x0, y0, x1, y1, col, step, clip) {
  g.fillStyle = col;
  for (let y = Math.floor(y0); y < y1; y++) {
    const r = clip ? clip(y) : [x0, x1];
    for (let x = Math.floor(r[0]); x < r[1]; x++) { const a = ((x + y) % step + step) % step, b = ((x - y) % step + step) % step; if (a === 0 || b === 0) g.fillRect(x, y, 1, 1); }
  }
}
// barbed wire along a rail: a twisted strand and a spiked knot every few pixels
function barbs(g, x0, x1, y, col) {
  for (let x = Math.floor(x0); x < x1; x += 2) { const k = Math.sin(x * .7) * 1.5; rect(g, col, x, y + k, 2, 1); }
  for (let x = Math.floor(x0) + 3; x < x1; x += 9) { rect(g, '#06070e', x - 2, y - 3, 5, 5); line(g, col, x - 2, y - 3, x + 2, y + 2, 1); line(g, col, x + 2, y - 3, x - 2, y + 2, 1); rect(g, '#ff5b5b', x, y - 1, 1, 1); }
}
function bake(ar, kind, barbed) {
  const key = kind + (barbed ? 'B' : ''), all = cache.get(ar) || {};
  if (all[key]) return all[key];
  const W = ar.x1 + 40, back = ar.matY - 22, front = ar.matY + 16, L = ar.ropeL, R = ar.ropeR;
  const bk = mk(W, 360), fr = mk(W, 360), gb = bk.getContext('2d'), gf = fr.getContext('2d');
  const steel = '#9aa6c6', dark = '#3a4258', rail = '#c9d4ff';
  if (kind === 'cage') {
    const H = B.cageH + 10, topB = back - H * .92, topF = front - H;
    // back wall and the two side walls behind the wrestlers
    mesh(gb, L + 12, topB, R - 12, back - 1, 'rgba(154,166,198,.42)', 6);
    for (const [xb, xf] of [[L + 14, L - 10], [R - 14, R + 10]]) {
      mesh(gb, Math.min(xb, xf) - 2, topB, Math.max(xb, xf) + 2, front, 'rgba(154,166,198,.34)', 6, y => { const k = Math.max(0, Math.min(1, (y - topB) / (front - topB))); const xm = xb + (xf - xb) * k; return [Math.min(xb, xm) - 1, Math.max(xb, xm) + 1]; });
      line(gb, rail, xb, topB, xf, topF, 2);
      rect(gb, '#06070e', xb - 2, topB, 4, back - topB); rect(gb, dark, xb - 1, topB, 2, back - topB);
    }
    rect(gb, '#06070e', L + 12, topB - 2, R - L - 24, 4); rect(gb, rail, L + 12, topB - 1, R - L - 24, 2);
    // the front: thin bars, a top rail and a middle rail, light enough to see the match through
    for (let x = L - 10; x <= R + 10; x += 12) { gf.fillStyle = 'rgba(154,166,198,.26)'; gf.fillRect(x, topF, 1, front - topF); }
    for (const y of [topF, Math.round((topF + front) / 2)]) { rect(gf, 'rgba(6,7,14,.8)', L - 12, y - 1, R - L + 24, 4); rect(gf, steel, L - 12, y, R - L + 24, 2); }
    for (const x of [L - 10, R + 10]) { rect(gf, '#06070e', x - 3, topF, 6, front - topF + 2); rect(gf, steel, x - 2, topF, 4, front - topF + 2); rect(gf, rail, x - 2, topF, 1, front - topF + 2); }
    line(gf, rail, L - 10, topF, L + 14, topB, 2); line(gf, rail, R + 10, topF, R - 14, topB, 2);
    if (barbed) {   // 흑린's cage: barbed wire on every rail, rust in the mesh
      const wire = '#b8b0a8';
      barbs(gb, L + 12, R - 12, topB - 3, wire); barbs(gf, L - 12, R + 12, topF - 3, wire); barbs(gf, L - 12, R + 12, Math.round((topF + front) / 2) - 3, wire);
      for (const [xb, xf] of [[L + 14, L - 10], [R - 14, R + 10]]) for (let k = .15; k < 1; k += .17) { const x = xb + (xf - xb) * k, y = topB + (front - topB) * k; rect(gb, '#06070e', x - 2, y - 2, 4, 4); rect(gb, wire, x - 1, y - 1, 2, 2); }
      mesh(gb, L + 12, topB, R - 12, back - 1, 'rgba(150,80,60,.18)', 12);
    }
  } else if (kind === 'cell') {
    const top = 44, x0 = ar.x0 + 6, x1 = ar.x1 - 6, wallBack = ar.matY - 70;
    mesh(gb, x0, top, x1, wallBack, 'rgba(160,60,60,.3)', 7);
    for (const x of [x0, x1]) { mesh(gb, x - 10, top, x + 10, ar.floorY, 'rgba(180,90,90,.42)', 6); rect(gb, '#06070e', x - 3, top, 6, ar.floorY - top); rect(gb, '#7a3a3a', x - 2, top, 4, ar.floorY - top); }
    rect(gb, '#06070e', x0, top - 3, x1 - x0, 6); rect(gb, '#b85a5a', x0, top - 2, x1 - x0, 3);
    for (let x = x0; x < x1; x += 70) line(gb, 'rgba(184,90,90,.6)', x, top, x + 35, top + 18, 1);
    for (let x = x0; x <= x1; x += 14) { gf.fillStyle = 'rgba(184,110,110,.22)'; gf.fillRect(x, top, 1, ar.floorY - top); }
    for (const y of [top, Math.round((top + ar.floorY) / 2)]) { rect(gf, 'rgba(6,7,14,.8)', x0, y - 1, x1 - x0, 4); rect(gf, '#b85a5a', x0, y, x1 - x0, 2); }
  }
  all[key] = { bk, fr };
  cache.set(ar, all);
  return all[key];
}
// the weapon war: a store under the ring (a crate with what is left in it) and the unfolded tables
function storeIcon(g, kind, x, y) {
  const O = '#05060f';
  if (kind === 'chair') { rect(g, O, x - 5, y - 13, 11, 14); rect(g, '#b9c2dc', x - 4, y - 12, 9, 4); rect(g, '#b9c2dc', x - 4, y - 12, 2, 12); rect(g, '#b9c2dc', x + 3, y - 8, 2, 8); }
  else if (kind === 'table') { rect(g, O, x - 9, y - 6, 19, 7); rect(g, '#9a6a3a', x - 8, y - 5, 17, 5); rect(g, '#c9925a', x - 8, y - 5, 17, 1); }
  else if (kind === 'trash') { rect(g, O, x - 5, y - 13, 11, 14); rect(g, '#8a94a8', x - 4, y - 12, 9, 12); rect(g, '#c9d0dc', x - 5, y - 13, 11, 2); for (let k = -2; k <= 2; k += 2) rect(g, '#5e6884', x + k, y - 10, 1, 9); }
  else if (kind === 'ladder') { rect(g, O, x - 5, y - 18, 11, 19); rect(g, '#c9d0dc', x - 4, y - 17, 2, 17); rect(g, '#c9d0dc', x + 3, y - 17, 2, 17); for (let k = 0; k < 4; k++) rect(g, '#c9d0dc', x - 2, y - 14 + k * 4, 5, 1); }
}
function drawStore(g, W, S, ar, camX) {
  const x = Math.round(S.x - camX), y = ar.floorY;
  rect(g, '#05060f', x - 25, y - 30, 50, 31); rect(g, '#4a2e1a', x - 24, y - 29, 48, 29); rect(g, '#6a4428', x - 24, y - 29, 48, 3); rect(g, '#2a1a0e', x - 24, y - 3, 48, 3);
  for (const k of [-12, 12]) rect(g, '#2a1a0e', x + k, y - 26, 1, 23);
  let ix = x - 18;
  for (const k of ['chair', 'trash', 'table', 'ladder']) for (let n = 0; n < (S.items[k] || 0); n++) { storeIcon(g, k, ix + 6, y - 31); ix += k === 'table' ? 18 : 11; }
  if (!W.count(S)) drawText(g, '빈 칸', x, y - 22, { size: 11, align: 'c', color: '#8a6a4a' });
}
function drawTable(g, T, camX) {
  const x = Math.round(T.x - camX), y = Math.round(T.y), w = B.tableHalf, top = y - 24;
  rect(g, '#05060f', x - w - 1, top - 1, w * 2 + 2, 7); rect(g, '#9a6a3a', x - w, top, w * 2, 5); rect(g, '#c9925a', x - w, top, w * 2, 1); rect(g, '#6a4428', x - w, top + 4, w * 2, 1);
  for (const k of [-w + 4, w - 7]) { rect(g, '#05060f', x + k - 1, top + 5, 5, y - top - 5); rect(g, '#3a4258', x + k, top + 5, 3, y - top - 5); }
  line(g, '#3a4258', x - w + 6, top + 6, x - 4, y - 2, 1); line(g, '#3a4258', x + w - 6, top + 6, x + 4, y - 2, 1);
}
// behind the wrestlers
export function drawSpecialBack(g, m, camX) {
  const S = m.special, ar = m.arena;
  if (S && S.wave) drawWaveBack(g, S.wave, m, camX);   // the wave match: the water, the crates, the warning
  if (S && S.deck) drawDeckBack(g, S.deck, m, camX);   // the collapsing deck: the plates, the cracks, the holes
  if (S && S.war) { for (const st of S.war.stores) drawStore(g, S.war, st, ar, camX); for (const T of S.war.tables) drawTable(g, T, camX); }
  if (!S || !S.type) return;
  if (S.type === 'cage' || S.type === 'cell') g.drawImage(bake(ar, S.type, S.barbed).bk, -Math.round(camX), 0);
  if (S.type === 'cell') { g.globalAlpha = .12; rect(g, '#3a0a14', 0, 0, 640, 360); g.globalAlpha = 1; }
  if (S.ladder) { drawCase(g, S, m, camX); drawLadder(g, S.ladder, ar, camX); }
}
// 고동's 불굴: a glow on the mat, then a column of fire, one after another along the line
function drawFire(g, U, ar, camX) {
  for (const L of U.lines) for (let i = 0; i < B.unyieldPillars; i++) {
    const x = Math.round(pillarX(L, i) - camX), base = ar.matY, t = L.t - pillarAt(i);
    if (pillarX(L, i) < ar.ropeL + 8 || pillarX(L, i) > ar.ropeR - 8) continue;
    if (t < 0 && t > -B.unyieldLead - .05) { const k = 1 + t / (B.unyieldLead + .05); rect(g, '#ff8a2b', x - 10, base - 1, 20, 2); glow(g, x, base, 8 + k * 8, '#ff8a2b', .35 + k * .3); continue; }   // about to erupt
    if (t < 0 || t > B.unyieldLife + .1) continue;
    const k = Math.min(1, t / .08) * (t > B.unyieldLife ? Math.max(0, 1 - (t - B.unyieldLife) / .1) : 1), h = Math.round(118 * k), fl = Math.sin((L.t + i) * 40) * 2;
    glow(g, x, base - h * .5, 26, '#ff5b1a', .5 * k);
    rect(g, '#c2331a', x - 13, base - h, 26, h); rect(g, '#ff5b1a', x - 10 + fl, base - h + 6, 20, h - 6); rect(g, '#ffb347', x - 6 - fl, base - h + 14, 12, h - 14); rect(g, '#fff3b0', x - 2, base - h + 26, 4, Math.max(0, h - 26));
    for (let j = 0; j < 4; j++) { const yy = base - h - 6 - ((L.t * 120 + j * 17 + i * 9) % 26); rect(g, j % 2 ? '#ffb347' : '#ff8a2b', x - 8 + ((j * 7 + i * 5) % 16), yy, 3, 3); }
  }
}
// 고동's geyser: a widening glow on the floor under the one outside, then one giant column of fire
function drawGeyser(g, U, ar, camX) {
  for (const G of U.geysers) {
    const x = Math.round(G.x - camX), base = ar.floorY, w = B.geyserHalf;
    if (!G.burst) {
      const k = Math.min(1, G.t / B.geyserLead), p = (Math.sin(G.t * 26) + 1) / 2;
      glow(g, x, base - 2, 12 + k * 26, '#ff8a2b', .3 + k * .45);
      rect(g, '#ff5b1a', x - Math.round(w * k), base - 2, Math.round(w * 2 * k), 3);
      for (let j = 0; j < 3; j++) rect(g, '#ffb347', x - 14 + ((j * 13 + Math.floor(G.t * 30)) % 28), base - 4 - Math.round(p * 4 * k), 2, 2);
      continue;
    }
    const t = G.t - B.geyserLead, k = Math.min(1, t / .1) * (t > B.geyserLife - .2 ? Math.max(0, (B.geyserLife - t) / .2) : 1);
    const h = Math.round(260 * k), fl = Math.round(Math.sin(G.t * 38) * 3);
    if (h <= 0) continue;
    glow(g, x, base - h * .5, 60, '#ff5b1a', .55 * k);
    rect(g, '#8a1a10', x - w - 4, base - h, w * 2 + 8, h);
    rect(g, '#c2331a', x - w, base - h + 4, w * 2, h - 4);
    rect(g, '#ff5b1a', x - w + 6 + fl, base - h + 12, w * 2 - 12, h - 12);
    rect(g, '#ffb347', x - w + 14 - fl, base - h + 24, w * 2 - 28, h - 24);
    rect(g, '#fff3b0', x - 5, base - h + 40, 10, Math.max(0, h - 40));
    for (let j = 0; j < 8; j++) { const yy = base - h - 8 - ((G.t * 160 + j * 19) % 40); rect(g, j % 2 ? '#ffb347' : '#ff8a2b', x - w + ((j * 11 + Math.floor(G.t * 20)) % (w * 2)), yy, 4, 4); }
  }
}
// over the wrestlers
export function drawSpecialFront(g, m, camX) {
  const S = m.special, ar = m.arena;
  if (S && S.unyield) { drawFire(g, S.unyield, ar, camX); drawGeyser(g, S.unyield, ar, camX); }
  if (S && S.wave) drawWaveFront(g, S.wave, m, camX);
  if (!S || !S.type) return;
  if (S.type === 'cage' || S.type === 'cell') g.drawImage(bake(ar, S.type, S.barbed).fr, -Math.round(camX), 0);
  // how far up the climbers are
  for (const f of m.fighters) {
    if ((f.st !== 'LADDER' && f.st !== 'CAGE_CLIMB') || !f.climb) continue;
    const x = Math.round(f.x - camX) + f.climb.side * 16, y = Math.round(f.y - 70), h = 46;
    rect(g, '#06070e', x - 2, y - 1, 5, h + 2); rect(g, '#1b2450', x - 1, y, 3, h);
    const k = f.climb.over != null ? 1 : f.climb.p, col = f.climb.over != null ? '#ff8a2b' : f.climb.rock > 0 ? '#ff5b5b' : '#ffd65a';
    rect(g, col, x - 1, y + h - Math.round(h * Math.min(1, k)), 3, Math.round(h * Math.min(1, k)));
  }
}
// A folding A-frame ladder: lying folded, rising (stood up, then its legs spread), open, or folding and toppling over.
function drawLadder(g, L, ar, camX) {
  const x = Math.round(L.x - camX), base = ar.matY, H = B.ladderH + 14, sp0 = B.ladderSpread + 6, k = L.k;
  const rot = k < .5 ? (1 - k / .5) * 90 * L.dir : 0, spread = k > .5 ? (k - .5) / .5 * sp0 : 0;
  g.save(); g.translate(x, base); g.rotate(rot * Math.PI / 180);
  const O = '#06070e', M = '#c9d0dc', ML = '#eef2f8', MD = '#8a94a6', HB = '#3a6ac4';
  const seg = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // one half: a near rail, a far rail a little up and back, rungs between them
  const half = (dir, near) => {
    const bx = dir * spread, tx = dir * 3, dx = near ? 0 : 4, dy = near ? 0 : -3;
    seg(bx + dx, dy, tx + dx, -H + dy, near ? 5.5 : 4, O);
    seg(bx + dx, dy, tx + dx, -H + dy, near ? 3.2 : 2.2, near ? M : MD);
    if (near) seg(bx + dx - dir * .8, dy, tx + dx - dir * .8, -H + dy, .7, ML);
  };
  const rungs = dir => {
    for (let i = 1; i < 12; i++) {
      const t = i / 12, y = -H * t, rx = dir * spread * (1 - t) + dir * 3 * t;
      g.fillStyle = O; g.fillRect(rx - 2, y - 2, 9, 5); g.fillStyle = MD; g.fillRect(rx - 1, y - 1, 7, 3); g.fillStyle = ML; g.fillRect(rx - 1, y - 1, 7, 1);
    }
  };
  for (const d of [1, -1]) { half(d, false); rungs(d); half(d, true); }
  // the cap and its hinge clips, rubber feet
  g.fillStyle = O; g.fillRect(-7, -H - 5, 14, 7); g.fillStyle = '#5e6884'; g.fillRect(-6, -H - 4, 12, 5); g.fillStyle = '#8a94b4'; g.fillRect(-6, -H - 4, 12, 1);
  g.fillStyle = HB; g.fillRect(-8, -H + 2, 4, 5); g.fillRect(4, -H + 2, 4, 5);
  g.fillStyle = O; g.fillRect(-spread - 3, -2, 6, 3); g.fillRect(spread - 3, -2, 6, 3);
  g.restore();
}
function drawCase(g, S, m, camX) {
  const P = S.prize;
  if (!P) return;   // the weapon war's ladder has nothing hanging over it
  if (P.taken) {   // up in the winner's hands
    const f = P.taken, hx = (f.joints.x(J.hN) + f.joints.x(J.hF)) / 2 - camX, hy = Math.min(f.joints.y(J.hN), f.joints.y(J.hF));
    (P.kind === 'key' ? keyAt : P.kind === 'contract' ? contractAt : caseAt)(g, Math.round(hx), Math.round(hy) - 6);
    return;
  }
  const px = Math.round(P.x - camX + Math.sin(P.sway * 1.3) * 2), py = Math.round(P.y);
  line(g, '#5e6884', px, 0, px, py - 10, 1);
  glow(g, px, py, 22, '#ffd65a', .25 + Math.sin(P.sway * 4) * .08 + P.hits / P.need * .25);
  (P.kind === 'key' ? keyAt : P.kind === 'contract' ? contractAt : caseAt)(g, px, py);
  // how far it has been worked loose: the count stays with the case
  const n = P.need, w = n * 4 - 1, x0 = px - (w >> 1);
  rect(g, '#06070e', x0 - 2, py + 11, w + 4, 6);
  for (let i = 0; i < n; i++) rect(g, i < P.hits ? '#ffd65a' : '#2a3150', x0 + i * 4, py + 12, 3, 4);
}
// 백안's ladder match: the key to the boss's cage, a big brass key on a ring
function keyAt(g, px, py) {
  rect(g, '#06070e', px - 13, py - 7, 26, 12); rect(g, '#ffd65a', px - 12, py - 6, 10, 10); rect(g, '#06070e', px - 9, py - 3, 4, 4);
  rect(g, '#ffd65a', px - 2, py - 2, 14, 3); rect(g, '#ffd65a', px + 6, py + 1, 2, 4); rect(g, '#ffd65a', px + 10, py + 1, 2, 3); rect(g, '#fff3b0', px - 11, py - 5, 3, 1);
}
// 라이벌전 4차: a rolled contract with a red ribbon and a wax seal (what is on it: the final, a seat in it, first place, a title shot)
function contractAt(g, px, py) {
  rect(g, '#06070e', px - 13, py - 7, 26, 14); rect(g, '#efe6cf', px - 12, py - 6, 24, 12); rect(g, '#fffaf0', px - 12, py - 6, 24, 2); rect(g, '#c9bb98', px - 12, py + 4, 24, 2);
  rect(g, '#06070e', px - 14, py - 8, 4, 16); rect(g, '#d9cdaa', px - 13, py - 7, 2, 14); rect(g, '#06070e', px + 10, py - 8, 4, 16); rect(g, '#d9cdaa', px + 11, py - 7, 2, 14);
  rect(g, '#c2333f', px - 2, py - 6, 4, 12); rect(g, '#06070e', px - 4, py + 1, 8, 7); rect(g, '#a8202c', px - 3, py + 2, 6, 5); rect(g, '#ff6a6a', px - 2, py + 2, 2, 1);
  for (let k = 0; k < 3; k++) rect(g, '#8a7a5a', px - 9, py - 3 + k * 3, 5, 1), rect(g, '#8a7a5a', px + 4, py - 3 + k * 3, 5, 1);
}
export function caseAt(g, px, py) {
  rect(g, '#06070e', px - 12, py - 9, 24, 17); rect(g, '#6a4422', px - 11, py - 8, 22, 15); rect(g, '#8a5a2e', px - 11, py - 8, 22, 2); rect(g, '#4a2e16', px - 11, py + 5, 22, 2);
  rect(g, '#ffd65a', px - 3, py - 3, 6, 4); rect(g, '#06070e', px - 1, py - 2, 2, 2);
  rect(g, '#06070e', px - 5, py - 12, 10, 4); rect(g, '#2a1a0c', px - 4, py - 11, 8, 2);
}
