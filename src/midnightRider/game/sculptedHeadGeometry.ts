import * as THREE from 'three';

export type SculptedHeadVariant = 'hero_male' | 'npc_male' | 'npc_female';

const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

interface HeadSculptParams {
  segsU: number;
  segsV: number;
  rx: number;
  ry: number;
  rz: number;
  yOffset: number;
  zOffset: number;
  eyeX: number;
  eyeY: number;
  eyeSockRadiusX: number;
  eyeSockRadiusY: number;
  eyeSockDepth: number;
  browStrength: number;
  cheekProminence: number;
  hollowStrength: number;
  noseHeight: number;
  noseWidth: number;
  lipFullness: number;
  chinForward: number;
  chinDrop: number;
  chinWidthScale: number;
  gonionFlare: number;
  neckBlendRadius: number;
  neckCenterY: number;
  neckCenterZ: number;
  smoothPasses: number;
  smoothLambda: number;
  smoothMu: number;
}

const HEAD_VARIANT_PARAMS: Record<SculptedHeadVariant, HeadSculptParams> = {
  hero_male: {
    segsU: 84,
    segsV: 68,
    rx: 0.0755,
    ry: 0.104,
    rz: 0.095,
    yOffset: 0.008,
    zOffset: -0.004,
    eyeX: 0.0305,
    eyeY: 0.0175,
    eyeSockRadiusX: 0.0165,
    eyeSockRadiusY: 0.0115,
    eyeSockDepth: 0.0135,
    browStrength: 0.0056,
    cheekProminence: 0.0052,
    hollowStrength: 0.0038,
    noseHeight: 0.0225,
    noseWidth: 1.0,
    lipFullness: 1.0,
    chinForward: 0.0072,
    chinDrop: 0.0048,
    chinWidthScale: 1.0,
    gonionFlare: 0.0068,
    neckBlendRadius: 0.052,
    neckCenterY: -0.055,
    neckCenterZ: -0.014,
    smoothPasses: 2,
    smoothLambda: 0.26,
    smoothMu: -0.245,
  },
  npc_male: {
    segsU: 38,
    segsV: 30,
    rx: 0.092,
    ry: 0.111,
    rz: 0.102,
    yOffset: 0.007,
    zOffset: -0.002,
    eyeX: 0.034,
    eyeY: 0.018,
    eyeSockRadiusX: 0.0175,
    eyeSockRadiusY: 0.012,
    eyeSockDepth: 0.0125,
    browStrength: 0.0054,
    cheekProminence: 0.005,
    hollowStrength: 0.0034,
    noseHeight: 0.022,
    noseWidth: 1.08,
    lipFullness: 0.96,
    chinForward: 0.0068,
    chinDrop: 0.0045,
    chinWidthScale: 1.08,
    gonionFlare: 0.0064,
    neckBlendRadius: 0.054,
    neckCenterY: -0.068,
    neckCenterZ: -0.002,
    smoothPasses: 1,
    smoothLambda: 0.22,
    smoothMu: -0.205,
  },
  npc_female: {
    segsU: 38,
    segsV: 30,
    rx: 0.088,
    ry: 0.109,
    rz: 0.099,
    yOffset: 0.007,
    zOffset: -0.002,
    eyeX: 0.0335,
    eyeY: 0.018,
    eyeSockRadiusX: 0.0175,
    eyeSockRadiusY: 0.0125,
    eyeSockDepth: 0.0115,
    browStrength: 0.0026,
    cheekProminence: 0.0056,
    hollowStrength: 0.0024,
    noseHeight: 0.019,
    noseWidth: 0.88,
    lipFullness: 1.08,
    chinForward: 0.0042,
    chinDrop: 0.003,
    chinWidthScale: 0.86,
    gonionFlare: 0.0018,
    neckBlendRadius: 0.046,
    neckCenterY: -0.068,
    neckCenterZ: -0.002,
    smoothPasses: 1,
    smoothLambda: 0.22,
    smoothMu: -0.205,
  },
};

/**
 * Generates a single continuous, watertight, anatomically sculpted 3D human head BufferGeometry
 * with recessed orbital eye sockets, brow ridge, cheekbones, sub-malar hollows, straight nasal
 * bridge/wings, philtrum, tapered upper/lower lips, V-tapered jawline & chin, and clean neck root.
 * Zero discrete floating spheres or protruding cones.
 */
export function createSculptedHeadGeometry(variant: SculptedHeadVariant): THREE.BufferGeometry {
  const p = HEAD_VARIANT_PARAMS[variant];
  const { segsU, segsV } = p;
  const cols = segsU + 1;
  const rows = segsV + 1;
  const vertexCount = cols * rows;

  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  for (let r = 0; r < rows; r++) {
    const vFrac = r / segsV;
    const tSigned = vFrac * 2 - 1;
    // Cluster vertical resolution slightly across eyes/nose/mouth belt
    const theta = Math.PI * 0.5 * (1 + 0.68 * tSigned + 0.32 * tSigned * tSigned * tSigned);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const uvY = 1.0 - theta / Math.PI;

    for (let c = 0; c < cols; c++) {
      const uFrac = c / segsU;
      const sSigned = uFrac * 2 - 1;
      // Cluster horizontal resolution across front face (phi = 0 -> +Z)
      const phi = Math.PI * (0.58 * sSigned + 0.42 * sSigned * sSigned * sSigned);
      const uvX = 0.5 + phi / (Math.PI * 2);

      const dx = sinT * Math.sin(phi);
      const dy = cosT;
      const dz = sinT * Math.cos(phi);

      const idx = r * cols + c;
      uvs[idx * 2] = uvX;
      uvs[idx * 2 + 1] = uvY;

      // 1. Base Cranial Proportions + Natural Temple & Lower Jaw Taper
      let x = dx * p.rx;
      let y = dy * p.ry + p.yOffset;
      let z = dz * p.rz + p.zOffset;

      // Subtle flat temple plane (head is narrower at temples than round ball)
      const templeMask =
        smoothstep(-0.08, 0.14, dy) *
        smoothstep(0.68, 0.38, dy) *
        smoothstep(0.32, 0.72, Math.abs(dx)) *
        smoothstep(-0.15, 0.35, dz);
      x *= 1 - 0.085 * templeMask;

      // Subtle front forehead slope & cranial taper above eyes
      const foreheadMask =
        smoothstep(0.24, 0.48, dy) * smoothstep(0.88, 0.52, dy) * smoothstep(0.18, 0.62, dz);
      z -= 0.004 * foreheadMask;

      // Lower face V-taper (narrows toward chin/mouth without balloon cheeks)
      if (dy < 0.08) {
        const down01 = clamp((0.08 - dy) / 1.08, 0, 1);
        const front01 = smoothstep(-0.2, 0.65, dz);
        const narrowFactor = 1 - down01 * (0.22 + 0.24 * front01) * (2.0 - p.chinWidthScale);
        x *= clamp(narrowFactor, 0.48, 1.0);
      }

      const ax = Math.abs(x);
      const sx = x >= 0 ? 1 : -1;
      const frontWeight = smoothstep(0.015, 0.055, z);

      // 2. Gonion (Mandibular Jaw Angle) & Crisp Jawline Ridge
      const gonionMask =
        Math.exp(-Math.pow((ax - p.rx * 0.74) / 0.02, 2) - Math.pow((y + 0.05) / 0.02, 2) - Math.pow((z - 0.008) / 0.026, 2));
      x += sx * p.gonionFlare * gonionMask;
      y -= p.gonionFlare * 0.45 * gonionMask;

      // 3. Brow Ridge (Superciliary Arch + Glabella)
      const browCenterY = p.eyeY + 0.0185;
      const browArchY = browCenterY - Math.pow(ax / 0.048, 2) * 0.003;
      const browMask =
        Math.exp(-Math.pow((y - browArchY) / 0.0105, 2)) *
        smoothstep(0.056, 0.014, ax) *
        frontWeight;
      z += p.browStrength * browMask;

      // 4. Deep Recessed 3D Orbital Eye Sockets
      const orbDistSq =
        Math.pow((ax - p.eyeX) / p.eyeSockRadiusX, 2) +
        Math.pow((y - p.eyeY) / p.eyeSockRadiusY, 2);
      const orbitalMask = Math.exp(-orbDistSq) * smoothstep(0.035, 0.068, z);
      z -= p.eyeSockDepth * orbitalMask;

      // Subtle upper/lower periorbital rim support
      const lowerRimMask =
        Math.exp(-Math.pow((ax - p.eyeX) / 0.018, 2) - Math.pow((y - (p.eyeY - 0.0155)) / 0.0065, 2)) *
        smoothstep(0.04, 0.072, z);
      z += 0.0024 * lowerRimMask;

      // 5. Zygomatic Cheekbones & Lean Sub-Malar Hollow
      const cheekMask =
        Math.exp(-Math.pow((ax - p.rx * 0.62) / 0.02, 2) - Math.pow((y - 0.001) / 0.014, 2)) *
        smoothstep(0.02, 0.058, z);
      x += sx * p.cheekProminence * 0.78 * cheekMask;
      z += p.cheekProminence * cheekMask;

      const hollowMask =
        Math.exp(-Math.pow((ax - p.rx * 0.54) / 0.017, 2) - Math.pow((y + 0.031) / 0.016, 2)) *
        smoothstep(0.022, 0.055, z);
      x -= sx * p.hollowStrength * hollowMask;
      z -= p.hollowStrength * 0.85 * hollowMask;

      // 6. Sculpted Nasal Bridge, Tip, Wings (Alae) & Clean Underside
      if (z > 0.045) {
        // Subtle nasion depression between eyes
        const nasionMask =
          Math.exp(-Math.pow(ax / 0.0085, 2) - Math.pow((y - (p.eyeY + 0.006)) / 0.007, 2));
        z -= 0.0022 * nasionMask;

        // Straight dorsal nasal ridge from y=+0.022 down to tip y=-0.0135
        const tNose = clamp((0.023 - y) / 0.0365, 0, 1);
        const yCutTop = smoothstep(0.034, 0.016, y);
        const yCutBot = smoothstep(-0.0225, -0.0125, y);
        const ridgeWidth = (0.0064 + 0.0028 * tNose) * p.noseWidth;
        const ridgeProfile =
          Math.exp(-Math.pow(ax / ridgeWidth, 2)) * yCutTop * yCutBot * smoothstep(0.048, 0.076, z);
        const bridgeRamp = 0.26 + 0.74 * Math.pow(tNose, 0.88);
        z += p.noseHeight * bridgeRamp * ridgeProfile;

        // Rounded nasal tip & subtle columella support
        const tipMask =
          Math.exp(-Math.pow(ax / (0.0072 * p.noseWidth), 2) - Math.pow((y + 0.013) / 0.0065, 2)) *
          smoothstep(0.05, 0.08, z);
        z += p.noseHeight * 0.18 * tipMask;

        // Lateral nostril wings (alae)
        const wingX = 0.0108 * p.noseWidth;
        const wingMask =
          Math.exp(-Math.pow((ax - wingX) / 0.0058, 2) - Math.pow((y + 0.015) / 0.0052, 2)) *
          smoothstep(0.05, 0.076, z);
        z += p.noseHeight * 0.42 * wingMask;
        x += sx * 0.0024 * wingMask;

        // Subtle nostril underside shadow dimples
        const nostrilMask =
          Math.exp(-Math.pow((ax - 0.0056 * p.noseWidth) / 0.0032, 2) - Math.pow((y + 0.0195) / 0.003, 2)) *
          smoothstep(0.055, 0.08, z);
        z -= 0.0024 * nostrilMask;
      }

      // 7. Philtrum, Cupid's Bow Upper Lip, Mouth Crease & Lower Lip
      if (z > 0.038) {
        const philtrumEnv =
          smoothstep(-0.037, -0.028, y) * smoothstep(-0.018, -0.024, y) * smoothstep(0.045, 0.075, z);
        const philtrumGroove = Math.exp(-Math.pow(ax / 0.0036, 2)) * philtrumEnv;
        const philtrumPillar = Math.exp(-Math.pow((ax - 0.0048) / 0.0028, 2)) * philtrumEnv;
        z += (-0.0014 * philtrumGroove + 0.0011 * philtrumPillar);

        // Mouth width taper (pinches cleanly to zero at mouth corners)
        const mouthSpanMask =
          Math.exp(-Math.pow(ax / 0.0165, 2)) *
          smoothstep(0.0245, 0.013, ax) *
          smoothstep(0.04, 0.074, z);

        // Cupid's bow slight upward lift at +/-5mm
        const bowCurve = 0.0011 * Math.exp(-Math.pow((ax - 0.0055) / 0.0045, 2));
        const upperLipY = -0.0362 + bowCurve;
        const upperLipMask = Math.exp(-Math.pow((y - upperLipY) / 0.0041, 2)) * mouthSpanMask;
        z += 0.0048 * p.lipFullness * upperLipMask;

        // Crisp mouth parting line (stomion)
        const mouthCreaseMask =
          Math.exp(-Math.pow((y + 0.0414) / 0.0022, 2)) *
          Math.exp(-Math.pow(ax / 0.018, 2)) *
          smoothstep(0.025, 0.014, ax) *
          smoothstep(0.04, 0.074, z);
        z -= 0.0038 * mouthCreaseMask;

        // Lower lip pillow (slightly narrower horizontally)
        const lowerSpanMask =
          Math.exp(-Math.pow(ax / 0.0138, 2)) *
          smoothstep(0.021, 0.011, ax) *
          smoothstep(0.04, 0.074, z);
        const lowerLipMask = Math.exp(-Math.pow((y + 0.0468) / 0.0045, 2)) * lowerSpanMask;
        z += 0.0047 * p.lipFullness * lowerLipMask;

        // Mentolabial fold hollow above chin
        const mentolabialMask =
          Math.exp(-Math.pow(ax / 0.022, 2) - Math.pow((y + 0.0585) / 0.0068, 2)) *
          smoothstep(0.035, 0.07, z);
        z -= 0.0036 * mentolabialMask;
      }

      // 8. Defined Athletic Chin (Mental Protuberance)
      const chinFlat = Math.exp(-Math.pow(ax / (0.019 * p.chinWidthScale), 2.4));
      const chinMask =
        chinFlat *
        Math.exp(-Math.pow((y + 0.079) / 0.0135, 2)) *
        smoothstep(0.026, 0.068, z);
      z += p.chinForward * chinMask;
      y -= p.chinDrop * chinMask;

      // 9. Clean Sub-Jaw / Neck Underside Blend (creates crisp jawline silhouette!)
      // Mandibular edge drops slightly backward from chin (z~0.075, y~-0.088) toward gonion (z~0.005, y~-0.052)
      const jawEdgeZ = 0.072 - ax * 1.12;
      const jawEdgeY = -0.086 + ax * 0.56;
      const behindJaw01 = smoothstep(jawEdgeZ + 0.01, jawEdgeZ - 0.024, z);
      const belowJaw01 = smoothstep(jawEdgeY + 0.008, jawEdgeY - 0.024, y);
      const lowerBack01 = smoothstep(-0.025, -0.068, y) * smoothstep(0.032, -0.03, z);
      const neckPull = clamp(Math.max(behindJaw01 * belowJaw01, lowerBack01 * 0.92), 0, 1);

      if (neckPull > 0.001) {
        const dxN = x;
        const dzN = z - p.neckCenterZ;
        const horizLen = Math.hypot(dxN, dzN);
        const targetR = p.neckBlendRadius;
        const targetX = horizLen > 0.0001 ? (dxN / horizLen) * targetR : 0;
        const targetZ =
          horizLen > 0.0001 ? p.neckCenterZ + (dzN / horizLen) * targetR : p.neckCenterZ;
        const targetY = Math.min(y, p.neckCenterY - 0.006);
        x = THREE.MathUtils.lerp(x, targetX, neckPull * 0.86);
        z = THREE.MathUtils.lerp(z, targetZ, neckPull * 0.86);
        y = THREE.MathUtils.lerp(y, targetY, neckPull * 0.42);
      }

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
    }
  }

  // Build indexed triangles
  const indices: number[] = [];
  for (let r = 0; r < segsV; r++) {
    for (let c = 0; c < segsU; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      if (r > 0) {
        indices.push(a, d, b);
      }
      if (r < segsV - 1) {
        indices.push(b, d, e);
      }
    }
  }

  // Volume-preserving Taubin smoothing (eliminates any subtle faceting while keeping crisp nose/lips/jawline)
  const scratch = new Float32Array(positions.length);
  const laplaceStep = (src: Float32Array, dst: Float32Array, weight: number) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const o = idx * 3;
        if (r === 0 || r === segsV) {
          dst[o] = src[o];
          dst[o + 1] = src[o + 1];
          dst[o + 2] = src[o + 2];
          continue;
        }
        const cLeft = c === 0 ? segsU - 1 : c - 1;
        const cRight = c === segsU ? 1 : c + 1;
        const nUp = (r - 1) * cols + c;
        const nDn = (r + 1) * cols + c;
        const nL = r * cols + cLeft;
        const nR = r * cols + cRight;

        const avgX = 0.25 * (src[nUp * 3] + src[nDn * 3] + src[nL * 3] + src[nR * 3]);
        const avgY = 0.25 * (src[nUp * 3 + 1] + src[nDn * 3 + 1] + src[nL * 3 + 1] + src[nR * 3 + 1]);
        const avgZ = 0.25 * (src[nUp * 3 + 2] + src[nDn * 3 + 2] + src[nL * 3 + 2] + src[nR * 3 + 2]);

        dst[o] = src[o] + weight * (avgX - src[o]);
        dst[o + 1] = src[o + 1] + weight * (avgY - src[o + 1]);
        dst[o + 2] = src[o + 2] + weight * (avgZ - src[o + 2]);
      }
    }
  };

  for (let pass = 0; pass < p.smoothPasses; pass++) {
    laplaceStep(positions, scratch, p.smoothLambda);
    laplaceStep(scratch, positions, p.smoothMu);
  }

  // Enforce exact seam closure on col=0 and col=segsU
  for (let r = 0; r < rows; r++) {
    const a = (r * cols) * 3;
    const b = (r * cols + segsU) * 3;
    const mx = 0.5 * (positions[a] + positions[b]);
    const my = 0.5 * (positions[a + 1] + positions[b + 1]);
    const mz = 0.5 * (positions[a + 2] + positions[b + 2]);
    positions[a] = mx;
    positions[a + 1] = my;
    positions[a + 2] = mz;
    positions[b] = mx;
    positions[b + 1] = my;
    positions[b + 2] = mz;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld shading normals along back seam (col = 0 & col = segsU) so zero lighting crease occurs
  const normAttr = geo.attributes.normal;
  for (let r = 0; r < rows; r++) {
    const i0 = r * cols;
    const i1 = r * cols + segsU;
    let nx = normAttr.getX(i0) + normAttr.getX(i1);
    let ny = normAttr.getY(i0) + normAttr.getY(i1);
    let nz = normAttr.getZ(i0) + normAttr.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    normAttr.setXYZ(i0, nx, ny, nz);
    normAttr.setXYZ(i1, nx, ny, nz);
  }
  normAttr.needsUpdate = true;

  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
