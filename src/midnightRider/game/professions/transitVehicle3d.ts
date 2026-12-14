import * as THREE from 'three';
import { createCar3D, Car3DInstance } from '../neonDrift/car3d';

/* ============================================================================
 * 3D MARSHRUTKA VEHICLE RIG & STOP BEACON RING
 * Wraps Car3DInstance ('gazelle_marshrutka') rotated +PI around Y so its nose
 * faces -Z in MidnightRiderApp's bike/camera coordinate frame.
 * ============================================================================ */

export interface PlayerMarshrutkaRig {
  rootGroup: THREE.Group;
  car3d: Car3DInstance;
  setRoute: (routeId: string) => void;
  updateVisuals: (params: {
    speedKmh: number;
    steerAngle: number;
    pitchAngle: number;
    rollAngle: number;
    isBraking: boolean;
    doorOpen?: boolean;
    dt: number;
  }) => void;
  dispose: () => void;
}

export function createPlayerMarshrutkaRig(routeId: string): PlayerMarshrutkaRig {
  const rootGroup = new THREE.Group();
  rootGroup.rotation.order = 'YXZ';

  // Gazelle marshrutka chassis with illuminated LED route placard ('M-7', 'M-19', etc.)
  const car3d = createCar3D(
    'gazelle_marshrutka',
    '#fef3c7',
    '#f59e0b',
    true,
    undefined,
    true,
    routeId
  );

  // IMPORTANT: Car3D models face +Z while MidnightRiderApp forward is -Z!
  // Rotate +PI around Y so windshield/headlights point directly down -Z.
  car3d.group.rotation.y = Math.PI;
  car3d.group.scale.setScalar(1.03);
  rootGroup.add(car3d.group);

  let prevBrake = false;
  let prevRev = false;
  let doorOpen01 = 0;

  return {
    rootGroup,
    car3d,
    setRoute: (nextRouteId: string) => {
      car3d.setTransitRoute?.(nextRouteId);
    },
    updateVisuals: ({ speedKmh, steerAngle, pitchAngle, rollAngle, isBraking, doorOpen, dt }) => {
      const brakingNow = isBraking || Math.abs(speedKmh) < 1.5;
      if (brakingNow !== prevBrake) {
        prevBrake = brakingNow;
        car3d.setBrakeLights(brakingNow);
      }
      const revNow = speedKmh < -0.5;
      if (revNow !== prevRev) {
        prevRev = revNow;
        car3d.setReverseLights?.(revNow);
      }
      const targetDoor = doorOpen ? 1 : 0;
      doorOpen01 = THREE.MathUtils.damp(doorOpen01, targetDoor, 6.2, dt);
      car3d.setPassengerDoorOpen?.(doorOpen01);
      // Because car3d.group is rotated 180deg inside rootGroup, invert steer & roll so wheels turn visually into turns
      car3d.updateVisuals({
        forwardSpeed: speedKmh / 3.6,
        steerAngle: Math.max(-0.42, Math.min(0.42, -steerAngle * 0.9)),
        pitch: -pitchAngle * 0.45,
        roll: -rollAngle * 0.22,
        nitroActive: false,
        shieldActive: false,
        dt,
      });
    },
    dispose: () => {
      car3d.dispose();
    },
  };
}

export interface TransitStopBeaconRig {
  group: THREE.Group;
  update: (
    visible: boolean,
    worldX: number,
    worldZ: number,
    accentHex: string,
    isBoarding: boolean,
    elapsedSec: number
  ) => void;
  dispose: () => void;
}

export function createTransitStopBeaconRig(): TransitStopBeaconRig {
  const group = new THREE.Group();
  group.visible = false;

  const ringGeo = new THREE.RingGeometry(2.6, 3.35, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.06;
  group.add(ringMesh);

  const innerGeo = new THREE.CircleGeometry(2.45, 32);
  innerGeo.rotateX(-Math.PI / 2);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.position.y = 0.04;
  group.add(innerMesh);

  const pillarGeo = new THREE.CylinderGeometry(1.45, 1.85, 6.5, 24, 1, true);
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
  pillarMesh.position.y = 3.25;
  group.add(pillarMesh);

  return {
    group,
    update: (visible, worldX, worldZ, accentHex, isBoarding, elapsedSec) => {
      group.visible = visible;
      if (!visible) return;
      group.position.set(worldX, 0, worldZ);

      const targetHex = isBoarding ? '#22c55e' : accentHex || '#facc15';
      ringMat.color.set(targetHex);
      innerMat.color.set(targetHex);
      pillarMat.color.set(targetHex);

      const pulse = 1 + Math.sin(elapsedSec * (isBoarding ? 8 : 3.6)) * 0.08;
      ringMesh.scale.setScalar(pulse);
      innerMat.opacity = isBoarding ? 0.28 : 0.14;
      pillarMat.opacity = isBoarding ? 0.24 : 0.11;
    },
    dispose: () => {
      ringGeo.dispose();
      ringMat.dispose();
      innerGeo.dispose();
      innerMat.dispose();
      pillarGeo.dispose();
      pillarMat.dispose();
    },
  };
}

const _wfBaseColor = new THREE.Color();
const _wfNearColor = new THREE.Color('#22c55e');
const _wfWorkColor = new THREE.Color();
const _wfSpineColor = new THREE.Color();
const _wfWhite = new THREE.Color('#ffffff');

export interface WayfinderArrowRig {
  group: THREE.Group;
  update: (
    visible: boolean,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    targetX: number,
    targetZ: number,
    cameraYaw: number,
    accentHex: string,
    elapsedSec: number,
    scaleMult?: number,
    tiltPitchRad?: number
  ) => void;
  dispose: () => void;
}

function formatWayfinderDist(distMeters: number): string {
  if (distMeters >= 1000) {
    return `${(distMeters / 1000).toFixed(1)} км`;
  }
  if (distMeters >= 100) {
    return `${Math.round(distMeters / 5) * 5} м`;
  }
  return `${Math.max(2, Math.round(distMeters))} м`;
}

export function createWayfinderArrowRig(): WayfinderArrowRig {
  const group = new THREE.Group();
  group.visible = false;

  // Tilt plane pitched ~31° toward the chase camera so the entire arrow silhouette reads top-down
  const tiltPivot = new THREE.Group();
  tiltPivot.rotation.order = 'YXZ';
  tiltPivot.rotation.x = 0.54;
  group.add(tiltPivot);

  const spinGroup = new THREE.Group();
  tiltPivot.add(spinGroup);

  // 1. Dark Obsidian Contrast Frame / Rim (separates arrow from night sky & bright signs)
  const rimShape = new THREE.Shape();
  rimShape.moveTo(0, -0.58);
  rimShape.lineTo(-0.22, -0.74);
  rimShape.lineTo(-0.18, 0.02);
  rimShape.lineTo(-0.56, -0.08);
  rimShape.lineTo(0, 0.86);
  rimShape.lineTo(0.56, -0.08);
  rimShape.lineTo(0.18, 0.02);
  rimShape.lineTo(0.22, -0.74);
  rimShape.closePath();

  const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    bevelSegments: 2,
  });
  rimGeo.translate(0, 0, -0.07);
  rimGeo.rotateX(-Math.PI / 2);

  const rimMat = new THREE.MeshStandardMaterial({
    color: '#070b16',
    roughness: 0.55,
    metalness: 0.32,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  spinGroup.add(rimMesh);

  // 2. Main Volumetric Lit Arrow Body (long shaft + swept wings + sharp arrowhead)
  const coreShape = new THREE.Shape();
  coreShape.moveTo(0, -0.52);
  coreShape.lineTo(-0.165, -0.67);
  coreShape.lineTo(-0.125, 0.06);
  coreShape.lineTo(-0.46, -0.02);
  coreShape.lineTo(0, 0.78);
  coreShape.lineTo(0.46, -0.02);
  coreShape.lineTo(0.125, 0.06);
  coreShape.lineTo(0.165, -0.67);
  coreShape.closePath();

  const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSize: 0.028,
    bevelThickness: 0.038,
    bevelSegments: 2,
  });
  coreGeo.translate(0, 0, -0.06);
  coreGeo.rotateX(-Math.PI / 2);

  const coreMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#22d3ee',
    emissiveIntensity: 0.46,
    roughness: 0.24,
    metalness: 0.18,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  spinGroup.add(coreMesh);

  // 3. Raised Central Spine Ridge highlighting forward axis toward the sharp tip
  const spineShape = new THREE.Shape();
  spineShape.moveTo(-0.048, -0.54);
  spineShape.lineTo(-0.048, 0.24);
  spineShape.lineTo(0, 0.68);
  spineShape.lineTo(0.048, 0.24);
  spineShape.lineTo(0.048, -0.54);
  spineShape.closePath();

  const spineGeo = new THREE.ExtrudeGeometry(spineShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSize: 0.014,
    bevelThickness: 0.018,
    bevelSegments: 1,
  });
  spineGeo.translate(0, 0, 0.085);
  spineGeo.rotateX(-Math.PI / 2);

  const spineMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    emissive: '#7dd3fc',
    emissiveIntensity: 0.62,
    roughness: 0.18,
    metalness: 0.24,
  });
  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  spinGroup.add(spineMesh);

  // 4. Subtle Directional Halo Ring under the volumetric body
  const haloRingGeo = new THREE.RingGeometry(0.68, 0.78, 32);
  haloRingGeo.rotateX(-Math.PI / 2);
  const haloRingMat = new THREE.MeshBasicMaterial({
    color: '#22d3ee',
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
  haloRing.position.y = -0.11;
  spinGroup.add(haloRing);

  // 5. Floating Upright Distance Badge Sprite ("240 м")
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 192;
  badgeCanvas.height = 68;
  const badgeCtx = badgeCanvas.getContext('2d');
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  badgeTex.minFilter = THREE.LinearFilter;
  badgeTex.magFilter = THREE.LinearFilter;

  const badgeMat = new THREE.SpriteMaterial({
    map: badgeTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const badgeSprite = new THREE.Sprite(badgeMat);
  badgeSprite.position.set(0, 0.68, 0);
  badgeSprite.scale.set(1.12, 0.4, 1);
  badgeSprite.renderOrder = 6;
  group.add(badgeSprite);

  let lastBadgeKey = '';

  const redrawBadge = (distText: string, borderColorHex: string, nearBadge: boolean) => {
    if (!badgeCtx) return;
    const key = `${distText}|${borderColorHex}|${nearBadge ? 1 : 0}`;
    if (key === lastBadgeKey) return;
    lastBadgeKey = key;

    const w = badgeCanvas.width;
    const h = badgeCanvas.height;
    badgeCtx.clearRect(0, 0, w, h);

    const pad = 4;
    const rw = w - pad * 2;
    const rh = h - pad * 2;
    const r = 18;

    badgeCtx.beginPath();
    badgeCtx.moveTo(pad + r, pad);
    badgeCtx.lineTo(pad + rw - r, pad);
    badgeCtx.quadraticCurveTo(pad + rw, pad, pad + rw, pad + r);
    badgeCtx.lineTo(pad + rw, pad + rh - r);
    badgeCtx.quadraticCurveTo(pad + rw, pad + rh, pad + rw - r, pad + rh);
    badgeCtx.lineTo(pad + r, pad + rh);
    badgeCtx.quadraticCurveTo(pad, pad + rh, pad, pad + rh - r);
    badgeCtx.lineTo(pad, pad + r);
    badgeCtx.quadraticCurveTo(pad, pad, pad + r, pad);
    badgeCtx.closePath();

    badgeCtx.fillStyle = nearBadge ? 'rgba(6, 26, 20, 0.92)' : 'rgba(7, 11, 24, 0.9)';
    badgeCtx.fill();
    badgeCtx.lineWidth = 3.5;
    badgeCtx.strokeStyle = borderColorHex;
    badgeCtx.stroke();

    badgeCtx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
    badgeCtx.textAlign = 'center';
    badgeCtx.textBaseline = 'middle';
    badgeCtx.fillStyle = nearBadge ? '#bbf7d0' : '#f8fafc';
    badgeCtx.fillText(distText, w / 2, h / 2 + 1);

    badgeTex.needsUpdate = true;
  };

  return {
    group,
    update: (
      visible,
      anchorX,
      anchorY,
      anchorZ,
      targetX,
      targetZ,
      cameraYaw,
      accentHex,
      elapsedSec,
      scaleMult = 1.0,
      tiltPitchRad = 0.54
    ) => {
      group.visible = visible;
      if (!visible) return;

      const dx = targetX - anchorX;
      const dz = targetZ - anchorZ;
      const distMeters = Math.hypot(dx, dz);
      if (distMeters < 1.5) {
        group.visible = false;
        return;
      }

      // Smooth proximity progression below 90 meters: faster pulse + shift to emerald arrival tone
      const near01 = Math.max(0, Math.min(1, 1 - (distMeters - 8) / 82));
      const pulseSpeed = 3.6 + near01 * 5.0;
      const bob = Math.sin(elapsedSec * pulseSpeed) * (0.055 + near01 * 0.045) * scaleMult;

      group.position.set(anchorX, anchorY + bob, anchorZ);
      group.scale.setScalar(scaleMult);

      const targetYaw = Math.atan2(-dx, -dz);
      tiltPivot.rotation.x = tiltPitchRad;
      tiltPivot.rotation.y = cameraYaw;
      spinGroup.rotation.y = targetYaw - cameraYaw;

      const pulseScale = 1 + Math.sin(elapsedSec * pulseSpeed) * (0.04 + near01 * 0.08);
      spinGroup.scale.setScalar(pulseScale);

      _wfBaseColor.set(accentHex || '#22d3ee');
      _wfWorkColor.copy(_wfBaseColor).lerp(_wfNearColor, near01);
      _wfSpineColor.copy(_wfWorkColor).lerp(_wfWhite, 0.45);

      coreMat.color.copy(_wfWorkColor);
      coreMat.emissive.copy(_wfWorkColor);
      coreMat.emissiveIntensity = 0.44 + near01 * 0.24;

      spineMat.color.copy(_wfSpineColor);
      spineMat.emissive.copy(_wfSpineColor);
      spineMat.emissiveIntensity = 0.58 + near01 * 0.26;

      haloRingMat.color.copy(_wfWorkColor);
      haloRingMat.opacity = 0.3 + near01 * 0.22;
      haloRing.scale.setScalar(1 + Math.sin(elapsedSec * (pulseSpeed + 1.2)) * 0.07);

      const distLabel = formatWayfinderDist(distMeters);
      const badgeBorderHex = `#${_wfWorkColor.getHexString()}`;
      redrawBadge(distLabel, badgeBorderHex, near01 > 0.55);
    },
    dispose: () => {
      rimGeo.dispose();
      rimMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      spineGeo.dispose();
      spineMat.dispose();
      haloRingGeo.dispose();
      haloRingMat.dispose();
      badgeTex.dispose();
      badgeMat.dispose();
    },
  };
}
