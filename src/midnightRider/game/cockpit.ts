import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import {
  DashboardStyle,
  MirrorVehicleBlip,
  RideSpeedMode,
  TransmissionMode,
  WeatherPreset,
} from './types';
import {
  LAB_BASE_VEHICLES,
  LabFingerName,
  VehicleHandTuning,
} from './lab/labTypesAndDefaults';

export interface CockpitTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  rideMode: RideSpeedMode;
  transmissionMode: TransmissionMode;
  manualGear: number;
  revLimiterActive: boolean;
  highBeam: boolean;
  weatherPreset: WeatherPreset;
  throttle01: number;
  brake01: number;
  clutch01: number;
  forkDive01: number;
  wheelieAngle: number;
  mirrorBlips: MirrorVehicleBlip[];
  hp: number;
  nitro: number;
  combo: number;
  isAccelerating: boolean;
  isBoosting: boolean;
  isBraking: boolean;
  isOncoming: boolean;
  warnLeft: boolean;
  warnRight: boolean;
  bodyHex: string;
  neonHex: string;
  dashboardStyle: DashboardStyle;
  timeSec: number;
}

export interface CockpitRig {
  cockpitGroup: THREE.Group;
  applyPaint: (bodyHex: string, neonHex: string) => void;
  applyTuning: (tuning: VehicleHandTuning | null) => void;
  updateCockpit: (
    tel: CockpitTelemetry,
    leanAngle: number,
    leanVel: number,
    dt: number
  ) => void;
  dispose: () => void;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;

function rr(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function drawHighBeamIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  active: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const col = active ? '#38bdf8' : 'rgba(148, 163, 184, 0.25)';
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.shadowColor = active ? 'rgba(56, 189, 248, 0.7)' : 'transparent';
  ctx.shadowBlur = active ? 8 : 0;
  ctx.lineWidth = 3;

  // Headlamp D-dome
  ctx.beginPath();
  ctx.moveTo(-2, -13);
  ctx.quadraticCurveTo(18, -13, 18, 0);
  ctx.quadraticCurveTo(18, 13, -2, 13);
  ctx.closePath();
  ctx.stroke();

  // Horizontal high-beam rays
  for (const ry of [-9, -3, 3, 9]) {
    ctx.beginPath();
    ctx.moveTo(-18, ry);
    ctx.lineTo(-6, ry);
    ctx.stroke();
  }
  ctx.restore();
}

export function buildCyberCockpitRig(
  maxAnisotropy: number,
  initialBodyHex: string,
  initialNeonHex: string
): CockpitRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  /* ==========================================================================
     1ST-PERSON HANDLEBAR COCKPIT + ARTICULATED CARBON-KNUCKLE MOTO GLOVES
     + LIVE DYNAMIC OCTAGONAL REAR-VIEW MIRRORS + DUAL DASHBOARDS
     ========================================================================== */
  const cockpitGroup = new THREE.Group();
  const basePos = { x: 0, y: -0.43, z: -0.72 };
  cockpitGroup.position.set(basePos.x, basePos.y, basePos.z);

  const darkFacetMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x06040d,
      roughness: 0.72,
      metalness: 0.34,
      flatShading: true,
    })
  );

  const mechPodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0d091a,
      roughness: 0.52,
      metalness: 0.56,
      flatShading: true,
    })
  );

  const gripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x070510,
      roughness: 0.88,
      metalness: 0.14,
      flatShading: true,
    })
  );

  // Procedural 3K diagonal twill carbon-fiber weave texture for 1st-person armor & knuckle shells
  const carbonWeaveCanvas = document.createElement('canvas');
  carbonWeaveCanvas.width = 64;
  carbonWeaveCanvas.height = 64;
  const cwCtx = carbonWeaveCanvas.getContext('2d');
  if (cwCtx) {
    cwCtx.fillStyle = '#0b0e15';
    cwCtx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const phase = ((x / 8 + y / 8) & 3);
        cwCtx.fillStyle = phase < 2 ? '#293244' : '#121722';
        cwCtx.fillRect(x, y, 7.5, 7.5);
      }
    }
  }
  const carbonWeaveTex = track(new THREE.CanvasTexture(carbonWeaveCanvas));
  carbonWeaveTex.colorSpace = THREE.SRGBColorSpace;
  carbonWeaveTex.wrapS = THREE.RepeatWrapping;
  carbonWeaveTex.wrapT = THREE.RepeatWrapping;
  carbonWeaveTex.repeat.set(5, 5);

  const gloveLeatherMat = track(
    createAdaptivePbrMaterial({
      color: 0x0b0e16,
      roughness: 0.38,
      metalness: 0.18,
      clearcoat: 0.4,
      clearcoatRoughness: 0.22,
    })
  );

  const carbonArmorMat = track(
    createAdaptivePbrMaterial({
      map: carbonWeaveTex,
      color: 0x2b3548,
      roughness: 0.16,
      metalness: 0.56,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );

  const sleeveSuitMat = track(
    createAdaptivePbrMaterial({
      color: 0x0f131c,
      roughness: 0.45,
      metalness: 0.14,
      clearcoat: 0.32,
    })
  );

  const suitCrimsonMat = track(
    createAdaptivePbrMaterial({
      color: 0xe11d48,
      emissive: 0x26040b,
      emissiveIntensity: 0.16,
      roughness: 0.28,
      metalness: 0.22,
      clearcoat: 0.72,
      clearcoatRoughness: 0.1,
    })
  );

  const suitContrastMat = track(
    createAdaptivePbrMaterial({
      color: 0xf8fafc,
      emissive: 0x1e293b,
      emissiveIntensity: 0.14,
      roughness: 0.3,
      metalness: 0.14,
      clearcoat: 0.48,
    })
  );

  const titaniumSliderMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe4f0,
      roughness: 0.14,
      metalness: 0.92,
    })
  );

  const tankGlossMat = track(
    createAdaptivePbrMaterial({
      color: 0x0c0618,
      roughness: 0.22,
      metalness: 0.52,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    })
  );

  const bodyAccentMat = track(
    createAdaptivePbrMaterial({
      color: new THREE.Color(initialBodyHex),
      roughness: 0.3,
      metalness: 0.38,
      clearcoat: 0.68,
    })
  );

  const cyanCrispMat = track(new THREE.MeshBasicMaterial({ color: 0x00f2ff }));
  const primaryNeonMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(initialNeonHex) })
  );
  const leftMirrorWarnMat = track(new THREE.MeshBasicMaterial({ color: 0x120c20 }));
  const rightMirrorWarnMat = track(new THREE.MeshBasicMaterial({ color: 0x120c20 }));

  // 1. High-DPI 1024x640 Dashboard Canvas
  const dashCanvas = document.createElement('canvas');
  dashCanvas.width = 1024;
  dashCanvas.height = 640;
  const dashTexture = track(new THREE.CanvasTexture(dashCanvas));
  dashTexture.colorSpace = THREE.SRGBColorSpace;
  dashTexture.anisotropy = maxAnisotropy;
  dashTexture.generateMipmaps = false;
  dashTexture.minFilter = THREE.LinearFilter;
  dashTexture.magFilter = THREE.LinearFilter;

  const dashGroup = new THREE.Group();
  dashGroup.position.set(0, 0.068, -0.42);
  dashGroup.rotation.x = -0.22;
  cockpitGroup.add(dashGroup);

  const pentShape = new THREE.Shape();
  {
    pentShape.moveTo(-0.275, -0.182);
    pentShape.lineTo(0.275, -0.182);
    pentShape.lineTo(0.305, 0.068);
    pentShape.lineTo(0, 0.198);
    pentShape.lineTo(-0.305, 0.068);
    pentShape.closePath();
  }
  const pentHousingGeo = track(
    new THREE.ExtrudeGeometry(pentShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    })
  );
  const pentHousingMesh = new THREE.Mesh(pentHousingGeo, darkFacetMat);
  pentHousingMesh.position.z = -0.04;
  dashGroup.add(pentHousingMesh);

  const motoBackingShape = new THREE.Shape();
  {
    const bw = 0.62;
    const bh = 0.34;
    const br = 0.048;
    const x = -bw / 2;
    const y = -bh / 2;
    motoBackingShape.moveTo(x + br, y);
    motoBackingShape.lineTo(x + bw - br, y);
    motoBackingShape.quadraticCurveTo(x + bw, y, x + bw, y + br);
    motoBackingShape.lineTo(x + bw, y + bh - br);
    motoBackingShape.quadraticCurveTo(x + bw, y + bh, x + bw - br, y + bh);
    motoBackingShape.lineTo(x + br, y + bh);
    motoBackingShape.quadraticCurveTo(x, y + bh, x, y + bh - br);
    motoBackingShape.lineTo(x, y + br);
    motoBackingShape.quadraticCurveTo(x, y, x + br, y);
  }
  const motoHousingGeo = track(
    new THREE.ExtrudeGeometry(motoBackingShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
    })
  );
  const motoHousingMesh = new THREE.Mesh(motoHousingGeo, darkFacetMat);
  motoHousingMesh.position.z = -0.04;
  motoHousingMesh.visible = false;
  dashGroup.add(motoHousingMesh);

  const screenMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.68, 0.425)),
    track(
      new THREE.MeshBasicMaterial({
        map: dashTexture,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  screenMesh.position.set(0, 0, 0.006);
  dashGroup.add(screenMesh);

  // 2. Twin Lower Corner Riser Brackets & Glowing Cyan Collar Rings
  [-1, 1].forEach((side) => {
    const rx = side * 0.235;
    const collarRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.042, 0.0075, 10, 28)),
      cyanCrispMat
    );
    collarRing.rotation.x = Math.PI / 2 - 0.18;
    collarRing.position.set(rx, -0.105, -0.375);
    cockpitGroup.add(collarRing);

    const collarBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.044, 0.035, 10)),
      darkFacetMat
    );
    collarBase.position.set(rx, -0.112, -0.378);
    cockpitGroup.add(collarBase);

    const riserLower = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.046, 0.11, 0.046)),
      mechPodMat
    );
    riserLower.position.set(rx, -0.055, -0.382);
    riserLower.rotation.z = side * 0.14;
    riserLower.rotation.x = -0.22;
    cockpitGroup.add(riserLower);

    const riserKnuckle = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.058, 0.068, 0.058)),
      darkFacetMat
    );
    riserKnuckle.position.set(side * 0.248, -0.005, -0.392);
    riserKnuckle.rotation.z = side * 0.26;
    riserKnuckle.rotation.y = side * -0.25;
    cockpitGroup.add(riserKnuckle);
  });

  // 3. Live Dynamic Rear-View Mirrors Texture (Left half = Left Mirror, Right half = Right Mirror)
  const mirrorCanvas = document.createElement('canvas');
  mirrorCanvas.width = 512;
  mirrorCanvas.height = 224;
  const mirrorTex = track(new THREE.CanvasTexture(mirrorCanvas));
  mirrorTex.colorSpace = THREE.SRGBColorSpace;
  mirrorTex.anisotropy = maxAnisotropy;
  mirrorTex.generateMipmaps = false;
  mirrorTex.minFilter = THREE.LinearFilter;
  mirrorTex.magFilter = THREE.LinearFilter;

  const mirrorGlassMat = track(
    new THREE.MeshBasicMaterial({
      map: mirrorTex,
    })
  );

  // Octagonal Mirror Housing + Matching Reflective Glass Shape
  const mirrorShape = new THREE.Shape();
  mirrorShape.moveTo(-0.125, -0.018);
  mirrorShape.lineTo(-0.078, -0.072);
  mirrorShape.lineTo(0.068, -0.068);
  mirrorShape.lineTo(0.128, -0.005);
  mirrorShape.lineTo(0.088, 0.068);
  mirrorShape.lineTo(-0.065, 0.066);
  mirrorShape.closePath();

  const mirrorHeadGeo = track(
    new THREE.ExtrudeGeometry(mirrorShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 1,
    })
  );

  const makeMirrorGlassGeo = (isRight: boolean) => {
    const inner = new THREE.Shape();
    inner.moveTo(-0.112, -0.016);
    inner.lineTo(-0.07, -0.062);
    inner.lineTo(0.061, -0.059);
    inner.lineTo(0.114, -0.004);
    inner.lineTo(0.079, 0.059);
    inner.lineTo(-0.058, 0.057);
    inner.closePath();
    const g = new THREE.ShapeGeometry(inner);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i); // -0.114 .. +0.114
      const ly = pos.getY(i); // -0.062 .. +0.062
      const nx = clamp((lx + 0.115) / 0.23, 0, 1);
      const ny = clamp((ly + 0.065) / 0.13, 0, 1);
      // Note: left mirror housing uses scale.x = -1, so flip nx for left so lateral order stays true!
      const uMapped = isRight ? 0.5 + nx * 0.5 : (1 - nx) * 0.5;
      uv.setXY(i, uMapped, ny);
    }
    return track(g);
  };
  const leftMirrorGlassGeo = makeMirrorGlassGeo(false);
  const rightMirrorGlassGeo = makeMirrorGlassGeo(true);

  // 4. Swept Grips, Levers & Sculpted Organic 3D MotoGP Gloved Hands!
  const gripCoreGeo = track(new THREE.CylinderGeometry(0.044, 0.048, 0.34, 16));
  const cRingGeo = track(new THREE.TorusGeometry(0.095, 0.018, 10, 28, Math.PI * 1.28));
  const barLinkGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10));
  const leverGeo = track(new THREE.CapsuleGeometry(0.009, 0.19, 5, 10));
  leverGeo.rotateZ(Math.PI / 2);

  // Sculpted organic hand, carbon knuckle bridge, 2-phalanx finger capsules & tapered forearm
  const palmGeo = track(new THREE.SphereGeometry(0.058, 20, 16));
  palmGeo.scale(1.06, 0.52, 1.08);
  palmGeo.computeVertexNormals();

  const knuckleBridgeGeo = track(new THREE.CapsuleGeometry(0.015, 0.078, 6, 14));
  knuckleBridgeGeo.rotateZ(Math.PI / 2);
  const knuckleDomeGeo = track(new THREE.SphereGeometry(0.013, 12, 10));
  knuckleDomeGeo.scale(0.95, 0.9, 1.18);

  const pipingArchGeo = track(new THREE.CapsuleGeometry(0.006, 0.088, 5, 10));
  pipingArchGeo.rotateZ(Math.PI / 2);

  const fingerProxGeo = track(new THREE.CapsuleGeometry(0.011, 0.036, 6, 12));
  fingerProxGeo.rotateX(Math.PI / 2);
  fingerProxGeo.translate(0, 0, -0.022);

  const fingerDistGeo = track(new THREE.CapsuleGeometry(0.0095, 0.028, 6, 12));
  fingerDistGeo.rotateX(Math.PI / 2);
  fingerDistGeo.translate(0, 0, -0.018);

  const thumbProxGeo = track(new THREE.CapsuleGeometry(0.013, 0.034, 6, 12));
  thumbProxGeo.rotateX(Math.PI / 2);
  const thumbDistGeo = track(new THREE.CapsuleGeometry(0.011, 0.024, 6, 12));
  thumbDistGeo.rotateX(Math.PI / 2);

  const cuffGeo = track(new THREE.CylinderGeometry(0.062, 0.078, 0.19, 18));
  const cuffShieldGeo = track(new THREE.SphereGeometry(0.064, 16, 12));
  cuffShieldGeo.scale(1.05, 0.42, 1.35);
  const ulnaPuckGeo = track(new THREE.SphereGeometry(0.024, 12, 10));
  ulnaPuckGeo.scale(0.68, 0.85, 1.35);

  const forearmGeo = track(new THREE.CylinderGeometry(0.074, 0.098, 0.39, 18));
  const sleeveStripeGeo = track(new THREE.CapsuleGeometry(0.018, 0.3, 6, 12));
  sleeveStripeGeo.scale(0.55, 1.0, 1.15);

  interface MotoFingerRefs {
    pivot: THREE.Group;
    prox: THREE.Mesh;
    dist: THREE.Mesh;
    basePos: [number, number, number];
    baseProxRotX: number;
    baseProxRotY: number;
    baseDistRotX: number;
    baseDistRotY: number;
  }

  interface MotoHandRefs {
    side: -1 | 1;
    handRoot: THREE.Group;
    wristPivot: THREE.Group;
    palmGroup: THREE.Group;
    cuffGroup: THREE.Group;
    forearmGroup: THREE.Group;
    fingers: Record<LabFingerName, MotoFingerRefs>;
    baseRootPos: [number, number, number];
    baseRootRot: [number, number, number];
  }

  const motoHandRefs: Partial<Record<'left' | 'right', MotoHandRefs>> = {};
  let activeTuning: VehicleHandTuning = LAB_BASE_VEHICLES.moto;
  let tuningRootRot: [number, number, number] = [0, 0, 0];

  let leftClutchLever: THREE.Mesh | null = null;
  let rightBrakeLever: THREE.Mesh | null = null;
  let rightWristPivot: THREE.Group | null = null;
  let leftWristPivot: THREE.Group | null = null;
  let rightReachFingers: THREE.Group | null = null;
  let leftReachFingers: THREE.Group | null = null;

  [-1, 1].forEach((sideNum) => {
    const side = sideNum as -1 | 1;
    // Handlebar Grip Tube
    const grip = new THREE.Mesh(gripCoreGeo, gripMat);
    grip.position.set(side * 0.56, -0.155, -0.33);
    grip.rotation.z = side === -1 ? Math.PI / 2 + 0.36 : -Math.PI / 2 - 0.36;
    grip.rotation.y = side * -0.38;
    grip.rotation.x = 0.2;
    cockpitGroup.add(grip);

    // Bold Crisp Cyan C-Ring wrapping inner grip collar
    const cRing = new THREE.Mesh(cRingGeo, cyanCrispMat);
    cRing.position.set(side * 0.455, -0.12, -0.365);
    cRing.rotation.y = side * 0.68;
    cRing.rotation.x = 0.24;
    cRing.rotation.z = side === -1 ? 0.36 : Math.PI - 0.36;
    cockpitGroup.add(cRing);

    // Switchgear Pod
    const switchPod = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.12, 0.102, 0.106)),
      mechPodMat
    );
    switchPod.position.set(side * 0.445, -0.048, -0.415);
    switchPod.rotation.z = side * -0.32;
    switchPod.rotation.y = side * -0.34;
    switchPod.rotation.x = 0.18;
    cockpitGroup.add(switchPod);

    const innerPod = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.085, 0.12, 0.085)),
      darkFacetMat
    );
    innerPod.position.set(side * 0.385, -0.015, -0.425);
    innerPod.rotation.z = side * -0.48;
    innerPod.rotation.y = side * -0.28;
    cockpitGroup.add(innerPod);

    [-0.022, 0.022].forEach((vy) => {
      const rod = new THREE.Mesh(barLinkGeo, darkFacetMat);
      rod.position.set(side * 0.32, -0.032 + vy, -0.408);
      rod.rotation.z = side === -1 ? Math.PI / 2 + 0.24 : -Math.PI / 2 - 0.24;
      rod.rotation.y = side * -0.16;
      cockpitGroup.add(rod);
    });

    // Brake (side = +1) & Clutch (side = -1) Levers
    const lever = new THREE.Mesh(leverGeo, darkFacetMat);
    lever.position.set(side * 0.51, -0.12, -0.465);
    lever.rotation.z = side * -0.28;
    lever.rotation.y = side * 0.18;
    cockpitGroup.add(lever);
    if (side === 1) rightBrakeLever = lever;
    else leftClutchLever = lever;

    // Sculpted Organic 3D MotoGP Gloved Hand & Two-Tone Racing Suit Forearm!
    const handRoot = new THREE.Group();
    const baseRootPos: [number, number, number] = [side * 0.555, -0.145, -0.34];
    const baseRootRot: [number, number, number] = [0.16, side * -0.36, side * -0.34];
    handRoot.position.set(baseRootPos[0], baseRootPos[1], baseRootPos[2]);
    handRoot.rotation.set(baseRootRot[0], baseRootRot[1], baseRootRot[2]);
    cockpitGroup.add(handRoot);

    const wristPivot = new THREE.Group();
    handRoot.add(wristPivot);
    if (side === 1) rightWristPivot = wristPivot;
    else leftWristPivot = wristPivot;

    const palmGroup = new THREE.Group();
    wristPivot.add(palmGroup);

    // Sculpted Black Leather Palm, 4-Dome 3K Carbon/Titanium Knuckle Protector & Crimson-Red Dorsal Arch
    const palm = new THREE.Mesh(palmGeo, gloveLeatherMat);
    palm.position.set(0, 0.026, -0.01);
    const knuckles = new THREE.Mesh(knuckleBridgeGeo, carbonArmorMat);
    knuckles.position.set(0, 0.056, -0.032);
    const accentPiping = new THREE.Mesh(pipingArchGeo, suitCrimsonMat);
    accentPiping.position.set(0, 0.052, 0.022);
    palmGroup.add(palm, knuckles, accentPiping);

    for (let k = 0; k < 4; k++) {
      const kd = new THREE.Mesh(knuckleDomeGeo, titaniumSliderMat);
      kd.position.set((k - 1.5) * 0.024, 0.064, -0.033);
      palmGroup.add(kd);
    }

    // 2-Segment Sculpted Thumb wrapped securely underneath inner side of grip
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-side * 0.052, -0.008, -0.008);
    const thumbProx = new THREE.Mesh(thumbProxGeo, gloveLeatherMat);
    thumbProx.rotation.y = side * 0.46;
    thumbProx.rotation.x = 0.34;
    const thumbDist = new THREE.Mesh(thumbDistGeo, gloveLeatherMat);
    thumbDist.position.set(side * 0.016, -0.016, -0.03);
    thumbDist.rotation.y = side * 0.82;
    thumbDist.rotation.x = 0.52;
    thumbPivot.add(thumbProx, thumbDist);
    palmGroup.add(thumbPivot);

    // Outer 2 Fingers (Ring & Pinky) — 2-phalanx curved capsules wrapped around grip
    const ringPivot = new THREE.Group();
    ringPivot.position.set(side * 0.015, 0.03, -0.05);
    const ringProx = new THREE.Mesh(fingerProxGeo, gloveLeatherMat);
    ringProx.rotation.x = 0.85;
    const ringDist = new THREE.Mesh(fingerDistGeo, gloveLeatherMat);
    ringDist.position.set(0, -0.034, -0.028);
    ringDist.rotation.x = 1.72;
    ringPivot.add(ringProx, ringDist);
    palmGroup.add(ringPivot);

    const pinkyPivot = new THREE.Group();
    pinkyPivot.position.set(side * 0.041, 0.03, -0.05);
    const pinkyProx = new THREE.Mesh(fingerProxGeo, gloveLeatherMat);
    pinkyProx.rotation.x = 0.85;
    const pinkyDist = new THREE.Mesh(fingerDistGeo, gloveLeatherMat);
    pinkyDist.position.set(0, -0.034, -0.028);
    pinkyDist.rotation.x = 1.72;
    pinkyPivot.add(pinkyProx, pinkyDist);
    palmGroup.add(pinkyPivot);

    // Inner 2 Index/Middle Fingers — 2-phalanx sculpted reach over Brake / Clutch Lever!
    const reachGroup = new THREE.Group();
    reachGroup.position.set(-side * 0.022, 0.034, -0.054);
    reachGroup.rotation.x = 0.2;

    const indexPivot = new THREE.Group();
    indexPivot.position.set(-0.013, 0, 0);
    const idxProx = new THREE.Mesh(fingerProxGeo, gloveLeatherMat);
    const idxTrim = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.008, 10, 8)),
      suitContrastMat
    );
    idxTrim.scale.set(1.0, 0.55, 1.45);
    idxTrim.position.set(0, 0.011, -0.024);
    const idxDist = new THREE.Mesh(fingerDistGeo, gloveLeatherMat);
    idxDist.position.set(0, -0.004, -0.044);
    idxDist.rotation.x = 0.38;
    const idxTip = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0075, 10, 8)),
      carbonArmorMat
    );
    idxTip.scale.set(1.0, 0.6, 1.3);
    idxTip.position.set(0, 0.004, -0.068);
    indexPivot.add(idxProx, idxTrim, idxDist, idxTip);

    const middlePivot = new THREE.Group();
    middlePivot.position.set(0.013, 0, 0);
    const midProx = new THREE.Mesh(fingerProxGeo, gloveLeatherMat);
    const midTrim = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.008, 10, 8)),
      suitContrastMat
    );
    midTrim.scale.set(1.0, 0.55, 1.45);
    midTrim.position.set(0, 0.011, -0.024);
    const midDist = new THREE.Mesh(fingerDistGeo, gloveLeatherMat);
    midDist.position.set(0, -0.004, -0.044);
    midDist.rotation.x = 0.38;
    const midTip = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0075, 10, 8)),
      carbonArmorMat
    );
    midTip.scale.set(1.0, 0.6, 1.3);
    midTip.position.set(0, 0.004, -0.068);
    middlePivot.add(midProx, midTrim, midDist, midTip);

    reachGroup.add(indexPivot, middlePivot);
    palmGroup.add(reachGroup);
    if (side === 1) rightReachFingers = reachGroup;
    else leftReachFingers = reachGroup;

    // Flared Crimson-Red Gauntlet Cuff, 3K Carbon Armor Shield, Titanium Ulna Puck, White Strap & Crimson/White Sleeve Stripe!
    const cuffGroup = new THREE.Group();
    const cuff = new THREE.Mesh(cuffGeo, suitCrimsonMat);
    cuff.rotation.x = Math.PI / 2 + 0.14;
    cuff.position.set(side * 0.02, -0.008, 0.125);
    const cuffShield = new THREE.Mesh(cuffShieldGeo, carbonArmorMat);
    cuffShield.rotation.x = 0.14;
    cuffShield.position.set(side * 0.022, 0.036, 0.12);
    const ulnaPuck = new THREE.Mesh(ulnaPuckGeo, titaniumSliderMat);
    ulnaPuck.position.set(side * 0.072, 0.008, 0.115);
    const strap = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.065, 0.0075, 8, 22)),
      suitContrastMat
    );
    strap.position.set(side * 0.012, 0.004, 0.072);
    cuffGroup.add(cuff, cuffShield, ulnaPuck, strap);

    const forearmGroup = new THREE.Group();
    const forearm = new THREE.Mesh(forearmGeo, sleeveSuitMat);
    forearm.rotation.x = Math.PI / 2 + 0.22;
    forearm.rotation.z = -side * 0.14;
    forearm.position.set(side * 0.065, -0.055, 0.34);

    const sleeveCrimson = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.024, 0.29, 6, 12)),
      suitCrimsonMat
    );
    sleeveCrimson.scale.set(0.65, 1.0, 1.15);
    sleeveCrimson.rotation.x = Math.PI / 2 + 0.22;
    sleeveCrimson.rotation.z = -side * 0.14;
    sleeveCrimson.position.set(side * 0.116, -0.018, 0.335);

    const sleeveStripe = new THREE.Mesh(sleeveStripeGeo, suitContrastMat);
    sleeveStripe.rotation.x = Math.PI / 2 + 0.22;
    sleeveStripe.rotation.z = -side * 0.14;
    sleeveStripe.position.set(side * 0.126, -0.002, 0.335);
    forearmGroup.add(forearm, sleeveCrimson, sleeveStripe);

    wristPivot.add(cuffGroup, forearmGroup);

    motoHandRefs[side === -1 ? 'left' : 'right'] = {
      side,
      handRoot,
      wristPivot,
      palmGroup,
      cuffGroup,
      forearmGroup,
      baseRootPos,
      baseRootRot,
      fingers: {
        thumb: {
          pivot: thumbPivot,
          prox: thumbProx,
          dist: thumbDist,
          basePos: [-side * 0.052, -0.008, -0.008],
          baseProxRotX: 0.34,
          baseProxRotY: side * 0.46,
          baseDistRotX: 0.52,
          baseDistRotY: side * 0.82,
        },
        index: {
          pivot: indexPivot,
          prox: idxProx,
          dist: idxDist,
          basePos: [-0.013, 0, 0],
          baseProxRotX: 0,
          baseProxRotY: 0,
          baseDistRotX: 0.38,
          baseDistRotY: 0,
        },
        middle: {
          pivot: middlePivot,
          prox: midProx,
          dist: midDist,
          basePos: [0.013, 0, 0],
          baseProxRotX: 0,
          baseProxRotY: 0,
          baseDistRotX: 0.38,
          baseDistRotY: 0,
        },
        ring: {
          pivot: ringPivot,
          prox: ringProx,
          dist: ringDist,
          basePos: [side * 0.015, 0.03, -0.05],
          baseProxRotX: 0.85,
          baseProxRotY: 0,
          baseDistRotX: 1.72,
          baseDistRotY: 0,
        },
        pinky: {
          pivot: pinkyPivot,
          prox: pinkyProx,
          dist: pinkyDist,
          basePos: [side * 0.041, 0.03, -0.05],
          baseProxRotX: 0.85,
          baseProxRotY: 0,
          baseDistRotX: 1.72,
          baseDistRotY: 0,
        },
      },
    };

    // Angled Mirror Stalk & Octagonal Sport Mirror with Live Rear-View Glass!
    const stalk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.016, 0.02, 0.24, 6)),
      darkFacetMat
    );
    stalk.position.set(side * 0.43, 0.085, -0.465);
    stalk.rotation.z = side * -0.42;
    stalk.rotation.x = -0.14;
    cockpitGroup.add(stalk);

    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.515, 0.185, -0.495);
    mirrorGroup.rotation.y = side * -0.32;
    mirrorGroup.rotation.x = -0.06;
    cockpitGroup.add(mirrorGroup);

    const mirrorHousing = new THREE.Mesh(mirrorHeadGeo, darkFacetMat);
    if (side === -1) mirrorHousing.scale.x = -1;
    mirrorGroup.add(mirrorHousing);

    const glassMesh = new THREE.Mesh(
      side === 1 ? rightMirrorGlassGeo : leftMirrorGlassGeo,
      mirrorGlassMat
    );
    if (side === -1) glassMesh.scale.x = -1;
    glassMesh.position.z = 0.038; // Flush on rider-facing side of mirror housing!
    mirrorGroup.add(glassMesh);

    const blindSpotLed = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.11, 0.009)),
      side === -1 ? leftMirrorWarnMat : rightMirrorWarnMat
    );
    blindSpotLed.position.set(side * 0.515, 0.112, -0.458);
    blindSpotLed.rotation.y = side * -0.32;
    cockpitGroup.add(blindSpotLed);
  });

  // 5. Glossy Central Fuel Tank Ridge
  const tankRidge = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.17, 0.26, 0.46, 18)),
    tankGlossMat
  );
  tankRidge.rotation.x = Math.PI / 2 + 0.18;
  tankRidge.scale.set(1.0, 1.0, 0.42);
  tankRidge.position.set(0, -0.235, -0.31);
  cockpitGroup.add(tankRidge);

  const tankStripeL = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.008, 0.38)),
    bodyAccentMat
  );
  tankStripeL.position.set(-0.145, -0.17, -0.31);
  tankStripeL.rotation.x = 0.18;
  tankStripeL.rotation.y = 0.14;
  cockpitGroup.add(tankStripeL);

  const tankStripeR = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.008, 0.38)),
    bodyAccentMat
  );
  tankStripeR.position.set(0.145, -0.17, -0.31);
  tankStripeR.rotation.x = 0.18;
  tankStripeR.rotation.y = -0.14;
  cockpitGroup.add(tankStripeR);

  // 5b. Sculpted 3D Rider Upper Thighs & 3K Carbon Knee-Slider Cups gripping the Fuel Tank flanks!
  const thighGeo = track(new THREE.CapsuleGeometry(0.082, 0.28, 8, 16));
  const kneeCapGeo = track(new THREE.SphereGeometry(0.074, 16, 12));
  kneeCapGeo.scale(0.96, 1.05, 1.15);
  const kneePuckGeo = track(new THREE.SphereGeometry(0.052, 14, 10));
  kneePuckGeo.scale(0.65, 1.05, 1.32);

  let leftTankLegGroup: THREE.Group | null = null;
  let rightTankLegGroup: THREE.Group | null = null;

  for (const side of [-1, 1]) {
    const legGripGroup = new THREE.Group();
    legGripGroup.position.set(side * 0.248, -0.265, -0.235);
    cockpitGroup.add(legGripGroup);

    const thighMesh = new THREE.Mesh(thighGeo, sleeveSuitMat);
    thighMesh.rotation.set(Math.PI * 0.5 - 0.24, side * -0.18, side * 0.12);
    thighMesh.position.set(side * 0.012, -0.028, 0.095);

    const thighCrimson = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.026, 0.2, 6, 12)),
      suitCrimsonMat
    );
    thighCrimson.scale.set(0.85, 1.0, 1.15);
    thighCrimson.rotation.set(Math.PI * 0.5 - 0.24, side * -0.18, side * 0.12);
    thighCrimson.position.set(side * 0.066, -0.01, 0.09);

    const thighWhiteWelt = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.009, 0.2, 5, 10)),
      suitContrastMat
    );
    thighWhiteWelt.rotation.set(Math.PI * 0.5 - 0.24, side * -0.18, side * 0.12);
    thighWhiteWelt.position.set(side * 0.056, 0.028, 0.09);

    const thighCarbon = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.028, 0.18, 6, 12)),
      carbonArmorMat
    );
    thighCarbon.scale.set(1.15, 1.0, 0.62);
    thighCarbon.rotation.set(Math.PI * 0.5 - 0.24, side * -0.18, side * 0.12);
    thighCarbon.position.set(side * 0.018, 0.046, 0.088);

    const kneeCap = new THREE.Mesh(kneeCapGeo, carbonArmorMat);
    kneeCap.position.set(side * 0.008, 0.008, -0.065);

    const kneeSliderBase = new THREE.Mesh(kneePuckGeo, suitCrimsonMat);
    kneeSliderBase.scale.set(0.75, 1.15, 1.4);
    kneeSliderBase.position.set(side * 0.054, 0.006, -0.058);
    kneeSliderBase.rotation.y = side * -0.22;

    const kneeSlider = new THREE.Mesh(kneePuckGeo, titaniumSliderMat);
    kneeSlider.position.set(side * 0.068, 0.006, -0.058);
    kneeSlider.rotation.y = side * -0.22;

    legGripGroup.add(
      thighMesh,
      thighCrimson,
      thighWhiteWelt,
      thighCarbon,
      kneeCap,
      kneeSliderBase,
      kneeSlider
    );
    if (side === -1) leftTankLegGroup = legGripGroup;
    else rightTankLegGroup = legGripGroup;
  }

  const reflCanvas = document.createElement('canvas');
  reflCanvas.width = 128;
  reflCanvas.height = 128;
  const rctx = reflCanvas.getContext('2d');
  if (rctx) {
    const g1 = rctx.createRadialGradient(38, 86, 2, 38, 86, 28);
    g1.addColorStop(0, 'rgba(0, 240, 255, 0.85)');
    g1.addColorStop(1, 'rgba(0, 240, 255, 0)');
    rctx.fillStyle = g1;
    rctx.fillRect(0, 0, 128, 128);

    const g2 = rctx.createRadialGradient(68, 52, 2, 68, 52, 34);
    g2.addColorStop(0, 'rgba(185, 80, 255, 0.72)');
    g2.addColorStop(1, 'rgba(185, 80, 255, 0)');
    rctx.fillStyle = g2;
    rctx.fillRect(0, 0, 128, 128);

    const g3 = rctx.createRadialGradient(72, 98, 2, 72, 98, 26);
    g3.addColorStop(0, 'rgba(255, 195, 250, 0.85)');
    g3.addColorStop(1, 'rgba(255, 140, 245, 0)');
    rctx.fillStyle = g3;
    rctx.fillRect(0, 0, 128, 128);
  }
  const reflTex = track(new THREE.CanvasTexture(reflCanvas));
  reflTex.colorSpace = THREE.SRGBColorSpace;
  const tankReflPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.28, 0.28)),
    track(
      new THREE.MeshBasicMaterial({
        map: reflTex,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  tankReflPlane.rotation.x = -Math.PI / 2 + 0.24;
  tankReflPlane.position.set(0, -0.142, -0.305);
  cockpitGroup.add(tankReflPlane);

  /* ==========================================================================
     LIVE REAR-VIEW MIRROR RENDERER (Split 512x224: Left Mirror | Right Mirror)
     ========================================================================== */
  let mirrorUpdateAccum = 0;

  const drawRearViewMirrors = (tel: CockpitTelemetry) => {
    const mctx = mirrorCanvas.getContext('2d');
    if (!mctx) return;
    const W = 512;
    const H = 224;
    const halfW = W / 2;

    const isSunset = tel.weatherPreset === 'sunset';
    const isWet = tel.weatherPreset === 'wet' || tel.weatherPreset === 'rain';

    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const x0 = sideIdx * halfW;
      const isRightMirror = sideIdx === 1;
      mctx.save();
      mctx.beginPath();
      mctx.rect(x0, 0, halfW, H);
      mctx.clip();

      // Rear Sky Gradient
      const skyG = mctx.createLinearGradient(0, 0, 0, H * 0.48);
      if (isSunset) {
        skyG.addColorStop(0, '#1f103b');
        skyG.addColorStop(0.55, '#7c2459');
        skyG.addColorStop(1, '#f97316');
      } else {
        skyG.addColorStop(0, '#07091b');
        skyG.addColorStop(0.6, '#151338');
        skyG.addColorStop(1, '#2b1c56');
      }
      mctx.fillStyle = skyG;
      mctx.fillRect(x0, 0, halfW, H * 0.48);

      // Rear Skyline Silhouettes & Glowing Streetlamps
      mctx.fillStyle = '#0c0b1a';
      for (let b = 0; b < 7; b++) {
        const bh = 18 + ((b * 19 + sideIdx * 11) % 34);
        mctx.fillRect(x0 + b * 38, H * 0.48 - bh, 32, bh);
      }

      // Receding Asphalt Behind Bike
      const roadG = mctx.createLinearGradient(0, H * 0.48, 0, H);
      roadG.addColorStop(0, isWet ? '#1f233b' : '#2c2f48');
      roadG.addColorStop(1, isWet ? '#101324' : '#1b1d30');
      mctx.fillStyle = roadG;
      mctx.fillRect(x0, H * 0.48, halfW, H * 0.52);

      // Perspective Lane Lines Behind
      const vpX = x0 + (isRightMirror ? halfW * 0.34 : halfW * 0.66);
      const vpY = H * 0.48;
      mctx.strokeStyle = 'rgba(226, 232, 255, 0.34)';
      mctx.lineWidth = 2;
      for (const spread of [-1.2, -0.45, 0.35, 1.15]) {
        mctx.beginPath();
        mctx.moveTo(vpX, vpY);
        mctx.lineTo(vpX + spread * 145, H);
        mctx.stroke();
      }

      // Render Real Approaching / Following Vehicles Behind the Bike!
      const sorted = tel.mirrorBlips
        .filter((b) => (isRightMirror ? b.relLat > -2.2 : b.relLat < 2.2))
        .sort((a, b) => b.relDistBack - a.relDistBack);

      const strobeBlink = Math.sin(tel.timeSec * 22) > 0;

      for (const blip of sorted) {
        const d = clamp(blip.relDistBack, 3, 110);
        const persp = clamp(18 / (d + 6), 0.11, 0.92);
        // Map lateral offset into mirror horizontal frame
        const localCenterLat = isRightMirror ? 4.2 : -4.2;
        const screenX = vpX + (blip.relLat - localCenterLat) * 26 * persp * 2.1;
        const screenY = vpY + persp * (H * 0.48);
        const cw = (blip.isHeavy ? 88 : 64) * persp;
        const ch = (blip.isHeavy ? 66 : 42) * persp;

        // Vehicle body silhouette
        mctx.fillStyle = blip.bodyHex || '#1e293b';
        rr(mctx, screenX - cw / 2, screenY - ch, cw, ch, 4);
        mctx.fill();

        // Dark windshield
        mctx.fillStyle = '#090d1a';
        mctx.fillRect(screenX - cw * 0.38, screenY - ch * 0.84, cw * 0.76, ch * 0.34);

        // Twin Bright Xenon Headlights (+ wet road reflection streak!)
        const hlR = Math.max(2.5, 8.5 * persp);
        for (const hs of [-0.33, 0.33]) {
          const hx = screenX + cw * hs;
          const hy = screenY - ch * 0.26;
          const hg = mctx.createRadialGradient(hx, hy, 0.5, hx, hy, hlR * 2.4);
          hg.addColorStop(0, '#ffffff');
          hg.addColorStop(0.35, 'rgba(186, 230, 255, 0.85)');
          hg.addColorStop(1, 'rgba(56, 189, 248, 0)');
          mctx.fillStyle = hg;
          mctx.beginPath();
          mctx.arc(hx, hy, hlR * 2.4, 0, TAU);
          mctx.fill();

          if (isWet) {
            mctx.fillStyle = 'rgba(186, 230, 255, 0.25)';
            mctx.fillRect(hx - hlR * 0.5, screenY, hlR, (H - screenY) * 0.75);
          }
        }

        // Emergency Police / Ambulance Roof Strobe
        if (blip.isEmergency) {
          mctx.fillStyle = strobeBlink ? '#ef4444' : '#38bdf8';
          mctx.fillRect(screenX - cw * 0.28, screenY - ch - 4, cw * 0.56, 4.5);
        }
      }

      // Subtle mirror glass rim & blind-spot tint
      const warn = isRightMirror ? tel.warnRight : tel.warnLeft;
      if (warn) {
        mctx.strokeStyle = 'rgba(255, 30, 86, 0.78)';
        mctx.lineWidth = 6;
        mctx.strokeRect(x0 + 3, 3, halfW - 6, H - 6);
      }

      mctx.restore();
    }
    mirrorTex.needsUpdate = true;
  };

  /* ==========================================================================
     HIGH-PRECISION DASHBOARD CANVAS RENDERERS (midnight_shield & moto_neon)
     ========================================================================== */
  let smoothedRpm = 0.22;
  let lastDrawKey = '';
  let lastInstantKey = '';
  let dashUpdateAccum = 0.1;

  const drawMidnightPentagonShield = (
    ctx: CanvasRenderingContext2D,
    tel: CockpitTelemetry,
    gearLabel: string
  ) => {
    const W = dashCanvas.width;
    const H = dashCanvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);

    const pts: Array<[number, number]> = [
      [-398, 268],
      [398, 268],
      [442, -98],
      [0, -288],
      [-442, -98],
    ];

    const tracePent = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };

    const bgGrad = ctx.createRadialGradient(0, 18, 16, 0, 18, 390);
    bgGrad.addColorStop(0, tel.revLimiterActive ? '#420922' : '#220933');
    bgGrad.addColorStop(0.48, '#0c0318');
    bgGrad.addColorStop(1, '#04020a');
    tracePent();
    ctx.fillStyle = bgGrad;
    ctx.fill();

    ctx.lineJoin = 'miter';
    ctx.miterLimit = 6;
    ctx.strokeStyle = tel.revLimiterActive ? '#ff2b4e' : '#00f2ff';
    ctx.lineWidth = 15;
    ctx.shadowColor = tel.revLimiterActive
      ? 'rgba(255, 43, 78, 0.7)'
      : 'rgba(0, 242, 255, 0.55)';
    ctx.shadowBlur = 7;
    tracePent();
    ctx.stroke();

    // High-Beam Indicator Icon (Top-Left inside Pentagon) & Gearbox Tag (Top-Right)
    ctx.shadowBlur = 0;
    drawHighBeamIcon(ctx, -255, -132, 1.35, tel.highBeam);

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "Orbitron", monospace';
    ctx.fillStyle = tel.revLimiterActive
      ? '#ff4d6d'
      : tel.transmissionMode === 'manual'
        ? '#ffcf48'
        : '#38f6ff';
    const transPrefix = tel.transmissionMode === 'manual' ? 'MT' : 'AT';
    ctx.fillText(`${transPrefix} · ${gearLabel}`, 290, -132);

    // Main Speed Numerals
    const isReversing = tel.speedKmh < -0.5;
    const kmhVal = Math.abs(Math.round(tel.speedKmh));
    const kmhStr = String(kmhVal);
    const fontSize = kmhStr.length >= 3 ? 240 : 280;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${fontSize}px "Orbitron", monospace`;

    ctx.shadowColor = 'rgba(255, 45, 228, 0.72)';
    ctx.shadowBlur = 10;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = tel.revLimiterActive ? '#ff2b4e' : '#ff3df2';
    ctx.lineWidth = 8;
    ctx.strokeText(kmhStr, 0, 20);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff8fe';
    ctx.fillText(kmhStr, 0, 20);

    const modeTag = `M${tel.rideMode}`;
    ctx.shadowColor = isReversing
      ? 'rgba(255, 184, 0, 0.55)'
      : tel.rideMode === 4
        ? 'rgba(255, 45, 228, 0.55)'
        : 'rgba(0, 242, 255, 0.45)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = tel.revLimiterActive
      ? '#ff4d6d'
      : isReversing
        ? '#ffcf48'
        : tel.rideMode === 4
          ? '#ff6bf5'
          : '#26f4ff';
    ctx.font = '700 36px "Orbitron", monospace';
    const bottomText = tel.revLimiterActive
      ? 'SHIFT UP! · K M / H'
      : isReversing
        ? 'R · K M / H'
        : `${modeTag} · K M / H`;
    ctx.fillText(bottomText, 0, 198);

    ctx.restore();
  };

  const drawMotoNeonDashboard = (
    ctx: CanvasRenderingContext2D,
    tel: CockpitTelemetry,
    rpmRatio: number,
    gearLabel: string
  ) => {
    const W = dashCanvas.width;
    const H = dashCanvas.height;
    ctx.clearRect(0, 0, W, H);

    const w = 924;
    const h = 496;
    const u = 1.75;

    ctx.save();
    ctx.translate(W / 2, H / 2);

    const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    grad.addColorStop(0, '#130520');
    grad.addColorStop(0.5, '#0a0214');
    grad.addColorStop(1, '#030008');
    ctx.fillStyle = grad;
    ctx.strokeStyle = tel.revLimiterActive ? '#ff2b4e' : '#ff00e5';
    ctx.lineWidth = 5;
    ctx.shadowColor = 'rgba(255, 0, 229, 0.55)';
    ctx.shadowBlur = 9;
    rr(ctx, -w / 2, -h / 2, w, h, h * 0.16);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 6;
    ctx.strokeStyle = '#00f2ff';
    ctx.shadowColor = 'rgba(0, 242, 255, 0.55)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, -h * 0.42);
    ctx.lineTo(w * 0.42, -h * 0.42);
    ctx.stroke();

    ctx.shadowBlur = 0;
    const screenGrad = ctx.createLinearGradient(0, -h * 0.36, 0, h * 0.36);
    screenGrad.addColorStop(0, tel.revLimiterActive ? 'rgba(84,12,32,0.94)' : 'rgba(0,48,72,0.94)');
    screenGrad.addColorStop(0.5, 'rgba(0,26,48,0.90)');
    screenGrad.addColorStop(1, 'rgba(0,16,34,0.95)');
    ctx.fillStyle = screenGrad;
    rr(ctx, -w * 0.44, -h * 0.36, w * 0.88, h * 0.72, h * 0.1);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 242, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.085, -h * 0.29);
    ctx.lineTo(w * 0.085, h * 0.29);
    ctx.stroke();

    const transTag = tel.transmissionMode === 'manual' ? 'MT' : 'AT';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 25px "Orbitron", monospace';
    ctx.fillStyle = tel.revLimiterActive
      ? '#ff4d6d'
      : tel.transmissionMode === 'manual'
        ? '#ffcf48'
        : '#38f6ff';
    ctx.fillText(`M${tel.rideMode} · ${transTag} ${gearLabel}`, -w * 0.4, -h * 0.27);

    // High-Beam Icon in top-right of left LCD pane
    drawHighBeamIcon(ctx, w * 0.02, -h * 0.27, 1.15, tel.highBeam);

    const isReversing = tel.speedKmh < -0.5;
    const kmhText = String(Math.abs(Math.round(tel.speedKmh)));
    const digitSize = kmhText.length >= 3 ? Math.round(h * 0.41) : Math.round(h * 0.47);
    const digitX = -w * 0.18;
    const digitY = h * 0.015;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${digitSize}px "Orbitron", monospace`;
    ctx.shadowColor = 'rgba(0, 242, 255, 0.55)';
    ctx.shadowBlur = 7;
    ctx.strokeStyle = tel.revLimiterActive ? '#ff2b4e' : '#00d8ff';
    ctx.lineWidth = 5;
    ctx.strokeText(kmhText, digitX, digitY);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(kmhText, digitX, digitY);

    ctx.font = `700 ${Math.round(h * 0.105)}px "Orbitron", monospace`;
    ctx.fillStyle = tel.revLimiterActive ? '#ff4d6d' : isReversing ? '#ffcf48' : '#26f4ff';
    ctx.fillText(
      tel.revLimiterActive ? 'LIMITER!' : isReversing ? 'R · KM/H' : 'KM/H',
      digitX,
      h * 0.265
    );

    // Analog Tachometer
    const tx = w * 0.265;
    const ty = -h * 0.005;
    const tr = h * 0.285;

    ctx.fillStyle = 'rgba(0,0,0,0.62)';
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0,242,255,0.55)';
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.arc(tx, ty, tr * 0.92, Math.PI * 0.72, Math.PI * 2.28);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0,242,255,0.9)';
    ctx.lineWidth = 2.2 * u;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.72 + (i / 8) * Math.PI * 1.56;
      const len = i % 2 === 0 ? tr * 0.22 : tr * 0.12;
      ctx.beginPath();
      ctx.moveTo(tx + Math.cos(a) * tr * 0.8, ty + Math.sin(a) * tr * 0.8);
      ctx.lineTo(
        tx + Math.cos(a) * (tr * 0.8 - len),
        ty + Math.sin(a) * (tr * 0.8 - len)
      );
      ctx.stroke();
    }

    ctx.strokeStyle = '#ff2b4e';
    ctx.lineWidth = 3.6 * u;
    ctx.beginPath();
    ctx.arc(
      tx,
      ty,
      tr * 0.92,
      Math.PI * 0.72 + Math.PI * 1.56 * 0.78,
      Math.PI * 2.28
    );
    ctx.stroke();

    const rpm = clamp(rpmRatio, 0, 1);
    const ang = Math.PI * 0.72 + rpm * Math.PI * 1.56;
    ctx.strokeStyle = tel.revLimiterActive ? '#ff2b4e' : '#ff2fd0';
    ctx.shadowColor = 'rgba(255, 47, 208, 0.65)';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3.8 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + Math.cos(ang) * tr * 0.75, ty + Math.sin(ang) * tr * 0.75);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff2fd0';
    ctx.beginPath();
    ctx.arc(tx, ty, tr * 0.105, 0, TAU);
    ctx.fill();

    // Bottom LEDs
    const indY = h * 0.405;
    const lowHpWarn = tel.hp <= 30;
    const inds = [
      { on: tel.isAccelerating || tel.isBoosting, color: '#00ff88', x: -w * 0.3 },
      { on: tel.isBraking, color: '#ff2b4e', x: -w * 0.1 },
      {
        on: tel.highBeam || (lowHpWarn && Math.sin(tel.timeSec * 16) > 0),
        color: lowHpWarn ? '#ff2b4e' : '#38bdf8',
        x: w * 0.1,
      },
      { on: tel.combo > 1.05 || tel.isOncoming || tel.wheelieAngle > 0.05, color: '#ff2fd0', x: w * 0.3 },
    ];

    for (const ind of inds) {
      ctx.shadowBlur = ind.on ? 7 : 0;
      ctx.fillStyle = ind.on ? ind.color : 'rgba(255,255,255,0.14)';
      ctx.shadowColor = ind.color;
      ctx.beginPath();
      ctx.arc(ind.x, indY, h * 0.034, 0, TAU);
      ctx.fill();
    }

    ctx.restore();
  };

  const applyTuning = (tuningInput: VehicleHandTuning | null) => {
    const t = tuningInput ?? LAB_BASE_VEHICLES.moto;
    const base = LAB_BASE_VEHICLES.moto;
    activeTuning = t;

    basePos.x = t.framing.rootPos[0];
    basePos.y = t.framing.rootPos[1];
    basePos.z = t.framing.rootPos[2];
    tuningRootRot = [t.framing.rootRot[0], t.framing.rootRot[1], t.framing.rootRot[2]];
    cockpitGroup.scale.setScalar(t.framing.scale);

    for (const sideKey of ['left', 'right'] as const) {
      const ref = motoHandRefs[sideKey];
      if (!ref) continue;
      const gCfg = sideKey === 'right' ? t.grip.rightHand : t.grip.leftHand;
      const pCfg = sideKey === 'right' ? t.palms.rightPalm : t.palms.leftPalm;
      const fCfg = sideKey === 'right' ? t.fingers.rightFingers : t.fingers.leftFingers;
      const fBase = sideKey === 'right' ? base.fingers.rightFingers : base.fingers.leftFingers;
      const ikCfg = sideKey === 'right' ? t.ik.right : t.ik.left;

      ref.handRoot.position.set(gCfg.position[0], gCfg.position[1], gCfg.position[2]);
      ref.handRoot.rotation.set(gCfg.rotation[0], gCfg.rotation[1], gCfg.rotation[2]);
      const totalScale = gCfg.scaleMultiplier * pCfg.handScaleTotal;
      ref.handRoot.scale.setScalar(totalScale);

      ref.palmGroup.rotation.set(
        pCfg.palmPitchYawRoll[0],
        pCfg.palmPitchYawRoll[1],
        pCfg.palmPitchYawRoll[2]
      );
      ref.palmGroup.scale.set(
        pCfg.palmScaleXYZ[0],
        pCfg.palmScaleXYZ[1],
        pCfg.palmScaleXYZ[2]
      );

      ref.cuffGroup.position.set(
        pCfg.cuffPosOffset[0],
        pCfg.cuffPosOffset[1],
        pCfg.cuffPosOffset[2] + (ikCfg.cuffOffsetZ - 0.125)
      );
      ref.forearmGroup.scale.set(ikCfg.sleeveScale, ikCfg.sleeveScale, ikCfg.foreLen / 0.39);
      ref.forearmGroup.position.set(
        ikCfg.wristOffset[0] - ref.side * 0.012,
        ikCfg.wristOffset[1] - 0.004,
        ikCfg.wristOffset[2] - 0.072
      );

      for (const fname of ['thumb', 'index', 'middle', 'ring', 'pinky'] as LabFingerName[]) {
        const fr = ref.fingers[fname];
        const fc = fCfg[fname];
        const fb = fBase[fname];
        const curlBias = pCfg.curlBias;

        fr.pivot.position.set(
          fr.basePos[0] + (fc.mcpPos[0] - fb.mcpPos[0]),
          fr.basePos[1] + (fc.mcpPos[1] - fb.mcpPos[1]),
          fr.basePos[2] + (fc.mcpPos[2] - fb.mcpPos[2])
        );
        fr.pivot.rotation.set(0, fc.yaw - fb.yaw, fc.roll - fb.roll);
        fr.prox.rotation.x = fr.baseProxRotX + (fc.c1_MCP - fb.c1_MCP) + curlBias * 0.5;
        fr.dist.rotation.x = fr.baseDistRotX + (fc.c2_PIP_or_IP - fb.c2_PIP_or_IP) + curlBias * 0.6;
        const lenScale = fc.phalanxLengths.proximal / Math.max(0.005, fb.phalanxLengths.proximal);
        const thick = fc.thicknessScale;
        fr.prox.scale.set(thick, lenScale, thick);
        const distLenScale = fc.phalanxLengths.distal / Math.max(0.005, fb.phalanxLengths.distal);
        fr.dist.scale.set(thick, distLenScale, thick);
      }
    }
  };

  return {
    cockpitGroup,
    applyPaint: (bodyHex: string, neonHex: string) => {
      bodyAccentMat.color.set(bodyHex);
      primaryNeonMat.color.set(neonHex);
      lastDrawKey = '';
    },
    applyTuning,
    updateCockpit: (
      tel: CockpitTelemetry,
      leanAngle: number,
      leanVel: number,
      dt: number
    ) => {
      const isMotoNeon = tel.dashboardStyle === 'moto_neon';
      motoHousingMesh.visible = isMotoNeon;
      pentHousingMesh.visible = !isMotoNeon;

      const spd = Math.max(0, tel.speedKmh);
      const gearPoints = [0, 48, 92, 138, 185, 235, 305];
      let gIdx = 0;
      if (tel.transmissionMode === 'manual') {
        gIdx = clamp(tel.manualGear - 1, 0, 5);
      } else {
        while (gIdx < gearPoints.length - 2 && spd > gearPoints[gIdx + 1]) {
          gIdx++;
        }
      }

      const gearLabel =
        tel.speedKmh < -0.5 ? 'R' : spd < 1.0 && tel.transmissionMode === 'auto' ? 'N' : String(gIdx + 1);

      let targetRpm: number;
      if (spd < 1.0 && Math.abs(tel.speedKmh) < 1.0) {
        targetRpm = 0.11 + tel.throttle01 * 0.35;
      } else if (tel.revLimiterActive) {
        targetRpm = 0.95 + Math.sin(tel.timeSec * 65) * 0.04;
      } else if (tel.isBoosting) {
        targetRpm = 0.86 + 0.12 * Math.min(1, spd / Math.max(250, tel.maxSpeedKmh));
      } else {
        const gLow = gearPoints[gIdx];
        const gHigh = gearPoints[gIdx + 1];
        const inGear = clamp((spd - gLow * 0.72) / Math.max(1, gHigh - gLow * 0.72), 0, 1.04);
        const gearFloor = gIdx === 0 ? 0.14 : 0.34 + gIdx * 0.04;
        const gearCeil = Math.min(0.96, 0.82 + gIdx * 0.025);
        targetRpm =
          gearFloor +
          inGear * (gearCeil - gearFloor) +
          (tel.isAccelerating ? 0.035 : 0);
      }
      smoothedRpm = THREE.MathUtils.damp(smoothedRpm, clamp(targetRpm, 0.08, 0.995), 11, dt);

      const rpmQuant = Math.round((smoothedRpm * 100) / 3) * 3;
      const spdQuant = Math.round(tel.speedKmh);
      const lowHpBlink = tel.hp <= 30 ? (Math.sin(tel.timeSec * 16) > 0 ? 1 : 0) : 2;
      const instantKey = `${tel.dashboardStyle}|${tel.rideMode}|${tel.transmissionMode}|${gearLabel}|${tel.highBeam ? 1 : 0}|${tel.revLimiterActive ? 1 : 0}|${spdQuant}|${tel.isBoosting ? 1 : 0}|${tel.isBraking ? 1 : 0}|${lowHpBlink}|${tel.combo > 1.05 || tel.isOncoming ? 1 : 0}`;
      const drawKey = `${instantKey}|${rpmQuant}|${tel.isAccelerating ? 1 : 0}`;

      dashUpdateAccum += dt;
      if (drawKey !== lastDrawKey && (instantKey !== lastInstantKey || dashUpdateAccum >= 0.05)) {
        lastInstantKey = instantKey;
        lastDrawKey = drawKey;
        dashUpdateAccum = 0;
        const ctx = dashCanvas.getContext('2d');
        if (ctx) {
          if (isMotoNeon) {
            drawMotoNeonDashboard(ctx, tel, smoothedRpm, gearLabel);
          } else {
            drawMidnightPentagonShield(ctx, tel, gearLabel);
          }
          dashTexture.needsUpdate = true;
        }
      }

      // Live Rear-View Mirrors (~14Hz refresh)
      mirrorUpdateAccum += dt;
      if (mirrorUpdateAccum >= 0.07) {
        mirrorUpdateAccum = 0;
        drawRearViewMirrors(tel);
      }

      // Handlebar Dynamics: Lean Roll + Telescopic Fork Dive + Wheelie Lift!
      const speedNorm = Math.min(1.3, Math.abs(tel.speedKmh) / 240);
      const vibFreq = tel.timeSec * (24 + speedNorm * 20);
      const roadFloatY = Math.sin(vibFreq) * activeTuning.anim.vibAmp * speedNorm;

      cockpitGroup.rotation.z =
        tuningRootRot[2] + leanAngle * activeTuning.anim.leanRollScale + leanVel * 0.015;
      cockpitGroup.rotation.y = tuningRootRot[1] + leanAngle * 0.14;
      cockpitGroup.rotation.x = THREE.MathUtils.damp(
        cockpitGroup.rotation.x,
        tuningRootRot[0] +
          tel.wheelieAngle * 0.32 -
          (tel.isBoosting ? 0.024 : 0) +
          tel.forkDive01 * 0.055,
        10,
        dt
      );
      cockpitGroup.position.x = basePos.x - leanAngle * 0.062;
      cockpitGroup.position.y =
        basePos.y +
        roadFloatY -
        Math.abs(leanAngle) * 0.016 -
        tel.forkDive01 * 0.028 +
        tel.wheelieAngle * 0.045;
      cockpitGroup.position.z = basePos.z;

      // Articulated 3D Gloved Hands: Right Throttle Twist, Right Brake Squeeze, Left Clutch Pull & Cornering Flex!
      const wristBreath = Math.sin(tel.timeSec * 2.4) * activeTuning.anim.wristBreathAmp;
      if (rightWristPivot) {
        rightWristPivot.rotation.x = THREE.MathUtils.damp(
          rightWristPivot.rotation.x,
          tel.throttle01 * activeTuning.anim.throttleTwistRad -
            tel.brake01 * 0.09 +
            wristBreath,
          14,
          dt
        );
        rightWristPivot.rotation.z = THREE.MathUtils.damp(
          rightWristPivot.rotation.z,
          -leanAngle * 0.1,
          12,
          dt
        );
      }
      if (rightReachFingers) {
        rightReachFingers.rotation.x = THREE.MathUtils.damp(
          rightReachFingers.rotation.x,
          0.18 + tel.brake01 * activeTuning.anim.brakePullRad,
          16,
          dt
        );
      }
      if (rightBrakeLever) {
        rightBrakeLever.rotation.y = THREE.MathUtils.damp(
          rightBrakeLever.rotation.y,
          0.18 + tel.brake01 * 0.22,
          16,
          dt
        );
      }
      if (leftWristPivot) {
        leftWristPivot.rotation.x = THREE.MathUtils.damp(
          leftWristPivot.rotation.x,
          -tel.clutch01 * 0.12 + wristBreath,
          16,
          dt
        );
        leftWristPivot.rotation.z = THREE.MathUtils.damp(
          leftWristPivot.rotation.z,
          -leanAngle * 0.1,
          12,
          dt
        );
      }
      if (leftReachFingers) {
        leftReachFingers.rotation.x = THREE.MathUtils.damp(
          leftReachFingers.rotation.x,
          0.18 + tel.clutch01 * activeTuning.anim.brakePullRad,
          18,
          dt
        );
      }
      if (leftClutchLever) {
        leftClutchLever.rotation.y = THREE.MathUtils.damp(
          leftClutchLever.rotation.y,
          -0.18 - tel.clutch01 * 0.22,
          18,
          dt
        );
      }

      // MotoGP Knee-Out Shift on Fuel Tank Flanks in 1st-Person View
      if (leftTankLegGroup) {
        const leftOpen = Math.max(0, leanAngle) * 0.095;
        leftTankLegGroup.position.x = THREE.MathUtils.damp(
          leftTankLegGroup.position.x,
          -0.248 - leftOpen,
          12,
          dt
        );
        leftTankLegGroup.rotation.z = THREE.MathUtils.damp(
          leftTankLegGroup.rotation.z,
          leftOpen * 2.2,
          12,
          dt
        );
      }
      if (rightTankLegGroup) {
        const rightOpen = Math.max(0, -leanAngle) * 0.095;
        rightTankLegGroup.position.x = THREE.MathUtils.damp(
          rightTankLegGroup.position.x,
          0.248 + rightOpen,
          12,
          dt
        );
        rightTankLegGroup.rotation.z = THREE.MathUtils.damp(
          rightTankLegGroup.rotation.z,
          -rightOpen * 2.2,
          12,
          dt
        );
      }

      const blink = Math.sin(tel.timeSec * 18) > 0;
      leftMirrorWarnMat.color.setHex(
        tel.warnLeft ? (blink ? 0xff1e56 : 0x55081c) : 0x120c20
      );
      rightMirrorWarnMat.color.setHex(
        tel.warnRight ? (blink ? 0xff1e56 : 0x55081c) : 0x120c20
      );
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
