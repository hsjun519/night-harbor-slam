// The town: every place is data (size, doors, things to use, who stands where) plus a painter for its backdrop.
import { RNG } from '../core/util.js';
import { rampHex, shade, mixHex } from '../render/palette.js';
import { drawText } from '../render/pixelfont.js';
import { canvas, rect, bands, dither, line, ellipse, poly, neon, truss, lamp, poster, brick, planks, tiles, windowPane, box, shelf, sofa, door, board, frameArt, trophy, plant, wave } from '../render/painter.js';

import { lobbyLive, streetLive, streetTop, basementLive, streetBack } from './liveDecor.js';
import { SHIP_GANGWAY } from './shipView.js';
import { shipDocked, stateAtLeast, officeWrecked } from './ocean.js';
import { HARBOR, harborRepaired, worldReady } from './harbor.js';

export const FLOOR = 300;
// Sky colours by time of day for windows and the street.
export const SKY = [
  ['#7fb8e8', '#9fcbef', '#c3def5', '#e7f0f7'],
  ['#e88a5a', '#f0a86a', '#f6c98a', '#fbe3b0'],
  ['#0b1230', '#141c44', '#1f2656', '#352f6a'],
];
function cityStrip(seed, w, h) {
  const [c, g] = canvas(w, h), r = new RNG(seed);
  for (let x = 0; x < w; x += 5 + (r.next() * 9 | 0)) { const bh = 8 + r.next() * h * .7, bw = 5 + (r.next() * 8 | 0); rect(g, '#141a33', x, h - bh, bw, bh); for (let k = 0; k < 5; k++) if (r.next() < .55) rect(g, r.next() < .5 ? '#ffd27a' : '#7fe0ff', x + 1 + (r.next() * (bw - 2) | 0), h - bh + 2 + (r.next() * (bh - 3) | 0), 1, 1); }
  return c;
}
const CITY = { strip: null };
export function drawWindows(g, loc, camX, slot) {
  if (!loc.windows) return;
  if (!CITY.strip) CITY.strip = cityStrip(4, 260, 60);
  for (const [x, y, w, h] of loc.windows) {
    const sx = Math.round(x - camX);
    if (sx > 640 || sx + w < 0) continue;
    bands(g, sx, y, w, h, SKY[slot]);
    g.save(); g.beginPath(); g.rect(sx, y, w, h); g.clip();
    if (loc.sea) { rect(g, slot === 2 ? '#141c44' : '#3a6aa8', sx, y + h * .62, w, h * .38); for (let i = 0; i < w; i += 7) rect(g, slot === 2 ? '#ff8fc4' : '#e6f6ff', sx + i + ((x * 3) % 7), y + h * .7 + (i % 3) * 3, 3, 1); }
    g.globalAlpha = slot === 2 ? 1 : .7; g.drawImage(CITY.strip, (x * 7) % 200, 0, w, 60, sx, y + h - Math.min(h, 40), w, Math.min(h, 40)); g.globalAlpha = 1;
    if (slot === 0) rect(g, 'rgba(255,255,255,.18)', sx + 3, y + 3, 3, h - 6);
    g.restore();
    rect(g, '#2a2f4a', sx + w / 2 - 1, y, 2, h); rect(g, '#2a2f4a', sx, y + h / 2 - 1, w, 2);
  }
}

// ---- backdrops ----------------------------------------------------------------------------------
function wallBase(g, W, top, wall, wain, floor, o = {}) {
  bands(g, 0, 0, W, top, o.ceil || ['#0a0d1c', '#0e1226', '#121730']);
  const R = rampHex(wall);
  rect(g, R[2], 0, top, W, FLOOR - top);
  dither(g, 0, top, W, FLOOR - top, R[1], .12, W);
  rect(g, R[1], 0, top, W, 3); rect(g, R[3], 0, top + 3, W, 1);
  if (wain) { const Q = rampHex(wain); rect(g, Q[2], 0, FLOOR - 52, W, 52); rect(g, Q[3], 0, FLOOR - 52, W, 2); rect(g, Q[1], 0, FLOOR - 4, W, 4); for (let x = 0; x < W; x += 40) rect(g, Q[1], x, FLOOR - 50, 1, 46); }
  const F = rampHex(floor);
  if (o.planks) planks(g, 0, FLOOR, W, 60, floor, { ph: 6 }); else if (o.tiles) tiles(g, 0, FLOOR, W, 60, F[2], F[1], 10); else { rect(g, F[2], 0, FLOOR, W, 60); for (let y = FLOOR + 6; y < 360; y += 9) rect(g, F[1], 0, y, W, 1); }
  rect(g, '#05060f', 0, FLOOR, W, 2); rect(g, F[3], 0, FLOOR + 2, W, 1);
}
// a flat pilaster: a lighter strip with a cap and a base, to split a long wall into corners
function pilaster(g, x, top, h) {
  rect(g, '#120c1e', x - 1, top, 10, h); rect(g, '#38446c', x, top, 8, h); rect(g, '#46527c', x, top, 2, h); rect(g, '#2a3252', x + 6, top, 2, h);
  rect(g, '#120c1e', x - 3, top, 14, 6); rect(g, '#4e5a86', x - 2, top, 12, 5); rect(g, '#120c1e', x - 3, top + h - 6, 14, 6); rect(g, '#4e5a86', x - 2, top + h - 5, 12, 5);
}
// the plate over a sofa you can rest on for free (2026-12-05: some never found the lobby's)
export function restSign(g, cx, y) {
  rect(g, '#120c1e', cx - 33, y, 66, 18); rect(g, '#1f4a3c', cx - 32, y + 1, 64, 16); rect(g, '#2f6a52', cx - 32, y + 1, 64, 2);
  drawText(g, '무료 휴식', cx, y + 3, { size: 11, align: 'c', color: '#d6f5e2' });
}
export const LOBBY_LAMPS = [[178, 14], [290, 22], [650, 18], [966, 10], [1110, 16]];
const PAINT = {
  lobby(g, L) {
    // (2026-12-05) the wall in corners, split by pilasters: the entrance, the trophy cabinet, the office with the old
    // ship painting, the hall of fame, the training door and the drinks, the notices, the lounge, the stairs and the arena
    const W = L.w;
    wallBase(g, W, 40, '#2f3a5e', '#5a3a3a', '#3a3046', { tiles: 1 });
    for (let x = 0; x < W; x += 150) truss(g, x, 14, 150, '#2a3256');
    for (const x of [116, 224, 610, 674, 886]) pilaster(g, x, 40, FLOOR - 92);
    L.windows = [[150, 70, 60, 64], [936, 70, 60, 64]];
    for (const [x, y, w, h] of L.windows) { rect(g, '#120c1e', x - 3, y - 3, w + 6, h + 6); g.clearRect(x, y, w, h); }
    neon(g, '항구 체육관', 455, 46, '#ff5fa2', { scale: 2, align: 'c' });
    // the trophy cabinet: glass on a wooden cupboard, the gym's cups up top, your own shelf at the bottom (liveDecor.js)
    rect(g, '#120c1e', 136, 148, 84, 152); rect(g, '#4a3428', 138, 150, 80, 150); rect(g, '#6a4a34', 138, 150, 80, 3);
    rect(g, '#1c1830', 142, 156, 72, 112); rect(g, 'rgba(150,200,255,.10)', 142, 156, 72, 112); rect(g, 'rgba(220,240,255,.16)', 145, 158, 2, 108);
    for (const y of [192, 230, 266]) { rect(g, '#5a4636', 142, y, 72, 3); rect(g, '#7a5e46', 142, y, 72, 1); }
    for (const [x, y, col] of [[156, 191, '#ffd65a'], [178, 191, '#e6e9f2'], [200, 191, '#ffd65a'], [166, 229, '#c98a2e'], [190, 229, '#e6e9f2']]) trophy(g, x, y, col);
    rect(g, '#3a2a20', 138, 269, 80, 31); rect(g, '#2a1e16', 143, 285, 33, 12); rect(g, '#2a1e16', 180, 285, 33, 12); rect(g, '#c9a25a', 175, 289, 2, 3); rect(g, '#c9a25a', 179, 289, 2, 3);
    // an old painting of a great passenger ship, the kind 선항 레슬링 once toured the world on
    frameArt(g, 238, 100, 68, 44, () => {
      bands(g, 238, 100, 68, 24, ['#1f2c5c', '#2a3a6a', '#3a4a7a']); bands(g, 238, 124, 68, 20, ['#16244a', '#122040']);
      for (let x = 240; x < 304; x += 6) rect(g, '#3a5a9a', x, 128 + (x % 3) * 3, 3, 1);
      rect(g, '#e9ecf2', 247, 116, 52, 8); rect(g, '#d8dce4', 252, 111, 42, 5); rect(g, '#c9cdd6', 259, 107, 26, 4); rect(g, '#1a2c52', 247, 123, 52, 1);
      rect(g, '#c2333f', 269, 101, 5, 6); rect(g, '#1a1a24', 269, 100, 5, 1); for (let x = 250; x < 297; x += 5) rect(g, '#ffd27a', x, 118, 2, 2);
    });
    // the hall of fame: 등화's old poster, then the belt holder and the next three of the ranking (liveDecor.js);
    // the gym's banner of the day takes over its brass name plate
    rect(g, '#120c1e', 350, 80, 210, 90); rect(g, '#3a2a24', 352, 82, 206, 86); for (let x = 356; x < 556; x += 12) rect(g, '#33251f', x, 94, 1, 70);
    rect(g, '#c9a25a', 352, 82, 206, 12); rect(g, '#8a6a3c', 352, 92, 206, 2); drawText(g, '명예의 전당', 455, 82, { size: 11, align: 'c', color: '#3a2418' });
    rect(g, '#8a6a3c', 352, 162, 206, 4); rect(g, '#c9a25a', 352, 162, 206, 1);
    rect(g, '#120c1e', 355, 109, 32, 50); rect(g, '#d8cfb8', 356, 110, 30, 48); rect(g, '#c4b89e', 356, 110, 30, 12);
    rect(g, '#9a8a74', 360, 123, 22, 22); rect(g, '#7a6a58', 366, 126, 10, 10); rect(g, '#8a7a66', 363, 136, 16, 9);
    drawText(g, '전설', 371, 110, { size: 11, align: 'c', color: '#5a4a3a' }); drawText(g, '등화', 371, 146, { size: 11, align: 'c', color: '#5a4a3a' });
    // vending machine
    box(g, 630, 196, 34, 104, '#c2333f'); rect(g, '#120c1e', 634, 202, 20, 54); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) rect(g, ['#49d6ff', '#ffd65a', '#6be38a'][i], 637 + k * 9, 206 + i * 16, 6, 10); rect(g, '#ffd65a', 656, 240, 5, 8); drawText(g, '음료', 647, 262, { size: 11, align: 'c', color: '#ffe6e6' });
    // boards
    board(g, 690, 150, 88, 74, '경기 일정', ['오늘의 대진', '계약 확인', '이벤트 공지']);
    board(g, 790, 150, 88, 74, '선수 랭킹', ['1~13위', '항구 챔피언', '공석'], { bg: '#22304a' });
    // the lounge: a sofa under the window on a rug, a reading lamp on a side table, a plant; a free rest (E)
    rect(g, '#120c1e', 893, 301, 134, 6); rect(g, '#4a2e4a', 894, 301, 132, 5); for (let x = 898; x < 1024; x += 8) rect(g, '#6a3e5a', x, 303, 4, 1);
    sofa(g, 920, 300, 92, '#3a6a8c');
    rect(g, '#120c1e', 897, 275, 18, 25); rect(g, '#6a4a2e', 898, 276, 16, 4); rect(g, '#3a2418', 900, 280, 3, 20); rect(g, '#3a2418', 909, 280, 3, 20);
    rect(g, '#2a2236', 905, 266, 2, 10); poly(g, '#e8c27a', [[899, 266], [912, 266], [909, 258], [902, 258]]); rect(g, '#fff0c0', 901, 265, 10, 1);
    plant(g, 1018, 300, { leaf: '#5aa06a' });
    restSign(g, 966, 142);
    // reception desk
    rect(g, '#120c1e', 404, 236, 92, 66); rect(g, '#6a4a3a', 406, 238, 88, 62); rect(g, '#8a6a4a', 406, 238, 88, 4); drawText(g, '안내', 450, 254, { size: 11, align: 'c', color: '#ffe9a8' });
    // doors
    door(g, 64, 196, 34, 104, '#3a4a6a', { sign: '정문', glass: 1 });
    door(g, 320, 196, 34, 104, '#6a3a2a', { sign: '사장실' });
    door(g, 1092, 196, 40, 104, '#2a2a3a', { sign: '경기장', signCol: '#7a1f3a' });
    door(g, 564, 196, 36, 104, '#2a4a3a', { sign: '훈련장' });
    door(g, 1032, 196, 36, 104, '#3a2626', { sign: '지하', signCol: '#5a1a1a' });
    for (const [x, len] of LOBBY_LAMPS) lamp(g, x, 40, '#ffcf7a', { len });
  },
  basement(g, L) {
    const W = L.w;
    wallBase(g, W, 30, '#34343c', null, '#2c2c32', { ceil: ['#060608', '#0a0a0e', '#0e0e14'] });
    for (let y = 40; y < FLOOR - 4; y += 22) { rect(g, '#2a2a31', 0, y, W, 1); for (let x = ((y - 40) / 22 % 2) * 30; x < W; x += 60) rect(g, '#2a2a31', x, y, 1, 22); }
    rect(g, '#05060f', 0, 46, W, 9); rect(g, '#5a4a3a', 0, 47, W, 7); rect(g, '#7a6a5a', 0, 47, W, 2); for (let x = 40; x < W; x += 120) rect(g, '#3a2e24', x, 45, 6, 11);
    rect(g, '#05060f', 0, 62, W, 6); rect(g, '#3a5a6a', 0, 63, W, 4);
    drawText(g, '리벤지', 140, 116, { scale: 2, color: '#8a1f2a' }); drawText(g, '야항 지하', 620, 96, { size: 11, color: '#c98a2e' }); drawText(g, 'NO RULES', 330, 128, { size: 11, color: '#3a8a4a' });
    // the underground ring behind a chain-link fence
    const rx = 440, rw = 200, my = 262;
    rect(g, '#05060f', rx - 2, my, rw + 4, FLOOR - my); rect(g, '#140e0c', rx, my + 1, rw, FLOOR - my - 2); rect(g, '#c98a2e', rx, my + 4, rw, 2);
    rect(g, '#4a2626', rx + 4, my - 8, rw - 8, 9); rect(g, '#5a3030', rx + 4, my - 8, rw - 8, 2);
    for (const px of [rx + 4, rx + rw - 6]) { rect(g, '#05060f', px - 1, my - 62, 5, 55); rect(g, '#8a8494', px, my - 61, 3, 53); }
    for (const h of [18, 34, 50]) { rect(g, '#c9a25a', rx + 6, my - 8 - h, rw - 12, 1); rect(g, '#5a4a2a', rx + 6, my - 7 - h, rw - 12, 1); }
    for (let x = 400; x < 680; x += 8) { line(g, '#3a3a46', x, 150, x + 24, 262); line(g, '#3a3a46', x + 24, 150, x, 262); }
    rect(g, '#4a4a56', 400, 148, 280, 3);
    drawText(g, '지하 링', 540, 140, { size: 11, align: 'c', color: '#ffb347' });
    lamp(g, 200, 30, '#ffb347', { len: 34 }); lamp(g, 540, 30, '#ffb347', { len: 46 }); lamp(g, 700, 30, '#ff8a2b', { len: 26 });
    door(g, 42, 196, 36, 104, '#3a2626', { sign: '로비' });
    box(g, 250, 262, 40, 38, '#5a4630'); box(g, 292, 274, 28, 26, '#4a3a2a');
  },
  office(g, L) {
    const W = L.w;
    wallBase(g, W, 36, '#3b3048', '#4a2e2a', '#5a3a30', { planks: 1 });
    // ship-cabin panels and portholes
    for (let x = 0; x < W; x += 52) rect(g, '#33283e', x, 36, 2, FLOOR - 88);
    L.windows = [[150, 80, 40, 40], [450, 80, 40, 40]]; L.sea = 1;
    // a photo of the young boss with 등화, and the belt 등화 gave back, in a glass case
    rect(g, '#120c1e', 340, 120, 34, 26); rect(g, '#c9a25a', 341, 121, 32, 24); rect(g, '#c8bea6', 343, 123, 28, 20); rect(g, '#6a5a4a', 347, 129, 7, 12); rect(g, '#5a4a3a', 359, 127, 8, 14); rect(g, '#7a6a58', 348, 126, 5, 4); rect(g, '#7a6a58', 360, 124, 6, 4);
    rect(g, '#120c1e', 400, 150, 70, 40); rect(g, 'rgba(180,220,255,.16)', 402, 152, 66, 36); rect(g, '#2a2034', 410, 168, 50, 6); rect(g, '#d6aa32', 428, 163, 14, 16); rect(g, '#d8334a', 434, 169, 2, 2); rect(g, '#5a3a30', 398, 190, 74, 6);
    for (const [x, y, w] of L.windows) { ellipse(g, '#120c1e', x + w / 2, y + w / 2, w / 2 + 5, w / 2 + 5); ellipse(g, '#c9a25a', x + w / 2, y + w / 2, w / 2 + 3, w / 2 + 3); ellipse(g, '#8a6a3c', x + w / 2, y + w / 2, w / 2 + 1, w / 2 + 1); g.save(); g.globalCompositeOperation = 'destination-out'; ellipse(g, '#000', x + w / 2, y + w / 2, w / 2 - 1, w / 2 - 1); g.restore(); }
    frameArt(g, 286, 70, 64, 46, () => { bands(g, 286, 70, 64, 46, ['#1b2a5c', '#30407a', '#5b4a8a']); poly(g, '#e6e9f2', [[300, 104], [336, 104], [330, 110], [306, 110]]); rect(g, '#e6e9f2', 316, 82, 2, 22); poly(g, '#f2efe4', [[318, 82], [332, 98], [318, 98]]); });
    drawText(g, '구만석 사장실', 318, 44, { size: 11, align: 'c', color: '#ffe9a8' });
    // trophy shelf
    shelf(g, 40, 150, 70, 3, '#5a3a2a', ['#ffd65a', '#e6e9f2', '#c98a2e']);
    // rank and schedule boards
    board(g, 214, 150, 66, 60, '랭킹', ['챔피언 공석', '1. 백파', '2. 비에른']);
    board(g, 520, 150, 80, 60, '이번 주', ['계약 경기', '럼블 14일', '태그 21일'], { bg: '#22304a' });
    // desk and model ship
    rect(g, '#120c1e', 330, 236, 140, 66); rect(g, '#7a4a2a', 332, 238, 136, 62); rect(g, '#9a6a3a', 332, 238, 136, 5); rect(g, '#5a3420', 340, 250, 120, 44);
    rect(g, '#e6e9f2', 344, 226, 16, 12); rect(g, '#2d63b8', 346, 228, 12, 2); rect(g, '#ffd65a', 446, 230, 10, 8);
    poly(g, '#8a5a34', [[380, 236], [420, 236], [414, 230], [386, 230]]); rect(g, '#d8cfb8', 398, 212, 2, 18); poly(g, '#f2efe4', [[400, 212], [414, 226], [400, 226]]);
    // aquarium and sofa
    rect(g, '#120c1e', 560, 220, 56, 40); rect(g, '#1f6f8c', 562, 222, 52, 36); rect(g, '#2a8fa6', 562, 222, 52, 6); rect(g, '#5a3a2a', 556, 260, 64, 40); for (const [x, y, c] of [[574, 236, '#ff8a2b'], [596, 244, '#ffd65a'], [588, 230, '#ff5fa2']]) { ellipse(g, c, x, y, 3, 2); rect(g, c, x - 5, y - 1, 2, 3); }
    sofa(g, 100, 300, 90, '#2f6a4a');
    lamp(g, 400, 36, '#ffcf7a', { len: 26 });
  },
  gym(g, L) {
    const W = L.w;
    wallBase(g, W, 40, '#5a4048', '#3a3a52', '#8a6a4a', { planks: 1 });
    brick(g, 0, 40, W, 208, '#6a4a5a', { seed: 12 });
    L.windows = [[120, 70, 64, 56], [880, 70, 64, 56]];
    for (const [x, y, w, h] of L.windows) { rect(g, '#120c1e', x - 3, y - 3, w + 6, h + 6); g.clearRect(x, y, w, h); }
    neon(g, '백 관장 체육관', 520, 56, '#ffcf8a', { scale: 1, align: 'c' });
    poster(g, 230, 90, 40, 54, '#c2333f', '근성', { figure: 1 }); poster(g, 760, 90, 40, 54, '#2d63b8', '기본기', { figure: 1 });
    // mirror wall
    rect(g, '#120c1e', 330, 92, 120, 120); rect(g, '#9ab0d8', 332, 94, 116, 116); rect(g, '#c9d8f0', 336, 98, 20, 108); dither(g, 332, 94, 116, 116, '#7a90b8', .2, 4);
    // equipment
    const eq = (x, label) => { drawText(g, label, x, 268, { size: 11, align: 'c', color: '#ffe9a8', outline: '#120c1e' }); };
    rect(g, '#1a1a2a', 390, 280, 60, 6); rect(g, '#3a3a4a', 398, 262, 4, 18); rect(g, '#3a3a4a', 438, 262, 4, 18); rect(g, '#888ea8', 382, 256, 76, 3); ellipse(g, '#2a2a3a', 384, 257, 4, 9); ellipse(g, '#2a2a3a', 456, 257, 4, 9); eq(420, '벤치프레스');
    rect(g, '#2a5a8a', 512, 294, 70, 6); eq(546, '줄넘기');
    rect(g, '#5a3a2a', 646, 230, 4, 70); rect(g, '#c2333f', 640, 226, 16, 22); eq(670, '미트 치기');
    rect(g, '#3a6a4a', 760, 292, 60, 8); eq(790, '목 브릿지');
    // practice ring
    const rx = 880, rw = 200;
    rect(g, '#120c1e', rx - 2, 252, rw + 4, 50); rect(g, '#7a2f3a', rx, 254, rw, 16); rect(g, '#3a2430', rx, 270, rw, 30); drawText(g, '연습 링', rx + rw / 2, 276, { size: 11, align: 'c', color: '#ffe9a8' });
    for (const px of [rx + 4, rx + rw - 6]) { rect(g, '#c9d2e6', px, 196, 3, 60); }
    for (const h of [214, 228, 242]) rect(g, '#e6e9f2', rx + 6, h, rw - 10, 1);
    lamp(g, 420, 40, '#ffe0b0', { len: 14 }); lamp(g, 700, 40, '#ffe0b0', { len: 14 }); lamp(g, 980, 40, '#ffe0b0', { len: 14 });
    door(g, 46, 196, 34, 104, '#2a4a3a', { sign: '로비' });
    // a sofa by the door for a free rest between sessions (the same as the lobby's)
    rect(g, '#120c1e', 99, 301, 98, 5); rect(g, '#3a3a52', 100, 301, 96, 4);
    sofa(g, 104, 300, 88, '#8a3a3a'); restSign(g, 152, 134);
  },
  arena(g, L) {
    const W = L.w;
    wallBase(g, W, 40, '#262a40', '#1a1d2e', '#2a2a36', {});
    for (let x = 0; x < W; x += 6) rect(g, x % 12 ? '#22263a' : '#262b44', x, 40, 6, 208);
    neon(g, '선수 대기실', 300, 54, '#49d6ff', { scale: 1, align: 'c' });
    // lockers
    for (let i = 0; i < 6; i++) { const x = 110 + i * 26; rect(g, '#120c1e', x - 1, 168, 26, 132); rect(g, '#3a5a7a', x, 170, 24, 130); rect(g, '#5a7a9a', x, 170, 24, 2); for (let k = 0; k < 3; k++) rect(g, '#2a4a6a', x + 5, 180 + k * 6, 14, 2); rect(g, '#ffd65a', x + 19, 230, 2, 6); }
    // bench
    rect(g, '#120c1e', 300, 268, 100, 8); rect(g, '#8a6a4a', 302, 268, 96, 5); rect(g, '#5a3a2a', 310, 276, 4, 24); rect(g, '#5a3a2a', 386, 276, 4, 24);
    // card board
    board(g, 450, 132, 110, 92, '오늘의 대진', ['계약 경기', '자유 경기', '특별 이벤트'], { bg: '#1c2238', frame: '#3a59b8' });
    // curtain to the ring
    rect(g, '#120c1e', 668, 120, 112, 182); bands(g, 670, 122, 108, 178, ['#7a1f3a', '#8a2a46', '#7a1f3a', '#6a1830']); for (let x = 674; x < 776; x += 9) rect(g, '#5a1428', x, 122, 2, 178); rect(g, '#ffd65a', 670, 122, 108, 3);
    neon(g, '입장', 724, 96, '#ff5fa2', { scale: 1, align: 'c' });
    lamp(g, 300, 40, '#ffcf7a', { len: 20 }); lamp(g, 560, 40, '#ffcf7a', { len: 20 });
    door(g, 40, 196, 34, 104, '#2a2a3a', { sign: '로비' });
  },
  clinic(g, L) {
    const W = L.w;
    wallBase(g, W, 40, '#d8e4e8', '#8fc4c0', '#c9d2d8', { tiles: 1, ceil: ['#c9d2d8', '#d8e0e4', '#e6ecef'] });
    L.windows = [[270, 76, 56, 56]];
    rect(g, '#5a6a7a', 267, 73, 62, 62); g.clearRect(270, 76, 56, 56);
    drawText(g, '항구의원', 400, 50, { scale: 2, align: 'c', color: '#2a6a6a', bold: true });
    rect(g, '#ff4f6d', 474, 52, 6, 18); rect(g, '#ff4f6d', 468, 58, 18, 6);
    // beds
    for (const x of [470, 560]) { rect(g, '#5a6a7a', x, 270, 70, 4); rect(g, '#f2f4fa', x, 258, 70, 12); rect(g, '#9fe0d0', x + 44, 254, 26, 6); rect(g, '#8a96a8', x + 2, 274, 3, 26); rect(g, '#8a96a8', x + 65, 274, 3, 26); rect(g, '#bfefff', x, 200, 2, 58); }
    // chairs and cabinet
    for (let i = 0; i < 3; i++) { const x = 90 + i * 26; rect(g, '#2a6a8a', x, 270, 20, 6); rect(g, '#2a6a8a', x, 252, 3, 20); rect(g, '#1a4a6a', x + 2, 276, 2, 24); rect(g, '#1a4a6a', x + 16, 276, 2, 24); }
    shelf(g, 186, 160, 60, 3, '#e6ecef', ['#ff4f6d', '#6be38a', '#49d6ff', '#ffd65a']);
    board(g, 340, 160, 76, 56, '진료 안내', ['부상 치료', '응급 처치', '입원 치료'], { bg: '#2a4a4a' });
    door(g, 30, 196, 34, 104, '#5a7a8a', { sign: '나가기', glass: 1 });
  },
  shop(g, L) {
    const W = L.w;
    wallBase(g, W, 40, '#4a3a2a', '#6a4a2a', '#5a4a3a', { planks: 1 });
    neon(g, '돛대 상회', 330, 50, '#ffb347', { scale: 2, align: 'c' });
    // racks of costumes
    for (let i = 0; i < 4; i++) { const x = 90 + i * 44; rect(g, '#2a1e14', x, 140, 2, 120); rect(g, '#2a1e14', x - 14, 140, 30, 2); for (let k = 0; k < 3; k++) { const c = ['#ff5fa2', '#49d6ff', '#ffd65a', '#6be38a', '#c86bff', '#ff8a2b'][(i * 3 + k) % 6]; rect(g, shade(c, -.3), x - 12 + k * 8, 142, 7, 34); rect(g, c, x - 12 + k * 8, 142, 6, 32); } }
    // masks wall
    for (let i = 0; i < 5; i++) { const x = 300 + i * 22, c = ['#c2333f', '#2d63b8', '#e6e9f2', '#3fe0d0', '#7c5ab8'][i]; ellipse(g, shade(c, -.4), x, 120, 8, 10); ellipse(g, c, x, 119, 7, 9); rect(g, '#120c1e', x - 4, 117, 3, 2); rect(g, '#120c1e', x + 1, 117, 3, 2); }
    // counter
    rect(g, '#120c1e', 380, 236, 170, 66); rect(g, '#8a5a34', 382, 238, 166, 62); rect(g, '#b07a44', 382, 238, 166, 5);
    box(g, 396, 214, 22, 22, '#e6e9f2', { tape: 1 }); box(g, 520, 220, 18, 16, '#ff4f6d', { label: '' }); rect(g, '#ff4f6d', 527, 223, 4, 10); rect(g, '#ff4f6d', 524, 226, 10, 4);
    shelf(g, 560, 150, 60, 4, '#5a3a2a', ['#49d6ff', '#ffd65a', '#ff4f6d', '#e6e9f2']);
    board(g, 230, 160, 60, 50, '오늘 특가', ['붕대', '음료', '장비'], { bg: '#3a2a1a' });
    door(g, 30, 196, 34, 104, '#6a4a2a', { sign: '나가기' });
  },
  rivalgym(g, L) {
    const W = L.w;
    wallBase(g, W, 40, '#1e2a24', '#3a2a22', '#3a3a3a', {});
    for (let x = 0; x < W; x += 10) rect(g, x % 20 ? '#1a2620' : '#22302a', x, 40, 10, 208);
    neon(g, '철썩 짐', 360, 52, '#3fd46b', { scale: 2, align: 'c' });
    poster(g, 180, 100, 40, 54, '#3fd46b', '철마', { figure: 1 }); poster(g, 520, 100, 40, 54, '#ffd65a', '고수', { figure: 1 });
    rect(g, '#120c1e', 260, 250, 200, 52); rect(g, '#3a5a3a', 262, 252, 196, 18); rect(g, '#1a2a1a', 262, 270, 196, 30); drawText(g, '도장 깨기 링', 360, 276, { size: 11, align: 'c', color: '#c9f0c0' });
    for (const px of [266, 452]) rect(g, '#9aa6b8', px, 196, 3, 58);
    for (const h of [212, 226, 240]) rect(g, '#3fd46b', 268, h, 186, 1);
    door(g, 30, 196, 34, 104, '#2a3a2a', { sign: '나가기' });
  },
  hideout(g, L) {
    const W = L.w;
    wallBase(g, W, 36, '#3a2e2a', '#2a2220', '#2e2622', { planks: 1, ceil: ['#060508', '#0a080c', '#0e0b10'] });
    for (let y = 44; y < FLOOR - 52; y += 16) for (let x = ((y / 16) % 2) * 18; x < W; x += 36) rect(g, '#33282a', x, y, 34, 1);
    // an old ring, ropes sagging, the apron faded
    const rx = 300, rw = 260, my = 262;
    rect(g, '#05060f', rx - 2, my, rw + 4, FLOOR - my); rect(g, '#4a2a26', rx, my + 1, rw, FLOOR - my - 2); rect(g, '#6a4a3a', rx, my + 4, rw, 2);
    drawText(g, '역조 도장', rx + rw / 2, my + 14, { size: 11, align: 'c', color: '#8a6a5a' });
    rect(g, '#5a4a40', rx + 4, my - 8, rw - 8, 9); rect(g, '#6a5a4a', rx + 4, my - 8, rw - 8, 2);
    for (const px of [rx + 4, rx + rw - 6]) { rect(g, '#05060f', px - 1, my - 62, 5, 55); rect(g, '#7a6a5a', px, my - 61, 3, 53); rect(g, '#4a5a8a', px - 1, my - 64, 5, 6); }
    line(g, '#9a8a6a', rx + 6, my - 56, rx + rw - 6, my - 50); line(g, '#9a8a6a', rx + 6, my - 40, rx + rw / 2, my - 28); line(g, '#9a8a6a', rx + rw / 2, my - 28, rx + rw - 6, my - 36); line(g, '#9a8a6a', rx + 6, my - 22, rx + rw - 6, my - 22);
    // posters of a champion nobody remembers
    poster(g, 120, 112, 52, 72, '#1f2a4a', '역조', { figure: 1, top: '1994' });
    poster(g, 182, 124, 40, 56, '#4a1f2a', '방어전', { figure: 1, top: '9차' });
    // the belt in a dusty glass case
    rect(g, '#120c1e', 604, 168, 70, 60); rect(g, '#2a2232', 606, 170, 66, 56); rect(g, 'rgba(200,220,255,.10)', 608, 172, 62, 52);
    rect(g, '#120c1e', 614, 190, 50, 14); rect(g, '#6a5a2a', 615, 191, 48, 12); rect(g, '#c9a22e', 630, 188, 18, 18); rect(g, '#ffe9a8', 634, 192, 10, 10);
    rect(g, '#3a2e2a', 600, 228, 78, 72); rect(g, '#2a2220', 600, 228, 78, 3);
    // a bench, a bucket, a single bulb
    rect(g, '#5a4636', 200, 270, 70, 6); rect(g, '#3a2a22', 206, 276, 5, 24); rect(g, '#3a2a22', 258, 276, 5, 24);
    rect(g, '#6a6a7a', 560, 284, 16, 16); rect(g, '#8a8a9a', 560, 284, 16, 3);
    lamp(g, 430, 36, '#ffcf7a', { len: 30 });
    door(g, 30, 196, 36, 104, '#3a2e26', { sign: '골목' });
  },
  dome(g, L) {
    const W = L.w;
    wallBase(g, W, 40, '#2a2246', '#3b2d5a', '#2a2440', { tiles: 1, ceil: ['#0b0a1c', '#151330', '#1f1a40'] });
    neon(g, '등대 돔', 320, 50, '#ffd65a', { scale: 2, align: 'c' });
    drawText(g, '챔피언십 로비', 320, 84, { size: 11, align: 'c', color: '#ffe9a8' });
    for (let i = 0; i < 4; i++) trophy(g, 140 + i * 30, 200, '#ffd65a');
    rect(g, '#120c1e', 420, 120, 120, 182); bands(g, 422, 122, 116, 178, ['#ffd65a', '#e0a32e', '#c98a1a']); for (let x = 426; x < 536; x += 9) rect(g, '#a8721a', x, 122, 2, 178);
    door(g, 30, 196, 34, 104, '#4a3d70', { sign: '나가기' });
  },
};
export const STREET_LAMPS = [26, 232, 437, 576, 1110, 1440, 1696, 2034];
function paintStreet(g, L) {
  // the street is drawn in two layers: far (parallax) and near (buildings)
  const W = L.w;
  rect(g, '#05060f', 0, FLOOR, W, 60);
  bands(g, 0, FLOOR, W, 60, ['#2a2a3a', '#26263a', '#222236', '#1e1e32']);
  for (let x = 0; x < W; x += 36) rect(g, '#3a3a52', x, FLOOR + 22, 18, 2);
  rect(g, '#4a4a62', 0, FLOOR, W, 3);
  const bld = (x, w, h, col, sign, sc, o = {}) => {
    const R = rampHex(col);
    rect(g, '#05060f', x - 1, FLOOR - h - 1, w + 2, h + 1); rect(g, R[2], x, FLOOR - h, w, h); rect(g, R[3], x, FLOOR - h, w, 2); rect(g, R[1], x, FLOOR - 10, w, 10);
    if (o.brick) brick(g, x, FLOOR - h, w, h - 10, col, { seed: x });
    for (let wy = FLOOR - h + 14; wy < FLOOR - 70; wy += 26) for (let wx = x + 10; wx < x + w - 20; wx += 30) { rect(g, '#120c1e', wx - 1, wy - 1, 18, 14); rect(g, o.lit !== false && ((wx + wy) % 3) ? '#ffd27a' : '#2a3150', wx, wy, 16, 12); }
    if (sign) neon(g, sign, x + w / 2, FLOOR - h + (o.signY || 8), sc, { scale: o.big ? 2 : 1, align: 'c' });
  };
  // out of the gym's front door the shops are on the left: the clinic, the shop, 웨이브 상회
  bld(40, 180, 150, '#cfd9df', '항구의원', '#2a8a8a', { lit: false }); rect(g, '#ff4f6d', 120, FLOOR - 120, 6, 18); rect(g, '#ff4f6d', 114, FLOOR - 114, 18, 6);
  door(g, 110, 210, 34, 90, '#5a7a8a', { glass: 1 });
  bld(240, 190, 160, '#6a4a2a', '돛대 상회', '#ffb347', { brick: 1 });
  door(g, 320, 210, 34, 90, '#6a4a2a', {});
  // 웨이브 상회: a two-storey import shop, an awning over its windows and door (2026-12-05: it was a narrow box)
  bld(444, 128, 176, '#14405a', '웨이브', '#49d6ff', { lit: false, signY: 12 });
  for (let i = 0; i < 128; i++) rect(g, '#bff3ff', 444 + i, FLOOR - 145 + Math.round(Math.sin(i / 128 * Math.PI * 4) * 3), 1, 2);
  { const y = FLOOR - 104;
    rect(g, rampHex('#14405a')[2], 444, y - 18, 128, 18);
    rect(g, '#05060f', 444, y, 128, 104); rect(g, '#0e2a3a', 445, y + 1, 126, 103);
    rect(g, '#0a1e2a', 445, y + 1, 126, 14); drawText(g, '수입 잡화 · 장비', 508, y + 2, { size: 11, align: 'c', color: '#7fe0ff' });
    poly(g, '#05060f', [[439, y + 15], [577, y + 15], [581, y + 31], [435, y + 31]]);
    for (let k = 0; k < 9; k++) poly(g, k % 2 ? '#e6f6ff' : '#1f8fa6', [[440 + k * 15.2, y + 16], [455 + k * 15.2, y + 16], [458 + k * 15.2, y + 30], [443 + k * 15.2, y + 30]]);
    for (const wx of [451, 529]) { rect(g, '#05060f', wx, y + 38, 36, 52); rect(g, '#123c52', wx + 1, y + 39, 34, 50); rect(g, '#1a5070', wx + 1, y + 80, 34, 9); }
    ellipse(g, '#05060f', 462, y + 61, 5, 21); ellipse(g, '#ffb347', 462, y + 61, 4, 20); rect(g, '#c2333f', 461, y + 43, 2, 36);
    ellipse(g, '#05060f', 476, y + 63, 5, 19); ellipse(g, '#ff5fa2', 476, y + 63, 4, 18); rect(g, '#ffe9a8', 475, y + 47, 2, 32);
    box(g, 534, y + 66, 14, 14, '#d8a62e', {}); box(g, 549, y + 70, 12, 10, '#c2333f', {}); box(g, 538, y + 54, 16, 11, '#6be38a', {});
    for (const wx of [451, 529]) rect(g, 'rgba(190,240,255,.16)', wx + 3, y + 41, 2, 38);
    door(g, 493, y + 40, 30, 64, '#1f6a8a', { glass: 1 });
  }
  bld(580, 250, 200, '#2f3a5e', '항구 체육관', '#ff5fa2', { big: 1, signY: 10 });
  door(g, 686, 196, 36, 104, '#3a4a6a', { glass: 1 });
  // the narrow alley between the gym and the tent: a brick gateway with an arch, a dim passage behind it and a lit
  // door at its far end, where the old gym is (2026-12-05: it was a black tower)
  { const ax = 834, top = FLOOR - 150;
    rect(g, '#05060f', ax - 1, top - 1, 54, 151); brick(g, ax, top, 52, 150, '#5a4040', { seed: 31, bw: 10, bh: 5 });
    rect(g, '#3a2a2a', ax - 2, top, 56, 5); rect(g, '#6a4a48', ax - 2, top, 56, 1);
    rect(g, '#05060f', ax + 6, FLOOR - 100, 40, 100); ellipse(g, '#05060f', ax + 26, FLOOR - 100, 20, 12);
    bands(g, ax + 7, FLOOR - 99, 38, 99, ['#100d1c', '#0d0b18', '#0b0a16', '#0e0c1a', '#14111f']); ellipse(g, '#100d1c', ax + 26, FLOOR - 99, 19, 11);
    poly(g, '#1a1528', [[ax + 7, FLOOR], [ax + 19, FLOOR - 26], [ax + 33, FLOOR - 26], [ax + 45, FLOOR]]);
    line(g, '#2a2238', ax + 7, FLOOR - 1, ax + 19, FLOOR - 26); line(g, '#2a2238', ax + 45, FLOOR - 1, ax + 33, FLOOR - 26);
    rect(g, '#2a2236', ax + 20, FLOOR - 58, 12, 32); rect(g, '#6a4a2e', ax + 21, FLOOR - 57, 10, 31); rect(g, 'rgba(255,210,122,.22)', ax + 21, FLOOR - 57, 10, 31); rect(g, '#ffd27a', ax + 29, FLOOR - 42, 1, 2);
    line(g, '#3a3046', ax + 8, FLOOR - 82, ax + 44, FLOOR - 80); for (const [dx, col, h] of [[12, '#c2333f', 9], [19, '#e6e9f2', 7], [30, '#2d63b8', 10], [37, '#ffd65a', 6]]) rect(g, col, ax + dx, FLOOR - 81 + (dx > 26 ? 1 : 0), 5, h);
    rect(g, '#3a3046', ax + 25, FLOOR - 112, 1, 6); rect(g, '#ffd27a', ax + 24, FLOOR - 106, 3, 3); rect(g, 'rgba(255,210,122,.10)', ax + 14, FLOOR - 104, 24, 30);
    rect(g, '#120c1e', ax + 6, FLOOR - 132, 40, 15); rect(g, '#2a2236', ax + 7, FLOOR - 131, 38, 13); drawText(g, '골목', ax + 26, FLOOR - 130, { size: 11, align: 'c', color: '#d8c8a8' });
  }
  box(g, 798, FLOOR - 14, 26, 14, '#8a6a4a', {}); rect(g, '#b8b8c0', 804, FLOOR - 20, 6, 6);
  // pojangmacha tent
  const tx = 900;
  poly(g, '#c2333f', [[tx, FLOOR - 92], [tx + 150, FLOOR - 92], [tx + 166, FLOOR - 60], [tx - 16, FLOOR - 60]]);
  rect(g, '#e0405a', tx - 16, FLOOR - 60, 182, 6); for (let x = tx - 10; x < tx + 160; x += 22) rect(g, '#ff8a9a', x, FLOOR - 88, 8, 26);
  rect(g, 'rgba(255,200,150,.35)', tx - 10, FLOOR - 54, 170, 54); rect(g, '#5a3a2a', tx + 20, FLOOR - 26, 110, 6); rect(g, '#3a2418', tx + 26, FLOOR - 20, 4, 20); rect(g, '#3a2418', tx + 120, FLOOR - 20, 4, 20);
  drawText(g, '순덕 포차', tx + 75, FLOOR - 84, { size: 11, align: 'c', color: '#fff3cf', outline: '#5a1020' });
  // 등대 광장: paving, a lighthouse monument with the plaza's name on its pedestal, two benches, and the fountain
  // (the one you throw a coin into) at 1390 (2026-12-05: a puddle and a floating name before)
  { const px = 1290;
    rect(g, '#05060f', 1168, FLOOR - 5, 262, 5); rect(g, '#5a5a74', 1170, FLOOR - 4, 258, 4); for (let x = 1172; x < 1426; x += 12) rect(g, '#4a4a62', x, FLOOR - 4, 1, 4);
    rect(g, '#05060f', px - 21, FLOOR - 37, 42, 33); rect(g, '#8a8ea8', px - 20, FLOOR - 36, 40, 32); rect(g, '#a8acc4', px - 20, FLOOR - 36, 40, 3); rect(g, '#6a6e88', px - 20, FLOOR - 8, 40, 4);
    rect(g, '#2a2236', px - 16, FLOOR - 29, 32, 13); drawText(g, '등대 광장', px, FLOOR - 29, { size: 11, align: 'c', color: '#ffe9a8' });
    poly(g, '#05060f', [[px - 10, FLOOR - 37], [px + 10, FLOOR - 37], [px + 7, FLOOR - 101], [px - 7, FLOOR - 101]]);
    for (let k = 0; k < 4; k++) { const y0 = FLOOR - 37 - k * 16, w0 = 9 - k * .8, w1 = 9 - (k + 1) * .8; poly(g, k % 2 ? '#c2333f' : '#f2efe4', [[px - w0, y0], [px + w0, y0], [px + w1, y0 - 16], [px - w1, y0 - 16]]); }
    rect(g, '#05060f', px - 9, FLOOR - 113, 18, 13); rect(g, '#2a2236', px - 8, FLOOR - 112, 16, 11); rect(g, '#ffe27a', px - 5, FLOOR - 110, 10, 7); rect(g, '#fff6d0', px - 3, FLOOR - 109, 3, 5);
    poly(g, '#05060f', [[px - 11, FLOOR - 112], [px + 11, FLOOR - 112], [px, FLOOR - 124]]); poly(g, '#c2333f', [[px - 9, FLOOR - 113], [px + 9, FLOOR - 113], [px, FLOOR - 122]]);
    for (const bx of [1196, 1340]) { rect(g, '#05060f', bx - 1, FLOOR - 19, 38, 5); rect(g, '#8a6a4a', bx, FLOOR - 18, 36, 3); rect(g, '#05060f', bx - 1, FLOOR - 30, 38, 4); rect(g, '#7a5a3e', bx, FLOOR - 29, 36, 2); rect(g, '#3a3a52', bx + 2, FLOOR - 15, 3, 15); rect(g, '#3a3a52', bx + 31, FLOOR - 15, 3, 15); rect(g, '#3a3a52', bx + 2, FLOOR - 30, 2, 15); rect(g, '#3a3a52', bx + 32, FLOOR - 30, 2, 15); }
    const fx = 1390;
    ellipse(g, '#05060f', fx, FLOOR - 13, 33, 9); ellipse(g, '#8a8ea8', fx, FLOOR - 13, 32, 8); ellipse(g, '#3a6aa8', fx, FLOOR - 15, 27, 5); ellipse(g, '#5a8ac8', fx - 6, FLOOR - 16, 12, 2);
    rect(g, '#05060f', fx - 33, FLOOR - 13, 66, 13); rect(g, '#7a7e98', fx - 32, FLOOR - 13, 64, 12); rect(g, '#9a9eb8', fx - 32, FLOOR - 13, 64, 2); for (let x = fx - 28; x < fx + 30; x += 10) rect(g, '#6a6e88', x, FLOOR - 10, 1, 9);
    rect(g, '#05060f', fx - 4, FLOOR - 50, 8, 36); rect(g, '#9a9eb8', fx - 3, FLOOR - 49, 6, 34);
    ellipse(g, '#05060f', fx, FLOOR - 50, 15, 5); ellipse(g, '#9a9eb8', fx, FLOOR - 51, 14, 4); ellipse(g, '#5a8ac8', fx, FLOOR - 52, 10, 2);
    rect(g, '#bfefff', fx - 1, FLOOR - 62, 2, 10); ellipse(g, '#e6f6ff', fx, FLOOR - 63, 3, 2);
    for (const sd of [-1, 1]) for (let k = 0; k < 9; k++) { const t = k / 8; rect(g, k % 2 ? '#bfefff' : '#8ad0f0', fx + sd * Math.round(8 + t * 16), FLOOR - 62 + Math.round(t * t * 44), 2, 2); }
    for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) rect(g, '#bfefff', fx + sd * (14 + k * 2), FLOOR - 47 + k * 5, 1, 3);
  }
  // rival gym
  bld(1460, 200, 170, '#1e2a24', '철썩 짐', '#3fd46b', { brick: 1 });
  door(g, 1546, 210, 34, 90, '#2a3a2a', {});
  // the loading dock: a railing along the water, crates, and a jib crane over them with the 하역장 plate
  rect(g, '#5a4636', 1720, FLOOR - 6, 300, 6);
  for (let x = 1724; x < 2020; x += 36) { rect(g, '#05060f', x - 1, FLOOR - 37, 7, 31); rect(g, '#4a3a2e', x, FLOOR - 36, 5, 30); rect(g, '#6a5444', x, FLOOR - 36, 5, 2); }
  for (const y of [FLOOR - 32, FLOOR - 20]) { rect(g, '#05060f', 1722, y - 1, 296, 4); rect(g, '#7a6248', 1722, y, 296, 2); }
  box(g, 1760, FLOOR - 40, 60, 34, '#1f8fa6', { tape: 1 }); box(g, 1830, FLOOR - 30, 44, 24, '#d8a62e', {}); box(g, 1800, FLOOR - 64, 40, 24, '#c2333f', {});
  { const cx = 1742;
    rect(g, '#05060f', cx - 4, FLOOR - 158, 9, 158); rect(g, '#d8a62e', cx - 3, FLOOR - 157, 7, 157); for (let y = FLOOR - 150; y < FLOOR - 6; y += 12) rect(g, '#1a1a1a', cx - 3, y, 7, 5);
    rect(g, '#05060f', cx - 8, FLOOR - 166, 104, 8); rect(g, '#d8a62e', cx - 7, FLOOR - 165, 102, 6); for (let x = cx; x < cx + 92; x += 10) line(g, '#8a6a1a', x, FLOOR - 164, x + 5, FLOOR - 160);
    line(g, '#3a3046', cx, FLOOR - 186, cx + 92, FLOOR - 162); rect(g, '#05060f', cx - 2, FLOOR - 188, 5, 24); rect(g, '#c98a1a', cx - 1, FLOOR - 187, 3, 22);
    rect(g, '#05060f', cx - 10, FLOOR - 176, 16, 12); rect(g, '#3a4a6a', cx - 9, FLOOR - 175, 14, 10); rect(g, '#bfefff', cx - 7, FLOOR - 173, 6, 4);
    rect(g, '#3a3046', cx + 78, FLOOR - 158, 1, 84); rect(g, '#05060f', cx + 73, FLOOR - 75, 11, 6); rect(g, '#8a94b0', cx + 74, FLOOR - 74, 9, 4); rect(g, '#8a94b0', cx + 77, FLOOR - 70, 3, 4);
    rect(g, '#05060f', cx + 14, FLOOR - 150, 54, 16); rect(g, '#1a2a3a', cx + 15, FLOOR - 149, 52, 14); drawText(g, '하역장', cx + 41, FLOOR - 148, { size: 11, align: 'c', color: '#ffd65a' });
    rect(g, '#3a3046', cx + 24, FLOOR - 158, 1, 8); rect(g, '#3a3046', cx + 58, FLOOR - 158, 1, 8);
  }
  // 파식대 학원: a three-storey school by the dock, a blackboard for a sign (2026-12-05: a container before)
  { const ax = 1876, w = 120, h = 176, top = FLOOR - h;
    bld(ax, w, h, '#4a5a8a', null, null, {}); rect(g, rampHex('#4a5a8a')[2], ax, top + 4, w, 32);
    rect(g, '#05060f', ax + 14, top + 8, 92, 24); rect(g, '#7a5236', ax + 15, top + 9, 90, 22); rect(g, '#1f3a2a', ax + 18, top + 12, 84, 16);
    drawText(g, '파식대 학원', ax + 60, top + 14, { size: 11, align: 'c', color: '#e6f2dc' }); rect(g, '#e6f2dc', ax + 30, top + 26, 60, 1);
    rect(g, rampHex('#4a5a8a')[2], ax, FLOOR - 88, w, 26); rect(g, '#2a3a5a', ax, FLOOR - 64, w, 3);
    rect(g, '#05060f', ax + 14, FLOOR - 84, w - 28, 16); rect(g, '#1a2a4a', ax + 15, FLOOR - 83, w - 30, 14); drawText(g, '이론 · 영상 분석', ax + 60, FLOOR - 82, { size: 11, align: 'c', color: '#ffd65a' });
    door(g, 1914, 240, 28, 60, '#6a4a2e', {});
  }
  // 등대 돔: the championship hall, a dome with a lighthouse lantern on top, the sign over the doors
  { const x0 = 2056, w = 220, cx = x0 + w / 2, base = FLOOR - 108;
    ellipse(g, '#05060f', cx, base, w / 2 - 4, 72); ellipse(g, '#3b2d5a', cx, base, w / 2 - 6, 70);
    for (let k = -3; k <= 3; k++) { const ex = Math.round(k * 15); for (let y = 0; y < 68; y += 2) { const xx = Math.round(ex * Math.sqrt(Math.max(0, 1 - (y / 70) * (y / 70)))); rect(g, '#4a3a70', cx + xx, base - y, 1, 2); } }
    ellipse(g, '#5a4a86', cx - 30, base - 44, 22, 10); rect(g, '#05060f', x0 + 4, base - 2, w - 8, 3); rect(g, '#ffd65a', x0 + 6, base - 1, w - 12, 1);
    rect(g, '#05060f', x0 - 1, base + 1, w + 2, 107); rect(g, '#2a2246', x0, base + 2, w, 106); rect(g, '#3b2d5a', x0, base + 2, w, 3); rect(g, '#1f1a36', x0, FLOOR - 10, w, 10);
    // (the lantern on top is drawn with the street's live layer: shipView.js domeTop, so the wreck can take it away)
    neon(g, '등대 돔', cx, base + 6, '#ffd65a', { scale: 2, align: 'c' });
    for (const px of [x0 + 12, x0 + w - 50]) { rect(g, '#05060f', px - 1, base + 44, 40, 50); bands(g, px, base + 45, 38, 48, ['#7a1f3a', '#5a1a3a', '#3a1530']); rect(g, '#ffd65a', px + 4, base + 49, 30, 2); ellipse(g, '#2a1428', px + 19, base + 68, 8, 9); rect(g, '#2a1428', px + 9, base + 76, 20, 14); drawText(g, '타이틀전', px + 19, base + 81, { size: 11, align: 'c', color: '#ffe9a8', outline: '#120c1e' }); }
    rect(g, '#05060f', cx - 34, base + 38, 68, 7); rect(g, '#ffd65a', cx - 33, base + 39, 66, 5); for (let k = 0; k < 8; k++) rect(g, '#fff6d0', cx - 30 + k * 8, base + 40, 2, 2);
    door(g, 2150, 240, 40, 60, '#4a3d70', {});
  }
  // the old passenger pier past the dome: open water under it (the deck itself follows the career: liveDecor.js)
  const qx = 2286;
  bands(g, qx, FLOOR, W - qx, 60, ['#16244e', '#132150', '#101c46', '#0d173c', '#0a1232']);
  for (let i = 0; i < 46; i++) { const x = qx + ((i * 97) % (W - qx)), y = FLOOR + 6 + ((i * 37) % 52); rect(g, i % 3 ? '#2a4a8a' : '#4a6aaa', x, y, 4 + (i % 4) * 3, 1); }
  rect(g, '#05060f', qx - 8, FLOOR - 2, 10, 62); rect(g, '#5a5a72', qx - 7, FLOOR - 2, 8, 62); for (let y = FLOOR + 6; y < 360; y += 12) rect(g, '#3a3a52', qx - 7, y, 8, 1);
  // street lamps, in the gaps between the buildings
  for (const x of STREET_LAMPS) { rect(g, '#05060f', x - 1, FLOOR - 121, 5, 121); rect(g, '#1a1d33', x, FLOOR - 120, 3, 120); rect(g, '#1a1d33', x - 8, FLOOR - 122, 14, 3); rect(g, '#ffe0a0', x - 6, FLOOR - 119, 10, 2); }
}
export function streetFar(L, slot) {
  const [c, g] = canvas(1500, FLOOR), r = new RNG(9);
  bands(g, 0, 0, 1500, FLOOR, slot === 2 ? ['#070a1e', '#0c1230', '#111a42', '#18224f', '#22285c', '#2f2a62', '#43306a'] : slot === 1 ? ['#3a4a8a', '#7a5a8a', '#c26a6a', '#e88a5a', '#f0a86a', '#f6c98a', '#fbe3b0'] : ['#5f9ad8', '#7fb8e8', '#9fcbef', '#b8d8f2', '#cfe4f5', '#e1edf7', '#eef4f9']);
  if (slot === 2) { for (let i = 0; i < 100; i++) rect(g, '#ffffff', (r.next() * 1500) | 0, (r.next() * 120) | 0, 1, 1); ellipse(g, '#fff3cf', 1100, 50, 14, 14); ellipse(g, '#1c2456', 1106, 46, 12, 12); }
  else ellipse(g, slot === 1 ? '#ffd08a' : '#fff6d0', 1100, slot === 1 ? 150 : 50, 16, 16);
  // far skyline and harbour
  for (let x = 0; x < 1500; x += 8 + (r.next() * 14 | 0)) { const h = 30 + r.next() * 80, w = 12 + (r.next() * 16 | 0); rect(g, slot === 2 ? '#141836' : slot === 1 ? '#5a3a5a' : '#7a90b0', x, 210 - h, w, h + 40); if (slot === 2) for (let k = 0; k < h / 6; k++) if (r.next() < .4) rect(g, r.pick(['#ffd27a', '#ff8fc4', '#7fe0ff']), x + 2 + (r.next() * (w - 4) | 0), 210 - h + 3 + k * 6, 1, 2); }
  const cc = slot === 2 ? '#1d2148' : slot === 1 ? '#5a4a6a' : '#5a6a8a', cd = slot === 2 ? '#161a3c' : slot === 1 ? '#4a3a5a' : '#4a5a7a';
  for (const cx of [300, 760, 1240]) {   // a container crane on the far quay: two legs, the cross beam, the boom out over the water, the cab and the hook
    rect(g, cc, cx, 150, 3, 84); rect(g, cc, cx + 28, 150, 3, 84); rect(g, cc, cx - 2, 150, 35, 3); rect(g, cc, cx - 2, 196, 35, 3);
    line(g, cd, cx + 2, 153, cx + 28, 195); line(g, cd, cx + 28, 153, cx + 2, 195);
    rect(g, cc, cx - 78, 142, 128, 4); rect(g, cc, cx + 6, 128, 20, 14); rect(g, cd, cx + 9, 131, 6, 4);
    rect(g, cc, cx + 14, 112, 3, 16); line(g, cd, cx + 15, 113, cx - 74, 143); line(g, cd, cx + 15, 113, cx + 48, 143);
    rect(g, cd, cx - 44, 146, 1, 36); rect(g, cc, cx - 49, 182, 11, 3);
    rect(g, '#ff5f5f', cx + 14, 110, 3, 2);
  }
  rect(g, slot === 2 ? '#e6e9f2' : '#f2f4fa', 1380, 130, 12, 80); rect(g, '#c2333f', 1380, 146, 12, 8); rect(g, '#c2333f', 1380, 172, 12, 8); rect(g, '#ffe9a8', 1382, 124, 8, 6);
  bands(g, 0, 232, 1500, 68, slot === 2 ? ['#1a2152', '#161e4a', '#121a40'] : ['#3a6aa8', '#2f5a96', '#264a80']);
  for (let i = 0; i < 70; i++) rect(g, slot === 2 ? r.pick(['#ff8fc4', '#7fe0ff', '#ffd27a']) : '#e6f6ff', (r.next() * 1500) | 0, 236 + (r.next() * 60 | 0), 3 + (r.next() * 8 | 0), 1);
  return c;
}

/* Location data. npcs(c) returns who is here today; objects have an action key handled by WorldScene. */
export const LOCATIONS = {
  lobby: { name: '로비 · 휴게실', w: 1180, music: 'lobby', rim: '#ffcf8a', light: .02,
    doors: [{ x: 82, to: 'street', at: 704, label: '건물 밖으로' }, { x: 337, to: 'office', at: 60, label: '사장실' }, { x: 582, to: 'gym', at: 80, label: '훈련장', lock: 'gymOpen' }, { x: 1050, to: 'basement', at: 80, label: '지하 계단', lock: 'basement' }, { x: 1112, to: 'arena', at: 70, label: '경기장 대기실' }],
    objects: [{ x: 272, w: 72, act: 'shipPainting', label: '오래된 배 그림' }, { x: 371, w: 30, act: 'donghwaPoster', label: '빛바랜 포스터' }, { x: 647, w: 30, act: 'vending', label: '자판기' }, { x: 734, w: 80, act: 'schedule', label: '경기 일정판' }, { x: 834, w: 80, act: 'ranking', label: '랭킹 보드' }, { x: 966, w: 96, act: 'rest', verb: '쉬기', label: '소파 (무료 · 피로 회복)' }, { x: 178, w: 80, act: 'trophy', label: '트로피 진열장' }, { x: 475, w: 156, act: 'poster', label: '명예의 전당' }], live: lobbyLive },
  basement: { name: '지하 격투장', w: 760, music: 'boss', rim: '#ff8a2b', light: -.04, live: basementLive, doors: [{ x: 60, to: 'lobby', at: 1050, label: '로비' }], objects: [{ x: 540, w: 200, act: 'undergroundRing', label: '지하 링' }, { x: 270, w: 60, act: 'crates', label: '나무 상자' }, { x: 380, w: 60, act: 'yahangBoard', label: '야항 레슬링 게시판' }] },
  office: { name: '사장실', w: 640, music: 'office', rim: '#ffcf8a', light: .03, doors: [{ x: 20, to: 'lobby', at: 337, label: '로비', edge: 1 }], objects: [{ x: 75, w: 60, act: 'trophy', label: '트로피 선반' }, { x: 247, w: 60, act: 'ranking', label: '랭킹 보드' }, { x: 357, w: 34, act: 'oldPhoto', label: '빛바랜 사진' }, { x: 400, w: 50, act: 'officeLetter', label: '책상 위의 편지', when: d => officeWrecked(d) }, { x: 435, w: 70, act: 'beltCase', label: '유리 상자 속 벨트' }, { x: 560, w: 70, act: 'schedule', label: '이번 주 일정' }, { x: 588, w: 50, act: 'fish', label: '수족관' }] },
  gym: { name: '훈련장', w: 1100, music: 'gym', rim: '#ffcf8a', light: .04, doors: [{ x: 63, to: 'lobby', at: 582, label: '로비' }],
    objects: [{ x: 148, w: 88, act: 'rest', verb: '쉬기', label: '소파 (무료 · 피로 회복)' }, { x: 420, w: 70, act: 'train', game: 'bench', label: '벤치프레스' }, { x: 546, w: 70, act: 'train', game: 'rope', label: '줄넘기' }, { x: 668, w: 50, act: 'train', game: 'mitt', label: '미트 치기' }, { x: 790, w: 60, act: 'train', game: 'bridge', label: '목 브릿지' }, { x: 980, w: 180, act: 'spar', label: '연습 링 (연습 경기)' }, { x: 390, w: 110, act: 'train', game: 'breath', label: '거울 앞 호흡 훈련' }] },
  arena: { name: '경기장 대기실', w: 820, music: 'gym', rim: '#49d6ff', light: 0, doors: [{ x: 57, to: 'lobby', at: 1112, label: '로비' }],
    objects: [{ x: 505, w: 110, act: 'card', label: '오늘의 대진표' }, { x: 724, w: 110, act: 'enter', label: '입장 통로' }, { x: 190, w: 150, act: 'locker', label: '사물함' }, { x: 350, w: 100, act: 'bench', label: '벤치에 앉기' }] },
  street: { name: '부둣길', w: 2780, music: 'street', rim: '#ff5fa2', light: -.02, street: 1, live: streetLive, liveTop: streetTop, back: streetBack,
    doors: [{ x: 704, to: 'lobby', at: 82, label: '항구 체육관' }, { x: 127, to: 'clinic', at: 60, label: '항구의원' }, { x: 337, to: 'shop', at: 60, label: '돛대 상회' }, { x: 859, to: 'hideout', at: 60, label: '좁은 골목', lock: 'hideout' }, { x: 1563, to: 'rivalgym', at: 60, label: '철썩 짐', lock: 'rivalgym' }, { x: 2170, to: 'dome', at: 60, label: '등대 돔', lock: 'dome' }, { x: SHIP_GANGWAY, to: 'ship1', at: 96, label: '리바이어던 승선구', lock: 'board', when: d => shipDocked(d) && !stateAtLeast(d, 'GODONG_DEFEATED') }],
    objects: [{ x: 980, w: 150, act: 'pojang', label: '순덕 포차' }, { x: 1290, w: 120, act: 'plaza', label: '등대 광장' }, { x: 1830, w: 140, act: 'job', label: '하역장 아르바이트' }, { x: 1390, w: 40, act: 'fountain', label: '분수' }, { x: 1928, w: 52, act: 'academy', label: '파식대 학원' }, { x: 1736, w: 30, act: 'fishSpot', label: '낚시터' }, { x: 505, w: 40, act: 'wave', label: '웨이브 상회' },
      { x: HARBOR.x - 22, w: 34, act: 'dockSign', label: '부두 표지판', when: d => !!d.harbor }, { x: HARBOR.end, w: 60, act: 'pierEnd', label: d => (worldReady(d) ? '세계로 가는 배' : '부두 끝'), when: d => harborRepaired(d) }] },
  clinic: { name: '항구의원', w: 640, music: 'clinic', rim: '#bfefff', light: .08, doors: [{ x: 47, to: 'street', at: 127, label: '부둣길' }], objects: [{ x: 378, w: 80, act: 'clinicBoard', label: '진료 안내판' }, { x: 520, w: 150, act: 'bed', label: '병상' }] },
  shop: { name: '돛대 상회', w: 640, music: 'shop', rim: '#ffcf8a', light: .03, doors: [{ x: 47, to: 'street', at: 337, label: '부둣길' }], objects: [{ x: 150, w: 160, act: 'racks', label: '의상 행거' }, { x: 260, w: 60, act: 'sale', label: '오늘 특가판' }, { x: 400, w: 50, act: 'magazine', label: '해외 레슬링 잡지' }] },
  rivalgym: { name: '철썩 짐', w: 700, music: 'gym', rim: '#3fd46b', light: 0, doors: [{ x: 47, to: 'street', at: 1563, label: '부둣길' }], objects: [{ x: 360, w: 200, act: 'dojo', label: '도장 깨기 링' }] },
  hideout: { name: '골목 끝 도장', w: 700, music: 'office', rim: '#d8a62e', light: -.06, doors: [{ x: 48, to: 'street', at: 859, label: '부둣길' }], objects: [{ x: 430, w: 200, act: 'oldRing', label: '낡은 링' }, { x: 160, w: 70, act: 'oldPoster', label: '빛바랜 포스터' }, { x: 640, w: 60, act: 'oldBelt', label: '먼지 쌓인 벨트' }] },
  dome: { name: '등대 돔', w: 640, music: 'boss', rim: '#ffd65a', light: .03, doors: [{ x: 47, to: 'street', at: 2170, label: '부둣길' }], objects: [{ x: 480, w: 120, act: 'domeGate', label: '챔피언십 입장구' }, { x: 180, w: 120, act: 'trophy', label: '역대 챔피언' }] },
};
export function bakeLocation(id) {
  const L = LOCATIONS[id];
  const [c, g] = canvas(L.w, 360);
  if (L.street) paintStreet(g, L); else (L.paint || PAINT[id])(g, L);
  L.bg = c;
  return L;
}
export const locMix = mixHex;
export const locLine = line;
export const locWave = wave;
export const locWin = windowPane;
