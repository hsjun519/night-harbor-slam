// Real online 1:1 over the internet (needs it; not part of npm test): two separate headless Chrome browsers on this PC,
// the real PeerJS server or the real public MQTT relay. The lobby is played by keyboard (room code typed key by key),
// then both games run on their own 60 Hz loops with a seeded random player on each side; the two screens' states at
// every 60th frame must be the same. node build.mjs first.
// Run: node tests/online-real.mjs [direct|relay] [seconds of fight]
import { launch, serve } from './cdp.mjs';
const MODE = process.argv[2] === 'relay' ? 'relay' : 'direct', FIGHT = +(process.argv[3] || 20);
const fails = [], check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails.push(what); console.log('FAIL', what, extra); } };
const { s, port } = await serve();
const A = await launch({ w: 1280, h: 720, gpu: false }), B = await launch({ w: 1280, h: 720, gpu: false });
const VK = { Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40 };
const ev = (p, c) => p.eval(`(()=>{${c}})()`);
const step = (p, n = 1) => ev(p, `__NHS.step(${n},1/60); return 1`);
const key = (p, code, type) => p.send('Input.dispatchKeyEvent', { type, code, key: VK[code] ? code : code.startsWith('Digit') ? code.slice(5) : code.slice(3).toLowerCase(), windowsVirtualKeyCode: VK[code] || (code.startsWith('Key') ? code.charCodeAt(3) : code.charCodeAt(5)) });
async function tap(p, code) { await key(p, code, 'keyDown'); await step(p, 2); await key(p, code, 'keyUp'); await step(p, 2); }
const st = p => ev(p, `const sc = __NHS.game.scene, n = sc && (sc.net || (sc.online && sc.online.net)); return JSON.stringify({ scene: sc && sc.constructor.name, state: sc && sc.state, msg: sc && sc.msg, code: sc && sc.code, net: n && n.status, via: n && n.via, frame: sc && sc.lock && sc.lock.frame, desync: !!(sc && sc.lock && sc.lock.desync) })`).then(JSON.parse);
const pause = ms => new Promise(r => setTimeout(r, ms));
async function run(ms, until) { const end = Date.now() + ms; while (Date.now() < end) { await step(A, 2); await step(B, 2); await pause(30); const a = await st(A), b = await st(B); if (until(a, b)) return [a, b]; } return [await st(A), await st(B)]; }
try {
  for (const p of [A, B]) {
    await p.goto(`http://127.0.0.1:${port}/index.html`, 800);
    await ev(p, `localStorage.clear(); return 1`);
    await p.goto(`http://127.0.0.1:${port}/index.html`, 800);
    await step(p, 10);
    if (MODE === 'relay') await ev(p, `localStorage.setItem('nhsNet', 'relay'); return 1`);   // as if the direct link never opened
    await ev(p, `__NHS.game.playOnline(); return 1`);
    await step(p, 30);
  }
  await tap(A, 'Enter'); for (let i = 0; i < 3; i++) await tap(A, 'ArrowDown'); await tap(A, 'Enter');   // 방 만들기 -> 방 만들기
  let [a] = await run(20000, a => a.net === 'waiting' || a.state === 'error');
  check(a.net === 'waiting' && a.code.length === 5, `the host opens room ${a.code}`, JSON.stringify(a));
  await tap(B, 'ArrowDown'); await tap(B, 'Enter');
  for (const ch of a.code) await tap(B, /\d/.test(ch) ? 'Digit' + ch : 'Key' + ch);
  const typed = (await st(B)).code;
  check(typed === a.code, `the guest types the code key by key (${typed})`);
  await tap(B, 'Enter');
  const t0 = Date.now();
  let [, b] = await run(40000, (a, b) => b.state === 'guestPick' || b.state === 'error');
  check(b.state === 'guestPick' && b.via === (MODE === 'relay' ? 'relay' : 'p2p'), `the guest gets in by the ${MODE} route in ${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(b));
  await run(1500, () => false);
  await tap(B, 'ArrowDown'); await tap(B, 'Enter');   // 준비 완료
  [a, b] = await run(10000, (a, b) => a.scene === 'MatchScene' && b.scene === 'MatchScene');
  check(a.scene === 'MatchScene' && b.scene === 'MatchScene', 'the match starts on both screens');
  for (const [p, seed] of [[A, 11], [B, 29]]) await ev(p, `
    const g = __NHS.game, sc = g.scene, inp = g.input; let s = ${seed}; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    inp.fillIntent = I => { const m = sc.m, me = m.fighters[sc.online.localIdx], o = m.fighters[1 - sc.online.localIdx]; I.mx = r() < .7 ? Math.sign(o.x - me.x) : [-1, 0, 1][(r() * 3) | 0]; I.up = r() < .03; I.down = r() < .05; I.downEdge = r() < .03; I.jump = r() < .02; I.atk = r() < .12; I.grab = r() < .06; I.dodge = r() < .03; I.fin = r() < .02; I.slot = null; I.use = false; };
    window.__tr = {}; const L = sc.lock, sum = L.sum;
    L.sum = function (m) { if (this.frame % 60 === 0) window.__tr[this.frame] = m.fighters.map(f => f.st + ':' + f.x.toFixed(2) + ':' + f.y.toFixed(2) + ':' + f.hp.toFixed(2)).join('|') + '|' + m.phase; return sum.call(this, m); };
    g.render = () => {};   // two software-drawn screens on one PC would hold both games far under 60 frames a second
    __NHS.auto(); return 1`);
  await pause(FIGHT * 1000);
  const x = await st(A), y = await st(B);
  const ta = await ev(A, `return JSON.stringify(window.__tr)`).then(JSON.parse), tb = await ev(B, `return JSON.stringify(window.__tr)`).then(JSON.parse);
  let n = 0, bad = 0, first = '';
  for (const f in ta) if (tb[f] != null) { n++; if (ta[f] !== tb[f]) { bad++; first = first || `${f}: ${ta[f]} vs ${tb[f]}`; } }
  const info = p => ev(p, `const sc = __NHS.game.scene; return JSON.stringify({ delay: sc.lock.delay, resends: sc.lock.resends, ping: sc.online.net.ping })`).then(JSON.parse);
  const ia = await info(A), ib = await info(B), fps = Math.min(x.frame, y.frame) / FIGHT;
  check(n >= FIGHT / 2 && bad === 0 && !x.desync && !y.desync, `${n} checkpoints over ${FIGHT} s are the same on both screens`, first);
  check(fps > (MODE === 'relay' ? 40 : 55), `the match runs at ${fps.toFixed(0)} frames a second (delay ${ia.delay} frames, ping ${ia.ping}/${ib.ping} ms, resends ${ia.resends + ib.resends})`);
} catch (e) { check(false, 'run', e.message); }
for (const [n, p] of [['A', A], ['B', B]]) { const bad = p.logs.filter(l => /EXC/.test(l)); if (bad.length) console.log(n, bad.slice(-5).join('\n')); }
await A.close(); await B.close(); s.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
