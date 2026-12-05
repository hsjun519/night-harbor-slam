// Online 1:1 link, by a five-character room code. Two routes:
//  - direct: WebRTC with PeerJS (MIT, inlined by the build as window.Peer). The PeerJS cloud server only introduces the
//    two browsers; the match data goes straight between them. The host's peer id is PREFIX + code.
//  - relay (net/Relay.js): a public MQTT broker carries the messages. The host listens there from the moment the room
//    opens; a guest turns to it when the direct link has not opened in P2P_WAIT, or fails. Some routers and phone
//    networks never let a direct link through, and PeerJS's TURN relay is gone, so without this they never get in.
// The guest picks the route that opens first and says `hi` on it; the host takes the route the `hi` came by. So both
// always use the same one. `via` is 'p2p' or 'relay', `stage` tells the lobby what the guest is trying.
import { BROKERS, TOPIC, Broker, RelayLink, clientId } from './Relay.js';

const PREFIX = 'nhs-slam-v1-', ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const NET_V = 9;   // 6: the I key in the input bits (2026-12-03); 7: the two-phase stun rule, 반동 작살 and the situational openers (2026-12-04); 8: 상황 기술 energy (로프에 걸기 15, 역습 커터 25, 반동 작살 30); 9: reversals in follow-ups, dives through get-up immunity, 들어 던지기 and the top-rope recovery (2026-12-05, Codex)
export const PAGES_URL = 'hsjun519.github.io/night-harbor-slam';
export const NET_WAIT = { p2p: 6000, server: 10000, relay: 14000, noRoom: 6000, silent: 70000 };
export function newCode() { let s = ''; for (let i = 0; i < 5; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; }
export function cleanCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); }
function relayOnly() { try { return /[?&]relay\b/.test(location.search) || localStorage.getItem('nhsNet') === 'relay'; } catch (e) { return false; } }
function framed() { try { return window.top !== window.self; } catch (e) { return true; } }
function closeQuiet(c) { try { if (c) c.close(); } catch (e) { void e; } }

export class Net {
  constructor() {
    this.peer = null; this.conn = null; this.handlers = {}; this.status = 'idle'; this.error = ''; this.role = null; this.code = '';
    this.ping = 0; this.pings = []; this.via = null; this.stage = ''; this.recent = [];
    this.brokers = []; this.timers = []; this.pending = []; this.watch = null;
    this.gid = ''; this.relayOn = false; this.p2pDown = false; this.reached = false; this.noRoom = false; this.lastIn = 0;
  }
  on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
  off(ev) { delete this.handlers[ev]; }
  emit(ev, d) { for (const fn of (this.handlers[ev] || []).slice()) fn(d); }
  get available() { return typeof window !== 'undefined' && typeof window.Peer === 'function'; }
  get connected() { return !!(this.conn && this.conn.open); }
  get pingHi() { return this.pings.length ? Math.max(...this.pings) : 0; }
  get pingMid() { const a = this.pings.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }
  later(fn, ms) { const t = setTimeout(fn, ms); this.timers.push(t); return t; }
  waiting() { return !this.conn && this.status !== 'error' && this.status !== 'idle'; }

  // ---- host: a PeerJS room and a relay inbox at the same time
  host(code) {
    this.close(); this.role = 'host'; this.code = code; this.setStatus('opening'); this.stage = 'server';
    if (this.available && !relayOnly()) {
      const p = this.peer = new window.Peer(PREFIX + code, { debug: 0 });
      p.on('open', () => { this.reached = true; this.roomUp(); });
      p.on('connection', c => { if (this.conn) { closeQuiet(c); return; } this.direct(c); });
      p.on('error', e => {
        if (e && e.type === 'unavailable-id') { this.fail('이미 쓰이는 코드다. 방을 다시 만들자'); return; }
        this.p2pDown = true; this.roomCheck();
      });
      // the link to the connection server dropped while waiting: get the same room id back
      p.on('disconnected', () => { if (this.peer === p && this.waiting()) this.later(() => { try { if (this.peer === p && !p.destroyed && this.waiting()) p.reconnect(); } catch (e) { void e; } }, 2000); });
    } else this.p2pDown = true;
    this.relayHost();
  }
  roomUp() { if (this.status === 'opening') this.setStatus('waiting'); }
  roomCheck() { if (this.status === 'opening' && this.p2pDown && !this.brokers.some(b => !b.dead)) this.fail(this.reachMsg()); }
  relayHost() {
    const code = this.code, inbox = TOPIC + code + '/h';
    this.relayOn = true;
    const ev = {
      up: () => { this.reached = true; this.roomUp(); },
      msg: (b, t, o) => {
        if (t === inbox + '/hello') { if (o.t === 'hello' && o.g && (!this.conn || this.conn.g === o.g)) b.pub(TOPIC + code + '/g/' + o.g, { t: 'welcome' }); return; }
        const g = t.slice(inbox.length + 1);
        if (!this.conn && o.t === 'hi' && g) { const L = new RelayLink(b, TOPIC + code + '/g/' + g); L.g = g; this.adopt(L, 'relay'); return; }
        const c = this.conn;
        if (c && c.broker === b && c.g === g) c.emit('data', o);
      },
      down: () => this.roomCheck(),
    };
    for (const url of BROKERS) this.openBroker(url, inbox + '/#', ev, true);
  }

  // ---- guest: the direct link first, the relay when it does not open in time
  join(code) {
    this.close(); this.role = 'guest'; this.code = code; this.setStatus('opening'); this.stage = 'server'; this.gid = clientId();
    if (this.available && !relayOnly()) {
      const p = this.peer = new window.Peer(undefined, { debug: 0 });
      p.on('open', () => {
        if (this.conn || this.status === 'error') return;
        this.reached = true; this.setStage('p2p');
        this.direct(p.connect(PREFIX + code, { reliable: true, serialization: 'json' }));
        this.later(() => this.relayJoin(), NET_WAIT.p2p);
      });
      p.on('error', e => { if (this.conn) return; if (e && e.type === 'peer-unavailable') this.noRoom = true; this.p2pDown = true; this.relayJoin(); });
      this.later(() => this.relayJoin(), NET_WAIT.server);   // the connection server itself is slow or out of reach
    } else this.relayJoin();
  }
  relayJoin() {
    if (this.conn || this.relayOn || this.role !== 'guest' || !this.waiting()) return;
    this.relayOn = true; this.setStage('relay');
    const code = this.code, mine = TOPIC + code + '/g/' + this.gid, toHost = TOPIC + code + '/h/';
    const ev = {
      up: b => { this.reached = true; const hello = () => { if (!this.conn && !b.dead && this.waiting()) { b.pub(toHost + 'hello', { t: 'hello', g: this.gid, v: NET_V }); this.later(hello, 1200); } }; hello(); },
      msg: (b, t, o) => {
        if (t !== mine) return;
        if (o.t === 'welcome') { if (!this.conn) { const L = new RelayLink(b, toHost + this.gid); if (this.adopt(L, 'relay')) L.send({ t: 'hi', g: this.gid }); } return; }
        const c = this.conn;
        if (c && c.broker === b) c.emit('data', o);
      },
      down: () => {},
    };
    for (const url of BROKERS) this.openBroker(url, mine, ev, false);
    // PeerJS found no such room and the relay has had time to hear from the host: the code is wrong
    this.later(() => { if (this.waiting() && this.noRoom && this.brokers.some(b => b.up)) this.fail('그런 방이 없다. 코드를 확인하자'); }, NET_WAIT.noRoom);
    this.later(() => { if (this.waiting()) this.fail(!this.reached ? this.reachMsg() : this.noRoom ? '그런 방이 없다. 코드를 확인하자' : '방에 연결하지 못했다.\n코드를 확인하고, 둘 다 같은 주소에서 새로 고침한 뒤 다시 해 보자.'); }, NET_WAIT.relay);
  }

  // ---- both
  // A direct link on its way. The guest takes it when it opens and says hi; the host takes it when that hi comes.
  direct(c) {
    this.pending.push(c);
    if (this.role === 'guest') c.on('open', () => { if (this.adopt(c, 'p2p')) c.send({ t: 'hi', g: this.gid }); else closeQuiet(c); });
    else {
      c.on('open', () => { if (!this.conn) c.send({ t: 'room', v: NET_V, early: true }); });   // a guest on an older page never says hi: this tells it to reload
      c.on('data', d => { if (!this.conn && d && d.t === 'hi') this.adopt(c, 'p2p'); });
    }
    const gone = () => { if (this.conn !== c && this.role === 'guest') { this.p2pDown = true; this.relayJoin(); } };   // failed before it opened: try the relay now
    c.on('error', gone); c.on('close', gone);
  }
  openBroker(url, topic, ev, retry, tries = 0) {
    const b = new Broker(url, topic, {
      up: x => ev.up(x),
      msg: (x, t, o) => ev.msg(x, t, o),
      down: x => {
        this.brokers = this.brokers.filter(y => y !== x);
        if (this.conn && this.conn.broker === x) { this.conn.lost(); return; }
        if (retry && this.relayOn && this.waiting() && tries < 30) this.later(() => { if (this.relayOn && this.waiting()) this.openBroker(url, topic, ev, retry, tries + 1); }, Math.min(15000, 2000 + tries * 1000));
        ev.down(x);
      },
    });
    this.brokers.push(b);
    return b;
  }
  adopt(c, via) {
    if (this.conn || this.status === 'error' || this.status === 'idle') return false;
    this.conn = c; this.via = via; this.stage = via;
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    for (const x of this.pending) if (x !== c) closeQuiet(x);
    this.pending = [];
    if (via === 'p2p') { this.relayOn = false; for (const b of this.brokers) b.close(false); this.brokers = []; }
    else { for (const b of this.brokers) if (b !== c.broker) b.close(false); this.brokers = [c.broker]; if (this.role === 'guest' && this.peer) { const p = this.peer; this.peer = null; try { p.destroy(); } catch (e) { void e; } } }
    c.on('data', d => this.onIn(c, d));
    const lost = () => { if (this.conn === c && this.status !== 'idle') { this.setStatus('closed'); this.emit('close'); } };
    c.on('close', lost); c.on('error', lost);
    this.lastIn = Date.now();
    this.watch = setInterval(() => this.keepAlive(), 2000);
    this.setStatus('connected'); this.emit('open');
    return true;
  }
  onIn(c, d) {
    if (this.conn !== c || !d) return;
    this.lastIn = Date.now();
    if (d.t === 'png') { this.send({ t: 'pog', s: d.s }); return; }
    if (d.t === 'pog') { const p = Math.max(1, Math.round(performance.now() - d.s)); this.ping = p; this.pings.push(p); if (this.pings.length > 5) this.pings.shift(); return; }
    if (d.t === 'hi' || d.t === 'welcome' || (d.t === 'room' && d.early)) return;
    if (d.t === 'in' || d.t === 'sum' || d.t === 'need') { this.recent.push(d); if (this.recent.length > 240) this.recent.shift(); }   // a lockstep set up a moment later reads these
    this.emit('data', d);
  }
  // Every two seconds: a ping (the round trip for the input delay). Nothing at all from the other side for a long time on the
  // relay means it is gone (a relay has no close of its own when the other browser shuts).
  keepAlive() {
    if (!this.connected) return;
    this.pingNow();
    if (this.via === 'relay' && Date.now() - this.lastIn > NET_WAIT.silent) this.conn.lost();
  }
  send(o) { if (this.conn && this.conn.open) { try { this.conn.send(o); } catch (e) { void e; } } }
  pingNow() { this.send({ t: 'png', s: performance.now() }); }
  setStatus(s) { this.status = s; this.emit('status', s); }
  setStage(s) { this.stage = s; this.emit('status', this.status); }
  reachMsg() { return '연결 서버에 닿지 않는다. 인터넷 연결을 확인하자.' + (framed() ? `\n이 창 안에서는 막혔을 수 있다: ${PAGES_URL} 에서 하자.` : ''); }
  fail(msg) { const role = this.role, code = this.code; this.close(); this.role = role; this.code = code; this.status = 'error'; this.error = msg; this.emit('error', msg); }
  close() {
    const c = this.conn, p = this.peer;
    this.conn = null; this.peer = null; this.status = 'idle'; this.via = null; this.stage = '';
    this.relayOn = false; this.p2pDown = false; this.reached = false; this.noRoom = false;
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    clearInterval(this.watch); this.watch = null;
    for (const x of this.pending) closeQuiet(x);
    this.pending = [];
    closeQuiet(c);
    try { if (p) p.destroy(); } catch (e) { void e; }
    for (const b of this.brokers) b.close(false);
    this.brokers = []; this.pings = []; this.ping = 0; this.recent = [];
  }
}
