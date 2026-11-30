import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  CarChassisId,
  CarVisualTuning,
  ComputedCarPhysics,
  getStageSpec,
  TrackBiomeId,
  TrafficChassisId,
} from './core';
import { createCar3D, Car3DInstance } from './car3d';
import {
  buildVehicleTuning,
  FULL_NEON_DRIFT_TRAFFIC_ROSTER,
  TRAFFIC_BLUEPRINTS,
} from '../midnightRider/game/entities';
import { sound } from './sound';
import { GameplayCheckpoint } from '../save/save-manager';
import {
  getOrCreateAsphaltTexture,
  getOrCreateShowroomEnvMap,
  getOrCreateTireTreadTexture,
} from './environment/textures';
import { getFreeWorldHeight } from './environment/freeWorldTerrain';
import {
  getOrCreateFreeWorldStaticEnv,
  isFreeWorldSpotClear,
  type FreeWorldBoxCollider,
  type FreeWorldCircleCollider,
} from './environment/freeWorldEnv';
import {
  CoinCurrency,
  CURRENCY_CONFIG,
  createCyberCoinMesh,
  createCyberRampMesh,
  createSpeedPadMesh,
  createLaserBarrierMesh,
  createHighwayArchMesh,
  createTrafficConeMesh,
  buildHighwaySegment,
} from './environment/trackProps';
import { createCityCircuit, type CityCircuitData } from './circuit/cityCircuit';
import { createAdaptivePbrMaterial, getPerfProfile, syncPerfProfileFromGl } from './perfProfile';

export type GameMode = 'garage' | 'race' | 'endless' | 'freeworld' | 'circuit';
export type CameraMode = 'chase' | 'far' | 'hood';
export type { CoinCurrency };

export type SpeedMode = 1 | 2 | 3;

export interface HudTelemetry {
  speedKmh: number;
  speedMode: SpeedMode;
  isReversing: boolean;
  isParked: boolean;
  driftScore: number;
  driftCombo: number;
  isDrifting: boolean;
  isAirborne: boolean;
  isOncomingLane: boolean;
  countdownText: string | null;
  sessionCoins: number;
  roadCoins: number;
  driftBonusCoins: number;
  usdCollected: number;
  eurCollected: number;
  btcCollected: number;
  distanceMeters: number;
  raceProgressPct: number;
  position: number;
  totalRacers: number;
  nitroPct: number;
  nitroActive: boolean;
  empPct: number;
  hullHp: number;
  maxHullHp: number;
  shieldTimer: number;
  magnetBoostTimer: number;
  jumpsCount: number;
  nearMissCount: number;
  stageLevel: number;
  difficultyFlowPct: number;
  magnetRadiusMeters: number;
  eventBanner: string | null;
  radarPoints: Array<{ x: number; z: number; type: 'coin' | 'rival' | 'ramp' }>;
  lapCurrent?: number;
  lapTotal?: number;
}

export interface SessionSummaryData {
  mode: 'race' | 'endless' | 'freeworld' | 'circuit';
  crashed: boolean;
  position: number;
  totalRacers: number;
  distanceMeters: number;
  roadCoins: number;
  driftBonusCoins: number;
  placePrizeCoins: number;
  totalEarned: number;
  usdCollected: number;
  eurCollected: number;
  btcCollected: number;
  maxDriftScore: number;
  jumpsCount: number;
  nearMissCount: number;
}

export interface TouchInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  drift: boolean;
  nitro: boolean;
}

interface ThreeViewportProps {
  mode: GameMode;
  sessionId: number;
  isPaused: boolean;
  carId: CarChassisId;
  bodyColor: string;
  neonColor: string;
  visualTuning: CarVisualTuning;
  biome: TrackBiomeId;
  selectedStage: number;
  weatherRain: boolean;
  physicsSpec: ComputedCarPhysics;
  speedMode: SpeedMode;
  cameraMode: CameraMode;
  freeWorldNight: boolean;
  respawnTrigger: number;
  reviveTrigger: number;
  empTrigger: number;
  hornTrigger: number;
  finishFreeWorldTrigger: number;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  onHudUpdate: (hud: HudTelemetry) => void;
  onSessionEnd: (summary: SessionSummaryData) => void;
  resumeCheckpoint?: GameplayCheckpoint | null;
  onSnapshotCheckpointRef?: React.MutableRefObject<(() => GameplayCheckpoint | null) | null>;
  onReady?: () => void;
}

const RACE_FINISH_DISTANCE = 3500; // meters

const STUNT_RAMP_LANES = [-6, 0];
const SPEED_PAD_LANES = [-6, 0, 6];
const BARRIER_LANES = [-6, 0];
const COIN_LANES = [-12, -6, 0, 6, 12];
const CURRENCY_CYCLE: CoinCurrency[] = ['usd', 'eur', 'btc'];

const SHARED_PARTICLE_GEO = new THREE.SphereGeometry(0.26, 8, 6);
SHARED_PARTICLE_GEO.userData.shared = true;

const SHARED_TIRE_MARK_GEO = new THREE.PlaneGeometry(0.38, 1.35);
SHARED_TIRE_MARK_GEO.rotateX(-Math.PI / 2);
SHARED_TIRE_MARK_GEO.userData.shared = true;



// Pre-allocated module-scope math temporaries (zero per-frame GC allocations!)
const _dummyObj = new THREE.Object3D();
const _colorTmp = new THREE.Color();
const _fwd = new THREE.Vector3();
const _side = new THREE.Vector3();
const _rearAxle = new THREE.Vector3();
const _leftW = new THREE.Vector3();
const _rightW = new THREE.Vector3();
const _smokePos = new THREE.Vector3();
const _pipePos = new THREE.Vector3();
const _velTmp = new THREE.Vector3();
const _posTmp = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _aiPosTmp = new THREE.Vector3();
const _coinPullTmp = new THREE.Vector3();

export const ThreeViewport: React.FC<ThreeViewportProps> = ({
  mode,
  sessionId,
  isPaused,
  carId,
  bodyColor,
  neonColor,
  visualTuning,
  biome,
  selectedStage,
  weatherRain,
  physicsSpec,
  speedMode,
  cameraMode,
  freeWorldNight,
  respawnTrigger,
  reviveTrigger,
  empTrigger,
  hornTrigger,
  finishFreeWorldTrigger,
  touchInputRef,
  onHudUpdate,
  onSessionEnd,
  resumeCheckpoint,
  onSnapshotCheckpointRef,
  onReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  // Keep a single persistent WebGLRenderer across all races, restarts, and garage edits!
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  const latestPropsRef = useRef({
    mode,
    sessionId,
    isPaused,
    carId,
    bodyColor,
    neonColor,
    visualTuning,
    biome,
    selectedStage,
    weatherRain,
    physicsSpec,
    speedMode,
    cameraMode,
    freeWorldNight,
    onHudUpdate,
    onSessionEnd,
    onReady,
  });

  useEffect(() => {
    latestPropsRef.current = {
      mode,
      sessionId,
      isPaused,
      carId,
      bodyColor,
      neonColor,
      visualTuning,
      biome,
      selectedStage,
      weatherRain,
      physicsSpec,
      speedMode,
      cameraMode,
      freeWorldNight,
      onHudUpdate,
      onSessionEnd,
      onReady,
    };
  });

  const respawnFnRef = useRef<(() => void) | null>(null);
  const reviveFnRef = useRef<(() => void) | null>(null);
  const empFnRef = useRef<(() => void) | null>(null);
  const hornFnRef = useRef<(() => void) | null>(null);
  const finishFreeWorldFnRef = useRef<(() => void) | null>(null);
  const rebuildPlayerCarRef = useRef<
    | ((
        nextCarId: CarChassisId,
        nextBody: string,
        nextNeon: string,
        nextVisual: CarVisualTuning
      ) => void)
    | null
  >(null);

  useEffect(() => {
    if (respawnTrigger > 0) respawnFnRef.current?.();
  }, [respawnTrigger]);

  useEffect(() => {
    if (reviveTrigger > 0) reviveFnRef.current?.();
  }, [reviveTrigger]);

  useEffect(() => {
    if (empTrigger > 0) empFnRef.current?.();
  }, [empTrigger]);

  useEffect(() => {
    if (hornTrigger > 0) hornFnRef.current?.();
  }, [hornTrigger]);

  useEffect(() => {
    if (finishFreeWorldTrigger > 0) finishFreeWorldFnRef.current?.();
  }, [finishFreeWorldTrigger]);

  // Hot-swap player 3D car in-place (< 0.2ms) without rebuilding the scene or shadow maps!
  useEffect(() => {
    rebuildPlayerCarRef.current?.(carId, bodyColor, neonColor, visualTuning);
  }, [
    carId,
    bodyColor,
    neonColor,
    visualTuning.spoiler,
    visualTuning.roofScoop,
    visualTuning.hood,
    visualTuning.bodyKit,
    visualTuning.rimStyle,
    visualTuning.vinylStyle,
    visualTuning.vinylColor,
    visualTuning.windowTint,
  ]);

  // Dispose renderer only when component fully unmounts
  useEffect(() => {
    return () => {
      if (rendererRef.current) {
        rendererRef.current.dispose();
        rendererRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      65,
      mount.clientWidth / Math.max(1, mount.clientHeight),
      0.1,
      1200
    );

    const basePerf = getPerfProfile();
    let renderer = rendererRef.current;
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({
        antialias: !basePerf.isMobile,
        powerPreference: 'high-performance',
      });
      renderer.debug.checkShaderErrors = false;
      renderer.setPixelRatio(1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = false;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.22;
      renderer.domElement.addEventListener('webglcontextlost', (e) =>
        e.preventDefault()
      );
      rendererRef.current = renderer;
    }
    const glRenderer = renderer;
    glRenderer.debug.checkShaderErrors = false;
    const perfProfile = syncPerfProfileFromGl(glRenderer.getContext());
    const isSoftwareGl = perfProfile.isSoftwareGl;
    glRenderer.setPixelRatio(isSoftwareGl ? 1 : perfProfile.maxPixelRatio);
    glRenderer.shadowMap.enabled = !isSoftwareGl && perfProfile.enableShadows;
    glRenderer.outputColorSpace = THREE.SRGBColorSpace;
    glRenderer.toneMappingExposure = mode === 'garage' ? 1.22 : 1.32;
    scene.environment = getOrCreateShowroomEnvMap();
    scene.environmentIntensity = mode === 'garage' ? 1.08 : 0.92;

    glRenderer.setSize(mount.clientWidth, mount.clientHeight);
    if (!mount.contains(glRenderer.domElement)) {
      mount.innerHTML = '';
      mount.appendChild(glRenderer.domElement);
    }

    const sun = new THREE.DirectionalLight(0xfff6e0, 2.35);
    sun.castShadow = !isSoftwareGl && perfProfile.enableShadows;
    // 512x512 with tight camera frustum gives crisp close-up car shadows and 4x faster GPU shadow pass!
    sun.shadow.mapSize.set(512, 512);
    Object.assign(sun.shadow.camera, {
      left: -70,
      right: 70,
      top: 70,
      bottom: -70,
      near: 1,
      far: 240,
    });
    sun.shadow.bias = -0.0005;
    scene.add(sun, sun.target);

    const hemiLight = new THREE.HemisphereLight(0xaaddff, 0x445533, 0.95);
    scene.add(hemiLight);

    const showPlayerRoadCones = mode !== 'garage';
    // Player 3D Vehicle (1:1 shared Night Moto Race 3D engine; road light pools disabled on Garage podium)
    let playerCar: Car3DInstance = createCar3D(
      latestPropsRef.current.carId,
      latestPropsRef.current.bodyColor,
      latestPropsRef.current.neonColor,
      true,
      latestPropsRef.current.visualTuning,
      showPlayerRoadCones
    );
    scene.add(playerCar.group);

    let garageRingMat: THREE.MeshBasicMaterial | null = null;

    rebuildPlayerCarRef.current = (
      nextCarId: CarChassisId,
      nextBody: string,
      nextNeon: string,
      nextVisual: CarVisualTuning
    ) => {
      const prevPos = playerCar.group.position.clone();
      const prevRot = playerCar.group.rotation.clone();
      scene.remove(playerCar.group);
      playerCar.dispose();

      playerCar = createCar3D(
        nextCarId,
        nextBody,
        nextNeon,
        true,
        nextVisual,
        showPlayerRoadCones
      );
      playerCar.group.position.copy(prevPos);
      playerCar.group.rotation.copy(prevRot);
      scene.add(playerCar.group);

      if (garageRingMat) {
        garageRingMat.color.set(nextNeon);
      }
    };

    // Shared 1:1 Night Moto Race vehicle spawner (uses exact TRAFFIC_BLUEPRINTS, RAINBOW_PAINT_PALETTE & buildVehicleTuning)
    function createNightMotoTrafficCar(slotIndex: number) {
      const kind =
        FULL_NEON_DRIFT_TRAFFIC_ROSTER[
          slotIndex % FULL_NEON_DRIFT_TRAFFIC_ROSTER.length
        ];
      const bp = TRAFFIC_BLUEPRINTS[kind];
      const kindSalt = kind.charCodeAt(0) + kind.charCodeAt(kind.length - 1);
      const bodyHex = bp.palette[(slotIndex * 5 + kindSalt) % bp.palette.length];
      const neonHex = bp.neonPalette[(slotIndex + kindSalt) % bp.neonPalette.length];
      const tuning = buildVehicleTuning(bp, slotIndex, bodyHex, neonHex);
      const scaleStep = ((slotIndex * 37 + kindSalt) % 11) / 10;
      const baseScale = bp.minScale + scaleStep * (bp.maxScale - bp.minScale);
      const car3d = createCar3D(bp.chassisId, bodyHex, neonHex, false, tuning, true);
      car3d.group.scale.setScalar(baseScale);
      return { car3d, bp, kind };
    }

    // 3D Expanding EMP Shockwave Ring Mesh
    const empRingGeo = new THREE.RingGeometry(1.2, 2.4, 48);
    empRingGeo.rotateX(-Math.PI / 2);
    const empRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const empRingMesh = new THREE.Mesh(empRingGeo, empRingMat);
    empRingMesh.visible = false;
    scene.add(empRingMesh);

    // 3D Coin Magnet Pull Field Ring around player car
    const magnetRingGeo = new THREE.RingGeometry(2.15, 2.42, 48);
    magnetRingGeo.rotateX(-Math.PI / 2);
    const magnetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const magnetRingMesh = new THREE.Mesh(magnetRingGeo, magnetRingMat);
    magnetRingMesh.visible = false;
    scene.add(magnetRingMesh);
    let magnetPullVisualTimer = 0;

    // 3D Cyber Rain Particle System (follows player)
    const RAIN_COUNT = perfProfile.rainCount;
    const rainPositions = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 55;
      rainPositions[i * 3 + 1] = Math.random() * 26;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 65;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(rainPositions, 3)
    );
    const rainMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.3,
      transparent: true,
      opacity: 0.6,
    });
    const rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);

    // Single-Draw-Call InstancedMesh Drift Smoke, Nitro Plasma & Trolley Spark Pool
    const PARTICLE_COUNT = mode === 'garage' ? 0 : perfProfile.smokeParticleCount;
    const particleMat =
      PARTICLE_COUNT > 0
        ? new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.56,
            depthWrite: false,
          })
        : null;
    const particleInst =
      PARTICLE_COUNT > 0 && particleMat
        ? new THREE.InstancedMesh(SHARED_PARTICLE_GEO, particleMat, PARTICLE_COUNT)
        : null;
    if (particleInst) {
      particleInst.frustumCulled = false;
      particleInst.visible = false;
      particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(particleInst);
    }
    const particles: Array<{
      pos: THREE.Vector3;
      vel: THREE.Vector3;
      life: number;
      maxLife: number;
      baseScale: number;
      active: boolean;
    }> = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.45,
        baseScale: 0.75,
        active: false,
      });
      if (particleInst) {
        _dummyObj.position.set(0, -100, 0);
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.setScalar(0.0001);
        _dummyObj.updateMatrix();
        particleInst.setMatrixAt(i, _dummyObj.matrix);
        particleInst.setColorAt(i, _colorTmp.setHex(0xe2e8f0));
      }
    }
    if (particleInst) {
      particleInst.instanceMatrix.needsUpdate = true;
      if (particleInst.instanceColor) particleInst.instanceColor.needsUpdate = true;
    }

    let particleIdx = 0;
    let particlesDirty = false;
    let particleColorsDirty = false;
    function spawnParticle(
      pos: THREE.Vector3,
      vel: THREE.Vector3,
      colorHex: number,
      scale = 0.75,
      life = 0.38
    ) {
      if (PARTICLE_COUNT === 0 || !particleInst) return;
      const idx = particleIdx;
      particleIdx = (particleIdx + 1) % PARTICLE_COUNT;
      const p = particles[idx];
      p.pos.copy(pos);
      p.vel.copy(vel);
      p.life = life;
      p.maxLife = life;
      p.baseScale = scale;
      p.active = true;

      _dummyObj.position.copy(pos);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.scale.setScalar(scale);
      _dummyObj.updateMatrix();
      particleInst.setMatrixAt(idx, _dummyObj.matrix);
      particleInst.setColorAt(idx, _colorTmp.setHex(colorHex));
      particleInst.visible = true;
      particlesDirty = true;
      particleColorsDirty = true;
    }

    // Single-Draw-Call InstancedMesh Asphalt Tire Skid-Mark Ribbon Pool
    const TIRE_MARK_COUNT = mode === 'garage' ? 0 : perfProfile.tireMarkCount;
    const tireMarkBaseMat =
      TIRE_MARK_COUNT > 0
        ? new THREE.MeshBasicMaterial({
            map: getOrCreateTireTreadTexture(),
            transparent: true,
            opacity: 0.76,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
          })
        : null;
    const tireMarkInst =
      TIRE_MARK_COUNT > 0 && tireMarkBaseMat
        ? new THREE.InstancedMesh(SHARED_TIRE_MARK_GEO, tireMarkBaseMat, TIRE_MARK_COUNT)
        : null;
    if (tireMarkInst) {
      tireMarkInst.frustumCulled = false;
      tireMarkInst.visible = false;
      tireMarkInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(tireMarkInst);
    }
    const tireMarks: Array<{
      x: number;
      y: number;
      z: number;
      pitch: number;
      heading: number;
      roll: number;
      age: number;
      maxAge: number;
      active: boolean;
    }> = [];
    for (let i = 0; i < TIRE_MARK_COUNT; i++) {
      tireMarks.push({
        x: 0,
        y: -100,
        z: 0,
        pitch: 0,
        heading: 0,
        roll: 0,
        age: 0,
        maxAge: 4.5,
        active: false,
      });
      if (tireMarkInst) {
        _dummyObj.position.set(0, -100, 0);
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.setScalar(0.0001);
        _dummyObj.updateMatrix();
        tireMarkInst.setMatrixAt(i, _dummyObj.matrix);
        tireMarkInst.setColorAt(i, _colorTmp.setHex(0xffffff));
      }
    }
    if (tireMarkInst) {
      tireMarkInst.instanceMatrix.needsUpdate = true;
      if (tireMarkInst.instanceColor) tireMarkInst.instanceColor.needsUpdate = true;
    }

    let tireMarkIdx = 0;
    let tireMarkSpawnAccum = 0;
    let tireMarksDirty = false;
    let tireMarkColorsDirty = false;

    function spawnTireSkidMark(
      x: number,
      y: number,
      z: number,
      heading: number,
      pitch: number,
      roll: number,
      isNitroBurn: boolean
    ) {
      if (TIRE_MARK_COUNT === 0 || !tireMarkInst) return;
      const idx = tireMarkIdx;
      tireMarkIdx = (tireMarkIdx + 1) % TIRE_MARK_COUNT;
      const tm = tireMarks[idx];
      tm.x = x;
      tm.y = y + 0.03;
      tm.z = z;
      tm.pitch = pitch;
      tm.heading = heading;
      tm.roll = roll;
      tm.age = 0;
      tm.maxAge = 4.5;
      tm.active = true;

      _dummyObj.position.set(tm.x, tm.y, tm.z);
      _dummyObj.rotation.order = 'YXZ';
      _dummyObj.rotation.set(pitch, heading, roll);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      tireMarkInst.setMatrixAt(idx, _dummyObj.matrix);
      tireMarkInst.setColorAt(idx, _colorTmp.setHex(isNitroBurn ? 0x1e293b : 0xffffff));
      tireMarkInst.visible = true;
      tireMarksDirty = true;
      tireMarkColorsDirty = true;
    }

    function spawnDriftSmoke(pos: THREE.Vector3, isNitro: boolean) {
      _posTmp.set(pos.x, pos.y + 0.2, pos.z);
      _velTmp.set(
        (Math.random() - 0.5) * 2.2,
        0.65 + Math.random() * 1.1,
        (Math.random() - 0.5) * 2.2
      );
      spawnParticle(
        _posTmp,
        _velTmp,
        isNitro ? 0x38bdf8 : 0xcbd5e1,
        isNitro ? 0.62 : 0.85,
        isNitro ? 0.26 : 0.44
      );
    }

    function spawnCoinBurst(pos: THREE.Vector3, currency: CoinCurrency) {
      const hex = CURRENCY_CONFIG[currency].rimColor;
      for (let i = 0; i < 3; i++) {
        _velTmp.set(
          (Math.random() - 0.5) * 7,
          2.2 + Math.random() * 3.5,
          (Math.random() - 0.5) * 7
        );
        spawnParticle(pos, _velTmp, hex, 0.58, 0.32);
      }
    }

    const envGroup = new THREE.Group();
    scene.add(envGroup);

    let horizonSunMesh: THREE.Mesh | null = null;
    let cityCircuit: CityCircuitData | null = null;
    let freeWorldStaticData: {
      circleColliders: FreeWorldCircleCollider[];
      boxColliders: FreeWorldBoxCollider[];
    } | null = null;

    // Physics & Gameplay State (Initialized from checkpoint if resuming, else fresh)
    const hasResume = Boolean(resumeCheckpoint && resumeCheckpoint.mode === mode);
    const S = {
      pos: hasResume && resumeCheckpoint
        ? new THREE.Vector3(resumeCheckpoint.pos.x, resumeCheckpoint.pos.y, resumeCheckpoint.pos.z)
        : mode === 'circuit'
        ? new THREE.Vector3(0, 0, 10)
        : new THREE.Vector3(0, 0, 0),
      vel: hasResume && resumeCheckpoint
        ? new THREE.Vector3(0, 0, resumeCheckpoint.speedKmh / 3.6)
        : new THREE.Vector3(0, 0, 0),
      velY: 0,
      isGrounded: true,
      landingCompression: 0,
      longitudinalPitch: 0,
      cameraShake: 0,
      slipstreamTimer: 0,
      barrelRollAngle: 0,
      barrelRolling: false,
      heading: 0,
      steer: 0,
      driftScore: hasResume && resumeCheckpoint ? resumeCheckpoint.driftScore : 0,
      driftCombo: 1,
      driftDur: 0,
      grace: 0,
      maxDriftInSession: hasResume && resumeCheckpoint ? resumeCheckpoint.driftScore : 0,
      roadCoins: hasResume && resumeCheckpoint ? resumeCheckpoint.roadCoins : 0,
      driftBonusCoins: hasResume && resumeCheckpoint ? resumeCheckpoint.driftBonusCoins : 0,
      usdCollected: hasResume && resumeCheckpoint ? resumeCheckpoint.usdCollected : 0,
      eurCollected: hasResume && resumeCheckpoint ? resumeCheckpoint.eurCollected : 0,
      btcCollected: hasResume && resumeCheckpoint ? resumeCheckpoint.btcCollected : 0,
      oncomingTimer: 0,
      jumpsCount: 0,
      nearMissCount: 0,
      nitroFuel: hasResume && resumeCheckpoint
        ? (resumeCheckpoint.nitroPct / 100) * physicsSpec.nitroCapacity
        : physicsSpec.nitroCapacity,
      nitroActive: false,
      empCharge: 100,
      empWaveRadius: 0,
      speedPadTimer: 0,
      hullHp: hasResume && resumeCheckpoint ? resumeCheckpoint.hullHp : physicsSpec.maxHull,
      shieldTimer: 0,
      magnetBoostTimer: 0,
      invulnTimer: hasResume ? 2.5 : 0,
      countdownTimer: hasResume ? 0 : mode === 'race' || mode === 'endless' || mode === 'circuit' ? 2.6 : 0,
      lastCountdownInt: hasResume ? 0 : 4,
      nextCheckpointZ: hasResume && resumeCheckpoint ? resumeCheckpoint.pos.z + 500 : 500,
      eventBanner: hasResume ? 'Заезд продолжен с сохранения!' : null as string | null,
      eventBannerTimer: hasResume ? 2.0 : 0,
      lapCount: 1,
      rawLapIndex: 1,
      lastTrackDist: 0,
      circuitTotalDistance: 0,
      parkedLatch: mode === 'freeworld' && !hasResume,
      reverseHoldTimer: 0,
      sessionEnded: false,
    };

    if (onSnapshotCheckpointRef) {
      onSnapshotCheckpointRef.current = () => {
        if (mode === 'garage') return null;
        const speedKmh = Math.round(S.vel.length() * 3.6);
        const distanceMeters = Math.max(0, Math.round(S.pos.z));
        const raceProgressPct = Math.min(
          100,
          Math.round((distanceMeters / RACE_FINISH_DISTANCE) * 100)
        );
        return {
          mode,
          pos: { x: S.pos.x, y: S.pos.y, z: S.pos.z },
          speedKmh,
          driftScore: S.driftScore,
          roadCoins: S.roadCoins,
          driftBonusCoins: S.driftBonusCoins,
          usdCollected: S.usdCollected,
          eurCollected: S.eurCollected,
          btcCollected: S.btcCollected,
          hullHp: S.hullHp,
          nitroPct: Math.round((S.nitroFuel / physicsSpec.nitroCapacity) * 100),
          distanceMeters,
          raceProgressPct,
          position: 1,
          stageLevel: selectedStage,
          biome,
          carId,
        };
      };
    }

    function showBanner(text: string, duration = 1.6) {
      S.eventBanner = text;
      S.eventBannerTimer = duration;
    }

    const coinsList: Array<{
      mesh: THREE.Group;
      pos: THREE.Vector3;
      baseY: number;
      phase: number;
      currency: CoinCurrency;
      collected: boolean;
      isAirCoin?: boolean;
    }> = [];

    const boostsList: Array<{
      mesh: THREE.Mesh;
      pos: THREE.Vector3;
      type: 'nitro' | 'shield' | 'repair' | 'magnet';
      collected: boolean;
    }> = [];

    const rampsList: Array<{
      mesh: THREE.Object3D;
      pos: THREE.Vector3;
      heading: number;
      cooldown: number;
    }> = [];

    const speedPadsList: Array<{
      mesh: THREE.Object3D;
      pos: THREE.Vector3;
      cooldown: number;
    }> = [];

    const barriersList: Array<{
      mesh: THREE.Object3D;
      pos: THREE.Vector3;
    }> = [];

    interface AIVehicle {
      car3d: Car3DInstance;
      chassis: TrafficChassisId;
      pos: THREE.Vector3;
      velY: number;
      speed: number;
      baseSpeed: number;
      laneX: number;
      targetLaneX: number;
      isRival: boolean;
      isPolice: boolean;
      isOncoming: boolean;
      ringAngle?: number;
      sirenMeshL?: THREE.Mesh;
      sirenMeshR?: THREE.Mesh;
      name: string;
      nearMissed: boolean;
    }
    const aiVehicles: AIVehicle[] = [];
    const highwaySegments: THREE.Group[] = [];
    const highwayCones: Array<{
      mesh: THREE.Group;
      homeX: number;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      rotX: number;
      rotZ: number;
      spinX: number;
      spinZ: number;
      knocked: boolean;
      respawnTimer: number;
    }> = [];

    const orbGeo = new THREE.OctahedronGeometry(0.9, 1);
    const nitroOrbMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const shieldOrbMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    const repairOrbMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
    const magnetOrbMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    function isHighwaySpotClear(
      x: number,
      z: number,
      minDz = 45
    ): boolean {
      for (const r of rampsList) {
        if (Math.abs(r.pos.x - x) < 3.5 && Math.abs(r.pos.z - z) < minDz) {
          return false;
        }
      }
      for (const b of barriersList) {
        if (Math.abs(b.pos.x - x) < 3.5 && Math.abs(b.pos.z - z) < minDz) {
          return false;
        }
      }
      return true;
    }

    /* ================= BUILD MODE SCENE ================= */
    if (mode === 'garage') {
      sound.stopEngineLoop();
      // 1:1 Night Moto Race balanced night-showroom lighting (crisp clearcoat & see-through cabin glass, zero white glare!)
      scene.background = new THREE.Color(0x060913);
      scene.fog = new THREE.FogExp2(0x060913, 0.016);
      sun.color.setHex(0xbfd4ff);
      sun.intensity = 1.24;
      sun.position.set(5.2, 7.8, 4.6);
      sun.target.position.set(0, 0.5, 0);

      hemiLight.color.setHex(0x6c78d8);
      hemiLight.groundColor.setHex(0x1a1030);
      hemiLight.intensity = 1.24;

      const garageAmbientLight = new THREE.AmbientLight(0x28214a, 0.85);
      const garageRimLight = new THREE.DirectionalLight(0x38bdf8, 0.68);
      garageRimLight.position.set(-2.8, 4.6, -4.6);
      garageRimLight.target.position.set(0, 0.6, 0);

      envGroup.add(garageAmbientLight);
      envGroup.add(garageRimLight, garageRimLight.target);

      // Ground-Projected Showroom Studio Floor & Turntable Podium (inspired by webgl_materials_envmaps_groundprojected!)
      const showroomFloorGeo = new THREE.CircleGeometry(38, 64);
      showroomFloorGeo.rotateX(-Math.PI / 2);
      const showroomFloorMat = createAdaptivePbrMaterial({
        color: 0x080c17,
        roughnessMap: getOrCreateAsphaltTexture(),
        metalness: 0.76,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.0,
      });
      const showroomFloor = new THREE.Mesh(showroomFloorGeo, showroomFloorMat);
      showroomFloor.position.set(0, -0.3, 0);
      showroomFloor.receiveShadow = true;
      envGroup.add(showroomFloor);

      const pedestalGeo = new THREE.CylinderGeometry(4.75, 5.15, 0.32, 64);
      const pedestalMat = createAdaptivePbrMaterial({
        color: 0x0b1120,
        metalness: 0.88,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 2.4,
      });
      const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
      pedestal.position.set(0, -0.16, 0);
      pedestal.receiveShadow = true;
      envGroup.add(pedestal);

      // Overhead Studio Softbox Light Panels (creating stunning magazine clearcoat highlights across car roof!)
      const softboxCenterGeo = new THREE.PlaneGeometry(6.4, 2.2);
      softboxCenterGeo.rotateX(Math.PI / 2);
      const softboxMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        side: THREE.DoubleSide,
      });
      const softboxCenter = new THREE.Mesh(softboxCenterGeo, softboxMat);
      softboxCenter.position.set(0, 5.4, 0);

      const softboxGeo = new THREE.PlaneGeometry(5.6, 1.4);
      softboxGeo.rotateX(Math.PI / 2);
      const softboxL = new THREE.Mesh(softboxGeo, softboxMat);
      softboxL.position.set(-2.8, 4.8, 0);
      softboxL.rotation.z = 0.28;
      const softboxR = new THREE.Mesh(softboxGeo, softboxMat);
      softboxR.position.set(2.8, 4.8, 0);
      softboxR.rotation.z = -0.28;
      envGroup.add(softboxCenter, softboxL, softboxR);

      const ringGeo = new THREE.RingGeometry(4.25, 4.46, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(neonColor),
        side: THREE.DoubleSide,
      });
      garageRingMat = ringMat;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0.01, 0);
      envGroup.add(ring);

      const outerHaloGeo = new THREE.RingGeometry(5.2, 5.32, 64);
      outerHaloGeo.rotateX(-Math.PI / 2);
      const outerHalo = new THREE.Mesh(
        outerHaloGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        })
      );
      outerHalo.position.set(0, -0.28, 0);
      envGroup.add(outerHalo);

      const grid = new THREE.GridHelper(90, 45, 0x1e293b, 0x0f172a);
      grid.position.y = -0.29;
      envGroup.add(grid);

      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const pillarGeo = new THREE.BoxGeometry(0.25, 8, 0.25);
        const pillarMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x06b6d4 : 0xf59e0b,
        });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(Math.cos(angle) * 14, 3.5, Math.sin(angle) * 14);
        envGroup.add(pillar);
      }
    } else if (mode === 'freeworld') {
      /* ================= FREE WORLD (HORIZON DRIFT LEGENDS + RING TRAFFIC + RAMPS + $, €, ₿ COINS) ================= */
      sound.stopEngineLoop();

      // Set crisp Horizon Drift Legends sky & fog ONCE (zero per-frame allocations!)
      const initSkyHex = freeWorldNight ? 0x070a14 : 0x87ceeb;
      scene.background = new THREE.Color(initSkyHex);
      scene.fog = new THREE.Fog(initSkyHex, 120, 420);
      sun.color.setHex(freeWorldNight ? 0x38bdf8 : 0xfff6e0);
      sun.intensity = freeWorldNight ? 1.55 : 2.55;
      hemiLight.color.setHex(freeWorldNight ? 0x283852 : 0xaaddff);
      hemiLight.groundColor.setHex(freeWorldNight ? 0x0b101d : 0x445533);
      hemiLight.intensity = freeWorldNight ? 0.9 : 1.12;

      S.pos.set(0, getFreeWorldHeight(0, 0), 0);
      const staticEnv = getOrCreateFreeWorldStaticEnv();
      freeWorldStaticData = staticEnv;
      const { terrain, trunkI, leafI } = staticEnv;
      envGroup.add(terrain, trunkI, leafI);

      let seed = 5127;
      const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 6;
        const radius = 32 + (i % 8) * 38 + rnd() * 20;
        let cx = Math.cos(angle) * radius;
        let cz = Math.sin(angle) * radius;
        if (!isFreeWorldSpotClear(cx, cz, 2.2)) {
          cx = Math.cos(angle + 0.18) * 50;
          cz = Math.sin(angle + 0.18) * 50;
        }
        const cy = getFreeWorldHeight(cx, cz) + 1.25;
        const currency = CURRENCY_CYCLE[i % CURRENCY_CYCLE.length];
        const cm = createCyberCoinMesh(currency);
        cm.position.set(cx, cy, cz);
        envGroup.add(cm);
        coinsList.push({
          mesh: cm,
          pos: new THREE.Vector3(cx, cy, cz),
          baseY: cy,
          phase: i * 0.5,
          currency,
          collected: false,
        });
      }

      const freeRampCoords: Array<[number, number, number]> = [
        [0, 28, 0],
        [68, 0, Math.PI / 2],
        [-68, 0, -Math.PI / 2],
      ];
      for (let i = 0; i < 18 && freeRampCoords.length < 14; i++) {
        const rx = (rnd() - 0.5) * 440;
        const rz = (rnd() - 0.5) * 440;
        const rad = Math.hypot(rx, rz);
        if (rad > 34 && rad < 68) continue;
        if (!isFreeWorldSpotClear(rx, rz, 6.5)) continue;
        freeRampCoords.push([rx, rz, rnd() * Math.PI * 2]);
      }

      for (const [rx, rz, rHeading] of freeRampCoords) {
        const ry = getFreeWorldHeight(rx, rz);
        const rMesh = createCyberRampMesh();
        rMesh.position.set(rx, ry, rz);
        rMesh.rotation.y = rHeading;
        envGroup.add(rMesh);
        rampsList.push({
          mesh: rMesh,
          pos: new THREE.Vector3(rx, ry, rz),
          heading: rHeading,
          cooldown: 0,
        });
      }

      for (let i = 0, placedPads = 0; i < 20 && placedPads < 8; i++) {
        const px = (rnd() - 0.5) * 380;
        const pz = (rnd() - 0.5) * 380;
        if (!isFreeWorldSpotClear(px, pz, 5.0)) continue;
        const py = getFreeWorldHeight(px, pz);
        const pad = createSpeedPadMesh();
        pad.position.set(px, py + 0.1, pz);
        pad.rotation.y = rnd() * Math.PI * 2;
        envGroup.add(pad);
        speedPadsList.push({
          mesh: pad,
          pos: new THREE.Vector3(px, py, pz),
          cooldown: 0,
        });
        placedPads++;
      }

      const freeWorldCount = 24;
      for (let idx = 0; idx < freeWorldCount; idx++) {
        const { car3d: vCar, bp } = createNightMotoTrafficCar(idx);
        const ringRadius = bp.isHeavyTransit || bp.isEmergency ? 53.5 : 46.5;
        const spd = bp.isHeavyTransit
          ? 13.5
          : Math.round((bp.minBaseKmh + bp.maxBaseKmh) * 0.13);
        const angle = (idx / freeWorldCount) * Math.PI * 2;
        const vx = Math.cos(angle) * ringRadius;
        const vz = Math.sin(angle) * ringRadius;
        const vy = getFreeWorldHeight(vx, vz);
        vCar.group.position.set(vx, vy, vz);
        envGroup.add(vCar.group);
        aiVehicles.push({
          car3d: vCar,
          chassis: bp.chassisId,
          pos: new THREE.Vector3(vx, getFreeWorldHeight(vx, vz), vz),
          velY: 0,
          speed: spd,
          baseSpeed: spd,
          laneX: ringRadius,
          targetLaneX: ringRadius,
          isRival: false,
          isPolice: bp.isEmergency,
          isOncoming: false,
          ringAngle: angle,
          name: bp.chassisId,
          nearMissed: false,
        });
      }
    } else if (mode === 'circuit') {
      /* ================= WINDING NEON CITY CIRCUIT (DRIFTKING METROPOLIS RACE) ================= */
      sound.stopEngineLoop();

      const citySkyHex = 0x050a1a;
      scene.background = new THREE.Color(citySkyHex);
      scene.fog = new THREE.FogExp2(0x071128, 0.0032);
      sun.color.setHex(0x60c8ff);
      sun.intensity = 2.15;
      hemiLight.color.setHex(0x22d3ee);
      hemiLight.groundColor.setHex(0x091020);
      hemiLight.intensity = 1.15;

      S.pos.set(0, 0, 10);
      S.heading = 0;

      cityCircuit = createCityCircuit();
      envGroup.add(cityCircuit.rootGroup);

      const circuitRivalSlots = [
        { slot: 0, name: 'FERRARI-458-3D', offsetDist: 18, lat: -4, speed: 39.8 },
        { slot: 1, name: 'BMW-M4-COMP', offsetDist: 26, lat: 4, speed: 38 },
        { slot: 3, name: 'MERC-AMG-GT', offsetDist: 34, lat: -3, speed: 38.5 },
        { slot: 10, name: 'GR-SUPRA', offsetDist: 42, lat: 3, speed: 37.5 },
        { slot: 12, name: 'HURACAN-EVO', offsetDist: 50, lat: -4, speed: 39.2 },
        { slot: 24, name: 'TAYCAN-GT', offsetDist: 58, lat: 4, speed: 39 },
        { slot: 33, name: 'MCLAREN-720S', offsetDist: 66, lat: 0, speed: 40 },
      ];

      circuitRivalSlots.forEach((cr) => {
        const { car3d: rCar, bp } = createNightMotoTrafficCar(cr.slot);
        const sp = cityCircuit!.samplePointAtDist(cr.offsetDist);
        const pos = sp.pos.clone().addScaledVector(sp.normal, cr.lat);
        rCar.group.position.copy(pos);
        rCar.group.rotation.y = Math.atan2(sp.tangent.x, sp.tangent.z);
        envGroup.add(rCar.group);

        aiVehicles.push({
          car3d: rCar,
          chassis: bp.chassisId,
          pos,
          velY: 0,
          speed: cr.speed + (Math.random() - 0.5) * 3,
          baseSpeed: cr.speed,
          laneX: cr.lat,
          targetLaneX: cr.lat,
          isRival: true,
          isPolice: false,
          isOncoming: false,
          ringAngle: cr.offsetDist,
          name: cr.name,
          nearMissed: false,
        });
      });

      const coinCurrencies: CoinCurrency[] = ['usd', 'eur', 'btc'];
      for (let c = 0; c < 36; c++) {
        const dist = (c / 36) * cityCircuit.totalLength + 45;
        const sp = cityCircuit.samplePointAtDist(dist);
        const cur = coinCurrencies[c % coinCurrencies.length];
        const coinMesh = createCyberCoinMesh(cur);
        const latOffset = ((c % 3) - 1) * 3.5;
        const cPos = sp.pos.clone().addScaledVector(sp.normal, latOffset);
        cPos.y = 1.45;
        coinMesh.position.copy(cPos);
        envGroup.add(coinMesh);
        coinsList.push({
          mesh: coinMesh,
          pos: cPos,
          baseY: 1.45,
          phase: Math.random() * Math.PI * 2,
          currency: cur,
          collected: false,
        });
      }

      const padDistances = [
        cityCircuit.totalLength * 0.05,
        cityCircuit.totalLength * 0.35,
        cityCircuit.totalLength * 0.7,
        cityCircuit.totalLength * 0.85,
      ];
      padDistances.forEach((pd) => {
        const sp = cityCircuit!.samplePointAtDist(pd);
        const padMesh = createSpeedPadMesh();
        padMesh.position.copy(sp.pos).setY(0.04);
        padMesh.rotation.y = Math.atan2(sp.tangent.x, sp.tangent.z);
        envGroup.add(padMesh);
        speedPadsList.push({
          mesh: padMesh,
          pos: sp.pos.clone(),
          cooldown: 0,
        });
      });
    } else {
      /* ================= RACE / ENDLESS MODE (CYBER DRIVE 2099 HIGHWAY) ================= */
      sound.stopEngineLoop();

      const biomeTheme =
        biome === 'synth_sunset'
          ? {
              sky: 0x1a0b2c,
              railL: 0xf43f5e,
              railR: 0xf59e0b,
              bldgTrim: 0xf43f5e,
              sunHex: 0xfb923c,
            }
          : biome === 'acid_sector'
          ? {
              sky: 0x081a12,
              railL: 0x10b981,
              railR: 0xeab308,
              bldgTrim: 0x10b981,
              sunHex: 0x34d399,
            }
          : {
              sky: 0x090d1b,
              railL: 0x06b6d4,
              railR: 0xf59e0b,
              bldgTrim: 0x06b6d4,
              sunHex: 0x60c8ff,
            };

      scene.background = new THREE.Color(biomeTheme.sky);
      scene.fog = new THREE.FogExp2(biomeTheme.sky, 0.0034);
      sun.color.setHex(biomeTheme.sunHex);
      sun.intensity = 2.08;
      hemiLight.color.setHex(biomeTheme.railL);
      hemiLight.groundColor.setHex(0x101726);
      hemiLight.intensity = 1.05;

      const sunDiskGeo = new THREE.CircleGeometry(68, 48);
      const sunDiskMat = new THREE.MeshBasicMaterial({
        color: biome === 'acid_sector' ? 0x10b981 : 0xf97316,
      });
      horizonSunMesh = new THREE.Mesh(sunDiskGeo, sunDiskMat);
      horizonSunMesh.position.set(0, 52, 420);
      horizonSunMesh.rotation.y = Math.PI;
      scene.add(horizonSunMesh);

      const SEG_LEN = 80;
      const NUM_SEGS = 10;

      const roadMat = createAdaptivePbrMaterial({
        color: 0xffffff,
        map: getOrCreateAsphaltTexture(),
        roughness: weatherRain ? 0.14 : 0.38,
        metalness: weatherRain ? 0.68 : 0.28,
        clearcoat: weatherRain ? 0.85 : 0.32,
        clearcoatRoughness: 0.14,
        envMapIntensity: weatherRain ? 1.6 : 0.95,
      });
      const railMatL = new THREE.MeshBasicMaterial({ color: biomeTheme.railL });
      const railMatR = new THREE.MeshBasicMaterial({ color: biomeTheme.railR });
      const bldgNeonMat = new THREE.MeshBasicMaterial({
        color: biomeTheme.bldgTrim,
      });

      // Synchronously build ALL highway segments so nothing pops in after Frame 1
      const baseSeg = hasResume ? Math.floor(S.pos.z / SEG_LEN) + 1 : 0;
      for (let s = -2; s < NUM_SEGS - 2; s++) {
        const segIdx = s + baseSeg;
        const segGroup = buildHighwaySegment(
          segIdx,
          roadMat,
          railMatL,
          railMatR,
          bldgNeonMat
        );
        envGroup.add(segGroup);
        highwaySegments.push(segGroup);
      }

      const stageSpec = getStageSpec(latestPropsRef.current.selectedStage || 1);

      for (let cpZ = 500; cpZ <= RACE_FINISH_DISTANCE; cpZ += 500) {
        const arch = createHighwayArchMesh(cpZ === RACE_FINISH_DISTANCE);
        arch.position.set(0, 0, cpZ);
        envGroup.add(arch);
      }

      for (let r = 0; r < 4; r++) {
        const rx = STUNT_RAMP_LANES[r % STUNT_RAMP_LANES.length];
        const rz = 220 + r * 240;
        const rampMesh = createCyberRampMesh();
        rampMesh.position.set(rx, 0, rz);
        envGroup.add(rampMesh);
        rampsList.push({
          mesh: rampMesh,
          pos: new THREE.Vector3(rx, 0, rz),
          heading: 0,
          cooldown: 0,
        });

        const apexZ = rz + 14;
        const apexY = 5.6;
        const btcMesh = createCyberCoinMesh('btc');
        btcMesh.position.set(rx, apexY, apexZ);
        envGroup.add(btcMesh);
        coinsList.push({
          mesh: btcMesh,
          pos: new THREE.Vector3(rx, apexY, apexZ),
          baseY: apexY,
          phase: r * 0.8,
          currency: 'btc',
          collected: false,
          isAirCoin: true,
        });
      }

      for (let h = 0; h < stageSpec.laserBarrierCount; h++) {
        const hx = BARRIER_LANES[h % BARRIER_LANES.length];
        const hz = 920 + h * 950;
        const barMesh = createLaserBarrierMesh();
        barMesh.position.set(hx, 0, hz);
        envGroup.add(barMesh);
        barriersList.push({
          mesh: barMesh,
          pos: new THREE.Vector3(hx, 0, hz),
        });
      }

      for (let p = 0; p < 4; p++) {
        const px = SPEED_PAD_LANES[p % SPEED_PAD_LANES.length];
        const pz = 140 + p * 230;
        const padMesh = createSpeedPadMesh();
        padMesh.position.set(px, 0, pz);
        envGroup.add(padMesh);
        speedPadsList.push({
          mesh: padMesh,
          pos: new THREE.Vector3(px, 0, pz),
          cooldown: 0,
        });
      }

      const pickupTypes: Array<'magnet' | 'shield' | 'nitro' | 'repair'> = [
        'magnet',
        'shield',
        'nitro',
        'repair',
      ];
      for (let i = 0; i < 20; i++) {
        const lx = COIN_LANES[(i * 2) % COIN_LANES.length];
        const lz = 48 + i * 72;
        const currency = CURRENCY_CYCLE[i % CURRENCY_CYCLE.length];
        const cm = createCyberCoinMesh(currency);
        cm.position.set(lx, 1.15, lz);
        envGroup.add(cm);
        coinsList.push({
          mesh: cm,
          pos: new THREE.Vector3(lx, 1.15, lz),
          baseY: 1.15,
          phase: i * 0.65,
          currency,
          collected: false,
        });
      }

      for (let pIdx = 0; pIdx < 4; pIdx++) {
        const pType = pickupTypes[pIdx % pickupTypes.length];
        const bx = COIN_LANES[(pIdx + 1) % COIN_LANES.length];
        const bz = 130 + pIdx * 220;
        const mat =
          pType === 'nitro'
            ? nitroOrbMat
            : pType === 'shield'
            ? shieldOrbMat
            : pType === 'repair'
            ? repairOrbMat
            : magnetOrbMat;
        const bm = new THREE.Mesh(orbGeo, mat);
        bm.position.set(bx, 1.25, bz);
        envGroup.add(bm);
        boostsList.push({
          mesh: bm,
          pos: new THREE.Vector3(bx, 1.25, bz),
          type: pType,
          collected: false,
        });
      }

      // 28 Knockable shoulder traffic cones along left/right road edges
      for (let c = 0; c < 28; c++) {
        const cx = c % 2 === 0 ? -15.4 : 15.4;
        const cz = (hasResume ? S.pos.z : 0) + 32 + c * 26;
        const coneMesh = createTrafficConeMesh();
        coneMesh.position.set(cx, 0, cz);
        envGroup.add(coneMesh);
        highwayCones.push({
          mesh: coneMesh,
          homeX: cx,
          x: cx,
          y: 0,
          z: cz,
          vx: 0,
          vy: 0,
          vz: 0,
          rotX: 0,
          rotZ: 0,
          spinX: 0,
          spinZ: 0,
          knocked: false,
          respawnTimer: 0,
        });
      }

      const rivalSlots: Array<{ slot: number; name: string }> = [
        { slot: 1, name: 'M4-COMP-G82' },
        { slot: 18, name: 'M3-GTR-CARBON' },
        { slot: 3, name: 'AMG-GT-BLACK' },
        { slot: 33, name: 'MCLAREN-720S' },
        { slot: 12, name: 'HURACAN-EVO' },
        { slot: 0, name: 'FERRARI-458-3D' },
        { slot: 47, name: 'CHIRON-ROYAL' },
      ];

      if (mode === 'race') {
        const rivalStartLanes = [-6, 6, 0];
        const activeRivalCount = Math.min(rivalSlots.length, stageSpec.rivalCount);
        for (let r = 0; r < activeRivalCount; r++) {
          const rs = rivalSlots[r];
          const { car3d: rCar, bp } = createNightMotoTrafficCar(rs.slot);
          const startLane = rivalStartLanes[r % rivalStartLanes.length];
          const startZ = 45 + r * 68;
          rCar.group.position.set(startLane, 0, startZ);
          envGroup.add(rCar.group);
          const stageBaseSpd =
            physicsSpec.maxSpeed *
            ((stageSpec.speedScaleStart + stageSpec.speedScaleEnd) * 0.5);
          const rivalSpeed =
            stageBaseSpd * (0.68 + (r / Math.max(1, activeRivalCount)) * 0.2);
          aiVehicles.push({
            car3d: rCar,
            chassis: bp.chassisId,
            pos: new THREE.Vector3(startLane, 0, startZ),
            velY: 0,
            speed: rivalSpeed,
            baseSpeed: rivalSpeed,
            laneX: startLane,
            targetLaneX: startLane,
            isRival: true,
            isPolice: false,
            isOncoming: false,
            name: rs.name,
            nearMissed: false,
          });
        }
      }

      const forwardLanes = [6, 0, 12];
      for (let tIdx = 0; tIdx < stageSpec.trafficCount; tIdx++) {
        const { car3d: tCar, bp } = createNightMotoTrafficCar(tIdx);
        const isOncoming = tIdx % 4 === 3;
        const lane = bp.isHeavyTransit
          ? isOncoming
            ? -12
            : 12
          : isOncoming
          ? stageSpec.allowOncomingMidLane && tIdx % 8 === 7
            ? -6
            : -12
          : forwardLanes[tIdx % forwardLanes.length];

        if (isOncoming) {
          tCar.group.rotation.y = Math.PI;
        }

        const spd = bp.isHeavyTransit
          ? 17
          : 19 + (tIdx % 6) * 1.3;
        const startZ = 145 + tIdx * stageSpec.minSpacingMeters;
        tCar.group.position.set(lane, 0, startZ);
        envGroup.add(tCar.group);
        aiVehicles.push({
          car3d: tCar,
          chassis: bp.chassisId,
          pos: new THREE.Vector3(lane, 0, startZ),
          velY: 0,
          speed: spd,
          baseSpeed: spd,
          laneX: lane,
          targetLaneX: lane,
          isRival: false,
          isPolice: bp.isEmergency,
          isOncoming,
          name: bp.chassisId,
          nearMissed: false,
        });
      }
    }

    /* ================= KEYBOARD INPUT, HORN & EMP WAVE ================= */
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      if (e.code === 'KeyR') {
        respawnFnRef.current?.();
      }
      if (e.code === 'KeyE') {
        empFnRef.current?.();
      }
      if (e.code === 'KeyH') {
        hornFnRef.current?.();
      }
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          e.code
        )
      ) {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    hornFnRef.current = () => {
      if (S.sessionEnded || latestPropsRef.current.isPaused) return;
      sound.playHorn();
      let yielded = 0;
      for (const ai of aiVehicles) {
        if (
          !ai.isRival &&
          !ai.isOncoming &&
          ai.chassis !== 'trolleybus' &&
          ai.pos.z > S.pos.z &&
          ai.pos.z < S.pos.z + 65 &&
          Math.abs(ai.pos.x - S.pos.x) < 3.5
        ) {
          ai.targetLaneX = ai.pos.x <= 0 ? 6 : 0;
          yielded++;
        }
      }
      if (yielded > 0) {
        S.driftBonusCoins += yielded * 10;
        showBanner(`СИГНАЛ! УСТУПИЛИ ПОЛОСУ +${yielded * 10} МОНЕТ!`);
      }
    };

    empFnRef.current = () => {
      if (
        S.sessionEnded ||
        latestPropsRef.current.isPaused ||
        S.empCharge < 100
      )
        return;
      S.empCharge = 0;
      S.empWaveRadius = 1.5;
      empRingMesh.visible = true;
      sound.playEmpBlast();

      let blasted = 0;
      for (const ai of aiVehicles) {
        if (
          !ai.isRival &&
          Math.hypot(ai.pos.x - S.pos.x, ai.pos.z - S.pos.z) < 42
        ) {
          ai.pos.z = S.pos.z + 320 + Math.random() * 140;
          ai.car3d.group.position.copy(ai.pos);
          blasted++;
        }
      }
      for (const bar of barriersList) {
        if (Math.hypot(bar.pos.x - S.pos.x, bar.pos.z - S.pos.z) < 45) {
          bar.pos.z = S.pos.z + 750;
          bar.mesh.position.copy(bar.pos);
          blasted++;
        }
      }
      const empBonus = Math.max(25, blasted * 35);
      S.driftBonusCoins += empBonus;
      showBanner(`ЭМИ-ИМПУЛЬС! ОЧИЩЕНО +${empBonus} МОНЕТ!`);
    };

    reviveFnRef.current = () => {
      S.sessionEnded = false;
      S.hullHp = latestPropsRef.current.physicsSpec.maxHull;
      S.shieldTimer = 6.0;
      S.invulnTimer = 3.0;
      S.empWaveRadius = 1.5;
      empRingMesh.visible = true;
      sound.startEngineLoop();
      sound.playEmpBlast();
      for (const ai of aiVehicles) {
        if (!ai.isRival && Math.abs(ai.pos.z - S.pos.z) < 45) {
          ai.pos.z = S.pos.z + 280 + Math.random() * 120;
        }
      }
      showBanner('ВОСКРЕШЕНИЕ + ЭНЕРГО-ЩИТ 6 СЕК!');
    };

    respawnFnRef.current = () => {
      if (latestPropsRef.current.mode === 'freeworld') {
        S.pos.set(0, getFreeWorldHeight(0, 0), 0);
        S.vel.set(0, 0, 0);
        S.velY = 0;
        S.isGrounded = true;
        S.barrelRolling = false;
        S.barrelRollAngle = 0;
        S.heading = 0;
        S.parkedLatch = true;
        S.reverseHoldTimer = 0;
        S.driftScore = 0;
        S.driftCombo = 1;
        S.driftDur = 0;
        S.grace = 0;
      } else if (
        latestPropsRef.current.mode === 'race' ||
        latestPropsRef.current.mode === 'endless'
      ) {
        S.pos.x = 0;
        S.pos.y = 0;
        S.velY = 0;
        S.isGrounded = true;
        S.barrelRolling = false;
        S.barrelRollAngle = 0;
        S.vel.set(0, 0, Math.max(0, Math.min(S.vel.z, 25)));
        S.heading = 0;
        S.parkedLatch = false;
        S.reverseHoldTimer = 0;
        for (let ci = 0; ci < highwayCones.length; ci++) {
          const hc = highwayCones[ci];
          hc.knocked = false;
          hc.respawnTimer = 0;
          hc.x = hc.homeX;
          hc.y = 0;
          hc.vx = 0;
          hc.vy = 0;
          hc.vz = 0;
          hc.rotX = 0;
          hc.rotZ = 0;
          hc.mesh.position.set(hc.x, 0, hc.z);
          hc.mesh.rotation.set(0, 0, 0);
        }
      } else if (latestPropsRef.current.mode === 'circuit') {
        S.pos.set(0, 0, 10);
        S.vel.set(0, 0, 0);
        S.velY = 0;
        S.isGrounded = true;
        S.barrelRolling = false;
        S.barrelRollAngle = 0;
        S.heading = 0;
        S.steer = 0;
        S.parkedLatch = false;
        S.reverseHoldTimer = 0;
        S.driftScore = 0;
        S.driftCombo = 1;
        S.lapCount = 1;
        S.rawLapIndex = 1;
        S.lastTrackDist = 0;
        S.circuitTotalDistance = 0;
        cityCircuit?.resetCones();
        showBanner('РЕСТАРТ ЗАЕЗДА!');
      }
    };

    finishFreeWorldFnRef.current = () => {
      if (S.sessionEnded || latestPropsRef.current.mode !== 'freeworld') return;
      S.sessionEnded = true;
      sound.stopEngineLoop();
      if (S.driftScore > 10) {
        const bonus = Math.max(
          1,
          Math.round(
            (S.driftScore / 8) *
              latestPropsRef.current.physicsSpec.coinValueMultiplier
          )
        );
        S.driftBonusCoins += bonus;
        S.driftScore = 0;
      }
      const totalEarned = S.roadCoins + S.driftBonusCoins;
      sound.playVictory();
      latestPropsRef.current.onSessionEnd({
        mode: 'freeworld',
        crashed: false,
        position: 1,
        totalRacers: 1,
        distanceMeters: Math.round(S.pos.length()),
        roadCoins: S.roadCoins,
        driftBonusCoins: S.driftBonusCoins,
        placePrizeCoins: 0,
        totalEarned,
        usdCollected: S.usdCollected,
        eurCollected: S.eurCollected,
        btcCollected: S.btcCollected,
        maxDriftScore: Math.round(S.maxDriftInSession),
        jumpsCount: S.jumpsCount,
        nearMissCount: S.nearMissCount,
      });
    };

    /* ================= PHYSICS STEP (FIXED 60 HZ) ================= */
    function stepPhysics(dt: number) {
      const {
        mode: curMode,
        isPaused: paused,
        physicsSpec: spec,
      } = latestPropsRef.current;
      if (curMode === 'garage' || S.sessionEnded || paused) return;

      const touch = touchInputRef.current;
      const throttle =
        (keys.KeyW || keys.ArrowUp || touch.up ? 1 : 0) -
        (keys.KeyS || keys.ArrowDown || touch.down ? 1 : 0);

      // Handle 3-2-1-GO Start Countdown in Highway modes
      if (S.countdownTimer > 0) {
        S.countdownTimer -= dt;
        const ceilSec = Math.ceil(S.countdownTimer);
        if (ceilSec !== S.lastCountdownInt && ceilSec >= 1) {
          S.lastCountdownInt = ceilSec;
          sound.playCountdownBeep(false);
        }
        if (S.countdownTimer <= 0) {
          sound.playCountdownBeep(true);
          if (throttle > 0) {
            S.speedPadTimer = 1.4;
            S.driftBonusCoins += 30;
            showBanner('ТУРБО-СТАРТ! +30 МОНЕТ!');
          } else {
            showBanner('СТАРТ! ВПЕРЁД!');
          }
        }
        return;
      }

      if (S.countdownTimer > -1.0 && S.countdownTimer <= 0) {
        S.countdownTimer -= dt;
      }

      const steerIn =
        (keys.KeyA || keys.ArrowLeft || touch.left ? 1 : 0) -
        (keys.KeyD || keys.ArrowRight || touch.right ? 1 : 0);
      const handbrake = Boolean(keys.Space || touch.drift);
      const wantsNitro = Boolean(
        keys.ShiftLeft || keys.ShiftRight || keys.KeyN || touch.nitro
      );

      if (S.empCharge < 100) {
        S.empCharge = Math.min(100, S.empCharge + dt * 9.5);
      }

      if (wantsNitro && S.nitroFuel > 0.15) {
        if (!S.nitroActive) {
          sound.playNitro();
        }
        S.nitroActive = true;
        S.nitroFuel = Math.max(0, S.nitroFuel - dt);
      } else {
        S.nitroActive = false;
        S.nitroFuel = Math.min(
          spec.nitroCapacity,
          S.nitroFuel + spec.nitroRechargeRate * dt
        );
      }

      if (S.speedPadTimer > 0)
        S.speedPadTimer = Math.max(0, S.speedPadTimer - dt);
      if (S.shieldTimer > 0) S.shieldTimer = Math.max(0, S.shieldTimer - dt);
      if (S.magnetBoostTimer > 0)
        S.magnetBoostTimer = Math.max(0, S.magnetBoostTimer - dt);
      if (S.invulnTimer > 0) S.invulnTimer = Math.max(0, S.invulnTimer - dt);
      if (S.cameraShake > 0) S.cameraShake = Math.max(0, S.cameraShake - dt * 2.5);
      if (S.landingCompression > 0) {
        S.landingCompression = Math.max(0, S.landingCompression - dt * 3.8);
      }
      if (S.eventBannerTimer > 0) {
        S.eventBannerTimer -= dt;
        if (S.eventBannerTimer <= 0) S.eventBanner = null;
      }

      const isOncomingLane =
        (curMode === 'race' || curMode === 'endless') &&
        S.pos.x < -8.5 &&
        S.vel.length() > 20;

      if (isOncomingLane) {
        S.oncomingTimer += dt;
        if (S.oncomingTimer >= 1.2) {
          S.oncomingTimer = 0;
          const oncBonus = Math.round(15 * spec.coinValueMultiplier);
          S.driftBonusCoins += oncBonus;
          sound.playCoin();
        }
      } else {
        S.oncomingTimer = 0;
      }

      const coinMult =
        spec.coinValueMultiplier *
        (S.magnetBoostTimer > 0 ? 2 : 1) *
        (isOncomingLane ? 1.5 : 1);
      const effectiveMagnetRadius =
        S.magnetBoostTimer > 0 ? 24 : spec.coinMagnetRadius;

      // Mid-air 360° Barrel Roll Stunt when pressing SPACE while airborne!
      if (!S.isGrounded && S.pos.y > 1.6 && handbrake && !S.barrelRolling) {
        S.barrelRolling = true;
        S.barrelRollAngle = 0;
        const rollBonus = Math.round(75 * coinMult);
        S.driftBonusCoins += rollBonus;
        sound.playBarrelRoll();
        showBanner(`БОЧКА 360° В ВОЗДУХЕ! +${rollBonus} МОНЕТ!`);
      }
      if (S.barrelRolling) {
        S.barrelRollAngle += dt * Math.PI * 3.6;
        if (S.barrelRollAngle >= Math.PI * 2) {
          S.barrelRollAngle = 0;
          S.barrelRolling = false;
        }
      }

      // Check Aerodynamic Slipstream (Drafting behind Buses, Trolleybuses, or Rivals)
      let inSlipstream = false;
      if (curMode === 'race' || curMode === 'endless') {
        for (const ai of aiVehicles) {
          if (
            !ai.isOncoming &&
            ai.pos.z > S.pos.z + 5 &&
            ai.pos.z < S.pos.z + 28 &&
            Math.abs(ai.pos.x - S.pos.x) < 2.4 &&
            S.vel.length() > 22
          ) {
            inSlipstream = true;
            break;
          }
        }
      }
      if (inSlipstream) {
        S.slipstreamTimer += dt;
        S.nitroFuel = Math.min(spec.nitroCapacity, S.nitroFuel + dt * 0.35);
      } else {
        S.slipstreamTimer = 0;
      }

      // Progressive Difficulty & Speed Pacing (Senior Level Designer Curve!)
      const stageSpec = getStageSpec(
        latestPropsRef.current.selectedStage || 1
      );
      const distanceProgress =
        curMode === 'race' || curMode === 'endless'
          ? Math.min(1, Math.max(0, (S.pos.z - 220) / 2800))
          : 1;
      const dynamicSpeedScale =
        curMode === 'freeworld'
          ? 1.0
          : stageSpec.speedScaleStart +
            (stageSpec.speedScaleEnd - stageSpec.speedScaleStart) *
              distanceProgress;

      // Smooth, non-jerky steering input filter
      S.steer += (steerIn - S.steer) * Math.min(1, dt * 7.2);

      const fwd = new THREE.Vector3(Math.sin(S.heading), 0, Math.cos(S.heading));
      const side = new THREE.Vector3(fwd.z, 0, -fwd.x);

      let vF = S.vel.dot(fwd);
      let vL = S.vel.dot(side);

      let boostMult = inSlipstream ? 1.1 : 1.0;
      if (S.nitroActive) boostMult = spec.nitroSpeedMultiplier;
      if (S.speedPadTimer > 0) boostMult = Math.max(boostMult, 1.32);

      const baseMaxSpeed = spec.maxSpeed * dynamicSpeedScale;
      const effectiveMaxSpeed = baseMaxSpeed * boostMult;
      const curSpeedMode: SpeedMode = latestPropsRef.current.speedMode || 2;

      // 3 Convenient Speed Modes across ALL game modes (1: Плавный, 2: Средний, 3: Быстрый)
      const cruiseTargetSpeed =
        curSpeedMode === 1
          ? Math.min(baseMaxSpeed * 0.34, 19.5)
          : curSpeedMode === 2
          ? Math.min(baseMaxSpeed * 0.52, 34.0)
          : Math.min(baseMaxSpeed * 0.72, 48.5);
      const manualGasCap =
        (curSpeedMode === 1
          ? baseMaxSpeed * 0.56
          : curSpeedMode === 2
          ? baseMaxSpeed * 0.8
          : baseMaxSpeed) * (inSlipstream ? 1.08 : 1.0);
      const modeAccelScale =
        curSpeedMode === 1 ? 0.64 : curSpeedMode === 2 ? 0.85 : 1.0;
      const reverseSpeedCap =
        curSpeedMode === 1 ? 9.5 : curSpeedMode === 2 ? 13.5 : 18.0;

      const isBoostActive = S.nitroActive || S.speedPadTimer > 0;
      const activeForwardCap = isBoostActive ? effectiveMaxSpeed : manualGasCap;
      const effectiveEngine =
        spec.engineAccel *
        dynamicSpeedScale *
        (isBoostActive ? 1.45 : 0.78 * modeAccelScale);

      const targetLongPitch =
        isBoostActive
          ? -0.042
          : throttle > 0
          ? -0.02
          : throttle < 0 && vF > 1.5
          ? 0.04
          : throttle < 0 && vF < -1.0
          ? -0.018
          : 0;
      S.longitudinalPitch +=
        (targetLongPitch - S.longitudinalPitch) * Math.min(1, dt * 8);

      // Unified Longitudinal Control: Smooth Cruise + Full Stop to 0 km/h on Brake + Smooth Bug-Free Reverse!
      if (throttle > 0 || isBoostActive) {
        S.parkedLatch = false;
        S.reverseHoldTimer = 0;
        if (vF < -0.1) {
          // Smoothly cancel reverse motion first when pressing Gas
          vF = Math.min(0, vF + spec.brakeDecel * 1.4 * dt);
        } else if (vF < activeForwardCap) {
          vF = Math.min(activeForwardCap, vF + effectiveEngine * dt);
        } else {
          vF = Math.max(activeForwardCap, vF - 10.5 * dt);
        }
      } else if (throttle < 0) {
        // S / ArrowDown: Smooth braking all the way down to 0 km/h, hold standstill, then smooth reverse!
        if (vF > 0.22) {
          vF = Math.max(0, vF - spec.brakeDecel * 1.15 * dt);
          S.reverseHoldTimer = 0;
          if (vF <= 0.22) {
            vF = 0;
            S.parkedLatch = true;
          }
        } else {
          S.parkedLatch = true;
          S.reverseHoldTimer += dt;
          if (S.reverseHoldTimer > 0.22 && !handbrake) {
            vF = Math.max(
              -reverseSpeedCap,
              vF - spec.engineAccel * 0.48 * modeAccelScale * dt
            );
          } else {
            vF = Math.min(0, vF);
          }
        }
      } else {
        // Neither Gas nor Brake pressed: stay parked if stopped/reversing, else cruise smoothly at Speed Mode speed!
        S.reverseHoldTimer = 0;
        if (S.parkedLatch || vF < -0.05) {
          S.parkedLatch = true;
          if (Math.abs(vF) < 0.22) {
            vF = 0;
          } else {
            vF *= Math.max(0, 1 - dt * 5.8);
          }
        } else {
          if (vF > cruiseTargetSpeed) {
            vF = Math.max(cruiseTargetSpeed, vF - 9.5 * dt);
          } else {
            vF += (cruiseTargetSpeed - vF) * Math.min(1, dt * 2.2);
          }
        }
      }

      vF = Math.max(-reverseSpeedCap, Math.min(effectiveMaxSpeed, vF));

      // Unrestricted 360° Steering & Handbrake J-Turn across ALL modes (including Race & Circuit with rivals!)
      const spd = Math.abs(vF);
      const steerAuthority =
        spd < 0.08 ? 0 : Math.min(1, 0.24 + spd / 3.2);
      const speedSteerDamp = 1 / (1 + spd * 0.022);
      const dir = vF < -0.12 ? -1 : 1;
      const activeTurnMult =
        handbrake && spd > 2.5 ? 1.42 : 0.82 * speedSteerDamp;
      S.heading +=
        S.steer * spec.turnRate * activeTurnMult * steerAuthority * dir * dt;

      // Keep heading normalized in [-PI, PI] for seamless 180° U-turns & 360° spins
      if (S.heading > Math.PI) S.heading -= Math.PI * 2;
      else if (S.heading < -Math.PI) S.heading += Math.PI * 2;

      // Gentle lane-keeping assist on straight highway ONLY when already aligned within ~8° of +Z or -Z!
      if (
        (curMode === 'race' || curMode === 'endless') &&
        !handbrake &&
        Math.abs(steerIn) < 0.05 &&
        spd > 6 &&
        !S.parkedLatch
      ) {
        if (Math.abs(S.heading) < 0.14) {
          S.heading *= Math.max(0, 1 - dt * 4.5);
        } else if (Math.PI - Math.abs(S.heading) < 0.14) {
          const targetReverseAxis = (S.heading >= 0 ? 1 : -1) * Math.PI;
          S.heading += (targetReverseAxis - S.heading) * Math.min(1, dt * 4.5);
        }
      }

      // Strong lateral tire grip (smooth drift & J-turn rotation when holding SPACE!)
      if (spd < 0.12 && S.parkedLatch) {
        vL = 0;
      } else {
        vL *= handbrake ? spec.driftGrip : spec.grip * 0.85;
      }
      vF *= 0.997;

      S.vel.copy(fwd).multiplyScalar(vF).add(side.clone().multiplyScalar(vL));
      S.pos.add(S.vel.clone().multiplyScalar(dt));

      // Solid 3D Jump Ramps (inclined deck support + launch + solid side rails & rear wall)
      const speed = S.vel.length();
      let rampSupportY = -Infinity;
      for (const r of rampsList) {
        if (r.cooldown > 0) r.cooldown -= dt;
        const relX = S.pos.x - r.pos.x;
        const relZ = S.pos.z - r.pos.z;
        if (Math.abs(relX) > 10 || Math.abs(relZ) > 10) continue;

        const cosH = Math.cos(r.heading);
        const sinH = Math.sin(r.heading);
        const localX = relX * cosH - relZ * sinH;
        const localZ = relX * sinH + relZ * cosH;

        const halfW = 2.46 + playerCar.collisionHalfWidth * 0.85;
        const halfL = 4.45 + playerCar.collisionHalfLength * 0.75;
        if (Math.abs(localX) >= halfW || Math.abs(localZ) >= halfL) continue;

        const clampedZ = Math.max(-4.4, Math.min(4.4, localZ));
        const deckTopY = r.pos.y + Math.max(0, 1.05 + clampedZ * 0.295);

        if (Math.abs(localX) < 2.26 && localZ >= -4.45 && localZ <= 4.45) {
          // Check if hitting the tall vertical back wall of the ramp from behind while on the ground
          if (localZ > 2.7 && S.pos.y < deckTopY - 1.05) {
            const targetZ = 4.45 + playerCar.collisionHalfLength * 0.8;
            const pushZ = targetZ - localZ;
            S.pos.x += sinH * pushZ;
            S.pos.z += cosH * pushZ;
            const vn = S.vel.x * sinH + S.vel.z * cosH;
            if (vn < 0) {
              S.vel.x -= 1.35 * vn * sinH;
              S.vel.z -= 1.35 * vn * cosH;
            }
            S.cameraShake = Math.max(S.cameraShake, 0.25);
          } else if (S.pos.y <= deckTopY + 0.55) {
            // Physically ride up the 3D inclined ramp deck surface
            rampSupportY = Math.max(rampSupportY, deckTopY);
            const localVelZ = S.vel.x * sinH + S.vel.z * cosH;
            if (
              localZ > 1.1 &&
              localVelZ > 9.5 &&
              r.cooldown <= 0 &&
              speed > 10
            ) {
              r.cooldown = 1.5;
              S.velY = Math.max(17.5, Math.min(25, speed * 0.43));
              S.isGrounded = false;
              S.jumpsCount += 1;
              const jumpBonus = Math.round(45 * coinMult);
              S.driftBonusCoins += jumpBonus;
              sound.playRampJump();
              showBanner(`ПРЫЖОК С ТРАМПЛИНА! +${jumpBonus} МОНЕТ (SPACE — ТРЮК)`);
            }
          }
        } else if (S.pos.y < deckTopY + 0.45) {
          // Solid collision against the side rails or rear wall of the ramp
          const penX = halfW - Math.abs(localX);
          const penZ = halfL - Math.abs(localZ);
          if (penX < penZ) {
            const signX = localX >= 0 ? 1 : -1;
            S.pos.x += cosH * signX * (penX + 0.05);
            S.pos.z += -sinH * signX * (penX + 0.05);
            const vLat = S.vel.x * cosH - S.vel.z * sinH;
            if (vLat * signX < 0) {
              S.vel.x -= 1.35 * vLat * cosH;
              S.vel.z -= -1.35 * vLat * sinH;
            }
          } else if (localZ > 0) {
            const pushZ = penZ + 0.05;
            S.pos.x += sinH * pushZ;
            S.pos.z += cosH * pushZ;
            const vn = S.vel.x * sinH + S.vel.z * cosH;
            if (vn < 0) {
              S.vel.x -= 1.35 * vn * sinH;
              S.vel.z -= 1.35 * vn * cosH;
            }
          }
        }
      }

      // Check Speed Boost Pads (>>>)
      for (const pad of speedPadsList) {
        if (pad.cooldown > 0) pad.cooldown -= dt;
        const dx = Math.abs(S.pos.x - pad.pos.x);
        const dz = Math.abs(S.pos.z - pad.pos.z);
        if (dx < 2.7 && dz < 4.0 && S.isGrounded && pad.cooldown <= 0) {
          pad.cooldown = 1.2;
          S.speedPadTimer = 1.8;
          const padBonus = Math.round(20 * coinMult);
          S.driftBonusCoins += padBonus;
          sound.playSpeedPad();
          showBanner(`ТУРБО-ПАНЕЛЬ УСКОРЕНИЯ! +${padBonus}`);
        }
      }

      // Drift Scoring & Automatic Coin Conversion
      const lateral = Math.abs(vL);
      const drifting =
        S.isGrounded &&
        speed > 9 &&
        (lateral > 3.0 ||
          (handbrake && Math.abs(S.steer) > 0.25 && speed > 14));

      if (drifting) {
        S.driftDur += dt;
        S.driftScore += (lateral + speed * 0.18) * dt * S.driftCombo;
        if (S.driftScore > S.maxDriftInSession) {
          S.maxDriftInSession = S.driftScore;
        }
        S.grace = 0.95 + spec.driftGraceBonus;
        if (S.driftDur > 1.4) {
          S.driftCombo = Math.min(S.driftCombo + 0.5, 5);
          S.driftDur = 0;
        }
      } else {
        S.grace -= dt;
        if (S.grace <= 0) {
          if (S.driftScore >= 18) {
            const earnedFromDrift = Math.max(
              1,
              Math.round((S.driftScore / 7) * coinMult)
            );
            S.driftBonusCoins += earnedFromDrift;
            sound.playCoin();
            showBanner(`+${earnedFromDrift} МОНЕТ ЗА ДРИФТ!`);
          }
          S.driftScore = 0;
          S.driftCombo = 1;
          S.driftDur = 0;
        }
      }

      sound.updateEngineLoop(
        speed * 3.6,
        drifting,
        S.nitroActive || S.speedPadTimer > 0
      );

      /* -------- MODE-SPECIFIC WORLD CONSTRAINTS & COLLISIONS -------- */
      if (curMode === 'freeworld') {
        const lim = 1000 * 0.48;
        S.pos.x = Math.max(-lim, Math.min(lim, S.pos.x));
        S.pos.z = Math.max(-lim, Math.min(lim, S.pos.z));

        // 1) Solid 3D Static Obstacle Collisions (Skyscrapers, Hillside Villas, Control Tower, Boulders, Trees & Streetlamp Poles)
        const circleColliders = freeWorldStaticData?.circleColliders ?? [];
        const boxColliders = freeWorldStaticData?.boxColliders ?? [];
        const rCar = playerCar.collisionHalfWidth * 0.96;
        const sphereSpan = Math.max(
          0,
          playerCar.collisionHalfLength - playerCar.collisionHalfWidth * 0.85
        );
        const sphereOffsets = [-sphereSpan, 0, sphereSpan];
        const cosHead = Math.sin(S.heading);
        const sinHead = Math.cos(S.heading);
        let hitStaticSpeed = 0;

        for (let pass = 0; pass < 2; pass++) {
          // A. Oriented Bounding Boxes (Skyscrapers & Mediterranean Hillside Villas)
          for (let bi = 0; bi < boxColliders.length; bi++) {
            const b = boxColliders[bi];
            if (
              Math.abs(S.pos.x - b.x) > b.halfW + b.halfD + 5 ||
              Math.abs(S.pos.z - b.z) > b.halfW + b.halfD + 5 ||
              S.pos.y > b.height
            ) {
              continue;
            }
            for (let si = 0; si < 3; si++) {
              const off = sphereOffsets[si];
              const sx = S.pos.x + cosHead * off;
              const sz = S.pos.z + sinHead * off;
              const relX = sx - b.x;
              const relZ = sz - b.z;
              const lx = relX * b.cosR - relZ * b.sinR;
              const lz = relX * b.sinR + relZ * b.cosR;
              if (
                Math.abs(lx) >= b.halfW + rCar ||
                Math.abs(lz) >= b.halfD + rCar
              ) {
                continue;
              }
              const clampX = Math.max(-b.halfW, Math.min(b.halfW, lx));
              const clampZ = Math.max(-b.halfD, Math.min(b.halfD, lz));
              const diffX = lx - clampX;
              const diffZ = lz - clampZ;
              const distSq = diffX * diffX + diffZ * diffZ;
              if (distSq < rCar * rCar) {
                let lnx = 0;
                let lnz = 0;
                let pen = 0;
                if (distSq > 0.00001) {
                  const dist = Math.sqrt(distSq);
                  lnx = diffX / dist;
                  lnz = diffZ / dist;
                  pen = rCar - dist;
                } else {
                  const penX = b.halfW - Math.abs(lx);
                  const penZ = b.halfD - Math.abs(lz);
                  if (penX < penZ) {
                    lnx = lx >= 0 ? 1 : -1;
                    pen = penX + rCar;
                  } else {
                    lnz = lz >= 0 ? 1 : -1;
                    pen = penZ + rCar;
                  }
                }
                const nx = lnx * b.cosR + lnz * b.sinR;
                const nz = -lnx * b.sinR + lnz * b.cosR;
                S.pos.x += nx * (pen + 0.02);
                S.pos.z += nz * (pen + 0.02);
                const vn = S.vel.x * nx + S.vel.z * nz;
                if (vn < 0) {
                  hitStaticSpeed = Math.max(hitStaticSpeed, -vn);
                  S.vel.x -= 1.28 * vn * nx;
                  S.vel.z -= 1.28 * vn * nz;
                  S.vel.multiplyScalar(0.9);
                }
              }
            }
          }

          // B. Solid Cylinder / Boulder Colliders (Control Tower, Streetlamp Poles, Boulders & Pine Trees)
          for (let ci = 0; ci < circleColliders.length; ci++) {
            const c = circleColliders[ci];
            const broadR = c.radius + playerCar.collisionHalfLength + 1.5;
            if (
              Math.abs(S.pos.x - c.x) > broadR ||
              Math.abs(S.pos.z - c.z) > broadR ||
              S.pos.y > c.height
            ) {
              continue;
            }
            const minDist = c.radius + rCar;
            const minDistSq = minDist * minDist;
            for (let si = 0; si < 3; si++) {
              const off = sphereOffsets[si];
              const sx = S.pos.x + cosHead * off;
              const sz = S.pos.z + sinHead * off;
              const dx = sx - c.x;
              const dz = sz - c.z;
              const distSq = dx * dx + dz * dz;
              if (distSq < minDistSq) {
                const dist = Math.sqrt(distSq) || 0.001;
                const nx = dx / dist;
                const nz = dz / dist;
                const pen = minDist - dist;
                S.pos.x += nx * (pen + 0.02);
                S.pos.z += nz * (pen + 0.02);
                const vn = S.vel.x * nx + S.vel.z * nz;
                if (vn < 0) {
                  hitStaticSpeed = Math.max(hitStaticSpeed, -vn);
                  S.vel.x -= 1.3 * vn * nx;
                  S.vel.z -= 1.3 * vn * nz;
                  S.vel.multiplyScalar(0.88);
                }
              }
            }
          }
        }

        if (hitStaticSpeed > 6.5) {
          S.cameraShake = Math.max(
            S.cameraShake,
            Math.min(0.42, hitStaticSpeed * 0.018)
          );
          spawnDriftSmoke(S.pos, false);
          if (S.invulnTimer <= 0) {
            sound.playCrash();
            S.invulnTimer = 0.45;
          }
        }

        const terrainY = getFreeWorldHeight(S.pos.x, S.pos.z);
        const groundY = Math.max(terrainY, rampSupportY);

        if (!S.isGrounded || (rampSupportY <= terrainY && S.pos.y > groundY + 0.12)) {
          S.velY -= 28 * dt;
          S.pos.y += S.velY * dt;
          if (S.pos.y <= groundY) {
            S.pos.y = groundY;
            S.velY = 0;
            S.isGrounded = true;
            S.barrelRolling = false;
            S.barrelRollAngle = 0;
          }
        } else {
          S.pos.y = groundY;
          S.velY = 0;
          S.isGrounded = true;
        }

        // 2) Free World AI Ring Road Traffic Movement + 100% Solid 3D Vehicle Collisions
        for (const ai of aiVehicles) {
          if (typeof ai.ringAngle === 'number') {
            const radius = ai.laneX;
            ai.ringAngle += (ai.speed / radius) * dt;
            ai.pos.x = Math.cos(ai.ringAngle) * radius;
            ai.pos.z = Math.sin(ai.ringAngle) * radius;
            ai.pos.y = getFreeWorldHeight(ai.pos.x, ai.pos.z);
            const aiHeading = Math.atan2(
              -Math.sin(ai.ringAngle),
              Math.cos(ai.ringAngle)
            );
            ai.car3d.group.position.copy(ai.pos);
            ai.car3d.group.rotation.y = aiHeading;

            // Smart Distance LOD: high detail within 135m, cull mesh beyond 265m
            const relX = S.pos.x - ai.pos.x;
            const relZ = S.pos.z - ai.pos.z;
            const distSq = relX * relX + relZ * relZ;
            const visibleNear = distSq < 265 * 265;
            if (ai.car3d.group.visible !== visibleNear) {
              ai.car3d.group.visible = visibleNear;
            }
            if (distSq < 135 * 135) {
              ai.car3d.updateVisuals({
                forwardSpeed: ai.speed,
                steerAngle: 0.18,
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
            }

            // Solid OBB collision between Player and Free World AI Vehicle
            if (Math.abs(relX) < 10 && Math.abs(relZ) < 10) {
              const cosA = Math.cos(aiHeading);
              const sinA = Math.sin(aiHeading);
              const localX = relX * cosA - relZ * sinA;
              const localZ = relX * sinA + relZ * cosA;
              const hitHalfW =
                playerCar.collisionHalfWidth + ai.car3d.collisionHalfWidth - 0.05;
              const hitHalfL =
                playerCar.collisionHalfLength + ai.car3d.collisionHalfLength - 0.08;
              const clearanceHeight = ai.pos.y + ai.car3d.roofHeight - 0.25;

              if (Math.abs(localX) < hitHalfW && Math.abs(localZ) < hitHalfL) {
                if (S.pos.y >= clearanceHeight - 0.45) {
                  if (S.pos.y < clearanceHeight + 0.35 && S.velY <= 0) {
                    S.velY = 12.5;
                    S.pos.y = clearanceHeight + 0.36;
                    S.isGrounded = false;
                    sound.playRampJump();
                    spawnCoinBurst(S.pos, 'btc');
                    S.btcCollected += 1;
                    const roofBonus = Math.round(65 * coinMult);
                    S.driftBonusCoins += roofBonus;
                    showBanner(`ПРЫЖОК ПО КРЫШЕ! +${roofBonus} МОНЕТ!`);
                  }
                } else {
                  const penX = hitHalfW - Math.abs(localX);
                  const penZ = hitHalfL - Math.abs(localZ);
                  let lnx = 0;
                  let lnz = 0;
                  let pen = 0;
                  if (penX < penZ) {
                    lnx = localX >= 0 ? 1 : -1;
                    pen = penX + 0.08;
                  } else {
                    lnz = localZ >= 0 ? 1 : -1;
                    pen = penZ + 0.08;
                  }
                  const nx = lnx * cosA + lnz * sinA;
                  const nz = -lnx * sinA + lnz * cosA;
                  S.pos.x += nx * pen;
                  S.pos.z += nz * pen;

                  const aiVelX = sinA * ai.speed;
                  const aiVelZ = cosA * ai.speed;
                  const relVn = (S.vel.x - aiVelX) * nx + (S.vel.z - aiVelZ) * nz;
                  if (relVn < 0) {
                    S.vel.x -= 1.32 * relVn * nx;
                    S.vel.z -= 1.32 * relVn * nz;
                  }
                  if (lnz > 0) {
                    ai.ringAngle -= (pen * 0.5) / radius;
                  }
                  S.cameraShake = Math.max(S.cameraShake, 0.32);
                  spawnDriftSmoke(S.pos, false);
                  if (S.invulnTimer <= 0) {
                    sound.playCrash();
                    S.invulnTimer = 0.5;
                  }
                }
              }
            }
          }
        }

        for (const c of coinsList) {
          if (c.collected) continue;
          const dist = Math.hypot(S.pos.x - c.pos.x, S.pos.z - c.pos.z);
          if (dist < effectiveMagnetRadius) {
            const pullSpeed = 9 + spec.coinMagnetLevel * 2.5;
            c.pos.lerp(S.pos, Math.min(1, dt * pullSpeed));
            c.mesh.position.copy(c.pos);
            if (dist > 3.0) {
              magnetPullVisualTimer = 0.25;
            }
          }
          if (dist < 2.75) {
            c.collected = true;
            const cfg = CURRENCY_CONFIG[c.currency];
            const coinGain = Math.round(cfg.baseValue * coinMult);
            S.roadCoins += coinGain;
            if (c.currency === 'usd') S.usdCollected += 1;
            else if (c.currency === 'eur') S.eurCollected += 1;
            else S.btcCollected += 1;
            sound.playCoin();
            spawnCoinBurst(c.pos, c.currency);
            const angle = Math.random() * Math.PI * 2;
            const rad = 45 + Math.random() * 340;
            c.pos.x = Math.cos(angle) * rad;
            c.pos.z = Math.sin(angle) * rad;
            c.baseY = getFreeWorldHeight(c.pos.x, c.pos.z) + 1.25;
            c.pos.y = c.baseY;
            c.mesh.position.copy(c.pos);
            c.collected = false;
          }
        }
      } else if (curMode === 'circuit') {
        // Flat ground in neon city circuit
        S.pos.y = 0;
        S.velY = 0;
        S.isGrounded = true;

        if (cityCircuit) {
          // Wall collision & wall-tap detection along track barriers
          const { collided, pushVector, isWallTap } = cityCircuit.checkWallCollision(S.pos, 1.25);
          if (collided) {
            S.pos.sub(pushVector);
            if (isWallTap && drifting) {
              const wallBonus = Math.round(500 * coinMult);
              S.driftBonusCoins += wallBonus;
              S.driftScore += 1500;
              sound.playCoin();
              showBanner(`КАСАНИЕ СТЕНЫ В ДРИФТЕ! +${wallBonus} МОНЕТ!`);
              spawnCoinBurst(S.pos, 'usd');
            } else {
              S.vel.multiplyScalar(0.72);
              S.cameraShake = Math.max(S.cameraShake, 0.28);
              spawnDriftSmoke(S.pos, false);
              if (S.invulnTimer <= 0) {
                sound.playCrash();
                S.invulnTimer = 0.8;
                S.hullHp = Math.max(1, S.hullHp - 1);
              }
            }
          }

          cityCircuit.updateCones(dt, S.pos, S.vel, aiVehicles, (byPlayer) => {
            if (byPlayer) sound.playConeHit();
          });

          // Interactive Neon Drift Rings (Threading the glowing gates in drift)
          for (const cz of cityCircuit.driftRings) {
            cz.group.rotation.z += dt * 1.5;
            if (cz.cooldownTimer > 0) {
              cz.cooldownTimer -= dt;
            }
            const distToGate = cz.center.distanceTo(S.pos);
            if (distToGate < cz.radius && cz.cooldownTimer <= 0) {
              if (drifting && S.vel.length() > 10) {
                cz.cooldownTimer = 4.5;
                const clipBonus = Math.round(1000 * coinMult);
                S.driftBonusCoins += clipBonus;
                S.driftScore += 2500;
                S.driftCombo = Math.min(5.0, S.driftCombo + 0.5);
                sound.playCoin();
                showBanner(`ДРИФТ-АРКА #${cz.id}! +${clipBonus} МОНЕТ (КОМБО ×${S.driftCombo.toFixed(1)})!`);
                spawnCoinBurst(cz.center, 'btc');
              }
            }
          }

          // Road Coins collection along circuit with magnet pull
          const effMagnet = S.magnetBoostTimer > 0 ? 30 : spec.coinMagnetRadius;
          for (const c of coinsList) {
            if (c.collected) continue;
            const dist = Math.hypot(S.pos.x - c.pos.x, S.pos.z - c.pos.z);
            if (dist < effMagnet) {
              const pullSpeed = 9 + spec.coinMagnetLevel * 2.5;
              _coinPullTmp.set(
                S.pos.x,
                Math.max(1.35, S.pos.y + 0.95),
                S.pos.z
              );
              c.pos.lerp(_coinPullTmp, Math.min(1, dt * pullSpeed));
              c.mesh.position.copy(c.pos);
            }
            if (dist < 2.8) {
              c.collected = true;
              const cfg = CURRENCY_CONFIG[c.currency];
              const coinGain = Math.round(cfg.baseValue * coinMult);
              S.roadCoins += coinGain;
              if (c.currency === 'usd') S.usdCollected += 1;
              else if (c.currency === 'eur') S.eurCollected += 1;
              else S.btcCollected += 1;
              sound.playCoin();
              spawnCoinBurst(c.pos, c.currency);
              // Respawn coin ahead after delay with guaranteed elevation above pavement
              setTimeout(() => {
                c.baseY = 1.45;
                c.pos.y = 1.45;
                c.mesh.position.y = 1.45;
                c.collected = false;
              }, 12000);
            }
          }

          // Speed boost pads along circuit
          for (const pad of speedPadsList) {
            if (pad.cooldown > 0) pad.cooldown -= dt;
            const dist = Math.hypot(S.pos.x - pad.pos.x, S.pos.z - pad.pos.z);
            if (dist < 3.2 && pad.cooldown <= 0) {
              pad.cooldown = 4.0;
              S.speedPadTimer = 2.4;
              sound.playSpeedPad();
              showBanner('ТУРБО-УСКОРЕНИЕ!');
              spawnCoinBurst(S.pos, 'usd');
            }
          }

          // Lap Progress and Finish Detection (Reverse & U-Turn Safe)
          const { progressDist } = cityCircuit.getClosestTrackProgress(S.pos);
          const trackLen = cityCircuit.totalLength;
          if (S.lastTrackDist === undefined) S.lastTrackDist = progressDist;
          if (S.lapCount === undefined) S.lapCount = 1;
          if (S.rawLapIndex === undefined) S.rawLapIndex = 1;

          const deltaDist = progressDist - S.lastTrackDist;
          // Crossing start/finish forward vs backward
          if (deltaDist < -trackLen * 0.5) {
            S.rawLapIndex += 1;
            if (S.rawLapIndex > S.lapCount) {
              S.lapCount = S.rawLapIndex;
              sound.playCountdownBeep(true);
              if (S.lapCount > 2) {
                // 2 Laps completed: VICTORY FINISH!
                S.sessionEnded = true;
                sound.stopEngineLoop();
                sound.playVictory();
                const finalPos = computeCircuitPosition();
                const prizeMap: Record<number, number> = { 1: 2500, 2: 1600, 3: 1000 };
                const placePrize = prizeMap[finalPos] || 500;
                const totalEarned = S.roadCoins + S.driftBonusCoins + placePrize;

                latestPropsRef.current.onSessionEnd({
                  mode: 'circuit',
                  crashed: false,
                  position: finalPos,
                  totalRacers: 8,
                  distanceMeters: Math.round(trackLen * 2),
                  roadCoins: S.roadCoins,
                  driftBonusCoins: S.driftBonusCoins,
                  placePrizeCoins: placePrize,
                  totalEarned,
                  usdCollected: S.usdCollected,
                  eurCollected: S.eurCollected,
                  btcCollected: S.btcCollected,
                  maxDriftScore: Math.round(S.maxDriftInSession),
                  jumpsCount: S.jumpsCount,
                  nearMissCount: S.nearMissCount,
                });
                return;
              } else {
                showBanner(`КРУГ 2/2 — ФИНАЛЬНЫЙ КРУГ!`);
              }
            }
          } else if (deltaDist > trackLen * 0.5) {
            S.rawLapIndex -= 1;
          }
          S.lastTrackDist = progressDist;
          S.circuitTotalDistance = Math.max(
            0,
            (S.rawLapIndex - 1) * trackLen + progressDist
          );

          // AI Rivals update along circuit (zero-GC + Smart Distance LOD)
          for (const ai of aiVehicles) {
            if (ai.isRival && ai.ringAngle !== undefined) {
              ai.ringAngle += ai.speed * dt;
              const sp = cityCircuit.samplePointAtDist(ai.ringAngle);
              _aiPosTmp.copy(sp.pos).addScaledVector(sp.normal, ai.laneX);
              const aiWall = cityCircuit.checkWallCollision(_aiPosTmp, 1.15);
              if (aiWall.collided) {
                _aiPosTmp.sub(aiWall.pushVector);
              }
              ai.pos.copy(_aiPosTmp);
              ai.car3d.group.position.copy(_aiPosTmp);
              const heading = Math.atan2(sp.tangent.x, sp.tangent.z);
              ai.car3d.group.rotation.y = heading;

              const dx = S.pos.x - ai.pos.x;
              const dz = S.pos.z - ai.pos.z;
              const dSq = dx * dx + dz * dz;
              const vis = dSq < 265 * 265;
              if (ai.car3d.group.visible !== vis) {
                ai.car3d.group.visible = vis;
              }
              if (dSq < 135 * 135) {
                ai.car3d.updateVisuals({
                  forwardSpeed: ai.speed,
                  steerAngle: 0.04,
                  pitch: 0,
                  roll: 0,
                  nitroActive: false,
                  shieldActive: false,
                  dt,
                });
              }

              // Collision between player and rival
              if (dSq < 6.5) {
                const dist = Math.sqrt(dSq) || 0.1;
                const push = (2.6 - dist) * 0.5;
                S.pos.x += (dx / dist) * push;
                S.pos.z += (dz / dist) * push;
                S.vel.multiplyScalar(0.92);
                S.cameraShake = Math.max(S.cameraShake, 0.22);
                spawnDriftSmoke(S.pos, false);
              }
            }
          }
        }
      } else {
        // Highway Mode ('race' or 'endless') — Solid Guardrails, Sidewalk Curbs & Arch Pillars
        const roadLimit = 17.85 - playerCar.collisionHalfWidth;
        if (S.pos.x < -roadLimit) {
          S.pos.x = -roadLimit;
          if (S.vel.x < 0) S.vel.x *= -0.42;
          S.vel.z *= 0.99;
        } else if (S.pos.x > roadLimit) {
          S.pos.x = roadLimit;
          if (S.vel.x > 0) S.vel.x *= -0.42;
          S.vel.z *= 0.99;
        }

        const highwayFloorY = Math.max(0, rampSupportY);
        if (!S.isGrounded || S.pos.y > highwayFloorY + 0.05) {
          S.velY -= 27 * dt;
          S.pos.y += S.velY * dt;
          if (S.pos.y <= highwayFloorY) {
            S.pos.y = highwayFloorY;
            if (S.velY < -6) {
              S.landingCompression = 0.25;
              spawnDriftSmoke(S.pos, false);
            }
            S.velY = 0;
            S.isGrounded = true;
            S.barrelRolling = false;
            S.barrelRollAngle = 0;
          }
        } else {
          S.pos.y = highwayFloorY;
          S.isGrounded = true;
        }

        if (
          S.pos.z >= S.nextCheckpointZ &&
          S.nextCheckpointZ < RACE_FINISH_DISTANCE
        ) {
          S.nextCheckpointZ += 500;
          const cpBonus = Math.round(50 * coinMult);
          S.driftBonusCoins += cpBonus;
          sound.playCheckpoint();
          showBanner(`ЧЕКПОИНТ ПРОЙДЕН! +${cpBonus} МОНЕТ!`);
        }

        const SEG_LEN = 80;
        const totalSegSpan = SEG_LEN * highwaySegments.length;
        const halfSegSpan = totalSegSpan * 0.5;
        for (const seg of highwaySegments) {
          const dzSeg = seg.position.z - S.pos.z;
          if (dzSeg < -halfSegSpan) {
            seg.position.z += totalSegSpan;
          } else if (dzSeg > halfSegSpan) {
            seg.position.z -= totalSegSpan;
          }
        }

        const travelSign = Math.cos(S.heading) >= 0 ? 1 : -1;

        // Solid highway arch pillars & streetlamp posts (if airborne near shoulder)
        if (S.pos.y < 8.5) {
          for (let cpZ = 500; cpZ <= RACE_FINISH_DISTANCE; cpZ += 500) {
            if (Math.abs(S.pos.z - cpZ) < 2.2) {
              for (const side of [-1, 1]) {
                const px = side * 18.5;
                const dxP = S.pos.x - px;
                const dzP = S.pos.z - cpZ;
                const minDist = playerCar.collisionHalfWidth + 0.72;
                const dSq = dxP * dxP + dzP * dzP;
                if (dSq < minDist * minDist) {
                  const dist = Math.sqrt(dSq) || 0.01;
                  const nx = dxP / dist;
                  const nz = dzP / dist;
                  S.pos.x = px + nx * minDist;
                  S.pos.z = cpZ + nz * minDist;
                  const vn = S.vel.x * nx + S.vel.z * nz;
                  if (vn < 0) {
                    S.vel.x -= 1.35 * vn * nx;
                    S.vel.z -= 1.35 * vn * nz;
                    S.cameraShake = Math.max(S.cameraShake, 0.35);
                    if (S.invulnTimer <= 0) {
                      sound.playCrash();
                      S.invulnTimer = 0.6;
                    }
                  }
                }
              }
            }
          }
        }

        // Knockable shoulder traffic cones (player & AI impact + recycling)
        const pSpdCone = Math.hypot(S.vel.x, S.vel.z);
        for (let ci = 0; ci < highwayCones.length; ci++) {
          const hc = highwayCones[ci];
          const relZ = (hc.z - S.pos.z) * travelSign;
          if (relZ < -35 || Math.abs(hc.z - S.pos.z) > 460) {
            hc.knocked = false;
            hc.respawnTimer = 0;
            hc.x = hc.homeX;
            hc.y = 0;
            hc.z = S.pos.z + travelSign * (340 + Math.random() * 110);
            hc.vx = 0;
            hc.vy = 0;
            hc.vz = 0;
            hc.rotX = 0;
            hc.rotZ = 0;
            hc.mesh.position.set(hc.x, 0, hc.z);
            hc.mesh.rotation.set(0, 0, 0);
            continue;
          }

          if (!hc.knocked) {
            if (S.pos.y < 1.2) {
              const dxP = hc.x - S.pos.x;
              const dzP = hc.z - S.pos.z;
              const hitR = playerCar.collisionHalfWidth + 0.42;
              if (dxP * dxP + dzP * dzP < hitR * hitR) {
                const dist = Math.hypot(dxP, dzP) || 0.1;
                const launch = Math.max(8, pSpdCone * 0.65);
                hc.knocked = true;
                hc.respawnTimer = 6.5;
                hc.vx = S.vel.x * 0.5 + (dxP / dist) * launch;
                hc.vz = S.vel.z * 0.5 + (dzP / dist) * launch;
                hc.vy = 5.6 + Math.min(4.5, pSpdCone * 0.12);
                hc.spinX = (Math.random() > 0.5 ? 1 : -1) * 11;
                hc.spinZ = (Math.random() > 0.5 ? 1 : -1) * 11;
                sound.playConeHit();
                continue;
              }
            }
            for (let aiIdx = 0; aiIdx < aiVehicles.length; aiIdx++) {
              const ap = aiVehicles[aiIdx];
              const dxA = hc.x - ap.pos.x;
              const dzA = hc.z - ap.pos.z;
              const hitRA = ap.car3d.collisionHalfWidth + 0.4;
              if (dxA * dxA + dzA * dzA < hitRA * hitRA) {
                const dist = Math.hypot(dxA, dzA) || 0.1;
                hc.knocked = true;
                hc.respawnTimer = 6.5;
                hc.vx = (dxA / dist) * 10;
                hc.vz = (ap.isOncoming ? -1 : 1) * ap.speed * 0.45;
                hc.vy = 6.0;
                hc.spinX = 10;
                hc.spinZ = -10;
                break;
              }
            }
          } else {
            hc.vy -= 22 * dt;
            hc.x += hc.vx * dt;
            hc.y += hc.vy * dt;
            hc.z += hc.vz * dt;
            hc.rotX += hc.spinX * dt;
            hc.rotZ += hc.spinZ * dt;
            hc.vx *= Math.max(0, 1 - 2.3 * dt);
            hc.vz *= Math.max(0, 1 - 2.3 * dt);
            if (hc.y <= 0.18) {
              hc.y = 0.18;
              if (hc.vy < -2.0) {
                hc.vy = -hc.vy * 0.34;
                hc.spinX *= 0.65;
                hc.spinZ *= 0.65;
              } else {
                hc.vy = 0;
                hc.vx *= Math.max(0, 1 - 4.0 * dt);
                hc.vz *= Math.max(0, 1 - 4.0 * dt);
                hc.spinX *= Math.max(0, 1 - 6.0 * dt);
                hc.spinZ *= Math.max(0, 1 - 6.0 * dt);
                const magRot = Math.hypot(hc.rotX, hc.rotZ);
                if (magRot > 0.08) {
                  const targetX = (hc.rotX / magRot) * (Math.PI * 0.5);
                  const targetZ = (hc.rotZ / magRot) * (Math.PI * 0.5);
                  hc.rotX += (targetX - hc.rotX) * Math.min(1, dt * 8);
                  hc.rotZ += (targetZ - hc.rotZ) * Math.min(1, dt * 8);
                } else {
                  hc.rotX += (Math.PI * 0.5 - hc.rotX) * Math.min(1, dt * 8);
                }
              }
            }
            hc.mesh.position.set(hc.x, hc.y, hc.z);
            hc.mesh.rotation.set(hc.rotX, 0, hc.rotZ);
          }
        }

        for (const r of rampsList) {
          const relZ = (r.pos.z - S.pos.z) * travelSign;
          if (relZ < -40 || Math.abs(r.pos.z - S.pos.z) > 640) {
            const candidateLane =
              STUNT_RAMP_LANES[
                Math.floor(Math.random() * STUNT_RAMP_LANES.length)
              ];
            let candidateZ =
              S.pos.z + travelSign * (380 + Math.random() * 240);
            if (!isHighwaySpotClear(candidateLane, candidateZ, 60)) {
              candidateZ += travelSign * 75;
            }
            r.pos.x = candidateLane;
            r.pos.z = candidateZ;
            r.heading = travelSign > 0 ? 0 : Math.PI;
            r.mesh.position.copy(r.pos);
            r.mesh.rotation.y = r.heading;
            r.cooldown = 0;
          }
        }

        for (const pad of speedPadsList) {
          const relZ = (pad.pos.z - S.pos.z) * travelSign;
          if (relZ < -40 || Math.abs(pad.pos.z - S.pos.z) > 620) {
            const candidateLane =
              SPEED_PAD_LANES[
                Math.floor(Math.random() * SPEED_PAD_LANES.length)
              ];
            let candidateZ =
              S.pos.z + travelSign * (340 + Math.random() * 240);
            if (!isHighwaySpotClear(candidateLane, candidateZ, 45)) {
              candidateZ += travelSign * 55;
            }
            pad.pos.x = candidateLane;
            pad.pos.z = candidateZ;
            pad.mesh.position.copy(pad.pos);
            pad.mesh.rotation.y = travelSign > 0 ? 0 : Math.PI;
            pad.cooldown = 0;
          }
        }

        for (const bar of barriersList) {
          const relZ = (bar.pos.z - S.pos.z) * travelSign;
          if (relZ < -40 || Math.abs(bar.pos.z - S.pos.z) > 1150) {
            const candidateLane =
              BARRIER_LANES[Math.floor(Math.random() * BARRIER_LANES.length)];
            let candidateZ =
              S.pos.z + travelSign * (750 + Math.random() * 350);
            if (!isHighwaySpotClear(candidateLane, candidateZ, 70)) {
              candidateZ += travelSign * 90;
            }
            bar.pos.x = candidateLane;
            bar.pos.z = candidateZ;
            bar.mesh.position.copy(bar.pos);
          }
          const dx = Math.abs(S.pos.x - bar.pos.x);
          const dz = Math.abs(S.pos.z - bar.pos.z);
          const barHitW = 2.15 + playerCar.collisionHalfWidth * 0.85;
          const barHitL = 0.55 + playerCar.collisionHalfLength * 0.85;
          if (dx < barHitW && dz < barHitL && S.pos.y < 2.15) {
            if (S.shieldTimer > 0) {
              bar.pos.z = S.pos.z + travelSign * 800;
              bar.mesh.position.copy(bar.pos);
              sound.playCoin();
              showBanner('ЩИТ РАЗРУШИЛ ЛАЗЕРНЫЙ БАРЬЕР!');
            } else {
              // 100% Solid Laser Roadblock: physically deflect and block the car (never pass through!)
              const penX = barHitW - dx;
              const penZ = barHitL - dz;
              const pushDirX = S.pos.x >= bar.pos.x ? 1 : -1;
              if (penX < penZ) {
                S.pos.x = bar.pos.x + pushDirX * (barHitW + 0.14);
                S.vel.x = pushDirX * Math.max(9.5, Math.abs(S.vel.x) * 0.65);
              } else {
                const evadeDir = bar.pos.x > 0 ? -1 : 1;
                if (S.pos.z <= bar.pos.z) {
                  S.pos.z = bar.pos.z - (barHitL + 0.18);
                  S.vel.x = evadeDir * 11.5;
                  if (S.vel.z > 0) S.vel.z = Math.min(S.vel.z * 0.38, 10);
                } else {
                  S.pos.z = bar.pos.z + (barHitL + 0.18);
                  S.vel.x = evadeDir * 11.5;
                  if (S.vel.z < 0) S.vel.z = Math.max(S.vel.z * 0.38, -10);
                }
              }
              S.cameraShake = 0.45;
              spawnDriftSmoke(S.pos, false);
              if (S.invulnTimer <= 0) {
                sound.playCrash();
                S.hullHp -= 1;
                S.invulnTimer = 1.5;
                showBanner('ЛАЗЕРНЫЙ БАРЬЕР! -1 ПРОЧНОСТЬ');
                if (S.hullHp <= 0) {
                  triggerCrashEnd(curMode, coinMult);
                  return;
                }
              }
            }
          }
        }

        for (const c of coinsList) {
          const relZ = (c.pos.z - S.pos.z) * travelSign;
          if (relZ < -30 || Math.abs(c.pos.z - S.pos.z) > 640) {
            c.pos.x = COIN_LANES[Math.floor(Math.random() * COIN_LANES.length)];
            c.pos.z = S.pos.z + travelSign * (360 + Math.random() * 240);
            c.baseY = c.isAirCoin ? 5.2 : 1.15;
            c.pos.y = c.baseY;
            c.mesh.position.copy(c.pos);
            c.collected = false;
          }
          if (!c.collected) {
            const distXZ = Math.hypot(S.pos.x - c.pos.x, S.pos.z - c.pos.z);
            const distY = Math.abs(S.pos.y + 0.8 - c.pos.y);
            if (distXZ < effectiveMagnetRadius) {
              const pullFactor = Math.min(
                1,
                dt * (10 + spec.coinMagnetLevel * 2.8)
              );
              c.pos.x += (S.pos.x - c.pos.x) * pullFactor;
              c.pos.y += (S.pos.y + 0.8 - c.pos.y) * pullFactor;
              c.pos.z += (S.pos.z - c.pos.z) * pullFactor;
              c.mesh.position.copy(c.pos);
              if (distXZ > 3.0) {
                magnetPullVisualTimer = 0.25;
              }
            }
            if (distXZ < 2.75 && distY < 2.8) {
              c.collected = true;
              const cfg = CURRENCY_CONFIG[c.currency];
              const coinGain = Math.round(cfg.baseValue * coinMult);
              S.roadCoins += coinGain;
              if (c.currency === 'usd') S.usdCollected += 1;
              else if (c.currency === 'eur') S.eurCollected += 1;
              else S.btcCollected += 1;
              sound.playCoin();
              spawnCoinBurst(c.pos, c.currency);
              c.pos.z = S.pos.z + travelSign * (400 + Math.random() * 220);
              c.baseY = c.isAirCoin ? 5.2 : 1.15;
              c.pos.y = c.baseY;
              c.mesh.position.copy(c.pos);
              c.collected = false;
            }
          }
        }

        for (const b of boostsList) {
          const relZ = (b.pos.z - S.pos.z) * travelSign;
          if (relZ < -30 || Math.abs(b.pos.z - S.pos.z) > 700) {
            b.pos.x = COIN_LANES[Math.floor(Math.random() * COIN_LANES.length)];
            b.pos.z = S.pos.z + travelSign * (420 + Math.random() * 260);
            b.mesh.position.copy(b.pos);
          }
          const dist = Math.hypot(S.pos.x - b.pos.x, S.pos.z - b.pos.z);
          if (dist < 2.65 && S.pos.y < 2.5) {
            if (b.type === 'nitro') {
              S.nitroFuel = spec.nitroCapacity;
              sound.playNitro();
              showBanner('ПОЛНЫЙ БАК НИТРО!');
            } else if (b.type === 'shield') {
              S.shieldTimer = 8.0;
              sound.playUpgrade();
              showBanner('ЭНЕРГО-ЩИТ АКТИВЕН (8 СЕК)');
            } else if (b.type === 'repair') {
              if (S.hullHp < spec.maxHull) {
                S.hullHp += 1;
                showBanner('РЕМКОМПЛЕКТ: +1 ПРОЧНОСТЬ КУЗОВА!');
              } else {
                const repBonus = Math.round(50 * coinMult);
                S.driftBonusCoins += repBonus;
                showBanner(`КУЗОВ ЦЕЛ: БОНУС +${repBonus} МОНЕТ!`);
              }
              sound.playUpgrade();
            } else if (b.type === 'magnet') {
              S.magnetBoostTimer = 10.0;
              sound.playUpgrade();
              showBanner('СУПЕР-МАГНИТ И МОНЕТЫ ×2 (10 СЕК)!');
            }
            b.pos.z = S.pos.z + travelSign * (460 + Math.random() * 240);
            b.mesh.position.copy(b.pos);
          }
        }

        /* ====== DEEP AI TRAFFIC & RIVAL PHYSICS ====== */
        const sirenBlink = Math.floor(performance.now() / 160) % 2 === 0;
        for (let i = 0; i < aiVehicles.length; i++) {
          const ai = aiVehicles[i];

          if (
            ai.isPolice &&
            ai.sirenMeshL &&
            ai.sirenMeshR &&
            Math.abs(ai.pos.z - S.pos.z) < 180
          ) {
            (ai.sirenMeshL.material as THREE.MeshBasicMaterial).color.setHex(
              sirenBlink ? 0xef4444 : 0x3b82f6
            );
            (ai.sirenMeshR.material as THREE.MeshBasicMaterial).color.setHex(
              sirenBlink ? 0x3b82f6 : 0xef4444
            );
          }

          if (!ai.isOncoming) {
            for (const bar of barriersList) {
              const dzBar = bar.pos.z - ai.pos.z;
              if (
                dzBar > 0 &&
                dzBar < 60 &&
                Math.abs(ai.targetLaneX - bar.pos.x) < 3.2
              ) {
                ai.targetLaneX = bar.pos.x === 0 ? 6 : 0;
              }
            }

            if (!ai.isRival && ai.chassis !== 'cyber_moto') {
              for (const r of rampsList) {
                const dzRamp = r.pos.z - ai.pos.z;
                if (
                  dzRamp > 0 &&
                  dzRamp < 55 &&
                  Math.abs(ai.targetLaneX - r.pos.x) < 3.2
                ) {
                  ai.targetLaneX = 6;
                }
              }
            } else {
              for (const r of rampsList) {
                const dxR = Math.abs(ai.pos.x - r.pos.x);
                const dzR = Math.abs(ai.pos.z - r.pos.z);
                if (dxR < 2.4 && dzR < 3.8 && ai.pos.y <= 0.05) {
                  ai.velY = 16.5;
                }
              }
            }
          }

          let targetCruiseSpeed = ai.baseSpeed;
          if (ai.isRival) {
            const gapZ = ai.pos.z - S.pos.z;
            if (gapZ < -60) targetCruiseSpeed = ai.baseSpeed * 1.16;
            else if (gapZ > 140) targetCruiseSpeed = ai.baseSpeed * 0.88;
          }

          for (let j = 0; j < aiVehicles.length; j++) {
            if (i === j) continue;
            const other = aiVehicles[j];
            if (ai.isOncoming !== other.isOncoming) continue;

            const dz = ai.isOncoming
              ? ai.pos.z - other.pos.z
              : other.pos.z - ai.pos.z;
            const minSafeDist =
              ai.car3d.collisionHalfLength +
              other.car3d.collisionHalfLength +
              6.5;

            if (
              dz > 0 &&
              dz < minSafeDist + 18 &&
              Math.abs(ai.pos.x - other.pos.x) < 2.8
            ) {
              if (
                !ai.isOncoming &&
                ai.chassis !== 'trolleybus' &&
                ai.chassis !== 'city_bus' &&
                ai.chassis !== 'school_bus' &&
                ai.chassis !== 'fire_truck'
              ) {
                const candidateLanes = ai.isRival ? [-6, 0, 6] : [0, 6];
                const altLane = candidateLanes.find(
                  (lx) => Math.abs(lx - other.pos.x) > 4
                );
                if (typeof altLane === 'number') {
                  ai.targetLaneX = altLane;
                }
              }
              if (dz < minSafeDist) {
                targetCruiseSpeed = Math.min(
                  targetCruiseSpeed,
                  other.speed * 0.95
                );
                if (dz < minSafeDist - 2.0) {
                  if (ai.isOncoming) {
                    ai.pos.z = other.pos.z + minSafeDist - 1.5;
                  } else {
                    ai.pos.z = other.pos.z - minSafeDist + 1.5;
                  }
                }
              }
            }
          }

          ai.speed += (targetCruiseSpeed - ai.speed) * Math.min(1, dt * 4);

          if (ai.chassis === 'trolleybus') {
            ai.targetLaneX = 12;
            ai.pos.x += (12 - ai.pos.x) * Math.min(1, dt * 3);
            if (
              Math.abs(ai.pos.z - S.pos.z) < 90 &&
              Math.random() < dt * 3.5
            ) {
              _posTmp.set(
                ai.pos.x + (Math.random() > 0.5 ? 0.36 : -0.36),
                4.82,
                ai.pos.z - 3.4
              );
              _velTmp.set(
                (Math.random() - 0.5) * 2.5,
                -1.5 - Math.random() * 2,
                -ai.speed * 0.3
              );
              spawnParticle(_posTmp, _velTmp, 0x38bdf8, 0.42, 0.22);
            }
          } else if (
            (ai.chassis === 'city_bus' ||
              ai.chassis === 'school_bus' ||
              ai.chassis === 'fire_truck') &&
            !ai.isOncoming
          ) {
            if (ai.targetLaneX !== 6 && ai.targetLaneX !== 12) {
              ai.targetLaneX = 6;
            }
            ai.pos.x += (ai.targetLaneX - ai.pos.x) * Math.min(1, dt * 2.0);
          } else {
            ai.pos.x += (ai.targetLaneX - ai.pos.x) * Math.min(1, dt * 2.8);
          }

          if (ai.pos.y > 0 || ai.velY > 0) {
            ai.velY -= 27 * dt;
            ai.pos.y += ai.velY * dt;
            if (ai.pos.y <= 0) {
              ai.pos.y = 0;
              ai.velY = 0;
            }
          }

          if (ai.isOncoming) {
            ai.pos.z -= ai.speed * dt;
          } else {
            ai.pos.z += ai.speed * dt;
          }

          if (
            !ai.isRival &&
            ((ai.pos.z - S.pos.z) * travelSign < -55 ||
              Math.abs(ai.pos.z - S.pos.z) > 640)
          ) {
            let candidateLane = 0;
            if (ai.chassis === 'trolleybus') {
              candidateLane = 12;
            } else if (ai.isOncoming) {
              candidateLane =
                stageSpec.allowOncomingMidLane &&
                distanceProgress > 0.35 &&
                Math.random() > 0.55
                  ? -6
                  : -12;
            } else if (
              ai.chassis === 'city_bus' ||
              ai.chassis === 'school_bus' ||
              ai.chassis === 'fire_truck'
            ) {
              candidateLane = Math.random() > 0.45 ? 12 : 6;
            } else {
              const carLanes = stageSpec.allowOncomingMidLane
                ? [0, 6]
                : [-6, 0, 6];
              candidateLane =
                carLanes[Math.floor(Math.random() * carLanes.length)];
            }

            // Senior Level Designer Open-Corridor Spawner (Bidirectional ±Z):
            const dynamicMinGap = Math.max(
              58,
              stageSpec.minSpacingMeters * (1.18 - distanceProgress * 0.25)
            );
            let bestZ =
              S.pos.z +
              travelSign *
                (290 + Math.random() * (180 + stageSpec.minSpacingMeters));
            for (let attempt = 0; attempt < 8; attempt++) {
              let conflict = false;
              let nearbyLanesOccupied = 0;
              for (const other of aiVehicles) {
                if (other === ai) continue;
                const dzOther = Math.abs(other.pos.z - bestZ);
                if (
                  Math.abs(other.pos.x - candidateLane) < 3.2 &&
                  dzOther < dynamicMinGap
                ) {
                  conflict = true;
                  break;
                }
                if (dzOther < 70) {
                  nearbyLanesOccupied++;
                }
              }
              const maxAllowedNearby = stageSpec.stage <= 2 ? 1 : 2;
              if (!conflict && nearbyLanesOccupied <= maxAllowedNearby) {
                break;
              }
              bestZ += travelSign * dynamicMinGap * 0.75;
            }

            ai.pos.x = candidateLane;
            ai.targetLaneX = candidateLane;
            ai.pos.z = bestZ;
            ai.pos.y = 0;
            ai.velY = 0;
            ai.nearMissed = false;
          }

          ai.car3d.group.position.copy(ai.pos);

          /* ====== PLAYER vs AI VEHICLE COLLISION, ROOF BOUNCE & NEAR-MISS ====== */
          const dx = Math.abs(S.pos.x - ai.pos.x);
          const dz = Math.abs(S.pos.z - ai.pos.z);

          // Smart Distance LOD: full wheel/suspension detail within 135m, cull mesh beyond 265m
          const vis = dz < 265;
          if (ai.car3d.group.visible !== vis) {
            ai.car3d.group.visible = vis;
          }
          if (dz < 135) {
            ai.car3d.updateVisuals({
              forwardSpeed: ai.isOncoming ? -ai.speed : ai.speed,
              steerAngle: (ai.targetLaneX - ai.pos.x) * 0.15,
              pitch: -ai.velY * 0.025,
              roll: (ai.targetLaneX - ai.pos.x) * -0.03,
              nitroActive: ai.isRival && ai.speed > ai.baseSpeed * 1.05,
              shieldActive: false,
              dt,
            });
          }

          const hitHalfW =
            playerCar.collisionHalfWidth + ai.car3d.collisionHalfWidth - 0.06;
          const hitHalfL =
            playerCar.collisionHalfLength + ai.car3d.collisionHalfLength - 0.12;
          const clearanceHeight = ai.pos.y + ai.car3d.roofHeight - 0.25;

          const isBusOrTrolley =
            ai.chassis === 'city_bus' ||
            ai.chassis === 'school_bus' ||
            ai.chassis === 'fire_truck' ||
            ai.chassis === 'trolleybus';

          if (dx < hitHalfW + 0.3 && dz < hitHalfL && S.pos.y >= clearanceHeight - 0.45) {
            if (S.pos.y < clearanceHeight + 0.35 && S.velY < 0) {
              S.velY = 12.5;
              S.pos.y = clearanceHeight + 0.36;
              sound.playRampJump();
              spawnCoinBurst(S.pos, 'btc');
              S.btcCollected += 1;
              const roofBonus = Math.round(65 * coinMult);
              S.driftBonusCoins += roofBonus;
              showBanner(`ПРЫЖОК ПО КРЫШЕ! +${roofBonus} МОНЕТ!`);
            } else if (!ai.nearMissed) {
              ai.nearMissed = true;
              S.nearMissCount += 1;
              const flyOverBonus = Math.round(
                (isBusOrTrolley ? 80 : ai.isPolice ? 60 : 40) * coinMult
              );
              S.driftBonusCoins += flyOverBonus;
              sound.playCoin();
              showBanner(
                ai.chassis === 'trolleybus'
                  ? `ПЕРЕЛЁТ ЧЕРЕЗ ТРОЛЛЕЙБУС! +${flyOverBonus}`
                  : ai.chassis === 'city_bus'
                  ? `ПЕРЕЛЁТ ЧЕРЕЗ АВТОБУС! +${flyOverBonus}`
                  : ai.isPolice
                  ? `ПРЫЖОК НАД ПОЛИЦИЕЙ! +${flyOverBonus}`
                  : `ПЕРЕЛЁТ НАД МАШИНОЙ! +${flyOverBonus}`
              );
            }
          } else if (dx < hitHalfW && dz < hitHalfL && S.pos.y < clearanceHeight - 0.45) {
            const pushDir = S.pos.x >= ai.pos.x ? 1 : -1;

            if (S.shieldTimer > 0) {
              ai.pos.z += 22;
              ai.pos.x += -pushDir * 4.5;
              const ramBonus = Math.round(35 * coinMult);
              S.driftBonusCoins += ramBonus;
              sound.playCoin();
              showBanner(`ТАРАН ЩИТОМ! +${ramBonus} МОНЕТ!`);
            } else {
              // 100% Solid 3D Vehicle Separation on EVERY frame (even during invulnTimer grace period!)
              const penX = hitHalfW - dx;
              const penZ = hitHalfL - dz;
              const isSideswipe = penX < penZ * 0.85;

              if (isSideswipe) {
                S.pos.x = ai.pos.x + pushDir * (hitHalfW + 0.14);
                S.vel.x = pushDir * Math.max(8.5, Math.abs(S.vel.x) * 0.65);
                S.cameraShake = Math.max(S.cameraShake, 0.22);
                spawnDriftSmoke(S.pos, false);
                if (!ai.isOncoming && ai.chassis !== 'trolleybus') {
                  ai.targetLaneX = Math.max(-6, Math.min(12, ai.pos.x - pushDir * 6));
                }
              } else {
                // Solid longitudinal collision (front/rear) — relative-velocity aware for stop, reverse & U-turn!
                const aiVelZ = ai.isOncoming ? -ai.speed : ai.speed;
                if (S.pos.z <= ai.pos.z) {
                  S.pos.z = ai.pos.z - (hitHalfL + 0.16);
                  if (S.vel.z > aiVelZ) {
                    if (!ai.isOncoming) {
                      S.vel.z = aiVelZ * 0.85 - 2.0;
                      S.vel.x += pushDir * 7.5;
                      ai.pos.z += 4.5;
                      ai.speed = Math.max(ai.speed + 5, S.vel.z);
                    } else {
                      const deflectDir = ai.pos.x < -9 ? 1 : pushDir;
                      S.pos.x = ai.pos.x + deflectDir * (hitHalfW + 0.25);
                      S.vel.x = deflectDir * 12.5;
                      S.vel.z = Math.min(0, S.vel.z * 0.35 - 4);
                    }
                  }
                } else {
                  S.pos.z = ai.pos.z + (hitHalfL + 0.16);
                  if (S.vel.z < aiVelZ) {
                    const deflectDir = ai.pos.x < -9 ? 1 : pushDir;
                    S.vel.z = aiVelZ + Math.max(3.0, (aiVelZ - S.vel.z) * 0.35);
                    S.vel.x += deflectDir * 7.5;
                  }
                }
                S.cameraShake = 0.5;
                spawnDriftSmoke(S.pos, false);

                if (S.invulnTimer <= 0) {
                  sound.playCrash();
                  S.hullHp -= 1;
                  S.invulnTimer = 1.5;
                  showBanner('СТОЛКНОВЕНИЕ! -1 ПРОЧНОСТЬ');

                  if (S.hullHp <= 0) {
                    triggerCrashEnd(curMode, coinMult);
                    return;
                  }
                }
              }
            }
          } else if (
            !ai.nearMissed &&
            dx < hitHalfW + 1.45 &&
            dz < hitHalfL + 0.6 &&
            S.vel.length() > 24
          ) {
            ai.nearMissed = true;
            S.nearMissCount += 1;
            const nearBonus = Math.round(
              (isBusOrTrolley ? 35 : ai.isOncoming ? 40 : 25) * coinMult
            );
            S.driftBonusCoins += nearBonus;
            sound.playCoin();
            showBanner(
              ai.chassis === 'trolleybus'
                ? `ОБГОН ТРОЛЛЕЙБУСА ВПРИТИРКУ +${nearBonus}!`
                : ai.chassis === 'city_bus'
                ? `ОБГОН АВТОБУСА ВПРИТИРКУ +${nearBonus}!`
                : ai.chassis === 'cyber_moto'
                ? `ОБГОН МОТОЦИКЛИСТА +${nearBonus}!`
                : `БЛИЗКИЙ ОБГОН +${nearBonus} МОНЕТ!`
            );
          }
        }

        // Check Race Finish Line (3,500m in 'race' mode)
        if (curMode === 'race' && S.pos.z >= RACE_FINISH_DISTANCE) {
          S.sessionEnded = true;
          sound.stopEngineLoop();
          sound.playVictory();
          const finalPos = computePlayerPosition();
          const prizeTable: Record<number, number> = {
            1: 550,
            2: 350,
            3: 220,
          };
          const placePrize = Math.round(
            (prizeTable[finalPos] || 100) *
              spec.coinValueMultiplier *
              stageSpec.rewardMultiplier
          );
          const distBonus = Math.round(
            (S.pos.z / 22) *
              spec.coinValueMultiplier *
              stageSpec.rewardMultiplier
          );
          const totalEarned =
            S.roadCoins + distBonus + S.driftBonusCoins + placePrize;

          latestPropsRef.current.onSessionEnd({
            mode: 'race',
            crashed: false,
            position: finalPos,
            totalRacers: stageSpec.rivalCount + 1,
            distanceMeters: RACE_FINISH_DISTANCE,
            roadCoins: S.roadCoins + distBonus,
            driftBonusCoins: S.driftBonusCoins,
            placePrizeCoins: placePrize,
            totalEarned,
            usdCollected: S.usdCollected,
            eurCollected: S.eurCollected,
            btcCollected: S.btcCollected,
            maxDriftScore: Math.round(S.maxDriftInSession),
            jumpsCount: S.jumpsCount,
            nearMissCount: S.nearMissCount,
          });
        }
      }
    }

    function triggerCrashEnd(curMode: 'race' | 'endless', coinMult: number) {
      S.sessionEnded = true;
      sound.stopEngineLoop();
      const stSpec = getStageSpec(latestPropsRef.current.selectedStage || 1);
      const distBonus = Math.round(
        (S.pos.z / 25) * coinMult * stSpec.rewardMultiplier
      );
      const totalEarned = S.roadCoins + S.driftBonusCoins + distBonus;
      latestPropsRef.current.onSessionEnd({
        mode: curMode,
        crashed: true,
        position: computePlayerPosition(),
        totalRacers: curMode === 'race' ? stSpec.rivalCount + 1 : 1,
        distanceMeters: Math.max(0, Math.round(S.pos.z)),
        roadCoins: S.roadCoins + distBonus,
        driftBonusCoins: S.driftBonusCoins,
        placePrizeCoins: 0,
        totalEarned,
        usdCollected: S.usdCollected,
        eurCollected: S.eurCollected,
        btcCollected: S.btcCollected,
        maxDriftScore: Math.round(S.maxDriftInSession),
        jumpsCount: S.jumpsCount,
        nearMissCount: S.nearMissCount,
      });
    }

    function computePlayerPosition(): number {
      let ahead = 0;
      for (const ai of aiVehicles) {
        if (ai.isRival && ai.pos.z > S.pos.z) {
          ahead++;
        }
      }
      return 1 + ahead;
    }

    function computeCircuitPosition(): number {
      let ahead = 0;
      const playerProgress = S.circuitTotalDistance || 0;
      for (const ai of aiVehicles) {
        if (ai.isRival && (ai.ringAngle || 0) > playerProgress) {
          ahead++;
        }
      }
      return 1 + ahead;
    }

    /* ================= VISUAL & CAMERA UPDATE ================= */
    let garageOrbitAngle = 0.58;
    let isDraggingGarage = false;
    let lastDragX = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (latestPropsRef.current.mode !== 'garage') return;
      isDraggingGarage = true;
      lastDragX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingGarage || latestPropsRef.current.mode !== 'garage') return;
      const dx = e.clientX - lastDragX;
      lastDragX = e.clientX;
      garageOrbitAngle += dx * 0.012;
    };
    const onPointerUp = () => {
      isDraggingGarage = false;
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let hudThrottle = 0;
    let coinAnimTime = 0;
    let cameraSnapped = false;

    function updateVisualsAndCamera(dt: number) {
      const {
        mode: curMode,
        carId: activeCarIdNow,
        cameraMode: camMode,
        freeWorldNight: isNight,
        weatherRain: isRain,
        physicsSpec: spec,
      } = latestPropsRef.current;

      coinAnimTime += dt * 3.6;
      for (const c of coinsList) {
        if (c.collected) {
          if (c.mesh.visible) c.mesh.visible = false;
          continue;
        }
        const cdx = c.pos.x - S.pos.x;
        const cdz = c.pos.z - S.pos.z;
        const cDistSq = cdx * cdx + cdz * cdz;
        const coinNear = cDistSq < 220 * 220;
        if (c.mesh.visible !== coinNear) c.mesh.visible = coinNear;
        if (coinNear) {
          c.mesh.rotation.y += dt * 2.8;
          c.mesh.position.y =
            c.baseY + Math.sin(coinAnimTime + c.phase) * 0.14;
        }
      }
      for (const b of boostsList) {
        const bdx = b.pos.x - S.pos.x;
        const bdz = b.pos.z - S.pos.z;
        const bNear = bdx * bdx + bdz * bdz < 240 * 240;
        if (b.mesh.visible !== bNear) b.mesh.visible = bNear;
        if (bNear) {
          b.mesh.rotation.y += dt * 2.5;
          b.mesh.rotation.x += dt * 1.5;
        }
      }

      if (horizonSunMesh) {
        horizonSunMesh.position.z = S.pos.z + 420;
      }

      rainPoints.visible = curMode !== 'garage' && isRain;
      if (rainPoints.visible) {
        rainPoints.position.set(S.pos.x, S.pos.y, S.pos.z + 12);
        const posAttr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < RAIN_COUNT; i++) {
          let ry = posAttr.getY(i) - dt * 36;
          if (ry < 0) ry = 26;
          posAttr.setY(i, ry);
        }
        posAttr.needsUpdate = true;
      }

      if (S.empWaveRadius > 0) {
        S.empWaveRadius += dt * 65;
        empRingMesh.position.set(S.pos.x, S.pos.y + 0.5, S.pos.z);
        empRingMesh.scale.setScalar(S.empWaveRadius);
        empRingMat.opacity = Math.max(0, 1 - S.empWaveRadius / 24);
        if (S.empWaveRadius > 24) {
          S.empWaveRadius = 0;
          empRingMesh.visible = false;
        }
      }

      // Update 3D Coin Magnet Field Aura Ring around the car
      if (magnetPullVisualTimer > 0) {
        magnetPullVisualTimer = Math.max(0, magnetPullVisualTimer - dt);
      }
      const showMagnetRing =
        curMode !== 'garage' &&
        (S.magnetBoostTimer > 0 ||
          magnetPullVisualTimer > 0 ||
          spec.coinMagnetLevel >= 2);
      magnetRingMesh.visible = showMagnetRing;
      if (showMagnetRing) {
        magnetRingMesh.position.set(S.pos.x, S.pos.y + 0.08, S.pos.z);
        const pulseScale =
          1.0 +
          Math.sin(coinAnimTime * 2.2) * 0.08 +
          (magnetPullVisualTimer > 0 ? 0.22 : 0);
        magnetRingMesh.scale.setScalar(pulseScale);
        magnetRingMat.color.setHex(
          S.magnetBoostTimer > 0 ? 0xfbbf24 : 0x38bdf8
        );
        magnetRingMat.opacity =
          magnetPullVisualTimer > 0 || S.magnetBoostTimer > 0 ? 0.55 : 0.18;
      }

      if (particleInst) {
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const p = particles[i];
          if (p.active) {
            p.life -= dt;
            if (p.life <= 0) {
              p.active = false;
              _dummyObj.position.set(0, -100, 0);
              _dummyObj.rotation.set(0, 0, 0);
              _dummyObj.scale.setScalar(0.0001);
            } else {
              p.pos.addScaledVector(p.vel, dt);
              const tLife = p.life / p.maxLife;
              const expand = 0.65 + (1 - tLife) * 1.45;
              const fadeScale = Math.min(1, tLife * 2.2);
              _dummyObj.position.copy(p.pos);
              _dummyObj.rotation.set(0, 0, 0);
              _dummyObj.scale.setScalar(p.baseScale * expand * fadeScale);
            }
            _dummyObj.updateMatrix();
            particleInst.setMatrixAt(i, _dummyObj.matrix);
            particlesDirty = true;
          }
        }
        if (particlesDirty) {
          particleInst.instanceMatrix.needsUpdate = true;
          particlesDirty = false;
        }
        if (particleColorsDirty && particleInst.instanceColor) {
          particleInst.instanceColor.needsUpdate = true;
          particleColorsDirty = false;
        }
      }

      if (tireMarkInst) {
        for (let i = 0; i < TIRE_MARK_COUNT; i++) {
          const tm = tireMarks[i];
          if (tm.active) {
            tm.age += dt;
            if (tm.age >= tm.maxAge) {
              tm.active = false;
              _dummyObj.position.set(0, -100, 0);
              _dummyObj.rotation.set(0, 0, 0);
              _dummyObj.scale.setScalar(0.0001);
              _dummyObj.updateMatrix();
              tireMarkInst.setMatrixAt(i, _dummyObj.matrix);
              tireMarksDirty = true;
            } else if (tm.age > tm.maxAge * 0.65) {
              const fade = 1 - (tm.age - tm.maxAge * 0.65) / (tm.maxAge * 0.35);
              _dummyObj.position.set(tm.x, tm.y, tm.z);
              _dummyObj.rotation.order = 'YXZ';
              _dummyObj.rotation.set(tm.pitch, tm.heading, tm.roll);
              _dummyObj.scale.set(Math.max(0.02, fade), 1, Math.max(0.15, fade));
              _dummyObj.updateMatrix();
              tireMarkInst.setMatrixAt(i, _dummyObj.matrix);
              tireMarksDirty = true;
            }
          }
        }
        if (tireMarksDirty) {
          tireMarkInst.instanceMatrix.needsUpdate = true;
          tireMarksDirty = false;
        }
        if (tireMarkColorsDirty && tireMarkInst.instanceColor) {
          tireMarkInst.instanceColor.needsUpdate = true;
          tireMarkColorsDirty = false;
        }
      }

      if (curMode === 'garage') {
        if (!isDraggingGarage) {
          garageOrbitAngle += dt * 0.42;
        }
        playerCar.group.position.set(0, 0, 0);
        playerCar.group.rotation.y = garageOrbitAngle;
        playerCar.updateVisuals({
          forwardSpeed: 0,
          steerAngle: 0.03,
          pitch: 0,
          roll: 0,
          nitroActive: false,
          shieldActive: false,
          dt,
        });

        camera.fov = 45;
        camera.updateProjectionMatrix();
        camera.position.set(0, 1.95, 5.35);
        camera.lookAt(0, 0.42, 0);
        return;
      }

      if (curMode === 'freeworld') {
        const skyHex = isNight ? 0x070a14 : 0x87ceeb;
        if (
          scene.background instanceof THREE.Color &&
          scene.background.getHex() !== skyHex
        ) {
          scene.background.setHex(skyHex);
          if (scene.fog) scene.fog.color.setHex(skyHex);
          sun.color.setHex(isNight ? 0x38bdf8 : 0xfff6e0);
          sun.intensity = isNight ? 1.55 : 2.55;
          hemiLight.color.setHex(isNight ? 0x283852 : 0xaaddff);
          hemiLight.groundColor.setHex(isNight ? 0x0b101d : 0x445533);
          hemiLight.intensity = isNight ? 0.9 : 1.12;
        }
      }

      if (curMode === 'freeworld') {
        playerCar.group.position.copy(S.pos);
      } else {
        playerCar.group.position.set(
          S.pos.x,
          Math.max(0, S.pos.y - S.landingCompression * 0.45),
          S.pos.z
        );
      }
      playerCar.group.rotation.y = S.heading;

      _fwd.set(Math.sin(S.heading), 0, Math.cos(S.heading));
      _side.set(_fwd.z, 0, -_fwd.x);
      const vF = S.vel.dot(_fwd);
      const vL = S.vel.dot(_side);

      let pitch = 0;
      let roll = 0;

      if (curMode === 'freeworld') {
        const d = 1.6;
        const hF = getFreeWorldHeight(S.pos.x + _fwd.x * d, S.pos.z + _fwd.z * d);
        const hB = getFreeWorldHeight(S.pos.x - _fwd.x * d, S.pos.z - _fwd.z * d);
        const hR = getFreeWorldHeight(
          S.pos.x + _side.x * d,
          S.pos.z + _side.z * d
        );
        const hL = getFreeWorldHeight(
          S.pos.x - _side.x * d,
          S.pos.z - _side.z * d
        );

        pitch =
          -Math.atan2(hF - hB, d * 2) -
          (S.isGrounded ? 0 : S.velY * 0.02);
        roll = Math.atan2(hR - hL, d * 2) + S.barrelRollAngle;
      } else {
        pitch = -S.velY * 0.028 + S.longitudinalPitch;
        roll =
          -S.steer * Math.min(1, Math.abs(vF) / 20) * 0.085 +
          S.barrelRollAngle;
      }

      const touchNow = touchInputRef.current;
      const brakeInputNow = Boolean(
        keys.KeyS || keys.ArrowDown || touchNow.down
      );
      const isReversingNow = vF < -0.25;
      const isParkedNow = Boolean(S.parkedLatch) && Math.abs(vF) < 0.25;
      const isBrakingVisual =
        !isReversingNow && ((brakeInputNow && vF >= -0.2) || isParkedNow);

      playerCar.setBrakeLights(isBrakingVisual);
      playerCar.setReverseLights?.(isReversingNow);

      playerCar.updateVisuals({
        forwardSpeed: vF,
        steerAngle: S.steer,
        pitch,
        roll,
        nitroActive: S.nitroActive || S.speedPadTimer > 0,
        shieldActive: S.shieldTimer > 0,
        dt,
      });

      const velLen = S.vel.length();
      const isDrifting =
        S.isGrounded && velLen > 9 && Math.abs(vL) > 3.0;
      const isHardBraking =
        S.isGrounded &&
        velLen > 14 &&
        Boolean(keys.KeyS || keys.ArrowDown || touchNow.down || keys.Space);
      const isNitroNow = S.nitroActive || S.speedPadTimer > 0;

      // Lay down realistic dual treaded tire skid marks on the asphalt during drift, hard braking, or Nitro launch!
      if (
        S.isGrounded &&
        (isDrifting || isHardBraking || (isNitroNow && velLen < 36))
      ) {
        tireMarkSpawnAccum += dt * velLen;
        if (tireMarkSpawnAccum >= 0.65) {
          tireMarkSpawnAccum = 0;
          const trackHeading = Math.atan2(S.vel.x, S.vel.z);
          const wheelLat = activeCarIdNow === 'cyber_moto' ? 0 : 0.96;
          _rearAxle.copy(S.pos).addScaledVector(_fwd, -1.36);

          if (activeCarIdNow === 'cyber_moto') {
            const gy =
              curMode === 'freeworld'
                ? getFreeWorldHeight(_rearAxle.x, _rearAxle.z)
                : 0;
            spawnTireSkidMark(
              _rearAxle.x,
              gy,
              _rearAxle.z,
              trackHeading,
              pitch,
              0,
              isNitroNow
            );
          } else {
            _leftW.copy(_rearAxle).addScaledVector(_side, -wheelLat);
            _rightW.copy(_rearAxle).addScaledVector(_side, wheelLat);
            const gyL =
              curMode === 'freeworld'
                ? getFreeWorldHeight(_leftW.x, _leftW.z)
                : 0;
            const gyR =
              curMode === 'freeworld'
                ? getFreeWorldHeight(_rightW.x, _rightW.z)
                : 0;
            spawnTireSkidMark(
              _leftW.x,
              gyL,
              _leftW.z,
              trackHeading,
              pitch,
              roll,
              isNitroNow
            );
            spawnTireSkidMark(
              _rightW.x,
              gyR,
              _rightW.z,
              trackHeading,
              pitch,
              roll,
              isNitroNow
            );
          }
        }
      }

      if (isDrifting) {
        const wheelLat = activeCarIdNow === 'cyber_moto' ? 0 : 0.96;
        _smokePos
          .copy(S.pos)
          .addScaledVector(_fwd, -1.45)
          .addScaledVector(_side, (Math.random() > 0.5 ? 1 : -1) * wheelLat);
        spawnDriftSmoke(_smokePos, false);
      }

      // Twin-Exhaust Supersonic NFS Plasma Nitro Trail!
      if (isNitroNow) {
        for (const pipeSide of activeCarIdNow === 'cyber_moto' ? [0] : [-0.46, 0.46]) {
          _pipePos
            .copy(S.pos)
            .addScaledVector(_fwd, -2.35)
            .addScaledVector(_side, pipeSide);
          _pipePos.y += 0.46;
          _velTmp.set(
            -_fwd.x * 8 + (Math.random() - 0.5) * 1.2,
            0.2 + Math.random() * 0.5,
            -_fwd.z * 8 + (Math.random() - 0.5) * 1.2
          );
          spawnParticle(
            _pipePos,
            _velTmp,
            Math.random() > 0.35 ? 0x38bdf8 : 0x818cf8,
            0.55,
            0.22
          );
        }
      }

      const speedRatio = Math.min(1.3, velLen / spec.maxSpeed);
      const targetFov =
        64 +
        speedRatio * 12 +
        (S.nitroActive || S.speedPadTimer > 0 ? 10 : 0);
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
      camera.updateProjectionMatrix();

      let camBack = 9;
      let camUp = 3.6;
      let camLook = 7;

      if (camMode === 'far') {
        camBack = 12.5;
        camUp = 5.0;
        camLook = 9;
      } else if (camMode === 'hood') {
        camBack = -0.6;
        camUp = 1.65;
        camLook = 18;
      }

      _desired.copy(S.pos).addScaledVector(_fwd, -camBack);
      _desired.y += camUp;

      // Dynamic Drift Swing Camera (inspired by DriftKing: pivots camera out and faces the apex during drift)
      if (curMode === 'circuit' && camMode !== 'hood') {
        const slipAngle = Math.atan2(vL, Math.max(2, Math.abs(vF)));
        if (Math.abs(slipAngle) > 0.12) {
          const swingAmount = -Math.sign(slipAngle) * Math.min(3.8, Math.abs(slipAngle) * 4.2);
          _desired.addScaledVector(_side, swingAmount);
        }
      }

      if (S.cameraShake > 0) {
        _desired.x += (Math.random() - 0.5) * S.cameraShake * 1.2;
        _desired.y += (Math.random() - 0.5) * S.cameraShake * 0.9;
      }

      if (curMode === 'freeworld') {
        const minDesiredCamY = getFreeWorldHeight(_desired.x, _desired.z) + 1.35;
        if (_desired.y < minDesiredCamY) {
          _desired.y = minDesiredCamY;
        }
      }

      if (!cameraSnapped || camMode === 'hood') {
        camera.position.copy(_desired);
        cameraSnapped = true;
      } else {
        const k = 1 - Math.pow(0.0008, dt);
        camera.position.lerp(_desired, k);
      }

      if (curMode === 'freeworld') {
        const minActualCamY = getFreeWorldHeight(camera.position.x, camera.position.z) + 1.2;
        if (camera.position.y < minActualCamY) {
          camera.position.y = minActualCamY;
        }
      }

      _look.copy(S.pos).addScaledVector(_fwd, camLook);
      _look.y += 1.1;
      camera.lookAt(_look);

      sun.target.position.copy(S.pos);
      sun.position.set(S.pos.x + 60, S.pos.y + 130, S.pos.z + 40);

      hudThrottle += dt;
      if (hudThrottle >= 0.065) {
        hudThrottle = 0;

        const radarPoints: Array<{
          x: number;
          z: number;
          type: 'coin' | 'rival' | 'ramp';
        }> = [];
        const radarRange = 110;

        for (const r of rampsList) {
          const dx = r.pos.x - S.pos.x;
          const dz = r.pos.z - S.pos.z;
          if (Math.hypot(dx, dz) < radarRange) {
            radarPoints.push({
              x: dx / radarRange,
              z: dz / radarRange,
              type: 'ramp',
            });
          }
        }
        for (const c of coinsList) {
          if (c.collected) continue;
          const dx = c.pos.x - S.pos.x;
          const dz = c.pos.z - S.pos.z;
          if (Math.hypot(dx, dz) < radarRange && radarPoints.length < 18) {
            radarPoints.push({
              x: dx / radarRange,
              z: dz / radarRange,
              type: 'coin',
            });
          }
        }
        for (const ai of aiVehicles) {
          if (!ai.isRival && !ai.isPolice) continue;
          const dx = ai.pos.x - S.pos.x;
          const dz = ai.pos.z - S.pos.z;
          if (Math.hypot(dx, dz) < radarRange) {
            radarPoints.push({
              x: dx / radarRange,
              z: dz / radarRange,
              type: 'rival',
            });
          }
        }

        const distM =
          curMode === 'freeworld'
            ? Math.round(S.pos.length())
            : curMode === 'circuit'
            ? Math.round(S.circuitTotalDistance || 0)
            : Math.max(0, Math.round(S.pos.z));

        const cdText =
          S.countdownTimer > 0
            ? String(Math.ceil(S.countdownTimer))
            : S.countdownTimer > -0.55 &&
              (curMode === 'race' || curMode === 'endless' || curMode === 'circuit')
            ? 'GO!'
            : null;

        const isOncomingNow =
          (curMode === 'race' || curMode === 'endless') &&
          S.pos.x < -8.5 &&
          S.vel.length() > 20;

        const curStage = latestPropsRef.current.selectedStage || 1;
        const stSpec = getStageSpec(curStage);
        const distProg = Math.min(1, Math.max(0, (S.pos.z - 220) / 2800));
        const flowPct = Math.min(
          100,
          Math.round(
            ((curStage - 1) * 18 + 20 + distProg * 28)
          )
        );

        latestPropsRef.current.onHudUpdate({
          speedKmh: Math.round(S.vel.length() * 3.6),
          speedMode: latestPropsRef.current.speedMode || 2,
          isReversing: isReversingNow,
          isParked: isParkedNow,
          driftScore: Math.round(S.driftScore),
          driftCombo: S.driftCombo,
          isDrifting,
          isAirborne: !S.isGrounded && S.pos.y > 1.2,
          isOncomingLane: isOncomingNow,
          countdownText: cdText,
          sessionCoins: S.roadCoins + S.driftBonusCoins,
          roadCoins: S.roadCoins,
          driftBonusCoins: S.driftBonusCoins,
          usdCollected: S.usdCollected,
          eurCollected: S.eurCollected,
          btcCollected: S.btcCollected,
          distanceMeters: distM,
          raceProgressPct: Math.min(
            100,
            Math.max(0, Math.round((S.pos.z / RACE_FINISH_DISTANCE) * 100))
          ),
          position:
            curMode === 'race'
              ? computePlayerPosition()
              : curMode === 'circuit'
              ? computeCircuitPosition()
              : 1,
          totalRacers:
            curMode === 'race'
              ? stSpec.rivalCount + 1
              : curMode === 'circuit'
              ? 8
              : 1,
          lapCurrent: curMode === 'circuit' ? S.lapCount : undefined,
          lapTotal: curMode === 'circuit' ? 2 : undefined,
          nitroPct: Math.round((S.nitroFuel / spec.nitroCapacity) * 100),
          nitroActive: S.nitroActive || S.speedPadTimer > 0,
          empPct: Math.round(S.empCharge),
          hullHp: S.hullHp,
          maxHullHp: spec.maxHull,
          shieldTimer: S.shieldTimer,
          magnetBoostTimer: S.magnetBoostTimer,
          jumpsCount: S.jumpsCount,
          nearMissCount: S.nearMissCount,
          stageLevel: curStage,
          difficultyFlowPct: flowPct,
          magnetRadiusMeters:
            S.magnetBoostTimer > 0 ? 30 : Math.round(spec.coinMagnetRadius),
          eventBanner: S.eventBanner,
          radarPoints,
        });
      }
    }

    /* ================= MAIN ANIMATION LOOP ================= */
    const FIXED = 1 / 60;
    let acc = 0;
    let last = performance.now();
    let rafId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = glRenderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        rafId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          rafId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          rafId = window.setTimeout(cb, 80);
        }
      };
      rafId = window.setTimeout(poll, 5);
    }

    let engineAudioTimerId = 0;

    function loop(now: number) {
      if (disposed) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      acc += dt;
      while (acc >= FIXED) {
        stepPhysics(FIXED);
        acc -= FIXED;
      }
      updateVisualsAndCamera(dt);
      glRenderer.render(scene, camera);
      if (!firstFrameSignaled) {
        firstFrameSignaled = true;
        latestPropsRef.current.onReady?.();
        if (mode !== 'garage') {
          engineAudioTimerId = window.setTimeout(() => {
            if (!disposed) sound.startEngineLoop();
          }, 90);
        }
      }
      if (isSoftwareGl) {
        afterDraw(() => loop(performance.now()));
      } else {
        rafId = requestAnimationFrame(loop);
      }
    }

    let firstFrameSignaled = false;
    rafId = requestAnimationFrame(loop);

    const onResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / Math.max(1, mount.clientHeight);
      camera.updateProjectionMatrix();
      glRenderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
      clearTimeout(engineAudioTimerId);
      rebuildPlayerCarRef.current = null;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      sound.stopEngineLoop();

      // Cleanly dispose GPU shadow maps & non-shared materials/geometries so WebGL never leaks or freezes!
      sun.shadow.map?.dispose();
      particleMat?.dispose();
      tireMarkBaseMat?.dispose();
      particleInst?.dispose();
      tireMarkInst?.dispose();
      playerCar.dispose();
      for (const ai of aiVehicles) {
        ai.car3d.dispose();
      }
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !mesh.geometry.userData?.shared) {
          mesh.geometry.dispose();
        }
      });
    };
  }, [mode, sessionId, biome, selectedStage, weatherRain, resumeCheckpoint]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full overflow-hidden z-0"
    />
  );
};
