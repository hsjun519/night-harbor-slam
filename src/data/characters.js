// Wrestlers. A new wrestler is one entry here plus a look in looks.js.
import { LOOKS } from './looks.js';

/* stats: hp, stun (max values), atk, grp (grapple), spd, jump, rec (move recovery), down (down recovery),
   fin (finisher charge), weight, lift (lifting power), kbr (knockback resist).
   moves: front/rear slots n (K), f (toward+K), b (away+K), u (W+K), d (S+K). */
const front = (n, f, b, u, d) => ({ n, f, b, u, d });
export const STYLES = {
  power: { name: '파워하우스', desc: '높은 체력과 무거운 던지기' },
  air: { name: '하이플라이어', desc: '빠른 발과 공중 공격' },
  tech: { name: '테크니션', desc: '다양한 잡기와 반격' },
  brawl: { name: '브롤러', desc: '강력한 기본 공격' },
  heavy: { name: '슈퍼 헤비급', desc: '밀리지 않는 거구' },
  all: { name: '올라운더', desc: '균형 잡힌 능력' },
};
export const CHARACTERS = {
  // 백 관장's practice dummy: it takes everything and gives nothing back (the gym's practice ring, the 시너지 lessons)
  dummy: {
    name: '연습용 더미', nick: '백 관장 체육관 비품', style: 'all', look: LOOKS.dummy, stance: 'std', color: '#c4a57a', thug: 1, dummy: 1,
    stats: { hp: 100, stun: 100, atk: .9, grp: .9, spd: .9, jump: .9, rec: 1, down: 1, fin: 1, weight: 96, lift: 1.3, kbr: 1 },
    chain: ['jab', 'cross', 'hook'], run: 'lariat', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'suplex', 'powerbomb', 'ddt'), rear: front('german', 'ringOut', 'backdropDriver', 'atomic', 'bulldog'), catch: 'backBody', counter: 'hipToss' },
    finisher: 'dawn', taunt: 'taunt', win: 'win', ai: { aggr: .4, air: .2, grab: .4, def: .5, rope: .2, taunt: 0, dirty: 0 }, voice: .6,
    lines: { intro: '……', win: '……', lose: '……' },
  },
  rookie: {
    name: '신인', nick: '이름 없는 파도', style: 'all', look: LOOKS.rookie, stance: 'std', color: '#3fe0d0',
    stats: { hp: 100, stun: 100, atk: 1, grp: 1, spd: 1, jump: 1, rec: 1, down: 1, fin: 1, weight: 96, lift: 1.3, kbr: 1 },
    chain: ['jab', 'cross', 'hook'], run: 'lariat', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'suplex', 'powerbomb', 'ddt'), rear: front('german', 'ringOut', 'backdropDriver', 'atomic', 'bulldog'), catch: 'backBody', counter: 'hipToss' },
    finisher: 'dawn', taunt: 'taunt', win: 'win', ai: { aggr: .55, air: .4, grab: .55, def: .5, rope: .35, taunt: .2, dirty: .2 }, voice: 1,
    lines: { intro: '여기서부터 시작이야.', win: '좋아, 한 발짝 더!', lose: '…다음엔 다를 거야.' },
  },
  taesan: {
    name: '강태산', nick: '인간 크레인', style: 'power', look: LOOKS.taesan, stance: 'power', color: '#ff8a2b',
    stats: { hp: 118, stun: 108, atk: 1.1, grp: 1.14, spd: .9, jump: .88, rec: .95, down: .95, fin: .96, weight: 122, lift: 2.1, kbr: 1.2 },
    chain: ['palm', 'elbow', 'overhand'], run: 'shoulder', air: 'flyingElbow', dive: 'diveSplash', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'backbreaker', 'powerbomb', 'chokeslam'), rear: front('german', 'ringOut', 'giantSwing', 'atomic', 'backdropDriver'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'container', taunt: 'taunt', win: 'winFlex', ai: { aggr: .6, air: .1, grab: .85, def: .45, rope: .25, taunt: .2, dirty: .2 }, voice: .72,
    lines: { intro: '자, 하역 시작한다.', win: '오늘 물량, 끝!', lose: '허리가… 나갔나.' },
  },
  haneul: {
    name: '윤하늘', nick: '갈매기', style: 'air', look: LOOKS.haneul, stance: 'air', color: '#3aa6e8', topStand: 'topCrossbody',
    stats: { hp: 86, stun: 92, atk: .94, grp: .92, spd: 1.17, jump: 1.26, rec: 1.1, down: 1.1, fin: 1.12, weight: 70, lift: 1, kbr: .82 },
    chain: ['lowkick', 'midkick', 'spinkick'], run: 'flyKnee', air: 'dropkick', dive: 'diveMoon', ground: 'elbowdrop',
    moves: { front: front('headDrop', 'irishWhip', 'suplex', 'bellyToBelly', 'ddt'), rear: front('bulldog', 'ringOut', 'backdropDriver', 'atomic', 'german'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'typhoon', taunt: 'taunt', win: 'win', ai: { aggr: .6, air: .9, grab: .35, def: .55, rope: .7, taunt: .25, dirty: .05 }, voice: 1.5,
    lines: { intro: '바람이 딱 좋은걸?', win: '높이, 더 높이!', lose: '날개가… 젖었어.' },
  },
  dohyun: {
    name: '서도현', nick: '매듭', style: 'tech', look: LOOKS.dohyun, stance: 'tech', color: '#e9e2c8',
    stats: { hp: 97, stun: 100, atk: .95, grp: 1.18, spd: 1.03, jump: 1, rec: 1.16, down: 1.05, fin: 1.05, weight: 94, lift: 1.5, kbr: 1 },
    chain: ['jab', 'elbow', 'knee'], run: 'bigboot', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'bellyToBelly', 'backbreaker', 'ddt'), rear: front('german', 'ringOut', 'anchorHold', 'backdropDriver', 'atomic'), catch: 'spinebuster', counter: 'armDrag' },
    finisher: 'anchor', taunt: 'tauntCall', win: 'win', ai: { aggr: .5, air: .25, grab: .8, def: .8, rope: .35, taunt: .1, dirty: .1 }, voice: 1,
    lines: { intro: '너와 나, 누가 먼저 올라가나 보자.', win: '매듭은 풀리지 않아.', lose: '…인정하지.' },
  },
  dongsu: {
    name: '마동수', nick: '용접공', style: 'brawl', look: LOOKS.dongsu, stance: 'box', color: '#39e6c0',
    stats: { hp: 106, stun: 110, atk: 1.17, grp: .94, spd: .99, jump: .95, rec: 1, down: 1, fin: 1, weight: 104, lift: 1.4, kbr: 1.08 },
    chain: ['jab', 'cross', 'uppercut'], run: 'lariat', air: 'flyingElbow', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'cornerSmash', 'slapFest', 'ddt'), rear: front('backdropDriver', 'ringOut', 'german', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'weld', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .85, air: .15, grab: .4, def: .4, rope: .3, taunt: .2, dirty: .25 }, voice: .85,
    lines: { intro: '불꽃 튀길 준비됐나?', win: '때웠다. 단단하게.', lose: '용접봉… 떨어졌네.' },
  },
  mandeok: {
    name: '오만덕', nick: '고래', style: 'heavy', look: LOOKS.mandeok, stance: 'heavy', color: '#2aa7b8',
    stats: { hp: 138, stun: 124, atk: 1.06, grp: 1.04, spd: .8, jump: .74, rec: .88, down: .9, fin: .95, weight: 164, lift: 1.9, kbr: 1.7 },
    chain: ['sumoPush', 'sumoPush', 'belly'], run: 'bodyBlock', air: 'buttDrop', dive: 'diveQuake', ground: 'elbowdrop',
    moves: { front: front('bodySlam', 'irishWhip', 'cornerSmash', 'airplane', 'gutBuster'), rear: front('backdropDriver', 'ringOut', 'giantSwing', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'tsunami', taunt: 'taunt', win: 'win', ai: { aggr: .5, air: .2, grab: .6, def: .4, rope: .15, taunt: .3, dirty: .05 }, voice: .6,
    lines: { intro: '밥은 먹고 왔어?', win: '아이고 배 꺼졌다.', lose: '썰물이구먼…' },
  },
  neon: {
    name: '네온 제이', nick: '항구의 조명', style: 'all', look: LOOKS.neon, stance: 'dance', color: '#ff4fa3',
    stats: { hp: 96, stun: 97, atk: 1.02, grp: 1, spd: 1.1, jump: 1.12, rec: 1.06, down: 1.05, fin: 1.22, weight: 80, lift: 1.2, kbr: .94 },
    chain: ['palm', 'spinback', 'capoeira'], run: 'slideKick', air: 'axeKick', dive: 'diveKick', ground: 'elbowdrop',
    moves: { front: front('bellyToBelly', 'irishWhip', 'suplex', 'headDrop', 'ddt'), rear: front('bulldog', 'ringOut', 'german', 'atomic', 'backdropDriver'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'neonspin', taunt: 'tauntDance', win: 'win', ai: { aggr: .6, air: .6, grab: .45, def: .5, rope: .55, taunt: .55, dirty: .15 }, voice: 1.35,
    lines: { intro: '카메라, 나만 잡아!', win: '앙코르는 없어~', lose: '조명 꺼… 창피해.' },
  },
  fogking: {
    name: '안개왕', nick: '등대를 끈 남자', style: 'power', look: LOOKS.fogking, stance: 'fog', color: '#9aa3c2',
    stats: { hp: 128, stun: 120, atk: 1.14, grp: 1.17, spd: .97, jump: .95, rec: 1.1, down: 1.15, fin: 1.1, weight: 126, lift: 2.3, kbr: 1.3 },
    chain: ['palm', 'midkick', 'overhand'], run: 'bigboot', air: 'flyingElbow', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('chokeslam', 'irishWhip', 'backbreaker', 'powerbomb', 'piledriver'), rear: front('german', 'ringOut', 'anchorHold', 'atomic', 'backdropDriver'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'blackout', taunt: 'tauntBow', win: 'winFog', ai: { aggr: .6, air: .2, grab: .75, def: .75, rope: .25, taunt: .15, dirty: .2 }, voice: .55,
    lines: { intro: '……보이지 않는 것이 두려운가.', win: '안개는 걷히지 않는다.', lose: '…빛이군.' },
  },
  bokja: {
    name: '박복자', nick: '어시장 철썩 손', style: 'brawl', look: LOOKS.bokja, stance: 'std', color: '#e0405a',
    stats: { hp: 104, stun: 104, atk: 1.05, grp: 1.06, spd: .95, jump: .88, rec: 1, down: 1.05, fin: 1.1, weight: 90, lift: 1.6, kbr: 1.05 },
    chain: ['slap', 'backhand', 'slap'], run: 'shoulder', air: 'buttDrop', dive: 'diveSplash', ground: 'stomp',
    moves: { front: front('slapFest', 'irishWhip', 'bodySlam', 'airplane', 'ddt'), rear: front('backdropDriver', 'ringOut', 'giantSwing', 'atomic', 'bulldog'), catch: 'backBody', counter: 'hipToss' },
    finisher: 'homerun', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .75, air: .15, grab: .55, def: .4, rope: .25, taunt: .3, dirty: .3 }, voice: 1.2,
    lines: { intro: '떨이요 떨이! 매가 떨이!', win: '덤으로 하나 더 줄까?', lose: '아이고 내 생선…' },
  },
  dueok: {
    name: '두억', nick: '도깨비', style: 'brawl', look: LOOKS.dueok, stance: 'oni', color: '#f0c24a',
    stats: { hp: 110, stun: 104, atk: 1.14, grp: 1.02, spd: .98, jump: 1, rec: .98, down: 1.05, fin: 1.02, weight: 110, lift: 1.7, kbr: 1.1 },
    chain: ['claw', 'claw2', 'headbutt'], run: 'shoulder', air: 'crossbody', dive: 'diveHead', ground: 'elbowdrop',
    moves: { front: front('gutBuster', 'irishWhip', 'bodySlam', 'piledriver', 'ddt'), rear: front('german', 'ringOut', 'backdropDriver', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'club', taunt: 'tauntDance', win: 'winFlex', ai: { aggr: .8, air: .4, grab: .5, def: .3, rope: .4, taunt: .35, dirty: .5 }, voice: .7,
    lines: { intro: '씨름 한 판 할까, 히히!', win: '혹 떼러 왔다 혹 붙였지!', lose: '방망이… 부러졌다.' },
  },
  palcho: {
    name: '팔초', nick: '문어 박사', style: 'tech', look: LOOKS.palcho, stance: 'tech', color: '#b066d8',
    stats: { hp: 92, stun: 96, atk: .93, grp: 1.14, spd: 1.07, jump: 1.05, rec: 1.12, down: 1.08, fin: 1.1, weight: 78, lift: 1.3, kbr: .95 },
    chain: ['whipA', 'whipA', 'spinback'], run: 'slideKick', air: 'crossbody', dive: 'diveMoon', ground: 'elbowdrop',
    moves: { front: front('bellyToBelly', 'irishWhip', 'suplex', 'backbreaker', 'ddt'), rear: front('anchorHold', 'ringOut', 'german', 'atomic', 'bulldog'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'ink', taunt: 'tauntBow', win: 'win', ai: { aggr: .5, air: .45, grab: .75, def: .6, rope: .45, taunt: .2, dirty: .4 }, voice: 1.25,
    lines: { intro: '자네를 해부해 보지.', win: '논문감이군.', lose: '빨판이… 떨어졌…' },
  },
  baeksang: {
    name: '백상', nick: '상어 이빨', style: 'power', look: LOOKS.baeksang, stance: 'power', color: '#6f93bd',
    stats: { hp: 112, stun: 108, atk: 1.13, grp: 1.08, spd: 1.01, jump: .95, rec: 1, down: 1, fin: 1.05, weight: 116, lift: 1.9, kbr: 1.15 },
    chain: ['cross', 'elbow', 'headbutt'], run: 'lariat', air: 'crossbody', dive: 'diveSplash', ground: 'elbowdrop',
    moves: { front: front('powerbomb', 'irishWhip', 'backbreaker', 'gutBuster', 'ddt'), rear: front('german', 'ringOut', 'giantSwing', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'shark', taunt: 'taunt', win: 'winFlex', ai: { aggr: .9, air: .3, grab: .6, def: .35, rope: .35, taunt: .2, dirty: .35 }, voice: .68,
    lines: { intro: '넌 미끼다.', win: '한입 거리도 안 되는군.', lose: '그물에… 걸렸나.' },
  },
  bjorn: {
    name: '비에른', nick: '북해의 바위', style: 'heavy', look: LOOKS.bjorn, stance: 'power', color: '#c9a25a',
    stats: { hp: 126, stun: 116, atk: 1.12, grp: 1.12, spd: .88, jump: .84, rec: .95, down: .95, fin: 1, weight: 138, lift: 2.3, kbr: 1.35 },
    chain: ['chop', 'elbow', 'overhand'], run: 'bigboot', air: 'flyingElbow', dive: 'diveSplash', ground: 'elbowdrop',
    moves: { front: front('bodySlam', 'irishWhip', 'backbreaker', 'powerbomb', 'chokeslam'), rear: front('german', 'ringOut', 'giantSwing', 'atomic', 'backdropDriver'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'north', taunt: 'taunt', win: 'winFlex', ai: { aggr: .6, air: .1, grab: .8, def: .5, rope: .2, taunt: .15, dirty: .1 }, voice: .6,
    lines: { intro: '파도, 작다. 북해, 크다.', win: '좋은 싸움. 맥주 산다.', lose: '…발할라.' },
  },
  baekpa: {
    name: '백파', nick: '늙은 파도', style: 'tech', look: LOOKS.baekpa, stance: 'tech', color: '#e6e9f2',
    stats: { hp: 100, stun: 100, atk: 1.02, grp: 1.22, spd: .99, jump: .97, rec: 1.18, down: .98, fin: 1.1, weight: 96, lift: 1.8, kbr: 1.05 },
    chain: ['chop', 'chop', 'uppercut'], run: 'lariat', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'backbreaker', 'piledriver', 'ddt'), rear: front('german', 'ringOut', 'anchorHold', 'backdropDriver', 'bulldog'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'whitewave', taunt: 'tauntBow', win: 'win', ai: { aggr: .5, air: .2, grab: .85, def: .85, rope: .35, taunt: .1, dirty: .05 }, voice: .8,
    lines: { intro: '파도는 부서져도 다시 오는 법.', win: '아직 쓸 만하지?', lose: '허허, 좋은 파도였네.' },
  },
  gosu: {
    name: '고수', nick: '입담의 왕', style: 'air', look: LOOKS.gosu, stance: 'dance', color: '#ffd65a', rivalGym: 1,
    stats: { hp: 94, stun: 96, atk: 1.02, grp: 1, spd: 1.14, jump: 1.18, rec: 1.08, down: 1.05, fin: 1.15, weight: 80, lift: 1.2, kbr: .95 },
    chain: ['jab', 'spinback', 'spinkick'], run: 'flyKnee', air: 'axeKick', dive: 'diveKick', ground: 'elbowdrop',
    moves: { front: front('headDrop', 'irishWhip', 'bellyToBelly', 'suplex', 'ddt'), rear: front('bulldog', 'ringOut', 'german', 'atomic', 'backdropDriver'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'neonspin', taunt: 'tauntDance', win: 'win', ai: { aggr: .7, air: .7, grab: .45, def: .55, rope: .6, taunt: .6, dirty: .4 }, voice: 1.1,
    lines: { intro: '말로 이기고, 몸으로 또 이기지!', win: '박수는 좌석에서~', lose: '대본에 없던 건데?' },
  },
  ironma: {
    name: '철마', nick: '초록 갈기', style: 'power', look: LOOKS.ironma, stance: 'box', color: '#3fd46b', rivalGym: 1,
    stats: { hp: 114, stun: 112, atk: 1.12, grp: 1.1, spd: 1, jump: .96, rec: 1.02, down: 1.05, fin: 1.02, weight: 104, lift: 1.9, kbr: 1.15 },
    chain: ['elbow', 'knee', 'overhand'], run: 'shoulder', air: 'crossbody', dive: 'diveSplash', ground: 'stomp',
    moves: { front: front('powerbomb', 'irishWhip', 'backbreaker', 'airplane', 'piledriver'), rear: front('german', 'ringOut', 'giantSwing', 'atomic', 'backdropDriver'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'north', taunt: 'taunt', win: 'winFlex', ai: { aggr: .75, air: .2, grab: .75, def: .5, rope: .3, taunt: .2, dirty: .25 }, voice: 1,
    lines: { intro: '밟고 지나간다.', win: '길 비켜.', lose: '편자가 빠졌군.' },
  },
  // street punches from the docks: they show up in the lobby, not in the league
  galchi: {
    name: '갈치', nick: '부둣가 악동단 두목', style: 'brawl', look: LOOKS.galchi, stance: 'street', color: '#c9d4ff', thug: 1,
    stats: { hp: 90, stun: 94, atk: 1.02, grp: .98, spd: 1.03, jump: .96, rec: .98, down: 1, fin: 1, weight: 84, lift: 1.4, kbr: .98 },
    chain: ['jab', 'cross', 'hook'], run: 'shoulder', air: 'crossbody', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'suplex', 'ddt', 'gutBuster'), rear: front('german', 'ringOut', 'atomic', 'bulldog', 'backdropDriver'), catch: 'backBody', counter: 'hipToss' },
    finisher: 'club', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .8, air: .2, grab: .45, def: .3, rope: .2, taunt: .45, dirty: .9 }, voice: 1.05,
    lines: { intro: '이 동네는 우리 구역이야!', win: '지갑은 놓고 가라~', lose: '다, 다음엔 진짜 안 봐준다!' },
  },
  kkongchi: {
    name: '꽁치', nick: '부둣가 악동단 행동대장', style: 'power', look: LOOKS.kkongchi, stance: 'street', color: '#ff8a8a', thug: 1,
    stats: { hp: 104, stun: 100, atk: 1.04, grp: 1.02, spd: .92, jump: .88, rec: .95, down: .96, fin: .96, weight: 118, lift: 1.7, kbr: 1.12 },
    chain: ['palm', 'elbow', 'overhand'], run: 'shoulder', air: 'flyingElbow', dive: 'diveSplash', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'backbreaker', 'powerbomb', 'gutBuster'), rear: front('backdropDriver', 'ringOut', 'german', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'container', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .7, air: .1, grab: .6, def: .4, rope: .2, taunt: .4, dirty: .8 }, voice: .8,
    lines: { intro: '형님, 이놈이에요? …생각보다 크네.', win: '형님, 끝났습니다.', lose: '…형님, 저 먼저 쉬겠습니다.' },
  },
  brLeader: {
    name: '차무진', nick: 'BLACK ROPE 리더', style: 'all', look: LOOKS.brLeader, stance: 'box', color: '#b066d8', br: 'leader',
    stats: { hp: 108, stun: 104, atk: 1.08, grp: 1.08, spd: 1.04, jump: 1, rec: 1.04, down: 1.04, fin: 1.06, weight: 98, lift: 1.6, kbr: 1.06 },
    chain: ['jab', 'cross', 'hook'], run: 'lariat', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'bellyToBelly', 'powerbomb', 'ddt'), rear: front('german', 'ringOut', 'backdropDriver', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'knot', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .78, air: .3, grab: .62, def: .5, rope: .4, taunt: .45, dirty: .5 }, voice: 1,
    lines: { intro: '이 도시의 챔피언은 내가 된다.', win: '이게 BLACK ROPE다.', lose: '…다음엔 이 매듭, 못 풀 거다.' },
  },
  brPower: {
    name: '석강철', nick: 'BLACK ROPE의 벽', style: 'power', look: LOOKS.brPower, stance: 'power', color: '#c2333f', br: 'power',
    stats: { hp: 128, stun: 126, atk: 1.08, grp: 1.06, spd: .86, jump: .82, rec: .92, down: .95, fin: .95, weight: 132, lift: 2.1, kbr: 1.4 },
    chain: ['palm', 'elbow', 'overhand'], run: 'shoulder', air: 'flyingElbow', dive: 'diveSplash', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'backbreaker', 'powerbomb', 'chokeslam'), rear: front('backdropDriver', 'ringOut', 'giantSwing', 'atomic', 'german'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'quarry', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .58, air: .05, grab: .78, def: .62, rope: .15, taunt: .2, dirty: .35 }, voice: .7,
    lines: { intro: '…비켜.', win: '…버틸 줄 알았나.', lose: '…무너진 건 처음이다.' },
  },
  brSpeed: {
    name: '연하람', nick: 'BLACK ROPE의 제비', style: 'air', look: LOOKS.brSpeed, stance: 'air', color: '#d98cff', br: 'speed',
    stats: { hp: 90, stun: 92, atk: .98, grp: .94, spd: 1.2, jump: 1.28, rec: 1.1, down: 1.1, fin: 1.1, weight: 72, lift: 1, kbr: .85 },
    chain: ['lowkick', 'midkick', 'spinkick'], run: 'flyKnee', air: 'dropkick', dive: 'diveMoon', ground: 'stomp', topStand: 'topCrossbody',
    moves: { front: front('headDrop', 'irishWhip', 'suplex', 'bellyToBelly', 'ddt'), rear: front('bulldog', 'ringOut', 'backdropDriver', 'atomic', 'german'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'swallow', taunt: 'tauntDance', win: 'win', ai: { aggr: .7, air: .85, grab: .3, def: .45, rope: .75, taunt: .4, dirty: .4 }, voice: 1.35,
    lines: { intro: '따라올 수 있으면 따라와 봐!', win: '너무 느려~', lose: '…날개가 꺾였네.' },
  },
  brTech: {
    name: '도윤재', nick: 'BLACK ROPE의 바늘', style: 'tech', look: LOOKS.brTech, stance: 'tech', color: '#9be3ff', br: 'tech',
    stats: { hp: 100, stun: 102, atk: .98, grp: 1.2, spd: 1.04, jump: 1, rec: 1.18, down: 1.08, fin: 1.06, weight: 88, lift: 1.5, kbr: 1 },
    chain: ['jab', 'elbow', 'knee'], run: 'bigboot', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'bellyToBelly', 'backbreaker', 'ddt'), rear: front('german', 'ringOut', 'anchorHold', 'backdropDriver', 'atomic'), catch: 'spinebuster', counter: 'armDrag' },
    finisher: 'stitch', taunt: 'tauntBow', win: 'win', ai: { aggr: .55, air: .2, grab: .72, def: .78, rope: .3, taunt: .15, dirty: .25 }, voice: 1.1,
    lines: { intro: '기술은 거짓말을 안 하지.', win: '계산대로야.', lose: '…계산이 틀렸군. 다시 짠다.' },
  },
  brShow: {
    name: '나빛나', nick: 'BLACK ROPE의 조명', style: 'brawl', look: LOOKS.brShow, stance: 'street', color: '#ffd65a', br: 'show',
    stats: { hp: 98, stun: 98, atk: 1.02, grp: .98, spd: 1.06, jump: 1.06, rec: 1, down: 1, fin: 1.22, weight: 86, lift: 1.3, kbr: .95 },
    chain: ['jab', 'cross', 'uppercut'], run: 'lariat', air: 'flyingElbow', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'cornerSmash', 'slapFest', 'ddt'), rear: front('backdropDriver', 'ringOut', 'giantSwing', 'atomic', 'bulldog'), catch: 'backBody', counter: 'hipToss' },
    finisher: 'encore', taunt: 'tauntDance', win: 'win', ai: { aggr: .6, air: .4, grab: .45, def: .4, rope: .5, taunt: .92, dirty: .85 }, voice: 1.2,
    lines: { intro: '조명, 이쪽! 주인공 등장이다!', win: '박수! 더 크게!', lose: '…앙코르는 다음에.' },
  },
  // ---- 선항 레슬링: 선장 · 부선장 · 항해사 · 육대 갑판장 · 선원장 · 정식 선원 · 일반 선원 (and the one who was sent away)
  haemu: {
    name: '해무', nick: '해파리 · 갑판장', style: 'tech', look: LOOKS.haemu, stance: 'tech', color: '#c9b6ff', thug: 1, ow: 1, rank: '갑판장',
    stats: { hp: 108, stun: 104, atk: 1.04, grp: 1.04, spd: 1.06, jump: 1.1, rec: 1.06, down: 1.04, fin: 1.1, weight: 74, lift: 1.3, kbr: .9 },
    chain: ['palm', 'slap', 'backhand'], run: 'slideKick', air: 'dropkick', dive: 'diveMoon', ground: 'stomp',
    moves: { front: front('ddt', 'irishWhip', 'headDrop', 'armDrag', 'suplex'), rear: front('dragonSuplex', 'ringOut', 'bulldog', 'anchorHold', 'german'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'haemu', taunt: 'tauntBow', win: 'win', ai: { aggr: .6, air: .4, grab: .5, def: .5, rope: .4, taunt: .5, dirty: .5 }, voice: 1.15,
    lines: { intro: '갑판장 해무다. 이름 정도는 기억해 두라고.', win: '봤지? 이게 갑판장이다.', lose: '…안개가 걷혔군.' },
  },
  heungnin: {
    name: '흑린', nick: '곰치 · 갑판장', style: 'tech', look: LOOKS.heungnin, stance: 'street', color: '#c9c24a', thug: 1, ow: 1, rank: '갑판장',
    stats: { hp: 112, stun: 108, atk: 1.06, grp: 1.1, spd: 1.08, jump: 1, rec: 1.1, down: 1.06, fin: 1.08, weight: 80, lift: 1.4, kbr: .95 },
    chain: ['jab', 'claw', 'claw2'], run: 'slideKick', air: 'crossbody', dive: 'diveHead', ground: 'stomp',
    moves: { front: front('ddt', 'irishWhip', 'gutBuster', 'slapFest', 'headDrop'), rear: front('bulldog', 'ringOut', 'anchorHold', 'atomic', 'runningBulldog'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'heungnin', taunt: 'taunt', win: 'win', ai: { aggr: .7, air: .3, grab: .55, def: .45, rope: .35, taunt: .45, dirty: .85 }, voice: 1,
    lines: { intro: '규칙은 많을수록 재밌지. 깰 게 많거든.', win: '곰치는 굴에서 기다리는 법이야.', lose: '흐흐… 오늘은 굴이 좁았네.' },
  },
  jeokgap: {
    name: '적갑', nick: '왕게 · 갑판장', style: 'power', look: LOOKS.jeokgap, stance: 'power', color: '#c23a2e', thug: 1, ow: 1, rank: '갑판장',
    stats: { hp: 132, stun: 124, atk: 1.12, grp: 1.12, spd: .9, jump: .86, rec: 1, down: 1.04, fin: 1.04, weight: 130, lift: 2.2, kbr: 1.4 },
    chain: ['palm', 'overhand', 'headbutt'], run: 'shoulder', air: 'buttDrop', dive: 'diveQuake', ground: 'stomp',
    moves: { front: front('powerSlam', 'irishWhip', 'chokeslam', 'backbreaker', 'bellyToBelly'), rear: front('german', 'ringOut', 'backdropDriver', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'jeokgap', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .55, air: .05, grab: .7, def: .7, rope: .15, taunt: .1, dirty: .05 }, voice: .7,
    lines: { intro: '정식 경기다. 서로 정정당당하게.', win: '…좋은 경기였다.', lose: '졌다. 변명은 없다.' },
  },
  cheongchang: {
    name: '청창', nick: '돛새치 · 상급 갑판장', style: 'air', look: LOOKS.cheongchang, stance: 'air', color: '#7fc8ff', thug: 1, ow: 1, rank: '상급 갑판장', topStand: 'topCrossbody',
    stats: { hp: 120, stun: 116, atk: 1.12, grp: 1.08, spd: 1.2, jump: 1.2, rec: 1.14, down: 1.12, fin: 1.14, weight: 86, lift: 1.5, kbr: 1 },
    chain: ['jab', 'lowkick', 'spinkick'], run: 'flyKnee', air: 'dropkick', dive: 'diveMoon', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'headDrop', 'ddt', 'bellyToBelly'), rear: front('dragonSuplex', 'ringOut', 'german', 'runningBulldog', 'bulldog'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'sail', taunt: 'tauntBow', win: 'win', ai: { aggr: .75, air: .8, grab: .35, def: .55, rope: .7, taunt: .2, dirty: .2 }, voice: 1.05,
    lines: { intro: '드디어 진짜 상대로군. 처음부터 전력이다.', win: '빨랐지? 다음엔 따라와 봐.', lose: '…좋아. 이런 상대를 기다렸다.' },
  },
  whiteivory: {
    name: '쇄파', nick: '백상아리 · 제6갑판장', style: 'power', look: LOOKS.whiteivory, stance: 'street', color: '#e6e9f2', thug: 1, ow: 1, rank: '제6갑판장',
    stats: { hp: 126, stun: 120, atk: 1.16, grp: 1.14, spd: 1.08, jump: 1.04, rec: 1.1, down: 1.1, fin: 1.1, weight: 98, lift: 1.8, kbr: 1.15 },
    chain: ['hook', 'elbow', 'headbutt'], run: 'bigboot', air: 'dropkick', dive: 'diveHead', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'bellyToBelly', 'f5', 'ddt'), rear: front('dragonSuplex', 'ringOut', 'german', 'backdropDriver', 'runningBulldog'), catch: 'spinebuster', counter: 'armDrag' },
    finisher: 'ivory', taunt: 'taunt', win: 'winFlex', ai: { aggr: .82, air: .3, grab: .6, def: .5, rope: .4, taunt: .25, dirty: .45 }, voice: 1,
    lines: { intro: '제6갑판장 쇄파. 그 자리의 옛 주인 이름은 꺼내지 마라.', win: '비교할 사람은 이제 없다.', lose: '…이걸로 끝이 아니다.' },
  },
  heugik: {
    name: '흑익', nick: '대왕쥐가오리 · 최강 갑판장', style: 'power', look: LOOKS.heugik, stance: 'power', color: '#e8ecf4', thug: 1, ow: 1, rank: '최강 갑판장',
    stats: { hp: 140, stun: 132, atk: 1.16, grp: 1.18, spd: .98, jump: 1, rec: 1.1, down: 1.1, fin: 1.1, weight: 128, lift: 2.2, kbr: 1.4 },
    chain: ['palm', 'elbow', 'overhand'], run: 'lariat', air: 'flyingElbow', dive: 'diveSplash', ground: 'elbowdrop',
    moves: { front: front('powerbomb', 'irishWhip', 'airplane', 'chokeslam', 'powerSlam'), rear: front('backdropDriver', 'ringOut', 'german', 'dragonSuplex', 'atomic'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'manta', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .65, air: .25, grab: .65, def: .65, rope: .3, taunt: .15, dirty: .15 }, voice: .6,
    lines: { intro: '…역조의 자리를 넘본 자는 많았지. 너는 어떨까.', win: '날개를 접을 때가 아니야.', lose: '그 녀석이었다면… 웃었겠군.' },
  },
  baegan: {
    name: '백안', nick: '범고래 · 제1항해사', style: 'tech', look: LOOKS.baegan, stance: 'tech', color: '#f4f6fa', thug: 1, ow: 1, rank: '제1항해사',
    stats: { hp: 146, stun: 138, atk: 1.2, grp: 1.22, spd: 1.04, jump: 1, rec: 1.14, down: 1.14, fin: 1.12, weight: 118, lift: 2.3, kbr: 1.4 },
    chain: ['jab', 'cross', 'uppercut'], run: 'bigboot', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'powerbomb', 'piledriver', 'bellyToBelly'), rear: front('german', 'ringOut', 'dragonSuplex', 'backdropDriver', 'anchorHold'), catch: 'spinebuster', counter: 'armDrag' },
    finisher: 'orca', taunt: 'tauntBow', win: 'win', ai: { aggr: .6, air: .2, grab: .7, def: .75, rope: .3, taunt: .1, dirty: .05, runRead: .35 }, voice: .75,
    lines: { intro: '제1항해사 백안. 질서대로, 1대1로 끝낸다.', win: '서열은 이렇게 정해진다.', lose: '…인정하지. 너는 위로 올라갈 자격이 있다.' },
  },
  mukhae: {
    name: '묵해', nick: '대왕오징어 · 제2항해사', style: 'tech', look: LOOKS.mukhae, stance: 'dance', color: '#ff4a5a', thug: 1, ow: 1, rank: '제2항해사',
    stats: { hp: 156, stun: 148, atk: 1.24, grp: 1.3, spd: 1.08, jump: 1.04, rec: 1.18, down: 1.16, fin: 1.2, weight: 104, lift: 2.1, kbr: 1.3 },   // 2026-11-30: stronger than 백안 below him (was hp 140, atk 1.16, grp 1.24)
    chain: ['slap', 'backhand', 'spinback'], run: 'slideKick', air: 'crossbody', dive: 'diveMoon', ground: 'elbowdrop',
    moves: { front: front('giantSwing', 'irishWhip', 'headDrop', 'ddt', 'slapFest'), rear: front('anchorHold', 'ringOut', 'dragonSuplex', 'atomic', 'bulldog'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'kraken', taunt: 'tauntDance', win: 'win', ai: { aggr: .7, air: .45, grab: .66, def: .68, rope: .5, taunt: .3, dirty: .4, runRead: .5 }, voice: .9,
    lines: { intro: '이기기만 하는 경기는 지루하지. 오늘은 재밌게 해 줄까?', win: '박수는 나중에. 막은 아직 안 내렸어.', lose: '하하… 이거야. 이런 경기를 기다렸어.' },
  },
  simyeon: {
    name: '심연', nick: '향유고래 · 부선장', style: 'heavy', look: LOOKS.simyeon, stance: 'heavy', color: '#9aa3b2', thug: 1, ow: 1, rank: '부선장',
    stats: { hp: 160, stun: 150, atk: 1.24, grp: 1.24, spd: .92, jump: .86, rec: 1.06, down: 1.14, fin: 1.1, weight: 170, lift: 2.6, kbr: 1.65 },
    chain: ['sumoPush', 'palm', 'headbutt'], run: 'bodyBlock', air: 'buttDrop', dive: 'diveQuake', ground: 'elbowdrop',
    moves: { front: front('piledriver', 'irishWhip', 'powerbomb', 'chokeslam', 'powerSlam'), rear: front('backdropDriver', 'ringOut', 'german', 'atomic', 'anchorHold'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'abyss', taunt: 'tauntCall', win: 'winFlex', brace: 1, ai: { aggr: .55, air: .05, grab: .7, def: .8, rope: .1, taunt: .04, dirty: .1, runRead: .6, calm: 1 }, voice: .5,   // 2026-12-06: taunt .1; brace, runRead, calm new (a faster, keener but not a wilder 심연: more aggression only left him open in the cage)
    lines: { intro: '선장님의 배는 내가 지킨다. 그게 내가 고른 길이다.', win: '깊은 곳은 조용하지.', lose: '…선장님. 이 녀석은 진짜입니다.' },
  },
  godong: {
    name: '고동', nick: '흰긴수염고래 · 선장', style: 'power', look: LOOKS.godong, stance: 'power', color: '#9fd6ff', thug: 1, ow: 1, rank: '선장',
    stats: { hp: 175, stun: 165, atk: 1.28, grp: 1.3, spd: .96, jump: .9, rec: 1.12, down: 1.2, fin: 1.15, weight: 175, lift: 2.8, kbr: 1.8 },
    chain: ['palm', 'overhand', 'uppercut'], chainStunK: .75, run: 'lariat', air: 'flyingElbow', dive: 'diveQuake', ground: 'elbowdrop',   // chainStunK: his J strikes take 25% less of the stun gauge (2026-12-06)
    moves: { front: front('chokeslam', 'irishWhip', 'powerSlam', 'powerbomb', 'airplane'), rear: front('backdropDriver', 'ringOut', 'giantSwing', 'atomic', 'german'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'godong', taunt: 'tauntCall', win: 'win', brace: 1, ai: { aggr: .6, air: .05, grab: .75, def: .7, rope: .1, taunt: .2, dirty: .1, runRead: .25, runCounter: .35, chainCounter: 0 }, voice: .45,   // 2026-12-06: he blocks the J strikes and does not counter them; reads a running J far less (was .65)
    lines: { intro: '처음부터 정의도 악도 없다. 승리가 정할 뿐이다.', win: '패배함으로써 악이, 승리함으로써 정의가 발현되는 법이지.', lose: '…좋은 파도였다.' },
  },
  owchief: {
    name: '선원장', nick: '선항 레슬링 선원장', style: 'power', look: LOOKS.owchief, stance: 'power', color: '#9aa3b2', thug: 1, ow: 1, rank: '선원장',
    stats: { hp: 118, stun: 114, atk: 1.08, grp: 1.08, spd: .94, jump: .9, rec: 1, down: 1.04, fin: 1, weight: 124, lift: 2.1, kbr: 1.3 },
    chain: ['palm', 'overhand', 'headbutt'], run: 'shoulder', air: 'buttDrop', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('powerSlam', 'irishWhip', 'bodySlam', 'powerbomb', 'backbreaker'), rear: front('backdropDriver', 'ringOut', 'german', 'atomic', 'bulldog'), catch: 'spinebuster', counter: 'hipToss' },
    finisher: 'quarry', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .7, air: .1, grab: .65, def: .55, rope: .15, taunt: .2, dirty: .3 }, voice: .7,
    lines: { intro: '선원들은 내 밑에서 배운다. 너도 한 수 배워 가라.', win: '갑판 청소나 하고 와라.', lose: '…갑판장님들께 맡겨야겠군.' },
  },
  owmate: {
    name: '선항 정식 선원', nick: '선항 레슬링 정식 선원', style: 'brawl', look: LOOKS.owmate, stance: 'street', color: '#9bc3e3', thug: 1, ow: 1, rank: '정식 선원',
    stats: { hp: 96, stun: 98, atk: 1, grp: 1, spd: 1, jump: .96, rec: 1, down: 1, fin: .95, weight: 96, lift: 1.5, kbr: 1 },
    chain: ['jab', 'cross', 'uppercut'], run: 'lariat', air: 'flyingElbow', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'suplex', 'powerSlam', 'gutBuster'), rear: front('german', 'ringOut', 'atomic', 'bulldog', 'backdropDriver'), catch: 'backBody', counter: 'hipToss' },
    finisher: 'club', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .8, air: .2, grab: .5, def: .4, rope: .25, taunt: .3, dirty: .6 }, voice: .85,
    lines: { intro: '정식 선원이다. 갑판원이랑은 다르다고.', win: '선항의 이름으로!', lose: '…보고하러 가야겠군.' },
  },
  owsailor: {
    name: '선항 선원', nick: '선항 레슬링 일반 선원', style: 'brawl', look: LOOKS.owsailor, stance: 'street', color: '#9bc3e3', thug: 1, ow: 1, rank: '일반 선원',
    stats: { hp: 86, stun: 90, atk: .97, grp: .95, spd: 1, jump: .96, rec: .96, down: .96, fin: .9, weight: 92, lift: 1.4, kbr: .98 },
    chain: ['jab', 'cross', 'hook'], run: 'lariat', air: 'flyingElbow', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('bodySlam', 'irishWhip', 'suplex', 'ddt', 'gutBuster'), rear: front('german', 'ringOut', 'atomic', 'bulldog', 'backdropDriver'), catch: 'backBody', counter: 'hipToss' },
    finisher: 'club', taunt: 'tauntCall', win: 'winFlex', ai: { aggr: .8, air: .2, grab: .45, def: .3, rope: .2, taunt: .4, dirty: .8 }, voice: .9,
    lines: { intro: '선장님 명령이다!', win: '항구 하나 접수!', lose: '으, 물러나라!' },
  },
  yeokjo: {
    name: '역조', nick: '혹등고래 · 전 제6갑판장', style: 'all', look: LOOKS.yeokjo, stance: 'tech', color: '#e9ecf2', thug: 1, ow: 1, rank: '전 제6갑판장',
    stats: { hp: 138, stun: 132, atk: 1.16, grp: 1.2, spd: 1.04, jump: 1, rec: 1.18, down: 1.16, fin: 1.16, weight: 112, lift: 2.1, kbr: 1.3 },
    chain: ['jab', 'elbow', 'knee'], run: 'lariat', air: 'dropkick', dive: 'diveElbow', ground: 'stomp',
    moves: { front: front('suplex', 'irishWhip', 'powerbomb', 'ddt', 'bellyToBelly'), rear: front('german', 'ringOut', 'backdropDriver', 'dragonSuplex', 'atomic'), catch: 'spinebuster', counter: 'armDrag' },
    finisher: 'blackwave', taunt: 'tauntBow', win: 'win', ai: { aggr: .6, air: .3, grab: .65, def: .7, rope: .35, taunt: .15, dirty: .05 }, voice: .8,
    lines: { intro: '파도는 거슬러도 된다.', win: '…거스른 쪽이 이길 때도 있지.', lose: '그래. 그게 네 파도다.' },
  },
  myeolchi: {
    name: '멸치', nick: '부둣가 악동단 막내', style: 'air', look: LOOKS.myeolchi, stance: 'air', color: '#9be36b', thug: 1, topStand: 'topCrossbody',
    stats: { hp: 76, stun: 84, atk: .9, grp: .9, spd: 1.14, jump: 1.16, rec: 1.02, down: 1.05, fin: 1.05, weight: 62, lift: 1.1, kbr: .9 },
    chain: ['jab', 'jab', 'spinkick'], run: 'flyKnee', air: 'dropkick', dive: 'diveKick', ground: 'stomp',
    moves: { front: front('armDrag', 'irishWhip', 'suplex', 'ddt', 'headDrop'), rear: front('bulldog', 'ringOut', 'german', 'atomic', 'backdropDriver'), catch: 'backBody', counter: 'armDrag' },
    finisher: 'neonspin', taunt: 'tauntDance', win: 'win', ai: { aggr: .65, air: .6, grab: .3, def: .5, rope: .5, taunt: .6, dirty: .7 }, voice: 1.4,
    lines: { intro: '형님 말이 맞아요! 아마도요!', win: '헤헤, 이겼다! …진짜로?', lose: '형님~ 저 먼저 갑니다~' },
  },
};
for (const id in CHARACTERS) CHARACTERS[id].id = id;
export const ROSTER_IDS = Object.keys(CHARACTERS).filter(i => i !== 'rookie' && !CHARACTERS[i].dummy);
export const STAT_INFO = [
  ['hp', '최대 체력'], ['stun', '최대 기절 저항'], ['atk', '기본 공격력'], ['grp', '스킬 공격력'], ['spd', '이동 속도'], ['jump', '점프력'], ['rec', '테크닉'], ['down', '맷집'], ['fin', '피니셔 충전'], ['weight', '체중'],
];
export function statBar(c, key) { // 0..1 for UI bars
  const s = c.stats;
  switch (key) {
    case 'hp': return (s.hp - 60) / 90;
    case 'stun': return (s.stun - 60) / 80;
    case 'weight': return (s.weight - 50) / 120;
    default: return (s[key] - .6) / .75;
  }
}
