// Windows opened in the world: contracts, matches, shop, clinic, food, moves, info (Tab), map, ranking, results.
import { BR } from './blackRope.js';
import { RV, rvBoard, rvWhen, topHabit } from './rivalStory.js';
import { CHAMP, reign, rosterBoard, nextMilestone, royaltyK } from './champion.js';
import { habitName } from '../data/habits.js';
import { price as mPrice, stock as mStock, bought as mBought, trend as mTrend, marketNote, WAVE_ITEMS, WEIGHT_FOOD_CAP, waveBooks, discountStock, discountPrice } from './market.js';
import { SYNERGY, SYN_KIND, synMoves, needMoves, synName, comboOnly } from '../data/synergy.js';
import { clamp, fmtMoney, fmtTime, josa, RNG } from '../core/util.js';
import { drawText, textWidth, wrapText } from '../render/pixelfont.js';
import { UI, mixHex } from '../render/palette.js';
import { rect, bands } from '../render/painter.js';
import { panel, gauge, icon, keycap, prompt, fade, menuList } from '../render/ui.js';
import { drawPortrait } from '../render/head.js';
import { CHARACTERS } from '../data/characters.js';
import { MOVES, FINISHERS } from '../data/moves.js';
import { ATTACKS } from '../data/balance.js';
import { AUX, AUX_LESSON, AUX_SLOT3_LV, AUX_MASTERY, auxSlotOpen, auxKeys } from '../data/auxMoves.js';
import { COUNTERS, SPECIALS } from '../data/combos.js';
import { questActive, questDeadline, questText } from './quests.js';
import { BALANCE as B } from '../data/balance.js';
import { MODES } from '../combat/MatchManager.js';
import { ARENAS } from '../combat/arena.js';
import { DIFFICULTY } from '../combat/AIController.js';
import { SPECIAL } from '../combat/SpecialRules.js';
import { EVOLVE, masteryInfo, lvText, finKey } from '../data/mastery.js';
import { retireKind } from './endings.js';
import { TRAINING_GAMES } from './Training.js';
import { EndingScene } from '../scenes/EndingScene.js';
// ---- move mastery: a level tag with a small bar, and a one-line summary ----
function masteryTag(u, xp, xr, y, evolves) {
  const I = masteryInfo(xp), col = I.max ? '#ffd65a' : I.lv ? '#9be3ff' : UI.faint;
  drawText(u, lvText(I.lv), xr, y, { size: 11, align: 'r', color: col });
  gauge(u, xr - 64, y + 4, 30, 3, I.k, 'fin', { col: I.max ? '#ffd65a' : '#49d6ff' });
  if (evolves) drawText(u, '↑', xr - 74, y, { size: 11, color: '#ffd65a' });
}
function masteryLine(c, id) {
  const I = masteryInfo(c.masteryOf(id)), evo = EVOLVE[id], m = MOVES[id];
  let t = `숙련 ${lvText(I.lv)} · 피해 +${Math.round(I.bonus * 100)}%` + (I.max ? '' : ` · 경험치 ${I.xp}/${I.to}`);
  if (evo && MOVES[evo]) t += c.d.known.includes(evo) ? ` · 진화 완료: ${MOVES[evo].name}` : ` · MAX가 되면 '${MOVES[evo].name}'(으)로 진화`;
  else if (m && m.evo && MOVES[m.evo]) t += ` · '${MOVES[m.evo].name}'에서 진화한 기술`;
  return t;
}
const evolveTalk = list => list.flatMap(e => [
  { who: 'me', text: `…몸이 먼저 움직였다. 수없이 되풀이한 ${josa(e.fromName, '이/가')} 어느새 '${e.toName}'(이)라는 다른 기술이 되어 있었다.`, expr: 'happy' },
  { who: null, name: '기술 진화', text: `'${e.fromName}' → '${e.toName}'. 같은 입력 칸에 바로 장착했다. 원래 기술도 남아 있어 Tab → 기술에서 되돌릴 수 있다.` },
]);
export const matchName = o => (SPECIAL[o.special]?.name || (MODES[o.mode] || MODES.single).name) + (o.falls ? ' · 3판 2선승' : o.iron ? ` · 아이언맨 ${Math.round(o.iron / 60)}분` : '');
import { SHOP_ITEMS, STAT_GROWTH, LEARNABLE, SLOT_NAMES, SEASON_DAYS, RARE_ITEMS, saleOn, salePrice, BUFF_NAMES, learnedText, moveSlotName, SLOT_KEY, SLOT_UNLOCK, slotOpen } from './CareerManager.js';

class Menu {
  constructor(W) { this.W = W; this.game = W.game; this.c = W.c; this.sel = 0; this.t = 0; }
  nav(n, opts = {}) {
    const inp = this.game.input, A = this.game.audio;
    if (!n) return;
    if (inp.pressed('up')) { this.sel = (this.sel + n - 1) % n; A.sfx('ui'); }
    if (inp.pressed('down')) { this.sel = (this.sel + 1) % n; A.sfx('ui'); }
    void opts;
  }
  back() { const inp = this.game.input; if (inp.menuPressed('cancel') || inp.pressed('pause') && this.closeOnPause !== false) { this.game.audio.sfx('back'); this.W.closeTop(); return true; } return false; }
  ok() { return this.game.input.menuPressed('confirm'); }
  update(dt) { this.t += dt; }
  frame(u, title, x = 70, y = 40, w = 500, h = 280, col = '#49d6ff') { fade(u, .5); panel(u, x, y, w, h, { accent: col }); drawText(u, title, x + w / 2, y + 8, { align: 'c', color: col, bold: true }); }
  foot(u, text, y = 304) { drawText(u, text, 320, y, { size: 11, align: 'c', color: UI.dim }); }
}

export class Confirm extends Menu {
  constructor(W, text, yes, o = {}) { super(W); this.text = text; this.yes = yes; this.o = o; this.sel = o.danger ? 1 : 0; }   // risky questions start on '아니요'
  update(dt) {
    super.update(dt); const inp = this.game.input;
    if (inp.pressed('left') || inp.pressed('right') || inp.pressed('up') || inp.pressed('down')) { this.sel ^= 1; this.game.audio.sfx('ui'); }
    if (this.back()) return;
    if (this.ok()) { this.W.closeTop(); if (this.sel === 0) { this.game.audio.sfx('ok'); this.yes(); } else this.game.audio.sfx('back'); }
  }
  draw(u) {
    this.frame(u, this.o.danger ? '경고' : '확인', 120, 110, 400, 130, this.o.danger ? '#ff5b5b' : '#ffd65a');
    wrapText(this.text, 360, 14).forEach((l, i) => drawText(u, l, 320, 138 + i * 17, { align: 'c', color: '#ffffff' }));
    ['예', '아니요'].forEach((t, i) => { const x = 270 + i * 100, on = this.sel === i; rect(u, on ? (i === 0 && this.o.danger ? '#7a1f2a' : '#2a3a7a') : '#141a36', x - 36, 200, 72, 20); if (on) rect(u, '#ffd65a', x - 36, 219, 72, 1); drawText(u, (on ? '▶ ' : '') + t, x, 203, { align: 'c', color: on ? '#ffffff' : UI.dim }); });
    drawText(u, '←→ 선택 · Enter/E 결정 · Esc 취소', 320, 226, { size: 11, align: 'c', color: UI.faint });
  }
}

// ---- contract offers (boss) ----
export class OffersMenu extends Menu {
  update(dt) {
    super.update(dt); const d = this.c.d, list = d.offers;
    this.nav(list.length + 1);
    if (this.back()) return;
    if (this.ok()) {
      if (this.sel === list.length) { this.game.audio.sfx('back'); this.W.closeTop(); return; }
      const o = list[this.sel];
      if (d.contract) { this.game.audio.sfx('deny'); this.W.toast('이미 계약한 경기가 있다. 먼저 치르자.', '#ff8a8a'); return; }
      this.W.open(new Confirm(this.W, `${o.oppName} — ${matchName(o)}, ${o.day}일까지. 보수 ${fmtMoney(o.reward)}. 계약할까요?`, () => {
        const ct = this.c.accept(o), venue = ct.title ? this.c.titleVenue.name : '경기장 대기실';
        this.W.closeTop();
        this.W.toast(`계약 완료! ${ct.day}일까지 ${venue}로.`, '#6be38a');
        this.W.say([{ who: 'boss', text: ct.title ? (ct.defense ? `방어전이군. ${venue}에서 벨트를 지켜 내게.` : `드디어군. ${venue}에서 기다리지.${ct.opp === 'fogking' ? ' 그 안개를 걷어 내게.' : ''}`)
          : ct.kind === 'event' ? `좋아, 이벤트 명단에 올려 두지. ${venue}에서 입장하게.` : `좋아. ${josa(ct.oppName, '과/와')}의 경기, 기대하지.` }]);
      }));
    }
  }
  draw(u) {
    const d = this.c.d, list = d.offers;
    this.frame(u, '경기 제안', 40, 26, 560, 304, '#ffd65a');
    if (d.contract) drawText(u, `현재 계약: ${d.contract.oppName} (${d.contract.day}일까지) — 먼저 이 경기를 치러야 새 계약이 가능하다.`, 320, 46, { size: 11, align: 'c', color: '#ffb347' });
    const rows = Math.min(4, list.length), start = clamp(Math.min(this.sel, list.length - 1) - rows + 1, 0, Math.max(0, list.length - rows));   // four rows; more scroll (the champion's office)
    if (start > 0) drawText(u, '▲', 584, 48, { size: 11, align: 'r', color: UI.dim });
    if (start + rows < list.length) drawText(u, `▼ ${list.length - start - rows}개 더`, 584, 62 + rows * 56 + 2, { size: 11, align: 'r', color: UI.dim });
    list.slice(start, start + rows).forEach((o, k) => {
      const i = start + k, y = 62 + k * 56, on = i === this.sel, ch = CHARACTERS[o.opp];
      rect(u, on ? '#26315f' : '#141a36', 52, y, 536, 52); if (on) rect(u, '#ffd65a', 52, y, 2, 52);
      rect(u, '#05060f', 58, y + 4, 44, 44);
      if (o.open) drawText(u, '?', 80, y + 12, { scale: 2, bold: true, align: 'c', color: '#ffd65a' });   // the open challenge: who answers is shown at the entrance
      else if (ch) drawPortrait(u, ch.look, 'smug', 58, y + 4, 44, { px: 1, dy: 4 }); else { drawText(u, o.mitb ? '래더' : o.mode === 'rumble' ? '럼블' : '태그', 80, y + 18, { size: 11, align: 'c', color: '#ffd65a' }); }
      const tag = o.defense ? '방어전' : o.nonTitle ? '논타이틀' : o.open ? '오픈' : { normal: '일반', challenge: '도전', stip: '특수', event: '이벤트', title: '타이틀', rival: '라이벌', brmatch: 'BLACK ROPE', official: '공식' }[o.kind];
      drawText(u, `[${tag}] ${o.oppName}${o.rank && !o.open ? ` (${o.rank}위)` : ''}`, 110, y + 4, { color: o.kind === 'title' ? '#ffd65a' : '#ffffff' });
      drawText(u, `${matchName(o)} · ${ARENAS[o.arena].name} · AI ${DIFFICULTY[o.difficulty].name} · ${o.day}일까지`, 110, y + 21, { size: 11, color: UI.dim });
      drawText(u, fitText(o.desc, 474), 110, y + 35, { size: 11, color: '#c9d4ff' });
      drawText(u, fmtMoney(o.reward), 580, y + 4, { align: 'r', color: UI.money });
      drawText(u, `명성 +${o.fame}`, 580, y + 21, { size: 11, align: 'r', color: UI.fame });
    });
    const y = 62 + rows * 56;
    rect(u, this.sel === list.length ? '#26315f' : '#141a36', 52, y, start + rows < list.length ? 470 : 536, 14); drawText(u, '닫기', 320, y + 1, { size: 11, align: 'c', color: this.sel === list.length ? '#ffffff' : UI.dim });
    this.foot(u, '↑↓ 고르기 · Enter/E 계약 · Esc 닫기', 300);
    drawText(u, '부상과 피로는 경기 결과에 영향을 준다. 무리한 일정은 피하자.', 320, 316, { size: 11, align: 'c', color: UI.faint });
  }
}

// ---- match list (arena staff) ----
export class ArenaMenu extends Menu {
  constructor(W) {
    super(W);
    const d = this.c.d, r = new RNG(d.season * 500 + d.day * 3 + d.slot);
    const pool = ['taesan', 'haneul', 'neon', 'mandeok', 'dongsu', 'bokja', 'dueok', 'palcho', 'baeksang', 'bjorn', 'baekpa', 'dohyun'];
    this.free = r.shuffle(pool).slice(0, 2).map((id, i) => ({ opp: id, oppName: CHARACTERS[id].name, mode: i ? 'pin' : 'single', arena: r.pick(['hall', 'pier']), reward: 0, fame: 0, kind: 'free', difficulty: d.season >= 2 ? 'hard' : r.pick(['easy', 'normal']), desc: '자유 경기: 기록과 부상은 남지만 랭킹은 그대로.' }));
    this.items = [];
    if (this.W.canCashIn) {
      const champion = CHARACTERS[this.c.champion];
      const target = champion ? `${champion.name}에게 도전` : '공석 벨트 결정전';
      this.items.push({ label: `머니 인 더 뱅크 캐시인 · ${target}`, sub: `3인 챔피언십 · ${this.c.mitbDays}일 남음`, act: () => {
        this.W.closeTop();
        this.W.startPlayerCashIn();
      } });
    }
    if (d.contract) {
      const ct = d.contract, arena = ct.title || ct.mitb ? this.c.titleVenue.arena : ct.arena || 'hall';
      const name = ct.kind === 'event' ? ct.oppName : `${matchName(ct)} · ${ct.oppName}`;
      this.items.push({ label: `계약 경기 · ${name}`, sub: `${ARENAS[arena].name} · ${ct.day}일까지 · 보수 ${fmtMoney(ct.reward)}`, act: () => { this.W.closeTop(); this.W.startBookedMatch(); } });
    } else for (const o of this.c.featuredMatches()) {
      const name = o.kind === 'event' ? o.oppName : `${matchName(o)} · ${o.oppName}`;
      this.items.push({ label: `${name} 참가`, sub: `${ARENAS[o.arena || 'hall'].name} · ${o.day}일까지 · 보수 ${fmtMoney(o.reward)}`, act: () => { this.W.closeTop(); this.W.enterFeaturedMatch(o); } });
    }
    const wf = this.c.weeklyOffer();
    if (wf) this.items.push({ label: `주간 파이널: ${wf.oppName} (${wf.rank}위)`, sub: `보너스 경기 · AI ${DIFFICULTY[wf.difficulty].name} · 이기면 기술 전수 + ${fmtMoney(wf.reward)}`, act: () => { this.W.closeTop(); this.W.startMatch('weekly', wf); } });
    for (const f of this.free) this.items.push({ label: `자유 경기: ${f.oppName}`, sub: `${MODES[f.mode].name} · ${ARENAS[f.arena].name} · 이기면 소액 보수`, act: () => { this.W.closeTop(); this.W.startMatch('free', f); } });
    this.items.push({ label: '연습 경기 (기록·부상 없음)', sub: '상대 행동을 바꿔 가며 연습', act: () => { this.W.closeTop(); this.W.startMatch('practice', { opp: this.free[0].opp }); } });
    this.items.push({ label: '닫기', act: () => this.W.closeTop() });
  }
  update(dt) { super.update(dt); this.nav(this.items.length); if (this.back()) return; if (this.ok()) { this.game.audio.sfx('ok'); this.items[this.sel].act(); } }
  draw(u) {
    const rows = Math.min(7, this.items.length), start = Math.max(0, this.sel - rows + 1);
    this.frame(u, '오늘의 대진', 80, 30, 480, 64 + rows * 34, '#ff5fa2');
    this.items.slice(start, start + rows).forEach((it, i) => { const y = 56 + i * 34, on = start + i === this.sel; rect(u, on ? '#26315f' : '#141a36', 92, y, 456, 30); if (on) rect(u, '#ff5fa2', 92, y, 2, 30); drawText(u, it.label, 100, y + 3, { color: on ? '#ffffff' : '#c9d4ff' }); if (it.sub) drawText(u, it.sub, 100, y + 17, { size: 11, color: UI.dim }); });
    if (start > 0) drawText(u, '▲', 548, 40, { size: 11, align: 'r', color: UI.dim });   // more rows above / below the seven shown
    if (start + rows < this.items.length) drawText(u, '▼', 548, 72 + rows * 34, { size: 11, align: 'r', color: UI.dim });
    this.foot(u, '↑↓ 고르기 · Enter/E 결정 · Esc 닫기', 72 + rows * 34);
  }
}

// ---- shop ----
export class ShopMenu extends Menu {
  constructor(W, deal = null) { super(W); this.tab = 0; this.deal = deal; }
  list() {
    if (this.deal) return discountStock(this.deal, SHOP_ITEMS.filter(i => (i.kind === 'item' || i.kind === 'gear') && !i.rare));
    const k = ['item', 'gear', 'outfit', 'book'][this.tab];
    return SHOP_ITEMS.filter(i => i.kind === k && !i.rare);
  }
  price(it) {
    const d = this.c.d, p = mPrice(d, 'shop', it.id, it.kind === 'item' ? salePrice(d, it.price) : it.price);
    return this.deal ? discountPrice(p) : p;
  }
  update(dt) {
    super.update(dt);
    const inp = this.game.input, A = this.game.audio, c = this.c, d = c.d, L = this.list();
    if (!this.deal && (inp.pressed('left') || inp.pressed('right'))) { this.tab = (this.tab + (inp.pressed('left') ? 3 : 1)) % 4; this.sel = 0; A.sfx('ui'); }
    this.nav(L.length);
    if (this.back()) return;
    if (this.ok() && L[this.sel]) {
      const it = L[this.sel];
      if (it.kind === 'book') { this.book(it); return; }
      if (it.kind !== 'item' && d.owned.includes(it.id)) { this.equip(it); return; }
      if (it.kind === 'item' && mStock(d, 'shop', it.id) === 0) { A.sfx('deny'); this.W.toast('오늘은 다 팔렸다. 내일 다시 들어온다.', '#ff8a8a'); return; }
      if (!c.pay(this.price(it))) { A.sfx('deny'); this.W.toast('돈이 모자란다', '#ff8a8a'); return; }
      A.sfx('buy'); mBought(d, 'shop', it.id);
      if (it.kind === 'item') { d.items[it.id] = (d.items[it.id] || 0) + 1; this.W.toast(`${it.name} 구입 (소지 ${d.items[it.id]})`, '#9be36b'); }
      else { d.owned.push(it.id); this.equip(it); }
      c.save();
    }
  }
  bookOwned(it) { const d = this.c.d; return it.learn ? d.known.includes(it.learn) : it.free || d.owned.includes(it.id); }
  bookInUse(it) { const m = this.c.d.moves; return it.top === 'stand' ? (m.topStand || 'missileDropkick') === it.move : it.top === 'down' ? m.topDown === it.move : false; }
  book(it) {
    const c = this.c, d = c.d, A = this.game.audio;
    if (it.learn && d.known.includes(it.learn)) { A.sfx('deny'); this.W.toast('이미 배운 기술이다. Tab → 기술에서 장착하자.'); return; }
    if (!this.bookOwned(it)) { if (!c.pay(this.price(it))) { A.sfx('deny'); this.W.toast('돈이 모자란다', '#ff8a8a'); return; } A.sfx('buy'); mBought(d, 'shop', it.id); if (!it.learn) d.owned.push(it.id); }
    if (it.learn) { c.learn(it.learn); this.W.toast(learnedText(it.learn), '#6be38a'); }
    else { if (it.top === 'stand') d.moves.topStand = it.move; else d.moves.topDown = it.move; A.sfx('good'); this.W.toast(`코너 기술 변경: ${ATTACKS[it.move].name} (${it.top === 'stand' ? '서 있는 상대' : '누운 상대'})`, '#6be38a'); }
    c.save();
  }
  equip(it) {
    const d = this.c.d, A = this.game.audio;
    if (it.kind === 'gear') { if (d.gear[it.slot] === it.id) { delete d.gear[it.slot]; this.W.toast(`${it.name} 해제`); } else { d.gear[it.slot] = it.id; this.W.toast(`${it.name} 장착!`, '#6be38a'); } }
    else { d.outfit = d.outfit || []; const i = d.outfit.indexOf(it.id); if (i >= 0) { d.outfit.splice(i, 1); this.W.toast(`${it.name} 벗음`); } else { d.outfit.push(it.id); this.W.toast(`${it.name} 착용!`, '#6be38a'); } this.W.player.look = this.c.look(); this.W.player.tails = null; }
    A.sfx('ok'); this.c.save();
  }
  draw(u) {
    const d = this.c.d, L = this.list();
    this.frame(u, this.deal ? '돛대 상회 · 로비 특가' : '돛대 상회', 60, 30, 520, 296, '#ffb347');
    if (this.deal) drawText(u, '오늘 로비에서만 25% 추가 할인', 320, 53, { size: 11, align: 'c', color: '#ff8fc4' });
    else ['소모품', '장비', '의상', '기술의 서'].forEach((t, i) => { const x = 140 + i * 100, on = i === this.tab; rect(u, on ? '#5a3a1a' : '#1a1a2a', x - 40, 50, 80, 16); drawText(u, t, x, 52, { size: 11, align: 'c', color: on ? '#ffd65a' : UI.dim }); });
    drawText(u, '소지금 ' + this.c.money(), 568, 282, { size: 11, align: 'r', color: UI.money });
    L.forEach((it, i) => {
      const y = 74 + i * 30, on = i === this.sel, own = d.owned.includes(it.id), worn = (d.gear[it.slot] === it.id) || (d.outfit || []).includes(it.id);
      rect(u, on ? '#3a2a1a' : '#141a36', 72, y, 496, 27); if (on) rect(u, '#ffb347', 72, y, 2, 27);
      const bk = it.kind === 'book', bOwn = bk && this.bookOwned(it), bUse = bk && this.bookInUse(it);
      drawText(u, it.name + (it.kind === 'item' ? ` (보유 ${d.items[it.id] || 0})` : bk ? (bUse ? ' [사용 중]' : bOwn ? (it.learn ? ' [습득]' : ' [보유]') : '') : worn ? ' [착용 중]' : own ? ' [보유]' : ''), 80, y + 2, { color: on ? '#ffffff' : '#e6d8c0' });
      drawText(u, it.desc, 80, y + 15, { size: 11, color: UI.dim });
      if (bk) drawText(u, bOwn ? (it.learn ? '' : bUse ? '' : '바꾸기') : fmtMoney(this.price(it)), 560, y + 6, { align: 'r', color: bOwn ? '#6be38a' : UI.money });
      else drawText(u, it.kind !== 'item' && own ? (worn ? '해제' : '착용') : fmtMoney(this.price(it)), 560, y + 6, { align: 'r', color: it.kind !== 'item' && own ? '#6be38a' : this.price(it) < it.price ? '#ff8fc4' : UI.money });
      if (it.kind === 'item') { const s = mStock(d, 'shop', it.id), tr = mTrend(d, 'shop', it.id); if (s != null) drawText(u, s ? `남은 ${s}개` : '품절', 486, y + 6, { size: 11, align: 'r', color: s ? '#ffb347' : '#ff5b5b' }); if (tr) drawText(u, tr === 'up' ? '▲' : '▼', 566, y + 15, { size: 11, align: 'r', color: tr === 'up' ? '#ff8a8a' : '#6be38a' }); }
    });
    if (saleOn(d)) drawText(u, '오늘은 항구 대세일! 소모품 30% 할인', 320, 296, { size: 11, align: 'c', color: '#ff8fc4' });
    else { const n = marketNote(d, 'shop'); if (n) drawText(u, n, 320, 296, { size: 11, align: 'c', color: '#ffd65a' }); }
    this.foot(u, this.deal ? '↑↓ 고르기 · Enter 구입/착용 · Esc 나가기' : this.tab === 3 ? '←→ 분류 · Enter 사기/바꾸기 · 배운 잡기 기술은 Tab → 기술에서 장착' : '←→ 분류 · Enter 구입/착용 · Esc 나가기', 312);
  }
}

// ---- clinic ----
export class ClinicMenu extends Menu {
  constructor(W, o = {}) { super(W); this.ship = !!o.ship; }   // ship: the LEVIATHAN's infirmary (3, 6, 9F): the same prices, no overnight stay
  opts() {
    const d = this.c.d, inj = d.injury, k = saleOn(d) ? .7 : 1;
    const full = mPrice(d, 'clinic', 'full', Math.round(Math.max(7000, inj * 1050) * k / 1000) * 1000), part = mPrice(d, 'clinic', 'part', Math.round(17600 * k / 100) * 100), stay = mPrice(d, 'clinic', 'stay', Math.round(Math.max(13000, inj * 900 + 7500) * k / 1000) * 1000);
    return [
      { label: '응급 처치', sub: `부상 -16 · ${fmtMoney(part)}`, price: part, act: () => this.treat(16, part, 0) },
      { label: '정밀 치료', sub: `부상 전부 · ${fmtMoney(full)} · 시간 1칸`, price: full, act: () => this.treat(100, full, 1) },
      ...(this.ship ? [] : [{ label: '입원 치료', sub: `부상 전부 + 피로 0 · ${fmtMoney(stay)} · 다음 날 아침까지`, price: stay, act: () => this.hospital(stay) }]),
      { label: '나가기', act: () => this.W.closeTop() },
    ];
  }
  treat(pts, price, slots) {
    const c = this.c, A = this.game.audio;
    if (c.d.injury <= 0) { this.W.toast('치료할 부상이 없다'); return; }
    if (!c.pay(price)) { A.sfx('deny'); this.W.toast('치료비가 모자란다. 하역장 아르바이트로 벌 수 있다.', '#ff8a8a'); return; }
    mBought(c.d, 'clinic', slots ? 'full' : 'part');
    const healed = c.healInjury(pts);
    if (slots) c.spendSlot(slots).forEach(m => this.W.toast(m, '#ffb347'));
    A.sfx('heal'); this.W.toast(`부상 -${Math.round(healed)}% (남은 부상 ${Math.round(c.d.injury)}%)`, '#c86bff'); c.save();
  }
  hospital(price) {
    const c = this.c, A = this.game.audio;
    if (!c.pay(price)) { A.sfx('deny'); this.W.toast('입원비가 모자란다', '#ff8a8a'); return; }
    mBought(c.d, 'clinic', 'stay');
    c.healInjury(100); c.d.fatigue = 0;
    this.W.closeTop(); this.W.doSleep(); A.sfx('heal'); this.W.toast('입원 치료를 받았다. 몸이 가볍다!', '#c86bff');
  }
  update(dt) { super.update(dt); const o = this.opts(); this.nav(o.length); if (this.back()) return; if (this.ok()) { this.game.audio.sfx('ok'); o[this.sel].act(); } }
  draw(u) {
    const d = this.c.d, inj = d.injury, lvl = this.c.injuryLevel, col = lvl === 'danger' ? '#ff5b5b' : lvl === 'warn' ? '#ffb347' : UI.inj;
    this.frame(u, this.ship ? '선내 의무실 — 부상 진료 (유료)' : '항구의원 — 부상 진료', 80, 34, 480, 290, '#6be3c8');
    icon(u, 'bandage', 104, 64, col, { scale: 2 });
    drawText(u, '부상 게이지', 128, 62, { color: col });
    gauge(u, 128, 82, 300, 12, inj / 100, 'inj', { col, colD: '#3a1450' });
    drawText(u, Math.round(inj) + '%', 436, 80, { color: col, bold: true });
    rect(u, '#ffb347', 128 + 300 * B.injuryWarn / 100, 78, 1, 20); rect(u, '#ff5b5b', 128 + 300 * B.injuryDanger / 100, 78, 1, 20);
    drawText(u, '주의', 128 + 300 * B.injuryWarn / 100, 98, { size: 11, align: 'c', color: '#ffb347' }); drawText(u, '위험', 128 + 300 * B.injuryDanger / 100, 98, { size: 11, align: 'c', color: '#ff5b5b' });
    drawText(u, inj >= 100 ? '…' : lvl === 'danger' ? '위험: 경기에서 100%가 되면 선수 생명이 끝납니다.' : lvl === 'warn' ? '주의: 부상이 쌓였습니다. 치료를 권합니다.' : '경기에서 받은 피해만큼 조금씩 쌓입니다. 쉬어도 낫지 않습니다.', 320, 112, { size: 11, align: 'c', color: '#eef2ff' });
    const o = this.opts();
    o.forEach((it, i) => { const y = 140 + i * 36, on = i === this.sel; rect(u, on ? '#1f4a4a' : '#141a36', 100, y, 440, 32); if (on) rect(u, '#6be3c8', 100, y, 2, 32); drawText(u, it.label, 110, y + 3, { color: on ? '#ffffff' : '#c9e8e0' }); if (it.sub) drawText(u, it.sub, 110, y + 18, { size: 11, color: UI.dim }); });
    drawText(u, '소지금 ' + this.c.money() + `  ·  붕대 ${d.items.bandage || 0} / 고급 붕대 ${d.items.bigBandage || 0} (Tab→소지품)`, 320, 290, { size: 11, align: 'c', color: UI.dim });
    if (saleOn(d)) drawText(u, '오늘은 항구 대세일! 치료비 30% 할인', 320, 126, { size: 11, align: 'c', color: '#ff8fc4' });
    else { const n = marketNote(d, 'clinic'); if (n) drawText(u, n, 320, 128, { size: 11, align: 'c', color: '#ffd65a' }); }
    this.foot(u, '↑↓ 고르기 · Enter/E 치료 · Esc 나가기', 306);
  }
}

// ---- travelling merchant: rare goods for one day ----
export class MerchantMenu extends Menu {
  constructor(W, deal = null) { super(W); this.deal = deal; }
  stock() {
    const d = this.c.d, r = new RNG(d.day * 17 + d.season * 3), ordinary = r.shuffle(RARE_ITEMS.filter(i => !i.many)).slice(0, 4);
    ordinary.push(RARE_ITEMS.find(i => i.many));
    return this.deal ? discountStock(this.deal, ordinary) : ordinary;
  }
  price(item) {
    const p = mPrice(this.c.d, 'merchant', item.id, item.price);
    return this.deal ? discountPrice(p) : p;
  }
  update(dt) {
    super.update(dt); const L = this.stock(), c = this.c, d = c.d, A = this.game.audio;
    this.nav(L.length + 1);
    if (this.back()) return;
    if (this.ok()) {
      if (this.sel === L.length) { this.W.closeTop(); return; }
      const it = L[this.sel], bought = d.flags.merchant && d.flags.merchant.day === d.day ? d.flags.merchant.ids : [];
      if (!it.many && bought.includes(it.id)) { A.sfx('deny'); this.W.toast('이건 오늘 한 개뿐이었어!', '#ff8a8a'); return; }
      if (!c.pay(this.price(it))) { A.sfx('deny'); this.W.toast('돈이 모자란다', '#ff8a8a'); return; }
      mBought(d, 'merchant', it.id);
      d.flags.merchant = { day: d.day, ids: [...bought, it.id] };
      if (it.buff) Object.assign(d.buffs, it.buff);
      if (it.now) { if (it.now.fat) d.fatigue = Math.max(0, d.fatigue - it.now.fat); if (it.now.inj) c.healInjury(it.now.inj); }
      if (it.give) d.items[it.give] = (d.items[it.give] || 0) + 1;
      if (it.learnMove) { c.learn(it.learnMove); this.W.toast(learnedText(it.learnMove), '#6be38a'); }
      A.sfx('buy'); this.W.toast(`${it.name} 구입! ${it.desc}`, '#9be36b'); c.save();
    }
  }
  draw(u) {
    const d = this.c.d, L = this.stock(), bought = d.flags.merchant && d.flags.merchant.day === d.day ? d.flags.merchant.ids : [];
    this.frame(u, '떠돌이 상인 보부의 보따리', 60, 30, 520, 300, '#c98aff');
    drawText(u, this.deal ? '오늘 로비 특가 · 25% 추가 할인' : '오늘만 파는 물건. 내일이면 다음 항구로 떠난다.' + (marketNote(d, 'merchant') ? ' · ' + marketNote(d, 'merchant') : ''), 320, 50, { size: 11, align: 'c', color: '#e0c8ff' });
    L.forEach((it, i) => { const y = 70 + i * 36, on = i === this.sel, sold = !it.many && bought.includes(it.id); rect(u, on ? '#3a2a5a' : '#141a36', 72, y, 496, 32); if (on) rect(u, '#c98aff', 72, y, 2, 32); drawText(u, it.name + (sold ? ' [품절]' : ''), 80, y + 3, { color: sold ? UI.faint : on ? '#ffffff' : '#e6d8ff' }); drawText(u, it.desc, 80, y + 18, { size: 11, color: UI.dim }); drawText(u, fmtMoney(this.price(it)), 560, y + 9, { align: 'r', color: UI.money }); });
    const y = 70 + L.length * 36; rect(u, this.sel === L.length ? '#3a2a5a' : '#141a36', 72, y, 496, 18); drawText(u, '나가기', 320, y + 2, { size: 11, align: 'c', color: this.sel === L.length ? '#ffffff' : UI.dim });
    drawText(u, '소지금 ' + this.c.money(), 320, 296, { size: 11, align: 'c', color: UI.money });
    this.foot(u, '↑↓ 고르기 · Enter/E 사기 · Esc 나가기', 312);
  }
}

// ---- 웨이브 상회: the dear, better versions; the F+K slot; two books of finishers a day ----
export class WaveMenu extends Menu {
  list() { const c = this.c, d = c.d, got = d.flags.waveBought || []; return WAVE_ITEMS.concat(waveBooks(d, c.finKnown())).filter(it => !(it.once && got.includes(it.id)) && !(it.id === 'slotF' && d.flags.slotF)); }
  update(dt) {
    super.update(dt); const L = this.list(), c = this.c, d = c.d, A = this.game.audio;
    this.nav(L.length + 1);
    if (this.back()) return;
    if (!this.ok()) return;
    if (this.sel === L.length) { this.W.closeTop(); return; }
    const it = L[this.sel], p = mPrice(d, 'wave', it.id, it.price);
    if (it.weight && c.weightGain >= WEIGHT_FOOD_CAP) { A.sfx('deny'); this.W.toast('정식으로 늘릴 수 있는 체중 한도에 도달했다.', '#ff8a8a'); return; }
    if (it.many && mStock(d, 'wave', it.id) === 0) { A.sfx('deny'); this.W.toast('오늘 물량은 다 나갔습니다. 다음 배로 들어옵니다.', '#ff8a8a'); return; }
    if (!(it.weight ? c.buyWeightFood(it.weight, p) : c.pay(p))) { A.sfx('deny'); this.W.toast('돈이 모자란다. 웨이브 상회는 비싸다.', '#ff8a8a'); return; }
    mBought(d, 'wave', it.id);
    if (it.once) d.flags.waveBought = (d.flags.waveBought || []).concat([it.id]);
    if (it.id === 'slotF') d.flags.slotF = 1;
    if (it.give) d.items[it.give] = (d.items[it.give] || 0) + 1;
    if (it.buff) Object.assign(d.buffs, it.buff);
    if (it.now) { if (it.now.fat) d.fatigue = Math.max(0, d.fatigue - it.now.fat); if (it.now.inj) c.healInjury(it.now.inj); }
    if (it.fin) { c.learnFinisher(it.fin); }
    A.sfx('buy'); this.W.toast(`${it.name}: ${it.desc}`, '#49d6ff'); c.save(); this.sel = Math.min(this.sel, this.list().length);
  }
  draw(u) {
    const d = this.c.d, L = this.list();
    this.frame(u, '웨이브 상회 — 부두 입고품', 60, 26, 520, 306, '#49d6ff');
    drawText(u, '비싼 것만 판다. 대신 확실하다.' + (marketNote(d, 'wave') ? ' · ' + marketNote(d, 'wave') : ''), 320, 49, { size: 11, align: 'c', color: '#bff3ff' });
    L.forEach((it, i) => { const y = 62 + i * 24, on = i === this.sel; rect(u, on ? '#14405a' : '#141a36', 72, y, 496, 23); if (on) rect(u, '#49d6ff', 72, y, 2, 23); drawText(u, it.name, 80, y + 1, { size: 11, color: on ? '#ffffff' : '#d8f4ff', bold: true }); drawText(u, it.desc, 80, y + 12, { size: 11, color: UI.dim }); drawText(u, fmtMoney(mPrice(d, 'wave', it.id, it.price)), 560, y + 5, { align: 'r', color: UI.money }); if (it.many) { const s = mStock(d, 'wave', it.id); if (s != null) drawText(u, s ? `남은 ${s}` : '품절', 470, y + 5, { size: 11, align: 'r', color: s ? '#ffb347' : '#ff5b5b' }); } });
    const y = 62 + L.length * 24; rect(u, this.sel === L.length ? '#14405a' : '#141a36', 72, y, 496, 18); drawText(u, '나가기', 320, y + 2, { size: 11, align: 'c', color: this.sel === L.length ? '#ffffff' : UI.dim });
    drawText(u, '소지금 ' + this.c.money(), 320, 300, { size: 11, align: 'c', color: UI.money });
    this.foot(u, '↑↓ 고르기 · Enter/E 사기 · Esc 나가기', 316);
  }
}

// ---- vending machine: small, cheap, three a day ----
export class VendingMenu extends Menu {
  opts() { const d = this.c.d; return this.baseOpts().map(it => (it.price ? Object.assign({}, it, { price: mPrice(d, 'vending', it.label, it.price), stock: null }) : it)); }
  baseOpts() {
    return [
      { label: '이온 음료', price: 3000, sub: '피로 -12', fn: d => { d.fatigue = Math.max(0, d.fatigue - 12); } },
      { label: '단백질 셰이크', price: 6000, sub: '피로 -6 · 다음 훈련 효과 +15%', fn: d => { d.fatigue = Math.max(0, d.fatigue - 6); d.buffs.train = 1.15; } },
      { label: '번개 에너지', price: 5000, sub: '다음 경기를 피니셔 게이지 12로 시작 · 피로 +4', fn: d => { d.buffs.finStart = Math.max(d.buffs.finStart || 0, 12); d.fatigue = Math.min(100, d.fatigue + 4); } },
      { label: '나가기', close: 1 },
    ];
  }
  left() { const d = this.c.d, v = d.flags.vend; return 3 - (v && v.day === d.day ? v.n : 0); }
  update(dt) {
    super.update(dt); const o = this.opts(), c = this.c, d = c.d, A = this.game.audio;
    this.nav(o.length);
    if (this.back()) return;
    if (!this.ok()) return;
    const it = o[this.sel];
    if (it.close) { this.W.closeTop(); return; }
    if (this.left() <= 0) { A.sfx('deny'); this.W.toast('오늘은 더 마시면 배탈 난다. (하루 3잔)', '#ff8a8a'); return; }
    if (it.stock === 0) { A.sfx('deny'); this.W.toast('오늘은 다 떨어졌다. 내일 다시!', '#ff8a8a'); return; }
    if (!c.pay(it.price)) { A.sfx('deny'); this.W.toast('돈이 모자란다', '#ff8a8a'); return; }
    it.fn(d); const v = d.flags.vend; d.flags.vend = { day: d.day, n: (v && v.day === d.day ? v.n : 0) + 1 };
    A.sfx('coin'); mBought(d, 'vending', it.label); this.W.toast(`${it.label}: ${it.sub}`, '#9be36b'); c.save();
  }
  draw(u) {
    this.frame(u, '자판기', 150, 70, 340, 210, '#49d6ff');
    this.opts().forEach((it, i) => { const y = 96 + i * 34, on = i === this.sel; rect(u, on ? '#1f3a5a' : '#141a36', 162, y, 316, 30); drawText(u, it.label, 172, y + 3, { color: on ? '#ffffff' : '#c9e8ff' }); drawText(u, it.sub || '', 172, y + 17, { size: 11, color: UI.dim }); if (it.price) drawText(u, fmtMoney(it.price), 470, y + 8, { align: 'r', color: UI.money }); });
    this.opts().forEach((it, i) => { if (it.stock != null) drawText(u, it.stock ? `남은 ${it.stock}` : '품절', 404, 96 + i * 34 + 9, { size: 11, align: 'r', color: it.stock ? '#ffb347' : '#ff5b5b' }); });
    { const n = marketNote(this.c.d, 'vending'); if (n) drawText(u, n, 320, 222, { size: 11, align: 'c', color: '#ffd65a' }); }
    drawText(u, `오늘 남은 횟수 ${this.left()}/3`, 320, 236, { size: 11, align: 'c', color: this.left() ? '#9be36b' : '#ff8a8a' });
    this.foot(u, '↑↓ 고르기 · Enter/E 사기 · Esc 나가기', 258);
  }
}

// ---- food stall ----
export class FoodMenu extends Menu {
  opts() { const d = this.c.d; return this.baseOpts().map(it => (it.price ? Object.assign({}, it, { price: mPrice(d, 'food', it.label, it.price), stock: mStock(d, 'food', it.label) }) : it)); }
  baseOpts() {
    return [
      { label: '어묵탕', price: 4000, sub: '피로 -15', fn: d => { d.fatigue = Math.max(0, d.fatigue - 15); } },
      { label: '해물파전', price: 9000, sub: '다음 경기: 피니셔 게이지 20으로 시작', fn: d => { d.flags.pajeon = 1; } },
      { label: '돼지국밥', price: 7000, sub: '피로 -32 · 시간 1칸', fn: (d, c) => { d.fatigue = Math.max(0, d.fatigue - 32); c.spendSlot(1).forEach(m => this.W.toast(m, '#ffb347')); } },
      { label: '소문 듣기', price: 0, sub: '공짜', gossip: 1 },
      { label: '나가기', price: 0, close: 1 },
    ];
  }
  update(dt) {
    super.update(dt); const o = this.opts(), c = this.c, d = c.d, A = this.game.audio;
    this.nav(o.length);
    if (this.back()) return;
    if (this.ok()) {
      const it = o[this.sel];
      if (it.close) { this.W.closeTop(); return; }
      if (it.gossip) { this.W.closeTop(); this.W.say([{ who: 'auntie', text: this.gossip() }]); return; }
      if (it.stock === 0) { A.sfx('deny'); this.W.toast('오늘은 다 떨어졌다. 내일 다시!', '#ff8a8a'); return; }
    if (!c.pay(it.price)) { A.sfx('deny'); this.W.toast('돈이 모자라', '#ff8a8a'); return; }
      it.fn(d, c); A.sfx('coin'); mBought(d, 'food', it.label); this.W.toast(`${it.label} 맛있게 먹었다! ${it.sub}`, '#9be36b'); c.save();
    }
  }
  gossip() {
    const d = this.c.d, ct = d.contract, r = new RNG(d.day);
    if (ct && CHARACTERS[ct.opp]) { const ch = CHARACTERS[ct.opp], F = FINISHERS[ch.finisher]; return `${ch.name} 말이야? ${F.type === 'grab' ? `그 사람 마지막 기술 "${F.name}"은 붙잡는 기술이래. 게이지가 가득 차면 거리를 둬.` : F.type === 'dive' ? `"${F.name}"은 높이 뛰어서 덮치는 거래. 뛰는 걸 보면 옆으로 빠져.` : F.type === 'strike' ? `"${F.name}"은 달려들며 치는 기술이래. 막을 수 있다더라, S로.` : F.type === 'stance' ? `"${F.name}"은 받아치는 자세래. 그 자세일 때 때리면 안 된대.` : `"${F.name}"… 무거운 몸으로 덮친대. 멀리 피해.`}`; }
    return r.pick(['서도현이 요즘 밤마다 혼자 훈련한대. 너 때문인가 봐.', '안개왕은 경기 전날엔 등대 근처를 걷는대.', '강태산은 원래 부두 크레인 기사였어. 사람도 화물처럼 든다니까.', '네온 제이는 관중이 시끄러울수록 무서워져.', '하역장 장 반장이 요즘 사람을 구하더라.', '의원 한 선생이 레슬러들한테 제일 무서운 사람이야. 잔소리가 아주…']);
  }
  draw(u) {
    this.frame(u, '순덕 포차', 120, 60, 400, 230, '#ff8a9a');
    this.opts().forEach((it, i) => { const y = 88 + i * 34, on = i === this.sel; rect(u, on ? '#4a1a2a' : '#141a36', 134, y, 372, 30); drawText(u, it.label, 144, y + 3, { color: on ? '#ffffff' : '#f0d0d8' }); drawText(u, it.sub || '', 144, y + 17, { size: 11, color: UI.dim }); if (it.price) drawText(u, fmtMoney(it.price), 498, y + 8, { align: 'r', color: UI.money }); });
    this.opts().forEach((it, i) => { if (it.stock != null) drawText(u, it.stock ? `남은 ${it.stock}` : '품절', 420, 88 + i * 34 + 9, { size: 11, align: 'r', color: it.stock ? '#ffb347' : '#ff5b5b' }); });
    { const n = marketNote(this.c.d, 'food'); if (n) drawText(u, n, 320, 248, { size: 11, align: 'c', color: '#ffd65a' }); }
    drawText(u, '피로가 높으면 훈련 효과가 떨어지고 경기에서 부상이 더 쌓인다.', 320, 262, { size: 11, align: 'c', color: UI.faint });
    this.foot(u, '↑↓ 고르기 · Enter/E 주문 · Esc 나가기', 276);
  }
}

// ---- a counter on the LEVIATHAN: the diner, the VIP lounge, the prop shop (o: title, sub, col, items, onBuy, foot)
export class StockMenu extends Menu {
  constructor(W, o) { super(W); this.o = o; }
  update(dt) {
    super.update(dt); const L = this.o.items, c = this.c, d = c.d, A = this.game.audio;
    this.nav(L.length + 1);
    if (this.back()) return;
    if (!this.ok()) return;
    if (this.sel === L.length) { this.W.closeTop(); return; }
    const it = L[this.sel];
    if (this.o.can && !this.o.can(it)) { A.sfx('deny'); this.W.toast(this.o.why ? this.o.why(it) : '살 수 없다', '#ff8a8a'); return; }
    if (!c.pay(it.price)) { A.sfx('deny'); this.W.toast('돈이 모자란다', '#ff8a8a'); return; }
    if (it.now) { if (it.now.fat) d.fatigue = Math.max(0, d.fatigue - it.now.fat); if (it.now.inj) c.healInjury(it.now.inj); }
    if (it.buff) Object.assign(d.buffs, it.buff);
    if (this.o.onBuy) this.o.onBuy(it);
    A.sfx('buy'); this.W.toast(`${it.name}: ${it.desc}`, '#9be36b'); c.save();
  }
  draw(u) {
    const L = this.o.items, col = this.o.col || '#49d6ff';
    this.frame(u, this.o.title, 80, 40, 480, 70 + L.length * 32 + 52, col);
    if (this.o.sub) drawText(u, this.o.sub, 320, 60, { size: 11, align: 'c', color: UI.dim });
    L.forEach((it, i) => { const y = 78 + i * 32, on = i === this.sel, note = this.o.note ? this.o.note(it) : ''; rect(u, on ? '#26315f' : '#141a36', 94, y, 452, 28); if (on) rect(u, col, 94, y, 2, 28); drawText(u, it.name, 104, y + 2, { size: 11, color: on ? '#ffffff' : '#d8e0ff', bold: true }); drawText(u, it.desc + (note ? ' · ' + note : ''), 104, y + 15, { size: 11, color: UI.dim }); drawText(u, fmtMoney(it.price), 536, y + 8, { size: 11, align: 'r', color: UI.money }); });
    const y = 78 + L.length * 32; rect(u, this.sel === L.length ? '#26315f' : '#141a36', 94, y, 452, 18); drawText(u, '나가기', 320, y + 2, { size: 11, align: 'c', color: this.sel === L.length ? '#ffffff' : UI.dim });
    drawText(u, '소지금 ' + this.c.money() + (this.o.foot ? ' · ' + this.o.foot : ''), 320, y + 24, { size: 11, align: 'c', color: UI.money });
  }
}

// ---- learning moves ----
export class LearnMenu extends Menu {
  constructor(W, by) { super(W); this.by = by; }
  list() { return LEARNABLE.filter(l => l.by === this.by); }
  update(dt) {
    super.update(dt); const L = this.list(), c = this.c, d = c.d, A = this.game.audio;
    this.nav(L.length);
    if (this.back()) return;
    if (this.ok() && L[this.sel]) {
      const l = L[this.sel];
      if (d.known.includes(l.id)) { this.W.toast(`이미 배운 기술. Tab → 기술 → ${moveSlotName(l.id)}에서 장착하자.`); return; }
      if (this.by === 'rival' && !(d.flags.dojo_gosu || d.flags.dojo_ironma)) { A.sfx('deny'); this.W.toast('도장 깨기에서 한 번은 이겨야 가르쳐 준다', '#ff8a8a'); return; }
      if (d.fame < l.fame) { A.sfx('deny'); this.W.toast(`명성 ${l.fame} 이상 필요`, '#ff8a8a'); return; }
      if (!c.pay(l.cost)) { A.sfx('deny'); this.W.toast('수업료가 모자란다', '#ff8a8a'); return; }
      c.learn(l.id); A.sfx('good'); this.W.toast(learnedText(l.id), '#6be38a'); c.save();
    }
  }
  draw(u) {
    const d = this.c.d, L = this.list();
    this.frame(u, this.by === 'rival' ? '철썩 짐의 기술' : '백 관장의 기술 교실', 70, 30, 500, 300, '#6be38a');
    L.forEach((l, i) => { const m = MOVES[l.id], y = 56 + i * 32, on = i === this.sel, has = d.known.includes(l.id); rect(u, on ? '#1f3a2a' : '#141a36', 82, y, 476, 29); drawText(u, m.name + (has ? ' [습득]' : ''), 90, y + 2, { color: has ? UI.faint : on ? '#ffffff' : '#c9e8d0' }); drawText(u, m.desc, 90, y + 16, { size: 11, color: UI.dim }); drawText(u, has ? '' : fmtMoney(l.cost), 550, y + 2, { align: 'r', color: UI.money }); drawText(u, has ? '' : `명성 ${l.fame}`, 550, y + 16, { size: 11, align: 'r', color: d.fame >= l.fame ? UI.fame : '#ff8a8a' }); });
    this.foot(u, '↑↓ 고르기 · Enter/E 배우기 · Esc 나가기 · 배운 기술은 Tab → 기술에서 장착', 312);
  }
}

// ---- 시너지: which ones this career can see (the dictionary: 백 관장's; 학원's too with the textbook)
export function synRows(d, where) {
  const all = Object.keys(SYNERGY).filter(id => (where === 'trainer' ? SYNERGY[id].kind === 'syn' : where === 'academy' ? SYNERGY[id].kind !== 'syn' : SYNERGY[id].kind === 'syn' || d.synText));
  // the dictionary shows a 시너지 once one of its moves is yours; the shops show all of theirs
  return where ? all : all.filter(id => needMoves(SYNERGY[id]).some(m => d.known.includes(m)));
}
export function synStatus(d, id) { const S = SYNERGY[id]; return (d.syn || []).includes(id) ? 'learned' : needMoves(S).every(m => d.known.includes(m)) ? 'ready' : 'missing'; }
const SYN_COL = { learned: '#6be38a', ready: '#ffd65a', missing: '#7a80a0' }, SYN_TAG = { learned: '익힘', ready: '배울 수 있다', missing: '기술 부족' };
// one row: name, the moves (missing ones marked), where, status, price
function synRow(u, d, id, x, y, w, on, price, free) {
  const S = SYNERGY[id], st = synStatus(d, id);
  rect(u, on ? '#26315f' : '#141a36', x, y, w, 30);
  drawText(u, S.name, x + 8, y + 2, { size: 11, color: on ? '#ffffff' : SYN_COL[st], bold: st !== 'missing' });
  drawText(u, `${SYN_KIND[S.kind]} · ${S.kind === 'syn' ? '백 관장' : '파식대 학원'}`, x + w - 8, y + 2, { size: 11, align: 'r', color: UI.faint });
  let px = x + 8; const parts = synMoves(S);
  parts.forEach((m, i) => { const own = d.known.includes(m) || comboOnly(m), t = synName(m) + (own ? '' : '(미획득)') + (i < parts.length - 1 ? (S.kind === 'chain' ? ' ×2' : ' + ') : ''); if (S.kind === 'chain' && i > 0) return; drawText(u, S.kind === 'chain' ? synName(m) + ' 연속' + (own ? '' : '(미획득)') : t, px, y + 16, { size: 11, color: own ? '#c9d4ff' : '#ff8a8a' }); px += textWidth(t, 11) + 4; });
  drawText(u, price != null ? (st === 'learned' ? SYN_TAG[st] : `${price ? fmtMoney(price) : free ? '무료(공개 스파링 보상)' : '무료(다시 배우기)'} · ${SYN_TAG[st]}`) : SYN_TAG[st], x + w - 8, y + 16, { size: 11, align: 'r', color: SYN_COL[st] });
}
// 백 관장 (lessons on the dummy) and 파식대 학원 (books): pick one, pay, learn
export class SynergyMenu extends Menu {
  constructor(W, where) { super(W); this.where = where; }
  list() { const L = synRows(this.c.d, this.where); return this.where === 'academy' && !this.c.d.synText ? ['_text'].concat(L) : L; }
  price(id) { const d = this.c.d; if (id === '_text') return 50000; return d.synPaid && d.synPaid[id] || this.free(id) ? 0 : SYNERGY[id].cost; }
  // 라이벌전 2차 won: one of 백 관장's lessons on the house (d.flags.synFree, used by the first lesson taken)
  free(id) { const d = this.c.d; return this.where === 'trainer' && !!d.flags.synFree && !(d.synPaid && d.synPaid[id]); }
  update(dt) {
    super.update(dt); const L = this.list(), c = this.c, d = c.d, A = this.game.audio, W = this.W;
    this.nav(L.length);
    if (this.back()) return;
    if (!this.ok() || !L[this.sel]) return;
    const id = L[this.sel];
    if (id === '_text') { if (!c.pay(50000)) { A.sfx('deny'); W.toast('돈이 모자란다', '#ff8a8a'); return; } d.synText = 1; A.sfx('buy'); W.toast('시너지 교재를 샀다: 학원의 연계·특수 시너지도 사전에 나온다 (Tab → 시너지)', '#ffd65a'); c.save(); return; }
    const S = SYNERGY[id], st = synStatus(d, id);
    if (st === 'learned') { W.toast('이미 익힌 시너지다'); return; }
    if (st === 'missing') { A.sfx('deny'); W.toast('필요한 기술: ' + needMoves(S).filter(m => !d.known.includes(m)).map(synName).join(', '), '#ff8a8a'); return; }
    const p = this.price(id);
    if (p && !c.pay(p)) { A.sfx('deny'); W.toast('돈이 모자란다', '#ff8a8a'); return; }
    if (this.where === 'trainer') { if (this.free(id)) { d.flags.synFree = 0; W.toast('공개 스파링 보상 — 이번 수업료는 무료', '#49d6ff'); } d.synPaid[id] = 1; c.save(); W.closeTop(); A.sfx('ok'); W.synLesson(id); return; }
    c.learnSynergy(id); c.save(); A.sfx('good'); W.toast(`${SYN_KIND[S.kind]} 습득: ${S.name} — ${S.how}`, '#6be38a');
  }
  draw(u) {
    const d = this.c.d, L = this.list(), top = clamp(this.sel - 5, 0, Math.max(0, L.length - 7));
    this.frame(u, this.where === 'trainer' ? '백 관장의 시너지 수업' : '파식대 학원 — 연계와 특수 시너지', 60, 24, 520, 312, this.where === 'trainer' ? '#6be38a' : '#c98aff');
    L.slice(top, top + 7).forEach((id, j) => {
      const i = top + j, y = 50 + j * 34, on = i === this.sel;
      if (id === '_text') { rect(u, on ? '#26315f' : '#141a36', 72, y, 496, 30); drawText(u, '시너지 교재', 80, y + 2, { size: 11, color: '#ffd65a', bold: true }); drawText(u, '학원의 연계·특수 시너지를 시너지 사전에서 내 기술과 맞춰 볼 수 있다', 80, y + 16, { size: 11, color: '#c9d4ff' }); drawText(u, fmtMoney(50000), 560, y + 2, { size: 11, align: 'r', color: '#ffd65a' }); return; }
      synRow(u, d, id, 72, y, 496, on, this.price(id), this.free(id));
    });
    const id = L[this.sel];
    if (id && id !== '_text') wrapText('방법: ' + SYNERGY[id].how + (SYNERGY[id].power > 1 ? ` (위력 ${SYNERGY[id].power}배)` : ''), 480, 11).slice(0, 2).forEach((l, k) => drawText(u, l, 320, 290 + k * 13, { size: 11, align: 'c', color: '#9be3ff' }));
    this.foot(u, this.where === 'trainer' ? (d.flags.synFree ? '무료 수업 1회 (공개 스파링 보상) · ' : '') + '↑↓ 고르기 · Enter 수업료 내고 연습 링으로 · Esc 나가기' : '↑↓ 고르기 · Enter 사서 바로 익히기 · Esc 나가기', 320);
  }
}

// 파식대 학원's I lessons: pay, then the practice ring (the situation first, then the move); a lesson not finished is
// free the next time
export class AuxLessonMenu extends Menu {
  list() { return Object.keys(AUX_LESSON); }
  update(dt) {
    super.update(dt); const L = this.list(), c = this.c, d = c.d, A = this.game.audio, W = this.W;
    this.nav(L.length);
    if (this.back()) return;
    if (!this.ok() || !L[this.sel]) return;
    const id = L[this.sel], T = AUX_LESSON[id], known = (d.aux && d.aux.known) || [];
    if (known.includes(id)) { W.toast('이미 배운 보조 기술이다. Tab → 상황 기술에서 I 칸에 넣는다.'); return; }
    if (d.fame < T.fame) { A.sfx('deny'); W.toast(`명성 ${T.fame} 이상 필요`, '#ff8a8a'); return; }
    const paid = d.auxPaid && d.auxPaid[id];
    if (!paid && !c.pay(T.price)) { A.sfx('deny'); W.toast('수업료가 모자란다', '#ff8a8a'); return; }
    d.auxPaid = d.auxPaid || {}; d.auxPaid[id] = 1; c.save(); W.closeTop(); A.sfx('ok'); W.auxLesson(id);
  }
  draw(u) {
    const d = this.c.d, L = this.list(), known = (d.aux && d.aux.known) || [], key = this.game.input.label('aux');
    this.frame(u, `파식대 학원 — 보조 기술 강습 (${key} 키)`, 60, 24, 520, 312, '#ff8a2b');
    L.forEach((id, i) => {
      const X = AUX[id], T = AUX_LESSON[id], y = 50 + i * 54, on = i === this.sel, has = known.includes(id), paid = d.auxPaid && d.auxPaid[id];
      rect(u, on ? '#26315f' : '#141a36', 72, y, 496, 50);
      drawText(u, X.name + (has ? ' [습득]' : ''), 80, y + 3, { size: 11, color: has ? UI.faint : on ? '#ffffff' : '#ffb347', bold: !has });
      drawText(u, fitText('조건: ' + auxKeys(X.how, a => this.game.input.label(a)), 390), 80, y + 18, { size: 11, color: '#9be3ff' });
      drawText(u, fitText(X.desc, 404), 80, y + 33, { size: 11, color: UI.dim });   // clear of the energy on the right
      if (!has) {
        drawText(u, paid ? '무료(다시 받기)' : fmtMoney(T.price), 560, y + 3, { size: 11, align: 'r', color: UI.money });
        drawText(u, `명성 ${T.fame}`, 560, y + 18, { size: 11, align: 'r', color: d.fame >= T.fame ? UI.fame : '#ff8a8a' });
      }
      drawText(u, X.cost ? `에너지 ${X.cost}` : '에너지 없음', 560, y + 33, { size: 11, align: 'r', color: UI.faint });
    });
    drawText(u, `배운 기술은 Tab → 상황 기술에서 ${key} 칸에 넣는다 · 칸은 둘, 레벨 ${AUX_SLOT3_LV}에 셋째 칸`, 320, 270, { size: 11, align: 'c', color: '#c9d4ff' });
    this.foot(u, '↑↓ 고르기 · Enter 수업료 내고 연습 링으로 · Esc 나가기', 320);
  }
}

// ---- Tab: player info ----
// One layout for all five tabs, so the eye always knows where to go: the tabs, a slim header (who, level, XP, the
// finisher), the tab's list on the left, everything about the selected line in the panel on the right, and this
// tab's keys at the bottom. Nothing is said twice and nothing runs over an edge.
const POS_NAMES = { front: '정면 잡기', rear: '정면 잡기' }, SLOT_KEYS = SLOT_KEY;
const INFO_TABS = [['능력치', '#6be38a'], ['커리어', '#49d6ff'], ['기술', '#ffd65a'], ['소지품', '#ff9ad5'], ['시너지', '#c98aff'], ['상황 기술', '#ff8a2b'], ['라이벌', '#49d6ff'], ['관장 노트', '#ff8a2b']];
// 상황 기술: how each counter with energy goes (COUNTERS' keys), and the page's groups in order
const COUNTER_HOW = { dash: '돌진 기술이나 서 있는 몸으로 날아드는 다이브에 맞기 직전 L', run: '달려오며 치는 공격에 맞기 직전 L', heavy: '서서 치는 큰 공격에 맞기 직전 L', stomp: '쓰러져 있을 때 짓밟기에 맞기 직전 L' };
const SIT_GROUPS = [['aux', 'I 보조 기술 칸', '파식대 학원 강습으로 배운다'], ['i', 'I 그 밖의 상황', '누구나'], ['space', 'Space 에너지 기술', '정면으로 잡은 뒤'], ['corner', '코너', '앉히기 · 코너 위'], ['counter', 'L 에너지 반격', '맞기 직전']];
const STAT_HELP = {
  hp: '체력의 크기. 많을수록 오래 버틴다.',
  stun: '기절 게이지의 크기. 클수록 휘청거리지 않는다.',
  atk: '주먹·발차기 같은 타격의 피해.',
  grp: '잡기 기술과 피니셔의 피해. 들어 올리는 힘도 조금 는다.',
  agi: '이동 속도와 점프 높이가 함께 오른다.',
  crit: '공격이 크게 들어갈 확률. 크리티컬은 피해 2배에 짧은 기절까지 준다.',
  rec: '기술 사용 후 회복이 빨라지고, 기술별 기준을 넘기면 무거운 상대도 조금씩 더 잘 들어 올린다.',
  tough: '맷집. 쓰러지거나 기절했을 때 더 빨리 일어나고 기절 게이지가 빨리 돌아온다. 맞고 밀려나는 거리도 줄어든다.',
  fin: '피니셔 게이지가 차는 속도.',
  brk: '상대를 기절시키는 힘. 가드 위로도 기절 게이지를 더 깎는다.',
};
const STAT_TRAIN = {};
for (const id in TRAINING_GAMES) for (const k of TRAINING_GAMES[id].stats || []) (STAT_TRAIN[k] = STAT_TRAIN[k] || []).push(TRAINING_GAMES[id].name);
const SYN_ORDER = { ready: 0, learned: 1, missing: 2 };
function statVal(s, k, long) {
  if (k === 'hp' || k === 'stun') return String(Math.round(s[k]));
  if (k === 'agi') return long ? `속도 ${Math.round(s.spd * 100)}% · 점프 ${Math.round(s.jump * 100)}%` : `${Math.round(s.spd * 100)}%`;
  if (k === 'tough') return long ? `회복 ${Math.round(s.down * 100)}% · 넉백 저항 ${Math.round(s.kbr * 100)}%` : `${Math.round(s.down * 100)}%`;
  if (k === 'crit') return `${(s.crit * 100).toFixed(1)}%`;
  if (k === 'tough') return long ? `기상 ${Math.round(s.down * 100)}% · 넉백 저항 ${Math.round(s.kbr * 100)}%` : `${Math.round(s.down * 100)}%`;
  return `${Math.round(s[k] * 100)}%`;
}
// cut a line to w pixels with an ellipsis
function fitText(t, w, size = 11, bold = false) {
  t = String(t);
  if (textWidth(t, size, 1, bold) <= w) return t;
  while (t.length > 1 && textWidth(t + '…', size, 1, bold) > w) t = t.slice(0, -1);
  return t + '…';
}
function infoRow(u, x, y, w, h, on, col) {
  rect(u, on ? '#26315f' : '#111735', x, y, w, h);
  if (on) rect(u, col, x, y, 2, h);
}
function infoHead(u, text, x, y, col, note) {
  drawText(u, text, x, y, { size: 11, color: col, bold: true });
  if (note) drawText(u, note, x + textWidth(text, 11, 1, true) + 8, y, { size: 11, color: UI.faint });
}
function infoBox(u, x, y, w, h, col, title) {
  rect(u, '#0a0f2a', x, y, w, h); rect(u, '#26315f', x, y + h - 1, w, 1); rect(u, '#26315f', x, y, 1, h); rect(u, '#26315f', x + w - 1, y, 1, h); rect(u, col, x, y, w, 2);
  if (title) drawText(u, title, x + 8, y + 5, { size: 11, color: col, bold: true });
}
function infoChips(u, list, x, y, xMax, col = '#26315f') {
  let cx = x;
  for (let i = 0; i < list.length; i++) {
    const t = list[i], w = textWidth(t, 11) + 10;
    if (cx + w > xMax) { drawText(u, `외 ${list.length - i}개`, cx, y + 1, { size: 11, color: UI.faint }); return; }
    rect(u, col, cx, y, w, 14); drawText(u, t, cx + 5, y + 1, { size: 11, color: '#ffffff' }); cx += w + 4;
  }
}
// the right-hand panel: a column that writes itself from the top; foot() reserves lines at the bottom first
function infoPane(u, x, y, w, h, col) {
  infoBox(u, x, y, w, h, col);
  const P = { x: x + 10, y: y + 9, w: w - 20, bottom: y + h - 7 };
  P.room = n => P.y + n <= P.bottom;
  P.label = (t, c = UI.faint) => { if (!P.room(12)) return; drawText(u, fitText(t, P.w), P.x, P.y, { size: 11, color: c }); P.y += 13; };
  P.title = (t, c = '#ffffff') => { if (!P.room(16)) return; drawText(u, fitText(t, P.w, 14, true), P.x, P.y, { color: c, bold: true }); P.y += 19; };
  P.text = (t, c = '#c9d4ff', max = 6) => { for (const l of wrapText(t, P.w, 11).slice(0, max)) { if (!P.room(12)) return; drawText(u, l, P.x, P.y, { size: 11, color: c }); P.y += 13; } };
  P.kv = (k, v, c = '#ffffff') => { if (!P.room(12)) return; drawText(u, k, P.x, P.y, { size: 11, color: UI.dim }); drawText(u, fitText(v, P.w - textWidth(k, 11) - 8), P.x + P.w, P.y, { size: 11, align: 'r', color: c }); P.y += 14; };
  P.bar = (k, style, c) => { if (!P.room(8)) return; gauge(u, P.x, P.y + 1, P.w, 4, k, style, { col: c }); P.y += 10; };
  P.gap = (n = 5) => { P.y += n; };
  P.rule = () => { if (!P.room(8)) return; rect(u, '#1b2450', P.x, P.y + 2, P.w, 1); P.y += 8; };
  P.foot = (t, c = '#9be3ff') => {
    const L = wrapText(t, P.w, 11).slice(0, 2);
    L.forEach((l, i) => drawText(u, l, P.x, P.bottom - 13 * (L.length - i) + 1, { size: 11, color: c }));
    rect(u, '#1b2450', P.x, P.bottom - 13 * L.length - 4, P.w, 1);
    P.bottom -= 13 * L.length + 7;
  };
  return P;
}
export class InfoMenu extends Menu {
  constructor(W, tab = 1) { super(W); this.tab = tab; this.pick = null; this.closeOnPause = true; this.top = 0; this.news = JSON.parse(JSON.stringify(this.c.d.tabNew || {})); }
  // new since Tab was last looked at (kept for this visit, so the '새' marks stay while the page is open)
  isNew(id) { const N = this.news; return !!((N.moves && N.moves.includes(id)) || (N.evo && N.evo.includes(id))); }
  rows() {
    const d = this.c.d;
    if (this.tab === 0) return Object.keys(STAT_GROWTH);
    if (this.tab === 2) { const r = []; for (const s of ['n', 'f', 'b', 'u', 'd', 'q', 'e', 'r', 'fk']) r.push({ pos: 'front', s }); r.push({ pos: 'catch' }, { pos: 'counter' }); return r; }
    if (this.tab === 3) return ['bandage', 'bigBandage', 'champBandage', 'drink'].filter(k => (d.items[k] || 0) > 0);
    if (this.tab === 5) return this.sitRows();
    if (this.tab === 7) return (d.coach && d.coach.notes || []).map((n, i) => i).reverse();   // 관장 노트: the newest first
    if (this.tab === 4) {   // learnable first, then learned, then the ones still missing a move
      if (!d.synBook) return [];
      return synRows(d).map((id, i) => [id, i]).sort((a, b) => SYN_ORDER[synStatus(d, a[0])] - SYN_ORDER[synStatus(d, b[0])] || a[1] - b[1]).map(e => e[0]);
    }
    return [];
  }
  update(dt) {
    super.update(dt);
    const inp = this.game.input, A = this.game.audio, c = this.c, d = c.d;
    if (this.pick) { this.pickUpdate(); return; }
    if (this.pickFin) { this.finUpdate(); return; }
    if (this.pickAux) { this.auxPickUpdate(); return; }
    if (this.tab === 2 && inp.rawPressed('KeyF')) { const L = c.finKnown(); if (L.length > 1) { this.pickFin = { i: Math.max(0, L.indexOf(d.finisher)), list: L.slice() }; A.sfx('ok'); } else { A.sfx('deny'); this.W.toast('아직 다른 피니셔를 모른다'); } return; }
    if (inp.pressed('left') || inp.pressed('right')) { this.tab = (this.tab + (inp.pressed('left') ? INFO_TABS.length - 1 : 1)) % INFO_TABS.length; this.sel = 0; this.top = 0; A.sfx('ui'); }
    const R = this.rows();
    this.nav(R.length);
    if (inp.pressed('info') || this.back()) { if (inp.pressed('info')) this.W.closeTop(); return; }
    if (this.ok() && R.length) {
      if (this.tab === 0) { const k = R[this.sel]; if (d.points <= 0) { A.sfx('deny'); this.W.toast('능력치 포인트가 없다. 경기로 경험치를 모으자.'); return; } if (d.lv[k] >= 20) { A.sfx('deny'); return; } d.points--; d.lv[k] = Math.min(20, d.lv[k] + 1); A.sfx('stat'); c.save(); }
      if (this.tab === 2) {
        const r = R[this.sel], sp = !r.s, list = d.known.filter(id => MOVES[id] && (MOVES[id].pos === r.pos || (!sp && (MOVES[id].pos === 'any' || MOVES[id].pos === 'rear'))));
        if (!sp && !slotOpen(d, r.s)) { A.sfx('deny'); this.W.toast(r.s === 'fk' ? 'F+K 칸은 웨이브 상회에서 살 수 있다' : `레벨 ${SLOT_UNLOCK[r.s]}에 열리는 칸이다`); return; }
        if (!list.length) { A.sfx('deny'); this.W.toast('이 칸에 쓸 수 있는 기술을 아직 모른다'); return; }
        this.pick = { pos: r.pos, s: r.s, i: Math.max(0, list.indexOf(sp ? d.moves[r.pos] : d.moves[r.pos][r.s])), list }; A.sfx('ok');
      }
      if (this.tab === 5) {
        const r = R[this.sel], A0 = d.aux || { known: [], slots: [] };
        if (r.g !== 'aux') return;
        if (!auxSlotOpen(d, r.i)) { A.sfx('deny'); this.W.toast(`레벨 ${AUX_SLOT3_LV}에 열리는 칸이다`); return; }
        if (!A0.known.length) { A.sfx('deny'); this.W.toast('배운 보조 기술이 없다. 부두의 파식대 학원 강습에서 배운다.'); return; }
        const list = [null, ...A0.known];
        this.pickAux = { slot: r.i, list, i: Math.max(0, list.indexOf(A0.slots[r.i] || null)) }; A.sfx('ok');
      }
      if (this.tab === 3) { const k = R[this.sel], it = SHOP_ITEMS.find(i => i.id === k); d.items[k]--; if (it.inj) { const h = c.healInjury(it.inj); this.W.toast(`${it.name} 사용: 부상 -${Math.round(h)}%`, '#c86bff'); } if (it.fat) { d.fatigue = Math.max(0, d.fatigue - it.fat); this.W.toast(`${it.name}: 피로 -${it.fat}`, '#9be36b'); } A.sfx('heal'); c.save(); if (this.sel >= this.rows().length) this.sel = Math.max(0, this.rows().length - 1); }
    }
  }
  pickUpdate() {
    const inp = this.game.input, A = this.game.audio, P = this.pick;
    if (inp.pressed('up')) { P.i = (P.i + P.list.length - 1) % P.list.length; A.sfx('ui'); }
    if (inp.pressed('down')) { P.i = (P.i + 1) % P.list.length; A.sfx('ui'); }
    if (inp.menuPressed('cancel')) { this.pick = null; A.sfx('back'); return; }
    if (inp.menuPressed('confirm')) { if (P.s) this.c.equipMove(P.pos, P.s, P.list[P.i]); else this.c.equipSpecial(P.pos, P.list[P.i]); this.pick = null; A.sfx('good'); this.c.save(); }
  }
  auxPickUpdate() {
    const inp = this.game.input, A = this.game.audio, P = this.pickAux;
    if (inp.pressed('up')) { P.i = (P.i + P.list.length - 1) % P.list.length; A.sfx('ui'); }
    if (inp.pressed('down')) { P.i = (P.i + 1) % P.list.length; A.sfx('ui'); }
    if (inp.menuPressed('cancel')) { this.pickAux = null; A.sfx('back'); return; }
    if (inp.menuPressed('confirm')) { const id = P.list[P.i] || null; this.c.equipAux(P.slot, id); this.pickAux = null; A.sfx('good'); this.c.save(); this.W.toast(id ? `${this.game.input.label('aux')} 칸 ${P.slot + 1}: ${AUX[id].name}` : `${this.game.input.label('aux')} 칸 ${P.slot + 1}을 비웠다`, '#ff8a2b'); }
  }
  finUpdate() {
    const inp = this.game.input, A = this.game.audio, P = this.pickFin, d = this.c.d;
    if (inp.pressed('up')) { P.i = (P.i + P.list.length - 1) % P.list.length; A.sfx('ui'); }
    if (inp.pressed('down')) { P.i = (P.i + 1) % P.list.length; A.sfx('ui'); }
    if (inp.menuPressed('cancel')) { this.pickFin = null; A.sfx('back'); return; }
    if (inp.menuPressed('confirm')) { d.finisher = P.list[P.i]; this.pickFin = null; A.sfx('good'); this.W.toast(`피니셔: ${FINISHERS[d.finisher].name}`, FINISHERS[d.finisher].color); this.c.save(); }
  }
  keysText() {
    const T = this.tab, base = '←→ 탭 · Tab/Esc 닫기';
    if (this.pick || this.pickFin || this.pickAux) return '↑↓ 고르기 · Enter 장착 · Esc 취소';
    if (T === 5) return `↑↓ 고르기 · Enter I 칸 바꾸기 · ${base}`;
    if (T === 0) return `↑↓ 고르기 · Enter 포인트 쓰기 · ${base}`;
    if (T === 2) return `↑↓ 고르기 · Enter 기술 바꾸기 · F 피니셔 바꾸기 · ${base}`;
    if (T === 3) return this.rows().length ? `↑↓ 고르기 · Enter 쓰기 · ${base}` : base;
    if (T === 4 || T === 7) return this.rows().length ? `↑↓ 고르기 · ${base}` : base;
    return base;
  }
  draw(u) {
    const T = this.tab, col = INFO_TABS[T][1];
    this.c.seenTab(T);   // the page is open: what was new on it has been seen
    fade(u, .6);
    panel(u, 12, 10, 616, 340, { accent: col });
    this.drawTabs(u);
    this.drawHeader(u);
    [this.drawStats, this.drawCareer, this.drawMoves, this.drawItems, this.drawSynergy, this.drawSituation, this.drawRival, this.drawNotes][T].call(this, u, col);
    drawText(u, this.keysText(), 320, 331, { size: 11, align: 'c', color: UI.faint });
    if (this.pickFin) this.drawFinPick(u);
    if (this.pick) this.drawPick(u);
    if (this.pickAux) this.drawAuxPick(u);
  }
  drawTabs(u) {
    const d = this.c.d, ready = d.synBook ? synRows(d).filter(id => synStatus(d, id) === 'ready').length : 0;
    INFO_TABS.forEach(([name, col], i) => {
      const step = Math.floor(600 / INFO_TABS.length), tw0 = step - 4, x = 20 + i * step, on = i === this.tab, badge = i === 0 && d.points > 0 ? d.points : i === 2 ? this.c.newCount('moves') + this.c.newCount('evo') : i === 4 ? ready + this.c.newCount('syn') : i === 5 ? this.c.newCount('aux') : i === 6 && d.rivalCall ? '!' : 0;
      rect(u, on ? '#26315f' : '#111735', x, 16, tw0, 20);
      if (on) rect(u, col, x, 34, tw0, 2);
      const bw = badge ? textWidth(String(badge), 11) + 8 : 0, big = textWidth(name, 14, 1, on) + (badge ? bw + 4 : 0) <= tw0 - 4, tw = big ? textWidth(name, 14, 1, on) : textWidth(name, 11), tx = x + tw0 / 2 - (tw + (badge ? bw + 4 : 0)) / 2;
      drawText(u, name, tx, big ? 19 : 21, { size: big ? 14 : 11, color: on ? '#ffffff' : UI.dim, bold: on && big });
      if (badge) { rect(u, i === 0 ? '#2f8a4a' : '#8a6a1a', tx + tw + 4, 20, bw, 13); drawText(u, String(badge), tx + tw + 4 + bw / 2, 21, { size: 11, align: 'c', color: '#ffffff' }); }
    });
  }
  drawHeader(u) {
    const c = this.c, d = c.d;
    rect(u, '#05060f', 20, 41, 28, 28); rect(u, '#1b2450', 21, 42, 26, 26); drawPortrait(u, c.look(), 'neutral', 21, 42, 26, { px: 1, dy: 3 });
    drawText(u, d.name, 56, 41, { color: '#ffffff', bold: true });
    drawText(u, `${c.styleDef.label} · 레벨 ${d.level}`, 56, 57, { size: 11, color: '#49d6ff' });
    gauge(u, 200, 46, 150, 5, d.xp / c.xpNeed(), 'fin', {});
    drawText(u, `경험치 ${d.xp} / ${c.xpNeed()}`, 200, 56, { size: 11, color: UI.dim });
    const F = FINISHERS[d.finisher], fw = textWidth(F.name, 14, 1, true), n = c.finKnown().length;
    drawText(u, F.name, 612, 41, { align: 'r', color: F.color || '#ffd65a', bold: true });
    drawText(u, '피니셔', 612 - fw - 6, 44, { size: 11, align: 'r', color: UI.faint });
    drawText(u, `숙련 ${lvText(masteryInfo(c.masteryOf(finKey(d.finisher))).lv)}` + (n > 1 ? ` · ${n}개 중 하나 (기술 탭 F)` : ''), 612, 57, { size: 11, align: 'r', color: UI.dim });
    rect(u, '#26315f', 20, 72, 600, 1);
  }
  // ---- 능력치: levels on the left, what the selected one does and what +1 gives on the right
  drawStats(u, col) {
    const c = this.c, d = c.d, R = this.rows(), s = c.stats;
    infoHead(u, '능력치', 24, 78, col, `남은 포인트 ${d.points}`);
    drawText(u, 'Lv', 340, 78, { size: 11, align: 'r', color: UI.faint }); drawText(u, '수치', 388, 78, { size: 11, align: 'r', color: UI.faint });
    R.forEach((k, i) => {
      const y = 94 + i * 20, on = i === this.sel, lv = d.lv[k] || 0;
      infoRow(u, 22, y, 370, 18, on, col);
      drawText(u, STAT_GROWTH[k][1], 30, y + 3, { size: 11, color: on ? '#ffffff' : '#c9d4ff' });
      for (let q = 0; q < 20; q++) { const f = clamp(lv - q, 0, 1); rect(u, '#0a0b18', 148 + q * 8, y + 6, 7, 6); if (f > 0) rect(u, q < 5 ? '#3a7ac8' : q < 10 ? '#49a6f0' : q < 15 ? '#49d6ff' : '#9be3ff', 148 + q * 8, y + 6, Math.max(1, Math.round(7 * f)), 6); }
      drawText(u, lv.toFixed(1), 340, y + 3, { size: 11, align: 'r', color: UI.dim });
      drawText(u, statVal(s, k), 388, y + 3, { size: 11, align: 'r', color: '#ffffff' });
    });
    const k = R[this.sel]; if (!k) return;
    const P = infoPane(u, 400, 78, 218, 240, col), lv0 = d.lv[k] || 0;
    P.foot(d.points ? `Enter: 포인트 1개로 +1 (남은 ${d.points})` : '포인트가 없다. 레벨업마다 +2.', d.points ? '#6be38a' : UI.dim);
    P.label(`능력치 · Lv ${lv0.toFixed(1)} / 20`);
    P.title(STAT_GROWTH[k][1]);
    P.text(STAT_HELP[k] || '', '#c9d4ff', 3);
    P.rule();
    if (k === 'rec') P.kv('현재 체중', `${s.weight}kg`);
    P.kv('지금', statVal(s, k, true));
    if (lv0 < 20) { d.lv[k] = lv0 + 1; const n = c.stats; d.lv[k] = lv0; P.kv('+1 하면', statVal(n, k, true), '#6be38a'); } else P.kv('+1 하면', '최고 레벨', UI.dim);
    P.gap(4);
    P.label('훈련으로 올리기');
    P.text(STAT_TRAIN[k] ? `훈련장: ${STAT_TRAIN[k].join(' · ')}` : '훈련 기구로는 오르지 않는다. 포인트로 올린다.', '#c9d4ff', 2);
  }
  // ---- 커리어: four boxes, read left to right, top to bottom
  drawCareer(u, col) {
    const c = this.c, d = c.d, rc = d.record;
    const kv = (k, v, y, vc = '#ffffff') => { drawText(u, k, 30, y, { size: 11, color: UI.dim }); drawText(u, fitText(v, 220), 304, y, { size: 11, align: 'r', color: vc }); };
    infoBox(u, 22, 78, 290, 118, col, '기록');
    drawText(u, `${rc.w}승 ${rc.l}패 ${rc.d}무`, 30, 100, { color: '#ffffff', bold: true });
    drawText(u, `KO ${rc.ko} · 핀 ${rc.pin}` + (rc.streak > 0 ? ` · ${rc.streak}연승 중` : rc.streak < 0 ? ` · ${-rc.streak}연패 중` : ''), 30, 118, { size: 11, color: rc.streak > 0 ? '#6be38a' : rc.streak < 0 ? '#ff8a8a' : UI.dim });
    kv('랭킹', `${c.rank}위 / ${c.rankList().length}명${c.champion === 'player' ? ' · 챔피언' : ''}`, 140, c.champion === 'player' ? '#ffd65a' : '#ffffff');
    kv('명성', String(d.fame), 155);
    kv('타이틀', d.titles.length ? d.titles.map(t => t.name).join(', ') : '없음', 170, d.titles.length ? '#ffd65a' : UI.dim);
    const inj = d.injury, lvl = c.injuryLevel, ic = lvl === 'danger' ? '#ff5b5b' : lvl === 'warn' ? '#ffb347' : UI.inj;
    infoBox(u, 320, 78, 298, 118, ic, '몸 상태');
    drawText(u, `부상 ${Math.round(inj)}%`, 328, 100, { color: ic, bold: true });
    gauge(u, 328, 118, 282, 8, inj / 100, 'inj', { col: ic, colD: '#3a1450' });
    drawText(u, lvl === 'danger' ? '위험! 100%가 되면 링에 설 수 없다' : lvl === 'warn' ? '주의: 치료를 권한다' : '경기에서 받은 피해만큼 조금씩 쌓인다', 328, 130, { size: 11, color: ic });
    { const rs = Math.round((1 - c.injuryResist) * 100); drawText(u, '치료: 항구의원 · 붕대(소지품 탭)' + (rs > 0 ? ` · 부상 저항 -${rs}% (레벨·체력)` : ''), 328, 143, { size: 11, color: UI.dim }); }
    drawText(u, `피로 ${Math.round(d.fatigue)}`, 328, 162, { size: 11, color: d.fatigue > 70 ? '#ff8a8a' : '#c9d4ff' });
    gauge(u, 390, 166, 220, 5, d.fatigue / 100, 'stun', {});
    drawText(u, d.fatigue > 70 ? '지쳤다. 쉬거나 이온 음료를 마시자' : '잠을 자면 풀린다', 328, 178, { size: 11, color: UI.dim });
    infoBox(u, 22, 202, 290, 116, '#9be3ff', '지금');
    kv('날짜', c.timeText, 226); kv('소지금', c.money(), 242, '#ffd65a'); kv('계약', d.contract ? `${d.contract.oppName} (${d.contract.day}일)` : '없음', 258, d.contract ? '#ffffff' : UI.dim);
    if (d.br && d.br.stage !== 'NONE') { const RL = d.br.rivals.brLeader || { w: 0, l: 0, hostility: 0 }, all = BR.ids.reduce((n, id) => { const r = d.br.rivals[id] || { w: 0, l: 0 }; n.w += r.l; n.l += r.w; return n; }, { w: 0, l: 0 }); kv(BR.name, `${all.w}승 ${all.l}패 · 리더 적대 ${RL.hostility}${d.br.lobby === 'damaged' ? ' · 로비 파손' : ''}`, 274, '#b066d8'); }
    if (questActive(d)) {
      kv('부탁', questText(d.quest), 289, '#ff8fc4');
      kv('기한', questDeadline(d), 303, '#ff8fc4');
    }
    if (d.flags.champion) { this.drawChamp(u); return; }   // the belt: its standing, the defenses, 도전자 명부 (champion.js)
    infoBox(u, 320, 202, 298, 116, '#c9d4ff', '최근 경기');
    const h = d.history.slice(-5).reverse();
    if (!h.length) drawText(u, '아직 치른 경기가 없다', 328, 228, { size: 11, color: UI.faint });
    h.forEach((r, i) => {
      const y = 226 + i * 18, res = r.won ? '승' : r.draw ? '무' : '패';
      rect(u, r.won ? '#2f8a4a' : r.draw ? '#3a4060' : '#8a2a3a', 328, y - 1, 18, 14); drawText(u, res, 337, y, { size: 11, align: 'c', color: '#ffffff' });
      drawText(u, fitText(`${r.day}일 · ${r.opp}`, 190), 352, y, { size: 11, color: '#c9d4ff' }); drawText(u, `부상 +${r.inj}`, 610, y, { size: 11, align: 'r', color: UI.dim });
    });
  }
  // ---- the champion's box on 커리어 (2026-12-04): the belt's standing, the next defense reward, the #1 contender, 도전자 명부
  drawChamp(u) {
    const c = this.c, d = c.d, R = reign(d), M = nextMilestone(d), id = c.contender, V = rosterBoard(c), roy = Math.round((8000 + d.fame * 60) * royaltyK(d) / 1000) * 1000;
    infoBox(u, 320, 202, 298, 116, '#ffd65a', '챔피언');
    drawText(u, `벨트 위상 ${Math.round(R.prestige)}`, 328, 224, { size: 11, bold: true, color: '#ffd65a' });
    gauge(u, 430, 228, 180, 5, R.prestige / 100, 'stun', { col: '#ffd65a' });
    drawText(u, fitText(`방어 ${d.flags.defenses || 0}회` + (M ? ` · ${M.n}회에 칭호 '${M.title}'` : ` · 칭호 '${CHAMP.milestones[CHAMP.milestones.length - 1].title}'`), 282), 328, 240, { size: 11, color: '#ffffff' });
    drawText(u, fitText(`1위 도전자: ${id && CHARACTERS[id] ? CHARACTERS[id].name : '없음'} · 로열티 하루 ${fmtMoney(roy)}`, 282), 328, 256, { size: 11, color: '#c9d4ff' });
    drawText(u, `도전자 명부 ${V.n}/${V.list.length}` + (R.roster ? ' · 완성' : ''), 328, 272, { size: 11, bold: true, color: R.roster ? '#6be38a' : '#ffffff' });
    V.list.forEach((x, i) => { const xx = 328 + (i % 4) * 71, y = 288 + Math.floor(i / 4) * 14; drawText(u, fitText((x.beat ? '✓ ' : '· ') + x.name, 68), xx, y, { size: 11, color: x.beat ? '#6be38a' : UI.faint }); });
  }
  // ---- 라이벌 (2026-12-03): 서도현's five chapters with their results, where the story stands, what comes next, and the habit
  // he is studying (rivalStory.js)
  drawRival(u, col) {
    const c = this.c, d = c.d, V = rvBoard(c), R = V.R, RES = { w: ['승', '#2f8a4a', '#6be38a'], l: ['패', '#8a2a3a', '#ff8a8a'], d: ['무', '#3a4060', '#c9d4ff'] };
    const toFinal = R.ch === 4 && R.final && c.champion !== 'player' && !d.champ && !!d.flags.ticket;   // the fifth will be the final
    infoBox(u, 22, 78, 290, 240, col, '서도현과의 다섯 장');
    V.rows.forEach((r, i) => {
      const y = 99 + i * 43, rs = r.res && RES[r.res], fin = r.next && r.n === 5 && toFinal;
      rect(u, r.next ? '#1d2a55' : '#141a36', 28, y - 3, 278, 38);
      drawText(u, `${r.n}장 · ${fin ? '결승 · 마지막 매듭' : r.title}`, 34, y, { size: 11, bold: true, color: rs ? rs[2] : r.next ? '#ffd65a' : UI.dim });
      drawText(u, fitText(fin ? `${c.titleVenue.name} · 항구 챔피언십 결승` : `${r.place} · ${r.rule}`, 230), 34, y + 15, { size: 11, color: r.res || r.next ? '#c9d4ff' : UI.faint });
      if (rs) { rect(u, rs[1], 282, y, 18, 14); drawText(u, rs[0], 291, y + 1, { size: 11, align: 'c', color: '#ffffff' }); }
      else drawText(u, r.next ? '다음' : '—', 300, y + 1, { size: 11, align: 'r', color: r.next ? '#ffd65a' : UI.faint });
    });
    infoBox(u, 320, 78, 298, 128, col, '지금');
    drawText(u, `서도현과 전적 ${V.h2h.w}승 ${V.h2h.l}패`, 328, 100, { color: '#ffffff', bold: true });
    if (R.last) { const L = R.last, rs = RES[L.res], t = L.key === 'final' ? '결승' : L.key === 'again' ? '재대결' : (V.rows[L.n - 1] || {}).title; drawText(u, fitText(`지난 장: ${L.n <= 5 ? L.n + '장 ' : ''}${t || ''} — ${rs ? rs[0] : ''}`, 282), 328, 118, { size: 11, color: rs ? rs[2] : UI.dim }); }
    else drawText(u, '아직 붙어 본 적이 없다', 328, 118, { size: 11, color: UI.dim });
    const N = V.next;
    if (V.done) drawText(u, '이야기 완결 — 이제 가끔 재대결을 신청한다', 328, 136, { size: 11, color: '#6be38a' });
    drawText(u, fitText(toFinal ? '다음: 5장 · 결승 · 마지막 매듭' : `다음: ${N.n <= 5 ? N.n + '장' : '재대결'} · ${N.title}`, 282), 328, V.done ? 151 : 136, { size: 11, bold: true, color: '#ffd65a' });
    if (!V.done) drawText(u, fitText(toFinal ? `${c.titleVenue.name} · 항구 챔피언십 결승 · 3판 2선승` : `${N.place} · ${N.rule}`, 282), 328, 151, { size: 11, color: '#c9d4ff' });
    if (N.stake && !toFinal) drawText(u, fitText('걸린 것: ' + N.stake, 282), 328, 166, { size: 11, color: '#ffd65a' });
    drawText(u, fitText(rvWhen(c), 282), 328, 181, { size: 11, color: '#9be3ff' });
    infoBox(u, 320, 212, 298, 106, '#c98aff', '버릇 연구');
    const top = topHabit(d), H = Object.entries(d.habit || {}).filter(([k]) => habitName(k)).sort((a, b) => b[1] - a[1]).slice(0, 3);
    drawText(u, fitText(top ? `서도현이 노리는 버릇: ${habitName(top)}` : '아직 서도현이 노릴 만한 버릇은 없다', 282), 328, 234, { size: 11, bold: !!top, color: top ? '#ff8a8a' : '#c9d4ff' });
    H.forEach(([k, v], i) => { const y = 252 + i * 14; drawText(u, fitText(habitName(k), 118), 328, y, { size: 11, color: k === top ? '#ff8a8a' : '#c9d4ff' }); gauge(u, 452, y + 4, 156, 5, Math.min(1, v / (RV.habitMin * 2)), 'stun', {}); });
    drawText(u, fitText('같은 기술만 쓰면 경기 중에 읽힌다 · 경기마다 옅어진다', 282), 328, 298, { size: 11, color: UI.faint });
  }
  // ---- 관장 노트 (2026-12-04): what 백 관장 told on his visits and before special matches, the newest first
  drawNotes(u, col) {
    const d = this.c.d, N = (d.coach && d.coach.notes) || [], R = this.rows();
    infoHead(u, '관장 노트', 24, 78, col, `${N.length}개`);
    if (!R.length) { wrapText('아직 적힌 게 없다. 새로운 걸 처음 마주치면 백 관장이 찾아와 알려 주고, 여기 적어 둔다.', 360, 11).forEach((l, i) => drawText(u, l, 30, 100 + i * 14, { size: 11, color: UI.dim })); return; }
    const VIS = 11;
    if (this.sel < this.top) this.top = this.sel;
    if (this.sel >= this.top + VIS) this.top = this.sel - VIS + 1;
    R.slice(this.top, this.top + VIS).forEach((k, j) => {
      const n = N[k], i = this.top + j, y = 94 + j * 20, on = i === this.sel;
      infoRow(u, 22, y, 370, 18, on, col);
      drawText(u, fitText(n.title, 270), 30, y + 3, { size: 11, color: on ? '#ffffff' : '#c9d4ff' });
      drawText(u, `${n.season > 1 ? n.season + '시즌 ' : ''}${n.day}일차`, 384, y + 3, { size: 11, align: 'r', color: UI.faint });
    });
    if (this.top > 0) drawText(u, '▲', 384, 82, { size: 11, align: 'r', color: UI.dim });
    if (this.top + VIS < R.length) drawText(u, `▼ ${R.length - this.top - VIS}개 더`, 384, 94 + VIS * 20, { size: 11, align: 'r', color: UI.dim });
    const n = N[R[this.sel]];
    if (!n) return;
    const P = infoPane(u, 400, 78, 218, 240, col);
    P.label('백 관장');
    P.title(n.title, '#ffd65a');
    for (const l of n.lines) { P.text(l, '#eef2ff', 8); P.gap(4); }
  }
  // ---- 기술: the slots in three groups on the left; the move, its mastery and evolution on the right
  drawMoves(u, col) {
    const c = this.c, d = c.d, R = this.rows(), ys = {};
    // learned since Tab was last opened (a move not in any slot shows nowhere else on this page)
    const fresh = [...(this.news.moves || []), ...(this.news.evo || [])].filter(id => MOVES[id]);
    if (fresh.length) drawText(u, fitText('새로 배움: ' + fresh.map(id => MOVES[id].name).join(' · '), 180), 360, 56, { size: 11, color: '#ff8a2b' });
    let y = 78;
    for (const [name, note, gc, keys] of [['기본 잡기', '정면에서 잡은 뒤 입력', '#ffd65a', ['n', 'f', 'b', 'u', 'd']], ['추가 칸', 'Q·E·R·F + K', '#49d6ff', ['q', 'e', 'r', 'fk']], ['특수', '잡지 않고 거는 기술', '#ff9ad5', ['catch', 'counter']]]) {
      infoHead(u, name, 24, y, gc, note); y += 14;
      for (const k of keys) { ys[k] = y; y += 17; }
      y += 3;
    }
    R.forEach((r, i) => {
      const sp = !r.s, y0 = ys[r.s || r.pos], on = i === this.sel && !this.pick && !this.pickFin;
      const id = sp ? d.moves[r.pos] : d.moves[r.pos][r.s], m = MOVES[id], open = sp || slotOpen(d, r.s);
      infoRow(u, 22, y0, 370, 16, on, col);
      if (sp) drawText(u, r.pos === 'catch' ? '받아치기' : '반격', 28, y0 + 2, { size: 11, color: '#ff9ad5' });
      else keycap(u, SLOT_KEYS[r.s], 27, y0 + 1);
      if (!open) { drawText(u, r.s === 'fk' ? '잠김 · 웨이브 상회에서 산다' : `잠김 · 레벨 ${SLOT_UNLOCK[r.s]}에 열린다`, 82, y0 + 2, { size: 11, color: UI.faint }); return; }
      const nw = m && this.isNew(id);
      if (nw) drawText(u, '새', 82, y0 + 2, { size: 11, color: '#ff8a2b', bold: true });
      drawText(u, fitText(m ? m.name : '비어 있음', nw ? 150 : 166), nw ? 98 : 82, y0 + 2, { size: 11, color: on ? '#ffffff' : !m ? UI.faint : m.evo ? '#ffd65a' : '#c9d4ff' });
      if (!m) return;
      if (m.pos === 'rear') { rect(u, '#2a3160', 252, y0 + 2, 38, 12); drawText(u, '뒤에서', 271, y0 + 2, { size: 11, align: 'c', color: '#9be3ff' }); }
      const I = masteryInfo(c.masteryOf(id));
      if (EVOLVE[id] && !d.known.includes(EVOLVE[id])) drawText(u, '↑', 296, y0 + 2, { size: 11, color: '#ffd65a' });
      gauge(u, 306, y0 + 7, 42, 3, I.k, 'fin', { col: I.max ? '#ffd65a' : '#49d6ff' });
      drawText(u, lvText(I.lv), 388, y0 + 2, { size: 11, align: 'r', color: I.max ? '#ffd65a' : I.lv ? '#9be3ff' : UI.faint });
    });
    const r = R[this.sel]; if (!r) return;
    const sp = !r.s, id = sp ? d.moves[r.pos] : d.moves[r.pos][r.s], m = MOVES[id], open = sp || slotOpen(d, r.s);
    const P = infoPane(u, 400, 78, 218, 240, col);
    const topSt = (ATTACKS[d.moves.topStand] || ATTACKS.missileDropkick).name, topDn = (ATTACKS[d.moves.topDown || c.styleDef.dive] || {}).name || '-';
    P.foot(`코너 위 — 서 있는 상대: ${topSt} · 누운 상대: ${topDn}`, UI.dim);
    P.label(sp ? (r.pos === 'catch' ? '받아치기 칸' : '반격 칸') : `${['q', 'e', 'r', 'fk'].includes(r.s) ? '추가 칸' : '기본 잡기'} · ${SLOT_KEYS[r.s]}`);
    if (!open) { P.title('잠긴 칸', UI.dim); P.text(r.s === 'fk' ? 'F+K 칸은 부두의 웨이브 상회에서 산다.' : `레벨 ${SLOT_UNLOCK[r.s]}이 되면 열린다. 열리면 Enter로 기술을 넣자.`); return; }
    if (!m) { P.title('비어 있음', UI.dim); P.text('Enter로 이 칸에 넣을 기술을 고른다.'); return; }
    P.title(m.name);
    const tags = [];
    if (sp) tags.push(r.pos === 'catch' ? '로프에서 돌아오는 상대 앞에서 K' : '타격을 L로 받거나 잡기를 뒤집을 때');
    if (m.pos === 'rear') tags.push('상대를 돌려세워 뒤에서 건다');
    if (m.evo && MOVES[m.evo]) tags.push(`'${MOVES[m.evo].name}'에서 진화한 기술`);
    if (tags.length) P.text(tags.join(' · '), '#9be3ff', 2);
    P.text(m.desc || '', '#c9d4ff', 3);
    P.rule();
    const I = masteryInfo(c.masteryOf(id));
    P.kv('숙련', lvText(I.lv), I.max ? '#ffd65a' : '#9be3ff');
    P.bar(I.k, 'fin', I.max ? '#ffd65a' : '#49d6ff');
    P.kv('피해', `+${Math.round(I.bonus * 100)}%`);
    if (!I.max) P.kv('다음 단계까지', `${I.xp} / ${I.to}`, UI.dim);
    const evo = EVOLVE[id];
    if (evo && MOVES[evo]) P.text(d.known.includes(evo) ? `진화 완료: ${MOVES[evo].name}` : `MAX가 되면 '${MOVES[evo].name}'(으)로 진화한다`, '#ffd65a', 2);
  }
  // ---- 소지품: what can be used now, what is worn, what the next match brings
  drawItems(u, col) {
    const c = this.c, d = c.d, R = this.rows();
    infoHead(u, '쓸 수 있는 물건', 24, 78, col, R.length ? `${R.length}종류` : '');
    if (!R.length) { drawText(u, '지금 쓸 수 있는 물건이 없다.', 207, 130, { size: 11, align: 'c', color: UI.dim }); drawText(u, '붕대와 음료는 돛대 상회·떠돌이 상인이 판다.', 207, 146, { size: 11, align: 'c', color: UI.faint }); }
    R.forEach((k, i) => {
      const it = SHOP_ITEMS.find(x => x.id === k), y = 94 + i * 22, on = i === this.sel;
      infoRow(u, 22, y, 370, 20, on, col);
      drawText(u, it.name, 30, y + 4, { size: 11, color: on ? '#ffffff' : '#c9d4ff' });
      drawText(u, `× ${d.items[k]}`, 386, y + 4, { size: 11, align: 'r', color: '#ffd65a' });
    });
    const g = Object.values(d.gear).map(id => (SHOP_ITEMS.find(i => i.id === id) || {}).name).filter(Boolean), bf = Object.keys(d.buffs || {}).map(k => BUFF_NAMES[k] || k);
    infoBox(u, 22, 232, 370, 86, '#9be3ff');
    infoHead(u, '장착 중인 장비', 30, 240, '#9be3ff');
    if (g.length) infoChips(u, g, 30, 256, 386); else drawText(u, '없음 · 돛대 상회에서 산다', 30, 257, { size: 11, color: UI.faint });
    infoHead(u, '다음 경기에 적용', 30, 280, '#ffd65a');
    if (bf.length) infoChips(u, bf, 30, 296, 386, '#5a4a1a'); else drawText(u, '없음', 30, 297, { size: 11, color: UI.faint });
    const P = infoPane(u, 400, 78, 218, 240, col), k = R[this.sel];
    if (!k) { P.title('소지품'); P.text('상점에서 산 붕대와 음료가 여기에 모인다. 고르고 Enter로 바로 쓴다.'); return; }
    const it = SHOP_ITEMS.find(x => x.id === k);
    P.foot('Enter: 지금 쓰기', '#6be38a');
    P.label(`소지품 · ${d.items[k]}개`);
    P.title(it.name);
    P.text(it.desc, '#c9d4ff', 4);
    P.rule();
    if (it.inj) { P.kv('부상', `-${it.inj}%`, '#c86bff'); P.kv('지금 부상', `${Math.round(d.injury)}%`, UI.dim); }
    if (it.fat) { P.kv('피로', `-${it.fat}`, '#9be36b'); P.kv('지금 피로', String(Math.round(d.fatigue)), UI.dim); }
  }
  // ---- 시너지: grouped by what you can do about it; the recipe and how to pull it off on the right
  drawSynergy(u, col) {
    const c = this.c, d = c.d, R = this.rows();
    if (!d.synBook || !R.length) {
      const P = infoPane(u, 120, 110, 400, 150, col);
      if (!d.synBook) { P.title('시너지 사전이 없다'); P.text('훈련장의 백 관장에게 받는다. (훈련장 → 백 관장 → 시너지)'); }
      else { P.title('아직 이어질 시너지가 없다'); P.text('기술을 더 배우면 내 기술로 이을 수 있는 것이 여기에 뜬다.'); }
      P.gap(4); P.label('시너지: 서로 다른 두 기술을 잇는다', '#c9d4ff'); P.label('연계: 같은 기술을 한 번 더 건다', '#c9d4ff');
      return;
    }
    const lines = []; let last = null;
    R.forEach((id, i) => { const st = synStatus(d, id); if (st !== last) { lines.push({ h: st, n: R.filter(x => synStatus(d, x) === st).length }); last = st; } lines.push({ id, i, st }); });
    const VIS = 13, at = lines.findIndex(L => L.i === this.sel);
    if (at - 1 < this.top) this.top = Math.max(0, at - 1);
    if (at >= this.top + VIS) this.top = at - VIS + 1;
    lines.slice(this.top, this.top + VIS).forEach((L, j) => {
      const y = 80 + j * 18;
      if (L.h) { infoHead(u, `${SYN_TAG[L.h]} ${L.n}`, 24, y + 3, SYN_COL[L.h]); return; }
      const S = SYNERGY[L.id], on = L.i === this.sel;
      infoRow(u, 22, y, 370, 16, on, col);
      rect(u, SYN_COL[L.st], 28, y + 5, 6, 6);
      const nw = this.news.syn && this.news.syn.includes(L.id);
      if (nw) drawText(u, '새', 40, y + 2, { size: 11, color: '#ff8a2b', bold: true });
      drawText(u, fitText(S.name, nw ? 244 : 260, 11, L.st === 'ready'), nw ? 56 : 40, y + 2, { size: 11, color: on ? '#ffffff' : SYN_COL[L.st], bold: L.st === 'ready' });
      drawText(u, SYN_KIND[S.kind], 386, y + 2, { size: 11, align: 'r', color: UI.faint });
    });
    if (lines.length > VIS) drawText(u, `${this.sel + 1} / ${R.length}`, 386, 315, { size: 11, align: 'r', color: UI.faint });
    const id = R[this.sel], S = SYNERGY[id]; if (!S) return;
    const st = synStatus(d, id), P = infoPane(u, 400, 78, 218, 240, col), where = S.kind === 'syn' ? '훈련장 백 관장' : '부두 파식대 학원';
    P.foot(st === 'learned' ? '익혔다. 경기에서 그대로 이어진다.' : st === 'ready' ? `배우는 곳: ${where}` : '필요한 기술을 먼저 배우자', SYN_COL[st]);
    P.label(`${SYN_KIND[S.kind]} · ${S.kind === 'syn' ? '백 관장' : '파식대 학원'}`);
    P.title(S.name, st === 'missing' ? '#c9d4ff' : SYN_COL[st]);
    P.label('필요한 기술');
    const parts = synMoves(S);
    parts.forEach((m, i) => {
      if (S.kind === 'chain' && i > 0) return;
      const own = d.known.includes(m) || comboOnly(m);
      P.label(`${own ? '✓' : '×'} ${synName(m)}${S.kind === 'chain' ? ' (두 번 연속)' : ''}${own ? '' : ' — 아직 모른다'}`, own ? '#6be38a' : '#ff8a8a');
    });
    P.rule();
    P.label('거는 법');
    P.text(S.how, '#9be3ff', 4);
    if (S.power > 1) P.kv('위력', `${S.power}배`, '#ffd65a');
    if (st !== 'learned') P.kv('수업료', d.synPaid && d.synPaid[id] ? '무료(다시 배우기)' : fmtMoney(S.cost), '#ffd65a');
  }
  // ---- 상황 기술: the I slots (equipped here), then what I, Space, the corner and L with energy do, each with where it
  // goes, the energy, health and stun, and its mastery
  sitRows() {
    const c = this.c, d = c.d, R = [0, 1, 2].map(i => ({ g: 'aux', i }));
    const dash = CHARACTERS.rookie.dashSig || (c.stats.weight >= 105 ? 'spear' : 'cutter');
    R.push({ g: 'i', id: dash, key: 'I', how: '달리다가 서 있는 상대 앞에서 I', cost: B.dashSigCost });
    R.push({ g: 'i', id: 'reboundKick', key: 'I', how: '로프에 걸린 상대에게 I (로프에 걸기를 장착했을 때)', cost: B.reboundKickCost });
    for (const [id, how] of [['ropeKick', '정면으로 잡고, 바라보는 쪽 로프 가까이에서 Space'], ['shoulderLift', '정면으로 잡고 로프에서 멀 때 Space · 멘 채로 K: 일렉트릭 체어 드롭 · 코너 앞에서 K: 턴버클에 앉힌다'], ['superGerman', '턴버클에 앉힌 상대 앞에서 Space']]) R.push({ g: 'space', id, key: 'Space', how, cost: SPECIALS[id] });
    R.push({ g: 'corner', id: 'cornerBackdrop', key: 'K', how: '턴버클에 앉힌 상대 앞에서 K', cost: 0 }, { g: 'corner', id: 'elecChair', key: 'K', how: '어깨에 멘 상대를 링 가운데에서 K', cost: 0 });
    R.push({ g: 'corner', dive: d.moves.topStand || 'missileDropkick', key: 'J', how: '코너 위에서 서 있는 상대에게 J' }, { g: 'corner', dive: d.moves.topDown || c.styleDef.dive, key: 'J', how: '코너 위에서 누운 상대에게 J' });
    for (const [k, C] of Object.entries(COUNTERS)) R.push({ g: 'counter', id: C.id, name: C.name, key: 'L', how: COUNTER_HOW[k] || '맞기 직전 L', cost: C.cost });
    return R;
  }
  drawSituation(u, col) {
    const c = this.c, d = c.d, R = this.rows(), A0 = d.aux || { known: [], slots: [] }, ik = this.game.input.label('aux');
    const keyOf = k => (k === 'I' ? ik : k === 'Space' ? this.game.input.label('fin') : k === 'K' ? this.game.input.label('grab') : k === 'L' ? this.game.input.label('dodge') : this.game.input.label('atk'));
    const lines = [];
    for (const [g, name, note] of SIT_GROUPS) { lines.push({ h: name, note }); R.forEach((r, i) => { if (r.g === g) lines.push({ r, i }); }); }
    const VIS = 13, at = lines.findIndex(L => L.i === this.sel);
    if (at - 1 < this.top) this.top = Math.max(0, at - 1);
    if (at >= this.top + VIS) this.top = at - VIS + 1;
    lines.slice(this.top, this.top + VIS).forEach((L, j) => {
      const y = 80 + j * 18;
      if (L.h) { infoHead(u, L.h, 24, y + 3, col, L.note); return; }
      const r = L.r, on = L.i === this.sel && !this.pickAux;
      infoRow(u, 22, y, 370, 16, on, col);
      if (r.g === 'aux') {
        const id = A0.slots[r.i], open = auxSlotOpen(d, r.i), X = id && AUX[id];
        keycap(u, ik, 27, y + 1); drawText(u, String(r.i + 1), 44, y + 2, { size: 11, color: UI.faint });
        if (!open) { drawText(u, `잠김 · 레벨 ${AUX_SLOT3_LV}에 열린다`, 82, y + 2, { size: 11, color: UI.faint }); return; }
        const nw = X && this.news.aux && this.news.aux.includes(id);
        if (nw) drawText(u, '새', 82, y + 2, { size: 11, color: '#ff8a2b', bold: true });
        drawText(u, X ? X.name : A0.known.length ? '비어 있음 · Enter로 넣기' : '비어 있음 · 파식대 학원에서 배운다', nw ? 98 : 82, y + 2, { size: 11, color: X ? (on ? '#ffffff' : '#ffb347') : UI.faint });
        if (X) { drawText(u, X.cost ? `에너지 ${X.cost}` : '', 250, y + 2, { size: 11, color: UI.dim }); const I = masteryInfo(c.masteryOf(AUX_MASTERY[id])); gauge(u, 306, y + 7, 42, 3, I.k, 'fin', { col: I.max ? '#ffd65a' : '#49d6ff' }); drawText(u, lvText(I.lv), 388, y + 2, { size: 11, align: 'r', color: I.lv ? '#9be3ff' : UI.faint }); }
        return;
      }
      const kw = keycap(u, keyOf(r.key), 27, y + 1), name = r.dive ? (ATTACKS[r.dive] || {}).name : r.name || (MOVES[r.id] || {}).name;
      drawText(u, fitText(name || '-', 150), Math.max(82, 27 + kw + 6), y + 2, { size: 11, color: on ? '#ffffff' : '#c9d4ff' });
      if (r.cost) drawText(u, `에너지 ${r.cost}`, 250, y + 2, { size: 11, color: UI.dim });
      if (r.id) { const I = masteryInfo(c.masteryOf(r.id)); gauge(u, 306, y + 7, 42, 3, I.k, 'fin', { col: I.max ? '#ffd65a' : '#49d6ff' }); drawText(u, lvText(I.lv), 388, y + 2, { size: 11, align: 'r', color: I.lv ? '#9be3ff' : UI.faint }); }
    });
    if (lines.length > VIS) drawText(u, `${this.sel + 1} / ${R.length}`, 386, 315, { size: 11, align: 'r', color: UI.faint });
    const r = R[this.sel]; if (!r) return;
    const P = infoPane(u, 400, 78, 218, 240, col);
    if (r.g === 'aux') {
      const id = A0.slots[r.i], X = id && AUX[id];
      P.foot(auxSlotOpen(d, r.i) ? (A0.known.length ? 'Enter: 넣을 기술 고르기 · 빼기' : '부두의 파식대 학원 → 보조 기술 강습') : `레벨 ${AUX_SLOT3_LV}에 열린다`, '#ff8a2b');
      P.label(`${ik} 칸 ${r.i + 1} · 배운 기술 ${A0.known.length}개`);
      if (!X) { P.title(auxSlotOpen(d, r.i) ? '비어 있음' : '잠긴 칸', UI.dim); P.text(A0.known.length ? '배운 보조 기술을 넣는다. 조건이 맞는 순간 화면 아래에 기술 이름이 뜨고, 그때 누른다.' : '보조 기술은 부두의 파식대 학원에서 연습 링 강습으로 배운다. 상황을 먼저 만들고, 그다음 누르는 기술이다.'); return; }
      P.title(X.name, '#ffb347');
      P.text(auxKeys(X.how, a => this.game.input.label(a)), '#9be3ff', 3);
      P.text(X.desc, '#c9d4ff', 4);
      P.rule();
      P.kv('에너지', X.cost ? String(X.cost) : '없음');
      if (X.cd) P.kv('다시 쓰기까지', `${X.cd}초`);
      const I = masteryInfo(c.masteryOf(AUX_MASTERY[id]));
      P.kv('숙련', lvText(I.lv), I.max ? '#ffd65a' : '#9be3ff'); P.bar(I.k, 'fin', I.max ? '#ffd65a' : '#49d6ff');
      return;
    }
    if (r.dive) {
      const D = ATTACKS[r.dive] || {};
      P.foot('코너 위에서 쓰는 기술은 상대가 서 있는지 누웠는지로 정해진다', UI.dim);
      P.label(`${keyOf('J')} · 코너 위`);
      P.title(D.name || '-');
      P.text(r.how, '#9be3ff', 2);
      P.text(D.desc || '', '#c9d4ff', 5);
      P.rule();
      P.kv('기절', String(D.stun || 0));
      return;
    }
    const m = MOVES[r.id] || {};
    P.label(`${keyOf(r.key)} · ${r.cost ? `에너지 ${r.cost}` : '에너지 없음'}`);
    P.title(r.name || m.name || '-');
    P.text(r.how, '#9be3ff', 3);
    if (m.desc) P.text(m.desc, '#c9d4ff', 3);
    P.rule();
    if (m.hp != null) P.kv('피해 · 기절', `${m.hp} · ${m.stun || 0}`);
    const I = masteryInfo(c.masteryOf(r.id));
    P.kv('숙련', lvText(I.lv), I.max ? '#ffd65a' : '#9be3ff'); P.bar(I.k, 'fin', I.max ? '#ffd65a' : '#49d6ff');
    P.kv('숙련 피해', `+${Math.round(I.bonus * 100)}%`);
  }
  drawAuxPick(u) {
    const P = this.pickAux, d = this.c.d, cur = (d.aux && d.aux.slots[P.slot]) || null, ik = this.game.input.label('aux');
    fade(u, .4);
    panel(u, 120, 84, 400, 232, { accent: '#ff8a2b' });
    drawText(u, `${ik} 칸 ${P.slot + 1}에 넣을 보조 기술`, 132, 92, { color: '#ff8a2b', bold: true });
    P.list.slice(0, 9).forEach((id, i) => {
      const on = i === P.i, y = 112 + i * 18;
      infoRow(u, 130, y, 200, 16, on, '#ff8a2b');
      drawText(u, id ? AUX[id].name : '(비우기)', 136, y + 2, { size: 11, color: on ? '#ffffff' : id ? '#ffb347' : UI.faint });
      if (id === cur) rect(u, '#6be38a', 316, y + 6, 5, 5);
    });
    const id = P.list[P.i], X = id && AUX[id];
    const Q = infoPane(u, 338, 110, 172, 196, '#ff8a2b');
    if (!X) { Q.title('비우기', UI.dim); Q.text('이 칸을 비워 둔다.'); return; }
    Q.title(X.name, '#ffb347');
    if (id === cur) Q.label('● 지금 이 칸에 있다', '#6be38a');
    else if (d.aux.slots.includes(id)) Q.label(`지금 칸 ${d.aux.slots.indexOf(id) + 1}에 있다: 옮긴다`, UI.dim);
    Q.text(auxKeys(X.how, a => this.game.input.label(a)), '#9be3ff', 3);
    Q.text(X.desc, '#c9d4ff', 4);
  }
  // the move picker and the finisher picker: a list and the selected one's card
  drawPick(u) {
    const c = this.c, d = c.d, P = this.pick, top = clamp(P.i - 4, 0, Math.max(0, P.list.length - 8)), cur = P.s ? d.moves[P.pos][P.s] : d.moves[P.pos];
    fade(u, .4);
    panel(u, 120, 84, 400, 232, { accent: '#ffd65a' });
    drawText(u, P.s ? `${SLOT_KEYS[P.s]} 칸에 넣을 기술` : P.pos === 'catch' ? '받아치기 기술' : '반격 기술', 132, 92, { color: '#ffd65a', bold: true });
    if (P.list.length > 8) drawText(u, `${P.i + 1} / ${P.list.length}`, 508, 95, { size: 11, align: 'r', color: UI.faint });
    P.list.slice(top, top + 8).forEach((id, j) => {
      const i = top + j, on = i === P.i, y = 112 + j * 18;
      infoRow(u, 130, y, 200, 16, on, '#ffd65a');
      const nw = this.isNew(id);
      if (nw) drawText(u, '새', 136, y + 2, { size: 11, color: '#ff8a2b', bold: true });
      drawText(u, fitText(MOVES[id].name, nw ? 124 : 140), nw ? 152 : 136, y + 2, { size: 11, color: on ? '#ffffff' : MOVES[id].evo ? '#ffd65a' : '#c9d4ff' });
      if (id === cur) rect(u, '#6be38a', 286, y + 6, 5, 5);
      drawText(u, lvText(masteryInfo(c.masteryOf(id)).lv), 326, y + 2, { size: 11, align: 'r', color: UI.dim });
    });
    const id = P.list[P.i], m = MOVES[id];
    if (!m) return;
    const Q = infoPane(u, 338, 110, 172, 196, '#ffd65a'), I = masteryInfo(c.masteryOf(id));
    Q.title(m.name);
    if (id === cur) Q.label('● 지금 장착 중', '#6be38a');
    if (m.pos === 'rear') Q.label('상대를 돌려세워 뒤에서 건다', '#9be3ff');
    Q.text(m.desc || '', '#c9d4ff', 6);
    Q.rule();
    Q.kv('숙련', lvText(I.lv), '#9be3ff');
    Q.kv('피해', `+${Math.round(I.bonus * 100)}%`);
  }
  drawFinPick(u) {
    const c = this.c, d = c.d, P = this.pickFin, TYPE = { grab: '잡기', dive: '다이브', stance: '자세', strike: '타격', quake: '지진' };
    fade(u, .4);
    panel(u, 120, 84, 400, 232, { accent: '#ffd65a' });
    drawText(u, '피니셔 바꾸기', 132, 92, { color: '#ffd65a', bold: true });
    P.list.slice(0, 10).forEach((id, i) => {
      const F = FINISHERS[id], on = i === P.i, y = 112 + i * 18;
      infoRow(u, 130, y, 200, 16, on, F.color || '#ffd65a');
      drawText(u, fitText(F.name, 130), 136, y + 2, { size: 11, color: on ? '#ffffff' : F.color });
      if (id === d.finisher) rect(u, '#6be38a', 286, y + 6, 5, 5);
      drawText(u, lvText(masteryInfo(c.masteryOf(finKey(id))).lv), 326, y + 2, { size: 11, align: 'r', color: UI.dim });
    });
    const F = FINISHERS[P.list[P.i]];
    if (!F) return;
    const Q = infoPane(u, 338, 110, 172, 196, F.color || '#ffd65a');
    Q.title(F.name, F.color);
    if (P.list[P.i] === d.finisher) Q.label('● 지금 장착 중', '#6be38a');
    Q.kv('종류', TYPE[F.type] || '-');
    Q.gap(4);
    Q.text(`"${F.line}"`, '#c9d4ff', 3);
  }
}

// ---- map ----
export class MapMenu extends Menu {
  update(dt) { super.update(dt); const inp = this.game.input; if (inp.pressed('map') || this.back() || this.ok()) { if (inp.pressed('map') || this.ok()) this.W.closeTop(); } }
  draw(u) {
    const W = this.W, here = W.loc;
    if (W.L.ship) { this.shipMap(u); return; }
    this.frame(u, '지도', 40, 30, 560, 300, '#49d6ff');
    // facility box
    rect(u, '#1b2450', 70, 70, 260, 120); drawText(u, '항구 체육관', 200, 74, { size: 11, align: 'c', color: '#ff8fc4' });
    const node = (id, x, y, name, lock) => { const on = id === here; rect(u, '#05060f', x - 31, y - 9, 62, 20); rect(u, on ? '#ffd65a' : lock ? '#2a2a3a' : '#26315f', x - 30, y - 8, 60, 18); drawText(u, name, x, y - 5, { size: 11, align: 'c', color: on ? '#141a36' : lock ? UI.faint : '#ffffff' }); };
    node('office', 110, 110, '사장실'); node('gym', 200, 110, '훈련장'); node('arena', 290, 110, '대기실'); node('lobby', 200, 156, '로비');
    rect(u, '#3a4688', 196, 166, 8, 44);
    // street
    rect(u, '#2a2a3a', 60, 214, 520, 18); drawText(u, '부둣길', 320, 217, { size: 11, align: 'c', color: UI.dim });
    { const H = W.c.d.harbor, ok = H && H.stage === 'REPAIRED'; rect(u, ok ? '#1f6a8a' : '#3a3046', 586, 214, 40, 18); drawText(u, '부두', 606, 217, { size: 11, align: 'c', color: ok ? '#bff3ff' : '#8a8aa0' }); }
    node('street', 300, 222, '정문');
    node('clinic', 90, 258, '항구의원'); node('shop', 160, 258, '돛대 상회');
    rect(u, '#14405a', 200, 250, 56, 16); drawText(u, '웨이브', 228, 252, { size: 11, align: 'c', color: '#bff3ff' });
    rect(u, '#5a2a3a', 300, 250, 50, 16); drawText(u, '포차', 325, 252, { size: 11, align: 'c', color: '#ffd0d8' });
    rect(u, '#2a3a5a', 360, 250, 50, 16); drawText(u, '광장', 385, 252, { size: 11, align: 'c', color: '#c9d4ff' });
    node('rivalgym', 448, 258, '철썩 짐', !W.unlocked('rivalgym'));
    rect(u, '#3a3020', 486, 250, 40, 16); drawText(u, '하역장', 506, 252, { size: 11, align: 'c', color: '#ffd65a' });
    node('dome', 556, 258, '등대 돔', !W.unlocked('dome'));
    drawText(u, '지금 위치: ' + W.L.name, 320, 290, { size: 11, align: 'c', color: '#ffd65a' });
    this.foot(u, '잠긴 곳: 철썩 짐(명성 40) · 등대 돔(타이틀전 계약) · M/Esc 닫기', 306);
  }
}

// on board: the ten floors, which are open, which are done, where you are
MapMenu.prototype.shipMap = function (u) {
  const W = this.W, d = this.c.d, here = W.L.ship;
  this.frame(u, '리바이어던 — 층별 안내', 160, 24, 320, 312, '#9fd6ff');
  for (let n = 10; n >= 1; n--) {
    const y = 48 + (10 - n) * 24, open = W.unlocked('ship' + n) || n === 1, done = W.shipDone(n), on = n === here;
    rect(u, '#05060f', 189, y - 1, 262, 21); rect(u, on ? '#ffd65a' : open ? '#1f3a6a' : '#1a1c26', 190, y, 260, 19);
    drawText(u, `${n}층`, 204, y + 4, { size: 11, color: on ? '#141a36' : open ? '#ffffff' : UI.faint });
    drawText(u, W.shipFloorName(n), 236, y + 4, { size: 11, color: on ? '#141a36' : open ? '#c9d4ff' : UI.faint });
    drawText(u, done ? '완료' : open ? '열림' : '잠김', 442, y + 4, { size: 11, align: 'r', color: on ? '#141a36' : done ? '#6be38a' : open ? '#ffd65a' : UI.faint });
  }
  this.foot(u, '필수 경기를 이기면 위층 계단이 열린다 · M/Esc 닫기', 312);
};
// ---- ranking ----
export class RankMenu extends Menu {
  constructor(W) { super(W); this.sel = this.c.rank - 1; }
  update(dt) {
    super.update(dt);
    this.nav(this.c.rankList().length);
    if (this.back()) return;
    if (this.ok()) this.W.closeTop();
  }
  draw(u) {
    const c = this.c, L = c.rankList(), champion = c.champion;
    const rows = 15, first = clamp(this.sel - rows + 1, 0, Math.max(0, L.length - rows));
    this.frame(u, '선수 랭킹', 120, 20, 400, 320, '#ffd65a');
    const belt = champion === 'player' ? c.d.name : CHARACTERS[champion]?.name || '공석';
    drawText(u, `내 랭킹 ${c.rank}위 · 챔피언 ${belt}`, 320, 44, { size: 11, color: '#ffd65a', align: 'c' });
    L.slice(first, first + rows).forEach((e, i) => {
      const y = 60 + i * 17, me = e.id === 'player', on = i + first === this.sel, wrestler = CHARACTERS[e.id];
      if (me || on) rect(u, me ? '#3a3a1a' : '#26315f', 134, y - 2, 372, 16);
      drawText(u, `${first + i + 1}`, 150, y, { size: 11, align: 'r', color: me ? '#ffd65a' : UI.dim });
      drawText(u, me ? c.d.name : wrestler?.name || e.id, 162, y, { size: 11, color: me ? '#ffd65a' : '#ffffff' });
      drawText(u, e.id === champion ? '챔피언' : me ? c.styleDef.label : wrestler?.nick || '', 270, y, { size: 11, color: UI.dim });
      drawText(u, `${e.w}승 ${e.l}패`, 496, y, { size: 11, align: 'r', color: UI.dim });
    });
    this.foot(u, '↑↓ 랭킹 이동 · Enter/Esc 닫기', 324);
  }
}

// ---- pause ----
export class PauseMenu extends Menu {
  items() { return [{ label: '계속하기', act: () => this.W.closeTop() }, { label: '저장하기', act: () => { this.c.save(); this.W.toast('저장했다', '#9be36b'); this.W.closeTop(); } }, { label: '조작법', act: () => this.game.showControls() }, { label: '설정', act: () => this.game.openSettings() }, { label: '저장하고 타이틀로', act: () => { this.c.save(); this.game.toTitle(); } }]; }
  update(dt) { super.update(dt); const it = this.items(); this.nav(it.length); if (this.back()) return; if (this.ok()) { this.game.audio.sfx('ok'); it[this.sel].act(); } }
  draw(u) { this.frame(u, '메뉴', 220, 90, 200, 160, '#49d6ff'); menuList(u, this.items(), this.sel, 238, 118, { w: 164, lh: 20 }); this.foot(u, 'Enter 결정 · Esc 닫기', 232); }
}

// ---- after a match ----
export class ResultMenu extends Menu {
  constructor(W, sum, res, kind, offer) { super(W); this.sum = sum; this.res = res; this.kind = kind; this.offer = offer; this.shownInj = this.c.d.injury - sum.injury; }
  update(dt) {
    super.update(dt);
    this.shownInj = Math.min(this.c.d.injury, this.shownInj + dt * 12);
    if (this.t > .6 && (this.ok() || this.game.input.menuPressed('cancel'))) {
      this.W.closeTop();
      if (this.W.checkGameOver()) return;
      const d = this.c.d;
      if (this.sum.ups.length) this.W.toast(`레벨 업! Lv ${d.level} — 능력치 포인트 +${this.sum.ups.length * 2} (Tab)`, '#6be38a');
      const ms = this.sum.mastery, evo = ms && ms.evolved.length ? evolveTalk(ms.evolved) : [];
      if (ms) ms.ups.forEach(x => this.W.toast(`기술 숙련 ${x.text}`, '#9be3ff'));
      const lesson = this.W.lesson || []; this.W.lesson = null;
      if (this.c.injuryLevel !== 'danger' && (lesson.length || evo.length)) this.W.say(evo.concat(lesson));
      if (this.c.injuryLevel === 'danger') this.W.say(evo.concat(lesson, [{ who: 'me', text: `몸이 비명을 지른다… 부상 ${Math.round(d.injury)}%. 이대로는 위험하다. 항구의원에 가야 해.`, expr: 'hurt' }]));
      else if (this.c.injuryLevel === 'warn' && this.sum.injury > 0) this.W.toast(`부상 주의: ${Math.round(d.injury)}%`, '#ffb347');
    }
  }
  draw(u) {
    const s = this.sum, r = this.res, c = this.c, d = c.d, won = r.won;
    this.frame(u, this.kind === 'practice' || this.kind === 'spar' ? '연습 종료' : won ? '승리!' : r.draw ? '무승부' : '패배', 100, 30, 440, 296, won ? '#ffd65a' : r.draw ? '#c9d4ff' : '#ff5b5b');
    const rows = [];
    if (s.money) rows.push(['상금', fmtMoney(s.money), UI.money]);
    if (s.fame) rows.push(['명성', (s.fame > 0 ? '+' : '') + s.fame, UI.fame]);
    if (s.xp) rows.push(['경험치', '+' + s.xp, '#49d6ff']);
    if (s.rankBefore !== s.rankAfter) rows.push(['랭킹', `${s.rankBefore}위 → ${s.rankAfter}위`, s.rankAfter < s.rankBefore ? '#6be38a' : '#ff8a8a']);
    if (s.ups.length) rows.push(['레벨 업', `Lv ${d.level} (포인트 +${s.ups.length * 2})`, '#6be38a']);
    rows.forEach(([k, v, col], i) => { drawText(u, k, 130, 64 + i * 18, { color: UI.dim }); drawText(u, v, 510, 64 + i * 18, { align: 'r', color: col }); });
    s.lines.forEach((l, i) => drawText(u, l, 320, 64 + rows.length * 18 + 6 + i * 16, { size: 11, align: 'c', color: '#ffd65a' }));
    // injury: shown only here, after leaving the ring
    if (this.kind !== 'practice' && this.kind !== 'spar') {
      const y = 210, inj = this.shownInj, lvl = inj >= B.injuryDanger ? 'danger' : inj >= B.injuryWarn ? 'warn' : 'ok', col = lvl === 'danger' ? '#ff5b5b' : lvl === 'warn' ? '#ffb347' : UI.inj;
      icon(u, 'bandage', 130, y + 2, col, { scale: 2 });
      drawText(u, `부상 +${s.injury}`, 152, y, { color: col });
      gauge(u, 152, y + 18, 300, 9, inj / 100, 'inj', { col, colD: '#3a1450', trail: d.injury / 100 });
      drawText(u, Math.round(inj) + '%', 460, y + 15, { color: col, bold: true });
      drawText(u, d.injury >= 100 ? '…몸이 더는 버티지 못한다.' : lvl === 'danger' ? '위험! 치료하지 않고 다음 경기에서 100%가 되면 은퇴(게임 오버)' : lvl === 'warn' ? '주의: 항구의원이나 붕대로 치료하자' : '받은 피해만큼 부상이 쌓였다', 320, y + 34, { size: 11, align: 'c', color: col });
    }
    const ms = s.mastery;
    if (ms && ms.gains.length) {
      let y = 260;
      drawText(u, '기술 숙련  ' + ms.gains.slice(0, 3).map(x => `${x.name} +${x.add}`).join(' · ') + (ms.gains.length > 3 ? ` 외 ${ms.gains.length - 3}` : ''), 320, y, { size: 11, align: 'c', color: '#9be3ff' }); y += 13;
      if (ms.ups.length) { drawText(u, '▲ ' + ms.ups.slice(0, 2).map(x => x.text).join(' · '), 320, y, { size: 11, align: 'c', color: '#6be38a' }); y += 13; }
      if (ms.evolved.length) drawText(u, '★ 기술 진화! ' + ms.evolved.map(e => `${e.fromName} → ${e.toName}`).join(' · '), 320, y, { size: 11, align: 'c', color: '#ffd65a' });
    }
    prompt(u, [this.game.input.label('confirm')], '계속', 320, 300, { align: 'c' });
  }
}

// ---- season end ----
export class SeasonEndMenu extends Menu {
  update(dt) {
    super.update(dt);
    if (this.t > .8 && this.ok()) {
      const c = this.c, d = c.d;
      d.season++; d.day = 1; d.slot = 0; d.league = c.newLeague(d.season); d.flags.rankPts = Math.round((d.flags.rankPts || 0) * .6); d.seasonLog = { w: 0, l: 0, earned: 0, matches: [] }; d.events = {};
      c.save(true);
      this.W.closeTop();
      this.W.say([{ who: 'boss', text: `시즌 ${d.season}이 시작됐네! 새 얼굴들도 들어왔어. 철썩 짐 녀석들까지 리그에 합류했지.` }, { who: 'boss', text: '상대들도 한 해 동안 단단해졌을 거야. 방심하지 말게.' }]);
    }
  }
  draw(u) {
    const c = this.c, d = c.d, L = d.seasonLog;
    this.frame(u, `시즌 ${d.season} 결산`, 90, 30, 460, 296, '#ffd65a');
    const rows = [['전적', `${L.w}승 ${L.l}패`], ['최종 랭킹', d.flags.champion ? '챔피언' : c.rank + '위'], ['획득한 타이틀', d.titles.filter(t => t.season === d.season).map(t => t.name).join(', ') || '없음'], ['총수입', fmtMoney(L.earned)], ['레벨', `Lv ${d.level}`], ['명성', String(d.fame)], ['부상', Math.round(d.injury) + '%']];
    rows.forEach(([k, v], i) => { drawText(u, k, 120, 62 + i * 20, { color: UI.dim }); drawText(u, v, 520, 62 + i * 20, { align: 'r', color: '#ffffff' }); });
    const riv = Object.entries(d.h2h).sort((a, b) => (b[1].w + b[1].l) - (a[1].w + a[1].l)).slice(0, 3);
    drawText(u, '주요 라이벌: ' + (riv.length ? riv.map(([id, r]) => `${CHARACTERS[id].name} ${r.w}-${r.l}`).join(' · ') : '없음'), 320, 210, { size: 11, align: 'c', color: '#c9d4ff' });
    const best = L.matches.filter(m => m.won).slice(-1)[0];
    if (best) drawText(u, `기억에 남는 경기: ${best.day}일 vs ${best.opp}`, 320, 228, { size: 11, align: 'c', color: '#ffd65a' });
    prompt(u, ['Enter'], '다음 시즌으로', 320, 296, { align: 'c' });
  }
}

// ---- career over ----
export class GameOverScene {
  constructor(game, career) { this.game = game; this.c = career; this.t = 0; this.sel = 0; game.audio.music(null); game.audio.jingle('gameover'); career.d.retired = true; }
  items() { return [{ label: '마지막 아침부터 다시 하기', act: () => { const k = this.c.constructor.loadCheckpoint(this.c.d.saveSlot || 1); if (k && k.d.injury < 100) { k.d.retired = false; k.save(); this.game.career = k; this.game.startCareer('continue', k); } else this.game.toTitle(); } }, { label: '마지막 벨 (엔딩 보기)', act: () => { const d = this.c.d; d.ending = { id: this.endKind(), season: d.season, day: d.day, at: Date.now(), cause: 'injury' }; d.retired = true; this.c.save(); this.game.go(() => new EndingScene(this.game, this.c, { id: d.ending.id })); } }, { label: '타이틀로', act: () => this.game.toTitle() }]; }
  endKind() { return retireKind(this.c.d); }
  update(dt) { this.t += dt; const inp = this.game.input, it = this.items(); if (inp.pressed('up') || inp.pressed('down')) { this.sel = (this.sel + (inp.pressed('up') ? it.length - 1 : 1)) % it.length; this.game.audio.sfx('ui'); } if (this.t > 1.5 && inp.menuPressed('confirm')) { this.game.audio.sfx('ok'); it[this.sel].act(); } }
  draw(w, u) {
    const d = this.c.d;
    bands(w, 0, 0, 640, 360, ['#05060f', '#0a0b18', '#0e1022', '#120f26']);
    u.clearRect(0, 0, 640, 360);
    const a = clamp(this.t / 1.5, 0, 1);
    u.globalAlpha = a;
    drawText(u, '선수 생명 종료', 320, 60, { scale: 3, align: 'c', color: '#ff5b5b', bold: true, outline: '#05060f' });
    drawText(u, '부상 게이지가 100%에 도달했다. 더는 링에 설 수 없다.', 320, 116, { align: 'c', color: '#eef2ff' });
    drawPortrait(u, this.c.look(), 'sad', 280, 140, 80, { px: 3, dy: 10 });
    drawText(u, `${d.name} · 시즌 ${d.season} ${d.day}일 · ${d.record.w}승 ${d.record.l}패 · 최고 랭킹 ${this.c.rank}위`, 320, 230, { size: 11, align: 'c', color: UI.dim });
    menuList(u, this.items(), this.sel, 230, 252, { w: 180 });
    u.globalAlpha = 1;
  }
}
export const menuSlots = SLOT_NAMES;
export const menuDays = SEASON_DAYS;
export const menuTime = fmtTime;
export const menuTW = textWidth;
export const menuMix = mixHex;
