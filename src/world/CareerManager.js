// Career state and rules: stats, money, fame, ranking, season calendar, contracts, injuries, saving.
import { playerStage } from '../data/entrances.js';
import { dayIndex, marketMorning, WEIGHT_FOOD_CAP } from './market.js';
import { questActive, questMorning } from './quests.js';
import { SYNERGY, needMoves, synReady } from '../data/synergy.js';
import { AUX, AUX_DEFAULT, AUX_SLOT3_LV, auxSlotOpen } from '../data/auxMoves.js';
import { BR, isBR, brState, brAfterMatch, brOffer, brLobbyFix } from './blackRope.js';
import { RV, rvState, rvMigrate, rvDue, rvTerms, rvAfter, rvFinal, habitAdd } from './rivalStory.js';
import { champPool, contenderOf, openFoe, royaltyK, champDay, champAfter, reign } from './champion.js';
import { coachState, coachDue, coachMigrate, spKey } from './coach.js';
import { RNG, clamp, deepClone, fmtMoney, josa } from '../core/util.js';
import { Save } from '../core/SaveManager.js';
import { CHARACTERS, ROSTER_IDS } from '../data/characters.js';
import { BALANCE as B } from '../data/balance.js';
import { MOVES, FINISHERS } from '../data/moves.js';
import { ringOutSlot } from '../combat/CharacterController.js';
import { MASTERY, EVOLVE, MAX_LV, masteryLv, lvText } from '../data/mastery.js';
import { harborBegin, harborAdd, harborBroken, leagueShare, morningGifts } from './harbor.js';
import { OCEAN, bossMissing, oceanBegin, oceanBeltLost, oceanMigrate, oceanDue, domeWrecked } from './ocean.js';

export const SLOT_NAMES = ['오전', '오후', '저녁'];
export const SEASON_DAYS = 28;
// 서도현, the rival: his five chapters and 버릇 연구 are in rivalStory.js (RV)
const FOG_MAX_GROWTH = 4;
const FOG_CHALLENGE = { rank: { matches: 5, decline: 100 }, title: { matches: 10, decline: 150 } };
const MITB_RATE = .05;
const MITB_DAYS = 7;
const MITB_RETAKE_WINS = 3;
const EVENT_DAYS = { mitb: [6, 10], rumble: [10, 14], tag: [18, 21] };   // the season's events: the days you can sign up (the last is the night itself)
const REVENGE_RUN_IN = { chance: .06, maxAff: 60, days: 7 };
const isSpecialOffer = o => o.special === 'cell' || o.kind === 'stip' && !!(o.special || o.falls || o.iron);
// the office shows four: the first four (events, titles, the rival and BLACK ROPE come first), and a Hell in a Cell
// that was drawn in place of the last ordinary match (never in place of an event, a title, the rival or BLACK ROPE)
export function visibleOffers(out, n = 4) {
  const top = out.slice(0, n), cell = out.find(o => o.special === 'cell'), plain = top.map(o => o.kind === 'normal' || o.kind === 'challenge').lastIndexOf(true);
  if (cell && !top.includes(cell) && plain >= 0) top[plain] = cell;
  return top;
}
function finiteNumber(value) {
  const n = typeof value === 'number' || typeof value === 'string' ? Number(value) : 0;
  return Number.isFinite(n) ? n : 0;
}
const injuryValue = value => clamp(finiteNumber(value), 0, 100);
// Growth per trained level (levels go 0..20).
// 기본 공격력: J strings, running strikes, dives, punches in a hold. 스킬 공격력: every move and finisher (and the grip in a
// tie-up). 민첩성: one stat for speed and the jump (AGI). 크리티컬 확률: a chance on every hit and move (B.crit*).
export const STAT_GROWTH = { hp: [2.6, '최대 체력'], stun: [2.3, '최대 기절 저항'], atk: [.022, '기본 공격력'], grp: [.022, '스킬 공격력'], agi: [.012, '민첩성'], crit: [.0075, '크리티컬 확률'], rec: [.02, '테크닉'], tough: [.018, '맷집'], fin: [.025, '피니셔 충전'], brk: [.03, '스턴 브레이커'] };
export const AGI = { spd: .012, jump: .016 };   // one level of 민첩성: +1.2% speed and +1.6% jump
export const TOUGH = { down: .018, kbr: .02 };   // one level of 맷집: +1.8% getting up (and the stun gauge back) and +2% against knockback
export const STYLE_BASE = {
  all: { label: '올라운더', stats: { hp: 100, stun: 100, atk: 1, grp: 1, spd: 1, jump: 1, rec: 1, down: 1, fin: 1, weight: 94, lift: 1.3, kbr: 1 }, chain: ['jab', 'cross', 'hook'], run: 'lariat', air: 'dropkick', dive: 'diveElbow', stance: 'std', finisher: 'dawn', moves: { front: { n: 'bodySlam', f: 'irishWhip', b: 'suplex', u: 'powerbomb', d: 'ddt' }, rear: { n: 'german', f: 'ringOut', b: 'backdropDriver', u: 'atomic', d: 'bulldog' }, catch: 'backBody', counter: 'hipToss' }, build: 'athletic' },
  power: { label: '파워하우스', stats: { hp: 112, stun: 104, atk: 1.06, grp: 1.08, spd: .92, jump: .9, rec: .96, down: .96, fin: .96, weight: 116, lift: 1.9, kbr: 1.15 }, chain: ['palm', 'elbow', 'overhand'], run: 'shoulder', air: 'flyingElbow', dive: 'diveSplash', stance: 'power', finisher: 'container', moves: { front: { n: 'bodySlam', f: 'irishWhip', b: 'backbreaker', u: 'powerbomb', d: 'chokeslam' }, rear: { n: 'german', f: 'ringOut', b: 'giantSwing', u: 'atomic', d: 'backdropDriver' }, catch: 'spinebuster', counter: 'hipToss' }, build: 'power' },
  air: { label: '하이플라이어', stats: { hp: 88, stun: 94, atk: .95, grp: .94, spd: 1.14, jump: 1.24, rec: 1.08, down: 1.08, fin: 1.1, weight: 74, lift: 1, kbr: .85 }, chain: ['lowkick', 'midkick', 'spinkick'], run: 'flyKnee', air: 'dropkick', dive: 'diveMoon', stance: 'air', finisher: 'typhoon', moves: { front: { n: 'headDrop', f: 'irishWhip', b: 'suplex', u: 'bellyToBelly', d: 'ddt' }, rear: { n: 'bulldog', f: 'ringOut', b: 'backdropDriver', u: 'atomic', d: 'german' }, catch: 'backBody', counter: 'armDrag' }, build: 'lean' },
  tech: { label: '테크니션', stats: { hp: 96, stun: 100, atk: .96, grp: 1.14, spd: 1.02, jump: 1, rec: 1.14, down: 1.04, fin: 1.04, weight: 92, lift: 1.5, kbr: 1 }, chain: ['jab', 'elbow', 'knee'], run: 'bigboot', air: 'dropkick', dive: 'diveElbow', stance: 'tech', finisher: 'anchor', moves: { front: { n: 'suplex', f: 'irishWhip', b: 'bellyToBelly', u: 'backbreaker', d: 'ddt' }, rear: { n: 'german', f: 'ringOut', b: 'anchorHold', u: 'backdropDriver', d: 'atomic' }, catch: 'spinebuster', counter: 'armDrag' }, build: 'athletic' },
  brawl: { label: '브롤러', stats: { hp: 104, stun: 108, atk: 1.14, grp: .95, spd: .99, jump: .96, rec: 1, down: 1, fin: 1, weight: 102, lift: 1.4, kbr: 1.06 }, chain: ['jab', 'cross', 'uppercut'], run: 'lariat', air: 'flyingElbow', dive: 'diveElbow', stance: 'box', finisher: 'weld', moves: { front: { n: 'bodySlam', f: 'irishWhip', b: 'cornerSmash', u: 'slapFest', d: 'ddt' }, rear: { n: 'backdropDriver', f: 'ringOut', b: 'german', u: 'atomic', d: 'bulldog' }, catch: 'spinebuster', counter: 'hipToss' }, build: 'athletic' },
  heavy: { label: '슈퍼 헤비급', stats: { hp: 130, stun: 118, atk: 1.04, grp: 1.02, spd: .82, jump: .76, rec: .9, down: .92, fin: .95, weight: 156, lift: 1.8, kbr: 1.6 }, chain: ['sumoPush', 'sumoPush', 'belly'], run: 'bodyBlock', air: 'buttDrop', dive: 'diveQuake', stance: 'heavy', finisher: 'tsunami', moves: { front: { n: 'bodySlam', f: 'irishWhip', b: 'cornerSmash', u: 'airplane', d: 'gutBuster' }, rear: { n: 'backdropDriver', f: 'ringOut', b: 'giantSwing', u: 'atomic', d: 'bulldog' }, catch: 'spinebuster', counter: 'hipToss' }, build: 'heavy' },
};
// Moves a trainer or rival can teach. cost in won, fame needed.
export const LEARNABLE = [
  { id: 'backbreaker', cost: 30000, fame: 5, by: 'trainer' }, { id: 'bellyToBelly', cost: 30000, fame: 5, by: 'trainer' }, { id: 'atomic', cost: 25000, fame: 0, by: 'trainer' },
  { id: 'piledriver', cost: 60000, fame: 25, by: 'trainer' }, { id: 'chokeslam', cost: 70000, fame: 30, by: 'trainer' }, { id: 'giantSwing', cost: 55000, fame: 20, by: 'trainer' },
  { id: 'airplane', cost: 65000, fame: 35, by: 'rival' }, { id: 'gutBuster', cost: 50000, fame: 30, by: 'rival' }, { id: 'headDrop', cost: 45000, fame: 20, by: 'rival' }, { id: 'anchorHold', cost: 50000, fame: 25, by: 'rival' }, { id: 'slapFest', cost: 40000, fame: 15, by: 'rival' }, { id: 'cornerSmash', cost: 35000, fame: 10, by: 'trainer' }, { id: 'spinebuster', cost: 45000, fame: 20, by: 'rival' },
];
export const SHOP_ITEMS = [
  { id: 'bandage', name: '붕대', price: 9600, desc: '부상 게이지 -9. 언제든 사용할 수 있다.', kind: 'item', inj: 9 },
  { id: 'bigBandage', name: '고급 압박 붕대', price: 24000, desc: '부상 게이지 -23.', kind: 'item', inj: 23 },
  // books: learn a grapple move, or change the move used from the top of the corner
  { id: 'bookDDT', name: '기술의 서: DDT', price: 22000, desc: '정면 잡기 기술을 배운다. Tab → 기술에서 장착.', kind: 'book', learn: 'ddt' },
  { id: 'bookGerman', name: '기술의 서: 저먼 수플렉스', price: 30000, desc: '정면 잡기에서 상대를 돌려세워 던진다. Tab → 기술에서 장착.', kind: 'book', learn: 'german' },
  { id: 'bookPowerbomb', name: '기술의 서: 파워밤', price: 38000, desc: '정면 잡기 기술을 배운다. 들어 올릴 힘이 필요하다.', kind: 'book', learn: 'powerbomb' },
  { id: 'bookMissile', name: '기술의 서: 미사일 드롭킥', price: 0, desc: '코너 위에서 서 있는 상대에게: 미사일 드롭킥 (기본).', kind: 'book', top: 'stand', move: 'missileDropkick', free: 1 },
  { id: 'bookCrossbody', name: '기술의 서: 플라잉 크로스바디', price: 26000, desc: '코너 위에서 서 있는 상대에게: 온몸으로 덮친다.', kind: 'book', top: 'stand', move: 'topCrossbody' },
  { id: 'bookMoonsault', name: '기술의 서: 문설트', price: 32000, desc: '코너 위에서 누운 상대에게: 뒤로 돌아 덮친다.', kind: 'book', top: 'down', move: 'diveMoon' },
  { id: 'bookSplash', name: '기술의 서: 바디 스플래시', price: 26000, desc: '코너 위에서 누운 상대에게: 배로 내리찍는다.', kind: 'book', top: 'down', move: 'diveSplash' },
  { id: 'champBandage', name: '챔피언의 붕대', price: 42000, desc: '부상 게이지 -40. 떠돌이 상인만 판다.', kind: 'item', inj: 40, rare: 1 },
  { id: 'drink', name: '이온 음료', price: 4000, desc: '피로 -20.', kind: 'item', fat: 20 },
  { id: 'rod', name: '낚싯대', price: 30000, desc: '하역장 끝 낚시터에서 낚시. 잡은 생선은 레슬러에게 선물할 수 있다.', kind: 'gear', slot: 'tool' },
  { id: 'affGlasses', name: '호감도 안경', price: 45000, desc: '쓰고 있으면 레슬러들 머리 위에 호감도가 보인다.', kind: 'gear', slot: 'eyes' },
  { id: 'wristTape', name: '손목 테이프', price: 36000, desc: '스킬 공격력 +3%. 장비.', kind: 'gear', slot: 'wrist', mod: { grp: .03 } },
  { id: 'kneePads', name: '무릎 보호대', price: 42000, desc: '넉백 저항 +5%, 다운 회복 +3%.', kind: 'gear', slot: 'knee', mod: { kbr: .05, down: .03 } },
  { id: 'mouthguard', name: '마우스피스', price: 30000, desc: '최대 기절 저항 +6.', kind: 'gear', slot: 'mouth', mod: { stun: 6 } },
  { id: 'proBoots', name: '프로 부츠', price: 55000, desc: '이동 속도 +3%, 점프력 +3%.', kind: 'gear', slot: 'boots', mod: { spd: .03, jump: .03 } },
  { id: 'luckyCharm', name: '등대 부적', price: 48000, desc: '피니셔 충전 +5%.', kind: 'gear', slot: 'charm', mod: { fin: .05 } },
  { id: 'outfitGold', name: '금빛 타이츠', price: 40000, desc: '의상: 금색과 검정.', kind: 'outfit', look: { bottom: { kind: 'tights', c1: '#1c1424', c2: '#ffd65a', pat: 'flame' }, boots: { c1: '#ffd65a', c2: '#1c1424', h: .78 } } },
  { id: 'outfitSea', name: '파도 트렁크', price: 30000, desc: '의상: 청록 파도무늬.', kind: 'outfit', look: { bottom: { kind: 'trunks', c1: '#1f8fa6', c2: '#e6f6ff', pat: 'bands' }, boots: { c1: '#e6f6ff', c2: '#1f8fa6', h: .7 } } },
  { id: 'outfitNeon', name: '네온 싱글렛', price: 50000, desc: '의상: 분홍 네온 싱글렛.', kind: 'outfit', look: { top: { kind: 'singlet', c1: '#ff4fa3', c2: '#23d5c8' }, bottom: { kind: 'shorts', c1: '#ff4fa3', c2: '#23d5c8', pat: 'side' } } },
  { id: 'maskWave', name: '파도 마스크', price: 60000, desc: '의상: 파도 무늬 복면.', kind: 'outfit', mask: { full: 1, kind: 'wave', c1: '#1f6f7a', c2: '#e6f6ff', c3: '#ffd65a' } },
  { id: 'headband', name: '머리띠', price: 15000, desc: '의상: 붉은 머리띠.', kind: 'outfit', hat: 'band', hatCol: '#d23b5a' },
  { id: 'jacket', name: '입장용 망토', price: 45000, desc: '의상: 입장할 때 휘날리는 망토.', kind: 'outfit', cape: { c1: '#3a59b8', len: 1 } },
];

// One save per career slot, under 'save<n>' (+ '.chk' for the morning checkpoint). Builds before 2026-11-26 keyed
// saves by the time of day by mistake ('career0/1/2' = morning/afternoon/evening): read the newest of those once
// and move it over.
const saveKey = n => 'save' + n;
const LEGACY = ['career0', 'career1', 'career2'];
const lex = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
function legacyNewest(suffix = '') {
  let best = null;
  for (const k of LEGACY) {
    const d = Save.get(k + suffix);
    if (!d || typeof d !== 'object' || !d.name) continue;
    const score = [d.created || 0, (d.injury || 0) < 100 && !d.retired ? 1 : 0, d.season || 1, d.day || 1, d.slot || 0];
    if (!best || lex(score, best.score) > 0) best = { d, score };
  }
  return best && best.d;
}
function migrateLegacy(n) {
  const d = legacyNewest();
  if (!d) return null;
  const chk = legacyNewest('.chk');
  d.saveSlot = n;
  Save.set(saveKey(n), d);
  Save.set(saveKey(n) + '.chk', chk && chk.created === d.created ? Object.assign(chk, { saveSlot: n }) : d);
  for (const k of LEGACY) { Save.del(k); Save.del(k + '.chk'); }
  return d;
}
// Sale days: consumables at the clinic and the shop cost 30% less. Merchant days: a peddler sets up on the street.
export const saleOn = d => d.day > 2 && (d.day + d.season * 2) % 6 === 4;
export const merchantOn = d => d.day > 1 && (d.day + d.season) % 5 === 2;
export const salePrice = (d, price) => (saleOn(d) ? Math.round(price * .7 / 100) * 100 : price);
// The peddler's goods. buff: lasts for the next match (or next training); now: takes effect at once; give: an item.
export const RARE_ITEMS = [
  { id: 'knuckle', name: '황금 너클', price: 25000, desc: '다음 경기 공격력 +20%.', buff: { atk: 1.2 } },
  { id: 'guardSet', name: '강철 보호대', price: 22000, desc: '다음 경기에서 쌓이는 부상 -40%.', buff: { guard: .6 } },
  { id: 'eelTonic', name: '등대 장어즙', price: 18000, desc: '피로 -60, 부상 -6. 바로 마신다.', now: { fat: 60, inj: 6 } },
  { id: 'champBandage', name: '챔피언의 붕대', price: 42000, desc: '부상 -40. 소지품에 넣어 둔다.', give: 'champBandage' },
  { id: 'waveCharm', name: '파도 부적', price: 20000, desc: '다음 경기를 피니셔 게이지 50으로 시작.', buff: { finStart: 50 } },
  { id: 'luckyChair', name: '행운의 접이식 의자', price: 15000, desc: '다음 경기 시작 때 내 옆에 의자가 놓여 있다.', buff: { chair: 1 } },
  { id: 'bookChoke', name: '기술의 서: 초크슬램', price: 40000, desc: '정면 잡기 기술. 떠돌이 상인만 파는 책.', learnMove: 'chokeslam' },
  { id: 'bookPile', name: '기술의 서: 파일드라이버', price: 44000, desc: '정면 잡기 기술. 떠돌이 상인만 파는 책.', learnMove: 'piledriver' },
  { id: 'saleBandage', name: '붕대 (상인 특가 30%)', price: 6700, desc: '항구의원 붕대를 30% 싸게. 부상 -9.', give: 'bandage', many: 1 },
];
export const BUFF_NAMES = { atk: '황금 너클', guard: '강철 보호대', finStart: '시작 게이지', chair: '행운의 의자', train: '훈련 효과 +15%' };
// 부둣가 악동단 in the lobby: weak at first; as you grow (level, and each time you beat them) they come back with
// chairs in hand and then a third man who runs in later (late: seconds, or as soon as one of them is down).
// k scales their health (and a little of their power); wait: seconds the others hang back while one is on you.
export const GANG = [
  { k: .72, ai: 'easy', who: ['galchi', 'myeolchi'], armed: [], wait: 5 },
  { k: .8, ai: 'easy', who: ['galchi', 'myeolchi'], armed: ['galchi'], wait: 4.6 },
  { k: .62, ai: 'easy', who: ['galchi', 'myeolchi', 'kkongchi'], armed: ['galchi'], wait: 5, late: { kkongchi: 60 } },
  { k: .62, ai: 'easy', who: ['galchi', 'myeolchi', 'kkongchi'], armed: ['galchi', 'kkongchi'], wait: 5, late: { kkongchi: 55 } },
];
// 선항 레슬링 — THE THREE WAVES: the story's states and clock live in ocean.js (d.ow); the LEVIATHAN in leviathan.js.
// (OW is kept for the old names: the dome is never wrecked any more, the belt is always fought under the lighthouse.)
export const OW = { delay: OCEAN.first, gap: OCEAN.calm1, rebuild: 0, damaged: [] };
export const SLOTS = 3;
// careers from before the 시너지: the chains that used to be free stay theirs
export const OLD_FREE = ['slamElbow', 'busterElbow', 'breakerStretch', 'cutterHammer', 'spearHammer', 'suplex2', 'german2', 'dragon2', 'superBomb'];
// 주간 파이널: three bonus matches a week (days 2, 4, 6 of each week) against one of the top of the ranking
export const weeklyOn = d => d.day >= 2 && [2, 4, 6].includes(d.day % 7);
// a mastery key: a move id, or 'fin:' + finisher id
// the Tab → 기술 list a move shows up in
export const SLOT_OF = { front: '정면 잡기', rear: '정면 잡기(돌려세워)', any: '정면 잡기', catch: '받아치기', counter: '반격' };
// the extra front-grab slots: Q/E/R + K open with the level, F + K is bought at 웨이브 상회 (d.flags.slotF)
export const SLOT_UNLOCK = { q: 4, e: 8, r: 12 };
export const SLOT_KEY = { n: 'K', f: '→+K', b: '←+K', u: 'W+K', d: 'S+K', q: 'Q+K', e: 'E+K', r: 'R+K', fk: 'F+K' };
export const slotOpen = (d, s) => (s === 'fk' ? !!(d.flags && d.flags.slotF) : SLOT_UNLOCK[s] ? (d.level || 1) >= SLOT_UNLOCK[s] : true);
export const moveSlotName = id => (MOVES[id] && SLOT_OF[MOVES[id].pos]) || '기술';
export const learnedText = id => `${MOVES[id].name} 습득! Tab → 기술 → ${moveSlotName(id)}에서 장착`;
export const moveLabel = k => (k.startsWith('fin:') ? (FINISHERS[k.slice(4)] || {}).name : (MOVES[k] || {}).name);
// Builds before the slots had one career: it counts as slot 1.
export function hasCareer(n) { return !!Save.get(saveKey(n)) || (n === 1 && !!legacyNewest()); }
export function anyCareer() { for (let n = 1; n <= SLOTS; n++) if (hasCareer(n)) return true; return false; }
export function slotInfo(n) {
  const d = Save.get(saveKey(n)) || (n === 1 ? legacyNewest() : null);
  if (!d || typeof d !== 'object' || !d.name) return null;
  const rec = d.record || {};
  return { name: d.name, look: d.look, season: d.season || 1, day: d.day || 1, level: d.level || 1, fame: d.fame || 0, w: rec.w || 0, l: rec.l || 0, champion: !!(d.flags && d.flags.champion), titles: (d.titles || []).length, over: !!d.retired || (d.injury || 0) >= 100, ending: d.ending ? d.ending.id : null, seen: !!(d.ending && d.ending.seen), ow: (d.ow && d.ow.state) || 'LOCKED', savedAt: d.savedAt || d.created || 0 };   // ow, seen: where the story is (the title screen's chapter)
}
// the slot played most recently (for 커리어 이어하기)
export function latestSlot() { let best = 0, at = -1; for (let n = 1; n <= SLOTS; n++) { const I = slotInfo(n); if (I && I.savedAt > at) { at = I.savedAt; best = n; } } return best || 1; }
export function deleteCareer(n) { Save.del(saveKey(n)); Save.del(saveKey(n) + '.chk'); if (n === 1) for (const k of LEGACY) { Save.del(k); Save.del(k + '.chk'); } }

export class Career {
  // o.scratch: a career that is never saved (the developer's test page, ?dev: scenes/DevLab.js)
  static create(n, setup, o = {}) {
    const c = new Career();
    if (o.scratch) c.scratch = true;
    const S = STYLE_BASE[setup.style] || STYLE_BASE.all;
    Object.assign(c.d, {
      saveSlot: n, name: setup.name || '신인', style: setup.style || 'all', look: setup.look, created: Date.now(),
      lv: { hp: 0, stun: 0, atk: 0, grp: 0, agi: 0, crit: 0, rec: 0, tough: 0, fin: 0, brk: 0 },
      moves: deepClone(S.moves), known: Array.from(new Set(Object.values(S.moves.front).concat(Object.values(S.moves.rear), [S.moves.catch, S.moves.counter]))), finisher: S.finisher,
    });
    c.d.league = c.newLeague(1);
    c.d.aux = { known: [], slots: [null, null, null] };   // 보조 기술 (I): none until 파식대 학원's lessons
    coachState(c.d);   // 백 관장's visits start empty (an old save without it gets its notes in migrate)
    c.frontOnly();
    c.save(true);
    return c;
  }
  static load(n) { const d = Save.get(saveKey(n)) || (n === 1 ? migrateLegacy(n) : null); if (!d) return null; const c = new Career(); Object.assign(c.d, d); c.d.saveSlot = n; c.oldSyn(d); c.migrate(); return c; }
  static loadCheckpoint(n) { if (!Save.get(saveKey(n))) migrateLegacy(n); const d = Save.get(saveKey(n) + '.chk'); if (!d) return null; const c = new Career(); Object.assign(c.d, d); c.d.saveSlot = n; c.oldSyn(d); c.migrate(); return c; }
  // a save from before the 시너지 (no syn in it) keeps the chains that used to be free, if it has fought at all
  oldSyn(raw) { if (raw && !('syn' in raw)) { const n = (this.d.record.w || 0) + (this.d.record.l || 0); this.d.syn = n ? OLD_FREE.slice() : []; } }
  constructor() {
    this.d = {
      v: 2, saveSlot: 1, name: '신인', style: 'all', look: null, money: 60000, fame: 0, xp: 0, level: 1, points: 0, injury: 0, fatigue: 0, weightGain: 0,
      record: { w: 0, l: 0, d: 0, ko: 0, pin: 0, streak: 0, official: 0 }, season: 1, day: 1, slot: 0, contract: null, offers: [], offersDay: 0,
      items: { bandage: 1, drink: 1 }, gear: {}, owned: [], outfit: null, flags: {}, npc: {}, h2h: {}, league: [], titles: [], history: [], loc: 'lobby', x: 240,
      seasonLog: { w: 0, l: 0, earned: 0, startLv: null, startRank: null, matches: [] }, earnedTotal: 0, lastResult: null, retired: false, events: {},
      dda: 0, ddaBoss: 0, ddaLog: [], ddaLogBoss: [], mitb: null, champ: null, motive: null, yahang: { wins: 0, king: 0, met: 0 }, mastery: {}, ow: { state: 'LOCKED' }, syn: [], synBook: 0, synText: 0, synPaid: {},
    };
  }
  // old saves: 이동 속도 + 점프력 become 민첩성 (the larger level; the smaller one comes back as points), 크리티컬 starts at 0
  migrate() {
    const coachOld = !this.d.coach;   // (from before 백 관장's visits: see the end)
    this.d.injury = injuryValue(this.d.injury);
    rvMigrate(this.d);   // careers from before 서도현's chapters: the bouts fought count as chapters
    // careers from before the I slots (2026-12-03) keep the two 보조 기술 they fought with, and are told about them once
    if (!this.d.aux) { const L = AUX_DEFAULT[this.d.style] || AUX_DEFAULT.all; this.d.aux = { known: L.slice(), slots: [L[0] || null, L[1] || null, null] }; if (this.d.flags) this.d.flags.auxTip = 'due'; }
    this.d.weightGain = this.weightGain;
    const q = this.d.quest;
    if (q && !q.done && q.dueAt == null) {
      if (questActive(this.d)) {
        q.at = dayIndex({ season: this.d.season, day: q.day });
        q.dueAt = dayIndex({ season: this.d.season, day: q.until });
      } else q.done = 'expired';
    }
    const L = this.d.lv;
    if (L && L.tough == null) {
      const down = L.down || 0, kbr = L.kbr || 0;
      L.tough = Math.max(down, kbr);
      this.d.points = (this.d.points || 0) + Math.floor(Math.min(down, kbr));
      delete L.down;
      delete L.kbr;
    }
    for (const id of Object.keys(EVOLVE)) {
      if (masteryLv(this.masteryOf(id)) === MAX_LV && this.d.known.includes(id)) this.unlockEvolution(id);
    }
    // Very old saves used Fog King as the placeholder for a vacant title.
    if (!this.d.flags.champion && this.d.champ === 'fogking' && !this.d.flags.fogTitle) this.d.champ = null;
    this.d.yahang = this.d.yahang || { wins: 0, king: 0, met: 0 }; this.d.items = this.d.items || {}; this.d.gear = this.d.gear || {}; this.d.npc = this.d.npc || {}; this.d.events = this.d.events || {}; this.d.buffs = this.d.buffs || {}; if (this.d.lv && this.d.lv.brk == null) this.d.lv.brk = 0; if (this.d.lv && this.d.lv.agi == null) { const L = this.d.lv, s = L.spd || 0, j = L.jump || 0; L.agi = Math.max(s, j); this.d.points = (this.d.points || 0) + Math.floor(Math.min(s, j)); L.spd = L.jump = 0; } if (this.d.lv && this.d.lv.crit == null) this.d.lv.crit = 0; if (this.d.dda == null) this.d.dda = 0; if (this.d.mitb === undefined) this.d.mitb = null; if (this.d.champ === undefined) this.d.champ = null; if (!this.d.mastery) this.d.mastery = {}; oceanMigrate(this.d); if (['PORT_RECONSTRUCTION', 'WORLD_WRESTLING_UNLOCKED'].includes(this.d.ow.state) && !this.d.harbor) harborBegin(this.d); if (!this.d.story) this.d.story = this.storyFromHistory(); this.frontOnly(); if (!this.d.syn) this.d.syn = []; if (!this.d.synPaid) this.d.synPaid = {};
    if (coachOld) coachMigrate(this, this.startKnown());   // what they already have: in the notes, no visits
  }
  startKnown() { const S = STYLE_BASE[this.d.style] || STYLE_BASE.all; return Array.from(new Set(Object.values(S.moves.front).concat(Object.values(S.moves.rear), [S.moves.catch, S.moves.counter]))); }
  // rear grabs are gone: the moves from the old rear slots go to Q/E/R + K once those are open (and stay known)
  frontOnly() { const M = this.d.moves; if (!M || !M.front) return; M.career = 1; const R = M.rear || {}; for (const [s, r] of [['q', 'n'], ['e', 'b'], ['r', 'u']]) { if (M.front[s] === undefined) M.front[s] = null; if (!M.front[s] && R[r] && slotOpen(this.d, s) && !Object.values(M.front).includes(R[r])) M.front[s] = R[r]; } if (M.front.fk === undefined) M.front.fk = null; }
  // careers from before the story log: the first match, win and loss from the history if it still holds them all
  storyFromHistory() { const d = this.d, h = d.history || [], n = (d.record.w || 0) + (d.record.l || 0) + (d.record.d || 0); if (!n) return {}; if (n > h.length) return { lost: 1 }; return { firstMatch: h[0], firstWin: h.find(x => x.won) || null, firstLoss: h.find(x => !x.won && !x.draw) || null }; }
  markStory(e) { const st = this.d.story || (this.d.story = {}); if (st.lost) return; if (!st.firstMatch) st.firstMatch = e; if (e.won && !st.firstWin) st.firstWin = e; if (!e.won && !e.draw && !st.firstLoss) st.firstLoss = e; }
  // d.slot is the time of day (0 morning, 1 afternoon, 2 evening); the save slot is d.saveSlot.
  save(checkpoint) {
    if (this.scratch) return;
    const n = this.d.saveSlot || 1;
    this.d.savedAt = Date.now();
    Save.set(saveKey(n), this.d);
    if (checkpoint) Save.set(saveKey(n) + '.chk', this.d);
  }
  // ---- league ----
  newLeague(season) {
    const base = ['baekpa', 'bjorn', 'taesan', 'neon', 'baeksang', 'mandeok', 'haneul', 'dongsu', 'dohyun', 'dueok', 'palcho', 'bokja'];
    if (season >= 2) base.splice(3, 0, 'ironma', 'gosu');
    const L = base.map((id, i) => ({ id, pts: (base.length - i) * 10, w: 0, l: 0 }));
    // BLACK ROPE stays in the league once you have met them
    if (this.d && this.d.br && this.d.br.stage !== 'NONE') BR.ids.forEach((id, i) => L.push({ id, pts: 60 + (id === 'brLeader' ? 14 : 8 - i * 2), w: 0, l: 0 }));
    return L;
  }
  get champion() { return this.d.flags.champion ? 'player' : (this.d.champ || null); }   // null: the harbour title is vacant
  get storyMatchPending() {
    const d = this.d;
    return bossMissing(d) || ['FIRST_INVASION_PENDING', 'SECOND_INVASION_PENDING', 'FINAL_INVASION_PENDING', 'ESCAPE_SEQUENCE'].includes(d.ow?.state);
  }
  // the harbour championship: the other finalist (서도현 if he is near the top), and the one the qualifier is against
  finalist() { const R = rvState(this.d); if (R.final && R.ch < 5 && this.d.champ !== 'dohyun') return 'dohyun'; const L = this.rankList().filter(e => e.id !== 'player' && CHARACTERS[e.id] && !CHARACTERS[e.id].thug); if (!L.length) return 'dohyun'; const r = L.slice(0, 3).find(e => e.id === 'dohyun'); return (r || L[0]).id; }
  qualifierFoe() { const fin = this.finalist(), L = this.rankList().filter(e => e.id !== 'player' && e.id !== fin && CHARACTERS[e.id] && !CHARACTERS[e.id].thug); return L.length ? L[0].id : null; }
  // Win streaks make the other wrestlers sharper and heavier, losses ease them off (B: dda range and steps).
  // strong foes have their own band: title matches, 선항 레슬링, bosses, the underground revenge
  static strongKind(kind, o) { return ['title', 'revenge', 'oceanSpecial'].includes(kind) || (kind === 'ship' && !!(o && CHARACTERS[o.opp] && /갑판장|항해사|선장/.test(CHARACTERS[o.opp].rank || ''))) || !!(o && (o.bossPhases || o.title || o.kind === 'rival')) || !!(o && CHARACTERS[o.opp] && CHARACTERS[o.opp].boss); }
  ddaFor(id, strong) {
    const d = this.d, raw = strong ? (d.ddaBoss || 0) * B.ddaStrongK : d.dda || 0, c = CHARACTERS[id];
    // the band cannot undo your growth: foes below you in the ranking barely move, the ones around you only so far,
    // and the higher your level the less any foe is raised (easing off is never limited)
    const rk = this.rankOf(id), me = this.rank, below = rk > me + 1 && rk < 99, near = Math.abs(rk - me) <= 2;
    const cap = (below ? B.ddaCapBelow : near ? B.ddaCapNear : B.ddaMax) * (1 - Math.min(.5, ((d.level || 1) - 1) * B.ddaLevelFade));
    const k = raw > 0 ? Math.min(raw, cap) : raw;
    if (!c || Math.abs(k) < .005) return {};
    const s = c.stats;
    return { stats: { hp: s.hp * (1 + k * .8), atk: s.atk * (1 + k * .5), stun: s.stun * (1 + k * .5) }, aiBoost: k };
  }
  fogMods(entrant) {
    const n = clamp(this.d.flags.fogDefeats ?? (this.d.yahang?.king ? 1 : 0), 0, FOG_MAX_GROWTH);
    const fog = CHARACTERS.fogking, stats = { ...fog.stats, ...entrant.stats }, moves = deepClone(fog.moves);
    stats.hp *= 1 + .06 * n;
    stats.stun *= 1 + .05 * n;
    stats.grp *= 1 + .04 * n;
    if (n >= 2) moves.front.e = 'giantSwing';
    if (n >= 3) moves.front.r = 'f5';
    const synergies = ['breakerStretch', 'whipBomb'];
    if (n >= 1) synergies.push('chokeElbow', 'whipChoke');
    if (n >= 2) synergies.push('german2', 'bomb2');
    if (n >= 3) synergies.push('whipF5', 'pileHammer');
    return { stats, moves, synergies, difficulty: n >= 3 ? 'expert' : entrant.difficulty, aiBoost: (entrant.aiBoost || 0) + .05 * n };
  }
  fogOffer(forcedOnly = false) {
    const d = this.d, f = d.flags;
    if (!f.metBoss || d.contract || f.seasonEnd || this.storyMatchPending) return null;
    const forced = !!f.champion && f.fogForcedAt != null && dayIndex(d) >= f.fogForcedAt;
    if (!forced && f.champion && f.fogForcedAt != null) return null;
    const title = f.champion && f.fogTitleHold >= FOG_CHALLENGE.title.matches && !f.fogTitleOffered;
    const rank = this.rank === 1 && f.fogRankHold >= FOG_CHALLENGE.rank.matches && !f.fogRankOffered;
    if (!forced && (forcedOnly || !title && !rank)) return null;
    const challenge = forced ? 'forced' : title ? 'title' : 'rank', belt = challenge !== 'rank';
    return { challenge, declines: FOG_CHALLENGE[challenge]?.decline || 0, kind: 'fogChallenge', opp: 'fogking', oppName: CHARACTERS.fogking.name,
      reward: belt ? 300000 : 170000, fame: belt ? 40 : 25, mode: 'single', arena: belt ? this.titleVenue.arena : 'hall',
      day: d.day + (forced ? 0 : 1), difficulty: 'hard', title: belt ? 1 : 0, defense: belt ? 1 : 0, bossPhases: 1 };
  }
  revengeRunIn(exclude, random = Math.random) {
    const d = this.d, now = dayIndex(d);
    const eligible = Object.entries(d.runInLosses || {}).filter(([id, at]) =>
      CHARACTERS[id]?.finisher && !exclude.includes(id) && now >= at && now - at <= REVENGE_RUN_IN.days &&
      (d.aff?.[id] || 0) <= REVENGE_RUN_IN.maxAff);
    if (!eligible.length || random() >= REVENGE_RUN_IN.chance) return null;
    eligible.sort((a, b) => b[1] - a[1]);
    return eligible[0][0];
  }
  markRevengeRunIn(id) {
    if (this.d.runInLosses) delete this.d.runInLosses[id];
    this.save();
  }
  answerFog(o, accept) {
    const d = this.d, f = d.flags, current = this.fogOffer();
    if (!current || current.challenge !== o.challenge) return null;
    if (current.challenge === 'forced') delete f.fogForcedAt;
    else {
      if (f.fogRankHold >= FOG_CHALLENGE.rank.matches) f.fogRankOffered = true;
      if (current.challenge === 'title') f.fogTitleOffered = true;
    }
    if (accept) return this.accept(current);
    const before = d.fame;
    d.fame = Math.max(0, d.fame - current.declines);
    this.save();
    return before - d.fame;
  }
  trackFog(rankBefore, heldBefore, counted) {
    const f = this.d.flags, rank = this.rank === 1, belt = f.champion;
    if (!rank) { f.fogRankHold = 0; f.fogRankOffered = false; }
    else if (counted && rankBefore === 1) f.fogRankHold = Math.min((f.fogRankHold || 0) + 1, FOG_CHALLENGE.rank.matches);
    if (!belt) { f.fogTitleHold = 0; f.fogTitleOffered = false; delete f.fogForcedAt; }
    else if (counted && heldBefore) f.fogTitleHold = Math.min((f.fogTitleHold || 0) + 1, FOG_CHALLENGE.title.matches);
  }
  // one step of the rubber band: the streak decides the size, the last ten results pull it toward the band
  ddaStep(k0, won, strong) {
    const d = this.d, logK = strong ? 'ddaLogBoss' : 'ddaLog', log = d[logK] || (d[logK] = []);
    log.push(won ? 1 : 0); while (log.length > B.ddaLog) log.shift();
    const st = d.record.streak || 0, step = won ? (st >= 5 ? B.ddaWin5 : st >= 3 ? B.ddaWin3 : B.ddaWin) : -(st <= -2 ? B.ddaLose2 : B.ddaLose);
    const T = strong ? B.ddaTargetStrong : B.ddaTarget, rate = log.reduce((s, x) => s + x, 0) / log.length;
    const pull = log.length >= 4 ? (rate > T[1] ? B.ddaPull : rate < T[0] ? -B.ddaPull : 0) : 0;
    return clamp(k0 + step + pull, B.ddaMin, B.ddaMax);
  }
  // Money in the Bank: the case you hold, or the one somebody holds against you
  get mitbDays() {
    const M = this.d.mitb;
    if (!M || !Number.isFinite(M.untilAt) && !Number.isFinite(M.until)) return 0;
    const end = Number.isFinite(M.untilAt) ? M.untilAt : dayIndex({ season: M.season || this.d.season, day: M.until });
    return Math.max(0, end - dayIndex(this.d) + 1);
  }
  get mitbOpen() { return this.mitbDays > 0 || !!(this.d.mitb?.awaitingDefense && CHARACTERS[this.d.mitb.holder]); }
  awardMitb(holder, guaranteed = false) {
    const d = this.d;
    d.mitb = { holder, guaranteed, until: d.day + MITB_DAYS, untilAt: dayIndex(d) + MITB_DAYS };
  }
  consumeMitb(holder, ticket = this.d.mitb) {
    if (!this.mitbOpen || ticket !== this.d.mitb || ticket?.holder !== holder) return false;
    this.d.mitb = null;
    return true;
  }
  cashInCandidate(random = Math.random) {
    const M = this.d.mitb, champion = this.champion;
    if (!champion || !this.mitbOpen || !CHARACTERS[M?.holder] || M.holder === champion) return null;
    return M.guaranteed || M.awaitingDefense || random() < MITB_RATE ? M.holder : null;
  }
  // Player rank: position among the league plus the player (1 = top contender).
  rankList() {
    const L = this.d.league.slice();
    const me = { id: 'player', pts: this.d.flags.rankPts || 0, w: this.d.record.w, l: this.d.record.l };
    L.push(me);
    L.sort((a, b) => b.pts - a.pts || Number(a.id === 'player') - Number(b.id === 'player'));
    return L;
  }
  get rank() { return this.rankList().findIndex(e => e.id === 'player') + 1; }
  rankOf(id) { return this.rankList().findIndex(e => e.id === id) + 1; }
  // ---- stats ----
  get stats() {
    const S = STYLE_BASE[this.d.style] || STYLE_BASE.all, b = Object.assign({}, S.stats), L = this.d.lv;
    b.hp += L.hp * STAT_GROWTH.hp[0]; b.stun += L.stun * STAT_GROWTH.stun[0];
    for (const k of ['atk', 'grp', 'rec', 'fin']) b[k] *= 1 + (L[k] || 0) * STAT_GROWTH[k][0];
    const tough = clamp(finiteNumber(L.tough), 0, 20);
    b.down *= 1 + tough * TOUGH.down; b.kbr *= 1 + tough * TOUGH.kbr;   // 맷집
    b.spd *= 1 + (L.agi || 0) * AGI.spd; b.jump *= 1 + (L.agi || 0) * AGI.jump;
    b.crit = B.critBase + (L.crit || 0) * STAT_GROWTH.crit[0];
    b.brk = 1 + (L.brk || 0) * STAT_GROWTH.brk[0];
    for (const slot in this.d.gear) { const it = SHOP_ITEMS.find(i => i.id === this.d.gear[slot]); if (it && it.mod) for (const k in it.mod) { if (k === 'stun' || k === 'hp') b[k] += it.mod[k]; else b[k] *= 1 + it.mod[k]; } }
    b.down = Math.min(b.down, 1.65);
    b.kbr = Math.min(b.kbr, 2.2);
    b.tech = clamp(finiteNumber(L.rec), 0, 20);
    b.weight += this.weightGain;
    b.lift *= (1 + L.grp * .015 + L.hp * .008) * (1 + this.weightGain * .01);
    return b;
  }
  get weightGain() { return clamp(finiteNumber(this.d.weightGain), 0, WEIGHT_FOOD_CAP); }
  buyWeightFood(amount, price) {
    if (this.weightGain >= WEIGHT_FOOD_CAP || !this.pay(price)) return false;
    this.d.weightGain = Math.min(WEIGHT_FOOD_CAP, this.weightGain + amount);
    return true;
  }
  get styleDef() { return STYLE_BASE[this.d.style] || STYLE_BASE.all; }
  look() {
    const L = deepClone(this.d.look);
    const o = this.d.outfit;
    if (o) for (const id of o) { const it = SHOP_ITEMS.find(i => i.id === id); if (!it) continue; if (it.look) Object.assign(L, deepClone(it.look)); if (it.mask) L.head.mask = deepClone(it.mask); if (it.hat) { L.head.hat = it.hat; L.head.hatCol = it.hatCol; } if (it.cape) L.cape = deepClone(it.cape); }
    return L;
  }
  // Fighter options for a match.
  entrant(ctrl = 'human') {
    const M = this.d.mastery || {}, evolved = Object.keys(EVOLVE).filter(b => masteryLv(M[b]) >= MAX_LV).map(b => EVOLVE[b]);
    return Object.assign(this.entrant0(ctrl), this.d.flags.reverseTide ? { reverseTide: true } : {}, evolved.length ? { evolved } : {});
  }
  entrant0(ctrl = 'human') {
    const S = this.styleDef, bf = this.d.buffs || {}, st = Object.assign({}, this.stats), fat = this.d.fatigue, mv = this.d.moves;
    if (bf.atk) st.atk *= bf.atk;
    return { char: Object.assign({}, CHARACTERS.rookie, { id: 'player', name: this.d.name, nick: S.label, style: this.d.style, look: this.look(), stance: S.stance, stats: st, chain: S.chain, run: S.run, air: S.air, dive: mv.topDown || S.dive, topStand: mv.topStand || 'missileDropkick', ground: 'stomp', moves: this.d.moves, finisher: this.d.finisher, color: '#3fe0d0', lines: { win: '해냈다!', lose: '다음엔…', intro: '시작이다.' } }), ctrl, name: this.d.name, stats: st, hpStart: fat > 70 ? .9 : 1, fin: Math.max(this.d.flags.pajeon ? 20 : fat < 20 ? 10 : 0, bf.finStart || 0), mastery: this.masteryPower(), synergies: (this.d.syn || []).slice(), aux: this.auxEquipped() };
  }
  rumbleReady() { return !!ringOutSlot(this.d.moves?.front, slot => slotOpen(this.d, slot)); }
  // ---- time ----
  get timeText() { return `시즌 ${this.d.season} · ${this.d.day}일차 ${SLOT_NAMES[this.d.slot]}`; }
  spendSlot(n = 1) {
    const d = this.d;
    d.slot += n;
    const msgs = [];
    while (d.slot > 2) { d.slot -= 3; msgs.push(...this.nextDay(true)); }
    return msgs;
  }
  sleep() { const d = this.d; d.slot = 0; const m = this.nextDay(false); d.fatigue = Math.max(0, d.fatigue - 70); this.save(true); return m; }
  nextDay(forced) {
    const d = this.d, msgs = [];
    // The case runs out. Yours is gone. Somebody else's waits for the next official match of a champion who is you (or
    // whose belt you are booked for); with nobody holding the belt it waits for the harbour championship to crown
    // somebody, never taking the vacant belt off-screen (that is the championship's to decide), until the season ends;
    // against another wrestler it is cashed in off-screen.
    if (d.mitb && this.mitbDays <= 1) {
      const M = d.mitb, name = CHARACTERS[M.holder]?.name, champion = this.champion;
      if (M.holder === 'player') {
        d.mitb = null;
        msgs.push('머니 인 더 뱅크 가방의 기한이 지났다… 도전권이 사라졌다.');
      } else if (!name || M.holder === champion) {
        d.mitb = null;
      } else if (!champion && d.day >= SEASON_DAYS) {
        d.mitb = null;
        msgs.push(`벨트의 주인이 정해지지 않은 채 시즌이 끝났다. ${name}의 가방은 쓰이지 못했다.`);
      } else if (d.flags.champion || d.contract?.title || !champion) {
        if (!champion && !M.awaitingDefense) msgs.push(`${josa(name, '은/는')} 가방을 든 채 새 챔피언이 정해지기를 기다린다.`);
        if (d.flags.champion && !M.warned) { M.warned = 1; msgs.push(`${josa(name, '이/가')} 다음 공식 경기에서 가방 캐시인을 예고했다.`); }
        M.awaitingDefense = true;
      } else {
        d.mitb = null;
        const rr = new RNG(d.season * 77 + d.day), took = rr.chance(.45), was = CHARACTERS[champion].name;
        if (took) { d.champ = M.holder; if (M.holder === 'fogking') d.flags.fogTitle = 1; }
        msgs.push(took ? `${josa(name, '이/가')} 가방을 써서 ${josa(was, '을/를')} 꺾었다! 새 챔피언이다.` : `${josa(name, '이/가')} 가방을 썼지만 ${josa(was, '이/가')} 벨트를 지켰다.`);
      }
    }
    // as champion you are not in the Money in the Bank: somebody wins the case and comes for you
    if (d.flags.champion && !d.mitb && d.day >= 8 && !d.events['mitb' + d.season]) {
      const rr = new RNG(d.season * 91 + d.day), top = this.rankList().filter(e => e.id !== 'player' && CHARACTERS[e.id] && !CHARACTERS[e.id].thug).slice(0, 4);
      const h = rr.pick(top.length ? top : [{ id: 'dohyun' }]).id;
      d.events['mitb' + d.season] = 'ai';
      this.awardMitb(h);
      msgs.push(`${josa(CHARACTERS[h].name, '이/가')} 머니 인 더 뱅크 가방을 차지했다. 챔피언, 언제 들이닥칠지 모른다!`);
    }
    // contract deadline passed without a match
    if (d.contract && d.contract.challenge !== 'forced' && d.day >= d.contract.day) {
      const loss = d.contract.kind === 'rival' ? RV.loss : 6;
      if (d.contract.kind === 'rival') rvAfter(this, this.rivalTerms(d.contract), false, false, msgs);
      msgs.push(`${d.contract.oppName}와의 계약 경기에 나가지 않았다. 명성 -${loss}, 기권패 처리.`);
      d.fame = Math.max(0, d.fame - loss); d.record.l++; d.record.streak = 0; d.contract = null; d.flags.noShow = (d.flags.noShow || 0) + 1;
    }
    // the champion's royalties: shirts, posters, a milk advert
    // (2026-12-04) as much as the belt's standing (벨트 위상) and the contract from the defenses (champion.js)
    if (d.flags.champion) { champDay(this, msgs); const roy = Math.round((8000 + d.fame * 60) * royaltyK(d) / 1000) * 1000; this.earn(roy); msgs.push(`챔피언 굿즈 로열티 +${fmtMoney(roy)} (벨트 위상 ${Math.round(reign(d).prestige)})`); }
    msgs.push(...morningGifts(d));   // the harbour's people and the sponsor, for the pier
    const before = dayIndex(d);
    d.day++;
    const questPaused = bossMissing(d) || ['FIRST_INVASION', 'SECOND_INVASION_PENDING', 'FINAL_INVASION_PENDING', 'ESCAPE_SEQUENCE'].includes(d.ow?.state);
    const questMsg = questMorning(d, questPaused, before);
    if (questMsg) msgs.push(questMsg);
    msgs.push(...marketMorning(d, before));
    if (forced) d.fatigue = Math.min(100, d.fatigue + 10);
    if (d.br && d.br.lobby === 'damaged' && d.day >= d.br.fixAt) { brLobbyFix(this); msgs.push('김 반장이 로비 정리를 끝냈다. 훈련장도 다시 연다.'); }
    if (d.day > SEASON_DAYS) { d.flags.seasonEnd = true; }
    // league simulation: others win and lose too
    const r = new RNG(d.season * 100 + d.day);
    for (const e of d.league) { if (r.chance(.35)) { const up = r.chance(.5 + (CHARACTERS[e.id].stats.hp - 100) / 400); e.pts += up ? 4 : -2; up ? e.w++ : e.l++; } }
    this.trackFog(null, false, false);
    return msgs;
  }
  // ---- injuries ----
  // a higher level and more health: less injury from the same match (B.injuryLvK, B.injuryHpK)
  get injuryResist() { const lv = Math.max(1, finiteNumber(this.d.level) || 1), hp = finiteNumber(this.stats.hp) || 100; return 1 / (1 + B.injuryLvK * (lv - 1) + B.injuryHpK * Math.max(0, hp - 100) / 100); }
  get injuryLevel() { const i = this.d.injury; return i >= B.injuryDanger ? 'danger' : i >= B.injuryWarn ? 'warn' : 'ok'; }
  healInjury(pts) {
    const before = injuryValue(this.d.injury);
    this.d.injury = injuryValue(before - Math.max(0, finiteNumber(pts)));
    return before - this.d.injury;
  }
  // ---- economy ----
  canPay(n) { return this.d.money >= n; }
  pay(n) { if (this.d.money < n) return false; this.d.money -= n; return true; }
  earn(n) { this.d.money += n; this.d.earnedTotal += n; this.d.seasonLog.earned += n; }
  xpNeed() { return 80 + this.d.level * 40; }
  addXp(n) {
    const d = this.d, ups = [];
    d.xp += n;
    while (d.xp >= this.xpNeed()) { d.xp -= this.xpNeed(); d.level++; d.points += 2; ups.push(d.level); }
    // growing up is felt: every level eases both bands a little
    if (ups.length) { d.dda = Math.max(B.ddaMin, (d.dda || 0) - B.ddaLevelCredit * ups.length); d.ddaBoss = Math.max(B.ddaMin, (d.ddaBoss || 0) - B.ddaLevelCredit * ups.length); }
    return ups;
  }
  // Scheduled events share their eligibility across the office, arena and event banner.
  eventOffers() {
    const d = this.d, out = [], difficulty = d.season >= 2 ? 'hard' : 'normal';
    if (d.day > SEASON_DAYS) return out;
    const retake = d.flags.retakeWins >= MITB_RETAKE_WINS;
    if (!d.flags.champion && !this.mitbOpen && (retake || d.day >= EVENT_DAYS.mitb[0] && d.day <= EVENT_DAYS.mitb[1] && !d.events['mitb' + d.season])) {
      const foe = this.mitbFoe();
      out.push({ opp: 'mitb', oppName: '머니 인 더 뱅크', mode: 'single', special: 'ladder', arena: this.titleVenue.arena,
        reward: 240000 + (d.season - 1) * 40000, fame: 18, kind: 'event', day: retake ? Math.min(SEASON_DAYS, d.day + 2) : EVENT_DAYS.mitb[1], difficulty,
        desc: retake ? '타이틀 상실 후 공식전 3연승으로 얻은 기회.' : `1:1 래더 매치 · 상대 ${CHARACTERS[foe].name}. 가방으로 타이틀전에 도전할 수 있다.`,
        event: retake ? `mitbRetake${d.season}-${d.day}` : 'mitb' + d.season, mitb: 1, mitbFoe: foe, retake });
    }
    if (d.day >= EVENT_DAYS.rumble[0] && d.day <= EVENT_DAYS.rumble[1] && !d.events['rumble' + d.season]) out.push({ opp: 'rumble', oppName: '만선 럼블', mode: 'rumble', arena: 'hall', reward: 280000 + (d.season - 1) * 50000, fame: 22, kind: 'event', day: EVENT_DAYS.rumble[1], difficulty, desc: '10인 로얄럼블. 톱로프 너머로 떨어지면 탈락. 참가하려면 들어 던지기를 잡기 칸에 장착한다.', event: 'rumble' + d.season });
    if (d.day >= EVENT_DAYS.tag[0] && d.day <= EVENT_DAYS.tag[1] && !d.events['tag' + d.season]) out.push({ opp: 'tag', oppName: '항구 태그 대전', mode: 'tag', arena: 'pier', reward: 210000 + (d.season - 1) * 40000, fame: 15, kind: 'event', day: EVENT_DAYS.tag[1], difficulty, desc: '2대2 태그 매치. 파트너는 서도현.', event: 'tag' + d.season });
    return out;
  }
  featuredMatches() {
    const d = this.d, ct = d.contract;
    if (ct) return ct.day >= d.day && (ct.kind === 'event' || isSpecialOffer(ct)) ? [ct] : [];
    const offers = d.offersDay === d.day ? d.offers.filter(isSpecialOffer) : [];
    return this.eventOffers().concat(offers);
  }
  // the season's three events for the schedule board: their days, and whether this season's is already decided
  eventCalendar() {
    const d = this.d;
    return [['mitb', '머니 인 더 뱅크'], ['rumble', '만선 럼블'], ['tag', '항구 태그 대전']].map(([k, name]) => ({ key: k, name, from: EVENT_DAYS[k][0], to: EVENT_DAYS[k][1], over: !!d.events[k + d.season] || d.day > EVENT_DAYS[k][1] }));
  }
  // ---- offers ----
  makeOffers() {
    const d = this.d, r = new RNG(d.season * 1000 + d.day * 7 + d.record.w * 3);
    const ranks = this.rankList(), me = this.rank, out = [];
    const others = ranks.filter(e => e.id !== 'player');
    const pick = off => { const i = me - 1 + off, j = i > me - 1 ? i - 1 : i; return others[clamp(j, 0, others.length - 1)]; };
    const lvl = rk => (d.season >= 2 ? ['normal', 'hard', 'hard', 'expert'] : ['easy', 'normal', 'normal', 'hard'])[clamp(Math.floor((14 - rk) / 4), 0, 3)];
    const mk = (opp, kind, extra = {}) => {
      const rk = this.rankOf(opp.id), c = CHARACTERS[opp.id];
      const reward = Math.round((22000 + (15 - rk) * 5200) * (kind === 'challenge' ? 1.4 : 1) * (1 + (d.season - 1) * .3) / 1000) * 1000;
      return Object.assign({ opp: opp.id, oppName: c.name, mode: 'single', arena: 'hall', reward, fame: kind === 'challenge' ? 9 : 6, kind, day: d.day + 1 + r.int(0, 2), difficulty: lvl(rk), rank: rk, desc: '' }, extra);
    };
    let third;
    if (d.flags.champion && others.length > 3) {
      // the champion (2026-12-04): nobody is 'above' any more (the rank-relative picks all fell on one wrestler). A
      // non-title bout (lose it and they are the #1 contender), an open challenge, a stipulation: the field, fresh faces first
      const P = champPool(this, others), cid = contenderOf(this, others), nt = P.find(e => e.id !== cid) || P[0];
      out.push(mk(nt, 'normal', { nonTitle: 1, desc: `논타이틀전. 지면 ${josa(CHARACTERS[nt.id].name, '이/가')} 1위 도전자가 된다.` }));
      const of = openFoe(this, others, r, [nt.id, cid]);
      if (of) out.push(mk(of, 'challenge', { open: 1, oppName: '???', fame: 10, desc: '오픈 챌린지. 누가 응할지는 입장할 때 안다. 이기면 명성과 벨트 위상이 오른다.' }));
      third = P.find(e => !out.some(o => o.opp === e.id) && e.id !== cid) || P[P.length - 1];
    } else {
      out.push(mk(pick(-1), 'normal', { desc: '바로 위 순위. 이기면 순위를 빼앗는다.' }));
      let ch = pick(r.chance(.5) ? -3 : -2);
      if (out.some(o => o.opp === ch.id)) ch = pick(-4);
      out.push(mk(ch, 'challenge', { desc: '한참 위 순위. 위험하지만 보수와 명성이 크다.' }));
      third = pick(r.int(0, 2));
      for (let k = 1; k < 6 && out.some(o => o.opp === third.id); k++) third = pick(k % 2 ? k : -k - 1);
    }
    const stips = [[1, { mode: 'pin', desc: '핀폴 매치. 체력 0으로는 끝나지 않는다. 눌러야 이긴다.' }], [1, { arena: 'pier', desc: '부두 특설 링. 관중 앞 야외 경기.' }]];
    if (d.day >= 3 || d.season > 1) stips.push([1.3, { special: 'ladder', pay: 1.3, desc: '래더 매치. 링 위에 매달린 계약서 가방을 먼저 떼어 내는 쪽이 이긴다.' }]);
    if (d.day >= 4 || d.season > 1) stips.push([1.1, { falls: 2, pay: 1.4, desc: '3판 2선승제(투 아웃 오브 스리 폴). 두 번 먼저 이겨야 한다.' }]);
    if (d.day >= 5 || d.season > 1) stips.push([1.2, { special: 'cage', pay: 1.3, desc: '스틸 케이지. KO·핀폴, 또는 철창을 넘어 탈출하면 승리.' }]);
    if (d.day >= 8 || d.season > 1) stips.push([1.1, { special: 'cell', pay: 1.5, arena: 'hall', desc: '헬 인 어 셀. 링 밖까지 덮인 철창, 장외 카운트가 없다.' }]);
    const sp = r.weighted(stips, s => s[0])[1], extra = Object.assign({}, sp);
    out.push(mk(third, 'stip', extra));
    if (extra.pay) { const o = out[out.length - 1]; o.reward = Math.round(o.reward * extra.pay / 1000) * 1000; o.fame += 3; }
    const rival = this.rivalCall();
    if (rival) {
      const i = out.findIndex(o => o.opp === rival.opp);
      if (i >= 0) out.splice(i, 1);
      out.unshift(rival);
    }
    // BLACK ROPE: their special match (a rematch after a raid or a run-in, otherwise a challenge every few days)
    { const bo = brOffer(this, mk); if (bo && !out.some(o => o.opp === bo.opp)) out.unshift(bo); }
    out.unshift(...this.eventOffers());
    const caseHolder = this.mitbOpen && CHARACTERS[d.mitb?.holder] ? d.mitb.holder : null;
    if (d.flags.champion && !d.contract && (caseHolder || d.day % 3 === 0 || !d.flags.lastDefense)) {
      // the #1 contender (champion.js): not the one who just had a shot
      const cid = contenderOf(this, others.filter(e => e.id !== caseHolder)), ch = cid ? { id: cid } : { id: this.cashInRival(caseHolder) };
      out.unshift(this.defenseOffer(ch.id, mk));
    }
    if (me === 1 && d.fame >= 55 && !d.flags.champion && CHARACTERS[d.champ]) out.unshift({ opp: d.champ, oppName: CHARACTERS[d.champ].name, mode: 'single', arena: this.titleVenue.arena, reward: 260000, fame: 36, kind: 'title', day: d.day + 2, difficulty: d.season >= 2 ? 'expert' : 'hard', rank: 0, desc: `챔피언 타이틀 매치 · 3판 2선승. 벨트는 지금 ${CHARACTERS[d.champ].name}의 허리에 있다.`, title: 1, falls: 2, bossPhases: 1 });
    // the harbour championship while the belt has no owner: the league's qualifier (2nd or better, fame 45) or 야항's
    // ticket (안개왕), then the final in the dome
    if (!d.flags.champion && !d.champ) {
      const fin = this.finalist();
      if (d.flags.ticket && fin) out.unshift({ opp: fin, oppName: CHARACTERS[fin].name, mode: 'single', arena: this.titleVenue.arena, reward: 300000, fame: 40, kind: 'title', day: d.day + 2, difficulty: d.season >= 2 ? 'expert' : 'hard', rank: 0, desc: `항구 챔피언십 결승 · 3판 2선승. ${d.flags.ticket === 'yahang' ? '야항 대표' : '공식 리그 대표'}로 나선다. 이기면 항구 헤비급 챔피언.` + (fin === 'dohyun' && rvState(d).ch < 5 ? ' 라이벌 서도현과의 마지막 장.' : ''), rvFinal: fin === 'dohyun' && rvState(d).ch < 5 ? 1 : 0, title: 1, final: 1, falls: 2, bossPhases: 1 });
      else if (!d.flags.ticket && me <= 2 && d.fame >= 45) { const q = this.qualifierFoe(); if (q) out.unshift({ opp: q, oppName: CHARACTERS[q].name, mode: 'single', arena: 'hall', reward: 90000, fame: 12, kind: 'official', qualifier: 1, day: d.day + 1, difficulty: 'hard', rank: this.rankOf(q), desc: '항구 챔피언십 예선. 이기면 공식 리그 대표 출전권을 얻는다.' }); }
    }
    d.offers = visibleOffers(out, d.flags.champion ? 6 : 4);   // the champion's own three come after the defense, events and the rival (the office scrolls)
    d.offersDay = d.day;
    return d.offers;
  }
  // the one who climbs the ladder against you: one of the top of the ranking (never the champion)
  mitbFoe() { const d = this.d, top = this.rankList().filter(e => e.id !== 'player' && e.id !== this.champion && CHARACTERS[e.id] && !CHARACTERS[e.id].thug).slice(0, 4); return top.length ? new RNG(d.day * 17 + d.season).pick(top).id : this.cashInRival(this.champion); }
  cashInRival(excluded) {
    return this.rankList().find(e => e.id !== excluded && e.id !== 'player' && CHARACTERS[e.id] && !CHARACTERS[e.id].thug)?.id
      || (excluded === 'dohyun' ? 'taesan' : 'dohyun');
  }
  // 서도현's chapter: always one on one; the place, the rule and what is on it come from the chapter (rivalStory.js)
  rivalTerms(offer = {}) { return rvTerms(this, offer); }
  // The office and the lobby point at the same challenge and consume it together.
  get contender() { return contenderOf(this, this.rankList().filter(e => e.id !== 'player')); }   // the champion's #1 contender (champion.js)
  get dayIndex() { return dayIndex(this.d); }
  // the title defense against id (the office, or booked when the #1 contender calls you out in the lobby)
  defenseOffer(id, mk) {
    const d = this.d, rk = this.rankOf(id), c = CHARACTERS[id];
    return { opp: id, oppName: c.name, mode: 'single', arena: this.titleVenue.arena, reward: Math.round((120000 + d.season * 40000) / 1000) * 1000, fame: 14, kind: 'official', day: d.day + 2, difficulty: (d.season >= 2 ? ['normal', 'hard', 'hard', 'expert'] : ['easy', 'normal', 'normal', 'hard'])[clamp(Math.floor((14 - rk) / 4), 0, 3)], rank: rk, title: 1, defense: 1, falls: 0, desc: `챔피언 방어전 · 1위 도전자 ${c.name}. 지면 벨트를 내준다.` };
  }
  rivalCall() {
    const d = this.d;
    if (d.contract || d.flags.seasonEnd || this.storyMatchPending || d.flags.fogForcedAt != null || this.fogOffer() || (d.season || 1) === 1 && d.day < RV.from) return null;
    if (d.rivalCall?.day < d.day || (d.rivalCall?.season && d.rivalCall.season !== d.season)) d.rivalCall = null;
    if (!d.rivalCall && !rvDue(this)) return null;
    d.rivalCall = { ...this.rivalTerms(d.rivalCall || undefined), season: d.season };
    return d.rivalCall;
  }
  closeRivalCall() {
    const d = this.d;
    d.rivalCall = null; d.offers = []; d.offersDay = 0;
    d.flags.rivalAt = dayIndex(d);
  }
  // turned down: he comes back in a couple of days with the same chapter
  declineRival() {
    if (!this.d.rivalCall) return 0;
    const d = this.d, before = d.fame;
    this.closeRivalCall();
    rvState(d).declined = dayIndex(d);
    d.fame = Math.max(0, d.fame - RV.decline);
    this.save();
    return before - d.fame;
  }
  accept(o) {
    this.d.contract = deepClone(o.kind === 'rival' ? this.rivalTerms(o) : o);
    this.d.offers = [];
    if (o.kind === 'rival') this.closeRivalCall();
    this.save();
    return this.d.contract;
  }
  // ---- after a match ----
  applyResult(kind, res, info = {}) {
    const d = this.d, h = res.human, won = res.won, draw = res.draw;
    const heldBefore = !!d.flags.champion;
    const official = ['official', 'event', 'title'].includes(kind);
    const booked = official && d.contract && (!info.offer || info.offer === d.contract) ? d.contract : null;
    const source = booked || info.offer;
    const cashIn = res.result?.cashIn;
    const revenge = res.result?.revengeRunIn;
    const winnerId = !won && !draw && CHARACTERS[res.result?.winner?.charId] ? res.result.winner.charId : null;
    let c = source;
    if (cashIn && c) c = { ...c, title: 1, cashIn, opp: winnerId || c.opp, oppName: CHARACTERS[winnerId]?.name || c.oppName };
    if (revenge && c && winnerId === revenge) c = { ...c, opp: revenge, oppName: CHARACTERS[revenge].name };
    const out = { lines: [], money: 0, fame: 0, xp: 0, injury: 0, ups: [], rankBefore: this.rank, rankAfter: 0 };
    // cut short by 선항 레슬링 (nothing on the record: not a loss, not a draw; the contract is void) / an exhibition
    if (res.result && (res.result.interrupted || res.result.exhibition)) {
      const c0 = booked;
      if (res.result.interrupted && c0) { d.history.push({ won: false, draw: false, nc: 1, opp: c0.oppName, kind, how: 'interrupted', day: d.day, season: d.season }); if (d.history.length > 40) d.history.shift(); d.contract = null; }
      out.lines.push(res.result.interrupted ? '경기 중단 — 선항 레슬링의 난입. 기록에 남지 않는다 (계약은 무효).' : '시범 경기 — 기록에 남지 않는다.');
      out.rankAfter = this.rank; this.save(); return out;
    }
    // injuries: proportional to damage actually taken, never from practice
    d.injury = injuryValue(d.injury);
    if (kind !== 'practice' && h) {
      const maxHp = Math.max(1, finiteNumber(this.stats.hp));
      let inj = Math.max(0, finiteNumber(h.dmgTaken)) / maxHp * B.injuryPerBar + (h.ko ? B.injuryKO : 0) + Math.max(0, finiteNumber(h.finishersTaken)) * B.injuryFinisher + (h.ringOuts ? B.injuryRingOut : 0);
      inj *= (1 + injuryValue(d.fatigue) / 250) * (B.injuryRate || 1) * (finiteNumber(d.buffs?.guard) || 1) * this.injuryResist;
      const before = d.injury;
      d.injury = injuryValue(before + Math.round(inj * 10) / 10);
      out.injury = Math.round((d.injury - before) * 10) / 10;
    }
    if (kind === 'oceanSpecial' && !won && !draw) { const before = d.injury; d.injury = Math.max(d.injury, OCEAN.special.injury); out.injury = Math.round((d.injury - before) * 10) / 10; out.lines.push(`세 명에게 당했다… 부상 ${Math.round(d.injury)}% (항구의원에 가 보자)`); }
    if (kind !== 'practice') { d.flags.pajeon = 0; d.buffs = d.buffs && d.buffs.train ? { train: d.buffs.train } : {}; }   // one-match buffs are used up
    // move mastery: landed grapple moves and the finisher (sparring counts half)
    out.mastery = this.gainMastery(h && h.uses, kind === 'practice' ? MASTERY.practice : 1);
    if (kind === 'practice') { out.lines.push('연습 경기는 기록에 남지 않는다.'); d.fatigue = Math.min(100, d.fatigue + 8); this.save(); return out; }
    if (h) habitAdd(d, h.uses, h.tries);   // 버릇 연구: what you leaned on (서도현 reads it before his next chapter)
    if (!draw && !res.result.forfeit) { const strong = Career.strongKind(kind, c), key = strong ? 'ddaBoss' : 'dda', k0 = d[key] || 0; d[key] = this.ddaStep(k0, !!won, strong); const p = Math.round(d[key] * 100); if (Math.round(k0 * 100) !== p) out.lines.push(`${strong ? '강적' : '상대'} 보정 ${p >= 0 ? '+' : ''}${p}% (${won ? '이길수록 다음 상대가 강해진다' : '조금 숨 돌릴 틈이 생겼다'})`); }
    d.fatigue = Math.min(100, d.fatigue + (official ? 24 : 16));
    if (draw) d.record.d++;
    else if (won) { d.record.w++; d.record.streak = Math.max(1, d.record.streak + 1); d.seasonLog.w++; if (res.result.how === 'ko') d.record.ko++; if (res.result.how === 'pin') d.record.pin++; }
    else { d.record.l++; d.record.streak = Math.min(-1, d.record.streak - 1); d.seasonLog.l++; }
    let money = 0, fame = 0, xp = won ? 60 : draw ? 35 : 25;
    if (c) {
      if (cashIn) out.lines.push(`${CHARACTERS[cashIn].name}의 캐시인으로 3인 챔피언십 매치가 됐다.`);
      if (revenge) out.lines.push(`${CHARACTERS[revenge].name}의 난입 피니셔로 KO. 난입자가 승자가 됐다.`);
      money = won ? c.reward : Math.round(c.reward * (draw ? .5 : .25) / 1000) * 1000;
      fame = won ? c.fame : draw ? 2 : 1;
      if (res.result.forfeit) { money = 0; fame = -3; }
      if (c.mitb && draw) { money = 0; fame = 0; }   // nobody took the case: no pay, and it can be climbed for again in the window (half the purse every 8 minutes would be a job)
      if (c.opp === 'fogking' && won && !res.result.forfeit && (kind === 'yahangKing' || kind === 'title' || kind === 'official')) {
        const previous = d.flags.fogDefeats ?? (d.yahang?.king ? 1 : 0);
        d.flags.fogDefeats = Math.min(FOG_MAX_GROWTH, previous + 1);
      }
      if (c.kind === 'rival') {
        d.flags.rivalBouts = (d.flags.rivalBouts || 0) + 1;
        d.flags.rivalAt = dayIndex(d);
        if (won) d.flags.rivalWins = (d.flags.rivalWins || 0) + 1;
        else if (!draw) {
          money = 0;
          fame = -RV.loss;
          out.lines.push(`라이벌전 패배 · 명성 ${fame}`);
        }
      }
      if (!won && (kind === 'brawl' || kind === 'revenge')) { money = 0; fame = kind === 'revenge' ? -1 : 0; }
      xp += won ? 20 + (c.kind === 'challenge' ? 30 : 0) : 0;
      if (c.opp && CHARACTERS[c.opp]) { const r = d.h2h[c.opp] || { w: 0, l: 0 }; won ? r.w++ : draw ? 0 : r.l++; d.h2h[c.opp] = r; }
      if (source?.opp && CHARACTERS[source.opp] && !res.quit && !res.result.forfeit && !draw && !revenge && !cashIn && ['official', 'title', 'free', 'dojo', 'yahang', 'yahangKing', 'revenge'].includes(kind)) {
        const losses = d.runInLosses || (d.runInLosses = {});
        if (won) losses[source.opp] = dayIndex(d); else delete losses[source.opp];
      }
      if (c.opp && isBR(c.opp)) { out.lines.push(...brAfterMatch(this, c.opp, won, draw)); if (c.br) { const B = brState(d); B.rematch = 0; B.lastOffer = d.day; if (B.window) B.window.done = 1; } }
      // ranking points
      if (kind === 'official' || kind === 'title') {
        d.record.official++;
        const opp = d.league.find(e => e.id === c.opp);
        const myPts = d.flags.rankPts || 0;
        if (won) {
          d.flags.rankPts = Math.max(myPts, opp?.pts ?? myPts) + 3;
          if (opp) { opp.l++; opp.pts = Math.max(0, opp.pts - 4); }
        } else if (!draw) {
          d.flags.rankPts = Math.max(0, myPts - 3);
          if (opp) { opp.pts += 3; opp.w++; }
        }
        if (c.qualifier && won && !d.flags.ticket) { d.flags.ticket = 'league'; out.lines.push('항구 챔피언십 출전권을 얻었다! (공식 리그 대표)'); }
        if (c.title && c.final && !won && !draw && !d.flags.champion) { d.champ = c.opp; if (c.opp === 'fogking') d.flags.fogTitle = 1; d.flags.ticket = null; out.lines.push(`${josa(c.oppName, '이/가')} 항구 헤비급 챔피언이 됐다… 다시 1위에 오르면 벨트에 도전할 수 있다.`); }
        if (c.title && won && !d.flags.champion) { d.flags.champion = true; d.flags.champDay = d.day; d.flags.ticket = null; delete d.flags.retakeWins; this.owBegin(); d.titles.push({ name: '항구 헤비급 챔피언', season: d.season, day: d.day }); out.lines.push(c.cashIn === 'player' ? '가방 캐시인 성공! 새 챔피언이 탄생했다!' : '새 챔피언이 탄생했다!'); }
        else if (c.title && won) { out.lines.push(c.cashIn ? '가방 캐시인을 막아 냈다! 벨트는 그대로다.' : '방어 성공! 벨트를 지켰다.'); d.flags.lastDefense = d.day; d.flags.defenses = (d.flags.defenses || 0) + 1; }
        else if (c.title && !won && !draw && d.flags.champion) { d.flags.champion = false; d.champ = c.opp; d.flags.retakeWins = 0; if (c.opp === 'fogking') d.flags.fogTitle = 1; oceanBeltLost(d);
          out.lines.push(c.cashIn === c.opp ? `${josa(c.oppName, '이/가')} 가방을 써서 벨트를 빼앗아 갔다…` : `벨트를 ${c.oppName}에게 내줬다…`); }
        else if (c.cashIn && winnerId && winnerId !== d.champ) {
          d.champ = winnerId; if (winnerId === 'fogking') d.flags.fogTitle = 1;
          out.lines.push(`${josa(CHARACTERS[winnerId].name, '이/가')} 3인 챔피언십에서 벨트를 차지했다.`);
        }
        if (c.cashIn && d.mitb?.holder === c.cashIn) this.consumeMitb(c.cashIn);
        if (c.challenge === 'rank' && c.kind === 'fogChallenge' && !won && !draw && d.flags.champion && !res.result.forfeit) {
          d.flags.fogForcedAt = dayIndex(d) + 1;
          out.lines.push('안개왕이 내일 챔피언십 매치를 예고했다.');
        }
        if (kind === 'official' && booked && !c.title && d.flags.retakeWins != null && !draw) {
          d.flags.retakeWins = won && !res.result.forfeit ? Math.min(MITB_RETAKE_WINS, d.flags.retakeWins + 1) : 0;
        }
      }
      // 서도현's chapter (after the points above): what was on it changes hands, the story moves on (a walk-out is a loss)
      if (c.kind === 'rival') rvAfter(this, c, won && !res.result.forfeit, draw && !res.result.forfeit, out.lines);
      if (c.title && c.final && c.opp === 'dohyun') rvFinal(this, won, draw, out.lines);
      if (!res.result.forfeit) champAfter(this, c, won, draw, out.lines, res.result.hype || 0);   // the belt's standing, defenses, 도전자 명부 (champion.js)
      if (c.event && !c.mitb) d.events[c.event] = won ? 'win' : 'done';
      // Money in the Bank: only the one who unhooks the case gets it. Walking out ends your chance like a loss (as it
      // always did); time running out with the case still hanging is no decision, to be climbed for again in the window
      const grabbed = c.mitb && res.result.how === 'ladder' && !res.result.forfeit && (won || winnerId) && !this.mitbOpen && !d.events[c.event];
      if (c.mitb && (grabbed || res.result.forfeit) && !d.events[c.event]) {
        if (c.event) d.events[c.event] = won ? 'win' : 'done';
        if (c.retake) d.flags.retakeWins = 0;
      }
      if (grabbed) {
        if (won) { this.awardMitb('player'); d.flags.mitbWon = (d.flags.mitbWon || 0) + 1; out.lines.push(`머니 인 더 뱅크 가방을 땄다! ${this.mitbDays}일 안에 경기장 대기실에서 타이틀전 캐시인을 신청할 수 있다.`); }
        else { this.awardMitb(winnerId, true); out.lines.push(`${josa(CHARACTERS[winnerId].name, '이/가')} 가방을 땄다. ${this.champion ? '챔피언이 빈틈을 보이면 캐시인을 노린다.' : '벨트의 주인이 정해지면 그 챔피언을 노린다.'}`); }
      } else if (c.mitb && draw) out.lines.push(`아무도 가방을 떼어 내지 못했다. ${c.day}일까지 다시 도전할 수 있다.`);
      if (booked === d.contract) d.contract = null;
    } else { money = won ? 15000 + d.season * 5000 : 3000; fame = won ? 2 : 0; xp = won ? 35 : 18; }
    if (h) { xp += Math.min(30, (h.moves || 0) * 4) + (h.counters || 0) * 3; }
    if (fame > 0 && d.record.streak >= 3) { fame += 2; out.lines.push(`${d.record.streak}연승! 명성 보너스 +2`); }
    // finishing in style
    const fb = won && res.result && res.result.finishBy;
    if (fb === 'finisher') { const bonus = Math.round(Math.max(5000, money * .25) / 1000) * 1000; money += bonus; fame += 3; xp += 25; out.lines.push(`피니셔 마무리! 보너스 +${fmtMoney(bonus)} · 명성 +3`); }
    else if (fb === 'move') { const bonus = Math.round(Math.max(3000, money * .12) / 1000) * 1000; money += bonus; fame += 1; xp += 12; out.lines.push(`기술 마무리! 보너스 +${fmtMoney(bonus)} · 명성 +1`); }
    d.fame = clamp(d.fame + fame, 0, 999);
    this.earn(Math.max(0, money));
    out.money = money; out.fame = fame; out.xp = xp;
    // 부두 복구 기금: the league adds a tenth of every prize while the pier is down
    if (money > 0 && kind !== 'practice' && harborBroken(d)) { const g = harborAdd(d, 'league', leagueShare(money)); if (g) out.lines.push(`연맹이 상금의 10%를 부두 복구 기금에 보탰다 +${fmtMoney(g)}`); }
    const lv0 = d.level;
    out.ups = this.addXp(xp);
    for (const s in SLOT_UNLOCK) if (lv0 < SLOT_UNLOCK[s] && d.level >= SLOT_UNLOCK[s]) out.lines.push(`정면 잡기 칸 ${SLOT_KEY[s]} 열림! Tab → 기술에서 기술을 넣자`);
    if (lv0 < AUX_SLOT3_LV && d.level >= AUX_SLOT3_LV) out.lines.push('보조 기술(I) 셋째 칸 열림! Tab → 상황 기술에서 넣자');
    out.rankAfter = this.rank;
    this.trackFog(out.rankBefore, heldBefore, !!c && ['official', 'title'].includes(kind) && !res.quit && !res.result.forfeit && res.result.how !== 'nocontest');
    d.lastResult = { won, draw, opp: c ? c.oppName : '', kind, how: res.result.how, day: d.day, inj: out.injury, rank: out.rankAfter, oppId: c ? c.opp : null, season: d.season, sp: spKey(res.match && res.match.cfg) || undefined };
    d.history.push(d.lastResult); if (d.history.length > 40) d.history.shift();
    if (kind !== 'practice') this.markStory(d.lastResult);
    d.seasonLog.matches.push(d.lastResult);
    this.save();
    return out;
  }
  // Rival relationship with 서도현.
  rel(id, v) { const n = this.d.npc[id] || (this.d.npc[id] = { talks: 0, rel: 0, seen: 0 }); if (v) n.rel = clamp(n.rel + v, -10, 10); return n; }
  money() { return fmtMoney(this.d.money); }
  learnable(by) { return LEARNABLE.filter(l => l.by === by && !this.d.known.includes(l.id)); }
  learn(id) {
    const d = this.d;
    if (d.known.includes(id)) return;
    d.known.push(id);
    this.markNew('moves', id);
    if (MOVES[id]) coachDue(d, 'move', id);   // 백 관장: equip it (Tab → 기술)
    // a move that completes a 시너지 (both moves now owned): news for the town
    for (const k in SYNERGY) { const S = SYNERGY[k]; if (!(d.syn || []).includes(k) && needMoves(S).includes(id) && synReady(d.known, S) && (S.kind === 'syn' || d.synText)) (d.synNews || (d.synNews = [])).push(k); }
  }
  learnSynergy(id) { const d = this.d; if (SYNERGY[id] && !d.syn.includes(id)) { d.syn.push(id); this.markNew('syn', id); coachDue(d, 'follow'); } }
  // new in Tab (2026-12-03): moves, 시너지 and evolutions not looked at yet. The town screen points at Tab under the goal
  // until the 기술 / 시너지 page has been opened; unspent stat points stay on it until they are spent.
  markNew(kind, id) { const N = this.d.tabNew || (this.d.tabNew = { moves: [], syn: [], evo: [] }); if (!N[kind]) N[kind] = []; if (!N[kind].includes(id)) N[kind].push(id); }
  newCount(kind) { const N = this.d.tabNew; return N && N[kind] ? N[kind].length : 0; }
  tabNews() {
    const d = this.d, out = [];
    if (d.points > 0) out.push(`능력치 포인트 ${d.points}`);
    if (this.newCount('moves')) out.push(`새 기술 ${this.newCount('moves')}`);
    if (this.newCount('syn')) out.push(`새 시너지 ${this.newCount('syn')}`);
    if (this.newCount('evo')) out.push(`기술 진화 ${this.newCount('evo')}`);
    if (this.newCount('aux')) out.push(`새 보조 기술 ${this.newCount('aux')}`);
    return out;
  }
  seenTab(tab) { const N = this.d.tabNew; if (!N) return; if (tab === 2) { N.moves = []; N.evo = []; } else if (tab === 4) N.syn = []; else if (tab === 5) N.aux = []; }
  synergyState(id) { const d = this.d, S = SYNERGY[id]; return d.syn.includes(id) ? 'learned' : synReady(d.known, S) ? 'ready' : 'missing'; }
  weeklyOffer() {
    const d = this.d, key = 'wf' + d.season + '_' + d.day;
    if (!weeklyOn(d) || d.events[key]) return null;
    const champ = this.champion, all = this.rankList();
    const top = all.filter(e => e.id !== 'player' && e.id !== champ && CHARACTERS[e.id] && !CHARACTERS[e.id].thug).slice(0, 5);
    if (!top.length) return null;
    const e = top[(d.day * 3 + d.season) % top.length], ch = CHARACTERS[e.id];
    return { kind: 'weekly', opp: e.id, oppName: ch.name, rank: all.indexOf(e) + 1, mode: 'single', arena: 'hall', reward: 25000 + d.season * 10000, fame: 4, difficulty: d.season >= 2 ? 'expert' : 'hard', day: d.day, event: key, desc: '주간 파이널: 이기면 상대가 기술을 직접 가르쳐 준다' };
  }
  // what a beaten finalist teaches: one of their grapple moves you lack, else their finisher
  weeklyLesson(opp) {
    const ch = CHARACTERS[opp], d = this.d;
    if (!ch) return null;
    const pool = [...Object.values(ch.moves.front || {}), ...Object.values(ch.moves.rear || {})].filter((id, i, a) => MOVES[id] && !d.known.includes(id) && a.indexOf(id) === i);
    if (pool.length) return { move: pool[(d.day + d.season) % pool.length] };
    if (ch.finisher && FINISHERS[ch.finisher] && !this.finKnown().includes(ch.finisher)) return { fin: ch.finisher };
    return null;
  }
  // where the belt is fought: the lighthouse dome, or the basement once 선항 레슬링 wrecked the dome
  get titleVenue() { return domeWrecked(this.d) ? { arena: 'basement', loc: 'basement', name: '지하 격투장', x: 540 } : { arena: 'dome', loc: 'dome', name: '등대 돔', x: 480 }; }
  // which beat of the story is due when you walk into a place (not on the way back from a match)
  owDue(loc) { return oceanDue(this.d, loc); }
  owBegin() { return oceanBegin(this.d); }
  // the entrance plan for a match: your stage of the career, who holds the belt, who you have seen walk out before
  entranceOpt(kind, o, settings) {
    const d = this.d, on = settings && settings.entrance != null ? settings.entrance : 1;
    if (!on) return null;
    const belt = d.flags.champion ? 'player' : o && o.opp && o.opp === this.champion ? o.opp : null;
    return { player: { stage: playerStage(d) }, belt, seen: Object.assign({}, d.flags.seenEnt || {}), short: on === .5 };
  }
  gangTier() { const d = this.d, p = (d.level || 1) + (d.flags.gangBeaten || 0) * 2; return clamp(Math.floor((p - 1) / 4), 0, GANG.length - 1); }
  // the lobby brawl's line-up for the current tier (season 2 sharpens their AI one step)
  gangMatch() {
    const d = this.d, G = GANG[this.gangTier()], up = { easy: 'normal', normal: 'hard', hard: 'hard' };
    const gang = G.who.map(id => { const S = CHARACTERS[id].stats, k = G.k * (id === 'myeolchi' ? .92 : 1), p = .55 + .45 * k; return { char: id, ctrl: 'ai', difficulty: d.season >= 2 ? up[G.ai] : G.ai, team: 1, waitTurn: G.wait, armed: G.armed.includes(id) ? 1 : 0, late: G.late && G.late[id] || 0, stats: { hp: S.hp * k, stun: S.stun * Math.min(1, k + .06), atk: S.atk * p, grp: S.grp * p } }; });
    return { G, gang, events: [] };
  }
  // 보조 기술 (I): learned in 파식대 학원's lessons; two slots and a third at level 10 (data/auxMoves.js)
  auxEquipped() { const A = this.d.aux; return A ? A.slots.filter((id, i) => id && AUX[id] && A.known.includes(id) && auxSlotOpen(this.d, i)) : []; }
  learnAux(id) {
    const A = this.d.aux || (this.d.aux = { known: [], slots: [null, null, null] });
    if (!AUX[id] || A.known.includes(id)) return false;
    A.known.push(id); this.markNew('aux', id); coachDue(this.d, 'aux', id);
    const i = A.slots.findIndex((s, k) => !s && auxSlotOpen(this.d, k));
    if (i >= 0) A.slots[i] = id;
    return true;
  }
  equipAux(i, id) {
    const A = this.d.aux;
    if (!A || !auxSlotOpen(this.d, i) || (id && !A.known.includes(id))) return false;
    for (let k = 0; k < A.slots.length; k++) if (A.slots[k] === id) A.slots[k] = null;
    A.slots[i] = id || null;
    return true;
  }
  equipMove(pos, slot, id) { if (MOVES[id] && this.d.known.includes(id) && (pos !== 'front' || slotOpen(this.d, slot))) this.d.moves[pos][slot] = id; }
  equipSpecial(kind, id) { if (MOVES[id] && this.d.known.includes(id) && MOVES[id].pos === kind) this.d.moves[kind] = id; }
  // finishers you can switch between (Tab → 기술 → F)
  finKnown() { const d = this.d; if (!d.finKnown) d.finKnown = [d.finisher]; if (!d.finKnown.includes(d.finisher)) d.finKnown.unshift(d.finisher); return d.finKnown; }
  learnFinisher(id) { const L = this.finKnown(); if (FINISHERS[id] && !L.includes(id)) { L.push(id); coachDue(this.d, 'fin', id); } }
  // ---- move mastery ----
  masteryPower() { const o = {}, M = this.d.mastery || {}; for (const k in M) { const lv = masteryLv(M[k]); if (lv) o[k] = lv * MASTERY.bonus; } return o; }
  masteryOf(k) { return (this.d.mastery || {})[k] || 0; }
  gainMastery(uses, rate = 1) {
    const d = this.d, M = d.mastery || (d.mastery = {}), out = { gains: [], ups: [], evolved: [] };
    for (const k in uses || {}) {
      const n = Math.min(MASTERY.cap, uses[k] | 0), name = moveLabel(k);
      if (!n || !name) continue;
      const before = M[k] || 0, add = Math.max(1, Math.round(n * MASTERY.use * rate)), lv0 = masteryLv(before);
      M[k] = before + add;
      const lv = masteryLv(M[k]);
      out.gains.push({ k, name, add, lv });
      if (lv > lv0) out.ups.push({ k, name, lv, text: `${name} ${lvText(lv)} (피해 +${Math.round(lv * MASTERY.bonus * 100)}%)` });
      const evo = lv >= MAX_LV && this.unlockEvolution(k);
      if (evo) out.evolved.push({ from: k, to: evo, fromName: name, toName: MOVES[evo].name });
    }
    out.gains.sort((a, b) => b.add - a.add);
    return out;
  }
  unlockEvolution(from) {
    const to = EVOLVE[from], known = this.d.known;
    if (!MOVES[to] || known.includes(to)) return null;
    known.push(to);
    this.markNew('evo', to); coachDue(this.d, 'evolve', { from, to });
    if (MOVES[to].autoEquip !== false) this.swapMove(from, to);
    return to;
  }
  // an evolved move takes the old one's place in every slot it was in
  swapMove(from, to) { const mv = this.d.moves; for (const pos of ['front', 'rear']) for (const s in mv[pos]) if (mv[pos][s] === from) mv[pos][s] = to; }
}
