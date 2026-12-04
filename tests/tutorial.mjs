// The basics in seven chapters (2026-12-04): every step starts from the middle of the ring, and the new steps can be
// done with plain inputs: the dropkick, the dropkick off the ropes, the running J, a pin that is kicked out, a pin to
// three on a worn foe, the count outside up to five and back; the old ones still work (the hold, mashing out of one,
// out of the ring and back). Run: node tests/tutorial.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { Tutorial, TUTORIAL, CHAPTERS } from '../src/scenes/Tutorial.js';
import { BALANCE as B } from '../src/data/balance.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const KEYS = ['up', 'down', 'downEdge', 'jump', 'atk', 'grab', 'dodge', 'fin'];
function at(goal) {
  const m = new MatchManager({ mode: 'practice', arena: 'gym', seed: 3, skipIntro: true, tutorial: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'dohyun', ctrl: 'dummy' }], practice: { infinite: true } });
  const scene = { m, game: { audio: { sfx() {} }, input: { label: k => k } }, tutorialDone() { scene.over = true; } };
  const T = new Tutorial(scene), i = TUTORIAL.findIndex(s => s.goal === goal);
  if (i < 0) throw new Error('no step ' + goal);
  for (let k = 0; k < 20; k++) m.update(1 / 60);
  T.begin(i);
  const h = m.fighters[0], v = m.fighters[1];
  // press: { key: true } for one frame; hold: keys held; mx
  const step = (n = 1, o = {}) => { for (let k = 0; k < n; k++) { const I = h.intent; I.mx = o.mx || 0; for (const key of KEYS) I[key] = !!(o.hold && o.hold.includes(key)) || (k === 0 && !!(o.press && o.press.includes(key))); m.update(1 / 60); T.update(1 / 60); } };
  return { m, T, h, v, step, i, scene, done: () => T.i > i || T.doneT > 0 };
}
// grab the foe in front: knock them dizzy, walk in, K
function grabFoe(S) {
  const { m, h, v, step } = S;
  h.x = 400; v.x = 428; h.face = 1; v.face = -1; m.combat.stagger(v, 3, h); step(2);
  step(1, { press: ['grab'] }); step(14);
  return h.link && h.link.kind === 'hold';
}
// ---- the chapters
{
  check(CHAPTERS.length === 7, 'seven chapters', CHAPTERS.join(','));
  const chs = TUTORIAL.map(s => s.ch);
  check(chs.every((c, k) => Number.isInteger(c) && (k === 0 || c >= chs[k - 1])), 'every step has its chapter, in order', chs.join(''));
  check(CHAPTERS.every((_, c) => chs.includes(c)), 'no empty chapter');
  const gone = ['기술 뒤 연계 1번', '잡고 Space로 에너지 기술', '돌진 중 I로 돌진 기술'];
  check(!TUTORIAL.some(s => gone.includes(s.goal)), 'follow-ups, the energy move and the I move left for the career (관장 tells them there)');
  check(TUTORIAL.some(s => s.ch === 1) && TUTORIAL.some(s => /3카운트/.test(s.goal)) && TUTORIAL.some(s => /카운트 5/.test(s.goal)), 'new: air attacks, the pin to three, the count outside');
}
// ---- every step starts from the middle: 도현 thrown out over the ropes, pinned or held - the next step puts both back
{
  const S = at('J 3연타 맞히기'), { m, T, h, v } = S, ar = m.arena;
  v.side = 'out'; v.x = ar.ropeR + ar.apron + 60; v.y = ar.floorY; v.set('DOWN', { force: true });
  h.x = ar.ropeL + 10;
  T.begin(S.i + 1);
  check(v.side === 'in' && h.side === 'in' && Math.abs(v.x - ar.mid) < 120 && Math.abs(h.x - ar.mid) < 120 && v.st === 'IDLE' && h.x < v.x && h.face === 1 && v.face === -1,
    'the next step starts both in the middle, on their feet, facing', JSON.stringify({ h: [h.side, Math.round(h.x - ar.mid), h.st], v: [v.side, Math.round(v.x - ar.mid), v.st] }));
  const S2 = at('쓰러뜨리고 K로 잡기');
  const held = grabFoe(S2);
  for (let k = 0; k < 120 && !S2.done(); k++) S2.step(1);
  S2.step(90);   // on to the moves step: kept as it is (still holding)
  check(held && S2.T.step.goal === '레슬링 기술 2번' && !!S2.h.link, 'the moves step keeps the hold the grab step made', JSON.stringify({ held, goal: S2.T.step && S2.T.step.goal, link: !!S2.h.link }));
  const S3 = at('좌우로 움직이기');
  S3.T.skipChapter();
  check(S3.T.step.ch === 1 && S3.T.step.goal === TUTORIAL.find(s => s.ch === 1).goal, 'skip the chapter: the first step of the next one', S3.T.step.goal);
}
// ---- 2 공중 공격
{
  let ok = false, tried = 0;
  for (let delay = 6; delay <= 26 && !ok; delay += 4) {
    const S = at('점프 J로 드롭킥 맞히기'); tried++;
    S.step(1, { press: ['jump', 'up'], mx: 1 }); S.step(delay, { mx: 1 }); S.step(1, { press: ['atk'], mx: 1 });
    for (let k = 0; k < 90 && !S.done(); k++) S.step(1);
    ok = S.done();
  }
  check(ok, 'jump, J: the dropkick lands on 도현', 'tries ' + tried);
}
{
  let ok = false, why = '';
  for (let delay = 2; delay <= 22 && !ok; delay += 4) {
    const S = at('로프 반동 뒤 점프 J 맞히기'), { m, h, v, step } = S, ar = m.arena;
    h.x = ar.ropeL + 70; v.x = ar.ropeL + 260; h.face = -1;
    let roped = false; m.on('rope', e => { if (e.f === h) roped = true; });
    step(3, { mx: -1 }); step(3); step(1, { mx: -1 });   // double tap: the dash
    for (let k = 0; k < 120 && !roped; k++) step(1, { mx: -1 });
    step(1, { press: ['jump', 'up'], mx: 1 }); step(delay, { mx: 1 }); step(1, { press: ['atk'], mx: 1 });
    for (let k = 0; k < 90 && !S.done(); k++) step(1);
    ok = S.done(); why = JSON.stringify({ roped, jb: h.jumpBoost, i: S.T.i, n: S.T.n });
  }
  check(ok, 'dash into the ropes, jump right off them, J: the rebound dropkick', why);
  // a plain jump J does not count here
  const S = at('로프 반동 뒤 점프 J 맞히기');
  S.step(1, { press: ['jump', 'up'], mx: 1 }); S.step(14, { mx: 1 }); S.step(1, { press: ['atk'], mx: 1 });
  let hit = false; S.m.on('hit', e => { if (e.a === S.h) hit = true; });
  for (let k = 0; k < 90; k++) S.step(1);
  check(!S.done(), 'a plain jump J does not clear the rebound step', JSON.stringify({ hit }));
}
{
  const S = at('달리며 J 맞히기'), { m, h, v, step } = S;
  h.x = v.x - 260;
  step(3, { mx: 1 }); step(3); step(1, { mx: 1 });
  for (let k = 0; k < 120 && v.x - h.x > 95; k++) step(1, { mx: 1 });
  step(1, { press: ['atk'], mx: 1 });
  for (let k = 0; k < 90 && !S.done(); k++) step(1);
  check(S.done(), 'running, J: the running attack', JSON.stringify({ i: S.T.i, gap: Math.round(v.x - h.x) }));
}
// ---- 4 잡기와 기술 (kept)
{
  const S = at('백브레이커 뒤 K로 조르기 걸기');
  const held = grabFoe(S);
  S.step(1, { press: ['grab'] });   // K: the backbreaker lent for this step
  let started = null; S.m.on('moveStart', e => { if (e.a === S.h) started = e.mv.id; });
  for (let k = 0; k < 220 && !S.done(); k++) S.step(1, { press: k % 8 === 0 ? ['grab'] : [] });
  check(held && S.done() && started === 'backStretch', 'hold step: backbreaker, then K puts on the back stretch', JSON.stringify({ held, started, i: S.T.i }));
  const lent = S.h.moves.front.n;
  for (let k = 0; k < 120; k++) S.step(1);
  check(lent === 'backbreaker' && S.h.moves.front.n !== 'backbreaker', 'the backbreaker goes back after its step', S.h.moves.front.n);
}
{
  const S = at('연타로 조르기 풀기');
  let holds = 0; S.m.on('moveStart', e => { if (e.a === S.v && e.mv.sub) holds++; });
  for (let k = 0; k < 600 && !S.done(); k++) S.step(1, { press: k % 3 === 0 ? ['atk'] : [] });   // J only now
  check(holds >= 1 && S.done(), 'escape step: 도현 puts a hold on, mashing breaks it', JSON.stringify({ holds, i: S.T.i, n: S.T.n }));
}
// ---- 5 링 활용 / 6 이기는 법: out over the ropes and back
function outAndBack(S, wait = 60) {
  const { m, h } = S, ar = m.arena;
  h.x = ar.ropeR - 60; h.face = 1; S.step(5);
  for (let k = 0; k < 90 && ar.ropeR - h.x > 22; k++) S.step(1, { mx: 1 });   // walk up to the ropes (held long, it turns into a run off them)
  for (let k = 0; k < 90 && h.side === 'in'; k++) S.step(1, { hold: ['down'], mx: 1 });   // S held, toward the ropes
  const out = h.side === 'out';
  for (let k = 0; k < wait; k++) S.step(1);
  // walk to the apron and W
  for (let k = 0; k < 120 && Math.abs(h.x - (ar.ropeR + ar.apron)) > 30; k++) S.step(1, { mx: h.x > ar.ropeR + ar.apron ? -1 : 1 });
  for (let k = 0; k < 120 && !S.done(); k++) S.step(1, { press: k % 10 === 0 ? ['jump', 'up'] : [] });
  return out;
}
{
  const S = at('링 밖으로 나갔다가 다시 들어오기');
  let counts = 0; S.m.on('count', e => { if (e.out) counts++; });
  const out = outAndBack(S);
  check(out && S.done() && counts === 0, 'ring step: S + toward the ropes goes out, W by the apron comes back (no count yet)', JSON.stringify({ out, side: S.h.side, st: S.h.st, i: S.T.i, n: S.T.n, counts }));
}
{
  const S = at('핀폴 걸기 (빠져나가는 걸 보자)'), { m, h, v, step } = S;
  const down = v.st === 'DOWN';
  for (let k = 0; k < 90; k++) step(1);
  const stays = v.st === 'DOWN';
  h.x = v.x - 40; h.face = 1; step(2);
  step(1, { press: ['downEdge'], hold: ['down'] });
  const pinned = !!m.pin;
  let kicked = 0; m.on('kickout', () => kicked++);
  for (let k = 0; k < 240 && !S.done(); k++) step(1);
  check(down && stays && pinned && kicked === 1 && S.done() && m.phase !== 'end', 'pin step: 도현 lies there, S pins him, he kicks out at one', JSON.stringify({ down, stays, pinned, kicked, phase: m.phase, i: S.T.i }));
}
{
  const S = at('체력을 깎은 상대에게 3카운트'), { m, h, v, step } = S;
  const low = v.hp <= v.maxHp * .21;
  for (let k = 0; k < 60; k++) step(1);
  h.x = v.x - 40; h.face = 1; step(2);
  step(1, { press: ['downEdge'], hold: ['down'] });
  let top = 0; m.on('count', e => { if (e.pin) top = Math.max(top, e.n); });
  for (let k = 0; k < 360 && !S.done(); k++) step(1);
  check(low && top === 3 && S.done() && m.phase !== 'end', 'the three on a worn foe: heard, and the practice goes on', JSON.stringify({ low, hp: Math.round(v.hp), top, phase: m.phase, i: S.T.i }));
  for (let k = 0; k < 120; k++) step(1);
  check(!S.scene.over && m.phase !== 'end' && !m.pin, 'after the three: no result screen, the pin let go');
}
{
  const S = at('링 밖 카운트 5까지 버티고 돌아오기'), { m, h } = S;
  let top = 0; m.on('count', e => { if (e.out && e.f === h) top = Math.max(top, e.n); });
  const out = outAndBack(S, 400);   // out there long enough for five
  check(out && top >= 5 && top < 10 && S.done() && m.phase !== 'end', 'count step: out, the count reaches five, back in', JSON.stringify({ out, top, side: h.side, i: S.T.i, n: S.T.n, phase: m.phase }));
  // the count is only for that step: the next one has none
  S.step(120);
  check(!m.tutCount, 'the count is switched off again after the step');
}
{
  const S = at('링 밖 카운트 5까지 버티고 돌아오기'), { m, h } = S, ar = m.arena;
  h.x = ar.ropeR - 60; h.face = 1; S.step(5);
  for (let k = 0; k < 90 && ar.ropeR - h.x > 22; k++) S.step(1, { mx: 1 });
  for (let k = 0; k < 90 && h.side === 'in'; k++) S.step(1, { hold: ['down'], mx: 1 });
  for (let k = 0; k < 60 * 16; k++) S.step(1);   // sixteen seconds outside: never counted out here
  check(h.side === 'out' && m.phase !== 'end' && h.outCount < B.countMax, 'staying out: no count out in the basics', JSON.stringify({ oc: h.outCount, phase: m.phase }));
}
// ---- 7 피니셔: the graduation goes to the result
{
  const S = at('피니셔 쓰기'), { T } = S;
  T.skip();
  for (let k = 0; k < 60 * 4; k++) S.step(1);
  check(S.scene.over && /관장|찾아가/.test(T.text), 'after the last step: passed, and 관장 says he will come with the rest', T.text);
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
