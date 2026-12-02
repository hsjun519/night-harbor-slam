// The relay route for online 1:1. When two browsers cannot reach each other directly (some home routers and most phone
// networks; PeerJS's own TURN relay is gone, its host names no longer resolve), the room's messages go through a public
// MQTT broker over a secure WebSocket instead. It is slower (about 0.1 to 0.3 s each way) but it gets through. The broker
// only carries this room's messages: the room and pick messages, button presses and checksums.
// MQTT 3.1.1, the five packets needed: CONNECT, SUBSCRIBE, PUBLISH (QoS 0), PINGREQ, DISCONNECT.
// Measured from Korea (2026-12-02), one way through the broker at 20 messages a second: HiveMQ about 0.28 s (99% under
// 0.34 s), Mosquitto about 0.33 s, no message lost. broker.emqx.io is left out: past about 10 messages a second it drops
// them without a word.
export const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081'];
export const TOPIC = 'nhs-slam/v5/';
const enc = new TextEncoder(), dec = new TextDecoder();
function cat(...parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; }
function str(s) { const b = enc.encode(s); return cat(Uint8Array.of(b.length >> 8, b.length & 255), b); }
function varLen(n) { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return Uint8Array.from(o); }
function packet(head, body) { return cat(Uint8Array.of(head), varLen(body.length), body); }
export const MQTT = {
  connect: (id, keep = 120) => packet(0x10, cat(str('MQTT'), Uint8Array.of(4, 2, keep >> 8, keep & 255), str(id))),
  subscribe: (pid, topic) => packet(0x82, cat(Uint8Array.of(pid >> 8, pid & 255), str(topic), Uint8Array.of(0))),
  publish: (topic, text) => packet(0x30, cat(str(topic), enc.encode(text))),
  ping: () => Uint8Array.of(0xc0, 0),
  disconnect: () => Uint8Array.of(0xe0, 0),
};
// Cuts the received bytes into packets: one WebSocket message can hold several packets, or part of one.
export class MqttReader {
  constructor() { this.buf = new Uint8Array(0); }
  feed(chunk) {
    this.buf = this.buf.length ? cat(this.buf, chunk) : chunk;
    const out = [];
    let i = 0;
    for (;;) {
      if (i + 2 > this.buf.length) break;
      let m = 1, n = 0, j = i + 1, d = 128, ok = true;
      while (d & 128) { if (j >= this.buf.length) { ok = false; break; } d = this.buf[j++]; n += (d & 127) * m; m *= 128; }
      if (!ok || j + n > this.buf.length) break;
      out.push({ type: this.buf[i] >> 4, flags: this.buf[i] & 15, body: this.buf.slice(j, j + n) });
      i = j + n;
    }
    this.buf = this.buf.slice(i);
    return out;
  }
}
export function readPublish(p) {
  const tl = (p.body[0] << 8) | p.body[1], topic = dec.decode(p.body.subarray(2, 2 + tl));
  const k = 2 + tl + (((p.flags >> 1) & 3) > 0 ? 2 : 0);
  return { topic, text: dec.decode(p.body.subarray(k)) };
}
export function clientId() { let s = 'nhs'; for (let i = 0; i < 12; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; return s; }

// One broker connection. ev.up(b) once subscribed, ev.msg(b, topic, obj) per message, ev.down(b) when it closes or fails.
export class Broker {
  constructor(url, topic, ev, WS = typeof WebSocket !== 'undefined' ? WebSocket : null) {
    this.url = url; this.topic = topic; this.ev = ev; this.up = false; this.dead = false; this.reader = new MqttReader(); this.pingT = null;
    let ws = null;
    try { ws = this.ws = new WS(url, ['mqtt']); } catch (e) { void e; }
    if (!ws) { this.dead = true; setTimeout(() => ev.down(this), 0); return; }
    ws.binaryType = 'arraybuffer';
    this.openT = setTimeout(() => this.close(true), 9000);   // a broker that does not answer in time is skipped
    ws.onopen = () => this.raw(MQTT.connect(clientId()));
    ws.onmessage = e => {
      for (const p of this.reader.feed(new Uint8Array(e.data))) {
        if (p.type === 2) { if (p.body[1] !== 0) { this.close(true); return; } this.raw(MQTT.subscribe(1, topic)); }
        else if (p.type === 9) { if (!this.up) { this.up = true; clearTimeout(this.openT); this.pingT = setInterval(() => this.raw(MQTT.ping()), 30000); ev.up(this); } }
        else if (p.type === 3) { const { topic: t, text } = readPublish(p); let o = null; try { o = JSON.parse(text); } catch (err) { void err; } if (o) ev.msg(this, t, o); }
      }
    };
    ws.onclose = () => this.close(true);
    ws.onerror = () => this.close(true);
  }
  raw(b) { const ws = this.ws; if (ws && ws.readyState === 1) { try { ws.send(b); } catch (e) { void e; } } }
  pub(topic, o) { this.raw(MQTT.publish(topic, JSON.stringify(o))); }
  close(lost) {
    if (this.dead) return;
    this.dead = true; this.up = false; clearTimeout(this.openT); clearInterval(this.pingT);
    const ws = this.ws;
    if (ws) { ws.onclose = ws.onerror = ws.onmessage = null; try { if (ws.readyState === 1) ws.send(MQTT.disconnect()); ws.close(); } catch (e) { void e; } }
    if (lost) this.ev.down(this);
  }
}

// The relay as a connection, with the same on/send/close and `open` as a PeerJS DataConnection.
export class RelayLink {
  constructor(broker, out) { this.broker = broker; this.out = out; this.open = true; this.h = {}; this.peer = 'relay'; }
  on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }
  emit(ev, d) { for (const fn of (this.h[ev] || []).slice()) fn(d); }
  send(o) { if (this.open) this.broker.pub(this.out, o); }
  lost() { if (!this.open) return; this.open = false; this.emit('close'); }
  close() { if (!this.open) return; this.open = false; this.broker.close(false); }
}
