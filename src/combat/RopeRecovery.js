import { BALANCE as B } from '../data/balance.js';
import { MASH_KEYS } from './Mash.js';

export function catchTopRope(f) {
  const { arena, match } = f;
  f.x = f.x < arena.mid ? arena.ropeL - 9 : arena.ropeR + 9;
  f.dropRag(); f.side = 'out'; f.ropeChance = 0; f.hangRoll = false;
  f.stun = Math.max(f.stun, f.maxStun * B.hangStunFloor);
  f.clearBuf();
  f.set('HANG', { force: true });
  f.ropeRecovery = { key: match.rng.pick(MASH_KEYS), keyAt: 0, progress: 0, paidAt: null };
  match.emit('hang', { f });
}

export function recoverOnRope(f, input) {
  const R = f.ropeRecovery, m = f.match;
  if (R.paidAt === null && f.t >= B.hangTime) { dropFromTopRope(f); return false; }
  if (R.paidAt === null && input.fin) {
    if (f.fin >= B.hangEnergyCost) {
      f.fin -= B.hangEnergyCost;
      R.paidAt = f.t;
      m.emit('hangEnergy', { f });
    } else m.emit('deny', { f, why: `에너지 ${B.hangEnergyCost} 필요` });
  }
  if (R.paidAt !== null) return f.t - R.paidAt >= B.hangEnergyTime - B.ringEnterTime;
  if (f.t - R.keyAt >= B.hangKeyInterval && R.progress < B.hangMashTarget) {
    R.key = m.rng.pick(MASH_KEYS.filter(key => key !== R.key));
    R.keyAt = f.t;
  }
  if (R.progress < B.hangMashTarget && input[R.key] && !MASH_KEYS.some(key => key !== R.key && input[key])) R.progress++;
  return R.progress >= B.hangMashTarget && f.t >= B.hangMashTime - B.ringEnterTime;
}

export function dropFromTopRope(f, a) {
  const { arena, match } = f, left = f.x < arena.mid;
  f.x = left ? arena.ropeL - 9 : arena.ropeR + 9;
  f.y = Math.max(f.y, arena.matY + 5);
  f.side = 'out'; f.ground = false;
  f.vx = left ? -105 : 105; f.vy = 20;
  f.enter = null; f.clearBuf();
  f.set('FALL', { force: true });
  if (a) {
    f.stun = 0; f.downs++; f.lastHitBy = a;
    match.combat.addFin(a, 5);
    match.hitstop(.12);
  }
  match.emit('hangFail', { f, a });
}
