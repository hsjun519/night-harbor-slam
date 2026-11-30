// The LEVIATHAN's own matches: 흑린's barbed cage (4F), 고동's 불굴 in the iron man (10F), the weapon war (5F), the wave
// match (6F) and the collapsing deck (9F). Run: node tests/leviathan.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { matchStep } from '../src/world/leviathan.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };
const mk = (o = {}, a = 'rookie', b = 'taesan', bCtrl = 'dummy') => { const m = new MatchManager(Object.assign({ mode: 'single', arena: 'hall', seed: 4, skipIntro: true, entrants: [{ char: a, ctrl: 'human' }, Object.assign({ char: b, ctrl: bCtrl, difficulty: 'hard' }, o.foe || {})] }, o)); if (m.fighters[1].ai && bCtrl === 'dummy') m.fighters[1].ai.behavior = 'idle'; step(m, 20); return m; };
// grab the foe in front and send them off with →+K (the Irish whip)
function whip(m, h, v, dir = 1) {
  h.x = m.arena.mid - dir * 20; v.x = h.x + dir * 30; h.face = dir; v.face = -dir; m.combat.stagger(v, 3, h); step(m);
  h.intent.grab = true; step(m); h.intent.grab = false; step(m, 30);
  h.intent.mx = dir; h.intent.grab = true; step(m); h.intent.grab = false; h.intent.mx = 0;
}

// ---- 4F 흑린: the barbed cage
{
  check(matchStep('heungnin', 0).barbed === 1 && matchStep('simyeon', 0).special === 'cage' && !matchStep('simyeon', 0).barbed, '흑린\'s cage is barbed, 심연\'s is plain steel');
  const res = {};
  for (const barbed of [0, 1]) {
    const m = mk({ special: 'cage', barbed }), h = m.fighters[0], v = m.fighters[1];
    whip(m, h, v); const hp0 = v.hp; let bites = 0; m.on('barbHit', () => bites++);
    step(m, 120);
    const S = m.special; h.x = m.arena.ropeR - 16; h.face = 1; h.intent.mx = 1; S.cageClimbStart(h, h.intent); h.intent.mx = 0; h.intent.up = true;
    const hh = h.hp; step(m, 180); h.intent.up = false;
    res[barbed] = { whip: hp0 - v.hp, bites, climb: hh - h.hp };
  }
  check(res[1].whip > res[0].whip + 3 && res[1].bites >= 1, `whipped into the barbed wall: -${res[1].whip.toFixed(1)} (plain cage -${res[0].whip.toFixed(1)})`);
  check(res[1].climb > 3 && res[0].climb === 0, `climbing the barbed cage scratches (-${res[1].climb.toFixed(1)} in 3 s, plain cage -0)`);
}
// ---- 10F 고동: 불굴, woken with 1:30 left; 10 energy, pillars of fire that a jump or a well-timed roll gets through
{
  const run = mode => {
    const m = mk({ iron: 300, rules: { ko: false, ringOut: 'none' }, foe: { boss: true } }, 'rookie', 'godong', 'ai'), h = m.fighters[0], g = m.fighters[1];
    g.ai.behavior = 'idle'; g.boss = true;
    let awake = 0, burn = 0; m.on('unyieldAwake', () => awake++); m.on('unyieldBurn', () => burn++);
    const early = !!m.special.unyield && (m.clock = 300 - 91, step(m, 30), !g.unyield);
    m.clock = 300 - 90.2; step(m, 30);
    g.x = m.arena.mid + 120; h.x = m.arena.mid - 60; g.face = -1; g.fin = 50;
    const used = m.special.unyield.use(g, -1), fin = g.fin, hp0 = h.hp;
    for (let i = 0; i < 90; i++) {
      const L = m.special.unyield.lines[0];
      if (L && mode !== 'stand' && !h.went) { const k = [...Array(B.unyieldPillars).keys()].find(j => Math.abs(g.x - B.unyieldFirst - j * B.unyieldGap - h.x) < B.unyieldHalf + 4); if (k != null && L.t > B.unyieldLead + k * B.unyieldStep - (mode === 'roll' ? .03 : .1)) { h.went = 1; h.intent[mode === 'jump' ? 'jump' : 'dodge'] = true; } }
      step(m); h.intent.jump = h.intent.dodge = false;
    }
    return { early, awake, used, fin, burn, lost: hp0 - h.hp };
  };
  const s = run('stand'), j = run('jump'), r = run('roll');
  check(s.early && s.awake === 1, '불굴 wakes with 1:30 left (not before)');
  check(s.used && s.fin === 40, 'it costs 10 energy');
  check(s.burn === 1 && s.lost > 5, `standing in the line: burned (-${s.lost.toFixed(1)})`);
  check(j.burn === 0 && r.burn === 0, 'a jump or a roll as it bursts gets through');
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
