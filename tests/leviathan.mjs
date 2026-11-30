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
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
