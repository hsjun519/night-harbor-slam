// 2026-12-06: the strong bosses against running attacks (고동 · 심연 stand them while their stun gauge holds; the bosses with
// ai.runRead read the one they keep seeing), and the phases worn on the body (고동's mask and cloak, 심연's cloak) instead of a
// '2페이즈' caption. Run: node tests/boss1206.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { BALANCE as B, ATTACKS } from '../src/data/balance.js';
import { startAttack } from '../src/combat/CharacterController.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { LOOKS } from '../src/data/looks.js';
import { CHARACTERS } from '../src/data/characters.js';
import { SHIP_MATCH } from '../src/world/leviathan.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const step = (m, n = 1) => { for (let i = 0; i < n; i++) m.update(1 / 60); };

// the floor's real match config, the player human
function ship(key, stepN = 0, seed = 5, keepSpecial = false) {
  const c = Career.create(1, { name: '등대', style: 'all', look: LOOKS.rookie }); c.d.level = 16;
  const W = Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 }, input: { label: a => a } }, player: { x: 600 }, npcs: [] });
  const cfg = W.matchConfig('ship', { key, step: stepN, kind: 'ship', opp: SHIP_MATCH[key].opp });
  Object.assign(cfg, { seed, skipIntro: true, entrances: { short: 0, only: [] }, cageDrop: 0 }, keepSpecial ? {} : { special: null });
  const m = new MatchManager(cfg);
  step(m, 30);
  return { m, me: m.fighters[0], b: m.fighters[1], ar: m.arena };
}
// a running attack lands on him from 30 px
function runAt(m, me, b, ar) {
  if (me.rag) me.dropRag(); if (b.rag) b.dropRag();
  me.side = b.side = 'in'; me.x = ar.mid - 30; b.x = ar.mid + 10; me.y = b.y = ar.matY; me.vx = b.vx = 0; me.face = 1; b.face = -1;
  me.set('IDLE', { force: true }); b.set('IDLE', { force: true }); b.inv = 0;
  const ev = []; const off = ['runBrace', 'runRead', 'hit'].map(k => m.on(k, e => ev.push([k, e])));
  me.running = true; startAttack(me, ATTACKS[me.char.run] || ATTACKS.lariat);
  for (let i = 0; i < 40; i++) { if (b.ai) b.intent.atk = b.intent.grab = false; step(m); }
  off.forEach(o => o());
  return ev;
}

{ // 고동 and 심연 stand a running attack; the runner bounces off
  for (const key of ['godong', 'simyeon']) {
    const { m, me, b, ar } = ship(key);
    b.ai = null; b.ctrl = 'dummy';
    const hp = b.hp, ev = runAt(m, me, b, ar);
    const braced = ev.some(([k]) => k === 'runBrace');
    check(braced && !b.rag && b.st !== 'DOWN' && b.hp < hp, `${CHARACTERS[key].name}: a running attack rocks him back, he stays up (and takes ${B.runBraceHp * 100}%)`, JSON.stringify({ braced, st: b.st }));
    check(me.st === 'HITSTUN' || ev.some(([k, e]) => k === 'runBrace' && e.a === me), 'and the one who ran in bounces off him');
    // his stun gauge broken low: the same attack takes him down
    step(m, 60); b.stun = b.maxStun * (B.runBraceStun - .1);
    const ev2 = runAt(m, me, b, ar);
    check(!ev2.some(([k]) => k === 'runBrace') && (b.rag || b.st === 'HITSTUN' || b.st === 'DOWN'), 'under 30% stun he goes down to it like anybody', b.st);
  }
  { // 묵해 (no brace) still goes down
    const { m, me, b, ar } = ship('mukhae'); b.ai = null; b.ctrl = 'dummy';
    const ev = runAt(m, me, b, ar);
    check(!ev.some(([k]) => k === 'runBrace') && (b.rag || b.st === 'HITSTUN'), '묵해 does not brace');
  }
}
{ // the boss reads the running attack he keeps seeing: never the first one, often by the fourth
  const tally = key => { let first = 0, later = 0, laterN = 0;
    for (let s = 0; s < 10; s++) {
      const { m, me, b, ar } = ship(key, 0, 40 + s);
      for (let t = 0; t < 5; t++) {
        step(m, 160); b.stun = b.maxStun; b.counterCd = 0; b.runReadAt = -99; me.hp = me.maxHp; b.hp = b.maxHp;
        if (m.phase !== 'fight') break;
        const r = runAt(m, me, b, ar).some(([k]) => k === 'runRead');
        if (t === 0) first += r; else if (t >= 3) { later += r; laterN++; }
      }
    }
    return { first, later, laterN };
  };
  const R = {};
  for (const key of ['godong', 'simyeon', 'mukhae']) {
    const T = R[key] = tally(key);
    // 고동 far less since 2026-12-06 ('he counters the running J too much': runRead .65 -> .25)
    const lo = key === 'godong' ? 1 : T.laterN * .25, hi = key === 'godong' ? T.laterN * .45 : T.laterN;
    check(T.first === 0 && T.later >= lo && T.later <= hi, `${CHARACTERS[key].name} reads the running attack: first ${T.first}/10, 4th-5th ${T.later}/${T.laterN}`);
  }
  check(R.godong.later < R.simyeon.later, '고동 reads it less than 심연 now');
  const { m, me, b, ar } = ship('baegan', 0); void m; void me; void ar;
  check(CHARACTERS.haemu.ai.runRead == null && CHARACTERS.baegan.ai.runRead < CHARACTERS.mukhae.ai.runRead && b, 'the lower floors read it less or not at all');
}
{ // 고동's mask: cracked, half gone with the cloak and coat flung off and his name, then his face; only when he stands again
  const { m, b } = ship('godong');
  const stages = []; m.on('bossStage', e => stages.push(e.phase));
  let caption = 0; m.on('bossPhase', e => { if (!e.staged) caption++; });
  check(b.look === LOOKS.godongMask && b.name === '가면을 쓴 사내' && !b.unmaskTo, '고동 starts masked and cloaked, and stays so after the entrance');
  b.ai = null; b.ctrl = 'dummy';
  b.set('DOWN', { force: true }); b.downClock = 3;
  m.special.bossUp(b, 'fall');
  step(m, 2);
  check(b.bossPhase === 2 && b.look === LOOKS.godongMask, 'a fall: phase 2, but nothing shows while he lies there');
  b.set('IDLE', { force: true }); step(m, 2);
  check(b.look === LOOKS.godongCrack && stages.join() === '2' && b.inv > 0, 'on his feet: the mask cracks (a beat with nothing landing)');
  m.special.bossUp(b, 'fall'); step(m, 2);
  check(b.look === LOOKS.godongHalf && b.name === '고동' && !b.look.capeAlways && b.look.head.shard, 'the next fall: the lower half of the mask breaks away, the cloak and the navy coat come off, his name');
  check(b.look.coat && b.look.epaulet, 'the white captain\'s coat and the epaulettes stay on');
  m.special.bossUp(b, 'fall'); step(m, 2);
  check(b.look === LOOKS.godongBlaze && b.look.head.eyeGlow && !b.look.head.shard && stages.join() === '2,3,4' && caption === 0, 'the last: his own face, fire in the eyes; no phase caption at any point');
  check(b.burn === 3, 'and the fire has spread from his fists to his arms and back (burn 3)');
}
{ // 심연: the cloak in both of his matches, thrown off at 70% health
  for (const st of [0, 1]) {
    const { m, b } = ship('simyeon', st);
    check(b.look === LOOKS.simyeonCloak && b.look.capeAlways && m.special.boss && m.special.boss.max === 2, `심연 ${st + 1}경기: he walks out under a cloak`);
    let thrown = null; m.on('bossStage', e => { thrown = e.S.throw; });
    b.ai = null; b.ctrl = 'dummy'; b.hp = b.maxHp * .65; b.set('IDLE', { force: true });
    step(m, 3);
    check(b.bossPhase === 2 && b.look === LOOKS.simyeon && thrown && thrown.length === 1, 'under 70%: the cloak is flung off, the coat stays');
  }
  const { b } = ship('simyeon', 0);
  check(b.aiBoost >= .15 && ship('simyeon', 1).b.aiBoost > ship('mukhae').b.aiBoost, '심연 is sharper than 묵해 below him (AI boost)', `${b.aiBoost}`);
}
{ // 심연 in the cage starts no climb out he cannot finish: the player would be up the wall with a hand on his leg before he
  // is over the top (pulled off, he lay there while they climbed out: nearly every win against him)
  const lay = (m, me, b, ar) => {
    for (const f of [me, b]) { if (f.rag) f.dropRag(); f.side = 'in'; f.y = ar.matY; f.vx = f.vy = 0; f.ground = true; f.inv = 0; }
    b.x = ar.ropeR - 30; me.x = ar.ropeL + 50; b.face = -1; b.set('IDLE', { force: true });
    me.hp = me.maxHp * .4; me.set('DOWN', { force: true }); me.downClock = 0; me.downTime = 2;
  };
  const { m, me, b, ar } = ship('simyeon', 0, 21, true);
  lay(m, me, b, ar);
  check(m.rules.cage && b.ai && b.char.ai.calm && !b.ai.cageOutInTime(me), '심연 by the wall, the worn-out player across the cage down 2 more seconds: not time enough to climb out');
  me.downTime = 12;
  check(b.ai.cageOutInTime(me), 'down 12 more seconds: he would be over first');
  let climbs = 0;   // in play, eight times over (before this, he went up the wall in 3 of these 8)
  for (let seed = 21; seed < 29; seed++) {
    const r = ship('simyeon', 0, seed, true);
    lay(r.m, r.me, r.b, r.ar);
    for (let i = 0; i < 240; i++) { step(r.m); if (r.b.st === 'CAGE_CLIMB') { climbs++; break; } }
  }
  check(climbs === 0, `in play: he stays in and goes after them (${climbs} of 8 up the wall)`);
}

console.log(fails ? `${fails} FAIL` : 'ALL OK');
process.exit(fails ? 1 : 0);
