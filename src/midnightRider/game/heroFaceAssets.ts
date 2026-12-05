import * as THREE from 'three';

const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const hash2D = (x: number, y: number): number => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
};

export interface HeroFaceTextures {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  eyeballMap: THREE.CanvasTexture;
  hairMap: THREE.CanvasTexture;
  aviatorLensGoldMap: THREE.CanvasTexture;
  aviatorLensBlackMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates seamless UV-aligned procedural textures for the sculpted hero_male head,
 * eyeball iris/sclera, dark undercut hair strands, and aviator gradient lenses.
 */
export function createHeroFaceTextures(): HeroFaceTextures {
  const W = 512;
  const H = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(W, H);
  const aData = aImg.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(W, H);
  const rData = rImg.data;

  // Base warm sun-kissed athletic skin tone matching riderSkinMat (0xdda889 -> 221, 168, 137)
  const baseR = 221;
  const baseG = 168;
  const baseB = 137;

  for (let py = 0; py < H; py++) {
    const theta = ((py + 0.5) / H) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let px = 0; px < W; px++) {
      const u = (px + 0.5) / W;
      const phi = (u - 0.5) * Math.PI * 2;

      const dx = sinT * Math.sin(phi);
      const dy = cosT;
      const dz = sinT * Math.cos(phi);

      const x = dx * 0.0755;
      const y = dy * 0.104 + 0.008;
      const z = dz * 0.095 - 0.004;
      const ax = Math.abs(x);

      let r = baseR;
      let g = baseG;
      let b = baseB;
      let rough = 0.54;

      const front01 = smoothstep(0.015, 0.055, z);
      const grain = hash2D(px, py);

      // 1. Subtle natural skin subsurface warmth (cheekbones, nasal bridge, ears)
      const cheekWarmth =
        Math.exp(-Math.pow((ax - 0.044) / 0.022, 2) - Math.pow((y - 0.001) / 0.016, 2)) * front01;
      const noseWarmth =
        Math.exp(-Math.pow(ax / 0.012, 2) - Math.pow((y + 0.006) / 0.022, 2)) * front01;
      const warmMix = clamp(cheekWarmth * 0.45 + noseWarmth * 0.38, 0, 0.6);
      r += warmMix * 11;
      g -= warmMix * 6;
      b -= warmMix * 8;

      // Natural T-zone slight sheen (forehead, nose bridge, cheekbones)
      const tZone =
        Math.exp(-Math.pow(ax / 0.026, 2) - Math.pow((y - 0.054) / 0.018, 2)) * front01 +
        noseWarmth * 0.9 +
        cheekWarmth * 0.65;
      rough -= clamp(tZone * 0.12, 0, 0.15);

      // 2. Subtle Orbital Hollow AO & Under-brow Shadow
      const orbAO =
        Math.exp(-Math.pow((ax - 0.0305) / 0.0165, 2) - Math.pow((y - 0.0175) / 0.012, 2)) *
        smoothstep(0.035, 0.068, z);
      const upperCreaseAO =
        Math.exp(-Math.pow((ax - 0.0305) / 0.014, 2) - Math.pow((y - 0.0235) / 0.0045, 2)) *
        smoothstep(0.04, 0.072, z);
      const eyeShade = clamp(orbAO * 0.11 + upperCreaseAO * 0.14, 0, 0.24);
      r *= 1 - eyeShade;
      g *= 1 - eyeShade * 1.08;
      b *= 1 - eyeShade * 1.06;

      // 3. Nostril Shadow Recesses & Alar Creases
      const nostrilHole =
        Math.exp(-Math.pow((ax - 0.0056) / 0.0031, 2) - Math.pow((y + 0.0195) / 0.0029, 2)) *
        smoothstep(0.055, 0.08, z);
      const subNasalAO =
        Math.exp(-Math.pow(ax / 0.011, 2) - Math.pow((y + 0.0205) / 0.0045, 2)) *
        smoothstep(0.05, 0.08, z);
      const noseShade = clamp(nostrilHole * 0.56 + subNasalAO * 0.14, 0, 0.62);
      r *= 1 - noseShade;
      g *= 1 - noseShade * 1.06;
      b *= 1 - noseShade * 1.04;

      // 4. Natural Sculpted Lips (subtle desaturated terracotta & crease)
      const lipSpan =
        Math.exp(-Math.pow(ax / 0.0162, 2)) * smoothstep(0.024, 0.0125, ax) * smoothstep(0.042, 0.074, z);
      const bow = 0.0011 * Math.exp(-Math.pow((ax - 0.0055) / 0.0045, 2));
      const upperLip = Math.exp(-Math.pow((y - (-0.0362 + bow)) / 0.0038, 2)) * lipSpan;
      const lowerLipSpan =
        Math.exp(-Math.pow(ax / 0.0136, 2)) * smoothstep(0.021, 0.0105, ax) * smoothstep(0.042, 0.074, z);
      const lowerLip = Math.exp(-Math.pow((y + 0.0468) / 0.0042, 2)) * lowerLipSpan;
      const mouthCrease =
        Math.exp(-Math.pow((y + 0.0414) / 0.0017, 2)) *
        Math.exp(-Math.pow(ax / 0.018, 2)) *
        smoothstep(0.024, 0.013, ax) *
        smoothstep(0.042, 0.074, z);

      if (upperLip > 0.01) {
        const lm = clamp(upperLip * 0.44, 0, 0.48);
        r = r * (1 - lm) + 174 * lm;
        g = g * (1 - lm) + 104 * lm;
        b = b * (1 - lm) + 94 * lm;
      }
      if (lowerLip > 0.01) {
        const lm = clamp(lowerLip * 0.4, 0, 0.44);
        r = r * (1 - lm) + 194 * lm;
        g = g * (1 - lm) + 118 * lm;
        b = b * (1 - lm) + 106 * lm;
        rough -= lm * 0.14;
      }
      if (mouthCrease > 0.01) {
        const cm = clamp(mouthCrease * 0.65, 0, 0.68);
        r = r * (1 - cm) + 92 * cm;
        g = g * (1 - cm) + 48 * cm;
        b = b * (1 - cm) + 44 * cm;
      }

      // Subtle mentolabial shadow under lower lip
      const lipShadow =
        Math.exp(-Math.pow(ax / 0.016, 2) - Math.pow((y + 0.0565) / 0.0055, 2)) * front01;
      r *= 1 - lipShadow * 0.12;
      g *= 1 - lipShadow * 0.13;
      b *= 1 - lipShadow * 0.13;

      // 5. Light Well-Groomed Dark Stubble ("Лёгкая щетина")
      // Jawline & lower cheek contour + chin + clean mustache strip
      const mouthClearance =
        Math.exp(-Math.pow(ax / 0.024, 2) - Math.pow((y + 0.0415) / 0.0085, 2));
      const noseClearance =
        Math.exp(-Math.pow(ax / 0.015, 2) - Math.pow((y + 0.014) / 0.011, 2));

      // Beard border rises smoothly from mouth corners (~y=-0.036) toward ear sideburns (~y=-0.006)
      const upperCheekLimitY = -0.042 + smoothstep(0.018, 0.068, ax) * 0.042;
      const underJawCutoffY = -0.095 + ax * 0.52;

      const cheekJawBeard =
        smoothstep(upperCheekLimitY + 0.012, upperCheekLimitY - 0.008, y) *
        smoothstep(underJawCutoffY - 0.014, underJawCutoffY + 0.006, y) *
        smoothstep(-0.015, 0.035, z);

      const mustacheBeard =
        Math.exp(-Math.pow(ax / 0.019, 2.2) - Math.pow((y + 0.0285) / 0.0062, 2)) *
        smoothstep(0.05, 0.075, z);

      const goateeBeard =
        Math.exp(-Math.pow(ax / 0.025, 2) - Math.pow((y + 0.072) / 0.024, 2)) *
        smoothstep(0.02, 0.065, z);

      const rawStubbleMask = clamp(
        (Math.max(cheekJawBeard * 0.88, mustacheBeard * 0.9, goateeBeard * 0.92)) *
          (1 - mouthClearance * 0.96) *
          (1 - noseClearance * 0.96),
        0,
        1
      );

      if (rawStubbleMask > 0.02) {
        // Subtle 5-o'clock cool skin shadow + crisp fine stubble follicles
        const shadowAlpha = rawStubbleMask * 0.16;
        r = r * (1 - shadowAlpha) + 48 * shadowAlpha;
        g = g * (1 - shadowAlpha) + 38 * shadowAlpha;
        b = b * (1 - shadowAlpha) + 34 * shadowAlpha;

        const hairDot = grain > 0.66 ? (grain - 0.66) / 0.34 : 0;
        if (hairDot > 0) {
          const foll = clamp(rawStubbleMask * hairDot * 0.42, 0, 0.44);
          r = r * (1 - foll) + 26 * foll;
          g = g * (1 - foll) + 20 * foll;
          b = b * (1 - foll) + 18 * foll;
          rough += foll * 0.18;
        }
      }

      // 6. Clean Tapered Dark Hairline & Sideburn Fade (Eliminates overlapping scalp sphere Z-fighting!)
      const foreheadHairlineY =
        0.064 + 0.008 * smoothstep(0.018, 0.048, ax) - 0.014 * smoothstep(0.048, 0.07, ax);
      const topScalpMask = smoothstep(foreheadHairlineY - 0.004, foreheadHairlineY + 0.009, y);
      // Tapered sides & back fade (from temples backward down to nape y=-0.048)
      const backWrapMask =
        smoothstep(0.022, -0.016, z) * smoothstep(-0.056, -0.024, y);
      // Crisp sideburns in front of ears
      const sideburnMask =
        smoothstep(0.055, 0.066, ax) *
        smoothstep(0.042, 0.022, z) *
        smoothstep(-0.026, -0.005, y) *
        smoothstep(-0.022, 0.002, z);

      // Natural taper fade lightness near lower nape & lower sideburns
      const fadeDensity = clamp(
        Math.max(topScalpMask, backWrapMask * smoothstep(-0.056, 0.015, y), sideburnMask * 0.85),
        0,
        1
      );
      if (fadeDensity > 0.01) {
        const strand = hash2D(Math.floor(px * 0.85), Math.floor(py * 0.45));
        const hairR = 26 + strand * 14;
        const hairG = 21 + strand * 11;
        const hairB = 18 + strand * 10;
        const hm = clamp(fadeDensity * (0.76 + strand * 0.24), 0, 0.98);
        r = r * (1 - hm) + hairR * hm;
        g = g * (1 - hm) + hairG * hm;
        b = b * (1 - hm) + hairB * hm;
        rough = rough * (1 - hm) + 0.78 * hm;
      }

      // 7. Gentle Sub-Jaw Neck Shadow fading smoothly to exact base skin tone at neck junction
      const jawEdgeZ = 0.072 - ax * 1.12;
      const jawEdgeY = -0.086 + ax * 0.56;
      const subJawShade =
        smoothstep(jawEdgeZ + 0.01, jawEdgeZ - 0.02, z) *
        smoothstep(jawEdgeY + 0.008, jawEdgeY - 0.018, y) *
        smoothstep(-0.105, -0.068, y); // fades back out before bottom neck seam!
      if (subJawShade > 0.01) {
        const sAO = clamp(subJawShade * 0.16, 0, 0.18);
        r *= 1 - sAO;
        g *= 1 - sAO * 1.06;
        b *= 1 - sAO * 1.04;
      }

      // 8. Fine skin micro-grain
      const micro = (grain - 0.5) * 6;
      const idx = (py * W + px) * 4;
      aData[idx] = clamp(Math.round(r + micro), 0, 255);
      aData[idx + 1] = clamp(Math.round(g + micro * 0.85), 0, 255);
      aData[idx + 2] = clamp(Math.round(b + micro * 0.75), 0, 255);
      aData[idx + 3] = 255;

      const roughByte = clamp(Math.round(rough * 255), 40, 245);
      rData[idx] = roughByte;
      rData[idx + 1] = roughByte;
      rData[idx + 2] = roughByte;
      rData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  // 2. Detailed Eyeball Texture (soft shaded sclera + hazel-steel iris + limbal ring + deep pupil)
  // Mapped on SphereGeometry rotated so u=0.5, v=0.5 is front pole (+Z)
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = 256;
  eyeCanvas.height = 256;
  const eCtx = eyeCanvas.getContext('2d')!;
  eCtx.fillStyle = '#eceef2';
  eCtx.fillRect(0, 0, 256, 256);

  // Subtle sclera spherical shading toward edges + upper eyelid ambient shadow
  const scleraShade = eCtx.createLinearGradient(0, 88, 0, 168);
  scleraShade.addColorStop(0, '#bfc7d3');
  scleraShade.addColorStop(0.28, '#eef0f4');
  scleraShade.addColorStop(0.76, '#f3f4f6');
  scleraShade.addColorStop(1, '#d5dce6');
  eCtx.fillStyle = scleraShade;
  eCtx.fillRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;
  // Limbal outer ring
  const irisOuter = eCtx.createRadialGradient(cx, cy, 7, cx, cy, 29);
  irisOuter.addColorStop(0, '#070a0f');
  irisOuter.addColorStop(0.32, '#090d14');
  irisOuter.addColorStop(0.36, '#568099');
  irisOuter.addColorStop(0.68, '#395b73');
  irisOuter.addColorStop(0.9, '#1f3344');
  irisOuter.addColorStop(1, 'rgba(209,217,227,0)');
  eCtx.fillStyle = irisOuter;
  eCtx.beginPath();
  eCtx.arc(cx, cy, 30, 0, Math.PI * 2);
  eCtx.fill();

  // Subtle radial iris fibers
  eCtx.strokeStyle = 'rgba(135, 186, 214, 0.34)';
  eCtx.lineWidth = 0.85;
  for (let a = 0; a < 36; a++) {
    const ang = (a / 36) * Math.PI * 2;
    eCtx.beginPath();
    eCtx.moveTo(cx + Math.cos(ang) * 10, cy + Math.sin(ang) * 10);
    eCtx.lineTo(cx + Math.cos(ang) * 24, cy + Math.sin(ang) * 24);
    eCtx.stroke();
  }

  // Crisp pupil center
  eCtx.fillStyle = '#05070c';
  eCtx.beginPath();
  eCtx.arc(cx, cy, 9.5, 0, Math.PI * 2);
  eCtx.fill();

  const eyeballMap = new THREE.CanvasTexture(eyeCanvas);
  eyeballMap.colorSpace = THREE.SRGBColorSpace;
  eyeballMap.anisotropy = 4;

  // 3. Textured Dark Espresso Hair Strands (for sculpted undercut top crown)
  const hairCanvas = document.createElement('canvas');
  hairCanvas.width = 256;
  hairCanvas.height = 256;
  const hCtx = hairCanvas.getContext('2d')!;
  hCtx.fillStyle = '#1b1613';
  hCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const hx = hash2D(i, 1.3) * 256;
    const hy = hash2D(i, 7.9) * 256;
    const len = 18 + hash2D(i, 3.1) * 32;
    const bright = hash2D(i, 9.4);
    hCtx.strokeStyle =
      bright > 0.65
        ? 'rgba(64, 50, 42, 0.42)'
        : bright > 0.25
          ? 'rgba(34, 26, 22, 0.55)'
          : 'rgba(12, 9, 8, 0.65)';
    hCtx.lineWidth = 1 + bright * 1.4;
    hCtx.beginPath();
    hCtx.moveTo(hx, hy);
    hCtx.quadraticCurveTo(hx + 3, hy + len * 0.5, hx + 6, hy + len);
    hCtx.stroke();
  }
  const hairMap = new THREE.CanvasTexture(hairCanvas);
  hairMap.colorSpace = THREE.SRGBColorSpace;
  hairMap.wrapS = THREE.RepeatWrapping;
  hairMap.wrapT = THREE.RepeatWrapping;
  hairMap.repeat.set(3, 3);
  hairMap.anisotropy = 4;

  // 4. Gradient Aviator Sunglasses Lens Textures (Gold = warm dark plum-amber like photo, Black = dark smoke)
  const makeLensTex = (topColor: string, midColor: string, botColor: string) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.5, midColor);
    grad.addColorStop(1, botColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const aviatorLensGoldMap = makeLensTex('#181326', '#3c2a44', '#6d4c5c');
  const aviatorLensBlackMap = makeLensTex('#0a0e17', '#1e293b', '#334155');

  return {
    albedoMap,
    roughnessMap,
    eyeballMap,
    hairMap,
    aviatorLensGoldMap,
    aviatorLensBlackMap,
    dispose: () => {
      albedoMap.dispose();
      roughnessMap.dispose();
      eyeballMap.dispose();
      hairMap.dispose();
      aviatorLensGoldMap.dispose();
      aviatorLensBlackMap.dispose();
    },
  };
}

/**
 * Generates a single contoured, Z-fight-free 3D Short Undercut Hair Crown geometry
 * that sits +4.5mm..+14mm proud of the hero_male upper cranium with natural volume & textured wave.
 */
export function createHeroUndercutHairGeometry(): THREE.BufferGeometry {
  const segsU = 48;
  const segsV = 28;
  const cols = segsU + 1;
  const rows = segsV + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);

  for (let r = 0; r < rows; r++) {
    const v = r / segsV; // 0 = apex of crown, 1 = hairline edge
    // Polar angle from top pole (+Y) down to ~0.46 * PI
    const theta = v * Math.PI * 0.45;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let c = 0; c < cols; c++) {
      const u = c / segsU;
      const phi = (u - 0.5) * Math.PI * 2; // 0 = front (+Z)

      const dx = sinT * Math.sin(phi);
      const dy = cosT;
      const dz = sinT * Math.cos(phi);

      const frontMask = smoothstep(-0.15, 0.72, dz);
      const topMask = smoothstep(0.2, 0.85, dy);
      const sideMask = smoothstep(0.35, 0.88, Math.abs(dx));

      // Base cranium match + clean +4.5mm..+14mm gap (zero skin clipping!)
      const edgeTaper = smoothstep(1.0, 0.72, v);
      // Styled undercut top volume + subtle asymmetrical sweep to hero's left (+X) & slight front quiff
      const sweepBoost =
        (0.0085 + 0.005 * smoothstep(-0.02, 0.04, dx)) * topMask * edgeTaper +
        0.0065 * frontMask * topMask * edgeTaper;
      // Subtle textured wave ridges
      const wave =
        0.0014 *
        Math.sin(dx * 82 + dz * 26) *
        topMask *
        edgeTaper *
        smoothstep(0.95, 0.4, v);

      const radialLift = 0.0042 + sweepBoost + wave - sideMask * 0.0028;

      const x = dx * (0.0755 + radialLift * 0.72);
      // Lower front edge sits nicely along hairline y~0.064 while back dips toward crown rear
      const yBase = dy * (0.104 + radialLift) + 0.011;
      const yFrontLift = frontMask * 0.011 * smoothstep(0.35, 0.95, v);
      const y = yBase + yFrontLift;
      const z = dz * (0.095 + radialLift * 0.88) - 0.004;

      const idx = r * cols + c;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - v;
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < segsV; r++) {
    for (let c = 0; c < segsU; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      if (r > 0) indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld back seam normals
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
  return geo;
}

/**
 * Generates left & right teardrop aviator sunglasses lens & wire rim geometries calibrated to hero_male eyes.
 */
export function createAviatorLensGeometries(): {
  leftLensGeo: THREE.BufferGeometry;
  leftRimGeo: THREE.BufferGeometry;
  rightLensGeo: THREE.BufferGeometry;
  rightRimGeo: THREE.BufferGeometry;
} {
  const buildSide = (side: -1 | 1) => {
    const shape = new THREE.Shape();
    // Positive side drops outer cheek side cleanly; mirrored in geometry space for opposite eye
    const p0: [number, number] = [side * -0.02, 0.013];
    const p1: [number, number] = [side * -0.006, 0.0175];
    const p2: [number, number] = [side * 0.011, 0.017];
    const p3: [number, number] = [side * 0.021, 0.0115];
    const p4: [number, number] = [side * 0.025, 0.003];
    const p5: [number, number] = [side * 0.0225, -0.0135];
    const p6: [number, number] = [side * 0.0105, -0.0185];
    const p7: [number, number] = [side * -0.0025, -0.0215];
    const p8: [number, number] = [side * -0.017, -0.0165];
    const p9: [number, number] = [side * -0.0215, -0.0045];
    const p10: [number, number] = [side * -0.0235, 0.0035];
    const p11: [number, number] = [side * -0.0225, 0.0095];

    if (side === 1) {
      shape.moveTo(p0[0], p0[1]);
      shape.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
      shape.bezierCurveTo(p4[0], p4[1], p5[0], p5[1], p6[0], p6[1]);
      shape.bezierCurveTo(p7[0], p7[1], p8[0], p8[1], p9[0], p9[1]);
      shape.bezierCurveTo(p10[0], p10[1], p11[0], p11[1], p0[0], p0[1]);
    } else {
      // Reverse loop for mirrored X so shape winding stays outward CCW
      shape.moveTo(p0[0], p0[1]);
      shape.bezierCurveTo(p11[0], p11[1], p10[0], p10[1], p9[0], p9[1]);
      shape.bezierCurveTo(p8[0], p8[1], p7[0], p7[1], p6[0], p6[1]);
      shape.bezierCurveTo(p5[0], p5[1], p4[0], p4[1], p3[0], p3[1]);
      shape.bezierCurveTo(p2[0], p2[1], p1[0], p1[1], p0[0], p0[1]);
    }

    const lensGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.0014,
      bevelEnabled: true,
      bevelThickness: 0.0005,
      bevelSize: 0.0005,
      bevelSegments: 2,
      curveSegments: 20,
    });
    const posAttr = lensGeo.attributes.position;
    const uvAttr = lensGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      uvAttr.setXY(i, clamp((px + 0.024) / 0.048, 0, 1), clamp((py + 0.022) / 0.04, 0, 1));
    }
    uvAttr.needsUpdate = true;
    lensGeo.computeVertexNormals();

    const contourPts = shape.getPoints(32).map((pt) => new THREE.Vector3(pt.x, pt.y, 0.0007));
    const rimCurve = new THREE.CatmullRomCurve3(contourPts, true);
    const rimGeo = new THREE.TubeGeometry(rimCurve, 44, 0.00135, 8, true);
    return { lensGeo, rimGeo };
  };

  const left = buildSide(-1);
  const right = buildSide(1);
  return {
    leftLensGeo: left.lensGeo,
    leftRimGeo: left.rimGeo,
    rightLensGeo: right.lensGeo,
    rightRimGeo: right.rimGeo,
  };
}
