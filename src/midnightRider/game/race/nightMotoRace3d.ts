import * as THREE from 'three';
import { buildDetailedSuperbike3D, SuperbikeRig } from '../moto3d';
import { createSculptedHeadGeometry } from '../sculptedHeadGeometry';
import { evalRoadElevationAt } from '../roadCurve';
import {
  BuiltRaceTrack,
  RACE_PADDOCK_ANCHOR,
  RACE_RIVALS,
} from './nightMotoRaceTracks';
import type { ActiveMotoRaceState, RacePhase } from './nightMotoRaceEngine';

/* ============================================================================
 * MIDNIGHT GP — 3D STARTING PADDOCK, CHEERLEADERS WITH PLACARDS,
 * 6 COLORED RIVAL SUPERBIKES, CHECKPOINT ARCHES, CHICANE KERBS & N2O PADS
 * ============================================================================ */

function makePlacardTexture(
  topLine: string,
  bottomLine: string,
  accentHex: string,
  bgHex = '#0c1326'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Matte dark board (never pure white so zero streetlamp blowout)
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 236);

    // Subtle checkered left/right stripes
    ctx.fillStyle = '#dce4ee';
    for (let row = 0; row < 8; row++) {
      if (row % 2 === 0) {
        ctx.fillRect(18, 18 + row * 27, 18, 27);
        ctx.fillRect(476, 18 + row * 27, 18, 27);
      }
    }

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 40px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLine, 256, 86);

    ctx.fillStyle = '#e5edf6';
    ctx.font = '900 54px Inter, system-ui, sans-serif';
    ctx.fillText(bottomLine, 256, 168);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBannerTexture(
  titleText: string,
  subtitleText: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090e1c';
    ctx.fillRect(0, 0, 1024, 192);

    // Checkered end blocks
    const sq = 24;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 4; c++) {
        const isLight = (r + c) % 2 === 0;
        ctx.fillStyle = isLight ? '#dce4ee' : '#161f33';
        ctx.fillRect(c * sq, r * sq, sq, sq);
        ctx.fillRect(1024 - (c + 1) * sq, r * sq, sq, sq);
      }
    }

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(102, 10, 820, 172);

    ctx.fillStyle = '#e5edf6';
    ctx.font = '900 58px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(titleText, 512, 74);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 30px Inter, system-ui, sans-serif';
    ctx.fillText(subtitleText, 512, 138);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeNumberPlateTexture(numStr: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 116, 116);
    ctx.fillStyle = '#e5edf6';
    ctx.font = '900 70px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface CheerleaderRig {
  root: THREE.Group;
  bodyBounce: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  headPivot: THREE.Group;
  phaseOffset: number;
  baseWorldX: number;
  baseWorldZ: number;
  sideSign: -1 | 1;
}

function buildCheerleaderGirl(
  opts: {
    outfitHex: string;
    trimHex?: string;
    hairHex: string;
    skinHex: string;
    propKind: 'placard' | 'pompoms';
    placardTop?: string;
    placardBottom?: string;
    placardAccent?: string;
    phaseOffset: number;
    sideSign: -1 | 1;
  },
  sharedHeadGeo: THREE.BufferGeometry,
  disposables: Array<{ dispose: () => void }>
): CheerleaderRig {
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.skinHex,
      roughness: 0.65,
      metalness: 0.04,
    })
  );
  const outfitMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.outfitHex,
      roughness: 0.55,
      metalness: 0.08,
    })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.trimHex ?? '#dce4ee',
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.hairHex,
      roughness: 0.62,
      metalness: 0.08,
    })
  );
  const bootMat = track(
    new THREE.MeshStandardMaterial({
      color: '#dce4ee',
      roughness: 0.72,
      metalness: 0.06,
    })
  );
  const darkDetailMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1a202c',
      roughness: 0.6,
      metalness: 0.1,
    })
  );

  const root = new THREE.Group();
  const bodyBounce = new THREE.Group();
  root.add(bodyBounce);

  // Legs + white racing cheer boots
  const thighGeo = track(new THREE.CylinderGeometry(0.056, 0.046, 0.40, 10));
  const calfGeo = track(new THREE.CylinderGeometry(0.045, 0.036, 0.36, 10));
  const bootGeo = track(new THREE.CylinderGeometry(0.048, 0.042, 0.24, 10));
  const footGeo = track(new THREE.BoxGeometry(0.075, 0.048, 0.17));

  for (const sx of [-0.085, 0.085]) {
    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.position.set(sx, 0.68, 0);
    bodyBounce.add(thigh);

    const calf = new THREE.Mesh(calfGeo, skinMat);
    calf.position.set(sx, 0.36, 0);
    bodyBounce.add(calf);

    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(sx, 0.16, 0);
    bodyBounce.add(boot);

    const bootStripe = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10)),
      outfitMat
    );
    bootStripe.position.set(sx, 0.26, 0);
    bodyBounce.add(bootStripe);

    const foot = new THREE.Mesh(footGeo, bootMat);
    foot.position.set(sx, 0.025, 0.035);
    bodyBounce.add(foot);
  }

  // Pleated Cheer Skirt (two layered cones for flared pleated silhouette)
  const skirt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.115, 0.215, 0.27, 16)),
    outfitMat
  );
  skirt.position.set(0, 0.90, 0);
  bodyBounce.add(skirt);

  const skirtStripe = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.195, 0.222, 0.045, 16)),
    trimMat
  );
  skirtStripe.position.set(0, 0.79, 0);
  bodyBounce.add(skirtStripe);

  // Waist & Sporty Cropped Top
  const waist = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.095, 0.11, 0.12, 12)),
    skinMat
  );
  waist.position.set(0, 1.06, 0);
  bodyBounce.add(waist);

  const torso = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.128, 0.102, 0.30, 14)),
    outfitMat
  );
  torso.position.set(0, 1.24, 0);
  bodyBounce.add(torso);

  const chestBand = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.21, 0.055, 0.175)),
    trimMat
  );
  chestBand.position.set(0, 1.26, 0.025);
  bodyBounce.add(chestBand);

  // Neck + Sculpted Head + Ponytail Hair
  const neck = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.044, 0.048, 0.10, 10)),
    skinMat
  );
  neck.position.set(0, 1.43, 0);
  bodyBounce.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.54, 0);
  bodyBounce.add(headPivot);

  const headMesh = new THREE.Mesh(sharedHeadGeo, skinMat);
  headMesh.scale.setScalar(1.06);
  headPivot.add(headMesh);

  // Subtle eye irises & brow definition
  const eyeGeo = track(new THREE.SphereGeometry(0.011, 8, 8));
  for (const ex of [-0.034, 0.034]) {
    const eye = new THREE.Mesh(eyeGeo, darkDetailMat);
    eye.position.set(ex, 0.018, 0.092);
    headPivot.add(eye);
  }

  // Hair cap + high energetic cheerleader ponytail
  const hairCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.106, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.47)),
    hairMat
  );
  hairCap.position.set(0, 0.014, -0.008);
  hairCap.rotation.x = -0.22;
  headPivot.add(hairCap);

  const ponytail = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.055, 0.24, 10)),
    hairMat
  );
  ponytail.position.set(0, 0.03, -0.13);
  ponytail.rotation.x = 2.35;
  headPivot.add(ponytail);

  const hairBow = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.032, 0.012, 6, 12)),
    outfitMat
  );
  hairBow.position.set(0, 0.075, -0.095);
  headPivot.add(hairBow);

  // Arms + Cheer Props (Placard or Pom-Poms)
  const upperArmGeo = track(new THREE.CylinderGeometry(0.034, 0.028, 0.24, 10));
  const foreArmGeo = track(new THREE.CylinderGeometry(0.028, 0.022, 0.22, 10));
  const handGeo = track(new THREE.SphereGeometry(0.032, 8, 8));

  const buildArm = (armX: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(armX, 1.36, 0);

    const upper = new THREE.Mesh(upperArmGeo, skinMat);
    upper.position.set(0, -0.11, 0);
    pivot.add(upper);

    const fore = new THREE.Mesh(foreArmGeo, skinMat);
    fore.position.set(0, -0.28, 0.06);
    fore.rotation.x = -0.45;
    pivot.add(fore);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.37, 0.11);
    pivot.add(hand);

    bodyBounce.add(pivot);
    return pivot;
  };

  const leftArmPivot = buildArm(-0.155);
  const rightArmPivot = buildArm(0.155);

  if (opts.propKind === 'placard') {
    // Both arms raised holding a crisp Race Placard above shoulders!
    leftArmPivot.rotation.set(-2.35, 0, -0.28);
    rightArmPivot.rotation.set(-2.35, 0, 0.28);

    const placardGroup = new THREE.Group();
    placardGroup.position.set(0, 1.88, 0.16);
    bodyBounce.add(placardGroup);

    const poleGeo = track(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 8));
    const poleMat = darkDetailMat;
    for (const px of [-0.36, 0.36]) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(px, -0.18, 0);
      placardGroup.add(pole);
    }

    const placardTex = track(
      makePlacardTexture(
        opts.placardTop ?? 'MIDNIGHT GP',
        opts.placardBottom ?? '3 · 2 · 1 · GO!',
        opts.placardAccent ?? opts.outfitHex
      )
    );
    const boardGeo = track(new THREE.BoxGeometry(0.96, 0.48, 0.032));
    const boardMat = track(
      new THREE.MeshStandardMaterial({
        map: placardTex,
        emissiveMap: placardTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.42,
        roughness: 0.68,
        metalness: 0.04,
      })
    );
    const board = new THREE.Mesh(boardGeo, boardMat);
    placardGroup.add(board);
  } else {
    // Pom-poms on both hands!
    leftArmPivot.rotation.set(-1.95, 0, -0.45);
    rightArmPivot.rotation.set(-1.95, 0, 0.45);

    const pomMatMain = track(
      new THREE.MeshStandardMaterial({
        color: opts.outfitHex,
        emissive: new THREE.Color(opts.outfitHex),
        emissiveIntensity: 0.28,
        roughness: 0.5,
      })
    );
    const pomMatTrim = trimMat;
    const pomCoreGeo = track(new THREE.IcosahedronGeometry(0.11, 1));
    const pomRibbonGeo = track(new THREE.BoxGeometry(0.028, 0.19, 0.028));

    for (const pivot of [leftArmPivot, rightArmPivot]) {
      const pom = new THREE.Group();
      pom.position.set(0, -0.39, 0.12);
      const core = new THREE.Mesh(pomCoreGeo, pomMatMain);
      pom.add(core);
      for (let k = 0; k < 6; k++) {
        const rib = new THREE.Mesh(pomRibbonGeo, k % 2 === 0 ? pomMatTrim : pomMatMain);
        rib.rotation.set((k * 1.1) % 3, (k * 0.7) % 3, k * 0.52);
        pom.add(rib);
      }
      pivot.add(pom);
    }
  }

  return {
    root,
    bodyBounce,
    leftArmPivot,
    rightArmPivot,
    headPivot,
    phaseOffset: opts.phaseOffset,
    baseWorldX: 0,
    baseWorldZ: 0,
    sideSign: opts.sideSign,
  };
}

export interface PermanentPaddockRig {
  rootGroup: THREE.Group;
  update: (elapsedSec: number, countdownLitCount: number, isGoGreen: boolean) => void;
  dispose: () => void;
}

/**
 * Permanent Illuminated Starting Paddock Arch on Central Avenue (0, -216)
 * so the player sees the iconic Midnight GP quest landmark in the open world!
 */
export function createPermanentPaddockRig(): PermanentPaddockRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const rootGroup = new THREE.Group();
  const baseY = evalRoadElevationAt(RACE_PADDOCK_ANCHOR.worldX, RACE_PADDOCK_ANCHOR.worldZ);
  rootGroup.position.set(RACE_PADDOCK_ANCHOR.worldX, baseY, RACE_PADDOCK_ANCHOR.worldZ);
  rootGroup.rotation.y = RACE_PADDOCK_ANCHOR.headingYaw;

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.45,
      metalness: 0.55,
    })
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: new THREE.Color('#a855f7'),
      emissiveIntensity: 0.58,
      roughness: 0.35,
    })
  );
  const cyanMat = track(
    new THREE.MeshStandardMaterial({
      color: '#06b6d4',
      emissive: new THREE.Color('#06b6d4'),
      emissiveIntensity: 0.55,
      roughness: 0.35,
    })
  );

  // Clearance 6.3m above asphalt so tall buses & trucks drive cleanly under!
  const archClearanceY = 6.3;
  const colSpanX = 14.35;

  const colGeo = track(new THREE.BoxGeometry(0.68, archClearanceY + 1.2, 0.85));
  const stripeGeo = track(new THREE.BoxGeometry(0.74, 0.32, 0.90));
  for (const sx of [-colSpanX, colSpanX]) {
    const col = new THREE.Mesh(colGeo, darkSteelMat);
    col.position.set(sx, (archClearanceY + 1.2) * 0.5, 0);
    rootGroup.add(col);

    for (let h = 0.8; h < archClearanceY; h += 1.45) {
      const band = new THREE.Mesh(stripeGeo, h % 2.9 < 1.5 ? accentMat : cyanMat);
      band.position.set(sx, h, 0);
      rootGroup.add(band);
    }
  }

  // Overhead Gantry Truss + MIDNIGHT GP Checkered Banner
  const beam = new THREE.Mesh(
    track(new THREE.BoxGeometry(colSpanX * 2 + 1.2, 1.35, 1.05)),
    darkSteelMat
  );
  beam.position.set(0, archClearanceY + 0.65, 0);
  rootGroup.add(beam);

  const bannerTex = track(
    makeBannerTexture(
      'MIDNIGHT GP',
      'НОЧНОЙ КУБОК ГОРОДА · [E] ОТКРЫТЬ КВЕСТ',
      '#c084fc'
    )
  );
  const bannerMat = track(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissiveMap: bannerTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.45,
      roughness: 0.62,
    })
  );
  const bannerPlaneGeo = track(new THREE.PlaneGeometry(18.5, 2.2));
  for (const zSide of [-0.55, 0.55]) {
    const sign = new THREE.Mesh(bannerPlaneGeo, bannerMat);
    sign.position.set(0, archClearanceY + 0.65, zSide);
    if (zSide < 0) sign.rotation.y = Math.PI;
    rootGroup.add(sign);
  }

  // 5 Countdown Gantry Light Pods facing Southbound (+Z) approach
  const lightPodsMat: THREE.MeshStandardMaterial[] = [];
  const podHousingGeo = track(new THREE.BoxGeometry(0.75, 0.75, 0.28));
  const podLensGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16));
  podLensGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < 5; i++) {
    const px = (i - 2) * 1.45;
    const housing = new THREE.Mesh(podHousingGeo, darkSteelMat);
    housing.position.set(px, archClearanceY - 0.38, 0.45);
    rootGroup.add(housing);

    const lensMat = track(
      new THREE.MeshStandardMaterial({
        color: '#2d1a22',
        emissive: new THREE.Color('#1f1218'),
        emissiveIntensity: 0.2,
        roughness: 0.35,
      })
    );
    lightPodsMat.push(lensMat);
    const lens = new THREE.Mesh(podLensGeo, lensMat);
    lens.position.set(px, archClearanceY - 0.38, 0.58);
    rootGroup.add(lens);
  }

  // Painted Checkered Start/Finish Ribbon + 7 MotoGP Starting Boxes on Asphalt
  const checkSqGeo = track(new THREE.PlaneGeometry(1.15, 0.85));
  checkSqGeo.rotateX(-Math.PI / 2);
  const checkLightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#cfd8e4',
      roughness: 0.85,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  const checkDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: '#161f30',
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  for (let row = 0; row < 2; row++) {
    for (let col = -11; col <= 11; col++) {
      const isLight = (row + col + 20) % 2 === 0;
      const sq = new THREE.Mesh(checkSqGeo, isLight ? checkLightMat : checkDarkMat);
      sq.position.set(col * 1.15, 0.025, -0.42 + row * 0.85);
      rootGroup.add(sq);
    }
  }

  // Painted U-shaped MotoGP Grid Slot Brackets behind the arch (+Z direction)
  const slotBarLong = track(new THREE.PlaneGeometry(0.14, 1.55));
  slotBarLong.rotateX(-Math.PI / 2);
  const slotBarWide = track(new THREE.PlaneGeometry(1.45, 0.16));
  slotBarWide.rotateX(-Math.PI / 2);
  const gridSlots = [
    { x: -2.8, z: 5.5 },
    { x: 2.8, z: 6.2 },
    { x: -3.0, z: 10.2 },
    { x: 0, z: 12.0 },
    { x: 3.0, z: 13.8 },
    { x: -2.8, z: 18.0 },
    { x: 2.8, z: 18.8 },
  ];
  for (const gs of gridSlots) {
    const front = new THREE.Mesh(slotBarWide, checkLightMat);
    front.position.set(gs.x, 0.026, gs.z - 0.8);
    rootGroup.add(front);
    for (const sideX of [-0.66, 0.66]) {
      const side = new THREE.Mesh(slotBarLong, checkLightMat);
      side.position.set(gs.x + sideX, 0.026, gs.z);
      rootGroup.add(side);
    }
  }

  // 2 Permanent Paddock Sidewalk Hostesses with Signs greeting riders at the Starting Arch
  const headGeo = track(createSculptedHeadGeometry('npc_female'));
  const sidewalkGirls: CheerleaderRig[] = [
    buildCheerleaderGirl(
      {
        outfitHex: '#db2777',
        hairHex: '#e0b467',
        skinHex: '#edc4ab',
        propKind: 'placard',
        placardTop: 'MIDNIGHT GP',
        placardBottom: 'СТАРТ [E]',
        placardAccent: '#f472b6',
        phaseOffset: 0.4,
        sideSign: -1,
      },
      headGeo,
      disposables
    ),
    buildCheerleaderGirl(
      {
        outfitHex: '#0284c7',
        hairHex: '#241c24',
        skinHex: '#e3b89d',
        propKind: 'pompoms',
        phaseOffset: 2.1,
        sideSign: 1,
      },
      headGeo,
      disposables
    ),
  ];

  sidewalkGirls[0].root.position.set(-15.1, 0.18, 3.2);
  sidewalkGirls[0].root.rotation.y = 0.72;
  sidewalkGirls[1].root.position.set(15.1, 0.18, 3.2);
  sidewalkGirls[1].root.rotation.y = -0.72;
  rootGroup.add(sidewalkGirls[0].root);
  rootGroup.add(sidewalkGirls[1].root);

  return {
    rootGroup,
    update: (elapsedSec, countdownLitCount, isGoGreen) => {
      // Update 5 starting lights
      for (let i = 0; i < 5; i++) {
        const mat = lightPodsMat[i];
        if (isGoGreen) {
          mat.color.set('#10b981');
          mat.emissive.set('#10b981');
          mat.emissiveIntensity = 1.05;
        } else if (i < countdownLitCount) {
          mat.color.set('#ef4444');
          mat.emissive.set('#ef4444');
          mat.emissiveIntensity = 1.05;
        } else {
          mat.color.set('#28161d');
          mat.emissive.set('#1a0d12');
          mat.emissiveIntensity = 0.18;
        }
      }

      // Gentle welcoming cheer animation on sidewalk paddock girls
      for (const girl of sidewalkGirls) {
        const t = elapsedSec * 3.4 + girl.phaseOffset;
        girl.bodyBounce.position.y = Math.abs(Math.sin(t)) * 0.045;
        girl.headPivot.rotation.z = Math.sin(t * 0.5) * 0.07;
        girl.leftArmPivot.rotation.z = -0.35 + Math.sin(t * 1.4) * 0.18;
        girl.rightArmPivot.rotation.z = 0.35 - Math.sin(t * 1.4 + 0.5) * 0.18;
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface ActiveRaceSceneRig {
  rootGroup: THREE.Group;
  update: (state: ActiveMotoRaceState, elapsedSec: number, dt: number) => void;
  dispose: () => void;
}

/**
 * Full Active Race 3D Rig:
 * - 4 Grid Cheerleader Girls waving placards & pom-poms alongside the 7-bike grid
 * - 6 Colored Rival Superbikes + racing number plates
 * - Checkpoint Gate Pylons & Overhead Checkered / Accent Ribbons
 * - Matte FIA Chicane Kerbs, Hairpin Tire Barriers & Median Dividers
 * - Road N2O Boost Pads
 */
export function createActiveRaceSceneRig(
  trackData: BuiltRaceTrack,
  initialState: ActiveMotoRaceState
): ActiveRaceSceneRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const rootGroup = new THREE.Group();

  // 1. 4 Grid Cheerleader Girls with Race Stage Placards flanking the Start Grid!
  const femaleHeadGeo = track(createSculptedHeadGeometry('npc_female'));
  const cheerDefs: Array<{
    latM: number;
    backM: number;
    yawOffset: number;
    outfitHex: string;
    hairHex: string;
    skinHex: string;
    propKind: 'placard' | 'pompoms';
    placardTop?: string;
    placardBottom?: string;
  }> = [
    {
      latM: -5.4,
      backM: 10,
      yawOffset: 1.05,
      outfitHex: '#e11d48',
      hairHex: '#d8ab60',
      skinHex: '#edc4ab',
      propKind: 'placard',
      placardTop: `ЭТАП ${initialState.stageNumber}/5`,
      placardBottom: 'MIDNIGHT GP',
    },
    {
      latM: 5.4,
      backM: 10,
      yawOffset: -1.05,
      outfitHex: '#06b6d4',
      hairHex: '#1f1b24',
      skinHex: '#e5b89c',
      propKind: 'placard',
      placardTop: 'ГОТОВЫ?',
      placardBottom: '3 · 2 · 1 · ГАЗ!',
    },
    {
      latM: -5.8,
      backM: 17,
      yawOffset: 0.9,
      outfitHex: '#a855f7',
      hairHex: '#6b3e26',
      skinHex: '#f0cbb4',
      propKind: 'pompoms',
    },
    {
      latM: 5.8,
      backM: 17,
      yawOffset: -0.9,
      outfitHex: '#f59e0b',
      hairHex: '#9a4124',
      skinHex: '#e6bda3',
      propKind: 'pompoms',
    },
  ];

  const gridCheerleaders: CheerleaderRig[] = [];
  cheerDefs.forEach((cd, idx) => {
    const s = Math.max(0, trackData.totalLengthM - cd.backM);
    const smp =
      trackData.samples[
        Math.floor((s / trackData.totalLengthM) * trackData.samples.length) %
          trackData.samples.length
      ];
    const rightX = -smp.tz;
    const rightZ = smp.tx;
    const wx = smp.x + rightX * cd.latM;
    const wz = smp.z + rightZ * cd.latM;
    const wy = evalRoadElevationAt(wx, wz);

    const rig = buildCheerleaderGirl(
      {
        outfitHex: cd.outfitHex,
        hairHex: cd.hairHex,
        skinHex: cd.skinHex,
        propKind: cd.propKind,
        placardTop: cd.placardTop,
        placardBottom: cd.placardBottom,
        placardAccent: initialState.accentHex,
        phaseOffset: idx * 1.25,
        sideSign: cd.latM < 0 ? -1 : 1,
      },
      femaleHeadGeo,
      disposables
    );
    rig.baseWorldX = wx;
    rig.baseWorldZ = wz;
    rig.root.position.set(wx, wy, wz);
    rig.root.rotation.y = trackData.startLineYaw + cd.yawOffset;
    rootGroup.add(rig.root);
    gridCheerleaders.push(rig);
  });

  // 2. 6 Colored Rival Superbikes + Fairing Number Badges
  const rivalRigMap = new Map<string, SuperbikeRig>();
  const badgeGeo = track(new THREE.PlaneGeometry(0.28, 0.28));

  for (const rSpec of RACE_RIVALS) {
    const bikeRig = buildDetailedSuperbike3D(rSpec.bodyHex, rSpec.neonHex, {
      suitPrimaryHex: rSpec.suitPrimaryHex,
      suitAccentHex: rSpec.suitAccentHex,
      helmetShellHex: rSpec.helmetShellHex,
      helmetAccentHex: rSpec.helmetAccentHex,
    });

    // Attach crisp visible racing number plate above rear tail cowl facing trailing player
    const plateTex = track(makeNumberPlateTexture(rSpec.number, rSpec.neonHex));
    const plateMat = track(
      new THREE.MeshStandardMaterial({
        map: plateTex,
        emissiveMap: plateTex,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0.35,
        roughness: 0.55,
        side: THREE.DoubleSide,
      })
    );
    const tailPlate = new THREE.Mesh(badgeGeo, plateMat);
    tailPlate.position.set(0, 1.38, 0.92);
    tailPlate.rotation.x = -0.25;
    bikeRig.rootGroup.add(tailPlate);

    rootGroup.add(bikeRig.rootGroup);
    rivalRigMap.set(rSpec.id, bikeRig);
  }

  // 3. Checkpoint Gates (Twin Pylons + High Non-Blocking Ribbon Bar)
  const gatePylonGeo = track(new THREE.CylinderGeometry(0.22, 0.30, 5.2, 10));
  const gateBeamGeo = track(new THREE.BoxGeometry(19.6, 0.32, 0.36));

  interface GateVisualEntry {
    group: THREE.Group;
    mat: THREE.MeshStandardMaterial;
    beam: THREE.Mesh;
    isFinishGate: boolean;
  }
  const gateVisuals: GateVisualEntry[] = [];

  for (let i = 0; i < trackData.checkpoints.length; i++) {
    const cp = trackData.checkpoints[i];
    const isFinish = i === trackData.checkpoints.length - 1;
    const gGroup = new THREE.Group();
    gGroup.position.set(cp.worldX, cp.worldY, cp.worldZ);
    gGroup.rotation.y = cp.yaw;

    const gMat = track(
      new THREE.MeshStandardMaterial({
        color: isFinish ? '#f59e0b' : trackData.spec.accentHex,
        emissive: new THREE.Color(isFinish ? '#f59e0b' : trackData.spec.accentHex),
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.42,
        roughness: 0.35,
      })
    );

    for (const px of [-9.6, 9.6]) {
      const pylon = new THREE.Mesh(gatePylonGeo, gMat);
      pylon.position.set(px, 2.6, 0);
      gGroup.add(pylon);
    }
    const beam = new THREE.Mesh(gateBeamGeo, gMat);
    beam.position.set(0, 5.05, 0);
    gGroup.add(beam);

    rootGroup.add(gGroup);
    gateVisuals.push({ group: gGroup, mat: gMat, beam, isFinishGate: isFinish });
  }

  // 4. FIA Matte Chicane Kerbs, Hairpin Tire Barriers & Median Dividers
  const kerbRedMat = track(
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.82, metalness: 0.04 })
  );
  const kerbWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: '#dce4ee', roughness: 0.84, metalness: 0.04 })
  );
  const barrierTireMat = track(
    new THREE.MeshStandardMaterial({ color: '#1b202b', roughness: 0.88, metalness: 0.06 })
  );
  const barrierCapMat = track(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: new THREE.Color('#ef4444'),
      emissiveIntensity: 0.25,
      roughness: 0.72,
    })
  );

  const kerbSegGeo = track(new THREE.BoxGeometry(0.95, 0.14, 1.45));
  const tireStackGeo = track(new THREE.CylinderGeometry(0.46, 0.48, 0.86, 12));
  const medianGeo = track(new THREE.BoxGeometry(0.55, 0.42, 8.8));

  for (const k of trackData.kerbs) {
    const kGroup = new THREE.Group();
    kGroup.position.set(k.worldX, k.worldY, k.worldZ);
    kGroup.rotation.y = k.yaw;

    if (k.kind === 'chicane_kerb') {
      const segs = Math.max(3, Math.round(k.lengthM / 1.45));
      for (let s = 0; s < segs; s++) {
        const m = new THREE.Mesh(kerbSegGeo, s % 2 === 0 ? kerbRedMat : kerbWhiteMat);
        m.position.set(0, 0.07, (s - (segs - 1) * 0.5) * 1.45);
        kGroup.add(m);
      }
    } else if (k.kind === 'hairpin_barrier') {
      for (const zOff of [-1.2, 0, 1.2]) {
        const tire = new THREE.Mesh(tireStackGeo, barrierTireMat);
        tire.position.set(0, 0.43, zOff);
        kGroup.add(tire);
        const cap = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.47, 0.47, 0.14, 12)),
          Math.round(zOff) === 0 ? kerbWhiteMat : barrierCapMat
        );
        cap.position.set(0, 0.82, zOff);
        kGroup.add(cap);
      }
    } else {
      // median_divider
      const med = new THREE.Mesh(medianGeo, barrierTireMat);
      med.position.set(0, 0.21, 0);
      kGroup.add(med);
      const topStripe = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.57, 0.10, 8.8)),
        barrierCapMat
      );
      topStripe.position.set(0, 0.39, 0);
      kGroup.add(topStripe);
    }

    rootGroup.add(kGroup);
  }

  // 5. Road Nitro N2O Boost Pads
  const boostFrameGeo = track(new THREE.BoxGeometry(3.2, 0.03, 5.4));
  const boostFrameMat = track(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 })
  );
  const boostChevMat = track(
    new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: new THREE.Color('#22d3ee'),
      emissiveIntensity: 0.85,
      roughness: 0.35,
    })
  );
  const chevBarGeo = track(new THREE.BoxGeometry(1.35, 0.04, 0.34));
  const boostChevrons: THREE.Group[] = [];

  for (const pad of trackData.boostPads) {
    const pGroup = new THREE.Group();
    pGroup.position.set(pad.worldX, pad.worldY + 0.02, pad.worldZ);
    pGroup.rotation.y = pad.yaw;

    const frame = new THREE.Mesh(boostFrameGeo, boostFrameMat);
    pGroup.add(frame);

    const chevGroup = new THREE.Group();
    for (let c = 0; c < 3; c++) {
      const cz = 1.4 - c * 1.4;
      const leftBar = new THREE.Mesh(chevBarGeo, boostChevMat);
      leftBar.position.set(-0.5, 0.02, cz);
      leftBar.rotation.y = -0.52;
      chevGroup.add(leftBar);

      const rightBar = new THREE.Mesh(chevBarGeo, boostChevMat);
      rightBar.position.set(0.5, 0.02, cz);
      rightBar.rotation.y = 0.52;
      chevGroup.add(rightBar);
    }
    pGroup.add(chevGroup);
    boostChevrons.push(chevGroup);
    rootGroup.add(pGroup);
  }

  const stepCheerleaders = (
    phase: RacePhase,
    raceElapsedSec: number,
    globalTimeSec: number,
    dt: number
  ) => {
    for (const girl of gridCheerleaders) {
      // After race launches and 11 seconds pass, gently glide grid girls onto sidewalk so Lap 2/3 bikes never clip them!
      const moveAwayT =
        phase === 'racing' && raceElapsedSec > 8
          ? Math.min(1, (raceElapsedSec - 8) / 3.5)
          : 0;
      const rightX = -Math.cos(trackData.startLineYaw);
      const rightZ = Math.sin(trackData.startLineYaw);
      // Push outward toward sidewalk edge (±14.8m)
      const extraOut = moveAwayT * 9.2 * girl.sideSign;
      girl.root.position.x = girl.baseWorldX + rightX * extraOut;
      girl.root.position.z = girl.baseWorldZ + rightZ * extraOut;

      const animSpeed = phase === 'countdown' ? 6.8 : 4.2;
      const t = globalTimeSec * animSpeed + girl.phaseOffset;
      girl.bodyBounce.position.y = Math.abs(Math.sin(t)) * (phase === 'countdown' ? 0.085 : 0.045);
      girl.headPivot.rotation.z = Math.sin(t * 0.5) * 0.09;
      girl.leftArmPivot.rotation.x =
        (phase === 'countdown' ? -2.45 : -2.1) + Math.sin(t * 1.2) * 0.22;
      girl.rightArmPivot.rotation.x =
        (phase === 'countdown' ? -2.45 : -2.1) + Math.cos(t * 1.2) * 0.22;
    }
    void dt;
  };

  // Initialize starting poses on frame 0
  for (const r of initialState.rivals) {
    const rig = rivalRigMap.get(r.spec.id);
    if (rig) {
      rig.rootGroup.position.set(r.worldX, r.worldY, r.worldZ);
      rig.rootGroup.rotation.y = r.yaw;
      rig.updateVisuals({
        speedKmh: 0,
        steerAngle: 0,
        pitchAngle: 0,
        altitudeMeters: 0,
        isBoosting: false,
        timeSec: 0,
        dt: 0.016,
      });
    }
  }

  return {
    rootGroup,
    update: (state, elapsedSec, dt) => {
      // 1. Cheerleaders choreography
      stepCheerleaders(state.phase, state.elapsedRaceSec, elapsedSec, dt);

      // 2. Rival 3D bikes transforms & articulated rider leans
      for (const r of state.rivals) {
        const rig = rivalRigMap.get(r.spec.id);
        if (!rig) continue;
        rig.rootGroup.position.set(r.worldX, r.worldY, r.worldZ);
        rig.rootGroup.rotation.y = r.yaw;
        rig.updateVisuals({
          speedKmh: r.speedKmh,
          steerAngle: r.leanAngle,
          pitchAngle: 0,
          altitudeMeters: 0,
          isBoosting: r.isBoosting,
          timeSec: elapsedSec,
          dt,
        });
      }

      // 3. Highlight active next checkpoint + next preview checkpoint
      const totalGates = gateVisuals.length;
      const nextIdx = state.nextCheckpointIndex;
      const previewIdx = totalGates > 0 ? (nextIdx + 1) % totalGates : -1;

      for (let i = 0; i < totalGates; i++) {
        const gv = gateVisuals[i];
        const isCurrent = i === nextIdx && !state.playerFinished;
        const isPreview = i === previewIdx && !state.playerFinished;
        if (isCurrent) {
          gv.group.visible = true;
          gv.mat.opacity = 0.72 + Math.sin(elapsedSec * 7) * 0.14;
          gv.mat.emissiveIntensity = 0.92;
          gv.beam.scale.set(1, 1.35, 1.35);
        } else if (isPreview || gv.isFinishGate) {
          gv.group.visible = true;
          gv.mat.opacity = gv.isFinishGate ? 0.55 : 0.28;
          gv.mat.emissiveIntensity = gv.isFinishGate ? 0.52 : 0.30;
          gv.beam.scale.set(1, 1, 1);
        } else {
          gv.group.visible = false;
        }
      }

      // 4. Pulse N2O boost pad chevrons subtly
      boostChevMat.emissiveIntensity = 0.65 + Math.sin(elapsedSec * 5.2) * 0.25;
      for (const cg of boostChevrons) {
        cg.position.z = -((elapsedSec * 2.2) % 0.65);
      }
    },
    dispose: () => {
      for (const rig of rivalRigMap.values()) {
        rig.dispose();
      }
      rivalRigMap.clear();
      disposables.forEach((d) => d.dispose());
    },
  };
}
