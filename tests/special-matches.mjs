// The career's special matches, built the way WorldScene builds them, for careers in the middle of things (the rubber
// band on, champion or not, buffs, fatigue, a grown BLACK ROPE): every number finite, everybody on the HUD, HP that goes
// down, a computer that always has somebody to fight; the guards that keep a broken number from spreading; the gang's
// turns. Play report 2026-12-02: rival and BLACK ROPE matches with no HP bar, HP that never went down, idle opponents
// (brMods grew a partial stat table: grapple power undefined x growth = NaN). Run: node tests/special-matches.mjs
import { MatchManager } from '../src/combat/MatchManager.js';
import { AIController } from '../src/combat/AIController.js';
import { CHARACTERS } from '../src/data/characters.js';
import { LOOKS } from '../src/data/looks.js';
import { RNG } from '../src/core/util.js';
import { Career } from '../src/world/CareerManager.js';
import { WorldScene } from '../src/world/WorldScene.js';
import { BR, brState, brRival, brMods, brRaidLineup, brOffer } from '../src/world/blackRope.js';
import { rvState } from '../src/world/rivalStory.js';
import { Save } from '../src/core/SaveManager.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const finite = s => Object.values(s).every(v => typeof v !== 'number' || Number.isFinite(v));
const world = c => Object.assign(Object.create(WorldScene.prototype), { c, game: { settings: { entrance: 0 } }, player: { x: 600 } });
for (const k of ['save3', 'save3.chk']) Save.del(k);

// a career somewhere in the middle: seed 0 is a fresh one (no rubber band at all)
function career(seed) {
  const c = Career.create(3, { name: '검증', style: 'all', look: LOOKS.rookie }), d = c.d;
  d.day = 9; d.flags.metBoss = 1;
  brState(d).stage = 'ACTIVE'; brState(d).metDay = 0;
  if (!seed) return c;
  const r = new RNG(seed);
  d.level = 2 + Math.floor(r.next() * 20); d.season = r.chance(.3) ? 2 : 1;
  for (const k of Object.keys(d.lv)) d.lv[k] = Math.floor(r.next() * 10);
  d.dda = -.25 + r.next() * .65; d.ddaBoss = .05 + r.next() * .35;   // the strong band always on: that was the broken one
  d.fame = 20 + Math.floor(r.next() * 90); d.fatigue = Math.floor(r.next() * 90);
  d.record.w = 3 + Math.floor(r.next() * 20); d.record.streak = Math.floor(r.next() * 6);
  d.flags.rivalWins = Math.floor(r.next() * 3);
  if (r.chance(.4)) d.flags.champion = true;
  if (r.chance(.5)) d.buffs = { atk: 1.1, guard: .9, finStart: 20 };
  for (const id of BR.ids) { const R = brRival(d, id); R.l = Math.floor(r.next() * 7); }   // grown on their losses to you
  return c;
}
const rvCh = (c, ch) => { rvState(c.d).ch = ch; c.d.habit = { 'air:dropkick': 9, 'run:lariat': 4 }; return world(c).matchConfig('official', c.rivalTerms({})); };
const brMk = (e, kind, x) => ({ opp: e.id, oppName: CHARACTERS[e.id].name, kind, mode: 'single', difficulty: 'hard', ...x });
const MATCHES = {
  // 서도현's five chapters (2026-12-03): one on one, each its own place and rule, with a studied habit from the second on
  'rival 1 pier': c => rvCh(c, 0),
  'rival 2 gym pins': c => rvCh(c, 1),
  'rival 3 two falls': c => rvCh(c, 2),
  'rival 4 ladder': c => rvCh(c, 3),
  'rival 5 knot': c => rvCh(c, 4),
  'LOBBY BRAWL with 서도현': c => world(c).matchConfig('brRaid', { opp: 'brLeader', oppName: BR.name, kind: 'brRaid', lineup: brRaidLineup(c), reward: 0, fame: 0, help: 1 }),
  'BLACK ROPE match': c => world(c).matchConfig('official', brOffer(c, brMk) || brMk({ id: 'brPower' }, 'brmatch', { br: 1, arena: 'pier' })),
  'BLACK ROPE leader': c => world(c).matchConfig('official', brMk({ id: 'brLeader' }, 'brmatch', { br: 1, arena: 'hall' })),
  'LOBBY BRAWL raid': c => world(c).matchConfig('brRaid', { opp: 'brLeader', oppName: BR.name, kind: 'brRaid', lineup: brRaidLineup(c), reward: 0, fame: 0 }),
  'revenge': c => world(c).matchConfig('revenge', { opp: 'taesan', oppName: '강태산', kind: 'revenge' }),
  'dock gang': c => world(c).matchConfig('brawl', { kind: 'brawl' }),
  'title': c => world(c).matchConfig('title', { opp: 'taesan', oppName: '강태산', kind: 'title', mode: 'single', arena: 'dome', title: 1, falls: 2, bossPhases: 1, difficulty: 'hard' }),
  'Fog King challenge': c => world(c).matchConfig('title', { kind: 'fogChallenge', challenge: 'title', opp: 'fogking', oppName: '안개왕', mode: 'single', arena: 'dome', title: 1, defense: 1, bossPhases: 1, difficulty: 'hard' }),
  '야항의 왕': c => world(c).matchConfig('yahangKing', { opp: 'fogking', oppName: '안개왕', kind: 'yahangKing' }),
  '선항 special 1:3': c => world(c).matchConfig('oceanSpecial', { opp: 'owchief', oppName: '선항 레슬링', kind: 'oceanSpecial', was: 'taesan' }),
  'weekly final': c => world(c).matchConfig('weekly', { opp: 'neon', oppName: '네온 제이', kind: 'weekly', mode: 'single', arena: 'hall' }),
  'dojo': c => world(c).matchConfig('dojo', { opp: 'haneul', oppName: '윤하늘', kind: 'dojo', mode: 'single', arena: 'gym' }),
  'money in the bank': c => world(c).matchConfig('official', { opp: 'taesan', oppName: '강태산', kind: 'official', mitb: 1, mitbFoe: 'taesan', mode: 'single', arena: 'dome' }),
  'tag': c => world(c).matchConfig('official', { opp: 'dueok', oppName: '두억', kind: 'official', mode: 'tag', arena: 'pier' }),
  'BLACK ROPE run-in': c => { const cfg = world(c).matchConfig('official', { opp: 'taesan', oppName: '강태산', kind: 'official', mode: 'single', arena: 'hall' }); cfg.events = [{ kind: 'rivalRunIn', who: 'brPower', at: 4, noContest: 0 }]; return cfg; },
  'revenge finisher run-in': c => { const cfg = world(c).matchConfig('official', { opp: 'taesan', oppName: '강태산', kind: 'official', mode: 'single', arena: 'hall' }); cfg.events = [{ kind: 'revengeFinisher', who: 'brShow', at: 4, claim: () => true }]; return cfg; },
  'cash-in on the champion': c => { const cfg = world(c).matchConfig('official', { opp: 'taesan', oppName: '강태산', kind: 'official', mode: 'single', arena: 'hall' }); cfg.cashIn = { entrant: { char: 'brSpeed', ctrl: 'ai', difficulty: 'hard' }, claim: () => true }; return cfg; },
};

// ---- the cause: the rubber band hands brMods only hp, atk and stun
{
  const c = career(3), R = brRival(c.d, 'brPower'); R.l = 6;
  const part = c.ddaFor('brPower', true).stats, M = brMods(c, 'brPower', part), C = CHARACTERS.brPower.stats;
  check(part && !('grp' in part), 'the rubber band\'s table is partial (hp, atk, stun)', JSON.stringify(part));
  check(finite(M.stats) && Object.keys(C).every(k => k in M.stats), 'BLACK ROPE growth on it: every stat there and a number', JSON.stringify(M.stats));
  check(M.growth > 0 && Math.abs(M.stats.grp - C.grp * (1 + M.growth * BR.growth * .5)) < 1e-9 && Math.abs(M.stats.hp - part.hp * (1 + M.growth * BR.growth)) < 1e-9, 'grapple power grows from the character\'s, HP from the rubber band\'s');
  const legacy = brRival(c.d, 'brTech'); delete legacy.learned; delete legacy.l;
  let old = null; try { old = brMods(c, 'brTech', part).stats; } catch (e) { old = e.message; }
  check(old && typeof old === 'object' && finite(old), 'an old rival record without learned/l still gives numbers', String(old));
}

// ---- every special match, four careers
const SEC = 15;
for (const seed of [0, 3, 7, 11]) {
  for (const [name, make] of Object.entries(MATCHES)) {
    const label = `${name} (career ${seed})`, c = career(seed);
    let cfg; try { cfg = make(c); } catch (e) { check(false, label + ': the config builds', e.stack); continue; }
    const m = new MatchManager({ ...cfg, seed: 100 + seed, skipIntro: true });
    const faults = []; m.on('fault', e => faults.push(`${e.why} ${e.f && e.f.name} ${JSON.stringify(e.info || {})}`));
    const built = m.faults;
    const h = m.human; if (h) h.ai = new AIController(h, 'hard', m.rng);
    const hp0 = new Map(m.fighters.map(f => [f, f.hp])), idle = new Map(), seen = new Map();
    let hudMiss = 0;
    for (let i = 0; i < SEC * 60 && m.phase !== 'end'; i++) {
      m.update(1 / 60);
      if (m.phase !== 'fight') continue;
      for (const f of m.fighters) {
        if (!hp0.has(f)) hp0.set(f, f.hp);
        if (f.gone || f.guest || f.downedAtStart) continue;
        if (m.mode !== 'tag' && !m.fighters.filter(o => !o.gone && !o.guest).includes(f)) hudMiss++;
        if (f.ai && f !== h && f.alive && f.st !== 'TAGWAIT' && !m.storyHold && m.fighters.some(o => f.isFoe(o) && o.alive && !o.eliminated && o.st !== 'TAGWAIT' && !o.entering)) {
          seen.set(f, (seen.get(f) || 0) + 1);
          if (f.ai.goal && f.ai.goal.name === 'idle') idle.set(f, (idle.get(f) || 0) + 1);
        }
      }
    }
    const nums = m.fighters.every(f => finite(f.stats) && [f.hp, f.maxHp, f.stun, f.maxStun, f.fin].every(Number.isFinite));
    const lost = m.fighters.some(f => !f.guest && !f.downedAtStart && hp0.get(f) - f.hp > .5);
    const idleOnes = [...seen].filter(([f, n]) => (idle.get(f) || 0) > n * .05).map(([f, n]) => `${f.name} ${(idle.get(f) / n * 100).toFixed(0)}%`);
    const ok = !built && !faults.length && nums && lost && !hudMiss && !idleOnes.length;
    check(ok, label + `: numbers finite, HP goes down, everybody on the HUD, nobody without a target (${m.fighters.length} in it)`,
      JSON.stringify({ built, faults: faults.slice(0, 3), nums, lost, hudMiss, idleOnes, hp: m.fighters.map(f => f.name + ' ' + f.hp) }));
  }
}

// ---- the guards: a broken number is reported and goes no further
{
  const m = new MatchManager({ mode: 'single', arena: 'hall', seed: 4, skipIntro: true, entrants: [{ char: 'rookie', ctrl: 'human' }, { char: 'brPower', ctrl: 'ai', stats: { hp: 120, grp: NaN } }] });
  const [h, v] = m.fighters;
  check(m.faults === 1 && v.stats.grp === CHARACTERS.brPower.stats.grp && v.maxHp === 120 * (v.maxHp / 120), 'a NaN stat at the start: the character\'s own value, one fault');
  const before = h.hp;
  m.combat.damage(h, NaN, NaN, v);
  check(h.hp === before && Number.isFinite(h.stun) && m.faults === 2, 'NaN damage: HP and stun untouched, one fault');
  m.update(1 / 60); const good = h.hp;
  h.hp = NaN; h.stun = Infinity;
  m.update(1 / 60);
  check(Number.isFinite(h.hp) && Math.abs(h.hp - good) < 5 && h.stun === Math.min(h.stun, h.maxStun) && Number.isFinite(h.stun) && m.faults === 3, 'HP that turned NaN mid-match: back to the last good value, one fault', `${h.hp} ${h.stun} ${m.faults}`);
}

// ---- the gang's turns: a turn that comes while two are already on the foe waits for the first free spot
{
  let longest = 0, worst = '';
  for (let seed = 1; seed <= 6; seed++) {
    const c = career(0);   // (the rival's crew is gone, 2026-12-03: BLACK ROPE's raid has the turns now)
    const m = new MatchManager({ ...world(c).matchConfig('brRaid', { opp: 'brLeader', oppName: BR.name, kind: 'brRaid', lineup: brRaidLineup(c), reward: 0, fame: 0 }), seed: seed * 11, skipIntro: true });
    const h = m.human; h.ai = new AIController(h, 'normal', m.rng);
    const run = new Map();
    for (let i = 0; i < 60 * 60 && m.phase !== 'end'; i++) {
      m.update(1 / 60);
      for (const f of m.fighters) if (f.waitTurn) { const n = f.ai.goal && f.ai.goal.name === 'hangBack' ? (run.get(f) || 0) + 1 : 0; run.set(f, n); if (n > longest) { longest = n; worst = `${f.name} seed ${seed}`; } }
    }
  }
  check(longest / 60 < 12, `LOBBY BRAWL: no crew member stands back longer than 12 s at a stretch (longest ${(longest / 60).toFixed(1)} s, ${worst})`);
}

for (const k of ['save3', 'save3.chk']) Save.del(k);
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
