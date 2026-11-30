// THE SECOND WAVE. The calm (the offer the boss turns down), the ship back with lights and flags, the wrecked office
// and the letter, the cage hoisted to the 7th floor, 흑린 and 적갑, 청창, 쇄파 and 흑익, 백안's two matches, the rescue,
// the blast and the ship limping away. The quoted lines of the design are used as written.
import { oceanStep, oceanOf } from './ocean.js';

// the calm: in the office, the boss with a thick envelope from the ship
export function proposalCine(W) {
  const c = W.c, d = c.d;
  return [
    { bars: 1 }, { face: 'boss', dir: 'me' },
    { say: [
      { who: 'boss', text: '마침 잘 왔네. 이걸 보게. 선항 레슬링에서 보낸 제안서야.' },
      { who: null, name: '제안서', text: '"항구 체육관의 운영권과 모든 경기 계약권을 선항 레슬링에 양도할 것. 대가로 계약금과 국제 무대 진출을 보장한다."' },
      { who: 'boss', text: '숫자가 0이 몇 개인지 세다가 눈이 아프더군. …하지만.' },
      { who: 'boss', text: '우리가 작다고 해서 우리의 레슬링까지 팔아넘길 수는 없지.', expr: 'fierce' },
      { who: 'boss', text: '여기는 자네뿐 아니라 수많은 신인들이 꿈을 시작하는 곳이니까.' },
      { act: () => W.game.audio.sfx('door') },
      { who: null, name: '', text: '사장은 제안서를 반으로 찢어 휴지통에 넣었다.' },
    ] },
    { bars: 0 }, { act: () => { oceanOf(d).proposal = d.day; c.save(); } },
  ];
}
// the lobby goes dark, a horn; the harbour: the ship back, brighter than before, with a crowd on the pier this time;
// back in the lobby, the office door hangs off its hinges
export function secondWaveCine(W) {
  const c = W.c, d = c.d;
  return [
    { bars: 1 }, { music: null }, { dark: 1 }, { sfx: 'horn' }, { wait: 1.4 },
    { at: 'street', x: 1700 }, { cam: 1700, dur: .01 }, { dark: 0 },
    { spawn: 'fankid', x: 1880, face: 1, stance: 'cheer' }, { spawn: 'reporter', x: 1930, face: 1, with: 1 }, { spawn: 'busker', x: 1990, face: 1, stance: 'cheer', with: 1 }, { spawn: 'owsailor', x: 2060, face: -1, stance: 'cheer', with: 1 },
    { fx: { shipArrive: { dur: 5, look: 2 } } }, { sfx: 'horn' }, { shake: .7, with: 1 }, { cam: 2140, dur: 4.6 },
    { caption: '더 많은 불빛, 더 많은 깃발, 커다란 전광판. 이번엔 선항을 보러 나온 구경꾼들까지 부두에 몰렸다.', dur: 3.6 },
    { title: 'THE SECOND INVASION', sub: '두 번째 파도', dur: 3.4 },
    { dark: 1 }, { at: 'lobby', x: 420 }, { act: () => { oceanStep(d, 'second'); c.save(); } }, { wait: .8 }, { dark: 0 }, { cam: 120, dur: 1.2 },
    { caption: '불이 다시 들어왔을 때, 사장실 문이 경첩째 떨어져 있었다.', dur: 3 },
    { spawn: 'janitor', x: 520, face: -1 },
    { say: [{ who: 'janitor', text: '사, 사장님 방이…! 내가 잠깐 자리를 비운 사이에 무슨 일이야!', expr: 'sad' }, { who: 'me', text: '…사장님은?' }] },
    { cam: null }, { bars: 0 }, { act: () => W.toast('사장실을 확인하자', '#ff8a8a') },
  ];
}
// the letter on the boss's desk (the office object): the quest changes
export function letterSteps(W) {
  const c = W.c, d = c.d;
  return [
    { who: null, name: '책상 위의 편지', text: '"우리의 제안을 거절했더군."' },
    { who: null, name: '책상 위의 편지', text: '"좋다. 이번에는 너희 챔피언의 실력으로 결정하지."' },
    { who: null, name: '책상 위의 편지', text: '"사장은 우리가 데려갔다."' },
    { who: null, name: '책상 위의 편지', text: '"구하고 싶다면 다시 선항으로 와라." — 제1항해사 백안' },
    { act: () => { oceanStep(d, 'letter'); c.save(); W.game.audio.sfx('warn'); W.playCine([{ bars: 1 }, { title: 'SAVE THE MANAGER', sub: '사장을 구출하라.', dur: 3.2 }, { bars: 0 }, { act: () => W.toast('사장이 없는 동안: 계약은 리바이어던 1층 선원장에게서 · 훈련장은 백 관장이 맡는다', '#9fd6ff') }]); } },
  ];
}
// the first time on board in the second wave: a giant cage comes down through the lobby with the boss in it, then
// rides up the ship and ends hanging over the 7th floor's ring
export function cageCine(W) {
  const c = W.c, d = c.d, x = W.player.x, back = { at: 'ship1', x };
  return [
    { bars: 1 }, { music: 'ship' }, { sfx: 'clang' }, { shake: .5, with: 1 },
    { fx: { cageDown: { x: Math.round(x + 140) } } }, { wait: 2.6 },
    { say: [
      { who: 'boss', text: '이봐! 자네!', expr: 'happy' },
      { who: 'boss', text: '여기까지 찾아왔구먼!', expr: 'happy' },
      { who: 'me', text: '사장님! 기다리세요, 지금—' },
    ] },
    { sfx: 'clang' }, { fx: { cageUp: 1 } }, { wait: 2.6 },
    { at: 'ship7', x: 300 }, { hide: 'me' }, { cam: 40, dur: .01 }, { cam: 120, dur: 2.2 },
    { caption: '케이지는 일곱 층을 거슬러 올라, 7층 경기장 위에 매달렸다.', dur: 3.2 },
    { title: 'THE SEVEN-FLOOR CHALLENGE', sub: '7층의 제1항해사를 이겨라.', dur: 3.4 },
    back, { cam: null }, { bars: 0 },
    { act: () => { oceanStep(d, 'letter'); c.save(); W.toast('4층부터 7층까지: 각 층의 간부를 이겨 위로', '#9fd6ff'); } },
  ];
}
// the officers at their gates (the lines of the design as written, a few of their own around them)
export const GATE_LINES = {
  heungnin: () => [{ who: 'heungnin', text: '어서 와. 4층 철창 갑판에 온 걸 환영해. 규칙은 많을수록 재밌지. 깰 게 많거든.', expr: 'smug' }, { who: 'heungnin', text: '철창 안에서 하자고. 밖으로 넘어가면 네 승리. 할 수 있으면.' }],
  jeokgap: () => [{ who: 'jeokgap', text: '나는 그저 링 위에서 강한 자와 경기하고 싶을 뿐이다.' }, { who: 'jeokgap', text: '이번 일까지 마음에 드는 것은 아니야.' }, { who: 'jeokgap', text: '정식 1대1이다. 소품도 난입도 없다.' }],
  cheongchang: () => [{ who: 'cheongchang', text: '아래층 녀석들은 아직도 널 지역 챔피언이라고 부르더군.' }, { who: 'cheongchang', text: '난 그렇게 생각하지 않아.' }, { who: 'cheongchang', text: '지금부터는 제대로 된 경기를 보여주지.', expr: 'fierce' }],
  whiteivory: () => [{ who: 'whiteivory', text: '제6갑판장 쇄파다. 그 자리의 옛 주인 이름은 꺼내지 마라.' }],
  heugik: () => [{ who: 'heugik', text: '…쇄파를 넘었나. 그럼 이번엔 내 차례군.' }, { who: 'heugik', text: '두 번 이겨야 끝난다. 날개를 접을 생각은 없다.' }],
  baegan: () => [{ who: 'baegan', text: '선항에는 실력으로 정해진 질서가 존재한다.' }, { who: 'baegan', text: '사장을 데려가고 싶다면 네가 그 질서를 넘어설 수 있다는 것을 증명해라.' }, { who: 'baegan', text: '두 경기다. 열쇠를 먼저 쥐는 래더 매치, 그리고 다운 매치. 둘 다 이겨야 한다.' }],
};
// in the ring: 쇄파 hears 역류 (and the boss cheers from his cage over the 7th floor's ring)
export const SWAEPA_TALK = () => [{ on: 'tide', who: 'whiteivory', text: '그 기술이 아직 남아 있었다고? 그 자리는 이제 내 자리다!', life: 3.6 }];
export const BAEGAN_TALK = () => [{ on: 'start', who: null, name: '케이지 속 사장', text: '힘내게! 자네라면 할 수 있어! …아, 줄이 좀 흔들리는군!' }];
// officers after the match they lost
export const AFTER_LINES = {
  heungnin: [{ who: 'heungnin', text: '흐흐… 오늘은 굴이 좁았네. 적갑 녀석한테도 이겨 봐. 그 녀석은 나처럼 놀아 주지 않아.' }],
  jeokgap: [{ who: 'jeokgap', text: '졌다. 변명은 없다. …좋은 경기였다.' }],
  cheongchang: [{ who: 'cheongchang', text: '…변명은 안 한다. 네가 더 빨랐고, 더 강했다.' }, { who: 'cheongchang', text: '위층으로 가. 이런 상대를 기다렸다고, 다들 그렇게 생각할 거다.' }],
  whiteivory: [{ who: 'whiteivory', text: '…이걸로 끝이 아니다. 나는 내 이름으로 이길 거다. 언젠가.', expr: 'hurt' }],
};
// 6th floor, the VIP lounge, the first time in this wave: 쇄파 and 흑익 about the one who held the 6th seat before
export function vipTalkCine(W) {
  const d = W.c.d;
  return [
    { bars: 1 }, { cam: 200, dur: 1.4 },
    { say: [
      { who: 'whiteivory', text: '언제까지 그 사람의 이야기만 할 겁니까?', expr: 'fierce' },
      { who: 'whiteivory', text: '지금 제6갑판장은 저라고요.' },
      { who: 'heugik', text: '그 자리는 네 것이 맞다.' },
      { who: 'heugik', text: '하지만 그 사람의 이야기를 지운다고 네 이야기가 더 위대해지는 것은 아니야.' },
      { who: 'whiteivory', text: '……! 손님이군. 들었나? 상관없어. 링에서 보자.' },
    ] },
    { cam: null }, { bars: 0 }, { act: () => { oceanOf(d).vipTalk = d.day; W.c.save(); } },
  ];
}
// 흑익 beaten: the little he says about the former 6th boatswain (for those who never met the old man in the alley too)
export function heugikStory(W) {
  const d = W.c.d, met = !!(d.beggar && d.beggar.lessons > 0);
  return [
    { who: 'heugik', text: '…그 녀석이었다면 웃었겠군.' },
    { who: 'heugik', text: '전 제6갑판장, 역조. 혹등고래라고 불렸지. 내 동료였다.' },
    { who: 'heugik', text: '이기는 것만이 레슬링이 아니라고, 상대와 관중과 함께 만드는 게 레슬링이라고 선장님께 대들었지. 몇 번이고.' },
    { who: 'heugik', text: '결국 배에서 내려졌다. 고향에서도 반겨 주는 사람이 없었다고 들었어. 그 뒤로는 소식이 끊겼고.' },
    ...(met ? [{ who: 'me', text: '(…골목 끝 도장의 영감이 떠올랐다.)' }] : []),
    { who: 'heugik', text: '7층으로 가라. 백안은 나보다 강하다. 그건 내가 보장하지.' },
  ];
}
// between 백안's two matches: a breath, the bandages if you have them, and the downs match
export const BAEGAN_BREAK = () => [{ who: 'baegan', text: '열쇠는 네 손에 있군. 하지만 아직 절반이다.' }, { who: 'baegan', text: '숨을 골라라. 다음은 핀폴 매치다. 먼저 두 번 어깨를 매트에 붙이는 쪽이 이긴다.' }];
// 백안 beaten twice: the cage is opened with the key you took; then the ship heaves, alarms, a cartoon blast — on the
// pier, the boss beside you, the LEVIATHAN limps away: SECOND INVASION CLEARED
export function rescueCine(W) {
  const c = W.c, d = c.d, x = W.player.x;
  return [
    { bars: 1 }, { spawn: 'baegan', x: x + 110, face: -1, stance: 'arms' }, { face: 'me', dir: 'baegan' },
    { say: [{ who: 'baegan', text: '내가 패배했다.' }, { who: 'baegan', text: '약속대로 사장을 데려가라.' }] },
    { cam: Math.max(0, x - 120), dur: 1 }, { sfx: 'clang' }, { act: () => { W.cageOpen = true; } }, { caption: '열쇠를 돌리자 케이지의 자물쇠가 철컥 열렸다.', dur: 2.4 },
    { spawn: 'boss', x: x + 40, face: -1 }, { face: 'me', dir: 'boss' },
    { say: [{ who: 'boss', text: '정말 해냈구먼!', expr: 'happy' }, { who: 'boss', text: '역시 자네에게 부탁하길 잘했어!', expr: 'happy' }] },
    { sfx: 'warn' }, { shake: 1.2, with: 1 }, { flash: [1, .3, .2, .4], with: 1 }, { wait: .6 }, { sfx: 'warn' }, { shake: 1.4, with: 1 },
    { caption: '배 전체가 크게 흔들리고 경보음이 울린다!', dur: 2 },
    { sfx: 'ko' }, { flash: [1, .9, .6, .9], with: 1 }, { shake: 2, with: 1 }, { dark: 1 }, { wait: .8 },
    { at: 'street', x: 2240 }, { spawn: 'boss', x: 2200, face: 1 }, { cam: 1960, dur: .01 }, { dark: 0 },
    { fx: { shipGo: { dur: 7, look: 2, damaged: 1 } } }, { sfx: 'horn' }, { wait: 1.6 },
    { caption: '연기를 뿜으며, 리바이어던이 항구에서 물러난다.', dur: 3 },
    { title: 'SECOND INVASION CLEARED', sub: '사장을 구해 냈다.', dur: 3.6 },
    { act: () => { oceanStep(d, 'retreat2'); d.fame += 15; W.toast('사장 구출! 명성 +15 · 사장실의 계약이 다시 열린다', '#ffd65a'); c.save(); } },
    { cam: null }, { music: 'street' }, { bars: 0 },
  ];
}
// if the rescue was cut off before the pier (a skip, a reload): the end of it, on the street
export function retreatTwoCine(W) {
  const c = W.c, d = c.d;
  return [
    { bars: 1 }, { cam: 1960, dur: 1 }, { fx: { shipGo: { dur: 6, look: 2, damaged: 1 } } }, { sfx: 'horn' }, { wait: 2.4 },
    { title: 'SECOND INVASION CLEARED', sub: '사장을 구해 냈다.', dur: 3.2 },
    { act: () => { if (oceanStep(d, 'retreat2')) { d.fame += 15; c.save(); } } }, { cam: null }, { bars: 0 },
  ];
}
// the boss is back in his lobby: the trainer, the janitor, the fans; then his usual line again
export function welcomeCine(W) {
  const c = W.c, d = c.d, x = W.player.x;
  return [
    { bars: 1 }, { music: 'lobby' },
    { spawn: 'trainer', x: x - 120, face: 1, stance: 'hips' }, { spawn: 'janitor', x: x - 170, face: 1, with: 1 }, { spawn: 'fankid', x: x + 130, face: -1, stance: 'cheer', with: 1 },
    { spawn: 'boss', x: x + 220, face: -1 }, { walk: 'boss', to: x + 50, speed: 90 }, { face: 'me', dir: 'boss' },
    { say: [
      { who: 'fankid', text: '사장님이다아! 돌아왔다!', expr: 'happy' },
      { who: 'trainer', text: '체육관은 내가 지켰수다. 사장님 화분 물도 줬고.' },
      { who: 'janitor', text: '문짝도 새로 달았습니다! 이번엔 수플렉스해도 안 떨어질 겁니다!' },
      { who: 'boss', text: '허허… 다들 고맙네. 그리고 자네.', expr: 'happy' },
      { who: 'boss', text: '케이지 안에서 다 봤네. 일곱 층을 혼자 올라왔지. 그런 걸 보려고 내가 이 일을 하는 거야.' },
      { who: 'boss', text: '자, 오늘도 멋진 경기 한 번 만들어 보자고!', expr: 'happy' },
    ] },
    { bars: 0 }, { act: () => { oceanOf(d).welcomed = d.day; c.save(); } },
  ];
}
export const w2Ocean = oceanOf;
