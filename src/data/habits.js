// 버릇 연구 (2026-12-03): what a wrestler leans on, as keys a match counts and a rival can read.
//   air:<attack id>   jumping attacks (tries)           run:<attack id>   running attacks (tries)
//   dive:<attack id>  dives from the corner (tries)     <move id>         a grapple move (landed)
//   fin:<finisher id> the finisher (landed)          aux:<attack id>   a 보조 기술's flight: 반동 작살, 역습 커터, 파도 굴리기 (tries)
// CharacterController.startAttack counts the tries (f.habitTries); WrestlingMoveSystem counts landed moves (f.moveUses).
import { ATTACKS } from './balance.js';
import { MOVES, FINISHERS } from './moves.js';

export function habitKind(k) {
  const s = String(k || '');
  if (s.startsWith('fin:')) return 'fin';
  if (s.startsWith('air:')) return 'air';
  if (s.startsWith('run:')) return 'run';
  if (s.startsWith('dive:')) return 'dive';
  if (s.startsWith('aux:')) return 'aux';
  return MOVES[s] ? 'move' : null;
}
export function habitName(k) {
  const s = String(k || ''), i = s.indexOf(':'), id = i >= 0 ? s.slice(i + 1) : s, kind = habitKind(s);
  if (kind === 'fin') return FINISHERS[id] ? FINISHERS[id].name : null;
  if (kind === 'move') return MOVES[id] ? MOVES[id].name : null;
  return kind && ATTACKS[id] ? ATTACKS[id].name : null;
}
// the key a started attack counts under, or null (the rope dropkick and chair swings are not habits)
export function attackHabit(def) {
  if (!def || !def.id || def.overRope || def.chair) return null;
  if (def.auxGrab) return 'aux:' + def.id;
  return def.dive ? 'dive:' + def.id : def.air ? 'air:' + def.id : def.run ? 'run:' + def.id : null;
}
// does the one who studied `k` read this blow (an attack def) or this move (a link: L.move, L.fin)?
export function readsBlow(k, def) { return !!k && !!def && attackHabit(def) === k; }
export function readsMove(k, L) { return !!k && !!L && (L.fin ? k === 'fin:' + L.fin.id : k === (L.move && L.move.id)); }
