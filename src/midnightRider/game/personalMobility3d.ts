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
  let riderRightLeg: THREE.Group | null = null;
  let riderLeftLeg: THREE.Group | null = null;
  let riderTorso: THREE.Group | null = null;
  let riderLeftArm: THREE.Group | null = null;
  let riderRightArm: THREE.Group | null = null;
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
    const chest = box(0.38, 0.48, 0.22, jacketMat);
    chest.position.set(0, 0.26, 0);
    const stripe = box(0.39, 0.07, 0.23, neonMat);
    stripe.position.set(0, 0.34, 0);
    const neck = cyl(0.055, 0.06, 0.08, 10, skinMat);
    neck.position.set(0, 0.53, 0);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 16, 12)), helmetMat);
    head.position.set(0, 0.66, -0.02);
    const visor = box(0.22, 0.09, 0.12, darkMetalMat);
    visor.position.set(0, 0.65, -0.12);
    torso.add(chest, stripe, neck, head, visor);

    const makeArm = (sx: number) => {
      const ag = new THREE.Group();
      ag.position.set(sx * 0.23, 0.44, 0);
      const upper = cyl(0.045, 0.04, 0.27, 8, jacketMat);
      upper.position.set(0, -0.13, 0);
      const fore = cyl(0.038, 0.032, 0.26, 8, jacketMat);
      fore.position.set(0, -0.34, -0.1);
      fore.rotation.x = 0.7;
      ag.add(upper, fore);
      return ag;
    };
    const lArm = makeArm(-1);
    const rArm = makeArm(1);
    torso.add(lArm, rArm);

    const makeLeg = (sx: number) => {
      const lg = new THREE.Group();
      lg.position.set(sx * 0.12, hipY, stance === 'skater' ? (sx < 0 ? -0.16 : 0.18) : 0.04);
      const thigh = cyl(0.065, 0.055, 0.38, 8, pantsMat);
      thigh.position.set(0, -0.18, 0);
      const shin = cyl(0.052, 0.042, 0.36, 8, pantsMat);
      shin.position.set(0, -0.5, 0);
      const shoe = box(0.11, 0.08, 0.22, shoeMat);
      shoe.position.set(0, -0.7, -0.04);
      lg.add(thigh, shin, shoe);
      return lg;
    };
    const lLeg = makeLeg(-1);
    const rLeg = makeLeg(1);

    if (stance === 'seated_moped') {
      torso.rotation.x = -0.14;
      lArm.rotation.x = 0.92;
      rArm.rotation.x = 0.92;
      lLeg.position.set(-0.14, 0.72, 0.08);
      rLeg.position.set(0.14, 0.72, 0.08);
      lLeg.rotation.x = 0.55;
      rLeg.rotation.x = 0.55;
    } else if (stance === 'seated_quad') {
      torso.rotation.x = -0.22;
      lArm.rotation.x = 0.98;
      rArm.rotation.x = 0.98;
      lLeg.position.set(-0.22, 0.78, 0.08);
      rLeg.position.set(0.22, 0.78, 0.08);
      lLeg.rotation.set(0.45, 0, -0.18);
      rLeg.rotation.set(0.45, 0, 0.18);
    } else if (stance === 'standing_scooter') {
      torso.rotation.x = -0.1;
      lArm.rotation.x = 1.05;
      rArm.rotation.x = 1.05;
      lLeg.position.set(-0.04, 0.92, -0.12);
      rLeg.position.set(0.04, 0.92, 0.18);
      lLeg.rotation.x = 0.06;
      rLeg.rotation.x = -0.08;
    } else {
      // skater sideways stance
      torso.rotation.set(-0.12, Math.PI * 0.36, 0);
      lArm.rotation.set(0.1, 0, -0.35);
      rArm.rotation.set(-0.1, 0, 0.35);
      lLeg.position.set(-0.02, 0.82, -0.2);
      rLeg.position.set(0.02, 0.82, 0.22);
      lLeg.rotation.set(0.12, Math.PI * 0.25, 0);
      rLeg.rotation.set(-0.14, Math.PI * 0.25, 0);
    }

    rg.add(torso, lLeg, rLeg);
    riderGroup = rg;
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
    const bar = cyl(0.018, 0.018, 0.56, 8, chromeMat);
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
    const bar = cyl(0.02, 0.02, 0.72, 8, chromeMat);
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
    const tBar = cyl(0.018, 0.018, 0.5, 8, chromeMat);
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
      smoothSteer += (steerAngle - smoothSteer) * Math.min(1, dt * 12);
      const forwardMps = speedKmh / 3.6;

      bodyTiltGroup.position.y = Math.max(0, altitudeMeters);
      bodyTiltGroup.rotation.z = leanAngle;
      bodyTiltGroup.rotation.x = pitchAngle;

      if (kind === 'skateboard' && boardFlipGroup) {
        deckOrChassisGroup.rotation.y = trickSpinYaw;
        boardFlipGroup.rotation.set(trickOlliePitch, isGrinding ? Math.PI * 0.44 : 0, trickFlipRoll);
        if (riderGroup) {
          riderGroup.position.y = Math.max(0, Math.sin(Math.abs(trickOlliePitch)) * 0.08);
          if (riderTorso) {
            riderTorso.rotation.x = isGrabbing ? -0.58 : isGrinding ? -0.24 : -0.12;
          }
          if (riderLeftArm && riderRightArm) {
            riderLeftArm.rotation.z = isGrabbing ? 0.3 : altitudeMeters > 0.08 ? -0.68 : -0.35;
            riderRightArm.rotation.z = isGrabbing ? -0.3 : altitudeMeters > 0.08 ? 0.68 : 0.35;
          }
          // Push-kick leg animation while accelerating under 22 km/h on ground!
          if (riderRightLeg) {
            const pushing =
              altitudeMeters < 0.04 && !isGrinding && throttle01 > 0.25 && speedKmh > 1 && speedKmh < 24;
            riderRightLeg.rotation.x = pushing
              ? Math.sin(timeSec * 8.5) * 0.62 - 0.15
              : isGrabbing
                ? -0.45
                : -0.14;
          }
        }
      } else {
        deckOrChassisGroup.rotation.y = 0;
        if (steerAssembly) {
          steerAssembly.rotation.y = smoothSteer;
        }
        if (suspensionYGroup) {
          const bump =
            Math.abs(speedKmh) > 5 ? Math.sin(timeSec * 16) * 0.015 * Math.min(1, speedKmh / 45) : 0;
          suspensionYGroup.position.y = bump;
        }
        if (riderTorso && kind === 'quad') {
          riderTorso.rotation.z = -leanAngle * 0.45;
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
