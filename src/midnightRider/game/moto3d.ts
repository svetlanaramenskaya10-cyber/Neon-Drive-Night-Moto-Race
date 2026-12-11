import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';

export interface SuperbikeRig {
  rootGroup: THREE.Group;
  applyPaint: (bodyHex: string, neonHex: string) => void;
  setRiderMounted?: (mounted: boolean) => void;
  updateVisuals: (params: {
    speedKmh: number;
    steerAngle: number;
    pitchAngle: number;
    wheelieAngle?: number;
    forkCompression?: number;
    backfireIntensity?: number;
    throttle01?: number;
    brake01?: number;
    clutch01?: number;
    altitudeMeters: number;
    isBoosting: boolean;
    timeSec: number;
    dt: number;
  }) => void;
  dispose: () => void;
}

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;

// Pre-allocated zero-GC math temporaries for analytical 2-bone Inverse Kinematics
const _ikDir = new THREE.Vector3();
const _ikPoleVec = new THREE.Vector3();
const _ikOrtho = new THREE.Vector3();
const _ikPlaneSide = new THREE.Vector3();
const _ikBasisX = new THREE.Vector3();
const _ikBasisY = new THREE.Vector3();
const _ikBasisZ = new THREE.Vector3();
const _ikMat4 = new THREE.Matrix4();

const _shoulderPos = new THREE.Vector3();
const _wristPos = new THREE.Vector3();
const _elbowPole = new THREE.Vector3();
const _elbowPos = new THREE.Vector3();

const _hipPos = new THREE.Vector3();
const _anklePos = new THREE.Vector3();
const _kneePole = new THREE.Vector3();
const _kneePos = new THREE.Vector3();

/**
 * Exact 3D Analytical Two-Bone Inverse Kinematics Solver (Zero Heap Allocations).
 * Computes `outMidPos` (elbow or knee) given `rootPos`, `targetPos`, `polePos`, `len1`, `len2`,
 * and outputs the bend-plane normal into `outPlaneSide` so limb segments orient without twist or flip.
 */
function solveTwoBoneIK(
  rootPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  polePos: THREE.Vector3,
  len1: number,
  len2: number,
  outMidPos: THREE.Vector3,
  outPlaneSide: THREE.Vector3
): void {
  _ikDir.subVectors(targetPos, rootPos);
  const rawDist = _ikDir.length();
  if (rawDist < 0.0001) {
    _ikDir.set(0, -1, 0);
  } else {
    _ikDir.divideScalar(rawDist);
  }

  const minReach = Math.abs(len1 - len2) + 0.006;
  const maxReach = len1 + len2 - 0.004;
  const d = clamp(rawDist, minReach, maxReach);

  const cosAngle = clamp(
    (len1 * len1 + d * d - len2 * len2) / (2 * len1 * d),
    -1,
    1
  );
  const along = len1 * cosAngle;
  const perp = len1 * Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  // Project pole direction perpendicular to root->target axis
  _ikPoleVec.subVectors(polePos, rootPos);
  const proj = _ikPoleVec.dot(_ikDir);
  _ikOrtho.copy(_ikPoleVec).addScaledVector(_ikDir, -proj);
  const orthoLenSq = _ikOrtho.lengthSq();
  if (orthoLenSq < 1e-6) {
    _ikOrtho.set(0, 0, 1).addScaledVector(_ikDir, -_ikDir.z);
    if (_ikOrtho.lengthSq() < 1e-6) {
      _ikOrtho.set(1, 0, 0);
    }
  }
  _ikOrtho.normalize();

  outMidPos
    .copy(rootPos)
    .addScaledVector(_ikDir, along)
    .addScaledVector(_ikOrtho, perp);

  // Plane normal perpendicular to both _ikDir and _ikOrtho
  outPlaneSide.crossVectors(_ikDir, _ikOrtho);
  if (outPlaneSide.lengthSq() < 1e-6) {
    outPlaneSide.set(1, 0, 0);
  } else {
    outPlaneSide.normalize();
  }
}

/**
 * Orients a bone `THREE.Group` whose geometry extends from `y = 0` (startPos) to `y = +nominalLen` (endPos).
 * Local `+Y` points along `endPos - startPos`, and local `+Z` faces the convex bend/armor side (`planeSide x Y`).
 */
function orientBoneSegment(
  boneGroup: THREE.Group,
  startPos: THREE.Vector3,
  endPos: THREE.Vector3,
  planeSide: THREE.Vector3,
  nominalLen: number
): void {
  boneGroup.position.copy(startPos);
  _ikBasisY.subVectors(endPos, startPos);
  const dist = _ikBasisY.length();
  if (dist < 0.0001) return;
  _ikBasisY.divideScalar(dist);

  _ikBasisZ.crossVectors(planeSide, _ikBasisY);
  if (_ikBasisZ.lengthSq() < 1e-6) {
    _ikBasisZ.set(0, 0, 1);
  } else {
    _ikBasisZ.normalize();
  }
  _ikBasisX.crossVectors(_ikBasisY, _ikBasisZ).normalize();

  _ikMat4.makeBasis(_ikBasisX, _ikBasisY, _ikBasisZ);
  boneGroup.quaternion.setFromRotationMatrix(_ikMat4);
  boneGroup.scale.set(1, dist / nominalLen, 1);
}

/**
 * Builds a procedural 64x64 3K diagonal twill carbon-fiber weave texture.
 */
function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b0e15';
    ctx.fillRect(0, 0, 64, 64);
    const cell = 8;
    for (let y = 0; y < 64; y += cell) {
      for (let x = 0; x < 64; x += cell) {
        const phase = (x / cell + y / cell) & 3;
        if (phase === 0 || phase === 1) {
          const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
          g.addColorStop(0, '#1e2533');
          g.addColorStop(0.5, '#3b485e');
          g.addColorStop(1, '#151a24');
          ctx.fillStyle = g;
        } else {
          const g = ctx.createLinearGradient(x + cell, y, x, y + cell);
          g.addColorStop(0, '#0d1119');
          g.addColorStop(0.5, '#242d3d');
          g.addColorStop(1, '#0a0d13');
          ctx.fillStyle = g;
        }
        ctx.fillRect(x, y, cell - 0.5, cell - 0.5);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Builds a procedural 128x128 perforated full-grain black racing leather texture with subtle seam grain.
 */
function createPerforatedLeatherTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, 128, 128);

    // Subtle organic hide grain variation
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const hash = ((x * 37 + y * 91) ^ (x * y)) & 15;
        ctx.fillStyle = hash > 8 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, y, 3, 3);
      }
    }

    // Staggered MotoGP breathable micro-perforation pinholes + specular rim
    const step = 12;
    for (let row = 0; row < 128 / step; row++) {
      const y = row * step + 6;
      const offsetX = (row & 1) * (step * 0.5);
      for (let x = 4 + offsetX; x < 128; x += step) {
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.arc(x + 0.6, y + 0.6, 1.9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#05070c';
        ctx.beginPath();
        ctx.arc(x, y, 1.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

/**
 * High-Detail 3D Aerodynamic Superbike + Sculpted Factory MotoGP Pro Racer
 * Features:
 * - Zero Leg-to-Bike Intersection: Sculpted knee-recessed tank/fairing waist + outset CNC rearset footpegs
 *   + calibrated outer-corridor 2-Bone IK with cornering lean clamping so thighs, knees, shins, and boots
 *   hug the exterior cleanly without ever sinking into bodywork, frame spars, or clutch covers
 * - Factory Tri-Tone MotoGP Suit: Perforated black kangaroo leather + glossy 3K twill carbon-fiber armor
 *   + vibrant crimson-red leather inserts + crisp ice-white 3D relief piping, ribbed stretch bellows,
 *   machined brushed titanium joint cups, and angular racing logo chevrons
 * - Open-eyeport obsidian/carbon/crimson racing helmet revealing sculpted human face & gaze behind visor
 */
export function buildDetailedSuperbike3D(
  initialBodyHex: string,
  initialNeonHex: string
): SuperbikeRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const getRoundedBox = (w: number, h: number, d: number, radius?: number, segs = 3) => {
    const maxR = Math.min(w, h, d) * 0.46;
    const r = Math.min(maxR, radius ?? Math.min(w, h, d) * 0.3);
    const geo = new THREE.BoxGeometry(w, h, d, segs * 2, segs * 2, segs * 2);
    const pos = geo.attributes.position;
    const ix = Math.max(0.001, w * 0.5 - r);
    const iy = Math.max(0.001, h * 0.5 - r);
    const iz = Math.max(0.001, d * 0.5 - r);
    const v = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      c.set(
        Math.max(-ix, Math.min(ix, v.x)),
        Math.max(-iy, Math.min(iy, v.y)),
        Math.max(-iz, Math.min(iz, v.z))
      );
      v.sub(c);
      const len = v.length();
      if (len > 0.00001) v.multiplyScalar(r / len);
      v.add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return track(geo);
  };

  const getSphere = (
    r: number,
    sx = 1,
    sy = 1,
    sz = 1,
    wSeg = 20,
    hSeg = 16
  ) => {
    const g = new THREE.SphereGeometry(r, wSeg, hSeg);
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    g.computeVertexNormals();
    return track(g);
  };

  const getCapsule = (
    r: number,
    len: number,
    sx = 1,
    sy = 1,
    sz = 1,
    capSeg = 8,
    radSeg = 16
  ) => {
    const g = new THREE.CapsuleGeometry(r, len, capSeg, radSeg);
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    g.computeVertexNormals();
    return track(g);
  };

  const getTaperedLimb = (
    rTop: number,
    rMid: number,
    rBot: number,
    length: number,
    sx = 1,
    sz = 1,
    segs = 18
  ) => {
    const half = length * 0.5;
    const pts = [
      new THREE.Vector2(0.0001, -half),
      new THREE.Vector2(rBot * 0.72, -half + length * 0.05),
      new THREE.Vector2(rBot, -half + length * 0.16),
      new THREE.Vector2(rMid, 0),
      new THREE.Vector2(rTop, half - length * 0.16),
      new THREE.Vector2(rTop * 0.74, half - length * 0.05),
      new THREE.Vector2(0.0001, half),
    ];
    const g = new THREE.LatheGeometry(pts, segs);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return track(g);
  };

  /**
   * Builds an organic muscular limb segment extending strictly from `y = 0` (proximal joint)
   * to `y = +length` (distal joint) with rounded anatomical caps so joints blend seamlessly.
   */
  const getBoneLimbGeo = (
    rProx: number,
    rMid: number,
    rDist: number,
    length: number,
    sx = 1,
    sz = 1,
    segs = 20
  ) => {
    const pts = [
      new THREE.Vector2(0.0001, -rProx * 0.28),
      new THREE.Vector2(rProx * 0.76, -rProx * 0.08),
      new THREE.Vector2(rProx, length * 0.09),
      new THREE.Vector2(rMid * 1.03, length * 0.36),
      new THREE.Vector2(rMid, length * 0.58),
      new THREE.Vector2(rDist, length * 0.91),
      new THREE.Vector2(rDist * 0.76, length + rDist * 0.08),
      new THREE.Vector2(0.0001, length + rDist * 0.26),
    ];
    const g = new THREE.LatheGeometry(pts, segs);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return track(g);
  };

  /**
   * Spherical bulging muscular x1.5 bicep/tricep upper-arm mesh (`y = 0` to `y = +length`).
   */
  const getRoundBicepGeo = (length: number, sx = 1.08, sz = 1.14, segs = 22) => {
    const pts = [
      new THREE.Vector2(0.0001, -0.016),
      new THREE.Vector2(0.056, -0.004),
      new THREE.Vector2(0.072, length * 0.1),
      new THREE.Vector2(0.094, length * 0.28),
      new THREE.Vector2(0.108, length * 0.48),
      new THREE.Vector2(0.102, length * 0.68),
      new THREE.Vector2(0.08, length * 0.84),
      new THREE.Vector2(0.062, length * 0.94),
      new THREE.Vector2(0.048, length + 0.004),
      new THREE.Vector2(0.0001, length + 0.016),
    ];
    const g = new THREE.LatheGeometry(pts, segs);
    g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return track(g);
  };

  const getCyl = (rTop: number, rBot: number, h: number, seg = 14) =>
    track(new THREE.CylinderGeometry(rTop, rBot, h, seg));

  // 1. Motorcycle Hardware & Paint Materials
  const bodyMat = track(
    createAdaptivePbrMaterial({
      color: new THREE.Color(initialBodyHex),
      metalness: 0.78,
      roughness: 0.11,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.3,
    })
  );

  const neonMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(initialNeonHex) })
  );

  const carbonWeaveTex = track(createCarbonWeaveTexture());
  const perforatedLeatherTex = track(createPerforatedLeatherTexture());

  const carbonMat = track(
    new THREE.MeshPhysicalMaterial({
      map: carbonWeaveTex,
      color: 0x222b3a,
      metalness: 0.52,
      roughness: 0.2,
      clearcoat: 0.94,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.8,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.98,
      roughness: 0.05,
      envMapIntensity: 2.45,
    })
  );

  const brushedTitaniumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe4f0,
      metalness: 0.92,
      roughness: 0.14,
      envMapIntensity: 2.2,
    })
  );

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.94,
      roughness: 0.08,
      envMapIntensity: 2.2,
    })
  );

  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0e131f,
      metalness: 0.6,
      roughness: 0.3,
      envMapIntensity: 1.35,
    })
  );

  const rubberGripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x090b10,
      metalness: 0.12,
      roughness: 0.86,
      envMapIntensity: 0.35,
    })
  );

  // 2. Hero Factory MotoGP Suit Materials:
  //    Perforated Black Leather + 3K Woven Carbon + Vibrant Crimson-Red Inserts + Crisp Ice-White Piping
  const suitLeatherMat = track(
    new THREE.MeshPhysicalMaterial({
      map: perforatedLeatherTex,
      color: 0xcbd5e1, // multiplies with #141923 texture to rich deep satin black leather
      metalness: 0.14,
      roughness: 0.43,
      clearcoat: 0.34,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.92,
    })
  );

  const suitSmoothBlackMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e121b,
      metalness: 0.16,
      roughness: 0.4,
      clearcoat: 0.38,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.9,
    })
  );

  const suitFlexRibMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x07090e,
      metalness: 0.06,
      roughness: 0.82,
      envMapIntensity: 0.32,
    })
  );

  // Factory Racing Crimson-Red Leather Inserts (#e11d48)
  const suitCrimsonMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x2b040d,
      emissiveIntensity: 0.18,
      metalness: 0.22,
      roughness: 0.28,
      clearcoat: 0.72,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.25,
    })
  );

  // Crisp Ice-White 3D Relief Piping & Racing Logo Chevrons (#f8fafc)
  const suitWhitePipingMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      emissive: 0x1e293b,
      emissiveIntensity: 0.16,
      metalness: 0.14,
      roughness: 0.3,
      clearcoat: 0.5,
      envMapIntensity: 1.1,
    })
  );

  const riderCarbonArmorMat = track(
    new THREE.MeshPhysicalMaterial({
      map: carbonWeaveTex,
      color: 0x2e394d,
      metalness: 0.56,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.95,
    })
  );

  const gloveMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0e16,
      metalness: 0.18,
      roughness: 0.36,
      clearcoat: 0.4,
      envMapIntensity: 0.82,
    })
  );

  const bootMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0c1018,
      metalness: 0.22,
      roughness: 0.34,
      clearcoat: 0.46,
      envMapIntensity: 0.88,
    })
  );

  const helmetShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d121c,
      metalness: 0.58,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      side: THREE.DoubleSide,
      envMapIntensity: 1.75,
    })
  );

  const helmetCrimsonGraphicMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      emissive: 0x28040c,
      emissiveIntensity: 0.16,
      metalness: 0.45,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
      envMapIntensity: 1.6,
    })
  );

  // Sculpted Human Racer Face & Balaclava Materials
  const riderSkinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8b89a,
      emissive: 0x4a2518,
      emissiveIntensity: 0.34,
      roughness: 0.56,
      metalness: 0.04,
    })
  );

  const riderBalaclavaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0e15,
      emissive: 0x05070c,
      emissiveIntensity: 0.18,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const riderBrowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1c1917,
      roughness: 0.8,
      metalness: 0.05,
    })
  );

  const eyeScleraMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  const eyeIrisMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const eyePupilMat = track(new THREE.MeshBasicMaterial({ color: 0x090d16 }));

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0a192f,
      metalness: 0.18,
      roughness: 0.035,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      envMapIntensity: 1.75,
    })
  );

  // Semi-Transparent Optical Smoked Visor (clearly reveals sculpted human face & gaze)
  const helmetVisorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f2036,
      emissive: 0x06101d,
      emissiveIntensity: 0.1,
      metalness: 0.2,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      iridescence: 0.32,
      iridescenceIOR: 1.36,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.5,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0a0c12,
      roughness: 0.78,
      metalness: 0.08,
    })
  );

  const redCaliperMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      metalness: 0.62,
      roughness: 0.16,
      clearcoat: 1.0,
      envMapIntensity: 1.8,
    })
  );

  const hlMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const tlMat = track(new THREE.MeshBasicMaterial({ color: 0xff1e27 }));

  const rootGroup = new THREE.Group();

  // Soft AO Contact Shadow on road / podium
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d');
  if (sctx) {
    const grad = sctx.createRadialGradient(64, 128, 8, 64, 128, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.save();
    sctx.scale(1, 1.9);
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(64, 67, 60, 0, Math.PI * 2);
    sctx.fill();
    sctx.restore();
  }
  const shadowTex = track(new THREE.CanvasTexture(shadowCanvas));
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const shadowMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.5, 3.2)),
    shadowMat
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  rootGroup.add(shadowMesh);

  // Bike Tilt Pivot (internal build faces +Z; rotated Math.PI so bike faces -Z forward on highway)
  const tiltPivot = new THREE.Group();
  rootGroup.add(tiltPivot);

  const bikeCore = new THREE.Group();
  bikeCore.rotation.y = Math.PI;
  tiltPivot.add(bikeCore);

  const addBikePart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    parent: THREE.Object3D = bikeCore
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  /* ==========================================================================
     1. SUPERBIKE CHASSIS WITH SCULPTED KNEE-RECESS WAIST & OUTSET CNC REARSETS
        (Guaranteed |x_bike| <= 0.186m in knee/thigh zone so legs NEVER clip!)
     ========================================================================== */
  // Narrow knee-recessed mid-chassis waist (half-width = 0.34 * 0.49 = 0.167m)
  addBikePart(getSphere(0.34, 0.49, 0.76, 1.95), bodyMat, 0, 0.74, 0.04);
  // Forward wide radiator side-fairing cowl (ahead of rider knees at z = +0.55)
  addBikePart(getSphere(0.31, 0.7, 0.74, 1.2), bodyMat, 0, 0.79, 0.56, 0.12, 0, 0);
  // Sculpted Fuel Tank: wide front crown (z = +0.35) tapering into narrow knee-recess rear (z = +0.08)
  addBikePart(getSphere(0.255, 0.76, 0.62, 1.02), bodyMat, 0, 0.96, 0.35, 0.16, 0, 0);
  addBikePart(getSphere(0.235, 0.68, 0.6, 1.12), bodyMat, 0, 0.925, 0.09, 0.1, 0, 0);
  // CNC Aluminum Fuel Filler Cap
  addBikePart(getCyl(0.048, 0.052, 0.016, 14), chromeMat, 0, 1.115, 0.35, 0.14, 0, 0);
  // Recessed Rubberized Tank Knee-Grip Pads (outer face at x = ±0.176m)
  for (const side of [-1, 1]) {
    addBikePart(
      getSphere(0.095, 0.14, 0.65, 1.65, 14, 10),
      rubberGripMat,
      side * 0.164,
      0.895,
      0.13,
      0.12,
      side * 0.08,
      0
    );
  }
  // Compact Under-Seat Subframe Tray (half-width = 0.155m)
  addBikePart(getRoundedBox(0.31, 0.2, 0.54, 0.05), carbonMat, 0, 0.74, -0.06);
  // Front Nose Cone & Tinted Bubble Windscreen
  addBikePart(getSphere(0.32, 0.75, 0.72, 1.42), bodyMat, 0, 0.9, 0.82, 0.28, 0, 0);
  const bubbleScreenMesh = addBikePart(
    getSphere(0.28, 0.74, 0.52, 1.18),
    glassMat,
    0,
    1.12,
    0.74,
    0.38,
    0,
    0
  );
  bubbleScreenMesh.renderOrder = 3;

  // Carbon Downforce Biplane Winglets (ahead of knees at z = 0.78)
  for (const side of [-1, 1]) {
    addBikePart(
      getRoundedBox(0.17, 0.032, 0.25, 0.012),
      carbonMat,
      side * 0.255,
      0.86,
      0.78,
      0.18,
      0,
      -side * 0.22
    );
    // Sleek Flush Lower-Bellypan Neon Accent Blades (tucked cleanly below/inside leg corridor at x = ±0.172m, y = 0.55m)
    addBikePart(
      getRoundedBox(0.022, 0.038, 0.86, 0.01),
      neonMat,
      side * 0.172,
      0.54,
      0.22,
      0.06,
      0,
      0
    );
  }

  // Twin-Spar Brushed Aluminum Frame, 4-Cylinder Engine & Outset CNC Rearset Footpegs
  for (const side of [-1, 1]) {
    // Perimeter Frame Spar (outer face at x = 0.152 + 0.028 = 0.180m)
    addBikePart(
      getRoundedBox(0.056, 0.155, 0.68, 0.022),
      chromeMat,
      side * 0.152,
      0.72,
      0.14,
      0.48,
      0,
      -side * 0.06
    );
    // CNC Rearset Heel Guard & Outset Mounting Bracket (outer face at x = ±0.205m)
    addBikePart(
      getRoundedBox(0.02, 0.125, 0.19, 0.007),
      brushedTitaniumMat,
      side * 0.195,
      0.468,
      -0.105,
      0.32,
      0,
      0
    );
    // Outset Knurled Chrome Footpeg Cylinder (centered at x = ±0.262m, spanning 0.204..0.320m, top at y = 0.450m!)
    addBikePart(
      getCyl(0.018, 0.018, 0.116, 12),
      chromeMat,
      side * 0.262,
      0.432,
      -0.105,
      0,
      0,
      Math.PI / 2
    );
    // Extended CNC Toe Shift / Rear Brake Pedal Linkage aligned with +42% anatomical racing boot
    addBikePart(
      getRoundedBox(0.014, 0.016, 0.178, 0.005),
      brushedTitaniumMat,
      side * 0.222,
      0.427,
      -0.016,
      0.06,
      0,
      0
    );
    addBikePart(
      getCyl(0.011, 0.011, 0.058, 10),
      rubberGripMat,
      side * 0.26,
      0.422,
      0.072,
      0,
      0,
      Math.PI / 2
    );
  }

  // Compact Engine Block & Clutch/Stator Covers (outer face <= 0.196m)
  addBikePart(getRoundedBox(0.31, 0.28, 0.44, 0.05), darkTrimMat, 0, 0.58, 0.12);
  addBikePart(getRoundedBox(0.28, 0.12, 0.38, 0.04), brushedTitaniumMat, 0, 0.42, 0.08);
  addBikePart(getCyl(0.088, 0.088, 0.052, 16), goldMat, 0.17, 0.54, 0.05, 0, 0, Math.PI / 2);
  addBikePart(getCyl(0.08, 0.08, 0.046, 16), chromeMat, -0.17, 0.54, 0.06, 0, 0, Math.PI / 2);
  addBikePart(
    getRoundedBox(0.31, 0.26, 0.06, 0.02),
    brushedTitaniumMat,
    0,
    0.64,
    0.66,
    -0.25,
    0,
    0
  );

  // Öhlins Gold Front Forks, Mudguard, Brake Discs & Articulated Steering Head
  const frontForkSlideGroup = new THREE.Group();
  bikeCore.add(frontForkSlideGroup);

  const forkGeo = getCyl(0.043, 0.043, 0.88, 14);
  const innerStanchionGeo = getCyl(0.033, 0.033, 0.34, 12);
  addBikePart(forkGeo, goldMat, -0.15, 0.65, 0.88, -0.35, 0, 0, frontForkSlideGroup);
  addBikePart(forkGeo, goldMat, 0.15, 0.65, 0.88, -0.35, 0, 0, frontForkSlideGroup);
  addBikePart(innerStanchionGeo, chromeMat, -0.15, 0.47, 0.95, -0.35, 0, 0, frontForkSlideGroup);
  addBikePart(innerStanchionGeo, chromeMat, 0.15, 0.47, 0.95, -0.35, 0, 0, frontForkSlideGroup);
  addBikePart(
    getSphere(0.24, 0.64, 0.36, 1.45),
    carbonMat,
    0,
    0.68,
    0.98,
    -0.22,
    0,
    0,
    frontForkSlideGroup
  );

  for (const side of [-1, 1]) {
    addBikePart(
      getCyl(0.195, 0.195, 0.012, 20),
      chromeMat,
      side * 0.095,
      0.44,
      0.98,
      0,
      0,
      Math.PI / 2
    );
    addBikePart(
      getCyl(0.122, 0.122, 0.016, 14),
      goldMat,
      side * 0.096,
      0.44,
      0.98,
      0,
      0,
      Math.PI / 2
    );
    addBikePart(
      getRoundedBox(0.048, 0.105, 0.065, 0.014),
      redCaliperMat,
      side * 0.112,
      0.47,
      1.1,
      -0.35,
      0,
      0
    );
  }

  // Articulated Steering Triple-Clamp & Coaxial Clip-On Handlebars
  const steerBarGroup = new THREE.Group();
  steerBarGroup.position.set(0, 0.965, 0.635);
  bikeCore.add(steerBarGroup);

  addBikePart(
    getRoundedBox(0.34, 0.052, 0.14, 0.02),
    chromeMat,
    0,
    0,
    0.005,
    -0.3,
    0,
    0,
    steerBarGroup
  );
  addBikePart(
    getCyl(0.024, 0.024, 0.038, 12),
    goldMat,
    0,
    0.028,
    0.01,
    -0.3,
    0,
    0,
    steerBarGroup
  );
  addBikePart(
    getRoundedBox(0.14, 0.065, 0.03, 0.01),
    neonMat,
    0,
    0.055,
    0.055,
    -0.55,
    0,
    0,
    steerBarGroup
  );

  // Rear Monoshock, Brushed Swingarm, Tapered Saddle (half-width = 0.155m) & Twin Titanium Exhausts
  addBikePart(getCyl(0.038, 0.038, 0.28, 12), goldMat, 0, 0.62, -0.35, 0.58, 0, 0);
  addBikePart(
    getRoundedBox(0.31, 0.088, 0.44, 0.04),
    darkTrimMat,
    0,
    0.85,
    -0.24,
    0.08,
    0,
    0
  );
  addBikePart(getSphere(0.25, 0.68, 0.48, 1.55), bodyMat, 0, 0.92, -0.78, -0.25, 0, 0);
  // Bellypan Underglow Bar
  addBikePart(getRoundedBox(0.26, 0.032, 0.92, 0.014), neonMat, 0, 0.37, 0.08);

  for (const side of [-1, 1]) {
    addBikePart(
      getRoundedBox(0.056, 0.12, 0.74, 0.02),
      brushedTitaniumMat,
      side * 0.134,
      0.46,
      -0.64,
      0.12,
      0,
      0
    );
    addBikePart(
      getCyl(0.044, 0.048, 0.34, 14),
      brushedTitaniumMat,
      side * 0.088,
      0.86,
      -1.02,
      Math.PI / 2 - 0.22,
      0,
      0
    );
    addBikePart(
      getCyl(0.04, 0.044, 0.06, 14),
      carbonMat,
      side * 0.088,
      0.895,
      -1.18,
      Math.PI / 2 - 0.22,
      0,
      0
    );
  }
  addBikePart(getSphere(0.14, 1.2, 0.6, 0.5), hlMat, 0, 0.92, 1.18);
  addBikePart(getSphere(0.12, 1.2, 0.5, 0.5), tlMat, 0, 0.94, -1.14);

  // Forged 10-Spoke Machined Wheels with Glowing Neon Rims
  const wheelSpinGroups: THREE.Group[] = [];
  const spokeGeo = getRoundedBox(0.036, 0.028, 0.275, 0.008, 2);
  const rimRingGeo = track(new THREE.TorusGeometry(0.31, 0.014, 10, 28));
  rimRingGeo.rotateY(Math.PI / 2);
  const outerAlloyLipGeo = track(new THREE.TorusGeometry(0.295, 0.018, 10, 28));
  outerAlloyLipGeo.rotateY(Math.PI / 2);

  const buildWheel = (zPos: number, scale: number) => {
    const wg = new THREE.Group();
    wg.position.set(0, 0.41 * scale, zPos);

    const tire = new THREE.Mesh(getCyl(0.4, 0.4, 0.28, 26), tireMat);
    tire.rotation.z = Math.PI / 2;
    wg.add(tire);

    const centerHub = new THREE.Mesh(getCyl(0.08, 0.08, 0.24, 14), chromeMat);
    centerHub.rotation.z = Math.PI / 2;
    wg.add(centerHub);

    for (const sx of [-0.145, 0.145]) {
      const nRing = new THREE.Mesh(rimRingGeo, neonMat);
      nRing.position.x = sx;
      wg.add(nRing);

      const alloyLip = new THREE.Mesh(outerAlloyLipGeo, chromeMat);
      alloyLip.position.x = sx * 0.9;
      wg.add(alloyLip);
    }

    for (let s = 0; s < 5; s++) {
      const ang = (s * Math.PI * 2) / 5;
      for (const twin of [-0.16, 0.16]) {
        const sp = new THREE.Mesh(spokeGeo, chromeMat);
        const a = ang + twin;
        sp.position.set(0, Math.sin(a) * 0.145, Math.cos(a) * 0.145);
        sp.rotation.x = -a;
        wg.add(sp);
      }
    }

    wg.scale.setScalar(scale);
    bikeCore.add(wg);
    wheelSpinGroups.push(wg);
  };

  buildWheel(0.98, 0.96);
  buildWheel(-0.98, 1.02);

  /* ==========================================================================
     2. HERO FACTORY MOTOGP PRO RACER — PERFORATED BLACK LEATHER, 3K CARBON,
        CRIMSON-RED INSERTS, CRISP ICE-WHITE PIPING, BELLOWS & LOGO CHEVRONS
     ========================================================================== */
  const riderPelvisGroup = new THREE.Group();
  bikeCore.add(riderPelvisGroup);

  // A) Sculpted Pelvis, Crimson-and-White Tailbone Belt Chevron & Carbon Hip Protectors
  addBikePart(
    getSphere(0.188, 1.08, 0.84, 1.06, 22, 18),
    suitLeatherMat,
    0,
    0.914,
    -0.245,
    0.24,
    0,
    0,
    riderPelvisGroup
  );
  // Crimson lower-back belt yoke + crisp white upper border welt + 3K carbon tailbone pad
  addBikePart(
    getSphere(0.158, 1.12, 0.38, 0.88, 18, 14),
    suitCrimsonMat,
    0,
    0.946,
    -0.312,
    0.35,
    0,
    0,
    riderPelvisGroup
  );
  addBikePart(
    getSphere(0.161, 1.13, 0.12, 0.89, 18, 10),
    suitWhitePipingMat,
    0,
    0.962,
    -0.304,
    0.35,
    0,
    0,
    riderPelvisGroup
  );
  addBikePart(
    getSphere(0.125, 0.82, 0.34, 0.78, 16, 12),
    riderCarbonArmorMat,
    0,
    0.932,
    -0.332,
    0.35,
    0,
    0,
    riderPelvisGroup
  );

  for (const side of [-1, 1]) {
    // Athletic hip muscle bridge
    addBikePart(
      getSphere(0.12, 1.05, 0.94, 1.16, 16, 14),
      suitSmoothBlackMat,
      side * 0.156,
      0.892,
      -0.195,
      0.32,
      side * 0.14,
      -side * 0.12,
      riderPelvisGroup
    );
    // Molded 3K Carbon Lateral Hip Impact Shell + Crimson Trim Rim
    addBikePart(
      getSphere(0.068, 0.56, 0.98, 1.28, 14, 12),
      suitCrimsonMat,
      side * 0.224,
      0.908,
      -0.2,
      0.3,
      side * 0.08,
      -side * 0.18,
      riderPelvisGroup
    );
    addBikePart(
      getSphere(0.058, 0.54, 0.84, 1.12, 14, 12),
      riderCarbonArmorMat,
      side * 0.232,
      0.908,
      -0.2,
      0.3,
      side * 0.08,
      -side * 0.18,
      riderPelvisGroup
    );
  }

  // B) Articulated Lumbar & V-Tapered Athletic Torso (pivoted at lumbar waist)
  const riderTorsoGroup = new THREE.Group();
  riderTorsoGroup.position.set(0, 0.958, -0.205);
  riderPelvisGroup.add(riderTorsoGroup);

  const torsoLathePts = [
    new THREE.Vector2(0.001, -0.04),
    new THREE.Vector2(0.156, 0.0),
    new THREE.Vector2(0.172, 0.09),
    new THREE.Vector2(0.202, 0.2),
    new THREE.Vector2(0.23, 0.31),
    new THREE.Vector2(0.212, 0.39),
    new THREE.Vector2(0.125, 0.44),
    new THREE.Vector2(0.001, 0.46),
  ];
  const sculptedTorsoGeo = track(new THREE.LatheGeometry(torsoLathePts, 24));
  sculptedTorsoGeo.scale(1.16, 1.0, 0.82);
  sculptedTorsoGeo.computeVertexNormals();

  const torsoBreathingGroup = new THREE.Group();
  riderTorsoGroup.add(torsoBreathingGroup);

  addBikePart(
    sculptedTorsoGeo,
    suitLeatherMat,
    0,
    0.01,
    0.01,
    0.62,
    0,
    0,
    torsoBreathingGroup
  );

  // Multi-Ribbed Lumbar Accordion Stretch Bellows (`Поясничные гофры` with alternating black, crimson & crisp white ribs!)
  for (let r = 0; r < 5; r++) {
    const prog = r * 0.028;
    const ribMat =
      r === 2
        ? suitCrimsonMat
        : r === 1 || r === 3
        ? suitWhitePipingMat
        : suitFlexRibMat;
    addBikePart(
      getSphere(0.149, 1.08, 0.14, 0.69, 16, 10),
      ribMat,
      0,
      0.068 + prog * 0.78,
      0.002 + prog * 0.56,
      0.62,
      0,
      0,
      torsoBreathingGroup
    );
  }

  // Sculpted Upper Shoulder/Collarbone Crimson Racing Yoke + 3K Carbon Chest Armor + White 3D Relief Piping & Logo Chevrons
  for (const side of [-1, 1]) {
    // Dynamic Crimson-Red Upper Trapezius / Clavicle Yoke sweeping from neck to shoulders (visible front & back!)
    addBikePart(
      getSphere(0.138, 1.24, 0.58, 0.9, 18, 14),
      suitCrimsonMat,
      side * 0.124,
      0.324,
      0.226,
      0.62,
      side * 0.12,
      -side * 0.24,
      torsoBreathingGroup
    );
    // Crisp Ice-White 3D Relief Piping bordering the lower edge of the crimson yoke
    addBikePart(
      getCapsule(0.011, 0.172, 1, 1, 0.85, 6, 12),
      suitWhitePipingMat,
      side * 0.126,
      0.28,
      0.17,
      0.62,
      side * 0.22,
      Math.PI * 0.36 * side,
      torsoBreathingGroup
    );

    // 3K Carbon Pectoral / Chest Armor Plate
    addBikePart(
      getSphere(0.124, 1.06, 0.92, 0.6, 18, 14),
      riderCarbonArmorMat,
      side * 0.098,
      0.228,
      0.27,
      0.62,
      side * 0.16,
      -side * 0.1,
      torsoBreathingGroup
    );

    // Sharp White & Crimson Factory Logo Chevron across upper pectoral chest!
    addBikePart(
      getCapsule(0.0095, 0.098, 1, 1, 0.75, 5, 10),
      suitWhitePipingMat,
      side * 0.084,
      0.268,
      0.306,
      0.62,
      side * 0.14,
      side * 1.18,
      torsoBreathingGroup
    );
    addBikePart(
      getCapsule(0.0085, 0.084, 1, 1, 0.75, 5, 10),
      suitCrimsonMat,
      side * 0.084,
      0.246,
      0.296,
      0.62,
      side * 0.14,
      side * 1.18,
      torsoBreathingGroup
    );

    // Crimson-Red V-Tapered Lateral Ribcage Slash + Crisp Ice-White 3D Piping Welts
    addBikePart(
      getCapsule(0.032, 0.21, 0.72, 1.0, 0.88, 6, 12),
      suitCrimsonMat,
      side * 0.208,
      0.215,
      0.17,
      0.62,
      0,
      -side * 0.18,
      torsoBreathingGroup
    );
    addBikePart(
      getCapsule(0.011, 0.22, 0.85, 1.0, 0.9, 6, 10),
      suitWhitePipingMat,
      side * 0.224,
      0.218,
      0.156,
      0.62,
      0,
      -side * 0.18,
      torsoBreathingGroup
    );
  }

  // Center Front Titanium Zipper Seam
  addBikePart(
    getCapsule(0.012, 0.24, 1, 1, 0.7, 6, 10),
    brushedTitaniumMat,
    0,
    0.228,
    0.302,
    0.62,
    0,
    0,
    torsoBreathingGroup
  );

  // Tri-Layer MotoGP Dorsal Aerodynamic Speed Hump:
  // Crimson Lateral Aero Wings + Crisp White Border Welt + Glossy 3K Carbon Center Spine + White Dorsal Chevron!
  addBikePart(
    getSphere(0.165, 0.94, 1.38, 0.64, 20, 16),
    suitCrimsonMat,
    0,
    0.322,
    0.114,
    0.66,
    0,
    0,
    torsoBreathingGroup
  );
  addBikePart(
    getSphere(0.15, 0.74, 1.34, 0.62, 18, 14),
    suitWhitePipingMat,
    0,
    0.324,
    0.104,
    0.66,
    0,
    0,
    torsoBreathingGroup
  );
  addBikePart(
    getSphere(0.14, 0.58, 1.28, 0.58, 18, 14),
    riderCarbonArmorMat,
    0,
    0.326,
    0.094,
    0.66,
    0,
    0,
    torsoBreathingGroup
  );
  // Crisp White Racing Chevron Badge on the back of the Aero Speed Hump!
  for (const cSide of [-1, 1]) {
    addBikePart(
      getCapsule(0.0085, 0.068, 1, 1, 0.8, 5, 10),
      suitWhitePipingMat,
      cSide * 0.032,
      0.345,
      0.07,
      0.66,
      0,
      cSide * 0.78,
      torsoBreathingGroup
    );
  }

  // Compact Neoprene Neck Collar & Muscular Balaclava Neck
  addBikePart(
    track(new THREE.TorusGeometry(0.09, 0.024, 12, 24)),
    suitFlexRibMat,
    0,
    0.382,
    0.278,
    Math.PI * 0.5 + 0.42,
    0,
    0,
    riderTorsoGroup
  );
  addBikePart(
    getTaperedLimb(0.074, 0.08, 0.088, 0.135, 0.96, 1.02, 16),
    riderBalaclavaMat,
    0,
    0.428,
    0.312,
    0.38,
    0,
    0,
    riderTorsoGroup
  );

  /* ==========================================================================
     3. OPEN-EYEPORT OBSIDIAN / 3K CARBON / CRIMSON HELMET + SCULPTED HUMAN FACE
     ========================================================================== */
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.478, 0.345);
  riderTorsoGroup.add(helmetGroup);

  // Nomex Balaclava cranium & inner cheek pads
  addBikePart(
    getSphere(0.156, 0.91, 1.02, 1.06, 20, 16),
    riderBalaclavaMat,
    0,
    0.008,
    0.005,
    0.06,
    0,
    0,
    helmetGroup
  );
  for (const hSide of [-1, 1]) {
    addBikePart(
      getSphere(0.068, 0.55, 0.95, 1.15, 12, 10),
      darkTrimMat,
      hSide * 0.108,
      -0.018,
      0.088,
      0,
      -hSide * 0.22,
      0,
      helmetGroup
    );
  }

  // Sculpted Human Face visible through the balaclava eyeport opening
  const faceMaskGeo = track(
    new THREE.SphereGeometry(
      0.154,
      22,
      16,
      Math.PI * 0.5 - 0.62,
      1.24,
      Math.PI * 0.34,
      Math.PI * 0.24
    )
  );
  faceMaskGeo.scale(0.92, 1.02, 1.08);
  faceMaskGeo.computeVertexNormals();
  addBikePart(faceMaskGeo, riderSkinMat, 0, 0.006, 0.012, 0.06, 0, 0, helmetGroup);

  addBikePart(
    getCapsule(0.02, 0.088, 1, 0.85, 0.9, 6, 12),
    riderSkinMat,
    0,
    0.048,
    0.156,
    0,
    0,
    Math.PI * 0.5,
    helmetGroup
  );
  addBikePart(
    getCapsule(0.014, 0.036, 0.88, 1.0, 1.18, 6, 12),
    riderSkinMat,
    0,
    0.016,
    0.172,
    -0.26,
    0,
    0,
    helmetGroup
  );
  addBikePart(
    getSphere(0.015, 1.05, 0.88, 1.12, 12, 10),
    riderSkinMat,
    0,
    -0.002,
    0.182,
    0,
    0,
    0,
    helmetGroup
  );

  const lowerBalaclavaMaskGeo = track(
    new THREE.SphereGeometry(
      0.157,
      20,
      12,
      Math.PI * 0.5 - 0.68,
      1.36,
      Math.PI * 0.54,
      Math.PI * 0.22
    )
  );
  lowerBalaclavaMaskGeo.scale(0.92, 1.02, 1.08);
  lowerBalaclavaMaskGeo.computeVertexNormals();
  addBikePart(
    lowerBalaclavaMaskGeo,
    riderBalaclavaMat,
    0,
    0.004,
    0.014,
    0.06,
    0,
    0,
    helmetGroup
  );

  // Expressive Human Eyes & Eyebrows
  for (const eSide of [-1, 1]) {
    const ex = eSide * 0.044;
    addBikePart(
      getSphere(0.028, 1.15, 0.78, 0.65, 12, 10),
      riderSkinMat,
      eSide * 0.054,
      0.004,
      0.156,
      0,
      eSide * 0.25,
      0,
      helmetGroup
    );
    addBikePart(
      getSphere(0.016, 1.28, 0.72, 0.55, 14, 10),
      eyeScleraMat,
      ex,
      0.025,
      0.165,
      0,
      eSide * 0.18,
      -eSide * 0.05,
      helmetGroup
    );
    addBikePart(
      getSphere(0.0095, 1.0, 1.0, 0.45, 12, 10),
      eyeIrisMat,
      ex * 0.96,
      0.025,
      0.172,
      0,
      eSide * 0.15,
      0,
      helmetGroup
    );
    addBikePart(
      getSphere(0.0055, 1.0, 1.0, 0.45, 10, 8),
      eyePupilMat,
      ex * 0.95,
      0.025,
      0.175,
      0,
      eSide * 0.15,
      0,
      helmetGroup
    );
    addBikePart(
      getSphere(0.0024, 1, 1, 0.5, 8, 6),
      eyeScleraMat,
      ex * 0.95 + 0.003,
      0.028,
      0.177,
      0,
      0,
      0,
      helmetGroup
    );
    addBikePart(
      getCapsule(0.0055, 0.028, 1, 0.75, 0.7, 4, 8),
      riderBrowMat,
      ex,
      0.043,
      0.168,
      0,
      eSide * 0.2,
      Math.PI * 0.5 + eSide * 0.14,
      helmetGroup
    );
  }

  // Open-Eyeport Outer Obsidian-Black Shell + 3K Carbon Center Stripe + Crimson & White Racing Stripes!
  const crownShellGeo = track(
    new THREE.SphereGeometry(0.194, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.355)
  );
  crownShellGeo.scale(0.93, 1.0, 1.18);
  crownShellGeo.computeVertexNormals();
  addBikePart(crownShellGeo, helmetShellMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

  // Center 3K Carbon Crown Band
  const crownCarbonGeo = track(
    new THREE.SphereGeometry(
      0.196,
      14,
      14,
      Math.PI * 0.5 - 0.16,
      0.32,
      0,
      Math.PI * 0.35
    )
  );
  crownCarbonGeo.scale(0.93, 1.0, 1.18);
  crownCarbonGeo.computeVertexNormals();
  addBikePart(crownCarbonGeo, riderCarbonArmorMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

  const rearCarbonGeo = track(
    new THREE.SphereGeometry(
      0.196,
      14,
      14,
      Math.PI * 1.5 - 0.16,
      0.32,
      0,
      Math.PI * 0.68
    )
  );
  rearCarbonGeo.scale(0.93, 1.0, 1.18);
  rearCarbonGeo.computeVertexNormals();
  addBikePart(rearCarbonGeo, riderCarbonArmorMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

  // Twin Crimson-Red & Crisp Ice-White Racing Crown Pin-Stripes flanking the Carbon Band!
  for (const hSide of [-1, 1]) {
    const crimsonArcGeo = track(
      new THREE.SphereGeometry(
        0.1968,
        10,
        14,
        Math.PI * 0.5 + hSide * 0.24 - 0.06,
        0.12,
        0.04,
        Math.PI * 0.31
      )
    );
    crimsonArcGeo.scale(0.93, 1.0, 1.18);
    crimsonArcGeo.computeVertexNormals();
    addBikePart(crimsonArcGeo, helmetCrimsonGraphicMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

    const whitePinGeo = track(
      new THREE.SphereGeometry(
        0.1972,
        8,
        14,
        Math.PI * 0.5 + hSide * 0.175 - 0.018,
        0.036,
        0.04,
        Math.PI * 0.31
      )
    );
    whitePinGeo.scale(0.93, 1.0, 1.18);
    whitePinGeo.computeVertexNormals();
    addBikePart(whitePinGeo, suitWhitePipingMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

    const rearCrimsonGeo = track(
      new THREE.SphereGeometry(
        0.1968,
        10,
        14,
        Math.PI * 1.5 + hSide * 0.26 - 0.07,
        0.14,
        0.05,
        Math.PI * 0.62
      )
    );
    rearCrimsonGeo.scale(0.93, 1.0, 1.18);
    rearCrimsonGeo.computeVertexNormals();
    addBikePart(rearCrimsonGeo, helmetCrimsonGraphicMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);
  }

  const backSidesShellGeo = track(
    new THREE.SphereGeometry(
      0.194,
      26,
      14,
      Math.PI * 0.5 + 0.76,
      Math.PI * 2 - 1.52,
      Math.PI * 0.34,
      Math.PI * 0.44
    )
  );
  backSidesShellGeo.scale(0.93, 1.0, 1.18);
  backSidesShellGeo.computeVertexNormals();
  addBikePart(
    backSidesShellGeo,
    helmetShellMat,
    0,
    0.016,
    -0.012,
    0.08,
    0,
    0,
    helmetGroup
  );

  const chinShellGeo = track(
    new THREE.SphereGeometry(
      0.192,
      24,
      12,
      Math.PI * 0.5 - 0.85,
      1.7,
      Math.PI * 0.57,
      Math.PI * 0.24
    )
  );
  chinShellGeo.scale(0.92, 1.02, 1.24);
  chinShellGeo.computeVertexNormals();
  addBikePart(chinShellGeo, helmetShellMat, 0, 0.008, 0.002, 0.12, 0, 0, helmetGroup);

  // Crimson jaw speed-slash accents on lower helmet sides
  for (const hSide of [-1, 1]) {
    addBikePart(
      getCapsule(0.009, 0.095, 0.65, 1.0, 0.9, 5, 10),
      suitCrimsonMat,
      hSide * 0.142,
      -0.058,
      0.085,
      1.25,
      hSide * 0.38,
      0,
      helmetGroup
    );
  }

  addBikePart(
    track(new THREE.TorusGeometry(0.148, 0.022, 10, 24)),
    darkTrimMat,
    0,
    -0.105,
    0.015,
    Math.PI * 0.5 + 0.14,
    0,
    0,
    helmetGroup
  );
  addBikePart(
    getRoundedBox(0.078, 0.034, 0.038, 0.012),
    riderCarbonArmorMat,
    0,
    -0.078,
    0.224,
    0.2,
    0,
    0,
    helmetGroup
  );
  addBikePart(
    getRoundedBox(0.046, 0.01, 0.042, 0.004),
    suitCrimsonMat,
    0,
    -0.078,
    0.228,
    0.2,
    0,
    0,
    helmetGroup
  );

  const upperBrowGasketGeo = track(
    new THREE.SphereGeometry(
      0.195,
      20,
      6,
      Math.PI * 0.5 - 0.78,
      1.56,
      Math.PI * 0.345,
      0.045
    )
  );
  upperBrowGasketGeo.scale(0.93, 1.0, 1.18);
  addBikePart(upperBrowGasketGeo, darkTrimMat, 0, 0.016, -0.01, 0.08, 0, 0, helmetGroup);

  const lowerChinGasketGeo = track(
    new THREE.SphereGeometry(
      0.193,
      20,
      6,
      Math.PI * 0.5 - 0.78,
      1.56,
      Math.PI * 0.555,
      0.045
    )
  );
  lowerChinGasketGeo.scale(0.92, 1.02, 1.24);
  addBikePart(lowerChinGasketGeo, darkTrimMat, 0, 0.008, 0.004, 0.12, 0, 0, helmetGroup);

  const visorShieldGeo = track(
    new THREE.SphereGeometry(
      0.197,
      28,
      14,
      Math.PI * 0.5 - 0.82,
      1.64,
      Math.PI * 0.35,
      Math.PI * 0.235
    )
  );
  visorShieldGeo.scale(0.94, 1.01, 1.21);
  visorShieldGeo.computeVertexNormals();
  const visorMesh = addBikePart(
    visorShieldGeo,
    helmetVisorMat,
    0,
    0.014,
    -0.002,
    0.09,
    0,
    0,
    helmetGroup
  );
  visorMesh.renderOrder = 5;

  addBikePart(
    getRoundedBox(0.026, 0.018, 0.018, 0.006),
    brushedTitaniumMat,
    0,
    -0.036,
    0.236,
    0.1,
    0,
    0,
    helmetGroup
  );
  for (const hSide of [-1, 1]) {
    addBikePart(
      getCyl(0.03, 0.03, 0.016, 16),
      brushedTitaniumMat,
      hSide * 0.172,
      0.012,
      0.044,
      0,
      0,
      Math.PI / 2,
      helmetGroup
    );
    addBikePart(
      getCyl(0.014, 0.014, 0.02, 12),
      suitCrimsonMat,
      hSide * 0.175,
      0.012,
      0.044,
      0,
      0,
      Math.PI / 2,
      helmetGroup
    );
    addBikePart(
      getCyl(0.005, 0.005, 0.01, 8),
      brushedTitaniumMat,
      hSide * 0.118,
      0.024,
      0.184,
      Math.PI / 2,
      hSide * 0.45,
      0,
      helmetGroup
    );
    addBikePart(
      getCapsule(0.013, 0.048, 1.2, 0.7, 1.0, 5, 10),
      riderCarbonArmorMat,
      hSide * 0.056,
      0.132,
      0.105,
      1.15,
      0,
      0,
      helmetGroup
    );
  }
  // Rear 3K Carbon Biplano Aero Spoiler Wing + Crimson Wingtips
  addBikePart(
    getSphere(0.118, 0.96, 0.25, 0.88, 16, 12),
    riderCarbonArmorMat,
    0,
    0.054,
    -0.168,
    -0.18,
    0,
    0,
    helmetGroup
  );
  addBikePart(
    getSphere(0.122, 1.02, 0.09, 0.65, 14, 8),
    suitCrimsonMat,
    0,
    0.058,
    -0.182,
    -0.18,
    0,
    0,
    helmetGroup
  );

  /* ==========================================================================
     4. COAXIAL CLIP-ONS + LOCKED 5-FINGER GLOVES + 2-BONE IK ARMS
     ========================================================================== */
  const UPPER_ARM_LEN = 0.335;
  const FOREARM_LEN = 0.315;

  interface IkArmRig {
    side: -1 | 1;
    shoulderLocal: THREE.Vector3;
    clipOnSideGroup: THREE.Group;
    handTwistGroup: THREE.Group;
    wristLocalOffset: THREE.Vector3;
    reachFingersGroup: THREE.Group;
    leverMesh: THREE.Mesh;
    upperArmGroup: THREE.Group;
    forearmGroup: THREE.Group;
  }
  const armRigs: IkArmRig[] = [];

  const upperArmLimbGeo = getRoundBicepGeo(UPPER_ARM_LEN, 1.08, 1.14, 22);
  const forearmLimbGeo = getBoneLimbGeo(0.064, 0.06, 0.049, FOREARM_LEN, 1.02, 1.08, 20);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    // 1. Coaxial Clip-On Bar & Grip Assembly inside `steerBarGroup`
    const clipOnSideGroup = new THREE.Group();
    clipOnSideGroup.position.set(side * 0.16, 0.006, -0.006);
    clipOnSideGroup.rotation.set(0.12, side * 0.26, -side * 0.16);
    steerBarGroup.add(clipOnSideGroup);

    addBikePart(
      getCyl(0.0155, 0.0155, 0.195, 12),
      brushedTitaniumMat,
      side * 0.072,
      0,
      0,
      0,
      0,
      Math.PI / 2,
      clipOnSideGroup
    );
    addBikePart(
      getCyl(0.0215, 0.0215, 0.124, 16),
      rubberGripMat,
      side * 0.104,
      0,
      0,
      0,
      0,
      Math.PI / 2,
      clipOnSideGroup
    );
    addBikePart(
      getCyl(0.023, 0.019, 0.028, 14),
      suitCrimsonMat,
      side * 0.176,
      0,
      0,
      0,
      0,
      Math.PI / 2,
      clipOnSideGroup
    );
    const leverMesh = addBikePart(
      getRoundedBox(0.112, 0.012, 0.018, 0.005),
      chromeMat,
      side * 0.102,
      -0.002,
      0.048,
      0,
      -side * 0.1,
      0,
      clipOnSideGroup
    );

    // 2. Sculpted 5-Finger MotoGP Glove (Black Leather + 3K Carbon Knuckles + Crimson & White Trim)
    const handTwistGroup = new THREE.Group();
    handTwistGroup.position.set(side * 0.104, 0, 0);
    handTwistGroup.scale.setScalar(1.1);
    clipOnSideGroup.add(handTwistGroup);

    addBikePart(
      getSphere(0.046, 1.06, 0.56, 0.94, 18, 14),
      gloveMat,
      0,
      0.025,
      -0.006,
      -0.18,
      0,
      0,
      handTwistGroup
    );
    // Crimson dorsal glove arch + crisp white piping behind carbon knuckles
    addBikePart(
      getCapsule(0.009, 0.052, 1.0, 0.7, 0.9, 5, 10),
      suitCrimsonMat,
      0,
      0.036,
      -0.018,
      0,
      0,
      Math.PI * 0.5,
      handTwistGroup
    );
    addBikePart(
      getCapsule(0.0055, 0.054, 1.0, 0.7, 0.9, 5, 10),
      suitWhitePipingMat,
      0,
      0.039,
      -0.008,
      0,
      0,
      Math.PI * 0.5,
      handTwistGroup
    );
    // Woven 3K Carbon-Fiber 4-Dome Knuckle Protector + Titanium Studs
    addBikePart(
      getCapsule(0.014, 0.056, 1.0, 0.84, 0.95, 6, 12),
      riderCarbonArmorMat,
      0,
      0.042,
      0.012,
      0,
      0,
      Math.PI * 0.5,
      handTwistGroup
    );
    for (let k = 0; k < 4; k++) {
      const kx = (k - 1.5) * 0.0185;
      addBikePart(
        getSphere(0.0095, 0.95, 1.08, 1.15, 10, 8),
        brushedTitaniumMat,
        kx,
        0.049,
        0.015,
        0,
        0,
        0,
        handTwistGroup
      );
    }

    // Outer 2 Fingers (Ring & Pinky) wrapped tightly around rubber grip
    for (let f = 0; f < 2; f++) {
      const fx = side * (0.01 + f * 0.019);
      addBikePart(
        getCapsule(0.0088, 0.026, 1, 1, 1, 5, 10),
        gloveMat,
        fx,
        0.018,
        0.026,
        1.18,
        0,
        0,
        handTwistGroup
      );
      addBikePart(
        getSphere(0.007, 1.0, 0.7, 1.2, 8, 6),
        riderCarbonArmorMat,
        fx,
        0.026,
        0.028,
        0,
        0,
        0,
        handTwistGroup
      );
      addBikePart(
        getCapsule(0.008, 0.026, 1, 1, 1, 5, 10),
        gloveMat,
        fx,
        -0.01,
        0.025,
        0.18,
        0,
        0,
        handTwistGroup
      );
      addBikePart(
        getCapsule(0.0072, 0.022, 1, 1, 1, 5, 10),
        gloveMat,
        fx,
        -0.025,
        0.004,
        -1.35,
        0,
        0,
        handTwistGroup
      );
    }

    // Inner 2 Fingers (Index & Middle) curled cleanly over grip/lever with compact crimson/white trim
    const reachFingersGroup = new THREE.Group();
    reachFingersGroup.position.set(-side * 0.019, 0.022, 0.016);
    handTwistGroup.add(reachFingersGroup);
    for (const fxOff of [-0.009, 0.009]) {
      addBikePart(
        getCapsule(0.0086, 0.022, 1, 1, 1, 5, 10),
        suitCrimsonMat,
        fxOff,
        -0.004,
        0.012,
        1.42,
        0,
        0,
        reachFingersGroup
      );
      addBikePart(
        getSphere(0.0065, 1.0, 0.65, 1.2, 8, 6),
        suitWhitePipingMat,
        fxOff,
        -0.005,
        0.021,
        0,
        0,
        0,
        reachFingersGroup
      );
      addBikePart(
        getCapsule(0.0076, 0.020, 1, 1, 1, 5, 10),
        gloveMat,
        fxOff,
        -0.02,
        0.02,
        0.24,
        0,
        0,
        reachFingersGroup
      );
    }

    // Opposable 2-Segment Gloved Thumb wrapped underneath inner side of grip
    addBikePart(
      getCapsule(0.0105, 0.028, 1, 1, 1, 5, 10),
      gloveMat,
      -side * 0.028,
      -0.014,
      -0.01,
      0.95,
      side * 0.35,
      -side * 0.45,
      handTwistGroup
    );
    addBikePart(
      getCapsule(0.009, 0.022, 1, 1, 1, 5, 10),
      gloveMat,
      -side * 0.016,
      -0.024,
      0.012,
      1.45,
      0,
      Math.PI * 0.42 * side,
      handTwistGroup
    );

    const wristLocalOffset = new THREE.Vector3(-side * 0.0044, 0.0176, -0.0528);
    addBikePart(
      getSphere(0.044, 1.02, 0.88, 1.05, 14, 10),
      gloveMat,
      -side * 0.004,
      0.016,
      -0.048,
      0,
      0,
      0,
      handTwistGroup
    );

    // 3. Analytical IK Upper Arm Group (`shoulderPos` -> `elbowPos`)
    const upperArmGroup = new THREE.Group();
    bikeCore.add(upperArmGroup);

    // Deltoid Crimson Leather Base + White Relief Seam Ring + 3K Carbon Pad + Brushed Titanium Shoulder Cup!
    addBikePart(
      getSphere(0.098, 1.06, 1.08, 1.06, 18, 14),
      suitCrimsonMat,
      0,
      0.024,
      0.006,
      0,
      0,
      0,
      upperArmGroup
    );
    addBikePart(
      getSphere(0.09, 1.06, 0.94, 1.08, 16, 12),
      suitWhitePipingMat,
      0,
      0.032,
      0.026,
      -0.18,
      0,
      0,
      upperArmGroup
    );
    addBikePart(
      getSphere(0.084, 1.04, 0.9, 1.04, 16, 12),
      riderCarbonArmorMat,
      0,
      0.034,
      0.034,
      -0.18,
      0,
      0,
      upperArmGroup
    );
    addBikePart(
      getSphere(0.05, 0.86, 0.94, 0.72, 14, 10),
      brushedTitaniumMat,
      0,
      0.04,
      0.074,
      -0.18,
      0,
      0,
      upperArmGroup
    );

    // Muscular Black Leather Round x1.5 Bicep/Tricep Shaft + Outer Crimson Panel + White Piping
    addBikePart(upperArmLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, upperArmGroup);
    addBikePart(
      getCapsule(0.028, UPPER_ARM_LEN * 0.52, 1.0, 1.0, 0.82, 6, 12),
      suitCrimsonMat,
      0,
      UPPER_ARM_LEN * 0.5,
      0.094,
      0,
      0,
      0,
      upperArmGroup
    );
    for (const pSide of [-1, 1]) {
      addBikePart(
        getCapsule(0.0085, UPPER_ARM_LEN * 0.54, 0.8, 1.0, 0.85, 5, 10),
        suitWhitePipingMat,
        pSide * 0.036,
        UPPER_ARM_LEN * 0.5,
        0.096,
        0,
        0,
        0,
        upperArmGroup
      );
    }

    // 4. Analytical IK Forearm & Gauntlet Group (`elbowPos` -> `wristPos`)
    const forearmGroup = new THREE.Group();
    bikeCore.add(forearmGroup);

    // Ribbed Elbow Accordion Bellows + Crimson Slider Base + Brushed Titanium MotoGP Elbow Puck!
    addBikePart(
      getSphere(0.068, 1.02, 1.06, 1.05, 16, 12),
      suitSmoothBlackMat,
      0,
      0,
      0,
      0,
      0,
      0,
      forearmGroup
    );
    for (let er = -1; er <= 1; er++) {
      addBikePart(
        getSphere(0.063, 1.02, 0.16, 0.98, 12, 8),
        er === 0 ? suitWhitePipingMat : suitFlexRibMat,
        0,
        0.028 + er * 0.016,
        0.012,
        0,
        0,
        0,
        forearmGroup
      );
    }
    addBikePart(
      getSphere(0.056, 0.92, 1.32, 0.74, 14, 10),
      suitCrimsonMat,
      0,
      0.012,
      0.042,
      0,
      0,
      0,
      forearmGroup
    );
    addBikePart(
      getSphere(0.047, 0.84, 1.2, 0.7, 14, 10),
      brushedTitaniumMat,
      0,
      0.012,
      0.055,
      0,
      0,
      0,
      forearmGroup
    );

    // Muscular Black Leather Forearm Shaft + 3K Carbon Dorsal Forearm Shield + Crimson & White Flared Gauntlet Cuff!
    addBikePart(forearmLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, forearmGroup);
    addBikePart(
      getCapsule(0.027, FOREARM_LEN * 0.46, 1.0, 1.0, 0.64, 6, 12),
      riderCarbonArmorMat,
      0,
      FOREARM_LEN * 0.44,
      0.052,
      0,
      0,
      0,
      forearmGroup
    );
    // Flared Two-Tone Gauntlet Cuff (Crimson outer cuff + 3K Carbon shield + Crisp White Wrist Strap!)
    addBikePart(
      getTaperedLimb(0.055, 0.063, 0.066, 0.115, 1.08, 1.06, 16),
      suitCrimsonMat,
      0,
      FOREARM_LEN - 0.062,
      0.002,
      0,
      0,
      0,
      forearmGroup
    );
    addBikePart(
      getCapsule(0.024, 0.055, 1.05, 1.0, 0.56, 5, 10),
      riderCarbonArmorMat,
      0,
      FOREARM_LEN - 0.062,
      0.05,
      0,
      0,
      0,
      forearmGroup
    );
    addBikePart(
      getSphere(0.023, 0.88, 1.25, 0.7, 12, 10),
      brushedTitaniumMat,
      side * 0.027,
      FOREARM_LEN - 0.048,
      0.05,
      0,
      0,
      0,
      forearmGroup
    );
    addBikePart(
      track(new THREE.TorusGeometry(0.054, 0.0072, 8, 18)),
      suitWhitePipingMat,
      0,
      FOREARM_LEN - 0.012,
      0,
      Math.PI * 0.5,
      0,
      0,
      forearmGroup
    );

    armRigs.push({
      side,
      shoulderLocal: new THREE.Vector3(side * 0.232, 0.328, 0.238),
      clipOnSideGroup,
      handTwistGroup,
      wristLocalOffset,
      reachFingersGroup,
      leverMesh,
      upperArmGroup,
      forearmGroup,
    });
  }

  /* ==========================================================================
     5. ZERO-INTERSECTION OUTER-CORRIDOR 2-BONE IK LEGS & TRI-TONE RACING BOOTS
     ========================================================================== */
  const THIGH_LEN = 0.415;
  const SHIN_LEN = 0.395;

  interface IkLegRig {
    side: -1 | 1;
    hipLocal: THREE.Vector3;
    bootGroup: THREE.Group;
    ankleLocalOffset: THREE.Vector3;
    thighGroup: THREE.Group;
    shinGroup: THREE.Group;
    smoothInsideOpen: number;
  }
  const legRigs: IkLegRig[] = [];

  // Slightly laterally contoured (`sx = 0.88`) so inner thigh/shin has generous clearance outside tank & frame!
  const thighLimbGeo = getBoneLimbGeo(0.09, 0.084, 0.072, THIGH_LEN, 0.88, 1.08, 20);
  const shinLimbGeo = getBoneLimbGeo(0.072, 0.066, 0.05, SHIN_LEN, 0.9, 1.06, 20);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    // 1. Hinged Biomechanical MotoGP Racing Boot (31.8 cm / +42% anatomical 1:3 ankle-to-toe length)
    // Outset footpeg top contact surface is `(side * 0.262, 0.450, -0.105)`; heel step hooks peg at z_local = 0
    const bootGroup = new THREE.Group();
    bootGroup.position.set(side * 0.266, 0.45, -0.105);
    bootGroup.rotation.set(0.11, side * 0.045, 0);
    bikeCore.add(bootGroup);

    // Split Brutal Commando Racing Sole: Deep Heel/Forefoot Tread Lugs + Thick Heel + Arch Bridge + Compact Forefoot
    for (const lugZ of [-0.062, -0.038, 0.028, 0.054, 0.078]) {
      addBikePart(
        getRoundedBox(lugZ > 0 ? 0.098 : 0.094, 0.011, 0.015, 0.003, 1),
        rubberGripMat,
        0,
        0.0055,
        lugZ,
        0,
        0,
        0,
        bootGroup
      );
    }
    addBikePart(
      getRoundedBox(0.096, 0.030, 0.060, 0.006, 2),
      rubberGripMat,
      0,
      0.023,
      -0.048,
      0,
      0,
      0,
      bootGroup
    );
    addBikePart(
      getRoundedBox(0.072, 0.016, 0.042, 0.004, 1),
      rubberGripMat,
      0,
      0.028,
      -0.004,
      0,
      0,
      0,
      bootGroup
    );
    addBikePart(
      getRoundedBox(0.100, 0.022, 0.078, 0.006, 2),
      rubberGripMat,
      0,
      0.019,
      0.054,
      0.02,
      0,
      0,
      bootGroup
    );
    addBikePart(
      getRoundedBox(0.092, 0.018, 0.028, 0.005, 2),
      rubberGripMat,
      0,
      0.022,
      0.084,
      0.12,
      0,
      0,
      bootGroup
    );
    // Pronounced High Sculpted Instep Arch rising steeply to tall ankle cuff
    addBikePart(
      getCapsule(0.046, 0.064, 0.98, 0.92, 0.90, 8, 16),
      bootMat,
      0,
      0.076,
      0.012,
      Math.PI * 0.5 + 0.46,
      0,
      0,
      bootGroup
    );
    // Short, Wide & Chunky Armored Toe Box
    addBikePart(
      getSphere(0.047, 1.08, 0.78, 1.02, 16, 12),
      bootMat,
      0,
      0.046,
      0.062,
      0,
      0,
      0,
      bootGroup
    );
    // 4-Ribbed Accordion Instep Flex Bellows (`Гофра подъема стопы`)
    for (let ib = 0; ib < 4; ib++) {
      const ibMat =
        ib === 1 ? suitWhitePipingMat : ib === 2 ? suitCrimsonMat : suitFlexRibMat;
      addBikePart(
        getSphere(0.044, 0.98, 0.2, 0.64, 12, 8),
        ibMat,
        0,
        0.082 - ib * 0.007,
        0.008 + ib * 0.011,
        0.58,
        0,
        0,
        bootGroup
      );
    }
    // Crimson-Red Lateral Speed Slash + Crisp Ice-White 3D Piping Welt along shorter chunky flank
    addBikePart(
      getCapsule(0.017, 0.076, 0.55, 1.0, 0.95, 6, 10),
      suitCrimsonMat,
      side * 0.040,
      0.052,
      0.026,
      Math.PI * 0.5 + 0.24,
      0,
      0,
      bootGroup
    );
    addBikePart(
      getCapsule(0.007, 0.086, 1, 1, 1, 5, 8),
      suitWhitePipingMat,
      side * 0.046,
      0.060,
      0.030,
      Math.PI * 0.5 + 0.24,
      0,
      0,
      bootGroup
    );
    // Textured 3K Carbon Gear-Shifter Pad over compact toe vamp
    addBikePart(
      getRoundedBox(0.078, 0.014, 0.048, 0.005, 2),
      riderCarbonArmorMat,
      0,
      0.058,
      0.070,
      0.16,
      0,
      0,
      bootGroup
    );
    // External Crimson-Red Heel Counter Cup + 3K Carbon Heel Armor Guard
    addBikePart(
      getSphere(0.052, 1.04, 1.04, 1.04, 14, 12),
      suitCrimsonMat,
      0,
      0.058,
      -0.046,
      0,
      0,
      0,
      bootGroup
    );
    // Hinged Biomechanical 3K Carbon Ankle Torsion Brace + Brushed Titanium Lateral Malleolus Pivot Disc
    addBikePart(
      getTaperedLimb(0.060, 0.057, 0.053, 0.125, 1.0, 1.08, 16),
      riderCarbonArmorMat,
      0,
      0.104,
      -0.026,
      -0.22,
      0,
      0,
      bootGroup
    );
    addBikePart(
      getSphere(0.024, 0.62, 1.0, 1.0, 10, 8),
      brushedTitaniumMat,
      side * 0.054,
      0.086,
      -0.026,
      0,
      0,
      0,
      bootGroup
    );
    // Compact Brushed Titanium Outer Toe Slider Puck
    addBikePart(
      getSphere(0.027, 0.68, 0.62, 1.32, 12, 10),
      brushedTitaniumMat,
      side * 0.045,
      0.034,
      0.088,
      0,
      side * 0.2,
      0,
      bootGroup
    );

    const ankleLocalOffset = new THREE.Vector3(0, 0.104, -0.026);

    // 2. Analytical IK Muscular Thigh Group (`hipPos` -> `kneePos`, local +Y = bone axis, +Z = front/outer quad)
    const thighGroup = new THREE.Group();
    bikeCore.add(thighGroup);

    addBikePart(thighLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, thighGroup);

    // Bold Crimson-Red Outer Thigh Speed-Slash Panel + Twin Crisp Ice-White 3D Relief Piping Welts!
    addBikePart(
      getCapsule(0.028, THIGH_LEN * 0.56, 0.72, 1.0, 1.18, 6, 12),
      suitCrimsonMat,
      side * 0.06,
      THIGH_LEN * 0.45,
      0.016,
      0,
      0,
      0,
      thighGroup
    );
    addBikePart(
      getCapsule(0.0095, THIGH_LEN * 0.58, 0.85, 1.0, 0.9, 5, 10),
      suitWhitePipingMat,
      side * 0.056,
      THIGH_LEN * 0.45,
      0.052,
      0,
      0,
      0,
      thighGroup
    );
    addBikePart(
      getCapsule(0.009, THIGH_LEN * 0.56, 0.85, 1.0, 0.9, 5, 10),
      suitWhitePipingMat,
      side * 0.058,
      THIGH_LEN * 0.45,
      -0.022,
      0,
      0,
      0,
      thighGroup
    );

    // 3K Carbon Anterior Quad Shield + White Racing Logo Chevron on Outer Quad!
    addBikePart(
      getCapsule(0.025, THIGH_LEN * 0.46, 0.92, 1.0, 0.62, 6, 12),
      riderCarbonArmorMat,
      side * 0.014,
      THIGH_LEN * 0.42,
      0.062,
      0,
      0,
      0,
      thighGroup
    );
    addBikePart(
      getCapsule(0.0085, 0.078, 1, 1, 0.8, 5, 8),
      suitWhitePipingMat,
      side * 0.072,
      THIGH_LEN * 0.46,
      0.022,
      0.52,
      0,
      0,
      thighGroup
    );

    // 4-Ribbed Above-Knee Accordion Stretch Bellows (`Надколенные гофры` with white & crimson contrast ribs!)
    for (let kr = 0; kr < 4; kr++) {
      const kMat =
        kr === 1
          ? suitWhitePipingMat
          : kr === 2
          ? suitCrimsonMat
          : suitFlexRibMat;
      addBikePart(
        getSphere(0.068, 0.92, 0.14, 0.94, 14, 8),
        kMat,
        0,
        THIGH_LEN * (0.75 + kr * 0.048),
        0.02,
        0,
        0,
        0,
        thighGroup
      );
    }

    // Thin Rubberized Inner Knee-Grip Pad (kisses exterior tank pad without protruding inward!)
    addBikePart(
      getCapsule(0.012, 0.15, 0.35, 1.0, 1.35, 5, 10),
      suitFlexRibMat,
      -side * 0.066,
      THIGH_LEN * 0.62,
      0.012,
      0,
      0,
      0,
      thighGroup
    );

    // 3. Analytical IK Shin & Knee-Slider Group (`kneePos` -> `anklePos`, local +Y = bone axis, +Z = front shin)
    const shinGroup = new THREE.Group();
    bikeCore.add(shinGroup);

    // Sculpted 3K Carbon Kneecap Cup + Crimson Slider Base Mount + Brushed Titanium / White MotoGP Knee Puck!
    addBikePart(
      getSphere(0.074, 0.94, 1.08, 1.08, 18, 14),
      riderCarbonArmorMat,
      0,
      0.008,
      0.014,
      0,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getSphere(0.058, 0.68, 1.26, 1.12, 14, 12),
      suitCrimsonMat,
      side * 0.048,
      0.022,
      0.024,
      0,
      side * 0.24,
      0,
      shinGroup
    );
    addBikePart(
      getSphere(0.048, 0.62, 1.12, 0.96, 14, 12),
      brushedTitaniumMat,
      side * 0.062,
      0.022,
      0.032,
      0,
      side * 0.24,
      0,
      shinGroup
    );

    // Muscular Black Leather Calf Shaft + 3K Carbon Molded Shin Guard + Crimson & White Boot Over-Cuff!
    addBikePart(shinLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, shinGroup);
    addBikePart(
      getCapsule(0.031, SHIN_LEN * 0.52, 0.94, 1.0, 0.66, 6, 12),
      riderCarbonArmorMat,
      0,
      SHIN_LEN * 0.44,
      0.044,
      0,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getCapsule(0.0085, SHIN_LEN * 0.48, 0.85, 1.0, 0.85, 5, 10),
      suitWhitePipingMat,
      side * 0.028,
      SHIN_LEN * 0.44,
      0.046,
      0,
      0,
      0,
      shinGroup
    );
    // Tall Brutal Armored MotoGP Boot Over-Cuff Shaft + Dual Ratchet Buckles + Carbon Shin Plate
    addBikePart(
      getTaperedLimb(0.068, 0.064, 0.058, 0.228, 0.98, 1.08, 16),
      bootMat,
      0,
      SHIN_LEN - 0.228,
      0.004,
      0,
      0,
      0,
      shinGroup
    );
    addBikePart(
      track(new THREE.TorusGeometry(0.066, 0.011, 8, 18)),
      bootMat,
      0,
      SHIN_LEN - 0.226,
      0.004,
      Math.PI * 0.5,
      0,
      0,
      shinGroup
    );
    addBikePart(
      track(new THREE.TorusGeometry(0.068, 0.006, 8, 18)),
      suitWhitePipingMat,
      0,
      SHIN_LEN - 0.229,
      0.004,
      Math.PI * 0.5,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getRoundedBox(0.078, 0.145, 0.025, 0.007, 2),
      riderCarbonArmorMat,
      0,
      SHIN_LEN - 0.152,
      0.056,
      0.06,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getRoundedBox(0.046, 0.095, 0.014, 0.004, 1),
      suitCrimsonMat,
      0,
      SHIN_LEN - 0.155,
      0.065,
      0.06,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getRoundedBox(0.124, 0.022, 0.118, 0.006, 2),
      riderCarbonArmorMat,
      0,
      SHIN_LEN - 0.104,
      0.004,
      0,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getRoundedBox(0.126, 0.022, 0.120, 0.006, 2),
      riderCarbonArmorMat,
      0,
      SHIN_LEN - 0.178,
      0.004,
      0,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getRoundedBox(0.016, 0.028, 0.036, 0.004, 1),
      brushedTitaniumMat,
      side * 0.064,
      SHIN_LEN - 0.104,
      0.008,
      0,
      0,
      0,
      shinGroup
    );
    addBikePart(
      getRoundedBox(0.016, 0.028, 0.036, 0.004, 1),
      brushedTitaniumMat,
      side * 0.065,
      SHIN_LEN - 0.178,
      0.008,
      0,
      0,
      0,
      shinGroup
    );

    legRigs.push({
      side,
      hipLocal: new THREE.Vector3(side * 0.186, 0.896, -0.205),
      bootGroup,
      ankleLocalOffset,
      thighGroup,
      shinGroup,
      smoothInsideOpen: 0,
    });
  }

  /* ==========================================================================
     6. SUPERSONIC PLASMA NITRO PLUME & TWIN EXHAUST BACKFIRE BURSTS
     ========================================================================== */
  const plumeOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const plumeInnerMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const nitroPlumeGroup = new THREE.Group();
  nitroPlumeGroup.position.set(0, 0.88, -1.35);
  nitroPlumeGroup.visible = false;
  bikeCore.add(nitroPlumeGroup);

  const outerCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.14, 1.55, 14)),
    plumeOuterMat
  );
  outerCone.rotation.x = -Math.PI / 2;
  const innerCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.075, 0.95, 12)),
    plumeInnerMat
  );
  innerCone.rotation.x = -Math.PI / 2;
  innerCone.position.z = 0.22;
  const shockRing1 = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.11, 0.02, 8, 18)),
    plumeInnerMat
  );
  shockRing1.position.z = 0.3;
  const shockRing2 = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.08, 0.016, 8, 18)),
    plumeOuterMat
  );
  shockRing2.position.z = -0.15;

  nitroPlumeGroup.add(outerCone, innerCone, shockRing1, shockRing2);

  const backfireOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff7a18,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const backfireInnerMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x60d8ff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const backfireGroup = new THREE.Group();
  backfireGroup.visible = false;
  bikeCore.add(backfireGroup);

  const bfFlameOuterGeo = track(new THREE.ConeGeometry(0.062, 0.56, 10));
  const bfFlameInnerGeo = track(new THREE.ConeGeometry(0.036, 0.34, 8));
  for (const side of [-1, 1]) {
    const fOut = new THREE.Mesh(bfFlameOuterGeo, backfireOuterMat);
    fOut.rotation.x = -Math.PI / 2 + 0.18;
    fOut.position.set(side * 0.085, 0.89, -1.34);
    const fIn = new THREE.Mesh(bfFlameInnerGeo, backfireInnerMat);
    fIn.rotation.x = -Math.PI / 2 + 0.18;
    fIn.position.set(side * 0.085, 0.88, -1.24);
    backfireGroup.add(fOut, fIn);
  }

  // Smoothed kinematic state (zero GC allocations)
  let riderMounted = true;
  let smoothTuck = 0;
  let smoothThrottle = 0;
  let smoothBrake = 0;
  let smoothClutch = 0;
  let smoothStopPlant = 0;

  const solveAllRiderLimbs = (steerAngle: number, speedAbs: number, timeSec: number, dt: number) => {
    riderPelvisGroup.updateMatrix();
    riderTorsoGroup.updateMatrix();
    steerBarGroup.updateMatrix();

    const roadMicroBuzz =
      speedAbs > 10 ? Math.sin(timeSec * 36) * 0.004 * clamp(speedAbs / 220, 0, 1) : 0;

    // 1. Solve Exact 2-Bone IK for Left & Right Arms (Shoulders -> Elbows -> Locked Handlebar Wrists)
    for (let i = 0; i < armRigs.length; i++) {
      const arm = armRigs[i];
      const s = arm.side;

      const gripTwist =
        s === -1
          ? -smoothThrottle * 0.32 + smoothBrake * 0.08
          : smoothClutch * 0.1;
      arm.handTwistGroup.rotation.x = gripTwist;

      const leverPull = s === -1 ? smoothBrake : smoothClutch;
      arm.leverMesh.rotation.y = -s * 0.1 + s * leverPull * 0.22;
      arm.reachFingersGroup.rotation.x = leverPull * 0.42;

      arm.clipOnSideGroup.updateMatrix();
      arm.handTwistGroup.updateMatrix();

      _shoulderPos
        .copy(arm.shoulderLocal)
        .applyMatrix4(riderTorsoGroup.matrix)
        .applyMatrix4(riderPelvisGroup.matrix);

      _wristPos
        .copy(arm.wristLocalOffset)
        .applyMatrix4(arm.handTwistGroup.matrix)
        .applyMatrix4(arm.clipOnSideGroup.matrix)
        .applyMatrix4(steerBarGroup.matrix);

      const insideFactor = clamp(steerAngle * s * 2.45, -1, 1);
      const insideDrop = Math.max(0, insideFactor);
      const brakeStraighten = smoothBrake * 0.08;
      _elbowPole.set(
        s * (0.495 + insideDrop * 0.12 - brakeStraighten * 0.4) + steerAngle * 0.12,
        1.03 - smoothTuck * 0.22 - insideDrop * 0.13 + brakeStraighten + roadMicroBuzz,
        0.28 + smoothTuck * 0.09 - brakeStraighten * 0.3
      );

      solveTwoBoneIK(
        _shoulderPos,
        _wristPos,
        _elbowPole,
        UPPER_ARM_LEN,
        FOREARM_LEN,
        _elbowPos,
        _ikPlaneSide
      );

      orientBoneSegment(
        arm.upperArmGroup,
        _shoulderPos,
        _elbowPos,
        _ikPlaneSide,
        UPPER_ARM_LEN
      );
      orientBoneSegment(
        arm.forearmGroup,
        _elbowPos,
        _wristPos,
        _ikPlaneSide,
        FOREARM_LEN
      );
    }

    // 2. Solve Exact 2-Bone IK for Left & Right Legs (Apex Knee-Out Hang-Off + Stationary Left Foot Plant!)
    for (let i = 0; i < legRigs.length; i++) {
      const leg = legRigs[i];
      const s = leg.side;

      const footActuation = s === 1 ? smoothClutch * 0.16 : smoothBrake * 0.12;
      const isPlantLeg = s === 1 ? smoothStopPlant : 0;
      leg.bootGroup.position.set(
        s * (0.266 + isPlantLeg * 0.125),
        0.45 - isPlantLeg * 0.28,
        -0.105 + isPlantLeg * 0.14
      );
      leg.bootGroup.rotation.x = THREE.MathUtils.lerp(0.14 + footActuation, 0.02, isPlantLeg);

      const targetInsideOpen = Math.max(0, steerAngle * s) * (1 - isPlantLeg * 0.8);
      leg.smoothInsideOpen =
        dt > 0
          ? THREE.MathUtils.damp(leg.smoothInsideOpen, targetInsideOpen, 12, dt)
          : targetInsideOpen;
      leg.bootGroup.rotation.y = s * (0.06 + leg.smoothInsideOpen * 0.34 + isPlantLeg * 0.18);
      leg.bootGroup.updateMatrix();

      _hipPos.copy(leg.hipLocal).applyMatrix4(riderPelvisGroup.matrix);
      _anklePos.copy(leg.ankleLocalOffset).applyMatrix4(leg.bootGroup.matrix);

      // Keep outside hip/knee from ever dipping inside the sculpted tank/fairing recess during turns!
      if (s * _hipPos.x < 0.184) {
        _hipPos.x = s * 0.184;
      }

      const openAmt = leg.smoothInsideOpen;
      const rawPoleOut = 0.348 + openAmt * 0.54 + s * steerAngle * 0.05 + isPlantLeg * 0.12;
      const safePoleOut = Math.max(0.344, rawPoleOut);
      _kneePole.set(
        s * safePoleOut,
        0.795 - openAmt * 0.24 - isPlantLeg * 0.22,
        0.34 - openAmt * 0.12 + isPlantLeg * 0.14
      );

      solveTwoBoneIK(
        _hipPos,
        _anklePos,
        _kneePole,
        THIGH_LEN,
        SHIN_LEN,
        _kneePos,
        _ikPlaneSide
      );

      orientBoneSegment(leg.thighGroup, _hipPos, _kneePos, _ikPlaneSide, THIGH_LEN);
      orientBoneSegment(leg.shinGroup, _kneePos, _anklePos, _ikPlaneSide, SHIN_LEN);
    }
  };

  // Pose all IK limbs immediately at construction time so frame 0 in Garage & Race has 100% clearance!
  solveAllRiderLimbs(0, 0, 0, 0);

  return {
    rootGroup,
    applyPaint: (bodyHex: string, neonHex: string) => {
      // Updates superbike bodywork & neon accents; hero racer preserves signature black/carbon/crimson/white suit!
      bodyMat.color.set(bodyHex);
      neonMat.color.set(neonHex);
    },
    setRiderMounted: (mounted: boolean) => {
      riderMounted = mounted;
      riderPelvisGroup.visible = mounted;
      for (let i = 0; i < armRigs.length; i++) {
        armRigs[i].upperArmGroup.visible = mounted;
        armRigs[i].forearmGroup.visible = mounted;
        armRigs[i].handTwistGroup.visible = mounted;
      }
      for (let i = 0; i < legRigs.length; i++) {
        legRigs[i].thighGroup.visible = mounted;
        legRigs[i].shinGroup.visible = mounted;
        legRigs[i].bootGroup.visible = mounted;
      }
    },
    updateVisuals: ({
      speedKmh,
      steerAngle,
      pitchAngle,
      wheelieAngle = 0,
      forkCompression = 0,
      backfireIntensity = 0,
      throttle01 = 0,
      brake01 = 0,
      clutch01 = 0,
      altitudeMeters,
      isBoosting,
      timeSec,
      dt,
    }) => {
      const wheelieLiftY = Math.sin(Math.max(0, wheelieAngle)) * 0.98;
      const kickstandRoll = !riderMounted && Math.abs(speedKmh) < 1 ? 0.14 : 0;
      const effSteer = !riderMounted && Math.abs(speedKmh) < 1 ? -0.32 : steerAngle;
      tiltPivot.position.y = altitudeMeters + wheelieLiftY;
      tiltPivot.rotation.z = steerAngle * 1.25 + kickstandRoll;
      tiltPivot.rotation.y = -steerAngle * 0.24;
      tiltPivot.rotation.x = pitchAngle * 0.85 + wheelieAngle;

      const comp = clamp(forkCompression, 0, 1);
      frontForkSlideGroup.position.set(0, -comp * 0.048, -comp * 0.018);
      steerBarGroup.rotation.y = THREE.MathUtils.damp(
        steerBarGroup.rotation.y,
        -effSteer * 0.22,
        14,
        dt
      );

      const speedAbs = Math.abs(speedKmh);
      const inferredGas =
        throttle01 > 0
          ? throttle01
          : isBoosting
          ? 1.0
          : clamp((speedAbs - 55) / 160, 0, 0.75);
      const inferredBrake = brake01 > 0 ? brake01 : clamp(comp * 1.15, 0, 1);
      const inferredClutch =
        clutch01 > 0 ? clutch01 : clamp(backfireIntensity * 0.9, 0, 1);

      smoothThrottle = THREE.MathUtils.damp(smoothThrottle, inferredGas, 12, dt);
      smoothBrake = THREE.MathUtils.damp(smoothBrake, inferredBrake, 14, dt);
      smoothClutch = THREE.MathUtils.damp(smoothClutch, inferredClutch, 16, dt);

      const breathWave = Math.sin(timeSec * 2.4);
      torsoBreathingGroup.scale.set(
        1 + breathWave * 0.012,
        1 + breathWave * 0.008,
        1 + breathWave * 0.016
      );

      const targetStopPlant = riderMounted && speedAbs < 3.5 && altitudeMeters < 0.05 ? 1 : 0;
      smoothStopPlant =
        dt > 0 ? THREE.MathUtils.damp(smoothStopPlant, targetStopPlant, 10, dt) : targetStopPlant;

      const targetTuck =
        clamp((speedAbs - 55) / 150, 0, 1) * 0.22 +
        (isBoosting ? 0.12 : 0) +
        smoothThrottle * 0.045 -
        smoothBrake * 0.15 -
        smoothStopPlant * 0.06 -
        wheelieAngle * 0.24;
      smoothTuck = THREE.MathUtils.damp(smoothTuck, targetTuck, 10, dt);

      const targetShiftX = steerAngle * 0.21 + smoothStopPlant * 0.03;
      const targetPelvisRoll = steerAngle * 0.22;
      riderPelvisGroup.position.x = THREE.MathUtils.damp(
        riderPelvisGroup.position.x,
        targetShiftX,
        12,
        dt
      );
      riderPelvisGroup.rotation.z = THREE.MathUtils.damp(
        riderPelvisGroup.rotation.z,
        targetPelvisRoll,
        12,
        dt
      );

      riderTorsoGroup.position.x = THREE.MathUtils.damp(
        riderTorsoGroup.position.x,
        steerAngle * 0.045,
        12,
        dt
      );
      riderTorsoGroup.rotation.x = smoothTuck;
      riderTorsoGroup.rotation.z = THREE.MathUtils.damp(
        riderTorsoGroup.rotation.z,
        steerAngle * 0.2,
        12,
        dt
      );
      riderTorsoGroup.rotation.y = THREE.MathUtils.damp(
        riderTorsoGroup.rotation.y,
        -steerAngle * 0.19,
        12,
        dt
      );

      const idleScanYaw =
        Math.abs(steerAngle) < 0.015 && speedAbs < 55
          ? Math.sin(timeSec * 0.85) * 0.085
          : 0;
      helmetGroup.rotation.y = THREE.MathUtils.damp(
        helmetGroup.rotation.y,
        -steerAngle * 0.44 + idleScanYaw,
        12,
        dt
      );
      helmetGroup.rotation.z = THREE.MathUtils.damp(
        helmetGroup.rotation.z,
        -steerAngle * 0.34,
        12,
        dt
      );
      helmetGroup.rotation.x = -smoothTuck * 0.82 + smoothBrake * 0.08;

      if (riderMounted) {
        solveAllRiderLimbs(steerAngle, speedAbs, timeSec, dt);
      }

      const sScale = Math.max(0.35, 1 - altitudeMeters * 0.1);
      shadowMesh.scale.set(sScale, sScale * (1 - wheelieAngle * 0.28), 1);
      shadowMat.opacity = Math.max(0.18, 1 - altitudeMeters * 0.14);

      const spin = (speedKmh / 3.6) * dt * 2.5;
      wheelSpinGroups.forEach((wg, idx) => {
        const airDecay = idx === 0 && wheelieAngle > 0.08 ? 0.68 : 1.0;
        wg.rotation.x += spin * airDecay;
      });

      nitroPlumeGroup.visible = isBoosting;
      if (isBoosting) {
        const pulseZ = 1.0 + Math.sin(timeSec * 52) * 0.32;
        const pulseXY = 0.94 + Math.cos(timeSec * 40) * 0.15;
        nitroPlumeGroup.scale.set(pulseXY, pulseXY, pulseZ);
      }

      backfireGroup.visible = backfireIntensity > 0.04 && !isBoosting;
      if (backfireGroup.visible) {
        const flick = 0.75 + Math.abs(Math.sin(timeSec * 68)) * 0.65;
        backfireGroup.scale.set(
          0.85 + backfireIntensity * 0.35,
          0.85 + backfireIntensity * 0.35,
          backfireIntensity * flick * 1.25
        );
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
