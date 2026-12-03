// 붕괴 갑판전 (the collapsing deck, 9F 심연's second match). The ring stands raised over the ship's lower deck; the
// riveted plates in the middle of the mat can give way. A strong slam (impact B.deckCrackP or more) whose body actually
// comes down on a plate cracks it (a jagged crack and a crack of sound); a second one on the same plate breaks it out,
// and whoever is over the hole goes through: a short fall onto the lower deck and a short down. The hole stays, floor
// on both sides of it. Down there the two fight on; ladders at both ends of the ring (W at one) lead back up, and the
// one up top can wait at a ladder's head, or go down through the hole after them (in through it, then J: a dive onto the
// one under it). Walking, strikes, a slam that is dodged or turned round never touch the plates: only a body that hits them.
// Only a pinfall in the ring wins. Simulation only: DeckRenderer draws the plates, the cracks, the holes, the ladders.
// 2026-12-03 (second list: hard to finish; getting them up to pin, and a pin that went through the floor): a pin never
// falls through and the pinner kneels on whole floor (pinSpot); K at a ladder's head hauls the one coming up over the
// ropes with a suplex into the ring (haul); the computer leaves the ladders to them for a while by waiting in the ring,
// not by going down after them.
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { clamp, sgn } from '../core/util.js';
import { MOVES } from '../data/moves.js';
import { GRAB_SLOTS, beginEnter } from './CharacterController.js';
import { J } from '../anim/skeleton.js';
import { landDx } from './WeaponWar.js';

export class CollapseDeck {
  constructor(m) {
    this.m = m; const ar = m.arena;
    ar.freeFloor = true; ar.ladderOnly = true; ar.deck = this;   // the floor runs under the ring; the way up is the ladders
    const n = B.deckTiles, w = B.deckTileW, gap = B.deckTileGap, x0 = ar.mid - (n * w + (n - 1) * gap) / 2;   // whole floor between the plates: every hole can be jumped
    this.tiles = Array.from({ length: n }, (_, i) => ({ i, x0: x0 + i * (w + gap), x1: x0 + i * (w + gap) + w, cracks: 0, hole: false, t: 0, seed: (i * 37 + 11) % 97 }));
    this.t = 0;
  }
  ladderX(side) { const ar = this.m.arena; return side < 0 ? ar.ropeL - ar.apron - B.deckLadderOut : ar.ropeR + ar.apron + B.deckLadderOut; }
  tileAt(x) { return this.tiles.find(T => x >= T.x0 && x < T.x1) || null; }
  holeAt(x) { const T = this.tileAt(x); return T && T.hole ? T : null; }
  get holes() { return this.tiles.filter(T => T.hole); }
  // PhysicsSystem: over a hole there is no mat; at the mat's height one goes through, onto the lower deck
  groundOf(f, g) {
    const ar = this.m.arena;
    if (f.side === 'out') return ar.floorY;   // below the ring is the lower deck (the apron and the ladders hold one in their own states)
    if (!this.holeAt(f.x)) return g;
    if (f.st === 'PIN' || f.st === 'PINNED') return g;   // a count under way holds (MatchManager.startPin kneels on whole floor)
    if (f.y >= ar.matY - 1) { f.side = 'out'; f.ground = false; this.through(f); }
    return ar.floorY;
  }
  // where the pinner kneels (MatchManager.startPin; the pin's pose keeps them off apart): beside them on whole floor, the
  // other side if this one is a hole. On a strip of floor between two holes one of them is over an edge: a pin does not
  // fall through, and settle() puts both back on the floor when it is over
  pinSpot(v, face, off) {
    const want = v.x - face * off, other = v.x + face * off;
    if (!this.holeAt(want) || this.holeAt(other)) return { x: want, face };
    return { x: other, face: -face };
  }
  // a pin over (kicked out, let go, or the bell): whoever is over a hole in the ring steps or rolls back onto the edge of it
  settle(...fs) {
    for (const f of fs) {
      if (!f || f.side !== 'in') continue;
      if (f.vx && this.holeAt(f.x + sgn(f.vx) * 30)) f.vx = 0;
      const T = this.holeAt(f.x);
      if (!T) continue;
      let x0 = T.x0, x1 = T.x1; for (const U of this.holes) { if (U.x0 === x1) x1 = U.x1; if (U.x1 === x0) x0 = U.x0; }   // holes side by side are one
      f.x = f.x - x0 < x1 - f.x ? x0 - 1 : x1 + 1;
    }
  }
  through(f) { if (f.deckFall) return; f.deckFall = { at: this.m.time }; this.m.emit('holeFall', { f, x: f.x, y: this.m.arena.matY }); }
  // a slam's impact (WrestlingMoveSystem): where the body hits the mat, a plate cracks, or (the second time) breaks out
  impact(L, a, v, move, o) {
    if (!v || v.side !== 'in' || !(o.p >= B.deckCrackP || L.fin)) return;
    const T = this.tileAt(v.joints.x(J.pelvis));
    if (!T || T.hole) return;
    T.cracks++; T.t = 0;
    if (T.cracks < 2) { this.m.emit('deckCrack', { T, a, v, x: (T.x0 + T.x1) / 2, y: this.m.arena.matY }); return; }
    this.collapse(T, L, a, v);
  }
  collapse(T, L, a, v) {
    const m = this.m;
    T.hole = true; T.t = 0;
    m.emit('deckCollapse', { T, a, v, x: (T.x0 + T.x1) / 2, y: m.arena.matY });
    // the move ends where it is: the one slammed goes through at once, the one slamming too if they stand over it
    if (L && L.v === v && v.link === L) m.wrestle.unlink(L);
    if (v.alive && v.st !== 'KO') { v.atk = null; v.set('DOWN', { force: true }); v.ragdoll(0, 40, 0); v.downClock = 0; v.downTime = B.deckFallDown; }
    if (a && a.alive && a.st === 'WRESTLING_MOVE') a.set('IDLE', { force: true });
  }
  update(dt) {
    const m = this.m, ar = m.arena;
    this.t += dt;
    for (const T of this.tiles) T.t += dt;
    for (const f of m.fighters) {
      // a body (a ragdoll) that went from the ring to below over a hole: one fall, counted once
      if (f.deckSide === 'in' && f.side === 'out' && this.holeAt(f.x)) this.through(f);
      f.deckSide = f.side;
      if (!f.deckFall) continue;
      if (f.side !== 'out') { f.deckFall = null; continue; }
      const down = f.rag ? f.rag.ground : f.ground;
      if (!down) continue;
      f.deckFall = null;
      m.combat.damage(f, B.deckFallHp, B.deckFallStun, null, { src: 'fall' });
      if (!f.alive || f.st === 'KO') continue;
      if (!f.rag && f.fsm.is('IDLE', 'MOVE', 'JUMP', 'FALL', 'ATTACK', 'AIR_ATTACK', 'HITSTUN', 'STAGGER', 'GUARD')) { f.atk = null; f.set('DOWN', { force: true }); f.downClock = 0; f.downTime = B.deckFallDown; f.vx = 0; }
      else if (f.st === 'DOWN') { f.downClock = 0; f.downTime = Math.min(f.downTime || B.deckFallDown, B.deckFallDown); }
      m.emit('deckLand', { f, x: f.x, y: ar.floorY });
    }
  }
  // ---- the ladders: W at the foot of one; W up, S down; at the top over the apron and in (ENTER_RING)
  climbStart(f, I) {
    const m = this.m, ar = m.arena;
    if (f.side !== 'out' || !f.ground || f.y < ar.floorY - 6 || m.phase !== 'fight') return false;
    const side = Math.abs(f.x - this.ladderX(-1)) < B.deckLadderR ? -1 : Math.abs(f.x - this.ladderX(1)) < B.deckLadderR ? 1 : 0;
    if (!side || m.fighters.some(o => o !== f && o.st === 'LADDER' && o.climb && o.climb.kind === 'deck' && o.climb.side === side)) return false;
    f.climb = { kind: 'deck', side, p: 0 }; f.deckClimbN = (this.climbs = (this.climbs || 0) + 1);   // (the computer at the head decides once per climb)
    f.set('LADDER', { force: true }); this.place(f);
    m.emit('deckClimb', { f, side });
    return true;
  }
  place(f) {
    const c = f.climb, ar = this.m.arena;
    f.x = this.ladderX(c.side) + c.side * 3; f.y = ar.floorY - c.p * (ar.floorY - ar.matY - 4);
    f.face = -c.side; f.vx = f.vy = 0; f.ground = true; f.side = 'out';
  }
  climbTick(f, I, dt) {
    const c = f.climb, m = this.m, ar = m.arena;
    if (c.cd > 0) c.cd -= dt;
    if (f.consume('atk') && c.p >= B.deckClimbHitP && !(c.cd > 0)) this.climbStrike(f);
    f.consume('grab'); f.consume('jump');
    if (I.down && !I.up) {
      c.p -= dt * 1.8;
      if (c.p <= 0) { f.climb = null; f.x = this.ladderX(c.side) + c.side * 8; f.y = ar.floorY; f.side = 'out'; f.set('IDLE', { force: true }); return true; }
    } else if (I.up) c.p = Math.min(1, c.p + dt / B.deckClimb * (.85 + .15 * f.stats.spd));
    this.place(f);
    if (c.p >= 1) {   // the head of the ladder: onto the apron and in under the ropes
      f.climb = null; f.x = c.side < 0 ? ar.ropeL - ar.apron + 4 : ar.ropeR + ar.apron - 4; f.y = ar.matY; f.ground = true;
      f.set('APRON', { force: true }); beginEnter(f); /* from the apron, the way in under the ropes */ m.emit('deckClimbTop', { f, side: c.side });
    }
    return true;
  }

  // J high on the ladder: a blow at the legs of whoever stands at its head; they stagger, and there is a moment to come in
  headX(side) { const ar = this.m.arena; return side < 0 ? ar.ropeL + 12 : ar.ropeR - 12; }
  climbStrike(f) {
    const m = this.m, c = f.climb, hx = this.headX(c.side);
    c.cd = .6; f.climbAnim = .3;
    const o = m.fighters.find(o => f.isFoe(o) && o.alive && o.side === 'in' && !o.link && Math.abs(o.x - hx) < B.deckHeadR && o.ground);
    if (!o) { m.emit('climbNoTarget', { f }); return; }
    m.combat.damage(o, 4, 12, f, { src: 'climb' });
    if (o.alive) { m.combat.stagger(o, B.deckHeadStagger, f); o.vx = -c.side * 120; }
    m.emit('deckClimbHit', { a: f, v: o, x: o.x, y: o.y - 30 });
  }
  // struck on the ladder from above: a step down (a wobble), or off it: low on it, a big blow, or the third in a row
  slipOrOff(v, a, d) {
    const c = v.climb, m = this.m;
    c.hits = m.time - (c.hitT ?? -9) < 1.6 ? (c.hits || 0) + 1 : 1; c.hitT = m.time;
    if (c.p < .3 || (d && d.lv >= 4) || c.hits >= 3) { this.offs = (this.offs || 0) + 1; return true; }
    c.p = Math.max(0, c.p - B.deckSlip); v.flash = .1; v.hitShake = .2; this.place(v);
    m.emit('climbSlip', { v, a, p: c.p, slips: c.hits });
    return false;
  }

  // ---- 끌어올리기: K at a ladder's head with the other one high on it, or coming in over the apron there: the suplex over
  // the ropes (MOVES.deckHaul), and they are down in the ring where a pin counts
  haulTarget(f) {
    const m = this.m, ar = m.arena;
    if (m.phase !== 'fight' || f.side !== 'in' || !f.ground || f.prop || f.link || !f.fsm.is('IDLE', 'MOVE')) return null;
    for (const side of [-1, 1]) {
      if (Math.abs(f.x - this.headX(side)) > B.deckHaulR) continue;
      const rope = side < 0 ? ar.ropeL : ar.ropeR;
      const v = m.fighters.find(o => f.isFoe(o) && o.alive && !o.link && o.st !== 'KO' && (o.st === 'LADDER'
        ? !!o.climb && o.climb.kind === 'deck' && o.climb.side === side && o.climb.p >= B.deckClimbHitP
        : (o.st === 'APRON' || o.st === 'ENTER_RING') && sgn(o.x - ar.mid) === side && Math.abs(o.x - rope) < 50));
      if (v) return { v, side };
    }
    return null;
  }
  haul(f) {
    const H = this.haulTarget(f);
    if (!H) return false;
    const { v, side } = H, m = this.m;
    f.face = side;
    if (!m.wrestle.begin(f, v, ['deckHaul'], { noReverse: true })) return false;
    v.climb = null; v.enter = null;
    m.emit('deckHaul', { a: f, v, side, x: f.x + side * 16, y: m.arena.matY });
    return true;
  }

  // ---- the computer
  // a step toward x in the ring with a hole on the way: up to its edge, then a jump across (true: it moved them)
  aiStep(ai, to) {
    const f = ai.f, ar = this.m.arena;
    if (f.side !== 'in' || !f.ground || !this.holes.length || (ai.goal && ai.goal.name === 'deckDive')) return false;   // (going down through it on purpose)
    const dir = sgn(to - f.x);
    if (!dir) return false;
    const H = this.holes.filter(T => dir > 0 ? T.x0 >= f.x - 2 && T.x0 < to : T.x1 <= f.x + 2 && T.x1 > to).sort((a, b) => Math.abs(a.x0 - f.x) - Math.abs(b.x0 - f.x))[0];
    if (!H) return false;
    // the far side of the gap (holes side by side are one gap)
    let x0 = H.x0, x1 = H.x1; for (const T of this.holes) { if (T.x0 === x1) x1 = T.x1; if (T.x1 === x0) x0 = T.x0; }
    const edge = dir > 0 ? x0 : x1, d = Math.abs(edge - f.x);
    f.intent.mx = dir;
    if (d < 16 && f.fsm.is('IDLE', 'MOVE')) { f.running = true; ai.tap('jump'); }
    else if (d < 70) f.running = true;
    return true;
  }
  guardSide(t) {   // the ladder the one below will likely use: the nearer one, or the one they head for
    if (Math.abs(t.vx || 0) > 30) return sgn(t.vx);
    return Math.abs(t.x - this.ladderX(-1)) < Math.abs(t.x - this.ladderX(1)) ? -1 : 1;
  }
  guarded(t, side) {   // the one up top stands at that ladder's head
    const ar = this.m.arena, rx = side < 0 ? ar.ropeL : ar.ropeR;
    return t && t.side === 'in' && t.alive && Math.abs(t.x - rx) < 90 && t.fsm.is('IDLE', 'MOVE', 'GUARD', 'ATTACK', 'TAUNT');
  }
  aiChoose(ai, t, add) {
    const f = ai.f, m = this.m;
    const set = o => { if (!ai.goal || ai.goal.name !== o.name) { ai.goal = Object.assign({ t: 0 }, o); ai.goalT = 0; } ai.note = o.note; return true; };
    // below: back up a ladder (the one not guarded) unless the other one is down here too and a fight is on
    if (f.side === 'out') {
      if (t.side === 'out' && t.alive && !(t.st === 'DOWN' || t.st === 'GET_UP') && Math.abs(t.x - f.x) < 260) return false;
      const g = ai.goal;
      if (g && g.name === 'deckUp' && g.t < 12) return true;
      return set({ name: 'deckUp', data: t, note: '사다리로' });
    }
    if (f.side !== 'in') return false;
    // the other one below: wait at the head of the ladder they will come up, or go down through a hole after them. Not for
    // ever: after deckGuardMax s, or two of their climbs knocked back, it leaves the ladders to them for a while
    if (t.side !== 'out') { ai.deckBelowAt = null; ai.deckOffs0 = this.offs || 0; }
    if (t.side === 'out' && t.alive && m.time < (ai.deckNoGuard || 0)) return set({ name: 'deckWait', data: t, note: '올라오길 기다리기' });
    if (t.side === 'out' && t.alive) {
      if (ai.deckBelowAt == null) { ai.deckBelowAt = m.time; ai.deckOffs0 = this.offs || 0; }
      if (m.time - ai.deckBelowAt > B.deckGuardMax || (this.offs || 0) - (ai.deckOffs0 || 0) >= 2) { ai.deckNoGuard = m.time + B.deckGuardRest; ai.deckBelowAt = null; return false; }
      const H = this.holes.find(T => Math.abs((T.x0 + T.x1) / 2 - t.x) < 70);
      if (H && (t.st === 'DOWN' || t.st === 'GET_UP') && ai.rng.chance(.25 + .3 * (ai.tr.air || .3))) return set({ name: 'deckDive', data: { t, H }, note: '구멍으로 다이브' });
      return set({ name: 'deckGuard', data: t, note: '사다리 지키기' });
    }
    return false;
  }
  aiExec(ai, g, dt) {
    const f = ai.f, m = this.m, ar = m.arena;
    switch (g.name) {
      case 'deckUp': {
        if (f.side === 'in' || f.st === 'LADDER') { ai.planT = 0; ai.goal = null; return; }
        if (!f.fsm.is('IDLE', 'MOVE')) return;
        const t = f.nearestFoe(9999);
        if (g.side == null || ((g.flips || 0) < 2 && g.t - (g.pickT || 0) > 2.5 && this.guarded(t, g.side) && !this.guarded(t, -g.side))) {   // the free ladder, else the nearer (switching twice at most)
          if (g.side != null) g.flips = (g.flips || 0) + 1;
          const near = Math.abs(f.x - this.ladderX(-1)) < Math.abs(f.x - this.ladderX(1)) ? -1 : 1;
          g.side = this.guarded(t, near) && !this.guarded(t, -near) ? -near : near; g.pickT = g.t;
        }
        const lx = this.ladderX(g.side);
        if (Math.abs(f.x - lx) > B.deckLadderR - 6) { ai.move(lx, 4, Math.abs(f.x - lx) > 120); return; }
        if (ai.wait <= 0) { ai.tap('jump'); ai.wait = .4; }
        return;
      }
      case 'deckGuard': {   // at the head of the ladder they will use, facing it; hit them as they come up
        const t = g.data;
        if (!t || t.side === 'in' && t.st !== 'ENTER_RING') { ai.planT = 0; ai.goal = null; return; }
        const side = t.st === 'LADDER' && t.climb ? t.climb.side : this.guardSide(t), rx = side < 0 ? ar.ropeL : ar.ropeR, spot = rx - side * 20;
        if (Math.abs(f.x - spot) > 8 && !(t.st === 'ENTER_RING' && Math.abs(t.x - f.x) < 60)) { ai.move(spot, 6, Math.abs(f.x - spot) > 140); return; }
        f.face = side;
        const up = t.st === 'LADDER' && t.climb && t.climb.p > .55 || t.st === 'ENTER_RING';
        // this climb: haul them in (K) or knock them back (J), decided once as they start up
        if (g.haulFor !== t.deckClimbN) { g.haulFor = t.deckClimbN; const worn = clamp(t.dmgTaken / Math.max(1, t.maxHp), 0, 1); g.haul = ai.rng.chance(clamp(B.deckHaulAi + .45 * worn + B.deckHaulAiPer * ((this.offs || 0) - (ai.deckOffs0 || 0)), 0, .92)); }
        if (up && ai.wait <= 0 && f.fsm.is('IDLE', 'MOVE')) {
          if (!g.haul) { ai.tap('atk'); ai.wait = .26; }
          else if (this.haulTarget(f)) { ai.tap('grab'); ai.wait = .5; }
        }
        if (g.t > 10) ai.planT = 0;
        return;
      }
      case 'deckWait': {   // leaving the ladders to them a while: back from the heads on whole floor, facing their way
        const t = g.data;
        if (!t || (t.side === 'in' && t.st !== 'ENTER_RING') || m.time >= (ai.deckNoGuard || 0)) { ai.planT = 0; ai.goal = null; return; }
        const side = t.st === 'LADDER' && t.climb ? t.climb.side : this.guardSide(t), spot = ar.mid + side * 150;
        if (Math.abs(f.x - spot) > 10) { ai.move(spot, 6, Math.abs(f.x - spot) > 140); return; }
        f.face = side;
        if (g.t > 10) ai.planT = 0;
        return;
      }
      case 'deckDive': {   // to the hole's edge over them, a jump, J in the air: down through it onto them
        const { t, H } = g.data;
        if (!t || t.side !== 'out' || !H.hole || (f.side !== 'in' && !f.fsm.is('JUMP', 'FALL'))) { ai.planT = 0; ai.goal = null; return; }
        const dir = sgn(t.x - f.x) || 1, edge = dir > 0 ? H.x0 - 6 : H.x1 + 6;
        if (f.st === 'JUMP' || f.st === 'FALL') { if (f.side === 'in' && dir * (f.x - (H.x0 + H.x1) / 2) < -12) f.intent.mx = dir; if (!f.atk && f.side === 'out') { f.face = sgn(t.x - f.x) || f.face; ai.tap('atk'); } return; }   // carried in over the hole (not across it), the blow once through
        if (Math.abs(f.x - edge) > 8) { ai.move(edge, 6); return; }
        if (f.fsm.is('IDLE', 'MOVE')) { f.intent.mx = dir; ai.tap('jump'); }
        if (g.t > 5) ai.planT = 0;
        return;
      }
    }
  }
  // holding the other one in the ring: a slam onto a plate (a cracked one first) to send them through, or, when a pin
  // is near, onto whole floor so they stay there to be pinned
  aiHold(ai, L) {
    const f = ai.f, m = this.m, v = L.v;
    if (!v || f.side !== 'in') return false;
    const pinNow = v.hp < v.maxHp * B.deckPinAt || v.dmgTaken > v.maxHp * .8;
    const plates = this.tiles.filter(T => !T.hole);
    if (!plates.length) return false;
    const kA = f.dims.height / 94;
    let best = null;
    for (const s of GRAB_SLOTS) {
      const id = f.moves.front[s], mv = MOVES[id];
      if (!mv || (mv.tags && (mv.tags.includes('whip') || mv.tags.includes('ringout'))) || mv.need === 'rope' || !m.grapple.check(f, v, mv).ok) continue;
      const imp = (mv.ev || []).find(e => e[1] === 'impact'), dx = landDx(mv);
      if (!imp || dx == null || !((imp[2] || {}).p >= B.deckCrackP)) continue;
      const land = f.x + f.face * dx * kA, on = this.tileAt(land);
      let score;
      if (pinNow) score = on && !on.hole ? -1 : 1;   // whole floor: they stay to be pinned
      else { const T = plates.slice().sort((a, b) => (b.cracks - a.cracks) || Math.abs((a.x0 + a.x1) / 2 - land) - Math.abs((b.x0 + b.x1) / 2 - land))[0]; score = -Math.abs((T.x0 + T.x1) / 2 - land) + T.cracks * 40; if (on && on === T) score += 60; }
      if (!best || score > best.score) best = { s, id, score, land, on };
    }
    if (!best) return false;
    if (!pinNow && (!best.on || best.on.hole) && L.hold > .45) {   // drag them over a plate first
      const T = plates.slice().sort((a, b) => (b.cracks - a.cracks) || Math.abs((a.x0 + a.x1) / 2 - f.x) - Math.abs((b.x0 + b.x1) / 2 - f.x))[0], want = (T.x0 + T.x1) / 2 - best.land;
      if (Math.abs(want) > 8 && Math.abs(want) < 150 && !this.holeAt(f.x + sgn(want) * 20)) { f.intent.mx = sgn(want); ai.note = '판 위로 끌고 가기'; return true; }
    }
    if (!ai.holdPlan || ai.holdPlan.id !== best.id) ai.holdPlan = { s: best.s, id: best.id, w: 1, at: L.t, strikes: 0 };
    ai.note = pinNow ? '온전한 바닥으로 메치기' : (best.on && best.on.cracks ? '금 간 판으로!' : '판 위로 메치기');
    return false;
  }
}
