// 무기 소모전 (the weapon war, 5F 청창): one stock of weapons in two stores under the ring, shared by both wrestlers. A
// chair to swing and press, a trash can that shoves and wears the stun gauge down, a ladder to stand in the ring and
// dive from, tables to unfold and slam the other one through. Every weapon wears out and is gone for the match once it
// breaks. No count-out; only a pinfall in the ring wins. Simulation only: SpecialRenderer draws the stores and tables.
//   At a store (out of the ring, by the box): W / S choose what to take, E (or K) takes it.
//   Holding a table or a ladder: K unfolds / stands it (S+K even with somebody to grab); being hit while it is going
//   up drops it. A slam whose body comes down on an unfolded table: exactly three times the health damage of the same
//   slam without it (the stun as it is), and the table is gone. Outside, K by the apron on somebody lying there rolls
//   them back in under the ropes.
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { clamp, sgn } from '../core/util.js';
import { MOVES } from '../data/moves.js';
import { startAttack, GRAB_SLOTS } from './CharacterController.js';
import { propKind } from './Props.js';
import { J } from '../anim/skeleton.js';

// what each store under the ring holds at the bell (left, right)
export const ARMORY = [{ dir: -1, items: { chair: 2, table: 1 } }, { dir: 1, items: { trash: 1, ladder: 1, table: 1 } }];
export const ORDER = ['chair', 'trash', 'table', 'ladder'];
export const WEAPON_NAMES = { chair: '접이식 의자', trash: '쓰레기통', table: '테이블', ladder: '사다리' };
const CROUCH = 'sp46 hd14 a70/10 b76/10 t70/90 u-6/70', RISE = 'sp12 hd0 a64/70 b70/66 t20/16 u-20/12';
ATTACKS.weaponTake = { id: 'weaponTake', name: '무기 꺼내기', startup: .36, active: .02, recover: .14, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: CROUCH, hit: RISE };
ATTACKS.tableSet = { id: 'tableSet', name: '테이블 펼치기', startup: 1.0, active: .02, recover: .2, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: CROUCH, hit: RISE };
ATTACKS.ladderSet = { id: 'ladderSet', name: '사다리 세우기', startup: .9, active: .02, recover: .2, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: 'sp-10 hd-6 a170/30 b166/30 t14/14 u-14/12', hit: RISE };
ATTACKS.rollIn = { id: 'rollIn', name: '링 안으로 굴려 넣기', startup: .42, active: .02, recover: .2, reach: 0, low: 0, high: 0, hp: 0, stun: 0, kb: 0, hs: 0, stop: 0, lv: 1, nohit: 1, wind: CROUCH, hit: 'sp30 hd10 a40/50 b46/50 t30/40 u-10/40' };
const SETTING = new Set(['tableSet', 'ladderSet']);

// where a move's victim comes down, ahead (+) or behind (-) the attacker: the move's body track at its first impact
const landMemo = new Map();
export function landDx(mv) {
  if (landMemo.has(mv.id)) return landMemo.get(mv.id);
  const imp = (mv.ev || []).find(e => e[1] === 'impact'), R = mv.R || [];
  let x = null;
  if (imp && R.length) {
    const t = imp[0];
    let i = 1; while (i < R.length - 1 && t > R[i][0]) i++;
    const a = R[Math.max(0, i - 1)], b = R[Math.min(i, R.length - 1)], u = b[0] === a[0] ? 1 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    x = a[1] + (b[1] - a[1]) * u;
  }
  landMemo.set(mv.id, x);
  return x;
}

export class WeaponWar {
  constructor(m) {
    this.m = m; const ar = m.arena;
    this.stores = ARMORY.map((S, i) => ({ i, dir: S.dir, x: S.dir < 0 ? ar.ropeL - ar.apron - B.storeOff : ar.ropeR + ar.apron + B.storeOff, items: Object.assign({}, S.items) }));
    this.tables = []; this.n = 0;
  }
  get left() { return this.stores.reduce((n, S) => n + this.count(S), 0); }
  count(S) { return ORDER.reduce((n, k) => n + (S.items[k] || 0), 0); }
  kinds(S) { return ORDER.filter(k => S.items[k] > 0); }
  // the store a fighter stands at (outside, on the floor, beside its box)
  storeAt(f) {
    const ar = this.m.arena;
    if (f.side !== 'out' || !f.ground || f.y < ar.floorY - 6) return null;
    return this.stores.find(S => Math.abs(S.x - f.x) < B.storeR) || null;
  }
  selected(f, S) { const K = this.kinds(S); if (!K.length) return null; const s = f.storeSel && f.storeSel.S === S ? f.storeSel.i : 0; return K[((s % K.length) + K.length) % K.length]; }
  // input at a store, before the fighter's state reads it: W / S choose, E or K takes (a tap of S only chooses; held, it guards)
  pre(f, dt) {
    const S = !f.prop && f.fsm.is('IDLE', 'MOVE', 'GUARD') ? this.storeAt(f) : null, I = f.intent;
    if (!S) { f.storeDownT = 0; return false; }
    const K = this.kinds(S);
    if (!f.storeSel || f.storeSel.S !== S) f.storeSel = { S, i: 0 };
    if (K.length > 1) {
      if (f.has('jump')) { f.consume('jump'); f.storeSel.i = (f.storeSel.i + K.length - 1) % K.length; this.m.emit('storeSel', { f, S }); }
      if (f.has('downEdge')) { f.consume('downEdge'); f.storeSel.i = (f.storeSel.i + 1) % K.length; this.m.emit('storeSel', { f, S }); }
    } else if (f.has('jump')) f.consume('jump');
    if (I.down) { f.storeDownT = (f.storeDownT || 0) + dt; if (f.storeDownT < .3) I.down = false; } else f.storeDownT = 0;
    // E always takes; K only when nobody is in reach to grab or to roll back in (then K does that)
    const kTake = f.has('grab') && !this.rollTarget(f) && !this.m.grapple.grabTarget(f);
    if ((I.use || kTake) && K.length && f.fsm.is('IDLE', 'MOVE')) {
      if (kTake) f.consume('grab'); I.use = false;
      this.take(f, S, this.selected(f, S));
      return true;
    }
    return false;
  }
  take(f, S, kind) {
    if (!kind || !(S.items[kind] > 0) || f.prop) return false;
    f.vx = 0; f.face = sgn(S.x - f.x) || f.face;
    if (!startAttack(f, ATTACKS.weaponTake)) return false;
    f.atk.take = { S, kind };
    this.m.emit('weaponReach', { f, S, kind });
    return true;
  }
  // K: a table or a ladder in the hands goes up (S+K even with somebody to grab); outside, by the apron, roll the one lying there back in
  grabHook(f, I) {
    const m = this.m, P = f.prop, K = P && propKind(P);
    if (P && K.set) {
      const gv = m.grapple.grabTarget(f);
      if (!gv || I.down) return this.setUp(f);
      return false;
    }
    if (!P && f.side === 'out') { const v = this.rollTarget(f); if (v) return this.rollIn(f, v); }
    return false;
  }
  setUp(f) {
    const m = this.m, P = f.prop, K = P && propKind(P);
    if (!K || !K.set) return false;
    if (K.set === 'ladder') {
      if (f.side !== 'in') { m.emit('weaponDeny', { f, why: '사다리는 링 안에서만 세울 수 있다' }); return true; }
      if (m.special.ladder && m.special.ladder.state !== 'gone') { m.emit('weaponDeny', { f, why: '사다리는 이미 서 있다' }); return true; }
    }
    if (!f.ground) return false;
    f.vx = 0;
    if (!startAttack(f, K.set === 'table' ? ATTACKS.tableSet : ATTACKS.ladderSet)) return false;
    f.atk.setProp = P;
    m.emit('weaponSetStart', { f, kind: K.set });
    return true;
  }
  rollTarget(f) {
    const ar = this.m.arena;
    return f.nearestFoe(B.rollInR, v => v.side === 'out' && v.st === 'DOWN' && !v.rag && !v.link && Math.min(Math.abs(v.x - (ar.ropeL - ar.apron)), Math.abs(v.x - (ar.ropeR + ar.apron))) < B.rollInApron) || null;
  }
  rollIn(f, v) {
    f.vx = 0; f.face = sgn(v.x - f.x) || f.face;
    if (!startAttack(f, ATTACKS.rollIn)) return false;
    f.atk.rollV = v;
    return true;
  }
  update(dt) {
    const m = this.m, ar = m.arena;
    for (const f of m.fighters) {
      const a = f.atk;
      if (!a || f.st !== 'ATTACK' || a.warDone || a.t < a.def.startup) continue;
      if (a.def.id === 'weaponTake' && a.take) {
        a.warDone = true;
        const { S, kind } = a.take;
        if (S.items[kind] > 0 && !f.prop) {
          S.items[kind]--;
          const p = m.props.spawn(f.x, f.y - 50, { kind, state: 'floor', side: f.side, keep: true });
          m.props.attach(p, f); f.warBackT = 0;
          m.emit('weaponTake', { f, kind, S, left: S.items[kind] });
        } else m.emit('weaponDeny', { f, why: '보관칸이 비었다' });
      } else if (SETTING.has(a.def.id) && a.setProp) {
        a.warDone = true;
        const P = a.setProp;
        if (f.prop !== P) continue;
        P.gone = true; P.holder = null; f.prop = null;
        if (a.def.id === 'tableSet') {
          let x = f.x + f.face * B.tableAhead;
          if (f.side === 'in') x = clamp(x, ar.ropeL + B.tableHalf + 8, ar.ropeR - B.tableHalf - 8);
          else x = x < ar.mid ? clamp(x, ar.x0 + B.tableHalf + 6, ar.ropeL - ar.apron - B.tableHalf - 4) : clamp(x, ar.ropeR + ar.apron + B.tableHalf + 4, ar.x1 - B.tableHalf - 6);
          const T = { id: ++this.n, x, side: f.side, y: ar.ground(x, f.y, f.side), by: f, t: 0 };
          this.tables.push(T);
          m.emit('tableSet', { f, T });
        } else {
          const x = clamp(f.x + f.face * 40, ar.ropeL + 50, ar.ropeR - 50);
          m.special.ladder = { x, state: 'open', k: 1, t: 0, by: null, dir: 1, foldCd: 0, war: true };
          m.emit('ladderUp', { by: f, war: true });
        }
      } else if (a.def.id === 'rollIn' && a.rollV) {
        a.warDone = true;
        const v = a.rollV;
        if (v.alive && v.side === 'out' && v.st === 'DOWN' && !v.link && !v.rag) {
          const left = v.x < ar.mid;
          v.side = 'in'; v.x = left ? ar.ropeL + 34 : ar.ropeR - 34; v.y = ar.matY; v.ground = true;
          v.downTime = Math.max(v.downTime || 0, (v.downClock || 0) + B.rollInDown);
          m.emit('rollIn', { f, v });
        }
      }
    }
    for (const T of this.tables) T.t += dt;
  }
  // an unfolded table under a body coming down (pelvis to head, a little either side), on the same level
  tableUnder(v) {
    const Jt = v.joints; let lo = 1e9, hi = -1e9;
    for (const j of [J.pelvis, J.chest, J.head]) { const x = Jt.x(j); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    return this.tables.find(T => T.side === v.side && T.x + B.tableHalf > lo - 4 && T.x - B.tableHalf < hi + 4) || null;
  }
  breakTable(T, a, v) {
    this.tables = this.tables.filter(o => o !== T);
    this.m.emit('tableBreak', { T, a, v, x: T.x, y: T.y });
  }

  // ---- the computer ----
  // choices that sit beside its usual ones; true when it has settled on one outright
  aiChoose(ai, t, add) {
    const f = ai.f, m = this.m, D = ai.D;
    const dist = Math.abs(t.x - f.x), tDown = t.st === 'DOWN' && !t.rag;
    const downLeft = tDown ? Math.max(0, (t.downTime || 0) - (t.downClock || 0)) : 0;
    const set = o => { if (!ai.goal || ai.goal.name !== o.name) { ai.goal = Object.assign({ t: 0 }, o); ai.goalT = 0; } ai.note = o.note; return true; };
    const P = f.prop, K = P && propKind(P), g = ai.goal;
    // the other one is putting something up: run in and hit them before it stands
    if (t.st === 'ATTACK' && t.atk && SETTING.has(t.atk.def.id) && t.side === f.side && !P) return set({ name: 'warRush', data: t, note: '설치 끊기' });
    // an errand under way stays under way while it still makes sense (the plan timer would flip it every second)
    if (g && g.name === 'warFetch' && !P && this.kinds(g.data).length && g.t < 9 && this.fetchOk(f, t, g.data)) { ai.note = '무기 가지러'; return true; }
    // holding a table or a ladder with the foe up and on top of you: back off a moment (once per weapon), then swing it
    const crowded = t.side === f.side && !t.fsm.is('DOWN', 'GET_UP') && dist < 130, backedOff = (f.warBackT || 0) > B.warBackOff;
    if (g && g.name === 'warSet' && K && K.set && g.t < 6 && !(crowded && backedOff)) return true;
    if (g && g.name === 'warRollIn' && !P && t === g.data && t.side === 'out' && t.st === 'DOWN' && g.t < 4) return true;
    // both outside but on either side of the ring (the floor does not join round it): back in to reach them
    if (f.side === 'out' && t.side === 'out' && (f.x < m.arena.mid) !== (t.x < m.arena.mid) && !t.entering && t.st !== 'ENTER_RING') return set({ name: 'return', data: null, note: '링으로' });
    // the other one up the ladder: pull them off by the leg, or knock it over
    if (t.st === 'LADDER' && t.climb && f.side === 'in' && !P) {
      if (t.climb.p <= B.climbPullMax) add('pullClimber', 10, t);
      if (m.special.ladder && m.special.ladder.foldCd <= 0 && f.fin >= B.ladderFoldCost) add('foldLadder', 6, t);
      add('chaseClimb', 3, t);
      return false;
    }
    if (P && K.set && !(crowded && backedOff)) {   // up it goes: beside the one lying there, or in the path of the one coming (warSet backs off first if they are on top of you)
      const ladderUp = m.special.ladder && m.special.ladder.state !== 'gone';
      if (K.set === 'table') return set({ name: 'warSet', data: t, note: '테이블 펼치기' });
      if (K.set === 'ladder' && !ladderUp) return set({ name: 'warSet', data: t, note: '사다리 세우기' });
    }
    // a ladder stands in the ring and the other one lies there long enough: up for a dive
    const L = m.special.ladder;
    if (!P && L && L.war && L.state === 'open' && f.side === 'in' && tDown && t.side === 'in' && downLeft > 1.4) add('warDive', 5 * (.5 + (ai.tr.air || .3)), t);
    // roll somebody lying outside by the apron back in, to pin them
    if (!P && tDown && t.side === 'out' && f.side === 'out' && this.rollTarget(f) === t) return set({ name: 'warRollIn', data: t, note: '링 안으로 굴려 넣기' });
    if (!P && tDown && t.side === 'out' && f.side === 'out' && downLeft > .8 && Math.min(Math.abs(t.x - (m.arena.ropeL - m.arena.apron)), Math.abs(t.x - (m.arena.ropeR + m.arena.apron))) < B.rollInApron) add('warRollIn', 6, t);
    // a weapon, unless a pin or the foe getting up is right there
    if (!P) {
      const stock = this.stores.filter(S => this.kinds(S).length).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x));
      if (stock.length && this.fetchOk(f, t, stock[0])) add('warFetch', 6 * (.6 + (ai.tr.dirty || .3)) * (.6 + D.pick), stock[0]);
    }
    // an unfolded table near the one who can be grabbed: grab them (holding, aiHold drags them over it)
    if (!P && t.grabbable && t.side === f.side && dist < 120 && this.tables.some(T => T.side === f.side && Math.abs(T.x - t.x) < 200)) add('grab', 9 * (.5 + D.pick), t);
    // standing by an unfolded table with the foe near: do not be the one who goes through it
    const T = this.tables.find(T => T.side === f.side && Math.abs(T.x - f.x) < 60);
    if (T && !tDown && dist < 150 && !f.link) add('warAvoid', 4 * (.4 + D.pick), T);
    return false;
  }
  // time enough to fetch from S: a pin right there, or the foe up and on top of you, comes first
  fetchOk(f, t, S) {
    const tDown = t.st === 'DOWN' && !t.rag, dist = Math.abs(t.x - f.x);
    if (tDown && t.side === 'in' && f.side === 'in' && dist < 130) return false;
    const travel = Math.abs(S.x - f.x) / 150 + (f.side === 'in' ? 1.3 : 0) + ATTACKS.weaponTake.startup;
    if (tDown) return Math.max(0, (t.downTime || 0) - (t.downClock || 0)) > travel + .6;
    if (t.side === f.side && dist < 110) return false;
    return t.side !== f.side || dist > 150 || f.side === 'out';
  }
  // every frame: the other one starts putting something up (as the delayed picture shows it), so think again now
  aiInterrupt(ai) {
    const f = ai.f;
    if (f.prop || (ai.goal && ai.goal.name === 'warRush') || !f.fsm.is('IDLE', 'MOVE', 'GUARD')) return false;
    for (const o of this.m.fighters) {
      if (!f.isFoe(o) || !o.alive) continue;
      const s = ai.seen(o);
      if (s.atk && SETTING.has(s.atk.id) && s.side === f.side && Math.abs(s.x - f.x) < 340) return true;
    }
    return false;
  }
  aiExec(ai, g, dt) {
    const f = ai.f, m = this.m, ar = m.arena, t = g.data;
    switch (g.name) {
      case 'warRush': {   // run in and hit them while it is still going up
        if (!t || t.side !== f.side || !(t.st === 'ATTACK' && t.atk && SETTING.has(t.atk.def.id))) { ai.planT = 0; ai.goal = null; return; }
        // running: the running blow, pressed when it will be there by its active frames; close: the first blow of the string
        const dir = sgn(t.x - f.x) || f.face, d = Math.abs(t.x - f.x), kR = f.dims.reach / 35, jab = ATTACKS[f.chain[0]], R = ATTACKS[f.char.run];
        const near = jab.reach * kR + 4, runFast = f.running && Math.abs(f.vx) > 110 && sgn(f.vx) === dir, far = R && runFast ? R.reach * kR + Math.abs(f.vx) * R.startup : 0;
        f.face = dir;
        if (d > near - 6) { f.intent.mx = dir; if (d > 90) f.running = true; }
        if ((d < near || (runFast && d < far)) && ai.wait <= 0 && f.fsm.is('IDLE', 'MOVE')) { ai.tap('atk'); ai.wait = .3; }
        return;
      }
      case 'warFetch': {
        const S = g.data;
        if (f.prop || !this.kinds(S).length) { ai.planT = 0; ai.goal = null; return; }
        if (f.side === 'in') {   // through the ropes on the store's side
          const rx = S.dir < 0 ? ar.ropeL + 18 : ar.ropeR - 18;
          if (Math.abs(f.x - rx) > 12) ai.move(rx, 8, Math.abs(f.x - rx) > 140); else { f.intent.down = true; f.intent.mx = S.dir; }
        } else if (!ai.move(S.x, B.storeR - 10, Math.abs(S.x - f.x) > 120)) {}
        else if (ai.wait <= 0 && f.fsm.is('IDLE', 'MOVE')) {
          const K = this.kinds(S), ladderUp = m.special.ladder && m.special.ladder.state !== 'gone', tablesUp = this.tables.length;
          const want = (!ladderUp && K.includes('ladder') && ai.rng.chance(.35)) ? 'ladder' : (K.includes('table') && !tablesUp && ai.rng.chance(.6)) ? 'table' : K.includes('chair') ? 'chair' : K.includes('trash') ? 'trash' : K[0];
          if (this.take(f, S, want)) ai.wait = .5;
        }
        if (g.t > 9) ai.planT = 0;
        return;
      }
      case 'warSet': {
        const P = f.prop, K = P && propKind(P);
        if (!K || !K.set) { ai.planT = 0; ai.goal = null; return; }
        if (K.set === 'ladder' && f.side !== 'in') { const tx = f.x < ar.mid ? ar.ropeL - ar.apron - 14 : ar.ropeR + ar.apron + 14; if (ai.move(tx, 20)) ai.tap('jump'); return; }
        // the table beside where the foe lies, or in the path of the one coming; the ladder a little off them, inside the ropes
        const dir = sgn(t.x - f.x) || f.face, same = t.side === f.side, lying = t.fsm.is('DOWN', 'GET_UP') && !t.rag, d = Math.abs(t.x - f.x);
        if (same && !lying && d < 130) {   // they are on top of you: back off and put it up between, or swing it after all
          f.warBackT = (f.warBackT || 0) + dt;
          if (f.warBackT < B.warBackOff) { ai.move(f.x - dir * 70, 4); return; }
          ai.goal = { name: 'chairSwing', data: t, t: 0 }; return;
        }
        const spot = K.set === 'table' ? (same ? (lying ? t.x - dir * 52 : f.x + dir * 24) : f.x) : clamp((same ? t.x - dir * 90 : f.x), ar.ropeL + 60, ar.ropeR - 60);
        if (Math.abs(f.x - spot) > 10 && g.t < 4) { ai.move(spot, 8); return; }
        f.face = same ? dir : f.face;
        if (ai.wait <= 0 && f.fsm.is('IDLE', 'MOVE')) { this.setUp(f); ai.wait = 1.2; }
        if (g.t > 6) ai.planT = 0;
        return;
      }
      case 'warDive': {
        const L = m.special.ladder;
        if (!L || L.state !== 'open' || f.side !== 'in' || !(t.st === 'DOWN' || t.st === 'GET_UP')) { ai.planT = 0; ai.goal = null; return; }
        if (f.st === 'LADDER') return;   // onClimb takes over
        const side = f.x < L.x ? -1 : 1;
        if (ai.move(L.x + side * (B.ladderSpread + 8), 6)) { f.intent.mx = -side; ai.tap('jump'); }
        if (g.t > 5) ai.planT = 0;
        return;
      }
      case 'warAvoid': {
        const T = g.data, away = sgn(f.x - T.x) || 1, lo = f.side === 'in' ? ar.ropeL + 30 : ar.x0 + 20, hi = f.side === 'in' ? ar.ropeR - 30 : ar.x1 - 20;
        let spot = T.x + away * 120; if (spot < lo || spot > hi) spot = clamp(T.x - away * 120, lo, hi);
        if (ai.move(spot, 10) || g.t > 1.6) ai.planT = 0;
        return;
      }
      case 'warRollIn': {
        if (!t || t.side !== 'out' || t.st !== 'DOWN') { ai.planT = 0; ai.goal = null; return; }
        if (Math.abs(t.x - f.x) > 30) { ai.move(t.x - (sgn(t.x - f.x) || 1) * 24, 6); return; }
        if (ai.wait <= 0 && f.fsm.is('IDLE', 'MOVE')) { if (this.rollTarget(f) === t) { f.face = sgn(t.x - f.x) || f.face; this.rollIn(f, t); ai.wait = .8; } else ai.planT = 0; }
        return;
      }
    }
  }
  // holding somebody with an unfolded table near: drag them so the slam comes down on it, then slam
  aiHold(ai, L) {
    const f = ai.f, m = this.m, v = L.v;
    const T = this.tables.find(T => T.side === f.side && Math.abs(T.x - f.x) < 170);
    if (!T || !v) return false;
    const kA = f.dims.height / 94;
    let best = null;
    for (const s of GRAB_SLOTS) {
      const id = f.moves.front[s], mv = MOVES[id];
      if (!mv || (mv.tags && (mv.tags.includes('whip') || mv.tags.includes('ringout'))) || mv.need === 'rope' || !m.grapple.check(f, v, mv).ok) continue;
      const dx = landDx(mv);
      if (dx == null) continue;
      const shift = T.x - (f.x + f.face * dx * kA);
      if (!best || Math.abs(shift) < Math.abs(best.shift)) best = { s, id, shift };
    }
    if (!best) return false;
    if (Math.abs(best.shift) > B.tableHalf * .6 && L.hold > .45 && Math.abs(best.shift) < 150) { f.intent.mx = sgn(best.shift); ai.note = '테이블 쪽으로'; return true; }
    if (!ai.holdPlan || ai.holdPlan.id !== best.id) ai.holdPlan = { s: best.s, id: best.id, w: 1, at: L.t, strikes: 0 };
    ai.note = '테이블 위로!';
    return false;
  }
}
