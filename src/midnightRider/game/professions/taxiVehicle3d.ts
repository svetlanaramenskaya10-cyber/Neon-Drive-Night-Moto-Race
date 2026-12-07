import * as THREE from 'three';
import { createCar3D, Car3DInstance } from '../neonDrift/car3d';
import type { TaxiTierId } from './types';

/* ============================================================================
 * 3D PLAYER TAXI VEHICLE RIG & PICKUP / DROPOFF BEACON
 * Wraps Car3DInstance sedans ('taxi_econ', 'taxi_cab', 'taxi_biz') rotated +PI
 * around Y so forward faces -Z in MidnightRiderApp's coordinate system.
 * Pre-builds/caches the 3 sedan tiers cleanly so swapping tariff never stalls FPS.
 * ============================================================================ */

export interface PlayerTaxiRig {
  rootGroup: THREE.Group;
  setTier: (tier: TaxiTierId) => void;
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

type SedanChassisKey = 'taxi_econ' | 'taxi_cab' | 'taxi_biz';

function tierToChassisKey(tier: TaxiTierId): SedanChassisKey {
  if (tier === 'economy') return 'taxi_econ';
  if (tier === 'comfort') return 'taxi_cab';
  return 'taxi_biz';
}

export function createPlayerTaxiRig(initialTier: TaxiTierId = 'economy'): PlayerTaxiRig {
  const rootGroup = new THREE.Group();
  rootGroup.rotation.order = 'YXZ';

  const specs: Record<SedanChassisKey, { body: string; neon: string; scale: number }> = {
    taxi_econ: { body: '#facc15', neon: '#fbbf24', scale: 1.01 },
    taxi_cab: { body: '#f8fafc', neon: '#38bdf8', scale: 1.03 },
    taxi_biz: { body: '#090d16', neon: '#fde047', scale: 1.05 },
  };

  const instances: Record<SedanChassisKey, Car3DInstance> = {
    taxi_econ: createCar3D('taxi_econ', specs.taxi_econ.body, specs.taxi_econ.neon, true, undefined, true),
    taxi_cab: createCar3D('taxi_cab', specs.taxi_cab.body, specs.taxi_cab.neon, true, undefined, true),
    taxi_biz: createCar3D('taxi_biz', specs.taxi_biz.body, specs.taxi_biz.neon, true, undefined, true),
  };

  for (const key of Object.keys(instances) as SedanChassisKey[]) {
    const car = instances[key];
    // Car3D faces +Z, MidnightRider forward is -Z
    car.group.rotation.y = Math.PI;
    car.group.scale.setScalar(specs[key].scale);
    car.group.visible = false;
    rootGroup.add(car.group);
  }

  let activeKey: SedanChassisKey = tierToChassisKey(initialTier);
  instances[activeKey].group.visible = true;

  let prevBrake = false;
  let prevRev = false;
  let doorOpen01 = 0;

  return {
    rootGroup,
    setTier: (tier: TaxiTierId) => {
      const nextKey = tierToChassisKey(tier);
      if (nextKey === activeKey) return;
      instances[activeKey].group.visible = false;
      activeKey = nextKey;
      instances[activeKey].group.visible = true;
    },
    updateVisuals: ({ speedKmh, steerAngle, pitchAngle, rollAngle, isBraking, doorOpen, dt }) => {
      const car3d = instances[activeKey];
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
      doorOpen01 = THREE.MathUtils.damp(doorOpen01, targetDoor, 7.2, dt);
      car3d.setPassengerDoorOpen?.(doorOpen01);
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
      instances.taxi_econ.dispose();
      instances.taxi_cab.dispose();
      instances.taxi_biz.dispose();
    },
  };
}

export interface TaxiBeaconRig {
  group: THREE.Group;
  update: (
    visible: boolean,
    worldX: number,
    worldZ: number,
    accentHex: string,
    isActiveExchange: boolean,
    elapsedSec: number
  ) => void;
  dispose: () => void;
}

export function createTaxiBeaconRig(): TaxiBeaconRig {
  const group = new THREE.Group();
  group.visible = false;

  const ringGeo = new THREE.RingGeometry(2.2, 2.85, 32);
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

  const innerGeo = new THREE.CircleGeometry(2.1, 28);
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

  const pillarGeo = new THREE.CylinderGeometry(1.15, 1.55, 6.0, 20, 1, true);
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
  pillarMesh.position.y = 3.0;
  group.add(pillarMesh);

  return {
    group,
    update: (visible, worldX, worldZ, accentHex, isActiveExchange, elapsedSec) => {
      group.visible = visible;
      if (!visible) return;
      group.position.set(worldX, 0, worldZ);

      const targetHex = isActiveExchange ? '#22c55e' : accentHex || '#facc15';
      ringMat.color.set(targetHex);
      innerMat.color.set(targetHex);
      pillarMat.color.set(targetHex);

      const pulse = 1 + Math.sin(elapsedSec * (isActiveExchange ? 8 : 3.6)) * 0.08;
      ringMesh.scale.setScalar(pulse);
      innerMat.opacity = isActiveExchange ? 0.28 : 0.14;
      pillarMat.opacity = isActiveExchange ? 0.24 : 0.11;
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
