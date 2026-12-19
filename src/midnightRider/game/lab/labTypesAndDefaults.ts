import { DEFAULT_PLAYER_APPEARANCE, PlayerAppearanceConfig } from '../types';

export type LabVehicleId =
  | 'moto'
  | 'car'
  | 'taxi'
  | 'marshrutka'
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
  palmCoreBox: Vec3 = [0.072, 0.024, 0.088]
): PalmPoseConfig => ({
  handScaleTotal,
  curlBias,
  palmPitchYawRoll: cloneVec3(pitchYawRoll),
  palmScaleXYZ: [1, 1, 1],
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

const makeBarIK = (side: -1 | 1, shoulderX: number): ForearmIKConfig => ({
  shoulderLocal: [side * shoulderX, -0.24, 0.16],
  upperLen: 0.28,
  foreLen: 0.24,
  poleDir: [side * 0.22, -0.78, -0.08],
  bendShift: 0.35,
  wristOffset: [side * 0.005, 0.002, 0.026],
  cuffOffsetZ: 0.066,
  sleeveScale: 1,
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
      gripWidth: 0.145,
      rightHand: {
        position: [0.145, 0.012, 0.008],
        rotation: [0.12, -0.1, -1.18],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.145, 0.012, 0.008],
        rotation: [0.12, 0.1, 1.18],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.12, -0.1, -1.18], [0.056, 0.022, 0.068]),
      leftPalm: makePalm(1, 0, [0.12, 0.1, 1.18], [0.056, 0.022, 0.068]),
    },
    fingers: {
      rightFingers: makeWheelFingers(1),
      leftFingers: makeWheelFingers(-1),
    },
    ik: {
      left: makeWheelIK(-1, -0.36, -0.06, 0.27, 0.19),
      right: makeWheelIK(1, -0.36, -0.06, 0.27, 0.19),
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
      gripWidth: 0.147,
      rightHand: {
        position: [0.147, 0.012, 0.008],
        rotation: [0.12, -0.1, -1.18],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.147, 0.012, 0.008],
        rotation: [0.12, 0.1, 1.18],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.12, -0.1, -1.18], [0.056, 0.022, 0.068]),
      leftPalm: makePalm(1, 0, [0.12, 0.1, 1.18], [0.056, 0.022, 0.068]),
    },
    fingers: {
      rightFingers: makeWheelFingers(1),
      leftFingers: makeWheelFingers(-1),
    },
    ik: {
      left: makeWheelIK(-1, -0.36, -0.06, 0.27, 0.19),
      right: makeWheelIK(1, -0.36, -0.06, 0.27, 0.19),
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
      gripWidth: 0.143,
      rightHand: {
        position: [0.143, 0.002, 0.004],
        rotation: [0.12, -0.1, -1.18],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.143, 0.002, 0.004],
        rotation: [0.12, 0.1, 1.18],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0.12, -0.1, -1.18], [0.056, 0.022, 0.068]),
      leftPalm: makePalm(1, 0, [0.12, 0.1, 1.18], [0.056, 0.022, 0.068]),
    },
    fingers: {
      rightFingers: makeWheelFingers(1),
      leftFingers: makeWheelFingers(-1),
    },
    ik: {
      left: makeWheelIK(-1, -0.38, -0.07, 0.36, 0.23),
      right: makeWheelIK(1, -0.38, -0.07, 0.36, 0.23),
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
  quad: {
    framing: {
      cameraFovDeg: 62,
      rootPos: [0, 0, 0],
      rootRot: [0, 0, 0],
      scale: 1,
    },
    grip: {
      gripStyle: 'bar',
      gripWidth: 0.31,
      rightHand: {
        position: [0.31, 0.038, 0.022],
        rotation: [0, 0, 0],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.31, 0.038, 0.022],
        rotation: [0, 0, 0],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0, 0, 0], [0.064, 0.024, 0.072]),
      leftPalm: makePalm(1, 0, [0, 0, 0], [0.064, 0.024, 0.072]),
    },
    fingers: {
      rightFingers: makeBarFingers(1),
      leftFingers: makeBarFingers(-1),
    },
    ik: {
      left: makeBarIK(-1, 0.22),
      right: makeBarIK(1, 0.22),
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
      gripWidth: 0.275,
      rightHand: {
        position: [0.275, 0.044, 0.02],
        rotation: [0, 0, 0],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.275, 0.044, 0.02],
        rotation: [0, 0, 0],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0, 0, 0], [0.064, 0.024, 0.072]),
      leftPalm: makePalm(1, 0, [0, 0, 0], [0.064, 0.024, 0.072]),
    },
    fingers: {
      rightFingers: makeBarFingers(1),
      leftFingers: makeBarFingers(-1),
    },
    ik: {
      left: makeBarIK(-1, 0.2),
      right: makeBarIK(1, 0.2),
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
      gripWidth: 0.215,
      rightHand: {
        position: [0.215, 0.034, 0.012],
        rotation: [0, 0, 0],
        scaleMultiplier: 1,
      },
      leftHand: {
        position: [-0.215, 0.034, 0.012],
        rotation: [0, 0, 0],
        scaleMultiplier: 1,
      },
    },
    palms: {
      rightPalm: makePalm(1, 0, [0, 0, 0], [0.064, 0.024, 0.072]),
      leftPalm: makePalm(1, 0, [0, 0, 0], [0.064, 0.024, 0.072]),
    },
    fingers: {
      rightFingers: makeBarFingers(1),
      leftFingers: makeBarFingers(-1),
    },
    ik: {
      left: makeBarIK(-1, 0.18),
      right: makeBarIK(1, 0.18),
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
      base.vehicles[id] = mergeVehicleTuning(r.vehicles[id], id);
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
