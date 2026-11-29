// THE FINAL WAVE. Between the waves: 고동 and 심연 in the captain's cabin, 역조's past (for those he trusts). Then the
// armoured ship, the wrecked lobby, 심연 and the masked captain; 묵해 and the exhibition, 심연 twice, the corridor of
// history, THE KING OF THE OCEAN and the five-minute iron man; the defeat, the escape, the sinking, what became of
// them all. The quoted lines of the design are used as written.
import { oceanStep, oceanOf } from './ocean.js';
import { NPCS } from './npcs.js';
import { harborBegin } from './harbor.js';
import { ESCAPE_X } from './leviathan.js';

// the damaged LEVIATHAN somewhere out at sea, the captain's cabin
export function cabinCine(W) {
  const c = W.c, d = c.d, back = { at: W.loc, x: W.player.x };
  return [
    { bars: 1 }, { dark: 1 }, { music: null }, { wait: .6 },
    { at: 'shipBridge', x: 320 }, { hide: 'me' }, { cam: 0, dur: .01 }, { music: 'shipSoft' }, { dark: 0 },
    { caption: '한편, 먼바다. 부서진 리바이어던의 선장실.', dur: 3 },
    { spawn: 'maskedCaptain', x: 470, face: -1, stance: 'arms' }, { spawn: 'simyeon', x: 180, face: 1, stance: 'heavy', with: 1 },
    { walk: 'simyeon', to: 360, speed: 60 },
    { say: [
      { who: 'simyeon', text: '해무에 이어 백안마저 패배했습니다.' },
      { who: 'simyeon', text: '이번에는 제가 직접 나서겠습니다.' },
      { who: 'maskedCaptain', name: '고동', text: '아니.' },
      { who: 'maskedCaptain', name: '고동', text: '이번에는 나도 직접 링에 오르도록 하지.' },
    ] },
    { caption: '부서진 배는 수리에 들어갔다. 이번에는 철갑을 두른다.', dur: 3.2 },
    { dark: 1 }, back, { cam: null }, { dark: 0 }, { bars: 0 },
    { act: () => { oceanOf(d).cabin = d.day; c.save(); } },
  ];
}
// THE ONE WHO DEFIED THE TIDE: 역조 tells his past to someone he trusts (never forced: the story goes on without it)
export function pastCine(W) {
  const c = W.c, d = c.d, x = W.player.x, back = { at: W.loc, x };
  return [
    { bars: 1 }, { spawn: 'beggar', x: x - 160, face: 1, stance: 'elder' }, { walk: 'beggar', to: x - 50, speed: 50 }, { face: 'me', dir: 'beggar' },
    { say: [
      { who: 'beggar', text: '자네, 잠깐 시간 있나. …오래된 이야기를 하나 해도 되겠나.' },
      { who: 'beggar', text: '자네가 그 배의 일곱 층을 올라갔다는 이야기를 들었네. 이제는 말해 줘야 할 것 같아서.' },
    ] },
    { dark: 1 }, { music: 'shipSoft' }, { title: 'THE ONE WHO DEFIED THE TIDE', sub: '흐름을 거스른 자', dur: 3.6 },
    { at: 'ship6', x: 640 }, { hide: 'me' }, { cam: 420, dur: .01 }, { dark: .35 },
    { spawn: 'yeokjo', x: 700, face: -1, stance: 'tech' }, { spawn: 'heugik', x: 640, face: 1, stance: 'arms', with: 1 }, { spawn: 'maskedCaptain', x: 820, face: -1, stance: 'arms', with: 1 },
    { caption: '젊은 날의 역조. 혹등고래, 선항 레슬링 제6갑판장.', dur: 3 },
    { say: [
      { who: 'maskedCaptain', name: '고동', text: '이긴 자가 옳다. 선항은 그렇게 바다를 건너왔다.' },
      { who: 'yeokjo', text: '링은 이기기 전에 함께 만드는 곳일세. 상대가 없으면 승리도 없어.' },
      { who: 'maskedCaptain', name: '고동', text: '그렇다면 내 배에 네 자리는 없다.' },
    ] },
    { dark: .7 }, { caption: '제6갑판장의 자리는 비워졌고, 그는 배에서 내려졌다.', dur: 3.2 },
    { at: 'street', x: 600 }, { hide: 'me' }, { cam: 300, dur: .01 }, { dark: .45 },
    { spawn: 'yeokjo', x: 360, face: 1, stance: 'calm' }, { spawn: 'auntie', x: 520, face: -1, with: 1 }, { spawn: 'busker', x: 620, face: -1, with: 1 },
    { caption: '돌아간 고향은 패배하고 쫓겨난 레슬러를 반기지 않았다.', dur: 3 },
    { face: 'auntie', dir: 1 }, { face: 'busker', dir: 1, with: 1 }, { walk: 'yeokjo', to: 160, speed: 40 },
    { caption: '이 항구, 저 항구. 이름도 벨트도 내려놓은 채 떠돌았다.', dur: 3.2 },
    { dark: .2 }, { spawn: 'beggar', x: 812, face: 1, stance: 'elder' }, { cam: 520, dur: 2 },
    { caption: '그리고 어느 날, 등대가 있는 이 항구의 좁은 골목 앞에 앉았다.', dur: 3.2 },
    { dark: 1 }, back, { cam: null }, { dark: 0 }, { spawn: 'beggar', x: x - 50, face: 1, stance: 'elder' }, { face: 'me', dir: 'beggar' },
    { act: () => { oceanOf(d).past = d.day; NPCS.beggar.name = '역조'; c.save(); } },
    { say: [
      { who: 'beggar', text: '고동을 만나는 날이 오더라도 나를 위해 경기할 필요는 없네.' },
      { who: 'beggar', text: '자네가 무엇을 위해 레슬링하는지는 자네가 정할 일이야.' },
    ] },
    { walk: 'beggar', to: x - 260, speed: 40 }, { bars: 0 },
  ];
}
// THE FINAL INVASION: the whole building shakes, a heavier horn; the armoured ship with the blue whale on its side;
// the lobby's door smashed in and 야항's wrestlers lying where they fell; 심연, and the masked captain behind him
export function finalWaveCine(W) {
  const c = W.c, d = c.d;
  return [
    { bars: 1 }, { music: null }, { shake: 1.4 }, { sfx: 'thud', with: 1 }, { wait: .7 }, { sfx: 'horn' }, { shake: 1.6, with: 1 }, { wait: 1.2 },
    { at: 'street', x: 1700 }, { cam: 1600, dur: .01 },
    { fx: { shipArrive: { dur: 6, look: 3 } } }, { sfx: 'horn' }, { cam: 2140, dur: 5.6 }, { shake: 1, with: 1 },
    { title: 'THE FINAL INVASION', sub: 'THE BLUE WHALE — 세 번째 침공 — 흰긴수염고래', dur: 4 },
    { dark: 1 }, { at: 'lobby', x: 380 }, { act: () => { oceanStep(d, 'final'); c.save(); } },
    { spawn: 'dueok', x: 200, face: 1, stance: 'downProne' }, { spawn: 'palcho', x: 300, face: -1, stance: 'downProne', with: 1 }, { spawn: 'bokja', x: 470, face: 1, stance: 'downProne', with: 1 },
    { cam: 0, dur: .01 }, { dark: 0 }, { music: 'boss' },
    { caption: '정문이 부서져 있다. 선항에 먼저 맞선 야항 레슬링의 선수들이 쓰러져 있었다.', dur: 3.4 },
    { say: [{ who: 'palcho', text: '…크윽, 미안하네. 우리가 먼저 막아 보려 했는데.', expr: 'hurt' }, { who: 'bokja', text: '안개왕님은 아래층 계단을 지키고 계셔. 우리 몫까지 부탁할게…', expr: 'hurt' }] },
    { spawn: 'simyeon', x: 40, face: 1, stance: 'heavy' }, { walk: 'simyeon', to: 260, speed: 55 },
    { spawn: 'maskedCaptain', x: 20, face: 1, stance: 'arms' }, { walk: 'maskedCaptain', to: 180, speed: 38 }, { face: 'me', dir: 'maskedCaptain' },
    { say: [
      { who: 'maskedCaptain', name: '가면을 쓴 사내', text: '내 갑판장들을 넘어섰고 항해사마저 이겼다고 들었다.' },
      { who: 'maskedCaptain', name: '가면을 쓴 사내', text: '최후의 매치를 시작하지.' },
    ] },
    { walk: 'maskedCaptain', to: -40, speed: 50 }, { walk: 'simyeon', to: -40, speed: 60, with: 1 },
    { title: '최후의 매치', sub: '리바이어던 8층부터 10층까지 — 선장의 왕좌로', dur: 3.4 },
    { bars: 0 }, { act: () => W.toast('출발 전에 사장·라이벌·안개왕·역조와 이야기할 수 있다 (선택)', '#9fd6ff') },
  ];
}
// the 8th floor: 묵해, and the line he says when he loses (cfg.talk 'win' / the next match)
export const MUKHAE_GATE = () => [{ who: 'mukhae', text: '그 사람이 떠난 뒤 선항은 더욱 강해졌지.' }, { who: 'mukhae', text: '하지만 이상하게도 예전보다 재미없는 경기가 많아졌어.' }, { who: 'mukhae', text: '오늘은 재밌게 해 줄까?', expr: 'smug' }];
export const MUKHAE_TALK = () => [{ on: 'win', who: 'mukhae', text: '오랜만에 결과를 예상할 수 없는 경기였군.', life: 3.4 }];
// right after 묵해: the lights go out, 심연's theme, and he walks down to the ring
export const SIMYEON_EX_TALK = () => ({ opp: 'simyeon', lines: [{ who: 'simyeon', text: '기대 이상이군.' }, { who: 'simyeon', text: '실력 좀 볼까.' }], choices: [
  { label: '"한 판 더 하라는 건가."', reply: '짧게 끝날 거다. 어느 쪽으로든.', fx: 'stare' },
  { label: '"부선장이 직접 나오셨군."', reply: '선장님의 배를 지키는 게 내 일이다.', fx: 'respect' },
] });
// after the exhibition (on the 8th floor, whatever happened): he goes up to the 9th
export function simyeonLeaves(W) {
  const d = W.c.d, x = W.player.x;
  return [
    { bars: 1 }, { spawn: 'simyeon', x: x + 120, face: -1, stance: 'heavy' }, { face: 'me', dir: 'simyeon' },
    { say: [{ who: 'simyeon', text: '기대되는군.' }, { who: 'simyeon', text: '9층에서 기다리겠다.' }] },
    { walk: 'simyeon', to: x + 520, speed: 55 }, { bars: 0 },
    { act: () => { oceanOf(d).exhibition = oceanOf(d).exhibition || 'done'; W.c.save(); W.toast('9층 계단이 열려 있다 — 부선장의 심연', '#9fd6ff'); } },
  ];
}
// 9th floor, in the ring before the cage comes down: what 심연 remembers of 고동 and 역조
export const SIMYEON_TALK = () => ({ opp: 'simyeon', lines: [{ who: 'simyeon', text: '역조는 뛰어난 레슬러였다.' }, { who: 'simyeon', text: '하지만 자신의 신념을 위해 우리가 함께해 온 모든 것을 내려놓았지.' }, { who: 'simyeon', text: '나는 그와 다른 선택을 했다.', expr: 'fierce' }], choices: [
  { label: '"나는 내 선택을 하러 왔다."', reply: '좋다. 그럼 증명해라. 두 번.', fx: 'respect' },
  { label: '"……"', reply: '말이 없군. 그것도 좋다.', fx: 'stare' },
] });
export const SIMYEON_GATE = () => [{ who: 'simyeon', text: '왔군. 선장님이 보고 계신다.' }, { who: 'simyeon', text: '철창 매치, 그리고 정식 1대1. 둘 다 이겨야 위로 간다.' }];
// 심연 beaten twice: the masked captain rises in his box
export function simyeonDownCine(W) {
  const d = W.c.d, x = W.player.x;
  return [
    { bars: 1 }, { spawn: 'simyeon', x: x + 100, face: -1, stance: 'heavy' }, { spawn: 'maskedCaptain', x: 415, face: 1, stance: 'arms', y: -150, with: 1 }, { face: 'me', dir: 'simyeon' },
    { say: [
      { who: 'simyeon', text: '선장님…… 제가 패배했습니다.', expr: 'hurt' },
      { who: 'maskedCaptain', name: '고동', text: '충분하다.' },
      { who: 'maskedCaptain', name: '고동', text: '이제 내가 가지.' },
    ] },
    { remove: 'maskedCaptain' }, { caption: '선장석이 비었다.', dur: 2.2 },
    { say: [{ who: 'simyeon', text: '10층으로 가라.' }, { who: 'simyeon', text: '우리의 왕이 기다리고 있다.' }] },
    { sfx: 'clang' }, { shake: .6, with: 1 }, { title: '10층의 문이 열렸다', sub: '선장의 왕좌', dur: 3 }, { bars: 0 },
    { act: () => W.toast('10층 — 위층 계단', '#ffd65a') },
  ];
}
// THE KING OF THE OCEAN, in the ring once the mask is off (the entrance and the unmasking are the match's own)
export function godongTalk(d) {
  const tide = !!(d.flags && d.flags.reverseTide), G = (text, o = {}) => Object.assign({ who: 'godong', text }, o);
  return { opp: 'godong', lines: [
    G('네가 이 항구의 챔피언이 되었을 때 나는 네 이름조차 알지 못했다.'),
    G('하지만 이제는 내 모든 선원이 너의 이름을 알고 있지.'),
    G('내 갑판장들을 넘어섰고, 항해사도, 부선장도 넘어섰다.'),
    G('좋아.'),
    G('마지막 이야기는 나와 함께 쓰도록 하지.', { expr: 'fierce' }),
    ...(tide ? [G('역조가 너에게 그 기술을 가르쳤다지.'), G('내가 이 배에서 내보냈던 사람이 새로운 챔피언을 길러 냈다니.'), G('그의 선택이 어떤 결과를 만들어 냈는지 확인해 보자.')] : []),
  ], choices: [
    { label: '"좋다. 끝까지 같이 쓰자."', reply: '그 말, 5분 뒤에도 할 수 있기를.', fx: 'respect' },
    { label: '"그 이야기의 끝은 내가 정한다."', reply: '하하. 왕좌 앞에서 그런 말을 한 건 네가 두 번째다.', fx: 'taunt' },
    { label: '"……" (벨트를 들어 보인다)', reply: '……좋은 눈이다.', fx: 'stare' },
  ] };
}
// the iron man, as it goes (cfg.talk)
export const GODONG_TALK = () => [
  { on: 'firstScore', who: 'godong', text: '좋군. 이제야 제대로 된 경기 같아.', life: 3.2 },
  { on: 'trail', who: 'godong', text: '내가 따라가는 경기를 하게 될 줄이야.', life: 3.2 },
  { on: 'lastMinute', who: 'godong', text: '마지막까지 네 실력을 보여다오!', life: 3.2 },
  { on: 'tide', who: 'godong', text: '그 녀석의 기술이 이곳까지 돌아왔군.', life: 3.2 },
];
// 고동 beaten: the bell; silence; then the hall chanting the new name; what he says; the ship heaving; 심연;
// the crowd and the crew getting out; ESCAPE THE LEVIATHAN (walk to the great window)
export function godongDownCine(W) {
  const c = W.c, d = c.d, x = W.player.x;
  return [
    { bars: 1 }, { music: null }, { sfx: 'bell3' }, { wait: 1.2 },
    { caption: '…잠깐의 침묵.', dur: 1.8 }, { sfx: 'crowdBoom' }, { caption: `"${d.name}! ${d.name}!" — 선항의 관중들까지, 새 승자의 이름을 외치기 시작했다.`, dur: 3.6 },
    { spawn: 'godong', x: x + 110, face: -1, stance: 'power' }, { face: 'me', dir: 'godong' },
    { say: [
      { who: 'godong', text: '그렇군.' },
      { who: 'godong', text: '어제까지 나를 왕이라 부르던 사람들이 이제는 네 이름을 외치고 있군.' },
      { who: 'godong', text: '승리한 자가 정의를 얻고 패배한 자가 악으로 기억된다.' },
      { who: 'godong', text: '그렇다면 지금부터는 내가 악인인가?' },
      { who: null, name: '', text: '……' },
      { who: 'godong', text: '……역조라면 뭐라고 했을지 궁금하군.', expr: 'sad' },
    ] },
    { sfx: 'warn' }, { shake: 1.4, with: 1 }, { flash: [1, .3, .2, .35], with: 1 }, { wait: .8 }, { sfx: 'warn' }, { shake: 1.6, with: 1 },
    { spawn: 'simyeon', x: x + 260, face: -1, stance: 'heavy' }, { walk: 'simyeon', to: x + 170, speed: 120 },
    { say: [
      { who: 'simyeon', text: '선장님. 더 이상 항해를 이어가기 어렵겠습니다.' },
      { who: 'godong', text: '그런가.' },
      { who: 'godong', text: '오랫동안 우리와 함께해 온 배였는데 말이지.', expr: 'sad' },
    ] },
    { spawn: 'owsailor', x: x - 260, face: -1 }, { spawn: 'owmate', x: x - 300, face: -1, with: 1 }, { walk: 'owsailor', to: -60, speed: 220 }, { walk: 'owmate', to: -60, speed: 210, with: 1 },
    { caption: '관중과 선원들이 서로 손을 잡고 차례로 경기장을 빠져나간다.', dur: 3 },
    { walk: 'godong', to: x - 600, speed: 80 }, { walk: 'simyeon', to: x - 620, speed: 80, with: 1 },
    { title: '"빨리 탈출하자!"', sub: 'ESCAPE THE LEVIATHAN', dur: 3 },
    { act: () => { oceanStep(d, 'escape'); c.save(); W.toast('10층 끝의 큰 창문으로! (▼ 표시)', '#ffd65a'); } },
    { bars: 0 },
  ];
}
// at the great window: no controls from here; a cartoon of sea and spray, and you are on the pier; then she goes down
export function escapeCine(W) {
  const c = W.c, d = c.d;
  return [
    { bars: 1 }, { walk: 'me', to: ESCAPE_X - 20, speed: 120 }, { sfx: 'whoosh' }, { flash: [1, 1, 1, .9] }, { dark: 1 }, { sfx: 'splash' },
    { caption: '창문 너머, 파란 바다. 물보라.', dur: 2 },
    { at: 'street', x: 2200 }, { cam: 1960, dur: .01 }, { dark: 0 }, { sfx: 'splash' }, { shake: .5, with: 1 },
    { caption: '…정신을 차려 보니 부두 위였다. 흠뻑 젖은 채, 벨트는 그대로.', dur: 3.2 },
    ...sinkingSteps(W),
  ];
}
// the LEVIATHAN goes down: her lights go out one by one, the flag, the last horn, the soft theme
export function sinkingSteps(W) {
  const c = W.c, d = c.d;
  return [
    { music: 'shipSoft' }, { cam: 1980, dur: 1.4 },
    { fx: { sink: { dur: 11 } } }, { wait: 2.6 }, { sfx: 'horn' }, { wait: 3.2 }, { sfx: 'horn' }, { wait: 4.4 },
    { title: 'THE END OF OCEAN WRESTLING', sub: '선항 레슬링 에피소드 종료', dur: 4.4 },
    { fx: { shipGone: 1 } },
    { act: () => { oceanStep(d, 'sunk'); d.fame += 30; W.toast('선장 고동을 꺾었다! 명성 +30', '#ffd65a'); c.save(); } },
    { cam: null }, { bars: 0 },
  ];
}
export function sinkingCine(W) { return [{ bars: 1 }, ...sinkingSteps(W)]; }
// the boats come in: everyone came back. What became of each of them, and the sign that goes up at the old pier
export function fatesCine(W) {
  const c = W.c, d = c.d, x0 = 1960;
  const F = [
    ['haemu', '해무', '새로운 레슬링 단체에 도전하겠다며 첫 배를 탔다.'],
    ['heungnin', '흑린', '어느 단체에도 속하지 않는 자유 레슬러가 되었다.'],
    ['jeokgap', '적갑', '항구의 레슬러들과 정식 경기를 잡기 시작했다.'],
    ['cheongchang', '청창', '더 강한 상대를 찾아 여행을 떠났다.'],
    ['whiteivory', '쇄파', '이제는 계급이 아니라 자기 이름으로 경쟁한다.'],
    ['baegan', '백안', '새로운 경기 무대를 찾아 떠났다.'],
    ['mukhae', '묵해', '세상의 여러 레슬링 문화를 경험하러 갔다.'],
    ['simyeon', '심연', '고동과 함께 새로운 삶을 준비한다.'],
  ];
  return [
    { bars: 1 }, { at: 'street', x: 1900 }, { cam: x0 - 320, dur: .01 }, { music: 'shipSoft' },
    { caption: '다음 날 아침. 구명정들이 하나둘 부두에 닿았다. 선원도, 관중도, 간부들도 모두 무사했다.', dur: 3.6 },
    ...F.flatMap(([id, , t], i) => [{ spawn: id, x: 2300 + i * 6, face: -1 }, { walk: id, to: x0 - 120 + i * 44, speed: 140 }, { caption: `${CHARS[id] || ''} — ${t}`, dur: 2.4 }]),
    { spawn: 'heugik', x: 2310, face: -1 }, { walk: 'heugik', to: x0 + 260, speed: 120 }, { spawn: 'beggar', x: x0 + 420, face: -1, stance: 'elder' }, { walk: 'beggar', to: x0 + 300, speed: 40 },
    { say: [{ who: 'heugik', text: '……역조?', expr: 'sad' }, { act: () => { NPCS.beggar.name = '역조'; } }, { who: 'beggar', text: '오랜만이군, 흑익. …무사해서 다행일세.' }] },
    { caption: '흑익 — 오래전의 동료, 역조와 다시 만났다.', dur: 3 },
    { spawn: 'godongOld', x: 2320, face: -1, stance: 'calm' }, { walk: 'godongOld', to: x0 + 160, speed: 60 },
    { caption: '고동 — 선장의 자리에서 물러나, 자신의 지난 항해를 돌아보기로 했다.', dur: 3.4 },
    { say: [{ who: 'beggar', text: '자네, 우리 도장에 언제든 오게. 이제는 제대로 가르칠 수 있을 것 같으니.' }] },
    { act: () => { oceanStep(d, 'rebuild'); harborBegin(d); c.save(); } },
    { caption: '그날 오후, 무너진 옛 부두 앞에 표지판 하나가 세워졌다. 등대 돔에도 새 지붕이 올라갔다.', dur: 3.2 },
    { act: () => W.toast('부두 표지판 — 항구 재건 (등대 돔 오른쪽 끝) · 선항 선수들과 친선 경기도 할 수 있다', '#49d6ff') },
    { cam: null }, { music: 'street' }, { bars: 0 },
  ];
}
const CHARS = { haemu: '해무', heungnin: '흑린', jeokgap: '적갑', cheongchang: '청창', whiteivory: '쇄파', baegan: '백안', mukhae: '묵해', simyeon: '심연' };
export const w3Ocean = oceanOf;
