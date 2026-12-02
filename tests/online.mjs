// Online without a network: two matches joined by an in-memory link with random delays must stay identical frame for
// frame, for every match type the lobby offers; lost or early messages and an earlier match's leftovers must not stop or
// split a match; the relay route (MQTT over WebSocket, against an in-memory broker) must connect a host and a guest and
// carry a match. Run: node tests/online.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { Lockstep, pack, unpack } from '../src/net/Lockstep.js';
import { onlineConfig, netDelay, NET_TYPES } from '../src/scenes/OnlineScene.js';
import { Net, NET_WAIT } from '../src/net/Net.js';
import { BROKERS, MQTT, MqttReader, readPublish } from '../src/net/Relay.js';
import { RNG } from '../src/core/util.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };

// two ends of a fake link: messages arrive after 0-6 frames, in order, as JSON copies. `drop` loses that many 'in'
// messages at the start; like Net, inputs and checksums are also kept in `recent` for a lockstep made later.
class FakeNet {
  constructor(rng, drop = 0) { this.handlers = {}; this.other = null; this.q = []; this.rng = rng; this.now = 0; this.connected = true; this.recent = []; this.drop = drop; this.sent = 0; }
  on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
  send(o) { if (o.t === 'in' && this.drop > 0) { this.drop--; return; } this.sent++; const at = Math.max(this.other.lastAt || 0, this.now + this.rng.int(0, 6)); this.other.lastAt = at; this.other.q.push({ at, d: JSON.parse(JSON.stringify(o)) }); }
  tick(now) { this.now = now; while (this.q.length && this.q[0].at <= now) { const { d } = this.q.shift(); if (d.t === 'in' || d.t === 'sum' || d.t === 'need') { this.recent.push(d); if (this.recent.length > 240) this.recent.shift(); } for (const fn of this.handlers.data || []) fn(d); } }
  pingNow() {}
}
check(unpack(pack({ mx: -1, up: true, down: false, downEdge: true, jump: false, atk: true, grab: false, dodge: true, fin: true, use: true, slot: 'r' }), {}).mx === -1, 'inputs pack into one number and back');
{ const I = unpack(pack({ mx: 1, atk: true, use: true, slot: 'fk' }), {}); check(I.mx === 1 && I.atk && I.use && I.slot === 'fk' && !I.grab, 'the store key and the K slots survive the trip'); }

const play = (rng, m, me) => { const I = { mx: 0, up: false, down: false, downEdge: false, jump: false, atk: false, grab: false, dodge: false, fin: false }, f = m.fighters[me], o = m.fighters[1 - me]; I.mx = rng.chance(.7) ? Math.sign(o.x - f.x) : rng.pick([-1, 0, 1]); if (rng.chance(.12)) I.atk = true; if (rng.chance(.06)) I.grab = true; if (rng.chance(.03)) I.dodge = true; if (rng.chance(.02)) I.jump = true; if (rng.chance(.02)) I.fin = true; if (rng.chance(.05)) I.down = true; if (rng.chance(.03)) I.downEdge = true; if (rng.chance(.05)) I.up = true; return I; };
const snap = m => m.fighters.map(f => `${f.st}:${f.x.toFixed(3)}:${f.y.toFixed(3)}:${f.hp.toFixed(3)}:${f.stun.toFixed(3)}`).join('|') + `|${m.phase}|${m.result ? m.result.how : ''}`;

// o.drop: 'in' messages the host's side loses at the start; o.late: ticks before the guest's lockstep exists; o.batch:
// frames per input message, as on the relay
function duel(type, frames, seed, o = {}) {
  const a = new FakeNet(new RNG(seed + 1), o.drop || 0), b = new FakeNet(new RNG(seed + 2));
  a.other = b; b.other = a;
  const start = { seed: 1000 + seed, type, arena: (NET_TYPES.find(t => t.id === type).cfg.arena) || 'hall', chars: ['taesan', 'haneul'], delay: o.delay || 4 };
  const cA = onlineConfig(start, 0, a), cB = onlineConfig(start, 1, b);
  const mA = new MatchManager(cA), mB = new MatchManager(cB);
  const LA = new Lockstep(a, 0, cA.online.delay, cA.online.id, { batch: o.batch });
  let LB = o.late ? null : new Lockstep(b, 1, cB.online.delay, cB.online.id, { batch: o.batch });
  const ra = new RNG(seed + 7), rb = new RNG(seed + 9), traceA = new Map(), traceB = new Map();
  let stalls = 0;
  for (let t = 0; t < frames * 4 && (LA.frame < frames || !LB || LB.frame < frames); t++) {
    a.tick(t); b.tick(t);
    if (!LB && t >= o.late) LB = new Lockstep(b, 1, cB.online.delay, cB.online.id, { batch: o.batch });
    for (const [L, m, rng, tr, me] of [[LA, mA, ra, traceA, 0], [LB, mB, rb, traceB, 1]]) {
      if (!L || L.frame >= frames) continue;
      L.input(play(rng, m, me));
      L.push();
      if (!L.ready()) { stalls++; L.flush(true); L.need(1 / 60); continue; }
      L.apply(m.fighters); m.update(1 / 60); L.sum(m);
      L.flush();
      if (L.frame % 30 === 0) tr.set(L.frame, snap(m));
    }
  }
  let same = true, first = null;
  for (const [f, s] of traceA) if (traceB.has(f) && traceB.get(f) !== s) { same = false; first = first || `${f}: ${s} vs ${traceB.get(f)}`; }
  return { same, first, frames: Math.min(LA.frame, LB ? LB.frame : 0), stalls, desync: LA.desync || (LB && LB.desync), resends: LA.resends + (LB ? LB.resends : 0), end: mA.phase === 'end' ? mA.result.how : mA.phase, hp: mA.fighters.map(f => Math.round(f.hp)).join('/') };
}
for (const T of NET_TYPES) {
  const r = duel(T.id, 2400, 3 + T.id.length);
  check(r.same && !r.desync && r.frames >= 2400, `${T.name}: both screens stay identical for 40 s of play (${r.end}, stalls ${r.stalls}, hp ${r.hp})`, JSON.stringify(r));
}

// ---- the start of a match
{
  const s = { seed: 77, type: 'single', arena: 'hall', chars: ['taesan', 'haneul'] };
  const fast = { ping: 30, pingHi: 34 }, slow = { ping: 70, pingHi: 70 };
  check(netDelay(fast) !== netDelay(slow), `two pings on two screens would give two delays (${netDelay(fast)} and ${netDelay(slow)} frames): the old cause of a match frozen at the start`);
  const d = netDelay(fast), cH = onlineConfig(Object.assign({ delay: d }, s), 0, fast), cG = onlineConfig(Object.assign({ delay: d }, s), 1, slow);
  check(cH.online.delay === cG.online.delay && cH.online.id === cG.online.id, `the host's delay goes with the start, so both screens use ${d} frames whatever each one measured`);
  check(netDelay({ ping: 20 }) === 3 && netDelay({ ping: 100 }) === 5 && netDelay({ via: 'relay', ping: 450 }) >= 16 && netDelay({ via: 'relay' }) >= 8, `delay: 3 frames at 20 ms, 5 at 100 ms, ${netDelay({ via: 'relay', ping: 450 })} through the relay at 450 ms`);
}
{
  const r = duel('single', 900, 41, { drop: 6 });
  check(r.same && !r.desync && r.frames >= 900 && r.resends > 0, `the host's first six input messages are lost: the guest asks again and the match goes on, identical (resends ${r.resends}, stalls ${r.stalls})`, JSON.stringify(r));
}
{
  const r = duel('single', 900, 43, { late: 9 });
  check(r.same && !r.desync && r.frames >= 900, `the guest's lockstep is set up nine frames after the host's inputs start coming: it reads them and nothing is lost (stalls ${r.stalls})`, JSON.stringify(r));
}
{
  const r = duel('pin', 900, 47, { delay: 14, batch: 3 });
  check(r.same && !r.desync && r.frames >= 900, `the relay's way: a 14-frame delay and inputs sent three frames at a time play identically, never stuck (stalls ${r.stalls})`, JSON.stringify(r));
  const r2 = duel('single', 900, 53, { delay: 12, batch: 3, drop: 4 });
  check(r2.same && !r2.desync && r2.frames >= 900 && r2.resends > 0, `the same with the first messages lost: asked again and identical (resends ${r2.resends})`, JSON.stringify(r2));
}
{
  // a rematch: the guest's last inputs and checksum of match 1 arrive after match 2 has begun
  const a = new FakeNet(new RNG(5)), b = new FakeNet(new RNG(6)); a.other = b; b.other = a;
  const L2 = new Lockstep(b, 1, 4, 222);
  a.send({ t: 'in', m: 111, f: 6, b: [5, 5, 5] }); a.send({ t: 'sum', m: 111, f: 120, s: 1 });
  for (let t = 0; t < 10; t++) b.tick(t);
  check(!L2.theirs.has(6) && L2.sums.size === 0, 'a message from the match before never counts in the next one (no early frame, no false checksum)');
}

// ---- the relay: MQTT packets
{
  const R = new MqttReader(), big = 'x'.repeat(20000), p = MQTT.publish('nhs-slam/v5/ABCDE/h/hello', JSON.stringify({ t: 'in', s: big }));
  const got = [...R.feed(p.subarray(0, 3)), ...R.feed(p.subarray(3, 17000)), ...R.feed(p.subarray(17000))];
  const m = got.length === 1 && readPublish(got[0]);
  check(m && m.topic === 'nhs-slam/v5/ABCDE/h/hello' && JSON.parse(m.text).s.length === 20000, 'a 20 KB message cut in three pieces comes out whole');
  const two = R.feed(new Uint8Array([...MQTT.ping(), ...MQTT.publish('a/b', '{"t":1}')]).map((x, i, A) => A[i]));
  check(two.length === 2 && two[0].type === 12 && readPublish(two[1]).text === '{"t":1}', 'two packets in one message are read as two');
}

// ---- the relay: a host and a guest through an in-memory broker (the first broker is down, two others are up)
const dec = new TextDecoder();
const FAKE = new Map();   // url -> broker
const topicMatch = (f, t) => (f.endsWith('/#') ? t === f.slice(0, -2) || t.startsWith(f.slice(0, -1)) : f === t);
class FakeWS {
  constructor(url) {
    this.url = url; this.readyState = 0; this.subs = []; this.reader = new MqttReader();
    setTimeout(() => { const B = FAKE.get(url); if (!B) { this.readyState = 3; if (this.onerror) this.onerror({}); return; } this.B = B; B.clients.add(this); this.readyState = 1; if (this.onopen) this.onopen(); }, 2);
  }
  send(bytes) {
    for (const p of this.reader.feed(new Uint8Array(bytes))) {
      if (p.type === 1) this.deliver(Uint8Array.of(0x20, 2, 0, 0));
      else if (p.type === 8) { const tl = (p.body[2] << 8) | p.body[3]; this.subs.push(dec.decode(p.body.subarray(4, 4 + tl))); this.deliver(Uint8Array.of(0x90, 3, p.body[0], p.body[1], 0)); }
      else if (p.type === 3) { const { topic, text } = readPublish(p); this.B.count++; for (const c of this.B.clients) if (c.subs.some(f => topicMatch(f, topic))) c.deliver(MQTT.publish(topic, text)); }
      else if (p.type === 14) this.close();
    }
  }
  deliver(u8) { setTimeout(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) }); }, this.B.lag); }
  close() { if (this.readyState === 3) return; this.readyState = 3; if (this.B) this.B.clients.delete(this); if (this.onclose) this.onclose({}); }
}
globalThis.WebSocket = FakeWS;
BROKERS.push('wss://broker.test/third');
FAKE.set(BROKERS[1], { clients: new Set(), lag: 3, count: 0 }); FAKE.set(BROKERS[2], { clients: new Set(), lag: 5, count: 0 });
Object.assign(NET_WAIT, { relay: 1500, noRoom: 800, silent: 4000 });
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await wait(5); } return fn(); };
{
  const H = new Net(), G = new Net(), got = [];
  H.host('ABCDE');
  check(await until(() => H.status === 'waiting', 500), 'the host opens a room on the relay (one broker down, the others up)', H.status);
  G.on('data', d => got.push(d));
  G.join('ABCDE');
  check(G.stage === 'relay', 'with no direct route the guest goes to the relay at once');
  const ok = await until(() => H.connected && G.connected, 1500);
  check(ok && H.via === 'relay' && G.via === 'relay' && H.conn.broker.url === G.conn.broker.url, `host and guest meet on the same broker (${G.conn && G.conn.broker.url})`, `${H.status}/${G.status}`);
  check(H.brokers.length === 1 && G.brokers.length === 1, 'the brokers they do not use are closed');
  H.send({ t: 'room', v: 5, type: 'single' });
  check(await until(() => got.some(d => d.t === 'room'), 500), "the host's room message reaches the guest");
  // a short match through the relay
  const s = { seed: 31337, type: 'single', arena: 'hall', chars: ['taesan', 'haneul'], delay: 12 };
  const cH = onlineConfig(s, 0, H), cG = onlineConfig(s, 1, G), mH = new MatchManager(cH), mG = new MatchManager(cG);
  const LH = new Lockstep(H, 0, cH.online.delay, cH.online.id, { batch: 3 }), LG = new Lockstep(G, 1, cG.online.delay, cG.online.id, { batch: 3 });
  const rh = new RNG(1), rg = new RNG(2), trH = new Map(), trG = new Map(), end = Date.now() + 8000;
  while ((LH.frame < 300 || LG.frame < 300) && Date.now() < end) {
    for (const [L, m, rng, tr, me] of [[LH, mH, rh, trH, 0], [LG, mG, rg, trG, 1]]) {
      if (L.frame >= 300) continue;
      L.input(play(rng, m, me)); L.push();
      const ran = L.ready();
      if (ran) { L.apply(m.fighters); m.update(1 / 60); L.sum(m); if (L.frame % 30 === 0) tr.set(L.frame, snap(m)); } else L.need(1 / 60);
      L.flush(!ran);
    }
    await wait(1);
  }
  let same = LH.frame >= 300 && LG.frame >= 300;
  for (const [f, x] of trH) if (trG.get(f) !== x) same = false;
  check(same && !LH.desync && !LG.desync, `a match through the relay stays identical (${LH.frame}/${LG.frame} frames)`);
  // the guest leaves with a bye; with no word at all the host would give up after the silent time
  const gotH = []; H.on('data', d => gotH.push(d));
  G.send({ t: 'bye' });
  check(await until(() => gotH.some(d => d.t === 'bye'), 500), "the guest's bye reaches the host");
  G.close();
  let closed = false; H.on('close', () => { closed = true; });
  check(await until(() => closed, NET_WAIT.silent + 4500), 'a guest gone without a word counts as gone after the silent time');
  H.close();
}
{
  const G = new Net(); let err = '';
  G.on('error', e => { err = e; });
  G.join('ZZZZZ');
  await until(() => !!err, NET_WAIT.relay + 1000);
  check(G.status === 'error' && /연결하지 못했다|그런 방이 없다/.test(err), `a code with no room: the guest is told so (${err.split(String.fromCharCode(10))[0]})`);
  G.close();
}
{
  FAKE.clear();
  const H = new Net(); let err = '';
  H.on('error', e => { err = e; });
  H.host('QQQQQ');
  await until(() => !!err, 1000);
  check(H.status === 'error' && /연결 서버에 닿지 않는다/.test(err), 'no broker and no direct route: the host is told the servers cannot be reached');
  H.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
