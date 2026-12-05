// 백 관장 comes by (2026-12-04). The basics teach only what every match needs; the first time something new turns up in a
// career - stat points, a new move or finisher, a 보조 기술, an evolution, a first 연계, a bad injury or tiredness, the
// street, the first match - he walks up, says two or three lines and offers to show the Tab page it is on. What he said
// stays in Tab → 관장 노트. Careers from before this keep what they already have as notes, without a visit.
// d.coach = { seen: { id: 1 }, due: [{ id, arg }], notes: [{ id, title, lines, day, season }] }
import { BALANCE as B } from '../data/balance.js';
import { MOVES, FINISHERS } from '../data/moves.js';
import { AUX, AUX_SLOT3_LV } from '../data/auxMoves.js';
import { EVOLVE } from '../data/mastery.js';
import { josa } from '../core/util.js';

export const COACH_TAB = 7;   // Tab → 관장 노트
export const FATIGUE_WARN = 70;   // where the town shows it in red
export const SOFA_HINT = 40;   // tired enough for the Zz over the free sofas and the one-time tip
const TAB_NAME = { 0: '능력치', 2: '기술', 4: '시너지', 5: '상황 기술' };
const nm = id => (MOVES[id] ? MOVES[id].name : null);
const pt = (w, pair) => josa(w, pair).slice(w.length);   // the particle alone (the name sits in {y}…{/})

// lines(c, key, arg): key(action) is the key's label (Tab, K, I, Space...); arg is what the hook passed (a move id...)
export const LESSONS = {
  stats: { title: () => '능력치 점수', tab: 0,
    lines: (c, key) => ['레벨이 올랐다며? 레벨이 하나 오를 때마다 {y}능력치 점수 2{/}가 생긴다.',
      `${key('info')} → {y}능력치{/}에서 원하는 데 찍어라. 찍기 전엔 그냥 쌓여만 있다. 무엇을 올리면 뭐가 좋아지는지도 거기 적혀 있다.`] },
  move: { title: a => (nm(a) ? `새 기술 · ${nm(a)}` : '새 기술 장착'), tab: 2,
    lines: (c, key, a) => [`${nm(a) ? `새 기술 {y}${nm(a)}{/}${pt(nm(a), '을/를')} 익혔군.` : '새 기술을 익혔군.'} 그런데 익히기만 해선 링에서 안 나온다. 잡기 칸에 {y}장착{/}해야 한다.`,
      `${key('info')} → {y}기술{/}에서 칸마다 기술을 고른다. 잡고 ${key('grab')}만 누르면 기본기, →·←·W·S + ${key('grab')}마다 다른 칸이다.`] },
  fin: { title: a => (FINISHERS[a] ? `새 피니셔 · ${FINISHERS[a].name}` : '피니셔 바꾸기'), tab: 2,
    lines: (c, key, a) => [`피니셔를 하나 더 배웠군${FINISHERS[a] ? ` — {y}${FINISHERS[a].name}{/}` : ''}. 링에는 하나만 들고 나간다.`,
      `${key('info')} → {y}기술{/}에서 {y}F{/}를 누르면 들고 나갈 피니셔를 바꾼다. 상대와 경기에 맞춰 골라라.`] },
  aux: { title: () => '보조 기술 (상황 기술)', tab: 5,
    lines: (c, key, a) => [`${AUX[a] ? `{y}${AUX[a].name}{/}, ` : ''}{y}${key('aux')} 키 보조 기술{/}을 배웠군. 보조 기술은 정해진 상황에서만 나간다. 로프에서, 상대가 달려들 때, 코너 위에서.`,
      `${key('info')} → {y}상황 기술{/}에서 칸에 넣고 뺀다. 칸은 둘, 레벨 ${AUX_SLOT3_LV}에 하나 더 열린다. 쓸 수 있는 조건과 에너지도 거기 적혀 있다.`] },
  evolve: { title: a => (a && nm(a.to) ? `기술 진화 · ${nm(a.to)}` : '기술 진화'), tab: 2,
    lines: (c, key, a) => [`${a && nm(a.from) ? nm(a.from) + ', ' : ''}이제 완전히 네 몸에 붙었군. 한 기술을 계속 쓰면 {y}숙련도{/}가 오르고, 끝까지 차면 기술이 {y}진화{/}한다.`,
      `${a && nm(a.to) ? `{y}${nm(a.to)}{/}. ` : ''}더 세고 모양도 다르다. ${key('info')} → {y}기술{/}에서 확인하고, 칸에 들어 있는지 봐라.`] },
  follow: { title: () => '연계', tab: 4,
    lines: (c, key) => ['연계를 배웠군. 기술을 맞힌 뒤 화면 아래에 {y}연계 게이지{/}와 키가 뜬다. 게이지가 닳기 전에 그 키를 누르면 기술이 이어진다.',
      '정해진 두 기술을 이으면 {y}시너지{/}라서 훨씬 세게 들어간다. 시너지는 훈련장에서 나한테, 연계는 부두의 {y}파식대 학원{/}에서 배운다.'] },
  injury: { title: () => '부상', tab: null,
    lines: () => [`몸이 성치 않구나. {y}부상{/}이 ${B.injuryWarn}%를 넘었다. 부상이 쌓이면 링에서 힘이 안 들어가고, 100%가 되면 선수 생활이 끝난다.`,
      '정문 밖 {y}항구의원{/}에서 치료받아라. 상회의 붕대로도 조금 줄일 수 있다. 부상이 클 땐 경기를 잡지 말고 쉬어.'] },
  fatigue: { title: () => '피로', tab: null,
    lines: () => [`숨이 턱에 차 있군. {y}피로{/}가 ${FATIGUE_WARN}을 넘으면 훈련 효과가 반으로 줄고, 경기에서 다치기도 쉽다.`,
      '로비와 훈련장의 {y}소파{/}에서 쉬면 돈 한 푼 없이 30이 풀린다. 시간만 한 칸 든다.',
      '{y}잠{/}을 자면 크게 풀린다. 경기와 훈련을 하루에 몰아넣지 마라.'] },
  street: { title: () => '정문 밖 부둣길', tab: null,
    lines: () => ['여기가 정문 밖 부둣길이다. 체육관 밖에도 볼일이 많다.',
      '{y}항구의원{/}에선 치료를, {y}돛대 상회{/}·{y}웨이브 상회{/}에선 물건을 산다. 부두의 {y}파식대 학원{/}에선 연계와 보조 기술을 배우고, 돈이 모자라면 {y}하역장 아르바이트{/}.',
      '시너지는 훈련장의 나한테 배우면 된다. 하나씩 들러 봐라.'] },
  first: { title: () => '첫 경기 뒤에', tab: null, lines: (c, key, a) => firstLines(c, key, a) },
};

// the first match: what went well or not, two points at most
function firstLines(c, key, a = {}) {
  const out = [a.won ? '첫 경기 이겼다며? 잘했다. 그래도 몇 가지만 짚자.' : a.draw ? '첫 경기, 비겼다며. 나쁘지 않다. 몇 가지만 짚자.' : '첫 경기는 다 그런 거다. 고개 들어라. 몇 가지만 짚자.'];
  const tips = [];
  if (a.how === 'countout' && !a.won) tips.push(`링 밖에서 {y}10카운트{/}에 졌더군. 밖에선 10 전에 꼭 돌아와라. 링 옆에서 ${key('up')}.`);
  if (!a.moves) tips.push(`레슬링 기술을 한 번도 안 걸었더라. 때리기만 해선 체력이 잘 안 깎인다. 쓰러뜨리고 ${key('grab')}로 잡아서 기술을 걸어라.`);
  else if (!a.follows) tips.push(a.syn ? '배운 연계를 한 번도 안 썼다. 기술 뒤 화면 아래 키를 눌러라. 이어 거는 게 훨씬 세다.' : '기술을 끊어서만 쓰더군. 훈련장에서 나한테 {y}시너지{/}를 배워라. 기술 둘을 이어 걸면 훨씬 세게 들어간다.');
  if (a.taken > .55 && !a.guards) tips.push(`맞기만 하더군. ${key('down')}로 막고, 맞는 순간 막으면 {y}패리{/}다. ${key('dodge')}로 피해도 된다.`);
  if (!tips.length) tips.push('좋은 출발이다. 그 감각 잊지 마라. 다음엔 시너지와 연계로 더 세게 몰아붙여 봐.');
  return out.concat(tips.slice(0, 2));
}

export function coachState(d) { return d.coach || (d.coach = { seen: {}, due: [], notes: [] }); }
export const coachSeen = (d, id) => !!(d.coach && d.coach.seen[id]);
// queue a visit (once per kind, ever)
export function coachDue(d, id, arg) {
  const C = coachState(d);
  if (C.seen[id] || C.due.some(x => x.id === id)) return false;
  C.due.push(arg !== undefined ? { id, arg } : { id });
  return true;
}
// what he said, kept for Tab → 관장 노트 (one note per kind, the first)
export function coachNote(d, id, title, lines) {
  const C = coachState(d);
  C.seen[id] = 1; C.due = C.due.filter(x => x.id !== id);
  if (!C.notes.some(n => n.id === id)) C.notes.push({ id, title, lines: lines.slice(), day: d.day, season: d.season });
}
export function lessonText(c, key, item) {
  const L = LESSONS[item.id];
  return L ? { title: L.title(item.arg), lines: L.lines(c, key, item.arg), tab: L.tab } : null;
}
// state that may need a word: points to spend, an injury, tiredness (the hooks cover the rest)
export function coachCheck(c) {
  const d = c.d, C = coachState(d);
  if (!C.seen.stats && d.points > 0) coachDue(d, 'stats');
  if (!C.seen.injury && d.injury >= B.injuryWarn) coachDue(d, 'injury');
  if (!C.seen.fatigue && d.fatigue >= FATIGUE_WARN) coachDue(d, 'fatigue');
}
// the visit: his lines, then a look at the Tab page (W.openInfo) or a word about the notes
export function coachSteps(W, item) {
  const c = W.c, d = c.d, inp = W.game.input, key = a => inp.label(a), T = lessonText(c, key, item), C = coachState(d);
  if (!T) { C.due = C.due.filter(x => x !== item); return []; }
  const firstVisit = !C.notes.length;
  coachNote(d, item.id, T.title, T.lines);
  c.save();
  const steps = T.lines.map(text => ({ who: 'trainer', text }));
  const notes = `내가 한 말은 ${key('info')} → {y}관장 노트{/}에 적어 둔다. 잊어버리면 거기서 봐라.`;
  if (T.tab != null) {
    steps.push({ prompt: '백 관장', choice: [
      { label: `보여 주세요 (${key('info')} → ${TAB_NAME[T.tab]})`, act: () => W.openInfo(T.tab) },
      { label: '알겠습니다', go: firstVisit ? [{ who: 'trainer', text: notes }] : [] },
    ] });
  } else if (firstVisit) steps.push({ who: 'trainer', text: notes });
  return steps;
}
// careers from before the visits: what they already have is told in the notes, nobody walks up about it
export function coachMigrate(c, startKnown = []) {
  const d = c.d, C = coachState(d), key = a => a === 'info' ? 'Tab' : a === 'grab' ? 'K' : a === 'aux' ? 'I' : a === 'fin' ? 'Space' : a === 'down' ? 'S' : a === 'dodge' ? 'L' : a === 'up' ? 'W' : a;
  const R = d.record || {}, known = d.known || [], played = (R.w || 0) + (R.l || 0) + (R.d || 0);
  const lvSpent = d.lv && Object.values(d.lv).some(v => v > 0);
  const note = (id, arg) => { const T = lessonText(c, key, { id, arg }); if (T) coachNote(d, id, T.title, T.lines); };
  if (d.level > 1 || d.points > 0 || lvSpent) note('stats');
  if (known.some(id => !startKnown.includes(id))) note('move');
  if (d.finKnown && d.finKnown.length > 1) note('fin');
  if (d.aux && d.aux.known.length) note('aux');
  if (Object.values(EVOLVE).some(to => known.includes(to))) note('evolve');
  if ((d.syn && d.syn.length) || (d.flags && d.flags.synTutor)) note('follow');
  if (d.day > 1 || played) note('street');
  if (played) note('first', {});
  C.due = [];
  // the special matches they have fought: no card before the next one
  for (const h of d.history || []) if (h.sp) C.seen['sp:' + h.sp] = 1;
}
// what this session's work already told (a lesson in the practice ring): a note, no visit
export function coachQuiet(c, id, arg) {
  const d = c.d; if (coachSeen(d, id)) return;
  const key = a => ({ info: 'Tab', grab: 'K', aux: 'I', fin: 'Space', down: 'S', dodge: 'L', up: 'W' }[a] || a);
  const T = lessonText(c, key, arg !== undefined ? { id, arg } : { id });
  if (T) coachNote(d, id, T.title, T.lines);
}

// ---- the first special match of each kind: a card before the bell (목적 · 방법 · 주의), once per career
export function spKey(cfg) {
  if (!cfg) return null;
  if (cfg.special) return cfg.special;
  if (cfg.mode === 'rumble' || cfg.mode === 'tag' || cfg.mode === 'royal') return cfg.mode;
  if (cfg.falls) return 'falls';
  if (cfg.iron) return 'iron';
  return null;
}
export const SP_CARDS = {
  ladder: { name: '래더 매치', goal: () => '매달린 가방을 떼어 내면 승리. KO·핀폴은 없다.',
    how: k => `링 가운데 사다리 앞에서 ${k('grab')}로 펼치고 ${k('up')}로 오른다. 꼭대기에서 바늘이 초록 칸에 들 때 ${k('grab')}.`,
    note: k => `오르는 상대는 ${k('grab')}로 다리를 잡아 끌어내리거나(에너지 10) 사다리를 접어라. 다리를 잡히면 바로 ${k('dodge')}로 걷어차라. 가방을 다 떼기 전에 맞으면 떨어진다.` },
  cage: { name: '스틸 케이지', goal: () => 'KO·핀폴, 또는 철창 벽을 올라 넘어가면 승리.',
    how: k => `로프 끝에서 ${k('up')}로 철창을 오른다. 꼭대기를 넘어 바깥 바닥에 닿으면 탈출이다.`,
    note: k => `링 밖으로 던질 수 없고 장외 카운트도 없다. 오르는 상대는 ${k('grab')}로 끌어내려라.` },
  weapons: { name: '무기 소모전', goal: () => '링 안 3카운트 핀폴만 승리.',
    how: k => `링 아래 양쪽 보관칸 앞에서 ${k('up')}·${k('down')}로 무기를 고르고 ${k('interact')}로 꺼낸다. 들고 ${k('atk')}로 휘두른다.`,
    note: () => '장외 카운트가 없다. 무기는 쓸 때마다 닳는다.' },
  wave: { name: '파도 매치', goal: () => 'KO만 승리. 핀폴도 장외 카운트도 없다.',
    how: () => '첫 큰 파도가 한쪽 로프를 끊고, 큰 파도가 올 때마다 갑판이 한쪽으로 기운다.',
    note: () => '끊긴 로프 쪽은 막아 주는 게 없다. 기운 쪽 끝을 조심해라.' },
  deck: { name: '붕괴 갑판전', goal: () => '링 위 3카운트 핀폴만 승리.',
    how: () => '가운데 판은 강한 메치기 두 번에 무너진다. 금 간 판 위에서 한 번 더 메치면 상대가 아래층으로 떨어진다.',
    note: k => `떨어지면 양쪽 끝 사다리에서 ${k('up')}로 올라와라. 핀폴은 링 위에서만 센다.` },
  cell: { name: '헬 인 어 셀', goal: () => 'KO나 핀폴만이 끝이다.',
    how: () => '링 밖 바닥까지 거대한 철창으로 덮여 있다. 밖으로 나가서도 계속 싸운다.',
    note: () => '장외 카운트가 없다. 도망칠 데도 없다.' },
  rumble: { name: '만선 럼블', goal: () => '끝까지 남은 한 명이 이긴다.',
    how: () => '선수들이 차례로 들어온다. 로프 가까이에서 바깥을 보고 들어 던져 톱로프 너머로 떨어뜨리면 탈락이다.',
    note: k => `넘어가도 톱로프를 잡으면 버틴다. 화면에 뜨는 ${k('atk')}·${k('grab')}·${k('dodge')}를 연타하거나 ${k('fin')}(에너지 40)로 올라와라.` },
  royal: { name: '배틀로얄', goal: () => '마지막까지 남으면 승리.',
    how: () => '모두가 처음부터 링에 있다. KO시키거나 톱로프 너머로 던져 떨어뜨린다.',
    note: () => '여럿이 한꺼번에 덤빈다. 로프 앞을 조심해라.' },
  tag: { name: '태그 대전', goal: () => '상대 팀을 KO나 핀폴로 이기면 승리.',
    how: k => `링에는 한 명씩. 자기 코너의 동료 앞에서 ${k('down')}로 교대한다.`,
    note: () => '지친 채 버티지 말고 교대해서 체력을 아껴라. 동료가 잡혀 있으면 들어가 끊어 줘라.' },
  falls: { name: '3판 2선승', goal: () => '폴을 두 번 먼저 따면 승리.',
    how: () => 'KO·핀폴·링 밖 10카운트가 각각 한 폴이다. 한 폴이 끝나면 다시 붙는다.',
    note: () => '한 폴 내줘도 끝이 아니다. 화면 위 점수를 봐라.' },
  iron: { name: '아이언맨 매치', goal: () => '시간이 끝날 때 폴을 더 많이 딴 쪽이 이긴다.',
    how: () => 'KO·핀폴·링 밖 10카운트마다 한 폴. 정해진 시간 동안 계속 싸운다.',
    note: () => '앞서면 지키고, 뒤지면 몰아붙여라. 남은 시간을 봐라.' },
};
// the card for this match if it is the first of its kind (marked seen and noted right away)
export function spCard(c, cfg, key) {
  const d = c.d, k = spKey(cfg), S = k && SP_CARDS[k];
  if (!S || coachSeen(d, 'sp:' + k)) return null;
  const card = { key: k, name: S.name, rows: [['목적', S.goal(key)], ['방법', S.how(key)], ['주의', S.note(key)]] };
  coachNote(d, 'sp:' + k, `${S.name} 안내`, card.rows.map(([a, b]) => `{y}${a}{/} ${b}`));
  return card;
}
