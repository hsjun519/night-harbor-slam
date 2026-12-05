// The LEVIATHAN: 선항 레슬링's ship, ten floors you walk like any place in town (ship1 … ship10, and the captain's
// cabin the cutscenes cut to). Each floor is data: its size, its stairs, its ring gate, the things to use, who stands
// there in each wave, and the matches the gate offers. The painters draw each floor once (baked like the town); the
// live hooks draw what moves (the sea through the hull, the jellyfish, the boss's cage, the alarms).
import { LOCATIONS, FLOOR } from './locations.js';
import { RNG, clamp } from '../core/util.js';
import { rect, bands, dither, line, ellipse, poly, neon, lamp, poster, box, shelf, sofa, door, board, trophy, plant, glow, planks } from '../render/painter.js';
import { shade, mixHex } from '../render/palette.js';
import { drawText } from '../render/pixelfont.js';
import { SHIP_THEME, EMBLEM_OF, drawEmblem, porthole, brassRail, chandelier, crestPlate, bigGate, seaStrip, drawCage } from '../render/shipArt.js';
import { OCEAN, FLOOR_PLAN, waveOf, floorOpen, floorDone, cleared, oceanState, stateAtLeast, chainOf, bossMissing } from './ocean.js';
import { CHARACTERS } from '../data/characters.js';
import { SHIP_GANGWAY } from './shipView.js';

// ---- the floors: width, the ring gate, the officers who hold it -------------------------------------------------
export const FLOORS = {
  1: { name: '1층 · 승선 로비', w: 1240, gate: 900, gw: 84, gh: 122 },
  2: { name: '2층 · 식당가와 오락실', w: 1600, gate: 1384, gw: 90, gh: 128 },
  3: { name: '3층 · 해무의 안개 홀', w: 980, gate: 560, gw: 98, gh: 134, boss: ['haemu'] },
  4: { name: '4층 · 철창 갑판', w: 1100, gate: 620, gw: 106, gh: 140, boss: ['heungnin', 'jeokgap'] },
  5: { name: '5층 · 청창의 창술장', w: 1100, gate: 650, gw: 112, gh: 146, boss: ['cheongchang'] },
  6: { name: '6층 · VIP 갑판', w: 1400, gate: 1080, gw: 118, gh: 152, boss: ['whiteivory', 'heugik'] },
  7: { name: '7층 · 제1항해사의 갑판', w: 1000, gate: 560, gw: 126, gh: 158, boss: ['baegan'] },
  8: { name: '8층 · 심해 극장', w: 1000, gate: 560, gw: 132, gh: 162, boss: ['mukhae'] },
  9: { name: '9층 · 부선장의 심연', w: 1000, gate: 600, gw: 138, gh: 168, boss: ['simyeon'] },
  10: { name: '10층 · 선장의 왕좌', w: 1560, gate: 1220, gw: 176, gh: 190, boss: ['godong'] },
};
export const shipLoc = n => 'ship' + n;
export const floorOfLoc = id => (typeof id === 'string' && /^ship\d+$/.test(id) ? +id.slice(4) : 0);
export const ESCAPE_X = 1500;       // the great window at the end of the 10th floor

// ---- the matches the ring gates hold ------------------------------------------------------------------------------
// key: the story's record (d.ow.cleared). lv: the AI by season [1, 2+]. steps: two matches that must be won in a row.
// rule: shown at the gate and on the board before the bell (every match on board has its own way to win).
export const SHIP_MATCH = {
  f1: { floor: 1, opp: 'owsailor', title: '선항 1층 정규전', mode: 'single', rules: { ringOut: 'none' }, reward: 30000, fame: 3, lv: ['normal', 'hard'], props: 1, rule: 'KO 승리 · 링 밖 10카운트 없음 · 경기용 소품 허용' },
  f2: { floor: 2, opp: 'owmate', title: '2층 정식 선원전 — 핀폴 매치', mode: 'pin', rules: { ringOut: 'none' }, reward: 45000, fame: 4, lv: ['hard', 'hard'], props: 1, rule: '3카운트 핀폴로만 승리 (체력 0으로는 안 끝난다) · 링 밖 카운트 없음' },
  haemu: { floor: 3, opp: 'haemu', title: '갑판장 해무 — 안개 홀', mode: 'single', rules: { ringOut: 'none' }, reward: 120000, fame: 12, lv: ['normal', 'hard'], aiBoost: -.15, foeStats: { hp: 96, atk: .92, grp: .96 }, late: ['owsailor', 'owsailor'], crew: { at: 90, gap: 25, hp: .3, k: .45, wait: 6 }, bossDownWins: 1, watcher: 'mask', rule: '1대1로 시작 · 해무가 밀리면 선원 둘이 난입한다 · 해무를 KO하면 승리 · 링 밖 카운트 없음' },
  heungnin: { floor: 4, opp: 'heungnin', title: '갑판장 흑린 — 가시 철창 매치', special: 'cage', barbed: 1, reward: 140000, fame: 12, lv: ['hard', 'expert'], props: 1, watcher: 'mask', rule: '가시 철창 · 철창에 부딪히거나 내던져지면 추가 피해 · 오르는 동안 가시에 긁힌다 · KO, 핀폴, 또는 철창을 넘어 탈출하면 승리' },
  jeokgap: { floor: 4, opp: 'jeokgap', title: '갑판장 적갑 — 정식 경기', mode: 'single', reward: 140000, fame: 12, lv: ['hard', 'expert'], watcher: 'mask', rule: '정식 1대1 · KO 승리 · 링 밖 10카운트 있음 · 소품 없음' },
  cheongchang: { floor: 5, opp: 'cheongchang', title: '상급 갑판장 청창 — 무기 소모전', mode: 'pin', special: 'weapons', reward: 170000, fame: 14, lv: ['expert', 'expert'], aiBoost: .12, watcher: 'mask', rule: '링 아래 두 보관칸의 무기를 둘이 함께 쓴다 (왼쪽: 의자 2·테이블 1 / 오른쪽: 쓰레기통·사다리·테이블) · 테이블 위로 메치면 피해 3배 · 장외 카운트 없음 · 링 안 3카운트 핀폴만 승리' },
  whiteivory: { floor: 6, opp: 'whiteivory', title: '제6갑판장 쇄파 — 파도 매치', mode: 'single', special: 'wave', reward: 190000, fame: 15, lv: ['expert', 'expert'], watcher: 'mask', rule: '경보가 울린 쪽 로프를 첫 큰 파도가 끊는다 (그쪽 가장자리는 끝까지 낭떠러지) · 링 밖은 물에 잠긴다 (물속 체력 -4%/초 · 링 앞 나무 상자 위는 젖지 않는다) · 큰 파도마다 갑판이 한쪽으로 기운다 · KO만 승리 · 장외 카운트 없음' },
  heugik: { floor: 6, opp: 'heugik', title: '최강 갑판장 흑익 — 3판 2선승', mode: 'single', falls: 2, reward: 220000, fame: 18, lv: ['expert', 'expert'], watcher: 'mask', rule: '먼저 두 번 이기는 쪽이 승리 (KO·핀폴)' },
  baegan: { floor: 7, opp: 'baegan', title: '제1항해사 백안', reward: 300000, fame: 25, lv: ['expert', 'expert'], watcher: 'mask', steps: [
    { special: 'ladder', prize: 'key', title: '백안 1경기 — 래더 매치', rule: '사다리를 펼쳐 올라 케이지 열쇠를 먼저 떼어 내면 승리' },
    { mode: 'pin', falls: 2, rules: { ko: false, pin: true, ringOut: 'count' }, title: '백안 2경기 — 2핀폴 매치', rule: '먼저 두 번 폴을 따내면 승리 (KO 없음 · 링 밖 10카운트는 상대에게 1점)' },   // 2026-11-30: two pins (was two downs)
  ] },
  mukhae: { floor: 8, opp: 'mukhae', title: '제2항해사 묵해 — 심해 극장', mode: 'single', rules: { ringOut: 'none' }, reward: 260000, fame: 20, lv: ['expert', 'expert'], aiBoost: .1, blackout: { first: 16, every: 18 }, rule: 'KO 승리 · 링 밖 카운트 없음 · 극장의 불이 꺼질 때가 있다' },
  simyeonEx: { floor: 8, opp: 'simyeon', title: '부선장 심연 — 시범 경기', mode: 'single', rules: { ringOut: 'none' }, exhibition: { stopAt: .58, max: 95 }, reward: 0, fame: 0, lv: ['expert', 'expert'], rule: '짧은 시범 경기 · 결과는 기록에 남지 않는다' },
  simyeon: { floor: 9, opp: 'simyeon', title: '부선장 심연', reward: 350000, fame: 30, lv: ['expert', 'expert'], watcher: 'box', steps: [
    { special: 'cage', title: '심연 1경기 — 철창 매치', rule: '내려온 철창 안 · KO, 핀폴, 또는 철창을 넘어 탈출하면 승리' },
    { mode: 'pin', special: 'deck', arena: 'deck9', rules: { ko: false, pin: true, ringOut: 'none' }, title: '심연 2경기 — 붕괴 갑판전', rule: '링 가운데 판은 강한 메치기 두 번에 무너진다 (금이 간 판에 한 번 더) · 떨어지면 아래층 갑판, 링 양쪽 끝 사다리로 돌아온다 · 링 안 3카운트 핀폴만 승리' },   // 2026-11-30: the collapsing deck (was a plain 1-on-1)
  ] },
  godong: { floor: 10, opp: 'godong', title: '선장 고동 — 5분 아이언맨 매치', mode: 'single', iron: 300, rules: { ko: false, ringOut: 'count' }, reward: 1000000, fame: 60, lv: ['expert', 'expert'], rule: '정확히 5분 · 핀폴 1번에 1점 · 링 밖 10카운트도 상대에게 1점 · 많이 딴 쪽이 승리 · 동점이면 다음 폴이 결승' },   // 2026-12-03: a count out (was none: one fall, then out of the ring to the bell)
};
// what a step of a two-match challenge plays: the match's own fields with the step's on top
export function matchStep(key, step = 0) { const M = SHIP_MATCH[key]; if (!M) return null; const S = M.steps ? M.steps[clamp(step, 0, M.steps.length - 1)] : {}; return Object.assign({}, M, S, { steps: M.steps || null, step, key }); }
// the free matches a ring gate keeps offering once its floor is done (a few won a day, for money)
export const SHIP_FREE = {
  1: [{ opp: 'owsailor', reward: 18000, fame: 1, lv: 'normal' }], 2: [{ opp: 'owmate', reward: 26000, fame: 1, lv: 'hard' }, { opp: 'owsailor', reward: 30000, fame: 2, lv: 'normal', mode: 'pin', special: 'weapons', label: '무기 소모전' }], 3: [{ opp: 'owchief', reward: 40000, fame: 2, lv: 'hard' }],
  5: [{ opp: 'owmate', reward: 60000, fame: 3, lv: 'hard', mode: 'pin', special: 'weapons', label: '무기 소모전' }],
};
// the chief's contracts on the 1st floor while the boss is missing: three matches on floors 1-3, by difficulty
export const CHIEF_JOBS = [
  { id: 'cj1', floor: 1, opp: 'owsailor', label: '쉬움 — 1층 선원전', reward: 40000, fame: 2, lv: 'normal', mode: 'single' },
  { id: 'cj2', floor: 2, opp: 'owmate', label: '보통 — 2층 정식 선원 핀폴전', reward: 70000, fame: 3, lv: 'hard', mode: 'pin' },
  { id: 'cj3', floor: 3, opp: 'owchief', label: '어려움 — 3층 선원장 직접 상대', reward: 110000, fame: 5, lv: 'expert', mode: 'single' },
];
export const chiefJobsLeft = d => CHIEF_JOBS.filter(j => !(d.ow && d.ow.jobs && d.ow.jobs[j.id] === d.day));

// ---- shops and tables on board ------------------------------------------------------------------------------------
export const SHIP_DINER = [
  { id: 'chowder', name: '선원 수프', price: 9000, desc: '피로 -25', now: { fat: 25 } },
  { id: 'steak', name: '갑판 스테이크', price: 22000, desc: '부상 -8 · 피로 -15', now: { inj: 8, fat: 15 } },
  { id: 'grog', name: '선항 흑맥아 음료', price: 14000, desc: '다음 경기: 피니셔 게이지 20으로 시작', buff: { finStart: 20 } },
];
export const SHIP_VIP = [
  { id: 'lobster', name: 'VIP 랍스터 정식', price: 60000, desc: '부상 -20 · 피로 -40', now: { inj: 20, fat: 40 } },
  { id: 'caviar', name: '심해 만찬', price: 95000, desc: '부상 -32 · 피로 -60', now: { inj: 32, fat: 60 } },
  { id: 'tonic', name: '선장의 강장주 (무알코올)', price: 48000, desc: '다음 경기: 받는 피해 -10%', buff: { guard: .9 } },
];
// the prop shop: cartoon props for the matches that allow them (they wait in your corner, the next such match)
export const SHIP_PROPS = [
  { id: 'goldChair', name: '황금 접이식 의자', price: 38000, desc: '튼튼한 의자. 네 번 휘두를 수 있다' },
  { id: 'hammer', name: '거대 뿅망치', price: 46000, desc: '피해는 적지만 기절 게이지를 크게 깎는다. 다섯 번' },
  { id: 'wrench', name: '대왕 스패너', price: 64000, desc: '묵직한 한 방. 두 번 휘두르면 부러진다' },
];
export const PROP_NAMES = { chair: '접이식 의자', goldChair: '황금 접이식 의자', hammer: '거대 뿅망치', wrench: '대왕 스패너' };
// the arcade's fixed prizes by grade (once a day for each machine)
export const ARCADE_PRIZE = { S: 24000, A: 12000, B: 5000, C: 0 };

// ---- who is on each floor ---------------------------------------------------------------------------------------
export function shipPeople(loc, c) {
  const d = c.d, n = floorOfLoc(loc), w = waveOf(d), out = [];
  const add = (id, x, face = -1, o = {}) => out.push(Object.assign({ id, x, face }, o));
  const beat = k => cleared(d, k);
  if (loc === 'shipBridge') return out;
  switch (n) {
    case 1:
      add('shipPurser', 230, 1, { stance: 'calm' });
      add('owchief', 600, 1, { stance: 'arms' });
      if (!beat('f1')) add('owsailor', 800, -1, { stance: 'street' });
      add('owsailor', 440, 1, { stance: 'street', wander: 50, crew: 1 });
      if (w >= 2) add('cabinBoy', 1100, -1, { stance: 'calm' });
      break;
    case 2:
      add('shipCook', 236, 1, { stance: 'hips' });
      add('owsailor', 330, -1, { stance: 'sit', y: -10, crew: 1 });
      add('owmate', 452, 1, { stance: 'sit', y: -10, crew: 1 });
      if (w >= 2 && beat('haemu')) add('haemu', 400, -1, { stance: 'sit', y: -10 });   // a beaten officer eats with the crew
      if (w >= 3) { if (beat('heungnin')) add('heungnin', 520, -1, { stance: 'street' }); if (beat('jeokgap')) add('jeokgap', 300, 1, { stance: 'arms' }); }
      add('arcadeHost', 990, -1, { stance: 'calm' });
      add('propDealer', 1160, -1, { stance: 'lean' });
      if (!beat('f2')) add('owmate', 1300, -1, { stance: 'arms' });
      add('owmate', 1240, 1, { stance: 'street', wander: 40, crew: 1 });
      break;
    case 3:
      if (!beat('haemu')) add('haemu', 660, -1, { stance: 'tech' });
      add('owsailor', 300, 1, { stance: 'street', wander: 40, crew: 1 }); add('owsailor', 820, -1, { stance: 'arms', crew: 1 });
      break;
    case 4:
      if (!beat('heungnin')) add('heungnin', 470, 1, { stance: 'street' });
      if (!beat('jeokgap')) add('jeokgap', 780, -1, { stance: 'arms' });
      add('owmate', 260, 1, { stance: 'street', crew: 1 });
      break;
    case 5:
      if (!beat('cheongchang')) add('cheongchang', 780, -1, { stance: 'air' });
      add('owmate', 330, 1, { stance: 'tech', crew: 1 });
      break;
    case 6:
      if (!beat('whiteivory')) add('whiteivory', 430, 1, { stance: 'street' });
      if (!beat('heugik')) add('heugik', 520, -1, { stance: 'arms' });
      if (w >= 3 && beat('heugik')) add('heugik', 760, -1, { stance: 'arms' });
      add('owmate', 900, -1, { stance: 'arms', crew: 1 });
      break;
    case 7:
      if (!beat('baegan')) add('baegan', 700, -1, { stance: 'arms' });
      add('owmate', 320, 1, { stance: 'arms', crew: 1 }); add('owsailor', 840, -1, { stance: 'arms', crew: 1 });
      break;
    case 8:
      if (!beat('mukhae')) add('mukhae', 700, -1, { stance: 'dance' });
      add('owmate', 300, 1, { stance: 'arms', crew: 1 });
      break;
    case 9:
      if (!beat('simyeon')) add('simyeon', 740, -1, { stance: 'heavy' });
      add('owmate', 280, 1, { stance: 'arms', crew: 1 });
      break;
    case 10:
      if (oceanState(d) === 'GODONG_CHALLENGE' || oceanState(d) === 'FLOOR_9_CLEARED') add('simyeon', 1060, -1, { stance: 'heavy' });
      break;
  }
  return out;
}
// lines for the crew standing around, by wave (1: scorn, 2: wary, 3: a little respect) and by floor
const CREW_LINES = {
  1: ['처음 보는 얼굴인데?', '여긴 우리 배라고. 함부로 돌아다니지 마.', '지역 챔피언? 우리 배엔 그런 거 수십 명은 지나갔어.', '선장님 배에 발을 들였으면 각오해.'],
  2: ['…또 왔군. 해무 갑판장님을 이긴 그 녀석이지?', '이번엔 위층까지 간다며? 쉽지 않을걸.', '요즘 배가 가끔 끼익거려. 정비팀이 밤새 돌아다니더라.', '사장을 구하러 온 거라면… 백안 항해사님을 넘어야 해.'],
  3: ['…솔직히 말하지. 네 경기, 몇 번 봤다.', '철갑을 둘렀지만 아래층은 아직 공사 중이야. 경보가 자꾸 울려.', '선장님이 직접 링에 오르신다니. 이런 날이 올 줄은.', '네가 이기든 지든, 오늘 경기는 다들 기억할 거다.'],
};
export function crewLine(d, n) { const L = CREW_LINES[Math.max(1, Math.min(3, waveOf(d) || 3))]; return L[(d.day * 3 + n) % L.length]; }

// ---- sudden fights: a sailor walks up and wants your money or a fight (cooldowns per sailor and per day) ----
export function tauntDue(c, loc, roll) {
  const d = c.d, n = floorOfLoc(loc), w = waveOf(d), o = d.ow || {};
  if (!n || !w || n > 7) return null;
  const T = o.taunt || {}, today = Object.keys(T).filter(k => T[k] === d.day).length;
  if (today >= OCEAN.tauntPerDay) return null;
  const chance = w === 1 ? .45 : w === 2 ? .3 : .2;
  if (roll >= chance) return null;
  const who = n <= 2 ? (w >= 2 && n === 2 ? 'owmate' : 'owsailor') : n <= 5 ? 'owmate' : 'owmate';
  const key = who + n;
  if (T[key] != null && d.day - T[key] < OCEAN.tauntGap) return null;
  const friendly = w === 3 || (w === 2 && roll < chance * .4);
  return { who, key, friendly, floor: n };
}
export function tauntMark(d, key) { const o = d.ow || (d.ow = { state: 'LOCKED' }); o.taunt = o.taunt || {}; o.taunt[key] = d.day; }

// ---- the painters -------------------------------------------------------------------------------------------------
function hall(g, L, n, o = {}) {
  const T = SHIP_THEME[n], W = L.w;
  bands(g, 0, 0, W, 42, T.ceil);
  for (let x = 0; x < W; x += 88) { rect(g, shade(T.wall, -.55), x, 0, 7, 42); for (let y = 5; y < 40; y += 9) rect(g, shade(T.trim, -.2), x + 2, y, 2, 2); }
  rect(g, '#05060f', 0, 40, W, 3); rect(g, T.trim, 0, 42, W, 2); rect(g, shade(T.trim, -.4), 0, 44, W, 1);
  rect(g, T.wall, 0, 45, W, FLOOR - 45); dither(g, 0, 45, W, FLOOR - 45, shade(T.wall, -.12), .1, W + n);
  if (!o.bare) for (let x = 14; x < W; x += 66) { rect(g, T.wall2, x, 60, 54, 124); rect(g, shade(T.wall2, .14), x, 60, 54, 1); rect(g, shade(T.wall2, -.35), x, 183, 54, 1); rect(g, shade(T.wall2, -.18), x + 53, 60, 1, 124); }
  rect(g, shade(T.wall, -.4), 0, 198, W, FLOOR - 198); rect(g, T.trim, 0, 196, W, 2); rect(g, shade(T.trim, .35), 0, 196, W, 1);
  for (let x = 22; x < W; x += 66) { rect(g, shade(T.wall, -.3), x, 208, 44, 80); rect(g, shade(T.wall, -.5), x, 287, 44, 1); }
  if (T.deck) planks(g, 0, FLOOR, W, 60, T.floor, { ph: 6 });
  else { rect(g, T.floor, 0, FLOOR, W, 60); for (let x = 0; x < W; x += 24) for (let y = FLOOR + 8; y < 360; y += 16) rect(g, shade(T.floor, (x / 24 + y / 16) % 2 ? .1 : -.1), x + 6, y, 10, 4); rect(g, T.trim, 0, FLOOR + 6, W, 1); rect(g, T.trim, 0, 352, W, 1); }
  rect(g, '#05060f', 0, FLOOR, W, 2); rect(g, shade(T.floor, .3), 0, FLOOR + 2, W, 1);
  brassRail(g, 0, W, 232, T.trim);
}
function stairs(g, x, T, up, label) {
  rect(g, '#05060f', x - 22, 188, 44, 112); rect(g, shade(T.trim, -.3), x - 21, 189, 42, 110);
  bands(g, x - 18, 192, 36, 108, [shade(T.wall2, -.55), shade(T.wall2, -.45), shade(T.wall2, -.5)]);
  for (let i = 0; i < 6; i++) { const y = up ? 284 - i * 14 : 206 + i * 14; rect(g, shade(T.trim, -.15), x - 16 + (up ? i * 2 : 12 - i * 2), y, 24, 3); }
  rect(g, '#05060f', x - 24, 172, 48, 15); rect(g, T.trim, x - 23, 173, 46, 13); drawText(g, label, x, 173, { size: 11, align: 'c', color: '#05060f' });
}
function portholes(g, xs, y, T) { for (const x of xs) porthole(g, x, y, 11, T.trim); }
function plate(g, x, y, text, T, col) { const w = text.length * 11 + 14; rect(g, '#05060f', x - w / 2 - 1, y - 1, w + 2, 16); rect(g, col || shade(T.wall2, -.4), x - w / 2, y, w, 14); rect(g, T.trim, x - w / 2, y, w, 1); drawText(g, text, x, y + 1, { size: 11, align: 'c', color: T.trim }); }
function gateFor(g, n, T) {
  const F = FLOORS[n], top = FLOOR - F.gh;
  bigGate(g, F.gate, F.gw, F.gh, T, { lit: n >= 7 });
  const b = F.boss || [];
  if (n >= 3 && b.length) {   // from the 3rd floor the officer's name and creature over the door (two side by side on 4 and 6)
    const pw = b.length > 1 ? 66 : 92, ph = n >= 9 ? 46 : 40;
    b.forEach((id, i) => crestPlate(g, F.gate + (b.length > 1 ? (i ? 38 : -38) : 0), top - ph - 14, pw, ph, T, EMBLEM_OF[id], CHARACTERS[id].name, { col: id === 'baegan' ? '#f4f6fa' : T.acc, belly: id === 'baegan' ? '#05060c' : null }));
  } else plate(g, F.gate, top - 26, n === 1 ? '1층 경기장' : '2층 경기장', T);
}
const PAINTERS = {
  1(g, L, T) {   // the boarding lobby: a reception desk, the crest, the chief's desk, the board of rules, chandeliers
    hall(g, L, 1);
    portholes(g, [160, 336, 720, 1060], 110, T);
    crestPlate(g, 470, 74, 120, 92, T, 'crest', 'OCEAN WRESTLING', { col: T.acc });
    neon(g, 'LEVIATHAN', 470, 48, '#9fd6ff', { scale: 1, align: 'c' });
    // the purser's desk
    rect(g, '#05060f', 170, 236, 130, 66); rect(g, '#e9ecf2', 172, 238, 126, 62); rect(g, T.trim, 172, 238, 126, 3); rect(g, '#16213e', 180, 252, 110, 40); drawText(g, '승선 안내', 235, 258, { size: 11, align: 'c', color: T.trim });
    // the chief's desk: a heavy table, a ledger, a bell
    rect(g, '#05060f', 560, 252, 110, 50); rect(g, '#4a2a1a', 562, 254, 106, 46); rect(g, '#6a4028', 562, 254, 106, 4); rect(g, '#f2efe4', 582, 246, 22, 8); rect(g, T.trim, 640, 246, 8, 8); drawText(g, '선원장', 615, 268, { size: 11, align: 'c', color: '#e6d0b0' });
    board(g, 690, 140, 104, 84, '선항 경기 규칙', ['링 밖 카운트 없음', '소품 허용 경기', '층마다 다른 승리'], { bg: '#16213e', frame: T.trim });
    // maintenance notice (the ship is not as sound as it looks)
    rect(g, '#05060f', 1010, 150, 70, 46); rect(g, '#ffd65a', 1012, 152, 66, 42); for (let k = 0; k < 66; k += 12) rect(g, '#1a1a1a', 1012 + k, 152, 6, 4); drawText(g, '정비 중', 1045, 162, { size: 11, align: 'c', color: '#1a1a1a' }); drawText(g, '하층 배관', 1045, 176, { size: 11, align: 'c', color: '#3a2a1a' });
    box(g, 1100, 262, 40, 38, '#3a4a6a', { tape: 1 }); box(g, 1132, 274, 28, 26, '#5a4a3a', {});
    gateFor(g, 1, T);
    for (const x of [300, 640, 980]) chandelier(g, x, 66, 1, T.trim);
    stairs(g, 56, T, false, '부두'); stairs(g, L.w - 56, T, true, '2층');
  },
  2(g, L, T) {   // the promenade: the diner, the old crew photo, the arcade, the prop shop
    hall(g, L, 2);
    // the diner
    neon(g, '만선관', 300, 52, '#ffcf8a', { scale: 2, align: 'c' }); drawText(g, '갑판 식당', 300, 86, { size: 11, align: 'c', color: T.trim });
    rect(g, '#05060f', 160, 232, 150, 70); rect(g, '#6a3a22', 162, 234, 146, 66); rect(g, '#8a5030', 162, 234, 146, 4); for (let i = 0; i < 5; i++) rect(g, ['#e6e9f2', '#ffd65a', '#c2333f'][i % 3], 172 + i * 26, 222, 14, 12);
    for (const x of [340, 420]) { rect(g, '#05060f', x - 1, 262, 60, 6); rect(g, '#e9ecf2', x, 262, 58, 4); rect(g, '#3a2418', x + 26, 266, 6, 34); }
    for (const sx of [330, 400, 452]) { rect(g, '#05060f', sx - 12, 280, 24, 5); rect(g, '#8a5030', sx - 11, 281, 22, 3); rect(g, '#3a2418', sx - 9, 285, 3, 15); rect(g, '#3a2418', sx + 6, 285, 3, 15); }   // stools for the crew at the tables
    portholes(g, [380, 452], 120, T);
    // the old photo of the six boatswains: one of them half in shadow, a humpback on his shirt
    rect(g, '#05060f', 520, 112, 76, 56); rect(g, T.trim, 521, 113, 74, 54); rect(g, '#b8ae98', 524, 116, 68, 48);
    for (let i = 0; i < 6; i++) { const x = 531 + i * 11; rect(g, '#5a4a3a', x, 128, 8, 10); rect(g, '#7a6a58', x + 1, 122, 6, 6); rect(g, '#4a3a2e', x, 138, 8, 20); }
    rect(g, 'rgba(30,20,10,.55)', 579, 118, 13, 44);
    drawText(g, '육대 갑판장', 558, 170, { size: 11, align: 'c', color: T.trim });
    // the arcade: card suits, a marquee, four cabinets
    neon(g, '갑판 오락실', 830, 50, '#ff5fa2', { scale: 2, align: 'c' });
    for (const [x, k] of [[700, 'spade'], [780, 'heart'], [880, 'diamond'], [960, 'club']]) suit(g, k, x, 104, k === 'heart' || k === 'diamond' ? '#ff5f7a' : '#e6e9f2');
    for (const [i, x] of [680, 760, 840, 920].entries()) { const c = ['#2d63b8', '#c2333f', '#35a07a', '#7c5ab8'][i]; rect(g, '#05060f', x - 18, 196, 36, 104); rect(g, c, x - 17, 197, 34, 102); rect(g, shade(c, -.4), x - 13, 206, 26, 22); rect(g, '#0a0a14', x - 11, 208, 22, 18); rect(g, shade(c, .3), x - 17, 197, 34, 4); rect(g, '#ffd65a', x - 6, 244, 4, 4); rect(g, '#ff5f7a', x + 2, 244, 4, 4); drawText(g, ['리듬', '타이밍', '슬롯', '하이로우'][i], x, 262, { size: 11, align: 'c', color: '#ffffff', outline: '#05060f' }); }
    // the prop shop
    neon(g, '닻과 의자', 1150, 52, '#ffb347', { scale: 1, align: 'c' }); drawText(g, '경기용 소품 상점', 1150, 72, { size: 11, align: 'c', color: T.trim });
    for (let i = 0; i < 3; i++) { const x = 1074 + i * 34; rect(g, '#2a1e14', x, 150, 2, 60); rect(g, '#b9c2dc', x - 8, 160 + i * 4, 18, 22); }
    rect(g, '#c2333f', 1180, 150, 16, 12); rect(g, '#ffd65a', 1186, 162, 4, 40); rect(g, '#9aa2ba', 1210, 152, 10, 46); ellipse(g, '#9aa2ba', 1215, 152, 9, 6); rect(g, '#05060f', 1211, 150, 8, 4);
    rect(g, '#05060f', 1090, 252, 140, 50); rect(g, '#5a3a22', 1092, 254, 136, 46); rect(g, '#7a5030', 1092, 254, 136, 4);
    gateFor(g, 2, T);
    for (const x of [300, 830, 1160]) chandelier(g, x, 40, .8, T.trim);
    stairs(g, 56, T, false, '1층'); stairs(g, L.w - 56, T, true, '3층');
  },
  3(g, L, T) {   // 해무's misty hall: glowing tanks of jellyfish
    hall(g, L, 3);
    for (const x of [200, 330]) { rect(g, '#05060f', x - 36, 112, 72, 120); rect(g, T.trim, x - 35, 113, 70, 118); bands(g, x - 32, 116, 64, 112, ['#121a3a', '#1a2450', '#20305e']); rect(g, '#3a2a5a', x - 36, 232, 72, 10); }
    gateFor(g, 3, T);
    portholes(g, [760, 860], 110, T);
    stairs(g, 56, T, false, '2층'); stairs(g, L.w - 56, T, true, '4층');
  },
  4(g, L, T) {   // the cage deck: chain-link walls, chains, rust and a green murk
    hall(g, L, 4, { bare: 1 });
    for (let x = 140; x < 420; x += 8) { line(g, '#3a4a40', x, 60, x + 30, 190); line(g, '#3a4a40', x + 30, 60, x, 190); }
    rect(g, '#5a5a62', 136, 58, 290, 3); rect(g, '#5a5a62', 136, 190, 290, 3); for (const x of [140, 280, 420]) rect(g, '#6a6a72', x, 58, 4, 136);
    drawText(g, '철창 시설', 280, 200, { size: 11, align: 'c', color: T.acc });
    for (const x of [860, 940]) { for (let y = 46; y < 180; y += 7) ellipse(g, '#6a6a72', x + (y % 14 ? 2 : -2), y, 3, 4); }
    gateFor(g, 4, T);
    stairs(g, 56, T, false, '3층'); stairs(g, L.w - 56, T, true, '5층');
  },
  5(g, L, T) {   // the sailfish's training deck: sail cloth, rope lines, a premium training rig
    hall(g, L, 5);
    poly(g, '#e6ecf6', [[150, 60], [300, 60], [270, 190], [180, 190]]); for (let i = 0; i < 6; i++) line(g, '#9fb4d8', 160 + i * 22, 60, 186 + i * 14, 190);
    drawEmblem(g, 'sail', 225, 128, 70, '#3a6ab8', { fin: '#2a5aa8' });
    rect(g, '#05060f', 330, 250, 110, 52); rect(g, '#2a4a6a', 332, 252, 106, 48); rect(g, T.trim, 332, 252, 106, 3); drawText(g, '고급 훈련장', 385, 268, { size: 11, align: 'c', color: '#e6f2ff' });
    for (const x of [350, 420]) { rect(g, '#8aa4c8', x, 196, 3, 56); } for (const y of [206, 222]) rect(g, '#f2f6ff', 350, y, 73, 1);
    gateFor(g, 5, T);
    portholes(g, [880, 960], 110, T);
    stairs(g, 56, T, false, '4층'); stairs(g, L.w - 56, T, true, '6층');
  },
  6(g, L, T) {   // the VIP deck: velvet, gold, a bar, the gallery of the officers who sailed before
    hall(g, L, 6);
    neon(g, 'VIP LOUNGE', 330, 52, T.trim, { scale: 1, align: 'c' });
    rect(g, '#05060f', 200, 240, 170, 62); rect(g, '#2a1a22', 202, 242, 166, 58); rect(g, T.trim, 202, 242, 166, 3); for (let i = 0; i < 6; i++) rect(g, ['#e0b84a', '#c9d4ff', '#c2333f'][i % 3], 212 + i * 26, 228, 10, 14);
    sofa(g, 420, 300, 96, '#5a1a2a'); plant(g, 530, 300, { leaf: '#3a6a4a' });
    // the gallery: five portraits of former officers, the sixth frame left empty
    for (let i = 0; i < 6; i++) { const x = 640 + i * 40; rect(g, '#05060f', x - 1, 112, 34, 46); rect(g, T.trim, x, 113, 32, 44); rect(g, i === 5 ? '#14141c' : '#b8ae98', x + 3, 116, 26, 38); if (i < 5) { rect(g, '#5a4a3a', x + 10, 122, 12, 12); rect(g, '#4a3a2e', x + 7, 134, 18, 18); } }
    drawText(g, '역대 선항 간부', 740, 162, { size: 11, align: 'c', color: T.trim });
    gateFor(g, 6, T);
    for (const x of [300, 740, 1080]) chandelier(g, x, 64, 1.1, T.trim);
    stairs(g, 56, T, false, '5층'); stairs(g, L.w - 56, T, true, '7층');
  },
  7(g, L, T) {   // the first mate's deck: black and white, steel, a great orca on the wall
    hall(g, L, 7, { bare: 1 });
    for (let x = 0; x < L.w; x += 40) rect(g, x % 80 ? '#14161e' : '#1c1f28', x, 45, 40, 150);
    drawEmblem(g, 'orca', 260, 120, 150, '#05060c', { belly: '#f4f6fa' });
    rect(g, '#05060f', 380, 120, 70, 50); rect(g, '#b9c2dc', 381, 121, 68, 48); rect(g, '#0a0c12', 384, 124, 62, 42); drawText(g, '경기장 쪽 창', 415, 172, { size: 11, align: 'c', color: '#b9c2dc' });
    gateFor(g, 7, T);
    stairs(g, 56, T, false, '6층'); stairs(g, L.w - 56, T, true, '8층');
  },
  8(g, L, T) {   // the deep-sea theatre: near black, a giant squid painted over the wall, an alarm panel
    hall(g, L, 8, { bare: 1 });
    drawEmblem(g, 'squid', 270, 120, 190, '#14182e', { dark: '#0a0c18' });
    rect(g, '#05060f', 820, 150, 60, 56); rect(g, '#2a2a34', 822, 152, 56, 52); for (let i = 0; i < 4; i++) rect(g, i % 2 ? '#ff4a5a' : '#ffd65a', 830 + i * 12, 162, 6, 6); drawText(g, '경보 패널', 850, 186, { size: 11, align: 'c', color: '#c9d4ff' });
    gateFor(g, 8, T);
    stairs(g, 56, T, false, '7층'); stairs(g, L.w - 56, T, true, '9층');
  },
  9(g, L, T) {   // the vice captain's abyss: a sperm whale in the dark, the captain's box above it all
    hall(g, L, 9, { bare: 1 });
    drawEmblem(g, 'sperm', 250, 118, 180, '#1a2232', { dark: '#0c1018', belly: '#2a3242' });
    rect(g, '#05060f', 360, 92, 110, 60); rect(g, T.trim, 361, 93, 108, 58); rect(g, '#0e1420', 364, 96, 102, 52); rect(g, '#3a2a1a', 364, 140, 102, 8); drawText(g, '선장 관람석', 415, 154, { size: 11, align: 'c', color: T.trim });
    gateFor(g, 9, T);
    stairs(g, 56, T, false, '8층'); stairs(g, L.w - 56, T, true, '10층');
  },
  10(g, L, T) {   // the corridor of 선항's history, the throne's gate, and the great window over the sea
    hall(g, L, 10);
    neon(g, 'OCEAN WRESTLING · 역사관', 560, 50, T.trim, { scale: 1, align: 'c' });
    // past belts in a case
    rect(g, '#05060f', 170, 150, 100, 60); rect(g, 'rgba(180,220,255,.14)', 172, 152, 96, 56); for (let i = 0; i < 3; i++) { rect(g, '#5a4a2a', 180 + i * 30, 176, 22, 8); rect(g, i === 1 ? '#ffd65a' : '#c9cfe0', 186 + i * 30, 172, 10, 14); } drawText(g, '역대 벨트', 220, 214, { size: 11, align: 'c', color: T.trim });
    // trophies from every port
    shelf(g, 300, 150, 90, 3, '#3a2a1a', ['#ffd65a', '#e6e9f2', '#c98a2e', '#ffd65a']); drawText(g, '세계 각지의 트로피', 345, 214, { size: 11, align: 'c', color: T.trim });
    // the ships before this one
    for (let i = 0; i < 3; i++) { const x = 430 + i * 48; rect(g, '#05060f', x - 1, 128, 42, 32); rect(g, T.trim, x, 129, 40, 30); rect(g, '#1a2a5a', x + 2, 131, 36, 26); rect(g, '#e9ecf2', x + 8, 142 - i, 24, 6 + i); rect(g, '#2a3a6a', x + 2, 150, 36, 7); }
    drawText(g, '선항의 옛 배들', 478, 166, { size: 11, align: 'c', color: T.trim });
    // posters of old matches
    poster(g, 600, 112, 34, 50, '#16213e', '왕좌', { figure: 1, top: '20년 전' }); poster(g, 640, 112, 34, 50, '#3a1a2a', '격돌', { figure: 1, top: '세계 순회' });
    // the last photo of the six boatswains: all six in full light, the humpback on the sixth
    rect(g, '#05060f', 720, 108, 110, 70); rect(g, T.trim, 721, 109, 108, 68); rect(g, '#c8bea6', 725, 113, 100, 60);
    for (let i = 0; i < 6; i++) { const x = 731 + i * 16; rect(g, '#6a5a4a', x, 126, 12, 12); rect(g, '#8a7a66', x + 2, 119, 8, 7); rect(g, i === 5 ? '#e9ecf2' : '#4a3a2e', x, 138, 12, 26); }
    drawEmblem(g, 'humpback', 817, 150, 10, '#3a5a9a');
    drawText(g, '육대 갑판장 — 마지막 단체 사진', 775, 182, { size: 11, align: 'c', color: T.trim });
    gateFor(g, 10, T);
    // the great window at the end of the deck
    rect(g, '#05060f', 1430, 60, 120, 236); rect(g, T.trim, 1432, 62, 116, 232); bands(g, 1436, 66, 108, 224, ['#0a1430', '#122050', '#1a2c64', '#20386e', '#0e2a5a', '#0a2050']); for (let y = 66; y < 290; y += 56) rect(g, T.trim, 1436, y, 108, 2); rect(g, T.trim, 1489, 66, 2, 224);
    for (const x of [300, 640, 980]) chandelier(g, x, 70, 1.2, T.trim);
    stairs(g, 56, T, false, '9층');
  },
};
// card suits for the arcade's wall (the pixel font has only the heart)
function suit(g, k, x, y, col) {
  if (k === 'heart') { ellipse(g, col, x - 4, y - 3, 4, 4); ellipse(g, col, x + 4, y - 3, 4, 4); poly(g, col, [[x - 8, y - 2], [x + 8, y - 2], [x, y + 8]]); }
  else if (k === 'diamond') poly(g, col, [[x, y - 9], [x + 7, y], [x, y + 9], [x - 7, y]]);
  else if (k === 'spade') { poly(g, col, [[x, y - 10], [x + 8, y], [x - 8, y]]); ellipse(g, col, x - 4, y + 1, 4, 4); ellipse(g, col, x + 4, y + 1, 4, 4); rect(g, col, x - 1, y + 2, 3, 7); rect(g, col, x - 4, y + 8, 9, 2); }
  else { ellipse(g, col, x, y - 5, 4, 4); ellipse(g, col, x - 5, y + 1, 4, 4); ellipse(g, col, x + 5, y + 1, 4, 4); rect(g, col, x - 1, y, 3, 8); rect(g, col, x - 4, y + 7, 9, 2); }
}
// the captain's cabin (cutscenes only): charts, a lamp, a window on the night sea, a chair too big for anyone else
function paintBridge(g, L) {
  const T = SHIP_THEME[10], W = L.w;
  bands(g, 0, 0, W, 360, ['#05070e', '#080c18', '#0a1020', '#0c1426']);
  planks(g, 0, FLOOR, W, 60, '#3a2a1a', { ph: 7 }); rect(g, '#05060f', 0, FLOOR, W, 2);
  rect(g, '#05060f', 200, 70, 240, 130); rect(g, T.trim, 202, 72, 236, 126); bands(g, 206, 76, 228, 118, ['#0a1430', '#0e1a3e', '#12204a', '#0a1838']); for (let i = 0; i < 40; i++) rect(g, '#e6f2ff', 206 + ((i * 53) % 228), 78 + ((i * 29) % 60), 1, 1); rect(g, T.trim, 318, 76, 2, 118);
  rect(g, '#05060f', 470, 210, 120, 8); rect(g, '#6a4028', 472, 212, 116, 6); rect(g, '#3a2418', 480, 218, 6, 82); rect(g, '#3a2418', 576, 218, 6, 82); rect(g, '#d8cfb8', 490, 204, 50, 8);
  rect(g, '#05060f', 90, 180, 70, 120); rect(g, '#2a1a12', 92, 182, 66, 118); rect(g, T.trim, 92, 182, 66, 4); rect(g, '#16213e', 100, 196, 50, 40);
  drawEmblem(g, 'whale', 320, 230, 70, '#1a2c52');
  lamp(g, 520, 0, '#ffcf7a', { len: 60 });
}

// ---- what moves on board, drawn every frame ---------------------------------------------------------------------
function shipLive(n) {
  return (g, c, cam, W) => {
    const d = c.d, ox = -Math.round(cam), t = W ? W.t : 0, T = SHIP_THEME[n], fx = (W && W.cineFx) || {};
    if (n === 3) for (const bx of [200, 330]) for (let i = 0; i < 3; i++) { const x = bx + ox - 18 + i * 18, y = 160 + Math.round(Math.sin(t * 1.3 + i * 2 + bx) * 14); drawEmblem(g, 'jelly', x, y, 18, '#c9b6ff', { belly: '#7fe8ff' }); glow(g, x, y, 14, '#c9b6ff', .22); }
    if (n === 3 && Math.floor(t * 2) % 1 === 0) { g.globalAlpha = .16; for (let i = 0; i < 6; i++) { const x = ((i * 190 + t * 18) % (W ? W.L.w + 200 : 1180)) - 100 + ox; rect(g, '#c9c4e6', x, 272 + (i % 3) * 8, 160, 6); } g.globalAlpha = 1; }
    if (n === 2) for (const [i, x] of [680, 760, 840, 920].entries()) { const on = (Math.floor(t * 3) + i) % 3; rect(g, on ? '#7fe0ff' : '#ff5fa2', x - 9 + ox, 210 + (i % 2) * 4, 18, 2); rect(g, on === 1 ? '#ffd65a' : '#ffffff', x - 5 + ox + ((Math.floor(t * 6) + i * 3) % 10), 218, 2, 2); }
    if (n === 8) { for (let i = 0; i < 26; i++) { const x = (i * 97) % (W ? W.L.w : 1000), y = 60 + ((i * 53) % 130), a = .3 + .3 * Math.sin(t * 2 + i); g.globalAlpha = Math.max(0, a); rect(g, i % 3 ? '#4a7aff' : '#7fe8ff', x + ox, y, 2, 2); } g.globalAlpha = 1; }
    if ((n === 8 || n === 9) && waveOf(d) === 3 && Math.floor(t * 1.5) % 6 === 0) { glow(g, 850 + ox, 160, 60, '#ff3a3a', .25); }   // a short alarm, now and then
    // the boss's cage: hanging over the 7th floor's gate while he is held, or riding up in the cutscene
    if ((n === 7 && stateAtLeast(d, 'SECOND_INVASION') && !stateAtLeast(d, 'SECOND_RETREAT')) || fx.cageDown) {
      let cx = 300, cy = 76;
      if (fx.cageDown) { cx = fx.cageDown.x; const k = Math.min(1, (t - fx.cageDownT) / 2.4); cy = -70 + k * 170; if (fx.cageUp) { const u = Math.min(1, (t - fx.cageUpT) / 2.2); cy = 100 - u * u * 320; } }
      cage(g, cx + ox, cy, t, W);
    }
    if (n === 10 && oceanState(d) === 'ESCAPE_SEQUENCE') { const k = .5 + .5 * Math.sin(t * 5); glow(g, 1490 + ox, 180, 90, '#9fd6ff', .25 + .2 * k); drawText(g, '▼', 1490 + ox, 40 + Math.round(k * 4), { scale: 2, align: 'c', color: '#ffd65a', outline: '#05060f' }); }
    void T;
  };
}
export function cage(g, x, y, t, W) { drawCage(g, x, y, t, !(W && W.cageOpen)); }
// ---- register the floors as places --------------------------------------------------------------------------------
const OBJ = {
  1: [{ x: 235, w: 120, act: 'shipDesk', label: '승선 안내 데스크' }, { x: 470, w: 110, act: 'shipCrest', label: '선항 레슬링 문장' }, { x: 742, w: 100, act: 'shipRules', label: '선항 경기 규칙판' }, { x: 1045, w: 70, act: 'shipNotice', label: '정비 안내문' }],
  2: [{ x: 234, w: 140, act: 'shipDiner', label: '만선관 — 갑판 식당' }, { x: 558, w: 74, act: 'crewPhoto', label: '오래된 단체 사진' }, { x: 680, w: 34, act: 'arcade', game: 'arcRhythm', label: '오락기: 파도 리듬' }, { x: 760, w: 34, act: 'arcade', game: 'arcTiming', label: '오락기: 고래 잡기' }, { x: 840, w: 34, act: 'casino', game: 'slot', label: '슬롯머신: 고래 잭팟' }, { x: 920, w: 34, act: 'casino', game: 'highlow', label: '카드 게임: 하이로우' }, { x: 1160, w: 140, act: 'propShop', label: '닻과 의자 — 소품 상점' }],
  3: [{ x: 265, w: 190, act: 'jellyTank', label: '해파리 수조' }],
  4: [{ x: 280, w: 280, act: 'cageRack', label: '철창 시설' }],
  5: [{ x: 385, w: 110, act: 'shipTrain', label: '고급 훈련장' }],
  6: [{ x: 285, w: 170, act: 'vipBar', label: 'VIP 라운지 바' }, { x: 740, w: 240, act: 'officerPhotos', label: '역대 선항 간부 사진' }],
  7: [{ x: 415, w: 70, act: 'cageView', label: '경기장 쪽 창' }],
  8: [{ x: 850, w: 60, act: 'alarmPanel', label: '경보 패널' }],
  9: [{ x: 415, w: 110, act: 'captainBox', label: '선장 관람석' }],
  // 3, 6, 9: the ship's infirmary (paid, like the harbour clinic; added below to OBJ by CLINIC_X)
  10: [{ x: 220, w: 100, act: 'exBelts', label: '역대 벨트' }, { x: 345, w: 90, act: 'exTrophies', label: '세계 각지의 트로피' }, { x: 478, w: 140, act: 'exShips', label: '선항의 옛 배 사진' }, { x: 637, w: 80, act: 'exPosters', label: '옛 경기 포스터' }, { x: 775, w: 110, act: 'exCrewPhoto', label: '육대 갑판장 단체 사진' }],
};
// the infirmary on every third floor: a white booth with a red cross, the ship's doctor's prices (the harbour clinic's)
export const CLINIC_X = { 3: 440, 6: 1230, 9: 862 };   // clear of the floor's people and the ring gate
for (const n in CLINIC_X) OBJ[n].push({ x: CLINIC_X[n], w: 90, act: 'shipClinic', label: '선내 의무실' });
function infirmary(g, x, T) {
  rect(g, '#05060f', x - 46, 196, 92, 106); rect(g, '#e9ecf2', x - 45, 197, 90, 104); rect(g, T.trim, x - 45, 197, 90, 3);
  rect(g, '#05060f', x - 18, 222, 36, 80); rect(g, '#c8d4e0', x - 17, 223, 34, 78); rect(g, '#9aa8b8', x + 8, 260, 4, 4);   // the door
  rect(g, '#d83a3a', x - 34, 214, 10, 3); rect(g, '#d83a3a', x - 30.5, 210.5, 3, 10); rect(g, '#d83a3a', x + 24, 214, 10, 3); rect(g, '#d83a3a', x + 27.5, 210.5, 3, 10);   // red crosses
  rect(g, '#05060f', x - 36, 176, 72, 16); rect(g, '#d83a3a', x - 35, 177, 70, 14); drawText(g, '의무실', x, 178, { size: 11, align: 'c', color: '#ffffff' });
  rect(g, '#05060f', x - 40, 286, 18, 16); rect(g, '#f2efe4', x - 39, 287, 16, 14); rect(g, '#d83a3a', x - 34, 292, 6, 2); rect(g, '#d83a3a', x - 32, 290, 2, 6);   // a first-aid box
}
export function registerShip() {
  if (LOCATIONS.ship1) return;
  for (let n = 1; n <= 10; n++) {
    const F = FLOORS[n], T = SHIP_THEME[n], id = shipLoc(n);
    const doors = [n === 1 ? { x: 56, to: 'street', at: SHIP_GANGWAY - 20, label: '부두로 내리기', lock: 'shipOff' } : { x: 56, to: shipLoc(n - 1), at: FLOORS[n - 1].w - 90, label: `${n - 1}층 계단`, lock: 'shipDown' }];
    if (n < 10) doors.push({ x: F.w - 56, to: shipLoc(n + 1), at: 90, label: `${n + 1}층 계단`, lock: 'ship' + (n + 1) });
    LOCATIONS[id] = { name: `리바이어던 ${n}층`, full: `리바이어던 ${F.name}`, w: F.w, music: n >= 8 ? 'boss' : 'ship', rim: T.light, light: n >= 7 ? -.04 : 0, ship: n, doors,
      objects: OBJ[n].concat([{ x: F.gate, w: F.gw, act: 'shipRing', label: n >= 3 ? `${F.name.split(' · ')[1]} — 경기장` : `${n}층 경기장` }]),
      paint: (g, L) => { PAINTERS[n](g, L, T); if (CLINIC_X[n]) infirmary(g, CLINIC_X[n], T); }, live: shipLive(n) };
  }
  LOCATIONS.shipBridge = { name: '리바이어던 선장실', w: 640, music: 'ship', rim: '#9fd6ff', light: -.06, ship: 11, doors: [], objects: [], paint: paintBridge };
}
registerShip();
// the floors' arenas take the floor's theme (ArenaRenderer); and a sudden fight is fought right where you stand
export const shipFloorName = n => (FLOORS[n] ? FLOORS[n].name : '');
export const floorReady = (d, n) => floorOpen(d, n);
export const floorCleared = (d, n) => floorDone(d, n);
export const chainStep = (d, k) => chainOf(d, k);
export const shipStage = d => stateAtLeast(d, 'FIRST_INVASION');
export const shipRand = (d, k) => new RNG(d.day * 131 + k * 17).next();
export const shipMix = mixHex;
