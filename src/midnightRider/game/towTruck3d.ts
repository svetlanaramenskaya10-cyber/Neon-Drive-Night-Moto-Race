import * as THREE from 'three';

export interface TowTruckRig {
  rootGroup: THREE.Group;
  deckPivotGroup: THREE.Group;
  mountPoint: THREE.Group;
  setBeacons: (active: boolean, elapsedSec: number) => void;
  updateMotion: (
    wheelSpeedMps: number,
    tiltAngleRad: number,
    wheelSteerRad: number,
    dt: number
  ) => void;
  dispose: () => void;
}

/**
 * Detailed 3D Night-City Flatbed Tow Truck ("ЭВАКУАТОР 24/7") with:
 * - Articulated cab, headlights, side mirrors, chevron warning bumper
 * - Tilting hydraulic slide-back flatbed deck + rear ramp + safety rails
 * - Front winch drum & steel tow cable mesh
 * - Dual alternating red/amber rooftop strobe lightbar + ground beacon glow
 * - Spinning wheels with steerable front hubs
 */
export function buildTowTruck3D(): TowTruckRig {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'CityTowTruck3D';
  rootGroup.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Shared materials
  const cabPaintMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.34,
      metalness: 0.35,
    })
  );
  const darkChassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.72,
      metalness: 0.45,
    })
  );
  const deckSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262d3b,
      roughness: 0.52,
      metalness: 0.65,
    })
  );
  const hazardYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.4,
      metalness: 0.25,
    })
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b1628,
      roughness: 0.12,
      metalness: 0.85,
    })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.22,
      metalness: 0.88,
    })
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111317,
      roughness: 0.88,
      metalness: 0.08,
    })
  );
  const headLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff7dc,
      emissive: 0xffe4a0,
      emissiveIntensity: 1.15,
      roughness: 0.35,
    })
  );
  const tailLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.05,
      roughness: 0.35,
    })
  );
  const amberStrobeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff9f0a,
      emissive: 0xff7b00,
      emissiveIntensity: 0.2,
      roughness: 0.18,
    })
  );
  const redStrobeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff2b4e,
      emissive: 0xff1138,
      emissiveIntensity: 0.2,
      roughness: 0.18,
    })
  );
  const cableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.8,
    })
  );

  // Notice: In MidnightRider, vehicle forward is -Z (cos yaw along -Z, -sin yaw along X).
  // So cab sits at negative Z (front ~ z = -2.85), flatbed sits behind cab (z in [-1.15 .. +3.95]).

  // 1. Main steel ladder chassis frame
  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.26, 6.8)), darkChassisMat);
  chassis.position.set(0, 0.56, 0.45);
  rootGroup.add(chassis);

  // Front & rear bumpers
  const frontBumper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.38, 0.34, 0.28)),
    darkChassisMat
  );
  frontBumper.position.set(0, 0.52, -3.12);
  rootGroup.add(frontBumper);

  const hazardBumperStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.26, 0.1, 0.04)),
    hazardYellowMat
  );
  hazardBumperStrip.position.set(0, 0.52, -3.27);
  rootGroup.add(hazardBumperStrip);

  const rearBumper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.28, 0.26, 0.22)),
    darkChassisMat
  );
  rearBumper.position.set(0, 0.48, 3.88);
  rootGroup.add(rearBumper);

  // Tail lights
  for (const sx of [-0.94, 0.94]) {
    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.12, 0.05)), tailLightMat);
    tl.position.set(sx, 0.5, 3.99);
    rootGroup.add(tl);
  }

  // 2. Forward Cab (-Z)
  const cabBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.26, 1.38, 2.02)), cabPaintMat);
  cabBody.position.set(0, 1.36, -2.06);
  rootGroup.add(cabBody);

  const cabRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.28, 1.78)), cabPaintMat);
  cabRoof.position.set(0, 2.15, -1.98);
  rootGroup.add(cabRoof);

  // Windshield & side windows
  const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.68, 0.08)), glassMat);
  windshield.position.set(0, 1.66, -3.05);
  windshield.rotation.x = 0.14;
  rootGroup.add(windshield);

  for (const sx of [-1.14, 1.14]) {
    const sideWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.58, 1.12)), glassMat);
    sideWin.position.set(sx, 1.68, -2.08);
    rootGroup.add(sideWin);

    // Side mirrors
    const mirrorArm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.06, 0.06)), darkChassisMat);
    mirrorArm.position.set(sx + Math.sign(sx) * 0.12, 1.62, -2.76);
    rootGroup.add(mirrorArm);

    const mirrorHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.16)), darkChassisMat);
    mirrorHead.position.set(sx + Math.sign(sx) * 0.24, 1.62, -2.76);
    rootGroup.add(mirrorHead);
  }

  // Grille & Headlights
  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.44, 0.06)), chromeMat);
  grille.position.set(0, 1.0, -3.08);
  rootGroup.add(grille);

  for (const sx of [-0.88, 0.88]) {
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.06)), headLightMat);
    hl.position.set(sx, 0.96, -3.08);
    rootGroup.add(hl);
  }

  // 3. Rooftop Emergency Strobe Lightbar
  const lightbarBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.56, 0.1, 0.32)),
    darkChassisMat
  );
  lightbarBase.position.set(0, 2.34, -2.08);
  rootGroup.add(lightbarBase);

  const amberStrobeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.26)), amberStrobeMat);
  amberStrobeL.position.set(-0.48, 2.42, -2.08);
  rootGroup.add(amberStrobeL);

  const redStrobeC = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.14, 0.26)), redStrobeMat);
  redStrobeC.position.set(0, 2.42, -2.08);
  rootGroup.add(redStrobeC);

  const amberStrobeR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.26)), amberStrobeMat);
  amberStrobeR.position.set(0.48, 2.42, -2.08);
  rootGroup.add(amberStrobeR);

  const beaconLight = new THREE.PointLight(0xff8c00, 0, 18, 1.8);
  beaconLight.position.set(0, 2.85, -2.08);
  // Intentionally detached from rootGroup: adding a PointLight mid-session changes
  // NUM_POINT_LIGHTS and triggers a multi-second WebGL shader recompile across the entire city.

  // 4. Tilting Hydraulic Slide-Back Flatbed Deck
  // Pivot near rear axle z = 2.65 so positive rotation.x drops the tail (z > 2.65) onto the asphalt!
  const deckPivotGroup = new THREE.Group();
  deckPivotGroup.position.set(0, 0.86, 2.65);
  rootGroup.add(deckPivotGroup);

  const deckLength = 5.45;
  const deckFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.38, 0.16, deckLength)),
    deckSteelMat
  );
  deckFloor.position.set(0, 0.08, -1.15); // spans z relative to pivot [-3.88 .. +1.58] -> world [-1.23 .. +4.23]
  deckPivotGroup.add(deckFloor);

  // Side hazard yellow rails along the deck
  for (const sx of [-1.21, 1.21]) {
    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 0.18, deckLength)),
      hazardYellowMat
    );
    rail.position.set(sx, 0.14, -1.15);
    deckPivotGroup.add(rail);
  }

  // Front bulkhead & hydraulic winch drum at deck head
  const bulkhead = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.32, 0.85, 0.12)),
    darkChassisMat
  );
  bulkhead.position.set(0, 0.56, -3.82);
  deckPivotGroup.add(bulkhead);

  const winchDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.62, 12)),
    chromeMat
  );
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(0, 0.34, -3.62);
  deckPivotGroup.add(winchDrum);

  // Winch tow cable extending aft onto the deck
  const cableMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 2.8, 8)),
    cableMat
  );
  cableMesh.rotation.x = Math.PI / 2;
  cableMesh.position.set(0, 0.24, -2.22);
  deckPivotGroup.add(cableMesh);

  // Beveled tail ramp lip
  const rearRampLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.34, 0.1, 0.58)),
    hazardYellowMat
  );
  rearRampLip.position.set(0, 0.03, 1.72);
  rearRampLip.rotation.x = 0.22;
  deckPivotGroup.add(rearRampLip);

  // Wheel chocks
  for (const sx of [-0.52, 0.52]) {
    const chock = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.24)),
      hazardYellowMat
    );
    chock.position.set(sx, 0.21, -2.55);
    deckPivotGroup.add(chock);
  }

  // Mount point on the deck floor for the towed vehicle
  const mountPoint = new THREE.Group();
  mountPoint.position.set(0, 0.16, -1.15);
  deckPivotGroup.add(mountPoint);

  // 5. Wheels (Front steerable + Dual Rear)
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 18));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 0.34, 12));
  rimGeo.rotateZ(Math.PI / 2);

  const wheelMeshes: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const addWheel = (x: number, y: number, z: number, steerable: boolean) => {
    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, chromeMat);
    spinGroup.add(tire, rim);
    wheelMeshes.push(spinGroup);

    if (steerable) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(x, y, z);
      steerPivot.add(spinGroup);
      frontSteerPivots.push(steerPivot);
      rootGroup.add(steerPivot);
    } else {
      spinGroup.position.set(x, y, z);
      rootGroup.add(spinGroup);
    }
  };

  addWheel(-1.04, 0.46, -2.18, true);
  addWheel(1.04, 0.46, -2.18, true);
  addWheel(-1.04, 0.46, 2.08, false);
  addWheel(1.04, 0.46, 2.08, false);
  addWheel(-1.04, 0.46, 3.04, false);
  addWheel(1.04, 0.46, 3.04, false);

  let wheelSpinAccum = 0;

  return {
    rootGroup,
    deckPivotGroup,
    mountPoint,
    setBeacons: (active: boolean, elapsedSec: number) => {
      if (!active) {
        amberStrobeMat.emissiveIntensity = 0.15;
        redStrobeMat.emissiveIntensity = 0.15;
        beaconLight.intensity = 0;
        return;
      }
      const pulse = Math.sin(elapsedSec * 16.5);
      const amberLit = pulse > 0;
      amberStrobeMat.emissiveIntensity = amberLit ? 1.85 : 0.2;
      redStrobeMat.emissiveIntensity = !amberLit ? 1.95 : 0.2;
      beaconLight.color.setHex(amberLit ? 0xff9f0a : 0xff2b4e);
      beaconLight.intensity = 2.2 + Math.abs(pulse) * 1.1;
    },
    updateMotion: (wheelSpeedMps: number, tiltAngleRad: number, wheelSteerRad: number, dt: number) => {
      deckPivotGroup.rotation.x = tiltAngleRad;
      wheelSpinAccum = (wheelSpinAccum - (wheelSpeedMps / 0.46) * dt) % (Math.PI * 2);
      for (let i = 0; i < wheelMeshes.length; i++) {
        wheelMeshes[i].rotation.x = wheelSpinAccum;
      }
      for (let i = 0; i < frontSteerPivots.length; i++) {
        frontSteerPivots[i].rotation.y = wheelSteerRad;
      }
    },
    dispose: () => {
      for (let i = 0; i < geos.length; i++) geos[i].dispose();
      for (let i = 0; i < mats.length; i++) mats[i].dispose();
    },
  };
}
