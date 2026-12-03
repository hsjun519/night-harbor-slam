// Lockstep for two players. Both browsers run the same match from the same seed and feed it the same inputs: every
// frame each side sends its input for a frame `delay` ticks ahead, and a frame runs only when both inputs for it are in.
// One input is one number: the buttons and the stick (-1, 0, 1). A checksum every two seconds spots a split.
// The host decides `delay` and sends it with the start, so both sides use the same number. Every message carries the
// match id `m` (the start seed): nothing from an earlier match between the same two counts in this one. A side that has
// waited a moment asks again (`need`) and the other sends its inputs from that frame, so one lost message never stops
// the match for good.
const KEYS = ['up', 'down', 'downEdge', 'jump', 'atk', 'grab', 'dodge', 'fin'];
const EDGES = ['downEdge', 'jump', 'atk', 'grab', 'dodge', 'fin', 'use', 'aux'];
const SLOTS = [null, 'q', 'e', 'r', 'fk'];   // Q/E/R/F held with K
export function pack(I) { let b = 0; KEYS.forEach((k, i) => { if (I[k]) b |= 1 << i; }); const mx = I.mx > .3 ? 2 : I.mx < -.3 ? 0 : 1; return b | (mx << 8) | (Math.max(0, SLOTS.indexOf(I.slot || null)) << 10) | (I.use ? 1 << 13 : 0) | (I.aux ? 1 << 14 : 0); }
export function unpack(b, I) { KEYS.forEach((k, i) => { I[k] = !!(b & (1 << i)); }); I.mx = ((b >> 8) & 3) - 1; I.slot = SLOTS[(b >> 10) & 7] || null; I.use = !!(b & (1 << 13)); I.aux = !!(b & (1 << 14)); return I; }
const IDLE = 1 << 8, KEEP = 150;   // frames of inputs kept for a resend

export class Lockstep {
  // o.batch: frames per input message (the relay takes three at a time, twenty messages a second)
  constructor(net, localIdx, delay = 4, id = 0, o = {}) {
    this.net = net; this.local = localIdx; this.delay = delay; this.id = id; this.frame = 0; this.batch = o.batch || 1; this.outAge = 0;
    this.mine = new Map(); this.theirs = new Map(); this.sums = new Map(); this.desync = false; this.out = null; this.needT = 0; this.resends = 0;
    this.pend = { mx: 0, up: false, down: false, downEdge: false, jump: false, atk: false, grab: false, dodge: false, fin: false, use: false, aux: false, slot: null };
    for (let f = 0; f < delay; f++) { this.mine.set(f, IDLE); this.theirs.set(f, IDLE); }   // the first frames: nobody presses anything
    this.onData = d => {
      if (!d || d.m !== this.id) return;
      if (d.t === 'in') { for (let i = 0; i < d.b.length; i++) if (d.f + i >= this.frame) this.theirs.set(d.f + i, d.b[i]); }
      else if (d.t === 'sum') this.check(d.f, d.s, false);
      else if (d.t === 'need') this.resend(d.f);
    };
    net.on('data', this.onData);
    for (const d of (net.recent || []).slice()) this.onData(d);   // what came in before this match was set up
  }
  // This real frame's input. Presses are kept until they go out, so a press during a stall is never lost.
  input(I) {
    const P = this.pend;
    P.mx = I.mx; P.up = I.up; P.down = I.down; P.slot = I.slot || null;
    for (const k of EDGES) if (I[k]) P[k] = true;
  }
  // The input for the frame `delay` ahead of the one about to run (once per frame). It goes out with flush().
  push() {
    const f = this.frame + this.delay;
    if (this.mine.has(f)) return;
    const b = pack(this.pend);
    this.mine.set(f, b);
    for (const k of EDGES) this.pend[k] = false;
    if (this.out && this.out.f + this.out.b.length === f) this.out.b.push(b);
    else { this.flush(); this.out = { t: 'in', m: this.id, f, b: [b] }; }
  }
  // Once per real frame: out go the inputs gathered (with batch > 1, once `batch` frames are in or have waited that many
  // calls; `now` sends at once, as when this side is stalled and the other may be waiting for them too).
  flush(now) {
    if (!this.out) return;
    if (!now && this.batch > 1 && this.out.b.length < this.batch && ++this.outAge < this.batch) return;
    this.net.send(this.out); this.out = null; this.outAge = 0;
  }
  ready() { return this.mine.has(this.frame) && this.theirs.has(this.frame); }
  // Write both inputs of this frame into the fighters (index 0 is the host's, 1 the guest's) and move on.
  apply(fighters) {
    const a = this.mine.get(this.frame), b = this.theirs.get(this.frame);
    const by = this.local === 0 ? [a, b] : [b, a];
    for (let i = 0; i < 2; i++) if (fighters[i]) unpack(by[i], fighters[i].intent);
    this.mine.delete(this.frame - KEEP); this.theirs.delete(this.frame - KEEP);
    this.frame++;
  }
  // Stuck on a frame for a moment: ask for the other side's inputs from it again (at most twice a second).
  need(dt) {
    this.needT -= dt;
    if (this.needT > 0) return;
    this.needT = .5;
    this.net.send({ t: 'need', m: this.id, f: this.frame });
  }
  resend(f) {
    const b = [];
    for (let k = Math.max(f, this.frame - KEEP + 1); this.mine.has(k); k++) b.push(this.mine.get(k));
    if (b.length) { this.resends++; this.net.send({ t: 'in', m: this.id, f: Math.max(f, this.frame - KEEP + 1), b }); }
  }
  sum(m) {
    if (this.frame % 120 !== 0) return;
    let s = 7;
    for (const f of m.fighters) s = (s * 31 + Math.round(f.x * 4) * 7 + Math.round(f.y * 4) * 3 + Math.round(f.hp * 10) + (f.st.length * 13)) % 1000000007;
    this.net.send({ t: 'sum', m: this.id, f: this.frame, s });
    this.check(this.frame, s, true);
  }
  check(f, s, mine) {
    const o = this.sums.get(f);
    if (!o) { this.sums.set(f, { s, mine }); return; }
    if (o.mine !== mine && o.s !== s) this.desync = true;
    this.sums.delete(f);
  }
  dispose() { this.flush(true); const H = this.net.handlers && this.net.handlers.data; if (H) { const i = H.indexOf(this.onData); if (i >= 0) H.splice(i, 1); } }
}
