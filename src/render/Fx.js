// Particles and cartoon effects in world space: sparks, dust, shock rings, sweat, comic words, confetti.
import { RNG, clamp, makeCanvas, ctxOf, TAU } from '../core/util.js';
import { drawText, textWidth } from './pixelfont.js';
import { mixHex } from './palette.js';
import { rect, ellipse, line, glow } from './painter.js';

// a column of fire (염경일격's; since 2026-12-06 고동's 불굴 and 분출 columns too): H tall, w0 px either side at the foot,
// narrowing and swaying as it climbs, red tongues at the top, orange, gold, a white-hot core low down; down 0..1 burning down
export function flameColumn(g, x, y, H, w0 = 15, time = 0, ph = 0, down = 0) {
  if (!(H > 0)) return;
  const s = w0 / 15;
  glow(g, x, y - H * .4, (26 + H * .25) * Math.max(1, s * .7), '#ff6a1a', .5 * (1 - down));
  for (let yy = 0; yy < H; yy += 3) {
    const kk = yy / Math.max(1, H), w = Math.max(2, Math.round(w0 * (1 - kk * .6) * (1 - down * .5) + Math.sin(time * 24 + ph + yy * .2 / s) * 2.4 * s)), sway = Math.round(Math.sin(time * 9 + ph + kk * 4) * kk * 5 * s);
    rect(g, kk > .78 ? '#c8321e' : '#ff6a1a', x - w + sway, y - yy - 3, w * 2, 3);
    if (kk < .78) rect(g, kk > .5 ? '#ff9a3c' : '#ffd65a', x - Math.round(w * .55) + sway, y - yy - 3, Math.round(w * 1.1), 3);
    if (kk < .45) rect(g, '#fff4c8', x - Math.round(w * .22) + sway, y - yy - 3, Math.max(1, Math.round(w * .44)), 3);
  }
  rect(g, '#ffd65a', x - Math.round(w0 + 1), y - 2, Math.round(w0 * 2 + 2), 3);
}
export class Fx {
  constructor() { this.glows = []; this.p = []; this.words = []; this.rings = []; this.rng = new RNG(77); this.screenLines = 0; this.lineCol = '#ffffff'; this.time = 0; this.ink = 0; this.dark = 0; this.wordCache = new Map(); }
  clear() { this.p.length = 0; this.words.length = 0; this.rings.length = 0; this.screenLines = 0; this.ink = 0; this.dark = 0; }
  spark(x, y, power = 1, col = '#fff3b0', dir = 0) { if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const r = this.rng, n = 5 + power * 5;
    for (let i = 0; i < n; i++) { const a = (dir ? (dir > 0 ? 0 : Math.PI) : 0) + (r.next() - .5) * (dir ? 2.4 : TAU), s = 90 + r.next() * 200 * power; this.p.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, life: .16 + r.next() * .14, col: r.next() < .3 ? '#ffffff' : col, g: 300 }); }
    this.p.push({ k: 'flash', x, y, t: 0, life: .07 + power * .02, r: 4 + power * 3.5, col });
    this.p.push({ k: 'star', x, y, t: 0, life: .14 + power * .03, r: 10 + power * 7, col, rot: r.next() * TAU });
  }
  dust(x, y, power = 1, col = '#c9d2e6') { if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const r = this.rng, n = 3 + power * 4;
    for (let i = 0; i < n; i++) { const s = (40 + r.next() * 90) * power * (r.next() < .5 ? -1 : 1); this.p.push({ k: 'dust', x: x + (r.next() - .5) * 16, y: y - 2, vx: s, vy: -10 - r.next() * 40 * power, t: 0, life: .35 + r.next() * .35, r: 3 + r.next() * 4 * power, col, g: 30 }); }
  }
  ring(x, y, r, col = '#ffffff', life = .4) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; this.rings.push({ x, y, r, col, t: 0, life }); }
  sweat(x, y, n = 4) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const r = this.rng; for (let i = 0; i < n; i++) this.p.push({ k: 'drop', x, y, vx: (r.next() - .5) * 160, vy: -80 - r.next() * 120, t: 0, life: .5, col: '#bfefff', g: 600 }); }
  confetti(x, y, n = 60) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const r = this.rng, C = ['#ff5fa2', '#49d6ff', '#ffd65a', '#6be38a', '#ffffff', '#c86bff']; for (let i = 0; i < n; i++) this.p.push({ k: 'conf', x: x + (r.next() - .5) * 300, y: y - r.next() * 80, vx: (r.next() - .5) * 60, vy: 20 + r.next() * 60, t: 0, life: 2.5 + r.next(), col: r.pick(C), g: 40, ph: r.next() * 6 }); }
  // push: a drift to one side (px/s), the puffs then spread less (심해 낙하 keeps the middle clear)
  smoke(x, y, col = '#2a1a3c', n = 14, push = 0) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const r = this.rng; for (let i = 0; i < n; i++) this.p.push({ k: 'dust', x: x + (r.next() - .5) * 30, y: y - r.next() * 40, vx: push + (r.next() - .5) * (push ? 50 : 120), vy: -20 - r.next() * 40, t: 0, life: .8 + r.next() * .6, r: 6 + r.next() * 8, col, g: -10 }); }
  weld(x, y) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const r = this.rng; for (let i = 0; i < 16; i++) { const a = r.next() * TAU, s = 120 + r.next() * 260; this.p.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, t: 0, life: .3 + r.next() * .3, col: r.pick(['#39e6c0', '#ffffff', '#ffe27a']), g: 500 }); } }
  splash(x, y) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const r = this.rng; for (let i = 0; i < 18; i++) this.p.push({ k: 'drop', x: x + (r.next() - .5) * 20, y, vx: (r.next() - .5) * 220, vy: -120 - r.next() * 200, t: 0, life: .7, col: r.next() < .5 ? '#9fe0ff' : '#ffffff', g: 700 }); }
  // a cloak or a coat flung off (고동, 심연): it sails up and back, turns over, drops to the mat and lies there a while
  cloth(x, y, vx, vy, w, h, col, col2, floorY, life = 7) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; this.p.push({ k: 'cloth', x, y, vx, vy, g: 520, t: 0, life, w, h, col, col2: col2 || col, rot: 0, vr: Math.sign(vx || 1) * (3.5 + this.rng.next() * 2), floorY, ph: this.rng.next() * 6 }); }
  // a tongue of fire: it rises, flickers from white-yellow to orange to a dark red and is gone (고동's fists, the 염경일격 ring)
  // lifeK: shorter tongues (a burning fist should not hide the face above it)
  flame(x, y, size = 1, vx = 0, vy = -60, lifeK = 1) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const r = this.rng; this.p.push({ k: 'flame', x: x + (r.next() - .5) * 4 * size, y: y + (r.next() - .5) * 4 * size, vx: vx + (r.next() - .5) * 30 * size, vy: vy - r.next() * 50 * size, g: -40, t: 0, life: (.28 + r.next() * .3 * size) * lifeK, r: (1.6 + r.next() * 2.4) * size, ph: r.next() * 6 }); }
  // a soft light this frame only (the fists burning)
  flameGlow(x, y, r, col = '#ff8a2b', a = .35) { if (Number.isFinite(x + y + r)) this.glows.push({ x, y, r, col, a }); }
  // a column of fire out of the mat: it shoots up, sways, burns down
  pillar(x, y, h = 130, life = .9) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; this.p.push({ k: 'pillar', x, y, t: 0, life, h, ph: this.rng.next() * 6 }); }
  // a piece of a broken mask: it flies, turns, drops to the mat and lies there a moment
  shard(x, y, vx, vy, col, size, floorY) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; this.p.push({ k: 'shard', x, y, vx, vy, g: 900, t: 0, life: 3.2, col, s: size, rot: this.rng.next() * 6, vr: (this.rng.next() - .5) * 18, floorY }); }
  // deep-sea bubbles (심해 낙하's hole): they wobble up and pop
  bubble(x, y, size = 1) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const r = this.rng; this.p.push({ k: 'bubble', x: x + (r.next() - .5) * 6, y, vx: 0, vy: -26 - r.next() * 44, g: -12, t: 0, life: .6 + r.next() * .9, r: Math.max(1, Math.round((1 + r.next() * 1.6) * size)), ph: r.next() * 6 }); }
  // a broken board: a long splinter tumbling, then lying where it lands
  plank(x, y, vx, vy, len, col, floorY) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; this.p.push({ k: 'shard', plank: Math.round(len), x, y, vx, vy, g: 900, t: 0, life: 2.8, col, s: len, rot: this.rng.next() * 6, vr: (this.rng.next() - .5) * 22, floorY }); }
  trailDot(x, y, col) { this.p.push({ k: 'dot', x, y, vx: 0, vy: 0, t: 0, life: .3, col, g: 0 }); }
  // Comic onomatopoeia with a pop.
  word(text, x, y, col = '#ffffff', size = 2, rot = 0) { if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    for (const w of this.words) if (Math.abs(w.x - x) < 56 && Math.abs(w.y - y) < 34 && w.size <= size) w.t = Math.max(w.t, w.life - .12);   // a new word on the same spot ('퍽!' then '쾅!'): the old one makes way
    this.words.push({ text, x, y, col, size, t: 0, life: .7 + size * .1, rot: rot || (this.rng.next() - .5) * .5, vy: -26 }); }
  update(dt) {
    this.time += dt;
    for (const q of this.p) { q.t += dt; if (q.k === 'shard' && !q.landed) q.rot += q.vr * dt; if (q.vx != null) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g || 0) * dt; if (q.k === 'dust') { q.vx *= 1 - dt * 3; } if (q.k === 'conf') { q.x += Math.sin(this.time * 3 + q.ph) * 20 * dt; } if (q.k === 'shard' && q.floorY != null && q.y >= q.floorY && !q.landed) { q.landed = true; q.y = q.floorY; q.vx *= .3; q.vy = 0; q.g = 0; q.vr = 0; } if (q.k === 'shard' && q.landed) { q.vx *= 1 - dt * 6; } if (q.k === 'cloth') { q.vx *= 1 - dt * 1.2; if (q.vy > 0) q.vy = Math.min(q.vy, 260); if (q.landed) { q.vx = q.vy = 0; q.g = 0; q.y = q.floorY; } else { q.rot += q.vr * dt; if (q.floorY != null && q.y >= q.floorY && q.vy > 0) { q.landed = true; q.rot = 0; } } } } }
    this.p = this.p.filter(q => q.t < q.life);
    for (const w of this.words) { w.t += dt; w.y += w.vy * dt; w.vy *= 1 - dt * 3; }
    this.words = this.words.filter(w => w.t < w.life);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter(r => r.t < r.life);
    this.screenLines = Math.max(0, this.screenLines - dt);
    this.ink = Math.max(0, this.ink - dt * .5);
  }
  draw(g, camX) {
    for (const G of this.glows) glow(g, Math.round(G.x - camX), Math.round(G.y), G.r, G.col, G.a);
    this.glows.length = 0;
    for (const r of this.rings) { const k = r.t / r.life, R = r.r * (.3 + k * .9); g.globalAlpha = 1 - k; g.strokeStyle = r.col; g.lineWidth = 2; g.beginPath(); g.ellipse(Math.round(r.x - camX), Math.round(r.y), R, R * .22, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    for (const q of this.p) {
      const k = q.t / q.life, x = Math.round(q.x - camX), y = Math.round(q.y);
      switch (q.k) {
        case 'spark': { const L = 3 + (1 - k) * 5; line(g, q.col, x, y, Math.round(x - q.vx * .02 * L / 5), Math.round(y - q.vy * .02 * L / 5)); break; }
        case 'flash': g.globalAlpha = 1 - k; ellipse(g, '#ffffff', x, y, Math.round(q.r * (1 - k * .5)), Math.round(q.r * (1 - k * .5))); g.globalAlpha = 1; glow(g, x, y, q.r * 2.2, q.col, .35 * (1 - k)); break;
        case 'star': { const R = q.r * (.6 + k * .6); g.globalAlpha = 1 - k; for (let i = 0; i < 8; i++) { const a = q.rot + i * TAU / 8, l = i % 2 ? R * .55 : R; line(g, i % 2 ? q.col : '#ffffff', x, y, Math.round(x + Math.cos(a) * l), Math.round(y + Math.sin(a) * l)); } g.globalAlpha = 1; break; }
        case 'dust': g.globalAlpha = (1 - k) * .5; ellipse(g, q.col, x, y, Math.round(q.r * (1 + k)), Math.round(q.r * (1 + k) * .7)); g.globalAlpha = 1; break;
        case 'drop': rect(g, q.col, x, y, 1, 2); break;
        case 'conf': rect(g, q.col, x, y, 2, Math.sin(this.time * 9 + q.ph) > 0 ? 2 : 1); break;
        case 'cloth': {   // a sheet: billowing in the air, flat and folded on the floor
          const fade = Math.min(1, (q.life - q.t) / 1.2);
          g.save(); g.globalAlpha = fade; g.translate(x, y);
          if (q.landed) { g.fillStyle = q.col; g.fillRect(Math.round(-q.w * .6), -3, Math.round(q.w * 1.2), 3); g.fillStyle = q.col2; g.fillRect(Math.round(-q.w * .4), -4, Math.round(q.w * .5), 1); g.fillRect(Math.round(q.w * .1), -2, Math.round(q.w * .4), 1); }
          else {
            g.rotate(q.rot); const W = q.w, H = q.h, b = Math.sin(this.time * 14 + q.ph) * 4;
            g.fillStyle = q.col; g.beginPath(); g.moveTo(-W / 2, -H / 2); g.quadraticCurveTo(0, -H / 2 - b, W / 2, -H / 2); g.lineTo(W / 2 + b * .5, H / 2); g.quadraticCurveTo(0, H / 2 + b * 1.5, -W / 2 - b * .5, H / 2); g.closePath(); g.fill();
            g.fillStyle = q.col2; for (let i = -1; i <= 1; i++) g.fillRect(Math.round(i * W / 4), Math.round(-H / 2 + 2), 1, Math.round(H - 4));
          }
          g.restore(); break;
        }
        case 'flame': {
          const c = k < .18 ? '#fff4c8' : k < .4 ? '#ffd65a' : k < .66 ? '#ff8a2b' : '#c8321e', s = Math.max(1, Math.round(q.r * (1 - k * .55)));
          g.globalAlpha = k < .66 ? 1 : (1 - k) * 2.6; rect(g, c, x - (s >> 1) + Math.round(Math.sin(this.time * 30 + q.ph) * .8), y - s, s, Math.max(1, Math.round(s * 1.5))); g.globalAlpha = 1; break;
        }
        case 'pillar': {   // it shoots up in a tenth, burns, sinks
          const up = Math.min(1, q.t / .1), down = Math.max(0, (q.t - q.life * .55) / (q.life * .45));
          flameColumn(g, x, y, Math.round(q.h * up * (1 - down * .85)), 15, this.time, q.ph, down); break;
        }
        case 'shard': {
          g.save(); g.globalAlpha = Math.min(1, (q.life - q.t) / .6); g.translate(x, y); g.rotate(q.rot);
          if (q.plank) { const L2 = q.plank; g.fillStyle = q.col; g.fillRect(-L2 / 2, -1, L2, 3); g.fillStyle = '#2e1e12'; g.fillRect(-L2 / 2, 1, L2, 1); g.fillStyle = '#9a7a50'; g.fillRect(L2 / 2 - 2, -2, 2, 1); g.fillRect(-L2 / 2, -2, 1, 1); g.restore(); break; }
          g.fillStyle = q.col; g.beginPath(); g.moveTo(-q.s, -q.s * .6); g.lineTo(q.s * .9, -q.s * .3); g.lineTo(q.s * .2, q.s * .8); g.closePath(); g.fill();
          g.fillStyle = '#05060c'; g.fillRect(-q.s * .3, -q.s * .1, 1, 1); g.restore(); break;
        }
        case 'bubble': {
          const bx = x + Math.round(Math.sin(this.time * 7 + q.ph) * 2), R = q.r;
          g.globalAlpha = .85 * (1 - k * .4);
          if (k > .9) { rect(g, '#cfefff', bx - R - 1, y, 1, 1); rect(g, '#cfefff', bx + R + 1, y, 1, 1); rect(g, '#cfefff', bx, y - R - 1, 1, 1); }
          else { g.strokeStyle = '#9fd6ff'; g.lineWidth = 1; g.beginPath(); g.arc(bx + .5, y + .5, R, 0, TAU); g.stroke(); rect(g, '#ffffff', bx - Math.ceil(R / 2), y - Math.ceil(R / 2), 1, 1); }
          g.globalAlpha = 1; break;
        }
        case 'dot': g.globalAlpha = 1 - k; rect(g, q.col, x - 1, y - 1, 3, 3); g.globalAlpha = 1; break;
      }
    }
    for (const w of this.words) this.drawWord(g, w, camX);
  }
  wordCanvas(text, col, size) {
    const key = text + col + size;
    let c = this.wordCache.get(key);
    if (c) return c;
    const w = textWidth(text, 14, size, true) + 8, h = 14 * size + 10;
    c = makeCanvas(w, h); const g = ctxOf(c);
    drawText(g, text, 4, 6, { scale: size, color: '#0a0614', bold: true });
    drawText(g, text, 2, 3, { scale: size, color: col, bold: true, outline: mixHex(col, '#2a0a20', .75) });
    drawText(g, text, 2, 2, { scale: size, color: mixHex(col, '#ffffff', .5), bold: true, alpha: .35 });
    this.wordCache.set(key, c);
    if (this.wordCache.size > 80) this.wordCache.delete(this.wordCache.keys().next().value);
    return c;
  }
  drawWord(g, w, camX) {
    const c = this.wordCanvas(w.text, w.col, w.size), k = w.t / w.life;
    const pop = k < .12 ? .5 + k / .12 * .75 : k < .2 ? 1.25 - (k - .12) / .08 * .25 : 1;
    g.save();
    g.globalAlpha = k > .75 ? (1 - k) / .25 : 1;
    g.translate(Math.round(w.x - camX), Math.round(w.y));
    g.rotate(w.rot);
    g.scale(pop, pop);
    g.drawImage(c, -c.width / 2, -c.height / 2);
    g.restore();
  }
  // Screen-space speed lines for finishers.
  drawLines(g, W, H, col) {
    if (this.screenLines <= 0) return;
    const r = this.rng, a = clamp(this.screenLines * 2, 0, 1);
    g.globalAlpha = a * .6;
    for (let i = 0; i < 26; i++) { const ang = r.next() * TAU, r0 = 120 + r.next() * 120, r1 = r0 + 40 + r.next() * 120; line(g, col || this.lineCol, W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0 * .6, W / 2 + Math.cos(ang) * r1, H / 2 + Math.sin(ang) * r1 * .6); }
    g.globalAlpha = 1;
  }
}
