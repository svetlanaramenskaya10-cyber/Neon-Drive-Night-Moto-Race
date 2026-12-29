import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import {
  computeHeadLookAngles,
  computeStrideFootTarget,
  SecondOrderSpring,
  SecondOrderSpringVec3,
  solveTwoBoneIK,
} from './biomechanicsIK';
import {
  DEFAULT_PLAYER_APPEARANCE,
  PLAYER_HATS,
  PLAYER_PANTS,
  PLAYER_SHIRTS,
  PLAYER_SHOES,
  PLAYER_WATCHES,
  PlayerAppearanceConfig,
} from './types';
import { createSculptedHeadGeometry } from './sculptedHeadGeometry';
import {
  createAviatorLensGeometries,
  createHeroFaceTextures,
  createHeroUndercutHairGeometry,
} from './heroFaceAssets';
import {
  buildCharacterBeltRig,
  buildCharacterNeckChainRig,
  buildCharacterShoeRig,
  buildWearableBagRig,
  FootShoeRig,
} from './wearables3d';
import {
  CharacterLabTuning,
  LAB_BASE_CHARACTER,
} from './lab/labTypesAndDefaults';

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;

export interface CharacterSitPose {
  seatX: number;
  seatY: number;
  seatZ: number;
  seatYaw: number;
  recline01: number;
  onDesk?: boolean;
  isBed?: boolean;
  blanketOn?: boolean;
}

export interface PlayerCharacterRig {
  rootGroup: THREE.Group;
  setFirstPersonMode: (enabled: boolean) => void;
  setMirrorReflectionPass: (active: boolean) => void;
  setAppearance: (cfg: PlayerAppearanceConfig) => void;
  setBagCarried: (carried: boolean) => void;
  applyTuning: (tuning: CharacterLabTuning | null) => void;
  updateLocomotion: (params: {
    worldX: number;
    groundY: number;
    worldZ: number;
    headingYaw: number;
    signedSpeedMps: number;
    lateralSpeedMps?: number;
    isRunning: boolean;
    turnRateRad: number;
    timeSec: number;
    dt: number;
    jumpOffsetY?: number;
    verticalVelY?: number;
    isGrounded?: boolean;
    crouch01?: number;
    landingImpact01?: number;
    camLookRelYaw?: number;
    camLookRelPitch?: number;
    sitState?: CharacterSitPose | null;
  }) => { footstepEvent: boolean; isSprintStep: boolean };
  dispose: () => void;
}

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

function createPerforatedLeatherTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const hash = ((x * 37 + y * 91) ^ (x * y)) & 15;
        ctx.fillStyle = hash > 8 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, y, 3, 3);
      }
    }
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

// Zero-GC scratch temporaries for per-frame IK & ground foot alignment
const _footTargetRoot = new THREE.Vector3();
const _footTargetHip = new THREE.Vector3();
const _kneePoleHip = new THREE.Vector3();
const _invHipsQ = new THREE.Quaternion();
const _legChainQ = new THREE.Quaternion();
const _desiredFootQ = new THREE.Quaternion();
const _desiredFootEuler = new THREE.Euler(0, 0, 0, 'YXZ');

const _handTargetTorso = new THREE.Vector3();
const _handTargetClav = new THREE.Vector3();
const _elbowPoleClav = new THREE.Vector3();
const _invClavQ = new THREE.Quaternion();
const _pronationAxis = new THREE.Vector3(0, -1, 0);
const _pronationQ = new THREE.Quaternion();
const _headAngles = { yaw: 0, pitch: 0 };

/**
 * Hierarchical Anatomical 3D MotoGP Rider Character Rig (Shadow-Ninja IK Architecture).
 * Preserves the exact existing helmeted motorcyclist visual design (perforated black leather,
 * crimson inserts, ice-white piping & chevrons, 3K carbon speed hump/plates, titanium sliders,
 * 5-finger armored gloves, tri-tone racing boots, and open-eyeport obsidian/carbon/crimson helmet).
 */
export function buildPlayerCharacter3D(): PlayerCharacterRig {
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
    wSeg = 18,
    hSeg = 14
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
    capSeg = 6,
    radSeg = 14
  ) => {
    const g = new THREE.CapsuleGeometry(r, len, capSeg, radSeg);
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    g.computeVertexNormals();
    return track(g);
  };

  const getCyl = (rTop: number, rBot: number, h: number, seg = 14) =>
    track(new THREE.CylinderGeometry(rTop, rBot, h, seg));

  const getTaperedLimb = (
    rTop: number,
    rMid: number,
    rBot: number,
    length: number,
    sx = 1,
    sz = 1,
    segs = 16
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
   * Downward anatomical limb mesh extending from `y = 0` (proximal joint) to `y = -length` (distal joint)
   * matching `solveTwoBoneIK`'s local `-Y` axis convention.
   */
  const getDownwardLimbGeo = (
    rProx: number,
    rMid: number,
    rDist: number,
    length: number,
    sx = 1,
    sz = 1,
    segs = 18
  ) => {
    const pts = [
      new THREE.Vector2(0.0001, -length - rDist * 0.24),
      new THREE.Vector2(rDist * 0.76, -length - rDist * 0.06),
      new THREE.Vector2(rDist, -length * 0.91),
      new THREE.Vector2(rMid, -length * 0.58),
      new THREE.Vector2(rMid * 1.04, -length * 0.36),
      new THREE.Vector2(rProx, -length * 0.09),
      new THREE.Vector2(rProx * 0.76, rProx * 0.08),
      new THREE.Vector2(0.0001, rProx * 0.26),
    ];
    const g = new THREE.LatheGeometry(pts, segs);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return track(g);
  };

  /**
   * Spherical bulging muscular x1.5 bicep/tricep upper-arm mesh (`y = 0` to `y = -length`).
   */
  const getRoundBicepGeo = (length: number, sx = 1.08, sz = 1.14, segs = 22) => {
    const pts = [
      new THREE.Vector2(0.0001, -length - 0.012),
      new THREE.Vector2(0.039, -length - 0.003),
      new THREE.Vector2(0.052, -length * 0.92),
      new THREE.Vector2(0.07, -length * 0.78),
      new THREE.Vector2(0.09, -length * 0.62),
      new THREE.Vector2(0.095, -length * 0.46),
      new THREE.Vector2(0.088, -length * 0.3),
      new THREE.Vector2(0.072, -length * 0.14),
      new THREE.Vector2(0.058, -length * 0.04),
      new THREE.Vector2(0.044, 0.005),
      new THREE.Vector2(0.0001, 0.017),
    ];
    const g = new THREE.LatheGeometry(pts, segs);
    g.scale(sx, 1, sz);
    g.computeVertexNormals();
    return track(g);
  };

  // Exact MotoGP Rider PBR Materials matching `moto3d.ts`
  const carbonWeaveTex = track(createCarbonWeaveTexture());
  const perforatedLeatherTex = track(createPerforatedLeatherTexture());

  const suitLeatherMat = track(
    createAdaptivePbrMaterial({
      map: perforatedLeatherTex,
      color: 0xcbd5e1,
      metalness: 0.14,
      roughness: 0.43,
      clearcoat: 0.34,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.92,
    })
  );
  const suitSmoothBlackMat = track(
    createAdaptivePbrMaterial({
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
  const suitCrimsonMat = track(
    createAdaptivePbrMaterial({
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
  const suitWhitePipingMat = track(
    createAdaptivePbrMaterial({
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
    createAdaptivePbrMaterial({
      map: carbonWeaveTex,
      color: 0x2e394d,
      metalness: 0.56,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.95,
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
  const gloveMat = track(
    createAdaptivePbrMaterial({
      color: 0x0b0e16,
      metalness: 0.18,
      roughness: 0.36,
      clearcoat: 0.4,
      envMapIntensity: 0.82,
    })
  );
  const bootMat = track(
    createAdaptivePbrMaterial({
      color: 0x0c1018,
      metalness: 0.22,
      roughness: 0.34,
      clearcoat: 0.46,
      envMapIntensity: 0.88,
    })
  );
  const helmetShellMat = track(
    createAdaptivePbrMaterial({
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
    createAdaptivePbrMaterial({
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
  const riderSkinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdda889,
      emissive: 0x2e170e,
      emissiveIntensity: 0.22,
      roughness: 0.56,
      metalness: 0.02,
    })
  );
  const riderSkinShadowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc58d6f,
      emissive: 0x26120a,
      emissiveIntensity: 0.2,
      roughness: 0.62,
      metalness: 0.02,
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
      color: 0x1a1512,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const heroFaceTex = track(createHeroFaceTextures());
  const heroHeadMat = track(
    new THREE.MeshStandardMaterial({
      map: heroFaceTex.albedoMap,
      roughnessMap: heroFaceTex.roughnessMap,
      color: 0xffffff,
      emissive: 0x2e170e,
      emissiveIntensity: 0.2,
      roughness: 0.96,
      metalness: 0.02,
    })
  );
  const heroEyeballMat = track(
    createAdaptivePbrMaterial({
      map: heroFaceTex.eyeballMap,
      color: 0xffffff,
      emissive: 0x1e293b,
      emissiveIntensity: 0.06,
      roughness: 0.06,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.55,
    })
  );
  const helmetVisorMat = track(
    createAdaptivePbrMaterial({
      color: 0x0f2036,
      emissive: 0x06101d,
      emissiveIntensity: 0.08,
      metalness: 0.16,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      iridescence: 0.28,
      iridescenceIOR: 1.36,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.45,
    })
  );

  // Casual Wardrobe PBR Materials (T-shirt cotton, fleece sweatpants, white luxury sneakers & wristwatch)
  const cottonCanvas = document.createElement('canvas');
  cottonCanvas.width = 64;
  cottonCanvas.height = 64;
  const cCtx = cottonCanvas.getContext('2d');
  if (cCtx) {
    cCtx.fillStyle = '#ffffff';
    cCtx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) {
      for (let x = 0; x < 64; x += 2) {
        cCtx.fillStyle = ((x + y) & 2) === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)';
        cCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  const cottonTex = track(new THREE.CanvasTexture(cottonCanvas));
  cottonTex.colorSpace = THREE.SRGBColorSpace;
  cottonTex.wrapS = THREE.RepeatWrapping;
  cottonTex.wrapT = THREE.RepeatWrapping;
  cottonTex.repeat.set(8, 8);

  const casualShirtMat = track(
    createAdaptivePbrMaterial({
      map: cottonTex,
      color: 0xf8fafc,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.55,
    })
  );
  const casualPantsMat = track(
    createAdaptivePbrMaterial({
      map: cottonTex,
      color: 0x111827,
      roughness: 0.82,
      metalness: 0.02,
      envMapIntensity: 0.45,
    })
  );
  const casualPantsStripeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.52,
      metalness: 0.04,
    })
  );
  const casualSneakerMat = track(
    createAdaptivePbrMaterial({
      color: 0xf8fafc,
      roughness: 0.34,
      metalness: 0.06,
      clearcoat: 0.25,
      envMapIntensity: 0.85,
    })
  );
  const watchCaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.14,
      envMapIntensity: 2.2,
    })
  );
  const watchStrapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.22,
      envMapIntensity: 1.8,
    })
  );
  const watchDialMat = track(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  const watchHandMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

  // Casual Baseball Cap, Sculpted Dark Hair, Aviator Sunglasses & Smartwatch OLED materials
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      map: heroFaceTex.hairMap,
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.04,
    })
  );
  const aviatorFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.92,
      roughness: 0.16,
      envMapIntensity: 2.2,
    })
  );
  const aviatorLensMat = track(
    createAdaptivePbrMaterial({
      map: heroFaceTex.aviatorLensGoldMap,
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      roughness: 0.05,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.85,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const capMainMat = track(
    createAdaptivePbrMaterial({
      map: cottonTex,
      color: 0x111827,
      roughness: 0.78,
      metalness: 0.03,
      envMapIntensity: 0.65,
    })
  );
  const capAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.45,
      metalness: 0.15,
    })
  );
  const smartWatchCaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.72,
      roughness: 0.22,
      envMapIntensity: 1.6,
    })
  );
  const smartWatchStrapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const smartWatchScreenMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

  const casualAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const jacketInnerTeeMat = track(
    createAdaptivePbrMaterial({
      map: cottonTex,
      color: 0xf8fafc,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const suitDressShirtMat = track(
    createAdaptivePbrMaterial({
      color: 0xf8fafc,
      roughness: 0.56,
      metalness: 0.02,
      envMapIntensity: 0.65,
    })
  );
  const suitVestMat = track(
    createAdaptivePbrMaterial({
      map: cottonTex,
      color: 0x0f172a,
      roughness: 0.54,
      metalness: 0.04,
      envMapIntensity: 0.58,
    })
  );
  const suitTieMat = track(
    createAdaptivePbrMaterial({
      color: 0xe11d48,
      roughness: 0.28,
      metalness: 0.14,
      clearcoat: 0.45,
    })
  );
  const suitPantsMat = track(
    createAdaptivePbrMaterial({
      map: cottonTex,
      color: 0x0f172a,
      roughness: 0.54,
      metalness: 0.04,
      envMapIntensity: 0.58,
    })
  );

  const headMotoHelmetMeshes: THREE.Mesh[] = [];
  const headHumanMeshes: THREE.Mesh[] = [];
  const headEarMeshes: THREE.Mesh[] = [];
  const headBareHairMeshes: THREE.Mesh[] = [];
  const headCapMeshes: THREE.Mesh[] = [];
  const headGlassesMeshes: THREE.Mesh[] = [];
  const shirtPrimaryMeshes: THREE.Mesh[] = [];
  const torsoMotoDetailMeshes: THREE.Mesh[] = [];
  const torsoPoloMeshes: THREE.Mesh[] = [];
  const torsoHoodieMeshes: THREE.Mesh[] = [];
  const torsoJacketMeshes: THREE.Mesh[] = [];
  const torsoSuitMeshes: THREE.Mesh[] = [];
  const pelvisPantsMeshes: THREE.Mesh[] = [];
  const pelvisMotoDetailMeshes: THREE.Mesh[] = [];
  const pelvisMotoBeltRibMeshes: THREE.Mesh[] = [];
  const armMotoDetailMeshes: THREE.Mesh[] = [];
  const armUpperShirtMeshes: THREE.Mesh[] = [];
  const armForearmSkinMeshes: THREE.Mesh[] = [];
  const armForearmRibMeshes: THREE.Mesh[] = [];
  const armLongSleeveCuffMeshes: THREE.Mesh[] = [];
  const armSuitShirtCuffMeshes: THREE.Mesh[] = [];
  const handGlovePrimaryMeshes: THREE.Mesh[] = [];
  const handGloveAccentMeshes: THREE.Mesh[] = [];
  const legPantsPrimaryMeshes: THREE.Mesh[] = [];
  const legThighLongMeshes: THREE.Mesh[] = [];
  const legShortsMeshes: THREE.Mesh[] = [];
  const legBareThighMeshes: THREE.Mesh[] = [];
  const legShinPantsMeshes: THREE.Mesh[] = [];
  const legPantsStripeMeshes: THREE.Mesh[] = [];
  const legTrouserCreaseMeshes: THREE.Mesh[] = [];
  const legMotoArmorMeshes: THREE.Mesh[] = [];
  const bootUpperMeshes: THREE.Mesh[] = [];
  const motoBootBaseMeshes: THREE.Mesh[] = [];
  const bootMotoDetailMeshes: THREE.Mesh[] = [];
  const shoeRigs: FootShoeRig[] = [];

  const rootGroup = new THREE.Group();
  rootGroup.rotation.order = 'YXZ';
  rootGroup.visible = false;

  // Soft AO Contact Shadow on asphalt / sidewalk
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 96;
  shadowCanvas.height = 96;
  const sctx = shadowCanvas.getContext('2d');
  if (sctx) {
    const grad = sctx.createRadialGradient(48, 48, 6, 48, 48, 44);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.fillStyle = grad;
    sctx.beginPath();
    sctx.arc(48, 48, 44, 0, Math.PI * 2);
    sctx.fill();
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
  const shadowMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.95, 0.95)), shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.006;
  rootGroup.add(shadowMesh);

  // Internal character core faces +Z; rotated PI so MidnightRiderApp -Z forward aligns seamlessly
  const characterCore = new THREE.Group();
  characterCore.rotation.y = Math.PI;
  rootGroup.add(characterCore);

  const addPart = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    parent: THREE.Object3D = characterCore
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  /* ==========================================================================
     1. HIERARCHICAL PELVIS & GLUTES / HIPS & SPINE -> THORAX -> NECK -> HEAD
     ========================================================================== */
  const HIP_REST_Y = 0.968;
  const ANKLE_HEIGHT = 0.114;
  const FOOT_SURFACE_CLEARANCE = 0.012; // 12mm cleanly clears road (0.002) & intersection plaza (0.005)
  const BOOT_TOE_Z = 0.118;
  const BOOT_HEEL_BACK_Z = 0.068;
  const THIGH_LEN = 0.42;
  const SHIN_LEN = 0.415;
  const UPPER_ARM_LEN = 0.272;
  const FOREARM_LEN = 0.246;

  const hipsGroup = new THREE.Group();
  hipsGroup.position.set(0, HIP_REST_Y, 0);
  characterCore.add(hipsGroup);

  // Sculpted Anatomical Pelvis Core + Waist Taper
  const pelvisLathePts = [
    new THREE.Vector2(0.001, -0.056),
    new THREE.Vector2(0.092, -0.044),
    new THREE.Vector2(0.136, -0.008),
    new THREE.Vector2(0.145, 0.04),
    new THREE.Vector2(0.138, 0.084),
    new THREE.Vector2(0.001, 0.092),
  ];
  const pelvisCoreGeo = track(new THREE.LatheGeometry(pelvisLathePts, 24));
  pelvisCoreGeo.scale(1.02, 1.0, 0.75);
  pelvisCoreGeo.computeVertexNormals();
  pelvisPantsMeshes.push(
    addPart(pelvisCoreGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, hipsGroup)
  );

  // MotoGP Tailbone belt & carbon tail armor
  pelvisMotoBeltRibMeshes.push(
    addPart(getSphere(0.141, 1.04, 0.3, 0.76, 16, 12), suitCrimsonMat, 0, 0.064, -0.02, 0.06, 0, 0, hipsGroup),
    addPart(getSphere(0.144, 1.05, 0.1, 0.77, 16, 10), suitWhitePipingMat, 0, 0.079, -0.017, 0.06, 0, 0, hipsGroup)
  );
  pelvisMotoDetailMeshes.push(
    addPart(getSphere(0.102, 0.84, 0.3, 0.68, 14, 10), riderCarbonArmorMat, 0, 0.054, -0.052, 0.08, 0, 0, hipsGroup)
  );

  // Anatomical Twin Gluteal Lobes (Ягодицы) + Hamstring Bridge + Sleek Side Hip Armor
  for (const side of [-1, 1] as Array<-1 | 1>) {
    pelvisPantsMeshes.push(
      addPart(
        getSphere(0.080, 0.96, 1.08, 0.98, 18, 14),
        suitLeatherMat,
        side * 0.064,
        -0.014,
        -0.044,
        -0.14,
        -side * 0.14,
        0,
        hipsGroup
      ),
      addPart(
        getSphere(0.072, 0.96, 0.98, 0.94, 14, 12),
        suitSmoothBlackMat,
        side * 0.075,
        -0.045,
        -0.024,
        -0.08,
        0,
        0,
        hipsGroup
      )
    );
    pelvisMotoDetailMeshes.push(
      addPart(getSphere(0.050, 0.44, 0.88, 1.06, 12, 10), suitCrimsonMat, side * 0.142, 0.02, -0.004, 0, 0, -side * 0.08, hipsGroup),
      addPart(getSphere(0.042, 0.42, 0.74, 0.92, 12, 10), riderCarbonArmorMat, side * 0.147, 0.02, -0.004, 0, 0, -side * 0.08, hipsGroup)
    );
  }

  // Wearable 3D Waist Belt Rig
  const characterBeltRig = buildCharacterBeltRig();
  hipsGroup.add(characterBeltRig.group);

  // Spine Lumbar -> Thorax hierarchy (balanced athletic posture!)
  const spineLumbarGroup = new THREE.Group();
  spineLumbarGroup.position.set(0, 0.072, 0);
  hipsGroup.add(spineLumbarGroup);

  // 5-ribbed lumbar accordion flex bellows
  for (let r = 0; r < 5; r++) {
    const ribMat = r === 2 ? suitCrimsonMat : r === 1 || r === 3 ? suitWhitePipingMat : suitFlexRibMat;
    shirtPrimaryMeshes.push(
      addPart(getSphere(0.133, 1.03, 0.14, 0.71, 16, 10), ribMat, 0, 0.012 + r * 0.02, 0, 0, 0, 0, spineLumbarGroup)
    );
  }

  const spineThoraxGroup = new THREE.Group();
  spineThoraxGroup.position.set(0, 0.088, 0);
  spineLumbarGroup.add(spineThoraxGroup);

  // Wearable Small Bags Rig (Slings, Barsetka, Messenger, Mini-Backpack)
  const wearableBagRig = buildWearableBagRig();
  spineThoraxGroup.add(wearableBagRig.rootGroup);

  const torsoBreathingGroup = new THREE.Group();
  spineThoraxGroup.add(torsoBreathingGroup);

  // Wearable 3D Neck Chains (Silver, Gold, Cuban Links, Military Dog-Tag)
  const characterNeckChainRig = buildCharacterNeckChainRig();
  torsoBreathingGroup.add(characterNeckChainRig.group);

  // Sculpted Athletic V-Taper Torso: Broad Pectorals, Muscular Lats & Trapezius Frame
  const torsoLathePts = [
    new THREE.Vector2(0.001, -0.028),
    new THREE.Vector2(0.138, 0.0),
    new THREE.Vector2(0.153, 0.082),
    new THREE.Vector2(0.191, 0.185),
    new THREE.Vector2(0.214, 0.278),
    new THREE.Vector2(0.184, 0.348),
    new THREE.Vector2(0.104, 0.386),
    new THREE.Vector2(0.001, 0.404),
  ];
  const sculptedTorsoGeo = track(new THREE.LatheGeometry(torsoLathePts, 24));
  sculptedTorsoGeo.scale(1.02, 1.0, 0.77);
  sculptedTorsoGeo.computeVertexNormals();
  shirtPrimaryMeshes.push(
    addPart(sculptedTorsoGeo, suitLeatherMat, 0, -0.02, 0, 0, 0, 0, torsoBreathingGroup)
  );

  for (const side of [-1, 1]) {
    torsoMotoDetailMeshes.push(
      addPart(
        getSphere(0.116, 1.16, 0.52, 0.84, 16, 12),
        suitCrimsonMat,
        side * 0.102,
        0.308,
        0.004,
        0,
        side * 0.1,
        -side * 0.24,
        torsoBreathingGroup
      ),
      addPart(
        getCapsule(0.010, 0.148, 1, 1, 0.85, 5, 10),
        suitWhitePipingMat,
        side * 0.106,
        0.248,
        0.056,
        0,
        side * 0.22,
        Math.PI * 0.36 * side,
        torsoBreathingGroup
      ),
      addPart(
        getSphere(0.106, 0.98, 0.84, 0.54, 16, 12),
        riderCarbonArmorMat,
        side * 0.086,
        0.244,
        0.104,
        0,
        side * 0.15,
        -side * 0.08,
        torsoBreathingGroup
      ),
      addPart(
        getCapsule(0.0088, 0.088, 1, 1, 0.75, 5, 8),
        suitWhitePipingMat,
        side * 0.070,
        0.280,
        0.142,
        0,
        side * 0.14,
        side * 1.18,
        torsoBreathingGroup
      ),
      addPart(
        getCapsule(0.008, 0.075, 1, 1, 0.75, 5, 8),
        suitCrimsonMat,
        side * 0.070,
        0.260,
        0.144,
        0,
        side * 0.14,
        side * 1.18,
        torsoBreathingGroup
      ),
      addPart(
        getCapsule(0.025, 0.175, 0.72, 1.0, 0.86, 6, 10),
        suitCrimsonMat,
        side * 0.176,
        0.182,
        0.008,
        0,
        0,
        -side * 0.14,
        torsoBreathingGroup
      ),
      addPart(
        getCapsule(0.0095, 0.185, 0.85, 1.0, 0.9, 5, 8),
        suitWhitePipingMat,
        side * 0.190,
        0.182,
        -0.004,
        0,
        0,
        -side * 0.14,
        torsoBreathingGroup
      )
    );
  }

  // Front titanium zipper seam & Dorsal MotoGP Aero Speed Hump
  torsoMotoDetailMeshes.push(
    addPart(getCapsule(0.011, 0.22, 1, 1, 0.72, 5, 10), brushedTitaniumMat, 0, 0.208, 0.152, 0, 0, 0, torsoBreathingGroup),
    addPart(getSphere(0.142, 0.88, 1.32, 0.62, 18, 14), suitCrimsonMat, 0, 0.244, -0.104, 0.06, 0, 0, torsoBreathingGroup),
    addPart(getSphere(0.13, 0.70, 1.28, 0.60, 16, 12), suitWhitePipingMat, 0, 0.247, -0.114, 0.06, 0, 0, torsoBreathingGroup),
    addPart(getSphere(0.121, 0.56, 1.22, 0.56, 16, 12), riderCarbonArmorMat, 0, 0.250, -0.122, 0.06, 0, 0, torsoBreathingGroup)
  );
  for (const cSide of [-1, 1]) {
    torsoMotoDetailMeshes.push(
      addPart(getCapsule(0.008, 0.06, 1, 1, 0.8, 5, 8), suitWhitePipingMat, cSide * 0.028, 0.266, -0.156, 0.06, 0, cSide * 0.78, torsoBreathingGroup)
    );
  }

  // Tailored 3D Polo Shirt Details (Folded collar, placket, buttons, subtle chest crest)
  const poloCollarGeo = track(new THREE.TorusGeometry(0.095, 0.020, 8, 20, Math.PI * 1.62));
  const poloCollarMesh = addPart(poloCollarGeo, casualShirtMat, 0, 0.380, 0.012, Math.PI * 0.5 + 0.14, 0, Math.PI * 0.69, torsoBreathingGroup);
  const poloPlacket = addPart(getRoundedBox(0.038, 0.120, 0.016, 0.004, 1), casualShirtMat, 0, 0.292, 0.144, -0.14, 0, 0, torsoBreathingGroup);
  const poloCrest = addPart(getRoundedBox(0.024, 0.024, 0.008, 0.003, 1), casualAccentMat, 0.080, 0.274, 0.149, -0.06, 0.22, 0, torsoBreathingGroup);
  torsoPoloMeshes.push(poloCollarMesh, poloPlacket, poloCrest);
  for (let pb = 0; pb < 3; pb++) {
    torsoPoloMeshes.push(
      addPart(getCyl(0.0045, 0.0045, 0.006, 8), casualAccentMat, 0, 0.335 - pb * 0.03, 0.147 + pb * 0.003, Math.PI * 0.5, 0, 0, torsoBreathingGroup)
    );
  }

  // Tailored 3D Pullover Hoodie w/ Draped Hood, Drawstrings & Kangaroo Front Pocket
  const hoodieCowl = addPart(track(new THREE.TorusGeometry(0.102, 0.034, 10, 22)), casualShirtMat, 0, 0.370, -0.002, Math.PI * 0.5 + 0.12, 0, 0, torsoBreathingGroup);
  const hoodieHoodBackGeo = track(new THREE.SphereGeometry(0.122, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62));
  hoodieHoodBackGeo.scale(1.08, 0.92, 1.14);
  const hoodieHoodBack = addPart(hoodieHoodBackGeo, casualShirtMat, 0, 0.354, -0.110, -1.06, 0, 0, torsoBreathingGroup);
  const hoodiePocket = addPart(getRoundedBox(0.23, 0.128, 0.048, 0.016, 2), casualShirtMat, 0, 0.088, 0.126, 0.04, 0, 0, torsoBreathingGroup);
  const hoodiePocketTrim = addPart(getRoundedBox(0.198, 0.012, 0.052, 0.004, 1), casualAccentMat, 0, 0.145, 0.125, 0.04, 0, 0, torsoBreathingGroup);
  torsoHoodieMeshes.push(hoodieCowl, hoodieHoodBack, hoodiePocket, hoodiePocketTrim);
  for (const dSide of [-1, 1]) {
    torsoHoodieMeshes.push(
      addPart(getCapsule(0.005, 0.112, 1, 1, 1, 4, 8), casualAccentMat, dSide * 0.028, 0.282, 0.149, -0.08, 0, dSide * 0.04, torsoBreathingGroup),
      addPart(getCyl(0.0062, 0.0062, 0.016, 8), brushedTitaniumMat, dSide * 0.031, 0.218, 0.156, 0, 0, 0, torsoBreathingGroup)
    );
  }

  // Tailored 3D Bomber / Leather Jacket (Inner White Tee + Zipper Seam + Stand Collar + Lapels)
  const jacketInnerStrip = addPart(getRoundedBox(0.074, 0.34, 0.024, 0.006, 1), jacketInnerTeeMat, 0, 0.205, 0.142, -0.04, 0, 0, torsoBreathingGroup);
  const jacketCollar = addPart(track(new THREE.TorusGeometry(0.097, 0.023, 8, 20, Math.PI * 1.56)), casualShirtMat, 0, 0.378, -0.002, Math.PI * 0.5 + 0.08, 0, Math.PI * 0.72, torsoBreathingGroup);
  const jacketHem = addPart(track(new THREE.TorusGeometry(0.140, 0.018, 8, 22)), darkTrimMat, 0, -0.002, 0, Math.PI * 0.5, 0, 0, torsoBreathingGroup);
  jacketHem.scale.set(1.02, 0.78, 1.0);
  torsoJacketMeshes.push(jacketInnerStrip, jacketCollar, jacketHem);
  for (const jSide of [-1, 1]) {
    torsoJacketMeshes.push(
      addPart(getRoundedBox(0.052, 0.31, 0.028, 0.008, 1), casualShirtMat, jSide * 0.062, 0.21, 0.143, -0.04, jSide * 0.16, 0, torsoBreathingGroup),
      addPart(getCapsule(0.0055, 0.29, 1, 1, 0.7, 4, 8), brushedTitaniumMat, jSide * 0.038, 0.205, 0.154, -0.04, 0, 0, torsoBreathingGroup),
      addPart(getRoundedBox(0.058, 0.014, 0.024, 0.004, 1), casualAccentMat, jSide * 0.108, 0.096, 0.136, 0.06, jSide * 0.32, jSide * 0.22, torsoBreathingGroup)
    );
  }

  // Classic 3-Piece Tailored Suit (Dress Shirt V, Silk Tie, 4-Button Waistcoat Vest, Jacket Lapels, Pocket Square)
  const suitShirtFront = addPart(getRoundedBox(0.094, 0.19, 0.028, 0.006, 1), suitDressShirtMat, 0, 0.295, 0.138, -0.08, 0, 0, torsoBreathingGroup);
  const suitShirtCollar = addPart(track(new THREE.TorusGeometry(0.091, 0.020, 8, 18, Math.PI * 1.65)), suitDressShirtMat, 0, 0.380, 0.006, Math.PI * 0.5 + 0.16, 0, Math.PI * 0.675, torsoBreathingGroup);
  const suitTieKnot = addPart(getRoundedBox(0.026, 0.028, 0.018, 0.005, 1), suitTieMat, 0, 0.342, 0.151, -0.1, 0, 0, torsoBreathingGroup);
  const suitTieBlade = addPart(getRoundedBox(0.026, 0.155, 0.012, 0.004, 1), suitTieMat, 0, 0.258, 0.153, -0.05, 0, 0, torsoBreathingGroup);
  const suitVestPanel = addPart(getRoundedBox(0.130, 0.24, 0.034, 0.008, 2), suitVestMat, 0, 0.136, 0.138, 0.02, 0, 0, torsoBreathingGroup);
  const suitPocketSq = addPart(getRoundedBox(0.038, 0.016, 0.01, 0.003, 1), suitDressShirtMat, 0.096, 0.258, 0.150, -0.06, 0.22, 0.08, torsoBreathingGroup);
  torsoSuitMeshes.push(suitShirtFront, suitShirtCollar, suitTieKnot, suitTieBlade, suitVestPanel, suitPocketSq);
  for (let vb = 0; vb < 4; vb++) {
    torsoSuitMeshes.push(
      addPart(getCyl(0.0055, 0.0055, 0.008, 8), darkTrimMat, 0, 0.205 - vb * 0.042, 0.156, Math.PI * 0.5, 0, 0, torsoBreathingGroup)
    );
  }
  for (const sSide of [-1, 1]) {
    // Sculpted notched suit jacket lapels & lower blazer flap
    torsoSuitMeshes.push(
      addPart(getRoundedBox(0.056, 0.28, 0.034, 0.008, 1), casualShirtMat, sSide * 0.075, 0.224, 0.143, -0.05, sSide * 0.18, sSide * 0.14, torsoBreathingGroup),
      addPart(getRoundedBox(0.092, 0.15, 0.032, 0.008, 1), casualShirtMat, sSide * 0.088, 0.042, 0.133, 0.04, sSide * 0.2, 0, torsoBreathingGroup)
    );
  }

  // Neck Collar -> Neck -> Open-Eyeport MotoGP Helmet OR Balanced Sculpted Human Head
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.376, 0.01);
  spineThoraxGroup.add(neckGroup);

  shirtPrimaryMeshes.push(
    addPart(track(new THREE.TorusGeometry(0.085, 0.021, 10, 22)), suitFlexRibMat, 0, 0.0, 0, Math.PI * 0.5, 0, 0, neckGroup)
  );
  const neckCylinderMesh = addPart(
    getTaperedLimb(0.069, 0.074, 0.082, 0.118, 0.98, 1.02, 14),
    riderBalaclavaMat,
    0,
    0.05,
    0,
    0,
    0,
    0,
    neckGroup
  );

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.148, 0.012);
  neckGroup.add(helmetGroup);

  // Unified 1.06x human head pivot so face, hair, cap & aviators harmonize cleanly with athletic torso
  const humanHeadPivot = new THREE.Group();
  humanHeadPivot.scale.setScalar(1.06);
  helmetGroup.add(humanHeadPivot);

  // Fitted Nomex Balaclava & Inner Cheek Pads around Sculpted Hero Face (MotoGP helmet mode ONLY)
  const balaclavaCapGeo = track(
    new THREE.SphereGeometry(0.0985, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)
  );
  balaclavaCapGeo.scale(0.84, 1.04, 1.04);
  balaclavaCapGeo.computeVertexNormals();
  headMotoHelmetMeshes.push(
    addPart(balaclavaCapGeo, riderBalaclavaMat, 0, 0.012, -0.005, -0.1, 0, 0, humanHeadPivot),
    // Lower face gaiter / balaclava wrapping cheeks, chin & upper lip while exposing eyes & upper nose bridge
    addPart(
      getTaperedLimb(0.082, 0.077, 0.068, 0.105, 0.89, 1.03, 18),
      riderBalaclavaMat,
      0,
      -0.066,
      0.01,
      0.16,
      0,
      0,
      humanHeadPivot
    ),
    // Snug nose-mouth cloth bridge right under eyeport
    addPart(
      getSphere(0.062, 0.92, 0.68, 1.18, 16, 12),
      riderBalaclavaMat,
      0,
      -0.025,
      0.036,
      0.1,
      0,
      0,
      humanHeadPivot
    )
  );

  // Proportionally fitted MotoGP Outer Shell Container around humanHeadPivot
  const motoShellGroup = new THREE.Group();
  motoShellGroup.position.set(0, 0.006, -0.002);
  motoShellGroup.scale.set(0.73, 0.78, 0.75);
  helmetGroup.add(motoShellGroup);

  headMotoHelmetMeshes.push(
    addPart(getSphere(0.156, 0.91, 1.02, 1.06, 18, 14), riderBalaclavaMat, 0, 0.008, -0.01, 0.06, 0, 0, motoShellGroup)
  );
  for (const hSide of [-1, 1]) {
    headMotoHelmetMeshes.push(
      addPart(getSphere(0.066, 0.55, 0.95, 1.05, 12, 10), darkTrimMat, hSide * 0.114, -0.018, 0.055, 0, -hSide * 0.22, 0, motoShellGroup)
    );
  }

  // Continuous Watertight Sculpted Adult Male Head (Always visible: bare, capped, AND inside MotoGP helmet!)
  const sculptedHeroHeadGeo = track(createSculptedHeadGeometry('hero_male'));
  headHumanMeshes.push(
    addPart(sculptedHeroHeadGeo, heroHeadMat, 0, 0, 0, 0, 0, 0, humanHeadPivot)
  );

  const eyeballSphereGeo = track(new THREE.SphereGeometry(0.0114, 24, 18));
  for (const eSide of [-1, 1] as Array<-1 | 1>) {
    const ex = eSide * 0.0305;
    const ey = 0.0175;
    const ez = 0.0762;

    // Glossy 3D eyeball tucked inside sculpted orbital hollow (rotated -PI/2 so iris texture faces +Z!)
    headHumanMeshes.push(
      addPart(eyeballSphereGeo, heroEyeballMat, ex, ey, ez, 0, -Math.PI * 0.5, 0, humanHeadPivot)
    );

    // Sculpted upper eyelid fold & crisp dark upper lash border hugging eyeball curvature
    const upperLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ex - eSide * 0.0115, ey - 0.001, ez + 0.0045),
      new THREE.Vector3(ex - eSide * 0.004, ey + 0.0052, ez + 0.0108),
      new THREE.Vector3(ex + eSide * 0.0045, ey + 0.0054, ez + 0.0104),
      new THREE.Vector3(ex + eSide * 0.012, ey + 0.0005, ez + 0.0042),
    ]);
    const upperLidGeo = track(new THREE.TubeGeometry(upperLidCurve, 14, 0.0021, 7, false));
    const lashLineGeo = track(new THREE.TubeGeometry(upperLidCurve, 14, 0.00135, 6, false));

    const lowerLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ex - eSide * 0.0105, ey - 0.0018, ez + 0.0048),
      new THREE.Vector3(ex, ey - 0.0052, ez + 0.0108),
      new THREE.Vector3(ex + eSide * 0.011, ey - 0.0008, ez + 0.0045),
    ]);
    const lowerLidGeo = track(new THREE.TubeGeometry(lowerLidCurve, 12, 0.0016, 6, false));

    // Defined masculine brow curve along sculpted supraorbital ridge
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(eSide * 0.013, 0.0322, 0.0885),
      new THREE.Vector3(eSide * 0.025, 0.0342, 0.089),
      new THREE.Vector3(eSide * 0.038, 0.0346, 0.085),
      new THREE.Vector3(eSide * 0.048, 0.0322, 0.0775),
    ]);
    const browGeo = track(new THREE.TubeGeometry(browCurve, 14, 0.0025, 6, false));

    // Sculpted 3D ear shell & outer helix rim
    const earRimGeo = track(new THREE.TorusGeometry(0.0112, 0.0028, 7, 14, Math.PI * 1.38));

    headHumanMeshes.push(
      addPart(upperLidGeo, riderSkinMat, 0, 0.001, 0.0004, 0, 0, 0, humanHeadPivot),
      addPart(lashLineGeo, riderBrowMat, 0, -0.0002, 0.0012, 0, 0, 0, humanHeadPivot),
      addPart(lowerLidGeo, riderSkinShadowMat, 0, 0, 0.0004, 0, 0, 0, humanHeadPivot),
      addPart(browGeo, riderBrowMat, 0, 0, 0, 0, 0, 0, humanHeadPivot)
    );
    headEarMeshes.push(
      addPart(
        getSphere(0.0165, 0.34, 0.96, 0.66, 10, 8),
        riderSkinMat,
        eSide * 0.073,
        -0.001,
        -0.008,
        0,
        eSide * 0.24,
        0,
        humanHeadPivot
      ),
      addPart(
        earRimGeo,
        riderSkinShadowMat,
        eSide * 0.0745,
        0.001,
        -0.009,
        0,
        eSide * (Math.PI * 0.5 - 0.24),
        eSide * -0.45,
        humanHeadPivot
      )
    );
  }

  // Stylized Textured Dark Short Undercut Hair Top (clean +4.5mm..+14mm clearance, zero Z-fighting)
  const heroUndercutHairGeo = track(createHeroUndercutHairGeometry());
  headBareHairMeshes.push(
    addPart(heroUndercutHairGeo, hairMat, 0, 0, 0, 0, 0, 0, humanHeadPivot)
  );

  // 3D Aviator Sunglasses (toggleable in Wardrobe: Gold gradient or Black smoked)
  const { leftLensGeo, leftRimGeo, rightLensGeo, rightRimGeo } = createAviatorLensGeometries();
  track(leftLensGeo);
  track(leftRimGeo);
  track(rightLensGeo);
  track(rightRimGeo);

  const leftLensMesh = addPart(leftLensGeo, aviatorLensMat, -0.0295, 0.0175, 0.0955, 0.04, -0.1, 0, humanHeadPivot);
  const rightLensMesh = addPart(rightLensGeo, aviatorLensMat, 0.0295, 0.0175, 0.0955, 0.04, 0.1, 0, humanHeadPivot);
  leftLensMesh.renderOrder = 4;
  rightLensMesh.renderOrder = 4;

  const leftRimMesh = addPart(leftRimGeo, aviatorFrameMat, -0.0295, 0.0175, 0.0955, 0.04, -0.1, 0, humanHeadPivot);
  const rightRimMesh = addPart(rightRimGeo, aviatorFrameMat, 0.0295, 0.0175, 0.0955, 0.04, 0.1, 0, humanHeadPivot);

  const browBarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.041, 0.0325, 0.0965),
    new THREE.Vector3(-0.018, 0.0338, 0.0992),
    new THREE.Vector3(0, 0.0342, 0.1),
    new THREE.Vector3(0.018, 0.0338, 0.0992),
    new THREE.Vector3(0.041, 0.0325, 0.0965),
  ]);
  const noseBridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.01, 0.0225, 0.099),
    new THREE.Vector3(0, 0.0252, 0.101),
    new THREE.Vector3(0.01, 0.0225, 0.099),
  ]);
  headGlassesMeshes.push(
    leftLensMesh,
    rightLensMesh,
    leftRimMesh,
    rightRimMesh,
    addPart(track(new THREE.TubeGeometry(browBarCurve, 16, 0.00125, 7, false)), aviatorFrameMat, 0, 0, 0, 0, 0, 0, humanHeadPivot),
    addPart(track(new THREE.TubeGeometry(noseBridgeCurve, 12, 0.0012, 6, false)), aviatorFrameMat, 0, 0, 0, 0, 0, 0, humanHeadPivot)
  );
  for (const gSide of [-1, 1] as Array<-1 | 1>) {
    const templeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(gSide * 0.0505, 0.023, 0.091),
      new THREE.Vector3(gSide * 0.0725, 0.0185, 0.046),
      new THREE.Vector3(gSide * 0.075, 0.014, -0.006),
      new THREE.Vector3(gSide * 0.074, 0.004, -0.022),
      new THREE.Vector3(gSide * 0.0715, -0.009, -0.028),
    ]);
    headGlassesMeshes.push(
      addPart(
        track(new THREE.TubeGeometry(templeCurve, 18, 0.00125, 6, false)),
        aviatorFrameMat,
        0,
        0,
        0,
        0,
        0,
        0,
        humanHeadPivot
      )
    );
  }

  // 3D Baseball Cap snugly calibrated onto sculpted hero_male cranium
  const capCrownGeo = track(new THREE.SphereGeometry(0.097, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5));
  capCrownGeo.scale(0.84, 0.96, 1.03);
  capCrownGeo.computeVertexNormals();
  const capBrimGeo = track(
    new THREE.CylinderGeometry(0.088, 0.092, 0.009, 20, 1, false, -Math.PI * 0.34, Math.PI * 0.68)
  );
  capBrimGeo.scale(0.95, 1, 1.32);
  headCapMeshes.push(
    addPart(capCrownGeo, capMainMat, 0, 0.032, -0.005, -0.14, 0, 0, humanHeadPivot),
    addPart(capBrimGeo, capMainMat, 0, 0.049, 0.028, 0.14, 0, 0, humanHeadPivot),
    addPart(getSphere(0.0085, 1.0, 0.6, 1.0, 10, 6), capAccentMat, 0, 0.123, -0.016, 0, 0, 0, humanHeadPivot),
    addPart(getRoundedBox(0.032, 0.022, 0.008, 0.0025), capAccentMat, 0, 0.074, 0.086, -0.24, 0, 0, humanHeadPivot),
    addPart(getRoundedBox(0.044, 0.012, 0.014, 0.0025), darkTrimMat, 0, 0.036, -0.098, 0, 0, 0, humanHeadPivot)
  );

  // Calibrated MotoGP Aerodynamic Helmet Shell around real humanHeadPivot (replaces legacy oversized mask!)
  const crownShellGeo = track(new THREE.SphereGeometry(0.194, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.355));
  crownShellGeo.scale(0.93, 1.0, 1.18);
  crownShellGeo.computeVertexNormals();
  headMotoHelmetMeshes.push(
    addPart(crownShellGeo, helmetShellMat, 0, 0.016, -0.012, 0.08, 0, 0, motoShellGroup)
  );

  const crownCarbonGeo = track(new THREE.SphereGeometry(0.196, 12, 12, Math.PI * 0.5 - 0.16, 0.32, 0, Math.PI * 0.35));
  crownCarbonGeo.scale(0.93, 1.0, 1.18);
  crownCarbonGeo.computeVertexNormals();
  headMotoHelmetMeshes.push(
    addPart(crownCarbonGeo, riderCarbonArmorMat, 0, 0.016, -0.012, 0.08, 0, 0, motoShellGroup)
  );

  const rearCarbonGeo = track(new THREE.SphereGeometry(0.196, 12, 12, Math.PI * 1.5 - 0.16, 0.32, 0, Math.PI * 0.68));
  rearCarbonGeo.scale(0.93, 1.0, 1.18);
  rearCarbonGeo.computeVertexNormals();
  headMotoHelmetMeshes.push(
    addPart(rearCarbonGeo, riderCarbonArmorMat, 0, 0.016, -0.012, 0.08, 0, 0, motoShellGroup)
  );

  for (const hSide of [-1, 1]) {
    const crimsonArcGeo = track(
      new THREE.SphereGeometry(0.1968, 10, 12, Math.PI * 0.5 + hSide * 0.24 - 0.06, 0.12, 0.04, Math.PI * 0.31)
    );
    crimsonArcGeo.scale(0.93, 1.0, 1.18);
    crimsonArcGeo.computeVertexNormals();
    headMotoHelmetMeshes.push(
      addPart(crimsonArcGeo, helmetCrimsonGraphicMat, 0, 0.016, -0.012, 0.08, 0, 0, motoShellGroup)
    );

    const whitePinGeo = track(
      new THREE.SphereGeometry(0.1972, 8, 12, Math.PI * 0.5 + hSide * 0.175 - 0.018, 0.036, 0.04, Math.PI * 0.31)
    );
    whitePinGeo.scale(0.93, 1.0, 1.18);
    whitePinGeo.computeVertexNormals();
    headMotoHelmetMeshes.push(
      addPart(whitePinGeo, suitWhitePipingMat, 0, 0.016, -0.012, 0.08, 0, 0, motoShellGroup)
    );

    const rearCrimsonGeo = track(
      new THREE.SphereGeometry(0.1968, 10, 12, Math.PI * 1.5 + hSide * 0.26 - 0.07, 0.14, 0.05, Math.PI * 0.62)
    );
    rearCrimsonGeo.scale(0.93, 1.0, 1.18);
    rearCrimsonGeo.computeVertexNormals();
    headMotoHelmetMeshes.push(
      addPart(rearCrimsonGeo, helmetCrimsonGraphicMat, 0, 0.016, -0.012, 0.08, 0, 0, motoShellGroup)
    );
  }

  const backSidesShellGeo = track(
    new THREE.SphereGeometry(0.194, 22, 12, Math.PI * 0.5 + 0.76, Math.PI * 2 - 1.52, Math.PI * 0.34, Math.PI * 0.44)
  );
  backSidesShellGeo.scale(0.93, 1.0, 1.18);
  backSidesShellGeo.computeVertexNormals();
  headMotoHelmetMeshes.push(
    addPart(backSidesShellGeo, helmetShellMat, 0, 0.016, -0.012, 0.08, 0, 0, motoShellGroup)
  );

  const chinShellGeo = track(
    new THREE.SphereGeometry(0.192, 20, 10, Math.PI * 0.5 - 0.85, 1.7, Math.PI * 0.57, Math.PI * 0.24)
  );
  chinShellGeo.scale(0.92, 1.02, 1.24);
  chinShellGeo.computeVertexNormals();
  headMotoHelmetMeshes.push(
    addPart(chinShellGeo, helmetShellMat, 0, 0.008, 0.002, 0.12, 0, 0, motoShellGroup)
  );

  for (const hSide of [-1, 1]) {
    headMotoHelmetMeshes.push(
      addPart(getCapsule(0.009, 0.095, 0.65, 1.0, 0.9, 5, 8), suitCrimsonMat, hSide * 0.142, -0.058, 0.085, 1.25, hSide * 0.38, 0, motoShellGroup)
    );
  }
  headMotoHelmetMeshes.push(
    addPart(track(new THREE.TorusGeometry(0.148, 0.022, 10, 22)), darkTrimMat, 0, -0.105, 0.015, Math.PI * 0.5 + 0.14, 0, 0, motoShellGroup),
    addPart(getRoundedBox(0.078, 0.034, 0.038, 0.012), riderCarbonArmorMat, 0, -0.078, 0.224, 0.2, 0, 0, motoShellGroup),
    addPart(getRoundedBox(0.046, 0.01, 0.042, 0.004), suitCrimsonMat, 0, -0.078, 0.228, 0.2, 0, 0, motoShellGroup)
  );

  const visorShieldGeo = track(
    new THREE.SphereGeometry(0.197, 24, 12, Math.PI * 0.5 - 0.82, 1.64, Math.PI * 0.35, Math.PI * 0.235)
  );
  visorShieldGeo.scale(0.94, 1.01, 1.21);
  visorShieldGeo.computeVertexNormals();
  const visorMesh = addPart(visorShieldGeo, helmetVisorMat, 0, 0.014, -0.002, 0.09, 0, 0, motoShellGroup);
  visorMesh.renderOrder = 5;
  headMotoHelmetMeshes.push(visorMesh);

  headMotoHelmetMeshes.push(
    addPart(getRoundedBox(0.026, 0.018, 0.018, 0.006), brushedTitaniumMat, 0, -0.036, 0.236, 0.1, 0, 0, motoShellGroup)
  );
  for (const hSide of [-1, 1]) {
    headMotoHelmetMeshes.push(
      addPart(getCyl(0.03, 0.03, 0.016, 14), brushedTitaniumMat, hSide * 0.172, 0.012, 0.044, 0, 0, Math.PI / 2, motoShellGroup),
      addPart(getCyl(0.014, 0.014, 0.02, 10), suitCrimsonMat, hSide * 0.175, 0.012, 0.044, 0, 0, Math.PI / 2, motoShellGroup),
      addPart(getCapsule(0.013, 0.048, 1.2, 0.7, 1.0, 5, 8), riderCarbonArmorMat, hSide * 0.056, 0.132, 0.105, 1.15, 0, 0, motoShellGroup)
    );
  }
  headMotoHelmetMeshes.push(
    addPart(getSphere(0.118, 0.96, 0.25, 0.88, 14, 10), riderCarbonArmorMat, 0, 0.054, -0.168, -0.18, 0, 0, motoShellGroup),
    addPart(getSphere(0.122, 1.02, 0.09, 0.65, 12, 8), suitCrimsonMat, 0, 0.058, -0.182, -0.18, 0, 0, motoShellGroup)
  );

  /* ==========================================================================
     2. CLAVICLE + 2-BONE IK ARMS (NATURAL SHOULDERS & ELBOWS, ZERO PROTRUDING BALLS)
     ========================================================================== */
  interface CharArmRig {
    side: -1 | 1;
    clavicleGroup: THREE.Group;
    upperArmGroup: THREE.Group;
    forearmGroup: THREE.Group;
    handGroup: THREE.Group;
    shoulderBaseInThorax: THREE.Vector3;
  }
  const armRigs: CharArmRig[] = [];

  const upperArmLimbGeo = getRoundBicepGeo(UPPER_ARM_LEN, 1.08, 1.14, 22);
  const forearmLimbGeo = getDownwardLimbGeo(0.052, 0.048, 0.039, FOREARM_LEN, 1.00, 1.06, 18);

  const wristWatchGroup = new THREE.Group();
  const classicWatchGroup = new THREE.Group();
  const smartWatchGroup = new THREE.Group();
  wristWatchGroup.add(classicWatchGroup, smartWatchGroup);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    const clavicleGroup = new THREE.Group();
    clavicleGroup.position.set(side * 0.048, 0.328, 0.0);
    spineThoraxGroup.add(clavicleGroup);

    // Broad muscular clavicle/trapezius shoulder yoke
    shirtPrimaryMeshes.push(
      addPart(
        getCapsule(0.045, 0.110, 0.90, 0.82, 0.92, 6, 12),
        suitLeatherMat,
        side * 0.075,
        -0.006,
        0.0,
        0,
        0,
        Math.PI * 0.5 + side * 0.035,
        clavicleGroup
      )
    );

    const upperArmGroup = new THREE.Group();
    upperArmGroup.position.set(side * 0.150, -0.010, 0.0);
    clavicleGroup.add(upperArmGroup);

    // Athletic rounded deltoid cap tucked cleanly under broadened shoulder yoke
    armUpperShirtMeshes.push(
      addPart(
        getTaperedLimb(0.056, 0.072, 0.068, 0.116, 1.04, 1.1, 16),
        suitCrimsonMat,
        -side * 0.003,
        -0.030,
        0.0,
        0,
        0,
        side * 0.08,
        upperArmGroup
      )
    );
    armMotoDetailMeshes.push(
      addPart(getSphere(0.065, 0.94, 0.90, 1.04, 14, 10), suitWhitePipingMat, side * 0.010, -0.024, 0.006, 0, 0, 0, upperArmGroup),
      addPart(getSphere(0.060, 0.90, 0.86, 1.0, 14, 10), riderCarbonArmorMat, side * 0.015, -0.026, 0.010, 0, 0, 0, upperArmGroup),
      addPart(getSphere(0.034, 0.74, 0.86, 0.84, 12, 8), brushedTitaniumMat, side * 0.051, -0.024, 0.008, 0, 0, 0, upperArmGroup)
    );

    // Round x1.5 muscular bicep/tricep shaft + lateral MotoGP trim hugging outer curve
    armUpperShirtMeshes.push(
      addPart(upperArmLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, upperArmGroup)
    );
    armMotoDetailMeshes.push(
      addPart(getCapsule(0.026, UPPER_ARM_LEN * 0.50, 0.88, 1.0, 1.04, 5, 10), suitCrimsonMat, side * 0.076, -UPPER_ARM_LEN * 0.48, 0, 0, 0, 0, upperArmGroup)
    );
    for (const pSide of [-1, 1]) {
      armMotoDetailMeshes.push(
        addPart(getCapsule(0.0085, UPPER_ARM_LEN * 0.52, 0.88, 1.0, 0.9, 4, 8), suitWhitePipingMat, side * 0.082, -UPPER_ARM_LEN * 0.48, pSide * 0.028, 0, 0, 0, upperArmGroup)
      );
    }

    // Forearm positioned strictly at distal end of upperArm (`y = -UPPER_ARM_LEN`)
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -UPPER_ARM_LEN, 0);
    upperArmGroup.add(forearmGroup);

    // Muscular elbow transition & brachioradialis fullness
    armForearmSkinMeshes.push(
      addPart(getSphere(0.049, 0.94, 0.96, 0.96, 14, 10), suitSmoothBlackMat, 0, -0.003, -0.002, 0, 0, 0, forearmGroup)
    );
    for (let er = -1; er <= 1; er++) {
      armForearmRibMeshes.push(
        addPart(
          getSphere(0.051, 0.98, 0.16, 0.96, 12, 8),
          er === 0 ? suitWhitePipingMat : suitFlexRibMat,
          0,
          -0.018 + er * 0.013,
          -0.009,
          0,
          0,
          0,
          forearmGroup
        )
      );
    }
    armMotoDetailMeshes.push(
      addPart(getSphere(0.045, 0.88, 1.20, 0.72, 12, 10), suitCrimsonMat, 0, -0.012, -0.032, 0, 0, 0, forearmGroup),
      addPart(getSphere(0.038, 0.82, 1.10, 0.66, 12, 10), brushedTitaniumMat, 0, -0.012, -0.042, 0, 0, 0, forearmGroup)
    );

    armForearmSkinMeshes.push(
      addPart(forearmLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, forearmGroup)
    );
    armLongSleeveCuffMeshes.push(
      addPart(track(new THREE.TorusGeometry(0.041, 0.010, 8, 16)), darkTrimMat, 0, -FOREARM_LEN + 0.02, 0, Math.PI * 0.5, 0, 0, forearmGroup)
    );
    armSuitShirtCuffMeshes.push(
      addPart(getTaperedLimb(0.042, 0.041, 0.040, 0.028, 1.0, 1.04, 14), suitDressShirtMat, 0, -FOREARM_LEN + 0.008, 0, 0, 0, 0, forearmGroup)
    );
    armMotoDetailMeshes.push(
      addPart(getCapsule(0.021, FOREARM_LEN * 0.46, 0.80, 1.0, 0.96, 5, 10), riderCarbonArmorMat, side * 0.040, -FOREARM_LEN * 0.45, 0, 0, 0, 0, forearmGroup),
      addPart(getTaperedLimb(0.054, 0.052, 0.046, 0.098, 1.04, 1.04, 14), suitCrimsonMat, 0, -FOREARM_LEN + 0.052, 0, 0, 0, 0, forearmGroup),
      addPart(track(new THREE.TorusGeometry(0.044, 0.006, 8, 16)), suitWhitePipingMat, 0, -FOREARM_LEN + 0.012, 0, Math.PI * 0.5, 0, 0, forearmGroup)
    );

    // 3D Luxury Classic Watch & Colored OLED Smartwatch fitted cleanly onto beefier wrist
    if (side === 1) {
      wristWatchGroup.position.set(0, -FOREARM_LEN + 0.048, 0);
      // Classic round chronograph
      addPart(track(new THREE.TorusGeometry(0.0425, 0.0085, 8, 18)), watchStrapMat, 0, 0, 0, Math.PI * 0.5, 0, 0, classicWatchGroup);
      const wCase = addPart(getCyl(0.022, 0.022, 0.011, 18), watchCaseMat, 0.041, 0, 0.004, 0, 0, Math.PI * 0.5, classicWatchGroup);
      const wDial = addPart(getCyl(0.017, 0.017, 0.004, 16), watchDialMat, 0.047, 0, 0.004, 0, 0, Math.PI * 0.5, classicWatchGroup);
      addPart(getRoundedBox(0.004, 0.011, 0.003, 0.001), watchHandMat, 0.0495, 0.004, 0.004, 0, 0, 0, classicWatchGroup);
      addPart(getRoundedBox(0.004, 0.003, 0.01, 0.001), watchHandMat, 0.0495, 0, 0.009, 0, 0, 0, classicWatchGroup);
      addPart(getCyl(0.004, 0.004, 0.006, 8), watchCaseMat, 0.042, 0, 0.026, Math.PI * 0.5, 0, 0, classicWatchGroup);
      wCase.renderOrder = 1;
      wDial.renderOrder = 2;

      // Colored OLED Smartwatch
      addPart(track(new THREE.TorusGeometry(0.0435, 0.0095, 8, 18)), smartWatchStrapMat, 0, 0, 0, Math.PI * 0.5, 0, 0, smartWatchGroup);
      addPart(getRoundedBox(0.012, 0.042, 0.034, 0.006), smartWatchCaseMat, 0.043, 0, 0.003, 0, 0, 0, smartWatchGroup);
      addPart(getRoundedBox(0.004, 0.034, 0.026, 0.004), darkTrimMat, 0.0485, 0, 0.003, 0, 0, 0, smartWatchGroup);
      addPart(getRoundedBox(0.003, 0.026, 0.019, 0.003), smartWatchScreenMat, 0.0505, 0, 0.003, 0, 0, 0, smartWatchGroup);
      addPart(getCyl(0.004, 0.004, 0.007, 8), smartWatchCaseMat, 0.044, 0.005, 0.023, Math.PI * 0.5, 0, 0, smartWatchGroup);

      forearmGroup.add(wristWatchGroup);
    }

    // Sculpted Anatomical Closed Hero Fist / Armored Glove at wrist (4 curled 3-segment fingers + locked opposing thumb)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -FOREARM_LEN, 0);
    handGroup.scale.setScalar(1.06);
    forearmGroup.add(handGroup);

    // 1. Wrist collar bridge, beveled metacarpal palm block, thenar thumb muscle & hypothenar hammer-fist ridge
    handGlovePrimaryMeshes.push(
      addPart(getSphere(0.036, 0.96, 0.86, 1.0, 14, 10), gloveMat, 0, -0.004, 0, 0, 0, 0, handGroup),
      addPart(getRoundedBox(0.044, 0.062, 0.072, 0.014, 2), gloveMat, -side * 0.001, -0.035, 0.001, 0, 0, -side * 0.05, handGroup),
      addPart(getSphere(0.022, 0.88, 1.24, 0.94, 12, 10), gloveMat, -side * 0.016, -0.030, 0.026, 0.16, 0, -side * 0.24, handGroup),
      addPart(getCapsule(0.015, 0.036, 0.92, 1.0, 0.95, 5, 10), gloveMat, -side * 0.004, -0.040, -0.031, 0, 0, -side * 0.08, handGroup)
    );

    // 2. Sculpted dorsal metacarpal tendon ridges connecting wrist to the 4 MCP knuckles
    const fistFingerSpecs = [
      { z: 0.0255, w: 0.0185, len: 0.034, yMcp: -0.064, scale: 1.0 },   // index
      { z: 0.0085, w: 0.0195, len: 0.037, yMcp: -0.066, scale: 1.05 },  // middle
      { z: -0.0085, w: 0.0185, len: 0.035, yMcp: -0.065, scale: 1.0 },  // ring
      { z: -0.0245, w: 0.0165, len: 0.030, yMcp: -0.062, scale: 0.9 },  // pinky
    ];
    for (const f of fistFingerSpecs) {
      // Dorsal metacarpal bridge
      handGlovePrimaryMeshes.push(
        addPart(getCapsule(0.0085 * f.scale, 0.034, 0.85, 1.0, 0.95, 4, 8), gloveMat, side * 0.018, -0.038, f.z, 0, 0, -side * 0.06, handGroup)
      );
      // MCP knuckle dome (proud outer-bottom corner of fist)
      handGlovePrimaryMeshes.push(
        addPart(getSphere(0.0115 * f.scale, 1.05, 0.98, 0.96, 12, 10), gloveMat, side * 0.017, f.yMcp, f.z, 0, 0, 0, handGroup)
      );
      // Proximal phalanx sweeping tightly inward (-side * X) along the bottom flat face of the fist
      handGlovePrimaryMeshes.push(
        addPart(
          getRoundedBox(f.len, 0.0195 * f.scale, f.w, 0.007, 2),
          gloveMat,
          side * 0.002,
          f.yMcp - 0.0085,
          f.z,
          0,
          0,
          side * 0.24,
          handGroup
        )
      );
      // PIP knuckle crease dome (front-bottom turn)
      handGlovePrimaryMeshes.push(
        addPart(getSphere(0.0102 * f.scale, 1.02, 0.92, 0.94, 10, 8), gloveMat, -side * 0.012, f.yMcp - 0.006, f.z, 0, 0, 0, handGroup)
      );
      // Middle + distal phalanges tucked solidly upward into the palm hollow (zero hollow gaps)
      handGlovePrimaryMeshes.push(
        addPart(
          getRoundedBox(0.020 * f.scale, 0.028 * f.scale, f.w * 0.94, 0.0065, 2),
          gloveMat,
          -side * 0.018,
          f.yMcp + 0.009,
          f.z,
          0,
          0,
          -side * 0.18,
          handGroup
        )
      );
      // Crisp titanium knuckle stud aligned directly over each real MCP dome
      armMotoDetailMeshes.push(
        addPart(getSphere(0.0072 * f.scale, 0.92, 0.95, 0.95, 10, 8), brushedTitaniumMat, side * 0.0265, f.yMcp + 0.003, f.z, 0, 0, 0, handGroup)
      );
      // Subtle PIP dorsal armor ridge on curled proximal-to-middle bend
      armMotoDetailMeshes.push(
        addPart(getCapsule(0.0046 * f.scale, 0.009, 0.95, 1.0, 0.9, 4, 8), riderCarbonArmorMat, side * 0.002, f.yMcp - 0.0175, f.z, Math.PI * 0.5, 0, side * 0.18, handGroup)
      );
    }

    // 3. Opposing 2-Joint Locked Thumb wrapping diagonally across the curled index & middle fingers
    handGloveAccentMeshes.push(
      addPart(getCapsule(0.0112, 0.025, 0.95, 1.0, 0.92, 6, 10), gloveMat, -side * 0.021, -0.044, 0.028, -0.52, 0, -side * 0.28, handGroup),
      addPart(getSphere(0.0114, 0.96, 0.96, 0.96, 10, 8), gloveMat, -side * 0.024, -0.056, 0.019, 0, 0, 0, handGroup),
      addPart(getCapsule(0.0102, 0.024, 0.92, 1.0, 0.95, 6, 10), gloveMat, -side * 0.026, -0.058, 0.005, Math.PI * 0.48, 0, side * 0.18, handGroup)
    );

    // 4. Beveled Armored Glove Backplate, Knuckle Shell & Crimson Dorsal Piping
    armMotoDetailMeshes.push(
      addPart(getRoundedBox(0.016, 0.022, 0.072, 0.006, 2), riderCarbonArmorMat, side * 0.0205, -0.059, 0.0005, 0, 0, -side * 0.08, handGroup),
      addPart(getRoundedBox(0.011, 0.028, 0.062, 0.004, 2), riderCarbonArmorMat, side * 0.021, -0.032, 0.001, 0, 0, -side * 0.06, handGroup),
      addPart(getCapsule(0.0065, 0.052, 0.86, 1.0, 0.92, 4, 8), suitCrimsonMat, side * 0.0225, -0.020, 0.001, Math.PI * 0.5, 0, 0, handGroup),
      addPart(track(new THREE.TorusGeometry(0.0355, 0.0055, 8, 16)), suitWhitePipingMat, 0, -0.010, 0.001, Math.PI * 0.5, 0, 0, handGroup)
    );

    armRigs.push({
      side,
      clavicleGroup,
      upperArmGroup,
      forearmGroup,
      handGroup,
      shoulderBaseInThorax: new THREE.Vector3(side * 0.198, 0.318, 0.0),
    });
  }

  /* ==========================================================================
     3. 2-BONE IK LEGS (HIP -> THIGH -> KNEE -> SHIN -> ANKLE -> MULTI-STYLE SHOES)
     ========================================================================== */
  interface CharLegRig {
    side: -1 | 1;
    thighGroup: THREE.Group;
    shinGroup: THREE.Group;
    footGroup: THREE.Group;
    hipLocal: THREE.Vector3;
  }
  const legRigs: CharLegRig[] = [];

  const thighLimbGeo = getDownwardLimbGeo(0.088, 0.081, 0.064, THIGH_LEN, 0.95, 1.06, 18);
  const shortsThighGeo = getDownwardLimbGeo(0.092, 0.086, 0.077, THIGH_LEN * 0.62, 0.98, 1.08, 18);
  const bareKneeThighGeo = getDownwardLimbGeo(0.074, 0.068, 0.061, THIGH_LEN, 0.94, 1.05, 16);
  const shinLimbGeo = getDownwardLimbGeo(0.064, 0.061, 0.047, SHIN_LEN, 0.95, 1.06, 18);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    const hipLocal = new THREE.Vector3(side * 0.096, -0.032, 0.0);
    const thighGroup = new THREE.Group();
    thighGroup.position.copy(hipLocal);
    hipsGroup.add(thighGroup);

    // Smooth hip socket & sculpted thigh / trousers / shorts + side stripe + carbon shield
    legPantsPrimaryMeshes.push(
      addPart(getSphere(0.074, 0.92, 0.98, 0.98, 14, 12), suitSmoothBlackMat, 0, 0, 0, 0, 0, 0, thighGroup)
    );
    legThighLongMeshes.push(
      addPart(thighLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, thighGroup)
    );
    legShortsMeshes.push(
      addPart(shortsThighGeo, casualPantsMat, 0, 0, 0, 0, 0, 0, thighGroup),
      addPart(track(new THREE.TorusGeometry(0.069, 0.008, 6, 16)), casualPantsMat, 0, -THIGH_LEN * 0.6, 0, Math.PI * 0.5, 0, 0, thighGroup)
    );
    legBareThighMeshes.push(
      addPart(bareKneeThighGeo, riderSkinMat, 0, 0, 0, 0, 0, 0, thighGroup)
    );
    legTrouserCreaseMeshes.push(
      addPart(getRoundedBox(0.006, THIGH_LEN * 0.72, 0.008, 0.002, 1), suitPantsMat, 0, -THIGH_LEN * 0.46, 0.066, 0, 0, 0, thighGroup)
    );

    legPantsStripeMeshes.push(
      addPart(getCapsule(0.022, THIGH_LEN * 0.54, 0.72, 1.0, 1.12, 5, 10), suitCrimsonMat, side * 0.051, -THIGH_LEN * 0.46, 0.008, 0, 0, 0, thighGroup)
    );
    legMotoArmorMeshes.push(
      addPart(getCapsule(0.008, THIGH_LEN * 0.56, 0.85, 1.0, 0.9, 4, 8), suitWhitePipingMat, side * 0.048, -THIGH_LEN * 0.46, 0.038, 0, 0, 0, thighGroup),
      addPart(getCapsule(0.008, THIGH_LEN * 0.54, 0.85, 1.0, 0.9, 4, 8), suitWhitePipingMat, side * 0.05, -THIGH_LEN * 0.46, -0.02, 0, 0, 0, thighGroup),
      addPart(getCapsule(0.021, THIGH_LEN * 0.44, 0.92, 1.0, 0.62, 5, 10), riderCarbonArmorMat, side * 0.01, -THIGH_LEN * 0.44, 0.052, 0, 0, 0, thighGroup)
    );

    // Above-knee accordion stretch bellows
    for (let kr = 0; kr < 4; kr++) {
      const kMat = kr === 1 ? suitWhitePipingMat : kr === 2 ? suitCrimsonMat : suitFlexRibMat;
      legMotoArmorMeshes.push(
        addPart(getSphere(0.058, 0.92, 0.14, 0.94, 12, 8), kMat, 0, -THIGH_LEN * (0.76 + kr * 0.048), 0.014, 0, 0, 0, thighGroup)
      );
    }

    // Shin positioned at distal end of thigh (`y = -THIGH_LEN`)
    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -THIGH_LEN, 0);
    thighGroup.add(shinGroup);

    // Sleek anatomical knee joint & calf (clothed for pants/trousers OR bare sculpted calf for shorts!)
    legShinPantsMeshes.push(
      addPart(getSphere(0.057, 0.9, 0.98, 0.96, 14, 12), suitSmoothBlackMat, 0, 0, 0, 0, 0, 0, shinGroup),
      addPart(shinLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, shinGroup)
    );
    legTrouserCreaseMeshes.push(
      addPart(getRoundedBox(0.006, SHIN_LEN * 0.72, 0.008, 0.002, 1), suitPantsMat, 0, -SHIN_LEN * 0.48, 0.051, 0, 0, 0, shinGroup)
    );
    legMotoArmorMeshes.push(
      addPart(getSphere(0.062, 0.9, 1.02, 1.02, 14, 12), riderCarbonArmorMat, 0, -0.005, 0.014, 0, 0, 0, shinGroup),
      addPart(getSphere(0.048, 0.64, 1.18, 1.04, 12, 10), suitCrimsonMat, side * 0.04, -0.018, 0.022, 0, side * 0.24, 0, shinGroup),
      addPart(getSphere(0.038, 0.58, 1.04, 0.88, 12, 10), brushedTitaniumMat, side * 0.052, -0.018, 0.029, 0, side * 0.24, 0, shinGroup),
      addPart(getCapsule(0.025, SHIN_LEN * 0.42, 0.92, 1.0, 0.66, 5, 10), riderCarbonArmorMat, 0, -SHIN_LEN * 0.32, 0.038, 0, 0, 0, shinGroup),
      addPart(getCapsule(0.0075, SHIN_LEN * 0.38, 0.85, 1.0, 0.85, 4, 8), suitWhitePipingMat, side * 0.024, -SHIN_LEN * 0.32, 0.04, 0, 0, 0, shinGroup)
    );
    legPantsStripeMeshes.push(
      addPart(getCapsule(0.012, SHIN_LEN * 0.54, 0.72, 1.0, 1.0, 4, 8), suitWhitePipingMat, side * 0.045, -SHIN_LEN * 0.45, 0.005, 0, 0, 0, shinGroup)
    );

    // Tall Brutal Armored Boot Shaft + Dual Ratchet Buckles + Shin Plate on Lower Shin (`y = -SHIN_LEN .. -SHIN_LEN + 0.23`)
    const bootShaftMesh = addPart(
      getTaperedLimb(0.064, 0.060, 0.055, 0.228, 0.98, 1.08, 16),
      bootMat,
      0,
      -SHIN_LEN + 0.228,
      0.002,
      0,
      0,
      0,
      shinGroup
    );
    bootUpperMeshes.push(bootShaftMesh);
    motoBootBaseMeshes.push(
      bootShaftMesh,
      addPart(track(new THREE.TorusGeometry(0.061, 0.011, 8, 18)), bootMat, 0, -SHIN_LEN + 0.226, 0.002, Math.PI * 0.5, 0, 0, shinGroup),
      addPart(getRoundedBox(0.074, 0.145, 0.024, 0.007, 2), riderCarbonArmorMat, 0, -SHIN_LEN + 0.152, 0.053, -0.06, 0, 0, shinGroup),
      addPart(getRoundedBox(0.118, 0.022, 0.114, 0.006, 2), riderCarbonArmorMat, 0, -SHIN_LEN + 0.104, 0.003, 0, 0, 0, shinGroup),
      addPart(getRoundedBox(0.120, 0.022, 0.116, 0.006, 2), riderCarbonArmorMat, 0, -SHIN_LEN + 0.178, 0.004, 0, 0, 0, shinGroup),
      addPart(getRoundedBox(0.016, 0.028, 0.036, 0.004, 1), brushedTitaniumMat, side * 0.060, -SHIN_LEN + 0.104, 0.006, 0, 0, 0, shinGroup),
      addPart(getRoundedBox(0.016, 0.028, 0.036, 0.004, 1), brushedTitaniumMat, side * 0.061, -SHIN_LEN + 0.178, 0.006, 0, 0, 0, shinGroup)
    );
    bootMotoDetailMeshes.push(
      addPart(track(new THREE.TorusGeometry(0.063, 0.006, 8, 18)), suitWhitePipingMat, 0, -SHIN_LEN + 0.229, 0.002, Math.PI * 0.5, 0, 0, shinGroup),
      addPart(getCapsule(0.014, 0.135, 0.65, 1.0, 0.9, 5, 10), suitCrimsonMat, side * 0.034, -SHIN_LEN + 0.145, 0.038, 0, 0, 0, shinGroup),
      addPart(getRoundedBox(0.044, 0.095, 0.014, 0.004, 1), suitCrimsonMat, 0, -SHIN_LEN + 0.155, 0.062, -0.06, 0, 0, shinGroup)
    );

    // Ankle & Hinged Multi-Style Footwear (`y = 0` at ankle joint; deep lugs touch `y = -ANKLE_HEIGHT`!)
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -SHIN_LEN, 0);
    shinGroup.add(footGroup);

    legMotoArmorMeshes.push(
      addPart(getSphere(0.048, 0.94, 0.98, 1.02, 12, 10), riderCarbonArmorMat, 0, 0, 0, 0, 0, 0, footGroup),
      addPart(getSphere(0.022, 0.62, 1.0, 1.0, 10, 8), brushedTitaniumMat, side * 0.049, -0.010, 0.0, 0, 0, 0, footGroup)
    );

    const soleBaseY = -ANKLE_HEIGHT;
    const bootAnkleCollar = addPart(getSphere(0.056, 1.0, 0.96, 1.06, 14, 10), bootMat, 0, -0.006, -0.002, 0, 0, 0, footGroup);
    bootUpperMeshes.push(bootAnkleCollar);
    motoBootBaseMeshes.push(
      bootAnkleCollar,
      // Deep commando outsole lugs (heel + forefoot cleat teeth)
      addPart(getRoundedBox(0.094, 0.012, 0.016, 0.003, 1), rubberGripMat, 0, soleBaseY + 0.006, -0.052, 0, 0, 0, footGroup),
      addPart(getRoundedBox(0.094, 0.012, 0.016, 0.003, 1), rubberGripMat, 0, soleBaseY + 0.006, -0.026, 0, 0, 0, footGroup),
      addPart(getRoundedBox(0.098, 0.012, 0.016, 0.003, 1), rubberGripMat, 0, soleBaseY + 0.006, 0.042, 0, 0, 0, footGroup),
      addPart(getRoundedBox(0.098, 0.012, 0.016, 0.003, 1), rubberGripMat, 0, soleBaseY + 0.006, 0.067, 0, 0, 0, footGroup),
      addPart(getRoundedBox(0.092, 0.012, 0.016, 0.003, 1), rubberGripMat, 0, soleBaseY + 0.006, 0.092, 0, 0, 0, footGroup),
      // Thick brutal stacked heel, recessed arch bridge & chunky forefoot platform
      addPart(getRoundedBox(0.096, 0.032, 0.062, 0.006, 2), rubberGripMat, 0, soleBaseY + 0.024, -0.036, 0, 0, 0, footGroup),
      addPart(getRoundedBox(0.074, 0.018, 0.044, 0.004, 1), rubberGripMat, 0, soleBaseY + 0.030, 0.012, 0, 0, 0, footGroup),
      addPart(getRoundedBox(0.100, 0.024, 0.080, 0.006, 2), rubberGripMat, 0, soleBaseY + 0.020, 0.066, 0, 0, 0, footGroup),
      addPart(getRoundedBox(0.092, 0.020, 0.030, 0.006, 2), rubberGripMat, 0, soleBaseY + 0.024, 0.096, 0.12, 0, 0, footGroup),
      addPart(getSphere(0.050, 1.04, 1.04, 1.02, 12, 10), riderCarbonArmorMat, 0, soleBaseY + 0.060, -0.032, 0, 0, 0, footGroup)
    );
    const bootUpperA = addPart(getCapsule(0.046, 0.064, 0.98, 0.92, 0.90, 6, 14), bootMat, 0, soleBaseY + 0.082, 0.018, Math.PI * 0.5 + 0.48, 0, 0, footGroup);
    const bootUpperB = addPart(getSphere(0.047, 1.08, 0.78, 1.02, 14, 10), bootMat, 0, soleBaseY + 0.050, 0.068, 0, 0, 0, footGroup);
    bootUpperMeshes.push(bootUpperA, bootUpperB);
    motoBootBaseMeshes.push(bootUpperA, bootUpperB);

    for (let ib = 0; ib < 4; ib++) {
      const ibMat = ib === 1 ? suitWhitePipingMat : ib === 2 ? suitCrimsonMat : suitFlexRibMat;
      bootMotoDetailMeshes.push(
        addPart(getSphere(0.044, 0.98, 0.2, 0.64, 10, 8), ibMat, 0, soleBaseY + 0.088 - ib * 0.007, 0.014 + ib * 0.011, 0.58, 0, 0, footGroup)
      );
    }
    bootMotoDetailMeshes.push(
      addPart(getCapsule(0.017, 0.078, 0.55, 1.0, 0.95, 5, 8), suitCrimsonMat, side * 0.040, soleBaseY + 0.054, 0.032, Math.PI * 0.5 + 0.24, 0, 0, footGroup),
      addPart(getCapsule(0.007, 0.088, 1, 1, 1, 4, 8), suitWhitePipingMat, side * 0.046, soleBaseY + 0.062, 0.036, Math.PI * 0.5 + 0.24, 0, 0, footGroup),
      addPart(getRoundedBox(0.078, 0.014, 0.048, 0.005, 2), riderCarbonArmorMat, 0, soleBaseY + 0.062, 0.076, 0.16, 0, 0, footGroup),
      addPart(getSphere(0.052, 1.04, 1.02, 1.04, 12, 10), suitCrimsonMat, 0, soleBaseY + 0.062, -0.032, 0, 0, 0, footGroup),
      addPart(getSphere(0.026, 0.68, 0.62, 1.32, 10, 8), brushedTitaniumMat, side * 0.045, soleBaseY + 0.038, 0.094, 0, side * 0.2, 0, footGroup)
    );

    const shoeRig = buildCharacterShoeRig(side, soleBaseY);
    footGroup.add(shoeRig.group);
    shoeRigs.push(shoeRig);

    legRigs.push({ side, thighGroup, shinGroup, footGroup, hipLocal });
  }

  /* ==========================================================================
     4. BIOMECHANICS STATE & SECOND-ORDER SPRINGS (ZERO HEAP ALLOCATIONS)
     ========================================================================== */
  const hipsYSpring = new SecondOrderSpring(4.8, 0.64, 0.55, HIP_REST_Y);
  const hipsXSpring = new SecondOrderSpring(3.6, 0.76, 0.38, 0);
  const spinePitchSpring = new SecondOrderSpring(4.2, 0.68, 0.68, 0);
  const spineYawSpring = new SecondOrderSpring(5.0, 0.74, 0.75, 0);
  const spineRollSpring = new SecondOrderSpring(4.4, 0.74, 0.62, 0);
  const headYawSpring = new SecondOrderSpring(4.4, 0.74, 0.45, 0);
  const headPitchSpring = new SecondOrderSpring(4.2, 0.75, 0.35, 0);

  const leftHandSpring = new SecondOrderSpringVec3(6.4, 0.76, 0.68, new THREE.Vector3(0.28, -0.172, 0.072));
  const rightHandSpring = new SecondOrderSpringVec3(6.4, 0.76, 0.68, new THREE.Vector3(-0.28, -0.172, 0.042));

  let stridePhase = 0;
  let lastStepHalfCycle = -1;
  let smoothGait01 = 0;
  let smoothJog01 = 0;
  let smoothRun01 = 0;
  let smoothSpeedMps = 0;
  let smoothLatSpeedMps = 0;
  let prevPlanarSpeedMps = 0;
  let smoothAccelBias = 0;
  let firstPersonActive = false;
  let mirrorPassActive = false;
  let bagCarriedOnHero = true;
  let equippedBagId = DEFAULT_PLAYER_APPEARANCE.bagId;

  const syncHeadVisibility = () => {
    const showHead = !firstPersonActive || mirrorPassActive;
    neckGroup.visible = showHead;
    helmetGroup.visible = showHead;
  };

  const setFirstPersonMode = (enabled: boolean) => {
    firstPersonActive = enabled;
    syncHeadVisibility();
  };

  const setMirrorReflectionPass = (active: boolean) => {
    mirrorPassActive = active;
    syncHeadVisibility();
  };

  const setBagCarried = (carried: boolean) => {
    bagCarriedOnHero = carried;
    wearableBagRig.rootGroup.visible = bagCarriedOnHero && equippedBagId !== 'none';
  };

  const setAppearance = (cfg: PlayerAppearanceConfig) => {
    // 1. Headwear (Sculpted Hero Face inside MotoGP Helmet w/ Balaclava vs Caps vs Bare Hair + Aviators)
    const isHelmet = cfg.hatId === 'moto_helmet';
    const isCap = cfg.hatId.startsWith('cap_');
    const showAviators = !isHelmet && cfg.glassesId !== 'none';
    neckCylinderMesh.material = isHelmet ? riderBalaclavaMat : riderSkinMat;
    neckCylinderMesh.scale.set(isHelmet ? 0.94 : 0.8, 1.0, isHelmet ? 0.96 : 0.82);
    for (const m of headMotoHelmetMeshes) m.visible = isHelmet;
    for (const m of headHumanMeshes) m.visible = true;
    for (const m of headEarMeshes) m.visible = !isHelmet;
    for (const m of headBareHairMeshes) m.visible = !isHelmet && !isCap;
    for (const m of headCapMeshes) m.visible = isCap;
    for (const m of headGlassesMeshes) m.visible = showAviators;
    if (showAviators) {
      const isBlackAviator = cfg.glassesId === 'aviator_black';
      aviatorFrameMat.color.setHex(isBlackAviator ? 0x181c24 : 0xd4af37);
      const targetLensMap = isBlackAviator
        ? heroFaceTex.aviatorLensBlackMap
        : heroFaceTex.aviatorLensGoldMap;
      if (aviatorLensMat.map !== targetLensMap) {
        aviatorLensMat.map = targetLensMap;
        aviatorLensMat.needsUpdate = true;
      }
    }
    if (isCap) {
      const hatSpec = PLAYER_HATS.find((h) => h.id === cfg.hatId);
      if (hatSpec) {
        capMainMat.color.set(hatSpec.swatchHex);
        capAccentMat.color.set(hatSpec.accentHex || '#f8fafc');
      }
    }

    // 2. Shirt / Polo / Hoodie / Jacket / 3-Piece Suit / MotoGP Jacket & Neck Chain
    const shirtSpec = PLAYER_SHIRTS.find((s) => s.id === cfg.shirtId);
    const shirtKind = shirtSpec?.kind ?? (cfg.shirtId === 'moto' ? 'moto' : 'tshirt');
    const isMotoTop = shirtKind === 'moto';
    const isPolo = shirtKind === 'polo';
    const isHoodie = shirtKind === 'hoodie';
    const isJacket = shirtKind === 'jacket';
    const isSuitTop = shirtKind === 'suit';
    const hasLongSleeves = isMotoTop || isHoodie || isJacket || isSuitTop;

    characterNeckChainRig.setChain(cfg.chainId, isHelmet || isMotoTop || isSuitTop);
    if (shirtSpec && !isMotoTop) {
      casualShirtMat.color.set(shirtSpec.swatchHex);
      casualAccentMat.color.set(shirtSpec.accentHex || '#e2e8f0');
      casualShirtMat.roughness = isJacket ? (cfg.shirtId === 'jacket_leather' ? 0.34 : 0.62) : isSuitTop ? 0.52 : 0.84;
      if (casualShirtMat instanceof THREE.MeshPhysicalMaterial) {
        casualShirtMat.clearcoat = cfg.shirtId === 'jacket_leather' ? 0.36 : 0.04;
      }
      if (isSuitTop) {
        suitVestMat.color.set(shirtSpec.swatchHex);
        suitTieMat.color.set(shirtSpec.accentHex || '#e11d48');
      }
    }

    for (const m of torsoMotoDetailMeshes) m.visible = isMotoTop;
    for (const m of torsoPoloMeshes) m.visible = isPolo;
    for (const m of torsoHoodieMeshes) m.visible = isHoodie;
    for (const m of torsoJacketMeshes) m.visible = isJacket;
    for (const m of torsoSuitMeshes) m.visible = isSuitTop;
    for (const m of armMotoDetailMeshes) m.visible = isMotoTop;
    for (const m of armForearmRibMeshes) m.visible = isMotoTop;
    for (const m of armLongSleeveCuffMeshes) m.visible = isHoodie || isJacket;
    for (const m of armSuitShirtCuffMeshes) m.visible = isSuitTop;

    for (const m of shirtPrimaryMeshes) {
      m.material = isMotoTop ? suitLeatherMat : casualShirtMat;
    }
    for (let i = 0; i < armUpperShirtMeshes.length; i++) {
      const m = armUpperShirtMeshes[i];
      if (isMotoTop) {
        m.material = i % 2 === 0 ? suitCrimsonMat : suitLeatherMat;
      } else {
        m.material = casualShirtMat;
      }
    }
    for (let i = 0; i < armForearmSkinMeshes.length; i++) {
      const m = armForearmSkinMeshes[i];
      if (isMotoTop) {
        m.material = i % 2 === 0 ? suitSmoothBlackMat : suitLeatherMat;
      } else if (hasLongSleeves) {
        m.material = casualShirtMat;
      } else {
        m.material = riderSkinMat;
      }
    }
    for (const m of handGlovePrimaryMeshes) {
      m.material = isMotoTop ? gloveMat : riderSkinMat;
    }
    for (const m of handGloveAccentMeshes) {
      m.material = isMotoTop ? suitCrimsonMat : riderSkinMat;
    }

    // 3. Pants, Shorts, Suit Trousers, Belt & Multi-style Footwear
    const pantsSpec = PLAYER_PANTS.find((p) => p.id === cfg.pantsId);
    const pantsKind = pantsSpec?.kind ?? (cfg.pantsId === 'moto' ? 'moto' : 'joggers');
    const isMotoPants = pantsKind === 'moto';
    const isShorts = pantsKind === 'shorts';
    const isTrousers = pantsKind === 'trousers';
    const isJoggers = pantsKind === 'joggers';
    const isDressOutfit = isSuitTop || isTrousers;

    if (pantsSpec && !isMotoPants) {
      casualPantsMat.color.set(pantsSpec.swatchHex);
      casualPantsStripeMat.color.set(pantsSpec.accentHex || '#f8fafc');
      if (isTrousers) {
        suitPantsMat.color.set(pantsSpec.swatchHex);
      }
    }

    const showCustomBelt = cfg.beltId !== 'none';
    characterBeltRig.setBelt(cfg.beltId);
    for (const m of pelvisMotoBeltRibMeshes) m.visible = isMotoPants && !showCustomBelt;
    for (const m of pelvisMotoDetailMeshes) m.visible = isMotoPants;
    for (const m of legMotoArmorMeshes) m.visible = isMotoPants;
    for (const m of legThighLongMeshes) m.visible = !isShorts;
    for (const m of legShortsMeshes) m.visible = isShorts;
    for (const m of legBareThighMeshes) m.visible = isShorts;
    for (const m of legPantsStripeMeshes) m.visible = isJoggers || isMotoPants;
    for (const m of legTrouserCreaseMeshes) m.visible = isTrousers;

    const resolvedShoeId =
      cfg.shoesId === 'auto'
        ? isMotoPants
          ? 'moto_gp'
          : isDressOutfit
            ? 'chelsea_black'
            : 'run_white_cyan'
        : cfg.shoesId;
    const isMotoBoots = resolvedShoeId === 'moto_gp';

    for (const m of motoBootBaseMeshes) m.visible = isMotoBoots;
    for (const m of bootMotoDetailMeshes) m.visible = isMotoBoots && isMotoPants;
    for (const shoeRig of shoeRigs) {
      shoeRig.setShoeStyle(cfg.shoesId, isMotoPants, isDressOutfit);
    }

    const activeLowerClothMat = isMotoPants
      ? suitLeatherMat
      : isTrousers
        ? suitPantsMat
        : casualPantsMat;

    for (const m of pelvisPantsMeshes) {
      m.material = activeLowerClothMat;
    }
    for (const m of legPantsPrimaryMeshes) {
      m.material = activeLowerClothMat;
    }
    for (const m of legThighLongMeshes) {
      m.material = activeLowerClothMat;
    }
    for (const m of legShinPantsMeshes) {
      m.material = isShorts ? riderSkinMat : activeLowerClothMat;
    }
    for (const m of legPantsStripeMeshes) {
      m.material = isMotoPants ? suitCrimsonMat : casualPantsStripeMat;
    }
    for (const m of bootUpperMeshes) {
      m.material = isMotoBoots ? bootMat : casualSneakerMat;
    }

    // 3B. Wearable Small Bag (crossbody sling / barsetka / messenger / mini-backpack)
    equippedBagId = cfg.bagId;
    wearableBagRig.setBagId(cfg.bagId);
    wearableBagRig.setMode('worn');
    wearableBagRig.rootGroup.visible = bagCarriedOnHero && cfg.bagId !== 'none';

    // 4. Classic Watch vs Colored OLED Smartwatch
    if (cfg.watchId === 'none') {
      wristWatchGroup.visible = false;
    } else if (cfg.watchId.startsWith('smart_')) {
      wristWatchGroup.visible = true;
      classicWatchGroup.visible = false;
      smartWatchGroup.visible = true;
      const wSpec = PLAYER_WATCHES.find((w) => w.id === cfg.watchId);
      const strapHex = wSpec?.swatchHex || '#111827';
      const screenHex = wSpec?.accentHex || '#38bdf8';
      smartWatchStrapMat.color.set(strapHex);
      smartWatchCaseMat.color.setHex(
        cfg.watchId === 'smart_gold' ? 0xeab308 : cfg.watchId === 'smart_white' ? 0xe2e8f0 : 0x1f2937
      );
      smartWatchScreenMat.color.set(screenHex);
    } else {
      wristWatchGroup.visible = true;
      classicWatchGroup.visible = true;
      smartWatchGroup.visible = false;
      if (cfg.watchId === 'gold') {
        watchCaseMat.color.setHex(0xeab308);
        watchStrapMat.color.setHex(0xd97706);
        watchDialMat.color.setHex(0x1c1917);
        watchHandMat.color.setHex(0xfef08a);
      } else if (cfg.watchId === 'neon_black') {
        watchCaseMat.color.setHex(0x111827);
        watchStrapMat.color.setHex(0x090d16);
        watchDialMat.color.setHex(0x090d16);
        watchHandMat.color.setHex(0xec4899);
      } else {
        watchCaseMat.color.setHex(0xe2e8f0);
        watchStrapMat.color.setHex(0xcbd5e1);
        watchDialMat.color.setHex(0x0f172a);
        watchHandMat.color.setHex(0x38bdf8);
      }
    }
  };

  setAppearance(DEFAULT_PLAYER_APPEARANCE);

  const applyArmIK = (
    arm: CharArmRig,
    handTargetInThorax: THREE.Vector3,
    gait01: number,
    run01: number,
    dynamicMinBendRad: number,
    wristFollowPitch: number,
    wristYawBias: number,
    pronationRad: number,
    clavSwingElevBias: number,
    air01: number,
    crouch01: number
  ) => {
    const s = arm.side;
    // Dynamic scapulohumeral shoulder poise: lifted athletic rest (+0.032),
    // rolling freely up/down and forward/back with every walk stride & arm swing
    const dy = handTargetInThorax.y - arm.shoulderBaseInThorax.y;
    const dz = handTargetInThorax.z - arm.shoulderBaseInThorax.z;
    const clavElev = clamp(
      0.034 + (dy + 0.48) * 0.42 + clavSwingElevBias + air01 * 0.14,
      -0.01,
      0.34
    );
    const clavProtract = clamp(dz * 0.68, -0.32, 0.36);
    arm.clavicleGroup.rotation.z = s * clavElev;
    arm.clavicleGroup.rotation.y = -s * clavProtract;
    arm.clavicleGroup.rotation.x = clamp(dz * 0.24, -0.13, 0.13);

    // Transform hand target from spineThorax space into clavicle local space
    _invClavQ.copy(arm.clavicleGroup.quaternion).invert();
    _handTargetClav
      .copy(handTargetInThorax)
      .sub(arm.clavicleGroup.position)
      .applyQuaternion(_invClavQ);

    // Expressive outward-rear elbow pole keeps rounder x1.5 biceps & elbows free of torso
    const poleAdd = activeCharTuning.palms.elbowOutwardPole - LAB_BASE_CHARACTER.palms.elbowOutwardPole;
    _elbowPoleClav.set(
      s * (0.37 + poleAdd + gait01 * 0.06 + run01 * 0.08 + crouch01 * 0.05 + air01 * 0.11),
      -0.19 + air01 * 0.10,
      -0.90 + run01 * 0.06
    );

    const effUpperArmLen = activeCharTuning.ik.upperArmLen * activeCharTuning.grip.armLengthMul;
    const effForearmLen = activeCharTuning.ik.forearmLen * activeCharTuning.grip.armLengthMul;

    solveTwoBoneIK(
      arm.upperArmGroup,
      arm.forearmGroup,
      _handTargetClav,
      _elbowPoleClav,
      -1,
      effUpperArmLen,
      effForearmLen,
      clamp(dynamicMinBendRad, 0.14, 1.92),
      2.24
    );
    if (Math.abs(pronationRad) > 0.001) {
      _pronationQ.setFromAxisAngle(_pronationAxis, pronationRad);
      arm.forearmGroup.quaternion.multiply(_pronationQ);
    }
    arm.handGroup.rotation.set(
      0.02 + run01 * 0.06 + wristFollowPitch,
      s * wristYawBias,
      -s * (0.04 + run01 * 0.045)
    );
  };

  let activeCharTuning: CharacterLabTuning = LAB_BASE_CHARACTER;
  let smoothCrouch01 = 0;
  let smoothAir01 = 0;

  const applyTuning = (tuningInput: CharacterLabTuning | null) => {
    const t = tuningInput ?? LAB_BASE_CHARACTER;
    activeCharTuning = t;
    characterCore.scale.setScalar(t.framing.rootScale);
    helmetGroup.scale.setScalar(t.framing.headScale);
    spineLumbarGroup.scale.set(
      t.framing.torsoScaleXYZ[0],
      t.framing.torsoScaleXYZ[1],
      t.framing.torsoScaleXYZ[2]
    );
    for (const arm of armRigs) {
      arm.clavicleGroup.position.x =
        arm.shoulderBaseInThorax.x * t.grip.shoulderWidthMul;
      arm.handGroup.scale.setScalar(t.grip.handScaleMul);
    }
    for (const leg of legRigs) {
      leg.footGroup.scale.setScalar(t.grip.footSizeMul);
    }
  };

  const applyLegIK = (
    leg: CharLegRig,
    footPhase: number,
    strideLen: number,
    liftHeight: number,
    gait01: number,
    run01: number,
    air01: number,
    verticalVelY: number,
    crouch01: number,
    minKneeBendRad: number,
    idleWeightShift: number,
    lateralRatio: number,
    turnRateRad: number
  ) => {
    const s = leg.side;
    const swingClearance = (0.022 + run01 * 0.016) * gait01 * s;
    const footPitch = computeStrideFootTarget(
      footPhase,
      strideLen,
      liftHeight,
      run01,
      _footTargetRoot,
      swingClearance
    );

    // Relaxed swagger contrapposto idle stance with open toe-out & staggered foot balance
    const idleStaggerZ = s === 1 ? -0.076 + idleWeightShift * 0.026 : 0.082 + idleWeightShift * 0.026;
    const idleSpreadX = s * (0.132 + Math.abs(idleWeightShift) * 0.012);
    const idleToeYaw = s * (s === 1 ? 0.24 : 0.36);

    // Expressive athletic jump stages: ascent drive knee up, apex split, descent reach down
    const asc01 = clamp(verticalVelY / 6.0, 0, 1);
    const desc01 = clamp(-verticalVelY / 6.2, 0, 1);
    const airLegStagger =
      s === 1
        ? THREE.MathUtils.lerp(0.11, 0.05, desc01) + asc01 * 0.065
        : THREE.MathUtils.lerp(-0.14, -0.04, desc01) - asc01 * 0.055;
    const airLift =
      s === 1
        ? 0.24 + asc01 * 0.14 - desc01 * 0.09
        : 0.13 + asc01 * 0.04 - desc01 * 0.04;
    const airPitch =
      s === 1
        ? 0.18 + desc01 * 0.18 - asc01 * 0.26
        : 0.24 + desc01 * 0.16 + asc01 * 0.12;

    // Subtle lateral / diagonal stride vector blending when strafing or rounding tight turns
    const swingProgress = Math.max(0, Math.min(1, _footTargetRoot.y / Math.max(0.03, liftHeight)));
    const latStepX =
      lateralRatio * Math.sin(footPhase * Math.PI * 2) * (0.12 + run01 * 0.09) * gait01 +
      s * Math.abs(lateralRatio) * 0.03 * gait01;
    const turnArcX =
      clamp(turnRateRad * 0.018, -0.045, 0.045) * swingProgress * gait01;

    const appliedPitch = THREE.MathUtils.lerp(footPitch * gait01, airPitch, air01);
    const cosP = Math.cos(appliedPitch);
    const sinP = Math.sin(appliedPitch);
    const lowestBootLocalY = Math.min(
      -ANKLE_HEIGHT * cosP - BOOT_TOE_Z * sinP,
      -ANKLE_HEIGHT * cosP + BOOT_HEEL_BACK_Z * sinP
    );
    const minAnkleY = -lowestBootLocalY + FOOT_SURFACE_CLEARANCE;

    // Root-space ankle position smoothly blending idle contrapposto -> directional stride -> jump
    const movingWidth = THREE.MathUtils.lerp(0.116, 0.096, run01) + crouch01 * 0.038;
    const baseStanceX = THREE.MathUtils.lerp(idleSpreadX, s * movingWidth, gait01);
    _footTargetRoot.x =
      THREE.MathUtils.lerp(
        baseStanceX + _footTargetRoot.x * gait01 + latStepX + turnArcX,
        s * 0.118,
        air01
      );
    const groundAnkleY = minAnkleY + Math.max(0, _footTargetRoot.y) * gait01;
    _footTargetRoot.y = THREE.MathUtils.lerp(groundAnkleY, minAnkleY + airLift, air01);
    const baseZ = THREE.MathUtils.lerp(idleStaggerZ * (1 - crouch01 * 0.35), _footTargetRoot.z, gait01);
    _footTargetRoot.z = THREE.MathUtils.lerp(baseZ, airLegStagger, air01);

    // Transform desired root-space ankle point into hipsGroup local space
    _invHipsQ.copy(hipsGroup.quaternion).invert();
    _footTargetHip
      .copy(_footTargetRoot)
      .sub(hipsGroup.position)
      .applyQuaternion(_invHipsQ);

    // Knees track naturally outward over slightly turned-out toes
    const kneeOutX =
      s * (0.046 + (1 - gait01) * 0.052 + crouch01 * 0.048 + air01 * 0.025);
    _kneePoleHip
      .set(kneeOutX, 0, 1.0)
      .applyQuaternion(_invHipsQ);

    solveTwoBoneIK(
      leg.thighGroup,
      leg.shinGroup,
      _footTargetHip,
      _kneePoleHip,
      1,
      THIGH_LEN,
      SHIN_LEN,
      minKneeBendRad,
      2.52
    );

    // Free natural foot orientation: relaxed outward V-angle in idle & swagger walk (narrowing slightly at sprint)
    const walkToeOut = s * (0.165 - run01 * 0.08 + crouch01 * 0.08);
    const moveYaw = THREE.MathUtils.lerp(idleToeYaw, walkToeOut, gait01);
    const swingToeWave = Math.sin(footPhase * Math.PI * 2) * 0.034 * gait01 * s;
    const turnToeYaw = clamp(-turnRateRad * 0.065 * gait01, -0.20, 0.20);
    _legChainQ
      .copy(hipsGroup.quaternion)
      .multiply(leg.thighGroup.quaternion)
      .multiply(leg.shinGroup.quaternion)
      .invert();
    _desiredFootEuler.set(appliedPitch, moveYaw + swingToeWave + turnToeYaw, 0, 'YXZ');
    _desiredFootQ.setFromEuler(_desiredFootEuler);
    leg.footGroup.quaternion.copy(_legChainQ).multiply(_desiredFootQ);
  };

  const updateLocomotion = ({
    worldX,
    groundY,
    worldZ,
    headingYaw,
    signedSpeedMps,
    lateralSpeedMps = 0,
    isRunning,
    turnRateRad,
    timeSec,
    dt,
    jumpOffsetY = 0,
    verticalVelY = 0,
    isGrounded = true,
    crouch01 = 0,
    landingImpact01 = 0,
    camLookRelYaw = 0,
    camLookRelPitch = 0,
    sitState = null,
  }: {
    worldX: number;
    groundY: number;
    worldZ: number;
    headingYaw: number;
    signedSpeedMps: number;
    lateralSpeedMps?: number;
    isRunning: boolean;
    turnRateRad: number;
    timeSec: number;
    dt: number;
    jumpOffsetY?: number;
    verticalVelY?: number;
    isGrounded?: boolean;
    crouch01?: number;
    landingImpact01?: number;
    camLookRelYaw?: number;
    camLookRelPitch?: number;
    sitState?: CharacterSitPose | null;
  }): { footstepEvent: boolean; isSprintStep: boolean } => {
    const safeDt = Math.max(0.0001, Math.min(dt, 0.05));

    // Supine Bed Lying Kinematics vs Seated Pose Kinematics (Sofa, Gaming Chair, Recliners)
    if (sitState?.isBed) {
      rootGroup.position.set(sitState.seatX, sitState.seatY, sitState.seatZ);
      rootGroup.rotation.set(0, sitState.seatYaw, 0);
      shadowMesh.visible = false;

      hipsGroup.position.set(0, 0.675, -0.02);
      hipsGroup.rotation.set(-Math.PI * 0.5 + 0.04, 0, 0);

      const breathWave = Math.sin(timeSec * 1.45);
      torsoBreathingGroup.scale.set(
        1 + breathWave * 0.011,
        1 + breathWave * 0.006,
        1 + breathWave * 0.014
      );
      spineLumbarGroup.rotation.set(0.03, 0, 0);
      spineThoraxGroup.rotation.set(0.05, 0, 0);
      neckGroup.rotation.set(0.24, Math.sin(timeSec * 0.35) * 0.05, 0);
      helmetGroup.rotation.set(0, 0, 0);

      for (let i = 0; i < legRigs.length; i++) {
        const leg = legRigs[i];
        const s = leg.side;
        _footTargetHip.set(s * 0.115, -0.815, 0.065);
        _kneePoleHip.set(s * 0.028, 0, 1.0);
        solveTwoBoneIK(
          leg.thighGroup,
          leg.shinGroup,
          _footTargetHip,
          _kneePoleHip,
          1,
          THIGH_LEN,
          SHIN_LEN,
          0.08,
          2.45
        );
        _legChainQ
          .copy(leg.thighGroup.quaternion)
          .multiply(leg.shinGroup.quaternion)
          .invert();
        _desiredFootEuler.set(0.22, s * 0.06, 0, 'YXZ');
        _desiredFootQ.setFromEuler(_desiredFootEuler);
        leg.footGroup.quaternion.copy(_legChainQ).multiply(_desiredFootQ);
      }

      for (let i = 0; i < armRigs.length; i++) {
        const arm = armRigs[i];
        const s = arm.side;
        _handTargetTorso.set(s * 0.24, -0.16, 0.05 + Math.sin(timeSec * 0.8 + s) * 0.006);
        const spring = s === -1 ? leftHandSpring : rightHandSpring;
        applyArmIK(arm, spring.update(safeDt, _handTargetTorso), 0, 0, 0.18, 0, 0.06, 0, 0, 0, 0);
      }

      return { footstepEvent: false, isSprintStep: false };
    }

    if (sitState) {
      rootGroup.position.set(sitState.seatX, sitState.seatY, sitState.seatZ);
      rootGroup.rotation.set(0, sitState.seatYaw, 0);
      shadowMesh.visible = false;

      const r = clamp(sitState.recline01, 0, 1);
      const seatPelvisY = sitState.onDesk ? 0.5 : THREE.MathUtils.lerp(0.45, 0.39, r);
      hipsGroup.position.set(0, hipsYSpring.update(safeDt, seatPelvisY), THREE.MathUtils.lerp(0, 0.05, r));
      hipsGroup.rotation.set(-0.08 - r * 0.28, 0, 0);

      const breathWave = Math.sin(timeSec * 1.9);
      torsoBreathingGroup.scale.set(
        1 + breathWave * 0.008,
        1 + breathWave * 0.005,
        1 + breathWave * 0.01
      );
      const spPitch = spinePitchSpring.update(safeDt, sitState.onDesk ? 0.06 : -0.06 - r * 0.24);
      const spYaw = spineYawSpring.update(safeDt, Math.sin(timeSec * 0.45) * 0.02);
      const spRoll = spineRollSpring.update(safeDt, 0);
      spineLumbarGroup.rotation.set(spPitch * 0.48, spYaw * 0.4, spRoll * 0.5);
      spineThoraxGroup.rotation.set(spPitch * 0.52, spYaw * 0.6, spRoll * 0.5);

      const sitHeadYaw = headYawSpring.update(safeDt, Math.sin(timeSec * 0.6) * 0.06);
      const sitHeadPitch = headPitchSpring.update(safeDt, (sitState.onDesk ? -0.03 : 0.04) - spPitch * 0.45);
      neckGroup.rotation.set(sitHeadPitch * 0.35, sitHeadYaw * 0.35, 0);
      helmetGroup.rotation.set(sitHeadPitch * 0.65, sitHeadYaw * 0.65, 0);

      for (let i = 0; i < legRigs.length; i++) {
        const leg = legRigs[i];
        const s = leg.side;
        _footTargetRoot.set(
          s * 0.12,
          THREE.MathUtils.lerp(ANKLE_HEIGHT + FOOT_SURFACE_CLEARANCE, 0.34, r),
          THREE.MathUtils.lerp(0.42, 0.78, r)
        );
        _invHipsQ.copy(hipsGroup.quaternion).invert();
        _footTargetHip.copy(_footTargetRoot).sub(hipsGroup.position).applyQuaternion(_invHipsQ);
        _kneePoleHip.set(s * 0.018, 0.85, 0.55).applyQuaternion(_invHipsQ);
        solveTwoBoneIK(
          leg.thighGroup,
          leg.shinGroup,
          _footTargetHip,
          _kneePoleHip,
          1,
          THIGH_LEN,
          SHIN_LEN,
          0.12,
          2.45
        );
        _legChainQ
          .copy(hipsGroup.quaternion)
          .multiply(leg.thighGroup.quaternion)
          .multiply(leg.shinGroup.quaternion)
          .invert();
        _desiredFootEuler.set(-r * 0.45, s * 0.04, 0, 'YXZ');
        _desiredFootQ.setFromEuler(_desiredFootEuler);
        leg.footGroup.quaternion.copy(_legChainQ).multiply(_desiredFootQ);
      }

      for (let i = 0; i < armRigs.length; i++) {
        const arm = armRigs[i];
        const s = arm.side;
        if (sitState.onDesk) {
          _handTargetTorso.set(s * 0.18, -0.04, 0.29);
        } else {
          _handTargetTorso.set(s * 0.25, -0.125 - r * 0.025, 0.14 + r * 0.035);
        }
        const spring = s === -1 ? leftHandSpring : rightHandSpring;
        applyArmIK(arm, spring.update(safeDt, _handTargetTorso), 0, 0, 0.18, 0, 0.05, 0, 0, 0, 0);
      }

      return { footstepEvent: false, isSprintStep: false };
    }

    rootGroup.position.set(worldX, groundY + jumpOffsetY, worldZ);
    // characterCore already rotates internal +Z rig by Math.PI to face MidnightRiderApp's -Z forward
    rootGroup.rotation.set(0, headingYaw, 0);

    smoothSpeedMps = THREE.MathUtils.damp(smoothSpeedMps, signedSpeedMps, 12, safeDt);
    smoothLatSpeedMps = THREE.MathUtils.damp(smoothLatSpeedMps, lateralSpeedMps, 12, safeDt);
    smoothCrouch01 = THREE.MathUtils.damp(smoothCrouch01, crouch01, 14, safeDt);
    smoothAir01 = THREE.MathUtils.damp(smoothAir01, isGrounded ? 0 : 1, isGrounded ? 18 : 14, safeDt);

    const planarSpd = Math.hypot(smoothSpeedMps, smoothLatSpeedMps);
    const rawAccel = (planarSpd - prevPlanarSpeedMps) / safeDt;
    prevPlanarSpeedMps = planarSpd;
    smoothAccelBias = THREE.MathUtils.damp(
      smoothAccelBias,
      clamp(rawAccel * 0.012, -0.09, 0.11),
      10,
      safeDt
    );

    const lateralRatio = planarSpd > 0.15 ? clamp(smoothLatSpeedMps / planarSpd, -1, 1) : 0;
    const targetGait01 = isGrounded ? clamp(planarSpd / 1.15, 0, 1) : 0;
    const targetJog01 =
      isGrounded && smoothCrouch01 < 0.45 ? clamp((planarSpd - 1.85) / 1.75, 0, 1) : 0;
    const targetRun01 =
      isGrounded && isRunning && smoothCrouch01 < 0.35 && planarSpd > 2.2
        ? clamp((planarSpd - 2.3) / 2.8, 0, 1)
        : 0;

    smoothGait01 = THREE.MathUtils.damp(smoothGait01, targetGait01, 11, safeDt);
    smoothJog01 = THREE.MathUtils.damp(smoothJog01, targetJog01, 10, safeDt);
    smoothRun01 = THREE.MathUtils.damp(smoothRun01, targetRun01, 9, safeDt);

    // Progressive unhurried swagger walk -> brisk jog -> athletic sprint stride length & knee lift
    const strideReachScale = smoothGait01;
    const walkToJogStride = THREE.MathUtils.lerp(0.80, 0.98, smoothJog01);
    const rawStrideLen =
      THREE.MathUtils.lerp(walkToJogStride, 1.24, smoothRun01) *
      strideReachScale *
      activeCharTuning.anim.strideLenMul;
    const strideLen = THREE.MathUtils.lerp(rawStrideLen, rawStrideLen * 0.64, smoothCrouch01);
    const walkToJogLift = THREE.MathUtils.lerp(0.074, 0.165, smoothJog01);
    const liftHeight =
      THREE.MathUtils.lerp(walkToJogLift, 0.285, smoothRun01) *
      smoothGait01 *
      activeCharTuning.anim.strideLiftMul *
      (1 - smoothCrouch01 * 0.28);

    const gaitMorph01 = Math.max(smoothJog01 * 0.55, smoothRun01);
    const swingFrac = THREE.MathUtils.lerp(0.41, 0.54, gaitMorph01);

    let footstepEvent = false;
    if (isGrounded && planarSpd > 0.14) {
      // Exact stance ground-speed synchronization prevents foot ice-skating across all speeds
      const matchedFreq =
        strideLen > 0.18
          ? (planarSpd * (1 - swingFrac)) / Math.max(0.28, strideLen)
          : 0.88;
      const cycleFreq = clamp(matchedFreq, 0.62, 2.75);
      const dirSign = smoothSpeedMps >= -0.25 ? 1 : -1;
      stridePhase += dirSign * cycleFreq * safeDt;

      // Detect planted foot strikes near phase 0.44 and 0.94
      const shiftedHalf = Math.floor((stridePhase + 0.06) * 2);
      if (shiftedHalf !== lastStepHalfCycle) {
        if (lastStepHalfCycle !== -1) footstepEvent = true;
        lastStepHalfCycle = shiftedHalf;
      }
    } else {
      lastStepHalfCycle = -1;
    }

    const phaseRad = stridePhase * Math.PI * 2;
    const idleMix = (1 - smoothGait01) * (1 - smoothAir01);
    const breathWave =
      Math.sin(timeSec * (2.05 + smoothRun01 * 2.1)) * activeCharTuning.anim.idleBreathMul;
    // Smooth relaxed weight transfer between legs in swagger idle stance
    const idleWeightShift = idleMix * Math.sin(timeSec * 0.68);
    // Exact contralateral stride alignment: +1 at Left foot peak forward, -1 at Right foot peak forward
    const strideAlignPhase = phaseRad - (swingFrac - 0.25) * Math.PI * 2;
    const strideWave = Math.sin(strideAlignPhase);

    // 1. Confident swagger pelvis motion (smooth cushioned bounce & hip sway):
    const walkVault = Math.cos(phaseRad * 2 - 0.8 * Math.PI);
    const runSpring = Math.cos(phaseRad * 2);
    const runBounceMix = Math.max(smoothJog01 * 0.68, smoothRun01);
    const doubleBounce = THREE.MathUtils.lerp(walkVault, runSpring, runBounceMix);
    const bounceAmp =
      THREE.MathUtils.lerp(0.027, 0.048, runBounceMix) *
      smoothGait01 *
      (1 - smoothCrouch01 * 0.45);
    const crouchDrop = smoothCrouch01 * 0.295 * activeCharTuning.anim.crouchDepthMul;
    const landSquat = landingImpact01 * 0.115;
    const squatOffset =
      idleMix * (0.013 - Math.max(0, breathWave) * 0.008) +
      smoothGait01 * 0.025 +
      smoothJog01 * 0.022 +
      smoothRun01 * 0.044 +
      crouchDrop +
      landSquat;
    const targetHipsY =
      activeCharTuning.ik.hipRestY +
      activeCharTuning.framing.hipHeightOffset -
      squatOffset +
      doubleBounce * bounceAmp +
      smoothAir01 * 0.048;

    const targetHipsX =
      idleWeightShift * 0.032 -
      strideWave * (0.028 * smoothGait01 * (1 - smoothRun01 * 0.35));

    hipsGroup.position.set(
      hipsXSpring.update(safeDt, targetHipsX),
      hipsYSpring.update(safeDt, targetHipsY),
      0
    );
    const straightRun01 = isRunning ? clamp(planarSpd / 1.35, 0, 1) : 0;
    const runLock01 = clamp(Math.max(straightRun01, smoothJog01, smoothRun01), 0, 1);

    const idlePelvisRoll = idleWeightShift * 0.042 * (1 - runLock01);
    // Signature ~15-17 deg three-quarter swagger stance in idle; strictly straight & level during run/sprint
    const idlePelvisYaw = (-idleMix * 0.215 - idleWeightShift * 0.052) * (1 - runLock01);
    const pelvicYaw = -strideWave * (0.084 + gaitMorph01 * 0.065) * smoothGait01 * (1 - runLock01);
    const pelvicRoll = strideWave * (0.034 + gaitMorph01 * 0.016) * smoothGait01 * (1 - runLock01);
    hipsGroup.rotation.set(
      smoothCrouch01 * 0.095 + smoothAir01 * -0.04,
      idlePelvisYaw + pelvicYaw,
      idlePelvisRoll + pelvicRoll
    );

    // 2. Completely Upright & Straight Spine in Run/Sprint + Relaxed Swagger in Idle/Walk
    torsoBreathingGroup.scale.set(
      1 + breathWave * (0.010 + smoothRun01 * 0.014),
      1 + breathWave * 0.005,
      1 + breathWave * (0.013 + smoothRun01 * 0.017)
    );

    const turnBankRoll =
      clamp(
        -turnRateRad * (0.055 + smoothJog01 * 0.035 + smoothRun01 * 0.055),
        -0.22,
        0.22
      ) *
      (1 - runLock01 * 0.9);
    const thoraxCounterYaw = -pelvicYaw * 2.0;
    const idleThoraxCounterYaw = (-idleMix * 0.065 + idleWeightShift * 0.042) * (1 - runLock01);
    const walkShoulderRoll =
      -strideWave * (0.038 + gaitMorph01 * 0.020) * smoothGait01 * (1 - runLock01);
    const targetLumbarPitch =
      breathWave * 0.008 * idleMix +
      smoothCrouch01 * 0.275 +
      landingImpact01 * 0.14 +
      (smoothSpeedMps < -0.2 ? -0.035 : 0);
    const targetThoraxExtraPitch = breathWave * 0.006 * idleMix;
    const spPitch = spinePitchSpring.update(safeDt, targetLumbarPitch);
    const spYaw = spineYawSpring.update(
      safeDt,
      (idleThoraxCounterYaw + thoraxCounterYaw) * (1 - runLock01)
    );
    const spRoll = spineRollSpring.update(safeDt, turnBankRoll + walkShoulderRoll);

    const spineRollWeight = 1 - runLock01;
    spineLumbarGroup.rotation.set(
      spPitch,
      spYaw * 0.24,
      (-idleWeightShift * 0.026 - pelvicRoll * 0.85) * spineRollWeight
    );
    spineThoraxGroup.rotation.set(
      targetThoraxExtraPitch,
      spYaw * 0.76,
      (spRoll - idleWeightShift * 0.018) * spineRollWeight
    );

    // 3. Stabilized Gaze & Locked Straight-Ahead Level Head/Neck During Run & Sprint
    computeHeadLookAngles(
      turnRateRad,
      planarSpd,
      timeSec,
      _headAngles,
      camLookRelYaw,
      camLookRelPitch,
      runLock01
    );
    const exactRootCounterYaw = -(idlePelvisYaw + pelvicYaw + spYaw);
    const exactLevelPitch = -(spPitch + targetThoraxExtraPitch);
    const headPitchTarget = THREE.MathUtils.lerp(
      exactLevelPitch * 0.78 - breathWave * 0.022 * idleMix + _headAngles.pitch * 0.75,
      exactLevelPitch,
      runLock01
    );
    const headYawTarget = THREE.MathUtils.lerp(
      -(idlePelvisYaw + spYaw) * 0.86 + _headAngles.yaw,
      exactRootCounterYaw,
      runLock01
    );
    const springHYaw = headYawSpring.update(safeDt, headYawTarget);
    const springHPitch = headPitchSpring.update(safeDt, headPitchTarget);
    const hYaw = THREE.MathUtils.lerp(springHYaw, exactRootCounterYaw, runLock01);
    const hPitch = THREE.MathUtils.lerp(springHPitch, exactLevelPitch, runLock01) +
      activeCharTuning.fingers.headLevelPitch;
    const headRoll = -spRoll * 0.35 * (1 - runLock01);
    spineLumbarGroup.rotation.x += activeCharTuning.fingers.spineForwardPitch;
    neckGroup.rotation.set(hPitch * 0.35, hYaw * 0.35, headRoll);
    helmetGroup.rotation.set(hPitch * 0.65, hYaw * 0.65, headRoll);

    // 4. Legs (Preserved ground-matched stride cadence & heel-toe rocker; natural free toe-out)
    const minKneeBend = THREE.MathUtils.lerp(
      0.042,
      0.075,
      Math.max(smoothGait01, smoothCrouch01, smoothAir01)
    );
    applyLegIK(
      legRigs[0],
      stridePhase + 0.5,
      strideLen,
      liftHeight,
      smoothGait01,
      gaitMorph01,
      smoothAir01,
      verticalVelY,
      smoothCrouch01,
      minKneeBend,
      idleWeightShift,
      lateralRatio,
      turnRateRad
    );
    applyLegIK(
      legRigs[1],
      stridePhase,
      strideLen,
      liftHeight,
      smoothGait01,
      gaitMorph01,
      smoothAir01,
      verticalVelY,
      smoothCrouch01,
      minKneeBend,
      idleWeightShift,
      lateralRatio,
      turnRateRad
    );

    // 5. Free Swagger Shoulders & Broad Mocap-Curved Arm Swing (Idle_Loop + Walk_Loop + Sprint_Loop):
    //    - Broad shoulder clearance around fuller chest/biceps
    //    - Loose curved arm pendulum with natural wrist drag in swagger walk, coiling into sprint drive
    const armBendBlend = Math.max(smoothJog01 * 0.52, smoothRun01);
    const armReachFwd = 0.232 + armBendBlend * (0.078 + smoothRun01 * 0.065);
    const armReachBack = -0.178 - armBendBlend * (0.07 + smoothRun01 * 0.055);
    for (let i = 0; i < armRigs.length; i++) {
      const arm = armRigs[i];
      const s = arm.side;
      const armPhase = strideAlignPhase - 0.18;
      const armWave = -s * Math.sin(armPhase); // +1 forward, -1 backward
      const fwd01 = clamp(armWave, 0, 1);
      const back01 = clamp(-armWave, 0, 1);

      const wristFollowPitch =
        -s * Math.cos(armPhase - 0.28) * (0.105 * smoothGait01 + 0.11 * smoothRun01);
      const wristYawBias = 0.09 - fwd01 * 0.15 * smoothGait01;
      const pronationRad = s * ((0.08 + fwd01 * 0.11) * smoothGait01 + fwd01 * 0.20 * armBendBlend);
      // Dynamic clavicle lift: gently raises leading & driving shoulders during stride
      const clavSwingElevBias =
        (fwd01 * 0.068 + back01 * 0.028) * smoothGait01 +
        fwd01 * 0.085 * armBendBlend +
        breathWave * 0.014 * idleMix;

      const idleBreathY = breathWave * 0.008 * idleMix;
      const idleY =
        -0.172 +
        idleBreathY +
        (s === -1 ? 0.010 : 0) +
        activeCharTuning.palms.idleArmOffsetY;
      const idleX =
        s *
        (activeCharTuning.ik.shoulderBaseX +
          idleWeightShift * 0.008 * s +
          activeCharTuning.palms.idleArmOffsetX);
      const idleZ =
        (s === -1 ? 0.072 : 0.042) + activeCharTuning.palms.idleArmOffsetZ;

      // Swagger walk arms clear muscular chest/biceps and trace a fluid curved arc
      const swingMul = activeCharTuning.anim.armSwingMul;
      const walkZ = THREE.MathUtils.lerp(
        armReachBack * swingMul,
        armReachFwd * swingMul,
        0.5 + armWave * 0.5
      );
      const walkY = -0.172 + fwd01 * 0.064 * swingMul + armWave * armWave * 0.024;
      const walkX = s * (0.284 - fwd01 * 0.038 + back01 * 0.018);

      const baseY = THREE.MathUtils.lerp(idleY, walkY, smoothGait01);
      const baseZ = THREE.MathUtils.lerp(idleZ, walkZ, smoothGait01);
      const baseX = THREE.MathUtils.lerp(idleX, walkX, smoothGait01);

      // Jog & Sprint: higher chest pump & brisk elbow drive aligned to upright torso
      const runY =
        armWave >= 0
          ? THREE.MathUtils.lerp(-0.085, 0.095, Math.pow(fwd01, 0.85))
          : THREE.MathUtils.lerp(-0.085, -0.125, Math.pow(back01, 0.9)) - (1 - armWave * armWave) * 0.015;
      const runZ = 0.01 + armWave * (0.215 + smoothRun01 * 0.05);
      const runX = s * (0.248 - fwd01 * 0.065 + back01 * 0.025);

      let targetY = THREE.MathUtils.lerp(baseY, runY, armBendBlend);
      let targetZ = THREE.MathUtils.lerp(baseZ, runZ, armBendBlend);
      let targetX = THREE.MathUtils.lerp(baseX, runX, armBendBlend);

      if (smoothCrouch01 > 0.01) {
        targetY = THREE.MathUtils.lerp(
          targetY,
          -0.08 + armWave * 0.045 * smoothGait01,
          smoothCrouch01
        );
        targetZ = THREE.MathUtils.lerp(
          targetZ,
          0.135 + armWave * 0.105 * smoothGait01,
          smoothCrouch01
        );
        targetX = THREE.MathUtils.lerp(targetX, s * 0.244, smoothCrouch01);
      }

      if (smoothAir01 > 0.01) {
        const armAirY = s === 1 ? 0.07 : 0.01;
        const armAirZ = s === 1 ? 0.21 : 0.085;
        targetY = THREE.MathUtils.lerp(
          targetY,
          armAirY + clamp(verticalVelY * 0.03, -0.07, 0.13),
          smoothAir01
        );
        targetZ = THREE.MathUtils.lerp(targetZ, armAirZ, smoothAir01);
        targetX = THREE.MathUtils.lerp(targetX, s * 0.30, smoothAir01);
      } else if (landingImpact01 > 0.05) {
        targetX += s * landingImpact01 * 0.05;
        targetY -= landingImpact01 * 0.035;
      }

      _handTargetTorso.set(targetX, targetY, targetZ);
      const spring = s === -1 ? leftHandSpring : rightHandSpring;
      const smoothedHand = spring.update(safeDt, _handTargetTorso);

      // Relaxed swagger ~30-42° elbow curve in idle & walk (Idle_Loop/Walk_Loop), crisp pump in sprint
      const idleBendShift =
        activeCharTuning.palms.idleElbowBend - LAB_BASE_CHARACTER.palms.idleElbowBend;
      const idleElbowMin = (s === -1 ? 0.56 : 0.48) + idleBendShift;
      const walkElbowMin = THREE.MathUtils.lerp(
        idleElbowMin,
        0.50 + fwd01 * 0.26 - back01 * 0.04,
        smoothGait01
      );
      const runElbowMin =
        0.66 + fwd01 * 0.68 - back01 * 0.14 + activeCharTuning.anim.runArmBendAdd;
      const dynamicArmMinBend =
        THREE.MathUtils.lerp(walkElbowMin, runElbowMin, armBendBlend) +
        smoothCrouch01 * 0.26 +
        smoothAir01 * 0.22;

      applyArmIK(
        arm,
        smoothedHand,
        smoothGait01,
        Math.max(armBendBlend, smoothAir01 * 0.65),
        dynamicArmMinBend,
        wristFollowPitch,
        wristYawBias,
        pronationRad,
        clavSwingElevBias,
        smoothAir01,
        smoothCrouch01
      );
    }

    // Contact shadow stays pinned on the ground surface even while jumping
    shadowMesh.visible = !firstPersonActive;
    shadowMesh.position.y = -jumpOffsetY + 0.007;
    const airScaleShrink = clamp(1 - jumpOffsetY * 0.32, 0.42, 1);
    const sScale = (0.92 + Math.abs(doubleBounce) * 0.05 * smoothGait01 + smoothCrouch01 * 0.08) * airScaleShrink;
    shadowMesh.scale.set(sScale, sScale, 1);
    shadowMat.opacity = clamp(1 - jumpOffsetY * 0.58, 0.22, 1);

    return { footstepEvent, isSprintStep: smoothRun01 > 0.32 };
  };

  // Pose cleanly at idle on construction
  updateLocomotion({
    worldX: 0,
    groundY: 0,
    worldZ: 0,
    headingYaw: 0,
    signedSpeedMps: 0,
    lateralSpeedMps: 0,
    isRunning: false,
    turnRateRad: 0,
    timeSec: 0,
    dt: 0.016,
  });

  return {
    rootGroup,
    setFirstPersonMode,
    setMirrorReflectionPass,
    setAppearance,
    setBagCarried,
    applyTuning,
    updateLocomotion,
    dispose: () => {
      characterBeltRig.dispose();
      wearableBagRig.dispose();
      shoeRigs.forEach((sr) => sr.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}
