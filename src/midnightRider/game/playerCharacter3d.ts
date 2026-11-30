import * as THREE from 'three';
import {
  computeHeadLookAngles,
  computeStrideFootTarget,
  SecondOrderSpring,
  SecondOrderSpringVec3,
  solveTwoBoneIK,
} from './biomechanicsIK';

const clamp = (v: number, min: number, max: number) =>
  v < min ? min : v > max ? max : v;

export interface PlayerCharacterRig {
  rootGroup: THREE.Group;
  setFirstPersonMode: (enabled: boolean) => void;
  updateLocomotion: (params: {
    worldX: number;
    groundY: number;
    worldZ: number;
    headingYaw: number;
    signedSpeedMps: number;
    isRunning: boolean;
    turnRateRad: number;
    timeSec: number;
    dt: number;
    jumpOffsetY?: number;
    verticalVelY?: number;
    isGrounded?: boolean;
    crouch01?: number;
    landingImpact01?: number;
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

  // Exact MotoGP Rider PBR Materials matching `moto3d.ts`
  const carbonWeaveTex = track(createCarbonWeaveTexture());
  const perforatedLeatherTex = track(createPerforatedLeatherTexture());

  const suitLeatherMat = track(
    new THREE.MeshPhysicalMaterial({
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
     1. HIERARCHICAL PELVIS / HIPS & SPINE -> THORAX -> NECK -> HEAD
     ========================================================================== */
  const HIP_REST_Y = 0.955;
  const ANKLE_HEIGHT = 0.088;
  const FOOT_SURFACE_CLEARANCE = 0.012; // 12mm cleanly clears road (0.002) & intersection plaza (0.005)
  const BOOT_TOE_Z = 0.198;
  const BOOT_HEEL_BACK_Z = 0.072;
  const THIGH_LEN = 0.42;
  const SHIN_LEN = 0.415;
  const UPPER_ARM_LEN = 0.315;
  const FOREARM_LEN = 0.295;

  const hipsGroup = new THREE.Group();
  hipsGroup.position.set(0, HIP_REST_Y, 0);
  characterCore.add(hipsGroup);

  // Pelvis core, crimson tailbone belt, crisp white piping & 3K carbon hip armor
  addPart(getSphere(0.168, 1.06, 0.78, 0.86, 20, 16), suitLeatherMat, 0, 0.02, 0, 0, 0, 0, hipsGroup);
  addPart(getSphere(0.145, 1.08, 0.34, 0.78, 16, 12), suitCrimsonMat, 0, 0.065, -0.022, 0.08, 0, 0, hipsGroup);
  addPart(getSphere(0.148, 1.09, 0.11, 0.79, 16, 10), suitWhitePipingMat, 0, 0.082, -0.018, 0.08, 0, 0, hipsGroup);
  addPart(getSphere(0.108, 0.82, 0.32, 0.68, 14, 10), riderCarbonArmorMat, 0, 0.056, -0.052, 0.1, 0, 0, hipsGroup);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    // Hip muscle bridge + lateral molded carbon hip impact shell
    addPart(getSphere(0.095, 0.96, 0.92, 0.96, 14, 12), suitSmoothBlackMat, side * 0.112, -0.005, 0.004, 0, 0, 0, hipsGroup);
    addPart(getSphere(0.058, 0.52, 0.94, 1.12, 12, 10), suitCrimsonMat, side * 0.168, 0.025, 0, 0, 0, -side * 0.1, hipsGroup);
    addPart(getSphere(0.048, 0.5, 0.8, 0.98, 12, 10), riderCarbonArmorMat, side * 0.174, 0.025, 0, 0, 0, -side * 0.1, hipsGroup);
  }

  // Spine Lumbar -> Thorax hierarchy (vertical anatomical posture!)
  const spineLumbarGroup = new THREE.Group();
  spineLumbarGroup.position.set(0, 0.078, 0);
  hipsGroup.add(spineLumbarGroup);

  // 5-ribbed lumbar accordion flex bellows
  for (let r = 0; r < 5; r++) {
    const ribMat = r === 2 ? suitCrimsonMat : r === 1 || r === 3 ? suitWhitePipingMat : suitFlexRibMat;
    addPart(getSphere(0.132, 1.04, 0.14, 0.68, 16, 10), ribMat, 0, 0.015 + r * 0.022, 0, 0, 0, 0, spineLumbarGroup);
  }

  const spineThoraxGroup = new THREE.Group();
  spineThoraxGroup.position.set(0, 0.095, 0);
  spineLumbarGroup.add(spineThoraxGroup);

  const torsoBreathingGroup = new THREE.Group();
  spineThoraxGroup.add(torsoBreathingGroup);

  const torsoLathePts = [
    new THREE.Vector2(0.001, -0.03),
    new THREE.Vector2(0.138, 0.0),
    new THREE.Vector2(0.15, 0.085),
    new THREE.Vector2(0.178, 0.19),
    new THREE.Vector2(0.204, 0.29),
    new THREE.Vector2(0.186, 0.365),
    new THREE.Vector2(0.112, 0.41),
    new THREE.Vector2(0.001, 0.425),
  ];
  const sculptedTorsoGeo = track(new THREE.LatheGeometry(torsoLathePts, 22));
  sculptedTorsoGeo.scale(1.1, 1.0, 0.74);
  sculptedTorsoGeo.computeVertexNormals();
  addPart(sculptedTorsoGeo, suitLeatherMat, 0, -0.02, 0, 0, 0, 0, torsoBreathingGroup);

  for (const side of [-1, 1]) {
    // Crimson shoulder/collarbone racing yoke
    addPart(
      getSphere(0.122, 1.18, 0.54, 0.84, 16, 12),
      suitCrimsonMat,
      side * 0.108,
      0.325,
      0.0,
      0,
      side * 0.1,
      -side * 0.22,
      torsoBreathingGroup
    );
    addPart(
      getCapsule(0.01, 0.15, 1, 1, 0.85, 5, 10),
      suitWhitePipingMat,
      side * 0.11,
      0.262,
      0.048,
      0,
      side * 0.22,
      Math.PI * 0.36 * side,
      torsoBreathingGroup
    );
    // 3K Carbon Pectoral Armor Plate + White/Crimson Chevrons
    addPart(
      getSphere(0.106, 1.02, 0.86, 0.54, 16, 12),
      riderCarbonArmorMat,
      side * 0.086,
      0.258,
      0.095,
      0,
      side * 0.15,
      -side * 0.08,
      torsoBreathingGroup
    );
    addPart(
      getCapsule(0.0088, 0.088, 1, 1, 0.75, 5, 8),
      suitWhitePipingMat,
      side * 0.072,
      0.295,
      0.132,
      0,
      side * 0.14,
      side * 1.18,
      torsoBreathingGroup
    );
    addPart(
      getCapsule(0.008, 0.076, 1, 1, 0.75, 5, 8),
      suitCrimsonMat,
      side * 0.072,
      0.273,
      0.134,
      0,
      side * 0.14,
      side * 1.18,
      torsoBreathingGroup
    );
    // Lateral ribcage crimson slash + crisp white piping
    addPart(
      getCapsule(0.026, 0.185, 0.72, 1.0, 0.86, 6, 10),
      suitCrimsonMat,
      side * 0.178,
      0.19,
      0.008,
      0,
      0,
      -side * 0.15,
      torsoBreathingGroup
    );
    addPart(
      getCapsule(0.01, 0.195, 0.85, 1.0, 0.9, 5, 8),
      suitWhitePipingMat,
      side * 0.192,
      0.19,
      -0.005,
      0,
      0,
      -side * 0.15,
      torsoBreathingGroup
    );
  }

  // Front titanium zipper seam
  addPart(getCapsule(0.011, 0.23, 1, 1, 0.7, 5, 10), brushedTitaniumMat, 0, 0.22, 0.145, 0, 0, 0, torsoBreathingGroup);

  // Tri-Layer Dorsal MotoGP Aero Speed Hump (on back `-Z`!)
  addPart(getSphere(0.148, 0.88, 1.34, 0.62, 18, 14), suitCrimsonMat, 0, 0.255, -0.095, 0.06, 0, 0, torsoBreathingGroup);
  addPart(getSphere(0.135, 0.7, 1.3, 0.6, 16, 12), suitWhitePipingMat, 0, 0.258, -0.105, 0.06, 0, 0, torsoBreathingGroup);
  addPart(getSphere(0.125, 0.55, 1.24, 0.56, 16, 12), riderCarbonArmorMat, 0, 0.26, -0.115, 0.06, 0, 0, torsoBreathingGroup);
  for (const cSide of [-1, 1]) {
    addPart(getCapsule(0.008, 0.062, 1, 1, 0.8, 5, 8), suitWhitePipingMat, cSide * 0.03, 0.278, -0.15, 0.06, 0, cSide * 0.78, torsoBreathingGroup);
  }

  // Neck Collar -> Neck -> Exact Open-Eyeport MotoGP Helmet + Human Face
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.395, 0.01);
  spineThoraxGroup.add(neckGroup);

  addPart(track(new THREE.TorusGeometry(0.086, 0.022, 10, 22)), suitFlexRibMat, 0, 0.0, 0, Math.PI * 0.5, 0, 0, neckGroup);
  addPart(getTaperedLimb(0.07, 0.076, 0.084, 0.12, 0.96, 1.0, 14), riderBalaclavaMat, 0, 0.052, 0, 0, 0, 0, neckGroup);

  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.155, 0.014);
  neckGroup.add(helmetGroup);

  // Nomex Balaclava cranium & inner cheek pads
  addPart(getSphere(0.156, 0.91, 1.02, 1.06, 18, 14), riderBalaclavaMat, 0, 0.008, 0.005, 0.06, 0, 0, helmetGroup);
  for (const hSide of [-1, 1]) {
    addPart(getSphere(0.068, 0.55, 0.95, 1.15, 12, 10), darkTrimMat, hSide * 0.108, -0.018, 0.088, 0, -hSide * 0.22, 0, helmetGroup);
  }

  const faceMaskGeo = track(
    new THREE.SphereGeometry(0.154, 20, 14, Math.PI * 0.5 - 0.62, 1.24, Math.PI * 0.34, Math.PI * 0.24)
  );
  faceMaskGeo.scale(0.92, 1.02, 1.08);
  faceMaskGeo.computeVertexNormals();
  addPart(faceMaskGeo, riderSkinMat, 0, 0.006, 0.012, 0.06, 0, 0, helmetGroup);

  addPart(getCapsule(0.02, 0.088, 1, 0.85, 0.9, 6, 10), riderSkinMat, 0, 0.048, 0.156, 0, 0, Math.PI * 0.5, helmetGroup);
  addPart(getCapsule(0.014, 0.036, 0.88, 1.0, 1.18, 6, 10), riderSkinMat, 0, 0.016, 0.172, -0.26, 0, 0, helmetGroup);
  addPart(getSphere(0.015, 1.05, 0.88, 1.12, 10, 8), riderSkinMat, 0, -0.002, 0.182, 0, 0, 0, helmetGroup);

  const lowerBalaclavaMaskGeo = track(
    new THREE.SphereGeometry(0.157, 18, 10, Math.PI * 0.5 - 0.68, 1.36, Math.PI * 0.54, Math.PI * 0.22)
  );
  lowerBalaclavaMaskGeo.scale(0.92, 1.02, 1.08);
  lowerBalaclavaMaskGeo.computeVertexNormals();
  addPart(lowerBalaclavaMaskGeo, riderBalaclavaMat, 0, 0.004, 0.014, 0.06, 0, 0, helmetGroup);

  for (const eSide of [-1, 1]) {
    const ex = eSide * 0.044;
    addPart(getSphere(0.028, 1.15, 0.78, 0.65, 10, 8), riderSkinMat, eSide * 0.054, 0.004, 0.156, 0, eSide * 0.25, 0, helmetGroup);
    addPart(getSphere(0.016, 1.28, 0.72, 0.55, 12, 8), eyeScleraMat, ex, 0.025, 0.165, 0, eSide * 0.18, -eSide * 0.05, helmetGroup);
    addPart(getSphere(0.0095, 1.0, 1.0, 0.45, 10, 8), eyeIrisMat, ex * 0.96, 0.025, 0.172, 0, eSide * 0.15, 0, helmetGroup);
    addPart(getSphere(0.0055, 1.0, 1.0, 0.45, 8, 6), eyePupilMat, ex * 0.95, 0.025, 0.175, 0, eSide * 0.15, 0, helmetGroup);
    addPart(getSphere(0.0024, 1, 1, 0.5, 6, 6), eyeScleraMat, ex * 0.95 + 0.003, 0.028, 0.177, 0, 0, 0, helmetGroup);
    addPart(getCapsule(0.0055, 0.028, 1, 0.75, 0.7, 4, 8), riderBrowMat, ex, 0.043, 0.168, 0, eSide * 0.2, Math.PI * 0.5 + eSide * 0.14, helmetGroup);
  }

  const crownShellGeo = track(new THREE.SphereGeometry(0.194, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.355));
  crownShellGeo.scale(0.93, 1.0, 1.18);
  crownShellGeo.computeVertexNormals();
  addPart(crownShellGeo, helmetShellMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

  const crownCarbonGeo = track(new THREE.SphereGeometry(0.196, 12, 12, Math.PI * 0.5 - 0.16, 0.32, 0, Math.PI * 0.35));
  crownCarbonGeo.scale(0.93, 1.0, 1.18);
  crownCarbonGeo.computeVertexNormals();
  addPart(crownCarbonGeo, riderCarbonArmorMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

  const rearCarbonGeo = track(new THREE.SphereGeometry(0.196, 12, 12, Math.PI * 1.5 - 0.16, 0.32, 0, Math.PI * 0.68));
  rearCarbonGeo.scale(0.93, 1.0, 1.18);
  rearCarbonGeo.computeVertexNormals();
  addPart(rearCarbonGeo, riderCarbonArmorMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

  for (const hSide of [-1, 1]) {
    const crimsonArcGeo = track(
      new THREE.SphereGeometry(0.1968, 10, 12, Math.PI * 0.5 + hSide * 0.24 - 0.06, 0.12, 0.04, Math.PI * 0.31)
    );
    crimsonArcGeo.scale(0.93, 1.0, 1.18);
    crimsonArcGeo.computeVertexNormals();
    addPart(crimsonArcGeo, helmetCrimsonGraphicMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

    const whitePinGeo = track(
      new THREE.SphereGeometry(0.1972, 8, 12, Math.PI * 0.5 + hSide * 0.175 - 0.018, 0.036, 0.04, Math.PI * 0.31)
    );
    whitePinGeo.scale(0.93, 1.0, 1.18);
    whitePinGeo.computeVertexNormals();
    addPart(whitePinGeo, suitWhitePipingMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

    const rearCrimsonGeo = track(
      new THREE.SphereGeometry(0.1968, 10, 12, Math.PI * 1.5 + hSide * 0.26 - 0.07, 0.14, 0.05, Math.PI * 0.62)
    );
    rearCrimsonGeo.scale(0.93, 1.0, 1.18);
    rearCrimsonGeo.computeVertexNormals();
    addPart(rearCrimsonGeo, helmetCrimsonGraphicMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);
  }

  const backSidesShellGeo = track(
    new THREE.SphereGeometry(0.194, 22, 12, Math.PI * 0.5 + 0.76, Math.PI * 2 - 1.52, Math.PI * 0.34, Math.PI * 0.44)
  );
  backSidesShellGeo.scale(0.93, 1.0, 1.18);
  backSidesShellGeo.computeVertexNormals();
  addPart(backSidesShellGeo, helmetShellMat, 0, 0.016, -0.012, 0.08, 0, 0, helmetGroup);

  const chinShellGeo = track(
    new THREE.SphereGeometry(0.192, 20, 10, Math.PI * 0.5 - 0.85, 1.7, Math.PI * 0.57, Math.PI * 0.24)
  );
  chinShellGeo.scale(0.92, 1.02, 1.24);
  chinShellGeo.computeVertexNormals();
  addPart(chinShellGeo, helmetShellMat, 0, 0.008, 0.002, 0.12, 0, 0, helmetGroup);

  for (const hSide of [-1, 1]) {
    addPart(getCapsule(0.009, 0.095, 0.65, 1.0, 0.9, 5, 8), suitCrimsonMat, hSide * 0.142, -0.058, 0.085, 1.25, hSide * 0.38, 0, helmetGroup);
  }
  addPart(track(new THREE.TorusGeometry(0.148, 0.022, 10, 22)), darkTrimMat, 0, -0.105, 0.015, Math.PI * 0.5 + 0.14, 0, 0, helmetGroup);
  addPart(getRoundedBox(0.078, 0.034, 0.038, 0.012), riderCarbonArmorMat, 0, -0.078, 0.224, 0.2, 0, 0, helmetGroup);
  addPart(getRoundedBox(0.046, 0.01, 0.042, 0.004), suitCrimsonMat, 0, -0.078, 0.228, 0.2, 0, 0, helmetGroup);

  const visorShieldGeo = track(
    new THREE.SphereGeometry(0.197, 24, 12, Math.PI * 0.5 - 0.82, 1.64, Math.PI * 0.35, Math.PI * 0.235)
  );
  visorShieldGeo.scale(0.94, 1.01, 1.21);
  visorShieldGeo.computeVertexNormals();
  const visorMesh = addPart(visorShieldGeo, helmetVisorMat, 0, 0.014, -0.002, 0.09, 0, 0, helmetGroup);
  visorMesh.renderOrder = 5;

  addPart(getRoundedBox(0.026, 0.018, 0.018, 0.006), brushedTitaniumMat, 0, -0.036, 0.236, 0.1, 0, 0, helmetGroup);
  for (const hSide of [-1, 1]) {
    addPart(getCyl(0.03, 0.03, 0.016, 14), brushedTitaniumMat, hSide * 0.172, 0.012, 0.044, 0, 0, Math.PI / 2, helmetGroup);
    addPart(getCyl(0.014, 0.014, 0.02, 10), suitCrimsonMat, hSide * 0.175, 0.012, 0.044, 0, 0, Math.PI / 2, helmetGroup);
    addPart(getCapsule(0.013, 0.048, 1.2, 0.7, 1.0, 5, 8), riderCarbonArmorMat, hSide * 0.056, 0.132, 0.105, 1.15, 0, 0, helmetGroup);
  }
  addPart(getSphere(0.118, 0.96, 0.25, 0.88, 14, 10), riderCarbonArmorMat, 0, 0.054, -0.168, -0.18, 0, 0, helmetGroup);
  addPart(getSphere(0.122, 1.02, 0.09, 0.65, 12, 8), suitCrimsonMat, 0, 0.058, -0.182, -0.18, 0, 0, helmetGroup);

  /* ==========================================================================
     2. CLAVICLE + 2-BONE IK ARMS (SHOULDER -> ELBOW -> WRIST -> 5-FINGER GLOVE)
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

  const upperArmLimbGeo = getDownwardLimbGeo(0.062, 0.056, 0.048, UPPER_ARM_LEN, 0.98, 1.05, 18);
  const forearmLimbGeo = getDownwardLimbGeo(0.05, 0.046, 0.039, FOREARM_LEN, 0.98, 1.04, 18);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    const clavicleGroup = new THREE.Group();
    clavicleGroup.position.set(side * 0.052, 0.34, 0.0);
    spineThoraxGroup.add(clavicleGroup);

    const upperArmGroup = new THREE.Group();
    upperArmGroup.position.set(side * 0.175, -0.018, 0.0);
    clavicleGroup.add(upperArmGroup);

    // Seamless spherical deltoid joint cup + MotoGP crimson/white/carbon/titanium shoulder armor!
    addPart(getSphere(0.074, 1.02, 1.04, 1.02, 16, 12), suitCrimsonMat, 0, 0.0, 0.0, 0, 0, 0, upperArmGroup);
    addPart(getSphere(0.068, 1.02, 0.88, 1.04, 14, 10), suitWhitePipingMat, side * 0.012, 0.008, 0.01, 0, 0, 0, upperArmGroup);
    addPart(getSphere(0.062, 0.98, 0.84, 1.0, 14, 10), riderCarbonArmorMat, side * 0.018, 0.01, 0.014, 0, 0, 0, upperArmGroup);
    addPart(getSphere(0.036, 0.72, 0.88, 0.82, 12, 8), brushedTitaniumMat, side * 0.052, 0.014, 0.012, 0, 0, 0, upperArmGroup);

    // Upper arm bicep/tricep + crimson lateral slash + white piping
    addPart(upperArmLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, upperArmGroup);
    addPart(getCapsule(0.022, UPPER_ARM_LEN * 0.54, 0.82, 1.0, 0.95, 5, 10), suitCrimsonMat, side * 0.038, -UPPER_ARM_LEN * 0.52, 0, 0, 0, 0, upperArmGroup);
    for (const pSide of [-1, 1]) {
      addPart(getCapsule(0.0075, UPPER_ARM_LEN * 0.56, 0.85, 1.0, 0.85, 4, 8), suitWhitePipingMat, side * 0.042, -UPPER_ARM_LEN * 0.52, pSide * 0.022, 0, 0, 0, upperArmGroup);
    }

    // Forearm positioned strictly at distal end of upperArm (`y = -UPPER_ARM_LEN`)
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -UPPER_ARM_LEN, 0);
    upperArmGroup.add(forearmGroup);

    // Olecranon elbow joint sphere + accordion bellows + crimson/titanium slider puck (`-Z` is posterior elbow!)
    addPart(getSphere(0.053, 1.0, 1.04, 1.02, 14, 10), suitSmoothBlackMat, 0, 0, 0, 0, 0, 0, forearmGroup);
    for (let er = -1; er <= 1; er++) {
      addPart(
        getSphere(0.05, 1.0, 0.16, 0.96, 12, 8),
        er === 0 ? suitWhitePipingMat : suitFlexRibMat,
        0,
        -0.018 + er * 0.014,
        -0.008,
        0,
        0,
        0,
        forearmGroup
      );
    }
    addPart(getSphere(0.044, 0.88, 1.24, 0.72, 12, 10), suitCrimsonMat, 0, -0.012, -0.032, 0, 0, 0, forearmGroup);
    addPart(getSphere(0.036, 0.8, 1.12, 0.66, 12, 10), brushedTitaniumMat, 0, -0.012, -0.042, 0, 0, 0, forearmGroup);

    addPart(forearmLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, forearmGroup);
    addPart(getCapsule(0.021, FOREARM_LEN * 0.44, 0.75, 1.0, 0.92, 5, 10), riderCarbonArmorMat, side * 0.036, -FOREARM_LEN * 0.45, 0, 0, 0, 0, forearmGroup);
    // Flared gauntlet cuff + white wrist ring
    addPart(getTaperedLimb(0.052, 0.049, 0.044, 0.1, 1.04, 1.02, 14), suitCrimsonMat, 0, -FOREARM_LEN + 0.055, 0, 0, 0, 0, forearmGroup);
    addPart(track(new THREE.TorusGeometry(0.043, 0.006, 8, 16)), suitWhitePipingMat, 0, -FOREARM_LEN + 0.012, 0, Math.PI * 0.5, 0, 0, forearmGroup);

    // Sculpted 5-finger armored MotoGP Glove at wrist (`y = -FOREARM_LEN`)
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -FOREARM_LEN, 0);
    forearmGroup.add(handGroup);

    // Wrist joint ball
    addPart(getSphere(0.038, 1.0, 0.9, 1.0, 12, 10), gloveMat, 0, 0, 0, 0, 0, 0, handGroup);
    // Palm / Metacarpal body extending down `-Y`, palm facing inward (`-side * X`), knuckles outward (`+side * X`)
    addPart(getSphere(0.042, 0.56, 1.1, 0.94, 14, 10), gloveMat, 0, -0.048, 0.004, 0, 0, 0, handGroup);
    addPart(getCapsule(0.012, 0.054, 0.84, 1.0, 0.95, 5, 10), riderCarbonArmorMat, side * 0.024, -0.05, 0.006, 0, 0, 0, handGroup);
    addPart(getCapsule(0.007, 0.05, 0.8, 1.0, 0.9, 4, 8), suitCrimsonMat, side * 0.022, -0.035, 0.004, 0, 0, 0, handGroup);
    for (let k = 0; k < 4; k++) {
      const kz = (1.5 - k) * 0.017;
      addPart(getSphere(0.0082, 1.08, 0.95, 0.95, 8, 6), brushedTitaniumMat, side * 0.031, -0.068, kz + 0.005, 0, 0, 0, handGroup);
      // Slightly relaxed curled fingers pointing downward `-Y`
      const fMat = k < 2 ? suitCrimsonMat : gloveMat;
      addPart(getCapsule(0.0076, 0.032, 1, 1, 1, 4, 8), fMat, -side * 0.004, -0.094, kz + 0.005, 0, 0, -side * 0.22, handGroup);
      addPart(getCapsule(0.0068, 0.024, 1, 1, 1, 4, 8), gloveMat, -side * 0.016, -0.118, kz + 0.005, 0, 0, -side * 0.52, handGroup);
    }
    // Opposable thumb on forward edge (`+Z`)
    addPart(getCapsule(0.0092, 0.032, 1, 1, 1, 4, 8), gloveMat, -side * 0.016, -0.046, 0.038, 0.25, 0, -side * 0.25, handGroup);

    armRigs.push({
      side,
      clavicleGroup,
      upperArmGroup,
      forearmGroup,
      handGroup,
      shoulderBaseInThorax: new THREE.Vector3(side * 0.227, 0.322, 0.0),
    });
  }

  /* ==========================================================================
     3. 2-BONE IK LEGS (HIP -> THIGH -> KNEE/PATELLA -> SHIN -> ANKLE -> BOOT)
     ========================================================================== */
  interface CharLegRig {
    side: -1 | 1;
    thighGroup: THREE.Group;
    shinGroup: THREE.Group;
    footGroup: THREE.Group;
    hipLocal: THREE.Vector3;
  }
  const legRigs: CharLegRig[] = [];

  const thighLimbGeo = getDownwardLimbGeo(0.088, 0.081, 0.068, THIGH_LEN, 0.92, 1.06, 18);
  const shinLimbGeo = getDownwardLimbGeo(0.068, 0.063, 0.048, SHIN_LEN, 0.92, 1.04, 18);

  for (const side of [-1, 1] as Array<-1 | 1>) {
    const hipLocal = new THREE.Vector3(side * 0.112, -0.032, 0.0);
    const thighGroup = new THREE.Group();
    thighGroup.position.copy(hipLocal);
    hipsGroup.add(thighGroup);

    // Seamless spherical hip joint ball + leather thigh + crimson outer speed slash + white piping + 3K carbon quad shield
    addPart(getSphere(0.082, 0.96, 1.0, 1.02, 14, 12), suitSmoothBlackMat, 0, 0, 0, 0, 0, 0, thighGroup);
    addPart(thighLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, thighGroup);

    addPart(getCapsule(0.026, THIGH_LEN * 0.54, 0.72, 1.0, 1.14, 5, 10), suitCrimsonMat, side * 0.056, -THIGH_LEN * 0.46, 0.01, 0, 0, 0, thighGroup);
    addPart(getCapsule(0.0085, THIGH_LEN * 0.56, 0.85, 1.0, 0.9, 4, 8), suitWhitePipingMat, side * 0.052, -THIGH_LEN * 0.46, 0.042, 0, 0, 0, thighGroup);
    addPart(getCapsule(0.0085, THIGH_LEN * 0.54, 0.85, 1.0, 0.9, 4, 8), suitWhitePipingMat, side * 0.054, -THIGH_LEN * 0.46, -0.022, 0, 0, 0, thighGroup);
    addPart(getCapsule(0.023, THIGH_LEN * 0.44, 0.92, 1.0, 0.62, 5, 10), riderCarbonArmorMat, side * 0.01, -THIGH_LEN * 0.44, 0.058, 0, 0, 0, thighGroup);

    // Above-knee accordion stretch bellows
    for (let kr = 0; kr < 4; kr++) {
      const kMat = kr === 1 ? suitWhitePipingMat : kr === 2 ? suitCrimsonMat : suitFlexRibMat;
      addPart(getSphere(0.064, 0.92, 0.14, 0.94, 12, 8), kMat, 0, -THIGH_LEN * (0.76 + kr * 0.048), 0.016, 0, 0, 0, thighGroup);
    }

    // Shin positioned at distal end of thigh (`y = -THIGH_LEN`)
    const shinGroup = new THREE.Group();
    shinGroup.position.set(0, -THIGH_LEN, 0);
    thighGroup.add(shinGroup);

    // Seamless knee ball-joint + 3K carbon patella kneecap + crimson & titanium knee slider puck
    addPart(getSphere(0.066, 0.95, 1.04, 1.04, 14, 12), suitSmoothBlackMat, 0, 0, 0, 0, 0, 0, shinGroup);
    addPart(getSphere(0.069, 0.92, 1.06, 1.06, 14, 12), riderCarbonArmorMat, 0, -0.005, 0.016, 0, 0, 0, shinGroup);
    addPart(getSphere(0.052, 0.66, 1.22, 1.08, 12, 10), suitCrimsonMat, side * 0.044, -0.018, 0.024, 0, side * 0.24, 0, shinGroup);
    addPart(getSphere(0.042, 0.6, 1.08, 0.92, 12, 10), brushedTitaniumMat, side * 0.056, -0.018, 0.032, 0, side * 0.24, 0, shinGroup);

    addPart(shinLimbGeo, suitLeatherMat, 0, 0, 0, 0, 0, 0, shinGroup);
    addPart(getCapsule(0.028, SHIN_LEN * 0.5, 0.92, 1.0, 0.66, 5, 10), riderCarbonArmorMat, 0, -SHIN_LEN * 0.44, 0.042, 0, 0, 0, shinGroup);
    addPart(getCapsule(0.008, SHIN_LEN * 0.46, 0.85, 1.0, 0.85, 4, 8), suitWhitePipingMat, side * 0.026, -SHIN_LEN * 0.44, 0.044, 0, 0, 0, shinGroup);
    // Crimson boot over-cuff & white top rim
    addPart(getTaperedLimb(0.058, 0.054, 0.05, 0.125, 0.98, 1.06, 14), suitCrimsonMat, 0, -SHIN_LEN + 0.068, 0.002, 0, 0, 0, shinGroup);
    addPart(track(new THREE.TorusGeometry(0.055, 0.006, 8, 16)), suitWhitePipingMat, 0, -SHIN_LEN + 0.126, 0.002, Math.PI * 0.5, 0, 0, shinGroup);

    // Ankle & Hinged Tri-Tone Racing Boot (`y = 0` at ankle joint; sole touches `y = -ANKLE_HEIGHT`!)
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -SHIN_LEN, 0);
    shinGroup.add(footGroup);

    // Ankle joint ball & carbon torsion brace
    addPart(getSphere(0.048, 0.96, 1.0, 1.04, 12, 10), riderCarbonArmorMat, 0, 0, 0, 0, 0, 0, footGroup);
    addPart(getSphere(0.02, 0.62, 1.0, 1.0, 10, 8), brushedTitaniumMat, side * 0.046, -0.012, 0.0, 0, 0, 0, footGroup);

    // Boot geometry offset by `-ANKLE_HEIGHT` so rubber sole bottom rests strictly at `y = -ANKLE_HEIGHT`
    const soleBaseY = -ANKLE_HEIGHT;
    addPart(getRoundedBox(0.08, 0.022, 0.078, 0.006, 2), rubberGripMat, 0, soleBaseY + 0.011, -0.032, 0, 0, 0, footGroup);
    addPart(getRoundedBox(0.084, 0.016, 0.195, 0.006, 2), rubberGripMat, 0, soleBaseY + 0.008, 0.098, 0, 0, 0, footGroup);
    // Keep upper boot capsules strictly above soleBaseY (never poking below rubber tread!)
    addPart(getCapsule(0.038, 0.102, 0.96, 0.82, 0.82, 6, 14), bootMat, 0, soleBaseY + 0.056, 0.044, Math.PI * 0.5 + 0.18, 0, 0, footGroup);
    addPart(getCapsule(0.035, 0.114, 1.0, 0.65, 0.72, 6, 14), bootMat, 0, soleBaseY + 0.041, 0.132, Math.PI * 0.5 + 0.03, 0, 0, footGroup);

    for (let ib = 0; ib < 4; ib++) {
      const ibMat = ib === 1 ? suitWhitePipingMat : ib === 2 ? suitCrimsonMat : suitFlexRibMat;
      addPart(getSphere(0.039, 0.94, 0.18, 0.62, 10, 8), ibMat, 0, soleBaseY + 0.065 - ib * 0.006, 0.042 + ib * 0.015, 0.48, 0, 0, footGroup);
    }
    addPart(getCapsule(0.015, 0.118, 0.52, 1.0, 0.95, 5, 8), suitCrimsonMat, side * 0.034, soleBaseY + 0.036, 0.072, Math.PI * 0.5 + 0.12, 0, 0, footGroup);
    addPart(getCapsule(0.006, 0.134, 1, 1, 1, 4, 8), suitWhitePipingMat, side * 0.039, soleBaseY + 0.043, 0.08, Math.PI * 0.5 + 0.12, 0, 0, footGroup);
    addPart(getRoundedBox(0.07, 0.012, 0.064, 0.004, 2), riderCarbonArmorMat, 0, soleBaseY + 0.042, 0.158, 0.14, 0, 0, footGroup);
    addPart(getSphere(0.046, 1.0, 0.96, 1.08, 12, 10), suitCrimsonMat, 0, soleBaseY + 0.045, -0.03, 0, 0, 0, footGroup);
    addPart(getSphere(0.026, 0.66, 0.58, 1.56, 10, 8), brushedTitaniumMat, side * 0.04, soleBaseY + 0.023, 0.178, 0, side * 0.2, 0, footGroup);

    legRigs.push({ side, thighGroup, shinGroup, footGroup, hipLocal });
  }

  /* ==========================================================================
     4. BIOMECHANICS STATE & SECOND-ORDER SPRINGS (ZERO HEAP ALLOCATIONS)
     ========================================================================== */
  const hipsYSpring = new SecondOrderSpring(5.4, 0.72, 0.15, HIP_REST_Y);
  const hipsXSpring = new SecondOrderSpring(4.5, 0.78, 0.1, 0);
  const spinePitchSpring = new SecondOrderSpring(4.8, 0.74, 0.15, 0.02);
  const spineYawSpring = new SecondOrderSpring(5.0, 0.76, 0.12, 0);
  const spineRollSpring = new SecondOrderSpring(4.8, 0.78, 0.1, 0);
  const headYawSpring = new SecondOrderSpring(4.2, 0.72, 0.18, 0);
  const headPitchSpring = new SecondOrderSpring(4.2, 0.75, 0.1, 0);

  const leftHandSpring = new SecondOrderSpringVec3(6.2, 0.74, 0.2, new THREE.Vector3(-0.255, -0.245, 0.055));
  const rightHandSpring = new SecondOrderSpringVec3(6.2, 0.74, 0.2, new THREE.Vector3(0.255, -0.245, 0.055));

  let stridePhase = 0;
  let lastStepHalfCycle = -1;
  let smoothGait01 = 0;
  let smoothRun01 = 0;
  let smoothSpeedMps = 0;
  let firstPersonActive = false;

  const setFirstPersonMode = (enabled: boolean) => {
    firstPersonActive = enabled;
    neckGroup.visible = !enabled;
    helmetGroup.visible = !enabled;
  };

  const applyArmIK = (
    arm: CharArmRig,
    handTargetInThorax: THREE.Vector3,
    gait01: number,
    run01: number
  ) => {
    const s = arm.side;
    // Scapulohumeral rhythm: clavicle elevates & protracts slightly with arm swing
    const dy = handTargetInThorax.y - arm.shoulderBaseInThorax.y;
    const dz = handTargetInThorax.z - arm.shoulderBaseInThorax.z;
    arm.clavicleGroup.rotation.z = s * clamp((dy + 0.35) * 0.22 + 0.01, -0.14, 0.22);
    arm.clavicleGroup.rotation.y = -s * clamp(dz * 0.28, -0.18, 0.22);

    // Transform hand target from spineThorax space into clavicle local space
    _invClavQ.copy(arm.clavicleGroup.quaternion).invert();
    _handTargetClav
      .copy(handTargetInThorax)
      .sub(arm.clavicleGroup.position)
      .applyQuaternion(_invClavQ);

    // Pure directional elbow pole pointing backward (-Z), slightly down (-Y), and subtly outward (+s*X)
    _elbowPoleClav.set(
      s * (0.09 + run01 * 0.04 + gait01 * 0.01),
      -0.18,
      -0.88
    );

    solveTwoBoneIK(
      arm.upperArmGroup,
      arm.forearmGroup,
      _handTargetClav,
      _elbowPoleClav,
      -1,
      UPPER_ARM_LEN,
      FOREARM_LEN,
      0.16 + run01 * 0.72,
      1.98
    );
    arm.handGroup.rotation.set(0.06 + run01 * 0.1, 0, -s * (0.05 + run01 * 0.06));
  };

  let smoothCrouch01 = 0;
  let smoothAir01 = 0;

  const applyLegIK = (
    leg: CharLegRig,
    footPhase: number,
    strideLen: number,
    liftHeight: number,
    gait01: number,
    run01: number,
    air01: number,
    verticalVelY: number,
    crouch01: number
  ) => {
    const s = leg.side;
    const footPitch = computeStrideFootTarget(
      footPhase,
      strideLen,
      liftHeight,
      run01,
      _footTargetRoot
    );

    // Blend airborne knee-tuck pose during jump so feet rise naturally off the ground
    const airLegStagger = s === 1 ? 0.065 : -0.055;
    const airLift = 0.17 + clamp(verticalVelY * 0.02, -0.05, 0.09) + (s === 1 ? 0.06 : 0);
    const airPitch = clamp(-verticalVelY * 0.055, -0.25, 0.32);

    const appliedPitch = THREE.MathUtils.lerp(footPitch * gait01, airPitch, air01);
    const cosP = Math.cos(appliedPitch);
    const sinP = Math.sin(appliedPitch);
    const lowestBootLocalY = Math.min(
      -ANKLE_HEIGHT * cosP - BOOT_TOE_Z * sinP,
      -ANKLE_HEIGHT * cosP + BOOT_HEEL_BACK_Z * sinP
    );
    const minAnkleY = -lowestBootLocalY + FOOT_SURFACE_CLEARANCE;

    // Root-space ankle position (guaranteed flush on top of asphalt at any foot pitch)
    const stanceWidth = THREE.MathUtils.lerp(0.118, 0.104, gait01) + crouch01 * 0.034;
    _footTargetRoot.x = s * stanceWidth;
    const groundAnkleY = minAnkleY + Math.max(0, _footTargetRoot.y);
    _footTargetRoot.y = THREE.MathUtils.lerp(groundAnkleY, minAnkleY + airLift, air01);
    _footTargetRoot.z = THREE.MathUtils.lerp(_footTargetRoot.z, airLegStagger, air01);

    // Transform desired root-space ankle point into hipsGroup local space
    _invHipsQ.copy(hipsGroup.quaternion).invert();
    _footTargetHip
      .copy(_footTargetRoot)
      .sub(hipsGroup.position)
      .applyQuaternion(_invHipsQ);

    // Knee pole strictly forward (+Z) and slightly outward (wider in crouch)
    _kneePoleHip.set(
      s * (0.13 + crouch01 * 0.055),
      -0.35 + crouch01 * 0.08,
      0.48 + run01 * 0.14 + crouch01 * 0.12
    );

    solveTwoBoneIK(
      leg.thighGroup,
      leg.shinGroup,
      _footTargetHip,
      _kneePoleHip,
      1,
      THIGH_LEN,
      SHIN_LEN,
      0.06,
      2.48
    );

    // Ground-align foot quaternion by canceling cumulative hip * thigh * shin orientation
    _legChainQ
      .copy(hipsGroup.quaternion)
      .multiply(leg.thighGroup.quaternion)
      .multiply(leg.shinGroup.quaternion)
      .invert();
    _desiredFootEuler.set(appliedPitch, s * (0.04 + crouch01 * 0.08), 0, 'YXZ');
    _desiredFootQ.setFromEuler(_desiredFootEuler);
    leg.footGroup.quaternion.copy(_legChainQ).multiply(_desiredFootQ);
  };

  const updateLocomotion = ({
    worldX,
    groundY,
    worldZ,
    headingYaw,
    signedSpeedMps,
    isRunning,
    turnRateRad,
    timeSec,
    dt,
    jumpOffsetY = 0,
    verticalVelY = 0,
    isGrounded = true,
    crouch01 = 0,
    landingImpact01 = 0,
  }: {
    worldX: number;
    groundY: number;
    worldZ: number;
    headingYaw: number;
    signedSpeedMps: number;
    isRunning: boolean;
    turnRateRad: number;
    timeSec: number;
    dt: number;
    jumpOffsetY?: number;
    verticalVelY?: number;
    isGrounded?: boolean;
    crouch01?: number;
    landingImpact01?: number;
  }): { footstepEvent: boolean; isSprintStep: boolean } => {
    rootGroup.position.set(worldX, groundY + jumpOffsetY, worldZ);
    // characterCore already rotates internal +Z rig by Math.PI to face MidnightRiderApp's -Z forward
    rootGroup.rotation.set(0, headingYaw, 0);

    const safeDt = Math.max(0.0001, Math.min(dt, 0.05));
    smoothSpeedMps = THREE.MathUtils.damp(smoothSpeedMps, signedSpeedMps, 11, safeDt);
    smoothCrouch01 = THREE.MathUtils.damp(smoothCrouch01, crouch01, 14, safeDt);
    smoothAir01 = THREE.MathUtils.damp(smoothAir01, isGrounded ? 0 : 1, isGrounded ? 18 : 14, safeDt);

    const absSpd = Math.abs(smoothSpeedMps);
    const targetGait01 = isGrounded ? clamp(absSpd / 1.35, 0, 1) : 0;
    const targetRun01 =
      isGrounded && isRunning && smoothCrouch01 < 0.35 && absSpd > 2.2
        ? clamp((absSpd - 2.1) / 2.6, 0, 1)
        : 0;

    smoothGait01 = THREE.MathUtils.damp(smoothGait01, targetGait01, 10, safeDt);
    smoothRun01 = THREE.MathUtils.damp(smoothRun01, targetRun01, 9, safeDt);

    // Advance stride phase proportional to ground velocity
    const rawStrideLen = THREE.MathUtils.lerp(0.56, 1.12, smoothRun01) * smoothGait01;
    const strideLen = THREE.MathUtils.lerp(rawStrideLen, rawStrideLen * 0.64, smoothCrouch01);
    const liftHeight =
      THREE.MathUtils.lerp(0.105, 0.25, smoothRun01) *
      smoothGait01 *
      (1 - smoothCrouch01 * 0.32);

    let footstepEvent = false;
    if (isGrounded && absSpd > 0.18) {
      const cycleFreq =
        THREE.MathUtils.lerp(1.42, 2.38, smoothRun01) *
        clamp(absSpd / (isRunning ? 4.9 : 1.85), 0.45, 1.28);
      const dirSign = smoothSpeedMps >= 0 ? 1 : -1;
      stridePhase += dirSign * cycleFreq * safeDt;

      // Detect planted foot strikes at phase 0.44 and 0.94
      const shiftedHalf = Math.floor((stridePhase + 0.06) * 2);
      if (shiftedHalf !== lastStepHalfCycle) {
        if (lastStepHalfCycle !== -1) footstepEvent = true;
        lastStepHalfCycle = shiftedHalf;
      }
    } else {
      lastStepHalfCycle = -1;
    }

    const phaseRad = stridePhase * Math.PI * 2;
    const idleWeightShift = (1 - smoothGait01) * (1 - smoothAir01) * Math.sin(timeSec * 1.15);

    // 1. Pelvis bounce (lowest at stride split / double support, highest at mid-stance), crouch drop & landing absorb
    const doubleBounce = -Math.cos(phaseRad * 2);
    const bounceAmp = THREE.MathUtils.lerp(0.018, 0.042, smoothRun01) * smoothGait01 * (1 - smoothCrouch01 * 0.4);
    const crouchDrop = smoothCrouch01 * 0.285;
    const landSquat = landingImpact01 * 0.085;
    const squatOffset = smoothGait01 * 0.02 + smoothRun01 * 0.036 + crouchDrop + landSquat;
    const targetHipsY = HIP_REST_Y - squatOffset + doubleBounce * bounceAmp + smoothAir01 * 0.04;
    const targetHipsX =
      Math.sin(phaseRad) * (0.024 * smoothGait01) + idleWeightShift * 0.014;

    hipsGroup.position.set(
      hipsXSpring.update(safeDt, targetHipsX),
      hipsYSpring.update(safeDt, targetHipsY),
      0
    );
    hipsGroup.rotation.set(
      smoothRun01 * 0.06 + smoothCrouch01 * 0.08,
      -Math.sin(phaseRad) * (0.08 + smoothRun01 * 0.07) * smoothGait01,
      -hipsGroup.position.x * 0.45
    );

    // 2. Spine forward athletic lean + crouch posture + contralateral counter-twist + breathing
    const breathWave = Math.sin(timeSec * (2.3 + smoothRun01 * 2.1));
    torsoBreathingGroup.scale.set(
      1 + breathWave * (0.011 + smoothRun01 * 0.014),
      1 + breathWave * 0.007,
      1 + breathWave * (0.015 + smoothRun01 * 0.018)
    );

    const targetSpinePitch =
      0.02 +
      smoothGait01 * 0.06 +
      smoothRun01 * 0.2 +
      smoothCrouch01 * 0.26 +
      landingImpact01 * 0.14 +
      (smoothSpeedMps < -0.2 ? -0.05 : 0);
    const targetSpineYaw = Math.sin(phaseRad) * (0.11 + smoothRun01 * 0.14) * smoothGait01;
    const targetSpineRoll = clamp(-turnRateRad * 0.055, -0.14, 0.14);

    const spPitch = spinePitchSpring.update(safeDt, targetSpinePitch);
    const spYaw = spineYawSpring.update(safeDt, targetSpineYaw);
    const spRoll = spineRollSpring.update(safeDt, targetSpineRoll);

    spineLumbarGroup.rotation.set(spPitch * 0.48, spYaw * 0.45, spRoll * 0.5);
    spineThoraxGroup.rotation.set(spPitch * 0.52, spYaw * 0.55, spRoll * 0.5);

    // 3. Head Gaze Tracking & Balance Stabilization
    computeHeadLookAngles(turnRateRad, absSpd, timeSec, _headAngles);
    const hYaw = headYawSpring.update(safeDt, _headAngles.yaw - spYaw * 0.65);
    const hPitch = headPitchSpring.update(safeDt, _headAngles.pitch - spPitch * 0.65);
    neckGroup.rotation.set(hPitch, hYaw, -spRoll * 0.55);

    // 4. Legs (Right = legRigs[1] at phase, Left = legRigs[0] at phase + 0.5)
    applyLegIK(
      legRigs[0],
      stridePhase + 0.5,
      strideLen,
      liftHeight,
      smoothGait01,
      smoothRun01,
      smoothAir01,
      verticalVelY,
      smoothCrouch01
    );
    applyLegIK(
      legRigs[1],
      stridePhase,
      strideLen,
      liftHeight,
      smoothGait01,
      smoothRun01,
      smoothAir01,
      verticalVelY,
      smoothCrouch01
    );

    // 5. Contralateral Curved Arm Swing / Natural ~90° Athletic Running Pump / Crouch & Jump Balance
    for (let i = 0; i < armRigs.length; i++) {
      const arm = armRigs[i];
      const s = arm.side;
      const swing = Math.sin(phaseRad + (s === -1 ? 0 : Math.PI));

      const idleY = -0.245 + Math.sin(timeSec * 1.15 + s) * 0.007;
      const walkY = idleY + 0.015 + Math.abs(swing) * 0.04 + Math.max(0, swing) * 0.03;
      const walkZ = 0.055 + swing * 0.22;
      const walkX = s * 0.255;

      const baseY = THREE.MathUtils.lerp(idleY, walkY, smoothGait01);
      const baseZ = THREE.MathUtils.lerp(0.055, walkZ, smoothGait01);
      const baseX = THREE.MathUtils.lerp(s * 0.255, walkX, smoothGait01);

      const runY =
        swing >= 0
          ? THREE.MathUtils.lerp(-0.055, 0.085, swing)
          : THREE.MathUtils.lerp(-0.055, -0.075, -swing);
      const runZ = 0.075 + swing * 0.21;
      const runX = s * (0.225 - Math.max(0, swing) * 0.025 + Math.max(0, -swing) * 0.02);

      let targetY = THREE.MathUtils.lerp(baseY, runY, smoothRun01);
      let targetZ = THREE.MathUtils.lerp(baseZ, runZ, smoothRun01);
      let targetX = THREE.MathUtils.lerp(baseX, runX, smoothRun01);

      // Blend guarded crouch hands slightly forward
      if (smoothCrouch01 > 0.01) {
        targetY = THREE.MathUtils.lerp(targetY, -0.14 + swing * 0.04 * smoothGait01, smoothCrouch01);
        targetZ = THREE.MathUtils.lerp(targetZ, 0.14 + swing * 0.1 * smoothGait01, smoothCrouch01);
        targetX = THREE.MathUtils.lerp(targetX, s * 0.23, smoothCrouch01);
      }

      // Blend jump balance arms outward & forward
      if (smoothAir01 > 0.01) {
        targetY = THREE.MathUtils.lerp(targetY, 0.04 + clamp(verticalVelY * 0.03, -0.06, 0.12), smoothAir01);
        targetZ = THREE.MathUtils.lerp(targetZ, 0.22, smoothAir01);
        targetX = THREE.MathUtils.lerp(targetX, s * 0.31, smoothAir01);
      }

      _handTargetTorso.set(targetX, targetY, targetZ);
      const spring = s === -1 ? leftHandSpring : rightHandSpring;
      const smoothedHand = spring.update(safeDt, _handTargetTorso);
      applyArmIK(arm, smoothedHand, smoothGait01, Math.max(smoothRun01, smoothAir01 * 0.65));
    }

    // Contact shadow stays pinned on the ground surface even while jumping
    shadowMesh.visible = !firstPersonActive;
    shadowMesh.position.y = -jumpOffsetY + 0.007;
    const airScaleShrink = clamp(1 - jumpOffsetY * 0.36, 0.45, 1);
    const sScale = (0.92 + Math.abs(doubleBounce) * 0.06 * smoothGait01 + smoothCrouch01 * 0.08) * airScaleShrink;
    shadowMesh.scale.set(sScale, sScale, 1);
    shadowMat.opacity = clamp(1 - jumpOffsetY * 0.65, 0.25, 1);

    return { footstepEvent, isSprintStep: smoothRun01 > 0.35 };
  };

  // Pose cleanly at idle on construction
  updateLocomotion({
    worldX: 0,
    groundY: 0,
    worldZ: 0,
    headingYaw: 0,
    signedSpeedMps: 0,
    isRunning: false,
    turnRateRad: 0,
    timeSec: 0,
    dt: 0.016,
  });

  return {
    rootGroup,
    setFirstPersonMode,
    updateLocomotion,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
