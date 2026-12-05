// Exploration: walk the facility and the harbour street, talk, use things, go through doors, start matches.
import { meetCine, raidCine, raidWonCine, raidLostCine, allianceCine } from './brStory.js';
import { rvState, topHabit } from './rivalStory.js';
import { callOutDue, callOutCine, champGoal, reign } from './champion.js';
import { coachDue, coachCheck, coachSteps, coachSeen, coachQuiet, spCard, SOFA_HINT } from './coach.js';
import { rivalCallCine, rivalPreTalk, rivalAfterSteps, habitBellText, nightGymDue, nightGymCine, raidHelpDue, raidHelpLines } from './rivalScenes.js';
import { Career } from './CareerManager.js';
import { yahangSteps, yahangOf, fogClearsCine } from './yahang.js';
// the 선항 board in the halls, by the stage of the story (no quest, just the wall)
function oceanAd(d) {
  const st = oceanState(d), w = waveOf(d);
  if (stateAtLeast(d, 'SHIP_SUNK')) return 'WORLD WRESTLING — NEW SEASON';
  if (w === 3) return 'THE KING IS COMING';
  if (w === 2) return 'THE SEVEN-FLOOR CHALLENGE';
  if (stateAtLeast(d, 'FIRST_INVASION')) return 'THE OCEAN HAS ARRIVED';
  if (st !== 'LOCKED') return 'NEXT DESTINATION';
  if (d.flags && d.flags.champion) return 'A NEW CHAMPION HAS RISEN';
  if ((d.fame || 0) >= 20) return "DISCOVER THE WORLD'S STRONGEST";
  return 'OCEAN WRESTLING — WORLD TOUR';
}
import { prologueCine, bossStory, championshipTalk, CATCHPHRASE } from './prologue.js';
import { QUEST, QUEST_ITEMS, affOf, addAff, questDue, makeQuest, questActive, questDeadline, questAsk, questText, questReward } from './quests.js';
import { GEAR, gearNow, gearNext, tierOf, feeK, buyGear, gymOf, MECH_NAME, mechOf } from './gymGear.js';
import { waveOpen, visitor, discountVisitor, takeGift, MARKET } from './market.js';
import { SYNERGY, SYN_KIND, synName, needMoves } from '../data/synergy.js';
import { BR, isBR, brState, brRival, brMeetDue, brRaidDue, brRaidLineup, brRaidResult, brLobbyFix, brRunInDue, brRunInMark, brMods, brAfterLine } from './blackRope.js';
import { VIEW_W, VIEW_H, clamp, damp, sgn, fmtMoney, josa, RNG, pick } from '../core/util.js';
import { drawText, textWidth } from '../render/pixelfont.js';
import { UI, mixHex } from '../render/palette.js';
import { rect, glow } from '../render/painter.js';
import { panel, gauge, icon, keycap, prompt, fade } from '../render/ui.js';
import { BodyCanvas } from '../render/raster.js';
import { drawBody, beltLook } from '../render/body.js';
import { Joints, dimsFor, solveFK, toWorld, JN, J } from '../anim/skeleton.js';
import { STANCES, stancePose, gaitPose, clip, hasClip, sampleClip } from '../anim/clips.js';
import { updateTails } from '../anim/AnimationSystem.js';
import { BALANCE as B } from '../data/balance.js';
import { CHARACTERS } from '../data/characters.js';
import { MOVES, FINISHERS } from '../data/moves.js';
import { LOCATIONS, bakeLocation, drawWindows, streetFar, FLOOR, LOBBY_LAMPS, STREET_LAMPS } from './locations.js';
import { NPCS, peopleAt, talk, roomBanter, preFightLine, PRE } from './npcs.js';
import { Cutscene } from './Cutscene.js';
import { ceremonyCine, warningCine, invasionCine, specialTalk, afterSpecialCine, boardCine, haemuGate, haemuTalk, haemuDownCine, departureCine } from './wave1.js';
import { proposalCine, secondWaveCine, letterSteps, cageCine, GATE_LINES, SWAEPA_TALK, BAEGAN_TALK, AFTER_LINES, vipTalkCine, heugikStory, BAEGAN_BREAK, rescueCine, retreatTwoCine, welcomeCine } from './wave2.js';
import { cabinCine, pastCine, finalWaveCine, MUKHAE_GATE, MUKHAE_TALK, SIMYEON_EX_TALK, simyeonLeaves, SIMYEON_TALK, SIMYEON_GATE, simyeonDownCine, godongTalk, GODONG_TALK, godongDownCine, escapeCine, sinkingCine, fatesCine } from './wave3.js';
import { domeWrecked, yeokjoKnown } from './ocean.js';
import { OCEAN, FLOOR_PLAN, oceanState, waveOf, stateAtLeast, oceanDue, oceanStep, oceanSpecial, oceanWin, oceanOf, floorOpen, floorDone, maxFloor, nextNeed, hasTicket, canBoard, ticketPrice, giveTicket, chainOf, chainWin, chainReset, cleared, bossMissing } from './ocean.js';
import { FLOORS, SHIP_MATCH, matchStep, shipLoc, floorOfLoc, ESCAPE_X, SHIP_FREE, SHIP_DINER, SHIP_VIP, SHIP_PROPS, PROP_NAMES, tauntDue, tauntMark, shipFloorName } from './leviathan.js';
import { SHIP_GANGWAY } from './shipView.js';
import { LOOKS } from '../data/looks.js';
import { Casino } from './casino.js';
import { isThrow } from '../combat/MatchManager.js';
import { beggarState, beggarTalk, thanksSteps, lessonReady } from './beggar.js';
import { Dialogue } from './Dialogue.js';
import { SLOT_NAMES, saleOn, merchantOn, BUFF_NAMES, GANG, LEARNABLE, learnedText, OW, SLOT_KEY, slotOpen } from './CareerManager.js';
import * as Menus from './menus.js';
import { AUX, AUX_LESSON, AUX_SLOT3_LV, auxKeys } from '../data/auxMoves.js';
import { Training } from './Training.js';
import { Actor } from './Actor.js';
import { HARBOR, harborRepaired, harborFull, harborLeft, harborRatio, worldReady, donate, signReport } from './harbor.js';
import { ENDINGS, canFinish, finishOptions, stayOk } from './endings.js';
import { newWaveCine, worldCallCine, stayCine, ENDING_CINES } from './endingStory.js';
import { EndingScene } from '../scenes/EndingScene.js';

const P = new Float32Array(16);
export class WorldScene {
  constructor(game, career, o = {}) {
    this.game = game; this.c = career; this.t = 0; this.bc = new BodyCanvas(); this.overlays = []; this.dialog = null; this.toasts = []; this.prompt = null; this.camX = 0; this.farCache = {}; this.cine = null; this.cineQ = [];
    this.player = new Actor(career.look(), { x: career.d.x || 240, face: 1, id: 'me' });
    this.player.name = career.d.name;
    this.enter(career.d.loc || 'lobby', career.d.x || 240, true);
    if (o.intro) {
      const K = a => game.input.label(a);
      const janitor = [{ who: 'janitor', text: `어이, 거기! 네가 오늘 온다던 신인 ${josa(career.d.name, '이/가')}구나. 여긴 항구 체육관 로비야.` + (o.tutored ? ' 관장님 기초 훈련은 살아서 나왔군? 대단해.' : '') },
        { who: 'janitor', text: `사장님 방은 바로 오른쪽의 {y}사장실{/} 문이야. 문 앞에 서서 {y}${K('door')}{/}(또는 {y}${K('interact')}{/})를 누르면 들어가.` },
        { who: 'janitor', text: `사람 앞에 서면 머리 위에 표시가 떠. 그때 {y}${K('interact')}{/}나 {y}Enter{/}로 말을 걸면 돼. 가야 할 곳은 화면 왼쪽 위 {y}목표{/}와 노란 화살표가 알려 줄 거다.` },
        { who: 'janitor', text: `{y}${K('info')}{/}을 누르면 네 상태를 볼 수 있다. 특히 {v}부상 게이지{/}는 자주 확인하라고.` }];
      // a new career opens with THE BIRTH OF A NEW WRESTLER (Esc skips it); the janitor's welcome comes after
      if (!career.d.flags.prologue) this.playCine(prologueCine(this), { onEnd: W => W.say(janitor) }); else this.say(janitor);
    }
    if (o.after) this.afterMatch(o.after);
    game.screen.resetFx();
  }
  get L() { return LOCATIONS[this.loc]; }
  enter(id, x, instant) {
    const L = LOCATIONS[id];
    if (!L.bg) bakeLocation(id);
    NPCS.beggar.name = yeokjoKnown(this.c.d) ? '역조' : '골목 영감';   // his name in talk and over his head
    this.loc = id; this.c.d.loc = id; this.player.x = clamp(x, 30, L.w - 30); this.player.y = FLOOR; this.player.vx = 0; this.player.vy = 0;
    const r = new RNG(this.c.d.day * 13 + id.length);
    this.npcs = peopleAt(id, this.c).map((p, i) => { const N = NPCS[p.id]; const a = new Actor(N.look, { x: p.x, face: p.face, stance: p.stance || N.stance, id: p.id, y: p.y || 0, wander: p.wander }); a.idx = i + 1; a.t = r.next() * 4; return a; });
    this.camX = clamp(this.player.x - VIEW_W / 2, 0, Math.max(0, L.w - VIEW_W));
    this.game.audio.music(L.music);
    this.game.screen.goal.tint = this.c.d.slot === 2 ? [.92, .95, 1.08] : this.c.d.slot === 1 ? [1.06, .98, .92] : [1, 1, 1];
    this.bc.setLight({ rim: L.rim, light: L.light });
    this.approachers = [];
    this.townEvents(id, instant);
    if (id === 'lobby' && this.c.injuryLevel !== 'ok' && this.c.d.flags.injWarnDay !== this.c.d.day) { this.c.d.flags.injWarnDay = this.c.d.day; setTimeout(() => this.toast(this.c.injuryLevel === 'danger' ? `부상 위험 ${Math.round(this.c.d.injury)}% — 당장 치료가 필요하다!` : `부상 주의 ${Math.round(this.c.d.injury)}% — 의원에 들르자`, this.c.injuryLevel === 'danger' ? '#ff5b5b' : '#ffb347'), 400); }
    if (!instant) this.c.save();
  }
  goDoor(d) {
    const A = this.game.audio;
    const d0 = this.c.d; if (d.lock && !this.unlocked(d.lock)) { A.sfx('deny'); this.toast(this.shipLockText(d.lock) || { rivalgym: '문이 잠겨 있다. "명성 40 이상만 도장 깨기 접수"', dome: domeWrecked(d0) ? '등대 돔은 리바이어던이 일으킨 파도에 부서졌다. 타이틀전은 지하 격투장에서 열린다.' : '"챔피언십 관계자 외 출입 금지"', basement: '"관계자 외 출입 금지" …문 아래에서 함성이 새어 나온다.', gymOpen: '로비 난투로 훈련장 문짝이 떨어져 나갔다. 김 반장에게 정리를 부탁하자.', hideout: '어둡고 좁은 골목. 쓰레기 더미 너머가 보이지 않는다. 골목 앞 영감이 여기 산다던데…' }[d.lock] || '잠겨 있다', '#ff8a8a'); return; }
    A.sfx('door');
    this.fadeT = this.fadeDur = .45; this.fadeTo = () => { this.enter(d.to, d.at); };
  }
  unlocked(k) { const d = this.c.d; if (k === 'board') return canBoard(d); if (k === 'shipOff' || k === 'shipDown') return oceanState(d) !== 'ESCAPE_SEQUENCE'; if (/^ship\d+$/.test(k)) return floorOpen(d, +k.slice(4)) && oceanState(d) !== 'ESCAPE_SEQUENCE'; if (k === 'rivalgym') return d.fame >= 40 || d.flags.champion; if (k === 'dome') return !domeWrecked(d) && (d.contract?.title || d.flags.champion || this.canCashIn || this.c.featuredMatches().some(o => o.mitb)); if (k === 'basement') return !!(d.revenge && d.revenge.invited) || !!d.flags.basementKnown || domeWrecked(d); if (k === 'hideout') return !!d.flags.hideout; if (k === 'gymOpen') return !(d.br && d.br.lobby === 'damaged'); return true; }
  // A choice can open the next conversation (시너지, 훈련기구, 커리어 마무리…): the one that asked closes right after,
  // so it only clears the slot while it is still its own, and a conversation over before it starts never takes it.
  say(steps, o = {}) {
    let D = null;
    const dlg = new Dialogue(this.game, steps, Object.assign({ player: this.player, onEnd: () => { if (D && this.dialog === D) this.dialog = null; if (o.after) o.after(); } }, o));
    D = dlg;
    if (!dlg.done) this.dialog = dlg;
  }
  toast(text, col = '#eef2ff') { this.toasts.push({ text, col, t: 0 }); if (this.toasts.length > 4) this.toasts.shift(); }
  open(o) { this.overlays.push(o); this.game.input.clear(); }
  closeTop() { this.overlays.pop(); this.game.input.clear(); }
  // ---- things that happen in town: people walking up to talk, gangs, revenge ----
  approach(a, fn, o = {}) { a.scripted = true; this.approachers.push({ a, fn, speed: o.speed || 120, near: o.near || 56, range: o.range || 1e9 }); }
  tickApproach(dt) {
    if (!this.approachers.length || this.dialog || this.overlays.length || this.fadeT > 0) return;
    const p = this.player;
    for (const ap of this.approachers.slice()) {
      const a = ap.a, d = p.x - a.x;
      if (Math.abs(d) > ap.range) { a.vx = 0; continue; }
      if (Math.abs(d) <= ap.near) { a.vx = 0; a.face = sgn(d) || a.face; this.approachers.splice(this.approachers.indexOf(ap), 1); a.scripted = false; if (ap.fn) { p.face = -a.face; ap.fn(a); return; } continue; }
      a.vx = sgn(d) * ap.speed; a.face = sgn(d); a.x += a.vx * dt;
    }
  }
  townEvents(id, instant) {
    const c = this.c, d = c.d;
    if ((id === 'lobby' || id === 'street') && d.flags.newsDay !== d.day) {
      d.flags.newsDay = d.day;
      if (saleOn(d)) setTimeout(() => this.toast('오늘은 항구 대세일! 항구의원·돛대 상회 소모품 30% 할인', '#ff8fc4'), 700);
      if (merchantOn(d)) setTimeout(() => this.toast('떠돌이 상인 보부가 부둣길 광장 옆에 보따리를 풀었다!', '#c98aff'), 1300);
      { const wf = c.weeklyOffer(); if (wf) setTimeout(() => this.toast(`오늘은 주간 파이널! 경기장 대기실에서 ${josa(wf.oppName, '과/와')} 보너스 경기 — 이기면 기술 전수`, '#ffd65a'), 1900); }
    }
    if (d.revenge && d.day > d.revenge.until) { this.toast(`${josa(d.revenge.oppName, '은/는')} 지하에서 기다리다 지쳐 돌아갔다.`, '#c9d4ff'); d.revenge = null; }
    // 골목 영감 walks up once a day on the street until he takes you in; in his gym he comes over when a lesson is due
    if (id === 'street' && !d.flags.hideout && d.day >= 2) { const B = beggarState(d), a = this.npcs.find(n => n.id === 'beggar'); if (a && B.askDay !== d.day && B.day !== d.day) { B.askDay = d.day; this.approach(a, () => this.say(beggarTalk(c, this)), { range: 380, speed: 55, near: 50 }); } }
    if (id === 'hideout' && lessonReady(d)) { const a = this.npcs.find(n => n.id === 'beggar'); if (a) this.approach(a, () => this.say(beggarTalk(c, this)), { range: 600, speed: 60, near: 50 }); }
    // 선항 레슬링 — THE THREE WAVES: whatever beat of the story is due here (ocean.js), then life on board
    const due = !instant && !this.oceanBusy ? oceanDue(d, id) : null;
    if (due) { this.oceanBeat(due); return; }
    if (!instant && floorOfLoc(id) && this.onBoard(id)) return;
    if (!instant && d.flags.synTutorDue && !d.flags.synTutor && (id === 'lobby' || id === 'gym' || id === 'street') && this.synTutorCome()) return;
    if (!instant && id === 'street' && d.flags.metBoss) coachDue(d, 'street');   // 백 관장 follows you out the first time (coachTick)
    // the pier: the fund is full (A NEW WAVE), then 구만석 사장 brings the invitation to the world stage
    if ((id === 'street' || id === 'lobby') && !instant && !this.endBusy && !d.ending) {
      if (harborFull(d)) { this.endBusy = true; this.playCine(newWaveCine(this), { onEnd: () => { this.endBusy = false; } }); return; }
      if (worldReady(d) && !d.harbor.called) { this.endBusy = true; this.playCine(worldCallCine(this), { onEnd: () => { this.endBusy = false; } }); return; }
    }
    if (id === 'lobby' && !instant && !this.endBusy && this.offerFogFight()) return;
    const rival = id === 'lobby' && !instant && !this.endBusy ? c.rivalCall() : null;
    if (rival) { const RC = rivalCallCine(this, rival); this.playCine(RC.steps, { onEnd: RC.onEnd }); return; }   // 서도현's chapter: why tonight, where, the rule, what is on it
    if (!instant && !this.endBusy && nightGymDue(c, id, d.slot)) { this.playCine(nightGymCine(this)); return; }   // between chapters: he works on your finisher at night
    // the champion: the #1 contender walks up every few days and calls you out (book the defense on the spot)
    { const co = id === 'lobby' && !instant && !this.endBusy ? callOutDue(c, c.contender) : null;
      if (co) { const R = reign(d); R.callOut = c.dayIndex; const CO = callOutCine(this, co, c.defenseOffer(co), R); this.playCine(CO.steps, { onEnd: CO.onEnd }); return; } }
    const R = d.revenge;
    if (id === 'lobby' && !instant && R && !R.invited && d.day >= R.day) {
      const npc = this.npcs.find(n => n.id === R.opp);
      if (npc) { this.approach(npc, () => this.say(this.revengeInvite()), { range: 260, speed: 105 }); return; }
    }
    // a wrestler in the lobby asks a favour (one at a time)
    if (id === 'lobby' && !instant) {
      const id = questDue(d, this.npcs.map(n => n.id)), npc = id && this.npcs.find(n => n.id === id);
      if (npc) {
        const q = makeQuest(d, id, Object.values(d.moves.front).filter(Boolean), false);
        this.approach(npc, () => this.say([{ who: id, text: questAsk(q) }, { prompt: `부탁 기한 · ${questDeadline(d, q)}`, choice: [
          { label: '부탁을 수락한다', act: () => { d.quest = q; if (q.kind === 'spar') d.flags.basementKnown = true; this.toast(questText(q) + ` · ${questDeadline(d, q)}`, '#ffd65a'); c.save(); } },
          { label: '이번에는 어렵다', act: () => { d.quest = { ...q, done: 'declined' }; c.save(); } },
        ] }]), { range: 380, speed: 90 });
        return;
      }
    }
    // a good customer's seller comes by the lobby with something for the next match
    if (id === 'lobby' && !instant) { const V = visitor(d), a = V && this.npcs.find(n => n.id === V.npc); if (a) { this.approach(a, () => this.say([{ who: V.npc, text: `단골손님! 다음 경기에 쓰라고 이거 가져왔어요. ${V.gift.text}.`, expr: 'happy' }, { act: () => { takeGift(d); c.save(); this.toast(`${V.who}의 선물: ${V.gift.text}`, '#9be36b'); } }]), { range: 420, speed: 95 }); return; } }
    // the next opponent comes over in the waiting room, once per contract
    if (id === 'arena' && d.contract && CHARACTERS[d.contract.opp] && !d.contract.open) {   // (an open challenge: who answers is shown at the entrance)
      const key = d.contract.opp + d.contract.day, a = this.npcs.find(n => n.id === d.contract.opp);
      if (a && d.flags.roomTalk !== key) this.approach(a, () => { d.flags.roomTalk = key; this.say(roomBanter(a.id, c)); }, { range: 300, speed: 85 });
    }
    // BLACK ROPE: the first meeting, then a raid now and then (the gang of the docks stays home that day)
    if (id === 'lobby' && !instant && !this.brBusy) {
      if (brMeetDue(c)) { this.brBusy = true; d.flags.gangDay = d.day; this.playCine(meetCine(this)); return; }
      if (brRaidDue(c)) {
        this.brBusy = true; d.flags.gangDay = d.day;
        const lu = brRaidLineup(c), o = { opp: 'brLeader', oppName: BR.name, kind: 'brRaid', lineup: lu, reward: 0, fame: 0, help: raidHelpDue(c) ? 1 : 0 };
        if (o.help) rvState(d).seen.raid = 1;   // 서도현 comes in on your side, once (rivalScenes.js)
        this.playCine(raidCine(this, lu, () => this.startMatch('brRaid', o)));
        return;
      }
    }
    // troublemakers from the docks burst into the lobby: the first time from day 3, then now and then. Until they have
    // had their say they are pending: slip out of a door and back and they are still there waiting for you.
    if (id === 'lobby' && !instant && d.flags.gangPending === d.day) { this.gangArrives(true); return; }
    if (id === 'lobby' && !instant && d.day >= 3 && d.flags.gangDay !== d.day && !(R && !R.invited && d.day >= R.day)) {
      const roll = new RNG(d.day * 71 + d.season * 7).next();
      d.flags.gangDay = d.day;
      if (!d.flags.gangSeen || roll < .16) { d.flags.gangPending = d.day; this.gangArrives(); }
    }
  }
  gangArrives(waiting) {
    const p = this.player, from = waiting ? Math.max(40, Math.min(p.x - 150, 140)) : Math.max(40, Math.min(p.x - 230, 90));
    const mk = (id, x) => { const N = NPCS[id], a = new Actor(N.look, { x, face: 1, stance: 'street', id }); a.idx = this.npcs.length + 1; this.npcs.push(a); return a; };
    const boss = mk('galchi', from), kid = mk('myeolchi', from - 34);
    this.approach(boss, () => this.say(this.gangLines()), { speed: 175 });
    this.approach(kid, null, { speed: 175, near: 92 });
    if (GANG[this.c.gangTier()].who.includes('kkongchi')) this.approach(mk('kkongchi', from - 70), null, { speed: 160, near: 130 });
    this.toast(waiting ? '부둣가 악동단이 아직 로비에서 기다리고 있었다!' : '부둣가 악동단이 로비에 들이닥쳤다!', '#ffb347');
    this.game.audio.sfx(waiting ? 'warn' : 'door'); if (!waiting) this.game.audio.sfx('warn');
  }
  gangLeave() { for (const a of this.npcs) if (a.id === 'galchi' || a.id === 'myeolchi' || a.id === 'kkongchi') { a.leaving = true; a.scripted = false; } this.approachers = this.approachers.filter(ap => !ap.a.leaving); }
  gangLines() {
    const c = this.c, d = c.d, first = !d.flags.gangSeen;
    d.flags.gangSeen = (d.flags.gangSeen || 0) + 1; d.flags.gangPending = 0;   // they have had their say
    const offer = { opp: 'galchi', oppName: '부둣가 악동단', reward: 30000 + d.season * 5000, fame: 4, kind: 'brawl' };
    const fight = () => this.startMatch('brawl', offer), price = Math.min(8000, d.money), G = GANG[c.gangTier()], three = G.who.length > 2;
    return [
      { who: 'galchi', text: first ? '자, 자! 주목! 오늘부터 이 체육관은 우리 {y}부둣가 악동단{/} 구역이다!' : '우리가 또 왔다! 지난번 일은 기억 안 나지만, 아무튼 또 왔다!', expr: 'smug' },
      { who: 'myeolchi', text: first ? '형님… 저 사람 레슬러 같은데요? 팔뚝이 제 허벅지만 한데요?' : '형님, 저 사람 또 있어요. 오늘은 그냥 가면 안 될까요?' },
      { who: 'galchi', text: '그러니까 더 좋지! 레슬러 하나 눕히면 우리 이름이 항구에 쫙 퍼진다고!', expr: 'fierce' },
      ...(three ? [{ who: 'galchi', text: '게다가 오늘은 {y}꽁치{/}도 데려왔지! 우리 행동대장이야!', expr: 'smug' }, { who: 'kkongchi', text: '…형님, 이놈이에요? 생각보다 크네.' }] : []),
      ...(G.armed.length ? [{ who: 'galchi', text: G.armed.length > 1 ? '연장도 넉넉히 챙겨 왔다! 접이식 의자 두 개!' : '빈손으로 올 줄 알았냐? 오늘은 {y}의자{/}도 챙겨 왔다고!', expr: 'fierce' }] : []),
      { prompt: '로비가 싸움판이 되려 한다', choice: [
        { label: `"덤벼라!" (로비 난투 1:${G.who.length})`, act: fight },
        { label: '사장님을 부른다', go: [{ who: 'boss', text: '뭐, 악동? …자네가 해결하게. 링 밖 싸움도 다 쇼 연습이야! 아, 화분은 깨지 말고!' }, { act: fight }] },
        { label: `지갑을 내준다 (${fmtMoney(price)})`, go: [{ act: () => { c.pay(price); d.fame = Math.max(0, d.fame - 2); this.toast(`악동단에게 ${fmtMoney(price)}을 뜯겼다. 명성 -2`, '#ff8a8a'); this.gangLeave(); } }, { who: 'galchi', text: '히히, 말이 통하는 녀석이네! 얘들아, 철수!' }, { who: 'myeolchi', text: '형님, 저 사람 표정이 엄청 무서운데요…' }] },
      ] },
    ];
  }
  revengeInvite() {
    const c = this.c, d = c.d, R = d.revenge;
    const excuse = pick(['지난번엔 조명이 눈부셔서 그랬던 거다. 그래, 조명 탓이야.', '그날은 아침을 안 먹어서 힘이 안 났을 뿐이다.', '링이 미끄러웠다. 분명히 미끄러웠어.', '심판이 내 쪽은 한 번도 안 봤어. 다 봤는데 안 봤다고.']);
    const down = () => { R.invited = true; d.flags.basementKnown = 1; };
    return [
      { who: R.opp, text: `${d.name}. 기다리고 있었다.`, expr: 'fierce' },
      { who: R.opp, text: excuse },
      { who: R.opp, text: '이 로비 아래에 {v}지하 링{/}이 있다. 심판도, 규칙도 없는 곳이지. 의자든 뭐든 다 쓴다. 거기서 다시 붙자.' },
      { prompt: '리벤지 신청을 받았다', choice: [
        { label: '지금 따라 내려간다', act: () => { down(); this.goDoor(LOCATIONS.lobby.doors.find(x => x.to === 'basement')); } },
        { label: `나중에 내려가겠다 (${R.until}일까지)`, go: [{ act: () => { down(); this.npcs = this.npcs.filter(n => n.id !== R.opp); this.toast(`지하 계단이 열렸다. ${R.until}일까지 ${josa(R.oppName, '이/가')} 기다린다.`, '#ffb347'); } }, { who: R.opp, text: '도망치지 마라. 지하에서 기다리겠다.' }] },
        { label: '거절한다 (명성 -2)', go: [{ act: () => { d.revenge = null; d.fame = Math.max(0, d.fame - 2); this.npcs = this.npcs.filter(n => n.id !== R.opp); } }, { who: R.opp, text: '흥, 겁쟁이 같으니라고. 소문 다 내 주지.', expr: 'smug' }] },
      ] },
    ];
  }
  revengeReady() {
    const d = this.c.d, R = d.revenge;
    const offer = { opp: R.opp, oppName: R.oppName, reward: 30000 + d.season * 8000, fame: 6, kind: 'revenge', difficulty: d.season >= 2 ? 'expert' : 'hard' };
    return [
      { who: R.opp, text: pick(['왔군. 여기선 아무도 안 말린다. 의자든 뭐든 다 쓰는 거다.', '관객은 적지만 다들 돈을 걸었지. 실망시키지 마라.', '오늘은 조명 탓도, 심판 탓도 없다.']), expr: 'fierce' },
      { prompt: '지하 리벤지 매치', choice: [{ label: `링에 오른다 (판돈 ${fmtMoney(offer.reward)})`, act: () => this.startMatch('revenge', offer) }, { label: '아직은 아니다', go: [{ who: R.opp, text: '도망칠 생각은 마라.' }] }] },
    ];
  }
  // Surprises during career matches: the boss's chair toss, a coach sneaking a chair in.
  matchEvents(kind, o) {
    const d = this.c.d;
    if (!o || o.mode === 'rumble' || o.mode === 'tag' || kind === 'title') return [];
    const r = new RNG(d.day * 97 + d.slot * 13 + d.history.length * 7 + d.season);
    const ch = CHARACTERS[o.opp], dirty = ch && ch.ai ? ch.ai.dirty || 0 : 0;
    if ((kind === 'official' || kind === 'free' || kind === 'event') && ((!d.flags.bossChairSeen && d.history.length >= 1) || r.chance(.2))) { d.flags.bossChairSeen = 1; return [{ kind: 'bossChair', at: 2 + r.next() * 4 }]; }
    if (r.chance(.12 + dirty * .35)) return [{ kind: 'coachChair', when: 'foeLosing', below: .55, coachName: `${ch ? ch.name : '상대'}의 코치` }];
    return [];
  }
  // ---- actions used by dialogues and objects ----
  openOffers() { if (!this.c.d.offers.length || this.c.d.offersDay !== this.c.d.day) this.c.makeOffers(); this.open(new Menus.OffersMenu(this)); }
  openArenaList() { this.open(new Menus.ArenaMenu(this)); }
  startBookedMatch() {
    const c = this.c, ct = c.d.contract;
    if (!ct || ct.day < c.d.day && ct.challenge !== 'forced') return false;
    const venue = c.titleVenue;
    if (ct.title && this.loc !== venue.loc) {
      this.say([{ who: 'staff', text: `타이틀전은 ${venue.name}에서 열려요. 입장구에서 계약 경기를 시작할 수 있어요.` }]);
      return false;
    }
    this.startMatch(ct.kind === 'event' ? 'event' : ct.title ? 'title' : 'official', ct);
    return true;
  }
  enterFeaturedMatch(offer) {
    const c = this.c;
    if (c.d.contract) {
      if (offer === c.d.contract) return this.startBookedMatch();
      this.toast('잡아 둔 계약 경기를 먼저 치러야 합니다.', '#ff8a8a');
      return false;
    }
    const current = c.featuredMatches().find(o => offer.event ? o.event === offer.event : o === offer);
    if (!current) {
      this.toast('출전 접수가 끝난 경기입니다.', '#ff8a8a');
      return false;
    }
    // the rumble's entry rule before signing (no throw in a grab slot: the gate's own talk, nothing booked)
    if (current.mode === 'rumble' && !c.rumbleReady()) { this.say(this.rumbleGate('event', current)); return false; }
    c.accept(current);
    return this.startBookedMatch();
  }
  // the dome gate (the underground ring while the dome is down): a booked title match or ladder starts; using the case
  // or signing up for the ladder asks first (walking up to the gate is not a decision)
  startAtTitleVenue() {
    const { c, loc } = this, ct = c.d.contract;
    if (loc !== c.titleVenue.loc) return false;
    if (ct?.title || ct?.mitb) return this.startBookedMatch();
    if (this.canCashIn) {
      const ch = CHARACTERS[c.champion];
      this.open(new Menus.Confirm(this, `머니 인 더 뱅크 가방을 지금 쓸까요? ${ch ? `${ch.name}에게 도전` : '공석 벨트 결정전'} · 3인 챔피언십 · ${c.mitbDays}일 남음`, () => this.startPlayerCashIn()));
      return true;
    }
    const offer = c.featuredMatches().find(o => o.mitb);
    if (!offer) return false;
    this.open(new Menus.Confirm(this, `머니 인 더 뱅크에 나갈까요? 래더 매치 · 상대 ${CHARACTERS[offer.mitbFoe]?.name || '미정'} · 보수 ${fmtMoney(offer.reward)}`, () => this.enterFeaturedMatch(offer)));
    return true;
  }
  get canCashIn() {
    const c = this.c, d = c.d;
    return !d.flags.champion && d.mitb?.holder === 'player' && c.mitbOpen;
  }
  startPlayerCashIn() {
    if (!this.canCashIn) return;
    const c = this.c, champion = c.champion, ch = champion || c.finalist();
    this.startMatch('title', { opp: ch, oppName: CHARACTERS[ch].name, mode: 'single', arena: c.titleVenue.arena, reward: 200000, fame: 30,
      kind: 'title', title: 1, cashIn: 'player', cashInChampion: champion, difficulty: c.d.season >= 2 ? 'expert' : 'hard', bossPhases: 1 });
  }
  openShop() { this.open(new Menus.ShopMenu(this)); }
  openClinic() { this.open(new Menus.ClinicMenu(this)); }
  openFood() { this.open(new Menus.FoodMenu(this)); }
  openMerchant() { this.open(new Menus.MerchantMenu(this)); }
  openLearn(by) { this.open(new Menus.LearnMenu(this, by)); }
  openInfo(tab = 1) { this.open(new Menus.InfoMenu(this, tab)); }
  startJob() { this.startTraining('job'); }
  brLobbyFixed() { brLobbyFix(this.c); this.c.save(); this.toast('로비가 깨끗해졌다! 훈련장 문도 다시 달았다.', '#9be36b'); this.game.audio.sfx('good'); }
  // cutscenes: queued, one at a time, started when nothing else is on screen
  playCine(script, o = {}) { this.cineQ.push({ script, o }); }
  offerFogFight(forcedOnly = false) {
    const c = this.c, offer = c.fogOffer(forcedOnly);
    if (!offer) return false;
    const forced = offer.challenge === 'forced', x = this.player.x, right = x < this.L.w / 2;
    let contract = null;
    const accept = () => { contract = c.answerFog(offer, true); };
    const prompt = offer.title ? '안개왕의 챔피언십 도전' : '안개왕의 1위 도전';
    const steps = [{ who: 'fogking', text: forced ? '약속한 날이다. 오늘 벨트를 걸고 싸운다.' : offer.title ? '벨트를 꽤 오래 지켰군. 이젠 내 차례다.' : '그 자리에 오래 서 있었군. 한 판 붙자.', expr: 'fierce' }];
    if (forced) steps.push({ act: accept });
    else steps.push({ prompt, choice: [
      { label: '도전을 받아들인다', act: accept },
      { label: `거절한다 (명성 -${offer.declines})`, act: () => {
        const loss = c.answerFog(offer, false);
        if (loss != null) this.toast(`안개왕의 도전을 거절했다 · 명성 -${loss}`, '#ff8a8a');
      } },
    ] });
    this.playCine([{ bars: 1 }, { music: 'boss' }, { spawn: 'fogking', x: x + (right ? 230 : -230), face: right ? -1 : 1 },
      { walk: 'fogking', to: x + (right ? 54 : -54), speed: 125 }, { face: 'me', dir: 'fogking' }, { say: steps }, { bars: 0 }], {
      onEnd: () => { if (contract && contract === c.d.contract) this.startMatch(contract.title ? 'title' : 'official', contract); },
    });
    return true;
  }
  // 골목 영감: help counted once a day; thanks, and the invitation or the day's lesson when it adds up
  beggarHelped(n) { const c = this.c, d = c.d, B = beggarState(d); B.help += n; B.day = d.day; c.save(); this.say(thanksSteps(c, this, n)); }
  startTraining(game) {
    const c = this.c, d = c.d;
    if (game !== 'job' && d.slot === 2 && false) return;
    const cost = game === 'job' || game === 'scrap' || game === 'cleanup' ? 0 : Math.round((6000 + d.season * 2000) * feeK(d, game) / 1000) * 1000;
    if (!c.canPay(cost)) { this.toast(`훈련비 ${fmtMoney(cost)}이(가) 부족하다`, '#ff8a8a'); this.game.audio.sfx('deny'); return; }
    this.open(new Training(this, game, cost));
  }
  // Start a match: kind official|free|practice|event|title|spar|dojo
  startMatch(kind, offer) {
    const c = this.c, d = c.d;
    if (offer && offer.mode === 'rumble' && !c.rumbleReady()) { this.say(this.rumbleGate(kind, offer)); return; }   // no throw in an open grab slot, no rumble
    if (offer?.kind === 'rival') Object.assign(offer, c.rivalTerms(offer));
    if (d.ow && d.ow.chain && !(kind === 'ship' && offer && offer.key === d.ow.chain.key)) chainReset(d);   // two in a row means two in a row
    const go = () => {
      if (offer?.open && CHARACTERS[offer.opp]) offer.oppName = CHARACTERS[offer.opp].name;   // the open challenge: the answer walks out at the entrance
      if (offer?.cashIn === 'player' && (!this.canCashIn || c.champion !== ('cashInChampion' in offer ? offer.cashInChampion : offer.opp))) {
        this.toast('사용할 수 있는 머니 인 더 뱅크 계약권이 없다.', '#ff8a8a');
        return;
      }
      const cfg = this.matchConfig(kind, offer);
      if (this.canScheduleCashIn(kind, offer, cfg)) {
        const ticket = d.mitb, holder = c.cashInCandidate(), champion = c.champion;
        if (holder && !cfg.entrants.some(e => e.char === holder)) {
          cfg.cashIn = {
            entrant: { char: holder, ctrl: 'ai', difficulty: d.season >= 2 ? 'hard' : 'normal' },
            guaranteed: !!(ticket.guaranteed || ticket.awaitingDefense),
            claim: () => { if (c.champion !== champion || !c.consumeMitb(holder, ticket)) return false; c.save(); return true; },
          };
        }
      }
      if (!cfg.cashIn && !offer?.cashIn) {
        const runIn = brRunInDue(c, kind, offer);
        if (runIn) {
          brRunInMark(c, runIn);
          cfg.events = (cfg.events || []).concat({ kind: 'rivalRunIn', who: runIn, at: 20 + (d.day % 5) * 6, noContest: .35 });
        }
      }
      if (!cfg.cashIn && !c.storyMatchPending && this.canInterruptMatch(kind, offer, cfg)) {
        const who = c.revengeRunIn(cfg.entrants.map(e => typeof e.char === 'string' ? e.char : e.char.id));
        if (who) {
          cfg.events = (cfg.events || []).concat({ kind: 'revengeFinisher', who, at: 18 + (d.day % 4) * 6, claim: () => c.markRevengeRunIn(who) });
        }
      }
      if (cfg.career && !['practice', 'spar', 'synLesson', 'auxLesson', 'tutorial', 'questTeach'].includes(kind)) { const inp = this.game.input, card = spCard(c, cfg, a => (inp ? inp.label(a) : a)); if (card) cfg.coachCard = card; }   // 백 관장's card before the bell (MatchScene)
      cfg.oceanAd = oceanAd(d);
      d.x = this.player.x;
      c.save();
      const here = this.loc, px = this.player.x;
      this.game.playMatch(cfg, res => {
        const W2 = new WorldScene(this.game, c, {});
        W2.enter(here, px, true);
        if (res.result?.invalidCashIn) {
          this.game.go(() => { W2.toast(res.result.forfeit ? '캐시인을 거두었다. 가방은 그대로다.' : '심판이 캐시인을 승인하지 않았다.', '#ff8a8a'); return W2; });
          return;
        }
        propsAfter(c.d, cfg, res);
        // 묵해 down: the lights go out and 심연 walks to the ring (the exhibition, in the same ring)
        const ex = W2.exhibitionFor(kind, offer, res);
        if (ex) { W2.afterMatch({ kind, offer, res, quiet: true }); this.game.playMatch(W2.matchConfig('shipEx', ex), res2 => { const W3 = new WorldScene(this.game, c, {}); W3.enter(here, px, true); this.game.go(() => { W3.afterMatch({ kind: 'shipEx', offer: ex, res: res2 }); return W3; }); }); return; }
        this.game.go(() => { W2.afterMatch({ kind, offer, res }); return W2; });
      });
    };
    if (kind !== 'practice' && kind !== 'spar' && kind !== 'synLesson' && kind !== 'auxLesson' && offer?.challenge !== 'forced' && d.injury >= B.injuryDanger) {
      this.open(new Menus.Confirm(this, `부상이 ${Math.round(d.injury)}%입니다. 이 경기에서 100%가 되면 선수 생명이 끝납니다(게임 오버). 그래도 나갈까요?`, go, { danger: 1 }));
      return;
    }
    go();
  }
  matchConfig(kind, o) {
    const c = this.c, d = c.d, me = c.entrant('human');
    if (o?.kind === 'rival') o = c.rivalTerms(o);
    const lv = o && o.difficulty || 'normal';
    const foe = id => {
      const practice = ['tutorial', 'practice', 'spar'].includes(kind);
      const e = Object.assign({ char: id, ctrl: 'ai', difficulty: lv }, practice ? {} : c.ddaFor(id, Career.strongKind(kind, o)));
      if (isBR(id) && kind !== 'tutorial') { const M = brMods(c, id, e.stats); e.stats = M.stats; e.moves = M.moves; }
      if (id === 'fogking' && !practice) Object.assign(e, c.fogMods(e));
      return e;
    };
    if (kind === 'tutorial') return { mode: 'practice', arena: 'gym', entrants: [Object.assign(me, { synergies: null }), { char: 'dohyun', ctrl: 'dummy', difficulty: 'normal' }] /* 백 관장's basics: 서도현 is the partner the lines talk to */, practice: { infinite: true }, skipIntro: true, tutorial: true, career: 1, music: 'gym' };
    { const S = this.shipConfig(kind, o, me, foe, lv); if (S) { S.props = this.propsFor(kind, o); return S; } }
    if (kind === 'brRaid') {
      const lu = o.lineup, crew = lu.who.map(id => Object.assign(foe(id), { team: 1, waitTurn: 4.4, difficulty: d.season >= 2 ? 'hard' : 'normal' }));
      if (lu.late) crew.push(Object.assign(foe(lu.late), { team: 1, waitTurn: 4.4, late: 50, armed: 1, difficulty: d.season >= 2 ? 'hard' : 'normal' }));
      const help = o.help ? [{ char: 'dohyun', ctrl: 'ai', team: 0, late: 16, difficulty: d.season >= 2 ? 'hard' : 'normal' }] : [];   // 서도현, once: an ally who walks in
      return { mode: 'street', arena: 'lobby', entrants: [Object.assign({}, me, { team: 0 }), ...crew, ...help], career: 1, title: 'LOBBY BRAWL · 로비를 지켜라!', events: [{ kind: 'chairs', xs: [180, 330, 560, 720] }], introTime: 3.4, music: 'blackrope', preTalk: null, allyLine: help.length ? raidHelpLines() : null };
    }
    if (kind === 'brawl') {
      const B2 = c.gangMatch();
      return { props: this.propsFor(kind, o), mode: 'street', arena: 'lobby', entrants: [Object.assign({}, me, { team: 0 }), ...B2.gang], career: 1, title: B2.gang.length > 2 ? '로비 난투 1 대 3' : '로비 난투', events: [{ kind: 'chairs', xs: [250, 640] }].concat(B2.events), introTime: 3.3, music: 'rumble', preTalk: this.preTalk('galchi', o) };
    }
    if (kind === 'revenge') return { mode: 'single', arena: 'basement', special: new RNG(d.day * 3 + 1).chance(.4) ? 'cage' : null, entrants: [me, foe(o.opp)], career: 1, boss: true, title: '지하 리벤지 매치', events: [{ kind: 'chairs', xs: [262, 638] }].concat(new RNG(d.day * 5 + d.season).chance(.5) ? [{ kind: 'coachChair', when: 'foeLosing', below: .6, coachName: `${o.oppName}의 패거리` }] : []), introTime: 3.6, music: 'boss', preTalk: this.preTalk(o.opp, o) };
    // favours: a friendly match in the basement; showing a move on them in the gym ring
    // 야항 레슬링, in the cellar: its regulars, and its king (안개왕 walks out of the fog)
    if (kind === 'yahang') return { mode: 'single', arena: 'basement', entrances: c.entranceOpt(kind, o, this.game.settings), entrants: [me, foe(o.opp)], career: 1, title: '야항 레슬링', introTime: 3.2, music: 'boss', preTalk: this.preTalk(o.opp, o) };
    if (kind === 'yahangKing') return { mode: 'single', arena: 'basement', entrances: c.entranceOpt(kind, o, this.game.settings), entrants: [me, Object.assign(foe('fogking'), { boss: true })], career: 1, boss: true, bossPhases: { by: ['hp'], max: 2 }, title: '야항의 왕 — 안개왕', introTime: 4.2, music: 'boss', preTalk: this.preTalk('fogking', o) };
    if (kind === 'questSpar') return { mode: 'single', arena: 'basement', entrants: [me, foe(o.opp)], career: 1, title: '연습 상대', skipIntro: false, introTime: 2.4, music: 'gym' };
    if (kind === 'questTeach') return { mode: 'practice', arena: 'gym', entrants: [Object.assign(me, { fin: 100 }), { char: o.opp, ctrl: 'dummy', difficulty: 'normal' }], practice: { infinite: true }, skipIntro: true, career: 1, music: 'gym', lesson: { move: o.move, name: '기술 알려 주기', how: `${CHARACTERS[o.opp].name}에게 '${MOVES[o.move].name}'을(를) 걸어 주자 (잡고 그 칸의 키)` } };
    // a 시너지 lesson: the gym ring, the dummy, the moves lent to the slots for the hour
    if (kind === 'auxLesson') {   // 파식대 학원's I lesson: only that one in the slots, full energy, a dummy doing its part
      const X = AUX[o.aux], T = AUX_LESSON[o.aux], K = t => auxKeys(t, a => this.game.input.label(a));
      const L = Object.assign(me, { aux: [o.aux], fin: 100, synergies: null });
      return { mode: 'practice', arena: 'gym', entrants: [L, { char: 'dummy', ctrl: 'dummy', difficulty: 'normal' }], practice: { infinite: true }, skipIntro: true, career: 1, music: 'gym', lesson: { id: o.aux, aux: o.aux, by: '파식대 강사', name: X.name, how: K(X.how), steps: T.steps.map(K), dummy: T.dummy, place: T.place } };
    }
    if (kind === 'synLesson') { const S = SYNERGY[o.syn], mv = JSON.parse(JSON.stringify(c.d.moves)); if (MOVES[S.a] && MOVES[S.a].pos !== 'dash' && !Object.values(mv.front).includes(S.a)) mv.front.n = S.a; if (S.seq && !Object.values(mv.front).includes('irishWhip')) mv.front.f = 'irishWhip'; if (S.seq) mv.catch = S.a; const L = Object.assign(me, { moves: mv, synergies: [o.syn], fin: 100 }); if (MOVES[S.a] && MOVES[S.a].pos === 'dash') L.char = Object.assign({}, L.char, { dashSig: S.a }); return { mode: 'practice', arena: 'gym', entrants: [L, { char: 'dummy', ctrl: 'dummy', difficulty: 'normal' }], practice: { infinite: true }, skipIntro: true, career: 1, music: 'gym', lesson: { id: o.syn, name: S.name, how: this.synergyKeys(S.how), tutor: !!o.tutor, steps: synSteps(S, this.game.input) } }; }   // only the lesson's 시너지: two catches on the same key never steal it (Codex 2026-11-29)
    if (kind === 'practice' || kind === 'spar') return { mode: 'practice', arena: 'gym', entrants: [me, { char: o && o.opp || 'dummy', ctrl: 'dummy', difficulty: 'normal' }], practice: { infinite: true }, skipIntro: true, career: 1, music: 'gym' };
    if (o && o.mitb) { const id = o.mitbFoe && CHARACTERS[o.mitbFoe] ? o.mitbFoe : c.mitbFoe(); return { entrances: c.entranceOpt(kind, o, this.game.settings), mode: 'single', special: 'ladder', mitb: true, arena: c.titleVenue.arena, entrants: [me, foe(id)], career: 1, title: '머니 인 더 뱅크', music: 'rumble', introTime: 3.6, dda: d.dda }; }
    if (o && o.mode === 'rumble') {
      const pool = ['taesan', 'haneul', 'neon', 'mandeok', 'dongsu', 'bokja', 'dueok', 'palcho', 'baeksang', 'bjorn', 'baekpa', 'dohyun'];
      return { mode: 'rumble', arena: 'hall', entrants: [me, ...new RNG(d.day * 31).shuffle(pool).slice(0, 9).map(foe)], career: 1, title: '만선 럼블' };
    }
    if (o && o.mode === 'tag') return { mode: 'tag', arena: o.arena || 'pier', entrants: [me, { char: 'dohyun', ctrl: 'ai', difficulty: 'hard' }, foe('dueok'), foe('baeksang')], career: 1, title: '항구 태그 대전' };
    const sp = o && o.special, bossF = o && o.bossPhases ? Object.assign(foe(o.opp), { boss: true }) : null;
    if (o?.cashIn === 'player' && bossF) bossF.hpStart = o.opp === c.champion ? .62 : .74;
    const beltHolder = d.flags.champion ? 'player' : o && o.opp && o.opp === c.champion ? o.opp : null;
    const arena = o?.title ? c.titleVenue.arena : o?.arena || 'hall';
    const quake = kind === 'official' && oceanState(d) === 'FIRST_INVASION_PENDING' && !!o && (o.arena || 'hall') === 'hall' && (o.mode || 'single') === 'single' && !o.title && !sp && !o.falls && !o.iron;
    const cfg0 = { beltHolder, beltVacant: !!(o && o.final), entrances: c.entranceOpt(kind, o, this.game.settings), music: o && isBR(o.opp) ? 'blackrope' : undefined, special: sp || null, falls: o && o.falls || 0, iron: o && o.iron || 0, bossPhases: o && o.bossPhases ? { by: ['fall', 'kickout', 'hp'], max: 3 } : null, events: this.matchEvents(kind, o).concat(d.buffs && d.buffs.chair ? [{ kind: 'chairs', xs: [270] }] : [], sp === 'cell' ? [{ kind: 'chairs', xs: [80, 820] }] : []), preTalk: o && CHARACTERS[o.opp] ? this.preTalk(o.opp, o) : null, mode: o && o.mode || 'single', arena, entrants: [me, bossF || foe(o ? o.opp : 'dohyun')], career: 1, boss: o && (o.title || o.opp === 'fogking' || o.kind === 'rival'), title: o && o.title ? '챔피언 타이틀 매치' : o && o.kind === 'weekly' ? '주간 파이널' : o && o.kind === 'brmatch' ? `${BR.name} · ${o.oppName}` : o && o.kind === 'dojo' ? '도장 깨기' : o && o.kind === 'rival' ? `라이벌전 ${o.rival}차전` : null, introTime: o && (o.title || o.kind === 'rival') ? 4.2 : 3.2 };
    if (quake) cfg0.events.push({ kind: 'oceanQuake', at: 20 + (d.day % 4) * 3 });
    if (o?.kind === 'rival') {   // 서도현's chapter (rivalStory.js): always one on one
      const C = o.rv || {};
      cfg0.music = 'rival';
      cfg0.title = `라이벌전 ${o.rival}차 · ${C.title || '서도현'}`;
      cfg0.ruleText = `${C.place} · ${C.rule}` + (C.stake ? ` · 걸린 것: ${C.stake}` : '');
      cfg0.rivalBoard = ['RIVAL', `서도현 — 라이벌전 ${o.rival}차`];
      cfg0.preTalk = rivalPreTalk(o);
      cfg0.habitText = habitBellText(o);
      if (o.habit) cfg0.entrants[1].studied = o.habit;   // 버릇 연구 (combat/HabitRead.js)
      if (C.key === 'gym') { cfg0.refLook = 'trainer'; cfg0.entrances = null; cfg0.rules = { ko: false, pin: true, ringOut: 'none' }; }   // the open sparring: 백 관장 in the stripes, no walk-outs, a pin and nothing else
      if (C.key === 'knot' && C.v === 'knot') cfg0.rules = { ko: true, pin: true, ringOut: 'none' };
      if (C.special === 'ladder') cfg0.prize = 'contract';
    }
    if (o?.rvFinal && o.opp === 'dohyun') {   // the final against him while the story waits for it: the last chapter
      const hb = topHabit(d), F = { habit: hb, rv: { key: 'knot' } };
      cfg0.music = 'rival';
      cfg0.rivalBoard = ['FINAL', '서도현 — 라이벌 마지막 장'];
      cfg0.preTalk = rivalPreTalk(F);
      cfg0.habitText = habitBellText(F);
      if (hb) cfg0.entrants[1].studied = hb;
    }
    if (o?.cashIn === 'player') {
      const champion = 'cashInChampion' in o ? o.cashInChampion : c.champion, ticket = d.mitb;
      cfg0.title = '머니 인 더 뱅크 · 3인 챔피언십 매치';
      cfg0.falls = 0; cfg0.bossPhases = null; cfg0.preTalk = null;
      cfg0.rules = { ko: true, pin: true, ringOut: 'none' };
      cfg0.playerCashIn = true;
      cfg0.beltVacant = !champion;
      cfg0.events = [];
      cfg0.entrances = { ...(cfg0.entrances || {}), player: cfg0.entrances?.player || { stage: 'known' }, only: ['player'], short: true };
      cfg0.claimPlayerCashIn = () => {
        if (c.champion !== champion || !c.consumeMitb('player', ticket)) return false;
        c.save();
        return true;
      };
      const defending = foe(c.cashInRival(o.opp));
      defending.hpStart = .74;
      cfg0.entrants.push(defending);
    }
    return cfg0;
  }
  afterMatch(info) {
    const c = this.c, { kind, offer, res } = info;   // info.quiet: a cash-in follows at once (no result screen yet)
    if (kind === 'tutorial') { if (res.completed) c.d.flags.tutored = 1; this.toast(res.completed ? '기초 훈련 수료! 백 관장: "나쁘지 않군. 땀 닦고 가."' : '기초 훈련을 중간에 그만뒀다.', res.completed ? '#9be36b' : '#c9d4ff'); c.save(); return; }
    if (res.quit && kind === 'practice') { this.toast('연습을 마쳤다.'); return; }
    if (kind === 'questSpar') { this.finishQuest('spar', res.won ? QUEST.sparWin : 0); c.spendSlot(1).forEach(m => this.toast(m, '#ffb347')); c.save(); return; }
    if (kind === 'questTeach') { if (res.lesson) this.finishQuest('teach'); else this.toast('아직 기술을 보여 주지 못했다.', '#c9d4ff'); c.save(); return; }
    if (kind === 'auxLesson') { const X = AUX[offer.aux]; if (res.lesson) { c.learnAux(offer.aux); c.save(); this.game.audio.sfx('good'); this.toast(`보조 기술 습득: ${X.name} — Tab → 상황 기술에서 I 칸을 확인하자`, '#ff8a2b'); } else { c.save(); this.toast('강습을 끝까지 하지 못했다. 다음엔 수업료 없이 다시 받는다.', '#ffb347'); } return; }
    if (kind === 'synLesson') { const S = SYNERGY[offer.syn]; if (res.lesson) { c.learnSynergy(offer.syn); coachQuiet(c, 'follow'); if (offer.tutor || c.d.flags.synTutorDue === offer.syn) { c.d.flags.synTutor = 1; c.d.flags.synTutorDue = null; } c.save(); this.game.audio.sfx('good'); this.toast(`시너지 습득: ${S.name}`, '#6be38a'); this.lesson = offer.tutor ? [{ who: 'trainer', text: `그거다! ${S.name}. 시너지는 그렇게 잇는 거다.` }, { who: 'trainer', text: '다른 조합은 사전(Tab → 시너지)에 다 나와 있다. 두 기술을 갖추면 노랗게 뜬다. 그땐 수업료 들고 와라. 하하!' }] : [{ who: 'trainer', text: `그거다. ${S.name}. 몸이 기억할 때까지 링에서 써 봐라.` }]; } else this.toast('수업을 끝내지 못했다. 다시 오면 수업료 없이 가르쳐 준다.', '#c9d4ff'); return; }
    const sum = c.applyResult(kind === 'spar' ? 'practice' : kind, res, { offer });
    if (kind !== 'practice' && kind !== 'spar' && !res.quit && res.human && !coachSeen(c.d, 'first')) { const H = res.human; coachDue(c.d, 'first', { won: !!res.won, draw: !!res.draw, how: res.result && res.result.how, moves: H.moves || 0, follows: H.follows || 0, guards: H.guards || 0, taken: H.maxHp ? H.dmgTaken / H.maxHp : 0, fin: H.finUses || 0, syn: (c.d.syn || []).length }); }
    // the official match cut short: the harbour, the ship, the dark hall, and three sailors in the ring
    if (res.result && res.result.interrupted) { c.save(); this.oceanBusy = true; const was = offer && CHARACTERS[offer.opp] ? offer.opp : null; this.playCine(invasionCine(this, () => { this.oceanBusy = false; this.startMatch('oceanSpecial', { opp: 'owchief', oppName: '선항 레슬링', kind: 'oceanSpecial', reward: OCEAN.special.money, fame: OCEAN.special.fame, difficulty: c.d.season >= 2 ? 'expert' : 'hard', was }); })); return; }
    if (kind === 'yahang' && res.won) { yahangOf(c.d).wins++; c.save(); }
    if (kind === 'yahangKing' && res.won) this.playCine(fogClearsCine(this));
    if (offer && offer.kind === 'dojo' && res.won) {
      c.d.flags['dojo_' + offer.opp] = 1;
      // "이기면 우리 기술을 가르쳐 주지": one of the winner's own moves, else one of the gym's lessons for free
      const ch = CHARACTERS[offer.opp], own = [...Object.values(ch.moves.front || {}), ...Object.values(ch.moves.rear || {})].filter((id, i, a) => MOVES[id] && !c.d.known.includes(id) && a.indexOf(id) === i);
      const gym = LEARNABLE.filter(l => l.by === 'rival' && MOVES[l.id] && !c.d.known.includes(l.id)).map(l => l.id);
      const id = own.length ? own[Math.floor(Math.random() * own.length)] : gym[0];
      c.d.flags['taught_' + offer.opp] = 1;
      if (id) this.lesson = [{ who: offer.opp, text: `약속은 약속이지. 우리 도장 기술 '${MOVES[id].name}', 지금 가르쳐 주마.` }, { act: () => { c.learn(id); c.save(); this.toast(learnedText(id), '#6be38a'); this.game.audio.sfx('good'); } }, { who: offer.opp, text: '그리고 다른 기술도 배우고 싶으면 언제든 와. 수업료는 받지만.' }];
      else this.lesson = [{ who: offer.opp, text: '…가르칠 게 없군. 우리 기술은 이미 다 알잖아. 대신 이건 수업료 돌려주는 셈 치고.' }, { act: () => { c.earn(20000); this.toast('도장 사례금 +' + fmtMoney(20000), '#9be36b'); } }];
    }
    // BLACK ROPE: the raid's outcome, what they say after a match with you, and a challenge after a run-in
    if (kind === 'brRaid') { const out = brRaidResult(c, !!res.won); c.save(); this.playCine(res.won ? raidWonCine(this, out) : raidLostCine(this, out)); if (offer && offer.help && !res.quit) this.lesson = (this.lesson || []).concat([{ who: 'dohyun', text: '…빚진 거 아니다. 다음 라이벌전에서 제대로 갚아.', expr: 'fierce' }]); }
    else if (offer && isBR(offer.opp) && !res.quit) this.lesson = (this.lesson || []).concat([{ who: offer.opp, text: brAfterLine(c.d, offer.opp, !!res.won), expr: res.won ? 'hurt' : 'happy' }]);
    const RI = res.match && res.match.runIn;
    if (RI && !RI.special && CHARACTERS[RI.who]) { brState(c.d).rematch = 1; this.lesson = (this.lesson || []).concat([{ who: RI.who, text: RI.nc ? '심판이 경기를 끊었군. 아쉽게 됐어, 챔피언 후보님.' : RI.hit ? '내 선물은 잘 받았나? 다음엔 링 위에서 직접 주지.' : '피했다고 끝난 줄 알아? 사장실에 도전장 넣어 뒀다.', expr: 'fierce' }, { who: null, name: BR.name, text: `${CHARACTERS[RI.who].name}의 재대결 요구가 사장실 제안에 올라왔다.` }]); }
    if (offer && offer.opp && CHARACTERS[offer.opp] && !res.quit) { const S0 = c.d.flags.seenEnt || (c.d.flags.seenEnt = {}); S0[offer.opp] = 1; }
    // 주간 파이널: the beaten finalist keeps the promise
    if (kind === 'weekly' && offer && res.won) {
      c.d.flags.weeklyWins = (c.d.flags.weeklyWins || 0) + 1;
      const L = c.weeklyLesson(offer.opp), who = offer.opp;
      if (L && L.move) this.lesson = [{ who, text: pick([`…졌다. 약속은 약속이지. 내 '${MOVES[L.move].name}', 제대로 보여 주마.`, `주간 파이널 우승자에게 주는 선물이다. '${MOVES[L.move].name}', 잘 봐 둬.`]) }, { act: () => { c.learn(L.move); c.save(); this.toast(learnedText(L.move), '#6be38a'); this.game.audio.sfx('good'); } }];
      else if (L && L.fin) this.lesson = [{ who, text: `…내 피니셔까지 보여 줘야 하나. 좋아, '${FINISHERS[L.fin].name}'. 몸으로 기억해라.` }, { act: () => { c.learnFinisher(L.fin); c.save(); this.toast(`새 피니셔 습득: ${FINISHERS[L.fin].name} (Tab → 기술에서 F로 바꾸기)`, '#ffd65a'); this.game.audio.sfx('good'); } }];
      else this.lesson = [{ who, text: '더 가르칠 게 없군. 대신 이거라도 받아 둬.' }, { act: () => { c.earn(20000); this.toast('주간 파이널 특별 상금 +' + fmtMoney(20000), '#9be36b'); } }];
    }
    // 선항 레슬링: the special match, the ship's gates, the sudden fights, the ticket (see shipAfter)
    if (/^ship|^oceanSpecial$/.test(kind)) this.shipAfter(kind, offer, res);
    // the first belt: a ceremony
    if (kind === 'title' && res.won && c.d.flags.champion && !c.d.flags.ceremony && c.d.flags.champDay === c.d.day) this.playCine(ceremonyCine(this));
    if (kind === 'free' || kind === 'dojo' || kind === 'brawl' || kind === 'revenge' || kind === 'weekly' || kind === 'brRaid' || /^ship|^oceanSpecial$/.test(kind)) { const msgs = c.spendSlot(1); msgs.forEach(m => this.toast(m, '#ffb347')); }
    if (kind === 'brawl') {
      if (res.won) { c.d.flags.gangBeaten = (c.d.flags.gangBeaten || 0) + 1; this.toast('악동단을 쫓아냈다! 사장님이 로비 지킴이 보너스를 줬다.', '#9be36b'); }
      else if (!res.quit) { const st = Math.min(12000, c.d.money); if (st > 0) { c.pay(st); this.toast(`악동단이 지갑을 털어 갔다… -${fmtMoney(st)}`, '#ff8a8a'); } }
    }
    if (kind === 'revenge') { c.d.revenge = null; this.toast(res.won ? '지하의 리벤지를 짓밟았다! 판돈을 챙겼다.' : '지하에서 졌다… 소문이 금방 퍼질 거다.', res.won ? '#9be36b' : '#ff8a8a'); }
    // a beaten wrestler may teach one of their moves the first time you beat them (서도현's chapters have their own words, below)
    if (res.won && offer && offer.kind !== 'dojo' && offer.kind !== 'weekly' && offer.kind !== 'rival' && !offer.rvFinal && CHARACTERS[offer.opp] && !CHARACTERS[offer.opp].thug && !c.d.flags['taught_' + offer.opp] && offer.opp !== 'fogking') {
      const ch = CHARACTERS[offer.opp], pool = [...Object.values(ch.moves.front || {}), ...Object.values(ch.moves.rear || {})].filter((id, i, a) => MOVES[id] && !c.d.known.includes(id) && a.indexOf(id) === i);
      if (pool.length && Math.random() < .6) {
        const id = pool[Math.floor(Math.random() * pool.length)], mv = MOVES[id];
        c.d.flags['taught_' + offer.opp] = 1;
        this.lesson = [{ who: offer.opp, text: pick([`…좋은 경기였다. 너라면 써도 되겠지. 내 기술 '${mv.name}', 가르쳐 주마.`, `흥, 졌다. 대신 이건 알아 둬. '${mv.name}'은 이렇게 거는 거다.`, `다음엔 안 진다. 그래도… 내 '${mv.name}', 한 번 보여 주지.`]) }, { act: () => { c.learn(id); c.save(); this.toast(learnedText(id), '#6be38a'); this.game.audio.sfx('good'); } }];
      }
    }
    // a beaten wrestler may come back for revenge a few days later
    if (res.won && (kind === 'official' || kind === 'free' || kind === 'dojo') && offer && CHARACTERS[offer.opp] && offer.opp !== 'fogking' && offer.kind !== 'rival' && !c.d.revenge && Math.random() < (c.d.flags.revengeSeen ? .4 : .8)) { c.d.flags.revengeSeen = 1; c.d.revenge = { opp: offer.opp, oppName: offer.oppName || CHARACTERS[offer.opp].name, day: c.d.day + 2, until: c.d.day + 7, invited: false }; }
    // 서도현's chapter, or the final against him: the chapter's words, the note or the question, what he read, the handshake
    if (offer && (offer.kind === 'rival' || (offer.rvFinal && offer.opp === 'dohyun'))) this.lesson = (this.lesson || []).concat(res.quit ? [{ who: 'dohyun', text: '…기권이라. 실망이다. 다음 장에선 끝까지 서 있어라.', expr: 'smug' }] : rivalAfterSteps(this, offer, res, { final: offer.kind !== 'rival' }));
    if (kind === 'official' || kind === 'event' || kind === 'title') { const msgs = c.spendSlot(1); msgs.forEach(m => this.toast(m, '#ffb347')); }
    c.save();
    if (!info.quiet) this.open(new Menus.ResultMenu(this, sum, res, kind, offer));
    else (sum.lines || []).slice(0, 2).forEach(l => this.toast(l, '#ffd65a'));
  }
  canScheduleCashIn(kind, offer, cfg) {
    return !!this.c.champion && cfg.beltHolder === this.c.champion && this.canInterruptMatch(kind, offer, cfg);
  }
  canInterruptMatch(kind, offer, cfg) {
    return ['official', 'title'].includes(kind) && !!offer &&
      !['rival', 'fogChallenge'].includes(offer.kind) && !offer.cashIn &&
      ['single', 'pin'].includes(cfg.mode) && cfg.entrants.length === 2 && !cfg.special && !cfg.rules?.downs && !cfg.falls && !cfg.iron && !cfg.bossPhases &&
      !cfg.events?.some(e => e.kind === 'oceanQuake' || e.kind === 'rivalRunIn');
  }
  // Face to face in the ring before the bell: the opponent's line, the player's answer, a small effect.
  preTalk(id, o) {
    const c = this.c, line = PRE[id] ? PRE[id].ring : CHARACTERS[id] ? CHARACTERS[id].lines.intro : null;
    if (!line) return null;
    const first = preFightLine(id, c);
    return { opp: id, lines: [{ who: id, text: first }, { who: id, text: line, expr: 'fierce' }],
      choices: [
        { label: '"한 방에 끝내 주지."', reply: pick(['뭐라고?! 후회하게 해 주마!', '하, 입만 살았군!', '그 말, 링 바닥에서 다시 해 봐라!']), fx: 'taunt' },
        { label: '"좋은 경기 합시다."', reply: pick(['…흥, 예의는 아는군.', '그래, 끝나고도 그 말 할 수 있으면.', '좋아. 봐주진 않는다.']), fx: 'respect' },
        { label: '"……" (말없이 노려본다)', reply: pick(['…뭘 봐?', '…눈싸움은 내가 이긴다.', '……']), fx: 'stare' },
      ] };
  }
  checkGameOver() { if (this.c.d.injury >= 100) { this.game.go(() => new Menus.GameOverScene(this.game, this.c)); return true; } return false; }
  // ---- update ----
  update(dt) {
    this.t += dt;
    const inp = this.game.input, A = this.game.audio, p = this.player, L = this.L;
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter(t => t.t < 3.4);
    // fadeT must land on exactly 0: it is a "transition running" flag as well as a timer
    if (this.fadeT > 0) { this.fadeT = Math.max(0, this.fadeT - dt); if (this.fadeT <= .22 && this.fadeTo) { const f = this.fadeTo; this.fadeTo = null; f(); } }
    const fading = this.fadeT > 0;
    if (!this.cine && this.cineQ.length && !this.overlays.length && !this.dialog && !fading) { const n = this.cineQ.shift(); this.cine = new Cutscene(this, n.script, n.o); this.cine.start(); }
    if (this.cine) {
      this.cine.update(dt);
      if (this.cine && this.cine.done) this.cine = null;
      for (const a of this.npcs) this.npcThink(a, dt);
      if (this.npcs.some(a => a.gone)) this.npcs = this.npcs.filter(a => !a.gone);
      this.prompt = null; this.physics(p, dt, 0); p.pose(dt); for (const a of this.npcs) a.pose(dt);
      return;
    }
    for (const a of this.npcs) this.npcThink(a, dt);
    if (this.npcs.some(a => a.gone)) this.npcs = this.npcs.filter(a => !a.gone);
    this.tickApproach(dt);
    this.guide = this.findGuide();
    if (this.overlays.length) { this.overlays[this.overlays.length - 1].update(dt); this.physics(p, dt, 0); p.pose(dt); for (const a of this.npcs) a.pose(dt); return; }
    if (this.dialog) { this.dialog.update(dt); this.physics(p, dt, 0); p.pose(dt); for (const a of this.npcs) a.pose(dt); return; }
    if (this.c.d.synNews && this.c.d.synNews.length && !fading) { const k = this.c.d.synNews.shift(), S = SYNERGY[k], d1 = this.c.d; if (S && S.kind === 'syn' && !d1.flags.synTutor && !d1.flags.synTutorDue) { d1.flags.synTutorDue = k; this.c.save(); this.synTutorCome(); } if (S) this.toast(`시너지가 추가되었습니다: ${needMoves(S).map(synName).join(' + ')} → ${S.name} (${S.kind === 'syn' ? '백 관장' : '파식대 학원'})`, '#ffd65a'); }
    if (!fading && this.coachTick(dt)) return;
    if (this.c.d.flags.auxTip === 'due' && !fading) { this.c.d.flags.auxTip = 1; this.c.save(); this.say([{ who: null, name: '알림', text: `{y}${this.game.input.label('aux')} 키 보조 기술{/}이 생겼다. 지금 쓰던 두 기술은 그대로다. ${this.game.input.label('info')} → {y}상황 기술{/}에서 칸에 넣고 빼며, 조건·에너지·숙련도도 거기서 본다.` }, { who: null, name: '알림', text: `새 보조 기술은 부두의 {y}파식대 학원{/}에서 연습 링 강습으로 배운다. 칸은 둘, 레벨 ${AUX_SLOT3_LV}에 하나 더 열린다.` }]); return; }
    if (this.c.d.flags.seasonEnd && !fading) { this.c.d.flags.seasonEnd = false; this.open(new Menus.SeasonEndMenu(this)); return; }
    if (!fading && this.loc === 'lobby' && !this.oceanBusy && !this.endBusy && this.offerFogFight(true)) return;
    if (!fading && !this.escaping && this.loc === 'ship10' && oceanState(this.c.d) === 'ESCAPE_SEQUENCE' && p.x >= ESCAPE_X - 50) { this.escaping = true; this.playCine(escapeCine(this), { onEnd: () => { this.escaping = false; } }); return; }
    let mx = (inp.down('right') ? 1 : 0) - (inp.down('left') ? 1 : 0);
    if (fading) mx = 0;
    this.runCheck(p, mx);
    this.physics(p, dt, mx);
    if (inp.pressed('up') && p.ground && !fading) { p.vy = -250; p.ground = false; A.sfx('jump'); }
    p.pose(dt);
    for (const a of this.npcs) a.pose(dt);
    // what is near?
    this.prompt = fading ? null : this.findPrompt();
    if (!fading) {
      // talk/use: E, or Enter/Space; doors: F, or any of those while standing at a door
      const use = inp.pressed('interact') || inp.menuPressed('confirm');
      const pr = this.prompt;
      if (pr && pr.kind === 'door' && (use || inp.pressed('door'))) this.goDoor(pr.door);
      else if (pr && pr.kind !== 'door' && use) this.use(pr);
      else if (!pr && (inp.pressed('interact') || inp.pressed('door') || inp.rawPressed('Enter')) && !inp.pressed('up')) this.nothingHere();
      if (inp.pressed('info')) { A.sfx('ui'); this.openInfo(1); }
      else if (inp.pressed('map')) { A.sfx('ui'); this.open(new Menus.MapMenu(this)); }
      else if (inp.pressed('pause')) { A.sfx('ui'); this.open(new Menus.PauseMenu(this)); }
    }
    const want = clamp(p.x - VIEW_W / 2 + p.face * 40, 0, Math.max(0, L.w - VIEW_W));
    this.camX = damp(this.camX, want, 5, dt);
  }
  // Pressing talk or door with nothing in reach: say what is nearest instead of silently doing nothing.
  nothingHere() {
    const p = this.player; let best = null, bd = 1e9;
    for (const a of this.npcs) { const d = Math.abs(a.x - p.x); if (d < bd) { bd = d; best = { x: a.x, name: NPCS[a.id].name }; } }
    for (const d of this.L.doors) { if (d.when && !d.when(this.c.d)) continue; const dd = Math.abs(d.x - p.x); if (dd < bd) { bd = dd; best = { x: d.x, name: d.label + ' 문' }; } }
    if (!best || bd > 260) return;
    if (this.hintT && this.t - this.hintT < 1.2) return;
    this.hintT = this.t;
    this.toast(`${josa(best.name, '은/는')} ${best.x > p.x ? '오른쪽' : '왼쪽'}에 있다. 가까이 가서 누르자.`, '#c9d4ff');
  }
  // ---- where to go next: a goal line in the HUD and an arrow toward the next door or person ----
  objective() {
    const c = this.c, d = c.d, ct = d.contract;
    if (d.injury >= B.injuryDanger) return { text: '항구의원에서 부상 치료하기', loc: 'clinic', x: 400, col: '#ff8a8a' };
    if (!d.flags.metBoss) return { text: '사장실에 가서 구만석 사장과 대화하기', loc: 'office', x: 400 };
    { const O = this.oceanObjective(); if (O) return O; }
    if (ct && ct.title) { const V = this.c.titleVenue; return { text: `${V.name}에서 타이틀 매치 (~${ct.day}일)`, loc: V.loc, x: V.x }; }
    if (ct) return { text: `경기장 대기실 — ${ct.kind === 'event' ? ct.oppName : Menus.matchName(ct) + ' · ' + ct.oppName} (~${ct.day}일)`, loc: 'arena', x: 600, contract: 1 };
    if (this.canCashIn) return { text: `경기장 대기실에서 가방 캐시인 신청 (${c.mitbDays}일 남음)`, loc: 'arena', x: 600, col: '#ffd65a' };
    if (d.injury >= B.injuryWarn) return { text: '부상 주의: 항구의원에 들러 치료하기', loc: 'clinic', x: 400, col: '#ffb347' };
    if (questActive(d)) { const q = d.quest; return { text: questText(q) + ` · ${questDeadline(d, q)}`, loc: q.kind === 'spar' ? 'basement' : q.kind === 'teach' ? 'gym' : q.kind === 'item' && (d.items[q.item] || 0) === 0 ? 'shop' : 'lobby', x: q.kind === 'spar' ? 470 : q.kind === 'teach' ? 860 : q.kind === 'item' && (d.items[q.item] || 0) === 0 ? 200 : 900, col: '#ff8fc4' }; }
    if (worldReady(d) && d.harbor.called) return { text: '부두 끝에서 세계로 가는 배에 오르기', loc: 'street', x: HARBOR.end - 10, col: '#49d6ff' };
    if (d.flags.champion) { const id = c.contender; return { text: champGoal(c, id && CHARACTERS[id] ? CHARACTERS[id].name : null), loc: 'office', x: 400, col: '#ffd65a' }; }
    return { text: '사장실에서 다음 경기 제안 받기', loc: 'office', x: 400 };
  }
  routeTo(loc) {
    if (!LOCATIONS[loc] || loc === this.loc) return null;
    const prev = { [this.loc]: null }, q = [this.loc];
    while (q.length) { const id = q.shift(); for (const dr of LOCATIONS[id].doors) { if ((dr.lock && !this.unlocked(dr.lock)) || (dr.when && !dr.when(this.c.d))) continue; if (!(dr.to in prev)) { prev[dr.to] = { from: id, door: dr }; q.push(dr.to); } } }
    if (!(loc in prev)) return null;
    let step = prev[loc];
    while (step && step.from !== this.loc) step = prev[step.from];
    return step ? step.door : null;
  }
  findGuide() {
    if (this.c.d.flags.noGuide) return null;
    const ob = this.objective(); let x = null, door = null;
    if (ob.loc === this.loc) x = ob.x; else { door = this.routeTo(ob.loc); if (door) x = door.x; }
    return { ob, x, door };
  }
  // A/D twice quickly: run. Letting go or turning round stops it.
  runCheck(p, mx) {
    const inp = this.game.input, tap = inp.pressed('right') ? 1 : inp.pressed('left') ? -1 : 0;
    if (tap) {
      if (this.lastTap && this.lastTap.dir === tap && this.t - this.lastTap.t < B.doubleTap + .06) { if (!p.running) { p.running = true; this.game.audio.sfx('whoosh', { pitch: 1.4 }); p.dust = .3; } }
      this.lastTap = { dir: tap, t: this.t };
    }
    if (!mx || (p.running && p.vx && Math.sign(p.vx) !== mx && Math.abs(p.vx) > 40)) p.running = false;
  }
  physics(a, dt, mx) {
    const L = this.L, spd = a.running ? 214 : 108;
    const want = mx * spd;
    a.vx = Math.abs(want) > 0 ? a.vx + clamp(want - a.vx, -1200 * dt, 1200 * dt) : a.vx * Math.max(0, 1 - dt * 14);
    if (mx) a.face = mx;
    a.vy += 900 * dt;
    a.x += a.vx * dt; a.y += a.vy * dt;
    if (a.y >= a.y0) { if (!a.ground && a.vy > 200) this.game.audio.sfx('land', { p: .4 }); a.y = a.y0; a.vy = 0; a.ground = true; }
    // the broken pier past the dome is closed off until it is rebuilt
    const pierBlocked = a === this.player && this.loc === 'street' && !harborRepaired(this.c.d);
    const hi = pierBlocked ? HARBOR.x : L.w - 18;
    if (pierBlocked && a.x > hi && mx > 0 && this.t - (this.bumpT || -9) > 3) { this.bumpT = this.t; this.toast(this.c.d.harbor ? '무너진 부두다. 표지판을 읽어 보자.' : '낡은 여객 부두 — 붕괴 위험, 출입 금지.', '#c9d4ff'); }
    a.x = clamp(a.x, 18, hi);
    if (a.ground && Math.abs(a.vx) > 30) { a.stepT = (a.stepT || 0) + dt; if (a.stepT > (Math.abs(a.vx) > 150 ? .2 : .3)) { a.stepT = 0; this.game.audio.sfx('step'); } }
    if (a.dust > 0) a.dust -= dt;
  }
  npcThink(a, dt) {
    if (a.leaving) { a.vx = -190; a.face = -1; a.x += a.vx * dt; if (a.x < 30) a.gone = true; return; }
    if (a.scripted) return;
    const p = this.player, d = Math.abs(a.x - p.x);
    if (d < 90) a.face = sgn(p.x - a.x) || a.face;
    if (a.wander && d > 120) {
      a.wT -= dt;
      if (a.wT <= 0) { a.wT = 2 + Math.random() * 3; a.target = a.home + (Math.random() * 2 - 1) * a.wander; }
      if (a.target != null && Math.abs(a.target - a.x) > 4) { a.vx = sgn(a.target - a.x) * 40; a.face = sgn(a.vx); } else a.vx = 0;
      a.x += a.vx * dt;
    } else a.vx = 0;
  }
  // People win over doors and things unless those are clearly closer, so talking is easy to hit.
  findPrompt() {
    const p = this.player, L = this.L, NPC_R = 48, DOOR_R = 26;
    let best = null, bd = NPC_R;
    for (const a of this.npcs) { const d = Math.abs(a.x - p.x); if (d < bd) { bd = d; best = { kind: 'npc', a, x: a.x, label: NPCS[a.id].name, verb: '대화' }; } }
    const npc = !!best;
    for (const d of L.doors) { if (d.when && !d.when(this.c.d)) continue; const dd = Math.abs(d.x - p.x); if (dd < DOOR_R && (!npc || dd < bd - 10)) { bd = dd; best = { kind: 'door', door: d, x: d.x, label: d.label, verb: d.lock && !this.unlocked(d.lock) ? '잠김' : '들어가기' }; } }
    const atDoor = best && best.kind === 'door';
    for (const o of L.objects) { if (o.when && !o.when(this.c.d)) continue; const dd = Math.abs(o.x - p.x); if (dd < Math.max(18, o.w / 2) && (!best || (npc ? dd < bd - 10 : atDoor ? dd < bd - 14 : dd < bd + 6))) { bd = dd; best = { kind: 'obj', o, x: o.x, label: typeof o.label === 'function' ? o.label(this.c.d) : o.label, verb: o.verb || '조사' }; } }
    return best;
  }
  use(pr) {
    const A = this.game.audio, c = this.c, d = c.d;
    if (pr.kind === 'npc') {
      const a = pr.a; a.face = sgn(this.player.x - a.x) || a.face; this.player.face = -a.face; a.talkT = 1.5; A.sfx('ui');
      const deal = this.loc === 'lobby' && discountVisitor(d);
      if (deal?.npc === a.id) {
        this.open(deal.shop === 'shop' ? new Menus.ShopMenu(this, deal) : new Menus.MerchantMenu(this, deal));
        return;
      }
      const R = d.revenge;
      if (R && a.id === R.opp && this.loc === 'basement') { this.say(this.revengeReady()); return; }
      if (R && a.id === R.opp && this.loc === 'lobby' && !R.invited) { this.approachers = this.approachers.filter(ap => ap.a !== a); a.scripted = false; this.say(this.revengeInvite()); return; }
      if (questActive(d) && d.quest.id === a.id) { this.say(this.questTalk(a.id)); return; }
      if ((a.id === 'galchi' || a.id === 'myeolchi') && !a.leaving && this.approachers.some(ap => ap.a.id === 'galchi')) { this.approachers = this.approachers.filter(ap => ap.a.id !== 'galchi' && ap.a.id !== 'myeolchi'); for (const n of this.npcs) if (n.id === 'galchi' || n.id === 'myeolchi') n.scripted = false; this.say(this.gangLines()); return; }
      const lines = talk(a.id, c, this), fish = (d.items.fish || 0) + (d.items.bigFish || 0);
      if (NPCS[a.id] && NPCS[a.id].wrestler && fish > 0) lines.push({ choice: [{ label: `생선 선물하기 (${fish}마리)`, act: () => this.giveFish(a.id) }, { label: '그만두기', go: [] }] });
      this.say(lines);
      return;
    }
    const o = pr.o;
    switch (o.act) {
      case 'train': this.startTraining(o.game); break;
      case 'spar': this.say([{ who: 'trainer', text: '연습 링이다. 상대 행동, 체력을 바꿔 가며 기술을 시험해 봐. 기록도 부상도 남지 않아.' }, { choice: [{ label: '연습 경기 시작', act: () => this.startMatch('practice', { opp: 'dummy' }) }, { label: '그만두기', go: [] }] }]); break;
      case 'vending': A.sfx('ui'); this.open(new Menus.VendingMenu(this)); break;
      case 'schedule': this.say(this.scheduleLines()); break;
      case 'ranking': this.open(new Menus.RankMenu(this)); break;
      case 'rest': this.restMenu(); break;
      case 'trophy': this.say([{ who: null, name: '트로피', text: d.titles.length ? `진열장에 네 이름이 새겨진 트로피가 있다: ${d.titles.map(t => t.name).join(', ')}` : '역대 챔피언들의 트로피. 맨 위 칸은 3년째 안개왕의 것이다. 언젠가 저기에 내 이름을…' }]); break;
      case 'poster': this.say([{ who: null, name: '포스터', text: d.flags.champion ? '포스터 한가운데에 새 챔피언, 내 얼굴이 붙어 있다!' : c.rank <= 5 ? '구석에 작게, 내 얼굴이 들어간 포스터가 생겼다.' : '연맹 선수들의 포스터. 아직 내 얼굴은 없다.' }]); break;
      case 'card': this.openArenaList(); break;
      case 'enter': this.openArenaList(); break;
      case 'locker': this.say([{ who: null, name: '사물함', text: `네 사물함이다. 붕대 ${d.items.bandage || 0}개, 음료 ${d.items.drink || 0}개가 들어 있다. (Tab → 소지품에서 사용)` }]); break;
      case 'bench': this.say([{ who: null, name: '벤치', text: '경기 전 긴장이 몰려온다. 숨을 고르자.' }]); break;
      case 'mirror': this.say([{ who: 'me', text: c.rank <= 3 ? '…이제 제법 챔피언 같은 얼굴이다.' : '거울 속의 나. 아직 갈 길이 멀다.' }]); break;
      case 'fish': this.say([{ who: 'boss', text: '그 물고기들 이름은 다 전 챔피언 이름일세. 저 큰 놈이 "백파"야.' }]); break;
      case 'pojang': this.openFood(); break;
      case 'oldRing': this.say([{ who: null, name: '낡은 링', text: '로프가 늘어지고 매트는 꺼졌다. 그래도 누군가 매일 닦는지 먼지 한 톨 없다.' }]); break;
      case 'oldPoster': this.say([{ who: null, name: '빛바랜 포스터', text: '"혹등고래 역조 — 9차 방어 성공". 등에 고래 문신을 한 젊은 챔피언. 사진 속 얼굴은… 골목 영감이다.' }]); break;
      case 'oldBelt': this.say([{ who: null, name: '먼지 쌓인 벨트', text: '"역조". 어느 먼 항구 이름이 새겨진 낡은 챔피언 벨트. 먼지 아래로 금박이 아직 빛난다.' }]); break;
      case 'plaza': this.say(this.plazaLines()); break;
      case 'fountain': if (c.pay(500)) { A.sfx('coin'); this.say([{ who: 'me', text: '동전을 던졌다. "챔피언이 되게 해 주세요."' }]); d.flags.wish = (d.flags.wish || 0) + 1; } break;
      case 'job': this.say(talk('foreman', c, this)); break;
      case 'clinicBoard': this.openClinic(); break;
      case 'bed': this.openClinic(); break;
      case 'racks': this.openShop(); break;
      case 'sale': this.openShop(); break;
      case 'dojo': this.dojoMenu(); break;
      case 'yahangBoard': this.say(yahangSteps(this.c, this)); break;
      // things that say more than they seem to: 선항's old ship, 등화, the boss's photo and the belt he keeps
      case 'shipPainting': this.say(stateAtLeast(d, 'FIRST_INVASION') ? [{ who: 'boss', text: '내가 기억하던 선항은 저런 단체가 아니었는데…….', expr: 'sad' }] : [{ who: null, name: '오래된 배 그림', text: '거대한 여객선이 먼바다를 가르는 그림. 갑판 위에 작은 링이 그려져 있다.' }, { who: 'boss', text: '아, 저 배 말인가?' }, { who: 'boss', text: '옛날에는 저런 배를 타고 세계를 돌아다니며 레슬링을 하는 사람들도 있었지.' }, { who: 'boss', text: '나도 언젠가 저런 곳에서 경기를 열어 보고 싶었는데 말이야.' }]); break;
      case 'donghwaPoster': this.say([{ who: null, name: '빛바랜 포스터', text: (d.yahang && d.yahang.king) ? '"항구 헤비급 챔피언 등화". 안개 속에서 가면을 벗던 그 얼굴이, 젊은 채로 웃고 있다.' : '"항구 헤비급 챔피언 등화". 12년 전 날짜. 등불처럼 환하게 웃는 챔피언이 벨트를 들고 있다.' }]); break;
      case 'oldPhoto': this.say([{ who: null, name: '빛바랜 사진', text: '젊은 시절의 사장과 벨트를 멘 챔피언이 어깨동무를 하고 있다. 뒷면에 적힌 글씨: "등화와 함께, 항구 챔피언십 우승 날."' }]); break;
      case 'beltCase': this.say([{ who: null, name: '유리 상자 속 벨트', text: '"항구 헤비급 챔피언". 12년 전 등화가 반납한 벨트다. 사장이 손수 닦아 왔는지 금박만은 아직 빛난다.' }, ...(d.flags.champion ? [{ who: 'boss', text: '이제 저건 그냥 옛날 벨트야. 진짜는 자네 허리에 있으니까.', expr: 'happy' }] : [])]); break;
      case 'magazine': this.say([{ who: null, name: '해외 레슬링 잡지', text: '표지에 거대한 여객선과 흰 고래 문장. "OCEAN WRESTLING — 바다 위의 링, 세계 순회 개막". 기사 끝에 작게: "다음 기항지는 새 챔피언이 태어난 항구."' }]); break;
      case 'undergroundRing': if ((d.contract && (d.contract.title || d.contract.mitb) || !(d.revenge && d.revenge.invited)) && this.startAtTitleVenue()) break; if (d.revenge && d.revenge.invited) this.say(this.revengeReady()); else this.say([{ who: null, name: '지하 링', text: '먼지 쌓인 링. 밤마다 누군가 여기서 판돈을 걸고 싸운다는 소문이 있다.' }]); break;
      case 'crates': this.say([{ who: null, name: '나무 상자', text: '"취급 주의: 접이식 의자 50개" …대체 누가 이렇게 많이 쓰는 거지?' }]); break;
      case 'domeGate': if (!this.startAtTitleVenue()) this.say([{ who: 'staff', text: '타이틀전이나 머니 인 더 뱅크 출전 명단이 열리면 들어갈 수 있어요.' }]); break;
      case 'dockSign': this.say(this.signLines()); break;
      case 'academy': this.academyTalk(); break;
      case 'fishSpot': if (!d.owned.includes('rod')) this.say([{ who: null, name: '낚시터', text: '물 밑으로 고기 그림자가 지나간다. 낚싯대가 있으면 여기서 낚시를 할 수 있겠다. (돛대 상회)' }]); else this.open(new Training(this, 'fish', 0)); break;
      case 'wave': if (waveOpen(d)) { A.sfx('ui'); this.open(new Menus.WaveMenu(this)); } else this.say([{ who: null, name: '웨이브 상회', text: `"${MARKET.waveDay}일차 입고 예정". 컨테이너 문에 큼지막한 파도 그림. 안에서 포장 뜯는 소리가 난다.` }]); break;
      case 'pierEnd': this.pierEnd(); break;
      default: if (!this.shipObject(o)) this.toast(o.label);
    }
  }
  // ---- favours and liking ----
  questTalk(id) {
    const c = this.c, d = c.d, q = d.quest, it = QUEST_ITEMS.find(i => i.id === q.item);
    if (q.kind === 'item') return (d.items[q.item] || 0) > 0 ? [{ who: id, text: `오, ${it.name}! 정말 사 왔구나. 고마워!`, expr: 'happy' }, { act: () => { d.items[q.item]--; this.finishQuest('item'); } }] : [{ who: id, text: `${it.name}, 아직이야? ${it.where}에 있을 거야. ${q.until}일까지만 부탁해.` }];
    if (q.kind === 'spar') return this.loc === 'basement' ? [{ who: id, text: '왔구나. 봐주기 없기다!', expr: 'fierce' }, { act: () => this.startMatch('questSpar', { opp: id, oppName: CHARACTERS[id].name, kind: 'questSpar' }) }] : [{ who: id, text: '지하 격투장에서 기다릴게. 로비 끝 계단으로 내려와.' }];
    return this.loc === 'gym' ? [{ who: id, text: `좋아, '${MOVES[q.move].name}'. 나한테 한 번 걸어 줘. 몸으로 배울게.` }, { act: () => this.startMatch('questTeach', { opp: id, move: q.move, kind: 'questTeach' }) }] : [{ who: id, text: '훈련장 링에서 기다리지. 천천히 와.' }];
  }
  finishQuest(kind, extra = 0) {
    const c = this.c, d = c.d, q = d.quest;
    if (!questActive(d, q) || q.kind !== kind) return;
    q.done = 1;
    this.likeUp(q.id, QUEST.gain[kind] + extra, '부탁을 들어줬다');
  }
  likeUp(id, n, why) {
    const c = this.c, d = c.d, steps = addAff(d, id, n), name = CHARACTERS[id] ? CHARACTERS[id].name : id;
    this.game.audio.sfx('good'); this.toast(`${why}: ${name} 호감도 +${n} (${affOf(d, id)}/100)`, '#ff8fc4');
    const L = [];
    for (const s of steps) { const R = questReward(c, id, s); L.push({ who: id, text: R.line, expr: 'happy' }, { act: () => this.toast(`${name}: ${R.text}`, '#9be36b') }); }
    c.save();
    if (L.length) this.say(L);
  }
  giveFish(id) { const d = this.c.d, big = (d.items.bigFish || 0) > 0; if (big) d.items.bigFish--; else d.items.fish--; this.likeUp(id, big ? QUEST.bigFish : QUEST.fish, big ? '참치를 선물했다' : '생선을 선물했다'); }
  // ---- training equipment: 백 관장 says when a station has been outgrown; the list of what can be bought ----
  gearPitch(id) {
    const c = this.c, d = c.d, next = gearNext(d, id), now = gearNow(d, id);
    if (!next) return;
    gymOf(d).pitched[id] = tierOf(d, id) + 1;
    this.say([
      { who: 'trainer', text: `강해진 만큼 더 강한 훈련기구를 사야하지 않겠어? ${josa(now.name, '은/는')} 이제 너한테 장난감이다.` },
      { who: 'trainer', text: `${next.name}. ${fmtMoney(next.price)}. 이번엔 {y}${MECH_NAME[mechOf(id, tierOf(d, id) + 1)]}{/}으로 단련한다. 더 지치지만, 그만큼 훨씬 많이 남는다.` },
      { choice: [{ label: `${next.name} 사기 (${fmtMoney(next.price)})`, act: () => this.buyGearNow(id) }, { label: '나중에', go: [{ who: 'trainer', text: '그래, 돈 모이면 말해라. 기구는 어디 안 간다.' }] }] },
    ]);
  }
  buyGearNow(id) { const c = this.c, next = gearNext(c.d, id); if (!next) return; if (!buyGear(c, id)) { this.game.audio.sfx('deny'); this.toast('돈이 모자란다', '#ff8a8a'); return; } c.save(); this.game.audio.sfx('buy'); this.toast(`새 훈련기구: ${next.name} — 더 어렵고 더 지치고, 효과는 더 크다`, '#49d6ff'); }
  gearList() {
    const d = this.c.d, rows = Object.keys(GEAR).map(id => ({ id, next: gearNext(d, id), now: gearNow(d, id) })).filter(r => r.next);
    if (!rows.length) { this.say([{ who: 'trainer', text: '더 살 기구가 없다. 이제 기구가 아니라 링이 널 키울 거다.' }]); return; }
    this.say([{ who: 'trainer', text: '어느 걸 바꿀래? 비쌀수록 어렵고 지치지만 그만큼 남는다.' }, { choice: rows.slice(0, 5).map(r => ({ label: `${r.now.name} → ${r.next.name} (${MECH_NAME[mechOf(r.id, tierOf(d, r.id) + 1)]}) ${fmtMoney(r.next.price)}`, act: () => this.buyGearNow(r.id) })).concat([{ label: '그만두기', go: [] }]) }]);
  }
  // ---- 시너지: 백 관장's dictionary and lessons, 파식대 학원's books ----
  synergyTalk() {
    const d = this.c.d, first = !d.synBook;
    if (first) { d.synBook = 1; this.c.save(); }
    this.say([
      ...(d.flags.synTutorDue && !d.flags.synTutor && SYNERGY[d.flags.synTutorDue] ? [{ who: 'trainer', text: `아, 그리고 ${SYNERGY[d.flags.synTutorDue].name}. 첫 수업은 공짜라고 했지? 수업 목록에서 무료로 골라라.` }] : []),
      ...(first ? [{ who: 'trainer', text: '기술은 하나씩 따로 놀면 반쪽이다. 서로 다른 둘을 이으면 {y}시너지{/}, 같은 기술을 한 번 더 걸면 {y}연계{/}라고 한다.' }, { who: 'trainer', text: '이 {y}시너지 사전{/}을 줄 테니 봐 둬. 네가 가진 기술로 이을 수 있는 게 노랗게 뜬다. (Tab → 시너지)' }, { act: () => this.toast('시너지 사전을 받았다 (Tab → 시너지)', '#ffd65a') }] : []),
      { who: 'trainer', text: '두 기술을 다 가졌다고 저절로 이어지진 않아. 수업료를 내면 연습 링에서 더미로 몸에 붙여 주마. 연계와 특별한 건 부두의 {y}파식대 학원{/}에서 판다.' },
      { choice: [{ label: '시너지 수업 받기', act: () => this.open(new Menus.SynergyMenu(this, 'trainer')) }, { label: '시너지 사전 보기', act: () => this.openInfo(4) }, { label: '그만두기', go: [] }] },
    ]);
  }
  synergyKeys(text) {
    const actions = { J: 'atk', K: 'grab', Space: 'fin' };
    return text.replace(/\b(?:J|K|Space)\b/g, key => this.game.input.label(actions[key]));
  }
  synLesson(id, o = {}) {
    const S = SYNERGY[id];
    const steps = [{ who: 'trainer', text: `좋아, ${S.name}. ${this.synergyKeys(S.how)}. 더미한테 한 번 제대로 이어 봐라.` }];
    if (MOVES[S.a]?.pos !== 'dash') steps.push({ who: 'trainer', text: `먼저 ${this.game.input.label('atk')}로 더미를 쓰러뜨리고 ${this.game.input.label('grab')}로 잡아라. 잡기 창에서 첫 기술의 키를 확인할 수 있다.` });
    steps.push({ act: () => this.startMatch('synLesson', { syn: id, kind: 'synLesson', tutor: !!o.tutor }) });
    this.say(steps);
  }
  openInfo(tab) { this.open(new Menus.InfoMenu(this, tab)); }
  // 백 관장's visits (world/coach.js, 2026-12-04): one at a time, in the lobby, the gym or on the street, never in the
  // middle of anything; he walks over from his spot in the gym or in from the side elsewhere. The approach goes with the
  // room (enter() clears approachers), so leaving before he gets there only puts the visit off.
  coachTick(dt) {
    const c = this.c, d = c.d;
    this.coachClock = (this.coachClock || 0) + dt;
    if (this.coachClock > 1) {
      this.coachClock = 0; coachCheck(c);
      // the first time they get tired: where the free sofas are (2026-12-05)
      if (d.fatigue >= SOFA_HINT && !d.flags.sofaTip && ['lobby', 'gym', 'street'].includes(this.loc) && !this.dialog && !this.cine) { d.flags.sofaTip = 1; this.toast('피곤하면 로비나 훈련장의 소파에서 쉬자 — 돈은 들지 않고 시간만 한 칸 든다 (피로 -30)', '#9be3c0'); }
    }
    if (this.coachWait > 0) { this.coachWait -= dt; return false; }
    const C = d.coach;
    if (!C || !C.due.length || !d.flags.metBoss || this.approachers.length || this.synTutorBusy || this.endBusy || this.oceanBusy || this.escaping || !['lobby', 'gym', 'street'].includes(this.loc)) return false;
    const item = C.due[0];
    let a = this.npcs.find(n => n.id === 'trainer');
    if (!a) { const N = NPCS.trainer; a = new Actor(N.look, { x: Math.max(40, this.player.x - 240), face: 1, stance: 'hips', id: 'trainer' }); a.idx = this.npcs.length + 1; a.cine = true; this.npcs.push(a); }
    this.approach(a, () => { this.coachWait = 2.5; const st = coachSteps(this, item); if (st.length) this.say(st); }, { range: 2000, speed: 130, near: 52 });
    return false;
  }
  // the first 시너지 you could use: 백 관장 walks over (or is already there in the gym), explains, and teaches it free
  synTutorCome() {
    const d = this.c.d, k = d.flags.synTutorDue;
    if (!k || d.flags.synTutor || !SYNERGY[k] || this.synTutorBusy || !['lobby', 'gym', 'street'].includes(this.loc)) return false;
    this.synTutorBusy = true;
    let a = this.npcs.find(n => n.id === 'trainer');
    if (!a) { const N = NPCS.trainer; a = new Actor(N.look, { x: Math.max(40, this.player.x - 240), face: 1, stance: 'hips', id: 'trainer' }); a.idx = this.npcs.length + 1; a.cine = true; this.npcs.push(a); }
    this.approach(a, () => { this.synTutorBusy = false; this.say(this.synTutorSteps(k)); }, { range: 2000, speed: 130, near: 52 });
    return true;
  }
  synTutorSteps(k) {
    const c = this.c, d = c.d, S = SYNERGY[k], A = MOVES[S.a], Bm = MOVES[S.b];
    return [
      { who: 'trainer', text: `어이, 거기! 방금 네 기술 목록 봤다. ${A ? A.name : '앞 기술'}에 ${Bm ? Bm.name : '뒤 기술'}까지, 둘 다 몸에 붙었더군.` },
      { who: 'trainer', text: '서로 다른 기술 둘을 끊지 않고 이으면 {y}시너지{/}라고 한다. 따로 쓸 때보다 훨씬 세게 들어가지. 관중도 좋아하고.' },
      { who: 'trainer', text: '기술을 맞히면 화면 아래에 {y}연계 게이지{/}와 키가 뜬다. 게이지가 닳기 전에 그 키를 누르면 다음 기술로 이어진다.' },
      { act: () => coachQuiet(c, 'follow') },
      { who: 'trainer', text: `네 경우엔 이거다. {y}${S.name}{/} — ${S.how}.` },
      { who: 'trainer', text: '두 기술을 다 가졌다고 저절로 이어지진 않아. 몸이 기억해야지. 첫 번째는 공짜로 가르쳐 주마. 다음부터는 수업료를 받는다!' },
      { act: () => { if (!d.synBook) d.synBook = 1; d.synPaid = d.synPaid || {}; d.synPaid[k] = 1; c.save(); this.toast('시너지 사전을 받았다 (Tab → 시너지) · 첫 시너지 수업 무료', '#ffd65a'); } },
      { prompt: '백 관장의 시너지 수업', choice: [
        { label: '지금 배운다 (무료 · 훈련장 연습 링)', act: () => this.startMatch('synLesson', { syn: k, kind: 'synLesson', tutor: 1 }) },
        { label: '나중에', go: [{ who: 'trainer', text: '그래. 훈련장에 오면 말해라. 첫 수업은 언제든 공짜다.' }] },
      ] },
    ];
  }
  academyTalk() {
    const d = this.c.d;
    if (d.day < 3 && d.season === 1) { this.say([{ who: null, name: '파식대 학원', text: '"연계·시너지 전문 — 3일차부터 개강". 창문 너머로 칠판에 기술 이름들이 빼곡하다.' }]); return; }
    const ik = this.game.input.label('aux');
    this.say([{ who: null, name: '파식대 학원', text: `"파도를 식히는 대학원, 파식대". 칠판 가득 기술 이름과 화살표. 연계와 특수 시너지의 서를 팔고, ${ik} 키 보조 기술을 연습 링에서 가르친다.` },
      { choice: [{ label: '연계·특수 시너지의 서', act: () => this.open(new Menus.SynergyMenu(this, 'academy')) }, { label: `보조 기술 강습 (${ik} 키)`, act: () => this.open(new Menus.AuxLessonMenu(this)) }, { label: '그만두기', go: [] }] }]);
  }
  // 파식대 학원's I lesson: paid in the menu; a word from the teacher, then the practice ring
  auxLesson(id) {
    const X = AUX[id], key = this.game.input.label('aux');
    this.say([{ who: null, name: '파식대 강사', text: `${X.name}. ${auxKeys(X.how, a => this.game.input.label(a))}.` }, { who: null, name: '파식대 강사', text: `연습 링에서 그 상황을 먼저 만들어라. 기술 이름이 화면 아래에 뜨면 그때 ${key}다.` }, { act: () => this.startMatch('auxLesson', { aux: id, kind: 'auxLesson' }) }]);
  }
  // ---- 부두 복구와 세계 무대, and the endings ----
  signLines() {
    const c = this.c, d = c.d, R = signReport(d), S = text => ({ who: null, name: '부두 표지판', text });
    if (!R) return [S('"낡은 여객 부두 — 붕괴 위험, 출입 금지." 판자 너머로 무너진 잔교가 바닷물에 잠겨 있다.')];
    if (harborRepaired(d)) return [S(`{y}${R.order}{/}`), S('"국제 부두". 기둥에 새겨진 기부자 명단 맨 위에 내 이름이 있다.'), S(worldReady(d) ? '부두 끝에서 세계로 가는 배가 기다린다.' : `${R.fame}. 세계는 아직 내 이름을 모른다.`)];
    const out = [S(`{y}${R.order}{/}`), S(`${R.fund} · ${R.fame}`)];
    if (!d.harbor.read) { d.harbor.read = 1; out.push(S('작은 글씨: "연맹은 상금의 10%를, 항구 사람들은 매일 아침 명성만큼 보탭니다. 명성 200이 넘으면 스폰서도 나섭니다."')); }
    out.push(S(R.givers));
    const left = harborLeft(d), opts = [];
    for (const g of HARBOR.gifts) if (d.money >= g && left >= g) opts.push({ label: `${fmtMoney(g)} 기부하기`, act: () => this.donateAt(g) });
    if (d.money > 0 && left > 0) opts.push({ label: `가진 돈 전부 기부하기 (${fmtMoney(Math.min(d.money, left))})`, act: () => this.donateAt(Math.min(d.money, left)) });
    opts.push({ label: '그만두기', go: [] });
    out.push({ prompt: '부두 복구 기금', choice: opts });
    return out;
  }
  donateAt(n) {
    const c = this.c, d = c.d, got = donate(c, n);
    if (!got) { this.toast('돈이 모자라다.', '#ff8a8a'); return; }
    this.game.audio.sfx('coin');
    this.toast(`부두 복구 기금에 ${fmtMoney(got)} 기부 — ${Math.floor(harborRatio(d) * 100)}%`, '#49d6ff');
    c.save();
    if (harborFull(d) && !this.endBusy) { this.endBusy = true; this.playCine(newWaveCine(this), { onEnd: () => { this.endBusy = false; } }); }
  }
  pierEnd() {
    const d = this.c.d;
    if (!worldReady(d)) { this.say([{ who: 'me', text: `수평선 너머가 세계 무대다. 명성 ${d.fame} / ${HARBOR.fame}. 아직은 바라만 볼 뿐이다.` }]); return; }
    this.say([{ who: null, name: '세계로 가는 배', text: '갑판에서 구만석 사장이 손을 흔든다. 출항하면 이 커리어는 엔딩을 맞는다.' }, { prompt: '세계 무대', choice: [
      { label: '세계로 떠난다 (엔딩)', act: () => this.confirmEnding('world') },
      ...(stayOk(d) ? [{ label: '이 항구에 남는다 (엔딩)', act: () => this.confirmEnding('stay', { fromShip: 1 }) }] : []),
      { label: '아직은 아니다', go: [{ who: 'me', text: '…조금만 더. 인사할 사람이 남았다.' }] },
    ] }]);
  }
  // 구만석 사장 → 커리어 마무리하기 (npcs.js)
  finishTalk() {
    const d = this.c.d, L = { stay: '챔피언으로 남는다', mentor: '후배를 키운다', retire: '링을 떠난다 (은퇴)', unknown: '링을 떠난다 (은퇴)' };
    this.say([
      { who: 'boss', text: '…그 얘기를 꺼낼 날이 올 줄 알았지. 앉게. 차라도 한 잔… 아, 차도 없군.' },
      { who: 'boss', text: d.flags.champion ? '벨트를 허리에 감은 채로 그런 얼굴이라니. 어떻게 하고 싶은가?' : '어떻게 마무리하고 싶은가? 어떤 선택이든 나는 자네 편일세.' },
      { prompt: '커리어 마무리', choice: [...finishOptions(d).map(id => ({ label: `${L[id]} (엔딩)`, act: () => this.confirmEnding(id, { from: 'office' }) })), { label: '아직은 아닙니다', go: [{ who: 'boss', text: '그래야지! 표 팔 날이 아직 많이 남았어.', expr: 'happy' }] }] },
    ]);
  }
  confirmEnding(id, o = {}) {
    const E = ENDINGS[id];
    this.open(new Menus.Confirm(this, `엔딩 "${E.name}"을(를) 시작할까요? 커리어는 여기서 끝나고 슬롯에 엔딩 기록이 남습니다.`, () => this.startEnding(id, o), { danger: 1 }));
  }
  // the last scene of the ending here in town, then THE FINAL BELL
  startEnding(id, o = {}) {
    const c = this.c, d = c.d;
    d.ending = { id, season: d.season, day: d.day, at: Date.now(), from: o.from || (o.fromShip ? 'ship' : null) };
    d.retired = true; d.contract = null; c.save();
    this.endBusy = true;
    const script = id === 'stay' ? stayCine(this, !!o.fromShip) : ENDING_CINES[id](this);
    this.playCine(script, { onEnd: () => { this.blackout = true; this.game.go(() => new EndingScene(this.game, c, { id })); } });
  }
  restMenu() {
    const c = this.c, d = c.d;
    this.say([{ who: null, name: '소파', text: `지금은 ${SLOT_NAMES[d.slot]}. 피로 ${Math.round(d.fatigue)}. 돈은 들지 않고 시간만 든다. (부상은 쉬어도 낫지 않는다)` }, { choice: [
      { label: '잠깐 쉬기 (시간 1칸, 피로 -30)', act: () => { if (d.slot === 2) { this.sleepNow(); return; } d.fatigue = Math.max(0, d.fatigue - 30); c.spendSlot(1).forEach(m => this.toast(m, '#ffb347')); this.toast('푹 쉬었다. 피로 -30'); c.save(); } },
      { label: '자고 다음 날로 (피로 -70, 저장)', act: () => this.sleepNow() },
      { label: '그만두기', go: [] },
    ] }]);
  }
  sleepNow() {
    const c = this.c, d = c.d;
    if (d.contract && d.contract.day <= d.day) { this.open(new Menus.Confirm(this, `오늘이 ${josa(d.contract.oppName, '과/와')}의 계약 경기 마감일입니다. 자면 기권패가 됩니다. 그래도 잘까요?`, () => this.doSleep(), { danger: 1 })); return; }
    this.doSleep();
  }
  doSleep() { const msgs = this.c.sleep(); this.fadeT = this.fadeDur = .9; this.fadeTo = () => { this.enter(this.loc, this.player.x); msgs.forEach(m => this.toast(m, '#ffb347')); this.toast(`${this.c.d.day}일차 아침. 자동 저장했다.`, '#9be36b'); }; this.game.audio.sfx('heal'); }
  scheduleLines() {
    const c = this.c, d = c.d, out = [];
    out.push({ who: null, name: '경기 일정판', text: `오늘은 시즌 ${d.season}, ${d.day}일차 ${SLOT_NAMES[d.slot]}. 시즌은 ${28}일까지.` });
    if (d.contract) {
      const ct = d.contract, venue = ct.title ? c.titleVenue.name : '경기장 대기실';
      const name = ct.kind === 'event' ? ct.oppName : `${Menus.matchName(ct)} · ${ct.oppName}`;
      out.push(`{y}${name}{/} · ${ct.day}일까지 ${venue}에서 입장`);
    } else {
      const featured = c.featuredMatches();
      for (const o of featured) out.push(`{y}${o.kind === 'event' ? o.oppName : Menus.matchName(o)}{/} · ${o.day}일까지 경기장 대기실에서 접수`);
      if (!featured.length) out.push('경기 제안은 사장실에서 받을 수 있다.');
    }
    if (this.canCashIn) out.push(`{y}가방 캐시인{/} · ${c.mitbDays}일 남음 · 경기장 대기실에서 신청`);
    // the season's calendar (what is still to come, and what is over)
    out.push('시즌 일정: ' + c.eventCalendar().map(e => `${e.over ? '{d}' : ''}${e.name} ${e.from}~${e.to}일${e.over ? ' (끝){/}' : ''}`).join(' · ') + ' · 28일 시즌 결산');
    return out;
  }
  plazaLines() {
    const d = this.c.d;
    if (d.day % 7 === 3 && d.flags.plazaDay !== d.day) { d.flags.plazaDay = d.day; this.c.d.fame += 2; return [{ who: null, name: '광장', text: '광장에서 팬 사인회가 열리고 있다! 사람들이 몰려와 사인을 받아 갔다. (명성 +2)' }]; }
    return [{ who: null, name: '등대 광장', text: '바닷바람이 분다. 멀리 등대 돔의 불빛이 보인다.' }];
  }
  dojoMenu() {
    const c = this.c, d = c.d;
    const list = ['gosu', 'ironma'].filter(id => !d.flags['dojo_' + id]);
    if (!list.length) { this.say([{ who: 'gosu', text: '이미 우리 둘 다 이겼잖아. 도장은 네 거야… 청소는 우리가 할게.' }, { choice: [{ label: '기술 배우기', act: () => this.openLearn('rival') }, { label: '그만두기', go: [] }] }]); return; }
    const id = list[0], ch = CHARACTERS[id];
    this.say([{ who: id, text: `도장 깨기? 좋아. 상대는 ${ch.name}. 이기면 ${fmtMoney(45000)}, 그리고 우리 기술을 가르쳐 주지.` }, { choice: [
      { label: '도전한다', act: () => this.startMatch('dojo', { opp: id, oppName: ch.name, reward: 45000, fame: 8, kind: 'dojo', difficulty: d.season >= 2 ? 'expert' : 'hard', arena: 'gym' }) },
      { label: '기술만 배우기', act: () => this.openLearn('rival') },
      { label: '그만두기', go: [] },
    ] }]);
  }

  // 만선 럼블: you need a throw over the top rope in a grab slot to be let in (the base K or any other slot)
  rumbleGate(kind, offer) {
    const c = this.c, d = c.d, F = d.moves.front || {}, known = d.known.filter(isThrow), id = known[0];
    const open = ['q', 'e', 'r', 'fk'].find(s => slotOpen(d, s) && !F[s]);
    const go = s => { c.equipMove('front', s, id); c.save(); this.toast(`${MOVES[id].name} → ${SLOT_KEY[s]} 칸에 장착`, '#6be38a'); this.startMatch(kind, offer); };
    const L = [{ who: 'staff', text: '로열럼블에서는 로프 가까이에서 바깥쪽을 보고 던져야 상대가 톱로프를 넘어가요.' }, { who: 'staff', text: '들어 던지기를 잡기 칸(K)이나 추가 칸에 넣어야 참가할 수 있어요.' }];
    if (!id) return L.concat([{ who: 'staff', text: '던지는 기술을 아직 모르시네요. 백 관장님께 먼저 배워 오세요.' }]);
    const opts = [];
    if (open) opts.push({ label: `빈 칸(${SLOT_KEY[open]})에 '${MOVES[id].name}' 넣고 참가`, act: () => go(open) });
    opts.push({ label: `${SLOT_KEY.d} 칸(${MOVES[F.d] ? MOVES[F.d].name : '비어 있음'})을 '${MOVES[id].name}'로 바꾸고 참가`, act: () => go('d') });
    opts.push({ label: '직접 장착하기 (Tab → 기술)', act: () => this.openInfo(2) });
    opts.push({ label: '그만두기', go: [] });
    return L.concat([{ prompt: '로열럼블 참가 조건', choice: opts }]);
  }
  // ==================================================================== 선항 레슬링 — THE THREE WAVES
  oceanBeat(due) {
    const done = () => { this.oceanBusy = false; }, play = s => this.playCine(s, { onEnd: done });
    this.oceanBusy = true;
    const S = { warning: warningCine, departure1: departureCine, proposal: proposalCine, second: secondWaveCine, retreat2: retreatTwoCine, welcome: welcomeCine, cabin: cabinCine, past: pastCine, final: finalWaveCine, sinking: sinkingCine, fates: fatesCine }[due];
    if (S) play(S(this)); else done();
  }
  // walking onto a floor: the first boarding of each wave, the 6th floor's quarrel, the 10th's corridor, a sailor
  onBoard(id) {
    const c = this.c, d = c.d, o = oceanOf(d), w = waveOf(d), n = floorOfLoc(id), done = () => { this.oceanBusy = false; };
    o.boarded = o.boarded || {};
    if (n === 1 && w && !o.boarded[w]) { o.boarded[w] = d.day; c.save(); this.oceanBusy = true; this.playCine(w === 2 ? cageCine(this) : w === 1 ? boardCine(this) : [{ bars: 1 }, { music: 'ship' }, { sfx: 'warn' }, { caption: '철갑을 두른 배. 그런데 복도 어딘가에서 짧은 경보음이 울린다.', dur: 3.2 }, { caption: '8층부터 10층까지 — 선장의 왕좌로.', dur: 2.8 }, { bars: 0 }], { onEnd: done }); return true; }
    if (n === 6 && w === 2 && !o.vipTalk && !cleared(d, 'whiteivory')) { this.playCine(vipTalkCine(this)); return true; }
    if (n === 10 && oceanState(d) === 'FLOOR_9_CLEARED') { oceanStep(d, 'gate'); c.save(); this.playCine([{ bars: 1 }, { cam: 60, dur: .01 }, { caption: '10층으로 이어지는 복도. 선항 레슬링의 역사가 벽을 따라 걸려 있었다.', dur: 3.4 }, { cam: 640, dur: 4.2, with: 1 }, { caption: '그리고 그 끝에, 이 배에서 가장 거대한 문.', dur: 3 }, { cam: 920, dur: 2 }, { cam: null }, { bars: 0 }]); return true; }
    const T = tauntDue(c, id, new RNG(d.day * 53 + n * 7 + (o.tauntSeed = (o.tauntSeed || 0) + 1)).next());
    if (T) {
      let a = this.npcs.find(p => p.id === T.who && !p.scripted);
      if (!a) { const N = NPCS[T.who]; a = new Actor(N.look, { x: Math.max(40, this.player.x - 260), face: 1, stance: 'street', id: T.who }); a.idx = this.npcs.length + 1; this.npcs.push(a); }
      tauntMark(d, T.key); c.save();
      this.approach(a, () => this.say(this.tauntLines(T)), { range: 460, speed: 120 });
      return true;
    }
    return false;
  }
  tauntLines(T) {
    const c = this.c, d = c.d, w = waveOf(d), price = Math.min(d.money, 6000 + w * 2000), name = CHARACTERS[T.who].name;
    const offer = { opp: T.who, oppName: name, reward: T.friendly ? 12000 : 18000 + w * 6000, fame: T.friendly ? 2 : 1, kind: 'shipBrawl', difficulty: w >= 2 ? 'hard' : 'normal', friendly: T.friendly };
    const fight = () => this.startMatch('shipBrawl', offer);
    if (T.friendly) return [{ who: T.who, text: w === 3 ? '…저기, 챔피언. 선장님과 붙기 전에 네 경기를 직접 느껴 보고 싶다. 친선으로 한 판 어때?' : '이봐. 네 경기 봤다. 돈 같은 건 됐고, 친선 경기 한 판 어때?' }, { choice: [{ label: '좋다, 여기서 한 판', act: fight }, { label: '다음에', go: [{ who: T.who, text: '그래. 위층에서 지지 마라.' }] }] }];
    const open = w === 1 ? [{ who: T.who, text: '처음 보는 얼굴인데?' }, { who: T.who, text: '돈 내놔. 아니면 한판 붙든지.', expr: 'smug' }, { who: T.who, text: '여긴 우리 배라고.' }] : [{ who: T.who, text: '또 왔군. 해무 갑판장님을 이긴 녀석이지?' }, { who: T.who, text: '여기서 내가 널 잡으면 갑판장 자리도 꿈이 아니지. 한판 붙자.', expr: 'fierce' }];
    return [...open, { prompt: '선원이 앞을 막아섰다', choice: [
      { label: '"한판 붙지." (이 자리에서 돌발 경기)', act: fight },
      ...(price > 0 ? [{ label: `돈을 준다 (${fmtMoney(price)})`, go: [{ act: () => { c.pay(price); c.save(); this.toast(`선원에게 ${fmtMoney(price)}을 뜯겼다`, '#ff8a8a'); } }, { who: T.who, text: '흥, 말이 통하는군.' }] }] : []),
      { label: '무시하고 지나간다', go: [{ who: T.who, text: '…겁쟁이 챔피언이군. 위층에서도 그렇게 도망쳐 봐라.' }, { act: () => { d.fame = Math.max(0, d.fame - 1); } }] },
    ] }];
  }
  shipLockText(k) {
    const d = this.c.d;
    if (k === 'board') return '승선구는 경호원이 지키고 있다. 먼저 입장료를 내자 (경호원에게 말 걸기).';
    if ((k === 'shipOff' || k === 'shipDown' || /^ship\d+$/.test(k)) && oceanState(d) === 'ESCAPE_SEQUENCE') return '통로가 무너져 내렸다! 10층 끝 큰 창문 쪽으로!';
    if (/^ship\d+$/.test(k)) { const n = +k.slice(4); return n > maxFloor(d) ? `${n}층은 이번 원정에서 열리지 않았다.` : `${n}층 계단은 아직 막혀 있다 — ${n - 1}층의 필수 경기를 이기자.`; }
    return null;
  }
  shipDone(n) { return floorDone(this.c.d, n); }
  shipFloorName(n) { return shipFloorName(n); }
  // the goal line while the ship is in: the ticket, the gangway, the next floor's gate, the way out
  oceanObjective() {
    const d = this.c.d, s = oceanState(d), w = waveOf(d), here = floorOfLoc(this.loc);
    if (s === 'ESCAPE_SEQUENCE') return { text: '빨리 탈출하자! — 10층 끝 큰 창문', loc: 'ship10', x: ESCAPE_X, col: '#ff8a8a' };
    if (s === 'SECOND_INVASION') return { text: 'SAVE THE MANAGER — 사장실을 확인하자', loc: 'office', x: 400, col: '#ff8a8a' };
    if (s === 'FIRST_FLOORS_CLEARED') return here ? { text: '배에서 내리기 — 1층 승선구', loc: 'ship1', x: 56, col: '#9fd6ff' } : null;
    if (!w || stateAtLeast(d, 'GODONG_DEFEATED') || s === 'MANAGER_RESCUED') return null;
    const goal = w === 1 ? '바다에서 온 도전자들' : w === 2 ? 'SAVE THE MANAGER' : '최후의 매치';
    if (!here) return hasTicket(d) ? { text: `${goal} — 리바이어던 승선구`, loc: 'street', x: SHIP_GANGWAY, col: '#9fd6ff' } : { text: `${goal} — 부두 끝 경호원에게 승선권`, loc: 'street', x: 2262, col: '#9fd6ff' };
    const nx = nextNeed(d);
    if (!nx) return null;
    return { text: `${goal} — ${nx.floor}층 경기장: ${CHARACTERS[SHIP_MATCH[nx.key].opp].name}`, loc: shipLoc(nx.floor), x: FLOORS[nx.floor].gate, col: '#9fd6ff' };
  }
  // the ring gate of a floor: the next required match (the officer's own words first), or the free matches
  shipGate(n, who) {
    const c = this.c, d = c.d, o = oceanOf(d);
    if (oceanState(d) === 'ESCAPE_SEQUENCE') { this.toast('경기장은 비었다. 지금은 탈출이 먼저다!', '#ff8a8a'); return; }
    if (o.chain && o.chain.day !== d.day) chainReset(d);
    const keys = FLOOR_PLAN[n].need.filter(k => !cleared(d, k)), key = who && keys.includes(who) ? who : keys[0];
    if (!key) {
      const F = SHIP_FREE[n];
      if (F && waveOf(d)) this.say([{ who: null, name: FLOORS[n].name, text: '필수 경기는 끝났다. 링에서는 선원들이 돈을 걸고 기다린다.' }, { choice: F.map(f => ({ label: `자유 경기${f.label ? ' · ' + f.label : ''}: ${CHARACTERS[f.opp].name} (${fmtMoney(f.reward)})`, act: () => this.startMatch('shipFree', Object.assign({ kind: 'shipFree', floor: n, oppName: CHARACTERS[f.opp].name, difficulty: f.lv }, f)) })).concat([{ label: '그만둔다', go: [] }]) }]);
      else this.say([{ who: null, name: FLOORS[n].name, text: '이 층의 경기장은 조용하다. 필수 경기는 모두 끝냈다.' }]);
      return;
    }
    const step = chainOf(d, key), M = matchStep(key, step);
    const lines = step ? BAEGAN_BREAK_OR(key) : this.gateLines(key);
    this.say([...lines, { who: null, name: M.title, text: `규칙: ${M.rule}` }, { prompt: M.title, choice: [{ label: step ? `${step + 1}경기 시작` : '링에 오른다', act: () => this.shipStart(key, step) }, { label: '아직이다', go: step ? [{ who: null, name: '', text: '숨을 고르자. 오늘 안에 돌아오면 연속 도전이 이어진다. (다른 경기를 하거나 날이 바뀌면 처음부터)' }] : [] }] }]);
  }
  gateLines(key) {
    if (key === 'f1') return [{ who: null, name: '1층 경기장', text: '"오늘의 첫 손님! 항구에서 왔다는 챔피언! 우리 선원 하나가 상대해 드린다!"' }];
    if (key === 'f2') return [{ who: 'owmate', text: '정식 선원이다. 갑판원이랑은 다르지. 핀폴로만 끝나는 경기, 버틸 수 있겠어?', expr: 'smug' }];
    if (key === 'haemu') return haemuGate();
    if (key === 'mukhae') return MUKHAE_GATE();
    if (key === 'simyeon') return SIMYEON_GATE();
    if (key === 'godong') return [{ who: null, name: '왕좌의 문', text: '선항 레슬링에서 가장 거대한 문. 문 너머에서 낮은 고동 소리가 울린다. 쿵. 쿵. 쿵.' }];
    return GATE_LINES[key] ? GATE_LINES[key]() : [];
  }
  shipStart(key, step = 0) {
    const d = this.c.d, M = SHIP_MATCH[key], last = !M.steps || step >= M.steps.length - 1;
    this.startMatch('ship', { kind: 'ship', key, step, opp: M.opp, oppName: CHARACTERS[M.opp].name, reward: last ? M.reward : 30000, fame: last ? M.fame : 2, difficulty: (M.lv || [])[d.season >= 2 ? 1 : 0] || 'hard', arena: 'ship' + M.floor, mode: M.mode || 'single' });
  }
  // the ship's match configs (null: not one of them)
  shipConfig(kind, o, me, foe, lv) {
    const c = this.c, d = c.d;
    if (kind === 'oceanSpecial') {
      const crew = ['owchief', 'owsailor', 'owsailor'].map((id, i) => Object.assign(foe(id), { team: 1, waitTurn: 4.2, armed: i < 2 ? 1 : 0, difficulty: lv }, i ? { stats: scaled(id, .82) } : {}));
      const was = o.was ? [{ char: o.was, ctrl: 'dummy', difficulty: 'normal', team: 1, downed: 1 }] : [];
      return { mode: 'street', arena: 'hall', entrants: [Object.assign({}, me, { team: 0 }), ...crew, ...was], career: 1, boss: true, title: 'SPECIAL MATCH — CHAMPION VS OCEAN WRESTLING · 1 VS 3', ruleText: '셋을 모두 쓰러뜨리면 승리 · 링 밖 카운트 없음 · 의자 허용', blackIn: 1.8, introTime: 3.8, music: 'boss', preTalk: specialTalk(), events: [{ kind: 'chairs', xs: [300, 600] }] };
    }
    if (kind === 'ship' || kind === 'shipEx') {
      const M = kind === 'shipEx' ? matchStep('simyeonEx', 0) : matchStep(o.key, o.step || 0), n = M.floor, key = kind === 'shipEx' ? 'simyeonEx' : o.key;
      const F = Object.assign(foe(M.opp), { boss: true, difficulty: (M.lv || [])[d.season >= 2 ? 1 : 0] || lv, aiBoost: M.aiBoost || 0 });
      if (M.foeStats) F.stats = Object.assign({}, F.stats || {}, ...Object.entries(M.foeStats).map(([k, v]) => ({ [k]: F.stats && F.stats[k] ? F.stats[k] * v / CHARACTERS[M.opp].stats[k] : v })));   // this match's boss, toned (the band's raise kept in proportion)
      // 2026-12-06: the phases on the body, not in words. 고동 stays masked until his falls break it (2: cracked, 3: its lower
      // half gone, the navy cloak and coat flung off over the white captain's coat, his name; 4: his own face); 심연 walks out
      // under a heavy cloak and throws it off when pushed (was: 고동 unmasked right after the entrance, '2페이즈' captions)
      if (M.opp === 'godong') Object.assign(F, { look: LOOKS.godongMask, name: '가면을 쓴 사내', stages: { 2: { look: LOOKS.godongCrack, crack: 1, burn: 1 }, 3: { look: LOOKS.godongHalf, name: CHARACTERS.godong.name, shards: 1, burn: 2, throw: [{ col: '#0c1426', col2: '#1a2c52', w: 34, h: 46 }, { col: '#121c34', col2: '#c9a22e', w: 26, h: 34 }], line: '바다가 깨어난다.' }, 4: { look: LOOKS.godongBlaze, shards: 1, reveal: 1, burn: 3, line: '이것이 바다의 왕이다.' } } });   // burn: fire on the fists (1), the arms (2), the shoulders and the back (3)
      if (M.opp === 'simyeon') Object.assign(F, { look: LOOKS.simyeonCloak, stages: { 2: { look: LOOKS.simyeon, throw: [{ col: '#14171f', col2: '#2c313c', w: 32, h: 44 }], line: '깊은 곳으로 데려가 주지.' } } });
      if (key === 'simyeon') F.aiBoost = (o.step || 0) === 1 ? .25 : .15;   // 2026-12-06: was 0 in the cage, .2 on the deck (묵해 below him had .1)
      if (key === 'godong') F.aiBoost = .1;
      // the crew that runs in (해무's two sailors): after crew.at s (crew.gap apart), the first one also once the boss is under
      // crew.hp of his health (the second keeps to the clock), at crew.k of their strength, taking crew.wait s turns (2026-12-05: 72 s, .55, .6, 3.6 made 3F the hardest floor of wave 1)
      const C = Object.assign({ at: 72, gap: 5, hp: .55, k: .6, wait: 3.6 }, M.crew || {});
      const late = (M.late || []).map((id, i) => Object.assign(foe(id), { team: 1, late: C.at + i * C.gap, lateHp: i ? 0 : C.hp, waitTurn: C.wait, difficulty: 'normal', stats: scaled(id, C.k) }));
      const cfg = { mode: M.mode || 'single', special: M.special || null, barbed: M.barbed || 0, falls: M.falls || 0, iron: M.iron || 0, rules: Object.assign({}, M.rules || {}, M.downs ? { downs: M.downs } : {}), arena: M.arena || 'ship' + n, entrants: [me, F, ...late], career: 1, boss: true, title: M.title, ruleText: M.rule, music: 'boss', introTime: 4.2, prize: M.prize || null,
        arenaOver: { watcher: M.watcher && !stateAtLeast(d, 'FLOOR_9_CLEARED') ? M.watcher : null, bossCage: n === 7 && bossMissing(d) ? 1 : 0 }, entrances: c.entranceOpt(kind, o, this.game.settings), talk: (SHIP_TALK[key] || (() => null))(), preTalk: (SHIP_PRE[key] || (() => null))(d, o.step || 0), events: [] };
      if (M.bossDownWins) cfg.bossDownWins = 1;
      if (key === 'haemu') cfg.events.push({ kind: 'coachChair', when: 'foeLosing', below: .45, coachName: '선항 선원' });
      // 묵해's theatre: the lights go out first at blackout.first s, then every blackout.every s (2026-12-05: was 34 s and 82 s only,
      // and most of his matches end near 70 s)
      if (M.blackout) { const BO = Object.assign({ first: 34, every: 48 }, typeof M.blackout === 'object' ? M.blackout : {}); for (let t = BO.first; t < 600; t += BO.every) cfg.events.push({ kind: 'lightsOut', at: t }); }
      if (M.exhibition) Object.assign(cfg, { exhibition: Object.assign({ foe: M.opp }, M.exhibition), entrances: { short: 0, only: [M.opp] }, blackIn: 2.2 });
      if (M.opp === 'godong') cfg.bossPhases = { by: ['fall'], max: 4, names: ['', '노도', '해일', '대양'] };
      if (key === 'simyeon') cfg.bossPhases = { by: ['hp'], max: 2, names: ['', '심해의 압력'] };   // 2026-12-06: the cage too (the cloak comes off)
      if (M.special === 'cage' && n === 9) cfg.cageDrop = 1;
      return cfg;
    }
    if (kind === 'shipBrawl' || kind === 'shipTicket') {
      const L = this.L, sx = clamp(Math.round(this.player.x - 450), 0, Math.max(0, L.w - 900));
      return { mode: 'street', arena: 'deck', arenaOver: { backdrop: { img: L.bg, sx }, name: L.name }, entrants: [Object.assign({}, me, { team: 0 }), Object.assign(foe(o.opp), { team: 1, difficulty: o.difficulty || lv })], career: 1, title: kind === 'shipTicket' ? '부두 위의 한 판 — 승선권을 걸고' : o.friendly ? `친선 경기 — ${L.name}` : `돌발 경기 — ${L.name}`, ruleText: 'KO 승리 · 서 있던 그 자리가 경기장이다', introTime: 2.6, music: 'rumble' };
    }
    if (kind === 'shipFree' && o.special === 'weapons') return { mode: 'pin', special: 'weapons', arena: 'ship' + (o.floor || 1), entrants: [me, foe(o.opp)], career: 1, title: `선항 자유 경기 — 무기 소모전 · ${o.oppName}`, ruleText: '링 아래 무기를 둘이 함께 쓴다 · 테이블 위로 메치면 피해 3배 · 링 안 3카운트 핀폴만 승리', skipIntro: false, introTime: 2.6, music: 'boss' };
    if (kind === 'shipFree' || kind === 'shipJob') return { mode: o.mode || 'single', rules: { ringOut: 'none' }, arena: 'ship' + (o.floor || 1), entrants: [me, foe(o.opp)], career: 1, title: kind === 'shipJob' ? `선원장의 계약 — ${o.label || ''}` : `선항 자유 경기 — ${o.oppName}`, ruleText: o.mode === 'pin' ? '3카운트 핀폴로만 승리 · 링 밖 카운트 없음' : 'KO 승리 · 링 밖 카운트 없음', introTime: 3, music: 'ship' };
    return null;
  }
  // props wait in your corner in the matches that allow them (one a match, the oldest first)
  propsFor(kind, o) {
    const d = this.c.d, P = d.props || [];
    if (!P.length) return [];
    const ok = ['shipBrawl', 'shipTicket', 'oceanSpecial', 'brawl', 'revenge', 'brRaid'].includes(kind) || (kind === 'ship' && o && SHIP_MATCH[o.key] && SHIP_MATCH[o.key].props);
    return ok ? [Object.assign({ idx: 0 }, P[0])] : [];
  }
  // 묵해 just went down: straight into 심연's exhibition (once)
  exhibitionFor(kind, offer, res) {
    const d = this.c.d;
    if (kind !== 'ship' || !offer || offer.key !== 'mukhae' || !res.won || res.quit) return null;
    if (d.ow && d.ow.exhibition) return null;
    return { kind: 'shipEx', key: 'simyeonEx', opp: 'simyeon', oppName: '심연', reward: 0, fame: 0, difficulty: d.season >= 2 ? 'expert' : 'expert' };
  }
  shipAfter(kind, offer, res) {
    const c = this.c, d = c.d, won = !!res.won, o = oceanOf(d);
    if (kind === 'oceanSpecial') { oceanSpecial(d, won); c.save(); this.playCine(afterSpecialCine(this, won)); return; }
    if (kind === 'shipEx') { o.exhibition = res.result && res.result.exhibition ? 'done' : won ? 'win' : 'done'; c.save(); this.playCine(simyeonLeaves(this)); return; }
    if (kind === 'shipTicket') { if (won) { giveTicket(d); c.save(); this.toast('승선권을 얻었다! 경호원이 길을 비켰다', '#9fd6ff'); } else this.toast('경호원: "돈을 모아 오든가, 다시 덤비든가."', '#ff8a8a'); return; }
    if (kind === 'shipBrawl') { if (!won && !offer.friendly && !res.quit) { const st = Math.min(10000, d.money); if (st > 0) { c.pay(st); this.toast(`선원이 지갑을 털어 갔다… -${fmtMoney(st)}`, '#ff8a8a'); } } return; }
    if (kind === 'shipJob') { o.jobs = o.jobs || {}; o.jobs[offer.id] = d.day; c.save(); return; }
    if (kind !== 'ship' || !offer) return;
    const key = offer.key, M = SHIP_MATCH[key];
    if (!won) {
      if (M.steps && chainOf(d, key)) { chainReset(d); this.toast('연속 도전 실패 — 처음부터 다시 도전할 수 있다', '#ff8a8a'); }
      if (key === 'godong') { o.iron = o.iron || {}; o.iron.tries = (o.iron.tries || 0) + 1; this.lesson = [{ who: 'godong', text: '다시 오너라. 왕좌는 도망가지 않는다.' }]; }
      c.save(); return;
    }
    if (M.steps && (offer.step || 0) < M.steps.length - 1) {
      chainWin(d, key); c.save();
      this.lesson = [...BAEGAN_BREAK_OR(key), { choice: [{ label: '2경기 시작', act: () => this.shipStart(key, 1) }, { label: '잠시 숨을 고른다 (오늘 안에 경기장 문으로)', go: [{ who: null, name: '', text: '붕대와 음료는 Tab → 소지품에서. 다른 경기를 하거나 날이 바뀌면 처음부터 다시다.' }] }] }];
      return;
    }
    chainReset(d);
    oceanWin(d, key); c.save();
    if (key === 'haemu') this.playCine(haemuDownCine(this));
    else if (key === 'baegan') this.playCine(rescueCine(this));
    else if (key === 'simyeon') this.playCine(simyeonDownCine(this));
    else if (key === 'godong') this.playCine(godongDownCine(this));
    else if (key === 'heugik') this.lesson = heugikStory(this);
    else if (AFTER_LINES[key]) this.lesson = AFTER_LINES[key];
    if (floorDone(d, M.floor) && M.floor < 10 && !['haemu', 'baegan', 'simyeon', 'godong'].includes(key)) this.toast(`${M.floor + 1}층 계단이 열렸다!`, '#ffd65a');
  }
  buyTicket() { const c = this.c, d = c.d, p = ticketPrice(d); if (!c.pay(p)) { this.game.audio.sfx('deny'); this.toast('돈이 모자란다 — "돈 대신 실력을 보여 준다"로 대신할 수도 있다', '#ff8a8a'); return; } giveTicket(d); c.save(); this.game.audio.sfx('coin'); this.toast(`승선권 ${fmtMoney(p)} — 이번 원정 동안 계속 드나들 수 있다. 승선구로!`, '#9fd6ff'); }
  ticketFight() { this.startMatch('shipTicket', { opp: 'owsailor', oppName: '선항 선원', reward: 0, fame: 1, kind: 'shipTicket', difficulty: 'normal' }); }
  shipFriendly(opp, title) { this.startMatch('shipBrawl', { opp, oppName: title || CHARACTERS[opp].name, reward: 10000, fame: 2, kind: 'shipBrawl', friendly: 1, difficulty: 'normal' }); }
  startShipJob(j) { this.startMatch('shipJob', Object.assign({ kind: 'shipJob', oppName: CHARACTERS[j.opp].name, difficulty: j.lv }, j)); }
  openShipShop(kind) {
    const c = this.c, d = c.d;
    if (kind === 'diner') this.open(new Menus.StockMenu(this, { title: '만선관 — 갑판 식당', sub: '바다 위의 밥. 비싸지만 든든하다.', col: '#ffcf8a', items: SHIP_DINER }));
    else if (kind === 'vip') this.open(new Menus.StockMenu(this, { title: 'VIP 라운지', sub: '6층 VIP 갑판의 만찬. 비싼 만큼 몸이 가벼워진다.', col: '#e0b84a', items: SHIP_VIP }));
    else this.open(new Menus.StockMenu(this, { title: '닻과 의자 — 경기용 소품 상점', sub: '소품 허용 경기에서만 쓴다. 다음 그런 경기 때 내 코너에 놓인다.', col: '#ffb347', items: SHIP_PROPS, can: () => (d.props || []).length < 3, why: () => '소품은 세 개까지만 맡겨 둘 수 있다', onBuy: it => { (d.props || (d.props = [])).push({ id: it.id, kind: it.id, uses: null }); }, note: it => `보관 ${(d.props || []).filter(p => p.kind === it.id).length}개`, foot: `보관 ${(d.props || []).length}/3` }));
  }
  // 5th floor: the premium rig: one session at one and a half times the effect
  shipTraining() {
    const c = this.c, d = c.d, cost = 30000, games = [['bench', '벤치프레스'], ['rope', '줄넘기'], ['mitt', '미트 치기'], ['bridge', '목 브릿지'], ['breath', '호흡 훈련']];
    this.say([{ who: null, name: '고급 훈련장', text: `선항 선수들이 쓰는 훈련 장비. ${fmtMoney(cost)}에 한 번, 효과 1.5배.` }, { choice: games.map(([id, nm]) => ({ label: `${nm} (${fmtMoney(cost)})`, act: () => { if (!c.pay(cost)) { this.toast('돈이 모자란다', '#ff8a8a'); return; } d.buffs.train = 1.5; const t = new Training(this, id, 0); t.restoreX = 1; this.open(t); } })).concat([{ label: '그만둔다', go: [] }]) }]);
  }
  // the things to look at on board
  shipObject(o) {
    const c = this.c, d = c.d, w = waveOf(d), N = (name, text) => ({ who: null, name, text });
    switch (o.act) {
      case 'shipRing': this.shipGate(this.L.ship); return true;
      case 'shipDesk': this.say(talk('shipPurser', c, this)); return true;
      case 'shipCrest': this.say([N('선항 레슬링 문장', '파도 위로 솟은 고래 꼬리. "OCEAN WRESTLING — 세계의 바다가 우리의 링이다."')]); return true;
      case 'shipRules': this.say([N('선항 경기 규칙판', '1. 링 밖 10카운트는 없다. 2. 소품 허용 경기에서는 경기용 소품을 쓸 수 있다. 3. 철창·래더·다인전·아이언맨, 층마다 승리 조건이 다르다. 4. 경기 중 난입이 있을 수 있다.'), N('선항 경기 규칙판', '"규칙은 경기 전에 반드시 확인할 것. 모르고 졌다는 변명은 받지 않는다." — 선원장')]); return true;
      case 'shipNotice': this.say([N('정비 안내문', w === 1 ? '"하층 배관 정비 중. 일부 통로 출입 제한." 누군가 아래에 작게 적어 놓았다. "또?"' : w === 2 ? '"정비 기간 연장." 종이가 세 장째 겹쳐 붙어 있다. 바닥이 가끔 끼익 소리를 낸다.' : '"철갑 개조 완료 — 단, 하층 격벽 점검 중." 글씨가 급하게 휘갈겨져 있다.')]); return true;
      case 'shipDiner': this.openShipShop('diner'); return true;
      case 'vipBar': this.openShipShop('vip'); return true;
      case 'propShop': this.openShipShop('props'); return true;
      case 'arcade': this.open(new Training(this, o.game, 2000)); return true;
      case 'casino': this.open(new Casino(this, o.game)); return true;
      case 'shipClinic': this.game.audio.sfx('ui'); this.open(new Menus.ClinicMenu(this, { ship: 1 })); return true;   // 3, 6, 9F: paid treatment
      case 'shipTrain': this.shipTraining(); return true;
      case 'crewPhoto': this.say([N('오래된 단체 사진', '"육대 갑판장". 선항 레슬링의 여섯 갑판장이 갑판 위에서 팔짱을 끼고 있다.'), N('오래된 단체 사진', '맨 끝 한 사람은 그늘에 가려 얼굴이 잘 보이지 않는다. 셔츠에 혹등고래 무늬… 어디선가 본 듯한 어깨다.')]); return true;
      case 'jellyTank': this.say([N('해파리 수조', '푸르게 빛나는 해파리들이 천천히 떠다닌다. 안개 기계가 바닥을 따라 연기를 뿜는다. 해무의 무대 장치다.')]); return true;
      case 'cageRack': this.say([N('철창 시설', '"규칙은 많을수록 재밌다." 쇠사슬과 철창 벽이 층 한쪽을 다 차지했다. 흑린이 좋아하는 놀이터다.')]); return true;
      case 'officerPhotos': this.say([N('역대 선항 간부 사진', '역대 간부들의 초상. 해무, 흑린, 적갑, 청창, 쇄파, 흑익… 그리고 비어 있는 액자 하나.'), N('역대 선항 간부 사진', '빈 액자 아래 이름표만 남아 있다. "제6갑판장 — 역조". 누군가 일부러 사진을 떼어 낸 자국이다.')]); return true;
      case 'cageView': this.say([N('경기장 쪽 창', bossMissing(d) ? '창 너머 7층 경기장 위에 거대한 케이지가 매달려 있다. 안에서 누군가 손을 흔든다… 사장님이다!' : '텅 빈 경기장. 천장에 끊어진 쇠사슬만 흔들린다.')]); return true;
      case 'alarmPanel': this.say([N('경보 패널', w === 3 ? '하층 격벽 경고등이 깜빡인다. 누군가 테이프로 경보 스위치를 막아 놓았다. "선장님 경기가 끝날 때까지 울리지 말 것."' : '빨간 불과 노란 불. 정비 중이라는 쪽지가 붙어 있다.')]); return true;
      case 'captainBox': this.say([N('선장 관람석', stateAtLeast(d, 'FLOOR_9_CLEARED') ? '비어 있는 선장석. 등받이에 흰긴수염고래가 새겨져 있다.' : '가장 높은 곳의 관람석. 가면을 쓴 사내가 늘 거기서 경기를 내려다본다고 한다. 들어갈 수 없다.')]); return true;
      case 'exBelts': this.say([N('역대 벨트', '세계 곳곳의 항구에서 가져온 챔피언 벨트들. 선항 레슬링이 이긴 단체들의 이름이 새겨져 있다.')]); return true;
      case 'exTrophies': this.say([N('세계 각지의 트로피', '얼음 항구, 사막 항구, 안개 항구… 트로피마다 날짜와 항구 이름. 수십 년 치 항해의 기록이다.')]); return true;
      case 'exShips': this.say([N('선항의 옛 배 사진', '작은 어선 위의 링, 화물선 위의 링, 그리고 이 리바이어던. 처음엔 이렇게 작은 배였던 모양이다.')]); return true;
      case 'exPosters': this.say([N('옛 경기 포스터', '"세계 순회 개막전 — 바다 위의 링". 빛바랜 포스터 속 관중들이 웃고 있다. 선항도 한때는 이런 단체였다.')]); return true;
      case 'exCrewPhoto': this.say([N('육대 갑판장 — 마지막 단체 사진', '여섯 갑판장이 나란히 웃고 있다. 이번에는 아무도 그늘에 가려 있지 않다.'), N('육대 갑판장 — 마지막 단체 사진', '맨 끝, 혹등고래 셔츠의 젊은 사내. 골목 끝 도장의 영감… 역조다.')]); return true;
      case 'officeLetter': this.say(letterSteps(this)); return true;
    }
    return false;
  }
  // ---- draw ----
  draw(w, u) {
    const L = this.L, cam = Math.round(this.camX), d = this.c.d, sl = this.skyOver != null ? this.skyOver : d.slot;   // a cutscene may borrow another sky
    if (L.street) {
      const key = 'far' + sl;
      if (!this.farCache[key]) this.farCache[key] = streetFar(L, sl);
      w.drawImage(this.farCache[key], Math.round(-cam * .4), 0);
    } else rect(w, '#05060f', 0, 0, VIEW_W, VIEW_H);
    drawWindows(w, L, cam, sl);
    if (L.back) L.back(w, this.c, cam, this);   // behind the place's own picture (the LEVIATHAN behind the street)
    w.drawImage(L.bg, -cam, 0);
    if (L.live) L.live(w, this.c, cam, this);   // what changes with the career (posters, trophies, banners)
    drawWindows.after && drawWindows.after(w);
    // people
    const all = [...this.npcs, this.player].sort((a, b) => a.y - b.y);
    for (const a of all) if (!a.hidden) this.drawActor(w, a, cam);
    if (L.liveTop) L.liveTop(w, this.c, cam, this);
    if (d.fatigue >= SOFA_HINT && !this.cine) for (const o of L.objects) if (o.act === 'rest') {   // tired: a Zz floats over the free sofas
      const ph = (this.t * .7) % 1, x = Math.round(o.x - cam) - 40 + Math.round(Math.sin(this.t * 2) * 2), y = 262 - Math.round(ph * 12);
      w.globalAlpha = ph < .8 ? 1 : (1 - ph) * 5;
      drawText(w, 'z', x, y, { size: 11, color: '#d6f5e2', outline: '#120c1e' }); drawText(w, 'z', x + 7, y - 8, { size: 11, color: '#d6f5e2', outline: '#120c1e' }); drawText(w, 'Z', x + 14, y - 17, { size: 11, bold: true, color: '#d6f5e2', outline: '#120c1e' });
      w.globalAlpha = 1;
    }
    if (d.gear && d.gear.eyes === 'affGlasses') for (const a of this.npcs) if (!a.hidden && NPCS[a.id] && (NPCS[a.id].wrestler || (d.aff && d.aff[a.id]))) { const v = affOf(d, a.id), x = Math.round(a.x - cam), y = Math.round(a.y - (a.dims ? a.dims.height : 90) - 26); rect(w, '#05060f', x - 15, y - 1, 30, 11); rect(w, '#3a1a2a', x - 14, y, 28, 9); rect(w, '#ff5fa2', x - 13, y + 1, Math.round(26 * v / 100), 7); drawText(w, '♥' + v, x, y - 1, { size: 11, align: 'c', color: '#ffffff', outline: '#05060f' }); }   // 호감도 안경
    // lights
    this.lights(w, cam);
    if (sl === 2 && L.street) { w.globalAlpha = .18; rect(w, '#0a0830', 0, 0, VIEW_W, VIEW_H); w.globalAlpha = 1; }
    u.clearRect(0, 0, VIEW_W, VIEW_H);
    if (!this.cine) this.hud(u);
    if (!this.dialog && !this.overlays.length && !(this.fadeT > 0) && !this.cine) this.drawGuide(u, cam);
    if (this.cine) this.cine.draw(u);
    if (this.prompt && !this.dialog && !this.overlays.length) this.drawPrompt(u, cam);
    if (this.dialog) this.dialog.draw(u);
    for (const o of this.overlays) o.draw(u, w);
    this.drawToasts(u);
    if (this.blackout) { rect(u, '#000000', 0, 0, VIEW_W, VIEW_H); return; }   // an ending hands over to THE FINAL BELL
    if (this.fadeT > 0) { const D = this.fadeDur || .45; fade(u, clamp(this.fadeT > .22 ? (D - this.fadeT) / Math.max(.05, D - .22) : this.fadeT / .22, 0, 1)); }
  }
  drawActor(g, a, cam) {
    const bc = this.bc, j = a.joints;
    const tmp = this.tmp || (this.tmp = new Joints());
    tmp.copy(j); for (let i = 0; i < JN; i++) tmp.p[i * 2] -= cam;
    g.globalAlpha = .35; rect(g, '#04030a', Math.round(tmp.x(0) - 12), Math.round(a.y0) - 1, 24, 3); g.globalAlpha = 1;
    bc.begin(tmp.x(0), tmp.y(0) - 4);
    const tails = a.tails ? a.tails.map(T => ({ pts: Array.from(T.pts, (v, i) => (i % 2 ? v : v - cam)), w: T.w, c: T.c, front: T.front })) : null;
    const d = this.c.d, wear = a === this.player && (d.flags.champion || (this.cineFx && this.cineFx.belt && (d.titles || []).length));   // the champion wears the belt in town
    drawBody(bc, tmp, a.dims, wear ? beltLook(a.look) : a.look, { expr: a.faceExpr, hand: 'fist', tails, cape: !!a.look.capeAlways });
    bc.finish();
    bc.drawTo(g);
  }
  lights(w, cam) {
    const L = this.L, d = this.c.d;
    if (this.loc === 'lobby') { for (const [x, len] of LOBBY_LAMPS) glow(w, x - cam, 48 + len, 60, '#ffcf7a', .18); glow(w, 455 - cam, 60, 90, '#ff5fa2', .12); }
    else if (this.loc === 'gym') for (const x of [420, 700, 980]) glow(w, x - cam, 62, 70, '#ffe0b0', .16);
    else if (this.loc === 'office') glow(w, 400 - cam, 70, 90, '#ffcf7a', .2);
    else if (this.loc === 'arena') { glow(w, 724 - cam, 110, 70, '#ff5fa2', .2); glow(w, 300 - cam, 64, 60, '#ffcf7a', .16); }
    else if (L.street) { if ((this.skyOver != null ? this.skyOver : d.slot) === 2) for (const x of STREET_LAMPS) glow(w, x + 1 - cam, FLOOR - 118, 50, '#ffe0a0', .3); glow(w, 705 - cam, 110, 90, '#ff5fa2', .15); }
  }
  hud(u) {
    const c = this.c, d = c.d, t = this.t;
    panel(u, 4, 4, 632, 26, { alpha: .9, cut: 3, accent: '#49d6ff' });
    drawText(u, this.L.name, 12, 9, { color: '#ffffff', bold: true });
    drawText(u, c.timeText, 126, 10, { size: 11, color: UI.dim });
    icon(u, 'coin', 258, 13, '#ffd65a'); drawText(u, c.money(), 268, 10, { size: 11, color: UI.money });
    icon(u, 'star', 340, 13, '#ffd65a'); drawText(u, '명성 ' + d.fame, 350, 10, { size: 11, color: UI.fame });
    icon(u, 'rank', 404, 13, '#c9d4ff'); drawText(u, d.flags.champion ? '챔피언' : c.rank + '위', 414, 10, { size: 11, color: '#c9d4ff' });
    // injury gauge: only shown out of the ring
    const lvl = c.injuryLevel, col = lvl === 'danger' ? '#ff5b5b' : lvl === 'warn' ? '#ffb347' : UI.inj;
    icon(u, 'bandage', 456, 13, col);
    drawText(u, '부상', 467, 10, { size: 11, color: col });
    gauge(u, 492, 13, 70, 6, d.injury / 100, 'inj', { col, colD: '#3a1450', blink: lvl !== 'ok', blinkBelow: 2, time: t });
    drawText(u, Math.round(d.injury) + '%', 566, 10, { size: 11, color: col });
    drawText(u, '피로 ' + Math.round(d.fatigue), 630, 10, { size: 11, align: 'r', color: d.fatigue > 70 ? '#ff8a8a' : UI.dim });
    if (lvl !== 'ok' && Math.floor(t * 2) % 2) drawText(u, lvl === 'danger' ? '! 부상 위험: 항구의원에서 치료하세요' : '! 부상 주의', 632, 34, { size: 11, align: 'r', color: col, outline: '#05060f' });
    const inp = this.game.input, G = this.guide;
    let ly = 34;
    const busy = this.dialog || this.overlays.length;   // the dialogue name tag and windows sit here
    if (G && !busy) {
      const arrow = G.x == null ? '' : G.x > this.player.x + 8 ? ' ▶' : G.x < this.player.x - 8 ? ' ◀' : ' ▼';
      const where = G.door ? ` — ${G.door.label} 문으로` : '';
      rect(u, '#05060f', 5, ly - 2, 28, 15); rect(u, '#ffd65a', 6, ly - 1, 26, 13); drawText(u, '목표', 9, ly, { size: 11, color: '#141a36' });
      drawText(u, G.ob.text + where + arrow, 36, ly, { size: 11, color: G.ob.col || '#ffe9a8', outline: '#05060f' });
      ly += 13;
    }
    // something waiting in Tab (2026-12-03): stat points to spend, a new move, a new 시너지, an evolved move
    const news = c.tabNews();
    if (news.length && !busy) {
      const kl = inp.label('info'), kw = textWidth(kl, 11) + 8, on = Math.floor(t * 2) % 2;
      rect(u, '#05060f', 5, ly - 2, kw + 2, 15); rect(u, on ? '#6be38a' : '#48b866', 6, ly - 1, kw, 13); drawText(u, kl, 6 + kw / 2, ly, { size: 11, align: 'c', color: '#141a36' });
      drawText(u, '확인 — ' + news.join(' · '), kw + 11, ly, { size: 11, color: '#6be38a', outline: '#05060f' });
      ly += 13;
    }
    if (!busy && d.contract && !(G && G.ob.contract)) { drawText(u, `계약: ${d.contract.oppName} (~${d.contract.day}일)`, 8, ly, { size: 11, color: d.contract.day <= d.day ? '#ffb347' : '#c9d4ff', outline: '#05060f' }); ly += 13; }
    const bf = Object.keys(d.buffs || {}).map(k => BUFF_NAMES[k] || k);
    if (bf.length && !busy) drawText(u, '다음 경기: ' + bf.join(' · '), 8, ly, { size: 11, color: '#ffd65a', outline: '#05060f' });
    drawText(u, `${inp.label('left')}·${inp.label('right')} 두 번: 달리기`, 8, 348, { size: 11, color: this.player.running ? '#ffd65a' : UI.faint, outline: '#05060f' });
    drawText(u, `${inp.label('interact')}·Enter 대화/조사 · ${inp.label('door')} 문 · ${inp.label('info')} 정보 · ${inp.label('map')} 지도 · ${inp.label('pause')} 메뉴`, 632, 348, { size: 11, align: 'r', color: UI.faint, outline: '#05060f' });
  }
  // Yellow marker over the goal (person or door) when it is on screen, or an arrow at the screen edge.
  drawGuide(u, cam) {
    const G = this.guide;
    if (!G || G.x == null) return;
    const pr = this.prompt;
    if (pr && Math.abs(pr.x - G.x) < 4) return;   // the use prompt is already there
    const sx = Math.round(G.x - cam), bob = Math.round(Math.sin(this.t * 5) * 2), on = Math.floor(this.t * 2.5) % 3 !== 0;
    if (sx < 14) { if (on) { rect(u, '#05060f', 2, 186, 16, 16); drawText(u, '◀', 10, 189, { size: 11, align: 'c', color: '#ffd65a' }); } return; }
    if (sx > VIEW_W - 14) { if (on) { rect(u, '#05060f', VIEW_W - 18, 186, 16, 16); drawText(u, '▶', VIEW_W - 10, 189, { size: 11, align: 'c', color: '#ffd65a' }); } return; }
    const a = !G.door && this.npcs.find(n => Math.abs(n.x - G.x) < 8);
    const y = a ? Math.round(a.joints.y(J.head) - 36) : FLOOR - 140;
    drawText(u, '▼', sx, y + bob, { size: 11, scale: 2, align: 'c', color: '#ffd65a', outline: '#05060f' });
  }
  drawPrompt(u, cam) {
    const pr = this.prompt, inp = this.game.input;
    const x = Math.round(pr.x - cam), y = pr.kind === 'npc' ? Math.round(pr.a.joints.y(J.head) - 34) : FLOOR - 128;
    const key = pr.kind === 'door' ? inp.label('door') : inp.label('interact');
    const text = `${pr.verb}: ${pr.label}`, w = textWidth(text, 11) + 26;
    const bob = Math.round(Math.sin(this.t * 6) * 1.5);
    rect(u, '#05060f', x - w / 2 - 1, y - 1 + bob, w + 2, 19); rect(u, pr.verb === '잠김' ? '#5a1a2a' : '#1b2450', x - w / 2, y + bob, w, 17);
    keycap(u, key, x - w / 2 + 2, y + 1 + bob);
    drawText(u, text, x - w / 2 + 20, y + 3 + bob, { size: 11, color: '#ffffff' });
    rect(u, '#1b2450', x - 2, y + 17 + bob, 4, 3);
  }
  drawToasts(u) { const y0 = this.dialog ? 152 : 60; this.toasts.forEach((t, i) => { const a = t.t > 2.9 ? (3.4 - t.t) / .5 : 1; u.globalAlpha = clamp(a, 0, 1); const w = textWidth(t.text, 11) + 12; rect(u, 'rgba(5,6,15,.8)', 320 - w / 2, y0 + i * 18, w, 15); drawText(u, t.text, 320, y0 + 2 + i * 18, { size: 11, align: 'c', color: t.col }); u.globalAlpha = 1; }); }
}
// what each match on board says while it is on (MatchScene: cfg.talk) and before the bell (cfg.preTalk)
const SHIP_TALK = { haemu: haemuTalk, whiteivory: SWAEPA_TALK, baegan: BAEGAN_TALK, mukhae: MUKHAE_TALK, godong: GODONG_TALK };
const SHIP_PRE = { simyeonEx: () => SIMYEON_EX_TALK(), simyeon: (d, step) => (step ? null : SIMYEON_TALK()), godong: d => godongTalk(d) };
const BAEGAN_BREAK_OR = key => (key === 'baegan' ? BAEGAN_BREAK() : [{ who: key, text: '첫 경기는 네 것이다. 하지만 아직 끝나지 않았다.' }]);
// the steps of a 시너지 lesson, for the first one 백 관장 walks you through: grab, the first move, then the follow-up
function synSteps(S, inp) {
  const K = inp ? inp.label('grab') : 'K', J = inp ? inp.label('atk') : 'J', A = MOVES[S.a], Bm = MOVES[S.b];
  if (S.run === 'catch') return [`${K}로 더미를 잡는다`, `${A ? A.name : '아이리시 휩'}으로 로프에 보낸다`, `튕겨 돌아오는 더미 앞에서 ${K} → ${Bm ? Bm.name : ''}`];
  const how = S.how || '', key = /직후 J/.test(how) ? J : K;
  if (A && A.pos === 'dash') return [`같은 방향 두 번 + 꾹 눌러 돌진`, `돌진하다 ${K}: ${A.name}`, `기술이 끝나자마자 ${key} → ${Bm ? Bm.name : ''}`];
  return [`${K}로 더미를 잡는다`, `${A ? A.name : '첫 기술'}을 건다 (${K})`, `기술이 끝나자마자 ${key} → ${Bm ? Bm.name : ''}`];
}
// a lighter version of somebody (해무's sailors, the special match's two deckhands)
function scaled(id, k) { const S = CHARACTERS[id].stats; return { hp: S.hp * k, stun: S.stun * k, atk: S.atk * (.6 + .4 * k), grp: S.grp * (.6 + .4 * k) }; }
// a prop that went into a match: worn down, kept, or broken
function propsAfter(d, cfg, res) {
  const P = cfg.props || []; if (!P.length || !d.props || !d.props.length || !res || !res.match) return;
  const p = res.match.props.list.find(q => q.owned === (P[0].id || P[0].kind));
  if (!p) d.props.shift(); else d.props[0].uses = p.uses;
}
export const worldMix = mixHex;
export const worldPrompt = prompt;
export const worldVH = VIEW_H;
