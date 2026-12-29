import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCyberCockpitRig, CockpitRig } from '../game/cockpit';
import {
  buildVehicleCockpitManager,
  CockpitVehicleKind,
  VehicleCockpitManager,
} from '../game/vehicleCockpits';
import {
  buildPlayerCharacter3D,
  PlayerCharacterRig,
} from '../game/playerCharacter3d';
import {
  CharacterLabTuning,
  LabMode,
  LabVehicleId,
  VehicleHandTuning,
} from '../game/lab/labTypesAndDefaults';

export type LabCameraPresetId =
  | 'fpv'
  | 'orbit360'
  | 'threeQuarter'
  | 'left'
  | 'top'
  | 'closeup';

export type LabHandAnimId =
  | 'idle'
  | 'left'
  | 'right'
  | 'accel'
  | 'brake'
  | 'slalom';

export type LabCharAnimId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'crouch'
  | 'turn';

interface LabViewport3DProps {
  mode: LabMode;
  vehicleId: LabVehicleId;
  vehicleTuning: VehicleHandTuning;
  characterTuning: CharacterLabTuning;
  cameraPreset: LabCameraPresetId;
  cameraPresetSeq: number;
  handAnim: LabHandAnimId;
  charAnim: LabCharAnimId;
  manualSteer: number | null;
  previewSpeedKmh: number;
  charSpeedMul: number;
  charPaused: boolean;
}

interface CameraGoal {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

function getCameraGoal(
  mode: LabMode,
  vehicleId: LabVehicleId,
  preset: LabCameraPresetId,
  fovFromTuning: number
): CameraGoal {
  if (mode === 'character') {
    switch (preset) {
      case 'fpv':
        return { pos: new THREE.Vector3(0, 1.56, 0.22), target: new THREE.Vector3(0, 1.5, -1.2), fov: fovFromTuning };
      case 'threeQuarter':
        return { pos: new THREE.Vector3(1.8, 1.35, -2.1), target: new THREE.Vector3(0, 0.96, 0), fov: 42 };
      case 'left':
        return { pos: new THREE.Vector3(-2.6, 1.12, 0.0), target: new THREE.Vector3(0, 0.96, 0), fov: 40 };
      case 'top':
        return { pos: new THREE.Vector3(0.01, 3.6, -0.7), target: new THREE.Vector3(0, 0.85, 0), fov: 42 };
      case 'closeup':
        return { pos: new THREE.Vector3(0.42, 1.56, -0.95), target: new THREE.Vector3(0, 1.52, 0), fov: 36 };
      case 'orbit360':
      default:
        return { pos: new THREE.Vector3(1.15, 1.28, -2.65), target: new THREE.Vector3(0, 0.96, 0), fov: 42 };
    }
  }

  const isMoto = vehicleId === 'moto';
  const isBus = vehicleId === 'bus';
  const isWheel =
    vehicleId === 'car' || vehicleId === 'taxi' || vehicleId === 'marshrutka' || isBus;
  const targetZ = isMoto ? -1.04 : isBus ? -0.54 : isWheel ? -0.45 : -0.52;
  const targetY = isMoto ? -0.52 : -0.22;

  switch (preset) {
    case 'fpv':
      return {
        pos: new THREE.Vector3(0, 0, 0),
        target: new THREE.Vector3(0, targetY * 0.45, targetZ),
        fov: fovFromTuning,
      };
    case 'threeQuarter':
      return {
        pos: new THREE.Vector3(isMoto ? 1.15 : isBus ? 0.88 : 0.72, isMoto ? -0.18 : 0.16, isMoto ? -0.18 : isBus ? 0.34 : 0.28),
        target: new THREE.Vector3(0, targetY, targetZ),
        fov: 46,
      };
    case 'left':
      return {
        pos: new THREE.Vector3(isMoto ? -1.25 : isBus ? -1.02 : -0.85, isMoto ? -0.28 : 0.08, targetZ + 0.15),
        target: new THREE.Vector3(0, targetY, targetZ),
        fov: 46,
      };
    case 'top':
      return {
        pos: new THREE.Vector3(0.01, isMoto ? 0.95 : isBus ? 0.78 : 0.65, targetZ + 0.46),
        target: new THREE.Vector3(0, targetY, targetZ),
        fov: 48,
      };
    case 'closeup':
      return {
        pos: new THREE.Vector3(isMoto ? 0.48 : isBus ? 0.34 : 0.26, isMoto ? -0.42 : -0.04, isMoto ? -0.68 : isBus ? -0.12 : -0.08),
        target: new THREE.Vector3(isMoto ? 0.44 : isBus ? 0.18 : 0.12, targetY + (isMoto ? -0.04 : 0.03), targetZ),
        fov: 38,
      };
    case 'orbit360':
    default:
      return {
        pos: new THREE.Vector3(isMoto ? 0.98 : isBus ? 0.68 : 0.56, isMoto ? -0.06 : 0.22, isMoto ? 0.15 : isBus ? 0.58 : 0.48),
        target: new THREE.Vector3(0, targetY, targetZ),
        fov: 48,
      };
  }
}

export const LabViewport3D: React.FC<LabViewport3DProps> = ({
  mode,
  vehicleId,
  vehicleTuning,
  characterTuning,
  cameraPreset,
  cameraPresetSeq,
  handAnim,
  charAnim,
  manualSteer,
  previewSpeedKmh,
  charSpeedMul,
  charPaused,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    mode,
    vehicleId,
    vehicleTuning,
    characterTuning,
    cameraPreset,
    handAnim,
    charAnim,
    manualSteer,
    previewSpeedKmh,
    charSpeedMul,
    charPaused,
  });

  propsRef.current = {
    mode,
    vehicleId,
    vehicleTuning,
    characterTuning,
    cameraPreset,
    handAnim,
    charAnim,
    manualSteer,
    previewSpeedKmh,
    charSpeedMul,
    charPaused,
  };

  const goalRef = useRef<CameraGoal | null>(null);
  const lerpCameraRef = useRef(false);
  const motoRigRef = useRef<CockpitRig | null>(null);
  const vehicleMgrRef = useRef<VehicleCockpitManager | null>(null);
  const charRigRef = useRef<PlayerCharacterRig | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);

  useEffect(() => {
    const fov =
      mode === 'character'
        ? characterTuning.framing.cameraFovDeg
        : vehicleTuning.framing.cameraFovDeg;
    goalRef.current = getCameraGoal(mode, vehicleId, cameraPreset, fov);
    lerpCameraRef.current = true;
  }, [mode, vehicleId, cameraPreset, cameraPresetSeq]);

  // Apply live tuning immediately to preview rigs whenever sliders change (does NOT touch live game!)
  useEffect(() => {
    if (vehicleId === 'moto') {
      motoRigRef.current?.applyTuning(vehicleTuning);
    } else {
      vehicleMgrRef.current?.applyTuning(vehicleId as CockpitVehicleKind, vehicleTuning);
    }
  }, [vehicleId, vehicleTuning]);

  useEffect(() => {
    const cr = charRigRef.current;
    if (!cr) return;
    cr.applyTuning(characterTuning);
    cr.setAppearance(characterTuning.appearance);
  }, [characterTuning]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || 800, mount.clientHeight || 600);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b0f17');
    scene.fog = new THREE.FogExp2('#0b0f17', 0.085);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.03,
      60
    );

    const initGoal = getCameraGoal(
      propsRef.current.mode,
      propsRef.current.vehicleId,
      propsRef.current.cameraPreset,
      propsRef.current.vehicleTuning.framing.cameraFovDeg
    );
    camera.position.copy(initGoal.pos);
    camera.fov = initGoal.fov;
    camera.updateProjectionMatrix();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.copy(initGoal.target);
    controls.minDistance = 0.08;
    controls.maxDistance = 8.5;
    controls.update();

    const onUserInteract = () => {
      lerpCameraRef.current = false;
    };
    controls.addEventListener('start', onUserInteract);

    // Three-point studio lighting + subtle hemisphere bounce
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    keyLight.position.set(2.8, 4.2, 3.1);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    fillLight.position.set(-3.2, 2.0, 1.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf59e0b, 0.65);
    rimLight.position.set(-1.5, 2.6, -3.5);
    scene.add(rimLight);

    // Studio Grid Floor
    const grid = new THREE.GridHelper(14, 28, 0x334155, 0x1e293b);
    grid.position.y = propsRef.current.mode === 'character' ? 0 : -0.9;
    scene.add(grid);
    gridRef.current = grid;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Build production rigs inside the isolated lab scene
    const motoRig = buildCyberCockpitRig(maxAniso, '#0ea5e9', '#38bdf8');
    motoRig.cockpitGroup.visible = false;
    scene.add(motoRig.cockpitGroup);
    motoRigRef.current = motoRig;

    const vehicleMgr = buildVehicleCockpitManager(maxAniso);
    vehicleMgr.setVisible(null);
    scene.add(vehicleMgr.cockpitGroup);
    vehicleMgrRef.current = vehicleMgr;

    const charRig = buildPlayerCharacter3D();
    charRig.setFirstPersonMode(false);
    charRig.setBagCarried(true);
    charRig.setAppearance(propsRef.current.characterTuning.appearance);
    charRig.applyTuning(propsRef.current.characterTuning);
    charRig.rootGroup.visible = false;
    scene.add(charRig.rootGroup);
    charRigRef.current = charRig;

    // Apply initial draft tuning
    if (propsRef.current.vehicleId === 'moto') {
      motoRig.applyTuning(propsRef.current.vehicleTuning);
    } else {
      vehicleMgr.applyTuning(
        propsRef.current.vehicleId as CockpitVehicleKind,
        propsRef.current.vehicleTuning
      );
    }

    const resizeObserver = new ResizeObserver(() => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    resizeObserver.observe(mount);

    let rafId = 0;
    let lastTime = performance.now();
    let simTime = 0;
    let charYaw = 0;
    let lastKey = '';

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const p = propsRef.current;
      if (!(p.mode === 'character' && p.charPaused)) {
        simTime += dt;
      }

      const activeKey = `${p.mode}|${p.vehicleId}`;
      if (activeKey !== lastKey) {
        lastKey = activeKey;
        if (p.mode === 'character') {
          motoRig.cockpitGroup.visible = false;
          vehicleMgr.setVisible(null);
          charRig.rootGroup.visible = true;
          grid.position.y = 0;
        } else if (p.vehicleId === 'moto') {
          charRig.rootGroup.visible = false;
          vehicleMgr.setVisible(null);
          motoRig.cockpitGroup.visible = true;
          motoRig.applyTuning(p.vehicleTuning);
          grid.position.y = -0.9;
        } else {
          charRig.rootGroup.visible = false;
          motoRig.cockpitGroup.visible = false;
          vehicleMgr.setVisible(p.vehicleId as CockpitVehicleKind);
          vehicleMgr.applyTuning(p.vehicleId as CockpitVehicleKind, p.vehicleTuning);
          grid.position.y = -0.78;
        }
      }

      // Smoothly transition camera preset until user grabs OrbitControls
      const g = goalRef.current;
      if (g && lerpCameraRef.current) {
        const k = 1 - Math.exp(-8 * dt);
        camera.position.lerp(g.pos, k);
        controls.target.lerp(g.target, k);
        if (Math.abs(camera.fov - g.fov) > 0.05) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, g.fov, k);
          camera.updateProjectionMatrix();
        }
        if (
          camera.position.distanceTo(g.pos) < 0.008 &&
          controls.target.distanceTo(g.target) < 0.008
        ) {
          lerpCameraRef.current = false;
        }
      } else if (p.cameraPreset === 'fpv') {
        const targetFov =
          p.mode === 'character'
            ? p.characterTuning.framing.cameraFovDeg
            : p.vehicleTuning.framing.cameraFovDeg;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }
      }

      controls.update();

      if (p.mode === 'hands') {
        let steer = 0;
        let throttle = 0;
        let brake = 0;
        let clutch = 0;
        let speedKmh = p.previewSpeedKmh;

        if (p.manualSteer !== null) {
          steer = p.manualSteer;
        } else if (p.handAnim === 'left') {
          steer = -0.92;
        } else if (p.handAnim === 'right') {
          steer = 0.92;
        } else if (p.handAnim === 'slalom') {
          steer = Math.sin(simTime * 2.1) * 0.95;
        }

        if (p.handAnim === 'accel') {
          throttle = 1;
          speedKmh = Math.max(speedKmh, 145);
        } else if (p.handAnim === 'brake') {
          brake = 1;
          clutch = 0.7;
          speedKmh = Math.max(20, speedKmh * 0.5);
        } else if (p.handAnim === 'idle') {
          throttle = 0.08;
        } else {
          throttle = 0.55;
        }

        const leanMax = p.vehicleTuning.anim.steerMaxRad;
        if (p.vehicleId === 'moto') {
          motoRig.updateCockpit(
            {
              speedKmh,
              maxSpeedKmh: 280,
              rideMode: 2,
              transmissionMode: 'auto',
              manualGear: 3,
              revLimiterActive: false,
              highBeam: true,
              weatherPreset: 'clear',
              throttle01: throttle,
              brake01: brake,
              clutch01: clutch,
              forkDive01: brake * 0.65,
              wheelieAngle: p.handAnim === 'accel' ? 0.08 : 0,
              mirrorBlips: [],
              hp: 100,
              nitro: 80,
              combo: 1,
              isAccelerating: throttle > 0.35,
              isBoosting: false,
              isBraking: brake > 0.3,
              isOncoming: false,
              warnLeft: false,
              warnRight: false,
              bodyHex: '#0ea5e9',
              neonHex: '#38bdf8',
              dashboardStyle: 'moto_neon',
              timeSec: simTime,
            },
            steer * leanMax,
            0,
            dt
          );
        } else {
          vehicleMgr.update(
            p.vehicleId as CockpitVehicleKind,
            {
              speedKmh,
              maxSpeedKmh: 220,
              steerFiltered: steer,
              leanAngle: steer * 0.32,
              throttle01: throttle,
              brake01: brake,
              highBeam: true,
              weatherPreset: 'clear',
              mirrorBlips: [],
              hp: 100,
              bodyHex: p.vehicleId === 'taxi' ? '#f59e0b' : '#0ea5e9',
              neonHex: '#38bdf8',
              dashboardStyle: 'moto_neon',
              timeSec: simTime,
              warnLeft: false,
              warnRight: false,
              isBoosting: false,
              fuelFraction: 0.78,
              isFuelEmpty: false,
              oncomingFlag: false,
              nitro: 80,
            },
            dt
          );
        }
      } else {
        let signedSpeed = 0;
        let isRunning = false;
        let crouch01 = 0;
        let jumpOffsetY = 0;
        let verticalVelY = 0;
        let isGrounded = true;
        let turnRate = 0;

        if (p.charAnim === 'walk') {
          signedSpeed = 1.65 * p.charSpeedMul;
        } else if (p.charAnim === 'run') {
          signedSpeed = 4.65 * p.charSpeedMul;
          isRunning = true;
        } else if (p.charAnim === 'crouch') {
          crouch01 = 1;
          signedSpeed = 0;
        } else if (p.charAnim === 'jump') {
          const cycle = (simTime * 1.15) % 1;
          const h = p.characterTuning.anim.jumpHeightMeters;
          if (cycle < 0.72) {
            const u = cycle / 0.72;
            jumpOffsetY = 4 * h * u * (1 - u);
            verticalVelY = (4 * h * (1 - 2 * u)) / 0.72;
            isGrounded = false;
          } else {
            jumpOffsetY = 0;
            verticalVelY = 0;
            isGrounded = true;
          }
        } else if (p.charAnim === 'turn') {
          signedSpeed = 1.1 * p.charSpeedMul;
          turnRate = 1.8;
          if (!p.charPaused) charYaw += dt * 1.45;
        } else {
          charYaw = THREE.MathUtils.damp(charYaw, 0, 5, dt);
        }

        if (p.charAnim !== 'turn') {
          charYaw = THREE.MathUtils.damp(charYaw, 0, 6, dt);
        }

        charRig.updateLocomotion({
          worldX: 0,
          groundY: 0,
          worldZ: 0,
          headingYaw: charYaw,
          signedSpeedMps: signedSpeed,
          lateralSpeedMps: 0,
          isRunning,
          turnRateRad: turnRate,
          timeSec: simTime,
          dt: p.charPaused ? 0.0001 : dt,
          jumpOffsetY,
          verticalVelY,
          isGrounded,
          crouch01,
          landingImpact01: 0,
          camLookRelYaw: 0,
          camLookRelPitch: 0,
        });
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onUserInteract);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      motoRig.dispose();
      vehicleMgr.dispose();
      charRig.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      motoRigRef.current = null;
      vehicleMgrRef.current = null;
      charRigRef.current = null;
      gridRef.current = null;
    };
  }, []);

  return (
    <div ref={mountRef} className="relative w-full h-full overflow-hidden bg-[#0b0f17]">
      {contextLost && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#0b0f17] text-slate-300 text-sm p-6 text-center">
          <div className="font-semibold text-amber-400">3D-просмотр временно недоступен</div>
          <div className="text-xs text-slate-400 max-w-sm">
            Контекст WebGL был сброшен. Все ползунки, живой .ts-код и кнопка «Применить в игру» продолжают работать.
          </div>
        </div>
      )}
    </div>
  );
};
