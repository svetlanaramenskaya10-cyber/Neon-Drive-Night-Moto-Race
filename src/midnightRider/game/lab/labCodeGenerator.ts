import {
  CharacterLabTuning,
  FingerPoseConfig,
  FiveFingersConfig,
  LAB_BASE_CHARACTER,
  LAB_BASE_VEHICLES,
  LAB_FINGER_ORDER,
  LAB_VEHICLE_META,
  LabFingerName,
  LabVehicleId,
  Vec3,
  VehicleHandTuning,
} from './labTypesAndDefaults';

export type LabCodeSectionId =
  | 'framing'
  | 'hands'
  | 'palms'
  | 'fingers'
  | 'ik'
  | 'anim';

export const LAB_CODE_SECTIONS: ReadonlyArray<{
  id: LabCodeSectionId;
  label: string;
}> = [
  { id: 'framing', label: 'Ракурс' },
  { id: 'hands', label: 'Кисти' },
  { id: 'palms', label: 'Ладони' },
  { id: 'fingers', label: '5 пальцев' },
  { id: 'ik', label: 'Предплечья IK' },
  { id: 'anim', label: 'Анимации' },
];

const fmt = (n: number): string => {
  if (!Number.isFinite(n)) return '0';
  const r = Math.round(n * 10000) / 10000;
  return Object.is(r, -0) ? '0' : String(r);
};

const fmtV = (v: Vec3): string => `[${fmt(v[0])}, ${fmt(v[1])}, ${fmt(v[2])}]`;

const eq = (a: number, b: number) => Math.abs(a - b) < 1e-4;
const eqV = (a: Vec3, b: Vec3) => eq(a[0], b[0]) && eq(a[1], b[1]) && eq(a[2], b[2]);

const baseNote = (cur: number, base: number, extra = '') =>
  eq(cur, base)
    ? `// (база)${extra ? ` // ${extra}` : ''}`
    : `// база: ${fmt(base)}${extra ? ` // ${extra}` : ''}`;

const baseNoteV = (cur: Vec3, base: Vec3, extra = '') =>
  eqV(cur, base)
    ? `// (база)${extra ? ` // ${extra}` : ''}`
    : `// база: ${fmtV(base)}${extra ? ` // ${extra}` : ''}`;

const FINGER_COMMENTS: Record<LabFingerName, string> = {
  thumb: 'Большой палец · 2 сустава: MCP -> IP',
  index: 'Указательный палец · 3 сустава: MCP -> PIP -> DIP',
  middle: 'Средний палец · 3 сустава: MCP -> PIP -> DIP',
  ring: 'Безымянный палец · 3 сустава: MCP -> PIP -> DIP',
  pinky: 'Мизинец · 3 сустава: MCP -> PIP -> DIP',
};

const formatFingerBlock = (
  name: LabFingerName,
  f: FingerPoseConfig,
  b: FingerPoseConfig
): string => {
  const plCur =
    f.phalanxLengths.middle !== undefined
      ? `{ proximal: ${fmt(f.phalanxLengths.proximal)}, middle: ${fmt(f.phalanxLengths.middle)}, distal: ${fmt(f.phalanxLengths.distal)} }`
      : `{ proximal: ${fmt(f.phalanxLengths.proximal)}, distal: ${fmt(f.phalanxLengths.distal)} }`;
  const plBase =
    b.phalanxLengths.middle !== undefined
      ? `[${fmt(b.phalanxLengths.proximal)}, ${fmt(b.phalanxLengths.middle)}, ${fmt(b.phalanxLengths.distal)}]`
      : `[${fmt(b.phalanxLengths.proximal)}, ${fmt(b.phalanxLengths.distal)}]`;
  return `    ${name}: { // ${FINGER_COMMENTS[name]}
      mcpPos: ${fmtV(f.mcpPos)}, ${baseNoteV(f.mcpPos, b.mcpPos)}
      c1_MCP: ${fmt(f.c1_MCP)}, ${baseNote(f.c1_MCP, b.c1_MCP)}
      c2_PIP_or_IP: ${fmt(f.c2_PIP_or_IP)}, ${baseNote(f.c2_PIP_or_IP, b.c2_PIP_or_IP)}
      c3_DIP_or_BaseRoll: ${fmt(f.c3_DIP_or_BaseRoll)}, ${baseNote(f.c3_DIP_or_BaseRoll, b.c3_DIP_or_BaseRoll)}
      yaw: ${fmt(f.yaw)}, ${baseNote(f.yaw, b.yaw)}
      roll: ${fmt(f.roll)}, ${baseNote(f.roll, b.roll)}
      phalanxLengths: ${plCur}, // база: ${plBase}
      thicknessScale: ${fmt(f.thicknessScale)}, ${baseNote(f.thicknessScale, b.thicknessScale)}
    },`;
};

const formatFiveFingers = (
  cur: FiveFingersConfig,
  base: FiveFingersConfig
): string => LAB_FINGER_ORDER.map((n) => formatFingerBlock(n, cur[n], base[n])).join('\n');

export function generateVehicleHandCode(
  vehicleId: LabVehicleId,
  tuning: VehicleHandTuning,
  activeSections: ReadonlySet<LabCodeSectionId>
): string {
  const meta = LAB_VEHICLE_META[vehicleId];
  const base = LAB_BASE_VEHICLES[vehicleId];
  const suf = meta.specConstSuffix;
  const parts: string[] = [];

  parts.push(
    `// ============================================================================
// ПОЛНАЯ СПЕЦИФИКАЦИЯ РУК НА ТРАНСПОРТЕ: ${meta.label} (${vehicleId})
// Категория: ${meta.category === 'wheel' ? 'РУЛЬ-КОЛЕСО' : 'РУЛЬ-ПАЛКА'} | Стиль хвата: ${meta.gripStyle}
// Все числа ниже — ЖИВЫЕ итоговые значения с ползунков (с базой в комментариях).
// ============================================================================`
  );

  if (activeSections.has('framing')) {
    parts.push(
      `
// === 1. РАКУРС ОТ 1-ГО ЛИЦА И КАМЕРА КОКПИТА ===
export const VIEWMODEL_FRAMING_${suf} = {
  cameraFovDeg: ${fmt(tuning.framing.cameraFovDeg)}, ${baseNote(tuning.framing.cameraFovDeg, base.framing.cameraFovDeg)}
  rootPos: ${fmtV(tuning.framing.rootPos)}, ${baseNoteV(tuning.framing.rootPos, base.framing.rootPos)}
  rootRot: ${fmtV(tuning.framing.rootRot)}, ${baseNoteV(tuning.framing.rootRot, base.framing.rootRot)}
  vmScale: ${fmt(tuning.framing.scale)}, ${baseNote(tuning.framing.scale, base.framing.scale, 'единый масштаб кокпита и рук')}
};`
    );
  }

  if (activeSections.has('hands')) {
    parts.push(
      `
// === 2. ПОЗИЦИЯ КИСТЕЙ НА РУЛЕ И ПРОФИЛЬ ХВАТА ===
export const GRIP_PLACEMENT_${suf} = {
  gripStyle: '${tuning.grip.gripStyle}',
  gripWidth: ${fmt(tuning.grip.gripWidth)}, ${baseNote(tuning.grip.gripWidth, base.grip.gripWidth)}
  rightHandOnControl: {
    position: ${fmtV(tuning.grip.rightHand.position)}, ${baseNoteV(tuning.grip.rightHand.position, base.grip.rightHand.position)}
    rotation: ${fmtV(tuning.grip.rightHand.rotation)}, ${baseNoteV(tuning.grip.rightHand.rotation, base.grip.rightHand.rotation)}
    scaleMultiplier: ${fmt(tuning.grip.rightHand.scaleMultiplier)}, ${baseNote(tuning.grip.rightHand.scaleMultiplier, base.grip.rightHand.scaleMultiplier)}
  },
  leftHandOnControl: {
    position: ${fmtV(tuning.grip.leftHand.position)}, ${baseNoteV(tuning.grip.leftHand.position, base.grip.leftHand.position)}
    rotation: ${fmtV(tuning.grip.leftHand.rotation)}, ${baseNoteV(tuning.grip.leftHand.rotation, base.grip.leftHand.rotation)}
    scaleMultiplier: ${fmt(tuning.grip.leftHand.scaleMultiplier)}, ${baseNote(tuning.grip.leftHand.scaleMultiplier, base.grip.leftHand.scaleMultiplier)}
  },
};`
    );
  }

  if (activeSections.has('palms')) {
    parts.push(
      `
// === 3. КУЛАКИ, ЛАДОНИ И МАНЖЕТЫ ПЕРЧАТОК ===
export const PALM_AND_CUFF_${suf} = {
  rightPalm: {
    handScaleTotal: ${fmt(tuning.palms.rightPalm.handScaleTotal)}, ${baseNote(tuning.palms.rightPalm.handScaleTotal, base.palms.rightPalm.handScaleTotal)}
    curlBias: ${fmt(tuning.palms.rightPalm.curlBias)}, ${baseNote(tuning.palms.rightPalm.curlBias, base.palms.rightPalm.curlBias)}
    palmPitchYawRoll: ${fmtV(tuning.palms.rightPalm.palmPitchYawRoll)}, ${baseNoteV(tuning.palms.rightPalm.palmPitchYawRoll, base.palms.rightPalm.palmPitchYawRoll)}
    palmScaleXYZ: ${fmtV(tuning.palms.rightPalm.palmScaleXYZ)}, ${baseNoteV(tuning.palms.rightPalm.palmScaleXYZ, base.palms.rightPalm.palmScaleXYZ, '[ширина, толщина, длина]')}
    palmCoreBox: ${fmtV(tuning.palms.rightPalm.palmCoreBox)},
    cuffPosOffset: ${fmtV(tuning.palms.rightPalm.cuffPosOffset)}, ${baseNoteV(tuning.palms.rightPalm.cuffPosOffset, base.palms.rightPalm.cuffPosOffset)}
  },
  leftPalm: {
    handScaleTotal: ${fmt(tuning.palms.leftPalm.handScaleTotal)}, ${baseNote(tuning.palms.leftPalm.handScaleTotal, base.palms.leftPalm.handScaleTotal)}
    curlBias: ${fmt(tuning.palms.leftPalm.curlBias)}, ${baseNote(tuning.palms.leftPalm.curlBias, base.palms.leftPalm.curlBias)}
    palmPitchYawRoll: ${fmtV(tuning.palms.leftPalm.palmPitchYawRoll)}, ${baseNoteV(tuning.palms.leftPalm.palmPitchYawRoll, base.palms.leftPalm.palmPitchYawRoll)}
    palmScaleXYZ: ${fmtV(tuning.palms.leftPalm.palmScaleXYZ)}, ${baseNoteV(tuning.palms.leftPalm.palmScaleXYZ, base.palms.leftPalm.palmScaleXYZ, '[ширина, толщина, длина]')}
    palmCoreBox: ${fmtV(tuning.palms.leftPalm.palmCoreBox)},
    cuffPosOffset: ${fmtV(tuning.palms.leftPalm.cuffPosOffset)}, ${baseNoteV(tuning.palms.leftPalm.cuffPosOffset, base.palms.leftPalm.cuffPosOffset)}
  },
};`
    );
  }

  if (activeSections.has('fingers')) {
    parts.push(
      `
// === 4. ВСЕ 5 ПАЛЬЦЕВ ОБЕИХ РУК (СУСТАВЫ, СМЕЩЕНИЯ, ДЛИНА И ТОЛЩИНА) ===
export const FINGERS_POSE_${suf} = {
  // --- ПРАВАЯ РУКА ---
  rightFingers: {
${formatFiveFingers(tuning.fingers.rightFingers, base.fingers.rightFingers)}
  },
  // --- ЛЕВАЯ РУКА ---
  leftFingers: {
${formatFiveFingers(tuning.fingers.leftFingers, base.fingers.leftFingers)}
  },
};`
    );
  }

  if (activeSections.has('ik')) {
    parts.push(
      `
// === 5. ПРЕДПЛЕЧЬЯ, ЛОКТИ И ПЛЕЧЕВАЯ 2-КОСТНАЯ IK ===
// poleXEff = poleDir.x + liftBias * bendShift  (вынос локтя наружу при повороте руля)
export const FOREARMS_AND_IK_${suf} = {
  leftArm: {
    shoulderLocal: ${fmtV(tuning.ik.left.shoulderLocal)}, ${baseNoteV(tuning.ik.left.shoulderLocal, base.ik.left.shoulderLocal)}
    upperLen: ${fmt(tuning.ik.left.upperLen)}, ${baseNote(tuning.ik.left.upperLen, base.ik.left.upperLen)}
    foreLen: ${fmt(tuning.ik.left.foreLen)}, ${baseNote(tuning.ik.left.foreLen, base.ik.left.foreLen)}
    poleDir: ${fmtV(tuning.ik.left.poleDir)}, ${baseNoteV(tuning.ik.left.poleDir, base.ik.left.poleDir)}
    bendShift: ${fmt(tuning.ik.left.bendShift)}, ${baseNote(tuning.ik.left.bendShift, base.ik.left.bendShift)}
    wristOffset: ${fmtV(tuning.ik.left.wristOffset)}, ${baseNoteV(tuning.ik.left.wristOffset, base.ik.left.wristOffset)}
    cuffOffsetZ: ${fmt(tuning.ik.left.cuffOffsetZ)}, ${baseNote(tuning.ik.left.cuffOffsetZ, base.ik.left.cuffOffsetZ)}
    sleeveScale: ${fmt(tuning.ik.left.sleeveScale)}, ${baseNote(tuning.ik.left.sleeveScale, base.ik.left.sleeveScale)}
  },
  rightArm: {
    shoulderLocal: ${fmtV(tuning.ik.right.shoulderLocal)}, ${baseNoteV(tuning.ik.right.shoulderLocal, base.ik.right.shoulderLocal)}
    upperLen: ${fmt(tuning.ik.right.upperLen)}, ${baseNote(tuning.ik.right.upperLen, base.ik.right.upperLen)}
    foreLen: ${fmt(tuning.ik.right.foreLen)}, ${baseNote(tuning.ik.right.foreLen, base.ik.right.foreLen)}
    poleDir: ${fmtV(tuning.ik.right.poleDir)}, ${baseNoteV(tuning.ik.right.poleDir, base.ik.right.poleDir)}
    bendShift: ${fmt(tuning.ik.right.bendShift)}, ${baseNote(tuning.ik.right.bendShift, base.ik.right.bendShift)}
    wristOffset: ${fmtV(tuning.ik.right.wristOffset)}, ${baseNoteV(tuning.ik.right.wristOffset, base.ik.right.wristOffset)}
    cuffOffsetZ: ${fmt(tuning.ik.right.cuffOffsetZ)}, ${baseNote(tuning.ik.right.cuffOffsetZ, base.ik.right.cuffOffsetZ)}
    sleeveScale: ${fmt(tuning.ik.right.sleeveScale)}, ${baseNote(tuning.ik.right.sleeveScale, base.ik.right.sleeveScale)}
  },
};`
    );
  }

  if (activeSections.has('anim')) {
    parts.push(
      `
// === 6. ПРАВИЛА АНИМАЦИИ (РУЛЕНИЕ / ГАЗ / ТОРМОЗ / ВИБРАЦИЯ) ===
export const ANIMATION_RULES_${suf} = {
  steerMaxRad: ${fmt(tuning.anim.steerMaxRad)}, ${baseNote(tuning.anim.steerMaxRad, base.anim.steerMaxRad)}
  leanRollScale: ${fmt(tuning.anim.leanRollScale)}, ${baseNote(tuning.anim.leanRollScale, base.anim.leanRollScale)}
  throttleTwistRad: ${fmt(tuning.anim.throttleTwistRad)}, ${baseNote(tuning.anim.throttleTwistRad, base.anim.throttleTwistRad)}
  brakePullRad: ${fmt(tuning.anim.brakePullRad)}, ${baseNote(tuning.anim.brakePullRad, base.anim.brakePullRad)}
  vibAmp: ${fmt(tuning.anim.vibAmp)}, ${baseNote(tuning.anim.vibAmp, base.anim.vibAmp)}
  wristBreathAmp: ${fmt(tuning.anim.wristBreathAmp)}, ${baseNote(tuning.anim.wristBreathAmp, base.anim.wristBreathAmp)}
};`
    );
  }

  return parts.join('\n');
}

export function generateCharacterCode(
  tuning: CharacterLabTuning,
  activeSections: ReadonlySet<LabCodeSectionId>
): string {
  const base = LAB_BASE_CHARACTER;
  const parts: string[] = [];

  parts.push(
    `// ============================================================================
// ПОЛНАЯ СПЕЦИФИКАЦИЯ ПЕРСОНАЖА: PLAYER_CHARACTER_3D (buildPlayerCharacter3D)
// Внешность: hat=${tuning.appearance.hatId} | shirt=${tuning.appearance.shirtId} | pants=${tuning.appearance.pantsId}
// Все числа ниже — ЖИВЫЕ итоговые значения с ползунков (с базой в комментариях).
// ============================================================================`
  );

  if (activeSections.has('framing')) {
    parts.push(
      `
// === 1. КАМЕРА, МАСШТАБ И БАЗОВЫЙ РАКУРС ПЕРСОНАЖА ===
export const VIEWMODEL_FRAMING_PLAYER = {
  cameraFovDeg: ${fmt(tuning.framing.cameraFovDeg)}, ${baseNote(tuning.framing.cameraFovDeg, base.framing.cameraFovDeg)}
  rootScale: ${fmt(tuning.framing.rootScale)}, ${baseNote(tuning.framing.rootScale, base.framing.rootScale)}
  headScale: ${fmt(tuning.framing.headScale)}, ${baseNote(tuning.framing.headScale, base.framing.headScale)}
  torsoScaleXYZ: ${fmtV(tuning.framing.torsoScaleXYZ)}, ${baseNoteV(tuning.framing.torsoScaleXYZ, base.framing.torsoScaleXYZ)}
  hipHeightOffset: ${fmt(tuning.framing.hipHeightOffset)}, ${baseNote(tuning.framing.hipHeightOffset, base.framing.hipHeightOffset)}
};`
    );
  }

  if (activeSections.has('hands')) {
    parts.push(
      `
// === 2. ПРОПОРЦИИ КОНЕЧНОСТЕЙ И ШИРИНА ПЛЕЧ ===
export const PROPORTIONS_PLAYER = {
  shoulderWidthMul: ${fmt(tuning.grip.shoulderWidthMul)}, ${baseNote(tuning.grip.shoulderWidthMul, base.grip.shoulderWidthMul)}
  armLengthMul: ${fmt(tuning.grip.armLengthMul)}, ${baseNote(tuning.grip.armLengthMul, base.grip.armLengthMul)}
  legLengthMul: ${fmt(tuning.grip.legLengthMul)}, ${baseNote(tuning.grip.legLengthMul, base.grip.legLengthMul)}
  handScaleMul: ${fmt(tuning.grip.handScaleMul)}, ${baseNote(tuning.grip.handScaleMul, base.grip.handScaleMul)}
  footSizeMul: ${fmt(tuning.grip.footSizeMul)}, ${baseNote(tuning.grip.footSizeMul, base.grip.footSizeMul)}
};`
    );
  }

  if (activeSections.has('palms')) {
    parts.push(
      `
// === 3. ПОЛОЖЕНИЕ РУК В ПОКОЕ И ИЗГИБ ЛОКТЯ ===
export const IDLE_ARMS_PLAYER = {
  idleArmOffsetX: ${fmt(tuning.palms.idleArmOffsetX)}, ${baseNote(tuning.palms.idleArmOffsetX, base.palms.idleArmOffsetX)}
  idleArmOffsetY: ${fmt(tuning.palms.idleArmOffsetY)}, ${baseNote(tuning.palms.idleArmOffsetY, base.palms.idleArmOffsetY)}
  idleArmOffsetZ: ${fmt(tuning.palms.idleArmOffsetZ)}, ${baseNote(tuning.palms.idleArmOffsetZ, base.palms.idleArmOffsetZ)}
  idleElbowBend: ${fmt(tuning.palms.idleElbowBend)}, ${baseNote(tuning.palms.idleElbowBend, base.palms.idleElbowBend)}
  elbowOutwardPole: ${fmt(tuning.palms.elbowOutwardPole)}, ${baseNote(tuning.palms.elbowOutwardPole, base.palms.elbowOutwardPole)}
};`
    );
  }

  if (activeSections.has('fingers')) {
    parts.push(
      `
// === 4. ОСАНКА, ГОЛОВА, ТАЗ И СТОПЫ ===
export const POSTURE_AND_FEET_PLAYER = {
  spineForwardPitch: ${fmt(tuning.fingers.spineForwardPitch)}, ${baseNote(tuning.fingers.spineForwardPitch, base.fingers.spineForwardPitch)}
  headLevelPitch: ${fmt(tuning.fingers.headLevelPitch)}, ${baseNote(tuning.fingers.headLevelPitch, base.fingers.headLevelPitch)}
  pelvisYawScale: ${fmt(tuning.fingers.pelvisYawScale)}, ${baseNote(tuning.fingers.pelvisYawScale, base.fingers.pelvisYawScale)}
  kneeMinBend: ${fmt(tuning.fingers.kneeMinBend)}, ${baseNote(tuning.fingers.kneeMinBend, base.fingers.kneeMinBend)}
  footToeOutRad: ${fmt(tuning.fingers.footToeOutRad)}, ${baseNote(tuning.fingers.footToeOutRad, base.fingers.footToeOutRad)}
};`
    );
  }

  if (activeSections.has('ik')) {
    parts.push(
      `
// === 5. БАЗОВЫЕ ДЛИНЫ КОСТЕЙ IK (МЕТРЫ) ===
export const FOREARMS_AND_IK_PLAYER = {
  upperArmLen: ${fmt(tuning.ik.upperArmLen)}, ${baseNote(tuning.ik.upperArmLen, base.ik.upperArmLen)}
  forearmLen: ${fmt(tuning.ik.forearmLen)}, ${baseNote(tuning.ik.forearmLen, base.ik.forearmLen)}
  thighLen: ${fmt(tuning.ik.thighLen)}, ${baseNote(tuning.ik.thighLen, base.ik.thighLen)}
  shinLen: ${fmt(tuning.ik.shinLen)}, ${baseNote(tuning.ik.shinLen, base.ik.shinLen)}
  shoulderBaseX: ${fmt(tuning.ik.shoulderBaseX)}, ${baseNote(tuning.ik.shoulderBaseX, base.ik.shoulderBaseX)}
  hipRestY: ${fmt(tuning.ik.hipRestY)}, ${baseNote(tuning.ik.hipRestY, base.ik.hipRestY)}
};`
    );
  }

  if (activeSections.has('anim')) {
    parts.push(
      `
// === 6. ПРАВИЛА АНИМАЦИИ (ПОКОЙ / ХОДЬБА / БЕГ / ПРЫЖОК / ПРИСЕД) ===
export const ANIMATION_RULES_PLAYER = {
  strideLenMul: ${fmt(tuning.anim.strideLenMul)}, ${baseNote(tuning.anim.strideLenMul, base.anim.strideLenMul)}
  strideLiftMul: ${fmt(tuning.anim.strideLiftMul)}, ${baseNote(tuning.anim.strideLiftMul, base.anim.strideLiftMul)}
  armSwingMul: ${fmt(tuning.anim.armSwingMul)}, ${baseNote(tuning.anim.armSwingMul, base.anim.armSwingMul)}
  runArmBendAdd: ${fmt(tuning.anim.runArmBendAdd)}, ${baseNote(tuning.anim.runArmBendAdd, base.anim.runArmBendAdd)}
  crouchDepthMul: ${fmt(tuning.anim.crouchDepthMul)}, ${baseNote(tuning.anim.crouchDepthMul, base.anim.crouchDepthMul)}
  jumpHeightMeters: ${fmt(tuning.anim.jumpHeightMeters)}, ${baseNote(tuning.anim.jumpHeightMeters, base.anim.jumpHeightMeters)}
  idleBreathMul: ${fmt(tuning.anim.idleBreathMul)}, ${baseNote(tuning.anim.idleBreathMul, base.anim.idleBreathMul)}
  appearance: ${JSON.stringify(tuning.appearance)},
};`
    );
  }

  return parts.join('\n');
}
