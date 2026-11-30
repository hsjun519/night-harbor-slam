// The title screen's picture (TitleScene puts the logo and the menu over it): the harbour at night and one wrestler at
// the end of the pier, facing the sea. What stands on the horizon, the sky and the weather follow the story of the
// latest save, a chapter at a time:
//   1 밤항구 — the harbour, nothing out there yet          2 수평선의 그림자 — a dark shape on a red horizon
//   3 세 번의 파도 — the LEVIATHAN lit up, the dome broken, a storm
//   4 다시 세우는 항구 — the wreck's funnel in the water, the sky going pale    5 새 물결 — sunrise, a ship leaving for the world
// The sky, the shore and the pier are baked once per chapter; the water, the light, the lightning, the rain and the
// spray at the pier's end move every frame. All of it is drawn here; nothing is loaded.
import { VIEW_W, VIEW_H, RNG, clamp } from '../core/util.js';
import { canvas, rect, bands, ellipse, line, poly, glow, dither } from '../render/painter.js';
import { drawText, textWidth } from '../render/pixelfont.js';
import { mixHex } from '../render/palette.js';
import { OCEAN_STATES } from '../world/ocean.js';

export const HZ = 196, PIER_Y = 298, PIER_END = 476, STAND_X = 446;
export const TITLE_CHAPTERS = {
  harbor: { n: 1, name: '밤항구', light: 'moon', rain: .55, rim: '#9fd6ff',
    sky: ['#05081a', '#080d24', '#0b122e', '#0f1838', '#131e44', '#18234e', '#1f2858', '#272d62', '#31336a', '#3a3870'],
    sea: ['#161c44', '#12173c', '#0f1334', '#0c102c', '#0a0d26', '#080b20'],
    lines: [['항구의 밤은 길고, 링의 불은 꺼지지 않는다.'], ['이름 없는 신인이 체육관의 문을 연다.'], ['모두가 안개왕을 올려다본다. 너는 어디를 보는가.']] },
  omen: { n: 2, name: '수평선의 그림자', light: 'moon', rain: .7, rim: '#ffb3a0',
    sky: ['#05081a', '#080c22', '#0c112c', '#111634', '#171a3a', '#1f1d40', '#2a2044', '#3a2246', '#4c2444', '#5e2640'],
    sea: ['#2a1a34', '#1c1632', '#14122c', '#0f0f26', '#0b0c20', '#080a1a'],
    lines: [['수평선 너머에서 뱃고동이 울린다.'], ['정해진 일처럼, 파도는 반드시 온다.']] },
  waves: { n: 3, name: '세 번의 파도', light: 'moon', rain: 1.2, rim: '#bfe0ff', storm: true,
    sky: ['#03050d', '#060914', '#080c1b', '#0b1022', '#0e1328', '#11162e', '#151a34', '#191e3a', '#1d2240', '#222646'],
    sea: ['#10162e', '#0d1228', '#0b0f22', '#090c1c', '#070a17', '#060812'],
    lines: [['세 번의 파도가 항구를 덮친다.'], ['밀려오는 물결을 거스르는 자가 있었다.'], ['대양의 가호도 영원하지는 않다.']] },
  after: { n: 4, name: '다시 세우는 항구', light: 'dawn', rain: 0, rim: '#ffbfa0',
    sky: ['#0a1030', '#121a40', '#1c2550', '#2a305e', '#3c3a6a', '#523f6e', '#6c466e', '#8c526c', '#b0646a', '#d07c68'],
    sea: ['#3a2e58', '#2c284e', '#222246', '#1a1c3c', '#141732', '#0f122a'],
    lines: [['배는 가라앉고, 항구는 다시 일어선다.'], ['파도가 지나간 자리에 새 부두를 세운다.']] },
  world: { n: 5, name: '새 물결', light: 'sun', rain: 0, rim: '#ffd6a0',
    sky: ['#1c2c5c', '#2a3c6c', '#3e4e7c', '#5a5e88', '#7c6a8c', '#a0748a', '#c47e82', '#e08c74', '#f4a468', '#ffc070'],
    sea: ['#6a5a78', '#4e4a70', '#3a3c66', '#2c305a', '#22264c', '#1a1e40'],
    lines: [['새 물결이 먼바다로 나아간다.'], ['항구에서 시작된 이름이 세계로 간다.']] },
};
// after an ending has been seen, the game's own last question
export const FINAL_TAGLINE = ['당신은 미래의 노예입니까,', '아니면 미래를 개척하는 선구자입니까?'];
const RANK = s => OCEAN_STATES.indexOf(s || 'LOCKED');
// the chapter of a save (slotInfo), or the first one with none
export function chapterOf(I) {
  if (!I) return 'harbor';
  if (I.ending || I.ow === 'WORLD_WRESTLING_UNLOCKED') return 'world';
  const r = RANK(I.ow);
  if (r >= RANK('SHIP_SUNK')) return 'after';
  if (r >= RANK('FIRST_INVASION')) return 'waves';
  if (r >= RANK('INVASION_WARNING')) return 'omen';
  return 'harbor';
}
const LIGHT = { moon: { x: 572, y: 46, col: '#fff3cf' }, dawn: { x: 560, y: HZ, col: '#ffb08a' }, sun: { x: 560, y: HZ, col: '#ffd08a' } };

// ---- baked: the sky, the shore across the water (the dome, the lighthouse, the town, the cranes), the sea's body, the pier
function bake(key) {
  const C = TITLE_CHAPTERS[key], [c, g] = canvas(VIEW_W, VIEW_H), r = new RNG(21 + C.n), night = C.light === 'moon';
  bands(g, 0, 0, VIEW_W, HZ, C.sky);
  if (night) for (let i = 0; i < 150; i++) rect(g, r.next() < .3 ? '#ffffff' : '#9fb0ff', (r.next() * VIEW_W) | 0, (r.next() * (HZ - 40)) | 0, 1, 1);
  else for (let i = 0; i < 30; i++) rect(g, '#dfe6ff', (r.next() * VIEW_W) | 0, (r.next() * 70) | 0, 1, 1);   // the last stars of the night
  if (C.storm) for (let i = 0; i < 9; i++) { const x = r.next() * VIEW_W, y = 10 + r.next() * 90, w = 120 + r.next() * 160; dither(g, x - w / 2, y, w, 26 + r.next() * 20, '#0a0e1c', .55, 30 + i); ellipse(g, '#0b0f20', x, y + 18, w * .42, 12); }   // storm clouds
  if (key === 'omen') { const gr = g.createLinearGradient(0, HZ - 50, 0, HZ); gr.addColorStop(0, 'rgba(255,60,60,0)'); gr.addColorStop(1, 'rgba(255,70,60,.28)'); g.fillStyle = gr; g.fillRect(360, HZ - 50, 280, 50); }
  // the moon (or the light of the morning low on the sea)
  const L = LIGHT[C.light];
  if (C.light === 'moon') { glow(g, L.x, L.y, 60, '#fff3cf', .25); ellipse(g, '#fff3cf', L.x, L.y, 17, 17); ellipse(g, '#ffe8a8', L.x + 3, L.y - 2, 14, 14); ellipse(g, '#e8d090', L.x - 5, L.y + 4, 3, 2); ellipse(g, '#e8d090', L.x + 6, L.y + 6, 2, 2); }
  else { glow(g, L.x, L.y, C.light === 'sun' ? 170 : 130, C.light === 'sun' ? '#ffd890' : '#ff9a7a', C.light === 'sun' ? .55 : .4); if (C.light === 'sun') { ellipse(g, '#fff0c0', L.x, L.y, 24, 24); ellipse(g, '#ffe0a0', L.x, L.y + 2, 22, 22); } }
  // the town across the water
  const lit = night ? .45 : .12, wins = ['#ffd27a', '#ff8fc4', '#7fe0ff', '#ffd27a'], town = night ? '#0c1028' : '#2a2a4c';
  for (let x = 104; x < 346; x += 8 + (r.next() * 12 | 0)) { const h = 16 + r.next() * 42, w = 9 + (r.next() * 13 | 0); rect(g, town, x, HZ - h, w, h); for (let k = 0; k < h / 5 - 1; k++) for (let j = 0; j < w - 3; j += 3) if (r.next() < lit) rect(g, r.pick(wins), x + 2 + j, HZ - h + 3 + k * 5, 1, 2); }
  // the cranes
  for (const cx of [262, 330]) { const col = night ? '#10142e' : '#262848'; rect(g, col, cx, HZ - 92, 4, 92); rect(g, col, cx - 46, HZ - 92, 80, 4); line(g, col, cx - 38, HZ - 88, cx - 38, HZ - 52); rect(g, '#ff5f5f', cx - 47, HZ - 94, 2, 2); }
  // 등대 돔: the championship dome on the point, broken in the waves
  const dome = night ? '#141a3c' : '#30305a', dx = 60, broken = key === 'waves';
  ellipse(g, dome, dx, HZ, 62, 46);   // (its lower half goes under the sea's body below)
  for (const k of [-.6, -.25, .12, .48]) line(g, mixHex(dome, '#ffffff', .12), dx + k * 62, HZ - 2, dx + k * 30, HZ - 40, 1);   // ribs
  for (let a = 0; a < 26; a++) { const t = a / 25, x = dx - 58 + t * 116; if (r.next() < (broken ? .25 : .85)) rect(g, a % 3 ? '#ffd65a' : '#ff5fa2', x, HZ - 8 - Math.sin(t * Math.PI) * 4, 2, 2); }
  if (broken) { poly(g, C.sky[Math.floor((HZ - 36) / HZ * C.sky.length)], [[dx + 6, HZ - 47], [dx + 40, HZ - 36], [dx + 30, HZ - 24], [dx + 18, HZ - 30], [dx + 10, HZ - 22], [dx + 2, HZ - 36]]); rect(g, '#ff3b3b', dx - 30, HZ - 30, 2, 2); }
  else { rect(g, '#ffd65a', dx - 1, HZ - 50, 3, 4); }
  // the lighthouse on the point beyond it
  const lx = 150;
  poly(g, night ? '#0d1128' : '#22244a', [[96, HZ], [lx + 4, HZ - 22], [212, HZ]]);
  rect(g, '#e6e9f2', lx, HZ - 76, 10, 56); rect(g, '#c2333f', lx, HZ - 64, 10, 7); rect(g, '#c2333f', lx, HZ - 44, 10, 7);
  rect(g, '#2a2f4a', lx - 3, HZ - 84, 16, 8); rect(g, '#ffe9a8', lx + 1, HZ - 82, 8, 4); rect(g, '#2a2f4a', lx - 4, HZ - 76, 18, 2);
  // the sea's body
  bands(g, 0, HZ, VIEW_W, VIEW_H - HZ, C.sea);
  rect(g, mixHex(C.sky[C.sky.length - 1], '#ffffff', .18), 0, HZ, VIEW_W, 1);   // the horizon catches the light
  // the pier: planks, piles into the water, a railing of ring ropes, a lantern at the end
  const wood = night ? '#2a1e2c' : '#4a3438', plank = night ? '#3a2a36' : '#5e4448', pile = night ? '#140e1a' : '#2a1e26';
  for (let x = 6; x <= PIER_END; x += 44) { rect(g, pile, x - 3, PIER_Y + 6, 7, VIEW_H - PIER_Y); rect(g, '#2e4a3a', x - 3, PIER_Y + 34, 7, 5); }
  rect(g, '#0a0710', 0, PIER_Y - 1, PIER_END + 4, 10); rect(g, wood, 0, PIER_Y, PIER_END + 2, 8);
  for (let x = 0; x < PIER_END; x += 15) rect(g, plank, x, PIER_Y, 14, 3);
  for (let x = 6; x <= PIER_END - 8; x += 44) { rect(g, '#0a0710', x - 2, PIER_Y - 24, 5, 24); rect(g, plank, x - 1, PIER_Y - 23, 3, 23); }
  const ropes = [['#ff5fa2', 20], ['#f6f1e6', 14], ['#49d6ff', 8]];
  for (const [col, h] of ropes) for (let x = 6; x < PIER_END - 8 - 44 + 1; x += 44) for (let i = 0; i <= 44; i += 2) { const sag = Math.sin(i / 44 * Math.PI) * 2.5; rect(g, mixHex(col, '#000000', night ? .35 : .15), x + i, PIER_Y - h + sag, 2, 1); }
  rect(g, '#0a0710', PIER_END - 6, PIER_Y - 36, 6, 36); rect(g, '#3a2a36', PIER_END - 5, PIER_Y - 35, 4, 35);
  return c;
}

export class TitleArt {
  constructor(key) {
    this.key = TITLE_CHAPTERS[key] ? key : 'harbor'; this.C = TITLE_CHAPTERS[this.key];
    this.bg = bake(this.key); this.t = 0; this.r = new RNG(5 + this.C.n);
    this.rain = []; for (let i = 0; i < Math.round(110 * this.C.rain); i++) this.rain.push({ x: this.r.next() * VIEW_W, y: this.r.next() * VIEW_H, s: 200 + this.r.next() * 140 });
    this.spray = []; this.nextSplash = 1.2;
    this.flash = 0; this.bolt = null; this.nextBolt = 2.5;
    this.gulls = this.key === 'after' || this.key === 'world' ? Array.from({ length: 5 }, (_, i) => ({ x: 420 + i * 40, y: 120 + (i % 3) * 14, ph: i * 1.3, sp: 8 + i * 2 })) : [];
  }
  update(dt) {
    this.t += dt;
    const r = this.r;
    for (const d of this.rain) { d.y += d.s * dt; d.x -= d.s * .28 * dt; if (d.y > VIEW_H) { d.y = -6; d.x = r.next() * (VIEW_W + 80); } }
    // a wave breaks on the piles at the end of the pier now and then
    this.nextSplash -= dt;
    if (this.nextSplash <= 0) {
      this.nextSplash = 2.6 + r.next() * 2.2;
      const big = this.C.storm ? 1.5 : 1;
      for (let i = 0; i < 18 * big; i++) this.spray.push({ x: PIER_END + 2 + r.next() * 10, y: PIER_Y + 10, vx: (20 + r.next() * 110) * (r.next() < .2 ? -1 : 1), vy: -(110 + r.next() * 170) * big, t: 0, life: .7 + r.next() * .5 });
    }
    for (const p of this.spray) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; }
    if (this.spray.length && this.spray.some(p => p.t > p.life)) this.spray = this.spray.filter(p => p.t <= p.life);
    // lightning in the storm: a bolt behind the ship and the sky gone white for a moment
    if (this.C.storm) {
      this.nextBolt -= dt; this.flash = Math.max(0, this.flash - dt * 3.2);
      if (this.bolt) { this.bolt.t += dt; if (this.bolt.t > .32) this.bolt = null; }
      if (this.nextBolt <= 0) {
        this.nextBolt = 4.5 + r.next() * 4; this.flash = 1;
        const pts = []; let x = 300 + r.next() * 300, y = 0; pts.push([x, y]);
        while (y < HZ - 30) { y += 10 + r.next() * 16; x += (r.next() - .5) * 26; pts.push([x, Math.min(y, HZ - 30)]); }
        this.bolt = { pts, t: 0 };
      }
    }
    for (const b of this.gulls) b.x = 360 + ((b.x - 360 + b.sp * dt) % 300 + 300) % 300;
  }
  // under the wrestler: the picture, the water's light, the horizon's ship, the lighthouse beam
  drawBack(w) {
    const t = this.t, C = this.C, L = LIGHT[C.light];
    w.drawImage(this.bg, 0, 0);
    // twinkling stars
    if (C.light === 'moon') for (let i = 0; i < 14; i++) { const x = (i * 97 + 31) % VIEW_W, y = (i * 53 + 11) % (HZ - 60), k = (Math.sin(t * (1.3 + i * .17) + i) + 1) / 2; if (k > .7) rect(w, '#ffffff', x, y, 1, 1), rect(w, 'rgba(255,255,255,.5)', x - 1, y, 3, 1); }
    if (this.bolt) { const a = 1 - this.bolt.t / .32, P = this.bolt.pts; for (let i = 1; i < P.length; i++) { line(w, `rgba(170,200,255,${.5 * a})`, P[i - 1][0] - 1, P[i - 1][1], P[i][0] - 1, P[i][1], 3); line(w, `rgba(255,255,255,${a})`, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], 1); } }
    this.horizon(w, t);
    // the water: rows of wave crests drifting, closer rows bigger and faster; a path of light from the moon or the sun
    for (let k = 0; k < 7; k++) {
      const y0 = HZ + 4 + k * k * 2.2 + k * 4, sp = 6 + k * 5, step = 18 + k * 7, wv = 1 + k * .55, col = mixHex(C.sea[0], L.col, .25 + k * .05);
      for (let x = -step + ((t * sp) % step); x < VIEW_W; x += step) {
        const y = Math.round(y0 + Math.sin(x * .045 + t * 1.3 + k) * wv);
        rect(w, col, Math.round(x), y, 4 + k * 2, 1);
      }
    }
    for (let y = HZ + 2; y < PIER_Y + 60; y += 3) {
      const d = (y - HZ) / 110, wid = (3 + d * 22) * (.55 + .45 * Math.sin(t * 2.6 + y * .7)), x = L.x + Math.sin(t * 1.7 + y * .3) * (2 + d * 6);
      if (wid > 1) rect(w, mixHex(L.col, '#ffffff', .2), Math.round(x - wid / 2), y, Math.round(wid), 1);
    }
    // foam round the piles
    for (let x = 6; x <= PIER_END; x += 44) { const s = Math.sin(t * 2.2 + x * .1); rect(w, 'rgba(220,235,255,.55)', x - 6 - s, PIER_Y + 30 + Math.round(s), 4, 1); rect(w, 'rgba(220,235,255,.55)', x + 4 + s, PIER_Y + 30 - Math.round(s), 4, 1); }
    // the lighthouse beam across the sky (the dome's lighthouse; in the storm it stutters)
    const a = t * .55, bx = 155, by = HZ - 80, on = !C.storm || Math.sin(t * 9) > -.6;
    if (on) {
      w.save(); w.globalCompositeOperation = 'lighter'; w.globalAlpha = (C.light === 'moon' ? .11 : .05) + .04 * Math.sin(t * 2);
      const ex = bx + Math.cos(a) * 760, gr = w.createLinearGradient(bx, by, ex, by); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(1, 'rgba(0,0,0,0)'); w.fillStyle = gr;
      w.beginPath(); w.moveTo(bx, by); w.lineTo(ex, by - 36 - Math.sin(a) * 30); w.lineTo(ex, by + 26 + Math.sin(a) * 30); w.closePath(); w.fill(); w.restore();
      glow(w, bx, by, 22, '#fff3c0', .65);
    }
    // the lantern at the pier's end
    glow(w, PIER_END - 3, PIER_Y - 40, 26 + Math.sin(t * 7) * 2, '#ffcf7a', .45); rect(w, '#ffe9a8', PIER_END - 5, PIER_Y - 42, 4, 4);
  }
  horizon(w, t) {
    const k = this.key, bob = Math.sin(t * .8) * 1.2;
    if (k === 'omen' || k === 'waves') {   // the LEVIATHAN
      const dark = k === 'omen', x0 = 430, y = HZ + 1 + bob, hull = dark ? 'rgba(10,8,22,.55)' : '#0a0c1c', sup = dark ? 'rgba(12,10,26,.5)' : '#11142a';
      poly(w, hull, [[x0, y - 16], [x0 + 196, y - 16], [x0 + 210, y - 22], [x0 + 204, y], [x0 + 6, y]]);
      rect(w, sup, x0 + 24, y - 28, 156, 12); rect(w, sup, x0 + 48, y - 38, 110, 10); rect(w, sup, x0 + 74, y - 46, 62, 8);
      for (const fx of [x0 + 88, x0 + 114]) { rect(w, sup, fx, y - 66, 12, 20); if (!dark) rect(w, '#8a1a24', fx, y - 60, 12, 3); }
      line(w, sup, x0 + 40, y - 28, x0 + 40, y - 60, 1); line(w, sup, x0 + 172, y - 28, x0 + 172, y - 54, 1);
      if (!dark) {
        for (let x = x0 + 10; x < x0 + 198; x += 6) rect(w, (x / 6 | 0) % 5 ? '#ffd27a' : '#7fe0ff', x, y - 9, 2, 2);
        for (let x = x0 + 28; x < x0 + 176; x += 7) if ((x * 7) % 3) rect(w, '#ffe9a8', x, y - 24, 2, 2);
        for (let x = x0 + 52; x < x0 + 154; x += 8) rect(w, '#ffe9a8', x, y - 34, 2, 1);
        // its searchlight swinging over the harbour
        const a = Math.sin(t * .4) * .5 + 2.6, sx = x0 + 130, sy = y - 48;
        w.save(); w.globalCompositeOperation = 'lighter'; w.globalAlpha = .07;
        w.fillStyle = '#dfe9ff'; w.beginPath(); w.moveTo(sx, sy); w.lineTo(sx + Math.cos(a) * 520 - 30, sy + Math.sin(a) * 520); w.lineTo(sx + Math.cos(a) * 520 + 30, sy + Math.sin(a) * 520 + 40); w.closePath(); w.fill(); w.restore();
      }
      if (Math.floor(t * 1.6) % 2 === 0) { rect(w, '#ff3b3b', x0 + 40, y - 62, 2, 2); glow(w, x0 + 41, y - 61, 10, '#ff3b3b', .6); }
    } else if (k === 'after') {   // the wreck: a funnel and a mast out of the water, a torn flag
      const x = 548, y = HZ + 2 + bob * .6;
      w.save(); w.translate(x, y); w.rotate(-.32);
      rect(w, '#0c0e1e', -7, -30, 14, 30); rect(w, '#4a1a24', -7, -24, 14, 3); rect(w, '#0c0e1e', 20, -52, 2, 52); poly(w, '#6a3a40', [[22, -50], [36, -46], [30, -42], [36, -38], [22, -40]]);
      w.restore();
      rect(w, 'rgba(230,240,255,.6)', x - 16 + bob, y - 1, 10, 1); rect(w, 'rgba(230,240,255,.6)', x + 6 - bob, y, 12, 1);
      for (let i = 0; i < 4; i++) rect(w, '#1a1420', 470 + i * 31, HZ + 8 + i * 3 + Math.round(Math.sin(t + i) * 1), 6 + i, 2);
    } else if (k === 'world') {   // a white ship going out, a wake behind it, smoke from its funnel
      const x = 500, y = HZ + 1 + bob;
      poly(w, '#f2f0ea', [[x, y - 8], [x + 78, y - 8], [x + 88, y - 13], [x + 84, y], [x + 4, y]]); rect(w, '#d8d4cc', x + 4, y - 4, 80, 2);
      rect(w, '#f6f4ee', x + 14, y - 16, 56, 8); rect(w, '#f6f4ee', x + 24, y - 22, 34, 6); rect(w, '#c2333f', x + 36, y - 32, 8, 10); rect(w, '#14141a', x + 36, y - 33, 8, 2);
      for (let i = 0; i < 5; i++) { const s = (t * .6 + i * .2) % 1; ellipse(w, `rgba(230,230,240,${.35 * (1 - s)})`, x + 40 - s * 30, y - 38 - s * 22, 3 + s * 6, 2 + s * 3); }
      for (let i = 0; i < 6; i++) rect(w, 'rgba(255,255,255,.55)', x - 10 - i * 22, y + 1 + (i % 2), 14 - i, 1);
    }
    for (const b of this.gulls) { const f = Math.sin(t * 6 + b.ph) > 0 ? 1 : 0, y = b.y + Math.sin(t * .9 + b.ph) * 4; line(w, '#1a1e34', b.x - 4, y - f, b.x, y + 1, 1); line(w, '#1a1e34', b.x, y + 1, b.x + 4, y - f, 1); }
  }
  // over the wrestler: the spray at the pier's end, the rain, the lightning's flash, and the dark at the edges
  drawFront(w) {
    for (const p of this.spray) { const a = clamp(1 - p.t / p.life, 0, 1); rect(w, `rgba(225,240,255,${a})`, Math.round(p.x), Math.round(p.y), 2, 2); }
    if (this.rain.length) { w.fillStyle = this.C.storm ? 'rgba(170,200,255,.5)' : 'rgba(170,200,255,.4)'; for (const d of this.rain) w.fillRect(Math.round(d.x), Math.round(d.y), 1, this.C.storm ? 6 : 4); }
    if (this.flash > 0) { w.globalAlpha = this.flash * .28; rect(w, '#e6eeff', 0, 0, VIEW_W, VIEW_H); w.globalAlpha = 1; }
    if (!this.vig) { const [v, g] = canvas(VIEW_W, VIEW_H), gr = g.createRadialGradient(VIEW_W * .55, VIEW_H * .52, 120, VIEW_W * .55, VIEW_H * .52, 420); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(2,3,10,.62)'); g.fillStyle = gr; g.fillRect(0, 0, VIEW_W, VIEW_H); this.vig = v; }
    w.drawImage(this.vig, 0, 0);
  }
}

// ---- the logo: moonlight white down to the harbour's pink, a dark rim, and a glint that runs across it now and then
export function bakeLogo() {
  const T = '밤항구 슬램', sc = 4, tw = textWidth(T, 14, sc, true), W = tw + 20, H = 14 * sc + 22;
  const [c, g] = canvas(W, H), [m, mg] = canvas(W, H);
  drawText(mg, T, 10, 8, { scale: sc, color: '#ffffff', bold: true });
  mg.globalCompositeOperation = 'source-in';
  const gr = mg.createLinearGradient(0, 8, 0, 8 + 14 * sc); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.42, '#ffe6f2'); gr.addColorStop(.7, '#ff7ab8'); gr.addColorStop(1, '#b8306e');
  mg.fillStyle = gr; mg.fillRect(0, 0, W, H); mg.globalCompositeOperation = 'source-over';
  for (const [dx, dy] of [[4, 5], [3, 4], [-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1], [2, 2]]) drawText(g, T, 10 + dx, 8 + dy, { scale: sc, color: dx >= 3 ? '#1a0a24' : '#05060f', bold: true });
  g.drawImage(m, 0, 0);
  const [s, sg] = canvas(W, H);
  return { c, m, s, sg, W, H };
}
// the logo with its glint at k (0..1 across, outside that none)
export function drawLogo(u, L, x, y, k) {
  u.drawImage(L.c, x, y);
  if (k <= 0 || k >= 1) return;
  const g = L.sg, cx = -40 + k * (L.W + 80);
  g.clearRect(0, 0, L.W, L.H); g.globalCompositeOperation = 'source-over'; g.drawImage(L.m, 0, 0);
  g.globalCompositeOperation = 'source-in';
  const gr = g.createLinearGradient(cx - 22, 0, cx + 22, L.H); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, L.W, L.H); g.globalCompositeOperation = 'source-over';
  u.save(); u.globalCompositeOperation = 'lighter'; u.globalAlpha = .75; u.drawImage(L.s, x, y); u.restore();
}
