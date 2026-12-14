import * as THREE from 'three';
import { getOrCreateShowroomEnvMap } from './coreStub';
import type { WheelRig } from './car3d';
import {
  getCachedFerrariGlbCrewGeo,
  getSharedCabinOccupantMaterial,
} from './cabinOccupants';
import { createAdaptivePbrMaterial } from '../../../game/perfProfile';

const FERRARI_GLB_URLS = [
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r167/examples/models/gltf/ferrari.glb',
  'https://threejs.org/examples/models/gltf/ferrari.glb',
];
const DRACO_DECODER_URL = 'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';

let cachedTemplate: THREE.Object3D | null = null;
let loadStarted = false;
let loadFailed = false;
const pendingCallbacks: Array<(template: THREE.Object3D) => void> = [];

function startFerrariGlbLoad(delayMs = 650): void {
  if (loadStarted || loadFailed) return;
  loadStarted = true;

  // Defer Draco WASM worker & GLB network fetch until after first paint so startup is instantaneous!
  setTimeout(() => {
    Promise.all([
      import('three/examples/jsm/loaders/DRACOLoader.js'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
    ])
      .then(([{ DRACOLoader }, { GLTFLoader }]) => {
        const draco = new DRACOLoader();
        draco.setDecoderPath(DRACO_DECODER_URL);
        const loader = new GLTFLoader();
        loader.setDRACOLoader(draco);

        const tryLoad = (urlIdx: number) => {
    if (urlIdx >= FERRARI_GLB_URLS.length) {
      loadFailed = true;
      draco.dispose();
      return;
    }
    loader.load(
      FERRARI_GLB_URLS[urlIdx],
      (gltf) => {
        const rawCar = gltf.scene.children[0] || gltf.scene;
        rawCar.updateMatrixWorld(true);

        // Detect front vs rear axle in model space so nose strictly faces +Z in Midnight Rider!
        const wFl = rawCar.getObjectByName('wheel_fl');
        const wRl = rawCar.getObjectByName('wheel_rl');
        let needsFlipY = true;
        if (wFl && wRl) {
          const flPos = new THREE.Vector3();
          const rlPos = new THREE.Vector3();
          wFl.getWorldPosition(flPos);
          wRl.getWorldPosition(rlPos);
          // In Three.js ferrari.glb, front wheels sit at negative Z and rear wheels at positive Z
          needsFlipY = flPos.z < rlPos.z;
        }

        const normWrapper = new THREE.Group();
        if (needsFlipY) {
          rawCar.rotation.y = Math.PI;
        }
        normWrapper.add(rawCar);
        normWrapper.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(normWrapper);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Normalize to authentic 4.52m Ferrari 458 length and place tires flush on y = 0
        const targetLength = 4.52;
        const uniformScale = size.z > 0.1 ? targetLength / size.z : 1.0;
        rawCar.scale.multiplyScalar(uniformScale);
        normWrapper.updateMatrixWorld(true);

        const scaledBox = new THREE.Box3().setFromObject(normWrapper);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        rawCar.position.x -= scaledCenter.x;
        rawCar.position.z -= scaledCenter.z;
        rawCar.position.y -= scaledBox.min.y;
        normWrapper.updateMatrixWorld(true);

        const finalBox = new THREE.Box3().setFromObject(normWrapper);
        const roofMaxY = finalBox.max.y > 0.8 ? finalBox.max.y : 1.21;

        let wheelPos = { x: -0.35, y: Math.min(0.73, roofMaxY - 0.35), z: 0.36 };
        const swNode = rawCar.getObjectByName('steering_wheel');
        if (swNode) {
          const swBox = new THREE.Box3().setFromObject(swNode);
          if (!swBox.isEmpty()) {
            const swCenter = new THREE.Vector3();
            swBox.getCenter(swCenter);
            if (Math.abs(swCenter.x) > 0.12 && swCenter.y > 0.42 && swCenter.y < 1.05) {
              wheelPos = {
                x: swCenter.x,
                y: Math.min(swCenter.y, roofMaxY - 0.35),
                z: swCenter.z,
              };
            }
          }
        }

        normWrapper.userData.flippedY = needsFlipY;
        normWrapper.userData.wheelPos = wheelPos;
        cachedTemplate = normWrapper;
        draco.dispose();

        for (let i = 0; i < pendingCallbacks.length; i++) {
          pendingCallbacks[i](normWrapper);
        }
        pendingCallbacks.length = 0;
      },
      undefined,
      () => {
        tryLoad(urlIdx + 1);
      }
    );
  };

        tryLoad(0);
      })
      .catch(() => {
        loadFailed = true;
      });
  }, delayMs);
}

export function preloadFerrariGlb(): void {
  startFerrariGlbLoad(40);
}

const ferrariMatCache = new Map<string, THREE.Material>();
const _unflipAxis = new THREE.Vector3(0, 1, 0);
const _unflipQuat = new THREE.Quaternion().setFromAxisAngle(_unflipAxis, -Math.PI);
let templateEnvBound = false;

function getCachedFerrariMat<T extends THREE.Material>(key: string, factory: () => T): T {
  let m = ferrariMatCache.get(key) as T | undefined;
  if (!m) {
    m = factory();
    m.userData.shared = true;
    ferrariMatCache.set(key, m);
  }
  return m;
}

/**
 * Attaches a genuine cloned Three.js `ferrari.glb` CAD model (Ferrari 458 Italia by vicent091036)
 * with cached MeshPhysicalMaterial clearcoat paint, metallic alloy rims, optical glass,
 * and animated front-steering + spinning wheels. While loading (or if offline), keeps `fallbackGroup` visible!
 */
export function attachAuthenticFerrariGlb(params: {
  parentGroup: THREE.Group;
  fallbackGroup: THREE.Group;
  fallbackWheels: WheelRig[];
  activeWheelsOut: WheelRig[];
  bodyColorHex: string;
  rimColorHex: string;
}): void {
  const applyTemplate = (template: THREE.Object3D) => {
    const envMap = getOrCreateShowroomEnvMap();

    // Bind envMap to internal template materials ONCE instead of cloning materials on every spawn!
    if (!templateEnvBound) {
      templateEnvBound = true;
      template.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) {
          const mesh = node as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (m && 'envMap' in m) {
              (m as THREE.MeshStandardMaterial).envMap = envMap;
              (m as THREE.MeshStandardMaterial).envMapIntensity = 0.95;
              m.userData.shared = true;
            }
          }
        }
      });
    }

    const clone = template.clone(true);
    const flippedY = Boolean(template.userData.flippedY);

    const bodyMat = getCachedFerrariMat(`f458_body_${params.bodyColorHex}`, () => {
      const baseCol = new THREE.Color(params.bodyColorHex);
      const lum = baseCol.r * 0.299 + baseCol.g * 0.587 + baseCol.b * 0.114;
      if (lum > 0.65) baseCol.multiplyScalar(0.76);
      return createAdaptivePbrMaterial({
        color: baseCol,
        metalness: 0.56,
        roughness: 0.22,
        clearcoat: 0.86,
        clearcoatRoughness: 0.14,
        envMap,
        envMapIntensity: 0.82,
      });
    });

    const detailsMat = getCachedFerrariMat(`f458_rim_${params.rimColorHex}`, () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(params.rimColorHex).multiplyScalar(0.84),
        metalness: 0.84,
        roughness: 0.24,
        envMap,
        envMapIntensity: 0.86,
      })
    );

    const trimDarkMat = getCachedFerrariMat('f458_trim_dark', () =>
      new THREE.MeshStandardMaterial({
        color: 0x11151f,
        metalness: 0.58,
        roughness: 0.34,
        envMap,
        envMapIntensity: 0.78,
      })
    );

    const glassMat = getCachedFerrariMat('f458_glass_clear_v2', () =>
      createAdaptivePbrMaterial({
        color: 0x122c49,
        metalness: 0.12,
        roughness: 0.08,
        clearcoat: 0.85,
        clearcoatRoughness: 0.10,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        envMap,
        envMapIntensity: 1.02,
      })
    );

    const assignMat = (partName: string, mat: THREE.Material, isGlass = false) => {
      const target = clone.getObjectByName(partName);
      if (!target) return;
      target.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.material = mat;
          if (isGlass) {
            mesh.renderOrder = 3;
            mesh.castShadow = false;
          }
        }
      });
    };

    assignMat('body', bodyMat);
    assignMat('trim', trimDarkMat);
    assignMat('glass', glassMat, true);
    for (const rimName of ['rim_fl', 'rim_fr', 'rim_rl', 'rim_rr']) {
      assignMat(rimName, detailsMat);
    }

    // Attach Cached Single-Draw-Call Sculpted Driver (gripping CAD steering wheel) & Passenger!
    const wheelPos = (template.userData.wheelPos as { x: number; y: number; z: number }) || {
      x: -0.35,
      y: 0.72,
      z: 0.36,
    };
    const crewSeed = params.bodyColorHex
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const crewMesh = new THREE.Mesh(
      getCachedFerrariGlbCrewGeo(wheelPos, crewSeed),
      getSharedCabinOccupantMaterial()
    );
    crewMesh.castShadow = false;
    crewMesh.receiveShadow = true;
    clone.add(crewMesh);

    // Wire up 4 authentic GLTF wheel assemblies with +Z car-aligned front steering pivots & forward wheel spin!
    const glbWheels: WheelRig[] = [];
    const wheelDefs: Array<{ name: string; isFront: boolean }> = [
      { name: 'wheel_fl', isFront: true },
      { name: 'wheel_fr', isFront: true },
      { name: 'wheel_rl', isFront: false },
      { name: 'wheel_rr', isFront: false },
    ];

    for (const wd of wheelDefs) {
      const wheelObj = clone.getObjectByName(wd.name);
      if (wheelObj && wheelObj.parent) {
        const parent = wheelObj.parent;
        const origQuat = wheelObj.quaternion.clone();

        const wheelSocket = new THREE.Group();
        wheelSocket.position.copy(wheelObj.position);
        wheelSocket.scale.copy(wheelObj.scale);
        if (flippedY) {
          wheelSocket.rotation.y = Math.PI;
        }

        const steerPivot = new THREE.Group();
        const spinPivot = new THREE.Group();

        wheelObj.position.set(0, 0, 0);
        wheelObj.scale.set(1, 1, 1);
        if (flippedY) {
          wheelObj.quaternion.copy(_unflipQuat).multiply(origQuat);
        }

        spinPivot.add(wheelObj);
        steerPivot.add(spinPivot);
        wheelSocket.add(steerPivot);
        parent.add(wheelSocket);

        glbWheels.push({
          steerG: steerPivot,
          spinG: spinPivot,
          isFront: wd.isFront,
        });
      }
    }

    // Hide procedural body fallback cleanly and activate authentic Three.js Ferrari 458 GLB!
    params.fallbackGroup.visible = false;
    params.parentGroup.add(clone);

    if (glbWheels.length > 0) {
      params.activeWheelsOut.length = 0;
      for (const gw of glbWheels) {
        params.activeWheelsOut.push(gw);
      }
    }
  };

  if (cachedTemplate) {
    applyTemplate(cachedTemplate);
  } else {
    // Keep fallback wheels active until async GLB finishes downloading
    params.activeWheelsOut.length = 0;
    for (const fw of params.fallbackWheels) {
      params.activeWheelsOut.push(fw);
    }
    pendingCallbacks.push(applyTemplate);
    startFerrariGlbLoad();
  }
}

export function warmUpDracoGlbCache(): void {
  startFerrariGlbLoad(0);
}

