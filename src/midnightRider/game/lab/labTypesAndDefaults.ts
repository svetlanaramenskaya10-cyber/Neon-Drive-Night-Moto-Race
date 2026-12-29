import { DEFAULT_PLAYER_APPEARANCE, PlayerAppearanceConfig } from '../types';

export type LabVehicleId =
  | 'moto'
  | 'car'
  | 'taxi'
  | 'marshrutka'
  | 'bus'
  | 'quad'
  | 'moped'
  | 'escooter';

export type LabMode = 'hands' | 'character';

export type LabVehicleCategory = 'all' | 'wheel' | 'bar';

export type LabFingerName = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';

export const LAB_FINGER_ORDER: ReadonlyArray<LabFingerName> = [
  'thumb',
  'index',
  'middle',
  'ring',
  'pinky',
];

export const LAB_FINGER_LABELS: Record<LabFingerName, string> = {
  thumb: 'Большой',
  index: 'Указательный',
  middle: 'Средний',
  ring: 'Безымянный',
  pinky: 'Мизинец',
};

export interface LabVehicleMeta {
  id: LabVehicleId;
  label: string;
  shortLabel: string;
  category: 'wheel' | 'bar';
  gripStyle: 'moto_clipon' | 'wheel' | 'bar';
  specConstSuffix: string;
}

export const LAB_VEHICLE_ORDER: ReadonlyArray<LabVehicleId> = [
  'moto',
  'car',
  'taxi',
  'marshrutka',
  'bus',
  'quad',
  'moped',
  'escooter',
];

export const LAB_VEHICLE_META: Record<LabVehicleId, LabVehicleMeta> = {
  moto: {
    id: 'moto',
    label: 'МОТОЦИКЛ (Sportbike)',
    shortLabel: 'Мото',
    category: 'bar',
    gripStyle: 'moto_clipon',
    specConstSuffix: 'MOTO',
  },
  car: {
    id: 'car',
    label: 'ЛЕГКОВАЯ (Sedan)',
    shortLabel: 'Легковая',
    category: 'wheel',
    gripStyle: 'wheel',
    specConstSuffix: 'CAR',
  },
  taxi: {
    id: 'taxi',
    label: 'ТАКСИ (Urban Cab)',
    shortLabel: 'Такси',
    category: 'wheel',
    gripStyle: 'wheel',
    specConstSuffix: 'TAXI',
  },
  marshrutka: {
    id: 'marshrutka',
    label: 'МАРШРУТКА (Minibus)',
    shortLabel: 'Маршрутка',
    category: 'wheel',
    gripStyle: 'wheel',
    specConstSuffix: 'MARSHRUTKA',
  },
  bus: {
    id: 'bus',
    label: 'АВТОБУС (City Bus)',
    shortLabel: 'Автобус',
    category: 'wheel',
    gripStyle: 'wheel',
    specConstSuffix: 'BUS',
  },
  quad: {
    id: 'quad',
    label: 'КВАДРОЦИКЛ (ATV)',
    shortLabel: 'Квадрик',
    category: 'bar',
    gripStyle: 'bar',
    specConstSuffix: 'QUAD',
  },
  moped: {
    id: 'moped',
    label: 'МОПЕД (Scooter)',
    shortLabel: 'Мопед',
    category: 'bar',
    gripStyle: 'bar',
    specConstSuffix: 'MOPED',
  },
  escooter: {
    id: 'escooter',
    label: 'ЭЛЕКТРОСАМОКАТ (E-Scooter)',
    shortLabel: 'Самокат',
    category: 'bar',
    gripStyle: 'bar',
    specConstSuffix: 'ESCOOTER',
  },
};

export type Vec3 = [number, number, number];

export interface FingerPoseConfig {
  mcpPos: Vec3;
  c1_MCP: number;
  c2_PIP_or_IP: number;
  c3_DIP_or_BaseRoll: number;
  yaw: number;
  roll: number;
  phalanxLengths: {
    proximal: number;
    middle?: number;
    distal: number;
  };
  thicknessScale: number;
}

export type FiveFingersConfig = Record<LabFingerName, FingerPoseConfig>;

export interface PalmPoseConfig {
  handScaleTotal: number;
  curlBias: number;
  palmPitchYawRoll: Vec3;
  palmScaleXYZ: Vec3;
  palmCoreBox: Vec3;
  cuffPosOffset: Vec3;
}

export interface HandPlacementConfig {
  position: Vec3;
  rotation: Vec3;
  scaleMultiplier: number;
}

export interface ForearmIKConfig {
  shoulderLocal: Vec3;
  upperLen: number;
  foreLen: number;
  poleDir: Vec3;
  bendShift: number;
  wristOffset: Vec3;
  cuffOffsetZ: number;
  sleeveScale: number;
}

export interface FramingConfig {
  cameraFovDeg: number;
  rootPos: Vec3;
  rootRot: Vec3;
  scale: number;
}

export interface HandAnimRulesConfig {
  steerMaxRad: number;
  leanRollScale: number;
  throttleTwistRad: number;
  brakePullRad: number;
  vibAmp: number;
  wristBreathAmp: number;
}

export interface VehicleHandTuning {
  framing: FramingConfig;
  grip: {
    gripStyle: 'moto_clipon' | 'wheel' | 'bar';
    gripWidth: number;
    rightHand: HandPlacementConfig;
    leftHand: HandPlacementConfig;
  };
  palms: {
    rightPalm: PalmPoseConfig;
    leftPalm: PalmPoseConfig;
  };
  fingers: {
    rightFingers: FiveFingersConfig;
    leftFingers: FiveFingersConfig;
  };
  ik: {
    left: ForearmIKConfig;
    right: ForearmIKConfig;
  };
  anim: HandAnimRulesConfig;
}

export interface CharacterLabTuning {
  framing: {
    cameraFovDeg: number;
    rootScale: number;
    headScale: number;
    torsoScaleXYZ: Vec3;
    hipHeightOffset: number;
  };
  grip: {
    shoulderWidthMul: number;
    armLengthMul: number;
    legLengthMul: number;
    handScaleMul: number;
    footSizeMul: number;
  };
  palms: {
    idleArmOffsetX: number;
    idleArmOffsetY: number;
    idleArmOffsetZ: number;
    idleElbowBend: number;
    elbowOutwardPole: number;
  };
  fingers: {
    spineForwardPitch: number;
    headLevelPitch: number;
    pelvisYawScale: number;
    kneeMinBend: number;
    footToeOutRad: number;
  };
  ik: {
    upperArmLen: number;
    forearmLen: number;
    thighLen: number;
    shinLen: number;
    shoulderBaseX: number;
    hipRestY: number;
  };
  anim: {
    strideLenMul: number;
    strideLiftMul: number;
    armSwingMul: number;
    runArmBendAdd: number;
    crouchDepthMul: number;
    jumpHeightMeters: number;
    idleBreathMul: number;
  };
  appearance: PlayerAppearanceConfig;
}

export interface RigLabStore {
  version: 1;
  vehicles: Record<LabVehicleId, VehicleHandTuning>;
  character: CharacterLabTuning;
}

export const LAB_STORAGE_KEY = 'midnight_rider_rig_lab_v1';

const cloneVec3 = (v: Vec3): Vec3 => [v[0], v[1], v[2]];

const cloneFinger = (f: FingerPoseConfig): FingerPoseConfig => ({
  mcpPos: cloneVec3(f.mcpPos),
  c1_MCP: f.c1_MCP,
  c2_PIP_or_IP: f.c2_PIP_or_IP,
  c3_DIP_or_BaseRoll: f.c3_DIP_or_BaseRoll,
  yaw: f.yaw,
  roll: f.roll,
  phalanxLengths: { ...f.phalanxLengths },
  thicknessScale: f.thicknessScale,
});

const cloneFiveFingers = (ff: FiveFingersConfig): FiveFingersConfig => ({
  thumb: cloneFinger(ff.thumb),
  index: cloneFinger(ff.index),
  middle: cloneFinger(ff.middle),
  ring: cloneFinger(ff.ring),
  pinky: cloneFinger(ff.pinky),
});

const makePalm = (
  handScaleTotal = 1,
  curlBias = 0,
  pitchYawRoll: Vec3 = [0, 0, 0],
  palmCoreBox: Vec3 = [0.072, 0.024, 0.088],
  palmScaleXYZ: Vec3 = [1, 1, 1]
): PalmPoseConfig => ({
  handScaleTotal,
  curlBias,
  palmPitchYawRoll: cloneVec3(pitchYawRoll),
  palmScaleXYZ: cloneVec3(palmScaleXYZ),
  palmCoreBox: cloneVec3(palmCoreBox),
  cuffPosOffset: [0, 0, 0],
});

const makeWheelFingers = (side: -1 | 1): FiveFingersConfig => ({
  thumb: {
    mcpPos: [-side * 0.017, -0.002, 0.008],
    c1_MCP: 0.45,
    c2_PIP_or_IP: 0.32,
    c3_DIP_or_BaseRoll: 0,
    yaw: side * 0.35,
    roll: side * 0.55,
    phalanxLengths: { proximal: 0.028, distal: 0.021 },
    thicknessScale: 1,
  },
  index: {
    mcpPos: [-side * 0.0172, -0.001, -0.003],
    c1_MCP: -0.65,
    c2_PIP_or_IP: -0.58,
    c3_DIP_or_BaseRoll: -0.32,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.024, middle: 0.019, distal: 0.014 },
    thicknessScale: 1,
  },
  middle: {
    mcpPos: [-side * 0.0058, -0.001, -0.003],
    c1_MCP: -0.65,
    c2_PIP_or_IP: -0.62,
    c3_DIP_or_BaseRoll: -0.34,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.026, middle: 0.021, distal: 0.015 },
    thicknessScale: 1,
  },
  ring: {
    mcpPos: [side * 0.0058, -0.001, -0.003],
    c1_MCP: -0.65,
    c2_PIP_or_IP: -0.62,
    c3_DIP_or_BaseRoll: -0.34,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.024, middle: 0.019, distal: 0.014 },
    thicknessScale: 1,
  },
  pinky: {
    mcpPos: [side * 0.0172, -0.001, -0.003],
    c1_MCP: -0.65,
    c2_PIP_or_IP: -0.56,
    c3_DIP_or_BaseRoll: -0.3,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.02, middle: 0.016, distal: 0.012 },
    thicknessScale: 1,
  },
});

const makeWheelFistFingers = (side: -1 | 1, rimRadius = 0.0132): FiveFingersConfig => {
  const rimPad = Math.max(0, rimRadius - 0.0132);
  const lenPad = rimPad * 1.15;
  return {
    thumb: {
      mcpPos: [-side * 0.0255, 0.0155 + rimPad * 0.9, 0.0175 + rimPad * 0.85],
      c1_MCP: -1.8571,
      c2_PIP_or_IP: 0.6789,
      c3_DIP_or_BaseRoll: 0,
      yaw: -side * 0.4896,
      roll: side * 2.6973,
      phalanxLengths: { proximal: 0.0213 + rimPad * 0.9, distal: 0.0215 + rimPad * 0.9 },
      thicknessScale: 1,
    },
    index: {
      mcpPos: [-side * 0.0218, 0.0187 + rimPad, 0.0091 + rimPad * 0.5],
      c1_MCP: 0.1222,
      c2_PIP_or_IP: 1.117,
      c3_DIP_or_BaseRoll: 1.117,
      yaw: side * 0.032,
      roll: -side * 0.025,
      phalanxLengths: { proximal: 0.023 + lenPad, middle: 0.0243 + lenPad, distal: 0.023 + lenPad },
      thicknessScale: 1,
    },
    middle: {
      mcpPos: [-side * 0.0072, 0.0204 + rimPad, 0.0112 + rimPad * 0.5],
      c1_MCP: 0.0611,
      c2_PIP_or_IP: 1.1606,
      c3_DIP_or_BaseRoll: 1.1432,
      yaw: side * 0.006,
      roll: 0,
      phalanxLengths: { proximal: 0.0248 + lenPad, middle: 0.0258 + lenPad, distal: 0.0241 + lenPad },
      thicknessScale: 1,
    },
    ring: {
      mcpPos: [side * 0.0072, 0.0199 + rimPad, 0.0086 + rimPad * 0.5],
      c1_MCP: 0.1571,
      c2_PIP_or_IP: 1.1432,
      c3_DIP_or_BaseRoll: 1.1257,
      yaw: -side * 0.022,
      roll: side * 0.02,
      phalanxLengths: { proximal: 0.0233 + lenPad, middle: 0.0243 + lenPad, distal: 0.0227 + lenPad },
      thicknessScale: 1,
    },
    pinky: {
      mcpPos: [side * 0.0208, 0.0184 + rimPad, 0.0057 + rimPad * 0.5],
      c1_MCP: 0.2443,
      c2_PIP_or_IP: 1.0734,
      c3_DIP_or_BaseRoll: 1.0559,
      yaw: -side * 0.048,
      roll: side * 0.04,
      phalanxLengths: { proximal: 0.0207 + lenPad, middle: 0.0216 + lenPad, distal: 0.0201 + lenPad },
      thicknessScale: 1,
    },
  };
};

// Dedicated solid parallel closed-fist grip strictly for MARSHRUTKA (Minibus) on R=0.146, r=0.0132 rim.
// ZERO splay (yaw=0, roll=0 on all 4 fingers), shoulder-to-shoulder 14 mm pitch, progressive human finger taper.
const makeMarshrutkaMotoFistFingers = (side: -1 | 1): FiveFingersConfig => ({
  thumb: {
    mcpPos: [-side * 0.0295, 0.0191, 0.0063],
    c1_MCP: 0.45,
    c2_PIP_or_IP: 0.674,
    c3_DIP_or_BaseRoll: 0,
    yaw: -side * 0.18,
    roll: side * 0.14,
    phalanxLengths: { proximal: 0.0222, distal: 0.0232 },
    thicknessScale: 1.04,
  },
  index: {
    mcpPos: [-side * 0.021, 0.0192, -0.0067],
    c1_MCP: 0.8834,
    c2_PIP_or_IP: 1.166,
    c3_DIP_or_BaseRoll: 1.1256,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.0235, middle: 0.0245, distal: 0.022 },
    thicknessScale: 0.96,
  },
  middle: {
    mcpPos: [-side * 0.007, 0.0212, -0.0061],
    c1_MCP: 0.8719,
    c2_PIP_or_IP: 1.2127,
    c3_DIP_or_BaseRoll: 1.1699,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.0248, middle: 0.0258, distal: 0.0232 },
    thicknessScale: 1.02,
  },
  ring: {
    mcpPos: [side * 0.007, 0.0206, -0.0067],
    c1_MCP: 0.8916,
    c2_PIP_or_IP: 1.1825,
    c3_DIP_or_BaseRoll: 1.1393,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.0238, middle: 0.0248, distal: 0.0222 },
    thicknessScale: 0.95,
  },
  pinky: {
    mcpPos: [side * 0.021, 0.0178, -0.0078],
    c1_MCP: 0.9271,
    c2_PIP_or_IP: 1.1061,
    c3_DIP_or_BaseRoll: 1.0644,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.0215, middle: 0.0222, distal: 0.02 },
    thicknessScale: 0.86,
  },
});

// Parametric parallel closed-fist pose matching marshrutka's exact geometry for ANY wheel rim (wheelRadius > 0)
// or straight handlebar grip (wheelRadius === 0). ZERO splay (yaw=0, roll=0 on all 4 fingers).
const makeParallelFistFingers = (
  side: -1 | 1,
  tubeRadius: number,
  wheelRadius = 0
): FiveFingersConfig => {
  const rJnt = tubeRadius + 0.0086;
  const k = rJnt / 0.0218;
  const normA = (a: number) => {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const buildFinger = (
    xAbs: number,
    l1: number,
    l2: number,
    l3: number,
    dr: number,
    phi0Deg: number
  ): FingerPoseConfig => {
    const yc = wheelRadius > 0 ? -(xAbs * xAbs) / (2 * wheelRadius) : 0;
    const rj = rJnt + dr;
    const pt = (phiDeg: number): [number, number] => {
      const phi = (phiDeg * Math.PI) / 180;
      return [yc + rj * Math.cos(phi), -rj * Math.sin(phi)];
    };
    const a1 = 2 * Math.asin(Math.min(0.999, l1 / (2 * rj)));
    const a2 = 2 * Math.asin(Math.min(0.999, l2 / (2 * rj)));
    const a3 = 2 * Math.asin(Math.min(0.999, l3 / (2 * rj)));
    const p0 = pt(phi0Deg);
    const phi1 = phi0Deg + (a1 * 180) / Math.PI;
    const phi2 = phi1 + (a2 * 180) / Math.PI;
    const phi3 = phi2 + (a3 * 180) / Math.PI;
    const p1 = pt(phi1);
    const p2 = pt(phi2);
    const p3 = pt(phi3);
    const ang = (a: [number, number], b: [number, number]) =>
      Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
    const th1 = ang(p0, p1);
    const th2 = ang(p1, p2);
    const th3 = ang(p2, p3);
    const round4 = (v: number) => Number(v.toFixed(4));
    return {
      mcpPos: [round4(side * xAbs), round4(p0[0]), round4(p0[1])],
      c1_MCP: round4(normA(th1)),
      c2_PIP_or_IP: round4(normA(th2 - th1)),
      c3_DIP_or_BaseRoll: round4(normA(th3 - th2)),
      yaw: 0,
      roll: 0,
      phalanxLengths: {
        proximal: round4(l1),
        middle: round4(l2),
        distal: round4(l3),
      },
      thicknessScale: 1,
    };
  };
  const ycThumb = wheelRadius > 0 ? -(0.0295 * 0.0295) / (2 * wheelRadius) : 0;
  const rT0 = rJnt + 0.0012;
  const rT1 = rJnt - 0.0004;
  const rT2 = rJnt - 0.001;
  const phiT0 = (344 * Math.PI) / 180;
  const phiT1 = (294 * Math.PI) / 180;
  const phiT2 = (244 * Math.PI) / 180;
  const t0 = [-side * 0.0295, ycThumb + rT0 * Math.cos(phiT0), -rT0 * Math.sin(phiT0)];
  const t1 = [-side * 0.0155, (wheelRadius > 0 ? -(0.0155 * 0.0155) / (2 * wheelRadius) : 0) + rT1 * Math.cos(phiT1), -rT1 * Math.sin(phiT1)];
  const t2 = [side * 0.0005, rT2 * Math.cos(phiT2), -rT2 * Math.sin(phiT2)];
  const dist3 = (a: number[], b: number[]) =>
    Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const d1 = dist3(t0, t1);
  const d2 = dist3(t1, t2);
  const dot =
    ((t1[0] - t0[0]) * (t2[0] - t1[0]) +
      (t1[1] - t0[1]) * (t2[1] - t1[1]) +
      (t1[2] - t0[2]) * (t2[2] - t1[2])) /
    Math.max(1e-6, d1 * d2);
  const ip = Math.acos(Math.max(-1, Math.min(1, dot)));
  const r4 = (v: number) => Number(v.toFixed(4));
  return {
    thumb: {
      mcpPos: [r4(t0[0]), r4(t0[1]), r4(t0[2])],
      c1_MCP: 0.45,
      c2_PIP_or_IP: r4(ip),
      c3_DIP_or_BaseRoll: 0,
      yaw: -side * 0.18,
      roll: side * 0.14,
      phalanxLengths: { proximal: r4(d1), distal: r4(d2) },
      thicknessScale: 1,
    },
    index: buildFinger(-0.021, 0.0235 * k, 0.0245 * k, 0.022 * k, 0, 18),
    middle: buildFinger(-0.007, 0.0248 * k, 0.0258 * k, 0.0232 * k, 0.0004, 16),
    ring: buildFinger(0.007, 0.0238 * k, 0.0248 * k, 0.0222 * k, 0, 18),
    pinky: buildFinger(0.021, 0.0215 * k, 0.0222 * k, 0.02 * k, -0.0001, 22),
  };
};

const makeBarFingers = (side: -1 | 1): FiveFingersConfig => ({
  thumb: {
    mcpPos: [-side * 0.027, -0.003, -0.004],
    c1_MCP: 0.34,
    c2_PIP_or_IP: 0.48,
    c3_DIP_or_BaseRoll: 0,
    yaw: side * 0.38,
    roll: 0,
    phalanxLengths: { proximal: 0.032, distal: 0.024 },
    thicknessScale: 1,
  },
  index: {
    mcpPos: [-side * 0.0195, 0.015, -0.026],
    c1_MCP: 0.9,
    c2_PIP_or_IP: 0.84,
    c3_DIP_or_BaseRoll: 0.4,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.028, middle: 0.022, distal: 0.016 },
    thicknessScale: 1,
  },
  middle: {
    mcpPos: [-side * 0.0065, 0.015, -0.026],
    c1_MCP: 0.82,
    c2_PIP_or_IP: 0.84,
    c3_DIP_or_BaseRoll: 0.38,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.03, middle: 0.024, distal: 0.017 },
    thicknessScale: 1,
  },
  ring: {
    mcpPos: [side * 0.0065, 0.015, -0.026],
    c1_MCP: 0.82,
    c2_PIP_or_IP: 0.84,
    c3_DIP_or_BaseRoll: 0.38,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.028, middle: 0.022, distal: 0.016 },
    thicknessScale: 1,
  },
  pinky: {
    mcpPos: [side * 0.0195, 0.015, -0.026],
    c1_MCP: 0.9,
    c2_PIP_or_IP: 0.88,
    c3_DIP_or_BaseRoll: 0.42,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.023, middle: 0.018, distal: 0.013 },
    thicknessScale: 1,
  },
});

const makeMotoFingers = (side: -1 | 1): FiveFingersConfig => ({
  thumb: {
    mcpPos: [-side * 0.052, -0.008, -0.008],
    c1_MCP: 0.34,
    c2_PIP_or_IP: 0.52,
    c3_DIP_or_BaseRoll: 0,
    yaw: side * 0.46,
    roll: 0,
    phalanxLengths: { proximal: 0.044, distal: 0.032 },
    thicknessScale: 1,
  },
  index: {
    mcpPos: [-side * 0.035, 0.034, -0.054],
    c1_MCP: 0.2,
    c2_PIP_or_IP: 0.38,
    c3_DIP_or_BaseRoll: 0.12,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.042, middle: 0.03, distal: 0.024 },
    thicknessScale: 1,
  },
  middle: {
    mcpPos: [-side * 0.009, 0.034, -0.054],
    c1_MCP: 0.2,
    c2_PIP_or_IP: 0.38,
    c3_DIP_or_BaseRoll: 0.12,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.045, middle: 0.032, distal: 0.025 },
    thicknessScale: 1,
  },
  ring: {
    mcpPos: [side * 0.015, 0.03, -0.05],
    c1_MCP: 0.85,
    c2_PIP_or_IP: 0.87,
    c3_DIP_or_BaseRoll: 0.44,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.042, middle: 0.03, distal: 0.024 },
    thicknessScale: 1,
  },
  pinky: {
    mcpPos: [side * 0.041, 0.03, -0.05],
    c1_MCP: 0.85,
    c2_PIP_or_IP: 0.87,
    c3_DIP_or_BaseRoll: 0.44,
    yaw: 0,
    roll: 0,
    phalanxLengths: { proximal: 0.036, middle: 0.026, distal: 0.02 },
    thicknessScale: 1,
  },
});

const makeWheelIK = (
  side: -1 | 1,
  shoulderY: number,
  shoulderZ: number,
  upperLen: number,
  foreLen: number
): ForearmIKConfig => ({
  shoulderLocal: [side * 0.16, shoulderY, shoulderZ],
  upperLen,
  foreLen,
  poleDir: [side * 0.16, -0.84, -0.1],
  bendShift: 0.85,
  wristOffset: [side * 0.004, 0.001, 0.022],
  cuffOffsetZ: -0.036,
  sleeveScale: 1,
});

const makeCarTaxiWheelIK = (
  side: -1 | 1,
  wristX: number,
  wristY = 0.0115,
  wristZ = 0.0455
): ForearmIKConfig => ({
  shoulderLocal: [side * 0.27, -0.38, -0.05],
  upperLen: 0.24,
  foreLen: 0.22,
  poleDir: [side * 0.38, -0.76, -0.1],
  bendShift: 0.45,
  wristOffset: [side * wristX, wristY, wristZ],
  cuffOffsetZ: -0.036,
  sleeveScale: 0.74,
});

const makeMarshrutkaIK = (side: -1 | 1): ForearmIKConfig => ({
  // Matched directly to WIZARD_RIG_3D bone lengths and shoulder/elbow proportions (meters)
  shoulderLocal: [side * 0.28, -0.35, -0.12],
  upperLen: 0.272,
  foreLen: 0.246,
  poleDir: [side * 0.24, -0.78, -0.1],
  bendShift: 0.45,
  wristOffset: [side * 0.0123, 0.0085, 0.0414],
  cuffOffsetZ: -0.032,
  sleeveScale: 0.8,
});

const makeBusIK = (side: -1 | 1): ForearmIKConfig => ({
  shoulderLocal: [side * 0.3, -0.37, -0.1],
  upperLen: 0.29,
  foreLen: 0.26,
  poleDir: [side * 0.42, -0.74, -0.1],
  bendShift: 0.45,
  wristOffset: [-side * 0.0081, 0.0123, 0.0446],
  cuffOffsetZ: -0.036,
  sleeveScale: 0.76,
});

const makeBarIK = (side: -1 | 1, shoulderX: number, wristZ = 0.05): ForearmIKConfig => ({
  shoulderLocal: [side * shoulderX, -0.24, 0.16],
  upperLen: 0.28,
  foreLen: 0.24,
  poleDir: [side * 0.22, -0.78, -0.08],
  bendShift: 0.35,
  wristOffset: [side * 0.006, 0.002, wristZ],
  cuffOffsetZ: 0.066,
  sleeveScale: 0.74,
});

export const LAB_BASE_VEHICLES: Record<LabVehicleId, VehicleHandTuning> = {
  moto: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, -0.43, -0.72],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'moto_clipon',
      gripWidth: 0.555,
      rightHand: {
        position: [0.555, -0.145, -0.34],
        rotation: [0.16, -0.36, -0.34],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.555, -0.145, -0.34],
        rotation: [0.16, 0.36, 0.34],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0, 0, 0], [0.095, 0.038, 0.11]),
      leftPalm: makePalm(1, 0, [0, 0, 0], [0.095, 0.038, 0.11]),
    },
    fingers: {
      rightFingers: makeMotoFingers(1),
      leftFingers: makeMotoFingers(-1),
    },
    ik: {
      left: {
        shoulderLocal: [-0.24, -0.22, 0.18],
        upperLen: 0.32,
        foreLen: 0.39,
        poleDir: [-0.26, -0.82, -0.1],
        bendShift: 0.25,
        wristOffset: [-0.012, 0.004, 0.072],
        cuffOffsetZ: 0.125,
        sleeveScale: 1,
      },
      right: {
        shoulderLocal: [0.24, -0.22, 0.18],
        upperLen: 0.32,
        foreLen: 0.39,
        poleDir: [0.26, -0.82, -0.1],
        bendShift: 0.25,
        wristOffset: [0.012, 0.004, 0.072],
        cuffOffsetZ: 0.125,
        sleeveScale: 1,
      },
    },
    anim: {
      steerMaxRad: 0.28,
      leanRollScale: 0.28,
      throttleTwistRad: 0.3,
      brakePullRad: 0.44,
      vibAmp: 0.0012,
      wristBreathAmp: 0.008,
    },
  },
  car: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'wheel',
      gripWidth: 0.1372,
      rightHand: {
        position: [0.1372, 0.0554, 0],
        rotation: [0.05, 0, -1.1868],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.1372, 0.0554, 0],
        rotation: [0.05, 0, 1.1868],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.05, 0, -1.1868], [0.064, 0.02, 0.048]),
      leftPalm: makePalm(1, 0, [0.05, 0, 1.1868], [0.064, 0.02, 0.048]),
    },
    fingers: {
      rightFingers: makeParallelFistFingers(1, 0.0175, 0.148),
      leftFingers: makeParallelFistFingers(-1, 0.0175, 0.148),
    },
    ik: {
      left: makeCarTaxiWheelIK(-1, 0.0105, 0.0115, 0.0455),
      right: makeCarTaxiWheelIK(1, 0.0105, 0.0115, 0.0455),
    },
    anim: {
      steerMaxRad: 1.15,
      leanRollScale: 0.04,
      throttleTwistRad: 0.05,
      brakePullRad: 0.08,
      vibAmp: 0.001,
      wristBreathAmp: 0.004,
    },
  },
  taxi: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'wheel',
      gripWidth: 0.1391,
      rightHand: {
        position: [0.1391, 0.0562, 0],
        rotation: [0.05, 0, -1.1868],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.1391, 0.0562, 0],
        rotation: [0.05, 0, 1.1868],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.05, 0, -1.1868], [0.064, 0.02, 0.048]),
      leftPalm: makePalm(1, 0, [0.05, 0, 1.1868], [0.064, 0.02, 0.048]),
    },
    fingers: {
      rightFingers: makeParallelFistFingers(1, 0.017, 0.15),
      leftFingers: makeParallelFistFingers(-1, 0.017, 0.15),
    },
    ik: {
      left: makeCarTaxiWheelIK(-1, 0.0096, 0.0115, 0.0452),
      right: makeCarTaxiWheelIK(1, 0.0096, 0.0115, 0.0452),
    },
    anim: {
      steerMaxRad: 1.15,
      leanRollScale: 0.04,
      throttleTwistRad: 0.04,
      brakePullRad: 0.08,
      vibAmp: 0.0011,
      wristBreathAmp: 0.004,
    },
  },
  marshrutka: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'wheel',
      gripWidth: 0.1354,
      rightHand: {
        position: [0.1354, 0.0547, 0],
        rotation: [0.05, 0, -1.1868],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.1354, 0.0547, 0],
        rotation: [0.05, 0, 1.1868],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.05, 0, -1.1868], [0.062, 0.022, 0.052], [1, 1, 1.02]),
      leftPalm: makePalm(1, 0, [0.05, 0, 1.1868], [0.062, 0.022, 0.052], [1, 1, 1.02]),
    },
    fingers: {
      rightFingers: makeMarshrutkaMotoFistFingers(1),
      leftFingers: makeMarshrutkaMotoFistFingers(-1),
    },
    ik: {
      left: makeMarshrutkaIK(-1),
      right: makeMarshrutkaIK(1),
    },
    anim: {
      steerMaxRad: 1.35,
      leanRollScale: 0.03,
      throttleTwistRad: 0.04,
      brakePullRad: 0.08,
      vibAmp: 0.0014,
      wristBreathAmp: 0.005,
    },
  },
  bus: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'wheel',
      gripWidth: 0.195,
      rightHand: {
        position: [0.195, 0.0633, 0],
        rotation: [0.05, 0, -1.2566],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.195, 0.0633, 0],
        rotation: [0.05, 0, 1.2566],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.05, 0, -1.2566], [0.064, 0.02, 0.048]),
      leftPalm: makePalm(1, 0, [0.05, 0, 1.2566], [0.064, 0.02, 0.048]),
    },
    fingers: {
      rightFingers: makeParallelFistFingers(1, 0.0165, 0.205),
      leftFingers: makeParallelFistFingers(-1, 0.0165, 0.205),
    },
    ik: {
      left: makeBusIK(-1),
      right: makeBusIK(1),
    },
    anim: {
      steerMaxRad: 1.45,
      leanRollScale: 0.022,
      throttleTwistRad: 0.035,
      brakePullRad: 0.075,
      vibAmp: 0.0016,
      wristBreathAmp: 0.004,
    },
  },
  quad: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'bar',
      gripWidth: 0.32,
      rightHand: {
        position: [0.32, 0.025, 0.012],
        rotation: [0.05, 0, 0],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.32, 0.025, 0.012],
        rotation: [0.05, 0, 0],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.05, 0, 0], [0.064, 0.02, 0.048]),
      leftPalm: makePalm(1, 0, [0.05, 0, 0], [0.064, 0.02, 0.048]),
    },
    fingers: {
      rightFingers: makeParallelFistFingers(1, 0.022, 0),
      leftFingers: makeParallelFistFingers(-1, 0.022, 0),
    },
    ik: {
      left: makeBarIK(-1, 0.22, 0.0526),
      right: makeBarIK(1, 0.22, 0.0526),
    },
    anim: {
      steerMaxRad: 0.38,
      leanRollScale: 0.14,
      throttleTwistRad: 0.18,
      brakePullRad: 0.22,
      vibAmp: 0.0018,
      wristBreathAmp: 0.006,
    },
  },
  moped: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'bar',
      gripWidth: 0.28,
      rightHand: {
        position: [0.28, 0.032, 0.012],
        rotation: [0.05, 0, 0],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.28, 0.032, 0.012],
        rotation: [0.05, 0, 0],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.05, 0, 0], [0.064, 0.02, 0.048]),
      leftPalm: makePalm(1, 0, [0.05, 0, 0], [0.064, 0.02, 0.048]),
    },
    fingers: {
      rightFingers: makeParallelFistFingers(1, 0.02, 0),
      leftFingers: makeParallelFistFingers(-1, 0.02, 0),
    },
    ik: {
      left: makeBarIK(-1, 0.2, 0.0506),
      right: makeBarIK(1, 0.2, 0.0506),
    },
    anim: {
      steerMaxRad: 0.42,
      leanRollScale: 0.2,
      throttleTwistRad: 0.22,
      brakePullRad: 0.24,
      vibAmp: 0.0015,
      wristBreathAmp: 0.006,
    },
  },
  escooter: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'bar',
      gripWidth: 0.22,
      rightHand: {
        position: [0.22, 0.02, 0],
        rotation: [0.05, 0, 0],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.22, 0.02, 0],
        rotation: [0.05, 0, 0],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.05, 0, 0], [0.064, 0.02, 0.048]),
      leftPalm: makePalm(1, 0, [0.05, 0, 0], [0.064, 0.02, 0.048]),
    },
    fingers: {
      rightFingers: makeParallelFistFingers(1, 0.019, 0),
      leftFingers: makeParallelFistFingers(-1, 0.019, 0),
    },
    ik: {
      left: makeBarIK(-1, 0.18, 0.0496),
      right: makeBarIK(1, 0.18, 0.0496),
    },
    anim: {
      steerMaxRad: 0.48,
      leanRollScale: 0.22,
      throttleTwistRad: 0.12,
      brakePullRad: 0.18,
      vibAmp: 0.001,
      wristBreathAmp: 0.005,
    },
  },
};

export const LAB_BASE_CHARACTER: CharacterLabTuning = {
  framing: {
    cameraFovDeg: 42,
    rootScale: 1,
    headScale: 1,
    torsoScaleXYZ: [1, 1, 1],
    hipHeightOffset: 0,
  },
  grip: {
    shoulderWidthMul: 1,
    armLengthMul: 1,
    legLengthMul: 1,
    handScaleMul: 1,
    footSizeMul: 1,
  },
  palms: {
    idleArmOffsetX: 0,
    idleArmOffsetY: 0,
    idleArmOffsetZ: 0,
    idleElbowBend: 0.52,
    elbowOutwardPole: 0.24,
  },
  fingers: {
    spineForwardPitch: 0,
    headLevelPitch: 0,
    pelvisYawScale: 1,
    kneeMinBend: 0.042,
    footToeOutRad: 0.1,
  },
  ik: {
    upperArmLen: 0.272,
    forearmLen: 0.246,
    thighLen: 0.42,
    shinLen: 0.415,
    shoulderBaseX: 0.28,
    hipRestY: 0.968,
  },
  anim: {
    strideLenMul: 1,
    strideLiftMul: 1,
    armSwingMul: 1,
    runArmBendAdd: 0,
    crouchDepthMul: 1,
    jumpHeightMeters: 0.82,
    idleBreathMul: 1,
  },
  appearance: { ...DEFAULT_PLAYER_APPEARANCE },
};

export const cloneVehicleTuning = (t: VehicleHandTuning): VehicleHandTuning => ({
  framing: {
    cameraFovDeg: t.framing.cameraFovDeg,
    rootPos: cloneVec3(t.framing.rootPos),
    rootRot: cloneVec3(t.framing.rootRot),
    scale: t.framing.scale,
  },
  grip: {
    gripStyle: t.grip.gripStyle,
    gripWidth: t.grip.gripWidth,
    rightHand: {
      position: cloneVec3(t.grip.rightHand.position),
      rotation: cloneVec3(t.grip.rightHand.rotation),
      scaleMultiplier: t.grip.rightHand.scaleMultiplier,
    },
    leftHand: {
      position: cloneVec3(t.grip.leftHand.position),
      rotation: cloneVec3(t.grip.leftHand.rotation),
      scaleMultiplier: t.grip.leftHand.scaleMultiplier,
    },
  },
  palms: {
    rightPalm: {
      ...t.palms.rightPalm,
      palmPitchYawRoll: cloneVec3(t.palms.rightPalm.palmPitchYawRoll),
      palmScaleXYZ: cloneVec3(t.palms.rightPalm.palmScaleXYZ),
      palmCoreBox: cloneVec3(t.palms.rightPalm.palmCoreBox),
      cuffPosOffset: cloneVec3(t.palms.rightPalm.cuffPosOffset),
    },
    leftPalm: {
      ...t.palms.leftPalm,
      palmPitchYawRoll: cloneVec3(t.palms.leftPalm.palmPitchYawRoll),
      palmScaleXYZ: cloneVec3(t.palms.leftPalm.palmScaleXYZ),
      palmCoreBox: cloneVec3(t.palms.leftPalm.palmCoreBox),
      cuffPosOffset: cloneVec3(t.palms.leftPalm.cuffPosOffset),
    },
  },
  fingers: {
    rightFingers: cloneFiveFingers(t.fingers.rightFingers),
    leftFingers: cloneFiveFingers(t.fingers.leftFingers),
  },
  ik: {
    left: {
      ...t.ik.left,
      shoulderLocal: cloneVec3(t.ik.left.shoulderLocal),
      poleDir: cloneVec3(t.ik.left.poleDir),
      wristOffset: cloneVec3(t.ik.left.wristOffset),
    },
    right: {
      ...t.ik.right,
      shoulderLocal: cloneVec3(t.ik.right.shoulderLocal),
      poleDir: cloneVec3(t.ik.right.poleDir),
      wristOffset: cloneVec3(t.ik.right.wristOffset),
    },
  },
  anim: { ...t.anim },
});

export const cloneCharacterTuning = (c: CharacterLabTuning): CharacterLabTuning => ({
  framing: {
    ...c.framing,
    torsoScaleXYZ: cloneVec3(c.framing.torsoScaleXYZ),
  },
  grip: { ...c.grip },
  palms: { ...c.palms },
  fingers: { ...c.fingers },
  ik: { ...c.ik },
  anim: { ...c.anim },
  appearance: { ...c.appearance },
});

export const createBaseLabStore = (): RigLabStore => {
  const vehicles = {} as Record<LabVehicleId, VehicleHandTuning>;
  for (const id of LAB_VEHICLE_ORDER) {
    vehicles[id] = cloneVehicleTuning(LAB_BASE_VEHICLES[id]);
  }
  return {
    version: 1,
    vehicles,
    character: cloneCharacterTuning(LAB_BASE_CHARACTER),
  };
};

export const cloneLabStore = (s: RigLabStore): RigLabStore => {
  const vehicles = {} as Record<LabVehicleId, VehicleHandTuning>;
  for (const id of LAB_VEHICLE_ORDER) {
    vehicles[id] = cloneVehicleTuning(s.vehicles[id] ?? LAB_BASE_VEHICLES[id]);
  }
  return {
    version: 1,
    vehicles,
    character: cloneCharacterTuning(s.character ?? LAB_BASE_CHARACTER),
  };
};

const isFiniteNum = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

const mergeNum = (val: unknown, fallback: number, min = -20, max = 20): number =>
  isFiniteNum(val) ? Math.max(min, Math.min(max, val)) : fallback;

const mergeVec3 = (val: unknown, fallback: Vec3, min = -20, max = 20): Vec3 => {
  if (!Array.isArray(val) || val.length !== 3) return cloneVec3(fallback);
  return [
    mergeNum(val[0], fallback[0], min, max),
    mergeNum(val[1], fallback[1], min, max),
    mergeNum(val[2], fallback[2], min, max),
  ];
};

const mergeFinger = (raw: unknown, base: FingerPoseConfig): FingerPoseConfig => {
  if (!raw || typeof raw !== 'object') return cloneFinger(base);
  const r = raw as Record<string, unknown>;
  const pl = (r.phalanxLengths ?? {}) as Record<string, unknown>;
  return {
    mcpPos: mergeVec3(r.mcpPos, base.mcpPos, -0.5, 0.5),
    c1_MCP: mergeNum(r.c1_MCP, base.c1_MCP, -Math.PI, Math.PI),
    c2_PIP_or_IP: mergeNum(r.c2_PIP_or_IP, base.c2_PIP_or_IP, -Math.PI, Math.PI),
    c3_DIP_or_BaseRoll: mergeNum(
      r.c3_DIP_or_BaseRoll,
      base.c3_DIP_or_BaseRoll,
      -Math.PI,
      Math.PI
    ),
    yaw: mergeNum(r.yaw, base.yaw, -Math.PI, Math.PI),
    roll: mergeNum(r.roll, base.roll, -Math.PI, Math.PI),
    phalanxLengths: {
      proximal: mergeNum(pl.proximal, base.phalanxLengths.proximal, 0.005, 0.2),
      ...(base.phalanxLengths.middle !== undefined
        ? { middle: mergeNum(pl.middle, base.phalanxLengths.middle, 0.005, 0.2) }
        : {}),
      distal: mergeNum(pl.distal, base.phalanxLengths.distal, 0.005, 0.2),
    },
    thicknessScale: mergeNum(r.thicknessScale, base.thicknessScale, 0.3, 2.5),
  };
};

export const mergeVehicleTuning = (
  raw: unknown,
  id: LabVehicleId
): VehicleHandTuning => {
  const base = cloneVehicleTuning(LAB_BASE_VEHICLES[id]);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, any>;
  const mergePalm = (p: unknown, b: PalmPoseConfig): PalmPoseConfig => {
    if (!p || typeof p !== 'object') return b;
    const o = p as Record<string, unknown>;
    return {
      handScaleTotal: mergeNum(o.handScaleTotal, b.handScaleTotal, 0.4, 2.2),
      curlBias: mergeNum(o.curlBias, b.curlBias, -1.2, 1.2),
      palmPitchYawRoll: mergeVec3(o.palmPitchYawRoll, b.palmPitchYawRoll, -Math.PI, Math.PI),
      palmScaleXYZ: mergeVec3(o.palmScaleXYZ, b.palmScaleXYZ, 0.4, 2.2),
      palmCoreBox: mergeVec3(o.palmCoreBox, b.palmCoreBox, 0.01, 0.3),
      cuffPosOffset: mergeVec3(o.cuffPosOffset, b.cuffPosOffset, -0.3, 0.3),
    };
  };
  const mergeIK = (ik: unknown, b: ForearmIKConfig): ForearmIKConfig => {
    if (!ik || typeof ik !== 'object') return b;
    const o = ik as Record<string, unknown>;
    return {
      shoulderLocal: mergeVec3(o.shoulderLocal, b.shoulderLocal, -1.5, 1.5),
      upperLen: mergeNum(o.upperLen, b.upperLen, 0.1, 0.8),
      foreLen: mergeNum(o.foreLen, b.foreLen, 0.1, 0.8),
      poleDir: mergeVec3(o.poleDir, b.poleDir, -2.5, 2.5),
      bendShift: mergeNum(o.bendShift, b.bendShift, -2.5, 2.5),
      wristOffset: mergeVec3(o.wristOffset, b.wristOffset, -0.3, 0.3),
      cuffOffsetZ: mergeNum(o.cuffOffsetZ, b.cuffOffsetZ, -0.3, 0.3),
      sleeveScale: mergeNum(o.sleeveScale, b.sleeveScale, 0.5, 2.0),
    };
  };
  const mergeFF = (ff: unknown, b: FiveFingersConfig): FiveFingersConfig => {
    if (!ff || typeof ff !== 'object') return b;
    const o = ff as Record<string, unknown>;
    return {
      thumb: mergeFinger(o.thumb, b.thumb),
      index: mergeFinger(o.index, b.index),
      middle: mergeFinger(o.middle, b.middle),
      ring: mergeFinger(o.ring, b.ring),
      pinky: mergeFinger(o.pinky, b.pinky),
    };
  };

  return {
    framing: {
      cameraFovDeg: mergeNum(r.framing?.cameraFovDeg, base.framing.cameraFovDeg, 25, 110),
      rootPos: mergeVec3(r.framing?.rootPos, base.framing.rootPos, -2, 2),
      rootRot: mergeVec3(r.framing?.rootRot, base.framing.rootRot, -Math.PI, Math.PI),
      scale: mergeNum(r.framing?.scale, base.framing.scale, 0.5, 2.0),
    },
    grip: {
      gripStyle: base.grip.gripStyle,
      gripWidth: mergeNum(r.grip?.gripWidth, base.grip.gripWidth, 0.05, 1.0),
      rightHand: {
        position: mergeVec3(r.grip?.rightHand?.position, base.grip.rightHand.position, -1.5, 1.5),
        rotation: mergeVec3(r.grip?.rightHand?.rotation, base.grip.rightHand.rotation, -Math.PI, Math.PI),
        scaleMultiplier: mergeNum(
          r.grip?.rightHand?.scaleMultiplier,
          base.grip.rightHand.scaleMultiplier,
          0.4,
          2.2
        ),
      },
      leftHand: {
        position: mergeVec3(r.grip?.leftHand?.position, base.grip.leftHand.position, -1.5, 1.5),
        rotation: mergeVec3(r.grip?.leftHand?.rotation, base.grip.leftHand.rotation, -Math.PI, Math.PI),
        scaleMultiplier: mergeNum(
          r.grip?.leftHand?.scaleMultiplier,
          base.grip.leftHand.scaleMultiplier,
          0.4,
          2.2
        ),
      },
    },
    palms: {
      rightPalm: mergePalm(r.palms?.rightPalm, base.palms.rightPalm),
      leftPalm: mergePalm(r.palms?.leftPalm, base.palms.leftPalm),
    },
    fingers: {
      rightFingers: mergeFF(r.fingers?.rightFingers, base.fingers.rightFingers),
      leftFingers: mergeFF(r.fingers?.leftFingers, base.fingers.leftFingers),
    },
    ik: {
      left: mergeIK(r.ik?.left, base.ik.left),
      right: mergeIK(r.ik?.right, base.ik.right),
    },
    anim: {
      steerMaxRad: mergeNum(r.anim?.steerMaxRad, base.anim.steerMaxRad, 0.05, 2.4),
      leanRollScale: mergeNum(r.anim?.leanRollScale, base.anim.leanRollScale, 0, 1.2),
      throttleTwistRad: mergeNum(r.anim?.throttleTwistRad, base.anim.throttleTwistRad, 0, 1.2),
      brakePullRad: mergeNum(r.anim?.brakePullRad, base.anim.brakePullRad, 0, 1.2),
      vibAmp: mergeNum(r.anim?.vibAmp, base.anim.vibAmp, 0, 0.02),
      wristBreathAmp: mergeNum(r.anim?.wristBreathAmp, base.anim.wristBreathAmp, 0, 0.05),
    },
  };
};

export const mergeCharacterTuning = (raw: unknown): CharacterLabTuning => {
  const base = cloneCharacterTuning(LAB_BASE_CHARACTER);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, any>;
  return {
    framing: {
      cameraFovDeg: mergeNum(r.framing?.cameraFovDeg, base.framing.cameraFovDeg, 24, 90),
      rootScale: mergeNum(r.framing?.rootScale, base.framing.rootScale, 0.6, 1.6),
      headScale: mergeNum(r.framing?.headScale, base.framing.headScale, 0.6, 1.6),
      torsoScaleXYZ: mergeVec3(r.framing?.torsoScaleXYZ, base.framing.torsoScaleXYZ, 0.6, 1.6),
      hipHeightOffset: mergeNum(r.framing?.hipHeightOffset, base.framing.hipHeightOffset, -0.35, 0.35),
    },
    grip: {
      shoulderWidthMul: mergeNum(r.grip?.shoulderWidthMul, base.grip.shoulderWidthMul, 0.7, 1.5),
      armLengthMul: mergeNum(r.grip?.armLengthMul, base.grip.armLengthMul, 0.7, 1.5),
      legLengthMul: mergeNum(r.grip?.legLengthMul, base.grip.legLengthMul, 0.7, 1.5),
      handScaleMul: mergeNum(r.grip?.handScaleMul, base.grip.handScaleMul, 0.6, 1.6),
      footSizeMul: mergeNum(r.grip?.footSizeMul, base.grip.footSizeMul, 0.7, 1.5),
    },
    palms: {
      idleArmOffsetX: mergeNum(r.palms?.idleArmOffsetX, base.palms.idleArmOffsetX, -0.2, 0.2),
      idleArmOffsetY: mergeNum(r.palms?.idleArmOffsetY, base.palms.idleArmOffsetY, -0.2, 0.2),
      idleArmOffsetZ: mergeNum(r.palms?.idleArmOffsetZ, base.palms.idleArmOffsetZ, -0.2, 0.2),
      idleElbowBend: mergeNum(r.palms?.idleElbowBend, base.palms.idleElbowBend, 0.05, 1.8),
      elbowOutwardPole: mergeNum(r.palms?.elbowOutwardPole, base.palms.elbowOutwardPole, -0.4, 1.2),
    },
    fingers: {
      spineForwardPitch: mergeNum(r.fingers?.spineForwardPitch, base.fingers.spineForwardPitch, -0.6, 0.6),
      headLevelPitch: mergeNum(r.fingers?.headLevelPitch, base.fingers.headLevelPitch, -0.6, 0.6),
      pelvisYawScale: mergeNum(r.fingers?.pelvisYawScale, base.fingers.pelvisYawScale, 0, 2.2),
      kneeMinBend: mergeNum(r.fingers?.kneeMinBend, base.fingers.kneeMinBend, 0, 0.6),
      footToeOutRad: mergeNum(r.fingers?.footToeOutRad, base.fingers.footToeOutRad, -0.4, 0.6),
    },
    ik: {
      upperArmLen: mergeNum(r.ik?.upperArmLen, base.ik.upperArmLen, 0.16, 0.45),
      forearmLen: mergeNum(r.ik?.forearmLen, base.ik.forearmLen, 0.16, 0.42),
      thighLen: mergeNum(r.ik?.thighLen, base.ik.thighLen, 0.25, 0.65),
      shinLen: mergeNum(r.ik?.shinLen, base.ik.shinLen, 0.25, 0.65),
      shoulderBaseX: mergeNum(r.ik?.shoulderBaseX, base.ik.shoulderBaseX, 0.16, 0.46),
      hipRestY: mergeNum(r.ik?.hipRestY, base.ik.hipRestY, 0.65, 1.3),
    },
    anim: {
      strideLenMul: mergeNum(r.anim?.strideLenMul, base.anim.strideLenMul, 0.4, 2.0),
      strideLiftMul: mergeNum(r.anim?.strideLiftMul, base.anim.strideLiftMul, 0.4, 2.2),
      armSwingMul: mergeNum(r.anim?.armSwingMul, base.anim.armSwingMul, 0, 2.2),
      runArmBendAdd: mergeNum(r.anim?.runArmBendAdd, base.anim.runArmBendAdd, -0.6, 0.8),
      crouchDepthMul: mergeNum(r.anim?.crouchDepthMul, base.anim.crouchDepthMul, 0.4, 1.6),
      jumpHeightMeters: mergeNum(r.anim?.jumpHeightMeters, base.anim.jumpHeightMeters, 0.2, 1.8),
      idleBreathMul: mergeNum(r.anim?.idleBreathMul, base.anim.idleBreathMul, 0, 3.0),
    },
    appearance:
      r.appearance && typeof r.appearance === 'object'
        ? { ...base.appearance, ...r.appearance }
        : { ...base.appearance },
  };
};

export const validateAndMergeLabImport = (raw: unknown): RigLabStore => {
  const base = createBaseLabStore();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, any>;
  for (const id of LAB_VEHICLE_ORDER) {
    if (r.vehicles?.[id]) {
      const candidate = mergeVehicleTuning(r.vehicles[id], id);
      const isLegacyMarshrutka =
        id === 'marshrutka' &&
        ((approxEq(candidate.ik.left.upperLen, 0.28, 0.002) &&
          approxEq(candidate.ik.left.foreLen, 0.25, 0.002)) ||
          Math.abs(candidate.fingers.rightFingers.thumb.roll) > 1.5 ||
          candidate.fingers.rightFingers.thumb.c1_MCP < -1.0 ||
          (approxEq(candidate.grip.rightHand.position[1], 0.002, 0.002) &&
            candidate.palms.rightPalm.palmPitchYawRoll[1] > 0) ||
          (approxEq(candidate.grip.rightHand.position[1], 0.0451, 0.002) &&
            approxEq(candidate.palms.rightPalm.curlBias, 0.04, 0.002)) ||
          Math.abs(candidate.fingers.rightFingers.index.yaw) > 0.12 ||
          (approxEq(candidate.ik.left.sleeveScale, 0.72, 0.005) &&
            approxEq(candidate.fingers.rightFingers.pinky.thicknessScale, 1, 0.01)));
      const isLegacyWheel =
        isLegacyMarshrutka ||
        ((id === 'car' || id === 'taxi' || id === 'bus') &&
          (approxEq(candidate.ik.left.shoulderLocal[0], -0.16, 0.005) ||
            candidate.palms.rightPalm.palmPitchYawRoll[1] !== 0 ||
            candidate.fingers.rightFingers.thumb.c1_MCP < -1.0 ||
            Math.abs(candidate.fingers.rightFingers.thumb.roll) > 1.5 ||
            approxEq(candidate.ik.left.sleeveScale, 1, 0.01))) ||
        ((id === 'quad' || id === 'moped' || id === 'escooter') &&
          (approxEq(candidate.ik.left.sleeveScale, 1, 0.01) ||
            approxEq(candidate.fingers.rightFingers.index.c1_MCP, 0.9, 0.02) &&
              approxEq(candidate.fingers.rightFingers.index.c2_PIP_or_IP, 0.84, 0.02)));
      if (!isLegacyWheel) {
        base.vehicles[id] = candidate;
      }
    }
  }
  if (r.character) {
    base.character = mergeCharacterTuning(r.character);
  }
  return base;
};

export const loadAppliedLabStore = (): RigLabStore => {
  if (typeof window === 'undefined') return createBaseLabStore();
  try {
    const raw = window.localStorage.getItem(LAB_STORAGE_KEY);
    if (!raw) return createBaseLabStore();
    return validateAndMergeLabImport(JSON.parse(raw));
  } catch {
    return createBaseLabStore();
  }
};

export const saveAppliedLabStore = (store: RigLabStore): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
};

export const approxEq = (a: number, b: number, eps = 1e-4) => Math.abs(a - b) <= eps;

export const hasFingersDiff = (a: FiveFingersConfig, b: FiveFingersConfig): boolean =>
  LAB_FINGER_ORDER.some((name) => {
    const fa = a[name];
    const fb = b[name];
    return (
      !approxEq(fa.c1_MCP, fb.c1_MCP) ||
      !approxEq(fa.c2_PIP_or_IP, fb.c2_PIP_or_IP) ||
      !approxEq(fa.c3_DIP_or_BaseRoll, fb.c3_DIP_or_BaseRoll) ||
      !approxEq(fa.yaw, fb.yaw) ||
      !approxEq(fa.roll, fb.roll) ||
      !approxEq(fa.thicknessScale, fb.thicknessScale) ||
      !approxEq(fa.mcpPos[0], fb.mcpPos[0]) ||
      !approxEq(fa.mcpPos[1], fb.mcpPos[1]) ||
      !approxEq(fa.mcpPos[2], fb.mcpPos[2]) ||
      !approxEq(fa.phalanxLengths.proximal, fb.phalanxLengths.proximal) ||
      !approxEq(fa.phalanxLengths.distal, fb.phalanxLengths.distal) ||
      (fa.phalanxLengths.middle !== undefined &&
        fb.phalanxLengths.middle !== undefined &&
        !approxEq(fa.phalanxLengths.middle, fb.phalanxLengths.middle))
    );
  });

export const hasVehicleDiff = (a: VehicleHandTuning, b: VehicleHandTuning): boolean =>
  JSON.stringify(a) !== JSON.stringify(b);

export const hasCharacterDiff = (a: CharacterLabTuning, b: CharacterLabTuning): boolean =>
  JSON.stringify(a) !== JSON.stringify(b);

export const hasStoreDiff = (a: RigLabStore, b: RigLabStore): boolean => {
  for (const id of LAB_VEHICLE_ORDER) {
    if (hasVehicleDiff(a.vehicles[id], b.vehicles[id])) return true;
  }
  return hasCharacterDiff(a.character, b.character);
};
