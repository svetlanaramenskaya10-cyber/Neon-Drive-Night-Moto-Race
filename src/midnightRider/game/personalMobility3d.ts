import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import type { PersonalMobilityId } from './autoBusiness';

export interface PersonalMobilityRig {
  kind: PersonalMobilityId;
  rootGroup: THREE.Group;
  applyPaint: (bodyHex: string, neonHex: string) => void;
  setRiderMounted: (mounted: boolean) => void;
  updateVisuals: (params: {
    speedKmh: number;
    steerAngle: number;
    leanAngle: number;
    pitchAngle: number;
    altitudeMeters: number;
    trickFlipRoll?: number;
    trickSpinYaw?: number;
    trickOlliePitch?: number;
    isGrinding?: boolean;
    isGrabbing?: boolean;
    throttle01?: number;
    timeSec: number;
    dt: number;
  }) => void;
  dispose: () => void;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export function createPersonalMobilityRig(
  kind: PersonalMobilityId,
  initialBodyHex = '#0ea5e9',
  initialNeonHex = '#22d3ee'
): PersonalMobilityRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const rootGroup = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  rootGroup.add(bodyTiltGroup);

  const deckOrChassisGroup = new THREE.Group();
  bodyTiltGroup.add(deckOrChassisGroup);

  const paintMat = track(
    createAdaptivePbrMaterial({
      color: initialBodyHex,
      roughness: 0.24,
      metalness: 0.65,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    })
  );
  const neonMat = track(new THREE.MeshBasicMaterial({ color: initialNeonHex }));
  const darkMetalMat = track(
    createAdaptivePbrMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.8 })
  );
  const chromeMat = track(
    createAdaptivePbrMaterial({ color: '#cbd5e1', roughness: 0.18, metalness: 0.92 })
  );
  const tireMat = track(
    createAdaptivePbrMaterial({ color: '#0b0e14', roughness: 0.88, metalness: 0.08 })
  );
  const seatMat = track(
    createAdaptivePbrMaterial({ color: '#18181b', roughness: 0.72, metalness: 0.12 })
  );
  const gripMat = track(
    createAdaptivePbrMaterial({ color: '#090d16', roughness: 0.96, metalness: 0.02 })
  );
  const headLampMat = track(new THREE.MeshBasicMaterial({ color: '#fef9c3' }));
  const tailLampMat = track(new THREE.MeshBasicMaterial({ color: '#ef4444' }));

  const jacketMat = track(
    createAdaptivePbrMaterial({ color: '#1e293b', roughness: 0.62, metalness: 0.18 })
  );
  const pantsMat = track(
    createAdaptivePbrMaterial({ color: '#0f172a', roughness: 0.78, metalness: 0.08 })
  );
  const helmetMat = track(
    createAdaptivePbrMaterial({ color: initialBodyHex, roughness: 0.2, metalness: 0.55, clearcoat: 0.9 })
  );
  const shoeMat = track(
    createAdaptivePbrMaterial({ color: '#f8fafc', roughness: 0.65, metalness: 0.1 })
  );
  const skinMat = track(
    createAdaptivePbrMaterial({ color: '#f1c27d', roughness: 0.65, metalness: 0.02 })
  );

  const spinWheels: Array<{ mesh: THREE.Object3D; radius: number; steerGroup?: THREE.Group }> = [];
  let steerAssembly: THREE.Group | null = null;
  let suspensionYGroup: THREE.Group | null = null;
  let boardFlipGroup: THREE.Group | null = null;
  let riderGroup: THREE.Group | null = null;
  let riderHeadGroup: THREE.Group | null = null;
  let riderRightLeg: { hip: THREE.Group; knee: THREE.Group; shoe: THREE.Group } | null = null;
  let riderLeftLeg: { hip: THREE.Group; knee: THREE.Group; shoe: THREE.Group } | null = null;
  let riderTorso: THREE.Group | null = null;
  let riderLeftArm: { shoulder: THREE.Group; elbow: THREE.Group } | null = null;
  let riderRightArm: { shoulder: THREE.Group; elbow: THREE.Group } | null = null;
  let kickstandMesh: THREE.Mesh | null = null;

  const box = (w: number, h: number, d: number, mat: THREE.Material) =>
    new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
  const cyl = (rt: number, rb: number, h: number, seg: number, mat: THREE.Material) =>
    new THREE.Mesh(track(new THREE.CylinderGeometry(rt, rb, h, seg)), mat);

  const buildWheel = (radius: number, width: number, rimColorMat: THREE.Material, steer?: THREE.Group) => {
    const spinG = new THREE.Group();
    const tire = cyl(radius, radius, width, 18, tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = cyl(radius * 0.58, radius * 0.58, width + 0.012, 14, rimColorMat);
    rim.rotation.z = Math.PI / 2;
    const hub = cyl(radius * 0.18, radius * 0.18, width + 0.025, 10, chromeMat);
    hub.rotation.z = Math.PI / 2;
    spinG.add(tire, rim, hub);
    if (steer) {
      steer.add(spinG);
      spinWheels.push({ mesh: spinG, radius, steerGroup: steer });
    } else {
      deckOrChassisGroup.add(spinG);
      spinWheels.push({ mesh: spinG, radius });
    }
    return spinG;
  };

  const buildRiderMesh = (stance: 'seated_moped' | 'seated_quad' | 'standing_scooter' | 'skater') => {
    const rg = new THREE.Group();

    const hipY =
      stance === 'seated_moped'
        ? 0.78
        : stance === 'seated_quad'
          ? 0.86
          : stance === 'standing_scooter'
            ? 0.94
            : 0.84;

    const torso = new THREE.Group();
    torso.position.set(0, hipY, stance === 'seated_quad' ? 0.1 : 0.04);
    const chest = box(0.43, 0.49, 0.25, jacketMat);
    chest.position.set(0, 0.26, 0);
    const stripe = box(0.44, 0.07, 0.26, neonMat);
    stripe.position.set(0, 0.34, 0);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.51, 0);
    const neck = cyl(0.062, 0.068, 0.08, 10, skinMat);
    neck.position.set(0, 0.03, 0);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 16, 12)), helmetMat);
    head.position.set(0, 0.15, -0.02);
    const visor = box(0.22, 0.09, 0.12, darkMetalMat);
    visor.position.set(0, 0.14, -0.12);
    headGroup.add(neck, head, visor);
    torso.add(chest, stripe, headGroup);

    const bicepLathe = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0001, -0.268),
        new THREE.Vector2(0.045, -0.245),
        new THREE.Vector2(0.068, -0.195),
        new THREE.Vector2(0.086, -0.13),
        new THREE.Vector2(0.078, -0.065),
        new THREE.Vector2(0.062, -0.015),
        new THREE.Vector2(0.0001, 0.008),
      ],
      18
    );
    bicepLathe.scale(1.06, 1.0, 1.12);
    bicepLathe.computeVertexNormals();
    track(bicepLathe);

    const makeArm = (sx: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(sx * 0.268, 0.44, 0);
      const deltoidCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.072, 12, 10)), jacketMat);
      deltoidCap.position.set(0, -0.015, 0);
      const upper = new THREE.Mesh(bicepLathe, jacketMat);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.25, 0);
      const fore = cyl(0.049, 0.04, 0.25, 10, jacketMat);
      fore.position.set(0, -0.12, 0);
      const fistBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 14, 12)), skinMat);
      fistBall.scale.set(0.95, 1.0, 1.06);
      fistBall.position.set(0, -0.246, -0.002);
      const fistKnuckleRoll = new THREE.Mesh(track(new THREE.SphereGeometry(0.038, 12, 10)), skinMat);
      fistKnuckleRoll.scale.set(0.88, 0.74, 0.94);
      fistKnuckleRoll.position.set(-sx * 0.008, -0.268, -0.004);
      const fistThumbRoll = new THREE.Mesh(track(new THREE.SphereGeometry(0.02, 10, 8)), skinMat);
      fistThumbRoll.scale.set(0.86, 1.12, 0.9);
      fistThumbRoll.position.set(-sx * 0.022, -0.25, -0.02);
      elbow.add(fore, fistBall, fistKnuckleRoll, fistThumbRoll);
      shoulder.add(deltoidCap, upper, elbow);
      return { shoulder, elbow };
    };
    const lArm = makeArm(-1);
    const rArm = makeArm(1);
    torso.add(lArm.shoulder, rArm.shoulder);

    const makeLeg = (sx: number) => {
      const hip = new THREE.Group();
      hip.position.set(sx * 0.13, hipY, stance === 'skater' ? (sx < 0 ? -0.16 : 0.18) : 0.04);
      const thigh = cyl(0.072, 0.06, 0.37, 10, pantsMat);
      thigh.position.set(0, -0.185, 0);
      const knee = new THREE.Group();
      knee.position.set(0, -0.36, 0);
      const shin = cyl(0.057, 0.046, 0.36, 10, pantsMat);
      shin.position.set(0, -0.18, 0);

      const shoe = new THREE.Group();
      shoe.position.set(0, -0.36, 0);
      for (const lugZ of [0.050, 0.024, -0.040, -0.064, -0.086]) {
        const lug = box(lugZ < 0 ? 0.098 : 0.094, 0.012, 0.016, darkMetalMat);
        lug.position.set(0, -0.046, lugZ);
        shoe.add(lug);
      }
      const shoeHeel = box(0.096, 0.030, 0.060, darkMetalMat);
      shoeHeel.position.set(0, -0.028, 0.036);
      const shoeArch = box(0.072, 0.016, 0.040, darkMetalMat);
      shoeArch.position.set(0, -0.022, -0.010);
      const shoeForeSole = box(0.100, 0.024, 0.074, darkMetalMat);
      shoeForeSole.position.set(0, -0.032, -0.060);
      const shoeInstep = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(0.046, 0.062, 6, 12)),
        shoeMat
      );
      shoeInstep.scale.set(1.04, 1.0, 0.90);
      shoeInstep.rotation.x = Math.PI * 0.5 - 0.46;
      shoeInstep.position.set(0, 0.024, -0.016);
      const shoeToe = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.047, 12, 10)),
        shoeMat
      );
      shoeToe.scale.set(1.08, 0.78, 1.00);
      shoeToe.position.set(0, -0.004, -0.064);
      const shoeShaft = cyl(0.058, 0.054, 0.185, 14, shoeMat);
      shoeShaft.scale.set(0.96, 1.0, 1.06);
      shoeShaft.position.set(0, 0.096, 0.004);
      const shoeBuckleStrap = box(0.114, 0.024, 0.110, darkMetalMat);
      shoeBuckleStrap.position.set(0, 0.118, 0.002);
      shoe.add(shoeHeel, shoeArch, shoeForeSole, shoeInstep, shoeToe, shoeShaft, shoeBuckleStrap);

      knee.add(shin, shoe);
      hip.add(thigh, knee);
      return { hip, knee, shoe };
    };
    const lLeg = makeLeg(-1);
    const rLeg = makeLeg(1);

    if (stance === 'seated_moped') {
      torso.rotation.x = -0.16;
      lArm.shoulder.rotation.set(0.65, 0, -0.06);
      rArm.shoulder.rotation.set(0.65, 0, 0.06);
      lArm.elbow.rotation.x = 0.65;
      rArm.elbow.rotation.x = 0.65;
      lLeg.hip.position.set(-0.15, 0.72, 0.08);
      rLeg.hip.position.set(0.15, 0.72, 0.08);
      lLeg.hip.rotation.x = 1.05;
      rLeg.hip.rotation.x = 1.05;
      lLeg.knee.rotation.x = -1.02;
      rLeg.knee.rotation.x = -1.02;
    } else if (stance === 'seated_quad') {
      torso.rotation.x = -0.24;
      lArm.shoulder.rotation.set(0.68, 0, -0.2);
      rArm.shoulder.rotation.set(0.68, 0, 0.2);
      lArm.elbow.rotation.x = 0.68;
      rArm.elbow.rotation.x = 0.68;
      lLeg.hip.position.set(-0.23, 0.78, 0.08);
      rLeg.hip.position.set(0.23, 0.78, 0.08);
      lLeg.hip.rotation.set(0.95, 0, -0.22);
      rLeg.hip.rotation.set(0.95, 0, 0.22);
      lLeg.knee.rotation.x = -0.92;
      rLeg.knee.rotation.x = -0.92;
    } else if (stance === 'standing_scooter') {
      torso.rotation.x = -0.12;
      lArm.shoulder.rotation.set(0.72, 0, -0.07);
      rArm.shoulder.rotation.set(0.72, 0, 0.07);
      lArm.elbow.rotation.x = 0.66;
      rArm.elbow.rotation.x = 0.66;
      lLeg.hip.position.set(-0.04, 0.92, -0.12);
      rLeg.hip.position.set(0.04, 0.92, 0.18);
      lLeg.hip.rotation.x = 0.22;
      rLeg.hip.rotation.x = -0.05;
      lLeg.knee.rotation.x = -0.26;
      rLeg.knee.rotation.x = -0.18;
    } else {
      // Athletic surfer / skater sideways crouch stance anchored cleanly on deck top
      torso.rotation.set(-0.18, Math.PI * 0.36, 0);
      lArm.shoulder.rotation.set(0.18, 0, -0.46);
      rArm.shoulder.rotation.set(-0.14, 0, 0.46);
      lArm.elbow.rotation.x = 0.42;
      rArm.elbow.rotation.x = 0.42;
      lLeg.hip.position.set(-0.02, 0.82, -0.2);
      rLeg.hip.position.set(0.02, 0.82, 0.22);
      lLeg.hip.rotation.set(0.28, Math.PI * 0.25, 0);
      rLeg.hip.rotation.set(-0.08, Math.PI * 0.25, 0);
      lLeg.knee.rotation.x = -0.34;
      rLeg.knee.rotation.x = -0.36;
    }

    rg.add(torso, lLeg.hip, rLeg.hip);
    riderGroup = rg;
    riderHeadGroup = headGroup;
    riderTorso = torso;
    riderLeftArm = lArm;
    riderRightArm = rArm;
    riderLeftLeg = lLeg;
    riderRightLeg = rLeg;
    deckOrChassisGroup.add(rg);
  };

  if (kind === 'moped') {
    // «Восход Сити-50» Urban Step-Through Retro Moped
    const frameFloor = box(0.26, 0.1, 0.76, paintMat);
    frameFloor.position.set(0, 0.3, 0);
    const engineBlock = box(0.22, 0.2, 0.36, darkMetalMat);
    engineBlock.position.set(0, 0.24, 0.28);
    const legShield = box(0.36, 0.62, 0.16, paintMat);
    legShield.position.set(0, 0.56, -0.34);
    legShield.rotation.x = 0.18;
    const seatPost = box(0.28, 0.32, 0.42, paintMat);
    seatPost.position.set(0, 0.52, 0.24);
    const seat = box(0.3, 0.12, 0.52, seatMat);
    seat.position.set(0, 0.72, 0.2);
    const rearRack = box(0.26, 0.04, 0.26, chromeMat);
    rearRack.position.set(0, 0.72, 0.58);
    const exhaust = cyl(0.036, 0.042, 0.62, 10, chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.17, 0.22, 0.38);
    const tail = box(0.14, 0.08, 0.05, tailLampMat);
    tail.position.set(0, 0.62, 0.68);
    const neonTrim = box(0.28, 0.035, 0.72, neonMat);
    neonTrim.position.set(0, 0.27, 0);
    kickstandMesh = box(0.04, 0.24, 0.04, chromeMat);
    kickstandMesh.position.set(-0.14, 0.12, 0.08);
    kickstandMesh.rotation.z = 0.28;

    steerAssembly = new THREE.Group();
    steerAssembly.position.set(0, 0.56, -0.44);
    const stem = cyl(0.035, 0.042, 0.48, 10, darkMetalMat);
    stem.position.set(0, 0.22, 0.02);
    stem.rotation.x = 0.22;
    const bar = cyl(0.018, 0.018, 0.62, 8, chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.44, 0.06);
    const headLight = cyl(0.085, 0.075, 0.12, 12, headLampMat);
    headLight.rotation.x = Math.PI / 2;
    headLight.position.set(0, 0.34, -0.1);
    const visor = box(0.26, 0.18, 0.03, neonMat);
    visor.position.set(0, 0.5, -0.04);
    visor.rotation.x = -0.35;
    steerAssembly.add(stem, bar, headLight, visor);

    const fw = buildWheel(0.24, 0.11, chromeMat, steerAssembly);
    fw.position.set(0, -0.32, -0.08);
    const rw = buildWheel(0.24, 0.12, chromeMat);
    rw.position.set(0, 0.24, 0.52);

    deckOrChassisGroup.add(
      frameFloor,
      engineBlock,
      legShield,
      seatPost,
      seat,
      rearRack,
      exhaust,
      tail,
      neonTrim,
      kickstandMesh,
      steerAssembly
    );
    buildRiderMesh('seated_moped');
  } else if (kind === 'quad') {
    // «Тайга 4x4 Квад» Rugged Utility & Sport ATV
    suspensionYGroup = new THREE.Group();
    deckOrChassisGroup.add(suspensionYGroup);

    const chassis = box(0.68, 0.26, 1.38, darkMetalMat);
    chassis.position.set(0, 0.42, 0);
    const frontHood = box(0.76, 0.22, 0.62, paintMat);
    frontHood.position.set(0, 0.62, -0.36);
    frontHood.rotation.x = 0.14;
    const rearFender = box(0.84, 0.18, 0.58, paintMat);
    rearFender.position.set(0, 0.64, 0.42);
    const bullBar = box(0.74, 0.24, 0.12, chromeMat);
    bullBar.position.set(0, 0.46, -0.78);
    const frontRack = box(0.64, 0.04, 0.34, darkMetalMat);
    frontRack.position.set(0, 0.74, -0.48);
    const rearRack = box(0.68, 0.04, 0.38, darkMetalMat);
    rearRack.position.set(0, 0.76, 0.52);
    const saddle = box(0.32, 0.14, 0.62, seatMat);
    saddle.position.set(0, 0.74, 0.08);
    const fogL = box(0.14, 0.08, 0.05, headLampMat);
    fogL.position.set(-0.22, 0.58, -0.73);
    const fogR = box(0.14, 0.08, 0.05, headLampMat);
    fogR.position.set(0.22, 0.58, -0.73);
    const tail = box(0.28, 0.07, 0.05, tailLampMat);
    tail.position.set(0, 0.62, 0.74);
    const underNeon = box(0.56, 0.04, 1.04, neonMat);
    underNeon.position.set(0, 0.3, 0);

    steerAssembly = new THREE.Group();
    steerAssembly.position.set(0, 0.72, -0.26);
    const stem = cyl(0.025, 0.028, 0.32, 8, darkMetalMat);
    stem.position.set(0, 0.15, 0);
    const bar = cyl(0.02, 0.02, 0.76, 8, chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.32, 0.02);
    steerAssembly.add(stem, bar);

    suspensionYGroup.add(
      chassis,
      frontHood,
      rearFender,
      bullBar,
      frontRack,
      rearRack,
      saddle,
      fogL,
      fogR,
      tail,
      underNeon,
      steerAssembly
    );

    const flSteer = new THREE.Group();
    flSteer.position.set(-0.46, 0.3, -0.5);
    const fl = buildWheel(0.3, 0.24, paintMat, flSteer);
    fl.position.set(0, 0, 0);
    const frSteer = new THREE.Group();
    frSteer.position.set(0.46, 0.3, -0.5);
    const fr = buildWheel(0.3, 0.24, paintMat, frSteer);
    fr.position.set(0, 0, 0);
    deckOrChassisGroup.add(flSteer, frSteer);

    const rl = buildWheel(0.31, 0.26, paintMat);
    rl.position.set(-0.48, 0.31, 0.5);
    const rr = buildWheel(0.31, 0.26, paintMat);
    rr.position.set(0.48, 0.31, 0.5);

    buildRiderMesh('seated_quad');
  } else if (kind === 'escooter') {
    // «VoltGlide Pro» Urban Electric Kick-Scooter
    const deck = box(0.24, 0.06, 0.86, darkMetalMat);
    deck.position.set(0, 0.17, 0.04);
    const grip = box(0.21, 0.015, 0.78, gripMat);
    grip.position.set(0, 0.205, 0.04);
    const sideGlowL = box(0.025, 0.03, 0.82, neonMat);
    sideGlowL.position.set(-0.125, 0.17, 0.04);
    const sideGlowR = box(0.025, 0.03, 0.82, neonMat);
    sideGlowR.position.set(0.125, 0.17, 0.04);
    const rearFender = box(0.11, 0.04, 0.22, paintMat);
    rearFender.position.set(0, 0.24, 0.45);
    const tail = box(0.08, 0.035, 0.03, tailLampMat);
    tail.position.set(0, 0.24, 0.56);

    steerAssembly = new THREE.Group();
    steerAssembly.position.set(0, 0.2, -0.38);
    const neckTube = cyl(0.03, 0.036, 0.96, 10, paintMat);
    neckTube.position.set(0, 0.48, 0.05);
    neckTube.rotation.x = 0.14;
    const tBar = cyl(0.018, 0.018, 0.56, 8, chromeMat);
    tBar.rotation.z = Math.PI / 2;
    tBar.position.set(0, 0.95, 0.12);
    const dash = box(0.12, 0.03, 0.07, neonMat);
    dash.position.set(0, 0.97, 0.1);
    const frontLed = box(0.06, 0.05, 0.06, headLampMat);
    frontLed.position.set(0, 0.72, -0.02);
    steerAssembly.add(neckTube, tBar, dash, frontLed);

    const fw = buildWheel(0.135, 0.07, neonMat, steerAssembly);
    fw.position.set(0, -0.065, -0.04);
    const rw = buildWheel(0.135, 0.07, neonMat);
    rw.position.set(0, 0.135, 0.46);

    deckOrChassisGroup.add(
      deck,
      grip,
      sideGlowL,
      sideGlowR,
      rearFender,
      tail,
      steerAssembly
    );
    buildRiderMesh('standing_scooter');
  } else {
    // «StreetDeck 8.25» 7-Ply Maple Trick Skateboard
    boardFlipGroup = new THREE.Group();
    boardFlipGroup.position.set(0, 0.11, 0);
    deckOrChassisGroup.add(boardFlipGroup);

    const mainDeck = box(0.24, 0.02, 0.62, paintMat);
    const gripTop = box(0.232, 0.008, 0.61, gripMat);
    gripTop.position.set(0, 0.012, 0);
    const noseKick = box(0.23, 0.018, 0.18, paintMat);
    noseKick.position.set(0, 0.022, -0.37);
    noseKick.rotation.x = 0.28;
    const tailKick = box(0.23, 0.018, 0.18, paintMat);
    tailKick.position.set(0, 0.022, 0.37);
    tailKick.rotation.x = -0.28;
    const deckStripe = box(0.12, 0.006, 0.54, neonMat);
    deckStripe.position.set(0, -0.012, 0);

    for (const tz of [-0.21, 0.21]) {
      const base = box(0.08, 0.016, 0.08, chromeMat);
      base.position.set(0, -0.018, tz);
      const axle = cyl(0.012, 0.012, 0.24, 8, chromeMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, -0.052, tz);
      boardFlipGroup.add(base, axle);

      for (const sx of [-0.115, 0.115]) {
        const w = new THREE.Group();
        w.position.set(sx, -0.052, tz);
        const u = cyl(0.044, 0.044, 0.036, 12, neonMat);
        u.rotation.z = Math.PI / 2;
        const bearing = cyl(0.016, 0.016, 0.04, 8, chromeMat);
        bearing.rotation.z = Math.PI / 2;
        w.add(u, bearing);
        boardFlipGroup.add(w);
        spinWheels.push({ mesh: w, radius: 0.044 });
      }
    }

    boardFlipGroup.add(mainDeck, gripTop, noseKick, tailKick, deckStripe);
    buildRiderMesh('skater');
  }

  let wheelSpinAccum = 0;
  let smoothSteer = 0;
  let smoothStopStand = 0;
  let smoothAccelLean = 0;
  let smoothAirTuck = 0;

  return {
    kind,
    rootGroup,
    applyPaint(bodyHex: string, neonHex: string) {
      paintMat.color.set(bodyHex);
      helmetMat.color.set(bodyHex);
      neonMat.color.set(neonHex);
    },
    setRiderMounted(mounted: boolean) {
      if (riderGroup) riderGroup.visible = mounted;
      if (kickstandMesh) kickstandMesh.visible = !mounted;
    },
    updateVisuals({
      speedKmh,
      steerAngle,
      leanAngle,
      pitchAngle,
      altitudeMeters,
      trickFlipRoll = 0,
      trickSpinYaw = 0,
      trickOlliePitch = 0,
      isGrinding = false,
      isGrabbing = false,
      throttle01 = 0,
      timeSec,
      dt,
    }) {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      smoothSteer += (steerAngle - smoothSteer) * Math.min(1, safeDt * 12);
      const speedAbs = Math.abs(speedKmh);
      const isStopped = speedAbs < 2.2 && altitudeMeters < 0.04;
      smoothStopStand += ((isStopped ? 1 : 0) - smoothStopStand) * Math.min(1, safeDt * 8);
      smoothAccelLean += ((throttle01 * 0.16 - clamp(-pitchAngle, -0.1, 0.25) * 0.4) - smoothAccelLean) * Math.min(1, safeDt * 10);
      smoothAirTuck += (((altitudeMeters > 0.06 ? 1 : 0)) - smoothAirTuck) * Math.min(1, safeDt * 12);

      const forwardMps = speedKmh / 3.6;

      bodyTiltGroup.position.y = Math.max(0, altitudeMeters);
      bodyTiltGroup.rotation.z = leanAngle;
      bodyTiltGroup.rotation.x = pitchAngle;

      const idleHeadLook = isStopped ? Math.sin(timeSec * 0.85) * 0.12 : 0;
      const idleBreath = Math.sin(timeSec * 2.1) * 0.015;

      if (kind === 'skateboard' && boardFlipGroup) {
        deckOrChassisGroup.rotation.y = trickSpinYaw;
        boardFlipGroup.rotation.set(trickOlliePitch, isGrinding ? Math.PI * 0.44 : 0, trickFlipRoll);
        if (riderGroup) {
          const crouchShift = isGrabbing ? -0.16 : isGrinding ? -0.08 : -smoothAirTuck * 0.08 - Math.abs(leanAngle) * 0.1;
          riderGroup.position.y = Math.max(0, Math.sin(Math.abs(trickOlliePitch)) * 0.08) + crouchShift;
          if (riderTorso) {
            riderTorso.rotation.x =
              (isGrabbing ? -0.62 : isGrinding ? -0.28 : -0.18 - smoothAirTuck * 0.16 - smoothAccelLean * 0.45) + idleBreath;
            riderTorso.rotation.z = leanAngle * 0.52;
          }
          if (riderHeadGroup) {
            riderHeadGroup.rotation.y = clamp(-smoothSteer * 0.45 - Math.PI * 0.24 + idleHeadLook, -0.95, 0.5);
            riderHeadGroup.rotation.x = isGrabbing ? 0.28 : 0.08;
          }
          if (riderLeftArm && riderRightArm) {
            riderLeftArm.shoulder.rotation.z = isGrabbing ? 0.32 : altitudeMeters > 0.08 ? -0.88 : -0.46 - leanAngle * 0.55;
            riderRightArm.shoulder.rotation.z = isGrabbing ? -0.32 : altitudeMeters > 0.08 ? 0.88 : 0.46 - leanAngle * 0.55;
            riderLeftArm.elbow.rotation.x = isGrabbing ? 0.95 : 0.42 + smoothAirTuck * 0.35;
            riderRightArm.elbow.rotation.x = isGrabbing ? 0.95 : 0.42 + smoothAirTuck * 0.35;
          }
          if (riderLeftLeg && riderRightLeg) {
            const pushing =
              altitudeMeters < 0.04 && !isGrinding && throttle01 > 0.25 && speedKmh > 1 && speedKmh < 24;
            const carveBend = clamp(Math.abs(leanAngle) * 0.9 + smoothAirTuck * 0.55 + (isGrabbing ? 0.65 : 0), 0, 1.15);
            riderLeftLeg.hip.rotation.x = 0.28 + carveBend * 0.38;
            riderLeftLeg.knee.rotation.x = -0.34 - carveBend * 0.72;
            riderRightLeg.hip.rotation.x = pushing
              ? Math.sin(timeSec * 8.8) * 0.65 - 0.15
              : isGrabbing
                ? -0.45
                : -0.08 + carveBend * 0.34;
            riderRightLeg.knee.rotation.x = pushing
              ? -0.24 - Math.max(0, Math.sin(timeSec * 8.8)) * 0.55
              : -0.36 - carveBend * 0.72;
          }
        }
      } else {
        deckOrChassisGroup.rotation.y = 0;
        if (steerAssembly) {
          steerAssembly.rotation.y = smoothSteer;
        }
        if (suspensionYGroup) {
          const bump =
            speedAbs > 5 ? Math.sin(timeSec * 16) * 0.015 * Math.min(1, speedAbs / 45) : 0;
          suspensionYGroup.position.y = bump;
        }

        if (riderTorso) {
          if (kind === 'quad') {
            riderTorso.rotation.x = -0.24 - smoothAccelLean - clamp(speedAbs / 90, 0, 0.14) + idleBreath;
            riderTorso.rotation.z = -leanAngle * 0.68 - smoothSteer * 0.28;
            riderTorso.rotation.y = smoothSteer * 0.18;
          } else if (kind === 'moped') {
            riderTorso.rotation.x = -0.16 - smoothAccelLean * 0.8 + smoothStopStand * 0.08 + idleBreath;
            riderTorso.rotation.z = leanAngle * 0.35;
            riderTorso.rotation.y = smoothSteer * 0.22;
          } else if (kind === 'escooter') {
            const standCrouch = clamp(speedAbs / 55, 0, 0.14) + smoothAirTuck * 0.2;
            riderTorso.rotation.x = -0.12 - smoothAccelLean * 0.7 - standCrouch + idleBreath;
            riderTorso.rotation.z = leanAngle * 0.32;
            riderTorso.rotation.y = smoothSteer * 0.2;
          }
        }

        if (riderHeadGroup) {
          riderHeadGroup.rotation.y = smoothSteer * 0.55 + idleHeadLook;
          riderHeadGroup.rotation.z = -leanAngle * 0.28;
          riderHeadGroup.rotation.x = smoothAccelLean * 0.55;
        }

        if (riderLeftArm && riderRightArm) {
          const armBase = kind === 'escooter' ? 0.72 : kind === 'quad' ? 0.68 : 0.65;
          riderLeftArm.shoulder.rotation.x = armBase + smoothSteer * 0.28 - smoothAccelLean * 0.35;
          riderRightArm.shoulder.rotation.x = armBase - smoothSteer * 0.28 - smoothAccelLean * 0.35;
          const elbowBend = 0.64 - smoothAccelLean * 0.22;
          riderLeftArm.elbow.rotation.x = elbowBend - smoothSteer * 0.18;
          riderRightArm.elbow.rotation.x = elbowBend + smoothSteer * 0.18;
        }

        if (riderLeftLeg && riderRightLeg) {
          if (kind === 'moped') {
            // Left foot stabilizes on the asphalt when stopped or creeping; lifted cleanly onto floorboard at speed
            riderLeftLeg.hip.rotation.x = THREE.MathUtils.lerp(1.05, 0.28, smoothStopStand);
            riderLeftLeg.hip.rotation.z = -smoothStopStand * 0.24;
            riderLeftLeg.knee.rotation.x = THREE.MathUtils.lerp(-1.02, -0.32, smoothStopStand);
          } else if (kind === 'escooter') {
            const scPush =
              altitudeMeters < 0.03 && throttle01 > 0.25 && speedKmh > 0.8 && speedKmh < 14;
            const bumpAbsorb = clamp(speedAbs / 60, 0, 0.24) + smoothAirTuck * 0.52;
            riderLeftLeg.hip.rotation.x = 0.22 + bumpAbsorb * 0.42;
            riderLeftLeg.knee.rotation.x = -0.26 - bumpAbsorb * 0.75;
            riderRightLeg.hip.rotation.x = scPush
              ? Math.sin(timeSec * 8.2) * 0.55 - 0.12
              : THREE.MathUtils.lerp(-0.05 + bumpAbsorb * 0.38, -0.18, smoothStopStand);
            riderRightLeg.hip.rotation.z = scPush ? 0.1 : smoothStopStand * 0.22;
            riderRightLeg.knee.rotation.x = scPush
              ? -0.25 - Math.max(0, Math.sin(timeSec * 8.2)) * 0.45
              : THREE.MathUtils.lerp(-0.18 - bumpAbsorb * 0.72, -0.12, smoothStopStand);
          } else if (kind === 'quad') {
            const activeBump = speedAbs > 8 ? Math.max(0, Math.sin(timeSec * 16)) * 0.08 : 0;
            riderLeftLeg.hip.rotation.x = 0.95 - activeBump;
            riderRightLeg.hip.rotation.x = 0.95 - activeBump;
            riderLeftLeg.knee.rotation.x = -0.92 + activeBump * 0.7;
            riderRightLeg.knee.rotation.x = -0.92 + activeBump * 0.7;
          }
        }
      }

      for (let i = 0; i < spinWheels.length; i++) {
        const w = spinWheels[i];
        if (w.steerGroup && w.steerGroup !== steerAssembly) {
          w.steerGroup.rotation.y = smoothSteer * 0.85;
        }
        const deltaAngle = (forwardMps * dt) / Math.max(0.04, w.radius);
        wheelSpinAccum = (wheelSpinAccum - deltaAngle) % (Math.PI * 2);
        w.mesh.rotation.x = wheelSpinAccum;
      }
    },
    dispose() {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
