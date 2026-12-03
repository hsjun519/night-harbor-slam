// The corner dives, each its own (2026-12-03, second list). The flags live on the ATTACKS entries (data/balance.js):
//   미사일 드롭킥   fast: the quickest, longest flight; toRopes: a foe on their feet goes back into the far ropes and comes
//                  back off them (WHIPPED), there to be caught
//   플라잉 크로스바디 floorDown: a foe on their feet goes down under it, a short down of its own (diveFloor); pinFollow: a
//                  quick pin follows where pins count; heavyCatch: somebody that much heavier catches it and slams back
//                  (GrappleSystem.airCatch)
//   다이빙 엘보     steer: A/D in the air; missRec: up quickly after a miss
//   바디 스플래시   wide: a wider landing, several at once; weightHp: the heavier, the harder; missRec: long down after a miss
//   문설트         track: follows a foe rolling away; pinFollow: a strong pin after it
//   다이빙 킥       rising: a big hit on a foe getting up
//   다이빙 헤드벗   selfHp: costs the one diving a little health (more on a miss); the most stun of any dive
//   낙하 방석       its quake, as before
import { clamp, sgn } from '../core/util.js';

// in the air (CharacterController AIR_ATTACK): the elbow steered, the moonsault after a foe that rolls
export function diveSteer(f, a, I, dt) {
  const d = a.def;
  if (d.steer && Math.abs(I.mx) > .3) f.vx = clamp(f.vx + sgn(I.mx) * d.steer * dt, -360, 360);
  if (d.track) {
    const t = f.nearestFoe(280, o => o.side === f.side && (o.st === 'DOWN' || o.st === 'GET_UP' || (o.st === 'HITSTUN' && o.hsKind === 'lie')));
    if (t) { const want = clamp((t.x - f.x) / .3, -360, 360); f.vx += clamp(want - f.vx, -d.track * dt, d.track * dt); }
  }
}
// what the dive's own trait does to the blow (CombatSystem.resolve)
export function diveHitMul(a, v, d) {
  let hp = 1, st = 1;
  if (d.weightHp) hp *= clamp(a.stats.weight / 100, .8, 1.4);
  if (d.rising && v.st === 'GET_UP') { hp *= d.rising; st *= d.rising * .9; }
  return { hp, st };
}
// after it lands: the missile dropkick sends a foe on their feet into the far ropes (true: that is their reaction)
export function diveToRopes(m, a, v, d, dir) {
  const ar = m.arena;
  if (!d.toRopes || !ar.hasRing || v.side !== 'in' || a.side !== 'in' || !v.alive || v.link || v.st === 'KO' || v.st === 'DOWN' || v.st === 'PINNED') return false;
  const rope = dir < 0 ? ar.ropeL : ar.ropeR, sp = d.toRopes;
  v.dropRag(); v.atk = null; v.face = dir; v.ground = true; v.y = ar.matY;
  v.whip = { dir, t: 0, speed: sp, back: false, lean: 0, by: a, outMax: Math.max(1.2, Math.abs(rope - v.x) / sp + .3), max: Math.max(.85, Math.abs(rope - a.x) / 262 + .25) };
  if (!v.set('WHIPPED', { force: true }) || v.st !== 'WHIPPED') { v.whip = null; return false; }
  v.vx = dir * sp;
  m.emit('diveToRopes', { a, v });
  return true;
}
// the crossbody on a foe on their feet: down under the one diving, a short down of its own as a chair's (the stun gauge is
// not what dropped them and the down count stays), there to be pinned (pinFollowTick) or followed up
export function diveFloor(m, a, v, d, dir) {
  if (!d.floorDown || !v.alive || v.side !== 'in' || a.side !== 'in' || v.link || v.st === 'KO' || v.st === 'DOWN' || v.st === 'PINNED') return false;
  v.downTime = d.floorDown; v.downClock = 0; v.postMove = false; v.strongDown = false; v.stun = Math.max(v.stun, 1);
  v.dropRag(); v.atk = null; v.lieClip = 'downSup'; v.set('DOWN', { force: true });
  if (v.st !== 'DOWN') return false;
  m.anim.freezeBlend(v, .16);   // flat on their back where they stood: no ragdoll rolling them out from under it
  v.vx = dir * 40; v.ground = true; v.y = m.arena.ground(v.x, v.y, v.side);
  v.wallHit = false; v.grabImm = 0; v.combo.n = 0;
  m.emit('down', { f: v, a, n: v.downs, quiet: true });
  return true;
}
// landing (CharacterController.landAttack): how long down after a miss, and what the headbutt costs
export function diveLand(f, d, ok) {
  if (d.selfHp && f.alive) f.match.combat.damage(f, Math.min(Math.max(0, f.hp - 1), f.maxHp * d.selfHp * (ok ? 1 : 1.6)), 0, null, { src: 'self' });
  return ok ? .62 : d.missRec || (d.dive || d.crash ? 1.5 : 1.1);
}
// the crossbody's and the moonsault's pin: once the foe lies still, at once (MatchManager.update)
export function pinFollowTick(m, f, dt) {
  const P = f.pinFollow, v = P.v;
  P.t += dt;
  if (P.t > 1.5 || !m.rules.pin || m.pin || m.phase !== 'fight' || !f.alive || !v.alive || f.side !== 'in' || v.side !== 'in' || f.link || v.link || (m.mode === 'tag' && (!v.legal || !f.legal))) { f.pinFollow = null; return; }
  if (v.st === 'DOWN' && !v.rag && Math.abs(v.x - f.x) < 96 && f.fsm.is('HITSTUN', 'IDLE', 'MOVE', 'GET_UP')) {
    f.pinFollow = null;
    m.startPin(f, v, { follow: true, quick: true, bonus: P.bonus });
    if (m.pin && m.pin.a === f) m.emit('divePin', { a: f, v });
  }
}
