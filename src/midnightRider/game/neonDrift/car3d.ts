import * as THREE from 'three';
import {
  CAR_CATALOG,
  CarVisualTuning,
  TrafficChassisId,
} from './coreStub';
import { addTrackHypercarAeroDetails } from './hypercarDetails';
import { attachAuthenticFerrariGlb } from './ferrariGlbLoader';
import {
  getCachedBusCabinCrewGeo,
  getCachedCarCabinCrewGeo,
  getCachedEmergencyCrewGeo,
  getSharedCabinOccupantMaterial,
} from './cabinOccupants';
import {
  getTransitRearBadgeMaterial,
  getTransitWideRouteBoardMaterial,
} from '../transitRoutes';
import { createAdaptivePbrMaterial } from '../../../game/perfProfile';

export interface WheelRig {
  steerG: THREE.Group;
  spinG: THREE.Group;
  isFront: boolean;
}

export interface Car3DInstance {
  group: THREE.Group;
  wheels: WheelRig[];
  nitroFlames: THREE.Mesh[];
  shieldMesh: THREE.Mesh;
  underglowLight: THREE.PointLight;
  collisionHalfWidth: number;
  collisionHalfLength: number;
  roofHeight: number;
  setBrakeLights: (braking: boolean) => void;
  setReverseLights?: (reversing: boolean) => void;
  setTransitRoute?: (routeId: string) => void;
  setPassengerDoorOpen?: (open01: number) => void;
  dispose: () => void;
  updateVisuals: (params: {
    forwardSpeed: number;
    steerAngle: number;
    pitch: number;
    roll: number;
    nitroActive: boolean;
    shieldActive: boolean;
    dt: number;
  }) => void;
}

/* ============================================================================
 * GLOBAL GEOMETRY & MATERIAL CACHE
 * Ensures 0ms instant vehicle spawning and zero WebGL shader stutter!
 * ============================================================================ */
const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();
const plateMatCache = new Map<string, THREE.MeshBasicMaterial>();

function cachedGeo<T extends THREE.BufferGeometry>(
  key: string,
  factory: () => T
): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) {
    g = factory();
    g.userData.shared = true;
    geoCache.set(key, g);
  }
  return g;
}

function cachedMat<T extends THREE.Material>(
  key: string,
  factory: () => T
): T {
  let m = matCache.get(key) as T | undefined;
  if (!m) {
    m = factory();
    m.userData.shared = true;
    matCache.set(key, m);
  }
  return m;
}

/**
 * Replaces sharp BoxGeometry with a true 3D Rounded/Filleted Box!
 * Every edge and corner is smoothly curved — zero sharp "Lego" angles!
 */
function getRoundedBox(
  w: number,
  h: number,
  d: number,
  radius?: number,
  segs = 4
): THREE.BufferGeometry {
  const maxR = Math.min(w, h, d) * 0.46;
  const r = Math.min(maxR, radius ?? Math.min(w, h, d) * 0.28);
  const key = `rbox_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${r.toFixed(3)}_${segs}`;
  return cachedGeo(key, () => {
    const gw = Math.max(4, segs * 2);
    const gh = Math.max(4, segs * 2);
    const gd = Math.max(4, segs * 2);
    const geo = new THREE.BoxGeometry(w, h, d, gw, gh, gd);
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
      if (len > 0.00001) {
        v.multiplyScalar(r / len);
      }
      v.add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  });
}

function getCyl(
  rTop: number,
  rBot: number,
  h: number,
  seg = 20
): THREE.CylinderGeometry {
  const key = `cyl_${rTop.toFixed(3)}_${rBot.toFixed(3)}_${h.toFixed(3)}_${seg}`;
  return cachedGeo(key, () => new THREE.CylinderGeometry(rTop, rBot, h, seg));
}

function getSphere(
  r: number,
  wSeg = 22,
  hSeg = 16,
  sx = 1,
  sy = 1,
  sz = 1
): THREE.SphereGeometry {
  const key = `sph_${r.toFixed(3)}_${wSeg}_${hSeg}_${sx.toFixed(2)}_${sy.toFixed(2)}_${sz.toFixed(2)}`;
  return cachedGeo(key, () => {
    const s = new THREE.SphereGeometry(r, wSeg, hSeg);
    if (sx !== 1 || sy !== 1 || sz !== 1) {
      s.scale(sx, sy, sz);
    }
    s.computeVertexNormals();
    return s;
  });
}

function getTorus(
  radius: number,
  tube: number,
  rSeg = 14,
  tSeg = 28,
  arc = Math.PI * 2
): THREE.TorusGeometry {
  const key = `tor_${radius.toFixed(3)}_${tube.toFixed(3)}_${rSeg}_${tSeg}_${arc.toFixed(3)}`;
  return cachedGeo(
    key,
    () => new THREE.TorusGeometry(radius, tube, rSeg, tSeg, arc)
  );
}

/* ============================================================================
 * TRUE 3D PARAMETRIC AUTOMOTIVE LOFTING ENGINE (NFS CARBON / MOST WANTED)
 * Builds a seamless 3D compound-curved car body with:
 * - Rounded plan-view nose & tail taper (no flat front/rear corners)
 * - Coke-bottle door waist + muscular 3D flared front & rear wheel arches
 * - Curved door tumblehome, shoulder line, sculpted hood crease & fastback cabin
 * ============================================================================ */
interface LoftedCarProfile {
  id: string;
  halfLength: number;
  halfWidth: number;
  noseHeight: number;
  hoodHeight: number;
  roofHeight: number;
  deckHeight: number;
  cabinStartZ: number; // rear of cabin (normalized -1..1)
  cabinPeakZ: number;
  cabinEndZ: number; // base of windshield (normalized -1..1)
  cabinWidthRatio: number; // tumblehome narrowing of roof
  archFlare: number; // muscular 3D fender flare over wheels
  waistPinch: number; // coke-bottle door tuck
  noseRoundness: number; // how curved the front bumper is in plan view
  tailRoundness: number; // how curved the rear bumper is in plan view
  isSuv?: boolean;
}

const sstep = (e0: number, e1: number, x: number): number => {
  const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
};

function sampleLongitudinalProfile(
  t: number, // -1 (rear bumper) to +1 (front nose)
  p: LoftedCarProfile
): {
  topY: number;
  shoulderY: number;
  bottomY: number;
  halfW: number;
  roofHalfW: number;
  hoodDip: number;
} {

  // Full-width automotive bumper corners (like Ferrari 458) — avoids pinched torpedo ends
  let widthFactor = 1.0;
  if (t > 0.68) {
    const u = (t - 0.68) / 0.32;
    widthFactor = 1 - Math.pow(u, 2.25) * (0.17 * p.noseRoundness);
  } else if (t < -0.7) {
    const u = (-0.7 - t) / 0.3;
    widthFactor = 1 - Math.pow(u, 2.25) * (0.14 * p.tailRoundness);
  }

  // Muscular 3D Fender Arches around front wheels (t ≈ +0.62) and rear wheels (t ≈ -0.62)
  const frontWheelDist = Math.abs(t - 0.61);
  const rearWheelDist = Math.abs(t + 0.61);
  const frontFlare = Math.exp(-Math.pow(frontWheelDist / 0.19, 2)) * p.archFlare;
  const rearFlare =
    Math.exp(-Math.pow(rearWheelDist / 0.21, 2)) * (p.archFlare * 1.18);

  // Coke-bottle door waist pinch in the middle (t ≈ 0)
  const doorPinch = Math.exp(-Math.pow(t / 0.34, 2)) * p.waistPinch;

  const halfW = p.halfWidth * widthFactor + frontFlare + rearFlare - doorPinch;

  // Beltline / Shoulder height from rear deck to front nose
  let shoulderY = p.hoodHeight;
  if (t >= 0.35) {
    const k = sstep(0.35, 1.0, t);
    shoulderY = p.hoodHeight * (1 - k) + p.noseHeight * k;
  } else if (t <= -0.35) {
    const k = sstep(-0.35, -1.0, t);
    shoulderY = p.deckHeight * (1 - k * 0.22);
  } else {
    const k = sstep(-0.35, 0.35, t);
    shoulderY = p.deckHeight * (1 - k) + p.hoodHeight * k;
  }
  shoulderY += (frontFlare + rearFlare) * 0.36;

  // Centerline Roof / Greenhouse height: True Automotive Roof Plateau + Raked Windshield + Sloped Rear Glass!
  let cabinFactor = 0;
  const cabinSpan = p.cabinEndZ - p.cabinStartZ;
  const roofRearZ =
    p.cabinStartZ + cabinSpan * (p.isSuv || p.id === 'hot_hatch' ? 0.15 : 0.25);
  const roofFrontZ =
    p.cabinEndZ - cabinSpan * (p.isSuv ? 0.23 : 0.27);

  if (t > p.cabinStartZ && t < p.cabinEndZ) {
    if (t > roofFrontZ) {
      const uW = (p.cabinEndZ - t) / Math.max(0.01, p.cabinEndZ - roofFrontZ);
      cabinFactor = Math.sin(uW * Math.PI * 0.5) * 0.97;
    } else if (t < roofRearZ) {
      const uR = (t - p.cabinStartZ) / Math.max(0.01, roofRearZ - p.cabinStartZ);
      cabinFactor = Math.sin(uR * Math.PI * 0.5) * 0.97;
    } else {
      const uP = (t - roofRearZ) / Math.max(0.01, roofFrontZ - roofRearZ);
      cabinFactor = 0.97 + 0.03 * Math.sin(uP * Math.PI);
    }
  }
  const topY = shoulderY + cabinFactor * (p.roofHeight - shoulderY);
  const roofHalfW =
    halfW * (0.86 - cabinFactor * (0.86 - p.cabinWidthRatio));

  // Wheel arch underbody clearance + front splitter & rear diffuser upsweep
  let bottomY = 0.31;
  const wheelWellCut =
    Math.exp(-Math.pow(frontWheelDist / 0.14, 2)) * 0.14 +
    Math.exp(-Math.pow(rearWheelDist / 0.14, 2)) * 0.14;
  bottomY += wheelWellCut;
  if (t > 0.82) {
    bottomY += sstep(0.82, 1.0, t) * 0.08;
  } else if (t < -0.8) {
    bottomY += sstep(-0.8, -1.0, t) * 0.12;
  }

  // Sculpted hood power-valley / air channel
  const hoodDip = t > 0.38 && t < 0.92 ? Math.sin(((t - 0.38) / 0.54) * Math.PI) * 0.04 : 0;

  return { topY, shoulderY, bottomY, halfW, roofHalfW, hoodDip };
}

/**
 * Exact longitudinal Z surface coordinate of the 3D lofted car body at lateral |x|,
 * ensuring headlights, taillights, grilles, and exhausts sit 100% flush with zero air gap!
 */
function getBodySurfaceZ(
  profile: LoftedCarProfile,
  absX: number,
  isFront: boolean
): number {
  const tEnd = isFront ? 0.968 : -0.968;
  const endSample = sampleLongitudinalProfile(tEnd, profile);
  const clampedX = Math.max(0, absX);

  if (clampedX <= endSample.halfW) {
    const ratio = Math.min(1, clampedX / Math.max(0.2, endSample.halfW));
    if (isFront) {
      return (
        tEnd * profile.halfLength -
        Math.pow(ratio, 1.85) * (tEnd - 0.55) * 0.32 * profile.noseRoundness
      );
    }
    return (
      tEnd * profile.halfLength +
      Math.pow(ratio, 1.85) * (-0.55 - tEnd) * 0.26 * profile.tailRoundness
    );
  }

  // Binary search along curved fender shoulder for wide corner lamps
  let lo = 0.55;
  let hi = 0.968;
  for (let iter = 0; iter < 12; iter++) {
    const mid = (lo + hi) * 0.5;
    const tMid = isFront ? mid : -mid;
    const s = sampleLongitudinalProfile(tMid, profile);
    if (s.halfW >= clampedX) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const tHit = isFront ? lo : -lo;
  if (isFront) {
    return (
      tHit * profile.halfLength -
      (tHit - 0.55) * 0.32 * profile.noseRoundness
    );
  }
  return (
    tHit * profile.halfLength +
    (-0.55 - tHit) * 0.26 * profile.tailRoundness
  );
}

function getBodySurfaceYaw(
  profile: LoftedCarProfile,
  signedX: number,
  isFront: boolean
): number {
  const ax = Math.abs(signedX);
  const dx = 0.08;
  const z1 = getBodySurfaceZ(profile, Math.max(0, ax - dx), isFront);
  const z2 = getBodySurfaceZ(profile, ax + dx, isFront);
  const slope = Math.atan2(Math.abs(z1 - z2), dx * 2);
  return (signedX >= 0 ? 1 : -1) * (isFront ? slope : -slope);
}

function getLoftedCarBodyGeo(profile: LoftedCarProfile): THREE.BufferGeometry {
  return cachedGeo(`lofted_car_solid_hull_v10_${profile.id}`, () => {
    const zSteps = 48;
    const ringSteps = 36;
    const vertices: number[] = [];
    const indices: number[] = [];

    const computeRingPoint = (
      t: number,
      ir: number,
      sample: ReturnType<typeof sampleLongitudinalProfile>,
      cabinOpenFactor: number
    ): [number, number, number] => {
      const { topY, shoulderY, bottomY, halfW, roofHalfW, hoodDip } = sample;
      const wellFloorY = Math.max(bottomY + 0.16, profile.noseHeight - 0.04);

      const theta = (ir / ringSteps) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = -Math.cos(theta); // -1 at bottom, +1 at top

      let x = 0;
      let y = 0;

      if (cosT < -0.45) {
        const k = (cosT + 1.0) / 0.55;
        x = sinT * halfW * (0.76 + 0.24 * Math.sqrt(k));
        y = bottomY + k * 0.12;
      } else if (cosT < 0.22) {
        const k = (cosT + 0.45) / 0.67;
        const doorCurve = Math.sin(k * Math.PI) * 0.064;
        x = sinT * (halfW + doorCurve);
        y = bottomY + 0.12 + k * (shoulderY - (bottomY + 0.12));
      } else {
        const k = (cosT - 0.22) / 0.78;
        const smoothK = k * k * (3 - 2 * k);
        const curHalfW = halfW * (1 - smoothK) + roofHalfW * smoothK;
        x = sinT * curHalfW * Math.sqrt(Math.max(0, 1 - k * 0.65));
        const centerCrown = Math.cos(k * Math.PI * 0.5) * 0.036;

        const closedBodyY =
          shoulderY +
          smoothK * (topY - shoulderY) +
          centerCrown -
          smoothK * hoodDip;

        const wellDepthK = sstep(0.08, 0.32, k);
        const openTubY =
          shoulderY + 0.012 - wellDepthK * (shoulderY + 0.012 - wellFloorY);

        y = closedBodyY * (1 - cabinOpenFactor) + openTubY * cabinOpenFactor;
      }

      const absXRatio = Math.min(1, Math.abs(x) / Math.max(0.2, halfW));
      let z = t * profile.halfLength;
      if (t > 0.55) {
        z -= Math.pow(absXRatio, 1.85) * (t - 0.55) * 0.32 * profile.noseRoundness;
      } else if (t < -0.55) {
        z += Math.pow(absXRatio, 1.85) * (-0.55 - t) * 0.26 * profile.tailRoundness;
      }

      return [x, y, z];
    };

    // 1. Main Lofted Hull Skin (-0.968 rear fascia perimeter to +0.968 front fascia perimeter)
    for (let iz = 0; iz <= zSteps; iz++) {
      const uLinear = iz / zSteps;
      const t = -0.968 * Math.cos(uLinear * Math.PI);

      const sample = sampleLongitudinalProfile(t, profile);
      const openIn = sstep(profile.cabinStartZ + 0.01, profile.cabinStartZ + 0.09, t);
      const openOut = 1 - sstep(profile.cabinEndZ - 0.08, profile.cabinEndZ - 0.01, t);
      const cabinOpenFactor = openIn * openOut;

      for (let ir = 0; ir <= ringSteps; ir++) {
        const [x, y, z] = computeRingPoint(t, ir, sample, cabinOpenFactor);
        vertices.push(x, y, z);
      }
    }

    // Outward CCW winding across the entire hull (+Y top, -Y bottom, +X right, -X left, +Z nose, -Z tail)
    const stride = ringSteps + 1;
    for (let iz = 0; iz < zSteps; iz++) {
      for (let ir = 0; ir < ringSteps; ir++) {
        const a = iz * stride + ir;
        const b = (iz + 1) * stride + ir;
        const c = (iz + 1) * stride + (ir + 1);
        const d = iz * stride + (ir + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    // 2. Watertight, Sculpted 3D Front Nose Cap (+Z outward) & Rear Bumper Cap (-Z outward)
    const appendSolidEndCap = (isFront: boolean) => {
      const tEnd = isFront ? 0.968 : -0.968;
      const endSample = sampleLongitudinalProfile(tEnd, profile);
      const midCapY =
        endSample.bottomY * 0.46 + (endSample.shoulderY + 0.02) * 0.54;

      const outerBase = vertices.length / 3;
      for (let ir = 0; ir <= ringSteps; ir++) {
        const [x, y, z] = computeRingPoint(tEnd, ir, endSample, 0);
        vertices.push(x, y, z);
      }

      const midBase = vertices.length / 3;
      for (let ir = 0; ir <= ringSteps; ir++) {
        const [ox, oy] = computeRingPoint(tEnd, ir, endSample, 0);
        const mx = ox * 0.52;
        const my = midCapY + (oy - midCapY) * 0.52;
        const absXRatio = Math.min(1, Math.abs(mx) / Math.max(0.2, endSample.halfW));
        const mz = isFront
          ? tEnd * profile.halfLength -
            Math.pow(absXRatio, 1.85) * (tEnd - 0.55) * 0.32 * profile.noseRoundness +
            0.004
          : tEnd * profile.halfLength +
            Math.pow(absXRatio, 1.85) * (-0.55 - tEnd) * 0.26 * profile.tailRoundness -
            0.004;
        vertices.push(mx, my, mz);
      }

      const centerIdx = vertices.length / 3;
      const centerZ =
        tEnd * profile.halfLength + (isFront ? 0.006 : -0.006);
      vertices.push(0, midCapY, centerZ);

      for (let ir = 0; ir < ringSteps; ir++) {
        const o0 = outerBase + ir;
        const o1 = outerBase + ir + 1;
        const m0 = midBase + ir;
        const m1 = midBase + ir + 1;
        if (isFront) {
          indices.push(m0, o0, o1, m0, o1, m1);
          indices.push(centerIdx, m0, m1);
        } else {
          indices.push(m0, o1, o0, m0, m1, o1);
          indices.push(centerIdx, m1, m0);
        }
      }
    };

    appendSolidEndCap(false);
    appendSolidEndCap(true);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * Generates a Real 3D Structural Greenhouse Roof Cap + Swept A-Pillars, B-Pillars & C-Pillars
 * with true 3D thickness and accurate outward PBR normals (like Three.js ferrari.glb & buses!).
 */
function getCarRoofAndPillarsGeo(profile: LoftedCarProfile): THREE.BufferGeometry {
  return cachedGeo(`lofted_roof_pillars_v6_${profile.id}`, () => {
    const vertices: number[] = [];
    const indices: number[] = [];

    const cabinSpan = profile.cabinEndZ - profile.cabinStartZ;
    const roofRearT =
      profile.cabinStartZ +
      cabinSpan * (profile.isSuv || profile.id === 'hot_hatch' ? 0.14 : 0.24);
    const roofFrontT =
      profile.cabinEndZ - cabinSpan * (profile.isSuv ? 0.22 : 0.26);

    // 1. Solid 3D Contoured Roof Cap Slab (Separate Top & Bottom Headliner Skins + Perimeter Stitches)
    const zSteps = 16;
    const xSteps = 14;
    const roofThickness = 0.036;
    const topBase = 0;

    for (let layer = 0; layer < 2; layer++) {
      const yOff = layer === 0 ? 0.014 : 0.014 - roofThickness;
      for (let iz = 0; iz <= zSteps; iz++) {
        const u = iz / zSteps;
        const t = roofRearT + u * (roofFrontT - roofRearT);
        const { topY, roofHalfW } = sampleLongitudinalProfile(t, profile);

        for (let ix = 0; ix <= xSteps; ix++) {
          const v = (ix / xSteps) * 2 - 1;
          const absV = Math.abs(v);
          const x = v * (roofHalfW + 0.018);
          const centerCrown = Math.cos(v * Math.PI * 0.5) * 0.026;
          const railLift = absV > 0.82 ? Math.pow((absV - 0.82) / 0.18, 2) * 0.014 : 0;
          const y = topY + centerCrown + railLift + yOff;
          const z = t * profile.halfLength - Math.pow(absV, 2) * 0.04;
          vertices.push(x, y, z);
        }
      }
    }

    const stride = xSteps + 1;
    const botBase = (zSteps + 1) * stride;

    for (let iz = 0; iz < zSteps; iz++) {
      for (let ix = 0; ix < xSteps; ix++) {
        // Top skin (+Y outward normal)
        const a = topBase + iz * stride + ix;
        const b = topBase + (iz + 1) * stride + ix;
        const c = topBase + (iz + 1) * stride + (ix + 1);
        const d = topBase + iz * stride + (ix + 1);
        indices.push(a, b, d, b, c, d);

        // Bottom headliner skin (-Y downward normal)
        const ba = botBase + iz * stride + ix;
        const bb = botBase + (iz + 1) * stride + ix;
        const bc = botBase + (iz + 1) * stride + (ix + 1);
        const bd = botBase + iz * stride + (ix + 1);
        indices.push(ba, bd, bb, bb, bd, bc);
      }
    }

    // Stitch perimeter edges of the 3D roof slab (front header, rear header, left & right cantrails)
    for (let ix = 0; ix < xSteps; ix++) {
      // Rear edge (-Z normal)
      const t0 = topBase + ix;
      const t1 = topBase + ix + 1;
      const b0 = botBase + ix;
      const b1 = botBase + ix + 1;
      indices.push(t0, t1, b0, t1, b1, b0);

      // Front edge (+Z normal)
      const ft0 = topBase + zSteps * stride + ix;
      const ft1 = topBase + zSteps * stride + ix + 1;
      const fb0 = botBase + zSteps * stride + ix;
      const fb1 = botBase + zSteps * stride + ix + 1;
      indices.push(ft0, fb0, ft1, ft1, fb0, fb1);
    }
    for (let iz = 0; iz < zSteps; iz++) {
      // Left cantrail (-X normal)
      const lt0 = topBase + iz * stride;
      const lt1 = topBase + (iz + 1) * stride;
      const lb0 = botBase + iz * stride;
      const lb1 = botBase + (iz + 1) * stride;
      indices.push(lt0, lb0, lt1, lt1, lb0, lb1);

      // Right cantrail (+X normal)
      const rt0 = topBase + iz * stride + xSteps;
      const rt1 = topBase + (iz + 1) * stride + xSteps;
      const rb0 = botBase + iz * stride + xSteps;
      const rb1 = botBase + (iz + 1) * stride + xSteps;
      indices.push(rt0, rt1, rb0, rt1, rb1, rb0);
    }

    // Helper: append a 3D oriented box strut with independent per-face normals
    const upRef = new THREE.Vector3(0, 1, 0);
    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const mid = new THREE.Vector3();
    const scaleVec = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const vTmp = new THREE.Vector3();

    const addPillarStrut = (
      pStart: THREE.Vector3,
      pEnd: THREE.Vector3,
      widthX: number,
      depthZ: number
    ) => {
      dir.subVectors(pEnd, pStart);
      const len = dir.length();
      if (len < 0.01) return;
      dir.divideScalar(len);
      mid.addVectors(pStart, pEnd).multiplyScalar(0.5);
      quat.setFromUnitVectors(upRef, dir);
      scaleVec.set(widthX, len + 0.02, depthZ);
      mat4.compose(mid, quat, scaleVec);

      const box = new THREE.BoxGeometry(1, 1, 1);
      const posAttr = box.attributes.position;
      const idxAttr = box.index!;
      const baseV = vertices.length / 3;
      for (let i = 0; i < posAttr.count; i++) {
        vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(mat4);
        vertices.push(vTmp.x, vTmp.y, vTmp.z);
      }
      for (let i = 0; i < idxAttr.count; i++) {
        indices.push(baseV + idxAttr.getX(i));
      }
      box.dispose();
    };

    const frontBase = sampleLongitudinalProfile(profile.cabinEndZ - 0.01, profile);
    const frontRoof = sampleLongitudinalProfile(roofFrontT, profile);
    const rearBase = sampleLongitudinalProfile(profile.cabinStartZ + 0.01, profile);
    const rearRoof = sampleLongitudinalProfile(roofRearT, profile);
    const bT = roofRearT + (roofFrontT - roofRearT) * 0.48;
    const bBase = sampleLongitudinalProfile(bT, profile);

    for (const side of [-1, 1]) {
      // A-Pillar (Front Windshield Pillar)
      addPillarStrut(
        new THREE.Vector3(
          side * frontBase.halfW * 0.87,
          frontBase.shoulderY - 0.01,
          (profile.cabinEndZ - 0.015) * profile.halfLength - 0.09
        ),
        new THREE.Vector3(
          side * (frontRoof.roofHalfW + 0.005),
          frontRoof.topY + 0.01,
          roofFrontT * profile.halfLength - 0.035
        ),
        0.052,
        0.068
      );

      // B-Pillar (Central Door/Window Divider Pillar)
      addPillarStrut(
        new THREE.Vector3(
          side * bBase.halfW * 0.91,
          bBase.shoulderY - 0.01,
          bT * profile.halfLength
        ),
        new THREE.Vector3(
          side * bBase.roofHalfW,
          bBase.topY + 0.005,
          bT * profile.halfLength - 0.02
        ),
        0.038,
        0.075
      );

      // C-Pillar (Wide Rear Quarter Sail Pillar / Buttress)
      addPillarStrut(
        new THREE.Vector3(
          side * rearBase.halfW * 0.87,
          rearBase.shoulderY - 0.01,
          (profile.cabinStartZ + 0.02) * profile.halfLength + 0.05
        ),
        new THREE.Vector3(
          side * (rearRoof.roofHalfW + 0.005),
          rearRoof.topY + 0.01,
          roofRearT * profile.halfLength - 0.03
        ),
        0.065,
        profile.isSuv ? 0.12 : 0.135
      );

      // Extra D-Pillar / Cargo Quarter Pillar on SUVs & Hatchbacks
      if (profile.isSuv || profile.id === 'hot_hatch') {
        const midRearT = roofRearT + (bT - roofRearT) * 0.45;
        const mr = sampleLongitudinalProfile(midRearT, profile);
        addPillarStrut(
          new THREE.Vector3(
            side * mr.halfW * 0.9,
            mr.shoulderY - 0.01,
            midRearT * profile.halfLength
          ),
          new THREE.Vector3(
            side * mr.roofHalfW,
            mr.topY + 0.005,
            midRearT * profile.halfLength - 0.02
          ),
          0.036,
          0.065
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

/**
 * Generates a Single-Shell Outward-Normal Compound-Curved 3D Glass Greenhouse
 * (Windshield + Left/Right Side Windows + Rear Backlight) with crystal-clear view into the cabin!
 */
function getCurvedGlassCanopyGeo(profile: LoftedCarProfile): THREE.BufferGeometry {
  return cachedGeo(`lofted_glass_dense_v10_${profile.id}`, () => {
    const zSteps = 26;
    const xSteps = 20;
    const vertices: number[] = [];
    const indices: number[] = [];

    const zStart = profile.cabinStartZ - 0.016;
    const zEnd = profile.cabinEndZ + 0.016;

    for (let iz = 0; iz <= zSteps; iz++) {
      const u = iz / zSteps;
      const t = zStart + u * (zEnd - zStart);
      const { topY, shoulderY, roofHalfW, halfW } = sampleLongitudinalProfile(
        t,
        profile
      );

      for (let ix = 0; ix <= xSteps; ix++) {
        const v = (ix / xSteps) * 2 - 1;
        const absV = Math.abs(v);
        const sideK = sstep(0.74, 1.0, absV);

        const xTop = v * (roofHalfW + 0.014);
        const xBot = Math.sign(v) * halfW * 0.952;
        const x = xTop * (1 - sideK) + xBot * sideK;
        const y =
          (topY - 0.002) * (1 - sideK) + (shoulderY - 0.012) * sideK;
        const z =
          t * profile.halfLength -
          Math.pow(absV, 2) * (t > 0 ? 0.075 : 0.04);

        vertices.push(x, y, z);
      }
    }

    const stride = xSteps + 1;
    // Single outward-winding shell so vertex normals never cancel out!
    for (let iz = 0; iz < zSteps; iz++) {
      for (let ix = 0; ix < xSteps; ix++) {
        const a = iz * stride + ix;
        const b = (iz + 1) * stride + ix;
        const c = (iz + 1) * stride + (ix + 1);
        const d = iz * stride + (ix + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

const CAR_PROFILES: Record<string, LoftedCarProfile> = {
  bugatti: {
    id: 'bugatti',
    halfLength: 2.24,
    halfWidth: 1.02,
    noseHeight: 0.56,
    hoodHeight: 0.82,
    roofHeight: 1.28,
    deckHeight: 0.94,
    cabinStartZ: -0.58,
    cabinPeakZ: -0.05,
    cabinEndZ: 0.52,
    cabinWidthRatio: 0.68,
    archFlare: 0.14,
    waistPinch: 0.07,
    noseRoundness: 0.86,
    tailRoundness: 0.82,
  },
  lambo_v12: {
    id: 'lambo_v12',
    halfLength: 2.26,
    halfWidth: 1.04,
    noseHeight: 0.5,
    hoodHeight: 0.78,
    roofHeight: 1.22,
    deckHeight: 0.9,
    cabinStartZ: -0.55,
    cabinPeakZ: 0.04,
    cabinEndZ: 0.58,
    cabinWidthRatio: 0.66,
    archFlare: 0.15,
    waistPinch: 0.08,
    noseRoundness: 0.82,
    tailRoundness: 0.76,
  },
  audi_r8: {
    id: 'audi_r8',
    halfLength: 2.2,
    halfWidth: 1.0,
    noseHeight: 0.56,
    hoodHeight: 0.82,
    roofHeight: 1.28,
    deckHeight: 0.92,
    cabinStartZ: -0.56,
    cabinPeakZ: 0.0,
    cabinEndZ: 0.52,
    cabinWidthRatio: 0.7,
    archFlare: 0.13,
    waistPinch: 0.06,
    noseRoundness: 0.88,
    tailRoundness: 0.84,
  },
  porsche: {
    id: 'porsche',
    halfLength: 2.16,
    halfWidth: 0.98,
    noseHeight: 0.56,
    hoodHeight: 0.82,
    roofHeight: 1.32,
    deckHeight: 0.9,
    cabinStartZ: -0.68,
    cabinPeakZ: -0.08,
    cabinEndZ: 0.46,
    cabinWidthRatio: 0.68,
    archFlare: 0.15,
    waistPinch: 0.07,
    noseRoundness: 0.92,
    tailRoundness: 0.9,
  },
  bentley: {
    id: 'bentley',
    halfLength: 2.26,
    halfWidth: 1.0,
    noseHeight: 0.68,
    hoodHeight: 0.92,
    roofHeight: 1.38,
    deckHeight: 0.96,
    cabinStartZ: -0.62,
    cabinPeakZ: -0.1,
    cabinEndZ: 0.42,
    cabinWidthRatio: 0.72,
    archFlare: 0.13,
    waistPinch: 0.05,
    noseRoundness: 0.84,
    tailRoundness: 0.86,
  },
  urus: {
    id: 'urus',
    halfLength: 2.28,
    halfWidth: 1.05,
    noseHeight: 0.78,
    hoodHeight: 1.06,
    roofHeight: 1.58,
    deckHeight: 1.12,
    cabinStartZ: -0.74,
    cabinPeakZ: -0.12,
    cabinEndZ: 0.44,
    cabinWidthRatio: 0.74,
    archFlare: 0.14,
    waistPinch: 0.04,
    noseRoundness: 0.8,
    tailRoundness: 0.78,
    isSuv: true,
  },
  gtr: {
    id: 'gtr',
    halfLength: 2.2,
    halfWidth: 0.99,
    noseHeight: 0.62,
    hoodHeight: 0.88,
    roofHeight: 1.35,
    deckHeight: 0.95,
    cabinStartZ: -0.58,
    cabinPeakZ: -0.08,
    cabinEndZ: 0.44,
    cabinWidthRatio: 0.7,
    archFlare: 0.13,
    waistPinch: 0.05,
    noseRoundness: 0.8,
    tailRoundness: 0.78,
  },
  bmw_m3: {
    id: 'bmw_m3',
    halfLength: 2.18,
    halfWidth: 0.97,
    noseHeight: 0.62,
    hoodHeight: 0.88,
    roofHeight: 1.36,
    deckHeight: 0.94,
    cabinStartZ: -0.56,
    cabinPeakZ: -0.1,
    cabinEndZ: 0.42,
    cabinWidthRatio: 0.72,
    archFlare: 0.14,
    waistPinch: 0.05,
    noseRoundness: 0.82,
    tailRoundness: 0.8,
  },
  muscle: {
    id: 'muscle',
    halfLength: 2.26,
    halfWidth: 0.99,
    noseHeight: 0.66,
    hoodHeight: 0.9,
    roofHeight: 1.35,
    deckHeight: 0.92,
    cabinStartZ: -0.58,
    cabinPeakZ: -0.12,
    cabinEndZ: 0.36,
    cabinWidthRatio: 0.72,
    archFlare: 0.12,
    waistPinch: 0.05,
    noseRoundness: 0.74,
    tailRoundness: 0.74,
  },
  ae86: {
    id: 'ae86',
    halfLength: 2.12,
    halfWidth: 0.93,
    noseHeight: 0.58,
    hoodHeight: 0.84,
    roofHeight: 1.34,
    deckHeight: 0.9,
    cabinStartZ: -0.68,
    cabinPeakZ: -0.14,
    cabinEndZ: 0.38,
    cabinWidthRatio: 0.74,
    archFlare: 0.1,
    waistPinch: 0.03,
    noseRoundness: 0.76,
    tailRoundness: 0.75,
  },
  sedan: {
    id: 'sedan',
    halfLength: 2.12,
    halfWidth: 0.93,
    noseHeight: 0.64,
    hoodHeight: 0.86,
    roofHeight: 1.38,
    deckHeight: 0.88,
    cabinStartZ: -0.55,
    cabinPeakZ: -0.1,
    cabinEndZ: 0.38,
    cabinWidthRatio: 0.76,
    archFlare: 0.09,
    waistPinch: 0.02,
    noseRoundness: 0.72,
    tailRoundness: 0.72,
  },
  police_interceptor: {
    id: 'police_interceptor',
    halfLength: 2.26,
    halfWidth: 1.02,
    noseHeight: 0.68,
    hoodHeight: 0.94,
    roofHeight: 1.44,
    deckHeight: 0.96,
    cabinStartZ: -0.62,
    cabinPeakZ: -0.1,
    cabinEndZ: 0.4,
    cabinWidthRatio: 0.74,
    archFlare: 0.14,
    waistPinch: 0.05,
    noseRoundness: 0.82,
    tailRoundness: 0.8,
  },
  ambulance_aero: {
    id: 'ambulance_aero',
    halfLength: 2.58,
    halfWidth: 1.08,
    noseHeight: 0.82,
    hoodHeight: 1.18,
    roofHeight: 2.18,
    deckHeight: 2.12,
    cabinStartZ: -0.96,
    cabinPeakZ: -0.25,
    cabinEndZ: 0.56,
    cabinWidthRatio: 0.88,
    archFlare: 0.12,
    waistPinch: 0.01,
    noseRoundness: 0.84,
    tailRoundness: 0.68,
    isSuv: true,
  },
  ferrari_458: {
    id: 'ferrari_458',
    halfLength: 2.24,
    halfWidth: 1.02,
    noseHeight: 0.49,
    hoodHeight: 0.78,
    roofHeight: 1.24,
    deckHeight: 0.91,
    cabinStartZ: -0.56,
    cabinPeakZ: 0.02,
    cabinEndZ: 0.54,
    cabinWidthRatio: 0.67,
    archFlare: 0.15,
    waistPinch: 0.08,
    noseRoundness: 0.88,
    tailRoundness: 0.84,
  },
  mclaren_senna: {
    id: 'mclaren_senna',
    halfLength: 2.28,
    halfWidth: 1.04,
    noseHeight: 0.47,
    hoodHeight: 0.76,
    roofHeight: 1.21,
    deckHeight: 0.88,
    cabinStartZ: -0.54,
    cabinPeakZ: 0.03,
    cabinEndZ: 0.56,
    cabinWidthRatio: 0.63,
    archFlare: 0.16,
    waistPinch: 0.09,
    noseRoundness: 0.86,
    tailRoundness: 0.8,
  },
  cyber_2099: {
    id: 'cyber_2099',
    halfLength: 2.26,
    halfWidth: 1.03,
    noseHeight: 0.48,
    hoodHeight: 0.77,
    roofHeight: 1.22,
    deckHeight: 0.88,
    cabinStartZ: -0.54,
    cabinPeakZ: 0.02,
    cabinEndZ: 0.56,
    cabinWidthRatio: 0.64,
    archFlare: 0.16,
    waistPinch: 0.09,
    noseRoundness: 0.86,
    tailRoundness: 0.82,
  },
  mclaren_p1: {
    id: 'mclaren_p1',
    halfLength: 2.25,
    halfWidth: 1.02,
    noseHeight: 0.48,
    hoodHeight: 0.77,
    roofHeight: 1.21,
    deckHeight: 0.89,
    cabinStartZ: -0.52,
    cabinPeakZ: 0.02,
    cabinEndZ: 0.56,
    cabinWidthRatio: 0.64,
    archFlare: 0.16,
    waistPinch: 0.09,
    noseRoundness: 0.9,
    tailRoundness: 0.88,
  },
  koenigsegg_jesko: {
    id: 'koenigsegg_jesko',
    halfLength: 2.3,
    halfWidth: 1.05,
    noseHeight: 0.46,
    hoodHeight: 0.76,
    roofHeight: 1.22,
    deckHeight: 0.89,
    cabinStartZ: -0.56,
    cabinPeakZ: 0.03,
    cabinEndZ: 0.55,
    cabinWidthRatio: 0.65,
    archFlare: 0.16,
    waistPinch: 0.09,
    noseRoundness: 0.88,
    tailRoundness: 0.84,
  },
  pagani_huayra: {
    id: 'pagani_huayra',
    halfLength: 2.28,
    halfWidth: 1.04,
    noseHeight: 0.47,
    hoodHeight: 0.77,
    roofHeight: 1.21,
    deckHeight: 0.88,
    cabinStartZ: -0.54,
    cabinPeakZ: 0.04,
    cabinEndZ: 0.58,
    cabinWidthRatio: 0.62,
    archFlare: 0.17,
    waistPinch: 0.1,
    noseRoundness: 0.9,
    tailRoundness: 0.86,
  },
  aston_valkyrie: {
    id: 'aston_valkyrie',
    halfLength: 2.32,
    halfWidth: 1.05,
    noseHeight: 0.44,
    hoodHeight: 0.73,
    roofHeight: 1.18,
    deckHeight: 0.85,
    cabinStartZ: -0.5,
    cabinPeakZ: 0.04,
    cabinEndZ: 0.54,
    cabinWidthRatio: 0.58,
    archFlare: 0.18,
    waistPinch: 0.12,
    noseRoundness: 0.92,
    tailRoundness: 0.86,
  },
  fire_cab: {
    id: 'fire_cab',
    halfLength: 1.55,
    halfWidth: 1.18,
    noseHeight: 0.96,
    hoodHeight: 1.32,
    roofHeight: 2.22,
    deckHeight: 2.18,
    cabinStartZ: -0.92,
    cabinPeakZ: -0.15,
    cabinEndZ: 0.72,
    cabinWidthRatio: 0.9,
    archFlare: 0.12,
    waistPinch: 0.01,
    noseRoundness: 0.82,
    tailRoundness: 0.55,
    isSuv: true,
  },
  audi_avant: {
    id: 'audi_avant',
    halfLength: 2.34,
    halfWidth: 1.02,
    noseHeight: 0.62,
    hoodHeight: 0.88,
    roofHeight: 1.42,
    deckHeight: 1.34,
    cabinStartZ: -0.92,
    cabinPeakZ: -0.22,
    cabinEndZ: 0.42,
    cabinWidthRatio: 0.76,
    archFlare: 0.16,
    waistPinch: 0.04,
    noseRoundness: 0.82,
    tailRoundness: 0.76,
    isSuv: true,
  },
  luxury_suv: {
    id: 'luxury_suv',
    halfLength: 2.42,
    halfWidth: 1.09,
    noseHeight: 0.88,
    hoodHeight: 1.18,
    roofHeight: 1.78,
    deckHeight: 1.68,
    cabinStartZ: -0.94,
    cabinPeakZ: -0.24,
    cabinEndZ: 0.44,
    cabinWidthRatio: 0.82,
    archFlare: 0.13,
    waistPinch: 0.02,
    noseRoundness: 0.78,
    tailRoundness: 0.72,
    isSuv: true,
  },
  coupe_suv: {
    id: 'coupe_suv',
    halfLength: 2.34,
    halfWidth: 1.06,
    noseHeight: 0.8,
    hoodHeight: 1.08,
    roofHeight: 1.62,
    deckHeight: 1.18,
    cabinStartZ: -0.78,
    cabinPeakZ: -0.14,
    cabinEndZ: 0.44,
    cabinWidthRatio: 0.76,
    archFlare: 0.15,
    waistPinch: 0.04,
    noseRoundness: 0.82,
    tailRoundness: 0.8,
    isSuv: true,
  },
  exec_fastback: {
    id: 'exec_fastback',
    halfLength: 2.3,
    halfWidth: 1.01,
    noseHeight: 0.58,
    hoodHeight: 0.85,
    roofHeight: 1.34,
    deckHeight: 0.94,
    cabinStartZ: -0.68,
    cabinPeakZ: -0.1,
    cabinEndZ: 0.42,
    cabinWidthRatio: 0.72,
    archFlare: 0.14,
    waistPinch: 0.05,
    noseRoundness: 0.86,
    tailRoundness: 0.84,
  },
  hot_hatch: {
    id: 'hot_hatch',
    halfLength: 2.1,
    halfWidth: 0.95,
    noseHeight: 0.6,
    hoodHeight: 0.86,
    roofHeight: 1.4,
    deckHeight: 1.14,
    cabinStartZ: -0.82,
    cabinPeakZ: -0.18,
    cabinEndZ: 0.42,
    cabinWidthRatio: 0.75,
    archFlare: 0.13,
    waistPinch: 0.03,
    noseRoundness: 0.8,
    tailRoundness: 0.76,
  },
  jdm_supra: {
    id: 'jdm_supra',
    halfLength: 2.16,
    halfWidth: 0.99,
    noseHeight: 0.55,
    hoodHeight: 0.82,
    roofHeight: 1.29,
    deckHeight: 0.92,
    cabinStartZ: -0.62,
    cabinPeakZ: -0.12,
    cabinEndZ: 0.36,
    cabinWidthRatio: 0.68,
    archFlare: 0.16,
    waistPinch: 0.08,
    noseRoundness: 0.88,
    tailRoundness: 0.84,
  },
  wedge_v10: {
    id: 'wedge_v10',
    halfLength: 2.24,
    halfWidth: 1.03,
    noseHeight: 0.46,
    hoodHeight: 0.75,
    roofHeight: 1.19,
    deckHeight: 0.88,
    cabinStartZ: -0.52,
    cabinPeakZ: 0.04,
    cabinEndZ: 0.56,
    cabinWidthRatio: 0.65,
    archFlare: 0.16,
    waistPinch: 0.09,
    noseRoundness: 0.86,
    tailRoundness: 0.82,
  },
};

/* ====== SOFT AO CONTACT SHADOW & HEADLIGHT ROAD BEAMS ====== */
function getContactShadowMaterial(): THREE.MeshBasicMaterial {
  return cachedMat('car_ao_contact_shadow_mat', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 62);
    grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.86)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.58)');
    grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.save();
    ctx.scale(1, 1.95);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(64, 65.6, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.userData.shared = true;
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  });
}

function getHeadlightBeamMaterial(): THREE.MeshBasicMaterial {
  return cachedMat('car_soft_road_glow_mat_v4', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    // Physically natural soft elliptical asphalt illumination pool (zero sharp artificial cones or additive blowout!)
    const grad = ctx.createRadialGradient(128, 86, 8, 128, 128, 118);
    grad.addColorStop(0.0, 'rgba(226, 240, 255, 0.16)');
    grad.addColorStop(0.35, 'rgba(186, 220, 250, 0.08)');
    grad.addColorStop(0.72, 'rgba(148, 210, 252, 0.02)');
    grad.addColorStop(1.0, 'rgba(148, 210, 252, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: THREE.NormalBlending,
    });
  });
}

function getTaillightGlowMaterial(): THREE.MeshBasicMaterial {
  return cachedMat('car_taillight_glow_mat_v3', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0.0, 'rgba(239, 68, 68, 0.34)');
    grad.addColorStop(0.45, 'rgba(220, 38, 38, 0.14)');
    grad.addColorStop(1.0, 'rgba(220, 38, 38, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.userData.shared = true;
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: THREE.NormalBlending,
    });
  });
}

function getLicensePlateMaterial(plateText: string): THREE.MeshBasicMaterial {
  let mat = plateMatCache.get(plateText);
  if (mat) return mat;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const isDubaiOrKsa =
    plateText.startsWith('DUBAI') || plateText.startsWith('KSA');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 58);

  ctx.fillStyle = isDubaiOrKsa ? '#d97706' : '#1d4ed8';
  ctx.fillRect(6, 6, 36, 52);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isDubaiOrKsa ? 'VIP' : 'MC', 24, 32);

  ctx.fillStyle = '#090b10';
  ctx.font = '900 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 146, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;

  mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.userData.shared = true;
  plateMatCache.set(plateText, mat);
  return mat;
}

type ServiceLiveryType =
  | 'taxi_roof_sign'
  | 'taxi_roof_std'
  | 'taxi_roof_biz'
  | 'taxi_door_livery'
  | 'taxi_door_econ'
  | 'taxi_door_std'
  | 'police_door_livery'
  | 'ambulance_side_livery'
  | 'fire_side_livery'
  | 'fire_shutter_bay'
  | 'bus_route_city'
  | 'bus_route_trolley'
  | 'bus_route_tram'
  | 'bus_route_gazelle'
  | 'bus_route_school';

function getServiceLiveryMaterial(type: ServiceLiveryType): THREE.Material {
  return cachedMat(`service_livery_mat_v3_${type}`, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    if (
      type === 'taxi_roof_sign' ||
      type === 'taxi_roof_std' ||
      type === 'taxi_roof_biz'
    ) {
      const isBiz = type === 'taxi_roof_biz';
      const isStd = type === 'taxi_roof_std';
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      if (isBiz) {
        grad.addColorStop(0, '#1e293b');
        grad.addColorStop(0.5, '#0f172a');
        grad.addColorStop(1, '#090d16');
      } else if (isStd) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.6, '#fef9c3');
        grad.addColorStop(1, '#fde047');
      } else {
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.5, '#facc15');
        grad.addColorStop(1, '#eab308');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 128);

      ctx.strokeStyle = isBiz ? '#fbbf24' : '#090b10';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, 502, 118);

      // Left & Right Checkerboard Blocks (Шашечки такси)
      const sq = 22;
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle =
            (row + col) % 2 === 0
              ? isBiz
                ? '#fbbf24'
                : '#090b10'
              : isBiz
              ? '#090b10'
              : '#ffffff';
          ctx.fillRect(20 + col * sq, 42 + row * sq, sq, sq);
          ctx.fillRect(512 - 20 - (col + 1) * sq, 42 + row * sq, sq, sq);
        }
      }

      ctx.fillStyle = isBiz ? '#fde047' : '#090b10';
      ctx.font = isBiz ? '900 50px sans-serif' : '900 62px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isBiz ? 'VIP ТАКСИ' : 'ТАКСИ', 256, 68);

      const tex = new THREE.CanvasTexture(canvas);
      tex.userData.shared = true;
      return new THREE.MeshBasicMaterial({ map: tex });
    }

    if (
      type === 'taxi_door_livery' ||
      type === 'taxi_door_econ' ||
      type === 'taxi_door_std'
    ) {
      const isStd = type === 'taxi_door_std';
      ctx.fillStyle = isStd ? '#f8fafc' : '#facc15';
      ctx.fillRect(0, 0, 512, 128);

      if (isStd) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, 512, 68);
      }

      const sq = 24;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < Math.ceil(512 / sq); c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#090b10' : isStd ? '#facc15' : '#f8fafc';
          ctx.fillRect(c * sq, 12 + r * sq, sq, sq);
        }
      }

      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 70, 512, 48);
      ctx.fillStyle = isStd ? '#ffffff' : '#facc15';
      ctx.font = '900 30px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isStd ? 'ТАКСИ • СТАНДАРТ' : 'ТАКСИ • ЭКОНОМ 24',
        256,
        95
      );

      const tex = new THREE.CanvasTexture(canvas);
      tex.userData.shared = true;
      return createAdaptivePbrMaterial({
        map: tex,
        metalness: 0.36,
        roughness: 0.15,
        clearcoat: 1.0,
      });
    }

    if (type === 'police_door_livery') {
      // Crisp Alpine White Police Interceptor Door with Navy-Blue & Gold Shield Crest
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 128);

      // Top & bottom navy-blue interceptor stripes
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 18);
      ctx.fillRect(0, 96, 512, 32);

      // Crimson-blue highway patrol accent line
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 18, 256, 6);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(256, 18, 256, 6);

      // Gold Police Shield Emblem on the left
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(68, 58, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Bold POLICE Typography
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('POLICE • 911', 284, 58);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('HIGHWAY INTERCEPTOR • TO PROTECT & SERVE', 256, 112);

      const tex = new THREE.CanvasTexture(canvas);
      tex.userData.shared = true;
      return createAdaptivePbrMaterial({
        map: tex,
        metalness: 0.38,
        roughness: 0.12,
        clearcoat: 1.0,
      });
    }

    if (type === 'ambulance_side_livery') {
      // European / Dubai Paramedic High-Visibility Battenburg + AMBULANCE 103 Stripe
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 128);

      // Red & Fluorescent Yellow Battenburg Checkerboard lower strip
      const bw = 32;
      for (let c = 0; c < 16; c++) {
        ctx.fillStyle = c % 2 === 0 ? '#ef4444' : '#facc15';
        ctx.fillRect(c * bw, 86, bw, 36);
      }

      // Upper Cobalt-Blue ECG Lifeline Banner
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 6, 512, 14);

      // Bold Red Cross + AMBULANCE 103 Typography
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(36, 30, 14, 44);
      ctx.fillRect(21, 45, 44, 14);

      ctx.fillStyle = '#dc2626';
      ctx.font = '900 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AMBULANCE • 103', 282, 54);

      const tex = new THREE.CanvasTexture(canvas);
      tex.userData.shared = true;
      return new THREE.MeshPhysicalMaterial({
        map: tex,
        metalness: 0.3,
        roughness: 0.14,
        clearcoat: 1.0,
      });
    }

    if (type === 'fire_side_livery') {
      // Rosenbauer Fire Rescue Signal-Red + Reflective White/Yellow Chevron Stripe
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, 512, 128);

      // High-Vis Reflective White & Gold Band
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 18, 512, 74);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 92, 512, 18);

      // Diagonal Red Safety Chevrons on ends
      ctx.fillStyle = '#dc2626';
      for (let x = 10; x < 90; x += 28) {
        ctx.fillRect(x, 18, 14, 74);
        ctx.fillRect(512 - x - 14, 18, 14, 74);
      }

      ctx.fillStyle = '#b91c1c';
      ctx.font = '900 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FIRE RESCUE • 112', 256, 56);

      const tex = new THREE.CanvasTexture(canvas);
      tex.userData.shared = true;
      return new THREE.MeshPhysicalMaterial({
        map: tex,
        metalness: 0.42,
        roughness: 0.14,
        clearcoat: 1.0,
      });
    }

    if (type === 'fire_shutter_bay') {
      // Corrugated Anodized Aluminum Roll-Up Fire Equipment Shutter
      const grad = ctx.createLinearGradient(0, 0, 512, 0);
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(0.5, '#e2e8f0');
      grad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 128);

      // Horizontal roll-up aluminum slat grooves
      for (let y = 8; y < 114; y += 10) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(10, y, 492, 3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(10, y + 3, 492, 2);
      }

      // Dark rubber side tracks & bottom yellow/chrome pull bar
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 12;
      ctx.strokeRect(4, 4, 504, 120);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(36, 108, 440, 10);

      const tex = new THREE.CanvasTexture(canvas);
      tex.userData.shared = true;
      return new THREE.MeshStandardMaterial({
        map: tex,
        metalness: 0.82,
        roughness: 0.24,
      });
    }

    // Electronic LED Dot-Matrix Bus / Trolleybus / Tram / Gazelle / School Bus Route Display
    const isYellowPlacard =
      type === 'bus_route_school' || type === 'bus_route_gazelle';
    ctx.fillStyle = isYellowPlacard ? '#facc15' : '#050811';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = isYellowPlacard ? '#090b10' : '#1e293b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);

    ctx.fillStyle = isYellowPlacard
      ? '#090b10'
      : type === 'bus_route_tram'
      ? '#fbbf24'
      : type === 'bus_route_trolley'
      ? '#38bdf8'
      : '#34d399';
    ctx.font = '900 46px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label =
      type === 'bus_route_school'
        ? 'SCHOOL BUS'
        : type === 'bus_route_gazelle'
        ? '№ 47 • ВОКЗАЛ-ТРЦ'
        : type === 'bus_route_tram'
        ? 'Т-3 • МЭРИЯ-ВОКЗАЛ'
        : type === 'bus_route_trolley'
        ? 'ТБ-88 • ЭЛЕКТРО'
        : '101 • ЭКСПРЕСС';
    ctx.fillText(label, 256, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.userData.shared = true;
    return new THREE.MeshBasicMaterial({ map: tex });
  });
}

function getDefaultPlateForChassis(chassisId: TrafficChassisId): string {
  const spec = CAR_CATALOG.find((c) => c.id === chassisId);
  if (spec) return spec.plateText;
  switch (chassisId) {
    case 'fire_truck':
      return '112 • FIRE';
    case 'ambulance':
      return '03 • MED';
    case 'taxi_econ':
      return 'ЕК 105 ТХ';
    case 'taxi_cab':
      return 'СТ 777 ТХ';
    case 'taxi_biz':
      return 'А 001 VIP';
    case 'gazelle_marshrutka':
      return 'К 047 ММ';
    case 'city_tram':
      return 'ТРАМ • 03';
    case 'wedding_limo':
      return 'СВАДЬБА ♥';
    case 'mayor_limo':
      return 'А 001 МР';
    case 'mayor_escort':
      return 'А 002 МР';
    case 'atv_quad':
      return 'ATV • 4X4';
    case 'school_bus':
      return 'SCHOOL • 01';
    case 'city_bus':
      return 'BUS • NEON';
    case 'trolleybus':
      return 'TROL • 88';
    default:
      return 'DUBAI • 1';
  }
}

/* ============================================================================
 * THREE.JS WEBGL_MATERIALS_CAR PROCEDURAL PBR TEXTURES
 * - 2x2 Twill Carbon Fiber Weave (map + bump)
 * - Metallic Paint Micro-Flake Roughness Map
 * - Cross-Drilled & Slotted Carbon-Ceramic Brake Rotor Disc
 * - Honeycomb Radiator Mesh Grille
 * - Digital Supercar Cockpit Instrument Cluster
 * ============================================================================ */
let cachedCarbonTex: THREE.CanvasTexture | null = null;
function getCarbonWeaveTexture(): THREE.CanvasTexture {
  if (cachedCarbonTex) return cachedCarbonTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(0, 0, 64, 64);

  // 2x2 diagonal carbon fiber twill weave
  const step = 8;
  for (let y = 0; y < 64; y += step) {
    for (let x = 0; x < 64; x += step) {
      const shift = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = shift ? '#1e293b' : '#0f172a';
      ctx.fillRect(x, y, step - 1, step - 1);
      ctx.fillStyle = shift ? '#334155' : '#1e293b';
      ctx.fillRect(x + 1, y + 1, step - 3, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedCarbonTex = tex;
  return tex;
}

let cachedMetallicFlakeTex: THREE.CanvasTexture | null = null;
function getMetallicFlakeRoughnessTexture(): THREE.CanvasTexture {
  if (cachedMetallicFlakeTex) return cachedMetallicFlakeTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(34, 34, 34)';
  ctx.fillRect(0, 0, 128, 128);

  let seed = 7719;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1800; i++) {
    const x = Math.floor(rnd() * 128);
    const y = Math.floor(rnd() * 128);
    const v = 16 + Math.floor(rnd() * 38);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.userData.shared = true;
  cachedMetallicFlakeTex = tex;
  return tex;
}

function getBrakeRotorMaterial(): THREE.MeshStandardMaterial {
  return cachedMat('shared_ceramic_brake_rotor_mat', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 256);

    // Brushed carbon-ceramic metallic friction ring
    const grad = ctx.createRadialGradient(128, 128, 32, 128, 128, 124);
    grad.addColorStop(0.0, '#0f172a');
    grad.addColorStop(0.32, '#334155');
    grad.addColorStop(0.36, '#94a3b8');
    grad.addColorStop(0.68, '#cbd5e1');
    grad.addColorStop(0.92, '#94a3b8');
    grad.addColorStop(1.0, '#334155');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.fill();

    // Concentric machined brake pad wear grooves
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 1.5;
    for (let r = 52; r <= 114; r += 8) {
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cross-drilled ventilation holes & slots in 12 spiral arms
    ctx.fillStyle = '#090b10';
    for (let arm = 0; arm < 12; arm++) {
      const baseAngle = (arm / 12) * Math.PI * 2;
      for (let step = 0; step < 4; step++) {
        const rad = 56 + step * 16;
        const ang = baseAngle + step * 0.08;
        const hx = 128 + Math.cos(ang) * rad;
        const hy = 128 + Math.sin(ang) * rad;
        ctx.beginPath();
        ctx.arc(hx, hy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    return new THREE.MeshStandardMaterial({
      map: tex,
      metalness: 0.82,
      roughness: 0.28,
      envMapIntensity: 0.95,
    });
  });
}

function getRadiatorHoneycombMaterial(): THREE.MeshStandardMaterial {
  return cachedMat('shared_radiator_honeycomb_mat', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, 128, 64);

    // Subtle aluminum intercooler fins behind the mesh
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    for (let y = 6; y < 60; y += 6) {
      ctx.beginPath();
      ctx.moveTo(4, y);
      ctx.lineTo(124, y);
      ctx.stroke();
    }

    // Dark hexagonal honeycomb grille cells
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 128; x += 10) {
        const ox = (y / 8) % 2 === 0 ? x : x + 5;
        ctx.strokeRect(ox, y, 8, 6);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.userData.shared = true;
    return new THREE.MeshStandardMaterial({
      map: tex,
      metalness: 0.72,
      roughness: 0.32,
    });
  });
}

function getCockpitClusterMaterial(): THREE.MeshBasicMaterial {
  return cachedMat('shared_cockpit_cluster_mat', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#040814';
    ctx.fillRect(0, 0, 256, 128);

    // Left Tachometer Ring & Right Speedometer Ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(72, 68, 42, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(184, 68, 42, Math.PI * 0.8, Math.PI * 2.1);
    ctx.stroke();

    // Digital Gear & Speed Telemetry
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 32px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('S7', 72, 78);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 26px monospace';
    ctx.fillText('320', 184, 76);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    return new THREE.MeshBasicMaterial({ map: tex });
  });
}

export function createCar3D(
  chassisId: TrafficChassisId,
  bodyColorHex: string,
  neonColorHex: string,
  enableLights = true,
  visuals?: CarVisualTuning,
  showLightCones = enableLights,
  transitRouteId?: string
): Car3DInstance {
  const car = new THREE.Group();
  car.rotation.order = 'YXZ';
  const bodyRoot = new THREE.Group();
  car.add(bodyRoot);
  const wideRouteMeshes: THREE.Mesh[] = [];
  const rearRouteMeshes: THREE.Mesh[] = [];
  let gazelleSlidingDoorGroup: THREE.Group | null = null;

  const normBodyHex = bodyColorHex.toLowerCase();
  const isGoldChrome = normBodyHex === '#eab308' || normBodyHex === '#f59e0b';

  // Soft balanced automotive clearcoat (rich saturated color, zero white glare blowout!)
  const bodyMat = cachedMat(`body_pbr_night_v2_${normBodyHex}`, () => {
    const baseCol = new THREE.Color(normBodyHex);
    const lum = baseCol.r * 0.299 + baseCol.g * 0.587 + baseCol.b * 0.114;
    if (lum > 0.60) {
      baseCol.multiplyScalar(0.70);
    }
    const sheenCol = baseCol.clone().lerp(new THREE.Color(0xffffff), 0.10);
    return new THREE.MeshPhysicalMaterial({
      color: baseCol,
      roughnessMap: getMetallicFlakeRoughnessTexture(),
      metalness: isGoldChrome ? 0.78 : 0.48,
      roughness: isGoldChrome ? 0.22 : 0.28,
      clearcoat: 0.56,
      clearcoatRoughness: 0.20,
      sheen: 0.08,
      sheenColor: sheenCol,
      sheenRoughness: 0.42,
      ior: 1.48,
      reflectivity: 0.62,
      envMapIntensity: 0.62,
    });
  });

  const secondaryDarkMat = cachedMat('shared_secondary_dark_pbr_v4', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0x090c15,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.82,
    })
  );

  const carbonMat = cachedMat('shared_carbon_weave_pbr_v4', () => {
    const weaveTex = getCarbonWeaveTexture();
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: weaveTex,
      bumpMap: weaveTex,
      bumpScale: 0.008,
      metalness: 0.44,
      roughness: 0.26,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.82,
    });
  });

  const darkTrimMat = cachedMat('shared_dark_trim_std', () =>
    new THREE.MeshStandardMaterial({
      color: 0x11151f,
      metalness: 0.58,
      roughness: 0.34,
      envMapIntensity: 0.78,
    })
  );

  const cockpitLeatherMat = cachedMat('shared_cockpit_leather_mat_v2', () =>
    new THREE.MeshStandardMaterial({
      color: 0x1a2232,
      emissive: 0x0b101b,
      emissiveIntensity: 0.20,
      metalness: 0.16,
      roughness: 0.52,
    })
  );

  const seatBolsterMat = cachedMat('shared_seat_bolster_mat_v2', () =>
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x141c2b,
      emissiveIntensity: 0.18,
      metalness: 0.18,
      roughness: 0.48,
    })
  );

  const engineRedPlenumMat = cachedMat('shared_ferrari_plenum_red', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xd91d2f,
      metalness: 0.52,
      roughness: 0.26,
      clearcoat: 0.75,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.85,
    })
  );

  const chromeMat = cachedMat('shared_chrome_std', () =>
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.90,
      roughness: 0.16,
      envMapIntensity: 0.92,
    })
  );

  const goldMat = cachedMat('shared_gold_std', () =>
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.88,
      roughness: 0.18,
      envMapIntensity: 0.92,
    })
  );

  const redCaliperMat = cachedMat('shared_brembo_red', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      metalness: 0.54,
      roughness: 0.24,
      clearcoat: 0.8,
      envMapIntensity: 0.85,
    })
  );

  const vinylHex = (visuals?.vinylColor || '#0284c7').toLowerCase();
  const vinylMat = cachedMat(`vinyl_pbr_${vinylHex}`, () => {
    const vCol = new THREE.Color(vinylHex);
    const vLum = vCol.r * 0.299 + vCol.g * 0.587 + vCol.b * 0.114;
    if (vLum > 0.65) vCol.multiplyScalar(0.76);
    return new THREE.MeshPhysicalMaterial({
      color: vCol,
      metalness: 0.52,
      roughness: 0.22,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.84,
    });
  });

  const tintHex = (visuals?.windowTint || '#0d223a').toLowerCase();
  // Crystal-clear reflective automotive safety glass so sculpted 3D drivers, passengers & cabin details read clearly!
  const glassMat = cachedMat(`glass_clear_occupants_v11_${tintHex}`, () => {
    const tintCol = new THREE.Color(tintHex).lerp(new THREE.Color(0x163858), 0.65);
    return new THREE.MeshPhysicalMaterial({
      color: tintCol,
      metalness: 0.12,
      roughness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
      ior: 1.52,
      reflectivity: 0.8,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.FrontSide,
      envMapIntensity: 1.02,
    });
  });

  // Crystal-clear optical polycarbonate strictly for outer headlight lenses so projectors stay bright
  const headlightLensMat = cachedMat('shared_clear_hl_lens_v2', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xd8eaf8,
      metalness: 0.08,
      roughness: 0.06,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      ior: 1.5,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.FrontSide,
      envMapIntensity: 1.02,
    })
  );

  // Shared Skin Material for Traffic Motorcyclist Eyeport & Deterministic Crew Variant Seed
  const occupantSkinMat = cachedMat('shared_occupant_skin_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0xe6b89c,
      emissive: 0x3b2316,
      emissiveIntensity: 0.28,
      roughness: 0.68,
    })
  );
  const colorSeed =
    normBodyHex.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) + chassisId.length * 7;

  const litWindowMat = cachedMat('shared_lit_window', () =>
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );

  const tireMat = cachedMat('shared_tire_lambert', () =>
    new THREE.MeshStandardMaterial({
      color: 0x0d0f14,
      roughness: 0.72,
      metalness: 0.1,
    })
  );

  const normNeonHex = neonColorHex.toLowerCase();
  const neonMat = cachedMat(`neon_basic_${normNeonHex}`, () =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(normNeonHex) })
  );

  const silverRimMat = cachedMat('shared_silver_rim_night', () =>
    new THREE.MeshStandardMaterial({
      color: 0xbac4d1,
      metalness: 0.84,
      roughness: 0.24,
      envMapIntensity: 0.86,
    })
  );

  const rimStyle = visuals?.rimStyle ?? 0;
  const rimMat =
    rimStyle === 2 || isGoldChrome
      ? goldMat
      : rimStyle === 1
      ? chromeMat
      : rimStyle === 3
      ? neonMat
      : silverRimMat;

  const hlMat = cachedMat('shared_hl_white', () =>
    new THREE.MeshBasicMaterial({ color: 0xeaf2ff })
  );
  const hlWarmMat = cachedMat('shared_hl_warm', () =>
    new THREE.MeshBasicMaterial({ color: 0xf0e7b2 })
  );
  const tlMat = cachedMat('shared_tl_red', () =>
    new THREE.MeshBasicMaterial({ color: 0xff1e27 })
  );
  const tlRubyGlassMat = cachedMat('shared_tl_ruby_glass', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0x7f1d1d),
      emissiveIntensity: 0.45,
      metalness: 0.35,
      roughness: 0.06,
      clearcoat: 1.0,
    })
  );
  const amberSignalMat = cachedMat('shared_amber_sig', () =>
    new THREE.MeshBasicMaterial({ color: 0xf59e0b })
  );
  const blueBeaconMat = cachedMat('shared_blue_beacon', () =>
    new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
  );

  function addPart(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    const isSeeThroughGlass = mat.transparent && !mat.depthWrite;
    if (isSeeThroughGlass) {
      m.renderOrder = 3;
    }
    const isMainBody = mat === bodyMat || mat === secondaryDarkMat;
    m.castShadow = enableLights && isMainBody;
    m.receiveShadow = enableLights && (isMainBody || mat === glassMat);
    bodyRoot.add(m);
    return m;
  }

  const reverseActiveMeshes: THREE.Mesh[] = [];
  let isCurrentlyReversing = false;
  let manualReverseOverride = false;

  const reverseLampGlowMat = cachedMat('shared_hdr_reverse_lamp_mat', () =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e8eef5').multiplyScalar(1.16),
    })
  );
  const reverseLensIdleMat = cachedMat('shared_reverse_lens_idle_mat', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      emissive: 0x334155,
      emissiveIntensity: 0.25,
      metalness: 0.15,
      roughness: 0.08,
      clearcoat: 1.0,
    })
  );
  const wheelArchLinerMat = cachedMat('shared_wheel_arch_liner_mat', () =>
    new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.92,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );

  /* ====== HELPER: SOLID COMPOSITE CHASSIS UNDERTRAY / FLOOR PAN (Днище без дыр) ====== */
  function addChassisUnderbodyPan(
    widthX: number,
    lengthZ: number,
    bottomY = 0.31,
    zCenter = 0
  ) {
    // Full-width matte dark composite floor pan sealing underbody against see-through gaps
    addPart(
      getRoundedBox(widthX, 0.065, lengthZ, 0.025, 2),
      wheelArchLinerMat,
      0,
      bottomY,
      zCenter
    );
    // Longitudinal structural chassis frame rails & central exhaust tunnel rib
    const railSpanX = widthX * 0.34;
    for (const side of [-1, 1]) {
      addPart(
        getRoundedBox(0.11, 0.055, lengthZ * 0.88, 0.018, 2),
        darkTrimMat,
        side * railSpanX,
        bottomY - 0.018,
        zCenter
      );
    }
    addPart(
      getRoundedBox(0.22, 0.05, lengthZ * 0.78, 0.018, 2),
      carbonMat,
      0,
      bottomY - 0.014,
      zCenter
    );
  }

  /* ====== HELPER: AERODYNAMIC ROUNDED 3D SIDE-VIEW MIRRORS (Округлые зеркала на ножках) ====== */
  function addSideMirrors(widthX: number, heightY: number, zPos: number) {
    const stalkGeo = getCyl(0.022, 0.032, 0.16, 10);
    const mirrorCapGeo = getSphere(0.13, 18, 14, 1.22, 0.65, 0.78);
    const mirrorGlassGeo = getSphere(0.11, 14, 10, 1.15, 0.58, 0.18);
    const ledRepeaterGeo = getRoundedBox(0.15, 0.026, 0.03, 0.012, 2);

    // Left Mirror (-X)
    addPart(stalkGeo, darkTrimMat, -widthX - 0.03, heightY - 0.04, zPos, 0, 0, Math.PI * 0.35);
    addPart(mirrorCapGeo, bodyMat, -widthX - 0.12, heightY, zPos - 0.01, 0, 0.18, 0);
    addPart(mirrorGlassGeo, chromeMat, -widthX - 0.12, heightY, zPos - 0.075, 0, 0.18, 0);
    addPart(ledRepeaterGeo, amberSignalMat, -widthX - 0.13, heightY, zPos + 0.055, 0, 0.18, 0);

    // Right Mirror (+X)
    addPart(stalkGeo, darkTrimMat, widthX + 0.03, heightY - 0.04, zPos, 0, 0, -Math.PI * 0.35);
    addPart(mirrorCapGeo, bodyMat, widthX + 0.12, heightY, zPos - 0.01, 0, -0.18, 0);
    addPart(mirrorGlassGeo, chromeMat, widthX + 0.12, heightY, zPos - 0.075, 0, -0.18, 0);
    addPart(ledRepeaterGeo, amberSignalMat, widthX + 0.13, heightY, zPos + 0.055, 0, -0.18, 0);
  }

  /* ====== HELPER: SCULPTED DOORS, RECESSED HANDLES & SIDE SKIRT AIR CHANNELS ====== */
  function addDoorsAndSideDetails(halfW: number, beltY: number) {
    const handleRecessGeo = getSphere(0.11, 14, 10, 0.25, 0.45, 1.35);
    const handleBarGeo = getRoundedBox(0.045, 0.036, 0.24, 0.015, 3);
    const doorSeamGeo = getCyl(0.008, 0.008, 0.56, 8);
    const fenderVentGeo = getRoundedBox(0.05, 0.24, 0.18, 0.02, 2);

    for (const side of [-1, 1]) {
      addPart(handleRecessGeo, carbonMat, side * (halfW - 0.015), beltY - 0.06, -0.22);
      addPart(handleBarGeo, chromeMat, side * (halfW + 0.012), beltY - 0.06, -0.22);
      addPart(doorSeamGeo, darkTrimMat, side * (halfW - 0.01), beltY - 0.22, 0.56, 0.15, 0, 0);
      addPart(doorSeamGeo, darkTrimMat, side * (halfW - 0.01), beltY - 0.2, -0.44, -0.12, 0, 0);
      addPart(fenderVentGeo, carbonMat, side * (halfW - 0.01), beltY - 0.18, 0.92, 0.22, 0, 0);
    }
  }

  /* ====== HELPER: FLUSH SURFACE-MOUNTED LICENSE PLATES WITH ILLUMINATED BEZEL ====== */
  function addLicensePlates(rearZ: number, frontZ: number, rearY = 0.54, frontY = 0.44) {
    const plateText = getDefaultPlateForChassis(chassisId);
    const plateMat = getLicensePlateMaterial(plateText);
    const frameGeo = getRoundedBox(0.56, 0.155, 0.065, 0.02, 3);
    const plateFaceGeo = getRoundedBox(0.51, 0.125, 0.072, 0.01, 2);

    // Rear License Plate recessed into rear bumper skin + White LED Plate Light
    addPart(frameGeo, darkTrimMat, 0, rearY, rearZ + 0.018);
    addPart(plateFaceGeo, plateMat, 0, rearY, rearZ + 0.014);
    addPart(
      getRoundedBox(0.32, 0.022, 0.06, 0.008, 2),
      hlMat,
      0,
      rearY + 0.082,
      rearZ + 0.012
    );

    // Front License Plate flush on nose bumper
    addPart(frameGeo, darkTrimMat, 0, frontY, frontZ - 0.018);
    addPart(plateFaceGeo, plateMat, 0, frontY, frontZ - 0.014);
  }

  /* ====== HELPER: FLUSH RECESSED 3D HEADLIGHTS & TAILLIGHTS ANCHORED TO EXACT HULL SURFACE ====== */
  function addRoundedHeadlightsAndTaillights(
    frontZ: number,
    rearZ: number,
    headlightY = 0.68,
    taillightY = 0.82,
    spreadX = 0.66,
    surfaceProfile: LoftedCarProfile | null = null,
    options?: { skipHeadlights?: boolean; skipTaillights?: boolean }
  ) {
    // 1. Flush Recessed Bi-Xenon / Matrix LED Headlights anchored directly into curved front fenders
    if (!options?.skipHeadlights) {
      const hlHousingGeo = getRoundedBox(0.38, 0.145, 0.16, 0.045, 3);
      const hlGlassCoverGeo = getSphere(0.2, 16, 12, 1.05, 0.38, 0.42);
      const projectorLensGeo = getSphere(0.062, 14, 12, 1.0, 1.0, 0.62);
      const drlBladeGeo = getRoundedBox(0.33, 0.024, 0.055, 0.01, 2);
      const frontTurnGeo = getRoundedBox(0.095, 0.028, 0.05, 0.01, 2);

      for (const side of [-1, 1]) {
        const sx = side * spreadX;
        const surfZ = surfaceProfile
          ? getBodySurfaceZ(surfaceProfile, Math.abs(sx), true)
          : frontZ;
        const yaw = surfaceProfile
          ? getBodySurfaceYaw(surfaceProfile, sx, true)
          : -side * 0.16;
        const pitch = surfaceProfile ? 0.12 : 0.04;

        // Deep dark optical housing embedded +0.055m INTO the fender skin (zero gap from any angle!)
        addPart(hlHousingGeo, carbonMat, sx, headlightY, surfZ - 0.052, pitch, yaw, -side * 0.04);
        // Twin Bi-Xenon Crystal Projectors seated inside the recessed housing
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const placeLocalFront = (
          geo: THREE.BufferGeometry,
          mat: THREE.Material,
          lx: number,
          ly: number,
          lz: number
        ) =>
          addPart(
            geo,
            mat,
            sx + lx * cosY + lz * sinY,
            headlightY + ly,
            surfZ - lx * sinY + lz * cosY,
            pitch,
            yaw,
            -side * 0.04
          );

        placeLocalFront(projectorLensGeo, hlMat, side * 0.065, 0.006, -0.008);
        placeLocalFront(projectorLensGeo, hlWarmMat, -side * 0.058, -0.004, -0.006);
        placeLocalFront(drlBladeGeo, hlMat, 0, -0.044, 0.004);
        placeLocalFront(frontTurnGeo, amberSignalMat, side * 0.12, 0.034, -0.004);
        placeLocalFront(hlGlassCoverGeo, headlightLensMat, 0, 0, 0.005);
      }
    }

    // 2. Flush Sculpted Ruby LED Taillights + Turn Indicators + Integrated White Reverse Lenses!
    if (!options?.skipTaillights) {
      const tlHousingGeo = getRoundedBox(0.42, 0.155, 0.16, 0.048, 3);
      const tlRubyLensGeo = getRoundedBox(0.39, 0.132, 0.075, 0.038, 3);
      const tlLedBarGeo = getRoundedBox(0.34, 0.036, 0.055, 0.014, 2);
      const tlRingGeo = getTorus(0.048, 0.014, 10, 18);
      const tlTurnStripGeo = getRoundedBox(0.13, 0.026, 0.055, 0.01, 2);
      const tlReverseLensGeo = getRoundedBox(0.12, 0.028, 0.058, 0.01, 2);

      for (const side of [-1, 1]) {
        const sx = side * spreadX;
        const surfZ = surfaceProfile
          ? getBodySurfaceZ(surfaceProfile, Math.abs(sx), false)
          : rearZ;
        const rearYaw = surfaceProfile
          ? getBodySurfaceYaw(surfaceProfile, sx, false)
          : side * 0.14;
        const cosY = Math.cos(rearYaw);
        const sinY = Math.sin(rearYaw);

        const placeLocalRear = (
          geo: THREE.BufferGeometry,
          mat: THREE.Material,
          lx: number,
          ly: number,
          lz: number
        ) =>
          addPart(
            geo,
            mat,
            sx + lx * cosY + lz * sinY,
            taillightY + ly,
            surfZ - lx * sinY + lz * cosY,
            0,
            rearYaw,
            -side * 0.03
          );

        // Dark housing embedded +0.055m INTO the rear quarter panel so zero light floats in mid-air!
        placeLocalRear(tlHousingGeo, carbonMat, 0, 0, 0.055);
        placeLocalRear(tlRubyLensGeo, tlRubyGlassMat, 0, 0, 0.014);
        placeLocalRear(tlLedBarGeo, tlMat, 0, 0.024, -0.008);
        placeLocalRear(tlRingGeo, tlMat, -side * 0.08, 0.004, -0.014);
        // Outer amber LED turn indicator strip
        placeLocalRear(tlTurnStripGeo, amberSignalMat, side * 0.105, -0.032, -0.01);
        // Inner white backup / reverse lamp lens + dynamic active glow overlay
        placeLocalRear(tlReverseLensGeo, reverseLensIdleMat, -side * 0.095, -0.032, -0.01);
        const revGlow = placeLocalRear(
          tlReverseLensGeo,
          reverseLampGlowMat,
          -side * 0.095,
          -0.032,
          -0.016
        );
        revGlow.visible = false;
        reverseActiveMeshes.push(revGlow);
      }
    }
  }

  /* ====== DETAILED FORGED 10-SPOKE WHEELS WITH WHEEL-ARCH LINERS (ПОДКРЫЛКИ) & SUSPENSION ARMS ====== */
  const wheels: WheelRig[] = [];
  const wheelTireGeo = cachedGeo('wheel_rounded_tire_v4', () => {
    const g = new THREE.CylinderGeometry(0.41, 0.41, 0.33, 28);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const tireShoulderGeo = cachedGeo('wheel_tire_shoulder_v4', () => {
    const g = new THREE.TorusGeometry(0.35, 0.082, 14, 28);
    g.rotateY(Math.PI / 2);
    return g;
  });
  const rimBarrelGeo = cachedGeo('wheel_barrel_v4', () => {
    const g = new THREE.CylinderGeometry(0.305, 0.305, 0.34, 24);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const rimOuterLipGeo = cachedGeo('wheel_outer_lip_v4', () => {
    const g = new THREE.TorusGeometry(0.305, 0.022, 12, 28);
    g.rotateY(Math.PI / 2);
    return g;
  });
  const brakeRotorGeo = cachedGeo('wheel_rotor_v4', () => {
    const g = new THREE.CylinderGeometry(0.255, 0.255, 0.045, 24);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  // Solid semicircular 3D wheel-arch inner fender liner (подкрылок) & inner splash wall
  const wheelArchHoodGeo = cachedGeo('wheel_arch_liner_hood_v6', () => {
    const g = new THREE.CylinderGeometry(
      0.475,
      0.475,
      0.44,
      22,
      1,
      true,
      -Math.PI * 0.54,
      Math.PI * 1.08
    );
    g.rotateZ(Math.PI / 2);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const wheelArchBackplateGeo = cachedGeo('wheel_arch_backplate_v5', () => {
    const g = new THREE.CircleGeometry(0.475, 22, 0, Math.PI);
    g.rotateY(Math.PI / 2);
    return g;
  });
  const brakeCaliperGeo = getRoundedBox(0.14, 0.21, 0.13, 0.035, 3);
  const spokeTwinGeo = getRoundedBox(0.038, 0.028, 0.29, 0.01, 2);
  const centerHubGeo = cachedGeo('wheel_center_hub_v4', () => {
    const g = new THREE.CylinderGeometry(0.088, 0.098, 0.08, 16);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const centerLockNutGeo = cachedGeo('wheel_center_lock_v4', () => {
    const g = new THREE.CylinderGeometry(0.042, 0.052, 0.095, 6);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const neonRimRingGeo = cachedGeo('wheel_neon_ring_v4', () => {
    const g = new THREE.TorusGeometry(0.322, 0.014, 10, 28);
    g.rotateY(Math.PI / 2);
    return g;
  });
  const rotorMat = getBrakeRotorMaterial();

  function makeWheel(
    x: number,
    z: number,
    isFront: boolean,
    scale = 1.0,
    withArchLiner = chassisId !== 'cyber_moto'
  ) {
    const steerG = new THREE.Group();
    const spinG = new THREE.Group();
    const outSign = x < 0 ? -1 : 1;

    // 0. Solid 3D Wheel-Arch Liner (Подкрылок), Inner Splash Wall & Suspension Wishbone/Axle
    if (withArchLiner && Math.abs(x) > 0.35) {
      const liner = new THREE.Mesh(wheelArchHoodGeo, wheelArchLinerMat);
      liner.position.set(x - outSign * 0.09 * scale, 0.435 * scale, z);
      liner.scale.setScalar(scale);
      bodyRoot.add(liner);

      const backWall = new THREE.Mesh(wheelArchBackplateGeo, wheelArchLinerMat);
      backWall.position.set(x - outSign * 0.29 * scale, 0.41 * scale, z);
      backWall.scale.setScalar(scale);
      bodyRoot.add(backWall);

      // Lower forged control arm + drive half-shaft linking wheel hub into chassis frame
      const armLen = Math.max(0.34, Math.abs(x) * 0.48);
      addPart(
        getCyl(0.028 * scale, 0.032 * scale, armLen, 8),
        darkTrimMat,
        x - outSign * (armLen * 0.5 + 0.06),
        0.41 * scale,
        z,
        0,
        0,
        Math.PI / 2
      );
      addPart(
        getRoundedBox(armLen, 0.034 * scale, 0.14 * scale, 0.01, 2),
        darkTrimMat,
        x - outSign * (armLen * 0.5 + 0.06),
        0.34 * scale,
        z
      );
    }

    const tire = new THREE.Mesh(wheelTireGeo, tireMat);
    tire.castShadow = enableLights;
    const shoulderL = new THREE.Mesh(tireShoulderGeo, tireMat);
    shoulderL.position.x = -0.105;
    const shoulderR = new THREE.Mesh(tireShoulderGeo, tireMat);
    shoulderR.position.x = 0.105;
    const barrel = new THREE.Mesh(rimBarrelGeo, darkTrimMat);
    const outerLip = new THREE.Mesh(rimOuterLipGeo, chromeMat);
    outerLip.position.x = outSign * 0.155;

    // Cross-drilled & slotted carbon-ceramic brake disc rotor
    const rotor = new THREE.Mesh(brakeRotorGeo, rotorMat);
    rotor.position.x = outSign * 0.04;

    // Concave forged center hub & hexagonal center-lock racing nut
    const hub = new THREE.Mesh(centerHubGeo, darkTrimMat);
    hub.position.x = outSign * 0.125;
    const lockNut = new THREE.Mesh(centerLockNutGeo, redCaliperMat);
    lockNut.position.x = outSign * 0.145;

    const neonRing = new THREE.Mesh(neonRimRingGeo, neonMat);
    neonRing.position.x = outSign * 0.168;

    spinG.add(
      tire,
      shoulderL,
      shoulderR,
      barrel,
      outerLip,
      rotor,
      hub,
      lockNut,
      neonRing
    );

    // 10-Spoke Twin-Y Forged Concave Supercar Alloy Spokes (5 pairs of angled V-spokes)
    for (let s = 0; s < 5; s++) {
      const baseAng = (s * Math.PI * 2) / 5;
      for (const forkSign of [-1, 1]) {
        const sp = new THREE.Mesh(spokeTwinGeo, rimMat);
        const ang = baseAng + forkSign * 0.19;
        sp.position.set(
          outSign * 0.142,
          Math.sin(ang) * 0.15,
          Math.cos(ang) * 0.15
        );
        sp.rotation.x = -ang + forkSign * 0.14;
        sp.rotation.z = outSign * 0.08;
        spinG.add(sp);
      }
    }

    // Stationary 6-Piston Brembo Brake Caliper + Mounting Bracket
    const caliper = new THREE.Mesh(brakeCaliperGeo, redCaliperMat);
    caliper.position.set(outSign * 0.075, 0.065, isFront ? -0.155 : 0.155);
    caliper.rotation.x = isFront ? 0.35 : -0.35;
    steerG.add(caliper);

    spinG.scale.setScalar(scale);
    steerG.add(spinG);
    steerG.position.set(x, 0.43 * scale, z);
    bodyRoot.add(steerG);
    wheels.push({ steerG, spinG, isFront });
  }

  /* ====== HELPER: SEALED 3D COCKPIT INTERIOR (FLOOR, DOOR CARDS, BULKHEAD, SEATS, DASH, DRIVER & PASSENGERS) ====== */
  function addDetailedCockpitInterior(
    profile: LoftedCarProfile,
    profileKeyName = 'sedan',
    isPoliceUnitFlag = false
  ) {
    const beltY = (profile.hoodHeight + profile.deckHeight) * 0.5;
    const ceilY = profile.roofHeight - 0.055;
    const floorY = Math.max(0.35, beltY - 0.36);
    const cabinFrontZ = profile.cabinEndZ * profile.halfLength;
    const cabinRearZ = profile.cabinStartZ * profile.halfLength;
    const cabinCenterZ = (cabinFrontZ + cabinRearZ) * 0.5;
    const cabinLenZ = Math.max(1.75, cabinFrontZ - cabinRearZ + 0.18);
    const dashZ = cabinFrontZ - 0.28;
    const dashY = beltY - 0.015;

    // 1. Sealed Dark Leather Cockpit Tub Basin, Inner Door Cards, Front Firewall & Rear Bulkhead (Zero Cabin Voids!)
    addPart(
      getRoundedBox(profile.halfWidth * 1.72, 0.12, cabinLenZ, 0.04, 2),
      cockpitLeatherMat,
      0,
      floorY,
      cabinCenterZ
    );
    // Left & Right Sculpted Inner Door Panels + Armrests sealing side window bottoms
    const doorCardH = Math.max(0.28, beltY - floorY + 0.04);
    for (const side of [-1, 1]) {
      addPart(
        getRoundedBox(0.085, doorCardH, cabinLenZ * 0.88, 0.025, 2),
        cockpitLeatherMat,
        side * (profile.halfWidth * 0.84),
        floorY + doorCardH * 0.5,
        cabinCenterZ
      );
      addPart(
        getRoundedBox(0.095, 0.045, cabinLenZ * 0.58, 0.015, 2),
        seatBolsterMat,
        side * (profile.halfWidth * 0.81),
        floorY + doorCardH * 0.64,
        cabinCenterZ + 0.05
      );
    }
    // Rear Cabin Bulkhead / Parcel Shelf behind seats sealing rear glass base completely!
    const rearSample = sampleLongitudinalProfile(profile.cabinStartZ, profile);
    const rearBulkheadH = Math.max(0.3, rearSample.shoulderY - floorY + 0.06);
    addPart(
      getRoundedBox(rearSample.halfW * 1.76, rearBulkheadH, 0.24, 0.045, 2),
      cockpitLeatherMat,
      0,
      floorY + rearBulkheadH * 0.5,
      cabinRearZ + 0.08
    );
    addPart(
      getRoundedBox(rearSample.halfW * 1.72, 0.065, 0.38, 0.02, 2),
      carbonMat,
      0,
      rearSample.shoulderY + 0.005,
      cabinRearZ + 0.12
    );

    // Center Carbon Transmission Tunnel
    addPart(
      getRoundedBox(0.24, 0.22, cabinLenZ * 0.78, 0.05, 3),
      carbonMat,
      0,
      floorY + 0.13,
      cabinCenterZ
    );
    // Metallic Gear Selector Gate & Red Engine Start Button on Center Console
    addPart(getCyl(0.024, 0.028, 0.13, 8), chromeMat, 0, floorY + 0.26, 0.1, 0.2, 0, 0);
    addPart(getSphere(0.03, 10, 8), redCaliperMat, 0, floorY + 0.24, 0.25);

    // 2. Sculpted Alcantara Dashboard Cowl extending flush to Front Windshield Base + Instrument Cluster
    const frontSample = sampleLongitudinalProfile(profile.cabinEndZ, profile);
    addPart(
      getRoundedBox(frontSample.halfW * 1.74, 0.22, 0.58, 0.065, 3),
      cockpitLeatherMat,
      0,
      dashY,
      dashZ + 0.06
    );
    // Driver Instrument Binnacle Hood
    addPart(
      getSphere(0.21, 14, 10, 1.25, 0.58, 0.92),
      carbonMat,
      -0.34,
      dashY + 0.09,
      dashZ - 0.05
    );
    // Glowing Digital Tachometer & Speedometer Screen
    const clusterPlane = cachedGeo('cockpit_cluster_plane', () =>
      new THREE.PlaneGeometry(0.34, 0.15)
    );
    addPart(
      clusterPlane,
      getCockpitClusterMaterial(),
      -0.34,
      dashY + 0.08,
      dashZ - 0.17,
      -0.22,
      Math.PI,
      0
    );
    // Central Infotainment Display
    addPart(
      getRoundedBox(0.26, 0.14, 0.04, 0.015, 2),
      getCockpitClusterMaterial(),
      0.02,
      dashY + 0.075,
      dashZ - 0.17,
      -0.18,
      0,
      0
    );

    // 3. Flat-Bottom Racing Steering Wheel, Steering Column & 12-o'clock Red Stripe
    const wheelZ = dashZ - 0.3;
    const wheelY = Math.min(ceilY - 0.2, dashY + 0.065);
    addPart(
      getCyl(0.038, 0.046, 0.25, 10),
      darkTrimMat,
      -0.34,
      wheelY - 0.03,
      dashZ - 0.17,
      Math.PI * 0.38,
      0,
      0
    );
    addPart(
      getTorus(0.142, 0.024, 10, 22),
      seatBolsterMat,
      -0.34,
      wheelY,
      wheelZ,
      0.38,
      0,
      0
    );
    addPart(
      getSphere(0.026, 8, 8, 1.2, 0.9, 0.9),
      redCaliperMat,
      -0.34,
      wheelY + 0.132,
      wheelZ - 0.048
    );
    addPart(getSphere(0.052, 10, 8, 1.0, 1.0, 0.5), chromeMat, -0.34, wheelY, wheelZ, 0.38, 0, 0);
    addPart(getRoundedBox(0.25, 0.026, 0.02, 0.008, 2), chromeMat, -0.34, wheelY, wheelZ, 0.38, 0, 0);

    // 4. Twin Sculpted Two-Tone Leather Bucket Seats + Rear Bench on 4-Door Sedans/SUVs!
    const seatZ = -0.16;
    const headrestY = ceilY - 0.155;
    const backrestH = Math.max(0.26, headrestY - (floorY + 0.18));
    const backrestY = floorY + 0.16 + backrestH * 0.46;

    for (const side of [-1, 1]) {
      const sx = side * 0.35;
      addPart(
        getRoundedBox(0.41, backrestH, 0.13, 0.048, 3),
        seatBolsterMat,
        sx,
        backrestY,
        seatZ,
        -0.22,
        0,
        0
      );
      addPart(
        getRoundedBox(0.27, backrestH * 0.82, 0.14, 0.035, 2),
        cockpitLeatherMat,
        sx,
        backrestY,
        seatZ + 0.012,
        -0.22,
        0,
        0
      );
      addPart(
        getSphere(0.115, 12, 10, 0.96, 1.05, 0.52),
        seatBolsterMat,
        sx,
        headrestY,
        seatZ - 0.065,
        -0.18,
        0,
        0
      );
      addPart(
        getRoundedBox(0.15, 0.038, 0.08, 0.012, 2),
        redCaliperMat,
        sx,
        headrestY - 0.095,
        seatZ - 0.035,
        -0.22,
        0,
        0
      );
      addPart(
        getRoundedBox(0.42, 0.11, 0.44, 0.045, 2),
        seatBolsterMat,
        sx,
        floorY + 0.12,
        seatZ + 0.17,
        0.08,
        0,
        0
      );
    }

    // Rear passenger bench & headrests on SUVs, Sedans, Taxis & Hatchbacks!
    const hasRearBench = Boolean(
      profile.isSuv || profile.cabinStartZ <= -0.62 || chassisId === 'taxi_cab'
    );
    const rearSeatBenchZ = (profile.cabinStartZ + 0.18) * profile.halfLength;
    if (hasRearBench) {
      addPart(
        getRoundedBox(profile.halfWidth * 1.32, backrestH * 0.85, 0.14, 0.045, 2),
        seatBolsterMat,
        0,
        backrestY - 0.02,
        rearSeatBenchZ,
        -0.18,
        0,
        0
      );
      for (const rx of [-0.36, 0.36]) {
        addPart(
          getRoundedBox(0.2, 0.11, 0.09, 0.03, 2),
          seatBolsterMat,
          rx,
          headrestY - 0.03,
          rearSeatBenchZ - 0.04,
          -0.15,
          0,
          0
        );
      }
    }

    // 5. Cached Single-Draw-Call Sculpted 3D Cabin Crew (Driver gripping Steering Wheel + Front & Rear Passengers!)
    const isTrackRacer =
      chassisId === 'mclaren_senna' ||
      chassisId === 'aston_valkyrie' ||
      chassisId === 'koenigsegg_jesko' ||
      chassisId === 'pagani_huayra' ||
      chassisId === 'mclaren_p1' ||
      chassisId === 'lambo_v12' ||
      chassisId === 'omega_zero' ||
      chassisId === 'cyber_2099';
    const rearCeilSample = sampleLongitudinalProfile(
      Math.min(0, profile.cabinStartZ + 0.24),
      profile
    );
    const rearSafeHeadY = Math.min(ceilY - 0.165, rearCeilSample.topY - 0.21);

    addPart(
      getCachedCarCabinCrewGeo({
        profileKey: profileKeyName,
        isPolice: isPoliceUnitFlag,
        isTaxi: chassisId === 'taxi_cab',
        isTrackRacer,
        hasRearBench,
        seatX: 0.34,
        frontHeadY: ceilY - 0.165,
        frontSeatZ: seatZ + 0.075,
        wheelX: -0.34,
        wheelY,
        wheelZ,
        rearHeadY: rearSafeHeadY,
        rearSeatZ: rearSeatBenchZ + 0.085,
        variantSeed: colorSeed,
      }),
      getSharedCabinOccupantMaterial(),
      0,
      0,
      0
    );

    // 6. Suspended Interior Rear-View Mirror & Twin Windshield Wipers
    addPart(
      getRoundedBox(0.22, 0.052, 0.04, 0.015, 2),
      darkTrimMat,
      0,
      ceilY - 0.04,
      dashZ - 0.04
    );
    addPart(
      getRoundedBox(0.54, 0.022, 0.035, 0.008, 2),
      darkTrimMat,
      -0.26,
      profile.hoodHeight + 0.028,
      cabinFrontZ - 0.03,
      0,
      0.12,
      -0.08
    );
    addPart(
      getRoundedBox(0.54, 0.022, 0.035, 0.008, 2),
      darkTrimMat,
      0.28,
      profile.hoodHeight + 0.028,
      cabinFrontZ - 0.03,
      0,
      0.12,
      -0.08
    );
  }

  /* ====== HELPER: SCULPTED DOORS, WINDOW SILL MOLDINGS, 3D DOOR HANDLES & SINGLE WING MIRRORS ====== */
  function addDoorsMirrorsAndWindowTrim(profile: LoftedCarProfile) {
    const cabinSpan = profile.cabinEndZ - profile.cabinStartZ;
    const isFourDoor =
      Boolean(profile.isSuv) ||
      profile.id === 'sedan' ||
      profile.id === 'luxury_sedan' ||
      profile.id === 'hot_hatch' ||
      profile.id === 'police_interceptor' ||
      chassisId === 'taxi_cab' ||
      chassisId === 'bmw_m3_cyber' ||
      chassisId === 'porsche_taycan' ||
      chassisId === 'audi_rs6_avant' ||
      chassisId === 'honda_civic_tr' ||
      chassisId === 'kia_stinger_gt';

    const useChromeWindowTrim =
      profile.id === 'luxury_sedan' ||
      profile.id === 'bentley' ||
      chassisId === 'range_rover_sv' ||
      chassisId === 'cadillac_escalade' ||
      chassisId === 'aston_db12' ||
      chassisId === 'lexus_lc500';
    const trimMat = useChromeWindowTrim ? chromeMat : darkTrimMat;

    const zFrontDoorCut = (profile.cabinEndZ - 0.06) * profile.halfLength;
    const zBpillar =
      (profile.cabinStartZ + cabinSpan * 0.48) * profile.halfLength;
    const zRearDoorCut = (profile.cabinStartZ + 0.08) * profile.halfLength;
    const midSample = sampleLongitudinalProfile(0, profile);
    const doorOutX = midSample.halfW + 0.052;
    const sillLen = Math.max(1.1, (zFrontDoorCut - zRearDoorCut) * 0.98);
    const sillMidZ = (zFrontDoorCut + zRearDoorCut) * 0.5;
    const sillSlope = Math.atan2(
      profile.hoodHeight - profile.deckHeight,
      Math.max(1.2, zFrontDoorCut - zRearDoorCut)
    );

    const mirrorSample = sampleLongitudinalProfile(profile.cabinEndZ - 0.09, profile);
    const mirrorZ = (profile.cabinEndZ - 0.09) * profile.halfLength;
    const mirrorY = mirrorSample.shoulderY + 0.05;

    for (const side of [-1, 1]) {
      // 1. Beltline Window Sill Molding along the top of the doors
      addPart(
        getRoundedBox(0.036, 0.028, sillLen, 0.008, 2),
        trimMat,
        side * (midSample.halfW * 0.935),
        midSample.shoulderY + 0.012,
        sillMidZ,
        -sillSlope,
        0,
        0
      );

      // 2. Sculpted Lower Door Rocker Character Blade, Fender Vent & Vertical Door Shutlines
      addPart(
        getRoundedBox(0.026, 0.038, sillLen * 0.92, 0.01, 2),
        darkTrimMat,
        side * (midSample.halfW + 0.038),
        0.46,
        sillMidZ
      );
      addPart(
        getRoundedBox(0.042, 0.2, 0.15, 0.015, 2),
        carbonMat,
        side * (midSample.halfW + 0.012),
        midSample.shoulderY - 0.2,
        zFrontDoorCut + 0.2,
        0.2,
        0,
        0
      );
      const doorHeight = Math.max(0.32, midSample.shoulderY - 0.44);
      const cutPositions = isFourDoor
        ? [zFrontDoorCut, zBpillar, zRearDoorCut]
        : [zFrontDoorCut, zBpillar - 0.14];
      for (const cz of cutPositions) {
        addPart(
          getRoundedBox(0.018, doorHeight, 0.016, 0.005, 1),
          darkTrimMat,
          side * (doorOutX - 0.008),
          0.44 + doorHeight * 0.5,
          cz
        );
      }

      // 3. 3D Pull / Flush Door Handles (Front + Rear on 4-Door Sedans/SUVs)
      const handleMat = useChromeWindowTrim ? chromeMat : bodyMat;
      const frontHandleZ = zBpillar + (isFourDoor ? 0.22 : 0.08);
      addPart(
        getRoundedBox(0.028, 0.03, 0.16, 0.01, 2),
        handleMat,
        side * (doorOutX + 0.008),
        midSample.shoulderY - 0.1,
        frontHandleZ
      );
      addPart(
        getRoundedBox(0.018, 0.034, 0.12, 0.008, 1),
        darkTrimMat,
        side * doorOutX,
        midSample.shoulderY - 0.1,
        frontHandleZ
      );

      if (isFourDoor) {
        const rearHandleZ = zRearDoorCut + 0.24;
        addPart(
          getRoundedBox(0.028, 0.03, 0.15, 0.01, 2),
          handleMat,
          side * (doorOutX + 0.006),
          midSample.shoulderY - 0.09,
          rearHandleZ
        );
      }

      // 4. Single Clean Aerodynamic Wing Mirror per Side (A-Pillar Gusset + Stalk + Body Cap + Glass + LED Turn Strip)
      addPart(
        getRoundedBox(0.055, 0.09, 0.14, 0.015, 2),
        darkTrimMat,
        side * (mirrorSample.halfW * 0.935),
        mirrorY - 0.01,
        mirrorZ + 0.02,
        -0.35,
        0,
        0
      );
      addPart(
        getRoundedBox(0.11, 0.028, 0.055, 0.008, 2),
        darkTrimMat,
        side * (mirrorSample.halfW * 0.94 + 0.04),
        mirrorY - 0.018,
        mirrorZ,
        0,
        -side * 0.2,
        side * 0.18
      );
      addPart(
        getSphere(0.092, 14, 10, 1.2, 0.68, 0.9),
        bodyMat,
        side * (mirrorSample.halfW * 0.94 + 0.11),
        mirrorY + 0.006,
        mirrorZ - 0.015,
        0,
        -side * 0.22,
        0
      );
      addPart(
        getSphere(0.078, 10, 8, 1.08, 0.58, 0.24),
        chromeMat,
        side * (mirrorSample.halfW * 0.94 + 0.11),
        mirrorY + 0.006,
        mirrorZ - 0.078,
        0,
        -side * 0.22,
        0
      );
      addPart(
        getRoundedBox(0.11, 0.02, 0.025, 0.008, 2),
        amberSignalMat,
        side * (mirrorSample.halfW * 0.94 + 0.115),
        mirrorY + 0.008,
        mirrorZ + 0.048,
        0,
        -side * 0.22,
        0
      );
    }
  }

  /* ====== HELPER: 3D MID-ENGINE V8 / V12 / W16 BAY VISIBLE UNDER REAR GLASS (LIKE FERRARI 458 SHOWCASE!) ====== */
  function addMidEngineBay(profile: LoftedCarProfile, isGoldPlenum = false) {
    const bayZ = -0.82;
    const bayY = profile.deckHeight - 0.08;
    const plenumMat = isGoldPlenum ? goldMat : engineRedPlenumMat;

    addPart(getRoundedBox(0.86, 0.12, 0.94, 0.04, 2), carbonMat, 0, bayY - 0.06, bayZ);

    addPart(
      getRoundedBox(0.21, 0.14, 0.76, 0.045, 3),
      plenumMat,
      -0.17,
      bayY + 0.03,
      bayZ,
      -0.08,
      0,
      0.22
    );
    addPart(
      getRoundedBox(0.21, 0.14, 0.76, 0.045, 3),
      plenumMat,
      0.17,
      bayY + 0.03,
      bayZ,
      -0.08,
      0,
      -0.22
    );

    for (let i = 0; i < 4; i++) {
      const rz = bayZ + 0.24 - i * 0.16;
      addPart(getCyl(0.024, 0.024, 0.38, 8), chromeMat, 0, bayY + 0.07, rz, 0, 0, Math.PI / 2);
    }
    addPart(getSphere(0.14, 12, 10, 0.9, 0.65, 1.35), carbonMat, 0, bayY + 0.07, bayZ - 0.28);

    addPart(
      getCyl(0.016, 0.016, 0.88, 8),
      chromeMat,
      0,
      bayY + 0.1,
      bayZ + 0.05,
      Math.PI / 2,
      0,
      0.78
    );
    addPart(
      getCyl(0.016, 0.016, 0.88, 8),
      chromeMat,
      0,
      bayY + 0.1,
      bayZ + 0.05,
      Math.PI / 2,
      0,
      -0.78
    );
  }

  /* ====== HELPER: UNDERTRAY, FLUSH FRONT GRILLE, SPLITTER, REAR DIFFUSER & SURFACE-ANCHORED EXHAUSTS ====== */
  function addAeroBumperDiffuserAndExhausts(
    profile: LoftedCarProfile,
    exhaustMode: 'dual' | 'quad' | 'triple_center' | 'top_dual' = 'dual'
  ) {
    // 0. Solid Full-Length Underbody Chassis Floor Pan + Solid Front/Rear Crash-Box Cores (Zero Overhang Bleed!)
    addChassisUnderbodyPan(
      profile.halfWidth * 1.86,
      profile.halfLength * 1.9,
      0.3,
      0
    );

    const frontCenterZ = getBodySurfaceZ(profile, 0, true);
    const rearCenterZ = getBodySurfaceZ(profile, 0, false);
    const grilleMat = getRadiatorHoneycombMaterial();

    const frontCoreH = Math.max(0.26, profile.noseHeight - 0.25);
    addPart(
      getRoundedBox(profile.halfWidth * 1.66, frontCoreH, profile.halfLength * 0.38, 0.05, 2),
      wheelArchLinerMat,
      0,
      0.31 + frontCoreH * 0.5,
      profile.halfLength * 0.74
    );
    const rearCoreH = Math.max(0.32, profile.deckHeight - 0.34);
    addPart(
      getRoundedBox(profile.halfWidth * 1.68, rearCoreH, profile.halfLength * 0.4, 0.05, 2),
      wheelArchLinerMat,
      0,
      0.32 + rearCoreH * 0.5,
      -profile.halfLength * 0.73
    );

    // 1. Sculpted Body-Colored Front Bumper Cheeks + Honeycomb Lower Air-Dam Intake + Corner Brake Ducts + Chin Splitter
    const lowerGrilleY = Math.max(0.38, profile.noseHeight - 0.11);
    addPart(
      getRoundedBox(profile.halfWidth * 1.64, 0.16, 0.22, 0.055, 3),
      bodyMat,
      0,
      0.385,
      frontCenterZ - 0.11
    );
    addPart(
      getRoundedBox(profile.halfWidth * 1.18, 0.19, 0.15, 0.035, 3),
      darkTrimMat,
      0,
      lowerGrilleY,
      frontCenterZ - 0.05
    );
    addPart(
      getRoundedBox(profile.halfWidth * 1.1, 0.15, 0.13, 0.025, 2),
      grilleMat,
      0,
      lowerGrilleY,
      frontCenterZ - 0.03
    );
    for (const side of [-1, 1]) {
      const ductX = side * (profile.halfWidth * 0.68);
      const ductZ = getBodySurfaceZ(profile, Math.abs(ductX), true);
      const ductYaw = getBodySurfaceYaw(profile, ductX, true);
      addPart(
        getRoundedBox(0.28, 0.17, 0.18, 0.045, 3),
        bodyMat,
        ductX,
        lowerGrilleY + 0.01,
        ductZ - 0.085,
        0,
        ductYaw,
        0
      );
      addPart(
        getRoundedBox(0.24, 0.14, 0.14, 0.03, 2),
        carbonMat,
        ductX,
        lowerGrilleY + 0.01,
        ductZ - 0.048,
        0,
        ductYaw,
        0
      );
      addPart(
        getRoundedBox(0.19, 0.1, 0.12, 0.02, 2),
        grilleMat,
        ductX,
        lowerGrilleY + 0.01,
        ductZ - 0.032,
        0,
        ductYaw,
        0
      );
    }
    addPart(
      getSphere(profile.halfWidth * 0.94, 20, 10, 1.04, 0.048, 0.36),
      carbonMat,
      0,
      0.305,
      frontCenterZ - 0.095
    );

    // 2. Side Skirt Carbon Aero Blades along lower rocker panels bridging front & rear arches
    for (const side of [-1, 1]) {
      addPart(
        getRoundedBox(0.085, 0.055, 1.92, 0.02, 2),
        carbonMat,
        side * (profile.halfWidth + 0.008),
        0.33,
        0
      );
    }

    // 3. Sculpted Body-Colored Rear Bumper Lower Aprons + Carbon Venturi Diffuser
    addPart(
      getRoundedBox(profile.halfWidth * 1.7, 0.2, 0.24, 0.06, 3),
      bodyMat,
      0,
      0.415,
      rearCenterZ + 0.125
    );
    for (const side of [-1, 1]) {
      const apronX = side * (profile.halfWidth * 0.76);
      const apronZ = getBodySurfaceZ(profile, Math.abs(apronX), false);
      const apronYaw = getBodySurfaceYaw(profile, apronX, false);
      addPart(
        getRoundedBox(0.28, 0.2, 0.22, 0.05, 3),
        bodyMat,
        apronX,
        0.41,
        apronZ + 0.095,
        0,
        apronYaw,
        0
      );
    }
    addPart(
      getRoundedBox(profile.halfWidth * 1.34, 0.19, 0.24, 0.05, 3),
      carbonMat,
      0,
      0.38,
      rearCenterZ + 0.095
    );
    for (const finX of [-0.42, -0.15, 0.15, 0.42]) {
      const finZ = getBodySurfaceZ(profile, Math.abs(finX), false);
      addPart(
        getRoundedBox(0.026, 0.15, 0.22, 0.01, 2),
        carbonMat,
        finX,
        0.37,
        finZ + 0.075
      );
    }

    // 4. Hollow-Core Chrome / Titanium Exhaust Tailpipes anchored deep inside the rear diffuser!
    const outerPipeGeo = getCyl(0.064, 0.068, 0.24, 16);
    const innerBoreGeo = getCyl(0.048, 0.05, 0.25, 14);
    const surroundGeo = getRoundedBox(0.2, 0.13, 0.14, 0.035, 2);
    const placeExhaust = (ex: number, ey: number, pitch = Math.PI / 2, zExtra = 0) => {
      const surfZ = getBodySurfaceZ(profile, Math.abs(ex), false);
      const ez = surfZ + 0.055 + zExtra;
      addPart(outerPipeGeo, chromeMat, ex, ey, ez, pitch, 0, 0);
      addPart(innerBoreGeo, cockpitLeatherMat, ex, ey, ez - 0.008, pitch, 0, 0);
    };

    if (exhaustMode === 'triple_center') {
      addPart(
        getRoundedBox(0.46, 0.14, 0.16, 0.04, 2),
        darkTrimMat,
        0,
        0.43,
        rearCenterZ + 0.07
      );
      placeExhaust(-0.13, 0.43);
      placeExhaust(0.0, 0.44, Math.PI / 2, -0.01);
      placeExhaust(0.13, 0.43);
    } else if (exhaustMode === 'top_dual') {
      // High-Exit Rear Deck Titanium Exhausts (McLaren 720S / Huracán EVO / Senna)
      addPart(
        getRoundedBox(0.48, 0.13, 0.2, 0.04, 2),
        carbonMat,
        0,
        profile.deckHeight - 0.04,
        rearCenterZ + 0.22
      );
      placeExhaust(-0.14, profile.deckHeight - 0.03, Math.PI * 0.44, 0.14);
      placeExhaust(0.14, profile.deckHeight - 0.03, Math.PI * 0.44, 0.14);
    } else if (exhaustMode === 'quad') {
      for (const side of [-1, 1]) {
        const midX = side * 0.545;
        addPart(
          surroundGeo,
          darkTrimMat,
          midX,
          0.42,
          getBodySurfaceZ(profile, Math.abs(midX), false) + 0.075
        );
      }
      placeExhaust(-0.61, 0.42);
      placeExhaust(-0.48, 0.42);
      placeExhaust(0.48, 0.42);
      placeExhaust(0.61, 0.42);
    } else {
      for (const side of [-1, 1]) {
        const exX = side * 0.54;
        addPart(
          surroundGeo,
          darkTrimMat,
          exX,
          0.42,
          getBodySurfaceZ(profile, Math.abs(exX), false) + 0.075
        );
        placeExhaust(exX, 0.42);
      }
    }
  }


  let collisionHalfWidth = 1.05;
  let collisionHalfLength = 2.15;
  let roofHeight = 1.65;
  let activeLoftedProfile: LoftedCarProfile | null = null;

  // Per-instance Emergency Siren Strobe Rig (animated at 60fps in updateVisuals!)
  let hasEmergencySiren = false;
  const sirenRedMat = new THREE.MeshBasicMaterial({ color: 0xff1e27 });
  const sirenBlueMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8 });
  const sirenWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  let sirenGroundPoolMat: THREE.MeshBasicMaterial | null = null;

  // Crystal-Clear Tinted Polycarbonate Outer Lightbar Domes (lets you see internal LED diodes & chrome reflectors!)
  const polyDomeRedMat = cachedMat('shared_poly_dome_red', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.24,
      metalness: 0.05,
      roughness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
      transparent: true,
      opacity: 0.52,
      envMapIntensity: 1.05,
    })
  );
  const polyDomeBlueMat = cachedMat('shared_poly_dome_blue', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.24,
      metalness: 0.05,
      roughness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
      transparent: true,
      opacity: 0.52,
      envMapIntensity: 1.05,
    })
  );
  const polyDomeClearMat = cachedMat('shared_poly_dome_clear', () =>
    new THREE.MeshPhysicalMaterial({
      color: 0xdce4ee,
      metalness: 0.08,
      roughness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.10,
      transparent: true,
      opacity: 0.42,
      envMapIntensity: 1.05,
    })
  );

  /**
   * Builds a hyper-realistic multi-part 3D Emergency Roof Lightbar (Мигалка) with:
   * - Twin roof mounting feet & extruded anodized aluminum base rail
   * - Central acoustic siren speaker grille housing
   * - 6 internal parabolic chrome reflector dishes + 8 individual high-output LED emitter diodes (Red / White / Blue)
   * - Outer sculpted translucent polycarbonate glass domes enclosing the internal LED optics
   * - Synchronized front grille strobes, rear warning beacons, and asphalt strobe light pool!
   */
  function addRealisticEmergencyLightbar(
    barY: number,
    barZ: number,
    barScale = 1.0,
    frontGrilleY = 0.68,
    frontGrilleZ = 2.2,
    rearBeaconY?: number,
    rearBeaconZ?: number
  ) {
    hasEmergencySiren = true;
    const wSpan = 0.62 * barScale;

    // 1. Twin Roof Mounting Brackets & Extruded Aluminum Base Rail
    addPart(
      getRoundedBox(wSpan * 2.05, 0.035, 0.22 * barScale, 0.015, 2),
      darkTrimMat,
      0,
      barY - 0.055,
      barZ
    );
    addPart(
      getRoundedBox(0.12, 0.07, 0.24 * barScale, 0.02, 2),
      darkTrimMat,
      -wSpan * 0.72,
      barY - 0.07,
      barZ
    );
    addPart(
      getRoundedBox(0.12, 0.07, 0.24 * barScale, 0.02, 2),
      darkTrimMat,
      wSpan * 0.72,
      barY - 0.07,
      barZ
    );
    addPart(
      getRoundedBox(wSpan * 2.1, 0.03, 0.25 * barScale, 0.012, 2),
      chromeMat,
      0,
      barY - 0.03,
      barZ
    );

    // 2. Center Acoustic Siren Speaker Housing & Chrome Grille Louvers
    addPart(
      getRoundedBox(0.24 * barScale, 0.13 * barScale, 0.28 * barScale, 0.04, 3),
      carbonMat,
      0,
      barY + 0.02,
      barZ
    );
    addPart(
      getRoundedBox(0.2 * barScale, 0.08 * barScale, 0.3 * barScale, 0.02, 2),
      chromeMat,
      0,
      barY + 0.02,
      barZ
    );

    // 3. Internal Parabolic Chrome Reflectors & Individual LED Diodes (Visible inside the glass domes!)
    const diodePositions = [-0.26, -0.44, -0.62];
    for (let i = 0; i < diodePositions.length; i++) {
      const dx = diodePositions[i] * barScale;
      const dzOffset = Math.abs(i - 1) * -0.025 * barScale;
      // Left Red Reflector Cup + LED Diode Core
      addPart(
        getCyl(0.055 * barScale, 0.045 * barScale, 0.07 * barScale, 12),
        chromeMat,
        dx,
        barY + 0.015,
        barZ + dzOffset
      );
      addPart(
        getSphere(0.048 * barScale, 10, 8, 1.15, 0.75, 1.15),
        sirenRedMat,
        dx,
        barY + 0.032,
        barZ + dzOffset
      );

      // Right Blue Reflector Cup + LED Diode Core
      addPart(
        getCyl(0.055 * barScale, 0.045 * barScale, 0.07 * barScale, 12),
        chromeMat,
        -dx,
        barY + 0.015,
        barZ + dzOffset
      );
      addPart(
        getSphere(0.048 * barScale, 10, 8, 1.15, 0.75, 1.15),
        sirenBlueMat,
        -dx,
        barY + 0.032,
        barZ + dzOffset
      );
    }

    // Center Forward White Take-Down Strobe Diodes + Side Alley Lights
    addPart(
      getSphere(0.042 * barScale, 10, 8, 1.3, 0.7, 0.9),
      sirenWhiteMat,
      -0.14 * barScale,
      barY + 0.03,
      barZ + 0.1 * barScale
    );
    addPart(
      getSphere(0.042 * barScale, 10, 8, 1.3, 0.7, 0.9),
      sirenWhiteMat,
      0.14 * barScale,
      barY + 0.03,
      barZ + 0.1 * barScale
    );

    // 4. Outer Translucent Polycarbonate Aerodynamic Glass Lens Domes (Red Left / Clear Center / Blue Right)
    addPart(
      getRoundedBox(0.58 * barScale, 0.125 * barScale, 0.27 * barScale, 0.055 * barScale, 3),
      polyDomeRedMat,
      -0.43 * barScale,
      barY + 0.025,
      barZ,
      0,
      0.12,
      0
    );
    addPart(
      getRoundedBox(0.58 * barScale, 0.125 * barScale, 0.27 * barScale, 0.055 * barScale, 3),
      polyDomeBlueMat,
      0.43 * barScale,
      barY + 0.025,
      barZ,
      0,
      -0.12,
      0
    );
    addPart(
      getRoundedBox(0.28 * barScale, 0.13 * barScale, 0.29 * barScale, 0.05 * barScale, 3),
      polyDomeClearMat,
      0,
      barY + 0.026,
      barZ
    );

    // 5. Synchronized Front Radiator Grille Strobes (Red & Blue Micro-LED Pods)
    addPart(
      getRoundedBox(0.16, 0.065, 0.06, 0.02, 2),
      sirenRedMat,
      -0.26 * barScale,
      frontGrilleY,
      frontGrilleZ
    );
    addPart(
      getRoundedBox(0.16, 0.065, 0.06, 0.02, 2),
      sirenBlueMat,
      0.26 * barScale,
      frontGrilleY,
      frontGrilleZ
    );

    // 6. Optional Rear Roofline Warning Beacons (for Ambulance & Fire Truck)
    if (typeof rearBeaconY === 'number' && typeof rearBeaconZ === 'number') {
      addPart(
        getRoundedBox(0.32, 0.11, 0.18, 0.04, 3),
        sirenRedMat,
        -0.68 * barScale,
        rearBeaconY,
        rearBeaconZ
      );
      addPart(
        getRoundedBox(0.36, 0.13, 0.2, 0.05, 3),
        polyDomeRedMat,
        -0.68 * barScale,
        rearBeaconY,
        rearBeaconZ
      );
      addPart(
        getRoundedBox(0.32, 0.11, 0.18, 0.04, 3),
        sirenBlueMat,
        0.68 * barScale,
        rearBeaconY,
        rearBeaconZ
      );
      addPart(
        getRoundedBox(0.36, 0.13, 0.2, 0.05, 3),
        polyDomeBlueMat,
        0.68 * barScale,
        rearBeaconY,
        rearBeaconZ
      );
    }

    // 7. Pulsing Emergency Red/Blue Ground Reflection Pool on the Asphalt!
    const sirenPoolGeo = cachedGeo('emergency_siren_ground_pool', () => {
      const g = new THREE.PlaneGeometry(5.6, 7.2);
      g.rotateX(-Math.PI / 2);
      return g;
    });
    sirenGroundPoolMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.08,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const sirenPoolMesh = new THREE.Mesh(sirenPoolGeo, sirenGroundPoolMat);
    sirenPoolMesh.position.set(0, 0.04, 0);
    car.add(sirenPoolMesh);
  }

  // Optional articulated motorcyclist references for dynamic MotoGP cornering body lean
  let motoRiderGroup: THREE.Group | null = null;
  let motoHelmetGroup: THREE.Group | null = null;

  /* ==================== 1. STREAMLINED ROUNDED BUS, TROLLEYBUS, CITY TRAM & YELLOW SCHOOL BUS (ULTRA-REALISTIC WINDOWS & GLAZING) ==================== */
  if (
    chassisId === 'city_bus' ||
    chassisId === 'trolleybus' ||
    chassisId === 'city_tram' ||
    chassisId === 'school_bus'
  ) {
    const isTrolley = chassisId === 'trolleybus';
    const isTram = chassisId === 'city_tram';
    const isSchool = chassisId === 'school_bus';
    const hasOverheadPoles = isTrolley || isTram;

    collisionHalfWidth = isTram ? 1.3 : 1.32;
    collisionHalfLength = isTram ? 4.78 : 4.65;
    roofHeight = 3.15;

    const lowerMat = isSchool
      ? cachedMat('shared_school_bus_yellow', () =>
          new THREE.MeshPhysicalMaterial({
            color: 0xebb815,
            metalness: 0.32,
            roughness: 0.24,
            clearcoat: 0.80,
            clearcoatRoughness: 0.14,
            envMapIntensity: 0.82,
          })
        )
      : isTram
      ? cachedMat('shared_city_tram_crimson_lower', () =>
          new THREE.MeshPhysicalMaterial({
            color: 0xdc2626,
            metalness: 0.38,
            roughness: 0.22,
            clearcoat: 0.82,
            clearcoatRoughness: 0.14,
            envMapIntensity: 0.82,
          })
        )
      : bodyMat;
    const upperMat = cachedMat(
      `shared_bus_upper_${isSchool ? 'sch' : isTram ? 'trm' : isTrolley ? 'trl' : 'bus'}`,
      () =>
        new THREE.MeshPhysicalMaterial({
          color: isSchool ? 0xebb815 : isTrolley || isTram ? 0xd2dbe6 : 0xc5cedb,
          metalness: 0.24,
          roughness: 0.32,
          clearcoat: 0.65,
          clearcoatRoughness: 0.18,
          envMapIntensity: 0.76,
        })
    );
    const tramGoldStripeMat = cachedMat('shared_tram_gold_belt', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xebb815,
        metalness: 0.38,
        roughness: 0.22,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.82,
      })
    );

    // High-gloss see-through panoramic coach safety glass so lit cabin & seated passengers read clearly!
    const busGlassMat = cachedMat('shared_bus_panoramic_glass_v2', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x0c1e35,
        emissive: 0x163854,
        emissiveIntensity: 0.10,
        metalness: 0.14,
        roughness: 0.08,
        clearcoat: 0.82,
        clearcoatRoughness: 0.10,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        envMapIntensity: 1.02,
      })
    );

    // Warmly illuminated passenger cabin central aisle backdrop (leaves window seat bays open for 3D passengers!)
    const busInteriorGlowMat = cachedMat(
      `shared_bus_interior_glow_v2_${isTrolley ? 'trl' : 'warm'}`,
      () =>
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: isTrolley ? 0x9bd0ee : 0xebd07d,
          emissiveIntensity: 0.36,
          roughness: 0.72,
        })
    );

    // 1. Smoothly filleted modern coach / tram lower chassis & roof crown (leaving recessed window belt!)
    const busLowerMat = isSchool || isTram
      ? lowerMat
      : isTrolley
      ? cachedMat('shared_trolley_blue_lower', () =>
          new THREE.MeshPhysicalMaterial({
            color: 0x0284c7,
            metalness: 0.36,
            roughness: 0.22,
            clearcoat: 0.82,
            clearcoatRoughness: 0.14,
            envMapIntensity: 0.82,
          })
        )
      : bodyMat;

    addPart(
      getRoundedBox(isTram ? 2.48 : 2.54, 1.34, isTram ? 9.42 : 9.2, 0.32, 4),
      busLowerMat,
      0,
      1.08,
      0
    );
    // Crisp Two-Tone Municipal Transit Livery Belt Stripe along both sides of Bus, Trolleybus & Tram
    addPart(
      getRoundedBox(isTram ? 2.51 : 2.57, 0.16, isTram ? 9.28 : 9.05, 0.05, 3),
      isSchool
        ? darkTrimMat
        : isTram
        ? tramGoldStripeMat
        : isTrolley
        ? chromeMat
        : upperMat,
      0,
      1.48,
      0
    );
    // Dark Anthracite Lower Rocker Skirt + 5 Glowing Amber Side-Marker LEDs per side
    addPart(
      getRoundedBox(isTram ? 2.5 : 2.56, 0.22, isTram ? 9.15 : 8.9, 0.06, 2),
      darkTrimMat,
      0,
      0.52,
      0
    );
    for (const markerZ of [-3.6, -1.8, 0, 1.8, 3.6]) {
      addPart(
        getRoundedBox(isTram ? 2.53 : 2.59, 0.05, 0.16, 0.015, 2),
        amberSignalMat,
        0,
        0.56,
        markerZ
      );
    }

    if (isTram) {
      // Authentic Tramway Steel Rail Bogies (2 Twin-Axle Rail Trucks with Flanged Steel Wheels & Magnetic Track Brakes!)
      for (const bogieZ of [2.58, -2.58]) {
        addPart(getRoundedBox(1.88, 0.28, 1.86, 0.06, 2), darkTrimMat, 0, 0.34, bogieZ);
        // Side bogie bolster & electromagnetic rail brake shoe bar
        for (const side of [-1, 1]) {
          addPart(
            getRoundedBox(0.12, 0.16, 1.72, 0.03, 2),
            chromeMat,
            side * 0.92,
            0.34,
            bogieZ
          );
          addPart(
            getRoundedBox(0.09, 0.08, 0.72, 0.02, 2),
            redCaliperMat,
            side * 0.94,
            0.18,
            bogieZ
          );
          // 2 Flanged Steel Rail Wheels per bogie side (tucked inside tram skirt on ±1.80m avenue rails!)
          for (const axleOff of [-0.56, 0.56]) {
            addPart(
              getCyl(0.34, 0.34, 0.11, 16),
              chromeMat,
              side * 0.78,
              0.34,
              bogieZ + axleOff,
              0,
              0,
              Math.PI / 2
            );
            addPart(
              getCyl(0.22, 0.22, 0.12, 12),
              darkTrimMat,
              side * 0.78,
              0.34,
              bogieZ + axleOff,
              0,
              0,
              Math.PI / 2
            );
          }
        }
      }
      // Front & Rear Tramway Coupler Drawbar + Slatted Safety Rail Cowcatcher Apron
      addPart(getRoundedBox(2.18, 0.22, 0.24, 0.05, 2), darkTrimMat, 0, 0.3, 4.58, 0.24, 0, 0);
      addPart(getCyl(0.065, 0.065, 0.38, 10), darkTrimMat, 0, 0.42, 4.78, Math.PI / 2, 0, 0);
      addPart(getCyl(0.065, 0.065, 0.36, 10), darkTrimMat, 0, 0.42, -4.78, Math.PI / 2, 0, 0);
    } else {
      // Sculpted 3D Wheel-Well Fender Arches around all 6 bus/trolleybus wheels
      const busArchGeo = getTorus(0.52, 0.065, 10, 20, Math.PI);
      for (const side of [-1, 1]) {
        for (const wz of [2.95, -1.85, -3.15]) {
          addPart(busArchGeo, darkTrimMat, side * 1.25, 0.48, wz, 0, Math.PI / 2, 0);
        }
      }
    }

    // Warmly illuminated central aisle core + cabin floor (leaves x = ±0.64..±1.24 open for 3D seats & passengers!)
    addPart(getRoundedBox(1.18, 0.98, 8.2, 0.14, 3), busInteriorGlowMat, 0, 2.14, -0.15);
    addPart(getRoundedBox(2.36, 0.12, 8.55, 0.04, 2), darkTrimMat, 0, 1.68, 0);

    // Inclined Coach Steering / Tram Controller Console + Single-Draw-Call Sculpted Driver & Passengers!
    if (isTram) {
      addPart(getRoundedBox(0.92, 0.32, 0.38, 0.06, 2), darkTrimMat, 0, 1.92, 4.24, -0.22, 0, 0);
    } else {
      addPart(getTorus(0.18, 0.025, 8, 18), darkTrimMat, -0.74, 1.98, 4.14, 1.15, 0, 0);
    }
    addPart(
      getCachedBusCabinCrewGeo(
        isSchool
          ? 'school_bus'
          : isTram
          ? 'city_tram'
          : isTrolley
          ? 'trolleybus'
          : 'city_bus',
        colorSeed
      ),
      getSharedCabinOccupantMaterial(),
      0,
      0,
      0
    );

    // Sculpted aerodynamic roof cap above the panoramic window belt
    addPart(
      getRoundedBox(isTram ? 2.44 : 2.48, 0.44, isTram ? 9.22 : 9.06, 0.2, 4),
      upperMat,
      0,
      2.82,
      0
    );
    // Front & rear full-height corner D-pillars / A-pillars connecting lower body to roof
    addPart(
      getRoundedBox(isTram ? 2.44 : 2.5, 1.24, 0.56, 0.16, 3),
      upperMat,
      0,
      2.18,
      isTram ? 4.34 : 4.26
    );
    addPart(
      getRoundedBox(isTram ? 2.44 : 2.5, 1.24, 0.62, 0.16, 3),
      upperMat,
      0,
      2.18,
      isTram ? -4.32 : -4.24
    );

    // Front & Rear Sculpted Bumpers
    addPart(
      getRoundedBox(isTram ? 2.52 : 2.6, 0.34, 0.42, 0.14, 3),
      isTram ? lowerMat : darkTrimMat,
      0,
      0.58,
      isTram ? 4.58 : 4.48
    );
    addPart(
      getRoundedBox(isTram ? 2.52 : 2.6, 0.34, 0.42, 0.14, 3),
      isTram ? lowerMat : darkTrimMat,
      0,
      0.58,
      isTram ? -4.58 : -4.48
    );

    // Lower Window Belt Sill Trim (without blocking transparent side windows!)
    addPart(getRoundedBox(isTram ? 2.44 : 2.49, 0.12, 8.35, 0.04, 2), darkTrimMat, 0, 1.72, 0);

    // 2. REALISTIC SIDE PASSENGER WINDOWS (6 Bays per side with Rubber Gaskets, Reflective Glass, Upper Transom Форточки, Seats, Seated Passengers & Handrails!)
    const windowBaysZ = [-3.3, -1.98, -0.66, 0.66, 1.98, 3.3];
    for (let idx = 0; idx < windowBaysZ.length; idx++) {
      const wz = windowBaysZ[idx];
      const isBoardingDoorBay = !isSchool && (idx === 1 || idx === 5 || (isTram && idx === 3));

      // Interior passenger twin seats visible through the window glass
      addPart(getRoundedBox(0.56, 0.52, 0.42, 0.08, 2), darkTrimMat, -0.92, 1.92, wz - 0.12);
      if (!isBoardingDoorBay) {
        addPart(getRoundedBox(0.56, 0.52, 0.42, 0.08, 2), darkTrimMat, 0.92, 1.92, wz - 0.12);
      }

      // Vertical interior grab handrail poles (bright transit yellow/chrome)
      addPart(
        getCyl(0.025, 0.025, 0.92, 8),
        hasOverheadPoles ? chromeMat : amberSignalMat,
        0.58,
        2.18,
        wz + 0.22
      );
      addPart(
        getCyl(0.025, 0.025, 0.92, 8),
        hasOverheadPoles ? chromeMat : amberSignalMat,
        -0.58,
        2.18,
        wz + 0.22
      );

      for (const side of [-1, 1]) {
        const sideX = side * (isTram ? 1.22 : 1.245);
        const glassX = side * (isTram ? 1.233 : 1.258);
        const trimX = side * (isTram ? 1.243 : 1.268);

        // Right side (+X) Double-Leaf Glazed Folding Passenger Doors on bus, trolleybus & tram
        if (side === 1 && isBoardingDoorBay) {
          addPart(getRoundedBox(0.06, 1.88, 1.18, 0.04, 2), darkTrimMat, sideX, 1.68, wz);
          addPart(getRoundedBox(0.05, 1.56, 0.46, 0.03, 2), busGlassMat, glassX, 1.72, wz - 0.27);
          addPart(getRoundedBox(0.05, 1.56, 0.46, 0.03, 2), busGlassMat, glassX, 1.72, wz + 0.27);
          addPart(getRoundedBox(0.065, 1.78, 0.05, 0.015, 2), darkTrimMat, trimX, 1.68, wz);
          addPart(getRoundedBox(0.07, 0.045, 0.98, 0.015, 2), chromeMat, trimX, 1.52, wz);
        } else {
          // Standard Panoramic Passenger Window Bay + Upper Sliding Transom (Форточка!)
          addPart(getRoundedBox(0.05, 0.88, 1.22, 0.05, 2), darkTrimMat, sideX, 2.18, wz);
          addPart(getRoundedBox(0.05, 0.56, 1.12, 0.03, 2), busGlassMat, glassX, 2.06, wz);
          addPart(getRoundedBox(0.05, 0.22, 1.12, 0.025, 2), busGlassMat, glassX, 2.48, wz);
          addPart(
            getRoundedBox(0.065, 0.04, 1.16, 0.015, 2),
            isSchool || isTram ? chromeMat : darkTrimMat,
            trimX,
            2.35,
            wz
          );
          addPart(
            getRoundedBox(0.068, 0.22, 0.035, 0.01, 2),
            chromeMat,
            trimX,
            2.48,
            wz
          );
        }
      }

      // Vertical Structural Window Pillars (Mullions) between bays
      if (idx < windowBaysZ.length - 1) {
        const pillarZ = wz + 0.66;
        addPart(
          getRoundedBox(isTram ? 2.48 : 2.53, 0.96, 0.11, 0.03, 2),
          upperMat,
          0,
          2.18,
          pillarZ
        );
        addPart(
          getRoundedBox(isTram ? 2.5 : 2.55, 0.92, 0.06, 0.02, 2),
          darkTrimMat,
          0,
          2.18,
          pillarZ
        );
      }
    }

    // Subtle interior ceiling LED light strip visible through the top of the windows
    addPart(getRoundedBox(1.85, 0.06, 7.8, 0.02, 2), litWindowMat, 0, 2.58, 0);

    // 3. REALISTIC FLUSH PANORAMIC FRONT WINDSHIELD, WIPERS, ROUTE DISPLAY & REAR WINDOW
    const frontGlassZ = isTram ? 4.62 : 4.53;
    const rearGlassZ = isTram ? -4.62 : -4.53;
    addPart(getRoundedBox(2.32, 1.12, 0.14, 0.12, 3), darkTrimMat, 0, 2.22, frontGlassZ, -0.07, 0, 0);
    addPart(getRoundedBox(2.18, 0.96, 0.12, 0.1, 3), busGlassMat, 0, 2.2, frontGlassZ + 0.03, -0.07, 0, 0);
    if (isTrolley || isSchool || isTram) {
      addPart(getRoundedBox(0.07, 0.98, 0.14, 0.02, 2), darkTrimMat, 0, 2.2, frontGlassZ + 0.05, -0.07, 0, 0);
    }
    addPart(getRoundedBox(0.68, 0.04, 0.06, 0.015, 2), darkTrimMat, -0.52, 1.74, frontGlassZ + 0.09, 0, 0, 0.12);
    addPart(getRoundedBox(0.68, 0.04, 0.06, 0.015, 2), darkTrimMat, 0.52, 1.74, frontGlassZ + 0.09, 0, 0, 0.12);

    // Recessed Electronic LED Route Destination Board above front windshield, boarding side & rear (with real route number!)
    const fallbackRouteId = isTram
      ? 'tram_t1'
      : isTrolley
      ? 'trolley_4'
      : 'bus_12';
    const activeRouteId = transitRouteId || fallbackRouteId;
    const routeMat = isSchool
      ? getServiceLiveryMaterial('bus_route_school')
      : getTransitWideRouteBoardMaterial(activeRouteId);
    const rearBadgeMat = isSchool
      ? routeMat
      : getTransitRearBadgeMaterial(activeRouteId);

    addPart(getRoundedBox(1.86, 0.36, 0.14, 0.05, 2), darkTrimMat, 0, 2.8, frontGlassZ);
    const routeBoardGeo = cachedGeo('bus_front_route_board_plane_v2', () =>
      new THREE.PlaneGeometry(1.74, 0.3)
    );
    const frontRouteMesh = addPart(routeBoardGeo, routeMat, 0, 2.8, frontGlassZ + 0.08);
    // Side Boarding Electronic Route Board (above front right door)
    const sideRouteMesh = addPart(
      routeBoardGeo,
      routeMat,
      isTram ? 1.25 : 1.275,
      2.52,
      2.64,
      0,
      Math.PI / 2,
      0
    );
    // Large High-Contrast Rear Electronic Route Number Badge on ALL buses, trolleybuses & trams!
    addPart(getRoundedBox(0.92, 0.38, 0.12, 0.04, 2), darkTrimMat, 0, 2.78, rearGlassZ - 0.02);
    const rearRouteGeo = cachedGeo('bus_rear_route_badge_plane_v2', () =>
      new THREE.PlaneGeometry(0.82, 0.32)
    );
    const rearRouteMesh = addPart(
      rearRouteGeo,
      rearBadgeMat,
      0,
      2.78,
      rearGlassZ - 0.085,
      0,
      Math.PI,
      0
    );
    if (!isSchool) {
      wideRouteMeshes.push(frontRouteMesh, sideRouteMesh);
      rearRouteMeshes.push(rearRouteMesh);
    }

    if (isTram) {
      // Iconic Center Tram Cyclops Headlight + Roof Rheostat / HVAC Box ahead of collector poles!
      addPart(getCyl(0.19, 0.21, 0.14, 16), chromeMat, 0, 1.06, 4.68, Math.PI / 2, 0, 0);
      addPart(getSphere(0.16, 14, 10, 1.0, 1.0, 0.5), hlMat, 0, 1.06, 4.74);
      addPart(getRoundedBox(1.42, 0.2, 1.85, 0.08, 3), upperMat, 0, 3.06, 2.35);
      addPart(getRoundedBox(1.26, 0.07, 1.65, 0.03, 2), darkTrimMat, 0, 3.16, 2.35);
    }

    // Rear Flush Framed Panoramic Glass Window + Engine Louvers
    addPart(getRoundedBox(2.22, 0.78, 0.14, 0.1, 3), darkTrimMat, 0, 2.24, rearGlassZ, 0.06, 0, 0);
    addPart(getRoundedBox(2.06, 0.64, 0.14, 0.08, 3), busGlassMat, 0, 2.24, rearGlassZ - 0.02, 0.06, 0, 0);
    if (!isTram) {
      addPart(getRoundedBox(1.85, 0.42, 0.12, 0.04, 2), carbonMat, 0, 1.22, -4.56);
    }

    if (isSchool) {
      addPart(getSphere(0.96, 20, 14, 1.2, 0.68, 0.98), lowerMat, 0, 1.04, 4.92);
      addPart(getRoundedBox(1.48, 0.52, 0.14, 0.06, 3), chromeMat, 0, 0.98, 5.76);
      addPart(getRoundedBox(2.56, 0.12, 9.0, 0.04, 2), darkTrimMat, 0, 1.45, 0);
      addPart(getSphere(0.18, 12, 10, 1.1, 0.8, 0.5), tlMat, -0.85, 2.84, 4.52);
      addPart(getSphere(0.18, 12, 10, 1.1, 0.8, 0.5), tlMat, 0.85, 2.84, 4.52);
    } else if (!hasOverheadPoles) {
      // City Bus Roof Air-Conditioning Pod
      addPart(getRoundedBox(1.55, 0.22, 2.6, 0.09, 3), upperMat, 0, 3.08, -0.4);
      addPart(getRoundedBox(1.4, 0.08, 2.3, 0.03, 2), darkTrimMat, 0, 3.16, -0.4);
    }

    if (hasOverheadPoles) {
      // Trolleybus & City Tram Roof Dielectric Base, Tension Springs & Dual Current-Collector Poles ("Рожки к проводам"!)
      addPart(getRoundedBox(1.38, 0.2, 1.48, 0.08, 3), darkTrimMat, 0, 3.06, 0.1);
      // Ceramic high-voltage roof insulators
      for (const ix of [-0.48, 0.48]) {
        for (const iz of [-0.42, 0.52]) {
          addPart(getCyl(0.06, 0.075, 0.12, 10), upperMat, ix, 3.18, iz);
        }
      }
      addPart(getCyl(0.08, 0.08, 0.45, 10), chromeMat, -0.36, 3.16, -0.1, 0, 0, Math.PI / 2);
      addPart(getCyl(0.08, 0.08, 0.45, 10), chromeMat, 0.36, 3.16, -0.1, 0, 0, Math.PI / 2);
      const poleGeo = getCyl(0.04, 0.055, 4.2, 8);
      addPart(poleGeo, isTram ? lowerMat : chromeMat, -0.36, 3.95, -1.55, -1.12, 0, 0);
      addPart(poleGeo, isTram ? lowerMat : chromeMat, 0.36, 3.95, -1.55, -1.12, 0, 0);
      //Retriever tension cords from rear bumper reel up toward collector tips
      addPart(getCyl(0.012, 0.012, 3.65, 6), darkTrimMat, -0.36, 3.15, -3.95, 0.28, 0, 0);
      addPart(getCyl(0.012, 0.012, 3.65, 6), darkTrimMat, 0.36, 3.15, -3.95, 0.28, 0, 0);
      const shoeGeo = getRoundedBox(0.16, 0.18, 0.34, 0.05, 2);
      addPart(shoeGeo, neonMat, -0.36, 4.82, -3.45);
      addPart(shoeGeo, neonMat, 0.36, 4.82, -3.45);
    }

    addChassisUnderbodyPan(2.3, isSchool ? 9.6 : 8.7, 0.36, isSchool ? 0.45 : 0);
    addSideMirrors(isTram ? 1.25 : 1.28, 2.06, isTram ? 4.44 : 4.35);
    if (!isTram) {
      addLicensePlates(-4.62, isSchool ? 5.82 : 4.62, 0.68);
    }
    addRoundedHeadlightsAndTaillights(
      isSchool ? 5.72 : isTram ? 4.66 : 4.56,
      isTram ? -4.66 : -4.56,
      0.92,
      1.12,
      0.9
    );

    if (!isTram) {
      makeWheel(-1.26, 2.95, true, 1.12);
      makeWheel(1.26, 2.95, true, 1.12);
      makeWheel(-1.26, -1.85, false, 1.12);
      makeWheel(1.26, -1.85, false, 1.12);
      makeWheel(-1.26, -3.15, false, 1.12);
      makeWheel(1.26, -3.15, false, 1.12);
    }
  } else if (chassisId === 'fire_truck') {
    /* ==================== 2. ROSENBAUER PANTHER / SCANIA AERODYNAMIC FIRE ENGINE ==================== */
    collisionHalfWidth = 1.28;
    collisionHalfLength = 3.65;
    roofHeight = 2.95;

    const fireRedMat = cachedMat('shared_fire_red_pbr', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        metalness: 0.46,
        roughness: 0.22,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.85,
      })
    );
    const whiteStripeMat = cachedMat('shared_white_stripe', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xd4dde8,
        metalness: 0.22,
        roughness: 0.28,
        clearcoat: 0.72,
        clearcoatRoughness: 0.16,
        envMapIntensity: 0.78,
      })
    );

    // 1. Sculpted 3D Lofted Aerodynamic Crew Cab (+Z front), Open Crew Interior, 2 Firefighters & Clear Windshield!
    addPart(getLoftedCarBodyGeo(CAR_PROFILES.fire_cab), fireRedMat, 0, 0.02, 2.05);
    addPart(getCarRoofAndPillarsGeo(CAR_PROFILES.fire_cab), fireRedMat, 0, 0.02, 2.05);
    addPart(getRoundedBox(2.04, 0.54, 2.16, 0.1, 3), cockpitLeatherMat, 0, 1.01, 2.08);
    addPart(getRoundedBox(2.04, 0.88, 0.18, 0.05, 2), cockpitLeatherMat, 0, 1.62, 1.06);
    addPart(getRoundedBox(1.98, 0.24, 0.46, 0.06, 2), cockpitLeatherMat, 0, 1.34, 2.96);
    for (const fx of [-0.54, 0.54]) {
      addPart(
        getRoundedBox(0.46, 0.62, 0.15, 0.04, 2),
        seatBolsterMat,
        fx,
        1.58,
        2.12,
        -0.14,
        0,
        0
      );
    }
    addPart(getCyl(0.036, 0.044, 0.28, 8), darkTrimMat, -0.54, 1.45, 2.84, 0.65, 0, 0);
    addPart(getTorus(0.17, 0.025, 8, 18), darkTrimMat, -0.54, 1.56, 2.74, 0.95, 0, 0);
    addPart(
      getCachedEmergencyCrewGeo('fire_truck', colorSeed),
      getSharedCabinOccupantMaterial(),
      0,
      0,
      0
    );
    addPart(getCurvedGlassCanopyGeo(CAR_PROFILES.fire_cab), glassMat, 0, 0.02, 2.05);

    // 2. Streamlined Rounded Rear Pump & Rescue Compartments (-Z rear) + Dark Anthracite Chassis Skirt
    addPart(getRoundedBox(2.38, 1.68, 4.45, 0.36, 4), fireRedMat, 0, 1.26, -1.25);
    addPart(getRoundedBox(2.42, 0.26, 6.6, 0.08, 3), darkTrimMat, 0, 0.52, 0.05);

    // High-Resolution "FIRE RESCUE • 112" Reflective Livery Band on Both Sides
    const fireLiveryMat = getServiceLiveryMaterial('fire_side_livery');
    const fireSidePlane = cachedGeo('fire_side_livery_plane', () =>
      new THREE.PlaneGeometry(4.3, 0.36)
    );
    addPart(fireSidePlane, fireLiveryMat, 1.21, 0.94, -1.2, 0, Math.PI / 2, 0);
    addPart(fireSidePlane, fireLiveryMat, -1.21, 0.94, -1.2, 0, -Math.PI / 2, 0);
    addPart(getRoundedBox(2.43, 0.18, 6.65, 0.06, 3), whiteStripeMat, 0, 0.94, 0.05);

    // 3. Recessed Corrugated Brushed-Aluminum Roll-Up Equipment Shutters (with realistic slat texture!)
    const shutterMat = getServiceLiveryMaterial('fire_shutter_bay');
    for (const zBay of [-0.25, -1.55, -2.75]) {
      addPart(getRoundedBox(2.42, 0.86, 1.02, 0.08, 3), shutterMat, 0, 1.44, zBay);
      addPart(getRoundedBox(2.45, 0.05, 0.88, 0.02, 2), chromeMat, 0, 1.02, zBay);
    }

    // 4. Heavy Chrome Front Bull-Grille, Bumper, Twin Roof Air-Horns & Pressurized Water Monitor Cannon
    addPart(getRoundedBox(1.52, 0.56, 0.16, 0.07, 3), chromeMat, 0, 0.88, 3.55);
    addPart(getRoundedBox(1.38, 0.44, 0.18, 0.05, 3), carbonMat, 0, 0.88, 3.56);
    addPart(getRoundedBox(2.46, 0.34, 0.44, 0.15, 3), chromeMat, 0, 0.52, 3.48);
    // Twin Chrome Pneumatic Roof Trumpets (Air Horns)
    addPart(getCyl(0.06, 0.025, 0.55, 10), chromeMat, -0.78, 2.26, 2.75, Math.PI / 2, 0, 0);
    addPart(getCyl(0.06, 0.025, 0.55, 10), chromeMat, 0.78, 2.26, 2.75, Math.PI / 2, 0, 0);

    // 5. Rotating Hydraulic Turntable + 2-Section Aerial Rescue Truss Ladder
    addPart(getCyl(0.58, 0.68, 0.22, 20), darkTrimMat, 0, 2.16, -1.85);
    addPart(getRoundedBox(0.12, 0.22, 5.7, 0.05, 2), chromeMat, -0.34, 2.48, -0.05, 0.07, 0, 0);
    addPart(getRoundedBox(0.12, 0.22, 5.7, 0.05, 2), chromeMat, 0.34, 2.48, -0.05, 0.07, 0, 0);
    for (let r = -2.4; r <= 2.4; r += 0.6) {
      addPart(
        getCyl(0.03, 0.03, 0.68, 8),
        silverRimMat,
        0,
        2.48 - r * 0.07,
        -0.05 + r,
        0,
        0,
        Math.PI / 2
      );
    }

    // 6. HYPER-REALISTIC MULTI-LAYER POLYCARBONATE 3D FIRE ENGINE LIGHTBAR + GRILLE & REAR STROBES!
    addRealisticEmergencyLightbar(2.3, 2.48, 1.25, 0.88, 3.63, 2.18, -3.38);

    addChassisUnderbodyPan(2.26, 6.65, 0.36, 0.05);
    addDoorsAndSideDetails(1.18, 1.25);
    addSideMirrors(1.2, 1.68, 2.95);
    addLicensePlates(-3.52, 3.68, 0.58);
    addRoundedHeadlightsAndTaillights(3.52, -3.48, 0.82, 0.92, 0.86);

    makeWheel(-1.22, 2.15, true, 1.12);
    makeWheel(1.22, 2.15, true, 1.12);
    makeWheel(-1.22, -1.35, false, 1.12);
    makeWheel(1.22, -1.35, false, 1.12);
    makeWheel(-1.22, -2.6, false, 1.12);
    makeWheel(1.22, -2.6, false, 1.12);
  } else if (chassisId === 'ambulance') {
    /* ==================== 3. DUBAI / MERCEDES-SPRINTER AERODYNAMIC SUPER-AMBULANCE ==================== */
    collisionHalfWidth = 1.15;
    collisionHalfLength = 2.65;
    roofHeight = 2.42;

    const ambWhiteMat = cachedMat('shared_amb_white_pbr', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xd4dde8,
        metalness: 0.24,
        roughness: 0.24,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.82,
      })
    );
    const ambRedMat = cachedMat('shared_amb_red_std', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xef4444,
        metalness: 0.4,
        roughness: 0.16,
        clearcoat: 0.95,
      })
    );

    // 1. Seamless 3D Lofted Aerodynamic Ambulance Body, Open Paramedic Front Cab, 2 Paramedics & Clear Windshield!
    addPart(getLoftedCarBodyGeo(CAR_PROFILES.ambulance_aero), ambWhiteMat, 0, 0, 0);
    addPart(getCarRoofAndPillarsGeo(CAR_PROFILES.ambulance_aero), ambWhiteMat, 0, 0, 0);
    addPart(getRoundedBox(1.9, 0.46, 1.25, 0.08, 2), cockpitLeatherMat, 0, 0.92, 1.08);
    addPart(getRoundedBox(1.84, 0.22, 0.36, 0.05, 2), cockpitLeatherMat, 0, 1.18, 1.42);
    for (const ax of [-0.45, 0.45]) {
      addPart(
        getRoundedBox(0.41, 0.54, 0.12, 0.035, 2),
        seatBolsterMat,
        ax,
        1.38,
        0.91,
        -0.1,
        0,
        0
      );
    }
    addPart(getTorus(0.145, 0.022, 8, 16), darkTrimMat, -0.45, 1.38, 1.34, 0.55, 0, 0);
    addPart(
      getCachedEmergencyCrewGeo('ambulance', colorSeed),
      getSharedCabinOccupantMaterial(),
      0,
      0,
      0
    );
    addPart(getCurvedGlassCanopyGeo(CAR_PROFILES.ambulance_aero), glassMat, 0, 0, 0);

    // 2. Sculpted Rounded Upper Paramedic Module & Framed Tinted Side Medical Windows
    addPart(getRoundedBox(2.14, 1.48, 3.25, 0.36, 4), ambWhiteMat, 0, 1.44, -0.78);
    // Framed Paramedic Privacy Window with Frosted Lower Medical Band
    addPart(getRoundedBox(2.18, 0.64, 1.52, 0.14, 3), darkTrimMat, 0, 1.68, -0.42);
    addPart(getRoundedBox(2.2, 0.54, 1.42, 0.12, 3), glassMat, 0, 1.68, -0.42);
    addPart(getRoundedBox(2.21, 0.16, 1.4, 0.04, 2), ambWhiteMat, 0, 1.54, -0.42);
    // Rear Twin Paramedic Doors Glass & Central Door Seal
    addPart(getRoundedBox(1.68, 0.62, 0.12, 0.12, 3), darkTrimMat, 0, 1.66, -2.37);
    addPart(getRoundedBox(1.56, 0.52, 0.13, 0.1, 3), glassMat, 0, 1.66, -2.38);
    addPart(getRoundedBox(0.06, 1.32, 0.14, 0.02, 2), darkTrimMat, 0, 1.44, -2.39);

    // 3. High-Resolution "AMBULANCE • 103" Battenburg Paramedic Livery + 3D Red Cross Emblems
    const ambLiveryMat = getServiceLiveryMaterial('ambulance_side_livery');
    const ambSidePlane = cachedGeo('ambulance_side_livery_plane', () =>
      new THREE.PlaneGeometry(3.15, 0.46)
    );
    addPart(ambSidePlane, ambLiveryMat, 1.085, 0.98, -0.72, 0, Math.PI / 2, 0);
    addPart(ambSidePlane, ambLiveryMat, -1.085, 0.98, -0.72, 0, -Math.PI / 2, 0);
    addPart(getRoundedBox(2.2, 0.22, 4.75, 0.08, 3), ambRedMat, 0, 0.96, -0.05);
    addPart(getRoundedBox(2.21, 0.08, 4.65, 0.03, 2), blueBeaconMat, 0, 0.8, -0.05);
    // 3D Red Cross on Both Sides & Roof
    addPart(getRoundedBox(2.22, 0.52, 0.16, 0.04, 2), ambRedMat, 0, 1.68, -1.68);
    addPart(getRoundedBox(2.22, 0.16, 0.52, 0.04, 2), ambRedMat, 0, 1.68, -1.68);
    addPart(getRoundedBox(0.75, 0.05, 0.22, 0.02, 2), ambRedMat, 0, 2.2, -0.85);
    addPart(getRoundedBox(0.22, 0.05, 0.75, 0.02, 2), ambRedMat, 0, 2.2, -0.85);

    // 4. Front Chrome Grille + Bullbar + HYPER-REALISTIC 3D POLYCARBONATE AMBULANCE LIGHTBAR!
    addPart(getRoundedBox(1.16, 0.42, 0.14, 0.06, 3), chromeMat, 0, 0.74, 2.52);
    addPart(getRoundedBox(1.06, 0.34, 0.16, 0.05, 3), carbonMat, 0, 0.74, 2.53);
    addRealisticEmergencyLightbar(2.23, 0.68, 1.12, 0.74, 2.6, 2.2, -2.28);

    addChassisUnderbodyPan(2.04, 4.85, 0.34, 0);
    addDoorsAndSideDetails(1.06, 1.12);
    addSideMirrors(1.08, 1.36, 1.42);
    addLicensePlates(-2.46, 2.58, 0.56);
    addRoundedHeadlightsAndTaillights(2.48, -2.42, 0.78, 0.88, 0.76);

    makeWheel(-1.08, 1.62, true, 1.05);
    makeWheel(1.08, 1.62, true, 1.05);
    makeWheel(-1.08, -1.52, false, 1.05);
    makeWheel(1.08, -1.52, false, 1.05);
  } else if (chassisId === 'gazelle_marshrutka') {
    /* ==================== 3B. GAZELLE NEXT / CITY SHUTTLE MINIBUS (МАРШРУТКА ГАЗЕЛЬ) ==================== */
    collisionHalfWidth = 1.08;
    collisionHalfLength = 2.86;
    roofHeight = 2.42;

    const gazelleGlassMat = cachedMat('shared_bus_panoramic_glass_v2', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x0c1e35,
        emissive: 0x163854,
        emissiveIntensity: 0.10,
        metalness: 0.14,
        roughness: 0.08,
        clearcoat: 0.82,
        clearcoatRoughness: 0.10,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        envMapIntensity: 1.02,
      })
    );
    const gazelleCabinGlowMat = cachedMat('shared_gazelle_interior_glow', () =>
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0xebd07d,
        emissiveIntensity: 0.34,
        roughness: 0.72,
      })
    );
    const shuttleStripeMat = cachedMat('shared_gazelle_amber_stripe', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xf59e0b,
        metalness: 0.32,
        roughness: 0.18,
        clearcoat: 0.95,
      })
    );
    const whiteCapMat = cachedMat('shared_gazelle_high_roof_v2', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xd4dce6,
        metalness: 0.10,
        roughness: 0.44,
        clearcoat: 0.34,
        clearcoatRoughness: 0.32,
        envMapIntensity: 0.48,
      })
    );

    // 1. Sloped GAZelle Next Engine Hood (+Z) + Lower Passenger Van Body (-Z..+Z) + High Fiberglass Shuttle Roof
    addPart(getRoundedBox(2.04, 0.92, 4.55, 0.22, 4), bodyMat, 0, 0.88, -0.45);
    addPart(getRoundedBox(1.96, 0.72, 1.15, 0.22, 4), bodyMat, 0, 0.82, 2.18, 0.16, 0, 0);
    // Amber/Gold Municipal Shuttle Beltline Stripe + Anthracite Lower Rub-Rail Skirt
    addPart(getRoundedBox(2.08, 0.14, 4.46, 0.04, 2), shuttleStripeMat, 0, 1.16, -0.44);
    addPart(getRoundedBox(2.07, 0.22, 5.38, 0.06, 2), darkTrimMat, 0, 0.48, -0.02);
    // High Fiberglass Shuttle Roof Crown + Roof Ventilation Hatch
    addPart(getRoundedBox(1.98, 0.38, 4.42, 0.18, 4), whiteCapMat, 0, 2.18, -0.45);
    addPart(getRoundedBox(0.76, 0.08, 0.76, 0.03, 2), darkTrimMat, 0, 2.4, -0.55);

    // Front GAZelle Radiator Grille, Chrome Emblem & Rugged Front/Rear Bumpers
    addPart(getRoundedBox(2.1, 0.32, 0.34, 0.12, 3), darkTrimMat, 0, 0.52, 2.68);
    addPart(getRoundedBox(2.1, 0.3, 0.32, 0.12, 3), darkTrimMat, 0, 0.52, -2.72);
    addPart(getRoundedBox(1.24, 0.36, 0.14, 0.05, 3), darkTrimMat, 0, 0.84, 2.71);
    for (let g = -1; g <= 1; g++) {
      addPart(getRoundedBox(1.12, 0.035, 0.15, 0.01, 2), chromeMat, 0, 0.84 + g * 0.09, 2.72);
    }
    addPart(getSphere(0.075, 10, 8, 1.2, 0.9, 0.35), chromeMat, 0, 0.84, 2.79);

    // Wheel-Well Fender Flares
    const gazArch = getTorus(0.42, 0.055, 8, 18, Math.PI);
    for (const side of [-1, 1]) {
      addPart(gazArch, darkTrimMat, side * 1.01, 0.44, 1.84, 0, Math.PI / 2, 0);
      addPart(gazArch, darkTrimMat, side * 1.01, 0.44, -1.62, 0, Math.PI / 2, 0);
    }

    // 2. Warmly Illuminated Shuttle Interior, Seats, Steering Wheel & Passengers!
    addPart(getRoundedBox(0.88, 0.72, 3.85, 0.12, 2), gazelleCabinGlowMat, 0, 1.66, -0.35);
    addPart(getRoundedBox(1.88, 0.1, 4.2, 0.03, 2), darkTrimMat, 0, 1.28, -0.35);
    addPart(getTorus(0.16, 0.022, 8, 16), darkTrimMat, -0.48, 1.54, 1.78, 0.85, 0, 0);
    for (const rz of [0.32, -0.68, -1.68]) {
      addPart(getRoundedBox(0.46, 0.44, 0.38, 0.06, 2), darkTrimMat, -0.58, 1.52, rz - 0.08);
      if (rz < 0) {
        addPart(getRoundedBox(0.46, 0.44, 0.38, 0.06, 2), darkTrimMat, 0.58, 1.52, rz - 0.08);
      }
    }
    addPart(
      getCachedBusCabinCrewGeo('gazelle_marshrutka', colorSeed),
      getSharedCabinOccupantMaterial(),
      0,
      0,
      0
    );

    // 3. Sloped Panoramic Windshield, Side Shuttle Windows (with Форточки!), Right Sliding Door & Route Boards
    addPart(getRoundedBox(1.88, 0.82, 0.14, 0.1, 3), darkTrimMat, 0, 1.62, 1.88, -0.38, 0, 0);
    addPart(getRoundedBox(1.76, 0.72, 0.12, 0.08, 3), gazelleGlassMat, 0, 1.63, 1.91, -0.38, 0, 0);
    // Front & rear corner pillars
    addPart(getRoundedBox(2.02, 0.86, 0.36, 0.12, 3), whiteCapMat, 0, 1.68, 1.52);
    addPart(getRoundedBox(2.02, 0.86, 0.38, 0.12, 3), whiteCapMat, 0, 1.68, -2.48);

    const gazBaysZ = [1.18, 0.24, -0.78, -1.78];
    for (let b = 0; b < gazBaysZ.length; b++) {
      const bz = gazBaysZ[b];
      for (const side of [-1, 1]) {
        const sx = side * 1.01;
        const gx = side * 1.022;
        if (side === -1 && b === 1) {
          // Curb-side (player right when rotated PI) illuminated doorway step-well + animated sliding door!
          addPart(getRoundedBox(0.14, 1.38, 0.88, 0.02, 2), gazelleCabinGlowMat, sx + 0.14, 1.24, bz);
          addPart(getRoundedBox(0.24, 0.08, 0.92, 0.02, 2), darkTrimMat, sx + 0.1, 0.44, bz);
          gazelleSlidingDoorGroup = new THREE.Group();
          car.add(gazelleSlidingDoorGroup);
          const addDoorPart = (
            geo: THREE.BufferGeometry,
            mat: THREE.Material,
            px: number,
            py: number,
            pz: number
          ) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(px, py, pz);
            gazelleSlidingDoorGroup!.add(m);
          };
          addDoorPart(getRoundedBox(0.058, 1.48, 0.96, 0.03, 2), darkTrimMat, sx - 0.012, 1.32, bz);
          addDoorPart(getRoundedBox(0.052, 0.68, 0.82, 0.025, 2), gazelleGlassMat, gx - 0.014, 1.68, bz);
          addDoorPart(getRoundedBox(0.068, 0.12, 0.94, 0.02, 2), shuttleStripeMat, gx - 0.014, 1.16, bz);
          addDoorPart(getRoundedBox(0.068, 0.04, 0.2, 0.012, 2), chromeMat, gx - 0.022, 1.18, bz + 0.3);
        } else {
          addPart(getRoundedBox(0.05, 0.72, 0.9, 0.04, 2), darkTrimMat, sx, 1.68, bz);
          addPart(getRoundedBox(0.05, 0.46, 0.82, 0.025, 2), gazelleGlassMat, gx, 1.58, bz);
          addPart(getRoundedBox(0.05, 0.18, 0.82, 0.02, 2), gazelleGlassMat, gx, 1.92, bz);
          addPart(getRoundedBox(0.06, 0.035, 0.84, 0.01, 2), darkTrimMat, gx + side * 0.008, 1.82, bz);
        }
      }
      if (b < gazBaysZ.length - 1) {
        addPart(getRoundedBox(2.03, 0.78, 0.1, 0.025, 2), whiteCapMat, 0, 1.68, (bz + gazBaysZ[b + 1]) * 0.5);
      }
    }

    // Bright Electronic & Yellow Marshrutka Route Displays (Front Cap, Windshield, Both Sides & Rear!)
    const gazActiveRouteId = transitRouteId || 'marsh_7';
    const gazRouteMat = getTransitWideRouteBoardMaterial(gazActiveRouteId);
    const gazRearMat = getTransitRearBadgeMaterial(gazActiveRouteId);
    const gazRouteGeo = cachedGeo('gazelle_route_placard_plane_v2', () =>
      new THREE.PlaneGeometry(1.06, 0.24)
    );
    const gazRearBadgeGeo = cachedGeo('gazelle_rear_route_badge_v2', () =>
      new THREE.PlaneGeometry(0.68, 0.28)
    );
    addPart(getRoundedBox(1.14, 0.28, 0.09, 0.03, 2), darkTrimMat, 0, 2.21, 1.68);
    const gazCapBoard = addPart(gazRouteGeo, gazRouteMat, 0, 2.21, 1.735);
    const gazWindshieldBoard = addPart(gazRouteGeo, gazRouteMat, 0.36, 1.38, 2.05, -0.36, 0, 0);
    const gazSideBoardR = addPart(gazRouteGeo, gazRouteMat, -1.048, 2.08, 0.24, 0, -Math.PI / 2, 0);
    const gazSideBoardL = addPart(gazRouteGeo, gazRouteMat, 1.048, 2.08, 0.24, 0, Math.PI / 2, 0);
    addPart(getRoundedBox(0.76, 0.32, 0.09, 0.03, 2), darkTrimMat, 0, 2.18, -2.69);
    const gazRearBoard = addPart(gazRearBadgeGeo, gazRearMat, 0, 2.18, -2.742, 0, Math.PI, 0);
    wideRouteMeshes.push(gazCapBoard, gazWindshieldBoard, gazSideBoardR, gazSideBoardL);
    rearRouteMeshes.push(gazRearBoard);

    // Rear Twin Barn Doors with Glazed Windows & Central Seam
    addPart(getRoundedBox(1.66, 0.64, 0.12, 0.08, 3), darkTrimMat, 0, 1.68, -2.7);
    addPart(getRoundedBox(1.54, 0.54, 0.13, 0.06, 3), gazelleGlassMat, 0, 1.68, -2.72);
    addPart(getRoundedBox(0.055, 1.48, 0.14, 0.015, 2), darkTrimMat, 0, 1.38, -2.73);

    addChassisUnderbodyPan(1.88, 5.2, 0.34, 0);
    addSideMirrors(1.06, 1.48, 1.56);
    addLicensePlates(-2.82, 2.82, 0.52);
    addRoundedHeadlightsAndTaillights(2.74, -2.74, 0.74, 0.82, 0.78);

    makeWheel(-1.0, 1.84, true, 0.98);
    makeWheel(1.0, 1.84, true, 0.98);
    makeWheel(-1.02, -1.62, false, 1.0);
    makeWheel(1.02, -1.62, false, 1.0);
  } else if (chassisId === 'wedding_limo' || chassisId === 'mayor_limo') {
    /* ==================== 3C. 8.6-METER VIP STRETCH LIMOUSINE (WEDDING CELEBRATION & MAYOR GOVERNMENT LIMO) ==================== */
    const isWedding = chassisId === 'wedding_limo';
    collisionHalfWidth = 1.08;
    collisionHalfLength = 4.28;
    roofHeight = 1.52;

    const limoBodyMat = cachedMat(
      isWedding ? 'shared_wedding_limo_pearl_white' : 'shared_mayor_limo_obsidian_black',
      () =>
        new THREE.MeshPhysicalMaterial({
          color: isWedding ? 0xd4dde8 : 0x070a12,
          metalness: isWedding ? 0.22 : 0.56,
          roughness: isWedding ? 0.22 : 0.16,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
          envMapIntensity: 0.88,
        })
    );
    const limoGoldMat = cachedMat('shared_wedding_gold_24k', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xfacc15,
        emissive: 0x422006,
        emissiveIntensity: 0.18,
        metalness: 0.92,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    const rosePinkMat = cachedMat('shared_wedding_rose_pink', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xf43f5e,
        emissive: 0x4c0519,
        emissiveIntensity: 0.18,
        roughness: 0.35,
        clearcoat: 0.5,
      })
    );
    const ribbonSilkMat = cachedMat('shared_wedding_satin_ribbon', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xfda4af,
        emissive: 0x3f0d1c,
        emissiveIntensity: 0.14,
        roughness: 0.25,
        clearcoat: 0.8,
      })
    );
    const greeneryMat = cachedMat('shared_wedding_greenery', () =>
      new THREE.MeshStandardMaterial({
        color: 0x15803d,
        roughness: 0.55,
      })
    );

    // 1. Stately Extended 8.5m Stretch Limousine Lower Hull, Long Hood (+Z) & Executive Trunk (-Z)
    addChassisUnderbodyPan(2.0, 8.15, 0.32, 0);
    addPart(getRoundedBox(2.06, 0.68, 8.32, 0.22, 4), limoBodyMat, 0, 0.66, 0);
    // Chrome Executive Lower Rocker Spear & Beltline Moulding
    addPart(getRoundedBox(2.11, 0.055, 5.65, 0.02, 2), isWedding ? limoGoldMat : chromeMat, 0, 0.42, -0.05);
    addPart(getRoundedBox(2.1, 0.038, 8.18, 0.015, 2), isWedding ? limoGoldMat : chromeMat, 0, 0.96, 0);

    // Sculpted Front & Rear Wheel-Well Arches
    const limoArch = getTorus(0.43, 0.055, 10, 20, Math.PI);
    for (const side of [-1, 1]) {
      addPart(limoArch, limoBodyMat, side * 1.01, 0.44, 3.05, 0, Math.PI / 2, 0);
      addPart(limoArch, limoBodyMat, side * 1.01, 0.44, -2.95, 0, Math.PI / 2, 0);
    }

    // 2. Extended 4.9m Stretch VIP Passenger Cabin Greenhouse, Tinted Privacy Glass & Opera Pillars
    addPart(getRoundedBox(1.76, 0.52, 4.92, 0.18, 4), glassMat, 0, 1.2, -0.18);
    addPart(getRoundedBox(1.72, 0.09, 4.78, 0.04, 3), limoBodyMat, 0, 1.46, -0.18);
    // Subtle warm VIP champagne bar interior glow visible through tinted stretch windows
    const vipLoungeGlow = cachedMat('shared_limo_vip_lounge_glow', () =>
      new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        emissive: isWedding ? 0xfda4af : 0xfde68a,
        emissiveIntensity: 0.32,
        roughness: 0.6,
      })
    );
    addPart(getRoundedBox(1.18, 0.34, 4.1, 0.08, 2), vipLoungeGlow, 0, 1.15, -0.25);

    // Chauffeur & VIP Cabin Crew in Front Cockpit
    addPart(
      getCachedCarCabinCrewGeo({
        profileKey: 'bentley',
        isPolice: false,
        isTaxi: false,
        isTrackRacer: false,
        hasRearBench: false,
        seatX: 0.42,
        frontHeadY: 1.24,
        frontSeatZ: 1.62,
        wheelX: -0.42,
        wheelY: 1.04,
        wheelZ: 1.98,
        variantSeed: colorSeed,
      }),
      getSharedCabinOccupantMaterial(),
      0,
      0,
      0
    );

    // Sloped Front A-Pillars, Rear C-Pillars, 4 Chrome Door Handles & Opera Pillar Sconces per side
    for (const side of [-1, 1]) {
      for (const pz of [1.35, 0.15, -1.05, -2.25]) {
        addPart(getRoundedBox(0.07, 0.5, 0.12, 0.02, 2), darkTrimMat, side * 0.87, 1.2, pz);
        if (pz === 0.15 || pz === -1.05) {
          // Warm Opera Pillar Coach Lamps!
          addPart(getRoundedBox(0.085, 0.12, 0.04, 0.01, 2), litWindowMat, side * 0.88, 1.23, pz);
        }
      }
      for (const hz of [1.55, -2.05]) {
        addPart(
          getRoundedBox(0.035, 0.035, 0.18, 0.01, 2),
          isWedding ? limoGoldMat : chromeMat,
          side * 1.05,
          0.9,
          hz
        );
      }
    }

    // 3. Rolls-Royce / Maybach Stately Vertical-Slat Chrome Waterfall Grille + Crystal LED Headlights + Full-Width Tail Blade
    addPart(getRoundedBox(1.08, 0.46, 0.16, 0.05, 3), chromeMat, 0, 0.68, 4.14);
    for (let s = -4; s <= 4; s++) {
      addPart(getRoundedBox(0.022, 0.38, 0.17, 0.006, 1), chromeMat, s * 0.1, 0.68, 4.15);
    }
    for (const side of [-1, 1]) {
      addPart(getRoundedBox(0.36, 0.16, 0.14, 0.04, 3), darkTrimMat, side * 0.76, 0.74, 4.12);
      addPart(getRoundedBox(0.32, 0.11, 0.09, 0.025, 2), hlMat, side * 0.76, 0.74, 4.16);
      addPart(getSphere(0.06, 10, 8, 1.1, 0.8, 0.4), hlWarmMat, side * 0.76, 0.5, 4.15);
      // Dual Chrome Exhaust Tips
      addPart(getCyl(0.055, 0.055, 0.22, 12), chromeMat, side * 0.68, 0.38, -4.16, Math.PI / 2, 0, 0);
    }
    addPart(getRoundedBox(1.76, 0.12, 0.14, 0.03, 3), darkTrimMat, 0, 0.78, -4.14);
    addPart(getRoundedBox(1.68, 0.055, 0.1, 0.02, 2), tlMat, 0, 0.78, -4.17);

    if (isWedding) {
      // FESTIVE WEDDING DECOR: Lush Rose/White Floral Cushion + Twin Interlocked 3D Gold Wedding Rings + Satin Hood Ribbons!
      addPart(getSphere(0.34, 14, 10, 1.35, 0.32, 1.15), greeneryMat, 0, 1.52, 0.45);
      const flowerOffsets: Array<[number, number, boolean]> = [
        [-0.24, 0.45, true],
        [0.24, 0.45, true],
        [0, 0.68, false],
        [0, 0.22, false],
        [-0.14, 0.6, false],
        [0.14, 0.3, true],
      ];
      for (const [fx, fz, isPink] of flowerOffsets) {
        addPart(
          getSphere(0.085, 10, 8),
          isPink ? rosePinkMat : limoBodyMat,
          fx,
          1.56,
          fz
        );
      }
      // Twin Interlocked 24K Gold Wedding Rings crowning the limousine roof!
      const ringGeo = getTorus(0.2, 0.03, 12, 28);
      addPart(ringGeo, limoGoldMat, -0.1, 1.74, 0.45, 0.12, 0.38, -0.18);
      addPart(ringGeo, limoGoldMat, 0.1, 1.74, 0.45, -0.12, -0.38, 0.18);

      // Satin Wedding V-Ribbons stretching across the long white hood + Floral Grille Bouquet!
      addPart(getSphere(0.14, 12, 10, 1.2, 0.9, 0.8), rosePinkMat, 0, 0.92, 4.14);
      addPart(getSphere(0.09, 10, 8), limoGoldMat, 0, 0.95, 4.18);
      for (const side of [-1, 1]) {
        addPart(
          getRoundedBox(0.085, 0.018, 1.98, 0.008, 2),
          ribbonSilkMat,
          side * 0.42,
          0.99,
          3.2,
          -0.04,
          side * 0.41,
          0
        );
        addPart(
          getRoundedBox(0.04, 0.02, 1.96, 0.006, 2),
          limoGoldMat,
          side * 0.42,
          0.996,
          3.2,
          -0.04,
          side * 0.41,
          0
        );
        // Mirror floral boutonnieres
        addPart(getSphere(0.06, 8, 8), rosePinkMat, side * 0.98, 1.06, 1.92);
      }
    } else {
      // MAYOR GOVERNMENT PRESIDENTIAL LIMO: Fender Flagstaffs with Waving Flags + Discreet Red/Blue FSO Strobes!
      hasEmergencySiren = true;
      const flagWhite = cachedMat('shared_flag_white', () => new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      const flagBlue = cachedMat('shared_flag_blue', () => new THREE.MeshBasicMaterial({ color: 0x2563eb }));
      const flagRed = cachedMat('shared_flag_red', () => new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
      for (const side of [-1, 1]) {
        const fx = side * 0.88;
        const fz = 3.92;
        addPart(getCyl(0.012, 0.015, 0.34, 8), chromeMat, fx, 1.12, fz);
        addPart(getSphere(0.022, 8, 8), limoGoldMat, fx, 1.3, fz);
        addPart(getRoundedBox(0.016, 0.036, 0.16, 0.005, 1), flagWhite, fx, 1.24, fz - 0.09);
        addPart(getRoundedBox(0.016, 0.036, 0.16, 0.005, 1), flagBlue, fx, 1.204, fz - 0.09);
        addPart(getRoundedBox(0.016, 0.036, 0.16, 0.005, 1), flagRed, fx, 1.168, fz - 0.09);
      }
      // Discreet Radiator Grille & Windshield Visor Red/Blue Strobes + Magnetic Roof Blue Beacon
      addPart(getRoundedBox(0.16, 0.06, 0.06, 0.02, 2), sirenRedMat, -0.26, 0.68, 4.22);
      addPart(getRoundedBox(0.16, 0.06, 0.06, 0.02, 2), sirenBlueMat, 0.26, 0.68, 4.22);
      addPart(getRoundedBox(0.22, 0.045, 0.06, 0.015, 2), sirenRedMat, -0.32, 1.38, 2.28);
      addPart(getRoundedBox(0.22, 0.045, 0.06, 0.015, 2), sirenBlueMat, 0.32, 1.38, 2.28);
      addPart(getCyl(0.085, 0.095, 0.12, 14), sirenBlueMat, 0.36, 1.55, 1.1);
      addPart(getCyl(0.098, 0.105, 0.14, 14), polyDomeBlueMat, 0.36, 1.55, 1.1);
    }

    addSideMirrors(1.02, 1.06, 1.98);
    addLicensePlates(-4.22, 4.22, 0.5);

    makeWheel(-1.04, 3.05, true, 1.02);
    makeWheel(1.04, 3.05, true, 1.02);
    makeWheel(-1.04, -2.95, false, 1.02);
    makeWheel(1.04, -2.95, false, 1.02);
  } else if (chassisId === 'cyber_moto') {
    /* ==================== 4. AERODYNAMIC SUPERBIKE + DENSE ARTICULATED HUMAN MOTORCYCLIST (ZERO VOIDS!) ==================== */
    collisionHalfWidth = 0.62;
    collisionHalfLength = 1.38;
    roofHeight = 1.62;

    // 1. Sculpted Knee-Recessed Superbike Fairing, Fuel Tank, Tail Cowl & Aerodynamic Bellypan
    //    (Narrow mid-waist half-width <= 0.167m at rider knees/thighs so legs NEVER intersect bodywork!)
    addPart(getSphere(0.34, 18, 14, 0.49, 0.76, 1.95), bodyMat, 0, 0.74, 0.04);
    // Forward wide radiator side-fairing cowl (ahead of rider knees at z = +0.56)
    addPart(getSphere(0.31, 16, 12, 0.7, 0.74, 1.2), bodyMat, 0, 0.79, 0.56, 0.12, 0, 0);
    // Sculpted Fuel Tank: wide front crown (z = +0.35) tapering into narrow knee-recess rear (z = +0.09)
    addPart(getSphere(0.255, 16, 12, 0.76, 0.62, 1.02), bodyMat, 0, 0.96, 0.35, 0.16, 0, 0);
    addPart(getSphere(0.235, 16, 12, 0.68, 0.6, 1.12), bodyMat, 0, 0.925, 0.09, 0.1, 0, 0);
    // CNC Aluminum Fuel Filler Cap
    addPart(getCyl(0.048, 0.052, 0.016, 14), chromeMat, 0, 1.115, 0.35, 0.14, 0, 0);
    // Recessed Rubberized Tank Knee-Grip Pads (outer face at x = ±0.177m)
    for (const side of [-1, 1]) {
      addPart(
        getSphere(0.095, 14, 10, 0.14, 0.65, 1.65),
        darkTrimMat,
        side * 0.164,
        0.895,
        0.13,
        0.12,
        side * 0.08,
        0
      );
    }
    // Compact Carbon Under-Seat Subframe Tray (half-width = 0.155m)
    addPart(getRoundedBox(0.31, 0.2, 0.54, 0.05, 3), carbonMat, 0, 0.74, -0.06);
    // Front Aerodynamic Nose Cone & Tinted Bubble Racing Windscreen
    addPart(getSphere(0.32, 18, 14, 0.75, 0.72, 1.42), bodyMat, 0, 0.9, 0.82, 0.28, 0, 0);
    addPart(getSphere(0.28, 16, 12, 0.74, 0.52, 1.18), glassMat, 0, 1.12, 0.74, 0.38, 0, 0);
    // Panigale-style Front Carbon Downforce Biplane Winglets + Flush Bellypan Neon Blades
    for (const side of [-1, 1]) {
      addPart(
        getRoundedBox(0.16, 0.032, 0.24, 0.012, 2),
        carbonMat,
        side * 0.255,
        0.86,
        0.78,
        0.18,
        0,
        -side * 0.22
      );
      addPart(
        getRoundedBox(0.022, 0.038, 0.86, 0.01, 2),
        neonMat,
        side * 0.172,
        0.54,
        0.22,
        0.06,
        0,
        0
      );
    }

    // 2. TWIN-SPAR ALUMINUM CHASSIS FRAME & COMPACT 4-CYLINDER ENGINE BLOCK (outer face <= 0.196m)
    for (const side of [-1, 1]) {
      addPart(
        getRoundedBox(0.056, 0.155, 0.68, 0.022, 2),
        chromeMat,
        side * 0.152,
        0.72,
        0.14,
        0.48,
        0,
        -side * 0.06
      );
    }
    addPart(getRoundedBox(0.31, 0.28, 0.44, 0.05, 3), darkTrimMat, 0, 0.58, 0.12);
    addPart(getRoundedBox(0.28, 0.12, 0.38, 0.04, 2), darkTrimMat, 0, 0.42, 0.08);
    // Right-Side Gold Racing Clutch Cover & Left-Side Stator Cover (tucked cleanly inside calf corridor)
    addPart(getCyl(0.088, 0.088, 0.052, 16), goldMat, 0.17, 0.54, 0.05, 0, 0, Math.PI / 2);
    addPart(getCyl(0.08, 0.08, 0.046, 16), chromeMat, -0.17, 0.54, 0.06, 0, 0, Math.PI / 2);
    // Curved Aluminum Racing Radiator behind Front Wheel
    addPart(getRoundedBox(0.31, 0.26, 0.06, 0.02, 2), chromeMat, 0, 0.64, 0.66, -0.25, 0, 0);
    // Silicone Coolant Hose connecting Radiator to Engine
    addPart(getCyl(0.015, 0.015, 0.24, 8), neonMat, -0.14, 0.62, 0.42, 0.65, 0, 0);

    // 4-into-2-into-1 Titanium Exhaust Header Pipes curving out from Cylinder Head
    for (let i = 0; i < 4; i++) {
      const hx = (i - 1.5) * 0.062;
      addPart(
        getCyl(0.018, 0.018, 0.32, 8),
        chromeMat,
        hx,
        0.52,
        0.35,
        0.58,
        0,
        hx * 0.3
      );
    }

    // 3. OHLINS GOLD FRONT FORKS, FRONT FENDER & DUAL FLOATING BRAKE DISCS
    const forkGeo = getCyl(0.042, 0.042, 0.88, 12);
    addPart(forkGeo, goldMat, -0.15, 0.65, 0.88, -0.35, 0, 0);
    addPart(forkGeo, goldMat, 0.15, 0.65, 0.88, -0.35, 0, 0);
    addPart(getSphere(0.24, 16, 12, 0.64, 0.36, 1.45), carbonMat, 0, 0.68, 0.98, -0.22, 0, 0);
    for (const side of [-1, 1]) {
      addPart(getCyl(0.19, 0.19, 0.012, 18), chromeMat, side * 0.095, 0.44, 0.98, 0, 0, Math.PI / 2);
      addPart(getCyl(0.12, 0.12, 0.015, 12), goldMat, side * 0.096, 0.44, 0.98, 0, 0, Math.PI / 2);
      addPart(
        getRoundedBox(0.045, 0.1, 0.06, 0.014, 2),
        redCaliperMat,
        side * 0.11,
        0.47,
        1.1,
        -0.35,
        0,
        0
      );
    }

    // Triple-Clamp Steering Yoke & Glowing Full-Color TFT Race Dash
    addPart(getRoundedBox(0.34, 0.05, 0.14, 0.02, 2), chromeMat, 0, 0.96, 0.64, -0.3, 0, 0);
    addPart(getRoundedBox(0.16, 0.08, 0.03, 0.01, 2), darkTrimMat, 0, 1.02, 0.69, -0.55, 0, 0);
    addPart(getRoundedBox(0.13, 0.06, 0.032, 0.008, 2), neonMat, 0, 1.022, 0.688, -0.55, 0, 0);

    // Clip-On Handlebars, Rubber Racing Grips, Bar-End Weights & Front Levers
    for (const side of [-1, 1]) {
      addPart(
        getCyl(0.018, 0.018, 0.16, 10),
        chromeMat,
        side * 0.15,
        0.975,
        0.62,
        0.15,
        -side * 0.28,
        Math.PI / 2 - side * 0.18
      );
      addPart(
        getCyl(0.024, 0.024, 0.13, 12),
        darkTrimMat,
        side * 0.215,
        0.965,
        0.6,
        0.15,
        -side * 0.28,
        Math.PI / 2 - side * 0.18
      );
      addPart(
        getCyl(0.026, 0.022, 0.03, 10),
        neonMat,
        side * 0.28,
        0.955,
        0.585,
        0.15,
        -side * 0.28,
        Math.PI / 2 - side * 0.18
      );
      addPart(
        getRoundedBox(0.11, 0.014, 0.022, 0.005, 2),
        chromeMat,
        side * 0.215,
        0.962,
        0.648,
        0,
        -side * 0.34,
        -side * 0.16
      );
      addPart(getCyl(0.02, 0.02, 0.035, 10), glassMat, side * 0.16, 1.03, 0.63);
    }

    // 4. REAR SUSPENSION, TAPERED SADDLE, OUTSET CNC REARSET FOOTPEGS & UNDER-TAIL EXHAUSTS
    addPart(getCyl(0.036, 0.036, 0.28, 12), goldMat, 0, 0.62, -0.35, 0.58, 0, 0);
    addPart(getCyl(0.02, 0.02, 0.08, 8), chromeMat, 0.05, 0.68, -0.32);
    // Tapered Alcantara Rider Saddle (half-width = 0.155m), Passenger Cowl & Bellypan Underglow
    addPart(getRoundedBox(0.31, 0.088, 0.44, 0.04, 3), cockpitLeatherMat, 0, 0.85, -0.24, 0.08, 0, 0);
    addPart(getSphere(0.25, 16, 12, 0.68, 0.48, 1.55), bodyMat, 0, 0.92, -0.78, -0.25, 0, 0);
    addPart(getRoundedBox(0.26, 0.032, 0.92, 0.014, 2), neonMat, 0, 0.37, 0.08);

    // Rear Banana Swingarm, Outset CNC Rearset Footpegs (x = ±0.262m) & Under-Tail Exhausts
    for (const side of [-1, 1]) {
      addPart(
        getRoundedBox(0.056, 0.12, 0.72, 0.022, 2),
        carbonMat,
        side * 0.134,
        0.46,
        -0.64,
        0.12,
        0,
        0
      );
      // CNC Rearset Heel Guard & Outset Bracket (outer face at x = ±0.205m)
      addPart(
        getRoundedBox(0.02, 0.125, 0.19, 0.007, 2),
        chromeMat,
        side * 0.195,
        0.468,
        -0.105,
        0.32,
        0,
        0
      );
      // Outset Knurled Chrome Footpeg Cylinder (centered at x = ±0.262m, spanning 0.204..0.320m, top at y = 0.450m)
      addPart(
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
      addPart(
        getRoundedBox(0.014, 0.016, 0.178, 0.005, 2),
        chromeMat,
        side * 0.222,
        0.427,
        -0.016,
        0.06,
        0,
        0
      );
      addPart(
        getCyl(0.011, 0.011, 0.058, 10),
        darkTrimMat,
        side * 0.26,
        0.422,
        0.072,
        0,
        0,
        Math.PI / 2
      );
      // Under-tail titanium Akrapovič exhaust canisters with carbon end-caps
      addPart(
        getCyl(0.042, 0.045, 0.32, 12),
        chromeMat,
        side * 0.088,
        0.86,
        -1.02,
        Math.PI / 2 - 0.22,
        0,
        0
      );
      addPart(
        getCyl(0.038, 0.043, 0.05, 12),
        carbonMat,
        side * 0.088,
        0.88,
        -1.18,
        Math.PI / 2 - 0.22,
        0,
        0
      );
    }
    addPart(getCyl(0.12, 0.12, 0.012, 16), chromeMat, -0.11, 0.44, -0.98, 0, 0, Math.PI / 2);
    addPart(getRoundedBox(0.025, 0.04, 0.68, 0.01, 2), goldMat, -0.11, 0.46, -0.66, -0.1, 0, 0);
    addPart(getSphere(0.24, 16, 12, 0.66, 0.32, 1.35), carbonMat, 0, 0.66, -0.84, 0.25, 0, 0);

    addPart(getSphere(0.14, 14, 10, 1.2, 0.6, 0.5), hlMat, 0, 0.92, 1.18);
    addPart(getSphere(0.12, 14, 10, 1.2, 0.5, 0.5), tlMat, 0, 0.94, -1.14);

    // 5. FACTORY MOTOGP PRO RACER: PERFORATED BLACK LEATHER, 3K CARBON, CRIMSON-RED INSERTS,
    //    CRISP ICE-WHITE 3D PIPING & CHEVRONS, BRUSHED TITANIUM CUPS & NON-CLIPPING OUTER LEG CORRIDOR
    const motoLowerBodyGroup = new THREE.Group();
    car.add(motoLowerBodyGroup);

    // Lumbar-pivoted upper body group so cornering lean never pushes legs/boots into the bike!
    motoRiderGroup = new THREE.Group();
    motoRiderGroup.position.set(0, 0.945, -0.205);
    car.add(motoRiderGroup);

    const riderSuitMat = cachedMat('shared_moto_rider_perf_black_suit_v4', () => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#141923';
        ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y += 4) {
          for (let x = 0; x < 128; x += 4) {
            const h = ((x * 37 + y * 91) ^ (x * y)) & 15;
            ctx.fillStyle = h > 8 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
            ctx.fillRect(x, y, 3, 3);
          }
        }
        const step = 12;
        for (let row = 0; row < 128 / step; row++) {
          const py = row * step + 6;
          const ox = (row & 1) * (step * 0.5);
          for (let px = 4 + ox; px < 128; px += step) {
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.beginPath();
            ctx.arc(px + 0.6, py + 0.6, 1.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#05070c';
            ctx.beginPath();
            ctx.arc(px, py, 1.55, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(7, 7);
      return new THREE.MeshPhysicalMaterial({
        map: tex,
        color: 0xcbd5e1,
        metalness: 0.14,
        roughness: 0.43,
        clearcoat: 0.34,
        clearcoatRoughness: 0.22,
      });
    });

    const riderCarbonArmorMat = cachedMat('shared_moto_rider_3k_carbon_v4', () => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0b0e15';
        ctx.fillRect(0, 0, 64, 64);
        const cell = 8;
        for (let y = 0; y < 64; y += cell) {
          for (let x = 0; x < 64; x += cell) {
            const ph = (x / cell + y / cell) & 3;
            const g =
              ph === 0 || ph === 1
                ? ctx.createLinearGradient(x, y, x + cell, y + cell)
                : ctx.createLinearGradient(x + cell, y, x, y + cell);
            if (ph === 0 || ph === 1) {
              g.addColorStop(0, '#1e2533');
              g.addColorStop(0.5, '#3b485e');
              g.addColorStop(1, '#151a24');
            } else {
              g.addColorStop(0, '#0d1119');
              g.addColorStop(0.5, '#242d3d');
              g.addColorStop(1, '#0a0d13');
            }
            ctx.fillStyle = g;
            ctx.fillRect(x, y, cell - 0.5, cell - 0.5);
          }
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(6, 6);
      return new THREE.MeshPhysicalMaterial({
        map: tex,
        color: 0x2e394d,
        metalness: 0.56,
        roughness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
    });

    const riderCrimsonMat = cachedMat('shared_moto_rider_crimson_v4', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xe11d48,
        emissive: 0x2b040d,
        emissiveIntensity: 0.18,
        metalness: 0.22,
        roughness: 0.28,
        clearcoat: 0.72,
        clearcoatRoughness: 0.1,
      })
    );
    const riderWhitePipingMat = cachedMat('shared_moto_rider_white_piping_v4', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        emissive: 0x1e293b,
        emissiveIntensity: 0.16,
        metalness: 0.14,
        roughness: 0.3,
        clearcoat: 0.5,
      })
    );
    const riderFlexMat = cachedMat('shared_moto_rider_charcoal_flex_v4', () =>
      new THREE.MeshStandardMaterial({
        color: 0x07090e,
        metalness: 0.06,
        roughness: 0.82,
      })
    );
    const riderGloveMat = cachedMat('shared_moto_rider_black_glove_v4', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x0b0e16,
        metalness: 0.2,
        roughness: 0.35,
        clearcoat: 0.42,
      })
    );
    const riderHelmetObsidianMat = cachedMat('shared_moto_rider_obsidian_helmet_v4', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x0d121c,
        metalness: 0.58,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      })
    );
    const riderSliderPuckMat = cachedMat('shared_moto_rider_titanium_slider_v4', () =>
      new THREE.MeshStandardMaterial({
        color: 0xdbe4f0,
        metalness: 0.92,
        roughness: 0.14,
      })
    );

    const addRiderPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      parent: THREE.Group = motoRiderGroup!
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx, ry, rz);
      const isClearVisor = mat.transparent && !mat.depthWrite;
      if (isClearVisor) {
        m.renderOrder = 3;
      }
      m.castShadow = enableLights && !isClearVisor;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const addRiderWorldToTorso = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      wx: number,
      wy: number,
      wz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => addRiderPart(geo, mat, wx, wy - 0.945, wz + 0.205, rx, ry, rz, motoRiderGroup!);

    // A) Sculpted Pelvis, Crimson/White Belt Yoke & Carbon Lateral Hip Armor (anchored on saddle)
    addRiderPart(
      getSphere(0.188, 18, 14, 1.08, 0.84, 1.06),
      riderSuitMat,
      0,
      0.914,
      -0.245,
      0.24,
      0,
      0,
      motoLowerBodyGroup
    );
    addRiderPart(
      getSphere(0.158, 16, 12, 1.12, 0.38, 0.88),
      riderCrimsonMat,
      0,
      0.946,
      -0.312,
      0.35,
      0,
      0,
      motoLowerBodyGroup
    );
    addRiderPart(
      getSphere(0.161, 16, 10, 1.13, 0.12, 0.89),
      riderWhitePipingMat,
      0,
      0.962,
      -0.304,
      0.35,
      0,
      0,
      motoLowerBodyGroup
    );
    addRiderPart(
      getSphere(0.125, 14, 10, 0.82, 0.34, 0.78),
      riderCarbonArmorMat,
      0,
      0.932,
      -0.332,
      0.35,
      0,
      0,
      motoLowerBodyGroup
    );
    for (const side of [-1, 1]) {
      addRiderPart(
        getSphere(0.12, 14, 12, 1.05, 0.94, 1.16),
        riderSuitMat,
        side * 0.156,
        0.892,
        -0.195,
        0.32,
        side * 0.14,
        -side * 0.12,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.068, 12, 10, 0.56, 0.98, 1.28),
        riderCrimsonMat,
        side * 0.224,
        0.908,
        -0.2,
        0.3,
        side * 0.08,
        -side * 0.18,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.058, 12, 10, 0.54, 0.84, 1.12),
        riderCarbonArmorMat,
        side * 0.232,
        0.908,
        -0.2,
        0.3,
        side * 0.08,
        -side * 0.18,
        motoLowerBodyGroup
      );
    }

    // B) Athletic V-Tapered Upper Torso, Crimson Yokes, White Piping, Ribbed Lumbar Bellows,
    //    Chest Logo Chevrons & Tri-Layer Dorsal Aero Speed Hump (pivoted cleanly at lumbar waist)
    addRiderWorldToTorso(
      getSphere(0.18, 16, 12, 1.0, 1.08, 0.82),
      riderSuitMat,
      0,
      1.06,
      -0.15,
      0.54,
      0,
      0
    );
    addRiderWorldToTorso(
      getSphere(0.23, 18, 14, 1.14, 1.18, 0.8),
      riderSuitMat,
      0,
      1.23,
      -0.01,
      0.64,
      0,
      0
    );
    // 5-ribbed lumbar accordion stretch bellows (black / crisp white / crimson accents)
    for (let r = 0; r < 5; r++) {
      addRiderWorldToTorso(
        getSphere(0.146, 14, 8, 1.06, 0.13, 0.68),
        r === 2 ? riderCrimsonMat : r % 2 === 1 ? riderWhitePipingMat : riderFlexMat,
        0,
        1.055 + r * 0.026,
        -0.165 + r * 0.019,
        0.62,
        0,
        0
      );
    }
    for (const side of [-1, 1]) {
      // Sculpted Crimson Collarbone / Shoulder Yoke + Crisp White 3D Relief Piping Welt
      addRiderWorldToTorso(
        getSphere(0.118, 14, 12, 1.18, 0.58, 0.86),
        riderCrimsonMat,
        side * 0.148,
        1.308,
        0.042,
        0.58,
        side * 0.16,
        -side * 0.24
      );
      addRiderWorldToTorso(
        getCyl(0.01, 0.009, 0.22, 8),
        riderWhitePipingMat,
        side * 0.125,
        1.275,
        0.088,
        0.64,
        0,
        side * 0.52
      );
      // Sculpted 3K Carbon Pectoral Armor Plate + Angular White/Crimson Racing Logo Chevron
      addRiderWorldToTorso(
        getSphere(0.116, 14, 12, 1.05, 0.9, 0.58),
        riderCarbonArmorMat,
        side * 0.094,
        1.218,
        0.096,
        0.64,
        side * 0.16,
        -side * 0.1
      );
      addRiderWorldToTorso(
        getRoundedBox(0.092, 0.016, 0.018, 0.005, 2),
        riderWhitePipingMat,
        side * 0.086,
        1.236,
        0.145,
        0.64,
        side * 0.16,
        -side * 0.34
      );
      addRiderWorldToTorso(
        getRoundedBox(0.072, 0.013, 0.016, 0.004, 2),
        riderCrimsonMat,
        side * 0.092,
        1.214,
        0.152,
        0.64,
        side * 0.16,
        -side * 0.34
      );
      // Crimson Lateral Rib Slash + Crisp White Inner Welt
      addRiderWorldToTorso(
        getCyl(0.022, 0.017, 0.25, 10),
        riderCrimsonMat,
        side * 0.194,
        1.202,
        0.005,
        0.64,
        0,
        -side * 0.18
      );
      addRiderWorldToTorso(
        getCyl(0.009, 0.008, 0.25, 8),
        riderWhitePipingMat,
        side * 0.176,
        1.208,
        0.024,
        0.64,
        0,
        -side * 0.18
      );
    }
    // Tri-Layer Dorsal MotoGP Aero Speed Hump (Crimson Base Wings + White Rim + 3K Carbon Spine + White Chevron)
    addRiderWorldToTorso(
      getSphere(0.166, 16, 12, 0.92, 1.36, 0.66),
      riderCrimsonMat,
      0,
      1.318,
      -0.062,
      0.68,
      0,
      0
    );
    addRiderWorldToTorso(
      getSphere(0.156, 14, 12, 0.8, 1.32, 0.65),
      riderWhitePipingMat,
      0,
      1.324,
      -0.068,
      0.68,
      0,
      0
    );
    addRiderWorldToTorso(
      getSphere(0.144, 16, 12, 0.68, 1.26, 0.62),
      riderCarbonArmorMat,
      0,
      1.33,
      -0.074,
      0.68,
      0,
      0
    );
    for (const hSide of [-1, 1]) {
      addRiderWorldToTorso(
        getRoundedBox(0.056, 0.013, 0.014, 0.004, 2),
        riderWhitePipingMat,
        hSide * 0.024,
        1.336,
        -0.118,
        0.68,
        0,
        hSide * 0.48
      );
    }

    // C) Compact Muscular Neck & Tri-Tone Obsidian / Carbon / Crimson / White Racing Helmet
    addRiderWorldToTorso(
      getCyl(0.074, 0.086, 0.135, 12),
      riderFlexMat,
      0,
      1.395,
      0.135,
      0.36,
      0,
      0
    );
    addRiderWorldToTorso(
      getTorus(0.088, 0.024, 10, 20),
      riderFlexMat,
      0,
      1.365,
      0.115,
      0.36,
      0,
      0
    );

    motoHelmetGroup = new THREE.Group();
    motoHelmetGroup.position.set(0, 1.485 - 0.945, 0.195 + 0.205);
    motoRiderGroup.add(motoHelmetGroup);

    addRiderPart(
      getSphere(0.19, 18, 14, 0.94, 1.0, 1.14),
      riderHelmetObsidianMat,
      0,
      0.018,
      -0.025,
      0.1,
      0,
      0,
      motoHelmetGroup
    );
    addRiderPart(
      getSphere(0.192, 12, 10, 0.26, 1.01, 1.15),
      riderCarbonArmorMat,
      0,
      0.02,
      -0.025,
      0.1,
      0,
      0,
      motoHelmetGroup
    );
    for (const hSide of [-1, 1]) {
      addRiderPart(
        getSphere(0.191, 12, 10, 0.14, 1.005, 1.14),
        riderCrimsonMat,
        hSide * 0.062,
        0.019,
        -0.025,
        0.1,
        0,
        -hSide * 0.14,
        motoHelmetGroup
      );
      addRiderPart(
        getSphere(0.1915, 10, 10, 0.045, 1.008, 1.145),
        riderWhitePipingMat,
        hSide * 0.044,
        0.02,
        -0.025,
        0.1,
        0,
        -hSide * 0.1,
        motoHelmetGroup
      );
      addRiderPart(
        getCyl(0.03, 0.03, 0.016, 12),
        riderSliderPuckMat,
        hSide * 0.174,
        0.012,
        0.046,
        0,
        0,
        Math.PI / 2,
        motoHelmetGroup
      );
    }
    addRiderPart(
      getSphere(0.15, 14, 12, 0.98, 0.62, 1.22),
      riderHelmetObsidianMat,
      0,
      -0.065,
      0.078,
      0.22,
      0,
      0,
      motoHelmetGroup
    );
    addRiderPart(
      getTorus(0.146, 0.022, 10, 20),
      darkTrimMat,
      0,
      -0.102,
      0.015,
      Math.PI * 0.5 + 0.14,
      0,
      0,
      motoHelmetGroup
    );
    addRiderPart(
      getSphere(0.048, 10, 8, 0.85, 0.42, 0.45),
      riderCrimsonMat,
      0,
      -0.08,
      0.222,
      0.2,
      0,
      0,
      motoHelmetGroup
    );
    addRiderPart(
      getSphere(0.115, 14, 10, 0.96, 0.24, 0.86),
      riderCarbonArmorMat,
      0,
      0.052,
      -0.165,
      -0.18,
      0,
      0,
      motoHelmetGroup
    );
    addRiderPart(
      getSphere(0.105, 12, 10, 1.05, 0.36, 0.28),
      darkTrimMat,
      0,
      0.012,
      0.166,
      0.08,
      0,
      0,
      motoHelmetGroup
    );
    addRiderPart(
      getSphere(0.086, 12, 10, 1.12, 0.44, 0.42),
      occupantSkinMat,
      0,
      0.01,
      0.175,
      0.06,
      0,
      0,
      motoHelmetGroup
    );
    for (const eSide of [-1, 1]) {
      addRiderPart(
        getSphere(0.016, 8, 8, 1.25, 0.72, 0.45),
        litWindowMat,
        eSide * 0.036,
        0.014,
        0.207,
        0,
        eSide * 0.14,
        0,
        motoHelmetGroup
      );
      addRiderPart(
        getSphere(0.009, 8, 8, 1.0, 1.0, 0.5),
        darkTrimMat,
        eSide * 0.035,
        0.014,
        0.213,
        0,
        eSide * 0.14,
        0,
        motoHelmetGroup
      );
    }
    addRiderPart(
      getSphere(0.186, 16, 12, 0.97, 0.46, 1.18),
      glassMat,
      0,
      0.01,
      0.018,
      0.1,
      0,
      0,
      motoHelmetGroup
    );

    // D) Sculpted Arms with Crimson Bicep Inserts, Ribbed Bellows, Brushed Titanium Cups & Gloved Hands on Clip-Ons
    for (const side of [-1, 1]) {
      // 1. Deltoid Shoulder Joint + Crimson Cup + Carbon Guard + Brushed Titanium Slider Cup
      addRiderWorldToTorso(
        getSphere(0.09, 14, 12, 1.02, 1.0, 1.02),
        riderSuitMat,
        side * 0.228,
        1.305,
        0.055
      );
      addRiderWorldToTorso(
        getSphere(0.08, 12, 10, 1.08, 0.9, 1.06),
        riderCrimsonMat,
        side * 0.25,
        1.318,
        0.055,
        0,
        0,
        -side * 0.24
      );
      addRiderWorldToTorso(
        getSphere(0.068, 12, 10, 1.04, 0.82, 0.98),
        riderCarbonArmorMat,
        side * 0.264,
        1.32,
        0.056,
        0,
        0,
        -side * 0.24
      );
      addRiderWorldToTorso(
        getSphere(0.046, 10, 8, 0.84, 0.86, 1.16),
        riderSliderPuckMat,
        side * 0.286,
        1.321,
        0.058
      );

      // 2. Muscular Upper Arm + Crimson Outer Bicep Panel + Crisp White 3D Piping Welt
      addRiderPart(
        getCyl(0.064, 0.053, 0.33, 14),
        riderSuitMat,
        side * 0.264,
        1.2,
        0.175,
        -0.86,
        0,
        side * 0.22,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.044, 12, 10, 0.46, 2.35, 0.86),
        riderCrimsonMat,
        side * 0.289,
        1.205,
        0.172,
        -0.86,
        0,
        side * 0.22,
        motoLowerBodyGroup
      );
      addRiderPart(
        getCyl(0.01, 0.009, 0.24, 8),
        riderWhitePipingMat,
        side * 0.298,
        1.214,
        0.186,
        -0.86,
        0,
        side * 0.22,
        motoLowerBodyGroup
      );
      // 3-ribbed pre-elbow stretch bellows
      for (let eb = 0; eb < 3; eb++) {
        addRiderPart(
          getTorus(0.052, 0.007, 8, 14),
          eb === 1 ? riderWhitePipingMat : riderFlexMat,
          side * (0.286 + eb * 0.005),
          1.132 - eb * 0.015,
          0.252 + eb * 0.016,
          Math.PI * 0.5 - 0.86,
          0,
          side * 0.22,
          motoLowerBodyGroup
        );
      }

      // 3. Articulated Elbow Joint + Crimson Backing + Brushed Titanium Elbow Slider Puck
      addRiderPart(
        getSphere(0.058, 14, 10),
        riderCarbonArmorMat,
        side * 0.298,
        1.095,
        0.295,
        0,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.048, 10, 8, 0.72, 0.96, 1.38),
        riderCrimsonMat,
        side * 0.32,
        1.095,
        0.298,
        0,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.042, 10, 8, 0.78, 0.88, 1.28),
        riderSliderPuckMat,
        side * 0.33,
        1.095,
        0.3,
        0,
        0,
        0,
        motoLowerBodyGroup
      );

      // 4. Muscular Forearm + 3K Carbon Dorsal Forearm Shield + Crisp White Edge Piping
      addRiderPart(
        getCyl(0.054, 0.044, 0.29, 14),
        riderSuitMat,
        side * 0.262,
        1.04,
        0.42,
        -1.15,
        0,
        -side * 0.26,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.042, 12, 10, 0.88, 0.45, 2.2),
        riderCarbonArmorMat,
        side * 0.274,
        1.055,
        0.418,
        0.42,
        0,
        -side * 0.26,
        motoLowerBodyGroup
      );
      addRiderPart(
        getCyl(0.008, 0.007, 0.19, 8),
        riderWhitePipingMat,
        side * 0.292,
        1.05,
        0.418,
        -1.15,
        0,
        -side * 0.26,
        motoLowerBodyGroup
      );

      // 5. Flared Crimson & Carbon Gauntlet Cuff + White Strap + Gloved Hand Wrapped Tightly on Clip-On Grip
      addRiderPart(
        getCyl(0.057, 0.048, 0.115, 14),
        riderCrimsonMat,
        side * 0.232,
        0.996,
        0.525,
        -1.22,
        0,
        -side * 0.24,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.046, 12, 10, 0.92, 0.42, 1.35),
        riderCarbonArmorMat,
        side * 0.238,
        1.012,
        0.525,
        0.35,
        0,
        -side * 0.24,
        motoLowerBodyGroup
      );
      addRiderPart(
        getTorus(0.048, 0.007, 8, 16),
        riderWhitePipingMat,
        side * 0.222,
        0.99,
        0.558,
        Math.PI * 0.5 - 1.22,
        0,
        -side * 0.24,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.045, 14, 10, 1.02, 0.58, 0.96),
        riderGloveMat,
        side * 0.215,
        0.985,
        0.592,
        0.24,
        -side * 0.24,
        -side * 0.18,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.038, 12, 8, 1.05, 0.42, 0.62),
        riderCarbonArmorMat,
        side * 0.215,
        1.006,
        0.604,
        0.24,
        -side * 0.24,
        -side * 0.18,
        motoLowerBodyGroup
      );
      for (let f = 0; f < 4; f++) {
        const fingerOffsetX = (f - 1.5) * 0.018;
        addRiderPart(
          getCyl(0.009, 0.008, 0.052, 8),
          f === 0 || f === 1 ? riderCrimsonMat : riderGloveMat,
          side * 0.215 + fingerOffsetX * Math.cos(0.24),
          0.97,
          0.628 - side * fingerOffsetX * Math.sin(0.24),
          -0.92,
          -side * 0.24,
          0,
          motoLowerBodyGroup
        );
      }
      addRiderPart(
        getCyl(0.012, 0.01, 0.048, 8),
        riderGloveMat,
        side * 0.18,
        0.954,
        0.596,
        0.2,
        0,
        side * 0.85,
        motoLowerBodyGroup
      );

      // E) NON-CLIPPING OUTER-CORRIDOR LEGS & RACING BOOTS ON OUTSET CNC FOOTPEGS (±0.262, 0.45, -0.105)
      //    Exact Euler XYZ orientation from Hip (±0.204, 0.885, -0.175) -> Knee (±0.288, 0.770, +0.185):
      //    Inner thigh surface stays >= 0.180m (strictly outside the 0.167m tank/fairing waist!)
      addRiderPart(
        getCyl(0.072, 0.062, 0.39, 16),
        riderSuitMat,
        side * 0.246,
        0.828,
        0.005,
        -1.262,
        0,
        side * 0.22,
        motoLowerBodyGroup
      );
      // Crimson Outer Thigh Speed-Slash + 3K Carbon Plate + Crisp White 3D Piping & Chevron
      addRiderPart(
        getSphere(0.052, 12, 10, 0.48, 2.55, 0.86),
        riderCrimsonMat,
        side * 0.284,
        0.834,
        0.012,
        -1.262,
        0,
        side * 0.22,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.044, 12, 10, 0.44, 1.85, 0.74),
        riderCarbonArmorMat,
        side * 0.292,
        0.84,
        -0.015,
        -1.262,
        0,
        side * 0.22,
        motoLowerBodyGroup
      );
      addRiderPart(
        getCyl(0.009, 0.008, 0.28, 8),
        riderWhitePipingMat,
        side * 0.296,
        0.848,
        0.02,
        -1.262,
        0,
        side * 0.22,
        motoLowerBodyGroup
      );
      // 3-ribbed above-knee stretch bellows
      for (let kb = 0; kb < 3; kb++) {
        addRiderPart(
          getTorus(0.058, 0.007, 8, 14),
          kb === 1 ? riderWhitePipingMat : riderFlexMat,
          side * (0.272 + kb * 0.005),
          0.794 - kb * 0.008,
          0.118 + kb * 0.022,
          Math.PI * 0.5 - 1.262,
          0,
          side * 0.22,
          motoLowerBodyGroup
        );
      }

      // Sculpted 3K Carbon Kneecap + Crimson Slider Backing + Brushed Titanium Knee Slider Puck (at x = ±0.288m)
      addRiderPart(
        getSphere(0.068, 14, 12),
        riderCarbonArmorMat,
        side * 0.288,
        0.77,
        0.185,
        0,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.056, 12, 10, 0.64, 1.08, 1.38),
        riderCrimsonMat,
        side * 0.322,
        0.77,
        0.188,
        0,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.048, 12, 10, 0.68, 0.94, 1.24),
        riderSliderPuckMat,
        side * 0.336,
        0.77,
        0.192,
        0,
        0,
        0,
        motoLowerBodyGroup
      );

      // Muscular Calf & Carbon/Crimson Shin Guard from Knee (±0.288, 0.770, +0.185) -> Ankle (±0.264, 0.515, -0.115):
      // Inner calf surface stays >= 0.221m (strictly outside the 0.196m clutch/stator covers!)
      addRiderPart(
        getCyl(0.062, 0.048, 0.394, 14),
        riderSuitMat,
        side * 0.276,
        0.642,
        0.035,
        0.866,
        0,
        -side * 0.061,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.046, 12, 10, 0.88, 2.3, 0.55),
        riderCarbonArmorMat,
        side * 0.282,
        0.654,
        0.062,
        0.866,
        0,
        -side * 0.061,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.038, 10, 8, 0.52, 2.05, 0.52),
        riderCrimsonMat,
        side * 0.308,
        0.648,
        0.042,
        0.866,
        0,
        -side * 0.061,
        motoLowerBodyGroup
      );
      addRiderPart(
        getCyl(0.008, 0.007, 0.22, 8),
        riderWhitePipingMat,
        side * 0.312,
        0.654,
        0.052,
        0.866,
        0,
        -side * 0.061,
        motoLowerBodyGroup
      );

      // Hinged Biomechanical MotoGP Racing Boot (31.5 cm / +42% anatomical 1:3 ankle-to-toe length)
      // Heel step hooks outset footpeg at (±0.262, 0.450, -0.105), elongated forefoot reaches shift/brake pedal at z = +0.072m!
      addRiderPart(
        getCyl(0.054, 0.048, 0.125, 12),
        riderCrimsonMat,
        side * 0.266,
        0.528,
        -0.128,
        0.48,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getTorus(0.049, 0.007, 8, 14),
        riderWhitePipingMat,
        side * 0.266,
        0.508,
        -0.118,
        Math.PI * 0.5 + 0.48,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.022, 10, 8),
        riderSliderPuckMat,
        side * 0.312,
        0.496,
        -0.13,
        0,
        0,
        0,
        motoLowerBodyGroup
      );
      // Split Racing Sole: (a) Heel block locked behind z = -0.105 footpeg + (b) +46% extended forefoot sole
      addRiderPart(
        getRoundedBox(0.082, 0.024, 0.076, 0.005, 2),
        darkTrimMat,
        side * 0.266,
        0.461,
        -0.158,
        0.08,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getRoundedBox(0.086, 0.015, 0.204, 0.006, 2),
        darkTrimMat,
        side * 0.266,
        0.449,
        0.008,
        0.11,
        0,
        0,
        motoLowerBodyGroup
      );
      // Dorsal Midfoot Arch + Elongated Low-Profile Forefoot & Toe Box (reaches z = +0.116m)
      addRiderPart(
        getSphere(0.048, 14, 12, 0.88, 0.78, 1.85),
        riderGloveMat,
        side * 0.266,
        0.484,
        -0.068,
        0.22,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.045, 14, 12, 0.9, 0.58, 2.38),
        riderGloveMat,
        side * 0.266,
        0.466,
        0.014,
        0.11,
        0,
        0,
        motoLowerBodyGroup
      );
      // 3-Ribbed Instep Flex Bellows (`Гофра подъема стопы`) + Lateral Crimson/White Piping
      for (let ib = 0; ib < 3; ib++) {
        addRiderPart(
          getSphere(0.04, 10, 8, 0.94, 0.2, 0.58),
          ib === 1 ? riderWhitePipingMat : riderFlexMat,
          side * 0.266,
          0.502 - ib * 0.009,
          -0.082 + ib * 0.018,
          0.55,
          0,
          0,
          motoLowerBodyGroup
        );
      }
      addRiderPart(
        getCyl(0.007, 0.006, 0.145, 8),
        riderWhitePipingMat,
        side * 0.305,
        0.478,
        -0.032,
        Math.PI * 0.5 + 0.16,
        0,
        0,
        motoLowerBodyGroup
      );
      // 3K Carbon Gear-Shifter Toe Pad + External Carbon Heel Counter + Forward Titanium Toe Slider
      addRiderPart(
        getRoundedBox(0.072, 0.013, 0.066, 0.005, 2),
        riderCarbonArmorMat,
        side * 0.266,
        0.478,
        0.054,
        0.18,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.048, 12, 10, 0.98, 0.94, 1.12),
        riderCarbonArmorMat,
        side * 0.266,
        0.492,
        -0.164,
        0,
        0,
        0,
        motoLowerBodyGroup
      );
      addRiderPart(
        getSphere(0.029, 10, 8, 0.68, 0.6, 1.62),
        riderSliderPuckMat,
        side * 0.306,
        0.458,
        0.076,
        0,
        side * 0.2,
        0,
        motoLowerBodyGroup
      );
    }

    makeWheel(0, 0.98, true, 0.96);
    makeWheel(0, -0.98, false, 1.02);
  } else if (chassisId === 'atv_quad') {
    /* ==================== 4B. 4X4 SPORT/UTILITY ATV QUAD BIKE + ARTICULATED HELMETED RIDER ==================== */
    collisionHalfWidth = 0.78;
    collisionHalfLength = 1.2;
    roofHeight = 1.58;

    // 1. Tubular Steel ATV Frame, Dual A-Arm Wishbones, Coilover Springs & Front Bullbar + LED Lightbar
    addPart(getRoundedBox(0.56, 0.24, 1.56, 0.06, 3), darkTrimMat, 0, 0.44, 0.0);
    addPart(getRoundedBox(0.74, 0.06, 0.72, 0.02, 2), darkTrimMat, 0, 0.36, -0.04); // wide serrated footwells
    for (const side of [-1, 1]) {
      for (const az of [0.76, -0.74]) {
        addPart(
          getCyl(0.022, 0.022, 0.46, 8),
          darkTrimMat,
          side * 0.38,
          0.38,
          az,
          0,
          0,
          Math.PI / 2 - side * 0.14
        );
        addPart(
          getCyl(0.034, 0.034, 0.36, 10),
          redCaliperMat,
          side * 0.36,
          0.54,
          az,
          0,
          0,
          side * 0.42
        );
      }
    }
    // Sculpted Flared ATV Fenders, Hood Cowl & Central Tank
    addPart(getRoundedBox(1.24, 0.18, 0.74, 0.08, 3), bodyMat, 0, 0.76, 0.62, 0.12, 0, 0);
    addPart(getRoundedBox(1.28, 0.18, 0.78, 0.08, 3), bodyMat, 0, 0.8, -0.62, -0.08, 0, 0);
    addPart(getSphere(0.28, 14, 12, 0.88, 0.68, 1.35), bodyMat, 0, 0.86, 0.22);
    addPart(getRoundedBox(0.36, 0.11, 0.68, 0.05, 3), cockpitLeatherMat, 0, 0.84, -0.22);

    // Front Tubular Bullbar + Glowing Xenon Off-Road LED Bar + Rear Cargo Rack & Twin Exhausts
    addPart(getRoundedBox(0.92, 0.26, 0.14, 0.04, 2), darkTrimMat, 0, 0.62, 1.06, -0.22, 0, 0);
    addPart(getRoundedBox(0.52, 0.08, 0.08, 0.02, 2), hlMat, 0, 0.74, 1.05);
    for (const side of [-1, 1]) {
      addPart(getSphere(0.085, 10, 8, 1.1, 0.8, 0.5), hlWarmMat, side * 0.38, 0.74, 1.0);
      addPart(getRoundedBox(0.18, 0.07, 0.07, 0.02, 2), tlMat, side * 0.38, 0.82, -1.04);
      addPart(getCyl(0.042, 0.045, 0.28, 10), chromeMat, side * 0.22, 0.68, -0.98, Math.PI / 2, 0, 0);
    }
    addPart(getRoundedBox(0.96, 0.05, 0.44, 0.02, 2), darkTrimMat, 0, 0.91, -0.72);

    // High ATV Steering Stem, Crossbar Handlebars & Handguards
    addPart(getCyl(0.024, 0.026, 0.36, 10), chromeMat, 0, 0.98, 0.44, -0.26, 0, 0);
    addPart(getCyl(0.018, 0.018, 0.72, 10), darkTrimMat, 0, 1.13, 0.38, 0, 0, Math.PI / 2);
    for (const side of [-1, 1]) {
      addPart(getRoundedBox(0.14, 0.08, 0.06, 0.02, 2), bodyMat, side * 0.32, 1.14, 0.44);
    }

    // 2. Upright Articulated Off-Road / Street ATV Quad Rider with Helmet & Goggles!
    const quadSuitMat = cachedMat('shared_atv_rider_jacket', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        metalness: 0.16,
        roughness: 0.48,
        clearcoat: 0.28,
      })
    );
    const quadAccentMat = cachedMat('shared_atv_rider_accent', () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xf97316,
        metalness: 0.24,
        roughness: 0.32,
        clearcoat: 0.6,
      })
    );
    motoRiderGroup = new THREE.Group();
    motoRiderGroup.position.set(0, 0.9, -0.18);
    car.add(motoRiderGroup);

    const addQuadRider = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
      parent: THREE.Group = motoRiderGroup!
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx || ry || rz) m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    };

    // Torso, Chest Armor & Shoulders (relative to motoRiderGroup at y = 0.90, z = -0.18)
    addQuadRider(getRoundedBox(0.34, 0.4, 0.22, 0.08, 3), quadSuitMat, 0, 0.22, 0.08, 0.34, 0, 0);
    addQuadRider(getRoundedBox(0.3, 0.22, 0.24, 0.06, 3), quadAccentMat, 0, 0.28, 0.11, 0.34, 0, 0);
    for (const side of [-1, 1]) {
      addQuadRider(getSphere(0.082, 12, 10), quadAccentMat, side * 0.2, 0.36, 0.14);
      // Upper arm & forearm reaching ATV grips at (±0.31, 1.13, 0.38) -> local (±0.31, 0.23, 0.56)
      addQuadRider(
        getCyl(0.048, 0.042, 0.26, 10),
        quadSuitMat,
        side * 0.24,
        0.31,
        0.27,
        -1.15,
        0,
        -side * 0.22
      );
      addQuadRider(
        getCyl(0.04, 0.035, 0.24, 10),
        darkTrimMat,
        side * 0.29,
        0.25,
        0.46,
        -1.38,
        0,
        -side * 0.12
      );
      // Seated thighs & shins planted on ATV footwells (attached to car so feet stay locked on footwells!)
      addQuadRider(
        getCyl(0.068, 0.056, 0.36, 12),
        quadSuitMat,
        side * 0.24,
        0.82,
        -0.02,
        -1.22,
        0,
        side * 0.24,
        car
      );
      addQuadRider(
        getSphere(0.062, 10, 10),
        carbonMat,
        side * 0.29,
        0.74,
        0.14,
        0,
        0,
        0,
        car
      );
      addQuadRider(
        getCyl(0.056, 0.048, 0.34, 12),
        darkTrimMat,
        side * 0.31,
        0.56,
        0.04,
        0.42,
        0,
        0,
        car
      );
      addQuadRider(
        getRoundedBox(0.09, 0.075, 0.22, 0.025, 2),
        quadAccentMat,
        side * 0.32,
        0.41,
        0.02,
        0,
        0,
        0,
        car
      );
    }

    motoHelmetGroup = new THREE.Group();
    motoHelmetGroup.position.set(0, 0.52, 0.2);
    motoRiderGroup.add(motoHelmetGroup);
    addQuadRider(getSphere(0.145, 16, 14, 0.94, 1.04, 1.14), bodyMat, 0, 0, 0, 0, 0, 0, motoHelmetGroup);
    addQuadRider(getRoundedBox(0.2, 0.03, 0.16, 0.01, 2), carbonMat, 0, 0.1, 0.12, 0.2, 0, 0, motoHelmetGroup);
    addQuadRider(getRoundedBox(0.22, 0.085, 0.08, 0.03, 2), neonMat, 0, 0.01, 0.11, 0, 0, 0, motoHelmetGroup);

    makeWheel(-0.66, 0.76, true, 0.84);
    makeWheel(0.66, 0.76, true, 0.84);
    makeWheel(-0.68, -0.74, false, 0.88);
    makeWheel(0.68, -0.74, false, 0.88);
  } else {
    /* ==================== 5. TRUE 3D LOFTED EXOTICS, SUVS, POLICE, 3 TAXI CLASSES, MAYOR ESCORT & STREET LEGENDS ==================== */
    const econTaxiProfiles = ['sedan', 'hot_hatch', 'ae86'] as const;
    const stdTaxiProfiles = ['bmw_m3', 'exec_fastback'] as const;
    const bizTaxiProfiles = ['bentley', 'exec_fastback', 'audi_avant'] as const;

    const profileKey =
      chassisId === 'taxi_econ'
        ? econTaxiProfiles[Math.abs(colorSeed) % econTaxiProfiles.length]
        : chassisId === 'taxi_cab'
        ? stdTaxiProfiles[Math.abs(colorSeed) % stdTaxiProfiles.length]
        : chassisId === 'taxi_biz'
        ? bizTaxiProfiles[Math.abs(colorSeed) % bizTaxiProfiles.length]
        : chassisId === 'mayor_escort'
        ? 'sedan'
        : chassisId === 'omega_zero'
        ? 'bugatti'
        : chassisId === 'ferrari_458' || chassisId === 'ferrari_458_glb'
        ? 'ferrari_458'
        : chassisId === 'mclaren_senna'
        ? 'mclaren_senna'
        : chassisId === 'cyber_2099'
        ? 'cyber_2099'
        : chassisId === 'mclaren_p1' || chassisId === 'mclaren_720s'
        ? 'mclaren_p1'
        : chassisId === 'lambo_huracan'
        ? 'wedge_v10'
        : chassisId === 'koenigsegg_jesko'
        ? 'koenigsegg_jesko'
        : chassisId === 'pagani_huayra'
        ? 'pagani_huayra'
        : chassisId === 'aston_valkyrie'
        ? 'aston_valkyrie'
        : chassisId === 'lambo_v12'
        ? 'lambo_v12'
        : chassisId === 'audi_r8_carbon'
        ? 'audi_r8'
        : chassisId === 'audi_rs6_avant'
        ? 'audi_avant'
        : chassisId === 'range_rover_sv' || chassisId === 'cadillac_escalade'
        ? 'luxury_suv'
        : chassisId === 'porsche_cayenne' || chassisId === 'bmw_x6m'
        ? 'coupe_suv'
        : chassisId === 'merc_amg_gt' ||
          chassisId === 'porsche_taycan' ||
          chassisId === 'kia_stinger_gt' ||
          chassisId === 'aston_db12'
        ? 'exec_fastback'
        : chassisId === 'toyota_supra' || chassisId === 'lexus_lc500'
        ? 'jdm_supra'
        : chassisId === 'honda_civic_tr'
        ? 'hot_hatch'
        : chassisId === 'porsche_911'
        ? 'porsche'
        : chassisId === 'bentley_gt'
        ? 'bentley'
        : chassisId === 'lambo_urus'
        ? 'urus'
        : chassisId === 'gtr_r35'
        ? 'gtr'
        : chassisId === 'bmw_m3_cyber' || chassisId === 'bmw_m4_comp'
        ? 'bmw_m3'
        : chassisId === 'titan_2099'
        ? 'police_interceptor'
        : chassisId === 'dodge_charger'
        ? 'muscle'
        : chassisId === 'ae86_neo'
        ? 'ae86'
        : 'sedan';

    const profile = CAR_PROFILES[profileKey];
    collisionHalfWidth = profile.halfWidth;
    collisionHalfLength = profile.halfLength;
    roofHeight = profile.roofHeight;
    const isPoliceUnit =
      chassisId === 'titan_2099' ||
      (normBodyHex === '#0f172a' &&
        (chassisId === 'bmw_m3_cyber' || chassisId === 'dodge_charger'));
    const isGClassBody = chassisId === 'g_wagon' || chassisId === 'mayor_escort';
    const isAnyTaxi =
      chassisId === 'taxi_econ' ||
      chassisId === 'taxi_cab' ||
      chassisId === 'taxi_biz';

    if (isGClassBody) {
      /* --- MERCEDES-AMG G63 BRABUS & MAYOR MOTORCADE BLACK ESCORT G-WAGON --- */
      collisionHalfWidth = 1.14;
      roofHeight = 1.92;
      addChassisUnderbodyPan(2.04, 4.18, 0.34, 0);
      addPart(getRoundedBox(2.08, 0.78, 4.32, 0.28, 4), bodyMat, 0, 0.76, 0);
      // Sealed G-Wagon Interior Floor, Dashboard, Rear Bench & Cargo Bulkhead
      addPart(getRoundedBox(1.9, 0.18, 2.52, 0.05, 2), cockpitLeatherMat, 0, 1.18, -0.45);
      addPart(getRoundedBox(1.86, 0.24, 0.44, 0.05, 2), cockpitLeatherMat, 0, 1.24, 0.58);
      addPart(getRoundedBox(1.86, 0.48, 0.2, 0.04, 2), cockpitLeatherMat, 0, 1.36, -1.68);
      addPart(getRoundedBox(1.72, 0.42, 0.16, 0.04, 2), seatBolsterMat, 0, 1.36, -0.94, -0.15, 0, 0);
      // G-Wagon Steering Wheel + Cached Sculpted Driver, Front Passenger & Rear Row Passengers!
      addPart(getTorus(0.145, 0.022, 8, 16), darkTrimMat, -0.44, 1.38, 0.42, 0.4, 0, 0);
      addPart(
        getCachedCarCabinCrewGeo({
          profileKey: 'g_wagon',
          isPolice: isPoliceUnit || chassisId === 'mayor_escort',
          isTaxi: false,
          isTrackRacer: false,
          hasRearBench: true,
          seatX: 0.44,
          frontHeadY: 1.59,
          frontSeatZ: 0.04,
          wheelX: -0.44,
          wheelY: 1.38,
          wheelZ: 0.42,
          rearHeadY: 1.58,
          rearSeatZ: -0.82,
          variantSeed: colorSeed,
        }),
        getSharedCabinOccupantMaterial(),
        0,
        0,
        0
      );
      // Open-Greenhouse G-Wagon Side Pillars, Bucket Seats, Doors, Handles, Single Clean Mirrors & Glass!
      for (const side of [-1, 1]) {
        for (const pz of [0.76, -0.15, -1.0, -1.78]) {
          addPart(getRoundedBox(0.08, 0.64, 0.1, 0.025, 2), bodyMat, side * 0.95, 1.44, pz);
        }
        addPart(getRoundedBox(0.44, 0.46, 0.14, 0.04, 2), seatBolsterMat, side * 0.44, 1.38, -0.08, -0.18, 0, 0);
        // Single G-Class Wing Mirror with Stalk, Chrome Glass & Amber LED Strip
        addPart(getRoundedBox(0.09, 0.035, 0.06, 0.01, 2), darkTrimMat, side * 1.04, 1.21, 0.62);
        addPart(getRoundedBox(0.15, 0.11, 0.09, 0.028, 2), bodyMat, side * 1.13, 1.24, 0.62);
        addPart(getRoundedBox(0.13, 0.09, 0.02, 0.01, 2), chromeMat, side * 1.13, 1.24, 0.574);
        addPart(getRoundedBox(0.13, 0.022, 0.02, 0.008, 2), amberSignalMat, side * 1.135, 1.24, 0.666);
        // Push-Button G-Wagon Door Handles & Exposed Door Hinges + Side Exhaust Tips
        addPart(getRoundedBox(0.03, 0.035, 0.16, 0.01, 2), chromeMat, side * 1.05, 1.06, 0.12);
        addPart(getRoundedBox(0.03, 0.035, 0.16, 0.01, 2), chromeMat, side * 1.05, 1.06, -0.78);
        addPart(getCyl(0.045, 0.045, 0.18, 12), chromeMat, side * 1.08, 0.38, -0.68, 0, side * 0.45, Math.PI / 2);
        // Iconic Top-Fender G-Class Amber Turn Signal Pods
        addPart(getRoundedBox(0.09, 0.055, 0.16, 0.02, 2), amberSignalMat, side * 0.84, 1.16, 1.72);
      }
      addPart(getRoundedBox(1.96, 0.58, 2.56, 0.18, 4), glassMat, 0, 1.44, -0.52);

      // Solid continuous Brabus Roof Cap, Carbon Front Visor with LED Lights & Roof Rails
      addPart(getRoundedBox(1.98, 0.08, 2.78, 0.03, 3), bodyMat, 0, 1.77, -0.52);
      addPart(getRoundedBox(1.82, 0.1, 0.32, 0.03, 2), carbonMat, 0, 1.83, 0.72);
      addPart(getRoundedBox(0.48, 0.04, 0.08, 0.015, 2), hlMat, -0.45, 1.83, 0.82);
      addPart(getRoundedBox(0.48, 0.04, 0.08, 0.015, 2), hlMat, 0.45, 1.83, 0.82);
      for (const side of [-1, 1]) {
        addPart(getRoundedBox(0.06, 0.07, 2.45, 0.02, 2), darkTrimMat, side * 0.92, 1.83, -0.52);
      }

      if (chassisId === 'mayor_escort') {
        // Government Escort G-Wagon ("Охрана кортежа мэра"): Red/Blue Grille + Visor Strobes + Twin Magnetic Roof Beacons!
        hasEmergencySiren = true;
        addPart(getRoundedBox(0.22, 0.075, 0.06, 0.02, 2), sirenRedMat, -0.34, 0.84, 2.19);
        addPart(getRoundedBox(0.22, 0.075, 0.06, 0.02, 2), sirenBlueMat, 0.34, 0.84, 2.19);
        addPart(getRoundedBox(0.26, 0.05, 0.06, 0.015, 2), sirenRedMat, -0.38, 1.66, 0.76);
        addPart(getRoundedBox(0.26, 0.05, 0.06, 0.015, 2), sirenBlueMat, 0.38, 1.66, 0.76);
        addPart(getCyl(0.095, 0.105, 0.13, 14), sirenBlueMat, 0.42, 1.88, 0.18);
        addPart(getCyl(0.11, 0.118, 0.15, 14), polyDomeBlueMat, 0.42, 1.88, 0.18);
        addPart(getCyl(0.095, 0.105, 0.13, 14), sirenRedMat, -0.42, 1.88, 0.18);
        addPart(getCyl(0.11, 0.118, 0.15, 14), polyDomeRedMat, -0.42, 1.88, 0.18);
      }

      const suvFlareGeo = getSphere(0.56, 20, 14, 0.52, 0.68, 1.28);
      addPart(suvFlareGeo, bodyMat, -0.94, 0.64, 1.38);
      addPart(suvFlareGeo, bodyMat, 0.94, 0.64, 1.38);
      addPart(suvFlareGeo, bodyMat, -0.94, 0.64, -1.38);
      addPart(suvFlareGeo, bodyMat, 0.94, 0.64, -1.38);
      addPart(getRoundedBox(2.22, 0.08, 1.85, 0.03, 2), chromeMat, 0, 0.42, 0);

      // Sculpted Brabus Front & Rear Bumpers + Skid Plates (Flush with Body!)
      addPart(getRoundedBox(2.14, 0.28, 0.28, 0.08, 3), bodyMat, 0, 0.49, 2.1);
      addPart(getRoundedBox(1.52, 0.16, 0.24, 0.04, 2), carbonMat, 0, 0.45, 2.16);
      addPart(getRoundedBox(2.14, 0.28, 0.28, 0.08, 3), bodyMat, 0, 0.5, -2.1);
      addPart(getRoundedBox(1.48, 0.15, 0.24, 0.04, 2), carbonMat, 0, 0.44, -2.15);

      // Recessed Panamericana Grille + Flush Round G-Class LED Headlights in Dark Bezels
      addPart(getRoundedBox(1.22, 0.42, 0.16, 0.06, 3), carbonMat, 0, 0.84, 2.11);
      addPart(getTorus(0.14, 0.026, 12, 22), chromeMat, 0, 0.84, 2.18);
      addPart(getRoundedBox(1.12, 0.36, 0.14, 0.06, 3), chromeMat, 0, 0.62, 2.2);
      const gLedRing = getTorus(0.135, 0.024, 12, 22);
      for (const side of [-1, 1]) {
        addPart(getRoundedBox(0.36, 0.34, 0.14, 0.05, 3), darkTrimMat, side * 0.74, 0.84, 2.1);
        addPart(getSphere(0.11, 14, 12, 1.0, 1.0, 0.45), hlWarmMat, side * 0.74, 0.84, 2.15);
        addPart(gLedRing, hlMat, side * 0.74, 0.84, 2.17);
        // Flush Horizontal Rectangular G-Class Rear Ruby Taillights + White Reverse Lenses!
        addPart(getRoundedBox(0.36, 0.15, 0.12, 0.035, 2), darkTrimMat, side * 0.74, 0.72, -2.11);
        addPart(getRoundedBox(0.33, 0.12, 0.08, 0.025, 2), tlRubyGlassMat, side * 0.74, 0.72, -2.14);
        addPart(getRoundedBox(0.28, 0.04, 0.06, 0.012, 2), tlMat, side * 0.74, 0.745, -2.155);
        addPart(getRoundedBox(0.12, 0.032, 0.06, 0.01, 2), reverseLensIdleMat, side * 0.67, 0.695, -2.155);
        const gRev = addPart(
          getRoundedBox(0.12, 0.032, 0.062, 0.01, 2),
          reverseLampGlowMat,
          side * 0.67,
          0.695,
          -2.16
        );
        gRev.visible = false;
        reverseActiveMeshes.push(gRev);
      }

      addPart(getCyl(0.44, 0.44, 0.24, 24), bodyMat, 0.18, 1.08, -2.18, Math.PI / 2, 0, 0);
      addPart(getTorus(0.44, 0.035, 12, 26), chromeMat, 0.18, 1.08, -2.29);
    } else {
      /* --- OPEN-GREENHOUSE 3D CAR BODY, ROOF CAP + A/B/C PILLARS, DOORS, MIRRORS, GLASS & 3D COCKPIT --- */
      activeLoftedProfile = profile;
      addPart(getLoftedCarBodyGeo(profile), bodyMat, 0, 0, 0);
      addPart(
        getCarRoofAndPillarsGeo(profile),
        chassisId === 'mclaren_senna' ||
          chassisId === 'cyber_2099' ||
          chassisId === 'mclaren_p1' ||
          chassisId === 'koenigsegg_jesko' ||
          chassisId === 'pagani_huayra' ||
          chassisId === 'aston_valkyrie'
          ? carbonMat
          : bodyMat,
        0,
        0,
        0
      );
      addDetailedCockpitInterior(profile, profileKey, isPoliceUnit);
      addDoorsMirrorsAndWindowTrim(profile);

      // Visible 3D Mid-Engine V8/V12/W16 Bay under Rear Glass for Mid-Engine Exotics!
      if (
        chassisId === 'ferrari_458' ||
        chassisId === 'ferrari_458_glb' ||
        chassisId === 'lambo_huracan' ||
        chassisId === 'mclaren_720s' ||
        chassisId === 'mclaren_senna' ||
        chassisId === 'cyber_2099' ||
        chassisId === 'mclaren_p1' ||
        chassisId === 'koenigsegg_jesko' ||
        chassisId === 'pagani_huayra' ||
        chassisId === 'aston_valkyrie' ||
        chassisId === 'lambo_v12' ||
        chassisId === 'audi_r8_carbon' ||
        chassisId === 'omega_zero'
      ) {
        addMidEngineBay(
          profile,
          chassisId === 'lambo_v12' ||
            chassisId === 'omega_zero' ||
            chassisId === 'pagani_huayra' ||
            chassisId === 'aston_valkyrie'
        );
      }

      addPart(getCurvedGlassCanopyGeo(profile), glassMat, 0, 0, 0);

      // Undertray, Front Grille, Splitter, Side Skirts, Rear Venturi Diffuser & Surface-Anchored Exhausts
      const exhaustMode =
        chassisId === 'ferrari_458' ||
        chassisId === 'ferrari_458_glb' ||
        chassisId === 'honda_civic_tr'
          ? 'triple_center'
          : chassisId === 'mclaren_senna' ||
            chassisId === 'mclaren_720s' ||
            chassisId === 'lambo_huracan'
          ? 'top_dual'
          : chassisId === 'gtr_r35' ||
            chassisId === 'lambo_v12' ||
            chassisId === 'lambo_urus' ||
            chassisId === 'bmw_m3_cyber' ||
            chassisId === 'bmw_m4_comp' ||
            chassisId === 'bmw_x6m' ||
            chassisId === 'merc_amg_gt' ||
            chassisId === 'cadillac_escalade'
          ? 'quad'
          : 'dual';
      addAeroBumperDiffuserAndExhausts(profile, exhaustMode);
    }

    // 3D POLICE INTERCEPTOR PACKAGE (Ментовская машина NFS Most Wanted / Carbon!)
    if (isPoliceUnit) {
      const policeWhiteMat = cachedMat('shared_police_white_pbr', () =>
        new THREE.MeshPhysicalMaterial({
          color: 0xf8fafc,
          metalness: 0.35,
          roughness: 0.12,
          clearcoat: 1.0,
        })
      );
      const policeDoorLiveryMat = getServiceLiveryMaterial('police_door_livery');
      const policeDoorPlane = cachedGeo('police_door_livery_plane', () =>
        new THREE.PlaneGeometry(1.68, 0.42)
      );

      addPart(
        getSphere(0.58, 18, 12, 1.18, 0.08, 1.45),
        policeWhiteMat,
        0,
        profile.roofHeight - 0.01,
        -0.12
      );
      for (const side of [-1, 1]) {
        addPart(
          getSphere(0.58, 18, 12, 0.12, 0.56, 1.65),
          policeWhiteMat,
          side * (profile.halfWidth - 0.01),
          0.68,
          0.0
        );
        addPart(
          policeDoorPlane,
          policeDoorLiveryMat,
          side * (profile.halfWidth + 0.055),
          0.66,
          0.02,
          0,
          side === 1 ? Math.PI / 2 : -Math.PI / 2,
          0
        );
      }

      // Driver A-Pillar Adjustable Chrome Police Spotlight
      addPart(
        getCyl(0.065, 0.05, 0.12, 12),
        chromeMat,
        -profile.halfWidth * 0.88,
        profile.hoodHeight + 0.24,
        0.52,
        Math.PI / 2,
        0,
        0
      );
      addPart(
        getSphere(0.058, 10, 8, 1.0, 1.0, 0.4),
        hlMat,
        -profile.halfWidth * 0.88,
        profile.hoodHeight + 0.24,
        0.59
      );

      // Heavy-Duty Front Pit-Maneuver Police Push-Bumper anchored into nose
      const pNoseZ = getBodySurfaceZ(profile, 0, true);
      addPart(getRoundedBox(0.96, 0.1, 0.22, 0.04, 2), darkTrimMat, 0, 0.62, pNoseZ + 0.02);
      addPart(getRoundedBox(0.96, 0.1, 0.22, 0.04, 2), darkTrimMat, 0, 0.43, pNoseZ + 0.02);
      addPart(getRoundedBox(0.1, 0.46, 0.24, 0.04, 2), darkTrimMat, -0.38, 0.54, pNoseZ + 0.03);
      addPart(getRoundedBox(0.1, 0.46, 0.24, 0.04, 2), darkTrimMat, 0.38, 0.54, pNoseZ + 0.03);

      addRealisticEmergencyLightbar(
        profile.roofHeight + 0.075,
        -0.06,
        0.96,
        0.64,
        pNoseZ + 0.09
      );
    }

    const frontNoseZ = isGClassBody ? 2.2 : getBodySurfaceZ(profile, 0, true);
    const rearTailZ = isGClassBody ? -2.2 : getBodySurfaceZ(profile, 0, false);

    // Model-Specific Signature Luxury Details (All Flush-Recessed Into Exact Hull Skin!)
    let skipGenericHeadlights = isGClassBody;
    let skipGenericTaillights = isGClassBody;

    if (isAnyTaxi) {
      // 3-TIER TAXI FLEET WITH ILLUMINATED CHECKERED ROOF SIGNS ("ШАШЕЧКИ НА КРЫШЕ"):
      // 1) taxi_econ = Желтый Эконом, 2) taxi_cab = Белый Стандарт, 3) taxi_biz = Черный Бизнес
      const isBizTaxi = chassisId === 'taxi_biz';
      const isStdTaxi = chassisId === 'taxi_cab';
      const signY = profile.roofHeight + 0.095;
      const signZ = -0.05;
      const taxiSignMat = getServiceLiveryMaterial(
        isBizTaxi ? 'taxi_roof_biz' : isStdTaxi ? 'taxi_roof_std' : 'taxi_roof_sign'
      );

      addPart(
        getRoundedBox(0.86, 0.04, 0.24, 0.015, 2),
        isBizTaxi ? chromeMat : darkTrimMat,
        0,
        signY - 0.065,
        signZ
      );
      addPart(getRoundedBox(0.08, 0.05, 0.26, 0.015, 2), chromeMat, -0.32, signY - 0.065, signZ);
      addPart(getRoundedBox(0.08, 0.05, 0.26, 0.015, 2), chromeMat, 0.32, signY - 0.065, signZ);

      addPart(
        getRoundedBox(0.76, 0.17, 0.22, 0.05, 3),
        isBizTaxi ? darkTrimMat : amberSignalMat,
        0,
        signY,
        signZ
      );
      addPart(
        getRoundedBox(0.1, 0.16, 0.23, 0.04, 3),
        isBizTaxi ? chromeMat : darkTrimMat,
        -0.39,
        signY,
        signZ
      );
      addPart(
        getRoundedBox(0.1, 0.16, 0.23, 0.04, 3),
        isBizTaxi ? chromeMat : darkTrimMat,
        0.39,
        signY,
        signZ
      );

      const taxiSignFaceGeo = cachedGeo('taxi_roof_sign_face_plane', () =>
        new THREE.PlaneGeometry(0.68, 0.145)
      );
      addPart(taxiSignFaceGeo, taxiSignMat, 0, signY, signZ + 0.114);
      addPart(taxiSignFaceGeo, taxiSignMat, 0, signY, signZ - 0.114, 0, Math.PI, 0);

      // Economy & Standard taxis wear checkered side door bands; Business taxi keeps sleek executive black doors!
      if (!isBizTaxi) {
        const taxiDoorMat = getServiceLiveryMaterial(
          isStdTaxi ? 'taxi_door_std' : 'taxi_door_econ'
        );
        const taxiDoorPlane = cachedGeo('taxi_door_livery_plane', () =>
          new THREE.PlaneGeometry(1.82, 0.34)
        );
        for (const side of [-1, 1]) {
          addPart(
            taxiDoorPlane,
            taxiDoorMat,
            side * (profile.halfWidth + 0.052),
            0.62,
            0.0,
            0,
            side === 1 ? Math.PI / 2 : -Math.PI / 2,
            0
          );
        }
      } else {
        // Luxury Chrome Matrix Grille & Lower Trim on Black Business Taxi
        addPart(getRoundedBox(1.04, 0.36, 0.15, 0.05, 3), chromeMat, 0, 0.6, frontNoseZ - 0.05);
      }

      const greenFreeMat = cachedMat('shared_taxi_free_green', () =>
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      addPart(getRoundedBox(0.18, 0.06, 0.04, 0.015, 2), greenFreeMat, -0.42, 1.06, 0.62);

      if (!isBizTaxi) {
        addPart(getRoundedBox(0.92, 0.3, 0.14, 0.05, 3), carbonMat, 0, 0.56, frontNoseZ - 0.05);
        addPart(getRoundedBox(0.84, 0.24, 0.13, 0.04, 2), getRadiatorHoneycombMaterial(), 0, 0.56, frontNoseZ - 0.036);
      }
      addPart(getRoundedBox(1.36, 0.05, 0.12, 0.018, 2), chromeMat, 0, 0.84, rearTailZ + 0.048);
    } else if (chassisId === 'omega_zero') {
      // BUGATTI CHIRON: Two-Tone Carbon Haunch + Horseshoe Grille + 8-Eye Quad-LED Headlights + Full-Width LED Tail Blade!
      skipGenericHeadlights = true;
      skipGenericTaillights = true;
      addPart(
        getSphere(0.96, 24, 18, 1.04, 0.66, 1.18),
        secondaryDarkMat,
        0,
        0.74,
        -0.94
      );
      const horseshoeArch = getTorus(0.28, 0.048, 14, 28, Math.PI * 1.15);
      addPart(horseshoeArch, chromeMat, 0, 0.52, frontNoseZ - 0.015, 0, 0, -Math.PI * 0.075);
      addPart(getSphere(0.27, 14, 12, 0.9, 1.1, 0.24), getRadiatorHoneycombMaterial(), 0, 0.5, frontNoseZ - 0.045);
      for (const side of [-1, 1]) {
        const hx = side * 0.66;
        const hz = getBodySurfaceZ(profile, 0.66, true);
        const hyaw = getBodySurfaceYaw(profile, hx, true);
        addPart(getRoundedBox(0.42, 0.13, 0.16, 0.035, 3), carbonMat, hx, 0.62, hz - 0.052, 0.08, hyaw, 0);
        for (let q = 0; q < 4; q++) {
          const lx = (q - 1.5) * 0.082;
          addPart(
            getRoundedBox(0.058, 0.052, 0.06, 0.014, 2),
            hlMat,
            hx + lx * Math.cos(hyaw),
            0.62,
            hz - lx * Math.sin(hyaw) - 0.008,
            0.08,
            hyaw,
            0
          );
        }
        // Lower Chiron side radiator intakes flanking the horseshoe
        addPart(getRoundedBox(0.38, 0.16, 0.15, 0.035, 2), darkTrimMat, hx, 0.44, hz - 0.055, 0, hyaw, 0);
        addPart(getRoundedBox(0.32, 0.11, 0.13, 0.025, 2), getRadiatorHoneycombMaterial(), hx, 0.44, hz - 0.038, 0, hyaw, 0);
      }

      const cLineArch = getTorus(0.55, 0.045, 14, 28, Math.PI * 1.22);
      addPart(cLineArch, chromeMat, -1.01, 0.78, -0.08, 0, Math.PI / 2, -Math.PI * 0.61);
      addPart(cLineArch, chromeMat, 1.01, 0.78, -0.08, 0, Math.PI / 2, -Math.PI * 0.61);

      // Recessed Carbon Tail Cavity + Full-Width Curved Bugatti LED Light Blade + Reverse Pods
      addPart(getRoundedBox(1.56, 0.22, 0.18, 0.045, 3), carbonMat, 0, 0.81, rearTailZ + 0.075);
      addPart(getRoundedBox(1.48, 0.054, 0.12, 0.02, 2), tlMat, 0, 0.82, rearTailZ + 0.038);
      for (const side of [-1, 1]) {
        const rx = side * 0.52;
        const rz = getBodySurfaceZ(profile, 0.52, false);
        addPart(getRoundedBox(0.14, 0.03, 0.08, 0.01, 2), reverseLensIdleMat, rx, 0.75, rz + 0.025);
        const bugRev = addPart(getRoundedBox(0.14, 0.03, 0.082, 0.01, 2), reverseLampGlowMat, rx, 0.75, rz + 0.02);
        bugRev.visible = false;
        reverseActiveMeshes.push(bugRev);
      }
      const exhaustPipe = getCyl(0.075, 0.075, 0.24, 14);
      addPart(exhaustPipe, chromeMat, -0.18, 0.44, rearTailZ + 0.05, Math.PI / 2, 0, 0);
      addPart(exhaustPipe, chromeMat, 0.18, 0.44, rearTailZ + 0.05, Math.PI / 2, 0, 0);
    } else if (chassisId === 'audi_r8_carbon') {
      // AUDI R8 LE MANS QUATTRO: Flush Sideblades + Singleframe Honeycomb Grille + Side Intakes & Rear Vent Grilles
      addPart(getSphere(0.46, 18, 14, 0.22, 0.95, 1.38), carbonMat, -0.97, 0.82, -0.54);
      addPart(getSphere(0.46, 18, 14, 0.22, 0.95, 1.38), carbonMat, 0.97, 0.82, -0.54);
      addPart(getRoundedBox(0.92, 0.34, 0.15, 0.06, 3), chromeMat, 0, 0.52, frontNoseZ - 0.055);
      addPart(getRoundedBox(0.84, 0.28, 0.14, 0.05, 3), getRadiatorHoneycombMaterial(), 0, 0.52, frontNoseZ - 0.04);
      for (let r = -1.5; r <= 1.5; r += 1) {
        addPart(getTorus(0.048, 0.011, 8, 16), chromeMat, r * 0.068, 0.62, frontNoseZ + 0.008);
      }
      for (const side of [-1, 1]) {
        const fx = side * 0.68;
        const fz = getBodySurfaceZ(profile, 0.68, true);
        const fyaw = getBodySurfaceYaw(profile, fx, true);
        addPart(getRoundedBox(0.28, 0.18, 0.14, 0.03, 2), darkTrimMat, fx, 0.48, fz - 0.05, 0, fyaw, 0);
        addPart(getRoundedBox(0.24, 0.14, 0.13, 0.02, 2), getRadiatorHoneycombMaterial(), fx, 0.48, fz - 0.036, 0, fyaw, 0);
        const rx = side * 0.64;
        const rz = getBodySurfaceZ(profile, 0.64, false);
        const ryaw = getBodySurfaceYaw(profile, rx, false);
        addPart(getRoundedBox(0.38, 0.18, 0.14, 0.03, 2), darkTrimMat, rx, 0.64, rz + 0.055, 0, ryaw, 0);
        addPart(getRoundedBox(0.34, 0.14, 0.12, 0.02, 2), getRadiatorHoneycombMaterial(), rx, 0.64, rz + 0.038, 0, ryaw, 0);
      }
    } else if (chassisId === 'bentley_gt') {
      // BENTLEY CONTINENTAL GT: Chrome Matrix Grille + Twin Crystal Round Headlights + Elliptical Jewel Taillights
      skipGenericHeadlights = true;
      skipGenericTaillights = true;
      addPart(getRoundedBox(1.04, 0.42, 0.16, 0.06, 3), chromeMat, 0, 0.64, frontNoseZ - 0.055);
      addPart(getRoundedBox(0.96, 0.36, 0.15, 0.05, 3), getRadiatorHoneycombMaterial(), 0, 0.64, frontNoseZ - 0.04);
      addPart(getRoundedBox(0.025, 0.36, 0.14, 0.008, 2), chromeMat, 0, 0.64, frontNoseZ - 0.028);
      const crystalRingLarge = getTorus(0.125, 0.024, 12, 22);
      const crystalRingSmall = getTorus(0.088, 0.02, 12, 20);
      const ovalTailRing = getTorus(0.115, 0.024, 12, 22);
      for (const side of [-1, 1]) {
        const zIn = getBodySurfaceZ(profile, 0.64, true);
        const zOut = getBodySurfaceZ(profile, 0.86, true);
        const yawIn = getBodySurfaceYaw(profile, side * 0.64, true);
        const yawOut = getBodySurfaceYaw(profile, side * 0.86, true);
        addPart(getCyl(0.13, 0.13, 0.14, 18), darkTrimMat, side * 0.64, 0.7, zIn - 0.055, Math.PI / 2, 0, -yawIn);
        addPart(getSphere(0.105, 14, 10, 1.0, 1.0, 0.45), hlMat, side * 0.64, 0.7, zIn - 0.006, 0, yawIn, 0);
        addPart(crystalRingLarge, chromeMat, side * 0.64, 0.7, zIn + 0.004, 0, yawIn, 0);
        addPart(getCyl(0.095, 0.095, 0.14, 16), darkTrimMat, side * 0.86, 0.68, zOut - 0.055, Math.PI / 2, 0, -yawOut);
        addPart(getSphere(0.075, 12, 10, 1.0, 1.0, 0.45), hlWarmMat, side * 0.86, 0.68, zOut - 0.006, 0, yawOut, 0);
        addPart(crystalRingSmall, chromeMat, side * 0.86, 0.68, zOut + 0.004, 0, yawOut, 0);

        // Signature Bentley Elliptical Ruby Taillights with Chrome Bezel
        const rx = side * 0.68;
        const rz = getBodySurfaceZ(profile, 0.68, false);
        const ryaw = getBodySurfaceYaw(profile, rx, false);
        addPart(getSphere(0.18, 16, 12, 1.18, 0.52, 0.48), darkTrimMat, rx, 0.83, rz + 0.045, 0, ryaw, 0);
        addPart(getSphere(0.165, 14, 10, 1.14, 0.46, 0.35), tlRubyGlassMat, rx, 0.83, rz + 0.012, 0, ryaw, 0);
        addPart(ovalTailRing, tlMat, rx, 0.83, rz - 0.002, 0, ryaw, 0);
        addPart(getRoundedBox(0.12, 0.028, 0.06, 0.01, 2), reverseLensIdleMat, side * 0.48, 0.52, rearTailZ + 0.025);
        const bRev = addPart(getRoundedBox(0.12, 0.028, 0.062, 0.01, 2), reverseLampGlowMat, side * 0.48, 0.52, rearTailZ + 0.02);
        bRev.visible = false;
        reverseActiveMeshes.push(bRev);
      }
      addPart(getRoundedBox(1.42, 0.026, 0.1, 0.01, 2), chromeMat, 0, 0.68, rearTailZ + 0.042);
    } else if (chassisId === 'porsche_911') {
      // PORSCHE 911 TURBO S: Flush Oval 4-Point Matrix Headlights + Triple Front Cooling Intakes + Full-Width Rear Light Bar
      skipGenericHeadlights = true;
      skipGenericTaillights = true;
      const frogBezelGeo = getSphere(0.21, 18, 14, 0.78, 0.52, 1.12);
      const frogLensGeo = getSphere(0.185, 16, 12, 0.74, 0.46, 0.96);
      for (const side of [-1, 1]) {
        const fx = side * 0.68;
        const fz = getBodySurfaceZ(profile, 0.68, true) - 0.045;
        const fyaw = getBodySurfaceYaw(profile, fx, true);
        addPart(frogBezelGeo, darkTrimMat, fx, 0.7, fz - 0.022, 0.28, fyaw, 0);
        addPart(frogLensGeo, hlMat, fx, 0.71, fz, 0.28, fyaw, 0);
      }
      // Porsche 911 Turbo S 3-part lower active bumper louvers
      addPart(getRoundedBox(1.34, 0.16, 0.15, 0.035, 3), darkTrimMat, 0, 0.44, frontNoseZ - 0.052);
      addPart(getRoundedBox(1.26, 0.12, 0.13, 0.025, 2), getRadiatorHoneycombMaterial(), 0, 0.44, frontNoseZ - 0.036);
      // Rear deck vertical intercooler grille + full-width Porsche 911 LED light blade
      addPart(getRoundedBox(0.76, 0.07, 0.22, 0.02, 2), darkTrimMat, 0, 0.91, rearTailZ + 0.28, -0.18, 0, 0);
      addPart(getRoundedBox(1.52, 0.1, 0.16, 0.03, 3), darkTrimMat, 0, 0.8, rearTailZ + 0.068);
      addPart(getRoundedBox(1.46, 0.048, 0.11, 0.02, 2), tlMat, 0, 0.8, rearTailZ + 0.032);
      for (const side of [-1, 1]) {
        const rx = side * 0.62;
        const rz = getBodySurfaceZ(profile, 0.62, false);
        const ryaw = getBodySurfaceYaw(profile, rx, false);
        addPart(getRoundedBox(0.32, 0.085, 0.12, 0.025, 2), tlRubyGlassMat, rx, 0.8, rz + 0.028, 0, ryaw, 0);
        addPart(getRoundedBox(0.11, 0.026, 0.08, 0.01, 2), reverseLensIdleMat, rx, 0.755, rz + 0.024, 0, ryaw, 0);
        const pRev = addPart(getRoundedBox(0.11, 0.026, 0.082, 0.01, 2), reverseLampGlowMat, rx, 0.755, rz + 0.018, 0, ryaw, 0);
        pRev.visible = false;
        reverseActiveMeshes.push(pRev);
      }
    } else if (chassisId === 'gtr_r35') {
      // NISSAN GT-R R35 NISMO: Deep V-Motion Honeycomb Grille + 4 Iconic Round Ruby Ring Taillights Seated in Rear Fascia!
      skipGenericTaillights = true;
      addPart(getRoundedBox(0.98, 0.38, 0.16, 0.05, 3), carbonMat, 0, 0.56, frontNoseZ - 0.055);
      addPart(getRoundedBox(0.9, 0.32, 0.14, 0.04, 2), getRadiatorHoneycombMaterial(), 0, 0.56, frontNoseZ - 0.04);
      addPart(getRoundedBox(0.86, 0.042, 0.15, 0.015, 2), chromeMat, 0, 0.54, frontNoseZ - 0.026);
      addPart(getRoundedBox(0.11, 0.055, 0.06, 0.012, 2), redCaliperMat, 0, 0.64, frontNoseZ + 0.004);
      const gtrRingOuter = getTorus(0.098, 0.028, 12, 20);
      const gtrRingInner = getTorus(0.078, 0.024, 12, 18);
      addPart(getRoundedBox(1.58, 0.22, 0.15, 0.04, 3), bodyMat, 0, 0.8, rearTailZ + 0.078);
      for (const side of [-1, 1]) {
        const zOuter = getBodySurfaceZ(profile, 0.72, false);
        const zInner = getBodySurfaceZ(profile, 0.47, false);
        const yawOuter = getBodySurfaceYaw(profile, side * 0.72, false);
        const yawInner = getBodySurfaceYaw(profile, side * 0.47, false);
        addPart(getCyl(0.112, 0.112, 0.15, 18), carbonMat, side * 0.72, 0.8, zOuter + 0.062, Math.PI / 2, 0, 0);
        addPart(getCyl(0.09, 0.09, 0.15, 16), carbonMat, side * 0.47, 0.79, zInner + 0.062, Math.PI / 2, 0, 0);
        addPart(gtrRingOuter, tlMat, side * 0.72, 0.8, zOuter + 0.004, 0, yawOuter, 0);
        addPart(gtrRingInner, tlMat, side * 0.47, 0.79, zInner + 0.004, 0, yawInner, 0);
        addPart(getSphere(0.045, 10, 8, 1.0, 1.0, 0.4), reverseLensIdleMat, side * 0.47, 0.79, zInner + 0.006);
        const r35Rev = addPart(
          getSphere(0.048, 10, 8, 1.0, 1.0, 0.45),
          reverseLampGlowMat,
          side * 0.47,
          0.79,
          zInner
        );
        r35Rev.visible = false;
        reverseActiveMeshes.push(r35Rev);
      }
    } else if (chassisId === 'bmw_m3_cyber') {
      // BMW M3 GTR E46: Twin Chrome Kidney Grilles with Vertical Slats + M3 GTR Front Air Dam & Fog Pods
      for (const side of [-1, 1]) {
        const kz = getBodySurfaceZ(profile, 0.19, true);
        addPart(getRoundedBox(0.3, 0.21, 0.14, 0.05, 3), chromeMat, side * 0.19, 0.65, kz - 0.055);
        addPart(getRoundedBox(0.25, 0.16, 0.13, 0.04, 2), darkTrimMat, side * 0.19, 0.65, kz - 0.04);
        for (let s = -2; s <= 2; s++) {
          addPart(getRoundedBox(0.014, 0.14, 0.12, 0.005, 1), chromeMat, side * 0.19 + s * 0.042, 0.65, kz - 0.032);
        }
        const fz = getBodySurfaceZ(profile, 0.72, true);
        addPart(getSphere(0.052, 10, 8, 1.0, 1.0, 0.45), hlWarmMat, side * 0.72, 0.44, fz - 0.01);
      }
    } else if (chassisId === 'bmw_m4_comp' || chassisId === 'bmw_x6m') {
      // BMW M4 COMPETITION / X6M: Tall Frameless Twin Kidney Grilles with Horizontal M Bars + M Corner Curtains
      const mY = chassisId === 'bmw_x6m' ? 0.78 : 0.58;
      const mH = chassisId === 'bmw_x6m' ? 0.42 : 0.44;
      for (const side of [-1, 1]) {
        const kz = getBodySurfaceZ(profile, 0.15, true);
        addPart(getRoundedBox(0.25, mH, 0.15, 0.05, 3), darkTrimMat, side * 0.155, mY, kz - 0.055);
        addPart(getRoundedBox(0.21, mH - 0.05, 0.14, 0.04, 2), carbonMat, side * 0.155, mY, kz - 0.042);
        for (let b = -2; b <= 2; b++) {
          addPart(getRoundedBox(0.19, 0.018, 0.13, 0.006, 1), chromeMat, side * 0.155, mY + b * 0.065, kz - 0.032);
        }
        const cx = side * 0.74;
        const cz = getBodySurfaceZ(profile, 0.74, true);
        const cyaw = getBodySurfaceYaw(profile, cx, true);
        addPart(getRoundedBox(0.22, 0.24, 0.14, 0.03, 2), carbonMat, cx, mY - 0.08, cz - 0.05, 0, cyaw, 0);
      }
    } else if (chassisId === 'merc_amg_gt') {
      // MERCEDES-AMG GT 63 S: Panamericana Vertical-Slat Grille + AMG Jet-Wing Bumper Intakes + Slim Rear Strip
      addPart(getRoundedBox(1.14, 0.32, 0.16, 0.06, 3), carbonMat, 0, 0.54, frontNoseZ - 0.06);
      for (let s = -4; s <= 4; s++) {
        const sx = s * 0.11;
        const sz = getBodySurfaceZ(profile, Math.abs(sx), true);
        addPart(getRoundedBox(0.02, 0.26, 0.12, 0.008, 2), chromeMat, sx, 0.54, sz - 0.045);
      }
      addPart(getTorus(0.095, 0.018, 10, 20), chromeMat, 0, 0.55, frontNoseZ + 0.005);
      addPart(getRoundedBox(1.42, 0.048, 0.12, 0.018, 2), tlMat, 0, 0.86, rearTailZ + 0.042);
    } else if (chassisId === 'audi_rs6_avant') {
      // AUDI RS6 AVANT: Singleframe Honeycomb Grille + 4 Rings + RS Triangular Intakes + Wagon Roof Rails & Rear Strip
      addPart(getRoundedBox(1.08, 0.38, 0.16, 0.06, 3), darkTrimMat, 0, 0.56, frontNoseZ - 0.06);
      addPart(getRoundedBox(1.0, 0.32, 0.14, 0.05, 2), getRadiatorHoneycombMaterial(), 0, 0.56, frontNoseZ - 0.045);
      for (let r = -1.5; r <= 1.5; r += 1) {
        addPart(getTorus(0.048, 0.011, 8, 16), chromeMat, r * 0.068, 0.67, frontNoseZ + 0.006);
      }
      for (const side of [-1, 1]) {
        const fx = side * 0.74;
        const fz = getBodySurfaceZ(profile, 0.74, true);
        const fyaw = getBodySurfaceYaw(profile, fx, true);
        addPart(getRoundedBox(0.28, 0.22, 0.14, 0.03, 2), chromeMat, fx, 0.49, fz - 0.052, 0, fyaw, 0);
        addPart(getRoundedBox(0.23, 0.17, 0.13, 0.02, 2), getRadiatorHoneycombMaterial(), fx, 0.49, fz - 0.038, 0, fyaw, 0);
        addPart(
          getRoundedBox(0.045, 0.055, 1.92, 0.02, 2),
          chromeMat,
          side * 0.66,
          profile.roofHeight + 0.035,
          -0.46
        );
      }
      addPart(getRoundedBox(1.42, 0.035, 0.11, 0.012, 2), chromeMat, 0, 0.88, rearTailZ + 0.045);
    } else if (chassisId === 'porsche_taycan' || chassisId === 'porsche_cayenne') {
      // PORSCHE TAYCAN / CAYENNE GT: Flush 4-Point Matrix LED Headlights + Air Curtains + Full-Width Rear Strip
      skipGenericHeadlights = true;
      const hY = chassisId === 'porsche_cayenne' ? 0.88 : 0.66;
      const tY = chassisId === 'porsche_cayenne' ? 1.02 : 0.85;
      if (chassisId === 'porsche_cayenne') {
        addPart(getRoundedBox(1.28, 0.28, 0.16, 0.05, 3), darkTrimMat, 0, 0.62, frontNoseZ - 0.055);
        addPart(getRoundedBox(1.2, 0.22, 0.14, 0.04, 2), getRadiatorHoneycombMaterial(), 0, 0.62, frontNoseZ - 0.04);
      }
      for (const side of [-1, 1]) {
        const hx = side * 0.68;
        const hz = getBodySurfaceZ(profile, 0.68, true);
        const hyaw = getBodySurfaceYaw(profile, hx, true);
        addPart(getRoundedBox(0.36, 0.14, 0.16, 0.04, 3), carbonMat, hx, hY, hz - 0.052, 0.14, hyaw, 0);
        addPart(getRoundedBox(0.3, 0.09, 0.08, 0.025, 2), hlMat, hx, hY, hz - 0.008, 0.14, hyaw, 0);
        // Taycan / Cayenne vertical aero air-curtain blade below headlight
        addPart(getRoundedBox(0.055, 0.22, 0.12, 0.015, 2), darkTrimMat, side * 0.8, hY - 0.12, hz - 0.045, 0, hyaw, 0);
      }
      addPart(getRoundedBox(1.48, 0.09, 0.15, 0.025, 2), darkTrimMat, 0, tY, rearTailZ + 0.072);
      addPart(getRoundedBox(1.42, 0.046, 0.1, 0.018, 2), tlMat, 0, tY, rearTailZ + 0.038);
    } else if (chassisId === 'lambo_urus') {
      // LAMBORGHINI URUS PERFORMANTE: Wide Hexagonal Y-Vane Front Bumper Grille + Y-Signature Lights & Rear Fascia!
      addPart(getRoundedBox(1.46, 0.36, 0.16, 0.05, 3), darkTrimMat, 0, 0.58, frontNoseZ - 0.055);
      addPart(getRoundedBox(1.38, 0.3, 0.14, 0.04, 2), getRadiatorHoneycombMaterial(), 0, 0.58, frontNoseZ - 0.04);
      for (const side of [-1, 1]) {
        addPart(getRoundedBox(0.045, 0.32, 0.14, 0.012, 2), bodyMat, side * 0.38, 0.58, frontNoseZ - 0.032, 0, 0, side * 0.26);
        const rx = side * 0.76;
        const rz = getBodySurfaceZ(profile, 0.76, false);
        const ryaw = getBodySurfaceYaw(profile, rx, false);
        addPart(getRoundedBox(0.28, 0.18, 0.14, 0.03, 2), darkTrimMat, rx, 0.62, rz + 0.055, 0, ryaw, 0);
        addPart(getRoundedBox(0.22, 0.13, 0.12, 0.02, 2), getRadiatorHoneycombMaterial(), rx, 0.62, rz + 0.038, 0, ryaw, 0);
      }
      addPart(getRoundedBox(1.56, 0.08, 0.14, 0.025, 2), darkTrimMat, 0, 1.02, rearTailZ + 0.068);
      addPart(getRoundedBox(1.48, 0.038, 0.1, 0.014, 2), tlMat, 0, 1.02, rearTailZ + 0.036);
    } else if (chassisId === 'range_rover_sv') {
      // RANGE ROVER SV: Floating Black Roof + Chrome Matrix Grille + Satin Bumper Intake + Gloss-Black Tail Lamps
      skipGenericTaillights = true;
      addPart(
        getRoundedBox(profile.halfWidth * 1.62, 0.09, 2.35, 0.04, 3),
        secondaryDarkMat,
        0,
        profile.roofHeight - 0.02,
        -0.48
      );
      addPart(getRoundedBox(1.18, 0.28, 0.16, 0.05, 3), chromeMat, 0, 0.96, frontNoseZ - 0.055);
      addPart(getRoundedBox(1.1, 0.22, 0.15, 0.04, 2), getRadiatorHoneycombMaterial(), 0, 0.96, frontNoseZ - 0.04);
      addPart(getRoundedBox(1.42, 0.14, 0.15, 0.035, 2), chromeMat, 0, 0.58, frontNoseZ - 0.052);
      addPart(getRoundedBox(1.34, 0.09, 0.14, 0.025, 2), darkTrimMat, 0, 0.58, frontNoseZ - 0.038);
      addPart(getRoundedBox(1.66, 0.09, 0.14, 0.03, 2), darkTrimMat, 0, 1.18, rearTailZ + 0.065);
      for (const side of [-1, 1]) {
        const tx = side * 0.84;
        const tz = getBodySurfaceZ(profile, 0.84, false);
        const tyaw = getBodySurfaceYaw(profile, tx, false);
        addPart(getRoundedBox(0.16, 0.46, 0.15, 0.035, 2), darkTrimMat, tx, 1.06, tz + 0.06, 0, tyaw, 0);
        addPart(getRoundedBox(0.11, 0.38, 0.08, 0.025, 2), tlMat, tx, 1.08, tz + 0.015, 0, tyaw, 0);
        addPart(getRoundedBox(0.09, 0.05, 0.08, 0.015, 2), reverseLensIdleMat, tx, 0.86, tz + 0.015, 0, tyaw, 0);
        const rrRev = addPart(
          getRoundedBox(0.09, 0.05, 0.082, 0.015, 2),
          reverseLampGlowMat,
          tx,
          0.86,
          tz + 0.01,
          0,
          tyaw,
          0
        );
        rrRev.visible = false;
        reverseActiveMeshes.push(rrRev);
      }
    } else if (chassisId === 'cadillac_escalade') {
      // CADILLAC ESCALADE-V: Flush Shield Grille + Recessed Vertical Front & Rear LED Blades + Tailgate Spear
      skipGenericHeadlights = true;
      skipGenericTaillights = true;
      addPart(getRoundedBox(1.26, 0.48, 0.16, 0.06, 3), chromeMat, 0, 0.88, frontNoseZ - 0.055);
      addPart(getRoundedBox(1.16, 0.4, 0.15, 0.05, 2), getRadiatorHoneycombMaterial(), 0, 0.88, frontNoseZ - 0.042);
      addPart(getRoundedBox(1.48, 0.06, 0.12, 0.02, 2), chromeMat, 0, 1.04, rearTailZ + 0.052);
      for (const side of [-1, 1]) {
        const fx = side * 0.88;
        const fz = getBodySurfaceZ(profile, 0.88, true);
        const fyaw = getBodySurfaceYaw(profile, fx, true);
        addPart(getRoundedBox(0.14, 0.54, 0.15, 0.03, 2), darkTrimMat, fx, 0.82, fz - 0.055, 0, fyaw, 0);
        addPart(getRoundedBox(0.085, 0.48, 0.08, 0.02, 2), hlMat, fx, 0.82, fz - 0.01, 0, fyaw, 0);
        addPart(getRoundedBox(0.28, 0.07, 0.12, 0.02, 2), hlWarmMat, side * 0.72, 1.06, fz - 0.02, 0, fyaw, 0);

        const rx = side * 0.88;
        const rz = getBodySurfaceZ(profile, 0.88, false);
        const ryaw = getBodySurfaceYaw(profile, rx, false);
        addPart(getRoundedBox(0.14, 0.78, 0.15, 0.03, 2), darkTrimMat, rx, 1.2, rz + 0.06, 0, ryaw, 0);
        addPart(getRoundedBox(0.085, 0.7, 0.08, 0.02, 2), tlMat, rx, 1.22, rz + 0.015, 0, ryaw, 0);
        addPart(getRoundedBox(0.085, 0.06, 0.08, 0.015, 2), reverseLensIdleMat, rx, 0.84, rz + 0.015, 0, ryaw, 0);
        const escRev = addPart(
          getRoundedBox(0.085, 0.06, 0.082, 0.015, 2),
          reverseLampGlowMat,
          rx,
          0.84,
          rz + 0.01,
          0,
          ryaw,
          0
        );
        escRev.visible = false;
        reverseActiveMeshes.push(escRev);
      }
    } else if (chassisId === 'mclaren_720s') {
      // MCLAREN 720S: Signature Carbon Teardrop "Eye-Socket" Headlights + Open Mesh Rear Fascia & Curved LED Blades
      skipGenericHeadlights = true;
      addPart(getSphere(0.34, 14, 10, 0.24, 0.58, 1.38), carbonMat, -0.96, 0.66, -0.34);
      addPart(getSphere(0.34, 14, 10, 0.24, 0.58, 1.38), carbonMat, 0.96, 0.66, -0.34);
      for (const side of [-1, 1]) {
        const hx = side * 0.68;
        const hz = getBodySurfaceZ(profile, 0.68, true);
        const hyaw = getBodySurfaceYaw(profile, hx, true);
        addPart(getSphere(0.22, 16, 12, 0.92, 0.42, 0.72), darkTrimMat, hx, 0.58, hz - 0.048, 0.14, hyaw, 0);
        addPart(getRoundedBox(0.34, 0.03, 0.09, 0.012, 2), hlMat, hx, 0.585, hz - 0.006, 0.14, hyaw, 0);
        addPart(getSphere(0.058, 12, 10, 1.1, 0.7, 0.55), hlWarmMat, hx - side * 0.06, 0.59, hz - 0.012, 0.14, hyaw, 0);
      }
      addPart(getRoundedBox(1.48, 0.18, 0.15, 0.035, 3), getRadiatorHoneycombMaterial(), 0, 0.8, rearTailZ + 0.068);
      addPart(getRoundedBox(1.42, 0.042, 0.11, 0.016, 2), tlMat, 0, 0.83, rearTailZ + 0.036);
    } else if (chassisId === 'lambo_huracan') {
      // LAMBORGHINI HURACÁN EVO: Hexagonal Front Y-Aero Intakes + Full-Width Open Rear Honeycomb Fascia & Y-Taillights
      addPart(getSphere(0.34, 14, 10, 0.24, 0.58, 1.38), carbonMat, -0.96, 0.66, -0.34);
      addPart(getSphere(0.34, 14, 10, 0.24, 0.58, 1.38), carbonMat, 0.96, 0.66, -0.34);
      for (const side of [-1, 1]) {
        const fx = side * 0.56;
        const fz = getBodySurfaceZ(profile, 0.56, true);
        const fyaw = getBodySurfaceYaw(profile, fx, true);
        addPart(getRoundedBox(0.42, 0.15, 0.15, 0.03, 2), darkTrimMat, fx, 0.43, fz - 0.052, 0, fyaw, 0);
        addPart(getRoundedBox(0.36, 0.11, 0.13, 0.02, 2), getRadiatorHoneycombMaterial(), fx, 0.43, fz - 0.036, 0, fyaw, 0);
        addPart(getRoundedBox(0.18, 0.03, 0.12, 0.01, 2), bodyMat, fx, 0.43, fz - 0.025, 0, fyaw, side * 0.32);
      }
      addPart(getRoundedBox(1.52, 0.18, 0.15, 0.035, 3), getRadiatorHoneycombMaterial(), 0, 0.8, rearTailZ + 0.068);
      addPart(getRoundedBox(1.4, 0.045, 0.11, 0.018, 2), tlMat, 0, 0.83, rearTailZ + 0.038);
    } else if (chassisId === 'aston_db12') {
      // ASTON MARTIN DB12: Wide Iconic Chrome Vane Grille + Hood Vents + Full-Width Swan-Wing LED Tail Blade
      addPart(getRoundedBox(1.16, 0.34, 0.16, 0.07, 3), chromeMat, 0, 0.52, frontNoseZ - 0.06);
      addPart(getRoundedBox(1.08, 0.28, 0.15, 0.05, 2), darkTrimMat, 0, 0.52, frontNoseZ - 0.048);
      for (let v = -2; v <= 2; v++) {
        addPart(getRoundedBox(1.04, 0.02, 0.14, 0.008, 2), chromeMat, 0, 0.52 + v * 0.052, frontNoseZ - 0.035);
      }
      addPart(getRoundedBox(1.44, 0.042, 0.11, 0.016, 2), tlMat, 0, 0.86, rearTailZ + 0.042);
    } else if (
      chassisId === 'toyota_supra' ||
      chassisId === 'lexus_lc500' ||
      chassisId === 'honda_civic_tr' ||
      chassisId === 'kia_stinger_gt'
    ) {
      if (chassisId === 'lexus_lc500') {
        addPart(getRoundedBox(0.96, 0.42, 0.16, 0.06, 3), chromeMat, 0, 0.52, frontNoseZ - 0.06);
        addPart(getRoundedBox(0.86, 0.36, 0.15, 0.05, 2), getRadiatorHoneycombMaterial(), 0, 0.52, frontNoseZ - 0.045);
        for (const side of [-1, 1]) {
          const cz = getBodySurfaceZ(profile, 0.76, true);
          addPart(getRoundedBox(0.045, 0.22, 0.12, 0.012, 2), darkTrimMat, side * 0.76, 0.54, cz - 0.045);
        }
      } else if (chassisId === 'honda_civic_tr') {
        addPart(getRoundedBox(1.02, 0.19, 0.15, 0.04, 2), carbonMat, 0, 0.62, frontNoseZ - 0.055);
        addPart(getRoundedBox(0.94, 0.14, 0.14, 0.03, 2), getRadiatorHoneycombMaterial(), 0, 0.62, frontNoseZ - 0.04);
        addPart(getSphere(0.045, 10, 8, 1.1, 1.1, 0.35), redCaliperMat, 0, 0.62, frontNoseZ + 0.006);
        addPart(getRoundedBox(1.4, 0.046, 0.11, 0.018, 2), tlMat, 0, 0.86, rearTailZ + 0.042);
      } else if (chassisId === 'kia_stinger_gt') {
        addPart(getRoundedBox(1.06, 0.21, 0.15, 0.05, 2), chromeMat, 0, 0.6, frontNoseZ - 0.055);
        addPart(getRoundedBox(0.98, 0.15, 0.14, 0.035, 2), getRadiatorHoneycombMaterial(), 0, 0.6, frontNoseZ - 0.04);
        addPart(getRoundedBox(1.4, 0.045, 0.12, 0.018, 2), tlMat, 0, 0.87, rearTailZ + 0.042);
      } else {
        // TOYOTA GR SUPRA A90: Triple Mesh Front Bumper Intakes + Central F1 Nose Cone + Integrated Ducktail & F1 Rain Pod
        addPart(getRoundedBox(0.56, 0.18, 0.15, 0.04, 3), darkTrimMat, 0, 0.44, frontNoseZ - 0.052);
        addPart(getRoundedBox(0.5, 0.14, 0.13, 0.03, 2), getRadiatorHoneycombMaterial(), 0, 0.44, frontNoseZ - 0.036);
        for (const side of [-1, 1]) {
          const sx = side * 0.58;
          const sz = getBodySurfaceZ(profile, 0.58, true);
          const syaw = getBodySurfaceYaw(profile, sx, true);
          addPart(getRoundedBox(0.34, 0.17, 0.15, 0.035, 2), darkTrimMat, sx, 0.45, sz - 0.05, 0, syaw, 0);
          addPart(getRoundedBox(0.28, 0.13, 0.13, 0.025, 2), getRadiatorHoneycombMaterial(), sx, 0.45, sz - 0.035, 0, syaw, 0);
        }
        addPart(getSphere(0.42, 18, 10, 1.85, 0.16, 0.38), bodyMat, 0, profile.deckHeight + 0.035, rearTailZ + 0.12, -0.22, 0, 0);
        addPart(getRoundedBox(0.12, 0.085, 0.1, 0.02, 2), tlMat, 0, 0.41, rearTailZ + 0.042);
      }
    } else if (chassisId === 'dodge_charger') {
      // DODGE CHARGER SRT HELLCAT WIDEBODY: Recessed SRT Mail-Slot Grille + Menacing Amber/White C-DRL + Full-Width Racetrack LED Tail!
      skipGenericHeadlights = true;
      skipGenericTaillights = true;
      addPart(getRoundedBox(1.38, 0.19, 0.16, 0.04, 3), darkTrimMat, 0, 0.68, frontNoseZ - 0.055);
      addPart(getRoundedBox(1.3, 0.14, 0.14, 0.03, 2), getRadiatorHoneycombMaterial(), 0, 0.68, frontNoseZ - 0.04);
      for (const side of [-1, 1]) {
        const hx = side * 0.66;
        const hz = getBodySurfaceZ(profile, 0.66, true);
        const hyaw = getBodySurfaceYaw(profile, hx, true);
        addPart(getRoundedBox(0.36, 0.16, 0.16, 0.035, 2), darkTrimMat, hx, 0.68, hz - 0.052, 0.06, hyaw, 0);
        addPart(getTorus(0.068, 0.018, 10, 20), side < 0 ? hlMat : amberSignalMat, hx + side * 0.04, 0.68, hz - 0.006, 0, hyaw, 0);
        addPart(getSphere(0.052, 12, 10, 1.0, 1.0, 0.45), hlMat, hx + side * 0.04, 0.68, hz - 0.008, 0, hyaw, 0);
      }
      // Iconic Full-Width Dodge Charger Racetrack LED Rear Taillight Ring!
      addPart(getRoundedBox(1.64, 0.22, 0.16, 0.05, 3), darkTrimMat, 0, 0.82, rearTailZ + 0.068);
      addPart(getRoundedBox(1.56, 0.17, 0.11, 0.045, 3), tlMat, 0, 0.82, rearTailZ + 0.036);
      addPart(getRoundedBox(1.44, 0.09, 0.12, 0.025, 2), darkTrimMat, 0, 0.82, rearTailZ + 0.03);
      for (const side of [-1, 1]) {
        addPart(getRoundedBox(0.18, 0.035, 0.125, 0.01, 2), reverseLensIdleMat, side * 0.46, 0.82, rearTailZ + 0.028);
        const chRev = addPart(getRoundedBox(0.18, 0.035, 0.128, 0.01, 2), reverseLampGlowMat, side * 0.46, 0.82, rearTailZ + 0.022);
        chRev.visible = false;
        reverseActiveMeshes.push(chRev);
      }
    } else if (chassisId === 'ae86_neo') {
      // TOYOTA SPRINTER TRUENO AE86: Panda Two-Tone Bumpers + Pop-Up Hood Pods + JDM Fog Lights + Two-Tone Redline Rear Panel!
      skipGenericTaillights = true;
      addPart(getRoundedBox(1.66, 0.22, 0.22, 0.045, 3), darkTrimMat, 0, 0.44, frontNoseZ - 0.065);
      addPart(getRoundedBox(0.88, 0.12, 0.15, 0.025, 2), carbonMat, 0, 0.58, frontNoseZ - 0.048);
      for (const side of [-1, 1]) {
        const fx = side * 0.56;
        const fz = getBodySurfaceZ(profile, 0.56, true);
        addPart(getRoundedBox(0.28, 0.045, 0.24, 0.015, 2), darkTrimMat, side * 0.62, profile.hoodHeight - 0.02, fz - 0.14, 0.16, 0, 0);
        addPart(getRoundedBox(0.18, 0.09, 0.1, 0.02, 2), amberSignalMat, fx, 0.45, fz - 0.008);
      }
      // Classic AE86 Horizontal Two-Tone Red/Amber Taillight Panel & Black Center Garnish
      addPart(getRoundedBox(1.64, 0.22, 0.22, 0.045, 3), darkTrimMat, 0, 0.45, rearTailZ + 0.075);
      addPart(getRoundedBox(1.52, 0.19, 0.14, 0.03, 2), darkTrimMat, 0, 0.78, rearTailZ + 0.062);
      for (const side of [-1, 1]) {
        const rx = side * 0.52;
        const rz = getBodySurfaceZ(profile, 0.52, false);
        addPart(getRoundedBox(0.42, 0.09, 0.1, 0.02, 2), tlMat, rx, 0.81, rz + 0.028);
        addPart(getRoundedBox(0.26, 0.065, 0.1, 0.015, 2), amberSignalMat, rx + side * 0.08, 0.74, rz + 0.028);
        addPart(getRoundedBox(0.14, 0.065, 0.1, 0.015, 2), reverseLensIdleMat, rx - side * 0.12, 0.74, rz + 0.028);
        const aeRev = addPart(getRoundedBox(0.14, 0.065, 0.104, 0.015, 2), reverseLampGlowMat, rx - side * 0.12, 0.74, rz + 0.022);
        aeRev.visible = false;
        reverseActiveMeshes.push(aeRev);
      }
    } else if (chassisId === 'ferrari_458' || chassisId === 'ferrari_458_glb') {
      // FERRARI 458 ITALIA (Solid Procedural Fallback while Draco CAD GLB streams in)
      skipGenericHeadlights = true;
      skipGenericTaillights = true;
      addPart(getRoundedBox(1.24, 0.18, 0.16, 0.04, 3), darkTrimMat, 0, 0.44, frontNoseZ - 0.052);
      addPart(getRoundedBox(1.16, 0.14, 0.14, 0.03, 2), getRadiatorHoneycombMaterial(), 0, 0.44, frontNoseZ - 0.036);
      addPart(getRoundedBox(0.32, 0.035, 0.18, 0.012, 2), carbonMat, -0.32, 0.43, frontNoseZ - 0.028, 0, 0.18, 0);
      addPart(getRoundedBox(0.32, 0.035, 0.18, 0.012, 2), carbonMat, 0.32, 0.43, frontNoseZ - 0.028, 0, -0.18, 0);
      addPart(getSphere(0.045, 10, 8, 0.8, 1.1, 0.3), goldMat, 0, 0.56, frontNoseZ + 0.008);
      addPart(getSphere(0.048, 10, 8, 0.3, 1.15, 0.85), goldMat, -0.98, 0.76, 0.88);
      addPart(getSphere(0.048, 10, 8, 0.3, 1.15, 0.85), goldMat, 0.98, 0.76, 0.88);
      const bladeHousingGeo = getRoundedBox(0.14, 0.09, 0.48, 0.03, 3);
      const bladeGeo = getRoundedBox(0.09, 0.055, 0.44, 0.022, 3);
      for (const side of [-1, 1]) {
        const hx = side * 0.74;
        const hz = getBodySurfaceZ(profile, 0.74, true);
        const hyaw = getBodySurfaceYaw(profile, hx, true);
        addPart(bladeHousingGeo, darkTrimMat, hx, 0.65, hz - 0.14, 0.22, hyaw, 0);
        addPart(bladeGeo, hlMat, hx, 0.66, hz - 0.11, 0.22, hyaw, 0);
      }
      addPart(getRoundedBox(0.16, 0.05, 0.78, 0.02, 2), carbonMat, -0.44, 0.94, -0.84, -0.14, 0, 0);
      addPart(getRoundedBox(0.16, 0.05, 0.78, 0.02, 2), carbonMat, 0.44, 0.94, -0.84, -0.14, 0, 0);
      // Full-width Ferrari 458 Rear Mesh Grille + Circular Twin Taillight Pods
      addPart(getRoundedBox(1.42, 0.15, 0.14, 0.03, 2), getRadiatorHoneycombMaterial(), 0, 0.81, rearTailZ + 0.065);
      const podGeo = getCyl(0.105, 0.115, 0.16, 18);
      for (const side of [-1, 1]) {
        const pz = getBodySurfaceZ(profile, 0.74, false);
        addPart(getCyl(0.122, 0.125, 0.16, 18), carbonMat, side * 0.74, 0.82, pz + 0.062, Math.PI / 2, 0, 0);
        addPart(podGeo, tlMat, side * 0.74, 0.82, pz + 0.026, Math.PI / 2, 0, 0);
      }
    } else if (
      chassisId === 'mclaren_senna' ||
      chassisId === 'cyber_2099' ||
      chassisId === 'mclaren_p1' ||
      chassisId === 'koenigsegg_jesko' ||
      chassisId === 'pagani_huayra' ||
      chassisId === 'aston_valkyrie'
    ) {
      skipGenericHeadlights = true;
      skipGenericTaillights = true;
      addTrackHypercarAeroDetails({
        chassisId,
        halfLength: profile.halfLength,
        halfWidth: profile.halfWidth,
        noseHeight: profile.noseHeight,
        hoodHeight: profile.hoodHeight,
        roofHeight: profile.roofHeight,
        deckHeight: profile.deckHeight,
        getFrontSurfaceZ: (ax) => getBodySurfaceZ(profile, ax, true),
        getRearSurfaceZ: (ax) => getBodySurfaceZ(profile, ax, false),
        addPart,
        getRoundedBox,
        getSphere,
        getCyl,
        getTorus,
        bodyMat,
        carbonMat,
        darkTrimMat,
        goldMat,
        glassMat,
        chromeMat,
        vinylMat,
        hlMat,
        tlMat,
        neonMat,
        cockpitLeatherMat,
      });
    } else if (chassisId === 'lambo_v12') {
      // LAMBORGHINI AVENTADOR SVJ V12: Twin Hexagonal Front Aero Intakes + Engine Louvers + Rear Open Mesh & Y-Taillights
      addPart(getSphere(0.38, 16, 12, 0.28, 0.65, 1.55), carbonMat, -0.97, 0.68, -0.35);
      addPart(getSphere(0.38, 16, 12, 0.28, 0.65, 1.55), carbonMat, 0.97, 0.68, -0.35);
      for (const side of [-1, 1]) {
        const fx = side * 0.54;
        const fz = getBodySurfaceZ(profile, 0.54, true);
        const fyaw = getBodySurfaceYaw(profile, fx, true);
        addPart(getRoundedBox(0.46, 0.16, 0.16, 0.035, 2), darkTrimMat, fx, 0.43, fz - 0.052, 0, fyaw, 0);
        addPart(getRoundedBox(0.4, 0.12, 0.14, 0.025, 2), getRadiatorHoneycombMaterial(), fx, 0.43, fz - 0.036, 0, fyaw, 0);
        addPart(getRoundedBox(0.2, 0.03, 0.13, 0.01, 2), bodyMat, fx, 0.43, fz - 0.024, 0, fyaw, side * 0.34);
      }
      for (let i = 0; i < 3; i++) {
        addPart(
          getRoundedBox(0.86, 0.04, 0.2, 0.015, 2),
          carbonMat,
          0,
          0.98 - i * 0.05,
          -0.92 - i * 0.3,
          -0.2,
          0,
          0
        );
      }
      addPart(getRoundedBox(1.56, 0.18, 0.15, 0.035, 3), getRadiatorHoneycombMaterial(), 0, 0.78, rearTailZ + 0.068);
      addPart(getRoundedBox(1.46, 0.042, 0.11, 0.016, 2), tlMat, 0, 0.81, rearTailZ + 0.038);
    } else if (chassisId === 'titan_2099') {
      // POLICE INTERCEPTOR: Wide Blackout Honeycomb Grille + Rear Interceptor Fascia Trim Bar
      addPart(getRoundedBox(1.12, 0.26, 0.15, 0.045, 3), darkTrimMat, 0, 0.62, frontNoseZ - 0.052);
      addPart(getRoundedBox(1.04, 0.2, 0.14, 0.035, 2), getRadiatorHoneycombMaterial(), 0, 0.62, frontNoseZ - 0.038);
      addPart(getRoundedBox(1.44, 0.065, 0.12, 0.02, 2), darkTrimMat, 0, 0.84, rearTailZ + 0.052);
    } else if (chassisId !== 'g_wagon') {
      // LADA 2107 CLASSIC (ВАЗ-2107): Signature Upright Chrome Radiator Grille + Red Badge + Chrome Bumpers & Block Lamps!
      addPart(getRoundedBox(0.84, 0.28, 0.15, 0.035, 3), chromeMat, 0, 0.64, frontNoseZ - 0.05);
      addPart(getRoundedBox(0.76, 0.22, 0.14, 0.025, 2), darkTrimMat, 0, 0.64, frontNoseZ - 0.036);
      for (let s = -3; s <= 3; s++) {
        addPart(
          getRoundedBox(0.016, 0.21, 0.13, 0.005, 1),
          chromeMat,
          s * 0.1,
          0.64,
          frontNoseZ - 0.028
        );
      }
      addPart(getRoundedBox(0.055, 0.075, 0.05, 0.012, 2), redCaliperMat, 0, 0.66, frontNoseZ + 0.006);
      // Classic Chrome Front & Rear Bumper Trim Bars with Black Overriders
      addPart(getRoundedBox(1.66, 0.075, 0.16, 0.025, 2), chromeMat, 0, 0.45, frontNoseZ - 0.038);
      addPart(getRoundedBox(1.66, 0.075, 0.16, 0.025, 2), chromeMat, 0, 0.46, rearTailZ + 0.042);
      for (const side of [-1, 1]) {
        addPart(getRoundedBox(0.065, 0.12, 0.18, 0.02, 2), darkTrimMat, side * 0.46, 0.45, frontNoseZ - 0.032);
        addPart(getRoundedBox(0.065, 0.12, 0.18, 0.02, 2), darkTrimMat, side * 0.46, 0.46, rearTailZ + 0.036);
      }
      addPart(getRoundedBox(1.38, 0.04, 0.11, 0.014, 2), darkTrimMat, 0, 0.82, rearTailZ + 0.048);
    }

    const frontZ = frontNoseZ;
    const rearZ = rearTailZ;
    const roofTopY = chassisId === 'g_wagon' ? 1.77 : profile.roofHeight;

    /* ---- FLUSH SURFACE-MOUNTED LICENSE PLATES & RECESSED HEADLIGHTS / TAILLIGHTS (Zero Duplicate Mirrors!) ---- */
    addLicensePlates(
      rearTailZ,
      frontNoseZ,
      chassisId === 'g_wagon' ? 0.5 : 0.52,
      chassisId === 'g_wagon' ? 0.46 : 0.43
    );
    if (!skipGenericHeadlights || !skipGenericTaillights) {
      addRoundedHeadlightsAndTaillights(
        frontNoseZ,
        rearTailZ,
        Math.min(profile.hoodHeight - 0.03, profile.noseHeight + 0.1),
        profile.deckHeight - 0.09,
        Math.min(0.7, profile.halfWidth * 0.68),
        profile,
        {
          skipHeadlights: skipGenericHeadlights,
          skipTaillights: skipGenericTaillights,
        }
      );
    }

    /* ---- NFS CARBON / MOST WANTED CUSTOM 3D VINYL LIVERIES (Curved Strips) ---- */
    const vinylStyle = visuals?.vinylStyle ?? 0;
    if (vinylStyle === 1) {
      addPart(getSphere(0.42, 16, 10, 0.45, 0.04, 1.55), vinylMat, -0.38, profile.hoodHeight + 0.03, 1.05);
      addPart(getSphere(0.32, 16, 10, 0.35, 0.04, 1.55), vinylMat, 0.4, profile.hoodHeight + 0.03, 1.05);
      addPart(getSphere(0.45, 16, 12, 0.08, 0.35, 2.8), vinylMat, -profile.halfWidth - 0.01, 0.68, 0.0);
      addPart(getSphere(0.45, 16, 12, 0.08, 0.35, 2.8), vinylMat, profile.halfWidth + 0.01, 0.68, 0.0);
    } else if (vinylStyle === 2) {
      addPart(getSphere(0.36, 16, 10, 0.32, 0.04, 1.65), vinylMat, -0.18, profile.hoodHeight + 0.03, 1.05);
      addPart(getSphere(0.36, 16, 10, 0.32, 0.04, 1.65), vinylMat, 0.18, profile.hoodHeight + 0.03, 1.05);
    } else if (vinylStyle === 3) {
      addPart(getSphere(0.62, 18, 12, 1.05, 0.045, 1.15), carbonMat, 0, profile.hoodHeight + 0.03, 1.08);
    }

    /* ---- CUSTOM ROUNDED 3D HOOD ---- */
    const hoodStyle =
      visuals?.hood ?? (chassisId === 'dodge_charger' ? 2 : 0);
    if (hoodStyle === 1) {
      addPart(getSphere(0.58, 18, 12, 1.05, 0.08, 1.05), carbonMat, 0, profile.hoodHeight + 0.04, 1.08);
    } else if (hoodStyle === 2) {
      addPart(getRoundedBox(0.58, 0.26, 0.78, 0.09, 3), chromeMat, 0, profile.hoodHeight + 0.14, 1.08);
      addPart(getRoundedBox(0.46, 0.12, 0.12, 0.04, 2), neonMat, 0, profile.hoodHeight + 0.18, 1.48);
    }

    /* ---- CUSTOM AERODYNAMIC 3D ROOF SCOOP & SHARK FIN ---- */
    const roofScoop = visuals?.roofScoop ?? 0;
    if (roofScoop === 1) {
      // Sculpted NACA Aerodynamic Carbon Roof Scoop + Inner Mesh & Neon Accent
      addPart(getSphere(0.32, 18, 14, 0.85, 0.35, 1.55), carbonMat, 0, roofTopY + 0.045, 0.12);
      addPart(getRoundedBox(0.24, 0.08, 0.08, 0.02, 2), darkTrimMat, 0, roofTopY + 0.05, 0.42);
      addPart(getRoundedBox(0.22, 0.025, 0.06, 0.008, 2), neonMat, 0, roofTopY + 0.09, 0.42);
    } else if (roofScoop === 2) {
      // Twin-Cyclone NFS Most Wanted Carbon Dual Roof Intakes
      for (const side of [-1, 1]) {
        addPart(getSphere(0.24, 16, 12, 0.76, 0.36, 1.5), carbonMat, side * 0.28, roofTopY + 0.045, 0.12);
        addPart(getRoundedBox(0.18, 0.07, 0.08, 0.02, 2), darkTrimMat, side * 0.28, roofTopY + 0.05, 0.4);
        addPart(getRoundedBox(0.16, 0.022, 0.06, 0.008, 2), neonMat, side * 0.28, roofTopY + 0.085, 0.4);
      }
    } else if (chassisId !== 'g_wagon') {
      // Modern Aerodynamic Shark-Fin Roof Antenna
      addPart(getRoundedBox(0.028, 0.08, 0.22, 0.012, 2), carbonMat, 0, roofTopY + 0.038, -0.42, -0.22, 0, 0);
    }

    /* ---- CUSTOM ROUNDED 3D WIDEBODY KIT & DIFFUSER ---- */
    const bodyKit = visuals?.bodyKit ?? 0;
    if (bodyKit >= 1) {
      addPart(getSphere(0.92, 20, 12, 1.1, 0.06, 0.35), carbonMat, 0, 0.32, frontZ - 0.05);
      addPart(getSphere(0.88, 20, 12, 1.08, 0.12, 0.32), carbonMat, 0, 0.38, rearZ + 0.05);
    }
    if (bodyKit === 2) {
      const wideFlareGeo = getSphere(0.58, 20, 14, 0.62, 0.68, 1.38);
      addPart(wideFlareGeo, bodyMat, -0.92, 0.64, 1.36);
      addPart(wideFlareGeo, bodyMat, 0.92, 0.64, 1.36);
      addPart(wideFlareGeo, bodyMat, -0.94, 0.68, -1.36);
      addPart(wideFlareGeo, bodyMat, 0.94, 0.68, -1.36);
    }

    /* ---- CUSTOM CURVED AERODYNAMIC 3D SPOILERS ---- */
    const spoilerStyle =
      visuals?.spoiler ??
      (chassisId === 'bmw_m3_cyber' ||
      chassisId === 'lambo_v12' ||
      chassisId === 'omega_zero' ||
      chassisId === 'audi_r8_carbon'
        ? 2
        : chassisId === 'gtr_r35' ||
          chassisId === 'porsche_911' ||
          chassisId === 'ferrari_458'
        ? 1
        : 0);

    const deckY = profile.deckHeight;
    if (spoilerStyle === 1) {
      addPart(
        getSphere(0.46, 18, 12, 2.15, 0.22, 0.52),
        carbonMat,
        0,
        deckY + 0.08,
        rearZ + 0.12,
        -0.18,
        0,
        0
      );
    } else if (spoilerStyle === 2) {
      // Curved Carbon GT Wing + Swept Aero Uprights + Rounded Endplates
      addPart(
        getSphere(0.54, 20, 12, 1.98, 0.1, 0.46),
        carbonMat,
        0,
        deckY + 0.28,
        rearZ + 0.12,
        0.12,
        0,
        0
      );
      addPart(getRoundedBox(0.06, 0.32, 0.22, 0.025, 2), darkTrimMat, -0.68, deckY + 0.12, rearZ + 0.14, -0.2, 0, 0);
      addPart(getRoundedBox(0.06, 0.32, 0.22, 0.025, 2), darkTrimMat, 0.68, deckY + 0.12, rearZ + 0.14, -0.2, 0, 0);
      addPart(getSphere(0.18, 14, 10, 0.22, 0.72, 1.35), bodyMat, -1.04, deckY + 0.28, rearZ + 0.12);
      addPart(getSphere(0.18, 14, 10, 0.22, 0.72, 1.35), bodyMat, 1.04, deckY + 0.28, rearZ + 0.12);
    } else if (spoilerStyle === 3) {
      addPart(
        getSphere(0.56, 20, 12, 2.04, 0.1, 0.48),
        carbonMat,
        0,
        deckY + 0.24,
        rearZ + 0.12,
        0.12,
        0,
        0
      );
      addPart(
        getSphere(0.56, 20, 12, 2.06, 0.08, 0.42),
        neonMat,
        0,
        deckY + 0.38,
        rearZ + 0.08,
        0.14,
        0,
        0
      );
      addPart(getRoundedBox(0.06, 0.44, 0.24, 0.025, 2), chromeMat, -0.74, deckY + 0.16, rearZ + 0.12, -0.2, 0, 0);
      addPart(getRoundedBox(0.06, 0.44, 0.24, 0.025, 2), chromeMat, 0.74, deckY + 0.16, rearZ + 0.12, -0.2, 0, 0);
    }

    // Neon Underglow Capsules
    addPart(getRoundedBox(0.06, 0.06, 3.2, 0.028, 2), neonMat, -0.96, 0.36, 0.0);
    addPart(getRoundedBox(0.06, 0.06, 3.2, 0.028, 2), neonMat, 0.96, 0.36, 0.0);

    const isLargeSuv =
      chassisId === 'g_wagon' ||
      chassisId === 'mayor_escort' ||
      chassisId === 'lambo_urus' ||
      chassisId === 'range_rover_sv' ||
      chassisId === 'cadillac_escalade' ||
      chassisId === 'porsche_cayenne' ||
      chassisId === 'bmw_x6m';
    const wheelOffsetX = isLargeSuv || bodyKit === 2 ? 1.12 : 1.04;
    const wheelZ =
      chassisId === 'range_rover_sv' || chassisId === 'cadillac_escalade'
        ? 1.5
        : chassisId === 'honda_civic_tr' || chassisId === 'taxi_econ'
        ? 1.28
        : 1.36;
    const wheelScale = isLargeSuv ? 1.1 : 1.0;
    makeWheel(-wheelOffsetX, wheelZ, true, wheelScale);
    makeWheel(wheelOffsetX, wheelZ, true, wheelScale);
    makeWheel(-wheelOffsetX, -wheelZ, false, wheelScale);
    makeWheel(wheelOffsetX, -wheelZ, false, wheelScale);

    // If this vehicle is the authentic Three.js Ferrari 458 Italia GLB showcase model,
    // seamlessly swap in the cloned Draco CAD mesh with rainbow clearcoat & bright silver/gold rims!
    if (chassisId === 'ferrari_458' || chassisId === 'ferrari_458_glb') {
      const fallbackWheelsCopy = [...wheels];
      const rimHexChoice =
        rimStyle === 2 || isGoldChrome ? '#fde047' : '#ffffff';
      attachAuthenticFerrariGlb({
        parentGroup: car,
        fallbackGroup: bodyRoot,
        fallbackWheels: fallbackWheelsCopy,
        activeWheelsOut: wheels,
        bodyColorHex: normBodyHex,
        rimColorHex: rimHexChoice,
      });
    }
  }

  // Soft Ambient Occlusion (AO) Ground Contact Shadow underneath every vehicle!
  const aoGeo = cachedGeo(
    `ao_shadow_${collisionHalfWidth.toFixed(2)}_${collisionHalfLength.toFixed(2)}`,
    () => {
      const g = new THREE.PlaneGeometry(
        collisionHalfWidth * 2.35,
        collisionHalfLength * 2.25
      );
      g.rotateX(-Math.PI / 2);
      return g;
    }
  );
  const aoShadow = new THREE.Mesh(aoGeo, getContactShadowMaterial());
  aoShadow.position.set(0, 0.025, 0);
  car.add(aoShadow);

  // Physically Natural Soft Road Illumination & Dynamic Brake Lights (Zero Artificial Cones!)
  const brakeActiveMeshes: THREE.Mesh[] = [];
  let isCurrentlyBraking = false;

  if (showLightCones) {
    if (chassisId === 'cyber_moto' || chassisId === 'atv_quad') {
      const motoRoadPoolGeo = cachedGeo('moto_soft_road_pool_v4', () => {
        const g = new THREE.PlaneGeometry(3.4, 7.2);
        g.rotateX(-Math.PI / 2);
        return g;
      });
      const motoBeamMesh = new THREE.Mesh(motoRoadPoolGeo, getHeadlightBeamMaterial());
      motoBeamMesh.position.set(0, 0.03, collisionHalfLength + 3.4);
      car.add(motoBeamMesh);

      if (enableLights) {
        const motoRoadLight = new THREE.PointLight(0xf1f5f9, 0.75, 18, 2.0);
        motoRoadLight.position.set(0, 0.95, collisionHalfLength + 3.2);
        car.add(motoRoadLight);
      }

      const motoTailGlowGeo = cachedGeo('moto_taillight_glow_plane', () => {
        const g = new THREE.PlaneGeometry(1.6, 1.8);
        g.rotateX(-Math.PI / 2);
        return g;
      });
      const motoTailMesh = new THREE.Mesh(motoTailGlowGeo, getTaillightGlowMaterial());
      motoTailMesh.position.set(0, 0.03, -collisionHalfLength - 0.35);
      car.add(motoTailMesh);
    } else {
      const isBusOrTruck =
        chassisId === 'city_bus' ||
        chassisId === 'trolleybus' ||
        chassisId === 'city_tram' ||
        chassisId === 'school_bus' ||
        chassisId === 'gazelle_marshrutka' ||
        chassisId === 'wedding_limo' ||
        chassisId === 'mayor_limo' ||
        chassisId === 'fire_truck';
      const roadPoolGeo = cachedGeo(
        isBusOrTruck ? 'bus_soft_road_pool_v4' : 'car_soft_road_pool_v4',
        () => {
          const g = new THREE.PlaneGeometry(
            isBusOrTruck ? 5.6 : 4.6,
            isBusOrTruck ? 9.5 : 8.2
          );
          g.rotateX(-Math.PI / 2);
          return g;
        }
      );
      const beamMesh = new THREE.Mesh(roadPoolGeo, getHeadlightBeamMaterial());
      beamMesh.position.set(
        0,
        0.03,
        collisionHalfLength + (isBusOrTruck ? 4.4 : 3.8)
      );
      car.add(beamMesh);

      if (enableLights) {
        const roadHeadlight = new THREE.PointLight(0xf1f5f9, 0.85, 20, 2.0);
        roadHeadlight.position.set(0, 1.05, collisionHalfLength + 3.8);
        car.add(roadHeadlight);
      }

      // Ruby-Red Rear Taillight Asphalt Glow Pool behind the rear bumper
      const tailGlowGeo = cachedGeo('car_taillight_glow_plane', () => {
        const g = new THREE.PlaneGeometry(2.8, 2.2);
        g.rotateX(-Math.PI / 2);
        return g;
      });
      const tailGlowMesh = new THREE.Mesh(tailGlowGeo, getTaillightGlowMaterial());
      tailGlowMesh.position.set(0, 0.03, -collisionHalfLength - 0.55);
      car.add(tailGlowMesh);
    }
  }

  // Dynamic High-Intensity LED Brake Lamps & Expanded Ruby Asphalt Brake Pool (activated when slowing/stopped!)
  const brakeLampMat = cachedMat('shared_hdr_brake_lamp_mat', () =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff1e32').multiplyScalar(1.24),
    })
  );
  const brakePoolGeo = cachedGeo('shared_brake_asphalt_pool_geo', () => {
    const g = new THREE.PlaneGeometry(4.4, 4.2);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const brakePoolMesh = new THREE.Mesh(brakePoolGeo, getTaillightGlowMaterial());
  brakePoolMesh.position.set(0, 0.034, -collisionHalfLength - 1.35);
  brakePoolMesh.visible = false;
  car.add(brakePoolMesh);
  brakeActiveMeshes.push(brakePoolMesh);

  // Crisp White Reverse / Backup Asphalt Glow Pool behind rear bumper (activated in reverse!)
  const reversePoolGeo = cachedGeo('shared_reverse_asphalt_pool_geo', () => {
    const g = new THREE.PlaneGeometry(3.2, 3.0);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const reversePoolMat = cachedMat('shared_reverse_asphalt_pool_mat_v2', () =>
    new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.14,
      blending: THREE.NormalBlending,
      depthWrite: false,
    })
  );
  const reversePoolMesh = new THREE.Mesh(reversePoolGeo, reversePoolMat);
  reversePoolMesh.position.set(0, 0.035, -collisionHalfLength - 1.05);
  reversePoolMesh.visible = false;
  car.add(reversePoolMesh);
  reverseActiveMeshes.push(reversePoolMesh);

  if (chassisId === 'cyber_moto' || chassisId === 'atv_quad') {
    const motoBrakePod = new THREE.Mesh(
      getRoundedBox(chassisId === 'atv_quad' ? 0.56 : 0.26, 0.085, 0.07, 0.025, 2),
      brakeLampMat
    );
    motoBrakePod.position.set(0, chassisId === 'atv_quad' ? 0.82 : 0.94, chassisId === 'atv_quad' ? -1.06 : -1.16);
    motoBrakePod.visible = false;
    car.add(motoBrakePod);
    brakeActiveMeshes.push(motoBrakePod);
  } else {
    const isTallTransit =
      chassisId === 'city_bus' ||
      chassisId === 'trolleybus' ||
      chassisId === 'city_tram' ||
      chassisId === 'school_bus' ||
      chassisId === 'gazelle_marshrutka' ||
      chassisId === 'wedding_limo' ||
      chassisId === 'mayor_limo' ||
      chassisId === 'fire_truck' ||
      chassisId === 'ambulance';
    const bSpreadX = isTallTransit
      ? Math.max(0.74, collisionHalfWidth - 0.34)
      : chassisId === 'g_wagon' || chassisId === 'mayor_escort'
      ? 0.74
      : activeLoftedProfile
      ? Math.min(0.7, activeLoftedProfile.halfWidth * 0.68)
      : 0.66;
    const bY =
      chassisId === 'wedding_limo' || chassisId === 'mayor_limo'
        ? 0.78
        : chassisId === 'gazelle_marshrutka'
        ? 0.84
        : isTallTransit
        ? 1.12
        : chassisId === 'g_wagon' || chassisId === 'mayor_escort'
        ? 0.74
        : activeLoftedProfile
        ? activeLoftedProfile.deckHeight - 0.08
        : 0.8;

    const bPodGeo = getRoundedBox(0.34, 0.095, 0.06, 0.025, 2);
    for (const side of [-1, 1]) {
      const sx = side * bSpreadX;
      const surfZ = isTallTransit
        ? -collisionHalfLength + 0.035
        : chassisId === 'g_wagon' || chassisId === 'mayor_escort'
        ? -2.155
        : activeLoftedProfile
        ? getBodySurfaceZ(activeLoftedProfile, Math.abs(sx), false) - 0.008
        : -collisionHalfLength + 0.06;
      const yaw =
        activeLoftedProfile && !isTallTransit && chassisId !== 'g_wagon' && chassisId !== 'mayor_escort'
          ? getBodySurfaceYaw(activeLoftedProfile, sx, false)
          : 0;
      const bPod = new THREE.Mesh(bPodGeo, brakeLampMat);
      bPod.position.set(sx, bY, surfZ);
      bPod.rotation.y = yaw;
      bPod.visible = false;
      car.add(bPod);
      brakeActiveMeshes.push(bPod);

      if (isTallTransit || chassisId === 'ferrari_458' || chassisId === 'ferrari_458_glb') {
        const revPod = new THREE.Mesh(
          getRoundedBox(0.14, 0.045, 0.055, 0.012, 2),
          reverseLampGlowMat
        );
        revPod.position.set(sx * 0.86, bY - 0.06, surfZ - 0.004);
        revPod.rotation.y = yaw;
        revPod.visible = false;
        car.add(revPod);
        reverseActiveMeshes.push(revPod);
      }
    }

    // Center High-Mounted Stop Lamp (CHMSL) Strip mounted FLUSH on the Rear Roof Header / Top of Backlight!
    const chmslGeo = getRoundedBox(isTallTransit ? 0.92 : 0.54, 0.036, 0.065, 0.012, 2);
    const chmsl = new THREE.Mesh(chmslGeo, brakeLampMat);
    if (isTallTransit) {
      chmsl.position.set(0, roofHeight - 0.22, -collisionHalfLength + 0.045);
    } else if (chassisId === 'g_wagon' || chassisId === 'mayor_escort') {
      chmsl.position.set(0, 1.75, -1.89);
    } else if (activeLoftedProfile) {
      const cabinSpan = activeLoftedProfile.cabinEndZ - activeLoftedProfile.cabinStartZ;
      const roofRearT = activeLoftedProfile.cabinStartZ + cabinSpan * 0.25;
      const rearRoofSample = sampleLongitudinalProfile(roofRearT, activeLoftedProfile);
      chmsl.position.set(
        0,
        rearRoofSample.topY - 0.012,
        roofRearT * activeLoftedProfile.halfLength - 0.025
      );
    } else {
      chmsl.position.set(0, roofHeight - 0.08, -0.55);
    }
    chmsl.visible = false;
    car.add(chmsl);
    brakeActiveMeshes.push(chmsl);
  }

  // 3-Stage Supersonic Shock-Diamond NFS Plasma Nitro Afterburners (-Z)
  const flameHaloGeo = cachedGeo('nitro_flame_halo_v3', () => {
    const g = new THREE.ConeGeometry(0.24, 2.15, 16);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const flameGeo = cachedGeo('nitro_flame_cone_v3', () => {
    const g = new THREE.ConeGeometry(0.15, 1.65, 14);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const flameInnerGeo = cachedGeo('nitro_flame_inner_cone_v3', () => {
    const g = new THREE.ConeGeometry(0.08, 1.05, 12);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const shockRingGeo = cachedGeo('nitro_shock_ring_v3', () =>
    new THREE.TorusGeometry(0.13, 0.022, 8, 18)
  );

  const flameHaloMat = cachedMat('shared_nitro_flame_halo', () =>
    new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flameMat = cachedMat('shared_nitro_flame_outer', () =>
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flameInnerMat = cachedMat('shared_nitro_flame_inner', () =>
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const rearPipeZ =
    chassisId === 'city_bus' ||
    chassisId === 'trolleybus' ||
    chassisId === 'city_tram' ||
    chassisId === 'school_bus'
      ? -4.85
      : chassisId === 'wedding_limo' || chassisId === 'mayor_limo'
      ? -4.45
      : chassisId === 'gazelle_marshrutka'
      ? -3.05
      : chassisId === 'fire_truck'
      ? -3.8
      : chassisId === 'cyber_moto' || chassisId === 'atv_quad'
      ? -1.45
      : -2.65;

  const buildAfterburnerPlume = (xPos: number) => {
    const plume = new THREE.Mesh(flameGeo, flameMat);
    const inner = new THREE.Mesh(flameInnerGeo, flameInnerMat);
    inner.position.z = 0.22;
    const halo = new THREE.Mesh(flameHaloGeo, flameHaloMat);
    halo.position.z = -0.18;
    const ring1 = new THREE.Mesh(shockRingGeo, flameInnerMat);
    ring1.position.z = 0.35;
    const ring2 = new THREE.Mesh(shockRingGeo, flameMat);
    ring2.position.z = -0.15;
    ring2.scale.setScalar(0.75);
    plume.add(inner, halo, ring1, ring2);
    plume.position.set(xPos, 0.48, rearPipeZ);
    plume.visible = false;
    return plume;
  };

  const flameL = buildAfterburnerPlume(chassisId === 'cyber_moto' ? 0 : -0.46);
  const flameR = buildAfterburnerPlume(chassisId === 'cyber_moto' ? 0 : 0.46);
  car.add(flameL, flameR);

  // Dynamic Rear Nitro Afterburner PointLight (illuminates asphalt & rear bumper in electric blue!)
  const nitroLight = new THREE.PointLight(0x38bdf8, 0, 9.5);
  nitroLight.position.set(0, 0.65, rearPipeZ - 0.4);
  if (enableLights) {
    car.add(nitroLight);
  }

  // Energy Shield Dome
  const shieldGeo = cachedGeo('car_shield_dome', () => {
    const g = new THREE.SphereGeometry(2.85, 20, 14);
    g.scale(0.88, 0.52, 1.15);
    return g;
  });
  const shieldMat = cachedMat('shared_shield_dome_mat', () =>
    new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    })
  );
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.set(0, 0.95, 0.2);
  shieldMesh.visible = false;
  car.add(shieldMesh);

  // Underglow PointLight
  const underglowLight = new THREE.PointLight(
    new THREE.Color(neonColorHex),
    enableLights ? 1.8 : 0,
    6.5
  );
  underglowLight.position.set(0, 0.35, 0);
  if (enableLights) {
    car.add(underglowLight);
  }

  let flameTime = 0;

  return {
    group: car,
    wheels,
    nitroFlames: [flameL, flameR],
    shieldMesh,
    underglowLight,
    collisionHalfWidth,
    collisionHalfLength,
    roofHeight,
    setBrakeLights(braking: boolean) {
      if (braking === isCurrentlyBraking) return;
      isCurrentlyBraking = braking;
      for (let i = 0; i < brakeActiveMeshes.length; i++) {
        brakeActiveMeshes[i].visible = braking;
      }
    },
    setReverseLights(reversing: boolean) {
      manualReverseOverride = true;
      if (reversing === isCurrentlyReversing) return;
      isCurrentlyReversing = reversing;
      for (let i = 0; i < reverseActiveMeshes.length; i++) {
        reverseActiveMeshes[i].visible = reversing;
      }
    },
    dispose() {
      // Globally cached geometries and materials for 0ms instant vehicle creation!
    },
    updateVisuals({
      forwardSpeed,
      steerAngle,
      pitch,
      roll,
      nitroActive,
      shieldActive,
      dt,
    }) {
      car.rotation.x = pitch;
      const motoLeanMultiplier =
        chassisId === 'cyber_moto' ? 2.4 : chassisId === 'atv_quad' ? 0.55 : 1.0;
      car.rotation.z = roll * motoLeanMultiplier;

      if (!manualReverseOverride) {
        const autoRev = forwardSpeed < -0.35;
        if (autoRev !== isCurrentlyReversing) {
          isCurrentlyReversing = autoRev;
          for (let i = 0; i < reverseActiveMeshes.length; i++) {
            reverseActiveMeshes[i].visible = autoRev;
          }
        }
      }

      if (motoRiderGroup) {
        // Dynamic MotoGP lumbar-pivoted upper-body lean & head look into the turn apex
        // (Pivoted at waist y = 0.945m so legs & boots remain locked outside the bike with zero clipping!)
        const targetShiftX = -steerAngle * 0.024;
        const targetLeanZ = -steerAngle * 0.11;
        motoRiderGroup.position.x +=
          (targetShiftX - motoRiderGroup.position.x) * Math.min(1, dt * 12);
        motoRiderGroup.rotation.z +=
          (targetLeanZ - motoRiderGroup.rotation.z) * Math.min(1, dt * 12);
        if (motoHelmetGroup) {
          motoHelmetGroup.rotation.y = steerAngle * 0.28;
          motoHelmetGroup.rotation.z = -steerAngle * 0.12;
        }
      }

      for (const w of wheels) {
        w.spinG.rotation.x += forwardSpeed * dt * 2.2;
        if (w.isFront) {
          w.steerG.rotation.y = steerAngle * 0.55;
        }
      }

      // Authentic Multi-Pulse Police / Fire / Ambulance Wig-Wag LED Strobe Cadence!
      if (hasEmergencySiren) {
        const tMs = performance.now();
        const phase = Math.floor(tMs / 75) % 8;
        // Double-pulse left Red (0, 2), center White takedown flash (3, 7), double-pulse right Blue (4, 6)
        const redOn = phase === 0 || phase === 2;
        const blueOn = phase === 4 || phase === 6;
        const whiteOn = phase === 0 || phase === 4;

        sirenRedMat.color.setHex(redOn ? 0xff2a36 : 0x450a0a);
        sirenBlueMat.color.setHex(blueOn ? 0x38bdf8 : 0x0f172a);
        sirenWhiteMat.color.setHex(whiteOn ? 0xffffff : 0x334155);

        if (sirenGroundPoolMat) {
          sirenGroundPoolMat.color.setHex(redOn ? 0xef4444 : blueOn ? 0x2563eb : 0x1e293b);
          sirenGroundPoolMat.opacity = redOn || blueOn ? 0.08 : 0.015;
        }
      }

      if (nitroActive) {
        flameTime += dt * 48;
        const pulseZ = 1.05 + Math.sin(flameTime) * 0.35;
        const pulseXY = 0.95 + Math.cos(flameTime * 1.7) * 0.16;
        flameL.visible = true;
        flameR.visible = chassisId !== 'cyber_moto';
        flameL.scale.set(pulseXY, pulseXY, pulseZ);
        flameR.scale.set(pulseXY, pulseXY, pulseZ);
        if (enableLights) {
          nitroLight.intensity = 4.2 + Math.sin(flameTime * 2.1) * 1.4;
        }
      } else {
        flameL.visible = false;
        flameR.visible = false;
        if (enableLights) {
          nitroLight.intensity = 0;
        }
      }

      shieldMesh.visible = shieldActive;
      if (shieldActive) {
        shieldMesh.rotation.y += dt * 1.4;
      }
    },
    setTransitRoute: (routeId: string) => {
      const wideMat = getTransitWideRouteBoardMaterial(routeId);
      const rearMat = getTransitRearBadgeMaterial(routeId);
      for (let i = 0; i < wideRouteMeshes.length; i++) {
        wideRouteMeshes[i].material = wideMat;
      }
      for (let i = 0; i < rearRouteMeshes.length; i++) {
        rearRouteMeshes[i].material = rearMat;
      }
    },
    setPassengerDoorOpen: (open01: number) => {
      if (!gazelleSlidingDoorGroup) return;
      const clamped = Math.max(0, Math.min(1, open01));
      gazelleSlidingDoorGroup.position.set(-0.075 * clamped, 0, -0.9 * clamped);
    },
  };
}

/**
 * Non-blocking progressive geometry pre-warmer:
 * Computes & caches a single vehicle's lofted hull, roof arch, and curved glass canopy
 * during an idle frame (~0.8ms) so switching cars or spawning traffic is 0ms!
 */
export function prewarmProfileGeometries(profileKey: string): void {
  const profile = CAR_PROFILES[profileKey];
  if (!profile) return;
  getLoftedCarBodyGeo(profile);
  getCarRoofAndPillarsGeo(profile);
  getCurvedGlassCanopyGeo(profile);
}
export const ALL_CAR_PROFILE_KEYS = Object.keys(CAR_PROFILES);

