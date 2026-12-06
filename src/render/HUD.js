// Match HUD: portraits, HP / STUN / finisher gauges, timer, rule, downs, grab marks, grapple menu, prompts, banners.
import { clamp, clamp01, fmtTime, sgn } from '../core/util.js';
import { propKind } from '../combat/Props.js';
import { UI, mixHex, shade } from './palette.js';
import { drawText, textWidth } from './pixelfont.js';
import { drawPortrait } from './head.js';
import { rect, ellipse } from './painter.js';
import { panel, gauge, icon, keycap, prompt, banner } from './ui.js';
import { BALANCE as B } from '../data/balance.js';
import { MOVES } from '../data/moves.js';
import { SYNERGY } from '../data/synergy.js';
import { MODES } from '../combat/MatchManager.js';
import { chainAllow } from '../combat/WrestlingMoveSystem.js';
import { topPick } from '../combat/CharacterController.js';
import { ATTACKS } from '../data/balance.js';
import { J } from '../anim/skeleton.js';
import { SPECIALS, COUNTERS } from '../data/combos.js';
import { SPECIAL } from '../combat/SpecialRules.js';
import { WEAPON_NAMES } from '../combat/WeaponWar.js';

const SLOT_NAMES = { n: '', f: '→', b: '←', u: '↑', d: '↓' };
// the rows a banner takes on the 640x360 UI (ui.js banner: the text 14 x scale tall, the sub under it, the band round it)
export function bannerBox(b, y = b.y) { const th = 14 * (b.scale || 3); return [y - (b.band ? 9 : 0), y + th + (b.sub ? 19 : 2) + (b.band && !b.sub ? 8 : 0)]; }
const BANNER_TOP = 54, BANNER_BOTTOM = 240;   // under the player panels (and the lines under the clock); over the finisher card (y 242..298)
// how far down the lines under the clock go (the match's name; the score, the time left in an iron man; the downs)
export function topLinesBottom(m) { const SP = m && m.special; return SP && SP.iron ? 70 : m && (m.rules && m.rules.downs || SP && SP.multi || m.mode === 'rumble') ? 57 : 44; }
export class HUD {
  constructor(input) { this.input = input; this.trail = new Map(); this.banners = []; this.t = 0; this.toastList = []; this.card = null; this.top = 44; this.toastY = 66; }
  // banners never sit on one another (2026-12-06, '불굴 각성!' over a fall or a combo name): a new one goes under the ones
  // still up where it would land, or above them if there is no room down to the finisher card's strip, under the player
  // panels; with no room either way the ones in its way fade out now. One already fading (its last fifth) where the new one
  // lands goes at once. bannerBox: the rows a banner takes (its band, its sub)
  push(text, o = {}) {
    const b = Object.assign({ text, t: 0, life: o.life || 1.2, col: o.col || '#ffd65a', scale: o.scale || 3, y: o.y || 120 }, o);
    const TOP = Math.max(BANNER_TOP, this.top + 4);
    const up = this.banners.filter(x => x.t < x.life * .8), box = (x, y) => bannerBox(x, y), hit = y => { const B0 = box(b, y); return up.find(x => { const X = box(x, x.y); return B0[0] < X[1] + 3 && X[0] < B0[1] + 3; }); };
    let y = b.y, x;
    for (let i = 0; i < 4 && (x = hit(y)); i++) y += box(x, x.y)[1] + 4 - box(b, y)[0];
    if (box(b, y)[1] > BANNER_BOTTOM) {
      y = b.y;
      for (let i = 0; i < 4 && (x = hit(y)); i++) y -= box(b, y)[1] + 4 - box(x, x.y)[0];
      if (box(b, y)[0] < TOP) { y = b.y; for (const x2 of up) { const X = box(x2, x2.y), B0 = box(b, y); if (B0[0] < X[1] + 3 && X[0] < B0[1] + 3) x2.t = Math.max(x2.t, x2.life - .1); } }
    }
    const B1 = box(b, y);
    for (const x2 of this.banners) if (x2.t >= x2.life * .8) { const X = box(x2, x2.y); if (B1[0] < X[1] + 3 && X[0] < B1[1] + 3) x2.t = x2.life; }
    b.y = y; this.banners = this.banners.filter(x2 => x2.t < x2.life); this.banners.push(b); if (this.banners.length > 4) this.banners.shift();
  }
  toast(text, col = '#eef2ff') { this.toastList.push({ text, col, t: 0 }); if (this.toastList.length > 4) this.toastList.shift(); }
  finisherCard(f, F) { this.card = { f, F, t: 0 }; }
  update(dt, m) {
    this.t += dt;
    // banners moved out of the way stay under the lines under the clock; toasts go under them and under a tag partner's panel
    this.top = topLinesBottom(m); this.toastY = Math.max(66, this.top + 5, m.fighters.some(f => f.team === 1 && f.partner) ? 88 : 0);
    for (const b of this.banners) b.t += dt;
    this.banners = this.banners.filter(b => b.t < b.life);
    for (const t of this.toastList) t.t += dt;
    this.toastList = this.toastList.filter(t => t.t < 2.6);
    if (this.card) { this.card.t += dt; if (this.card.t > 1.6) this.card = null; }
    for (const f of m.fighters) { const tr = this.trail.get(f) || { hp: f.hp, wait: 0 }; if (f.hp < tr.hp) { tr.wait -= dt; if (tr.wait <= 0) tr.hp = Math.max(f.hp, tr.hp - f.maxHp * dt * .6); } else { tr.hp = f.hp; tr.wait = .45; } if (f.hp < tr.last) tr.wait = .45; tr.last = f.hp; this.trail.set(f, tr); }
  }
  draw(g, m, camX, o = {}) {
    if (o.hide) return;
    const fighters = m.fighters.filter(f => !f.guest);
    if (m.mode === 'tag') this.tagPanels(g, m);
    else if (fighters.length === 2) { this.bigPanel(g, fighters[0], 6, false, m); this.bigPanel(g, fighters[1], 634, true, m); }
    else this.smallPanels(g, m);
    this.center(g, m);
    this.worldMarks(g, m, camX);
    this.human(g, m, camX);
    this.drawBanners(g);
    this.drawCard(g);
    this.toasts(g);
  }
  portrait(g, f, x, y, s, flip) {
    rect(g, '#05060f', x - 1, y - 1, s + 2, s + 2);
    rect(g, mixHex(f.char.color || '#49d6ff', '#0b0f22', .7), x, y, s, s);
    rect(g, mixHex(f.char.color || '#49d6ff', '#0b0f22', .5), x, y + s - 8, s, 8);
    drawPortrait(g, f.look, f.st === 'KO' ? 'ko' : f.hp < f.maxHp * .25 ? 'hurt' : f.st === 'WIN' ? 'happy' : 'neutral', x, y, s, { px: 1, flip, dy: 3 });
    rect(g, f.char.color || '#49d6ff', x, y, s, 1); rect(g, f.char.color || '#49d6ff', x, y + s - 1, s, 1);
  }
  bigPanel(g, f, X, right, m) {
    const w = 236, x = right ? X - w : X, y = 5;
    panel(g, x, y, w, 46, { accent: f.char.color, bg: '#0f1430', alpha: .94 });
    const px = right ? x + w - 37 : x + 5;
    this.portrait(g, f, px, y + 5, 32, right);
    const bx = right ? x + 8 : x + 44, bw = 182;
    const nm = f.name + (f.ctrl === 'human' ? '' : '');
    drawText(g, nm, right ? bx + bw : bx, y + 3, { size: 11, align: right ? 'r' : 'l', color: '#ffffff', outline: '#05060f' });
    // downs as pips
    for (let i = 0; i < Math.min(5, f.downs); i++) { const dx = right ? bx + 4 + i * 8 : bx + bw - 4 - i * 8; icon(g, 'star', dx - 3, y + 5, '#ffb347'); }
    const tr = this.trail.get(f);
    gauge(g, bx, y + 17, bw, 8, f.hp / f.maxHp, 'hp', { trail: tr ? tr.hp / f.maxHp : null, flip: right, icon: 'heart', blink: true, time: this.t });
    gauge(g, bx, y + 29, bw * .78 | 0, 4, Math.max(0, f.stun) / f.maxStun, 'stun', { flip: right, icon: 'stun', blink: true, blinkBelow: .3, time: this.t });
    const fw = 78, fx = right ? x + w - fw - 3 : x + 3;
    gauge(g, right ? fx : fx + 10, y + 50, fw, 5, f.fin / B.finMax, 'fin', { flip: right, icon: 'bolt', full: true, time: this.t });
    if (f.fin >= B.finMax) drawText(g, '피니셔!', right ? fx - 6 : fx + fw + 16, y + 47, { size: 11, align: right ? 'r' : 'l', color: Math.floor(this.t * 6) % 2 ? '#3fe0d0' : '#ffffff', outline: '#05060f' });
    const st = this.chip(f, m);
    if (st) drawText(g, st[0], right ? x + 4 : x + w - 4, y + 35, { size: 11, align: right ? 'l' : 'r', color: st[1], outline: '#05060f' });
    if (f.bossPhase > 1 && !f.stages) drawText(g, `${f.bossPhase}페이즈`, right ? x + 4 : x + w - 4, y + 3, { size: 11, align: right ? 'l' : 'r', color: Math.floor(this.t * 3) % 2 ? '#ff5b5b' : '#ffd65a', outline: '#05060f' });
  }
  chip(f, m) {
    if (f.st === 'KO') return ['K.O.', '#ff5b5b'];
    if (f.eliminated) return ['탈락', '#ff5b5b'];
    if (f.st === 'DOWN') return f.strongDown ? ['강한 쓰러짐', '#ff7096'] : ['쓰러짐', '#ffb347'];
    if (f.finPhase?.stage === 'wait') return ['기상 대기', '#3fe0d0'];
    if (f.st === 'STAGGER') return ['비틀', '#ffd65a'];
    if (f.st === 'GRABBED') return ['잡힘', '#ff8fc4'];
    if (f.side === 'out' && m.rules.ringOut === 'count' && f.outCount > .5) return ['링 밖 ' + Math.floor(f.outCount), '#ff8a2b'];
    if (f.side === 'in' && m.rules.ringOut === 'count' && f.outCount >= 1 && m.special && m.special.multi) return ['장외 카운트 ' + Math.floor(f.outCount), '#ffb347'];   // (falls, the iron man: it goes down slowly)
    if (f.st === 'TAGWAIT') return ['대기', UI.dim];
    return null;
  }
  smallPanels(g, m) {
    const list = m.fighters.filter(f => !f.gone && !f.guest);
    // two groups so the clock in the middle stays clear
    const n = list.length, left = Math.ceil(n / 2), right = n - left, per = Math.max(left, right);
    const w = Math.min(126, Math.floor((280 - 4 * (per - 1)) / per));
    list.forEach((f, i) => {
      const side = i < left ? 0 : 1, k = side ? i - left : i, cnt = side ? right : left;
      const x = side ? 634 - (cnt - k) * (w + 4) + 4 : 6 + k * (w + 4), y = 4, dead = f.eliminated || f.st === 'KO';
      panel(g, x, y, w, 30, { accent: f.char.color, alpha: dead ? .5 : .92, cut: 3 });
      this.portrait(g, f, x + 3, y + 3, 24, false);
      drawText(g, f.name, x + 30, y + 2, { size: 11, color: dead ? UI.faint : f.ctrl === 'human' ? '#ffd65a' : '#ffffff' });
      gauge(g, x + 30, y + 15, w - 34, 5, f.hp / f.maxHp, 'hp', {});
      gauge(g, x + 30, y + 23, (w - 34) * .8 | 0, 3, Math.max(0, f.stun) / f.maxStun, 'stun', {});
      if (dead) { drawText(g, f.st === 'KO' ? 'KO' : '탈락', x + w / 2 + 12, y + 9, { color: '#ff5b5b', bold: true, outline: '#05060f' }); }
      if (f.fin >= B.finMax && !dead) rect(g, Math.floor(this.t * 6) % 2 ? '#3fe0d0' : '#ffffff', x + w - 6, y + 3, 3, 3);
    });
  }
  tagPanels(g, m) {
    const F = m.fighters;
    for (const team of [0, 1]) {
      const legal = F.find(f => f.team === team && f.legal) || F.find(f => f.team === team), mate = legal.partner;
      this.bigPanel(g, legal, team ? 634 : 6, !!team, m);
      if (mate) {
        const x = team ? 634 - 120 : 6, y = 64;
        panel(g, x, y, 120, 20, { accent: mate.char.color, alpha: .85, cut: 2, accentBar: false });
        drawText(g, mate.name, x + 4, y + 3, { size: 11, color: UI.dim });
        gauge(g, x + 52, y + 7, 62, 5, mate.hp / mate.maxHp, 'hp', {});
        if (mate.wantTag && Math.floor(this.t * 4) % 2) drawText(g, '교대!', team ? x - 4 : x + 124, y + 3, { size: 11, align: team ? 'r' : 'l', color: '#6be38a', outline: '#05060f' });
      }
    }
  }
  center(g, m) {
    const x = 320, y = 4;
    const lim = m.rules.time, left = lim ? Math.max(0, lim - m.clock) : m.clock;
    panel(g, x - 30, y, 60, 22, { cut: 3, accentBar: false, bg: '#0b0f22' });
    drawText(g, lim || m.mode === 'rumble' || m.mode === 'royal' ? fmtTime(left) : '∞', x, y + 4, { align: 'c', color: lim && left < 30 && Math.floor(this.t * 2) % 2 ? '#ff5b5b' : '#ffffff' });
    let rule = (MODES[m.mode] || {}).name || '';
    if (m.mode === 'rumble') rule += ` · 남은 입장 ${m.queue.length}`;
    if (m.mode === 'royal' || m.mode === 'rumble') rule += ` · 링 위 ${m.alive().length}`;
    const SP = m.special;
    if (SP && SP.type) rule = SPECIAL[SP.type].name;
    if (m.cfg.title) { rule = m.cfg.title + (SP && SP.type ? ' · ' + SPECIAL[SP.type].short : ''); if (textWidth(rule, 11) > 150) rule = m.cfg.title; }   // a long title (a rival's chapter) keeps clear of the health bars
    // a dark strip behind each line under the clock: the arena's screen and signs behind them never show through the letters
    const line = (text, yy, col) => { const w = textWidth(text, 11); rect(g, 'rgba(5,6,15,.62)', x - (w >> 1) - 5, yy - 2, w + 10, 13); drawText(g, text, x, yy, { size: 11, align: 'c', color: col, outline: '#05060f' }); };
    line(rule, y + 28, '#c9d4ff');
    if (SP && SP.iron) { const h = m.human, ht = h ? h.team : 0, foe = m.fighters.find(f => f.team !== ht) || null, a = SP.score[ht] || 0, b = foe ? SP.score[foe.team] || 0 : 0; line(`${h ? h.name : 'PLAYER'}  ${a} : ${b}  ${foe ? foe.name : ''}`, y + 41, '#ffd65a'); line(SP.sudden ? 'SUDDEN DEATH — 다음 핀폴이 결승' : `${fmtTime(left)} REMAINING`, y + 54, SP.sudden || left < 60 ? '#ff8a8a' : '#c9d4ff'); }
    else if (m.rules.downs) { const h = m.human, foe = h && m.fighters.find(f => f.isFoe(h)); if (h && foe) line(`다운 ${foe.downs} : ${h.downs} · 먼저 ${m.rules.downs}번`, y + 41, '#ffd65a'); }
    else if (SP && SP.multi) { const s0 = SP.score[0] || 0, s1 = SP.score[1] || 0; line((SP.sudden ? '서든 데스 · ' : SP.iron ? '아이언맨 · 폴 ' : SP.falls === 2 ? '3판 2선승 · ' : `${SP.falls}폴 선승 · `) + `${s0} : ${s1}`, y + 41, SP.sudden ? '#ff5b5b' : '#ffd65a'); }
    if (m.mode === 'rumble' && m.queue.length && m.phase === 'fight') { const s = Math.ceil(m.nextEntry); line(`다음 입장 ${s}초`, y + 41, s <= 5 ? '#ffd65a' : UI.dim); }
  }
  worldMarks(g, m, camX) {
    const h = m.human;
    for (const f of m.fighters) {
      if (f.gone || !f.alive || f.hidden) continue;
      const hx = Math.round(f.joints.x(J.head) - camX), hy = Math.round(Math.min(f.joints.y(J.head), f.joints.y(J.pelvis) - 20) - 22);
      if (f.st === 'DOWN' && f.strongDown) gauge(g, hx - 22, f.y - 17, 44, 4, 1 - (f.downClock || 0) / Math.max(.01, f.downTime), 'fin', { col: '#ff7096', colD: '#55293c' });
      // grab mark over helpless foes
      if (h && h.isFoe(f) && f.grabbable && f.side === h.side) {
        const near = Math.abs(f.x - h.x) < B.grabRange + 6, bob = Math.round(Math.sin(this.t * 8) * 2);
        const y = f.st === 'DOWN' ? f.y - 34 : hy;
        g.globalAlpha = near ? 1 : .55;
        rect(g, '#05060f', hx - 9, y - 1 + bob, 18, 14); rect(g, near ? '#ffd65a' : '#9aa6d6', hx - 8, y + bob, 16, 12);
        drawText(g, this.input.label('grab'), hx, y + 1 + bob, { size: 11, align: 'c', color: '#141a36' });
        rect(g, near ? '#ffd65a' : '#9aa6d6', hx - 1, y + 12 + bob, 3, 3);
        g.globalAlpha = 1;
      }
      // player marker
      if (f.ctrl === 'human' && m.fighters.length > 1) { const y = hy - 8 + Math.round(Math.sin(this.t * 5)); rect(g, '#05060f', hx - 4, y - 1, 9, 6); rect(g, '#ffd65a', hx - 3, y, 7, 2); rect(g, '#ffd65a', hx - 2, y + 2, 5, 1); rect(g, '#ffd65a', hx - 1, y + 3, 3, 1); }
      if (f.ropeRecovery && f.ctrl !== 'human') {
        drawText(g, '매달림!', hx, hy - 7, { size: 11, align: 'c', color: '#ff8a2b', outline: '#05060f' });
        gauge(g, hx - 19, hy + 5, 38, 3, f.stun / f.maxStun, 'fin', { col: '#ffd65a', colD: '#3a2010' });
      }
      if (f.st === 'LADDER' && f.climb && f.climb.yank && f.ctrl === 'human' && !f.climb.yank.tried) {   // the leg held: L over the climber, white while the kick can land
        const Y = f.climb.yank, k = this.input.label('dodge'), kw = Math.max(11, textWidth(k, 11) + 6), y = hy - 34, live = Y.t >= B.legPullRevFrom && Y.t <= B.legPullRevTo;
        if (live) rect(g, '#ffffff', hx - kw / 2 - 3, y - 3, kw + 6, 19);
        keycap(g, k, hx - kw / 2, y, { bg: live ? '#9fd6ff' : '#5a6478' });
        gauge(g, hx - 19, y + 17, 38, 3, 1 - Y.t / B.legPullAt, 'fin', { col: '#ff8a2b', colD: '#3a2010' });
      }
      if (f.ropeRecovery && f.ctrl === 'human') {   // the key to press now, over the hanging body as well (it changes every 0.9 s), and how far up
        const R = f.ropeRecovery, y = hy - 34;
        if (R.paidAt !== null) drawText(g, '긴급 복귀!', hx, y + 2, { size: 11, align: 'c', color: '#3fe0d0', outline: '#05060f' });
        else if (R.progress < B.hangMashTarget) {
          const k = this.input.label(R.key), kw = Math.max(11, textWidth(k, 11) + 6), pop = f.t - R.keyAt < .15 ? 2 : 0;
          if (pop) rect(g, '#ffffff', hx - kw / 2 - 3, y - 3, kw + 6, 19);
          keycap(g, k, hx - kw / 2, y, { bg: '#ffd65a' });
          gauge(g, hx - 19, y + 17, 38, 3, R.progress / B.hangMashTarget, 'fin', { col: '#6be38a', colD: '#1a3020' });
        }
      }
      if (f.st === 'ROPE_HUNG' && f.ropeHung) { const h = f.ropeHung; drawText(g, '로프에 걸림!', hx, hy - 10, { size: 11, align: 'c', color: '#ff8a2b', outline: '#05060f' }); gauge(g, hx - 18, hy + 4, 36, 3, h.pause ? 1 : 1 - h.t / B.ropeHangTime, 'fin', { col: '#ff8a2b', colD: '#3a2010' }); }
      if (m.props.threat(f) && Math.floor(this.t * 8) % 2) drawText(g, '!', hx, hy - 30, { scale: 2, align: 'c', color: '#ff5b5b', bold: true, outline: '#05060f' });
      if (f.side === 'out' && m.rules.ringOut === 'count' && f.outCount >= 1 && m.phase === 'fight' && f.ground && !f.rag) drawText(g, String(Math.floor(f.outCount)), hx, hy - 16, { scale: 2, align: 'c', color: f.outCount > 7 ? '#ff5b5b' : '#ffd65a', bold: true, outline: '#05060f' });
    }
    // pin count
    if (m.pin) { const p = m.pin, x = Math.round(p.v.x - camX); drawText(g, p.count ? String(p.count) : '…', x, p.v.y - 92, { scale: 3, align: 'c', color: p.count >= 2 ? '#ff5b5b' : '#ffffff', bold: true, outline: '#05060f' }); }
  }
  human(g, m, camX) {
    const f = m.human;
    if (!f || m.phase !== 'fight') return;
    const L = f.link, inp = this.input;
    // grapple choice
    if (L && L.kind === 'hold' && L.a === f && L.pos === 'carry') { this.carryMenu(g, m, f, L, camX); return; }
    if (L && L.kind === 'hold' && L.a === f) { this.grappleMenu(g, m, f, L, camX); return; }
    if (L && L.kind === 'move' && L.a === f && L.v) {
      const direction = L.move.route || L.move.drag;
      if (direction && L.t >= direction.start && L.t < direction.end) {
        const dir = (L.routeDir || 0) * f.face, keys = [inp.label('left'), inp.label('right')];
        prompt(g, dir ? [keys[dir < 0 ? 0 : 1]] : keys, direction.prompt, 320, 301, { align: 'c', bg: 1 });
        return;
      }
    }
    if (L && L.v === f) {
      const x = Math.round(f.x - camX), y = f.y - 118;
      if (L.kind === 'hold') {
        const k = Math.floor(this.t * 10) % 3;
        void k; this.mashKey(g, f, x, y, '연타해서 벗어나기!');
        gauge(g, x - 30, y + 14, 60, 4, f.escape / B.grabEscape, 'stun', { col: '#6be38a', colD: '#1f6a3a' });
        if (!f.strongDown && f.burstCd <= 0 && f.fin >= B.burstCost) prompt(g, [inp.label('down') + '+' + inp.label('dodge')], '긴급 탈출', x, y + 22, { align: 'c' });
      } else if (L.kind === 'move' && L.subOn) {
        const k = Math.floor(this.t * 10) % 3, yy = Math.round(f.y - 70);
        void k; this.mashKey(g, f, x, yy, '연타해서 버티기!');
        gauge(g, x - 30, yy + 14, 60, 4, (L.esc || 0) / 100, 'stun', { col: '#6be38a', colD: '#1f6a3a' });
      } else if (L.kind === 'move' && L.rev && L.rev.open && !L.rev.tried) {
        const mv = L.move, roll = !!mv.roll, cost = mv.revMove ? mv.revCost || 0 : 0, can = !cost || f.fin >= cost;
        const yy = roll ? Math.round(f.y - 60) : y;
        rect(g, '#05060f', x - 13, yy - 3, 26, 22); rect(g, can ? '#ff5fa2' : '#5f6ca6', x - 12, yy - 2, 24, 20); drawText(g, inp.label('dodge') + '!', x, yy + 1, { scale: 1, align: 'c', color: '#ffffff', bold: true });
        if (roll) drawText(g, '굴러서 피하기', x, yy + 22, { size: 11, align: 'c', color: '#ffd65a', outline: '#05060f' });
        else if (cost) drawText(g, can ? `반격 (에너지 ${cost})` : `반격: 에너지 ${cost} 필요`, x, yy + 22, { size: 11, align: 'c', color: can ? '#ffd65a' : '#ff8a8a', outline: '#05060f' });
      }
      return;
    }
    // hung on the rope with a 로프 드롭킥 coming: L! in the last moment before it lands (the 619's own window is the move cue above)
    if (f.st === 'ROPE_HUNG' && f.ropeHung) {
      const inc = m.aux.incoming(f);
      if (inc && inc.eta <= B.ropeHangBrace && !(f.ropeHung.braceCd > 0)) {
        const x = Math.round(f.x - camX), yy = f.y - 118;
        rect(g, '#05060f', x - 13, yy - 3, 26, 22); rect(g, '#ff5fa2', x - 12, yy - 2, 24, 20); drawText(g, inp.label('dodge') + '!', x, yy + 1, { scale: 1, align: 'c', color: '#ffffff', bold: true });
        drawText(g, '반격', x + 17, yy + 3, { size: 11, color: '#ffd65a', outline: '#05060f' });   // beside the key: under it sits 로프에 걸림!
      }
    }
    if (m.pin && m.pin.v === f) { const x = Math.round(f.x - camX); this.mashKey(g, f, x, f.y - 84, '연타! 어깨를 들어라!'); gauge(g, x - 34, f.y - 56, 68, 5, m.pin.kick / m.pin.need, 'stun', { col: '#6be38a' }); return; }
    if (m.pin && m.pin.a === f) { prompt(g, [inp.label('dodge')], '핀 풀기', 320, 336, { align: 'c', bg: 1 }); return; }
    // contextual prompts
    const P = [];
    const ar = m.arena;
    const returning = !L && m.grapple.whipTarget(f, 180);
    if (returning) {
      const opts = m.grapple.catchOptions(f, returning);
      if (opts.length) {
        const front = returning.x > f.x ? 'right' : 'left', back = front === 'right' ? 'left' : 'right';
        const mods = { f: front, b: back, u: 'up', d: 'down', q: 'mq', e: 'me', r: 'mr', fk: 'mf' };
        const y = 272 - Math.ceil(opts.length / 2) * 14;
        panel(g, 120, y - 4, 400, 10 + Math.ceil(opts.length / 2) * 14, { alpha: .88 });
        opts.forEach(({ id, slot }, i) => {
          const key = (mods[slot] ? inp.label(mods[slot]) + '+' : '') + inp.label('grab');
          drawText(g, `${key}  ${SYNERGY[id].name}`, 132 + i % 2 * 194, y + Math.floor(i / 2) * 14, { size: 11, color: '#ffd65a' });
        });
      } else P.push([[inp.label('grab')], f.catchHold > 0 ? '받아치기 대기!' : `받아치기: ${(MOVES[f.moves.catch || 'backBody'] || {}).name || '받아치기'}`]);
    }
    if (f.follow && !f.follow.want) {
      const F = f.follow;
      for (const o of F.opts) P.push([[(o.air ? inp.label('up') + '+' : '') + inp.label(o.key)], (o.name || (o.spring ? '스프링보드 문설트' : o.pin ? '연계 핀' : MOVES[o.id]?.name || '연계')) + (o.cost ? ` (에너지 ${o.cost})` : '')]);
      const fx = Math.round(f.x - camX), fy = Math.round(f.y - 104);
      gauge(g, fx - 20, fy, 40, 3, 1 - F.t / F.life, 'fin', { col: '#ffd65a', colD: '#3a2a10' });
      drawText(g, '연계!', fx, fy - 13, { size: 11, align: 'c', color: '#ffd65a', outline: '#05060f' });
    }
    const sv = !f.link && f.side === 'in' ? m.combo.seatedFoe(f) : null;
    if (sv) P.push([[inp.label('grab')], '턴버클 백드롭'], [[inp.label('fin')], f.fin >= SPECIALS.superGerman ? `슈퍼 저먼 (에너지 ${SPECIALS.superGerman})` : `슈퍼 저먼: 에너지 ${SPECIALS.superGerman} 필요`], [[inp.label('atk')], '밀어 떨어뜨리기']);
    if (f.st === 'SEATED') P.push([[inp.label('atk')], '연타해서 내려오기']);
    if (f.st === 'ROPE_HUNG') P.push([[inp.label('dodge')], '기술이 닿기 직전: 반격']);
    else if (!f.link && f.side === 'in' && f.nearestFoe(600, o => o.st === 'ROPE_HUNG' && o.side === f.side)) P.push([[inp.label('atk')], '달려들며: 로프 드롭킥']);
    const SP = m.special;
    if (SP && SP.war) this.warPrompts(g, m, f, P, camX, inp);   // the weapon war: stores, tables, rolling somebody back in
    if (SP && SP.wave) this.wavePrompts(m, f, P, inp);   // the wave match: in the water, on the crates
    if (SP && SP.deck) this.deckPrompts(m, f, P, inp);   // the collapsing deck: the ladders
    if (SP && SP.ladder) {
      const L = SP.ladder, c = f.climb, P0 = SP.prize;
      for (const o of m.fighters) {   // the other one's dial too: you can see when they are about to hit
        if (o === f) continue;
        const M = o.st === 'LADDER' && o.climb && o.climb.p >= 1 ? o.climb.meter : o.st === 'CASE_HANG' && o.hang ? o.hang.meter : null;
        if (M) this.caseMeter(g, o, M, P0, camX);
      }
      if (f.st === 'LADDER' && c && c.yank) P.push([[inp.label('dodge')], c.yank.tried ? '다리를 잡혔다!' : '다리를 잡혔다! 지금 걷어차기!']);
      else if (f.st === 'LADDER' && c) {
        if (c.p >= 1 && !P0) P.push([[inp.label('atk')], '다이빙 (쓰러진 상대에게)'], [[inp.label('down')], '내려가기']);
        else if (c.p >= 1) P.push([[inp.label('grab')], `타이밍! ${P0.name || '가방'} ${P0.hits}/${P0.need}`], [[inp.label('left') + '/' + inp.label('right')], '내려갈 쪽'], [[inp.label('atk')], '공격·다이빙']);
        else P.push([[inp.label('up')], '오르기'], [[inp.label('atk')], '주먹·발차기'], [[inp.label('grab')], f.fin >= B.legPullCost ? `위 상대 다리 잡기 (에너지 ${B.legPullCost})` : `다리 잡기: 에너지 ${B.legPullCost} 필요`]);
        if (c.meter) this.caseMeter(g, f, c.meter, P0, camX);
      } else if (f.st === 'CASE_HANG' && f.hang) { P.push([[inp.label('grab')], `매달린 채 타이밍! ${P0.hits}/${P0.need}`]); if (f.hang.meter) this.caseMeter(g, f, f.hang.meter, P0, camX); }
      else if (f.side === 'in' && !f.link && Math.abs(f.x - L.x) < 74) {
        const foeOn = m.fighters.find(o => f.isFoe(o) && o.st === 'LADDER');
        if (L.state === 'folded') P.push([[inp.label('grab')], '사다리 펼치기']);
        else if (L.state === 'open') {
          if (foeOn && foeOn.climb && foeOn.climb.p <= B.climbPullMax && Math.abs((SP.ladder ? SP.ladder.x : foeOn.x) - f.x) < (SP.ladder ? B.ladderSideReach : 46)) P.push([[inp.label('grab')], f.fin >= B.legPullCost ? `다리 잡아 끌어내리기! (에너지 ${B.legPullCost})` : `끌어내리기: 에너지 ${B.legPullCost} 필요`]);
          else if (L.foldCd <= 0) P.push([[inp.label('grab')], f.fin >= B.ladderFoldCost ? `${foeOn ? '사다리 접기!' : '사다리 접기'} (에너지 ${B.ladderFoldCost})` : `사다리 접기: 에너지 ${B.ladderFoldCost} 필요`]);
          P.push([[inp.label('up')], '사다리 오르기']);
        }
      }
    }
    if (m.rules.cage && f.st === 'CAGE_CLIMB' && f.climb) if (f.climb.out) P.push([[inp.label('down')], '바깥으로 내려가는 중! (바닥에 닿으면 탈출)']); else P.push(f.climb.over != null ? [[inp.label('up')], '넘어가는 중!'] : [[inp.label('up')], '계속 눌러 오르기'], [[inp.label('atk')], '주먹·발차기·다이빙'], [[inp.label('grab')], '위 상대 다리 잡기']);
    if (m.rules.cage && f.side === 'in' && !f.climb && m.fighters.some(o => f.isFoe(o) && o.st === 'CAGE_CLIMB' && o.climb && o.climb.p <= B.climbPullMax && Math.abs(o.x - f.x) < 46)) P.push([[inp.label('grab')], '끌어내리기!']);
    if (f.st === 'APRON' && f.nearestFoe(300, o => o.side === 'in' && (o.st === 'DOWN' || o.st === 'GET_UP'))) P.push([[inp.label('atk')], '스프링보드 문설트']);
    const g2 = m.grapple.grabTarget(f), PR = m.props;
    const swinger = !f.prop && f.nearestFoe(64, o => o.prop && o.side === f.side && o.st === 'ATTACK' && o.atk && o.atk.def.chair && o.atk.t < o.atk.def.startup + o.atk.def.active);
    if (swinger) P.push([[inp.label('grab')], '받아쳐서 뺏기!'], [[inp.label('dodge')], '타이밍 반격']);
    else if (PR.threat(f)) P.push([[inp.label('dodge')], '피하기'], [[inp.label('down')], '막기'], [[inp.label('grab')], '받기!']);
    else if (f.prop) { const PK = propKind(f.prop); P.push([[inp.label('atk')], `${PK.shot} (남은 ${Math.max(0, f.prop.uses)}회)`]); if (!PK.set || g2) P.push([[inp.label('grab')], g2 ? `${PK.name} 놓고 잡기` : `${PK.name} 던지기`]); }   // a table or a ladder: K puts it up (the weapon war's prompt)
    if (g2 && !f.prop) P.push([[inp.label('grab')], '잡기']);
    else if (!f.prop && PR.loose(f)) P.push([[inp.label('grab')], '의자 줍기']);
    else if (!f.prop && f.nearestFoe(52, o => o.prop && o.side === f.side)) P.push([[inp.label('grab')], '의자 뺏기']);
    if (m.rules.pin && f.side === 'in' && f.nearestFoe(58, o => o.st === 'DOWN' && !o.rag)) P.push([[inp.label('down')], '핀폴']);
    if (f.fin >= B.finMax && f.alive) P.push([[inp.label('fin')], '피니셔']);
    if (f.dash && f.fsm.is('IDLE', 'MOVE') && !f.prop) P.push([[inp.label('atk')], '돌진 공격']);
    // I: the situation moves first (they are there for a moment only); S + I takes the second
    m.aux.options(f).slice(0, 2).reverse().forEach((o, i, A) => P.unshift([[(A.length > 1 && i === 0 ? inp.label('down') + '+' : '') + inp.label('aux')], o.ok ? `${o.name}${o.cost ? ` (에너지 ${o.cost})` : ''}` : `${o.name}: ${o.why}`]));
    if (f.st === 'PERCH') {
      const out = f.face === (f.climbDir || (f.x < ar.mid ? -1 : 1)), elim = m.rules.ringOut === 'elim';
      let jl = '다이빙';
      if (out) jl = elim ? '장외 다이빙 금지(탈락)' : '장외 다이빙!';
      else { const pk = topPick(f), st = ATTACKS[f.char.topStand] || ATTACKS.missileDropkick, dv = ATTACKS[f.char.dive]; jl = pk.kind === 'stand' ? `${st.name} (서 있는 상대)` : pk.kind === 'down' ? `${dv.name} (누운 상대)` : pk.kind === 'rising' ? `${dv.name} (일어나는 상대: 타이밍!)` : '다이빙 (사거리 밖)'; }
      P.push([[inp.label('left') + '/' + inp.label('right')], out ? '안쪽 보기' : '바깥 보기'], [[inp.label('atk')], jl], [[inp.label('down')], '내려오기']);
    }
    if (f.st === 'HANG') {
      const R = f.ropeRecovery;
      if (R.paidAt !== null) P.push([[], '긴급 복귀 중']);
      else {
        const seconds = Math.max(0, B.hangTime - f.t).toFixed(1);
        if (R.progress < B.hangMashTarget) P.push([[inp.label(R.key)], `연타 ${R.progress}/${B.hangMashTarget} · ${seconds}초`]);
        else P.push([[], '복귀 준비 완료']);
        if (R.progress < B.hangMashTarget) P.push([[inp.label('fin')], f.fin >= B.hangEnergyCost ? `긴급 복귀 ${B.hangEnergyCost}` : `에너지 ${B.hangEnergyCost} 필요`]);
      }
    }
    if (f.st === 'APRON') P.push([[inp.label('up')], '링 안으로'], [[inp.label('down')], '내려가기']);
    if (ar.hasRing && f.side === 'out' && f.y > ar.matY + 4 && !f.ropeRecovery) { const d = Math.min(Math.abs(f.x - (ar.ropeL - ar.apron)), Math.abs(f.x - (ar.ropeR + ar.apron))); if (d < 46) P.push([[inp.label('up')], '링으로 올라가기']); }
    if (ar.hasRing && f.side === 'in' && f.fsm.is('IDLE', 'MOVE') && ar.nearRope(f.x).dist < 34 && !ar.open[ar.nearRope(f.x).side]) P.push([[inp.label('up')], m.rules.cage ? '철창 오르기' : '코너 오르기']);
    if (m.mode === 'tag' && f.legal && f.partner && f.partner.st === 'TAGWAIT' && Math.abs(f.x - (f.team === 0 ? ar.ropeL : ar.ropeR)) < B.tagRange) P.push([[inp.label('down')], '교대']);
    if (!f.strongDown && f.fsm.is('HITSTUN', 'DOWN', 'STAGGER') && f.burstCd <= 0 && f.fin >= B.burstCost) P.push([[inp.label('down') + '+' + inp.label('dodge')], '긴급 탈출']);
    // laid out by their real widths, centred, so long labels never run into each other
    const PL = P.slice(0, 3), ww = PL.map(([k, t]) => k.reduce((s, kk) => s + Math.max(11, textWidth(kk, 11) + 6) + 2, 0) + textWidth(t, 11) + 14);
    let px = 320 - (ww.reduce((s, w) => s + w, 0) + (PL.length - 1) * 8) / 2;
    PL.forEach(([k, t], i) => { prompt(g, k, t, Math.round(px + ww[i] / 2), 338, { align: 'c', bg: 1 }); px += ww[i] + 8; });
    // status line (bottom left): states only
    const parts = [];
    if (f.downs) parts.push(`다운 ${f.downs}회`);
    if (f.dodgeCd > 0) parts.push('회피 대기');
    if (!f.ropeRecovery) {
      if (f.strongDown) parts.push('강한 쓰러짐 · 긴급 탈출 불가');
      else if (f.burstCd > 0) parts.push(`긴급탈출 ${Math.ceil(f.burstCd)}초`);
      else if (f.fin < B.burstCost) parts.push('긴급탈출: 게이지 부족');
    }
    if (f.boost > 0) parts.push('로프 가속');
    if (f.exhausted) parts.push('지침');
    if (f.fin >= COUNTERS.heavy.cost && f.counterCd <= 0) parts.push('카운터 준비 (L)');
    drawText(g, parts.join(' · '), 8, PL.length ? 324 : 344, { size: 11, color: UI.dim, outline: '#05060f' });   // above the prompts when there are some
  }
  // the one key to mash (J, or where it has jumped to), big, shaking when it has just changed
  mashKey(g, f, x, y, text) {
    const M = f.mash, key = M ? M.key : 'atk', fl = M && M.flash > 0, lab = this.input.label(key), w = Math.max(18, textWidth(lab, 11) + 10);
    drawText(g, fl ? '키가 바뀌었다!' : text, x, y - 16, { size: 11, align: 'c', color: fl ? '#ff5b5b' : '#ffd65a', outline: '#05060f' });
    const jx = fl ? Math.round(Math.sin(this.t * 60) * 2) : 0, jy = Math.floor(this.t * 12) % 2;
    rect(g, '#05060f', x - w / 2 - 1 + jx, y - 2 - jy, w + 2, 17); rect(g, fl ? '#ff5b5b' : key === 'atk' ? '#ffd65a' : '#49d6ff', x - w / 2 + jx, y - 1 - jy, w, 15);
    drawText(g, lab, x + jx, y - jy, { size: 11, align: 'c', color: '#05060f', bold: true });
  }
  grappleMenu(g, m, f, L, camX) {
    const inp = this.input, v = L.v, x = Math.round((f.x + v.x) / 2 - camX), y = Math.round(f.y - 150);
    const slots = [['u', 0, -26], ['b', -f.face * 70, 0], ['n', 0, 0], ['f', f.face * 70, 0], ['d', 0, 26]];
    panel(g, x - 104, y - 40, 208, 92, { alpha: .82, cut: 3, accent: f.char.color });
    drawText(g, '잡기' + (v.moveChain ? `  연속 ${v.moveChain + 1}/${chainAllow(v).n}` : ''), x - 98, y - 37, { size: 11, color: v.moveChain ? '#ff8fc4' : '#ffd65a' });
    gauge(g, x + 6, y - 35, 90, 3, L.hold / (B.grabHold * (.8 + .2 * f.stats.grp)), 'fin', { col: '#ffd65a', colD: '#7a5a1a' });
    gauge(g, x + 6, y - 29, 90, 3, v.escape / B.grabEscape, 'hp', { col: '#ff5b5b' });
    for (const [s, dx, dy] of slots) {
      const id = f.moves[L.pos] && f.moves[L.pos][s], mv = MOVES[id];
      if (!mv) continue;
      const c = m.grapple.check(f, v, mv), denied = L.deny && L.deny.slot === s && m.time - L.deny.t < .8;
      const key = (s === 'u' ? inp.label('up') + '+' : s === 'd' ? inp.label('down') + '+' : s === 'f' ? (f.face > 0 ? '→' : '←') + '+' : s === 'b' ? (f.face > 0 ? '←' : '→') + '+' : '') + inp.label('grab');
      const name = mv.name, tw = textWidth(name, 11);
      const cx = x + dx, cy = y + dy;
      const kw = Math.max(11, textWidth(key, 11) + 6);
      const ww = Math.max(tw, kw) + 6;
      rect(g, denied ? '#5a1a2a' : c.ok ? '#1b2450' : '#14172a', cx - ww / 2, cy - 1, ww, 24);
      keycap(g, key, cx - kw / 2, cy, { bg: c.ok ? '#ffd65a' : '#5f6ca6' });
      drawText(g, name, cx, cy + 12, { size: 11, align: 'c', color: c.ok ? '#ffffff' : UI.faint });
      if (!c.ok && denied) drawText(g, c.why, cx, cy + 24, { size: 11, align: 'c', color: '#ff8a8a', outline: '#05060f' });
    }
    // the other keys, along the bottom like every other prompt
    // Q/E/R/F + K: the extra slots, in a row under the panel
    const extra = ['q', 'e', 'r', 'fk'].filter(s => f.moves.front && MOVES[f.moves.front[s]]);
    extra.forEach((s, i) => { const mv = MOVES[f.moves.front[s]], c = m.grapple.check(f, v, mv), key = ({ q: inp.label('mq'), e: inp.label('me'), r: inp.label('mr'), fk: inp.label('mf') })[s] + '+' + inp.label('grab'), cx = x - (extra.length - 1) * 52 + i * 104, cy = y + 56, ww = Math.max(textWidth(mv.name, 11), textWidth(key, 11) + 6) + 8; rect(g, c.ok ? '#1b2450' : '#14172a', cx - ww / 2, cy - 1, ww, 24); keycap(g, key, cx - (textWidth(key, 11) + 6) / 2, cy, { bg: c.ok ? '#49d6ff' : '#5f6ca6' }); drawText(g, mv.name, cx, cy + 12, { size: 11, align: 'c', color: c.ok ? '#ffffff' : UI.faint }); });
    const P = [[[inp.label('atk')], `무릎치기 ${B.grabStrikeMax - L.strikes}`]];
    if (f.fin >= B.finMax) P.push([[inp.label('fin')], '피니셔']);
    else if (L.pos === 'front') { const id = m.combo.holdSpecialId(f), c = SPECIALS[id]; P.push([[inp.label('fin')], f.fin >= c ? `${MOVES[id].name} (에너지 ${c})` : `${MOVES[id].name}: 에너지 ${c} 필요`]); }
    this.bottomPrompts(g, P);
    void sgn; void clamp;
  }
  // the round timing dial for the case, beside the climber and never off the screen: K while the needle is on the green
  // arc (red while you fumble); the pips under it count the hits the case has taken
  // the weapon war's prompts: at a store the list (W/S to choose, E to take), a table or a ladder in the hands, somebody lying outside by the apron
  // the wave match: in the water (up onto the crates in front of the ring; by an apron the way in is the usual one), on them
  deckPrompts(m, f, P, inp) {
    const D = m.special.deck, c = f.climb;
    if (f.st === 'LADDER' && c && c.kind === 'deck') { P.push([[inp.label('up')], '오르기'], [[inp.label('down')], '내려가기']); if (c.p >= B.deckClimbHitP) P.push([[inp.label('atk')], '머리 위 상대 다리 치기']); return; }
    if (D.haulTarget(f)) { P.push([[inp.label('grab')], '끌어올려 메치기'], [[inp.label('atk')], '떨어뜨리기']); return; }
    if (f.side === 'out' && f.ground && f.fsm.is('IDLE', 'MOVE')) {
      if ([-1, 1].some(s => Math.abs(f.x - D.ladderX(s)) < B.deckLadderR)) P.push([[inp.label('up')], '사다리 오르기']);
      else P.push([[], '핀폴은 링 위에서만 · 양쪽 끝 사다리로']);
    }
  }
  wavePrompts(m, f, P, inp) {
    const W = m.special.wave, ar = m.arena;
    if (f.side !== 'out' || W.state !== 'broken' || !f.fsm.is('IDLE', 'MOVE')) return;
    const byApron = Math.min(Math.abs(f.x - (ar.ropeL - ar.apron)), Math.abs(f.x - (ar.ropeR + ar.apron))) < 46;
    if (!byApron && !f.onLane && W.laneOn && W.within(f.x)) P.push([[inp.label('up')], '나무 상자 위로']);
    if (f.wet) P.push([[], '물속: 체력 -4%/초']); else if (f.onLane) P.push([[], '상자 위: 젖지 않는다 · 반대편 가장자리에서 ' + inp.label('up') + ': 링으로']);
  }
  warPrompts(g, m, f, P, camX, inp) {
    const W = m.special.war, K = f.prop ? propKind(f.prop) : null;
    const S = !f.prop && f.fsm.is('IDLE', 'MOVE', 'GUARD') ? W.storeAt(f) : null;
    if (S) {
      const kinds = W.kinds(S), sel = W.selected(f, S), x = Math.round(S.x - camX), lines = kinds.length ? kinds.length : 1, h = 12 + lines * 13, y = Math.round(f.y - 150 - h);
      panel(g, x - 66, y, 132, h + 14, { alpha: .9 });
      drawText(g, S.dir < 0 ? '왼쪽 보관칸' : '오른쪽 보관칸', x, y + 3, { size: 11, align: 'c', color: '#ffd65a' });
      if (!kinds.length) drawText(g, '비었다', x, y + 17, { size: 11, align: 'c', color: UI.dim });
      kinds.forEach((k, i) => drawText(g, `${k === sel ? '▶ ' : '  '}${WEAPON_NAMES[k]} ×${S.items[k]}`, x - 56, y + 17 + i * 13, { size: 11, color: k === sel ? '#ffffff' : UI.dim }));
      if (kinds.length) P.push(...(kinds.length > 1 ? [[[inp.label('up') + '/' + inp.label('down')], '고르기']] : []), [[inp.label('interact')], `${WEAPON_NAMES[sel]} 꺼내기`]);
    }
    if (K && K.set && f.fsm.is('IDLE', 'MOVE')) { const near = m.grapple.grabTarget(f); P.push([near ? [inp.label('down'), inp.label('grab')] : [inp.label('grab')], K.set === 'table' ? '테이블 펼치기' : f.side === 'in' ? '사다리 세우기' : '사다리 세우기 (링 안에서)']); }
    if (!f.prop && f.side === 'out' && f.fsm.is('IDLE', 'MOVE') && W.rollTarget(f)) P.push([[inp.label('grab')], '링 안으로 굴려 넣기']);
  }
  caseMeter(g, f, M, P0, camX) {
    const s = f.climb && f.climb.side ? f.climb.side : 1, R = 15, TAU = Math.PI * 2;
    const cx = clamp(Math.round(f.x - camX) + s * 42, R + 8, 640 - R - 8), cy = clamp(Math.round(f.joints.y(J.head)) + 2, 64 + R, 292);
    ellipse(g, '#05060f', cx, cy, R + 5, R + 5); ellipse(g, '#141a36', cx, cy, R + 3, R + 3); ellipse(g, '#0a0d20', cx, cy, R - 4, R - 4);
    const w = M.z[1] - M.z[0], N = 76;
    for (let i = 0; i < N; i++) {
      const t = i / N, on = ((t - M.z[0]) % 1 + 1) % 1 <= w, a = t * TAU - Math.PI / 2;
      rect(g, on ? (M.fumble > 0 ? '#c2333f' : '#3fd46b') : '#33405e', Math.round(cx + Math.cos(a) * R) - 1, Math.round(cy + Math.sin(a) * R) - 1, 3, 3);
    }
    const na = M.n * TAU - Math.PI / 2;
    for (let k = 0; k <= R + 1; k++) { const x = Math.round(cx + Math.cos(na) * k), y = Math.round(cy + Math.sin(na) * k); rect(g, '#05060f', x - 1, y - 1, 3, 3); }
    for (let k = 2; k <= R + 1; k++) rect(g, '#ffffff', Math.round(cx + Math.cos(na) * k), Math.round(cy + Math.sin(na) * k), 1, 1);
    rect(g, '#ffd65a', cx - 1, cy - 1, 3, 3);
    const n = P0.need, pw = 3, gap = 1, tw = n * (pw + gap) - gap, px = cx - Math.round(tw / 2);
    rect(g, '#05060f', px - 2, cy + R + 6, tw + 4, 7);
    for (let i = 0; i < n; i++) rect(g, i < P0.hits ? '#ffd65a' : '#3a4258', px + i * (pw + gap), cy + R + 8, pw, 3);
  }
  bottomPrompts(g, P) {
    const ww = P.map(([k, t]) => k.reduce((s, kk) => s + Math.max(11, textWidth(kk, 11) + 6) + 2, 0) + textWidth(t, 11) + 14);
    let px = 320 - (ww.reduce((s, w) => s + w, 0) + (P.length - 1) * 8) / 2;
    P.forEach(([k, t], i) => { prompt(g, k, t, Math.round(px + ww[i] / 2), 338, { align: 'c', bg: 1 }); px += ww[i] + 8; });
  }
  // somebody on the shoulders: walk to a corner, K drops them
  carryMenu(g, m, f, L, camX) {
    const inp = this.input, v = L.v, toC = m.combo.carryToCorner(f), corner = toC <= 74;
    const x = Math.round(f.x - camX), y = Math.round(Math.min(v.joints.y(J.head), f.joints.y(J.head)) - 24);   // over the head of the one on top
    gauge(g, x - 30, y, 60, 3, L.hold / B.carryHold, 'fin', { col: '#ffd65a', colD: '#7a5a1a' });
    gauge(g, x - 30, y + 5, 60, 3, v.escape / B.grabEscape, 'hp', { col: '#ff5b5b' });
    this.bottomPrompts(g, [[[inp.label('left') + '/' + inp.label('right')], corner ? '코너 앞!' : '걸어서 코너로'], [[inp.label('grab')], corner ? '턴버클 던지기' : '일렉트릭 체어 드롭']]);
  }
  drawBanners(g) {
    for (const b of this.banners) {
      const k = b.t / b.life, a = k < .1 ? k / .1 : k > .8 ? (1 - k) / .2 : 1;
      g.globalAlpha = clamp01(a);
      const off = k < .1 ? (1 - k / .1) * 40 : 0;
      g.save(); g.translate(off * (b.from || 1), 0);
      banner(g, b.text, b.y, b.col, { scale: b.scale, sub: b.sub, band: b.band, grad: b.grad });
      g.restore();
      g.globalAlpha = 1;
    }
  }
  drawCard(g) {
    const c = this.card;
    if (!c) return;
    const k = c.t / 1.6, slide = k < .12 ? 1 - k / .12 : k > .85 ? -(k - .85) / .15 : 0, a = k > .85 ? 1 - (k - .85) / .15 : 1;
    const col = c.F.color || '#ffd65a', y = 252;
    g.globalAlpha = a;
    g.save(); g.translate(slide * 640, 0);
    rect(g, '#05060f', 0, y - 2, 640, 50); rect(g, mixHex(col, '#05060f', .6), 0, y, 640, 46); rect(g, col, 0, y, 640, 2); rect(g, col, 0, y + 44, 640, 2);
    for (let i = 0; i < 640; i += 14) rect(g, mixHex(col, '#05060f', .45), i + ((c.t * 200) % 14), y + 2, 5, 42);
    rect(g, '#05060f', 34, y - 10, 58, 58); rect(g, mixHex(col, '#0b0f22', .5), 36, y - 8, 54, 54);
    drawPortrait(g, c.f.look, 'shout', 36, y - 8, 54, { px: 2, dy: 6 });
    drawText(g, c.F.name, 110, y + 5, { scale: 2, color: '#ffffff', bold: true, outline: '#05060f' });
    drawText(g, c.f.name + (c.F.line ? ' — ' + c.F.line : ''), 112, y + 32, { size: 11, color: mixHex(col, '#ffffff', .6), outline: '#05060f' });
    g.restore();
    g.globalAlpha = 1;
  }
  // top right, under the player panels, on a dark strip so the ring and crowd behind do not swallow them
  toasts(g) { this.toastList.forEach((t, i) => { const a = t.t > 2.2 ? (2.6 - t.t) / .4 : 1, w = textWidth(t.text, 11) + 10, y = this.toastY + i * 15; g.globalAlpha = clamp01(a); rect(g, 'rgba(5,6,15,.8)', 636 - w, y - 2, w, 14); drawText(g, t.text, 632, y, { size: 11, align: 'r', color: t.col }); g.globalAlpha = 1; }); }
}
export const hudShade = shade;
export const hudEllipse = ellipse;
