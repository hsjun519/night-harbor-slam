// 갑판 오락실's two tables: a slot machine (three reels of sea creatures, stopped one by one with J) and high-low (a card,
// higher or lower, the payout set by the odds, cash out whenever). Both take a stake and lose a little on average.
import { fmtMoney, clamp, RNG } from '../core/util.js';
import { drawText } from '../render/pixelfont.js';
import { rect, ellipse, poly } from '../render/painter.js';
import { panel, fade, prompt } from '../render/ui.js';
import { drawEmblem } from '../render/shipArt.js';
import { UI } from '../render/palette.js';

export const BETS = [1000, 5000, 20000];
// the reel strip: rarer creatures pay more (three of a kind ×pay, any two ×PAIR)
export const SYMBOLS = [
  { id: 'crest', name: '선항 문장', pay: 25, col: '#ffd65a', n: 1 },
  { id: 'whale', name: '흰긴수염고래', pay: 12, col: '#9fd6ff', n: 1 },
  { id: 'shark', name: '백상아리', pay: 8, col: '#e6e9f2', n: 2 },
  { id: 'squid', name: '대왕오징어', pay: 5, col: '#ff4a5a', n: 2 },
  { id: 'jelly', name: '해파리', pay: 4, col: '#c9b6ff', n: 3 },
  { id: 'crab', name: '왕게', pay: 3, col: '#ff8a5a', n: 3 },
];
export const PAIR = 1.3;
export const STRIP = SYMBOLS.flatMap((s, i) => Array(s.n).fill(i));
// what three reels pay for a stake
export function slotPay(r, bet) { const [a, b, c] = r; if (a === b && b === c) return bet * SYMBOLS[a].pay; if (a === b || b === c || a === c) return Math.round(bet * PAIR); return 0; }
// high-low: the multiplier for a guess (the house keeps 8%); 0 when it cannot win
export function hiloMult(card, up) { const p = up ? (13 - card) / 13 : (card - 1) / 13; return p > 0 ? Math.floor(.92 / p * 10) / 10 : 0; }
const CARD = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export class Casino {
  constructor(W, kind) {
    this.W = W; this.game = W.game; this.c = W.c; this.kind = kind; this.t = 0; this.phase = 'bet'; this.bi = 0; this.msg = ''; this.rng = new RNG(Date.now() & 0xffffff);
    this.reels = [0, 1, 2].map(i => ({ pos: this.rng.next() * STRIP.length, v: 0, stopped: true, sym: STRIP[(i * 4) % STRIP.length] }));
  }
  get bet() { return BETS[this.bi]; }
  close() { this.W.closeTop(); }
  update(dt) {
    this.t += dt;
    const inp = this.game.input, A = this.game.audio, c = this.c;
    const go = inp.pressed('atk') || inp.menuPressed('confirm');
    if (this.phase === 'bet') {
      if (inp.pressed('left')) { this.bi = (this.bi + BETS.length - 1) % BETS.length; A.sfx('ui'); }
      if (inp.pressed('right')) { this.bi = (this.bi + 1) % BETS.length; A.sfx('ui'); }
      if (inp.menuPressed('cancel')) { A.sfx('back'); this.close(); return; }
      if (go) {
        if (!c.pay(this.bet)) { A.sfx('deny'); this.msg = '돈이 모자란다'; return; }
        A.sfx('coin'); this.msg = ''; this.stake = this.bet;
        if (this.kind === 'slot') { this.phase = 'spin'; this.next = 0; for (const R of this.reels) { R.stopped = false; R.v = 14 + this.rng.next() * 3; } }
        else { this.phase = 'guess'; this.card = 1 + Math.floor(this.rng.next() * 13); this.pot = this.stake; this.round = 0; }
      }
      return;
    }
    if (this.kind === 'slot') return this.slotTick(dt, go);
    return this.hiloTick(dt, inp);
  }
  slotTick(dt, go) {
    const A = this.game.audio;
    for (const R of this.reels) {
      if (R.stopped) continue;
      R.pos = (R.pos + R.v * dt) % STRIP.length;
      if (R.stopAt != null) { R.v = Math.max(3, R.v - dt * 40); const d = (R.stopAt - R.pos + STRIP.length) % STRIP.length; if (d < .15 || R.v <= 3 && d < .5) { R.pos = R.stopAt; R.stopped = true; R.sym = STRIP[Math.round(R.pos) % STRIP.length]; A.sfx('tick'); } }
    }
    if (this.phase === 'spin' && go && this.next < 3) {   // stop the next reel: where it is now, give or take a square
      const R = this.reels[this.next++];
      R.stopAt = (Math.floor(R.pos) + 1 + Math.floor(this.rng.next() * 2)) % STRIP.length;
      A.sfx('ui');
    }
    if (this.phase === 'spin' && this.reels.every(R => R.stopped)) {
      const r = this.reels.map(R => R.sym), win = slotPay(r, this.stake);
      this.phase = 'done'; this.t = 0;
      if (win) { this.c.earn(win); A.sfx(win >= this.stake * 5 ? 'good' : 'coin'); }
      else A.sfx('miss');
      this.msg = win ? (r[0] === r[1] && r[1] === r[2] ? `${SYMBOLS[r[0]].name} 셋! ${fmtMoney(win)}` : `둘이 같다 — ${fmtMoney(win)}`) : '꽝';
      this.c.save();
    }
    if (this.phase === 'done' && this.t > .4 && go) this.phase = 'bet';
  }
  hiloTick(dt, inp) {
    const A = this.game.audio;
    if (this.phase === 'guess') {
      const up = inp.pressed('up') ? 1 : inp.pressed('down') ? 0 : -1;
      if (up >= 0) {
        const k = hiloMult(this.card, !!up);
        if (!k) { A.sfx('deny'); return; }
        const nx = 1 + Math.floor(this.rng.next() * 13), ok = up ? nx > this.card : nx < this.card;
        this.prev = this.card; this.card = nx;
        if (ok) { this.pot = Math.round(this.pot * k); this.round++; A.sfx('good'); this.msg = `맞혔다! ×${k}`; if (this.round >= 5) this.cashOut(); }
        else { A.sfx('miss'); this.msg = `${CARD[nx]} — 틀렸다. 판돈을 잃었다`; this.phase = 'done'; this.t = 0; this.c.save(); }
      } else if (this.round > 0 && inp.menuPressed('confirm')) this.cashOut();
      else if (inp.menuPressed('cancel')) { if (this.round > 0) this.cashOut(); else { this.c.earn(this.stake); this.phase = 'bet'; } }
      return;
    }
    if (this.phase === 'done' && this.t > .4 && (inp.pressed('atk') || inp.menuPressed('confirm'))) this.phase = 'bet';
  }
  cashOut() { this.c.earn(this.pot); this.msg = `정산 ${fmtMoney(this.pot)}`; this.phase = 'done'; this.t = 0; this.game.audio.sfx('coin'); this.c.save(); }
  draw(u) {
    fade(u, .5);
    const slot = this.kind === 'slot';
    panel(u, 120, 40, 400, 250, { accent: slot ? '#ffd65a' : '#ff5fa2', alpha: .95 });
    drawText(u, slot ? '슬롯머신 — 고래 잭팟' : '하이로우 — 갑판 카드', 320, 48, { align: 'c', color: slot ? '#ffd65a' : '#ff8fc4', bold: true });
    if (slot) this.drawSlot(u); else this.drawHilo(u);
    if (this.msg) drawText(u, this.msg, 320, 212, { align: 'c', color: this.msg === '꽝' || this.msg.includes('틀렸') || this.msg.includes('모자') ? '#ff8a8a' : '#6be38a', bold: true });
    drawText(u, `소지금 ${this.c.money()}`, 320, 230, { size: 11, align: 'c', color: UI.money });
    if (this.phase === 'bet') { drawText(u, `판돈: ◀ ${fmtMoney(this.bet)} ▶`, 320, 248, { align: 'c', color: '#ffffff' }); prompt(u, ['J'], '시작', 280, 268, {}); prompt(u, ['Esc'], '나가기', 360, 268, {}); }
    else if (this.phase === 'done') prompt(u, ['J'], '한 판 더', 320, 268, { align: 'c' });
  }
  drawSlot(u) {
    drawText(u, `셋이 같으면 배당 · 아무 둘이 같으면 ×${PAIR}`, 320, 64, { size: 11, align: 'c', color: UI.dim });
    for (let i = 0; i < 3; i++) {
      const R = this.reels[i], x = 196 + i * 124, y = 82;
      rect(u, '#05060f', x - 2, y - 2, 104, 104); rect(u, '#f2efe4', x, y, 100, 100);
      u.save(); u.beginPath(); u.rect(x, y, 100, 100); u.clip();
      const f = R.pos % 1, base = Math.floor(R.pos);
      for (let k = -1; k <= 1; k++) { const s = SYMBOLS[STRIP[((base + k) % STRIP.length + STRIP.length) % STRIP.length]], cy = y + 50 + (k - f) * 64; drawEmblem(u, s.id, x + 50, cy, 62, s.col, { dark: '#3a3a52' }); }
      u.restore();
      rect(u, '#ff5fa2', x, y + 49, 4, 2); rect(u, '#ff5fa2', x + 96, y + 49, 4, 2);
      if (this.phase === 'spin' && i === this.next) drawText(u, '▼', x + 50, y - 14, { size: 11, align: 'c', color: '#ffd65a' });
    }
    if (this.phase === 'spin') drawText(u, 'J: 다음 릴 멈추기', 320, 212, { align: 'c', color: '#ffd65a', bold: true });
    drawText(u, SYMBOLS.map(s => `${s.name.slice(0, 3)} ×${s.pay}`).join(' · '), 320, 192, { size: 11, align: 'c', color: UI.faint });
  }
  drawHilo(u) {
    drawText(u, '다음 카드가 높을까, 낮을까? 같으면 진다. 배당은 확률대로.', 320, 64, { size: 11, align: 'c', color: UI.dim });
    const card = (x, n, dim) => { rect(u, '#05060f', x - 2, 82, 64, 92); rect(u, dim ? '#c8c4b8' : '#f6f2e6', x, 84, 60, 88); drawText(u, CARD[n], x + 30, 112, { scale: 2, align: 'c', color: n % 2 ? '#c2333f' : '#141a36', bold: true }); ellipse(u, n % 2 ? '#c2333f' : '#141a36', x + 30, 154, 5, 5); poly(u, n % 2 ? '#c2333f' : '#141a36', [[x + 24, 156], [x + 36, 156], [x + 30, 164]]); };
    if (this.phase === 'bet') { drawText(u, '판돈을 고르고 J', 320, 120, { align: 'c', color: '#ffffff' }); return; }
    if (this.prev) card(200, this.prev, true);
    card(290, this.card, false);
    if (this.phase === 'guess') {
      const hu = hiloMult(this.card, true), hd = hiloMult(this.card, false);
      drawText(u, hu ? `↑ 높다 ×${hu}` : '↑ (불가)', 410, 100, { color: hu ? '#ffffff' : UI.faint });
      drawText(u, hd ? `↓ 낮다 ×${hd}` : '↓ (불가)', 410, 124, { color: hd ? '#ffffff' : UI.faint });
      drawText(u, `현재 ${fmtMoney(this.pot)} · ${this.round}/5`, 410, 150, { size: 11, color: '#ffd65a' });
      if (this.round > 0) drawText(u, 'Enter: 정산', 410, 166, { size: 11, color: '#6be38a' });
    }
  }
}
export const casinoClamp = clamp;
