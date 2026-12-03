// I: the situation key (2026-12-03). Moves that hang on where you are and what the foe is doing, kept off K (K had
// nine jobs in one priority chain, so a catch turned into a shove and a grab into a dash move):
//   - the dash move (번개 커터 / 돌파 태클): dashing into a standing foe; into one who just pressed L, their counter
// options(f) lists what I would do right now, in the order the HUD shows them: I alone takes the first, S + I the
// second. Every option says whether it can go now and why not.
import { BALANCE as B } from '../data/balance.js';
import { MOVES } from '../data/moves.js';
import { attackMomentum } from './CharacterController.js';

export class AuxSystem {
  constructor(m) { this.m = m; }
  options(f) {
    const m = this.m, out = [];
    if (!f.alive || f.prop || f.link || m.phase !== 'fight') return out;
    const G = m.grapple, dv = G.dashTarget(f);
    // (always: a perfect guard parries the dash move whether it could have gone or not)
    if (dv) { const c = G.dashCheck(f); out.push({ id: 'dashSig', move: c.id, name: MOVES[c.id].name, cost: B.dashSigCost, ok: c.ok, why: c.why, always: true, v: dv, run: () => this.dashSig(f, dv, c) }); }
    return out;
  }
  // something for I to do right now? (a press with nothing to do stays in the input buffer a moment: dashing in, the
  // foe comes into reach a few frames later)
  ready(f) { return (f.dash && f.ground && Math.abs(f.vx) >= 150 && this.m.combo.dashCounter(f, true)) || this.options(f).length > 0; }
  tryAux(f, I) {
    const m = this.m;
    if (f.dash && f.ground && Math.abs(f.vx) >= 150 && m.combo.dashCounter(f)) return true;   // into somebody who has just pressed L
    const o = this.options(f);
    if (!o.length) return false;
    const pick = I && I.down && o[1] ? o[1] : o[0];
    if (!pick.ok && !pick.always) { m.emit('deny', { f, why: pick.why, mv: MOVES[pick.move] }); return false; }
    return pick.run(I);
  }
  // ---- the dash move ----
  dashSig(f, dv, c) {
    const m = this.m;
    if (dv.st === 'GUARD' && dv.guardT <= B.perfectGuard && dv.face === -f.face) { f.dash = false; m.combat.stagger(f, .8, dv); f.vx = -f.face * 120; m.combat.addFin(dv, B.finPerfect); dv.perfects++; m.hitstop(.11); m.emit('parry', { a: f, v: dv, x: (f.x + dv.x) / 2, y: dv.y - 60 }); return true; }
    if (!c.ok) { m.emit('deny', { f, why: c.why, mv: MOVES[c.id] }); return false; }
    const momentum = attackMomentum(f); f.fin -= B.dashSigCost; f.sigCd = B.dashSigCd; f.dash = false;
    m.emit('dashSig', { f, v: dv, id: c.id });
    return m.wrestle.start(f, dv, c.id, { momentum });
  }
}
