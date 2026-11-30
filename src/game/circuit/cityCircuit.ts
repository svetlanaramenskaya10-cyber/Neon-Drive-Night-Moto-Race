import * as THREE from 'three';
import { getOrCreateAsphaltTexture } from '../environment/textures';
import { createTrafficConeMesh } from '../environment/trackProps';

/* ============================================================================
 * MEGAPOLIS DRIFT GP CIRCUIT (src/game/circuit/cityCircuit.ts)
 * - Authentic, high-speed winding city grand prix circuit (~1,600m continuous loop)
 * - Ultra-realistic wet asphalt with PBR reflections, clearcoat sheen & water puddles
 * - Realistic race track markings: center dashed lane, track boundary edge lines,
 *   grid starting slots (1 to 8), and apex braking skid marks
 * - Cantilevered street floodlights with ground illumination pools on wet pavement
 * - Solid colliders on all gantry pillars, drift-ring posts, streetlight poles & pylons
 * - 40 dynamic knockable trackside cones reacting to both player & AI rivals
 * ============================================================================ */

export interface CircuitWaypoint {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
  distance: number;
}

export interface CityDriftRing {
  id: number;
  center: THREE.Vector3;
  tangent: THREE.Vector3;
  radius: number;
  active: boolean;
  cooldownTimer: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
}

interface CircuitSolidCircle {
  x: number;
  z: number;
  radius: number;
}

interface CircuitCone {
  mesh: THREE.Group;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  spinX: number;
  spinZ: number;
  knocked: boolean;
  respawnTimer: number;
}

export interface CityCircuitData {
  rootGroup: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  totalLength: number;
  roadWidth: number;
  driftRings: CityDriftRing[];
  samplePointAtDist: (d: number) => { pos: THREE.Vector3; tangent: THREE.Vector3; normal: THREE.Vector3 };
  getClosestTrackProgress: (point: THREE.Vector3) => { progressDist: number; lateralOffset: number };
  checkWallCollision: (pos: THREE.Vector3, carRadius: number) => { collided: boolean; pushVector: THREE.Vector3; isWallTap: boolean };
  updateCones: (
    dt: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    aiAgents: ReadonlyArray<{ pos: THREE.Vector3; speed?: number }>,
    onKnock?: (byPlayer: boolean) => void
  ) => void;
  resetCones: () => void;
}

// 16 3D control points creating smooth sweeping curves, wide-radius drift arcs,
// flowing S-turns, and long city boulevards (~1,600m loop)
const CITY_TRACK_POINTS: THREE.Vector3[] = [
  new THREE.Vector3(0, 0, 0),         // 0: Start / Finish main neon boulevard
  new THREE.Vector3(0, 0, 160),       // 1: High-speed main straight
  new THREE.Vector3(35, 0, 270),      // 2: Sweeping right entry curve
  new THREE.Vector3(120, 0, 340),     // 3: Fast arc around Central Plaza Skyscraper
  new THREE.Vector3(220, 0, 320),     // 4: Apex of Turn 1 (wide drift sweep)
  new THREE.Vector3(280, 0, 230),     // 5: Southward exit into Uptown Avenue
  new THREE.Vector3(260, 0, 120),     // 6: S-curve transition left
  new THREE.Vector3(320, 0, 30),      // 7: S-curve right flick into Financial District
  new THREE.Vector3(350, 0, -80),     // 8: East Highline curve
  new THREE.Vector3(290, 0, -190),    // 9: Hairpin entry around Hologram Tower
  new THREE.Vector3(180, 0, -240),    // 10: Hairpin apex (massive sideways angle)
  new THREE.Vector3(70, 0, -210),     // 11: West exit along Neon Canal
  new THREE.Vector3(-10, 0, -250),    // 12: Chicane left into Metro Tunnel bypass
  new THREE.Vector3(-80, 0, -180),    // 13: Chicane right towards Downtown
  new THREE.Vector3(-90, 0, -80),     // 14: Final sweeping left curve
  new THREE.Vector3(-45, 0, -25),     // 15: On-ramp alignment to Start / Finish straight
];

// Globally cached canvas textures for instant loading (< 1ms startup)
let cachedGantrySignTex: THREE.CanvasTexture | null = null;
let cachedCheckeredTex: THREE.CanvasTexture | null = null;
let cachedGroundLightTex: THREE.CanvasTexture | null = null;
let cachedSkidMarkTex: THREE.CanvasTexture | null = null;
const cachedBillboardTexList: THREE.CanvasTexture[] = [];

function getOrCreateGantrySignTexture(): THREE.CanvasTexture {
  if (cachedGantrySignTex) return cachedGantrySignTex;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, 1024, 128);

  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 1012, 116);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 996, 100);

  ctx.font = '900 44px sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🏁 МЕГАПОЛИС ДРИФТ GP • СТАРТ / ФИНИШ 🏁', 512, 64);

  cachedGantrySignTex = new THREE.CanvasTexture(canvas);
  return cachedGantrySignTex;
}

function getOrCreateCheckeredTexture(): THREE.CanvasTexture {
  if (cachedCheckeredTex) return cachedCheckeredTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ffffff';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      if ((row + col) % 2 === 0) {
        ctx.fillRect(col * 32, row * 32, 32, 32);
      }
    }
  }
  cachedCheckeredTex = new THREE.CanvasTexture(canvas);
  cachedCheckeredTex.wrapS = THREE.RepeatWrapping;
  cachedCheckeredTex.repeat.set(4, 1);
  return cachedCheckeredTex;
}

function getOrCreateGroundLightTexture(): THREE.CanvasTexture {
  if (cachedGroundLightTex) return cachedGroundLightTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
  grad.addColorStop(0.4, 'rgba(6, 182, 212, 0.22)');
  grad.addColorStop(1, 'rgba(6, 182, 212, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  cachedGroundLightTex = new THREE.CanvasTexture(canvas);
  return cachedGroundLightTex;
}

function getOrCreateSkidMarkTexture(): THREE.CanvasTexture {
  if (cachedSkidMarkTex) return cachedSkidMarkTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 256);
  // Dual tire rubber skids
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(8, 0, 16, 256);
  ctx.fillRect(40, 0, 16, 256);
  cachedSkidMarkTex = new THREE.CanvasTexture(canvas);
  cachedSkidMarkTex.wrapS = THREE.ClampToEdgeWrapping;
  cachedSkidMarkTex.wrapT = THREE.RepeatWrapping;
  return cachedSkidMarkTex;
}

function getOrCreateBillboardTextures(): THREE.CanvasTexture[] {
  if (cachedBillboardTexList.length > 0) return cachedBillboardTexList;
  const slogans = [
    { title: 'MEGAPOLIS DRIFT GP', sub: 'CHAMPIONSHIP SERIES', color: '#38bdf8' },
    { title: 'FULL THROTTLE', sub: 'APEX DRIFTING ONLY', color: '#f59e0b' },
    { title: 'NITRO APEX ZONE', sub: 'CYBER CHARGE READY', color: '#06b6d4' },
    { title: 'HOLD THE ANGLE', sub: 'PRO LEAGUE 2099', color: '#f43f5e' },
    { title: 'TOKYO MIDNIGHT', sub: 'RECORD BREAKER', color: '#a855f7' },
    { title: 'CIRCUIT HEROES', sub: 'BLACK LIST RACING', color: '#10b981' },
  ];
  slogans.forEach((item) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#040711';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = item.color;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 240);

    ctx.fillStyle = item.color;
    ctx.font = '900 36px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.title, 256, 105);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px monospace';
    ctx.fillText(item.sub, 256, 165);

    const tex = new THREE.CanvasTexture(canvas);
    cachedBillboardTexList.push(tex);
  });
  return cachedBillboardTexList;
}

export function createCityCircuit(): CityCircuitData {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'MegapolisDriftCircuit';

  // 1. Construct closed Catmull-Rom spline
  const curve = new THREE.CatmullRomCurve3(CITY_TRACK_POINTS, true, 'centripetal', 0.25);
  const totalLength = curve.getLength();
  const roadWidth = 18.0;
  const halfW = roadWidth / 2;
  const solidCircles: CircuitSolidCircle[] = [];
  const cones: CircuitCone[] = [];

  // 2. Precompute densely sampled waypoints for O(1) projection and physics queries
  const NUM_SAMPLES = 400;
  const waypoints: CircuitWaypoint[] = [];
  for (let i = 0; i < NUM_SAMPLES; i++) {
    const u = i / NUM_SAMPLES;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const up = new THREE.Vector3(0, 1, 0);
    const normal = new THREE.Vector3().crossVectors(up, tangent).normalize();
    waypoints.push({
      pos,
      tangent,
      normal,
      distance: u * totalLength,
    });
  }

  // Fast sampling helper
  function samplePointAtDist(d: number): { pos: THREE.Vector3; tangent: THREE.Vector3; normal: THREE.Vector3 } {
    let wrapD = d % totalLength;
    if (wrapD < 0) wrapD += totalLength;
    const u = wrapD / totalLength;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const normal = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();
    return { pos, tangent, normal };
  }

  // Fast closest track progress lookup
  function getClosestTrackProgress(point: THREE.Vector3): { progressDist: number; lateralOffset: number } {
    let bestDistSq = Infinity;
    let bestIdx = 0;

    // 1st coarse pass
    const step = 4;
    for (let i = 0; i < NUM_SAMPLES; i += step) {
      const wp = waypoints[i];
      const dx = point.x - wp.pos.x;
      const dz = point.z - wp.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    // 2nd fine pass around best coarse index
    let fineBestDistSq = bestDistSq;
    let fineBestIdx = bestIdx;
    for (let offset = -step; offset <= step; offset++) {
      const idx = (bestIdx + offset + NUM_SAMPLES) % NUM_SAMPLES;
      const wp = waypoints[idx];
      const dx = point.x - wp.pos.x;
      const dz = point.z - wp.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < fineBestDistSq) {
        fineBestDistSq = dSq;
        fineBestIdx = idx;
      }
    }

    const bestWp = waypoints[fineBestIdx];
    const rel = new THREE.Vector3().subVectors(point, bestWp.pos);
    const lateralOffset = rel.dot(bestWp.normal);
    const fwdOffset = rel.dot(bestWp.tangent);
    let progressDist = (bestWp.distance + fwdOffset) % totalLength;
    if (progressDist < 0) progressDist += totalLength;

    return { progressDist, lateralOffset };
  }

  // 3. Wall collision, wall-tap detection & solid prop cylinders (gantry pillars, drift ring posts, streetlamps, pylons)
  function checkWallCollision(pos: THREE.Vector3, carRadius: number): {
    collided: boolean;
    pushVector: THREE.Vector3;
    isWallTap: boolean;
  } {
    const push = new THREE.Vector3();
    let collided = false;
    let isWallTap = false;

    const { progressDist, lateralOffset } = getClosestTrackProgress(pos);
    const maxAllowed = halfW - carRadius;
    const absLat = Math.abs(lateralOffset);

    if (absLat > maxAllowed) {
      const penetration = absLat - maxAllowed;
      const sign = Math.sign(lateralOffset);
      const { normal } = samplePointAtDist(progressDist);
      push.addScaledVector(normal, sign * penetration);
      collided = true;
      isWallTap = penetration < 0.85;
    }

    // Also resolve solid collisions against Drift Ring posts, Gantry pillars, Streetlight poles & Billboard pylons
    for (let i = 0; i < solidCircles.length; i++) {
      const sc = solidCircles[i];
      const dx = pos.x - sc.x;
      const dz = pos.z - sc.z;
      const minDist = carRadius + sc.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist) {
        const dist = Math.sqrt(dSq) || 0.001;
        const pen = minDist - dist;
        // checkWallCollision callers do `S.pos.sub(pushVector)` so pushVector points INTO obstacle (negative outward normal)
        push.x -= (dx / dist) * (pen + 0.04);
        push.z -= (dz / dist) * (pen + 0.04);
        collided = true;
        isWallTap = false;
      }
    }

    return {
      collided,
      pushVector: push,
      isWallTap,
    };
  }

  // 4. Generate Ribbon Road BufferGeometry with High-Precision Segments
  const roadSegments = 360;
  const roadVerts: number[] = [];
  const roadNormals: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  // Kerb geometries (inner and outer rumble strips)
  const kerbWidth = 1.35;
  const kerbVertsL: number[] = [];
  const kerbVertsR: number[] = [];
  const kerbColorsL: number[] = [];
  const kerbColorsR: number[] = [];
  const kerbIndicesL: number[] = [];
  const kerbIndicesR: number[] = [];

  // Barrier geometries (neon guardrails)
  const barrierVertsL: number[] = [];
  const barrierVertsR: number[] = [];
  const barrierIndicesL: number[] = [];
  const barrierIndicesR: number[] = [];
  const barrierH = 1.15;

  // Road Markings Geometries (Center dashed line & solid edge lines)
  const markVertsCenter: number[] = [];
  const markIndicesCenter: number[] = [];
  const markVertsEdgeL: number[] = [];
  const markIndicesEdgeL: number[] = [];
  const markVertsEdgeR: number[] = [];
  const markIndicesEdgeR: number[] = [];

  const centerLineWidth = 0.38;
  const edgeLineWidth = 0.32;

  let centerVertCounter = 0;
  let edgeLVertCounter = 0;
  let edgeRVertCounter = 0;

  for (let s = 0; s <= roadSegments; s++) {
    const u = s / roadSegments;
    const centerPos = curve.getPointAt(u % 1.0);
    const tangent = curve.getTangentAt(u % 1.0).normalize();
    const normal = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tangent).normalize();

    // Road surface vertices (elevated 0.02m to avoid z-fighting with terrain)
    const posL = centerPos.clone().addScaledVector(normal, -halfW);
    const posR = centerPos.clone().addScaledVector(normal, halfW);

    roadVerts.push(posL.x, 0.02, posL.z);
    roadVerts.push(posR.x, 0.02, posR.z);
    roadNormals.push(0, 1, 0, 0, 1, 0);

    const uvV = u * (totalLength / 8);
    roadUvs.push(0, uvV, 1, uvV);

    // Kerbs (raised apex curbs)
    const kerbOuterL = centerPos.clone().addScaledVector(normal, -(halfW + kerbWidth));
    const kerbOuterR = centerPos.clone().addScaledVector(normal, halfW + kerbWidth);

    const isRed = Math.floor(u * 140) % 2 === 0;
    const rCol = isRed ? 0.95 : 0.95;
    const gCol = isRed ? 0.12 : 0.95;
    const bCol = isRed ? 0.18 : 0.95;

    // Kerb Left
    kerbVertsL.push(posL.x, 0.02, posL.z);
    kerbVertsL.push(kerbOuterL.x, 0.12, kerbOuterL.z);
    kerbColorsL.push(rCol, gCol, bCol, rCol, gCol, bCol);

    // Kerb Right
    kerbVertsR.push(posR.x, 0.02, posR.z);
    kerbVertsR.push(kerbOuterR.x, 0.12, kerbOuterR.z);
    kerbColorsR.push(rCol, gCol, bCol, rCol, gCol, bCol);

    // Barriers (vertical guardrails at track edge)
    const wallLBase = kerbOuterL.clone();
    const wallLTop = wallLBase.clone().setY(barrierH);
    barrierVertsL.push(wallLBase.x, 0, wallLBase.z);
    barrierVertsL.push(wallLTop.x, barrierH, wallLTop.z);

    const wallRBase = kerbOuterR.clone();
    const wallRTop = wallRBase.clone().setY(barrierH);
    barrierVertsR.push(wallRBase.x, 0, wallRBase.z);
    barrierVertsR.push(wallRTop.x, barrierH, wallRTop.z);

    // Road Markings Generation
    // 1) Center Dashed Stripe (drawn only on active dash intervals)
    const currentDist = u * totalLength;
    const dashMod = currentDist % 12; // 6m dash, 6m gap
    const isDash = dashMod < 6;

    if (isDash) {
      const cL = centerPos.clone().addScaledVector(normal, -centerLineWidth / 2);
      const cR = centerPos.clone().addScaledVector(normal, centerLineWidth / 2);
      markVertsCenter.push(cL.x, 0.032, cL.z, cR.x, 0.032, cR.z);
      if (centerVertCounter > 0 && isDash && (currentDist - (s - 1) / roadSegments * totalLength) < 10) {
        const i0 = centerVertCounter - 2;
        const i1 = centerVertCounter - 1;
        const i2 = centerVertCounter;
        const i3 = centerVertCounter + 1;
        markIndicesCenter.push(i0, i2, i1, i1, i2, i3);
      }
      centerVertCounter += 2;
    } else {
      centerVertCounter = 0; // break stripe quad continuity
    }

    // 2) Solid Edge Boundary Lines
    const edgeL_inner = centerPos.clone().addScaledVector(normal, -halfW + edgeLineWidth + 0.1);
    const edgeL_outer = centerPos.clone().addScaledVector(normal, -halfW + 0.1);
    markVertsEdgeL.push(edgeL_inner.x, 0.032, edgeL_inner.z, edgeL_outer.x, 0.032, edgeL_outer.z);

    const edgeR_inner = centerPos.clone().addScaledVector(normal, halfW - 0.1);
    const edgeR_outer = centerPos.clone().addScaledVector(normal, halfW - edgeLineWidth - 0.1);
    markVertsEdgeR.push(edgeR_inner.x, 0.032, edgeR_inner.z, edgeR_outer.x, 0.032, edgeR_outer.z);

    if (s > 0) {
      const e0 = edgeLVertCounter - 2;
      const e1 = edgeLVertCounter - 1;
      const e2 = edgeLVertCounter;
      const e3 = edgeLVertCounter + 1;
      markIndicesEdgeL.push(e0, e2, e1, e1, e2, e3);

      const r0 = edgeRVertCounter - 2;
      const r1 = edgeRVertCounter - 1;
      const r2 = edgeRVertCounter;
      const r3 = edgeRVertCounter + 1;
      markIndicesEdgeR.push(r0, r2, r1, r1, r2, r3);
    }
    edgeLVertCounter += 2;
    edgeRVertCounter += 2;

    if (s < roadSegments) {
      const i0 = s * 2;
      const i1 = i0 + 1;
      const i2 = (s + 1) * 2;
      const i3 = i2 + 1;

      // Road (+Y upward normal)
      roadIndices.push(i0, i2, i1);
      roadIndices.push(i1, i2, i3);

      // Kerbs (+Y upward normal)
      kerbIndicesL.push(i0, i2, i1);
      kerbIndicesL.push(i1, i2, i3);
      kerbIndicesR.push(i0, i2, i1);
      kerbIndicesR.push(i1, i2, i3);

      // Barriers
      barrierIndicesL.push(i0, i2, i1);
      barrierIndicesL.push(i1, i2, i3);
      barrierIndicesR.push(i0, i2, i1);
      barrierIndicesR.push(i1, i2, i3);
    }
  }

  // Create Wet Asphalt Road Mesh with Ultra-Realistic PBR Sheen & Clearcoat
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);

  const wetAsphaltMat = new THREE.MeshPhysicalMaterial({
    map: getOrCreateAsphaltTexture(),
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.9,
  });
  const roadMesh = new THREE.Mesh(roadGeo, wetAsphaltMat);
  roadMesh.receiveShadow = true;
  rootGroup.add(roadMesh);

  // Road Markings Meshes
  const whiteMarkMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false,
  });
  const yellowMarkMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false,
  });

  if (markVertsCenter.length > 0 && markIndicesCenter.length > 0) {
    const centerGeo = new THREE.BufferGeometry();
    centerGeo.setAttribute('position', new THREE.Float32BufferAttribute(markVertsCenter, 3));
    centerGeo.setIndex(markIndicesCenter);
    centerGeo.computeVertexNormals();
    rootGroup.add(new THREE.Mesh(centerGeo, whiteMarkMat));
  }

  if (markVertsEdgeL.length > 0) {
    const edgeLGeo = new THREE.BufferGeometry();
    edgeLGeo.setAttribute('position', new THREE.Float32BufferAttribute(markVertsEdgeL, 3));
    edgeLGeo.setIndex(markIndicesEdgeL);
    edgeLGeo.computeVertexNormals();
    rootGroup.add(new THREE.Mesh(edgeLGeo, whiteMarkMat));
  }

  if (markVertsEdgeR.length > 0) {
    const edgeRGeo = new THREE.BufferGeometry();
    edgeRGeo.setAttribute('position', new THREE.Float32BufferAttribute(markVertsEdgeR, 3));
    edgeRGeo.setIndex(markIndicesEdgeR);
    edgeRGeo.computeVertexNormals();
    rootGroup.add(new THREE.Mesh(edgeRGeo, yellowMarkMat));
  }

  // Left & Right Kerb Meshes
  const createKerbMesh = (verts: number[], colors: number[], indices: number[]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    return new THREE.Mesh(geo, mat);
  };
  rootGroup.add(createKerbMesh(kerbVertsL, kerbColorsL, kerbIndicesL));
  rootGroup.add(createKerbMesh(kerbVertsR, kerbColorsR, kerbIndicesR));

  // Outer Neon Guardrails
  const barrierMatL = new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide });
  const barrierMatR = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide });

  const createBarrierMesh = (verts: number[], indices: number[], mat: THREE.Material) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  };
  rootGroup.add(createBarrierMesh(barrierVertsL, barrierIndicesL, barrierMatL));
  rootGroup.add(createBarrierMesh(barrierVertsR, barrierIndicesR, barrierMatR));

  // 5. Authentic Braking Rubber Skidmarks on critical corner entries
  const skidZones = [
    { startDist: 190, length: 55 },  // Approaching Turn 1 Apex
    { startDist: 860, length: 65 },  // Approaching Giant Hairpin
    { startDist: 1220, length: 45 }, // Approaching Metro Chicane
  ];
  const skidMat = new THREE.MeshBasicMaterial({
    map: getOrCreateSkidMarkTexture(),
    transparent: true,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    depthWrite: false,
  });

  skidZones.forEach((sz) => {
    const steps = 18;
    const sVerts: number[] = [];
    const sUvs: number[] = [];
    const sIndices: number[] = [];
    for (let st = 0; st <= steps; st++) {
      const d = sz.startDist + (st / steps) * sz.length;
      const sp = samplePointAtDist(d);
      const pL = sp.pos.clone().addScaledVector(sp.normal, -3.2);
      const pR = sp.pos.clone().addScaledVector(sp.normal, 3.2);
      sVerts.push(pL.x, 0.035, pL.z, pR.x, 0.035, pR.z);
      const v = (st / steps) * 4;
      sUvs.push(0, v, 1, v);
      if (st < steps) {
        const i0 = st * 2;
        const i1 = i0 + 1;
        const i2 = (st + 1) * 2;
        const i3 = i2 + 1;
        sIndices.push(i0, i2, i1, i1, i2, i3);
      }
    }
    const skidGeo = new THREE.BufferGeometry();
    skidGeo.setAttribute('position', new THREE.Float32BufferAttribute(sVerts, 3));
    skidGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
    skidGeo.setIndex(sIndices);
    skidGeo.computeVertexNormals();
    rootGroup.add(new THREE.Mesh(skidGeo, skidMat));
  });

  // 6. Overhead Start / Finish Gantry (Megapolis Drift GP Checkered Arch)
  const gantryGroup = new THREE.Group();
  const startWp = samplePointAtDist(0);
  gantryGroup.position.copy(startWp.pos);
  const startAngle = Math.atan2(startWp.tangent.x, startWp.tangent.z);
  gantryGroup.rotation.y = startAngle;

  // Gantry Pillars
  const pillarGeo = new THREE.BoxGeometry(0.8, 7.5, 0.8);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.2 });
  const pillarL = new THREE.Mesh(pillarGeo, pillarMat);
  pillarL.position.set(-halfW - 1.5, 3.75, 0);
  const pillarR = new THREE.Mesh(pillarGeo, pillarMat);
  pillarR.position.set(halfW + 1.5, 3.75, 0);

  // Gantry Crossbeam
  const beamGeo = new THREE.BoxGeometry(roadWidth + 4.5, 1.4, 1.2);
  const beam = new THREE.Mesh(beamGeo, pillarMat);
  beam.position.set(0, 7.0, 0);

  // Gantry Signboard
  const signGeo = new THREE.PlaneGeometry(roadWidth * 0.78, 1.1);
  const signTex = getOrCreateGantrySignTexture();
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
  const signMeshFwd = new THREE.Mesh(signGeo, signMat);
  signMeshFwd.position.set(0, 7.0, 0.65);
  const signMeshBack = new THREE.Mesh(signGeo, signMat);
  signMeshBack.position.set(0, 7.0, -0.65);
  signMeshBack.rotation.y = Math.PI;

  // Checkered starting line on asphalt
  const startDecalGeo = new THREE.PlaneGeometry(roadWidth, 2.5);
  startDecalGeo.rotateX(-Math.PI / 2);
  const checkTex = getOrCreateCheckeredTexture();
  const startDecalMat = new THREE.MeshBasicMaterial({ map: checkTex, polygonOffset: true, polygonOffsetFactor: -2 });
  const startDecal = new THREE.Mesh(startDecalGeo, startDecalMat);
  startDecal.position.set(0, 0.038, 0);

  // 8 Grid Boxes on Start Straight (Slots 1st to 8th)
  const gridBoxGeo = new THREE.PlaneGeometry(3.2, 5.0);
  gridBoxGeo.rotateX(-Math.PI / 2);
  const gridBoxMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    wireframe: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  for (let gb = 0; gb < 8; gb++) {
    const gbMesh = new THREE.Mesh(gridBoxGeo, gridBoxMat);
    const gbX = (gb % 2 === 0 ? -3.8 : 3.8);
    const gbZ = 16 + gb * 9;
    gbMesh.position.set(gbX, 0.035, gbZ);
    gantryGroup.add(gbMesh);
  }

  gantryGroup.add(pillarL, pillarR, beam, signMeshFwd, signMeshBack, startDecal);
  rootGroup.add(gantryGroup);

  const cosStart = Math.cos(startAngle);
  const sinStart = Math.sin(startAngle);
  for (const sideX of [-halfW - 1.5, halfW + 1.5]) {
    solidCircles.push({
      x: startWp.pos.x + sideX * cosStart,
      z: startWp.pos.z - sideX * sinStart,
      radius: 0.55,
    });
  }

  // 7. Interactive Glowing Drift Rings / Clipping Gates
  const driftRings: CityDriftRing[] = [];
  const ringDistances = [
    totalLength * 0.12,  // Apex of Turn 1
    totalLength * 0.28,  // S-Curve entry
    totalLength * 0.44,  // Highline flick
    totalLength * 0.62,  // Giant Hairpin apex
    totalLength * 0.78,  // Metro Chicane
    totalLength * 0.92,  // Final Sweeper
  ];

  const torusGeo = new THREE.TorusGeometry(3.6, 0.22, 16, 32);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const postGeo = new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8);
  const postMatCyan = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
  const postMatAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  ringDistances.forEach((dist, idx) => {
    const sp = samplePointAtDist(dist);
    const ringGroup = new THREE.Group();
    const center = sp.pos.clone().setY(2.2);
    ringGroup.position.copy(center);
    const angle = Math.atan2(sp.tangent.x, sp.tangent.z);
    ringGroup.rotation.y = angle;

    const ringMesh = new THREE.Mesh(torusGeo, ringMat.clone());
    ringGroup.add(ringMesh);

    const postL = new THREE.Mesh(postGeo, idx % 2 === 0 ? postMatCyan : postMatAmber);
    postL.position.set(-3.6, 0, 0);
    const postR = new THREE.Mesh(postGeo, idx % 2 === 0 ? postMatCyan : postMatAmber);
    postR.position.set(3.6, 0, 0);
    ringGroup.add(postL, postR);

    const cosR = Math.cos(angle);
    const sinR = Math.sin(angle);
    solidCircles.push(
      { x: center.x - 3.6 * cosR, z: center.z + 3.6 * sinR, radius: 0.24 },
      { x: center.x + 3.6 * cosR, z: center.z - 3.6 * sinR, radius: 0.24 }
    );

    rootGroup.add(ringGroup);
    driftRings.push({
      id: idx + 1,
      center,
      tangent: sp.tangent,
      radius: 4.8,
      active: true,
      cooldownTimer: 0,
      group: ringGroup,
      ringMesh,
    });
  });

  // 8. Surrounding Night Neon Metropolis Architecture
  const bldgMatPalette = [
    new THREE.MeshStandardMaterial({ color: 0x0a101f, roughness: 0.4, metalness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x060d1a, roughness: 0.35, metalness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.7 }),
  ];
  const neonPencils = [0x38bdf8, 0x06b6d4, 0xf43f5e, 0xa855f7, 0xf59e0b];
  const crownMaterials = neonPencils.map((hex) => new THREE.MeshBasicMaterial({ color: hex }));

  const cityGroup = new THREE.Group();
  const bldgCount = 72;
  const bldgGeo = new THREE.BoxGeometry(1, 1, 1);

  for (let b = 0; b < bldgCount; b++) {
    const frac = b / bldgCount;
    const sp = samplePointAtDist(frac * totalLength);
    const side = b % 2 === 0 ? 1 : -1;
    const lateralDist = halfW + 18 + ((b * 13) % 45);

    const bldgX = sp.pos.x + sp.normal.x * (side * lateralDist);
    const bldgZ = sp.pos.z + sp.normal.z * (side * lateralDist);

    const width = 16 + ((b * 7) % 20);
    const depth = 16 + ((b * 11) % 20);
    const height = 35 + ((b * 19) % 95);

    const bldgMesh = new THREE.Mesh(bldgGeo, bldgMatPalette[b % bldgMatPalette.length]);
    bldgMesh.scale.set(width, height, depth);
    bldgMesh.position.set(bldgX, height / 2, bldgZ);
    cityGroup.add(bldgMesh);

    // Illuminated Rooftop Neon Trim
    const crownGeo = new THREE.BoxGeometry(width * 0.92, 1.2, depth * 0.92);
    const crown = new THREE.Mesh(crownGeo, crownMaterials[b % crownMaterials.length]);
    crown.position.set(bldgX, height + 0.6, bldgZ);
    cityGroup.add(crown);

    if (height > 60) {
      const spireGeo = new THREE.CylinderGeometry(0.2, 0.6, 14, 8);
      const spire = new THREE.Mesh(spireGeo, crownMaterials[b % crownMaterials.length]);
      spire.position.set(bldgX, height + 7, bldgZ);
      cityGroup.add(spire);
    }
  }

  // 9. Cyberpunk Holographic Billboards (Using cached textures)
  const bbTexList = getOrCreateBillboardTextures();
  const billboardDists = [
    totalLength * 0.08,
    totalLength * 0.22,
    totalLength * 0.38,
    totalLength * 0.55,
    totalLength * 0.72,
    totalLength * 0.88,
  ];

  const pylonGeo = new THREE.CylinderGeometry(0.35, 0.45, 12, 8);
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8 });
  const bbPlaneGeo = new THREE.PlaneGeometry(16, 8);

  billboardDists.forEach((bd, bIdx) => {
    const sp = samplePointAtDist(bd);
    const signSide = bIdx % 2 === 0 ? 1 : -1;
    const bbPos = sp.pos.clone().addScaledVector(sp.normal, signSide * (halfW + 14)).setY(12);

    const bbMat = new THREE.MeshBasicMaterial({ map: bbTexList[bIdx % bbTexList.length], side: THREE.DoubleSide });
    const bbMesh = new THREE.Mesh(bbPlaneGeo, bbMat);
    bbMesh.position.copy(bbPos);
    bbMesh.lookAt(sp.pos.x, 12, sp.pos.z);

    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(bbPos.x, 6, bbPos.z);
    cityGroup.add(bbMesh, pylon);
    solidCircles.push({ x: bbPos.x, z: bbPos.z, radius: 0.55 });
  });

  // 10. Streetlights & Ground Wet Light Pools along the curves
  const streetlightGeo = new THREE.CylinderGeometry(0.12, 0.16, 7, 8);
  const armGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8);
  armGeo.rotateZ(Math.PI / 3);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.3 });
  const lightHeadGeo = new THREE.SphereGeometry(0.35, 8, 8);
  const headMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const groundPoolGeo = new THREE.PlaneGeometry(9, 9);
  groundPoolGeo.rotateX(-Math.PI / 2);
  const groundPoolMat = new THREE.MeshBasicMaterial({
    map: getOrCreateGroundLightTexture(),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  for (let s = 0; s < 48; s++) {
    const u = s / 48;
    const sp = samplePointAtDist(u * totalLength);
    const side = s % 2 === 0 ? 1 : -1;
    const polePos = sp.pos.clone().addScaledVector(sp.normal, side * (halfW + 1.8));

    const pole = new THREE.Mesh(streetlightGeo, poleMat);
    pole.position.set(polePos.x, 3.5, polePos.z);

    const head = new THREE.Mesh(lightHeadGeo, headMat);
    head.position.set(polePos.x, 7.1, polePos.z);

    // Ground wet reflection pool beneath each light
    const pool = new THREE.Mesh(groundPoolGeo, groundPoolMat);
    const poolPos = sp.pos.clone().addScaledVector(sp.normal, side * (halfW - 2.5));
    pool.position.set(poolPos.x, 0.038, poolPos.z);

    cityGroup.add(pole, head, pool);
    solidCircles.push({ x: polePos.x, z: polePos.z, radius: 0.28 });
  }

  // 11. 40 Dynamic Knockable Trackside Cones along curbing edges (react to player + AI cars!)
  for (let c = 0; c < 40; c++) {
    const dist = 48 + (c / 40) * (totalLength - 70);
    const sp = samplePointAtDist(dist);
    const side = c % 2 === 0 ? 1 : -1;
    const cx = sp.pos.x + sp.normal.x * side * (halfW - 0.85);
    const cz = sp.pos.z + sp.normal.z * side * (halfW - 0.85);
    const coneMesh = createTrafficConeMesh();
    coneMesh.position.set(cx, 0.02, cz);
    rootGroup.add(coneMesh);
    cones.push({
      mesh: coneMesh,
      homeX: cx,
      homeZ: cz,
      x: cx,
      y: 0.02,
      z: cz,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      spinX: 0,
      spinZ: 0,
      knocked: false,
      respawnTimer: 0,
    });
  }

  rootGroup.add(cityGroup);

  // 12. Ground Plane beneath city
  const floorGeo = new THREE.PlaneGeometry(2400, 2400);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x02050e,
    roughness: 0.85,
    metalness: 0.2,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.05;
  rootGroup.add(floorMesh);

  function updateCones(
    dt: number,
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    aiAgents: ReadonlyArray<{ pos: THREE.Vector3; speed?: number }>,
    onKnock?: (byPlayer: boolean) => void
  ) {
    const hitRadius = 1.48;
    const hitRadiusSq = hitRadius * hitRadius;
    const pSpd = Math.hypot(playerVel.x, playerVel.z);

    for (let i = 0; i < cones.length; i++) {
      const cone = cones[i];
      if (!cone.knocked) {
        // Check Player impact
        const dxP = cone.x - playerPos.x;
        const dzP = cone.z - playerPos.z;
        const dSqP = dxP * dxP + dzP * dzP;
        if (dSqP < hitRadiusSq) {
          const dist = Math.sqrt(dSqP) || 0.1;
          const nx = dxP / dist;
          const nz = dzP / dist;
          const launch = Math.max(7.5, pSpd * 0.72);
          cone.knocked = true;
          cone.respawnTimer = 8.0;
          cone.vx = playerVel.x * 0.6 + nx * launch;
          cone.vz = playerVel.z * 0.6 + nz * launch;
          cone.vy = 5.4 + Math.min(4.8, pSpd * 0.14);
          cone.spinX = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 6);
          cone.spinZ = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 6);
          onKnock?.(true);
          continue;
        }
        // Check AI rivals impact
        for (let a = 0; a < aiAgents.length; a++) {
          const ap = aiAgents[a].pos;
          const dxA = cone.x - ap.x;
          const dzA = cone.z - ap.z;
          const dSqA = dxA * dxA + dzA * dzA;
          if (dSqA < hitRadiusSq) {
            const dist = Math.sqrt(dSqA) || 0.1;
            const aiSpd = aiAgents[a].speed || 26;
            cone.knocked = true;
            cone.respawnTimer = 8.0;
            cone.vx = (dxA / dist) * Math.max(8, aiSpd * 0.45);
            cone.vz = (dzA / dist) * Math.max(8, aiSpd * 0.45);
            cone.vy = 5.8 + Math.random() * 2.5;
            cone.spinX = (Math.random() > 0.5 ? 1 : -1) * 10;
            cone.spinZ = (Math.random() > 0.5 ? 1 : -1) * 10;
            onKnock?.(false);
            break;
          }
        }
      } else {
        cone.vy -= 22 * dt;
        cone.x += cone.vx * dt;
        cone.y += cone.vy * dt;
        cone.z += cone.vz * dt;
        cone.rotX += cone.spinX * dt;
        cone.rotZ += cone.spinZ * dt;
        const dampLin = Math.max(0, 1 - 2.4 * dt);
        cone.vx *= dampLin;
        cone.vz *= dampLin;
        if (cone.y <= 0.19) {
          cone.y = 0.19;
          if (cone.vy < -2.2) {
            cone.vy = -cone.vy * 0.32;
            cone.spinX *= 0.62;
            cone.spinZ *= 0.62;
          } else {
            cone.vy = 0;
            cone.vx *= Math.max(0, 1 - 4.2 * dt);
            cone.vz *= Math.max(0, 1 - 4.2 * dt);
            cone.spinX *= Math.max(0, 1 - 6.0 * dt);
            cone.spinZ *= Math.max(0, 1 - 6.0 * dt);
            // Smoothly settle horizontally flat (PI / 2 tilt along tumble direction) on asphalt
            const magRot = Math.hypot(cone.rotX, cone.rotZ);
            if (magRot > 0.08) {
              const targetX = (cone.rotX / magRot) * (Math.PI * 0.5);
              const targetZ = (cone.rotZ / magRot) * (Math.PI * 0.5);
              cone.rotX += (targetX - cone.rotX) * Math.min(1, dt * 8);
              cone.rotZ += (targetZ - cone.rotZ) * Math.min(1, dt * 8);
            } else {
              cone.rotX += (Math.PI * 0.5 - cone.rotX) * Math.min(1, dt * 8);
            }
          }
        }
        cone.mesh.position.set(cone.x, cone.y, cone.z);
        cone.mesh.rotation.set(cone.rotX, 0, cone.rotZ);

        // Reset upright ONLY once player is far away (>= 125m) from both cone and home spot
        const dPlayerCone = Math.hypot(playerPos.x - cone.x, playerPos.z - cone.z);
        const dPlayerHome = Math.hypot(playerPos.x - cone.homeX, playerPos.z - cone.homeZ);
        if (dPlayerCone >= 125 && dPlayerHome >= 125) {
          cone.knocked = false;
          cone.respawnTimer = 0;
          cone.x = cone.homeX;
          cone.y = 0.02;
          cone.z = cone.homeZ;
          cone.vx = 0;
          cone.vy = 0;
          cone.vz = 0;
          cone.rotX = 0;
          cone.rotZ = 0;
          cone.mesh.position.set(cone.homeX, 0.02, cone.homeZ);
          cone.mesh.rotation.set(0, 0, 0);
        }
      }
    }
  }

  function resetCones() {
    for (let i = 0; i < cones.length; i++) {
      const c = cones[i];
      c.knocked = false;
      c.respawnTimer = 0;
      c.x = c.homeX;
      c.y = 0.02;
      c.z = c.homeZ;
      c.vx = 0;
      c.vy = 0;
      c.vz = 0;
      c.rotX = 0;
      c.rotZ = 0;
      c.mesh.position.set(c.homeX, 0.02, c.homeZ);
      c.mesh.rotation.set(0, 0, 0);
    }
  }

  return {
    rootGroup,
    curve,
    totalLength,
    roadWidth,
    driftRings,
    samplePointAtDist,
    getClosestTrackProgress,
    checkWallCollision,
    updateCones,
    resetCones,
  };
}
