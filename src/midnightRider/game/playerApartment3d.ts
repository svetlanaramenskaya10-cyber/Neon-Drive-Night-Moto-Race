import * as THREE from 'three';

export interface InteriorAudioCallbacks {
  onDoorOpenClose?: (isOpen: boolean) => void;
  onDoorbell?: () => void;
  onElevatorChime?: () => void;
  onFridgeDoor?: (isOpen: boolean) => void;
  onWaterTap?: (active: boolean) => void;
  onAlarmRing?: () => void;
  onToast?: (msg: string) => void;
  onHeal?: (amount: number, msg: string) => void;
}

export interface InteriorInteractResult {
  action: 'none' | 'exit_street' | 'elevator_panel' | 'handled';
}

export interface PlayerApartmentRig {
  rootGroup: THREE.Group;
  getSpawnPoseAtLobby: () => { x: number; y: number; z: number; yaw: number };
  getFloorY: (x: number, z: number, currentY: number) => number;
  resolveCollision: (
    x: number,
    z: number,
    currentY: number,
    radius?: number
  ) => { x: number; z: number };
  getInteractPrompt: (x: number, z: number, currentY: number) => string | null;
  interact: (
    x: number,
    z: number,
    currentY: number,
    audio: InteriorAudioCallbacks
  ) => InteriorInteractResult;
  getElevatorState: (
    x?: number,
    z?: number
  ) => {
    currentFloor: number;
    targetFloor: number;
    isMoving: boolean;
    playerInsideCab: boolean;
  };
  selectElevatorFloor: (floor: 1 | 2 | 3 | 4, audio: InteriorAudioCallbacks) => void;
  update: (dt: number, elapsedSec: number, playerY: number) => void;
  dispose: () => void;
}

interface BoxCollider2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

const FLOOR_HEIGHT = 3.2;
const FLOOR_COUNT = 4; // Floors 1..4 -> Y = 0, 3.2, 6.4, 9.6
const TOP_FLOOR_Y = 9.6;

export function buildPlayerResidentialInteriorRig(
  scene: THREE.Scene,
  maxAnisotropy: number
): PlayerApartmentRig {
  const rootGroup = new THREE.Group();
  rootGroup.visible = false;
  scene.add(rootGroup);

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const makeMat = (params: THREE.MeshStandardMaterialParameters) =>
    track(new THREE.MeshStandardMaterial(params));

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const makeTextCanvas = (
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void
  ): THREE.CanvasTexture => {
    const cvs = document.createElement('canvas');
    cvs.width = w;
    cvs.height = h;
    const ctx = cvs.getContext('2d');
    if (ctx) draw(ctx);
    const tex = track(new THREE.CanvasTexture(cvs));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAnisotropy);
    return tex;
  };

  // Shared materials
  const podWallMat = makeMat({ color: 0x334155, roughness: 0.86, metalness: 0.04 });
  const podLowerWallMat = makeMat({ color: 0x1e3a5f, roughness: 0.72, metalness: 0.08 });
  const podFloorMat = makeMat({ color: 0x475569, roughness: 0.88, metalness: 0.06 });
  const stairStepMat = makeMat({ color: 0x64748b, roughness: 0.85, metalness: 0.08 });
  const railMetalMat = makeMat({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.82 });
  const woodOakMat = makeMat({ color: 0x925e34, roughness: 0.65, metalness: 0.04 });
  const woodDarkMat = makeMat({ color: 0x452715, roughness: 0.58, metalness: 0.06 });
  const steelDoorMat = makeMat({ color: 0x263244, roughness: 0.45, metalness: 0.68 });
  const brassMat = makeMat({ color: 0xeab308, roughness: 0.25, metalness: 0.88 });
  const chromeMat = makeMat({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.92 });
  const aptWallMat = makeMat({ color: 0xe5dfd5, roughness: 0.85, metalness: 0.02 });
  const aptFloorMat = makeMat({ color: 0x7c5333, roughness: 0.62, metalness: 0.05 });
  const tileFloorMat = makeMat({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.1 });
  const tileWallMat = makeMat({ color: 0x94a3b8, roughness: 0.36, metalness: 0.12 });
  const whiteCeramicMat = makeMat({ color: 0xf8fafc, roughness: 0.22, metalness: 0.08 });
  const ceilingMat = makeMat({ color: 0xdbe2ea, roughness: 0.9, metalness: 0.02 });
  const glowWarmMat = track(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  const glowCyanMat = track(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  const waterMat = track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.68 })
  );

  // Lighting inside interior
  const interiorHemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.88);
  rootGroup.add(interiorHemi);

  const stairwellLights: THREE.PointLight[] = [];
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const pl = new THREE.PointLight(0xffedd5, 1.85, 13.5, 1.5);
    pl.position.set(0.4, f * FLOOR_HEIGHT + 2.75, 7.6);
    rootGroup.add(pl);
    stairwellLights.push(pl);
  }

  const aptLivingLight = new THREE.PointLight(0xffe7ba, 3.2, 13.0, 1.3);
  aptLivingLight.position.set(-2.4, TOP_FLOOR_Y + 2.65, -5.8);
  rootGroup.add(aptLivingLight);

  const aptKitchenLight = new THREE.PointLight(0xfef3c7, 2.2, 9.5, 1.4);
  aptKitchenLight.position.set(4.1, TOP_FLOOR_Y + 2.68, -6.8);
  rootGroup.add(aptKitchenLight);

  const aptBathLight = new THREE.PointLight(0xe0f2fe, 2.1, 8.0, 1.4);
  aptBathLight.position.set(4.1, TOP_FLOOR_Y + 2.68, -0.6);
  rootGroup.add(aptBathLight);

  const fridgeInnerLight = new THREE.PointLight(0xdbeafe, 0.0, 3.6, 1.6);
  fridgeInnerLight.position.set(5.45, TOP_FLOOR_Y + 1.25, -8.55);
  rootGroup.add(fridgeInnerLight);

  // =========================================================================
  // 1. ПОДЪЕЗД SHELL (FLOORS 1..4: LOBBY, STAIRS, ELEVATOR SHAFT, LANDINGS)
  // Bounds: X in [-5.4..5.5], Z in [2.1..12.3]
  // =========================================================================
  const podGroup = new THREE.Group();
  rootGroup.add(podGroup);

  // Outer stairwell walls
  addBox(podGroup, 0.25, 13.0, 10.4, -5.4, 6.5, 7.2, podWallMat); // West wall
  addBox(podGroup, 0.25, 13.0, 10.4, 5.5, 6.5, 7.2, podWallMat); // East wall
  addBox(podGroup, 11.1, 13.0, 0.25, 0.05, 6.5, 12.3, podWallMat); // South wall (street exit on Floor 1)
  addBox(podGroup, 11.1, 9.6, 0.25, 0.05, 4.8, 2.1, podWallMat); // North wall Floors 1..3
  // Roof above 4th floor stairwell
  addBox(podGroup, 11.2, 0.24, 10.5, 0.05, 13.0, 7.2, ceilingMat);

  // Street exit door on Floor 1 (South wall, X=0, Z=12.15)
  addBox(podGroup, 1.5, 2.35, 0.14, 0, 1.18, 12.16, steelDoorMat);
  addBox(podGroup, 0.48, 0.62, 0.16, 0, 1.58, 12.16, glowCyanMat);
  const exitSignMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.1, 0.28)),
    track(
      new THREE.MeshBasicMaterial({
        map: makeTextCanvas(256, 64, (ctx) => {
          ctx.fillStyle = '#064e3b';
          ctx.fillRect(0, 0, 256, 64);
          ctx.fillStyle = '#6ee7b7';
          ctx.font = 'bold 26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('ВЫХОД НА УЛИЦУ', 128, 42);
        }),
      })
    )
  );
  exitSignMesh.position.set(0, 2.6, 12.12);
  exitSignMesh.rotation.y = Math.PI;
  podGroup.add(exitSignMesh);

  // Floor 1 Mailboxes & Notice Board
  addBox(podGroup, 1.9, 1.15, 0.26, 0.0, 1.35, 2.32, makeMat({ color: 0x3b82f6, roughness: 0.45, metalness: 0.5 }));
  for (let mb = 0; mb < 8; mb++) {
    addBox(podGroup, 0.2, 0.22, 0.02, -0.78 + (mb % 8) * 0.22, 1.62, 2.46, chromeMat);
    addBox(podGroup, 0.2, 0.22, 0.02, -0.78 + (mb % 8) * 0.22, 1.24, 2.46, chromeMat);
  }

  // Floors 1..4 slabs & stairwell flights
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const fy = f * FLOOR_HEIGHT;
    // Main landing hall slab (left of stairs: X [-2.7..1.6], Z [2.1..12.3])
    addBox(podGroup, 4.4, 0.2, 10.2, -0.55, fy - 0.1, 7.2, podFloorMat);
    // Landing south strip connecting stairs (X [1.6..5.4], Z [8.4..12.3])
    addBox(podGroup, 3.85, 0.2, 3.9, 3.5, fy - 0.1, 10.35, podFloorMat);
    // Elevator front apron (X [-5.3..-2.6], Z [2.1..4.9] and [7.1..12.2])
    addBox(podGroup, 2.75, 0.2, 2.8, -3.95, fy - 0.1, 3.5, podFloorMat);
    addBox(podGroup, 2.75, 0.2, 5.1, -3.95, fy - 0.1, 9.65, podFloorMat);
    // Lower wall wainscot & ceiling sconce
    addBox(podGroup, 0.04, 1.2, 10.0, 5.36, fy + 0.6, 7.2, podLowerWallMat);
    addBox(podGroup, 0.36, 0.1, 0.36, 0.4, fy + 2.95, 7.6, glowWarmMat);

    // Floor number sign on wall
    const floorLabel = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.75, 0.36)),
      track(
        new THREE.MeshBasicMaterial({
          map: makeTextCanvas(192, 96, (ctx) => {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, 192, 96);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 4;
            ctx.strokeRect(4, 4, 184, 88);
            ctx.fillStyle = '#e0f2fe';
            ctx.font = 'bold 34px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${f + 1} ЭТАЖ`, 96, 60);
          }),
        })
      )
    );
    floorLabel.position.set(-2.38, fy + 2.45, 7.8);
    floorLabel.rotation.y = Math.PI / 2;
    podGroup.add(floorLabel);

    // Guard railing around staircase void on Floors 2..4
    if (f > 0) {
      addBox(podGroup, 0.06, 0.95, 4.6, 1.62, fy + 0.48, 6.1, railMetalMat);
      addBox(podGroup, 1.85, 0.95, 0.06, 2.55, fy + 0.48, 8.38, railMetalMat);
    }

    // Staircase flights connecting floor f -> floor f+1
    if (f < FLOOR_COUNT - 1) {
      const stepsPerFlight = 10;
      const halfH = FLOOR_HEIGHT * 0.5;
      // Lower flight: X [1.65..3.35], Z goes 8.4 -> 3.8 as Y climbs fy -> fy + 1.6
      for (let s = 0; s < stepsPerFlight; s++) {
        const u = (s + 0.5) / stepsPerFlight;
        const sz = 8.4 - u * 4.6;
        const sy = fy + u * halfH;
        addBox(podGroup, 1.65, 0.16, 0.48, 2.5, sy - 0.08, sz, stairStepMat);
      }
      // Mid-landing: X [1.65..5.35], Z [2.1..3.8], Y = fy + 1.6
      addBox(podGroup, 3.7, 0.2, 1.7, 3.5, fy + halfH - 0.1, 2.95, podFloorMat);
      // Upper flight: X [3.65..5.35], Z goes 3.8 -> 8.4 as Y climbs fy + 1.6 -> fy + 3.2
      for (let s = 0; s < stepsPerFlight; s++) {
        const u = (s + 0.5) / stepsPerFlight;
        const sz = 3.8 + u * 4.6;
        const sy = fy + halfH + u * halfH;
        addBox(podGroup, 1.65, 0.16, 0.48, 4.5, sy - 0.08, sz, stairStepMat);
      }
      // Center divider handrail between lower and upper flight
      addBox(podGroup, 0.06, 0.92, 4.6, 3.5, fy + halfH + 0.35, 6.1, railMetalMat);
    }
  }

  // =========================================================================
  // 2. WORKING 3D ELEVATOR (SHAFT, CAB, DOORS PER FLOOR, CALL PANEL)
  // =========================================================================
  // Shaft centered at X = -3.85, Z = 6.0 (interior [-4.9..-2.6], Z [4.95..7.05])
  // Shaft walls (North, South, West) full height
  addBox(podGroup, 2.4, 13.0, 0.16, -3.9, 6.5, 4.9, podLowerWallMat);
  addBox(podGroup, 2.4, 13.0, 0.16, -3.9, 6.5, 7.1, podLowerWallMat);
  addBox(podGroup, 0.16, 13.0, 2.35, -5.05, 6.5, 6.0, podLowerWallMat);

  interface LandingDoorRig {
    leftDoor: THREE.Mesh;
    rightDoor: THREE.Mesh;
    openFrac: number;
  }
  const landingDoors: LandingDoorRig[] = [];
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const fy = f * FLOOR_HEIGHT;
    // Header lintel above landing door (door height = 2.25)
    addBox(podGroup, 0.18, 0.95, 2.2, -2.62, fy + 2.72, 6.0, podWallMat);
    addBox(podGroup, 0.18, 2.28, 0.42, -2.62, fy + 1.14, 5.15, steelDoorMat);
    addBox(podGroup, 0.18, 2.28, 0.42, -2.62, fy + 1.14, 6.85, steelDoorMat);
    // Call button box outside elevator on right jamb
    addBox(podGroup, 0.06, 0.24, 0.12, -2.52, fy + 1.24, 7.05, chromeMat);
    addBox(podGroup, 0.07, 0.06, 0.06, -2.5, fy + 1.24, 7.05, glowCyanMat);

    const leftDoor = addBox(podGroup, 0.05, 2.22, 0.65, -2.62, fy + 1.11, 5.68, chromeMat);
    const rightDoor = addBox(podGroup, 0.05, 2.22, 0.65, -2.62, fy + 1.11, 6.32, chromeMat);
    landingDoors.push({ leftDoor, rightDoor, openFrac: f === 0 ? 1 : 0 });
  }

  // Animated Elevator Cab
  const elevatorCab = new THREE.Group();
  elevatorCab.position.set(0, 0, 0);
  podGroup.add(elevatorCab);

  addBox(elevatorCab, 2.2, 0.14, 2.0, -3.85, -0.07, 6.0, makeMat({ color: 0x334155, roughness: 0.45 }));
  addBox(elevatorCab, 2.2, 0.12, 2.0, -3.85, 2.38, 6.0, ceilingMat);
  addBox(elevatorCab, 1.3, 0.05, 1.1, -3.85, 2.31, 6.0, glowWarmMat);
  addBox(elevatorCab, 2.2, 2.35, 0.08, -3.85, 1.18, 5.02, makeMat({ color: 0x94a3b8, roughness: 0.3, metalness: 0.6 }));
  addBox(elevatorCab, 2.2, 2.35, 0.08, -3.85, 1.18, 6.98, makeMat({ color: 0x94a3b8, roughness: 0.3, metalness: 0.6 }));
  addBox(elevatorCab, 0.08, 2.35, 2.0, -4.92, 1.18, 6.0, makeMat({ color: 0x64748b, roughness: 0.25, metalness: 0.75 }));
  addBox(elevatorCab, 0.06, 0.05, 1.5, -4.84, 0.96, 6.0, brassMat); // handrail
  // Inside button panel (1..4)
  addBox(elevatorCab, 0.06, 0.48, 0.18, -2.85, 1.25, 6.82, makeMat({ color: 0x0f172a }));
  for (let b = 0; b < 4; b++) {
    addBox(elevatorCab, 0.07, 0.06, 0.06, -2.84, 1.08 + b * 0.1, 6.82, glowCyanMat);
  }
  const cabLeftDoor = addBox(elevatorCab, 0.04, 2.2, 0.64, -2.74, 1.1, 5.68, makeMat({ color: 0xb0bec5, metalness: 0.78, roughness: 0.25 }));
  const cabRightDoor = addBox(elevatorCab, 0.04, 2.2, 0.64, -2.74, 1.1, 6.32, makeMat({ color: 0xb0bec5, metalness: 0.78, roughness: 0.25 }));

  const elevatorState = {
    currentFloor: 1 as number,
    targetFloor: 1 as number,
    cabY: 0,
    doorOpenFrac: 1,
    isMoving: false,
    waitTimer: 0,
  };

  // =========================================================================
  // 3. 4TH FLOOR LANDING APARTMENT DOORS (41, 42 [PLAYER], 43, 44)
  // =========================================================================
  const buildAptDoorPlate = (num: number, isPlayer: boolean) =>
    new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.32, 0.18)),
      track(
        new THREE.MeshBasicMaterial({
          map: makeTextCanvas(128, 72, (ctx) => {
            ctx.fillStyle = isPlayer ? '#064e3b' : '#1e293b';
            ctx.fillRect(0, 0, 128, 72);
            ctx.strokeStyle = isPlayer ? '#34d399' : '#eab308';
            ctx.lineWidth = 4;
            ctx.strokeRect(3, 3, 122, 66);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 34px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`Кв. ${num}`, 64, 48);
          }),
        })
      )
    );

  // Neighbor static doors with peephole (глазок), doorbell button (звонок), number plate, handle
  const buildNeighborDoor = (
    num: number,
    x: number,
    z: number,
    rotY: number
  ) => {
    const dg = new THREE.Group();
    dg.position.set(x, TOP_FLOOR_Y, z);
    dg.rotation.y = rotY;
    addBox(dg, 1.18, 2.26, 0.12, 0, 1.13, 0, woodDarkMat); // doorframe
    addBox(dg, 1.02, 2.16, 0.08, 0, 1.08, 0.02, steelDoorMat); // door slab
    addBox(dg, 0.12, 0.05, 0.09, 0.36, 1.04, 0.07, brassMat); // handle
    // Brass peephole (глазок)
    const peep = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 12)), brassMat);
    peep.rotation.x = Math.PI / 2;
    peep.position.set(0, 1.54, 0.03);
    dg.add(peep);
    // Illuminated doorbell (звонок)
    addBox(dg, 0.07, 0.11, 0.04, 0.66, 1.32, 0.04, makeMat({ color: 0x0f172a }));
    addBox(dg, 0.035, 0.035, 0.05, 0.66, 1.32, 0.05, glowWarmMat);
    const plate = buildAptDoorPlate(num, false);
    plate.position.set(0, 1.84, 0.07);
    dg.add(plate);
    podGroup.add(dg);
  };

  buildNeighborDoor(41, -2.55, 10.2, Math.PI / 2);
  buildNeighborDoor(43, -0.8, 12.16, Math.PI);
  buildNeighborDoor(44, 2.8, 12.16, Math.PI);

  // 4th Floor North wall framing Player's Apartment №42 doorway at X [-0.55..0.55], Z = 2.1
  addBox(podGroup, 4.9, 3.3, 0.25, -3.0, TOP_FLOOR_Y + 1.65, 2.1, podWallMat);
  addBox(podGroup, 4.95, 3.3, 0.25, 3.05, TOP_FLOOR_Y + 1.65, 2.1, podWallMat);
  addBox(podGroup, 1.25, 1.05, 0.25, 0.0, TOP_FLOOR_Y + 2.75, 2.1, podWallMat);

  // Player's own Apartment Door (Кв. 42) — hinged!
  const aptDoorHinge = new THREE.Group();
  aptDoorHinge.position.set(-0.52, TOP_FLOOR_Y, 2.1);
  addBox(aptDoorHinge, 1.04, 2.2, 0.08, 0.52, 1.1, 0, makeMat({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 }));
  addBox(aptDoorHinge, 0.14, 0.04, 0.12, 0.88, 1.04, 0, brassMat); // handle
  const playerPeep = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 12)), brassMat);
  playerPeep.rotation.x = Math.PI / 2;
  playerPeep.position.set(0.52, 1.54, 0);
  aptDoorHinge.add(playerPeep);
  const plate42 = buildAptDoorPlate(42, true);
  plate42.position.set(0.52, 1.84, 0.05);
  aptDoorHinge.add(plate42);
  const plate42Back = buildAptDoorPlate(42, true);
  plate42Back.position.set(0.52, 1.84, -0.05);
  plate42Back.rotation.y = Math.PI;
  aptDoorHinge.add(plate42Back);
  podGroup.add(aptDoorHinge);

  // Doorbell next to Кв. 42
  addBox(podGroup, 0.07, 0.12, 0.04, 0.72, TOP_FLOOR_Y + 1.32, 2.23, makeMat({ color: 0x0f172a }));
  addBox(podGroup, 0.035, 0.035, 0.05, 0.72, TOP_FLOOR_Y + 1.32, 2.24, glowCyanMat);

  let aptDoorOpen = false;
  let aptDoorFrac = 0;

  // =========================================================================
  // 4. FURNISHED APARTMENT №42 (Y = 9.6, X: [-6.4..6.4], Z: [-10.5..2.0])
  // =========================================================================
  const aptGroup = new THREE.Group();
  rootGroup.add(aptGroup);

  // Apartment Floors: Living/Hallway warm oak + Kitchen/Bath ceramic tile
  addBox(aptGroup, 8.2, 0.18, 12.6, -2.3, TOP_FLOOR_Y - 0.09, -4.2, aptFloorMat);
  addBox(aptGroup, 4.7, 0.18, 12.6, 4.15, TOP_FLOOR_Y - 0.09, -4.2, tileFloorMat);
  // Apartment Ceiling
  addBox(aptGroup, 13.0, 0.2, 12.7, 0.0, TOP_FLOOR_Y + 3.15, -4.2, ceilingMat);
  // Outer Apartment Walls
  addBox(aptGroup, 0.22, 3.2, 12.7, -6.4, TOP_FLOOR_Y + 1.6, -4.2, aptWallMat); // West
  addBox(aptGroup, 0.22, 3.2, 12.7, 6.45, TOP_FLOOR_Y + 1.6, -4.2, aptWallMat); // East
  addBox(aptGroup, 13.0, 3.2, 0.22, 0.0, TOP_FLOOR_Y + 1.6, -10.5, aptWallMat); // North
  // Night skyline window on North wall (living room)
  addBox(aptGroup, 3.4, 1.55, 0.06, -2.5, TOP_FLOOR_Y + 1.55, -10.36, makeMat({ color: 0x091326, emissive: new THREE.Color(0x0ea5e9), emissiveIntensity: 0.25 }));
  addBox(aptGroup, 3.55, 0.08, 0.14, -2.5, TOP_FLOOR_Y + 0.76, -10.32, whiteCeramicMat);

  // Partition walls:
  // Bathroom/Kitchen divider at Z = -3.4 (X: [1.8..6.4])
  addBox(aptGroup, 4.65, 3.2, 0.18, 4.15, TOP_FLOOR_Y + 1.6, -3.4, tileWallMat);
  // Hallway-to-Living East divider at X = 1.8 (with doorway gaps to Kitchen Z[-6.6..-4.8] & Bath Z[-1.9..-0.2])
  addBox(aptGroup, 0.18, 3.2, 3.9, 1.8, TOP_FLOOR_Y + 1.6, -8.55, aptWallMat);
  addBox(aptGroup, 0.18, 3.2, 2.9, 1.8, TOP_FLOOR_Y + 1.6, -3.35, aptWallMat);
  addBox(aptGroup, 0.18, 3.2, 2.2, 1.8, TOP_FLOOR_Y + 1.6, 0.9, aptWallMat);
  addBox(aptGroup, 0.18, 1.0, 1.85, 1.8, TOP_FLOOR_Y + 2.7, -5.7, aptWallMat); // kitchen lintel
  addBox(aptGroup, 0.18, 1.0, 1.75, 1.8, TOP_FLOOR_Y + 2.7, -1.05, tileWallMat); // bath lintel

  // --- Hallway (Прихожая) ---
  // Light switch next to entrance door
  addBox(aptGroup, 0.12, 0.16, 0.04, 1.05, TOP_FLOOR_Y + 1.32, 1.94, whiteCeramicMat);
  addBox(aptGroup, 0.05, 0.06, 0.05, 1.05, TOP_FLOOR_Y + 1.32, 1.93, glowWarmMat);
  let roomLightsOn = true;
  // Coat rack & Shoe shelf
  addBox(aptGroup, 0.85, 0.45, 0.36, -1.45, TOP_FLOOR_Y + 0.22, 1.55, woodOakMat);
  addBox(aptGroup, 0.85, 1.55, 0.05, -1.45, TOP_FLOOR_Y + 1.25, 1.92, makeMat({ color: 0x94a3b8, roughness: 0.1, metalness: 0.9 }));

  // --- Chandelier (Люстра) in Living Room ---
  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(-2.4, TOP_FLOOR_Y + 3.05, -5.8);
  addBox(chandelierGroup, 0.05, 0.48, 0.05, 0, -0.24, 0, brassMat);
  addBox(chandelierGroup, 0.92, 0.04, 0.04, 0, -0.45, 0, brassMat);
  addBox(chandelierGroup, 0.04, 0.04, 0.92, 0, -0.45, 0, brassMat);
  const chandelierBulbs: THREE.Mesh[] = [];
  for (const [bx, bz] of [[-0.44, 0], [0.44, 0], [0, -0.44], [0, 0.44]]) {
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 14, 12)), glowWarmMat);
    bulb.position.set(bx, -0.42, bz);
    chandelierGroup.add(bulb);
    chandelierBulbs.push(bulb);
  }
  aptGroup.add(chandelierGroup);

  // --- Rug, Bed/Sofa & Bedside Alarm Clock (Будильник) ---
  addBox(aptGroup, 3.2, 0.025, 2.4, -2.4, TOP_FLOOR_Y + 0.015, -5.8, makeMat({ color: 0x334155, roughness: 0.95 }));
  // Bed frame + mattress + pillows + blanket
  addBox(aptGroup, 2.15, 0.36, 1.55, -5.1, TOP_FLOOR_Y + 0.18, -9.2, woodDarkMat);
  addBox(aptGroup, 2.04, 0.22, 1.46, -5.1, TOP_FLOOR_Y + 0.46, -9.2, whiteCeramicMat);
  addBox(aptGroup, 1.38, 0.24, 1.48, -4.75, TOP_FLOOR_Y + 0.47, -9.2, makeMat({ color: 0x1d4ed8, roughness: 0.85 }));
  addBox(aptGroup, 0.42, 0.12, 0.56, -5.88, TOP_FLOOR_Y + 0.62, -9.52, whiteCeramicMat);
  addBox(aptGroup, 0.42, 0.12, 0.56, -5.88, TOP_FLOOR_Y + 0.62, -8.88, whiteCeramicMat);
  // Nightstand + Alarm Clock (Будильник)
  addBox(aptGroup, 0.52, 0.54, 0.52, -5.92, TOP_FLOOR_Y + 0.27, -7.85, woodOakMat);
  const alarmGroup = new THREE.Group();
  alarmGroup.position.set(-5.92, TOP_FLOOR_Y + 0.63, -7.85);
  addBox(alarmGroup, 0.18, 0.14, 0.12, 0, 0, 0, makeMat({ color: 0xef4444, roughness: 0.35 }));
  addBox(alarmGroup, 0.15, 0.09, 0.02, 0.09, 0, 0, makeMat({ color: 0x0f172a }));
  addBox(alarmGroup, 0.05, 0.04, 0.05, 0, 0.09, -0.04, brassMat);
  addBox(alarmGroup, 0.05, 0.04, 0.05, 0, 0.09, 0.04, brassMat);
  aptGroup.add(alarmGroup);
  let alarmShakeTimer = 0;

  // --- Wardrobe (Шкаф с одеждой) on West wall (-5.85, Z: -5.4) ---
  addBox(aptGroup, 0.72, 2.25, 1.72, -5.92, TOP_FLOOR_Y + 1.125, -5.4, woodDarkMat);
  addBox(aptGroup, 0.64, 2.12, 1.62, -5.94, TOP_FLOOR_Y + 1.125, -5.4, makeMat({ color: 0x1e293b }));
  // Hanging clothes inside wardrobe
  addBox(aptGroup, 0.04, 0.04, 1.56, -5.82, TOP_FLOOR_Y + 1.88, -5.4, chromeMat);
  const coatColors = [0xef4444, 0x38bdf8, 0xfacc15, 0x10b981, 0x0f172a, 0xa855f7];
  for (let c = 0; c < coatColors.length; c++) {
    addBox(
      aptGroup,
      0.34,
      0.86,
      0.13,
      -5.82,
      TOP_FLOOR_Y + 1.42,
      -6.02 + c * 0.24,
      makeMat({ color: coatColors[c], roughness: 0.7 })
    );
  }
  const wardrobeDoorLeft = new THREE.Group();
  wardrobeDoorLeft.position.set(-5.55, TOP_FLOOR_Y, -6.24);
  addBox(wardrobeDoorLeft, 0.04, 2.15, 0.82, 0, 1.12, 0.41, woodOakMat);
  addBox(wardrobeDoorLeft, 0.04, 0.18, 0.03, 0.03, 1.12, 0.76, brassMat);
  aptGroup.add(wardrobeDoorLeft);

  const wardrobeDoorRight = new THREE.Group();
  wardrobeDoorRight.position.set(-5.55, TOP_FLOOR_Y, -4.56);
  addBox(wardrobeDoorRight, 0.04, 2.15, 0.82, 0, 1.12, -0.41, woodOakMat);
  addBox(wardrobeDoorRight, 0.04, 0.18, 0.03, 0.03, 1.12, -0.76, brassMat);
  aptGroup.add(wardrobeDoorRight);

  let wardrobeOpen = false;
  let wardrobeFrac = 0;

  // --- Bookshelf (Книжный шкаф) at West wall (-5.95, Z: -2.6) ---
  addBox(aptGroup, 0.48, 2.05, 1.4, -6.05, TOP_FLOOR_Y + 1.025, -2.6, woodOakMat);
  const bookHexes = [0xe11d48, 0x2563eb, 0x059669, 0xd97706, 0x7c3aed, 0x0284c7];
  for (let sh = 0; sh < 4; sh++) {
    const sy = TOP_FLOOR_Y + 0.35 + sh * 0.44;
    addBox(aptGroup, 0.42, 0.04, 1.32, -6.02, sy, -2.6, woodDarkMat);
    for (let b = 0; b < 9; b++) {
      addBox(
        aptGroup,
        0.24,
        0.26 + (b % 3) * 0.03,
        0.09,
        -5.98,
        sy + 0.16,
        -3.16 + b * 0.135,
        makeMat({ color: bookHexes[(b + sh * 2) % bookHexes.length], roughness: 0.6 })
      );
    }
  }

  // --- Potted Houseplant (Цветок домашний) at (-0.65, -9.85) ---
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-0.65, TOP_FLOOR_Y, -9.85);
  const potMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.24, 0.17, 0.42, 16)),
    makeMat({ color: 0xb45309, roughness: 0.7 })
  );
  potMesh.position.y = 0.21;
  plantGroup.add(potMesh);
  const leafMat = makeMat({ color: 0x16a34a, roughness: 0.45 });
  for (let l = 0; l < 9; l++) {
    const ang = (l / 9) * Math.PI * 2;
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.02, 0.55 + (l % 3) * 0.14, 6)), leafMat);
    stem.position.set(Math.cos(ang) * 0.12, 0.58, Math.sin(ang) * 0.12);
    stem.rotation.z = -Math.cos(ang) * 0.36;
    stem.rotation.x = Math.sin(ang) * 0.36;
    const leaf = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 10, 8)), leafMat);
    leaf.scale.set(1.2, 0.18, 0.72);
    leaf.position.set(Math.cos(ang) * 0.26, 0.82 + (l % 3) * 0.1, Math.sin(ang) * 0.26);
    leaf.rotation.y = -ang;
    plantGroup.add(stem, leaf);
  }
  aptGroup.add(plantGroup);

  // --- PC Desk Setup (Компьютерный стол, комп, монитор, колонки, мышь, клавиатура) ---
  const pcDeskX = 0.65;
  const pcDeskZ = -9.75;
  addBox(aptGroup, 1.75, 0.06, 0.78, pcDeskX, TOP_FLOOR_Y + 0.76, pcDeskZ, woodDarkMat);
  addBox(aptGroup, 0.08, 0.74, 0.72, pcDeskX - 0.8, TOP_FLOOR_Y + 0.37, pcDeskZ, steelDoorMat);
  addBox(aptGroup, 0.08, 0.74, 0.72, pcDeskX + 0.8, TOP_FLOOR_Y + 0.37, pcDeskZ, steelDoorMat);
  // Chair
  addBox(aptGroup, 0.54, 0.08, 0.52, pcDeskX - 0.1, TOP_FLOOR_Y + 0.46, pcDeskZ + 0.72, makeMat({ color: 0x0f172a }));
  addBox(aptGroup, 0.52, 0.62, 0.08, pcDeskX - 0.1, TOP_FLOOR_Y + 0.78, pcDeskZ + 0.96, makeMat({ color: 0x0f172a }));
  addBox(aptGroup, 0.08, 0.44, 0.08, pcDeskX - 0.1, TOP_FLOOR_Y + 0.22, pcDeskZ + 0.72, chromeMat);
  // PC Tower + RGB strip
  addBox(aptGroup, 0.22, 0.46, 0.46, pcDeskX + 0.62, TOP_FLOOR_Y + 1.02, pcDeskZ - 0.04, makeMat({ color: 0x0f172a }));
  addBox(aptGroup, 0.02, 0.38, 0.03, pcDeskX + 0.51, TOP_FLOOR_Y + 1.02, pcDeskZ + 0.19, glowCyanMat);
  // Monitor + glowing desktop texture
  addBox(aptGroup, 0.18, 0.14, 0.04, pcDeskX - 0.1, TOP_FLOOR_Y + 0.85, pcDeskZ - 0.24, steelDoorMat);
  addBox(aptGroup, 0.74, 0.44, 0.04, pcDeskX - 0.1, TOP_FLOOR_Y + 1.09, pcDeskZ - 0.22, makeMat({ color: 0x090d16 }));
  const pcScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: makeTextCanvas(256, 144, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 256, 144);
        g.addColorStop(0, '#0f172a');
        g.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 144);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(16, 18, 120, 74);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(22, 24, 108, 62);
        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('NIGHT MOTO OS', 28, 48);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(152, 22, 86, 66);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 124, 256, 20);
      }),
    })
  );
  const pcScreenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.68, 0.38)), pcScreenMat);
  pcScreenMesh.position.set(pcDeskX - 0.1, TOP_FLOOR_Y + 1.09, pcDeskZ - 0.196);
  aptGroup.add(pcScreenMesh);
  let pcOn = true;
  // Two Stereo Speakers (Колонки)
  addBox(aptGroup, 0.12, 0.24, 0.14, pcDeskX - 0.58, TOP_FLOOR_Y + 0.91, pcDeskZ - 0.18, makeMat({ color: 0x1e293b }));
  addBox(aptGroup, 0.08, 0.08, 0.02, pcDeskX - 0.58, TOP_FLOOR_Y + 0.95, pcDeskZ - 0.1, glowCyanMat);
  addBox(aptGroup, 0.12, 0.24, 0.14, pcDeskX + 0.36, TOP_FLOOR_Y + 0.91, pcDeskZ - 0.18, makeMat({ color: 0x1e293b }));
  addBox(aptGroup, 0.08, 0.08, 0.02, pcDeskX + 0.36, TOP_FLOOR_Y + 0.95, pcDeskZ - 0.1, glowCyanMat);
  // Keyboard (Клавиатура) & Mouse (Мышь)
  addBox(aptGroup, 0.44, 0.025, 0.15, pcDeskX - 0.12, TOP_FLOOR_Y + 0.805, pcDeskZ + 0.12, makeMat({ color: 0x1e293b }));
  addBox(aptGroup, 0.41, 0.01, 0.12, pcDeskX - 0.12, TOP_FLOOR_Y + 0.818, pcDeskZ + 0.12, glowCyanMat);
  addBox(aptGroup, 0.07, 0.032, 0.11, pcDeskX + 0.24, TOP_FLOOR_Y + 0.81, pcDeskZ + 0.12, makeMat({ color: 0x0f172a }));

  // --- Kitchen (Кухня): Fridge with visible food inside, Counter, Stove, Sink, Table ---
  // Kitchen cabinet & stove counter along North wall of kitchen (X: [2.2..4.9], Z: -9.9)
  addBox(aptGroup, 2.7, 0.88, 0.72, 3.55, TOP_FLOOR_Y + 0.44, -9.98, whiteCeramicMat);
  addBox(aptGroup, 2.75, 0.05, 0.75, 3.55, TOP_FLOOR_Y + 0.9, -9.98, woodOakMat);
  // Stove top + burners
  addBox(aptGroup, 0.72, 0.04, 0.62, 2.8, TOP_FLOOR_Y + 0.94, -9.96, makeMat({ color: 0x0f172a }));
  // Kitchen sink & faucet
  addBox(aptGroup, 0.62, 0.04, 0.52, 4.2, TOP_FLOOR_Y + 0.93, -9.96, chromeMat);
  addBox(aptGroup, 0.04, 0.24, 0.04, 4.2, TOP_FLOOR_Y + 1.05, -10.18, chromeMat);
  // Upper kitchen cabinets
  addBox(aptGroup, 2.5, 0.75, 0.42, 3.5, TOP_FLOOR_Y + 2.15, -10.14, woodOakMat);
  // Dining table & 2 chairs
  addBox(aptGroup, 1.18, 0.05, 0.82, 4.65, TOP_FLOOR_Y + 0.76, -5.65, woodOakMat);
  addBox(aptGroup, 0.07, 0.74, 0.07, 4.15, TOP_FLOOR_Y + 0.37, -5.98, steelDoorMat);
  addBox(aptGroup, 0.07, 0.74, 0.07, 5.15, TOP_FLOOR_Y + 0.37, -5.98, steelDoorMat);
  addBox(aptGroup, 0.07, 0.74, 0.07, 4.15, TOP_FLOOR_Y + 0.37, -5.32, steelDoorMat);
  addBox(aptGroup, 0.07, 0.74, 0.07, 5.15, TOP_FLOOR_Y + 0.37, -5.32, steelDoorMat);
  addBox(aptGroup, 0.42, 0.46, 0.42, 4.65, TOP_FLOOR_Y + 0.23, -6.38, woodDarkMat);
  addBox(aptGroup, 0.42, 0.46, 0.42, 4.65, TOP_FLOOR_Y + 0.23, -4.92, woodDarkMat);

  // Refrigerator (Холодильник) at X=5.82, Z=-9.55 facing West (-X)
  const fridgeX = 5.82;
  const fridgeZ = -9.55;
  // Back & top/bottom/side hollow cabinet so opening door reveals shelves & food!
  addBox(aptGroup, 0.1, 2.02, 0.86, fridgeX + 0.38, TOP_FLOOR_Y + 1.01, fridgeZ, chromeMat); // East back
  addBox(aptGroup, 0.78, 2.02, 0.08, fridgeX, TOP_FLOOR_Y + 1.01, fridgeZ - 0.39, chromeMat); // North side
  addBox(aptGroup, 0.78, 2.02, 0.08, fridgeX, TOP_FLOOR_Y + 1.01, fridgeZ + 0.39, chromeMat); // South side
  addBox(aptGroup, 0.78, 0.14, 0.86, fridgeX, TOP_FLOOR_Y + 1.95, fridgeZ, chromeMat); // Top
  addBox(aptGroup, 0.78, 0.14, 0.86, fridgeX, TOP_FLOOR_Y + 0.07, fridgeZ, chromeMat); // Bottom
  addBox(aptGroup, 0.62, 1.78, 0.7, fridgeX + 0.06, TOP_FLOOR_Y + 1.01, fridgeZ, makeMat({ color: 0xe0f2fe, emissive: new THREE.Color(0xbae6fd), emissiveIntensity: 0.28 }));
  // 3 Interior Glass Shelves + Visible 3D Food!
  for (const sy of [0.58, 1.02, 1.44]) {
    addBox(aptGroup, 0.56, 0.03, 0.68, fridgeX + 0.02, TOP_FLOOR_Y + sy, fridgeZ, makeMat({ color: 0xbae6fd }));
  }
  // Food items inside fridge:
  addBox(aptGroup, 0.12, 0.24, 0.12, fridgeX - 0.06, TOP_FLOOR_Y + 1.58, fridgeZ - 0.18, whiteCeramicMat); // Milk carton
  addBox(aptGroup, 0.12, 0.24, 0.12, fridgeX - 0.06, TOP_FLOOR_Y + 1.58, fridgeZ + 0.0, makeMat({ color: 0xf97316 })); // Juice carton
  addBox(aptGroup, 0.32, 0.07, 0.32, fridgeX + 0.02, TOP_FLOOR_Y + 1.09, fridgeZ + 0.05, makeMat({ color: 0xdc2626 })); // Pizza box
  addBox(aptGroup, 0.16, 0.1, 0.16, fridgeX - 0.05, TOP_FLOOR_Y + 1.11, fridgeZ - 0.2, makeMat({ color: 0xfacc15 })); // Cheese block
  for (let a = 0; a < 3; a++) {
    const apple = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.065, 10, 8)),
      makeMat({ color: a === 1 ? 0x22c55e : 0xef4444 })
    );
    apple.position.set(fridgeX - 0.08, TOP_FLOOR_Y + 0.66, fridgeZ - 0.18 + a * 0.16);
    aptGroup.add(apple);
  }
  const fridgeDoorHinge = new THREE.Group();
  fridgeDoorHinge.position.set(fridgeX - 0.39, TOP_FLOOR_Y, fridgeZ - 0.42);
  addBox(fridgeDoorHinge, 0.06, 1.98, 0.84, 0, 1.01, 0.42, chromeMat);
  addBox(fridgeDoorHinge, 0.05, 0.56, 0.04, -0.04, 1.15, 0.74, brassMat);
  aptGroup.add(fridgeDoorHinge);
  let fridgeOpen = false;
  let fridgeFrac = 0;

  // --- Bathroom & Toilet (Ванная и Туалет: X [1.9..6.4], Z [-3.3..2.0]) ---
  // Toilet (Унитаз) at (5.75, 1.35)
  addBox(aptGroup, 0.48, 0.4, 0.44, 5.75, TOP_FLOOR_Y + 0.2, 1.35, whiteCeramicMat);
  addBox(aptGroup, 0.26, 0.46, 0.44, 6.08, TOP_FLOOR_Y + 0.62, 1.35, whiteCeramicMat);
  addBox(aptGroup, 0.44, 0.05, 0.4, 5.72, TOP_FLOOR_Y + 0.42, 1.35, whiteCeramicMat);
  // Washbasin Sink + Chrome Faucet (Раковина и кран) at (5.92, -0.45)
  addBox(aptGroup, 0.52, 0.78, 0.68, 5.95, TOP_FLOOR_Y + 0.39, -0.45, whiteCeramicMat);
  addBox(aptGroup, 0.05, 0.22, 0.05, 6.14, TOP_FLOOR_Y + 0.88, -0.45, chromeMat);
  addBox(aptGroup, 0.16, 0.04, 0.04, 6.06, TOP_FLOOR_Y + 0.98, -0.45, chromeMat);
  addBox(aptGroup, 0.04, 0.86, 0.62, 6.28, TOP_FLOOR_Y + 1.48, -0.45, makeMat({ color: 0xbae6fd, roughness: 0.1, metalness: 0.88 })); // Mirror
  const sinkWaterMesh = addBox(aptGroup, 0.025, 0.22, 0.025, 5.98, TOP_FLOOR_Y + 0.86, -0.45, waterMat);
  sinkWaterMesh.visible = false;
  let tapRunning = false;

  // Bathtub & Shower (Ванна и Душ) along North-East bathroom wall (X: [3.6..6.2], Z: -2.65)
  addBox(aptGroup, 2.25, 0.56, 0.88, 5.05, TOP_FLOOR_Y + 0.28, -2.72, whiteCeramicMat);
  addBox(aptGroup, 1.98, 0.08, 0.68, 5.05, TOP_FLOOR_Y + 0.46, -2.72, makeMat({ color: 0x7dd3fc }));
  addBox(aptGroup, 0.05, 1.55, 0.05, 6.18, TOP_FLOOR_Y + 1.25, -2.72, chromeMat);
  addBox(aptGroup, 0.24, 0.05, 0.18, 6.04, TOP_FLOOR_Y + 2.02, -2.72, chromeMat);
  const showerWaterGroup = new THREE.Group();
  for (let w = 0; w < 6; w++) {
    const drop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 1.45, 6)), waterMat);
    drop.position.set(5.96 - (w % 3) * 0.08, TOP_FLOOR_Y + 1.25, -2.82 + Math.floor(w / 3) * 0.18);
    showerWaterGroup.add(drop);
  }
  showerWaterGroup.visible = false;
  aptGroup.add(showerWaterGroup);
  let showerRunning = false;

  // Towel Rail & Towels (Полотенца) at (3.6, -3.22)
  addBox(aptGroup, 0.92, 0.04, 0.08, 3.65, TOP_FLOOR_Y + 1.38, -3.22, chromeMat);
  addBox(aptGroup, 0.34, 0.56, 0.06, 3.42, TOP_FLOOR_Y + 1.12, -3.18, makeMat({ color: 0x38bdf8, roughness: 0.9 }));
  addBox(aptGroup, 0.34, 0.56, 0.06, 3.88, TOP_FLOOR_Y + 1.12, -3.18, makeMat({ color: 0xf43f5e, roughness: 0.9 }));

  // Washing Machine (Стиральная машина) at (5.88, -1.55)
  addBox(aptGroup, 0.68, 0.88, 0.66, 5.92, TOP_FLOOR_Y + 0.44, -1.55, whiteCeramicMat);
  const washerDrumPivot = new THREE.Group();
  washerDrumPivot.position.set(5.57, TOP_FLOOR_Y + 0.46, -1.55);
  const drumRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.2, 0.032, 10, 20)), chromeMat);
  drumRing.rotation.y = Math.PI / 2;
  const drumGlass = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16)),
    makeMat({ color: 0x1e293b, roughness: 0.2 })
  );
  drumGlass.rotation.z = Math.PI / 2;
  const drumShirt = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.05, 0.16, 0.12)),
    makeMat({ color: 0x38bdf8 })
  );
  drumShirt.position.set(-0.02, 0.06, 0.04);
  washerDrumPivot.add(drumRing, drumGlass, drumShirt);
  aptGroup.add(washerDrumPivot);
  let washerRunning = false;

  // =========================================================================
  // 5. COLLISION BOXES + CONTINUOUS FLOOR-Y + INTERACTIONS
  // =========================================================================
  const staticBoxes: BoxCollider2D[] = [
    // Pod walls (X [-5.4..5.5], Z [2.1..12.3])
    { minX: -5.6, maxX: -5.25, minZ: 2.0, maxZ: 12.4, minY: 0, maxY: 13.0 },
    { minX: 5.35, maxX: 5.7, minZ: 2.0, maxZ: 12.4, minY: 0, maxY: 13.0 },
    { minX: -5.6, maxX: 5.7, minZ: 12.18, maxZ: 12.5, minY: 0, maxY: 13.0 },
    // North wall of подъезд (Floors 1..3 solid; Floor 4 solid outside doorway [-0.46..0.46])
    { minX: -5.6, maxX: 5.7, minZ: 1.96, maxZ: 2.24, minY: 0, maxY: 9.1 },
    { minX: -5.6, maxX: -0.48, minZ: 1.96, maxZ: 2.24, minY: 9.1, maxY: 13.0 },
    { minX: 0.48, maxX: 5.7, minZ: 1.96, maxZ: 2.24, minY: 9.1, maxY: 13.0 },
    // Elevator shaft north, south, west walls
    { minX: -5.1, maxX: -2.6, minZ: 4.8, maxZ: 5.0, minY: 0, maxY: 13.0 },
    { minX: -5.1, maxX: -2.6, minZ: 7.0, maxZ: 7.2, minY: 0, maxY: 13.0 },
    { minX: -5.15, maxX: -4.92, minZ: 4.8, maxZ: 7.2, minY: 0, maxY: 13.0 },
    // Apartment outer walls (Y >= 9.1)
    { minX: -6.55, maxX: -6.28, minZ: -10.6, maxZ: 2.1, minY: 9.1, maxY: 13.0 },
    { minX: 6.32, maxX: 6.6, minZ: -10.6, maxZ: 2.1, minY: 9.1, maxY: 13.0 },
    { minX: -6.55, maxX: 6.6, minZ: -10.65, maxZ: -10.35, minY: 9.1, maxY: 13.0 },
    // Kitchen / Bathroom divider wall
    { minX: 1.8, maxX: 6.45, minZ: -3.52, maxZ: -3.28, minY: 9.1, maxY: 13.0 },
    // Living-to-Kitchen/Bath wall segments leaving doorway openings Z[-6.6..-4.8] & Z[-1.9..-0.2]
    { minX: 1.68, maxX: 1.92, minZ: -10.5, maxZ: -6.6, minY: 9.1, maxY: 13.0 },
    { minX: 1.68, maxX: 1.92, minZ: -4.8, maxZ: -1.9, minY: 9.1, maxY: 13.0 },
    { minX: 1.68, maxX: 1.92, minZ: -0.2, maxZ: 2.1, minY: 9.1, maxY: 13.0 },
    // Furniture colliders inside Apartment №42 (Y >= 9.1)
    { minX: -6.2, maxX: -4.02, minZ: -10.0, maxZ: -8.4, minY: 9.1, maxY: 11.2 }, // Bed
    { minX: -6.28, maxX: -5.54, minZ: -6.26, maxZ: -4.54, minY: 9.1, maxY: 12.0 }, // Wardrobe
    { minX: -6.3, maxX: -5.8, minZ: -3.3, maxZ: -1.9, minY: 9.1, maxY: 12.0 }, // Bookshelf
    { minX: -0.24, maxX: 1.54, minZ: -10.16, maxZ: -9.35, minY: 9.1, maxY: 11.2 }, // PC desk
    { minX: 2.2, maxX: 4.9, minZ: -10.36, maxZ: -9.6, minY: 9.1, maxY: 11.2 }, // Kitchen counter
    { minX: 5.4, maxX: 6.24, minZ: -10.0, maxZ: -9.12, minY: 9.1, maxY: 11.8 }, // Fridge
    { minX: 4.06, maxX: 5.24, minZ: -6.08, maxZ: -5.24, minY: 9.1, maxY: 11.0 }, // Kitchen table
    { minX: 3.92, maxX: 6.2, minZ: -3.18, maxZ: -2.28, minY: 9.1, maxY: 11.0 }, // Bathtub
    { minX: 5.58, maxX: 6.28, minZ: -1.9, maxZ: -0.1, minY: 9.1, maxY: 11.2 }, // Washer + sink
    { minX: 5.5, maxX: 6.24, minZ: 1.1, maxZ: 1.6, minY: 9.1, maxY: 11.0 }, // Toilet
    // Stairwell void guardrails on upper landings (Floors 2..4)
    { minX: 1.52, maxX: 1.72, minZ: 2.1, maxZ: 8.42, minY: 2.9, maxY: 13.0 },
    { minX: 1.52, maxX: 3.5, minZ: 8.28, maxZ: 8.48, minY: 2.9, maxY: 13.0 },
    // Center stair handrail between lower & upper flight
    { minX: 3.42, maxX: 3.58, minZ: 3.8, maxZ: 8.4, minY: 0, maxY: 9.5 },
  ];

  const isPlayerInsideCabXZ = (x: number, z: number): boolean =>
    x >= -4.9 && x <= -2.74 && z >= 5.02 && z <= 6.98;

  const getFloorY = (x: number, z: number, currentY: number): number => {
    // 1. Inside Apartment №42 (north of Z = 2.08)
    if (z <= 2.08) {
      return TOP_FLOOR_Y;
    }

    // 2. Inside Elevator Cab
    if (isPlayerInsideCabXZ(x, z)) {
      return elevatorState.cabY;
    }

    // 3. On one of the Staircase flights (X in [1.62..5.4], Z in [2.1..8.4])
    if (x >= 1.62 && x <= 5.45 && z >= 2.05 && z <= 8.4) {
      let bestY = Math.round(currentY / FLOOR_HEIGHT) * FLOOR_HEIGHT;
      let bestDiff = 999;

      for (let f = 0; f < FLOOR_COUNT - 1; f++) {
        const base = f * FLOOR_HEIGHT;
        const mid = base + FLOOR_HEIGHT * 0.5;
        let candY = base;
        if (z <= 3.82) {
          candY = mid;
        } else if (x < 3.5) {
          const u = THREE.MathUtils.clamp((8.4 - z) / 4.6, 0, 1);
          candY = base + u * (FLOOR_HEIGHT * 0.5);
        } else {
          const u = THREE.MathUtils.clamp((z - 3.8) / 4.6, 0, 1);
          candY = mid + u * (FLOOR_HEIGHT * 0.5);
        }
        const diff = Math.abs(candY - currentY);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestY = candY;
        }
      }
      // Also compare against floor level right near top/bottom edge (8.4)
      const nearestFloor = THREE.MathUtils.clamp(
        Math.round(currentY / FLOOR_HEIGHT),
        0,
        FLOOR_COUNT - 1
      ) * FLOOR_HEIGHT;
      if (z > 8.15 && Math.abs(nearestFloor - currentY) < bestDiff) {
        return nearestFloor;
      }
      return bestY;
    }

    // 4. Flat Floor Lobby / Landings (1..4)
    const nearestFloorIdx = THREE.MathUtils.clamp(
      Math.round(currentY / FLOOR_HEIGHT),
      0,
      FLOOR_COUNT - 1
    );
    return nearestFloorIdx * FLOOR_HEIGHT;
  };

  const resolveCollision = (
    inX: number,
    inZ: number,
    currentY: number,
    radius = 0.32
  ): { x: number; z: number } => {
    let x = inX;
    let z = inZ;

    // Closed apartment door barrier
    if (!aptDoorOpen && aptDoorFrac < 0.55 && currentY >= 8.5) {
      if (Math.abs(x) < 0.65 && z > 1.85 && z < 2.38) {
        z = z >= 2.1 ? Math.max(z, 2.38) : Math.min(z, 1.85);
      }
    }

    // Closed elevator door barrier on landing side (-2.62)
    const curFloorIdx = THREE.MathUtils.clamp(Math.round(currentY / FLOOR_HEIGHT) + 1, 1, 4);
    const cabAtThisFloor =
      !elevatorState.isMoving &&
      elevatorState.currentFloor === curFloorIdx &&
      elevatorState.doorOpenFrac > 0.6;
    if (!cabAtThisFloor && z >= 4.95 && z <= 7.05) {
      if (x < -2.42 && x > -2.86) {
        x = x <= -2.64 ? -2.86 : -2.42;
      }
    }

    // Static AABBs at matching vertical slice
    for (let i = 0; i < staticBoxes.length; i++) {
      const b = staticBoxes[i];
      if (currentY + 0.35 < b.minY || currentY > b.maxY) continue;
      const exMinX = b.minX - radius;
      const exMaxX = b.maxX + radius;
      const exMinZ = b.minZ - radius;
      const exMaxZ = b.maxZ + radius;
      if (x > exMinX && x < exMaxX && z > exMinZ && z < exMaxZ) {
        const dL = x - exMinX;
        const dR = exMaxX - x;
        const dB = z - exMinZ;
        const dT = exMaxZ - z;
        const m = Math.min(dL, dR, dB, dT);
        if (m === dL) x = exMinX;
        else if (m === dR) x = exMaxX;
        else if (m === dB) z = exMinZ;
        else z = exMaxZ;
      }
    }

    return { x, z };
  };

  const getInteractPrompt = (x: number, z: number, currentY: number): string | null => {
    const floorNum = Math.round(currentY / FLOOR_HEIGHT) + 1;

    // Floor 1 Street Exit
    if (floorNum === 1 && Math.hypot(x - 0, z - 11.7) < 1.35) {
      return '[E] Выйти на улицу (во двор дома)';
    }

    // Inside Elevator Cab
    if (isPlayerInsideCabXZ(x, z)) {
      if (elevatorState.isMoving) {
        return `Лифт едет на ${elevatorState.targetFloor} этаж...`;
      }
      return `[E] Выбрать этаж лифта (сейчас ${elevatorState.currentFloor} эт.)`;
    }

    // Outside Elevator Call Button on any floor
    if (Math.abs(currentY - (floorNum - 1) * FLOOR_HEIGHT) < 0.5 && Math.hypot(x - -2.3, z - 6.5) < 1.45) {
      return elevatorState.currentFloor === floorNum && !elevatorState.isMoving
        ? `Лифт открыт (${floorNum} эт.) — войдите в кабину`
        : `[E] Вызвать лифт на ${floorNum} этаж`;
    }

    // 4th Floor Doors (Kв. 41, 42, 43, 44)
    if (currentY > 8.8) {
      if (Math.hypot(x - 0, z - 2.1) < 1.45) {
        return aptDoorOpen ? '[E] Закрыть дверь Кв. 42' : '[E] Открыть дверь своей квартиры (Кв. 42)';
      }
      if (Math.hypot(x - -2.25, z - 10.2) < 1.35) {
        return '[E] Позвонить в звонок Кв. 41 (глазок)';
      }
      if (Math.hypot(x - -0.8, z - 11.75) < 1.35) {
        return '[E] Позвонить в звонок Кв. 43 (глазок)';
      }
      if (Math.hypot(x - 2.8, z - 11.75) < 1.35) {
        return '[E] Позвонить в звонок Кв. 44 (глазок)';
      }

      // Inside Apartment №42 Interactions
      if (z < 2.0) {
        if (Math.hypot(x - 1.05, z - 1.65) < 1.15) {
          return roomLightsOn ? '[E] Выключить люстру и свет' : '[E] Включить люстру и свет';
        }
        if (Math.hypot(x - -5.1, z - -5.4) < 1.45) {
          return wardrobeOpen ? '[E] Закрыть шкаф с одеждой' : '[E] Открыть шкаф с одеждой';
        }
        if (Math.hypot(x - -5.4, z - -7.85) < 1.25) {
          return '[E] Проверить будильник на тумбочке';
        }
        if (Math.hypot(x - -4.3, z - -8.5) < 1.65) {
          return '[E] Прилечь отдохнуть на кровать (+25 HP)';
        }
        if (Math.hypot(x - 0.55, z - -8.9) < 1.45) {
          return pcOn ? '[E] Выключить компьютер' : '[E] Включить компьютер';
        }
        if (Math.hypot(x - 5.15, z - -9.55) < 1.45) {
          return fridgeOpen
            ? '[E] Взять перекус из холодильника (+15 HP) / Закрыть'
            : '[E] Открыть холодильник (посмотреть еду)';
        }
        if (Math.hypot(x - 5.35, z - -0.45) < 1.25) {
          return tapRunning ? '[E] Закрыть кран умывальника' : '[E] Открыть кран с водой';
        }
        if (Math.hypot(x - 5.2, z - -1.55) < 1.25) {
          return washerRunning ? '[E] Остановить стиральную машину' : '[E] Запустить стиральную машину';
        }
        if (Math.hypot(x - 4.7, z - -2.3) < 1.45) {
          return showerRunning ? '[E] Выключить душ' : '[E] Включить душ в ванной';
        }
      }
    }

    return null;
  };

  const selectElevatorFloor = (floor: 1 | 2 | 3 | 4, audio: InteriorAudioCallbacks) => {
    if (elevatorState.targetFloor === floor) return;
    elevatorState.targetFloor = floor;
    elevatorState.isMoving = true;
    elevatorState.waitTimer = 0.45;
    audio.onToast?.(`Лифт отправляется на ${floor} этаж`);
  };

  const interact = (
    x: number,
    z: number,
    currentY: number,
    audio: InteriorAudioCallbacks
  ): InteriorInteractResult => {
    const floorNum = Math.round(currentY / FLOOR_HEIGHT) + 1;

    if (floorNum === 1 && Math.hypot(x - 0, z - 11.7) < 1.35) {
      audio.onDoorOpenClose?.(true);
      return { action: 'exit_street' };
    }

    if (isPlayerInsideCabXZ(x, z)) {
      if (elevatorState.isMoving) return { action: 'handled' };
      return { action: 'elevator_panel' };
    }

    if (Math.abs(currentY - (floorNum - 1) * FLOOR_HEIGHT) < 0.5 && Math.hypot(x - -2.3, z - 6.5) < 1.45) {
      if (elevatorState.currentFloor !== floorNum || elevatorState.isMoving) {
        elevatorState.targetFloor = floorNum;
        elevatorState.isMoving = true;
        elevatorState.waitTimer = 0.35;
        audio.onToast?.(`Лифт вызван на ${floorNum} этаж`);
      } else {
        audio.onToast?.('Кабина уже на вашем этаже — заходите внутрь');
      }
      return { action: 'handled' };
    }

    if (currentY > 8.8) {
      if (Math.hypot(x - 0, z - 2.1) < 1.45) {
        aptDoorOpen = !aptDoorOpen;
        audio.onDoorOpenClose?.(aptDoorOpen);
        return { action: 'handled' };
      }
      if (Math.hypot(x - -2.25, z - 10.2) < 1.35) {
        audio.onDoorbell?.();
        audio.onToast?.('Кв. 41: Вы посмотрели в глазок — за дверью никого нет');
        return { action: 'handled' };
      }
      if (Math.hypot(x - -0.8, z - 11.75) < 1.35) {
        audio.onDoorbell?.();
        audio.onToast?.('Кв. 43: Соседи на ночной смене, дома никого');
        return { action: 'handled' };
      }
      if (Math.hypot(x - 2.8, z - 11.75) < 1.35) {
        audio.onDoorbell?.();
        audio.onToast?.('Кв. 44: Тишина — дверь заперта');
        return { action: 'handled' };
      }

      if (z < 2.0) {
        if (Math.hypot(x - 1.05, z - 1.65) < 1.15) {
          roomLightsOn = !roomLightsOn;
          aptLivingLight.intensity = roomLightsOn ? 3.2 : 0.35;
          aptKitchenLight.intensity = roomLightsOn ? 2.2 : 0.25;
          aptBathLight.intensity = roomLightsOn ? 2.1 : 0.25;
          for (const b of chandelierBulbs) b.visible = roomLightsOn;
          audio.onToast?.(roomLightsOn ? 'Люстра и освещение включены' : 'Основной свет выключен');
          return { action: 'handled' };
        }
        if (Math.hypot(x - -5.1, z - -5.4) < 1.45) {
          wardrobeOpen = !wardrobeOpen;
          audio.onDoorOpenClose?.(wardrobeOpen);
          return { action: 'handled' };
        }
        if (Math.hypot(x - -5.4, z - -7.85) < 1.25) {
          alarmShakeTimer = 1.6;
          audio.onAlarmRing?.();
          audio.onToast?.('Будильник прозвенел — время 01:30 ночи');
          return { action: 'handled' };
        }
        if (Math.hypot(x - -4.3, z - -8.5) < 1.65) {
          audio.onHeal?.(25, 'Вы немного отдохнули дома (+25 HP)');
          return { action: 'handled' };
        }
        if (Math.hypot(x - 0.55, z - -8.9) < 1.45) {
          pcOn = !pcOn;
          pcScreenMesh.visible = pcOn;
          audio.onToast?.(pcOn ? 'Компьютер и монитор включены' : 'Компьютер переведён в спящий режим');
          return { action: 'handled' };
        }
        if (Math.hypot(x - 5.15, z - -9.55) < 1.45) {
          if (!fridgeOpen) {
            fridgeOpen = true;
            audio.onFridgeDoor?.(true);
            audio.onToast?.('В холодильнике: молоко, сок, пицца, сыр и яблоки');
          } else {
            fridgeOpen = false;
            audio.onFridgeDoor?.(false);
            audio.onHeal?.(15, 'Перекус из холодильника (+15 HP)');
          }
          return { action: 'handled' };
        }
        if (Math.hypot(x - 5.35, z - -0.45) < 1.25) {
          tapRunning = !tapRunning;
          sinkWaterMesh.visible = tapRunning;
          audio.onWaterTap?.(tapRunning);
          return { action: 'handled' };
        }
        if (Math.hypot(x - 5.2, z - -1.55) < 1.25) {
          washerRunning = !washerRunning;
          audio.onToast?.(washerRunning ? 'Стиральная машина запущена' : 'Стирка остановлена');
          return { action: 'handled' };
        }
        if (Math.hypot(x - 4.7, z - -2.3) < 1.45) {
          showerRunning = !showerRunning;
          showerWaterGroup.visible = showerRunning;
          audio.onWaterTap?.(showerRunning);
          return { action: 'handled' };
        }
      }
    }

    return { action: 'none' };
  };

  const update = (dt: number, elapsedSec: number, _playerY: number) => {
    // 1. Elevator movement & doors
    const targetY = (elevatorState.targetFloor - 1) * FLOOR_HEIGHT;
    if (elevatorState.isMoving) {
      if (elevatorState.doorOpenFrac > 0.02) {
        elevatorState.doorOpenFrac = THREE.MathUtils.damp(elevatorState.doorOpenFrac, 0, 8.5, dt);
      } else if (elevatorState.waitTimer > 0) {
        elevatorState.waitTimer -= dt;
      } else {
        const dy = targetY - elevatorState.cabY;
        const speed = 2.6;
        if (Math.abs(dy) <= speed * dt) {
          elevatorState.cabY = targetY;
          elevatorState.currentFloor = elevatorState.targetFloor;
          elevatorState.isMoving = false;
        } else {
          elevatorState.cabY += Math.sign(dy) * speed * dt;
          elevatorState.currentFloor = Math.round(elevatorState.cabY / FLOOR_HEIGHT) + 1;
        }
      }
    } else {
      elevatorState.doorOpenFrac = THREE.MathUtils.damp(elevatorState.doorOpenFrac, 1, 6.5, dt);
    }

    elevatorCab.position.y = elevatorState.cabY;
    cabLeftDoor.position.z = 5.68 - elevatorState.doorOpenFrac * 0.56;
    cabRightDoor.position.z = 6.32 + elevatorState.doorOpenFrac * 0.56;

    for (let f = 0; f < FLOOR_COUNT; f++) {
      const ld = landingDoors[f];
      const shouldOpen = !elevatorState.isMoving && elevatorState.currentFloor === f + 1;
      ld.openFrac = THREE.MathUtils.damp(
        ld.openFrac,
        shouldOpen ? elevatorState.doorOpenFrac : 0,
        8.5,
        dt
      );
      ld.leftDoor.position.z = 5.68 - ld.openFrac * 0.56;
      ld.rightDoor.position.z = 6.32 + ld.openFrac * 0.56;
    }

    // 2. Hinged Doors (Apt 42, Wardrobe, Fridge)
    aptDoorFrac = THREE.MathUtils.damp(aptDoorFrac, aptDoorOpen ? 1 : 0, 8.5, dt);
    aptDoorHinge.rotation.y = -1.48 * aptDoorFrac;

    wardrobeFrac = THREE.MathUtils.damp(wardrobeFrac, wardrobeOpen ? 1 : 0, 7.5, dt);
    wardrobeDoorLeft.rotation.y = -1.55 * wardrobeFrac;
    wardrobeDoorRight.rotation.y = 1.55 * wardrobeFrac;

    fridgeFrac = THREE.MathUtils.damp(fridgeFrac, fridgeOpen ? 1 : 0, 8.0, dt);
    fridgeDoorHinge.rotation.y = 1.52 * fridgeFrac;
    fridgeInnerLight.intensity = fridgeFrac * 2.4;

    // 3. Washing machine drum spin & shower/sink shimmer & alarm vibration
    if (washerRunning) {
      washerDrumPivot.rotation.x += dt * 7.5;
    }
    if (showerRunning) {
      showerWaterGroup.position.y = Math.sin(elapsedSec * 28) * 0.03;
    }
    if (alarmShakeTimer > 0) {
      alarmShakeTimer = Math.max(0, alarmShakeTimer - dt);
      alarmGroup.rotation.z = Math.sin(elapsedSec * 45) * 0.14;
    } else {
      alarmGroup.rotation.z = 0;
    }
  };

  return {
    rootGroup,
    getSpawnPoseAtLobby: () => ({ x: 0, y: 0, z: 10.6, yaw: 0 }),
    getFloorY,
    resolveCollision,
    getInteractPrompt,
    interact,
    getElevatorState: (x?: number, z?: number) => ({
      currentFloor: elevatorState.currentFloor,
      targetFloor: elevatorState.targetFloor,
      isMoving: elevatorState.isMoving,
      playerInsideCab:
        x !== undefined && z !== undefined ? isPlayerInsideCabXZ(x, z) : false,
    }),
    selectElevatorFloor,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
