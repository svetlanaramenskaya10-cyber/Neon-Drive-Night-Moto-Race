import { TrafficVehicle } from '../types';
import { evalRoadElevationAt } from '../roadCurve';
import {
  BuiltRaceTrack,
  getRaceDifficultyProfile,
  getRaceStageById,
  NightMotoRaceProgress,
  projectPointOntoTrack,
  RACE_RIVALS,
  RaceDifficulty,
  RaceRivalSpec,
  RaceStageId,
  sampleTrackAtS,
} from './nightMotoRaceTracks';

/* ============================================================================
 * MIDNIGHT GP — RACE SIMULATION ENGINE (COUNTDOWN, 6 AI RIVALS, CHECKPOINTS, PRIZES)
 * ============================================================================ */

export type RacePhase = 'countdown' | 'racing' | 'finished';

export interface RaceRivalRuntime {
  spec: RaceRivalSpec;
  splineS: number;
  hasStartedLap1: boolean;
  lap: number; // 1..totalLaps
  finished: boolean;
  finishTimeSec: number | null;
  progressMeters: number;
  lateralOffset: number;
  targetLateralOffset: number;
  speedKmh: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  yaw: number;
  leanAngle: number;
  isBoosting: boolean;
  sampleHintIdx: number;
  weavePhase: number;
  bumpVelX: number;
  bumpVelZ: number;
}

export interface RaceStandingRow {
  id: string;
  isPlayer: boolean;
  number: string;
  name: string;
  nickname: string;
  bodyHex: string;
  neonHex: string;
  lap: number;
  progressMeters: number;
  gapMeters: number;
  rank: number; // 1..7
  finished: boolean;
  finishTimeSec: number | null;
}

export interface ActiveMotoRaceState {
  stageId: RaceStageId;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  difficulty: RaceDifficulty;
  title: string;
  subtitle: string;
  trajectoryTag: string;
  accentHex: string;
  totalLaps: number;
  phase: RacePhase;
  countdownSec: number;
  countdownGoBannerSec: number;
  elapsedRaceSec: number;
  currentLap: number;
  lapStartTimeSec: number;
  bestLapSec: number | null;
  nextCheckpointIndex: number;
  checkpointsPassedInLap: number;
  hasStartedLap1: boolean;
  playerSplineS: number;
  playerSampleHintIdx: number;
  playerLateralOffset: number;
  playerProgressMeters: number;
  wrongWayWarning: boolean;
  offTrackWarning: boolean;
  playerFinished: boolean;
  playerFinishTimeSec: number | null;
  playerRank: number; // 1..7
  lastPlayerRankForOvertake: number;
  standings: RaceStandingRow[];
  overtakesCount: number;
  crashesCount: number;
  boostPadsHit: number;
  usedBoostPadKeys: Set<string>;
  rivals: RaceRivalRuntime[];
  lastCountdownBeepTick: number;
  gridSpawnPlayerX: number;
  gridSpawnPlayerY: number;
  gridSpawnPlayerZ: number;
  gridSpawnPlayerYaw: number;
}

export interface RaceStepEvents {
  countdownTickBeep: boolean;
  raceGoTriggered: boolean;
  checkpointPassed: boolean;
  lapCompleted: number | null; // new lap number or null
  boostPadTriggered: boolean;
  rivalBumpIntensity: number; // 0..1
  raceFinished: boolean;
}

export interface RaceResultSummary {
  stageId: RaceStageId;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  difficulty: RaceDifficulty;
  stageTitle: string;
  accentHex: string;
  playerRank: number; // 1..7
  isPodium: boolean;
  isWin: boolean;
  totalTimeSec: number;
  bestLapSec: number | null;
  isNewRecord: boolean;
  placePrizeUsd: number;
  overtakeBonusUsd: number;
  cleanRaceBonusUsd: number;
  recordBonusUsd: number;
  totalPrizeUsd: number;
  xpEarned: number;
  reputationDelta: number;
  unlockedNextStageNumber: number | null;
  overtakesCount: number;
  crashesCount: number;
  boostPadsHit: number;
  standings: RaceStandingRow[];
}

// Staggered 7-rider starting grid: P1-P3 slightly ahead, Player on P4 (12m, center), P5-P7 behind
const PLAYER_GRID_BACK_M = 12.0;

// Maps RACE_RIVALS[0..5] (from #12 rookie to #99 champion) onto staggered grid positions
const GRID_SLOTS_FOR_RIVAL_INDEX: ReadonlyArray<{ backM: number; latM: number }> = [
  { backM: 18.8, latM: 2.8 },  // idx 0 (#12) -> P7
  { backM: 18.0, latM: -2.8 }, // idx 1 (#88) -> P6
  { backM: 13.8, latM: 3.0 },  // idx 2 (#24) -> P5
  { backM: 10.2, latM: -3.0 }, // idx 3 (#07) -> P3
  { backM: 6.2, latM: 2.8 },   // idx 4 (#51) -> P2
  { backM: 5.5, latM: -2.8 },  // idx 5 (#99) -> P1
];

/** Deterministic thinning filter so ~50-60% of city traffic stays hidden during a race */
export function isTrafficSlotActiveInRace(
  trafficIndex: number,
  difficulty: RaceDifficulty
): boolean {
  const profile = getRaceDifficultyProfile(difficulty);
  const keepPct = Math.round(profile.trafficKeepRatio * 100);
  return ((trafficIndex * 7) % 100) < keepPct;
}

export function createInitialRaceSession(
  stageId: RaceStageId,
  track: BuiltRaceTrack,
  difficulty: RaceDifficulty = 'easy'
): ActiveMotoRaceState {
  const spec = getRaceStageById(stageId);
  const totalLen = track.totalLengthM;

  // Player starts on Grid Slot P4 (center lane, 12m behind Start/Finish Arch — right in the pack!)
  const playerStartS = totalLen - PLAYER_GRID_BACK_M;
  const playerSmp = sampleTrackAtS(track.samples, totalLen, playerStartS);
  const playerYaw = Math.atan2(-playerSmp.tx, -playerSmp.tz);

  // Place 6 distinct colored rivals around the player (3 ahead P1-P3, 3 behind P5-P7)
  const rivals: RaceRivalRuntime[] = RACE_RIVALS.map((rivalSpec, idx) => {
    const slot = GRID_SLOTS_FOR_RIVAL_INDEX[idx] ?? { backM: 6 + idx * 3, latM: 0 };
    const s = totalLen - slot.backM;
    const smp = sampleTrackAtS(track.samples, totalLen, s);
    const rightX = -smp.tz;
    const rightZ = smp.tx;
    const wx = smp.x + rightX * slot.latM;
    const wz = smp.z + rightZ * slot.latM;
    const wy = evalRoadElevationAt(wx, wz);
    const yaw = Math.atan2(-smp.tx, -smp.tz);

    return {
      spec: rivalSpec,
      splineS: s,
      hasStartedLap1: false,
      lap: 1,
      finished: false,
      finishTimeSec: null,
      progressMeters: -slot.backM,
      lateralOffset: slot.latM,
      targetLateralOffset: slot.latM,
      speedKmh: 0,
      worldX: wx,
      worldY: wy,
      worldZ: wz,
      yaw,
      leanAngle: 0,
      isBoosting: false,
      sampleHintIdx: Math.max(0, Math.floor((s / totalLen) * track.samples.length)),
      weavePhase: idx * 1.15,
      bumpVelX: 0,
      bumpVelZ: 0,
    };
  });

  const initialRows = buildSortedStandings(rivals, {
    lap: 1,
    progressMeters: -PLAYER_GRID_BACK_M,
    finished: false,
    finishTimeSec: null,
  });
  const initialPlayerRank = initialRows.find((r) => r.isPlayer)?.rank ?? 4;

  return {
    stageId: spec.id,
    stageNumber: spec.stageNumber,
    difficulty,
    title: spec.title,
    subtitle: spec.subtitle,
    trajectoryTag: spec.trajectoryTag,
    accentHex: spec.accentHex,
    totalLaps: spec.laps,
    phase: 'countdown',
    countdownSec: 3.6,
    countdownGoBannerSec: 0,
    elapsedRaceSec: 0,
    currentLap: 1,
    lapStartTimeSec: 0,
    bestLapSec: null,
    nextCheckpointIndex: 0,
    checkpointsPassedInLap: 0,
    hasStartedLap1: false,
    playerSplineS: playerStartS,
    playerSampleHintIdx: Math.max(0, Math.floor((playerStartS / totalLen) * track.samples.length)),
    playerLateralOffset: 0,
    playerProgressMeters: -PLAYER_GRID_BACK_M,
    wrongWayWarning: false,
    offTrackWarning: false,
    playerFinished: false,
    playerFinishTimeSec: null,
    playerRank: initialPlayerRank,
    lastPlayerRankForOvertake: initialPlayerRank,
    standings: initialRows,
    overtakesCount: 0,
    crashesCount: 0,
    boostPadsHit: 0,
    usedBoostPadKeys: new Set<string>(),
    rivals,
    lastCountdownBeepTick: 4,
    gridSpawnPlayerX: playerSmp.x,
    gridSpawnPlayerY: playerSmp.y,
    gridSpawnPlayerZ: playerSmp.z,
    gridSpawnPlayerYaw: playerYaw,
  };
}

function buildSortedStandings(
  rivals: RaceRivalRuntime[],
  player: {
    lap: number;
    progressMeters: number;
    finished: boolean;
    finishTimeSec: number | null;
  }
): RaceStandingRow[] {
  const rows: RaceStandingRow[] = [
    {
      id: 'player',
      isPlayer: true,
      number: '01',
      name: 'ВЫ (ПИЛОТ)',
      nickname: 'Midnight Rider',
      bodyHex: '#38bdf8',
      neonHex: '#22d3ee',
      lap: player.lap,
      progressMeters: player.progressMeters,
      gapMeters: 0,
      rank: 1,
      finished: player.finished,
      finishTimeSec: player.finishTimeSec,
    },
    ...rivals.map((r) => ({
      id: r.spec.id,
      isPlayer: false,
      number: r.spec.number,
      name: r.spec.riderName,
      nickname: r.spec.nickname,
      bodyHex: r.spec.bodyHex,
      neonHex: r.spec.neonHex,
      lap: r.lap,
      progressMeters: r.progressMeters,
      gapMeters: 0,
      rank: 1,
      finished: r.finished,
      finishTimeSec: r.finishTimeSec,
    })),
  ];

  rows.sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTimeSec ?? 9999) - (b.finishTimeSec ?? 9999);
    }
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.progressMeters - a.progressMeters;
  });

  const leaderProg = rows[0]?.progressMeters ?? 0;
  for (let i = 0; i < rows.length; i++) {
    rows[i].rank = i + 1;
    rows[i].gapMeters = Math.max(0, Math.round(leaderProg - rows[i].progressMeters));
  }
  return rows;
}

export interface StepRaceInput {
  dt: number;
  track: BuiltRaceTrack;
  playerWorldX: number;
  playerWorldZ: number;
  playerHeadingYaw: number;
  playerSpeedKmh: number;
  traffic: TrafficVehicle[];
}

export function stepRaceSimulation(
  state: ActiveMotoRaceState,
  input: StepRaceInput
): RaceStepEvents {
  const events: RaceStepEvents = {
    countdownTickBeep: false,
    raceGoTriggered: false,
    checkpointPassed: false,
    lapCompleted: null,
    boostPadTriggered: false,
    rivalBumpIntensity: 0,
    raceFinished: false,
  };

  const dt = Math.min(0.05, Math.max(0.001, input.dt));
  const { track } = input;
  const totalLen = track.totalLengthM;
  const spec = track.spec;

  if (state.phase === 'finished') {
    return events;
  }

  // 1. Countdown Phase
  if (state.phase === 'countdown') {
    state.countdownSec = Math.max(0, state.countdownSec - dt);
    const wholeLeft = Math.ceil(state.countdownSec);
    if (wholeLeft < state.lastCountdownBeepTick && wholeLeft >= 1 && wholeLeft <= 3) {
      state.lastCountdownBeepTick = wholeLeft;
      events.countdownTickBeep = true;
    }
    if (state.countdownSec <= 0) {
      state.phase = 'racing';
      state.countdownGoBannerSec = 1.45;
      events.raceGoTriggered = true;
    }
    return events;
  }

  // 2. Racing Phase Timers
  state.elapsedRaceSec += dt;
  if (state.countdownGoBannerSec > 0) {
    state.countdownGoBannerSec = Math.max(0, state.countdownGoBannerSec - dt);
  }

  // 3. Project Player onto Track Spline
  const prevPlayerS = state.playerSplineS;
  const proj = projectPointOntoTrack(
    track,
    input.playerWorldX,
    input.playerWorldZ,
    state.playerSampleHintIdx
  );
  state.playerSplineS = proj.splineS;
  state.playerSampleHintIdx = proj.sampleIndex;
  state.playerLateralOffset = proj.lateralOffset;

  // Detect crossing Start Line (s = 0) at start of Lap 1
  if (!state.hasStartedLap1) {
    const wrappedForward =
      prevPlayerS > totalLen * 0.72 && proj.splineS < totalLen * 0.28;
    const nearStartLine =
      Math.hypot(input.playerWorldX - track.startLineX, input.playerWorldZ - track.startLineZ) < 28 &&
      proj.splineS < totalLen * 0.25;
    if (wrappedForward || nearStartLine) {
      state.hasStartedLap1 = true;
      state.currentLap = 1;
      state.nextCheckpointIndex = 0;
    }
  }

  if (!state.hasStartedLap1) {
    state.playerProgressMeters = -(totalLen - proj.splineS);
  } else {
    state.playerProgressMeters = (state.currentLap - 1) * totalLen + proj.splineS;
  }

  // Wrong-way and off-track checks
  const fwdX = -Math.sin(input.playerHeadingYaw);
  const fwdZ = -Math.cos(input.playerHeadingYaw);
  const dotForward = fwdX * proj.tx + fwdZ * proj.tz;
  state.wrongWayWarning = input.playerSpeedKmh > 28 && dotForward < -0.25;
  state.offTrackWarning = Math.sqrt(proj.distSq) > 15.2;

  // 4. Checkpoint & Lap Progression
  const gates = track.checkpoints;
  if (state.hasStartedLap1 && gates.length > 0 && !state.playerFinished) {
    const targetGate = gates[state.nextCheckpointIndex];
    if (targetGate) {
      const distToGate = Math.hypot(
        input.playerWorldX - targetGate.worldX,
        input.playerWorldZ - targetGate.worldZ
      );
      const isFinalStartFinishGate = state.nextCheckpointIndex === gates.length - 1;
      const crossedSpline = isFinalStartFinishGate
        ? prevPlayerS > totalLen * 0.8 && proj.splineS < totalLen * 0.2 && distToGate < 30
        : proj.splineS >= targetGate.splineS - 6 &&
          prevPlayerS < targetGate.splineS + 22 &&
          distToGate < 26;

      if (distToGate <= targetGate.widthM + 3.5 || crossedSpline) {
        events.checkpointPassed = true;
        if (isFinalStartFinishGate) {
          // Completed a full lap!
          const lapTime = state.elapsedRaceSec - state.lapStartTimeSec;
          if (lapTime > 12 && (state.bestLapSec === null || lapTime < state.bestLapSec)) {
            state.bestLapSec = lapTime;
          }
          state.lapStartTimeSec = state.elapsedRaceSec;
          if (state.currentLap >= state.totalLaps) {
            state.playerFinished = true;
            state.playerFinishTimeSec = state.elapsedRaceSec;
            state.phase = 'finished';
            events.raceFinished = true;
          } else {
            state.currentLap += 1;
            state.nextCheckpointIndex = 0;
            state.checkpointsPassedInLap = 0;
            events.lapCompleted = state.currentLap;
          }
        } else {
          state.nextCheckpointIndex += 1;
          state.checkpointsPassedInLap += 1;
        }
      }
    }
  }

  // 5. Road Nitro Boost Pads
  if (!state.playerFinished) {
    for (let i = 0; i < track.boostPads.length; i++) {
      const pad = track.boostPads[i];
      const padKey = `${state.currentLap}_${i}`;
      if (state.usedBoostPadKeys.has(padKey)) continue;
      const dist = Math.hypot(input.playerWorldX - pad.worldX, input.playerWorldZ - pad.worldZ);
      if (dist <= 3.6 && input.playerSpeedKmh > 35) {
        state.usedBoostPadKeys.add(padKey);
        state.boostPadsHit += 1;
        events.boostPadTriggered = true;
      }
    }
  }

  // 6. Step All 6 AI Rivals
  const diffProfile = getRaceDifficultyProfile(state.difficulty);
  for (let rIdx = 0; rIdx < state.rivals.length; rIdx++) {
    const rival = state.rivals[rIdx];
    const smp = sampleTrackAtS(track.samples, totalLen, rival.splineS);
    const lookAheadSmp = sampleTrackAtS(track.samples, totalLen, rival.splineS + 34);

    // Base speed calibrated to chosen difficulty + stage + rival personality
    const absCurv = Math.max(Math.abs(smp.curvature), Math.abs(lookAheadSmp.curvature) * 0.9);
    const cornerSlowFactor = Math.max(
      0.42,
      1.0 - absCurv * (9.5 / rival.spec.cornerAggression)
    );

    // Smooth continuous waiting rubber-band when rivals pull ahead + mild rear catch-up
    const gapToPlayer = rival.progressMeters - state.playerProgressMeters;
    let packPaceMult = 1.0;
    if (gapToPlayer > 22) {
      const waitSpan = Math.max(45, diffProfile.leadWaitThresholdM + 65 - 22);
      const waitT = Math.min(1, (gapToPlayer - 22) / waitSpan);
      const waitEased = waitT * waitT * (3 - 2 * waitT);
      packPaceMult = 1.0 - waitEased * (1.0 - diffProfile.leadWaitMinMult);
    } else if (gapToPlayer < -45) {
      const catchT = Math.min(1, (-gapToPlayer - 45) / 95);
      packPaceMult = 1.0 + catchT * (diffProfile.rearCatchupMaxMult - 1.0);
    }

    const baseStagePace = spec.rivalTargetSpeedKmh * diffProfile.speedScale;

    // Gradual realistic motorcycle launch acceleration from standstill
    const launchT = Math.min(1, state.elapsedRaceSec / diffProfile.launchRampSec);
    const launchEased = launchT * launchT * (3 - 2 * launchT);
    const launchCap =
      launchT < 1
        ? 14 + launchEased * Math.max(70, baseStagePace * rival.spec.basePaceFactor * 1.04)
        : 999;

    let targetKmh = Math.min(
      launchCap,
      baseStagePace * rival.spec.basePaceFactor * cornerSlowFactor * packPaceMult
    );

    // Avoid active urban traffic ahead cleanly (skipping cars hidden during race)
    let avoidLatShift = 0;
    for (let t = 0; t < input.traffic.length; t++) {
      if (!isTrafficSlotActiveInRace(t, state.difficulty)) continue;
      const car = input.traffic[t];
      const dx = car.worldX - rival.worldX;
      const dz = car.worldZ - rival.worldZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > 36 * 36) continue;
      const fwdDot = dx * smp.tx + dz * smp.tz;
      if (fwdDot > 2 && fwdDot < 34) {
        const rightX = -smp.tz;
        const rightZ = smp.tx;
        const carLatDiff = dx * rightX + dz * rightZ;
        if (Math.abs(carLatDiff) < car.halfWidth + 2.4) {
          targetKmh *= 0.62;
          avoidLatShift = carLatDiff >= 0 ? -4.2 : 4.2;
          break;
        }
      }
    }

    // Subtle straightaway boost flares only on Normal/Pro and never while waiting ahead
    rival.isBoosting =
      diffProfile.allowStraightNitro &&
      absCurv < 0.007 &&
      state.elapsedRaceSec > diffProfile.launchRampSec &&
      gapToPlayer < 35;
    if (rival.isBoosting) targetKmh *= diffProfile.straightNitroMult;

    const accelRate = state.elapsedRaceSec < diffProfile.launchRampSec ? 2.1 : 3.0;
    const accelLerp = 1 - Math.exp(-accelRate * dt);
    rival.speedKmh += (targetKmh - rival.speedKmh) * accelLerp;
    const speedMps = rival.speedKmh / 3.6;

    // Advance spline arc length
    const prevRivalS = rival.splineS;
    const rawNewS = prevRivalS + speedMps * dt;
    if (rawNewS >= totalLen) {
      rival.splineS = rawNewS - totalLen;
      if (!rival.hasStartedLap1) {
        rival.hasStartedLap1 = true;
        rival.lap = 1;
      } else {
        rival.lap += 1;
        if (rival.lap > state.totalLaps && !rival.finished) {
          rival.finished = true;
          rival.finishTimeSec = state.elapsedRaceSec;
          rival.lap = state.totalLaps;
        }
      }
    } else {
      rival.splineS = rawNewS;
    }

    // Smooth weave + traffic avoidance lateral offset
    rival.weavePhase += dt * (0.65 + (rIdx % 3) * 0.12);
    const desiredLat = Math.max(
      -7.4,
      Math.min(7.4, rival.spec.laneOffsetM + Math.sin(rival.weavePhase) * 1.45 + avoidLatShift)
    );
    const prevLat = rival.lateralOffset;
    rival.lateralOffset += (desiredLat - rival.lateralOffset) * (1 - Math.exp(-2.8 * dt));
    const latRate = (rival.lateralOffset - prevLat) / dt;

    // Decay bump velocity
    rival.bumpVelX *= Math.exp(-7 * dt);
    rival.bumpVelZ *= Math.exp(-7 * dt);

    const newSmp = sampleTrackAtS(track.samples, totalLen, rival.splineS);
    const rightX = -newSmp.tz;
    const rightZ = newSmp.tx;
    rival.worldX = newSmp.x + rightX * rival.lateralOffset + rival.bumpVelX * dt;
    rival.worldZ = newSmp.z + rightZ * rival.lateralOffset + rival.bumpVelZ * dt;
    rival.worldY = evalRoadElevationAt(rival.worldX, rival.worldZ);
    rival.yaw = Math.atan2(-newSmp.tx, -newSmp.tz);

    const targetLean = Math.max(
      -0.46,
      Math.min(0.46, newSmp.curvature * (rival.speedKmh / 140) * 6.5 - latRate * 0.045)
    );
    rival.leanAngle += (targetLean - rival.leanAngle) * (1 - Math.exp(-6.5 * dt));

    if (rival.finished) {
      rival.progressMeters = state.totalLaps * totalLen + 100 - (rival.finishTimeSec ?? 0);
    } else if (!rival.hasStartedLap1) {
      rival.progressMeters = -(totalLen - rival.splineS);
    } else {
      rival.progressMeters = (rival.lap - 1) * totalLen + rival.splineS;
    }

    // Player <-> Rival light rubbing / bump collision check
    const dxP = input.playerWorldX - rival.worldX;
    const dzP = input.playerWorldZ - rival.worldZ;
    const distP = Math.hypot(dxP, dzP);
    if (distP < 1.85 && distP > 0.001) {
      const nx = dxP / distP;
      const nz = dzP / distP;
      rival.bumpVelX = -nx * 4.5;
      rival.bumpVelZ = -nz * 4.5;
      rival.speedKmh = Math.max(40, rival.speedKmh * 0.9);
      events.rivalBumpIntensity = Math.max(events.rivalBumpIntensity, 0.55);
    }
  }

  // 7. Recompute Live Standings & Overtakes
  const standings = buildSortedStandings(state.rivals, {
    lap: state.currentLap,
    progressMeters: state.playerProgressMeters,
    finished: state.playerFinished,
    finishTimeSec: state.playerFinishTimeSec,
  });
  state.standings = standings;

  const playerRow = standings.find((r) => r.isPlayer);
  const newRank = playerRow?.rank ?? state.playerRank;
  if (state.hasStartedLap1 && state.elapsedRaceSec > 2.5 && newRank < state.lastPlayerRankForOvertake) {
    state.overtakesCount += state.lastPlayerRankForOvertake - newRank;
  }
  state.playerRank = newRank;
  state.lastPlayerRankForOvertake = newRank;

  return events;
}

export function computeRaceResultSummary(
  state: ActiveMotoRaceState,
  prevProgress: NightMotoRaceProgress
): RaceResultSummary {
  const spec = getRaceStageById(state.stageId);
  const rank = Math.max(1, Math.min(7, state.playerRank));
  const totalTimeSec = state.playerFinishTimeSec ?? state.elapsedRaceSec;
  const isPodium = rank <= 3;
  const isWin = rank === 1;

  const placePrizeUsd =
    rank === 1
      ? spec.prizesUsd[0]
      : rank === 2
        ? spec.prizesUsd[1]
        : rank === 3
          ? spec.prizesUsd[2]
          : 110; // Participation payout

  const overtakeBonusUsd = Math.min(10, state.overtakesCount) * spec.overtakeBonusPerPassUsd;
  const cleanRaceBonusUsd = isPodium && state.crashesCount === 0 ? spec.cleanRaceBonusUsd : 0;

  const prevStageRec = prevProgress.stages[spec.id];
  const beatStageTarget = isPodium && totalTimeSec <= spec.targetRecordSec;
  const beatPersonalBest =
    prevStageRec?.bestTotalTimeSec !== null &&
    prevStageRec?.bestTotalTimeSec !== undefined &&
    totalTimeSec < prevStageRec.bestTotalTimeSec;
  const isNewRecord = beatStageTarget || beatPersonalBest;
  const recordBonusUsd = isPodium && beatStageTarget ? spec.recordBonusUsd : 0;

  const totalPrizeUsd =
    placePrizeUsd + overtakeBonusUsd + cleanRaceBonusUsd + recordBonusUsd;

  const xpEarned =
    (rank === 1 ? 180 : rank === 2 ? 130 : rank === 3 ? 95 : 45) +
    state.stageNumber * 25 +
    Math.min(8, state.overtakesCount) * 8;
  const reputationDelta = rank === 1 ? 12 : rank === 2 ? 8 : rank === 3 ? 5 : 2;

  let unlockedNextStageNumber: number | null = null;
  if (
    isPodium &&
    spec.stageNumber < 5 &&
    prevProgress.unlockedStageNumber < spec.stageNumber + 1
  ) {
    unlockedNextStageNumber = spec.stageNumber + 1;
  }

  return {
    stageId: spec.id,
    stageNumber: spec.stageNumber,
    difficulty: state.difficulty,
    stageTitle: spec.title,
    accentHex: spec.accentHex,
    playerRank: rank,
    isPodium,
    isWin,
    totalTimeSec,
    bestLapSec: state.bestLapSec,
    isNewRecord,
    placePrizeUsd,
    overtakeBonusUsd,
    cleanRaceBonusUsd,
    recordBonusUsd,
    totalPrizeUsd,
    xpEarned,
    reputationDelta,
    unlockedNextStageNumber,
    overtakesCount: state.overtakesCount,
    crashesCount: state.crashesCount,
    boostPadsHit: state.boostPadsHit,
    standings: state.standings,
  };
}
