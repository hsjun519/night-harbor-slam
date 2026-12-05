// Grapple tie-up: pick-up, holding, direction choice, switching sides, escapes, shoves and counter throws.
import { clamp, sgn } from '../core/util.js';
import { SYNERGY } from '../data/synergy.js';
import { mash, holdStrength, holdGrip, pressK } from './Mash.js';
import { BALANCE as B, ATTACKS } from '../data/balance.js';
import { MOVES, HOLDS } from '../data/moves.js';
import { EXTRA_SLOTS, attackMomentum, startAttack, tryBurst } from './CharacterController.js';
import { CHAIR } from './Props.js';
import { readsBlow } from '../data/habits.js';
import { habitReady, habitMark } from './HabitRead.js';

ATTACKS.shove = { id: 'shove', name: '밀치기', startup: .14, active: .07, recover: .32, reach: 42, low: 30, high: 80, hp: .6, stun: 7, kb: 190, hs: .34, stop: .05, lv: 2, shove: 1, unblock: 1, clip: 'shove', hand: 'open', sfx: 'grip', noCounter: 0 };

export class GrappleSystem {
  constructor(match) { this.m = match; }
  canReach(f, v) { return Math.abs(v.x - f.x) <= B.grabRange + (v.st === 'DOWN' ? 8 : 0) && Math.abs(v.y - f.y) < 30 && v.side === f.side; }
  grabTarget(f) {
    let best = null, bd = 1e9;
    for (const v of this.m.fighters) {
      if (!f.isFoe(v) || !v.grabbable || !this.canReach(f, v)) continue;
      const d = Math.abs(v.x - f.x) + (sgn(v.x - f.x) === f.face ? 0 : 14);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  // K: throw the chair you hold, catch one flying at you, grab, pick a chair up, take one off a foe, or shove.
  tryGrab(f, I) {
    const m = this.m, P = m.props;
    if (m.special && m.special.war && m.special.war.grabHook(f, I)) return true;   // a table or a ladder goes up; somebody lying by the apron rolls back in
    if (m.special && m.special.deck && m.special.deck.haul(f)) return true;   // 붕괴 갑판전: the one at a ladder's head hauled in over the ropes
    if (f.prop) { const gv = this.grabTarget(f); if (gv) { P.drop(f, 'grab', -f.face); return this.beginHold(f, gv); } if (Math.abs(I.mx) > .3) f.face = sgn(I.mx); else f.faceFoe(220); return P.toss(f); }
    const inc = P.incoming(f);
    if (inc) return P.catchProp(f, inc);
    const sv = m.combo.seatedFoe(f);
    if (sv) return m.combo.seatedMove(f, sv, false);
    if (m.special && (m.special.pullDown(f) || m.special.ladderGrab(f))) return true;   // pull a climber down, tip or raise the ladder
    // (the dash move and its counter are on I now: AuxSystem)
    // catch somebody flying back from the ropes
    const run = this.whipTarget(f);
    if (run && f.ground) return this.catchRun(f, run, I);
    const v = this.grabTarget(f);
    if (v) return this.beginHold(f, v);
    // still too far: the press waits for them (the prompt shows from catchEarly) instead of shoving the air
    const early = f.ground && this.whipTarget(f, B.catchEarly);
    if (early) { f.catchHold = B.catchHold; f.catchI = { mx: I.mx, up: I.up, down: I.down, slot: I.slot }; f.face = sgn(early.x - f.x) || f.face; m.emit('catchReady', { f, v: early }); return true; }
    const c = P.loose(f, CHAIR.pickR);
    if (c) return P.pick(f, c);
    // counter a chair coming up: K during the swing takes it
    const sw = f.nearestFoe(64, o => o.prop && o.side === f.side && Math.abs(o.y - f.y) < 24 && o.st === 'ATTACK' && o.atk && o.atk.def.chair && o.atk.t < o.atk.def.startup + o.atk.def.active);
    if (sw && P.snatch(f, sw)) return true;
    const holder = f.nearestFoe(52, o => o.prop && o.side === f.side && Math.abs(o.y - f.y) < 24 && o.fsm.is('IDLE', 'MOVE', 'GUARD', 'TAUNT', 'ATTACK'));
    if (holder && P.steal(f, holder)) return true;
    if (Math.abs(I.mx) > .3) f.face = sgn(I.mx); else f.faceFoe(80);
    return startAttack(f, ATTACKS.shove);
  }
  dashMove(f) { return f.char.dashSig || (f.stats.weight >= 105 ? 'spear' : 'cutter'); }
  dashTarget(f) {
    if (!f.dash || !f.ground || Math.abs(f.vx) < 150) return null;
    return f.nearestFoe(60, o => o.side === f.side && sgn(o.x - f.x) === f.face && !o.link && o.inv <= 0 && Math.abs(o.y - f.y) < 20 && o.ground && o.fsm.is('IDLE', 'MOVE', 'GUARD', 'ATTACK', 'TAUNT', 'STAGGER', 'WHIPPED', 'ROPE'));
  }
  dashCheck(f) {
    const id = this.dashMove(f);
    if (f.sigCd > 0) return { ok: false, id, why: `${Math.ceil(f.sigCd)}초 뒤에 다시` };
    if (f.fin < B.dashSigCost) return { ok: false, id, why: `게이지 ${B.dashSigCost} 필요` };
    return { ok: true, id, why: '' };
  }
  catchRun(f, run, I) {
    const m = this.m;
    f.face = sgn(run.x - f.x) || f.face; f.catchHold = 0; f.catchI = null;
    const S = this.catchSynergy(f, run, I), id = S ? SYNERGY[S].b : f.moves.catch || 'backBody';
    return m.wrestle.start(f, run, id, { noReverse: !S, whipCatch: true, synergy: S, power: S ? SYNERGY[S].power : 1 });
  }
  // a boss catches a jumping attack now and then (CombatSystem.resolve): more often the more it has met them lately, and
  // off a run or the ropes. On its feet, facing it, not busy; never a dive from the corner, a 보조 기술 or the rope dropkick
  // Also anybody heavyCatch times heavier than the one flying at them catches a 플라잉 크로스바디 from the corner, every time.
  airCatch(a, v, d) {
    const m = this.m, heavy = !!d.heavyCatch && v.stats.weight >= a.stats.weight * d.heavyCatch;
    const study = !heavy && readsBlow(v.studied, d) && habitReady(m, v);   // 버릇 연구: the jumping attack he studied
    if (!(v.boss && v.ai) && !heavy && !study) return false;
    if (!d.air || (d.dive && !heavy) || d.auxGrab || d.overRope || a.st !== 'AIR_ATTACK' || a.link || v.link || m.phase !== 'fight') return false;
    if (!v.alive || !v.ground || v.side !== a.side || !v.fsm.is('IDLE', 'MOVE', 'GUARD', 'TAUNT') || sgn(a.x - v.x) !== v.face) return false;
    let p = 1, seen = [], read = false;
    if (study && m.rng.chance(B.habitAir)) { read = true; p = B.habitAir; }
    else if (!heavy) {
      if (!(v.boss && v.ai)) return false;
      seen = (v.airSeen || []).filter(t => m.time - t < B.airCatchMemory); seen.push(m.time); v.airSeen = seen;
      const run = a.boost > 0 || a.running || Math.abs(a.vx) > B.run * 1.1;
      p = Math.min(B.airCatchMax, (B.airCatchBase + B.airCatchPer * (seen.length - 1) + (run ? B.airCatchRun : 0)) * (.6 + .6 * (v.ai && v.ai.D ? v.ai.D.pick : .7)));
      if (!m.rng.chance(p)) return false;
    }
    if (!this.check(v, a, MOVES.airCatch).ok) return false;
    if (!m.wrestle.begin(v, a, ['airCatch'], { noReverse: true, counter: true, noCrit: true })) return false;   // (a punishment for the repeat, not a gamble on top)
    v.counters++;
    if (read) habitMark(m, v, a, 'air');
    m.emit('airCatch', { a: v, v: a, p, n: seen.length, heavy, read });
    return true;
  }
  whipTarget(f, range = B.catchRange) {
    return f.nearestFoe(range, o => o.side === f.side && o.st === 'WHIPPED' && o.whip?.back && o.inv <= 0 && sgn(f.x - o.x) === o.whip.dir);
  }
  catchOptions(f, v) {
    const slots = ['n', 'u', 'd', 'f', 'b', ...EXTRA_SLOTS];
    return Object.keys(SYNERGY).filter(id => {
      const S = SYNERGY[id], mv = MOVES[S.b];
      if (S.run !== 'catch' || !mv || f.syn && !f.syn.has(id)) return false;
      const c = this.check(f, v, mv);
      return c.ok || c.why === '너무 무겁다' && this.liftNeed(mv, v) <= this.liftPower(f, v, mv) * 1.35;
    }).slice(0, slots.length).map((id, i) => ({ id, slot: slots[i] }));
  }
  catchSynergy(f, v, I) {
    const choices = this.catchOptions(f, v);
    if (f.ctrl === 'ai') return choices.reduce((best, item) => {
      const score = choice => {
        const S = SYNERGY[choice.id];
        return MOVES[S.b].hp * S.power / (1 + (f.moveStale[S.b] || 0) * .3);
      };
      return !best || score(item) > score(best) ? item : best;
    }, null)?.id;
    return choices.find(item => item.slot === this.slotFor(f, I || {}))?.id;
  }
  beginHold(f, v, pos) {
    const m = this.m;
    if (!f.set('GRAB')) return false;
    f.face = sgn(v.x - f.x) || f.face;
    const rear = pos === 'rear';   // only scripted: every hold is from the front now (a foe facing away is turned round)
    if (!rear && v.face === f.face) v.face = -f.face;
    const down = v.st === 'DOWN';
    v.dropRag(); v.auxDaze = 0;   // (picked up: a dazed rise from a 보조 기술 is spent)
    v.set('GRABBED', { force: true });
    const link = { kind: 'hold', a: f, v, pos: rear ? 'rear' : 'front', t: 0, phase: 'pickup', pick: down ? B.pickup : .14, hold: B.grabHold * (.8 + .2 * f.stats.grp), strikes: 0, strikeT: 0, switches: 0, switchT: 0, fromDown: down, heldAt: m.time };
    f.link = v.link = link;
    v.escape = Math.max(0, (v.grabCount || 0) * 5); v.grabCount = (v.grabCount || 0) + 1;
    v.inv = 0; f.vx = v.vx = 0; v.y = f.y; v.side = f.side; v.ground = true;
    m.links.push(link);
    m.emit('grab', { a: f, v, link });
    return true;
  }
  // straight out of 어깨 메기: the foe sits on the shoulders, the attacker can walk
  beginCarry(a, v) {
    const m = this.m;
    if (!a.alive || !v.alive) return false;
    a.set('GRAB', { force: true }); v.set('GRABBED', { force: true });
    const link = { kind: 'hold', a, v, pos: 'carry', t: 0, phase: 'hold', pick: 0, hold: B.carryHold, strikes: B.grabStrikeMax, strikeT: 0, switches: 2, switchT: 0, fromDown: false, walk: 0, heldAt: m.time };
    a.link = v.link = link;
    v.escape = Math.max(0, (v.escape || 0) * .5);
    m.links.push(link);
    m.emit('carry', { a, v });
    return true;
  }
  update(dt) {
    for (const L of this.m.links.slice()) if (L.kind === 'hold') this.updateHold(L, dt);
  }
  updateHold(L, dt) {
    const { a, v } = L, ar = this.m.arena;
    L.t += dt;
    if (L.phase === 'pickup' && L.t >= L.pick) { L.phase = 'hold'; L.t = 0; }
    if (L.switchT > 0) L.switchT -= dt;
    if (L.strikeT > 0) L.strikeT -= dt;
    if (L.phase === 'hold') L.hold -= dt;
    if (!a.alive || !v.alive || a.st !== 'GRAB' || v.st !== 'GRABBED') { this.breakLink(L, 'state'); return; }
    // keep the pair on this side of the ropes
    const off = (L.pos === 'front' ? 24 : L.pos === 'carry' ? -2 : 17) * a.face;
    if (ar.hasRing && a.side === 'in') { const lo = ar.ropeL + 14, hi = ar.ropeR - 14; a.x = clamp(a.x, Math.max(lo, lo - off), Math.min(hi, hi - off)); } else a.x = clamp(a.x, ar.x0 + 40, ar.x1 - 40);
    v.x = a.x + off; v.y = a.y; v.side = a.side; v.face = L.pos === 'front' ? -a.face : a.face;
    if (L.pos === 'carry' && L.hold <= 0 && L.phase === 'hold') { L.hold = 99; this.m.combo.carryDrop(a, L); return; }   // held too long: dropped anyway
    if (v.escape >= B.grabEscape) { this.m.emit('escape', { a, v }); this.breakLink(L, 'escape'); return; }
    if (L.hold <= 0) this.breakLink(L, 'timeout');
  }
  holdDef(L) { return L.phase === 'pickup' && L.fromDown ? HOLDS.pickup : L.pos === 'front' ? HOLDS.front : L.pos === 'carry' ? HOLDS.carry : HOLDS.rear; }
  // Which move would this direction give, and is it usable right now?
  slotFor(f, I) { if (I.slot) return I.slot; if (I.up) return 'u'; if (I.down) return 'd'; if (Math.abs(I.mx) > .3) return sgn(I.mx) === f.face ? 'f' : 'b'; return 'n'; }
  moveInSlot(f, L, slot) { return f.moves[L.pos] && f.moves[L.pos][slot]; }
  liftNeed(mv, v) { return mv.lift * v.stats.weight / 100; }
  liftPower(a, v, mv) {
    const threshold = mv.techMin ?? Math.max(0, Math.ceil((mv.lift - 1) * 10));
    const tech = Math.max(0, Math.min(20, a.stats.tech || 0) - threshold);
    return a.stats.lift * (1 + (1 - v.hp / v.maxHp) * .55) * (1 + tech * .012);
  }
  check(f, v, mv) {
    if (!mv) return { ok: false, why: '기술 없음' };
    const ringOut = mv.tags?.includes('ringout');
    const ropeLeverage = ringOut && this.m.mode === 'rumble';
    if (!ropeLeverage && mv.lift < 9 && this.liftNeed(mv, v) > this.liftPower(f, v, mv)) return { ok: false, why: '너무 무겁다' };
    const ar = this.m.arena;
    if ((ringOut || mv.need === 'rope') && (!ar.hasRing || f.side !== 'in')) return { ok: false, why: '링 안에서만' };
    if (ringOut && this.m.rules.ringOutThrow === false) return { ok: false, why: '규칙상 불가' };
    if (mv.need === 'rope') {
      const near = ar.nearRope(f.x);
      if (near.dist > 120) return { ok: false, why: '로프가 멀다' };
      if (ar.open[near.side]) return { ok: false, why: '로프가 끊겼다' };
    }
    if (mv.tags && mv.tags.includes('whip') && !this.m.arena.hasRing) return { ok: false, why: '로프 없음' };
    if (mv.tags && mv.tags.includes('whip') && f.side !== 'in') return { ok: false, why: '링 안에서만' };
    return { ok: true, why: '' };
  }
  holdControl(f, I, dt) {
    const L = f.link, m = this.m;
    if (!L || L.kind !== 'hold' || L.a !== f) { f.set('IDLE'); return; }
    if (L.phase === 'pickup' || L.switchT > 0 || L.strikeT > 0) return;
    if (L.pos === 'carry') {   // on the shoulders: walk, K drops them (onto the turnbuckle when facing a corner)
      L.walk = 0;
      if (f.consume('grab')) { m.combo.carryDrop(f, L); return; }
      f.consume('atk'); f.consume('dodge'); f.consume('fin');
      if (Math.abs(I.mx) > .3) { if (sgn(I.mx) !== f.face) { f.face = sgn(I.mx); m.anim.freezeBlend(f, .12); m.anim.freezeBlend(L.v, .12); } f.x += sgn(I.mx) * B.grabWalk * B.carryWalk * f.stats.spd * dt; L.walk = sgn(I.mx); }
      return;
    }
    if (f.has('fin') && f.fin >= B.finMax) { f.consume('fin'); if (m.finisher.fromHold(f, L)) return; }
    if (f.has('fin')) { f.consume('fin'); if (m.combo.holdSpecial(f, L)) return; }
    if (f.has('grab')) {
      f.consume('grab');
      const slot = this.slotFor(f, I), id = this.moveInSlot(f, L, slot), mv = MOVES[id], c = this.check(f, L.v, mv);
      if (c.ok) { m.wrestle.startFromHold(L, id); return; }
      m.emit('deny', { f, why: c.why, mv });
      L.deny = { slot, t: m.time, why: c.why };
    }
    if (f.has('dodge') && !I.down) f.consume('dodge');   // no more switching to a rear hold
    if (f.has('atk')) {
      f.consume('atk');
      if (L.strikes < B.grabStrikeMax) { L.strikes++; L.strikeT = .26; L.strikeAt = L.t; m.combat.damage(L.v, 1.5 * f.stats.atk, 0, f, {}); m.combat.addFin(f, 2.4); L.v.escape = Math.max(0, L.v.escape - 8); L.v.hitShake = .16; L.v.flash = .08; m.hitstop(.06); m.emit('grabStrike', { a: f, v: L.v }); }
    }
    if (Math.abs(I.mx) > .3) f.x += sgn(I.mx) * B.grabWalk * f.stats.spd * dt * (sgn(I.mx) === f.face ? .85 : 1);
  }
  heldControl(v, I, dt) {
    const L = v.link, m = this.m;
    if (!L) { v.set('IDLE', { force: true }); return; }
    if (L.kind === 'move') return; // WrestlingMoveSystem reads the reversal input
    if (I.down && v.has('dodge')) { if (tryBurst(v)) { v.clearBuf(); return; } }
    // J, or the key it has jumped to: harder against a bigger foe, a boss, and up on the shoulders (electric chair)
    const S = holdStrength(L.a, v, { carry: L.pos === 'carry' }), n = mash(v, dt, S) * pressK(v);
    const power = v.stats.grp / L.a.stats.grp * (.62 + .38 * v.hp / v.maxHp) * (L.pos === 'carry' ? B.carryEscape : 1) * holdGrip(S);
    v.escape = Math.max(0, v.escape + n * B.mashValue * power - B.mashDecay * dt * (L.phase === 'pickup' ? 0 : .6));
  }
  breakLink(L, why) {
    const m = this.m, { a, v } = L, i = m.links.indexOf(L);
    if (i >= 0) m.links.splice(i, 1);
    if (a.link === L) a.link = null;
    if (v && v.link === L) v.link = null;
    if (v && L.pos === 'carry') { v.x = a.x - a.face * 30; v.face = a.face; }   // slid off behind
    if (v) { m.anim.freezeBlend(v, .16); v.y = m.arena.ground(v.x, v.y, v.side); v.ground = true; }
    m.anim.freezeBlend(a, .16);
    if (a.alive && a.st === 'GRAB') {
      if (why === 'escape' || why === 'burst') { a.hs = .4; a.hsKind = 'stand'; a.set('HITSTUN', { force: true, clip: 'hitF' }); a.vx = -a.face * 120; }
      else if (why === 'timeout') { a.hs = .3; a.hsKind = 'stand'; a.set('HITSTUN', { force: true, clip: 'hitLow' }); }
      else a.set('IDLE', { force: true });
    }
    if (v && v.alive && v.st === 'GRABBED') {
      const rest = v.strongDown && why !== 'fall' && why !== 'move' ? v.downTime - (v.downClock || 0) - (m.time - (L.heldAt ?? m.time)) : 0;
      if (rest > 0) {
        v.downTime = rest; v.downClock = 0; v.grabImm = .45;
        v.set('DOWN', { force: true });
      } else {
        v.grabImm = Math.max(v.grabImm, 1.2); v.stun = Math.max(v.stun, v.maxStun * (why === 'escape' ? .5 : .42)); v.inv = Math.max(v.inv, .5);
        v.vx = -v.face * 60;
        v.set('IDLE', { force: true });
      }
    }
    m.emit('unlink', { a, v, why });
  }
  // L at the right moment turns a strike into a throw.
  startCounter(v, a) {
    const m = this.m;
    v.counterCd = B.counterCd;
    v.face = sgn(a.x - v.x) || v.face;
    if (!v.set('COUNTER', { force: true })) return false;
    a.atk = null;
    const id = v.moves.counter || 'hipToss';
    const ok = m.wrestle.begin(v, a, [id], { state: 'COUNTER', noReverse: true, counter: true });
    if (!ok) { v.set('IDLE', { force: true }); return false; }
    m.combat.addFin(v, B.finCounter); v.counters++;
    m.addHype(6);
    m.hitstop(.14);
    m.emit('counter', { f: v, a });
    return true;
  }
}
