// THE FIRST WAVE. The champion's ceremony, the omens (a horn, a shape far out on the sea), the official match cut short,
// the LEVIATHAN at the pier, CHAMPION VS OCEAN WRESTLING, the challenge left behind, the first boarding, 해무 on the
// 3rd floor and the first retreat. Each function returns a Cutscene script (Cutscene.js); the lines in quotes in the
// design are used as written. W: the town scene.
import { josa } from '../core/util.js';
import { OCEAN, oceanStep, oceanOf } from './ocean.js';
import { SHIP_GANGWAY } from './shipView.js';

// DAY 0: the belt. The commentator, the boss, the press and the first fan.
export function ceremonyCine(W) {
  const d = W.c.d, x = W.player.x;
  return [
    { bars: 1 }, { music: 'title' },
    { title: '새로운 챔피언이 탄생했습니다!', sub: `항구 헤비급 챔피언 — ${d.name}`, dur: 3 },
    { spawn: 'boss', x: x + 150, face: -1 }, { spawn: 'reporter', x: x - 140, face: 1, with: 1 }, { spawn: 'fankid', x: x - 180, face: 1, stance: 'cheer', with: 1 },
    { walk: 'boss', to: x + 46, speed: 80 },
    { face: 'me', dir: 'boss' },
    { say: [
      { who: 'boss', text: `${josa(d.name, '이/가')} 해냈다! 내가 처음 봤을 때부터 알아봤지. …아마도.`, expr: 'happy' },
      { who: 'boss', text: '이 벨트는 이제 네 거다. 항구 사람들 모두가 너를 본다. 부끄럽지 않게 들고 다녀.' },
      { who: 'reporter', text: '항구 신문 민 기자입니다! 챔피언, 한마디만요!' },
      { prompt: '첫 인터뷰', choice: [
        { label: '"이 항구는 내가 지킨다."', go: [{ who: 'reporter', text: '멋진데요! 1면이에요!', expr: 'happy' }, { act: () => { d.fame += 3; } }] },
        { label: '"아직 시작일 뿐이다."', go: [{ who: 'reporter', text: '겸손한 챔피언이라… 독자들이 좋아하겠네요.' }, { act: () => { d.fame += 2; } }] },
        { label: '"…배고프다."', go: [{ who: 'fankid', text: '챔피언도 배고프대! 순덕 이모네 가요!', expr: 'happy' }, { act: () => { d.fame += 1; } }] },
      ] },
      { who: 'fankid', text: '챔피언이다아! 내일 학교에서 다 자랑할 거예요!', expr: 'happy' },
    ] },
    { caption: '포스터가 바뀌고, 로비에 팬들이 찾아오기 시작했다.', dur: 3 },
    { bars: 0 }, { act: () => { d.flags.ceremony = 1; W.c.save(); } },
  ];
}
// DAY 2: on the street, a horn from far out at sea, and a shape on the horizon that is gone again
export function warningCine(W) {
  const c = W.c, d = c.d;
  return [
    { bars: 1 }, { cam: 1260, dur: 1.6 }, { fx: { silhouette: 1 } },
    { sfx: 'horn' }, { shake: .3, with: 1 }, { wait: 1.2 },
    { caption: '…부우우웅—. 먼바다에서 낮고 긴 경적이 울렸다.', dur: 3 },
    { sfx: 'horn' }, { wait: 1.4 },
    { say: [
      { who: 'oldman', text: '우리 새로운 챔피언이 탄생했구먼.' },
      { who: 'oldman', text: '그런데 바다에 뭔가 이상한 소리가 들리지 않나?' },
      { who: 'me', text: '…방금 저기, 안개 속에 뭔가 있었는데.' },
    ] },
    { fx: { silhouette: 0 } }, { caption: '수평선의 그림자는 안개 속으로 사라졌다.', dur: 2.6 },
    { cam: null }, { bars: 0 }, { act: () => { oceanStep(d, 'heard'); c.save(); } },
  ];
}
// DAY 3: the official match was cut short. The camera at the harbour: the LEVIATHAN comes in, the pier and the
// shop fronts are battered; back in the hall, the lights go out (the special match opens in the dark)
export function invasionCine(W, onFight) {
  const d = W.c.d;
  return [
    { bars: 1 }, { at: 'street', x: 1760 }, { music: null }, { cam: 1640, dur: .01 },
    { fx: { shipArrive: { dur: 5.2, look: 1 } } }, { sfx: 'horn' }, { shake: .9, with: 1 },
    { cam: 2140, dur: 4.8 }, { wait: .6, with: 1 }, { sfx: 'horn' },
    { fx: { scars: 1 } }, { shake: 1.2 }, { sfx: 'wave', with: 1 }, { flash: [.6, .7, 1, .35], with: 1 },
    { title: 'THE FIRST WAVE', sub: '첫 번째 침공 — 리바이어던', dur: 3.2 },
    { caption: '부두에 닿은 거대한 배가 일으킨 파도가 가게 앞과 부두를 휩쓸었다.', dur: 3.2 },
    { cam: 1900, dur: 1.2 }, { sfx: 'ko' }, { shake: 1.4, with: 1 }, { caption: '…그리고 등대 돔의 지붕이 무너져 내렸다. 챔피언의 무대가.', dur: 3.4 },
    { caption: '화면 밖까지 이어지는 선체. 열 층 높이의 객실. 흰 고래의 깃발.', dur: 3 },
    { at: 'arena', x: 700 }, { dark: 1 }, { wait: .9 },
    { caption: '…경기장의 불이 꺼졌다.', dur: 2 },
    { bars: 0 }, { act: onFight },
  ];
}
// the special match: the chief and two sailors in the ring, chairs in hand (MatchManager lays the original opponent
// out on the floor); before the bell the chief speaks
export function specialTalk() {
  return { opp: 'owchief', lines: [
    { who: 'owchief', text: '여기에 볼거리가 있다는 소문을 들었다.' },
    { who: 'owchief', text: '네가 이 도시의 챔피언이냐?' },
    { who: 'owchief', text: '실력 좀 볼까.', expr: 'fierce' },
  ], choices: [
    { label: '"남의 경기를 망쳐 놓고 볼거리라고?"', reply: '이게 우리 방식이다. 마음에 안 들면 이겨 봐라.', fx: 'taunt' },
    { label: '"셋이든 넷이든 덤벼."', reply: '좋은 배짱이군. 그게 언제까지 가나 보자.', fx: 'taunt' },
    { label: '"……" (벨트를 고쳐 맨다)', reply: '흥. 말보다 몸이 먼저인 녀석이군.', fx: 'stare' },
  ] };
}
// after the special match: the chief leaves the challenge with the crest on it; the boss explains; the goal
export function afterSpecialCine(W, won) {
  const c = W.c, d = c.d, x = W.player.x;
  return [
    { bars: 1 }, { spawn: 'owchief', x: x + 200, face: -1 }, { walk: 'owchief', to: x + 56, speed: 90 },
    { face: 'me', dir: 'owchief' },
    { say: [
      ...(won ? [{ who: 'owchief', text: '…셋을 상대로 버텨 냈군. 소문만은 아니었어.', expr: 'hurt' }] : [{ who: 'owchief', text: '이 정도인가. 그래도 끝까지 서 있으려고는 하더군.' }]),
      { who: null, name: '도전장', text: '흰 고래의 문장이 찍힌 두꺼운 종이. "선항 레슬링 — 리바이어던 승선을 허락한다."' },
      { who: 'owchief', text: '우리 배에서 기다리지.' },
      { who: 'owchief', text: '네가 하던 시시한 레슬링과는 다를 거다.', expr: 'smug' },
    ] },
    { walk: 'owchief', to: x + 320, speed: 120 }, { remove: 'owchief' },
    { spawn: 'boss', x: x - 220, face: 1 }, { walk: 'boss', to: x - 50, speed: 130 }, { face: 'me', dir: 'boss' },
    { say: [
      ...(won ? [] : [{ who: 'boss', text: '괜찮나?! 몸부터 추스르게. 한 선생한테 먼저 가 보고.', expr: 'sad' }]),
      { who: 'boss', text: '선항 레슬링…… 설마 그 녀석들이 여기까지 올 줄이야.', expr: 'sad' },
      { who: 'boss', text: '세계를 돌아다니며 다른 레슬링 단체와 경쟁하는 집단이네.' },
      { who: 'boss', text: '한때는 우리도 동경하던 단체였지.' },
      { who: 'boss', text: '하지만 지금은 자신들의 레슬링만이 최고라고 생각하는 모양이야.' },
      { who: 'boss', text: '부탁하네. 우리 레슬링도 결코 시시하지 않다는 걸 보여주게.' },
    ] },
    { title: '바다에서 온 도전자들', sub: '선항 레슬링에 승선하여 3층의 간부를 격파하라.', dur: 3.4 },
    { act: () => { W.toast('부두 끝 리바이어던 승선구 — 경호원에게 입장료', '#9fd6ff'); c.save(); } },
    { bars: 0 },
  ];
}
// the first time on board in each wave: the size of the place (wave 1); the wave-2 cage plays from wave2.js
export function boardCine(W) {
  const x = W.player.x;
  return [
    { bars: 1 }, { music: 'ship' }, { cam: 0, dur: .01 },
    { title: 'LEVIATHAN', sub: '선항 레슬링 — 리바이어던 승선 로비', dur: 3 },
    { cam: 620, dur: 4.2 }, { caption: '샹들리에, 흰 고래의 문장, 층마다 있는 링. 바다 위의 레슬링 도시였다.', dur: 3.6, with: 1 },
    { spawn: 'owchief', x: x + 220, face: -1 }, { walk: 'owchief', to: x + 60, speed: 90 }, { cam: null },
    { say: [
      { who: 'owchief', text: '왔군. 여기가 선항 레슬링이다.' },
      { who: 'owchief', text: '우리 링엔 링 밖 10카운트가 없다. 소품을 쓰는 경기도 있고, 층마다 이기는 방법이 다르지. 규칙은 경기 전에 꼭 확인해라.' },
      { who: 'owchief', text: '각 층의 필수 경기를 이기면 위층 계단이 열린다. 3층에서 해무 갑판장님이 기다리신다. …기다리시는 게 싫으신 분이지만.' },
    ] },
    { walk: 'owchief', to: 600, speed: 90 }, { bars: 0 },
    { act: () => W.toast('1층 경기장 — 오른쪽 큰 문', '#9fd6ff') },
  ];
}
// 해무 at the gate of the 3rd floor
export const haemuGate = () => [
  { who: 'haemu', text: '고작 지역 챔피언 하나 때문에 내가 직접 나서야 한다니.', expr: 'smug' },
  { who: 'haemu', text: '빨리 끝내도록 하지.' },
];
// in the ring with 해무: the sailors he calls, the 역류 he did not expect (cfg.talk)
export const haemuTalk = () => [
  { on: 'late', who: 'haemu', text: '얘들아, 올라와! 빨리 끝내자고!' },
  { on: 'tide', who: 'haemu', text: '잠깐…… 그 기술은? 그 녀석이 여기에 있을 리가 없잖아.', life: 3.6 },
];
// 해무 beaten: he runs to tell the captain; up in the stands the masked man is already gone; out to the gangway
export function haemuDownCine(W) {
  const x = W.player.x;
  return [
    { bars: 1 }, { spawn: 'haemu', x: x + 90, face: -1, stance: 'tech' }, { face: 'me', dir: 'haemu' },
    { say: [{ who: 'haemu', text: '제길…… 어서 선장님께 말씀드리지 않으면!', expr: 'hurt' }] },
    { walk: 'haemu', to: x + 420, speed: 200 },
    { caption: '관람석 꼭대기의 가면 쓴 사내도, 어느새 자리에서 사라지고 없었다.', dur: 3.2 },
    { caption: '선항 레슬링이 첫 번째 원정을 거둔다. 배가 떠나기 전에 내리자.', dur: 3 },
    { bars: 0 }, { act: () => W.toast('출구 — 1층 승선구로 내려가자', '#ffd65a') },
  ];
}
// off the ship, on the pier: the LEVIATHAN casts off — FIRST INVASION CLEARED
export function departureCine(W) {
  const c = W.c, d = c.d;
  return [
    { bars: 1 }, { cam: 1900, dur: 1.4 }, { music: 'ship' },
    { sfx: 'horn' }, { wait: 1 }, { fx: { shipGo: { dur: 7, look: 1 } } }, { sfx: 'horn' }, { sfx: 'wave', with: 1 },
    { wait: 3.4 },
    { title: 'FIRST INVASION CLEARED', sub: '선항 레슬링의 첫 번째 침공을 물리쳤다.', dur: 3.6 },
    { caption: '등대 돔은 아직 무너진 채다. 타이틀전은 당분간 지하 격투장에서 열린다.', dur: 3.2 },
    { act: () => { oceanStep(d, 'departure1'); d.fame += 10; W.toast('항구를 지켰다! 명성 +10', '#ffd65a'); c.save(); } },
    { fx: { shipGone: 1 } },
    { caption: '체육관은 임시로 손을 봤지만, 부두와 가게 앞의 상처는 아직 그대로다.', dur: 3.4 },
    { cam: null }, { music: 'street' }, { bars: 0 },
  ];
}
export const W1_GANGWAY = SHIP_GANGWAY;
export const W1_SPECIAL = OCEAN.special;
export const w1Ocean = oceanOf;
