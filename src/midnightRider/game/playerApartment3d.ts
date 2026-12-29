import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  DEFAULT_PLAYER_APPEARANCE,
  PLAYER_BAGS,
  PLAYER_BELTS,
  PLAYER_CHAINS,
  PLAYER_GLASSES,
  PLAYER_HATS,
  PLAYER_PANTS,
  PLAYER_PERFUMES,
  PLAYER_SHIRTS,
  PLAYER_SHOES,
  PLAYER_WATCHES,
  PlayerAppearanceConfig,
} from './types';
import { buildCharacterShoeRig, buildWearableBagRig } from './wearables3d';

export interface InteriorAudioCallbacks {
  onDoorOpenClose?: (isOpen: boolean) => void;
  onDoorbell?: () => void;
  onElevatorChime?: () => void;
  onFridgeDoor?: (isOpen: boolean) => void;
  onWaterTap?: (active: boolean) => void;
  onAlarmRing?: () => void;
  onMicrowaveBeep?: () => void;
  onSmartHomeClick?: () => void;
  onOpenWardrobe?: () => void;
  onOpenSmartHome?: () => void;
  onToast?: (msg: string) => void;
  onHeal?: (amount: number, msg: string) => void;
  onSaveHomeProgress?: () => void;
}

export interface SmartHomeState {
  daylightOn: boolean;
  neonGarlandOn: boolean;
  curtainsOpen: boolean;
  acOn: boolean;
  tvChannel: number;
  recliner1Open: boolean;
  recliner2Open: boolean;
  plasmaMode: number;
  bedBlanketOn: boolean;
}

export type SmartHomeToggleKey =
  | 'daylightOn'
  | 'neonGarlandOn'
  | 'curtainsOpen'
  | 'acOn'
  | 'tvToggle'
  | 'allLightsOff';

export type ApartmentSeatId = 'pc_chair' | 'sofa' | 'recliner1' | 'recliner2' | 'bed';

export interface ApartmentSeatPose {
  seatId: ApartmentSeatId;
  label: string;
  seatX: number;
  seatY: number;
  seatZ: number;
  seatYaw: number;
  standX: number;
  standZ: number;
  recline01: number;
  onDesk: boolean;
  isRecliner: boolean;
  isOpen: boolean;
  isBed?: boolean;
  blanketOn?: boolean;
}

export interface MirrorRenderCallbacks {
  onBeforeMirrorRender?: () => void;
  onAfterMirrorRender?: () => void;
}

export interface InteriorInteractResult {
  action: 'none' | 'exit_street' | 'elevator_panel' | 'handled' | 'toggle_sit';
  seatId?: ApartmentSeatId;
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
  clampCameraPosition: (
    playerX: number,
    playerY: number,
    playerZ: number,
    camX: number,
    camY: number,
    camZ: number
  ) => { x: number; y: number; z: number };
  getInteractPrompt: (
    x: number,
    z: number,
    currentY: number,
    activeSeatId?: ApartmentSeatId | null
  ) => string | null;
  interact: (
    x: number,
    z: number,
    currentY: number,
    audio: InteriorAudioCallbacks,
    activeSeatId?: ApartmentSeatId | null
  ) => InteriorInteractResult;
  getSeatPose: (seatId: ApartmentSeatId) => ApartmentSeatPose | null;
  toggleNearestRecliner: (
    x: number,
    z: number,
    currentY: number,
    activeSeatId: ApartmentSeatId | null,
    audio: InteriorAudioCallbacks
  ) => boolean;
  setMirrorCallbacks: (cbs: MirrorRenderCallbacks | null) => void;
  setShowcaseAppearance: (appearance: PlayerAppearanceConfig) => void;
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
  getSmartHomeState: () => SmartHomeState;
  setSmartHomeSetting: (
    key: SmartHomeToggleKey,
    audio?: InteriorAudioCallbacks
  ) => SmartHomeState;
  getWardrobeCamPose?: () => {
    camX: number;
    camY: number;
    camZ: number;
    lookX: number;
    lookY: number;
    lookZ: number;
  };
  isNearPcDesk?: (x: number, z: number, currentY: number) => boolean;
  update: (dt: number, elapsedSec: number, playerY: number, playerZ?: number) => void;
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

  const makePhysMat = (params: THREE.MeshPhysicalMaterialParameters) =>
    track(createAdaptivePbrMaterial(params));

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

  // =========================================================================
  // LUXURY PROCEDURAL TEXTURES (Calacatta White Marble, Nero Marquina, Forbes)
  // =========================================================================
  const calacattaTex = makeTextCanvas(512, 512, (ctx) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle large-format marble tile grout grid
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= 512; g += 128) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }
    // Soft grey & champagne marble veining
    for (let v = 0; v < 24; v++) {
      ctx.strokeStyle =
        v % 4 === 0 ? 'rgba(217, 179, 130, 0.20)' : 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 1.2 + (v % 3) * 0.9;
      ctx.beginPath();
      let vx = (v * 83) % 512;
      let vy = (v * 59) % 512;
      ctx.moveTo(vx, vy);
      for (let s = 0; s < 5; s++) {
        vx += ((v + s) % 2 === 0 ? 48 : 34) + (s * 7);
        vy += ((s * 29 + v * 17) % 52) - 24;
        ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }
  });
  calacattaTex.wrapS = THREE.RepeatWrapping;
  calacattaTex.wrapT = THREE.RepeatWrapping;
  calacattaTex.repeat.set(3, 3);

  const neroMarbleTex = makeTextCanvas(256, 256, (ctx) => {
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(0, 0, 256, 256);
    for (let v = 0; v < 14; v++) {
      ctx.strokeStyle = v % 3 === 0 ? 'rgba(226, 232, 240, 0.28)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      let x = (v * 41) % 256;
      let y = (v * 67) % 256;
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += 36;
        y += ((s * 19 + v * 13) % 44) - 20;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
  neroMarbleTex.wrapS = THREE.RepeatWrapping;
  neroMarbleTex.wrapT = THREE.RepeatWrapping;
  neroMarbleTex.repeat.set(2, 2);

  // =========================================================================
  // SHARED SNOW-WHITE LUXURY TECH MATERIALS
  // =========================================================================
  const snowWhiteWallMat = makeMat({
    color: 0xfbfdff,
    roughness: 0.48,
    metalness: 0.03,
    envMapIntensity: 0.65,
  });
  const snowWhiteCeilingMat = makeMat({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.02,
  });
  const snowWhiteLacquerMat = makePhysMat({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.06,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.1,
  });
  const calacattaFloorMat = makePhysMat({
    map: calacattaTex,
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.06,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.05,
  });
  const neroMarbleMat = makePhysMat({
    map: neroMarbleTex,
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 0.88,
    envMapIntensity: 1.25,
  });
  const stairMarbleMat = makePhysMat({
    map: calacattaTex,
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 0.72,
  });
  const chromeMat = makeMat({
    color: 0xf1f5f9,
    roughness: 0.14,
    metalness: 0.95,
    envMapIntensity: 1.85,
  });
  const darkTrimMat = makeMat({
    color: 0x0f172a,
    roughness: 0.34,
    metalness: 0.48,
  });
  const obsidianDoorMat = makePhysMat({
    color: 0x111827,
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 0.75,
  });
  const brushedGoldMat = makeMat({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 1.6,
  });
  const architecturalGlassMat = track(
    createAdaptivePbrMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.05,
      metalness: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1.4,
    })
  );
  const clearTableGlassMat = track(
    createAdaptivePbrMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      depthWrite: false,
      envMapIntensity: 1.5,
    })
  );
  const mirrorGlassMat = makeMat({
    color: 0xe2e8f0,
    roughness: 0.04,
    metalness: 0.96,
    envMapIntensity: 1.8,
  });
  const italianWhiteLeatherMat = makePhysMat({
    color: 0xfafaf9,
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.18,
    clearcoatRoughness: 0.48,
  });
  const italianCharcoalLeatherMat = makePhysMat({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.03,
    clearcoat: 0.16,
  });
  const daylightPanelMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf4f9ff })
  );
  const glowWarmMat = track(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  const glowCyanMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const glowPinkMat = track(new THREE.MeshBasicMaterial({ color: 0xec4899 }));
  const waterMat = track(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
  );

  // Animated Blue <-> Pink Neon Garland Materials (8 staggered phase materials)
  const neonStripMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    neonStripMats.push(track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 })));
  }

  // =========================================================================
  // INTERIOR LIGHTING RIG
  // =========================================================================
  const interiorHemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 1.05);
  rootGroup.add(interiorHemi);

  const stairwellLights: THREE.PointLight[] = [];
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const pl = new THREE.PointLight(0xf1f5f9, 2.3, 14.5, 1.35);
    pl.position.set(0.2, f * FLOOR_HEIGHT + 2.8, 7.2);
    rootGroup.add(pl);
    stairwellLights.push(pl);
  }

  // Penthouse Daylight Fluorescent Lights (Лампы дневного света)
  const aptLivingDayLight = new THREE.PointLight(0xf5f9ff, 3.6, 15.0, 1.2);
  aptLivingDayLight.position.set(-1.5, TOP_FLOOR_Y + 2.78, -5.2);
  rootGroup.add(aptLivingDayLight);

  const aptBedroomDayLight = new THREE.PointLight(0xf5f9ff, 2.5, 10.5, 1.3);
  aptBedroomDayLight.position.set(-4.6, TOP_FLOOR_Y + 2.75, -8.5);
  rootGroup.add(aptBedroomDayLight);

  const aptDressingDayLight = new THREE.PointLight(0xf8fbff, 2.6, 8.5, 1.3);
  aptDressingDayLight.position.set(-4.9, TOP_FLOOR_Y + 2.72, -1.2);
  rootGroup.add(aptDressingDayLight);

  const aptKitchenDayLight = new THREE.PointLight(0xf5f9ff, 2.6, 10.5, 1.3);
  aptKitchenDayLight.position.set(4.1, TOP_FLOOR_Y + 2.75, -6.8);
  rootGroup.add(aptKitchenDayLight);

  const aptBathDayLight = new THREE.PointLight(0xeef6ff, 2.4, 8.5, 1.3);
  aptBathDayLight.position.set(4.1, TOP_FLOOR_Y + 2.75, -0.5);
  rootGroup.add(aptBathDayLight);

  // Blue <-> Pink Neon Garland Accent Lights
  const neonGarlandLightA = new THREE.PointLight(0x38bdf8, 1.5, 12.0, 1.4);
  neonGarlandLightA.position.set(-2.5, TOP_FLOOR_Y + 2.7, -5.5);
  rootGroup.add(neonGarlandLightA);

  const neonGarlandLightB = new THREE.PointLight(0xec4899, 1.45, 11.0, 1.4);
  neonGarlandLightB.position.set(-1.2, TOP_FLOOR_Y + 1.2, -1.8);
  rootGroup.add(neonGarlandLightB);

  const fridgeInnerLight = new THREE.PointLight(0xdbeafe, 0.0, 3.6, 1.6);
  fridgeInnerLight.position.set(5.45, TOP_FLOOR_Y + 1.25, -8.55);
  rootGroup.add(fridgeInnerLight);

  const microwaveInnerLight = new THREE.PointLight(0xfbbf24, 0.0, 2.5, 1.8);
  microwaveInnerLight.position.set(2.42, TOP_FLOOR_Y + 1.24, -9.85);
  rootGroup.add(microwaveInnerLight);

  const tvAmbientLight = new THREE.PointLight(0x38bdf8, 0.0, 5.2, 1.4);
  tvAmbientLight.position.set(1.05, TOP_FLOOR_Y + 1.45, -5.2);
  rootGroup.add(tvAmbientLight);

  const plasmaGlowLight = new THREE.PointLight(0xa855f7, 1.1, 3.8, 1.6);
  plasmaGlowLight.position.set(-0.35, TOP_FLOOR_Y + 0.72, -5.2);
  rootGroup.add(plasmaGlowLight);

  // =========================================================================
  // 1. MIAMI / DUBAI CONDO LOBBY & STAIRWELL (FLOORS 1..4)
  // =========================================================================
  const podGroup = new THREE.Group();
  rootGroup.add(podGroup);

  // Outer stairwell snow-white walls + black Nero Marquina architectural feature columns
  addBox(podGroup, 0.25, 13.0, 10.4, -5.4, 6.5, 7.2, snowWhiteWallMat); // West
  addBox(podGroup, 0.25, 13.0, 10.4, 5.5, 6.5, 7.2, snowWhiteWallMat); // East
  addBox(podGroup, 11.1, 13.0, 0.25, 0.05, 6.5, 12.3, snowWhiteWallMat); // South
  addBox(podGroup, 11.1, 9.6, 0.25, 0.05, 4.8, 2.1, snowWhiteWallMat); // North Floors 1..3
  addBox(podGroup, 11.2, 0.24, 10.5, 0.05, 13.0, 7.2, snowWhiteCeilingMat);

  // Marble & Chrome Lobby Feature Panels
  addBox(podGroup, 2.6, 3.05, 0.08, 0.0, 1.52, 2.25, neroMarbleMat);
  addBox(podGroup, 2.66, 0.05, 0.1, 0.0, 2.95, 2.25, chromeMat);
  addBox(podGroup, 2.2, 0.04, 0.06, 0.0, 2.86, 2.27, glowCyanMat);

  // Luxury Street Automatic Glass Doors on Floor 1 (X=0, Z=12.16)
  addBox(podGroup, 0.12, 2.45, 0.18, -0.82, 1.22, 12.16, chromeMat);
  addBox(podGroup, 0.12, 2.45, 0.18, 0.82, 1.22, 12.16, chromeMat);
  addBox(podGroup, 1.76, 0.12, 0.18, 0.0, 2.48, 12.16, chromeMat);
  const streetGlassDoor = addBox(podGroup, 1.52, 2.38, 0.04, 0.0, 1.19, 12.16, architecturalGlassMat);
  streetGlassDoor.renderOrder = 2;
  addBox(podGroup, 0.04, 2.38, 0.06, 0.0, 1.19, 12.16, chromeMat);
  const exitSignMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.18, 0.28)),
    track(
      new THREE.MeshBasicMaterial({
        map: makeTextCanvas(280, 64, (ctx) => {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(0, 0, 280, 64);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.strokeRect(3, 3, 274, 58);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 21px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('RESIDENCE LOBBY · ВЫХОД', 140, 40);
        }),
      })
    )
  );
  exitSignMesh.position.set(0, 2.74, 12.12);
  exitSignMesh.rotation.y = Math.PI;
  podGroup.add(exitSignMesh);

  // Concierge Reception Desk in Floor 1 Lobby (X=0, Z=2.85)
  addBox(podGroup, 2.75, 0.96, 0.72, 0.0, 0.48, 2.85, neroMarbleMat);
  addBox(podGroup, 2.85, 0.08, 0.82, 0.0, 1.0, 2.85, snowWhiteLacquerMat);
  addBox(podGroup, 2.65, 0.04, 0.05, 0.0, 0.06, 3.22, glowWarmMat); // Desk under-glow
  // Concierge sleek monitor & decorative orchid vase
  addBox(podGroup, 0.56, 0.34, 0.03, -0.45, 1.24, 2.82, darkTrimMat);
  addBox(podGroup, 0.5, 0.28, 0.04, -0.45, 1.24, 2.83, glowCyanMat);
  const conciergeVase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.05, 0.24, 14)),
    snowWhiteLacquerMat
  );
  conciergeVase.position.set(0.88, 1.16, 2.85);
  podGroup.add(conciergeVase);

  // Designer White Lounge Sofa in Floor 1 Lobby East side (X=4.65, Z=10.6)
  addBox(podGroup, 0.84, 0.34, 2.05, 4.68, 0.22, 10.6, italianWhiteLeatherMat);
  addBox(podGroup, 0.24, 0.68, 2.05, 5.0, 0.44, 10.6, italianWhiteLeatherMat);
  addBox(podGroup, 0.84, 0.48, 0.18, 4.68, 0.34, 9.64, italianWhiteLeatherMat);
  addBox(podGroup, 0.84, 0.48, 0.18, 4.68, 0.34, 11.56, italianWhiteLeatherMat);

  // Helper: Luxury Indoor Plant Planter
  const plantLeafMat = makeMat({ color: 0x15803d, roughness: 0.42, metalness: 0.04 });
  const plantDarkLeafMat = makeMat({ color: 0x166534, roughness: 0.46, metalness: 0.04 });
  const addLuxuryPlanter = (
    parent: THREE.Object3D,
    px: number,
    py: number,
    pz: number,
    scale = 1.0,
    whitePot = true
  ) => {
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);
    pg.scale.setScalar(scale);
    const pot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.28, 0.21, 0.58, 18)),
      whitePot ? snowWhiteLacquerMat : neroMarbleMat
    );
    pot.position.y = 0.29;
    pg.add(pot);
    const soil = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14)),
      makeMat({ color: 0x1c1917, roughness: 0.9 })
    );
    soil.position.y = 0.57;
    pg.add(soil);
    for (let l = 0; l < 10; l++) {
      const ang = (l / 10) * Math.PI * 2 + 0.25;
      const h = 0.72 + (l % 3) * 0.24;
      const stem = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.014, 0.022, h, 6)),
        l % 2 === 0 ? plantLeafMat : plantDarkLeafMat
      );
      stem.position.set(Math.cos(ang) * 0.11, 0.55 + h * 0.42, Math.sin(ang) * 0.11);
      stem.rotation.z = -Math.cos(ang) * 0.32;
      stem.rotation.x = Math.sin(ang) * 0.32;
      const leaf = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.18, 10, 8)),
        l % 2 === 0 ? plantLeafMat : plantDarkLeafMat
      );
      leaf.scale.set(1.55, 0.14, 0.68);
      leaf.position.set(
        Math.cos(ang) * (0.28 + (l % 3) * 0.06),
        0.78 + h * 0.52,
        Math.sin(ang) * (0.28 + (l % 3) * 0.06)
      );
      leaf.rotation.y = -ang;
      leaf.rotation.z = -0.22;
      pg.add(stem, leaf);
    }
    parent.add(pg);
    return pg;
  };

  // Floor 1 Lobby Plants flanking glass street entrance
  addLuxuryPlanter(podGroup, -1.75, 0, 11.45, 1.05, true);
  addLuxuryPlanter(podGroup, 1.75, 0, 11.45, 1.05, false);

  // Floors 1..4 White Calacatta Marble Slabs + Floating Marble/Glass Staircases
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const fy = f * FLOOR_HEIGHT;
    addBox(podGroup, 4.4, 0.2, 10.2, -0.55, fy - 0.1, 7.2, calacattaFloorMat);
    addBox(podGroup, 3.85, 0.2, 3.9, 3.5, fy - 0.1, 10.35, calacattaFloorMat);
    addBox(podGroup, 2.75, 0.2, 2.8, -3.95, fy - 0.1, 3.5, calacattaFloorMat);
    addBox(podGroup, 2.75, 0.2, 5.1, -3.95, fy - 0.1, 9.65, calacattaFloorMat);

    // Sleek Nero Marquina horizontal architectural strip & linear recessed ceiling light
    addBox(podGroup, 0.03, 0.16, 10.0, 5.36, fy + 0.08, 7.2, neroMarbleMat);
    addBox(podGroup, 0.03, 0.06, 10.0, 5.35, fy + 2.95, 7.2, neonStripMats[f % 8]);
    addBox(podGroup, 0.65, 0.05, 1.85, 0.2, fy + 3.04, 7.4, daylightPanelMat);

    // Modern Illuminated Floor Badge
    const floorLabel = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.84, 0.34)),
      track(
        new THREE.MeshBasicMaterial({
          map: makeTextCanvas(224, 88, (ctx) => {
            ctx.fillStyle = '#090d16';
            ctx.fillRect(0, 0, 224, 88);
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 3;
            ctx.strokeRect(4, 4, 216, 80);
            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 30px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`FLOOR 0${f + 1}`, 112, 55);
          }),
        })
      )
    );
    floorLabel.position.set(-2.38, fy + 2.45, 7.85);
    floorLabel.rotation.y = Math.PI / 2;
    podGroup.add(floorLabel);

    // Glass Balustrade + Chrome Top Rail around Staircase Void (leave stair entry at Z=8.38 open on Floors 2..3!)
    if (f > 0) {
      const g1 = addBox(podGroup, 0.03, 0.92, 4.6, 1.62, fy + 0.46, 6.1, architecturalGlassMat);
      g1.renderOrder = 2;
      addBox(podGroup, 0.06, 0.05, 4.64, 1.62, fy + 0.94, 6.1, chromeMat);
      if (f === FLOOR_COUNT - 1) {
        const g2 = addBox(podGroup, 1.85, 0.92, 0.03, 2.55, fy + 0.46, 8.38, architecturalGlassMat);
        g2.renderOrder = 2;
        addBox(podGroup, 1.88, 0.05, 0.06, 2.55, fy + 0.94, 8.38, chromeMat);
      }
    }

    // Floating Marble Staircase Flights with Under-Step LED strips
    if (f < FLOOR_COUNT - 1) {
      const stepsPerFlight = 10;
      const halfH = FLOOR_HEIGHT * 0.5;
      for (let s = 0; s < stepsPerFlight; s++) {
        const u = (s + 0.5) / stepsPerFlight;
        const sz = 8.4 - u * 4.6;
        const sy = fy + u * halfH;
        addBox(podGroup, 1.65, 0.14, 0.48, 2.5, sy - 0.07, sz, stairMarbleMat);
        addBox(podGroup, 1.52, 0.025, 0.04, 2.5, sy - 0.15, sz - 0.2, glowCyanMat);
      }
      addBox(podGroup, 3.7, 0.2, 1.7, 3.5, fy + halfH - 0.1, 2.95, calacattaFloorMat);
      for (let s = 0; s < stepsPerFlight; s++) {
        const u = (s + 0.5) / stepsPerFlight;
        const sz = 3.8 + u * 4.6;
        const sy = fy + halfH + u * halfH;
        addBox(podGroup, 1.65, 0.14, 0.48, 4.5, sy - 0.07, sz, stairMarbleMat);
        addBox(podGroup, 1.52, 0.025, 0.04, 4.5, sy - 0.15, sz + 0.2, glowCyanMat);
      }
      const centerGlass = addBox(podGroup, 0.03, 0.9, 4.6, 3.5, fy + halfH + 0.35, 6.1, architecturalGlassMat);
      centerGlass.renderOrder = 2;
      addBox(podGroup, 0.06, 0.05, 4.62, 3.5, fy + halfH + 0.82, 6.1, chromeMat);
    }
  }

  // =========================================================================
  // 2. GLASS & CHROME PANORAMIC ELEVATOR (SHAFT, CAB, DOORS, LED MATRIX)
  // =========================================================================
  const shaftN = addBox(podGroup, 2.4, 13.0, 0.08, -3.9, 6.5, 4.92, architecturalGlassMat);
  const shaftS = addBox(podGroup, 2.4, 13.0, 0.08, -3.9, 6.5, 7.08, architecturalGlassMat);
  const shaftW = addBox(podGroup, 0.08, 13.0, 2.25, -5.05, 6.5, 6.0, architecturalGlassMat);
  shaftN.renderOrder = 2;
  shaftS.renderOrder = 2;
  shaftW.renderOrder = 2;
  // Chrome Shaft Frame Columns
  for (const [cx, cz] of [[-5.05, 4.92], [-5.05, 7.08], [-2.72, 4.92], [-2.72, 7.08]]) {
    addBox(podGroup, 0.12, 13.0, 0.12, cx, 6.5, cz, chromeMat);
  }

  interface LandingDoorRig {
    leftDoor: THREE.Mesh;
    rightDoor: THREE.Mesh;
    openFrac: number;
  }
  const landingDoors: LandingDoorRig[] = [];
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const fy = f * FLOOR_HEIGHT;
    addBox(podGroup, 0.14, 0.92, 2.2, -2.62, fy + 2.74, 6.0, neroMarbleMat);
    addBox(podGroup, 0.14, 2.28, 0.42, -2.62, fy + 1.14, 5.15, chromeMat);
    addBox(podGroup, 0.14, 2.28, 0.42, -2.62, fy + 1.14, 6.85, chromeMat);
    // Digital floor display header bar
    addBox(podGroup, 0.06, 0.18, 0.46, -2.53, fy + 2.48, 6.0, darkTrimMat);
    addBox(podGroup, 0.07, 0.04, 0.36, -2.52, fy + 2.48, 6.0, glowCyanMat);
    // Touch call panel
    addBox(podGroup, 0.05, 0.24, 0.12, -2.52, fy + 1.24, 7.05, darkTrimMat);
    addBox(podGroup, 0.06, 0.07, 0.07, -2.5, fy + 1.24, 7.05, glowCyanMat);

    const leftDoor = addBox(podGroup, 0.04, 2.22, 0.65, -2.62, fy + 1.11, 5.68, architecturalGlassMat);
    const rightDoor = addBox(podGroup, 0.04, 2.22, 0.65, -2.62, fy + 1.11, 6.32, architecturalGlassMat);
    leftDoor.renderOrder = 3;
    rightDoor.renderOrder = 3;
    landingDoors.push({ leftDoor, rightDoor, openFrac: f === 0 ? 1 : 0 });
  }

  // Animated Luxury Glass & Mirror Elevator Cab
  const elevatorCab = new THREE.Group();
  podGroup.add(elevatorCab);

  addBox(elevatorCab, 2.2, 0.14, 2.0, -3.85, -0.07, 6.0, calacattaFloorMat);
  addBox(elevatorCab, 2.2, 0.12, 2.0, -3.85, 2.38, 6.0, snowWhiteCeilingMat);
  addBox(elevatorCab, 1.55, 0.04, 1.35, -3.85, 2.31, 6.0, daylightPanelMat);
  addBox(elevatorCab, 2.2, 2.35, 0.06, -3.85, 1.18, 5.02, architecturalGlassMat);
  addBox(elevatorCab, 2.2, 2.35, 0.06, -3.85, 1.18, 6.98, architecturalGlassMat);
  addBox(elevatorCab, 0.08, 2.35, 2.0, -4.92, 1.18, 6.0, neroMarbleMat);
  addBox(elevatorCab, 0.04, 1.75, 1.45, -4.87, 1.32, 6.0, mirrorGlassMat); // Cab Mirror
  addBox(elevatorCab, 0.05, 0.04, 1.55, -4.82, 0.96, 6.0, chromeMat); // Chrome handrail
  addBox(elevatorCab, 0.06, 0.52, 0.18, -2.85, 1.25, 6.82, darkTrimMat);
  for (let b = 0; b < 4; b++) {
    addBox(elevatorCab, 0.07, 0.06, 0.06, -2.84, 1.08 + b * 0.1, 6.82, glowCyanMat);
  }
  const cabLeftDoor = addBox(elevatorCab, 0.035, 2.2, 0.64, -2.74, 1.1, 5.68, chromeMat);
  const cabRightDoor = addBox(elevatorCab, 0.035, 2.2, 0.64, -2.74, 1.1, 6.32, chromeMat);

  const elevatorState = {
    currentFloor: 1 as number,
    targetFloor: 1 as number,
    cabY: 0,
    doorOpenFrac: 1,
    isMoving: false,
    waitTimer: 0,
  };

  // =========================================================================
  // 3. 4TH FLOOR PENTHOUSE SUITE DOORS (41, 42 [PLAYER], 43, 44)
  // =========================================================================
  const buildAptDoorPlate = (num: number, isPlayer: boolean) =>
    new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.36, 0.18)),
      track(
        new THREE.MeshBasicMaterial({
          map: makeTextCanvas(144, 72, (ctx) => {
            ctx.fillStyle = isPlayer ? '#090d16' : '#0f172a';
            ctx.fillRect(0, 0, 144, 72);
            ctx.strokeStyle = isPlayer ? '#38bdf8' : '#e2e8f0';
            ctx.lineWidth = 3;
            ctx.strokeRect(3, 3, 138, 66);
            ctx.fillStyle = isPlayer ? '#f0f9ff' : '#cbd5e1';
            ctx.font = 'bold 32px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`№ ${num}`, 72, 48);
          }),
        })
      )
    );

  const buildLuxurySuiteDoor = (num: number, x: number, z: number, rotY: number) => {
    const dg = new THREE.Group();
    dg.position.set(x, TOP_FLOOR_Y, z);
    dg.rotation.y = rotY;
    addBox(dg, 1.24, 2.34, 0.14, 0, 1.17, 0, darkTrimMat);
    addBox(dg, 1.08, 2.24, 0.08, 0, 1.12, 0.02, obsidianDoorMat);
    addBox(dg, 0.05, 1.25, 0.09, 0.42, 1.15, 0.07, chromeMat); // Vertical luxury bar pull
    addBox(dg, 0.08, 0.14, 0.04, 0.68, 1.32, 0.05, darkTrimMat); // Biometric intercom
    addBox(dg, 0.04, 0.04, 0.05, 0.68, 1.32, 0.06, glowCyanMat);
    const plate = buildAptDoorPlate(num, false);
    plate.position.set(0, 1.9, 0.07);
    dg.add(plate);
    podGroup.add(dg);
  };

  buildLuxurySuiteDoor(41, -2.55, 10.2, Math.PI / 2);
  buildLuxurySuiteDoor(43, -0.8, 12.16, Math.PI);
  buildLuxurySuiteDoor(44, 2.8, 12.16, Math.PI);

  // 4th Floor North wall framing Player's Penthouse №42 doorway at X [-0.55..0.55], Z = 2.1
  addBox(podGroup, 4.9, 3.3, 0.25, -3.0, TOP_FLOOR_Y + 1.65, 2.1, snowWhiteWallMat);
  addBox(podGroup, 4.95, 3.3, 0.25, 3.05, TOP_FLOOR_Y + 1.65, 2.1, snowWhiteWallMat);
  addBox(podGroup, 1.25, 1.05, 0.25, 0.0, TOP_FLOOR_Y + 2.75, 2.1, snowWhiteWallMat);
  addBox(podGroup, 1.25, 2.3, 0.12, 0.0, TOP_FLOOR_Y + 1.15, 2.1, darkTrimMat);

  // Player's Penthouse Door №42 — hinged flush obsidian door w/ chrome pull!
  const aptDoorHinge = new THREE.Group();
  aptDoorHinge.position.set(-0.52, TOP_FLOOR_Y, 2.1);
  addBox(aptDoorHinge, 1.04, 2.22, 0.08, 0.52, 1.11, 0, obsidianDoorMat);
  addBox(aptDoorHinge, 0.04, 1.22, 0.12, 0.92, 1.12, 0, chromeMat);
  const plate42 = buildAptDoorPlate(42, true);
  plate42.position.set(0.52, 1.88, 0.05);
  aptDoorHinge.add(plate42);
  const plate42Back = buildAptDoorPlate(42, true);
  plate42Back.position.set(0.52, 1.88, -0.05);
  plate42Back.rotation.y = Math.PI;
  aptDoorHinge.add(plate42Back);
  podGroup.add(aptDoorHinge);

  // Biometric Doorbell Keypad outside №42
  addBox(podGroup, 0.08, 0.14, 0.04, 0.74, TOP_FLOOR_Y + 1.32, 2.23, darkTrimMat);
  addBox(podGroup, 0.04, 0.05, 0.05, 0.74, TOP_FLOOR_Y + 1.32, 2.24, glowCyanMat);

  let aptDoorOpen = false;
  let aptDoorFrac = 0;

  // =========================================================================
  // 4. PENTHOUSE №42 — SNOW-WHITE LUXURY TECH INTERIOR (Y = 9.6)
  // =========================================================================
  const aptGroup = new THREE.Group();
  rootGroup.add(aptGroup);

  // Calacatta White Marble Floor across entire Penthouse + Nero Marquina zone border inlays
  addBox(aptGroup, 12.95, 0.18, 12.6, 0.02, TOP_FLOOR_Y - 0.09, -4.2, calacattaFloorMat);
  // Snow-white Ceiling
  addBox(aptGroup, 13.0, 0.2, 12.7, 0.0, TOP_FLOOR_Y + 3.15, -4.2, snowWhiteCeilingMat);
  // Outer Snow-White Rectangular Walls
  addBox(aptGroup, 0.22, 3.2, 12.7, -6.4, TOP_FLOOR_Y + 1.6, -4.2, snowWhiteWallMat); // West
  addBox(aptGroup, 0.22, 3.2, 12.7, 6.45, TOP_FLOOR_Y + 1.6, -4.2, snowWhiteWallMat); // East
  // North wall split around panoramic luxury window (X: [-4.25..-0.55], Y: [+0.35..+2.85])
  addBox(aptGroup, 2.25, 3.2, 0.22, -5.38, TOP_FLOOR_Y + 1.6, -10.5, snowWhiteWallMat);
  addBox(aptGroup, 7.1, 3.2, 0.22, 2.95, TOP_FLOOR_Y + 1.6, -10.5, snowWhiteWallMat);
  addBox(aptGroup, 3.7, 0.38, 0.22, -2.4, TOP_FLOOR_Y + 0.19, -10.5, snowWhiteWallMat);
  addBox(aptGroup, 3.7, 0.36, 0.22, -2.4, TOP_FLOOR_Y + 3.02, -10.5, snowWhiteWallMat);

  // --- Ceiling Daylight Fluorescent Panels (Лампы дневного света) ---
  const daylightFixtureSpecs: Array<[number, number, number, number]> = [
    [-1.4, -5.2, 1.9, 0.55], // Living Centerpiece
    [-1.4, -2.6, 1.5, 0.45], // Living Entry
    [-4.8, -8.5, 1.4, 0.45], // Hotel Bed
    [-4.9, -1.2, 1.3, 0.4], // Dressing Room
    [4.1, -7.2, 1.6, 0.45], // Kitchen
    [4.1, -0.5, 1.4, 0.4], // Spa Bath
  ];
  const daylightFixtures: THREE.Mesh[] = [];
  for (const [lx, lz, lw, ld] of daylightFixtureSpecs) {
    addBox(aptGroup, lw + 0.08, 0.04, ld + 0.08, lx, TOP_FLOOR_Y + 3.04, lz, darkTrimMat);
    const panel = addBox(aptGroup, lw, 0.03, ld, lx, TOP_FLOOR_Y + 3.02, lz, daylightPanelMat);
    daylightFixtures.push(panel);
  }

  // --- Blue <-> Pink Neon Garland / Cove Strip along Ceiling & Floor (Гирлянда) ---
  const neonGarlandGroup = new THREE.Group();
  aptGroup.add(neonGarlandGroup);
  const addGarlandRun = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    segs: number,
    yPos: number
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const segLen = len / segs;
    const rotY = Math.atan2(dx, dz);
    for (let i = 0; i < segs; i++) {
      const u = (i + 0.5) / segs;
      const sx = x1 + dx * u;
      const sz = z1 + dz * u;
      const strip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.035, 0.035, Math.max(0.08, segLen * 0.94))),
        neonStripMats[i % neonStripMats.length]
      );
      strip.position.set(sx, yPos, sz);
      strip.rotation.y = rotY;
      neonGarlandGroup.add(strip);
    }
  };

  // Ceiling perimeter blue-pink neon garland across main loft (keep dressing room calm & shimmer-free)
  const ceilY = TOP_FLOOR_Y + 3.01;
  addGarlandRun(-6.22, -10.32, 1.62, -10.32, 16, ceilY);
  addGarlandRun(1.62, -10.32, 1.62, 1.88, 20, ceilY);
  addGarlandRun(1.62, 1.88, -3.55, 1.88, 10, ceilY);
  addGarlandRun(-6.22, -4.45, -6.22, -10.32, 12, ceilY);

  // Floor baseboard blue-pink neon garland cove along walls (excluding Dressing Room cabinets/mirror)
  const floorLedY = TOP_FLOOR_Y + 0.035;
  addGarlandRun(-6.25, -10.32, 1.65, -10.32, 14, floorLedY);
  addGarlandRun(1.65, -10.32, 1.65, -6.6, 8, floorLedY);
  addGarlandRun(1.65, -4.8, 1.65, -1.9, 6, floorLedY);
  addGarlandRun(1.65, -0.2, 1.65, 1.9, 6, floorLedY);

  // --- Luxury Multi-Chamber Plastic/Aluminum Panoramic Window & Motorized Curtains ---
  addBox(aptGroup, 3.74, 0.1, 0.26, -2.4, TOP_FLOOR_Y + 2.82, -10.48, snowWhiteLacquerMat);
  addBox(aptGroup, 3.74, 0.1, 0.26, -2.4, TOP_FLOOR_Y + 0.36, -10.48, snowWhiteLacquerMat);
  addBox(aptGroup, 0.1, 2.52, 0.26, -4.22, TOP_FLOOR_Y + 1.59, -10.48, snowWhiteLacquerMat);
  addBox(aptGroup, 0.1, 2.52, 0.26, -0.58, TOP_FLOOR_Y + 1.59, -10.48, snowWhiteLacquerMat);
  // Multi-chamber crisp mullions + chrome tilt-turn handle
  addBox(aptGroup, 0.07, 2.42, 0.14, -2.4, TOP_FLOOR_Y + 1.59, -10.48, snowWhiteLacquerMat);
  addBox(aptGroup, 0.03, 0.14, 0.04, -2.34, TOP_FLOOR_Y + 1.25, -10.39, chromeMat);
  addBox(aptGroup, 3.85, 0.06, 0.34, -2.4, TOP_FLOOR_Y + 0.32, -10.36, neroMarbleMat); // Black marble sill
  addBox(aptGroup, 3.6, 2.38, 0.02, -2.4, TOP_FLOOR_Y + 1.59, -10.48, architecturalGlassMat);

  // Concealed motorized curtain track + Animated Left & Right Dual-Layer Curtains
  addBox(aptGroup, 4.35, 0.04, 0.08, -2.4, TOP_FLOOR_Y + 2.98, -10.22, chromeMat);
  const curtainSheerMat = makeMat({ color: 0xf8fafc, roughness: 0.88, transparent: true, opacity: 0.72 });
  const curtainBlackoutMat = makeMat({ color: 0x334155, roughness: 0.85 });

  const curtainLeftGroup = new THREE.Group();
  curtainLeftGroup.position.set(-4.35, TOP_FLOOR_Y, -10.22);
  addBox(curtainLeftGroup, 1.95, 2.92, 0.07, 0.975, 1.48, 0.02, curtainSheerMat);
  addBox(curtainLeftGroup, 1.95, 2.92, 0.09, 0.975, 1.48, 0.06, curtainBlackoutMat);
  aptGroup.add(curtainLeftGroup);

  const curtainRightGroup = new THREE.Group();
  curtainRightGroup.position.set(-0.45, TOP_FLOOR_Y, -10.22);
  addBox(curtainRightGroup, 1.95, 2.92, 0.07, -0.975, 1.48, 0.02, curtainSheerMat);
  addBox(curtainRightGroup, 1.95, 2.92, 0.09, -0.975, 1.48, 0.06, curtainBlackoutMat);
  aptGroup.add(curtainRightGroup);

  let curtainsOpen = true;
  let curtainsFrac = 1;

  // Enclosed 3D Night City Skyline Diorama outside window (Z: -10.8 .. -20.8)
  const skylineGroup = new THREE.Group();
  aptGroup.add(skylineGroup);
  const skylineShellMat = track(new THREE.MeshBasicMaterial({ color: 0x030712 }));
  addBox(skylineGroup, 0.2, 8.6, 10.6, -8.9, TOP_FLOOR_Y + 1.6, -15.8, skylineShellMat);
  addBox(skylineGroup, 0.2, 8.6, 10.6, 3.9, TOP_FLOOR_Y + 1.6, -15.8, skylineShellMat);
  addBox(skylineGroup, 13.0, 0.2, 10.6, -2.5, TOP_FLOOR_Y + 5.8, -15.8, skylineShellMat);
  addBox(skylineGroup, 13.0, 0.2, 10.6, -2.5, TOP_FLOOR_Y - 2.4, -15.8, skylineShellMat);
  const skyBackdropTex = makeTextCanvas(512, 256, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.62, '#0b1332');
    grad.addColorStop(1, '#1e2954');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(412, 56, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#060c24';
    ctx.beginPath();
    ctx.arc(419, 52, 16, 0, Math.PI * 2);
    ctx.fill();
    for (let s = 0; s < 68; s++) {
      const sx = ((s * 97 + 23) % 496) + 8;
      const sy = ((s * 53 + 11) % 158) + 6;
      const r = s % 5 === 0 ? 1.5 : 0.9;
      ctx.fillStyle = s % 3 === 0 ? 'rgba(186,230,253,0.9)' : 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const skyBackdropMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(13.2, 8.2)),
    track(new THREE.MeshBasicMaterial({ map: skyBackdropTex }))
  );
  skyBackdropMesh.position.set(-2.5, TOP_FLOOR_Y + 1.8, -20.8);
  skylineGroup.add(skyBackdropMesh);

  const facadeTex = makeTextCanvas(256, 512, (ctx) => {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(0, 0, 256, 512);
    for (let row = 0; row < 28; row++) {
      for (let col = 0; col < 10; col++) {
        const seed = (row * 31 + col * 17) % 13;
        if (seed < 5) {
          ctx.fillStyle = seed === 0 ? '#fde68a' : seed < 3 ? '#38bdf8' : '#ec4899';
          ctx.fillRect(14 + col * 23, 14 + row * 17, 13, 10);
        } else {
          ctx.fillStyle = '#111827';
          ctx.fillRect(14 + col * 23, 14 + row * 17, 13, 10);
        }
      }
    }
  });
  const towerFacadeMat = track(new THREE.MeshBasicMaterial({ map: facadeTex }));
  const skylineBeacons: THREE.Mesh[] = [];
  const beaconMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const towerSpecs = [
    { x: -7.1, w: 2.1, h: 6.2, z: -17.6, beacon: true },
    { x: -5.4, w: 1.7, h: 4.9, z: -15.2, beacon: false },
    { x: -4.1, w: 1.9, h: 7.1, z: -18.8, beacon: true },
    { x: -2.6, w: 1.5, h: 5.5, z: -16.4, beacon: false },
    { x: -1.4, w: 2.0, h: 7.4, z: -19.2, beacon: true },
    { x: 0.2, w: 1.6, h: 5.2, z: -15.8, beacon: false },
    { x: 1.6, w: 2.1, h: 6.4, z: -18.2, beacon: true },
    { x: -6.2, w: 1.4, h: 3.8, z: -13.5, beacon: false },
    { x: -3.2, w: 1.3, h: 4.1, z: -13.9, beacon: false },
    { x: -0.3, w: 1.4, h: 3.9, z: -13.6, beacon: false },
    { x: 2.5, w: 1.6, h: 4.5, z: -14.2, beacon: false },
  ];
  for (const ts of towerSpecs) {
    const baseY = TOP_FLOOR_Y - 2.3;
    addBox(skylineGroup, ts.w, ts.h, 1.4, ts.x, baseY + ts.h * 0.5, ts.z, towerFacadeMat);
    if (ts.beacon) {
      const mastY = baseY + ts.h;
      addBox(skylineGroup, 0.05, 0.65, 0.05, ts.x, mastY + 0.32, ts.z, chromeMat);
      const bMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 8, 8)), beaconMat);
      bMesh.position.set(ts.x, mastY + 0.68, ts.z);
      skylineGroup.add(bMesh);
      skylineBeacons.push(bMesh);
    }
  }
  addBox(skylineGroup, 13.0, 0.08, 1.8, -2.5, TOP_FLOOR_Y - 1.35, -14.8, makeMat({ color: 0x0f172a }));
  const skylineCars: Array<{ mesh: THREE.Mesh; dir: 1 | -1; speed: number; minX: number; maxX: number }> = [];
  const headLightMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const tailLightMat = track(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
  for (let i = 0; i < 6; i++) {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const carLight = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.07, 0.08)),
      dir === 1 ? headLightMat : tailLightMat
    );
    carLight.position.set(-8.0 + i * 2.1, TOP_FLOOR_Y - 1.24, dir === 1 ? -14.5 : -15.1);
    skylineGroup.add(carLight);
    skylineCars.push({ mesh: carLight, dir, speed: 1.8 + (i % 3) * 0.7, minX: -8.4, maxX: 3.4 });
  }

  // East wing Partition walls (Kitchen + Spa Bath)
  addBox(aptGroup, 4.65, 3.2, 0.18, 4.15, TOP_FLOOR_Y + 1.6, -3.4, snowWhiteWallMat);
  addBox(aptGroup, 0.18, 3.2, 3.9, 1.8, TOP_FLOOR_Y + 1.6, -8.55, snowWhiteWallMat);
  addBox(aptGroup, 0.18, 3.2, 2.9, 1.8, TOP_FLOOR_Y + 1.6, -3.35, snowWhiteWallMat);
  addBox(aptGroup, 0.18, 3.2, 2.2, 1.8, TOP_FLOOR_Y + 1.6, 0.9, snowWhiteWallMat);
  addBox(aptGroup, 0.18, 1.0, 1.85, 1.8, TOP_FLOOR_Y + 2.7, -5.7, snowWhiteWallMat);
  addBox(aptGroup, 0.18, 1.0, 1.75, 1.8, TOP_FLOOR_Y + 2.7, -1.05, snowWhiteWallMat);

  // --- Entrance Foyer & Smart Home Wall Panel ---
  const smartPanelTex = makeTextCanvas(160, 224, (ctx) => {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 160, 224);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 152, 216);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SMART HOME', 80, 34);
    const icons = [
      { y: 54, label: 'СВЕТ', col: '#f8fafc' },
      { y: 94, label: 'НЕОН', col: '#ec4899' },
      { y: 134, label: 'ШТОРЫ', col: '#38bdf8' },
      { y: 174, label: 'КЛИМАТ', col: '#22d3ee' },
    ];
    for (const ic of icons) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(18, ic.y, 124, 30);
      ctx.fillStyle = ic.col;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(ic.label, 80, ic.y + 20);
    }
  });
  addBox(aptGroup, 0.26, 0.34, 0.04, 1.05, TOP_FLOOR_Y + 1.38, 1.94, darkTrimMat);
  const smartPanelScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.22, 0.3)),
    track(new THREE.MeshBasicMaterial({ map: smartPanelTex }))
  );
  smartPanelScreen.position.set(1.05, TOP_FLOOR_Y + 1.38, 1.915);
  smartPanelScreen.rotation.y = Math.PI;
  aptGroup.add(smartPanelScreen);

  // Floating White Entrance Console
  addBox(aptGroup, 1.05, 0.14, 0.36, -1.65, TOP_FLOOR_Y + 0.78, 1.68, snowWhiteLacquerMat);
  addBox(aptGroup, 0.24, 0.03, 0.18, -1.65, TOP_FLOOR_Y + 0.87, 1.68, chromeMat);

  // =========================================================================
  // SEPARATE DRESSING ROOM (ГАРДЕРОБНАЯ + ЗЕРКАЛО + ОДЕЖДА + ЧАСЫ + ДУХИ)
  // Bounds: X [-6.3 .. -3.65], Z [-4.4 .. 1.9] (Walk-in entry Z [-4.4 .. -2.1])
  // =========================================================================
  // Architectural snow-white partition + slatted glass reveal at X = -3.65, Z [-2.1..2.0]
  addBox(aptGroup, 0.14, 3.2, 4.1, -3.65, TOP_FLOOR_Y + 1.6, -0.05, snowWhiteWallMat);
  addBox(aptGroup, 0.16, 3.2, 0.06, -3.65, TOP_FLOOR_Y + 1.6, -2.1, chromeMat);
  // North dressing room partition nib at Z = -4.4 (cleanly inside west wall inner face x = -6.29)
  addBox(aptGroup, 1.5, 3.2, 0.14, -5.53, TOP_FLOOR_Y + 1.6, -4.4, snowWhiteWallMat);
  // Dressing soft white plush rug (clean margin away from -5.70 cabinets and -3.72 partition)
  addBox(aptGroup, 1.84, 0.02, 4.86, -4.68, TOP_FLOOR_Y + 0.012, -1.2, makeMat({ color: 0xf1f5f9, roughness: 0.92 }));

  // Full-Length Real-Time Planar Reflector Mirror at West wall (-6.21, -1.1) — High-Res MSAA Reflection
  let mirrorCallbacks: MirrorRenderCallbacks | null = null;
  addBox(aptGroup, 0.036, 2.24, 1.38, -6.266, TOP_FLOOR_Y + 1.18, -1.1, darkTrimMat);
  const mirrorGeo = track(new THREE.PlaneGeometry(1.26, 2.16));
  const mirrorW = maxAnisotropy >= 4 ? 1408 : 1024;
  const mirrorH = maxAnisotropy >= 4 ? 2160 : 1536;
  const dressingMirror = new Reflector(mirrorGeo, {
    clipBias: 0.003,
    textureWidth: mirrorW,
    textureHeight: mirrorH,
    color: 0x9fb0c4,
    multisample: 4,
  });
  dressingMirror.position.set(-6.215, TOP_FLOOR_Y + 1.18, -1.1);
  dressingMirror.rotation.y = Math.PI / 2;
  dressingMirror.visible = false;
  const origMirrorBeforeRender = dressingMirror.onBeforeRender;
  dressingMirror.onBeforeRender = function (
    this: THREE.Mesh,
    renderer,
    sceneArg,
    cameraArg,
    geometryArg,
    materialArg,
    groupArg
  ) {
    mirrorCallbacks?.onBeforeMirrorRender?.();
    try {
      origMirrorBeforeRender.call(
        this,
        renderer,
        sceneArg,
        cameraArg,
        geometryArg,
        materialArg,
        groupArg
      );
    } finally {
      mirrorCallbacks?.onAfterMirrorRender?.();
    }
  };
  aptGroup.add(dressingMirror);
  disposables.push({ dispose: () => dressingMirror.dispose() });

  // Mirror calm architectural LED framing (cleanly offset from backing box & wall)
  addBox(aptGroup, 0.026, 2.18, 0.028, -6.23, TOP_FLOOR_Y + 1.18, -1.805, glowCyanMat);
  addBox(aptGroup, 0.026, 2.18, 0.028, -6.23, TOP_FLOOR_Y + 1.18, -0.395, glowPinkMat);
  addBox(aptGroup, 0.026, 0.028, 1.44, -6.23, TOP_FLOOR_Y + 2.315, -1.1, daylightPanelMat);

  // Highlight indicator registry so whichever item is equipped lights up in 3D space
  const showcaseHighlights = new Map<string, THREE.MeshStandardMaterial[]>();
  const registerHighlightMat = (key: string): THREE.MeshStandardMaterial => {
    const mat = makeMat({
      color: 0x334155,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.0,
      roughness: 0.25,
      metalness: 0.45,
    });
    let list = showcaseHighlights.get(key);
    if (!list) {
      list = [];
      showcaseHighlights.set(key, list);
    }
    list.push(mat);
    return mat;
  };
  const setShowcaseAppearance = (appearance: PlayerAppearanceConfig) => {
    const isDressTop = appearance.shirtId.startsWith('suit_');
    const isDressBottom = appearance.pantsId.startsWith('trousers_');
    const resolvedShoeId =
      appearance.shoesId === 'auto'
        ? appearance.pantsId === 'moto'
          ? 'moto_gp'
          : isDressTop || isDressBottom
            ? 'chelsea_black'
            : 'run_white_cyan'
        : appearance.shoesId;
    const activeKeys = new Set<string>([
      `shirt:${appearance.shirtId}`,
      `pants:${appearance.pantsId}`,
      `shoe:${resolvedShoeId}`,
      `hat:${appearance.hatId}`,
      `glasses:${appearance.glassesId}`,
      `chain:${appearance.chainId}`,
      `belt:${appearance.beltId}`,
      `bag:${appearance.bagId}`,
      `watch:${appearance.watchId}`,
      `perfume:${appearance.perfumeId}`,
    ]);
    showcaseHighlights.forEach((mats, key) => {
      const active = activeKeys.has(key);
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        m.color.setHex(active ? 0xe0f2fe : 0x334155);
        m.emissive.setHex(active ? 0x38bdf8 : 0x0ea5e9);
        m.emissiveIntensity = active ? 2.1 : 0.0;
      }
    });
  };

  // Floating Vanity Console right beside Mirror (-6.04, -1.1): Perfumes + 3D Aviators + Neck Chain Busts
  addBox(aptGroup, 0.42, 0.06, 1.32, -6.04, TOP_FLOOR_Y + 0.78, -1.1, snowWhiteLacquerMat);
  const velvetBustMat = makeMat({ color: 0x0f172a, roughness: 0.9, metalness: 0.04 });

  // 1) 4 Luxury Perfume Flacons (North side of vanity Z: -1.63 .. -1.24)
  for (let p = 0; p < PLAYER_PERFUMES.length; p++) {
    const spec = PLAYER_PERFUMES[p];
    const pz = -1.62 + p * 0.125;
    const hiMat = registerHighlightMat(`perfume:${spec.id}`);
    const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.045, 0.008, 12)), hiMat);
    pad.position.set(-6.02, TOP_FLOOR_Y + 0.814, pz);
    aptGroup.add(pad);
    addBox(
      aptGroup,
      0.065,
      0.115,
      0.065,
      -6.02,
      TOP_FLOOR_Y + 0.876,
      pz,
      makePhysMat({
        color: spec.swatchHex,
        roughness: 0.12,
        metalness: 0.22,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.86,
      })
    );
    const cap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.019, 0.019, 0.042, 10)),
      p === 1 || p === 2 ? brushedGoldMat : chromeMat
    );
    cap.position.set(-6.02, TOP_FLOOR_Y + 0.955, pz);
    aptGroup.add(cap);
  }

  // 2) 2 Pairs of Volumetric 3D Aviator Sunglasses on Chrome Display Stands (Z: -1.09, -0.93)
  const glassesSpecs = PLAYER_GLASSES.filter((g) => g.id !== 'none');
  for (let g = 0; g < glassesSpecs.length; g++) {
    const spec = glassesSpecs[g];
    const gz = -1.09 + g * 0.16;
    const hiMat = registerHighlightMat(`glasses:${spec.id}`);
    const glStand = new THREE.Group();
    glStand.position.set(-5.98, TOP_FLOOR_Y + 0.81, gz);
    glStand.rotation.y = Math.PI * 0.5 - 0.12;
    const baseRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.04, 0.008, 12)), hiMat);
    baseRing.position.y = 0.004;
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.008, 0.088, 8)), chromeMat);
    stem.position.y = 0.048;
    const frameMat = makeMat({
      color: spec.swatchHex,
      metalness: 0.9,
      roughness: 0.18,
    });
    const lensMat = track(
      createAdaptivePbrMaterial({
        color: spec.accentHex || '#475569',
        roughness: 0.08,
        metalness: 0.2,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.8,
      })
    );
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.116, 0.005, 0.006)), frameMat);
    bar.position.set(0, 0.095, 0.014);
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.023, 0.0032, 6, 16)), frameMat);
      rim.position.set(side * 0.029, 0.084, 0.014);
      rim.scale.set(1.06, 0.86, 1.0);
      const lens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.021, 0.021, 0.004, 14)), lensMat);
      lens.rotation.x = Math.PI * 0.5;
      lens.scale.set(1.04, 1.0, 0.84);
      lens.position.set(side * 0.029, 0.084, 0.014);
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.004, 0.004, 0.082)), frameMat);
      arm.position.set(side * 0.056, 0.092, -0.026);
      glStand.add(rim, lens, arm);
    }
    glStand.add(baseRing, stem, bar);
    aptGroup.add(glStand);
  }

  // 3) Velvet Neck Chain Bust Showcase on Vanity Console South Half (Z: -0.78 .. -0.47)
  const chainSpecs = PLAYER_CHAINS.filter((c) => c.id !== 'none');
  const bustTray = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.016, 0.38)), velvetBustMat);
  bustTray.position.set(-6.02, TOP_FLOOR_Y + 0.818, -0.625);
  aptGroup.add(bustTray);
  for (let c = 0; c < chainSpecs.length; c++) {
    const spec = chainSpecs[c];
    const isBackRow = c < 3;
    const colIdx = isBackRow ? c : c - 3;
    const bx = isBackRow ? -6.10 : -5.94;
    const bz = isBackRow ? -0.75 + colIdx * 0.125 : -0.688 + colIdx * 0.125;
    const hiMat = registerHighlightMat(`chain:${spec.id}`);
    const bustGrp = new THREE.Group();
    bustGrp.position.set(bx, TOP_FLOOR_Y + 0.826, bz);
    bustGrp.rotation.y = Math.PI * 0.5 - 0.1;

    const baseLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.068, 0.008, 0.052)), hiMat);
    baseLed.position.y = 0.004;
    const shoulder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.044, 0.072, 12)), velvetBustMat);
    shoulder.scale.set(1.22, 1.0, 0.62);
    shoulder.position.y = 0.044;
    shoulder.rotation.x = -0.18;
    const neckPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.017, 0.022, 0.046, 12)), velvetBustMat);
    neckPost.position.set(0, 0.088, -0.008);

    const chMat = makeMat({
      color: spec.swatchHex,
      metalness: 0.94,
      roughness: spec.id === 'dogtag_silver' ? 0.22 : 0.14,
      envMapIntensity: 2.2,
    });
    const isCuban = spec.id === 'cuban_silver' || spec.id === 'cuban_gold';
    const isDogTag = spec.id === 'dogtag_silver';
    const chRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.024, isCuban ? 0.0045 : 0.0022, 8, 20)),
      chMat
    );
    chRing.position.set(0, 0.068, 0.004);
    chRing.rotation.x = Math.PI * 0.34;
    chRing.scale.set(0.95, 1.25, 1.0);
    bustGrp.add(baseLed, shoulder, neckPost, chRing);

    if (isCuban) {
      for (let lk = 0; lk < 10; lk++) {
        const ang = (lk / 10) * Math.PI * 1.15 - Math.PI * 0.57;
        const bead = new THREE.Mesh(track(new THREE.TorusGeometry(0.0042, 0.0018, 5, 8)), chMat);
        bead.position.set(Math.sin(ang) * 0.023, 0.054 + (1 - Math.cos(ang)) * 0.018, 0.018 + Math.cos(ang) * 0.008);
        bead.rotation.y = ang;
        bustGrp.add(bead);
      }
    } else if (isDogTag) {
      const tag = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.022, 0.003)), chMat);
      tag.position.set(0, 0.044, 0.029);
      tag.rotation.x = -0.25;
      bustGrp.add(tag);
    }
    aptGroup.add(bustGrp);
  }

  // =========================================================================
  // NORTH ALCOVE (Z: -4.02 .. -2.28): REAL VOLUMETRIC SHIRTS & MOTO JACKET + 2-TIER SHOE RACK
  // =========================================================================
  addBox(aptGroup, 0.06, 2.18, 1.61, -6.235, TOP_FLOOR_Y + 1.17, -3.15, neroMarbleMat); // Back wall
  addBox(aptGroup, 0.56, 0.08, 1.75, -5.985, TOP_FLOOR_Y + 0.04, -3.15, snowWhiteLacquerMat); // Plinth
  addBox(aptGroup, 0.56, 0.08, 1.75, -5.985, TOP_FLOOR_Y + 2.3, -3.15, snowWhiteLacquerMat); // Canopy
  addBox(aptGroup, 0.55, 2.18, 0.07, -5.99, TOP_FLOOR_Y + 1.17, -3.99, snowWhiteLacquerMat); // North gable
  addBox(aptGroup, 0.55, 2.18, 0.07, -5.99, TOP_FLOOR_Y + 1.17, -2.31, snowWhiteLacquerMat); // South gable
  addBox(aptGroup, 0.08, 0.022, 1.54, -5.95, TOP_FLOOR_Y + 2.248, -3.15, daylightPanelMat); // Cove light
  addBox(aptGroup, 0.03, 0.03, 1.6, -5.94, TOP_FLOOR_Y + 2.12, -3.15, chromeMat); // Hanging rod

  // Volumetric T-Shirts, Polos, Hoodies, Jackets, 3-Piece Suits & MotoGP Jacket on Contoured Coat Hangers
  for (let i = 0; i < PLAYER_SHIRTS.length; i++) {
    const spec = PLAYER_SHIRTS[i];
    const sz = -3.86 + i * 0.083;
    const sKind = spec.kind ?? (spec.id === 'moto' ? 'moto' : 'tshirt');
    const isMoto = sKind === 'moto';
    const isHoodie = sKind === 'hoodie';
    const isPolo = sKind === 'polo';
    const isJacket = sKind === 'jacket';
    const isSuit = sKind === 'suit';
    const isLongSleeve = isMoto || isHoodie || isJacket || isSuit;

    const hiMat = registerHighlightMat(`shirt:${spec.id}`);
    const fabricMat = makePhysMat({
      color: spec.swatchHex,
      roughness: isMoto || spec.id === 'jacket_leather' ? 0.34 : isSuit ? 0.52 : 0.84,
      metalness: isMoto ? 0.14 : 0.03,
      clearcoat: isMoto || spec.id === 'jacket_leather' ? 0.38 : 0.02,
    });
    const accentFabricMat = makeMat({
      color: spec.accentHex || '#e2e8f0',
      roughness: 0.48,
      metalness: isSuit ? 0.12 : 0.04,
    });

    const shGrp = new THREE.Group();
    shGrp.position.set(-5.94, TOP_FLOOR_Y + 2.12, sz);
    shGrp.rotation.y = 0.64;

    // Chrome hook + contoured dark-walnut hanger arms + active LED collar tag
    const hook = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.021, 0.004, 6, 12, Math.PI * 1.25)),
      chromeMat
    );
    hook.rotation.y = Math.PI * 0.5;
    const neckPin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.034, 8)), chromeMat);
    neckPin.position.y = -0.034;
    const ledTag = new THREE.Mesh(track(new THREE.BoxGeometry(0.034, 0.016, 0.018)), hiMat);
    ledTag.position.set(0, -0.056, 0.014);
    for (const s of [-1, 1]) {
      const hArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.014, 0.018)), darkTrimMat);
      hArm.position.set(s * 0.078, -0.072, 0);
      hArm.rotation.z = -s * 0.24;
      shGrp.add(hArm);
    }
    shGrp.add(hook, neckPin, ledTag);

    if (isMoto) {
      // Armored MotoGP Racing Leather Jacket on Hanger
      const jTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.148, 0.128, 0.55, 12)), fabricMat);
      jTorso.scale.set(1.04, 1.0, 0.26);
      jTorso.position.y = -0.37;
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.056, 0.048, 12)), darkTrimMat);
      collar.position.set(0, -0.088, 0.0);
      const redArmorMat = makePhysMat({ color: spec.accentHex || '#e11d48', roughness: 0.28, clearcoat: 0.45 });
      const stripeMat = makeMat({ color: 0xf8fafc, roughness: 0.4 });
      const zipper = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.5, 0.01)), chromeMat);
      zipper.position.set(0, -0.37, 0.042);
      const chestBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.034, 0.01)), stripeMat);
      chestBar.position.set(0, -0.22, 0.04);
      shGrp.add(jTorso, collar, zipper, chestBar);

      for (const s of [-1, 1]) {
        const shPad = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 10, 8)), redArmorMat);
        shPad.scale.set(1.0, 0.82, 0.68);
        shPad.position.set(s * 0.146, -0.125, 0);
        const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.032, 0.44, 10)), fabricMat);
        sleeve.scale.set(1.0, 1.0, 0.66);
        sleeve.position.set(s * 0.178, -0.35, 0);
        sleeve.rotation.z = s * 0.16;
        const cuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.033, 0.038, 10)), redArmorMat);
        cuff.position.set(s * 0.212, -0.555, 0);
        cuff.rotation.z = s * 0.16;
        shGrp.add(shPad, sleeve, cuff);
      }
    } else if (isSuit) {
      // Classic 3-Piece Tailored Suit Blazer + Dress Shirt + Silk Tie + Waistcoat on Hanger
      const jTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.148, 0.132, 0.6, 12)), fabricMat);
      jTorso.scale.set(1.04, 1.0, 0.28);
      jTorso.position.y = -0.39;
      const whiteShirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.24, 0.014)), snowWhiteCeilingMat);
      whiteShirt.position.set(0, -0.21, 0.036);
      const silkTie = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.19, 0.012)), accentFabricMat);
      silkTie.position.set(0, -0.215, 0.043);
      const vestV = new THREE.Mesh(track(new THREE.BoxGeometry(0.088, 0.16, 0.014)), fabricMat);
      vestV.position.set(0, -0.38, 0.038);
      const sq = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.014, 0.01)), snowWhiteCeilingMat);
      sq.position.set(0.068, -0.24, 0.042);
      shGrp.add(jTorso, whiteShirt, silkTie, vestV, sq);
      for (const s of [-1, 1]) {
        const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.26, 0.016)), fabricMat);
        lapel.position.set(s * 0.048, -0.22, 0.041);
        lapel.rotation.z = s * 0.14;
        const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.035, 0.45, 10)), fabricMat);
        sleeve.scale.set(1.0, 1.0, 0.68);
        sleeve.position.set(s * 0.175, -0.355, 0);
        sleeve.rotation.z = s * 0.15;
        const shirtCuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.033, 0.033, 0.024, 10)), snowWhiteCeilingMat);
        shirtCuff.position.set(s * 0.21, -0.575, 0);
        shirtCuff.rotation.z = s * 0.15;
        shGrp.add(lapel, sleeve, shirtCuff);
      }
    } else if (isHoodie) {
      // Pullover Hoodie w/ Draped 3D Hood, Drawstrings, Kangaroo Pocket & Long Sleeves
      const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.142, 0.136, 0.58, 12)), fabricMat);
      body.scale.set(1.04, 1.0, 0.28);
      body.position.y = -0.38;
      const hood = new THREE.Mesh(track(new THREE.SphereGeometry(0.095, 14, 10)), fabricMat);
      hood.scale.set(1.0, 0.85, 0.72);
      hood.position.set(0, -0.095, -0.046);
      const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.11, 0.018)), fabricMat);
      pocket.position.set(0, -0.52, 0.038);
      shGrp.add(body, hood, pocket);
      for (const s of [-1, 1]) {
        const cord = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.12, 0.008)), accentFabricMat);
        cord.position.set(s * 0.022, -0.18, 0.044);
        const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.034, 0.45, 10)), fabricMat);
        sleeve.scale.set(1.0, 1.0, 0.68);
        sleeve.position.set(s * 0.174, -0.35, 0);
        sleeve.rotation.z = s * 0.16;
        shGrp.add(cord, sleeve);
      }
    } else if (isJacket) {
      // Bomber / Leather Jacket w/ Inner Tee, Zipper Seam & Long Sleeves
      const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.146, 0.134, 0.56, 12)), fabricMat);
      body.scale.set(1.04, 1.0, 0.28);
      body.position.y = -0.37;
      const innerTee = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.46, 0.014)), snowWhiteCeilingMat);
      innerTee.position.set(0, -0.36, 0.038);
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.055, 0.042, 12)), darkTrimMat);
      collar.position.set(0, -0.09, 0.0);
      shGrp.add(body, innerTee, collar);
      for (const s of [-1, 1]) {
        const zipEdge = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.46, 0.01)), chromeMat);
        zipEdge.position.set(s * 0.028, -0.36, 0.044);
        const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.034, 0.44, 10)), fabricMat);
        sleeve.scale.set(1.0, 1.0, 0.68);
        sleeve.position.set(s * 0.174, -0.35, 0);
        sleeve.rotation.z = s * 0.16;
        shGrp.add(zipEdge, sleeve);
      }
    } else {
      // Contoured Crew-Neck T-Shirt OR Collared Polo w/ Short Sleeves
      const upperYoke = new THREE.Mesh(track(new THREE.CylinderGeometry(0.142, 0.125, 0.24, 12)), fabricMat);
      upperYoke.scale.set(1.02, 1.0, 0.26);
      upperYoke.position.y = -0.21;
      const lowerBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.125, 0.13, 0.36, 12)), fabricMat);
      lowerBody.scale.set(1.02, 1.0, 0.25);
      lowerBody.position.y = -0.50;
      const collar = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.05, isPolo ? 0.014 : 0.01, 8, 16)),
        fabricMat
      );
      collar.rotation.x = Math.PI * 0.5 + 0.16;
      collar.position.set(0, -0.092, 0.008);
      shGrp.add(upperYoke, lowerBody, collar);
      if (isPolo) {
        const placket = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.1, 0.012)), accentFabricMat);
        placket.position.set(0, -0.17, 0.035);
        shGrp.add(placket);
      }

      for (const s of [-1, 1]) {
        const sleeve = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.044, 0.039, isLongSleeve ? 0.44 : 0.16, 10)),
          fabricMat
        );
        sleeve.scale.set(1.0, 1.0, 0.66);
        sleeve.position.set(s * 0.162, -0.175, 0);
        sleeve.rotation.z = s * 0.56;
        shGrp.add(sleeve);
      }
    }
    aptGroup.add(shGrp);
  }

  // 2-Tier Illuminated Shoe Showcase Below Shirts (Y: +0.13 and +0.58)
  addBox(aptGroup, 0.44, 0.028, 1.56, -5.97, TOP_FLOOR_Y + 0.12, -3.15, snowWhiteLacquerMat);
  addBox(aptGroup, 0.44, 0.028, 1.56, -5.97, TOP_FLOOR_Y + 0.57, -3.15, snowWhiteLacquerMat);
  addBox(aptGroup, 0.02, 0.014, 1.5, -5.77, TOP_FLOOR_Y + 0.55, -3.15, daylightPanelMat);
  const shoeDisplaySpecs = PLAYER_SHOES.filter((s) => s.id !== 'auto');
  for (let i = 0; i < shoeDisplaySpecs.length; i++) {
    const spec = shoeDisplaySpecs[i];
    const isBottom = i < 5;
    const idxInRow = isBottom ? i : i - 5;
    const shelfY = isBottom ? TOP_FLOOR_Y + 0.134 : TOP_FLOOR_Y + 0.584;
    const sz = isBottom ? -3.77 + idxInRow * 0.31 : -3.64 + idxInRow * 0.325;
    const hiMat = registerHighlightMat(`shoe:${spec.id}`);

    const pairGrp = new THREE.Group();
    pairGrp.position.set(-5.95, shelfY, sz);
    pairGrp.rotation.y = Math.PI * 0.5 - 0.18;

    const pad = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.012, 0.25)), darkTrimMat);
    pad.position.set(0, 0.006, 0.04);
    const ledBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.01, 0.014)), hiMat);
    ledBar.position.set(0, 0.007, 0.168);
    pairGrp.add(pad, ledBar);

    if (spec.id === 'moto_gp') {
      // Pair of Tall Armored MotoGP Racing Boots
      const bootBodyMat = makePhysMat({ color: 0x0b0e16, roughness: 0.28, metalness: 0.2, clearcoat: 0.55 });
      const bootRedMat = makePhysMat({ color: 0xe11d48, roughness: 0.32, clearcoat: 0.5 });
      for (const s of [-1, 1]) {
        const bGrp = new THREE.Group();
        bGrp.position.set(s * 0.056, 0.012, -0.02);
        const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.084, 0.022, 0.245)), darkTrimMat);
        sole.position.set(0, 0.011, 0.06);
        const vamp = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.038, 0.12, 6, 12)), bootBodyMat);
        vamp.rotation.x = Math.PI * 0.5 + 0.06;
        vamp.scale.set(1.0, 1.0, 0.72);
        vamp.position.set(0, 0.044, 0.072);
        const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.046, 0.22, 14)), bootBodyMat);
        shaft.position.set(0, 0.132, -0.006);
        const slider = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.024, 0.048)), bootRedMat);
        slider.position.set(s * 0.04, 0.03, 0.14);
        const shinPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.15, 0.018)), bootRedMat);
        shinPlate.position.set(0, 0.142, 0.044);
        const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.092, 0.016, 0.032)), chromeMat);
        buckle.position.set(0, 0.165, 0.012);
        bGrp.add(sole, vamp, shaft, slider, shinPlate, buckle);
        pairGrp.add(bGrp);
      }
    } else {
      const leftShoe = buildCharacterShoeRig(-1, 0);
      const rightShoe = buildCharacterShoeRig(1, 0);
      leftShoe.setShoeStyle(spec.id, false);
      rightShoe.setShoeStyle(spec.id, false);
      leftShoe.group.scale.setScalar(0.92);
      rightShoe.group.scale.setScalar(0.92);
      leftShoe.group.position.set(-0.056, 0.012, -0.03);
      rightShoe.group.position.set(0.056, 0.012, -0.03);
      pairGrp.add(leftShoe.group, rightShoe.group);
      disposables.push(leftShoe, rightShoe);
    }
    aptGroup.add(pairGrp);
  }

  // =========================================================================
  // SOUTH ALCOVE (Z: -0.03 .. +1.59): HANGING PANTS + CAPS + HELMET + BELTS + WATCHES + BAGS
  // =========================================================================
  addBox(aptGroup, 0.06, 2.18, 1.48, -6.235, TOP_FLOOR_Y + 1.17, 0.78, obsidianDoorMat); // Back panel
  addBox(aptGroup, 0.56, 0.08, 1.62, -5.985, TOP_FLOOR_Y + 0.04, 0.78, snowWhiteLacquerMat); // Plinth
  addBox(aptGroup, 0.56, 0.08, 1.62, -5.985, TOP_FLOOR_Y + 2.3, 0.78, snowWhiteLacquerMat); // Canopy
  addBox(aptGroup, 0.55, 2.18, 0.07, -5.99, TOP_FLOOR_Y + 1.17, 0.005, snowWhiteLacquerMat); // North gable
  addBox(aptGroup, 0.55, 2.18, 0.07, -5.99, TOP_FLOOR_Y + 1.17, 1.555, snowWhiteLacquerMat); // South gable
  addBox(aptGroup, 0.08, 0.022, 1.42, -5.95, TOP_FLOOR_Y + 2.248, 0.78, daylightPanelMat); // Cove LED

  // Architectural shelves + upper bay divider (separating Hanging Pants Z[0.04..0.94] from Caps/Helmet Z[0.98..1.52])
  addBox(aptGroup, 0.44, 0.026, 1.47, -5.97, TOP_FLOOR_Y + 1.18, 0.78, snowWhiteLacquerMat); // Upper waist shelf
  addBox(aptGroup, 0.44, 0.026, 1.47, -5.97, TOP_FLOOR_Y + 0.74, 0.78, snowWhiteLacquerMat); // Mid accessory shelf
  addBox(aptGroup, 0.44, 0.026, 1.47, -5.97, TOP_FLOOR_Y + 0.09, 0.78, snowWhiteLacquerMat); // Bottom bags deck
  addBox(aptGroup, 0.46, 1.08, 0.03, -5.97, TOP_FLOOR_Y + 1.73, 0.96, snowWhiteLacquerMat); // Vertical bay divider
  addBox(aptGroup, 0.44, 0.024, 0.54, -5.97, TOP_FLOOR_Y + 1.50, 1.25, snowWhiteLacquerMat); // Cap middle shelf
  addBox(aptGroup, 0.44, 0.024, 0.54, -5.97, TOP_FLOOR_Y + 1.84, 1.25, snowWhiteLacquerMat); // Helmet/cap top shelf
  addBox(aptGroup, 0.028, 0.028, 0.9, -5.94, TOP_FLOOR_Y + 2.14, 0.49, chromeMat); // Hanging pants rod

  // 1) Real Hanging Pants, Shorts & Suit Trousers on Clamp Hangers (Z: +0.09 .. +0.90)
  for (let p = 0; p < PLAYER_PANTS.length; p++) {
    const spec = PLAYER_PANTS[p];
    const pz = 0.09 + p * 0.073;
    const pKind = spec.kind ?? (spec.id === 'moto' ? 'moto' : 'joggers');
    const isMotoPants = pKind === 'moto';
    const isShorts = pKind === 'shorts';
    const isTrousers = pKind === 'trousers';
    const hiMat = registerHighlightMat(`pants:${spec.id}`);
    const pMat = makePhysMat({
      color: spec.swatchHex,
      roughness: isMotoPants ? 0.36 : isTrousers ? 0.54 : 0.84,
      clearcoat: isMotoPants ? 0.32 : 0.0,
    });
    const stripeMat = makeMat({ color: spec.accentHex || '#f8fafc', roughness: 0.42 });

    const pantsGrp = new THREE.Group();
    pantsGrp.position.set(-5.94, TOP_FLOOR_Y + 2.14, pz);
    pantsGrp.rotation.y = -0.68;

    // Chrome clamp hanger hook, dark clamp bar, metallic trouser clips & glowing status tab
    const hook = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.019, 0.004, 6, 12, Math.PI * 1.25)),
      chromeMat
    );
    hook.rotation.y = Math.PI * 0.5;
    const clampBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.02, 0.016)), darkTrimMat);
    clampBar.position.y = -0.052;
    const hiTab = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.014, 0.022)), hiMat);
    hiTab.position.set(0, -0.036, 0.012);
    for (const s of [-1, 1]) {
      const clip = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.03, 0.022)), chromeMat);
      clip.position.set(s * 0.105, -0.068, 0);
      pantsGrp.add(clip);
    }

    // Tailored Waistband + Hips + Distinct Legs (Shorts vs Trousers vs Joggers vs Moto)
    const waistband = new THREE.Mesh(track(new THREE.BoxGeometry(0.255, 0.04, 0.054)), pMat);
    waistband.position.y = -0.095;
    const pelvisSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.258, 0.12, 0.056)), pMat);
    pelvisSeat.position.y = -0.175;
    pantsGrp.add(hook, clampBar, hiTab, waistband, pelvisSeat);

    const legLen = isShorts ? 0.25 : 0.56;
    const legMidY = isShorts ? -0.34 : -0.49;

    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.06, isShorts ? 0.054 : 0.042, legLen, 12)),
        pMat
      );
      leg.scale.set(1.0, 1.0, 0.56);
      leg.position.set(s * 0.07, legMidY, 0);
      leg.rotation.z = s * 0.018;
      pantsGrp.add(leg);

      if (!isShorts && !isTrousers) {
        const cuff = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.044, 0.04, 0.032, 12)),
          isMotoPants ? darkTrimMat : pMat
        );
        cuff.scale.set(1.0, 1.0, 0.56);
        cuff.position.set(s * 0.074, -0.77, 0);
        const lampas = new THREE.Mesh(track(new THREE.BoxGeometry(0.009, 0.55, 0.01)), stripeMat);
        lampas.position.set(s * 0.12, -0.47, 0);
        lampas.rotation.z = s * 0.018;
        pantsGrp.add(cuff, lampas);
      } else if (isTrousers) {
        const crease = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.54, 0.008)), stripeMat);
        crease.position.set(s * 0.07, -0.47, 0.028);
        pantsGrp.add(crease);
      }

      if (isMotoPants) {
        const slider = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 8, 8)), stripeMat);
        slider.scale.set(0.65, 1.3, 0.85);
        slider.position.set(s * 0.114, -0.45, 0.024);
        pantsGrp.add(slider);
      }
    }
    aptGroup.add(pantsGrp);
  }

  // 2) Baseball Caps & MotoGP Racing Helmet on Upper Right Shelves (Z: +0.98 .. +1.52)
  const hatSlots: Array<{ id: PlayerAppearanceConfig['hatId']; y: number; z: number }> = [
    { id: 'cap_black', y: TOP_FLOOR_Y + 1.855, z: 1.09 },
    { id: 'moto_helmet', y: TOP_FLOOR_Y + 1.855, z: 1.36 },
    { id: 'cap_white', y: TOP_FLOOR_Y + 1.515, z: 1.07 },
    { id: 'cap_red', y: TOP_FLOOR_Y + 1.515, z: 1.25 },
    { id: 'cap_blue', y: TOP_FLOOR_Y + 1.515, z: 1.43 },
    { id: 'cap_green', y: TOP_FLOOR_Y + 1.195, z: 1.12 },
    { id: 'cap_yellow', y: TOP_FLOOR_Y + 1.195, z: 1.38 },
  ];
  for (const hs of hatSlots) {
    const spec = PLAYER_HATS.find((h) => h.id === hs.id);
    if (!spec) continue;
    const hiMat = registerHighlightMat(`hat:${spec.id}`);
    const hGrp = new THREE.Group();
    hGrp.position.set(-5.94, hs.y, hs.z);
    hGrp.rotation.y = Math.PI * 0.5 - 0.15;

    const standBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.05, 0.01, 14)), hiMat);
    standBase.position.y = 0.005;
    const standPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.01, 0.075, 8)), chromeMat);
    standPole.position.y = 0.042;
    hGrp.add(standBase, standPole);

    if (spec.id === 'moto_helmet') {
      // Full-Face Matte Carbon + Crimson Racing MotoGP Helmet on Pedestal
      const shellMat = makePhysMat({ color: 0x0f172a, roughness: 0.22, metalness: 0.35, clearcoat: 0.9 });
      const hShell = new THREE.Mesh(track(new THREE.SphereGeometry(0.098, 18, 14)), shellMat);
      hShell.scale.set(0.95, 0.96, 1.12);
      hShell.position.set(0, 0.135, -0.005);
      const visor = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.094, 0.092, 0.056, 16, 1, false, -0.85, 1.7)),
        makePhysMat({ color: 0x1e293b, roughness: 0.06, metalness: 0.45, clearcoat: 1.0 })
      );
      visor.position.set(0, 0.132, 0.016);
      const redTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.028, 0.12, 0.195)),
        makeMat({ color: 0xe11d48, roughness: 0.3 })
      );
      redTrim.position.set(0, 0.168, -0.006);
      hGrp.add(hShell, visor, redTrim);
    } else {
      // Sculpted 6-Panel Baseball Cap with Curved Visor Brim & Crown Button
      const capMat = makeMat({ color: spec.swatchHex, roughness: 0.78 });
      const crown = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.072, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54)),
        capMat
      );
      crown.scale.set(0.94, 0.88, 1.06);
      crown.position.set(0, 0.076, -0.008);
      const brim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.072, 0.074, 0.007, 16, 1, false, -0.95, 1.9)),
        capMat
      );
      brim.position.set(0, 0.078, 0.048);
      brim.rotation.x = 0.12;
      const btn = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.009, 8, 6)),
        makeMat({ color: spec.accentHex || '#f8fafc', roughness: 0.4 })
      );
      btn.position.set(0, 0.141, -0.008);
      hGrp.add(crown, brim, btn);
    }
    aptGroup.add(hGrp);
  }

  // 3) Coiled 3D Belts + Metallic Buckles & Luxury Watch Stands on Middle Shelf (Y: +0.753)
  const beltSpecs = PLAYER_BELTS.filter((b) => b.id !== 'none');
  for (let b = 0; b < beltSpecs.length; b++) {
    const spec = beltSpecs[b];
    const bz = 0.17 + b * 0.185;
    const hiMat = registerHighlightMat(`belt:${spec.id}`);
    const bGrp = new THREE.Group();
    bGrp.position.set(-5.94, TOP_FLOOR_Y + 0.753, bz);
    bGrp.rotation.y = Math.PI * 0.5 - 0.15;

    const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.06, 0.01, 14)), hiMat);
    pad.position.y = 0.005;
    const leatherMat = makePhysMat({
      color: spec.swatchHex,
      roughness: spec.id === 'tactical' ? 0.72 : 0.35,
      clearcoat: spec.id === 'tactical' ? 0.08 : 0.42,
    });
    const buckleMat = makeMat({
      color: spec.accentHex || '#e2e8f0',
      metalness: 0.92,
      roughness: 0.16,
    });
    const outerCoil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.054, 0.054, 0.036, 20, 1, true)), leatherMat);
    outerCoil.material.side = THREE.DoubleSide;
    outerCoil.position.y = 0.03;
    const innerCoil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.044, 0.036, 18, 1, true)), leatherMat);
    innerCoil.material.side = THREE.DoubleSide;
    innerCoil.position.y = 0.03;
    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.046, 0.044, 0.012)), buckleMat);
    buckle.position.set(0, 0.03, 0.056);
    bGrp.add(pad, outerCoil, innerCoil, buckle);
    aptGroup.add(bGrp);
  }

  // Luxury Classic Chronographs & OLED Smartwatches on Velvet C-Stands (Z: +0.88 .. +1.47)
  const watchSpecs = PLAYER_WATCHES.filter((w) => w.id !== 'none');
  for (let w = 0; w < watchSpecs.length; w++) {
    const spec = watchSpecs[w];
    const rowFront = w % 2 === 1;
    const col = Math.floor(w / 2);
    const wx = rowFront ? -5.85 : -6.04;
    const wz = 0.94 + col * 0.132 + (rowFront ? 0.05 : 0);
    const hiMat = registerHighlightMat(`watch:${spec.id}`);

    const wGrp = new THREE.Group();
    wGrp.position.set(wx, TOP_FLOOR_Y + 0.753, wz);
    wGrp.rotation.y = Math.PI * 0.5;

    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, 0.01, 0.052)), hiMat);
    plinth.position.y = 0.005;
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.006, 0.006, 0.052, 8)), chromeMat);
    post.position.y = 0.034;
    const strap = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.025, 0.007, 6, 16)),
      makeMat({ color: spec.swatchHex, roughness: 0.35, metalness: spec.id.startsWith('smart') ? 0.2 : 0.85 })
    );
    strap.scale.set(0.75, 1.0, 1.05);
    strap.rotation.y = Math.PI * 0.5;
    strap.position.set(0, 0.072, 0);
    const isSmart = spec.id.startsWith('smart');
    const face = new THREE.Mesh(
      isSmart
        ? track(new THREE.BoxGeometry(0.024, 0.028, 0.008))
        : track(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 14)),
      makeMat({
        color: isSmart ? 0x090d16 : spec.swatchHex,
        emissive: isSmart ? spec.accentHex || '#38bdf8' : '#000000',
        emissiveIntensity: isSmart ? 0.85 : 0.0,
        metalness: isSmart ? 0.3 : 0.9,
        roughness: 0.18,
      })
    );
    if (!isSmart) face.rotation.x = Math.PI * 0.5;
    face.position.set(0, 0.076, 0.025);
    wGrp.add(plinth, post, strap, face);
    aptGroup.add(wGrp);
  }

  // 4) 5 Real 3D Small Bags on Bottom Showcase Deck (Y: +0.103, Z: +0.19 .. +1.37)
  const bagSpecs = PLAYER_BAGS.filter((b) => b.id !== 'none');
  for (let b = 0; b < bagSpecs.length; b++) {
    const spec = bagSpecs[b];
    const bz = 0.2 + b * 0.29;
    const hiMat = registerHighlightMat(`bag:${spec.id}`);
    const pad = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.012, 0.24)), darkTrimMat);
    pad.position.set(-5.94, TOP_FLOOR_Y + 0.109, bz);
    const ledFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.01, 0.24)), hiMat);
    ledFront.position.set(-5.815, TOP_FLOOR_Y + 0.109, bz);
    aptGroup.add(pad, ledFront);

    const bagRig = buildWearableBagRig();
    bagRig.setMode('dropped');
    bagRig.setBagId(spec.id);
    bagRig.rootGroup.scale.setScalar(0.95);
    bagRig.rootGroup.position.set(-5.94, TOP_FLOOR_Y + 0.115, bz);
    bagRig.rootGroup.rotation.y = Math.PI * 0.5 - 0.16;
    aptGroup.add(bagRig.rootGroup);
    disposables.push(bagRig);
  }

  setShowcaseAppearance(DEFAULT_PLAYER_APPEARANCE);

  // =========================================================================
  // HOTEL-GRADE LUXURY BED (X: [-6.25 .. -4.05], Z: [-10.05 .. -8.15])
  // =========================================================================
  addBox(aptGroup, 0.16, 1.24, 1.98, -6.18, TOP_FLOOR_Y + 0.62, -9.1, snowWhiteLacquerMat); // Headboard
  addBox(aptGroup, 0.04, 1.12, 1.92, -6.24, TOP_FLOOR_Y + 0.65, -9.1, glowWarmMat); // Headboard halo strip
  addBox(aptGroup, 2.2, 0.32, 1.9, -5.12, TOP_FLOOR_Y + 0.16, -9.1, snowWhiteLacquerMat); // Base platform
  // Thick Hotel Mattress + Animated Quilted Duvet / Blanket (`одеяло`)
  addBox(aptGroup, 2.1, 0.24, 1.82, -5.12, TOP_FLOOR_Y + 0.44, -9.1, snowWhiteCeilingMat);

  let bedBlanketOn = false;
  let bedBlanketFrac = 0;
  const bedBlanketGroup = new THREE.Group();
  bedBlanketGroup.position.set(-4.42, TOP_FLOOR_Y + 0.615, -9.1);
  // Plush crisp white duvet body + slate-grey folded top cuff + quilted foot runner
  addBox(bedBlanketGroup, 1.48, 0.11, 1.88, 0, 0, 0, snowWhiteLacquerMat);
  addBox(bedBlanketGroup, 0.28, 0.125, 1.89, -0.64, 0.01, 0, makeMat({ color: 0xe2e8f0, roughness: 0.86 }));
  addBox(bedBlanketGroup, 0.38, 0.12, 1.9, 0.55, 0.008, 0, makeMat({ color: 0x334155, roughness: 0.85 }));
  aptGroup.add(bedBlanketGroup);

  // 4 Fluffy White Hotel Pillows (`подушки`)
  for (const pz of [-9.54, -8.66]) {
    const p1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.16, 0.72)), snowWhiteCeilingMat);
    p1.position.set(-5.86, TOP_FLOOR_Y + 0.64, pz);
    p1.rotation.z = -0.22;
    const p2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.14, 0.64)), makeMat({ color: 0xf1f5f9, roughness: 0.88 }));
    p2.position.set(-5.66, TOP_FLOOR_Y + 0.62, pz);
    p2.rotation.z = -0.35;
    aptGroup.add(p1, p2);
  }
  // Floating White Nightstand + Sleek Alarm Clock + Bedside Touch Lamp (-5.92, -7.3)
  addBox(aptGroup, 0.54, 0.46, 0.58, -5.92, TOP_FLOOR_Y + 0.23, -7.3, snowWhiteLacquerMat);
  const alarmGroup = new THREE.Group();
  alarmGroup.position.set(-5.92, TOP_FLOOR_Y + 0.54, -7.38);
  addBox(alarmGroup, 0.18, 0.12, 0.12, 0, 0, 0, darkTrimMat);
  addBox(alarmGroup, 0.02, 0.08, 0.14, 0.095, 0, 0, glowCyanMat);
  aptGroup.add(alarmGroup);
  // Nightstand smart touch light switch pod
  addBox(aptGroup, 0.12, 0.04, 0.12, -5.88, TOP_FLOOR_Y + 0.48, -7.14, darkTrimMat);
  addBox(aptGroup, 0.08, 0.02, 0.08, -5.88, TOP_FLOOR_Y + 0.505, -7.14, glowWarmMat);
  let alarmShakeTimer = 0;

  // =========================================================================
  // LARGE LUXURY INDOOR PLANTS (Крупные комнатные цветы)
  // =========================================================================
  addLuxuryPlanter(aptGroup, -4.52, TOP_FLOOR_Y, -10.02, 1.15, true); // Ficus near window left
  addLuxuryPlanter(aptGroup, -0.32, TOP_FLOOR_Y, -9.98, 1.2, false); // Monstera window right
  addLuxuryPlanter(aptGroup, -3.78, TOP_FLOOR_Y, -6.55, 1.25, true); // Giant Strelitzia near lounge

  // =========================================================================
  // GAMING DESK + LUXURY WHITE-BLACK GAMING CHAIR (X: 0.8, Z: -9.85)
  // =========================================================================
  const pcDeskX = 0.82;
  const pcDeskZ = -9.88;
  addBox(aptGroup, 1.68, 0.06, 0.78, pcDeskX, TOP_FLOOR_Y + 0.76, pcDeskZ, snowWhiteLacquerMat);
  addBox(aptGroup, 0.07, 0.74, 0.72, pcDeskX - 0.78, TOP_FLOOR_Y + 0.37, pcDeskZ, darkTrimMat);
  addBox(aptGroup, 0.07, 0.74, 0.72, pcDeskX + 0.78, TOP_FLOOR_Y + 0.37, pcDeskZ, darkTrimMat);

  // Luxury White-Black Ergonomic Gaming Chair (Люксовое игровое кресло)
  const chairX = pcDeskX - 0.12;
  const chairZ = pcDeskZ + 0.88;
  const gChair = new THREE.Group();
  gChair.position.set(chairX, TOP_FLOOR_Y, chairZ);
  // 5-star chrome base
  for (let arm = 0; arm < 5; arm++) {
    const ang = (arm / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.04, 0.32)), chromeMat);
    leg.position.set(Math.sin(ang) * 0.16, 0.06, Math.cos(ang) * 0.16);
    leg.rotation.y = ang;
    const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 10)), darkTrimMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.sin(ang) * 0.29, 0.028, Math.cos(ang) * 0.29);
    gChair.add(leg, wheel);
  }
  const piston = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.36, 12)), chromeMat);
  piston.position.y = 0.24;
  gChair.add(piston);
  // Bucket seat + white bolsters + black center
  addBox(gChair, 0.54, 0.09, 0.52, 0, 0.44, 0, italianCharcoalLeatherMat);
  addBox(gChair, 0.09, 0.13, 0.52, -0.25, 0.47, 0, italianWhiteLeatherMat);
  addBox(gChair, 0.09, 0.13, 0.52, 0.25, 0.47, 0, italianWhiteLeatherMat);
  // 4D Armrests
  for (const s of [-1, 1]) {
    addBox(gChair, 0.04, 0.24, 0.04, s * 0.29, 0.54, 0.02, chromeMat);
    addBox(gChair, 0.08, 0.04, 0.26, s * 0.29, 0.67, 0.02, darkTrimMat);
  }
  // Tall racing backrest + white wing bolsters + lumbar & neck pillow
  addBox(gChair, 0.48, 0.84, 0.09, 0, 0.88, 0.24, italianCharcoalLeatherMat);
  addBox(gChair, 0.1, 0.78, 0.11, -0.22, 0.88, 0.21, italianWhiteLeatherMat);
  addBox(gChair, 0.1, 0.78, 0.11, 0.22, 0.88, 0.21, italianWhiteLeatherMat);
  addBox(gChair, 0.28, 0.13, 0.07, 0, 0.62, 0.18, italianWhiteLeatherMat); // Lumbar pillow
  addBox(gChair, 0.24, 0.12, 0.07, 0, 1.24, 0.18, italianWhiteLeatherMat); // Neck pillow
  aptGroup.add(gChair);

  // White Glass RGB PC Tower + Curved Ultrawide Monitor + Studio Speakers
  addBox(aptGroup, 0.23, 0.48, 0.46, pcDeskX + 0.62, TOP_FLOOR_Y + 1.03, pcDeskZ - 0.04, snowWhiteLacquerMat);
  addBox(aptGroup, 0.02, 0.4, 0.36, pcDeskX + 0.5, TOP_FLOOR_Y + 1.03, pcDeskZ - 0.04, glowPinkMat);
  addBox(aptGroup, 0.18, 0.14, 0.04, pcDeskX - 0.12, TOP_FLOOR_Y + 0.85, pcDeskZ - 0.24, chromeMat);
  addBox(aptGroup, 0.92, 0.44, 0.04, pcDeskX - 0.12, TOP_FLOOR_Y + 1.1, pcDeskZ - 0.22, darkTrimMat);
  const pcScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: makeTextCanvas(280, 140, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 280, 140);
        g.addColorStop(0, '#090d16');
        g.addColorStop(0.5, '#1e1b4b');
        g.addColorStop(1, '#3b0764');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 280, 140);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(14, 16, 148, 86);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('MIAMI TECH OS', 24, 42);
        ctx.fillStyle = '#ec4899';
        ctx.fillRect(178, 18, 86, 84);
      }),
    })
  );
  const pcScreenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.86, 0.38)), pcScreenMat);
  pcScreenMesh.position.set(pcDeskX - 0.12, TOP_FLOOR_Y + 1.1, pcDeskZ - 0.195);
  aptGroup.add(pcScreenMesh);
  let pcOn = true;
  addBox(aptGroup, 0.12, 0.24, 0.14, pcDeskX - 0.66, TOP_FLOOR_Y + 0.91, pcDeskZ - 0.18, snowWhiteLacquerMat);
  addBox(aptGroup, 0.12, 0.24, 0.14, pcDeskX + 0.39, TOP_FLOOR_Y + 0.91, pcDeskZ - 0.18, snowWhiteLacquerMat);
  addBox(aptGroup, 0.44, 0.025, 0.14, pcDeskX - 0.14, TOP_FLOOR_Y + 0.805, pcDeskZ + 0.12, snowWhiteLacquerMat);
  addBox(aptGroup, 0.07, 0.032, 0.11, pcDeskX + 0.22, TOP_FLOOR_Y + 0.81, pcDeskZ + 0.12, snowWhiteLacquerMat);

  // =========================================================================
  // LIVING ROOM CENTERPIECE:
  // ROUNDED ITALIAN SOFA + 2 UNFOLDING ROUNDED RECLINERS + CLEAR GLASS TABLE + PLASMA BALL + OLED TV + AC
  // =========================================================================
  addBox(
    aptGroup,
    4.1,
    0.02,
    4.9,
    -0.8,
    TOP_FLOOR_Y + 0.012,
    -5.2,
    makeMat({ color: 0xe2e8f0, roughness: 0.94 })
  );

  // Massive Rounded Italian Leather Sofa (X = -2.35, Z = -5.2)
  const buildRoundedSofa = () => {
    const sg = new THREE.Group();
    sg.position.set(-2.35, TOP_FLOOR_Y, -5.2);
    // Low chrome legs
    for (const [lx, lz] of [[-0.36, -1.04], [0.36, -1.04], [-0.36, 1.04], [0.36, 1.04]]) {
      const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.025, 0.1, 10)), chromeMat);
      leg.position.set(lx, 0.05, lz);
      sg.add(leg);
    }
    // Rounded sculpted seat base
    const baseGeo = track(new THREE.CapsuleGeometry(0.32, 1.85, 8, 16));
    baseGeo.rotateX(Math.PI / 2);
    baseGeo.scale(1.38, 0.55, 1.0);
    const baseMesh = new THREE.Mesh(baseGeo, italianWhiteLeatherMat);
    baseMesh.position.set(0.04, 0.24, 0);
    sg.add(baseMesh);
    // Two plump rounded seat cushions
    for (const cz of [-0.48, 0.48]) {
      const cGeo = track(new THREE.SphereGeometry(0.46, 18, 12));
      cGeo.scale(0.92, 0.32, 1.02);
      const cMesh = new THREE.Mesh(cGeo, italianWhiteLeatherMat);
      cMesh.position.set(0.08, 0.36, cz);
      sg.add(cMesh);
    }
    // Rounded deep backrest cushions
    for (const bz of [-0.52, 0.52]) {
      const bGeo = track(new THREE.SphereGeometry(0.42, 16, 12));
      bGeo.scale(0.48, 0.88, 1.24);
      const bMesh = new THREE.Mesh(bGeo, italianWhiteLeatherMat);
      bMesh.position.set(-0.32, 0.64, bz);
      bMesh.rotation.z = 0.14;
      sg.add(bMesh);
    }
    // Rounded pillow-top armrests (North & South)
    for (const az of [-1.06, 1.06]) {
      const aGeo = track(new THREE.CapsuleGeometry(0.22, 0.52, 8, 14));
      aGeo.rotateZ(Math.PI / 2);
      aGeo.scale(1.0, 1.15, 0.95);
      const aMesh = new THREE.Mesh(aGeo, italianWhiteLeatherMat);
      aMesh.position.set(0.02, 0.52, az);
      sg.add(aMesh);
    }
    // Designer Accent Throw Pillows
    const pill1 = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 12, 10)), makeMat({ color: 0x38bdf8, roughness: 0.75 }));
    pill1.scale.set(0.5, 1.0, 1.05);
    pill1.position.set(-0.14, 0.58, -0.74);
    const pill2 = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 12, 10)), makeMat({ color: 0xec4899, roughness: 0.75 }));
    pill2.scale.set(0.5, 1.0, 1.05);
    pill2.position.set(-0.14, 0.58, 0.74);
    sg.add(pill1, pill2);
    aptGroup.add(sg);
  };
  buildRoundedSofa();

  // Two Massive Rounded Italian Leather Recliners (unfold into bed/lounger and back!)
  interface LuxuryReclinerRig {
    backPivot: THREE.Group;
    footrestPivot: THREE.Group;
    isOpen: boolean;
    openFrac: number;
  }
  const buildLuxuryRecliner = (x: number, z: number, rotY: number): LuxuryReclinerRig => {
    const rg = new THREE.Group();
    rg.position.set(x, TOP_FLOOR_Y, z);
    rg.rotation.y = rotY;
    // Swivel chrome ring base
    const basePed = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.35, 0.06, 18)), chromeMat);
    basePed.position.y = 0.03;
    rg.add(basePed);
    // Rounded seat cushion
    const seatGeo = track(new THREE.SphereGeometry(0.42, 18, 14));
    seatGeo.scale(1.05, 0.44, 1.02);
    const seatMesh = new THREE.Mesh(seatGeo, italianWhiteLeatherMat);
    seatMesh.position.set(0, 0.26, 0.02);
    rg.add(seatMesh);
    // Rounded puffy armrests (left & right)
    for (const s of [-1, 1]) {
      const armGeo = track(new THREE.CapsuleGeometry(0.17, 0.48, 8, 14));
      armGeo.rotateX(Math.PI / 2);
      armGeo.scale(0.88, 1.2, 1.0);
      const armMesh = new THREE.Mesh(armGeo, italianWhiteLeatherMat);
      armMesh.position.set(s * 0.4, 0.44, 0.02);
      rg.add(armMesh);
    }
    // Reclining rounded backrest + headrest pillow
    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0.34, -0.28);
    const backGeo = track(new THREE.SphereGeometry(0.38, 18, 14));
    backGeo.scale(1.02, 1.15, 0.45);
    const backMesh = new THREE.Mesh(backGeo, italianWhiteLeatherMat);
    backMesh.position.set(0, 0.36, -0.05);
    const headGeo = track(new THREE.CapsuleGeometry(0.14, 0.3, 8, 12));
    headGeo.rotateZ(Math.PI / 2);
    const headMesh = new THREE.Mesh(headGeo, makeMat({ color: 0xe2e8f0, roughness: 0.48 }));
    headMesh.position.set(0, 0.72, 0.02);
    backPivot.add(backMesh, headMesh);
    rg.add(backPivot);

    // Extending padded footrest
    const footrestPivot = new THREE.Group();
    footrestPivot.position.set(0, 0.24, 0.36);
    const footPadGeo = track(new THREE.SphereGeometry(0.34, 16, 12));
    footPadGeo.scale(0.95, 0.28, 0.92);
    const footPad = new THREE.Mesh(footPadGeo, italianWhiteLeatherMat);
    footPad.position.set(0, -0.1, 0.14);
    footrestPivot.add(footPad);
    rg.add(footrestPivot);

    aptGroup.add(rg);
    return { backPivot, footrestPivot, isOpen: false, openFrac: 0 };
  };

  const recliner1 = buildLuxuryRecliner(-0.68, -7.25, 0.62);
  const recliner2 = buildLuxuryRecliner(-0.68, -3.15, 2.52);

  // Minimalist Clear Tempered Glass Coffee Table (Center at X = -0.35, Z = -5.2)
  const tableX = -0.35;
  const tableZ = -5.2;
  // Architectural chrome & black frame supports
  addBox(aptGroup, 0.78, 0.04, 1.32, tableX, TOP_FLOOR_Y + 0.03, tableZ, darkTrimMat);
  for (const [lx, lz] of [[-0.36, -0.62], [0.36, -0.62], [-0.36, 0.62], [0.36, 0.62]]) {
    addBox(aptGroup, 0.04, 0.34, 0.04, tableX + lx, TOP_FLOOR_Y + 0.2, tableZ + lz, chromeMat);
  }
  const glassTableTop = addBox(
    aptGroup,
    0.92,
    0.03,
    1.44,
    tableX,
    TOP_FLOOR_Y + 0.39,
    tableZ,
    clearTableGlassMat
  );
  glassTableTop.renderOrder = 3;

  // Glossy FORBES Magazines on Glass Coffee Table
  const forbesCoverTex = makeTextCanvas(160, 220, (ctx) => {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 160, 220);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px serif';
    ctx.textAlign = 'center';
    ctx.fillText('FORBES', 80, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(22, 62, 116, 94);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('LUXURY TECH 2026', 80, 182);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px sans-serif';
    ctx.fillText('MIAMI · DUBAI EDITION', 80, 200);
  });
  addBox(aptGroup, 0.24, 0.025, 0.32, tableX - 0.16, TOP_FLOOR_Y + 0.42, tableZ + 0.36, snowWhiteLacquerMat);
  const forbesMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.24, 0.32)),
    track(new THREE.MeshBasicMaterial({ map: forbesCoverTex }))
  );
  forbesMesh.position.set(tableX - 0.16, TOP_FLOOR_Y + 0.436, tableZ + 0.36);
  forbesMesh.rotation.x = -Math.PI / 2;
  forbesMesh.rotation.z = 0.22;
  aptGroup.add(forbesMesh);

  // Sleek TV Remote Control on Glass Coffee Table
  addBox(aptGroup, 0.06, 0.022, 0.19, tableX + 0.22, TOP_FLOOR_Y + 0.415, tableZ + 0.28, darkTrimMat);
  addBox(aptGroup, 0.03, 0.008, 0.03, tableX + 0.22, TOP_FLOOR_Y + 0.428, tableZ + 0.22, glowCyanMat);

  // Interactive Glowing Glass Plasma Ball on Coffee Table (Электрический плазменный шар)
  const plasmaGroup = new THREE.Group();
  plasmaGroup.position.set(tableX, TOP_FLOOR_Y + 0.405, tableZ - 0.22);
  const plasmaPedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 0.09, 18)), darkTrimMat);
  plasmaPedestal.position.y = 0.045;
  const plasmaCollar = new THREE.Mesh(track(new THREE.TorusGeometry(0.105, 0.012, 8, 18)), glowPinkMat);
  plasmaCollar.rotation.x = Math.PI / 2;
  plasmaCollar.position.y = 0.09;
  const plasmaCoreMat = track(new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
  const plasmaCore = new THREE.Mesh(track(new THREE.SphereGeometry(0.038, 12, 10)), plasmaCoreMat);
  plasmaCore.position.y = 0.24;

  // Dynamic Animated Electric Tendril Arcs inside Plasma Sphere
  const PLASMA_ARC_COUNT = 6;
  const arcLineMats: THREE.LineBasicMaterial[] = [];
  const arcLines: THREE.Line[] = [];
  for (let a = 0; a < PLASMA_ARC_COUNT; a++) {
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 5; s++) {
      pts.push(new THREE.Vector3(0, 0, 0));
    }
    const geo = track(new THREE.BufferGeometry().setFromPoints(pts));
    const mat = track(new THREE.LineBasicMaterial({ color: a % 2 === 0 ? 0x38bdf8 : 0xec4899 }));
    const line = new THREE.Line(geo, mat);
    line.position.y = 0.24;
    plasmaGroup.add(line);
    arcLines.push(line);
    arcLineMats.push(mat);
  }
  const plasmaGlassGlobe = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.165, 22, 16)),
    track(
      createAdaptivePbrMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.26,
        roughness: 0.04,
        metalness: 0.1,
        clearcoat: 1.0,
        depthWrite: false,
      })
    )
  );
  plasmaGlassGlobe.position.y = 0.24;
  plasmaGlassGlobe.renderOrder = 4;
  plasmaGroup.add(plasmaPedestal, plasmaCollar, plasmaCore, plasmaGlassGlobe);
  aptGroup.add(plasmaGroup);

  let plasmaMode = 0; // 0 = Blue-Pink, 1 = Turbo Cyan-Violet, 2 = Warm Neon Pink

  // Floating White-Black Media Console & 70" OLED Luxury Smart TV (East wall X = 1.66, Z = -5.2)
  addBox(aptGroup, 0.42, 0.4, 2.15, 1.48, TOP_FLOOR_Y + 0.24, -5.2, snowWhiteLacquerMat);
  addBox(aptGroup, 0.36, 0.03, 2.05, 1.46, TOP_FLOOR_Y + 0.03, -5.2, glowCyanMat); // Floating underglow
  addBox(aptGroup, 0.12, 0.06, 1.15, 1.38, TOP_FLOOR_Y + 0.47, -5.2, darkTrimMat); // Soundbar
  addBox(aptGroup, 0.04, 1.06, 1.92, 1.67, TOP_FLOOR_Y + 1.4, -5.2, darkTrimMat);
  const tvBezelLedMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  addBox(aptGroup, 0.05, 0.02, 0.05, 1.65, TOP_FLOOR_Y + 0.88, -6.08, tvBezelLedMat);

  const tvCanvas = document.createElement('canvas');
  tvCanvas.width = 512;
  tvCanvas.height = 288;
  const tvCtx = tvCanvas.getContext('2d');
  const tvTexture = track(new THREE.CanvasTexture(tvCanvas));
  tvTexture.colorSpace = THREE.SRGBColorSpace;
  tvTexture.anisotropy = Math.min(4, maxAnisotropy);
  const tvScreenMat = track(new THREE.MeshBasicMaterial({ map: tvTexture }));
  const tvScreenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(1.84, 0.98)), tvScreenMat);
  tvScreenMesh.position.set(1.64, TOP_FLOOR_Y + 1.4, -5.2);
  tvScreenMesh.rotation.y = -Math.PI / 2;
  aptGroup.add(tvScreenMesh);

  // =========================================================================
  // CYBERCORE 5 ULTRA CONSOLE + 2 DUAL-TONE CONTROLLERS + GAME DISC CABINET
  // =========================================================================
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(1.44, TOP_FLOOR_Y + 0.44, -4.42);
  // Glossy black horizontal stand base
  const consoleStand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.12, 0.02, 20)), obsidianDoorMat);
  consoleStand.position.y = 0.01;
  // Curved glossy obsidian core tower
  const coreMesh = addBox(consoleGroup, 0.21, 0.36, 0.075, 0, 0.2, 0, obsidianDoorMat);
  coreMesh.scale.z = 1.0;
  // Sculpted snow-white curved outer V-shell plates flanking the glossy center
  const leftPlate = addBox(consoleGroup, 0.23, 0.39, 0.018, 0.005, 0.21, -0.048, snowWhiteLacquerMat);
  leftPlate.rotation.x = 0.04;
  leftPlate.rotation.z = -0.025;
  const rightPlate = addBox(consoleGroup, 0.23, 0.39, 0.018, 0.005, 0.21, 0.048, snowWhiteLacquerMat);
  rightPlate.rotation.x = -0.04;
  rightPlate.rotation.z = -0.025;
  // Dual inner-gap cyan LED status light blades
  addBox(consoleGroup, 0.18, 0.31, 0.008, -0.01, 0.22, -0.036, glowCyanMat);
  addBox(consoleGroup, 0.18, 0.31, 0.008, -0.01, 0.22, 0.036, glowCyanMat);
  // Subtle front optical disc slot + CyberCore 5 Ultra plaque
  addBox(consoleGroup, 0.01, 0.16, 0.012, -0.106, 0.16, 0.045, darkTrimMat);
  const consoleBadge = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.19, 0.055)),
    track(
      new THREE.MeshBasicMaterial({
        map: makeTextCanvas(256, 72, (ctx) => {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(0, 0, 256, 72);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.strokeRect(3, 3, 250, 66);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 21px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('CYBERCORE 5 ULTRA', 128, 44);
        }),
      })
    )
  );
  consoleBadge.position.set(-0.08, 0.035, 0.14);
  consoleBadge.rotation.y = -Math.PI / 2;
  consoleBadge.rotation.x = -0.35;
  consoleGroup.add(consoleStand, consoleBadge);
  aptGroup.add(consoleGroup);

  // Helper: Sleek Black-and-White Dual-Tone Wireless Gamepad
  const addGamepad = (gx: number, gy: number, gz: number, rotY: number) => {
    const pad = new THREE.Group();
    pad.position.set(gx, gy, gz);
    pad.rotation.y = rotY;
    // White ergonomic top shell + obsidian grips
    addBox(pad, 0.14, 0.026, 0.075, 0, 0.018, 0, snowWhiteLacquerMat);
    const gripL = addBox(pad, 0.042, 0.03, 0.088, -0.06, 0.014, 0.028, obsidianDoorMat);
    gripL.rotation.y = 0.28;
    const gripR = addBox(pad, 0.042, 0.03, 0.088, 0.06, 0.014, 0.028, obsidianDoorMat);
    gripR.rotation.y = -0.28;
    // Center touchpad + cyan LED bar + twin thumbsticks
    addBox(pad, 0.058, 0.008, 0.036, 0, 0.033, -0.012, darkTrimMat);
    addBox(pad, 0.056, 0.005, 0.006, 0, 0.034, -0.032, glowCyanMat);
    const stickGeo = track(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10));
    const stickL = new THREE.Mesh(stickGeo, darkTrimMat);
    stickL.position.set(-0.026, 0.036, 0.016);
    const stickR = new THREE.Mesh(stickGeo, darkTrimMat);
    stickR.position.set(0.026, 0.036, 0.016);
    pad.add(stickL, stickR);
    aptGroup.add(pad);
  };
  // Gamepad 1 on TV Media Console + Gamepad 2 on Clear Glass Coffee Table
  addGamepad(1.42, TOP_FLOOR_Y + 0.44, -4.74, -1.22);
  addGamepad(tableX + 0.16, TOP_FLOOR_Y + 0.405, tableZ - 0.02, 0.48);

  // Illuminated Hollow Game Disc Cabinet (Шкафчик с дисками игр) right beside Media Console
  const discCabX = 1.54;
  const discCabZ = -3.52;
  addBox(aptGroup, 0.05, 1.46, 0.68, discCabX + 0.14, TOP_FLOOR_Y + 0.79, discCabZ, obsidianDoorMat); // Back panel
  addBox(aptGroup, 0.34, 0.06, 0.78, discCabX, TOP_FLOOR_Y + 0.03, discCabZ, snowWhiteLacquerMat); // Bottom plinth
  addBox(aptGroup, 0.34, 0.06, 0.78, discCabX, TOP_FLOOR_Y + 1.55, discCabZ, snowWhiteLacquerMat); // Top cornice
  addBox(aptGroup, 0.33, 1.46, 0.05, discCabX + 0.005, TOP_FLOOR_Y + 0.79, discCabZ - 0.365, snowWhiteLacquerMat); // North side
  addBox(aptGroup, 0.33, 1.46, 0.05, discCabX + 0.005, TOP_FLOOR_Y + 0.79, discCabZ + 0.365, snowWhiteLacquerMat); // South side
  // Subtle cyan top inner strip + glass door edge
  addBox(aptGroup, 0.03, 0.025, 0.66, discCabX - 0.13, TOP_FLOOR_Y + 1.5, discCabZ, glowCyanMat);
  const cabGlassDoor = addBox(
    aptGroup,
    0.02,
    1.44,
    0.68,
    discCabX - 0.18,
    TOP_FLOOR_Y + 0.79,
    discCabZ,
    architecturalGlassMat
  );
  cabGlassDoor.renderOrder = 3;
  // 4 illuminated glass shelves with 16 colorful labeled game cases
  const gameSpineColors = [
    0x38bdf8, 0xec4899, 0x22c55e, 0xf59e0b,
    0xa855f7, 0xef4444, 0x06b6d4, 0xf43f5e,
    0x3b82f6, 0xeab308, 0x10b981, 0xf97316,
    0x6366f1, 0x14b8a6, 0xe11d48, 0x8b5cf6,
  ];
  for (let sh = 0; sh < 4; sh++) {
    const sy = TOP_FLOOR_Y + 0.24 + sh * 0.34;
    addBox(aptGroup, 0.26, 0.018, 0.66, discCabX - 0.03, sy, discCabZ, clearTableGlassMat);
    for (let g = 0; g < 4; g++) {
      const col = gameSpineColors[(sh * 4 + g) % gameSpineColors.length];
      const gz = discCabZ - 0.22 + g * 0.115 + (sh % 2) * 0.02;
      addBox(
        aptGroup,
        0.16,
        0.22,
        0.024,
        discCabX - 0.05,
        sy + 0.12,
        gz,
        makeMat({ color: col, roughness: 0.32, metalness: 0.12 })
      );
      addBox(aptGroup, 0.01, 0.05, 0.022, discCabX - 0.135, sy + 0.2, gz, snowWhiteCeilingMat);
    }
  }
  const discCabLabel = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.56, 0.11)),
    track(
      new THREE.MeshBasicMaterial({
        map: makeTextCanvas(256, 56, (ctx) => {
          ctx.fillStyle = '#090d16';
          ctx.fillRect(0, 0, 256, 56);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.strokeRect(2, 2, 252, 52);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('CYBERCORE 5 · DISCS', 128, 34);
        }),
      })
    )
  );
  discCabLabel.position.set(discCabX - 0.175, TOP_FLOOR_Y + 1.64, discCabZ);
  discCabLabel.rotation.y = -Math.PI / 2;
  aptGroup.add(discCabLabel);

  const TV_CHANNEL_NAMES = [
    'Выключен',
    '1 · Miami Sunset Drive',
    '2 · Прогноз погоды',
    '3 · Ночное кино 4K',
    '4 · Luxury Synthwave FM',
    '5 · CyberCore 5 Ultra',
  ];
  let tvChannel = 0;
  let tvLastDrawTime = -1;

  const drawTvScreen = (tSec: number) => {
    if (!tvCtx) return;
    const w = 512;
    const h = 288;
    if (tvChannel === 0) {
      tvCtx.fillStyle = '#050811';
      tvCtx.fillRect(0, 0, w, h);
      tvCtx.strokeStyle = 'rgba(236,72,153,0.14)';
      tvCtx.lineWidth = 2;
      tvCtx.strokeRect(10, 10, w - 20, h - 20);
      tvCtx.fillStyle = 'rgba(226,232,240,0.34)';
      tvCtx.font = 'bold 18px sans-serif';
      tvCtx.textAlign = 'center';
      tvCtx.fillText('OLED SMART TV · [E] ВКЛЮЧИТЬ', w / 2, h / 2 + 6);
      tvTexture.needsUpdate = true;
      return;
    }
    if (tvChannel === 1) {
      const g = tvCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0f172a');
      g.addColorStop(0.55, '#3b0764');
      g.addColorStop(1, '#090d16');
      tvCtx.fillStyle = g;
      tvCtx.fillRect(0, 0, w, h);
      tvCtx.strokeStyle = '#38bdf8';
      tvCtx.lineWidth = 2;
      for (let i = -4; i <= 4; i++) {
        tvCtx.beginPath();
        tvCtx.moveTo(w / 2 + i * 12, 148);
        tvCtx.lineTo(w / 2 + i * 74, h);
        tvCtx.stroke();
      }
      const dashOffset = (tSec * 90) % 40;
      tvCtx.strokeStyle = '#ec4899';
      for (let y = 152 + dashOffset * 0.4; y < h; y += 26) {
        tvCtx.beginPath();
        tvCtx.moveTo(0, y);
        tvCtx.lineTo(w, y);
        tvCtx.stroke();
      }
      tvCtx.fillStyle = '#fef08a';
      tvCtx.beginPath();
      tvCtx.arc(w / 2, 134, 34, Math.PI, 0);
      tvCtx.fill();
      tvCtx.fillStyle = 'rgba(9,13,22,0.88)';
      tvCtx.fillRect(0, h - 42, w, 42);
      tvCtx.fillStyle = '#38bdf8';
      tvCtx.font = 'bold 18px sans-serif';
      tvCtx.textAlign = 'left';
      tvCtx.fillText('CH 01 · MIAMI OCEAN BOULEVARD 4K', 18, h - 15);
    } else if (tvChannel === 2) {
      const g = tvCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0c4a6e');
      g.addColorStop(1, '#082f49');
      tvCtx.fillStyle = g;
      tvCtx.fillRect(0, 0, w, h);
      tvCtx.fillStyle = '#fef08a';
      tvCtx.beginPath();
      tvCtx.arc(385, 138, 30, 0, Math.PI * 2);
      tvCtx.fill();
      tvCtx.fillStyle = '#f8fafc';
      tvCtx.font = 'bold 58px sans-serif';
      tvCtx.textAlign = 'left';
      tvCtx.fillText('+24°C', 36, 128);
      tvCtx.font = 'bold 22px sans-serif';
      tvCtx.fillStyle = '#7dd3fc';
      tvCtx.fillText('ПЕНТХАУС · НОЧНОЙ БРИЗ', 36, 170);
      tvCtx.fillStyle = '#e2e8f0';
      tvCtx.font = '18px sans-serif';
      tvCtx.fillText('Идеальная погода для вечернего круиза по городу', 36, 206);
    } else if (tvChannel === 3) {
      tvCtx.fillStyle = '#111827';
      tvCtx.fillRect(0, 0, w, h);
      tvCtx.fillStyle = '#030712';
      tvCtx.fillRect(0, 0, w, 34);
      tvCtx.fillRect(0, h - 34, w, 34);
      tvCtx.fillStyle = 'rgba(236,72,153,0.18)';
      tvCtx.beginPath();
      tvCtx.moveTo(90 + Math.sin(tSec * 1.4) * 35, 34);
      tvCtx.lineTo(256, h - 34);
      tvCtx.lineTo(310, h - 34);
      tvCtx.closePath();
      tvCtx.fill();
      tvCtx.fillStyle = '#1f2937';
      for (let b = 0; b < 9; b++) {
        const bh = 68 + ((b * 37) % 90);
        tvCtx.fillRect(20 + b * 54, h - 34 - bh, 42, bh);
      }
      tvCtx.fillStyle = '#f8fafc';
      tvCtx.font = 'bold 24px serif';
      tvCtx.textAlign = 'center';
      tvCtx.fillText('MIAMI NOIR · PREMIERE 4K', w / 2, 86);
    } else if (tvChannel === 4) {
      tvCtx.fillStyle = '#09090b';
      tvCtx.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) {
        const lvl = 0.25 + 0.65 * Math.abs(Math.sin(tSec * 4.4 + i * 0.65));
        const bh = lvl * 165;
        tvCtx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#ec4899';
        tvCtx.fillRect(24 + i * 19.5, 226 - bh, 14, bh);
      }
      tvCtx.fillStyle = '#f8fafc';
      tvCtx.font = 'bold 18px sans-serif';
      tvCtx.textAlign = 'left';
      tvCtx.fillText('LUXURY LOUNGE · BLUE-PINK EQUALIZER', 24, 38);
    } else {
      // Ch 5: CyberCore 5 Ultra Live Racing Feed
      const g = tvCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#020617');
      g.addColorStop(0.55, '#0f172a');
      g.addColorStop(1, '#1e1b4b');
      tvCtx.fillStyle = g;
      tvCtx.fillRect(0, 0, w, h);
      // Perspective neon racing track
      tvCtx.strokeStyle = '#38bdf8';
      tvCtx.lineWidth = 3;
      tvCtx.beginPath();
      tvCtx.moveTo(w / 2 - 28, 124);
      tvCtx.lineTo(44, h);
      tvCtx.moveTo(w / 2 + 28, 124);
      tvCtx.lineTo(w - 44, h);
      tvCtx.stroke();
      const stripeShift = (tSec * 140) % 36;
      tvCtx.strokeStyle = '#ec4899';
      tvCtx.lineWidth = 2;
      for (let sy = 132 + stripeShift * 0.35; sy < h; sy += 28) {
        const spread = ((sy - 124) / (h - 124)) * 210 + 18;
        tvCtx.beginPath();
        tvCtx.moveTo(w / 2 - spread, sy);
        tvCtx.lineTo(w / 2 + spread, sy);
        tvCtx.stroke();
      }
      // Player cyber superbike silhouette on screen
      const leanX = Math.sin(tSec * 2.2) * 32;
      tvCtx.fillStyle = '#f8fafc';
      tvCtx.fillRect(w / 2 + leanX - 18, h - 78, 36, 22);
      tvCtx.fillStyle = '#38bdf8';
      tvCtx.fillRect(w / 2 + leanX - 8, h - 68, 16, 10);
      // Console OS Top Banner & Telemetry
      tvCtx.fillStyle = 'rgba(9,13,22,0.86)';
      tvCtx.fillRect(0, 0, w, 46);
      tvCtx.fillStyle = '#38bdf8';
      tvCtx.font = 'bold 18px sans-serif';
      tvCtx.textAlign = 'left';
      tvCtx.fillText('CYBERCORE 5 ULTRA · NEON DRIFT', 18, 29);
      tvCtx.fillStyle = '#fef08a';
      tvCtx.textAlign = 'right';
      tvCtx.fillText(`${Math.round(240 + Math.sin(tSec * 3.1) * 42)} KM/H`, w - 18, 29);
    }
    tvTexture.needsUpdate = true;
  };
  drawTvScreen(0);

  // Wall Split Air Conditioner (Кондиционер) on East Wall (X = 1.63, Y = +2.55, Z = -7.6)
  addBox(aptGroup, 0.24, 0.3, 1.08, 1.59, TOP_FLOOR_Y + 2.58, -7.6, snowWhiteLacquerMat);
  const acDisplayTex = makeTextCanvas(128, 64, (ctx) => {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('21°C', 64, 43);
  });
  const acLedMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.14, 0.08)),
    track(new THREE.MeshBasicMaterial({ map: acDisplayTex }))
  );
  acLedMesh.position.set(1.465, TOP_FLOOR_Y + 2.58, -7.3);
  acLedMesh.rotation.y = -Math.PI / 2;
  aptGroup.add(acLedMesh);
  const acFlapPivot = new THREE.Group();
  acFlapPivot.position.set(1.47, TOP_FLOOR_Y + 2.44, -7.6);
  addBox(acFlapPivot, 0.04, 0.02, 0.96, 0, 0, 0, chromeMat);
  aptGroup.add(acFlapPivot);
  let acOn = true;

  // =========================================================================
  // LIVED-IN LUXURY KITCHEN (MICROWAVE, KNIVES, SPOONS, PLATES, FRIDGE FOOD)
  // =========================================================================
  addBox(aptGroup, 2.75, 0.9, 0.74, 3.55, TOP_FLOOR_Y + 0.45, -9.98, snowWhiteLacquerMat);
  addBox(aptGroup, 2.8, 0.05, 0.78, 3.55, TOP_FLOOR_Y + 0.92, -9.98, neroMarbleMat);
  addBox(aptGroup, 2.75, 1.4, 0.04, 3.55, TOP_FLOOR_Y + 1.62, -10.34, calacattaFloorMat); // Marble backsplash
  // Induction Cooktop
  addBox(aptGroup, 0.76, 0.03, 0.62, 2.9, TOP_FLOOR_Y + 0.955, -9.96, darkTrimMat);
  // Chrome Sink & Pull-Down Luxury Faucet
  addBox(aptGroup, 0.62, 0.03, 0.52, 4.35, TOP_FLOOR_Y + 0.955, -9.96, chromeMat);
  addBox(aptGroup, 0.04, 0.28, 0.04, 4.35, TOP_FLOOR_Y + 1.1, -10.18, chromeMat);
  // Upper Snow-White Handleless Cabinets
  addBox(aptGroup, 2.65, 0.76, 0.42, 3.55, TOP_FLOOR_Y + 2.28, -10.14, snowWhiteLacquerMat);

  // Built-in Luxury Microwave (Микроволновка) at X = 2.38, Z = -9.98
  addBox(aptGroup, 0.54, 0.34, 0.38, 2.38, TOP_FLOOR_Y + 1.12, -9.98, darkTrimMat);
  addBox(aptGroup, 0.36, 0.24, 0.02, 2.33, TOP_FLOOR_Y + 1.12, -9.785, architecturalGlassMat);
  addBox(aptGroup, 0.1, 0.22, 0.02, 2.57, TOP_FLOOR_Y + 1.12, -9.785, glowCyanMat);
  const microwaveBowl = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.06, 0.06, 12)),
    snowWhiteLacquerMat
  );
  microwaveBowl.position.set(2.33, TOP_FLOOR_Y + 1.05, -9.94);
  aptGroup.add(microwaveBowl);
  let microwaveTimer = 0;

  // Knife Block w/ 5 Steel Knives + Spoons/Forks Holder + Stacked White Plates + Wine Glasses
  addBox(aptGroup, 0.16, 0.18, 0.16, 3.45, TOP_FLOOR_Y + 1.03, -9.95, darkTrimMat); // Knife block
  for (let kn = 0; kn < 5; kn++) {
    addBox(aptGroup, 0.015, 0.1, 0.028, 3.4 + kn * 0.024, TOP_FLOOR_Y + 1.15, -9.95, chromeMat);
  }
  const cutleryCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.05, 0.14, 12)), chromeMat);
  cutleryCup.position.set(3.72, TOP_FLOOR_Y + 1.01, -9.92);
  aptGroup.add(cutleryCup);
  for (let sp = 0; sp < 4; sp++) {
    addBox(aptGroup, 0.012, 0.14, 0.02, 3.7 + (sp - 1.5) * 0.018, TOP_FLOOR_Y + 1.11, -9.92, chromeMat);
  }
  // Stacked ceramic plates & espresso machine on counter
  for (let pl = 0; pl < 4; pl++) {
    const plate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.11, 0.02, 16)), snowWhiteCeilingMat);
    plate.position.set(3.96, TOP_FLOOR_Y + 0.96 + pl * 0.022, -9.85);
    aptGroup.add(plate);
  }

  // Designer Black-Glass Dining Table & 2 Chairs + Plates + Cutlery + Wine Glasses (4.65, -5.65)
  addBox(aptGroup, 1.24, 0.04, 0.86, 4.65, TOP_FLOOR_Y + 0.76, -5.65, neroMarbleMat);
  addBox(aptGroup, 0.42, 0.74, 0.36, 4.65, TOP_FLOOR_Y + 0.37, -5.65, chromeMat);
  for (const cz of [-6.38, -4.92]) {
    addBox(aptGroup, 0.44, 0.08, 0.42, 4.65, TOP_FLOOR_Y + 0.45, cz, italianWhiteLeatherMat);
    addBox(aptGroup, 0.42, 0.44, 0.07, 4.65, TOP_FLOOR_Y + 0.7, cz + (cz < -5.65 ? -0.18 : 0.18), italianWhiteLeatherMat);
    addBox(aptGroup, 0.06, 0.42, 0.06, 4.65, TOP_FLOOR_Y + 0.21, cz, chromeMat);
  }
  // Table setting: 2 white plates, forks/knives/spoons & wine glasses
  for (const pz of [-5.88, -5.42]) {
    const tPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.11, 0.02, 16)), snowWhiteCeilingMat);
    tPlate.position.set(4.65, TOP_FLOOR_Y + 0.79, pz);
    addBox(aptGroup, 0.14, 0.01, 0.02, 4.44, TOP_FLOOR_Y + 0.79, pz, chromeMat); // Spoon/fork
    addBox(aptGroup, 0.14, 0.01, 0.02, 4.86, TOP_FLOOR_Y + 0.79, pz, chromeMat); // Knife
    const glassCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.025, 0.13, 12)), clearTableGlassMat);
    glassCup.position.set(4.84, TOP_FLOOR_Y + 0.86, pz + 0.1);
    glassCup.renderOrder = 3;
    aptGroup.add(tPlate, glassCup);
  }

  // Luxury Brushed Steel & Obsidian Fridge (X=5.82, Z=-9.55) packed with gourmet food!
  const fridgeX = 5.82;
  const fridgeZ = -9.55;
  addBox(aptGroup, 0.1, 2.04, 0.88, fridgeX + 0.38, TOP_FLOOR_Y + 1.02, fridgeZ, obsidianDoorMat);
  addBox(aptGroup, 0.78, 2.04, 0.08, fridgeX, TOP_FLOOR_Y + 1.02, fridgeZ - 0.4, obsidianDoorMat);
  addBox(aptGroup, 0.78, 2.04, 0.08, fridgeX, TOP_FLOOR_Y + 1.02, fridgeZ + 0.4, obsidianDoorMat);
  addBox(aptGroup, 0.78, 0.14, 0.88, fridgeX, TOP_FLOOR_Y + 1.97, fridgeZ, obsidianDoorMat);
  addBox(aptGroup, 0.78, 0.14, 0.88, fridgeX, TOP_FLOOR_Y + 0.07, fridgeZ, obsidianDoorMat);
  addBox(aptGroup, 0.62, 1.8, 0.72, fridgeX + 0.06, TOP_FLOOR_Y + 1.02, fridgeZ, makeMat({ color: 0xe0f2fe, emissive: new THREE.Color(0xbae6fd), emissiveIntensity: 0.32 }));
  for (const sy of [0.58, 1.02, 1.46]) {
    addBox(aptGroup, 0.56, 0.03, 0.68, fridgeX + 0.02, TOP_FLOOR_Y + sy, fridgeZ, clearTableGlassMat);
  }
  // Diverse Gourmet Fridge Food (Milk, Orange Juice, Sushi Bento, Steak Pack, Pizza, Burger, Berries, Cake)
  addBox(aptGroup, 0.11, 0.24, 0.11, fridgeX - 0.06, TOP_FLOOR_Y + 1.6, fridgeZ - 0.2, snowWhiteCeilingMat); // Milk
  addBox(aptGroup, 0.11, 0.24, 0.11, fridgeX - 0.06, TOP_FLOOR_Y + 1.6, fridgeZ - 0.04, makeMat({ color: 0xf97316 })); // OJ
  addBox(aptGroup, 0.22, 0.1, 0.2, fridgeX + 0.04, TOP_FLOOR_Y + 1.53, fridgeZ + 0.16, makeMat({ color: 0xf472b6 })); // Strawberry Cake box
  // Shelf 2: Sushi Bento + Steak Box + Pizza Box
  addBox(aptGroup, 0.24, 0.05, 0.2, fridgeX - 0.04, TOP_FLOOR_Y + 1.06, fridgeZ - 0.2, makeMat({ color: 0x111827 }));
  for (let su = 0; su < 4; su++) {
    addBox(aptGroup, 0.04, 0.03, 0.04, fridgeX - 0.09 + su * 0.04, TOP_FLOOR_Y + 1.1, fridgeZ - 0.2, makeMat({ color: su % 2 === 0 ? 0xf97316 : 0xfef3c7 }));
  }
  addBox(aptGroup, 0.26, 0.06, 0.22, fridgeX + 0.04, TOP_FLOOR_Y + 1.07, fridgeZ + 0.12, makeMat({ color: 0xdc2626 })); // Pizza
  addBox(aptGroup, 0.18, 0.05, 0.14, fridgeX - 0.08, TOP_FLOOR_Y + 1.07, fridgeZ + 0.16, makeMat({ color: 0x991b1b })); // Marble Steak tray
  // Shelf 3: Burger Box + Berries + Green/Red Apples
  addBox(aptGroup, 0.16, 0.1, 0.16, fridgeX - 0.02, TOP_FLOOR_Y + 0.65, fridgeZ + 0.14, makeMat({ color: 0xd97706 })); // Burger
  for (let a = 0; a < 3; a++) {
    const apple = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.058, 10, 8)),
      makeMat({ color: a === 1 ? 0x22c55e : a === 2 ? 0x7e22ce : 0xef4444 })
    );
    apple.position.set(fridgeX - 0.08, TOP_FLOOR_Y + 0.65, fridgeZ - 0.2 + a * 0.13);
    aptGroup.add(apple);
  }
  const fridgeDoorHinge = new THREE.Group();
  fridgeDoorHinge.position.set(fridgeX - 0.39, TOP_FLOOR_Y, fridgeZ - 0.42);
  addBox(fridgeDoorHinge, 0.06, 2.0, 0.86, 0, 1.02, 0.43, chromeMat);
  addBox(fridgeDoorHinge, 0.04, 1.05, 0.04, -0.04, 1.1, 0.76, darkTrimMat);
  aptGroup.add(fridgeDoorHinge);
  let fridgeOpen = false;
  let fridgeFrac = 0;
  const FRIDGE_FOOD_MESSAGES = [
    'Свежий суши-сет с лососем из холодильника (+15 HP)',
    'Мраморный стейк и свежевыжатый апельсиновый сок (+15 HP)',
    'Клубничный десерт и спелые ягоды (+15 HP)',
    'Горячий бургер и ломтик пиццы (+15 HP)',
  ];
  let fridgeSnackIdx = 0;

  // =========================================================================
  // SPA BATHROOM (GLASS SHOWER, HALO MIRROR, SOAP, BRUSHES, TOWELS, PERFUME)
  // =========================================================================
  // Smart Minimalist Toilet (5.75, 1.35)
  addBox(aptGroup, 0.48, 0.42, 0.44, 5.75, TOP_FLOOR_Y + 0.21, 1.35, snowWhiteCeilingMat);
  addBox(aptGroup, 0.22, 0.48, 0.44, 6.1, TOP_FLOOR_Y + 0.64, 1.35, snowWhiteCeilingMat);
  // Floating Snow-White Vanity + Vessel Sink + Backlit Round Mirror + Soap & Toothbrushes + Perfumes
  addBox(aptGroup, 0.56, 0.42, 1.05, 5.95, TOP_FLOOR_Y + 0.58, -0.45, snowWhiteLacquerMat);
  addBox(aptGroup, 0.42, 0.14, 0.54, 5.92, TOP_FLOOR_Y + 0.86, -0.45, snowWhiteCeilingMat);
  addBox(aptGroup, 0.05, 0.22, 0.05, 6.16, TOP_FLOOR_Y + 0.94, -0.45, chromeMat);
  addBox(aptGroup, 0.16, 0.04, 0.04, 6.08, TOP_FLOOR_Y + 1.04, -0.45, chromeMat);
  // Soap dispenser, toothbrush cup w/ 2 toothbrushes, toothpaste, dental floss, razor, shaving foam & bathroom perfume
  const soapDispenser = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.04, 0.13, 12)), chromeMat);
  soapDispenser.position.set(5.86, TOP_FLOOR_Y + 0.855, -0.84);
  const brushCup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.034, 0.095, 12)), snowWhiteCeilingMat);
  brushCup.position.set(5.84, TOP_FLOOR_Y + 0.838, -0.09);
  const bathPerfume = new THREE.Mesh(track(new THREE.BoxGeometry(0.065, 0.105, 0.065)), brushedGoldMat);
  bathPerfume.position.set(6.02, TOP_FLOOR_Y + 0.845, -0.04);
  aptGroup.add(soapDispenser, brushCup, bathPerfume);

  // Two Angled Toothbrushes inside Ceramic Cup (`зубная щётка`)
  const tbColors = [0x0ea5e9, 0xf43f5e];
  for (let bIdx = 0; bIdx < 2; bIdx++) {
    const tb = new THREE.Group();
    tb.position.set(5.83 + bIdx * 0.018, TOP_FLOOR_Y + 0.905, -0.105 + bIdx * 0.026);
    tb.rotation.z = (bIdx === 0 ? 0.18 : -0.16);
    tb.rotation.x = (bIdx === 0 ? -0.12 : 0.14);
    addBox(tb, 0.01, 0.135, 0.012, 0, 0, 0, makeMat({ color: tbColors[bIdx], roughness: 0.3 }));
    addBox(tb, 0.014, 0.026, 0.01, 0.008, 0.055, 0, snowWhiteCeilingMat); // Bristles
    aptGroup.add(tb);
  }
  // Ceramic Toiletries Tray (Toothpaste Tube + Dental Floss + Shaving Foam + Safety Razor)
  addBox(aptGroup, 0.24, 0.016, 0.34, 5.9, TOP_FLOOR_Y + 0.798, -0.78, darkTrimMat);
  // Toothpaste tube (`зубная паста`)
  const tpBody = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.006, 0.125, 10)), snowWhiteCeilingMat);
  tpBody.rotation.z = Math.PI * 0.5;
  tpBody.rotation.y = 0.28;
  tpBody.position.set(5.91, TOP_FLOOR_Y + 0.822, -0.68);
  const tpStripe = addBox(aptGroup, 0.075, 0.018, 0.022, 5.9, TOP_FLOOR_Y + 0.822, -0.68, makeMat({ color: 0x0284c7 }));
  tpStripe.rotation.y = 0.28;
  // Dental Floss Case (`зубная нить`)
  addBox(aptGroup, 0.044, 0.022, 0.048, 5.83, TOP_FLOOR_Y + 0.818, -0.64, makeMat({ color: 0x38bdf8, roughness: 0.25 }));
  addBox(aptGroup, 0.036, 0.006, 0.038, 5.83, TOP_FLOOR_Y + 0.831, -0.64, snowWhiteCeilingMat);
  // Shaving Foam Aerosol Can (`пена для бритвы`)
  const foamCan = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.155, 14)), snowWhiteLacquerMat);
  foamCan.position.set(5.96, TOP_FLOOR_Y + 0.882, -0.92);
  const foamStripe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.027, 0.027, 0.048, 14)), makeMat({ color: 0x1d4ed8, roughness: 0.35 }));
  foamStripe.position.set(5.96, TOP_FLOOR_Y + 0.87, -0.92);
  const foamNozzle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.024, 0.03, 12)), chromeMat);
  foamNozzle.position.set(5.96, TOP_FLOOR_Y + 0.972, -0.92);
  aptGroup.add(tpBody, foamCan, foamStripe, foamNozzle);
  // Men's Chrome & Obsidian Safety Razor (`бритва`) resting on tray
  const razorGrp = new THREE.Group();
  razorGrp.position.set(5.85, TOP_FLOOR_Y + 0.818, -0.9);
  razorGrp.rotation.y = 0.55;
  addBox(razorGrp, 0.012, 0.012, 0.105, 0, 0, 0, chromeMat);
  addBox(razorGrp, 0.042, 0.016, 0.018, 0, 0.004, 0.056, darkTrimMat);
  addBox(razorGrp, 0.038, 0.005, 0.006, 0, 0.006, 0.064, chromeMat);
  aptGroup.add(razorGrp);

  // Backlit Round Halo Mirror
  const haloRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.025, 10, 26)), daylightPanelMat);
  haloRing.rotation.y = Math.PI / 2;
  haloRing.position.set(6.27, TOP_FLOOR_Y + 1.56, -0.45);
  const bathMirror = new THREE.Mesh(track(new THREE.CylinderGeometry(0.44, 0.44, 0.03, 24)), mirrorGlassMat);
  bathMirror.rotation.z = Math.PI / 2;
  bathMirror.position.set(6.28, TOP_FLOOR_Y + 1.56, -0.45);
  aptGroup.add(haloRing, bathMirror);
  const sinkWaterMesh = addBox(aptGroup, 0.025, 0.22, 0.025, 6.0, TOP_FLOOR_Y + 0.92, -0.45, waterMat);
  sinkWaterMesh.visible = false;
  let tapRunning = false;

  // Frameless Glass Walk-In Rain Shower & Spa Tub (X: [3.8..6.2], Z: [-2.72])
  addBox(aptGroup, 2.25, 0.54, 0.9, 5.05, TOP_FLOOR_Y + 0.27, -2.72, snowWhiteLacquerMat);
  addBox(aptGroup, 1.98, 0.08, 0.7, 5.05, TOP_FLOOR_Y + 0.45, -2.72, makeMat({ color: 0xbae6fd }));
  const showerScreen = addBox(aptGroup, 1.35, 1.95, 0.03, 5.3, TOP_FLOOR_Y + 1.48, -2.26, architecturalGlassMat);
  showerScreen.renderOrder = 2;
  addBox(aptGroup, 0.05, 1.6, 0.05, 6.18, TOP_FLOOR_Y + 1.28, -2.72, chromeMat);
  addBox(aptGroup, 0.28, 0.04, 0.22, 6.02, TOP_FLOOR_Y + 2.08, -2.72, chromeMat);

  // Chrome Shower Wall Caddy with Shampoos (`шампуни`) & Shower Gels (`гели для душа`)
  addBox(aptGroup, 0.14, 0.02, 0.46, 6.16, TOP_FLOOR_Y + 1.22, -2.52, chromeMat);
  addBox(aptGroup, 0.015, 0.05, 0.46, 6.09, TOP_FLOOR_Y + 1.25, -2.52, chromeMat); // Guard rail
  const bathBottleSpecs: Array<{ z: number; h: number; r: number; col: number; capCol: number }> = [
    { z: -2.68, h: 0.17, r: 0.028, col: 0x0284c7, capCol: 0xf8fafc }, // Shampoo Blue
    { z: -2.6, h: 0.19, r: 0.03, col: 0x0f172a, capCol: 0xd4af37 }, // Black Keratin Shampoo
    { z: -2.5, h: 0.165, r: 0.028, col: 0x10b981, capCol: 0x0f172a }, // Mint Shower Gel
    { z: -2.41, h: 0.155, r: 0.026, col: 0xe11d48, capCol: 0xf8fafc }, // Berry Shower Gel
  ];
  for (const bb of bathBottleSpecs) {
    const bBody = new THREE.Mesh(
      track(new THREE.CylinderGeometry(bb.r, bb.r * 0.92, bb.h, 12)),
      makePhysMat({ color: bb.col, roughness: 0.24, clearcoat: 0.6 })
    );
    bBody.position.set(6.16, TOP_FLOOR_Y + 1.23 + bb.h * 0.5, bb.z);
    const bCap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(bb.r * 0.45, bb.r * 0.55, 0.03, 10)),
      makeMat({ color: bb.capCol, roughness: 0.3 })
    );
    bCap.position.set(6.16, TOP_FLOOR_Y + 1.245 + bb.h, bb.z);
    aptGroup.add(bBody, bCap);
  }
  const showerWaterGroup = new THREE.Group();
  for (let w = 0; w < 6; w++) {
    const drop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 1.45, 6)), waterMat);
    drop.position.set(5.96 - (w % 3) * 0.08, TOP_FLOOR_Y + 1.28, -2.82 + Math.floor(w / 3) * 0.18);
    showerWaterGroup.add(drop);
  }
  showerWaterGroup.visible = false;
  aptGroup.add(showerWaterGroup);
  let showerRunning = false;

  // Heated Chrome Towel Rail + Crisp White & Slate Towels + Rolled Spa Towels Stack (`полотенца`)
  addBox(aptGroup, 0.92, 0.04, 0.08, 3.65, TOP_FLOOR_Y + 1.38, -3.22, chromeMat);
  addBox(aptGroup, 0.34, 0.56, 0.06, 3.42, TOP_FLOOR_Y + 1.12, -3.18, snowWhiteCeilingMat);
  addBox(aptGroup, 0.34, 0.56, 0.06, 3.88, TOP_FLOOR_Y + 1.12, -3.18, makeMat({ color: 0x334155, roughness: 0.9 }));
  // Hand towel on chrome ring beside vanity sink
  const ringTowelHolder = new THREE.Mesh(track(new THREE.TorusGeometry(0.075, 0.008, 6, 16)), chromeMat);
  ringTowelHolder.position.set(5.84, TOP_FLOOR_Y + 0.72, 0.14);
  aptGroup.add(ringTowelHolder);
  addBox(aptGroup, 0.04, 0.34, 0.18, 5.8, TOP_FLOOR_Y + 0.54, 0.14, snowWhiteCeilingMat);
  // 3 Rolled spa towels stacked neatly on tub corner
  for (let rt = 0; rt < 3; rt++) {
    const roll = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 12)),
      rt === 1 ? makeMat({ color: 0x475569, roughness: 0.9 }) : snowWhiteCeilingMat
    );
    roll.rotation.z = Math.PI * 0.5;
    roll.position.set(4.18, TOP_FLOOR_Y + 0.59 + (rt === 2 ? 0.095 : 0), rt === 2 ? -2.42 : -2.35 - rt * 0.13);
    aptGroup.add(roll);
  }

  // Sleek White & Black Front-Load Washer (5.92, -1.65)
  addBox(aptGroup, 0.66, 0.88, 0.64, 5.92, TOP_FLOOR_Y + 0.44, -1.65, snowWhiteLacquerMat);
  const washerDrumPivot = new THREE.Group();
  washerDrumPivot.position.set(5.58, TOP_FLOOR_Y + 0.46, -1.65);
  const drumRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.2, 0.03, 10, 20)), chromeMat);
  drumRing.rotation.y = Math.PI / 2;
  const drumGlass = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16)), darkTrimMat);
  drumGlass.rotation.z = Math.PI / 2;
  const drumShirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.16, 0.12)), makeMat({ color: 0xf8fafc }));
  drumShirt.position.set(-0.02, 0.06, 0.04);
  washerDrumPivot.add(drumRing, drumGlass, drumShirt);
  aptGroup.add(washerDrumPivot);
  let washerRunning = false;

  // Smart Home Lighting Flags
  let daylightOn = true;
  let neonGarlandOn = true;

  const syncLightingState = () => {
    aptLivingDayLight.intensity = daylightOn ? 3.6 : 0.0;
    aptBedroomDayLight.intensity = daylightOn ? 2.5 : 0.0;
    aptDressingDayLight.intensity = daylightOn ? 2.6 : 0.0;
    aptKitchenDayLight.intensity = daylightOn ? 2.6 : 0.0;
    aptBathDayLight.intensity = daylightOn ? 2.4 : 0.0;
    if (daylightOn) {
      interiorHemi.color.setHex(0xf8fafc);
      interiorHemi.groundColor.setHex(0xcbd5e1);
      interiorHemi.intensity = 1.05;
    } else {
      interiorHemi.color.setHex(0x3b4d7a);
      interiorHemi.groundColor.setHex(0x0b1020);
      interiorHemi.intensity = 0.14;
    }
    for (let i = 0; i < stairwellLights.length; i++) {
      stairwellLights[i].intensity = daylightOn ? 2.3 : 0.3;
    }
    daylightPanelMat.color.setHex(daylightOn ? 0xf4f9ff : 0x0f172a);
    glowWarmMat.color.setHex(daylightOn ? 0xfef3c7 : 0x161420);
    for (const f of daylightFixtures) f.visible = daylightOn;
    neonGarlandGroup.visible = neonGarlandOn;
    neonGarlandLightA.intensity = neonGarlandOn ? (daylightOn ? 1.55 : 2.2) : 0;
    neonGarlandLightB.intensity = neonGarlandOn ? (daylightOn ? 1.45 : 2.0) : 0;
    plasmaGlowLight.intensity = daylightOn ? 1.1 : 1.75;
  };

  // =========================================================================
  // 5. COLLISION BOXES + FLOOR-Y + CAMERA CLAMP + INTERACTIONS
  // =========================================================================
  const staticBoxes: BoxCollider2D[] = [
    // Pod walls (X [-5.4..5.5], Z [2.1..12.3])
    { minX: -5.6, maxX: -5.25, minZ: 2.0, maxZ: 12.4, minY: 0, maxY: 13.0 },
    { minX: 5.35, maxX: 5.7, minZ: 2.0, maxZ: 12.4, minY: 0, maxY: 13.0 },
    { minX: -5.6, maxX: 5.7, minZ: 12.18, maxZ: 12.5, minY: 0, maxY: 13.0 },
    // North wall of lobby/stairwell (Floors 1..3 solid; Floor 4 open doorway [-0.48..0.48])
    { minX: -5.6, maxX: 5.7, minZ: 1.96, maxZ: 2.24, minY: 0, maxY: 9.1 },
    { minX: -5.6, maxX: -0.48, minZ: 1.96, maxZ: 2.24, minY: 9.1, maxY: 13.0 },
    { minX: 0.48, maxX: 5.7, minZ: 1.96, maxZ: 2.24, minY: 9.1, maxY: 13.0 },
    // Elevator shaft walls
    { minX: -5.1, maxX: -2.6, minZ: 4.8, maxZ: 5.0, minY: 0, maxY: 13.0 },
    { minX: -5.1, maxX: -2.6, minZ: 7.0, maxZ: 7.2, minY: 0, maxY: 13.0 },
    { minX: -5.15, maxX: -4.92, minZ: 4.8, maxZ: 7.2, minY: 0, maxY: 13.0 },
    // Lobby Floor 1 Concierge Desk, Lounge Sofa & Entrance Planters
    { minX: -1.45, maxX: 1.45, minZ: 2.38, maxZ: 3.32, minY: 0, maxY: 1.8 },
    { minX: 4.1, maxX: 5.25, minZ: 9.5, maxZ: 11.7, minY: 0, maxY: 1.5 },
    { minX: -2.05, maxX: -1.45, minZ: 11.15, maxZ: 11.75, minY: 0, maxY: 1.8 },
    { minX: 1.45, maxX: 2.05, minZ: 11.15, maxZ: 11.75, minY: 0, maxY: 1.8 },
    // Penthouse outer walls (Y >= 9.1)
    { minX: -6.55, maxX: -6.28, minZ: -10.6, maxZ: 2.1, minY: 9.1, maxY: 13.0 },
    { minX: 6.32, maxX: 6.6, minZ: -10.6, maxZ: 2.1, minY: 9.1, maxY: 13.0 },
    { minX: -6.55, maxX: 6.6, minZ: -10.65, maxZ: -10.35, minY: 9.1, maxY: 13.0 },
    // Kitchen / Bathroom divider wall
    { minX: 1.8, maxX: 6.45, minZ: -3.52, maxZ: -3.28, minY: 9.1, maxY: 13.0 },
    // Living-to-Kitchen/Bath wall segments leaving doorway gaps
    { minX: 1.68, maxX: 1.92, minZ: -10.5, maxZ: -6.6, minY: 9.1, maxY: 13.0 },
    { minX: 1.68, maxX: 1.92, minZ: -4.8, maxZ: -1.9, minY: 9.1, maxY: 13.0 },
    { minX: 1.68, maxX: 1.92, minZ: -0.2, maxZ: 2.1, minY: 9.1, maxY: 13.0 },
    // Separate Dressing Room partition walls
    { minX: -3.72, maxX: -3.56, minZ: -2.1, maxZ: 2.0, minY: 9.1, maxY: 13.0 },
    { minX: -6.35, maxX: -4.75, minZ: -4.48, maxZ: -4.32, minY: 9.1, maxY: 13.0 },
    // Dressing room wardrobe / mirror vanity along West wall
    { minX: -6.35, maxX: -5.62, minZ: -4.15, maxZ: 1.58, minY: 9.1, maxY: 12.2 },
    // Hotel Bed + Nightstand + Large Lounge Planter
    { minX: -6.28, maxX: -4.02, minZ: -10.05, maxZ: -8.15, minY: 9.1, maxY: 11.2 },
    { minX: -6.28, maxX: -5.58, minZ: -7.65, maxZ: -6.95, minY: 9.1, maxY: 10.6 },
    { minX: -4.12, maxX: -3.45, minZ: -6.9, maxZ: -6.2, minY: 9.1, maxY: 11.4 },
    // Living Room Rounded Sofa, 2 Recliners, Clear Glass Coffee Table, TV Console
    { minX: -2.8, maxX: -1.86, minZ: -6.42, maxZ: -3.98, minY: 9.1, maxY: 10.8 },
    { minX: -1.16, maxX: -0.2, minZ: -7.72, maxZ: -6.78, minY: 9.1, maxY: 10.8 },
    { minX: -1.16, maxX: -0.2, minZ: -3.62, maxZ: -2.68, minY: 9.1, maxY: 10.8 },
    { minX: -0.82, maxX: 0.12, minZ: -5.92, maxZ: -4.48, minY: 9.1, maxY: 10.2 },
    { minX: 1.24, maxX: 1.72, minZ: -6.28, maxZ: -4.12, minY: 9.1, maxY: 10.3 },
    // Gaming Desk + Gaming Chair
    { minX: -0.05, maxX: 1.65, minZ: -10.28, maxZ: -9.4, minY: 9.1, maxY: 11.2 },
    { minX: 0.36, maxX: 1.04, minZ: -9.32, maxZ: -8.68, minY: 9.1, maxY: 10.9 },
    // Kitchen Counter, Fridge, Dining Table
    { minX: 2.15, maxX: 4.95, minZ: -10.38, maxZ: -9.58, minY: 9.1, maxY: 11.2 },
    { minX: 5.4, maxX: 6.24, minZ: -10.0, maxZ: -9.12, minY: 9.1, maxY: 11.8 },
    { minX: 4.02, maxX: 5.28, minZ: -6.08, maxZ: -5.22, minY: 9.1, maxY: 11.0 },
    // Bathroom Shower, Vanity/Washer, Toilet
    { minX: 3.92, maxX: 6.2, minZ: -3.18, maxZ: -2.24, minY: 9.1, maxY: 11.4 },
    { minX: 5.56, maxX: 6.28, minZ: -2.0, maxZ: 0.08, minY: 9.1, maxY: 11.2 },
    { minX: 5.5, maxX: 6.24, minZ: 1.1, maxZ: 1.6, minY: 9.1, maxY: 11.0 },
    // Stairwell void guardrails on upper landings (leave Z=8.38 stairs open on Floors 2..3!)
    { minX: 1.52, maxX: 1.72, minZ: 2.1, maxZ: 8.42, minY: 2.9, maxY: 13.0 },
    { minX: 1.52, maxX: 3.5, minZ: 8.28, maxZ: 8.48, minY: 9.2, maxY: 13.0 },
    { minX: 3.42, maxX: 3.58, minZ: 3.8, maxZ: 8.4, minY: 0, maxY: 9.5 },
  ];

  const isPlayerInsideCabXZ = (x: number, z: number): boolean =>
    x >= -4.9 && x <= -2.74 && z >= 5.02 && z <= 6.98;

  const getFloorY = (x: number, z: number, currentY: number): number => {
    if (z <= 2.08) return TOP_FLOOR_Y;
    if (isPlayerInsideCabXZ(x, z)) return elevatorState.cabY;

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
      const nearestFloor =
        THREE.MathUtils.clamp(Math.round(currentY / FLOOR_HEIGHT), 0, FLOOR_COUNT - 1) *
        FLOOR_HEIGHT;
      if (z > 8.15 && Math.abs(nearestFloor - currentY) < bestDiff) {
        return nearestFloor;
      }
      return bestY;
    }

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

    if (!aptDoorOpen && aptDoorFrac < 0.55 && currentY >= 8.5) {
      if (Math.abs(x) < 0.65 && z > 1.85 && z < 2.38) {
        z = z >= 2.1 ? Math.max(z, 2.38) : Math.min(z, 1.85);
      }
    }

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

  const clampCameraPosition = (
    playerX: number,
    playerY: number,
    playerZ: number,
    camX: number,
    camY: number,
    camZ: number
  ): { x: number; y: number; z: number } => {
    const insideCab = isPlayerInsideCabXZ(playerX, playerZ);
    const inApartment = playerZ <= 2.08 && playerY >= 8.8;
    const onStairs =
      !inApartment &&
      !insideCab &&
      playerX >= 1.62 &&
      playerX <= 5.45 &&
      playerZ >= 2.05 &&
      playerZ <= 8.4;

    const floorIdx = THREE.MathUtils.clamp(
      Math.round(playerY / FLOOR_HEIGHT),
      0,
      FLOOR_COUNT - 1
    );

    let minY = 0.35;
    let maxY = 12.76;
    if (insideCab) {
      minY = elevatorState.cabY + 0.35;
      maxY = elevatorState.cabY + 2.16;
    } else if (inApartment) {
      minY = TOP_FLOOR_Y + 0.35;
      maxY = TOP_FLOOR_Y + 2.88;
    } else if (!onStairs) {
      minY = floorIdx * FLOOR_HEIGHT + 0.35;
      maxY = floorIdx < FLOOR_COUNT - 1 ? (floorIdx + 1) * FLOOR_HEIGHT - 0.3 : 12.74;
    } else {
      minY = Math.max(0.35, playerY + 0.3);
      maxY = 12.74;
    }

    const pivotX = playerX;
    const pivotY = THREE.MathUtils.clamp(playerY + 1.48, minY, maxY);
    const pivotZ = playerZ;
    const targetY = THREE.MathUtils.clamp(camY, minY, maxY);

    const curFloorIdx = floorIdx + 1;
    const cabAtThisFloor =
      !elevatorState.isMoving &&
      elevatorState.currentFloor === curFloorIdx &&
      elevatorState.doorOpenFrac > 0.6;

    const isPointBlocked = (px: number, py: number, pz: number): boolean => {
      if (insideCab) {
        if (px < -4.74 || px > -2.88 || pz < 5.18 || pz > 6.82) return true;
        if (!cabAtThisFloor && px > -2.86) return true;
      }
      if (pz <= 2.1) {
        if (py < 8.9) return true;
        if (px < -6.16 || px > 6.22 || pz < -10.26) return true;
      } else {
        if (px < -5.18 || px > 5.26 || pz > 12.06) return true;
      }
      if (!aptDoorOpen && aptDoorFrac < 0.55 && py >= 8.8) {
        if (Math.abs(px) < 0.72 && pz >= 1.88 && pz <= 2.34) return true;
      }
      if (!cabAtThisFloor && pz >= 4.78 && pz <= 7.22 && px < -2.42) return true;

      const pad = 0.2;
      for (let i = 0; i < staticBoxes.length; i++) {
        const b = staticBoxes[i];
        if (b.maxY - b.minY < 2.1) continue;
        if (py < b.minY || py > b.maxY) continue;
        if (
          px >= b.minX - pad &&
          px <= b.maxX + pad &&
          pz >= b.minZ - pad &&
          pz <= b.maxZ + pad
        ) {
          return true;
        }
      }
      return false;
    };

    const steps = 20;
    let safeX = pivotX;
    let safeY = pivotY;
    let safeZ = pivotZ;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = THREE.MathUtils.lerp(pivotX, camX, t);
      const sy = THREE.MathUtils.lerp(pivotY, targetY, t);
      const sz = THREE.MathUtils.lerp(pivotZ, camZ, t);
      if (isPointBlocked(sx, sy, sz)) break;
      safeX = sx;
      safeY = sy;
      safeZ = sz;
    }
    return { x: safeX, y: safeY, z: safeZ };
  };

  const getSeatPose = (seatId: ApartmentSeatId): ApartmentSeatPose | null => {
    if (seatId === 'pc_chair') {
      return {
        seatId: 'pc_chair',
        label: 'Игровое кресло у ПК',
        seatX: chairX,
        seatY: TOP_FLOOR_Y + 0.02,
        seatZ: chairZ - 0.02,
        seatYaw: 0,
        standX: 0.28,
        standZ: -8.25,
        recline01: 0.06,
        onDesk: true,
        isRecliner: false,
        isOpen: false,
      };
    }
    if (seatId === 'sofa') {
      return {
        seatId: 'sofa',
        label: 'Итальянский кожаный диван',
        seatX: -2.2,
        seatY: TOP_FLOOR_Y,
        seatZ: -5.2,
        seatYaw: -Math.PI / 2,
        standX: -1.52,
        standZ: -5.2,
        recline01: 0.14,
        onDesk: false,
        isRecliner: false,
        isOpen: false,
      };
    }
    if (seatId === 'recliner1') {
      return {
        seatId: 'recliner1',
        label: 'Кожаное кресло-реклайнер №1',
        seatX: -0.68,
        seatY: TOP_FLOOR_Y,
        seatZ: -7.25,
        seatYaw: 0.62 + Math.PI,
        standX: -1.42,
        standZ: -6.95,
        recline01: THREE.MathUtils.lerp(0.15, 0.96, recliner1.openFrac),
        onDesk: false,
        isRecliner: true,
        isOpen: recliner1.isOpen,
      };
    }
    if (seatId === 'recliner2') {
      return {
        seatId: 'recliner2',
        label: 'Кожаное кресло-реклайнер №2',
        seatX: -0.68,
        seatY: TOP_FLOOR_Y,
        seatZ: -3.15,
        seatYaw: 2.52 + Math.PI,
        standX: -1.42,
        standZ: -3.45,
        recline01: THREE.MathUtils.lerp(0.15, 0.96, recliner2.openFrac),
        onDesk: false,
        isRecliner: true,
        isOpen: recliner2.isOpen,
      };
    }
    if (seatId === 'bed') {
      return {
        seatId: 'bed',
        label: 'Люкс-кровать',
        seatX: -5.02,
        seatY: TOP_FLOOR_Y,
        seatZ: -8.66,
        seatYaw: -Math.PI / 2,
        standX: -4.2,
        standZ: -7.72,
        recline01: 1.0,
        onDesk: false,
        isRecliner: false,
        isOpen: bedBlanketOn,
        isBed: true,
        blanketOn: bedBlanketOn,
      };
    }
    return null;
  };

  const toggleNearestRecliner = (
    x: number,
    z: number,
    currentY: number,
    activeSeatId: ApartmentSeatId | null,
    audio: InteriorAudioCallbacks
  ): boolean => {
    if (currentY <= 8.8 || z >= 2.0) return false;
    if (activeSeatId === 'bed' || (!activeSeatId && Math.hypot(x - -4.45, z - -8.8) < 1.85)) {
      bedBlanketOn = !bedBlanketOn;
      audio.onSmartHomeClick?.();
      audio.onToast?.(
        bedBlanketOn ? 'Вы укрылись тёплым одеялом' : 'Одеяло аккуратно сложено у ног'
      );
      return true;
    }
    if (!activeSeatId && Math.hypot(x - -5.4, z - -7.3) < 1.2) {
      setSmartHomeSetting('allLightsOff', audio);
      return true;
    }
    if (activeSeatId === 'recliner1' || (!activeSeatId && Math.hypot(x - -0.68, z - -7.25) < 1.5)) {
      recliner1.isOpen = !recliner1.isOpen;
      audio.onSmartHomeClick?.();
      audio.onToast?.(
        recliner1.isOpen
          ? 'Кожаный реклайнер №1 разложен в диван-лежак'
          : 'Кожаный реклайнер №1 сложен в кресло'
      );
      return true;
    }
    if (activeSeatId === 'recliner2' || (!activeSeatId && Math.hypot(x - -0.68, z - -3.15) < 1.5)) {
      recliner2.isOpen = !recliner2.isOpen;
      audio.onSmartHomeClick?.();
      audio.onToast?.(
        recliner2.isOpen
          ? 'Кожаный реклайнер №2 разложен в диван-лежак'
          : 'Кожаный реклайнер №2 сложен в кресло'
      );
      return true;
    }
    return false;
  };

  const getInteractPrompt = (
    x: number,
    z: number,
    currentY: number,
    activeSeatId?: ApartmentSeatId | null
  ): string | null => {
    if (activeSeatId) {
      if (activeSeatId === 'bed') {
        return bedBlanketOn
          ? '[E] Встать с кровати · [F] Откинуть одеяло'
          : '[E] Встать с кровати · [F] Укрыться одеялом';
      }
      if (activeSeatId === 'recliner1') {
        return recliner1.isOpen
          ? '[E] Встать с кресла · [F] Сложить обратно'
          : '[E] Встать с кресла · [F] Разложить в диван';
      }
      if (activeSeatId === 'recliner2') {
        return recliner2.isOpen
          ? '[E] Встать с кресла · [F] Сложить обратно'
          : '[E] Встать с кресла · [F] Разложить в диван';
      }
      if (activeSeatId === 'pc_chair') {
        return '[E] Встать из-за ПК · [F] Открыть АвтоНочь.com и гаражи';
      }
      return '[E] Встать с дивана';
    }

    const floorNum = Math.round(currentY / FLOOR_HEIGHT) + 1;

    if (floorNum === 1 && Math.hypot(x - 0, z - 11.7) < 1.35) {
      return '[E] Выйти на улицу (во двор резиденции)';
    }
    if (isPlayerInsideCabXZ(x, z)) {
      if (elevatorState.isMoving) return `Лифт едет на ${elevatorState.targetFloor} этаж...`;
      return `[E] Выбрать этаж лифта (сейчас ${elevatorState.currentFloor} эт.)`;
    }
    if (
      Math.abs(currentY - (floorNum - 1) * FLOOR_HEIGHT) < 0.5 &&
      Math.hypot(x - -2.3, z - 6.5) < 1.45
    ) {
      return elevatorState.currentFloor === floorNum && !elevatorState.isMoving
        ? `Лифт открыт (${floorNum} эт.) — войдите в кабину`
        : `[E] Вызвать лифт на ${floorNum} этаж`;
    }

    if (currentY > 8.8) {
      if (Math.hypot(x - 0, z - 2.1) < 1.4) {
        return aptDoorOpen ? '[E] Закрыть дверь пентхауса №42' : '[E] Открыть дверь №42';
      }
      if (Math.hypot(x - -2.25, z - 10.2) < 1.35) return '[E] Позвонить в звонок №41';
      if (Math.hypot(x - -0.8, z - 11.75) < 1.35) return '[E] Позвонить в звонок №43';
      if (Math.hypot(x - 2.8, z - 11.75) < 1.35) return '[E] Позвонить в звонок №44';

      if (z < 2.0) {
        // 1. Smart Home Wall Panel by door
        if (Math.hypot(x - 1.05, z - 1.55) < 1.25) {
          return '[E] Панель Умного Дома (свет, гирлянда, шторы, климат)';
        }
        // 2. Separate Dressing Room + Full-length Real Mirror + Wardrobe
        if (x < -3.7 && z > -4.35 && z < 1.85) {
          return '[E] Гардероб и зеркало (кепки, одежда, смарт-часы, духи)';
        }
        // 3. Bed + Nightstand Alarm & Night Light Switch
        if (Math.hypot(x - -5.4, z - -7.3) < 1.15) {
          return daylightOn
            ? '[E] Будильник · [F] Выкл. весь свет (ночь)'
            : '[E] Будильник · [F] Вкл. дневной свет';
        }
        if (Math.hypot(x - -4.3, z - -8.8) < 1.65) {
          return bedBlanketOn
            ? '[E] Лечь на кровать (+25 HP) · [F] Сложить одеяло'
            : '[E] Лечь на кровать (+25 HP) · [F] Поправить одеяло';
        }
        // 4. Panoramic Window & Motorized Curtains
        if (Math.hypot(x - -2.4, z - -9.85) < 1.35) {
          return curtainsOpen ? '[E] Закрыть люксовые шторы' : '[E] Открыть шторы на панораму';
        }
        // 5. Sofa & Recliners (E = sit, F = unfold recliner)
        if (Math.hypot(x - -1.85, z - -5.2) < 1.2) {
          return '[E] Сесть на итальянский кожаный диван';
        }
        if (Math.hypot(x - -0.68, z - -7.25) < 1.35) {
          return recliner1.isOpen
            ? '[E] Сесть в кресло · [F] Сложить кресло обратно'
            : '[E] Сесть в кресло · [F] Разложить реклайнер в диван';
        }
        if (Math.hypot(x - -0.68, z - -3.15) < 1.35) {
          return recliner2.isOpen
            ? '[E] Сесть в кресло · [F] Сложить кресло обратно'
            : '[E] Сесть в кресло · [F] Разложить реклайнер в диван';
        }
        // 6. Center Glass Table + Plasma Ball + 2nd Controller
        if (Math.hypot(x - tableX, z - tableZ) < 1.12) {
          return '[E] Коснуться плазменного шара на стеклянном столике';
        }
        // 7. CyberCore 5 Ultra + Game Disc Cabinet + 70" OLED Smart TV
        if (Math.hypot(x - 1.15, z - -4.05) < 1.18) {
          return tvChannel === 5
            ? '[E] CyberCore 5 Ultra · Выключить консоль'
            : '[E] Включить CyberCore 5 Ultra на 70" OLED TV';
        }
        if (Math.hypot(x - 1.1, z - -5.35) < 1.22) {
          return tvChannel === 0
            ? '[E] Включить 70" OLED TV'
            : `[E] OLED TV: ${TV_CHANNEL_NAMES[tvChannel]} · Далее / Выкл.`;
        }
        // 8. Wall Air Conditioner
        if (Math.hypot(x - 1.2, z - -7.6) < 1.45) {
          return acOn ? '[E] Выключить кондиционер (21°C)' : '[E] Включить кондиционер';
        }
        // 9. Gaming PC Chair (sit) + PC Tower toggle
        if (Math.hypot(x - 1.44, z - -9.02) < 0.92) {
          return pcOn ? '[E] Выключить игровой ПК' : '[E] Включить игровой ПК';
        }
        if (Math.hypot(x - chairX, z - chairZ) < 1.42) {
          return '[E] Сесть за ПК · [F] Браузер: Автосайты и гараж';
        }
        // 10. Microwave
        if (Math.hypot(x - 2.38, z - -9.2) < 1.25) {
          return '[E] Разогреть ужин в микроволновке (+12 HP)';
        }
        // 11. Fridge with diverse food
        if (Math.hypot(x - 5.1, z - -9.55) < 1.45) {
          return fridgeOpen
            ? '[E] Перекусить из холодильника (+15 HP) / Закрыть'
            : '[E] Открыть холодильник (суши, стейк, бургер, пицца)';
        }
        // 12. Bathroom sink, washer, shower
        if (Math.hypot(x - 5.25, z - -0.45) < 1.2) {
          return tapRunning ? '[E] Закрыть дизайнерский кран' : '[E] Открыть кран в ванной';
        }
        if (Math.hypot(x - 5.15, z - -1.65) < 1.15) {
          return washerRunning ? '[E] Остановить стирку' : '[E] Включить стиральную машину';
        }
        if (Math.hypot(x - 4.75, z - -2.3) < 1.35) {
          return showerRunning ? '[E] Выключить тропический душ' : '[E] Включить тропический душ';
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

  const getSmartHomeState = (): SmartHomeState => ({
    daylightOn,
    neonGarlandOn,
    curtainsOpen,
    acOn,
    tvChannel,
    recliner1Open: recliner1.isOpen,
    recliner2Open: recliner2.isOpen,
    plasmaMode,
    bedBlanketOn,
  });

  const setSmartHomeSetting = (
    key: SmartHomeToggleKey,
    audio?: InteriorAudioCallbacks
  ): SmartHomeState => {
    if (key === 'allLightsOff') {
      const enterDarkNight = daylightOn;
      daylightOn = !enterDarkNight;
      if (enterDarkNight) {
        neonGarlandOn = true;
        setTvChannelDirect(0);
        pcOn = false;
        pcScreenMesh.visible = false;
      } else {
        pcOn = true;
        pcScreenMesh.visible = true;
      }
      syncLightingState();
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(
        enterDarkNight
          ? 'Ночной режим: свет выключен (остались гирлянды и плазменный шар)'
          : 'Общий свет в пентхаусе включён'
      );
      return getSmartHomeState();
    }
    if (key === 'daylightOn') {
      daylightOn = !daylightOn;
      syncLightingState();
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(daylightOn ? 'Лампы дневного света включены' : 'Лампы дневного света выключены');
    } else if (key === 'neonGarlandOn') {
      neonGarlandOn = !neonGarlandOn;
      syncLightingState();
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(
        neonGarlandOn
          ? 'Сине-розовая переливающаяся гирлянда включена'
          : 'Неоновая гирлянда выключена'
      );
    } else if (key === 'curtainsOpen') {
      curtainsOpen = !curtainsOpen;
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(curtainsOpen ? 'Моторизованные шторы открываются' : 'Шторы закрываются');
    } else if (key === 'acOn') {
      acOn = !acOn;
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(acOn ? 'Кондиционер включён · 21°C' : 'Кондиционер выключен');
    } else if (key === 'tvToggle') {
      tvChannel = (tvChannel + 1) % TV_CHANNEL_NAMES.length;
      tvBezelLedMat.color.setHex(tvChannel === 0 ? 0xef4444 : 0x38bdf8);
      const tvColors = [0x000000, 0xec4899, 0x38bdf8, 0xfbbf24, 0xa855f7, 0x38bdf8];
      tvAmbientLight.color.setHex(tvColors[tvChannel] ?? 0x38bdf8);
      tvAmbientLight.intensity = tvChannel === 0 ? 0 : 1.55;
      drawTvScreen(performance.now() * 0.001);
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(
        tvChannel === 0
          ? 'OLED TV выключен'
          : `OLED TV: ${TV_CHANNEL_NAMES[tvChannel]}`
      );
    }
    return getSmartHomeState();
  };

  const setTvChannelDirect = (ch: number) => {
    tvChannel = ch % TV_CHANNEL_NAMES.length;
    tvBezelLedMat.color.setHex(tvChannel === 0 ? 0xef4444 : 0x38bdf8);
    const tvColors = [0x000000, 0xec4899, 0x38bdf8, 0xfbbf24, 0xa855f7, 0x38bdf8];
    tvAmbientLight.color.setHex(tvColors[tvChannel] ?? 0x38bdf8);
    tvAmbientLight.intensity = tvChannel === 0 ? 0 : 1.55;
    drawTvScreen(performance.now() * 0.001);
  };

  const interact = (
    x: number,
    z: number,
    currentY: number,
    audio: InteriorAudioCallbacks,
    activeSeatId?: ApartmentSeatId | null
  ): InteriorInteractResult => {
    if (activeSeatId) {
      audio.onSmartHomeClick?.();
      return { action: 'toggle_sit', seatId: activeSeatId };
    }

    const floorNum = Math.round(currentY / FLOOR_HEIGHT) + 1;

    if (floorNum === 1 && Math.hypot(x - 0, z - 11.7) < 1.35) {
      audio.onDoorOpenClose?.(true);
      return { action: 'exit_street' };
    }
    if (isPlayerInsideCabXZ(x, z)) {
      if (elevatorState.isMoving) return { action: 'handled' };
      return { action: 'elevator_panel' };
    }
    if (
      Math.abs(currentY - (floorNum - 1) * FLOOR_HEIGHT) < 0.5 &&
      Math.hypot(x - -2.3, z - 6.5) < 1.45
    ) {
      if (elevatorState.currentFloor !== floorNum || elevatorState.isMoving) {
        elevatorState.targetFloor = floorNum;
        elevatorState.isMoving = true;
        elevatorState.waitTimer = 0.35;
        audio.onToast?.(`Лифт вызван на ${floorNum} этаж`);
      } else {
        audio.onToast?.('Кабина уже на вашем этаже');
      }
      return { action: 'handled' };
    }

    if (currentY > 8.8) {
      if (Math.hypot(x - 0, z - 2.1) < 1.4) {
        aptDoorOpen = !aptDoorOpen;
        audio.onDoorOpenClose?.(aptDoorOpen);
        return { action: 'handled' };
      }
      if (Math.hypot(x - -2.25, z - 10.2) < 1.35) {
        audio.onDoorbell?.();
        audio.onToast?.('Люкс №41: Тишина в апартаментах');
        return { action: 'handled' };
      }
      if (Math.hypot(x - -0.8, z - 11.75) < 1.35) {
        audio.onDoorbell?.();
        audio.onToast?.('Люкс №43: Никого нет дома');
        return { action: 'handled' };
      }
      if (Math.hypot(x - 2.8, z - 11.75) < 1.35) {
        audio.onDoorbell?.();
        audio.onToast?.('Люкс №44: Дверь заперта');
        return { action: 'handled' };
      }

      if (z < 2.0) {
        if (Math.hypot(x - 1.05, z - 1.55) < 1.25) {
          audio.onSmartHomeClick?.();
          audio.onOpenSmartHome?.();
          return { action: 'handled' };
        }
        if (x < -3.7 && z > -4.35 && z < 1.85) {
          audio.onSmartHomeClick?.();
          audio.onOpenWardrobe?.();
          return { action: 'handled' };
        }
        if (Math.hypot(x - -5.4, z - -7.3) < 1.15) {
          alarmShakeTimer = 1.6;
          audio.onAlarmRing?.();
          audio.onToast?.('Цифровой будильник: сейчас ночной режим');
          return { action: 'handled' };
        }
        if (Math.hypot(x - -4.3, z - -8.8) < 1.65) {
          audio.onHeal?.(25, 'Вы прилегли отдохнуть в люкс-спальне (+25 HP)');
          audio.onSaveHomeProgress?.();
          return { action: 'toggle_sit', seatId: 'bed' };
        }
        if (Math.hypot(x - -2.4, z - -9.85) < 1.35) {
          setSmartHomeSetting('curtainsOpen', audio);
          return { action: 'handled' };
        }
        if (Math.hypot(x - -1.85, z - -5.2) < 1.2) {
          audio.onSmartHomeClick?.();
          return { action: 'toggle_sit', seatId: 'sofa' };
        }
        if (Math.hypot(x - -0.68, z - -7.25) < 1.35) {
          audio.onSmartHomeClick?.();
          return { action: 'toggle_sit', seatId: 'recliner1' };
        }
        if (Math.hypot(x - -0.68, z - -3.15) < 1.35) {
          audio.onSmartHomeClick?.();
          return { action: 'toggle_sit', seatId: 'recliner2' };
        }
        if (Math.hypot(x - tableX, z - tableZ) < 1.12) {
          plasmaMode = (plasmaMode + 1) % 3;
          audio.onSmartHomeClick?.();
          const pNames = [
            'Плазменный шар: сине-розовый электрический режим',
            'Плазменный шар: гиперразряд бирюзовый неон',
            'Плазменный шар: мягкая фиолетовая корона',
          ];
          audio.onToast?.(pNames[plasmaMode]);
          return { action: 'handled' };
        }
        if (Math.hypot(x - 1.15, z - -4.05) < 1.18) {
          const nextCh = tvChannel === 5 ? 0 : 5;
          setTvChannelDirect(nextCh);
          audio.onSmartHomeClick?.();
          audio.onToast?.(
            nextCh === 5
              ? 'CyberCore 5 Ultra запущена на 70" OLED TV'
              : 'CyberCore 5 Ultra переведена в режим ожидания'
          );
          return { action: 'handled' };
        }
        if (Math.hypot(x - 1.1, z - -5.35) < 1.22) {
          setSmartHomeSetting('tvToggle', audio);
          return { action: 'handled' };
        }
        if (Math.hypot(x - 1.2, z - -7.6) < 1.45) {
          setSmartHomeSetting('acOn', audio);
          return { action: 'handled' };
        }
        if (Math.hypot(x - 1.44, z - -9.02) < 0.92) {
          pcOn = !pcOn;
          pcScreenMesh.visible = pcOn;
          audio.onSmartHomeClick?.();
          audio.onToast?.(pcOn ? 'Игровой ПК включён' : 'Игровой ПК переведён в сон');
          return { action: 'handled' };
        }
        if (Math.hypot(x - chairX, z - chairZ) < 1.42) {
          audio.onSmartHomeClick?.();
          return { action: 'toggle_sit', seatId: 'pc_chair' };
        }
        if (Math.hypot(x - 2.38, z - -9.2) < 1.25) {
          microwaveTimer = 2.6;
          audio.onMicrowaveBeep?.();
          audio.onHeal?.(12, 'Ужин разогрет в микроволновке (+12 HP)');
          return { action: 'handled' };
        }
        if (Math.hypot(x - 5.1, z - -9.55) < 1.45) {
          if (!fridgeOpen) {
            fridgeOpen = true;
            audio.onFridgeDoor?.(true);
            audio.onToast?.('Холодильник открыт: суши, стейк, бургер, пицца, ягоды, торт');
          } else {
            fridgeOpen = false;
            audio.onFridgeDoor?.(false);
            const snack = FRIDGE_FOOD_MESSAGES[fridgeSnackIdx % FRIDGE_FOOD_MESSAGES.length];
            fridgeSnackIdx++;
            audio.onHeal?.(15, snack);
          }
          return { action: 'handled' };
        }
        if (Math.hypot(x - 5.25, z - -0.45) < 1.2) {
          tapRunning = !tapRunning;
          sinkWaterMesh.visible = tapRunning;
          audio.onWaterTap?.(tapRunning);
          return { action: 'handled' };
        }
        if (Math.hypot(x - 5.15, z - -1.65) < 1.15) {
          washerRunning = !washerRunning;
          audio.onToast?.(washerRunning ? 'Стиральная машина запущена' : 'Стирка остановлена');
          return { action: 'handled' };
        }
        if (Math.hypot(x - 4.75, z - -2.3) < 1.35) {
          showerRunning = !showerRunning;
          showerWaterGroup.visible = showerRunning;
          audio.onWaterTap?.(showerRunning);
          return { action: 'handled' };
        }
      }
    }

    return { action: 'none' };
  };

  // Scratch color objects (zero GC per frame)
  const _colA = new THREE.Color(0x0ea5e9);
  const _colB = new THREE.Color(0xec4899);
  const _colC = new THREE.Color(0x38bdf8);

  const update = (dt: number, elapsedSec: number, playerY: number, playerZ?: number) => {
    // 0. Real-time planar mirror visibility (only active upstairs near/inside penthouse)
    dressingMirror.visible = playerY > 8.6 && (playerZ === undefined || playerZ < 2.6);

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
      ld.openFrac = THREE.MathUtils.damp(ld.openFrac, shouldOpen ? elevatorState.doorOpenFrac : 0, 8.5, dt);
      ld.leftDoor.position.z = 5.68 - ld.openFrac * 0.56;
      ld.rightDoor.position.z = 6.32 + ld.openFrac * 0.56;
    }

    // 2. Doors & Motorized Curtains
    aptDoorFrac = THREE.MathUtils.damp(aptDoorFrac, aptDoorOpen ? 1 : 0, 8.5, dt);
    aptDoorHinge.rotation.y = -1.48 * aptDoorFrac;

    fridgeFrac = THREE.MathUtils.damp(fridgeFrac, fridgeOpen ? 1 : 0, 8.0, dt);
    fridgeDoorHinge.rotation.y = 1.52 * fridgeFrac;
    fridgeInnerLight.intensity = fridgeFrac * 2.4;

    curtainsFrac = THREE.MathUtils.damp(curtainsFrac, curtainsOpen ? 1 : 0, 5.5, dt);
    const curtainScaleX = THREE.MathUtils.lerp(1.0, 0.24, curtainsFrac);
    curtainLeftGroup.scale.x = curtainScaleX;
    curtainRightGroup.scale.x = curtainScaleX;

    // 3. Unfolding Rounded Italian Leather Recliners & Animated Bed Blanket (`одеяло`)
    bedBlanketFrac = THREE.MathUtils.damp(bedBlanketFrac, bedBlanketOn ? 1 : 0, 6.2, dt);
    bedBlanketGroup.position.set(
      THREE.MathUtils.lerp(-4.38, -4.88, bedBlanketFrac),
      TOP_FLOOR_Y + THREE.MathUtils.lerp(0.615, 0.675, bedBlanketFrac),
      -9.1
    );
    bedBlanketGroup.scale.set(
      THREE.MathUtils.lerp(0.38, 1.06, bedBlanketFrac),
      THREE.MathUtils.lerp(0.95, 1.18, bedBlanketFrac),
      THREE.MathUtils.lerp(1.0, 1.02, bedBlanketFrac)
    );

    for (const rec of [recliner1, recliner2]) {
      rec.openFrac = THREE.MathUtils.damp(rec.openFrac, rec.isOpen ? 1 : 0, 6.5, dt);
      rec.backPivot.rotation.x = THREE.MathUtils.lerp(-0.14, -1.02, rec.openFrac);
      rec.footrestPivot.rotation.x = THREE.MathUtils.lerp(1.38, 0.0, rec.openFrac);
      rec.footrestPivot.position.y = THREE.MathUtils.lerp(0.2, 0.34, rec.openFrac);
      rec.footrestPivot.position.z = THREE.MathUtils.lerp(0.32, 0.44, rec.openFrac);
    }

    // 4. Smooth Blue <-> Pink Neon Garland (Zero harsh strobe / flicker)
    if (neonGarlandOn) {
      for (let i = 0; i < neonStripMats.length; i++) {
        const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 2.2 + i * 0.82);
        neonStripMats[i].color.copy(_colA).lerp(_colB, wave);
      }
      const lightPhase = 0.5 + 0.5 * Math.sin(elapsedSec * 1.6);
      neonGarlandLightA.color.copy(_colC).lerp(_colB, lightPhase);
      neonGarlandLightB.color.copy(_colB).lerp(_colC, lightPhase);
    }

    // 5. Electric Plasma Ball Tendril Animation
    for (let a = 0; a < PLASMA_ARC_COUNT; a++) {
      const line = arcLines[a];
      const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      const baseTheta = elapsedSec * (1.8 + a * 0.35) + (a * Math.PI * 2) / PLASMA_ARC_COUNT;
      const basePhi = 0.4 + Math.sin(elapsedSec * 2.3 + a) * 0.85;
      const radius = 0.145;
      const tx = Math.sin(basePhi) * Math.cos(baseTheta) * radius;
      const ty = Math.cos(basePhi) * radius;
      const tz = Math.sin(basePhi) * Math.sin(baseTheta) * radius;
      for (let s = 0; s <= 5; s++) {
        const u = s / 5;
        const jitter = s === 0 || s === 5 ? 0 : Math.sin(elapsedSec * 22 + s * 4 + a * 3) * 0.022;
        posAttr.setXYZ(s, tx * u + jitter, ty * u + jitter * 0.6, tz * u - jitter);
      }
      posAttr.needsUpdate = true;

      const cPhase = 0.5 + 0.5 * Math.sin(elapsedSec * 3.4 + a * 1.1);
      if (plasmaMode === 0) {
        arcLineMats[a].color.copy(_colC).lerp(_colB, cPhase);
      } else if (plasmaMode === 1) {
        arcLineMats[a].color.setHex(a % 2 === 0 ? 0x22d3ee : 0xa855f7);
      } else {
        arcLineMats[a].color.setHex(a % 2 === 0 ? 0xec4899 : 0xf472b6);
      }
    }
    plasmaGlowLight.color.copy(plasmaMode === 1 ? _colC : _colB);
    plasmaCoreMat.color.copy(plasmaMode === 1 ? _colC : _colB);

    // 6. AC louver, Microwave spin, Washer, Shower, Alarm
    if (acOn) {
      acFlapPivot.rotation.z = -0.35 + Math.sin(elapsedSec * 1.6) * 0.25;
    } else {
      acFlapPivot.rotation.z = 0;
    }
    if (microwaveTimer > 0) {
      microwaveTimer = Math.max(0, microwaveTimer - dt);
      microwaveInnerLight.intensity = 2.2;
      microwaveBowl.rotation.y += dt * 4.2;
    } else {
      microwaveInnerLight.intensity = 0;
    }
    if (washerRunning) washerDrumPivot.rotation.x += dt * 7.5;
    if (showerRunning) showerWaterGroup.position.y = Math.sin(elapsedSec * 28) * 0.03;
    if (alarmShakeTimer > 0) {
      alarmShakeTimer = Math.max(0, alarmShakeTimer - dt);
      alarmGroup.rotation.z = Math.sin(elapsedSec * 45) * 0.14;
    } else {
      alarmGroup.rotation.z = 0;
    }

    // 7. Smart TV channel live animation & Skyline traffic
    if (tvChannel > 0 && elapsedSec - tvLastDrawTime >= 0.065) {
      tvLastDrawTime = elapsedSec;
      drawTvScreen(elapsedSec);
    }
    for (let c = 0; c < skylineCars.length; c++) {
      const sc = skylineCars[c];
      sc.mesh.position.x += sc.dir * sc.speed * dt;
      if (sc.dir === 1 && sc.mesh.position.x > sc.maxX) sc.mesh.position.x = sc.minX;
      if (sc.dir === -1 && sc.mesh.position.x < sc.minX) sc.mesh.position.x = sc.maxX;
    }
    const beaconOn = Math.sin(elapsedSec * 3.1) > 0.1;
    for (let b = 0; b < skylineBeacons.length; b++) {
      skylineBeacons[b].visible = beaconOn;
    }
  };

  return {
    rootGroup,
    getSpawnPoseAtLobby: () => ({ x: 0, y: 0, z: 10.6, yaw: 0 }),
    getFloorY,
    resolveCollision,
    clampCameraPosition,
    getInteractPrompt,
    interact,
    getSeatPose,
    toggleNearestRecliner,
    setMirrorCallbacks: (cbs) => {
      mirrorCallbacks = cbs;
    },
    setShowcaseAppearance,
    getElevatorState: (x?: number, z?: number) => ({
      currentFloor: elevatorState.currentFloor,
      targetFloor: elevatorState.targetFloor,
      isMoving: elevatorState.isMoving,
      playerInsideCab: x !== undefined && z !== undefined ? isPlayerInsideCabXZ(x, z) : false,
    }),
    selectElevatorFloor,
    getSmartHomeState,
    setSmartHomeSetting,
    getWardrobeCamPose: () => ({
      camX: -5.95,
      camY: TOP_FLOOR_Y + 1.28,
      camZ: -0.58,
      lookX: -4.65,
      lookY: TOP_FLOOR_Y + 1.0,
      lookZ: -1.28,
    }),
    isNearPcDesk: (x: number, z: number, currentY: number) =>
      currentY > 8.8 && Math.hypot(x - 0.82, z - -9.05) < 2.2,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
