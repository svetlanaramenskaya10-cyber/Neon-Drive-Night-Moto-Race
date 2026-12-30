import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BUILDING_ARCHETYPE_COUNT,
  BuildingArchetypeTemplate,
  buildSingleBuildingArchetype,
  createGraffitiMuralAtlasTexture,
  createParkingAsphaltTexture,
  createVenueSignageAtlasTexture,
  GARAGE_PARKING_SHOWCASE_ROSTER,
  getPlayerHomeAnchor,
  getPlotCarWashSprayAnchors,
  getPlotParkedCarPlacements,
  selectBuildingArchetypeIndex,
  VenueParkedCarPlacement,
} from './cityBuildings';
import { Car3DInstance, createCar3D } from './neonDrift/car3d';
import {
  CANAL_BLOCK_Z,
  CITY_BLOCK_PITCH,
  evalEwRoadAtX,
  evalNsBridgeProfileAtZ,
  evalNsRoadAtZ,
  getIntersectionLightState,
  getSegmentRampFactor,
  hasTramLine,
  isCanalBlock,
  isGreenBlinkLit,
} from './roadCurve';
import {
  BILLBOARD_SLOTS_PER_BLOCK,
  BlockLandscapeTemplate,
  buildBillboardTemplates,
  buildSingleBlockLandscapeTemplate,
  createBillboardAtlasTexture,
  getBlockBillboardPlacements,
  LANDSCAPE_TEMPLATE_COUNT,
  selectBlockLandscapeIndex,
} from './streetProps';
import { createAdaptivePbrMaterial, getPerfProfile } from '../../game/perfProfile';
import type {
  AutoWorldSyncPayload,
  GarageAndAutoWorldRig,
} from './garageWorldSync';
import { GameScreenMode, ROAD_WIDTH, WeatherPreset } from './types';
import type { UrbanLifeRig, UrbanStaticCollisionResult } from './urbanLife';
import {
  AQUAPARK_QUAY_X_OFFSET,
  AQUAPARK_QUAY_X_THICKNESS,
  AQUAPARK_QUAY_Z_OFFSET,
  AQUAPARK_QUAY_Z_THICKNESS,
  AQUAPARK_WATER_BASE_Y,
  AQUAPARK_WATER_DEPTH,
  AQUAPARK_WATER_WIDTH,
  AQUAPARK_WAVE_MAX_AMPLITUDE,
} from './urbanLifeInvariants';

const _dummy = new THREE.Object3D();

export interface EnvironmentRig {
  urbanLife: UrbanLifeRig;
  autoWorld: GarageAndAutoWorldRig;
  warmUpCityStep: () => boolean;
  getCityWarmupProgress: () => number;
  enableEnvReflections: () => void;
  setSceneMode: (mode: GameScreenMode) => void;
  setInteriorMode: (active: boolean) => void;
  setInteriorDarkMode: (dark: boolean) => void;
  setGarageNeon: (neonHex: string) => void;
  setWeatherPreset: (preset: WeatherPreset) => void;
  resolveRoadInfrastructureCollisions: (
    worldX: number,
    worldZ: number,
    radius?: number
  ) => UrbanStaticCollisionResult;
  updateBikeHeadlight: (
    worldX: number,
    worldZ: number,
    headingYaw: number,
    leanAngle: number,
    pitchPlusWheelie: number,
    highBeam: boolean,
    groundY?: number,
    forwardOffset?: number
  ) => void;
  addSkidMark: (
    worldX: number,
    worldZ: number,
    headingYaw: number,
    intensity01: number,
    groundY?: number
  ) => void;
  emitTireSmoke: (worldX: number, worldZ: number, vx: number, vz: number) => void;
  updateEnvironment: (
    mode: GameScreenMode,
    playerWorldX: number,
    playerWorldZ: number,
    elapsedSec: number,
    dt: number,
    cameraPos?: THREE.Vector3
  ) => void;
  emitSparks: (x: number, y: number, z: number, count: number, colorHex?: number) => void;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRadialGlowTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, innerRgba);
    g.addColorStop(0.28, midRgba);
    g.addColorStop(1, outerRgba);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildNightCityEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  maxAnisotropy: number,
  initialMode: GameScreenMode = 'highway'
): EnvironmentRig {
  let envDisposed = false;
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const mergeStaticParts = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const normalized = parts.map((g) => {
      if (g.index) {
        const nonIdx = g.toNonIndexed();
        g.dispose();
        return nonIdx;
      }
      return g;
    });
    const merged = mergeGeometries(normalized, false);
    for (const n of normalized) n.dispose();
    return track(merged || new THREE.BufferGeometry());
  };

  /* ==========================================================================
     1:1 PRESERVED DRIFT KING NIGHT ATMOSPHERE, SKY DOME, STARS, MOON & LIGHTING
     ========================================================================== */
  const highwayFogHex = 0x171133;
  const garageSkyHex = 0x060913;
  const bgColor = new THREE.Color(garageSkyHex);
  scene.background = bgColor;

  const fog = new THREE.FogExp2(garageSkyHex, 0.016);
  scene.fog = fog;

  let envReflectionsEnabled = true;
  const _envPerf = getPerfProfile();
  const pmremGen = new THREE.PMREMGenerator(renderer);
  const roomEnvScene = new RoomEnvironment();
  const roomEnvRT = track(
    pmremGen.fromScene(roomEnvScene, 0.04, 0.1, 100, {
      size: _envPerf.isSoftwareGl || _envPerf.isLowEnd ? 32 : 64,
    })
  );
  roomEnvScene.dispose();
  pmremGen.dispose();
  const studioEnvTex: THREE.Texture = roomEnvRT.texture;
  scene.environment = studioEnvTex;
  scene.environmentIntensity = initialMode === 'garage' ? 1.0 : 0.78;

  const highwayGroup = new THREE.Group();
  highwayGroup.visible = initialMode !== 'garage';

  const garageGroup = new THREE.Group();
  garageGroup.visible = initialMode === 'garage';

  scene.add(highwayGroup);
  scene.add(garageGroup);

  const ambientLight = new THREE.AmbientLight(0x221b3e, 0.65);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x6c78d8, 0x1a1030, 1.08);
  hemiLight.position.set(0, 80, 0);
  scene.add(hemiLight);

  const moonDirLight = new THREE.DirectionalLight(0x9fb4ff, 1.05);
  moonDirLight.position.set(-38, 66, 28);
  highwayGroup.add(moonDirLight);

  /* ==========================================================================
     MODE A: 360° 3D GARAGE SHOWROOM (Built lazily ONLY if user opens 3D Garage)
     ========================================================================== */
  let garageBuilt = false;
  let pendingGarageNeon = '#00ffff';
  let garageNeonMat!: THREE.MeshBasicMaterial;
  let garageRimLight!: THREE.SpotLight;

  const ensureGarageBuilt = () => {
    if (garageBuilt) return;
    garageBuilt = true;

    garageNeonMat = track(new THREE.MeshBasicMaterial({ color: pendingGarageNeon }));
    const garageFloorMat = track(
      createAdaptivePbrMaterial({
        color: 0x070b16,
        roughness: 0.16,
        metalness: 0.68,
        clearcoat: 0.9,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.5,
      })
    );
    const garageFloor = new THREE.Mesh(
      track(new THREE.CircleGeometry(38, 64)),
      garageFloorMat
    );
    garageFloor.rotation.x = -Math.PI / 2;
    garageFloor.position.y = -0.18;
    garageGroup.add(garageFloor);

    const garageGrid = new THREE.GridHelper(64, 32, 0x1e293b, 0x0f172a);
    garageGrid.position.y = -0.175;
    garageGroup.add(garageGrid);

    const podiumMat = track(
      createAdaptivePbrMaterial({
        color: 0x0d1324,
        roughness: 0.14,
        metalness: 0.82,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.8,
      })
    );
    const podiumDisc = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.05, 2.24, 0.18, 64)),
      podiumMat
    );
    podiumDisc.position.y = -0.09;
    garageGroup.add(podiumDisc);

    const innerPodiumRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(1.98, 0.024, 12, 64)),
      garageNeonMat
    );
    innerPodiumRing.rotation.x = Math.PI / 2;
    innerPodiumRing.position.y = 0.004;
    garageGroup.add(innerPodiumRing);

    const outerPodiumRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(2.26, 0.018, 10, 64)),
      garageNeonMat
    );
    outerPodiumRing.rotation.x = Math.PI / 2;
    outerPodiumRing.position.y = -0.165;
    garageGroup.add(outerPodiumRing);

    const softboxFrameMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0d1220,
        roughness: 0.5,
        metalness: 0.7,
      })
    );
    const softboxGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));

    [-1.95, 0, 1.95].forEach((sx, idx) => {
      const sbGroup = new THREE.Group();
      const frame = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.32, 0.08, 3.3)),
        softboxFrameMat
      );
      const panel = new THREE.Mesh(
        track(new THREE.PlaneGeometry(1.2, 3.16)),
        softboxGlowMat
      );
      panel.rotation.x = Math.PI / 2;
      panel.position.y = -0.045;
      sbGroup.add(frame, panel);
      sbGroup.position.set(sx, 4.35, 0);
      sbGroup.rotation.z = idx === 0 ? -0.22 : idx === 2 ? 0.22 : 0;
      garageGroup.add(sbGroup);
    });

    const garageKeyLight = new THREE.SpotLight(0xf8fafc, 18, 22, Math.PI / 3.1, 0.72, 1.2);
    garageKeyLight.position.set(2.8, 4.5, 3.3);
    garageKeyLight.target.position.set(0, 0.62, 0);
    garageGroup.add(garageKeyLight);
    garageGroup.add(garageKeyLight.target);

    garageRimLight = new THREE.SpotLight(pendingGarageNeon, 14, 22, Math.PI / 3, 0.65, 1.2);
    garageRimLight.position.set(-3.2, 3.4, -2.9);
    garageRimLight.target.position.set(0, 0.62, 0);
    garageGroup.add(garageRimLight);
    garageGroup.add(garageRimLight.target);

    const garageFillLight = new THREE.PointLight(0xdbeafe, 2.2, 12, 1.5);
    garageFillLight.position.set(-2.6, 1.25, 2.8);
    garageGroup.add(garageFillLight);

    const pillarGeo = track(new THREE.BoxGeometry(0.52, 7.5, 0.52));
    const pillarNeonGeo = track(new THREE.BoxGeometry(0.08, 6.6, 0.08));
    for (let i = 0; i < 6; i++) {
      const angle = Math.PI + ((i - 2.5) / 5) * Math.PI * 0.78;
      const radius = 8.4;
      const px = Math.sin(angle) * radius;
      const pz = Math.cos(angle) * radius;
      const pGroup = new THREE.Group();
      const col = new THREE.Mesh(pillarGeo, softboxFrameMat);
      col.position.y = 3.55;
      const strip = new THREE.Mesh(pillarNeonGeo, garageNeonMat);
      strip.position.set(0, 3.55, 0.28);
      pGroup.add(col, strip);
      pGroup.position.set(px, 0, pz);
      pGroup.lookAt(0, 0, 0);
      garageGroup.add(pGroup);
    }
  };

  /* ==========================================================================
     MODE B: DEFERRED HIGHWAY & OPEN-CITY INFRASTRUCTURE (Loaded post-Garage!)
     Zero road/sky/building/pedestrian allocations block Garage Frame 1!
     ========================================================================== */
  interface IntersectionCell {
    ix: number;
    iz: number;
    root: THREE.Group;
    nsRedMesh: THREE.Mesh;
    nsYellowMesh: THREE.Mesh;
    nsGreenMesh: THREE.Mesh;
    ewRedMesh: THREE.Mesh;
    ewYellowMesh: THREE.Mesh;
    ewGreenMesh: THREE.Mesh;
    nsTramCrossMesh: THREE.Mesh;
    ewTramCrossMesh: THREE.Mesh;
  }

  interface RoadSegmentSlot {
    group: THREE.Group;
    roadGeo: THREE.BufferGeometry;
    curbLeftGeo: THREE.BufferGeometry;
    curbRightGeo: THREE.BufferGeometry;
    apronLeftGeo: THREE.BufferGeometry;
    apronRightGeo: THREE.BufferGeometry;
    apronLeftMesh: THREE.Mesh;
    apronRightMesh: THREE.Mesh;
    tramRailsGeo: THREE.BufferGeometry;
    tramRailsMesh: THREE.Mesh;
    lamps: THREE.Group[];
    lampTramSpans: THREE.Mesh[];
    bridgeDeckGroup?: THREE.Group;
    bridgeGuardGeo?: THREE.BufferGeometry;
    bridgePylons?: THREE.Group[];
  }

  interface SparkItem {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
  }

  interface SmokePuff {
    active: boolean;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
  }

  let highwayBaseBuilt = false;
  let roadGridBuilt = false;
  let buildingMaterialsBuilt = false;

  let currentWeather: WeatherPreset = 'clear';
  let activeHighwayFogHex = highwayFogHex;
  let activeHighwayFogDensity = 0.0031;

  let skyAnchor!: THREE.Group;
  let skyGeo!: THREE.SphereGeometry;
  let skyNightCols!: Float32Array;
  let skySunsetCols!: Float32Array;
  let skyRainCols!: Float32Array;
  let starPoints!: THREE.Points;
  let moonDisc!: THREE.Mesh;
  let moonHalo!: THREE.Mesh;
  let puddleRoughnessTex!: THREE.CanvasTexture;
  let roadMat!: THREE.MeshStandardMaterial;
  let initialRoadStrip: THREE.Mesh | null = null;
  let intersectionAsphaltMat!: THREE.MeshStandardMaterial;
  let cityGroundPlane!: THREE.Mesh;
  let lampPoolMat!: THREE.MeshBasicMaterial;
  let smokeMat!: THREE.MeshBasicMaterial;
  let rainGeo!: THREE.BufferGeometry;
  let rainLines!: THREE.LineSegments;
  const perfProfile = getPerfProfile();
  const RAIN_DROPS = perfProfile.isMobile || perfProfile.isLowEnd ? 360 : 850;
  let rainSeeds!: Float32Array;
  let bikeHeadlight!: THREE.SpotLight;
  const MAX_SPARKS = 80;
  let sparkMesh!: THREE.InstancedMesh;
  let sparks: SparkItem[] = [];
  let sparkCursor = 0;
  const _sparkColor = new THREE.Color();
  const MAX_SKIDS = 140;
  let skidMesh!: THREE.InstancedMesh;
  let skidCursor = 0;
  const MAX_SMOKE = 96;
  let smokeInst!: THREE.InstancedMesh;
  let smokePuffs: SmokePuff[] = [];
  let smokeCursor = 0;

  let blockPavingMat!: THREE.MeshStandardMaterial;
  let applyWorldBoxTopUvs!: (boxGeo: THREE.BufferGeometry) => void;
  let lensOffMat!: THREE.MeshBasicMaterial;
  let lensRedOnMat!: THREE.MeshBasicMaterial;
  let lensYellowOnMat!: THREE.MeshBasicMaterial;
  let lensGreenOnMat!: THREE.MeshBasicMaterial;
  const GRID_RADIUS = 2;
  let intersectionCells: IntersectionCell[] = [];
  let nsSegments: RoadSegmentSlot[] = [];
  let ewSegments: RoadSegmentSlot[] = [];
  let shapeNsSegment!: (slot: RoadSegmentSlot, ix: number, segIz: number) => void;
  let shapeEwSegment!: (slot: RoadSegmentSlot, segIx: number, iz: number) => void;

  const ensureHighwayBase = () => {
    if (highwayBaseBuilt) return;
    highwayBaseBuilt = true;

  skyAnchor = new THREE.Group();
  highwayGroup.add(skyAnchor);

  skyGeo = track(new THREE.SphereGeometry(760, 32, 22));
  skyNightCols = new Float32Array(skyGeo.attributes.position.count * 3);
  skySunsetCols = new Float32Array(skyGeo.attributes.position.count * 3);
  skyRainCols = new Float32Array(skyGeo.attributes.position.count * 3);
  {
    const pos = skyGeo.attributes.position;
    const cTopN = new THREE.Color('#060818');
    const cMidN = new THREE.Color('#121236');
    const cHorN = new THREE.Color('#2a1b55');
    const cBotN = new THREE.Color('#171133');

    const cTopS = new THREE.Color('#140d33');
    const cMidS = new THREE.Color('#6b1d5c');
    const cHorS = new THREE.Color('#ff7b38');
    const cBotS = new THREE.Color('#2c1635');

    const cTopR = new THREE.Color('#080b18');
    const cMidR = new THREE.Color('#131930');
    const cHorR = new THREE.Color('#1d2442');
    const cBotR = new THREE.Color('#111528');

    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / 760;
      // Night
      if (ny >= 0) {
        const t = Math.pow(Math.min(1, ny / 0.55), 0.72);
        if (t < 0.45) tmp.lerpColors(cHorN, cMidN, t / 0.45);
        else tmp.lerpColors(cMidN, cTopN, (t - 0.45) / 0.55);
      } else {
        tmp.lerpColors(cHorN, cBotN, Math.min(1, -ny * 4));
      }
      skyNightCols[i * 3] = tmp.r;
      skyNightCols[i * 3 + 1] = tmp.g;
      skyNightCols[i * 3 + 2] = tmp.b;

      // Sunset Dusk
      if (ny >= 0) {
        const t = Math.pow(Math.min(1, ny / 0.58), 0.75);
        if (t < 0.42) tmp.lerpColors(cHorS, cMidS, t / 0.42);
        else tmp.lerpColors(cMidS, cTopS, (t - 0.42) / 0.58);
      } else {
        tmp.lerpColors(cHorS, cBotS, Math.min(1, -ny * 4));
      }
      skySunsetCols[i * 3] = tmp.r;
      skySunsetCols[i * 3 + 1] = tmp.g;
      skySunsetCols[i * 3 + 2] = tmp.b;

      // Overcast Night Rain
      if (ny >= 0) {
        const t = Math.pow(Math.min(1, ny / 0.55), 0.72);
        if (t < 0.45) tmp.lerpColors(cHorR, cMidR, t / 0.45);
        else tmp.lerpColors(cMidR, cTopR, (t - 0.45) / 0.55);
      } else {
        tmp.lerpColors(cHorR, cBotR, Math.min(1, -ny * 4));
      }
      skyRainCols[i * 3] = tmp.r;
      skyRainCols[i * 3 + 1] = tmp.g;
      skyRainCols[i * 3 + 2] = tmp.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyNightCols.slice(), 3));
  }
  const skyMesh = new THREE.Mesh(
    skyGeo,
    track(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      })
    )
  );
  skyMesh.renderOrder = -10;
  skyAnchor.add(skyMesh);

  const starCount = 720;
  const starGeo = track(new THREE.BufferGeometry());
  {
    const rng = mulberry32(2077);
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const tints = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#dbe8ff'),
      new THREE.Color('#ffe9c4'),
      new THREE.Color('#d8c8ff'),
    ];
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * Math.PI * 2;
      const u = 0.08 + rng() * 0.92;
      const phi = Math.acos(u);
      const r = 690;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const b = 0.55 + rng() * 0.45;
      const tc = tints[Math.floor(rng() * tints.length)];
      starCol[i * 3] = tc.r * b;
      starCol[i * 3 + 1] = tc.g * b;
      starCol[i * 3 + 2] = tc.b * b;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  }
  starPoints = new THREE.Points(
    starGeo,
    track(
      new THREE.PointsMaterial({
        size: 2.3,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        fog: false,
        depthWrite: false,
      })
    )
  );
  starPoints.renderOrder = -9;
  skyAnchor.add(starPoints);

  moonDisc = new THREE.Mesh(
    track(new THREE.CircleGeometry(19, 36)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0xfff6e0,
        fog: false,
        depthWrite: false,
      })
    )
  );
  moonDisc.position.set(-148, 178, -510);
  moonDisc.lookAt(0, 0, 0);
  moonDisc.renderOrder = -8;
  skyAnchor.add(moonDisc);

  const moonHaloTex = track(
    makeRadialGlowTexture(
      'rgba(255, 244, 214, 0.46)',
      'rgba(182, 196, 255, 0.16)',
      'rgba(120, 130, 220, 0)'
    )
  );
  moonHalo = new THREE.Mesh(
    track(new THREE.PlaneGeometry(118, 118)),
    track(
      new THREE.MeshBasicMaterial({
        map: moonHaloTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        fog: false,
        depthWrite: false,
      })
    )
  );
  moonHalo.position.set(-147, 177.5, -509);
  moonHalo.lookAt(0, 0, 0);
  moonHalo.renderOrder = -7;
  skyAnchor.add(moonHalo);

  /* ==========================================================================
     1:1 PRESERVED MINERAL SLATE ASPHALT & ROAD MARKING TEXTURES
     ========================================================================== */
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const rctx = roadCanvas.getContext('2d')!;

  rctx.fillStyle = '#6b6e8c';
  rctx.fillRect(0, 0, 512, 512);

  const aRng = mulberry32(9911);
  {
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = 256;
    grainCanvas.height = 256;
    const gctx = grainCanvas.getContext('2d')!;
    const img = gctx.createImageData(256, 256);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 107;
      data[i + 1] = 110;
      data[i + 2] = 140;
      data[i + 3] = 255;
    }
    const speckleCount = perfProfile.isLowEnd ? 1800 : 4000;
    for (let i = 0; i < speckleCount; i++) {
      const px = (aRng() * 255) | 0;
      const py = (aRng() * 255) | 0;
      const bright = aRng() > 0.5;
      const dr = bright ? 10 : -10;
      const dg = bright ? 10 : -10;
      const db = bright ? 12 : -11;
      const idx = (py * 256 + px) * 4;
      data[idx] = Math.max(0, Math.min(255, data[idx] + dr));
      data[idx + 1] = Math.max(0, Math.min(255, data[idx + 1] + dg));
      data[idx + 2] = Math.max(0, Math.min(255, data[idx + 2] + db));
    }
    gctx.putImageData(img, 0, 0);
    rctx.drawImage(grainCanvas, 0, 0, 512, 512);
  }

  const laneU = [88, 155, 223, 289, 356, 424];
  for (const lu of laneU) {
    const g = rctx.createLinearGradient(lu - 26, 0, lu + 26, 0);
    g.addColorStop(0, 'rgba(38, 36, 58, 0)');
    g.addColorStop(0.28, 'rgba(38, 36, 58, 0.22)');
    g.addColorStop(0.5, 'rgba(72, 74, 98, 0.05)');
    g.addColorStop(0.72, 'rgba(38, 36, 58, 0.22)');
    g.addColorStop(1, 'rgba(38, 36, 58, 0)');
    rctx.fillStyle = g;
    rctx.fillRect(lu - 26, 0, 52, 512);
  }

  rctx.fillStyle = '#4e516b';
  rctx.fillRect(0, 0, 28, 512);
  rctx.fillRect(484, 0, 28, 512);

  rctx.fillStyle = '#e8ecf8';
  rctx.fillRect(29, 0, 5, 512);
  rctx.fillRect(478, 0, 5, 512);

  rctx.fillStyle = '#f5be36';
  rctx.fillRect(249, 0, 5, 512);
  rctx.fillRect(258, 0, 5, 512);

  rctx.fillStyle = 'rgba(241, 245, 255, 0.9)';
  for (let y = 13; y < 512; y += 64) {
    rctx.fillRect(119, y, 4, 28);
    rctx.fillRect(187, y, 4, 28);
    rctx.fillRect(321, y, 4, 28);
    rctx.fillRect(388, y, 4, 28);
  }

  const roadEmissiveCanvas = document.createElement('canvas');
  roadEmissiveCanvas.width = 256;
  roadEmissiveCanvas.height = 256;
  const rectx = roadEmissiveCanvas.getContext('2d')!;
  rectx.fillStyle = '#000000';
  rectx.fillRect(0, 0, 256, 256);
  rectx.fillStyle = '#6c4d10';
  rectx.fillRect(124, 0, 2, 256);
  rectx.fillRect(129, 0, 2, 256);
  rectx.fillStyle = '#4c5468';
  rectx.fillRect(14, 0, 3, 256);
  rectx.fillRect(239, 0, 3, 256);
  for (let y = 7; y < 256; y += 32) {
    rectx.fillRect(59, y, 2, 13);
    rectx.fillRect(93, y, 2, 13);
    rectx.fillRect(160, y, 2, 13);
    rectx.fillRect(194, y, 2, 13);
  }

  const roadTexture = track(new THREE.CanvasTexture(roadCanvas));
  roadTexture.colorSpace = THREE.SRGBColorSpace;
  roadTexture.wrapS = THREE.RepeatWrapping;
  roadTexture.wrapT = THREE.RepeatWrapping;
  roadTexture.repeat.set(1, 5.4);
  roadTexture.anisotropy = maxAnisotropy;

  const roadEmissiveTex = track(new THREE.CanvasTexture(roadEmissiveCanvas));
  roadEmissiveTex.colorSpace = THREE.SRGBColorSpace;
  roadEmissiveTex.wrapS = THREE.RepeatWrapping;
  roadEmissiveTex.wrapT = THREE.RepeatWrapping;
  roadEmissiveTex.repeat.set(1, 5.4);
  roadEmissiveTex.anisotropy = maxAnisotropy;

  // Procedural Wet-Asphalt Puddle Roughness Map (256x256 for fast GPU upload)
  const puddleCanvas = document.createElement('canvas');
  puddleCanvas.width = 256;
  puddleCanvas.height = 256;
  {
    const p2ctx = puddleCanvas.getContext('2d')!;
    p2ctx.fillStyle = '#a8a8a8';
    p2ctx.fillRect(0, 0, 256, 256);
    const pRng = mulberry32(4242);
    for (let p = 0; p < 24; p++) {
      const px = 22 + pRng() * 212;
      const py = pRng() * 256;
      const rx = 12 + pRng() * 32;
      const ry = 18 + pRng() * 46;
      const pg = p2ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      pg.addColorStop(0, '#101010');
      pg.addColorStop(0.62, '#222222');
      pg.addColorStop(1, 'rgba(168,168,168,0)');
      p2ctx.save();
      p2ctx.translate(px, py);
      p2ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
      p2ctx.fillStyle = pg;
      p2ctx.beginPath();
      p2ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
      p2ctx.fill();
      p2ctx.restore();
    }
  }
  puddleRoughnessTex = track(new THREE.CanvasTexture(puddleCanvas));
  puddleRoughnessTex.wrapS = THREE.RepeatWrapping;
  puddleRoughnessTex.wrapT = THREE.RepeatWrapping;
  puddleRoughnessTex.repeat.set(1, 5.4);
  puddleRoughnessTex.anisotropy = maxAnisotropy;

  roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTexture,
      emissiveMap: roadEmissiveTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
      roughness: 0.78,
      metalness: 0.08,
    })
  );

  // Instant Frame-1 initial highway strip under spawn point (hidden once full road grid warms post-Frame-1)
  initialRoadStrip = new THREE.Mesh(
    track(new THREE.PlaneGeometry(ROAD_WIDTH, 340)),
    roadMat
  );
  initialRoadStrip.rotation.x = -Math.PI / 2;
  initialRoadStrip.position.set(0, 0.002, -110);
  highwayGroup.add(initialRoadStrip);

  // Plain mineral slate asphalt for intersection centers
  const plainAsphaltCanvas = document.createElement('canvas');
  plainAsphaltCanvas.width = 256;
  plainAsphaltCanvas.height = 256;
  const pctx = plainAsphaltCanvas.getContext('2d')!;
  pctx.fillStyle = '#686b88';
  pctx.fillRect(0, 0, 256, 256);
  {
    const pImg = pctx.createImageData(256, 256);
    const pData = pImg.data;
    for (let i = 0; i < pData.length; i += 4) {
      pData[i] = 104;
      pData[i + 1] = 107;
      pData[i + 2] = 136;
      pData[i + 3] = 255;
    }
    for (let i = 0; i < 3600; i++) {
      const idx = (((aRng() * 256) | 0) * 256 + ((aRng() * 256) | 0)) * 4;
      const d = aRng() > 0.5 ? 9 : -9;
      pData[idx] = Math.max(0, Math.min(255, pData[idx] + d));
      pData[idx + 1] = Math.max(0, Math.min(255, pData[idx + 1] + d));
      pData[idx + 2] = Math.max(0, Math.min(255, pData[idx + 2] + d));
    }
    pctx.putImageData(pImg, 0, 0);
  }
  const plainAsphaltTex = track(new THREE.CanvasTexture(plainAsphaltCanvas));
  plainAsphaltTex.colorSpace = THREE.SRGBColorSpace;
  plainAsphaltTex.wrapS = THREE.RepeatWrapping;
  plainAsphaltTex.wrapT = THREE.RepeatWrapping;
  plainAsphaltTex.repeat.set(2, 2);
  plainAsphaltTex.anisotropy = maxAnisotropy;

  intersectionAsphaltMat = track(
    new THREE.MeshStandardMaterial({
      map: plainAsphaltTex,
      roughness: 0.8,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Vast dark city under-ground plane centered dynamically under neighborhood
  cityGroundPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2400, 2400)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x1a192c,
        roughness: 0.94,
        metalness: 0.04,
      })
    )
  );
  cityGroundPlane.rotation.x = -Math.PI / 2;
  cityGroundPlane.position.y = -0.08;
  highwayGroup.add(cityGroundPlane);

  // Contact sparks, headlight, skid marks, tire smoke, and rain field
  const sparkGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.42));
  const sparkMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.frustumCulled = false;

  const initCol = new THREE.Color(0xffd35c);
  for (let i = 0; i < MAX_SPARKS; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.set(0.001, 0.001, 0.001);
    _dummy.updateMatrix();
    sparkMesh.setMatrixAt(i, _dummy.matrix);
    sparkMesh.setColorAt(i, initCol);
  }
  highwayGroup.add(sparkMesh);

  sparks = Array.from({ length: MAX_SPARKS }, () => ({
    active: false,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.4,
  }));

  bikeHeadlight = new THREE.SpotLight(0xf8fafc, 4.4, 52, 0.56, 1.0, 2.0);
  bikeHeadlight.position.set(5.5, 0.92, -48);
  bikeHeadlight.target.position.set(5.5, 0.1, -82);
  highwayGroup.add(bikeHeadlight);
  highwayGroup.add(bikeHeadlight.target);

  const skidGeo = track(new THREE.PlaneGeometry(0.26, 1.45));
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x07070c,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
  skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  skidMesh.frustumCulled = false;
  for (let i = 0; i < MAX_SKIDS; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    skidMesh.setMatrixAt(i, _dummy.matrix);
  }
  highwayGroup.add(skidMesh);

  const smokeGeo = track(new THREE.DodecahedronGeometry(0.32, 1));
  smokeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xdbe4f0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
  smokeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  smokeInst.frustumCulled = false;
  for (let i = 0; i < MAX_SMOKE; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    smokeInst.setMatrixAt(i, _dummy.matrix);
  }
  highwayGroup.add(smokeInst);

  smokePuffs = Array.from({ length: MAX_SMOKE }, () => ({
    active: false,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.6,
  }));

  const rainPositions = new Float32Array(RAIN_DROPS * 6);
  rainSeeds = new Float32Array(RAIN_DROPS * 3);
  for (let i = 0; i < RAIN_DROPS; i++) {
    rainSeeds[i * 3] = (Math.random() - 0.5) * 96;
    rainSeeds[i * 3 + 1] = Math.random() * 34;
    rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 96;
  }
  rainGeo = track(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = track(
    new THREE.LineBasicMaterial({
      color: 0xa5d8ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  rainLines.frustumCulled = false;
  highwayGroup.add(rainLines);
  };

  const ensureRoadGrid = () => {
    if (roadGridBuilt) return;
    roadGridBuilt = true;
    ensureHighwayBase();
    if (initialRoadStrip) {
      initialRoadStrip.visible = false;
    }

  /* ==========================================================================
     LANE DIRECTIONAL ARROWS & ZEBRA CROSSWALK MATERIALS
     ========================================================================== */
  const arrowCanvas = document.createElement('canvas');
  arrowCanvas.width = 512;
  arrowCanvas.height = 128;
  const actx = arrowCanvas.getContext('2d')!;
  actx.clearRect(0, 0, 512, 128);
  actx.fillStyle = 'rgba(240, 244, 255, 0.86)';

  const drawRoadArrow = (cx: number, type: 'straight' | 'left' | 'right') => {
    actx.save();
    actx.translate(cx, 68);
    // Shaft
    actx.fillRect(-5, -10, 10, 44);
    if (type === 'straight') {
      actx.beginPath();
      actx.moveTo(0, -44);
      actx.lineTo(-17, -10);
      actx.lineTo(17, -10);
      actx.closePath();
      actx.fill();
    } else {
      const dir = type === 'right' ? 1 : -1;
      actx.fillRect(dir > 0 ? -5 : -24, -18, 29, 10);
      actx.beginPath();
      actx.moveTo(dir * 38, -13);
      actx.lineTo(dir * 18, -28);
      actx.lineTo(dir * 18, 2);
      actx.closePath();
      actx.fill();
    }
    actx.restore();
  };
  // Right-hand 3 lanes of incoming approach (x from +1.8, +5.5, +9.2 mapped into half-road decal)
  drawRoadArrow(96, 'left');
  drawRoadArrow(256, 'straight');
  drawRoadArrow(416, 'right');

  const arrowTex = track(new THREE.CanvasTexture(arrowCanvas));
  arrowTex.colorSpace = THREE.SRGBColorSpace;
  arrowTex.anisotropy = maxAnisotropy;

  const arrowMat = track(
    new THREE.MeshBasicMaterial({
      map: arrowTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  const arrowDecalGeo = track(new THREE.PlaneGeometry(12.2, 6.2));

  const roadPaintMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xeaf0f6,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.28,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
    })
  );

  /* ==========================================================================
     3D TRAFFIC LIGHT MASTS & SYNCHRONIZED 4-WAY INTERSECTION POOL (5x5 = 25)
     ========================================================================== */
  const signalFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x222030,
      roughness: 0.55,
      metalness: 0.48,
      flatShading: true,
    })
  );
  lensOffMat = track(new THREE.MeshBasicMaterial({ color: 0x14121d }));
  lensRedOnMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2038').multiplyScalar(1.22) })
  );
  lensYellowOnMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbe0b').multiplyScalar(1.18) })
  );
  lensGreenOnMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#00f59b').multiplyScalar(1.18) })
  );

  const sigPoleGeo = track(new THREE.CylinderGeometry(0.15, 0.21, 7.2, 6));
  const sigBoomGeo = track(new THREE.CylinderGeometry(0.09, 0.12, 8.6, 6));
  const sigBoxHorizGeo = track(new THREE.BoxGeometry(1.56, 0.52, 0.34));
  const sigBoxVertGeo = track(new THREE.BoxGeometry(0.46, 1.38, 0.32));
  const sigLensGeo = track(new THREE.CircleGeometry(0.17, 12));
  const zebraStripeGeo = track(new THREE.PlaneGeometry(0.75, 3.8));
  const stopLineGeo = track(new THREE.PlaneGeometry(12.2, 0.56));
  const interSquareGeo = track(new THREE.PlaneGeometry(31.2, 31.2));

  // Procedural Granite & Concrete Sidewalk Paver Tile Texture (256x256 = 3.2m x 3.2m world tile grid)
  const SIDEWALK_UV_SCALE = 3.2;
  const sidewalkTileCanvas = document.createElement('canvas');
  sidewalkTileCanvas.width = 256;
  sidewalkTileCanvas.height = 256;
  {
    // Pure CPU ImageData generation avoids sctx.getImageData() synchronous GPU readback stall (~7.7s!)
    const sctx = sidewalkTileCanvas.getContext('2d')!;
    const sImg = sctx.createImageData(256, 256);
    const sData = sImg.data;
    const fillRectCpu = (x0: number, y0: number, rw: number, rh: number, r: number, g: number, b: number, a = 1) => {
      const xs = Math.max(0, x0 | 0);
      const ys = Math.max(0, y0 | 0);
      const xe = Math.min(256, (x0 + rw) | 0);
      const ye = Math.min(256, (y0 + rh) | 0);
      const invA = 1 - a;
      for (let y = ys; y < ye; y++) {
        let off = (y * 256 + xs) * 4;
        for (let x = xs; x < xe; x++) {
          if (a >= 1) {
            sData[off] = r;
            sData[off + 1] = g;
            sData[off + 2] = b;
            sData[off + 3] = 255;
          } else {
            sData[off] = Math.round(sData[off] * invA + r * a);
            sData[off + 1] = Math.round(sData[off + 1] * invA + g * a);
            sData[off + 2] = Math.round(sData[off + 2] * invA + b * a);
            sData[off + 3] = 255;
          }
          off += 4;
        }
      }
    };

    fillRectCpu(0, 0, 256, 256, 0x50, 0x53, 0x6d);

    const tRng = mulberry32(7331);
    const gridN = 4; // 4x4 pavers of 0.8m x 0.8m each
    const cellPx = 256 / gridN;
    for (let r = 0; r < gridN; r++) {
      const rowShift = (r % 2) * (cellPx * 0.5);
      for (let c = -1; c <= gridN; c++) {
        const x0 = c * cellPx + rowShift;
        const y0 = r * cellPx;
        const shade = Math.floor((tRng() - 0.5) * 14);
        const cr = Math.max(58, Math.min(112, 84 + shade));
        const cg = Math.max(60, Math.min(115, 87 + shade));
        const cb = Math.max(82, Math.min(138, 112 + shade));
        fillRectCpu(x0 + 2, y0 + 2, cellPx - 4, cellPx - 4, cr, cg, cb);

        // Subtle chamfered stone top bevel (softened to prevent mipmap shimmer at grazing angles)
        fillRectCpu(x0 + 2, y0 + 2, cellPx - 4, 2, 218, 226, 255, 0.08);
        fillRectCpu(x0 + 2, y0 + 2, 2, cellPx - 4, 218, 226, 255, 0.08);

        // Soft mortar joint shadow
        fillRectCpu(x0, y0, cellPx, 2, 28, 31, 46, 0.42);
        fillRectCpu(x0, y0, 2, cellPx, 28, 31, 46, 0.42);
      }
    }

    // Fine mineral speckle directly in CPU buffer
    for (let i = 0; i < 4000; i++) {
      const idx = (((tRng() * 256) | 0) * 256 + ((tRng() * 256) | 0)) * 4;
      const d = tRng() > 0.5 ? 8 : -8;
      sData[idx] = Math.max(0, Math.min(255, sData[idx] + d));
      sData[idx + 1] = Math.max(0, Math.min(255, sData[idx + 1] + d));
      sData[idx + 2] = Math.max(0, Math.min(255, sData[idx + 2] + d));
    }
    sctx.putImageData(sImg, 0, 0);
  }

  const sidewalkTileTex = track(new THREE.CanvasTexture(sidewalkTileCanvas));
  sidewalkTileTex.colorSpace = THREE.SRGBColorSpace;
  sidewalkTileTex.wrapS = THREE.RepeatWrapping;
  sidewalkTileTex.wrapT = THREE.RepeatWrapping;
  sidewalkTileTex.anisotropy = maxAnisotropy;

  blockPavingMat = track(
    new THREE.MeshStandardMaterial({
      map: sidewalkTileTex,
      roughness: 0.82,
      metalness: 0.08,
    })
  );

  const tactileRampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9a528,
      emissive: 0x4a3408,
      emissiveIntensity: 0.22,
      roughness: 0.68,
      metalness: 0.1,
    })
  );

  applyWorldBoxTopUvs = (boxGeo: THREE.BufferGeometry) => {
    const pos = boxGeo.attributes.position;
    const norm = boxGeo.attributes.normal;
    const uv = boxGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      if (norm.getY(i) > 0.5) {
        uv.setXY(
          i,
          pos.getX(i) / SIDEWALK_UV_SCALE,
          pos.getZ(i) / SIDEWALK_UV_SCALE
        );
      } else {
        uv.setXY(
          i,
          (pos.getX(i) + pos.getZ(i)) / SIDEWALK_UV_SCALE,
          pos.getY(i) / SIDEWALK_UV_SCALE
        );
      }
    }
    uv.needsUpdate = true;
  };

  const interCornerPlazaGeo = track(new THREE.BoxGeometry(15.52, 0.14, 15.52));
  applyWorldBoxTopUvs(interCornerPlazaGeo);
  const tactilePlateGeo = track(new THREE.BoxGeometry(3.4, 0.024, 0.92));

  // Matte dark steel material for flush avenue tramway rails & overhead contact wire (no harsh road glare)
  const tramSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475163,
      roughness: 0.9,
      metalness: 0.16,
      envMapIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );

  // Pre-merge all static intersection geometry into shared GPU buffers (cuts ~3,025 draw calls!)
  const {
    mergedInterCornersGeo,
    mergedInterTactileGeo,
    mergedInterPaintGeo,
    mergedInterArrowsGeo,
    mergedInterMastGeo,
    mergedLensNsRedGeo,
    mergedLensNsYellowGeo,
    mergedLensNsGreenGeo,
    mergedLensEwRedGeo,
    mergedLensEwYellowGeo,
    mergedLensEwGreenGeo,
    mergedInterTramNsGeo,
    mergedInterTramEwGeo,
  } = (() => {
    const cornerParts: THREE.BufferGeometry[] = [];
    const tactileParts: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cp = interCornerPlazaGeo.clone();
        cp.translate(sx * 22.46, 0.046, sz * 22.46);
        cornerParts.push(cp);

        const tA = tactilePlateGeo.clone();
        tA.translate(sx * 16.3, 0.114, sz * 15.18);
        tactileParts.push(tA);

        const tB = tactilePlateGeo.clone();
        tB.rotateY(Math.PI / 2);
        tB.translate(sx * 15.18, 0.114, sz * 16.3);
        tactileParts.push(tB);
      }
    }

    const paintParts: THREE.BufferGeometry[] = [];
    const arrowParts: THREE.BufferGeometry[] = [];
    const mastParts: THREE.BufferGeometry[] = [];
    const nsRedParts: THREE.BufferGeometry[] = [];
    const nsYellowParts: THREE.BufferGeometry[] = [];
    const nsGreenParts: THREE.BufferGeometry[] = [];
    const ewRedParts: THREE.BufferGeometry[] = [];
    const ewYellowParts: THREE.BufferGeometry[] = [];
    const ewGreenParts: THREE.BufferGeometry[] = [];

    const rotMat = new THREE.Matrix4();
    const pushArmPart = (
      target: THREE.BufferGeometry[],
      srcGeo: THREE.BufferGeometry,
      armRotY: number,
      setup: (g: THREE.BufferGeometry) => void
    ) => {
      const g = srcGeo.clone();
      setup(g);
      if (armRotY !== 0) {
        rotMat.makeRotationY(armRotY);
        g.applyMatrix4(rotMat);
      }
      target.push(g);
    };

    for (let arm = 0; arm < 4; arm++) {
      const armRotY = arm * (Math.PI / 2);
      const isNsAxis = arm % 2 === 0;

      for (let x = -12.6; x <= 12.61; x += 1.8) {
        pushArmPart(paintParts, zebraStripeGeo, armRotY, (g) => {
          g.rotateX(-Math.PI / 2);
          g.translate(x, 0.020, 16.2);
        });
      }

      pushArmPart(paintParts, stopLineGeo, armRotY, (g) => {
        g.rotateX(-Math.PI / 2);
        g.translate(7.1, 0.022, 19.2);
      });

      pushArmPart(arrowParts, arrowDecalGeo, armRotY, (g) => {
        g.rotateX(-Math.PI / 2);
        g.translate(7.1, 0.026, 29.5);
      });

      pushArmPart(mastParts, sigPoleGeo, armRotY, (g) => {
        g.translate(15.6, 3.6, -15.6);
      });
      pushArmPart(mastParts, sigBoomGeo, armRotY, (g) => {
        g.rotateZ(Math.PI / 2);
        g.translate(15.6 - 4.3, 6.85, -15.6);
      });

      const redList = isNsAxis ? nsRedParts : ewRedParts;
      const yelList = isNsAxis ? nsYellowParts : ewYellowParts;
      const grnList = isNsAxis ? nsGreenParts : ewGreenParts;

      for (const hx of [-5.8, -2.5]) {
        pushArmPart(mastParts, sigBoxHorizGeo, armRotY, (g) => {
          g.translate(15.6 + hx, 6.65, -15.6);
        });
        pushArmPart(redList, sigLensGeo, armRotY, (g) => {
          g.translate(15.6 + hx - 0.46, 6.65, -15.6 + 0.18);
        });
        pushArmPart(yelList, sigLensGeo, armRotY, (g) => {
          g.translate(15.6 + hx, 6.65, -15.6 + 0.18);
        });
        pushArmPart(grnList, sigLensGeo, armRotY, (g) => {
          g.translate(15.6 + hx + 0.46, 6.65, -15.6 + 0.18);
        });
      }

      pushArmPart(mastParts, sigBoxVertGeo, armRotY, (g) => {
        g.translate(15.6 - 0.32, 3.7, -15.6 + 0.16);
      });
      pushArmPart(redList, sigLensGeo, armRotY, (g) => {
        g.translate(15.6 - 0.32, 4.12, -15.6 + 0.33);
      });
      pushArmPart(yelList, sigLensGeo, armRotY, (g) => {
        g.translate(15.6 - 0.32, 3.7, -15.6 + 0.33);
      });
      pushArmPart(grnList, sigLensGeo, armRotY, (g) => {
        g.translate(15.6 - 0.32, 3.28, -15.6 + 0.33);
      });
    }

    // Flush intersection steel tram rails + dual trolleybus/tram overhead contact wires (y = 5.17m)
    const interTramNsParts: THREE.BufferGeometry[] = [];
    const interTramEwParts: THREE.BufferGeometry[] = [];
    for (const rx of [-2.32, -1.28, 1.28, 2.32]) {
      const rNs = new THREE.PlaneGeometry(0.11, 30.8);
      rNs.rotateX(-Math.PI / 2);
      rNs.translate(rx, 0.015, 0);
      interTramNsParts.push(rNs);

      const rEw = new THREE.PlaneGeometry(30.8, 0.11);
      rEw.rotateX(-Math.PI / 2);
      rEw.translate(0, 0.015, rx);
      interTramEwParts.push(rEw);
    }
    for (const wx of [-2.185, -1.415, 1.415, 2.185]) {
      const wNs = new THREE.BoxGeometry(0.026, 0.026, 30.8);
      wNs.translate(wx, 5.17, 0);
      interTramNsParts.push(wNs);

      const wEw = new THREE.BoxGeometry(30.8, 0.026, 0.026);
      wEw.translate(0, 5.17, wx);
      interTramEwParts.push(wEw);
    }
    for (const sz of [-15.1, 15.1]) {
      const spanNs = new THREE.BoxGeometry(31.2, 0.02, 0.02);
      spanNs.translate(0, 5.2, sz);
      interTramNsParts.push(spanNs);

      const spanEw = new THREE.BoxGeometry(0.02, 0.02, 31.2);
      spanEw.translate(sz, 5.2, 0);
      interTramEwParts.push(spanEw);
    }

    return {
      mergedInterCornersGeo: mergeStaticParts(cornerParts),
      mergedInterTactileGeo: mergeStaticParts(tactileParts),
      mergedInterPaintGeo: mergeStaticParts(paintParts),
      mergedInterArrowsGeo: mergeStaticParts(arrowParts),
      mergedInterMastGeo: mergeStaticParts(mastParts),
      mergedLensNsRedGeo: mergeStaticParts(nsRedParts),
      mergedLensNsYellowGeo: mergeStaticParts(nsYellowParts),
      mergedLensNsGreenGeo: mergeStaticParts(nsGreenParts),
      mergedLensEwRedGeo: mergeStaticParts(ewRedParts),
      mergedLensEwYellowGeo: mergeStaticParts(ewYellowParts),
      mergedLensEwGreenGeo: mergeStaticParts(ewGreenParts),
      mergedInterTramNsGeo: mergeStaticParts(interTramNsParts),
      mergedInterTramEwGeo: mergeStaticParts(interTramEwParts),
    };
  })();

  const createIntersectionCell = (): IntersectionCell => {
    const root = new THREE.Group();

    const plaza = new THREE.Mesh(interSquareGeo, intersectionAsphaltMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.009;
    root.add(plaza);

    const nsTramCrossMesh = new THREE.Mesh(mergedInterTramNsGeo, tramSteelMat);
    const ewTramCrossMesh = new THREE.Mesh(mergedInterTramEwGeo, tramSteelMat);

    root.add(
      new THREE.Mesh(mergedInterCornersGeo, blockPavingMat),
      new THREE.Mesh(mergedInterTactileGeo, tactileRampMat),
      new THREE.Mesh(mergedInterPaintGeo, roadPaintMat),
      new THREE.Mesh(mergedInterArrowsGeo, arrowMat),
      new THREE.Mesh(mergedInterMastGeo, signalFrameMat),
      nsTramCrossMesh,
      ewTramCrossMesh
    );

    const nsRedMesh = new THREE.Mesh(mergedLensNsRedGeo, lensOffMat);
    const nsYellowMesh = new THREE.Mesh(mergedLensNsYellowGeo, lensOffMat);
    const nsGreenMesh = new THREE.Mesh(mergedLensNsGreenGeo, lensOffMat);
    const ewRedMesh = new THREE.Mesh(mergedLensEwRedGeo, lensOffMat);
    const ewYellowMesh = new THREE.Mesh(mergedLensEwYellowGeo, lensOffMat);
    const ewGreenMesh = new THREE.Mesh(mergedLensEwGreenGeo, lensOffMat);
    root.add(nsRedMesh, nsYellowMesh, nsGreenMesh, ewRedMesh, ewYellowMesh, ewGreenMesh);

    highwayGroup.add(root);
    return {
      ix: 0,
      iz: 0,
      root,
      nsRedMesh,
      nsYellowMesh,
      nsGreenMesh,
      ewRedMesh,
      ewYellowMesh,
      ewGreenMesh,
      nsTramCrossMesh,
      ewTramCrossMesh,
    };
  };

  // 5x5 = 25 intersections covering ±520m in all 360° directions!
  const GRID_DIM = GRID_RADIUS * 2 + 1; // 5
  intersectionCells = Array.from(
    { length: GRID_DIM * GRID_DIM },
    () => createIntersectionCell()
  );

  /* ==========================================================================
     CURVING BOULEVARD ROAD SEGMENTS + RAISED CURBS + CANTILEVERED STREETLAMPS
     (20 N-S segments + 20 E-W segments, updated ONLY when crossing a 260m cell!)
     ========================================================================== */
  const SEG_LENGTH = CITY_BLOCK_PITCH - 30; // 230m between intersection plazas
  const SEG_DIVS = 52;
  const APRON_DIVS = 44;

  const curbMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.66,
      metalness: 0.14,
    })
  );

  // Build 3D bevelled granite curb strip (4 cross-section vertices per row: gutter -> front lip -> back top -> skirt)
  const createCurbStripGeometry = (
    isNs: boolean,
    side: -1 | 1,
    divs: number
  ): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    const rows = divs + 1;
    const vertCount = rows * 4;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    const flipWinding = isNs ? side < 0 : side > 0;
    for (let k = 0; k < divs; k++) {
      for (let j = 0; j < 3; j++) {
        const r0 = k * 4 + j;
        const r1 = (k + 1) * 4 + j;
        const r0Next = r0 + 1;
        const r1Next = r1 + 1;
        if (flipWinding) {
          indices.push(r0, r0Next, r1, r1, r0Next, r1Next);
        } else {
          indices.push(r0, r1, r0Next, r1, r1Next, r0Next);
        }
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return track(geo);
  };

  // Build curved tiled sidewalk apron bridging road curb (cx ± 14.72) cleanly to block island (grid*260 ± 30.18)
  const createSidewalkApronGeometry = (
    isNs: boolean,
    side: -1 | 1,
    divs: number
  ): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    const rows = divs + 1;
    const vertCount = rows * 2;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let v = 0; v < vertCount; v++) {
      normals[v * 3 + 1] = 1;
    }

    const flipWinding = isNs ? side < 0 : side > 0;
    for (let k = 0; k < divs; k++) {
      const r0 = k * 2;
      const r1 = (k + 1) * 2;
      const r0Out = r0 + 1;
      const r1Out = r1 + 1;
      if (flipWinding) {
        indices.push(r0, r0Out, r1, r1, r0Out, r1Out);
      } else {
        indices.push(r0, r1, r0Out, r1, r1Out, r0Out);
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return track(geo);
  };

  const lampPoleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b3852,
      roughness: 0.58,
      metalness: 0.42,
      flatShading: true,
    })
  );
  const lampBulbMat = track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe2a8').multiplyScalar(1.06),
    })
  );

  const poleGeo = track(new THREE.CylinderGeometry(0.13, 0.2, 8.2, 6));
  const armGeo = track(new THREE.BoxGeometry(3.0, 0.15, 0.16));
  const bulbGeo = track(new THREE.PlaneGeometry(0.84, 0.36));

  // Warm Sodium-Amber Streetlamp Asphalt Light Pool + Overhead Fixture Atmospheric Cone
  const lampPoolCanvas = document.createElement('canvas');
  lampPoolCanvas.width = 128;
  lampPoolCanvas.height = 128;
  {
    const lctx = lampPoolCanvas.getContext('2d')!;
    lctx.clearRect(0, 0, 128, 128);
    const lg = lctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    lg.addColorStop(0.0, 'rgba(255, 224, 155, 0.36)');
    lg.addColorStop(0.38, 'rgba(251, 191, 36, 0.16)');
    lg.addColorStop(0.74, 'rgba(245, 158, 11, 0.05)');
    lg.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');
    lctx.fillStyle = lg;
    lctx.fillRect(0, 0, 128, 128);
  }
  const lampPoolTex = track(new THREE.CanvasTexture(lampPoolCanvas));
  lampPoolTex.colorSpace = THREE.SRGBColorSpace;
  lampPoolTex.anisotropy = Math.min(4, maxAnisotropy);
  lampPoolMat = track(
    new THREE.MeshBasicMaterial({
      map: lampPoolTex,
      transparent: true,
      opacity: 0.22,
      blending: THREE.NormalBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const lampPoolGeo = track(new THREE.PlaneGeometry(16.0, 21.5));
  lampPoolGeo.rotateX(-Math.PI / 2);

  const { mergedLampPoleGeo, mergedLampBulbGeo, mergedLampPoolGeo } = (() => {
    const poleParts: THREE.BufferGeometry[] = [];
    const bulbParts: THREE.BufferGeometry[] = [];
    const poolParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const px = side * (ROAD_WIDTH / 2 + 1.9);
      const bulbX = px - side * 2.7;

      const p = poleGeo.clone();
      p.translate(px, 0.12 + 4.1, 0);
      poleParts.push(p);

      const a = armGeo.clone();
      a.translate(px - side * 1.4, 0.12 + 8.05, 0);
      poleParts.push(a);

      const b = bulbGeo.clone();
      b.rotateX(Math.PI / 2);
      b.translate(bulbX, 0.12 + 7.92, 0);
      bulbParts.push(b);

      const pl = lampPoolGeo.clone();
      pl.translate(px - side * 5.2, 0.023, 0);
      poolParts.push(pl);
    }
    return {
      mergedLampPoleGeo: mergeStaticParts(poleParts),
      mergedLampBulbGeo: mergeStaticParts(bulbParts),
      mergedLampPoolGeo: mergeStaticParts(poolParts),
    };
  })();

  const mergedTramCrossSpanGeo = (() => {
    const spanParts: THREE.BufferGeometry[] = [];
    const cable = new THREE.BoxGeometry(ROAD_WIDTH + 3.8, 0.02, 0.02);
    cable.translate(0, 5.2, 0);
    spanParts.push(cable);
    for (const wx of [-2.185, -1.415, 1.415, 2.185]) {
      const ins = new THREE.BoxGeometry(0.055, 0.075, 0.055);
      ins.translate(wx, 5.185, 0);
      spanParts.push(ins);
    }
    return mergeStaticParts(spanParts);
  })();

  const makeLampPair = (): { group: THREE.Group; tramSpanMesh: THREE.Mesh } => {
    const g = new THREE.Group();
    const tramSpanMesh = new THREE.Mesh(mergedTramCrossSpanGeo, tramSteelMat);
    tramSpanMesh.visible = false;
    g.add(
      new THREE.Mesh(mergedLampPoleGeo, lampPoleMat),
      new THREE.Mesh(mergedLampBulbGeo, lampBulbMat),
      new THREE.Mesh(mergedLampPoolGeo, lampPoolMat),
      tramSpanMesh
    );
    return { group: g, tramSpanMesh };
  };

  // Single-draw-call merged ribbon buffer for 4 flush steel tram rails (±2.32, ±1.28),
  // 2 dedicated tram-corridor boundary stripes (±3.48m separating rails from car lanes),
  // + 4 dual overhead contact wires (-2.185, -1.415, +1.415, +2.185 at y = 5.17m) matching roof collector poles ("рожки")!
  const TRAM_RIBBON_OFFSETS: ReadonlyArray<{ lat: number; halfW: number; y: number }> = [
    { lat: -3.48, halfW: 0.075, y: 0.017 },
    { lat: -2.32, halfW: 0.055, y: 0.015 },
    { lat: -1.28, halfW: 0.055, y: 0.015 },
    { lat: 1.28, halfW: 0.055, y: 0.015 },
    { lat: 2.32, halfW: 0.055, y: 0.015 },
    { lat: 3.48, halfW: 0.075, y: 0.017 },
    { lat: -2.185, halfW: 0.016, y: 5.17 },
    { lat: -1.415, halfW: 0.016, y: 5.17 },
    { lat: 1.415, halfW: 0.016, y: 5.17 },
    { lat: 2.185, halfW: 0.016, y: 5.17 },
  ];
  const TRAM_SEG_DIVS = 26;

  const createTramwayRibbonGeometry = (divs: number): THREE.BufferGeometry => {
    const geo = new THREE.BufferGeometry();
    const rows = divs + 1;
    const stripCount = TRAM_RIBBON_OFFSETS.length;
    const vertCount = stripCount * rows * 2;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    for (let v = 0; v < vertCount; v++) {
      normals[v * 3 + 1] = 1;
    }

    for (let s = 0; s < stripCount; s++) {
      const sBase = s * rows * 2;
      for (let k = 0; k < divs; k++) {
        const r0 = sBase + k * 2;
        const r1 = sBase + (k + 1) * 2;
        // Double-sided or upward facing (+Y normal: counter-clockwise in XZ when viewed from +Y)
        indices.push(r0, r1, r0 + 1, r1, r1 + 1, r0 + 1);
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return track(geo);
  };

  const sharedBridgeSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.68,
      side: THREE.DoubleSide,
    })
  );
  const sharedBridgeTrimMat = track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38bdf8').multiplyScalar(1.12),
    })
  );
  const sharedBridgePylonAmberMat = track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fbbf24').multiplyScalar(1.14),
    })
  );
  const sharedBridgeTowerLegGeo = track(new THREE.BoxGeometry(1.15, 16.5, 1.35));
  const sharedBridgeCrossBeamGeo = track(new THREE.BoxGeometry(31.2, 1.25, 1.45));
  const sharedBridgeBeaconStripGeo = track(new THREE.BoxGeometry(0.18, 12.8, 0.24));
  const sharedBridgeCableGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 1, 5));
  const sharedBridgeArchLampGeo = track(new THREE.BoxGeometry(28.4, 0.28, 0.28));

  const createRoadSegmentSlot = (isNs: boolean): RoadSegmentSlot => {
    const group = new THREE.Group();

    const roadGeo = track(
      isNs
        ? new THREE.PlaneGeometry(ROAD_WIDTH, SEG_LENGTH, 1, SEG_DIVS)
        : new THREE.PlaneGeometry(SEG_LENGTH, ROAD_WIDTH, SEG_DIVS, 1)
    );
    roadGeo.rotateX(-Math.PI / 2);

    // For E-W segments, transpose UVs so lane markings & yellow divider run East-West!
    if (!isNs) {
      const uv = roadGeo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const uOld = uv.getX(i);
        const vOld = uv.getY(i);
        uv.setXY(i, vOld, uOld);
      }
    }

    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.y = 0.002;
    group.add(roadMesh);

    const tramRailsGeo = createTramwayRibbonGeometry(TRAM_SEG_DIVS);
    const tramRailsMesh = new THREE.Mesh(tramRailsGeo, tramSteelMat);
    tramRailsMesh.visible = false;
    group.add(tramRailsMesh);

    const curbLeftGeo = createCurbStripGeometry(isNs, -1, SEG_DIVS);
    const curbLeftMesh = new THREE.Mesh(curbLeftGeo, curbMat);
    group.add(curbLeftMesh);

    const curbRightGeo = createCurbStripGeometry(isNs, 1, SEG_DIVS);
    const curbRightMesh = new THREE.Mesh(curbRightGeo, curbMat);
    group.add(curbRightMesh);

    const apronLeftGeo = createSidewalkApronGeometry(isNs, -1, APRON_DIVS);
    const apronLeftMesh = new THREE.Mesh(apronLeftGeo, blockPavingMat);
    group.add(apronLeftMesh);

    const apronRightGeo = createSidewalkApronGeometry(isNs, 1, APRON_DIVS);
    const apronRightMesh = new THREE.Mesh(apronRightGeo, blockPavingMat);
    group.add(apronRightMesh);

    const lamps: THREE.Group[] = [];
    const lampTramSpans: THREE.Mesh[] = [];
    for (let l = 0; l < 4; l++) {
      const lp = makeLampPair();
      if (!isNs) lp.group.rotation.y = Math.PI / 2;
      group.add(lp.group);
      lamps.push(lp.group);
      lampTramSpans.push(lp.tramSpanMesh);
    }

    let bridgeDeckGroup: THREE.Group | undefined;
    let bridgeGuardGeo: THREE.BufferGeometry | undefined;
    let bridgePylons: THREE.Group[] | undefined;

    if (isNs) {
      bridgeDeckGroup = new THREE.Group();
      bridgeDeckGroup.visible = false;

      // Guardrails & bridge deck girder ribbons along both edges of the elevated bridge
      const rows = SEG_DIVS + 1;
      bridgeGuardGeo = track(new THREE.BufferGeometry());
      const gVerts = rows * 4; // 2 strips (left & right rail + soffit)
      const gPos = new Float32Array(gVerts * 3);
      const gIndices: number[] = [];
      for (let k = 0; k < SEG_DIVS; k++) {
        const l0 = k * 4;
        const l1 = (k + 1) * 4;
        // Left vertical face
        gIndices.push(l0, l0 + 1, l1, l1, l0 + 1, l1 + 1);
        // Right vertical face
        gIndices.push(l0 + 2, l1 + 2, l0 + 3, l1 + 2, l1 + 3, l0 + 3);
      }
      bridgeGuardGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
      bridgeGuardGeo.setIndex(gIndices);

      const guardMesh = new THREE.Mesh(bridgeGuardGeo, sharedBridgeSteelMat);
      bridgeDeckGroup.add(guardMesh);

      // Build 2 Cable-Stayed Arch Pylon Portal Pairs (at localZ = -34m and +34m)
      bridgePylons = [];
      for (const localZAnchor of [-34, 34]) {
        const pylon = new THREE.Group();
        pylon.position.set(0, 0, localZAnchor);
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(sharedBridgeTowerLegGeo, sharedBridgeSteelMat);
          leg.position.set(side * 15.2, 6.2, 0);
          pylon.add(leg);

          const strip = new THREE.Mesh(sharedBridgeBeaconStripGeo, sharedBridgeTrimMat);
          strip.position.set(side * 14.58, 6.8, 0);
          pylon.add(strip);

          // 4 diagonal stay cables radiating from pylon top down to deck edge
          for (const dzSpan of [-26, -14, 14, 26]) {
            const topY = 13.6;
            const botY = 0.85;
            const dy = topY - botY;
            const len = Math.hypot(dy, dzSpan);
            const cable = new THREE.Mesh(sharedBridgeCableGeo, sharedBridgeTrimMat);
            cable.scale.set(1, len, 1);
            cable.position.set(side * 14.95, (topY + botY) * 0.5, dzSpan * 0.5);
            cable.rotation.x = Math.atan2(dzSpan, dy);
            pylon.add(cable);
          }
        }
        const topCross = new THREE.Mesh(sharedBridgeCrossBeamGeo, sharedBridgeSteelMat);
        topCross.position.set(0, 14.2, 0);
        pylon.add(topCross);

        const archLamp = new THREE.Mesh(
          sharedBridgeArchLampGeo,
          sharedBridgePylonAmberMat
        );
        archLamp.position.set(0, 13.55, 0);
        pylon.add(archLamp);

        bridgeDeckGroup.add(pylon);
        bridgePylons.push(pylon);
      }
      group.add(bridgeDeckGroup);
    }

    highwayGroup.add(group);
    return {
      group,
      roadGeo,
      curbLeftGeo,
      curbRightGeo,
      apronLeftGeo,
      apronRightGeo,
      apronLeftMesh,
      apronRightMesh,
      tramRailsGeo,
      tramRailsMesh,
      lamps,
      lampTramSpans,
      bridgeDeckGroup,
      bridgeGuardGeo,
      bridgePylons,
    };
  };

  // 5 columns x 4 Z-spans = 20 N-S segments; 4 X-spans x 5 rows = 20 E-W segments
  nsSegments = Array.from({ length: 20 }, () =>
    createRoadSegmentSlot(true)
  );
  ewSegments = Array.from({ length: 20 }, () =>
    createRoadSegmentSlot(false)
  );

  const writeCurbRowColors = (
    cCol: THREE.BufferAttribute,
    baseV: number,
    ramp: number
  ) => {
    const isTransition = ramp > 0.12 && ramp < 0.88;
    const topR = isTransition ? 0.66 : 0.45 + ramp * 0.08;
    const topG = isTransition ? 0.56 : 0.47 + ramp * 0.08;
    const topB = isTransition ? 0.34 : 0.58 + ramp * 0.06;

    cCol.setXYZ(baseV + 0, 0.25, 0.26, 0.34);
    cCol.setXYZ(baseV + 1, topR * 1.06, topG * 1.06, topB * 1.04);
    cCol.setXYZ(baseV + 2, topR * 0.94, topG * 0.94, topB * 0.96);
    cCol.setXYZ(baseV + 3, 0.34, 0.35, 0.45);
  };

  shapeNsSegment = (slot: RoadSegmentSlot, ix: number, segIz: number) => {
    const zMid = (segIz + 0.5) * CITY_BLOCK_PITCH;
    const baseGridX = ix * CITY_BLOCK_PITCH;
    slot.group.position.set(0, 0, zMid);

    const rPos = slot.roadGeo.attributes.position as THREE.BufferAttribute;
    const cLPos = slot.curbLeftGeo.attributes.position as THREE.BufferAttribute;
    const cLCol = slot.curbLeftGeo.attributes.color as THREE.BufferAttribute;
    const cRPos = slot.curbRightGeo.attributes.position as THREE.BufferAttribute;
    const cRCol = slot.curbRightGeo.attributes.color as THREE.BufferAttribute;
    const halfW = ROAD_WIDTH / 2;

    const isBridgeSeg = segIz === CANAL_BLOCK_Z;
    const rows = SEG_DIVS + 1;
    for (let k = 0; k < rows; k++) {
      const iRoad = k * 2;
      const localZ = rPos.getZ(iRoad);
      const wz = zMid + localZ;
      const cx = evalNsRoadAtZ(ix, wz).centerX;
      const bridgeY = isBridgeSeg ? evalNsBridgeProfileAtZ(wz).elevationY : 0;

      rPos.setX(iRoad, cx - halfW);
      rPos.setY(iRoad, bridgeY);
      rPos.setX(iRoad + 1, cx + halfW);
      rPos.setY(iRoad + 1, bridgeY);

      const ramp = isBridgeSeg ? 0 : getSegmentRampFactor(localZ);
      const curbTopY = bridgeY + 0.132 * (1 - ramp) + 0.022 * ramp;
      const skirtY = bridgeY + 0.118 * (1 - ramp * 0.72);
      const vBase = k * 4;

      cLPos.setXYZ(vBase + 0, cx - 13.98, bridgeY + 0.004, localZ);
      cLPos.setXYZ(vBase + 1, cx - 14.13, curbTopY, localZ);
      cLPos.setXYZ(vBase + 2, cx - 14.72, curbTopY, localZ);
      cLPos.setXYZ(vBase + 3, cx - 14.76, skirtY, localZ);
      writeCurbRowColors(cLCol, vBase, ramp);

      cRPos.setXYZ(vBase + 0, cx + 13.98, bridgeY + 0.004, localZ);
      cRPos.setXYZ(vBase + 1, cx + 14.13, curbTopY, localZ);
      cRPos.setXYZ(vBase + 2, cx + 14.72, curbTopY, localZ);
      cRPos.setXYZ(vBase + 3, cx + 14.76, skirtY, localZ);
      writeCurbRowColors(cRCol, vBase, ramp);
    }
    rPos.needsUpdate = true;
    cLPos.needsUpdate = true;
    cLCol.needsUpdate = true;
    cRPos.needsUpdate = true;
    cRCol.needsUpdate = true;
    slot.roadGeo.computeVertexNormals();
    slot.roadGeo.computeBoundingSphere();
    slot.curbLeftGeo.computeVertexNormals();
    slot.curbLeftGeo.computeBoundingSphere();
    slot.curbRightGeo.computeVertexNormals();
    slot.curbRightGeo.computeBoundingSphere();

    // Flush Grooved Steel Tramway Rails + Dual Overhead Contact Wires on Select Sparse Tram Corridors!
    const hasTram = hasTramLine('ns', ix);
    slot.tramRailsMesh.visible = hasTram;
    for (let l = 0; l < slot.lampTramSpans.length; l++) {
      slot.lampTramSpans[l].visible = hasTram;
    }
    if (hasTram) {
      const tPos = slot.tramRailsGeo.attributes.position as THREE.BufferAttribute;
      const tRows = TRAM_SEG_DIVS + 1;
      for (let k = 0; k < tRows; k++) {
        const localZ = -SEG_LENGTH * 0.5 + (k / TRAM_SEG_DIVS) * SEG_LENGTH;
        const wz = zMid + localZ;
        const cx = evalNsRoadAtZ(ix, wz).centerX;
        const bridgeY = isBridgeSeg ? evalNsBridgeProfileAtZ(wz).elevationY : 0;
        for (let s = 0; s < TRAM_RIBBON_OFFSETS.length; s++) {
          const spec = TRAM_RIBBON_OFFSETS[s];
          const v = s * tRows * 2 + k * 2;
          tPos.setXYZ(v, cx + spec.lat - spec.halfW, bridgeY + spec.y, localZ);
          tPos.setXYZ(v + 1, cx + spec.lat + spec.halfW, bridgeY + spec.y, localZ);
        }
      }
      tPos.needsUpdate = true;
      slot.tramRailsGeo.computeBoundingSphere();
    }

    // Bridge Superstructure vs Normal Urban Sidewalk Aprons
    slot.apronLeftMesh.visible = !isBridgeSeg;
    slot.apronRightMesh.visible = !isBridgeSeg;
    if (slot.bridgeDeckGroup) {
      slot.bridgeDeckGroup.visible = isBridgeSeg;
      if (isBridgeSeg && slot.bridgeGuardGeo) {
        const gPos = slot.bridgeGuardGeo.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < rows; k++) {
          const iRoad = k * 2;
          const localZ = rPos.getZ(iRoad);
          const wz = zMid + localZ;
          const cx = evalNsRoadAtZ(ix, wz).centerX;
          const by = evalNsBridgeProfileAtZ(wz).elevationY;
          const vb = k * 4;
          gPos.setXYZ(vb + 0, cx - 14.78, by - 1.15, localZ);
          gPos.setXYZ(vb + 1, cx - 14.78, by + 1.05, localZ);
          gPos.setXYZ(vb + 2, cx + 14.78, by - 1.15, localZ);
          gPos.setXYZ(vb + 3, cx + 14.78, by + 1.05, localZ);
        }
        gPos.needsUpdate = true;
        slot.bridgeGuardGeo.computeVertexNormals();
        slot.bridgeGuardGeo.computeBoundingSphere();

        if (slot.bridgePylons) {
          for (const pylon of slot.bridgePylons) {
            const pWz = zMid + pylon.position.z;
            const pCx = evalNsRoadAtZ(ix, pWz).centerX;
            const pBy = evalNsBridgeProfileAtZ(pWz).elevationY;
            pylon.position.x = pCx;
            pylon.position.y = pBy;
          }
        }
      }
    }

    if (!isBridgeSeg) {
      // Shape Left & Right Curved Tiled Sidewalk Aprons (localZ in [-100..+100], zero dark gaps!)
      const aLPos = slot.apronLeftGeo.attributes.position as THREE.BufferAttribute;
      const aLUv = slot.apronLeftGeo.attributes.uv as THREE.BufferAttribute;
      const aRPos = slot.apronRightGeo.attributes.position as THREE.BufferAttribute;
      const aRUv = slot.apronRightGeo.attributes.uv as THREE.BufferAttribute;
      const apronRows = APRON_DIVS + 1;
      for (let k = 0; k < apronRows; k++) {
        const localZ = -100 + (k / APRON_DIVS) * 200;
        const wz = zMid + localZ;
        const cx = evalNsRoadAtZ(ix, wz).centerX;
        const ramp = getSegmentRampFactor(localZ);
        const innerY = 0.117 * (1 - ramp * 0.72);
        const outerY = 0.118;
        const vi = k * 2;

        const lxIn = cx - 14.72;
        const lxOut = baseGridX - 30.18;
        aLPos.setXYZ(vi, lxIn, innerY, localZ);
        aLPos.setXYZ(vi + 1, lxOut, outerY, localZ);
        aLUv.setXY(vi, lxIn / SIDEWALK_UV_SCALE, wz / SIDEWALK_UV_SCALE);
        aLUv.setXY(vi + 1, lxOut / SIDEWALK_UV_SCALE, wz / SIDEWALK_UV_SCALE);

        const rxIn = cx + 14.72;
        const rxOut = baseGridX + 30.18;
        aRPos.setXYZ(vi, rxIn, innerY, localZ);
        aRPos.setXYZ(vi + 1, rxOut, outerY, localZ);
        aRUv.setXY(vi, rxIn / SIDEWALK_UV_SCALE, wz / SIDEWALK_UV_SCALE);
        aRUv.setXY(vi + 1, rxOut / SIDEWALK_UV_SCALE, wz / SIDEWALK_UV_SCALE);
      }
      aLPos.needsUpdate = true;
      aLUv.needsUpdate = true;
      aRPos.needsUpdate = true;
      aRUv.needsUpdate = true;
      slot.apronLeftGeo.computeBoundingSphere();
      slot.apronRightGeo.computeBoundingSphere();
    }

    for (let l = 0; l < slot.lamps.length; l++) {
      const localX = -84 + l * 56;
      const wz = zMid + localX;
      const ev = evalNsRoadAtZ(ix, wz);
      const bridgeY = isBridgeSeg ? evalNsBridgeProfileAtZ(wz).elevationY : 0;
      slot.lamps[l].position.set(ev.centerX, bridgeY, localX);
      slot.lamps[l].rotation.y = Math.atan(ev.dxdz);
    }
  };

  shapeEwSegment = (slot: RoadSegmentSlot, segIx: number, iz: number) => {
    const xMid = (segIx + 0.5) * CITY_BLOCK_PITCH;
    const baseGridZ = iz * CITY_BLOCK_PITCH;
    slot.group.position.set(xMid, 0, 0);

    const rPos = slot.roadGeo.attributes.position as THREE.BufferAttribute;
    const cLPos = slot.curbLeftGeo.attributes.position as THREE.BufferAttribute;
    const cLCol = slot.curbLeftGeo.attributes.color as THREE.BufferAttribute;
    const cRPos = slot.curbRightGeo.attributes.position as THREE.BufferAttribute;
    const cRCol = slot.curbRightGeo.attributes.color as THREE.BufferAttribute;
    const halfW = ROAD_WIDTH / 2;

    const cols = SEG_DIVS + 1;
    for (let col = 0; col < cols; col++) {
      const iTop = col;
      const iBot = cols + col;
      const localX = rPos.getX(iTop);
      const wx = xMid + localX;
      const cz = evalEwRoadAtX(iz, wx).centerZ;

      rPos.setZ(iTop, cz - halfW);
      rPos.setZ(iBot, cz + halfW);

      const ramp = getSegmentRampFactor(localX);
      const curbTopY = 0.132 * (1 - ramp) + 0.022 * ramp;
      const skirtY = 0.118 * (1 - ramp * 0.72);
      const vBase = col * 4;

      cLPos.setXYZ(vBase + 0, localX, 0.004, cz - 13.98);
      cLPos.setXYZ(vBase + 1, localX, curbTopY, cz - 14.13);
      cLPos.setXYZ(vBase + 2, localX, curbTopY, cz - 14.72);
      cLPos.setXYZ(vBase + 3, localX, skirtY, cz - 14.76);
      writeCurbRowColors(cLCol, vBase, ramp);

      cRPos.setXYZ(vBase + 0, localX, 0.004, cz + 13.98);
      cRPos.setXYZ(vBase + 1, localX, curbTopY, cz + 14.13);
      cRPos.setXYZ(vBase + 2, localX, curbTopY, cz + 14.72);
      cRPos.setXYZ(vBase + 3, localX, skirtY, cz + 14.76);
      writeCurbRowColors(cRCol, vBase, ramp);
    }
    rPos.needsUpdate = true;
    cLPos.needsUpdate = true;
    cLCol.needsUpdate = true;
    cRPos.needsUpdate = true;
    cRCol.needsUpdate = true;
    slot.roadGeo.computeBoundingSphere();
    slot.curbLeftGeo.computeVertexNormals();
    slot.curbLeftGeo.computeBoundingSphere();
    slot.curbRightGeo.computeVertexNormals();
    slot.curbRightGeo.computeBoundingSphere();

    // Flush Grooved Steel Tramway Rails + Dual Overhead Contact Wires on Select Sparse E-W Tram Corridors!
    const hasTram = hasTramLine('ew', iz);
    slot.tramRailsMesh.visible = hasTram;
    for (let l = 0; l < slot.lampTramSpans.length; l++) {
      slot.lampTramSpans[l].visible = hasTram;
    }
    if (hasTram) {
      const tPos = slot.tramRailsGeo.attributes.position as THREE.BufferAttribute;
      const tRows = TRAM_SEG_DIVS + 1;
      for (let k = 0; k < tRows; k++) {
        const localX = -SEG_LENGTH * 0.5 + (k / TRAM_SEG_DIVS) * SEG_LENGTH;
        const cz = evalEwRoadAtX(iz, xMid + localX).centerZ;
        for (let s = 0; s < TRAM_RIBBON_OFFSETS.length; s++) {
          const spec = TRAM_RIBBON_OFFSETS[s];
          const v = s * tRows * 2 + k * 2;
          // Ensure CCW winding from +Y: at k increasing (+X), v0 at +halfW, v1 at -halfW
          tPos.setXYZ(v, localX, spec.y, cz + spec.lat + spec.halfW);
          tPos.setXYZ(v + 1, localX, spec.y, cz + spec.lat - spec.halfW);
        }
      }
      tPos.needsUpdate = true;
      slot.tramRailsGeo.computeBoundingSphere();
    }

    // Shape Top & Bottom Curved Tiled Sidewalk Aprons (localX in [-100..+100])
    const aLPos = slot.apronLeftGeo.attributes.position as THREE.BufferAttribute;
    const aLUv = slot.apronLeftGeo.attributes.uv as THREE.BufferAttribute;
    const aRPos = slot.apronRightGeo.attributes.position as THREE.BufferAttribute;
    const aRUv = slot.apronRightGeo.attributes.uv as THREE.BufferAttribute;
    const apronRows = APRON_DIVS + 1;
    for (let k = 0; k < apronRows; k++) {
      const localX = -100 + (k / APRON_DIVS) * 200;
      const wx = xMid + localX;
      const cz = evalEwRoadAtX(iz, wx).centerZ;
      const ramp = getSegmentRampFactor(localX);
      const innerY = 0.114 * (1 - ramp * 0.72);
      const outerY = 0.115;
      const vi = k * 2;

      const lzIn = cz - 14.72;
      const lzOut = baseGridZ - 30.18;
      aLPos.setXYZ(vi, localX, innerY, lzIn);
      aLPos.setXYZ(vi + 1, localX, outerY, lzOut);
      aLUv.setXY(vi, wx / SIDEWALK_UV_SCALE, lzIn / SIDEWALK_UV_SCALE);
      aLUv.setXY(vi + 1, wx / SIDEWALK_UV_SCALE, lzOut / SIDEWALK_UV_SCALE);

      const rzIn = cz + 14.72;
      const rzOut = baseGridZ + 30.18;
      aRPos.setXYZ(vi, localX, innerY, rzIn);
      aRPos.setXYZ(vi + 1, localX, outerY, rzOut);
      aRUv.setXY(vi, wx / SIDEWALK_UV_SCALE, rzIn / SIDEWALK_UV_SCALE);
      aRUv.setXY(vi + 1, wx / SIDEWALK_UV_SCALE, rzOut / SIDEWALK_UV_SCALE);
    }
    aLPos.needsUpdate = true;
    aLUv.needsUpdate = true;
    aRPos.needsUpdate = true;
    aRUv.needsUpdate = true;
    slot.apronLeftGeo.computeBoundingSphere();
    slot.apronRightGeo.computeBoundingSphere();

    for (let l = 0; l < slot.lamps.length; l++) {
      const localX = -84 + l * 56;
      const wx = xMid + localX;
      const ev = evalEwRoadAtX(iz, wx);
      slot.lamps[l].position.set(localX, 0, ev.centerZ);
      slot.lamps[l].rotation.y = Math.PI / 2 - Math.atan(ev.dzdx);
    }
  };
  }; // end ensureRoadGrid

  /* ==========================================================================
     20 UNIQUE NON-REPEATING BUILDING ARCHETYPES ACROSS SPACIOUS URBAN BLOCKS!
     (Deferred post-Garage for instant Frame 1!)
     ========================================================================== */
  let buildingWindowMat!: THREE.MeshStandardMaterial;
  let solidArchMat!: THREE.MeshStandardMaterial;
  let parkingAsphaltMat!: THREE.MeshStandardMaterial;
  let venueAtlasMat!: THREE.MeshStandardMaterial;
  let graffitiDecalMat!: THREE.MeshStandardMaterial;
  let billboardAdMat!: THREE.MeshStandardMaterial;
  let cityAccentMat!: THREE.MeshBasicMaterial;
  let blockIslandGeo!: THREE.BoxGeometry;
  let placeholderQuadGeo!: THREE.PlaneGeometry;

  const ensureBuildingMaterials = () => {
    if (buildingMaterialsBuilt) return;
    buildingMaterialsBuilt = true;
    ensureRoadGrid();

  const winCanvas = document.createElement('canvas');
  winCanvas.width = 512;
  winCanvas.height = 512;
  const wctx = winCanvas.getContext('2d');
  if (wctx) {
    wctx.fillStyle = '#0c0b16';
    wctx.fillRect(0, 0, 512, 512);
    wctx.fillStyle = '#131124';
    for (let r = 0; r < 8; r++) {
      wctx.fillRect(0, r * 64, 512, 8);
    }
    const wRng = mulberry32(5);
    const warmWindows = ['#ffcf7a', '#ffe2a8', '#ffb35c'];
    const coolWindows = ['#8fd8ff', '#b7c6ff', '#d7a8ff'];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const roll = wRng();
        const wx = c * 64 + 10;
        const wy = r * 64 + 13;
        const ww = 44;
        const wh = 36;
        if (roll < 0.42) {
          wctx.fillStyle = '#161527';
          wctx.fillRect(wx, wy, ww, wh);
        } else {
          const baseCol =
            roll < 0.8
              ? warmWindows[Math.floor(wRng() * warmWindows.length)]
              : coolWindows[Math.floor(wRng() * coolWindows.length)];
          wctx.fillStyle = baseCol;
          wctx.fillRect(wx, wy, ww, wh);
          wctx.fillStyle = 'rgba(18, 16, 36, 0.24)';
          wctx.fillRect(wx, wy + wh * 0.62, ww, wh * 0.38);
          wctx.fillStyle = '#0c0b16';
          wctx.fillRect(wx + 21, wy, 2, wh);
        }
      }
    }
  }

  const windowTex = track(new THREE.CanvasTexture(winCanvas));
  windowTex.colorSpace = THREE.SRGBColorSpace;
  windowTex.wrapS = THREE.RepeatWrapping;
  windowTex.wrapT = THREE.RepeatWrapping;
  windowTex.anisotropy = maxAnisotropy;

  buildingWindowMat = track(
    new THREE.MeshStandardMaterial({
      map: windowTex,
      emissiveMap: windowTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.64,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.06,
      flatShading: true,
    })
  );

  solidArchMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.12,
      flatShading: true,
    })
  );

  const tinyDataTex = track(
    new THREE.DataTexture(new Uint8Array([18, 22, 34, 255]), 1, 1)
  );
  tinyDataTex.colorSpace = THREE.SRGBColorSpace;
  tinyDataTex.needsUpdate = true;

  parkingAsphaltMat = track(
    new THREE.MeshStandardMaterial({
      map: tinyDataTex,
      roughness: 0.72,
      metalness: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );
  venueAtlasMat = track(
    new THREE.MeshStandardMaterial({
      map: tinyDataTex,
      emissiveMap: tinyDataTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.48,
      roughness: 0.62,
      metalness: 0.08,
    })
  );
  graffitiDecalMat = track(
    new THREE.MeshStandardMaterial({
      map: tinyDataTex,
      emissiveMap: tinyDataTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.14,
      roughness: 0.82,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
  );
  billboardAdMat = track(
    new THREE.MeshStandardMaterial({
      map: tinyDataTex,
      emissiveMap: tinyDataTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.48,
      roughness: 0.58,
      metalness: 0.06,
    })
  );

  cityAccentMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
    })
  );

  blockIslandGeo = track(new THREE.BoxGeometry(200, 0.14, 200));
  applyWorldBoxTopUvs(blockIslandGeo);
  placeholderQuadGeo = track(new THREE.PlaneGeometry(0.1, 0.1));
  }; // end ensureBuildingMaterials

  interface BillboardInstanceSlot {
    root: THREE.Group;
    frameMesh: THREE.Mesh;
    adMesh: THREE.Mesh;
    lightMesh: THREE.Mesh;
    placedVisible: boolean;
  }

  interface CityBlockSlot {
    bx: number;
    bz: number;
    needsHydrate: boolean;
    venueCollected: boolean;
    group: THREE.Group;
    islandMesh: THREE.Mesh;
    canalGroup: THREE.Group | null;
    slotIdx: number;
    plotAsphaltMeshes: THREE.Mesh[];
    plotSolidMeshes: THREE.Mesh[];
    plotWindowMeshes: THREE.Mesh[];
    plotSignMeshes: THREE.Mesh[];
    plotAccentMeshes: THREE.Mesh[];
    plotHasAccent: boolean[];
    plotGraffitiMeshes: THREE.Mesh[];
    plotHasGraffiti: boolean[];
    landscapeSolidMesh: THREE.Mesh;
    landscapeLightMesh: THREE.Mesh;
    billboards: BillboardInstanceSlot[];
  }

  // On-demand + Incremental Building Archetype Cache (zero monolithic frame stalls across all 40 archetypes!)
  const archetypeCache: Array<BuildingArchetypeTemplate | undefined> = new Array(
    BUILDING_ARCHETYPE_COUNT
  );
  let archetypeWarmupCursor = 0;

  const getOrBuildArchetype = (idx: number): BuildingArchetypeTemplate => {
    const safeIdx =
      ((idx % BUILDING_ARCHETYPE_COUNT) + BUILDING_ARCHETYPE_COUNT) %
      BUILDING_ARCHETYPE_COUNT;
    let arch = archetypeCache[safeIdx];
    if (!arch) {
      arch = buildSingleBuildingArchetype(safeIdx, track);
      archetypeCache[safeIdx] = arch;
    }
    return arch;
  };

  interface PendingRoadShapeTask {
    isNs: boolean;
    slotIdx: number;
    a: number;
    b: number;
    distScore: number;
  }

  const landscapeTemplateCache: Array<BlockLandscapeTemplate | null> = new Array(
    LANDSCAPE_TEMPLATE_COUNT
  ).fill(null);
  let landscapeWarmupCursor = 0;
  const getOrBuildLandscapeTemplate = (idx: number): BlockLandscapeTemplate => {
    const safeIdx =
      ((idx % LANDSCAPE_TEMPLATE_COUNT) + LANDSCAPE_TEMPLATE_COUNT) %
      LANDSCAPE_TEMPLATE_COUNT;
    let cached = landscapeTemplateCache[safeIdx];
    if (!cached) {
      cached = buildSingleBlockLandscapeTemplate(safeIdx, track);
      landscapeTemplateCache[safeIdx] = cached;
    }
    return cached;
  };

  let billboardTemplates: ReturnType<typeof buildBillboardTemplates> | null = null;
  const blockSlots: CityBlockSlot[] = [];
  let pendingRoadTasks: PendingRoadShapeTask[] = [];
  let cityWarmupStage = 0;
  let cityBaseReady = false;
  let cityShellsReady = false;
  let cityAssetsReady = false;
  const animatedCanalBoats: Array<{ root: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  let animatedCanalWaterMat: THREE.ShaderMaterial | null = null;

  let ensureSlotCanalGroup: ((slot: CityBlockSlot) => THREE.Group) | null = null;

  const buildCityBlockSlotShells = () => {
    if (cityShellsReady || !billboardTemplates) return;
    const baseSolidGeo = getOrBuildArchetype(0).solidGeo;

    const quadOffsets: Array<[number, number, number]> = [
      [-54, -54, Math.PI],
      [54, -54, Math.PI / 2],
      [-54, 54, -Math.PI / 2],
      [54, 54, 0],
    ];

    let canalShared: {
      canalWaterGeo: THREE.PlaneGeometry;
      canalWaterMat: THREE.ShaderMaterial;
      poolFloorGeo: THREE.PlaneGeometry;
      poolFloorMat: THREE.MeshStandardMaterial;
      swimLaneRopeGeo: THREE.BoxGeometry;
      swimLaneMat: THREE.MeshBasicMaterial;
      canalQuayGeo: THREE.BoxGeometry;
      canalSideQuayGeo: THREE.BoxGeometry;
      canalQuayMat: THREE.MeshStandardMaterial;
      canalCopingGeo: THREE.BoxGeometry;
      canalSideCopingGeo: THREE.BoxGeometry;
      canalCopingMat: THREE.MeshStandardMaterial;
      canalRailBarGeo: THREE.BoxGeometry;
      canalSideRailBarGeo: THREE.BoxGeometry;
      canalRailPostGeo: THREE.CylinderGeometry;
      canalMetalMat: THREE.MeshStandardMaterial;
      canalRimLightGeo: THREE.BoxGeometry;
      canalSideRimLightGeo: THREE.BoxGeometry;
      canalRimLightMat: THREE.MeshBasicMaterial;
      quayLampPostGeo: THREE.CylinderGeometry;
      quayLampArmGeo: THREE.BoxGeometry;
      quayLampHeadGeo: THREE.SphereGeometry;
      quayLampMat: THREE.MeshBasicMaterial;
      pierDeckGeo: THREE.BoxGeometry;
      pierDeckMat: THREE.MeshStandardMaterial;
      pierPilingGeo: THREE.CylinderGeometry;
      pierRailGeo: THREE.BoxGeometry;
      bollardGeo: THREE.CylinderGeometry;
      buoyGeo: THREE.CylinderGeometry;
      buoyMat: THREE.MeshBasicMaterial;
      slideTowerColGeo: THREE.BoxGeometry;
      slideDeckGeo: THREE.BoxGeometry;
      slideChuteGeo: THREE.BoxGeometry;
      slideAmberMat: THREE.MeshStandardMaterial;
      slideCyanMat: THREE.MeshStandardMaterial;
      slideArchSignGeo: THREE.BoxGeometry;
      slideNeonMat: THREE.MeshBasicMaterial;
      loungerFrameGeo: THREE.BoxGeometry;
      loungerMat: THREE.MeshStandardMaterial;
      umbrellaPoleGeo: THREE.CylinderGeometry;
      umbrellaConeGeo: THREE.ConeGeometry;
      umbrellaCoralMat: THREE.MeshStandardMaterial;
      umbrellaTealMat: THREE.MeshStandardMaterial;
      lifeguardHutGeo: THREE.BoxGeometry;
      lifeguardPostGeo: THREE.BoxGeometry;
      lifeguardWhiteMat: THREE.MeshStandardMaterial;
      boatHullGeo: THREE.BoxGeometry;
      boatDeckGeo: THREE.BoxGeometry;
      boatCabinGeo: THREE.BoxGeometry;
      boatWindshieldGeo: THREE.BoxGeometry;
      boatStripeGeo: THREE.BoxGeometry;
      boatMastGeo: THREE.CylinderGeometry;
      boatNavLightGeo: THREE.SphereGeometry;
      boatHullMat: THREE.MeshStandardMaterial;
      boatCabinMat: THREE.MeshStandardMaterial;
      boatGlassMat: THREE.MeshStandardMaterial;
      boatAccentMat: THREE.MeshStandardMaterial;
      boatBeaconMat: THREE.MeshBasicMaterial;
    } | null = null;

    const getCanalShared = () => {
      if (canalShared) return canalShared;
      const canalWaterGeo = track(
        new THREE.PlaneGeometry(AQUAPARK_WATER_WIDTH, AQUAPARK_WATER_DEPTH, 44, 34)
      );
      canalWaterGeo.rotateX(-Math.PI / 2);
      const canalWaterMat = track(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: { value: 0 },
          },
          transparent: true,
          opacity: 0.88,
          vertexShader: `
            uniform float uTime;
            varying vec3 vWorldPos;
            varying float vWaveH;
            void main() {
              vec4 worldPos = modelMatrix * vec4(position, 1.0);
              float w1 = sin(worldPos.x * 0.22 + uTime * 1.65 + worldPos.z * 0.09) * 0.042;
              float w2 = cos(worldPos.z * 0.28 - uTime * 1.95 + worldPos.x * 0.11) * 0.033;
              float w3 = sin((worldPos.x - worldPos.z) * 0.45 + uTime * 2.5) * 0.018;
              float h = clamp(w1 + w2 + w3, -${AQUAPARK_WAVE_MAX_AMPLITUDE.toFixed(3)}, ${AQUAPARK_WAVE_MAX_AMPLITUDE.toFixed(3)});
              vWaveH = h;
              vec3 displaced = position + vec3(0.0, h, 0.0);
              vec4 wp = modelMatrix * vec4(displaced, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform float uTime;
            varying vec3 vWorldPos;
            varying float vWaveH;
            void main() {
              float ripple = sin(vWorldPos.x * 0.95 + uTime * 2.4 + sin(vWorldPos.z * 0.55) * 1.4);
              float ripple2 = cos(vWorldPos.z * 1.15 - uTime * 2.1 + cos(vWorldPos.x * 0.45) * 1.3);
              float crest = smoothstep(0.025, 0.095, vWaveH + 0.015 * ripple);
              vec3 deepCol = vec3(0.014, 0.145, 0.265);
              vec3 midCol = vec3(0.032, 0.345, 0.545);
              vec3 foamCol = vec3(0.38, 0.86, 0.98);
              vec3 nightGlint = vec3(0.78, 0.94, 1.0) * pow(max(0.0, ripple * ripple2), 5.0) * 0.52;
              float shoreFoam = smoothstep(73.5, 82.0, abs(vWorldPos.z - 650.0)) * (0.28 + 0.20 * sin(vWorldPos.x * 0.7 + uTime * 2.5));
              vec3 col = mix(deepCol, midCol, clamp(vWaveH * 5.2 + 0.48, 0.0, 1.0));
              col = mix(col, foamCol, clamp(crest * 0.46 + shoreFoam * 0.52, 0.0, 0.82));
              col += nightGlint;
              gl_FragColor = vec4(col, 0.90);
            }
          `,
        })
      );
      const poolFloorGeo = track(
        new THREE.PlaneGeometry(AQUAPARK_WATER_WIDTH, AQUAPARK_WATER_DEPTH)
      );
      poolFloorGeo.rotateX(-Math.PI / 2);
      const poolFloorMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x0e7490,
          roughness: 0.42,
          metalness: 0.12,
        })
      );
      const swimLaneRopeGeo = track(new THREE.BoxGeometry(176, 0.09, 0.32));
      const swimLaneMat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#67e8f9').multiplyScalar(1.06),
        })
      );
      const canalQuayGeo = track(
        new THREE.BoxGeometry(226, 1.36, AQUAPARK_QUAY_Z_THICKNESS)
      );
      const canalSideQuayGeo = track(
        new THREE.BoxGeometry(AQUAPARK_QUAY_X_THICKNESS, 1.36, AQUAPARK_WATER_DEPTH)
      );
      const canalQuayMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.76,
          metalness: 0.14,
        })
      );
      const canalCopingGeo = track(new THREE.BoxGeometry(AQUAPARK_WATER_WIDTH + 2.4, 0.24, 1.1));
      const canalSideCopingGeo = track(new THREE.BoxGeometry(1.1, 0.24, AQUAPARK_WATER_DEPTH + 2.4));
      const canalCopingMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          roughness: 0.52,
          metalness: 0.18,
        })
      );
      const canalRailBarGeo = track(new THREE.BoxGeometry(AQUAPARK_WATER_WIDTH - 2, 0.075, 0.075));
      const canalSideRailBarGeo = track(new THREE.BoxGeometry(0.075, 0.075, AQUAPARK_WATER_DEPTH - 2));
      const canalRailPostGeo = track(new THREE.CylinderGeometry(0.065, 0.075, 1.05, 8));
      const canalMetalMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.38,
          metalness: 0.75,
        })
      );
      const canalRimLightGeo = track(new THREE.BoxGeometry(AQUAPARK_WATER_WIDTH + 0.8, 0.16, 0.22));
      const canalSideRimLightGeo = track(new THREE.BoxGeometry(0.22, 0.16, AQUAPARK_WATER_DEPTH + 0.8));
      const canalRimLightMat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#22d3ee').multiplyScalar(1.12),
        })
      );
      const quayLampPostGeo = track(new THREE.CylinderGeometry(0.065, 0.095, 3.8, 8));
      const quayLampArmGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.75));
      const quayLampHeadGeo = track(new THREE.SphereGeometry(0.24, 10, 8));
      const quayLampMat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#fde68a').multiplyScalar(1.08),
        })
      );
      const pierDeckGeo = track(new THREE.BoxGeometry(14.5, 0.28, 22));
      const pierDeckMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x92400e,
          roughness: 0.82,
          metalness: 0.08,
        })
      );
      const pierPilingGeo = track(new THREE.CylinderGeometry(0.22, 0.25, 2.2, 8));
      const pierRailGeo = track(new THREE.BoxGeometry(0.075, 0.075, 21.6));
      const bollardGeo = track(new THREE.CylinderGeometry(0.14, 0.2, 0.52, 10));
      const buoyGeo = track(new THREE.CylinderGeometry(0.36, 0.48, 0.85, 8));
      const buoyMat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#fbbf24').multiplyScalar(1.12),
        })
      );
      const slideTowerColGeo = track(new THREE.BoxGeometry(0.36, 6.8, 0.36));
      const slideDeckGeo = track(new THREE.BoxGeometry(6.8, 0.32, 5.4));
      const slideChuteGeo = track(new THREE.BoxGeometry(1.55, 0.32, 18.5));
      const slideAmberMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.28, metalness: 0.18 })
      );
      const slideCyanMat = track(
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.28, metalness: 0.18 })
      );
      const slideArchSignGeo = track(new THREE.BoxGeometry(6.4, 0.52, 0.28));
      const slideNeonMat = track(
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#38bdf8').multiplyScalar(1.14) })
      );
      const loungerFrameGeo = track(new THREE.BoxGeometry(0.86, 0.28, 2.05));
      const loungerMat = track(
        new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.62, metalness: 0.06 })
      );
      const umbrellaPoleGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 2.55, 8));
      const umbrellaConeGeo = track(new THREE.ConeGeometry(1.55, 0.65, 8));
      const umbrellaCoralMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.65, metalness: 0.05 })
      );
      const umbrellaTealMat = track(
        new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.65, metalness: 0.05 })
      );
      const lifeguardHutGeo = track(new THREE.BoxGeometry(2.1, 1.9, 2.1));
      const lifeguardPostGeo = track(new THREE.BoxGeometry(0.18, 2.4, 0.18));
      const lifeguardWhiteMat = track(
        new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.58, metalness: 0.08 })
      );
      const boatHullGeo = track(new THREE.BoxGeometry(3.1, 1.05, 9.2));
      const boatDeckGeo = track(new THREE.BoxGeometry(2.75, 0.24, 8.6));
      const boatCabinGeo = track(new THREE.BoxGeometry(2.15, 1.15, 4.1));
      const boatWindshieldGeo = track(new THREE.BoxGeometry(2.18, 0.55, 1.1));
      const boatStripeGeo = track(new THREE.BoxGeometry(3.16, 0.16, 8.8));
      const boatMastGeo = track(new THREE.CylinderGeometry(0.04, 0.055, 2.1, 6));
      const boatNavLightGeo = track(new THREE.SphereGeometry(0.11, 8, 6));
      const boatHullMat = track(
        new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.48, metalness: 0.16 })
      );
      const boatCabinMat = track(
        new THREE.MeshStandardMaterial({ color: 0xd4dde8, roughness: 0.48, metalness: 0.14 })
      );
      const boatGlassMat = track(
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.72 })
      );
      const boatAccentMat = track(
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.35 })
      );
      const boatBeaconMat = track(
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#fef08a').multiplyScalar(1.10) })
      );
      animatedCanalWaterMat = canalWaterMat;
      canalShared = {
        canalWaterGeo, canalWaterMat, poolFloorGeo, poolFloorMat, swimLaneRopeGeo, swimLaneMat,
        canalQuayGeo, canalSideQuayGeo, canalQuayMat, canalCopingGeo, canalSideCopingGeo, canalCopingMat,
        canalRailBarGeo, canalSideRailBarGeo, canalRailPostGeo, canalMetalMat, canalRimLightGeo,
        canalSideRimLightGeo, canalRimLightMat, quayLampPostGeo, quayLampArmGeo, quayLampHeadGeo,
        quayLampMat, pierDeckGeo, pierDeckMat, pierPilingGeo, pierRailGeo, bollardGeo, buoyGeo, buoyMat,
        slideTowerColGeo, slideDeckGeo, slideChuteGeo, slideAmberMat, slideCyanMat, slideArchSignGeo,
        slideNeonMat, loungerFrameGeo, loungerMat, umbrellaPoleGeo, umbrellaConeGeo, umbrellaCoralMat,
        umbrellaTealMat, lifeguardHutGeo, lifeguardPostGeo, lifeguardWhiteMat, boatHullGeo, boatDeckGeo,
        boatCabinGeo, boatWindshieldGeo, boatStripeGeo, boatMastGeo, boatNavLightGeo, boatHullMat,
        boatCabinMat, boatGlassMat, boatAccentMat, boatBeaconMat,
      };
      return canalShared;
    };

    ensureSlotCanalGroup = (slot: CityBlockSlot): THREE.Group => {
      if (slot.canalGroup) return slot.canalGroup;
      const idx = slot.slotIdx;
      const {
        canalWaterGeo, canalWaterMat, poolFloorGeo, poolFloorMat, swimLaneRopeGeo, swimLaneMat,
        canalQuayGeo, canalSideQuayGeo, canalQuayMat, canalCopingGeo, canalSideCopingGeo, canalCopingMat,
        canalRailBarGeo, canalSideRailBarGeo, canalRailPostGeo, canalMetalMat, canalRimLightGeo,
        canalSideRimLightGeo, canalRimLightMat, quayLampPostGeo, quayLampArmGeo, quayLampHeadGeo,
        quayLampMat, pierDeckGeo, pierDeckMat, pierPilingGeo, pierRailGeo, bollardGeo, buoyGeo, buoyMat,
        slideTowerColGeo, slideDeckGeo, slideChuteGeo, slideAmberMat, slideCyanMat, slideArchSignGeo,
        slideNeonMat, loungerFrameGeo, loungerMat, umbrellaPoleGeo, umbrellaConeGeo, umbrellaCoralMat,
        umbrellaTealMat, lifeguardHutGeo, lifeguardPostGeo, lifeguardWhiteMat, boatHullGeo, boatDeckGeo,
        boatCabinGeo, boatWindshieldGeo, boatStripeGeo, boatMastGeo, boatNavLightGeo, boatHullMat,
        boatCabinMat, boatGlassMat, boatAccentMat, boatBeaconMat,
      } = getCanalShared();
      const canalGroup = new THREE.Group();
      canalGroup.visible = false;

      // Sunken tiled pool basin floor + sealed recessed water plane (never overlaps sidewalks or roads)
      const poolFloor = new THREE.Mesh(poolFloorGeo, poolFloorMat);
      poolFloor.position.y = -1.68;
      canalGroup.add(poolFloor);

      const waterMesh = new THREE.Mesh(canalWaterGeo, canalWaterMat);
      waterMesh.position.y = AQUAPARK_WATER_BASE_Y;
      canalGroup.add(waterMesh);

      for (const laneZ of [-48, -16, 16, 48]) {
        const rope = new THREE.Mesh(swimLaneRopeGeo, swimLaneMat);
        rope.position.set(0, AQUAPARK_WATER_BASE_Y + 0.02, laneZ);
        canalGroup.add(rope);
      }

      // 4-sided Stone Aquapark Promenade Decks, Inner Pool Coping Rim, Safety Railings & Lamps
      for (const zWall of [-AQUAPARK_QUAY_Z_OFFSET, AQUAPARK_QUAY_Z_OFFSET]) {
        const innerSign = zWall > 0 ? -1 : 1;
        const innerEdgeZ = zWall + innerSign * (AQUAPARK_QUAY_Z_THICKNESS * 0.5);
        const wall = new THREE.Mesh(canalQuayGeo, canalQuayMat);
        wall.position.set(0, -0.54, zWall);
        canalGroup.add(wall);

        const coping = new THREE.Mesh(canalCopingGeo, canalCopingMat);
        coping.position.set(0, 0.26, innerEdgeZ - innerSign * 0.55);
        canalGroup.add(coping);

        const rim = new THREE.Mesh(canalRimLightGeo, canalRimLightMat);
        rim.position.set(0, 0.06, innerEdgeZ - innerSign * 0.06);
        canalGroup.add(rim);

        const railZ = innerEdgeZ - innerSign * 0.85;
        for (const rH of [0.76, 1.24]) {
          const bar = new THREE.Mesh(canalRailBarGeo, canalMetalMat);
          bar.position.set(0, rH, railZ);
          canalGroup.add(bar);
        }
        for (let px = -90; px <= 90; px += 9) {
          const post = new THREE.Mesh(canalRailPostGeo, canalMetalMat);
          post.position.set(px, 0.82, railZ);
          canalGroup.add(post);
        }
        for (let lx = -72; lx <= 72; lx += 36) {
          const lpZ = innerEdgeZ - innerSign * 3.8;
          const lPost = new THREE.Mesh(quayLampPostGeo, canalMetalMat);
          lPost.position.set(lx, 2.04, lpZ);
          canalGroup.add(lPost);
          const lArm = new THREE.Mesh(quayLampArmGeo, canalMetalMat);
          lArm.position.set(lx, 3.92, lpZ + innerSign * 0.36);
          canalGroup.add(lArm);
          const lHead = new THREE.Mesh(quayLampHeadGeo, quayLampMat);
          lHead.position.set(lx, 3.84, lpZ + innerSign * 0.72);
          canalGroup.add(lHead);
        }
      }

      for (const xWall of [-AQUAPARK_QUAY_X_OFFSET, AQUAPARK_QUAY_X_OFFSET]) {
        const innerSign = xWall > 0 ? -1 : 1;
        const innerEdgeX = xWall + innerSign * (AQUAPARK_QUAY_X_THICKNESS * 0.5);
        const sideWall = new THREE.Mesh(canalSideQuayGeo, canalQuayMat);
        sideWall.position.set(xWall, -0.54, 0);
        canalGroup.add(sideWall);

        const sideCoping = new THREE.Mesh(canalSideCopingGeo, canalCopingMat);
        sideCoping.position.set(innerEdgeX - innerSign * 0.55, 0.26, 0);
        canalGroup.add(sideCoping);

        const sideRim = new THREE.Mesh(canalSideRimLightGeo, canalRimLightMat);
        sideRim.position.set(innerEdgeX - innerSign * 0.06, 0.06, 0);
        canalGroup.add(sideRim);

        const railX = innerEdgeX - innerSign * 0.85;
        for (const rH of [0.76, 1.24]) {
          const bar = new THREE.Mesh(canalSideRailBarGeo, canalMetalMat);
          bar.position.set(railX, rH, 0);
          canalGroup.add(bar);
        }
        for (let pz = -76; pz <= 76; pz += 11) {
          const post = new THREE.Mesh(canalRailPostGeo, canalMetalMat);
          post.position.set(railX, 0.82, pz);
          canalGroup.add(post);
        }
      }

      // Aquapark Twin Water Slides & Launch Tower (South-East side plunging into pool)
      const slideTowerX = 56;
      const slideTowerZ = 87.5;
      for (const cx of [-2.8, 2.8]) {
        for (const cz of [-2.2, 2.2]) {
          const col = new THREE.Mesh(slideTowerColGeo, canalMetalMat);
          col.position.set(slideTowerX + cx, 3.55, slideTowerZ + cz);
          canalGroup.add(col);
        }
      }
      const slideDeck = new THREE.Mesh(slideDeckGeo, canalCopingMat);
      slideDeck.position.set(slideTowerX, 6.85, slideTowerZ);
      const slideNeonBar = new THREE.Mesh(slideArchSignGeo, slideNeonMat);
      slideNeonBar.position.set(slideTowerX, 8.2, slideTowerZ - 2.3);
      canalGroup.add(slideDeck, slideNeonBar);

      const chuteLeft = new THREE.Mesh(slideChuteGeo, slideAmberMat);
      chuteLeft.position.set(slideTowerX - 1.4, 3.35, slideTowerZ - 10.6);
      chuteLeft.rotation.x = 0.38;
      const chuteRight = new THREE.Mesh(slideChuteGeo, slideCyanMat);
      chuteRight.position.set(slideTowerX + 1.4, 3.35, slideTowerZ - 10.6);
      chuteRight.rotation.x = 0.38;
      canalGroup.add(chuteLeft, chuteRight);

      // Sun-Deck Loungers & Colorful Parasol Umbrellas along South Promenade
      for (let li = 0; li < 6; li++) {
        const lx = -62 + li * 7.5;
        const lz = 88.5;
        const lounger = new THREE.Mesh(loungerFrameGeo, loungerMat);
        lounger.position.set(lx, 0.28, lz);
        canalGroup.add(lounger);
        if (li % 2 === 0) {
          const pole = new THREE.Mesh(umbrellaPoleGeo, canalMetalMat);
          pole.position.set(lx + 1.6, 1.42, lz + 0.4);
          const canopy = new THREE.Mesh(
            umbrellaConeGeo,
            li % 4 === 0 ? umbrellaCoralMat : umbrellaTealMat
          );
          canopy.position.set(lx + 1.6, 2.72, lz + 0.4);
          canalGroup.add(pole, canopy);
        }
      }

      // Lifeguard Watch Tower on North Promenade
      for (const gx of [-0.85, 0.85]) {
        for (const gz of [-0.85, 0.85]) {
          const leg = new THREE.Mesh(lifeguardPostGeo, canalMetalMat);
          leg.position.set(18 + gx, 1.35, -88 + gz);
          canalGroup.add(leg);
        }
      }
      const lgHut = new THREE.Mesh(lifeguardHutGeo, lifeguardWhiteMat);
      lgHut.position.set(18, 3.45, -88);
      canalGroup.add(lgHut);

      // Timber Sun-Pier extending cleanly inside the pool water
      const pierX = -38;
      const pierZ = 71.5;
      const pierDeck = new THREE.Mesh(pierDeckGeo, pierDeckMat);
      pierDeck.position.set(pierX, 0.12, pierZ);
      canalGroup.add(pierDeck);
      for (const pSide of [-6.95, 6.95]) {
        const pRailTop = new THREE.Mesh(pierRailGeo, canalMetalMat);
        pRailTop.position.set(pierX + pSide, 1.05, pierZ);
        canalGroup.add(pRailTop);
        const pRailMid = new THREE.Mesh(pierRailGeo, canalMetalMat);
        pRailMid.position.set(pierX + pSide, 0.62, pierZ);
        canalGroup.add(pRailMid);
      }
      for (let pz = 61; pz <= 81; pz += 5) {
        for (const pSide of [-6.6, 6.6]) {
          const pile = new THREE.Mesh(pierPilingGeo, canalMetalMat);
          pile.position.set(pierX + pSide, -0.75, pz);
          canalGroup.add(pile);
          const pPost = new THREE.Mesh(canalRailPostGeo, canalMetalMat);
          pPost.position.set(pierX + pSide * 1.05, 0.68, pz);
          canalGroup.add(pPost);
        }
        const bollard = new THREE.Mesh(bollardGeo, canalMetalMat);
        bollard.position.set(pierX - 5.8, 0.42, pz);
        canalGroup.add(bollard);
      }
      const pierEndLamp = new THREE.Mesh(quayLampHeadGeo, quayLampMat);
      pierEndLamp.position.set(pierX, 1.48, 60.4);
      canalGroup.add(pierEndLamp);

      // Moored Aquapark Patrol Boats floating strictly at AQUAPARK_WATER_BASE_Y inside pool
      const boatConfigs: Array<[number, number, number]> = [
        [-47.5, 66, 0.04],
        [-28.5, 68, -0.06],
        [18.0, -34, Math.PI * 0.48],
      ];
      for (let bi = 0; bi < boatConfigs.length; bi++) {
        const [bxPos, bzPos, bRot] = boatConfigs[bi];
        const bRoot = new THREE.Group();
        const hull = new THREE.Mesh(boatHullGeo, boatHullMat);
        hull.position.y = 0.42;
        const deck = new THREE.Mesh(boatDeckGeo, pierDeckMat);
        deck.position.y = 0.98;
        const stripe = new THREE.Mesh(boatStripeGeo, boatAccentMat);
        stripe.position.y = 0.72;
        const cabin = new THREE.Mesh(boatCabinGeo, boatCabinMat);
        cabin.position.set(0, 1.56, -0.35);
        const windshield = new THREE.Mesh(boatWindshieldGeo, boatGlassMat);
        windshield.position.set(0, 1.65, 1.55);
        const mast = new THREE.Mesh(boatMastGeo, canalMetalMat);
        mast.position.set(0, 2.95, -0.65);
        const navLight = new THREE.Mesh(boatNavLightGeo, boatBeaconMat);
        navLight.position.set(0, 4.02, -0.65);
        bRoot.add(hull, deck, stripe, cabin, windshield, mast, navLight);
        bRoot.position.set(bxPos, AQUAPARK_WATER_BASE_Y + 0.08, bzPos);
        bRoot.rotation.y = bRot;
        canalGroup.add(bRoot);
        animatedCanalBoats.push({
          root: bRoot,
          baseX: bxPos,
          baseZ: bzPos,
          phase: idx * 0.9 + bi * 2.1,
        });
      }

      for (const bxPos of [-66, -12, 24, 68]) {
        const buoy = new THREE.Mesh(buoyGeo, buoyMat);
        buoy.position.set(bxPos, AQUAPARK_WATER_BASE_Y + 0.25, (bxPos % 48 === 0 ? -1 : 1) * 32);
        canalGroup.add(buoy);
      }
      slot.group.add(canalGroup);
      slot.canalGroup = canalGroup;
      return canalGroup;
    };

    for (let idx = 0; idx < 16; idx++) {
      const group = new THREE.Group();
      const island = new THREE.Mesh(blockIslandGeo, blockPavingMat);
      island.position.y = 0.05;
      group.add(island);

      const plotAsphaltMeshes: THREE.Mesh[] = [];
      const plotSolidMeshes: THREE.Mesh[] = [];
      const plotWindowMeshes: THREE.Mesh[] = [];
      const plotSignMeshes: THREE.Mesh[] = [];
      const plotAccentMeshes: THREE.Mesh[] = [];
      const plotHasAccent: boolean[] = [false, false, false, false];
      const plotGraffitiMeshes: THREE.Mesh[] = [];
      const plotHasGraffiti: boolean[] = [false, false, false, false];

      for (let q = 0; q < 4; q++) {
        const [qx, qz, qRot] = quadOffsets[q];

        const asphMesh = new THREE.Mesh(placeholderQuadGeo, parkingAsphaltMat);
        asphMesh.position.set(qx, 0.12, qz);
        asphMesh.rotation.y = qRot;
        asphMesh.visible = false;
        group.add(asphMesh);
        plotAsphaltMeshes.push(asphMesh);

        const sMesh = new THREE.Mesh(baseSolidGeo, solidArchMat);
        sMesh.position.set(qx, 0.12, qz);
        sMesh.rotation.y = qRot;
        group.add(sMesh);
        plotSolidMeshes.push(sMesh);

        const wMesh = new THREE.Mesh(placeholderQuadGeo, buildingWindowMat);
        wMesh.position.set(qx, 0.12, qz);
        wMesh.rotation.y = qRot;
        wMesh.visible = false;
        group.add(wMesh);
        plotWindowMeshes.push(wMesh);

        const pMesh = new THREE.Mesh(placeholderQuadGeo, venueAtlasMat);
        pMesh.position.set(qx, 0.12, qz);
        pMesh.rotation.y = qRot;
        pMesh.visible = false;
        group.add(pMesh);
        plotSignMeshes.push(pMesh);

        const aMesh = new THREE.Mesh(placeholderQuadGeo, cityAccentMat);
        aMesh.position.set(qx, 0.12, qz);
        aMesh.rotation.y = qRot;
        aMesh.visible = false;
        group.add(aMesh);
        plotAccentMeshes.push(aMesh);

        const gMesh = new THREE.Mesh(placeholderQuadGeo, graffitiDecalMat);
        gMesh.position.set(qx, 0.12, qz);
        gMesh.rotation.y = qRot;
        gMesh.visible = false;
        group.add(gMesh);
        plotGraffitiMeshes.push(gMesh);
      }

      const baseLandTpl = getOrBuildLandscapeTemplate(0);
      const landscapeSolidMesh = new THREE.Mesh(
        baseLandTpl.solidGeo,
        solidArchMat
      );
      landscapeSolidMesh.position.y = 0.12;
      group.add(landscapeSolidMesh);

      const landscapeLightMesh = new THREE.Mesh(
        baseLandTpl.lightGeo,
        cityAccentMat
      );
      landscapeLightMesh.position.y = 0.12;
      group.add(landscapeLightMesh);

      const billboards: BillboardInstanceSlot[] = [];
      for (let b = 0; b < BILLBOARD_SLOTS_PER_BLOCK; b++) {
        const bRoot = new THREE.Group();
        const frameMesh = new THREE.Mesh(billboardTemplates.frameGeos[0], solidArchMat);
        const adMesh = new THREE.Mesh(
          billboardTemplates.adFaceGeos[0][0],
          billboardAdMat
        );
        const lightMesh = new THREE.Mesh(billboardTemplates.lightGeos[0], cityAccentMat);
        bRoot.add(frameMesh, adMesh, lightMesh);
        bRoot.position.y = 0.12;
        group.add(bRoot);
        billboards.push({
          root: bRoot,
          frameMesh,
          adMesh,
          lightMesh,
          placedVisible: false,
        });
      }

      highwayGroup.add(group);
      blockSlots.push({
        bx: 0,
        bz: 0,
        needsHydrate: false,
        venueCollected: false,
        group,
        islandMesh: island,
        canalGroup: null,
        slotIdx: idx,
        plotAsphaltMeshes,
        plotSolidMeshes,
        plotWindowMeshes,
        plotSignMeshes,
        plotAccentMeshes,
        plotHasAccent,
        plotGraffitiMeshes,
        plotHasGraffiti,
        landscapeSolidMesh,
        landscapeLightMesh,
        billboards,
      });
    }
    cityShellsReady = true;
  };

  let realUrbanLife: UrbanLifeRig | null = null;
  let urbanLifeLoadPromise: Promise<void> | null = null;
  let pendingReseedPose: { x: number; z: number; yaw: number } | null = null;
  let pendingHomeDoorOpen: boolean | null = null;
  let pendingMarshPrepare: Parameters<UrbanLifeRig['prepareMarshrutkaNextStop']> | null = null;
  let pendingMarshBegin: Parameters<UrbanLifeRig['beginMarshrutkaStopExchange']>[0] | null = null;
  let pendingMarshDoor: { x: number; z: number } | null = null;
  let pendingTaxiPrepare: Parameters<UrbanLifeRig['prepareTaxiPickupPassenger']>[0] | null = null;
  let pendingTaxiBegin: Parameters<UrbanLifeRig['beginTaxiPassengerExchange']>[0] | null = null;
  let pendingTaxiDoor: { x: number; z: number } | null = null;
  let pendingPizzaWaiter: Parameters<UrbanLifeRig['startPizzaWaiterScene']>[0] | null = null;
  let pendingPizzaResident: Parameters<UrbanLifeRig['startPizzaResidentScene']>[0] | null = null;
  let atlasWarmupStage = 0;
  let envUpdateTicks = 0;

  const ensureUrbanLifeLoading = (): void => {
    if (realUrbanLife || urbanLifeLoadPromise || envDisposed) return;
    urbanLifeLoadPromise = import('./urbanLife')
      .then(({ buildUrbanLifeRig }) => {
        if (envDisposed) return;
        ensureRoadGrid();
        const rig = buildUrbanLifeRig(highwayGroup, maxAnisotropy, (wx, wz, r) =>
          resolveRoadInfrastructureCollisions(wx, wz, r)
        );
        realUrbanLife = rig;
        if (pendingHomeDoorOpen !== null) {
          rig.setPlayerHomeDoorOpen(pendingHomeDoorOpen);
          pendingHomeDoorOpen = null;
        }
        if (pendingReseedPose) {
          rig.reseedDynamicBehindPlayer(
            pendingReseedPose.x,
            pendingReseedPose.z,
            pendingReseedPose.yaw
          );
          pendingReseedPose = null;
        }
        if (pendingMarshPrepare) {
          rig.prepareMarshrutkaNextStop(...pendingMarshPrepare);
          pendingMarshPrepare = null;
        }
        if (pendingMarshBegin) {
          rig.beginMarshrutkaStopExchange(pendingMarshBegin);
          pendingMarshBegin = null;
          if (pendingMarshDoor) {
            rig.updateMarshrutkaDoorTarget(pendingMarshDoor.x, pendingMarshDoor.z);
            pendingMarshDoor = null;
          }
        }
        if (pendingTaxiPrepare) {
          rig.prepareTaxiPickupPassenger(pendingTaxiPrepare);
          pendingTaxiPrepare = null;
        }
        if (pendingTaxiBegin) {
          rig.beginTaxiPassengerExchange(pendingTaxiBegin);
          pendingTaxiBegin = null;
          if (pendingTaxiDoor) {
            rig.updateTaxiDoorTarget(pendingTaxiDoor.x, pendingTaxiDoor.z);
            pendingTaxiDoor = null;
          }
        }
        if (pendingPizzaWaiter) {
          rig.startPizzaWaiterScene(pendingPizzaWaiter);
          pendingPizzaWaiter = null;
        } else if (pendingPizzaResident) {
          rig.startPizzaResidentScene(pendingPizzaResident);
          pendingPizzaResident = null;
        }
      })
      .catch((err) => {
        urbanLifeLoadPromise = null;
        console.warn('[Environment] Failed to load urbanLife chunk:', err);
      });
  };

  let realAutoWorld: GarageAndAutoWorldRig | null = null;
  let autoWorldLoadPromise: Promise<void> | null = null;
  let pendingAutoWorldPayload: AutoWorldSyncPayload | null = null;
  const ensureAutoWorldLoading = (): void => {
    if (realAutoWorld || autoWorldLoadPromise || envDisposed) return;
    ensureRoadGrid();
    autoWorldLoadPromise = import('./garageWorldSync')
      .then(({ buildGarageAndAutoWorldRig }) => {
        if (envDisposed) return;
        const rig = buildGarageAndAutoWorldRig(highwayGroup);
        if (pendingAutoWorldPayload) {
          rig.syncState(pendingAutoWorldPayload);
          pendingAutoWorldPayload = null;
        }
        realAutoWorld = rig;
      })
      .catch((err) => {
        autoWorldLoadPromise = null;
        console.warn('[Environment] Failed to load garageWorldSync chunk:', err);
      });
  };

  const autoWorldProxy: GarageAndAutoWorldRig = {
    syncState: (payload) => {
      if (realAutoWorld) {
        realAutoWorld.syncState(payload);
      } else {
        pendingAutoWorldPayload = payload;
      }
    },
    update: (dt, elapsedSec, playerX, playerZ, talkingNpcId) => {
      if (!realAutoWorld) {
        ensureAutoWorldLoading();
        return;
      }
      realAutoWorld.update(dt, elapsedSec, playerX, playerZ, talkingNpcId);
    },
    resolveCollisions: (worldX, worldZ, radius = 0.46) => {
      if (!realAutoWorld) {
        return {
          hit: false,
          resolvedX: worldX,
          resolvedZ: worldZ,
          normalX: 0,
          normalZ: 0,
          hitLabel: '',
        };
      }
      return realAutoWorld.resolveCollisions(worldX, worldZ, radius);
    },
    queryNearestInteraction: (worldX, worldZ, isOnFoot) => {
      if (!realAutoWorld) return null;
      return realAutoWorld.queryNearestInteraction(worldX, worldZ, isOnFoot);
    },
    getNpcSpecs: () => (realAutoWorld ? realAutoWorld.getNpcSpecs() : []),
    getNpcSnapshot: (npcId) => (realAutoWorld ? realAutoWorld.getNpcSnapshot(npcId) : null),
    dispose: () => {
      pendingAutoWorldPayload = null;
      realAutoWorld?.dispose();
    },
  };

  const EMPTY_ARR: any[] = [];
  const urbanLifeProxy: UrbanLifeRig = {
    get parkedVehicles() {
      return realUrbanLife ? realUrbanLife.parkedVehicles : EMPTY_ARR;
    },
    get humanColliders() {
      return realUrbanLife ? realUrbanLife.humanColliders : EMPTY_ARR;
    },
    get busStopZones() {
      return realUrbanLife ? realUrbanLife.busStopZones : EMPTY_ARR;
    },
    get marshrutkaStopZones() {
      return realUrbanLife ? realUrbanLife.marshrutkaStopZones : EMPTY_ARR;
    },
    get terminalStationZones() {
      return realUrbanLife ? realUrbanLife.terminalStationZones : EMPTY_ARR;
    },
    get gaiCheckpointZones() {
      return realUrbanLife ? realUrbanLife.gaiCheckpointZones : EMPTY_ARR;
    },
    get tramVehicles() {
      return realUrbanLife ? realUrbanLife.tramVehicles : EMPTY_ARR;
    },
    updateUrbanLife: (...args) => {
      if (!realUrbanLife) {
        const px = args[0];
        const pz = args[1];
        const yaw = args[4] ?? 0;
        if (pendingReseedPose) {
          pendingReseedPose.x = px;
          pendingReseedPose.z = pz;
          pendingReseedPose.yaw = yaw;
        }
        if (envUpdateTicks >= 12) {
          ensureUrbanLifeLoading();
        }
        return;
      }
      realUrbanLife.updateUrbanLife(...args);
    },
    warmUpStep: (maxSlots = 1) => {
      if (!realUrbanLife) {
        ensureUrbanLifeLoading();
        return false;
      }
      return realUrbanLife.warmUpStep(maxSlots);
    },
    reseedDynamicBehindPlayer: (playerX, playerZ, playerHeadingYaw = 0) => {
      if (!realUrbanLife) {
        pendingReseedPose = { x: playerX, z: playerZ, yaw: playerHeadingYaw };
        return;
      }
      realUrbanLife.reseedDynamicBehindPlayer(playerX, playerZ, playerHeadingYaw);
    },
    resolveUrbanStaticCollisions: (worldX, worldZ, radius = 0.52) => {
      if (!realUrbanLife) {
        return {
          hit: false,
          resolvedX: worldX,
          resolvedZ: worldZ,
          normalX: 0,
          normalZ: 0,
          hitLabel: '',
        };
      }
      return realUrbanLife.resolveUrbanStaticCollisions(worldX, worldZ, radius);
    },
    triggerHornReaction: (px, pz) => {
      realUrbanLife?.triggerHornReaction(px, pz);
    },
    startPizzaWaiterScene: (params) => {
      if (!realUrbanLife) {
        pendingPizzaWaiter = params;
        pendingPizzaResident = null;
        ensureUrbanLifeLoading();
        return;
      }
      realUrbanLife.startPizzaWaiterScene(params);
    },
    startPizzaResidentScene: (params) => {
      if (!realUrbanLife) {
        pendingPizzaResident = params;
        pendingPizzaWaiter = null;
        ensureUrbanLifeLoading();
        return;
      }
      realUrbanLife.startPizzaResidentScene(params);
    },
    isPizzaCutsceneActive: () =>
      realUrbanLife
        ? realUrbanLife.isPizzaCutsceneActive()
        : Boolean(pendingPizzaWaiter || pendingPizzaResident),
    getPizzaSpeechAnchor: () =>
      realUrbanLife
        ? realUrbanLife.getPizzaSpeechAnchor()
        : {
            active: false,
            worldX: 0,
            worldY: 0,
            worldZ: 0,
            speakerName: '',
            subtitle: '',
            line: '',
            accentHex: '#fb923c',
            mode: 'waiter',
          },
    cancelPizzaScene: (flushCallbacks?: boolean) => {
      if (!realUrbanLife) {
        const w = pendingPizzaWaiter;
        const r = pendingPizzaResident;
        pendingPizzaWaiter = null;
        pendingPizzaResident = null;
        if (flushCallbacks) {
          w?.onHandoff?.();
          w?.onFinished?.();
          r?.onHandoff?.();
          r?.onFinished?.();
        }
        return;
      }
      realUrbanLife.cancelPizzaScene(flushCallbacks);
    },
    prepareMarshrutkaNextStop: (stopWorldX, stopWorldZ, stopHeadingYaw, waitingCount) => {
      if (!realUrbanLife) {
        pendingMarshPrepare = [stopWorldX, stopWorldZ, stopHeadingYaw, waitingCount];
        ensureUrbanLifeLoading();
        return;
      }
      realUrbanLife.prepareMarshrutkaNextStop(
        stopWorldX,
        stopWorldZ,
        stopHeadingYaw,
        waitingCount
      );
    },
    beginMarshrutkaStopExchange: (params) => {
      if (!realUrbanLife) {
        pendingMarshBegin = params;
        ensureUrbanLifeLoading();
        return;
      }
      realUrbanLife.beginMarshrutkaStopExchange(params);
    },
    updateMarshrutkaDoorTarget: (doorWorldX, doorWorldZ) => {
      if (!realUrbanLife) {
        pendingMarshDoor = { x: doorWorldX, z: doorWorldZ };
        return;
      }
      realUrbanLife.updateMarshrutkaDoorTarget(doorWorldX, doorWorldZ);
    },
    cancelMarshrutkaStopExchange: () => {
      pendingMarshBegin = null;
      pendingMarshDoor = null;
      realUrbanLife?.cancelMarshrutkaStopExchange();
    },
    getMarshrutkaStopExchangeStatus: () =>
      realUrbanLife
        ? realUrbanLife.getMarshrutkaStopExchangeStatus()
        : {
            active: Boolean(pendingMarshBegin),
            atShelterOrStage: false,
            remainingToBoard: pendingMarshBegin?.boardTargetCount ?? 0,
            totalToBoard: pendingMarshBegin?.boardTargetCount ?? 0,
            remainingToAlight: pendingMarshBegin?.alightTargetCount ?? 0,
            totalToAlight: pendingMarshBegin?.alightTargetCount ?? 0,
            allDone: !pendingMarshBegin,
            doorShouldBeOpen: Boolean(pendingMarshBegin),
          },
    prepareTaxiPickupPassenger: (params) => {
      if (!realUrbanLife) {
        pendingTaxiPrepare = params;
        ensureUrbanLifeLoading();
        return;
      }
      realUrbanLife.prepareTaxiPickupPassenger(params);
    },
    beginTaxiPassengerExchange: (params) => {
      if (!realUrbanLife) {
        pendingTaxiBegin = params;
        ensureUrbanLifeLoading();
        return;
      }
      realUrbanLife.beginTaxiPassengerExchange(params);
    },
    updateTaxiDoorTarget: (doorWorldX, doorWorldZ) => {
      if (!realUrbanLife) {
        pendingTaxiDoor = { x: doorWorldX, z: doorWorldZ };
        return;
      }
      realUrbanLife.updateTaxiDoorTarget(doorWorldX, doorWorldZ);
    },
    cancelTaxiPassengerExchange: () => {
      pendingTaxiBegin = null;
      pendingTaxiDoor = null;
      realUrbanLife?.cancelTaxiPassengerExchange();
    },
    getTaxiPassengerExchangeStatus: () =>
      realUrbanLife
        ? realUrbanLife.getTaxiPassengerExchangeStatus()
        : {
            active: Boolean(pendingTaxiBegin),
            mode: pendingTaxiBegin?.mode ?? 'none',
            allDone: !pendingTaxiBegin,
            doorShouldBeOpen: Boolean(pendingTaxiBegin),
          },
    setPlayerHomeDoorOpen: (open: boolean) => {
      if (!realUrbanLife) {
        pendingHomeDoorOpen = open;
        return;
      }
      realUrbanLife.setPlayerHomeDoorOpen(open);
    },
    dispose: () => {
      pendingMarshPrepare = null;
      pendingMarshBegin = null;
      pendingTaxiPrepare = null;
      pendingTaxiBegin = null;
      pendingPizzaWaiter = null;
      pendingPizzaResident = null;
      realUrbanLife?.dispose();
    },
  };

  const assignBlockSlotsForCenter = (
    centerIx: number,
    centerIz: number,
    _deferAll: boolean,
    bootMinimal = false
  ) => {
    if (!cityShellsReady || blockSlots.length < 16) return;
    let blkCursor = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let dz = -2; dz <= 1; dz++) {
        for (let dx = -2; dx <= 1; dx++) {
          const isPriorityBlock = bootMinimal
            ? dx === 0 && dz === -1
            : dx >= -1 && dx <= 0 && dz >= -1 && dz <= 0;
          if ((pass === 0) !== isPriorityBlock) continue;
          const bx = centerIx + dx;
          const bz = centerIz + dz;
          const slot = blockSlots[blkCursor++];
          slot.bx = bx;
          slot.bz = bz;
          slot.venueCollected = false;
          slot.group.position.set(
            (bx + 0.5) * CITY_BLOCK_PITCH,
            0,
            (bz + 0.5) * CITY_BLOCK_PITCH
          );

          if (isPriorityBlock || !_deferAll) {
            hydrateBlockSlot(slot);
            slot.needsHydrate = false;
            slot.group.visible = true;
          } else {
            slot.needsHydrate = true;
            slot.group.visible = false;
          }
        }
      }
    }
  };

  const warmUpAtlasStep = () => {
    if (atlasWarmupStage >= 4 || !cityBaseReady) return;
    if (atlasWarmupStage === 0) {
      const graffitiAtlasTex = track(createGraffitiMuralAtlasTexture(maxAnisotropy));
      graffitiDecalMat.map = graffitiAtlasTex;
      graffitiDecalMat.emissiveMap = graffitiAtlasTex;
    } else if (atlasWarmupStage === 1) {
      const venueAtlasTex = track(createVenueSignageAtlasTexture(maxAnisotropy));
      venueAtlasMat.map = venueAtlasTex;
      venueAtlasMat.emissiveMap = venueAtlasTex;
    } else if (atlasWarmupStage === 2) {
      const billboardAtlasTex = track(createBillboardAtlasTexture(maxAnisotropy));
      billboardAdMat.map = billboardAtlasTex;
      billboardAdMat.emissiveMap = billboardAtlasTex;
    } else if (atlasWarmupStage === 3) {
      const parkingAsphaltTex = track(createParkingAsphaltTexture(maxAnisotropy));
      parkingAsphaltMat.map = parkingAsphaltTex;
    }
    atlasWarmupStage++;
  };

  const ensureCityReady = () => {
    if (cityAssetsReady) return;
    if (!cityBaseReady) {
      ensureHighwayBase();
      ensureBuildingMaterials();
      applyWeatherVisuals(currentWeather, garageGroup.visible);
      cityBaseReady = true;
    }
    if (!billboardTemplates) {
      billboardTemplates = buildBillboardTemplates(track);
    }
    buildCityBlockSlotShells();
    cityWarmupStage = 9;
    cityAssetsReady = true;
  };

  // Illuminated Porch Beacon for Player's Apartment Building (Д. 12 · Подъезд 1 · Кв. 42)
  const homeAnchor = getPlayerHomeAnchor();
  const homeBeaconGroup = new THREE.Group();
  const hbDx = homeAnchor.doorWorldX - homeAnchor.porchWorldX;
  const hbDz = homeAnchor.doorWorldZ - homeAnchor.porchWorldZ;
  const hbLen = Math.hypot(hbDx, hbDz) || 1;
  const hbInX = hbDx / hbLen;
  const hbInZ = hbDz / hbLen;
  const hbTangX = -hbInZ;
  const hbTangZ = hbInX;
  const hbPostX = homeAnchor.approachWorldX + hbTangX * 2.15;
  const hbPostZ = homeAnchor.approachWorldZ + hbTangZ * 2.15;

  const homeRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const homeRing = new THREE.Mesh(track(new THREE.RingGeometry(0.95, 1.24, 32)), homeRingMat);
  homeRing.rotation.x = -Math.PI / 2;
  homeRing.position.set(homeAnchor.approachWorldX, 0.16, homeAnchor.approachWorldZ);
  homeBeaconGroup.add(homeRing);

  const homeBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
  );
  const homeBeam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.42, 7.6, 16, 1, true)),
    homeBeamMat
  );
  homeBeam.position.set(hbPostX, 4.0, hbPostZ);
  homeBeaconGroup.add(homeBeam);

  // Address bollard beside porch steps
  const hbMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.72 })
  );
  const hbPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 2.35, 12)), hbMetalMat);
  hbPost.position.set(hbPostX, 1.3, hbPostZ);
  homeBeaconGroup.add(hbPost);

  const hbCanvas = document.createElement('canvas');
  hbCanvas.width = 320;
  hbCanvas.height = 128;
  const hbCtx = hbCanvas.getContext('2d');
  if (hbCtx) {
    hbCtx.fillStyle = '#06281e';
    hbCtx.fillRect(0, 0, 320, 128);
    hbCtx.strokeStyle = '#34d399';
    hbCtx.lineWidth = 6;
    hbCtx.strokeRect(4, 4, 312, 120);
    hbCtx.fillStyle = '#6ee7b7';
    hbCtx.font = 'bold 26px sans-serif';
    hbCtx.textAlign = 'center';
    hbCtx.fillText('МОЙ ДОМ №12', 160, 48);
    hbCtx.fillStyle = '#ffffff';
    hbCtx.font = 'bold 28px sans-serif';
    hbCtx.fillText(`ПОДЪЕЗД ${homeAnchor.porchNumber} · КВ. ${homeAnchor.apartmentNumber}`, 160, 92);
  }
  const hbTex = track(new THREE.CanvasTexture(hbCanvas));
  hbTex.colorSpace = THREE.SRGBColorSpace;
  hbTex.anisotropy = Math.min(4, maxAnisotropy);
  const hbBoard = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.38, 0.56, 0.08)),
    [
      hbMetalMat,
      hbMetalMat,
      hbMetalMat,
      hbMetalMat,
      track(new THREE.MeshBasicMaterial({ map: hbTex })),
      track(new THREE.MeshBasicMaterial({ map: hbTex })),
    ]
  );
  hbBoard.position.set(hbPostX, 2.48, hbPostZ);
  hbBoard.rotation.y = Math.atan2(-hbInX, -hbInZ);
  homeBeaconGroup.add(hbBoard);
  highwayGroup.add(homeBeaconGroup);

  const warmUpCityStep = (): boolean => {
    ensureCityReady();
    return true;
  };

  const getCityWarmupProgress = (): number => {
    return cityAssetsReady ? 1 : cityWarmupStage / 9;
  };

  /* ==========================================================================
     POOLED 3D GARAGE CARS ON PARKING LOTS, GAS STATIONS, CAR WASHES & СТО LIFTS
     ========================================================================== */
  interface PooledVenueGarageCar {
    rosterIndex: number;
    wrapper: THREE.Group;
    car3d: Car3DInstance;
    inUse: boolean;
  }

  const MAX_VENUE_GARAGE_CARS = 48;
  const VENUE_CAR_LOD_DIST_SQ = 550 * 550;
  const venueGarageCarPool: PooledVenueGarageCar[] = [];
  let venueWarmupRosterCursor = 0;
  let cachedNeighborhoodVenueCars: VenueParkedCarPlacement[] = [];
  let lastVenueAssignX = Number.NaN;
  let lastVenueAssignZ = Number.NaN;

  const createPooledVenueCar = (rosterIdx: number): PooledVenueGarageCar => {
    const safeIdx =
      ((rosterIdx % GARAGE_PARKING_SHOWCASE_ROSTER.length) +
        GARAGE_PARKING_SHOWCASE_ROSTER.length) %
      GARAGE_PARKING_SHOWCASE_ROSTER.length;
    const spec = GARAGE_PARKING_SHOWCASE_ROSTER[safeIdx];
    const car3d = createCar3D(spec.chassisId, spec.bodyHex, spec.neonHex, false, undefined, false);
    car3d.setBrakeLights(false);
    const wrapper = new THREE.Group();
    wrapper.add(car3d.group);
    wrapper.scale.setScalar(spec.scale);
    wrapper.visible = false;
    highwayGroup.add(wrapper);
    const item: PooledVenueGarageCar = {
      rosterIndex: safeIdx,
      wrapper,
      car3d,
      inUse: false,
    };
    venueGarageCarPool.push(item);
    return item;
  };

  /* ==========================================================================
     ANIMATED CAR WASH HIGH-PRESSURE WATER & FOAM MIST SPRAY JETS
     ========================================================================== */
  const MAX_WASH_MIST = 108;
  const washMistGeo = track(new THREE.DodecahedronGeometry(0.24, 0));
  const washMistMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xdff9ff,
      transparent: true,
      opacity: 0.24,
      blending: THREE.NormalBlending,
      depthWrite: false,
    })
  );
  const washMistInst = new THREE.InstancedMesh(washMistGeo, washMistMat, MAX_WASH_MIST);
  washMistInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  washMistInst.frustumCulled = false;
  for (let i = 0; i < MAX_WASH_MIST; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    washMistInst.setMatrixAt(i, _dummy.matrix);
  }
  highwayGroup.add(washMistInst);
  type WashSprayAnchor = { worldX: number; worldZ: number; rotY: number };
  let activeWashSprayAnchors: WashSprayAnchor[] = [];

  /* ==========================================================================
     NEIGHBORHOOD STREAMING UPDATER (Rebuilds ONLY when crossing a 260m cell!)
     ========================================================================== */
  let venuePoolNeedsFill = false;

  const assignNearestVenueCars = (
    refX: number,
    refZ: number,
    maxNewCarsPerCall = MAX_VENUE_GARAGE_CARS
  ): boolean => {
    lastVenueAssignX = refX;
    lastVenueAssignZ = refZ;

    for (let i = 0; i < venueGarageCarPool.length; i++) {
      venueGarageCarPool[i].inUse = false;
      venueGarageCarPool[i].wrapper.visible = false;
    }
    if (cachedNeighborhoodVenueCars.length === 0) return true;

    cachedNeighborhoodVenueCars.sort((a, b) => {
      const da = (a.worldX - refX) * (a.worldX - refX) + (a.worldZ - refZ) * (a.worldZ - refZ);
      const db = (b.worldX - refX) * (b.worldX - refX) + (b.worldZ - refZ) * (b.worldZ - refZ);
      return da - db;
    });

    let createdNow = 0;
    let deferredAny = false;
    const assignLimit = Math.min(MAX_VENUE_GARAGE_CARS, cachedNeighborhoodVenueCars.length);
    for (let i = 0; i < assignLimit; i++) {
      const plc = cachedNeighborhoodVenueCars[i];
      const dx = plc.worldX - refX;
      const dz = plc.worldZ - refZ;
      if (dx * dx + dz * dz > VENUE_CAR_LOD_DIST_SQ) break;

      const desiredIdx =
        ((plc.rosterIndex % GARAGE_PARKING_SHOWCASE_ROSTER.length) +
          GARAGE_PARKING_SHOWCASE_ROSTER.length) %
        GARAGE_PARKING_SHOWCASE_ROSTER.length;

      let chosen: PooledVenueGarageCar | undefined;
      for (let p = 0; p < venueGarageCarPool.length; p++) {
        const cand = venueGarageCarPool[p];
        if (!cand.inUse && cand.rosterIndex === desiredIdx) {
          chosen = cand;
          break;
        }
      }
      if (!chosen && venueGarageCarPool.length < MAX_VENUE_GARAGE_CARS) {
        if (createdNow < maxNewCarsPerCall) {
          chosen = createPooledVenueCar(desiredIdx);
          createdNow++;
        } else {
          deferredAny = true;
        }
      }
      if (!chosen && !deferredAny) {
        for (let p = 0; p < venueGarageCarPool.length; p++) {
          if (!venueGarageCarPool[p].inUse) {
            chosen = venueGarageCarPool[p];
            break;
          }
        }
      }
      if (chosen) {
        const rSpec = GARAGE_PARKING_SHOWCASE_ROSTER[chosen.rosterIndex];
        chosen.inUse = true;
        chosen.wrapper.position.set(plc.worldX, plc.worldY, plc.worldZ);
        chosen.wrapper.rotation.set(0, plc.worldRotY, 0);
        chosen.wrapper.scale.setScalar(rSpec.scale);
        chosen.wrapper.visible = true;
      }
    }
    return !deferredAny;
  };

  let streamedCenterIx = Number.NaN;
  let streamedCenterIz = Number.NaN;

  const hydrateBlockSlot = (slot: CityBlockSlot) => {
    if (!billboardTemplates) return;
    const bx = slot.bx;
    const bz = slot.bz;

    if (isCanalBlock(bx, bz)) {
      slot.islandMesh.visible = false;
      if (ensureSlotCanalGroup) {
        ensureSlotCanalGroup(slot).visible = true;
      } else if (slot.canalGroup) {
        slot.canalGroup.visible = true;
      }
      for (let q = 0; q < 4; q++) {
        slot.plotAsphaltMeshes[q].visible = false;
        slot.plotSolidMeshes[q].visible = false;
        slot.plotWindowMeshes[q].visible = false;
        slot.plotSignMeshes[q].visible = false;
        slot.plotAccentMeshes[q].visible = false;
        slot.plotGraffitiMeshes[q].visible = false;
      }
      slot.landscapeSolidMesh.visible = false;
      slot.landscapeLightMesh.visible = false;
      for (let b = 0; b < BILLBOARD_SLOTS_PER_BLOCK; b++) {
        slot.billboards[b].placedVisible = false;
        slot.billboards[b].root.visible = false;
      }
      slot.venueCollected = true;
      return;
    }

    slot.islandMesh.visible = true;
    if (slot.canalGroup) slot.canalGroup.visible = false;
    slot.landscapeSolidMesh.visible = true;
    slot.landscapeLightMesh.visible = true;

    for (let q = 0; q < 4; q++) {
      slot.plotSolidMeshes[q].visible = true;
      const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
      const arch = getOrBuildArchetype(archIdx);
      slot.plotSolidMeshes[q].geometry = arch.solidGeo;

      if (arch.asphaltGeo) {
        slot.plotAsphaltMeshes[q].visible = true;
        slot.plotAsphaltMeshes[q].geometry = arch.asphaltGeo;
      } else {
        slot.plotAsphaltMeshes[q].visible = false;
      }

      if (arch.windowGeo) {
        slot.plotWindowMeshes[q].visible = true;
        slot.plotWindowMeshes[q].geometry = arch.windowGeo;
      } else {
        slot.plotWindowMeshes[q].visible = false;
      }

      if (arch.signGeo) {
        slot.plotSignMeshes[q].visible = true;
        slot.plotSignMeshes[q].geometry = arch.signGeo;
      } else {
        slot.plotSignMeshes[q].visible = false;
      }

      if (arch.accentGeo) {
        slot.plotHasAccent[q] = true;
        slot.plotAccentMeshes[q].visible = true;
        slot.plotAccentMeshes[q].geometry = arch.accentGeo;
      } else {
        slot.plotHasAccent[q] = false;
        slot.plotAccentMeshes[q].visible = false;
      }

      if (arch.graffitiGeo) {
        slot.plotHasGraffiti[q] = true;
        slot.plotGraffitiMeshes[q].visible = true;
        slot.plotGraffitiMeshes[q].geometry = arch.graffitiGeo;
      } else {
        slot.plotHasGraffiti[q] = false;
        slot.plotGraffitiMeshes[q].visible = false;
      }

      if (!slot.venueCollected) {
        const plotCars = getPlotParkedCarPlacements(bx, bz, q);
        for (let cIdx = 0; cIdx < plotCars.length; cIdx++) {
          cachedNeighborhoodVenueCars.push(plotCars[cIdx]);
        }

        const plotWashes = getPlotCarWashSprayAnchors(bx, bz, q);
        for (let wIdx = 0; wIdx < plotWashes.length; wIdx++) {
          activeWashSprayAnchors.push(plotWashes[wIdx]);
        }
      }
    }
    slot.venueCollected = true;

    const landIdx = selectBlockLandscapeIndex(bx, bz);
    const landTpl = getOrBuildLandscapeTemplate(landIdx);
    slot.landscapeSolidMesh.geometry = landTpl.solidGeo;
    slot.landscapeLightMesh.geometry = landTpl.lightGeo;

    const bPlacements = getBlockBillboardPlacements(bx, bz);
    for (let b = 0; b < BILLBOARD_SLOTS_PER_BLOCK; b++) {
      const bp = bPlacements[b];
      const bSlot = slot.billboards[b];
      bSlot.placedVisible = bp.visible;
      bSlot.root.visible = bp.visible;
      if (bp.visible) {
        bSlot.root.position.set(bp.localX, 0.12, bp.localZ);
        bSlot.root.rotation.y = bp.rotY;
        bSlot.frameMesh.geometry = billboardTemplates.frameGeos[bp.styleIdx];
        bSlot.adMesh.geometry = billboardTemplates.adFaceGeos[bp.styleIdx][bp.adIdx];
        bSlot.lightMesh.geometry = billboardTemplates.lightGeos[bp.styleIdx];
      }
    }
  };

  const rebuildNeighborhoodIfMoved = (
    centerIx: number,
    centerIz: number,
    _refX = centerIx * CITY_BLOCK_PITCH,
    _refZ = centerIz * CITY_BLOCK_PITCH
  ) => {
    ensureCityReady();
    if (!cityBaseReady) return;
    if (centerIx === streamedCenterIx && centerIz === streamedCenterIz) return;
    const isInitialBoot = Number.isNaN(streamedCenterIx);
    streamedCenterIx = centerIx;
    streamedCenterIz = centerIz;

    cityGroundPlane.position.set(centerIx * CITY_BLOCK_PITCH, -0.08, centerIz * CITY_BLOCK_PITCH);
    if (!roadGridBuilt) return;

    // 1. Reposition 5x5 Intersections + Toggle Even-Avenue Tramway Crossing Rails
    let cellCursor = 0;
    for (let dz = -GRID_RADIUS; dz <= GRID_RADIUS; dz++) {
      for (let dx = -GRID_RADIUS; dx <= GRID_RADIUS; dx++) {
        const cell = intersectionCells[cellCursor++];
        cell.ix = centerIx + dx;
        cell.iz = centerIz + dz;
        cell.root.position.set(
          cell.ix * CITY_BLOCK_PITCH,
          0,
          cell.iz * CITY_BLOCK_PITCH
        );
        cell.nsTramCrossMesh.visible = hasTramLine('ns', cell.ix);
        cell.ewTramCrossMesh.visible = hasTramLine('ew', cell.iz);
      }
    }

    // 2. Shape ALL 20 N-S and ALL 20 E-W road segments immediately (zero late road pop-in!)
    pendingRoadTasks.length = 0;
    let nsCursor = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 1; dz++) {
        const idx = nsCursor++;
        shapeNsSegment(nsSegments[idx], centerIx + dx, centerIz + dz);
        nsSegments[idx].group.visible = true;
      }
    }

    let ewCursor = 0;
    for (let dx = -2; dx <= 1; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const idx = ewCursor++;
        shapeEwSegment(ewSegments[idx], centerIx + dx, centerIz + dz);
        ewSegments[idx].group.visible = true;
      }
    }

    // 3. Populate ALL 16 Urban Blocks & nearby Venue Cars synchronously
    activeWashSprayAnchors = [];
    cachedNeighborhoodVenueCars = [];
    lastVenueAssignX = Number.NaN;
    lastVenueAssignZ = Number.NaN;

    if (cityShellsReady && billboardTemplates) {
      assignBlockSlotsForCenter(centerIx, centerIz, true, isInitialBoot);
    }
    venuePoolNeedsFill = isInitialBoot
      ? true
      : !assignNearestVenueCars(_refX, _refZ, 6);
  };

  const emitSparks = (
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex = 0xffd35c
  ) => {
    if (!highwayBaseBuilt) return;
    _sparkColor.setHex(colorHex);
    for (let n = 0; n < count; n++) {
      const s = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 0.6;
      s.y = y + Math.random() * 0.35;
      s.z = z + (Math.random() - 0.5) * 0.6;
      s.vx = (Math.random() - 0.5) * 12;
      s.vy = 2.4 + Math.random() * 6.5;
      s.vz = (Math.random() - 0.5) * 12;
      s.maxLife = 0.22 + Math.random() * 0.24;
      s.life = s.maxLife;
      sparkMesh.setColorAt((sparkCursor - 1 + MAX_SPARKS) % MAX_SPARKS, _sparkColor);
    }
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  };

  const updateBikeHeadlight = (
    worldX: number,
    worldZ: number,
    headingYaw: number,
    leanAngle: number,
    pitchPlusWheelie: number,
    highBeam: boolean,
    groundY = 0,
    forwardOffset = 0.85
  ) => {
    if (!highwayBaseBuilt) return;
    const fwdX = -Math.sin(headingYaw);
    const fwdZ = -Math.cos(headingYaw);
    const rightX = Math.cos(headingYaw);
    const rightZ = -Math.sin(headingYaw);

    const lampY = 0.92 + groundY;
    bikeHeadlight.position.set(
      worldX + fwdX * forwardOffset,
      lampY,
      worldZ + fwdZ * forwardOffset
    );
    bikeHeadlight.intensity = highBeam ? 7.2 : 4.4;
    bikeHeadlight.distance = highBeam ? 76 : 48;
    bikeHeadlight.angle = highBeam ? 0.62 : 0.56;
    bikeHeadlight.penumbra = 1.0;

    const aimDist = (highBeam ? 64 : 36) + forwardOffset;
    const aimY = Math.max(
      -0.4,
      lampY + Math.tan(pitchPlusWheelie - (highBeam ? 0.018 : 0.048)) * aimDist
    );
    const leanShift = -leanAngle * (highBeam ? 6.5 : 3.2);
    bikeHeadlight.target.position.set(
      worldX + fwdX * aimDist + rightX * leanShift,
      aimY,
      worldZ + fwdZ * aimDist + rightZ * leanShift
    );
  };

  const addSkidMark = (
    worldX: number,
    worldZ: number,
    headingYaw: number,
    intensity01: number,
    groundY = 0
  ) => {
    if (!highwayBaseBuilt) return;
    _dummy.position.set(worldX, 0.02 + groundY, worldZ);
    _dummy.rotation.set(0, headingYaw, 0);
    const wScale = 0.85 + intensity01 * 0.45;
    _dummy.scale.set(wScale, 1, 1.08);
    _dummy.updateMatrix();
    skidMesh.setMatrixAt(skidCursor, _dummy.matrix);
    skidCursor = (skidCursor + 1) % MAX_SKIDS;
    skidMesh.instanceMatrix.needsUpdate = true;
  };

  const emitTireSmoke = (worldX: number, worldZ: number, vx: number, vz: number) => {
    if (!highwayBaseBuilt) return;
    for (let n = 0; n < 2; n++) {
      const p = smokePuffs[smokeCursor];
      smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
      p.active = true;
      p.x = worldX + (Math.random() - 0.5) * 0.35;
      p.y = 0.14 + Math.random() * 0.12;
      p.z = worldZ + (Math.random() - 0.5) * 0.35;
      p.vx = vx * 0.25 + (Math.random() - 0.5) * 2.2;
      p.vy = 1.1 + Math.random() * 1.6;
      p.vz = vz * 0.25 + (Math.random() - 0.5) * 2.2;
      p.maxLife = 0.45 + Math.random() * 0.3;
      p.life = p.maxLife;
    }
  };

  const applyWeatherVisuals = (preset: WeatherPreset, isGarage: boolean) => {
    currentWeather = preset;

    if (preset === 'sunset') {
      activeHighwayFogHex = 0x2c1635;
      activeHighwayFogDensity = 0.0029;
      ambientLight.color.setHex(0x422848);
      ambientLight.intensity = 0.72;
      moonDirLight.color.setHex(0xff9e5e);
      moonDirLight.intensity = 1.42;
      hemiLight.color.setHex(0xd97757);
      hemiLight.groundColor.setHex(0x281532);
      hemiLight.intensity = 1.12;
    } else if (preset === 'rain') {
      activeHighwayFogHex = 0x111528;
      activeHighwayFogDensity = 0.0045;
      ambientLight.color.setHex(0x323b5c);
      ambientLight.intensity = 0.68;
      moonDirLight.color.setHex(0x7c92e9);
      moonDirLight.intensity = 0.78;
      hemiLight.color.setHex(0x5264a8);
      hemiLight.groundColor.setHex(0x121428);
      hemiLight.intensity = 1.05;
    } else {
      activeHighwayFogHex = highwayFogHex;
      activeHighwayFogDensity = preset === 'wet' ? 0.0034 : 0.0031;
      ambientLight.color.setHex(0x221b3e);
      ambientLight.intensity = 0.65;
      moonDirLight.color.setHex(0x9fb4ff);
      moonDirLight.intensity = 1.05;
      hemiLight.color.setHex(0x6c78d8);
      hemiLight.groundColor.setHex(0x1a1030);
      hemiLight.intensity = 1.08;
    }

    if (highwayBaseBuilt) {
      const skyColorAttr = skyGeo.getAttribute('color') as THREE.BufferAttribute;
      if (preset === 'sunset') {
        skyColorAttr.array.set(skySunsetCols);
        moonDisc.visible = true;
        (moonDisc.material as THREE.MeshBasicMaterial).color.setHex(0xffb469);
        moonHalo.visible = true;
        starPoints.visible = false;
        rainLines.visible = false;
      } else if (preset === 'rain') {
        skyColorAttr.array.set(skyRainCols);
        moonDisc.visible = false;
        moonHalo.visible = false;
        starPoints.visible = false;
        rainLines.visible = true;
      } else {
        skyColorAttr.array.set(skyNightCols);
        moonDisc.visible = true;
        (moonDisc.material as THREE.MeshBasicMaterial).color.setHex(0xfff6e0);
        moonHalo.visible = true;
        starPoints.visible = true;
        rainLines.visible = false;
      }
      skyColorAttr.needsUpdate = true;

      const isWetSurface = preset === 'wet' || preset === 'rain';
      const activeEnv = envReflectionsEnabled ? studioEnvTex : null;
      const nextRoadRoughMap = isWetSurface ? puddleRoughnessTex : null;
      const nextEnvMap = isWetSurface ? activeEnv : null;

      const roadChanged =
        roadMat.roughnessMap !== nextRoadRoughMap || roadMat.envMap !== nextEnvMap;
      roadMat.roughnessMap = nextRoadRoughMap;
      roadMat.roughness = isWetSurface ? 0.42 : 0.78;
      roadMat.metalness = isWetSurface ? 0.34 : 0.08;
      roadMat.envMap = nextEnvMap;
      roadMat.envMapIntensity = isWetSurface ? 1.45 : 0.20;
      if (roadChanged) roadMat.needsUpdate = true;

      const interChanged =
        intersectionAsphaltMat.roughnessMap !== nextRoadRoughMap ||
        intersectionAsphaltMat.envMap !== nextEnvMap;
      intersectionAsphaltMat.roughnessMap = nextRoadRoughMap;
      intersectionAsphaltMat.roughness = isWetSurface ? 0.44 : 0.80;
      intersectionAsphaltMat.metalness = isWetSurface ? 0.32 : 0.06;
      intersectionAsphaltMat.envMap = nextEnvMap;
      intersectionAsphaltMat.envMapIntensity = isWetSurface ? 1.35 : 0.18;
      if (interChanged) intersectionAsphaltMat.needsUpdate = true;

      if (smokeMat) {
        smokeMat.color.setHex(isWetSurface ? 0xbae6fd : 0xdbe4f0);
        smokeMat.opacity = isWetSurface ? 0.2 : 0.26;
      }

      if (roadGridBuilt) {
        if (lampPoolMat) {
          lampPoolMat.opacity = preset === 'sunset' ? 0.14 : isWetSurface ? 0.30 : 0.21;
        }
        if (blockPavingMat) {
          const pavingChanged = blockPavingMat.envMap !== nextEnvMap;
          blockPavingMat.roughness = isWetSurface ? 0.46 : 0.82;
          blockPavingMat.metalness = isWetSurface ? 0.26 : 0.08;
          blockPavingMat.envMap = nextEnvMap;
          blockPavingMat.envMapIntensity = isWetSurface ? 1.10 : 0.16;
          if (pavingChanged) blockPavingMat.needsUpdate = true;
        }
      }
      if (buildingMaterialsBuilt && parkingAsphaltMat) {
        const parkChanged = parkingAsphaltMat.envMap !== nextEnvMap;
        parkingAsphaltMat.roughness = isWetSurface ? 0.24 : 0.72;
        parkingAsphaltMat.metalness = isWetSurface ? 0.44 : 0.14;
        parkingAsphaltMat.envMap = nextEnvMap;
        parkingAsphaltMat.envMapIntensity = isWetSurface ? 1.52 : 0.24;
        if (parkChanged) parkingAsphaltMat.needsUpdate = true;
      }
    }

    if (isGarage) {
      ambientLight.color.setHex(0x221b3e);
      ambientLight.intensity = 0.65;
      hemiLight.color.setHex(0x6c78d8);
      hemiLight.groundColor.setHex(0x1a1030);
      hemiLight.intensity = 1.08;
    } else {
      bgColor.setHex(activeHighwayFogHex);
      fog.color.setHex(activeHighwayFogHex);
      fog.density = activeHighwayFogDensity;
    }
  };

  const enableEnvReflections = () => {
    if (envReflectionsEnabled) return;
    envReflectionsEnabled = true;
    scene.environment = studioEnvTex;
    if (highwayBaseBuilt) {
      applyWeatherVisuals(currentWeather, garageGroup.visible);
    }
  };

  let interiorModeActive = false;

  const setSceneMode = (mode: GameScreenMode) => {
    interiorModeActive = false;
    const isGarage = mode === 'garage';
    if (isGarage) {
      ensureGarageBuilt();
    } else {
      ensureCityReady();
    }
    garageGroup.visible = isGarage;
    highwayGroup.visible = !isGarage;
    scene.environment = envReflectionsEnabled ? studioEnvTex : null;
    scene.environmentIntensity = isGarage ? 1.0 : 0.78;

    if (isGarage) {
      ambientLight.color.setHex(0x221b3e);
      ambientLight.intensity = 0.65;
      hemiLight.color.setHex(0x6c78d8);
      hemiLight.groundColor.setHex(0x1a1030);
      hemiLight.intensity = 1.08;
      bgColor.setHex(garageSkyHex);
      fog.color.setHex(garageSkyHex);
      fog.density = 0.016;
    } else {
      ambientLight.color.setHex(0x221b3e);
      ambientLight.intensity = 0.65;
      rebuildNeighborhoodIfMoved(
        Math.round(5.5 / CITY_BLOCK_PITCH),
        Math.round(-48 / CITY_BLOCK_PITCH),
        5.5,
        -48
      );
      applyWeatherVisuals(currentWeather, false);
    }
  };

  let interiorDarkActive = false;

  const syncInteriorEnvironmentLights = () => {
    if (!interiorModeActive) return;
    if (interiorDarkActive) {
      scene.environmentIntensity = 0.08;
      ambientLight.color.setHex(0x0c0e1d);
      ambientLight.intensity = 0.14;
      hemiLight.color.setHex(0x2e3f6e);
      hemiLight.groundColor.setHex(0x080a12);
      hemiLight.intensity = 0.15;
    } else {
      scene.environmentIntensity = 0.34;
      ambientLight.color.setHex(0x221b3e);
      ambientLight.intensity = 0.68;
      hemiLight.color.setHex(0xdce6ff);
      hemiLight.groundColor.setHex(0x3a2b22);
      hemiLight.intensity = 0.62;
    }
  };

  const setInteriorMode = (active: boolean) => {
    interiorModeActive = active;
    if (active) {
      garageGroup.visible = false;
      highwayGroup.visible = false;
      scene.environment = envReflectionsEnabled ? studioEnvTex : null;
      syncInteriorEnvironmentLights();
      bgColor.setHex(0x060913);
      fog.color.setHex(0x060913);
      fog.density = 0.004;
    } else {
      ambientLight.color.setHex(0x221b3e);
      ambientLight.intensity = 0.65;
      scene.environmentIntensity = 0.78;
      setSceneMode('highway');
    }
  };

  const setInteriorDarkMode = (dark: boolean) => {
    interiorDarkActive = dark;
    syncInteriorEnvironmentLights();
  };

  const setWeatherPreset = (preset: WeatherPreset) => {
    applyWeatherVisuals(preset, garageGroup.visible);
  };

  setSceneMode(initialMode);

  const setGarageNeon = (neonHex: string) => {
    pendingGarageNeon = neonHex;
    if (!garageBuilt) return;
    garageNeonMat.color.set(neonHex);
    garageRimLight.color.set(neonHex);
  };

  const _nearWashesScratch: WashSprayAnchor[] = [];

  const updateEnvironment = (
    mode: GameScreenMode,
    playerWorldX: number,
    playerWorldZ: number,
    elapsedSec: number,
    dt: number,
    cameraPos?: THREE.Vector3
  ) => {
    if (interiorModeActive) {
      return;
    }
    if (mode === 'garage') {
      // Progressively warm up 3D venue cars once city assets are ready (Garage Frame 1 stays 100% stall-free)
      if (cityAssetsReady && venueGarageCarPool.length < MAX_VENUE_GARAGE_CARS) {
        createPooledVenueCar(
          venueWarmupRosterCursor % GARAGE_PARKING_SHOWCASE_ROSTER.length
        );
        venueWarmupRosterCursor++;
      }
      return;
    }

    if (!cityBaseReady) {
      ensureCityReady();
    }
    envUpdateTicks++;
    let didHeavyFrameWork = false;

    if (cameraPos) {
      skyAnchor.position.copy(cameraPos);
    }

    if (animatedCanalWaterMat) {
      animatedCanalWaterMat.uniforms.uTime.value = elapsedSec;
      for (let bi = 0; bi < animatedCanalBoats.length; bi++) {
        const cb = animatedCanalBoats[bi];
        if (!cb.root.parent || !cb.root.parent.visible) continue;
        cb.root.position.y =
          AQUAPARK_WATER_BASE_Y + 0.08 + Math.sin(elapsedSec * 1.85 + cb.phase) * 0.055;
        cb.root.rotation.x = Math.sin(elapsedSec * 1.45 + cb.phase * 1.3) * 0.024;
        cb.root.rotation.z = Math.cos(elapsedSec * 1.7 + cb.phase * 0.8) * 0.030;
      }
    }

    const centerIx = Math.round(playerWorldX / CITY_BLOCK_PITCH);
    const centerIz = Math.round(playerWorldZ / CITY_BLOCK_PITCH);
    rebuildNeighborhoodIfMoved(centerIx, centerIz, playerWorldX, playerWorldZ);

    if (cityShellsReady) {
      while (pendingRoadTasks.length > 0) {
        const task = pendingRoadTasks.shift()!;
        if (task.isNs) {
          const slot = nsSegments[task.slotIdx];
          shapeNsSegment(slot, task.a, task.b);
          slot.group.visible = true;
        } else {
          const slot = ewSegments[task.slotIdx];
          shapeEwSegment(slot, task.a, task.b);
          slot.group.visible = true;
        }
      }

      let hydratedThisFrame = 0;
      for (let b = 0; b < blockSlots.length; b++) {
        const s = blockSlots[b];
        if (!s.needsHydrate) continue;
        hydrateBlockSlot(s);
        s.needsHydrate = false;
        s.group.visible = true;
        venuePoolNeedsFill = true;
        hydratedThisFrame++;
        didHeavyFrameWork = true;
        if (hydratedThisFrame >= 1) break;
      }

      if (atlasWarmupStage < 3 && envUpdateTicks >= 1) {
        warmUpAtlasStep();
      } else if (!didHeavyFrameWork && envUpdateTicks >= 2 && atlasWarmupStage < 4) {
        warmUpAtlasStep();
        didHeavyFrameWork = true;
      }

      if (!realUrbanLife && !urbanLifeLoadPromise && (atlasWarmupStage >= 3 || envUpdateTicks >= 8)) {
        ensureUrbanLifeLoading();
      }

      if (
        !didHeavyFrameWork &&
        atlasWarmupStage >= 4 &&
        envUpdateTicks >= 24 &&
        envUpdateTicks % 18 === 0 &&
        landscapeWarmupCursor < LANDSCAPE_TEMPLATE_COUNT
      ) {
        while (
          landscapeWarmupCursor < LANDSCAPE_TEMPLATE_COUNT &&
          landscapeTemplateCache[landscapeWarmupCursor]
        ) {
          landscapeWarmupCursor++;
        }
        if (landscapeWarmupCursor < LANDSCAPE_TEMPLATE_COUNT) {
          getOrBuildLandscapeTemplate(landscapeWarmupCursor++);
          didHeavyFrameWork = true;
        }
      }

      if (!didHeavyFrameWork && cachedNeighborhoodVenueCars.length > 0) {
        const vMoveDx = playerWorldX - lastVenueAssignX;
        const vMoveDz = playerWorldZ - lastVenueAssignZ;
        if (
          venuePoolNeedsFill ||
          Number.isNaN(lastVenueAssignX) ||
          vMoveDx * vMoveDx + vMoveDz * vMoveDz > 32 * 32
        ) {
          venuePoolNeedsFill = !assignNearestVenueCars(
            playerWorldX,
            playerWorldZ,
            2
          );
        }
      }
    } else if (!didHeavyFrameWork && envUpdateTicks >= 2 && atlasWarmupStage < 4) {
      warmUpAtlasStep();
    }

    // Smart Distance LOD for urban block fine details (> 340m culls accents, billboards & wall murals)
    for (let b = 0; b < blockSlots.length; b++) {
      const slot = blockSlots[b];
      if (slot.needsHydrate) continue;
      const bdx = slot.group.position.x - playerWorldX;
      const bdz = slot.group.position.z - playerWorldZ;
      const dSq = bdx * bdx + bdz * bdz;
      const nearDetail = dSq < 340 * 340;
      const nearMural = dSq < 285 * 285;
      if (slot.landscapeLightMesh.visible !== nearDetail) {
        slot.landscapeLightMesh.visible = nearDetail;
        for (let q = 0; q < 4; q++) {
          slot.plotAccentMeshes[q].visible = nearDetail && slot.plotHasAccent[q];
        }
        for (let bb = 0; bb < slot.billboards.length; bb++) {
          const bSlot = slot.billboards[bb];
          bSlot.root.visible = nearDetail && bSlot.placedVisible;
        }
      }
      for (let q = 0; q < 4; q++) {
        const wantG = nearMural && slot.plotHasGraffiti[q];
        if (slot.plotGraffitiMeshes[q].visible !== wantG) {
          slot.plotGraffitiMeshes[q].visible = wantG;
        }
      }
    }

    // Animate 3D High-Pressure Water & Active Foam Mist Spray inside nearby Car Wash Bays (zero per-frame array alloc!)
    if (roadGridBuilt) {
      _nearWashesScratch.length = 0;
      for (let i = 0; i < activeWashSprayAnchors.length; i++) {
        const wa = activeWashSprayAnchors[i];
        const dx = wa.worldX - playerWorldX;
        const dz = wa.worldZ - playerWorldZ;
        if (dx * dx + dz * dz < 165 * 165) {
          _nearWashesScratch.push(wa);
          if (_nearWashesScratch.length >= 4) break;
        }
      }

      if (_nearWashesScratch.length === 0) {
        for (let i = 0; i < MAX_WASH_MIST; i++) {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          washMistInst.setMatrixAt(i, _dummy.matrix);
        }
      } else {
        for (let i = 0; i < MAX_WASH_MIST; i++) {
          const wa = _nearWashesScratch[i % _nearWashesScratch.length];
          const phase = ((elapsedSec * 2.6 + i * 0.137) % 1 + 1) % 1;
          const cosR = Math.cos(wa.rotY);
          const sinR = Math.sin(wa.rotY);
          const sideSign = i % 3 === 0 ? 0 : i % 2 === 0 ? -1 : 1;
          const localZ = (((i * 29) % 100) / 100 - 0.5) * 8.2;

          let lx = 0;
          let ly = 0;
          if (sideSign === 0) {
            lx = Math.sin(i * 1.9 + elapsedSec * 3.2) * (0.25 + phase * 1.45);
            ly = 3.55 - phase * 2.85;
          } else {
            lx = sideSign * (2.15 - phase * 1.85);
            ly = 2.45 - phase * 1.75 + Math.sin(i * 2.3) * 0.25;
          }

          const wx = wa.worldX + lx * cosR + localZ * sinR;
          const wz = wa.worldZ - lx * sinR + localZ * cosR;
          const sc = (0.35 + phase * 1.45) * (1 - phase * 0.35);

          _dummy.position.set(wx, Math.max(0.22, ly), wz);
          _dummy.rotation.set(phase * 3.1, i * 0.7, 0);
          _dummy.scale.set(sc * 0.95, sc * 0.72, sc * 1.15);
          _dummy.updateMatrix();
          washMistInst.setMatrixAt(i, _dummy.matrix);
        }
      }
      washMistInst.instanceMatrix.needsUpdate = true;
    }

    // Pulse Home Porch Beacon subtly when player is within visible district distance
    const hbDistSq =
      (playerWorldX - homeAnchor.approachWorldX) ** 2 +
      (playerWorldZ - homeAnchor.approachWorldZ) ** 2;
    const hbVis = hbDistSq < 360 * 360;
    if (homeBeaconGroup.visible !== hbVis) homeBeaconGroup.visible = hbVis;
    if (hbVis) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 2.8);
      homeBeamMat.opacity = 0.12 + pulse * 0.14;
      homeRingMat.opacity = 0.36 + pulse * 0.34;
    }

    // Update 3D Rain Streaks around camera when raining
    if (rainLines.visible && cameraPos) {
      const rAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const fallOffset = (elapsedSec * 44) % 34;
      for (let i = 0; i < RAIN_DROPS; i++) {
        const rx = cameraPos.x + rainSeeds[i * 3];
        let ry = rainSeeds[i * 3 + 1] - fallOffset;
        if (ry < 0) ry += 34;
        const rz = cameraPos.z + rainSeeds[i * 3 + 2];
        rAttr.setXYZ(i * 2, rx, ry, rz);
        rAttr.setXYZ(i * 2 + 1, rx + 0.14, ry - 1.35, rz + 0.18);
      }
      rAttr.needsUpdate = true;
    }

    // Update live synchronized 2-axis 3D Traffic Lights with Smart Distance LOD
    if (roadGridBuilt) {
      const blinkOn = isGreenBlinkLit(elapsedSec);
      for (let i = 0; i < intersectionCells.length; i++) {
        const cell = intersectionCells[i];
        const idx = cell.root.position.x - playerWorldX;
        const idz = cell.root.position.z - playerWorldZ;
        const iDistSq = idx * idx + idz * idz;
        const interVisible = iDistSq < 345 * 345;
        if (cell.root.visible !== interVisible) {
          cell.root.visible = interVisible;
        }
        if (iDistSq > 225 * 225) continue;

        const nsPhase = getIntersectionLightState(cell.ix, cell.iz, 'ns', elapsedSec);
        const ewPhase = getIntersectionLightState(cell.ix, cell.iz, 'ew', elapsedSec);

        cell.nsRedMesh.material = nsPhase === 'red' ? lensRedOnMat : lensOffMat;
        cell.nsYellowMesh.material = nsPhase === 'yellow' ? lensYellowOnMat : lensOffMat;
        cell.nsGreenMesh.material =
          nsPhase === 'green' || (nsPhase === 'blink_green' && blinkOn)
            ? lensGreenOnMat
            : lensOffMat;

        cell.ewRedMesh.material = ewPhase === 'red' ? lensRedOnMat : lensOffMat;
        cell.ewYellowMesh.material = ewPhase === 'yellow' ? lensYellowOnMat : lensOffMat;
        cell.ewGreenMesh.material =
          ewPhase === 'green' || (ewPhase === 'blink_green' && blinkOn)
            ? lensGreenOnMat
            : lensOffMat;
      }
    }

    // Update tire smoke / water mist spray puffs
    let anySmokeUpdated = false;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = smokePuffs[i];
      if (!p.active) continue;
      anySmokeUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        smokeInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const progress = 1 - p.life / p.maxLife;
      const sc = (0.45 + progress * 1.95) * (1 - progress * 0.45);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(progress * 2, i, 0);
      _dummy.scale.set(sc, sc * 0.72, sc);
      _dummy.updateMatrix();
      smokeInst.setMatrixAt(i, _dummy.matrix);
    }
    if (anySmokeUpdated) {
      smokeInst.instanceMatrix.needsUpdate = true;
    }

    // Update contact sparks
    let anySparkUpdated = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (!s.active) continue;
      anySparkUpdated = true;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
        _dummy.updateMatrix();
        sparkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= 18 * dt;
      if (s.y < 0.03) {
        s.y = 0.03;
        s.vy = Math.abs(s.vy) * 0.35;
      }
      const sc = Math.max(0.1, s.life / s.maxLife);
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(sc, sc, sc * 1.3);
      _dummy.updateMatrix();
      sparkMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anySparkUpdated) {
      sparkMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const resolveRoadInfrastructureCollisions = (
    worldX: number,
    worldZ: number,
    radius = 0.52
  ): UrbanStaticCollisionResult => {
    const nearIx = Math.round(worldX / CITY_BLOCK_PITCH);
    const nearIz = Math.round(worldZ / CITY_BLOCK_PITCH);
    const poleHitR = radius + 0.22;
    const poleHitRSq = poleHitR * poleHitR;

    // 0. Enclosed City Aquapark & Pool Promenade Guardrail (strictly matches inner pool coping ±83m Z, ±92m X)
    const canalCenterZ = (CANAL_BLOCK_Z + 0.5) * CITY_BLOCK_PITCH;
    const dzCanal = worldZ - canalCenterZ;
    const poolHalfZ = AQUAPARK_WATER_DEPTH * 0.5 + 0.6;
    const poolHalfX = AQUAPARK_WATER_WIDTH * 0.5 + 0.6;
    if (Math.abs(dzCanal) < poolHalfZ) {
      const nearestBlockCenterX = (Math.floor(worldX / CITY_BLOCK_PITCH) + 0.5) * CITY_BLOCK_PITCH;
      const dxBlockCenter = worldX - nearestBlockCenterX;
      if (Math.abs(dxBlockCenter) < poolHalfX) {
        const penZ = poolHalfZ - Math.abs(dzCanal);
        const penX = poolHalfX - Math.abs(dxBlockCenter);
        if (penZ <= penX) {
          const signZ = dzCanal >= 0 ? 1 : -1;
          return {
            hit: true,
            resolvedX: worldX,
            resolvedZ: canalCenterZ + signZ * (poolHalfZ + radius),
            normalX: 0,
            normalZ: signZ,
            hitLabel: 'АКВАПАРК · ПЕРИЛА БАССЕЙНА',
          };
        }
        const signX = dxBlockCenter >= 0 ? 1 : -1;
        return {
          hit: true,
          resolvedX: nearestBlockCenterX + signX * (poolHalfX + radius),
          resolvedZ: worldZ,
          normalX: signX,
          normalZ: 0,
          hitLabel: 'АКВАПАРК · БОРТ БАССЕЙНА',
        };
      }
    }

    // 1. 4 Corner Intersection Traffic Signal Masts at (ix*260 ± 15.6, iz*260 ± 15.6)
    const interX = nearIx * CITY_BLOCK_PITCH;
    const interZ = nearIz * CITY_BLOCK_PITCH;
    if (Math.abs(worldX - interX) < 18 && Math.abs(worldZ - interZ) < 18) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = interX + sx * 15.6;
          const pz = interZ + sz * 15.6;
          const dx = worldX - px;
          const dz = worldZ - pz;
          if (Math.abs(dx) < poleHitR && Math.abs(dz) < poleHitR) {
            const dSq = dx * dx + dz * dz;
            if (dSq < poleHitRSq) {
              const dist = Math.sqrt(dSq) || 0.001;
              const nx = dx / dist;
              const nz = dz / dist;
              return {
                hit: true,
                resolvedX: px + nx * poleHitR,
                resolvedZ: pz + nz * poleHitR,
                normalX: nx,
                normalZ: nz,
                hitLabel: 'ОПОРА СВЕТОФОРА',
              };
            }
          }
        }
      }
    }

    const latOffset = ROAD_WIDTH / 2 + 1.9;

    // 2. Cantilevered Streetlamp Poles along N-S Avenues
    if (Math.abs(worldX - interX) < 26) {
      const segIz = Math.floor(worldZ / CITY_BLOCK_PITCH);
      const zMid = (segIz + 0.5) * CITY_BLOCK_PITCH;
      for (let l = 0; l < 4; l++) {
        const wz = zMid - 84 + l * 56;
        if (Math.abs(worldZ - wz) > 3.2) continue;
        const ev = evalNsRoadAtZ(nearIx, wz);
        const rotY = Math.atan(ev.dxdz);
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        for (const side of [-1, 1]) {
          const pxLocal = side * latOffset;
          const px = ev.centerX + pxLocal * cosY;
          const pz = wz - pxLocal * sinY;
          const dx = worldX - px;
          const dz = worldZ - pz;
          const dSq = dx * dx + dz * dz;
          if (dSq < poleHitRSq) {
            const dist = Math.sqrt(dSq) || 0.001;
            const nx = dx / dist;
            const nz = dz / dist;
            return {
              hit: true,
              resolvedX: px + nx * poleHitR,
              resolvedZ: pz + nz * poleHitR,
              normalX: nx,
              normalZ: nz,
              hitLabel: 'ОПОРА ОСВЕЩЕНИЯ',
            };
          }
        }
      }
    }

    // 3. Cantilevered Streetlamp Poles along E-W Streets
    if (Math.abs(worldZ - interZ) < 26) {
      const segIx = Math.floor(worldX / CITY_BLOCK_PITCH);
      const xMid = (segIx + 0.5) * CITY_BLOCK_PITCH;
      for (let l = 0; l < 4; l++) {
        const wx = xMid - 84 + l * 56;
        if (Math.abs(worldX - wx) > 3.2) continue;
        const ev = evalEwRoadAtX(nearIz, wx);
        const rotY = Math.PI / 2 - Math.atan(ev.dzdx);
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        for (const side of [-1, 1]) {
          const pxLocal = side * latOffset;
          const px = wx + pxLocal * cosY;
          const pz = ev.centerZ - pxLocal * sinY;
          const dx = worldX - px;
          const dz = worldZ - pz;
          const dSq = dx * dx + dz * dz;
          if (dSq < poleHitRSq) {
            const dist = Math.sqrt(dSq) || 0.001;
            const nx = dx / dist;
            const nz = dz / dist;
            return {
              hit: true,
              resolvedX: px + nx * poleHitR,
              resolvedZ: pz + nz * poleHitR,
              normalX: nx,
              normalZ: nz,
              hitLabel: 'ОПОРА ОСВЕЩЕНИЯ',
            };
          }
        }
      }
    }

    if (realAutoWorld) {
      const awHit = realAutoWorld.resolveCollisions(worldX, worldZ, radius);
      if (awHit.hit) return awHit;
    }

    return {
      hit: false,
      resolvedX: worldX,
      resolvedZ: worldZ,
      normalX: 0,
      normalZ: 0,
      hitLabel: '',
    };
  };

  return {
    urbanLife: urbanLifeProxy,
    autoWorld: autoWorldProxy,
    warmUpCityStep,
    getCityWarmupProgress,
    enableEnvReflections,
    setSceneMode,
    setInteriorMode,
    setInteriorDarkMode,
    setGarageNeon,
    setWeatherPreset,
    resolveRoadInfrastructureCollisions,
    updateBikeHeadlight,
    addSkidMark,
    emitTireSmoke,
    updateEnvironment,
    emitSparks,
    dispose: () => {
      envDisposed = true;
      urbanLifeProxy.dispose();
      autoWorldProxy.dispose();
      for (const v of venueGarageCarPool) v.car3d.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
