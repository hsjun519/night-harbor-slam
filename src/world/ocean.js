// 선항 레슬링 — THE THREE WAVES. The story's state on the career data (d.ow), its clock, the floors of the LEVIATHAN
// and the boarding ticket. Pure functions on d, no scenes, so all of it is testable in Node: WorldScene and the wave
// scripts ask what is due and say what happened.
//
//   LOCKED → CHAMPION_CELEBRATION (the first belt) → INVASION_WARNING (day 2: a horn, a shape on the sea)
//   → FIRST_INVASION_PENDING (day 3: the next ordinary official match in the hall is cut short)
//   → FIRST_INVASION (the ship at the pier, floors 1-3) → FIRST_FLOORS_CLEARED (해무 beaten: walk off the ship)
//   → FIRST_RETREAT (it sails; calm1 days) → SECOND_INVASION_PENDING (the next time you walk into the lobby)
//   → SECOND_INVASION (the boss's office wrecked) → MANAGER_MISSING (the letter read or the ship boarded: floors 4-7)
//   → MANAGER_RESCUED (백안 beaten twice in a row) → SECOND_RETREAT (calm2 days) → FINAL_INVASION_PENDING
//   → FINAL_INVASION (floors 8-10) → FLOOR_8_CLEARED → FLOOR_9_CLEARED → GODONG_CHALLENGE (at the 10th floor's gate)
//   → GODONG_DEFEATED → ESCAPE_SEQUENCE → SHIP_SUNK → PORT_RECONSTRUCTION → WORLD_WRESTLING_UNLOCKED
//
// The date and the state are kept apart: a beat that is due waits for its place (an official match, the lobby)
// instead of firing twice or out of order.
export const OCEAN = {
  warn: 2,            // days after the belt: the horn and the silhouette
  first: 3,           // days after the belt: the next official match is interrupted
  calm1: 4,           // quiet days after the first retreat
  calm2: 5,           // after the second
  tickets: [0, 80000, 140000, 200000],   // the LEVIATHAN's fare, by wave (one ticket a wave, good for every visit)
  special: { money: 150000, fame: 18, injury: 90 },   // CHAMPION VS OCEAN WRESTLING: the prize, and the floor of a loss
  tauntGap: 1,        // a sailor who picked a fight leaves you alone for this many days
  tauntPerDay: 3,     // at most this many sudden fights a day
  pastHelp: 9,        // 역조 tells his story once you have helped him this much (or learned from him)
};
export const OCEAN_STATES = ['LOCKED', 'CHAMPION_CELEBRATION', 'INVASION_WARNING', 'FIRST_INVASION_PENDING', 'FIRST_INVASION', 'FIRST_FLOORS_CLEARED', 'FIRST_RETREAT', 'SECOND_INVASION_PENDING', 'SECOND_INVASION', 'MANAGER_MISSING', 'MANAGER_RESCUED', 'SECOND_RETREAT', 'FINAL_INVASION_PENDING', 'FINAL_INVASION', 'FLOOR_8_CLEARED', 'FLOOR_9_CLEARED', 'GODONG_CHALLENGE', 'GODONG_DEFEATED', 'ESCAPE_SEQUENCE', 'SHIP_SUNK', 'PORT_RECONSTRUCTION', 'WORLD_WRESTLING_UNLOCKED'];
const RANK = Object.fromEntries(OCEAN_STATES.map((s, i) => [s, i]));
const WAVE = { FIRST_INVASION: 1, FIRST_FLOORS_CLEARED: 1, SECOND_INVASION: 2, MANAGER_MISSING: 2, MANAGER_RESCUED: 2, FINAL_INVASION: 3, FLOOR_8_CLEARED: 3, FLOOR_9_CLEARED: 3, GODONG_CHALLENGE: 3, GODONG_DEFEATED: 3, ESCAPE_SEQUENCE: 3 };
// the floors: the wave that opens them and the matches that must be won before the stairs go up (keys of d.ow.cleared)
export const FLOOR_PLAN = {
  1: { wave: 1, need: ['f1'] }, 2: { wave: 1, need: ['f2'] }, 3: { wave: 1, need: ['haemu'] },
  4: { wave: 2, need: ['heungnin', 'jeokgap'] }, 5: { wave: 2, need: ['cheongchang'] }, 6: { wave: 2, need: ['whiteivory', 'heugik'] }, 7: { wave: 2, need: ['baegan'] },
  8: { wave: 3, need: ['mukhae'] }, 9: { wave: 3, need: ['simyeon'] }, 10: { wave: 3, need: ['godong'] },
};
export const MAX_FLOOR = [0, 3, 7, 10];

export const oceanOf = d => d.ow || (d.ow = { state: 'LOCKED' });
export const oceanState = d => (d.ow && d.ow.state) || 'LOCKED';
export const stateAtLeast = (d, s) => RANK[oceanState(d)] >= RANK[s];
export const waveOf = d => WAVE[oceanState(d)] || 0;
// before 선항 레슬링 shows up at all (they only sail for the harbour's champion)
export const oceanPre = d => ['LOCKED', 'CHAMPION_CELEBRATION', 'INVASION_WARNING', 'FIRST_INVASION_PENDING'].includes(oceanState(d));
// the LEVIATHAN at the pier, and what it looks like (1: white and navy, 2: lit and flagged, 3: armoured, the blue whale)
export const shipDocked = d => waveOf(d) > 0;
export const shipLook = d => waveOf(d);
export const shipGone = d => stateAtLeast(d, 'SHIP_SUNK');
// the harbour's scars: from the first invasion until the rebuild clears them
export const harborScarred = d => stateAtLeast(d, 'FIRST_INVASION') && !stateAtLeast(d, 'WORLD_WRESTLING_UNLOCKED') && !(d.harbor && d.harbor.stage === 'REPAIRED');
// the boss is on the ship (his office is empty, his contracts are not written)
export const bossMissing = d => ['SECOND_INVASION', 'MANAGER_MISSING'].includes(oceanState(d));
export const officeWrecked = d => bossMissing(d);
// the lobby's front door, smashed in by the final wave (김 반장 has it back on its hinges once the ship is gone)
// the lighthouse dome: smashed when the LEVIATHAN first comes in, rebuilt once she is at the bottom of the sea
// 골목 영감 is known as 역조 once he has told his past, or once 흑익 has called him by name on the pier (after the sinking)
export const yeokjoKnown = d => !!(d.ow && (d.ow.past || stateAtLeast(d, 'PORT_RECONSTRUCTION')));
export const domeWrecked = d => stateAtLeast(d, 'FIRST_INVASION') && !stateAtLeast(d, 'SHIP_SUNK');
export const afterSinking = d => stateAtLeast(d, 'SHIP_SUNK') && !(d.ow && d.ow.legacy);
export const lobbyBroken = d => stateAtLeast(d, 'FINAL_INVASION') && !stateAtLeast(d, 'SHIP_SUNK');

// ---- the floors ----
export const cleared = (d, k) => !!(d.ow && d.ow.cleared && d.ow.cleared[k]);
export const floorDone = (d, n) => !!FLOOR_PLAN[n] && FLOOR_PLAN[n].need.every(k => cleared(d, k));
export const maxFloor = d => MAX_FLOOR[waveOf(d)] || 0;
// a floor is open when its wave has come and every floor below it is done (floors beaten in an earlier wave stay done)
export function floorOpen(d, n) {
  if (!FLOOR_PLAN[n] || n > maxFloor(d)) return false;
  for (let k = 1; k < n; k++) if (!floorDone(d, k)) return false;
  return true;
}
// the highest floor you can walk to now
export function topFloor(d) { let n = 0; for (let k = 1; k <= 10; k++) if (floorOpen(d, k)) n = k; return n; }
// the next match the story needs: { floor, key } or null
export function nextNeed(d) {
  const top = maxFloor(d);
  for (let n = 1; n <= top; n++) { if (!floorOpen(d, n)) return null; const k = FLOOR_PLAN[n].need.find(x => !cleared(d, x)); if (k) return { floor: n, key: k }; }
  return null;
}
export function markCleared(d, k) { const o = oceanOf(d); o.cleared = o.cleared || {}; if (!o.cleared[k]) o.cleared[k] = d.day || 1; }

// ---- the ticket ----
export const ticketPrice = d => OCEAN.tickets[waveOf(d)] || 0;
export const hasTicket = d => !!d.ow && waveOf(d) > 0 && d.ow.ticket === waveOf(d);
export function giveTicket(d) { oceanOf(d).ticket = waveOf(d); }
// boarding: the guard checks the ticket (the stairs on board check the floors)
export const canBoard = d => shipDocked(d) && hasTicket(d) && !stateAtLeast(d, 'GODONG_DEFEATED');

// ---- the clock and what is due when you walk into a place ----
// advance the states that only wait for a date (called on entering any place)
export function oceanTick(d) {
  const o = d.ow; if (!o) return null;
  const was = o.state;
  if (o.state === 'CHAMPION_CELEBRATION' && d.day >= o.warnDay) o.state = 'INVASION_WARNING';
  if (o.state === 'INVASION_WARNING' && d.day >= o.firstDay) o.state = 'FIRST_INVASION_PENDING';
  if (o.state === 'FIRST_RETREAT' && d.day >= o.retreat1 + OCEAN.calm1) o.state = 'SECOND_INVASION_PENDING';
  if (o.state === 'SECOND_RETREAT' && d.day >= o.retreat2 + OCEAN.calm2) o.state = 'FINAL_INVASION_PENDING';
  return o.state !== was ? o.state : null;
}
// the story beat that plays when you walk into loc (null: nothing). Never on the way back from a match.
export function oceanDue(d, loc) {
  oceanTick(d);
  const o = d.ow; if (!o) return null;
  const s = o.state, street = loc === 'street', lobby = loc === 'lobby';
  if ((s === 'INVASION_WARNING' || s === 'FIRST_INVASION_PENDING') && !o.heard && street) return 'warning';
  if (s === 'FIRST_FLOORS_CLEARED' && street) return 'departure1';
  if (s === 'FIRST_RETREAT' && !o.proposal && loc === 'office' && d.day > o.retreat1) return 'proposal';
  if (s === 'SECOND_INVASION_PENDING' && lobby) return 'second';
  if (s === 'MANAGER_RESCUED' && (street || lobby)) return 'retreat2';
  if (s === 'SECOND_RETREAT' && !o.welcomed && lobby) return 'welcome';
  if ((s === 'SECOND_RETREAT' || s === 'FINAL_INVASION_PENDING') && !o.cabin && (street || lobby) && d.day > o.retreat2) return 'cabin';
  if ((s === 'SECOND_RETREAT' || s === 'FINAL_INVASION_PENDING') && !o.past && (street || loc === 'hideout') && pastReady(d)) return 'past';
  if (s === 'FINAL_INVASION_PENDING' && lobby) return 'final';
  if (s === 'ESCAPE_SEQUENCE' && (street || lobby)) return 'sinking';
  if (s === 'SHIP_SUNK' && (street || lobby)) return 'fates';
  return null;
}
// 역조 tells his story to someone he has come to trust: enough help, or his lessons
export function pastReady(d) { const B = d.beggar; return !!B && (B.help >= OCEAN.pastHelp || (B.lessons || 0) >= 2); }

// ---- what happened ----
export function oceanBegin(d) {
  const o = oceanOf(d);
  if (o.state === 'LOCKED') Object.assign(o, { state: 'CHAMPION_CELEBRATION', champDay: d.day, warnDay: d.day + OCEAN.warn, firstDay: d.day + OCEAN.first, heard: 0 });
  return o;
}
// the belt lost before they came: they only sail for the harbour's champion (a new belt starts the clock again)
export function oceanBeltLost(d) { if (oceanPre(d) && d.ow && d.ow.state !== 'LOCKED') d.ow = { state: 'LOCKED' }; }
// the official match was cut short (it counts for nothing) and the 1-vs-3 special match is over
export function oceanSpecial(d, won) {
  const o = oceanOf(d);
  if (o.state !== 'FIRST_INVASION_PENDING') return false;
  o.w1 = { day: d.day, won: !!won }; o.state = 'FIRST_INVASION'; o.cleared = o.cleared || {}; o.ticket = 0;
  return true;
}
const NEXT = { f1: null, f2: null, haemu: 'FIRST_FLOORS_CLEARED', baegan: 'MANAGER_RESCUED', mukhae: 'FLOOR_8_CLEARED', simyeon: 'FLOOR_9_CLEARED', godong: 'GODONG_DEFEATED' };
// a required match won: the floor may open the next, a boss moves the story on
export function oceanWin(d, k) {
  const o = oceanOf(d), before = o.state;
  markCleared(d, k);
  const to = NEXT[k];
  if (to && RANK[to] > RANK[o.state]) o.state = to;
  if (k === 'baegan') o.rescued = d.day;
  if (k === 'godong') { o.iron = Object.assign(o.iron || {}, { won: d.day }); }
  return o.state !== before ? o.state : null;
}
// beats that move the state by hand (each only from the state before it, so nothing runs twice)
const STEP = {
  heard: ['INVASION_WARNING', null], departure1: ['FIRST_FLOORS_CLEARED', 'FIRST_RETREAT'], second: ['SECOND_INVASION_PENDING', 'SECOND_INVASION'],
  letter: ['SECOND_INVASION', 'MANAGER_MISSING'], retreat2: ['MANAGER_RESCUED', 'SECOND_RETREAT'], final: ['FINAL_INVASION_PENDING', 'FINAL_INVASION'],
  gate: ['FLOOR_9_CLEARED', 'GODONG_CHALLENGE'], escape: ['GODONG_DEFEATED', 'ESCAPE_SEQUENCE'], sunk: ['ESCAPE_SEQUENCE', 'SHIP_SUNK'], rebuild: ['SHIP_SUNK', 'PORT_RECONSTRUCTION'], world: ['PORT_RECONSTRUCTION', 'WORLD_WRESTLING_UNLOCKED'],
};
export function oceanStep(d, beat) {
  const o = oceanOf(d), S = STEP[beat];
  if (!S) return false;
  if (beat === 'heard') { if (o.state === 'INVASION_WARNING' || o.state === 'FIRST_INVASION_PENDING') { o.heard = d.day; return true; } return false; }
  if (o.state !== S[0]) return false;
  o.state = S[1];
  if (beat === 'departure1') o.retreat1 = d.day;
  if (beat === 'second') o.w2 = d.day;
  if (beat === 'retreat2') o.retreat2 = d.day;
  if (beat === 'final') o.w3 = d.day;
  if (beat === 'sunk') o.sunk = d.day;
  return true;
}
// two matches in a row (백안: the ladder for the key, then the downs; 심연: the cage, then the 1-vs-1)
export const chainOf = (d, k) => (d.ow && d.ow.chain && d.ow.chain.key === k ? d.ow.chain.step : 0);
export function chainWin(d, k) { const o = oceanOf(d), s = chainOf(d, k) + 1; o.chain = { key: k, step: s, day: d.day }; return s; }
export function chainReset(d) { if (d.ow) d.ow.chain = null; }

// ---- saves from before THE THREE WAVES ----
// the old story (쇄파 at the pier, the wrecked dome, the captain in three phases): a champion caught in the middle
// of it gets three fresh days and then the new first wave; a finished one keeps its ending (the harbour and the world)
const OLD_MID = ['SIGNS', 'INVADED', 'SECOND_WAVE', 'REGROUP', 'CAPTAIN'];
export function oceanMigrate(d) {
  const o = oceanOf(d), st = o.state;
  if (OLD_MID.includes(st)) d.ow = d.flags && d.flags.champion ? { state: 'LOCKED', legacy: st } : { state: 'LOCKED', legacy: st };
  else if (st === 'REBUILD') Object.assign(o, { state: 'PORT_RECONSTRUCTION', legacy: st, sunk: o.day3 || d.day });
  else if (st === 'INTERNATIONAL_ROUTE_OPEN') Object.assign(o, { state: d.harbor && d.harbor.stage === 'REPAIRED' ? 'WORLD_WRESTLING_UNLOCKED' : 'PORT_RECONSTRUCTION', legacy: st, sunk: o.day3 || d.day });
  else if (!RANK.hasOwnProperty(st)) d.ow = { state: 'LOCKED' };
  if (d.ow.state === 'LOCKED' && d.flags && d.flags.champion) oceanBegin(d);   // an existing champion: three days, then the first wave
  return d.ow;
}
// what the story has done, for the ending's highlights
export function oceanLog(d) {
  const o = d.ow || {}, C = o.cleared || {};
  return { w1: o.w1 || null, haemu: C.haemu || null, baegan: C.baegan || null, rescued: o.rescued || null, simyeon: C.simyeon || null, godong: C.godong || null, sunk: o.sunk || null, ironTries: (o.iron && o.iron.tries) || 0, legacy: o.legacy || null };
}
