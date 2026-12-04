// 서도현's scenes (2026-12-03): the challenge in the lobby, the words before the bell, what he says after a chapter, and
// the short scenes between chapters — the night gym (he practises your finisher), his one hand in a BLACK ROPE raid, the
// handshake at the end. The rules are in rivalStory.js; this file only talks.
import { SYNERGY } from '../data/synergy.js';
import { FINISHERS } from '../data/moves.js';
import { habitKind, habitName } from '../data/habits.js';
import { fmtMoney, josa, pick } from '../core/util.js';
import { RV, rvState, topHabit } from './rivalStory.js';

const DH = 'dohyun';
const say = (text, expr) => ({ who: DH, text, expr });
const prev = R => (R.last && R.last.key !== 'again' && R.last.key !== 'final' ? R.last.res : null);

// ---- the challenge in the lobby: why tonight, where, under what rule, what is on it
function callLines(c, R) {
  const d = c.d, C = R.rv, me = d.name, last = prev(rvState(d)), L = [];
  if (last === 'w') L.push(say('지난번 빚, 오늘 갚으러 왔다.', 'fierce'));
  else if (last === 'l') L.push(say('지난번 결과는 기억하지? 순서는 그대로다.', 'smug'));
  switch (C.key) {
    case 'pier': L.push(say(`어이, ${me}. 3개월 늦게 들어온 신인이 요즘 시끄럽더라.`), say('부둣가 특설 링에서 한 판. 누가 먼저 올라가는지 오늘 정하자. 순서는 지켜야지.', 'fierce')); break;
    case 'gym': L.push(say('백 관장님이 공개 스파링을 열자더라. 체육관 사람들 다 보는 앞에서.'), say('심판은 관장님이 직접 본다. 핀으로만 끝나. …도망칠 생각은 마.', 'fierce')); break;
    case 'main': L.push(say('이번엔 항구 체육관 메인 이벤트다. 3판 2선승.'), say('이기는 쪽이 랭킹에서 위로 간다. 핑계 못 대게 정식으로 하자.', 'fierce')); break;
    case 'ladder': L.push(...{
      ticket: [say('링 위에 사다리를 세우고, 꼭대기에 계약서를 걸자.'), say('항구 챔피언십 결승 직행 계약서다. 먼저 떼는 쪽이 결승으로 간다.', 'fierce')],
      seat: [say('출전권 땄다며. 결승 맞상대 자리… 그건 내가 가져간다.'), say('사다리 꼭대기의 계약서, 먼저 떼는 쪽이 결승에서 그 자리에 선다.', 'fierce')],
      shot: [say('벨트는 다른 놈 허리에 있지만, 1위 자리는 아직 정해지지 않았어.'), say('사다리 위 계약서를 떼는 쪽이 랭킹 1위다.', 'fierce')],
      belt: [say('챔피언님. 도전권을 걸자. 사다리 꼭대기에.'), say('내가 떼면, 마지막 장엔 그 벨트가 걸린다.', 'fierce')],
    }[C.v || 'ticket']); break;
    case 'knot': L.push(...(C.v === 'belt' ? [say('벨트는 내 허리에 있다. 가져가고 싶으면 와.'), say(`마지막 장이다. ${C.place}에서 기다리지.`, 'fierce')]
      : C.v === 'defense' ? [say('사다리에서 딴 도전권, 쓰러 왔다.'), say('마지막 장. 그 벨트 걸고 붙자.', 'fierce')]
      : [say('결승에서 만날 줄 알았는데… 길이 엇갈렸군.'), say('그래도 매듭은 지어야지. 오늘 밤 부둣가에서. 장외 카운트 없이, 끝날 때까지.', 'fierce')])); break;
    default: L.push(say(pick(['오랜만이다. 몸이 근질근질해서.', '이야기는 끝났어도 승부는 안 끝났지.', '전적표가 심심해 보이더라.'])), say(`${C.rule}. 전적은 계속 쌓인다.`, 'fierce'));
  }
  const hn = R.habit && habitName(R.habit);
  if (hn) L.push(say(`그리고 네 ${hn}… 요즘 그것만 쓰더라. 연구 좀 했지.`, 'smug'));
  return L;
}
export function rivalCallCine(W, R) {
  const c = W.c, d = c.d, x = W.player.x, C = R.rv;
  let accepted = null;
  const steps = [{ bars: 1 }, { music: 'rival' }, { spawn: DH, x: x - 240, face: 1 }, { walk: DH, to: x - 48, speed: 170 }, { face: 'me', dir: DH },
    { say: [...callLines(c, R),
      { prompt: `라이벌전 ${R.rival}차 · 서도현과 1대1 · ${C.place} · ${C.rule}` + (C.stake ? ` · 걸린 것: ${C.stake}` : ''), choice: [
        { label: `도전을 받아들인다 (${fmtMoney(R.reward)} · 명성 +${R.fame})`, act: () => { accepted = c.accept(R); } },
        { label: `도전을 거절한다 (명성 -${RV.decline})`, act: () => { const loss = c.declineRival(); W.toast(`라이벌 도전 거절 · 명성 -${loss} · 서도현은 ${RV.retry}일 뒤 다시 온다`, '#ff8a8a'); } },
      ] },
    ] },
    { when: () => !!accepted, say: [say(C.key === 'gym' ? '체육관에서 보자. 관장님 기다리게 하지 마.' : '좋아. 링에서 보자.', 'fierce')] },
    { when: () => !accepted, say: [say('…그래. 이틀 뒤에 다시 오지. 그때도 도망치면 실망이다.', 'smug')] },
    { walk: DH, to: x - 300, speed: 150 }, { bars: 0 }];
  return { steps, onEnd: () => { if (accepted && d.contract === accepted) W.startMatch('official', accepted); } };
}

// ---- face to face before the bell: the chapter's line, then what he studied
const HABIT_WARN = {
  air: n => `네 ${n}, 이번엔 안 통해. 뛰는 순간 낚아챈다.`,
  run: n => `네 ${n}, 달려오는 발소리만 들어도 알아.`,
  dive: n => `코너에 올라가 봐. 네 ${n}, 내가 누워서 기다릴 것 같아?`,
  aux: n => `로프 타고 오는 네 ${n}, 몇 번째인지 세고 있었다. 이번엔 받아친다.`,
  move: n => `네 ${n}, 잡히는 순간 뒤집어 주지.`,
  fin: n => `네 ${n}… 영상으로 백 번은 돌려 봤다. 이번엔 안 들어가.`,
};
const RING = { pier: '여기서 정하자. 누가 먼저냐.', gym: '관장님이 보고 계신다. 추한 꼴 보이지 마.', main: '메인 이벤트다. 세 판 중에 두 판, 끝까지 간다.', ladder: '저 계약서는 내 거다.', knot: '이걸로 매듭짓자.', again: '몸 풀렸지? 시작하자.' };
export function habitWarn(o) {
  const n = o && o.habit && habitName(o.habit), k = n && habitKind(o.habit);
  return n && HABIT_WARN[k] ? HABIT_WARN[k](n) : null;
}
export function habitBellText(o) {
  const n = o && o.habit && habitName(o.habit);
  return n ? `버릇 연구: 서도현이 네 ${josa(n, '을/를')} 노린다 — 같은 기술만 되풀이하면 읽힌다` : null;
}
export function rivalPreTalk(o) {
  const C = o.rv || {}, warn = habitWarn(o);
  const lines = [say(RING[C.key] || RING.again, 'fierce')];
  if (warn) lines.push(say(warn, 'smug'));
  return { opp: DH, lines,
    choices: [
      { label: '"한 방에 끝내 주지."', reply: pick(['그 말, 몇 번째냐?', '입보다 몸이 먼저 움직여야지.', '좋아. 그 한 방, 기다리고 있을게.']), fx: 'taunt' },
      { label: '"이번엔 내가 먼저 올라간다."', reply: pick(['순서는 내가 정해.', '…해 봐. 진심으로.', '그 말 기억해 두지.']), fx: 'respect' },
      { label: '"……" (말없이 노려본다)', reply: pick(['…그 눈, 마음에 들어.', '……좋아.', '말 안 해도 알아.']), fx: 'stare' },
    ] };
}

// ---- after a chapter: what it meant, the note or the question, what he read, the 시너지 he aimed for, the handshake
const AFTER = {
  pier: { w: '…순서가 바뀌었군. 인정 못 해. 아직은.', l: '봤지? 순서는 지켜. …그래도 나쁘지 않았어.' },
  gym: { w: '관장님이 너한테 수업 한 번 공짜래. …나한텐 그런 말 한 번도 안 했는데.', l: '관장님 앞에서 핀으로 졌으니 할 말 없지? 더 배워 와.' },
  main: { w: '랭킹에서 내 위라… 오래는 못 있을 거다.', l: '메인 이벤트는 내 자리야. 랭킹표 봐.' },
  ladder_ticket: { w: '결승 직행이라… 축하는 안 한다. 나도 거기까지 간다. 결승에서 보자.', l: '결승 직행권은 내 거다. 올라와. 결승에서 기다린다.' },
  ladder_seat: { w: '결승 맞상대 자리는 지켰군. 좋아, 결승에서 보자.', l: '결승 맞상대 자리는 내가 가져간다. 도망치지 마.' },
  ladder_shot: { w: '1위라… 벨트 앞에는 네가 먼저 서라. 금방 따라간다.', l: '1위는 내가 간다. 벨트 앞에서 기다리지.' },
  ladder_belt: { w: '도전권은 지켰군… 벨트, 잘 지켜라.', l: '도전권은 내가 땄다. 마지막 장엔 그 벨트가 걸린다.' },
  again: { w: '…역시 너다. 또 붙자.', l: '전적은 계속 쌓인다. 따라와.' },
};
function chapterLine(C, res) {
  if (res === 'd') return '…무승부라. 아무것도 안 정해졌군. 다음에 정하자.';
  const k = C.key === 'ladder' ? 'ladder_' + (C.v || 'ticket') : C.key, A = AFTER[k];
  return A ? A[res] : null;
}
function habitLines(o, h, won) {
  const n = o.habit && habitName(o.habit);
  if (!n) return [];
  const reads = h && h.readBy || 0;
  if (reads && won) return [say(`네 ${josa(n, '을/를')} ${reads}번이나 읽었는데 졌다… 다음엔 더 연구해 오지.`, 'hurt')];
  if (reads) return [say(`네 ${n}, ${reads}번 읽었다. 버릇은 고치는 게 좋을걸.`, 'smug')];
  return [say(`오늘은 ${josa(n, '을/를')} 거의 안 쓰더라. …내가 연구한 걸 알고 있었냐?`, 'fierce')];
}
function synLines(W, C) {
  const S = SYNERGY[C.syn];
  if (!S) return [];
  const where = S.kind === 'syn' ? '백 관장님 체육관' : '파식대 학원', what = S.kind === 'syn' ? '시너지' : S.kind === 'chain' ? '연계' : '특수 연계';
  const known = (W.c.d.syn || []).includes(C.syn);
  return [
    say(known ? `내가 노린 '${S.name}'… 너도 쓸 줄 알더라. 누가 먼저 완성하나 보자.` : `오늘 내가 노린 '${S.name}' — ${where}에서 배울 수 있어. 다음엔 너도 써 봐.`),
    { act: () => W.toast(`${what} '${S.name}' — ${where}에서 배울 수 있다 · ${S.how}`, '#49d6ff') },
  ];
}
// steps for WorldScene.lesson (played after the result screen); o: the booked chapter, res: the match result
export function rivalAfterSteps(W, o, res, opt = {}) {
  const c = W.c, d = c.d, R = rvState(d), C = o.rv || {}, won = !!res.won, draw = !!res.draw, r = draw ? 'd' : won ? 'w' : 'l';
  const S = [];
  if (opt.final) S.push(say(won ? '…결승에서 졌다. 변명은 안 해.' : '결승은 내가 가져간다. …이번만큼은.', won ? 'hurt' : 'fierce'));
  else { const line = chapterLine(C, r); if (line) S.push(say(line, won ? 'hurt' : draw ? 'fierce' : 'smug')); }
  S.push(...habitLines(o, res.human, won));
  // the first loss: his note (a stat point); the first win: where did you learn that timing
  if (r === 'l' && !R.note) {
    S.push(say('…이거 받아. 내 노트야. 네 약점, 정리해 둔 거.'),
      { act: () => { R.note = 1; d.points = (d.points || 0) + 1; c.save(); W.toast('서도현의 노트 — 능력치 포인트 +1 (Tab → 능력치)', '#49d6ff'); W.game.audio.sfx('good'); } },
      say('착각하지 마. 약한 놈 이겨 봤자 재미없어서 그래.', 'smug'));
  } else if (r === 'w' && !R.ask) {
    S.push(say('…그 반격 타이밍, 어디서 배웠냐?'),
      { prompt: '서도현이 묻는다', choice: [
        { label: '"백 관장님 미트."', act: () => { R.ask = 1; }, go: [say('…역시. 나도 내일부터 미트 두 배다.', 'fierce')] },
        { label: '"너 보고 배웠지."', act: () => { R.ask = 1; }, go: [say('…뭐? 시, 시끄러.', 'hurt')] },
        { label: '"비밀."', act: () => { R.ask = 1; }, go: [say('흥. 다음엔 내가 알아내 주지.', 'smug')] },
      ] });
  }
  if (C.key !== 'again' && !opt.final) S.push(...synLines(W, C));
  if (opt.final || C.n === 5) S.push({ act: () => W.playCine(handshakeCine(W, won, draw)) });
  return S;
}

// ---- the end of the story: the handshake, "다시 붙자"
export function handshakeCine(W, won, draw) {
  const x = W.player.x;
  return [
    { bars: 1 }, { music: 'rival' },
    { spawn: DH, x: x - 200, face: 1 }, { walk: DH, to: x - 46, speed: 120 }, { face: 'me', dir: DH },
    { say: [
      say(draw ? '…끝까지 결판이 안 나는군. 우리답다.' : won ? '…졌다. 깨끗하게.' : '이겼다. 근데… 이상하게 개운하지가 않네.', won ? 'hurt' : 'neutral'),
      say('3개월 먼저 왔다고 큰소리쳤는데. 네가 없었으면 여기까지 못 왔을 거다.'),
      say('손 내밀어.'),
    ] },
    { sfx: 'grip' }, { flash: [.4, .9, 1, .25] },
    { title: 'RIVALS', sub: '서도현 — 다섯 번의 매듭', dur: 2.6 },
    { say: [say('다시 붙자. 언젠가, 더 큰 무대에서.', 'fierce')] },
    { act: () => W.toast('라이벌 이야기 완결 — 이제 서도현은 가끔 재대결을 신청한다 (Tab → 라이벌)', '#49d6ff') },
    { walk: DH, to: x - 320, speed: 130 }, { bars: 0 }, { music: 'lobby' },
  ];
}

// ---- between chapters: the night gym. He is on the mat with a dummy, working on your finisher
export function nightGymDue(c, id, slot) { const R = rvState(c.d); return id === 'gym' && slot === 2 && R.ch >= 1 && R.ch < 5 && !R.seen.night && !c.d.contract; }
export function nightGymCine(W) {
  const c = W.c, d = c.d, R = rvState(d), x = W.player.x, F = FINISHERS[d.finisher], fin = F ? F.name : '피니셔', at = Math.max(160, x - 150);
  return [
    { bars: 1 }, { act: () => { R.seen.night = 1; c.save(); } },
    { caption: '밤 · 백 관장 체육관', dur: 2 },
    { spawn: DH, x: at, face: -1, stance: 'knee' }, { sfx: 'punch2' }, { wait: .5 }, { sfx: 'punch2' }, { wait: .6 }, { sfx: 'thud' }, { shake: .2, with: 1 },
    { say: [say(`…아니야. 이 각도가 아니야. ${d.name} 녀석은 여기서 허리를 더 틀었어.`)] },
    { act: () => { const a = W.npcs.find(n => n.id === DH && !n.gone); if (a) { a.stance = 'tech'; a.face = 1; } } }, { face: DH, dir: 'me' },
    { say: [
      say('…! 언제부터 보고 있었어.', 'hurt'),
      say(`네 '${fin}'. 어떻게 들어오는지 알아야 막을 거 아냐.`),
      say('착각하지 마. 따라 하는 게 아니라 연구하는 거다.', 'fierce'),
      { prompt: '서도현이 매트에서 땀을 닦는다', choice: [
        { label: '"보여 줄까?"', go: [say('…필요 없어. 링 위에서 보여 줘.', 'smug')] },
        { label: '"열심이네."', go: [say('…시끄러. 불 끄고 가.', 'hurt')] },
      ] },
    ] },
    { act: () => W.toast('서도현은 상대의 버릇을 연구한다 — 같은 기술만 되풀이하면 경기 중에 읽힌다 (Tab → 라이벌)', '#49d6ff') },
    { bars: 0 },
  ];
}

// ---- between chapters: BLACK ROPE in the lobby, and he walks in on your side once
export function raidHelpDue(c) { const R = rvState(c.d); return R.ch >= 1 && R.ch < 5 && !R.seen.raid; }
export function raidHelpLines() {
  return [say('…BLACK ROPE? 너희 같은 놈들이 이 항구 챔피언을 노린다고?', 'fierce'), say('착각하지 마. 저 녀석을 쓰러뜨리는 건 나다. 너희 차례는 없어.', 'fierce')];
}
// in town: what he says when you talk to him, by where the story stands
export function rivalTownLines(c) {
  const d = c.d, R = rvState(d), C0 = R.ch, last = R.last, me = d.name;
  if (C0 >= 5) return [say(pick(['다섯 번 붙었는데 아직도 질리지가 않네. 이상하지.', `${me}, 다음 재대결 날짜는 내가 정한다.`, '결판은 났어도 승부는 안 끝났어.']), 'fierce')];
  if (d.contract && d.contract.kind === 'rival') return [say('경기 전에 말 걸지 마. 집중하는 중이니까.', 'fierce')];
  const lines = [];
  if (last && last.res === 'w') lines.push(say(pick(['지난번 장은 네 거였지. 다음 장은 아니야.', '…지난번 그 기술, 밤새 돌려 봤다.']), 'fierce'));
  else if (last && last.res === 'l') lines.push(say(pick(['지난번엔 내가 이겼지. 기본기부터 다시 해. …필요하면 노트 빌려 줄 수도 있고.', '실력 차이는 확인했잖아. 다음 장도 그대로다.']), 'smug'));
  const hk = topHabit(d), hn = hk && habitName(hk);
  if (hn && C0 >= 1) lines.push(say(`요즘 네 ${hn}, 자주 보이더라. 메모해 뒀다.`, 'smug'));
  if (!lines.length) lines.push(say(pick(['훈련 중이야. 방해하지 마. …보고 가는 건 괜찮아.', '백 관장님 미트는 순서를 외우는 게 아니야. 리듬을 타는 거지. 이건 공짜 조언이다.']), 'neutral'));
  return lines;
}
