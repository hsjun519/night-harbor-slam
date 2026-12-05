// Start with node build.mjs. The fixtures place fighters, then CDP sends real game keys.
import assert from 'node:assert/strict';
import { launch, serve } from './cdp.mjs';

const { s, port } = await serve();
let browser;
try {
  browser = await launch({ w: 1280, h: 720 });
  await browser.goto(`http://127.0.0.1:${port}/index.html`, 500);
  const ev = script => browser.eval(`(()=>{${script}})()`);
  const step = n => ev(`__NHS.step(${n}, 1/60); return 1`);
  const fixture = async (script, mode = 'single') => {
    await ev(`
      const g = __NHS.game, {MatchScene} = __m['scenes/MatchScene.js'];
      g.go(() => new MatchScene(g, {mode: '${mode}', arena: 'hall', seed: 12, skipIntro: true,
        entrants: [{char: 'haneul', ctrl: 'human'}, {char: 'dohyun', ctrl: 'dummy'}]}), {fade: 0});
      __NHS.step(30, 1/60);
      const m = g.scene.m, [h, v] = m.fighters, ar = m.arena;
      h.x = ar.mid - 25; v.x = h.x + 32; h.face = 1; v.face = -1; v.ai.behavior = 'idle';
      window.qa = {m, h, v, ar};
      ${script}
      return 1;
    `);
  };
  const inspect = script => ev(`const {m, h, v, ar} = qa; return (${script});`);
  const until = async (predicate, limit = 330) => {
    for (let frames = 0; frames <= limit; frames += 2) {
      if (await inspect(predicate)) return frames;
      await step(2);
    }
    assert.fail(`timed out waiting for ${predicate}`);
  };
  const key = (code, type) => browser.send('Input.dispatchKeyEvent', {
    type, code, key: code === 'Space' ? ' ' : code.slice(3).toLowerCase(), windowsVirtualKeyCode: code === 'Space' ? 32 : code.charCodeAt(3),
  });
  const tap = async code => { await key(code, 'keyDown'); await step(2); await key(code, 'keyUp'); };

  const size = await ev('return [innerWidth, innerHeight]');
  assert.deepEqual(size, [1280, 720]);
  await fixture("m.anim.update(1/60); m.combo.run(v, h, {id: 'backStretch'}, 'backbreaker');");
  await until('h.link?.rev.open');
  await tap('KeyL');
  await until('h.link?.a === h && h.link.counter');
  await browser.shot('dec05_01_follow_reversal');
  console.log('ok   L reverses a follow-up in the ring');

  await fixture("m.finisher.connect(v, h, v.finisher, true);");
  await until('h.link?.rev.open');
  await tap('KeyL');
  await until("h.link?.kind === 'hold' && h.link.phase === 'hold'");
  await browser.shot('dec05_02_finisher_counter_hold');
  await tap('KeyK');
  await until("h.link?.kind === 'move' && h.link.a === h");
  console.log('ok   L reverses a finisher and K uses a move from the resulting hold');

  await fixture(`
    h.x = ar.ropeL + 24; h.climbDir = -1; h.set('PERCH', {force: true}); h.fsm.t = .2;
    v.x = h.x + 150; v.gettingUp = {wait: 0, dur: .2, prot: 2, clip: 'getupSup'};
    v.set('GET_UP', {force: true}); qa.hp = v.hp;
    m.on('hit', e => { if (e.a === h && e.d.dive) qa.hitProtected = v.inv > 0 || v.st === 'GET_UP'; });
  `);
  await step(10);
  await tap('KeyJ');
  await until('v.hp < qa.hp && qa.hitProtected');
  await browser.shot('dec05_03_dive_through_immunity');
  console.log('ok   J from the corner damages the opponent during get-up immunity');

  for (const [dist, face, side] of [[70, 1, 'out'], [230, 1, 'in'], [70, -1, 'in']]) {
    await fixture(`h.x = ar.ropeR - ${dist}; h.face = ${face}; v.x = h.x + h.face * 24; v.face = -h.face;
      m.grapple.beginHold(h, v, 'front');`, 'rumble');
    await until("h.link?.phase === 'hold'");
    const direction = face === 1 ? 'KeyD' : 'KeyA';
    await key(direction, 'keyDown'); await tap('KeyK'); await key(direction, 'keyUp');
    await until("h.link?.move?.id === 'ringOut'");
    await step(92);
    assert.equal(await inspect('v.side'), side, `throw from ${dist}, facing ${face}`);
    await browser.shot(`dec05_04_throw_${dist}_${face}`);
  }
  console.log('ok   directional K throws inside, outside and away from the rope as expected');

  await fixture('h.x = ar.ropeR + 12; h.fin = 40; m.toHang(h); m.on("hangEnergy", () => qa.paid = m.time);', 'rumble');
  await tap('Space');
  assert.equal(await inspect('h.fin'), 0);
  await browser.shot('dec05_05_rope_energy');
  await until("h.side === 'in' && h.st === 'IDLE'");
  assert(Math.abs(await inspect('m.time - qa.paid') - 1) < .06);
  console.log('ok   Space spends 40 and completes rope recovery in one second');

  await fixture('h.x = ar.ropeR + 12; m.toHang(h); qa.started = m.time;', 'rumble');
  await key('KeyW', 'keyDown'); await step(60); await key('KeyW', 'keyUp');
  assert.equal(await inspect('h.ropeRecovery.progress'), 0);
  await browser.shot('dec05_06_rope_mash');
  const letter = { atk: 'KeyJ', grab: 'KeyK', dodge: 'KeyL' };
  for (let i = 0; i < 15 && await inspect('h.ropeRecovery.progress < 12'); i++) {
    const next = await inspect('h.ropeRecovery.key');
    await tap(letter[next]); await step(4);
  }
  await until("h.side === 'in' && h.st === 'IDLE'");
  assert(await inspect('m.time - qa.started') >= 3);
  console.log('ok   the displayed J/K/L presses complete rope recovery after the three-second minimum');
} finally {
  if (browser) await browser.close();
  s.close();
}
