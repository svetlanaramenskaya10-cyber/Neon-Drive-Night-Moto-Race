import * as THREE from 'three';
import {
  ActiveSpeedBumpRef,
  evalRoadElevationAt,
  setActiveSpeedBumps,
} from '../roadCurve';
import type { TransitObstacleKind, TransitObstacleSpec } from './types';

/* ============================================================================
 * POOLED 3D TRANSIT ROUTE OBSTACLES & ROAD EVENTS RIG
 * Pre-allocates stylized low-draw-call Three.js meshes for:
 *  - roadwork_closure (jersey barriers + flashing arrow sign + knockable cones)
 *  - parked_truck (box delivery truck blocking outer lane w/ hazard lights)
 *  - traffic_jam_accident (2-car fender-bender + warning triangle + cones)
 *  - stop_approach_chicane (cone taper narrowing road before a stop)
 *  - speed_bump (yellow-black molded speed bump + roadside warning sign)
 * ============================================================================ */

interface ConeBody {
  mesh: THREE.Mesh;
  active: boolean;
  baseX: number;
  baseY: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  knocked: boolean;
}

interface SolidObb {
  worldX: number;
  worldZ: number;
  headingYaw: number;
  halfWidth: number;
  halfLength: number;
  label: string;
}

interface ObstacleSlot {
  group: THREE.Group;
  kind: TransitObstacleKind;
  active: boolean;
  spec: TransitObstacleSpec | null;
  hazardMeshes: THREE.Mesh[];
  arrowBeacons: THREE.Mesh[];
  cones: ConeBody[];
  solidObbs: SolidObb[];
  bumpRef: ActiveSpeedBumpRef | null;
  bumpCooldown: number;
}

export interface RouteObstacleUpdateOutcome {
  hitSolid: boolean;
  hitLabel: string;
  pushX: number;
  pushZ: number;
  normalX: number;
  normalZ: number;
  coneKnockedCount: number;
  speedBumpHit: boolean;
  speedBumpExceeded: boolean;
  speedBumpLabel: string;
  activeWarning: string | null;
}

export interface AiObstacleAvoidanceInfo {
  hasObstacleAhead: boolean;
  isSpeedBump: boolean;
  blockedOuterLane: boolean;
  blockedMidLane: boolean;
  distMeters: number;
}

export interface RouteObstacleRig {
  syncRouteObstacles: (obstacles: TransitObstacleSpec[]) => void;
  updateAndCheck: (params: {
    playerX: number;
    playerZ: number;
    playerHeadingYaw: number;
    speedKmh: number;
    halfWidth: number;
    halfLength: number;
    dt: number;
    elapsedSec: number;
  }) => RouteObstacleUpdateOutcome;
  queryAiAvoidance: (
    axis: 'ns' | 'ew',
    gridLine: number,
    travelSign: -1 | 1,
    alongCoord: number
  ) => AiObstacleAvoidanceInfo;
  clear: () => void;
  dispose: () => void;
}

function getWarningCopyForKind(kind: TransitObstacleKind): string {
  switch (kind) {
    case 'roadwork_closure':
      return 'Впереди дорожные работы · перестройтесь левее';
    case 'parked_truck':
      return 'Припаркованный грузовик на полосе · объезд слева';
    case 'traffic_jam_accident':
      return 'ДТП / затор впереди · снизьте скорость';
    case 'stop_approach_chicane':
      return 'Сужение проезжей части перед остановкой';
    case 'speed_bump':
      return 'Лежачий полицейский · снизьте до 32 км/ч';
  }
}

export function createRouteObstacleRig(parentGroup: THREE.Object3D): RouteObstacleRig {
  const root = new THREE.Group();
  parentGroup.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared geometries & materials
  const coneGeo = track(new THREE.ConeGeometry(0.24, 0.72, 10));
  coneGeo.translate(0, 0.36, 0);
  const coneStripeGeo = track(new THREE.CylinderGeometry(0.145, 0.185, 0.18, 10));
  coneStripeGeo.translate(0, 0.42, 0);

  const coneMat = track(
    new THREE.MeshStandardMaterial({ color: 0xea6a18, roughness: 0.7, metalness: 0.04 })
  );
  const whiteStripeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      emissive: 0x64748b,
      emissiveIntensity: 0.1,
      roughness: 0.7,
    })
  );
  const barrierOrangeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.65 })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.42 })
  );
  const rubberMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
  );
  const yellowBumpMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xebb815,
      emissive: 0x926506,
      emissiveIntensity: 0.12,
      roughness: 0.68,
    })
  );
  const signBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.22,
      roughness: 0.55,
    })
  );
  const truckCabMat = track(
    new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.52, metalness: 0.16 })
  );
  const truckBoxMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.64, metalness: 0.08 })
  );
  const truckStripeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 })
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.24, metalness: 0.55 })
  );
  const carRedMat = track(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 })
  );
  const carSilverMat = track(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.44, metalness: 0.45 })
  );
  const triangleRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff2a44,
      emissive: 0xff1e38,
      emissiveIntensity: 0.36,
      roughness: 0.45,
    })
  );
  const amberFlashMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffb800,
      emissive: 0xffa200,
      emissiveIntensity: 0.85,
      roughness: 0.35,
    })
  );

  const barrierGeo = track(new THREE.BoxGeometry(1.7, 0.86, 0.48));
  const signBoardGeo = track(new THREE.BoxGeometry(2.1, 1.05, 0.14));
  const beaconBoxGeo = track(new THREE.BoxGeometry(0.24, 0.22, 0.18));
  const wheelCylGeo = track(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12));
  wheelCylGeo.rotateZ(Math.PI / 2);

  const slots: ObstacleSlot[] = [];

  const createConeMesh = (): THREE.Mesh => {
    const c = new THREE.Mesh(coneGeo, coneMat);
    const s = new THREE.Mesh(coneStripeGeo, whiteStripeMat);
    c.add(s);
    c.visible = false;
    root.add(c);
    return c;
  };

  const makeCones = (count: number): ConeBody[] => {
    const arr: ConeBody[] = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        mesh: createConeMesh(),
        active: false,
        baseX: 0,
        baseY: 0,
        baseZ: 0,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotZ: 0,
        knocked: false,
      });
    }
    return arr;
  };

  // Pool builders
  const buildRoadworkSlot = (kind: 'roadwork_closure' | 'stop_approach_chicane'): ObstacleSlot => {
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);

    const arrowBeacons: THREE.Mesh[] = [];
    const barrier1 = new THREE.Mesh(barrierGeo, barrierOrangeMat);
    barrier1.position.set(0, 0.43, 1.4);
    const bStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.72, 0.2, 0.5)),
      whiteStripeMat
    );
    bStripe.position.y = 0.14;
    barrier1.add(bStripe);
    group.add(barrier1);

    if (kind === 'roadwork_closure') {
      const barrier2 = new THREE.Mesh(barrierGeo, barrierOrangeMat);
      barrier2.position.set(0, 0.43, -3.2);
      const bStripe2 = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.72, 0.2, 0.5)),
        whiteStripeMat
      );
      bStripe2.position.y = 0.14;
      barrier2.add(bStripe2);
      group.add(barrier2);

      // Flashing amber work trailer board
      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8)),
        darkMetalMat
      );
      post.position.set(0.3, 1.1, -0.8);
      group.add(post);

      const board = new THREE.Mesh(signBoardGeo, darkMetalMat);
      board.position.set(0.3, 2.25, -0.8);
      group.add(board);

      for (let k = -1; k <= 1; k++) {
        const b = new THREE.Mesh(beaconBoxGeo, amberFlashMat);
        b.position.set(0.3 + k * 0.62, 2.25, -0.71);
        group.add(b);
        arrowBeacons.push(b);
      }
    } else {
      const bTop = new THREE.Mesh(beaconBoxGeo, amberFlashMat);
      bTop.position.set(0, 1.05, 1.4);
      group.add(bTop);
      arrowBeacons.push(bTop);
    }

    return {
      group,
      kind,
      active: false,
      spec: null,
      hazardMeshes: [],
      arrowBeacons,
      cones: makeCones(kind === 'roadwork_closure' ? 6 : 5),
      solidObbs: [],
      bumpRef: null,
      bumpCooldown: 0,
    };
  };

  const buildParkedTruckSlot = (): ObstacleSlot => {
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);

    // Delivery Box Truck facing -Z (same direction as player lane)
    const chassis = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.25, 0.36, 6.2)),
      darkMetalMat
    );
    chassis.position.set(0, 0.52, 0);
    group.add(chassis);

    const cargoBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.38, 2.25, 4.35)),
      truckBoxMat
    );
    cargoBox.position.set(0, 1.78, 0.78);
    group.add(cargoBox);

    const cargoStripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.41, 0.38, 4.37)),
      truckStripeMat
    );
    cargoStripe.position.set(0, 1.78, 0.78);
    group.add(cargoStripe);

    const cab = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.2, 1.72, 1.75)),
      truckCabMat
    );
    cab.position.set(0, 1.48, -2.28);
    group.add(cab);

    const windshield = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.04, 0.75, 0.08)),
      glassMat
    );
    windshield.position.set(0, 1.75, -3.14);
    group.add(windshield);

    const wheelCoords: Array<[number, number]> = [
      [-1.08, -2.2],
      [1.08, -2.2],
      [-1.08, 1.7],
      [1.08, 1.7],
    ];
    for (let w = 0; w < wheelCoords.length; w++) {
      const wm = new THREE.Mesh(wheelCylGeo, rubberMat);
      wm.position.set(wheelCoords[w][0], 0.42, wheelCoords[w][1]);
      group.add(wm);
    }

    // Blinking hazard lamps front & rear corners
    const hazardMeshes: THREE.Mesh[] = [];
    const hazardPts: Array<[number, number, number]> = [
      [-0.98, 0.85, 2.98],
      [0.98, 0.85, 2.98],
      [-0.98, 0.85, -3.16],
      [0.98, 0.85, -3.16],
    ];
    for (let h = 0; h < hazardPts.length; h++) {
      const hm = new THREE.Mesh(beaconBoxGeo, amberFlashMat);
      hm.position.set(hazardPts[h][0], hazardPts[h][1], hazardPts[h][2]);
      hm.scale.set(0.8, 0.65, 0.5);
      group.add(hm);
      hazardMeshes.push(hm);
    }

    return {
      group,
      kind: 'parked_truck',
      active: false,
      spec: null,
      hazardMeshes,
      arrowBeacons: [],
      cones: makeCones(2),
      solidObbs: [],
      bumpRef: null,
      bumpCooldown: 0,
    };
  };

  const buildAccidentSlot = (): ObstacleSlot => {
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);

    const hazardMeshes: THREE.Mesh[] = [];

    const makeCarMesh = (bodyMat: THREE.Material, posX: number, posZ: number, rotY: number) => {
      const carG = new THREE.Group();
      carG.position.set(posX, 0, posZ);
      carG.rotation.y = rotY;
      const hull = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.86, 0.68, 4.1)),
        bodyMat
      );
      hull.position.y = 0.55;
      carG.add(hull);
      const cabin = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.6, 0.54, 2.1)),
        glassMat
      );
      cabin.position.set(0, 1.12, 0.12);
      carG.add(cabin);
      for (const sx of [-0.8, 0.8]) {
        for (const sz of [-1.98, 1.98]) {
          const hm = new THREE.Mesh(beaconBoxGeo, amberFlashMat);
          hm.scale.set(0.65, 0.5, 0.45);
          hm.position.set(sx, 0.66, sz);
          carG.add(hm);
          hazardMeshes.push(hm);
        }
      }
      group.add(carG);
    };

    // Minor angled fender-bender occupying ~1.5 lanes
    makeCarMesh(carRedMat, -0.55, 1.3, 0.24);
    makeCarMesh(carSilverMat, 0.45, -2.5, -0.32);

    // Reflective red emergency triangle behind crash
    const tri = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.38, 0.58, 3)),
      triangleRedMat
    );
    tri.position.set(0, 0.29, 4.9);
    group.add(tri);

    return {
      group,
      kind: 'traffic_jam_accident',
      active: false,
      spec: null,
      hazardMeshes,
      arrowBeacons: [],
      cones: makeCones(4),
      solidObbs: [],
      bumpRef: null,
      bumpCooldown: 0,
    };
  };

  const buildSpeedBumpSlot = (): ObstacleSlot => {
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);

    // 10-meter segmented yellow/black speed bump spanning all 3 forward lanes
    const segCount = 10;
    const segW = 0.98;
    const segGeo = track(new THREE.BoxGeometry(segW, 0.14, 1.45));
    for (let s = 0; s < segCount; s++) {
      const lx = -((segCount - 1) * 0.5) * segW + s * segW;
      const seg = new THREE.Mesh(segGeo, s % 2 === 0 ? yellowBumpMat : rubberMat);
      seg.position.set(lx, 0.06, 0);
      group.add(seg);
    }

    // Blue warning sign on right curb shoulder
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 8)),
      darkMetalMat
    );
    post.position.set(5.85, 1.15, 0);
    group.add(post);

    const signPlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.75, 0.75, 0.08)),
      signBlueMat
    );
    signPlate.position.set(5.85, 2.25, 0);
    group.add(signPlate);

    const signBumpMark = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.5, 0.16, 0.1)),
      yellowBumpMat
    );
    signBumpMark.position.set(5.85, 2.15, 0.02);
    group.add(signBumpMark);

    return {
      group,
      kind: 'speed_bump',
      active: false,
      spec: null,
      hazardMeshes: [],
      arrowBeacons: [],
      cones: [],
      solidObbs: [],
      bumpRef: null,
      bumpCooldown: 0,
    };
  };

  for (let i = 0; i < 3; i++) slots.push(buildRoadworkSlot('roadwork_closure'));
  for (let i = 0; i < 3; i++) slots.push(buildParkedTruckSlot());
  for (let i = 0; i < 2; i++) slots.push(buildAccidentSlot());
  for (let i = 0; i < 3; i++) slots.push(buildRoadworkSlot('stop_approach_chicane'));
  for (let i = 0; i < 5; i++) slots.push(buildSpeedBumpSlot());

  const placeSlotCones = (slot: ObstacleSlot, spec: TransitObstacleSpec, elevY: number) => {
    const fwdX = -Math.sin(spec.headingYaw);
    const fwdZ = -Math.cos(spec.headingYaw);
    const rightX = Math.cos(spec.headingYaw);
    const rightZ = -Math.sin(spec.headingYaw);

    for (let c = 0; c < slot.cones.length; c++) {
      const cone = slot.cones[c];
      let along = 0;
      let lat = 0;
      if (slot.kind === 'roadwork_closure') {
        along = c < 4 ? 7.5 - c * 2.1 : -4.4 - (c - 4) * 1.9;
        lat = c < 4 ? 1.15 - c * 0.65 : -1.05;
      } else if (slot.kind === 'stop_approach_chicane') {
        along = 7.2 - c * 2.3;
        lat = 1.25 - c * 0.58;
      } else if (slot.kind === 'parked_truck') {
        along = c === 0 ? 4.4 : -4.2;
        lat = -0.9;
      } else if (slot.kind === 'traffic_jam_accident') {
        along = 6.2 - c * 2.4;
        lat = c < 2 ? -1.4 : 1.4;
      }
      cone.baseX = spec.worldX + fwdX * along + rightX * lat;
      cone.baseY = elevY;
      cone.baseZ = spec.worldZ + fwdZ * along + rightZ * lat;
      cone.x = cone.baseX;
      cone.y = elevY;
      cone.z = cone.baseZ;
      cone.vx = 0;
      cone.vy = 0;
      cone.vz = 0;
      cone.rotX = 0;
      cone.rotZ = 0;
      cone.knocked = false;
      cone.active = true;
      cone.mesh.visible = true;
      cone.mesh.position.set(cone.x, cone.y, cone.z);
      cone.mesh.rotation.set(0, 0, 0);
    }
  };

  const clear = () => {
    setActiveSpeedBumps([]);
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      s.active = false;
      s.spec = null;
      s.group.visible = false;
      s.solidObbs = [];
      s.bumpRef = null;
      s.bumpCooldown = 0;
      for (let c = 0; c < s.cones.length; c++) {
        s.cones[c].active = false;
        s.cones[c].mesh.visible = false;
      }
    }
  };

  const syncRouteObstacles = (obstacles: TransitObstacleSpec[]) => {
    clear();
    const activeBumps: ActiveSpeedBumpRef[] = [];

    for (let o = 0; o < obstacles.length; o++) {
      const spec = obstacles[o];
      const slot = slots.find((s) => !s.active && s.kind === spec.kind);
      if (!slot) continue;

      slot.active = true;
      slot.spec = spec;
      const elevY = evalRoadElevationAt(spec.worldX, spec.worldZ);
      slot.group.position.set(spec.worldX, elevY, spec.worldZ);
      slot.group.rotation.set(0, spec.headingYaw, 0);
      slot.group.visible = true;
      slot.bumpCooldown = 0;

      const fwdX = -Math.sin(spec.headingYaw);
      const fwdZ = -Math.cos(spec.headingYaw);

      if (spec.kind === 'roadwork_closure') {
        slot.solidObbs = [
          {
            worldX: spec.worldX + fwdX * 0.9,
            worldZ: spec.worldZ + fwdZ * 0.9,
            headingYaw: spec.headingYaw,
            halfWidth: 1.0,
            halfLength: 2.8,
            label: 'БАРЬЕР ДОРОЖНЫХ РАБОТ',
          },
        ];
      } else if (spec.kind === 'stop_approach_chicane') {
        slot.solidObbs = [
          {
            worldX: spec.worldX - fwdX * 1.4,
            worldZ: spec.worldZ - fwdZ * 1.4,
            headingYaw: spec.headingYaw,
            halfWidth: 0.9,
            halfLength: 0.42,
            label: 'ОГРАЖДЕНИЕ СУЖЕНИЯ ПОЛОСЫ',
          },
        ];
      } else if (spec.kind === 'parked_truck') {
        slot.solidObbs = [
          {
            worldX: spec.worldX,
            worldZ: spec.worldZ,
            headingYaw: spec.headingYaw,
            halfWidth: 1.25,
            halfLength: 3.15,
            label: 'СТОЛКНОВЕНИЕ С ГРУЗОВИКОМ',
          },
        ];
      } else if (spec.kind === 'traffic_jam_accident') {
        slot.solidObbs = [
          {
            worldX: spec.worldX,
            worldZ: spec.worldZ,
            headingYaw: spec.headingYaw,
            halfWidth: 1.45,
            halfLength: 3.6,
            label: 'СТОЛКНОВЕНИЕ В ЗОНЕ ДТП',
          },
        ];
      } else if (spec.kind === 'speed_bump') {
        const bumpRef: ActiveSpeedBumpRef = {
          worldX: spec.worldX,
          worldZ: spec.worldZ,
          fwdX,
          fwdZ,
          halfWidth: 5.0,
          halfLength: 0.95,
          height: 0.16,
        };
        slot.bumpRef = bumpRef;
        activeBumps.push(bumpRef);
      }

      placeSlotCones(slot, spec, elevY);
    }

    setActiveSpeedBumps(activeBumps);
  };

  const updateAndCheck: RouteObstacleRig['updateAndCheck'] = ({
    playerX,
    playerZ,
    playerHeadingYaw,
    speedKmh,
    halfWidth,
    halfLength,
    dt,
    elapsedSec,
  }) => {
    const out: RouteObstacleUpdateOutcome = {
      hitSolid: false,
      hitLabel: '',
      pushX: 0,
      pushZ: 0,
      normalX: 0,
      normalZ: 0,
      coneKnockedCount: 0,
      speedBumpHit: false,
      speedBumpExceeded: false,
      speedBumpLabel: '',
      activeWarning: null,
    };

    const flashOn = Math.sin(elapsedSec * 12) > 0;
    const altFlashOn = Math.sin(elapsedSec * 12 + Math.PI) > 0;
    const pFwdX = -Math.sin(playerHeadingYaw);
    const pFwdZ = -Math.cos(playerHeadingYaw);

    let bestWarningDist = 115;

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot.active || !slot.spec) continue;
      slot.bumpCooldown = Math.max(0, slot.bumpCooldown - dt);

      // Update flashing LED beacons & hazards
      for (let h = 0; h < slot.hazardMeshes.length; h++) {
        slot.hazardMeshes[h].visible = flashOn;
      }
      for (let a = 0; a < slot.arrowBeacons.length; a++) {
        slot.arrowBeacons[a].visible = a % 2 === 0 ? flashOn : altFlashOn;
      }

      // Update flying / knocked cones
      for (let c = 0; c < slot.cones.length; c++) {
        const cone = slot.cones[c];
        if (!cone.active) continue;
        if (cone.knocked) {
          if (cone.y > cone.baseY || cone.vy > 0) {
            cone.vy -= 18 * dt;
            cone.x += cone.vx * dt;
            cone.y += cone.vy * dt;
            cone.z += cone.vz * dt;
            cone.rotX += 7.5 * dt;
            cone.rotZ += 6.2 * dt;
            if (cone.y <= cone.baseY) {
              cone.y = cone.baseY;
              cone.vy = 0;
              cone.vx *= 0.35;
              cone.vz *= 0.35;
              cone.rotX = Math.PI * 0.48;
            }
          } else {
            cone.vx = THREE.MathUtils.damp(cone.vx, 0, 5, dt);
            cone.vz = THREE.MathUtils.damp(cone.vz, 0, 5, dt);
            cone.x += cone.vx * dt;
            cone.z += cone.vz * dt;
          }
          cone.mesh.position.set(cone.x, cone.y, cone.z);
          cone.mesh.rotation.set(cone.rotX, 0, cone.rotZ);
        } else {
          const cdx = playerX - cone.x;
          const cdz = playerZ - cone.z;
          const coneSep = Math.max(halfWidth, 0.9) + 0.25;
          if (cdx * cdx + cdz * cdz < coneSep * coneSep) {
            cone.knocked = true;
            const spdMs = Math.max(4, Math.abs(speedKmh) / 3.6);
            cone.vx = pFwdX * spdMs * 1.15 + (Math.random() - 0.5) * 4.5;
            cone.vz = pFwdZ * spdMs * 1.15 + (Math.random() - 0.5) * 4.5;
            cone.vy = 2.4 + Math.min(3.5, spdMs * 0.22);
            out.coneKnockedCount += 1;
          }
        }
      }

      // Ahead distance warning check
      const dx = slot.spec.worldX - playerX;
      const dz = slot.spec.worldZ - playerZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < bestWarningDist * bestWarningDist) {
        const ahead = dx * pFwdX + dz * pFwdZ;
        if (ahead > -4 && ahead < bestWarningDist) {
          bestWarningDist = ahead;
          out.activeWarning = getWarningCopyForKind(slot.kind);
        }
      }

      if (distSq > 400) continue;

      // Speed bump trigger check
      if (slot.kind === 'speed_bump' && slot.bumpRef && slot.bumpCooldown <= 0) {
        const b = slot.bumpRef;
        const bdx = playerX - b.worldX;
        const bdz = playerZ - b.worldZ;
        const rightX = -b.fwdZ;
        const rightZ = b.fwdX;
        const alongDist = Math.abs(bdx * b.fwdX + bdz * b.fwdZ);
        const latDist = Math.abs(bdx * rightX + bdz * rightZ);
        if (alongDist <= 1.25 && latDist <= b.halfWidth && Math.abs(speedKmh) > 5) {
          slot.bumpCooldown = 1.6;
          out.speedBumpHit = true;
          out.speedBumpExceeded = Math.abs(speedKmh) > 34;
          out.speedBumpLabel = slot.spec.label;
        }
      }

      // Solid OBB checks
      for (let b = 0; b < slot.solidObbs.length; b++) {
        const obb = slot.solidObbs[b];
        const odx = playerX - obb.worldX;
        const odz = playerZ - obb.worldZ;
        const oFwdX = -Math.sin(obb.headingYaw);
        const oFwdZ = -Math.cos(obb.headingYaw);
        const oRightX = Math.cos(obb.headingYaw);
        const oRightZ = -Math.sin(obb.headingYaw);

        const localRight = odx * oRightX + odz * oRightZ;
        const localFwd = odx * oFwdX + odz * oFwdZ;
        const effRad = Math.min(halfWidth, 0.95);
        const limX = obb.halfWidth + effRad;
        const limZ = obb.halfLength + Math.min(halfLength, 1.85);

        if (Math.abs(localRight) < limX && Math.abs(localFwd) < limZ) {
          const penX = limX - Math.abs(localRight);
          const penZ = limZ - Math.abs(localFwd);
          out.hitSolid = true;
          out.hitLabel = obb.label;
          if (penX <= penZ) {
            const sgn = localRight >= 0 ? 1 : -1;
            out.normalX = oRightX * sgn;
            out.normalZ = oRightZ * sgn;
            out.pushX = out.normalX * penX;
            out.pushZ = out.normalZ * penX;
          } else {
            const sgn = localFwd >= 0 ? 1 : -1;
            out.normalX = oFwdX * sgn;
            out.normalZ = oFwdZ * sgn;
            out.pushX = out.normalX * penZ;
            out.pushZ = out.normalZ * penZ;
          }
        }
      }
    }

    return out;
  };

  const queryAiAvoidance: RouteObstacleRig['queryAiAvoidance'] = (
    axis,
    gridLine,
    travelSign,
    alongCoord
  ) => {
    const res: AiObstacleAvoidanceInfo = {
      hasObstacleAhead: false,
      isSpeedBump: false,
      blockedOuterLane: false,
      blockedMidLane: false,
      distMeters: 999,
    };

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active || !s.spec) continue;
      if (s.spec.axis !== axis || s.spec.gridLine !== gridLine || s.spec.travelSign !== travelSign) {
        continue;
      }
      const specAlong = axis === 'ns' ? s.spec.worldZ : s.spec.worldX;
      const ahead = (specAlong - alongCoord) * travelSign;
      if (ahead > -5 && ahead < 52 && ahead < res.distMeters) {
        res.hasObstacleAhead = true;
        res.distMeters = ahead;
        if (s.kind === 'speed_bump') {
          res.isSpeedBump = true;
        } else if (s.kind === 'traffic_jam_accident') {
          res.blockedMidLane = true;
          res.blockedOuterLane = true;
        } else {
          res.blockedOuterLane = true;
        }
      }
    }

    return res;
  };

  return {
    syncRouteObstacles,
    updateAndCheck,
    queryAiAvoidance,
    clear,
    dispose: () => {
      clear();
      parentGroup.remove(root);
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
    },
  };
}
