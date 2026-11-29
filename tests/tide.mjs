// 대양의 가호 and 역류: 선항 레슬링's wrestlers take less of every blow; 역조's REVERSE TIDE rides a reversal when the
// energy is there, strips the blessing for a while and drains the stun gauge (less on the captain and his vice
// captain); without it a reversal is just a reversal. 역조 teaches it as his fifth lesson. Run: node tests/tide.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { BEGGAR, nextLesson, beggarState } from '../src/world/beggar.js';
import { Career } from '../src/world/CareerManager.js';
import { Save } from '../src/core/SaveManager.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const mk = (foe, tide) => { const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 3, skipIntro: true, entrants: [Object.assign({ char: 'rookie', ctrl: 'human' }, tide ? { reverseTide: true } : {}), { char: foe, ctrl: 'dummy' }] }); for (let i = 0; i < 10; i++) m.update(1 / 60); return m; };
{
  const m = mk('haemu'), h = m.fighters[0], v = m.fighters[1], t = mk('taesan').fighters[1];
  const hp0 = v.hp, st0 = v.stun; m.combat.damage(v, 10, 10, h); const took = hp0 - v.hp, stunTook = st0 - v.stun;
  check(Math.abs(took - 10 * B.oceanHp) < .01 && Math.abs(stunTook - 10 * B.oceanStun) < .01, `대양의 가호: 선항 takes ${took.toFixed(1)} of 10 (stun ${stunTook.toFixed(1)})`);
  const hp1 = t.hp; t.match.combat.damage(t, 10, 10, t.match.fighters[0]); check(hp1 - t.hp === 10, 'anybody else takes it all');
  v.oceanOff = 3; const hp2 = v.hp; m.combat.damage(v, 10, 10, h); check(hp2 - v.hp === 10, 'with the blessing stripped, 선항 takes it all too');
}
// a reversal: the defender (the player) turns the attacker's move around
function reversal(foe, tide, fin = 100) {
  const m = mk(foe, tide), h = m.fighters[0], v = m.fighters[1], ev = {};
  for (const k of ['reversal', 'reverseTide']) m.on(k, e => (ev[k] = e));
  v.x = h.x + 24; v.face = -1; h.face = 1; h.fin = fin;
  m.wrestle.begin(v, h, ['suplex'], {});
  const L = v.link || h.link; if (!L) return { ev, h, v, ok: false };
  m.wrestle.reverse(L);
  return { ev, h, v, ok: true };
}
{
  const r = reversal('haemu', true), A = r.v;
  check(r.ok && r.ev.reversal && r.ev.reverseTide && r.ev.reverseTide.ocean, '역류 rides the reversal');
  check(A.oceanOff > 0 && Math.abs(A.oceanOff - B.tideOff) < .01 && r.h.fin <= 100 - B.tideCost + 25, `it strips the blessing for ${B.tideOff} s and costs ${B.tideCost} energy`);
  check(A.stun < A.maxStun * (1 - B.tideStun) + 1, 'and drains the stun gauge');
  const g = reversal('godong', true).v;
  check(Math.abs(g.oceanOff - B.tideOffBoss) < .01 && g.stun > g.maxStun * (1 - B.tideStun) - 1, '고동 shrugs it off sooner');
  const n = reversal('haemu', false); check(n.ev.reversal && !n.ev.reverseTide && !(n.v.oceanOff > 0), 'without 역류 a reversal is just a reversal');
  const e = reversal('haemu', true, 10); check(e.ev.reversal && !e.ev.reverseTide, 'not without the energy');
}
{
  for (const k of ['save2', 'save2.chk']) Save.del(k);
  const c = Career.create(2, { name: '파도', style: 'all', look: { build: 'athletic', skin: 'tan', head: { face: 'square', hair: 'side', hairCol: '#222' }, top: { kind: 'none' }, bottom: { kind: 'tights', c1: '#157f8c' }, boots: { c1: '#222' } } }), d = c.d, Bg = beggarState(d);
  Bg.lessons = 3; check(nextLesson(d).fin === 'blackwave', '역조\'s fourth lesson is still his finisher');
  Bg.lessons = 4; check(nextLesson(d).tide === 1 && BEGGAR.lessons.length === 5, 'the fifth is 역류');
  d.flags.reverseTide = 1; check(c.entrant('human').reverseTide === true, 'and the player walks into matches with it');
}
// what 역조 teaches bites through 대양의 가호: 스몰 패키지 and 혹등고래 낙하 on 선항 레슬링 (B.tideMoves), and his name once known
{
  const { yeokjoKnown } = await import('../src/world/ocean.js');
  const hit = (foe, moveId) => {
    const m = mk(foe), h = m.fighters[0], v = m.fighters[1]; let bite = 0; m.on('tideBite', () => bite++);
    for (let i = 0; i < 20; i++) m.update(1 / 60);
    v.x = h.x + 30; h.face = 1; v.face = -1; v.set('IDLE', { force: true }); h.stats.crit = 0;
    const hp0 = v.hp; m.wrestle.start(h, v, moveId, { noReverse: true, noCrit: true });
    for (let i = 0; i < 260 && h.link; i++) m.update(1 / 60);
    return { took: hp0 - v.hp, bite };
  };
  for (const id of ['smallPackage', 'fBlackwave']) {
    const sea = hit('haemu', id), land = hit('taesan', id);
    check(sea.bite === 1 && land.bite === 0 && sea.took > land.took * 1.25, `${id} on 선항: ${sea.took.toFixed(1)} vs ${land.took.toFixed(1)} on anybody else, through the blessing`, JSON.stringify({ sea, land }));
  }
  const plain = hit('haemu', 'bodySlam'); check(plain.bite === 0, 'other moves still meet 대양의 가호');
  check(!yeokjoKnown({ ow: { state: 'FIRST_RETREAT' } }) && yeokjoKnown({ ow: { state: 'FIRST_RETREAT', past: 9 } }) && yeokjoKnown({ ow: { state: 'PORT_RECONSTRUCTION' } }), '골목 영감 is called 역조 once his past is told, or after the sinking');
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
