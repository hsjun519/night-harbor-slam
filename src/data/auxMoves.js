// 보조 기술: what the I key can do besides the dash move (2026-12-03). A fighter carries a few (a career buys them as
// lessons at 파식대 학원; everybody else gets two by style). The moves themselves live in combat/AuxSystem.js.
export const AUX = {
  ropeHang: { name: '로프에 걸기', how: '쓰러졌거나 휘청이거나 밀려나거나 달리던 상대 앞에서 I', desc: '상대를 가던 쪽 로프에 3초 동안 걸어 둔다. 걸린 상대에게 달려들며 J는 로프 드롭킥, I는 반동 회전 킥(에너지 25).', cost: 0, cd: 8 },
  ropeSpear: { name: '반동 작살', how: '내가 로프 반동을 받아 달려 나올 때 I', desc: '반동을 실어 몸을 날려 상대 허리를 꿰뚫는다. 빗나가면 넘어진다.', cost: 20, cd: 0 },
  cutterCounter: { name: '역습 커터', how: '달려오거나 로프에서 튕겨 오는 상대 앞에서 I', desc: '달려드는 상대의 목을 감아 커터로 내리꽂는다. 타이밍이 어긋나면 헛손질.', cost: 15, cd: 6 },
  wavePop: { name: '파도 굴리기', how: '코너 위에서 서 있는 상대에게 I', desc: '코너 위에서 뛰어내리며 상대를 감아 굴려 그대로 누른다. 잡기라 막기를 뚫는다.', cost: 0, cd: 0 },
};
export const AUX_DEFAULT = {
  air: ['ropeHang', 'wavePop'], tech: ['ropeHang', 'cutterCounter'], power: ['ropeSpear', 'ropeHang'], heavy: ['ropeSpear', 'ropeHang'], brawl: ['ropeSpear', 'cutterCounter'], all: ['ropeHang', 'ropeSpear'],
};
// o.aux: the career's own list (bought lessons, possibly none); otherwise the character's, otherwise by style
export function auxLoadout(char, o = {}) { return new Set(o.aux || (char && char.aux) || AUX_DEFAULT[char && char.style] || AUX_DEFAULT.all); }
