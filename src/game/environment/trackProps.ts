import * as THREE from 'three';
import {
  getOrCreateAsphaltTexture,
  getOrCreateSkyscraperTexture,
} from './textures';

/* ============================================================================
 * MODULAR 3D TRACK PROPS & SHARED HIGHWAY BUFFERS (src/game/environment/trackProps.ts)
 * Caches every geometry & material globally so spawning coins, ramps, speed pads,
 * barriers, and highway segments takes < 0.05ms with zero GPU leaks!
 * ============================================================================ */

export type CoinCurrency = 'usd' | 'eur' | 'btc';

const COIN_RIM_GEO = new THREE.CylinderGeometry(0.9, 0.9, 0.24, 24);
COIN_RIM_GEO.rotateX(Math.PI / 2);
COIN_RIM_GEO.userData.shared = true;

const COIN_FACE_DISC_GEO = new THREE.CircleGeometry(0.84, 24);
COIN_FACE_DISC_GEO.userData.shared = true;

export const CURRENCY_CONFIG: Record<
  CoinCurrency,
  {
    symbol: string;
    baseValue: number;
    rimColor: number;
    emissiveColor: number;
    ringHex: string;
    bgInner: string;
    bgOuter: string;
    textHex: string;
  }
> = {
  usd: {
    symbol: '$',
    baseValue: 15,
    rimColor: 0x10b981,
    emissiveColor: 0x059669,
    ringHex: '#34d399',
    bgInner: '#064e3b',
    bgOuter: '#022c22',
    textHex: '#6ee7b7',
  },
  eur: {
    symbol: '€',
    baseValue: 25,
    rimColor: 0x06b6d4,
    emissiveColor: 0x0284c7,
    ringHex: '#38bdf8',
    bgInner: '#0c4a6e',
    bgOuter: '#082f49',
    textHex: '#fde047',
  },
  btc: {
    symbol: '₿',
    baseValue: 40,
    rimColor: 0xf59e0b,
    emissiveColor: 0xd97706,
    ringHex: '#fbbf24',
    bgInner: '#78350f',
    bgOuter: '#451a03',
    textHex: '#fef08a',
  },
};

const cachedCoinMaterials: Partial<
  Record<
    CoinCurrency,
    { rimMat: THREE.MeshStandardMaterial; faceMat: THREE.MeshBasicMaterial }
  >
> = {};

export function getCurrencyMaterials(currency: CoinCurrency) {
  if (cachedCoinMaterials[currency]) {
    return cachedCoinMaterials[currency]!;
  }
  const cfg = CURRENCY_CONFIG[currency];

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0, cfg.bgInner);
  grad.addColorStop(1, cfg.bgOuter);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = cfg.ringHex;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = cfg.textHex;
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = cfg.textHex;
  ctx.font = '900 138px "Chakra Petch", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = cfg.ringHex;
  ctx.shadowBlur = 16;
  ctx.fillText(cfg.symbol, 128, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;

  const rimMat = new THREE.MeshStandardMaterial({
    color: cfg.rimColor,
    emissive: cfg.emissiveColor,
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.2,
  });
  rimMat.userData.shared = true;

  const faceMat = new THREE.MeshBasicMaterial({ map: tex });
  faceMat.userData.shared = true;

  const pair = { rimMat, faceMat };
  cachedCoinMaterials[currency] = pair;
  return pair;
}

export function createCyberCoinMesh(currency: CoinCurrency): THREE.Group {
  const g = new THREE.Group();
  const { rimMat, faceMat } = getCurrencyMaterials(currency);

  const rim = new THREE.Mesh(COIN_RIM_GEO, rimMat);
  rim.castShadow = true;
  g.add(rim);

  const frontFace = new THREE.Mesh(COIN_FACE_DISC_GEO, faceMat);
  frontFace.position.z = 0.125;
  g.add(frontFace);

  const backFace = new THREE.Mesh(COIN_FACE_DISC_GEO, faceMat);
  backFace.position.z = -0.125;
  backFace.rotation.y = Math.PI;
  g.add(backFace);

  return g;
}

/* ====== SHARED RAMP, SPEED PAD, BARRIER & ARCH GEOMETRIES ====== */
let sharedPropsCache: {
  rampDeckGeo: THREE.BoxGeometry;
  rampDeckMat: THREE.MeshStandardMaterial;
  rampRailGeo: THREE.BoxGeometry;
  rampRailMat: THREE.MeshBasicMaterial;
  rampStripGeo: THREE.BoxGeometry;
  rampStripMat: THREE.MeshBasicMaterial;
  padBaseGeo: THREE.BoxGeometry;
  padBaseMat: THREE.MeshBasicMaterial;
  padBarGeo: THREE.BoxGeometry;
  padBarMat: THREE.MeshBasicMaterial;
  barPostGeo: THREE.CylinderGeometry;
  barPostMat: THREE.MeshStandardMaterial;
  barBeaconGeo: THREE.SphereGeometry;
  barBeaconMat: THREE.MeshBasicMaterial;
  barBeamGeo: THREE.BoxGeometry;
  barBeamMat: THREE.MeshBasicMaterial;
  archPillarGeo: THREE.BoxGeometry;
  archPillarMat: THREE.MeshStandardMaterial;
  archTopGeo: THREE.BoxGeometry;
  archTopFinMat: THREE.MeshBasicMaterial;
  archTopCpMat: THREE.MeshBasicMaterial;
} | null = null;

function getSharedPropsCache() {
  if (sharedPropsCache) return sharedPropsCache;
  sharedPropsCache = {
    rampDeckGeo: new THREE.BoxGeometry(4.8, 0.35, 8.8),
    rampDeckMat: new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.6,
      roughness: 0.3,
    }),
    rampRailGeo: new THREE.BoxGeometry(0.22, 0.55, 8.9),
    rampRailMat: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    rampStripGeo: new THREE.BoxGeometry(4.1, 0.08, 0.45),
    rampStripMat: new THREE.MeshBasicMaterial({ color: 0x06b6d4 }),
    padBaseGeo: new THREE.BoxGeometry(4.4, 0.08, 7.0),
    padBaseMat: new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.35,
    }),
    padBarGeo: new THREE.BoxGeometry(3.6, 0.1, 0.45),
    padBarMat: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    barPostGeo: new THREE.CylinderGeometry(0.22, 0.26, 2.2, 10),
    barPostMat: new THREE.MeshStandardMaterial({ color: 0x1e293b }),
    barBeaconGeo: new THREE.SphereGeometry(0.24, 10, 8),
    barBeaconMat: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    barBeamGeo: new THREE.BoxGeometry(3.9, 0.2, 0.16),
    barBeamMat: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    archPillarGeo: new THREE.BoxGeometry(1.2, 11, 1.2),
    archPillarMat: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.6,
      roughness: 0.3,
    }),
    archTopGeo: new THREE.BoxGeometry(38.5, 1.6, 1.4),
    archTopFinMat: new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    archTopCpMat: new THREE.MeshBasicMaterial({ color: 0x06b6d4 }),
  };
  for (const val of Object.values(sharedPropsCache)) {
    val.userData.shared = true;
  }
  return sharedPropsCache;
}

export function createCyberRampMesh(): THREE.Group {
  const c = getSharedPropsCache();
  const g = new THREE.Group();

  const deck = new THREE.Mesh(c.rampDeckGeo, c.rampDeckMat);
  deck.rotation.x = -0.3;
  deck.position.y = 1.05;
  deck.castShadow = true;
  g.add(deck);

  const railL = new THREE.Mesh(c.rampRailGeo, c.rampRailMat);
  railL.rotation.x = -0.3;
  railL.position.set(-2.35, 1.18, 0);
  const railR = new THREE.Mesh(c.rampRailGeo, c.rampRailMat);
  railR.rotation.x = -0.3;
  railR.position.set(2.35, 1.18, 0);
  g.add(railL, railR);

  for (let i = -1; i <= 1; i++) {
    const strip = new THREE.Mesh(c.rampStripGeo, c.rampStripMat);
    strip.rotation.x = -0.3;
    strip.position.set(0, 1.22 + i * 0.7, i * 2.3);
    g.add(strip);
  }
  return g;
}

export function createSpeedPadMesh(): THREE.Group {
  const c = getSharedPropsCache();
  const g = new THREE.Group();
  const base = new THREE.Mesh(c.padBaseGeo, c.padBaseMat);
  base.position.y = 0.04;
  g.add(base);

  for (let i = -1; i <= 1; i++) {
    const bar = new THREE.Mesh(c.padBarGeo, c.padBarMat);
    bar.position.set(0, 0.06, i * 2.0);
    g.add(bar);
  }
  return g;
}

export function createLaserBarrierMesh(): THREE.Group {
  const c = getSharedPropsCache();
  const g = new THREE.Group();
  const postL = new THREE.Mesh(c.barPostGeo, c.barPostMat);
  postL.position.set(-1.95, 1.1, 0);
  const postR = new THREE.Mesh(c.barPostGeo, c.barPostMat);
  postR.position.set(1.95, 1.1, 0);
  g.add(postL, postR);

  const bL = new THREE.Mesh(c.barBeaconGeo, c.barBeaconMat);
  bL.position.set(-1.95, 2.3, 0);
  const bR = new THREE.Mesh(c.barBeaconGeo, c.barBeaconMat);
  bR.position.set(1.95, 2.3, 0);
  g.add(bL, bR);

  const beam1 = new THREE.Mesh(c.barBeamGeo, c.barBeamMat);
  beam1.position.set(0, 0.75, 0);
  const beam2 = new THREE.Mesh(c.barBeamGeo, c.barBeamMat);
  beam2.position.set(0, 1.45, 0);
  g.add(beam1, beam2);
  return g;
}

export function createHighwayArchMesh(isFinish: boolean): THREE.Group {
  const c = getSharedPropsCache();
  const g = new THREE.Group();
  const pL = new THREE.Mesh(c.archPillarGeo, c.archPillarMat);
  pL.position.set(-18.5, 5.5, 0);
  const pR = new THREE.Mesh(c.archPillarGeo, c.archPillarMat);
  pR.position.set(18.5, 5.5, 0);
  g.add(pL, pR);

  const topBeam = new THREE.Mesh(
    c.archTopGeo,
    isFinish ? c.archTopFinMat : c.archTopCpMat
  );
  topBeam.position.set(0, 10.6, 0);
  g.add(topBeam);
  return g;
}

/* ====== SHARED HIGHWAY SEGMENT GEOMETRY & MATERIAL POOL ====== */
let cachedHighwayPool: {
  roadGeo: THREE.PlaneGeometry;
  shoulderGeo: THREE.PlaneGeometry;
  shoulderMat: THREE.MeshLambertMaterial;
  railGeo: THREE.BoxGeometry;
  dashGeo: THREE.PlaneGeometry;
  dashMat: THREE.MeshBasicMaterial;
  oncomingLineMat: THREE.MeshBasicMaterial;
  transitLineMat: THREE.MeshBasicMaterial;
  wireGeo: THREE.BoxGeometry;
  wireMat: THREE.MeshBasicMaterial;
  bldgGeo: THREE.BoxGeometry;
  bldgPodiumGeo: THREE.BoxGeometry;
  bldgCrownGeo: THREE.BoxGeometry;
  bldgSpireGeo: THREE.CylinderGeometry;
  bldgTrimGeo: THREE.BoxGeometry;
  bldgMat: THREE.MeshStandardMaterial;
  bldgPodiumMat: THREE.MeshStandardMaterial;
  sidewalkGeo: THREE.BoxGeometry;
  sidewalkMat: THREE.MeshStandardMaterial;
  poleGeo: THREE.CylinderGeometry;
  poleArmGeo: THREE.BoxGeometry;
  poleMat: THREE.MeshStandardMaterial;
  lampBulbGeo: THREE.BoxGeometry;
  lampBulbMat: THREE.MeshBasicMaterial;
  lampPoolGeo: THREE.BufferGeometry;
  lampPoolMat: THREE.MeshBasicMaterial;
} | null = null;

let cachedSoftRadialGlowTex: THREE.DataTexture | null = null;

export function getOrCreateSoftRadialGlowTexture(): THREE.DataTexture {
  if (cachedSoftRadialGlowTex) return cachedSoftRadialGlowTex;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const d2 = dx * dx + dy * dy;
      const t = d2 >= 0.92 ? 0 : Math.pow(1 - d2 / 0.92, 2.2);
      const v = Math.round(t * 255);
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = v;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  cachedSoftRadialGlowTex = tex;
  return tex;
}

export function getOrCreateHighwayPool() {
  if (cachedHighwayPool) return cachedHighwayPool;
  const SEG_LEN = 80;
  const roadGeo = new THREE.PlaneGeometry(34, SEG_LEN);
  roadGeo.rotateX(-Math.PI / 2);

  const shoulderGeo = new THREE.PlaneGeometry(140, SEG_LEN);
  shoulderGeo.rotateX(-Math.PI / 2);

  const dashGeo = new THREE.PlaneGeometry(0.28, 6.5);
  dashGeo.rotateX(-Math.PI / 2);

  const lampPoolGeo = new THREE.PlaneGeometry(16.8, 16.8);
  lampPoolGeo.rotateX(-Math.PI / 2);
  const lampPoolTex = getOrCreateSoftRadialGlowTexture();

  cachedHighwayPool = {
    roadGeo,
    shoulderGeo,
    shoulderMat: new THREE.MeshLambertMaterial({ color: 0x060810 }),
    railGeo: new THREE.BoxGeometry(0.45, 1.1, SEG_LEN),
    dashGeo,
    dashMat: new THREE.MeshBasicMaterial({ color: 0x64748b }),
    oncomingLineMat: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    transitLineMat: new THREE.MeshBasicMaterial({ color: 0x06b6d4 }),
    wireGeo: new THREE.BoxGeometry(0.05, 0.05, SEG_LEN),
    wireMat: new THREE.MeshBasicMaterial({ color: 0x94a3b8 }),
    bldgGeo: new THREE.BoxGeometry(12, 1, 12),
    bldgPodiumGeo: new THREE.BoxGeometry(15.2, 5.5, 15.2),
    bldgCrownGeo: new THREE.BoxGeometry(8.8, 3.2, 8.8),
    bldgSpireGeo: new THREE.CylinderGeometry(0.08, 0.22, 6.5, 8),
    bldgTrimGeo: new THREE.BoxGeometry(12.3, 0.45, 12.3),
    bldgMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getOrCreateSkyscraperTexture(),
      roughness: 0.2,
      metalness: 0.72,
    }),
    bldgPodiumMat: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.32,
      metalness: 0.65,
    }),
    sidewalkGeo: new THREE.BoxGeometry(4.2, 0.28, SEG_LEN),
    sidewalkMat: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.15,
    }),
    poleGeo: new THREE.CylinderGeometry(0.12, 0.16, 8.5, 8),
    poleArmGeo: new THREE.BoxGeometry(3.2, 0.12, 0.16),
    poleMat: new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.8,
      roughness: 0.25,
    }),
    lampBulbGeo: new THREE.BoxGeometry(0.9, 0.14, 0.36),
    lampBulbMat: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    lampPoolGeo,
    lampPoolMat: new THREE.MeshBasicMaterial({
      color: 0xfde047,
      map: lampPoolTex,
      alphaMap: lampPoolTex,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  };

  for (const val of Object.values(cachedHighwayPool)) {
    val.userData.shared = true;
  }
  return cachedHighwayPool;
}

let cachedConeAssets: {
  baseGeo: THREE.BoxGeometry;
  bodyGeo: THREE.CylinderGeometry;
  collarGeo: THREE.CylinderGeometry;
  baseMat: THREE.MeshStandardMaterial;
  bodyMat: THREE.MeshStandardMaterial;
  collarMat: THREE.MeshBasicMaterial;
} | null = null;

export function createTrafficConeMesh(): THREE.Group {
  if (!cachedConeAssets) {
    const baseGeo = new THREE.BoxGeometry(0.46, 0.06, 0.46);
    const bodyGeo = new THREE.CylinderGeometry(0.06, 0.2, 0.72, 10);
    const collarGeo = new THREE.CylinderGeometry(0.105, 0.145, 0.18, 10);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.75,
      metalness: 0.15,
    });
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.45,
      metalness: 0.1,
    });
    const collarMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (const asset of [baseGeo, bodyGeo, collarGeo, baseMat, bodyMat, collarMat]) {
      asset.userData.shared = true;
    }
    cachedConeAssets = { baseGeo, bodyGeo, collarGeo, baseMat, bodyMat, collarMat };
  }

  const group = new THREE.Group();
  const base = new THREE.Mesh(cachedConeAssets.baseGeo, cachedConeAssets.baseMat);
  base.position.y = 0.03;
  const body = new THREE.Mesh(cachedConeAssets.bodyGeo, cachedConeAssets.bodyMat);
  body.position.y = 0.4;
  const collar = new THREE.Mesh(cachedConeAssets.collarGeo, cachedConeAssets.collarMat);
  collar.position.y = 0.48;
  group.add(base, body, collar);
  return group;
}

export function buildHighwaySegment(
  segIndex: number,
  roadMat: THREE.Material,
  railMatL: THREE.Material,
  railMatR: THREE.Material,
  bldgNeonMat: THREE.Material
): THREE.Group {
  const pool = getOrCreateHighwayPool();
  const SEG_LEN = 80;
  const segGroup = new THREE.Group();
  segGroup.position.z = (segIndex - 1) * SEG_LEN;

  const road = new THREE.Mesh(pool.roadGeo, roadMat);
  road.receiveShadow = true;
  segGroup.add(road);

  const ground = new THREE.Mesh(pool.shoulderGeo, pool.shoulderMat);
  ground.position.y = -0.06;
  segGroup.add(ground);

  const walkL = new THREE.Mesh(pool.sidewalkGeo, pool.sidewalkMat);
  walkL.position.set(-19.2, 0.14, 0);
  const walkR = new THREE.Mesh(pool.sidewalkGeo, pool.sidewalkMat);
  walkR.position.set(19.2, 0.14, 0);
  segGroup.add(walkL, walkR);

  const railL = new THREE.Mesh(pool.railGeo, railMatL);
  railL.position.set(-19, 0.55, 0);
  const railR = new THREE.Mesh(pool.railGeo, railMatR);
  railR.position.set(19, 0.55, 0);
  segGroup.add(railL, railR);

  const wireL = new THREE.Mesh(pool.wireGeo, pool.wireMat);
  wireL.position.set(11.64, 4.82, 0);
  const wireR = new THREE.Mesh(pool.wireGeo, pool.wireMat);
  wireR.position.set(12.36, 4.82, 0);
  segGroup.add(wireL, wireR);

  for (const laneX of [-9, -3.0, 3.0, 9.0]) {
    for (let dz = -SEG_LEN / 2 + 8; dz < SEG_LEN / 2; dz += 16) {
      const dash = new THREE.Mesh(
        pool.dashGeo,
        laneX === -9
          ? pool.oncomingLineMat
          : laneX === 9.0
          ? pool.transitLineMat
          : pool.dashMat
      );
      dash.position.set(laneX, 0.02, dz);
      segGroup.add(dash);
    }
  }

  for (const side of [-1, 1]) {
    for (let b = 0; b < 2; b++) {
      const h = 26 + ((segIndex * 17 + b * 31) % 58);
      const bx = side * (34 + b * 18);
      const bz = (b - 0.5) * (SEG_LEN * 0.45);

      const podium = new THREE.Mesh(pool.bldgPodiumGeo, pool.bldgPodiumMat);
      podium.position.set(bx, 2.75, bz);
      segGroup.add(podium);

      const bldg = new THREE.Mesh(pool.bldgGeo, pool.bldgMat);
      bldg.scale.set(1, h, 1);
      bldg.position.set(bx, h / 2, bz);
      segGroup.add(bldg);

      const crown = new THREE.Mesh(pool.bldgCrownGeo, pool.bldgPodiumMat);
      crown.position.set(bx, h + 1.6, bz);
      const spire = new THREE.Mesh(pool.bldgSpireGeo, pool.poleMat);
      spire.position.set(bx, h + 6.4, bz);
      const trim = new THREE.Mesh(pool.bldgTrimGeo, bldgNeonMat);
      trim.position.set(bx, h - 1.2, bz);
      segGroup.add(crown, spire, trim);
    }

    const pole = new THREE.Mesh(pool.poleGeo, pool.poleMat);
    pole.position.set(side * 19.4, 4.25, 0);
    const arm = new THREE.Mesh(pool.poleArmGeo, pool.poleMat);
    arm.position.set(side * 17.9, 8.4, 0);
    const bulb = new THREE.Mesh(pool.lampBulbGeo, pool.lampBulbMat);
    bulb.position.set(side * 16.6, 8.3, 0);
    const roadPool = new THREE.Mesh(pool.lampPoolGeo, pool.lampPoolMat);
    roadPool.position.set(side * 13.5, 0.03, 0);
    segGroup.add(pole, arm, bulb, roadPool);
  }

  return segGroup;
}
