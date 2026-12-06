// Every tunable number of the fight, in one place. Change values here; no system hard-codes them.
export const BALANCE = {
  // movement
  gravity: 980, walk: 104, run: 196, runAfter: .85, doubleTap: .24, accel: 1250, decel: 1500, airAccel: 520, jump: 322, maxFall: 620,
  ropeBoost: 1.55, ropeBoostTime: .75, ropeLean: .22,   // off the ropes: running speed x1.55 (2026-12-01: back from x1.1 at the user's word)
  moveRunHit: 1.08, moveDashHit: 1.15, moveRopeHit: 1.28,
  diveHp: .8, diveOutHp: 1.5, diveDownHp: 1.25, diveHpCap: 1.8,
  finWait: 9, finWaitReach: 24, finWaitDodge: 1.6,
  // the finisher's catch (2026-12-05, wider: a grab lunge whiffed 30% of the time, a dive crashed 40%): the lunge takes a foe from
  // finLungeBack px behind to finLungeFront px ahead (finLungeDy up or down; a strike finLungeDyStrike) for finLungeT s; a dive lands on one
  // within finLeapHalf px; a stance reads one finStancePad px past its reach; a foe held or helpless is taken finDirectPad px past grab range
  finLungeBack: 22, finLungeFront: 54, finLungeDy: 40, finLungeDyStrike: 54, finLungeT: .36, finLeapHalf: 52, finStancePad: 14, finDirectPad: 12,   // a readied finisher: how long it waits, how far past its reach it still catches the foe getting up, the computer's roll away (x its dodge)
  // tap a direction twice and keep holding: dash (faster than running). K while dashing into a standing foe: the dash move
  dash: 272, dashSigCost: 15, dashSigCd: 6,
  // 로프에 걸기 (I, 2026-12-03): hung 3 s (J mashing takes up to 1 s off), 8 s between hangs, 5 s before the same foe can be
  // hung again; how far in from the rope the hung body stands; 반동 회전 킥: its energy and how long the run may take
  ropeHangCost: 15, ropeHangTime: 3, ropeHangBrace: .3, ropeHangBraceCd: .7, ropeHangCd: 8, ropeHangImm: 5, ropeHangRange: 66, ropeHangIn: 13, reboundKickCost: 25, reboundKickMax: 6,
  // 공중 낚아채기 (2026-12-03, second list: 로프 반동 + 점프 + 드롭킥 beat the bosses too easily): a boss (f.boss, the computer)
  // on its feet and facing a jumping attack (not a dive from the corner) catches it airCatchBase of the time, airCatchPer
  // more for each one it has met in the last airCatchMemory s, airCatchRun more off a run or the ropes, airCatchMax at most;
  // times .6 + .6 x its difficulty's pick (expert about 1.18). Then a spinebuster.
  airCatchBase: .15, airCatchPer: .12, airCatchRun: .08, airCatchMax: .55, airCatchMemory: 25,
  // 버릇 연구 (2026-12-03, combat/HabitRead.js): the rival who studied the move you lean on answers it — the jumping attack
  // caught habitAir of the time, the running one turned into his counter habitRun, the dive got up from in time habitDive,
  // the grapple move or finisher reversed habitRev times as often; at most habitMax answers a match, habitGap s apart
  habitAir: .5, habitRun: .45, habitDive: .6, habitRev: 2.2, habitMax: 3, habitGap: 6,
  // 반동 작살 (I coming off your own rope rebound) and 역습 커터 (I on somebody running at you; shares the dash move's 6 s)
  ropeSpearCost: 30, cutterCounterCost: 25, cutterCounterRange: 170,
  // 보조 기술 open a down (2026-12-04): the move does not use up the down's one move (pick them up for another), the down
  // lasts at least auxDown s, and a foe left lying gets up dazed (auxDazeT s of stagger, no invincibility). Once a down,
  // and not again on the same foe within auxOpenGap s. The same one again: -25% a time (to 50%). They give no energy
  // back; 반동 작살 shares the dash move's 6 s. A boss reads the third one of a match at auxBossRead; a rival who
  // studied it at habitAux.
  auxOpenGap: 6, auxDown: 1.4, auxDazeT: .5, auxStaleStep: .25, auxBossRead: .35, habitAux: .5,
  // a chair to the head floors you at once but only briefly, does not add to the down count, and for a moment after
  // getting up another chair only rocks you
  chairDownTime: .9, chairImmune: 3,
  // stun gauge
  stunRegenDelay: 2.0, stunRegen: 5.95,   // (was 8.5: 30% slower) · no regen for 2 s after taking any damage
  stunAfterDown: .92, stunAfterDownLoss: .05, stunAfterDownMin: .7, stunAfterMove: .62,
  // down state: seconds for the 1st, 2nd ... knock-down, then the cap
  downTimes: [2.0, 3.0, 4.0, 5.0, 6.0], moveDownTime: 1.9, moveChainMax: 3, moveChainScale: .82,
  // moves allowed per down and how long the body stays down after the last one, by the victim's down count:
  // the first down lets in one move and the victim is back up quickly, so one knockdown cannot decide a match
  moveChainByDown: [1, 2, 2, 3], moveDownTimes: [1.05, 1.4, 1.7, 1.9],
  // the gauge first, then the body (2026-12-04): while a foe's stun gauge holds, a move takes a share of the whole gauge
  // (light 25% ... heavy 40% by the move's damage, 보조 기술 30%; a high stun stat a little less, a low one a little more)
  // and 60% of its damage; a finisher breaks the gauge outright for 80%. With the gauge broken: 120% (a finisher 100%).
  // Getting up from a down that did not break it gives back at most 15% of the gauge (a broken one: as before).
  stunPhase: { light: .25, heavy: .4, aux: .3, hpFrom: 12, hpStep: .025, statRef: 110, statMin: .8, statMax: 1.2, hp: .6, finHp: .8, brokenHp: 1.2 }, getUpRefill: .15,
  getUpProtect: .665, hitGetUpProtect: .35, getUpInv: .42,   // getting up: 30% shorter than it was (.95 / .5 / .6)
  mashDown: .07,
  // every wrestler's health is multiplied by this (tuned with tests/sim.mjs so single matches are not over in a minute)
  hpScale: 1.5,
  // injury taken from a match is multiplied by this (raised 20% on 2026-11-26; treatment got cheaper and stronger)
  injuryRate: 1.2,
  // attack bookkeeping
  inputBuffer: .16, comboWindow: 1.0, comboStep: .09, comboMin: .5, comboBreak: 10, staleMemory: 6, staleStep: .1, staleMin: .5, moveStaleStep: .12, moveStaleMin: .5, counterHit: 1.25, repeatRecover: 1.25,
  hitstunScale: .94, strikeStun: 1.45,
  // guard, dodge, counter
  guardHp: .18, guardStun: .44, guardPush: .75, perfectGuard: .13, guardBreakStagger: .9, chipMin: 1,
  dodgeTime: .42, dodgeInv: [.03, .27], dodgeSpeed: 250, dodgeCd: .62, backstepTime: .34, counterWindow: .15, counterCd: 1.1,
  // grapple
  // the catch (K at somebody flying back from the ropes): the reach, the early press that waits for them, and after a
  // strong down, the seconds the stun gauge cannot break again (2026-12-03: whip -> dropkick -> whip ... floored them for good)
  catchRange: 84, catchEarly: 180, catchHold: .55, rebreakGuard: 4,
  grabRange: 50, grabHold: 2.7, grabEscape: 100, mashValue: 7.5, mashDecay: 11, carryEscape: .7, grabStrikeMax: 3, pickup: .32, switchTime: .22, reversalLead: .16, reversalWindow: .17, staggerTime: 1.0, shoveReach: 40,
  grabWalk: 46, carryHold: 4.8, carryWalk: 1.6,
  finReversalHp: 1.65, finReversalGrabRange: 86,
  liftThrowRange: 105, liftThrowVelocity: [156, -165, 5],
  // special matches. These balance going for the prize against stopping the other one.
  // ladder: height (its top and the case stay below the scoreboard), half spread of its feet, climb time, time to stand it up,
  // wait between two folds, energy (finisher gauge) a fold costs
  // 선항 레슬링's shared passive, 대양의 가호: what they take of a blow (damage, stun) while it holds.
  // 역류 (REVERSE TIDE, 역조's reversal): energy it costs, seconds it strips the blessing (the captain and his vice
  // captain shrug it off sooner), and the share of the stun gauge it drains (officers, the two at the top, anybody else)
  oceanHp: .85, oceanStun: .8, tideCost: 30, tideOff: 10, tideOffBoss: 5, tideStun: .35, tideStunBoss: .18, tideStunPlain: .2,
  evolvedPower: 2,
  // what 역조 teaches (스몰 패키지, 혹등고래 낙하; 역류 has its own numbers above): against 선항 레슬링 it goes through 대양의 가호
  tideMoves: ['smallPackage', 'fBlackwave'], tideMoveHp: 1.6, tideMoveStun: 1.4,
  ladderSideReach: 70,   // pulling a climber down: anywhere beside the ladder, either side
  // 다리 잡아채기 on the ladder (2026-12-05): legPullCost energy; grip at legPullGrip s, off at legPullAt s; L kicks free between
  // legPullRevFrom and legPullRevTo s (the puller: legPullKickHp, legPullKickStun, knocked down or off); no new grab for legPullImm s;
  // the computer kicks free with chance (its reversal skill) x legPullAiRev + .05
  legPullCost: 10, legPullGrip: .12, legPullAt: .55, legPullRevFrom: .12, legPullRevTo: .45, legPullKickHp: 5, legPullKickStun: 16, legPullImm: 1.2, legPullAiRev: 1.6,
  // 2026-12-06, the strong bosses against a run-and-J player. A boss with ai.runRead reads the running attack he has seen:
  // the n-th of the match is met as his counter with chance runRead x (n-1)/runReadRamp (capped at runRead; +15% a phase),
  // not twice within runReadGap s. A heavy one (char.brace: 고동, 심연) does not go down to a running attack while his stun
  // gauge is above runBraceStun of full: he rocks back runBraceHs s and the runner bounces off him (runBraceBounce s).
  // bossStageInv: the moment the mask or the cloak comes off (SpecialRules.showStage) nothing lands on him.
  // The cage: a giant (char.brace) reaches a climber up to cagePullTall of the wall (others climbPullMax), and a boss weighs
  // stopping a climber at climbAiInterfereBoss (others climbAiInterfere) (2026-12-06: escapes were most of the wins against 심연)
  cagePullTall: .8, climbAiInterfereBoss: .95,
  runReadRamp: 2, runReadGap: 2.5, runBraceStun: .3, runBraceHs: .2, runBraceBounce: .38, runBraceHp: .75, bossStageInv: .7,
  ladderH: 118, ladderSpread: 32, ladderPrizeY: 166, ladderClimb: 2.5, ladderSet: 1.4, ladderFoldCd: 4, ladderFoldCost: 25,
  // blows up there slip you a step down (a punch, a kick, a strike from the floor); you come off near the bottom, or after
  // ladderSlipsMax blows within ladderSlipWindow seconds
  ladderPunchSlip: .05, ladderKickSlip: .07, ladderFloorSlip: .12, ladderSlipOff: .06, ladderSlipsMax: 5, ladderSlipWindow: 2.6,
  // the case: a round timing dial. hits needed (the count stays with the case), needle turns per second and what each hit adds,
  // the green arc (share of a turn), its shrink per hit, its floor, pause after a miss, hanging time
  ladderHits: 10, caseSpeed: .62, caseSpeedUp: .035, caseZone: .26, caseZoneStep: .022, caseZoneMin: .07, caseFumble: .7, caseHang: 2.6,
  // the computer at the dial: on each pass of the needle over the arc it hits with caseAiHit + pick * caseAiPick (less as the
  // arc narrows), presses a beat late with err * caseAiErr, or lets it go by
  caseAiHit: .18, caseAiPick: .42, caseAiErr: .4,
  // the weapon war: a store's box stands storeOff px out from the apron, used within storeR px; an unfolded table goes
  // tableAhead px in front, tableHalf px either side of its middle; a slam onto it hits tableK times; rolling somebody
  // back in: within rollInR px of them, them within rollInApron px of the apron, at least rollInDown s still to lie there
  storeOff: 74, storeR: 34, tableAhead: 34, tableHalf: 30, tableK: 3, rollInR: 46, rollInApron: 80, rollInDown: .9, trashPush: 300,
  warBackOff: 2.2,   // the computer holding a table or a ladder backs off this long (once per weapon) before swinging it instead
  // 6F 쇄파's wave match (파도 매치). The first wave: warned waveWarnAt s into the fight for waveWarn s, then it tears that
  // side's rope off for good (anybody in the ring within waveHitR px of it is knocked flat: waveHitHp, waveHitStun). The
  // water outside rises over waveRise s to waveDepth px; standing in it takes waveWaterHp of max health a second (not on
  // the crates, not on the apron). Over the open edge one goes only at waveFall px/s or more; slower stops at the edge.
  waveWarnAt: 12, waveWarn: 4.5, waveHitR: 84, waveHitHp: 6, waveHitStun: 14, waveRise: 3.5, waveDepth: 18, waveWaterHp: .04, waveFall: 150,
  // the big waves after that: the first tiltFirst s after the rope goes, then every tiltEvery + up to tiltRand s; tiltWarn s
  // of warning (toward the open side tiltOpen of the time), tiltIn s to lean in, tiltHold s leaning, tiltOut s back. At full
  // lean the picture shows tiltDeg degrees; downhill pace +tiltRun (uphill -tiltRun); moving downhill keeps (1 - tiltStop)
  // of the grip to stop with; standing still drifts tiltCreep px/s downhill; a whip runs tiltWhip faster downhill; a body
  // lying on the deck slides with tiltRag px/s².
  tiltFirst: 14, tiltEvery: 20, tiltRand: 6, tiltWarn: 2.6, tiltIn: .5, tiltHold: 4.2, tiltOut: .8, tiltOpen: .6, tiltDeg: 4, tiltRun: .28, tiltStop: .62, tiltCreep: 36, tiltWhip: .3, tiltRag: 240,
  // the cargo crates afloat in front of the ring (from laneOut px beyond one apron to the other): their tops crateH px over
  // the water, ridden at crateSpeed of the pace; wading is waterSpeed of the pace
  laneOut: 70, crateH: 6, crateSpeed: .8, waterSpeed: .72,
  // 쇄파 at the open edge (2026-12-05): grabs what lies or reels near him (goal weight waveSharkGrab), and holding someone with
  // his back to the water swings them round to face it (waveSwing of the time, within waveSwingFar px of the edge, a waveSwingTime s
  // turn) before the whip; from behind he throws them at it
  waveSharkGrab: 14, waveSwing: 1, waveSwingFar: 470, waveSwingTime: .3,
  // 9F 심연's collapsing deck (붕괴 갑판전): deckTiles plates deckTileW px wide, deckTileGap px of whole floor between them, in
  // the middle of the mat; a slam whose impact is
  // deckCrackP or more (a body slam and up) on one cracks it, a second breaks it out. Through it: deckFallHp, deckFallStun and
  // deckFallDown s down on the lower deck. The ladders stand deckLadderOut px out from the aprons, taken within deckLadderR px,
  // climbed in deckClimb s. The computer goes for a pin rather than the plates below deckPinAt of the most health.
  deckTiles: 3, deckTileW: 56, deckTileGap: 34, deckCrackP: 1, deckFallHp: 10, deckFallStun: 20, deckFallDown: 1.2, deckLadderOut: 14, deckLadderR: 22, deckClimb: 1.5, deckPinAt: .35,
  // on the ladder: a blow from above slips one deckSlip of the way down (off: low on it, a big blow, or three in 1.6 s);
  // from deckClimbHitP of the way up, J hits the legs of whoever stands within deckHeadR px of its head (stagger
  // deckHeadStagger s). The computer guards a ladder's head deckGuardMax s at most (or two climbs knocked back), then
  // leaves it deckGuardRest s.
  deckSlip: .3, deckClimbHitP: .55, deckHeadR: 46, deckHeadStagger: .7, deckGuardMax: 12, deckGuardRest: 8,
  // 끌어올리기 (2026-12-03, second list): K within deckHaulR px of a ladder's head, the other one high on it (from
  // deckClimbHitP of the way up) or coming in over the apron there: a suplex over the ropes into the ring, where a pin
  // counts. The computer at the head hauls rather than knocks back deckHaulAi of the climbs, more the more worn the
  // climber (up to +.45), and deckHaulAiPer more for each climb it has knocked back already.
  deckHaulR: 46, deckHaulAi: .3, deckHaulAiPer: .25,
  // 고동's 불굴 in the iron man: woken with unyieldAt s left (energy +unyieldWakeFin); a strike costs unyieldCost energy,
  // comes again after unyieldCd s (the first one not before unyieldWakeCd s, the awakening's banner gone), used when the foe stands between unyieldNear and unyieldFar (unyieldRate a second);
  // unyieldPillars pillars, the first unyieldFirst px out then every unyieldGap px, erupting unyieldStep s apart after a
  // unyieldLead s glow, each burning unyieldLife s (biting the first unyieldBite s) over unyieldHalf px either side; a hit: hp, stun, thrown up
  unyieldAt: 90, unyieldWakeFin: 30, unyieldCost: 10, unyieldCd: 4.5, unyieldWakeCd: 2.6, unyieldNear: 96, unyieldFar: 330, unyieldRate: .9,
  unyieldPillars: 8, unyieldFirst: 54, unyieldGap: 42, unyieldStep: .085, unyieldLead: .2, unyieldLife: .42, unyieldBite: .22, unyieldHalf: 18,
  unyieldHp: 9, unyieldStun: 22, unyieldLift: 300,
  // 고동's 염경일격 (2026-12-06): due once at a moment drawn for the match between yeomClockMax and yeomClockMin s left on
  // the iron man's clock (1:40 to 1:10, whatever the score; later the same day, was once he had been 3 falls behind), and once
  // more inside the last yeomLateAt s when he is yeomLateBehind or more behind (yeomGap s apart at least). Coming together
  // with 불굴's awakening (unyieldAt): mid-strike, the awakening once he is up; woken first, 염경일격 waits yeomAfterWake s
  // (the awakening's banner), so the two never share the screen. All his energy goes into it. A crouch of yeomCrouch s,
  // a leap at yeomLeap px/s, the fist into the mat; fire runs out across the ring at yeomWave px/s and every foe on the ring
  // is caught (hp yeomHp, the stun gauge emptied, a strong down, thrown up yeomLift); yeomRecover s to rise from the mat
  yeomClockMax: 100, yeomClockMin: 70, yeomAfterWake: 2.6, yeomLateAt: 30, yeomLateBehind: 2, yeomGap: 8, yeomCrouch: .5, yeomLeap: 520, yeomWave: 1100, yeomHp: 12, yeomLift: 330, yeomRecover: .85,
  // 심연's 심해 낙하 in the ring (2026-12-06): the head goes through the mat and the body after it, under the ring, abyssBottomHp
  // more when it hits the bottom. The hole (abyssHoleW wide, at least the body's length) stays abyssHole s, then closes clean in
  // abyssClose s, lifting them back onto the mat, where they lie abyssLie s more (a pin's time)
  abyssHole: 3, abyssClose: .75, abyssLie: 1.9, abyssBottomHp: 14, abyssHoleW: 104,
  // 고동's geyser (분출): a foe lying outside geyserDown s (standing out there geyserStand s), a geyserLead s glow, then a column
  // geyserHalf px either side, burning geyserLife s: hp, stun, thrown geyserLift px/s up and over the ropes to geyserIn px inside (across x geyserCarry for the drag)
  geyserDown: .9, geyserStand: 6, geyserLead: .75, geyserHalf: 34, geyserLife: .7, geyserHp: 5, geyserStun: 12, geyserLift: 640, geyserIn: 150, geyserCarry: 1.15, geyserCd: 4,
  // 흑린's barbed cage: thrown or knocked into the wall, whipped or run into it (hp, stun), the speed that counts as a
  // knock into it, and what climbing it scratches off each second (share of health; it never knocks you out by itself)
  barbThrownHp: 8, barbThrownStun: 16, barbRopeHp: 5, barbRopeStun: 12, barbKnockHp: 5, barbKnockStun: 10, barbSpeed: 120, barbClimb: .016,
  // the iron man's boss (고동): every ironRiseEvery s of the clock the tide rises once (up to ironRiseMax): health back, harder
  // blows, a sharper head; and when nobody has touched him for ironRegenAfter s he gets his breath back slowly (2026-11-30)
  ironRiseEvery: 60, ironRiseMax: 4, ironRiseHeal: .12, ironRiseK: 1.05, ironRegen: .0035, ironRegenAfter: 4,
  // cage: height, climb time, time to get over the top, time to climb down the outside (the escape counts on the floor),
  // how long a hand grabbed from inside holds them, how long a blow from inside stops them (2026-11-30: was 4 s up, 2 s over, no way down)
  cageH: 150, cageClimb: 5.0, cageOver: 2.6, cageDown: 3.2, cagePullBackP: .8, cageOutRock: .55, cageGrabFrom: .7, cageGrabDown: .45,
  // fights up there: reach in height, rocked time after a blow, highest a pull from the floor reaches, down time after a fall, get-up boost while the other one escapes, dive damage per 100 px
  climbReach: .45, climbRock: .7, climbPullMax: .55, climbFallDown: 3.4, climbRally: 2.6, climbDiveBoost: .9, climbKickStagger: .55, climbPullSlip: .22,
  // how much the computer prefers stopping a climber (pull, fold) to climbing after them: 0 never, 1 always
  climbAiInterfere: .6,
  // career rubber band: a win sharpens the other wrestlers (more after a streak), a loss eases them off
  // the career's rubber band (two of them: ordinary matches, and strong foes: titles, 선항, bosses). A win nudges the next
  // foes up (more on a streak of three and five), a loss eases them (more on a second loss); over the last ten the
  // win rate is pulled toward the band (ordinary 62-72%, strong 50-60%). Strong foes feel the band at ddaStrongK.
  ddaWin: .02, ddaWin3: .06, ddaWin5: .09, ddaLose: .08, ddaLose2: .12, ddaPull: .03, ddaMin: -.3, ddaMax: .45,
  ddaTarget: [.62, .72], ddaTargetStrong: [.5, .6], ddaLog: 10, ddaStrongK: .7,
  // the limits, so that growing still pays: foes ranked below you are raised at most ddaCapBelow, the ones within two
  // places ddaCapNear; every level above 1 takes ddaLevelFade off any cap (at most half); every level up eases the band
  ddaCapBelow: .08, ddaCapNear: .22, ddaLevelFade: .02, ddaLevelCredit: .04,
  // emergency escape
  burstCost: 46,
  // critical hits: a chance on every hit and every move (once per move); damage x critMul, stun x critStun + critStunFlat of the gauge
  critBase: .05, critMul: 2, critStun: 1.98, critStunFlat: .07,
  // a move that slams the foe onto the mat in the ring hits a little harder, more so against a bigger, stronger foe
  slamBonus: .1, slamBonusStrong: .25,
  chairSlam: 2, chairSlamFin: 1.5,   // a move that slams the foe onto a chair lying on the mat: the chair breaks, damage x2 (finishers x1.5) burstCd: 18, burstRange: 92,   // 2026-11-27: +30% (was 35)
  // finisher
  finMax: 100, finHit: 2.6, finTaken: .34, finCounter: 10, finPerfect: 6, finTaunt: 9, finMissKeep: .45, tauntTime: 1.0, hypeBonus: .28,
  // ring
  ringOutDamage: 4, countStep: 1.15, countMax: 10, outBackMulti: 1,   // outBackMulti: counts a second off the count out back in the ring, where a count out is a fall (else 4)
  hangTime: 5, hangMashTime: 3, hangMashTarget: 12, hangKeyInterval: .9,
  hangEnergyCost: 40, hangEnergyTime: 1, hangStunFloor: .22, ringEnterTime: .55,
  perchTime: 2.6, wallDamage: 3,
  // pin
  // mashing (combat/Mash.js): J only, each press worth mashHuman for a person (it used to take J K L at once);
  // strength from mashShiftFrom up makes the key jump to K or L every mashShiftSlow..mashShiftFast s; a wrong key costs mashWrong
  mashHuman: 2.8, mashWrong: .3, mashFirst: 1.4, mashShiftFrom: .34, mashShiftSlow: 2.6, mashShiftFast: 1.15, mashBoss: .3, mashBig: .22, mashCarry: .42, mashHard: .4,   // (2026-11-30: easier, the key changes less often)
  pinStep: .92, pinBase: 26, pinPerHp: 92, pinPerTry: 9, pinMash: 8.5, pinTotal: 70, pinRecent: 150, pinRecentCap: .45, pinBig: 48, pinBigWindow: 6, pinFollowK: .25, pinSpent: 60, pinPersonK: .8, pinBossK: .5,   // pinSpent: pinned at 0 health (a match without KO): nothing more is taken from them, so the damage terms stop growing; a spent body kicks out of a three only by mashing hard (2026-12-03); pinPersonK: what a person pinned needs, of that, and pinBossK: a boss's pin on a person weighs that much of mashBoss (2026-12-06: kicking out of a big move's pin was near hopeless, of 고동's hopeless)
  // tag
  tagHeal: 3.2, tagStun: 9.8, tagRange: 46, tagMaxHeal: .5,
  // rumble
  rumbleInterval: 21, rumbleStart: 2, rumbleMaxInRing: 5,
  // injuries (career only). Points out of 100 for losing a full health bar, plus extras.
  // the more seasoned and the sturdier, the less a match hurts: injury x 1 / (1 + injuryLvK per level above 1 + injuryHpK per
  // 100 health above 100) (2026-11-30)
  injuryLvK: .02, injuryHpK: .35,
  injuryPerBar: 10.5, injuryKO: 3, injuryFinisher: 1.6, injuryRingOut: .8, injuryWarn: 55, injuryDanger: 80,
};

/* Basic attacks. reach/low/high are pixels from the feet. wind-hit-follow are the three key drawings.
   lv: 1 light, 2 medium, 3 heavy, 4 launch. */
export const ATTACKS = {
  jab: { name: '잽', startup: .085, active: .05, recover: .15, reach: 38, low: 44, high: 78, hp: 1.3, stun: 9.6, kb: 46, hs: .25, stop: .04, lv: 1, wind: 'sp4 hd-4 a20/100 b10/128 t18/18 u-22/16', hit: 'sp13 hd-8 a14/106 b93/2 t28/20 u-24/8', follow: 'sp11 hd-6 a16/104 b88/10 t26/20 u-23/9', sfx: 'punch1' },
  cross: { name: '스트레이트', startup: .1, active: .06, recover: .2, reach: 42, low: 44, high: 78, hp: 1.8, stun: 12, kb: 66, hs: .28, stop: .05, lv: 1, wind: 'sp0 hd-4 a-34/116 b60/92 t14/18 u-24/18', hit: 'sp20 hd-10 a92/2 b26/116 t36/22 u-32/6 ox3', follow: 'sp18 hd-8 a86/10 b28/112 t34/22 u-30/7 ox3', sfx: 'punch1' },
  hook: { name: '훅', startup: .17, active: .07, recover: .34, reach: 42, low: 42, high: 82, hp: 3.2, stun: 19.5, kb: 150, hs: .42, stop: .085, lv: 3, wind: 'sp-14 hd-4 a-66/64 b60/90 t4/12 u-12/24', hit: 'sp26 hd-14 a84/44 b4/90 t42/28 u-34/8 ox8', follow: 'sp32 hd-16 a104/60 b0/90 t44/30 u-36/10 ox8', sfx: 'punch2' },
  uppercut: { name: '어퍼컷', startup: .19, active: .07, recover: .42, reach: 36, low: 40, high: 96, hp: 3.6, stun: 21, kb: 80, up: 230, hs: .5, stop: .1, lv: 4, wind: 'sp32 hd-14 a-34/64 b50/100 t54/74 u6/64', hit: 'sp-10 hd-16 a146/44 b0/90 t12/6 u-18/12 lift5', follow: 'sp-16 hd-20 a168/24 b-6/80 t8/4 u-20/14 lift7', sfx: 'punch3', holdR: .4 },
  chop: { name: '손날치기', startup: .14, active: .06, recover: .26, reach: 38, low: 42, high: 76, hp: 2.3, stun: 13, kb: 60, hs: .32, stop: .06, lv: 2, hand: 'open', wind: 'sp-10 hd-6 a148/64 b50/80 t12/14 u-22/16', hit: 'sp22 hd-10 a80/14 b10/90 t32/22 u-28/8', follow: 'sp28 hd-12 a52/10 b6/90 t34/24 u-30/8', sfx: 'chop' },
  palm: { name: '장타', step: 60, startup: .13, active: .06, recover: .24, reach: 38, low: 42, high: 78, hp: 2, stun: 12, kb: 120, hs: .3, stop: .055, lv: 2, hand: 'open', wind: 'sp2 hd-6 a-10/130 b50/90 t20/26 u-22/20', hit: 'sp22 hd-12 a92/4 b30/100 t38/24 u-32/6 ox4', sfx: 'punch1' },
  lowkick: { name: '로우킥', startup: .12, active: .06, recover: .22, reach: 40, low: 6, high: 40, hp: 1.9, stun: 11, kb: 40, hs: .28, stop: .05, lv: 1, lowHit: 1, wind: 'sp2 hd-4 a30/90 b56/80 t-24/60 u-4/10', hit: 'sp-10 hd2 a-10/60 b50/80 t54/4 u-8/10', follow: 'sp-8 hd2 a-6/64 b50/80 t62/12 u-8/10', sfx: 'kick1' },
  midkick: { name: '미들킥', startup: .16, active: .07, recover: .28, reach: 46, low: 26, high: 66, hp: 2.7, stun: 15, kb: 130, hs: .36, stop: .07, lv: 2, wind: 'sp-4 hd0 a20/80 b60/80 t70/104 u-8/10', hit: 'sp-24 hd10 a-24/40 b44/80 t94/2 u-8/8', follow: 'sp-22 hd8 a-20/44 b44/80 t90/20 u-8/8', sfx: 'kick2' },
  spinkick: { name: '돌려차기', startup: .23, active: .08, recover: .36, reach: 50, low: 34, high: 88, hp: 3.7, stun: 20, kb: 200, up: 60, hs: .46, stop: .09, lv: 3, spin: 1, wind: 'sp10 hd-6 a30/60 b40/60 t30/60 u-10/20', hit: 'sp-34 hd16 a-30/30 b30/60 t112/2 u-6/8', follow: 'sp-26 hd10 a-24/34 b34/60 t96/10 u-6/8', sfx: 'kick2' },
  knee: { name: '니킥', startup: .13, active: .07, recover: .26, reach: 32, low: 28, high: 64, hp: 2.6, stun: 14, kb: 80, hs: .34, stop: .065, lv: 2, wind: 'sp14 hd-6 a70/40 b76/40 t-10/60 u-6/10', hit: 'sp-2 hd-6 a20/60 b24/60 t96/116 u-12/8 lift3', sfx: 'kick1' },
  headbutt: { name: '박치기', startup: .19, active: .06, recover: .36, reach: 34, low: 50, high: 86, hp: 3.4, stun: 23, kb: 90, hs: .44, stop: .1, lv: 3, armor: 1, wind: 'sp-18 hd-18 a-30/50 b-20/50 t16/14 u-24/16', hit: 'sp40 hd18 a-24/50 b-14/50 t36/34 u-30/10 ox9', sfx: 'punch3' },
  belly: { name: '배치기', step: 120, startup: .2, active: .1, recover: .34, reach: 38, low: 20, high: 70, hp: 2.8, stun: 18, kb: 220, hs: .4, stop: .08, lv: 3, armor: 1, wind: 'sp16 hd-4 a-10/40 b0/40 t26/26 u-20/20', hit: 'sp-22 hd6 a-50/20 b-40/20 t34/20 u-34/6 ox12', sfx: 'belly' },
  slap: { name: '따귀', startup: .11, active: .06, recover: .2, reach: 38, low: 48, high: 82, hp: 1.5, stun: 13.5, kb: 40, hs: .3, stop: .06, lv: 1, hand: 'open', wind: 'sp-8 hd-4 a-64/10 b56/70 t18/18 u-22/16', hit: 'sp14 hd-6 a100/0 b50/70 t26/22 u-24/10', follow: 'sp20 hd-6 a136/16 b46/70 t28/22 u-24/10', sfx: 'slap' },
  backhand: { name: '손등 따귀', startup: .1, active: .06, recover: .24, reach: 38, low: 48, high: 82, hp: 1.7, stun: 14, kb: 60, hs: .3, stop: .06, lv: 1, hand: 'open', wind: 'sp18 hd-6 a140/40 b46/70 t28/22 u-24/10', hit: 'sp4 hd-4 a84/0 b50/70 t22/20 u-22/12', follow: 'sp-6 hd-4 a20/10 b54/70 t18/18 u-22/14', sfx: 'slap' },
  elbow: { name: '팔꿈치', startup: .11, active: .06, recover: .22, reach: 32, low: 46, high: 80, hp: 2.2, stun: 12.5, kb: 70, hs: .32, stop: .06, lv: 2, wind: 'sp-4 hd-4 a20/130 b40/90 t18/18 u-22/16', hit: 'sp24 hd-8 a92/128 b10/90 t36/24 u-30/8 ox5', sfx: 'punch2' },
  overhand: { name: '내려찍기', startup: .23, active: .07, recover: .4, reach: 40, low: 34, high: 90, hp: 4, stun: 21, kb: 120, hs: .5, stop: .1, lv: 3, armor: 1, wind: 'sp-18 hd-10 a168/50 b172/46 t12/12 u-22/14', hit: 'sp38 hd-12 a66/10 b70/10 t44/44 u-24/30 ox4', sfx: 'punch3' },
  claw: { name: '할퀴기', step: 60, startup: .12, active: .07, recover: .22, reach: 42, low: 34, high: 80, hp: 1.9, stun: 11, kb: 56, hs: .28, stop: .05, lv: 1, hand: 'open', wind: 'sp6 hd-12 a150/40 b40/60 t30/40 u-24/34', hit: 'sp34 hd-18 a70/20 b10/50 t46/44 u-32/24 ox4', follow: 'sp42 hd-20 a30/20 b6/50 t48/46 u-34/24 ox4', sfx: 'slash' },
  claw2: { name: '되할퀴기', startup: .11, active: .07, recover: .26, reach: 44, low: 30, high: 84, hp: 2.2, stun: 12, kb: 70, hs: .3, stop: .055, lv: 2, hand: 'open', wind: 'sp40 hd-18 a30/30 b0/60 t46/44 u-32/24', hit: 'sp16 hd-10 a20/40 b100/10 t34/34 u-28/20 ox4', follow: 'sp4 hd-6 a24/40 b140/20 t28/30 u-26/18', sfx: 'slash' },
  whipA: { name: '촉수 채찍', startup: .13, active: .07, recover: .2, reach: 52, low: 30, high: 76, hp: 1.6, stun: 10, kb: 40, hs: .28, stop: .045, lv: 1, hand: 'open', wind: 'sp-6 hd-4 a120/60 b40/60 t18/20 u-22/18', hit: 'sp20 hd-8 a88/0 b20/80 t34/22 u-30/8 ox4', sfx: 'whip' },
  spinback: { name: '스핀 블로', startup: .2, active: .07, recover: .32, reach: 44, low: 46, high: 84, hp: 3, stun: 18, kb: 160, hs: .42, stop: .085, lv: 3, spin: 1, wind: 'sp10 hd-6 a-40/60 b60/60 t20/24 u-20/20', hit: 'sp8 hd-8 a96/0 b-40/40 t30/22 u-28/10 ox4', follow: 'sp2 hd-4 a130/10 b-40/40 t24/20 u-24/12 ox4', sfx: 'punch2' },
  capoeira: { name: '풍차 발차기', startup: .2, active: .1, recover: .32, reach: 50, low: 10, high: 78, hp: 3.2, stun: 19, kb: 170, up: 70, hs: .44, stop: .08, lv: 3, spin: 1, wind: 'sp50 hd-10 a30/60 b40/60 t60/90 u20/70', hit: 'r-90 sp-10 hd0 a160/10 b120/20 t96/4 u40/30', follow: 'r-70 sp-10 hd0 a160/10 b120/20 t80/10 u30/40', sfx: 'kick2' },
  sumoPush: { name: '밀어치기', step: 95, startup: .12, active: .07, recover: .2, reach: 40, low: 36, high: 78, hp: 1.7, stun: 11.5, kb: 70, hs: .28, stop: .05, lv: 1, hand: 'open', wind: 'sp10 hd-6 a10/120 b70/40 t26/30 u-24/26', hit: 'sp20 hd-10 a88/4 b20/110 t34/30 u-28/22 ox5', sfx: 'punch1' },
  // running
  lariat: { name: '래리어트', startup: .09, active: .18, recover: .34, reach: 40, low: 50, high: 86, hp: 4.4, stun: 24, kb: 230, up: 150, hs: .6, stop: .11, lv: 4, run: 1, carry: .9, wind: 'sp6 hd-4 a30/20 b50/60 t40/40 u-30/30', hit: 'sp16 hd-8 a96/4 b-40/60 t46/20 u-40/30', follow: 'sp26 hd-12 a120/10 b-30/60 t50/24 u-40/20', sfx: 'punch3' },
  shoulder: { name: '숄더 태클', startup: .07, active: .2, recover: .34, reach: 32, low: 30, high: 76, hp: 4, stun: 22, kb: 300, up: 110, hs: .55, stop: .1, lv: 4, run: 1, carry: 1, armor: 1, wind: 'sp30 hd-16 a30/100 b30/90 t40/40 u-30/30', hit: 'sp46 hd-32 a34/116 b24/90 t56/44 u-42/20', sfx: 'punch3' },
  bigboot: { name: '빅 부츠', startup: .1, active: .14, recover: .38, reach: 48, low: 40, high: 84, hp: 4.6, stun: 25, kb: 220, up: 140, hs: .6, stop: .11, lv: 4, run: 1, carry: .6, wind: 'sp-2 hd-2 a20/60 b50/60 t80/90 u-10/20', hit: 'sp-30 hd14 a-40/30 b20/60 t108/4 u-16/10', sfx: 'kick2' },
  slideKick: { name: '슬라이딩', startup: .07, active: .24, recover: .3, reach: 44, low: 0, high: 34, hp: 3.2, stun: 18, kb: 120, up: 160, hs: .5, stop: .08, lv: 4, run: 1, carry: 1.1, lowHit: 1, wind: 'sp10 hd-6 a30/60 b40/60 t50/60 u10/50', hit: 'r-66 sp16 hd20 a-30/20 b40/60 t64/4 u30/70', sfx: 'kick1' },
  bodyBlock: { name: '몸통 박치기', startup: .08, active: .22, recover: .42, reach: 34, low: 10, high: 78, hp: 4.8, stun: 26, kb: 340, up: 120, hs: .6, stop: .12, lv: 4, run: 1, carry: 1, armor: 2, wind: 'sp10 hd-6 a40/60 b50/60 t40/40 u-30/30', hit: 'sp-10 hd-10 a70/60 b80/50 t40/30 u-40/20', sfx: 'belly' },
  flyKnee: { name: '플라잉 니', startup: .09, active: .2, recover: .34, reach: 36, low: 24, high: 80, hp: 4.2, stun: 23, kb: 200, up: 130, hs: .56, stop: .1, lv: 4, run: 1, carry: 1.05, hop: 150, wind: 'sp20 hd-8 a50/60 b60/50 t50/70 u0/40', hit: 'sp-4 hd-8 a20/60 b30/60 t104/122 u-20/50 lift2', sfx: 'kick2' },
  // air
  dropkick: { name: '드롭킥', startup: .07, active: .5, recover: .46, reach: 44, low: -6, high: 52, hp: 4, stun: 23, kb: 250, up: 120, hs: .55, stop: .1, lv: 4, air: 1, push: 120, wind: 'sp30 hd0 a40/60 b50/60 t100/110 u96/110', hit: 'r-78 sp14 hd24 a34/40 b60/40 t78/4 u84/10', sfx: 'kick2', fallBack: 1 },
  // 로프에 걸린 상대에게 달려들며 J (2026-12-03): over the top rope (in a cage, a strong hit and no more)
  ropeDropkick: { name: '로프 드롭킥', startup: .07, active: .5, recover: .46, reach: 48, low: -6, high: 58, hp: 9, stun: 20, kb: 300, up: 170, hs: .55, stop: .14, lv: 4, air: 1, push: 120, overRope: 1, wind: 'sp30 hd0 a40/60 b50/60 t100/110 u96/110', hit: 'r-78 sp14 hd24 a34/40 b60/40 t78/4 u84/10', sfx: 'kick2', fallBack: 1 },
  // 보조 기술 flights (2026-12-03): no damage of their own; touching a foe on their feet starts the move named in auxGrab.
  // A miss lands hard (crash: half again the recovery of a missed strike; face down or on the back).
  // 반동 작살 (2026-12-04): the run goes on for load s with the shoulder dropping, then the body goes low and flat (launch: [vx, vy])
  ropeSpear: { name: '반동 작살', startup: .08, active: .34, recover: .8, reach: 46, low: 0, high: 66, hp: 0, stun: 0, kb: 0, up: 0, hs: .3, stop: .06, lv: 4, air: 1, crash: 1, auxGrab: 'ropeSpearMove', fallFront: 1, load: .08, launch: [600, 125], wind: 'sp64 hd-16 a72/60 b46/50 t84/100 u-22/40', hit: 'r74 sp16 hd-26 a104/104 b8/8 t-14/-6 u10/8 lift8', sfx: 'whoosh' },
  cutterLeap: { name: '역습 커터', startup: .08, active: .22, recover: .7, reach: 70, low: -8, high: 92, hp: 0, stun: 0, kb: 0, up: 0, hs: .3, stop: .06, lv: 3, air: 1, crash: 1, auxGrab: 'cutterCounterMove', fallBack: 1, wind: 'sp22 hd-10 a60/40 b60/40 t44/54 u-10/24', hit: 'r-24 sp-8 hd-12 a156/64 b36/30 t24/34 u12/24 lift10', sfx: 'whoosh' },
  wavePopLeap: { name: '파도 굴리기', startup: .03, active: .62, recover: .7, reach: 44, low: 6, high: 104, hp: 0, stun: 0, kb: 0, up: 0, hs: .3, stop: .06, lv: 3, air: 1, crash: 1, auxGrab: 'wavePopMove', beatsGuard: 1, fallFront: 1, wind: 'sp30 hd0 a96/60 b40/40 t60/64 u-20/24', hit: 'r36 sp28 hd-10 a124/124 b20/20 t34/34 u44/44', sfx: 'whoosh' },
  flyingElbow: { name: '플라잉 엘보', startup: .08, active: .5, recover: .4, reach: 34, low: -10, high: 60, hp: 3.8, stun: 21, kb: 150, up: 40, hs: .5, stop: .1, lv: 3, air: 1, push: 80, ground: 1, wind: 'sp-14 hd-6 a150/90 b40/50 t30/50 u-10/60', hit: 'r34 sp16 hd-10 a96/120 b120/20 t0/40 u-30/30', sfx: 'punch3' },
  crossbody: { name: '크로스보디', startup: .08, active: .5, recover: .5, reach: 36, low: -16, high: 46, hp: 4.2, stun: 24, kb: 120, up: 60, hs: .6, stop: .1, lv: 4, air: 1, push: 150, ground: 1, wind: 'sp10 hd-6 a120/30 b130/30 t40/50 u20/60', hit: 'r84 sp-8 hd-20 a150/10 b156/10 t-6/20 u6/40', sfx: 'belly', fallFront: 1 },
  axeKick: { name: '공중 뒤꿈치찍기', startup: .1, active: .4, recover: .28, reach: 40, low: -14, high: 60, hp: 3.6, stun: 20, kb: 90, hs: .5, stop: .09, lv: 3, air: 1, push: 60, ground: 1, wind: 'sp-10 hd-6 a30/60 b60/60 t130/10 u-10/50', hit: 'sp24 hd-6 a-20/50 b20/60 t60/2 u-16/50', sfx: 'kick2' },
  buttDrop: { name: '엉덩이 찍기', startup: .09, active: .6, recover: .5, reach: 30, low: -14, high: 40, hp: 5, stun: 24, kb: 100, up: 40, hs: .6, stop: .12, lv: 4, air: 1, push: 20, ground: 1, quake: 70, wind: 'sp10 hd-6 a60/60 b70/60 t70/60 u66/60', hit: 'sp-6 hd-6 a100/20 b110/20 t96/30 u100/36', sfx: 'belly', fallSit: 1 },
  // from the top turnbuckle
  // the corner dives, each its own (2026-12-03, second list; combat/Dives.js): the flags and the desc for the Tab page
  diveElbow: { name: '다이빙 엘보', steer: 520, missRec: .8, desc: '날아가는 동안 A/D로 방향을 바꾼다. 빗나가도 빨리 일어난다.', startup: .1, active: 1.2, recover: .5, reach: 34, low: -20, high: 40, hp: 9, stun: 30, kb: 80, up: 70, hs: .7, stop: .13, lv: 4, air: 1, dive: 1, ground: 1, wind: 'sp-14 hd-8 a160/60 b150/40 t30/40 u0/50', hit: 'r70 sp-10 hd0 a96/124 b150/20 t0/20 u-20/30', sfx: 'punch3', fallFront: 1 },
  diveSplash: { name: '바디 스플래시', wide: 24, weightHp: 1, missRec: 2.4, desc: '넓게 덮쳐 나란히 누운 여럿을 함께 맞힌다. 무거울수록 세다. 빗나가면 오래 쓰러진다.', startup: .1, active: 1.2, recover: .62, reach: 40, low: -20, high: 36, hp: 10, stun: 32, kb: 60, up: 70, hs: .7, stop: .14, lv: 4, air: 1, dive: 1, ground: 1, wind: 'sp20 hd-10 a60/60 b66/60 t60/90 u50/90', hit: 'r88 sp-10 hd-26 a150/10 b156/10 t-10/14 u0/24', sfx: 'belly', fallFront: 1 },
  diveMoon: { name: '문설트', track: 600, pinFollow: 1.25, desc: '굴러 피하는 상대를 넓게 쫓아간다. 맞히면 그대로 강한 핀(링 안, 핀이 되는 경기).', startup: .1, active: 1.3, recover: .5, reach: 38, low: -20, high: 40, hp: 11, stun: 32, kb: 60, up: 80, hs: .7, stop: .14, lv: 4, air: 1, dive: 1, ground: 1, flip: -450, wind: 'sp-20 hd-14 a160/20 b160/20 t40/60 u30/60', hit: 'r-90 sp-10 hd-20 a150/20 b150/20 t0/30 u10/30', sfx: 'belly', fallFront: 1 },
  diveHead: { name: '다이빙 헤드벗', selfHp: .05, desc: '기절 수치가 다이브 중 가장 크다. 대신 자신도 체력을 조금 잃는다(빗나가면 더).', startup: .1, active: 1.2, recover: .7, reach: 34, low: -20, high: 40, hp: 11, stun: 46, kb: 60, up: 50, hs: .7, stop: .15, lv: 4, air: 1, dive: 1, ground: 1, wind: 'sp30 hd-10 a-20/60 b-10/60 t60/90 u50/90', hit: 'r100 sp6 hd10 a-10/20 b-4/20 t0/10 u6/16', sfx: 'punch3', fallFront: 1 },
  diveQuake: { name: '낙하 방석', desc: '떨어지는 충격이 주위로 퍼져, 빗나가도 가까운 상대가 흔들린다.', startup: .12, active: 1.2, recover: .8, reach: 42, low: -20, high: 40, hp: 13, stun: 40, kb: 100, up: 120, hs: .8, stop: .18, lv: 4, air: 1, dive: 1, ground: 1, quake: 110, wind: 'sp0 hd-10 a150/20 b156/20 t60/90 u50/90', hit: 'sp-6 hd-6 a120/10 b126/10 t96/20 u100/26', sfx: 'belly', fallSit: 1 },
  diveKick: { name: '다이빙 킥', rising: 1.6, desc: '일어나는 상대에게 맞히면 크게 들어간다.', startup: .1, active: 1.2, recover: .5, reach: 42, low: -14, high: 50, hp: 9, stun: 30, kb: 260, up: 100, hs: .7, stop: .13, lv: 4, air: 1, dive: 1, ground: 1, wind: 'sp30 hd0 a40/60 b50/60 t100/110 u96/110', hit: 'r-50 sp10 hd14 a-20/40 b60/40 t96/2 u30/80', sfx: 'kick2', fallBack: 1 },
  // against a downed body
  // from the top of the corner onto a standing foe (topStand); a perfectly timed guard parries them
  missileDropkick: { name: '미사일 드롭킥', fast: 1, toRopes: 330, desc: '가장 빠르고 멀리 난다. 맞은 상대는 반대편 로프로 날아갔다 튕겨 돌아온다: 그때 K로 받아친다.', startup: .08, active: 1.1, recover: .5, reach: 40, low: 8, high: 74, hp: 9, stun: 36, kb: 300, up: 120, hs: .6, stop: .14, lv: 4, air: 1, dive: 1, topStand: 1, wind: 'sp-8 hd-6 a110/40 b100/40 t50/30 u40/30', hit: 'r-70 sp-24 hd-10 a150/20 b140/20 t100/4 u96/8', sfx: 'kick2', fallBack: 1 },
  topCrossbody: { name: '플라잉 크로스바디', floorDown: 1.6, pinFollow: 1, heavyCatch: 1.5, desc: '덮쳐서 둘 다 쓰러지고 곧바로 짧은 핀. 몸무게가 1.5배 넘는 상대는 받아서 메친다.', startup: .08, active: 1.1, recover: .55, reach: 44, low: 0, high: 72, hp: 10, stun: 40, kb: 210, up: 90, hs: .7, stop: .15, lv: 4, air: 1, dive: 1, topStand: 1, wind: 'sp-10 hd-6 a150/30 b140/30 t40/40 u30/40', hit: 'r-84 sp0 hd-6 a90/20 b100/20 t20/10 u14/10', sfx: 'belly', fallFront: 1 },
  stomp: { name: '짓밟기', startup: .24, active: .07, recover: .26, reach: 34, low: -8, high: 30, hp: 1.8, stun: 0, kb: 0, hs: .2, stop: .06, lv: 1, ground: 1, floorOnly: 1, clip: 'stomp', sfx: 'kick1' },
  elbowdrop: { name: '엘보 드롭', startup: .42, active: .08, recover: .42, reach: 38, low: -8, high: 30, hp: 3.6, stun: 0, kb: 0, hs: .25, stop: .09, lv: 2, ground: 1, floorOnly: 1, clip: 'elbowdrop', sfx: 'belly' },
};
for (const id in ATTACKS) ATTACKS[id].id = id;
