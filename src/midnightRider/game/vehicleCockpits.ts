import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import {
  DashboardStyle,
  MirrorVehicleBlip,
  WeatherPreset,
} from './types';
import { TaxiTierId } from './professions/types';
import {
  ForearmIKConfig,
  LAB_BASE_VEHICLES,
  LabFingerName,
  LabVehicleId,
  VehicleHandTuning,
} from './lab/labTypesAndDefaults';

export type CockpitVehicleKind =
  | 'car'
  | 'taxi'
  | 'marshrutka'
  | 'quad'
  | 'moped'
  | 'escooter'
  | 'skateboard';

export interface VehicleCockpitTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  steerFiltered: number;
  leanAngle: number;
  throttle01: number;
  brake01: number;
  isBoosting: boolean;
  highBeam: boolean;
  weatherPreset: WeatherPreset;
  timeSec: number;
  bodyHex: string;
  neonHex: string;
  warnLeft: boolean;
  warnRight: boolean;
  mirrorBlips: MirrorVehicleBlip[];
  fuelFraction: number;
  isFuelEmpty: boolean;
  oncomingFlag: boolean;
  hp: number;
  nitro: number;
  dashboardStyle: DashboardStyle;
  carTitle?: string;
  carGear?: number;
  carConditionPct?: number;
  taxiTier?: TaxiTierId;
  taxiPhase?: string;
  taxiFareUsd?: number;
  taxiRemainingSec?: number;
  taxiClientName?: string;
  taxiDoorOpen?: boolean;
  taxiDistanceM?: number;
  marshRouteNum?: string;
  marshRouteTitle?: string;
  marshPassengers?: number;
  marshCapacity?: number;
  marshDoorOpen?: boolean;
  marshStopLabel?: string;
  marshScheduleDeltaSec?: number;
  marshIsBoarding?: boolean;
  marshBoardedDone?: number;
  marshBoardTotal?: number;
  marshAlightingDone?: number;
  marshAlightingTotal?: number;
  marshBoardingPct?: number;
  marshWaitingAtStop?: number;
  mobTitle?: string;
  skateOlliePitch?: number;
  skateFlipRoll?: number;
  skateSpinYaw?: number;
  skateGrinding?: boolean;
  skateGrab01?: number;
  skateTrickName?: string;
  skateComboScore?: number;
}

export interface VehicleCockpitManager {
  cockpitGroup: THREE.Group;
  setVisible: (kind: CockpitVehicleKind | null) => void;
  applyTuning: (kind: CockpitVehicleKind, tuning: VehicleHandTuning | null) => void;
  applyAllTuning: (map: Partial<Record<LabVehicleId, VehicleHandTuning>>) => void;
  update: (kind: CockpitVehicleKind, tel: VehicleCockpitTelemetry, dt: number) => void;
  dispose: () => void;
}

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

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
  const col = active ? '#38bdf8' : 'rgba(148, 163, 184, 0.28)';
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-2, -12);
  ctx.quadraticCurveTo(16, -12, 16, 0);
  ctx.quadraticCurveTo(16, 12, -2, 12);
  ctx.closePath();
  ctx.stroke();
  for (const ry of [-8, -2.6, 2.6, 8]) {
    ctx.beginPath();
    ctx.moveTo(-16, ry);
    ctx.lineTo(-5, ry);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFuelIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  low: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const col = low ? '#f43f5e' : '#94a3b8';
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-7, -10, 12, 20);
  ctx.fillRect(-5, -8, 8, 6);
  ctx.beginPath();
  ctx.moveTo(5, -4);
  ctx.lineTo(9, -4);
  ctx.lineTo(9, 7);
  ctx.arcTo(9, 10, 6, 10, 3);
  ctx.stroke();
  ctx.restore();
}

interface BuiltInterior {
  group: THREE.Group;
  update: (tel: VehicleCockpitTelemetry, dt: number) => void;
  applyTuning?: (tuning: VehicleHandTuning | null) => void;
}

export function buildVehicleCockpitManager(maxAnisotropy: number): VehicleCockpitManager {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const cockpitGroup = new THREE.Group();
  cockpitGroup.visible = false;

  // Soft interior cabin light (toggled on only for enclosed cabs)
  const cabinLight = new THREE.PointLight(0xdbeafe, 0.9, 2.4, 1.4);
  cabinLight.position.set(0.05, 0.22, -0.28);
  cabinLight.visible = false;
  cockpitGroup.add(cabinLight);

  /* ========================================================================
     SHARED HIGH-CRAFT MATERIALS & PROCEDURAL TEXTURES
     ======================================================================== */
  const leatherCanvas = document.createElement('canvas');
  leatherCanvas.width = 64;
  leatherCanvas.height = 64;
  const lCtx = leatherCanvas.getContext('2d');
  if (lCtx) {
    lCtx.fillStyle = '#111622';
    lCtx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 4) {
      for (let x = 0; x < 64; x += 4) {
        lCtx.fillStyle = ((x + y) & 4) === 0 ? '#181e2c' : '#0d121c';
        lCtx.fillRect(x, y, 2, 2);
      }
    }
  }
  const leatherTex = track(new THREE.CanvasTexture(leatherCanvas));
  leatherTex.colorSpace = THREE.SRGBColorSpace;
  leatherTex.wrapS = THREE.RepeatWrapping;
  leatherTex.wrapT = THREE.RepeatWrapping;
  leatherTex.repeat.set(8, 8);

  const gripTapeCanvas = document.createElement('canvas');
  gripTapeCanvas.width = 128;
  gripTapeCanvas.height = 128;
  const gCtx = gripTapeCanvas.getContext('2d');
  if (gCtx) {
    gCtx.fillStyle = '#101218';
    gCtx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 650; i++) {
      const gx = (i * 73) % 128;
      const gy = (i * 137) % 128;
      gCtx.fillStyle = i % 3 === 0 ? '#272b38' : '#181b24';
      gCtx.fillRect(gx, gy, 1.6, 1.6);
    }
  }
  const gripTapeTex = track(new THREE.CanvasTexture(gripTapeCanvas));
  gripTapeTex.colorSpace = THREE.SRGBColorSpace;
  gripTapeTex.wrapS = THREE.RepeatWrapping;
  gripTapeTex.wrapT = THREE.RepeatWrapping;
  gripTapeTex.repeat.set(3, 5);

  const dashLeatherMat = track(
    createAdaptivePbrMaterial({
      map: leatherTex,
      color: 0x161b26,
      roughness: 0.68,
      metalness: 0.14,
      clearcoat: 0.16,
      clearcoatRoughness: 0.42,
    })
  );

  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f18,
      roughness: 0.64,
      metalness: 0.28,
    })
  );

  const pillarFabricMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2433,
      roughness: 0.86,
      metalness: 0.08,
    })
  );

  const commercialPlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262d3d,
      roughness: 0.72,
      metalness: 0.16,
    })
  );

  const brushedAlloyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb8c4d6,
      roughness: 0.28,
      metalness: 0.84,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.94,
    })
  );

  const rubberGripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x090b12,
      roughness: 0.9,
      metalness: 0.08,
    })
  );

  const gloveLeatherMat = track(
    createAdaptivePbrMaterial({
      color: 0x141824,
      roughness: 0.42,
      metalness: 0.16,
      clearcoat: 0.34,
      clearcoatRoughness: 0.25,
    })
  );

  const gloveArmorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x293246,
      roughness: 0.28,
      metalness: 0.52,
    })
  );

  const sleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x131926,
      roughness: 0.65,
      metalness: 0.12,
    })
  );

  const bodyPaintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.24,
      metalness: 0.48,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
    })
  );

  const neonTrimMat = track(new THREE.MeshBasicMaterial({ color: 0x00f2ff }));
  const warnLeftMat = track(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
  const warnRightMat = track(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
  const brakeRedAccentMat = track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.34, metalness: 0.55 }));

  const createCanvasTex = (w: number, h: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const tex = track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return { canvas, tex, ctx: canvas.getContext('2d')! };
  };

  // Shared soft, rounded anatomical glove & dark tailored sleeve geometries
  const handPalmGeo = track(new THREE.SphereGeometry(0.029, 18, 14));
  handPalmGeo.scale(0.86, 0.44, 1.12);
  handPalmGeo.computeVertexNormals();

  // Soft curved wrap pad for wheel rims (hugs torus smoothly without spiky joints)
  const wheelPalmSoftGeo = track(new THREE.SphereGeometry(0.025, 18, 14));
  wheelPalmSoftGeo.scale(0.72, 0.56, 1.18);
  wheelPalmSoftGeo.computeVertexNormals();

  const wheelFingerArchGeo = track(new THREE.TorusGeometry(0.0172, 0.0108, 12, 18, Math.PI * 1.12));
  const wheelThumbSoftGeo = track(new THREE.CapsuleGeometry(0.0082, 0.022, 8, 12));

  const handBarKnuckleGeo = track(new THREE.CapsuleGeometry(0.0078, 0.042, 6, 12));
  handBarKnuckleGeo.rotateZ(Math.PI / 2);

  const handFingerProxGeo = track(new THREE.CapsuleGeometry(0.0066, 0.021, 6, 10));
  handFingerProxGeo.rotateX(Math.PI / 2);
  handFingerProxGeo.translate(0, 0, -0.012);

  const handFingerDistGeo = track(new THREE.CapsuleGeometry(0.0056, 0.017, 6, 10));
  handFingerDistGeo.rotateX(Math.PI / 2);
  handFingerDistGeo.translate(0, 0, -0.01);

  const handThumbProxGeo = track(new THREE.CapsuleGeometry(0.0074, 0.019, 6, 10));
  handThumbProxGeo.rotateX(Math.PI / 2);
  const handThumbDistGeo = track(new THREE.CapsuleGeometry(0.0062, 0.014, 6, 10));
  handThumbDistGeo.rotateX(Math.PI / 2);

  const handCuffGeo = track(new THREE.CylinderGeometry(0.024, 0.03, 0.095, 18));
  const handWristBlendGeo = track(new THREE.SphereGeometry(0.0245, 14, 10));
  handWristBlendGeo.scale(0.92, 0.72, 1.1);
  const handStrapGeo = track(new THREE.TorusGeometry(0.0265, 0.0028, 8, 20));

  const handForearmGeo = track(new THREE.CylinderGeometry(0.03, 0.04, 0.27, 18));
  const handSleeveStripeGeo = track(new THREE.CapsuleGeometry(0.0052, 0.2, 6, 10));
  handSleeveStripeGeo.scale(0.5, 1.0, 1.0);

  // Shared unit-length (+Y) 2-bone IK arm geometries for articulated elbow bending on steering wheels
  const ikUpperArmGeo = track(new THREE.CylinderGeometry(0.0355, 0.0445, 1.0, 18));
  const ikForearmGeo = track(new THREE.CylinderGeometry(0.0265, 0.035, 1.0, 18));
  const ikElbowGeo = track(new THREE.SphereGeometry(0.0355, 16, 12));
  const ikCuffGeo = track(new THREE.CylinderGeometry(0.0235, 0.0295, 0.078, 18));
  const ikStrapGeo = track(new THREE.TorusGeometry(0.0258, 0.0024, 8, 20));
  ikStrapGeo.rotateX(Math.PI / 2);
  const ikStripeGeo = track(new THREE.CylinderGeometry(0.0036, 0.0044, 0.88, 8));

  const _ikUp = new THREE.Vector3(0, 1, 0);
  const _ikShoulder = new THREE.Vector3();
  const _ikWrist = new THREE.Vector3();
  const _ikDelta = new THREE.Vector3();
  const _ikDir = new THREE.Vector3();
  const _ikPole = new THREE.Vector3();
  const _ikPerp = new THREE.Vector3();
  const _ikMid = new THREE.Vector3();
  const _ikElbow = new THREE.Vector3();
  const _ikSegDir = new THREE.Vector3();
  const _ikQuat = new THREE.Quaternion();
  const _ikSideAxis = new THREE.Vector3();

  const darkTailoredSleeveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10141e,
      roughness: 0.78,
      metalness: 0.08,
    })
  );

  const subtleStitchMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x333c4f,
      roughness: 0.52,
      metalness: 0.28,
    })
  );

  interface WheelArmRigOpts {
    shoulderX: number;
    shoulderY: number;
    shoulderZ: number;
    upperLen: number;
    foreLen: number;
    poleX: number;
    poleY: number;
    poleZ: number;
    bendShift?: number;
    wristOffsetX?: number;
    wristOffsetY?: number;
    wristOffsetZ?: number;
  }

  interface LabFingerCtrl {
    pivot: THREE.Group;
    basePos: [number, number, number];
    baseRot: [number, number, number];
  }
  interface LabHandCtrl {
    side: -1 | 1;
    gripWrap: THREE.Group;
    baseGripRot: [number, number, number];
    cuffGroup?: THREE.Group;
    forearmGroup?: THREE.Group;
    baseWristOffset?: [number, number, number];
    fingers: Record<LabFingerName, LabFingerCtrl>;
  }

  // Analytical 2-bone IK driver arm rig: keeps shoulders anchored, bends naturally at rounded elbows,
  // and keeps glove cuffs seamlessly aligned with the live forearm vector at any wheel angle.
  const createWheelArmRig = (
    parentGroup: THREE.Group,
    wheelPivot: THREE.Group,
    handL: THREE.Group,
    handR: THREE.Group,
    opts: WheelArmRigOpts
  ) => {
    const armRoot = new THREE.Group();
    parentGroup.add(armRoot);

    const buildSide = (side: -1 | 1, hand: THREE.Group) => {
      const upperMesh = new THREE.Mesh(ikUpperArmGeo, darkTailoredSleeveMat);
      const upperStripe = new THREE.Mesh(ikStripeGeo, subtleStitchMat);
      const elbowMesh = new THREE.Mesh(ikElbowGeo, darkTailoredSleeveMat);
      const foreMesh = new THREE.Mesh(ikForearmGeo, darkTailoredSleeveMat);
      const foreStripe = new THREE.Mesh(ikStripeGeo, subtleStitchMat);
      const cuffMesh = new THREE.Mesh(ikCuffGeo, gloveLeatherMat);
      const strapMesh = new THREE.Mesh(ikStrapGeo, subtleStitchMat);

      let shoulderX = side * opts.shoulderX;
      let shoulderY = opts.shoulderY;
      let shoulderZ = opts.shoulderZ;
      let upperLen = opts.upperLen;
      let foreLen = opts.foreLen;
      let poleX = side * opts.poleX;
      let poleY = opts.poleY;
      let poleZ = opts.poleZ;
      let bendShift = opts.bendShift ?? 0.85;
      let cuffOffsetZ = -0.036;
      let sleeveScale = 1;

      const wristLocal = new THREE.Vector3(
        side * (opts.wristOffsetX ?? 0.004),
        opts.wristOffsetY ?? 0.001,
        opts.wristOffsetZ ?? 0.022
      );

      armRoot.add(
        upperMesh,
        upperStripe,
        elbowMesh,
        foreMesh,
        foreStripe,
        cuffMesh,
        strapMesh
      );

      // Compute rest wrist height once so the raised arm smoothly bends outward at the elbow when steering
      wheelPivot.updateMatrix();
      hand.updateMatrix();
      _ikWrist.copy(wristLocal).applyMatrix4(hand.matrix).applyMatrix4(wheelPivot.matrix);
      const restWristY = _ikWrist.y;

      return {
        setIK: (cfg: ForearmIKConfig) => {
          shoulderX = cfg.shoulderLocal[0];
          shoulderY = cfg.shoulderLocal[1];
          shoulderZ = cfg.shoulderLocal[2];
          upperLen = cfg.upperLen;
          foreLen = cfg.foreLen;
          poleX = cfg.poleDir[0];
          poleY = cfg.poleDir[1];
          poleZ = cfg.poleDir[2];
          bendShift = cfg.bendShift;
          wristLocal.set(cfg.wristOffset[0], cfg.wristOffset[1], cfg.wristOffset[2]);
          cuffOffsetZ = cfg.cuffOffsetZ;
          sleeveScale = cfg.sleeveScale;
        },
        update: () => {
          const minReach = Math.abs(upperLen - foreLen) + 0.035;
          const maxReach = upperLen + foreLen - 0.008;

          _ikShoulder.set(shoulderX, shoulderY, shoulderZ);
          _ikWrist.copy(wristLocal).applyMatrix4(hand.matrix).applyMatrix4(wheelPivot.matrix);

          _ikDelta.subVectors(_ikWrist, _ikShoulder);
          const rawDist = _ikDelta.length();
          if (rawDist < 1e-4) return;

          _ikDir.copy(_ikDelta).divideScalar(rawDist);
          const d = clamp(rawDist, minReach, maxReach);

          // Law of cosines for exact elbow bend distance along shoulder->wrist & perpendicular lift
          const a = (upperLen * upperLen - foreLen * foreLen + d * d) / (2 * d);
          const hSq = Math.max(0.0001, upperLen * upperLen - a * a);
          const h = Math.sqrt(hSq);

          // Natural outward elbow bend when the arm lifts across the wheel during a turn
          const liftBias = clamp((_ikWrist.y - restWristY) / 0.14, 0, 1);
          const poleXEff = poleX + side * liftBias * bendShift;
          _ikPole.set(poleXEff, poleY + liftBias * 0.55, poleZ);
          _ikPerp.copy(_ikPole).addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
          if (_ikPerp.lengthSq() < 1e-5) {
            _ikPerp.set(side, 0, 0).addScaledVector(_ikDir, -side * _ikDir.x);
          }
          _ikPerp.normalize();

          _ikElbow
            .copy(_ikShoulder)
            .addScaledVector(_ikDir, a)
            .addScaledVector(_ikPerp, h);

          // 1. Upper arm (shoulder -> elbow)
          _ikSegDir.subVectors(_ikElbow, _ikShoulder);
          const upperActualLen = Math.max(0.01, _ikSegDir.length());
          _ikSegDir.divideScalar(upperActualLen);
          _ikQuat.setFromUnitVectors(_ikUp, _ikSegDir);
          _ikMid.addVectors(_ikShoulder, _ikElbow).multiplyScalar(0.5);

          upperMesh.position.copy(_ikMid);
          upperMesh.quaternion.copy(_ikQuat);
          upperMesh.scale.set(sleeveScale, upperActualLen, sleeveScale);

          _ikSideAxis.set(side, 0, 0).addScaledVector(_ikSegDir, -side * _ikSegDir.x);
          if (_ikSideAxis.lengthSq() > 1e-5) _ikSideAxis.normalize();
          else _ikSideAxis.set(side, 0, 0);
          upperStripe.position.copy(_ikMid).addScaledVector(_ikSideAxis, 0.0405 * sleeveScale);
          upperStripe.quaternion.copy(_ikQuat);
          upperStripe.scale.set(sleeveScale, upperActualLen, sleeveScale);

          // 2. Seamless rounded elbow joint sphere
          elbowMesh.position.copy(_ikElbow);
          elbowMesh.scale.setScalar(sleeveScale);

          // 3. Forearm (elbow -> wrist)
          _ikSegDir.subVectors(_ikWrist, _ikElbow);
          const foreActualLen = Math.max(0.01, _ikSegDir.length());
          _ikSegDir.divideScalar(foreActualLen);
          _ikQuat.setFromUnitVectors(_ikUp, _ikSegDir);
          _ikMid.addVectors(_ikElbow, _ikWrist).multiplyScalar(0.5);

          foreMesh.position.copy(_ikMid);
          foreMesh.quaternion.copy(_ikQuat);
          foreMesh.scale.set(sleeveScale, foreActualLen, sleeveScale);

          _ikSideAxis.set(side, 0, 0).addScaledVector(_ikSegDir, -side * _ikSegDir.x);
          if (_ikSideAxis.lengthSq() > 1e-5) _ikSideAxis.normalize();
          else _ikSideAxis.set(side, 0, 0);
          foreStripe.position.copy(_ikMid).addScaledVector(_ikSideAxis, 0.031 * sleeveScale);
          foreStripe.quaternion.copy(_ikQuat);
          foreStripe.scale.set(sleeveScale, foreActualLen, sleeveScale);

          // 4. Glove leather cuff & wrist stitch strap aligned seamlessly with forearm axis
          cuffMesh.position.copy(_ikWrist).addScaledVector(_ikSegDir, cuffOffsetZ);
          cuffMesh.quaternion.copy(_ikQuat);
          cuffMesh.scale.setScalar(sleeveScale);

          strapMesh.position.copy(_ikWrist).addScaledVector(_ikSegDir, cuffOffsetZ + 0.024);
          strapMesh.quaternion.copy(_ikQuat);
          strapMesh.scale.setScalar(sleeveScale);
        },
      };
    };

    const leftArm = buildSide(-1, handL);
    const rightArm = buildSide(1, handR);

    const update = () => {
      wheelPivot.updateMatrix();
      handL.updateMatrix();
      handR.updateMatrix();
      leftArm.update();
      rightArm.update();
    };

    const applyIK = (leftCfg: ForearmIKConfig, rightCfg: ForearmIKConfig) => {
      leftArm.setIK(leftCfg);
      rightArm.setIK(rightCfg);
      update();
    };

    update();
    return { update, applyIK };
  };

  // Helper: Soft Rounded Gloved Hand gripping a wheel ('wheel', paired with IK arm rig) or handlebar ('bar')
  const createGlovedHand = (
    side: -1 | 1,
    sportArmor = true,
    gripStyle: 'wheel' | 'bar' = 'wheel'
  ): THREE.Group => {
    const g = new THREE.Group();

    const gripWrap = new THREE.Group();
    g.add(gripWrap);

    const fingerCtrls = {} as Record<LabFingerName, LabFingerCtrl>;
    let cuffGroup: THREE.Group | undefined;
    let forearmGroup: THREE.Group | undefined;

    if (gripStyle === 'wheel') {
      // Align hand cleanly tangent to the 9:15 / 2:45 wheel rim with soft curved wrap
      gripWrap.rotation.z = -side * 1.18;
      gripWrap.rotation.x = 0.12;
      gripWrap.rotation.y = side * -0.1;

      const softPalm = new THREE.Mesh(wheelPalmSoftGeo, gloveLeatherMat);
      softPalm.position.set(0, 0.011, 0.002);
      gripWrap.add(softPalm);

      // 4 softly rounded finger cushions curving smoothly around the steering rim tube
      const wheelFingerNames: LabFingerName[] = ['index', 'middle', 'ring', 'pinky'];
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * 0.0115;
        const fp = new THREE.Group();
        fp.position.set(fx, -0.001, -0.003);
        const arch = new THREE.Mesh(wheelFingerArchGeo, gloveLeatherMat);
        arch.rotation.set(-0.65, Math.PI / 2, 0);
        const fingerScale = f === 0 || f === 3 ? 0.84 : 0.92;
        arch.scale.set(fingerScale, fingerScale, fingerScale);
        fp.add(arch);
        gripWrap.add(fp);
        fingerCtrls[wheelFingerNames[f]] = {
          pivot: fp,
          basePos: [fx, -0.001, -0.003],
          baseRot: [0, 0, 0],
        };
      }

      // Soft rounded thumb resting naturally on inner spoke pocket
      const thumbPivot = new THREE.Group();
      thumbPivot.position.set(-side * 0.017, -0.002, 0.008);
      thumbPivot.rotation.set(0.45, side * 0.35, side * 0.55);
      const softThumb = new THREE.Mesh(wheelThumbSoftGeo, gloveLeatherMat);
      thumbPivot.add(softThumb);
      gripWrap.add(thumbPivot);
      fingerCtrls.thumb = {
        pivot: thumbPivot,
        basePos: [-side * 0.017, -0.002, 0.008],
        baseRot: [0.45, side * 0.35, side * 0.55],
      };

      // Rounded wrist ball anchors cleanly into the IK cuff/forearm rig
      const wristBlend = new THREE.Mesh(handWristBlendGeo, gloveLeatherMat);
      wristBlend.position.set(side * 0.004, 0.001, 0.022);
      g.add(wristBlend);
    } else {
      const palm = new THREE.Mesh(handPalmGeo, gloveLeatherMat);
      palm.position.set(0, 0.013, -0.004);
      gripWrap.add(palm);

      const knuckles = new THREE.Mesh(
        handBarKnuckleGeo,
        sportArmor ? gloveArmorMat : darkTrimMat
      );
      knuckles.position.set(0, 0.026, -0.016);
      gripWrap.add(knuckles);

      const thumbPivot = new THREE.Group();
      thumbPivot.position.set(-side * 0.027, -0.003, -0.004);
      const thumbProx = new THREE.Mesh(handThumbProxGeo, gloveLeatherMat);
      thumbProx.rotation.y = side * 0.38;
      thumbProx.rotation.x = 0.34;
      const thumbDist = new THREE.Mesh(handThumbDistGeo, gloveLeatherMat);
      thumbDist.position.set(side * 0.007, -0.008, -0.015);
      thumbDist.rotation.y = side * 0.64;
      thumbDist.rotation.x = 0.48;
      thumbPivot.add(thumbProx, thumbDist);
      gripWrap.add(thumbPivot);
      fingerCtrls.thumb = {
        pivot: thumbPivot,
        basePos: [-side * 0.027, -0.003, -0.004],
        baseRot: [0, 0, 0],
      };

      const barFingerNames: LabFingerName[] = ['index', 'middle', 'ring', 'pinky'];
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * 0.013;
        const curlBonus = f === 0 || f === 3 ? 0.08 : 0;
        const fp = new THREE.Group();
        fp.position.set(fx, 0.015, -0.026);
        const prox = new THREE.Mesh(handFingerProxGeo, gloveLeatherMat);
        prox.rotation.x = 0.82 + curlBonus;
        const dist = new THREE.Mesh(handFingerDistGeo, gloveLeatherMat);
        dist.position.set(0, -0.019, -0.015);
        dist.rotation.x = 1.66 + curlBonus;
        fp.add(prox, dist);
        gripWrap.add(fp);
        fingerCtrls[barFingerNames[f]] = {
          pivot: fp,
          basePos: [fx, 0.015, -0.026],
          baseRot: [0, 0, 0],
        };
      }

      // Wrist-pivoted Rounded Cuff & Tailored Dark Sleeve for handlebars
      const forearmPivot = new THREE.Group();
      g.add(forearmPivot);
      g.userData.forearmPivot = forearmPivot;

      const wristBlend = new THREE.Mesh(handWristBlendGeo, gloveLeatherMat);
      wristBlend.position.set(side * 0.005, 0.002, 0.026);

      cuffGroup = new THREE.Group();
      const cuff = new THREE.Mesh(handCuffGeo, gloveLeatherMat);
      cuff.rotation.x = Math.PI / 2 + 0.12;
      cuff.position.set(side * 0.01, -0.005, 0.066);
      const strap = new THREE.Mesh(handStrapGeo, subtleStitchMat);
      strap.position.set(side * 0.006, 0.001, 0.042);
      cuffGroup.add(cuff, strap);

      forearmGroup = new THREE.Group();
      const forearm = new THREE.Mesh(handForearmGeo, darkTailoredSleeveMat);
      forearm.rotation.x = Math.PI / 2 + 0.22;
      forearm.rotation.z = -side * 0.14;
      forearm.position.set(side * 0.032, -0.036, 0.205);
      const sleeveStripe = new THREE.Mesh(handSleeveStripeGeo, subtleStitchMat);
      sleeveStripe.rotation.x = Math.PI / 2 + 0.22;
      sleeveStripe.rotation.z = -side * 0.14;
      sleeveStripe.position.set(side * 0.054, -0.016, 0.202);
      forearmGroup.add(forearm, sleeveStripe);

      forearmPivot.add(wristBlend, cuffGroup, forearmGroup);
    }

    const labCtrl: LabHandCtrl = {
      side,
      gripWrap,
      baseGripRot: [gripWrap.rotation.x, gripWrap.rotation.y, gripWrap.rotation.z],
      cuffGroup,
      forearmGroup,
      fingers: fingerCtrls,
    };
    g.userData.labHand = labCtrl;
    return g;
  };

  const applySingleHandTuning = (
    hand: THREE.Group,
    kind: LabVehicleId,
    sideKey: 'left' | 'right',
    t: VehicleHandTuning
  ) => {
    const base = LAB_BASE_VEHICLES[kind];
    const gCfg = sideKey === 'right' ? t.grip.rightHand : t.grip.leftHand;
    const pCfg = sideKey === 'right' ? t.palms.rightPalm : t.palms.leftPalm;
    const fCfg = sideKey === 'right' ? t.fingers.rightFingers : t.fingers.leftFingers;
    const fBase = sideKey === 'right' ? base.fingers.rightFingers : base.fingers.leftFingers;
    const ikCfg = sideKey === 'right' ? t.ik.right : t.ik.left;

    hand.position.set(gCfg.position[0], gCfg.position[1], gCfg.position[2]);
    const totalScale = gCfg.scaleMultiplier * pCfg.handScaleTotal;
    hand.scale.setScalar(totalScale);

    const ctrl = hand.userData.labHand as LabHandCtrl | undefined;
    if (!ctrl) return;
    ctrl.gripWrap.rotation.set(
      pCfg.palmPitchYawRoll[0],
      pCfg.palmPitchYawRoll[1],
      pCfg.palmPitchYawRoll[2]
    );
    ctrl.gripWrap.scale.set(
      pCfg.palmScaleXYZ[0],
      pCfg.palmScaleXYZ[1],
      pCfg.palmScaleXYZ[2]
    );
    if (ctrl.cuffGroup) {
      ctrl.cuffGroup.position.set(
        pCfg.cuffPosOffset[0],
        pCfg.cuffPosOffset[1],
        pCfg.cuffPosOffset[2] + (ikCfg.cuffOffsetZ - base.ik[sideKey].cuffOffsetZ)
      );
    }
    if (ctrl.forearmGroup) {
      const foreScaleZ = ikCfg.foreLen / Math.max(0.05, base.ik[sideKey].foreLen);
      ctrl.forearmGroup.scale.set(ikCfg.sleeveScale, ikCfg.sleeveScale, foreScaleZ);
      ctrl.forearmGroup.position.set(
        ikCfg.wristOffset[0] - base.ik[sideKey].wristOffset[0],
        ikCfg.wristOffset[1] - base.ik[sideKey].wristOffset[1],
        ikCfg.wristOffset[2] - base.ik[sideKey].wristOffset[2]
      );
    }
    for (const fname of ['thumb', 'index', 'middle', 'ring', 'pinky'] as LabFingerName[]) {
      const fc = ctrl.fingers[fname];
      const cur = fCfg[fname];
      const bas = fBase[fname];
      if (!fc) continue;
      fc.pivot.position.set(
        fc.basePos[0] + (cur.mcpPos[0] - bas.mcpPos[0]),
        fc.basePos[1] + (cur.mcpPos[1] - bas.mcpPos[1]),
        fc.basePos[2] + (cur.mcpPos[2] - bas.mcpPos[2])
      );
      fc.pivot.rotation.set(
        fc.baseRot[0] + (cur.c1_MCP - bas.c1_MCP) + pCfg.curlBias * 0.55,
        fc.baseRot[1] + (cur.yaw - bas.yaw),
        fc.baseRot[2] + (cur.roll - bas.roll)
      );
      const lenMul = cur.phalanxLengths.proximal / Math.max(0.005, bas.phalanxLengths.proximal);
      const thMul = cur.thicknessScale;
      fc.pivot.scale.set(thMul, lenMul, thMul);
    }
  };

  // Helper: Live Rear-View Mirror Feed Drawer (2 halves, or 3 slices Left | Center | Right when tripleMode=true)
  const drawRearViewFeed = (
    mctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    tel: VehicleCockpitTelemetry,
    centerWideMode: boolean,
    tripleMode = false
  ) => {
    const panelCount = tripleMode ? 3 : 2;
    const sliceW = W / panelCount;
    const isSunset = tel.weatherPreset === 'sunset';
    const isWet = tel.weatherPreset === 'wet' || tel.weatherPreset === 'rain';

    for (let sideIdx = 0; sideIdx < panelCount; sideIdx++) {
      const x0 = sideIdx * sliceW;
      const isCenter = tripleMode ? sideIdx === 1 : centerWideMode && sideIdx === 0;
      const isRightSide = tripleMode ? sideIdx === 2 : sideIdx === 1;
      mctx.save();
      mctx.beginPath();
      mctx.rect(x0, 0, sliceW, H);
      mctx.clip();

      const skyG = mctx.createLinearGradient(0, 0, 0, H * 0.46);
      if (isSunset) {
        skyG.addColorStop(0, '#1e1038');
        skyG.addColorStop(1, '#e9643a');
      } else {
        skyG.addColorStop(0, '#060918');
        skyG.addColorStop(1, '#1e1b4b');
      }
      mctx.fillStyle = skyG;
      mctx.fillRect(x0, 0, sliceW, H * 0.46);

      mctx.fillStyle = '#090b16';
      for (let b = 0; b < 6; b++) {
        const bh = 12 + ((b * 17 + sideIdx * 9) % 26);
        mctx.fillRect(x0 + b * 44, H * 0.46 - bh, 36, bh);
      }

      const roadG = mctx.createLinearGradient(0, H * 0.46, 0, H);
      roadG.addColorStop(0, isWet ? '#1d2438' : '#26293d');
      roadG.addColorStop(1, isWet ? '#0f1320' : '#161826');
      mctx.fillStyle = roadG;
      mctx.fillRect(x0, H * 0.46, sliceW, H * 0.54);

      const vpX = x0 + (isCenter ? sliceW * 0.5 : isRightSide ? sliceW * 0.32 : sliceW * 0.68);
      const vpY = H * 0.46;

      mctx.strokeStyle = 'rgba(226, 232, 240, 0.3)';
      mctx.lineWidth = 2;
      for (const spread of [-1.1, -0.35, 0.35, 1.1]) {
        mctx.beginPath();
        mctx.moveTo(vpX, vpY);
        mctx.lineTo(vpX + spread * 130, H);
        mctx.stroke();
      }

      const relevant = tel.mirrorBlips
        .filter((b) =>
          isCenter ? Math.abs(b.relLat) < 7.8 : isRightSide ? b.relLat > -1.8 : b.relLat < 1.8
        )
        .sort((a, b) => b.relDistBack - a.relDistBack);

      const strobeBlink = Math.sin(tel.timeSec * 22) > 0;
      for (const blip of relevant) {
        const d = clamp(blip.relDistBack, 3, 105);
        const persp = clamp(18 / (d + 6), 0.12, 0.92);
        const localLatCenter = isCenter ? 0 : isRightSide ? 3.8 : -3.8;
        const sx = vpX + (blip.relLat - localLatCenter) * 24 * persp * 1.9;
        const sy = vpY + persp * (H * 0.5);
        const cw = (blip.isHeavy ? 84 : 60) * persp;
        const ch = (blip.isHeavy ? 62 : 38) * persp;

        mctx.fillStyle = blip.bodyHex || '#1e293b';
        rr(mctx, sx - cw / 2, sy - ch, cw, ch, 4);
        mctx.fill();

        mctx.fillStyle = '#080c18';
        mctx.fillRect(sx - cw * 0.36, sy - ch * 0.82, cw * 0.72, ch * 0.32);

        const hlR = Math.max(2, 7.5 * persp);
        for (const hs of [-0.32, 0.32]) {
          const hx = sx + cw * hs;
          const hy = sy - ch * 0.26;
          mctx.fillStyle = '#e0f2fe';
          mctx.beginPath();
          mctx.arc(hx, hy, hlR * 0.75, 0, TAU);
          mctx.fill();
        }
        if (blip.isEmergency) {
          mctx.fillStyle = strobeBlink ? '#ef4444' : '#38bdf8';
          mctx.fillRect(sx - cw * 0.25, sy - ch - 4, cw * 0.5, 4);
        }
      }

      const warn = isCenter ? tel.warnLeft || tel.warnRight : isRightSide ? tel.warnRight : tel.warnLeft;
      if (warn) {
        mctx.strokeStyle = 'rgba(244, 63, 94, 0.82)';
        mctx.lineWidth = 5;
        mctx.strokeRect(x0 + 2.5, 2.5, sliceW - 5, H - 5);
      }

      mctx.restore();
    }
  };

  /* ========================================================================
     1. CAR COCKPIT (Sport/Luxury Interior: Wheel, Digital Cluster, Nav, Wipers)
     ======================================================================== */
  const buildCarInterior = (): BuiltInterior => {
    const g = new THREE.Group();
    const { canvas: dashC, tex: dashTex, ctx: dashCtx } = createCanvasTex(1024, 384);
    const { canvas: navC, tex: navTex, ctx: navCtx } = createCanvasTex(512, 320);
    const { canvas: mirC, tex: mirTex, ctx: mirCtx } = createCanvasTex(512, 192);

    // Sculpted Dashboard Main Shelf
    const dashBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.42, 0.16, 0.36)),
      dashLeatherMat
    );
    dashBody.position.set(0.18, -0.34, -0.62);
    g.add(dashBody);

    // Driver Gauge Hood Visor (sculpted cowl behind steering wheel)
    const hoodCowl = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.05, 0.24)),
      dashLeatherMat
    );
    hoodCowl.position.set(0, -0.145, -0.58);
    hoodCowl.rotation.x = 0.18;
    g.add(hoodCowl);

    // Ambient Neon Dash Light Strip
    const dashLightStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.24, 0.008, 0.012)),
      neonTrimMat
    );
    dashLightStrip.position.set(0.18, -0.262, -0.442);
    g.add(dashLightStrip);

    // Visible Car Hood Nose & Fender Edges (painted bodyHex)
    const carHood = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.36, 0.04, 0.62)),
      bodyPaintMat
    );
    carHood.position.set(0.16, -0.355, -1.04);
    carHood.rotation.x = 0.06;
    g.add(carHood);

    [-0.5, 0.82].forEach((fx) => {
      const fenderCrease = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.12, 0.028, 0.6)),
        bodyPaintMat
      );
      fenderCrease.position.set(fx, -0.33, -1.02);
      fenderCrease.rotation.x = 0.05;
      g.add(fenderCrease);
    });

    // Angled A-Pillars + Upper Roof Sunstrip Header (keep center 100% open!)
    const leftPillar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.072, 0.72, 0.08)),
      pillarFabricMat
    );
    leftPillar.position.set(-0.56, 0.04, -0.49);
    leftPillar.rotation.set(0.62, 0, -0.18);
    g.add(leftPillar);

    const rightPillar = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.072, 0.72, 0.08)),
      pillarFabricMat
    );
    rightPillar.position.set(0.76, 0.04, -0.49);
    rightPillar.rotation.set(0.62, 0, 0.16);
    g.add(rightPillar);

    const roofHeader = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.48, 0.08, 0.24)),
      pillarFabricMat
    );
    roofHeader.position.set(0.1, 0.41, -0.28);
    g.add(roofHeader);

    // Blind Spot Warning LEDs on Left & Right Pillars
    const bsmLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.028, 0.016)), warnLeftMat);
    bsmLeft.position.set(-0.51, -0.05, -0.52);
    g.add(bsmLeft);

    const bsmRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.028, 0.016)), warnRightMat);
    bsmRight.position.set(0.71, -0.05, -0.52);
    g.add(bsmRight);

    // Digital Instrument Cluster Screen
    const clusterScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.39, 0.148)),
      track(new THREE.MeshBasicMaterial({ map: dashTex }))
    );
    clusterScreen.position.set(0, -0.215, -0.59);
    clusterScreen.rotation.x = -0.12;
    g.add(clusterScreen);

    // Center Infotainment Screen + Console Shifter
    const navBezel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.175, 0.022)),
      darkTrimMat
    );
    navBezel.position.set(0.37, -0.225, -0.53);
    navBezel.rotation.set(-0.1, -0.26, 0);
    g.add(navBezel);

    const navScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.258, 0.156)),
      track(new THREE.MeshBasicMaterial({ map: navTex }))
    );
    navScreen.position.set(0.37, -0.225, -0.517);
    navScreen.rotation.set(-0.1, -0.26, 0);
    g.add(navScreen);

    const shifterStalk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.012, 0.018, 0.12, 10)),
      brushedAlloyMat
    );
    shifterStalk.position.set(0.34, -0.35, -0.38);
    shifterStalk.rotation.x = -0.15;
    g.add(shifterStalk);

    // Live Rear-View Mirrors (Center Overhead + Left Exterior Wing Mirror)
    const centerMirFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.215, 0.068, 0.022)),
      darkTrimMat
    );
    centerMirFrame.position.set(0.25, 0.305, -0.39);
    centerMirFrame.rotation.set(0.06, -0.18, 0);
    g.add(centerMirFrame);

    const centerMirPlaneGeo = track(new THREE.PlaneGeometry(0.198, 0.056));
    const mirUvsC = centerMirPlaneGeo.attributes.uv;
    mirUvsC.setXY(0, 0, 1);
    mirUvsC.setXY(1, 0.5, 1);
    mirUvsC.setXY(2, 0, 0);
    mirUvsC.setXY(3, 0.5, 0);
    const centerMirGlass = new THREE.Mesh(
      centerMirPlaneGeo,
      track(new THREE.MeshBasicMaterial({ map: mirTex }))
    );
    centerMirGlass.position.set(0.248, 0.305, -0.378);
    centerMirGlass.rotation.set(0.06, -0.18, 0);
    g.add(centerMirGlass);

    const wingMirHousing = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.165, 0.095, 0.045)),
      bodyPaintMat
    );
    wingMirHousing.position.set(-0.66, -0.12, -0.53);
    wingMirHousing.rotation.set(0, 0.32, 0);
    g.add(wingMirHousing);

    const wingMirPlaneGeo = track(new THREE.PlaneGeometry(0.145, 0.078));
    const mirUvsL = wingMirPlaneGeo.attributes.uv;
    mirUvsL.setXY(0, 0.5, 1);
    mirUvsL.setXY(1, 1, 1);
    mirUvsL.setXY(2, 0.5, 0);
    mirUvsL.setXY(3, 1, 0);
    const wingMirGlass = new THREE.Mesh(
      wingMirPlaneGeo,
      track(new THREE.MeshBasicMaterial({ map: mirTex }))
    );
    wingMirGlass.position.set(-0.652, -0.12, -0.506);
    wingMirGlass.rotation.set(0, 0.32, 0);
    g.add(wingMirGlass);

    // Steering Column & Rotating 3-Spoke Sport Wheel + Gloved Hands
    const colHub = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.056, 0.14, 14)),
      darkTrimMat
    );
    colHub.rotation.x = Math.PI / 2 - 0.3;
    colHub.position.set(0, -0.275, -0.49);
    g.add(colHub);

    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, -0.255, -0.425);
    wheelPivot.rotation.x = 0.28;
    g.add(wheelPivot);

    const wheelRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.148, 0.0175, 12, 32)),
      dashLeatherMat
    );
    wheelPivot.add(wheelRim);

    const topStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.022, 0.036, 0.038)),
      neonTrimMat
    );
    topStripe.position.set(0, 0.148, 0);
    wheelPivot.add(topStripe);

    const hubCore = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.052, 0.032, 16)),
      darkTrimMat
    );
    hubCore.rotation.x = Math.PI / 2;
    wheelPivot.add(hubCore);

    const hubBadge = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.018, 0.018, 0.036, 12)),
      brushedAlloyMat
    );
    hubBadge.rotation.x = Math.PI / 2;
    wheelPivot.add(hubBadge);

    // 3 Sport Spokes
    const spokeL = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.022, 0.018)), brushedAlloyMat);
    spokeL.position.set(-0.088, -0.008, -0.004);
    spokeL.rotation.z = 0.12;
    const spokeR = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.022, 0.018)), brushedAlloyMat);
    spokeR.position.set(0.088, -0.008, -0.004);
    spokeR.rotation.z = -0.12;
    const spokeB = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.105, 0.018)), brushedAlloyMat);
    spokeB.position.set(0, -0.088, -0.004);
    wheelPivot.add(spokeL, spokeR, spokeB);

    const handL = createGlovedHand(-1, true, 'wheel');
    handL.position.set(-0.145, 0.012, 0.008);
    const handR = createGlovedHand(1, true, 'wheel');
    handR.position.set(0.145, 0.012, 0.008);
    wheelPivot.add(handL, handR);

    const wheelArms = createWheelArmRig(g, wheelPivot, handL, handR, {
      shoulderX: 0.16,
      shoulderY: -0.36,
      shoulderZ: -0.06,
      upperLen: 0.27,
      foreLen: 0.19,
      poleX: 0.16,
      poleY: -0.84,
      poleZ: -0.1,
      bendShift: 0.85,
    });

    // Animated Dual Windshield Wipers
    const createWiperPivot = (px: number) => {
      const wp = new THREE.Group();
      wp.position.set(px, -0.255, -0.71);
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.008, 0.008)), darkTrimMat);
      arm.position.set(-0.16, 0.012, 0);
      wp.add(arm);
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.012, 0.01)), rubberGripMat);
      blade.position.set(-0.18, 0.014, 0.004);
      wp.add(blade);
      g.add(wp);
      return wp;
    };
    const wiperLeft = createWiperPivot(-0.06);
    const wiperRight = createWiperPivot(0.42);
    wiperLeft.rotation.z = -0.06;
    wiperRight.rotation.z = -0.06;

    let mirAccum = 1;
    let dashAccum = 1;
    let rpmSmoothed = 0.15;
    let wiperPhase = 0;

    return {
      group: g,
      applyTuning: (tuningInput) => {
        const t = tuningInput ?? LAB_BASE_VEHICLES.car;
        g.scale.setScalar(t.framing.scale);
        applySingleHandTuning(handL, 'car', 'left', t);
        applySingleHandTuning(handR, 'car', 'right', t);
        wheelArms.applyIK(t.ik.left, t.ik.right);
      },
      update: (tel, dt) => {
        const steerRot = -tel.steerFiltered * 1.45;
        wheelPivot.rotation.z = THREE.MathUtils.damp(wheelPivot.rotation.z, steerRot, 16, dt);
        wheelArms.update();
        g.position.set(
          Math.sin(tel.timeSec * 28) * clamp(Math.abs(tel.speedKmh) / 260, 0, 1) * 0.0014,
          -tel.throttle01 * 0.005 + tel.brake01 * 0.008,
          0
        );
        g.rotation.z = THREE.MathUtils.damp(g.rotation.z, tel.steerFiltered * 0.025, 10, dt);

        // Wipers sweep during rain/wet
        if (tel.weatherPreset === 'rain' || tel.weatherPreset === 'wet') {
          const wFreq = tel.weatherPreset === 'rain' ? 3.2 : 1.7;
          wiperPhase += dt * wFreq;
          const sweep = (Math.sin(wiperPhase) * 0.5 + 0.5) * 1.38;
          wiperLeft.rotation.z = -0.08 - sweep;
          wiperRight.rotation.z = -0.08 - sweep;
        } else {
          wiperLeft.rotation.z = THREE.MathUtils.damp(wiperLeft.rotation.z, -0.06, 8, dt);
          wiperRight.rotation.z = THREE.MathUtils.damp(wiperRight.rotation.z, -0.06, 8, dt);
        }

        const speedRatio = clamp(Math.abs(tel.speedKmh) / Math.max(80, tel.maxSpeedKmh), 0, 1.05);
        const gear = tel.speedKmh < -0.5 ? 0 : Math.min(6, Math.max(1, Math.floor(speedRatio * 5.8) + 1));
        const targetRpm = tel.isFuelEmpty ? 0.05 : clamp(0.16 + ((speedRatio * 5.2) % 0.85) + tel.throttle01 * 0.14, 0.14, 0.98);
        rpmSmoothed = THREE.MathUtils.damp(rpmSmoothed, targetRpm, 10, dt);

        mirAccum += dt;
        if (mirAccum >= 0.045) {
          mirAccum = 0;
          drawRearViewFeed(mirCtx, mirC.width, mirC.height, tel, true);
          mirTex.needsUpdate = true;
        }

        dashAccum += dt;
        if (dashAccum >= 0.036) {
          dashAccum = 0;
          const W = dashC.width;
          const H = dashC.height;
          dashCtx.fillStyle = '#060913';
          dashCtx.fillRect(0, 0, W, H);

          // Crisp Tachometer Bar & Digital Cluster
          dashCtx.strokeStyle = tel.neonHex || '#00f2ff';
          dashCtx.lineWidth = 4;
          rr(dashCtx, 10, 10, W - 20, H - 20, 24);
          dashCtx.stroke();

          // Left RPM Arc
          dashCtx.strokeStyle = '#1e293b';
          dashCtx.lineWidth = 22;
          dashCtx.beginPath();
          dashCtx.arc(210, 210, 140, Math.PI * 0.78, Math.PI * 2.15);
          dashCtx.stroke();

          const rpmEnd = Math.PI * 0.78 + rpmSmoothed * Math.PI * 1.37;
          dashCtx.strokeStyle = rpmSmoothed > 0.84 ? '#f43f5e' : tel.neonHex || '#38bdf8';
          dashCtx.lineWidth = 22;
          dashCtx.beginPath();
          dashCtx.arc(210, 210, 140, Math.PI * 0.78, rpmEnd);
          dashCtx.stroke();

          dashCtx.fillStyle = '#94a3b8';
          dashCtx.font = '700 26px "Orbitron", sans-serif';
          dashCtx.textAlign = 'center';
          dashCtx.fillText('RPM', 210, 175);
          dashCtx.fillStyle = '#f8fafc';
          dashCtx.font = '900 54px "Orbitron", monospace';
          dashCtx.fillText((rpmSmoothed * 7.5).toFixed(1), 210, 228);

          // Center Speedometer
          const kmhStr = String(Math.abs(Math.round(tel.speedKmh)));
          dashCtx.fillStyle = '#ffffff';
          dashCtx.font = '900 165px "Orbitron", monospace';
          dashCtx.fillText(kmhStr, W * 0.53, 190);
          dashCtx.fillStyle = tel.neonHex || '#38bdf8';
          dashCtx.font = '800 28px "Orbitron", sans-serif';
          dashCtx.fillText('КМ/Ч', W * 0.53, 286);

          // Right Gear, Fuel & Boost
          const gearLabel = tel.speedKmh < -0.5 ? 'R' : Math.abs(tel.speedKmh) < 1 ? 'P' : `D${gear}`;
          dashCtx.fillStyle = tel.speedKmh < -0.5 ? '#fbbf24' : '#22d3ee';
          dashCtx.font = '900 84px "Orbitron", monospace';
          dashCtx.fillText(gearLabel, 845, 148);

          drawHighBeamIcon(dashCtx, 800, 232, 1.15, tel.highBeam);
          drawFuelIcon(dashCtx, 888, 232, 1.15, tel.fuelFraction < 0.18);

          // Fuel & Nitro horizontal bars
          dashCtx.fillStyle = '#1e293b';
          dashCtx.fillRect(745, 285, 200, 18);
          dashCtx.fillStyle = tel.fuelFraction < 0.18 ? '#f43f5e' : '#10b981';
          dashCtx.fillRect(745, 285, 200 * clamp(tel.fuelFraction, 0, 1), 18);

          dashCtx.fillStyle = '#1e293b';
          dashCtx.fillRect(745, 316, 200, 14);
          dashCtx.fillStyle = tel.isBoosting ? '#f472b6' : '#38bdf8';
          dashCtx.fillRect(745, 316, 200 * clamp(tel.nitro / 100, 0, 1), 14);

          dashTex.needsUpdate = true;

          // Center Infotainment Screen
          navCtx.fillStyle = '#070b18';
          navCtx.fillRect(0, 0, navC.width, navC.height);
          navCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          navCtx.lineWidth = 4;
          rr(navCtx, 6, 6, navC.width - 12, navC.height - 12, 16);
          navCtx.stroke();

          navCtx.fillStyle = '#38bdf8';
          navCtx.font = '800 24px "Orbitron", sans-serif';
          navCtx.textAlign = 'left';
          navCtx.fillText((tel.carTitle || 'SPORT SEDAN').slice(0, 22), 26, 48);

          navCtx.fillStyle = '#94a3b8';
          navCtx.font = '600 20px sans-serif';
          navCtx.fillText(`Состояние авто: ${Math.round(tel.carConditionPct ?? 100)}%`, 26, 94);
          navCtx.fillText(
            tel.oncomingFlag ? 'ВНИМАНИЕ: ВСТРЕЧНАЯ ПОЛОСА' : tel.isBoosting ? 'НИТРО-НАДДУВ АКТИВЕН' : 'ТЕЛЕМЕТРИЯ В НОРМЕ',
            26,
            138
          );

          // Stylised mini lane grid graphic
          navCtx.strokeStyle = 'rgba(0, 242, 255, 0.22)';
          navCtx.lineWidth = 2;
          for (let gx = 40; gx < 470; gx += 46) {
            navCtx.beginPath();
            navCtx.moveTo(gx, 174);
            navCtx.lineTo(gx, 294);
            navCtx.stroke();
          }
          for (let gy = 174; gy <= 294; gy += 30) {
            navCtx.beginPath();
            navCtx.moveTo(40, gy);
            navCtx.lineTo(470, gy);
            navCtx.stroke();
          }
          navCtx.fillStyle = tel.neonHex || '#00f2ff';
          navCtx.beginPath();
          navCtx.arc(255, 245, 9, 0, TAU);
          navCtx.fill();

          navTex.needsUpdate = true;
        }
      },
    };
  };

  /* ========================================================================
     2. TAXI COCKPIT (Taxi Hood, Wheel, Driver Pod + Live Taximeter Screen)
     ======================================================================== */
  const buildTaxiInterior = (): BuiltInterior => {
    const g = new THREE.Group();
    const { canvas: dashC, tex: dashTex, ctx: dashCtx } = createCanvasTex(768, 320);
    const { canvas: meterC, tex: meterTex, ctx: meterCtx } = createCanvasTex(512, 320);
    const { canvas: mirC, tex: mirTex, ctx: mirCtx } = createCanvasTex(512, 192);

    const dashBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.42, 0.16, 0.36)),
      dashLeatherMat
    );
    dashBody.position.set(0.18, -0.34, -0.62);
    g.add(dashBody);

    const hoodCowl = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.05, 0.24)),
      darkTrimMat
    );
    hoodCowl.position.set(0, -0.145, -0.58);
    hoodCowl.rotation.x = 0.18;
    g.add(hoodCowl);

    // Taxi Painted Hood Edge
    const carHood = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.36, 0.04, 0.62)),
      bodyPaintMat
    );
    carHood.position.set(0.16, -0.355, -1.04);
    carHood.rotation.x = 0.06;
    g.add(carHood);

    // A-Pillars + Header
    const leftPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.72, 0.08)), pillarFabricMat);
    leftPillar.position.set(-0.56, 0.04, -0.49);
    leftPillar.rotation.set(0.62, 0, -0.18);
    const rightPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.72, 0.08)), pillarFabricMat);
    rightPillar.position.set(0.76, 0.04, -0.49);
    rightPillar.rotation.set(0.62, 0, 0.16);
    const roofHeader = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.08, 0.24)), pillarFabricMat);
    roofHeader.position.set(0.1, 0.41, -0.28);
    g.add(leftPillar, rightPillar, roofHeader);

    const bsmLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.028, 0.016)), warnLeftMat);
    bsmLeft.position.set(-0.51, -0.05, -0.52);
    const bsmRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.028, 0.016)), warnRightMat);
    bsmRight.position.set(0.71, -0.05, -0.52);
    g.add(bsmLeft, bsmRight);

    // Driver Speed/RPM Cluster
    const clusterScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.38, 0.15)),
      track(new THREE.MeshBasicMaterial({ map: dashTex }))
    );
    clusterScreen.position.set(0, -0.215, -0.59);
    clusterScreen.rotation.x = -0.12;
    g.add(clusterScreen);

    // Dedicated Center Taximeter & Dispatch Screen
    const meterBezel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.285, 0.18, 0.024)),
      darkTrimMat
    );
    meterBezel.position.set(0.35, -0.215, -0.515);
    meterBezel.rotation.set(-0.08, -0.26, 0);
    g.add(meterBezel);

    const meterScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.262, 0.16)),
      track(new THREE.MeshBasicMaterial({ map: meterTex }))
    );
    meterScreen.position.set(0.35, -0.215, -0.501);
    meterScreen.rotation.set(-0.08, -0.26, 0);
    g.add(meterScreen);

    // Rear-View Mirrors
    const centerMirFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.215, 0.068, 0.022)), darkTrimMat);
    centerMirFrame.position.set(0.25, 0.305, -0.39);
    centerMirFrame.rotation.set(0.06, -0.18, 0);
    g.add(centerMirFrame);

    const centerMirPlaneGeo = track(new THREE.PlaneGeometry(0.198, 0.056));
    centerMirPlaneGeo.attributes.uv.setXY(0, 0, 1);
    centerMirPlaneGeo.attributes.uv.setXY(1, 0.5, 1);
    centerMirPlaneGeo.attributes.uv.setXY(2, 0, 0);
    centerMirPlaneGeo.attributes.uv.setXY(3, 0.5, 0);
    const centerMirGlass = new THREE.Mesh(
      centerMirPlaneGeo,
      track(new THREE.MeshBasicMaterial({ map: mirTex }))
    );
    centerMirGlass.position.set(0.248, 0.305, -0.378);
    centerMirGlass.rotation.set(0.06, -0.18, 0);
    g.add(centerMirGlass);

    const wingMirHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.165, 0.095, 0.045)), bodyPaintMat);
    wingMirHousing.position.set(-0.66, -0.12, -0.53);
    wingMirHousing.rotation.set(0, 0.32, 0);
    g.add(wingMirHousing);

    const wingMirPlaneGeo = track(new THREE.PlaneGeometry(0.145, 0.078));
    wingMirPlaneGeo.attributes.uv.setXY(0, 0.5, 1);
    wingMirPlaneGeo.attributes.uv.setXY(1, 1, 1);
    wingMirPlaneGeo.attributes.uv.setXY(2, 0.5, 0);
    wingMirPlaneGeo.attributes.uv.setXY(3, 1, 0);
    const wingMirGlass = new THREE.Mesh(
      wingMirPlaneGeo,
      track(new THREE.MeshBasicMaterial({ map: mirTex }))
    );
    wingMirGlass.position.set(-0.652, -0.12, -0.506);
    wingMirGlass.rotation.set(0, 0.32, 0);
    g.add(wingMirGlass);

    // Steering Wheel
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, -0.255, -0.425);
    wheelPivot.rotation.x = 0.3;
    g.add(wheelPivot);

    const wheelRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.15, 0.017, 12, 32)), dashLeatherMat);
    const topBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.036, 0.036)), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    topBand.position.set(0, 0.15, 0);
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.046, 0.05, 0.032, 16)), darkTrimMat);
    hub.rotation.x = Math.PI / 2;
    const spL = new THREE.Mesh(track(new THREE.BoxGeometry(0.105, 0.022, 0.016)), brushedAlloyMat);
    spL.position.set(-0.088, -0.005, -0.004);
    const spR = new THREE.Mesh(track(new THREE.BoxGeometry(0.105, 0.022, 0.016)), brushedAlloyMat);
    spR.position.set(0.088, -0.005, -0.004);
    const spB = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.105, 0.016)), brushedAlloyMat);
    spB.position.set(0, -0.09, -0.004);
    const handL = createGlovedHand(-1, false, 'wheel');
    handL.position.set(-0.147, 0.012, 0.008);
    const handR = createGlovedHand(1, false, 'wheel');
    handR.position.set(0.147, 0.012, 0.008);
    wheelPivot.add(wheelRim, topBand, hub, spL, spR, spB, handL, handR);
    disposables.push(topBand.material);

    const wheelArms = createWheelArmRig(g, wheelPivot, handL, handR, {
      shoulderX: 0.16,
      shoulderY: -0.36,
      shoulderZ: -0.06,
      upperLen: 0.27,
      foreLen: 0.19,
      poleX: 0.16,
      poleY: -0.84,
      poleZ: -0.1,
      bendShift: 0.85,
    });

    const createWiperPivot = (px: number) => {
      const wp = new THREE.Group();
      wp.position.set(px, -0.255, -0.71);
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.012, 0.01)), rubberGripMat);
      blade.position.set(-0.18, 0.012, 0);
      wp.add(blade);
      g.add(wp);
      return wp;
    };
    const wiperL = createWiperPivot(-0.06);
    const wiperR = createWiperPivot(0.42);

    let mirAccum = 1;
    let dashAccum = 1;
    let wiperPhase = 0;

    return {
      group: g,
      applyTuning: (tuningInput) => {
        const t = tuningInput ?? LAB_BASE_VEHICLES.taxi;
        g.scale.setScalar(t.framing.scale);
        applySingleHandTuning(handL, 'taxi', 'left', t);
        applySingleHandTuning(handR, 'taxi', 'right', t);
        wheelArms.applyIK(t.ik.left, t.ik.right);
      },
      update: (tel, dt) => {
        wheelPivot.rotation.z = THREE.MathUtils.damp(wheelPivot.rotation.z, -tel.steerFiltered * 1.45, 16, dt);
        wheelArms.update();
        g.position.set(0, -tel.throttle01 * 0.004 + tel.brake01 * 0.007, 0);
        g.rotation.z = THREE.MathUtils.damp(g.rotation.z, tel.steerFiltered * 0.022, 10, dt);

        if (tel.weatherPreset === 'rain' || tel.weatherPreset === 'wet') {
          wiperPhase += dt * (tel.weatherPreset === 'rain' ? 3.2 : 1.7);
          const sweep = (Math.sin(wiperPhase) * 0.5 + 0.5) * 1.38;
          wiperL.rotation.z = -0.08 - sweep;
          wiperR.rotation.z = -0.08 - sweep;
        } else {
          wiperL.rotation.z = THREE.MathUtils.damp(wiperL.rotation.z, -0.06, 8, dt);
          wiperR.rotation.z = THREE.MathUtils.damp(wiperR.rotation.z, -0.06, 8, dt);
        }

        mirAccum += dt;
        if (mirAccum >= 0.045) {
          mirAccum = 0;
          drawRearViewFeed(mirCtx, mirC.width, mirC.height, tel, true);
          mirTex.needsUpdate = true;
        }

        dashAccum += dt;
        if (dashAccum >= 0.04) {
          dashAccum = 0;
          // Driver Pod
          dashCtx.fillStyle = '#070a14';
          dashCtx.fillRect(0, 0, dashC.width, dashC.height);
          dashCtx.strokeStyle = '#facc15';
          dashCtx.lineWidth = 4;
          rr(dashCtx, 8, 8, dashC.width - 16, dashC.height - 16, 20);
          dashCtx.stroke();

          dashCtx.fillStyle = '#ffffff';
          dashCtx.font = '900 132px "Orbitron", monospace';
          dashCtx.textAlign = 'center';
          dashCtx.fillText(String(Math.abs(Math.round(tel.speedKmh))), dashC.width * 0.42, 175);
          dashCtx.fillStyle = '#facc15';
          dashCtx.font = '800 24px "Orbitron", sans-serif';
          dashCtx.fillText('КМ/Ч', dashC.width * 0.42, 240);

          drawHighBeamIcon(dashCtx, 650, 96, 1.1, tel.highBeam);
          drawFuelIcon(dashCtx, 650, 178, 1.1, tel.fuelFraction < 0.18);
          dashCtx.fillStyle = '#1e293b';
          dashCtx.fillRect(580, 224, 140, 18);
          dashCtx.fillStyle = tel.fuelFraction < 0.18 ? '#f43f5e' : '#10b981';
          dashCtx.fillRect(580, 224, 140 * clamp(tel.fuelFraction, 0, 1), 18);
          dashTex.needsUpdate = true;

          // Center Taximeter Display
          meterCtx.fillStyle = '#090d16';
          meterCtx.fillRect(0, 0, meterC.width, meterC.height);
          meterCtx.strokeStyle = '#f59e0b';
          meterCtx.lineWidth = 5;
          rr(meterCtx, 8, 8, meterC.width - 16, meterC.height - 16, 16);
          meterCtx.stroke();

          meterCtx.fillStyle = '#facc15';
          meterCtx.font = '900 26px "Orbitron", sans-serif';
          meterCtx.textAlign = 'left';
          const tierName =
            tel.taxiTier === 'business_vip'
              ? 'ТАКСИ · БИЗНЕС VIP'
              : tel.taxiTier === 'comfort'
                ? 'ТАКСИ · КОМФОРТ'
                : tel.taxiTier === 'night_transfer'
                  ? 'НОЧНОЙ ТРАНСФЕР'
                  : 'ТАКСИ · ЭКОНОМ';
          meterCtx.fillText(tierName, 26, 48);

          const phaseLabel =
            tel.taxiPhase === 'to_pickup'
              ? 'ПОДАЧА К КЛИЕНТУ'
              : tel.taxiPhase === 'boarding'
                ? 'ПОСАДКА ПАССАЖИРА'
                : tel.taxiPhase === 'in_transit'
                  ? 'ПОЕЗДКА ПО СЧЁТЧИКУ'
                  : tel.taxiPhase === 'alighting'
                    ? 'ВЫСАДКА'
                    : 'СВОБОДЕН';
          meterCtx.fillStyle = tel.taxiDoorOpen ? '#34d399' : '#38bdf8';
          meterCtx.font = '800 22px sans-serif';
          meterCtx.fillText(phaseLabel, 26, 94);

          meterCtx.fillStyle = '#ffffff';
          meterCtx.font = '900 72px "Orbitron", monospace';
          meterCtx.fillText(`$${Math.round(tel.taxiFareUsd ?? 0)}`, 26, 184);

          meterCtx.fillStyle = '#cbd5e1';
          meterCtx.font = '600 21px sans-serif';
          meterCtx.fillText(
            tel.taxiClientName ? `Клиент: ${tel.taxiClientName}` : 'Линия активна',
            26,
            234
          );
          meterCtx.fillStyle = tel.taxiDoorOpen ? '#4ade80' : '#94a3b8';
          meterCtx.fillText(
            `${tel.taxiDoorOpen ? 'ДВЕРЬ ОТКРЫТА' : 'ДВЕРЬ ЗАКРЫТА'}${tel.taxiDistanceM != null ? ` · ${Math.round(tel.taxiDistanceM)} м` : ''}`,
            26,
            274
          );
          meterTex.needsUpdate = true;
        }
      },
    };
  };

  /* ========================================================================
     3. MARSHRUTKA CAB (Bugatti Two-Tone Graphite + Sapphire, C-Spine, Zero Flicker)
     ======================================================================== */
  const buildMarshrutkaInterior = (): BuiltInterior => {
    const g = new THREE.Group();
    const { canvas: dashC, tex: dashTex, ctx: dashCtx } = createCanvasTex(512, 320);
    const { canvas: mediaC, tex: mediaTex, ctx: mediaCtx } = createCanvasTex(512, 224);
    const { canvas: mirC, tex: mirTex, ctx: mirCtx } = createCanvasTex(768, 224);

    // Bugatti Two-Tone Graphite & Sapphire Materials
    const bugattiBlueLeatherMat = track(
      createAdaptivePbrMaterial({
        map: leatherTex,
        color: 0x1d4ed8,
        roughness: 0.62,
        metalness: 0.14,
        clearcoat: 0.18,
        clearcoatRoughness: 0.36,
      })
    );

    const bugattiBlueMetalMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.26,
        metalness: 0.78,
      })
    );

    const graphiteSuedeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x151923,
        roughness: 0.84,
        metalness: 0.08,
      })
    );

    // Procedural Double-Row Leather Contrast Stitching Texture
    const { canvas: stitchC, tex: stitchTex, ctx: stitchCtx } = createCanvasTex(512, 24);
    stitchTex.wrapS = THREE.RepeatWrapping;
    stitchTex.repeat.set(14, 1);
    stitchCtx.fillStyle = '#121722';
    stitchCtx.fillRect(0, 0, stitchC.width, stitchC.height);
    stitchCtx.fillStyle = '#60a5fa';
    for (let sx = 10; sx < stitchC.width; sx += 36) {
      stitchCtx.fillRect(sx, 7, 18, 3);
      stitchCtx.fillRect(sx, 14, 18, 3);
    }
    const dashStitchMat = track(
      new THREE.MeshStandardMaterial({
        map: stitchTex,
        roughness: 0.72,
        metalness: 0.14,
      })
    );

    // Lower Dark Footwell Apron (extended left to seal under the A-pillar/door corner)
    const footwellApron = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.04, 0.18, 0.36)),
      darkTrimMat
    );
    footwellApron.position.set(0.08, -0.49, -0.87);
    g.add(footwellApron);

    // Sleek Low-Profile Curved Graphite Dash Cowl
    const dashCurveGeo = track(new THREE.CylinderGeometry(0.36, 0.38, 2.02, 32));
    dashCurveGeo.rotateZ(Math.PI / 2);
    dashCurveGeo.scale(1, 0.16, 0.72);
    const dashMain = new THREE.Mesh(dashCurveGeo, dashLeatherMat);
    dashMain.position.set(0.08, -0.425, -0.96);
    g.add(dashMain);

    // Passenger-Side Two-Tone Sapphire Bolster Pad framing right dash wing
    const paxBolsterGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 20));
    paxBolsterGeo.rotateZ(Math.PI / 2);
    paxBolsterGeo.scale(1, 0.42, 0.85);
    const paxBolster = new THREE.Mesh(paxBolsterGeo, bugattiBlueLeatherMat);
    paxBolster.position.set(0.71, -0.375, -0.745);
    paxBolster.rotation.y = -0.18;
    g.add(paxBolster);

    // Sculpted Graphite Instrument Binnacle Cowl behind column
    const binnacleGeo = track(new THREE.CylinderGeometry(0.165, 0.185, 0.15, 24));
    binnacleGeo.rotateX(Math.PI / 2);
    binnacleGeo.scale(1.12, 0.42, 0.7);
    const binnacleMesh = new THREE.Mesh(binnacleGeo, dashLeatherMat);
    binnacleMesh.position.set(0, -0.285, -0.745);
    g.add(binnacleMesh);

    // Continuous Blue-Stitched Leather Seam + Brushed Alloy Wing Rail
    const dashStitchStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.92, 0.01, 0.016)),
      dashStitchMat
    );
    dashStitchStrip.position.set(0.08, -0.366, -0.738);
    g.add(dashStitchStrip);

    const dashAlloyRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.9, 0.005, 0.008)),
      brushedAlloyMat
    );
    dashAlloyRail.position.set(0.08, -0.378, -0.718);
    g.add(dashAlloyRail);

    // Recessed Mercedes/Bugatti Turbine Air Vents
    const createTurbineVent = (vx: number, vy: number, vz: number, yaw: number) => {
      const vg = new THREE.Group();
      vg.position.set(vx, vy, vz);
      vg.rotation.set(-0.18, yaw, 0);

      const bezel = new THREE.Mesh(track(new THREE.TorusGeometry(0.031, 0.004, 12, 28)), brushedAlloyMat);
      const blueRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.0255, 0.0018, 8, 24)), bugattiBlueMetalMat);
      blueRing.position.z = 0.002;
      const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.022, 24)), darkTrimMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = -0.008;
      vg.add(bezel, blueRing, barrel);

      for (let b = 0; b < 6; b++) {
        const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.054, 0.0022, 0.008)), subtleStitchMat);
        fin.rotation.z = (b * Math.PI) / 6;
        fin.rotation.x = 0.25;
        fin.position.z = 0.001;
        vg.add(fin);
      }

      const centerCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.009, 0.012, 16)), brushedAlloyMat);
      centerCap.rotation.x = Math.PI / 2;
      centerCap.position.z = 0.004;
      vg.add(centerCap);

      g.add(vg);
    };

    createTurbineVent(-0.41, -0.338, -0.718, 0.24);
    createTurbineVent(0.755, -0.332, -0.695, -0.26);

    // ------------------------------------------------------------------------
    // BUGATTI-STYLE SWEEPING C-ARCH SPINE, 4 ROTARY DIALS & CENTER TUNNEL
    // ------------------------------------------------------------------------
    const cSpineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.185, -0.295, -0.71),
      new THREE.Vector3(0.228, -0.34, -0.665),
      new THREE.Vector3(0.236, -0.405, -0.61),
      new THREE.Vector3(0.222, -0.462, -0.525),
      new THREE.Vector3(0.205, -0.475, -0.41),
    ]);
    const cSpineBody = new THREE.Mesh(
      track(new THREE.TubeGeometry(cSpineCurve, 28, 0.018, 12, false)),
      graphiteSuedeMat
    );
    const cSpineAlloyTrim = new THREE.Mesh(
      track(new THREE.TubeGeometry(cSpineCurve, 28, 0.0055, 10, false)),
      bugattiBlueMetalMat
    );
    cSpineAlloyTrim.position.set(-0.012, 0.004, 0.011);
    g.add(cSpineBody, cSpineAlloyTrim);

    // 4 Vertical Knurled Rotary Climate Dials with Tiny Illuminated Core Caps
    const dialMeta: Array<{ x: number; y: number; z: number; label: string; accent: string }> = [
      { x: 0.214, y: -0.312, z: -0.684, label: '21.5°', accent: '#60a5fa' },
      { x: 0.224, y: -0.345, z: -0.658, label: 'AUTO', accent: '#93c5fd' },
      { x: 0.23, y: -0.378, z: -0.631, label: 'FAN', accent: '#60a5fa' },
      { x: 0.232, y: -0.41, z: -0.604, label: 'A/C', accent: '#34d399' },
    ];
    dialMeta.forEach((dm) => {
      const dg = new THREE.Group();
      dg.position.set(dm.x, dm.y, dm.z);
      dg.rotation.set(-0.28, -0.14, 0);

      const knurlRing = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0135, 0.0145, 0.014, 20)),
        brushedAlloyMat
      );
      knurlRing.rotation.x = Math.PI / 2;
      const blueCollar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.013, 0.0018, 8, 20)),
        bugattiBlueMetalMat
      );
      blueCollar.position.z = 0.006;

      const { canvas: dC, tex: dTex, ctx: dCtx } = createCanvasTex(96, 96);
      dCtx.fillStyle = '#050811';
      dCtx.fillRect(0, 0, 96, 96);
      dCtx.strokeStyle = dm.accent;
      dCtx.lineWidth = 4;
      dCtx.beginPath();
      dCtx.arc(48, 48, 40, 0, TAU);
      dCtx.stroke();
      dCtx.fillStyle = '#f8fafc';
      dCtx.font = '800 22px "Orbitron", monospace';
      dCtx.textAlign = 'center';
      dCtx.textBaseline = 'middle';
      dCtx.fillText(dm.label, 48, 49);
      dTex.needsUpdate = true;

      const capPlane = new THREE.Mesh(
        track(new THREE.CircleGeometry(0.0112, 20)),
        track(
          new THREE.MeshBasicMaterial({
            map: dTex,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        )
      );
      capPlane.position.z = 0.009;
      dg.add(knurlRing, blueCollar, capPlane);
      g.add(dg);
    });

    // Lower Center Tunnel Console & Sculpted Machined Gear Selector
    const tunnelBlueBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.145, 0.085, 0.36)),
      bugattiBlueLeatherMat
    );
    tunnelBlueBody.position.set(0.245, -0.478, -0.52);
    tunnelBlueBody.rotation.y = -0.05;
    g.add(tunnelBlueBody);

    const tunnelTopDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.115, 0.018, 0.34)),
      graphiteSuedeMat
    );
    tunnelTopDeck.position.set(0.245, -0.434, -0.52);
    tunnelTopDeck.rotation.y = -0.05;
    g.add(tunnelTopDeck);

    const shiftBoot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.032, 0.032, 16)),
      darkTrimMat
    );
    shiftBoot.position.set(0.236, -0.415, -0.535);
    g.add(shiftBoot);

    const gearSelectorPivot = new THREE.Group();
    gearSelectorPivot.position.set(0.236, -0.415, -0.535);
    g.add(gearSelectorPivot);

    const shiftStalk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.006, 0.0075, 0.068, 12)),
      brushedAlloyMat
    );
    shiftStalk.position.y = 0.032;
    const shiftKnobHead = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.018, 18, 14)),
      darkTrimMat
    );
    shiftKnobHead.scale.set(0.95, 1.15, 1.25);
    shiftKnobHead.position.y = 0.068;
    const shiftKnobCap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.013, 0.006, 16)),
      bugattiBlueMetalMat
    );
    shiftKnobCap.position.set(0, 0.084, -0.002);
    shiftKnobCap.rotation.x = -0.25;
    gearSelectorPivot.add(shiftStalk, shiftKnobHead, shiftKnobCap);

    // ------------------------------------------------------------------------
    // ANTI-FLICKER WIDE MULTIMEDIA SCREEN (Positioned cleanly LEFT of GPS Minimap!)
    // ------------------------------------------------------------------------
    const mediaGroup = new THREE.Group();
    mediaGroup.position.set(0.39, -0.312, -0.692);
    mediaGroup.rotation.set(-0.14, -0.18, 0);
    g.add(mediaGroup);

    const mediaShape = new THREE.Shape();
    {
      const w = 0.268;
      const h = 0.118;
      const r = 0.015;
      const x0 = -w / 2;
      const y0 = -h / 2;
      mediaShape.moveTo(x0 + r, y0);
      mediaShape.lineTo(x0 + w - r, y0);
      mediaShape.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
      mediaShape.lineTo(x0 + w, y0 + h - r);
      mediaShape.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
      mediaShape.lineTo(x0 + r, y0 + h);
      mediaShape.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
      mediaShape.lineTo(x0, y0 + r);
      mediaShape.quadraticCurveTo(x0, y0, x0 + r, y0);
    }
    const mediaBezelGeo = track(
      new THREE.ExtrudeGeometry(mediaShape, {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.0035,
        bevelSize: 0.0035,
        bevelSegments: 2,
      })
    );
    const mediaBezelMesh = new THREE.Mesh(mediaBezelGeo, darkTrimMat);
    // Push bezel front back to z = -0.0005 so zero coplanar overlap with frame/screen
    mediaBezelMesh.position.z = -0.02;
    mediaGroup.add(mediaBezelMesh);

    const mediaTrimFrame = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.256, 0.106, 0.003)),
      brushedAlloyMat
    );
    mediaTrimFrame.position.z = 0.0015;
    mediaGroup.add(mediaTrimFrame);

    const mediaScreenMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.248, 0.098)),
      track(
        new THREE.MeshBasicMaterial({
          map: mediaTex,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      )
    );
    mediaScreenMesh.position.z = 0.008;
    mediaGroup.add(mediaScreenMesh);

    // Tactile Satin Piano-Key Strip below the screen
    const switchBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.21, 0.015, 0.014)), darkTrimMat);
    switchBar.position.set(0.39, -0.382, -0.684);
    switchBar.rotation.set(-0.2, -0.18, 0);
    g.add(switchBar);

    const doorKeyLedMat = track(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    for (let k = -2; k <= 2; k++) {
      const key = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.028, 0.0085, 0.008)),
        k === 0 ? doorKeyLedMat : brushedAlloyMat
      );
      key.position.set(k * 0.038, 0, 0.008);
      switchBar.add(key);
    }

    // ------------------------------------------------------------------------
    // LEFT DRIVER DOOR PANEL + SAPPHIRE ARMREST & KICK-PANEL SEAL
    // ------------------------------------------------------------------------
    const leftKickPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.24, 0.44)),
      darkTrimMat
    );
    leftKickPanel.position.set(-0.72, -0.48, -0.56);
    g.add(leftKickPanel);

    const doorGroup = new THREE.Group();
    doorGroup.position.set(-0.735, -0.34, -0.44);
    doorGroup.rotation.y = -0.02;
    g.add(doorGroup);

    const doorLowerSapphire = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.055, 0.3, 0.56)),
      bugattiBlueLeatherMat
    );
    doorLowerSapphire.position.set(-0.015, -0.09, 0);
    const doorUpperSill = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.055, 0.044, 0.56)),
      graphiteSuedeMat
    );
    doorUpperSill.position.set(-0.01, 0.068, 0);
    const doorArmrest = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.06, 0.038, 0.32)),
      bugattiBlueLeatherMat
    );
    doorArmrest.position.set(0.014, -0.062, 0.06);
    const doorGrabHandle = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.014, 0.19, 14)),
      bugattiBlueLeatherMat
    );
    doorGrabHandle.rotation.x = 0.92;
    doorGrabHandle.position.set(0.024, -0.008, -0.02);
    const doorLatchAlloy = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.012, 0.016, 0.062)),
      brushedAlloyMat
    );
    doorLatchAlloy.position.set(0.02, 0.042, -0.06);
    doorGroup.add(doorLowerSapphire, doorUpperSill, doorArmrest, doorGrabHandle, doorLatchAlloy);

    // ------------------------------------------------------------------------
    // TWO-TONE A-PILLARS, OVERHEAD HEADER & BUGATTI CENTER REAR-VIEW MIRROR
    // ------------------------------------------------------------------------
    const leftPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.88, 0.06)), darkTrimMat);
    leftPillar.position.set(-0.66, 0.06, -0.54);
    leftPillar.rotation.set(0.34, 0, -0.08);
    const leftPillarBlue = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.84, 0.024)), bugattiBlueLeatherMat);
    leftPillarBlue.position.set(-0.635, 0.06, -0.52);
    leftPillarBlue.rotation.set(0.34, 0, -0.08);

    const rightPillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.88, 0.06)), darkTrimMat);
    rightPillar.position.set(0.92, 0.06, -0.54);
    rightPillar.rotation.set(0.34, 0, 0.08);
    const rightPillarBlue = new THREE.Mesh(track(new THREE.BoxGeometry(0.018, 0.84, 0.024)), bugattiBlueLeatherMat);
    rightPillarBlue.position.set(0.895, 0.06, -0.52);
    rightPillarBlue.rotation.set(0.34, 0, 0.08);

    const overheadShelf = new THREE.Mesh(track(new THREE.BoxGeometry(1.7, 0.06, 0.22)), graphiteSuedeMat);
    overheadShelf.position.set(0.14, 0.52, -0.34);
    g.add(leftPillar, leftPillarBlue, rightPillar, rightPillarBlue, overheadShelf);

    // Overhead Cabin Rear-View Mirror (angled sleek chamfered housing on roof stem)
    const ovMirStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 12)), darkTrimMat);
    ovMirStem.position.set(0.22, 0.43, -0.38);
    ovMirStem.rotation.x = 0.22;
    g.add(ovMirStem);

    const ovMirGroup = new THREE.Group();
    ovMirGroup.position.set(0.22, 0.355, -0.395);
    ovMirGroup.rotation.set(0.08, -0.18, 0);
    g.add(ovMirGroup);

    const ovMirHousing = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.215, 0.064, 0.018)),
      darkTrimMat
    );
    ovMirHousing.position.z = -0.008;
    const ovMirRim = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.204, 0.056, 0.004)),
      brushedAlloyMat
    );
    ovMirRim.position.z = 0.001;
    const ovMirPlaneGeo = track(new THREE.PlaneGeometry(0.194, 0.048));
    ovMirPlaneGeo.attributes.uv.setXY(0, 1 / 3, 1);
    ovMirPlaneGeo.attributes.uv.setXY(1, 2 / 3, 1);
    ovMirPlaneGeo.attributes.uv.setXY(2, 1 / 3, 0);
    ovMirPlaneGeo.attributes.uv.setXY(3, 2 / 3, 0);
    const ovMirGlass = new THREE.Mesh(
      ovMirPlaneGeo,
      track(
        new THREE.MeshBasicMaterial({
          map: mirTex,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      )
    );
    ovMirGlass.position.z = 0.0055;
    ovMirGroup.add(ovMirHousing, ovMirRim, ovMirGlass);

    // External Bus Side Mirrors (Left slice [0..1/3], Right slice [2/3..1])
    const mirLeftH = new THREE.Mesh(track(new THREE.BoxGeometry(0.115, 0.22, 0.04)), darkTrimMat);
    mirLeftH.position.set(-0.785, -0.02, -0.56);
    mirLeftH.rotation.y = 0.28;
    g.add(mirLeftH);

    const mirLeftPlane = track(new THREE.PlaneGeometry(0.098, 0.2));
    mirLeftPlane.attributes.uv.setXY(0, 0, 1);
    mirLeftPlane.attributes.uv.setXY(1, 1 / 3, 1);
    mirLeftPlane.attributes.uv.setXY(2, 0, 0);
    mirLeftPlane.attributes.uv.setXY(3, 1 / 3, 0);
    const mirLeftGlass = new THREE.Mesh(
      mirLeftPlane,
      track(
        new THREE.MeshBasicMaterial({
          map: mirTex,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      )
    );
    mirLeftGlass.position.set(-0.777, -0.02, -0.535);
    mirLeftGlass.rotation.y = 0.28;
    g.add(mirLeftGlass);

    const mirRightH = new THREE.Mesh(track(new THREE.BoxGeometry(0.115, 0.22, 0.04)), darkTrimMat);
    mirRightH.position.set(0.99, -0.02, -0.56);
    mirRightH.rotation.y = -0.32;
    g.add(mirRightH);

    const mirRightPlane = track(new THREE.PlaneGeometry(0.098, 0.2));
    mirRightPlane.attributes.uv.setXY(0, 2 / 3, 1);
    mirRightPlane.attributes.uv.setXY(1, 1, 1);
    mirRightPlane.attributes.uv.setXY(2, 2 / 3, 0);
    mirRightPlane.attributes.uv.setXY(3, 1, 0);
    const mirRightGlass = new THREE.Mesh(
      mirRightPlane,
      track(
        new THREE.MeshBasicMaterial({
          map: mirTex,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      )
    );
    mirRightGlass.position.set(0.98, -0.02, -0.535);
    mirRightGlass.rotation.y = -0.32;
    g.add(mirRightGlass);

    // Compact Slim Steering Column & Control Stalks behind the raised wheel
    const columnGroup = new THREE.Group();
    columnGroup.position.set(0, -0.194, -0.56);
    columnGroup.rotation.x = 0.2;
    g.add(columnGroup);

    const colShroud = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.025, 0.036, 0.19, 16)),
      darkTrimMat
    );
    colShroud.rotation.x = Math.PI / 2;
    colShroud.position.set(0, 0, -0.105);
    columnGroup.add(colShroud);

    const stalkLeftPivot = new THREE.Group();
    stalkLeftPivot.position.set(-0.026, 0.008, -0.056);
    columnGroup.add(stalkLeftPivot);
    const stalkLeftShaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0036, 0.0046, 0.09, 10)),
      darkTrimMat
    );
    stalkLeftShaft.rotation.z = Math.PI / 2 - 0.2;
    stalkLeftShaft.position.set(-0.045, 0.009, 0);
    const stalkLeftTip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0066, 0.0054, 0.032, 12)),
      subtleStitchMat
    );
    stalkLeftTip.rotation.z = Math.PI / 2 - 0.2;
    stalkLeftTip.position.set(-0.088, 0.018, 0);
    stalkLeftPivot.add(stalkLeftShaft, stalkLeftTip);

    const stalkRightPivot = new THREE.Group();
    stalkRightPivot.position.set(0.026, 0.008, -0.056);
    columnGroup.add(stalkRightPivot);
    const stalkRightShaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0036, 0.0046, 0.09, 10)),
      darkTrimMat
    );
    stalkRightShaft.rotation.z = -Math.PI / 2 + 0.2;
    stalkRightShaft.position.set(0.045, 0.009, 0);
    const stalkRightTip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0066, 0.0054, 0.032, 12)),
      subtleStitchMat
    );
    stalkRightTip.rotation.z = -Math.PI / 2 + 0.2;
    stalkRightTip.position.set(0.088, 0.018, 0);
    stalkRightPivot.add(stalkRightShaft, stalkRightTip);

    // Full Steering Wheel (100% visible bottom arc + Bugatti Sapphire Trim + In-Hub OLED)
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(0, -0.194, -0.56);
    wheelPivot.rotation.x = 0.2;
    g.add(wheelPivot);

    const wheelRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.146, 0.0132, 16, 48)),
      dashLeatherMat
    );
    const wheelAlloyAccentRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.134, 0.0018, 8, 48)),
      brushedAlloyMat
    );
    wheelAlloyAccentRing.position.z = 0.007;

    const topNotch = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0142, 0.0142, 0.007, 16)),
      bugattiBlueMetalMat
    );
    topNotch.rotation.z = Math.PI / 2;
    topNotch.position.set(0, 0.146, 0);

    for (const sy of [0.011, -0.011]) {
      const spL = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.007, 0.01)), brushedAlloyMat);
      spL.position.set(-0.102, sy, -0.003);
      const spR = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.007, 0.01)), brushedAlloyMat);
      spR.position.set(0.102, sy, -0.003);
      wheelPivot.add(spL, spR);
    }

    const spokeVL = new THREE.Mesh(track(new THREE.BoxGeometry(0.011, 0.096, 0.01)), brushedAlloyMat);
    spokeVL.position.set(-0.024, -0.09, -0.003);
    spokeVL.rotation.z = -0.18;
    const spokeVR = new THREE.Mesh(track(new THREE.BoxGeometry(0.011, 0.096, 0.01)), brushedAlloyMat);
    spokeVR.position.set(0.024, -0.09, -0.003);
    spokeVR.rotation.z = 0.18;
    const spokeVCenter = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.09, 0.008)), darkTrimMat);
    spokeVCenter.position.set(0, -0.09, -0.005);

    for (const ps of [-1, 1]) {
      const paddle = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.054, 0.005)), brushedAlloyMat);
      paddle.position.set(ps * 0.1, 0.024, -0.02);
      paddle.rotation.z = ps * -0.12;
      wheelPivot.add(paddle);
    }

    // Horizon-Stabilized Central In-Wheel OLED Display Module (Anti-Flicker Z clearance)
    const centerOledGroup = new THREE.Group();
    centerOledGroup.position.set(0, 0, 0.006);
    wheelPivot.add(centerOledGroup);

    const hubShape = new THREE.Shape();
    {
      const w = 0.154;
      const h = 0.102;
      const r = 0.023;
      const x0 = -w / 2;
      const y0 = -h / 2;
      hubShape.moveTo(x0 + r, y0);
      hubShape.lineTo(x0 + w - r, y0);
      hubShape.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
      hubShape.lineTo(x0 + w, y0 + h - r);
      hubShape.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
      hubShape.lineTo(x0 + r, y0 + h);
      hubShape.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
      hubShape.lineTo(x0, y0 + r);
      hubShape.quadraticCurveTo(x0, y0, x0 + r, y0);
    }
    const hubBezelGeo = track(
      new THREE.ExtrudeGeometry(hubShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.0035,
        bevelSize: 0.0035,
        bevelSegments: 2,
      })
    );
    const hubBezelMesh = new THREE.Mesh(hubBezelGeo, darkTrimMat);
    hubBezelMesh.position.z = -0.0165;
    centerOledGroup.add(hubBezelMesh);

    const hubTrimBezel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.144, 0.094, 0.003)),
      brushedAlloyMat
    );
    hubTrimBezel.position.z = 0.0015;
    centerOledGroup.add(hubTrimBezel);

    const oledScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.136, 0.086)),
      track(
        new THREE.MeshBasicMaterial({
          map: dashTex,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      )
    );
    oledScreen.position.z = 0.0075;
    centerOledGroup.add(oledScreen);

    // Soft Rounded Driver Gloves on 9:15 & 2:45 Wheel Grips
    const handL = createGlovedHand(-1, false, 'wheel');
    handL.position.set(-0.143, 0.002, 0.004);
    const handR = createGlovedHand(1, false, 'wheel');
    handR.position.set(0.143, 0.002, 0.004);

    wheelPivot.add(
      wheelRim,
      wheelAlloyAccentRing,
      topNotch,
      spokeVL,
      spokeVR,
      spokeVCenter,
      handL,
      handR
    );

    const wheelArms = createWheelArmRig(g, wheelPivot, handL, handR, {
      shoulderX: 0.16,
      shoulderY: -0.38,
      shoulderZ: -0.07,
      upperLen: 0.36,
      foreLen: 0.23,
      poleX: 0.16,
      poleY: -0.84,
      poleZ: -0.1,
      bendShift: 0.85,
    });

    const createWiperPivot = (px: number) => {
      const wp = new THREE.Group();
      wp.position.set(px, -0.37, -0.84);
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.009, 0.008)), rubberGripMat);
      blade.position.set(-0.17, 0.009, 0);
      wp.add(blade);
      g.add(wp);
      return wp;
    };
    const wiperL = createWiperPivot(-0.08);
    const wiperR = createWiperPivot(0.42);

    let mirAccum = 1;
    let dashAccum = 1;
    let wiperPhase = 0;

    return {
      group: g,
      applyTuning: (tuningInput) => {
        const t = tuningInput ?? LAB_BASE_VEHICLES.marshrutka;
        g.scale.setScalar(t.framing.scale);
        applySingleHandTuning(handL, 'marshrutka', 'left', t);
        applySingleHandTuning(handR, 'marshrutka', 'right', t);
        wheelArms.applyIK(t.ik.left, t.ik.right);
      },
      update: (tel, dt) => {
        wheelPivot.rotation.z = THREE.MathUtils.damp(wheelPivot.rotation.z, -tel.steerFiltered * 1.15, 14, dt);
        const armSteerZ = wheelPivot.rotation.z;
        centerOledGroup.rotation.z = -armSteerZ * 0.88;
        wheelArms.update();

        const targetSigZ = Math.abs(tel.steerFiltered) > 0.14 ? -tel.steerFiltered * 0.14 : 0;
        stalkLeftPivot.rotation.z = THREE.MathUtils.damp(stalkLeftPivot.rotation.z, targetSigZ, 12, dt);
        stalkLeftPivot.rotation.y = THREE.MathUtils.damp(stalkLeftPivot.rotation.y, tel.highBeam ? 0.12 : 0, 12, dt);
        const targetWipStalkZ = tel.weatherPreset === 'rain' ? -0.16 : tel.weatherPreset === 'wet' ? -0.08 : 0;
        stalkRightPivot.rotation.z = THREE.MathUtils.damp(stalkRightPivot.rotation.z, targetWipStalkZ, 10, dt);

        // Smooth gear selector tilt between Reverse, Park/Neutral, Drive
        const targetShiftX = tel.speedKmh < -0.5 ? -0.22 : Math.abs(tel.speedKmh) < 1 ? 0 : 0.18;
        gearSelectorPivot.rotation.x = THREE.MathUtils.damp(gearSelectorPivot.rotation.x, targetShiftX, 10, dt);

        const doorsActive = Boolean(tel.marshDoorOpen || tel.marshIsBoarding);
        doorKeyLedMat.color.setHex(doorsActive ? 0x34d399 : 0x60a5fa);

        g.position.set(0, -tel.throttle01 * 0.003 + tel.brake01 * 0.006, 0);
        g.rotation.z = THREE.MathUtils.damp(g.rotation.z, tel.steerFiltered * 0.014, 8, dt);

        if (tel.weatherPreset === 'rain' || tel.weatherPreset === 'wet') {
          wiperPhase += dt * (tel.weatherPreset === 'rain' ? 2.8 : 1.5);
          const sweep = (Math.sin(wiperPhase) * 0.5 + 0.5) * 1.26;
          wiperL.rotation.z = -0.05 - sweep;
          wiperR.rotation.z = -0.05 - sweep;
        } else {
          wiperL.rotation.z = THREE.MathUtils.damp(wiperL.rotation.z, -0.04, 8, dt);
          wiperR.rotation.z = THREE.MathUtils.damp(wiperR.rotation.z, -0.04, 8, dt);
        }

        mirAccum += dt;
        if (mirAccum >= 0.045) {
          mirAccum = 0;
          drawRearViewFeed(mirCtx, mirC.width, mirC.height, tel, false, true);
          mirTex.needsUpdate = true;
        }

        dashAccum += dt;
        if (dashAccum >= 0.045) {
          dashAccum = 0;
          const isBoarding = Boolean(tel.marshIsBoarding);
          const bTotal = tel.marshBoardTotal ?? 0;
          const bDone = tel.marshBoardedDone ?? 0;
          const bPct = clamp(tel.marshBoardingPct ?? 0, 0, 100);
          const paxOnboard = tel.marshPassengers ?? 0;
          const paxCap = tel.marshCapacity ?? 18;
          const waitingCount = tel.marshWaitingAtStop ?? 0;

          // 1) In-Wheel Central OLED Speedometer
          dashCtx.fillStyle = '#050811';
          dashCtx.fillRect(0, 0, dashC.width, dashC.height);
          dashCtx.strokeStyle = isBoarding ? '#34d399' : '#2563eb';
          dashCtx.lineWidth = 4;
          rr(dashCtx, 6, 6, dashC.width - 12, dashC.height - 12, 28);
          dashCtx.stroke();

          dashCtx.fillStyle = '#fbbf24';
          dashCtx.font = '800 24px "Orbitron", monospace';
          dashCtx.textAlign = 'left';
          dashCtx.fillText(`M-${tel.marshRouteNum || '7'}`, 26, 44);

          dashCtx.fillStyle = tel.marshDoorOpen || isBoarding ? '#34d399' : '#cbd5e1';
          dashCtx.font = '700 22px sans-serif';
          dashCtx.textAlign = 'center';
          dashCtx.fillText(
            tel.marshDoorOpen && !isBoarding ? 'ДВЕРИ ОТКРЫТЫ' : `САЛОН ${paxOnboard}/${paxCap}`,
            256,
            44
          );

          drawHighBeamIcon(dashCtx, 412, 36, 0.88, tel.highBeam);
          drawFuelIcon(dashCtx, 466, 36, 0.82, tel.fuelFraction < 0.18);

          dashCtx.fillStyle = '#f8fafc';
          dashCtx.font = '900 132px "Orbitron", monospace';
          dashCtx.textAlign = 'center';
          dashCtx.fillText(String(Math.abs(Math.round(tel.speedKmh))), 256, 188);

          dashCtx.fillStyle = '#64748b';
          dashCtx.font = '700 20px "Orbitron", sans-serif';
          dashCtx.fillText('КМ/Ч', 256, 224);

          if (isBoarding) {
            dashCtx.fillStyle = '#4ade80';
            dashCtx.font = '800 21px sans-serif';
            dashCtx.textAlign = 'left';
            const bText = bTotal > 0 ? `ЗАШЛО: ${bDone}/${bTotal}` : 'ПОСАДКА';
            dashCtx.fillText(bText, 26, 266);

            dashCtx.textAlign = 'right';
            dashCtx.fillText(`${Math.round(bPct)}%`, dashC.width - 26, 266);
            dashCtx.textAlign = 'left';

            dashCtx.fillStyle = '#0f172a';
            rr(dashCtx, 26, 278, dashC.width - 52, 16, 8);
            dashCtx.fill();
            const fillW = Math.max(16, ((dashC.width - 52) * bPct) / 100);
            dashCtx.fillStyle = '#34d399';
            rr(dashCtx, 26, 278, fillW, 16, 8);
            dashCtx.fill();
          } else {
            dashCtx.fillStyle = '#94a3b8';
            dashCtx.font = '600 19px sans-serif';
            dashCtx.textAlign = 'left';
            dashCtx.fillText(
              tel.marshStopLabel ? tel.marshStopLabel.slice(0, 22) : 'НА ЛИНИИ',
              26,
              268
            );
            if (waitingCount > 0) {
              dashCtx.fillStyle = '#fcd34d';
              dashCtx.font = '700 19px sans-serif';
              dashCtx.textAlign = 'right';
              dashCtx.fillText(`+${waitingCount}`, dashC.width - 26, 268);
              dashCtx.textAlign = 'left';
            }

            dashCtx.fillStyle = '#1e293b';
            rr(dashCtx, 26, 282, dashC.width - 52, 10, 5);
            dashCtx.fill();
            dashCtx.fillStyle = tel.fuelFraction < 0.18 ? '#f43f5e' : '#38bdf8';
            rr(dashCtx, 26, 282, Math.max(12, (dashC.width - 52) * clamp(tel.fuelFraction, 0, 1)), 10, 5);
            dashCtx.fill();
          }
          dashTex.needsUpdate = true;

          // 2) Right-Side MBUX Wide Multimedia & Cabin Console Screen (512x224)
          mediaCtx.fillStyle = '#050811';
          mediaCtx.fillRect(0, 0, mediaC.width, mediaC.height);
          mediaCtx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          mediaCtx.lineWidth = 2;
          rr(mediaCtx, 4, 4, mediaC.width - 8, mediaC.height - 8, 18);
          mediaCtx.stroke();

          // Top Strip: Route + Schedule Status
          mediaCtx.fillStyle = '#fbbf24';
          mediaCtx.font = '800 18px "Orbitron", monospace';
          mediaCtx.textAlign = 'left';
          mediaCtx.fillText(`М-${tel.marshRouteNum || '7'}`, 20, 32);

          mediaCtx.fillStyle = '#94a3b8';
          mediaCtx.font = '600 16px sans-serif';
          mediaCtx.fillText((tel.marshRouteTitle || 'ГОРОДСКОЙ РЕЙС').slice(0, 22), 78, 32);

          const schedDelta = tel.marshScheduleDeltaSec ?? 0;
          const schedLabel =
            schedDelta < -2 ? `${schedDelta}с` : schedDelta <= 4 ? 'В ГРАФИКЕ' : `+${schedDelta}с`;
          mediaCtx.fillStyle = schedDelta <= 4 ? '#34d399' : schedDelta <= 20 ? '#fbbf24' : '#f43f5e';
          mediaCtx.font = '700 16px "Orbitron", monospace';
          mediaCtx.textAlign = 'right';
          mediaCtx.fillText(schedLabel, mediaC.width - 20, 32);

          // Divider
          mediaCtx.fillStyle = 'rgba(148, 163, 184, 0.14)';
          mediaCtx.fillRect(18, 46, mediaC.width - 36, 1.5);

          // Left Card: Active Stop + Boarding Status
          mediaCtx.fillStyle = '#64748b';
          mediaCtx.font = '600 14px sans-serif';
          mediaCtx.textAlign = 'left';
          mediaCtx.fillText('СЛЕДУЮЩАЯ ОСТАНОВКА', 20, 74);

          mediaCtx.fillStyle = '#f8fafc';
          mediaCtx.font = '700 22px sans-serif';
          mediaCtx.fillText(
            (tel.marshStopLabel || 'Ожидайте диспетчера').slice(0, 22),
            20,
            104
          );

          if (isBoarding) {
            mediaCtx.fillStyle = '#34d399';
            mediaCtx.font = '700 17px sans-serif';
            mediaCtx.fillText(
              bTotal > 0 ? `Посадка: ${bDone} из ${bTotal}` : 'Открыта посадка',
              20,
              138
            );
            mediaCtx.fillStyle = '#0f172a';
            rr(mediaCtx, 20, 150, 286, 10, 5);
            mediaCtx.fill();
            mediaCtx.fillStyle = '#34d399';
            rr(mediaCtx, 20, 150, Math.max(12, (286 * bPct) / 100), 10, 5);
            mediaCtx.fill();
          } else {
            mediaCtx.fillStyle = '#cbd5e1';
            mediaCtx.font = '600 17px sans-serif';
            mediaCtx.fillText(
              `Салон: ${paxOnboard}/${paxCap}  ·  Ждут: +${waitingCount}`,
              20,
              142
            );
          }

          // Right Schematic Corridor Mini-View
          mediaCtx.fillStyle = '#0a101f';
          rr(mediaCtx, 326, 62, 166, 104, 10);
          mediaCtx.fill();
          mediaCtx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
          mediaCtx.lineWidth = 1.5;
          rr(mediaCtx, 326, 62, 166, 104, 10);
          mediaCtx.stroke();

          mediaCtx.strokeStyle = '#38bdf8';
          mediaCtx.lineWidth = 3;
          mediaCtx.beginPath();
          mediaCtx.moveTo(348, 148);
          mediaCtx.bezierCurveTo(378, 128, 434, 118, 468, 82);
          mediaCtx.stroke();

          mediaCtx.fillStyle = tel.marshDoorOpen ? '#34d399' : '#fbbf24';
          mediaCtx.beginPath();
          mediaCtx.arc(406, 124, 6, 0, TAU);
          mediaCtx.fill();

          mediaCtx.fillStyle = '#94a3b8';
          mediaCtx.font = '600 13px sans-serif';
          mediaCtx.fillText('КОРИДОР ЛИНИИ', 340, 82);

          // Bottom Footer: Cabin Climate + Doors + Fuel Reserve
          mediaCtx.fillStyle = 'rgba(148, 163, 184, 0.14)';
          mediaCtx.fillRect(18, 178, mediaC.width - 36, 1.5);

          mediaCtx.fillStyle = '#94a3b8';
          mediaCtx.font = '600 15px sans-serif';
          mediaCtx.fillText('КЛИМАТ 21.5°C', 20, 204);

          mediaCtx.fillStyle = doorsActive ? '#34d399' : '#94a3b8';
          mediaCtx.textAlign = 'center';
          mediaCtx.fillText(doorsActive ? 'ДВЕРИ ОТКРЫТЫ' : 'ДВЕРИ ЗАКРЫТЫ', 260, 204);

          const fuelPct = Math.round(clamp(tel.fuelFraction, 0, 1) * 100);
          mediaCtx.fillStyle = fuelPct < 18 ? '#f43f5e' : '#38bdf8';
          mediaCtx.textAlign = 'right';
          mediaCtx.fillText(`ТОПЛИВО ${fuelPct}%`, mediaC.width - 20, 204);

          mediaTex.needsUpdate = true;
        }
      },
    };
  };

  /* ========================================================================
     4. QUAD 4x4 ATV COCKPIT (Wide Tubular Bars, Handguards, Front Rack, LCD)
     ======================================================================== */
  const buildQuadInterior = (): BuiltInterior => {
    const g = new THREE.Group();
    const { canvas: dashC, tex: dashTex, ctx: dashCtx } = createCanvasTex(512, 320);
    const { canvas: mirC, tex: mirTex, ctx: mirCtx } = createCanvasTex(512, 192);

    // Front ATV Fender & Tubular Utility Rack below view
    const frontFender = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.04, 0.42)), bodyPaintMat);
    frontFender.position.set(0, -0.37, -0.84);
    frontFender.rotation.x = 0.18;
    g.add(frontFender);

    const rackFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.018, 0.022)), darkTrimMat);
    rackFront.position.set(0, -0.325, -0.96);
    const rackL = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.018, 0.34)), darkTrimMat);
    rackL.position.set(-0.37, -0.325, -0.8);
    const rackR = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.018, 0.34)), darkTrimMat);
    rackR.position.set(0.37, -0.325, -0.8);
    g.add(rackFront, rackL, rackR);

    // Steering Column & Rotating Handlebar Assembly
    const steerPivot = new THREE.Group();
    steerPivot.position.set(0, -0.255, -0.48);
    g.add(steerPivot);

    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.028, 0.24, 12)), darkTrimMat);
    stem.position.set(0, -0.09, -0.02);
    stem.rotation.x = -0.22;
    steerPivot.add(stem);

    // Wide ATV Crossbar & Foam Pad
    const mainBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 12)), brushedAlloyMat);
    mainBar.rotation.z = Math.PI / 2;
    mainBar.position.set(0, 0.025, 0);
    const crossBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 10)), brushedAlloyMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, 0.075, -0.01);
    const barPad = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.044, 0.048)), bodyPaintMat);
    barPad.position.set(0, 0.075, -0.01);
    steerPivot.add(mainBar, crossBar, barPad);

    // Rugged IP67 Off-Road LCD Pod
    const podHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.145, 0.036)), darkTrimMat);
    podHousing.position.set(0, 0.115, -0.09);
    podHousing.rotation.x = -0.36;
    steerPivot.add(podHousing);

    const podScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.195, 0.122)),
      track(new THREE.MeshBasicMaterial({ map: dashTex }))
    );
    podScreen.position.set(0, 0.115, -0.07);
    podScreen.rotation.x = -0.36;
    steerPivot.add(podScreen);

    // Grips, Barkbuster Handguards, Brake Lever, Gloved Hands & Mirrors
    ([-1, 1] as const).forEach((side) => {
      const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.135, 12)), rubberGripMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * 0.32, 0.025, 0.012);
      steerPivot.add(grip);

      const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.058, 0.025)), bodyPaintMat);
      guard.position.set(side * 0.33, 0.032, -0.052);
      guard.rotation.y = side * -0.18;
      steerPivot.add(guard);

      const hand = createGlovedHand(side, true, 'bar');
      hand.position.set(side * 0.31, 0.038, 0.022);
      g.userData[side === -1 ? 'labHandL' : 'labHandR'] = hand;
      steerPivot.add(hand);

      const stalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 8)), darkTrimMat);
      stalk.position.set(side * 0.25, 0.09, -0.02);
      stalk.rotation.z = side * -0.25;
      steerPivot.add(stalk);

      const mirH = new THREE.Mesh(track(new THREE.BoxGeometry(0.115, 0.072, 0.022)), darkTrimMat);
      mirH.position.set(side * 0.28, 0.15, -0.03);
      mirH.rotation.y = side * -0.24;
      steerPivot.add(mirH);

      const mPlane = track(new THREE.PlaneGeometry(0.102, 0.06));
      const u0 = side === -1 ? 0 : 0.5;
      const u1 = side === -1 ? 0.5 : 1;
      mPlane.attributes.uv.setXY(0, u0, 1);
      mPlane.attributes.uv.setXY(1, u1, 1);
      mPlane.attributes.uv.setXY(2, u0, 0);
      mPlane.attributes.uv.setXY(3, u1, 0);
      const mGlass = new THREE.Mesh(mPlane, track(new THREE.MeshBasicMaterial({ map: mirTex })));
      mGlass.position.set(side * 0.278, 0.15, -0.018);
      mGlass.rotation.y = side * -0.24;
      steerPivot.add(mGlass);
    });

    let mirAccum = 1;
    let dashAccum = 1;

    return {
      group: g,
      applyTuning: (tuningInput) => {
        const t = tuningInput ?? LAB_BASE_VEHICLES.quad;
        g.scale.setScalar(t.framing.scale);
        const hL = g.userData.labHandL as THREE.Group | undefined;
        const hR = g.userData.labHandR as THREE.Group | undefined;
        if (hL) applySingleHandTuning(hL, 'quad', 'left', t);
        if (hR) applySingleHandTuning(hR, 'quad', 'right', t);
      },
      update: (tel, dt) => {
        steerPivot.rotation.y = THREE.MathUtils.damp(steerPivot.rotation.y, -tel.steerFiltered * 0.42, 16, dt);
        g.position.set(0, -tel.throttle01 * 0.008 + tel.brake01 * 0.012, 0);
        g.rotation.z = THREE.MathUtils.damp(g.rotation.z, tel.steerFiltered * 0.04, 12, dt);

        mirAccum += dt;
        if (mirAccum >= 0.045) {
          mirAccum = 0;
          drawRearViewFeed(mirCtx, mirC.width, mirC.height, tel, false);
          mirTex.needsUpdate = true;
        }

        dashAccum += dt;
        if (dashAccum >= 0.04) {
          dashAccum = 0;
          dashCtx.fillStyle = '#07140d';
          dashCtx.fillRect(0, 0, dashC.width, dashC.height);
          dashCtx.strokeStyle = tel.neonHex || '#4ade80';
          dashCtx.lineWidth = 6;
          rr(dashCtx, 8, 8, dashC.width - 16, dashC.height - 16, 20);
          dashCtx.stroke();

          dashCtx.fillStyle = '#4ade80';
          dashCtx.font = '900 26px "Orbitron", sans-serif';
          dashCtx.textAlign = 'left';
          dashCtx.fillText('AWD 4x4', 28, 48);

          drawHighBeamIcon(dashCtx, 456, 44, 1.0, tel.highBeam);

          dashCtx.fillStyle = '#ecfdf5';
          dashCtx.font = '900 132px "Orbitron", monospace';
          dashCtx.textAlign = 'center';
          dashCtx.fillText(String(Math.abs(Math.round(tel.speedKmh))), 256, 178);

          dashCtx.fillStyle = '#86efac';
          dashCtx.font = '800 24px "Orbitron", sans-serif';
          dashCtx.fillText('КМ/Ч', 256, 238);

          drawFuelIcon(dashCtx, 50, 275, 0.9, tel.fuelFraction < 0.18);
          dashCtx.fillStyle = '#14532d';
          dashCtx.fillRect(85, 265, 385, 22);
          dashCtx.fillStyle = tel.fuelFraction < 0.18 ? '#f43f5e' : '#4ade80';
          dashCtx.fillRect(85, 265, 385 * clamp(tel.fuelFraction, 0, 1), 22);
          dashTex.needsUpdate = true;
        }
      },
    };
  };

  /* ========================================================================
     5. MOPED COCKPIT (Painted Scooter Cowl, Twin Retro Dials, Chrome Mirrors)
     ======================================================================== */
  const buildMopedInterior = (): BuiltInterior => {
    const g = new THREE.Group();
    const { canvas: dashC, tex: dashTex, ctx: dashCtx } = createCanvasTex(640, 288);
    const { canvas: mirC, tex: mirTex, ctx: mirCtx } = createCanvasTex(512, 192);

    const steerPivot = new THREE.Group();
    steerPivot.position.set(0, -0.24, -0.49);
    g.add(steerPivot);

    // Molded Painted Scooter Handlebar Fairing
    const cowl = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.115, 0.16)), bodyPaintMat);
    cowl.position.set(0, 0.055, -0.045);
    cowl.rotation.x = -0.28;
    steerPivot.add(cowl);

    // Compact Smoked Aero Wind Lip (low, below horizon!)
    const aeroLip = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.075, 0.012)),
      track(new THREE.MeshPhysicalMaterial({ color: 0x0f172a, transparent: true, opacity: 0.65, roughness: 0.12 }))
    );
    aeroLip.position.set(0, 0.125, -0.105);
    aeroLip.rotation.x = -0.48;
    steerPivot.add(aeroLip);

    // Retro Twin-Dial Gauge Panel
    const dialScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.24, 0.108)),
      track(new THREE.MeshBasicMaterial({ map: dashTex }))
    );
    dialScreen.position.set(0, 0.088, 0.015);
    dialScreen.rotation.x = -0.46;
    steerPivot.add(dialScreen);

    // Lower Leg Shield Glimpse
    const legApron = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.24, 0.06)), bodyPaintMat);
    legApron.position.set(0, -0.34, -0.66);
    legApron.rotation.x = 0.25;
    g.add(legApron);

    // Grips, Chrome Levers, Hands, Round Chrome Stalk Mirrors
    ([-1, 1] as const).forEach((side) => {
      const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.125, 12)), rubberGripMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * 0.28, 0.032, 0.012);
      steerPivot.add(grip);

      const lever = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.01, 0.014)), chromeMat);
      lever.position.set(side * 0.27, 0.03, -0.028);
      lever.rotation.y = side * -0.18;
      steerPivot.add(lever);

      const hand = createGlovedHand(side, false, 'bar');
      hand.position.set(side * 0.275, 0.044, 0.02);
      g.userData[side === -1 ? 'labHandL' : 'labHandR'] = hand;
      steerPivot.add(hand);

      const stalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8)), chromeMat);
      stalk.position.set(side * 0.22, 0.105, -0.015);
      stalk.rotation.z = side * -0.22;
      steerPivot.add(stalk);

      const mirCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 18)), chromeMat);
      mirCap.rotation.x = Math.PI / 2;
      mirCap.rotation.z = side * -0.22;
      mirCap.position.set(side * 0.25, 0.165, -0.02);
      steerPivot.add(mirCap);

      const mCircle = track(new THREE.CircleGeometry(0.043, 18));
      // remap UV to left or right half of mirTex
      const posAttr = mCircle.attributes.uv;
      for (let k = 0; k < posAttr.count; k++) {
        const u = posAttr.getX(k);
        posAttr.setX(k, side === -1 ? u * 0.5 : 0.5 + u * 0.5);
      }
      const mGlass = new THREE.Mesh(mCircle, track(new THREE.MeshBasicMaterial({ map: mirTex })));
      mGlass.position.set(side * 0.25, 0.165, -0.01);
      mGlass.rotation.y = side * -0.2;
      steerPivot.add(mGlass);
    });

    let mirAccum = 1;
    let dashAccum = 1;

    return {
      group: g,
      applyTuning: (tuningInput) => {
        const t = tuningInput ?? LAB_BASE_VEHICLES.moped;
        g.scale.setScalar(t.framing.scale);
        const hL = g.userData.labHandL as THREE.Group | undefined;
        const hR = g.userData.labHandR as THREE.Group | undefined;
        if (hL) applySingleHandTuning(hL, 'moped', 'left', t);
        if (hR) applySingleHandTuning(hR, 'moped', 'right', t);
      },
      update: (tel, dt) => {
        steerPivot.rotation.y = THREE.MathUtils.damp(steerPivot.rotation.y, -tel.steerFiltered * 0.44, 16, dt);
        g.position.set(0, -tel.throttle01 * 0.006 + tel.brake01 * 0.01, 0);
        g.rotation.z = THREE.MathUtils.damp(g.rotation.z, tel.leanAngle * 0.18, 12, dt);

        mirAccum += dt;
        if (mirAccum >= 0.045) {
          mirAccum = 0;
          drawRearViewFeed(mirCtx, mirC.width, mirC.height, tel, false);
          mirTex.needsUpdate = true;
        }

        dashAccum += dt;
        if (dashAccum >= 0.04) {
          dashAccum = 0;
          dashCtx.fillStyle = '#090e1a';
          dashCtx.fillRect(0, 0, dashC.width, dashC.height);
          dashCtx.strokeStyle = tel.neonHex || '#38bdf8';
          dashCtx.lineWidth = 6;
          rr(dashCtx, 8, 8, dashC.width - 16, dashC.height - 16, 48);
          dashCtx.stroke();

          // Left Analog Speedo Circle
          const cx = 205;
          const cy = 144;
          dashCtx.strokeStyle = '#1e293b';
          dashCtx.lineWidth = 10;
          dashCtx.beginPath();
          dashCtx.arc(cx, cy, 102, Math.PI * 0.75, Math.PI * 2.25);
          dashCtx.stroke();

          const spdNorm = clamp(Math.abs(tel.speedKmh) / Math.max(60, tel.maxSpeedKmh), 0, 1);
          const ang = Math.PI * 0.75 + spdNorm * Math.PI * 1.5;
          dashCtx.strokeStyle = '#38bdf8';
          dashCtx.lineWidth = 10;
          dashCtx.beginPath();
          dashCtx.arc(cx, cy, 102, Math.PI * 0.75, ang);
          dashCtx.stroke();

          // Needle
          dashCtx.strokeStyle = '#fb7185';
          dashCtx.lineWidth = 5;
          dashCtx.beginPath();
          dashCtx.moveTo(cx, cy);
          dashCtx.lineTo(cx + Math.cos(ang) * 84, cy + Math.sin(ang) * 84);
          dashCtx.stroke();

          dashCtx.fillStyle = '#ffffff';
          dashCtx.font = '900 56px "Orbitron", monospace';
          dashCtx.textAlign = 'center';
          dashCtx.fillText(String(Math.abs(Math.round(tel.speedKmh))), cx, cy + 54);

          // Right Fuel & Status Dial
          const fx = 465;
          const fy = 144;
          dashCtx.strokeStyle = '#334155';
          dashCtx.lineWidth = 8;
          dashCtx.beginPath();
          dashCtx.arc(fx, fy, 76, 0, TAU);
          dashCtx.stroke();

          drawHighBeamIcon(dashCtx, fx, fy - 24, 1.1, tel.highBeam);
          drawFuelIcon(dashCtx, fx - 38, fy + 28, 0.85, tel.fuelFraction < 0.18);
          dashCtx.fillStyle = tel.fuelFraction < 0.18 ? '#f43f5e' : '#10b981';
          dashCtx.fillRect(fx - 12, fy + 22, 62 * clamp(tel.fuelFraction, 0, 1), 12);

          dashTex.needsUpdate = true;
        }
      },
    };
  };

  /* ========================================================================
     6. E-SCOOTER COCKPIT (Slender Anodized Stem, T-Bar, OLED Capsule, Deck)
     ======================================================================== */
  const buildEscooterInterior = (): BuiltInterior => {
    const g = new THREE.Group();
    const { canvas: oledC, tex: oledTex, ctx: oledCtx } = createCanvasTex(448, 256);

    // Lower Deck Nose with Neon LED Side Edges Glimpsed Down Stem
    const deckNose = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.028, 0.44)), darkTrimMat);
    deckNose.position.set(0, -0.46, -0.58);
    g.add(deckNose);

    [-0.092, 0.092].forEach((nx) => {
      const ledRim = new THREE.Mesh(track(new THREE.BoxGeometry(0.01, 0.014, 0.42)), neonTrimMat);
      ledRim.position.set(nx, -0.456, -0.58);
      g.add(ledRim);
    });

    // Steering Column & T-Bar Pivot
    const steerPivot = new THREE.Group();
    steerPivot.position.set(0, -0.19, -0.46);
    g.add(steerPivot);

    const stemCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.019, 0.022, 0.34, 12)), darkTrimMat);
    stemCol.position.set(0, -0.14, -0.02);
    stemCol.rotation.x = -0.2;
    steerPivot.add(stemCol);

    const tBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.54, 12)), brushedAlloyMat);
    tBar.rotation.z = Math.PI / 2;
    tBar.position.set(0, 0.02, 0);
    steerPivot.add(tBar);

    // Center Compact Stem OLED Capsule
    const oledPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.075, 0.025)), darkTrimMat);
    oledPod.position.set(0, 0.048, -0.008);
    oledPod.rotation.x = -0.55;
    steerPivot.add(oledPod);

    const oledScreen = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.098, 0.062)),
      track(new THREE.MeshBasicMaterial({ map: oledTex }))
    );
    oledScreen.position.set(0, 0.056, 0.002);
    oledScreen.rotation.x = -0.55;
    steerPivot.add(oledScreen);

    // Red Anodized Brake Lever + Bell Ring + Grips + Hands
    const bell = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12)), chromeMat);
    bell.position.set(-0.14, 0.036, 0);
    steerPivot.add(bell);

    const redLever = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.01, 0.015)), brakeRedAccentMat);
    redLever.position.set(-0.21, 0.02, -0.03);
    redLever.rotation.y = 0.2;
    steerPivot.add(redLever);

    ([-1, 1] as const).forEach((side) => {
      const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.019, 0.019, 0.12, 12)), rubberGripMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * 0.22, 0.02, 0);
      steerPivot.add(grip);

      const hand = createGlovedHand(side, false, 'bar');
      hand.position.set(side * 0.215, 0.034, 0.012);
      g.userData[side === -1 ? 'labHandL' : 'labHandR'] = hand;
      steerPivot.add(hand);
    });

    let oledAccum = 1;

    return {
      group: g,
      applyTuning: (tuningInput) => {
        const t = tuningInput ?? LAB_BASE_VEHICLES.escooter;
        g.scale.setScalar(t.framing.scale);
        const hL = g.userData.labHandL as THREE.Group | undefined;
        const hR = g.userData.labHandR as THREE.Group | undefined;
        if (hL) applySingleHandTuning(hL, 'escooter', 'left', t);
        if (hR) applySingleHandTuning(hR, 'escooter', 'right', t);
      },
      update: (tel, dt) => {
        steerPivot.rotation.y = THREE.MathUtils.damp(steerPivot.rotation.y, -tel.steerFiltered * 0.48, 18, dt);
        g.rotation.z = THREE.MathUtils.damp(g.rotation.z, tel.leanAngle * 0.22, 12, dt);

        oledAccum += dt;
        if (oledAccum >= 0.045) {
          oledAccum = 0;
          oledCtx.fillStyle = '#030712';
          oledCtx.fillRect(0, 0, oledC.width, oledC.height);
          oledCtx.strokeStyle = tel.neonHex || '#00ffff';
          oledCtx.lineWidth = 6;
          rr(oledCtx, 8, 8, oledC.width - 16, oledC.height - 16, 26);
          oledCtx.stroke();

          oledCtx.fillStyle = '#ffffff';
          oledCtx.font = '900 128px "Orbitron", monospace';
          oledCtx.textAlign = 'center';
          oledCtx.fillText(String(Math.abs(Math.round(tel.speedKmh))), 224, 134);

          oledCtx.fillStyle = tel.neonHex || '#22d3ee';
          oledCtx.font = '800 24px "Orbitron", sans-serif';
          oledCtx.fillText(tel.isBoosting ? 'TURBO S+' : 'SPORT КМ/Ч', 224, 186);

          oledCtx.fillStyle = '#1e293b';
          oledCtx.fillRect(54, 212, 340, 18);
          oledCtx.fillStyle = '#22c55e';
          oledCtx.fillRect(54, 212, 340 * clamp(tel.fuelFraction, 0, 1), 18);

          drawHighBeamIcon(oledCtx, 48, 42, 0.9, tel.highBeam);
          oledTex.needsUpdate = true;
        }
      },
    };
  };

  /* ========================================================================
     7. SKATEBOARD VIEW (Curved Grip-Tape Deck Nose, Neon Rails, Wheels, Sneaker Toe)
     ======================================================================== */
  const buildSkateboardInterior = (): BuiltInterior => {
    const g = new THREE.Group();

    const boardPivot = new THREE.Group();
    boardPivot.position.set(0, -0.44, -0.62);
    g.add(boardPivot);

    const gripMat = track(
      new THREE.MeshStandardMaterial({
        map: gripTapeTex,
        color: 0x161922,
        roughness: 0.94,
        metalness: 0.05,
      })
    );
    const mapleMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xb47d4c,
        roughness: 0.56,
        metalness: 0.08,
      })
    );
    const shoeUpperMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.72,
        metalness: 0.1,
      })
    );
    const shoeSoleMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.85,
        metalness: 0.04,
      })
    );

    // Main Deck Body
    const deckMid = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.015, 0.44)), gripMat);
    deckMid.position.set(0, 0, 0.14);
    boardPivot.add(deckMid);

    // Curved Front Kicktail Nose
    const deckNose = new THREE.Mesh(track(new THREE.BoxGeometry(0.212, 0.015, 0.22)), gripMat);
    deckNose.position.set(0, 0.036, -0.17);
    deckNose.rotation.x = 0.34;
    boardPivot.add(deckNose);

    const noseTip = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.106, 0.106, 0.015, 16, 1, false, -Math.PI / 2, Math.PI)),
      gripMat
    );
    noseTip.rotation.set(0.34, 0, 0);
    noseTip.position.set(0, 0.072, -0.27);
    boardPivot.add(noseTip);

    // Painted Edge Rim + Neon Underglow Rails
    const deckSideRim = new THREE.Mesh(track(new THREE.BoxGeometry(0.226, 0.008, 0.44)), mapleMat);
    deckSideRim.position.set(0, -0.007, 0.14);
    boardPivot.add(deckSideRim);

    [-0.104, 0.104].forEach((rx) => {
      const neonRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.01, 0.012, 0.42)), neonTrimMat);
      neonRail.position.set(rx, -0.012, 0.08);
      boardPivot.add(neonRail);
    });

    // 4 Front Truck Mounting Bolts + Nose Neon Stripe
    const noseStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.004, 0.022)), bodyPaintMat);
    noseStripe.position.set(0, 0.011, -0.09);
    noseStripe.rotation.x = 0.2;
    boardPivot.add(noseStripe);

    for (const bx of [-0.032, 0.032]) {
      for (const bz of [-0.055, -0.005]) {
        const bolt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8)), chromeMat);
        bolt.position.set(bx, 0.009, bz);
        boardPivot.add(bolt);
      }
    }

    // Front Truck & Polyurethane Wheels (slightly visible beneath curved nose when carving!)
    const frontTruckPivot = new THREE.Group();
    frontTruckPivot.position.set(0, -0.032, -0.035);
    boardPivot.add(frontTruckPivot);

    const axle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.25, 10)), brushedAlloyMat);
    axle.rotation.z = Math.PI / 2;
    frontTruckPivot.add(axle);

    const wheelL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.034, 16)), bodyPaintMat);
    wheelL.rotation.z = Math.PI / 2;
    wheelL.position.set(-0.122, 0, 0);
    const wheelR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.034, 16)), bodyPaintMat);
    wheelR.rotation.z = Math.PI / 2;
    wheelR.position.set(0.122, 0, 0);
    frontTruckPivot.add(wheelL, wheelR);

    // Stylized Front Skate Sneaker Toe Cue near Center Bolts
    const sneakerGroup = new THREE.Group();
    sneakerGroup.position.set(-0.012, 0.034, 0.045);
    sneakerGroup.rotation.y = 0.48;
    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.02, 0.16)), shoeSoleMat);
    const upper = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.044, 0.145)), shoeUpperMat);
    upper.position.y = 0.026;
    const laceStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.094, 0.014, 0.08)), neonTrimMat);
    laceStripe.position.set(0, 0.046, -0.01);
    sneakerGroup.add(sole, upper, laceStripe);
    boardPivot.add(sneakerGroup);

    return {
      group: g,
      update: (tel, dt) => {
        // Organic skating reaction: carve lean, ollie pitch, kickflip roll, spin yaw
        const carveRoll = tel.leanAngle * 0.42;
        const ollieP = tel.skateOlliePitch ?? 0;
        const flipR = tel.skateFlipRoll ?? 0;
        const spinY = tel.skateSpinYaw ?? 0;
        boardPivot.rotation.set(
          THREE.MathUtils.damp(boardPivot.rotation.x, ollieP * 0.65, 16, dt),
          THREE.MathUtils.damp(boardPivot.rotation.y, spinY * 0.25 - tel.steerFiltered * 0.18, 16, dt),
          THREE.MathUtils.damp(boardPivot.rotation.z, carveRoll + flipR, 18, dt)
        );
        boardPivot.position.y = -0.44 + (tel.skateGrinding ? Math.sin(tel.timeSec * 42) * 0.004 : 0);
        frontTruckPivot.rotation.y = -tel.steerFiltered * 0.35;
      },
    };
  };

  /* ========================================================================
     LAZY REGISTRY & MANAGEMENT
     ======================================================================== */
  const built: Partial<Record<CockpitVehicleKind, BuiltInterior>> = {};
  const pendingTuning: Partial<Record<CockpitVehicleKind, VehicleHandTuning | null>> = {};
  let activeKind: CockpitVehicleKind | null = null;

  const ensureInterior = (kind: CockpitVehicleKind): BuiltInterior => {
    let entry = built[kind];
    if (!entry) {
      if (kind === 'car') entry = buildCarInterior();
      else if (kind === 'taxi') entry = buildTaxiInterior();
      else if (kind === 'marshrutka') entry = buildMarshrutkaInterior();
      else if (kind === 'quad') entry = buildQuadInterior();
      else if (kind === 'moped') entry = buildMopedInterior();
      else if (kind === 'escooter') entry = buildEscooterInterior();
      else entry = buildSkateboardInterior();
      entry.group.visible = false;
      cockpitGroup.add(entry.group);
      built[kind] = entry;
      if (pendingTuning[kind] !== undefined) {
        entry.applyTuning?.(pendingTuning[kind] ?? null);
      }
    }
    return entry;
  };

  return {
    cockpitGroup,
    setVisible: (kind) => {
      activeKind = kind;
      if (!kind) {
        cockpitGroup.visible = false;
        cabinLight.visible = false;
        for (const k of Object.keys(built) as CockpitVehicleKind[]) {
          const item = built[k];
          if (item) item.group.visible = false;
        }
        return;
      }
      cockpitGroup.visible = true;
      cabinLight.visible = kind === 'car' || kind === 'taxi' || kind === 'marshrutka';
      ensureInterior(kind);
      for (const k of Object.keys(built) as CockpitVehicleKind[]) {
        const item = built[k];
        if (item) item.group.visible = k === kind;
      }
    },
    applyTuning: (kind, tuning) => {
      pendingTuning[kind] = tuning;
      built[kind]?.applyTuning?.(tuning);
    },
    applyAllTuning: (map) => {
      const kinds: CockpitVehicleKind[] = [
        'car',
        'taxi',
        'marshrutka',
        'quad',
        'moped',
        'escooter',
      ];
      for (const k of kinds) {
        const t = map[k as LabVehicleId] ?? null;
        if (t !== null) {
          pendingTuning[k] = t;
          built[k]?.applyTuning?.(t);
        }
      }
    },
    update: (kind, tel, dt) => {
      if (activeKind !== kind) return;
      bodyPaintMat.color.set(tel.bodyHex || '#0ea5e9');
      neonTrimMat.color.set(tel.neonHex || '#00f2ff');
      warnLeftMat.color.setHex(tel.warnLeft ? 0xf43f5e : 0x1e293b);
      warnRightMat.color.setHex(tel.warnRight ? 0xf43f5e : 0x1e293b);
      const interior = ensureInterior(kind);
      interior.update(tel, dt);
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
