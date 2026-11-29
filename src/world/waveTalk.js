// What people say about 선항 레슬링, wave by wave, and the LEVIATHAN's own people (the guard at the gangway, the
// purser, the cook, the arcade's host, the prop dealer, the chief, the crew). talk() in npcs.js asks this first: an
// array replaces the usual talk, { pre: [...] } goes in front of it, null leaves it alone.
import { fmtMoney, pick } from '../core/util.js';
import { CHARACTERS } from '../data/characters.js';
import { OCEAN, oceanState, waveOf, stateAtLeast, hasTicket, ticketPrice, giveTicket, bossMissing, cleared, oceanOf, afterSinking } from './ocean.js';
import { floorOfLoc, chiefJobsLeft, crewLine, FLOORS } from './leviathan.js';

const once = (d, k) => { const o = oceanOf(d), L = o.lines || (o.lines = {}); if (L[k]) return false; L[k] = d.day; return true; };
const AFTER = ['jeokgap', 'heungnin', 'whiteivory', 'heugik'];   // the officers who stayed in the harbour
export const stayedInTown = d => (afterSinking(d) ? AFTER : []);

export function oceanTalk(id, c, W) {
  const d = c.d, s = oceanState(d), w = waveOf(d), fl = floorOfLoc(W ? W.loc : '');
  const S = (text, o = {}) => Object.assign({ who: id, text }, o);
  // ---- the LEVIATHAN's people ----
  switch (id) {
    case 'shipGuard': return guardTalk(c, W, S, w);
    case 'shipPurser': return [S(w === 1 ? '리바이어던에 오신 걸 환영합니다. 10층짜리 배지요. 이번 원정에서 손님께 열린 곳은 3층까지입니다.' : w === 2 ? '또 뵙는군요. 이번엔 7층까지 열렸습니다. 사장님은… 위에 계십니다. 제 입으로는 거기까지만.' : '철갑을 둘렀지만, 아래층 배관은 아직 공사 중입니다. 10층까지 열렸습니다. 부디 몸조심하시길.'),
      S('각 층의 필수 경기를 이기면 위층 계단이 열립니다. 지난 원정에서 이긴 층은 다시 이기실 필요 없습니다. 층 안내는 지도(M)를 보시면 됩니다.')];
    case 'shipCook': return [S(pick(['만선관에 어서 와! 바다 위에선 밥이 곧 체력이야. 선원들도 링에 오르기 전엔 다 여기 들르지.', '오늘 수프는 선장님 입맛대로 짜게 끓였어. 싱거운 건 육지에서나 먹으라고.', w >= 2 ? '해무 갑판장님이 요즘 여기서 밥을 드셔. 진 날엔 두 그릇 드시지.' : '네가 그 항구 챔피언이야? 배고프면 아무리 강해도 소용없어.'])), { act: () => W.openShipShop('diner') }];
    case 'arcadeHost': { const B = (d.ow && d.ow.arcadeBest) || {}; return [S('갑판 오락실이에요. 왼쪽 둘은 실력 게임, 점수대로 정해진 상품이 기계마다 하루 한 번 나가요.'), S('오른쪽 둘은 판돈을 거는 테이블이에요. 슬롯은 J로 릴을 하나씩 멈추고, 하이로우는 다음 카드가 높을지 낮을지 맞히죠. 길게 하면 집이 조금 이겨요. 적당히!'), S(`실력 게임 최고 기록 — 리듬 ${B.arcRhythm || 0} · 고래 잡기 ${B.arcTiming || 0}.`)]; }
    case 'propDealer': return [S(w === 3 ? '네 얼굴은 이제 이 배에서 모르는 사람이 없지. 특별히 보여 주지. 비싸지만 확실한 놈들이야.' : '닻과 의자에 온 걸 환영해. 소품을 쓰는 경기에서만 꺼내 쓸 수 있어. 다음 그런 경기 때 네 코너에 놓여 있을 거다.'), { act: () => W.openShipShop('props') }];
    case 'cabinBoy': return [S(w === 3 ? '챔피언님! 선장님이랑 붙으신다면서요? 저… 저랑 한 판만 해 주실 수 있어요? 연습 삼아서요!' : '저, 견습 선원 물결이에요. 챔피언 경기 몰래 봤어요. 친선 경기 한 번만 해 주시면 안 돼요?'),
      { choice: [{ label: '친선 경기를 해 준다', act: () => W.shipFriendly('owsailor', '견습 선원과의 친선 경기') }, { label: '다음에', go: [S('넵! 다음에 꼭이요!')] }] }];
    case 'maskedCaptain': return [S('……')];
    case 'godongOld': return [S(pick(['…바다를 보고 있었다. 이렇게 오래 본 적이 없더군.', '배가 없으니 파도가 다르게 보여. 이상한 일이지.', '네 경기는 아직도 귀에 남아 있다. 관중이 네 이름을 부르던 소리도.']))];
  }
  // ---- on board ----
  if (fl) {
    if (id === 'owchief') return chiefTalk(c, W, S, w, fl);
    if (id === 'owsailor' || id === 'owmate') return [S(crewLine(d, fl))];
    if (id === 'dohyun') return [S('…너만 이 배에 오르는 줄 알았냐? 2층까지는 와 봤다. 그 위는 아직이지만.'), S('사장님은 네가 구해. 나는 나대로 올라갈 테니까.')];
    const C = CHARACTERS[id];
    if (C && C.ow) {
      const boss = (FLOORS[fl] && FLOORS[fl].boss) || [];
      if (boss.includes(id) && !cleared(d, id)) return [S(C.lines.intro), { act: () => W.shipGate(fl, id) }];
      return [S(AFTER_SHIP[id] ? AFTER_SHIP[id](w) : C.lines.lose)];
    }
  }
  // ---- the town, wave by wave ----
  const omens = s === 'INVASION_WARNING' || s === 'FIRST_INVASION_PENDING', final = stateAtLeast(d, 'FINAL_INVASION') && !stateAtLeast(d, 'GODONG_DEFEATED');
  switch (id) {
    case 'oldman': if (omens) return [S('우리 새로운 챔피언이 탄생했구먼.'), S('그런데 바다에 뭔가 이상한 소리가 들리지 않나?')];
      if (w) return [S(w === 3 ? '흰긴수염고래… 저 문장은 젊을 때 딱 한 번 봤네. 바다의 왕이 직접 나섰다는 뜻이지.' : '저렇게 큰 배는 등대를 40년 지키면서 처음 보네. 부두가 버틸지 모르겠구먼.')];
      break;
    case 'auntie': if (omens) return { pre: [S('어젯밤 바다에서 뱃고동 소리 들었어? 우리 가게 국자가 다 떨렸다니까.')] }; if (w === 1) return { pre: [S('가게 앞 차양이 다 찢어졌어! 그 배가 일으킨 파도 때문에. …그래도 장사는 해야지.')] }; break;
    case 'beggar':
      if (omens) return { pre: [S('저 소리는……'), S('아무것도 아닐세. 자네도 너무 무리하지 말게.')] };
      if (s === 'FIRST_RETREAT' && once(d, 'beggarHaemu')) return { pre: [S('해무를 이겼다고?'), S('잘했네.'), S('하지만 그들이 그것만으로 물러날 집단이라면 좋겠군.')] };
      if (stateAtLeast(d, 'SHIP_SUNK') && once(d, 'beggarTrainer')) return { pre: [S('이제는 숨길 것도 없지. 언제든 도장으로 오게. 이번엔 제대로 가르쳐 주겠네.')] };
      break;
    case 'dohyun':
      if (s === 'FIRST_RETREAT' && once(d, 'rivalW1')) return [S('흥. 그렇다고 내가 널 이기지 못할 거라고 생각하지 마.'), S('그래도 우리 도시의 챔피언이 체면은 지켰군.', { expr: 'smug' })];
      if (bossMissing(d)) return [S('사장님이 잡혀갔다며? …나도 그 배에 올라 봤는데, 2층에서 막혔다.'), S('네가 가. 사장님 구해 오면, 그다음은 우리 차례다.', { expr: 'fierce' })];
      if ((s === 'SECOND_RETREAT' || s === 'FINAL_INVASION_PENDING') && once(d, 'rivalCalm2')) return [S('야항 녀석들이랑 얘기해 봤다. 그 배가 또 오면 우리도 가만있지 않을 거다.'), S('…필요하면 불러. 이번 한 번만 같은 편 해 주지.')];
      if (final) return [S('내가 이겨야 할 녀석이 다른 도시에서 온 사람한테 질 수는 없잖아.'), S('이기고 돌아와. 우리 승부는 아직 안 끝났으니까.', { expr: 'fierce' })];
      break;
    case 'boss': if (final && once(d, 'bossFinal')) return { pre: [S('이번에는 꼭 나를 위해서일 필요는 없네.'), S('자네가 원하는 경기를 하고 오게.')] }; break;
    case 'donghwa': if (final) return [S('저 배의 선장은 지금까지 만났던 상대들과는 다를 것이다.'), S('야항의 아이들이 먼저 쓰러졌다. 그 몫까지 부탁한다는 말은 하지 않겠다. 네 경기를 해라.')]; break;
    case 'fogking': if (final) return [S('……저 배의 선장은 지금까지 만났던 상대들과는 다를 것이다.'), S('……너와의 결판은 미뤄 두지. 야항의 이름으로, 저 배가 먼저다.')]; break;
    case 'trainer': if (bossMissing(d)) return { pre: [S('사장님이 없는 동안은 내가 체육관을 맡는다. 계약서는 못 써 주지만 훈련은 평소대로다.'), S('돈이 필요하면 리바이어던 1층의 선원장을 찾아가 봐라. 그쪽에서 경기를 잡아 준다더군.')] }; break;
    case 'janitor': if (s === 'SECOND_INVASION') return [S('사장실은 손대지 말라더라고. 책상 위에 편지가 있어… 네가 먼저 봐야 할 것 같아서.')]; break;
    case 'fankid': if (w) return { pre: [S(w === 3 ? '그 배, 이번엔 철갑을 둘렀대요! 그래도 챔피언이 이길 거죠? 그쵸?' : '선항 배가 또 왔대요! 챔피언, 이겨 주세요!', { expr: 'happy' })] }; break;
  }
  // ---- after the sinking: the officers who stayed in the harbour ----
  if (stayedInTown(d).includes(id)) return formerTalk(c, W, S, id);
  return null;
}
// the guard at the gangway: scorn, then a face he knows, then a challenger the captain has sent for
function guardTalk(c, W, S, w) {
  const d = c.d, p = ticketPrice(d);
  if (!w) return [S('…배는 떠났다.')];
  if (stateAtLeast(d, 'GODONG_DEFEATED')) return [S('……가라. 배가 기울고 있다.')];
  if (hasTicket(d)) return [S(w === 1 ? '표는 확인했다. 이번 원정 동안은 드나들어도 된다.' : w === 2 ? '들어가라. 사장은 7층에 있다. …난 아무 말도 안 했다.' : '들어가라, 도전자.')];
  if (w === 3) return [S('선장님의 명이다. 너는 정식 도전자다.'), S('이번엔 표가 필요 없다. 들어가라.'), { act: () => { giveTicket(d); c.save(); W.toast('정식 도전자 — 리바이어던 승선 허가', '#9fd6ff'); } }];
  const lines = w === 1 ? [S('이곳은 선항 레슬링이다.'), S('들어가고 싶다면 입장료부터 내도록.')] : [S('또 왔군, 챔피언. 얼굴은 기억하지.'), S('이번 원정의 승선권은 따로다. 사장을 찾으러 왔다면 더 묻지 않겠다.')];
  return [...lines, { prompt: `리바이어던 승선권 ${fmtMoney(p)} (이번 원정 동안 계속 유효)`, choice: [
    { label: `입장료를 낸다 (${fmtMoney(p)})`, act: () => W.buyTicket() },
    { label: '돈 대신 실력을 보여 준다 (부두에서 선원과 한 판)', go: [S('…돈이 없나, 아니면 배짱인가. 좋다. 저 선원을 부두 위에서 눕혀 봐라. 이기면 공짜로 태워 주지.'), { act: () => W.ticketFight() }] },
    { label: '그만둔다', go: [S('언제든 와라. 배는 기다리지 않지만.')] },
  ] }];
}
// the chief on the 1st floor: the rules in the first wave; his contracts while the boss is missing
function chiefTalk(c, W, S, w, fl) {
  const d = c.d;
  if (fl !== 1) return [S('여긴 내 층이 아니다. 내려와서 얘기하자.')];
  if (bossMissing(d)) {
    const L = chiefJobsLeft(d);
    return [S('사장이 없어서 계약 받을 데가 없다며? 우리 배의 계약이라도 하겠나. 1층부터 3층까지, 실력대로 골라라.'), { prompt: '선원장의 경기 계약', choice: L.map(j => ({ label: `${j.label} (${fmtMoney(j.reward)})`, act: () => W.startShipJob(j) })).concat([{ label: '그만둔다', go: [S('돈이 궁해지면 다시 와라.')] }]) }];
  }
  if (w === 1) return [S(cleared(d, 'f1') ? '1층은 통과다. 2층으로 가 봐라. 식당도 오락실도 있다. 돈 쓰는 법은 거기서 배워.' : '1층 경기장에서 일반 선원과 붙어 봐라. 우리 링이 어떤지 알게 될 거다.'), S('잊지 마라. 링 밖 10카운트가 없다. 소품을 쓰는 경기도 있다. 층마다 이기는 방법이 다르다.')];
  if (w === 3) return [S('…끝까지 올라갈 생각이군. 선장님께 안부 전해 달라고는 안 하겠다. 직접 만나라.')];
  return [S('또 보는군. 이번엔 사장을 구하러 왔다지.')];
}
// beaten officers met again on board, wave by wave
const AFTER_SHIP = {
  haemu: w => (w >= 2 ? '…그날 일은 꺼내지 마. 지금은 밥 먹는 중이다. 위층 놈들은 나 같지 않아. 조심해.' : '…두 번 보자는 말은 안 하겠다.'),
  heungnin: w => (w >= 3 ? '흐흐, 또 왔네. 이번엔 위층에서 진짜 괴물들이 기다려. 구경 갈 거야.' : '철창은 재밌었지? 다음엔 더 재밌는 규칙을 생각해 둘게.'),
  jeokgap: () => '좋은 경기였다. 위층 녀석들도 정정당당하게 상대해 주길 바란다.',
  cheongchang: () => '다음엔 내가 따라잡는다. 그때까지 지지 마라.',
  whiteivory: () => '…그 자리, 내 실력으로 지킬 거다. 그 사람 그늘 따위 없이.',
  heugik: () => '…역조 이야기를 한 건 처음이다. 이상하게 후련하군.',
  baegan: () => '질서는 다시 쓰였다. 네가 썼지.',
  mukhae: () => '하하, 이 배에서 이렇게 웃어 본 게 얼마 만인지.',
  simyeon: () => '선장님께 가라.',
};
// after the sinking: a friendly match in the gym's ring, or a place in the gym (they stay on in the lobby)
function formerTalk(c, W, S, id) {
  const d = c.d, o = oceanOf(d), inv = o.invited || (o.invited = {}), C = CHARACTERS[id];
  const greet = { jeokgap: '배는 없어도 링은 있다. 이 항구의 레슬러들과 정식 경기를 잡아 보려고 한다.', heungnin: '이제 어느 배에도 안 속해. 자유 레슬러지. 규칙은 내가 정하고.', whiteivory: '계급이 없어졌다. 이제는 쇄파라는 이름 하나로 싸운다.', heugik: '…역조 녀석 도장 바닥을 닦고 있다. 이상하게 이게 편하군.' }[id] || C.lines.intro;
  return [S(greet), { choice: [
    { label: '친선 경기 (항구 체육관 링)', act: () => W.startMatch('free', { opp: id, oppName: C.name, reward: 20000 + d.season * 5000, fame: 2, mode: 'single', arena: 'hall', difficulty: d.season >= 2 ? 'expert' : 'hard', kind: 'free' }) },
    ...(inv[id] ? [] : [{ label: '우리 체육관에 초대한다', go: [{ act: () => { inv[id] = d.day; c.save(); W.toast(`${C.name}이(가) 항구 체육관에 드나들기 시작했다`, '#9be36b'); } }, S('…패배하고 쫓겨난 놈을 받아 주겠다고? 역조는 그런 말을 못 들었다던데.'), S('좋다. 신세 지지. 링은 내가 닦아 두마.')] }]),
    { label: '그만둔다', go: [] },
  ] }];
}
export const waveTalkOcean = OCEAN;
