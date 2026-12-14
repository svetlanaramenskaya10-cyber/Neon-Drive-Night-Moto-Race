import {
  CITY_BLOCK_PITCH,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  evalRoadElevationAt,
} from '../roadCurve';

/* ============================================================================
 * MIDNIGHT GP — 5-STAGE NIGHT CHAMPIONSHIP TRACKS, SPLINES & 6 COLORED RIVALS
 * ============================================================================ */

export type RaceStageId =
  | 'stage_1_midtown_snake'
  | 'stage_2_arasaka_chicanes'
  | 'stage_3_harbor_hairpins'
  | 'stage_4_canal_bridge'
  | 'stage_5_grand_finale';

export type RaceDifficulty = 'easy' | 'normal' | 'pro';

export interface RaceDifficultyProfile {
  id: RaceDifficulty;
  label: string;
  shortDesc: string;
  speedScale: number;
  launchRampSec: number;
  leadWaitThresholdM: number;
  leadWaitMinMult: number;
  rearCatchupMaxMult: number;
  allowStraightNitro: boolean;
  straightNitroMult: number;
  trafficKeepRatio: number;
}

export const RACE_DIFFICULTIES: ReadonlyArray<RaceDifficultyProfile> = [
  {
    id: 'easy',
    label: 'Лёгкий',
    shortDesc: 'Комфортный темп, плавный старт соперников и заметное ожидание при отрыве',
    speedScale: 0.72,
    launchRampSec: 5.5,
    leadWaitThresholdM: 45,
    leadWaitMinMult: 0.62,
    rearCatchupMaxMult: 1.02,
    allowStraightNitro: false,
    straightNitroMult: 1.0,
    trafficKeepRatio: 0.4,
  },
  {
    id: 'normal',
    label: 'Норма',
    shortDesc: 'Честный баланс сил, обгоны в поворотах и мягкое ожидание отставшего',
    speedScale: 0.85,
    launchRampSec: 4.5,
    leadWaitThresholdM: 65,
    leadWaitMinMult: 0.74,
    rearCatchupMaxMult: 1.05,
    allowStraightNitro: true,
    straightNitroMult: 1.02,
    trafficKeepRatio: 0.45,
  },
  {
    id: 'pro',
    label: 'Про',
    shortDesc: 'Чемпионский вызов для супербайков с тюнингом в СТО и нитро N2O',
    speedScale: 0.97,
    launchRampSec: 3.6,
    leadWaitThresholdM: 100,
    leadWaitMinMult: 0.84,
    rearCatchupMaxMult: 1.07,
    allowStraightNitro: true,
    straightNitroMult: 1.04,
    trafficKeepRatio: 0.5,
  },
];

export function getRaceDifficultyProfile(
  difficulty?: RaceDifficulty | null
): RaceDifficultyProfile {
  return (
    RACE_DIFFICULTIES.find((d) => d.id === difficulty) ??
    RACE_DIFFICULTIES[0]
  );
}

export interface RaceRivalSpec {
  id: string;
  number: string;
  riderName: string;
  nickname: string;
  teamName: string;
  bodyHex: string;
  neonHex: string;
  suitPrimaryHex?: string;
  suitAccentHex: string;
  helmetShellHex: string;
  helmetAccentHex: string;
  basePaceFactor: number; // relative to stage base km/h
  laneOffsetM: number; // preferred racing line offset
  cornerAggression: number; // 0.85..1.15
}

export interface TrackKerbMarker {
  worldX: number;
  worldY: number;
  worldZ: number;
  yaw: number;
  kind: 'chicane_kerb' | 'hairpin_barrier' | 'median_divider';
  lengthM: number;
}

export interface TrackBoostPad {
  worldX: number;
  worldY: number;
  worldZ: number;
  yaw: number;
  splineS: number;
}

export interface TrackCheckpointNode {
  index: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  yaw: number;
  splineS: number;
  widthM: number;
  isHairpinApex?: boolean;
  isBridgeSection?: boolean;
}

export interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number; // unit tangent X
  tz: number; // unit tangent Z
  s: number; // cumulative arc length (m)
  curvature: number; // signed curvature (~1/radius)
}

export interface BuiltRaceTrack {
  spec: RaceStageSpec;
  samples: SplineSample[];
  totalLengthM: number;
  checkpoints: TrackCheckpointNode[];
  kerbs: TrackKerbMarker[];
  boostPads: TrackBoostPad[];
  mapOutline: Array<{ worldX: number; worldZ: number }>;
  startLineX: number;
  startLineZ: number;
  startLineYaw: number;
}

export interface RaceStageSpec {
  id: RaceStageId;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  storyHook: string;
  trajectoryTag: string;
  districtSummary: string;
  laps: number;
  approxLapKm: number;
  accentHex: string;
  rivalTargetSpeedKmh: number;
  prizesUsd: [number, number, number]; // 1st, 2nd, 3rd place
  overtakeBonusPerPassUsd: number;
  cleanRaceBonusUsd: number;
  recordBonusUsd: number;
  targetRecordSec: number;
  recommendedUpgradeHint: string;
  svgPreviewPath: string;
  buildLegs: () => {
    rawPoints: Array<{ x: number; z: number }>;
    kerbs: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }>;
    boostHints: number[]; // normalized 0..1 progress hints along circuit
  };
}

export interface RaceStageRecord {
  stageId: RaceStageId;
  bestPlace: number | null; // 1..7
  bestTotalTimeSec: number | null;
  bestLapTimeSec: number | null;
  podiums: number;
  wins: number;
}

export interface NightMotoRaceProgress {
  preferredDifficulty: RaceDifficulty;
  unlockedStageNumber: 1 | 2 | 3 | 4 | 5;
  totalRacesEntered: number;
  totalPodiums: number;
  totalWins: number;
  totalPrizeUsd: number;
  stages: Record<RaceStageId, RaceStageRecord>;
}

/** Central Midtown Boulevard Starting Paddock (straight approach just ahead of player spawn) */
export const RACE_PADDOCK_ANCHOR = {
  worldX: 0,
  worldZ: -216,
  headingYaw: 0, // facing North (-Z)
  label: 'Стартовый паддок Midnight GP',
  district: 'Деловой центр · Центральный проспект',
} as const;

export const RACE_RIVALS: ReadonlyArray<RaceRivalSpec> = [
  {
    id: 'rival_cyan',
    number: '12',
    riderName: 'Макс Соколов',
    nickname: 'Вихрь',
    teamName: 'Cyan Pulse Racing',
    bodyHex: '#0284c7',
    neonHex: '#22d3ee',
    suitPrimaryHex: '#1e293b',
    suitAccentHex: '#06b6d4',
    helmetShellHex: '#082f49',
    helmetAccentHex: '#22d3ee',
    basePaceFactor: 0.84,
    laneOffsetM: -3.2,
    cornerAggression: 0.92,
  },
  {
    id: 'rival_emerald',
    number: '88',
    riderName: 'Илья Морозов',
    nickname: 'Изумруд',
    teamName: 'Emerald Apex Squad',
    bodyHex: '#059669',
    neonHex: '#34d399',
    suitPrimaryHex: '#182420',
    suitAccentHex: '#10b981',
    helmetShellHex: '#022c22',
    helmetAccentHex: '#6ee7b7',
    basePaceFactor: 0.89,
    laneOffsetM: 3.1,
    cornerAggression: 0.95,
  },
  {
    id: 'rival_gold',
    number: '24',
    riderName: 'Денис Орлов',
    nickname: 'Золотой Импульс',
    teamName: 'Solaris Moto',
    bodyHex: '#d97706',
    neonHex: '#fbbf24',
    suitPrimaryHex: '#292018',
    suitAccentHex: '#f59e0b',
    helmetShellHex: '#451a03',
    helmetAccentHex: '#fde047',
    basePaceFactor: 0.93,
    laneOffsetM: -1.6,
    cornerAggression: 0.98,
  },
  {
    id: 'rival_red',
    number: '07',
    riderName: 'Артём Волков',
    nickname: 'Алый Шторм',
    teamName: 'Crimson Factory GP',
    bodyHex: '#dc2626',
    neonHex: '#f87171',
    suitPrimaryHex: '#261419',
    suitAccentHex: '#ef4444',
    helmetShellHex: '#450a0a',
    helmetAccentHex: '#fb7185',
    basePaceFactor: 0.97,
    laneOffsetM: 2.0,
    cornerAggression: 1.01,
  },
  {
    id: 'rival_violet',
    number: '51',
    riderName: 'Кирилл Лебедев',
    nickname: 'Фантом',
    teamName: 'Violet Phantom Endurance',
    bodyHex: '#7c3aed',
    neonHex: '#c084fc',
    suitPrimaryHex: '#1e1630',
    suitAccentHex: '#a855f7',
    helmetShellHex: '#2e1065',
    helmetAccentHex: '#e879f9',
    basePaceFactor: 1.01,
    laneOffsetM: -2.4,
    cornerAggression: 1.04,
  },
  {
    id: 'rival_titanium',
    number: '99',
    riderName: 'Виктор Громов',
    nickname: 'Белый Призрак',
    teamName: 'Titanium Crown Champions',
    bodyHex: '#cbd5e1',
    neonHex: '#fb7185',
    suitPrimaryHex: '#334155',
    suitAccentHex: '#fb7185',
    helmetShellHex: '#dce4ee',
    helmetAccentHex: '#f43f5e',
    basePaceFactor: 1.05,
    laneOffsetM: 1.4,
    cornerAggression: 1.07,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Generates points along an N-S avenue `ix` from `zStart` to `zEnd` following road curvature,
 * optionally overlaying smooth serpentine S-curves or sharp chicane offsets with kerbs.
 */
function sampleNsLeg(
  ix: number,
  zStart: number,
  zEnd: number,
  opts?: {
    waveType?: 'none' | 'serpentine' | 'chicane';
    waveAmp?: number;
    baseLaneOffset?: number;
    stepM?: number;
    kerbsOut?: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }>;
  }
): Array<{ x: number; z: number }> {
  const stepM = opts?.stepM ?? 14;
  const dist = Math.abs(zEnd - zStart);
  const count = Math.max(4, Math.round(dist / stepM));
  const dirZ = zEnd >= zStart ? 1 : -1;
  const pts: Array<{ x: number; z: number }> = [];
  const waveType = opts?.waveType ?? 'none';
  const amp = opts?.waveAmp ?? 4.8;
  const baseOffset = opts?.baseLaneOffset ?? 0;

  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const z = lerp(zStart, zEnd, u);
    const road = evalNsRoadAtZ(ix, z);
    let lat = baseOffset;
    if (waveType === 'serpentine' && u > 0.12 && u < 0.88) {
      const tu = (u - 0.12) / 0.76;
      const env = Math.sin(Math.PI * tu) ** 2;
      lat += amp * Math.sin(Math.PI * 2 * tu) * env;
    } else if (waveType === 'chicane' && u > 0.15 && u < 0.85) {
      const tu = (u - 0.15) / 0.7;
      const env = Math.sin(Math.PI * tu) ** 2;
      lat += amp * Math.sin(Math.PI * 3 * tu) * env;
    }
    const clampedLat = Math.max(-7.8, Math.min(7.8, lat));
    pts.push({ x: road.centerX + clampedLat, z });

    if (
      opts?.kerbsOut &&
      waveType !== 'none' &&
      i > 2 &&
      i < count - 2 &&
      i % 3 === 0
    ) {
      const dev = clampedLat - baseOffset;
      if (Math.abs(dev) > 2.2) {
        const kerbSide = dev > 0 ? -1 : 1;
        opts.kerbsOut.push({
          x: road.centerX + clampedLat + kerbSide * 4.4,
          z,
          yaw: dirZ < 0 ? 0 : Math.PI,
          kind: 'chicane_kerb',
          lengthM: 8.5,
        });
      }
    }
  }
  return pts;
}

/**
 * Generates points along an E-W avenue `iz` from `xStart` to `xEnd` following road curvature,
 * with optional serpentine / chicane waves and lateral kerbs.
 */
function sampleEwLeg(
  iz: number,
  xStart: number,
  xEnd: number,
  opts?: {
    waveType?: 'none' | 'serpentine' | 'chicane';
    waveAmp?: number;
    baseLaneOffset?: number;
    stepM?: number;
    kerbsOut?: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }>;
  }
): Array<{ x: number; z: number }> {
  const stepM = opts?.stepM ?? 14;
  const dist = Math.abs(xEnd - xStart);
  const count = Math.max(4, Math.round(dist / stepM));
  const dirX = xEnd >= xStart ? 1 : -1;
  const pts: Array<{ x: number; z: number }> = [];
  const waveType = opts?.waveType ?? 'none';
  const amp = opts?.waveAmp ?? 4.8;
  const baseOffset = opts?.baseLaneOffset ?? 0;

  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const x = lerp(xStart, xEnd, u);
    const road = evalEwRoadAtX(iz, x);
    let lat = baseOffset;
    if (waveType === 'serpentine' && u > 0.12 && u < 0.88) {
      const tu = (u - 0.12) / 0.76;
      const env = Math.sin(Math.PI * tu) ** 2;
      lat += amp * Math.sin(Math.PI * 2 * tu) * env;
    } else if (waveType === 'chicane' && u > 0.15 && u < 0.85) {
      const tu = (u - 0.15) / 0.7;
      const env = Math.sin(Math.PI * tu) ** 2;
      lat += amp * Math.sin(Math.PI * 3 * tu) * env;
    }
    const clampedLat = Math.max(-7.8, Math.min(7.8, lat));
    pts.push({ x, z: road.centerZ + clampedLat });

    if (
      opts?.kerbsOut &&
      waveType !== 'none' &&
      i > 2 &&
      i < count - 2 &&
      i % 3 === 0
    ) {
      const dev = clampedLat - baseOffset;
      if (Math.abs(dev) > 2.2) {
        const kerbSide = dev > 0 ? -1 : 1;
        opts.kerbsOut.push({
          x,
          z: road.centerZ + clampedLat + kerbSide * 4.4,
          yaw: dirX > 0 ? -Math.PI / 2 : Math.PI / 2,
          kind: 'chicane_kerb',
          lengthM: 8.5,
        });
      }
    }
  }
  return pts;
}

/** Smooth 90-degree racing corner arc at intersection (cx, cz) */
function sampleCornerArc(
  cx: number,
  cz: number,
  inDirX: number,
  inDirZ: number,
  outDirX: number,
  outDirZ: number,
  radius = 16
): Array<{ x: number; z: number }> {
  const pStart = { x: cx - inDirX * radius, z: cz - inDirZ * radius };
  const pEnd = { x: cx + outDirX * radius, z: cz + outDirZ * radius };
  const pts: Array<{ x: number; z: number }> = [];
  const steps = 6;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const omt = 1 - t;
    // Quadratic Bezier through exact intersection apex
    pts.push({
      x: omt * omt * pStart.x + 2 * omt * t * cx + t * t * pEnd.x,
      z: omt * omt * pStart.z + 2 * omt * t * cz + t * t * pEnd.z,
    });
  }
  return pts;
}

/** 180-degree Hairpin U-Turn inside an intersection plaza (stays strictly within ±14m asphalt) */
function sampleHairpinLoop(
  cx: number,
  cz: number,
  approachDirX: number,
  approachDirZ: number,
  loopSign: -1 | 1, // +1 turns clockwise/right, -1 turns counter-clockwise/left
  radius = 7.6,
  kerbsOut?: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }>
): Array<{ x: number; z: number }> {
  // Perpendicular to approach direction
  const rightX = -approachDirZ;
  const rightZ = approachDirX;
  const pts: Array<{ x: number; z: number }> = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI; // 0 (in-lane) -> pi (return-lane)
    // Center of U-turn sits at cx, cz; circle sweeps forward by sin(theta)*radius*1.25
    const forwardPush = Math.sin(theta) * radius * 1.3;
    const latOffset = -loopSign * Math.cos(theta) * radius;
    const px = cx + approachDirX * forwardPush + rightX * latOffset;
    const pz = cz + approachDirZ * forwardPush + rightZ * latOffset;
    pts.push({ x: px, z: pz });

    if (kerbsOut && (i === 3 || i === 6 || i === 9)) {
      const outerR = radius + 4.8;
      const bx = cx + approachDirX * (Math.sin(theta) * outerR * 1.28) + rightX * (-loopSign * Math.cos(theta) * outerR);
      const bz = cz + approachDirZ * (Math.sin(theta) * outerR * 1.28) + rightZ * (-loopSign * Math.cos(theta) * outerR);
      const tangYaw = Math.atan2(-(approachDirX * Math.cos(theta) + rightX * loopSign * Math.sin(theta)), -(approachDirZ * Math.cos(theta) + rightZ * loopSign * Math.sin(theta)));
      kerbsOut.push({
        x: bx,
        z: bz,
        yaw: tangYaw,
        kind: 'hairpin_barrier',
        lengthM: 4.6,
      });
    }
  }
  return pts;
}

const B = CITY_BLOCK_PITCH; // 260

export const MIDNIGHT_GP_STAGES: ReadonlyArray<RaceStageSpec> = [
  {
    id: 'stage_1_midtown_snake',
    stageNumber: 1,
    title: 'Неоновая змейка Мидтауна',
    subtitle: 'Отборочный кубок по извилистому центру',
    storyHook:
      'Открытие чемпионата Midnight GP на Центральном проспекте. Пройдите двойную S-змейку на высокой скорости и вырвите подиум у новичков лиги.',
    trajectoryTag: 'Змейка · Скоростные дуги',
    districtSummary: 'Деловой центр → Шибуя-Плаза',
    laps: 2,
    approxLapKm: 1.68,
    accentHex: '#06b6d4',
    rivalTargetSpeedKmh: 168,
    prizesUsd: [650, 400, 220],
    overtakeBonusPerPassUsd: 25,
    cleanRaceBonusUsd: 120,
    recordBonusUsd: 150,
    targetRecordSec: 96,
    recommendedUpgradeHint: 'Достаточно базового байка · Следите за S-дугами на проспектах',
    svgPreviewPath: 'M 25 78 L 25 56 Q 16 40 25 25 L 25 18 Q 25 12 34 12 L 72 12 Q 80 12 80 22 L 80 42 Q 90 55 80 68 L 80 78 Q 80 86 70 86 L 34 86 Q 25 86 25 78 Z',
    buildLegs: () => {
      const kerbs: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }> = [];
      const rawPoints = [
        // Start Northbound from (0, -216) -> (0, -242)
        ...sampleNsLeg(0, -216, -242, { stepM: 12 }),
        // Straight through (0, -260) into North Serpentine (0, -278 -> -500)
        ...sampleNsLeg(0, -278, -502, { waveType: 'serpentine', waveAmp: 5.4, kerbsOut: kerbs }),
        ...sampleCornerArc(0, -2 * B, 0, -1, 1, 0, 18),
        // East along iz = -2 (0 -> 260)
        ...sampleEwLeg(-2, 20, B - 20, { waveType: 'serpentine', waveAmp: 4.2, kerbsOut: kerbs }),
        ...sampleCornerArc(B, -2 * B, 1, 0, 0, 1, 18),
        // South along ix = 1 (z = -500 -> -20) with sweeping S-snake
        ...sampleNsLeg(1, -2 * B + 20, -20, { waveType: 'serpentine', waveAmp: 5.5, kerbsOut: kerbs }),
        ...sampleCornerArc(B, 0, 0, 1, -1, 0, 18),
        // West along iz = 0 (240 -> 20)
        ...sampleEwLeg(0, B - 20, 20),
        ...sampleCornerArc(0, 0, -1, 0, 0, -1, 18),
        // North back up Central Ave curve (0, -20 -> -212) to Start/Finish
        ...sampleNsLeg(0, -20, -212, { stepM: 12 }),
      ];
      return { rawPoints, kerbs, boostHints: [0.16, 0.62, 0.90] };
    },
  },
  {
    id: 'stage_2_arasaka_chicanes',
    stageNumber: 2,
    title: 'Шиканы квартала Арасака',
    subtitle: 'Технический слалом и перекладки на апексах',
    storyHook:
      'Квартальные организаторы расставили серии красно-белых шикан в деловом северном секторе. Победит тот, кто не потеряет темп на перекладках.',
    trajectoryTag: 'Серия шикан · Слалом',
    districtSummary: 'Деловой центр → Квартал Арасака',
    laps: 2,
    approxLapKm: 2.15,
    accentHex: '#f59e0b',
    rivalTargetSpeedKmh: 186,
    prizesUsd: [1050, 650, 360],
    overtakeBonusPerPassUsd: 35,
    cleanRaceBonusUsd: 180,
    recordBonusUsd: 220,
    targetRecordSec: 112,
    recommendedUpgradeHint: 'Полезны гоночные полуслики и прокачка тормозов на СТО',
    svgPreviewPath: 'M 38 82 L 38 14 Q 38 8 46 8 L 78 8 Q 86 8 86 16 L 86 58 Q 86 66 78 66 L 52 66 Q 44 66 44 58 L 44 48 L 38 82 Z',
    buildLegs: () => {
      const kerbs: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }> = [];
      const rawPoints = [
        ...sampleNsLeg(0, -216, -242, { stepM: 12 }),
        // Double chicane North up Central Ave (-278 -> -760)
        ...sampleNsLeg(0, -278, -500, { waveType: 'chicane', waveAmp: 5.8, kerbsOut: kerbs }),
        ...sampleNsLeg(0, -540, -760, { waveType: 'chicane', waveAmp: 6.2, kerbsOut: kerbs }),
        ...sampleCornerArc(0, -3 * B, 0, -1, 1, 0, 18),
        // East along Arasaka Northern Strip (iz = -3) with fast chicane
        ...sampleEwLeg(-3, 20, B - 20, { waveType: 'chicane', waveAmp: 5.5, kerbsOut: kerbs }),
        ...sampleCornerArc(B, -3 * B, 1, 0, 0, 1, 18),
        // South along Harbor Ave (ix = 1, z = -760 -> -280)
        ...sampleNsLeg(1, -3 * B + 20, -B - 20, { waveType: 'chicane', waveAmp: 5.8, kerbsOut: kerbs }),
        ...sampleCornerArc(B, -B, 0, 1, -1, 0, 18),
        // West along Star Blvd (iz = -1, x = 240 -> 20)
        ...sampleEwLeg(-1, B - 20, 20, { waveType: 'serpentine', waveAmp: 4.5, kerbsOut: kerbs }),
        ...sampleCornerArc(0, -B, -1, 0, 0, 1, 18),
        // Wait: at (0, -260) turning South goes to (0, 0), NOT back North to -216!
        // Let's cleanly return via (0, 0) so we enter (0, -216) facing Northbound!
        ...sampleNsLeg(0, -B + 20, -20, { stepM: 12 }),
        ...sampleCornerArc(0, 0, 0, 1, 1, 0, 14),
        // Loop via right block or clean hairpin? Better: go East to (B, -B) -> South to (B, 0) -> West to (0, 0) -> North to (0, -216)!
      ];
      // Wait: let's fix that loop cleanly without self-crossing at (0, -260):
      // From (B, -B) at Harbour/Star: turn South to (B, 0), West to (0, 0), North through (0, -216)!
      const cleanPoints = [
        ...sampleNsLeg(0, -216, -242, { stepM: 12 }),
        ...sampleNsLeg(0, -278, -500, { waveType: 'chicane', waveAmp: 5.8, kerbsOut: kerbs }),
        ...sampleNsLeg(0, -540, -760, { waveType: 'chicane', waveAmp: 6.2, kerbsOut: kerbs }),
        ...sampleCornerArc(0, -3 * B, 0, -1, 1, 0, 18),
        ...sampleEwLeg(-3, 20, B - 20, { waveType: 'chicane', waveAmp: 5.5, kerbsOut: kerbs }),
        ...sampleCornerArc(B, -3 * B, 1, 0, 0, 1, 18),
        ...sampleNsLeg(1, -3 * B + 20, -20, { waveType: 'chicane', waveAmp: 5.6, kerbsOut: kerbs }),
        ...sampleCornerArc(B, 0, 0, 1, -1, 0, 18),
        ...sampleEwLeg(0, B - 20, 20, { waveType: 'serpentine', waveAmp: 4.6, kerbsOut: kerbs }),
        ...sampleCornerArc(0, 0, -1, 0, 0, -1, 18),
        ...sampleNsLeg(0, -20, -212, { stepM: 12 }),
      ];
      void rawPoints;
      return { rawPoints: cleanPoints, kerbs, boostHints: [0.22, 0.56, 0.88] };
    },
  },
  {
    id: 'stage_3_harbor_hairpins',
    stageNumber: 3,
    title: 'Двойные шпильки Харбора',
    subtitle: 'Жёсткие развороты на 180° у западной набережной',
    storyHook:
      'Западный район Харбор проверяет мастерство позднего торможения: два 180-градусных разворота вокруг барьеров безопасности решают исход дуэли.',
    trajectoryTag: 'Две шпильки 180° · Развороты',
    districtSummary: 'Набережная Харбор · Центральный проспект',
    laps: 2,
    approxLapKm: 2.52,
    accentHex: '#ef4444',
    rivalTargetSpeedKmh: 204,
    prizesUsd: [1550, 950, 540],
    overtakeBonusPerPassUsd: 45,
    cleanRaceBonusUsd: 260,
    recordBonusUsd: 300,
    targetRecordSec: 126,
    recommendedUpgradeHint: 'Прокачайте тормоза и КПП в СТО для быстрого выхода из шпилек',
    svgPreviewPath: 'M 72 82 L 72 18 L 18 18 C 8 18 8 30 18 30 L 44 30 L 44 76 C 44 86 56 86 56 76 L 56 66 L 72 66 Z',
    buildLegs: () => {
      const kerbs: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }> = [];
      // North from (0, -216) -> (0, -520), West to (-520, -520) on north lane (lat = -7.6),
      // 180° Hairpin around (-520, -520), return East to (-260, -520) on south lane (lat = +7.6),
      // Turn South along ix = -1 (-260) down to (-260, 260) on west lane (lat = -7.6),
      // 180° Hairpin around (-260, 260), return North to (-260, 0) on east lane (lat = +7.6),
      // Turn East to (0, 0), North to (0, -216)!
      const rawPoints = [
        ...sampleNsLeg(0, -216, -242, { stepM: 12 }),
        ...sampleNsLeg(0, -278, -502, { waveType: 'serpentine', waveAmp: 4.5, kerbsOut: kerbs }),
        ...sampleCornerArc(0, -2 * B, 0, -1, -1, 0, 18),
        // Westbound out to Hairpin #1 on North lane (-7.6m)
        ...sampleEwLeg(-2, -20, -2 * B + 20, { baseLaneOffset: -7.6, stepM: 14 }),
        // Hairpin #1 (180° turnaround counter-clockwise inside (-520, -520) plaza)
        ...sampleHairpinLoop(-2 * B, -2 * B, -1, 0, -1, 7.6, kerbs),
        // Return Eastbound on South lane (+7.6m) to (-260, -520)
        ...sampleEwLeg(-2, -2 * B + 20, -B - 18, { baseLaneOffset: 7.6, stepM: 14 }),
        ...sampleCornerArc(-B, -2 * B, 1, 0, 0, 1, 16),
        // Southbound along ix = -1 (-260) down to (-260, 260) on West lane (-7.6m)
        ...sampleNsLeg(-1, -2 * B + 18, B - 20, { baseLaneOffset: -7.6, stepM: 14 }),
        // Hairpin #2 (180° turnaround counter-clockwise inside (-260, 260) plaza)
        ...sampleHairpinLoop(-B, B, 0, 1, -1, 7.6, kerbs),
        // Return Northbound along ix = -1 on East lane (+7.6m) back to (-260, 0)
        ...sampleNsLeg(-1, B - 20, 18, { baseLaneOffset: 7.6, stepM: 14 }),
        ...sampleCornerArc(-B, 0, 0, -1, 1, 0, 16),
        // East along iz = 0 to (0, 0)
        ...sampleEwLeg(0, -B + 18, -20, { waveType: 'serpentine', waveAmp: 4.0, kerbsOut: kerbs }),
        ...sampleCornerArc(0, 0, 1, 0, 0, -1, 18),
        // Final sprint Northbound to Start/Finish
        ...sampleNsLeg(0, -20, -212, { stepM: 12 }),
      ];
      // Add visual median barriers between opposing lanes of the two hairpin straights
      for (let x = -2 * B + 28; x <= -B - 28; x += 26) {
        const road = evalEwRoadAtX(-2, x);
        kerbs.push({ x, z: road.centerZ, yaw: Math.PI / 2, kind: 'median_divider', lengthM: 10 });
      }
      for (let z = 28; z <= B - 28; z += 26) {
        const road = evalNsRoadAtZ(-1, z);
        kerbs.push({ x: road.centerX, z, yaw: 0, kind: 'median_divider', lengthM: 10 });
      }
      return { rawPoints, kerbs, boostHints: [0.32, 0.64, 0.91] };
    },
  },
  {
    id: 'stage_4_canal_bridge',
    stageNumber: 4,
    title: 'Мост через Неоновый канал',
    subtitle: 'Двойной перелёт через арочный мост и набережная',
    storyHook:
      'Скоростная трасса выводит семёрку гонщиков на южную магистраль: на каждом круге — два штурма подсвеченного моста над каналом и жёсткая шикана перед финишем.',
    trajectoryTag: 'Арочный мост · Выход на скорость',
    districtSummary: 'Центральный пр-т → Харбор-мост → Южный канал',
    laps: 2,
    approxLapKm: 2.96,
    accentHex: '#10b981',
    rivalTargetSpeedKmh: 222,
    prizesUsd: [2200, 1350, 780],
    overtakeBonusPerPassUsd: 55,
    cleanRaceBonusUsd: 350,
    recordBonusUsd: 420,
    targetRecordSec: 138,
    recommendedUpgradeHint: 'Улучшите двигатель (Ур. 2+) для рывка в гору на мосту',
    svgPreviewPath: 'M 30 30 L 30 14 L 74 14 L 74 86 L 30 86 L 30 30 Z',
    buildLegs: () => {
      const kerbs: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }> = [];
      const rawPoints = [
        ...sampleNsLeg(0, -216, -242, { stepM: 12 }),
        ...sampleCornerArc(0, -B, 0, -1, 1, 0, 18),
        // East to ix = 1 (x = 260)
        ...sampleEwLeg(-1, 20, B - 20, { waveType: 'serpentine', waveAmp: 4.5, kerbsOut: kerbs }),
        ...sampleCornerArc(B, -B, 1, 0, 0, 1, 18),
        // Long high-speed South run down ix = 1 across East Canal Bridge (z: -240 -> +760)
        ...sampleNsLeg(1, -B + 20, 2 * B - 20, { waveType: 'chicane', waveAmp: 4.4, kerbsOut: kerbs }),
        ...sampleNsLeg(1, 2 * B - 10, 3 * B - 20, { stepM: 14 }), // Canal Bridge crossing Southbound!
        ...sampleCornerArc(B, 3 * B, 0, 1, -1, 0, 18),
        // West across Southern Canal Waterfront (iz = 3, x = 240 -> 20)
        ...sampleEwLeg(3, B - 20, 20, { waveType: 'serpentine', waveAmp: 4.2, kerbsOut: kerbs }),
        ...sampleCornerArc(0, 3 * B, -1, 0, 0, -1, 18),
        // Northbound across Central Canal Bridge (ix = 0, z = 760 -> 520) and Midtown Chicane -> Start/Finish!
        ...sampleNsLeg(0, 3 * B - 20, 2 * B + 10, { stepM: 14 }),
        ...sampleNsLeg(0, 2 * B, 20, { waveType: 'chicane', waveAmp: 5.2, kerbsOut: kerbs }),
        ...sampleNsLeg(0, -20, -212, { stepM: 12 }),
      ];
      return { rawPoints, kerbs, boostHints: [0.28, 0.56, 0.78] };
    },
  },
  {
    id: 'stage_5_grand_finale',
    stageNumber: 5,
    title: 'Гранд-финал Midnight GP',
    subtitle: 'Королевский кубок — все элементы трассы на 3 кругах',
    storyHook:
      'Решающая битва сезона против чемпиона «Белого Призрака». 3 длинных круга: северная змейка, шпилька Харбора, шиканы, двойной мост и финишная прямая под рёв трибун.',
    trajectoryTag: 'Гранд-кольцо · Шпилька + Шиканы + Мост',
    districtSummary: 'Весь мегаполис (3 круга · ~11 км)',
    laps: 3,
    approxLapKm: 3.72,
    accentHex: '#a855f7',
    rivalTargetSpeedKmh: 242,
    prizesUsd: [3600, 2200, 1250],
    overtakeBonusPerPassUsd: 75,
    cleanRaceBonusUsd: 550,
    recordBonusUsd: 750,
    targetRecordSec: 235,
    recommendedUpgradeHint: 'Максимум тюнинга в СТО + шины APEX R-Spec + экономный Нитро N2O',
    svgPreviewPath: 'M 42 36 L 42 12 L 16 12 C 8 12 8 22 16 22 L 78 22 L 78 88 L 42 88 L 42 36 Z',
    buildLegs: () => {
      const kerbs: Array<{ x: number; z: number; yaw: number; kind: TrackKerbMarker['kind']; lengthM: number }> = [];
      const rawPoints = [
        ...sampleNsLeg(0, -216, -242, { stepM: 12 }),
        // 1. North Serpentine into Arasaka (-278 -> -502)
        ...sampleNsLeg(0, -278, -502, { waveType: 'serpentine', waveAmp: 5.2, kerbsOut: kerbs }),
        ...sampleCornerArc(0, -2 * B, 0, -1, -1, 0, 18),
        // 2. West out to (-520, -520) Hairpin
        ...sampleEwLeg(-2, -20, -2 * B + 20, { baseLaneOffset: -7.6, stepM: 14 }),
        ...sampleHairpinLoop(-2 * B, -2 * B, -1, 0, -1, 7.6, kerbs),
        // 3. Return East all the way across iz = -2 to (260, -520)
        ...sampleEwLeg(-2, -2 * B + 20, -20, { baseLaneOffset: 7.6, stepM: 14 }),
        ...sampleEwLeg(-2, 0, B - 20, { waveType: 'chicane', waveAmp: 5.2, kerbsOut: kerbs }),
        ...sampleCornerArc(B, -2 * B, 1, 0, 0, 1, 18),
        // 4. Long South sprint down ix = 1 (-500 -> +760) over East Canal Bridge!
        ...sampleNsLeg(1, -2 * B + 20, 2 * B - 20, { waveType: 'chicane', waveAmp: 5.0, kerbsOut: kerbs }),
        ...sampleNsLeg(1, 2 * B - 10, 3 * B - 20, { stepM: 14 }),
        ...sampleCornerArc(B, 3 * B, 0, 1, -1, 0, 18),
        // 5. Waterfront iz = 3 West to (0, 780)
        ...sampleEwLeg(3, B - 20, 20, { waveType: 'serpentine', waveAmp: 4.5, kerbsOut: kerbs }),
        ...sampleCornerArc(0, 3 * B, -1, 0, 0, -1, 18),
        // 6. Central Canal Bridge Northbound (z = 760 -> 0 -> -212)
        ...sampleNsLeg(0, 3 * B - 20, 2 * B + 10, { stepM: 14 }),
        ...sampleNsLeg(0, 2 * B, 20, { waveType: 'serpentine', waveAmp: 5.4, kerbsOut: kerbs }),
        ...sampleNsLeg(0, -20, -212, { stepM: 12 }),
      ];
      for (let x = -2 * B + 28; x <= -B - 28; x += 26) {
        const road = evalEwRoadAtX(-2, x);
        kerbs.push({ x, z: road.centerZ, yaw: Math.PI / 2, kind: 'median_divider', lengthM: 10 });
      }
      return { rawPoints, kerbs, boostHints: [0.18, 0.48, 0.68, 0.88] };
    },
  },
];

const BUILT_TRACK_CACHE = new Map<RaceStageId, BuiltRaceTrack>();

export function getRaceStageById(stageId: RaceStageId): RaceStageSpec {
  return MIDNIGHT_GP_STAGES.find((s) => s.id === stageId) ?? MIDNIGHT_GP_STAGES[0];
}

/**
 * Resamples a raw closed polygon into uniform ~8m arc-length samples with road elevations,
 * unit tangents, signed curvature, checkpoints, kerbs, and boost pads.
 */
export function buildRaceTrack(stageId: RaceStageId): BuiltRaceTrack {
  const cached = BUILT_TRACK_CACHE.get(stageId);
  if (cached) return cached;

  const spec = getRaceStageById(stageId);
  const { rawPoints, kerbs: rawKerbs, boostHints } = spec.buildLegs();

  // Deduplicate close vertices before resampling
  const deduped: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < rawPoints.length; i++) {
    const p = rawPoints[i];
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) > 2.0) {
      deduped.push(p);
    }
  }
  if (deduped.length > 2) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    if (Math.hypot(first.x - last.x, first.z - last.z) < 3.0) {
      deduped.pop();
    }
  }

  // Compute raw cumulative length
  const nRaw = deduped.length;
  const rawCum: number[] = [0];
  for (let i = 0; i < nRaw; i++) {
    const a = deduped[i];
    const b = deduped[(i + 1) % nRaw];
    rawCum.push(rawCum[i] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const approxTotal = rawCum[nRaw];
  const sampleCount = Math.max(96, Math.round(approxTotal / 8));

  const samples: SplineSample[] = [];
  let rawIdx = 0;
  for (let i = 0; i < sampleCount; i++) {
    const targetS = (i / sampleCount) * approxTotal;
    while (rawIdx < nRaw - 1 && rawCum[rawIdx + 1] < targetS) {
      rawIdx++;
    }
    const segStart = rawCum[rawIdx];
    const segEnd = rawCum[rawIdx + 1];
    const segLen = Math.max(0.001, segEnd - segStart);
    const t = Math.max(0, Math.min(1, (targetS - segStart) / segLen));
    const p0 = deduped[(rawIdx - 1 + nRaw) % nRaw];
    const p1 = deduped[rawIdx];
    const p2 = deduped[(rawIdx + 1) % nRaw];
    const p3 = deduped[(rawIdx + 2) % nRaw];

    // Catmull-Rom interpolation in XZ for silky smooth corners
    const t2 = t * t;
    const t3 = t2 * t;
    const x =
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
    const z =
      0.5 *
      (2 * p1.z +
        (-p0.z + p2.z) * t +
        (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
        (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3);
    const y = evalRoadElevationAt(x, z);
    samples.push({ x, y, z, tx: 0, tz: -1, s: 0, curvature: 0 });
  }

  // Recompute true arc length, tangents, and signed curvature
  let cumS = 0;
  for (let i = 0; i < sampleCount; i++) {
    samples[i].s = cumS;
    const prev = samples[(i - 1 + sampleCount) % sampleCount];
    const curr = samples[i];
    const next = samples[(i + 1) % sampleCount];
    const stepLen = Math.hypot(next.x - curr.x, next.z - curr.z);
    cumS += stepLen;

    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    curr.tx = dx / len;
    curr.tz = dz / len;
  }
  const totalLengthM = cumS;

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 2 + sampleCount) % sampleCount];
    const curr = samples[i];
    const next = samples[(i + 2) % sampleCount];
    const ang1 = Math.atan2(prev.tx, prev.tz);
    const ang2 = Math.atan2(next.tx, next.tz);
    let dAng = ang2 - ang1;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    const ds = Math.max(4, Math.hypot(next.x - prev.x, next.z - prev.z));
    curr.curvature = dAng / ds;
  }

  // Place evenly spaced checkpoints (~150m apart) + Start/Finish gate at index 0
  const gateCount = Math.max(10, Math.round(totalLengthM / 145));
  const checkpoints: TrackCheckpointNode[] = [];
  for (let g = 0; g < gateCount; g++) {
    // Gate 0 = first forward checkpoint ~115m ahead; final gate = Start/Finish line at s=0
    const sTarget = g === gateCount - 1 ? 0 : ((g + 1) / gateCount) * totalLengthM;
    const smp = sampleTrackAtS(samples, totalLengthM, sTarget);
    const yaw = Math.atan2(-smp.tx, -smp.tz);
    checkpoints.push({
      index: g,
      worldX: smp.x,
      worldY: smp.y,
      worldZ: smp.z,
      yaw,
      splineS: sTarget,
      widthM: 18,
      isHairpinApex: Math.abs(smp.curvature) > 0.045,
      isBridgeSection: smp.y > 0.45,
    });
  }

  const kerbs: TrackKerbMarker[] = rawKerbs.map((k) => ({
    worldX: k.x,
    worldY: evalRoadElevationAt(k.x, k.z),
    worldZ: k.z,
    yaw: k.yaw,
    kind: k.kind,
    lengthM: k.lengthM,
  }));

  const boostPads: TrackBoostPad[] = boostHints.map((h) => {
    const s = h * totalLengthM;
    const smp = sampleTrackAtS(samples, totalLengthM, s);
    return {
      worldX: smp.x,
      worldY: smp.y,
      worldZ: smp.z,
      yaw: Math.atan2(-smp.tx, -smp.tz),
      splineS: s,
    };
  });

  // Compact outline (every 2nd sample) for CityMapModal & GpsNavigator
  const mapOutline: Array<{ worldX: number; worldZ: number }> = [];
  for (let i = 0; i < sampleCount; i += 2) {
    mapOutline.push({ worldX: samples[i].x, worldZ: samples[i].z });
  }

  const startSample = samples[0];
  const built: BuiltRaceTrack = {
    spec,
    samples,
    totalLengthM,
    checkpoints,
    kerbs,
    boostPads,
    mapOutline,
    startLineX: startSample.x,
    startLineZ: startSample.z,
    startLineYaw: Math.atan2(-startSample.tx, -startSample.tz),
  };
  BUILT_TRACK_CACHE.set(stageId, built);
  return built;
}

export function sampleTrackAtS(
  samples: SplineSample[],
  totalLengthM: number,
  sRaw: number
): SplineSample {
  const n = samples.length;
  const s = ((sRaw % totalLengthM) + totalLengthM) % totalLengthM;
  // Binary search on monotonically increasing samples[i].s
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= s) lo = mid;
    else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % n];
  const nextS = lo === n - 1 ? totalLengthM : b.s;
  const span = Math.max(0.001, nextS - a.s);
  const t = Math.max(0, Math.min(1, (s - a.s) / span));

  const tx = a.tx + (b.tx - a.tx) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const tLen = Math.max(0.001, Math.hypot(tx, tz));

  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    tx: tx / tLen,
    tz: tz / tLen,
    s,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
  };
}

/** Projects any world (x, z) onto the nearest track spline point & signed lateral offset */
export function projectPointOntoTrack(
  track: BuiltRaceTrack,
  worldX: number,
  worldZ: number,
  hintIndex?: number
): {
  splineS: number;
  sampleIndex: number;
  lateralOffset: number;
  distSq: number;
  tx: number;
  tz: number;
} {
  const samples = track.samples;
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Number.POSITIVE_INFINITY;

  if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < n) {
    // Search local window ±24 samples first
    for (let d = -24; d <= 24; d++) {
      const idx = ((hintIndex + d) % n + n) % n;
      const dx = worldX - samples[idx].x;
      const dz = worldZ - samples[idx].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
  }

  // Fallback full scan if far from hint
  if (bestDistSq > 55 * 55 || hintIndex === undefined) {
    for (let i = 0; i < n; i++) {
      const dx = worldX - samples[i].x;
      const dz = worldZ - samples[i].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
  }

  const s0 = samples[bestIdx];
  const sNext = samples[(bestIdx + 1) % n];
  const dx = worldX - s0.x;
  const dz = worldZ - s0.z;
  const segDx = sNext.x - s0.x;
  const segDz = sNext.z - s0.z;
  const segLenSq = Math.max(0.01, segDx * segDx + segDz * segDz);
  const segProj = Math.max(0, Math.min(1, (dx * segDx + dz * segDz) / segLenSq));
  const segLen = Math.sqrt(segLenSq);
  const splineS = (s0.s + segProj * segLen) % track.totalLengthM;

  // Right-hand perpendicular vector: (-tz, tx)
  const rightX = -s0.tz;
  const rightZ = s0.tx;
  const lateralOffset = dx * rightX + dz * rightZ;

  return {
    splineS,
    sampleIndex: bestIdx,
    lateralOffset,
    distSq: bestDistSq,
    tx: s0.tx,
    tz: s0.tz,
  };
}

export function createDefaultNightMotoRaceProgress(): NightMotoRaceProgress {
  const stages = {} as Record<RaceStageId, RaceStageRecord>;
  for (const st of MIDNIGHT_GP_STAGES) {
    stages[st.id] = {
      stageId: st.id,
      bestPlace: null,
      bestTotalTimeSec: null,
      bestLapTimeSec: null,
      podiums: 0,
      wins: 0,
    };
  }
  return {
    preferredDifficulty: 'easy',
    unlockedStageNumber: 1,
    totalRacesEntered: 0,
    totalPodiums: 0,
    totalWins: 0,
    totalPrizeUsd: 0,
    stages,
  };
}

export function sanitizeNightMotoRaceProgress(
  raw?: Partial<NightMotoRaceProgress> | null
): NightMotoRaceProgress {
  const def = createDefaultNightMotoRaceProgress();
  if (!raw || typeof raw !== 'object') return def;

  const stages = { ...def.stages };
  if (raw.stages && typeof raw.stages === 'object') {
    for (const st of MIDNIGHT_GP_STAGES) {
      const r = raw.stages[st.id];
      if (r && typeof r === 'object') {
        stages[st.id] = {
          stageId: st.id,
          bestPlace:
            typeof r.bestPlace === 'number' && r.bestPlace >= 1 && r.bestPlace <= 7
              ? Math.round(r.bestPlace)
              : null,
          bestTotalTimeSec:
            typeof r.bestTotalTimeSec === 'number' && Number.isFinite(r.bestTotalTimeSec) && r.bestTotalTimeSec > 0
              ? r.bestTotalTimeSec
              : null,
          bestLapTimeSec:
            typeof r.bestLapTimeSec === 'number' && Number.isFinite(r.bestLapTimeSec) && r.bestLapTimeSec > 0
              ? r.bestLapTimeSec
              : null,
          podiums: typeof r.podiums === 'number' ? Math.max(0, Math.round(r.podiums)) : 0,
          wins: typeof r.wins === 'number' ? Math.max(0, Math.round(r.wins)) : 0,
        };
      }
    }
  }

  const unlockedRaw =
    typeof raw.unlockedStageNumber === 'number' && Number.isFinite(raw.unlockedStageNumber)
      ? Math.max(1, Math.min(5, Math.round(raw.unlockedStageNumber)))
      : 1;

  const preferredDifficulty: RaceDifficulty =
    raw.preferredDifficulty === 'easy' ||
    raw.preferredDifficulty === 'normal' ||
    raw.preferredDifficulty === 'pro'
      ? raw.preferredDifficulty
      : 'easy';

  return {
    preferredDifficulty,
    unlockedStageNumber: unlockedRaw as 1 | 2 | 3 | 4 | 5,
    totalRacesEntered:
      typeof raw.totalRacesEntered === 'number' ? Math.max(0, Math.round(raw.totalRacesEntered)) : 0,
    totalPodiums:
      typeof raw.totalPodiums === 'number' ? Math.max(0, Math.round(raw.totalPodiums)) : 0,
    totalWins: typeof raw.totalWins === 'number' ? Math.max(0, Math.round(raw.totalWins)) : 0,
    totalPrizeUsd:
      typeof raw.totalPrizeUsd === 'number' && Number.isFinite(raw.totalPrizeUsd)
        ? Math.max(0, Math.round(raw.totalPrizeUsd))
        : 0,
    stages,
  };
}
