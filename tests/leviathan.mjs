// The LEVIATHAN's own matches: 흑린's barbed cage (4F), 고동's 불굴 in the iron man (10F), the weapon war (5F), the wave
// match (6F) and the collapsing deck (9F). Run: node tests/leviathan.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B } from '../src/data/balance.js';
import { matchStep } from '../src/world/leviathan.js';
import { MOVES } from '../src/data/moves.js';
import { ATTACKS } from '../src/data/balance.js';
import { landDx } from '../src/combat/WeaponWar.js';

let fails = 0;
const sgn = x => (x > 0 ? 1 : x < 0 ? -1 : 0);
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
    g.ai.behavior = 'idle'; g.boss = true; m.special.unyield.yeomLeft = -1;   // 염경일격 (its own test) kept out of this one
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
// ---- 5F 청창: the weapon war
{
  const war = (o = {}, foeCtrl = 'dummy', diff = 'hard') => { const m = new MatchManager(Object.assign({ mode: 'pin', special: 'weapons', arena: 'ship5', seed: 5, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'taesan', ctrl: foeCtrl, difficulty: diff }] }, o)); if (m.fighters[1].ctrl === 'dummy') m.fighters[1].ai.behavior = 'idle'; step(m, 20); return m; };
  const at = (m, f, S) => { f.side = 'out'; f.x = S.x; f.y = m.arena.floorY; f.ground = true; f.vx = 0; f.set('IDLE', { force: true }); step(m, 3); };
  { // the stores: W / S choose, E takes; one stock for both
    const m = war(), h = m.fighters[0], v = m.fighters[1], W = m.special.war, [L, R] = W.stores;
    check(JSON.stringify(L.items) === '{"chair":2,"table":1}' && JSON.stringify(R.items) === '{"trash":1,"ladder":1,"table":1}', 'the stores at the bell: left 2 folding chairs and a table, right a trash can, a ladder and a table');
    at(m, h, R); const s = [W.selected(h, R)];
    h.buf.downEdge = .1; step(m); s.push(W.selected(h, R));
    h.buf.downEdge = .1; step(m); s.push(W.selected(h, R));
    h.buf.jump = .1; step(m); s.push(W.selected(h, R));
    check(s.join() === 'trash,table,ladder,table' && h.st !== 'GUARD' && h.st !== 'JUMP', `at a store S moves down the list and W up, without guarding or jumping (${s.join(' → ')})`);
    h.intent.use = true; step(m); h.intent.use = false; step(m, 40);
    check(h.prop && h.prop.kind === 'table' && R.items.table === 0, 'E takes the chosen one; the store holds one less');
    at(m, v, R); const t1 = W.take(v, R, 'table'), t2 = W.take(v, R, 'ladder'); step(m, 40);
    check(!t1 && t2 && v.prop && v.prop.kind === 'ladder' && W.kinds(R).join() === 'trash', 'the other one takes from the same stock: the table taken is gone for them too, the ladder they take is gone for you');
  }
  // the same slam with and without an unfolded table: the blow where the body comes down
  const slam = (where, rev = null) => {
    const m = war(), h = m.fighters[0], v = m.fighters[1], W = m.special.war;
    h.stats.crit = 0; v.stats.crit = 0; h.x = m.arena.mid - 40; v.x = h.x + 30; h.face = 1; v.face = -1;
    const log = [], orig = m.combat.damage.bind(m.combat);
    m.combat.damage = (vv, hp, st, a, o = {}) => { if (o.move && o.impact) log.push({ v: vv === v ? 'v' : 'h', hp, st, table: !!o.table, x: vv.x }); return orig(vv, hp, st, a, o); };
    m.combat.stagger(v, 3, h); step(m); h.intent.grab = true; step(m); h.intent.grab = false; step(m, 30);
    if (where != null) W.tables.push({ id: 99, x: where === 'at' ? rev : h.x + where, side: 'in', y: m.arena.matY, by: h, t: 0 });
    const broke = []; m.on('tableBreak', e => broke.push(e.a === h ? 'h' : 'v'));
    let reversed = 0; m.on('reversal', () => reversed++);
    h.intent.grab = true; step(m); h.intent.grab = false;
    for (let i = 0; i < 150; i++) { const L = h.link; if (rev != null && L && L.kind === 'move' && L.a === h && L.rev.open && !L.rev.tried) v.buf.dodge = .2; step(m); }
    return { imp: log, tables: W.tables.length, broke, reversed };
  };
  { const a = slam(null), b = slam(40), c = slam(120), av = a.imp.filter(x => x.v === 'v'), bv = b.imp.filter(x => x.v === 'v'), cv = c.imp.filter(x => x.v === 'v');
    check(av.length === 1 && bv.length === 1 && bv[0].table && Math.abs(bv[0].hp - av[0].hp * 3) < 1e-9 && B.tableK === 3, `a slam through the table: exactly x3 health on that blow (${av[0] && av[0].hp.toFixed(2)} → ${bv[0] && bv[0].hp.toFixed(2)})`);
    check(bv[0].st === av[0].st, `the stun as the move has it (${av[0].st.toFixed(1)} both)`);
    check(b.broke.join() === 'h' && b.tables === 0, 'one slam and the table is gone');
    check(c.broke.length === 0 && c.tables === 1 && cv.length === 1 && !cv[0].table && Math.abs(cv[0].hp - av[0].hp) < 1e-9, 'coming down beside it: the table stays, the damage as usual');
    // reversed: the slam never comes down (the table where it would have stays), and the counter follows the same rule
    const r0 = slam(null, 0), land = r0.imp.find(x => x.v === 'h');
    const r1 = slam(40, 0), r2 = land ? slam('at', land.x) : null;
    const r1h = r1.imp.filter(x => x.v === 'h'), r2h = r2 ? r2.imp.filter(x => x.v === 'h') : [];
    check(r0.reversed === 1 && land && !r0.imp.some(x => x.v === 'v'), 'the slam is reversed before it comes down');
    check(!r1.broke.includes('h') && (r1.tables === 1) === !r1h.some(x => x.table), 'reversed: the attacker\'s slam breaks nothing; the table stays unless the counter brings him down on it');
    check(r2 && r2.broke.join() === 'v' && r2h.length === 1 && r2h[0].table && Math.abs(r2h[0].hp - land.hp * 3) < 1e-9, `the counter onto the table: it breaks, x3 on the one who started it (${land && land.hp.toFixed(2)} → ${r2h[0] && r2h[0].hp.toFixed(2)})`);
  }
  { // a blow while it is going up: it falls to the floor folded, and either of them can pick it up
    const m = war(), h = m.fighters[0], v = m.fighters[1], W = m.special.war;
    const p = m.props.spawn(h.x, h.y - 40, { kind: 'table', state: 'floor', side: 'in', keep: true }); m.props.attach(p, h);
    v.x = h.x + 60; h.face = 1; v.face = -1;
    let set = 0; m.on('tableSet', () => set++);
    h.intent.grab = true; step(m); h.intent.grab = false; step(m, 20);
    const going = h.st === 'ATTACK' && h.atk && h.atk.def.id === 'tableSet';
    m.combat.stagger(h, .6, v); step(m, 90);
    check(going && set === 0 && !h.prop && W.tables.length === 0 && m.props.list.some(q => q.kind === 'table' && q.state === 'floor'), 'hit while unfolding it: no table goes up, it lies folded on the floor');
  }
  { // the computer (청창, as on 5F) rushes in to break your setup from a step or two away
    let broken = 0, n = 0;
    for (let s = 1; s <= 5; s++) {
      const m = war({ seed: s * 11, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'cheongchang', ctrl: 'ai', difficulty: 'expert' }] }), h = m.fighters[0], v = m.fighters[1];
      h.x = m.arena.mid - 60; v.x = h.x + 110; h.face = 1; v.face = -1; step(m);
      const p = m.props.spawn(h.x, h.y - 40, { kind: 'table', state: 'floor', side: 'in', keep: true }); m.props.attach(p, h);
      let set = 0; m.on('tableSet', () => set++);
      h.intent.grab = true; step(m); h.intent.grab = false; step(m, 80);
      n++; if (!set) broken++;
    }
    check(broken >= 3, `the computer rushes a table going up and breaks it (${broken}/${n})`);
  }
  { // the computer: fetches a weapon, unfolds a table beside you lying there
    let took = 0, setBy = 0;
    for (let s = 1; s <= 3; s++) {
      const m = war({ seed: s * 7 }, 'ai', 'expert'), h = m.fighters[0], v = m.fighters[1], W = m.special.war, ar = m.arena;
      for (const S of W.stores) S.items = { table: 1 };
      h.side = 'out'; h.x = ar.x0 + 40; h.y = ar.floorY; h.ground = true; h.set('DOWN', { force: true }); h.downTime = 30; h.downClock = 0;
      let tk = 0, st = 0; m.on('weaponTake', e => { if (e.f === v) tk++; }); m.on('tableSet', e => { if (e.f === v) st++; });
      for (let i = 0; i < 60 * 16 && !st; i++) step(m);
      took += tk ? 1 : 0; setBy += st ? 1 : 0;
    }
    check(took === 3 && setBy === 3, `the computer takes a table from a store and unfolds it by you lying there (${setBy}/3)`);
  }
  { // the computer slams you through the table you put up
    let used = 0;
    for (let s = 1; s <= 6 && !used; s++) {
      const m = war({ seed: s * 7 }, 'ai', 'expert'), h = m.fighters[0], v = m.fighters[1], W = m.special.war;
      h.x = m.arena.mid - 60; v.x = m.arena.mid + 40; W.tables.push({ id: 5, x: m.arena.mid - 10, side: 'in', y: m.arena.matY, by: h, t: 0 });
      m.on('tableBreak', e => { if (e.a === v && e.v === h && e.T.by === h) used++; });
      for (let i = 0; i < 60 * 12 && !used; i++) { if (h.st === 'IDLE' || h.st === 'MOVE') m.combat.stagger(h, 2.5, v); step(m); }
    }
    check(used === 1, 'the computer slams you through the table you put up');
  }
  { // no pin outside; K by the apron rolls them back in; the pin in the ring wins
    const m = war(), h = m.fighters[0], v = m.fighters[1], ar = m.arena;
    h.side = v.side = 'out'; v.x = ar.ropeR + ar.apron + 30; h.x = v.x + 34; h.y = v.y = ar.floorY; h.ground = v.ground = true; h.face = -1;
    v.set('DOWN', { force: true }); v.downTime = 9; v.downClock = 0; v.hp = v.maxHp * .2; v.dmgTaken = v.maxHp * .8; step(m);
    h.buf.downEdge = .1; step(m);
    check(!m.pin && h.st !== 'PIN', 'no pin outside the ring');
    h.intent.grab = true; step(m); h.intent.grab = false; step(m, 40);
    check(v.side === 'in' && v.st === 'DOWN', 'K by the apron rolls them back in under the ropes');
    h.side = 'in'; h.x = v.x - 40; h.y = ar.matY; h.ground = true; h.set('IDLE', { force: true }); h.face = 1; step(m);
    h.buf.downEdge = .1; step(m);
    for (let i = 0; i < 60 * 5 && m.phase !== 'end'; i++) step(m);
    check(m.result && m.result.how === 'pin' && m.result.winner === h, 'and the pin in the ring wins it');
  }
  { // no count-out: both outside a long while, the match goes on
    const m = war(), h = m.fighters[0], v = m.fighters[1], ar = m.arena;
    h.side = v.side = 'out'; h.x = ar.x0 + 60; v.x = ar.x0 + 120; h.y = v.y = ar.floorY; step(m, 60 * 30);
    check(m.phase === 'fight', 'no count-out: half a minute outside and the match goes on');
  }
  { // every weapon used up: the match still ends, by a pin in the ring
    let ended = 0, n = 0;
    for (let s = 1; s <= 4; s++) {
      const m = new MatchManager({ mode: 'pin', special: 'weapons', arena: 'ship5', seed: s * 13, skipIntro: true, entrants: [{ char: 'cheongchang', ctrl: 'ai', difficulty: 'expert' }, { char: 'heugik', ctrl: 'ai', difficulty: 'hard' }] });
      for (const S of m.special.war.stores) for (const k in S.items) S.items[k] = 0;
      let t = 0; while (m.phase !== 'end' && t < 400) { m.update(1 / 60); t += 1 / 60; }
      n++; if (m.result && m.result.how === 'pin' && m.result.loser.side === 'in') ended++;
    }
    check(ended === n, `with every weapon used up the match still ends by a pin in the ring (${ended}/${n})`);
  }
}
// ---- 5F 청창: a weapon the other one took out can be picked up and used
{
  const m = new MatchManager({ mode: 'pin', special: 'weapons', arena: 'ship5', seed: 5, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'taesan', ctrl: 'dummy' }] });
  step(m, 20);
  const [h, v] = m.fighters, W = m.special.war, ar = m.arena; v.ai = null; v.ctrl = 'human';
  v.side = 'out'; v.x = W.stores[1].x; v.y = ar.floorY; v.ground = true; v.set('IDLE', { force: true }); step(m, 2);
  W.take(v, W.stores[1], 'trash'); step(m, 40);
  const took = v.prop && v.prop.kind === 'trash';
  v.side = 'in'; v.x = ar.mid + 30; v.y = ar.matY; h.x = ar.mid - 10; h.face = 1; v.face = -1; step(m, 2);
  h.intent.atk = true; step(m); h.intent.atk = false; step(m, 40);
  const p = m.props.list.find(q => q.kind === 'trash');
  if (p) { h.x = p.x - 6; v.x = p.x + 80; step(m, 30); h.intent.grab = true; step(m); h.intent.grab = false; step(m, 40); }
  const picked = h.prop && h.prop.kind === 'trash', u0 = picked ? h.prop.uses : 0;
  v.set('IDLE', { force: true }); v.x = h.x + 36; h.face = 1; v.face = -1; step(m, 2);
  let shoved = 0; m.on('trashShove', e => { if (e.a === h) shoved++; });
  h.intent.atk = true; step(m); h.intent.atk = false; step(m, 40);
  check(took && picked && shoved === 1 && h.prop && h.prop.uses === u0 - 1, 'the trash can the computer took out, knocked out of its hands: the player picks it up and uses it (one use gone)');
}
// ---- 6F 쇄파: the wave match (the right rope goes in these)
{
  const wv = (o = {}, foe = 'whiteivory', ctrl = 'dummy') => { const m = new MatchManager(Object.assign({ mode: 'single', special: 'wave', waveSide: 'R', arena: 'ship6', seed: 6, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: foe, ctrl, difficulty: 'expert' }] }, o)); if (m.fighters[1].ctrl === 'dummy') m.fighters[1].ai.behavior = 'idle'; step(m, 20); return m; };
  const script = f => { f.ai = null; f.ctrl = 'human'; };   // a foe moved by the test's own keys
  const flood = m => { const [h, v] = m.fighters, ar = m.arena, W = m.special.wave; h.x = ar.mid - 80; v.x = ar.mid + 40; W.breakRope(); W.water = 1; W.nextTilt = 1e9; step(m, 3); };
  const put = (m, f, x, y) => { const ar = m.arena; if (f.rag) f.dropRag(); f.side = y === ar.matY ? 'in' : 'out'; f.x = x; f.y = y ?? ar.floorY; f.ground = true; f.vx = f.vy = 0; f.set('IDLE', { force: true }); };
  const press = (m, f, k, n = 1, mx = 0) => { f.intent[k] = true; f.intent.mx = mx; step(m, n); f.intent[k] = false; f.intent.mx = 0; };
  { const M = matchStep('whiteivory', 0), m = wv();
    check(M.special === 'wave' && m.rules.ko && !m.rules.pin && m.rules.ringOut === 'none', '쇄파\'s match is the wave match: KO only, no count-out'); }
  { // the warning, then the wave: the rope in danger goes for good, whoever stands by it is knocked flat
    const m = wv(), [h, v] = m.fighters, ar = m.arena, W = m.special.wave;
    let warnAt = null, brokeAt = null, hit = new Set(); m.on('waveWarn', e => { warnAt = m.clock; }); m.on('waveBreak', () => { brokeAt = m.clock; }); m.on('waveHit', e => hit.add(e.f));
    m.clock = B.waveWarnAt - .5; h.x = ar.ropeR - 40; v.x = ar.mid - 80;
    for (let i = 0; i < 60 * 6 && brokeAt == null; i++) step(m);
    check(warnAt != null && Math.abs(warnAt - B.waveWarnAt) < .05 && Math.abs(brokeAt - warnAt - B.waveWarn) < .05, `the warning ${B.waveWarnAt} s in, the wave ${B.waveWarn} s later`);
    check(ar.open.R && !ar.open.L && ar.flooded, 'the warned rope (right) is torn off, the other stays');
    check(hit.has(h) && !hit.has(v), 'standing by that rope: knocked flat; in the middle: untouched');
    step(m, Math.ceil(B.waveRise * 60) + 2);
    check(W.water === 1, `the water rises round the ring over ${B.waveRise} s`);
  }
  { // the computer standing by the warned rope gets away from it before the wave
    let safe = 0, n = 0;
    for (let s = 1; s <= 4; s++) {
      const m = wv({ seed: s * 3 }, 'whiteivory', 'ai'), [h, v] = m.fighters, ar = m.arena;
      m.clock = B.waveWarnAt - .2; h.x = ar.ropeL + 50; v.x = ar.ropeR - 30; v.face = -1;
      let got = false; m.on('waveHit', e => { if (e.f === v) got = true; });
      for (let i = 0; i < 60 * 6 && m.special.wave.state !== 'broken'; i++) step(m);
      n++; if (!got) safe++;
    }
    check(safe === n, `the computer leaves the warned rope before the wave (${safe}/${n})`);
  }
  // the Irish whip, the player's and the computer's, into the rope that holds and toward the open edge
  const whipTo = (human, dir) => {
    const m = wv(), [h, v] = m.fighters; script(v); flood(m);
    const a = human ? h : v, t = human ? v : h;
    a.x = m.arena.mid - dir * 20; t.x = a.x + dir * 30; a.face = dir; t.face = -dir; m.combat.stagger(t, 3, a); step(m);
    const r = { rope: 0, over: 0, wet: 0 }; m.on('rope', e => { if (e.f === t && e.whip) r.rope++; }); m.on('overEdge', e => { if (e.f === t) r.over++; }); m.on('waterIn', e => { if (e.f === t) r.wet++; });
    m.wrestle.start(a, t, 'irishWhip', { noReverse: true }); step(m, 150);
    r.side = t.side; return r;
  };
  for (const human of [true, false]) {
    const who = human ? 'the player' : 'the computer', held = whipTo(human, -1), open = whipTo(human, 1);
    check(held.rope === 1 && held.over === 0 && held.side === 'in', `${who} whips into the rope that holds: off the ropes and back`);
    check(open.rope === 0 && open.over === 1 && open.wet >= 1 && open.side === 'out', `${who} whips toward the open edge: no rope, over and into the water`);
  }
  { // walking up to the open edge one stops at it; running goes over; the other side's rope still holds a run
    const m = wv(), [h, v] = m.fighters, ar = m.arena; flood(m);
    put(m, h, ar.ledge('R') - 60, ar.matY); h.intent.mx = 1; step(m, 120); h.intent.mx = 0;
    const walked = h.side === 'in' && Math.abs(h.x - ar.ledge('R')) < 1;
    put(m, h, ar.ledge('R') - 200, ar.matY); h.running = true; h.intent.mx = 1; for (let i = 0; i < 90 && h.side === 'in'; i++) { h.running = true; step(m); } h.intent.mx = 0;
    const ran = h.side === 'out';
    put(m, h, ar.ropeL + 200, ar.matY); let rope = 0; m.on('rope', e => { if (e.f === h) rope++; });
    h.intent.mx = -1; for (let i = 0; i < 90 && !rope; i++) { h.running = true; step(m); } h.intent.mx = 0;
    check(walked && ran, 'the open edge: walking you stop at it, running you go over (the rope is not there to hold you)');
    check(rope === 1 && h.side === 'in', 'the rope that holds still sends a run back');
  }
  { // the water: nothing before the wave; 4% of the most a second standing in it; nothing on the crates or back in the ring
    const m = wv(), [h, v] = m.fighters, ar = m.arena, W = m.special.wave, k = B.waveWaterHp;
    put(m, h, ar.ropeR + ar.apron + 40); const d0 = h.hp; step(m, 60); const dry = d0 - h.hp;
    flood(m);
    for (const f of [h, v]) {
      const who = f === h ? 'the player' : 'the computer';
      put(m, f, ar.ropeR + ar.apron + 40 + (f === v ? 60 : 0)); step(m); const a = f.hp; step(m, 60); const wet = a - f.hp;
      const x = ar.mid + (f === v ? 90 : -90); put(m, f, x, W.top(x)); f.onLane = true; step(m); const b = f.hp; step(m, 60); const crate = b - f.hp;
      put(m, f, ar.mid + (f === v ? 60 : -60), ar.matY); step(m); const c = f.hp; step(m, 60); const ring = c - f.hp;
      check(Math.abs(wet - f.maxHp * k) < .05 && crate === 0 && ring === 0, `${who}: -${wet.toFixed(2)} a second in the water (${k * 100}% of ${f.maxHp}), none on the crates or in the ring`);
    }
    check(dry === 0, 'before the wave the floor out there is dry: no damage');
  }
  { // back in: by the near apron straight up, or up onto the crates and along them to the other side
    const m = wv(), [h, v] = m.fighters, ar = m.arena, W = m.special.wave; flood(m);
    put(m, h, ar.ropeR + ar.apron + 20); step(m, 2); press(m, h, 'jump', 1); step(m, 60);
    check(h.side === 'in' && h.x > ar.mid, 'the player in the water by the apron: W and back in on that side');
    put(m, h, ar.mid + 100); step(m, 2); press(m, h, 'jump', 1, -1); step(m, 50);
    const on = h.onLane, hp0 = h.hp;
    h.intent.mx = -1; for (let i = 0; i < 60 * 10 && h.x > ar.ropeL - ar.apron + 34; i++) step(m); h.intent.mx = 0;
    const dryRide = h.hp === hp0 && h.onLane;
    press(m, h, 'jump', 1); step(m, 60);
    check(on && dryRide && h.side === 'in' && h.x < ar.mid, 'the player: W up onto the crates, along them dry, W at the far apron: back in on the other side');
  }
  { // the computer in the water: the near way in when it is free, the crates to the other side when it is covered
    const run = guard => {
      const m = wv({ seed: 8 }, 'whiteivory', 'ai'), [h, v] = m.fighters, ar = m.arena; flood(m);
      put(m, v, ar.ropeR + ar.apron + 30); put(m, h, guard ? ar.ropeR - 40 : ar.ropeL + 60, ar.matY); h.face = 1;
      let lane = false, t = 0; while (v.side === 'out' && t < 30) { if (guard) put(m, h, ar.ropeR - 40, ar.matY); step(m); t += 1 / 60; if (v.onLane) lane = true; }
      return { lane, in: v.side === 'in', x: v.x, t };
    };
    const free = run(false), held = run(true), ar = wv().arena;
    check(free.in && !free.lane && free.x > ar.mid && free.t < 6, `the near way in free: the computer goes straight back in (${free.t.toFixed(1)} s)`, JSON.stringify(free));
    check(held.in && held.lane && held.x < ar.mid, `the near way in covered: the computer rides the crates to the other side and comes in there (${held.t.toFixed(1)} s)`, JSON.stringify(held));
  }
  { // the computer guards the way in of the one in the water
    const m = wv({ seed: 5 }, 'whiteivory', 'ai'), [h, v] = m.fighters, ar = m.arena; flood(m);
    put(m, h, ar.ropeR + ar.apron + 30); put(m, v, ar.mid - 40, ar.matY);
    let at = null; for (let i = 0; i < 60 * 5 && at == null; i++) { put(m, h, ar.ropeR + ar.apron + 30); step(m); if (v.ai.goal && v.ai.goal.name === 'waveGuard' && Math.abs(v.x - (ar.ropeR - 38)) < 14) at = i / 60; }
    check(at != null, `with the player in the water, the computer waits inside the apron they will come up by (${at != null ? at.toFixed(1) : '-'} s)`);
  }
  // a rush at the open edge while the deck leans that way: stepped aside at the last moment, the one rushing goes in
  { const m = wv(), [h, v] = m.fighters, ar = m.arena, W = m.special.wave; script(v); flood(m);
    put(m, h, ar.ledge('R') - 6, ar.matY); put(m, v, ar.ledge('R') - 236, ar.matY); h.face = -1; v.face = 1;
    W.tilt = { dir: 1, t: B.tiltWarn + B.tiltIn, k: 1, hit: true };
    let over = 0, dodged = false, atk = false; m.on('overEdge', e => { if (e.f === v) over++; });
    for (let i = 0; i < 150; i++) {
      W.tilt.t = Math.min(W.tilt.t, B.tiltWarn + B.tiltIn + 1);
      if (!atk && v.fsm.is('IDLE', 'MOVE')) { v.intent.mx = 1; v.running = true; } else v.intent.mx = 0;
      v.intent.atk = !atk && h.x - v.x < 70 && v.st === 'MOVE'; if (v.intent.atk) atk = true;
      h.intent.dodge = !dodged && atk; h.intent.mx = h.intent.dodge ? -1 : 0; if (h.intent.dodge) dodged = true;
      step(m);
    }
    check(over === 1 && v.side === 'out' && h.side === 'in', 'the player steps aside from the computer\'s rush at the open edge on a leaning deck: it runs on into the water'); }
  { let n = 0, ok = 0;
    for (let s = 1; s <= 8; s++) {
      const m = wv({ seed: s * 5 }, 'whiteivory', 'ai'), [h, v] = m.fighters, ar = m.arena, W = m.special.wave; flood(m);
      put(m, v, ar.ledge('R') - 6, ar.matY); put(m, h, ar.ledge('R') - 236, ar.matY); v.face = -1; h.face = 1; v.ai.planT = 0;
      W.tilt = { dir: 1, t: B.tiltWarn + B.tiltIn, k: 1, hit: true };
      let over = 0, dodged = false, atk = false; m.on('overEdge', e => { if (e.f === h) over++; });
      for (let i = 0; i < 150; i++) {
        W.tilt.t = Math.min(W.tilt.t, B.tiltWarn + B.tiltIn + 1);
        if (!atk && h.fsm.is('IDLE', 'MOVE')) { h.intent.mx = 1; h.running = true; } else h.intent.mx = 0;
        h.intent.atk = !atk && v.x - h.x < 60 && h.st === 'MOVE'; if (h.intent.atk) atk = true;
        if (v.st === 'DODGE') dodged = true;
        step(m);
      }
      n++; if (dodged && over) ok++;
    }
    check(ok >= n / 2, `the computer at the open edge steps aside from the player's rush on a leaning deck, and the player runs on into the water (${ok}/${n})`); }
  { // the leaning deck: faster downhill, slower uphill (still moving: it can be fought), a slow drift standing still
    const m = wv(), [h, v] = m.fighters, ar = m.arena, W = m.special.wave; flood(m);
    const walk = (mx, tilt) => { put(m, h, ar.mid, ar.matY); put(m, v, ar.ropeL + 40, ar.matY); W.tilt = tilt ? { dir: 1, t: B.tiltWarn + B.tiltIn, k: 1, hit: true } : null; h.running = false; step(m, 12); h.running = false; const x0 = h.x; h.intent.mx = mx; for (let i = 0; i < 48; i++) { if (W.tilt) W.tilt.t = Math.min(W.tilt.t, B.tiltWarn + B.tiltIn + 1); step(m); } h.intent.mx = 0; return h.x - x0; };   // .8 s: walking (holding on longer breaks into a run)
    const flat = walk(1, false), down = walk(1, true), up = walk(-1, true), still = walk(0, true);
    check(down > flat * 1.15 && up < 0 && -up < flat * .85, `leaning right: a walk of .8 s downhill ${down.toFixed(0)} px, flat ${flat.toFixed(0)}, uphill ${(-up).toFixed(0)} the other way (it can be fought)`);
    check(still > 4 && still <= B.tiltCreep * .8 + 2, `standing still the deck slides one ${still.toFixed(0)} px downhill in .8 s`);
  }
  { // the water takes the last of one's health: KO (the player, then the computer)
    for (const human of [true, false]) {
      const m = wv(), [h, v] = m.fighters, ar = m.arena; flood(m);
      const f = human ? h : v, o = human ? v : h; f.hp = 3; put(m, f, ar.ropeR + ar.apron + 40);
      for (let i = 0; i < 60 * 6 && m.phase !== 'end'; i++) step(m);
      check(m.result && m.result.how === 'ko' && m.result.winner === o && m.result.loser === f, `${human ? 'the player' : 'the computer'} with the health run out in the water: KO`);
    }
  }
}
// ---- 9F 심연, the second match: the collapsing deck
{
  const dk = (o = {}, foe = 'simyeon', ctrl = 'dummy', me = 'human') => { const m = new MatchManager(Object.assign({ mode: 'pin', special: 'deck', arena: 'deck9', rules: { ko: false, pin: true, ringOut: 'none' }, seed: 9, skipIntro: true, entrants: [{ char: 'rookie', ctrl: me, difficulty: 'expert' }, { char: foe, ctrl, difficulty: 'expert' }] }, o)); for (const f of m.fighters) if (f.ctrl === 'dummy') f.ai.behavior = 'idle'; step(m, 20); return m; };
  const put = (m, f, x, side = 'in') => { const ar = m.arena; if (f.rag) f.dropRag(); f.climb = null; f.side = f.deckSide = side; f.x = x; f.y = side === 'in' ? ar.matY : ar.floorY; f.ground = true; f.vx = f.vy = 0; f.set('IDLE', { force: true }); };   // (set down, not fallen)
  // a slam of `id` whose body comes down at landX (the move's own landing distance in front of the one slamming)
  const slamAt = (m, a, v, landX, id = 'bodySlam') => { const dx = landDx(MOVES[id]) * a.dims.height / 94; put(m, a, landX - dx); put(m, v, a.x + 30); a.face = 1; v.face = -1; m.combat.stagger(v, 3, a); step(m); m.wrestle.start(a, v, id, { noReverse: true, noCrit: true }); for (let i = 0; i < 150 && (a.link || v.link); i++) step(m); step(m, 30); };
  { const M = matchStep('simyeon', 1), m = dk();
    check(M.special === 'deck' && M.arena === 'deck9' && m.rules.pin && !m.rules.ko && m.rules.ringOut === 'none', '심연\'s second match is the collapsing deck: pins only, no count-out');
    check(m.arena.matY < m.arena.floorY - 100 && m.special.deck.tiles.length === B.deckTiles, `the ring raised over the lower deck (${m.arena.floorY - m.arena.matY} px), ${B.deckTiles} plates in its middle`); }
  { // a plate breaks on the second strong slam that comes down on it, not before; whole floor and light throws touch nothing
    const m = dk(), [h, v] = m.fighters, D = m.special.deck, T = D.tiles[1], mid = (T.x0 + T.x1) / 2;
    let cracks = 0, falls = 0; m.on('deckCrack', () => cracks++); m.on('holeFall', e => { if (e.f === v) falls++; });
    const g0 = D.tiles[0].x1 + B.deckTileGap / 2;   // whole floor between two plates
    slamAt(m, h, v, g0); const offPlate = D.tiles.every(t => !t.cracks);
    slamAt(m, h, v, mid, 'armDrag'); const light = T.cracks === 0;
    slamAt(m, h, v, mid); const first = T.cracks === 1 && !T.hole;
    slamAt(m, h, v, mid); step(m, 90);
    check(offPlate, 'a body slam started over a plate but coming down on whole floor beside it: no crack (where the body lands counts)');
    check(light, 'a light throw (an arm drag) onto a plate: no crack');
    check(first && cracks === 1, 'the first body slam onto a plate: it cracks');
    check(T.hole && falls === 1 && v.side === 'out' && v.y > m.arena.matY + 60, 'the second onto the same plate: it gives way and the one slammed goes through to the lower deck', JSON.stringify({ hole: T.hole, falls, side: v.side, y: v.y }));
    check(D.tiles[0].cracks === 0 && D.tiles[2].cracks === 0 && !D.tiles[0].hole && !D.tiles[2].hole, 'the plates on either side are untouched, floor to pin on both sides of the hole');
  }
  { // walking over the plates and strikes on somebody standing on one never touch them
    const m = dk(), [h, v] = m.fighters, D = m.special.deck;
    put(m, h, D.tiles[0].x0 - 20); h.intent.mx = 1; step(m, 150); h.intent.mx = -1; step(m, 150); h.intent.mx = 0;
    put(m, v, (D.tiles[1].x0 + D.tiles[1].x1) / 2); put(m, h, v.x - 36); h.face = 1; v.face = -1;
    for (let i = 0; i < 8; i++) { h.intent.atk = true; step(m); h.intent.atk = false; step(m, 14); }
    check(D.tiles.every(T => !T.cracks), 'walking across the plates and punching somebody standing on one: no crack');
  }
  { // a slam turned round before it comes down: no crack
    const m = dk(), [h, v] = m.fighters, D = m.special.deck, T = D.tiles[1], mid = (T.x0 + T.x1) / 2, dx = landDx(MOVES.bodySlam) * h.dims.height / 94;
    let cracks = 0, rev = 0; m.on('deckCrack', () => cracks++); m.on('reversal', () => rev++);
    put(m, h, mid - dx); put(m, v, h.x + 30); h.face = 1; v.face = -1; h.stats.crit = v.stats.crit = 0; m.combat.stagger(v, 3, h); step(m);
    m.wrestle.start(h, v, 'bodySlam', {});
    for (let i = 0; i < 150; i++) { const L = h.link; if (L && L.kind === 'move' && L.a === h && L.rev.open && !L.rev.tried) v.buf.dodge = .2; step(m); }
    check(rev === 1 && cracks === 0 && T.cracks === 0, 'a body slam aimed at a plate, turned round before it lands: no crack');
  }
  { // both over the plate when it goes: both fall, and the match goes on to a pin in the ring
    const m = dk({ seed: 21 }, 'simyeon', 'ai', 'ai'), [h, v] = m.fighters, D = m.special.deck, T = D.tiles[1];
    h.ai.behavior = v.ai.behavior = 'idle'; T.cracks = 1;
    slamAt(m, h, v, T.x1 - 6);
    const both = h.side === 'out' && v.side === 'out' && T.hole;
    h.ai.behavior = v.ai.behavior = null;
    let t = 0; while (m.phase !== 'end' && t < 300) { step(m); t += 1 / 60; }
    check(both && m.result && m.result.how === 'pin' && m.result.loser.side === 'in', `both over the plate as it goes: both through, and the match goes on to a pin in the ring (${Math.round(t)} s)`, JSON.stringify({ both, hs: h.side, vs: v.side, hx: h.x, x0: T.x0, x1: T.x1 }));
  }
  { // the ladders: W at the foot of either, W to climb, in at that end
    const m = dk(), [h, v] = m.fighters, D = m.special.deck, ar = m.arena;
    for (const side of [-1, 1]) {
      put(m, h, D.ladderX(side), 'out'); put(m, v, ar.mid - side * 120); step(m, 2);
      h.intent.jump = true; step(m); h.intent.jump = false; const on = h.st === 'LADDER';
      h.intent.up = true; for (let i = 0; i < 60 * 4 && h.side !== 'in'; i++) step(m); h.intent.up = false; step(m, 40);
      check(on && h.side === 'in' && h.st === 'IDLE' && sgn(h.x - ar.mid) === side, `the player climbs the ${side < 0 ? 'left' : 'right'} ladder back into the ring at that end`);
    }
    // the climber's foot to the one waiting at the head; the one at the head knocks them a step down, off at the third
    put(m, h, D.ladderX(-1), 'out'); step(m); h.intent.jump = true; step(m); h.intent.jump = false;
    h.climb.p = .8; D.place(h); put(m, v, ar.ropeL + 14); v.face = -1;
    let hit = 0; m.on('deckClimbHit', e => { if (e.v === v) hit++; }); h.intent.atk = true; step(m); h.intent.atk = false; step(m, 4);
    check(hit === 1 && v.st === 'STAGGER', 'J high on the ladder: the one waiting at its head is hit in the legs and staggers');
    const p0 = h.climb.p; m.special.struck(h, v, ATTACKS.jab, -1); const p1 = h.climb ? h.climb.p : -1; m.special.struck(h, v, ATTACKS.jab, -1); m.special.struck(h, v, ATTACKS.jab, -1);
    check(Math.abs(p0 - p1 - B.deckSlip) < 1e-9 && !h.climb && h.st === 'DOWN', 'a blow from the head knocks the climber a step down; the third in a row knocks them off');
  }
  { // the computer below takes the ladder that is not guarded (both ways round)
    for (const guard of [-1, 1]) {
      const m = dk({ seed: 31 }, 'simyeon', 'ai'), [h, v] = m.fighters, ar = m.arena, hx = guard < 0 ? ar.ropeL + 20 : ar.ropeR - 20;
      put(m, v, ar.mid, 'out'); put(m, h, hx);
      let side = 0, t = 0; while (v.side !== 'in' && t < 30) { put(m, h, hx); h.face = guard; step(m); t += 1 / 60; if (v.st === 'LADDER' && v.climb) side = v.climb.side; }
      check(v.side === 'in' && side === -guard && sgn(v.x - ar.mid) === -guard, `with the ${guard < 0 ? 'left' : 'right'} ladder's head guarded, the computer comes up the other one (${t.toFixed(1)} s)`);
    }
  }
  { // only a pin in the ring wins: none below, health 0 ends nothing
    const m = dk(), [h, v] = m.fighters, ar = m.arena;
    put(m, h, ar.mid - 60, 'out'); put(m, v, ar.mid - 30, 'out'); v.set('DOWN', { force: true }); v.downTime = 9; v.downClock = 0; v.hp = 0; v.dmgTaken = v.maxHp;
    h.buf.downEdge = .1; step(m, 30);
    check(!m.pin && m.phase === 'fight', 'below, down and out of health: no pin, no KO');
    put(m, h, ar.ropeL + 60); put(m, v, ar.ropeL + 92); v.set('DOWN', { force: true }); v.downTime = 9; v.downClock = 0; h.face = 1; step(m);
    h.buf.downEdge = .1; for (let i = 0; i < 60 * 5 && m.phase !== 'end'; i++) step(m);
    check(m.result && m.result.how === 'pin' && m.result.winner === h, 'the pin in the ring wins');
  }
  { // up and down never meet; a dive that goes through the hole does
    const m = dk(), [h, v] = m.fighters, D = m.special.deck, ar = m.arena, T = D.tiles[1];
    put(m, v, ar.mid - 150, 'out'); put(m, h, ar.mid - 150); h.face = 1; v.face = -1;
    let hits = 0; m.on('hit', e => { if (e.v === v) hits++; });
    for (let i = 0; i < 6; i++) { h.intent.atk = true; step(m); h.intent.atk = false; step(m, 16); }
    h.intent.grab = true; step(m); h.intent.grab = false; step(m, 10);
    check(hits === 0 && !h.link, 'in the ring over the one below: no blow and no grab reaches them');
    T.hole = true; put(m, v, (T.x0 + T.x1) / 2 + 10, 'out'); v.face = -1; put(m, h, T.x0 - 10); h.face = 1; step(m, 2);
    h.intent.mx = 1; h.intent.jump = true; step(m); h.intent.jump = false;   // a hop off the edge, steered in over the hole (held on, the jump clears it)
    let dove = false; for (let i = 0; i < 120; i++) { h.intent.mx = i < 10 ? 1 : 0; if (h.side === 'out' && !dove && h.fsm.is('JUMP', 'FALL')) { h.intent.atk = true; dove = true; } step(m); h.intent.atk = false; }   // in through the hole, then J
    check(hits >= 1 && h.side === 'out', 'a dive through the hole hits the one under it', JSON.stringify({ hits, side: h.side, st: h.st }));
  }
  { // a pin beside a hole (2026-12-03, second list): the one pinning kneels on whole floor, nobody goes through, the count runs
    const m = dk(), [h, v] = m.fighters, D = m.special.deck, ar = m.arena;
    D.tiles[1].hole = true;
    const T0 = D.tiles[0];
    put(m, v, T0.x1 + 6); v.set('DOWN', { force: true }); v.downTime = 9; v.downClock = 0; v.hp = 1; v.dmgTaken = v.maxHp;
    put(m, h, v.x + 16); h.face = -1; step(m);   // close in from the hole's side: kneeling on that side would be over the hole
    let falls = 0; m.on('holeFall', () => falls++);
    h.buf.downEdge = .1; step(m);
    const onFloor = !!m.pin && !D.holeAt(h.x) && h.x < v.x && h.face === 1;
    for (let i = 0; i < 60 * 5 && m.phase !== 'end'; i++) step(m);
    check(onFloor && !falls && m.result && m.result.how === 'pin' && m.result.winner === h, 'a pin beside a hole: the one pinning kneels on whole floor, nobody falls through, three counts', JSON.stringify({ onFloor, falls, how: m.result && m.result.how }));
    // on the strip of floor between two holes (one of the two kneels over an edge): no fall through in the count, nor
    // after a kick-out, nor at the bell
    for (const kick of [true, false]) {
      const m2 = dk(), [h2, v2] = m2.fighters, D2 = m2.special.deck;
      D2.tiles[0].hole = true; D2.tiles[1].hole = true;
      const mid2 = D2.tiles[0].x1 + B.deckTileGap / 2;
      put(m2, v2, mid2); v2.set('DOWN', { force: true }); v2.downTime = 9; v2.downClock = 0; v2.hp = 1; v2.dmgTaken = v2.maxHp;
      put(m2, h2, mid2 + 10); h2.face = -1; step(m2);
      let falls2 = 0; m2.on('holeFall', () => falls2++);
      h2.buf.downEdge = .1; step(m2);
      const pinned = !!m2.pin;
      if (kick) { step(m2, 70); if (m2.pin) m2.breakPin('kickout'); }
      for (let i = 0; i < 60 * 4 && m2.phase !== 'end'; i++) step(m2);
      const onFloor = !D2.holeAt(h2.x) && !D2.holeAt(v2.x) && h2.side === 'in' && v2.side === 'in';
      check(pinned && !falls2 && onFloor && (kick ? m2.phase === 'fight' : m2.result && m2.result.how === 'pin'), `a pin on the strip between two holes, ${kick ? 'kicked out' : 'to three'}: nobody falls through, both on the floor after`, JSON.stringify({ pinned, falls2, onFloor, hx: h2.x | 0, vx: v2.x | 0, phase: m2.phase }));
    }
  }
  { // 끌어올리기: K at the ladder's head with the other one high on it: the suplex over the ropes, down in the ring, pinned
    const m = dk(), [h, v] = m.fighters, D = m.special.deck, ar = m.arena;
    put(m, v, D.ladderX(1), 'out'); step(m); const on = D.climbStart(v, v.intent) && v.st === 'LADDER';
    v.climb.p = .3; D.place(v); put(m, h, D.headX(1) - 6); h.face = 1; step(m, 2);
    const low = !!D.haulTarget(h);
    h.intent.grab = true; step(m); h.intent.grab = false; step(m, 2);
    const noHaulLow = !h.link || h.link.move?.id !== 'deckHaul';
    check(on && !low && noHaulLow, 'low on the ladder: out of reach of the haul', JSON.stringify({ on, low, noHaulLow }));
    put(m, h, D.headX(1) - 6); h.face = 1; if (v.st !== 'LADDER') { put(m, v, D.ladderX(1), 'out'); step(m); D.climbStart(v, v.intent); }
    v.climb.p = .75; D.place(v); step(m, 20);
    let hauls = 0; m.on('deckHaul', e => { if (e.a === h && e.v === v) hauls++; });
    const ready = !!D.haulTarget(h);
    h.intent.grab = true; step(m); h.intent.grab = false;
    const moved = h.link && h.link.move && h.link.move.id === 'deckHaul';
    for (let i = 0; i < 160 && (h.link || v.st === 'GRABBED'); i++) step(m);
    step(m, 6);
    check(ready && moved && hauls === 1 && v.side === 'in' && v.st === 'DOWN' && !D.holeAt(v.x) && sgn(v.x - ar.mid) === 1 && v.x < ar.ropeR - 20, 'high on the ladder: K hauls them over the ropes with a suplex; they lie in the ring', JSON.stringify({ ready, moved, hauls, side: v.side, st: v.st, x: v.x | 0, rope: ar.ropeR }));
    for (let i = 0; i < 180 && (v.rag || !h.fsm.is('IDLE', 'MOVE')); i++) step(m);   // the body settles, the one hauling is up
    v.downTime = 9; v.downClock = 0; v.ai.pinMash = () => 0; h.x = v.x + 30; h.face = -1; h.buf.downEdge = .1; step(m);   // (walked over to them; this one does not kick out)
    for (let i = 0; i < 60 * 5 && m.phase !== 'end'; i++) step(m);
    check(m.result && m.result.how === 'pin' && m.result.winner === h, 'and pinned there, it counts to three');
  }
  { // the computer at a ladder's head hauls some climbs in and knocks others back; it never goes down after them over the ropes
    let hauls = 0, knocks = 0, n = 0, chase = 0;
    for (let s = 1; s <= 10; s++) {
      const m = dk({ seed: 40 + s }, 'simyeon', 'ai'), [h, v] = m.fighters, D = m.special.deck, ar = m.arena;
      put(m, h, D.ladderX(1), 'out'); put(m, v, ar.ropeR - 40); h.dmgTaken = h.maxHp * .5;
      let hauled = false, knocked = false; m.on('deckHaul', e => { if (e.v === h) hauled = true; }); m.on('climbSlip', e => { if (e.v === h) knocked = true; });
      for (let i = 0; i < 60 * 6 && !hauled && !knocked && h.side === 'out'; i++) {
        h.intent.up = h.st === 'LADDER'; h.intent.jump = h.st !== 'LADDER' && h.ground && Math.abs(h.x - D.ladderX(1)) < 10 && i % 20 === 0;
        if (h.st !== 'LADDER' && Math.abs(h.x - D.ladderX(1)) > 10) h.intent.mx = sgn(D.ladderX(1) - h.x); else h.intent.mx = 0;
        step(m); h.intent.jump = false;
        if (v.side === 'out') chase++;
      }
      n++; if (hauled) hauls++; if (knocked) knocks++;
    }
    check(hauls >= 2 && knocks >= 2 && !chase, `the computer at the head, the climber half worn: hauls ${hauls}/${n}, knocks back ${knocks}/${n}, never goes down after them`, JSON.stringify({ hauls, knocks, chase }));
  }
  { // the computer against the computer: plates go, both ladders are used, every match ends with a pin in the ring.
    // 16 matches: plates gone swing a lot from one set of 8 to the next (1 to 7 at 2026-12-03's HEAD, seeds 1-48)
    let ended = 0, n = 0, holes = 0; const ups = { '-1': 0, '1': 0 };
    for (let s = 1; s <= 16; s++) {
      const m = new MatchManager({ mode: 'pin', special: 'deck', arena: 'deck9', rules: { ko: false, pin: true, ringOut: 'none' }, seed: s * 23, skipIntro: true, entrants: [{ char: 'simyeon', ctrl: 'ai', difficulty: 'expert' }, { char: 'heugik', ctrl: 'ai', difficulty: 'hard' }] });
      m.on('deckCollapse', () => holes++); m.on('deckClimbTop', e => ups[e.side]++);
      let t = 0; while (m.phase !== 'end' && t < 600) { m.update(1 / 60); t += 1 / 60; }
      n++; if (m.result && m.result.how === 'pin' && m.result.loser.side === 'in') ended++;
    }
    check(ended === n && holes >= 3 && ups['-1'] > 0 && ups['1'] > 0, `computer against computer: ${ended}/${n} pins in the ring, ${holes} plates gone, ladders up left ${ups['-1']} / right ${ups['1']} times`);
  }
}
// ---- 10F 고동's iron man and 7F 백안's two falls (2026-12-03, second list): one fall up, then out of the ring to the bell
// won it. Now ten out there is a fall to the one inside, the count goes down slowly back in, and a double count out is no fall
{
  const G = matchStep('godong', 0), BA = matchStep('baegan', 1);
  check(G.rules.ringOut === 'count' && BA.rules.ringOut === 'count' && /10카운트/.test(G.rule) && /10카운트/.test(BA.rule), '고동\'s iron man and 백안\'s two falls count a fighter out of the ring, and say so', JSON.stringify([G.rules, BA.rules]));
  const iron = (bCtrl = 'ai') => { const m = mk({ iron: 300, rules: G.rules, foe: { boss: true, difficulty: 'expert' } }, 'rookie', 'godong', bCtrl); return { m, h: m.fighters[0], g: m.fighters[1] }; };
  const outside = (m, f, x) => { f.set('IDLE', { force: true }); f.side = 'out'; f.x = x; f.y = m.arena.floorY; f.ground = true; f.vx = 0; f.wasIn = true; };
  { // a fall up, then out on the floor and waiting there: counted out, 고동 has the fall, and the match goes on
    const { m, h, g } = iron();
    m.special.score[h.team] = 1;
    outside(m, h, m.arena.ropeL - 140);
    h.geyCd = 1e9;   // (the count itself: 고동's geyser, which throws a lingerer back in first since 2026-12-05, held off here)
    let fell = null, gIn = 0, n = 0; m.on('fall', e => { if (!fell) fell = e; });
    for (; n < 60 * 16 && !fell; n++) { h.intent.mx = 0; step(m); if (g.side === 'in') gIn++; }
    check(fell && fell.winner === g && m.phase !== 'end' && m.special.score[g.team] === 1 && m.special.score[h.team] === 1, `1:0 up and out of the ring: counted out at 10 (${(n / 60).toFixed(1)} s), 고동 takes the fall, 1:1, the match goes on`, JSON.stringify({ fell: !!fell, w: fell && fell.winner.name, ph: m.phase, sc: m.special.score }));
    check(gIn / n > .9, `고동 waits for the count in the ring (inside ${Math.round(100 * gIn / n)}% of it)`);
  }
  { // 2026-12-05: waiting out there for the count is cut short: 고동's geyser throws them back over the ropes before ten
    const { m, h } = iron();
    m.special.score[h.team] = 1;
    outside(m, h, m.arena.ropeL - 140);
    let fell = null, thrown = null, n = 0; m.on('fall', e => { if (!fell) fell = e; }); m.on('geyserThrow', e => { if (e.v === h && thrown == null) thrown = n / 60; });
    for (; n < 60 * 16 && !fell && h.side !== 'in'; n++) { h.intent.mx = 0; step(m); }
    check(thrown != null && !fell && h.outCount < B.countMax, `1:0 and out of the ring: 고동's geyser throws them back in at ${thrown && thrown.toFixed(1)} s, before the count of ten`, JSON.stringify({ thrown, fell: !!fell, c: h.outCount }));
  }
  { // in and out again does not wait out the clock: back in the ring the count goes down a second a second
    const { m, h } = iron('dummy');
    m.fighters[1].ai.behavior = 'idle';
    h.outCount = 9; h.set('IDLE', { force: true }); h.side = 'in'; h.x = m.arena.mid - 100; h.y = m.arena.matY; h.ground = true;
    step(m, 150);
    const left = h.outCount;
    const s = mk({}, 'rookie', 'taesan'), hs = s.fighters[0];
    hs.outCount = 9; step(s, 150);
    check(left > 6 && left < 7.2 && hs.outCount === 0, `2.5 s back in the ring: the count goes from 9 to ${left.toFixed(1)} (a single match: to ${hs.outCount})`);
  }
  { // both out to ten: nobody's fall, both back in the middle
    const { m, h, g } = iron('dummy');
    g.ai.behavior = 'idle';
    m.special.score[h.team] = 1;
    outside(m, h, m.arena.ropeL - 140); outside(m, g, m.arena.ropeR + 140);
    h.outCount = g.outCount = B.countMax - .02;
    let dbl = 0, fell = 0; m.on('doubleOut', () => dbl++); m.on('fall', () => fell++);
    step(m, 5);
    check(dbl === 1 && !fell && m.phase !== 'end' && m.special.score[h.team] === 1 && !m.special.score[g.team] && h.side === 'in' && g.side === 'in' && h.outCount === 0, 'both counted out together: no fall, the score stays 1:0, both back in the ring', JSON.stringify({ dbl, fell, ph: m.phase, sc: m.special.score, h: h.side, g: g.side }));
  }
  { // 백안's second match the same: one pin up and out of the ring is a fall for him
    const m = new MatchManager({ mode: BA.mode, falls: BA.falls, rules: BA.rules, arena: 'hall', seed: 4, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'baegan', ctrl: 'ai', difficulty: 'expert', boss: true }] });
    step(m, 20);
    const h = m.fighters[0], b = m.fighters[1];
    m.special.score[h.team] = 1;
    outside(m, h, m.arena.ropeL - 140);
    let fell = null; m.on('fall', e => { if (!fell) fell = e; });
    for (let n = 0; n < 60 * 16 && !fell; n++) step(m);
    check(fell && fell.winner === b && m.phase !== 'end', '백안\'s two falls: one pin up and out of the ring, he takes a fall', JSON.stringify({ fell: !!fell, ph: m.phase }));
  }
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
