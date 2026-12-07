import * as THREE from 'three';
import {
  PlayerBagId,
  PlayerBeltId,
  PlayerChainId,
  PlayerShoesId,
  PLAYER_BAGS,
  PLAYER_BELTS,
  PLAYER_CHAINS,
  PLAYER_SHOES,
} from './types';

function makeRoundedBox(
  w: number,
  h: number,
  d: number,
  radius?: number,
  segs = 2,
  track?: <T extends { dispose: () => void }>(item: T) => T
): THREE.BufferGeometry {
  const maxR = Math.min(w, h, d) * 0.45;
  const r = Math.min(maxR, radius ?? Math.min(w, h, d) * 0.28);
  const geo = new THREE.BoxGeometry(w, h, d, segs * 2, segs * 2, segs * 2);
  const pos = geo.attributes.position;
  const ix = Math.max(0.001, w * 0.5 - r);
  const iy = Math.max(0.001, h * 0.5 - r);
  const iz = Math.max(0.001, d * 0.5 - r);
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(
      Math.max(-ix, Math.min(ix, v.x)),
      Math.max(-iy, Math.min(iy, v.y)),
      Math.max(-iz, Math.min(iz, v.z))
    );
    v.sub(c);
    const len = v.length();
    if (len > 0.00001) v.multiplyScalar(r / len);
    v.add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return track ? track(geo) : geo;
}

export function createShoeBrandBadgeTexture(
  brandText: string,
  bgHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 64);

    // Subtle fabric grain
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < 64; y += 3) {
      ctx.fillRect(0, y, 128, 1);
    }

    // Dynamic swoosh / speed stripe
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(10, 46);
    ctx.quadraticCurveTo(54, 48, 118, 16);
    ctx.quadraticCurveTo(66, 34, 18, 36);
    ctx.closePath();
    ctx.fill();

    // Brand monogram
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(brandText.slice(0, 8), 64, 22);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBagLabelTexture(title: string, bgHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 56);
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 64, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface WearableBagRig {
  rootGroup: THREE.Group;
  setMode: (mode: 'worn' | 'dropped') => void;
  setBagId: (bagId: PlayerBagId) => void;
  dispose: () => void;
}

/**
 * Builds all 5 swappable bag silhouettes (crossbody slings, hip barsetka, messenger, mini-backpack)
 * with smooth switching between carried-on-body straps and upright resting-on-floor mode.
 */
export function buildWearableBagRig(): WearableBagRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const rootGroup = new THREE.Group();

  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.62,
      metalness: 0.08,
      clearcoat: 0.14,
      envMapIntensity: 0.6,
    })
  );
  const flapMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.56,
      metalness: 0.1,
      envMapIntensity: 0.65,
    })
  );
  const strapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const hardwareMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe4f0,
      metalness: 0.88,
      roughness: 0.2,
      envMapIntensity: 1.8,
    })
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.38,
      metalness: 0.18,
    })
  );
  const patchTex = track(createBagLabelTexture('URBAN', '#0f172a', '#38bdf8'));
  const patchMat = track(
    new THREE.MeshStandardMaterial({
      map: patchTex,
      roughness: 0.5,
      metalness: 0.1,
    })
  );

  // 1. Crossbody Sling Group (chest pack + diagonal chest strap when worn; curled strap when dropped)
  const slingGroup = new THREE.Group();
  const slingBodyGroup = new THREE.Group();
  const slingWornStraps = new THREE.Group();
  const slingDroppedStraps = new THREE.Group();
  slingGroup.add(slingBodyGroup, slingWornStraps, slingDroppedStraps);

  const slingMain = new THREE.Mesh(makeRoundedBox(0.19, 0.115, 0.068, 0.022, 2, track), bodyMat);
  const slingFrontPocket = new THREE.Mesh(makeRoundedBox(0.15, 0.072, 0.024, 0.012, 2, track), flapMat);
  slingFrontPocket.position.set(0, -0.008, 0.032);
  const slingZip = new THREE.Mesh(makeRoundedBox(0.14, 0.009, 0.008, 0.003, 1, track), hardwareMat);
  slingZip.position.set(0, 0.032, 0.036);
  const slingAccentZip = new THREE.Mesh(makeRoundedBox(0.024, 0.008, 0.01, 0.002, 1, track), accentMat);
  slingAccentZip.position.set(0.055, 0.032, 0.041);
  const slingBadge = new THREE.Mesh(track(new THREE.PlaneGeometry(0.044, 0.022)), patchMat);
  slingBadge.position.set(-0.042, -0.01, 0.046);
  slingBodyGroup.add(slingMain, slingFrontPocket, slingZip, slingAccentZip, slingBadge);

  // Worn crossbody diagonal strap curve around torso
  const slingStrapCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.09, 0.02, 0.0),
      new THREE.Vector3(-0.145, 0.09, -0.02),
      new THREE.Vector3(-0.09, 0.165, -0.145),
      new THREE.Vector3(0.07, 0.02, -0.155),
      new THREE.Vector3(0.145, -0.12, -0.04),
      new THREE.Vector3(0.09, -0.04, 0.01),
    ],
    true
  );
  const slingStrapGeo = track(new THREE.TubeGeometry(slingStrapCurve, 32, 0.014, 6, true));
  slingStrapGeo.scale(1.0, 1.0, 0.65);
  const slingStrapMesh = new THREE.Mesh(slingStrapGeo, strapMat);
  const slingBuckle = new THREE.Mesh(makeRoundedBox(0.034, 0.024, 0.014, 0.004, 1, track), hardwareMat);
  slingBuckle.position.set(-0.11, 0.11, 0.015);
  slingBuckle.rotation.z = 0.62;
  slingWornStraps.add(slingStrapMesh, slingBuckle);

  // Dropped coiled strap resting beside sling
  const slingDropCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.09, 0.01, 0.0),
    new THREE.Vector3(-0.14, -0.042, -0.03),
    new THREE.Vector3(-0.02, -0.05, -0.08),
    new THREE.Vector3(0.12, -0.044, -0.04),
    new THREE.Vector3(0.09, 0.005, 0.0),
  ]);
  const slingDropStrapMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(slingDropCurve, 20, 0.012, 6, false)),
    strapMat
  );
  slingDroppedStraps.add(slingDropStrapMesh);

  // 2. Barsetka Noir (compact luxury hand/waist clutch pouch)
  const barsetkaGroup = new THREE.Group();
  const barBody = new THREE.Mesh(makeRoundedBox(0.068, 0.125, 0.185, 0.018, 2, track), bodyMat);
  const barFlap = new THREE.Mesh(makeRoundedBox(0.074, 0.072, 0.188, 0.014, 2, track), flapMat);
  barFlap.position.set(0.002, 0.026, 0);
  const barClasp = new THREE.Mesh(makeRoundedBox(0.012, 0.026, 0.034, 0.003, 1, track), hardwareMat);
  barClasp.position.set(0.04, -0.004, 0);
  const barZip = new THREE.Mesh(makeRoundedBox(0.012, 0.01, 0.16, 0.003, 1, track), hardwareMat);
  barZip.position.set(0, 0.063, 0);
  const barWristStrap = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.036, 0.0065, 6, 16)),
    strapMat
  );
  barWristStrap.position.set(0, 0.02, -0.105);
  barWristStrap.rotation.y = Math.PI * 0.5;
  barsetkaGroup.add(barBody, barFlap, barClasp, barZip, barWristStrap);

  // 3. Messenger Olive (compact shoulder/hip crossbody bag)
  const messengerGroup = new THREE.Group();
  const msgBodyGroup = new THREE.Group();
  const msgWornStraps = new THREE.Group();
  const msgDroppedStraps = new THREE.Group();
  messengerGroup.add(msgBodyGroup, msgWornStraps, msgDroppedStraps);

  const msgBody = new THREE.Mesh(makeRoundedBox(0.082, 0.21, 0.25, 0.02, 2, track), bodyMat);
  const msgFlap = new THREE.Mesh(makeRoundedBox(0.088, 0.135, 0.256, 0.018, 2, track), flapMat);
  msgFlap.position.set(0.004, 0.038, 0);
  for (const bz of [-0.062, 0.062]) {
    const bStrap = new THREE.Mesh(makeRoundedBox(0.016, 0.12, 0.022, 0.004, 1, track), strapMat);
    bStrap.position.set(0.046, 0.02, bz);
    const bBuckle = new THREE.Mesh(makeRoundedBox(0.014, 0.024, 0.026, 0.003, 1, track), hardwareMat);
    bBuckle.position.set(0.048, -0.025, bz);
    msgBodyGroup.add(bStrap, bBuckle);
  }
  const msgPatch = new THREE.Mesh(track(new THREE.PlaneGeometry(0.052, 0.026)), patchMat);
  msgPatch.position.set(0.049, 0.045, 0);
  msgPatch.rotation.y = Math.PI * 0.5;
  msgBodyGroup.add(msgBody, msgFlap, msgPatch);

  // Worn crossbody messenger strap reaching opposite shoulder
  const msgStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.09, 0.095),
    new THREE.Vector3(-0.08, 0.38, 0.125),
    new THREE.Vector3(-0.28, 0.55, 0.04),
    new THREE.Vector3(-0.29, 0.54, -0.08),
    new THREE.Vector3(-0.09, 0.35, -0.125),
    new THREE.Vector3(0, 0.09, -0.095),
  ]);
  msgWornStraps.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(msgStrapCurve, 28, 0.015, 6, false)), strapMat)
  );
  const msgDropCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.09, 0.095),
    new THREE.Vector3(0.06, -0.09, 0.13),
    new THREE.Vector3(0.11, -0.095, 0.0),
    new THREE.Vector3(0.06, -0.09, -0.13),
    new THREE.Vector3(0, 0.09, -0.095),
  ]);
  msgDroppedStraps.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(msgDropCurve, 18, 0.012, 6, false)), strapMat)
  );

  // 4. Mini Backpack Navy (compact urban backpack with padded shoulder straps)
  const miniPackGroup = new THREE.Group();
  const packBodyGroup = new THREE.Group();
  const packWornStraps = new THREE.Group();
  const packDroppedStraps = new THREE.Group();
  miniPackGroup.add(packBodyGroup, packWornStraps, packDroppedStraps);

  const packMain = new THREE.Mesh(makeRoundedBox(0.22, 0.275, 0.11, 0.032, 2, track), bodyMat);
  const packFront = new THREE.Mesh(makeRoundedBox(0.175, 0.155, 0.048, 0.02, 2, track), flapMat);
  packFront.position.set(0, -0.038, -0.055);
  const packPiping = new THREE.Mesh(makeRoundedBox(0.178, 0.01, 0.05, 0.004, 1, track), accentMat);
  packPiping.position.set(0, 0.038, -0.056);
  const packZip = new THREE.Mesh(makeRoundedBox(0.13, 0.009, 0.012, 0.003, 1, track), hardwareMat);
  packZip.position.set(0, 0.025, -0.082);
  const packHandle = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.028, 0.008, 6, 14, Math.PI)),
    strapMat
  );
  packHandle.position.set(0, 0.138, 0.01);
  const packBadge = new THREE.Mesh(track(new THREE.PlaneGeometry(0.048, 0.024)), patchMat);
  packBadge.position.set(0, -0.045, -0.081);
  packBadge.rotation.y = Math.PI;
  packBodyGroup.add(packMain, packFront, packPiping, packZip, packHandle, packBadge);

  for (const sSide of [-1, 1] as Array<-1 | 1>) {
    const pCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sSide * 0.068, 0.105, 0.048),
      new THREE.Vector3(sSide * 0.108, 0.115, 0.135),
      new THREE.Vector3(sSide * 0.118, -0.01, 0.175),
      new THREE.Vector3(sSide * 0.112, -0.105, 0.085),
      new THREE.Vector3(sSide * 0.082, -0.108, 0.045),
    ]);
    packWornStraps.add(
      new THREE.Mesh(track(new THREE.TubeGeometry(pCurve, 20, 0.013, 6, false)), strapMat)
    );

    const dropPCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sSide * 0.065, 0.10, 0.055),
      new THREE.Vector3(sSide * 0.085, -0.02, 0.065),
      new THREE.Vector3(sSide * 0.072, -0.125, 0.058),
    ]);
    packDroppedStraps.add(
      new THREE.Mesh(track(new THREE.TubeGeometry(dropPCurve, 12, 0.012, 5, false)), strapMat)
    );
  }

  rootGroup.add(slingGroup, barsetkaGroup, messengerGroup, miniPackGroup);

  let currentMode: 'worn' | 'dropped' = 'worn';
  let currentBagId: PlayerBagId = 'none';

  const applyTransformForMode = () => {
    const worn = currentMode === 'worn';
    slingWornStraps.visible = worn;
    slingDroppedStraps.visible = !worn;
    msgWornStraps.visible = worn;
    msgDroppedStraps.visible = !worn;
    packWornStraps.visible = worn;
    packDroppedStraps.visible = !worn;

    slingGroup.visible = currentBagId === 'sling_black' || currentBagId === 'sling_beige';
    barsetkaGroup.visible = currentBagId === 'barsetka_black';
    messengerGroup.visible = currentBagId === 'messenger_olive';
    miniPackGroup.visible = currentBagId === 'mini_pack_navy';

    if (currentBagId === 'none') {
      rootGroup.visible = false;
      return;
    }
    rootGroup.visible = true;

    if (worn) {
      // Positioned cleanly relative to spineThoraxGroup; offsets align snugly with refined torso/hip
      if (slingGroup.visible) {
        slingGroup.position.set(0.014, 0.19, 0.142);
        slingGroup.rotation.set(-0.08, 0.05, 0.56);
      } else if (barsetkaGroup.visible) {
        barsetkaGroup.position.set(-0.145, -0.095, 0.034);
        barsetkaGroup.rotation.set(0.04, 0.14, 0.08);
      } else if (messengerGroup.visible) {
        messengerGroup.position.set(0.172, -0.142, -0.01);
        messengerGroup.rotation.set(0.04, 0, -0.06);
      } else if (miniPackGroup.visible) {
        miniPackGroup.position.set(0, 0.19, -0.162);
        miniPackGroup.rotation.set(0.04, 0, 0);
      }
    } else {
      // Dropped upright cleanly at groundY = 0!
      if (slingGroup.visible) {
        slingGroup.position.set(0, 0.058, 0);
        slingGroup.rotation.set(0.18, 0, 0);
      } else if (barsetkaGroup.visible) {
        barsetkaGroup.position.set(0, 0.062, 0);
        barsetkaGroup.rotation.set(0, Math.PI * 0.5, 0);
      } else if (messengerGroup.visible) {
        messengerGroup.position.set(0, 0.105, 0);
        messengerGroup.rotation.set(0, -Math.PI * 0.5, 0);
      } else if (miniPackGroup.visible) {
        miniPackGroup.position.set(0, 0.138, 0);
        miniPackGroup.rotation.set(0, Math.PI, 0);
      }
    }
  };

  const setBagId = (bagId: PlayerBagId) => {
    currentBagId = bagId;
    const spec = PLAYER_BAGS.find((b) => b.id === bagId);
    if (spec && bagId !== 'none') {
      bodyMat.color.set(spec.swatchHex);
      const c = new THREE.Color(spec.swatchHex);
      flapMat.color.copy(c).offsetHSL(0, 0, bagId === 'sling_beige' ? -0.08 : 0.06);
      strapMat.color.copy(c).multiplyScalar(0.55);
      accentMat.color.set(spec.accentHex || '#38bdf8');
      hardwareMat.color.set(bagId === 'barsetka_black' ? '#d4af37' : '#dbe4f0');
    }
    applyTransformForMode();
  };

  const setMode = (mode: 'worn' | 'dropped') => {
    currentMode = mode;
    applyTransformForMode();
  };

  setBagId('none');

  return {
    rootGroup,
    setMode,
    setBagId,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export interface CharacterBeltRig {
  group: THREE.Group;
  setBelt: (beltId: PlayerBeltId) => void;
  dispose: () => void;
}

/**
 * 3D Waist Belt + Belt Loops + Metallic Buckle fitted tightly around character hips waist.
 */
export function buildCharacterBeltRig(): CharacterBeltRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  // Sits right at pelvis waistband inside hipsGroup
  group.position.set(0, 0.068, 0);

  const beltMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      roughness: 0.42,
      metalness: 0.12,
      clearcoat: 0.28,
      envMapIntensity: 0.75,
    })
  );
  const buckleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.16,
      envMapIntensity: 2.0,
    })
  );
  const keeperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.5,
      roughness: 0.25,
    })
  );

  // Elliptical extruded/lathed waistband wrapping waist smoothly (rx=0.142, rz=0.106)
  const strapGeo = track(new THREE.CylinderGeometry(0.143, 0.145, 0.036, 26, 1, false));
  strapGeo.scale(1.0, 1.0, 0.755);
  strapGeo.computeVertexNormals();
  group.add(new THREE.Mesh(strapGeo, beltMat));

  // Buckle plate at front (+Z = 0.111)
  const buckleOuter = new THREE.Mesh(makeRoundedBox(0.056, 0.044, 0.012, 0.004, 1, track), buckleMat);
  buckleOuter.position.set(0, 0, 0.111);
  const buckleInner = new THREE.Mesh(makeRoundedBox(0.036, 0.024, 0.014, 0.002, 1, track), beltMat);
  buckleInner.position.set(0, 0, 0.111);
  const buckleProng = new THREE.Mesh(makeRoundedBox(0.02, 0.007, 0.016, 0.002, 1, track), keeperMat);
  buckleProng.position.set(-0.008, 0, 0.112);

  // Belt keeper loops around waist
  const loopAngles = [-0.45, 0.45, -1.65, 1.65, Math.PI];
  for (const ang of loopAngles) {
    const loop = new THREE.Mesh(makeRoundedBox(0.014, 0.042, 0.01, 0.002, 1, track), beltMat);
    loop.position.set(Math.sin(ang) * 0.144, 0, Math.cos(ang) * 0.109);
    loop.rotation.y = ang;
    group.add(loop);
  }
  group.add(buckleOuter, buckleInner, buckleProng);

  const setBelt = (beltId: PlayerBeltId) => {
    if (beltId === 'none') {
      group.visible = false;
      return;
    }
    group.visible = true;
    const spec = PLAYER_BELTS.find((b) => b.id === beltId);
    if (spec) {
      beltMat.color.set(spec.swatchHex);
      buckleMat.color.set(spec.accentHex || '#e2e8f0');
      keeperMat.color.set(beltId === 'tactical' ? '#38bdf8' : spec.accentHex || '#e2e8f0');
      beltMat.roughness = beltId === 'tactical' ? 0.72 : beltId === 'white_chrome' ? 0.24 : 0.42;
      beltMat.clearcoat = beltId === 'tactical' ? 0.05 : 0.35;
    }
  };

  setBelt('none');

  return {
    group,
    setBelt,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export interface FootShoeRig {
  group: THREE.Group;
  setShoeStyle: (shoesId: PlayerShoesId, isMotoPants: boolean, isDressOutfit?: boolean) => void;
  dispose: () => void;
}

/**
 * Multi-style 3D Footwear system supporting MotoGP boots, sculpted AeroRun/Volt running sneakers,
 * Basketball High-Tops, low vulcanized Street Keds, and leather Chelsea boots with ankle gore panels.
 */
export function buildCharacterShoeRig(side: -1 | 1, soleBaseY: number): FootShoeRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();

  const upperMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
      metalness: 0.06,
      clearcoat: 0.22,
      envMapIntensity: 0.75,
    })
  );
  const soleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.65,
      metalness: 0.04,
    })
  );
  const outsoleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.85,
      metalness: 0.08,
    })
  );
  const accentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.45,
    })
  );
  const goreMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const badgeTex = track(createShoeBrandBadgeTexture('AERORUN', '#f8fafc', '#06b6d4'));
  const badgeMat = track(
    new THREE.MeshStandardMaterial({
      map: badgeTex,
      roughness: 0.48,
      metalness: 0.05,
    })
  );

  // 1. Running Sneakers (Sculpted thick athletic foam midsole + rocker toe + mesh vamp + brand wing)
  const runnerGroup = new THREE.Group();
  const runMidsole = new THREE.Mesh(makeRoundedBox(0.092, 0.032, 0.258, 0.012, 2, track), soleMat);
  runMidsole.position.set(0, soleBaseY + 0.018, 0.062);
  const runHeelPod = new THREE.Mesh(makeRoundedBox(0.096, 0.022, 0.09, 0.008, 2, track), accentMat);
  runHeelPod.position.set(0, soleBaseY + 0.015, -0.028);
  const runTread = new THREE.Mesh(makeRoundedBox(0.09, 0.008, 0.25, 0.003, 1, track), outsoleMat);
  runTread.position.set(0, soleBaseY + 0.004, 0.062);

  const runUpper = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.04, 0.125, 6, 14)),
    upperMat
  );
  runUpper.scale.set(1.02, 1.0, 0.74);
  runUpper.rotation.x = Math.PI * 0.5 + 0.1;
  runUpper.position.set(0, soleBaseY + 0.052, 0.072);

  const runToe = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.036, 0.072, 6, 12)),
    upperMat
  );
  runToe.scale.set(1.04, 1.0, 0.62);
  runToe.rotation.x = Math.PI * 0.5 - 0.05;
  runToe.position.set(0, soleBaseY + 0.042, 0.145);

  const runCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.041, 0.014, 8, 16)),
    accentMat
  );
  runCollar.scale.set(0.95, 1.15, 0.9);
  runCollar.rotation.x = Math.PI * 0.5 - 0.12;
  runCollar.position.set(0, soleBaseY + 0.076, -0.012);

  const runSwoosh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.088, 0.038)), badgeMat);
  runSwoosh.position.set(side * 0.044, soleBaseY + 0.048, 0.065);
  runSwoosh.rotation.y = side * Math.PI * 0.5;
  runnerGroup.add(runMidsole, runHeelPod, runTread, runUpper, runToe, runCollar, runSwoosh);

  // 2. Basketball High-Tops (Flat cupsole, padded high ankle shaft, velcro ankle strap, logo patch)
  const hightopGroup = new THREE.Group();
  const htSole = new THREE.Mesh(makeRoundedBox(0.09, 0.026, 0.258, 0.007, 2, track), soleMat);
  htSole.position.set(0, soleBaseY + 0.014, 0.062);
  const htTread = new THREE.Mesh(makeRoundedBox(0.088, 0.006, 0.254, 0.002, 1, track), accentMat);
  htTread.position.set(0, soleBaseY + 0.003, 0.062);
  const htBody = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.041, 0.128, 6, 14)),
    upperMat
  );
  htBody.scale.set(1.02, 1.0, 0.76);
  htBody.rotation.x = Math.PI * 0.5 + 0.06;
  htBody.position.set(0, soleBaseY + 0.048, 0.075);

  const htHighShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.052, 0.05, 0.088, 16)),
    upperMat
  );
  htHighShaft.scale.set(0.92, 1.0, 1.08);
  htHighShaft.position.set(0, soleBaseY + 0.094, -0.006);

  const htStrap = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.05, 0.01, 6, 16)),
    accentMat
  );
  htStrap.scale.set(0.94, 1.12, 0.8);
  htStrap.rotation.x = Math.PI * 0.5;
  htStrap.position.set(0, soleBaseY + 0.118, -0.004);

  const htTongue = new THREE.Mesh(makeRoundedBox(0.052, 0.062, 0.024, 0.008, 1, track), accentMat);
  htTongue.position.set(0, soleBaseY + 0.106, 0.045);
  htTongue.rotation.x = -0.22;

  const htLogo = new THREE.Mesh(track(new THREE.PlaneGeometry(0.074, 0.036)), badgeMat);
  htLogo.position.set(side * 0.046, soleBaseY + 0.086, 0.0);
  htLogo.rotation.y = side * Math.PI * 0.5;
  hightopGroup.add(htSole, htTread, htBody, htHighShaft, htStrap, htTongue, htLogo);

  // 3. Low Urban Keds (Flat vulcanized white foxing sole, shell cap toe, low collar)
  const kedGroup = new THREE.Group();
  const kedSole = new THREE.Mesh(makeRoundedBox(0.086, 0.022, 0.252, 0.006, 2, track), soleMat);
  kedSole.position.set(0, soleBaseY + 0.011, 0.062);
  const kedStripe = new THREE.Mesh(makeRoundedBox(0.088, 0.005, 0.254, 0.002, 1, track), accentMat);
  kedStripe.position.set(0, soleBaseY + 0.018, 0.062);
  const kedToeCap = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.035, 0.05, 6, 12)),
    soleMat
  );
  kedToeCap.scale.set(1.04, 1.0, 0.58);
  kedToeCap.rotation.x = Math.PI * 0.5;
  kedToeCap.position.set(0, soleBaseY + 0.034, 0.15);
  const kedUpper = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.039, 0.115, 6, 14)),
    upperMat
  );
  kedUpper.scale.set(1.0, 1.0, 0.72);
  kedUpper.rotation.x = Math.PI * 0.5 + 0.06;
  kedUpper.position.set(0, soleBaseY + 0.042, 0.062);
  const kedCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.038, 0.01, 6, 14)),
    upperMat
  );
  kedCollar.scale.set(0.95, 1.12, 0.8);
  kedCollar.rotation.x = Math.PI * 0.5 - 0.1;
  kedCollar.position.set(0, soleBaseY + 0.062, -0.012);
  const kedPatch = new THREE.Mesh(track(new THREE.PlaneGeometry(0.062, 0.03)), badgeMat);
  kedPatch.position.set(side * 0.041, soleBaseY + 0.042, 0.055);
  kedPatch.rotation.y = side * Math.PI * 0.5;
  kedGroup.add(kedSole, kedStripe, kedToeCap, kedUpper, kedCollar, kedPatch);

  // 4. Leather Chelsea Boots (Stacked heel, sleek almond leather upper, elastic side gore, pull-tab)
  const chelseaGroup = new THREE.Group();
  const chSole = new THREE.Mesh(makeRoundedBox(0.084, 0.014, 0.256, 0.004, 2, track), outsoleMat);
  chSole.position.set(0, soleBaseY + 0.007, 0.064);
  const chHeel = new THREE.Mesh(makeRoundedBox(0.078, 0.022, 0.072, 0.004, 2, track), outsoleMat);
  chHeel.position.set(0, soleBaseY + 0.011, -0.032);
  const chVamp = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.037, 0.142, 6, 14)),
    upperMat
  );
  chVamp.scale.set(0.96, 1.0, 0.68);
  chVamp.rotation.x = Math.PI * 0.5 + 0.05;
  chVamp.position.set(0, soleBaseY + 0.042, 0.082);
  const chShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.049, 0.047, 0.115, 16)),
    upperMat
  );
  chShaft.scale.set(0.9, 1.0, 1.05);
  chShaft.position.set(0, soleBaseY + 0.086, -0.008);
  for (const gSide of [-1, 1]) {
    const chGore = new THREE.Mesh(makeRoundedBox(0.012, 0.078, 0.044, 0.004, 1, track), goreMat);
    chGore.position.set(gSide * 0.042, soleBaseY + 0.095, -0.006);
    chelseaGroup.add(chGore);
  }
  const chPullTab = new THREE.Mesh(makeRoundedBox(0.014, 0.024, 0.008, 0.002, 1, track), accentMat);
  chPullTab.position.set(0, soleBaseY + 0.148, -0.056);
  chelseaGroup.add(chSole, chHeel, chVamp, chShaft, chPullTab);

  group.add(runnerGroup, hightopGroup, kedGroup, chelseaGroup);

  const badgeCache = new Map<string, THREE.CanvasTexture>();
  badgeCache.set('run_white_cyan', badgeTex);

  const setShoeStyle = (shoesId: PlayerShoesId, isMotoPants: boolean, isDressOutfit = false) => {
    const resolvedId: Exclude<PlayerShoesId, 'auto'> =
      shoesId === 'auto'
        ? isMotoPants
          ? 'moto_gp'
          : isDressOutfit
            ? 'chelsea_black'
            : 'run_white_cyan'
        : shoesId;

    const spec = PLAYER_SHOES.find((s) => s.id === resolvedId) ?? PLAYER_SHOES[1];
    const kind = spec.kind ?? 'runner';

    runnerGroup.visible = kind === 'runner';
    hightopGroup.visible = kind === 'hightop';
    kedGroup.visible = kind === 'ked';
    chelseaGroup.visible = kind === 'chelsea';

    if (kind === 'moto') {
      group.visible = false;
      return;
    }
    group.visible = true;

    upperMat.color.set(spec.swatchHex);
    accentMat.color.set(spec.accentHex || '#38bdf8');

    if (kind === 'chelsea') {
      upperMat.roughness = 0.26;
      upperMat.clearcoat = 0.55;
      goreMat.color.set(resolvedId === 'chelsea_brown' ? '#291d17' : '#18181b');
      outsoleMat.color.set(resolvedId === 'chelsea_brown' ? '#2c1810' : '#0b0e14');
    } else if (kind === 'runner') {
      upperMat.roughness = 0.58;
      upperMat.clearcoat = 0.12;
      soleMat.color.set(resolvedId === 'run_black_volt' ? '#1e293b' : '#f8fafc');
    } else if (kind === 'hightop') {
      upperMat.roughness = 0.34;
      upperMat.clearcoat = 0.35;
      soleMat.color.set(resolvedId === 'hightop_black_gold' ? '#18181b' : '#f8fafc');
    } else {
      upperMat.roughness = 0.7;
      upperMat.clearcoat = 0.08;
      soleMat.color.set('#f8fafc');
    }

    let cachedBadge = badgeCache.get(resolvedId);
    if (!cachedBadge) {
      cachedBadge = track(
        createShoeBrandBadgeTexture(
          spec.brand || 'URBAN',
          spec.swatchHex,
          spec.accentHex || '#38bdf8'
        )
      );
      badgeCache.set(resolvedId, cachedBadge);
    }
    if (badgeMat.map !== cachedBadge) {
      badgeMat.map = cachedBadge;
      badgeMat.needsUpdate = true;
    }
  };

  setShoeStyle('auto', true);

  return {
    group,
    setShoeStyle,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export interface CharacterNeckChainRig {
  group: THREE.Group;
  setChain: (chainId: PlayerChainId, hiddenUnderMoto: boolean) => void;
  dispose: () => void;
}

/**
 * Wearable 3D Neck Chains (thin snake/box chain, heavy Cuban curb links, dog-tag pendant)
 * draped naturally around collarbones and upper chest in spineThoraxGroup space.
 */
export function buildCharacterNeckChainRig(): CharacterNeckChainRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();

  const metalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.14,
      envMapIntensity: 2.35,
    })
  );
  const tagSilencerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.78,
      metalness: 0.08,
    })
  );

  // Drape path in spineThorax space wrapping outside collar rim & onto upper chest
  const thinCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.402, -0.056),
      new THREE.Vector3(-0.056, 0.398, -0.026),
      new THREE.Vector3(-0.072, 0.392, 0.036),
      new THREE.Vector3(-0.054, 0.372, 0.098),
      new THREE.Vector3(-0.028, 0.338, 0.124),
      new THREE.Vector3(0, 0.312, 0.134),
      new THREE.Vector3(0.028, 0.338, 0.124),
      new THREE.Vector3(0.054, 0.372, 0.098),
      new THREE.Vector3(0.072, 0.392, 0.036),
      new THREE.Vector3(0.056, 0.398, -0.026),
    ],
    true
  );

  // 1. Thin chain mesh (silver / gold)
  const thinGroup = new THREE.Group();
  const thinGeo = track(new THREE.TubeGeometry(thinCurve, 44, 0.0026, 8, true));
  thinGroup.add(new THREE.Mesh(thinGeo, metalMat));

  // 2. Heavy Cuban link chain mesh (interlocking flattened curb rings along drape path)
  const cubanGroup = new THREE.Group();
  const cubanCoreGeo = track(new THREE.TubeGeometry(thinCurve, 40, 0.0038, 8, true));
  cubanGroup.add(new THREE.Mesh(cubanCoreGeo, metalMat));
  const linkGeo = track(new THREE.TorusGeometry(0.0062, 0.0026, 6, 12));
  const upAxis = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const linkQuat = new THREE.Quaternion();
  const LINK_COUNT = 28;
  for (let i = 0; i < LINK_COUNT; i++) {
    const u = i / LINK_COUNT;
    const pt = thinCurve.getPointAt(u);
    thinCurve.getTangentAt(u, tangent).normalize();
    const linkMesh = new THREE.Mesh(linkGeo, metalMat);
    linkMesh.position.copy(pt);
    linkQuat.setFromUnitVectors(upAxis, tangent);
    linkMesh.quaternion.copy(linkQuat);
    linkMesh.rotateY(i % 2 === 0 ? 0.42 : -0.42);
    linkMesh.scale.set(1.08, 1.35, 0.62);
    cubanGroup.add(linkMesh);
  }

  // 3. Ball-chain + Brushed Steel Military Dog-Tag Pendant
  const dogtagGroup = new THREE.Group();
  const dogtagChainGeo = track(new THREE.TubeGeometry(thinCurve, 44, 0.0024, 8, true));
  dogtagGroup.add(new THREE.Mesh(dogtagChainGeo, metalMat));
  for (let i = 0; i < 34; i++) {
    const pt = thinCurve.getPointAt(i / 34);
    const bead = new THREE.Mesh(track(new THREE.SphereGeometry(0.0031, 6, 6)), metalMat);
    bead.position.copy(pt);
    dogtagGroup.add(bead);
  }
  const tagBale = new THREE.Mesh(track(new THREE.TorusGeometry(0.0055, 0.0016, 6, 12)), metalMat);
  tagBale.position.set(0, 0.304, 0.136);
  const tagPlate = new THREE.Mesh(makeRoundedBox(0.022, 0.036, 0.0038, 0.003, 1, track), metalMat);
  tagPlate.position.set(0, 0.281, 0.141);
  tagPlate.rotation.x = -0.22;
  const tagRim = new THREE.Mesh(makeRoundedBox(0.0245, 0.0385, 0.0026, 0.0035, 1, track), tagSilencerMat);
  tagRim.position.set(0, 0.281, 0.1398);
  tagRim.rotation.x = -0.22;
  dogtagGroup.add(tagBale, tagRim, tagPlate);

  group.add(thinGroup, cubanGroup, dogtagGroup);

  const setChain = (chainId: PlayerChainId, hiddenUnderMoto: boolean) => {
    if (chainId === 'none' || hiddenUnderMoto) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const spec = PLAYER_CHAINS.find((c) => c.id === chainId);
    const isGold = chainId === 'thin_gold' || chainId === 'cuban_gold';
    metalMat.color.set(
      isGold
        ? chainId === 'cuban_gold'
          ? 0xd4af37
          : 0xfacc15
        : spec?.swatchHex || '#e2e8f0'
    );
    metalMat.roughness = chainId === 'dogtag_silver' ? 0.22 : 0.12;
    metalMat.metalness = 0.94;

    thinGroup.visible = chainId === 'thin_silver' || chainId === 'thin_gold';
    cubanGroup.visible = chainId === 'cuban_silver' || chainId === 'cuban_gold';
    dogtagGroup.visible = chainId === 'dogtag_silver';
  };

  setChain('none', true);

  return {
    group,
    setChain,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
