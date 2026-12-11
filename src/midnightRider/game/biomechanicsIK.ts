import * as THREE from 'three';

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;

/**
 * Second-Order Spring-Damper System (T3ssel8r formulation).
 * Produces smooth organic inertia, anticipation, and overshoot-free settling
 * for procedural pelvis bounce, spine twist, head look, and sprint arm arcs.
 */
export class SecondOrderSpring {
  private y: number;
  private yd = 0;
  private xp: number;
  private k1: number;
  private k2: number;
  private k3: number;

  constructor(f = 3.0, z = 0.72, r = 0.0, initialValue = 0) {
    this.y = initialValue;
    this.xp = initialValue;
    const w = 2 * Math.PI * f;
    this.k1 = z / (Math.PI * f);
    this.k2 = 1 / (w * w);
    this.k3 = (r * z) / w;
  }

  public setFrequency(f: number, z: number, r = 0): void {
    const w = 2 * Math.PI * f;
    this.k1 = z / (Math.PI * f);
    this.k2 = 1 / (w * w);
    this.k3 = (r * z) / w;
  }

  public reset(value: number): void {
    this.y = value;
    this.xp = value;
    this.yd = 0;
  }

  public update(dt: number, target: number): number {
    if (dt <= 0.00001) return this.y;
    const clampedDt = Math.min(dt, 0.05);
    const xd = (target - this.xp) / clampedDt;
    this.xp = target;

    const steps = Math.max(1, Math.ceil(clampedDt / 0.008));
    const subDt = clampedDt / steps;
    for (let i = 0; i < steps; i++) {
      const ydd = (target + this.k3 * xd - this.y - this.k1 * this.yd) / this.k2;
      this.yd += ydd * subDt;
      this.y += this.yd * subDt;
    }
    return this.y;
  }

  public get value(): number {
    return this.y;
  }
}

/**
 * 3D Vector Second-Order Spring-Damper for smooth curved hand/foot targets.
 */
export class SecondOrderSpringVec3 {
  private sx: SecondOrderSpring;
  private sy: SecondOrderSpring;
  private sz: SecondOrderSpring;
  public readonly value = new THREE.Vector3();

  constructor(f = 4.2, z = 0.78, r = 0.15, initial?: THREE.Vector3) {
    this.sx = new SecondOrderSpring(f, z, r, initial?.x ?? 0);
    this.sy = new SecondOrderSpring(f, z, r, initial?.y ?? 0);
    this.sz = new SecondOrderSpring(f, z, r, initial?.z ?? 0);
    if (initial) this.value.copy(initial);
  }

  public setParams(f: number, z: number, r = 0.15): void {
    this.sx.setFrequency(f, z, r);
    this.sy.setFrequency(f, z, r);
    this.sz.setFrequency(f, z, r);
  }

  public reset(v: THREE.Vector3): void {
    this.sx.reset(v.x);
    this.sy.reset(v.y);
    this.sz.reset(v.z);
    this.value.copy(v);
  }

  public update(dt: number, target: THREE.Vector3): THREE.Vector3 {
    this.value.set(
      this.sx.update(dt, target.x),
      this.sy.update(dt, target.y),
      this.sz.update(dt, target.z)
    );
    return this.value;
  }
}

// Pre-allocated zero-GC scratch math objects for analytical Two-Bone IK
const _ikStart = new THREE.Vector3();
const _ikDiff = new THREE.Vector3();
const _ikMid = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikUpRef = new THREE.Vector3();
const _ikOrtho = new THREE.Vector3();
const _ikSide = new THREE.Vector3();
const _ikUpperMat = new THREE.Matrix4();
const _ikTargetUp = new THREE.Vector3();
const _ikHingeQ = new THREE.Quaternion();
const _ikXAxis = new THREE.Vector3(1, 0, 0);

/**
 * Zero-Allocation Analytical Two-Bone IK Solver (Shadow-Ninja style).
 * Assumes bone mesh segments extend downward from local y = 0 along local -Y,
 * with local +Z facing forward/anterior armor and hinge flexion about local +X.
 *
 * @param hingeSign +1 for leg knees (bend backward), -1 for arm elbows (bend forward)
 */
export function solveTwoBoneIK(
  upperBone: THREE.Group,
  lowerBone: THREE.Group,
  targetLocal: THREE.Vector3,
  poleLocal: THREE.Vector3,
  hingeSign: 1 | -1,
  lenA: number,
  lenB: number,
  minBendRad = 0.08,
  maxBendRad = 2.62
): void {
  _ikStart.copy(upperBone.position);
  _ikDiff.subVectors(targetLocal, _ikStart);
  const rawDist = _ikDiff.length();
  const minDist = Math.abs(lenA - lenB) + 0.008;
  const maxDist = lenA + lenB - 0.003;

  // Enforce strict elbow/knee bend limits so joints never snap through straight singularity
  const minLenForMaxBend = Math.sqrt(
    Math.max(0.0001, lenA * lenA + lenB * lenB + 2 * lenA * lenB * Math.cos(maxBendRad))
  );
  const maxLenForMinBend = Math.sqrt(
    Math.max(0.0001, lenA * lenA + lenB * lenB + 2 * lenA * lenB * Math.cos(minBendRad))
  );
  const d = clamp(rawDist, Math.max(minDist, minLenForMaxBend), Math.min(maxDist, maxLenForMinBend));

  if (rawDist < 0.0001) {
    _ikDir.set(0, -1, 0);
  } else {
    _ikDir.copy(_ikDiff).divideScalar(rawDist);
  }

  const cosA = clamp((lenA * lenA + d * d - lenB * lenB) / (2 * lenA * d), -1, 1);
  const alpha = Math.acos(cosA);

  const cosB = clamp((lenA * lenA + lenB * lenB - d * d) / (2 * lenA * lenB), -1, 1);
  const interiorB = Math.acos(cosB);
  const lowerBend = clamp(Math.PI - interiorB, minBendRad, maxBendRad);

  // Project pole direction perpendicular to root->target axis
  _ikOrtho.copy(poleLocal).addScaledVector(_ikDir, -poleLocal.dot(_ikDir));
  if (_ikOrtho.lengthSq() < 1e-6) {
    _ikOrtho.set(0, 0, 1).addScaledVector(_ikDir, -_ikDir.z);
    if (_ikOrtho.lengthSq() < 1e-6) {
      _ikOrtho.set(1, 0, 0);
    }
  }
  _ikOrtho.normalize();

  // Mid-joint direction from start along upper bone: rotate _ikDir toward _ikOrtho by alpha
  _ikMid.copy(_ikDir).multiplyScalar(Math.cos(alpha)).addScaledVector(_ikOrtho, Math.sin(alpha));
  _ikMid.normalize();

  // Bone local -Y = _ikMid => local +Y = -_ikMid
  _ikTargetUp.copy(_ikMid).negate();

  // Local +X hinge axis: (_ikOrtho x _ikDir) * hingeSign keeps local +Z facing anterior armor for both legs (+1) and arms (-1)
  _ikSide.crossVectors(_ikOrtho, _ikDir).multiplyScalar(hingeSign);
  if (_ikSide.lengthSq() < 1e-6) {
    _ikSide.set(1, 0, 0);
  } else {
    _ikSide.normalize();
  }
  // Ensure right-handed orthonormal basis (+X, +Y, +Z)
  _ikUpRef.crossVectors(_ikSide, _ikTargetUp).normalize();
  _ikSide.crossVectors(_ikTargetUp, _ikUpRef).normalize();

  _ikUpperMat.makeBasis(_ikSide, _ikTargetUp, _ikUpRef);
  upperBone.quaternion.setFromRotationMatrix(_ikUpperMat);

  // Lower bone bends about local +X by `hingeSign * lowerBend`
  _ikHingeQ.setFromAxisAngle(_ikXAxis, hingeSign * lowerBend);
  lowerBone.quaternion.copy(_ikHingeQ);
}

/**
 * Computes asymmetric walk/run stride foot target & heel-to-toe rocker pitch.
 * Walk keeps relaxed longer stance (~62%) with natural terminal heel-rise push-off
 * and low ankle skim; run shifts toward brisk recovery & rearward heel fold.
 */
export function computeStrideFootTarget(
  phase01: number,
  strideLen: number,
  liftHeight: number,
  gaitBlend01: number,
  outPos: THREE.Vector3,
  swingLateralClearance = 0.022
): number {
  const p = ((phase01 % 1) + 1) % 1;
  const swingFrac = THREE.MathUtils.lerp(0.41, 0.54, gaitBlend01);

  if (p < swingFrac) {
    const u = p / swingFrac;
    // Quintic minimum-jerk interpolation eliminates robotic starts/stops while keeping springy cadence
    const jerkU = u * u * u * (10 + u * (-15 + 6 * u));
    // During running (and slightly in walk), rear heel folds back smoothly before driving forward
    const rearFoldBias =
      -Math.sin(u * Math.PI) * (0.045 + gaitBlend01 * 0.145) * strideLen;
    const z = THREE.MathUtils.lerp(-strideLen * 0.5, strideLen * 0.5, jerkU) + rearFoldBias;

    // Skew vertical swing peak earlier (~38%) for crisp knee drive & graceful downward landing sweep
    const shapedU = THREE.MathUtils.lerp(Math.pow(u, 0.84), Math.pow(u, 0.74), gaitBlend01);
    const liftArc = Math.sin(shapedU * Math.PI);
    const y = liftHeight * Math.pow(liftArc, 0.86);
    // Gentle outward lateral clearance arc during mid-swing avoids stiff single-line marching
    const xOut = Math.sin(u * Math.PI) * swingLateralClearance;
    outPos.set(xOut, y, z);

    // Push-off plantarflexion (+pitch) -> mid-swing ankle dorsiflexion clearance -> heel-first strike (walk) / midfoot strike (sprint)
    const pushRelease = Math.max(0, 1 - u / 0.32) * (0.34 + gaitBlend01 * 0.36);
    const midClearance = -Math.sin(Math.min(1, Math.max(0, (u - 0.16) / 0.64)) * Math.PI) * 0.12;
    const strikeTargetPitch = THREE.MathUtils.lerp(-0.25, -0.06, gaitBlend01);
    const heelReach = u > 0.64 ? ((u - 0.64) / 0.36) * strikeTargetPitch : 0;
    return pushRelease + midClearance + heelReach;
  }

  const s = (p - swingFrac) / (1 - swingFrac);
  // Subtle deceleration into mid-stance then energetic terminal push-off
  const zProgress = THREE.MathUtils.lerp(s, s + Math.sin(s * Math.PI) * 0.04, 1 - gaitBlend01 * 0.45);
  const z = THREE.MathUtils.lerp(strideLen * 0.5, -strideLen * 0.5, zProgress);

  // applyLegIK automatically elevates the ankle around the toe tip via lowestBootLocalY, so keep extra y minimal
  const heelRiseFrac = s > 0.64 ? (s - 0.64) / 0.36 : 0;
  const heelRiseY = heelRiseFrac * heelRiseFrac * (0.004 + gaitBlend01 * 0.012);
  outPos.set(0, heelRiseY, z);

  // Heel strike rolls flat smoothly (0 .. 0.22), mid-stance flat, toe push-off peels (0.64 .. 1.0)
  const contactPitch = THREE.MathUtils.lerp(-0.25, -0.06, gaitBlend01);
  if (s < 0.22) {
    const t = s / 0.22;
    return THREE.MathUtils.lerp(contactPitch, 0.0, t * (2 - t));
  }
  if (s > 0.64) {
    return THREE.MathUtils.lerp(0.0, 0.34 + gaitBlend01 * 0.36, heelRiseFrac);
  }
  return 0;
}

/**
 * Computes natural neck/head look bias during turns, free-camera orbit, and idle scanning.
 */
export function computeHeadLookAngles(
  turnRateRad: number,
  speedMps: number,
  timeSec: number,
  outAngles: { yaw: number; pitch: number },
  camLookRelYaw = 0,
  camLookRelPitch = 0,
  runLock01 = 0
): void {
  const freeLookScale = clamp(1 - runLock01, 0, 1);
  const turnYaw = clamp(turnRateRad * 0.14, -0.36, 0.36) * freeLookScale;
  const idleScan =
    speedMps < 0.25
      ? (Math.sin(timeSec * 0.72) * 0.065 + Math.sin(timeSec * 0.31) * 0.035) * freeLookScale
      : 0;
  const camYawFollow = clamp(camLookRelYaw * 0.42, -0.52, 0.52) * freeLookScale;
  const camPitchFollow = clamp(camLookRelPitch * 0.48, -0.32, 0.32) * freeLookScale;
  outAngles.yaw = clamp(turnYaw + idleScan + camYawFollow, -0.68, 0.68);
  outAngles.pitch = clamp(camPitchFollow, -0.36, 0.38);
}
