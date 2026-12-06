// A match on screen: simulation + camera + effects + sound + HUD + pause + results.
import { VIEW_W, VIEW_H, clamp, damp, fmtTime, sgn, josa } from '../core/util.js';
import { SIGNATURES, SPECIALS } from '../data/combos.js';
import { AUX_HIT } from '../data/auxMoves.js';
import { MatchManager, MODES } from '../combat/MatchManager.js';
import { OCEAN_AD, ArenaRenderer } from '../render/ArenaRenderer.js';
import { FighterRenderer } from '../render/FighterRenderer.js';
import { Fx } from '../render/Fx.js';
import { HUD } from '../render/HUD.js';
import { UI } from '../render/palette.js';
import { drawText, textWidth, wrapText } from '../render/pixelfont.js';
import { drawProps, drawChairAt } from '../render/PropRenderer.js';
import { propKind } from '../combat/Props.js';
import { WEAPON_NAMES } from '../combat/WeaponWar.js';
import { caseAt, drawSpecialBack, drawSpecialFront } from '../render/SpecialRenderer.js';
import { drawWaveHud } from '../render/WaveRenderer.js';
import { SPECIAL } from '../combat/SpecialRules.js';
import { Lockstep } from '../net/Lockstep.js';
import { newIntent } from '../combat/CharacterController.js';
import { BodyCanvas } from '../render/raster.js';
import { drawBody } from '../render/body.js';
import { Actor } from '../world/Actor.js';
import { FLOOR } from '../world/locations.js';
import { Dialogue } from '../world/Dialogue.js';
import { Tutorial } from './Tutorial.js';
import { rect } from '../render/painter.js';
import { panel, menuList, fade, prompt } from '../render/ui.js';
import { BALANCE as B } from '../data/balance.js';
import { DIFFICULTY } from '../combat/AIController.js';
import { J, JN, Joints } from '../anim/skeleton.js';
import { drawPortrait } from '../render/head.js';
import { LOOKS } from '../data/looks.js';
import { Save } from '../core/SaveManager.js';

import { MOVES } from '../data/moves.js';
import { SYNERGY } from '../data/synergy.js';
// told once per browser (Save 'tips'); when() runs every frame of a fight
const tipSeen = (id, set) => { const T = Save.get('tips', {}) || {}; if (set) { T[id] = 1; Save.set('tips', T); } return !!T[id]; };
export const TIPS = [
  { id: 'space', when: (m, h) => h.link && h.link.kind === 'hold' && h.link.a === h && h.link.pos === 'front' && h.fin >= SPECIALS[m.combo.holdSpecialId(h)],
    text: (inp, m, h) => { const id = m.combo.holdSpecialId(h); return `잡은 채 ${inp.label('fin')}: 에너지 기술. 로프 근처면 ${MOVES.ropeKick.name} (에너지 ${SPECIALS.ropeKick}), 링 가운데면 ${MOVES.shoulderLift.name} (에너지 ${SPECIALS.shoulderLift}). 지금은 ${MOVES[id].name}.`; } },
  // 2026-12-04: what the basics no longer teach, told the first time it is there
  { id: 'follow', when: (m, h) => !!h.follow, text: () => '연계 게이지! 게이지가 닳기 전에 화면 아래 키를 누르면 다음 기술로 이어진다. 정해진 두 기술을 이으면 시너지 — 훨씬 세다.' },
  { id: 'aux', when: (m, h) => m.aux.options(h).some(o => o.ok), text: (inp, m, h) => { const o = m.aux.options(h).find(x => x.ok); return `${inp.label('aux')}: ${o ? o.name : '상황 기술'}! ${inp.label('aux')}는 그 상황에서만 나가는 기술을 쓰는 키다. 게이지가 조금 든다.`; } },
];
const MOVES_NAME = id => (MOVES[id] ? MOVES[id].name : id);
const SYN_A = id => (SYNERGY[id] ? SYNERGY[id].a : null);
const HOW = { interrupted: '경기 중단', exhibition: '시범 경기', downs: '다운', nocontest: '노 콘테스트 (난입)', ko: 'K.O.', pin: '핀폴', countout: '링아웃 카운트', ringout: '링아웃 탈락', decision: '판정', time: '시간 종료', 'double countout': '양자 링아웃', ladder: '가방 획득', escape: '철창 탈출', iron: '아이언맨 폴 판정', falls: '폴 판정' };
export class MatchScene {
  constructor(game, cfg, onEnd) {
    this.game = game; this.cfg = cfg; this.onEnd = onEnd;
    this.m = new MatchManager(cfg);
    OCEAN_AD.text = this.m.cfg.oceanAd || OCEAN_AD.base;   // the 선항 board among the hall's adverts follows the story
    this.ar = new ArenaRenderer(this.m.arena, this.m.arenaDef);
    this.fr = new FighterRenderer(); this.fr.setEnv({ rim: this.m.arenaDef.rim, light: this.m.arenaDef.light }); if (cfg.refLook) this.fr.setRef(cfg.refLook);
    this.fx = new Fx(); this.hud = new HUD(game.input);
    this.camX = clamp(this.m.arena.mid - VIEW_W / 2, 0, this.m.arena.width - VIEW_W);
    this.paused = false; this.sel = 0; this.debug = false; this.t = 0; this.endT = 0; this.resultShown = false; this.dark = 0; this.darkGoal = 0; this.focusPair = null; this.focusT = 0;
    this.introStep = -1; this.practiceSel = 0; this.cameoActors = new Map(); this.lastDt = 1 / 60;
    this.says = []; this.talkDone = {}; this.blackT = cfg.blackIn || 0;   // lines said in the ring (cfg.talk), the dark before the lights come up
    // career matches: a few words face to face before the bell (the intro waits for it)
    this.pre = cfg.preTalk && cfg.career && !cfg.skipIntro ? cfg.preTalk : null; this.talk = null;
    if (this.pre) this.m.holdPreTalk = true;
    this.wire();
    this.tut = cfg.tutorial ? new Tutorial(this) : null; this.tutDone = false;
    this.lesson = cfg.lesson || null; this.lessonDone = 0;
    if (this.lesson && this.lesson.aux) this.auxLessonSetup();
    const tint = this.m.arenaDef.tint || [1, 1, 1];
    game.screen.resetFx(); game.screen.goal.tint = tint.slice(); game.screen.fx.tint = tint.slice();
    game.audio.music(cfg.music || (cfg.mode === 'rumble' || cfg.mode === 'royal' ? 'rumble' : cfg.boss ? 'boss' : 'match'));
    this.online = cfg.online || null;
    if (this.online) { this.lock = this.online.lock || new Lockstep(this.online.net, this.online.localIdx, this.online.delay || 4, this.online.id || 0); this.online.net.on('close', () => { this.netLost = true; }); this.online.net.on('data', d => { if (d && d.t === 'bye') this.netLost = true; }); }
    { const SP0 = this.m.special; this.ar.setScreen(this.titleText(), (SP0 && SP0.type ? SPECIAL[SP0.type].name : this.modeText()) + (SP0 && SP0.falls ? ' · 3판 2선승' : SP0 && SP0.iron ? ' · 아이언맨' : ''), '#ffd65a'); }
    if (cfg.ruleText) setTimeout(() => this.hud.toast('규칙: ' + cfg.ruleText, '#ffd65a'), 600);
    if (cfg.rivalBoard) this.ar.setScreen(cfg.rivalBoard[0], cfg.rivalBoard[1], '#49d6ff', true, 'star');   // 서도현's chapter: RIVAL on the board in his blue (BLACK ROPE's is purple)
    { const hm = this.m.human, bf = this.m.fighters.find(f => f.char.br && (!hm || f.team !== hm.team)); if (bf) { this.ar.setScreen('BLACK ROPE', `${bf.name} — ${bf.char.nick}`, '#b066d8', true); this.game.screen.flash(.7, .3, 1, .3); } }   // their entrance: the crew's name on the board, purple light
  }
  // a lesson in the gym ring: what to do, at the bottom where it hides nothing (the grab menu is up top); the first
  // 시너지 lesson ticks its steps off one by one
  // 파식대 학원's I lesson: where it starts, what the dummy does, and the move it waits for
  auxLessonSetup() {
    const L = this.lesson, m = this.m, ar = m.arena, h = m.human, v = m.fighters.find(f => f !== h);
    if (!h || !v) return;
    if (v.ai) v.ai.behavior = L.dummy || 'idle';
    if (L.place === 'corner') { h.x = ar.ropeL + 26; h.face = -1; v.x = ar.ropeL + 150; v.face = -1; }
    else { h.x = ar.mid - 70; h.face = 1; v.x = ar.mid + 90; v.face = -1; }
    const done = () => { if (!this.lessonDone) { this.lessonDone = m.time; this.lessonStep = L.steps.length; this.game.audio.sfx('good'); } };
    m.on('auxHit', e => { if (e.a === h && e.id === AUX_HIT[L.aux]) done(); });
    m.on('ropeHung', e => { if (L.aux === 'ropeHang' && e.a === h) done(); });
  }
  drawLesson(u) {
    const L = this.lesson, S = L.steps && (L.tutor || L.aux) ? L.steps : null, h = S ? 58 : 32, y = 318 - h;
    rect(u, 'rgba(5,6,15,.84)', 0, y, VIEW_W, h); rect(u, this.lessonDone ? '#6be38a' : '#ffd65a', 0, y, VIEW_W, 1);
    let top = `${L.by || '백 관장'}: ${L.name} — ${L.how}`;
    while (top.length > 8 && textWidth(top, 11) > VIEW_W - 12) top = top.slice(0, -2) + '…';   // a long condition never runs off the screen
    drawText(u, top, VIEW_W / 2, y + 3, { size: 11, align: 'c', color: this.lessonDone ? '#6be38a' : '#ffd65a' });
    if (S) {   // the step to do now, big; the ones done ticked off beside it
      const st = Math.min(S.length, this.lessonDone ? S.length : this.lessonStep || 0), marks = S.map((_, i) => (i < st ? '✓' : i === st ? '▶' : '·')).join(' ');
      drawText(u, marks, 40, y + 20, { size: 11, color: '#6be38a' });
      drawText(u, st >= S.length ? '모든 단계를 해냈다!' : `단계 ${st + 1}/${S.length}: ${S[st]}`, VIEW_W / 2 + 20, y + 20, { size: 11, align: 'c', color: '#ffffff', bold: true });
    }
    drawText(u, this.lessonDone ? '그거다! 몸이 기억했다.' : L.aux ? '상황을 만들고, 기술 이름이 아래에 뜨면 누른다 · Esc: 그만두기' : '더미에게 한 번 제대로 이어 보자 · Esc: 그만두기', VIEW_W / 2, y + h - 14, { size: 11, align: 'c', color: '#c9d4ff' });
  }
  // a line said in the ring, over somebody's head (who: a character id, or 'me')
  sayLine(who, text, life = 2.6) {
    const f = who === 'me' ? this.human : this.m.fighters.find(o => o.charId === who && !o.downedAtStart);
    if (!f || !text) return;
    this.says = this.says.filter(s => s.f !== f); this.says.push({ f, text, t: 0, life });
  }
  // cfg.talk: [{ on, who, text }] — on: start | tide | late | firstScore | trail | lastMinute | quake | exStop, said once each
  talkOn(on, test) { for (const L of this.cfg.talk || []) { if (L.on !== on || this.talkDone[L.on + L.text]) continue; if (test && !test(L)) continue; this.talkDone[L.on + L.text] = 1; if (L.who) this.sayLine(L.who, L.text, L.life || 2.8); else this.hud.toast(`${L.name || ''}: ${L.text}`, '#ffd65a'); if (L.sfx) this.game.audio.sfx(L.sfx); } }
  titleText() { const m = this.m, F = m.fighters; if (m.cashIn || m.playerCashInApproved) return '머니 인 더 뱅크'; if (F.length === 2) return F[0].name + ' VS ' + F[1].name; return (MODES[m.mode] || {}).name || ''; }
  /* the board's second line: a cash-in stays a three-way title match after the bell */
  modeText() { const m = this.m; return m.cashIn || m.playerCashInApproved ? '3인 챔피언십 매치' : (MODES[m.mode] || {}).name || ''; }
  get human() { return this.m.human; }
  // ---- events to effects ----
  wire() {
    const m = this.m, A = this.game.audio, fx = this.fx, S = this.game.screen, hud = this.hud, ar = this.ar;
    const isH = f => f && f.ctrl === 'human';
    const cheer = k => { ar.boost(k * .3); if (k > .5) A.cheer(Math.min(1.4, k)); };
    m.on('swing', e => { if (e.def.lv >= 2) A.sfx('swing'); });
    m.on('hit', e => {
      const d = e.d, p = d.lv >= 4 ? 1.6 : d.lv >= 3 ? 1.2 : d.lv >= 2 ? .8 : .5;
      fx.spark(e.x, e.y, p, e.counterHit ? '#ff8fc4' : '#fff3b0', e.dir);
      A.sfx(d.sfx || 'punch1');
      if (d.lv >= 3) { S.shake(.18 + p * .1); A.sfx('hurt', { voice: e.v.char.voice }); }
      if (d.lv >= 4) fx.sweat(e.x, e.y, 5);
      if (e.counterHit) fx.word('카운터!', e.x, e.y - 18, '#ff8fc4', 2);
      else if (d.lv >= 3) fx.word(d.lv >= 4 ? '콰직!' : e.combo > 2 ? '퍽퍽!' : '퍽!', e.x + e.dir * 6, e.y - 14, '#ffffff', 2);
      else if (d.lv === 1 && Math.random() < .25) fx.word(['팍', '탁', '퍽'][(Math.random() * 3) | 0], e.x, e.y - 10, '#ffe9a8', 1);
      if (e.armored) fx.word('버텼다!', e.v.x, e.v.y - 100, '#ffd65a', 1);
      if (d.lv >= 3) cheer(.4);
    });
    m.on('block', e => { fx.spark(e.x, e.y, .5, '#9fd6ff', sgn(e.v.x - e.a.x)); A.sfx('block'); });
    m.on('tideBite', e => { fx.word('물결을 거스른다!', e.x, e.y + 36, '#9fd6ff', 1.3); fx.spark(e.x, e.y, 1.3, '#9fd6ff'); A.sfx('counter'); cheer(.6); });   // 역조's moves through 대양의 가호
    m.on('crit', e => { fx.word('크리티컬!', e.x, e.y - 24, '#ffd65a', 2); fx.spark(e.x, e.y, 1.6, '#ffd65a'); S.flash(1, .85, .3, .3); S.shake(.22); A.sfx('counter'); cheer(.7); });
    m.on('slamBonus', e => { fx.word('링 충격!', e.v.x, e.v.y - 60, '#ff9a3a', 1); });
    m.on('stale', e => { if (e.f.ctrl === 'human') fx.word(`반복 −${Math.round((1 - e.k) * 100)}%`, e.f.x, e.f.y - 104, '#9aa7d8', 1); });   // the same move again lands weaker
    m.on('synergy', e => { const H = this.human, own = H && e.a === H; fx.word(e.kind === 'chain' ? '연계!' : '시너지!', e.v.x, e.v.y - 110, e.kind === 'chain' ? '#49d6ff' : '#ffd65a', 2); if (own && !SIGNATURES.some(g => g.name === e.name)) hud.push(e.name, { col: '#ffd65a', y: 120, life: 1.6, sub: e.kind === 'chain' ? '연계' : e.kind === 'special' ? '특수 시너지' : '시너지' }); if (this.lesson && own && e.id === this.lesson.id && !this.lessonDone) { this.lessonDone = this.m.time; A.sfx('good'); } });
    m.on('moveStart', e => { if (this.lesson && this.lesson.tutor && e.a === this.human && SYN_A(this.lesson.id) === e.mv.id) this.lessonStep = Math.max(this.lessonStep || 0, 2); });
    m.on('moveStart', e => { const L = this.lesson; if (L && L.move && !this.lessonDone && e.a === this.human && (e.mv.id === L.move || (e.L && e.L.parts && e.L.parts.includes(L.move)))) { this.lessonDone = this.m.time; A.sfx('good'); } });
    m.on('beltRef', e => { if (e.f) fx.word('벨트를 심판에게', e.f.x, e.f.y - 112, '#ffd65a', 1); });
    m.on('beltTo', e => { if (e.f && e.title) { fx.word(e.changed ? '새 챔피언!' : '벨트를 지켰다!', e.f.x, e.f.y - 124, '#ffd65a', 2); cheer(1.2); } });
    m.on('parry', e => { fx.spark(e.x, e.y, 1.4, '#ffffff'); fx.ring(e.x, e.v.y, 50, '#9fd6ff'); fx.word('패리!', e.x, e.y - 20, '#9fd6ff', 2); A.sfx('parry'); S.flash(.6, .9, 1, .35); cheer(.6); });
    m.on('guardBreak', e => { fx.word(e.shove ? '가드 깨기!' : '가드 크래시!', e.v.x, e.v.y - 96, '#ffb347', 2); A.sfx('punch3'); S.shake(.25); });
    m.on('dodge', e => { if (isH(e.f) || isH(e.a)) fx.word('회피', e.f.x, e.f.y - 96, '#9fd6ff', 1); });
    m.on('counter', e => { fx.word('반격!', e.f.x, e.f.y - 100, '#ff5fa2', 3); A.sfx('counter'); m.slowmo(.4, .3); S.flash(1, .6, .8, .25); cheer(.8); });
    m.on('reverseTide', e => { this.talkOn('tide', L => !L.vs || (e.a && e.a.charId === L.vs) || (e.a && e.a.charId === L.who));
      hud.push('역류', { col: '#9fd6ff', sub: 'REVERSE TIDE', scale: 3, y: 96, life: 1.8 }); A.sfx('wave'); A.sfx('reversal'); S.flash(.6, .85, 1, .45);
      for (let i = 0; i < 18; i++) fx.spark(e.a.x - e.f.face * (i * 6 - 40), e.a.y - 20 - (i % 4) * 10, .7, i % 2 ? '#9fd6ff' : '#e6f2ff', Math.PI + (e.f.face > 0 ? 0 : Math.PI) - .3);
      if (e.ocean) fx.word('대양의 가호 해제!', e.a.x, e.a.y - 126, '#9fd6ff', 2);
    });
    m.on('ready', () => { if (!this.oceanTold && this.m.fighters.some(f => f.char && f.char.ow && f.ctrl !== 'human')) { this.oceanTold = 1; this.hud.toast('선항 레슬링 — 대양의 가호: 받는 피해 -15% · 기절 피해 -20%', '#9fd6ff'); } });
    m.on('reversal', e => { fx.word(e.fin ? '피니셔 역전!!' : '역전!', e.f.x, e.f.y - 104, '#ff5fa2', 3); A.sfx('reversal'); m.slowmo(.35, .45); S.flash(1, .5, .8, .4); cheer(1.2); });
    m.on('revFail', e => { if (isH(e.v)) fx.word('너무 일찍!', e.v.x, e.v.y - 100, '#9aa6d6', 1); });
    m.on('chairShrug', e => { fx.word('버텼다!', e.v.x, e.v.y - 100, '#ffd65a', 2); });
    m.on('down', e => { if (!e.quiet) { A.sfx('down'); cheer(.6); if (e.n >= 2 && isH(e.a) && !e.chair) hud.toast(`${e.f.name} 다운 ${e.n}회 — 다음 다운이 더 길다`, '#ffb347'); } });
    m.on('grab', e => { A.sfx('grip'); if (this.lesson && this.lesson.tutor && e.a === this.human && !(this.lessonStep > 0)) this.lessonStep = 1; });
    m.on('escape', e => { fx.word('탈출!', e.v.x, e.v.y - 100, '#6be38a', 2); A.sfx('whoosh'); });
    m.on('switch', () => A.sfx('grip'));
    m.on('grabStrike', e => { fx.spark(e.v.x, e.v.y - 50, .6); A.sfx('kick1'); });
    m.on('deny', e => { A.sfx('deny'); if (isH(e.f)) hud.toast(`${e.mv ? e.mv.name : '기술'}: ${e.why}`, '#ff8a8a'); });
    m.on('moveStart', e => {
      A.sfx(e.fin ? 'cry' : 'grunt', { voice: e.a.char.voice });
      if (e.fin) { this.finisherCam(e.a, e.v, e.fin); }
    });
    m.on('moveEvent', e => this.moveEvent(e));
    m.on('thud', e => { if (e.v > 220) { fx.dust(e.x, e.y, Math.min(1.4, e.v / 400)); A.sfx('thud', { p: Math.min(1, e.v / 500) }); } });
    m.on('wall', e => { S.shake(.35); A.sfx('punch3'); fx.word('쾅!', e.x, e.y - 30, '#ffffff', 2); fx.spark(e.x, e.y, 1); });
    m.on('rope', e => { A.sfx('rope'); });
    m.on('ropeHit', () => A.sfx('rope', { p: .7 }));
    m.on('ropeBody', () => A.sfx('rope', { p: .5 }));
    m.on('land', e => { const v = e.f.landV || 0; if (v > 200) { A.sfx('land', { p: Math.min(1, v / 500) }); fx.dust(e.f.x, e.f.y, .35); } });
    m.on('jump', () => A.sfx('jump'));
    m.on('dive', e => { A.sfx('whoosh', { pitch: 1.6 }); cheer(e.out ? 1.1 : .6); if (e.out) fx.word('장외 다이빙!', e.f.x, e.f.y - 70, '#ffd65a', 2); });
    m.on('perchDeny', e => { A.sfx('deny'); if (isH(e.f)) hud.toast('여기서 밖으로 뛰면 탈락이다! 안쪽을 보고 다이빙', '#ff8a8a'); });
    m.on('perchTurn', e => { A.sfx('step'); });
    m.on('dashStart', e => { A.sfx('whoosh', { pitch: 1.3 }); fx.dust(e.f.x - e.f.face * 10, e.f.y, .5); if (isH(e.f)) fx.word('돌진!', e.f.x, e.f.y - 96, '#ffd65a', 1); });
    // special matches
    const SP = m.special;
    m.on('fall', e => { { const h = this.human, sc = e.score || {}; if (h && e.winner && e.winner.team === h.team) this.talkOn('firstScore'); for (const L of this.cfg.talk || []) if (L.on === 'trail' && !this.talkDone['trail' + L.text]) { const f = m.fighters.find(o => o.charId === L.who); if (f && (sc[f.team] || 0) < Math.max(0, ...m.fighters.filter(o => o.team !== f.team).map(o => sc[o.team] || 0))) { this.talkDone['trail' + L.text] = 1; this.sayLine(L.who, L.text, 3); } } } A.sfx('bell3'); const sc = e.score, t0 = sc[0] || 0, t1 = sc[1] || 0; hud.push(`${e.name} 폴: ${e.winner.name}`, { col: '#ffd65a', scale: 2, y: 96, life: 2.2, sub: `${t0} : ${t1}` }); cheer(1.2); this.ar.setScreen(`${t0} : ${t1}`, `${e.name} 폴`, '#ffd65a', true); });
    m.on('fallReset', () => { S.flash(0, 0, 0, .5); });
    m.on('doubleOut', () => { A.sfx('bell3'); hud.push('양쪽 모두 장외 10카운트', { col: '#ffb347', scale: 2, y: 96, life: 2.2, sub: '점수 없이 링 가운데서 다시' }); });
    m.on('count', e => { if (e.out && isH(e.f) && e.n === 3 && m.special && m.special.multi && m.rules.ringOut === 'count' && !this.outTip) { this.outTip = 1; hud.toast('링 밖 10카운트면 상대가 1점을 딴다 — 링 안으로! (카운트는 링 안에서 천천히 줄어든다)', '#ff8a2b'); } });
    m.on('suddenDeath', () => { A.sfx('bell3'); hud.push('서든 데스!', { col: '#ff5b5b', scale: 3, y: 100, life: 1.8, sub: '다음 폴을 따는 쪽이 이긴다' }); this.ar.setScreen('서든 데스', '', '#ff5b5b', true); });
    m.on('bossRise', e => { A.sfx('charge'); S.flash(.6, .75, 1, .2); hud.push(`${e.f.name} — 파도가 거세진다!`, { col: '#49d6ff', sub: `${e.n}분 경과 · 체력 회복 · 공격력 상승`, y: 100, life: 1.8, scale: 2 }); cheer(.8); });   // the iron man's boss, once a minute
    m.on('bossPhase', e => { if (e.staged) { A.sfx('charge', { pitch: .7 }); S.shake(.3); fx.ring(e.f.x, e.f.y - 40, 70, '#c9d4e6', .5); return; }   // shown on the body once he stands (bossStage)
      A.sfx('charge'); S.flash(1, .3, .3, .25); S.shake(.5); const nm = e.names && e.names[e.phase - 1]; hud.push(`${e.f.name} ${e.phase}페이즈!`, { col: '#ff5b5b', scale: 2, y: 96, life: 1.8, sub: nm || (e.phase >= 3 ? '마지막 힘을 끌어낸다' : '더 강해졌다') }); fx.ring(e.f.x, e.f.y - 40, 90, '#ff5b5b', .6); this.ar.setScreen(`${e.phase} PHASE`, e.f.name, '#ff5b5b', true); cheer(1.2); });
    m.on('ladderClimb', e => { A.sfx('step'); if (isH(e.f) && !this.ladderTip) { this.ladderTip = 1; hud.toast('W 오르기 · J 주먹/발차기 · K 위 상대 다리 잡기 · 꼭대기: K 타이밍, A/D 내려갈 쪽', '#ffd65a'); } });
    m.on('ladderRaise', e => { A.sfx('clang', { p: .6 }); fx.word('사다리를 펼친다', e.f.x, e.f.y - 96, '#c9d4ff', 1); });
    m.on('ladderUp', () => { A.sfx('clang', { p: .7 }); cheer(.5); });
    m.on('ladderDrop', () => { A.sfx('clang', { p: .5 }); });
    m.on('legPullNoEnergy', e => { if (e.f.ctrl === 'human') { A.sfx('deny'); fx.word(`다리 잡기: 에너지 ${e.need} 필요`, e.f.x, e.f.y - 96, '#ff8a8a', 1); } });
    m.on('legPullReach', e => { A.sfx('whoosh', { p: .6 }); });
    m.on('legPullGrip', e => { A.sfx('grip'); fx.word('덥석!', e.v.x, e.v.y - 40, '#ffd65a', 1.4); });
    m.on('legPullKick', e => { A.sfx('punch3'); S.shake(.35); fx.spark(e.a.x, e.a.y - 70, 1.3, '#ffffff'); fx.word('걷어찼다!', e.v.x, e.v.y - 100, '#9fd6ff', 2); cheer(1); });
    m.on('legPullRevFail', e => { if (e.v.ctrl === 'human') fx.word('늦었다!', e.v.x, e.v.y - 96, '#ff8a8a', 1); });
    m.on('ladderFoldNoEnergy', e => { if (e.f.ctrl === 'human') { A.sfx('deny'); fx.word(`에너지 ${e.need} 필요`, e.f.x, e.f.y - 96, '#ff8a8a', 1); } });
    m.on('climbNoTarget', e => { if (e.f.ctrl === 'human') fx.word('닿는 상대가 없다', e.f.x, e.f.y - 110, '#c9d4ff', 1); });
    m.on('climbSlip', e => { fx.word('주르륵!', e.v.x, e.v.y - 90, '#ffd65a', 1); });
    m.on('ladderFold', e => { A.sfx('clang'); S.shake(.45); fx.word('사다리를 접었다!', e.by.x, e.by.y - 96, '#ffffff', 2); cheer(1.1); });
    m.on('ladderCross', e => { A.sfx('step'); fx.word('넘어간다', e.f.x, e.f.y - 100, '#c9d4ff', 1); });
    m.on('caseHit', e => { A.sfx('tick'); fx.word(`${e.hits}/${e.need}`, e.f.x, e.f.y - 120, e.hits >= e.need - 2 ? '#ff8a2b' : '#ffd65a', 2); if (e.hits >= e.need - 3) cheer(.6); });
    m.on('caseMiss', () => { A.sfx('miss'); });
    m.on('caseHang', e => { A.sfx('grip'); fx.word(`${(m.special && m.special.prize && m.special.prize.name) || '가방'}에 매달렸다!`, e.f.x, e.f.y - 110, '#ffd65a', 2); cheer(1.3); });
    m.on('climbHit', e => { A.sfx(e.kind === 'kick' ? 'kick2' : 'punch2'); fx.spark(e.v.x, e.v.y - 60, 1, '#fff3b0'); });
    m.on('legPull', e => { A.sfx('grip'); fx.word('다리를 잡아챘다!', e.a.x, e.a.y - 100, '#6be38a', 2); });
    m.on('climbKick', () => { A.sfx('kick2'); });
    m.on('climbDive', e => { A.sfx('whoosh', { pitch: 1.4 }); cheer(1.3); fx.word(e.h > 80 ? '초고공 다이빙!' : '다이빙!', e.f.x, e.f.y - 70, '#ffd65a', 2); });
    m.on('climbFall', e => { A.sfx('punch3'); cheer(1.1); fx.word(e.h > .6 ? '높은 곳에서 추락!' : '떨어졌다!', e.v.x, e.v.y - 60, '#ffffff', 2); });
    m.on('pullDown', e => { A.sfx('grip'); fx.word('끌어내렸다!', e.a.x, e.a.y - 90, '#6be38a', 2); });
    m.on('cageTop', e => { A.sfx('clang', { p: .7 }); fx.word('꼭대기!', e.f.x, e.f.y - 100, '#ff8a2b', 2); cheer(1.4); });
    m.on('cageClimb', e => { A.sfx('clang', { p: .5 }); if (isH(e.f)) hud.toast('철창을 오른다! W 계속 · J 주먹/발차기 · K 위 상대 다리 잡기 · A/D 안쪽 보고 J 다이빙', '#ffd65a'); cheer(.8); });
    m.on('cageOut', e => { if (isH(e.f)) hud.toast('철창을 넘었다! 바깥 철창을 타고 바닥까지 내려가면 탈출 (S로 빨리)', '#ffd65a'); A.sfx('clang', { p: .6 }); fx.word('넘었다!', e.f.x, e.f.y - 100, '#ff8a2b', 2); cheer(1.2); });
    m.on('cagePullBack', e => { A.sfx('grip'); fx.word('다시 안으로!', e.v.x, e.v.y - 90, '#ff5fa2', 2); cheer(1.3); });
    m.on('cageEscape', e => { A.sfx('crowdBoom'); fx.word('탈출!', e.f.x, e.f.y - 100, '#ffd65a', 3); });
    m.on('unyieldAwake', e => { A.sfx('horn'); A.sfx('charge'); S.flash(1, .55, .2, .4); S.shake(.6); { const left = Math.max(0, Math.ceil((m.rules.time || 0) - m.clock)); hud.push(`${e.f.name} — 불굴 각성!`, { col: '#ff8a2b', sub: `남은 ${Math.floor(left / 60)}분 ${left % 60}초 · 에너지 10으로 땅을 내려쳐 불기둥을 일으킨다 · 점프나 구르기로 피하라`, y: 96, life: 2.6, scale: 2 }); } this.focusPair = { a: e.f, v: e.f }; this.focusT = 1.4; cheer(1.2); });
    m.on('unyieldWind', e => { A.sfx('charge', { p: .7 }); fx.word('불굴!', e.f.x, e.f.y - 110, '#ff8a2b', 2); });
    m.on('unyieldSlam', e => { A.sfx('slam'); A.sfx('pyro', { p: .7 }); S.shake(.5); fx.dust(e.x, e.y, 1.6, '#ffb347'); });
    m.on('unyieldPillar', e => { A.sfx('pyro', { p: .45 }); for (let i = 0; i < 4; i++) fx.flame(e.x + (Math.random() - .5) * 16, e.y - Math.random() * 30, 1.3, 0, -140); });   // the flames off 염경일격's columns
    m.on('geyserWarn', e => { A.sfx('charge', { p: .55 }); fx.word('쿠구구…', e.x + Math.sign(m.arena.mid - e.x) * 64, e.y - 40, '#ff8a2b', 1.6); if (e.v === this.human && !this.geyHint) { this.geyHint = 1; hud.push('고동 — 분출!', { col: '#ff8a2b', sub: '링 밖에 쓰러져 있거나 오래 머물면 불기둥이 링 안으로 튕겨 올린다' }); } });
    m.on('geyserBurst', e => { A.sfx('slam'); A.sfx('pyro'); S.shake(.7); S.flash(1, .5, .15, .25); fx.dust(e.x, e.y, 2, '#ffb347'); for (let i = 0; i < 16; i++) fx.flame(e.x + (Math.random() - .5) * 52, e.y - Math.random() * 80, 2.1, 0, -300, 1.3); });
    m.on('geyserThrow', e => { fx.word('분출!', e.x + Math.sign(m.arena.mid - e.x) * 60, e.y - 30, '#ff8a2b', 2.2); cheer(1); });   // the word off to the ring side: the count over their head stays clear
    m.on('unyieldBurn', e => { A.sfx('punch3'); fx.spark(e.x, e.y, 1.5, '#ff5b1a'); fx.word('화염!', e.x, e.y - 30, '#ff8a2b', 1.6); });
    // the weapon war
    m.on('storeSel', e => { if (isH(e.f)) A.sfx('ui'); });
    m.on('weaponReach', e => { A.sfx('grip', { p: .6 }); });
    m.on('weaponTake', e => { A.sfx('lift'); fx.word(`${WEAPON_NAMES[e.kind]}!`, e.f.x, e.f.y - 110, '#ffd65a', 1.6); if (isH(e.f)) hud.toast(`${WEAPON_NAMES[e.kind]}을(를) 꺼냈다 · 남은 ${e.left}개${e.kind === 'table' ? ` · [${K('grab')}] 펼치기` : e.kind === 'ladder' ? ` · 링 안에서 [${K('grab')}] 세우기` : ''}`, '#ffd65a'); cheer(.3); });
    m.on('weaponDeny', e => { if (isH(e.f)) { A.sfx('deny'); hud.toast(e.why, '#ff8a8a'); } });
    m.on('weaponSetStart', e => { A.sfx('lift', { p: .6 }); });
    m.on('tableSet', e => { A.sfx('thud'); fx.dust(e.T.x, e.T.y, .7); fx.word('테이블 설치!', e.T.x, e.T.y - 50, '#c9925a', 1.6); cheer(.6); });
    m.on('tableBreak', e => { A.sfx('crowdBoom'); A.sfx('slam'); S.shake(.8); S.flash(1, .8, .5, .25); fx.dust(e.x, e.y, 2.2, '#c9925a'); fx.spark(e.x, e.y - 14, 2, '#c9925a'); fx.word('테이블 박살!', e.x, e.y - 70, '#ffb347', 3); cheer(2); });
    m.on('rollIn', e => { A.sfx('thud', { p: .7 }); fx.word('링 안으로!', e.v.x, e.v.y - 70, '#9fd6ff', 1.6); });
    m.on('trashShove', e => { S.shake(.3); fx.spark(e.v.x, e.v.y - 50, 1, '#c9d0dc'); });
    m.on('barbHit', e => { A.sfx('clang', { p: .8 }); A.sfx('slash', { p: .6 }); S.shake(.32); fx.spark(e.x, e.y, 1.4, '#ff5b5b'); fx.spark(e.x, e.y, .8, '#e6e9f2'); fx.word('가시!', e.x, e.y - 18, '#ff8a8a', 1.6); cheer(.6); });   // 흑린's barbed cage
    m.on('barbScratch', e => { if (Math.random() < .5) fx.spark(e.f.x, e.f.y - 60, .5, '#ff5b5b'); });
    m.on('cageHit', e => { A.sfx('clang'); S.shake(.3); fx.spark(e.f.x, e.f.y - 50, 1.2, '#c9d4ff'); });
    // the wave match
    m.on('waveWarn', e => { A.sfx('warn'); A.sfx('horn', { p: .6 }); S.flash(1, .3, .3, .2); hud.push('파도 경보!', { col: '#ff5b5b', scale: 2, y: 96, life: 2.4, sub: `${e.side === 'L' ? '왼쪽' : '오른쪽'} 로프가 위험하다 — 그쪽에서 떨어져라` }); });
    m.on('waveAlarm', () => A.sfx('warn', { p: .55 }));
    m.on('waveBreak', e => { A.sfx('wave', { p: 1.5 }); A.sfx('splash'); A.sfx('crowdBoom'); S.shake(1.1); S.flash(.7, .85, 1, .4); for (let i = 0; i < 6; i++) fx.splash(e.x + (e.side === 'L' ? -1 : 1) * (i * 14 - 20), e.y - 10 - i * 6); fx.word('로프가 끊어졌다!', e.x - (e.side === 'L' ? -1 : 1) * 60, e.y - 120, '#9fd6ff', 3); cheer(1.5); if (this.human) setTimeout(() => hud.toast('끊어진 쪽은 낭떠러지: 달리거나 밀리면 물로 떨어진다 · 물속 체력 -4%/초 · 링 앞 상자 위는 젖지 않는다', '#9fd6ff'), 900); });
    m.on('waveHit', e => { fx.word('쏴아!', e.x, e.y - 20, '#bfe6ff', 2); fx.splash(e.x, e.y + 30); });
    m.on('waterIn', e => { fx.splash(e.x, e.y); A.sfx('splash', { p: .7 }); if (isH(e.f) && !this.waterTip) { this.waterTip = 1; hud.toast('물에 빠졌다! 체력 -4%/초 · 링 가장자리에서 W: 링으로 · 링 앞에서 W: 나무 상자 위로 (젖지 않는다)', '#9fd6ff'); } });
    m.on('waveSwing', e => { fx.word('휘돌리기!', e.f.x, e.f.y - 110, '#e6f2ff', 1.8); A.sfx('whoosh'); });
    m.on('overEdge', e => { fx.word('풍덩!', e.f.x, e.f.y - 90, '#9fd6ff', 2.4); A.sfx('crowdBoom'); cheer(1.2); });
    m.on('tiltWarn', e => { A.sfx('horn'); hud.push('큰 파도!', { col: '#9fd6ff', scale: 2, y: 96, life: 2, sub: `갑판이 ${e.dir < 0 ? '왼쪽' : '오른쪽'}으로 기운다 — 그쪽으로는 빨라지고 멈추기 어렵다` }); });
    m.on('tiltHit', () => { A.sfx('wave'); S.shake(.7); });
    // the collapsing deck
    m.on('deckCrack', e => { A.sfx('crack'); S.shake(.45); fx.dust(e.x, e.y, 1.2, '#8a96b8'); fx.word('쩌적!', e.x, e.y - 34, '#e6e9f2', 2.2); if (!this.crackTip) { this.crackTip = 1; hud.toast('판에 금이 갔다! 같은 판 위로 한 번 더 메치면 무너진다', '#c9d4ff'); } });
    m.on('deckCollapse', e => { A.sfx('crack', { p: 1.6 }); A.sfx('slam'); A.sfx('crowdBoom'); S.shake(1.2); S.flash(.8, .8, 1, .3); fx.dust(e.x, e.y, 2.6, '#8a96b8'); fx.spark(e.x, e.y, 1.6, '#c9d4ff'); fx.word('바닥이 무너졌다!', e.x, e.y - 110, '#c9d4ff', 3); cheer(2); });
    m.on('holeFall', e => { fx.word('추락!', e.x, e.y - 60, '#ffb347', 1.8); });
    m.on('deckLand', e => { A.sfx('thud', { p: .9 }); S.shake(.35); fx.dust(e.x, e.y, 1.4); if (isH(e.f) && !this.deckTip) { this.deckTip = 1; hud.toast('아래층 갑판 — 링 양쪽 끝 사다리 앞에서 W: 올라간다 (S: 내려가기 · 위쪽에서 J: 머리 위 상대 다리 치기)', '#c9d4ff'); } });
    m.on('deckClimb', e => { A.sfx('step'); if (!isH(e.f) && !this.haulTip && m.fighters.some(o => isH(o) && o.side === 'in')) { this.haulTip = 1; hud.toast(`상대가 사다리를 오른다 — 사다리 끝에서 ${this.game.input.label('grab')}: 끌어올려 링 위에 메친다 (${this.game.input.label('atk')}: 떨어뜨리기)`, '#c9d4ff'); } });
    m.on('deckHaul', e => fx.word('끌어올리기!', e.x, e.y - 96, '#ffd65a', 2));
    m.on('airCatch', e => { A.sfx('counter'); S.flash(1, .9, .7, .2); fx.word('낚아챘다!', e.a.x, e.a.y - 110, '#ff8a2b', 2.4); cheer(1.2); if (isH(e.v) && e.heavy && !this.heavyTip) { this.heavyTip = 1; hud.toast('몸무게가 1.5배 넘는 상대는 크로스바디를 받아서 메친다', '#ff8a2b'); } else if (isH(e.v) && !e.heavy && !e.read && !this.catchTip) { this.catchTip = 1; hud.toast('강한 보스는 점프 공격을 낚아챈다 — 같은 공격을 되풀이할수록 더 자주 잡힌다', '#ff8a2b'); } });
    m.on('diveToRopes', e => fx.word('로프까지!', e.v.x - e.a.face * 40, e.v.y - 150, '#9fd6ff', 1.8));   // (above the blow's own word)
    // 버릇 연구: the rival answered the move he studied (and said so before the bell: cfg.habitText)
    m.on('habitRead', e => { fx.word('읽혔다!', e.f.x - e.f.face * 92, e.f.y - 118, '#49d6ff', 2.2); S.flash(.35, .85, 1, .22); cheer(.8); if (isH(e.a) && !this.readTip) { this.readTip = 1; hud.toast(`${josa(e.f.name, '이/가')} 네 ${josa(e.name || '버릇', '을/를')} 읽었다 — 같은 기술만 되풀이하면 또 읽힌다`, '#49d6ff'); } });
    // 보조 기술 open a down (2026-12-04): pick them up for another move; left alone they get up dazed
    m.on('auxOpen', e => { fx.word('연계 기회!', e.v.x, e.v.y - 120, '#9be36b', 1.8); if (isH(e.a) && !this.openTip) { this.openTip = 1; hud.toast(`보조 기술로 쓰러뜨렸다 — ${this.game.input.label('grab')}로 일으켜 기술을 하나 더 걸 수 있다. 그냥 두면 비틀거리며 일어난다`, '#9be36b'); } });
    m.on('dazeRise', e => fx.word('비틀!', e.f.x, e.f.y - 110, '#ffd65a', 1.6));
    // the gauge holds: moves take a share of it for less damage; the first time a gauge breaks, say what that means
    m.on('down', e => { if (!e.quiet && !e.fin && !e.chair && !this.phaseTip && m.fighters.some(o => isH(o) && o.isFoe(e.f))) { this.phaseTip = 1; hud.toast('기절 게이지를 깼다 — 이제부터 기술 피해가 커진다 (게이지가 남아 있으면 피해가 줄고 게이지가 크게 깎인다)', '#ffd65a'); } });
    m.on('bell', e => { if (e.start && m.cfg.habitText && !this.habitSaid) { this.habitSaid = 1; hud.toast(m.cfg.habitText, '#49d6ff'); } });
    m.on('divePin', e => fx.word('그대로 핀!', e.a.x, e.a.y - 90, '#ffd65a', 2));
    m.on('moveEnd', e => { if (e.move.id === 'deckHaul' && isH(e.a) && !this.haulDone) { this.haulDone = 1; hud.toast(`링 위로 끌어올렸다! 쓰러진 상대 옆에서 ${this.game.input.label('down')}: 핀폴`, '#ffd65a'); } });   // (when they are down: the tip before it is still up during the throw)
    m.on('deckClimbHit', e => { A.sfx('punch2'); fx.spark(e.x, e.y, 1, '#fff3b0'); fx.word('발목!', e.x, e.y - 20, '#ffd65a', 1.4); });
    m.on('cellHit', e => { A.sfx('clang'); S.shake(.4); fx.spark(e.f.x, e.f.y - 50, 1.4, '#ff8a8a'); fx.word('철창에 쾅!', e.f.x, e.f.y - 80, '#ffffff', 2); });
    m.on('upgrade', e => { A.sfx('charge'); fx.word(e.o.name, e.a.x, e.a.y - 118, e.o.cost ? '#ff8a2b' : '#ffd65a', 3); cheer(e.o.cost ? 1.2 : .7); if (e.o.cost) this.ar.setScreen(e.o.name.replace('!', ''), e.a.name, '#ff8a2b', true); });
    m.on('followUp', e => { A.sfx('grip'); fx.word('연계! ' + (e.name || ''), e.a.x, e.a.y - 112, '#ffd65a', 2); cheer(.5); });
    m.on('signature', e => { A.sfx('crowdBoom'); hud.push(e.name, { col: '#ffd65a', scale: 2, y: 96, life: 1.3, sub: '시그니처 콤보!' }); cheer(1.4); this.ar.setScreen(e.name, e.a.name, '#ffd65a', true); });
    m.on('comboStep', e => { if (e.n >= 3) fx.word(`${e.n}연계!`, e.a.x, e.a.y - 128, '#ff8fc4', 2); });
    m.on('special', e => { A.sfx('charge'); fx.word(MOVES_NAME(e.id) + '!', e.a.x, e.a.y - 112, e.cost >= 50 ? '#ff8a2b' : '#49d6ff', e.cost >= 50 ? 3 : 2); cheer(e.cost >= 50 ? 1.3 : .7); if (e.cost >= 50) this.ar.setScreen(MOVES_NAME(e.id), e.a.name, '#ff8a2b', true); });
    m.on('sCounter', e => { A.sfx('counter'); S.flash(1, 1, 1, .2); hud.push(e.name + '!', { col: '#ff5fa2', scale: 2, y: 100, life: 1.0, sub: `에너지 ${e.cost}` }); cheer(1.3); });
    m.on('rollAway', e => { A.sfx('whoosh'); fx.word('피했다!', e.v.x, e.v.y - 50, '#6be38a', 2); fx.dust(e.a.x, e.a.y, .8); cheer(.8); });
    m.on('subEscape', e => { A.sfx('good'); fx.word('빠져나왔다!', e.v.x, e.v.y - 50, '#6be38a', 2); cheer(.6); });
    m.on('seated', e => { A.sfx('rope'); if (isH(e.a)) hud.toast(`코너 위에 앉혔다! K 턴버클 백드롭 · Space 슈퍼 저먼(에너지 ${SPECIALS.superGerman}) · J 밀어 떨어뜨리기`, '#ffd65a'); });
    m.on('ropeHung', e => { A.sfx('rope'); fx.word('로프에 걸렸다!', e.v.x, e.v.y - 112, '#ff8a2b', 2); cheer(.8); if (isH(e.a)) hud.toast(`로프에 걸었다! 달려들며 ${this.game.input.label('atk')} 로프 드롭킥 · ${this.game.input.label('aux')} 반동 회전 킥(에너지 ${B.reboundKickCost})`, '#ffd65a'); else if (isH(e.v)) hud.toast(`로프에 걸렸다! 3초 동안 못 움직인다. 상대 기술이 닿기 직전 ${this.game.input.label('dodge')}: 반격`, '#ff8a2b'); });
    m.on('reboundStart', e => { A.sfx('charge'); fx.word('반동!', e.a.x, e.a.y - 110, '#49d6ff', 2); cheer(1); });
    m.on('auxStart', e => { A.sfx('whoosh'); });
    m.on('auxHit', e => { A.sfx('charge'); fx.word(e.name + '!', e.a.x, e.a.y - 112, '#ffd65a', 3); cheer(1.1); this.ar.setScreen(e.name, e.a.name, '#ffd65a', true); });
    m.on('auxMiss', e => { fx.word('빗나갔다!', e.f.x, e.f.y - 60, '#9aa6d6', 2); cheer(.4); });
    m.on('reboundCancel', e => { fx.word('끊겼다!', e.a.x, e.a.y - 100, '#9aa6d6', 1); });
    m.on('ropeDropkickHit', e => { A.sfx('crowdBoom'); fx.word(e.over ? '로프 너머로!' : '드롭킥!', e.v.x, e.v.y - 96, '#ff8a2b', 3); S.shake(.35); cheer(1.3); });
    m.on('seatKnock', e => { A.sfx('punch3'); fx.word('밀려 떨어진다!', e.v.x, e.v.y - 40, '#ffffff', 2); cheer(.9); });
    m.on('carry', e => { A.sfx('lift', { voice: e.a.char.voice }); if (isH(e.a)) hud.toast('어깨에 멨다! 걸어서 코너로 가 K', '#ffd65a'); });
    m.on('springboard', e => { A.sfx('rope'); cheer(1); });
    m.on('pinBonus', e => { fx.word('꽉 눌렀다!', e.a.x, e.a.y - 70, '#ffd65a', 2); });
    m.on('dashSig', e => { A.sfx('charge'); fx.word(MOVES_NAME(e.id) + '!', e.f.x, e.f.y - 110, '#ffd65a', 3); cheer(1); this.ar.setScreen(MOVES_NAME(e.id), e.f.name, '#ffd65a', true); });
    m.on('landAttack', e => { A.sfx('thud', { p: .8 }); fx.dust(e.f.x, e.f.y, e.def.quake ? 1.5 : .6); if (e.def.quake) { S.shake(.4); fx.ring(e.f.x, e.f.y, e.def.quake, '#ffffff'); } if (!e.ok && e.def.dive) fx.word('아야야!', e.f.x, e.f.y - 40, '#9aa6d6', 1); });
    m.on('finisherStart', e => { A.sfx('charge'); fx.ring(e.f.x, e.f.y, 60, e.F.color); hud.push('피니셔!', { col: e.F.color, scale: 2, y: 90, life: .9 }); cheer(.8); S.flash(1, 1, 1, .15); });
    m.on('finisherHit', e => { A.sfx('finisher'); hud.finisherCard(e.f, e.F); this.ar.setScreen(e.F.name, e.f.name, e.F.color, true); cheer(1.4); });
    m.on('finisherMiss', e => { fx.word(e.why === 'blocked' ? '막혔다!' : e.why === 'crash' ? '헛디뎠다!' : '빗나감!', e.f.x, e.f.y - 100, '#9aa6d6', 2); A.boo(.6); A.sfx('miss'); });
    m.on('finReady', e => { if (isH(e.f)) { hud.toast(`피니셔 준비! [${this.game.input.label('fin')}]`, '#3fe0d0'); A.sfx('good'); } });
    m.on('taunt', e => { cheer(.5); });
    m.on('burst', e => { fx.ring(e.f.x, e.f.y, 110, '#ffffff', .5); fx.spark(e.f.x, e.f.y - 50, 1.5, '#9fe0ff'); S.flash(.8, .95, 1, .3); A.sfx('parry'); fx.word('긴급 탈출!', e.f.x, e.f.y - 104, '#9fe0ff', 2); });
    m.on('stagger', e => { fx.word('어질…', e.f.x, e.f.y - 100, '#ffd65a', 1); });
    m.on('overRope', e => { if (m.rules.ringOut === 'elim') cheer(.7); });
    m.on('eliminated', e => { A.sfx('bell'); hud.push('탈락!', { col: '#ff5b5b', sub: e.f.name, y: 110, life: 1.4 }); cheer(1); });
    m.on('lateEntry', e => { const h = m.human, ally = h && e.f.team === h.team; if (!ally) this.talkOn('late'); hud.push(ally ? '지원군!' : '난입!', { col: e.f.char.color, sub: e.f.name + ' — ' + e.f.char.nick, y: 100, life: 2 }); A.sfx(ally ? 'good' : 'warn'); cheer(1.2); if (ally && m.cfg.allyLine) m.cfg.allyLine.forEach((l, i) => setTimeout(() => hud.toast(`${e.f.name}: "${l.text}"`, '#49d6ff'), 400 + i * 2600)); });
    m.on('cashIn', ({ f }) => {
      S.flash(.85, .7, .28, .42); A.sfx('bell3'); cheer(1.4);
      this.focusPair = { a: f, v: f }; this.focusT = 1.5;
      this.ar.setScreen('머니 인 더 뱅크', '3인 챔피언십 매치', '#ffd65a');
      hud.push(`${f.name} 캐시인!`, { col: '#ffd65a', sub: '심판 승인 · 3인 챔피언십 매치', y: 100, life: 1.2 });   // gone before the bell's 파이트!
      A.music(m.cfg.music || 'title');
    });
    m.on('cashInEntrance', ({ f, theme }) => {
      this.focusPair = { a: f, v: f }; this.focusT = 1.7;
      A.music(theme); S.flash(.85, .7, .28, .42);
      hud.push('머니 인 더 뱅크', { col: '#ffd65a', sub: f.name, y: 100, life: 1.6 });
    });
    m.on('cashInRequest', ({ f }) => { A.sfx('bell'); this.sayLine(f.charId, '지금 캐시인하겠어.', 1.1); });
    m.on('revengeBlackout', () => { this.darkGoal = .92; this.darkUntil = m.time + 1.7; A.music(null); A.sfx('lightsOff'); });
    m.on('revengeEntrance', ({ f, theme }) => {
      this.darkGoal = .35;
      this.focusPair = { a: f, v: f }; this.focusT = 1.3;
      A.music(theme); A.cheer(1.1);
      hud.push('난입', { col: f.char.color, scale: 2, sub: f.name, y: 104, life: 2 });
    });
    m.on('revengeExit', ({ won }) => { this.darkGoal = 0; if (!won) A.music(m.cfg.music || 'match'); });
    m.on('entry', e => { hud.push('입장!', { col: e.f.char.color, sub: e.f.name + ' — ' + e.f.char.nick, y: 100, life: 1.8 }); A.sfx('bell'); cheer(1); this.ar.setScreen(e.f.name, '입장!', e.f.char.color, true); });
    m.on('hang', e => { fx.word('매달렸다!', e.f.x, e.f.y - 70, '#ffb347', 2); cheer(.8); });
    m.on('hangEnergy', e => { A.sfx('grip'); fx.word('긴급 복귀!', e.f.x, e.f.y - 90, '#3fe0d0', 1.4); });
    m.on('hangFail', e => { if (e.a) { A.sfx('rope'); fx.word('손을 놓쳤다!', e.f.x, e.f.y - 66, '#ff8a2b', 1.6); } });
    m.on('pin', () => { A.sfx('grip'); cheer(.6); });
    m.on('count', e => { if (e.pin) { A.sfx('count', { n: e.n }); cheer(.3 * e.n); this.ar.setScreen(String(e.n), '카운트', e.n >= 3 ? '#ff5b5b' : '#ffffff'); } else A.sfx('tick'); });
    m.on('kickout', e => { fx.word('킥아웃!', e.v.x, e.v.y - 60, '#6be38a', 3); cheer(1.3); this.ar.setScreen('킥아웃!', String(e.count), '#6be38a', true); });
    m.on('tag', e => { fx.word('교대!', e.f.x, e.f.y - 90, '#6be38a', 2); A.sfx('slap'); cheer(.9); });
    m.on('ko', e => { A.sfx('ko'); A.sfx('bell3'); S.shake(.5); m.slowmo(.25, 1.2); this.ar.setScreen('K.O.!', e.v.name, '#ff5b5b', true); cheer(1.5); });
    m.on('ready', () => { hud.push('준비…', { col: '#ffffff', y: 140, life: 1.2, scale: 3 }); this.ar.setScreen('준비', this.titleText(), '#ffffff'); });
    m.on('oceanQuake', () => {   // the hall lurches: the commentary stops, a horn far off, the crowd goes quiet
      A.music(null); A.sfx('horn'); A.sfx('thud', { p: 1, pitch: .3 }); A.cheer(0); S.shake(1); S.flash(.4, .5, .8, .3);
      hud.push('……?!', { col: '#ffffff', scale: 4, y: 110, life: 1.6 }); this.ar.setScreen('……', '신호 끊김', '#ff8a8a', true); this.talkOn('quake');
      setTimeout(() => { A.sfx('horn'); S.shake(1); }, 1300);
    });
    m.on('lightsOut', () => { A.sfx('lightsOff'); this.ar.setScreen('……', '심해 극장', '#ff4a5a', true); this.hud.toast('극장의 불이 꺼진다!', '#ff8a8a'); setTimeout(() => { this.darkGoal = .82; this.darkUntil = this.m.time + 2.4; }, 700); });
    m.on('exhibitionStop', e => { A.music(null); A.sfx('bell3'); this.darkGoal = .55; hud.push('그만.', { col: '#c9d4e6', scale: 3, y: 100, life: 1.4 }); this.talkOn('exStop'); this.focusPair = { a: e.f, v: e.v }; this.focusT = 4; });
    m.on('storyFinisher', e => { this.darkGoal = .3; this.ar.setScreen(e.f.finisher ? e.f.finisher.name : '', e.f.name, e.f.char.color, true); });
    m.on('bell', () => { this.talkOn('start'); A.sfx('bell'); hud.push('파이트!', { col: '#ffd65a', y: 140, life: 1, scale: 4, grad: '#ff8a2b' }); this.ar.setScreen(this.titleText(), this.modeText(), '#49d6ff'); cheer(1); });
    m.on('end', r => { { const h0 = this.human; if (h0 && r.winner) this.talkOn(r.team === h0.team ? 'win' : 'lose'); } this.onMatchEnd(r); const h = this.human; if (h && r.winner && r.team === h.team && this.ar.def.watcher) this.ar.watcherGone = this.ar.t; });
    m.on('whip', () => A.sfx('whoosh'));
    m.on('sweep', e => { A.sfx('punch2'); fx.spark(e.o.x, e.o.y - 40, 1); });
    m.on('fault', e => console.warn('fault', e.why, e.f && e.f.name, JSON.stringify(e.info || {})));
    // chairs and run-ins
    const K = a => this.game.input.label(a);
    m.on('chairHit', e => { A.sfx('clang', { p: e.guarded ? .7 : 1 }); S.shake(e.guarded ? .2 : .42); fx.spark(e.x, e.y, e.guarded ? .9 : 1.8, '#e6ecff'); fx.word(e.guarded ? '막았다!' : e.thrown ? '와장창!' : propKind(e.p).word, e.x, e.y - 22, '#e6ecff', e.guarded ? 2 : 3); if (e.guarded) cheer(.5); else { cheer(1.3); this.ar.setScreen('체어샷!', e.v.name, '#ffd65a', true); } });
    m.on('chairParry', e => { fx.word('의자를 쳐냈다!', e.v.x, e.v.y - 104, '#9fd6ff', 2); cheer(1); });
    m.on('chairSlam', e => { fx.word(e.k >= 2 ? '의자 위로! 피해 2배' : `의자 위로! 피해 ×${e.k}`, e.x, e.y - 70, '#ffd65a', 3); this.game.screen.shake(1); this.game.screen.flash(1, .85, .5, .25); A.sfx('slam', { p: 2 }); cheer(1.6); hud.push('의자 위로 내리꽂았다!', { col: '#ffd65a', sub: '의자가 부서지며 기술 피해 ' + (e.k >= 2 ? '2배' : '×' + e.k), y: 90, life: 1.6 }); });
    m.on('chairBreak', e => { A.sfx('punch3'); if (e.why !== 'slam') fx.word('의자가 부서졌다!', e.x, e.y - 26, '#ffb347', 2); fx.dust(e.x, e.y, .8); fx.spark(e.x, e.y, 1.2, '#9aa4c0'); cheer(.8); });
    m.on('propPick', e => { A.sfx('grip'); const PK = propKind(e.f.prop || e.p); if (isH(e.f)) hud.toast(`${PK.name}을(를) 들었다! [${K('atk')}] ${PK.shot} · [${K('grab')}] 던지기`, '#ffd65a'); else { fx.word('의자!', e.f.x, e.f.y - 100, '#ffb347', 1); if (this.human) hud.toast('상대가 의자를 들었다! 막거나, 피하거나, 뺏어라', '#ff8a8a'); } });
    m.on('propCatch', e => { A.sfx('grip'); fx.word('받았다!', e.f.x, e.f.y - 104, '#6be38a', 2); cheer(1.1); });
    m.on('propSteal', e => { A.sfx('slap'); fx.word('뺏었다!', e.f.x, e.f.y - 104, '#ff8fc4', 2); cheer(.8); });
    m.on('propSnatch', e => { A.sfx('counter'); fx.word('받아쳤다!', e.f.x, e.f.y - 108, '#ff5fa2', 3); m.slowmo(.5, .25); cheer(1.2); });
    m.on('propReach', () => A.sfx('step'));
    m.on('propDrop', e => { if (e.why === 'swing') A.sfx('thud', { p: .3 }); });
    m.on('propThrow', () => A.sfx('whoosh', { pitch: .8 }));
    m.on('propLand', e => A.sfx(e.hard ? 'clang' : 'thud', { p: .45 }));
    m.on('chairWarn', e => { A.sfx('warn'); });
    // ---- entrances
    m.on('entranceStart', e => {
      const E = e.E, f = e.f;
      this.ent = { f, E, t: 0, k: 0, out: false, fog: 0, flameT: -1, titles: [], walk: false, queue: [] };
      if (E.fadeOut) { this.game.audio.music(null); this.ent.musicAt = 1.6; } else A.music(E.theme);
      const beats = E.fx === 'heartbeat' ? 3 : 0;   // 고동: 쿵. 쿵. 쿵. before the horn
      for (let i = 0; i < beats; i++) this.ent.queue.push({ at: .5 + i * .85, fn: () => { A.sfx('thud', { p: 1, pitch: .35 }); S.shake(.3); hud.push('쿵.', { col: '#9fd6ff', scale: 3, y: 120, life: .7 }); } });
      for (let i = 0; i < (E.horn || 0); i++) this.ent.queue.push({ at: i * 1.3 + (E.fadeOut ? .6 : 0) + beats * .85, fn: () => A.sfx('horn') });
      if (E.fx === 'bass') for (let i = 0; i < 4; i++) this.ent.queue.push({ at: .4 + i * .7, fn: () => { A.sfx('thud', { p: .9, pitch: .3 }); S.shake(.18); } });
      this.ar.setScreen(f.name, E.screen.en || (f.ctrl === 'human' && E.label ? E.label : f.char.nick), E.screen.col || f.char.color, true, E.screen.icon);
      if (E.crowd === 'hush') A.cheer(0); else if (E.crowd === 'boo') A.sfx('boo'); else if (E.crowd === 'mixed') { A.sfx('boo'); A.cheer(.8); } else A.cheer(E.tier === 'normal' ? .4 : .9);
    });
    m.on('entranceAppear', e => {
      const E = e.E; if (!this.ent) return;
      this.ent.walk = true; this.ent.flameT = E.flames ? 0 : -1;
      if (E.flames) A.sfx('pyro', { p: E.flames });
      if (E.tier === 'king') S.shake(.35);
      if (E.crowd === 'sailors') fx.word('선항! 선항!', e.f.x, e.f.y - 120, '#9fd6ff', 2);
      if (E.crowd === 'chant') fx.word('챔-피-언!', e.f.x, e.f.y - 120, '#ffd65a', 2);
    });
    m.on('entranceInRing', e => {
      const E = e.E; if (!this.ent) return;
      if (e.f.unmaskTo) { const f = e.f; this.ent.queue.push({ at: this.ent.t + 1.1, fn: () => this.unmask(f) }); }
      this.ent.walk = false;
      if (E.fog) { fx.ring(e.f.x, e.f.y - 20, 120, '#c9d4ff', .8); this.ent.fog = -1; }   // the fog lifts
      if (E.crowd === 'hush') A.cheer(2); else A.cheer(E.tier === 'normal' ? .5 : 1.2);
    });
    m.on('entrancePose', e => {
      const E = e.E, f = e.f; if (!this.ent) return;
      if (E.belt) { fx.word('★ 챔피언 ★', f.x, f.y - 128, '#ffd65a', 2); A.cheer(1.6); }
      if (E.titles) E.titles.forEach((tx, i) => this.ent.queue.push({ at: this.ent.t + i * .52, fn: () => hud.push(tx, { col: i === E.titles.length - 1 ? '#ffffff' : E.screen.col || '#ffd65a', scale: i === E.titles.length - 1 ? 3 : 2, y: 70 + i * 34, life: Math.max(1.4, E.hold - i * .5) }) }));
      else if (E.tier !== 'normal' || f.ctrl === 'human') hud.push(f.name, { col: E.screen.col || f.char.color, sub: f.ctrl === 'human' && E.label ? E.label : f.char.nick, y: 92, life: Math.min(1.6, E.hold + .3), scale: 2 });
      if (E.crowd === 'mixed') fx.word('우우~! / 와아!', f.x, f.y - 120, '#d98cff', 2);
    });
    m.on('bossStage', e => this.bossStage(e));
    // 염경일격: the name as a finisher's card, the leap, the fist into the mat, the ring on fire, everyone on it down
    m.on('yeomDue', e => { A.sfx('horn', { p: .6 }); this.fx.flameGlow(e.f.x, e.f.y - 60, 60, '#ff6a1a', .5); });
    m.on('yeomWind', e => { A.sfx('charge', { pitch: .6 }); A.sfx('horn'); hud.finisherCard(e.f, { name: '염경일격', color: '#ff6a1a', line: '바다를 불태운다!' }); this.ar.setScreen('염경일격', e.f.name, '#ff6a1a', true, 'whale'); S.flash(1, .45, .15, .3); S.shake(.4); cheer(1.2); this.focusPair = { a: e.f, v: e.f }; this.focusT = 1.6; });
    m.on('yeomLeap', e => { A.sfx('whoosh', { pitch: .5 }); fx.dust(e.f.x, e.f.y, 1.8, '#ffb347'); fx.ring(e.f.x, e.f.y, 70, '#ff8a2b', .5); });
    m.on('yeomSlam', e => { A.sfx('slam'); A.sfx('pyro', { p: 1 }); A.sfx('thud', { p: 2.6 }); A.sfx('crowdBoom'); S.shake(1.2); S.flash(1, .5, .15, .55); fx.ring(e.x, e.y, 260, '#ff6a1a', .7); fx.ring(e.x, e.y, 160, '#ffd65a', .5); fx.dust(e.x, e.y, 2.4, '#ffb347'); fx.word('염경일격!!', e.f.x, e.f.y - 112, '#ff6a1a', 3); cheer(2); });   // the word low enough to stay off the rule line and the score at the top
    m.on('yeomPillar', e => { fx.pillar(e.x, e.y, 118 + Math.random() * 46, .95); for (let i = 0; i < 5; i++) fx.flame(e.x + (Math.random() - .5) * 16, e.y - Math.random() * 30, 1.4, 0, -140); if (e.i % 4 === 0) A.sfx('pyro', { p: .35 }); });
    // 심해 낙하 (2026-12-06): the mat bursts (canvas, padding, boards), dark water and dust come up out of the hole, rings run out
    // over the mat, the screen goes white-blue; a boom under the ring; the hole breathes bubbles, then closes clean
    m.on('abyssBreak', e => {
      const H = e.H, ar2 = m.arena, y = ar2.matY, x = H.x, R = Math.random, M = this.ar.matRamp || ['#0b1630', '#2f4f8f', '#1f3a7a', '#162a58', '#0c1838'];
      A.sfx('slam'); A.sfx('crack', { pitch: .5 }); A.sfx('thud', { p: 2.4 }); A.sfx('crowdBoom', { p: 1.4 });
      S.shake(1.4); S.flash(.75, .88, 1, .6); cheer(2);
      fx.ring(x, y, 260, '#e8f6ff', .6); fx.ring(x, y, 190, '#3a7ad8', .85); fx.ring(x, y, 120, '#0e2a6a', 1.1);
      for (let i = 0; i < 28; i++) fx.shard(x + (R() - .5) * H.w * .6, y - R() * 8, (R() - .5) * 440, -180 - R() * 400, M[1 + i % 3], 2 + R() * 3.5, y + (R() - .5) * 14);
      for (let i = 0; i < 14; i++) fx.plank(x + (R() - .5) * H.w * .5, y + 2, (R() - .5) * 380, -220 - R() * 320, 6 + R() * 10, i % 2 ? '#5a3c22' : '#7a5634', y + (R() - .5) * 14);
      for (let i = 0; i < 5; i++) fx.cloth(x + (R() - .5) * 30, y - 6, (R() - .5) * 280, -200 - R() * 220, 8 + R() * 8, 5 + R() * 4, M[1], M[2], y + (R() - .5) * 12, 4);
      // dust kicked out low and fast; the smoke goes up either side of where the head went in and drifts away from it, so the
      // legs sticking up out of the hole are seen
      const hx = e.x;
      fx.dust(hx, y, 3, '#c9d2e6'); fx.dust(hx, y - 12, 2.4, '#8a96b8');
      for (const s of [-1, 1]) { fx.smoke(hx + s * 50, y, '#0a1022', 9, s * 75); fx.smoke(hx + s * 44, y - 24, '#0e1a3a', 5, s * 60); }
      for (let i = 0; i < 18; i++) fx.spark(x + (R() - .5) * 20, y - 6, 1.7, i % 3 ? '#e8f6ff' : '#3a7ad8');
      for (let i = 0; i < 14; i++) fx.bubble(x + (R() - .5) * H.w * .6, y + 2, 1.6);
      this.ar.setScreen('심해 낙하', e.a.name, '#3a7ad8', true, 'whale');
      this.focusPair = { a: e.a, v: e.a }; this.focusT = 1.2;
    });
    m.on('abyssBottom', e => {
      const ar2 = m.arena, hw = e.H.w / 2;
      A.sfx('thud', { pitch: .45, p: 2 }); A.sfx('slam', { pitch: .55 }); S.shake(.9);
      for (const s of [-1, 1]) { fx.dust(e.H.x + s * (hw + 22), ar2.floorY - 2, 2.2, '#8a96b8'); fx.smoke(e.H.x + s * (hw + 16), ar2.floorY - 4, '#141a2c', 8); }
      for (let i = 0; i < 12; i++) fx.bubble(e.H.x + (Math.random() - .5) * hw, ar2.matY + 3, 1.5);
      fx.word('쿠웅—', e.H.x, ar2.floorY - 4, '#9fb4e8', 2);
    });
    m.on('abyssClose', () => { A.sfx('whoosh', { pitch: .6 }); });
    m.on('abyssShut', e => {
      const ar2 = m.arena;
      A.sfx('thud', { pitch: 1.3, p: .5 });
      fx.ring(e.H.x, ar2.matY + 1, e.H.w * .75, '#e8f6ff', .45);
      for (let i = 0; i < 14; i++) fx.spark(e.H.x + (Math.random() - .5) * e.H.w, ar2.matY + (Math.random() - .5) * 10, .5, i % 2 ? '#ffffff' : '#9fd6ff');
      fx.dust(e.H.x, ar2.matY, 1, '#c9d2e6');
    });
    m.on('yeomBurn', e => { fx.word('강한 기절!', e.x, e.y - 40, '#ffd65a', 2); fx.spark(e.x, e.y, 1.6, '#ff8a2b'); });
    m.on('runBrace', e => { fx.word('버텼다!', e.x, e.y - 24, '#c9d4e6', 2); fx.dust(e.v.x, e.v.y, 1.2); A.sfx('belly', { pitch: .7 }); S.shake(.25); });
    m.on('runRead', e => { fx.word('읽혔다!', e.f.x, e.f.y - 110, '#ff5b5b', 2); A.sfx('parry', { pitch: .8 }); S.flash(1, .4, .4, .2); cheer(.8); });
    m.on('entrancesDone', () => { for (const f of this.m.fighters) if (f.unmaskTo) this.unmask(f); this.ent = null; A.music(this.m.cfg.music || 'match'); this.ar.setScreen(this.titleText(), this.modeText(), '#49d6ff'); });
    m.on('cameoIn', e => { const rv = e.c.who === 'rival'; hud.push(e.c.who === 'boss' ? '사장 난입!' : rv ? 'BLACK ROPE 난입!' : '코치 난입!', { col: rv ? '#b066d8' : '#ffb347', sub: e.c.name, y: 150, life: 1.8, scale: 2 }); A.cheer(.7); if (rv) { A.sfx('warn'); S.flash(.7, .3, 1, .25); this.ar.setScreen('BLACK ROPE', e.c.name + ' 난입!', '#b066d8', true); } });
    m.on('noContest', () => { A.sfx('bell3'); hud.push('노 콘테스트!', { col: '#b066d8', scale: 3, y: 100, life: 2.2, sub: '심판이 난입을 보고 경기를 멈췄다' }); });
    m.on('cameoThrow', e => A.sfx('whoosh', { pitch: e.slide ? 1.2 : .7 }));
    m.on('refDistract', () => { fx.word('심판이 한눈판다!', m.ref.x, m.ref.y - 100, '#ffd65a', 1); A.boo(.5); });
  }
  moveEvent(e) {
    const { k, o, a, v, move } = e, A = this.game.audio, fx = this.fx, S = this.game.screen, fin = e.fin;
    const gx = v ? v.joints.x(J.pelvis) : a.x, gy = this.m.arena.ground(gx, a.y, a.side);
    switch (k) {
      case 'impact': {
        const p = o.p || 1;
        S.shake(Math.min(1, .25 + p * .22)); A.sfx('slam', { p });
        if (!o.contact) { fx.dust(gx, gy, p * .9); fx.ring(gx, gy, 40 + p * 30, '#ffffff', .35 + p * .1); this.m.arena.slam(gx, p); }
        if (o.contact && o.wall) this.m.arena.twang(a.face > 0 ? 'R' : 'L', 150 * p);
        if (v) { const hx = v.joints.x(J.head), hy = v.joints.y(J.head); fx.spark(o.contact ? e.x : hx, o.contact ? e.y : hy, Math.min(2, p), fin ? fin.color : '#fff3b0'); fx.sweat(hx, hy, 4 + p * 2); }
        if (o.word) fx.word(o.word, o.contact ? e.x : gx, o.contact ? e.y - 35 : gy - 60 - p * 8, fin ? fin.color : '#ffffff', fin ? 3 : 2);
        if (fin) { S.flash(1, 1, 1, .45); S.goal.zoom = Math.max(S.goal.zoom, 1.42); this.focusT = Math.max(this.focusT, .6); S.fx.chroma = 1; fx.screenLines = .5; fx.lineCol = fin.color; }
        if (o.spark) fx.weld(gx, gy - 60);
        this.ar.boost(.3 + p * .15); if (p >= 1) A.cheer(Math.min(1.5, p * .7));
        break;
      }
      case 'smack': { const x = v ? v.joints.x(J.head) : a.x, y = v ? v.joints.y(J.head) : a.y - 60; fx.spark(x, y, 1, fin ? fin.color : '#fff3b0'); A.sfx(o.spark ? 'punch2' : 'slap'); if (o.spark) fx.weld(x, y); if (o.word) fx.word(o.word, x, y - 16, '#ffffff', 2); S.shake(.18); break; }
      case 'squeeze': if (v) { fx.sweat(v.joints.x(J.head), v.joints.y(J.head), 3); if (o.word) fx.word(o.word, v.x, v.y - 90, '#ff8fc4', 2); A.sfx('hurt', { voice: v.char.voice }); } break;
      case 'whoosh': A.sfx('whoosh'); break;
      case 'step': A.sfx('step'); fx.dust(a.joints.x(J.aN), this.m.arena.ground(a.joints.x(J.aN), a.y, a.side), .35); break;
      case 'cheer': A.cheer(.8); this.ar.boost(.25); break;
      case 'spin': A.sfx('spin'); break;
      case 'lift': A.sfx('lift', { voice: a.char.voice }); break;
      case 'grunt': A.sfx('grunt', { voice: a.char.voice }); break;
      case 'cry': A.sfx('cry', { voice: a.char.voice }); fx.word(fin ? fin.line || '' : '', a.x, a.y - 120, '#ffffff', 1); break;
      case 'charge': A.sfx('charge'); fx.ring(a.x, a.y, 50, fin ? fin.color : '#ffffff'); break;
      case 'grip': A.sfx('grip'); break;
      case 'dust': fx.dust(gx, gy, 1); break;
      case 'splash': fx.splash(a.x, a.y); A.sfx('splash'); break;
      case 'fin': fx.splash(a.x + a.face * 20, a.y); break;
      case 'ink': fx.smoke(v ? v.x : a.x, a.y - 50, '#2a1440', 22); A.sfx('ink'); this.fx.ink = 1.4; break;
      case 'blackout': this.darkGoal = .86; A.sfx('lightsOff'); this.darkUntil = this.m.time + 2.1; break;
    }
  }
  finisherCam(a, v) { this.focusPair = { a, v }; this.focusT = 2.2; this.m.slowmo(.5, .45); this.fx.screenLines = .8; }
  // 고동 in the ring: the mask and the long cape come off; his face, and the captain's ring gear, for the first time
  unmask(f) {
    if (!f.unmaskTo) return;
    const A = this.game.audio, S = this.game.screen;
    f.look = f.unmaskTo; f.unmaskTo = null; f.name = f.char.name;
    S.flash(.7, .85, 1, .5); S.shake(.4); A.sfx('whoosh', { pitch: .6 }); A.cheer(1.4);
    for (let i = 0; i < 10; i++) this.fx.spark(f.x + (Math.random() - .5) * 40, f.y - 40 - Math.random() * 60, .8, i % 2 ? '#9fd6ff' : '#ffd65a');
    this.fx.smoke(f.x - f.face * 30, f.y - 30, '#0c1426', 6);
    this.hud.push('THE KING OF THE OCEAN', { col: '#9fd6ff', sub: '선장 고동 — 흰긴수염고래', scale: 2, y: 84, life: 2.6 });
    this.ar.setScreen('고동', 'KING OF THE OCEAN', '#9fd6ff', true, 'whale');
  }
  // fire on a body (2026-12-06): 고동's fists from the cracked mask on (burn 1 embers, 2 the fists and forearms aflame, 3 the
  // arms, the shoulders and the back too), all of him in 염경일격, and on whoever 염경일격 caught for a moment after
  burnFx(f, dt) {
    if (f.gone || f.hidden || !f.joints) return;
    if (f.yeomBurn > 0) f.yeomBurn -= dt;
    const lv = f.yeom ? 4 : f.alive && f.st !== 'KO' ? f.burn || 0 : 0, hit = f.yeomBurn > 0 ? f.yeomBurn / 2.2 : 0;
    if (!lv && !hit) return;
    const fx = this.fx, jt = f.joints, R = Math.random, back = -(f.face || 1) * 5;
    // flames at a point on a joint (or somewhere between two), per second
    const emit = (rate, size, vy, lifeK, where) => { let n = rate * dt; while (n > 0) { if (n >= 1 || R() < n) { const [x, y] = where(); fx.flame(x + (R() - .5) * 6 * size, y + (R() - .5) * 6 * size, size, f.vx * .3, vy, lifeK); } n -= 1; } };
    const at = (j, rate, size, vy = -70, lifeK = 1, dx = 0) => emit(rate, size, vy, lifeK, () => [jt.x(j) + dx, jt.y(j)]);
    const along = (j1, j2, rate, size, vy = -70, lifeK = 1, dx = 0) => emit(rate, size, vy, lifeK, () => { const u = R(); return [jt.x(j1) + (jt.x(j2) - jt.x(j1)) * u + dx, jt.y(j1) + (jt.y(j2) - jt.y(j1)) * u]; });
    if (lv) {
      // 1 embers on the fists; 2 the fists and the forearms aflame; 3 the arms, the shoulders and the back too, the whole of
      // him lit from inside; 4 (염경일격) all of him. The tongues on the fists are kept short so the face (the mask) is seen
      const P = [null,
        { hand: 10, fore: 0, sh: 0, back: 0, sz: 1, glow: [12, .22] },
        { hand: 30, fore: 18, sh: 0, back: 0, sz: 1.35, glow: [18, .34] },
        { hand: 40, fore: 26, sh: 20, back: 18, sz: 1.7, glow: [22, .4], body: [32, .22] },
        { hand: 48, fore: 30, sh: 26, back: 26, sz: 1.9, glow: [24, .44], body: [46, .32] }][lv];
      for (const [h, e] of [[J.hN, J.eN], [J.hF, J.eF]]) {
        at(h, P.hand, P.sz, -40, .75);
        fx.flameGlow(jt.x(h), jt.y(h), P.glow[0], '#ff8a2b', P.glow[1]);
        if (P.fore) along(h, e, P.fore, P.sz * .8, -45, .75);
      }
      if (P.sh) for (const j of [J.sN, J.sF]) at(j, P.sh, P.sz * .85, -80, .85, back);
      if (P.back) { along(J.chest, J.neck, P.back, P.sz * .9, -90, .9, back); along(J.pelvis, J.chest, P.back * .5, P.sz * .75, -80, .8, back); }
      if (P.body) fx.flameGlow(jt.x(J.chest), jt.y(J.chest), P.body[0], '#ff6a1a', P.body[1]);
      if (lv >= 4) for (const j of [J.pelvis, J.kN, J.kF, J.head]) at(j, 18, 1.2, -110);
    }
    if (hit) for (const j of [J.chest, J.pelvis, J.head, J.kN]) at(j, 20 * hit, .9, -80);
  }
  // 고동 · 심연 change before your eyes (SpecialRules.showStage): a crack and light through it, the lower half of the mask in
  // pieces, a cloak and a coat flung back over the ropes, the last of the mask falling. Only his line is said, by him.
  bossStage(e) {
    const f = e.f, S = e.S, A = this.game.audio, Sc = this.game.screen, fx = this.fx, hx = f.x + f.face * 6, hy = f.y - (f.dims ? f.dims.height || 150 : 150) * .92;
    A.sfx('whoosh', { pitch: .55 }); Sc.shake(.45); A.cheer(1.3);
    const jt = f.joints, mx = jt ? jt.x(J.head) : hx, my = jt ? jt.y(J.head) : hy, PC = ['#2a3550', '#3a4868', '#0d1322', '#d6aa3c'], floorY = f.y;
    const pieces = (n, big) => { for (let i = 0; i < n; i++) fx.shard(mx + (Math.random() - .5) * 10, my + (Math.random() - .3) * 12, (Math.random() - .5) * 260 - f.face * 60, -160 - Math.random() * 220, PC[i % PC.length], big ? 3 + Math.random() * 3.5 : 2 + Math.random() * 1.6, floorY + (Math.random() - .5) * 6); };
    if (S.crack) { A.sfx('crack', { pitch: .8 }); pieces(5, false); for (let i = 0; i < 8; i++) fx.flame(mx, my, .8); Sc.flash(1, .6, .3, .2); }
    if (S.shards) { A.sfx('crack', { pitch: .6 }); A.sfx('slam', { pitch: .7 }); pieces(S.reveal ? 16 : 12, true); for (let i = 0; i < 14; i++) fx.flame(mx, my, 1.1); Sc.flash(1, .65, .35, .35); }
    if (S.throw) S.throw.forEach((c, i) => fx.cloth(f.x - f.face * 8, f.y - 120 + i * 18, -f.face * (190 + i * 70), -330 + i * 60, c.w, c.h, c.col, c.col2, f.y, 9));
    if (S.throw) fx.smoke(f.x - f.face * 20, f.y - 50, '#0c1426', 5);
    if (S.line) { fx.word(S.line, f.x, f.y - 160, '#e8ecf4', 2, .001); const w = fx.words[fx.words.length - 1]; if (w) { w.life = 2.4; w.vy = -8; } }
    if (S.reveal) { Sc.flash(.7, .85, 1, .5); for (let i = 0; i < 10; i++) fx.spark(f.x + (Math.random() - .5) * 40, f.y - 40 - Math.random() * 60, .8, i % 2 ? '#9fd6ff' : '#ffd65a'); this.ar.setScreen(f.name, 'KING OF THE OCEAN', '#9fd6ff', true, 'whale'); }
    else if (S.name) this.ar.setScreen(f.name, f.char.nick, '#c9d4e6', true);
  }
  onMatchEnd(r) {
    this.endT = 0;
    if (r.interrupted || r.exhibition) {   // no winner, no loser: not a draw either
      this.hud.push(r.interrupted ? '경기 중단!' : '시범 경기 종료', { col: r.interrupted ? '#ff8a8a' : '#c9d4e6', sub: r.interrupted ? '선항 레슬링 난입 — 기록에 남지 않는다' : '기록에 남지 않는다', y: 120, life: 3, scale: 3 });
      this.ar.setScreen(r.interrupted ? '경기 중단' : '시범 경기', r.interrupted ? 'OCEAN WRESTLING' : '', '#ff8a8a', true);
      return;
    }
    const h = this.human, win = h && r.winner && r.team === h.team;
    const A = this.game.audio;
    setTimeout(() => A.jingle(r.draw ? 'lose' : !h ? 'win' : win ? 'win' : 'lose'), 900);
    this.hud.push(r.draw ? '무승부' : win || !h ? '승리!' : '패배…', { col: r.draw ? '#c9d4ff' : win || !h ? '#ffd65a' : '#ff5b5b', sub: r.draw ? HOW[r.how] : `${r.winner ? r.winner.name : ''} · ${HOW[r.how] || r.how}`, y: 120, life: 3, scale: 4 });
    if (r.winner) { this.fx.confetti(r.winner.x, 140, 90); }
    this.ar.setScreen(r.draw ? '무승부' : (r.winner ? r.winner.name : ''), HOW[r.how] || '', '#ffd65a', true);
  }
  // ---- per frame ----
  update(dt) {
    const g = this.game, inp = g.input, m = this.m;
    this.t += dt; this.lastDt = dt;
    if (inp.rawPressed('F3') || inp.rawPressed('Backquote')) this.debug = !this.debug;
    if (this.resultShown) { if (inp.menuPressed('confirm')) this.finish(); return; }
    if (this.paused) { this.pauseInput(); if (!this.online) return; }   // online the match goes on behind the menu
    if (this.pre && m.phase === 'intro' && (!m.entrance || m.entrance.done) && m.introT > (m.cfg.introTime || 3.2) - .15) this.startPreTalk();
    if (this.talk && m.phase !== 'intro') { this.talk.close(); }   // never let the talk outlive the intro
    if (this.talk) { this.talk.update(dt); m.update(dt); this.hud.update(dt, m); this.ar.update(dt, m.hype); this.camera(dt); return; }
    // 백 관장's card before the first special match of its kind (world/coach.js, 2026-12-04): the bell waits for Enter
    if (this.cfg.coachCard && !this.cardDone && m.phase === 'fight' && !this.online) {
      const K = this.card || (this.card = { t: 0 }); K.t += dt;
      if (K.t > .6 && (inp.menuPressed('confirm') || inp.menuPressed('cancel'))) { this.cardDone = true; this.card = null; g.audio.sfx('ok'); inp.clear(); }
      this.hud.update(dt, m); this.ar.update(dt, m.hype); this.camera(dt); return;
    }
    if (this.online && this.netLost) { if (inp.menuPressed('confirm') || inp.menuPressed('cancel')) this.finish(true); return; }
    if (inp.pressed('pause') && m.phase !== 'end' && !this.paused && !m.cashInShow && !m.cfg.claimPlayerCashIn) { this.paused = true; this.sel = 0; g.audio.sfx('ui'); if (!this.online) return; }
    // human input
    const h = this.human;
    if (h && m.phase === 'fight' && !this.online && !m.quake && !m.storyHold) inp.fillIntent(h.intent);
    for (const f of m.fighters) if (f.bossPhase > 1 && f.alive && f.burn == null && Math.random() < dt * (f.bossPhase === 3 ? 9 : 4)) this.fx.spark(f.x + (Math.random() - .5) * 30, f.y - 20 - Math.random() * 70, .5, f.bossPhase === 3 ? '#ff5b5b' : '#ff8a2b');
    for (const f of m.fighters) this.burnFx(f, dt);
    for (const H of m.arena.holes) if (H.t < H.open && Math.random() < dt * 10) this.fx.bubble(H.x + (Math.random() - .5) * H.w * .55, m.arena.matY + 3, 1);   // 심해 낙하: the deep breathing out of the hole
    if (m.phase === 'intro' && !this.online && (inp.menuPressed('confirm') || inp.pressed('atk'))) { if (m.entrance && !m.entrance.done) m.entrance.skipAll(); else m.introT = 99; }
    if (this.ent) this.entranceFx(dt);
    if (this.online) this.onlineTick(dt); else m.update(dt);
    if (this.tut) this.tut.update(dt);
    this.tipTick(dt);
    if (this.lessonDone && this.m.time - this.lessonDone > 2.2) { this.lessonDone = -1; this.finish(true); }
    { const L = this.lesson, h = this.m.human; if (L && L.aux && !this.lessonDone && h && this.m.aux.options(h).some(o => o.id === L.aux && o.ok)) this.lessonStep = Math.max(this.lessonStep || 0, 1); }   // the situation is made: the move is there to use
    { const h = this.m.human; if (h && this.cfg.career && !this.lesson && !this.tut && h.auxSet && !h.auxSet.size && !this.auxNone && this.game.input.pressed('aux') && !this.m.aux.ready(h)) { this.auxNone = 1; this.hud.toast(`${this.game.input.label('aux')} 보조 기술이 없다 — 부두의 파식대 학원 강습에서 배운다 (${this.game.input.label('info')} → 상황 기술)`, '#ffb347'); } }
    if (this.blackT > 0) this.blackT = Math.max(0, this.blackT - dt);
    for (const s of this.says) s.t += dt; if (this.says.length) this.says = this.says.filter(s => s.t < s.life);
    if (this.cfg.talk && m.phase === 'fight' && m.rules.time && m.rules.time - m.clock <= 60) this.talkOn('lastMinute');
    if (m.phase === 'end' && m.result && (m.result.interrupted || m.result.exhibition) && this.endT > 2.2) { this.finish(); return; }
    if (m.phase === 'end') { this.endT += dt; if (h && h.st !== 'KO' && h.alive && m.result && m.result.team === h.team && h.st !== 'WIN' && this.endT > 1.2 && !h.link && h.ground) h.set('WIN', { force: true }); if (this.endT > 1.4) for (const f of m.fighters) if (f.alive && f.st !== 'WIN' && m.result && m.result.team === f.team && !f.link && f.ground && f.st !== 'KO' && !h) f.set('WIN', { force: true }); if (this.endT > 3.4) this.resultShown = true; }
    for (const f of m.fighters) if (f.dash && f.ground && Math.abs(f.vx) > 200 && Math.random() < dt * 14) this.fx.dust(f.x - f.face * 12, f.y, .22);
    this.fx.update(m.freeze > 0 ? dt * .3 : dt * m.slowK);
    this.ar.update(dt, m.hype);
    this.hud.update(dt, m);
    g.audio.crowd(.3 + m.hype / 100 * .7);
    this.camera(dt);
    // lights out
    if (this.darkUntil && m.time > this.darkUntil) { this.darkGoal = 0; this.darkUntil = 0; }
    this.dark = damp(this.dark, this.darkGoal, 9, dt);
  }
  // ---- one-time tips (2026-12-03): the hidden energy moves and the I key, told once the first time they are there to use
  tipTick(dt) {
    const m = this.m, h = this.human;
    if (this.tip) { this.tip.t += dt; if (this.tip.t > this.tip.life) this.tip = null; return; }
    if (!h || this.tut || this.lesson || this.online || m.phase !== 'fight' || !h.alive) return;
    for (const T of TIPS) if (!tipSeen(T.id) && T.when(m, h)) { this.tip = { text: T.text(this.game.input, m, h), t: 0, life: 6 }; tipSeen(T.id, true); return; }
  }
  drawCard(u) {
    const C = this.cfg.coachCard, K = this.card, a = Math.min(1, K.t * 4), w = 440, x = (VIEW_W - w) / 2;
    const rows = C.rows.map(([k, t]) => [k, wrapText(t, w - 110, 11)]), h = 62 + rows.reduce((n, r) => n + r[1].length * 13 + 8, 0) + 18, y = Math.max(40, (330 - h) / 2);
    u.save(); u.globalAlpha = a;
    fade(u, .45);
    panel(u, x, y, w, h, { accent: '#ff8a2b', bg: '#0e1330', alpha: .96 });
    rect(u, '#05060f', x + 10, y + 10, 40, 40); rect(u, '#1b2450', x + 11, y + 11, 38, 38);
    drawPortrait(u, LOOKS.trainer, 'neutral', x + 11, y + 11, 38, { px: 2, dy: 4 });
    drawText(u, '백 관장 · 처음 하는 경기', x + 60, y + 12, { size: 11, color: '#ff8a2b' });
    drawText(u, C.name, x + 60, y + 27, { color: '#ffffff', bold: true });
    let yy = y + 58;
    for (const [k, L] of rows) {
      drawText(u, k, x + 22, yy, { size: 11, color: '#ffd65a', bold: true });
      L.forEach((l, i) => drawText(u, l, x + 70, yy + i * 13, { size: 11, color: '#eef2ff' }));
      yy += L.length * 13 + 8;
    }
    if (K.t > .6) prompt(u, ['Enter'], '시작', x + w - 70, y + h - 16, {});
    drawText(u, '관장 노트에 적어 뒀다', x + 22, y + h - 15, { size: 11, color: UI.faint });
    u.restore();
  }
  drawTip(u) {
    const T = this.tip, a = Math.min(1, T.t * 5, (T.life - T.t) * 2), lines = wrapText(T.text, 420, 11), w = 448, x = (VIEW_W - w) / 2, h = 10 + lines.length * 13, y = 314 - h;   // at the bottom: the grab menu is up top
    u.save(); u.globalAlpha = Math.max(0, a);
    panel(u, x, y, w, h, { accent: '#49d6ff', alpha: .9 });
    lines.forEach((l, i) => drawText(u, (i ? '' : 'TIP  ') + l, x + 12, y + 5 + i * 13, { size: 11, color: i ? '#eef2ff' : '#9be3ff' }));
    u.restore();
  }
  // Online: this frame's input goes out for a frame a few ticks ahead; the match steps only when both inputs are in.
  onlineTick(dt) {
    const L = this.lock, m = this.m, inp = this.game.input, I = this.netI || (this.netI = newIntent());
    if (m.phase === 'end') { L.flush(true); m.update(dt); this.stallT = 0; return; }   // the result is the same on both screens: the bows play on each one by itself
    I.mx = 0; I.up = I.down = I.downEdge = I.jump = I.atk = I.grab = I.dodge = I.fin = I.use = false; I.slot = null;
    if (!this.paused && m.phase === 'fight') inp.fillIntent(I);
    L.input(I);
    this.netAcc = Math.min((this.netAcc || 0) + dt, 6 / 60);
    let n = 0;
    while (this.netAcc >= 1 / 60 - 1e-6 && n < 4) {
      L.push();
      if (!L.ready()) { this.stallT = (this.stallT || 0) + dt; break; }
      this.stallT = 0;
      L.apply(m.fighters);
      m.update(1 / 60);
      L.sum(m);
      this.netAcc -= 1 / 60; n++;
    }
    L.flush(n === 0);
    if (this.stallT > (L.batch > 1 ? 1.2 : .35)) L.need(dt);   // waited a moment (longer on the slow relay): ask for the missing inputs again
    this.pingT = (this.pingT || 0) + dt;
    if (this.pingT > 2) { this.pingT = 0; this.online.net.pingNow(); }
  }
  camera(dt) {
    const m = this.m, S = this.game.screen, ar = m.arena;
    let tx;
    const act = m.fighters.filter(f => !f.gone && !f.hidden && (f.alive || f.st === 'KO') && f.st !== 'TAGWAIT');
    if (m.phase === 'intro' && m.entrance && !m.entrance.done) {   // follow whoever is walking out
      const g = m.entrance.current, f = g && g.f, E = g && g.E;
      tx = f ? f.x : ar.mid;
      if (f && !f.hidden) S.focus(f.x - this.camX, f.y - (E.cam === 'low' ? 46 : 62), E.cam === 'close' ? 1.32 : E.cam === 'low' ? 1.42 : 1.16);
      else S.unfocus();
    } else if (m.phase === 'intro') {
      const F = m.fighters.filter(f => f.st === 'INTRO'), n = F.length, step = n ? Math.min(n - 1, Math.floor(m.introT / ((m.cfg.introTime || 3.2) / n))) : -1;
      if (step !== this.introStep && F[step]) { this.introStep = step; const f = F[step]; if (!m.cfg.playerCashIn) this.hud.push(f.name, { col: f.char.color, sub: f.char.nick + ' · ' + (DIFFICULTY[f.difficulty] && f.ctrl !== 'human' ? DIFFICULTY[f.difficulty].name : '플레이어'), y: 188, life: (m.cfg.introTime || 3.2) / n, scale: 3, from: f.x < ar.mid ? -1 : 1 }); for (const o of F) o.spot = o === f; this.game.audio.cheer(.7); }
      const f = F[Math.max(0, step)];
      tx = f ? f.x : ar.mid;
      if (f) { S.focus(f.x - this.camX, f.y - 60, 1.3); }
    } else {
      for (const f of m.fighters) f.spot = false;
      const h = this.human;
      let sum = 0, wsum = 0;
      for (const f of act) { const w = f === h ? 2.2 : f.side === 'in' ? 1 : .6; sum += f.x * w; wsum += w; }
      tx = wsum ? sum / wsum : ar.mid;
      if (h && act.length > 1) { const lo = h.x - VIEW_W / 2 + 70, hi = h.x + VIEW_W / 2 - 70; tx = clamp(tx, lo, hi); }
      if (this.focusT > 0 && this.focusPair) {
        this.focusT -= dt;
        const { a, v } = this.focusPair, fx = (a.x + v.x) / 2, fy = Math.min(a.y, v.y) - 60;
        S.focus(fx - this.camX, fy, this.focusT > 1.6 ? 1.32 : 1.18);
        if (this.focusT <= 0) { this.focusPair = null; S.unfocus(); }
      } else if (m.phase === 'end' && m.result && m.result.loser && this.endT < 2.4) { const l = m.result.loser; S.focus(l.x - this.camX, l.y - 40, 1.35); }
      else S.unfocus();
    }
    const want = clamp(tx - VIEW_W / 2, 0, ar.width - VIEW_W);
    this.camX = damp(this.camX, want, m.phase === 'intro' ? 4 : 5.5, dt);
  }
  pauseInput() {
    const inp = this.game.input, A = this.game.audio, items = this.pauseItems();
    if (inp.pressed('up')) { this.sel = (this.sel + items.length - 1) % items.length; A.sfx('ui'); }
    if (inp.pressed('down')) { this.sel = (this.sel + 1) % items.length; A.sfx('ui'); }
    const it = items[this.sel];
    if ((inp.pressed('left') || inp.pressed('right')) && it.cycle) { it.cycle(inp.pressed('left') ? -1 : 1); A.sfx('ui'); }
    if (inp.menuPressed('cancel') || inp.pressed('pause')) { this.paused = false; A.sfx('back'); this.game.input.clear(); return; }
    if (inp.menuPressed('confirm')) { A.sfx('ok'); if (it.act) it.act(); }
  }
  tutorialDone(completed) { this.tutDone = !!completed; this.finish(true); }
  pauseItems() {
    if (this.online) return [{ label: '계속', act: () => { this.paused = false; } }, { label: '기권하고 나가기', act: () => { this.paused = false; this.finish(true); } }];
    if (this.tut) return [{ label: '계속하기', act: () => { this.paused = false; this.game.input.clear(); } }, { label: '이 단계 건너뛰기', act: () => { this.tut.skip(); this.paused = false; this.game.input.clear(); } }, { label: '이 장 건너뛰기', act: () => { this.tut.skipChapter(); this.paused = false; this.game.input.clear(); } }, { label: '조작법', act: () => this.game.showControls(this) }, { label: '기초 훈련 끝내기', act: () => this.tutorialDone(false) }];
    const P = this.m.practice;
    const items = [{ label: '계속하기', act: () => { this.paused = false; this.game.input.clear(); } }, { label: '조작법', act: () => this.game.showControls(this) }, { label: '디버그 표시', value: this.debug ? '켬' : '끔', act: () => { this.debug = !this.debug; }, cycle: () => { this.debug = !this.debug; } }];
    if (P) {
      const beh = ['idle', 'guard', 'attack', 'dodge', 'escape', 'ai'], names = { idle: '가만히', guard: '방어만', attack: '공격', dodge: '회피·반격', escape: '탈출 연타', ai: '일반 AI' };
      const foe = this.m.fighters.find(f => f.ctrl !== 'human');
      const cur = foe && foe.ai ? (foe.ai.behavior || 'ai') : 'idle';
      items.push({ label: '상대 행동', value: names[cur], cycle: d => { const i = (beh.indexOf(cur) + d + beh.length) % beh.length; if (foe && foe.ai) { foe.ai.behavior = beh[i] === 'ai' ? null : beh[i]; foe.ctrl = beh[i] === 'ai' ? 'ai' : 'dummy'; } }, act: () => items[3].cycle(1) });
      items.push({ label: '상대 체력 무한', value: P.infinite ? '켬' : '끔', cycle: () => { P.infinite = !P.infinite; }, act: () => { P.infinite = !P.infinite; } });
      items.push({ label: '내 피니셔 가득', value: P.fullFin ? '켬' : '끔', cycle: () => { P.fullFin = !P.fullFin; }, act: () => { P.fullFin = !P.fullFin; } });
      items.push({ label: '상대 기절 저항 0', value: P.stunLock ? '켬' : '끔', cycle: () => { P.stunLock = !P.stunLock; }, act: () => { P.stunLock = !P.stunLock; } });
      items.push({ label: '상대 회복', act: () => { for (const f of this.m.fighters) { f.hp = f.maxHp; f.stun = f.maxStun; } } });
      items.push({ label: '연습 끝내기', act: () => this.finish(true) });
    } else items.push({ label: this.cfg.career ? '기권 (패배 처리)' : '경기 포기', act: () => { this.paused = false; const h = this.human; const w = this.m.fighters.find(f => h && f.team !== h.team); this.m.end({ winner: w, loser: h, how: 'forfeit', team: w ? w.team : null, forfeit: true }); } });
    return items;
  }
  finish(quit) {
    if (this.done) return;
    this.done = true;
    if (this.lock) { if (quit && this.online.net.connected && !this.netLost) this.online.net.send({ t: 'bye' }); this.lock.dispose(); }
    this.game.screen.resetFx();
    const r = this.m.result || { forfeit: true, quit };
    const summary = this.m.summary(), h = this.human;
    if (this.onEnd) this.onEnd({ result: r, summary, human: h ? summary[h.idx] : null, won: !!(h && r.winner && r.team === h.team), draw: !!r.draw, time: this.m.clock, quit: !!quit, match: this.m, tutorial: !!this.tut, completed: this.tutDone, lesson: this.lessonDone === -1 });
  }
  // ---- drawing ----
  draw(w, u) {
    const m = this.m, cam = Math.round(this.camX);
    // the wave match: the deck leans, and the picture with it (the same slope the bodies feel)
    const WV = m.special && m.special.wave, lean = WV ? WV.slope * B.tiltDeg * Math.PI / 180 : 0;
    if (lean) { rect(w, '#05060f', 0, 0, VIEW_W, VIEW_H); w.save(); const px = m.arena.mid - cam, py = m.arena.matY; w.translate(px, py); w.rotate(lean); w.scale(1.1, 1.1); w.translate(-px, -py); }
    this.ar.drawBack(w, cam);
    drawSpecialBack(w, m, cam);
    this.ar.drawHoles(w, cam);
    this.drawCameos(w, cam);
    this.fr.drawAll(w, m, cam, { dt: 1 / 60 });
    const holder = m.cashInShow?.f || (m.cfg.claimPlayerCashIn && this.human);
    if (holder && !holder.hidden) caseAt(w, Math.round(holder.joints.x(J.hN) - cam), Math.round(holder.joints.y(J.hN) + 8));
    drawProps(w, m, cam);
    this.ar.drawFront(w, cam);
    drawSpecialFront(w, m, cam);
    this.fx.draw(w, cam);
    const h = this.human;
    this.ar.drawLights(w, cam, h ? h.x : null);
    if (this.ent && this.ent.E.light) this.drawEntranceLight(w, cam);
    if (lean) w.restore();
    if (this.fx.ink > 0) { w.globalAlpha = Math.min(.55, this.fx.ink * .4); rect(w, '#14081e', 0, 0, VIEW_W, VIEW_H); w.globalAlpha = 1; }
    if (this.dark > .02) { w.globalAlpha = this.dark; rect(w, '#020208', 0, 0, VIEW_W, VIEW_H); w.globalAlpha = 1; const L = m.links.find(l => l.fin); if (L) for (const f of [L.a, L.v]) if (f) { rect(w, '#ffffff', Math.round(f.joints.x(J.head) - cam) + f.face * 3, Math.round(f.joints.y(J.head)) - 1, 2, 1); } }
    this.fx.drawLines(w, VIEW_W, VIEW_H);
    if (this.debug) this.drawDebug(w, cam);
    u.clearRect(0, 0, VIEW_W, VIEW_H);
    this.hud.draw(u, m, cam, { hide: m.phase === 'intro' && false });
    if (WV && m.phase === 'fight') drawWaveHud(u, WV, m);
    this.drawBubbles(u, cam);
    if (this.tut && !this.paused) this.tut.draw(u, cam);
    if (this.tip && !this.paused) this.drawTip(u);
    if (this.card && !this.paused) this.drawCard(u);
    if (this.lesson && !this.paused) this.drawLesson(u);
    if (this.talk) this.talk.draw(u);
    if (m.phase === 'intro') { drawText(u, `${this.game.input.label('confirm')} 건너뛰기`, 632, 346, { size: 11, align: 'r', color: UI.dim, outline: '#05060f' }); }
    if (this.online) {
      const net = this.online.net;
      drawText(u, `온라인 · ${net.via === 'relay' ? '중계' : '직접'} · 핑 ${net.ping || '-'}ms`, 632, 330, { size: 11, align: 'r', color: UI.dim, outline: '#05060f' });
      if (this.stallT > .3 && !this.netLost) drawText(u, this.stallT > 6 ? '상대 응답 없음… (Esc 메뉴에서 나갈 수 있다)' : '상대 입력을 기다리는 중…', 320, 70, { size: 11, align: 'c', color: '#ffd65a', outline: '#05060f' });
      if (this.lock && this.lock.desync) drawText(u, '동기화 오류: 두 화면의 경기가 어긋났다 (결과는 참고용)', 320, 84, { size: 11, align: 'c', color: '#ff8a8a', outline: '#05060f' });
      if (this.netLost) { fade(u, .6); drawText(u, '상대와 연결이 끊겼다', 320, 160, { scale: 2, align: 'c', color: '#ff8a8a', bold: true, outline: '#05060f' }); drawText(u, 'Enter 로비로', 320, 190, { size: 11, align: 'c', color: UI.dim }); }
    }
    if (this.blackT > 0) { u.globalAlpha = Math.min(1, this.blackT / .6); rect(u, '#000000', 0, 0, VIEW_W, VIEW_H); u.globalAlpha = 1; }
    if (this.paused) this.drawPause(u);
    if (this.resultShown) this.drawResult(u);
  }
  startPreTalk() {
    const P = this.pre, m = this.m, h = this.human, foe = m.fighters.find(f => f.charId === P.opp) || m.fighters.find(f => h && f.isFoe(h));
    this.pre = null;
    if (!h || !foe) { m.holdPreTalk = false; return; }
    const steps = [...P.lines, { prompt: '어떻게 받아칠까?', choice: P.choices.map(ch => ({ label: ch.label, go: [{ who: P.opp, text: ch.reply, expr: ch.fx === 'taunt' ? 'fierce' : 'neutral' }, { act: () => this.applyPre(ch.fx, h, foe) }] })) }];
    this.talk = new Dialogue(this.game, steps, { player: { look: h.look, name: h.name }, onEnd: () => { this.talk = null; m.holdPreTalk = false; m.introT = 99; } });
    for (const f of m.fighters) f.spot = f === h || f === foe;
  }
  // The answer before the bell: a little gauge and a lot of crowd.
  applyPre(fx, h, foe) {
    const m = this.m, A = this.game.audio;
    if (fx === 'taunt') { h.fin = Math.min(B.finMax, h.fin + 15); foe.fin = Math.min(B.finMax, foe.fin + 8); m.addHype(15); A.cheer(1.1); this.hud.toast('도발! 관중 열기 +15 · 피니셔 게이지 +15 (상대도 +8)', '#ffd65a'); }
    else if (fx === 'respect') { h.fin = Math.min(B.finMax, h.fin + 6); m.addHype(5); A.sfx('clap'); this.hud.toast('관중이 박수를 친다. 피니셔 게이지 +6', '#9be36b'); }
    else { m.addHype(10); A.cheer(.7); this.hud.toast('기싸움! 관중 열기 +10', '#c9d4ff'); }
  }
  // People who run in at the ring side (boss, coach): posed like townspeople, drawn behind the wrestlers.
  // the hall dims, a spotlight in their colour follows them down the aisle
  drawEntranceLight(w, cam) {
    const e = this.ent, E = e.E, f = e.f, k = e.k;
    if (k <= 0) return;
    w.globalAlpha = Math.min(.92, E.light.dim * k); rect(w, '#03040a', 0, 0, VIEW_W, VIEW_H); w.globalAlpha = 1;
    this.drawEntranceFx(w, cam, k);
    if (f.hidden) return;
    const sx = Math.round(f.x - cam), top = 0, bot = f.y + 6, wTop = 26, wBot = 64;
    w.save(); w.globalCompositeOperation = 'lighter'; w.globalAlpha = .22 * k; w.fillStyle = E.light.col;
    w.beginPath(); w.moveTo(sx - wTop / 2, top); w.lineTo(sx + wTop / 2, top); w.lineTo(sx + wBot / 2, bot); w.lineTo(sx - wBot / 2, bot); w.closePath(); w.fill();
    w.globalAlpha = .18 * k; w.beginPath(); w.ellipse(sx, bot - 2, wBot / 2 + 6, 7, 0, 0, Math.PI * 2); w.fill();
    w.restore();
  }
  // the big shapes of an officer's entrance, drawn over the dimmed hall: blue beams sweeping (청창), a shark's fin
  // cutting along the floor (쇄파), a giant wing passing over (흑익), white beams in the dark (백안), a whale (고동)
  drawEntranceFx(w, cam, k) {
    const e = this.ent, E = e.E, t = e.t, ar = this.m.arena;
    if (!E.fx) return;
    w.save();
    if (E.fx === 'sweep') { w.globalCompositeOperation = 'lighter'; w.globalAlpha = .16 * k; w.fillStyle = '#49a6ff'; for (let i = 0; i < 3; i++) { const x = ((t * 260 + i * 260) % (VIEW_W + 240)) - 120; w.beginPath(); w.moveTo(x - 8, 0); w.lineTo(x + 8, 0); w.lineTo(x + 46, VIEW_H); w.lineTo(x - 30, VIEW_H); w.closePath(); w.fill(); } }
    if (E.fx === 'mono') { w.globalCompositeOperation = 'lighter'; w.globalAlpha = .12 * k; w.fillStyle = '#ffffff'; for (const x of [70, VIEW_W - 70]) { w.beginPath(); w.moveTo(x - 6, 0); w.lineTo(x + 6, 0); w.lineTo(x + 40, VIEW_H); w.lineTo(x - 40, VIEW_H); w.closePath(); w.fill(); } }
    if (E.fx === 'shark') { const x = ((t * 150) % (VIEW_W + 120)) - 60, y = ar.floorY - cam * 0 + 2; w.globalAlpha = .85 * k; w.fillStyle = '#1a2230'; w.beginPath(); w.moveTo(x, y); w.lineTo(x + 10, y - 22); w.lineTo(x + 24, y); w.closePath(); w.fill(); w.fillStyle = '#e6f2ff'; for (let i = 0; i < 6; i++) w.fillRect(Math.round(x - 6 - i * 7), y - 1 + (i % 2), 5, 1); }
    if (E.fx === 'wing' && t > .4 && t < 3.4) { const q = (t - .4) / 3, x = -260 + q * (VIEW_W + 520), y = 40 + Math.sin(q * 3) * 10; w.globalAlpha = .55 * k; w.fillStyle = '#05060c'; w.beginPath(); w.moveTo(x - 220, y + 46); w.quadraticCurveTo(x - 90, y - 10, x, y); w.quadraticCurveTo(x + 90, y - 10, x + 220, y + 46); w.quadraticCurveTo(x + 60, y + 30, x + 14, y + 70); w.lineTo(x - 14, y + 70); w.quadraticCurveTo(x - 60, y + 30, x - 220, y + 46); w.closePath(); w.fill(); }
    if (E.fx === 'heartbeat' && t > 3 && t < 7.5) { const q = (t - 3) / 4.5, x = VIEW_W + 120 - q * (VIEW_W + 360), y = 150 + Math.sin(q * 6) * 4; w.globalAlpha = .22 * k * Math.sin(q * Math.PI); w.fillStyle = '#9fd6ff'; w.beginPath(); w.ellipse(x, y, 120, 22, 0, 0, Math.PI * 2); w.fill(); w.beginPath(); w.moveTo(x + 110, y); w.lineTo(x + 170, y - 22); w.lineTo(x + 160, y + 2); w.lineTo(x + 172, y + 24); w.closePath(); w.fill(); }
    w.restore();
  }
  // mist along the floor, pyro at the aisle, the hall's light coming up and down
  entranceFx(dt) {
    const e = this.ent, E = e.E, f = e.f, ar = this.m.arena, fx = this.fx, A = this.game.audio;
    e.t += dt;
    e.k = Math.min(1, e.k + dt * 1.6);
    if (e.musicAt && e.t >= e.musicAt) { e.musicAt = 0; A.music(E.theme); }
    for (const q of e.queue) if (!q.done && e.t >= q.at) { q.done = true; q.fn(); }
    if (E.fog && e.fog >= 0 && e.t > .2) { e.fog += dt; if (e.fog > .07) { e.fog = 0; const x = (f.hidden ? (f.x > ar.mid ? ar.x1 - 30 : ar.x0 + 30) : f.x) + (Math.random() - .5) * 120; fx.smoke(x, ar.floorY - 4, E.fogCol || '#8a84b8', 2); } }
    // each officer's own particles while they walk
    if (E.fx && !f.hidden && e.walk) {
      e.fxT = (e.fxT || 0) + dt;
      if (E.fx === 'jelly' && e.fxT > .09) { e.fxT = 0; fx.spark(f.x + (Math.random() - .5) * 70, f.y - Math.random() * 80, .25, Math.random() < .5 ? '#c9b6ff' : '#7fe8ff', -Math.PI / 2); }
      if (E.fx === 'green' && e.fxT > .12) { e.fxT = 0; fx.smoke(f.x + (Math.random() - .5) * 60, ar.floorY - 2, '#1f3a2a', 2); }
      if (E.fx === 'metal' && e.fxT > .55) { e.fxT = 0; A.sfx('clang', { p: .35, pitch: .7 }); fx.spark(f.x, ar.floorY - 6, .6, '#ffb08a', -Math.PI / 2); }
      if (E.fx === 'shark' && e.fxT > .1) { e.fxT = 0; fx.spark(f.x - f.face * 20, ar.floorY - 4, .4, '#e6f2ff', -Math.PI / 2 - f.face * .6); }
      if (E.fx === 'ink' && e.fxT > .08) { e.fxT = 0; fx.smoke(f.x + (Math.random() - .5) * 90, ar.floorY - 6, '#14102a', 2); }
    }
    if (e.flameT >= 0 && e.flameT < (E.flames > 1 ? 2.4 : 1.4)) {
      e.flameT += dt;
      if (Math.floor(e.flameT * 8) !== Math.floor((e.flameT - dt) * 8)) {
        const right = f.x > ar.mid, x0 = right ? ar.x1 - 24 : ar.x0 + 24, x1 = right ? ar.ropeR + ar.apron + 30 : ar.ropeL - ar.apron - 30;
        const FC = E.flameCol, col = FC ? (Array.isArray(FC) ? FC[(e.flameN = (e.flameN || 0) + 1) % FC.length] : FC) : E.tier === 'king' || E.tier === 'officer' ? '#bfe6ff' : '#ffb347';
        for (const x of E.flames > 1 ? [x0, (x0 + x1) / 2, x1] : [x0, x1]) { fx.spark(x, ar.floorY - 10, E.flames > 1 ? 1.6 : 1, col, -Math.PI / 2); fx.spark(x, ar.floorY - 40, .8, '#ffffff', -Math.PI / 2); }
      }
    }
  }
  drawCameos(w, cam) {
    const E = this.m.events, ar = this.m.arena;
    for (const c of [...this.cameoActors.keys()]) if (!E.cameos.includes(c)) this.cameoActors.delete(c);
    if (!E.cameos.length) return;
    if (!this.cbc) { this.cbc = new BodyCanvas(); this.cbc.setLight({ rim: this.m.arenaDef.rim, light: this.m.arenaDef.light }); this.ctmp = new Joints(); }
    for (const c of E.cameos) {
      let a = this.cameoActors.get(c);
      if (!a) { a = new Actor(c.look, { x: c.x, face: c.face, stance: c.stance, y: ar.floorY - FLOOR }); this.cameoActors.set(c, a); }
      a.x = c.x; a.vx = c.vx; a.face = c.face;
      a.stance = c.act === 'cheer' ? 'cheer' : c.act === 'windup' ? 'hawk' : c.act === 'watch' || c.act === 'escort' ? 'arms' : c.stance;
      if (c.say && c.act !== 'cheer' && c.act !== 'windup') a.talkT = Math.max(a.talkT, .15);
      a.pose(this.lastDt);
      const bc = this.cbc, tmp = this.ctmp;
      tmp.copy(a.joints); for (let i = 0; i < JN; i++) tmp.p[i * 2] -= cam;
      w.globalAlpha = .35; rect(w, '#04030a', Math.round(tmp.x(0) - 12), Math.round(a.y0) - 1, 24, 3); w.globalAlpha = 1;
      bc.begin(tmp.x(0), tmp.y(0) - 4);
      drawBody(bc, tmp, a.dims, a.look, { expr: c.act === 'windup' || c.act === 'distract' || c.act === 'cheer' ? 'shout' : a.faceExpr, hand: 'open', tails: null, cape: !!a.look.capeAlways });
      bc.finish(); bc.drawTo(w);
      if (c.act === 'windup') drawChairAt(w, tmp.x(J.hN), tmp.y(J.hN) - 30, -.4 * c.face, c.face, 0);
    }
  }
  drawBubbles(u, cam) {
    for (const s of this.says) {   // lines said in the ring
      const f = s.f; if (!f || f.hidden) continue;
      const a = Math.min(1, s.t * 4, (s.life - s.t) * 3), x = Math.round(f.x - cam), hy = Math.round(f.joints.y(J.head)) - 40;
      const tw = textWidth(s.text, 11), bw = tw + 12, bx = clamp(Math.round(x - bw / 2), 4, VIEW_W - bw - 4);
      u.globalAlpha = Math.max(0, a);
      rect(u, '#05060f', bx - 1, hy - 1, bw + 2, 18); rect(u, '#f6f2e6', bx, hy, bw, 16); rect(u, '#05060f', x - 3, hy + 16, 7, 4); rect(u, '#f6f2e6', x - 2, hy + 16, 5, 3);
      drawText(u, s.text, bx + 6, hy + 2, { size: 11, color: '#141a36' }); drawText(u, f.name, bx + 2, hy - 12, { size: 11, color: f.char.color || '#ffd65a', outline: '#05060f' });
      u.globalAlpha = 1;
    }
    for (const c of this.m.events.cameos) {
      const a = this.cameoActors.get(c);
      if (!a) continue;
      const esc = c.who === 'escort' ? this.m.events.cameos.filter(o => o.who === 'escort').indexOf(c) : 0;
      const x = Math.round(c.x - cam), hy = Math.round(a.joints.y(J.head)) - 24 - esc * 13;
      drawText(u, c.name, x, hy, { size: 11, align: 'c', color: c.who === 'boss' ? '#ffd65a' : c.who === 'escort' ? '#c9d4ff' : '#ff8fc4', outline: '#05060f' });
      if (!c.say) continue;
      const tw = textWidth(c.say.text, 11), bw = tw + 12, bx = clamp(Math.round(x - bw / 2), 4, VIEW_W - bw - 4), by = hy - 24;
      rect(u, '#05060f', bx - 1, by - 1, bw + 2, 18); rect(u, '#f6f2e6', bx, by, bw, 16);
      rect(u, '#05060f', x - 3, by + 16, 7, 4); rect(u, '#f6f2e6', x - 2, by + 16, 5, 3);
      drawText(u, c.say.text, bx + 6, by + 2, { size: 11, color: '#141a36' });
    }
  }
  drawPause(u) {
    fade(u, .55);
    panel(u, 210, 70, 220, 220, { accent: '#ffd65a' });
    drawText(u, '일시정지', 320, 80, { align: 'c', color: '#ffd65a', bold: true });
    menuList(u, this.pauseItems(), this.sel, 228, 108, { w: 184, lh: 19 });
    drawText(u, '←→ 값 바꾸기  Enter 선택  Esc 닫기', 320, 272, { size: 11, align: 'c', color: UI.dim });
  }
  drawResult(u) {
    const m = this.m, r = m.result, h = this.human;
    fade(u, .62);
    const win = h && r && r.winner && r.team === h.team;
    panel(u, 130, 40, 380, 270, { accent: win ? '#ffd65a' : '#ff5b5b' });
    drawText(u, r.draw ? '무승부' : !h ? '경기 종료' : win ? '승리!' : '패배', 320, 52, { scale: 2, align: 'c', color: r.draw ? '#c9d4ff' : win || !h ? '#ffd65a' : '#ff5b5b', bold: true, outline: '#05060f' });
    drawText(u, `${HOW[r.how] || (r.forfeit ? '기권' : r.how || '')} · 경기 시간 ${fmtTime(m.clock)}`, 320, 84, { size: 11, align: 'c', color: UI.dim });
    if (r.finishBy) drawText(u, r.finishBy === 'finisher' ? '피니셔로 마무리! (보너스)' : '레슬링 기술로 마무리! (보너스)', 320, 96, { size: 11, align: 'c', color: '#ffd65a' });
    if (r.score) drawText(u, `폴 스코어 ${r.score[0] || 0} : ${r.score[1] || 0}`, 480, 66, { size: 11, align: 'r', color: '#ffd65a' });
    if (r.winner) { u.fillStyle = '#05060f'; drawPortrait(u, r.winner.look, 'happy', 150, 104, 44, { px: 2, dy: 6 }); drawText(u, josa(r.winner.name, '이/가') + ' 이겼다', 204, 108, { color: '#ffffff' }); drawText(u, r.winner.char.lines.win, 204, 126, { size: 11, color: r.winner.char.color }); }
    if (h) {
      const S = m.summary()[h.idx];
      const rows = [['준 피해', S.dmgDealt.toFixed(0)], ['받은 피해', S.dmgTaken.toFixed(0)], ['다운 시킨 횟수', String(m.fighters.filter(f => f.isFoe(h)).reduce((s, f) => s + f.downs, 0))], ['다운 당한 횟수', String(S.downs)], ['사용한 기술 종류', String(S.moves)], ['반격·역전', String(S.counters)], ['패리', String(S.perfects)]];
      rows.forEach(([k, v], i) => { drawText(u, k, 160, 162 + i * 16, { size: 11, color: UI.dim }); drawText(u, v, 480, 162 + i * 16, { size: 11, align: 'r', color: '#ffffff' }); });
    }
    prompt(u, [this.game.input.label('confirm')], '계속', 320, 290, { align: 'c' });
  }
  drawDebug(g, cam) {
    const m = this.m;
    for (const f of m.fighters) {
      if (f.gone) continue;
      const hb = m.combat.hurtbox(f);
      g.strokeStyle = '#6be38a'; g.lineWidth = 1; g.strokeRect(Math.round(hb.x0 - cam) + .5, Math.round(hb.y0) + .5, Math.round(hb.x1 - hb.x0), Math.round(hb.y1 - hb.y0));
      const a = m.combat.hitbox(f);
      if (a) { g.strokeStyle = '#ff5b5b'; g.strokeRect(Math.round(a.x0 - cam) + .5, Math.round(a.y0) + .5, Math.round(a.x1 - a.x0), Math.round(a.y1 - a.y0)); }
      const x = Math.round(f.x - cam), y = Math.round(hb.y0 - 34);
      drawText(g, `${f.st}${f.hsKind && f.st === 'HITSTUN' ? ':' + f.hsKind : ''}`, x, y, { size: 11, align: 'c', color: '#ffffff', outline: '#05060f' });
      drawText(g, `HP${f.hp.toFixed(0)} ST${Math.max(0, f.stun).toFixed(0)} v${f.vx.toFixed(0)},${f.vy.toFixed(0)}`, x, y + 11, { size: 11, align: 'c', color: '#ffd65a', outline: '#05060f' });
      if (f.ai) drawText(g, `AI:${f.ai.note}`, x, y + 22, { size: 11, align: 'c', color: '#7fe0ff', outline: '#05060f' });
      rect(g, '#ff5fa2', x, Math.round(f.y), 1, 1);
    }
    drawText(g, `fps ${this.game.fps.toFixed(0)}  links ${m.links.length}  hype ${m.hype.toFixed(0)}  slow ${m.slowK.toFixed(2)}`, 6, 320, { size: 11, color: '#ffffff', outline: '#05060f' });
  }
}
export const matchHow = HOW;
export const balanceRef = B;
