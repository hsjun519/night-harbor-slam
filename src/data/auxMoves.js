// 보조 기술: what the I key can do besides the dash move (2026-12-03). A fighter carries a few (a career buys them as
// lessons at 파식대 학원; everybody else gets two by style). The moves themselves live in combat/AuxSystem.js.
import { BALANCE as B } from './balance.js';

export const AUX = {
  ropeHang: { name: '로프에 걸기', how: '쓰러졌거나 휘청이거나 밀려나거나 달리던 상대 앞에서 I (맞힌 직후에도 된다)', desc: '상대를 가던 쪽 로프에 3초 동안 걸어 둔다. 걸린 상대에게 달려들며 J는 로프 드롭킥, I는 반동 회전 킥(에너지 25).', cost: B.ropeHangCost, cd: 8 },
  ropeSpear: { name: '반동 작살', how: '내가 로프 반동을 받아 달려 나올 때 I', desc: '반동을 실어 몸을 날려 상대 허리를 꿰뚫는다. 빗나가면 넘어진다.', cost: B.ropeSpearCost, cd: 0 },
  cutterCounter: { name: '역습 커터', how: '달려오거나 로프에서 튕겨 오는 상대 앞에서 I', desc: '달려드는 상대의 목을 감아 커터로 내리꽂는다. 타이밍이 어긋나면 헛손질.', cost: B.cutterCounterCost, cd: 6 },
  wavePop: { name: '파도 굴리기', how: '코너 위에서 서 있는 상대에게 I', desc: '코너 위에서 뛰어내리며 상대를 감아 굴려 그대로 누른다. 잡기라 막기를 뚫는다.', cost: 0, cd: 0 },
};
export const AUX_DEFAULT = {
  air: ['ropeHang', 'wavePop'], tech: ['ropeHang', 'cutterCounter'], power: ['ropeSpear', 'ropeHang'], heavy: ['ropeSpear', 'ropeHang'], brawl: ['ropeSpear', 'cutterCounter'], all: ['ropeHang', 'ropeSpear'],
};
// a career's lessons at 파식대 학원: the price, the fame it takes, what the dummy does meanwhile (AIController.dummy) and
// the two steps the practice ring asks for: the situation, then the move. `place`: where the lesson starts (MatchScene)
export const AUX_LESSON = {
  ropeHang: { price: 30000, fame: 0, dummy: 'idle', place: 'mid', steps: ['J로 더미를 때린다 (K 밀치기도 된다)', '맞힌 직후 I: 밀려나는 더미를 로프에 건다'] },
  cutterCounter: { price: 45000, fame: 10, dummy: 'charge', place: 'mid', steps: ['더미가 달려온다: 정면에서 기다린다', '부딪히기 직전에 I: 역습 커터'] },
  ropeSpear: { price: 50000, fame: 15, dummy: 'idle', place: 'mid', steps: ['같은 방향 두 번 + 꾹: 더미 반대쪽 로프로 달려가 튕겨 나온다', '튕겨 나와 달리는 동안 더미 앞에서 I: 반동 작살'] },
  wavePop: { price: 55000, fame: 20, dummy: 'idle', place: 'corner', steps: ['코너를 바라본 채 W: 코너 위에 선다', '서 있는 더미를 보고 I: 파도 굴리기'] },
};
// the key letters in these texts as the player's own keys: label(action) is InputManager.label (rebinding, a pad)
const KEY_OF = { I: 'aux', J: 'atk', K: 'grab', L: 'dodge', W: 'up' };
export function auxKeys(t, label) { return label ? String(t).replace(/(^|[^A-Za-z])([IJKLW])(?![A-Za-z])/g, (m, a, k) => a + label(KEY_OF[k])) : String(t); }
// the career's I slots: two, a third from this level
export const AUX_SLOT3_LV = 10;
export function auxSlotOpen(d, i) { return i < 2 || (d.level || 1) >= AUX_SLOT3_LV; }
// what lands when each one lands (AuxSystem's auxHit; 로프에 걸기 has its own ropeHung)
export const AUX_HIT = { ropeSpear: 'ropeSpearMove', cutterCounter: 'cutterCounterMove', wavePop: 'wavePopMove' };
// the move whose mastery each one counts toward
export const AUX_MASTERY = { ropeHang: 'ropeHang', ropeSpear: 'ropeSpearMove', cutterCounter: 'cutterCounterMove', wavePop: 'wavePopMove' };
// o.aux: the career's own list (bought lessons, possibly none); otherwise the character's, otherwise by style
export function auxLoadout(char, o = {}) { return new Set(o.aux || (char && char.aux) || AUX_DEFAULT[char && char.style] || AUX_DEFAULT.all); }
