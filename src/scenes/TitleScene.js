// Title screen and quick-match setup.
import { VIEW_W, VIEW_H, RNG, clamp, damp } from '../core/util.js';
import { drawText, textWidth } from '../render/pixelfont.js';
import { UI, mixHex } from '../render/palette.js';
import { canvas, rect, bands, ellipse, line, poly, glow, cone, neon, windowPane } from '../render/painter.js';
import { panel, menuList, prompt, gauge, fade } from '../render/ui.js';
import { BodyCanvas } from '../render/raster.js';
import { drawBody } from '../render/body.js';
import { Joints, dimsFor, solveFK, toWorld, JN } from '../anim/skeleton.js';
import { stancePose } from '../anim/clips.js';
import { CHARACTERS, ROSTER_IDS, STYLES, STAT_INFO, statBar } from '../data/characters.js';
import { MODES } from '../combat/MatchManager.js';
import { ARENAS } from '../combat/arena.js';
import { DIFFICULTY } from '../combat/AIController.js';
import { FINISHERS } from '../data/moves.js';
import { TitleArt, chapterOf, bakeLogo, drawLogo, FINAL_TAGLINE, PIER_Y, STAND_X } from './TitleArt.js';
import { slotInfo, latestSlot } from '../world/CareerManager.js';

const P = new Float32Array(16);
// A wrestler standing in a stance, drawn outside any match (menus, title, town portraits).
export class Mannequin {
  constructor() { this.bc = new BodyCanvas(); this.j = new Joints(); }
  draw(g, look, stance, x, y, face, t, o = {}) {
    const d = dimsFor(look.build, look.scale || 1);
    stancePose(stance, t, P);
    if (o.pose) for (let i = 0; i < 16; i++) P[i] = o.pose[i];
    solveFK(P, d, this.j, {});
    toWorld(this.j, face, x, y);
    this.bc.setLight(o.env || { rim: '#4fd6ff' });
    this.bc.begin(this.j.x(0), this.j.y(0) - 4);
    drawBody(this.bc, this.j, d, look, { expr: o.expr || 'neutral', cape: o.cape, hand: o.hand });
    this.bc.finish({ outline: o.outline });
    this.bc.drawTo(g, 0, 0, o.alpha != null ? o.alpha : 1);
  }
}

// letters spread out (the English line under the logo)
function spaced(u, s, cx, y, col, gap = 4) {
  const ws = [...s].map(ch => (ch === ' ' ? 6 : textWidth(ch, 11, 1, true))), total = ws.reduce((a, b) => a + b + gap, -gap);
  let x = cx - total / 2;
  [...s].forEach((ch, i) => { if (ch !== ' ') drawText(u, ch, x, y, { size: 11, color: col, bold: true, outline: '#05060f' }); x += ws[i] + gap; });
}
// two thin rules and a small wave between them
function waveRule(u, cx, y, t, col) {
  rect(u, col, cx - 132, y, 112, 1); rect(u, col, cx + 20, y, 112, 1);
  for (let x = -14; x <= 14; x += 1) rect(u, col, cx + x, y + Math.round(Math.sin(x * .45 + t * 2.4) * 2), 1, 1);
}

// The title: the harbour at night and the one at the end of the pier facing the sea (TitleArt), the story's chapter of
// the latest save on the horizon, the logo, a line of the story, the menu down the left.
export class TitleScene {
  constructor(game, o = {}) {
    this.game = game; this.t = 0; this.sel = 0; this.man = new Mannequin();
    this.onCareer = o.onCareer; this.hasSave = o.hasSave; this.onNew = o.onNew; this.onSlots = o.onSlots;
    this.info = this.hasSave ? slotInfo(latestSlot()) : null;
    this.chapter = o.chapter || chapterOf(this.info);
    this.art = new TitleArt(this.chapter); this.logo = bakeLogo();
    this.look = (this.info && this.info.look) || CHARACTERS.rookie.look;
    game.audio.music('title');
    game.screen.resetFx();
  }
  items() {
    return [
      { label: this.hasSave ? '커리어 이어하기' : '커리어 시작', act: () => this.onCareer && this.onCareer(this.hasSave ? 'continue' : 'new') },
      ...(this.hasSave ? [{ label: '새 커리어 (슬롯 고르기)', act: () => this.onSlots ? this.onSlots('new') : this.onCareer && this.onCareer('new') }, { label: '세이브 슬롯', act: () => this.onSlots && this.onSlots('load') }] : []),
      { label: '빠른 경기', act: () => this.game.go(() => new QuickScene(this.game, 'quick')) },
      { label: '온라인 대전 (1:1)', act: () => this.game.playOnline && this.game.playOnline() },
      { label: '연습 모드', act: () => this.game.go(() => new QuickScene(this.game, 'practice')) },
      { label: '기초 훈련 (튜토리얼)', act: () => this.game.playTutorial && this.game.playTutorial(null, () => this.game.toTitle()) },
      { label: '설정', act: () => this.game.openSettings && this.game.openSettings() },
      { label: '조작법', act: () => this.game.showControls() },
    ];
  }
  update(dt) {
    this.t += dt;
    const inp = this.game.input, it = this.items(), A = this.game.audio;
    if (inp.pressed('up')) { this.sel = (this.sel + it.length - 1) % it.length; A.sfx('ui'); }
    if (inp.pressed('down')) { this.sel = (this.sel + 1) % it.length; A.sfx('ui'); }
    if (inp.menuPressed('confirm')) { A.init(); A.sfx('ok'); it[this.sel].act(); }
    this.art.update(dt);
  }
  draw(w, u) {
    const t = this.t, C = this.art.C;
    // the picture, the one at the end of the pier facing the sea, then the spray and the rain over them
    this.art.drawBack(w);
    this.man.draw(w, this.look, 'calm', STAND_X, PIER_Y, 1, t, { env: { rim: this.art.flash > .3 ? '#ffffff' : C.rim } });
    this.art.drawFront(w);
    const open = clamp(t / 1.4, 0, 1);   // out of the dark
    if (open < 1) { w.globalAlpha = 1 - open; rect(w, '#000000', 0, 0, VIEW_W, VIEW_H); w.globalAlpha = 1; }
    u.clearRect(0, 0, VIEW_W, VIEW_H);
    // the logo, a glint running across it every few seconds; the English name; a wave between two rules
    const L = this.logo, bob = Math.round(Math.sin(t * 1.1) * 1.5), lx = Math.round(VIEW_W / 2 - L.W / 2), ly = 10 + bob, la = clamp((t - .3) / .9, 0, 1);
    u.globalAlpha = la;
    glow(u, VIEW_W / 2, ly + 36, 180, '#ff5fa2', .14);
    drawLogo(u, L, lx, ly, ((t - 1.4) % 6.5) / 1.1);
    spaced(u, 'NIGHT HARBOR SLAM', VIEW_W / 2, ly + L.H - 6, '#9fd6ff');
    const ry = ly + L.H + 10;
    waveRule(u, VIEW_W / 2, ry, t, 'rgba(159,214,255,.6)');
    // the chapter of the story the latest save has reached, and a line of it (after an ending, the game's last question)
    u.globalAlpha = clamp((t - .9) / .8, 0, 1);
    drawText(u, `제${C.n}장 · ${C.name}`, VIEW_W / 2, ry + 8, { size: 11, align: 'c', color: '#ffd65a', outline: '#05060f' });
    const lines = this.info && this.info.seen ? [FINAL_TAGLINE] : C.lines, per = 7, k = (t % per) / per, line0 = lines[Math.floor(t / per) % lines.length];
    u.globalAlpha *= clamp(Math.min(k / .12, (1 - k) / .12), 0, 1);
    line0.forEach((s, i) => drawText(u, s, VIEW_W / 2, ry + 24 + i * 14, { size: 11, align: 'c', color: '#eef2ff', outline: '#05060f' }));
    u.globalAlpha = 1;
    // the menu down the left over a dark wash
    const it = this.items(), lh = it.length > 8 ? 17 : 19, top = 336 - it.length * lh, ma = clamp((t - .7) / .6, 0, 1);
    u.globalAlpha = ma;
    const gr = u.createLinearGradient(0, 0, 270, 0); gr.addColorStop(0, 'rgba(5,6,15,.84)'); gr.addColorStop(.7, 'rgba(5,6,15,.6)'); gr.addColorStop(1, 'rgba(5,6,15,0)');
    u.fillStyle = gr; u.fillRect(0, top - 14, 270, VIEW_H - top + 14);
    it.forEach((m, i) => {
      const y = top + i * lh, on = i === this.sel;
      if (on) {
        rect(u, '#ff5fa2', 16, y + 2, 3, 11); glow(u, 22, y + 7, 16, '#ff5fa2', .35);
        const tw = textWidth(m.label, 14, 1, true);
        for (let x = 0; x < tw; x += 2) rect(u, '#ff5fa2', 28 + x, y + 15 + Math.round(Math.sin(x * .35 - t * 6) * 1), 2, 1);
      }
      drawText(u, m.label, on ? 28 : 24, y, { color: on ? '#ffffff' : '#a9b4d8', bold: on, outline: '#05060f' });
    });
    drawText(u, '↑↓ 선택 · Enter 결정', 24, 344, { size: 11, color: UI.dim, outline: '#05060f' });
    if (this.info) drawText(u, `최근 저장 · ${this.info.name} · 시즌 ${this.info.season} · ${this.info.day}일차`, 634, 330, { size: 11, align: 'r', color: '#c9d4ff', outline: '#05060f' });
    drawText(u, 'v1.0 · 오리지널 게임', 634, 344, { size: 11, align: 'r', color: UI.faint, outline: '#05060f' });
    u.globalAlpha = 1;
  }
}

// ---- quick match / practice setup ----------------------------------------------------------------
const PLAY_IDS = ['rookie', ...ROSTER_IDS];
export class QuickScene {
  constructor(game, kind) {
    this.game = game; this.kind = kind; this.t = 0; this.row = 0; this.man = new Mannequin();
    const last = game.settings.lastQuick || {};
    this.v = Object.assign({ mode: kind === 'practice' ? 'practice' : 'single', me: 'rookie', foe: 'taesan', mate: 'dohyun', foe2: 'bjorn', level: 'normal', arena: 'hall', count: 6 }, kind === 'practice' ? { mode: 'practice', me: last.me || 'rookie', foe: last.foe || 'taesan' } : last);
    if (kind === 'practice') this.v.mode = 'practice';
    game.audio.music('lobby');
  }
  rows() {
    const v = this.v, M = this.kind === 'practice' ? ['practice'] : ['single', 'pin', 'tag', 'royal', 'rumble', 'street'];
    const R = [{ k: 'mode', label: '경기 방식', list: M, show: x => MODES[x].name }, { k: 'me', label: '내 선수', list: PLAY_IDS, show: x => CHARACTERS[x].name }];
    if (v.mode === 'tag') R.push({ k: 'mate', label: '내 파트너', list: PLAY_IDS, show: x => CHARACTERS[x].name });
    if (v.mode !== 'royal' && v.mode !== 'rumble') R.push({ k: 'foe', label: '상대', list: PLAY_IDS, show: x => CHARACTERS[x].name });
    if (v.mode === 'tag') R.push({ k: 'foe2', label: '상대 파트너', list: PLAY_IDS, show: x => CHARACTERS[x].name });
    if (v.mode === 'royal' || v.mode === 'rumble') R.push({ k: 'count', label: '참가 인원', list: v.mode === 'royal' ? [3, 4, 5, 6] : [4, 6, 8, 10], show: x => x + '명' });
    if (this.kind !== 'practice') R.push({ k: 'level', label: 'AI 난이도', list: ['easy', 'normal', 'hard', 'expert'], show: x => DIFFICULTY[x].name });
    if (v.mode !== 'street') R.push({ k: 'arena', label: '경기장', list: ['hall', 'pier', 'dome', 'gym'], show: x => ARENAS[x].name });
    R.push({ k: 'start', label: this.kind === 'practice' ? '연습 시작' : '경기 시작' }, { k: 'back', label: '돌아가기' });
    return R;
  }
  update(dt) {
    this.t += dt;
    const inp = this.game.input, A = this.game.audio, R = this.rows();
    this.row = clamp(this.row, 0, R.length - 1);
    if (inp.pressed('up')) { this.row = (this.row + R.length - 1) % R.length; A.sfx('ui'); }
    if (inp.pressed('down')) { this.row = (this.row + 1) % R.length; A.sfx('ui'); }
    const r = R[this.row];
    if (r.list && (inp.pressed('left') || inp.pressed('right'))) { const d = inp.pressed('left') ? -1 : 1, i = r.list.indexOf(this.v[r.k]); this.v[r.k] = r.list[(i + d + r.list.length) % r.list.length]; A.sfx('ui', { pitch: 1.2 }); }
    if (inp.menuPressed('cancel')) { A.sfx('back'); this.game.toTitle(); return; }
    if (inp.menuPressed('confirm')) {
      if (r.k === 'start') { A.sfx('ok'); this.start(); }
      else if (r.k === 'back') { A.sfx('back'); this.game.toTitle(); }
      else if (r.list) { const i = r.list.indexOf(this.v[r.k]); this.v[r.k] = r.list[(i + 1) % r.list.length]; A.sfx('ui'); }
    }
  }
  start() {
    const v = this.v, lv = v.level, rng = new RNG(Date.now() & 0xffff);
    this.game.settings.lastQuick = Object.assign({}, v); this.game.saveSettings();
    const me = { char: v.me, ctrl: 'human' };
    let E;
    if (v.mode === 'tag') E = [me, { char: v.mate, ctrl: 'ai', difficulty: lv }, { char: v.foe, ctrl: 'ai', difficulty: lv }, { char: v.foe2, ctrl: 'ai', difficulty: lv }];
    else if (v.mode === 'royal' || v.mode === 'rumble') { const pool = rng.shuffle(PLAY_IDS.filter(x => x !== v.me)); E = [me, ...pool.slice(0, v.count - 1).map(c => ({ char: c, ctrl: 'ai', difficulty: lv }))]; if (v.mode === 'rumble') E = [E[0], ...rng.shuffle(E.slice(1))]; }
    else E = [me, { char: v.foe, ctrl: this.kind === 'practice' ? 'dummy' : 'ai', difficulty: this.kind === 'practice' ? 'normal' : lv }];
    const cfg = { mode: v.mode, arena: v.mode === 'street' ? 'alley' : v.arena, entrants: E, practice: this.kind === 'practice' ? { infinite: true, fullFin: false } : null, skipIntro: this.kind === 'practice', entrances: this.kind !== 'practice' && v.mode !== 'tag' && this.game.settings.entrance !== 0 ? { short: this.game.settings.entrance === .5 } : null };
    this.game.playMatch(cfg, () => this.game.go(() => new QuickScene(this.game, this.kind)));
  }
  draw(w, u) {
    const v = this.v;
    bands(w, 0, 0, VIEW_W, VIEW_H, ['#0b0f22', '#0e1430', '#111a3a', '#141f44', '#17244c']);
    for (let i = 0; i < 16; i++) rect(w, 'rgba(73,214,255,.05)', 0, i * 24 + ((this.t * 12) % 24), VIEW_W, 1);
    // previews
    const me = CHARACTERS[v.me], foe = v.mode === 'royal' || v.mode === 'rumble' ? null : CHARACTERS[v.foe];
    cone(w, 420, 0, 20, 140, 330, '#ff5fa2', .1); cone(w, 560, 0, 20, 140, 330, '#49d6ff', .1);
    rect(w, '#1b2450', 340, 300, 300, 60);
    this.man.draw(w, me.look, me.stance, 430, 300, 1, this.t, { env: { rim: '#ff5fa2' } });
    if (foe) this.man.draw(w, foe.look, foe.stance, 560, 300, -1, this.t + 1, { env: { rim: '#49d6ff' } });
    u.clearRect(0, 0, VIEW_W, VIEW_H);
    drawText(u, this.kind === 'practice' ? '연습 모드' : '빠른 경기', 20, 14, { scale: 2, color: '#ffd65a', bold: true, outline: '#05060f' });
    drawText(u, MODES[v.mode].desc, 20, 46, { size: 11, color: UI.dim });
    if (v.mode === 'rumble') drawText(u, '잡은 뒤 바라보는 방향 + K로 들어 던지기 · 로프 가까이에서 넘기기', 20, 267, { size: 11, color: UI.dim });
    const R = this.rows();
    panel(u, 14, 66, 300, R.length * 19 + 14, { alpha: .92 });
    R.forEach((r, i) => {
      const y = 74 + i * 19, on = i === this.row;
      if (on) rect(u, mixHex(UI.accent, UI.panel, .55), 18, y - 2, 292, 17);
      drawText(u, r.label, 26, y, { color: on ? '#ffffff' : UI.dim });
      if (r.list) drawText(u, '◀ ' + r.show(this.v[r.k]) + ' ▶', 302, y, { align: 'r', color: on ? '#ffd65a' : '#c9d4ff' });
    });
    // stat card for my pick
    this.card(u, me, 330, 16, '#ff5fa2');
    if (foe) this.card(u, foe, 486, 16, '#49d6ff');
    prompt(u, ['↑↓'], '항목', 20, 338, {}); prompt(u, ['←→'], '바꾸기', 90, 338, {}); prompt(u, ['Enter'], '결정', 170, 338, {}); prompt(u, ['Esc'], '뒤로', 250, 338, {});
  }
  card(u, c, x, y, col) {
    panel(u, x, y, 148, 124, { accent: col, alpha: .9 });
    drawText(u, c.name, x + 6, y + 4, { color: '#ffffff', bold: true });
    drawText(u, c.nick + ' · ' + STYLES[c.style].name, x + 6, y + 20, { size: 11, color: col });
    const keys = ['hp', 'stun', 'atk', 'grp', 'spd', 'jump'];
    keys.forEach((k, i) => { const info = STAT_INFO.find(s => s[0] === k); drawText(u, info[1], x + 6, y + 36 + i * 12, { size: 11, color: UI.dim }); gauge(u, x + 74, y + 40 + i * 12, 66, 4, clamp(statBar(c, k), .05, 1), 'fin', { col }); });
    drawText(u, '피니셔: ' + FINISHERS[c.finisher].name, x + 6, y + 108, { size: 11, color: '#ffd65a' });
  }
}
export const titleDamp = damp;
export const titleJN = JN;
export const titleTW = textWidth;
export const titleWin = windowPane;
export const titleFade = fade;
