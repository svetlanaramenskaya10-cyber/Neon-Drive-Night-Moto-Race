import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type {
  ApartmentSeatId,
  ApartmentSeatPose,
  InteriorAudioCallbacks,
  InteriorInteractResult,
  MirrorRenderCallbacks,
  PlayerApartmentRig,
  SmartHomeState,
  SmartHomeToggleKey,
} from './playerApartment3d';
import type { PlayerAppearanceConfig } from './types';

interface BoxCollider2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

const DACHA_FLOOR2_Y = 3.2;

export function buildPlayerDachaInteriorRig(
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
  // WARM COUNTRY CHALET PROCEDURAL TEXTURES (Siberian Larch, Cedar, Rug, Slate)
  // =========================================================================
  const larchFloorTex = makeTextCanvas(512, 512, (ctx) => {
    ctx.fillStyle = '#5c3419';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      const y = row * 64;
      const shade = (row % 3) * 8 - 8;
      ctx.fillStyle = `rgb(${98 + shade}, ${56 + Math.floor(shade * 0.6)}, ${27 + Math.floor(shade * 0.4)})`;
      ctx.fillRect(0, y + 1, 512, 62);
      ctx.strokeStyle = 'rgba(42, 20, 8, 0.36)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        const gy = y + 8 + g * 9;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(170, gy + ((row + g) % 3) - 1, 340, gy - ((row + g) % 2), 512, gy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(22, 10, 4, 0.72)';
      ctx.fillRect(0, y, 512, 2);
      const splitX = ((row * 193 + 96) % 440) + 32;
      ctx.fillRect(splitX, y, 2, 64);
    }
  });
  larchFloorTex.wrapS = THREE.RepeatWrapping;
  larchFloorTex.wrapT = THREE.RepeatWrapping;
  larchFloorTex.repeat.set(4, 4);

  const woolRugTex = makeTextCanvas(256, 256, (ctx) => {
    ctx.fillStyle = '#e7dfd1';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(130, 104, 78, 0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 228, 228);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 208, 208);
  });

  const slateStoneTex = makeTextCanvas(256, 256, (ctx) => {
    ctx.fillStyle = '#292c34';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      const y = r * 32;
      const offset = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        const x = c * 64 + offset;
        const v = 42 + ((r * 13 + c * 29) % 24);
        ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 6})`;
        ctx.fillRect(x + 2, y + 2, 60, 28);
      }
    }
  });
  slateStoneTex.wrapS = THREE.RepeatWrapping;
  slateStoneTex.wrapT = THREE.RepeatWrapping;
  slateStoneTex.repeat.set(2, 3);

  const larchFloorMat = makeMat({ map: larchFloorTex, roughness: 0.42, metalness: 0.04 });
  const darkOakMat = makeMat({ color: 0x3b2112, roughness: 0.52, metalness: 0.05 });
  const warmTimberWallMat = makeMat({ color: 0x6b3d20, roughness: 0.65, metalness: 0.03 });
  const cedarSaunaMat = makeMat({ color: 0xa15a29, roughness: 0.58, metalness: 0.04 });
  const creamPlasterMat = makeMat({ color: 0xe7ded0, roughness: 0.72, metalness: 0.02 });
  const slateMat = makeMat({ map: slateStoneTex, roughness: 0.82, metalness: 0.08 });
  const blackIronMat = makeMat({ color: 0x181c24, roughness: 0.36, metalness: 0.78 });
  const brushedBrassMat = makeMat({ color: 0xd4a448, roughness: 0.28, metalness: 0.85 });
  const marbleCounterMat = makeMat({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.06 });
  const linenSofaMat = makeMat({ color: 0xd6cfc3, roughness: 0.88, metalness: 0.02 });
  const caramelLeatherMat = makeMat({ color: 0x7c3e1d, roughness: 0.42, metalness: 0.08 });
  const woolRugMat = makeMat({ map: woolRugTex, roughness: 0.94, metalness: 0.0 });
  const emeraldPaintMat = makeMat({ color: 0x115e46, roughness: 0.28, metalness: 0.38 });
  const glassRailMat = makePhysMat({
    color: 0xcbeafe,
    transparent: true,
    opacity: 0.26,
    roughness: 0.08,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const forestWindowGlassMat = makePhysMat({
    color: 0xbfe7ff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.06,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // =========================================================================
  // LIGHTING & INTERACTIVE CHALET STATE
  // =========================================================================
  let daylightOn = true;
  let neonGarlandOn = true;
  let curtainsOpen = true;
  let curtainsFrac = 1;
  let fireplaceOn = true;
  let saltLampOn = true;
  let saunaSteamTimer = 0;
  let acOn = true;
  let tvChannel = 1;
  let fridgeOpen = false;
  let fridgeFrac = 0;
  let fridgeSnackIdx = 0;
  let tapRunning = false;
  let bedBlanketOn = false;
  let bedBlanketFrac = 0;
  let mirrorCallbacks: MirrorRenderCallbacks | null = null;
  const recliner1 = { isOpen: false, openFrac: 0 };
  let billiardRollTimer = 0;

  const mainFillLight = new THREE.PointLight(0xffe6c7, 3.0, 24, 1.3);
  mainFillLight.position.set(-3.2, 5.2, -1.6);
  rootGroup.add(mainFillLight);

  const kitchenLight = new THREE.PointLight(0xffedd5, 2.5, 16, 1.4);
  kitchenLight.position.set(3.4, 2.75, -3.5);
  rootGroup.add(kitchenLight);

  const foyerLight = new THREE.PointLight(0xfde68a, 1.8, 12, 1.4);
  foyerLight.position.set(0.4, 2.75, 5.4);
  rootGroup.add(foyerLight);

  const saunaWarmLight = new THREE.PointLight(0xf59e0b, 2.0, 9, 1.5);
  saunaWarmLight.position.set(-5.0, 2.4, 5.0);
  rootGroup.add(saunaWarmLight);

  const loftBedroomLight = new THREE.PointLight(0xfef3c7, 2.3, 14, 1.4);
  loftBedroomLight.position.set(3.0, 5.4, -3.8);
  rootGroup.add(loftBedroomLight);

  const billiardLampLight = new THREE.PointLight(0xfde047, 1.9, 10, 1.4);
  billiardLampLight.position.set(2.2, 5.0, 4.2);
  rootGroup.add(billiardLampLight);

  const fireLight = new THREE.PointLight(0xff7b29, 3.4, 15, 1.45);
  fireLight.position.set(-6.1, 0.9, -2.0);
  rootGroup.add(fireLight);

  const saltLampLight = new THREE.PointLight(0xfb923c, 1.15, 6.5, 1.6);
  saltLampLight.position.set(-4.85, 0.85, -1.7);
  rootGroup.add(saltLampLight);

  const garlandLightA = new THREE.PointLight(0x38bdf8, 1.0, 14, 1.5);
  garlandLightA.position.set(-3.6, 5.4, -5.2);
  rootGroup.add(garlandLightA);

  const garlandLightB = new THREE.PointLight(0xf472b6, 1.0, 14, 1.5);
  garlandLightB.position.set(2.2, 5.2, -5.2);
  rootGroup.add(garlandLightB);

  const tvAmbientLight = new THREE.PointLight(0xfbbf24, 1.2, 9, 1.5);
  tvAmbientLight.position.set(-4.8, 1.6, 1.4);
  rootGroup.add(tvAmbientLight);

  // =========================================================================
  // 1. CHALET ARCHITECTURE SHELL (15m x 15m Floor 1 + A-Frame Gable + Loft)
  // =========================================================================
  // Ground floor deck
  addBox(rootGroup, 15.2, 0.16, 15.2, 0, -0.08, 0, larchFloorMat);

  // West wall (X = -7.5)
  addBox(rootGroup, 0.22, 4.35, 15.2, -7.55, 2.15, 0, warmTimberWallMat);
  // East wall (X = +7.5)
  addBox(rootGroup, 0.22, 4.35, 15.2, 7.55, 2.15, 0, warmTimberWallMat);

  // South front wall (Z = +7.5) with doorway centered at X = 0 (width 1.4m)
  addBox(rootGroup, 6.85, 4.35, 0.22, -4.15, 2.15, 7.55, warmTimberWallMat);
  addBox(rootGroup, 6.85, 4.35, 0.22, 4.15, 2.15, 7.55, warmTimberWallMat);
  addBox(rootGroup, 1.7, 2.0, 0.22, 0, 3.35, 7.55, warmTimberWallMat);

  // Front oak entrance door (Z = +7.44)
  addBox(rootGroup, 1.52, 2.38, 0.14, 0, 1.19, 7.45, darkOakMat);
  addBox(rootGroup, 1.26, 2.22, 0.08, 0, 1.13, 7.41, makeMat({ color: 0x7c2d12, roughness: 0.45 }));
  addBox(
    rootGroup,
    0.58,
    0.88,
    0.04,
    0,
    1.54,
    7.36,
    makeMat({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.75 })
  );
  addBox(rootGroup, 0.06, 0.22, 0.08, -0.48, 1.08, 7.34, brushedBrassMat);
  addBox(rootGroup, 1.38, 0.03, 0.78, 0, 0.015, 6.82, woolRugMat);

  // North Panoramic Glass Wall Frame (Z = -7.5) + Gable Triangle Framing
  addBox(rootGroup, 15.2, 0.34, 0.24, 0, 0.15, -7.55, darkOakMat);
  for (const mullionX of [-7.35, -5.0, -2.5, -0.1, 2.4, 4.9, 7.35]) {
    const hBeam = Math.max(4.1, 6.8 - Math.abs(mullionX) * 0.34);
    addBox(rootGroup, 0.16, hBeam, 0.22, mullionX, hBeam * 0.5, -7.52, blackIronMat);
  }
  addBox(rootGroup, 15.0, 0.16, 0.2, 0, 3.22, -7.52, blackIronMat);
  // Glass panes across the North wall
  addBox(rootGroup, 14.8, 6.4, 0.05, 0, 3.2, -7.55, forestWindowGlassMat);

  // Pitched A-Frame Timber Roof Slopes (West & East slopes meeting at X=0, Y=6.85)
  const roofLeft = new THREE.Mesh(track(new THREE.BoxGeometry(8.1, 0.24, 15.4)), warmTimberWallMat);
  roofLeft.position.set(-3.75, 5.5, 0);
  roofLeft.rotation.z = 0.33;
  rootGroup.add(roofLeft);

  const roofRight = new THREE.Mesh(track(new THREE.BoxGeometry(8.1, 0.24, 15.4)), warmTimberWallMat);
  roofRight.position.set(3.75, 5.5, 0);
  roofRight.rotation.z = -0.33;
  rootGroup.add(roofRight);

  // Exposed Heavy Dark Oak A-Frame Rafters & Skylight Star Window
  for (const beamZ of [-6.4, -3.2, 0.0, 3.2, 6.4]) {
    const bl = new THREE.Mesh(track(new THREE.BoxGeometry(7.9, 0.24, 0.24)), darkOakMat);
    bl.position.set(-3.75, 5.36, beamZ);
    bl.rotation.z = 0.33;
    rootGroup.add(bl);
    const br = new THREE.Mesh(track(new THREE.BoxGeometry(7.9, 0.24, 0.24)), darkOakMat);
    br.position.set(3.75, 5.36, beamZ);
    br.rotation.z = -0.33;
    rootGroup.add(br);
  }
  // Ridge beam + Edison Chandelier hanging at (-3.2, 4.5, -2.0)
  addBox(rootGroup, 0.34, 0.34, 15.4, 0, 6.72, 0, darkOakMat);
  addBox(rootGroup, 0.05, 1.35, 0.05, -3.2, 5.15, -2.0, blackIronMat);
  const chanRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.95, 0.04, 10, 28)),
    blackIronMat
  );
  chanRing.rotation.x = Math.PI / 2;
  chanRing.position.set(-3.2, 4.45, -2.0);
  rootGroup.add(chanRing);
  const bulbGlowMat = makeMat({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.08, 10, 10)), bulbGlowMat);
    bulb.position.set(-3.2 + Math.cos(a) * 0.95, 4.52, -2.0 + Math.sin(a) * 0.95);
    rootGroup.add(bulb);
  }

  // Soft Blue/Amber Glowing Chalet Garland Strips along North Gable & Mezzanine Beam
  const neonStripMats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const gx = THREE.MathUtils.lerp(-6.8, 6.8, t);
    const gy = 6.3 - Math.abs(gx) * 0.31;
    const nMat = track(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
    neonStripMats.push(nMat);
    const bead = new THREE.Mesh(track(new THREE.SphereGeometry(0.055, 8, 8)), nMat);
    bead.position.set(gx, gy, -7.26);
    rootGroup.add(bead);
  }

  // Motorized Linen Curtains along Panoramic North Glass
  const curtainMat = makeMat({ color: 0xd6cfc3, roughness: 0.9 });
  const curtainLeftGroup = new THREE.Group();
  curtainLeftGroup.position.set(-7.1, 2.4, -7.28);
  addBox(curtainLeftGroup, 3.2, 4.8, 0.08, 1.6, 0, 0, curtainMat);
  rootGroup.add(curtainLeftGroup);

  const curtainRightGroup = new THREE.Group();
  curtainRightGroup.position.set(-0.2, 2.4, -7.28);
  addBox(curtainRightGroup, 3.2, 4.8, 0.08, -1.6, 0, 0, curtainMat);
  rootGroup.add(curtainRightGroup);

  // =========================================================================
  // 2. NIGHT PINE FOREST BACKYARD DIORAMA OUTSIDE NORTH GLASS (Z < -7.6)
  // =========================================================================
  const nightGrassMat = makeMat({ color: 0x0f2e1c, roughness: 0.95 });
  addBox(rootGroup, 26, 0.14, 18, 0, -0.25, -16.8, nightGrassMat);
  // Starry night backdrop & glowing crescent moon behind forest
  const skyBackdropMat = track(
    new THREE.MeshBasicMaterial({ color: 0x070b18, side: THREE.DoubleSide })
  );
  addBox(rootGroup, 34, 16, 0.2, 0, 6.0, -25.8, skyBackdropMat);
  const moonMesh = new THREE.Mesh(
    track(new THREE.CircleGeometry(1.15, 24)),
    track(new THREE.MeshBasicMaterial({ color: 0xfef3c7 }))
  );
  moonMesh.position.set(-4.2, 8.2, -25.2);
  rootGroup.add(moonMesh);

  // Sculpted Pines, Silver Birches & Garden Lanterns outside
  const pineLeafMat = makeMat({ color: 0x114229, roughness: 0.85 });
  const trunkMat = makeMat({ color: 0x3b2616, roughness: 0.9 });
  const treePlacements: Array<[number, number, number]> = [
    [-9.5, -11.5, 1.15],
    [-6.2, -13.2, 1.35],
    [-3.1, -15.4, 1.45],
    [-0.4, -12.6, 1.1],
    [2.6, -14.8, 1.4],
    [5.8, -12.4, 1.2],
    [9.2, -13.6, 1.3],
    [-8.4, -17.5, 1.55],
    [-4.8, -19.2, 1.6],
    [1.4, -18.6, 1.55],
    [6.6, -17.8, 1.5],
  ];
  for (const [tx, tz, sc] of treePlacements) {
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14 * sc, 0.22 * sc, 1.6 * sc, 7)), trunkMat);
    trunk.position.set(tx, 0.55 * sc, tz);
    rootGroup.add(trunk);
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(
        track(new THREE.ConeGeometry((1.45 - tier * 0.28) * sc, (2.2 - tier * 0.3) * sc, 8)),
        pineLeafMat
      );
      cone.position.set(tx, (1.85 + tier * 1.15) * sc, tz);
      rootGroup.add(cone);
    }
  }
  // Glowing Outdoor Garden Lanterns & Drifting Fireflies
  const gardenGlowMat = track(new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
  for (const lx of [-5.2, -1.6, 2.4, 5.6]) {
    addBox(rootGroup, 0.1, 0.85, 0.1, lx, 0.22, -9.8, blackIronMat);
    addBox(rootGroup, 0.18, 0.22, 0.18, lx, 0.72, -9.8, gardenGlowMat);
  }
  const fireflyMesh = track(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 6, 6),
      track(new THREE.MeshBasicMaterial({ color: 0xbef264 }))
    )
  );
  const fireflies: Array<{ mesh: THREE.Mesh; bx: number; by: number; bz: number; phase: number }> = [];
  for (let f = 0; f < 14; f++) {
    const ff = f === 0 ? fireflyMesh : fireflyMesh.clone();
    const bx = -7.5 + ((f * 2.13) % 15);
    const by = 0.9 + ((f * 0.67) % 2.4);
    const bz = -9.6 - ((f * 1.43) % 6.2);
    ff.position.set(bx, by, bz);
    rootGroup.add(ff);
    fireflies.push({ mesh: ff, bx, by, bz, phase: f * 0.9 });
  }

  // =========================================================================
  // 3. 2ND FLOOR MEZZANINE DECK, BALUSTRADES & FLOATING OAK STAIRCASE
  // =========================================================================
  // 3 Floor-2 sections leaving stairwell opening at X=[+5.1..+7.5], Z=[-2.6..+3.5]
  addBox(rootGroup, 5.3, 0.18, 15.0, 2.45, DACHA_FLOOR2_Y - 0.09, 0, larchFloorMat);
  addBox(rootGroup, 2.4, 0.18, 4.9, 6.3, DACHA_FLOOR2_Y - 0.09, -5.05, larchFloorMat);
  addBox(rootGroup, 2.4, 0.18, 4.0, 6.3, DACHA_FLOOR2_Y - 0.09, 5.5, larchFloorMat);

  // Glass + Oak Balustrade overlooking Living Room (X = -0.15, Z in [-7.3..+7.3])
  addBox(rootGroup, 0.06, 0.96, 14.6, -0.15, DACHA_FLOOR2_Y + 0.48, 0, glassRailMat);
  addBox(rootGroup, 0.14, 0.08, 14.7, -0.15, DACHA_FLOOR2_Y + 0.98, 0, darkOakMat);
  for (let pz = -7.2; pz <= 7.21; pz += 2.4) {
    addBox(rootGroup, 0.1, 1.0, 0.1, -0.15, DACHA_FLOOR2_Y + 0.5, pz, blackIronMat);
  }
  // Stairwell drop guardrails on Floor 2
  addBox(rootGroup, 0.06, 0.96, 6.1, 5.1, DACHA_FLOOR2_Y + 0.48, 0.45, glassRailMat);
  addBox(rootGroup, 0.12, 0.08, 6.2, 5.1, DACHA_FLOOR2_Y + 0.98, 0.45, darkOakMat);
  addBox(rootGroup, 2.35, 0.08, 0.12, 6.28, DACHA_FLOOR2_Y + 0.98, 3.52, darkOakMat);
  addBox(rootGroup, 2.35, 0.94, 0.06, 6.28, DACHA_FLOOR2_Y + 0.47, 3.52, glassRailMat);

  // 14 Floating Oak Stair Treads climbing smoothly from Z = +3.4 (Y=0) to Z = -2.5 (Y=3.2)
  const treadLedMat = makeMat({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.9 });
  for (let s = 0; s < 14; s++) {
    const frac = (s + 1) / 14;
    const ty = frac * DACHA_FLOOR2_Y;
    const tz = THREE.MathUtils.lerp(3.45, -2.45, frac);
    addBox(rootGroup, 2.15, 0.1, 0.46, 6.25, ty - 0.05, tz, darkOakMat);
    addBox(rootGroup, 1.9, 0.025, 0.04, 6.25, ty - 0.11, tz + 0.18, treadLedMat);
  }
  // Firewood & Wine Pantry Enclosure cleanly tucking under the upper stairs
  addBox(rootGroup, 2.2, 1.45, 3.8, 6.25, 0.72, -0.65, warmTimberWallMat);

  // =========================================================================
  // 4. LIVING HALL: GRAND STONE FIREPLACE, LIVE FIRE, SOFA, TV, GUITAR & LAMPS
  // =========================================================================
  // Living Room Woven Rug
  addBox(rootGroup, 4.8, 0.025, 5.6, -4.4, 0.015, -1.8, woolRugMat);

  // Stacked Slate Fireplace Hearth + Tall Chimney (X = -7.0, Z = -2.0)
  addBox(rootGroup, 0.95, 0.34, 2.6, -6.98, 0.17, -2.0, slateMat);
  addBox(rootGroup, 0.82, 4.9, 1.9, -7.02, 2.62, -2.0, slateMat);
  addBox(rootGroup, 0.92, 0.16, 2.25, -6.96, 1.32, -2.0, darkOakMat);
  // Firebox dark cavity + glowing birch logs + iron grate
  addBox(rootGroup, 0.5, 0.85, 1.25, -6.78, 0.76, -2.0, makeMat({ color: 0x0b0b0e, roughness: 0.9 }));
  for (let lg = 0; lg < 3; lg++) {
    const logM = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 8)),
      makeMat({ color: 0x451a03, emissive: 0x9a3412, emissiveIntensity: 0.45 })
    );
    logM.rotation.x = Math.PI / 2 + (lg - 1) * 0.14;
    logM.rotation.z = (lg - 1) * 0.15;
    logM.position.set(-6.72, 0.46 + lg * 0.06, -2.0 + (lg - 1) * 0.1);
    rootGroup.add(logM);
  }
  const emberMat = track(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
  addBox(rootGroup, 0.36, 0.06, 0.95, -6.72, 0.37, -2.0, emberMat);

  // Live Animated 3D Flame Tongues inside Hearth
  const flamesGroup = new THREE.Group();
  flamesGroup.position.set(-6.7, 0.56, -2.0);
  const flameTongues: Array<{ mesh: THREE.Mesh; baseZ: number; phase: number; h: number }> = [];
  const flameOuterMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9 })
  );
  const flameCoreMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
  );
  for (let f = 0; f < 7; f++) {
    const h = 0.32 + (f % 3) * 0.14;
    const cone = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.095, h, 6)),
      f % 2 === 0 ? flameOuterMat : flameCoreMat
    );
    const bz = -0.34 + (f / 6) * 0.68;
    cone.position.set((f % 2) * 0.04, h * 0.45, bz);
    flamesGroup.add(cone);
    flameTongues.push({ mesh: cone, baseZ: bz, phase: f * 1.15, h });
  }
  rootGroup.add(flamesGroup);

  // Cozy Plush Linen U-Sofa facing West toward Fireplace (seatX = -3.35, seatZ = -2.0)
  addBox(rootGroup, 1.02, 0.44, 2.75, -3.28, 0.24, -2.0, linenSofaMat);
  addBox(rootGroup, 0.26, 0.86, 2.75, -2.9, 0.56, -2.0, linenSofaMat);
  addBox(rootGroup, 1.06, 0.62, 0.24, -3.3, 0.44, -3.25, linenSofaMat);
  addBox(rootGroup, 1.06, 0.62, 0.24, -3.3, 0.44, -0.75, linenSofaMat);
  addBox(rootGroup, 0.48, 0.12, 1.1, -3.35, 0.48, -2.55, makeMat({ color: 0x9a3412, roughness: 0.85 }));

  // Leather Wingback Lounge Armchair / Recliner (x = -3.85, z = -4.9)
  const recliner1Group = new THREE.Group();
  recliner1Group.position.set(-3.85, 0, -4.9);
  recliner1Group.rotation.y = 0.72;
  addBox(recliner1Group, 0.92, 0.36, 0.88, 0, 0.24, 0, caramelLeatherMat);
  addBox(recliner1Group, 0.16, 0.56, 0.88, -0.4, 0.42, 0, caramelLeatherMat);
  addBox(recliner1Group, 0.16, 0.56, 0.88, 0.4, 0.42, 0, caramelLeatherMat);
  const reclinerBackPivot = new THREE.Group();
  reclinerBackPivot.position.set(0, 0.4, 0.36);
  addBox(reclinerBackPivot, 0.86, 0.78, 0.2, 0, 0.38, 0, caramelLeatherMat);
  recliner1Group.add(reclinerBackPivot);
  const reclinerFootPivot = new THREE.Group();
  reclinerFootPivot.position.set(0, 0.24, -0.42);
  addBox(reclinerFootPivot, 0.76, 0.12, 0.44, 0, 0, -0.22, caramelLeatherMat);
  recliner1Group.add(reclinerFootPivot);
  rootGroup.add(recliner1Group);

  // Oak Coffee Table + Glowing Salt Lamp + Candle Cluster (x = -4.85, z = -2.0)
  addBox(rootGroup, 0.86, 0.08, 1.56, -4.85, 0.44, -2.0, darkOakMat);
  for (const [lx, lz] of [
    [-5.2, -2.65],
    [-4.5, -2.65],
    [-5.2, -1.35],
    [-4.5, -1.35],
  ]) {
    addBox(rootGroup, 0.07, 0.4, 0.07, lx, 0.2, lz, blackIronMat);
  }
  const saltLampMat = makeMat({
    color: 0xfb923c,
    emissive: 0xea580c,
    emissiveIntensity: 1.45,
    roughness: 0.4,
  });
  const saltCrystal = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.14, 0)), saltLampMat);
  saltCrystal.position.set(-4.85, 0.62, -1.65);
  rootGroup.add(saltCrystal);
  addBox(rootGroup, 0.22, 0.05, 0.22, -4.85, 0.5, -2.35, brushedBrassMat);
  addBox(rootGroup, 0.07, 0.16, 0.07, -4.88, 0.6, -2.35, creamPlasterMat);
  addBox(rootGroup, 0.07, 0.11, 0.07, -4.8, 0.58, -2.32, creamPlasterMat);

  // Acoustic Guitar leaning near Hearth (x = -6.55, z = +0.25)
  const guitarGroup = new THREE.Group();
  guitarGroup.position.set(-6.55, 0.52, 0.25);
  guitarGroup.rotation.y = 1.25;
  guitarGroup.rotation.z = -0.14;
  addBox(guitarGroup, 0.42, 0.52, 0.11, 0, 0, 0, makeMat({ color: 0xb45309, roughness: 0.35 }));
  addBox(guitarGroup, 0.09, 0.58, 0.05, 0, 0.5, 0, darkOakMat);
  addBox(guitarGroup, 0.14, 0.02, 0.16, 0, 0.06, 0.06, blackIronMat);
  rootGroup.add(guitarGroup);

  // Framed 65" Smart TV + Walnut Console on Sauna Wall (x = -4.9, z = +2.22, facing North -Z)
  addBox(rootGroup, 2.3, 0.52, 0.48, -4.9, 0.26, 2.18, darkOakMat);
  addBox(rootGroup, 1.98, 1.12, 0.06, -4.9, 1.38, 2.34, blackIronMat);
  const tvCanvas = document.createElement('canvas');
  tvCanvas.width = 512;
  tvCanvas.height = 288;
  const tvCtx = tvCanvas.getContext('2d')!;
  const tvTex = track(new THREE.CanvasTexture(tvCanvas));
  tvTex.colorSpace = THREE.SRGBColorSpace;
  const tvScreenMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.88, 1.04)),
    track(new THREE.MeshBasicMaterial({ map: tvTex }))
  );
  tvScreenMesh.position.set(-4.9, 1.38, 2.3);
  tvScreenMesh.rotation.y = Math.PI;
  rootGroup.add(tvScreenMesh);

  const TV_CHANNELS = [
    'ТВ выкл.',
    'Уютный камин & Джаз 4K',
    'АвтоНочь.com LIVE',
    'Кино о природе · Тайга',
    'Neon Drift Championship',
  ];
  let tvLastDraw = -1;
  const drawTv = (tSec: number) => {
    tvCtx.fillStyle = '#090d16';
    tvCtx.fillRect(0, 0, 512, 288);
    if (tvChannel === 0) {
      tvCtx.fillStyle = '#1e293b';
      tvCtx.font = 'bold 20px sans-serif';
      tvCtx.textAlign = 'center';
      tvCtx.fillText('SMART TV · РЕЖИМ ОЖИДАНИЯ', 256, 150);
    } else if (tvChannel === 1) {
      const grad = tvCtx.createLinearGradient(0, 288, 0, 40);
      grad.addColorStop(0, '#9a3412');
      grad.addColorStop(0.5, '#ea580c');
      grad.addColorStop(1, '#1c1917');
      tvCtx.fillStyle = grad;
      tvCtx.fillRect(0, 0, 512, 288);
      for (let i = 0; i < 6; i++) {
        const fx = 140 + i * 48 + Math.sin(tSec * 4 + i) * 10;
        const fh = 70 + Math.cos(tSec * 5.2 + i * 2) * 35;
        tvCtx.fillStyle = 'rgba(253, 224, 71, 0.72)';
        tvCtx.beginPath();
        tvCtx.moveTo(fx - 26, 265);
        tvCtx.lineTo(fx, 265 - fh);
        tvCtx.lineTo(fx + 26, 265);
        tvCtx.fill();
      }
      tvCtx.fillStyle = '#fef3c7';
      tvCtx.font = 'bold 18px sans-serif';
      tvCtx.textAlign = 'left';
      tvCtx.fillText('CH 1 · CHALET AMBIENT & JAZZ', 22, 34);
    } else if (tvChannel === 2) {
      tvCtx.fillStyle = '#082f49';
      tvCtx.fillRect(0, 0, 512, 288);
      tvCtx.fillStyle = '#38bdf8';
      tvCtx.font = 'bold 26px sans-serif';
      tvCtx.textAlign = 'left';
      tvCtx.fillText('АВТОНОЧЬ.COM · АУКЦИОН', 24, 48);
      tvCtx.fillStyle = '#f8fafc';
      tvCtx.font = '18px monospace';
      tvCtx.fillText('ЛОТ #482 · KAWASAKI / GTR / SEDAN', 24, 118);
      tvCtx.fillStyle = '#4ade80';
      tvCtx.fillText(`КУРС ДАЧНОГО ГАРАЖА: +14.2%`, 24, 162);
    } else if (tvChannel === 3) {
      const grad = tvCtx.createLinearGradient(0, 0, 0, 288);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#064e3b');
      tvCtx.fillStyle = grad;
      tvCtx.fillRect(0, 0, 512, 288);
      tvCtx.fillStyle = '#a7f3d0';
      tvCtx.font = 'bold 22px sans-serif';
      tvCtx.textAlign = 'left';
      tvCtx.fillText('CH 3 · НОЧНАЯ ТАЙГА 4K', 24, 42);
      const sx = ((tSec * 50) % 512);
      tvCtx.fillStyle = 'rgba(255,255,255,0.4)';
      tvCtx.fillRect(sx, 140, 28, 3);
    } else {
      tvCtx.fillStyle = '#1e1b4b';
      tvCtx.fillRect(0, 0, 512, 288);
      tvCtx.strokeStyle = '#ec4899';
      tvCtx.lineWidth = 3;
      tvCtx.strokeRect(20, 20, 472, 248);
      tvCtx.fillStyle = '#f472b6';
      tvCtx.font = 'bold 24px sans-serif';
      tvCtx.textAlign = 'center';
      tvCtx.fillText('NEON DRIFT PRO LEAGUE', 256, 146);
    }
    tvTex.needsUpdate = true;
  };
  drawTv(0);

  // =========================================================================
  // 5. CEDAR SAUNA / BANYA WITH HEATER STONES & ANIMATED STEAM (Z > 2.4)
  // =========================================================================
  // Partition walls leaving wide walk-in doorway at X = -2.55, Z = [+4.3..+6.0]
  addBox(rootGroup, 4.9, 2.95, 0.16, -4.95, 1.48, 2.45, warmTimberWallMat);
  addBox(rootGroup, 0.14, 2.95, 1.85, -2.55, 1.48, 3.38, glassRailMat);
  addBox(rootGroup, 0.14, 2.95, 1.4, -2.55, 1.48, 6.72, glassRailMat);
  addBox(rootGroup, 0.14, 0.72, 1.75, -2.55, 2.59, 5.15, darkOakMat);
  // Warm Cedar Slatted Interior Walls & Two-Tier Benches
  addBox(rootGroup, 0.12, 2.85, 4.8, -7.36, 1.45, 4.9, cedarSaunaMat);
  addBox(rootGroup, 4.7, 0.1, 4.8, -4.95, 0.05, 4.9, cedarSaunaMat);
  addBox(rootGroup, 1.1, 0.45, 3.2, -6.78, 0.34, 4.2, cedarSaunaMat);
  addBox(rootGroup, 0.72, 0.45, 3.2, -6.95, 0.85, 4.2, cedarSaunaMat);
  // Sauna Stove (`Каменка`) with Glowing Hot Stones + Wooden Bucket
  addBox(rootGroup, 0.82, 0.92, 0.82, -6.6, 0.5, 6.6, blackIronMat);
  const hotStoneMat = makeMat({
    color: 0x3f3f46,
    emissive: 0xea580c,
    emissiveIntensity: 1.35,
    roughness: 0.7,
  });
  for (let st = 0; st < 6; st++) {
    const stone = new THREE.Mesh(track(new THREE.DodecahedronGeometry(0.11, 0)), hotStoneMat);
    stone.position.set(-6.75 + (st % 3) * 0.16, 1.0, 6.45 + Math.floor(st / 3) * 0.25);
    rootGroup.add(stone);
  }
  addBox(rootGroup, 0.28, 0.24, 0.28, -5.85, 0.22, 6.8, cedarSaunaMat);
  const steamGroup = new THREE.Group();
  steamGroup.position.set(-6.6, 1.15, 6.6);
  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = makeMat({ color: 0xf8fafc, transparent: true, opacity: 0.28, roughness: 1 });
  for (let p = 0; p < 5; p++) {
    const puff = new THREE.Mesh(track(new THREE.SphereGeometry(0.18 + p * 0.03, 10, 8)), steamMat);
    puff.position.set((p % 2 === 0 ? -1 : 1) * 0.1, p * 0.28, 0);
    steamGroup.add(puff);
    steamPuffs.push(puff);
  }
  rootGroup.add(steamGroup);

  // =========================================================================
  // 6. COUNTRY KITCHEN, DINING TABLE, SAMOVAR, FRIDGE & BIKER PC DESK (East Floor 1)
  // =========================================================================
  // North Kitchen Countertop (X in [1.1..6.1], Z = -7.0)
  addBox(rootGroup, 4.9, 0.88, 0.82, 3.55, 0.44, -7.0, warmTimberWallMat);
  addBox(rootGroup, 4.96, 0.08, 0.88, 3.55, 0.92, -6.98, marbleCounterMat);
  // Brass Russian Samovar + Herbal Teapot (`Чай с мятой`)
  addBox(rootGroup, 0.24, 0.06, 0.24, 2.0, 0.99, -6.92, brushedBrassMat);
  const samovarBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.11, 0.42, 12)),
    brushedBrassMat
  );
  samovarBody.position.set(2.0, 1.24, -6.92);
  rootGroup.add(samovarBody);
  const teapotDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.085, 10, 10)),
    makeMat({ color: 0xfef3c7, roughness: 0.25 })
  );
  teapotDome.position.set(2.0, 1.52, -6.92);
  rootGroup.add(teapotDome);
  // Induction Stove + Copper Hood + Simmering Cast-Iron Pot
  addBox(rootGroup, 0.86, 0.04, 0.56, 3.6, 0.98, -6.96, blackIronMat);
  addBox(rootGroup, 0.34, 0.24, 0.34, 3.6, 1.12, -6.96, brushedBrassMat);
  addBox(rootGroup, 0.96, 0.55, 0.66, 3.6, 2.38, -7.02, brushedBrassMat);
  // Farmhouse Sink & Running Water Stream
  addBox(rootGroup, 0.68, 0.12, 0.5, 5.15, 0.95, -6.98, marbleCounterMat);
  addBox(rootGroup, 0.05, 0.28, 0.05, 5.15, 1.12, -7.16, brushedBrassMat);
  const sinkWaterMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.014, 0.02, 0.24, 8)),
    makeMat({ color: 0xbae6fd, transparent: true, opacity: 0.72 })
  );
  sinkWaterMesh.position.set(5.15, 1.05, -7.02);
  sinkWaterMesh.visible = false;
  rootGroup.add(sinkWaterMesh);

  // Vintage Emerald Smeg Refrigerator (X = +6.75, Z = -6.78)
  addBox(rootGroup, 0.92, 2.02, 0.88, 6.75, 1.01, -6.78, emeraldPaintMat);
  const fridgeInnerLight = new THREE.PointLight(0xfef9c3, 0, 3.5, 1.5);
  fridgeInnerLight.position.set(6.75, 1.4, -6.5);
  rootGroup.add(fridgeInnerLight);
  const fridgeDoorHinge = new THREE.Group();
  fridgeDoorHinge.position.set(7.18, 1.01, -6.34);
  addBox(fridgeDoorHinge, 0.88, 1.96, 0.08, -0.44, 0, 0, emeraldPaintMat);
  addBox(fridgeDoorHinge, 0.05, 0.38, 0.06, -0.78, 0.22, 0.06, brushedBrassMat);
  rootGroup.add(fridgeDoorHinge);

  // Solid Oak Dining Table & 4 Chairs (X = +2.8, Z = -3.3)
  addBox(rootGroup, 1.9, 0.09, 1.1, 2.8, 0.76, -3.3, darkOakMat);
  for (const [cx, cz] of [
    [1.98, -3.76],
    [3.62, -3.76],
    [1.98, -2.84],
    [3.62, -2.84],
  ]) {
    addBox(rootGroup, 0.08, 0.74, 0.08, cx, 0.37, cz, blackIronMat);
  }
  for (const [chx, chz, ry] of [
    [2.3, -4.15, 0],
    [3.3, -4.15, 0],
    [2.3, -2.45, Math.PI],
    [3.3, -2.45, Math.PI],
  ]) {
    const cg = new THREE.Group();
    cg.position.set(chx, 0, chz);
    cg.rotation.y = ry;
    addBox(cg, 0.44, 0.07, 0.44, 0, 0.46, 0, darkOakMat);
    addBox(cg, 0.44, 0.46, 0.07, 0, 0.72, -0.18, darkOakMat);
    rootGroup.add(cg);
  }
  addBox(rootGroup, 0.38, 0.06, 0.38, 2.8, 0.84, -3.3, brushedBrassMat);

  // Biker Auto-Portal Laptop Desk (`АвтоНочь.com`) & Trophy Corner (X = +2.65, Z = +6.55)
  addBox(rootGroup, 1.75, 0.07, 0.8, 2.65, 0.74, 6.55, darkOakMat);
  addBox(rootGroup, 0.08, 0.74, 0.68, 1.85, 0.37, 6.55, blackIronMat);
  addBox(rootGroup, 0.08, 0.74, 0.68, 3.45, 0.37, 6.55, blackIronMat);
  const laptopCanvasTex = makeTextCanvas(256, 144, (ctx) => {
    ctx.fillStyle = '#07131e';
    ctx.fillRect(0, 0, 256, 144);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('АвтоНочь.com', 14, 30);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '13px monospace';
    ctx.fillText('ДАЧНЫЙ ГАРАЖ · VIP', 14, 58);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('• Покупка авто и мото', 14, 86);
    ctx.fillText('• Перегон и апгрейды', 14, 108);
  });
  addBox(rootGroup, 0.68, 0.42, 0.04, 2.65, 1.0, 6.72, blackIronMat);
  const lScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.62, 0.36)),
    track(new THREE.MeshBasicMaterial({ map: laptopCanvasTex }))
  );
  lScreen.position.set(2.65, 1.0, 6.69);
  lScreen.rotation.y = Math.PI;
  rootGroup.add(lScreen);
  addBox(rootGroup, 0.62, 0.5, 0.56, 2.65, 0.46, 5.75, caramelLeatherMat);

  // =========================================================================
  // 7. 2ND FLOOR LOFT: MASTER BEDROOM, MIRRORED WARDROBE, BILLIARDS & TELESCOPE
  // =========================================================================
  // King-Size Timber Canopy Platform Bed (X = +2.2, Y = 3.2, Z = -5.6)
  addBox(rootGroup, 2.25, 0.36, 2.45, 2.2, DACHA_FLOOR2_Y + 0.18, -5.6, darkOakMat);
  addBox(rootGroup, 2.08, 0.24, 2.25, 2.2, DACHA_FLOOR2_Y + 0.48, -5.58, creamPlasterMat);
  addBox(rootGroup, 2.32, 1.25, 0.16, 2.2, DACHA_FLOOR2_Y + 0.85, -6.78, darkOakMat);
  addBox(rootGroup, 0.72, 0.12, 0.44, 1.65, DACHA_FLOOR2_Y + 0.66, -6.38, linenSofaMat);
  addBox(rootGroup, 0.72, 0.12, 0.44, 2.75, DACHA_FLOOR2_Y + 0.66, -6.38, linenSofaMat);

  // Cozy Plush Bed Blanket Group (`Плед`)
  const bedBlanketGroup = new THREE.Group();
  bedBlanketGroup.position.set(2.2, DACHA_FLOOR2_Y + 0.62, -5.12);
  addBox(
    bedBlanketGroup,
    2.14,
    0.09,
    1.52,
    0,
    0,
    0,
    makeMat({ color: 0x9a3412, roughness: 0.9 })
  );
  rootGroup.add(bedBlanketGroup);

  // Plush Bedroom Faux-Fur Rug & Nightstand Lantern
  addBox(rootGroup, 3.2, 0.025, 3.4, 2.2, DACHA_FLOOR2_Y + 0.015, -5.4, woolRugMat);
  addBox(rootGroup, 0.56, 0.52, 0.54, 0.68, DACHA_FLOOR2_Y + 0.26, -6.5, darkOakMat);
  addBox(rootGroup, 0.16, 0.24, 0.16, 0.68, DACHA_FLOOR2_Y + 0.66, -6.5, bulbGlowMat);

  // Bedroom Wardrobe + Real-Time Reflector Mirror on East Loft Wall (X = +6.9, Y = 3.2, Z = -5.1)
  addBox(rootGroup, 0.85, 2.25, 2.4, 6.95, DACHA_FLOOR2_Y + 1.12, -5.1, darkOakMat);
  addBox(rootGroup, 0.06, 2.1, 1.1, 6.5, DACHA_FLOOR2_Y + 1.1, -5.1, brushedBrassMat);
  const bedroomMirror = new Reflector(track(new THREE.PlaneGeometry(0.95, 1.92)), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x8899aa,
  });
  bedroomMirror.position.set(6.46, DACHA_FLOOR2_Y + 1.1, -5.1);
  bedroomMirror.rotation.y = -Math.PI / 2;
  const origMirrorBefore = bedroomMirror.onBeforeRender.bind(bedroomMirror);
  const origMirrorAfter = bedroomMirror.onAfterRender.bind(bedroomMirror);
  bedroomMirror.onBeforeRender = (renderer, scn, cam, geo, mat, grp) => {
    mirrorCallbacks?.onBeforeMirrorRender?.();
    origMirrorBefore(renderer, scn, cam, geo, mat, grp);
  };
  bedroomMirror.onAfterRender = (renderer, scn, cam, geo, mat, grp) => {
    origMirrorAfter(renderer, scn, cam, geo, mat, grp);
    mirrorCallbacks?.onAfterMirrorRender?.();
  };
  track(bedroomMirror);
  rootGroup.add(bedroomMirror);

  // 2nd Floor Billiard Table + Cues + Balls (X = +2.2, Y = 3.2, Z = +4.2)
  const baizeMat = makeMat({ color: 0x0f5132, roughness: 0.72, metalness: 0.05 });
  addBox(rootGroup, 1.65, 0.16, 2.85, 2.2, DACHA_FLOOR2_Y + 0.78, 4.2, darkOakMat);
  addBox(rootGroup, 1.38, 0.04, 2.58, 2.2, DACHA_FLOOR2_Y + 0.87, 4.2, baizeMat);
  for (const [bx, bz] of [
    [1.58, 3.0],
    [2.82, 3.0],
    [1.58, 5.4],
    [2.82, 5.4],
  ]) {
    addBox(rootGroup, 0.14, 0.76, 0.14, bx, DACHA_FLOOR2_Y + 0.38, bz, darkOakMat);
  }
  addBox(rootGroup, 1.1, 0.14, 0.24, 2.2, DACHA_FLOOR2_Y + 2.05, 4.2, brushedBrassMat);
  const cueBall = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.04, 10, 10)),
    makeMat({ color: 0xf8fafc, roughness: 0.2 })
  );
  cueBall.position.set(2.2, DACHA_FLOOR2_Y + 0.93, 3.45);
  rootGroup.add(cueBall);
  const ballColors = [0xfacc15, 0xef4444, 0x3b82f6, 0xa855f7, 0xf97316, 0x111827];
  const rackBallsGroup = new THREE.Group();
  rackBallsGroup.position.set(2.2, DACHA_FLOOR2_Y + 0.93, 4.75);
  for (let b = 0; b < 6; b++) {
    const bm = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.04, 10, 10)),
      makeMat({ color: ballColors[b], roughness: 0.22 })
    );
    const row = Math.floor(b / 3);
    bm.position.set(((b % 3) - 1) * 0.095, 0, row * 0.095);
    rackBallsGroup.add(bm);
  }
  rootGroup.add(rackBallsGroup);

  // Brass Astronomy Telescope by Mezzanine Railing (X = +1.15, Y = 3.2, Z = +6.75)
  addBox(rootGroup, 0.12, 0.95, 0.12, 1.15, DACHA_FLOOR2_Y + 0.48, 6.75, blackIronMat);
  const scopeTube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 12)),
    brushedBrassMat
  );
  scopeTube.rotation.x = Math.PI / 3;
  scopeTube.position.set(1.15, DACHA_FLOOR2_Y + 1.05, 6.75);
  rootGroup.add(scopeTube);

  // =========================================================================
  // 8. 2D COLLIDERS (ZERO WALL OR FURNITURE CLIPPING)
  // =========================================================================
  const staticBoxes: BoxCollider2D[] = [
    // Perimeter walls (Floor 1 & 2)
    { minX: -7.7, maxX: -7.25, minZ: -7.6, maxZ: 7.6, minY: 0, maxY: 7.0 },
    { minX: 7.25, maxX: 7.7, minZ: -7.6, maxZ: 7.6, minY: 0, maxY: 7.0 },
    { minX: -7.6, maxX: 7.6, minZ: -7.65, maxZ: -7.22, minY: 0, maxY: 7.0 },
    { minX: -7.6, maxX: 7.6, minZ: 7.22, maxZ: 7.7, minY: 0, maxY: 7.0 },
    // Fireplace chimney + hearth bench
    { minX: -7.3, maxX: -6.4, minZ: -3.25, maxZ: -0.75, minY: 0, maxY: 5.5 },
    // Sofa & Coffee Table & Armchair
    { minX: -3.88, maxX: -2.68, minZ: -3.38, maxZ: -0.62, minY: 0, maxY: 1.4 },
    { minX: -5.32, maxX: -4.38, minZ: -2.8, maxZ: -1.2, minY: 0, maxY: 0.9 },
    { minX: -4.35, maxX: -3.35, minZ: -5.4, maxZ: -4.4, minY: 0, maxY: 1.4 },
    // TV Console
    { minX: -6.1, maxX: -3.7, minZ: 1.9, maxZ: 2.48, minY: 0, maxY: 2.0 },
    // Sauna walls (leave Z = +4.4..+6.0 open!)
    { minX: -7.45, maxX: -2.5, minZ: 2.35, maxZ: 2.55, minY: 0, maxY: 3.0 },
    { minX: -2.65, maxX: -2.45, minZ: 2.45, maxZ: 4.32, minY: 0, maxY: 3.0 },
    { minX: -2.65, maxX: -2.45, minZ: 6.08, maxZ: 7.45, minY: 0, maxY: 3.0 },
    // Sauna benches + heater stone stove
    { minX: -7.3, maxX: -6.2, minZ: 2.6, maxZ: 5.85, minY: 0, maxY: 1.4 },
    { minX: -7.08, maxX: -6.12, minZ: 6.12, maxZ: 7.08, minY: 0, maxY: 1.5 },
    // Kitchen counter + Vintage Fridge
    { minX: 1.05, maxX: 6.08, minZ: -7.4, maxZ: -6.5, minY: 0, maxY: 2.4 },
    { minX: 6.26, maxX: 7.24, minZ: -7.25, maxZ: -6.28, minY: 0, maxY: 2.4 },
    // Dining Table
    { minX: 1.82, maxX: 3.78, minZ: -3.9, maxZ: -2.7, minY: 0, maxY: 1.4 },
    // Biker Desk & Chair
    { minX: 1.75, maxX: 3.55, minZ: 6.12, maxZ: 7.05, minY: 0, maxY: 1.5 },
    { minX: 2.3, maxX: 3.0, minZ: 5.42, maxZ: 6.08, minY: 0, maxY: 1.2 },
    // Under-stairs pantry block (Floor 1 only)
    { minX: 5.15, maxX: 7.4, minZ: -2.65, maxZ: 1.2, minY: 0, maxY: 0.85 },
    // 2nd Floor Balustrades overlooking Living Room + Stairwell drop protection
    { minX: -0.35, maxX: -0.02, minZ: -7.45, maxZ: 7.45, minY: 2.75, maxY: 6.8 },
    { minX: 4.98, maxX: 5.22, minZ: -2.58, maxZ: 3.58, minY: 2.75, maxY: 6.8 },
    { minX: 5.05, maxX: 7.45, minZ: 3.42, maxZ: 3.65, minY: 2.75, maxY: 6.8 },
    // 2nd Floor Bed, Nightstand, Wardrobe, Billiard Table, Telescope
    { minX: 1.05, maxX: 3.35, minZ: -6.88, maxZ: -4.35, minY: 2.9, maxY: 5.2 },
    { minX: 0.36, maxX: 1.0, minZ: -6.82, maxZ: -6.18, minY: 2.9, maxY: 4.5 },
    { minX: 6.42, maxX: 7.4, minZ: -6.35, maxZ: -3.85, minY: 2.9, maxY: 6.0 },
    { minX: 1.35, maxX: 3.05, minZ: 2.75, maxZ: 5.65, minY: 2.9, maxY: 4.8 },
    { minX: 0.9, maxX: 1.4, minZ: 6.45, maxZ: 7.05, minY: 2.9, maxY: 5.0 },
  ];

  // =========================================================================
  // 9. PHYSICS: STAIR ELEVATION, COLLISION & CAMERA CLAMPING
  // =========================================================================
  const getFloorY = (x: number, z: number, currentY: number): number => {
    if (x >= 5.1 && x <= 7.42 && z >= -2.7 && z <= 3.65) {
      const u = THREE.MathUtils.clamp((3.5 - z) / 6.0, 0, 1);
      const stairY = u * DACHA_FLOOR2_Y;
      // Smoothly grab stair ramp when climbing from Floor 1 bottom or descending from Floor 2 top
      if (currentY > 0.25 && currentY < DACHA_FLOOR2_Y - 0.2) return stairY;
      if (currentY <= 0.45 && z >= 2.15) return stairY;
      if (currentY >= DACHA_FLOOR2_Y - 0.45 && z <= -1.45) return stairY;
    }
    return currentY >= 1.8 && x >= -0.2 ? DACHA_FLOOR2_Y : 0;
  };

  const resolveCollision = (
    inX: number,
    inZ: number,
    currentY: number,
    radius = 0.3
  ): { x: number; z: number } => {
    let x = inX;
    let z = inZ;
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
    const onFloor2 = playerY >= 2.6;
    const minY = onFloor2 ? DACHA_FLOOR2_Y + 0.35 : 0.35;
    const maxY = !onFloor2 && playerX >= 0.0 ? DACHA_FLOOR2_Y - 0.28 : 5.7;
    const pivotX = playerX;
    const pivotY = THREE.MathUtils.clamp(playerY + 1.45, minY, maxY);
    const pivotZ = playerZ;
    const targetY = THREE.MathUtils.clamp(camY, minY, maxY);

    const steps = 16;
    let safeX = pivotX;
    let safeY = pivotY;
    let safeZ = pivotZ;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = THREE.MathUtils.lerp(pivotX, camX, t);
      const sy = THREE.MathUtils.lerp(pivotY, targetY, t);
      const sz = THREE.MathUtils.lerp(pivotZ, camZ, t);
      if (sx < -7.15 || sx > 7.15 || sz < -7.15 || sz > 7.15) break;
      let blocked = false;
      for (let bIdx = 0; bIdx < staticBoxes.length; bIdx++) {
        const b = staticBoxes[bIdx];
        if (b.maxY - b.minY < 2.2) continue;
        if (sy < b.minY || sy > b.maxY) continue;
        if (sx >= b.minX - 0.18 && sx <= b.maxX + 0.18 && sz >= b.minZ - 0.18 && sz <= b.maxZ + 0.18) {
          blocked = true;
          break;
        }
      }
      if (blocked) break;
      safeX = sx;
      safeY = sy;
      safeZ = sz;
    }
    return { x: safeX, y: safeY, z: safeZ };
  };

  // =========================================================================
  // 10. SEATS, PROMPTS & INTERACTIONS
  // =========================================================================
  const getSeatPose = (seatId: ApartmentSeatId): ApartmentSeatPose | null => {
    if (seatId === 'sofa') {
      return {
        seatId: 'sofa',
        label: 'Уютный диван у камина',
        seatX: -3.45,
        seatY: 0,
        seatZ: -2.0,
        seatYaw: Math.PI / 2,
        standX: -4.25,
        standZ: -2.0,
        recline01: 0.14,
        onDesk: false,
        isRecliner: false,
        isOpen: false,
      };
    }
    if (seatId === 'recliner1') {
      return {
        seatId: 'recliner1',
        label: 'Кожаное кресло у камина',
        seatX: -3.85,
        seatY: 0,
        seatZ: -4.9,
        seatYaw: 0.72,
        standX: -3.15,
        standZ: -4.35,
        recline01: THREE.MathUtils.lerp(0.15, 0.94, recliner1.openFrac),
        onDesk: false,
        isRecliner: true,
        isOpen: recliner1.isOpen,
      };
    }
    if (seatId === 'pc_chair') {
      return {
        seatId: 'pc_chair',
        label: 'Дачный рабочий стол',
        seatX: 2.65,
        seatY: 0,
        seatZ: 5.75,
        seatYaw: Math.PI,
        standX: 2.65,
        standZ: 4.95,
        recline01: 0,
        onDesk: true,
        isRecliner: false,
        isOpen: false,
      };
    }
    if (seatId === 'bed') {
      return {
        seatId: 'bed',
        label: 'Кровать-лофт на даче',
        seatX: 2.2,
        seatY: DACHA_FLOOR2_Y,
        seatZ: -5.58,
        seatYaw: 0,
        standX: 0.55,
        standZ: -5.2,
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

  const syncLights = () => {
    mainFillLight.intensity = daylightOn ? 3.0 : 0.45;
    kitchenLight.intensity = daylightOn ? 2.5 : 0.35;
    foyerLight.intensity = daylightOn ? 1.8 : 0.35;
    loftBedroomLight.intensity = daylightOn ? 2.3 : 0.35;
    billiardLampLight.intensity = daylightOn ? 1.9 : 0.4;
    saunaWarmLight.intensity = 2.0;
    fireLight.intensity = fireplaceOn ? 3.4 : 0;
    flamesGroup.visible = fireplaceOn;
    saltLampLight.intensity = saltLampOn ? 1.15 : 0;
    garlandLightA.intensity = neonGarlandOn ? 1.0 : 0;
    garlandLightB.intensity = neonGarlandOn ? 1.0 : 0;
  };

  const getSmartHomeState = (): SmartHomeState => ({
    daylightOn,
    neonGarlandOn,
    curtainsOpen,
    acOn,
    tvChannel,
    recliner1Open: recliner1.isOpen,
    recliner2Open: false,
    plasmaMode: saltLampOn ? 1 : 0,
    bedBlanketOn,
  });

  const setSmartHomeSetting = (
    key: SmartHomeToggleKey,
    audio?: InteriorAudioCallbacks
  ): SmartHomeState => {
    if (key === 'allLightsOff') {
      const enterNight = daylightOn;
      daylightOn = !enterNight;
      if (enterNight) {
        neonGarlandOn = true;
        fireplaceOn = true;
      }
      syncLights();
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(
        enterNight ? 'Ночной уют: только камин и гирлянды' : 'Дневное освещение дачи включено'
      );
    } else if (key === 'daylightOn') {
      daylightOn = !daylightOn;
      syncLights();
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(daylightOn ? 'Свет на даче включён' : 'Верхний свет выключен');
    } else if (key === 'neonGarlandOn') {
      neonGarlandOn = !neonGarlandOn;
      syncLights();
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(neonGarlandOn ? 'Гирлянда под коньком включена' : 'Гирлянда выключена');
    } else if (key === 'curtainsOpen') {
      curtainsOpen = !curtainsOpen;
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(curtainsOpen ? 'Шторы открыты на сосновый лес' : 'Шторы закрыты');
    } else if (key === 'acOn') {
      acOn = !acOn;
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(acOn ? 'Тёплый пол и вентиляция 22°C' : 'Климат-контроль выключен');
    } else if (key === 'tvToggle') {
      tvChannel = (tvChannel + 1) % TV_CHANNELS.length;
      tvAmbientLight.intensity = tvChannel === 0 ? 0 : 1.25;
      drawTv(performance.now() * 0.001);
      audio?.onSmartHomeClick?.();
      audio?.onToast?.(tvChannel === 0 ? 'Smart TV выключен' : `Smart TV: ${TV_CHANNELS[tvChannel]}`);
    }
    return getSmartHomeState();
  };

  const toggleNearestRecliner = (
    x: number,
    z: number,
    currentY: number,
    activeSeatId: ApartmentSeatId | null,
    audio: InteriorAudioCallbacks
  ): boolean => {
    if (
      activeSeatId === 'bed' ||
      (!activeSeatId && currentY > 2.4 && Math.hypot(x - 2.2, z - -5.5) < 1.9)
    ) {
      bedBlanketOn = !bedBlanketOn;
      audio.onSmartHomeClick?.();
      audio.onToast?.(bedBlanketOn ? 'Вы укрылись тёплым клетчатым пледом' : 'Плед аккуратно сложен');
      return true;
    }
    if (
      activeSeatId === 'recliner1' ||
      (!activeSeatId && currentY < 1.4 && Math.hypot(x - -3.85, z - -4.9) < 1.55)
    ) {
      recliner1.isOpen = !recliner1.isOpen;
      audio.onSmartHomeClick?.();
      audio.onToast?.(
        recliner1.isOpen ? 'Кресло у камина откинуто для отдыха' : 'Спинка кресла поднята'
      );
      return true;
    }
    if (!activeSeatId && currentY > 2.4 && Math.hypot(x - 0.68, z - -6.5) < 1.35) {
      setSmartHomeSetting('allLightsOff', audio);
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
        return bedBlanketOn ? '[E] Встать с кровати · [F] Откинуть плед' : '[E] Встать · [F] Укрыться пледом';
      }
      if (activeSeatId === 'recliner1') {
        return recliner1.isOpen ? '[E] Встать · [F] Поднять спинку' : '[E] Встать · [F] Откинуть спинку';
      }
      if (activeSeatId === 'pc_chair') {
        return '[E] Встать · [F] Открыть АвтоНочь.com и гаражи';
      }
      return '[E] Встать с дивана';
    }

    if (currentY < 1.8) {
      if (Math.hypot(x - 0, z - 6.85) < 1.35) {
        return '[E] Выйти на участок дачи';
      }
      if (Math.hypot(x - 1.35, z - 6.95) < 1.2) {
        return '[E] Панель управления дачей (свет, гирлянды, шторы)';
      }
      if (Math.hypot(x - -5.85, z - -2.0) < 1.45) {
        return fireplaceOn ? '[E] Приглушить камин' : '[E] Разжечь камин с дровами';
      }
      if (Math.hypot(x - -6.1, z - 0.25) < 1.25) {
        return '[E] Сыграть тёплый аккорд на гитаре';
      }
      if (Math.hypot(x - -4.85, z - -2.0) < 1.2) {
        return saltLampOn ? '[E] Выключить янтарную лампу' : '[E] Включить янтарную лампу';
      }
      if (Math.hypot(x - -3.95, z - -2.0) < 1.3) {
        return '[E] Сесть на диван у камина';
      }
      if (Math.hypot(x - -3.4, z - -4.85) < 1.4) {
        return '[E] Сесть в кресло у камина · [F] Откинуть спинку';
      }
      if (Math.hypot(x - -4.9, z - 1.4) < 1.25) {
        return tvChannel === 0 ? '[E] Включить 65" Smart TV' : `[E] TV: ${TV_CHANNELS[tvChannel]}`;
      }
      if (Math.hypot(x - -3.2, z - -6.9) < 1.55) {
        return curtainsOpen ? '[E] Закрыть шторы' : '[E] Открыть шторы на сосновый лес';
      }
      if (Math.hypot(x - -6.0, z - 6.1) < 1.5) {
        return '[E] Поддать пару в кедровой бане (+20 HP)';
      }
      if (Math.hypot(x - 2.0, z - -6.2) < 1.25) {
        return '[E] Заварить дачный чай с мятой в самоваре (+15 HP)';
      }
      if (Math.hypot(x - 3.6, z - -6.2) < 1.25) {
        return '[E] Приготовить домашний ужин (+15 HP)';
      }
      if (Math.hypot(x - 5.15, z - -6.2) < 1.25) {
        return tapRunning ? '[E] Закрыть кран' : '[E] Открыть воду на кухне';
      }
      if (Math.hypot(x - 6.25, z - -5.8) < 1.4) {
        return fridgeOpen ? '[E] Перекусить домашней едой (+18 HP)' : '[E] Открыть холодильник';
      }
      if (Math.hypot(x - 2.65, z - 5.4) < 1.45) {
        return '[E] Сесть за ноутбук · [F] Браузер АвтоНочь.com и гаражи';
      }
    } else {
      if (Math.hypot(x - 1.5, z - -5.4) < 1.7) {
        return '[E] Отдохнуть на даче (+100% HP и сохранение) · [F] Плед';
      }
      if (Math.hypot(x - 0.68, z - -6.0) < 1.25) {
        return daylightOn ? '[E] Будильник · [F] Ночной уют' : '[E] Будильник · [F] Дневной свет';
      }
      if (x >= 5.2 && z >= -6.4 && z <= -3.7) {
        return '[E] Гардероб и зеркало дачи';
      }
      if (Math.hypot(x - 2.2, z - 2.5) < 1.45) {
        return '[E] Ударить по шарам на бильярде';
      }
      if (Math.hypot(x - 1.15, z - 6.2) < 1.25) {
        return '[E] Посмотреть в телескоп на звёзды';
      }
    }
    return null;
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

    if (currentY < 1.8) {
      if (Math.hypot(x - 0, z - 6.85) < 1.35) {
        audio.onDoorOpenClose?.(true);
        return { action: 'exit_street' };
      }
      if (Math.hypot(x - 1.35, z - 6.95) < 1.2) {
        audio.onSmartHomeClick?.();
        audio.onOpenSmartHome?.();
        return { action: 'handled' };
      }
      if (Math.hypot(x - -5.85, z - -2.0) < 1.45) {
        fireplaceOn = !fireplaceOn;
        syncLights();
        audio.onSmartHomeClick?.();
        audio.onToast?.(
          fireplaceOn ? 'Камин разгорелся тёплым живым пламенем' : 'Угли камина приглушены'
        );
        return { action: 'handled' };
      }
      if (Math.hypot(x - -6.1, z - 0.25) < 1.25) {
        audio.onSmartHomeClick?.();
        audio.onHeal?.(8, 'Вы сыграли тёплый аккорд на акустической гитаре');
        return { action: 'handled' };
      }
      if (Math.hypot(x - -4.85, z - -2.0) < 1.2) {
        saltLampOn = !saltLampOn;
        syncLights();
        audio.onSmartHomeClick?.();
        return { action: 'handled' };
      }
      if (Math.hypot(x - -3.95, z - -2.0) < 1.3) {
        audio.onSmartHomeClick?.();
        return { action: 'toggle_sit', seatId: 'sofa' };
      }
      if (Math.hypot(x - -3.4, z - -4.85) < 1.4) {
        audio.onSmartHomeClick?.();
        return { action: 'toggle_sit', seatId: 'recliner1' };
      }
      if (Math.hypot(x - -4.9, z - 1.4) < 1.25) {
        setSmartHomeSetting('tvToggle', audio);
        return { action: 'handled' };
      }
      if (Math.hypot(x - -3.2, z - -6.9) < 1.55) {
        setSmartHomeSetting('curtainsOpen', audio);
        return { action: 'handled' };
      }
      if (Math.hypot(x - -6.0, z - 6.1) < 1.5) {
        saunaSteamTimer = 3.2;
        audio.onWaterTap?.(true);
        audio.onHeal?.(20, 'Лёгкий пар в кедровой бане (+20 HP)');
        return { action: 'handled' };
      }
      if (Math.hypot(x - 2.0, z - -6.2) < 1.25) {
        audio.onMicrowaveBeep?.();
        audio.onHeal?.(15, 'Ароматный дачный чай с мятой из самовара (+15 HP)');
        return { action: 'handled' };
      }
      if (Math.hypot(x - 3.6, z - -6.2) < 1.25) {
        audio.onMicrowaveBeep?.();
        audio.onHeal?.(15, 'Домашний ужин на сковороде готов (+15 HP)');
        return { action: 'handled' };
      }
      if (Math.hypot(x - 5.15, z - -6.2) < 1.25) {
        tapRunning = !tapRunning;
        sinkWaterMesh.visible = tapRunning;
        audio.onWaterTap?.(tapRunning);
        return { action: 'handled' };
      }
      if (Math.hypot(x - 6.25, z - -5.8) < 1.4) {
        fridgeOpen = !fridgeOpen;
        audio.onFridgeDoor?.(fridgeOpen);
        if (!fridgeOpen) {
          const snacks = [
            'Свежие лесные ягоды со сливками (+18 HP)',
            'Горячий шашлык и зелень с дачи (+18 HP)',
            'Домашний медовый пирог и молоко (+18 HP)',
          ];
          const msg = snacks[fridgeSnackIdx % snacks.length];
          fridgeSnackIdx++;
          audio.onHeal?.(18, msg);
        } else {
          audio.onToast?.('Холодильник открыт: ягоды, шашлык, медовый пирог');
        }
        return { action: 'handled' };
      }
      if (Math.hypot(x - 2.65, z - 5.4) < 1.45) {
        audio.onSmartHomeClick?.();
        return { action: 'toggle_sit', seatId: 'pc_chair' };
      }
    } else {
      if (Math.hypot(x - 1.5, z - -5.4) < 1.7) {
        audio.onHeal?.(100, 'Отдых на даче и сохранение (+100% HP)');
        audio.onSaveHomeProgress?.();
        return { action: 'toggle_sit', seatId: 'bed' };
      }
      if (Math.hypot(x - 0.68, z - -6.0) < 1.25) {
        setSmartHomeSetting('allLightsOff', audio);
        return { action: 'handled' };
      }
      if (x >= 5.2 && z >= -6.4 && z <= -3.7) {
        audio.onSmartHomeClick?.();
        audio.onOpenWardrobe?.();
        return { action: 'handled' };
      }
      if (Math.hypot(x - 2.2, z - 2.5) < 1.45) {
        billiardRollTimer = 2.0;
        audio.onSmartHomeClick?.();
        audio.onToast?.('Точный удар кием — шары раскатились по сукну!');
        return { action: 'handled' };
      }
      if (Math.hypot(x - 1.15, z - 6.2) < 1.25) {
        audio.onSmartHomeClick?.();
        audio.onToast?.('В телескоп видно созвездие Ориона и огни города вдали');
        return { action: 'handled' };
      }
    }

    return { action: 'none' };
  };

  // =========================================================================
  // 11. REAL-TIME UPDATE LOOP
  // =========================================================================
  const _gColA = new THREE.Color(0xfbbf24);
  const _gColB = new THREE.Color(0x38bdf8);

  const update = (dt: number, elapsedSec: number, playerY: number) => {
    bedroomMirror.visible = playerY >= 2.2;

    curtainsFrac = THREE.MathUtils.damp(curtainsFrac, curtainsOpen ? 1 : 0, 5.5, dt);
    const cScale = THREE.MathUtils.lerp(1.0, 0.22, curtainsFrac);
    curtainLeftGroup.scale.x = cScale;
    curtainRightGroup.scale.x = cScale;

    fridgeFrac = THREE.MathUtils.damp(fridgeFrac, fridgeOpen ? 1 : 0, 7.5, dt);
    fridgeDoorHinge.rotation.y = -1.45 * fridgeFrac;
    fridgeInnerLight.intensity = fridgeFrac * 2.2;

    recliner1.openFrac = THREE.MathUtils.damp(recliner1.openFrac, recliner1.isOpen ? 1 : 0, 6.0, dt);
    reclinerBackPivot.rotation.x = THREE.MathUtils.lerp(-0.1, -0.88, recliner1.openFrac);
    reclinerFootPivot.rotation.x = THREE.MathUtils.lerp(1.3, 0.0, recliner1.openFrac);

    bedBlanketFrac = THREE.MathUtils.damp(bedBlanketFrac, bedBlanketOn ? 1 : 0, 6.0, dt);
    bedBlanketGroup.position.set(
      2.2,
      DACHA_FLOOR2_Y + THREE.MathUtils.lerp(0.61, 0.66, bedBlanketFrac),
      THREE.MathUtils.lerp(-4.82, -5.36, bedBlanketFrac)
    );
    bedBlanketGroup.scale.set(1, 1, THREE.MathUtils.lerp(0.55, 1.02, bedBlanketFrac));

    if (fireplaceOn) {
      fireLight.intensity = 3.1 + Math.sin(elapsedSec * 14) * 0.45 + Math.cos(elapsedSec * 23) * 0.25;
      for (let f = 0; f < flameTongues.length; f++) {
        const ft = flameTongues[f];
        ft.mesh.scale.y = 0.72 + Math.sin(elapsedSec * 11 + ft.phase) * 0.35;
        ft.mesh.position.z = ft.baseZ + Math.sin(elapsedSec * 8 + ft.phase) * 0.03;
      }
    }

    if (neonGarlandOn) {
      for (let i = 0; i < neonStripMats.length; i++) {
        const w = 0.5 + 0.5 * Math.sin(elapsedSec * 1.9 + i * 0.7);
        neonStripMats[i].color.copy(_gColA).lerp(_gColB, w);
      }
    }

    for (let f = 0; f < fireflies.length; f++) {
      const ff = fireflies[f];
      ff.mesh.position.x = ff.bx + Math.sin(elapsedSec * 1.1 + ff.phase) * 0.45;
      ff.mesh.position.y = ff.by + Math.cos(elapsedSec * 1.6 + ff.phase) * 0.22;
    }

    if (saunaSteamTimer > 0) {
      saunaSteamTimer = Math.max(0, saunaSteamTimer - dt);
    }
    const steamAmp = saunaSteamTimer > 0 ? 1.0 : 0.35;
    for (let p = 0; p < steamPuffs.length; p++) {
      const puff = steamPuffs[p];
      puff.position.y = ((elapsedSec * (0.45 + p * 0.08) + p * 0.35) % 1.45) * steamAmp;
      puff.scale.setScalar(0.85 + puff.position.y * 0.45);
    }

    if (billiardRollTimer > 0) {
      billiardRollTimer = Math.max(0, billiardRollTimer - dt);
      cueBall.position.z = 3.45 + Math.sin((2.0 - billiardRollTimer) * 4.5) * 0.85;
      rackBallsGroup.rotation.y += dt * 1.8 * billiardRollTimer;
    } else {
      cueBall.position.z = THREE.MathUtils.damp(cueBall.position.z, 3.45, 5, dt);
    }

    if (tvChannel > 0 && elapsedSec - tvLastDraw >= 0.07) {
      tvLastDraw = elapsedSec;
      drawTv(elapsedSec);
    }
  };

  return {
    rootGroup,
    getSpawnPoseAtLobby: () => ({ x: 0, y: 0, z: 6.1, yaw: 0 }),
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
    setShowcaseAppearance: (_appearance: PlayerAppearanceConfig) => {},
    getElevatorState: () => ({
      currentFloor: 1,
      targetFloor: 1,
      isMoving: false,
      playerInsideCab: false,
    }),
    selectElevatorFloor: () => {},
    getSmartHomeState,
    setSmartHomeSetting,
    getWardrobeCamPose: () => ({
      camX: 4.65,
      camY: DACHA_FLOOR2_Y + 1.32,
      camZ: -4.15,
      lookX: 6.1,
      lookY: DACHA_FLOOR2_Y + 1.0,
      lookZ: -5.1,
    }),
    isNearPcDesk: (x: number, z: number, currentY: number) =>
      currentY < 1.5 && Math.hypot(x - 2.65, z - 5.4) < 1.85,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
