// 버릇 연구 in the match (2026-12-03). The rival studied the move you lean on (entrant.studied: a key from data/habits.js)
// and now and then answers it — like a boss's 공중 낚아채기, but only that one move, at most B.habitMax times a match and
// B.habitGap s apart, so it is a warning to vary, not a wall:
//   air:<id>   the jumping attack is caught in the air        (GrappleSystem.airCatch, B.habitAir)
//   run:<id>   the running attack turns into his counter      (CombatSystem.resolve -> readRun, B.habitRun)
//   dive:<id>  down when the dive starts, he gets up in time  (CharacterController.startAttack, B.habitDive)
//   a move / fin:<id>  reversed more often                    (AIController.grabbed x B.habitRev; WrestlingMoveSystem.reverse marks it)
// Each answer emits 'habitRead' { f: the reader, a: the one read, key, kind, name, n } and counts in the summary (reads / readBy).
import { BALANCE as B } from '../data/balance.js';
import { habitName, readsBlow } from '../data/habits.js';
import { sgn } from '../core/util.js';

export function habitReady(m, v) {
  return !!(m && v && v.studied && v.ai && v.ctrl !== 'dummy' && v.alive && m.phase === 'fight' && (v.habitReads || 0) < B.habitMax && m.time - (v.habitAt != null ? v.habitAt : -99) >= B.habitGap);
}
export function habitMark(m, v, a, kind) {
  v.habitReads = (v.habitReads || 0) + 1; v.habitAt = m.time;
  if (a) a.readBy = (a.readBy || 0) + 1;
  m.emit('habitRead', { f: v, a, key: v.studied, kind, name: habitName(v.studied), n: v.habitReads });
}
// the running attack he studied: met as his counter when he stands facing it and could act
export function readRun(m, a, v, d) {
  if (!d.run || !readsBlow(v.studied, d) || !habitReady(m, v) || !v.isFoe(a)) return false;
  if (!v.ground || !v.fsm.is('IDLE', 'MOVE', 'GUARD', 'TAUNT') || v.side !== a.side || sgn(a.x - v.x) !== v.face || v.counterCd > 0 || v.link || a.link) return false;
  if (!m.rng.chance(B.habitRun)) return false;
  if (!m.grapple.startCounter(v, a)) return false;
  habitMark(m, v, a, 'run');
  return true;
}
