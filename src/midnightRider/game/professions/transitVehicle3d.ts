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

export interface WayfinderArrowRig {
  group: THREE.Group;
  update: (
    visible: boolean,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    targetX: number,
    targetZ: number,
    accentHex: string,
    elapsedSec: number
  ) => void;
  dispose: () => void;
}

export function createWayfinderArrowRig(): WayfinderArrowRig {
  const group = new THREE.Group();
  group.visible = false;

  const arrowShape = new THREE.Shape();
  // Pointing along -Z once rotated -PI/2 on X
  arrowShape.moveTo(0, 0.56);
  arrowShape.lineTo(0.42, -0.34);
  arrowShape.lineTo(0, -0.14);
  arrowShape.lineTo(-0.42, -0.34);
  arrowShape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(arrowShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    bevelSegments: 1,
  });
  extrudeGeo.rotateX(-Math.PI / 2);

  const coreMat = new THREE.MeshBasicMaterial({
    color: '#4ade80',
    transparent: true,
    opacity: 0.92,
  });
  const arrowMesh = new THREE.Mesh(extrudeGeo, coreMat);
  group.add(arrowMesh);

  const haloRingGeo = new THREE.RingGeometry(0.5, 0.62, 24);
  haloRingGeo.rotateX(-Math.PI / 2);
  const haloRingMat = new THREE.MeshBasicMaterial({
    color: '#4ade80',
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
  });
  const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
  haloRing.position.y = -0.05;
  group.add(haloRing);

  return {
    group,
    update: (visible, anchorX, anchorY, anchorZ, targetX, targetZ, accentHex, elapsedSec) => {
      group.visible = visible;
      if (!visible) return;
      const dx = targetX - anchorX;
      const dz = targetZ - anchorZ;
      if (dx * dx + dz * dz < 1) {
        group.visible = false;
        return;
      }
      const bob = Math.sin(elapsedSec * 4.2) * 0.07;
      group.position.set(anchorX, anchorY + bob, anchorZ);
      group.rotation.y = Math.atan2(-dx, -dz);
      coreMat.color.set(accentHex || '#4ade80');
      haloRingMat.color.set(accentHex || '#4ade80');
      haloRing.scale.setScalar(1 + Math.sin(elapsedSec * 5.0) * 0.08);
    },
    dispose: () => {
      extrudeGeo.dispose();
      coreMat.dispose();
      haloRingGeo.dispose();
      haloRingMat.dispose();
    },
  };
}
