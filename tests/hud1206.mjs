// 2026-12-06: words on screen never on one another. HUD banners stack (a new one under the ones still up, or above them
// if there is no room down to the finisher card's strip, or the ones in its way fade now), the real banners of a match
// pushed in random bursts. Run: node tests/hud1206.mjs
import { HUD, bannerBox } from '../src/render/HUD.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
// the banners MatchScene pushes (text, y, scale, sub, band, life), as they are written there
const KINDS = [
  ['고동 — 불굴 각성!', 96, 2, '남은 1분 30초 · 에너지 10으로 땅을 내려쳐 불기둥을 일으킨다', 0, 2.6],
  ['강한 기절!', 100, 2, null, 0, 1.6], ['핀폴!', 120, 3, null, 0, 1.4], ['카운트 2!', 100, 2, null, 0, 1.0],
  ['파도가 거세진다', 96, 2, '남은 1분', 0, 2.2], ['역전!', 110, 3, '2 : 1', 0, 1.8], ['콤보 마스터!', 100, 2, null, 0, 1.2],
  ['낙하 3 : 2', 90, 3, '고동이 앞선다', 1, 2.0], ['링 아웃 카운트', 104, 2, null, 0, 1.3], ['반격!', 92, 3, null, 0, .9],
];
const OVER = (A, C) => A[0] < C[1] && C[0] < A[1];
let bad = [], outside = [], frames = 0, pushes = 0;
for (let run = 0; run < 400; run++) {
  const hud = new HUD({ label: a => a }); let next = rnd() * .5;
  for (let t = 0; t < 8; t += 1 / 60) {
    if (t >= next) {
      const n = 1 + (rnd() < .3 ? 1 + Math.floor(rnd() * 3) : 0);   // now and then two to four on the same frame
      for (let i = 0; i < n; i++) {
        const K = KINDS[Math.floor(rnd() * KINDS.length)];
        hud.push(K[0], { y: K[1], scale: K[2], sub: K[3] || undefined, band: !!K[4], life: K[5] }); pushes++;
        const b = hud.banners[hud.banners.length - 1], B0 = bannerBox(b);
        if (b.y !== K[1] && (B0[0] < 54 || B0[1] > 240)) outside.push(`${K[0]} at ${b.y}`);
      }
      next = t + .15 + rnd() * 1.2;
    }
    hud.update(1 / 60, { fighters: [], phase: 'fight', rules: {} }); frames++;
    const up = hud.banners.filter(x => x.t < x.life * .97);   // drawn at more than a sixth of full
    for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) if (OVER(bannerBox(up[i]), bannerBox(up[j]))) bad.push(`${run} ${t.toFixed(2)} ${up[i].text}@${up[i].y} × ${up[j].text}@${up[j].y}`);
  }
}
check(!bad.length, `${pushes} banners pushed in random bursts over ${frames} frames: none on another while up`, bad.slice(0, 5).join(' | '));
check(!outside.length, 'a moved one stays between the player panels (y 54) and the finisher card (y 240)', outside.slice(0, 5).join(' | '));
{ // 불굴's awakening while a fall's banner is up: under it, both whole
  const hud = new HUD({ label: a => a });
  hud.push('핀폴!', { y: 120, scale: 3, life: 1.4 }); hud.update(.2, { fighters: [], phase: 'fight', rules: {} });
  hud.push('고동 — 불굴 각성!', { y: 96, scale: 2, sub: '남은 1분 30초', life: 2.6 });
  const [a, b] = hud.banners, A = bannerBox(a), C = bannerBox(b);
  check(!OVER(A, C) && b.y !== 96 && C[1] <= 240, `the fall's banner at ${A[0]}–${A[1]}, 불굴's moved to ${C[0]}–${C[1]}`);
}
{ // no room either way: the ones in its way go at once instead of being covered
  const hud = new HUD({ label: a => a });
  for (const y of [60, 100, 140, 180]) hud.push('가득 ' + y, { y, scale: 3, sub: '아래 줄', life: 3 });
  const before = hud.banners.filter(b => b.t < b.life * .97).map(b => bannerBox(b).join('–'));
  hud.push('새 소식', { y: 120, scale: 3, sub: '아래 줄', life: 2 });
  const L = hud.banners.filter(b => b.t < b.life * .97), nb = L[L.length - 1];
  check(nb.text === '새 소식' && nb.y === 120 && L.every(b => L.every(c => c === b || !OVER(bannerBox(b), bannerBox(c)))), `up at ${before.join(', ')}: the new one where asked, those in its way gone (left: ${L.map(b => bannerBox(b).join('–')).join(', ')})`);
}
{ // under the lines under the clock: an iron man's score and time left go down to y 70, a tag partner's panel on the right to 84
  const iron = { fighters: [], phase: 'fight', rules: {}, special: { iron: 1 } };
  const hud = new HUD({ label: a => a }); hud.update(1 / 60, iron);
  for (const y of [100, 140, 180]) hud.push('가득 ' + y, { y, scale: 3, sub: '아래 줄', life: 3 });
  hud.push('위로', { y: 120, scale: 2, life: 2 });
  check(hud.banners.every(b => bannerBox(b)[0] >= 74 || b.t >= b.life * .8), 'an iron man: a banner moved up stays under the time left (y 70)', hud.banners.map(b => b.y).join());
  check(hud.toastY >= 75, `and the toasts start under it (y ${hud.toastY})`);
  const tag = new HUD({ label: a => a }); tag.update(1 / 60, { fighters: [{ team: 1, partner: {}, hp: 1, maxHp: 1 }], phase: 'fight', rules: {} });
  check(tag.toastY >= 88, `a tag match: under the partner's panel on the right (y ${tag.toastY})`);
  const plain = new HUD({ label: a => a }); plain.update(1 / 60, { fighters: [], phase: 'fight', rules: {} });
  check(plain.toastY === 66, 'a plain match: where they always were');
}
{ // the entrance titles (y 70 + 34 i) and the score line keep their own places: nothing moves them
  const hud = new HUD({ label: a => a });
  ['바다의 왕', '흰긴수염고래', '선장 고동'].forEach((tx, i) => hud.push(tx, { y: 70 + i * 34, scale: i === 2 ? 3 : 2, life: 2 }));
  check(hud.banners.map(b => b.y).join() === '70,104,138', 'the entrance titles stay where they are written', hud.banners.map(b => b.y).join());
}

{ // the scenes that push these load (a stray comment once cut the end off a handler line: the build does not parse)
  let err = '';
  for (const f of ['../src/scenes/MatchScene.js', '../src/render/SpecialRenderer.js', '../src/render/Fx.js']) try { await import(f); } catch (e) { err += f + ': ' + e.message + ' '; }
  check(!err, 'MatchScene, SpecialRenderer and Fx parse and load', err);
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
