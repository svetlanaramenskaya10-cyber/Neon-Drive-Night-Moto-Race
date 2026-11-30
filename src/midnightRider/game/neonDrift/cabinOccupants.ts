import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _pos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

interface ColoredPart {
  geo: THREE.BufferGeometry;
  hex: number;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

// Reusable base unit primitives (disposed never — tiny static templates)
const UNIT_SPHERE = new THREE.SphereGeometry(1, 14, 12);
const UNIT_SPHERE_LO = new THREE.SphereGeometry(1, 10, 8);
const UNIT_CAPSULE = new THREE.CapsuleGeometry(1, 1, 5, 10);
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const UNIT_TORUS = new THREE.TorusGeometry(1, 0.22, 8, 16);

const SKIN_TONES = [0xf2c6ac, 0xe8b496, 0xdba17c, 0xc6865c, 0x8d583b];
const HAIR_TONES = [0x141418, 0x291d14, 0x4a2f1d, 0x7c4a27, 0xd4a359, 0x3b2316];
const CIVILIAN_JACKETS = [
  0x1e293b,
  0x991b1b,
  0x0369a1,
  0x0f766e,
  0xb45309,
  0x4338ca,
  0x374151,
  0xbe123c,
  0x15803d,
  0xd6d3d1,
];
const SHIRT_ACCENTS = [0xf8fafc, 0xe2e8f0, 0xfef08a, 0xbae6fd, 0xfecdd3, 0x111827];
const PANTS_TONES = [0x0f172a, 0x1e293b, 0x1e3a5f, 0x27272a, 0x3f3f46];

let sharedOccupantMat: THREE.MeshStandardMaterial | null = null;
const crewGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Single globally shared vertex-color PBR material for all vehicle occupants.
 * Injects soft interior dashboard/dome ambient bounce (`diffuseColor.rgb * 0.36`)
 * so faces, hairstyles, uniforms, and jackets read vividly through glass day & night
 * with ZERO extra PointLights!
 */
export function getSharedCabinOccupantMaterial(): THREE.MeshStandardMaterial {
  if (sharedOccupantMat) return sharedOccupantMat;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.06,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.38;'
    );
  };
  mat.customProgramCacheKey = () => 'cabin_occupant_vcol_bounce_v1';
  mat.userData.shared = true;
  sharedOccupantMat = mat;
  return mat;
}

function bakeCrewParts(parts: ColoredPart[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (g.hasAttribute('uv')) g.deleteAttribute('uv');
    if (g.hasAttribute('uv1')) g.deleteAttribute('uv1');
    if (g.hasAttribute('tangent')) g.deleteAttribute('tangent');

    const px = p.pos ? p.pos[0] : 0;
    const py = p.pos ? p.pos[1] : 0;
    const pz = p.pos ? p.pos[2] : 0;
    const rx = p.rot ? p.rot[0] : 0;
    const ry = p.rot ? p.rot[1] : 0;
    const rz = p.rot ? p.rot[2] : 0;
    const sx = p.scale ? p.scale[0] : 1;
    const sy = p.scale ? p.scale[1] : 1;
    const sz = p.scale ? p.scale[2] : 1;

    _pos.set(px, py, pz);
    _euler.set(rx, ry, rz);
    _quat.setFromEuler(_euler);
    _scale.set(sx, sy, sz);
    _mat4.compose(_pos, _quat, _scale);
    g.applyMatrix4(_mat4);
    g.computeVertexNormals();

    _color.setHex(p.hex);
    const vCount = g.getAttribute('position').count;
    const cols = new Float32Array(vCount * 3);
    const r = _color.r;
    const gr = _color.g;
    const b = _color.b;
    for (let v = 0; v < vCount; v++) {
      const o = v * 3;
      cols[o] = r;
      cols[o + 1] = gr;
      cols[o + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    prepared.push(g);
  }

  const merged = mergeGeometries(prepared, false);
  for (let i = 0; i < prepared.length; i++) {
    prepared[i].dispose();
  }
  const out = merged ?? new THREE.BufferGeometry();
  out.computeBoundingSphere();
  out.userData.shared = true;
  return out;
}

export type OccupantRole =
  | 'civilian'
  | 'racer'
  | 'police'
  | 'paramedic'
  | 'firefighter'
  | 'bus_driver'
  | 'youth';

interface SeatedPersonSpec {
  seatX: number;
  headY: number;
  seatZ: number;
  scale?: number;
  seed: number;
  role: OccupantRole;
  isDriver?: boolean;
  wheelX?: number;
  wheelY?: number;
  wheelZ?: number;
  hasPhone?: boolean;
}

/**
 * Appends a full sculpted, organic human seated occupant (head, face, eyes, brows, nose, ears,
 * varied hair/hats/helmets, neck, collar, sculpted chest/shoulders, seated thighs, and arms/hands)
 * facing +Z forward in vehicle local space.
 */
function appendSeatedHuman(out: ColoredPart[], spec: SeatedPersonSpec): void {
  const s = spec.scale ?? 1.0;
  const h = Math.abs(spec.seed | 0);
  const isFemale =
    spec.role === 'civilian' || spec.role === 'youth' || spec.role === 'paramedic'
      ? h % 2 === 1
      : false;

  const skinHex = SKIN_TONES[h % SKIN_TONES.length];
  const hairHex = HAIR_TONES[(h * 3 + 1) % HAIR_TONES.length];
  const pantsHex = PANTS_TONES[(h * 5) % PANTS_TONES.length];

  let jacketHex = CIVILIAN_JACKETS[(h * 7 + 2) % CIVILIAN_JACKETS.length];
  let shirtHex = SHIRT_ACCENTS[(h * 3 + 2) % SHIRT_ACCENTS.length];

  if (spec.role === 'police') {
    jacketHex = 0x0f1f3a;
    shirtHex = 0xf8fafc;
  } else if (spec.role === 'paramedic') {
    jacketHex = h % 2 === 0 ? 0x0284c7 : 0xdc2626;
    shirtHex = 0xf8fafc;
  } else if (spec.role === 'firefighter') {
    jacketHex = 0x1c2230;
    shirtHex = 0xfacc15;
  } else if (spec.role === 'bus_driver') {
    jacketHex = 0x1e3a5f;
    shirtHex = 0xbae6fd;
  } else if (spec.role === 'racer') {
    jacketHex = h % 2 === 0 ? 0x182032 : 0xb91c1c;
    shirtHex = 0xf8fafc;
  }

  const cx = spec.seatX;
  const headY = spec.headY;
  const headZ = spec.seatZ;
  const torsoY = headY - 0.225 * s;
  const torsoZ = headZ + 0.015 * s;
  const hipY = torsoY - 0.165 * s;
  const hipZ = torsoZ + 0.04 * s;

  // 1. Seated Pelvis & Twin Muscular Thighs resting forward (+Z) on the seat cushion
  out.push({
    geo: UNIT_SPHERE_LO,
    hex: pantsHex,
    pos: [cx, hipY, hipZ],
    scale: [0.148 * s, 0.088 * s, 0.125 * s],
  });
  for (const legSide of [-1, 1]) {
    out.push({
      geo: UNIT_CAPSULE,
      hex: pantsHex,
      pos: [cx + legSide * 0.082 * s, hipY + 0.012 * s, hipZ + 0.145 * s],
      rot: [Math.PI * 0.46, legSide * 0.05, 0],
      scale: [0.056 * s, 0.18 * s, 0.058 * s],
    });
  }

  // 2. Organic Tapered Waist, Ribcage/Chest & Deltoid Shoulders
  const chestW = (isFemale ? 0.148 : 0.172) * s;
  out.push({
    geo: UNIT_CYL,
    hex: jacketHex,
    pos: [cx, torsoY - 0.03 * s, torsoZ + 0.01 * s],
    rot: [-0.14, 0, 0],
    scale: [chestW * 0.88, 0.24 * s, 0.108 * s],
  });
  out.push({
    geo: UNIT_SPHERE,
    hex: jacketHex,
    pos: [cx, torsoY + 0.025 * s, torsoZ],
    rot: [-0.14, 0, 0],
    scale: [chestW, 0.145 * s, 0.112 * s],
  });
  if (isFemale) {
    // Subtle feminine bust contour so female drivers/passengers read naturally
    for (const bSide of [-1, 1]) {
      out.push({
        geo: UNIT_SPHERE_LO,
        hex: jacketHex,
        pos: [cx + bSide * 0.052 * s, torsoY + 0.028 * s, torsoZ + 0.088 * s],
        scale: [0.052 * s, 0.048 * s, 0.046 * s],
      });
    }
  }

  // Collar / Shirt V-Neck / Uniform Trim
  out.push({
    geo: UNIT_SPHERE_LO,
    hex: shirtHex,
    pos: [cx, torsoY + 0.082 * s, torsoZ + 0.068 * s],
    rot: [-0.2, 0, 0],
    scale: [0.064 * s, 0.058 * s, 0.052 * s],
  });
  out.push({
    geo: UNIT_TORUS,
    hex: jacketHex,
    pos: [cx, torsoY + 0.118 * s, torsoZ + 0.012 * s],
    rot: [Math.PI * 0.5 - 0.12, 0, 0],
    scale: [0.066 * s, 0.066 * s, 0.055 * s],
  });

  // Special Uniform Chest Details (Police Badge / Paramedic & Firefighter Reflective Stripes / Bus Tie)
  if (spec.role === 'police') {
    // Gold/silver police shield badge & shoulder epaulets
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: 0xfacc15,
      pos: [cx + 0.062 * s, torsoY + 0.058 * s, torsoZ + 0.104 * s],
      scale: [0.018 * s, 0.022 * s, 0.008 * s],
    });
    for (const epSide of [-1, 1]) {
      out.push({
        geo: UNIT_CAPSULE,
        hex: 0x38bdf8,
        pos: [cx + epSide * 0.135 * s, torsoY + 0.112 * s, torsoZ + 0.005 * s],
        rot: [0, 0, Math.PI * 0.5],
        scale: [0.012 * s, 0.05 * s, 0.016 * s],
      });
    }
  } else if (spec.role === 'paramedic' || spec.role === 'firefighter') {
    // High-visibility lime/silver reflective safety band across chest
    out.push({
      geo: UNIT_CYL,
      hex: spec.role === 'firefighter' ? 0xd9f99d : 0xe2e8f0,
      pos: [cx, torsoY + 0.015 * s, torsoZ + 0.012 * s],
      rot: [-0.14, 0, 0],
      scale: [chestW * 0.99, 0.036 * s, 0.116 * s],
    });
  } else if (spec.role === 'bus_driver') {
    // Dark transit necktie over light-blue collared shirt
    out.push({
      geo: UNIT_CAPSULE,
      hex: 0x0f172a,
      pos: [cx, torsoY + 0.035 * s, torsoZ + 0.106 * s],
      rot: [-0.16, 0, 0],
      scale: [0.014 * s, 0.085 * s, 0.008 * s],
    });
  }

  // 3. Neck & Sculpted Human Head + Facial Features (+Z facing)
  out.push({
    geo: UNIT_CYL,
    hex: skinHex,
    pos: [cx, headY - 0.088 * s, headZ + 0.005 * s],
    scale: [0.044 * s, 0.095 * s, 0.046 * s],
  });

  // Cranium & sculpted jawline
  out.push({
    geo: UNIT_SPHERE,
    hex: skinHex,
    pos: [cx, headY, headZ],
    scale: [0.088 * s, 0.104 * s, 0.096 * s],
  });
  out.push({
    geo: UNIT_SPHERE_LO,
    hex: skinHex,
    pos: [cx, headY - 0.048 * s, headZ + 0.026 * s],
    scale: [0.064 * s, 0.056 * s, 0.068 * s],
  });

  // Bilateral Ears
  for (const earSide of [-1, 1]) {
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: skinHex,
      pos: [cx + earSide * 0.088 * s, headY - 0.006 * s, headZ - 0.004 * s],
      scale: [0.014 * s, 0.026 * s, 0.018 * s],
    });
  }

  // Sculpted Nose Bridge & Tip
  out.push({
    geo: UNIT_CAPSULE,
    hex: skinHex,
    pos: [cx, headY - 0.006 * s, headZ + 0.095 * s],
    rot: [-0.28, 0, 0],
    scale: [0.011 * s, 0.024 * s, 0.014 * s],
  });

  // Mouth / Subtle Lip Line
  out.push({
    geo: UNIT_CAPSULE,
    hex: isFemale ? 0xb94a58 : 0x9c5a49,
    pos: [cx, headY - 0.042 * s, headZ + 0.086 * s],
    rot: [0, 0, Math.PI * 0.5],
    scale: [0.006 * s, 0.024 * s, 0.006 * s],
  });

  const wearsSunglasses =
    (spec.role === 'civilian' || spec.role === 'racer') && h % 5 === 0;

  if (wearsSunglasses) {
    // Sleek dark wrap-around sunglasses
    for (const eyeSide of [-1, 1]) {
      out.push({
        geo: UNIT_SPHERE_LO,
        hex: 0x090d16,
        pos: [cx + eyeSide * 0.033 * s, headY + 0.012 * s, headZ + 0.089 * s],
        rot: [0, eyeSide * 0.18, 0],
        scale: [0.026 * s, 0.017 * s, 0.01 * s],
      });
    }
    out.push({
      geo: UNIT_CAPSULE,
      hex: 0x1e293b,
      pos: [cx, headY + 0.016 * s, headZ + 0.094 * s],
      rot: [0, 0, Math.PI * 0.5],
      scale: [0.004 * s, 0.028 * s, 0.004 * s],
    });
  } else {
    // Expressive Human Eyes & Eyebrows
    for (const eyeSide of [-1, 1]) {
      const ex = cx + eyeSide * 0.032 * s;
      out.push({
        geo: UNIT_SPHERE_LO,
        hex: 0xf8fafc,
        pos: [ex, headY + 0.012 * s, headZ + 0.087 * s],
        scale: [0.014 * s, 0.009 * s, 0.007 * s],
      });
      out.push({
        geo: UNIT_SPHERE_LO,
        hex: 0x111827,
        pos: [ex, headY + 0.012 * s, headZ + 0.092 * s],
        scale: [0.0075 * s, 0.0075 * s, 0.005 * s],
      });
      out.push({
        geo: UNIT_CAPSULE,
        hex: hairHex,
        pos: [ex, headY + 0.028 * s, headZ + 0.088 * s],
        rot: [0, eyeSide * 0.16, Math.PI * 0.5 - eyeSide * 0.08],
        scale: [0.0045 * s, 0.02 * s, 0.0045 * s],
      });
    }
  }

  // 4. Role-Specific Headwear & Diverse Sculpted Hairstyles
  if (spec.role === 'police' || spec.role === 'bus_driver') {
    const capCrownHex = spec.role === 'police' ? 0x0f1f3a : 0x1e3a5f;
    // Short side hair under cap
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: hairHex,
      pos: [cx, headY + 0.012 * s, headZ - 0.012 * s],
      scale: [0.091 * s, 0.088 * s, 0.094 * s],
    });
    // Peaked Officer / Captain Cap (Фуражка)
    out.push({
      geo: UNIT_CYL,
      hex: capCrownHex,
      pos: [cx, headY + 0.072 * s, headZ - 0.004 * s],
      rot: [-0.08, 0, 0],
      scale: [0.092 * s, 0.036 * s, 0.098 * s],
    });
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: spec.role === 'police' ? 0xf8fafc : capCrownHex,
      pos: [cx, headY + 0.095 * s, headZ - 0.006 * s],
      rot: [-0.1, 0, 0],
      scale: [0.106 * s, 0.024 * s, 0.112 * s],
    });
    // Glossy black front cap visor & gold badge cockade
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: 0x090d16,
      pos: [cx, headY + 0.056 * s, headZ + 0.086 * s],
      rot: [0.22, 0, 0],
      scale: [0.076 * s, 0.01 * s, 0.048 * s],
    });
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: 0xfacc15,
      pos: [cx, headY + 0.078 * s, headZ + 0.092 * s],
      scale: [0.014 * s, 0.016 * s, 0.008 * s],
    });
  } else if (spec.role === 'firefighter') {
    // Yellow/Red Rosenbauer Firefighter Rescue Helmet + Crest + Rear Neck Curtain
    const helmHex = h % 2 === 0 ? 0xfacc15 : 0xef4444;
    out.push({
      geo: UNIT_SPHERE,
      hex: helmHex,
      pos: [cx, headY + 0.028 * s, headZ - 0.006 * s],
      scale: [0.104 * s, 0.102 * s, 0.116 * s],
    });
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: helmHex,
      pos: [cx, headY + 0.042 * s, headZ + 0.058 * s],
      rot: [0.18, 0, 0],
      scale: [0.092 * s, 0.016 * s, 0.08 * s],
    });
    out.push({
      geo: UNIT_CAPSULE,
      hex: 0xfef08a,
      pos: [cx, headY + 0.112 * s, headZ - 0.01 * s],
      rot: [Math.PI * 0.5, 0, 0],
      scale: [0.016 * s, 0.09 * s, 0.02 * s],
    });
    out.push({
      geo: UNIT_CYL,
      hex: 0x0f172a,
      pos: [cx, headY - 0.035 * s, headZ - 0.055 * s],
      scale: [0.092 * s, 0.085 * s, 0.06 * s],
    });
  } else if (isFemale) {
    // Women's Sculpted Hairstyles: Long Flowing Shoulder Locks vs Sleek Bob / High Ponytail
    out.push({
      geo: UNIT_SPHERE,
      hex: hairHex,
      pos: [cx, headY + 0.022 * s, headZ - 0.012 * s],
      scale: [0.096 * s, 0.098 * s, 0.102 * s],
    });
    if (h % 4 === 1) {
      // Long flowing locks framing both sides of face & shoulders
      for (const hSide of [-1, 1]) {
        out.push({
          geo: UNIT_CAPSULE,
          hex: hairHex,
          pos: [cx + hSide * 0.078 * s, headY - 0.058 * s, headZ - 0.008 * s],
          rot: [0.08, 0, -hSide * 0.12],
          scale: [0.032 * s, 0.13 * s, 0.042 * s],
        });
      }
      out.push({
        geo: UNIT_SPHERE_LO,
        hex: hairHex,
        pos: [cx, headY - 0.052 * s, headZ - 0.068 * s],
        scale: [0.088 * s, 0.11 * s, 0.045 * s],
      });
    } else {
      // High Ponytail / Bun + side swept bangs
      out.push({
        geo: UNIT_SPHERE_LO,
        hex: hairHex,
        pos: [cx, headY + 0.058 * s, headZ - 0.098 * s],
        scale: [0.046 * s, 0.048 * s, 0.048 * s],
      });
      out.push({
        geo: UNIT_CAPSULE,
        hex: hairHex,
        pos: [cx, headY - 0.01 * s, headZ - 0.112 * s],
        rot: [-0.35, 0, 0],
        scale: [0.028 * s, 0.085 * s, 0.028 * s],
      });
    }
  } else if (h % 6 === 2) {
    // Street Baseball Cap + short fade
    const capHex = CIVILIAN_JACKETS[(h * 5 + 1) % CIVILIAN_JACKETS.length];
    out.push({
      geo: UNIT_SPHERE,
      hex: capHex,
      pos: [cx, headY + 0.032 * s, headZ - 0.004 * s],
      scale: [0.093 * s, 0.082 * s, 0.1 * s],
    });
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: capHex,
      pos: [cx, headY + 0.045 * s, headZ + 0.088 * s],
      rot: [0.16, 0, 0],
      scale: [0.072 * s, 0.01 * s, 0.055 * s],
    });
  } else {
    // Men's Sculpted Hair: Textured Pompadour / Side-Part / Curly Top
    out.push({
      geo: UNIT_SPHERE,
      hex: hairHex,
      pos: [cx, headY + 0.026 * s, headZ - 0.012 * s],
      scale: [0.093 * s, 0.092 * s, 0.098 * s],
    });
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: hairHex,
      pos: [cx + (h % 2 === 0 ? 0.014 : -0.014) * s, headY + 0.082 * s, headZ + 0.032 * s],
      rot: [-0.22, 0, 0],
      scale: [0.068 * s, 0.034 * s, 0.062 * s],
    });
  }

  // 5. Sculpted Arms, Elbows & Hands (Gripping Steering Wheel for Drivers; Relaxed on Lap / Phone for Passengers)
  const shoulderY = torsoY + 0.092 * s;
  const shoulderZ = torsoZ + 0.005 * s;
  const handHex = spec.role === 'racer' ? 0x111827 : skinHex;

  for (const armSide of [-1, 1]) {
    const sx = cx + armSide * (chestW + 0.012 * s);
    out.push({
      geo: UNIT_SPHERE_LO,
      hex: jacketHex,
      pos: [sx, shoulderY, shoulderZ],
      scale: [0.044 * s, 0.046 * s, 0.044 * s],
    });

    if (
      spec.isDriver &&
      typeof spec.wheelX === 'number' &&
      typeof spec.wheelY === 'number' &&
      typeof spec.wheelZ === 'number'
    ) {
      // Target 9-and-3 steering wheel rim grip coordinates
      const gx = spec.wheelX + armSide * 0.128 * s;
      const gy = spec.wheelY + 0.015 * s;
      const gz = spec.wheelZ - 0.018 * s;

      // Natural slightly dropped elbow midpoint
      const ex = (sx + gx) * 0.5 + armSide * 0.028 * s;
      const ey = Math.min(shoulderY, gy) - 0.065 * s;
      const ez = (shoulderZ + gz) * 0.5 - 0.02 * s;

      appendSegmentCapsule(out, sx, shoulderY, shoulderZ, ex, ey, ez, 0.034 * s, jacketHex);
      appendSegmentCapsule(out, ex, ey, ez, gx, gy, gz, 0.028 * s, jacketHex);

      // Sculpted Hand gripping wheel rim
      out.push({
        geo: UNIT_SPHERE_LO,
        hex: handHex,
        pos: [gx, gy, gz],
        scale: [0.026 * s, 0.024 * s, 0.03 * s],
      });
    } else {
      // Passenger relaxed arm: upper arm down to elbow, forearm forward onto lap (or holding glowing phone)
      const holdingPhone = Boolean(spec.hasPhone) && armSide === 1;
      const ex = sx + armSide * 0.018 * s;
      const ey = torsoY - 0.045 * s;
      const ez = torsoZ + 0.035 * s;

      const gx = cx + armSide * (holdingPhone ? 0.045 : 0.095) * s;
      const gy = holdingPhone ? torsoY + 0.015 * s : hipY + 0.058 * s;
      const gz = holdingPhone ? torsoZ + 0.195 * s : hipZ + 0.175 * s;

      appendSegmentCapsule(out, sx, shoulderY, shoulderZ, ex, ey, ez, 0.033 * s, jacketHex);
      appendSegmentCapsule(out, ex, ey, ez, gx, gy, gz, 0.027 * s, jacketHex);

      out.push({
        geo: UNIT_SPHERE_LO,
        hex: handHex,
        pos: [gx, gy, gz],
        scale: [0.024 * s, 0.02 * s, 0.028 * s],
      });

      if (holdingPhone) {
        out.push({
          geo: UNIT_SPHERE_LO,
          hex: 0xbae6fd,
          pos: [gx - 0.012 * s, gy + 0.018 * s, gz + 0.012 * s],
          rot: [-0.45, -0.2, 0],
          scale: [0.022 * s, 0.038 * s, 0.005 * s],
        });
      }
    }
  }
}

const _segDir = new THREE.Vector3();
const _segUp = new THREE.Vector3(0, 1, 0);
const _segQuat = new THREE.Quaternion();
const _segEuler = new THREE.Euler();

function appendSegmentCapsule(
  out: ColoredPart[],
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  radius: number,
  hex: number
): void {
  _segDir.set(x1 - x0, y1 - y0, z1 - z0);
  const dist = _segDir.length();
  if (dist < 0.005) return;
  _segDir.divideScalar(dist);
  _segQuat.setFromUnitVectors(_segUp, _segDir);
  _segEuler.setFromQuaternion(_segQuat);
  out.push({
    geo: UNIT_CYL,
    hex,
    pos: [(x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5],
    rot: [_segEuler.x, _segEuler.y, _segEuler.z],
    scale: [radius, dist, radius],
  });
  out.push({
    geo: UNIT_SPHERE_LO,
    hex,
    pos: [x1, y1, z1],
    scale: [radius * 0.96, radius * 0.96, radius * 0.96],
  });
}

/**
 * Cached single-draw-call sculpted crew for Cars, Coupes, Hypercars, Sedans, Taxis, Police & SUVs.
 */
export function getCachedCarCabinCrewGeo(params: {
  profileKey: string;
  isPolice: boolean;
  isTaxi: boolean;
  isTrackRacer: boolean;
  hasRearBench: boolean;
  seatX: number;
  frontHeadY: number;
  frontSeatZ: number;
  wheelX: number;
  wheelY: number;
  wheelZ: number;
  rearHeadY?: number;
  rearSeatZ?: number;
  variantSeed: number;
}): THREE.BufferGeometry {
  const vBucket = Math.abs(params.variantSeed) % 8;
  const roleTag = params.isPolice
    ? 'pol'
    : params.isTaxi
    ? 'taxi'
    : params.isTrackRacer
    ? 'race'
    : 'civ';
  const cacheKey = `car_crew_${params.profileKey}_${roleTag}_${params.hasRearBench ? 1 : 0}_${vBucket}`;
  const hit = crewGeoCache.get(cacheKey);
  if (hit) return hit;

  const parts: ColoredPart[] = [];
  const driverRole: OccupantRole = params.isPolice
    ? 'police'
    : params.isTrackRacer
    ? 'racer'
    : 'civilian';

  // 1. Always place Sculpted Driver in Left Seat gripping Steering Wheel
  appendSeatedHuman(parts, {
    seatX: -Math.abs(params.seatX),
    headY: params.frontHeadY,
    seatZ: params.frontSeatZ,
    seed: vBucket * 13 + 3,
    role: driverRole,
    isDriver: true,
    wheelX: params.wheelX,
    wheelY: params.wheelY,
    wheelZ: params.wheelZ,
  });

  // 2. Front Right Passenger (100% on Police, 85% on Civilians/Supercar/SUVs, 50% on Taxi)
  const hasFrontPassenger = params.isPolice
    ? true
    : params.isTaxi
    ? vBucket % 2 === 0
    : vBucket % 6 !== 5;

  if (hasFrontPassenger) {
    appendSeatedHuman(parts, {
      seatX: Math.abs(params.seatX),
      headY: params.frontHeadY - 0.012,
      seatZ: params.frontSeatZ - 0.01,
      seed: vBucket * 17 + 8,
      role: params.isPolice ? 'police' : params.isTrackRacer ? 'racer' : 'civilian',
      hasPhone: !params.isPolice && !params.isTrackRacer && vBucket % 3 === 1,
    });
  }

  // 3. Rear-Row Passengers in Taxis, 4-Door Sedans, Wagons & SUVs
  if (
    params.hasRearBench &&
    typeof params.rearHeadY === 'number' &&
    typeof params.rearSeatZ === 'number'
  ) {
    const showRearRight = params.isTaxi || vBucket % 3 !== 2;
    const showRearLeft = params.isTaxi ? vBucket % 2 === 1 : vBucket % 2 === 0;

    if (showRearRight) {
      const isYouth = !params.isPolice && vBucket % 4 === 3;
      appendSeatedHuman(parts, {
        seatX: Math.abs(params.seatX) * 0.96,
        headY: isYouth ? params.rearHeadY - 0.065 : params.rearHeadY - 0.01,
        seatZ: params.rearSeatZ,
        scale: isYouth ? 0.8 : 0.96,
        seed: vBucket * 23 + 5,
        role: isYouth ? 'youth' : 'civilian',
        hasPhone: vBucket % 2 === 0,
      });
    }
    if (showRearLeft && !params.isPolice) {
      appendSeatedHuman(parts, {
        seatX: -Math.abs(params.seatX) * 0.96,
        headY: params.rearHeadY - 0.015,
        seatZ: params.rearSeatZ,
        scale: 0.96,
        seed: vBucket * 29 + 11,
        role: 'civilian',
      });
    }
  }

  const baked = bakeCrewParts(parts);
  crewGeoCache.set(cacheKey, baked);
  return baked;
}

/**
 * Cached single-draw-call sculpted crew for Fire Engine (2 Firefighters in bunker gear & rescue helmets)
 * and Ambulance (2 Paramedics in high-visibility medical uniforms).
 */
export function getCachedEmergencyCrewGeo(
  kind: 'fire_truck' | 'ambulance',
  variantSeed: number
): THREE.BufferGeometry {
  const vBucket = Math.abs(variantSeed) % 3;
  const cacheKey = `emerg_crew_${kind}_${vBucket}`;
  const hit = crewGeoCache.get(cacheKey);
  if (hit) return hit;

  const parts: ColoredPart[] = [];
  if (kind === 'fire_truck') {
    // Rosenbauer Crew Cab: Seat X = ±0.54, Head Y = 1.88, Seat Z = 2.28, Steering Wheel at (-0.54, 1.56, 2.74)
    appendSeatedHuman(parts, {
      seatX: -0.54,
      headY: 1.88,
      seatZ: 2.28,
      scale: 1.06,
      seed: vBucket * 7 + 2,
      role: 'firefighter',
      isDriver: true,
      wheelX: -0.54,
      wheelY: 1.56,
      wheelZ: 2.74,
    });
    appendSeatedHuman(parts, {
      seatX: 0.54,
      headY: 1.87,
      seatZ: 2.28,
      scale: 1.05,
      seed: vBucket * 11 + 5,
      role: 'firefighter',
    });
  } else {
    // Aerodynamic Ambulance Front Cab: Seat X = ±0.45, Head Y = 1.68, Seat Z = 1.02, Steering Wheel at (-0.45, 1.38, 1.34)
    appendSeatedHuman(parts, {
      seatX: -0.45,
      headY: 1.68,
      seatZ: 1.02,
      scale: 1.02,
      seed: vBucket * 9 + 1,
      role: 'paramedic',
      isDriver: true,
      wheelX: -0.45,
      wheelY: 1.38,
      wheelZ: 1.34,
    });
    appendSeatedHuman(parts, {
      seatX: 0.45,
      headY: 1.67,
      seatZ: 1.02,
      scale: 1.0,
      seed: vBucket * 13 + 4,
      role: 'paramedic',
    });
  }

  const baked = bakeCrewParts(parts);
  crewGeoCache.set(cacheKey, baked);
  return baked;
}

/**
 * Cached single-draw-call sculpted Transit Bus / Trolleybus / School Bus Crew:
 * Uniformed coach driver + diverse seated men, women & students across all 6 panoramic window bays
 * + 2 standing handrail commuters in city bus & trolleybus!
 */
export function getCachedBusCabinCrewGeo(
  busType: 'city_bus' | 'trolleybus' | 'school_bus' | 'city_tram' | 'gazelle_marshrutka',
  variantSeed: number
): THREE.BufferGeometry {
  const vBucket = Math.abs(variantSeed) % 4;
  const cacheKey = `bus_crew_${busType}_${vBucket}`;
  const hit = crewGeoCache.get(cacheKey);
  if (hit) return hit;

  const parts: ColoredPart[] = [];

  if (busType === 'gazelle_marshrutka') {
    // Gazelle Marshrutka Driver + Front Co-Passenger + 3 Rows of Shuttle Passengers
    appendSeatedHuman(parts, {
      seatX: -0.48,
      headY: 1.84,
      seatZ: 1.42,
      scale: 0.98,
      seed: vBucket * 7 + 3,
      role: 'bus_driver',
      isDriver: true,
      wheelX: -0.48,
      wheelY: 1.54,
      wheelZ: 1.78,
    });
    if (vBucket % 3 !== 2) {
      appendSeatedHuman(parts, {
        seatX: 0.48,
        headY: 1.82,
        seatZ: 1.42,
        scale: 0.95,
        seed: vBucket * 11 + 6,
        role: 'civilian',
      });
    }
    const shuttleRowsZ = [0.32, -0.68, -1.68];
    for (let r = 0; r < shuttleRowsZ.length; r++) {
      const rz = shuttleRowsZ[r];
      for (const pSide of [-1, 1]) {
        // Leave sliding-door step clear on front-right row (r === 0 && pSide === 1)
        if (r === 0 && pSide === 1) continue;
        if ((r * 3 + (pSide > 0 ? 1 : 2) + vBucket) % 5 === 0) continue;
        appendSeatedHuman(parts, {
          seatX: pSide * 0.56,
          headY: 1.88,
          seatZ: rz,
          scale: 0.96,
          seed: r * 13 + (pSide > 0 ? 9 : 4) + vBucket * 7,
          role: (r + vBucket) % 4 === 1 ? 'youth' : 'civilian',
          hasPhone: (r + vBucket) % 2 === 0,
        });
      }
    }
    const bakedGazelle = bakeCrewParts(parts);
    crewGeoCache.set(cacheKey, bakedGazelle);
    return bakedGazelle;
  }

  const isSchool = busType === 'school_bus';
  const isTram = busType === 'city_tram';

  // 1. Uniformed Coach / Tram Driver behind front panoramic windshield
  appendSeatedHuman(parts, {
    seatX: isTram ? 0.0 : -0.74,
    headY: 2.32,
    seatZ: isTram ? 3.9 : 3.82,
    scale: 1.04,
    seed: vBucket * 7 + 1,
    role: 'bus_driver',
    isDriver: true,
    wheelX: isTram ? 0.0 : -0.74,
    wheelY: 2.0,
    wheelZ: isTram ? 4.22 : 4.14,
  });

  // 2. Seated Passengers across all 6 panoramic window bays
  const windowBaysZ = [-3.3, -1.98, -0.66, 0.66, 1.98, 3.3];
  for (let idx = 0; idx < windowBaysZ.length; idx++) {
    const wz = windowBaysZ[idx];
    const isBoardingDoorBay = !isSchool && (idx === 1 || idx === 5);

    for (const pSide of [-1, 1]) {
      if (pSide === 1 && isBoardingDoorBay) continue;
      if ((idx * 3 + (pSide > 0 ? 1 : 2) + vBucket) % 5 === 0) continue;

      const isStudent = isSchool || (idx + vBucket) % 5 === 2;
      appendSeatedHuman(parts, {
        seatX: pSide * 0.95,
        headY: isStudent ? 2.24 : 2.33,
        seatZ: wz - 0.06,
        scale: isStudent ? 0.84 : 1.0,
        seed: idx * 11 + (pSide > 0 ? 7 : 3) + vBucket * 5,
        role: isStudent ? 'youth' : 'civilian',
        hasPhone: !isStudent && (idx + vBucket) % 3 === 0,
      });
    }
  }

  // 3. Standing Commuters in the lit central aisle holding vertical handrail poles (City Bus & Trolleybus)
  if (!isSchool) {
    const standSpots: Array<{ x: number; z: number; poleX: number; poleZ: number; seed: number }> = [
      { x: -0.34, z: 0.92, poleX: -0.58, poleZ: 0.88, seed: vBucket * 19 + 4 },
      { x: 0.32, z: -1.68, poleX: 0.58, poleZ: -1.76, seed: vBucket * 23 + 9 },
    ];
    for (let stIdx = 0; stIdx < standSpots.length; stIdx++) {
      const sp = standSpots[stIdx];
      const sh = sp.seed;
      const skinHex = SKIN_TONES[sh % SKIN_TONES.length];
      const hairHex = HAIR_TONES[(sh * 3 + 2) % HAIR_TONES.length];
      const coatHex = CIVILIAN_JACKETS[(sh * 5 + 3) % CIVILIAN_JACKETS.length];
      const pantsHex = PANTS_TONES[sh % PANTS_TONES.length];

      // Standing legs on bus floor (y = 1.74 .. 2.12)
      for (const lSide of [-1, 1]) {
        parts.push({
          geo: UNIT_CYL,
          hex: pantsHex,
          pos: [sp.x + lSide * 0.068, 1.9, sp.z],
          scale: [0.048, 0.34, 0.05],
        });
      }
      // Torso & head (headY = 2.48, clearly visible in upper panoramic window!)
      parts.push({
        geo: UNIT_CYL,
        hex: coatHex,
        pos: [sp.x, 2.22, sp.z],
        scale: [0.145, 0.32, 0.1],
      });
      parts.push({
        geo: UNIT_SPHERE,
        hex: coatHex,
        pos: [sp.x, 2.34, sp.z],
        scale: [0.16, 0.11, 0.1],
      });
      parts.push({
        geo: UNIT_SPHERE,
        hex: skinHex,
        pos: [sp.x, 2.5, sp.z],
        scale: [0.084, 0.098, 0.09],
      });
      parts.push({
        geo: UNIT_SPHERE,
        hex: hairHex,
        pos: [sp.x, 2.525, sp.z - 0.01],
        scale: [0.088, 0.09, 0.094],
      });
      // Arm reaching out to hold vertical handrail pole!
      appendSegmentCapsule(
        parts,
        sp.x + (sp.poleX < sp.x ? -0.15 : 0.15),
        2.34,
        sp.z,
        sp.poleX,
        2.36,
        sp.poleZ,
        0.028,
        coatHex
      );
      parts.push({
        geo: UNIT_SPHERE_LO,
        hex: skinHex,
        pos: [sp.poleX, 2.36, sp.poleZ],
        scale: [0.024, 0.024, 0.024],
      });
    }
  }

  const baked = bakeCrewParts(parts);
  crewGeoCache.set(cacheKey, baked);
  return baked;
}

/**
 * Cached single-draw-call sculpted Driver & Passenger for the authentic Three.js Ferrari 458 Italia GLB.
 */
export function getCachedFerrariGlbCrewGeo(
  wheelPos: { x: number; y: number; z: number },
  variantSeed: number
): THREE.BufferGeometry {
  const vBucket = Math.abs(variantSeed) % 6;
  const cacheKey = `ferrari_glb_crew_${vBucket}_${wheelPos.x.toFixed(2)}_${wheelPos.y.toFixed(2)}_${wheelPos.z.toFixed(2)}`;
  const hit = crewGeoCache.get(cacheKey);
  if (hit) return hit;

  const parts: ColoredPart[] = [];
  const seatX = Math.abs(wheelPos.x) > 0.15 ? Math.abs(wheelPos.x) : 0.36;
  const driverSign = wheelPos.x <= 0 ? -1 : 1;
  const headY = wheelPos.y + 0.21;
  const seatZ = wheelPos.z - 0.39;

  appendSeatedHuman(parts, {
    seatX: driverSign * seatX,
    headY,
    seatZ,
    scale: 0.94,
    seed: vBucket * 11 + 2,
    role: vBucket % 2 === 0 ? 'racer' : 'civilian',
    isDriver: true,
    wheelX: wheelPos.x,
    wheelY: wheelPos.y,
    wheelZ: wheelPos.z,
  });

  if (vBucket % 5 !== 4) {
    appendSeatedHuman(parts, {
      seatX: -driverSign * seatX,
      headY: headY - 0.012,
      seatZ: seatZ - 0.01,
      scale: 0.93,
      seed: vBucket * 17 + 7,
      role: 'civilian',
    });
  }

  const baked = bakeCrewParts(parts);
  crewGeoCache.set(cacheKey, baked);
  return baked;
}
