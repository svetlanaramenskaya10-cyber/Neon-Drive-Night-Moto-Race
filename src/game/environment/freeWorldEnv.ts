import * as THREE from 'three';
import {
  getOrCreateAsphaltTexture,
  getOrCreateSkyscraperTexture,
  getOrCreateVillaWallTexture,
} from './textures';
import { getOrCreateSoftRadialGlowTexture } from './trackProps';

/* ============================================================================
 * MODULAR 3D FREE WORLD ENVIRONMENT (src/game/environment/freeWorldEnv.ts)
 * Builds & caches the Horizon Drift Legends Terrain, Asphalt Ring Highway,
 * Control Tower, Instanced Skyscrapers, Mediterranean Villas, Boulders & Forest.
 * ============================================================================ */

import { terrainNoise, getFreeWorldHeight } from './freeWorldTerrain';
export { terrainNoise, getFreeWorldHeight };

export interface FreeWorldCircleCollider {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface FreeWorldBoxCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cosR: number;
  sinR: number;
  height: number;
}

let cachedFreeWorldEnv: {
  terrain: THREE.Group;
  trunkI: THREE.InstancedMesh;
  leafI: THREE.InstancedMesh;
  circleColliders: FreeWorldCircleCollider[];
  boxColliders: FreeWorldBoxCollider[];
} | null = null;

export function isFreeWorldSpotClear(
  x: number,
  z: number,
  margin: number
): boolean {
  const env = getOrCreateFreeWorldStaticEnv();
  for (const b of env.boxColliders) {
    const relX = x - b.x;
    const relZ = z - b.z;
    const lx = Math.abs(relX * b.cosR - relZ * b.sinR);
    const lz = Math.abs(relX * b.sinR + relZ * b.cosR);
    if (lx < b.halfW + margin && lz < b.halfD + margin) {
      return false;
    }
  }
  for (const c of env.circleColliders) {
    const dx = x - c.x;
    const dz = z - c.z;
    const minD = c.radius + margin;
    if (dx * dx + dz * dz < minD * minD) {
      return false;
    }
  }
  return true;
}

export function getOrCreateFreeWorldStaticEnv() {
  if (cachedFreeWorldEnv) return cachedFreeWorldEnv;

  const worldGroup = new THREE.Group();
  const circleColliders: FreeWorldCircleCollider[] = [];
  const boxColliders: FreeWorldBoxCollider[] = [];

  const SIZE = 1000;
  const SEG = 112;
  const tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  tGeo.rotateX(-Math.PI / 2);
  {
    const p = tGeo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const cGrass = new THREE.Color(0x2e5a27);
    const cMid = new THREE.Color(0x4a7031);
    const cDry = new THREE.Color(0x8c8858);
    const cRock = new THREE.Color(0x68635b);
    const cPeak = new THREE.Color(0x94a3b8);
    const cSand = new THREE.Color(0xc2b07c);
    const cAsphalt = new THREE.Color(0x141824);
    const cPlaza = new THREE.Color(0x1e293b);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const h = getFreeWorldHeight(x, z);
      p.setY(i, h);
      const radialDist = Math.hypot(x, z);
      let c: THREE.Color;
      if (radialDist < 24) {
        c = cPlaza;
      } else if (radialDist > 41.5 && radialDist < 58.5) {
        c = cAsphalt;
      } else if (h > 11.5) c = cPeak;
      else if (h > 7.5) c = cRock;
      else if (h > 4.5) c = cDry;
      else if (h > 0.5) c = cMid;
      else if (h > -1) c = cGrass;
      else c = cSand;
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    tGeo.computeVertexNormals();
  }
  const terrain = new THREE.Mesh(
    tGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.08,
    })
  );
  terrain.receiveShadow = true;
  terrain.geometry.userData.shared = true;
  (terrain.material as THREE.Material).userData.shared = true;
  worldGroup.add(terrain);

  // 1) High-Detail 3D Asphalt Ring Highway (Radius 42.4m to 57.6m)
  const ringRoadGeo = new THREE.RingGeometry(42.4, 57.6, 108, 1);
  ringRoadGeo.rotateX(-Math.PI / 2);
  const ringPos = ringRoadGeo.attributes.position;
  const ringUvs = ringRoadGeo.attributes.uv;
  for (let i = 0; i < ringPos.count; i++) {
    const rx = ringPos.getX(i);
    const rz = ringPos.getZ(i);
    const rad = Math.hypot(rx, rz);
    const ang = Math.atan2(rz, rx);
    ringPos.setY(i, getFreeWorldHeight(rx, rz) + 0.05);
    ringUvs.setXY(i, (rad - 42.4) / 7.6, (ang / (Math.PI * 2)) * 48);
  }
  ringRoadGeo.computeVertexNormals();
  ringRoadGeo.userData.shared = true;
  const ringRoadMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getOrCreateAsphaltTexture(),
    roughness: 0.34,
    metalness: 0.28,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
  });
  ringRoadMat.userData.shared = true;
  const ringRoadMesh = new THREE.Mesh(ringRoadGeo, ringRoadMat);
  ringRoadMesh.receiveShadow = true;
  worldGroup.add(ringRoadMesh);

  // Inner & Outer Glowing Apex Curbs on the Ring Road
  for (const curbRad of [42.1, 57.9]) {
    const curbGeo = new THREE.RingGeometry(curbRad - 0.35, curbRad + 0.35, 108);
    curbGeo.rotateX(-Math.PI / 2);
    const cp = curbGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const cx = cp.getX(i);
      const cz = cp.getZ(i);
      cp.setY(i, getFreeWorldHeight(cx, cz) + 0.08);
    }
    curbGeo.userData.shared = true;
    const curbMat = new THREE.MeshBasicMaterial({
      color: curbRad < 50 ? 0x06b6d4 : 0xf59e0b,
    });
    curbMat.userData.shared = true;
    worldGroup.add(new THREE.Mesh(curbGeo, curbMat));
  }

  // Ring Road Cantilever Streetlamps & Golden Asphalt Light Pools (16 poles)
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 8.2, 8);
  const armGeo = new THREE.BoxGeometry(2.8, 0.14, 0.18);
  const bulbGeo = new THREE.BoxGeometry(0.85, 0.14, 0.36);
  const poolGeo = new THREE.PlaneGeometry(15.2, 15.2);
  poolGeo.rotateX(-Math.PI / 2);
  poleGeo.userData.shared = true;
  armGeo.userData.shared = true;
  bulbGeo.userData.shared = true;
  poolGeo.userData.shared = true;

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.85,
    roughness: 0.2,
  });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const softGlowTex = getOrCreateSoftRadialGlowTexture();
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    map: softGlowTex,
    alphaMap: softGlowTex,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  poleMat.userData.shared = true;
  bulbMat.userData.shared = true;
  poolMat.userData.shared = true;

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const pr = 59.2;
    const px = Math.cos(ang) * pr;
    const pz = Math.sin(ang) * pr;
    const py = getFreeWorldHeight(px, pz);

    const lampGroup = new THREE.Group();
    lampGroup.position.set(px, py, pz);
    lampGroup.rotation.y = -ang;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(0, 4.1, 0);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(-1.3, 8.1, 0);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(-2.4, 8.0, 0);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.set(-4.5, 0.09, 0);
    lampGroup.add(pole, arm, bulb, pool);
    worldGroup.add(lampGroup);

    circleColliders.push({
      x: px,
      z: pz,
      radius: 0.34,
      height: py + 8.4,
    });
  }

  // 2) Central Horizon Festival Luxury Plaza & Glass Control Tower (at X: 0, Z: -16)
  const plazaDiscGeo = new THREE.CircleGeometry(22, 48);
  plazaDiscGeo.rotateX(-Math.PI / 2);
  plazaDiscGeo.userData.shared = true;
  const plazaDiscMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 0.8,
  });
  plazaDiscMat.userData.shared = true;
  const plazaDisc = new THREE.Mesh(plazaDiscGeo, plazaDiscMat);
  plazaDisc.position.set(0, getFreeWorldHeight(0, 0) + 0.04, 0);
  plazaDisc.receiveShadow = true;
  worldGroup.add(plazaDisc);

  const plazaRingGeo = new THREE.RingGeometry(21.4, 22.2, 48);
  plazaRingGeo.rotateX(-Math.PI / 2);
  plazaRingGeo.userData.shared = true;
  const plazaRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  plazaRingMat.userData.shared = true;
  const plazaRing = new THREE.Mesh(plazaRingGeo, plazaRingMat);
  plazaRing.position.set(0, getFreeWorldHeight(0, 0) + 0.06, 0);
  worldGroup.add(plazaRing);

  // Architectural Horizon Control Tower & Helipad at (0, -16)
  const towerY = getFreeWorldHeight(0, -16);
  const towerGroup = new THREE.Group();
  towerGroup.position.set(0, towerY, -16);
  const towerBaseGeo = new THREE.CylinderGeometry(4.2, 5.0, 14, 24);
  towerBaseGeo.userData.shared = true;
  const towerGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getOrCreateSkyscraperTexture(),
    roughness: 0.15,
    metalness: 0.75,
    clearcoat: 1.0,
  });
  towerGlassMat.userData.shared = true;
  const towerMesh = new THREE.Mesh(towerBaseGeo, towerGlassMat);
  towerMesh.position.y = 7;
  towerMesh.castShadow = true;
  towerGroup.add(towerMesh);

  const crownGeo = new THREE.CylinderGeometry(5.2, 4.4, 2.2, 24);
  crownGeo.userData.shared = true;
  const crownMesh = new THREE.Mesh(crownGeo, poleMat);
  crownMesh.position.y = 14.8;
  towerGroup.add(crownMesh);

  const haloGeo = new THREE.TorusGeometry(5.25, 0.14, 10, 36);
  haloGeo.rotateX(Math.PI / 2);
  haloGeo.userData.shared = true;
  const haloMesh = new THREE.Mesh(haloGeo, plazaRingMat);
  haloMesh.position.y = 15.6;
  towerGroup.add(haloMesh);
  worldGroup.add(towerGroup);

  circleColliders.push({
    x: 0,
    z: -16,
    radius: 5.15,
    height: towerY + 16.5,
  });

  let seed = 9134;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const dum = new THREE.Object3D();

  const overlapsExisting = (x: number, z: number, rad: number): boolean => {
    for (const b of boxColliders) {
      const relX = x - b.x;
      const relZ = z - b.z;
      const lx = Math.abs(relX * b.cosR - relZ * b.sinR);
      const lz = Math.abs(relX * b.sinR + relZ * b.cosR);
      if (lx < b.halfW + rad + 0.8 && lz < b.halfD + rad + 0.8) return true;
    }
    for (const c of circleColliders) {
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.radius + rad + 0.6;
      if (dx * dx + dz * dz < minD * minD) return true;
    }
    return false;
  };

  // 3) Instanced Luxury Glass Skyscrapers & Towers
  const BLDG_COUNT = 42;
  const bldgGeo = new THREE.BoxGeometry(12, 1, 12);
  bldgGeo.userData.shared = true;
  const bldgI = new THREE.InstancedMesh(bldgGeo, towerGlassMat, BLDG_COUNT);
  const roofNeonGeo = new THREE.BoxGeometry(12.4, 0.45, 12.4);
  roofNeonGeo.userData.shared = true;
  const roofNeonMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  roofNeonMat.userData.shared = true;
  const roofNeonI = new THREE.InstancedMesh(roofNeonGeo, roofNeonMat, BLDG_COUNT);
  bldgI.castShadow = true;
  bldgI.receiveShadow = true;
  let bPlaced = 0;
  for (let i = 0; i < BLDG_COUNT * 4 && bPlaced < BLDG_COUNT; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 82 + rnd() * 210;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    if (Math.abs(bx) < 22 || Math.abs(bz) < 22) continue;
    const by = getFreeWorldHeight(bx, bz);
    if (by > 6.5 || by < -0.8) continue;
    const bh = 22 + rnd() * 54;
    const bw = 0.85 + rnd() * 0.55;
    const halfSpan = 6.05 * bw;
    if (overlapsExisting(bx, bz, halfSpan * 1.35)) continue;

    dum.position.set(bx, by + bh / 2 - 1.0, bz);
    dum.scale.set(bw, bh, bw);
    dum.rotation.y = Math.floor(rnd() * 4) * (Math.PI / 2);
    dum.updateMatrix();
    bldgI.setMatrixAt(bPlaced, dum.matrix);

    dum.position.set(bx, by + bh - 1.2, bz);
    dum.scale.set(bw, 1, bw);
    dum.updateMatrix();
    roofNeonI.setMatrixAt(bPlaced, dum.matrix);

    boxColliders.push({
      x: bx,
      z: bz,
      halfW: halfSpan,
      halfD: halfSpan,
      cosR: 1,
      sinR: 0,
      height: by + bh,
    });
    bPlaced++;
  }
  bldgI.count = roofNeonI.count = bPlaced;
  worldGroup.add(bldgI, roofNeonI);

  // 4) Instanced Modern Luxury Hillside Houses & Mediterranean Villas
  const VILLA_COUNT = 55;
  const villaGeo = new THREE.BoxGeometry(8.5, 4.8, 6.2);
  villaGeo.userData.shared = true;
  const villaMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    map: getOrCreateVillaWallTexture(),
    roughness: 0.32,
    metalness: 0.25,
  });
  villaMat.userData.shared = true;
  const villaRoofGeo = new THREE.BoxGeometry(9.4, 0.45, 7.0);
  villaRoofGeo.userData.shared = true;
  const villaRoofMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.6,
  });
  villaRoofMat.userData.shared = true;
  const villaI = new THREE.InstancedMesh(villaGeo, villaMat, VILLA_COUNT);
  const villaRoofI = new THREE.InstancedMesh(villaRoofGeo, villaRoofMat, VILLA_COUNT);
  villaI.castShadow = true;
  villaI.receiveShadow = true;
  let vPlaced = 0;
  for (let i = 0; i < VILLA_COUNT * 4 && vPlaced < VILLA_COUNT; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 70 + rnd() * 260;
    const vx = Math.cos(ang) * dist;
    const vz = Math.sin(ang) * dist;
    const vy = getFreeWorldHeight(vx, vz);
    if (vy < 0.5 || vy > 8.5) continue;
    const vs = 0.8 + rnd() * 0.55;
    const rotY = Math.atan2(-vz, -vx) + (rnd() - 0.5) * 0.5;
    if (overlapsExisting(vx, vz, 5.2 * vs)) continue;

    dum.position.set(vx, vy + 2.1 * vs, vz);
    dum.scale.setScalar(vs);
    dum.rotation.y = rotY;
    dum.updateMatrix();
    villaI.setMatrixAt(vPlaced, dum.matrix);

    dum.position.set(vx, vy + 4.55 * vs, vz);
    dum.updateMatrix();
    villaRoofI.setMatrixAt(vPlaced, dum.matrix);

    boxColliders.push({
      x: vx,
      z: vz,
      halfW: 4.35 * vs,
      halfD: 3.2 * vs,
      cosR: Math.cos(rotY),
      sinR: Math.sin(rotY),
      height: vy + 4.8 * vs,
    });
    vPlaced++;
  }
  villaI.count = villaRoofI.count = vPlaced;
  worldGroup.add(villaI, villaRoofI);

  // 5) Instanced Mountain Canyon Boulders & Alpine Rocks
  const ROCK_COUNT = 110;
  const rockGeo = new THREE.DodecahedronGeometry(2.6, 1);
  rockGeo.userData.shared = true;
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.85,
    metalness: 0.12,
  });
  rockMat.userData.shared = true;
  const rockI = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rockI.castShadow = true;
  rockI.receiveShadow = true;
  let rPlaced = 0;
  for (let i = 0; i < ROCK_COUNT * 3 && rPlaced < ROCK_COUNT; i++) {
    const rx = (rnd() - 0.5) * 760;
    const rz = (rnd() - 0.5) * 760;
    if (Math.hypot(rx, rz) < 66) continue;
    const ry = getFreeWorldHeight(rx, rz);
    if (ry < 3.5) continue;
    const rs = 0.6 + rnd() * 1.6;
    const rockRad = 2.45 * rs;
    if (overlapsExisting(rx, rz, rockRad)) continue;

    dum.position.set(rx, ry + 0.8 * rs, rz);
    dum.scale.set(rs * 1.2, rs * 0.85, rs);
    dum.rotation.set(rnd() * 0.4, rnd() * Math.PI * 2, rnd() * 0.4);
    dum.updateMatrix();
    rockI.setMatrixAt(rPlaced, dum.matrix);

    circleColliders.push({
      x: rx,
      z: rz,
      radius: rockRad,
      height: ry + 2.8 * rs,
    });
    rPlaced++;
  }
  rockI.count = rPlaced;
  worldGroup.add(rockI);

  // 6) Instanced Pine Forest
  const TREES = 460;
  const trunkI = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.28, 0.4, 3, 6),
    new THREE.MeshLambertMaterial({ color: 0x5a3a1f }),
    TREES
  );
  const leafI = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.2, 5, 7),
    new THREE.MeshLambertMaterial({ color: 0x2f5d2a }),
    TREES
  );
  trunkI.castShadow = leafI.castShadow = true;
  dum.rotation.set(0, 0, 0);
  let placed = 0;
  for (let i = 0; i < TREES * 4 && placed < TREES; i++) {
    const x = (rnd() - 0.5) * 720;
    const z = (rnd() - 0.5) * 720;
    if (Math.hypot(x, z) < 64) continue;
    const y = getFreeWorldHeight(x, z);
    if (y > 9 || y < -1) continue;
    const s = 0.7 + rnd() * 0.9;
    const trunkRad = 0.44 * s;
    if (overlapsExisting(x, z, trunkRad + 0.6)) continue;

    dum.position.set(x, y + 1.5 * s, z);
    dum.scale.setScalar(s);
    dum.rotation.y = rnd() * Math.PI * 2;
    dum.updateMatrix();
    trunkI.setMatrixAt(placed, dum.matrix);
    dum.position.y = y + 4 * s;
    dum.updateMatrix();
    leafI.setMatrixAt(placed, dum.matrix);

    circleColliders.push({
      x,
      z,
      radius: trunkRad,
      height: y + 5.8 * s,
    });
    placed++;
  }
  trunkI.count = leafI.count = placed;
  trunkI.geometry.userData.shared = true;
  (trunkI.material as THREE.Material).userData.shared = true;
  leafI.geometry.userData.shared = true;
  (leafI.material as THREE.Material).userData.shared = true;

  cachedFreeWorldEnv = {
    terrain: worldGroup,
    trunkI,
    leafI,
    circleColliders,
    boxColliders,
  };
  return cachedFreeWorldEnv;
}
