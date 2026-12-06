// Strikes: hit boxes, guard, dodge, counter, combo scaling, knockback. StunSystem owns the stun gauge and downs.
import { clamp, sgn } from '../core/util.js';
import { ATTACKS, BALANCE as B } from '../data/balance.js';
import { STATES } from './StateMachine.js';
import { propKind } from './Props.js';
import { diveHitMul, diveToRopes, diveFloor } from './Dives.js';
import { readRun, bossReadsRun } from './HabitRead.js';
import { dropFromTopRope } from './RopeRecovery.js';

const WAY_IN = ['APRON', 'ENTER_RING', 'EXIT_RING', 'HANG'];
// 고동 · 심연 stand a running attack while their stun gauge holds (2026-12-06, B.runBrace*)
const braces = v => !!(v.char.brace && v.boss && v.ground && !v.rag && v.stun > v.maxStun * B.runBraceStun && v.combo.n < B.comboBreak && v.fsm.is('IDLE', 'MOVE', 'GUARD', 'ATTACK', 'TAUNT', 'HITSTUN') && !(v.st === 'HITSTUN' && v.hsKind !== 'stand'));
export class CombatSystem {
  constructor(match) { this.m = match; }
  addFin(f, v) { if (!f.alive) return; const before = f.fin; f.fin = clamp(f.fin + v * f.stats.fin * (1 + B.hypeBonus * (this.m.hype / 100)), 0, B.finMax); if (before < B.finMax && f.fin >= B.finMax) this.m.emit('finReady', { f }); }
  hurtbox(f) {
    const w = f.dims.prof[4][2] * .9 + 2, h = f.dims.height;
    if (f.rag) { const r = f.rag; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const i of [0, 1, 2, 8, 10]) { x0 = Math.min(x0, r.x[i]); x1 = Math.max(x1, r.x[i]); y0 = Math.min(y0, r.y[i]); y1 = Math.max(y1, r.y[i]); } return { x0: x0 - 6, x1: x1 + 6, y0: y0 - 6, y1: y1 + 6 }; }
    if (f.st === 'DOWN' || f.st === 'PINNED' || (f.st === 'HITSTUN' && f.hsKind === 'lie')) return { x0: f.x - h * .48, x1: f.x + h * .48, y0: f.y - 24, y1: f.y };
    if (f.st === 'DODGE') return { x0: f.x - w, x1: f.x + w, y0: f.y - h * .55, y1: f.y };
    if (f.st === 'PERCH' || f.st === 'CLIMB') return { x0: f.x - w, x1: f.x + w, y0: f.y - h * .8, y1: f.y + 6 };
    if (f.st === 'SEATED') return { x0: f.x - w, x1: f.x + w, y0: f.y - h * .5, y1: f.y + 28 };
    if (f.st === 'ATTACK' && f.atk && f.atk.def.id === 'slideKick') return { x0: f.x - 30, x1: f.x + 30, y0: f.y - 36, y1: f.y };
    return { x0: f.x - w, x1: f.x + w, y0: f.y - h * .95, y1: f.y };
  }
  hitbox(f) {
    const a = f.atk;
    if (!a) return null;
    const d = a.def, s = f.look.scale || 1, k = f.dims.reach / 35;
    if (d.nohit || a.t < d.startup || a.t > d.startup + d.active) return null;
    const reach = d.reach * (.4 + .6 * k), front = f.x + f.face * reach, back = f.x - f.face * (d.air ? 12 : 4), wd = d.wide || 0;   // (바디 스플래시: wider)
    return { x0: Math.min(front, back) - wd, x1: Math.max(front, back) + wd, y0: f.y - d.high * s, y1: f.y - d.low * s };
  }
  update() {
    const m = this.m;
    for (const a of m.fighters) {
      if (!a.atk || a.link || !a.alive) continue;
      const hb = this.hitbox(a);
      if (!hb) continue;
      const d = a.atk.def;
      for (const v of m.fighters) {
        if (!a.atk || a.atk.def !== d) break;
        if (!a.isFoe(v) || !v.alive || a.atk.hit.has(v)) continue;
        const sd = STATES[v.st];
        const floorHit = d.ground && (v.st === 'DOWN' || v.st === 'PINNED') && v.downClock !== undefined && !(v.rag && !v.rag.ground) && (d.dive || v.protect <= 0);
        const risingHit = d.dive && v.st === 'GET_UP';
        const helpOut = (v.st === 'GRAB' || v.st === 'PIN') && !(v.link && v.link.kind === 'move' && v.link.committed);
        if (!sd.hit && !floorHit && !risingHit && !helpOut) continue;
        if (d.floorOnly && !floorHit) continue;
        if (v.st === 'HITSTUN' && v.hsKind === 'lie' && !d.ground && !d.lowHit && !d.air) continue;
        // a flying body can be juggled only twice, and not at all once it lies on the mat
        if (v.st === 'HITSTUN' && v.hsKind === 'launch' && ((v.juggle || 0) >= 2 || (v.rag && v.rag.ground && !d.ground))) continue;
        // the wave match's flood: the crates and the water lie in front of the ring, not level with it. Nobody out there reaches
        // anybody on the mat, nor the other way (only by the aprons, on the way in or out) (2026-12-05: from the crates one could
        // punch 쇄파 in the ring, and he could not answer)
        if (this.m.arena.flooded && (a.side === 'in') !== (v.side === 'in') && !a.fsm.is(...WAY_IN) && !v.fsm.is(...WAY_IN)) continue;
        const b = this.hurtbox(v);
        if (hb.x1 < b.x0 || hb.x0 > b.x1 || hb.y1 < b.y0 || hb.y0 > b.y1) continue;
        a.atk.hit.add(v);
        this.resolve(a, v, d, clamp((Math.max(hb.x0, b.x0) + Math.min(hb.x1, b.x1)) / 2, b.x0, b.x1), clamp((Math.max(hb.y0, b.y0) + Math.min(hb.y1, b.y1)) / 2, b.y0, b.y1));
      }
    }
  }
  resolve(a, v, d, hx, hy) {
    const m = this.m, dir = sgn(v.x - a.x) || a.face, facing = v.face === -dir;
    const chainK = a.atk && a.atk.chain != null && a.atk.chain >= 0 && a.char.chainStunK || 1;   // char.chainStunK: the stun of his J strikes (고동 .75, 2026-12-06)
    if (v.abyss) return 'inv';   // under the ring (심해 낙하) until the floor closes
    if (v.unstoppable) { m.emit('immune', { a, v, unstoppable: 1 }); return 'inv'; }   // 고동's 염경일격: no blow, dive or catch stops it
    if (v.inv > 0 && !d.dive) { m.emit('immune', { a, v }); return 'inv'; }
    if (v.st === 'ROPE_HUNG' && d.overRope && m.aux.hungCounter(v, a)) return 'counter';   // L just before the 로프 드롭킥 landed
    if (v.st === 'DODGE' && v.invDodge) {
      const tech = v.char.style === 'tech';
      if (d.chair && a.prop && v.t <= B.counterWindow * 1.4 && (facing || v.dodge.back) && m.phase === 'fight') { m.props.snatch(v, a); return 'counter'; }
      if ((facing || v.dodge.back) && m.combo.strikeCounter(v, a, d)) return 'counter';   // with energy: the counter for this kind of blow
      if (v.t <= B.counterWindow * (tech ? 1.25 : 1) && v.counterCd <= 0 && !d.air && !d.dive && (!d.run || tech) && (facing || v.dodge.back) && !v.dodge.dir && m.phase === 'fight') { if (m.grapple.startCounter(v, a)) return 'counter'; }
      if (!v.dodge.dodged) { v.dodge.dodged = true; this.addFin(v, 2.5); m.emit('dodge', { f: v, a }); }
      return 'dodge';
    }
    if (d.chair) return this.chairHit(a, v, d, dir, facing, hx, hy);
    if (d.auxGrab) return m.aux.grabHit(a, v, d, dir, facing, hx, hy) || 'pass';   // 반동 작살 · 역습 커터 · 파도 굴리기: a move, not a blow
    if (d.air && m.grapple.airCatch(a, v, d)) return 'counter';   // a boss catches the jumping attack: 공중 낚아채기
    if (d.run && v.studied && readRun(m, a, v, d)) return 'counter';   // 버릇 연구: the running attack he studied, met as his counter
    if (d.run && bossReadsRun(m, a, v, d, facing)) return 'counter';   // a strong boss who has seen it run at him before
    const boost = a.atk ? a.atk.boost : 1;
    if (v.st === 'FINISHER' && v.finPhase?.stage === 'stance' && (!v.finPhase.locked || v.finPhase.target === a) && facing && !d.air && a.ground) { m.finisher.connect(v, a, v.finPhase.F, false); return 'stance'; }
    if (d.shove && v.st === 'GUARD') {
      a.atk.connected = true;
      v.stun -= 22; v.regenDelay = B.stunRegenDelay; if (v.breakGuard > 0) v.stun = Math.max(1, v.stun);
      m.hitstop(.07);
      m.emit('guardBreak', { a, v, shove: true });
      if (v.stun <= 0) m.stun.breakStun(v, a, dir * 140, -120, dir); else { this.stagger(v, B.guardBreakStagger * .8, a); v.vx = dir * 120; }
      return 'crush';
    }
    // guard
    if (v.st === 'GUARD' && facing && !d.unblock && !d.floorOnly) {
      // (a computer with char.ai.chainCounter 0, 고동: a J strike is only blocked, never parried back: 2026-12-06)
      const noParry = v.ai && v.char.ai && v.char.ai.chainCounter === 0 && a.atk.chain != null && a.atk.chain >= 0;
      if (v.guardT <= B.perfectGuard && (!d.dive || d.topStand) && !noParry) {
        a.atk.connected = false;
        this.addFin(v, B.finPerfect); v.perfects++;
        if (d.run || d.air) this.launch(a, -dir * 190, -130, dir * 4, null);
        else { a.hs = .44; a.hsKind = 'stand'; a.set('HITSTUN', { force: true, clip: 'hitHeavy' }); a.vx = -dir * 90; }
        m.hitstop(.11); m.emit('parry', { a, v, x: hx, y: hy });
        return 'parry';
      }
      const chip = Math.max(0, d.hp * B.guardHp * a.stats.atk), st = d.stun * B.guardStun * boost * (d.lv >= 3 ? 1.25 : 1) * (a.stats.brk || 1) * chainK;
      this.damage(v, Math.min(chip, Math.max(0, v.hp - B.chipMin)), 0, a, { chip: true });
      v.stun -= st; v.regenDelay = B.stunRegenDelay;
      a.atk.connected = true; a.atk.blocked = true;
      v.vx = dir * d.kb * B.guardPush * .6 / v.stats.kbr; a.vx -= dir * 26;
      m.hitstop(d.stop * .6);
      m.emit('block', { a, v, d, x: hx, y: hy });
      if (v.stun <= 0) { v.stun = v.maxStun * .3; this.stagger(v, B.guardBreakStagger, a); m.emit('guardBreak', { a, v }); }   // a broken guard staggers (2026-11-30: not a strong down)
      else m.anim.kick(v, 'guardHit', .2);
      return 'block';
    }
    if (v.st === 'DOWN' && m.combo.stompCounter(v, a, d)) return 'counter';   // L as the foot comes down, with energy
    // hit
    const counterHit = (v.st === 'ATTACK' || v.st === 'AIR_ATTACK' || v.st === 'TAUNT' || v.st === 'FINISHER') && !(v.atk && v.atk.t > v.atk.def.startup + v.atk.def.active);
    if (v.combo.t <= 0) v.combo.n = 0;
    v.combo.n++; v.combo.t = B.comboWindow; v.combo.by = a;
    // Long strings lose health damage fast but keep most of their stun damage: the stun gauge is the road to a grab.
    const scale = Math.max(B.comboMin, 1 - B.comboStep * (v.combo.n - 1)), stunScale = Math.max(.72, 1 - .035 * (v.combo.n - 1));
    // the same strike again does less, except the basics: the J chain, the running and jumping attacks, the ground
    // attack and the shove are how a match is fought (2026-12-03). They still count for the repeat recovery and the crowd.
    const worn = this.stale(a, d.id), stale = this.basic(a, d) ? 1 : worn;
    if (stale < 1) m.emit('stale', { f: a, k: stale, id: d.id });
    const down = v.st === 'DOWN' || v.st === 'PINNED';
    const k = stale * (counterHit ? B.counterHit : 1) * (down && !d.dive ? .85 : 1);
    const hpBoost = d.dive ? B.diveHp * Math.min(B.diveHpCap, (a.atk?.outDive ? B.diveOutHp : 1) * (down ? B.diveDownHp : 1) * boost) : boost;
    // A normal dive trades health damage for stun compared with a same-level strike.
    const peer = d.dive && !a.atk?.highDive ? [ATTACKS[a.char.air], ATTACKS[a.char.run]].find(hit => hit?.lv === d.lv) || ATTACKS.dropkick : d;
    const dm = d.dive ? diveHitMul(a, v, d) : null;   // a dive's own trait: the splash by weight, the diving kick on a foe getting up
    const hp = peer.hp * a.stats.atk * scale * k * hpBoost * (dm ? dm.hp : 1), st = d.stun * B.strikeStun * (.5 + .5 * a.stats.atk) * stunScale * k * boost * (a.stats.brk || 1) * (dm ? dm.st : 1) * chainK;
    a.atk.connected = true; a.atk.hitVictim = v; a.hitsLanded++; v.combo.dmg += hp;
    a.atk.brace = !!d.run && braces(v);
    // super armour
    const armored = v.atk && v.atk.def.armor && v.atk.t < v.atk.def.startup + v.atk.def.active && d.lv <= v.atk.def.armor * 2 && !d.run && !d.air;
    const finArmor = v.st === 'FINISHER' && v.finPhase && v.finPhase.armor && d.lv < 4;
    const crit = this.rollCrit(a);
    this.damage(v, (armored || finArmor ? hp * .8 : hp) * (crit ? B.critMul : 1) * (a.atk.brace ? B.runBraceHp : 1), st * (armored ? .7 : 1) * (crit ? B.critStun : 1) + (crit ? v.maxStun * B.critStunFlat : 0), a, { def: d });
    if (crit) m.emit('crit', { a, v, x: v.x, y: v.y - 64, hit: d });
    this.addFin(a, B.finHit + d.hp * .35);
    if (counterHit) this.addFin(a, 2);
    m.addHype((d.lv >= 3 ? 1.6 : .5) * worn);   // the crowd tires of the same thing either way
    m.hitstop(d.stop * (counterHit ? 1.3 : 1));
    m.emit('hit', { a, v, d, x: hx, y: hy, dir, counterHit, hp, combo: v.combo.n, armored: armored || finArmor });
    if (v.st === 'KO') return 'ko';
    if (this.hitRopeRecovery(v, a)) return 'hit';
    if (d.pinFollow) a.pinFollow = { v, t: 0, bonus: d.pinFollow };   // the crossbody's and the moonsault's pin (Dives.pinFollowTick)
    // break someone else's grapple or pin
    if (v.link && v.link.kind !== 'move') m.grapple.breakLink(v.link, 'hit');
    if (v.link && v.link.kind === 'move' && v.link.a === v && !v.link.committed) m.wrestle.cancel(v.link, 'hit');
    if (v.st === 'PIN') m.breakPin('hit');
    if ((armored || finArmor) && v.stun > 0) { v.hitShake = .12; v.flash = .08; return 'hit'; }
    if (v.st === 'DOWN' || v.st === 'PINNED') {
      if (v.st === 'DOWN' && v.stun <= 0 && st > 0 && !v.strongDown) m.stun.breakStun(v, a, dir * 80 / v.stats.kbr, -80, dir);
      v.hitShake = .14; v.flash = .1; if (d.quake || d.dive) { v.vx = 0; } m.anim.kickBody(v, dir); return 'hit';
    }
    if (v.stun <= 0) { m.stun.breakStun(v, a, dir * Math.max(120, d.kb * 1.05) / v.stats.kbr, -Math.max(130, d.up || 0), dir); return 'hit'; }
    if (d.toRopes && diveToRopes(m, a, v, d, dir)) { v.hitShake = .14; v.flash = .1; return 'hit'; }   // 미사일 드롭킥: into the far ropes and back
    if (d.floorDown && diveFloor(m, a, v, d, dir)) { v.hitShake = .14; v.flash = .1; return 'hit'; }   // 플라잉 크로스바디: down under it, the pin to follow
    this.react(a, v, d, dir, counterHit);
    return 'hit';
  }
  // A swung chair: a perfect guard knocks it out of the hands, a guard eats a lot of stun, anything else is down at once.
  chairHit(a, v, d, dir, facing, hx, hy) {
    const m = this.m, P = a.prop;
    a.atk.connected = true;
    if (P) P.dent = Math.min(3, P.dent + 1);
    if (v.st === 'GUARD' && facing && v.guardT <= B.perfectGuard) {
      m.props.drop(a, 'parry', -dir); this.stagger(a, .7, v); this.addFin(v, B.finPerfect); v.perfects++;
      m.hitstop(.12); m.emit('parry', { a, v, x: hx, y: hy }); m.emit('chairParry', { a, v });
      if (P && P.uses <= 0) m.props.breakProp(P);
      return 'parry';
    }
    if (v.st === 'GUARD' && facing) {
      v.stun -= v.maxStun * .5; v.regenDelay = B.stunRegenDelay; this.damage(v, 2, 0, a, { chip: true });
      m.hitstop(.12); m.emit('chairHit', { a, v, p: P, guarded: true, x: hx, y: hy });
      if (v.stun <= 0) { v.stun = v.maxStun * .25; this.stagger(v, B.guardBreakStagger, a); m.emit('guardBreak', { a, v }); } else { v.vx = dir * 160; m.anim.kick(v, 'guardHit', .25); }
      if (P) { P.swung = false; if (P.uses <= 0) m.props.breakProp(P); else if (!P.keep) { m.props.release(P, -dir * 90, -180); P.x = hx; P.y = hy - 10; } }
      return 'block';
    }
    if (P && P.owned && v.st !== 'DOWN') P.uses--;
    const K = propKind(P), crit = this.rollCrit(a), hp = d.hp * K.hp * a.stats.atk * (v.st === 'DOWN' ? .7 : 1) * (crit ? B.critMul : 1);
    a.hitsLanded++;
    this.damage(v, hp, (crit ? v.maxStun * B.critStunFlat : 0) + v.maxStun * K.stun, a, { def: d });
    if (crit) m.emit('crit', { a, v, x: v.x, y: v.y - 30, hit: d });
    this.addFin(a, 8); m.addHype(9); m.hitstop(d.stop);
    m.emit('hit', { a, v, d, x: hx, y: hy, dir, counterHit: false, hp, combo: 1 });
    m.emit('chairHit', { a, v, p: P, x: hx, y: hy });
    if (P) { P.swung = false; if (P.uses <= 0) m.props.breakProp(P); else if (!P.keep) { m.props.release(P, -dir * 70, -200); P.x = hx; P.y = hy - 10; } }
    if (v.st === 'KO' || !v.alive) return 'ko';
    if (this.hitRopeRecovery(v, a)) return 'hit';
    if (v.link && v.link.kind !== 'move') m.grapple.breakLink(v.link, 'hit');
    if (v.link && v.link.kind === 'move' && v.link.a === v && !v.link.committed) m.wrestle.cancel(v.link, 'hit');
    if (v.st === 'PIN') m.breakPin('hit');
    if (v.st === 'DOWN' || v.st === 'PINNED') { v.hitShake = .2; v.flash = .12; v.downClock = Math.max(0, (v.downClock || 0) - .4); m.anim.kickBody(v, dir); return 'hit'; }
    if (v.chairImm > 0) { v.hs = .45; v.hsKind = 'stand'; v.set('HITSTUN', { force: true, clip: 'hitHeavy' }); v.vx = dir * 140; m.emit('chairShrug', { v }); return 'hit'; }
    if (K.push) { if (v.stun <= 0) { m.stun.breakStun(v, a, dir * 160 / v.stats.kbr, -100, dir); return 'hit'; } v.hs = .5; v.hsKind = 'stand'; v.set('HITSTUN', { force: true, clip: 'hitHeavy' }); v.vx = dir * B.trashPush / v.stats.kbr; m.emit('trashShove', { a, v }); return 'hit'; }   // a trash can: a shove and a dent in the gauge
    m.stun.chairDown(v, a, dir);
    return 'hit';
  }
  react(a, v, d, dir, counterHit) {
    const kb = d.kb / v.stats.kbr * (100 / (60 + v.stats.weight * .4)), m = this.m;
    v.flash = .1; v.hitShake = .12 + d.lv * .03; v.expr = 'hurt'; v.exprT = .5;
    const onPerch = v.st === 'PERCH' || v.st === 'CLIMB' || v.st === 'APRON' || v.st === 'SEATED';
    if (v.st === 'LADDER' || v.st === 'CAGE_CLIMB') { m.special.struck(v, a, d, dir); return; }   // up the ladder: a step down; low or on the cage: off
    if (v.st === 'CASE_HANG') { m.special.dropHang(v, a); return; }
    if (v.st === 'SEATED') { const o0 = v.seat ? v.seat.face : (v.x < v.arena.mid ? -1 : 1), out = m.rules.cage ? -o0 : o0; v.seat = null; v.seatOver = !m.rules.cage; this.launch(v, out * 170, -120, out * 3, a); m.emit('seatKnock', { a, v }); return; }
    if (v.st === 'ROPE_HUNG') {   // hung on the rope: a strike shakes them where they are; the rope dropkick takes them over the top
      const out = v.ropeHung ? v.ropeHung.dir : (v.x < v.arena.mid ? -1 : 1);
      if (d.overRope) { const cage = !!m.rules.cage; v.seatOver = !cage; this.launch(v, out * 230, -230, out * 4, a); m.emit('ropeDropkickHit', { a, v, over: !cage }); return; }
      m.arena.press(out < 0 ? 'L' : 'R', 16); return;
    }
    if (v.st === 'APRON') { v.side = 'out'; this.launch(v, (v.x < v.arena.mid ? -1 : 1) * 120, -60, dir * 2, a); return; }
    if (v.rag && v.st === 'HITSTUN') { v.juggle = (v.juggle || 0) + 1; const k = .55 / v.juggle; v.rag.kick(dir * kb * k, -(d.up || 90) * k, dir * 2); return; }
    if (d.run && a.atk && a.atk.brace) {   // 고동 · 심연: a running attack rocks him back, and the runner bounces off
      v.hs = B.runBraceHs; v.hsKind = 'stand'; v.set('HITSTUN', { force: v.st === 'HITSTUN', clip: 'hitHeavy' }); v.vx = dir * kb * .35;
      if (a.alive && a.st !== 'KO' && a.ground) { a.dash = false; a.running = false; a.hs = B.runBraceBounce; a.hsKind = 'stand'; a.set('HITSTUN', { force: true, clip: 'hitHeavy' }); a.vx = -dir * 150; }
      m.emit('runBrace', { a, v, x: v.x, y: v.y - 60 });
      return;
    }
    if (d.lv >= 4 || !v.ground || onPerch || v.combo.n >= B.comboBreak) {
      this.launch(v, dir * kb * (onPerch ? .9 : 1), -(d.up || 90) / Math.sqrt(v.stats.kbr), dir * (d.up > 180 ? 5.5 : 3.2), a);
      if (v.combo.n >= B.comboBreak) { v.inv = .55; v.combo.n = 0; }
      return;
    }
    v.hs = d.hs * B.hitstunScale * (counterHit ? 1.2 : 1) * Math.max(.72, 1 - (v.combo.n - 1) * .05);
    v.hsKind = 'stand';
    const front = v.face === -dir;
    const clipN = d.lv >= 3 ? 'hitHeavy' : d.lowHit ? 'hitLow' : front ? 'hitF' : 'hitB';
    v.set('HITSTUN', { force: v.st === 'HITSTUN', clip: clipN });
    v.vx = dir * kb; v.face = v.combo.n > 1 || front ? v.face : v.face;
    void m;
  }
  launch(v, vx, vy, spin, a) {
    if (v.st === 'KO' || !v.alive || v.unstoppable) return;
    v.hsKind = 'launch'; v.hs = 9; v.juggle = 0;
    v.set('HITSTUN', { force: true, clip: 'limpAir' });
    // in elimination matches an exhausted body by the ropes goes over the top
    // a big blow against somebody leaning on the ropes can send them over the top
    const ar = this.m.arena, nr = ar.nearRope(v.x), outward = ar.hasRing && v.side === 'in' && Math.sign(vx) === nr.dir;
    const spent = v.hp <= 0 && this.m.rules.ringOut === 'elim' && nr.dist < 46 && outward && Math.abs(vx) > 90;
    const elim = this.m.rules.ringOut === 'elim';
    const over = !this.m.rules.cage && (v.seatOver || spent || (outward && nr.dist < (elim ? 52 : 34) && Math.abs(vx) > (elim ? 120 : 150) && this.m.rng.chance((elim ? .4 : .25) + (1 - v.hp / v.maxHp) * .5)));
    v.ragdoll(vx, over ? Math.min(vy, -240) : vy, spin, over);
    v.seatOver = false;
    v.wallHit = false;
    v.expr = 'hurt'; v.exprT = 1;
    if (a) v.lastHitBy = a;
  }
  // Used by shockwaves, bursts and thrown bodies.
  knock(v, vx, vy, stun, a, hp = 0) {
    if (!v.alive || v.inv > 0 || v.link || v.unstoppable) return;
    this.damage(v, hp, stun, a, {});
    if (v.st === 'KO' || this.hitRopeRecovery(v, a)) return;
    if (v.stun <= 0) { this.m.stun.breakStun(v, a, vx, vy, sgn(vx)); return; }
    this.launch(v, vx / Math.sqrt(v.stats.kbr), vy, sgn(vx) * 3, a);
  }
  stunOnly(v, stun, a) {
    if (v.ropeRecovery) { this.damage(v, 0, stun, a, {}); this.hitRopeRecovery(v, a); return; }
    v.stun -= stun; if (v.breakGuard > 0) v.stun = Math.max(1, v.stun); v.regenDelay = B.stunRegenDelay;
    if (v.stun <= 0) this.m.stun.breakStun(v, a, 0, -120, 1);
    else { v.hs = .22; v.hsKind = 'stand'; v.set('HITSTUN', { force: true, clip: 'hitLow' }); }
  }
  hitRopeRecovery(v, a) {
    if (!v.ropeRecovery) return false;
    v.flash = .10; v.hitShake = .16; v.expr = 'hurt'; v.exprT = .5;
    this.m.arena.press(v.x < this.m.arena.mid ? 'L' : 'R', 14);
    if (v.stun <= 0) dropFromTopRope(v, a);
    return true;
  }
  stagger(v, t, a) { if (v.unstoppable) return; v.hs = t; v.set('STAGGER', { force: true }); v.vx *= .3; v.expr = 'dizzy'; v.exprT = t; if (a) v.lastHitBy = a; this.m.emit('stagger', { f: v }); }
  // a basic strike: no damage cut for repeats (dives, chair shots and the situational attacks still wear out)
  basic(a, d) {
    if (!d || d.dive || d.chair || d.overRope) return false;
    if (d.shove) return true;
    const c = a.char || {};
    return (a.chain || c.chain || []).includes(d.id) || d.id === c.run || d.id === c.air || d.id === (c.ground || 'stomp');
  }
  stale(a, id) {
    const n = a.staleList.filter(x => x === id).length;
    a.staleList.push(id);
    if (a.staleList.length > B.staleMemory) a.staleList.shift();
    return Math.max(B.staleMin, 1 - Math.max(0, n - 1) * B.staleStep);
  }
  // a critical hit: the attacker's chance (stats.crit, else B.critBase), drawn from the match's random stream
  rollCrit(a) { if (!a || !a.alive) return false; const p = a.stats.crit != null ? a.stats.crit : B.critBase; return p > 0 && this.m.rng.next() < p; }
  damage(v, hp, stun, a, o = {}) {
    if (!v.alive) return;
    if (!Number.isFinite(hp) || !Number.isFinite(stun)) {   // a broken number never reaches the HP (it would stay broken for good)
      this.m.emit('fault', { f: v, why: 'damage', info: { hp, stun, by: a && a.charId } });
      if (!Number.isFinite(hp)) hp = 0;
      if (!Number.isFinite(stun)) stun = 0;
    }
    if (v.char && v.char.ow && !(v.oceanOff > 0) && !o.pierce) { hp *= B.oceanHp; stun *= B.oceanStun; }   // 대양의 가호 (역조's moves go through it)
    const real = Math.min(v.hp, hp);
    v.hp = Math.max(0, v.hp - hp); v.dmgTaken += real;
    if (real > 0) { const L = v.dmgLog || (v.dmgLog = []), t = this.m.time; L.push(t, real); while (L.length && t - L[0] > 6) L.splice(0, 2); }
    if (a) { a.dmgDealt += real; v.lastHitBy = a; }
    if (stun > 0) { v.stun -= stun; if (!v.ropeRecovery && v.breakGuard > 0 && v.stun < 1) v.stun = 1; }
    if (stun > 0 || real > 0) v.regenDelay = Math.max(v.regenDelay || 0, B.stunRegenDelay);   // any damage stops the gauge from coming back for a while
    if (real > 0) this.addFin(v, real * B.finTaken);
    if (v.hp <= 0 && !o.noKO) this.m.onZeroHp(v, a);
  }
}
