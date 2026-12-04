// 백 관장's basics: a practice match in the gym ring with one goal at a time. Each step listens to match events
// (or polls the state) and moves on when the player has actually done the thing. Esc offers skipping.
import { VIEW_W, pick } from '../core/util.js';
import { drawText, wrapText } from '../render/pixelfont.js';
import { panel, gauge, prompt } from '../render/ui.js';
import { rect } from '../render/painter.js';
import { drawPortrait } from '../render/head.js';
import { UI } from '../render/palette.js';
import { LOOKS } from '../data/looks.js';
import { BALANCE as B } from '../data/balance.js';

const fresh = v => { v.hp = v.maxHp; v.stun = v.maxStun; };
// every step starts from the middle of the ring, both on their feet, nothing held, no pin, no count (2026-12-04: a foe sent
// over the top rope used to start the next step out there)
function place(m, h, v, gap = 90) {
  if (m.pin) m.breakPin('tut');
  for (const L of m.links.slice()) { if (L.kind === 'hold') m.grapple.breakLink(L, 'tut'); else m.wrestle.unlink(L); }
  for (const f of [h, v]) {
    f.dropRag(); f.atk = null; f.climb = null; f.side = 'in'; f.y = m.arena.matY; f.vx = f.vy = 0; f.ground = true; f.inv = 0;
    f.boost = 0; f.running = false; f.dash = false; f.outCount = 0; f.follow = null; f.strongDown = false; f.set('IDLE', { force: true });
  }
  h.x = m.arena.mid - gap / 2 - 20; v.x = h.x + gap; h.face = 1; v.face = -1;
  m.tutCount = false; m.rules.ringOut = 'none';   // (the practice's own: no count outside)
}
// flat on his back where he stands, and he stays down (the pin steps)
function floor(m, v, t = 30) {
  v.downTime = t; v.downClock = 0; v.postMove = false; v.strongDown = true; v.stun = Math.min(v.stun, 1);
  v.dropRag(); v.atk = null; v.lieClip = 'downSup'; v.set('DOWN', { force: true }); m.anim.freezeBlend(v, .2);
}
const airHit = (e, h) => e.a === h && e.d && e.d.air && !e.d.dive && !e.d.auxGrab;
export const CHAPTERS = ['움직임', '공중 공격', '타격과 방어', '잡기와 기술', '링 활용', '이기는 법', '피니셔'];
// 2026-12-04: seven chapters of what every match needs; the rest (연계·시너지, 잡은 채 Space, I 상황 기술, Tab) 백 관장 tells
// when it first comes up in the career (world/coach.js)
export const TUTORIAL = [
  // ---- 1 움직임
  { ch: 0, say: '좋아, 링에 올라왔군. 먼저 몸부터 풀자. {y}A{/}·{y}D{/}로 좌우로 움직여 봐.', goal: '좌우로 움직이기', need: 1.5,
    check: (m, h, v, T, dt) => (Math.abs(h.vx) > 40 ? dt : 0) },
  { ch: 0, say: '같은 방향을 {y}두 번 빠르게{/} 누르고 그대로 꾹 누르고 있으면 {y}돌진{/}이다. 돌진해서 로프에 몸을 튕겨 봐!', goal: '돌진해서 로프에 튕기기', need: 1,
    on: { rope: (e, h) => e.f === h } },
  { ch: 0, say: '{y}W{/}는 점프다. 두 번 뛰어 봐. 링 바닥이 꺼지진 않으니 걱정 말고.', goal: '점프 두 번', need: 2,
    on: { jump: (e, h) => e.f === h } },
  // ---- 2 공중 공격
  { ch: 1, say: '도현아, 신입 상대 좀 해 줘라! …공중에서도 때릴 수 있다. {y}W{/}로 뛰어올라 {y}J{/}! {y}드롭킥{/}이다. 도현이한테 맞혀 봐.', goal: '점프 J로 드롭킥 맞히기', need: 1,
    setup: (m, h, v) => { v.ai.behavior = 'idle'; },
    on: { hit: airHit } },
  { ch: 1, say: '로프에 튕겨 나온 직후에 뛰면 더 높이, 더 세게 날아간다. 돌진해서 로프 반동 → 바로 {y}W{/} → {y}J{/}! {y}반동 드롭킥{/}이다.', goal: '로프 반동 뒤 점프 J 맞히기', need: 1,
    setup: (m, h, v) => { v.ai.behavior = 'idle'; },
    on: { hit: (e, h) => airHit(e, h) && (h.jumpBoost || 1) >= B.moveRopeHit - 1e-6 } },
  { ch: 1, say: '달리는 중에 {y}J{/}는 {y}달리기 공격{/}이다. 돌진하다가 상대 앞에서 그대로 {y}J{/}!', goal: '달리며 J 맞히기', need: 1,
    setup: (m, h, v) => { v.ai.behavior = 'idle'; },
    on: { hit: (e, h) => e.a === h && e.d && !!e.d.run } },
  // ---- 3 타격과 방어
  { ch: 2, say: '{y}J{/}를 연타하면 3단 콤보야. 3연타를 끝까지 맞혀 봐.', goal: 'J 3연타 맞히기', need: 1, gap: 60,
    setup: (m, h, v) => { v.ai.behavior = 'idle'; },
    on: { hit: (e, h) => e.a === h && e.combo >= 3 }, check: (m, h, v) => { if (v.stun < v.maxStun * .4) v.stun = v.maxStun; return 0; } },
  { ch: 2, say: '이번엔 도현이가 때린다. {y}S{/}를 누르고 막아. 맞는 바로 그 순간에 누르면 {y}패리{/}야. 상대가 휘청하지!', goal: '막기 2번 (패리는 2번으로 쳐 준다)', need: 2,
    setup: (m, h, v) => { v.ai.behavior = 'attack'; v.ctrl = 'dummy'; },
    on: { block: (e, h) => (e.v === h ? 1 : 0), parry: (e, h) => (e.v === h ? 2 : 0) } },
  { ch: 2, say: '{y}L{/}은 회피다. 공격이 날아오는 순간 누르면 피하면서 그대로 던져 버리지. 한 번 피해 봐.', goal: '공격 피하기 또는 반격', need: 1,
    setup: (m, h, v) => { v.ai.behavior = 'attack'; },
    on: { dodge: (e, h) => e.f === h, counter: (e, h) => e.f === h } },
  // ---- 4 잡기와 기술
  { ch: 3, say: '계속 때려서 노란 {y}기절 저항{/} 줄을 다 깎으면 상대가 쓰러진다. 쓰러진 상대에게 다가가 {y}K{/}로 잡아!', goal: '쓰러뜨리고 K로 잡기', need: 1, gap: 60,
    setup: (m, h, v) => { v.ai.behavior = 'idle'; v.stun = v.maxStun * .35; },
    on: { grab: (e, h) => e.a === h } },
  { ch: 3, keep: true, say: '잡은 다음 {y}K{/}만 누르면 기본기, {y}→+K{/}·{y}←+K{/}·{y}W+K{/}·{y}S+K{/}마다 기술이 다르다. 레슬링 기술을 두 번 걸어 봐.', goal: '레슬링 기술 2번', need: 2,
    setup: (m, h, v) => { m.practice.stunLock = true; },
    on: { moveStart: (e, h) => e.a === h && !e.fin } },
  { ch: 3, say: '{y}조르기{/}는 누운 상대를 꺾어 체력과 기절 저항을 깎는 기술이다. 잡고 {y}K{/}로 백브레이커, 끝나는 순간 {y}K{/}를 한 번 더 누르면 {y}등 꺾기 조르기{/}! 오늘만 백브레이커를 빌려주지.', goal: '백브레이커 뒤 K로 조르기 걸기', need: 1, gap: 60,
    setup: (m, h, v, T) => { m.practice.stunLock = true; T.moves0 = h.moves; h.moves = JSON.parse(JSON.stringify(h.moves)); h.moves.front.n = 'backbreaker'; },
    on: { moveStart: (e, h) => e.a === h && !!e.mv.sub } },
  { ch: 3, say: '거꾸로 조르기에 걸리면 {y}J{/}를 연타해서 빠져나와야 한다. 체력이 많이 남았을수록 빨리 풀린다. 센 놈한테 잡히면 눌러야 할 키가 {y}K{/}·{y}L{/}로 갑자기 바뀌니, 머리 위 키를 잘 봐라! 도현아, 걸어 봐라!', goal: '연타로 조르기 풀기', need: 1, gap: 50,
    setup: (m, h, v, T) => { fresh(h); T.subT = .8; },
    check: (m, h, v, T, dt) => {   // 도현 puts the hold on again until the player breaks out
      if (h.link || v.link || !h.alive || !v.alive) return 0;
      T.subT -= dt;
      if (T.subT <= 0) { T.subT = 1.4; h.set('DOWN', { force: true }); h.lieClip = 'downProne'; m.wrestle.start(v, h, 'backStretch', { noReverse: true }); }
      return 0;
    },
    on: { subEscape: (e, h) => e.v === h } },
  // ---- 5 링 활용
  { ch: 4, say: '이제 하늘을 날아 보자. 로프 끝 코너 앞에서 {y}W{/}로 올라가. 위에서 {y}A·D{/}로 방향을 고르고 {y}J{/}로 다이빙!', goal: '코너에서 다이빙', need: 1,
    setup: (m, h, v) => { m.practice.stunLock = true; v.ai.behavior = 'idle'; },
    on: { dive: (e, h) => e.f === h } },
  { ch: 4, say: '링 밖으로 나갈 땐 로프 앞에서 {y}S{/}를 누른 채 로프 쪽 방향키. 돌아올 땐 링 옆에서 {y}W{/}. 나갔다 들어와 봐!', goal: '링 밖으로 나갔다가 다시 들어오기', need: 2,
    setup: (m, h, v, T) => { T.outStage = 0; v.ai.behavior = 'idle'; },
    check: (m, h, v, T) => {
      if (T.outStage === 0 && h.side === 'out' && h.st !== 'EXIT_RING') { T.outStage = 1; return 1; }
      if (T.outStage === 1 && h.side === 'in' && h.st !== 'ENTER_RING') { T.outStage = 2; return 1; }
      return 0;
    } },
  // ---- 6 이기는 법
  { ch: 5, say: '경기는 {y}핀폴 3카운트{/}로 이긴다. 쓰러진 상대 옆에서 {y}S{/}! …그런데 체력이 많이 남은 놈은 금방 빠져나온다. 한번 걸어 봐.', goal: '핀폴 걸기 (빠져나가는 걸 보자)', need: 1, gap: 70,
    setup: (m, h, v, T) => { v.ai.behavior = 'idle'; floor(m, v); T.kicked = 0; },
    check: (m, h, v, T, dt) => { T.downT = keepDown(m, v, T.downT, dt); return 0; },
    on: { count: (e, h, v, m) => { if (e.pin && e.a === h && m.pin) m.pin.kick = m.pin.need; return false; }, kickout: (e, h) => e.a === h } },
  { ch: 5, say: '봤지? 그래서 먼저 때리고 기술을 걸어 {y}체력{/}을 깎아야 한다. 오늘은 내가 깎아 놨다. 이번엔 3카운트까지!', goal: '체력을 깎은 상대에게 3카운트', need: 1, gap: 70,
    setup: (m, h, v) => { v.ai.behavior = 'idle'; v.hp = v.maxHp * .2; floor(m, v); },
    check: (m, h, v, T, dt) => { if (m.pin && m.pin.a === h) m.pin.kick = 0; v.hp = Math.min(v.hp, v.maxHp * .2); T.downT = keepDown(m, v, T.downT, dt); return 0; },
    on: { count: (e, h) => e.pin && e.a === h && e.n >= 3 } },
  { ch: 5, say: '링 밖에 있으면 심판이 {y}카운트{/}를 센다. {y}10{/}이 되면 그대로 {y}패배{/}다! 밖으로 나가서 카운트 {y}5{/}까지 들은 다음 링 안으로 돌아와.', goal: '링 밖 카운트 5까지 버티고 돌아오기', need: 2,
    setup: (m, h, v, T) => { T.outStage = 0; v.ai.behavior = 'idle'; m.tutCount = true; m.rules.ringOut = 'count'; },
    check: (m, h, v, T) => {
      h.outCount = Math.min(h.outCount, 8);   // never a count out here
      if (T.outStage === 1 && h.side === 'in' && h.st !== 'ENTER_RING') { T.outStage = 2; return 1; }
      return 0;
    },
    on: { count: (e, h, v, m, T) => { if (e.out && e.f === h && e.n >= 5 && T.outStage === 0) { T.outStage = 1; return true; } return false; } } },
  // ---- 7 피니셔
  { ch: 6, say: '마지막이다. 게이지가 가득 차면 {y}Space{/}로 {y}피니셔{/}! 이번만 공짜로 채워 주지.', goal: '피니셔 쓰기', need: 1,
    setup: (m, h, v) => { h.fin = B.finMax; v.ai.behavior = 'idle'; },
    check: (m, h) => { if (h.fin < B.finMax && !h.finPhase && h.st !== 'FINISHER') h.fin = B.finMax; return 0; },
    on: { finisherStart: (e, h) => e.f === h } },
];
// the pin steps: he stays down until pinned; got up somehow (a stray hit), he is put down again a moment later
function keepDown(m, v, t = 0, dt) {
  if (m.pin) return 0;
  if (v.st === 'DOWN') { v.downClock = 0; return 0; }
  if (v.link || v.st === 'PINNED') return 0;
  t += dt; if (t > 1) { floor(m, v); return 0; }
  return t;
}
const EVENTS = ['rope', 'jump', 'hit', 'block', 'parry', 'dodge', 'counter', 'grab', 'moveStart', 'count', 'kickout', 'dive', 'finisherStart', 'subEscape'];
const chapterSteps = ch => TUTORIAL.filter(s => s.ch === ch).length;

export class Tutorial {
  constructor(scene) {
    this.s = scene; this.m = scene.m; this.i = -1; this.n = 0; this.doneT = 0; this.t = 0; this.text = ''; this.finished = false; this.endT = 0;
    for (const k of EVENTS) this.m.on(k, e => this.event(k, e));
    this.begin(0);
  }
  get h() { return this.m.human; }
  get v() { return this.m.fighters.find(f => f !== this.h); }
  get step() { return TUTORIAL[this.i]; }
  begin(i) {
    const prev = this.step;
    this.i = i; this.n = 0; this.doneT = 0;
    const st = this.step, m = this.m, h = this.h, v = this.v;
    if (this.moves0) { h.moves = this.moves0; this.moves0 = null; }   // the backbreaker was lent for one step
    if (!st) { m.practice.stunLock = false; m.tutCount = false; m.rules.ringOut = 'none'; this.text = '합격이다! 이 정도면 링에 올라도 창피하진 않겠군. 연계나 시너지, 상황 기술 같은 건 네가 처음 마주칠 때 내가 찾아가서 알려 주마.'; this.endT = 3.2; this.s.game.audio.sfx('good'); return; }
    if (!prev || prev.ch !== st.ch) this.chT = 2.4;
    this.text = st.say;
    if (!st.keep || !(h.link || v.link)) {
      m.practice.stunLock = false; v.ai.behavior = 'idle';
      place(m, h, v, st.gap || 90); fresh(h); fresh(v);
    }
    if (st.setup) st.setup(m, h, v, this);
    this.s.game.audio.sfx('ui');
  }
  event(k, e) {
    const st = this.step;
    if (!st || this.doneT > 0 || !st.on || !st.on[k]) return;
    const r = st.on[k](e, this.h, this.v, this.m, this);
    if (r) this.progress(r === true ? 1 : r);
  }
  progress(k) {
    const st = this.step;
    this.n = Math.min(st.need, this.n + k);
    if (this.n >= st.need) { this.doneT = 1.4; this.text = pick(['좋아! 바로 그거야.', '그렇지! 몸이 기억하는군.', '훌륭해. 다음으로 가자.', '오, 제법인데?']); this.s.game.audio.sfx('good'); }
  }
  skip() { if (this.step) this.begin(this.i + 1); }
  skipChapter() { const st = this.step; if (!st) return; let j = this.i + 1; while (TUTORIAL[j] && TUTORIAL[j].ch === st.ch) j++; this.begin(j); }
  update(dt) {
    this.t += dt; if (this.chT > 0) this.chT -= dt;
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0 && !this.finished) { this.finished = true; this.s.tutorialDone(true); } return; }
    const st = this.step;
    if (!st) return;
    if (st.check && this.doneT <= 0) { const r = st.check(this.m, this.h, this.v, this, dt); if (r) this.progress(r === true ? 1 : r); }
    if (this.doneT > 0) { this.doneT -= dt; if (this.doneT <= 0) this.begin(this.i + 1); }
  }
  // 2026-12-03: a strip at the bottom, above the key prompts (it sat in the middle of the screen and hid the corner,
  // the jumps and the dives); a body behind it shows through
  draw(u, cam = 0) {
    const st = this.step, x = 4, w = VIEW_W - 8, lines = wrapText(this.text, w - 58, 11).slice(0, 3);
    const h = Math.max(50, 18 + lines.length * 13 + (st && this.doneT <= 0 ? 14 : 2)), y = 318 - h;   // never shorter than the portrait
    const behind = this.s.m.fighters.some(f => f.alive && !f.hidden && f.x - cam > x - 20 && f.x - cam < x + w + 20 && f.y > y + 6 && f.y - f.h < y + h);
    u.save(); u.globalAlpha = behind ? .42 : 1;
    panel(u, x, y, w, h, { accent: '#ff8a2b', bg: '#0e1330', alpha: .9 });
    rect(u, '#05060f', x + 5, y + 5, 42, 42); rect(u, '#1b2450', x + 6, y + 6, 40, 40);
    drawPortrait(u, LOOKS.trainer, this.doneT > 0 || this.endT > 0 ? 'happy' : 'neutral', x + 6, y + 6, 40, { px: 2, dy: 4 });
    drawText(u, '백 관장', x + 54, y + 3, { size: 11, color: '#ff8a2b' });
    if (st) { const k = TUTORIAL.slice(0, this.i).filter(s => s.ch === st.ch).length + 1; drawText(u, `${st.ch + 1}/${CHAPTERS.length}장 ${CHAPTERS[st.ch]} · ${k}/${chapterSteps(st.ch)} · ${this.s.game.input.label('pause')} 건너뛰기`, x + w - 8, y + 3, { size: 11, align: 'r', color: UI.dim }); }
    lines.forEach((l, k) => drawText(u, l, x + 54, y + 16 + k * 13, { size: 11, color: '#eef2ff' }));
    if (st && this.doneT <= 0) {
      drawText(u, '목표: ' + st.goal, x + 54, y + 17 + lines.length * 13, { size: 11, color: '#ffd65a' });
      gauge(u, x + w - 128, y + 20 + lines.length * 13, 120, 5, this.n / st.need, 'fin', { col: '#6be38a' });
    }
    u.restore();
    if (st && this.chT > 0) {   // the chapter's name, up top for a moment
      const a = Math.min(1, (2.4 - this.chT) * 4, this.chT * 2), bw = 260, bx = (VIEW_W - bw) / 2;
      u.save(); u.globalAlpha = Math.max(0, a);
      panel(u, bx, 46, bw, 44, { accent: '#ff8a2b', bg: '#0e1330', alpha: .92 });
      drawText(u, `기초 훈련 ${st.ch + 1}장`, VIEW_W / 2, 52, { size: 11, align: 'c', color: '#ff8a2b' });
      drawText(u, CHAPTERS[st.ch], VIEW_W / 2, 66, { align: 'c', color: '#ffffff', bold: true });
      u.restore();
    }
  }
}

// Asked once right after a new wrestler is made: take the basics or skip them.
export class TutorialOffer {
  constructor(game, onYes, onNo) { this.game = game; this.onYes = onYes; this.onNo = onNo; this.sel = 0; this.t = 0; game.audio.music('gym'); }
  update(dt) {
    this.t += dt;
    const inp = this.game.input, A = this.game.audio;
    if (inp.pressed('up') || inp.pressed('down') || inp.pressed('left') || inp.pressed('right')) { this.sel ^= 1; A.sfx('ui'); }
    if (this.t > .3 && inp.menuPressed('confirm')) { A.sfx('ok'); (this.sel === 0 ? this.onYes : this.onNo)(); }
    else if (this.t > .3 && inp.menuPressed('cancel')) { A.sfx('back'); this.onNo(); }
  }
  draw(w, u) {
    rect(w, '#0b0f22', 0, 0, VIEW_W, 360);
    u.clearRect(0, 0, VIEW_W, 360);
    panel(u, 110, 70, 420, 220, { accent: '#ff8a2b' });
    rect(u, '#05060f', 128, 92, 82, 82); rect(u, '#1b2450', 129, 93, 80, 80);
    drawPortrait(u, LOOKS.trainer, 'neutral', 129, 93, 80, { px: 3, dy: 10 });
    drawText(u, '백 관장', 222, 92, { color: '#ff8a2b', bold: true });
    wrapText('링에 오르기 전에 기초부터 배우고 가라. 움직임부터 이기는 법, 피니셔까지 7장. 5분이면 된다. 나머지는 실전에서 처음 마주칠 때 내가 알려 주마.', 290, 11).forEach((l, i) => drawText(u, l, 222, 114 + i * 15, { size: 11, color: '#eef2ff' }));
    ['기초 훈련 받기 (추천)', '건너뛰기 (훈련장 관장에게 나중에 받을 수 있다)'].forEach((t, i) => { const on = this.sel === i, y = 200 + i * 26; rect(u, on ? '#3a2a1a' : '#141a36', 140, y, 360, 22); if (on) rect(u, '#ff8a2b', 140, y, 2, 22); drawText(u, (on ? '▶ ' : '  ') + t, 150, y + 5, { size: 11, color: on ? '#ffffff' : UI.dim }); });
    prompt(u, ['↑↓'], '고르기', 250, 262, {}); prompt(u, ['Enter'], '결정', 330, 262, {});
  }
}
