// The LEVIATHAN's look, shared by the floors you walk (world/leviathan.js), the rings on board (ArenaRenderer) and the
// ship at the pier (world/shipView.js): each floor's colours, and the sea creatures of 선항 레슬링 as emblems.
import { rect, bands, ellipse, poly, line, glow } from './painter.js';
import { shade, mixHex } from './palette.js';
import { drawText } from './pixelfont.js';

// wall, wall2 (panels), trim (brass/rails), floor (carpet or deck), lamp light, accent, the emblem over the doors
export const SHIP_THEME = {
  1: { name: '승선 로비', wall: '#1c2a4a', wall2: '#22335a', trim: '#c9a24a', floor: '#6a1c28', deck: 0, light: '#ffe0a0', acc: '#e6ecff', emblem: 'crest', ceil: ['#090d1c', '#0e1430', '#121a3a'] },
  2: { name: '식당가 · 오락실', wall: '#3a2626', wall2: '#462e2e', trim: '#d8a64a', floor: '#22305a', deck: 0, light: '#ffcf8a', acc: '#ff5fa2', emblem: 'crest', ceil: ['#120a0e', '#1a1016', '#22141c'] },
  3: { name: '해무의 안개 홀', wall: '#231e3c', wall2: '#2b254c', trim: '#9a8ad8', floor: '#1a2a3a', deck: 1, light: '#c9b6ff', acc: '#7fe8ff', emblem: 'jelly', ceil: ['#0a0816', '#100c22', '#16122e'] },
  4: { name: '흑린 · 적갑의 철창 갑판', wall: '#18241e', wall2: '#202e26', trim: '#9a3a2a', floor: '#2a2a2e', deck: 1, light: '#5ac87a', acc: '#ff5a3a', emblem: 'moray', emblem2: 'crab', ceil: ['#060a08', '#0a100c', '#0e1610'] },
  5: { name: '청창의 창술장', wall: '#132848', wall2: '#19345e', trim: '#7fc8ff', floor: '#3a5a7a', deck: 1, light: '#bfe6ff', acc: '#f2f6ff', emblem: 'sail', ceil: ['#08101e', '#0c182c', '#10203a'] },
  6: { name: 'VIP 갑판', wall: '#19191f', wall2: '#23232c', trim: '#e0b84a', floor: '#3a1626', deck: 0, light: '#ffe9a8', acc: '#f4efe0', emblem: 'shark', emblem2: 'manta', ceil: ['#08080c', '#0e0e14', '#14141c'] },
  7: { name: '제1항해사의 갑판', wall: '#0e1016', wall2: '#181b24', trim: '#b9c2dc', floor: '#22252e', deck: 1, light: '#f4f6fa', acc: '#f4f6fa', emblem: 'orca', ceil: ['#050608', '#0a0b10', '#101218'] },
  8: { name: '심해 극장', wall: '#070c1e', wall2: '#0c1430', trim: '#ff4a5a', floor: '#0e1a30', deck: 0, light: '#4a7aff', acc: '#ff4a5a', emblem: 'squid', ceil: ['#02040c', '#040814', '#060c1c'] },
  9: { name: '부선장의 심연', wall: '#0a0e18', wall2: '#121826', trim: '#9aa3b2', floor: '#141a26', deck: 1, light: '#6a8ab8', acc: '#c9d4e6', emblem: 'sperm', ceil: ['#020306', '#05070c', '#080b12'] },
  10: { name: '선장의 왕좌', wall: '#0c1a3a', wall2: '#12244c', trim: '#ffd65a', floor: '#0e3466', deck: 0, light: '#9fd6ff', acc: '#ffd65a', emblem: 'whale', ceil: ['#040814', '#08102a', '#0c1838'] },
};
export const EMBLEM_OF = { haemu: 'jelly', heungnin: 'moray', jeokgap: 'crab', cheongchang: 'sail', whiteivory: 'shark', heugik: 'manta', baegan: 'orca', mukhae: 'squid', simyeon: 'sperm', godong: 'whale' };

// A sea creature in profile, s pixels long, centred at (x, y), facing right; col the body, o.belly the light side.
export function drawEmblem(g, kind, x, y, s, col, o = {}) {
  const k = s / 40, P = pts => pts.map(([a, b]) => [Math.round(x + a * k), Math.round(y + b * k)]);
  const bel = o.belly || shade(col, .35), dark = o.dark || shade(col, -.45), eye = o.eye || '#05060c';
  const E = (a, b, rx, ry, c) => ellipse(g, c, Math.round(x + a * k), Math.round(y + b * k), Math.max(1, Math.round(rx * k)), Math.max(1, Math.round(ry * k)));
  const L = (a, b, c2, d2, c) => line(g, c, Math.round(x + a * k), Math.round(y + b * k), Math.round(x + c2 * k), Math.round(y + d2 * k), Math.max(1, Math.round(k)));
  switch (kind) {
    case 'whale':   // the blue whale: a long body, throat grooves, small dorsal, wide flukes
      poly(g, col, P([[-20, 0], [-14, -6], [4, -7], [16, -4], [21, 0], [16, 4], [2, 6], [-14, 5]]));
      poly(g, col, P([[-19, -1], [-26, -7], [-24, 0], [-26, 7], [-19, 1]]));
      poly(g, dark, P([[2, -7], [6, -10], [7, -6]]));
      poly(g, bel, P([[8, 2], [20, 1], [16, 4], [6, 5]]));
      for (let i = 0; i < 4; i++) L(8 + i * 2.5, 2.4, 17 - i * .5, 2, dark);
      E(15, -1.5, .9, .9, eye);
      break;
    case 'sperm':   // the sperm whale: a great square head, a wrinkled back, a small jaw underneath
      poly(g, col, P([[-20, -1], [-8, -6], [6, -8], [20, -8], [21, 0], [20, 6], [6, 6], [-10, 4]]));
      poly(g, col, P([[-19, 0], [-26, -6], [-24, 0], [-26, 6], [-19, 1]]));
      poly(g, bel, P([[6, 6], [19, 6], [14, 8], [6, 8]]));
      for (let i = 0; i < 4; i++) L(-12 + i * 4, -5 + (i % 2), -10 + i * 4, -4 + (i % 2), dark);
      E(9, -2, .9, .9, eye);
      break;
    case 'orca':    // black with the white eye patch and belly, a tall fin
      poly(g, col, P([[-20, 0], [-12, -5], [4, -7], [17, -4], [21, 0], [16, 4], [0, 6], [-14, 4]]));
      poly(g, col, P([[-19, -1], [-26, -7], [-24, 0], [-26, 6], [-19, 1]]));
      poly(g, col, P([[-2, -6], [2, -18], [6, -6]]));
      poly(g, bel, P([[2, 3], [18, 1], [14, 4], [0, 6]]));
      E(11, -3, 3, 1.4, bel);
      break;
    case 'squid':   // the giant squid: a long mantle with fins, eight arms trailing
      poly(g, col, P([[-22, 0], [-14, -5], [2, -5], [6, -3], [6, 3], [2, 5], [-14, 5]]));
      poly(g, col, P([[-22, 0], [-18, -9], [-14, -4]])); poly(g, col, P([[-22, 0], [-18, 9], [-14, 4]]));
      for (let i = 0; i < 5; i++) { const yy = -4 + i * 2; L(6, yy * .6, 14 + i, yy * 1.4, col); L(14 + i, yy * 1.4, 20 + i * .6, yy * 1.1 + (i % 2 ? 2 : -2), col); }
      E(3, -1, 1.4, 1.4, '#fff3cf'); E(3, -1, .7, .7, eye);
      break;
    case 'manta':   // a giant manta seen from above: wide wings, horns, a whip tail
      poly(g, col, P([[0, -6], [10, -3], [22, 4], [10, 3], [3, 6], [-3, 6], [-10, 3], [-22, 4], [-10, -3]]));
      poly(g, col, P([[-3, -6], [-5, -11], [-1, -6]])); poly(g, col, P([[3, -6], [5, -11], [1, -6]]));
      L(0, 6, 0, 16, col);
      poly(g, bel, P([[-6, 0], [6, 0], [3, 4], [-3, 4]]));
      break;
    case 'shark':   // the great white
      poly(g, col, P([[-20, 0], [-10, -5], [6, -6], [18, -2], [22, 1], [16, 4], [2, 5], [-12, 4]]));
      poly(g, col, P([[-1, -5], [3, -15], [8, -5]])); poly(g, col, P([[-19, 0], [-25, -9], [-23, 0], [-25, 6], [-19, 1]]));
      poly(g, col, P([[2, 4], [-2, 10], [6, 5]]));
      poly(g, bel, P([[0, 2], [20, 1], [16, 4], [0, 5]]));
      for (let i = 0; i < 3; i++) L(9 + i * 1.6, -2, 9 + i * 1.6, 2, dark);
      E(15, -2, .9, .9, eye);
      break;
    case 'sail':    // the sailfish: a long bill and the sail of a fin
      poly(g, col, P([[-18, 0], [-8, -3], [8, -3], [16, -1], [30, 0], [16, 1], [8, 3], [-8, 3]]));
      poly(g, o.fin || shade(col, .15), P([[-8, -3], [-4, -16], [6, -15], [10, -3]]));
      for (let i = 0; i < 4; i++) L(-4 + i * 3, -14, -5 + i * 3.4, -3, dark);
      poly(g, col, P([[-17, 0], [-23, -6], [-21, 0], [-23, 6], [-17, 1]]));
      E(12, -1, .8, .8, eye);
      break;
    case 'crab':    // the king crab: a spiked shell, two great claws, legs
      E(0, 0, 13, 8, col); for (let i = -2; i <= 2; i++) poly(g, col, P([[i * 5 - 2, -7], [i * 5, -11], [i * 5 + 2, -7]]));
      for (const sx of [-1, 1]) { poly(g, col, P([[sx * 11, -2], [sx * 19, -8], [sx * 25, -6], [sx * 21, -3]])); poly(g, col, P([[sx * 21, -8], [sx * 27, -12], [sx * 24, -5]])); for (let i = 0; i < 3; i++) L(sx * (5 + i * 4), 5, sx * (10 + i * 5), 12, col); }
      E(-3, -4, .9, .9, eye); E(3, -4, .9, .9, eye);
      break;
    case 'moray':   // the moray: an S of a body, the jaw open
      for (let i = 0; i < 18; i++) { const a = -22 + i * 2.4, b = Math.sin(i * .5) * 4; E(a, b, 2.6 - i * .03, 2.6, col); }
      poly(g, col, P([[18, -3], [26, -4], [24, 0], [26, 3], [18, 3]]));
      poly(g, dark, P([[22, 0], [27, -1], [27, 1]]));
      E(20, -2, .8, .8, '#ffd65a');
      break;
    case 'jelly':   // the jellyfish: a bell and long trailing threads
      poly(g, col, P([[-10, 0], [-9, -6], [-4, -10], [4, -10], [9, -6], [10, 0], [6, 2], [0, 1], [-6, 2]]));
      for (let i = 0; i < 6; i++) { const a = -8 + i * 3.2; L(a, 1, a + Math.sin(i) * 2, 10, o.belly || '#7fe8ff'); L(a + Math.sin(i) * 2, 10, a - Math.sin(i) * 2, 18, o.belly || '#7fe8ff'); }
      E(0, -5, 6, 2.5, bel);
      break;
    case 'humpback':   // 역조: a humpback, the long pectoral fins
      poly(g, col, P([[-20, 0], [-12, -6], [4, -6], [16, -3], [20, 0], [15, 4], [0, 6], [-14, 4]]));
      poly(g, col, P([[-19, -1], [-26, -7], [-24, 0], [-26, 7], [-19, 1]]));
      poly(g, col, P([[4, 3], [-2, 14], [2, 14], [8, 4]]));
      for (let i = 0; i < 5; i++) E(10 + i * 2, -4 + (i % 2), .7, .7, bel);
      E(14, -1, .9, .9, eye);
      break;
    default: {   // the crest of 선항 레슬링: a whale's tail rising out of three waves, inside a ring
      E(0, 0, 18, 18, dark); E(0, 0, 16, 16, col); E(0, 0, 13, 13, dark);
      poly(g, col, P([[-1, 6], [-2, -2], [-9, -9], [-3, -7], [0, -3], [3, -7], [9, -9], [2, -2], [1, 6]]));
      for (let i = 0; i < 3; i++) { const yy = 4 + i * 3; for (let a = -10; a < 10; a += 2) rect(g, bel, Math.round(x + a * k), Math.round(y + (yy + Math.sin(a * .7 + i) * 1.2) * k), Math.max(1, Math.round(2 * k)), Math.max(1, Math.round(k))); }
    }
  }
}
// the cage they hung the boss in: bars, a padlock, the chain going up out of sight (and the boss inside, unless open)
export function drawCage(g, x, y, t, withBoss = true) {
  const X = x + Math.round(Math.sin(t * 1.2) * 2);
  rect(g, '#5a5a62', X - 1, 0, 2, Math.max(0, y - 30));
  rect(g, '#05060f', X - 28, y - 32, 56, 70); rect(g, '#1a1c24', X - 26, y - 30, 52, 66);
  if (withBoss) { rect(g, '#2a3a6a', X - 8, y - 4, 16, 26); ellipse(g, '#e8b48a', X, y - 12, 7, 7); rect(g, '#5a3a2a', X - 7, y - 20, 14, 4); rect(g, '#05060f', X - 3, y - 13, 2, 2); rect(g, '#05060f', X + 2, y - 13, 2, 2); rect(g, '#e8b48a', X - 14, y - 8, 6, 3); rect(g, '#e8b48a', X + 8, y - 8, 6, 3); }
  for (let i = 0; i < 7; i++) rect(g, '#9aa2ba', X - 26 + i * 8, y - 30, 2, 66);
  rect(g, '#b9c2dc', X - 28, y - 32, 56, 3); rect(g, '#b9c2dc', X - 28, y + 34, 56, 4);
  rect(g, '#05060f', X - 5, y + 36, 10, 10); rect(g, '#ffd65a', X - 4, y + 37, 8, 8); rect(g, '#8a6a1a', X - 1, y + 40, 2, 3);
}
// a round porthole with the sea in it (sky, horizon, a glint)
export function porthole(g, x, y, r, trim, sky = ['#1a2a5a', '#2a4a8a'], sea = '#0e2a5a') {
  ellipse(g, '#05060f', x, y, r + 4, r + 4); ellipse(g, trim, x, y, r + 3, r + 3); ellipse(g, shade(trim, -.35), x, y, r + 1, r + 1);
  ellipse(g, sky[0], x, y, r, r); rect(g, sky[1], x - r + 2, y - 2, r * 2 - 4, 3); rect(g, sea, x - r + 2, y + 1, r * 2 - 4, r - 2); ellipse(g, sea, x, y + r / 2, r - 1, r / 2);
  rect(g, 'rgba(255,255,255,.35)', x - r / 2, y - r / 2, 2, 2);
  for (const a of [0, 1.57, 3.14, 4.71]) rect(g, shade(trim, .3), Math.round(x + Math.cos(a) * (r + 2)) - 1, Math.round(y + Math.sin(a) * (r + 2)) - 1, 2, 2);
}
// a brass rail along the wall
export function brassRail(g, x0, x1, y, trim) { rect(g, '#05060f', x0, y - 1, x1 - x0, 4); rect(g, trim, x0, y, x1 - x0, 2); rect(g, shade(trim, .4), x0, y, x1 - x0, 1); for (let x = x0 + 10; x < x1; x += 60) { rect(g, '#05060f', x - 1, y, 4, 10); rect(g, shade(trim, -.2), x, y + 1, 2, 9); } }
// a chandelier hanging from the ceiling
export function chandelier(g, x, y, s, col) {
  rect(g, shade(col, -.4), x, 0, 1, y - 6 * s);
  rect(g, '#05060f', x - 14 * s - 1, y - 1, 28 * s + 2, 4); rect(g, col, x - 14 * s, y, 28 * s, 2);
  for (let i = -2; i <= 2; i++) { const bx = Math.round(x + i * 6 * s); rect(g, col, bx, y + 2, 1, 4 + Math.abs(i) * 2); ellipse(g, '#fff3cf', bx, y + 7 + Math.abs(i) * 2, 2, 2); }
  for (let i = -1; i <= 1; i++) { ellipse(g, '#fff6d8', Math.round(x + i * 9 * s), y - 3, 2, 2); }
}
// the big crest plate over a gate: a dark shield with the emblem and the name in the floor's light
export function crestPlate(g, x, y, w, h, T, kind, name, o = {}) {
  rect(g, '#05060f', x - w / 2 - 2, y - 2, w + 4, h + 4); rect(g, shade(T.trim, -.3), x - w / 2 - 1, y - 1, w + 2, h + 2); rect(g, mixHex(T.wall, '#000000', .4), x - w / 2, y, w, h);
  rect(g, T.trim, x - w / 2, y, w, 1); rect(g, T.trim, x - w / 2, y + h - 1, w, 1);
  drawEmblem(g, kind, x - (o.name2 ? 0 : 0), y + h / 2 - (name ? 4 : 0), Math.min(w * .7, h * 2.2), o.col || T.acc, { belly: o.belly });
  if (name) drawText(g, name, x, y + h - 13, { size: 11, align: 'c', color: T.trim, outline: '#05060f' });
}
// a double gate to a ring, bigger the higher the floor: frame, studs, the two leaves, a lamp each side
export function bigGate(g, x, w, h, T, o = {}) {
  const top = 300 - h, l = x - w / 2;
  rect(g, '#05060f', l - 8, top - 8, w + 16, h + 8); rect(g, shade(T.trim, -.25), l - 6, top - 6, w + 12, h + 6); rect(g, T.trim, l - 6, top - 6, w + 12, 2);
  bands(g, l, top, w, h, [shade(T.wall2, -.35), shade(T.wall2, -.25), shade(T.wall2, -.3)]);
  rect(g, '#05060f', x - 1, top, 2, h);
  for (const lx of [l + 4, x + 3]) { rect(g, shade(T.wall2, -.15), lx, top + 6, w / 2 - 7, h - 12); for (let yy = top + 12; yy < 296; yy += 18) for (let xx = lx + 4; xx < lx + w / 2 - 10; xx += 10) rect(g, T.trim, xx, yy, 2, 2); }
  rect(g, T.trim, x - 8, top + h / 2, 5, 10); rect(g, T.trim, x + 3, top + h / 2, 5, 10);
  for (const sx of [l - 18, l + w + 12]) { rect(g, '#05060f', sx - 1, top + 20, 8, 14); rect(g, T.trim, sx, top + 21, 6, 12); rect(g, '#fff3cf', sx + 1, top + 23, 4, 7); glow(g, sx + 3, top + 26, 18, T.light, .3); }
  if (o.lit) glow(g, x, top + h / 2, w * .6, T.light, .12);
}
// the sea through the hull: a long window strip with waves moving (drawn per frame by the floors that have it)
export function seaStrip(g, x, y, w, h, t, T) {
  rect(g, '#05060f', x - 2, y - 2, w + 4, h + 4); rect(g, T.trim, x - 1, y - 1, w + 2, h + 2);
  bands(g, x, y, w, h, ['#0a1a3a', '#0e2450', '#123064', '#0e2a5a']);
  for (let i = 0; i < w; i += 5) rect(g, '#5a8ad8', x + i, y + h * .45 + Math.round(Math.sin(i * .09 + t * 1.6) * 2), 3, 1);
  for (let i = 0; i < w; i += 9) rect(g, '#9fd6ff', x + ((i + Math.floor(t * 20)) % w), y + h * .7 + (i % 3) * 2, 2, 1);
}
