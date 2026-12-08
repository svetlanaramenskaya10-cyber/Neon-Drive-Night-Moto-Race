import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';

export interface CarConditionVisualHandle {
  overlayGroup: THREE.Group;
  applyCondition: (opts: {
    bodyHealth: number;
    engineHealth: number;
    cleanliness: number;
    isForSale?: boolean;
  }) => void;
  updateAnimation: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Lightweight per-car visual condition decorator attached on top of `Car3DInstance.group`
 * without mutating `car3d.ts` shared geometry or material caches.
 */
export function attachCarConditionOverlay(
  carGroup: THREE.Group,
  halfW = 0.98,
  halfL = 2.25
): CarConditionVisualHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const overlayGroup = new THREE.Group();
  carGroup.add(overlayGroup);

  const rustMat = track(
    createAdaptivePbrMaterial({
      color: '#451a03',
      roughness: 0.92,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
    })
  );
  const dentMetalMat = track(
    createAdaptivePbrMaterial({
      color: '#334155',
      roughness: 0.72,
      metalness: 0.55,
    })
  );
  const mudMat = track(
    createAdaptivePbrMaterial({
      color: '#57534e',
      roughness: 0.96,
      metalness: 0.02,
      transparent: true,
      opacity: 0.75,
    })
  );
  const crackGlassMat = track(
    new THREE.MeshBasicMaterial({
      color: '#cbd5e1',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const smokeMat = track(
    new THREE.MeshBasicMaterial({
      color: '#9ca3af',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  const glossRingMat = track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  const saleBeaconMat = track(
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.85,
    })
  );

  // 1. Body damage group (crumpled front-left fender plate, crooked bumper trim, hood scratch bars)
  const damageGroup = new THREE.Group();
  const crookedBumper = new THREE.Mesh(
    track(new THREE.BoxGeometry(halfW * 1.45, 0.14, 0.16)),
    dentMetalMat
  );
  crookedBumper.position.set(-0.14, 0.25, -halfL - 0.02);
  crookedBumper.rotation.z = -0.14;
  crookedBumper.rotation.y = 0.09;

  const dentPatchF = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.62, 0.12, 0.54)),
    rustMat
  );
  dentPatchF.position.set(-halfW * 0.42, 0.76, -halfL * 0.58);
  dentPatchF.rotation.set(0.08, 0.15, -0.12);

  const dentPatchSide = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.07, 0.32, 0.95)),
    dentMetalMat
  );
  dentPatchSide.position.set(halfW + 0.01, 0.54, 0.12);
  dentPatchSide.rotation.x = 0.09;

  const windshieldCrack = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.85, 0.025, 0.02)),
    crackGlassMat
  );
  windshieldCrack.position.set(0.18, 1.08, -halfL * 0.28);
  windshieldCrack.rotation.z = 0.46;

  damageGroup.add(crookedBumper, dentPatchF, dentPatchSide, windshieldCrack);
  damageGroup.visible = false;
  overlayGroup.add(damageGroup);

  // 2. Dirt & mud splashes group along sills, hood dust, rear apron
  const dirtGroup = new THREE.Group();
  const mudSideL = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.06, 0.24, halfL * 1.45)),
    mudMat
  );
  mudSideL.position.set(-halfW - 0.008, 0.32, 0);
  const mudSideR = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.06, 0.24, halfL * 1.45)),
    mudMat
  );
  mudSideR.position.set(halfW + 0.008, 0.32, 0);
  const mudRear = new THREE.Mesh(
    track(new THREE.BoxGeometry(halfW * 1.65, 0.26, 0.07)),
    mudMat
  );
  mudRear.position.set(0, 0.36, halfL + 0.01);
  const hoodDust = new THREE.Mesh(
    track(new THREE.BoxGeometry(halfW * 1.32, 0.03, halfL * 0.58)),
    mudMat
  );
  hoodDust.position.set(0, 0.77, -halfL * 0.55);
  dirtGroup.add(mudSideL, mudSideR, mudRear, hoodDust);
  dirtGroup.visible = false;
  overlayGroup.add(dirtGroup);

  // 3. Engine smoke puffs (for bad engines < 45%)
  const smokeGroup = new THREE.Group();
  const smokeSpheres: THREE.Mesh[] = [];
  const smokeGeo = track(new THREE.SphereGeometry(0.18, 8, 6));
  for (let i = 0; i < 3; i++) {
    const sm = new THREE.Mesh(smokeGeo, smokeMat);
    sm.position.set((i - 1) * 0.14, 0.92 + i * 0.24, -halfL * 0.62);
    smokeGroup.add(sm);
    smokeSpheres.push(sm);
  }
  smokeGroup.visible = false;
  overlayGroup.add(smokeGroup);

  // 4. Fresh detail / showroom gloss aura + optional "НА ПРОДАЖЕ" rooftop triangle tag
  const glossRing = new THREE.Mesh(
    track(new THREE.RingGeometry(halfW * 1.15, halfW * 1.24, 32)),
    glossRingMat
  );
  glossRing.rotation.x = -Math.PI / 2;
  glossRing.position.set(0, 0.02, 0);
  glossRing.visible = false;
  overlayGroup.add(glossRing);

  const saleCone = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.18, 0)),
    saleBeaconMat
  );
  saleCone.position.set(0, 1.92, 0);
  saleCone.visible = false;
  overlayGroup.add(saleCone);

  let currentEngineSmoking = false;
  let hasGloss = false;
  let hasSaleTag = false;

  return {
    overlayGroup,
    applyCondition({ bodyHealth, engineHealth, cleanliness, isForSale }) {
      const severeDmg = bodyHealth < 55;
      const moderateDmg = bodyHealth < 82;
      damageGroup.visible = moderateDmg;
      crookedBumper.visible = severeDmg;
      dentPatchF.visible = moderateDmg;
      dentPatchSide.visible = bodyHealth < 68;
      windshieldCrack.visible = bodyHealth < 52;
      // Subtle suspension tilt when damaged
      carGroup.rotation.z = bodyHealth < 45 ? -0.045 : bodyHealth < 70 ? -0.018 : 0;

      dirtGroup.visible = cleanliness < 68;
      mudMat.opacity = cleanliness < 30 ? 0.86 : cleanliness < 50 ? 0.62 : 0.36;
      hoodDust.visible = cleanliness < 52;

      currentEngineSmoking = engineHealth < 45;
      smokeGroup.visible = currentEngineSmoking;

      hasGloss = cleanliness >= 90 && bodyHealth >= 92;
      glossRing.visible = hasGloss;

      hasSaleTag = Boolean(isForSale);
      saleCone.visible = hasSaleTag;
    },
    updateAnimation(elapsedSec: number) {
      if (currentEngineSmoking) {
        for (let i = 0; i < smokeSpheres.length; i++) {
          const phase = (elapsedSec * 0.9 + i * 0.33) % 1;
          const s = smokeSpheres[i];
          s.position.y = 0.86 + phase * 0.95;
          s.position.x = Math.sin(elapsedSec * 2.4 + i) * 0.14;
          s.scale.setScalar(0.65 + phase * 1.15);
        }
      }
      if (hasSaleTag) {
        saleCone.rotation.y = elapsedSec * 1.8;
        saleCone.position.y = 1.92 + Math.sin(elapsedSec * 3.1) * 0.08;
      }
      if (hasGloss) {
        glossRingMat.opacity = 0.28 + Math.sin(elapsedSec * 2.5) * 0.12;
      }
    },
    dispose() {
      carGroup.remove(overlayGroup);
      carGroup.rotation.z = 0;
      for (const d of disposables) d.dispose();
    },
  };
}
