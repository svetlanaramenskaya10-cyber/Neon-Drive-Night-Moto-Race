import * as THREE from 'three';
import { TrafficChassisId } from './coreStub';

/* ============================================================================
 * FREE3D MCLAREN SENNA (216583) & TRACK HYPERCAR 3D AERO PACKAGE BUILDER
 * Builds ultra-detailed, surface-anchored 3D aerodynamic components for:
 * - mclaren_senna (McLaren Senna GTR - Free3D 216583 Spec)
 * - cyber_2099    (Cyber 2099 Senna-X Concept)
 * - mclaren_p1    (McLaren P1 / 765LT Woking)
 * - koenigsegg_jesko (Koenigsegg Jesko Absolut)
 * - pagani_huayra (Pagani Huayra R V12)
 * - aston_valkyrie (Aston Martin Valkyrie AMR Pro)
 * ============================================================================ */

export interface HypercarDetailContext {
  chassisId: TrafficChassisId;
  halfLength: number;
  halfWidth: number;
  noseHeight: number;
  hoodHeight: number;
  roofHeight: number;
  deckHeight: number;
  bodyMat: THREE.Material;
  carbonMat: THREE.Material;
  darkTrimMat: THREE.Material;
  chromeMat: THREE.Material;
  goldMat: THREE.Material;
  glassMat: THREE.Material;
  vinylMat: THREE.Material;
  neonMat: THREE.Material;
  hlMat: THREE.Material;
  tlMat: THREE.Material;
  cockpitLeatherMat: THREE.Material;
  getFrontSurfaceZ?: (absX: number) => number;
  getRearSurfaceZ?: (absX: number) => number;
  addPart: (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx?: number,
    ry?: number,
    rz?: number
  ) => THREE.Mesh;
  getRoundedBox: (
    w: number,
    h: number,
    d: number,
    radius?: number,
    segs?: number
  ) => THREE.BufferGeometry;
  getSphere: (
    r: number,
    wSeg?: number,
    hSeg?: number,
    sx?: number,
    sy?: number,
    sz?: number
  ) => THREE.BufferGeometry;
  getCyl: (
    rTop: number,
    rBot: number,
    h: number,
    seg?: number
  ) => THREE.BufferGeometry;
  getTorus: (
    radius: number,
    tube: number,
    rSeg?: number,
    tSeg?: number,
    arc?: number
  ) => THREE.TorusGeometry;
}

export function isTrackHypercarChassis(chassisId: TrafficChassisId): boolean {
  return (
    chassisId === 'mclaren_senna' ||
    chassisId === 'cyber_2099' ||
    chassisId === 'mclaren_p1' ||
    chassisId === 'koenigsegg_jesko' ||
    chassisId === 'pagani_huayra' ||
    chassisId === 'aston_valkyrie'
  );
}

export function addTrackHypercarAeroDetails(ctx: HypercarDetailContext): void {
  const {
    chassisId,
    halfLength,
    halfWidth,
    noseHeight,
    hoodHeight,
    roofHeight,
    deckHeight,
    bodyMat,
    carbonMat,
    darkTrimMat,
    chromeMat,
    goldMat,
    glassMat,
    vinylMat,
    neonMat,
    hlMat,
    tlMat,
    cockpitLeatherMat,
    getFrontSurfaceZ,
    getRearSurfaceZ,
    addPart,
    getRoundedBox,
    getSphere,
    getCyl,
    getTorus,
  } = ctx;

  const frontZAt = (absX: number) =>
    getFrontSurfaceZ ? getFrontSurfaceZ(absX) : halfLength - 0.04 - absX * absX * 0.14;
  const rearZAt = (absX: number) =>
    getRearSurfaceZ ? getRearSurfaceZ(absX) : -halfLength + 0.06 + absX * absX * 0.12;

  const frontCenterZ = frontZAt(0);
  const rearCenterZ = rearZAt(0);
  const accentMat =
    chassisId === 'cyber_2099'
      ? neonMat
      : chassisId === 'pagani_huayra'
      ? goldMat
      : vinylMat;

  /* 1. FRONT SPLITTER, RECESSED RADIATOR NOSE MOUTH, DUAL CARBON DIVE-PLANES & ACTIVE AERO BLADES */
  // Solid recessed central radiator intake cavity so hypercar front nose has dense depth & zero flatness
  addPart(
    getRoundedBox(halfWidth * 1.18, 0.15, 0.16, 0.035, 3),
    darkTrimMat,
    0,
    0.405,
    frontCenterZ - 0.052
  );
  addPart(
    getRoundedBox(halfWidth * 1.08, 0.11, 0.14, 0.025, 2),
    carbonMat,
    0,
    0.405,
    frontCenterZ - 0.036
  );
  if (chassisId === 'aston_valkyrie' || chassisId === 'koenigsegg_jesko') {
    addPart(
      getRoundedBox(halfWidth * 1.32, 0.028, 0.12, 0.01, 2),
      accentMat,
      0,
      0.47,
      frontCenterZ - 0.022
    );
  }
  // Extended multi-plane carbon front splitter lip anchored solidly under nose
  addPart(
    getSphere(halfWidth * 0.94, 20, 10, 1.04, 0.042, 0.34),
    carbonMat,
    0,
    0.295,
    frontCenterZ - 0.04
  );
  // Colored front splitter leading-edge pinstripe following nose contour
  addPart(
    getRoundedBox(halfWidth * 1.48, 0.024, 0.09, 0.01, 2),
    accentMat,
    0,
    0.308,
    frontCenterZ + 0.045
  );

  // Active Front Aero Vanes & Nose Side Canards embedded directly into curved nose fenders
  for (const side of [-1, 1]) {
    const vaneZ = frontZAt(0.52);
    addPart(
      getRoundedBox(0.28, 0.12, 0.24, 0.025, 2),
      darkTrimMat,
      side * 0.52,
      0.41,
      vaneZ - 0.07,
      0,
      side * 0.18,
      0
    );
    addPart(
      getRoundedBox(0.26, 0.04, 0.26, 0.014, 2),
      accentMat,
      side * 0.52,
      0.39,
      vaneZ - 0.03,
      0.08,
      side * 0.18,
      0
    );

    const canardX = halfWidth * 0.86;
    const canardZ = frontZAt(canardX);
    addPart(
      getRoundedBox(0.15, 0.024, 0.3, 0.01, 2),
      carbonMat,
      side * canardX,
      noseHeight - 0.04,
      canardZ - 0.08,
      0.2,
      side * 0.28,
      -side * 0.16
    );
    addPart(
      getRoundedBox(0.13, 0.022, 0.25, 0.01, 2),
      accentMat,
      side * (canardX - 0.015),
      noseHeight - 0.105,
      canardZ - 0.05,
      0.2,
      side * 0.28,
      -side * 0.16
    );
  }

  /* 2. FRONT HOOD GULLWING AIR-EXTRACTOR NOSTRILS & FENDER GT3 LOUVER VENTS */
  for (const side of [-1, 1]) {
    addPart(
      getSphere(0.26, 14, 10, 0.72, 0.09, 1.42),
      carbonMat,
      side * 0.28,
      hoodHeight - 0.01,
      1.26,
      0.16,
      side * 0.12,
      0
    );
    for (let l = 0; l < 3; l++) {
      addPart(
        getRoundedBox(0.22, 0.024, 0.055, 0.008, 2),
        carbonMat,
        side * 0.82,
        hoodHeight + 0.042 - l * 0.012,
        1.48 - l * 0.11,
        0.18,
        side * 0.1,
        -side * 0.14
      );
    }
  }

  /* 3. DIHEDRAL DOORS WITH LOWER TRANSPARENT GORILLA GLASS WINDOWS & SIDE VENTURI CHANNELS */
  for (const side of [-1, 1]) {
    addPart(
      getSphere(0.42, 16, 12, 0.11, 0.46, 1.55),
      glassMat,
      side * (halfWidth * 0.96),
      0.58,
      0.08
    );
    addPart(
      getRoundedBox(0.05, 0.035, 1.18, 0.012, 2),
      carbonMat,
      side * (halfWidth * 0.97),
      0.76,
      0.06,
      -0.06,
      0,
      0
    );
    addPart(
      getRoundedBox(0.12, 0.24, 0.36, 0.02, 2),
      carbonMat,
      side * (halfWidth + 0.01),
      0.44,
      -0.78,
      0,
      -side * 0.14,
      0
    );
    addPart(
      getRoundedBox(0.03, 0.25, 0.38, 0.01, 2),
      accentMat,
      side * (halfWidth + 0.055),
      0.44,
      -0.78,
      0,
      -side * 0.14,
      0
    );
  }

  /* 4. ROOF FORMULA-1 SNORKEL AIR INTAKE SCOOP & LMP1 DORSAL SHARK-FIN STABILIZER */
  addPart(
    getSphere(0.24, 16, 12, 0.68, 0.44, 1.85),
    carbonMat,
    0,
    roofHeight + 0.042,
    -0.12
  );
  addPart(
    getRoundedBox(0.2, 0.1, 0.08, 0.03, 2),
    cockpitLeatherMat,
    0,
    roofHeight + 0.05,
    0.28
  );
  addPart(
    getRoundedBox(0.22, 0.025, 0.09, 0.01, 2),
    accentMat,
    0,
    roofHeight + 0.098,
    0.27
  );

  if (
    chassisId === 'mclaren_senna' ||
    chassisId === 'cyber_2099' ||
    chassisId === 'koenigsegg_jesko' ||
    chassisId === 'aston_valkyrie'
  ) {
    addPart(
      getRoundedBox(0.032, 0.22, 1.18, 0.012, 2),
      carbonMat,
      0,
      deckHeight + 0.19,
      -1.08,
      -0.14,
      0,
      0
    );
    addPart(
      getRoundedBox(0.038, 0.03, 1.16, 0.01, 2),
      accentMat,
      0,
      deckHeight + 0.29,
      -1.08,
      -0.14,
      0,
      0
    );
  }

  /* 5. STEPPED CARBON REAR ENGINE DECK LOUVERS & SIGNATURE HYPERCAR EXHAUSTS */
  for (let i = 0; i < 4; i++) {
    addPart(
      getRoundedBox(0.84 - i * 0.06, 0.03, 0.14, 0.01, 2),
      carbonMat,
      0,
      deckHeight + 0.055 - i * 0.032,
      -0.84 - i * 0.24,
      -0.18,
      0,
      0
    );
  }

  if (chassisId === 'pagani_huayra') {
    // Signature Pagani Huayra Central Circular Quad-Exhaust Pod recessed into rear fascia!
    addPart(
      getCyl(0.18, 0.2, 0.18, 20),
      carbonMat,
      0,
      deckHeight - 0.05,
      rearCenterZ + 0.055,
      Math.PI / 2,
      0,
      0
    );
    for (const [ox, oy] of [
      [-0.065, 0.055],
      [0.065, 0.055],
      [-0.065, -0.055],
      [0.065, -0.055],
    ]) {
      addPart(
        getCyl(0.048, 0.048, 0.2, 14),
        chromeMat,
        ox,
        deckHeight - 0.05 + oy,
        rearCenterZ + 0.03,
        Math.PI / 2,
        0,
        0
      );
    }
    for (const side of [-1, 1]) {
      addPart(
        getRoundedBox(0.34, 0.03, 0.26, 0.01, 2),
        goldMat,
        side * 0.54,
        deckHeight + 0.045,
        rearZAt(0.54) + 0.22,
        0.22,
        0,
        0
      );
    }
  } else if (chassisId === 'mclaren_senna' || chassisId === 'cyber_2099') {
    addPart(
      getRoundedBox(0.46, 0.08, 0.36, 0.03, 2),
      carbonMat,
      0,
      deckHeight + 0.025,
      rearCenterZ + 0.38,
      0.22,
      0,
      0
    );
    for (const exX of [-0.11, 0, 0.11]) {
      addPart(
        getCyl(0.048, 0.048, 0.22, 14),
        chromeMat,
        exX,
        deckHeight + 0.065,
        rearCenterZ + 0.3,
        Math.PI * 0.38,
        0,
        0
      );
    }
  }

  /* 6. SIGNATURE SWAN-NECK DOUBLE-PYLON ACTIVE CARBON GT WING */
  const wingY = deckHeight + 0.33;
  const wingZ = rearCenterZ + 0.12;

  addPart(
    getSphere(0.56, 22, 12, 2.02, 0.085, 0.46),
    carbonMat,
    0,
    wingY,
    wingZ,
    0.14,
    0,
    0
  );
  addPart(
    getSphere(0.54, 20, 10, 1.98, 0.06, 0.32),
    bodyMat,
    0,
    wingY + 0.062,
    wingZ - 0.09,
    0.26,
    0,
    0
  );
  addPart(
    getRoundedBox(2.14, 0.022, 0.07, 0.008, 2),
    accentMat,
    0,
    wingY + 0.078,
    wingZ - 0.16,
    0.26,
    0,
    0
  );

  for (const side of [-1, 1]) {
    const px = side * (chassisId === 'koenigsegg_jesko' ? 0.38 : 0.5);
    addPart(
      getRoundedBox(0.045, 0.38, 0.24, 0.018, 2),
      carbonMat,
      px,
      deckHeight + 0.16,
      wingZ + 0.18,
      -0.28,
      0,
      0
    );
    addPart(
      getRoundedBox(0.048, 0.08, 0.28, 0.02, 2),
      carbonMat,
      px,
      wingY + 0.068,
      wingZ + 0.06,
      0.18,
      0,
      0
    );
  }

  for (const side of [-1, 1]) {
    const ex = side * 1.09;
    addPart(
      getRoundedBox(0.038, 0.34, 0.54, 0.016, 3),
      carbonMat,
      ex,
      wingY - 0.05,
      wingZ + 0.02,
      0.08,
      0,
      0
    );
    addPart(
      getRoundedBox(0.045, 0.045, 0.56, 0.015, 2),
      accentMat,
      ex + side * 0.006,
      wingY + 0.11,
      wingZ + 0.02,
      0.08,
      0,
      0
    );
  }

  /* 7. FLUSH RECESSED HYPERCAR LED BLADE TAILLIGHTS, HEADLIGHT SOCKETS & RAIN STROBE */
  // Recessed dark rear radiator mesh cavity spanning across the tail fascia so blades never float!
  addPart(
    getRoundedBox(halfWidth * 1.48, 0.16, 0.14, 0.035, 3),
    darkTrimMat,
    0,
    deckHeight - 0.09,
    rearZAt(0.45) + 0.045
  );

  for (const side of [-1, 1]) {
    const innerX = side * 0.36;
    const outerX = side * 0.68;
    const rzInner = rearZAt(0.36);
    const rzOuter = rearZAt(0.68);
    const bladeYaw = -side * Math.atan2(Math.max(0.01, rzOuter - rzInner), 0.32);

    // Flush-seated dark optical housing behind each hypercar LED tail blade
    addPart(
      getRoundedBox(0.56, 0.095, 0.14, 0.025, 2),
      carbonMat,
      (innerX + outerX) * 0.5,
      deckHeight - 0.09,
      (rzInner + rzOuter) * 0.5 + 0.045,
      0,
      bladeYaw,
      0
    );
    addPart(
      getRoundedBox(0.52, 0.042, 0.08, 0.014, 2),
      tlMat,
      (innerX + outerX) * 0.5,
      deckHeight - 0.09,
      (rzInner + rzOuter) * 0.5 + 0.004,
      0,
      bladeYaw,
      0
    );

    // Recessed Aerodynamic Headlight Socket + Boomerang LED DRL Signature anchored into nose fender
    const hlX = 0.66;
    const hlZ = frontZAt(hlX);
    addPart(
      getRoundedBox(0.34, 0.12, 0.24, 0.035, 3),
      darkTrimMat,
      side * hlX,
      noseHeight + 0.055,
      hlZ - 0.075,
      0.16,
      side * 0.22,
      0
    );
    addPart(
      getSphere(0.078, 12, 10, 1.15, 0.72, 0.65),
      hlMat,
      side * (hlX - 0.04),
      noseHeight + 0.06,
      hlZ - 0.015,
      0.14,
      side * 0.22,
      0
    );
    const boomGeo = getTorus(0.135, 0.022, 10, 20, Math.PI * 0.92);
    addPart(
      boomGeo,
      chassisId === 'cyber_2099' ? neonMat : hlMat,
      side * hlX,
      noseHeight + 0.058,
      hlZ - 0.012,
      0.18,
      side * 0.24,
      side < 0 ? -0.4 : -2.74
    );
  }

  // Central Formula-1 Rain Light recessed flush into the Rear Carbon Venturi Diffuser
  addPart(
    getRoundedBox(0.12, 0.12, 0.1, 0.025, 2),
    darkTrimMat,
    0,
    0.39,
    rearCenterZ + 0.035
  );
  addPart(
    getRoundedBox(0.085, 0.095, 0.06, 0.018, 2),
    tlMat,
    0,
    0.39,
    rearCenterZ + 0.002
  );
}
