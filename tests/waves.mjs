// THE THREE WAVES' scripts on the cutscene engine: every scene builds, plays and skips without throwing; everybody who
// speaks or walks on exists; the story's changes still happen when a scene is skipped. Run: node tests/waves.mjs
import { Career } from '../src/world/CareerManager.js';
import { Save } from '../src/core/SaveManager.js';
import { Cutscene } from '../src/world/Cutscene.js';
import { Actor } from '../src/world/Actor.js';
import { NPCS } from '../src/world/npcs.js';
import { CHARACTERS } from '../src/data/characters.js';
import { LOCATIONS } from '../src/world/locations.js';
import * as W1 from '../src/world/wave1.js';
import * as W2 from '../src/world/wave2.js';
import * as W3 from '../src/world/wave3.js';
import { newWaveCine } from '../src/world/endingStory.js';
import { oceanTalk } from '../src/world/waveTalk.js';
import { talk } from '../src/world/npcs.js';
import { harborBegin } from '../src/world/harbor.js';

let fails = 0;
const check = (ok, what, extra = '') => { if (ok) console.log('ok  ', what); else { fails++; console.log('FAIL', what, extra); } };
const look = { build: 'athletic', skin: 'tan', head: { face: 'square', hair: 'side', hairCol: '#222' }, top: { kind: 'none' }, bottom: { kind: 'tights', c1: '#157f8c', c2: '#ffd65a' }, boots: { c1: '#222' } };
const fresh = st => { for (const k of ['save3', 'save3.chk']) Save.del(k); const c = Career.create(3, { name: '파도', style: 'all', look }); c.d.flags.champion = true; c.d.day = 9; c.d.ow = Object.assign({ cleared: {} }, st); return c; };
const STEP_KEYS = new Set(['at', 'x', 'cam', 'dur', 'spawn', 'face', 'stance', 'look', 'keep', 'walk', 'to', 'speed', 'dir', 'say', 'title', 'sub', 'caption', 'shake', 'flash', 'sfx', 'music', 'wait', 'bars', 'act', 'remove', 'sky', 'fx', 'dark', 'hide', 'with', 'when', 'y']);
function fakeW(c, loc = 'lobby', x = 600) {
  const W = { c, loc, npcs: [], camX: 0, dialog: null, t: 0, toasts: [], player: new Actor(look, { x }), game: { audio: { sfx() {}, music() {} }, screen: { shake() {}, flash() {}, focus() {}, unfocus() {} }, input: { down: () => false } },
    get L() { return LOCATIONS[this.loc]; },
    say(steps) { this.dialog = { steps, update() {} }; for (const s of steps) if (s && s.act) s.act(this); }, enter(id, x2) { if (!LOCATIONS[id]) throw new Error('no place ' + id); this.loc = id; this.player.x = x2; this.npcs = []; }, toast(t) { this.toasts.push(t); }, playCine() {}, startMatch() { this.started = (this.started || 0) + 1; } };
  return W;
}
// everybody a script puts on stage or lets speak must exist (a spawn of an unknown id would crash the town)
function cast(script, where) {
  const bad = [];
  const look1 = (s, k) => { if (s[k] && s[k] !== 'me' && !NPCS[s[k]] && !CHARACTERS[s[k]]) bad.push(`${k}:${s[k]}`); };
  for (const s of script) {
    for (const k in s) if (!STEP_KEYS.has(k)) bad.push('step:' + k);
    look1(s, 'spawn'); if (typeof s.dir === 'string') look1(s, 'dir');
    if (s.at && !LOCATIONS[s.at]) bad.push('at:' + s.at);
    for (const t of s.say || []) { if (t.who && t.who !== 'me' && !NPCS[t.who]) bad.push('who:' + t.who); for (const ch of t.choice || []) for (const g of ch.go || []) if (g.who && g.who !== 'me' && !NPCS[g.who]) bad.push('who:' + g.who); }
  }
  check(!bad.length, `${where}: every step and everybody in it exists`, bad.join(' '));
}
function play(name, c, build, loc = 'lobby') {
  const W = fakeW(c, loc), script = build(W);
  cast(script, name);
  let err = null;
  try { const S = new Cutscene(W, script); S.start(); for (let i = 0; i < 90 && !S.done; i++) { S.update(1 / 60); if (W.dialog && i % 20 === 19) W.dialog = null; } if (!S.done) S.skip(); } catch (e) { err = e; }
  check(!err, `${name}: plays and skips`, err && err.stack);
  return W;
}
// ---- wave 1
{ const c = fresh({ state: 'CHAMPION_CELEBRATION' }); play('ceremony', c, W1.ceremonyCine); check(c.d.flags.ceremony === 1, 'the ceremony is remembered'); }
{ const c = fresh({ state: 'INVASION_WARNING', heard: 0 }); play('the omens', c, W1.warningCine, 'street'); check(c.d.ow.heard > 0, 'the horn is heard (even when skipped)'); }
{ const c = fresh({ state: 'FIRST_INVASION_PENDING' }); let fought = 0; play('the first wave', c, W => W1.invasionCine(W, () => fought++), 'arena'); check(fought === 1, 'it hands over to the special match'); }
{ const c = fresh({ state: 'FIRST_INVASION' }); const W = play('after the special match', c, W => W1.afterSpecialCine(W, false), 'arena'); check(W.toasts.some(t => t.includes('승선구')), 'the goal: the gangway'); }
{ const c = fresh({ state: 'FIRST_INVASION' }); play('the first boarding', c, W1.boardCine, 'ship1'); }
{ const c = fresh({ state: 'FIRST_FLOORS_CLEARED' }); play('해무 beaten', c, W1.haemuDownCine, 'ship3'); }
{ const c = fresh({ state: 'FIRST_FLOORS_CLEARED' }); play('the departure', c, W1.departureCine, 'street'); check(c.d.ow.state === 'FIRST_RETREAT', 'FIRST INVASION CLEARED: FIRST_RETREAT'); }
// ---- wave 2
{ const c = fresh({ state: 'FIRST_RETREAT', retreat1: 9 }); play('the offer', c, W2.proposalCine, 'office'); check(c.d.ow.proposal, 'the offer is turned down'); }
{ const c = fresh({ state: 'SECOND_INVASION_PENDING', retreat1: 4 }); play('the second wave', c, W2.secondWaveCine, 'lobby'); check(c.d.ow.state === 'SECOND_INVASION', 'the office is wrecked'); }
{ const c = fresh({ state: 'SECOND_INVASION' }); const W = fakeW(c, 'office'); W.say(W2.letterSteps(W)); check(c.d.ow.state === 'MANAGER_MISSING', 'the letter: SAVE THE MANAGER'); cast([{ say: W2.letterSteps(W) }], 'the letter'); }
{ const c = fresh({ state: 'MANAGER_MISSING' }); play('the cage', c, W2.cageCine, 'ship1'); }
for (const k in W2.GATE_LINES) cast([{ say: W2.GATE_LINES[k]() }], `${k} at the gate`);
{ const c = fresh({ state: 'MANAGER_MISSING' }); play('쇄파 and 흑익', c, W2.vipTalkCine, 'ship6'); check(c.d.ow.vipTalk, 'the quarrel happens once'); }
{ const c = fresh({ state: 'MANAGER_MISSING' }); cast([{ say: W2.heugikStory(fakeW(c, 'ship6')) }], '흑익\'s story'); }
{ const c = fresh({ state: 'MANAGER_RESCUED' }); play('the rescue', c, W2.rescueCine, 'ship7'); check(c.d.ow.state === 'SECOND_RETREAT', 'SECOND INVASION CLEARED: SECOND_RETREAT'); }
{ const c = fresh({ state: 'MANAGER_RESCUED' }); play('the rescue, cut short', c, W2.retreatTwoCine, 'street'); check(c.d.ow.state === 'SECOND_RETREAT', 'and its end on the street'); }
{ const c = fresh({ state: 'SECOND_RETREAT', retreat2: 9 }); play('the welcome', c, W2.welcomeCine, 'lobby'); check(c.d.ow.welcomed, 'the boss is back'); }
// ---- wave 3
{ const c = fresh({ state: 'SECOND_RETREAT', retreat2: 8 }); const W = play('the cabin', c, W3.cabinCine, 'street'); check(c.d.ow.cabin && W.loc === 'street', '고동 and 심연; back where you were'); }
{ const c = fresh({ state: 'SECOND_RETREAT', retreat2: 8 }); c.d.beggar = { help: 12, lessons: 2 }; const W = play('THE ONE WHO DEFIED THE TIDE', c, W3.pastCine, 'street'); check(c.d.ow.past && W.loc === 'street', '역조\'s past; back on the street'); }
{ const c = fresh({ state: 'FINAL_INVASION_PENDING', retreat2: 3 }); play('the final wave', c, W3.finalWaveCine, 'lobby'); check(c.d.ow.state === 'FINAL_INVASION', 'FINAL_INVASION'); }
{ const c = fresh({ state: 'FLOOR_8_CLEARED' }); play('심연 leaves the 8th', c, W3.simyeonLeaves, 'ship8'); check(c.d.ow.exhibition, 'the exhibition is kept apart'); }
{ const c = fresh({ state: 'FLOOR_9_CLEARED' }); play('심연 beaten', c, W3.simyeonDownCine, 'ship9'); }
{ const c = fresh({ state: 'GODONG_DEFEATED' }); play('고동 beaten', c, W3.godongDownCine, 'ship10'); check(c.d.ow.state === 'ESCAPE_SEQUENCE', 'ESCAPE THE LEVIATHAN'); }
{ const c = fresh({ state: 'ESCAPE_SEQUENCE' }); const W = play('the escape and the sinking', c, W3.escapeCine, 'ship10'); check(c.d.ow.state === 'SHIP_SUNK' && W.loc === 'street', 'THE END OF OCEAN WRESTLING, on the pier'); }
{ const c = fresh({ state: 'SHIP_SUNK' }); play('what became of them', c, W3.fatesCine, 'street'); check(c.d.ow.state === 'PORT_RECONSTRUCTION' && c.d.harbor && c.d.harbor.stage === 'BROKEN', 'the boats come in; the sign goes up'); }
{ const c = fresh({ state: 'PORT_RECONSTRUCTION' }); harborBegin(c.d); c.d.harbor.fund = 3000000; play('A NEW WAVE', c, newWaveCine, 'street'); check(c.d.ow.state === 'WORLD_WRESTLING_UNLOCKED' && c.d.harbor.stage === 'REPAIRED', 'WORLD WRESTLING UNLOCKED'); }
cast([{ say: W3.godongTalk({ flags: { reverseTide: 1 } }).lines }, { say: W3.SIMYEON_TALK().lines }, { say: W3.SIMYEON_EX_TALK().lines }, { say: W1.specialTalk().lines }], 'the words in the ring');
// ---- what people say, wave by wave (nobody's talk throws)
{
  const states = ['INVASION_WARNING', 'FIRST_INVASION', 'FIRST_RETREAT', 'SECOND_INVASION', 'MANAGER_MISSING', 'SECOND_RETREAT', 'FINAL_INVASION', 'SHIP_SUNK'];
  const ids = ['shipGuard', 'shipPurser', 'shipCook', 'arcadeHost', 'propDealer', 'cabinBoy', 'owchief', 'owsailor', 'owmate', 'dohyun', 'oldman', 'auntie', 'beggar', 'boss', 'donghwa', 'fogking', 'trainer', 'janitor', 'fankid', 'haemu', 'jeokgap', 'heungnin', 'whiteivory', 'heugik', 'godongOld'];
  let bad = [];
  for (const st of states) for (const loc of ['lobby', 'street', 'ship1', 'ship2']) {
    const c = fresh({ state: st }); c.d.beggar = { help: 3, lessons: 0, day: -1, askDay: -1, lessonDay: -1 };
    const W = Object.assign(fakeW(c, loc), { openShipShop() {}, buyTicket() {}, ticketFight() {}, shipFriendly() {}, startShipJob() {}, shipGate() {}, openOffers() {}, openLearn() {}, synergyTalk() {}, gearList() {}, openInfo() {}, openClinic() {}, openShop() {}, openArenaList() {}, openFood() {}, openMerchant() {}, finishTalk() {} });
    for (const id of ids) { try { const L = talk(id, c, W); if (!Array.isArray(L)) bad.push(`${st}/${loc}/${id}: not a list`); } catch (e) { bad.push(`${st}/${loc}/${id}: ${e.message}`); } }
  }
  check(!bad.length, 'everybody can be talked to in every wave, in town and on board', bad.slice(0, 6).join(' | '));
}
console.log(fails ? `\n${fails} FAILED` : '\nALL OK');
process.exit(fails ? 1 : 0);
