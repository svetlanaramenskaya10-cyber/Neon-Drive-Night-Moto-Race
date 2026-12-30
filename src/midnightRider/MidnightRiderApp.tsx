/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { getPerfProfile, syncPerfProfileFromGl } from '../game/perfProfile';
import {
  Award,
  Briefcase,
  Camera,
  Car,
  CarTaxiFront,
  Check,
  ChevronsLeft,
  ChevronsRight,
  CloudRain,
  Disc,
  Eye,
  EyeOff,
  Flame,
  FolderOpen,
  Fuel,
  Gauge,
  Lock,
  Menu,
  Music,
  Paintbrush,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  SkipForward,
  Sun,
  Trophy,
  Truck,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Home,
  Map as MapIcon,
} from 'lucide-react';
import { CyberAudioEngine, RADIO_TRACKS } from './audio/synthEngine';
import { GpsLiveState, GpsNavigator, GpsRadarPoi } from './components/GpsNavigator';
import { VirtualJoystick, type JoystickState } from './components/VirtualJoystick';
const CityMapModal = React.lazy(() =>
  import('./components/CityMapModal').then((m) => ({ default: m.CityMapModal }))
);
const IntercomModal = React.lazy(() =>
  import('./components/IntercomModal').then((m) => ({ default: m.IntercomModal }))
);
const WardrobeModal = React.lazy(() =>
  import('./components/WardrobeModal').then((m) => ({ default: m.WardrobeModal }))
);
const SmartHomeModal = React.lazy(() =>
  import('./components/SmartHomeModal').then((m) => ({ default: m.SmartHomeModal }))
);
import {
  findNearestGasStationAnchor,
  getAutoMarketAnchor,
  getCountryDachaAnchor,
  getDachaEntranceAnchor,
  getNearbyRadarVenuePois,
  getNearbyServiceBayTargets,
  getPlayerGaragesAnchor,
  getPlayerHomeAnchor,
  InteractiveVenueKind,
  queryCityVenueZone,
  queryResidentialPorchElevation,
  RadarVenuePoi,
  resolveCityVenueCollisions,
  ServiceBayTarget,
  SHOWROOM_VEHICLE_CATALOG,
  ShowroomCarCatalogItem,
} from './game/cityBuildings';
import {
  AutoBusinessState,
  ConsignmentStrategyId,
  CrewJobType,
  GarageLocationId,
  OwnedCarRecord,
  PERSONAL_MOBILITY_ORDER,
  PERSONAL_MOBILITY_SPECS,
  PersonalMobilityId,
  computeRandomConsignmentResolveTs,
  createShowroomCarRecord,
  evaluateCarMarketValuation,
  generateAutoMarketLots,
  getConsignmentOfferParameters,
  sanitizeAutoBusinessState,
} from './game/autoBusiness';
import { createCar3D, Car3DInstance } from './game/neonDrift/car3d';
import {
  attachCarConditionOverlay,
  CarConditionVisualHandle,
} from './game/car3dCondition';
import {
  createPersonalMobilityRig,
  PersonalMobilityRig,
} from './game/personalMobility3d';
import type { AutoNpcSpec, AutoWorldInteractTarget } from './game/garageWorldSync';
const AutoNpcDialogueModal = React.lazy(() =>
  import('./components/AutoNpcDialogueModal').then((m) => ({ default: m.AutoNpcDialogueModal }))
);
const GarageFleetModal = React.lazy(() =>
  import('./components/GarageFleetModal').then((m) => ({ default: m.GarageFleetModal }))
);
const PcAutoBrowserModal = React.lazy(() =>
  import('./components/PcAutoBrowserModal').then((m) => ({ default: m.PcAutoBrowserModal }))
);
import type { TowTruckRig } from './game/towTruck3d';
import {
  BIKE_FUEL_MAX_LITERS,
  BIKE_LOW_FUEL_THRESHOLD_LITERS,
  CANISTER_DELIVERY_COST_USD,
  CANISTER_REFILL_LITERS,
  computeFrameFuelBurnLiters,
  estimateRemainingRangeKm,
  formatUsd,
  getGasStationPricePerLiter,
  MARSHRUTKA_FUEL_MAX_LITERS,
  MARSHRUTKA_LOW_FUEL_THRESHOLD_LITERS,
  TAXI_FUEL_MAX_LITERS,
  TAXI_LOW_FUEL_THRESHOLD_LITERS,
  TOW_TRUCK_COST_USD,
  TOW_TRUCK_RESERVE_LITERS,
} from './game/economy';
import { buildCyberCockpitRig, CockpitRig } from './game/cockpit';
import type {
  CockpitVehicleKind,
  VehicleCockpitManager,
} from './game/vehicleCockpits';
import {
  createEntityFactory,
  EntityFactory,
  FULL_NEON_DRIFT_TRAFFIC_ROSTER,
  RIGHT_SIDE_LANES,
} from './game/entities';
import { buildNightCityEnvironment, EnvironmentRig } from './game/environment';
import { buildDetailedSuperbike3D, SuperbikeRig } from './game/moto3d';
import type { PlayerCharacterRig } from './game/playerCharacter3d';
import type { WearableBagRig } from './game/wearables3d';
const HandsAndCharacterLabModal = React.lazy(() =>
  import('./components/HandsAndCharacterLabModal').then((m) => ({
    default: m.HandsAndCharacterLabModal,
  }))
);
import {
  LabVehicleId,
  loadAppliedLabStore,
  RigLabStore,
  saveAppliedLabStore,
} from './game/lab/labTypesAndDefaults';
import type {
  ApartmentSeatId,
  InteriorAudioCallbacks,
  PlayerApartmentRig,
  SmartHomeState,
  SmartHomeToggleKey,
} from './game/playerApartment3d';
import {
  CITY_BLOCK_PITCH,
  computeDynamicGpsGuidance,
  computeDynamicGpsGuidanceToWorld,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  getDistrictName,
  getIntersectionLightState,
  hasTramLine,
  NS_AVENUE_NAMES,
  pickNextGpsTarget,
  queryCitySurface,
  TurnDirection,
} from './game/roadCurve';
import { querySkateParkSurface } from './game/streetProps';
import { getRouteTerminalBounds, getTransitRouteById } from './game/transitRoutes';
import {
  BIKE_ORDER,
  BIKE_SPECS,
  BikeId,
  BikePaintConfig,
  BikeUpgradeLevels,
  BODY_COLORS,
  BonusOrb,
  CameraMode,
  computeEffectiveBikePerformance,
  DashboardStyle,
  GameScreenMode,
  LeaderboardEntry,
  MAX_UPGRADE_LEVEL,
  MirrorVehicleBlip,
  NEON_COLORS,
  PLAYER_BAGS,
  PLAYER_HATS,
  PLAYER_PERFUMES,
  PlayerAppearanceConfig,
  PlayerBagId,
  PlayerBeltId,
  PlayerChainId,
  PlayerGlassesId,
  PlayerHatId,
  PlayerPantsId,
  PlayerPerfumeId,
  PlayerShirtId,
  PlayerShoesId,
  PlayerWatchId,
  PopupEvent,
  RideSpeedMode,
  sanitizePlayerAppearance,
  TIRE_COMPOUND_ORDER,
  TIRE_COMPOUNDS,
  TireCompoundId,
  TrafficVehicle,
  TransmissionMode,
  UPGRADE_NODE_ORDER,
  UPGRADE_NODE_SPECS,
  UpgradeNodeId,
  WeatherPreset,
} from './game/types';
import { saveManager, SaveProfileV2 } from './save/saveManager';
import { CyberLoadingOverlay } from './components/CyberLoadingOverlay';
import { stagedLoader } from './game/loading/stagedLoader';
import { preloadFerrariGlb, warmUpDracoGlbCache } from './game/neonDrift/ferrariGlbLoader';
import { CloudSyncStatusBadge } from '../components/CloudSyncStatusBadge';
import { SaveToastNotification, formatSaveReasonLabel } from './components/SaveToastNotification';
const NightMotoSavesModal = React.lazy(() =>
  import('./components/NightMotoSavesModal').then((m) => ({ default: m.NightMotoSavesModal }))
);

const PLAYER_HOME_ANCHOR = getPlayerHomeAnchor();
const PLAYER_GARAGES_ANCHOR = getPlayerGaragesAnchor();
const COUNTRY_DACHA_ANCHOR = getCountryDachaAnchor();
const DACHA_ENTRANCE_ANCHOR = getDachaEntranceAnchor();
const AUTO_MARKET_ANCHOR = getAutoMarketAnchor();
import { portalBridge } from '../save/portal-bridge';
import { MissionGaragePanel } from './components/MissionGaragePanel';
import { MissionHudTracker } from './components/MissionHudTracker';
import {
  abandonMissionState,
  acceptMissionState,
  advanceMissionProgress,
  getActiveMissionStepInfo,
  getActiveMissionTargetCoord,
  MissionProgressEvent,
  MissionState,
  sanitizeMissionState,
} from './game/missions';
import { PizzaHudTracker } from './components/PizzaHudTracker';
const PizzaDispatchModal = React.lazy(() =>
  import('./components/PizzaDispatchModal').then((m) => ({ default: m.PizzaDispatchModal }))
);
const PizzaDeliveryResultModal = React.lazy(() =>
  import('./components/PizzaDeliveryResultModal').then((m) => ({
    default: m.PizzaDeliveryResultModal,
  }))
);
import {
  applyPizzaCargoImpact,
  completePizzaDelivery,
  generatePizzaOrderOffers,
  getActivePizzaTargetWorld,
  getDeliveryPointById,
  getNearestPizzeriaFromWorld,
  getPizzeriaById,
  getWaiterHandoffLine,
  markPizzaPickedUp,
  PIZZA_DROPOFF_RADIUS_METERS,
  PIZZA_PICKUP_RADIUS_METERS,
  PIZZERIA_LOCATIONS,
  PizzaDeliveryResultSummary,
  PizzaOrderOffer,
  PizzaProfessionState,
  PizzeriaLocation,
  recordPizzaNearMiss,
  sanitizePizzaProfessionState,
  startPizzaOrder,
  tickActivePizzaOrder,
} from './game/pizzaDelivery';
import { cloudSaveAdapter } from '../save/cloudSaveAdapter';
const ProfessionsHubModal = React.lazy(() =>
  import('./components/ProfessionsHubModal').then((m) => ({ default: m.ProfessionsHubModal }))
);
const TaxiDispatchModal = React.lazy(() =>
  import('./components/TaxiDispatchModal').then((m) => ({ default: m.TaxiDispatchModal }))
);
import { TaxiHudOverlay } from './components/TaxiHudOverlay';
const TaxiResultModal = React.lazy(() =>
  import('./components/TaxiResultModal').then((m) => ({ default: m.TaxiResultModal }))
);
const TransitResultModal = React.lazy(() =>
  import('./components/TransitRouteModal').then((m) => ({ default: m.TransitResultModal }))
);
const TransitRouteModal = React.lazy(() =>
  import('./components/TransitRouteModal').then((m) => ({ default: m.TransitRouteModal }))
);
import { TransitHudOverlay } from './components/TransitHudOverlay';
import { UniversalMissionTracker } from './components/UniversalMissionTracker';
import {
  UniversalMissionResultModal,
  UniversalMissionResultSummary,
} from './components/UniversalMissionResultModal';
import type {
  ActiveTaxiOrder,
  CompletedMissionHistoryItem,
  Job,
  Mission,
  ProfessionId,
  SaveData as CareerSaveData,
  TaxiOrderOffer,
  TaxiOrderResultSummary,
  TaxiTierId,
  TransitShiftResultSummary,
} from './game/professions/types';
import {
  computeProfessionLevelFromXp,
  getProfessionById,
  sanitizeCareerSaveData,
  VEHICLE_CATALOG,
} from './game/professions/registry';
import {
  buildJobFromMission,
  cancelMissionInCareer,
  createMissionFromJob,
  migratePizzaAndMissionsToCareer,
  PROFESSION_TEMPLATE_CONFIGS,
  recordCompletedMissionInCareer,
  recordFailedMissionInCareer,
  replayJobFromHistoryItem,
  syncPizzaOrderToMission,
  tickUniversalMission,
  upgradeProfessionSkill,
} from './game/professions/jobEngine';
import {
  computeTransitShiftResult,
  createActiveTransitShift,
  createMissionFromTransitShift,
  findNearestCityStop,
  getSpawnPoseForTransitShift,
  NearestStopAnchor,
  STOP_TRIGGER_RADIUS_METERS,
  updateActiveTransitShift,
} from './game/professions/transitEngine';
import {
  createPlayerMarshrutkaRig,
  createTransitStopBeaconRig,
  createWayfinderArrowRig,
  PlayerMarshrutkaRig,
  TransitStopBeaconRig,
  WayfinderArrowRig,
} from './game/professions/transitVehicle3d';
import {
  computeTaxiOrderResult,
  createActiveTaxiOrder,
  findNearestTaxiDispatchAnchor,
  generateTaxiOrderOffers,
  NearestTaxiStandAnchor,
  TAXI_TIER_META,
  tickActiveTaxiOrder,
} from './game/professions/taxiEngine';
import {
  createPlayerTaxiRig,
  createTaxiBeaconRig,
  PlayerTaxiRig,
  TaxiBeaconRig,
} from './game/professions/taxiVehicle3d';
import {
  createRouteObstacleRig,
  RouteObstacleRig,
} from './game/professions/routeObstacles';
const MidnightGPModal = React.lazy(() =>
  import('./components/MidnightGPModal').then((m) => ({ default: m.MidnightGPModal }))
);
import { RaceHudOverlay } from './components/RaceHudOverlay';
const RaceResultModal = React.lazy(() =>
  import('./components/RaceResultModal').then((m) => ({ default: m.RaceResultModal }))
);
import {
  buildRaceTrack,
  BuiltRaceTrack,
  createDefaultNightMotoRaceProgress,
  getRaceDifficultyProfile,
  NightMotoRaceProgress,
  RACE_PADDOCK_ANCHOR,
  RaceDifficulty,
  RaceStageId,
  sanitizeNightMotoRaceProgress,
} from './game/race/nightMotoRaceTracks';
import {
  ActiveMotoRaceState,
  computeRaceResultSummary,
  createInitialRaceSession,
  isTrafficSlotActiveInRace,
  RaceResultSummary,
  stepRaceSimulation,
} from './game/race/nightMotoRaceEngine';
import {
  ActiveRaceSceneRig,
  createActiveRaceSceneRig,
  createPermanentPaddockRig,
  PermanentPaddockRig,
} from './game/race/nightMotoRace3d';


const CAMERA_LABELS: Record<CameraMode, string> = {
  [CameraMode.Cockpit]: 'Руль (1-е лицо)',
  [CameraMode.Visor]: 'Визор',
  [CameraMode.Chase]: '3-е лицо',
};

const DASHBOARD_LABELS: Record<DashboardStyle, string> = {
  midnight_shield: 'Щиток Midnight',
  moto_neon: 'Тахометр Neon',
};

const RIDE_MODE_PRESETS: Array<{
  mode: RideSpeedMode;
  shortLabel: string;
  popupTitle: string;
  popupSubtitle: string;
}> = [
  {
    mode: 1,
    shortLabel: '1 Лёгкий',
    popupTitle: 'РЕЖИМ 1: ЛЁГКИЙ (50 КМ/Ч)',
    popupSubtitle: 'СПОКОЙНЫЙ КРУИЗ · [W] ДО 75 КМ/Ч',
  },
  {
    mode: 2,
    shortLabel: '2 Средний',
    popupTitle: 'РЕЖИМ 2: СРЕДНИЙ (100 КМ/Ч)',
    popupSubtitle: 'ГОРОДСКОЙ ПОТОК · [W] ДО 135 КМ/Ч',
  },
  {
    mode: 3,
    shortLabel: '3 Быстрый',
    popupTitle: 'РЕЖИМ 3: БЫСТРЫЙ (175 КМ/Ч)',
    popupSubtitle: 'СКОРОСТНОЙ ПРОХВАТ · [W] ДО 245 КМ/Ч',
  },
  {
    mode: 4,
    shortLabel: '4 Нитро',
    popupTitle: 'РЕЖИМ 4: НИТРО (ДО 295 КМ/Ч)!',
    popupSubtitle: 'ПОСТОЯННЫЙ ФОРСАЖ N2O · МАКС. СКОРОСТЬ',
  },
];

const WEATHER_ORDER: WeatherPreset[] = ['clear', 'wet', 'rain', 'sunset'];

const WEATHER_LABELS: Record<WeatherPreset, string> = {
  clear: 'Ясная ночь',
  wet: 'Мокрый асфальт',
  rain: 'Ночной дождь',
  sunset: 'Закат',
};

// Authentic 6-speed superbike manual gear ceilings (km/h) matching 50..295 km/h calibration
const GEAR_MAX_SPEEDS = [54, 98, 144, 190, 240, 298];

function VisorRainOverlay({ speedKmh }: { speedKmh: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const speedRef = useRef(speedKmh);
  speedRef.current = speedKmh;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drops = Array.from({ length: 44 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 1.6 + (i % 4) * 0.75,
      vy: 0.04 + (i % 5) * 0.015,
    }));

    const syncSize = () => {
      canvas.width = Math.max(1, Math.floor(window.innerWidth * 0.75));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * 0.75));
    };
    syncSize();
    window.addEventListener('resize', syncSize);

    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const spd = Math.max(0, speedRef.current);
      const windPush = Math.min(1.6, spd / 140);

      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        const dxCenter = d.x - 0.5;
        const dyCenter = d.y - 0.44;
        // Wind blows visor droplets outward from center at speed; gravity drips down at standstill
        d.x += dxCenter * windPush * 0.55 * dt;
        d.y += (d.vy * (1 - windPush * 0.35) + dyCenter * windPush * 0.42) * dt;

        if (d.x < -0.04 || d.x > 1.04 || d.y < -0.04 || d.y > 1.04) {
          d.x = 0.08 + Math.random() * 0.84;
          d.y = 0.08 + Math.random() * 0.82;
        }

        const px = d.x * w;
        const py = d.y * h;
        const streakLen = d.r * (1.3 + windPush * 3.8);
        const angle =
          windPush > 0.25 ? Math.atan2(dyCenter + 0.18, dxCenter) : Math.PI * 0.5;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);

        const grad = ctx.createLinearGradient(-streakLen, 0, d.r, 0);
        grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
        grad.addColorStop(0.65, 'rgba(224, 242, 254, 0.22)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.48)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = d.r * 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-streakLen, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        ctx.fillStyle = 'rgba(240, 249, 255, 0.42)';
        ctx.beginPath();
        ctx.arc(0, 0, d.r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 w-full h-full z-10 opacity-85"
    />
  );
}


function StatSegmentedBar({
  label,
  value,
  accentHex,
}: {
  label: string;
  value: number;
  accentHex: string;
}) {
  const filled = Math.round(value);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono-num font-bold text-white">{value.toFixed(1)} / 10</span>
      </div>
      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: 10 }).map((_, idx) => (
          <div
            key={idx}
            className="h-1.5 rounded-[2px] transition-colors"
            style={{
              backgroundColor: idx < filled ? accentHex : 'rgba(255,255,255,0.10)',
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function App({
  onBackToNeonDrift,
  onBackToLauncher,
}: {
  onBackToNeonDrift?: () => void;
  onBackToLauncher?: () => void;
} = {}) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const initialSave = useRef(saveManager.load());

  // Screen & Garage Customization States
  const [screenMode, setScreenMode] = useState<GameScreenMode>('highway');
  const [highwayBootReady, setHighwayBootReady] = useState<boolean>(false);
  const [bikeId, setBikeId] = useState<BikeId>(initialSave.current.selectedBike);
  const [previewBikeId, setPreviewBikeId] = useState<BikeId>(initialSave.current.selectedBike);
  const [bikePaints, setBikePaints] = useState<Record<BikeId, BikePaintConfig>>(
    initialSave.current.bikePaints
  );
  const [bestDistance, setBestDistance] = useState<number>(initialSave.current.bestDistance);
  const [careerNearMisses, setCareerNearMisses] = useState<number>(
    initialSave.current.totalNearMisses
  );

  // Persistent СТО Tire Compounds, Technical Upgrades & Tuning Credits
  const [tuningCredits, setTuningCredits] = useState<number>(initialSave.current.tuningCredits);
  const [ownedTires, setOwnedTires] = useState<TireCompoundId[]>(initialSave.current.ownedTires);
  const [equippedTire, setEquippedTire] = useState<TireCompoundId>(
    initialSave.current.equippedTire
  );
  const [upgradeLevels, setUpgradeLevels] = useState<BikeUpgradeLevels>(
    initialSave.current.upgradeLevels
  );
  const [ownedShowroomCars, setOwnedShowroomCars] = useState<number[]>(
    initialSave.current.ownedShowroomCars
  );
  const [stoSession, setStoSession] = useState<{
    chainName: string;
    zoneKey: string;
    exitX: number;
    exitZ: number;
    exitYaw: number;
  } | null>(null);
  const [stoTab, setStoTab] = useState<'tires' | 'upgrades'>('tires');
  const [dealershipSession, setDealershipSession] = useState<{
    chainName: string;
    zoneKey: string;
    rosterIndices: number[];
    selectedCarIndex: number;
    exitX: number;
    exitZ: number;
    exitYaw: number;
  } | null>(null);

  // Open City & Settings States
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    initialSave.current.settings.soundEnabled
  );
  const [musicEnabled, setMusicEnabled] = useState<boolean>(
    initialSave.current.settings.musicEnabled
  );
  const [radioTrackIdx, setRadioTrackIdx] = useState<number>(0);
  const [rideMode, setRideMode] = useState<RideSpeedMode>(1);
  const [zenMode, setZenMode] = useState(false);
  const [isHudMenuOpen, setIsHudMenuOpen] = useState(false);
  const [showMobileControls, setShowMobileControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const touch = navigator.maxTouchPoints > 0;
    return coarse || touch || window.innerWidth < 768 || window.innerHeight <= 520;
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touch = navigator.maxTouchPoints > 0;
      setShowMobileControls(
        coarse || touch || window.innerWidth < 768 || window.innerHeight <= 520
      );
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);
  const [towCutsceneUi, setTowCutsceneUi] = useState<{
    phase: 'approaching' | 'loading' | 'towing' | 'unloading';
    chainName: string;
  } | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>(
    initialSave.current.settings.cameraMode
  );
  const [dashboardStyle, setDashboardStyle] = useState<DashboardStyle>(
    initialSave.current.settings.dashboardStyle
  );
  const [weatherPreset, setWeatherPreset] = useState<WeatherPreset>(
    initialSave.current.settings.weatherPreset
  );
  const [transmissionMode, setTransmissionMode] = useState<TransmissionMode>(
    initialSave.current.settings.transmissionMode
  );
  const [manualGear, setManualGear] = useState<number>(1);
  const [highBeam, setHighBeam] = useState<boolean>(false);
  const [revLimiterUi, setRevLimiterUi] = useState<boolean>(false);
  const [isWheelieUi, setIsWheelieUi] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState(false);
  const [savesModalOpen, setSavesModalOpen] = useState(false);
  const [savesModalTab, setSavesModalTab] = useState<'slots' | 'json' | 'reset'>('slots');
  const [rigLabOpen, setRigLabOpen] = useState(false);
  const rigLabOpenRef = useRef(false);
  rigLabOpenRef.current = rigLabOpen;
  const [rigLabStore, setRigLabStore] = useState<RigLabStore>(() => loadAppliedLabStore());
  const rigLabStoreRef = useRef<RigLabStore>(rigLabStore);
  rigLabStoreRef.current = rigLabStore;
  const [hasSavedProgress, setHasSavedProgress] = useState<boolean>(() => saveManager.hasSavedGame());
  const [lastSaveMeta, setLastSaveMeta] = useState<{ updatedAt: number; reason: string }>(() => ({
    updatedAt: initialSave.current.savedAt,
    reason: initialSave.current.lastSaveReason || 'initial_profile',
  }));
  const [garageRosterTab, setGarageRosterTab] = useState<'bikes' | 'contracts'>('bikes');
  const [missionState, setMissionState] = useState<MissionState>(() =>
    sanitizeMissionState(initialSave.current.missionState)
  );
  const [pizzaState, setPizzaState] = useState<PizzaProfessionState>(() =>
    sanitizePizzaProfessionState(initialSave.current.pizzaState)
  );
  const [pizzaDispatchSession, setPizzaDispatchSession] = useState<{
    pizzeria: PizzeriaLocation | null;
    offers: PizzaOrderOffer[];
  } | null>(null);
  const [pizzaResultSummary, setPizzaResultSummary] = useState<PizzaDeliveryResultSummary | null>(
    null
  );
  const [pizzaInteractPrompt, setPizzaInteractPrompt] = useState<{
    mode: 'pickup' | 'dropoff';
    ready: boolean;
    label: string;
    subLabel: string;
    accentHex: string;
  } | null>(null);
  const [pizzaSpeechData, setPizzaSpeechData] = useState<{
    speakerName: string;
    subtitle: string;
    line: string;
    accentHex: string;
    mode: 'waiter' | 'resident';
  } | null>(null);
  const [careerState, setCareerState] = useState<CareerSaveData>(() =>
    migratePizzaAndMissionsToCareer(
      initialSave.current.careerState,
      sanitizePizzaProfessionState(initialSave.current.pizzaState),
      sanitizeMissionState(initialSave.current.missionState),
      cloudSaveAdapter.getSession()
    )
  );
  const [isProfessionsHubOpen, setIsProfessionsHubOpen] = useState(false);
  const [hubInitialProfId, setHubInitialProfId] = useState<ProfessionId | undefined>(undefined);
  const [transitRouteModalAnchor, setTransitRouteModalAnchor] =
    useState<NearestStopAnchor | null>(null);
  const [transitResultSummary, setTransitResultSummary] =
    useState<TransitShiftResultSummary | null>(null);
  const [taxiDispatchAnchor, setTaxiDispatchAnchor] =
    useState<NearestTaxiStandAnchor | null>(null);
  const [taxiOfferSeed, setTaxiOfferSeed] = useState<number>(0);
  const [taxiInteractPrompt, setTaxiInteractPrompt] =
    useState<NearestTaxiStandAnchor | null>(null);
  const [taxiResultSummary, setTaxiResultSummary] =
    useState<TaxiOrderResultSummary | null>(null);
  const [universalMissionResult, setUniversalMissionResult] =
    useState<UniversalMissionResultSummary | null>(null);
  const [isMidnightGpOpen, setIsMidnightGpOpen] = useState(false);
  const [raceProgress, setRaceProgress] = useState<NightMotoRaceProgress>(() =>
    sanitizeNightMotoRaceProgress(
      initialSave.current.nightMotoRace ?? initialSave.current.careerState?.nightMotoRace
    )
  );
  const [activeRaceUi, setActiveRaceUi] = useState<ActiveMotoRaceState | null>(null);
  const [raceResultSummary, setRaceResultSummary] = useState<RaceResultSummary | null>(null);
  const [paddockInteractPrompt, setPaddockInteractPrompt] = useState<boolean>(false);
  const [playerVehicleMode, setPlayerVehicleMode] = useState<
    'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId | 'on_foot'
  >(() =>
    initialSave.current.careerState?.activeTaxiOrder
      ? 'taxi'
      : initialSave.current.careerState?.activeTransitShift
        ? 'marshrutka'
        : 'bike'
  );
  const [parkedVehicleKind, setParkedVehicleKind] = useState<
    'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId | null
  >(null);
  const [nearParkedVehiclePrompt, setNearParkedVehiclePrompt] = useState<{
    kind: 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId;
    distanceM: number;
  } | null>(null);
  const [autoBusiness, setAutoBusiness] = useState<AutoBusinessState>(() =>
    sanitizeAutoBusinessState(
      initialSave.current.autoBusiness,
      initialSave.current.ownedShowroomCars,
      initialSave.current.careerState,
      SHOWROOM_VEHICLE_CATALOG
    )
  );
  const [activeOwnedCarId, setActiveOwnedCarId] = useState<string | null>(
    () => initialSave.current.autoBusiness?.activePlayerCarId ?? null
  );
  const [autoNpcDialogue, setAutoNpcDialogue] = useState<{
    npcSpec: AutoNpcSpec;
    npcActivity: string;
    lotId?: string | null;
    carId?: string | null;
  } | null>(null);
  const [garageFleetModal, setGarageFleetModal] = useState<{
    initialTab: 'city_garage' | 'dacha_garage' | 'moto_mobility' | 'market';
    initialCarId?: string | null;
  } | null>(null);
  const [isPcBrowserOpen, setIsPcBrowserOpen] = useState(false);
  const [worldInteractPrompt, setWorldInteractPrompt] =
    useState<AutoWorldInteractTarget | null>(null);
  const [skateTrickHud, setSkateTrickHud] = useState<{
    trickName: string;
    comboScore: number;
    totalScore: number;
    isGrinding: boolean;
  } | null>(null);
  const [isSprintingOnFoot, setIsSprintingOnFoot] = useState(false);
  const [isCrouchingOnFoot, setIsCrouchingOnFoot] = useState(false);
  const [isMouseLookLocked, setIsMouseLookLocked] = useState(false);
  const [playerLocation, setPlayerLocation] = useState<'street' | 'interior'>('street');
  const [interiorKind, setInteriorKind] = useState<'apartment' | 'dacha'>('apartment');
  const [isIntercomOpen, setIsIntercomOpen] = useState(false);
  const [isCityMapOpen, setIsCityMapOpen] = useState(false);
  const [isWardrobeOpen, setIsWardrobeOpen] = useState(false);
  const [isSmartHomeOpen, setIsSmartHomeOpen] = useState(false);
  const [playerAppearance, setPlayerAppearance] = useState<PlayerAppearanceConfig>(() =>
    sanitizePlayerAppearance(initialSave.current.playerAppearance)
  );
  const [droppedBagUi, setDroppedBagUi] = useState<{
    active: boolean;
    bagName: string;
    nearby: boolean;
    distanceM: number;
    sameLocation: boolean;
  } | null>(null);
  const [smartHomeState, setSmartHomeState] = useState<SmartHomeState>({
    daylightOn: true,
    neonGarlandOn: true,
    curtainsOpen: true,
    acOn: true,
    tvChannel: 1,
    recliner1Open: false,
    recliner2Open: false,
    plasmaMode: 0,
    bedBlanketOn: false,
  });
  const [nearHomePorchPrompt, setNearHomePorchPrompt] = useState(false);
  const [interiorPrompt, setInteriorPrompt] = useState<string | null>(null);
  const [elevatorUiState, setElevatorUiState] = useState<{
    currentFloor: number;
    targetFloor: number;
    isMoving: boolean;
    playerInsideCab: boolean;
  } | null>(null);
  const [customGpsTarget, setCustomGpsTarget] = useState<{
    worldX: number;
    worldZ: number;
    label: string;
  } | null>(null);
  const [navGuideHud, setNavGuideHud] = useState<{
    label: string;
    distanceMeters: number;
    relativeBearingDeg: number;
    turnDir: TurnDirection;
    metersToTurn: number;
    nextStreetName: string;
    accentHex: string;
    isCustom: boolean;
  } | null>(null);
  const [fuelLitersUi, setFuelLitersUi] = useState<number>(() =>
    initialSave.current.careerState?.activeTaxiOrder
      ? (initialSave.current.taxiFuelLiters ?? TAXI_FUEL_MAX_LITERS)
      : initialSave.current.careerState?.activeTransitShift
        ? initialSave.current.marshrutkaFuelLiters
        : initialSave.current.bikeFuelLiters
  );
  const [fuelMaxUi, setFuelMaxUi] = useState<number>(() =>
    initialSave.current.careerState?.activeTaxiOrder
      ? TAXI_FUEL_MAX_LITERS
      : initialSave.current.careerState?.activeTransitShift
        ? MARSHRUTKA_FUEL_MAX_LITERS
        : BIKE_FUEL_MAX_LITERS
  );
  const [isFuelEmptyUi, setIsFuelEmptyUi] = useState<boolean>(() => {
    const startL = initialSave.current.careerState?.activeTaxiOrder
      ? (initialSave.current.taxiFuelLiters ?? TAXI_FUEL_MAX_LITERS)
      : initialSave.current.careerState?.activeTransitShift
        ? initialSave.current.marshrutkaFuelLiters
        : initialSave.current.bikeFuelLiters;
    return startL <= 0.01;
  });
  const [gasStationPumpInfo, setGasStationPumpInfo] = useState<{
    chainName: string;
    zoneKey: string;
    pricePerLiter: number;
    neededLiters: number;
    fullCostUsd: number;
    tenLitersCostUsd: number;
    ready: boolean;
  } | null>(null);
  const [stopInteractPrompt, setStopInteractPrompt] = useState<NearestStopAnchor | null>(null);
  const [hudPos, setHudPos] = useState<{ x: number; z: number }>({ x: 5.5, z: -48 });

  // Live Telemetry States (throttled at 20Hz)
  const [score, setScore] = useState(0);
  const [distance, setDistance] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [nitro, setNitro] = useState(95);
  const [hp, setHp] = useState(100);
  const [combo, setCombo] = useState(1.0);
  const [comboPct, setComboPct] = useState(0);
  const [isOncomingLane, setIsOncomingLane] = useState(false);

  // 2D Open-City GPS Navigator HUD Readout States
  const [districtName, setDistrictName] = useState<string>(() => getDistrictName(5.5, -48));
  const [currentStreet, setCurrentStreet] = useState<string>(NS_AVENUE_NAMES[0]);
  const [nextTurnDir, setNextTurnDir] = useState<TurnDirection>(1);
  const [nextTurnMeters, setNextTurnMeters] = useState<number>(CITY_BLOCK_PITCH * 2);
  const [nextStreetName, setNextStreetName] = useState<string>(NS_AVENUE_NAMES[2]);

  // Visual Flash & Toast States
  const [damageFlash, setDamageFlash] = useState(false);
  const [dodgeSwipe, setDodgeSwipe] = useState<'left' | 'right' | null>(null);
  const [popup, setPopup] = useState<PopupEvent | null>(null);
  const [venueHudStatus, setVenueHudStatus] = useState<{
    venueType: InteractiveVenueKind;
    chainName: string;
    mode: 'forecourt' | 'active' | 'cooldown';
    pct: number;
    cooldownSec: number;
  } | null>(null);

  // Run Summary Stats
  const [topSpeed, setTopSpeed] = useState(0);
  const [nearMissCount, setNearMissCount] = useState(0);
  const [maxCombo, setMaxCombo] = useState(1.0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(
    initialSave.current.leaderboard
  );

  // Mutable Engine Refs (Zero Stale Closures inside 60fps loop)
  const stateRefs = useRef({
    screenMode: 'highway' as GameScreenMode,
    isGameOver: false,
    isPaused: false,
    isStoOpen: false,
    isDealershipOpen: false,
    cameraMode: initialSave.current.settings.cameraMode,
    dashboardStyle: initialSave.current.settings.dashboardStyle,
    weatherPreset: initialSave.current.settings.weatherPreset,
    transmissionMode: initialSave.current.settings.transmissionMode,
    highBeam: false,
    bikeId: initialSave.current.selectedBike,
    previewBikeId: initialSave.current.selectedBike,
    bikePaints: initialSave.current.bikePaints,
    bestDistance: initialSave.current.bestDistance,
    equippedTire: initialSave.current.equippedTire,
    upgradeLevels: initialSave.current.upgradeLevels,
    ownedShowroomCars: initialSave.current.ownedShowroomCars,
    missionState: sanitizeMissionState(initialSave.current.missionState),
    pizzaState: sanitizePizzaProfessionState(initialSave.current.pizzaState),
    isPizzaDispatchOpen: false,
    isPizzaResultOpen: false,
    careerState: migratePizzaAndMissionsToCareer(
      initialSave.current.careerState,
      sanitizePizzaProfessionState(initialSave.current.pizzaState),
      sanitizeMissionState(initialSave.current.missionState),
      cloudSaveAdapter.getSession()
    ),
    isProfessionsHubOpen: false,
    isTransitModalOpen: false,
    isTransitResultOpen: false,
    isTaxiDispatchOpen: false,
    isTaxiResultOpen: false,
    isUniversalResultOpen: false,
    isMidnightGpOpen: false,
    isRaceResultOpen: false,
    raceProgress: sanitizeNightMotoRaceProgress(
      initialSave.current.nightMotoRace ?? initialSave.current.careerState?.nightMotoRace
    ),
    autoBusiness: sanitizeAutoBusinessState(
      initialSave.current.autoBusiness,
      initialSave.current.ownedShowroomCars,
      initialSave.current.careerState,
      SHOWROOM_VEHICLE_CATALOG
    ),
    activeOwnedCarId: (initialSave.current.autoBusiness?.activePlayerCarId ?? null) as string | null,
    isAutoNpcOpen: false,
    isGarageFleetOpen: false,
    isPcBrowserOpen: false,
    talkingNpcId: null as string | null,
    playerVehicleMode: (initialSave.current.careerState?.activeTaxiOrder
      ? 'taxi'
      : initialSave.current.careerState?.activeTransitShift
        ? 'marshrutka'
        : 'bike') as 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId | 'on_foot',
    lastDrivenVehicleMode: (initialSave.current.careerState?.activeTaxiOrder
      ? 'taxi'
      : initialSave.current.careerState?.activeTransitShift
        ? 'marshrutka'
        : 'bike') as 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId,
    playerLocation: 'street' as 'street' | 'interior',
    interiorKind: 'apartment' as 'apartment' | 'dacha',
    isIntercomOpen: false,
    isCityMapOpen: false,
    isWardrobeOpen: false,
    isSmartHomeOpen: false,
    seatedFurnitureId: null as ApartmentSeatId | null,
    playerAppearance: sanitizePlayerAppearance(initialSave.current.playerAppearance),
    customGpsTarget: null as { worldX: number; worldZ: number; label: string } | null,
    rideMode: 1 as RideSpeedMode,
    zenMode: false,
    isHudMenuOpen: false,
  });
  const lastSyncedMissionRef = useRef<MissionState>(stateRefs.current.missionState);
  const lastSyncedPizzaRef = useRef<PizzaProfessionState>(stateRefs.current.pizzaState);
  const lastSyncedCareerRef = useRef<CareerSaveData>(stateRefs.current.careerState);
  const lastHudPosRef = useRef<{ x: number; z: number }>({ x: 5.5, z: -48 });
  const lastPizzaOfferRef = useRef<PizzaOrderOffer | null>(null);
  const pizzaOfferSeedRef = useRef<number>(0);
  const pizzaBubbleElRef = useRef<HTMLDivElement | null>(null);
  const lastSpeechKeyRef = useRef<string>('');
  const lastInteractKeyRef = useRef<string>('');
  const lastStopPromptKeyRef = useRef<string>('');
  const lastTaxiPromptKeyRef = useRef<string>('');
  const lastPaddockPromptKeyRef = useRef<boolean>(false);
  const lastTaxiTierRef = useRef<TaxiTierId>(
    initialSave.current.careerState?.activeTaxiOrder?.tier ?? 'economy'
  );
  const lastFuelUiKeyRef = useRef<string>('');
  const lastGasPumpKeyRef = useRef<string>('');
  const lastParkedPromptKeyRef = useRef<string>('');
  const lastWorldPromptKeyRef = useRef<string>('');
  const lastSkateHudKeyRef = useRef<string>('');
  const lastNearHomeKeyRef = useRef<boolean>(false);
  const lastInteriorPromptKeyRef = useRef<string>('');
  const lastElevatorKeyRef = useRef<string>('');
  const lastDroppedBagKeyRef = useRef<string>('');
  const lastNavGuideKeyRef = useRef<string>('');
  const lastWornHeadwearRef = useRef<Exclude<PlayerHatId, 'none'>>(
    stateRefs.current.playerAppearance.hatId !== 'none'
      ? stateRefs.current.playerAppearance.hatId
      : 'moto_helmet'
  );

  const gpsLiveRef = useRef<GpsLiveState>({
    playerWorldX: 5.5,
    playerWorldZ: -48,
    playerHeadingYaw: 0,
    cornerWorldX: 0,
    cornerWorldZ: -CITY_BLOCK_PITCH * 2,
    waypointWorldX: CITY_BLOCK_PITCH * 2,
    waypointWorldZ: -CITY_BLOCK_PITCH * 2,
    elapsedSec: 0,
    traffic: [],
  });

  const simRef = useRef<{
    audio: CyberAudioEngine | null;
    cockpitRig: CockpitRig | null;
    vehicleCockpitManager: VehicleCockpitManager | null;
    superbikeRig: SuperbikeRig | null;
    playerMarshrutkaRig: PlayerMarshrutkaRig | null;
    ensurePlayerMarshrutkaRig: ((routeId: string) => PlayerMarshrutkaRig) | null;
    playerTaxiRig: PlayerTaxiRig | null;
    ensurePlayerTaxiRig: ((tier: TaxiTierId) => PlayerTaxiRig) | null;
    playerCarRoot: THREE.Group | null;
    playerCar3d: Car3DInstance | null;
    playerCarCond: CarConditionVisualHandle | null;
    playerCarKey: string;
    ensurePlayerCarRig: ((car: OwnedCarRecord) => Car3DInstance | null) | null;
    playerMobilityRigs: Partial<Record<PersonalMobilityId, PersonalMobilityRig>>;
    ensurePlayerMobilityRig: ((mId: PersonalMobilityId) => PersonalMobilityRig) | null;
    playerCharacterRig: PlayerCharacterRig | null;
    ensurePlayerCharacterRig: (() => PlayerCharacterRig | null) | null;
    droppedBagRig: WearableBagRig | null;
    ensureDroppedBagRig: (() => WearableBagRig | null) | null;
    playerApartmentRig: PlayerApartmentRig | null;
    ensurePlayerApartmentRig: (() => Promise<PlayerApartmentRig | null>) | null;
    playerDachaRig: PlayerApartmentRig | null;
    ensurePlayerDachaRig: (() => Promise<PlayerApartmentRig | null>) | null;
    transitBeaconRig: TransitStopBeaconRig | null;
    pizzaBeaconRig: TransitStopBeaconRig | null;
    taxiBeaconRig: TaxiBeaconRig | null;
    customBeaconRig: TransitStopBeaconRig | null;
    wayfinderArrowRig: WayfinderArrowRig | null;
    routeObstacleRig: RouteObstacleRig | null;
    towTruckRig: TowTruckRig | null;
    permanentPaddockRig: PermanentPaddockRig | null;
    activeRaceRig: ActiveRaceSceneRig | null;
    mountActiveRaceSceneRig: ((track: BuiltRaceTrack, initialState: ActiveMotoRaceState) => ActiveRaceSceneRig) | null;
    clearActiveRaceSceneRig: (() => void) | null;
    activeRaceTrack: BuiltRaceTrack | null;
    activeRaceState: ActiveMotoRaceState | null;
    preRaceRideMode: RideSpeedMode | null;
    envRig: EnvironmentRig | null;
    entityFactory: EntityFactory | null;
    ensureInitialTrafficReady: () => void;
    ensureAllTrafficReady: () => void;
    traffic: TrafficVehicle[];
    orbs: BonusOrb[];

    towPhase: 'idle' | 'approaching' | 'loading' | 'towing' | 'unloading';
    towTimer: number;
    towCostPaid: number;
    towIsEmergency: boolean;
    towVehicleKind: 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId;
    towWasOnFoot: boolean;
    towPickupX: number;
    towPickupZ: number;
    towPickupYaw: number;
    towPickupGroundY: number;
    towDestX: number;
    towDestZ: number;
    towDestYaw: number;
    towDestChainName: string;
    towTruckX: number;
    towTruckZ: number;
    towTruckY: number;
    towTruckYaw: number;
    towTruckSpeed: number;
    towWaypoints: Array<{ x: number; z: number }>;
    towWaypointIdx: number;
    towDeckTilt: number;
    towWinchProgress: number;
    towRouteSpeedMps: number;

    // Garage 360 Turntable State
    turntableYaw: number;
    isDraggingTurntable: boolean;
    lastPointerX: number;

    // 2D Open-World City Pose & Dynamic GPS Target
    worldX: number;
    worldZ: number;
    headingYaw: number;
    gpsTargetIx: number;
    gpsTargetIz: number;
    gpsStepSeed: number;
    reverseHoldTimer: number;
    parkedLatch: boolean;

    // Silky-Smooth 2nd-Order Spring-Damper Motorcycle Physics
    steerFiltered: number;
    leanAngle: number;
    leanVel: number;
    lateralVel: number;
    pitchAngle: number;
    speed: number;
    distance: number;
    score: number;
    nitro: number;
    hp: number;
    combo: number;
    comboTimer: number;
    isBoosting: boolean;
    shake: number;
    crashCooldown: number;

    maxSpeedAchieved: number;
    nearMissCount: number;
    maxComboAchieved: number;

    // Tactile Realism Physics & Controls State
    manualGear: number;
    revLimiterActive: boolean;
    throttlePos: number;
    brakePos: number;
    clutchTimer: number;
    clutchPos: number;
    forkDive: number;
    wheelieAngle: number;
    wasWheelie: boolean;
    backfireTimer: number;
    wasHighRpmGas: boolean;
    skidEmitAccum: number;

    // Sidewalk Curb Suspension & City Venues (Supermarkets, Gas, Car Wash, СТО) State
    groundY: number;
    hopY: number;
    hopVelY: number;
    wasOnSidewalk: boolean;
    curbSoundCooldown: number;
    wallBumpCooldown: number;
    parkingDwellTimer: number;
    marketCooldowns: Record<string, number>;
    bankedRunScore: number;
    octaneBoostTimer: number;
    pizzaImpactCooldown: number;
    hadCrashThisFrame: boolean;
    pizzaParkLock: boolean;
    pizzaParkLockTimer: number;
    pizzaParkTargetX: number;
    pizzaParkTargetZ: number;
    pizzaParkTargetYaw: number;

    bikeFuelLiters: number;
    marshrutkaFuelLiters: number;
    taxiFuelLiters: number;
    mopedFuelLiters: number;
    quadFuelLiters: number;
    ownedCarFuelMap: Record<string, number>;
    skateSpinYaw: number;
    skateFlipRoll: number;
    skateOlliePitch: number;
    skateGrab01: number;
    skateAirTrickName: string;
    skateAirTricksCount: number;
    skateAirPoints: number;
    skateComboScore: number;
    skateComboTimer: number;
    skateTotalScore: number;
    skateGrinding: boolean;
    skateGrindCooldown: number;
    isFuelEmpty: boolean;
    lowFuelWarnedVehicle: string;
    preparedStopKey: string;
    startedStopExchangeKey: string;
    prevTransitDoorOpen: boolean;
    transitWaypointIndex: number;
    transitLastStopIndex: number;
    transitHarshBrakeHoldSec: number;
    transitHarshBrakeCooldown: number;
    preparedTaxiPickupKey: string;
    prevTaxiDoorOpen: boolean;
    prevTaxiSpeedKmh: number;
    taxiHarshBrakeCooldown: number;

    parkedVehicle: {
      kind: 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId;
      worldX: number;
      worldZ: number;
      headingYaw: number;
      groundY: number;
      routeId?: string;
      taxiTier?: TaxiTierId;
      ownedCarId?: string;
    } | null;
    onFootSpeedMps: number;
    onFootFwdMps: number;
    onFootLatMps: number;
    onFootVelX: number;
    onFootVelZ: number;
    onFootTurnRateRad: number;
    onFootSprinting: boolean;
    onFootJumpY: number;
    onFootJumpVelY: number;
    onFootGrounded: boolean;
    onFootCrouch01: number;
    onFootLandingImpact: number;
    camOrbitYaw: number;
    camOrbitPitch: number;
    camOrbitDistScale: number;
    vehCamOrbitYaw: number;
    vehCamOrbitPitch: number;
    vehCamIdleTimer: number;
    isOrbitDragging: boolean;
    lastOrbitPointerX: number;
    lastOrbitPointerY: number;
    streetReturnPose: { worldX: number; worldZ: number; headingYaw: number; groundY: number } | null;
    interiorCamPos: { x: number; y: number; z: number } | null;
    droppedBag: {
      active: boolean;
      bagId: Exclude<PlayerBagId, 'none'>;
      location: 'street' | 'interior';
      worldX: number;
      groundY: number;
      worldZ: number;
      yaw: number;
    } | null;

    keys: Record<string, boolean>;
    touchSteerActive: boolean;
    touchSteerRatio: number;
    touchGas: boolean;
    touchBrake: boolean;
    touchBoost: boolean;
    touchWheelie: boolean;
    touchJumpPending: boolean;
    touchCrouch: boolean;
    touchJoyActive: boolean;
    touchJoyX: number;
    touchJoyY: number;
    touchJoySprint: boolean;
  }>({
    audio: null,
    cockpitRig: null,
    vehicleCockpitManager: null,
    superbikeRig: null,
    playerMarshrutkaRig: null,
    ensurePlayerMarshrutkaRig: null,
    playerTaxiRig: null,
    ensurePlayerTaxiRig: null,
    playerCarRoot: null,
    playerCar3d: null,
    playerCarCond: null,
    playerCarKey: '',
    ensurePlayerCarRig: null,
    playerMobilityRigs: {},
    ensurePlayerMobilityRig: null,
    playerCharacterRig: null,
    ensurePlayerCharacterRig: null,
    droppedBagRig: null,
    ensureDroppedBagRig: null,
    playerApartmentRig: null,
    ensurePlayerApartmentRig: null,
    playerDachaRig: null,
    ensurePlayerDachaRig: null,
    droppedBag: null,
    transitBeaconRig: null,
    pizzaBeaconRig: null,
    taxiBeaconRig: null,
    customBeaconRig: null,
    wayfinderArrowRig: null,
    routeObstacleRig: null,
    towTruckRig: null,
    permanentPaddockRig: null,
    activeRaceRig: null,
    mountActiveRaceSceneRig: null,
    clearActiveRaceSceneRig: null,
    activeRaceTrack: null,
    activeRaceState: null,
    preRaceRideMode: null,
    envRig: null,
    entityFactory: null,
    ensureInitialTrafficReady: () => {},
    ensureAllTrafficReady: () => {},
    traffic: [],
    orbs: [],

    towPhase: 'idle',
    towTimer: 0,
    towCostPaid: 0,
    towIsEmergency: false,
    towVehicleKind: 'bike',
    towWasOnFoot: false,
    towPickupX: 0,
    towPickupZ: 0,
    towPickupYaw: 0,
    towPickupGroundY: 0,
    towDestX: 0,
    towDestZ: 0,
    towDestYaw: 0,
    towDestChainName: '',
    towTruckX: 0,
    towTruckZ: 0,
    towTruckY: 0,
    towTruckYaw: 0,
    towTruckSpeed: 0,
    towWaypoints: [],
    towWaypointIdx: 0,
    towDeckTilt: 0,
    towWinchProgress: 0,
    towRouteSpeedMps: 26,

    turntableYaw: 0.62,
    isDraggingTurntable: false,
    lastPointerX: 0,

    worldX: 5.5,
    worldZ: -48,
    headingYaw: 0,
    gpsTargetIx: 2,
    gpsTargetIz: -2,
    gpsStepSeed: 1,
    reverseHoldTimer: 0,
    parkedLatch: false,

    steerFiltered: 0,
    leanAngle: 0,
    leanVel: 0,
    lateralVel: 0,
    pitchAngle: 0,
    speed: 50,
    distance: 0,
    score: 0,
    nitro: 95,
    hp: 100,
    combo: 1.0,
    comboTimer: 0,
    isBoosting: false,
    shake: 0,
    crashCooldown: 0,

    maxSpeedAchieved: 50,
    nearMissCount: 0,
    maxComboAchieved: 1.0,

    manualGear: 1,
    revLimiterActive: false,
    throttlePos: 0.35,
    brakePos: 0,
    clutchTimer: 0,
    clutchPos: 0,
    forkDive: 0,
    wheelieAngle: 0,
    wasWheelie: false,
    backfireTimer: 0,
    wasHighRpmGas: false,
    skidEmitAccum: 0,

    groundY: 0,
    hopY: 0,
    hopVelY: 0,
    wasOnSidewalk: false,
    curbSoundCooldown: 0,
    wallBumpCooldown: 0,
    parkingDwellTimer: 0,
    marketCooldowns: {},
    bankedRunScore: 0,
    octaneBoostTimer: 0,
    pizzaImpactCooldown: 0,
    hadCrashThisFrame: false,
    pizzaParkLock: false,
    pizzaParkLockTimer: 0,
    pizzaParkTargetX: 0,
    pizzaParkTargetZ: 0,
    pizzaParkTargetYaw: 0,

    bikeFuelLiters: initialSave.current.bikeFuelLiters,
    marshrutkaFuelLiters: initialSave.current.marshrutkaFuelLiters,
    taxiFuelLiters: initialSave.current.taxiFuelLiters ?? TAXI_FUEL_MAX_LITERS,
    mopedFuelLiters: 12,
    quadFuelLiters: 20,
    ownedCarFuelMap: {},
    skateSpinYaw: 0,
    skateFlipRoll: 0,
    skateOlliePitch: 0,
    skateGrab01: 0,
    skateAirTrickName: '',
    skateAirTricksCount: 0,
    skateAirPoints: 0,
    skateComboScore: 0,
    skateComboTimer: 0,
    skateTotalScore: 0,
    skateGrinding: false,
    skateGrindCooldown: 0,
    isFuelEmpty:
      (initialSave.current.careerState?.activeTaxiOrder
        ? (initialSave.current.taxiFuelLiters ?? TAXI_FUEL_MAX_LITERS)
        : initialSave.current.careerState?.activeTransitShift
          ? initialSave.current.marshrutkaFuelLiters
          : initialSave.current.bikeFuelLiters) <= 0.01,
    lowFuelWarnedVehicle: '',
    preparedStopKey: '',
    startedStopExchangeKey: '',
    prevTransitDoorOpen: false,
    transitWaypointIndex: 0,
    transitLastStopIndex: 0,
    transitHarshBrakeHoldSec: 0,
    transitHarshBrakeCooldown: 0,
    preparedTaxiPickupKey: '',
    prevTaxiDoorOpen: false,
    prevTaxiSpeedKmh: 0,
    taxiHarshBrakeCooldown: 0,

    parkedVehicle: null,
    onFootSpeedMps: 0,
    onFootFwdMps: 0,
    onFootLatMps: 0,
    onFootVelX: 0,
    onFootVelZ: 0,
    onFootTurnRateRad: 0,
    onFootSprinting: false,
    onFootJumpY: 0,
    onFootJumpVelY: 0,
    onFootGrounded: true,
    onFootCrouch01: 0,
    onFootLandingImpact: 0,
    camOrbitYaw: 0,
    camOrbitPitch: -0.17,
    camOrbitDistScale: 1.0,
    vehCamOrbitYaw: 0,
    vehCamOrbitPitch: -0.14,
    vehCamIdleTimer: 0,
    isOrbitDragging: false,
    lastOrbitPointerX: 0,
    lastOrbitPointerY: 0,
    streetReturnPose: null,
    interiorCamPos: null,

    keys: {},
    touchSteerActive: false,
    touchSteerRatio: 0,
    touchGas: false,
    touchBrake: false,
    touchBoost: false,
    touchWheelie: false,
    touchJumpPending: false,
    touchCrouch: false,
    touchJoyActive: false,
    touchJoyX: 0,
    touchJoyY: 0,
    touchJoySprint: false,
  });

  const popupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showPopup = (title: string, tone: PopupEvent['tone'], subtitle?: string) => {
    if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
    setPopup({ id: Date.now(), title, subtitle, tone });
    popupTimerRef.current = setTimeout(() => setPopup(null), 1450);
  };

  const showPopupRef = useRef(showPopup);
  showPopupRef.current = showPopup;

  const handleProfileRestoredRef = useRef<(profile: SaveProfileV2) => void>(() => {});

  // Atomic Save Lifecycle Listeners & 7.5s Periodic Autosave Loop + PlayGameFree Portal Bridge
  useEffect(() => {
    portalBridge.init({
      onMotoSaveLoaded: (profile) => {
        handleProfileRestoredRef.current(profile);
      },
      onSaveRequested: () => {
        saveManager.flush('portal_save_requested');
      },
    });
    portalBridge.notifyGameReady();

    const unsubscribeNotify = saveManager.onSaveNotify(({ updatedAt, reason }) => {
      setLastSaveMeta({ updatedAt, reason });
      setHasSavedProgress(saveManager.hasSavedGame());
    });

    const syncLiveStats = (d: SaveProfileV2) => {
      d.selectedBike = stateRefs.current.bikeId;
      d.missionState = stateRefs.current.missionState;
      d.pizzaState = stateRefs.current.pizzaState;
      d.careerState = stateRefs.current.careerState;
      d.nightMotoRace = stateRefs.current.raceProgress;
      d.autoBusiness = {
        ...stateRefs.current.autoBusiness,
        activePlayerCarId: stateRefs.current.activeOwnedCarId,
      };
      d.bikeFuelLiters = Number(simRef.current.bikeFuelLiters.toFixed(2));
      d.marshrutkaFuelLiters = Number(simRef.current.marshrutkaFuelLiters.toFixed(2));
      d.taxiFuelLiters = Number(simRef.current.taxiFuelLiters.toFixed(2));
      if (stateRefs.current.screenMode === 'highway') {
        d.bestDistance = Math.max(d.bestDistance, Math.floor(simRef.current.distance));
      }
    };

    const handlePageHide = () => {
      saveManager.update(syncLiveStats, true, 'page_hide');
    };
    const handleVis = () => {
      if (document.visibilityState === 'hidden') {
        saveManager.update(syncLiveStats, true, 'visibility_hidden');
      }
    };
    const handleBeforeUnload = () => {
      saveManager.update(syncLiveStats, true, 'page_hide');
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVis);

    // Periodic autosave every 25 seconds (immediate saves still fire on missions, purchases & visibility changes)
    const autosaveInterval = setInterval(() => {
      saveManager.update(syncLiveStats, false, 'periodic_autosave');
    }, 25000);

    return () => {
      unsubscribeNotify();
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVis);
      clearInterval(autosaveInterval);
    };
  }, []);

  const bankUnbankedRunPoints = (): number => {
    const sim = simRef.current;
    const wholeScore = Math.max(0, Math.floor(sim.score));
    const delta = Math.max(0, wholeScore - sim.bankedRunScore);
    if (delta > 0) {
      sim.bankedRunScore = wholeScore;
      const usdEarned = Math.round((delta / 10) * 100) / 100;
      const nextSave = saveManager.update((d) => {
        d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + usdEarned) * 100) / 100);
      }, true, 'credits_banked');
      setTuningCredits(nextSave.tuningCredits);
    }
    return delta;
  };

  const syncMissionTargetToGps = (mState: MissionState) => {
    const target = getActiveMissionTargetCoord(mState);
    if (target) {
      simRef.current.gpsTargetIx = target.ix;
      simRef.current.gpsTargetIz = target.iz;
    }
  };

  const applyMissionEvent = (event: MissionProgressEvent) => {
    const curState = stateRefs.current.missionState;
    if (!curState.activeMission) return;

    const res = advanceMissionProgress(curState, event);
    if (!res.changed) return;

    stateRefs.current.missionState = res.nextState;

    if (res.missionCompleted) {
      const reward = res.missionCompleted.rewardCredits;
      const saved = saveManager.update(
        (d) => {
          d.missionState = res.nextState;
          d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + reward) * 100) / 100);
        },
        true,
        'mission_completed'
      );
      saveManager.upsertMissionAutosaveSlot(`Контракт: ${res.missionCompleted.title}`, saved);
      lastSyncedMissionRef.current = res.nextState;
      setMissionState(res.nextState);
      setTuningCredits(saved.tuningCredits);
      simRef.current.audio?.playUnlockFanfare();

      // Advance generic GPS target beyond completed point so navigation continues cleanly
      const sim = simRef.current;
      sim.gpsStepSeed += 1;
      const nextWp = pickNextGpsTarget(sim.gpsTargetIx, sim.gpsTargetIz, sim.gpsStepSeed);
      sim.gpsTargetIx = nextWp.ix;
      sim.gpsTargetIz = nextWp.iz;

      showPopupRef.current(
        'КОНТРАКТ ВЫПОЛНЕН!',
        'amber',
        `${res.missionCompleted.title} · +${formatUsd(reward)}`
      );
    } else if (res.stepCompleted) {
      saveManager.update(
        (d) => {
          d.missionState = res.nextState;
        },
        true,
        'mission_step_completed'
      );
      lastSyncedMissionRef.current = res.nextState;
      setMissionState(res.nextState);
      syncMissionTargetToGps(res.nextState);
      simRef.current.audio?.playOrbPickup(true);
      const nextInfo = getActiveMissionStepInfo(res.nextState);
      showPopupRef.current(
        'ЭТАП КОНТРАКТА ВЫПОЛНЕН',
        'cyan',
        nextInfo ? `Далее: ${nextInfo.step.label}` : res.stepCompleted.label
      );
    }
  };

  const applyMissionEventRef = useRef(applyMissionEvent);
  applyMissionEventRef.current = applyMissionEvent;

  const acceptMission = (missionId: string) => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();

    const next = acceptMissionState(stateRefs.current.missionState, missionId);
    stateRefs.current.missionState = next;
    lastSyncedMissionRef.current = next;
    setMissionState(next);
    syncMissionTargetToGps(next);

    saveManager.update(
      (d) => {
        d.missionState = next;
      },
      true,
      'mission_accepted'
    );

    const info = getActiveMissionStepInfo(next);
    if (info) {
      showPopup('КОНТРАКТ ПРИНЯТ', 'amber', `${info.mission.title} · ${info.step.label}`);
    }
  };

  const abandonMission = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();

    const next = abandonMissionState(stateRefs.current.missionState);
    stateRefs.current.missionState = next;
    lastSyncedMissionRef.current = next;
    setMissionState(next);

    saveManager.update(
      (d) => {
        d.missionState = next;
      },
      true,
      'mission_abandoned'
    );
    showPopup('КОНТРАКТ ОТМЕНЁН', 'cyan');
  };

  const openPizzaDispatch = (preferredPizzeriaId?: PizzeriaLocation['id']) => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    sim.keys = {};

    const nearest = getNearestPizzeriaFromWorld(sim.worldX, sim.worldZ);
    const distNearest = Math.hypot(nearest.worldX - sim.worldX, nearest.worldZ - sim.worldZ);
    const resolvedPizzeria = preferredPizzeriaId
      ? getPizzeriaById(preferredPizzeriaId)
      : distNearest <= PIZZA_PICKUP_RADIUS_METERS
        ? nearest
        : null;

    const offers = generatePizzaOrderOffers(
      stateRefs.current.pizzaState,
      sim.worldX,
      sim.worldZ,
      stateRefs.current.weatherPreset,
      resolvedPizzeria?.id,
      pizzaOfferSeedRef.current
    );

    stateRefs.current.isPizzaDispatchOpen = true;
    setPizzaDispatchSession({ pizzeria: resolvedPizzeria, offers });
  };

  const closePizzaDispatch = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    stateRefs.current.isPizzaDispatchOpen = false;
    setPizzaDispatchSession(null);
  };

  const refreshPizzaOffers = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    pizzaOfferSeedRef.current += 1;
    setPizzaDispatchSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        offers: generatePizzaOrderOffers(
          stateRefs.current.pizzaState,
          sim.worldX,
          sim.worldZ,
          stateRefs.current.weatherPreset,
          prev.pizzeria?.id,
          pizzaOfferSeedRef.current
        ),
      };
    });
  };

  const acceptPizzaOffer = (offer: PizzaOrderOffer) => {
    lastPizzaOfferRef.current = offer;
    const sim = simRef.current;
    sim.audio?.init();

    let activeWeather = stateRefs.current.weatherPreset;
    if (offer.requiresWeather === 'rain' && activeWeather !== 'rain' && activeWeather !== 'wet') {
      activeWeather = 'rain';
      stateRefs.current.weatherPreset = 'rain';
      setWeatherPreset('rain');
      sim.envRig?.setWeatherPreset('rain');
      sim.audio?.setWeatherPreset('rain');
      saveManager.update(
        (d) => {
          d.settings.weatherPreset = 'rain';
        },
        false,
        'weather_changed'
      );
    }

    const pizzeria = getPizzeriaById(offer.pizzeriaId);
    const distToPizzeria = Math.hypot(pizzeria.worldX - sim.worldX, pizzeria.worldZ - sim.worldZ);
    const nearPizzeriaNow =
      stateRefs.current.screenMode === 'highway' && distToPizzeria <= PIZZA_PICKUP_RADIUS_METERS;

    // Always start in 'picking_up' phase so player triggers the interactive [E] 3D waiter handoff
    const nextPizzaState = startPizzaOrder(
      stateRefs.current.pizzaState,
      offer,
      false,
      activeWeather
    );
    stateRefs.current.pizzaState = nextPizzaState;
    lastSyncedPizzaRef.current = nextPizzaState;
    setPizzaState(nextPizzaState);

    const nextCareer = migratePizzaAndMissionsToCareer(
      {
        ...stateRefs.current.careerState,
        activeProfessionId: 'pizza_courier',
      },
      nextPizzaState,
      stateRefs.current.missionState,
      cloudSaveAdapter.getSession()
    );
    stateRefs.current.careerState = nextCareer;
    lastSyncedCareerRef.current = nextCareer;
    setCareerState(nextCareer);

    saveManager.update(
      (d) => {
        d.pizzaState = nextPizzaState;
        d.careerState = nextCareer;
      },
      true,
      'pizza_order_accepted'
    );

    stateRefs.current.isPizzaDispatchOpen = false;
    setPizzaDispatchSession(null);
    sim.audio?.playOrbPickup(true);

    showPopup(
      'ЗАКАЗ ПРИНЯТ',
      'amber',
      nearPizzeriaNow
        ? `Нажмите [E] у входа в ${pizzeria.shortName}, чтобы забрать заказ у официанта`
        : `Подъедьте к ${pizzeria.name} и нажмите [E]`
    );
  };

  const abandonActivePizzaOrder = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();

    sim.envRig?.urbanLife.cancelPizzaScene();
    sim.pizzaParkLock = false;
    sim.pizzaParkLockTimer = 0;
    lastInteractKeyRef.current = '';
    lastSpeechKeyRef.current = '';
    setPizzaInteractPrompt(null);
    setPizzaSpeechData(null);

    const cur = stateRefs.current.pizzaState;
    if (!cur.activeOrder) return;

    const nextState: PizzaProfessionState = {
      ...cur,
      activeOrder: null,
    };
    stateRefs.current.pizzaState = nextState;
    lastSyncedPizzaRef.current = nextState;
    setPizzaState(nextState);

    const prevMission = stateRefs.current.careerState.activeMission;
    const cancelledCareer = prevMission
      ? cancelMissionInCareer(stateRefs.current.careerState, prevMission)
      : migratePizzaAndMissionsToCareer(
          stateRefs.current.careerState,
          nextState,
          stateRefs.current.missionState,
          cloudSaveAdapter.getSession()
        );
    stateRefs.current.careerState = cancelledCareer;
    lastSyncedCareerRef.current = cancelledCareer;
    setCareerState(cancelledCareer);

    saveManager.update(
      (d) => {
        d.pizzaState = nextState;
        d.careerState = cancelledCareer;
      },
      true,
      'pizza_order_abandoned'
    );

    showPopup('ДОСТАВКА ОТМЕНЕНА', 'cyan');
  };

  const renameDeliveryAgency = (newBrandName: string) => {
    const clean = newBrandName.trim().slice(0, 28);
    if (!clean) return;
    const cur = stateRefs.current.pizzaState;
    const nextState: PizzaProfessionState = {
      ...cur,
      deliveryAgency: {
        ...cur.deliveryAgency,
        brandName: clean,
      },
    };
    stateRefs.current.pizzaState = nextState;
    lastSyncedPizzaRef.current = nextState;
    setPizzaState(nextState);
    saveManager.update(
      (d) => {
        d.pizzaState = nextState;
      },
      true,
      'pizza_agency_founded'
    );
    showPopup(`БРЕНД ОБНОВЛЁН: ${clean}`, 'amber');
  };

  const claimAgencyDividend = () => {
    const sim = simRef.current;
    const cur = stateRefs.current.pizzaState;
    const pool = Math.max(0, Math.floor(cur.deliveryAgency.passiveDividendPool));
    if (!cur.deliveryAgency.unlocked || pool <= 0) return;

    sim.audio?.init();
    const nextState: PizzaProfessionState = {
      ...cur,
      totalEarnings: cur.totalEarnings + pool,
      deliveryAgency: {
        ...cur.deliveryAgency,
        passiveDividendPool: 0,
      },
    };
    stateRefs.current.pizzaState = nextState;
    lastSyncedPizzaRef.current = nextState;
    setPizzaState(nextState);

    const saved = saveManager.update(
      (d) => {
        d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + pool) * 100) / 100);
        d.pizzaState = nextState;
      },
      true,
      'pizza_agency_payout'
    );
    setTuningCredits(saved.tuningCredits);
    sim.audio?.playMarketPitStop();
    showPopup(`ДИВИДЕНДЫ СЛУЖБЫ: +${formatUsd(pool)}`, 'amber');
  };

  const buildFailedSummary = (
    prevPizza: PizzaProfessionState,
    nextPizza: PizzaProfessionState,
    failReason: string,
    overrideIntegrity?: number
  ): PizzaDeliveryResultSummary => {
    const ao = prevPizza.activeOrder!;
    const pizzeria = getPizzeriaById(ao.pizzeriaId);
    const dropoff = getDeliveryPointById(ao.targetPointId);
    const prevRep = prevPizza.pizzeriaReputations?.[pizzeria.id]?.reputation ?? 20;
    const nextRep = nextPizza.pizzeriaReputations?.[pizzeria.id]?.reputation ?? Math.max(-20, prevRep - 12);
    const repDelta = nextRep - prevRep;
    return {
      success: false,
      failReason,
      pizzeriaId: pizzeria.id,
      pizzeriaName: pizzeria.name,
      orderName: ao.orderName,
      pizzaTitle: ao.pizzaTitle,
      targetTitle: dropoff.title,
      clientName: ao.clientName,
      clientApartment: ao.clientApartment,
      clientIsRepeat: ao.clientIsRepeat,
      clientLoyaltyPrev: ao.clientLoyaltyLevel,
      clientLoyaltyNext: Math.max(1, ao.clientLoyaltyLevel - 1),
      clientReactionLine: 'Очень долго или груз испорчен... Придётся отменить заказ.',
      type: ao.type,
      isAgencyVip: ao.isAgencyVip,
      grade: 'C',
      timeUsedSec: Math.round(ao.maxTimeSec - ao.remainingSec),
      maxTimeSec: ao.maxTimeSec,
      warmthFinalC: Math.round(38 + (Math.max(0, Math.min(100, ao.warmthPct)) / 100) * 56),
      warmthPct: Math.round(ao.warmthPct),
      integrityPct: overrideIntegrity ?? Math.round(ao.integrityPct),
      smoothnessPct: 18,
      avgSpeedKmh:
        (ao.drivingTimeSec || 0) > 1.5
          ? Math.round(((ao.distanceTraveledM || 0) / ao.drivingTimeSec) * 3.6)
          : 0,
      peakSpeedKmh: Math.round(ao.peakSpeedKmh || 0),
      baseCredits: 0,
      tipCredits: 0,
      pizzeriaBonusCredits: 0,
      weatherBonusCredits: 0,
      agencyBonusCredits: 0,
      perfectBonusCredits: 0,
      isPerfectDelivery: false,
      totalCredits: 0,
      xpEarned: 0,
      reputationEarned: repDelta,
      pizzeriaRepPrev: prevRep,
      pizzeriaRepNext: nextRep,
      pizzeriaRepDelta: repDelta,
      pizzeriaPayMult: Number((nextRep >= 20 ? 1 + ((nextRep - 20) / 80) * 0.6 : 0.85 + ((nextRep + 20) / 40) * 0.15).toFixed(2)),
      previousRank: prevPizza.rank,
      newRank: prevPizza.rank,
      agencyUnlockedNow: false,
    };
  };

  const applyPizzaBoxDamage = (rawDamagePct: number, causeLabel: string) => {
    const sim = simRef.current;
    const cur = stateRefs.current.pizzaState;
    if (!cur.activeOrder || cur.activeOrder.phase !== 'delivering') return;
    if (sim.pizzaImpactCooldown > 0) return;
    sim.pizzaImpactCooldown = 0.95;

    const dmgRes = applyPizzaCargoImpact(cur, rawDamagePct);
    if (!dmgRes.changed) return;

    stateRefs.current.pizzaState = dmgRes.nextState;
    lastSyncedPizzaRef.current = dmgRes.nextState;
    setPizzaState(dmgRes.nextState);

    if (dmgRes.ruined) {
      sim.envRig?.urbanLife.cancelPizzaScene();
      sim.pizzaParkLock = false;
      const failMission = stateRefs.current.careerState.activeMission;
      const failedCareer = failMission
        ? recordFailedMissionInCareer(
            stateRefs.current.careerState,
            failMission,
            `Термобокс повреждён (${causeLabel})`
          )
        : migratePizzaAndMissionsToCareer(
            stateRefs.current.careerState,
            dmgRes.nextState,
            stateRefs.current.missionState,
            cloudSaveAdapter.getSession()
          );
      stateRefs.current.careerState = failedCareer;
      lastSyncedCareerRef.current = failedCareer;
      setCareerState(failedCareer);
      saveManager.update(
        (d) => {
          d.pizzaState = dmgRes.nextState;
          d.careerState = failedCareer;
        },
        true,
        'pizza_order_failed'
      );
      stateRefs.current.isPizzaResultOpen = true;
      setPizzaResultSummary(
        buildFailedSummary(
          cur,
          dmgRes.nextState,
          `Термобокс полностью повреждён (${causeLabel}). Заказ испорчен.`,
          0
        )
      );
    } else if (dmgRes.nextState.activeOrder) {
      showPopupRef.current(
        'УДАР ПО ТЕРМОБОКСУ!',
        'danger',
        `${causeLabel} · Сохранность ${Math.round(dmgRes.nextState.activeOrder.integrityPct)}%`
      );
    }
  };
  const applyPizzaBoxDamageRef = useRef(applyPizzaBoxDamage);
  applyPizzaBoxDamageRef.current = applyPizzaBoxDamage;

  const refuelAtGasStation = (mode: 'full' | 'ten'): boolean => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.isGameOver ||
      stateRefs.current.isPaused ||
      stateRefs.current.isStoOpen ||
      stateRefs.current.isDealershipOpen ||
      stateRefs.current.isPizzaDispatchOpen ||
      stateRefs.current.isPizzaResultOpen ||
      stateRefs.current.isProfessionsHubOpen ||
      stateRefs.current.isTransitModalOpen ||
      stateRefs.current.isTransitResultOpen ||
      stateRefs.current.isTaxiDispatchOpen ||
      stateRefs.current.isTaxiResultOpen
    ) {
      return false;
    }
    let vZone = queryCityVenueZone(sim.worldX, sim.worldZ);
    if (
      (!vZone.inServiceZone || vZone.kind !== 'gas_station') &&
      stateRefs.current.playerVehicleMode === 'on_foot' &&
      sim.parkedVehicle &&
      Math.hypot(sim.parkedVehicle.worldX - sim.worldX, sim.parkedVehicle.worldZ - sim.worldZ) <= 14
    ) {
      const pvZone = queryCityVenueZone(sim.parkedVehicle.worldX, sim.parkedVehicle.worldZ);
      if (pvZone.inServiceZone && pvZone.kind === 'gas_station') {
        vZone = pvZone;
      }
    }
    if (!vZone.inServiceZone || vZone.kind !== 'gas_station') return false;
    if (Math.abs(sim.speed) >= 28) {
      showPopup('СНИЗЬТЕ СКОРОСТЬ (< 28 КМ/Ч)', 'amber', 'Притормозите у колонки АЗС для заправки');
      return true;
    }
    const vMode =
      stateRefs.current.playerVehicleMode === 'on_foot'
        ? stateRefs.current.lastDrivenVehicleMode
        : stateRefs.current.playerVehicleMode;
    if (vMode === 'escooter' || vMode === 'skateboard') {
      return false;
    }
    const activeCarId = stateRefs.current.activeOwnedCarId;
    const maxL =
      vMode === 'marshrutka'
        ? MARSHRUTKA_FUEL_MAX_LITERS
        : vMode === 'taxi'
          ? TAXI_FUEL_MAX_LITERS
          : vMode === 'car'
            ? 56
            : vMode === 'quad'
              ? 20
              : vMode === 'moped'
                ? 12
                : BIKE_FUEL_MAX_LITERS;
    const curL =
      vMode === 'marshrutka'
        ? sim.marshrutkaFuelLiters
        : vMode === 'taxi'
          ? sim.taxiFuelLiters
          : vMode === 'car'
            ? (activeCarId ? (sim.ownedCarFuelMap[activeCarId] ?? 48) : 48)
            : vMode === 'quad'
              ? sim.quadFuelLiters
              : vMode === 'moped'
                ? sim.mopedFuelLiters
                : sim.bikeFuelLiters;
    const missingL = Math.max(0, maxL - curL);
    if (missingL < 0.15) {
      if (stateRefs.current.playerVehicleMode === 'on_foot') {
        showPopup(`АЗС ${vZone.chainName}`, 'cyan', 'Бак уже полон!');
        return true;
      }
      // If tank is already full while riding slowly/stopped at АЗС, return false so [E] can dismount
      return false;
    }
    const pricePerL = getGasStationPricePerLiter(vZone.chainName);
    const wantL = mode === 'ten' ? Math.min(missingL, 10) : missingL;
    const curCash = saveManager.load().tuningCredits;
    const affordableL = Math.max(0, curCash / pricePerL);
    const buyL = Math.min(wantL, affordableL);
    if (buyL < 0.2) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(wantL * pricePerL, true)} для заправки`);
      return true;
    }
    const costUsd = Math.round(buyL * pricePerL * 100) / 100;
    const nextFuel = Math.min(maxL, Math.round((curL + buyL) * 100) / 100);
    if (vMode === 'marshrutka') {
      sim.marshrutkaFuelLiters = nextFuel;
    } else if (vMode === 'taxi') {
      sim.taxiFuelLiters = nextFuel;
    } else if (vMode === 'car' && activeCarId) {
      sim.ownedCarFuelMap[activeCarId] = nextFuel;
    } else if (vMode === 'quad') {
      sim.quadFuelLiters = nextFuel;
    } else if (vMode === 'moped') {
      sim.mopedFuelLiters = nextFuel;
    } else {
      sim.bikeFuelLiters = nextFuel;
    }
    sim.isFuelEmpty = false;
    sim.lowFuelWarnedVehicle = '';
    sim.nitro = 100;
    sim.octaneBoostTimer = 8.0;
    setNitro(100);
    setFuelLitersUi(nextFuel);
    setFuelMaxUi(maxL);
    setIsFuelEmptyUi(false);

    if (vMode === 'marshrutka' && stateRefs.current.careerState.activeTransitShift) {
      const curShift = stateRefs.current.careerState.activeTransitShift;
      const nextShift = {
        ...curShift,
        shiftFuelCostUsd: Math.round(((curShift.shiftFuelCostUsd ?? 0) + costUsd) * 100) / 100,
        updatedAt: Date.now(),
      };
      stateRefs.current.careerState = {
        ...stateRefs.current.careerState,
        activeTransitShift: nextShift,
        updatedAt: Date.now(),
      };
    } else if (vMode === 'taxi' && stateRefs.current.careerState.activeTaxiOrder) {
      const curTaxi = stateRefs.current.careerState.activeTaxiOrder;
      stateRefs.current.careerState = {
        ...stateRefs.current.careerState,
        activeTaxiOrder: {
          ...curTaxi,
          shiftFuelCostUsd: Math.round(((curTaxi.shiftFuelCostUsd ?? 0) + costUsd) * 100) / 100,
          updatedAt: Date.now(),
        },
        updatedAt: Date.now(),
      };
    }

    const saved = saveManager.update(
      (d) => {
        d.tuningCredits = Math.max(0, Math.round((d.tuningCredits - costUsd) * 100) / 100);
        d.bikeFuelLiters = Number(sim.bikeFuelLiters.toFixed(2));
        d.marshrutkaFuelLiters = Number(sim.marshrutkaFuelLiters.toFixed(2));
        d.taxiFuelLiters = Number(sim.taxiFuelLiters.toFixed(2));
        d.totalFuelSpentUsd = Math.round(((d.totalFuelSpentUsd ?? 0) + costUsd) * 100) / 100;
        d.careerState = stateRefs.current.careerState;
      },
      true,
      'fuel_refilled'
    );
    setTuningCredits(saved.tuningCredits);
    sim.audio?.init();
    sim.audio?.playFuelRefill();
    sim.envRig?.emitSparks(sim.worldX, sim.groundY + 0.42, sim.worldZ, 14, 0x38bdf8);
    showPopup(
      `ЧЕК АЗС · ${vZone.chainName}`,
      'amber',
      `+${buyL.toFixed(1)} л · -${formatUsd(costUsd, true)} · Бак ${nextFuel.toFixed(1)}/${maxL} л`
    );
    applyMissionEventRef.current({ kind: 'venue_visit', venueKind: 'gas_station' });
    return true;
  };

  const buildTowTruckRoadPath = (
    startX: number,
    startZ: number,
    endX: number,
    endZ: number,
    laneOffset = 3.2
  ): Array<{ x: number; z: number }> => {
    const pts: Array<{ x: number; z: number }> = [];
    if (Math.hypot(endX - startX, endZ - startZ) < 55) {
      pts.push({ x: endX, z: endZ });
      return pts;
    }
    const ix0 = Math.round(startX / CITY_BLOCK_PITCH);
    const iz0 = Math.round(startZ / CITY_BLOCK_PITCH);
    const ix1 = Math.round(endX / CITY_BLOCK_PITCH);
    const iz1 = Math.round(endZ / CITY_BLOCK_PITCH);

    const pushPt = (x: number, z: number) => {
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(x - prev.x, z - prev.z) > 2.5) {
        pts.push({ x, z });
      }
    };

    const sampleNs = (ix: number, zFrom: number, zTo: number) => {
      const dz = zTo - zFrom;
      const steps = Math.max(1, Math.ceil(Math.abs(dz) / 28));
      const latSign = dz <= 0 ? 1 : -1;
      for (let s = 1; s <= steps; s++) {
        const z = zFrom + (dz * s) / steps;
        const road = evalNsRoadAtZ(ix, z);
        const tEnd = s === steps ? 0 : 1;
        pushPt(road.centerX + latSign * laneOffset * tEnd, z);
      }
    };

    const sampleEw = (iz: number, xFrom: number, xTo: number) => {
      const dx = xTo - xFrom;
      const steps = Math.max(1, Math.ceil(Math.abs(dx) / 28));
      const latSign = dx >= 0 ? 1 : -1;
      for (let s = 1; s <= steps; s++) {
        const x = xFrom + (dx * s) / steps;
        const road = evalEwRoadAtX(iz, x);
        const tEnd = s === steps ? 0 : 1;
        pushPt(x, road.centerZ + latSign * laneOffset * tEnd);
      }
    };

    const ns0 = evalNsRoadAtZ(ix0, startZ);
    const ew0 = evalEwRoadAtX(iz0, startX);
    const onNsFirst = Math.abs(startX - ns0.centerX) <= Math.abs(startZ - ew0.centerZ);

    if (onNsFirst) {
      pushPt(ns0.centerX, startZ);
      const interZ = iz1 * CITY_BLOCK_PITCH;
      sampleNs(ix0, startZ, interZ);
      if (ix1 !== ix0) {
        sampleEw(iz1, ix0 * CITY_BLOCK_PITCH, ix1 * CITY_BLOCK_PITCH);
      }
      const nsDest = evalNsRoadAtZ(ix1, endZ);
      const ewDest = evalEwRoadAtX(iz1, endX);
      if (Math.abs(endX - nsDest.centerX) <= Math.abs(endZ - ewDest.centerZ)) {
        sampleNs(ix1, interZ, endZ);
      } else {
        sampleEw(iz1, ix1 * CITY_BLOCK_PITCH, endX);
      }
    } else {
      pushPt(startX, ew0.centerZ);
      const interX = ix1 * CITY_BLOCK_PITCH;
      sampleEw(iz0, startX, interX);
      if (iz1 !== iz0) {
        sampleNs(ix1, iz0 * CITY_BLOCK_PITCH, iz1 * CITY_BLOCK_PITCH);
      }
      const nsDest = evalNsRoadAtZ(ix1, endZ);
      const ewDest = evalEwRoadAtX(iz1, endX);
      if (Math.abs(endX - nsDest.centerX) <= Math.abs(endZ - ewDest.centerZ)) {
        sampleNs(ix1, iz1 * CITY_BLOCK_PITCH, endZ);
      } else {
        sampleEw(iz1, interX, endX);
      }
    }

    pushPt(endX, endZ);
    return pts;
  };

  const handleRoadsideAssistance = (option: 'canister' | 'tow' | 'emergency_credit') => {
    const sim = simRef.current;
    if (sim.towPhase !== 'idle') return;
    sim.audio?.init();
    const vMode =
      stateRefs.current.playerVehicleMode === 'on_foot'
        ? stateRefs.current.lastDrivenVehicleMode
        : stateRefs.current.playerVehicleMode;
    const activeCarId = stateRefs.current.activeOwnedCarId;
    const maxL =
      vMode === 'marshrutka'
        ? MARSHRUTKA_FUEL_MAX_LITERS
        : vMode === 'taxi'
          ? TAXI_FUEL_MAX_LITERS
          : vMode === 'car'
            ? 56
            : vMode === 'quad'
              ? 20
              : vMode === 'moped'
                ? 12
                : BIKE_FUEL_MAX_LITERS;

    if (option === 'canister') {
      if (tuningCredits < CANISTER_DELIVERY_COST_USD) {
        showPopup(
          'НЕДОСТАТОЧНО СРЕДСТВ',
          'danger',
          `Нужно ${formatUsd(CANISTER_DELIVERY_COST_USD)} или используйте эвакуатор в долг`
        );
        return;
      }
      const curL =
        vMode === 'marshrutka'
          ? sim.marshrutkaFuelLiters
          : vMode === 'taxi'
            ? sim.taxiFuelLiters
            : vMode === 'car'
              ? (activeCarId ? (sim.ownedCarFuelMap[activeCarId] ?? 48) : 48)
              : vMode === 'quad'
                ? sim.quadFuelLiters
                : vMode === 'moped'
                  ? sim.mopedFuelLiters
                  : sim.bikeFuelLiters;
      const nextL = Math.min(maxL, Math.round((curL + CANISTER_REFILL_LITERS) * 100) / 100);
      if (vMode === 'marshrutka') sim.marshrutkaFuelLiters = nextL;
      else if (vMode === 'taxi') sim.taxiFuelLiters = nextL;
      else if (vMode === 'car' && activeCarId) sim.ownedCarFuelMap[activeCarId] = nextL;
      else if (vMode === 'quad') sim.quadFuelLiters = nextL;
      else if (vMode === 'moped') sim.mopedFuelLiters = nextL;
      else sim.bikeFuelLiters = nextL;
      sim.isFuelEmpty = false;
      sim.lowFuelWarnedVehicle = '';
      sim.parkedLatch = false;
      setFuelLitersUi(nextL);
      setIsFuelEmptyUi(false);

      if (vMode === 'marshrutka' && stateRefs.current.careerState.activeTransitShift) {
        const s = stateRefs.current.careerState.activeTransitShift;
        stateRefs.current.careerState = {
          ...stateRefs.current.careerState,
          activeTransitShift: {
            ...s,
            shiftFuelCostUsd: Math.round(((s.shiftFuelCostUsd ?? 0) + CANISTER_DELIVERY_COST_USD) * 100) / 100,
          },
        };
      } else if (vMode === 'taxi' && stateRefs.current.careerState.activeTaxiOrder) {
        const tx = stateRefs.current.careerState.activeTaxiOrder;
        stateRefs.current.careerState = {
          ...stateRefs.current.careerState,
          activeTaxiOrder: {
            ...tx,
            shiftFuelCostUsd: Math.round(((tx.shiftFuelCostUsd ?? 0) + CANISTER_DELIVERY_COST_USD) * 100) / 100,
          },
        };
      }

      const saved = saveManager.update(
        (d) => {
          d.tuningCredits = Math.max(0, Math.round((d.tuningCredits - CANISTER_DELIVERY_COST_USD) * 100) / 100);
          d.bikeFuelLiters = Number(sim.bikeFuelLiters.toFixed(2));
          d.marshrutkaFuelLiters = Number(sim.marshrutkaFuelLiters.toFixed(2));
          d.taxiFuelLiters = Number(sim.taxiFuelLiters.toFixed(2));
          d.totalRoadsideSpentUsd =
            Math.round(((d.totalRoadsideSpentUsd ?? 0) + CANISTER_DELIVERY_COST_USD) * 100) / 100;
          d.careerState = stateRefs.current.careerState;
        },
        true,
        'roadside_assistance'
      );
      setTuningCredits(saved.tuningCredits);
      sim.audio?.playFuelRefill();
      showPopup(
        'КАНИСТРА ДОСТАВЛЕНА',
        'amber',
        `+${CANISTER_REFILL_LITERS} л · -${formatUsd(CANISTER_DELIVERY_COST_USD)} · Двигатель запущен!`
      );
      return;
    }

    const isEmergency = option === 'emergency_credit';
    const cost = isEmergency ? 0 : TOW_TRUCK_COST_USD;
    if (!isEmergency && tuningCredits < cost) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(cost)} для эвакуатора`);
      return;
    }

    const wasOnFoot = stateRefs.current.playerVehicleMode === 'on_foot';
    const pv = wasOnFoot ? sim.parkedVehicle : null;
    const pickupX = pv ? pv.worldX : sim.worldX;
    const pickupZ = pv ? pv.worldZ : sim.worldZ;
    const pickupYaw = pv ? pv.headingYaw : sim.headingYaw;
    const pickupGroundY = pv ? pv.groundY : sim.groundY;

    const anchor = findNearestGasStationAnchor(pickupX, pickupZ, 4);
    const pFwdX = -Math.sin(pickupYaw);
    const pFwdZ = -Math.cos(pickupYaw);
    const truckTargetX = pickupX + pFwdX * 5.2;
    const truckTargetZ = pickupZ + pFwdZ * 5.2;

    // Spawn 3D flatbed tow truck ~56m behind/on nearest avenue so it visibly pulls up with strobes!
    const ixNear = Math.round(pickupX / CITY_BLOCK_PITCH);
    const izNear = Math.round(pickupZ / CITY_BLOCK_PITCH);
    const nsRoad = evalNsRoadAtZ(ixNear, pickupZ);
    const ewRoad = evalEwRoadAtX(izNear, pickupX);
    let spawnX = pickupX - pFwdX * 54;
    let spawnZ = pickupZ - pFwdZ * 54;
    if (Math.abs(pickupX - nsRoad.centerX) <= Math.abs(pickupZ - ewRoad.centerZ)) {
      const zSign = pFwdZ <= 0 ? 1 : -1;
      spawnZ = pickupZ + zSign * 56;
      spawnX = evalNsRoadAtZ(ixNear, spawnZ).centerX;
    } else {
      const xSign = pFwdX <= 0 ? 1 : -1;
      spawnX = pickupX + xSign * 56;
      spawnZ = evalEwRoadAtX(izNear, spawnX).centerZ;
    }

    const approachWps = buildTowTruckRoadPath(spawnX, spawnZ, truckTargetX, truckTargetZ, 2.8);
    const spawnYaw =
      approachWps.length > 0
        ? Math.atan2(-(approachWps[0].x - spawnX), -(approachWps[0].z - spawnZ))
        : pickupYaw;
    const spawnSurf = queryCitySurface(spawnX, spawnZ, spawnYaw);

    sim.speed = 0;
    sim.onFootSpeedMps = 0;
    sim.parkedLatch = true;
    sim.lateralVel = 0;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    sim.touchWheelie = false;

    sim.towPhase = 'approaching';
    sim.towTimer = 0;
    sim.towCostPaid = cost;
    sim.towIsEmergency = isEmergency;
    sim.towVehicleKind =
      vMode === 'marshrutka'
        ? 'marshrutka'
        : vMode === 'taxi'
          ? 'taxi'
          : vMode === 'car'
            ? 'car'
            : vMode === 'moped'
              ? 'moped'
              : vMode === 'quad'
                ? 'quad'
                : 'bike';
    sim.towWasOnFoot = wasOnFoot;
    sim.towPickupX = pickupX;
    sim.towPickupZ = pickupZ;
    sim.towPickupYaw = pickupYaw;
    sim.towPickupGroundY = pickupGroundY;
    sim.towDestX = anchor.dockWorldX;
    sim.towDestZ = anchor.dockWorldZ;
    sim.towDestYaw = anchor.headingYaw;
    sim.towDestChainName = anchor.chainName;
    sim.towTruckX = spawnX;
    sim.towTruckZ = spawnZ;
    sim.towTruckY = spawnSurf.groundY;
    sim.towTruckYaw = spawnYaw;
    sim.towTruckSpeed = 19;
    sim.towWaypoints = approachWps;
    sim.towWaypointIdx = 0;
    sim.towDeckTilt = 0;
    sim.towWinchProgress = 0;

    if (cost > 0) {
      const savedCost = saveManager.update(
        (d) => {
          d.tuningCredits = Math.max(0, Math.round((d.tuningCredits - cost) * 100) / 100);
          d.totalRoadsideSpentUsd = Math.round(((d.totalRoadsideSpentUsd ?? 0) + cost) * 100) / 100;
        },
        true,
        'tow_truck_dispatched'
      );
      setTuningCredits(savedCost.tuningCredits);
    }

    stateRefs.current.isHudMenuOpen = false;
    setIsHudMenuOpen(false);
    setTowCutsceneUi({ phase: 'approaching', chainName: anchor.chainName });
    sim.audio?.playTrafficPassBy(0, 78, true);
    showPopup(
      'ЭВАКУАТОР ВЫЕХАЛ',
      'cyan',
      `Платформа направляется к вам · АЗС ${anchor.chainName}`
    );
  };

  const tryPizzaInteract = (): boolean => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.isGameOver ||
      stateRefs.current.isPaused ||
      stateRefs.current.isStoOpen ||
      stateRefs.current.isDealershipOpen ||
      stateRefs.current.isPizzaDispatchOpen ||
      stateRefs.current.isPizzaResultOpen ||
      stateRefs.current.isProfessionsHubOpen ||
      stateRefs.current.isTransitModalOpen ||
      stateRefs.current.isTransitResultOpen ||
      stateRefs.current.isTaxiDispatchOpen ||
      stateRefs.current.isTaxiResultOpen ||
      sim.pizzaParkLock ||
      sim.towPhase !== 'idle' ||
      sim.envRig?.urbanLife.isPizzaCutsceneActive()
    ) {
      return false;
    }

    const curPizza = stateRefs.current.pizzaState;
    const ao = curPizza.activeOrder;
    if (!ao) {
      // If on bike without active pizza/transit/taxi job and near a city bus stop or taxi stand (outside Midnight GP Paddock), [E] opens route/dispatch!
      const distPaddockNow = Math.hypot(
        RACE_PADDOCK_ANCHOR.worldX - sim.worldX,
        RACE_PADDOCK_ANCHOR.worldZ - sim.worldZ
      );
      if (
        !sim.activeRaceState &&
        distPaddockNow > 28 &&
        stateRefs.current.playerVehicleMode === 'bike' &&
        !stateRefs.current.careerState.activeTransitShift &&
        !stateRefs.current.careerState.activeTaxiOrder &&
        sim.envRig
      ) {
        const stopAnchor = findNearestCityStop(
          sim.worldX,
          sim.worldZ,
          sim.envRig.urbanLife.busStopZones,
          sim.envRig.urbanLife.marshrutkaStopZones
        );
        if (stopAnchor.found) {
          openTransitRoutePicker(stopAnchor);
          return true;
        }
        const taxiAnchor = findNearestTaxiDispatchAnchor(sim.worldX, sim.worldZ);
        if (taxiAnchor.found) {
          openTaxiDispatch(taxiAnchor);
          return true;
        }
      }
      return false;
    }
    if (!sim.envRig) return false;

    const pizzeriaLoc = getPizzeriaById(ao.pizzeriaId);
    const dropoff = getDeliveryPointById(ao.targetPointId);

    if (ao.phase === 'picking_up') {
      const dist = Math.hypot(pizzeriaLoc.worldX - sim.worldX, pizzeriaLoc.worldZ - sim.worldZ);
      if (dist > PIZZA_PICKUP_RADIUS_METERS) return false;
      if (Math.abs(sim.speed) > 42) {
        showPopup(
          'СНИЗЬТЕ СКОРОСТЬ (< 42 КМ/Ч)',
          'amber',
          'Притормозите у входа, чтобы официант вышел с пиццей'
        );
        return true;
      }

      sim.audio?.init();
      sim.keys = {};
      sim.parkedLatch = true;

      const outDx = pizzeriaLoc.worldX - pizzeriaLoc.doorWorldX;
      const outDz = pizzeriaLoc.worldZ - pizzeriaLoc.doorWorldZ;
      const outLen = Math.max(0.01, Math.hypot(outDx, outDz));
      const outX = outDx / outLen;
      const outZ = outDz / outLen;
      const rightOutX = -outZ;
      const rightOutZ = outX;

      const parkX = pizzeriaLoc.doorWorldX + outX * 9.8 + rightOutX * 2.2;
      const parkZ = pizzeriaLoc.doorWorldZ + outZ * 9.8 + rightOutZ * 2.2;
      const lookYaw = Math.atan2(-(pizzeriaLoc.doorWorldX - parkX), -(pizzeriaLoc.doorWorldZ - parkZ)) + 0.34;
      const fwdBikeX = -Math.sin(lookYaw);
      const fwdBikeZ = -Math.cos(lookYaw);
      const rightBikeX = Math.cos(lookYaw);
      const rightBikeZ = -Math.sin(lookYaw);

      sim.pizzaParkTargetX = parkX;
      sim.pizzaParkTargetZ = parkZ;
      sim.pizzaParkTargetYaw = lookYaw;
      sim.pizzaParkLock = true;
      sim.pizzaParkLockTimer = 14.0;
      lastInteractKeyRef.current = '';
      setPizzaInteractPrompt(null);

      sim.envRig.urbanLife.startPizzaWaiterScene({
        pizzeriaId: pizzeriaLoc.id,
        waiterName: `Официант · ${pizzeriaLoc.shortName}`,
        subtitle: pizzeriaLoc.logoMotif,
        waiterLine: getWaiterHandoffLine(pizzeriaLoc, ao.type, ao.pizzaTitle),
        accentHex: pizzeriaLoc.accentHex,
        doorWorldX: pizzeriaLoc.doorWorldX,
        doorWorldZ: pizzeriaLoc.doorWorldZ,
        curbTargetX: parkX + fwdBikeX * 1.65 + rightBikeX * 1.15,
        curbTargetZ: parkZ + fwdBikeZ * 1.65 + rightBikeZ * 1.15,
        facingYaw: pizzeriaLoc.facingYaw,
        onHandoff: () => {
          const latest = stateRefs.current.pizzaState;
          const pickupRes = markPizzaPickedUp(latest);
          if (pickupRes.changed) {
            stateRefs.current.pizzaState = pickupRes.nextState;
            lastSyncedPizzaRef.current = pickupRes.nextState;
            setPizzaState(pickupRes.nextState);
            const updatedMission = syncPizzaOrderToMission(
              pickupRes.nextState.activeOrder,
              stateRefs.current.careerState.activeMission
            );
            const nextCareer: CareerSaveData = {
              ...stateRefs.current.careerState,
              activeMission: updatedMission,
              updatedAt: Date.now(),
            };
            stateRefs.current.careerState = nextCareer;
            lastSyncedCareerRef.current = nextCareer;
            setCareerState(nextCareer);
            saveManager.update(
              (d) => {
                d.pizzaState = pickupRes.nextState;
                d.careerState = nextCareer;
              },
              true,
              'pizza_order_picked_up'
            );
          }
          sim.audio?.playPizzaHandoff(false);
          sim.envRig?.emitSparks(sim.worldX, sim.groundY + 0.55, sim.worldZ, 16, 0xfb923c);
        },
        onFinished: () => {
          sim.pizzaParkLock = false;
          sim.pizzaParkLockTimer = 0;
          showPopup(
            'ПИЦЦА В ТЕРМОБОКСЕ — В ПУТЬ!',
            'amber',
            `${dropoff.title} · Подъезд ${dropoff.porchNum} (${ao.clientName})`
          );
        },
      });
      return true;
    }

    if (ao.phase === 'delivering') {
      const dist = Math.hypot(dropoff.worldX - sim.worldX, dropoff.worldZ - sim.worldZ);
      if (dist > PIZZA_DROPOFF_RADIUS_METERS) return false;
      if (Math.abs(sim.speed) > 42) {
        showPopup(
          'ПРИТОРМОЗИТЕ У ПОДЪЕЗДА (< 42 КМ/Ч)',
          'amber',
          `Остановитесь у подъезда №${dropoff.porchNum} и нажмите [E]`
        );
        return true;
      }

      sim.audio?.init();
      sim.keys = {};
      sim.parkedLatch = true;

      const outDx = dropoff.approachWorldX - dropoff.doorWorldX;
      const outDz = dropoff.approachWorldZ - dropoff.doorWorldZ;
      const outLen = Math.max(0.01, Math.hypot(outDx, outDz));
      const outX = outDx / outLen;
      const outZ = outDz / outLen;
      const rightOutX = -outZ;
      const rightOutZ = outX;

      const parkX = dropoff.approachWorldX + outX * 2.2 + rightOutX * 1.4;
      const parkZ = dropoff.approachWorldZ + outZ * 2.2 + rightOutZ * 1.4;
      const lookYaw = Math.atan2(-(dropoff.porchWorldX - parkX), -(dropoff.porchWorldZ - parkZ)) + 0.3;
      const fwdBikeX = -Math.sin(lookYaw);
      const fwdBikeZ = -Math.cos(lookYaw);
      const rightBikeX = Math.cos(lookYaw);
      const rightBikeZ = -Math.sin(lookYaw);

      sim.pizzaParkTargetX = parkX;
      sim.pizzaParkTargetZ = parkZ;
      sim.pizzaParkTargetYaw = lookYaw;
      sim.pizzaParkLock = true;
      sim.pizzaParkLockTimer = 18.0;
      lastInteractKeyRef.current = '';
      setPizzaInteractPrompt(null);

      // Evaluate delivery rewards up front when handed off so reaction text & saved profile match
      const activeWeather = stateRefs.current.weatherPreset;
      const completionPreview = completePizzaDelivery(curPizza, activeWeather);
      const reactionLine =
        completionPreview?.summary.clientReactionLine ||
        'Спасибо огромное за тёплую пиццу! Забираю к себе в квартиру!';

      sim.envRig.urbanLife.startPizzaResidentScene({
        pizzeriaId: pizzeriaLoc.id,
        clientKind: ao.clientCharKind,
        clientSeed: ao.clientAppearanceSeed,
        clientName: ao.clientName,
        subtitle: `Подъезд №${dropoff.porchNum} · кв. ${ao.clientApartment}${ao.clientIsRepeat ? ` · Лояльность ${ao.clientLoyaltyLevel}` : ''}`,
        reactionLine,
        accentHex: pizzeriaLoc.accentHex,
        doorWorldX: dropoff.doorWorldX,
        doorWorldZ: dropoff.doorWorldZ,
        porchWorldX: dropoff.porchWorldX,
        porchWorldZ: dropoff.porchWorldZ,
        approachWorldX: dropoff.approachWorldX,
        approachWorldZ: dropoff.approachWorldZ,
        curbTargetX: parkX + fwdBikeX * 1.65 + rightBikeX * 1.05,
        curbTargetZ: parkZ + fwdBikeZ * 1.65 + rightBikeZ * 1.05,
        hasElevatedStairs: dropoff.hasElevatedStairs,
        facingYaw: dropoff.facingYaw,
        onHandoff: () => {
          if (completionPreview) {
            stateRefs.current.pizzaState = completionPreview.nextState;
            lastSyncedPizzaRef.current = completionPreview.nextState;
            setPizzaState(completionPreview.nextState);
            const completedMission =
              stateRefs.current.careerState.activeMission ??
              syncPizzaOrderToMission(ao, null);
            const completedCareer = completedMission
              ? recordCompletedMissionInCareer(
                  stateRefs.current.careerState,
                  completedMission,
                  {
                    moneyCredits: completionPreview.summary.totalCredits,
                    professionXp: completionPreview.summary.xpEarned,
                    reputationDelta: completionPreview.summary.reputationEarned,
                  },
                  completionPreview.summary.smoothnessPct
                )
              : migratePizzaAndMissionsToCareer(
                  stateRefs.current.careerState,
                  completionPreview.nextState,
                  stateRefs.current.missionState,
                  cloudSaveAdapter.getSession()
                );
            stateRefs.current.careerState = completedCareer;
            lastSyncedCareerRef.current = completedCareer;
            setCareerState(completedCareer);
            const saved = saveManager.update(
              (d) => {
                d.pizzaState = completionPreview.nextState;
                d.careerState = completedCareer;
                d.tuningCredits = Math.max(
                  0,
                  Math.round((d.tuningCredits + completionPreview.summary.totalCredits) * 100) / 100
                );
              },
              true,
              completionPreview.summary.agencyUnlockedNow
                ? 'pizza_agency_founded'
                : 'pizza_order_delivered'
            );
            saveManager.upsertMissionAutosaveSlot(
              `Пицца (${pizzeriaLoc.name}): ${ao.pizzaTitle}`,
              saved
            );
            setTuningCredits(saved.tuningCredits);
          }
          sim.audio?.playPizzaHandoff(true);
          sim.envRig?.emitSparks(sim.worldX, sim.groundY + 0.55, sim.worldZ, 22, 0xfb923c);
        },
        onFinished: () => {
          sim.pizzaParkLock = false;
          sim.pizzaParkLockTimer = 0;
          if (completionPreview) {
            sim.audio?.playUnlockFanfare();
            stateRefs.current.isPizzaResultOpen = true;
            setPizzaResultSummary(completionPreview.summary);
          }
        },
      });
      return true;
    }

    return false;
  };

  // ==========================================================================
  // SCALABLE PROFESSIONS HUB & PUBLIC TRANSIT (MARSHRUTKA) HANDLERS
  // ==========================================================================
  const syncCareerAndSave = (
    nextCareer: CareerSaveData,
    reason?: string,
    immediate = false,
    creditsDelta = 0
  ) => {
    stateRefs.current.careerState = nextCareer;
    lastSyncedCareerRef.current = nextCareer;
    setCareerState(nextCareer);
    if (reason) {
      const saved = saveManager.update(
        (d) => {
          d.careerState = nextCareer;
          if (creditsDelta !== 0) {
            d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + creditsDelta) * 100) / 100);
          }
        },
        immediate,
        reason
      );
      if (creditsDelta !== 0) setTuningCredits(saved.tuningCredits);
    }
  };

  const openProfessionsHub = (initialProfId?: ProfessionId) => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    sim.keys = {};
    if (initialProfId) setHubInitialProfId(initialProfId);
    stateRefs.current.isProfessionsHubOpen = true;
    setIsProfessionsHubOpen(true);
  };

  const closeProfessionsHub = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    stateRefs.current.isProfessionsHubOpen = false;
    setIsProfessionsHubOpen(false);
  };

  // ==========================================================================
  // MIDNIGHT GP — NIGHT MOTO CHAMPIONSHIP (PADDOCK, START GRID, 6 RIVALS, PRIZES)
  // ==========================================================================
  const openMidnightGp = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    sim.keys = {};
    stateRefs.current.isMidnightGpOpen = true;
    setIsMidnightGpOpen(true);
  };

  const closeMidnightGp = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    stateRefs.current.isMidnightGpOpen = false;
    setIsMidnightGpOpen(false);
  };

  const tryPaddockInteract = (): boolean => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.playerLocation !== 'street' ||
      stateRefs.current.isGameOver ||
      stateRefs.current.isPaused ||
      stateRefs.current.isStoOpen ||
      stateRefs.current.isDealershipOpen ||
      stateRefs.current.isPizzaDispatchOpen ||
      stateRefs.current.isPizzaResultOpen ||
      stateRefs.current.isProfessionsHubOpen ||
      stateRefs.current.isTransitModalOpen ||
      stateRefs.current.isTransitResultOpen ||
      stateRefs.current.isTaxiDispatchOpen ||
      stateRefs.current.isTaxiResultOpen ||
      stateRefs.current.isMidnightGpOpen ||
      stateRefs.current.isRaceResultOpen ||
      sim.pizzaParkLock ||
      sim.towPhase !== 'idle' ||
      sim.activeRaceState ||
      stateRefs.current.pizzaState.activeOrder ||
      stateRefs.current.careerState.activeTransitShift ||
      stateRefs.current.careerState.activeTaxiOrder
    ) {
      return false;
    }
    const dist = Math.hypot(
      RACE_PADDOCK_ANCHOR.worldX - sim.worldX,
      RACE_PADDOCK_ANCHOR.worldZ - sim.worldZ
    );
    if (dist > 28) return false;
    openMidnightGp();
    return true;
  };

  const handleChangeRaceDifficulty = (difficulty: RaceDifficulty) => {
    const prevProgress = stateRefs.current.raceProgress;
    if (prevProgress.preferredDifficulty === difficulty) return;
    const nextProgress: NightMotoRaceProgress = {
      ...prevProgress,
      preferredDifficulty: difficulty,
    };
    stateRefs.current.raceProgress = nextProgress;
    setRaceProgress(nextProgress);

    const nextCareer: CareerSaveData = {
      ...stateRefs.current.careerState,
      nightMotoRace: nextProgress,
      updatedAt: Date.now(),
    };
    stateRefs.current.careerState = nextCareer;
    lastSyncedCareerRef.current = nextCareer;
    setCareerState(nextCareer);

    saveManager.update(
      (d) => {
        d.nightMotoRace = nextProgress;
        d.careerState = nextCareer;
      },
      false,
      'race_difficulty_changed'
    );
  };

  const restorePreRaceRideMode = () => {
    const sim = simRef.current;
    if (sim.preRaceRideMode !== null) {
      const prevMode = sim.preRaceRideMode;
      sim.preRaceRideMode = null;
      stateRefs.current.rideMode = prevMode;
      setRideMode(prevMode);
    }
  };

  const abandonNightMotoRace = (silent = false) => {
    const sim = simRef.current;
    sim.clearActiveRaceSceneRig?.();
    sim.activeRaceState = null;
    sim.activeRaceTrack = null;
    restorePreRaceRideMode();
    setActiveRaceUi(null);
    gpsLiveRef.current.raceMode = null;
    if (!silent) {
      sim.audio?.playUiClick();
      showPopup('ГОНКА MIDNIGHT GP ЗАВЕРШЕНА ДОСРОЧНО', 'amber');
    }
  };

  const startNightMotoRace = (stageId: RaceStageId, difficultyOverride?: RaceDifficulty) => {
    const sim = simRef.current;
    if (
      stateRefs.current.careerState.activeTransitShift ||
      stateRefs.current.careerState.activeTaxiOrder ||
      stateRefs.current.pizzaState.activeOrder
    ) {
      showPopup(
        'ЗАВЕРШИТЕ ТЕКУЩУЮ СМЕНУ',
        'amber',
        'Перед стартом мотогонки закончите заказ пиццы, такси или рейс маршрутки'
      );
      return;
    }

    const difficulty =
      difficultyOverride ?? stateRefs.current.raceProgress.preferredDifficulty ?? 'easy';
    if (difficulty !== stateRefs.current.raceProgress.preferredDifficulty) {
      handleChangeRaceDifficulty(difficulty);
    }

    sim.audio?.init();
    sim.audio?.playUiClick();
    sim.keys = {};

    stateRefs.current.isMidnightGpOpen = false;
    setIsMidnightGpOpen(false);
    stateRefs.current.isRaceResultOpen = false;
    setRaceResultSummary(null);
    stateRefs.current.isProfessionsHubOpen = false;
    setIsProfessionsHubOpen(false);
    stateRefs.current.isCityMapOpen = false;
    setIsCityMapOpen(false);
    stateRefs.current.isHudMenuOpen = false;
    setIsHudMenuOpen(false);
    stateRefs.current.isPaused = false;
    setIsPaused(false);
    stateRefs.current.isGameOver = false;
    setIsGameOver(false);

    if (stateRefs.current.playerLocation === 'interior') {
      if (sim.playerApartmentRig) sim.playerApartmentRig.rootGroup.visible = false;
      if (sim.playerDachaRig) sim.playerDachaRig.rootGroup.visible = false;
      stateRefs.current.playerLocation = 'street';
      setPlayerLocation('street');
      stateRefs.current.seatedFurnitureId = null;
    }

    if (
      stateRefs.current.screenMode === 'garage' ||
      stateRefs.current.playerVehicleMode !== 'bike'
    ) {
      launchHighwayRaceInternal(false);
    }

    // Automatically unlock Sport speed mode (M3) if player is in city speed limiter (M1/M2)
    if (sim.preRaceRideMode === null) {
      sim.preRaceRideMode = stateRefs.current.rideMode;
    }
    const autoSwitchedToSport = stateRefs.current.rideMode < 3;
    if (autoSwitchedToSport) {
      stateRefs.current.rideMode = 3;
      setRideMode(3);
    }

    const track = buildRaceTrack(stageId);
    const session = createInitialRaceSession(stageId, track, difficulty);

    sim.clearActiveRaceSceneRig?.();
    sim.activeRaceTrack = track;
    sim.activeRaceState = session;
    sim.mountActiveRaceSceneRig?.(track, session);
    setActiveRaceUi({ ...session, standings: [...session.standings] });

    // Place player bike cleanly on P4 in the middle of the pack
    sim.worldX = session.gridSpawnPlayerX;
    sim.worldZ = session.gridSpawnPlayerZ;
    sim.headingYaw = session.gridSpawnPlayerYaw;
    sim.groundY = session.gridSpawnPlayerY;
    sim.hopY = 0;
    sim.hopVelY = 0;
    sim.speed = 0;
    sim.lateralVel = 0;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.pitchAngle = 0;
    sim.hp = 100;
    sim.nitro = 100;
    sim.combo = 1.0;
    sim.comboTimer = 0;
    sim.parkedLatch = false;
    sim.bikeFuelLiters = Math.max(sim.bikeFuelLiters, 14);
    sim.isFuelEmpty = false;
    setFuelLitersUi(sim.bikeFuelLiters);
    setIsFuelEmptyUi(false);
    sim.camOrbitYaw = session.gridSpawnPlayerYaw;
    sim.vehCamOrbitYaw = 0;

    // Clear entire forward launch corridor & any nearby stray traffic strictly behind the grid
    const gFwdX = -Math.sin(session.gridSpawnPlayerYaw);
    const gFwdZ = -Math.cos(session.gridSpawnPlayerYaw);
    if (sim.entityFactory) {
      for (let i = 0; i < sim.traffic.length; i++) {
        const car = sim.traffic[i];
        const dxG = car.worldX - session.gridSpawnPlayerX;
        const dzG = car.worldZ - session.gridSpawnPlayerZ;
        const distGrid = Math.hypot(dxG, dzG);
        const fwdDotGrid = dxG * gFwdX + dzG * gFwdZ;
        if (distGrid < 260 || (fwdDotGrid > -120 && distGrid < 530)) {
          sim.entityFactory.respawnTrafficVehicleInCity(
            car,
            sim.worldX,
            sim.worldZ,
            sim.traffic,
            true,
            sim.headingYaw
          );
        }
      }
    }
    sim.envRig?.urbanLife.reseedDynamicBehindPlayer(sim.worldX, sim.worldZ, sim.headingYaw);

    const diffLabel = getRaceDifficultyProfile(difficulty).label.toUpperCase();
    sim.audio?.playRaceCountdownTone(false);
    showPopup(
      `MIDNIGHT GP · ЭТАП ${session.stageNumber} (${diffLabel})`,
      'magenta',
      autoSwitchedToSport
        ? `${session.totalLaps} круга · Старт P4 · Включён полный газ [M3]`
        : `${session.totalLaps} круга · Старт P4 · На старт!`
    );
  };

  const completeNightMotoRace = (finalState: ActiveMotoRaceState) => {
    const sim = simRef.current;
    const prevProgress = stateRefs.current.raceProgress;
    const summary = computeRaceResultSummary(finalState, prevProgress);
    const prevStageRec = prevProgress.stages[summary.stageId] ?? {
      stageId: summary.stageId,
      bestPlace: null,
      bestTotalTimeSec: null,
      bestLapTimeSec: null,
      podiums: 0,
      wins: 0,
    };

    const nextBestPlace =
      prevStageRec.bestPlace === null
        ? summary.playerRank
        : Math.min(prevStageRec.bestPlace, summary.playerRank);
    const nextBestTime =
      prevStageRec.bestTotalTimeSec === null
        ? summary.totalTimeSec
        : Math.min(prevStageRec.bestTotalTimeSec, summary.totalTimeSec);
    const nextBestLap =
      summary.bestLapSec === null
        ? prevStageRec.bestLapTimeSec
        : prevStageRec.bestLapTimeSec === null
          ? summary.bestLapSec
          : Math.min(prevStageRec.bestLapTimeSec, summary.bestLapSec);

    const unlockedRaw =
      summary.unlockedNextStageNumber !== null
        ? Math.max(prevProgress.unlockedStageNumber, summary.unlockedNextStageNumber)
        : prevProgress.unlockedStageNumber;
    const nextUnlockedStage = Math.max(1, Math.min(5, unlockedRaw)) as 1 | 2 | 3 | 4 | 5;

    const nextRaceProgress: NightMotoRaceProgress = {
      preferredDifficulty: prevProgress.preferredDifficulty,
      unlockedStageNumber: nextUnlockedStage,
      totalRacesEntered: prevProgress.totalRacesEntered + 1,
      totalPodiums: prevProgress.totalPodiums + (summary.isPodium ? 1 : 0),
      totalWins: prevProgress.totalWins + (summary.isWin ? 1 : 0),
      totalPrizeUsd: Math.round((prevProgress.totalPrizeUsd + summary.totalPrizeUsd) * 100) / 100,
      stages: {
        ...prevProgress.stages,
        [summary.stageId]: {
          stageId: summary.stageId,
          bestPlace: nextBestPlace,
          bestTotalTimeSec: nextBestTime,
          bestLapTimeSec: nextBestLap,
          podiums: prevStageRec.podiums + (summary.isPodium ? 1 : 0),
          wins: prevStageRec.wins + (summary.isWin ? 1 : 0),
        },
      },
    };

    stateRefs.current.raceProgress = nextRaceProgress;
    setRaceProgress(nextRaceProgress);

    // Grant XP & Reputation to the 'racer' profession
    const curCareer = stateRefs.current.careerState;
    const prevRacerRec = curCareer.progressByProfession.racer;
    const nextRacerXp = (prevRacerRec?.xp ?? 0) + summary.xpEarned;
    const nextRacerLevel = computeProfessionLevelFromXp(nextRacerXp);
    const ratingPct = Math.max(40, Math.round(100 - (summary.playerRank - 1) * 10));

    const nextCareer: CareerSaveData = {
      ...curCareer,
      nightMotoRace: nextRaceProgress,
      reputation: {
        cityReputation: Math.min(999, (curCareer.reputation.cityReputation ?? 0) + summary.reputationDelta),
        byProfession: {
          ...curCareer.reputation.byProfession,
          racer: Math.min(
            999,
            (curCareer.reputation.byProfession.racer ?? 0) + summary.reputationDelta
          ),
        },
      },
      progressByProfession: {
        ...curCareer.progressByProfession,
        racer: {
          professionId: 'racer',
          xp: nextRacerXp,
          level: nextRacerLevel,
          completedJobs: (prevRacerRec?.completedJobs ?? 0) + 1,
          failedJobs: prevRacerRec?.failedJobs ?? 0,
          cancelledJobs: prevRacerRec?.cancelledJobs ?? 0,
          totalMoneyEarned:
            Math.round(((prevRacerRec?.totalMoneyEarned ?? 0) + summary.totalPrizeUsd) * 100) / 100,
          bestRatingPct: Math.max(prevRacerRec?.bestRatingPct ?? 0, ratingPct),
          lastWorkedAt: Date.now(),
        },
      },
      updatedAt: Date.now(),
    };

    stateRefs.current.careerState = nextCareer;
    lastSyncedCareerRef.current = nextCareer;
    setCareerState(nextCareer);

    const saved = saveManager.update(
      (d) => {
        d.nightMotoRace = nextRaceProgress;
        d.careerState = nextCareer;
        d.tuningCredits = Math.max(
          0,
          Math.round((d.tuningCredits + summary.totalPrizeUsd) * 100) / 100
        );
      },
      true,
      'night_moto_race_completed'
    );
    saveManager.upsertMissionAutosaveSlot(
      `Midnight GP · Этап ${summary.stageNumber} (${summary.playerRank} место)`,
      saved
    );
    setTuningCredits(saved.tuningCredits);

    sim.clearActiveRaceSceneRig?.();
    sim.activeRaceState = null;
    sim.activeRaceTrack = null;
    restorePreRaceRideMode();
    setActiveRaceUi(null);
    gpsLiveRef.current.raceMode = null;

    sim.audio?.playUnlockFanfare();
    stateRefs.current.isRaceResultOpen = true;
    setRaceResultSummary(summary);
  };

  const openTransitRoutePicker = (stopAnchor?: NearestStopAnchor | null) => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    sim.keys = {};
    const resolvedAnchor =
      stopAnchor ??
      (sim.envRig
        ? findNearestCityStop(
            sim.worldX,
            sim.worldZ,
            sim.envRig.urbanLife.busStopZones,
            sim.envRig.urbanLife.marshrutkaStopZones
          )
        : null);
    stateRefs.current.isTransitModalOpen = true;
    setTransitRouteModalAnchor(resolvedAnchor);
  };

  const closeTransitRoutePicker = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    stateRefs.current.isTransitModalOpen = false;
    setTransitRouteModalAnchor(null);
  };

  const restoreBikeFromMarshrutka = (restorePose = true) => {
    const sim = simRef.current;
    const activeShift = stateRefs.current.careerState.activeTransitShift;
    if (restorePose && activeShift) {
      sim.worldX = activeShift.parkedBikeX;
      sim.worldZ = activeShift.parkedBikeZ;
      sim.headingYaw = activeShift.parkedBikeYaw;
    }
    sim.parkedVehicle = null;
    sim.onFootSpeedMps = 0;
    sim.onFootSprinting = false;
    sim.onFootTurnRateRad = 0;
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);
    if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
    sim.superbikeRig?.setRiderMounted?.(true);

    sim.speed = 0;
    sim.parkedLatch = true;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.hp = Math.max(45, sim.hp);
    sim.preparedStopKey = '';
    sim.startedStopExchangeKey = '';
    sim.prevTransitDoorOpen = false;
    sim.transitWaypointIndex = 0;
    sim.transitLastStopIndex = 0;
    if (sim.routeObstacleRig) sim.routeObstacleRig.clear();
    if (sim.entityFactory) sim.entityFactory.clearPlayerRouteSisters(sim.traffic);
    sim.envRig?.urbanLife.cancelMarshrutkaStopExchange();
    stateRefs.current.playerVehicleMode = 'bike';
    stateRefs.current.lastDrivenVehicleMode = 'bike';
    setPlayerVehicleMode('bike');
    sim.isFuelEmpty = sim.bikeFuelLiters <= 0.01;
    setFuelLitersUi(sim.bikeFuelLiters);
    setFuelMaxUi(BIKE_FUEL_MAX_LITERS);
    setIsFuelEmptyUi(sim.isFuelEmpty);
    if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
    if (sim.transitBeaconRig) sim.transitBeaconRig.group.visible = false;
    activateFirstPersonOnBoard('bike');
  };

  const activateFirstPersonOnBoard = (
    kind: 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId | 'on_foot'
  ) => {
    const sim = simRef.current;
    stateRefs.current.cameraMode = CameraMode.Cockpit;
    setCameraMode(CameraMode.Cockpit);
    saveManager.update(
      (d) => {
        d.settings.cameraMode = CameraMode.Cockpit;
      },
      false,
      'auto_cockpit_board'
    );
    sim.vehCamOrbitYaw = 0;
    sim.vehCamOrbitPitch = 0;
    sim.camOrbitDistScale = 1.0;
    sim.vehCamIdleTimer = 0;
    hideAllPlayerVehicleRigs();
    if (kind === 'bike') {
      sim.superbikeRig?.setRiderMounted?.(true);
      if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = true;
      sim.vehicleCockpitManager?.setVisible(null);
    } else if (kind !== 'on_foot') {
      if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = false;
      sim.vehicleCockpitManager?.setVisible(kind as CockpitVehicleKind);
    } else {
      sim.vehicleCockpitManager?.setVisible(null);
    }
  };

  const dismountCurrentVehicle = (): boolean => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.isGameOver ||
      stateRefs.current.isPaused ||
      stateRefs.current.isStoOpen ||
      stateRefs.current.isDealershipOpen ||
      stateRefs.current.isPizzaDispatchOpen ||
      stateRefs.current.isPizzaResultOpen ||
      stateRefs.current.isProfessionsHubOpen ||
      stateRefs.current.isTransitModalOpen ||
      stateRefs.current.isTransitResultOpen ||
      stateRefs.current.isTaxiDispatchOpen ||
      stateRefs.current.isTaxiResultOpen ||
      stateRefs.current.isAutoNpcOpen ||
      stateRefs.current.isGarageFleetOpen ||
      stateRefs.current.isPcBrowserOpen ||
      sim.towPhase !== 'idle' ||
      sim.pizzaParkLock ||
      sim.envRig?.urbanLife.isPizzaCutsceneActive()
    ) {
      return false;
    }
    const curMode = stateRefs.current.playerVehicleMode;
    if (curMode === 'on_foot') return false;

    if (Math.abs(sim.speed) > 18) {
      showPopup('СНИЗЬТЕ СКОРОСТЬ (< 18 КМ/Ч)', 'amber', 'Притормозите, чтобы сойти с транспорта [E]');
      return true;
    }

    sim.audio?.init();
    const isBus = curMode === 'marshrutka';
    const isTaxi = curMode === 'taxi';
    const isOwnedCar = curMode === 'car';
    const isMobility =
      curMode === 'moped' ||
      curMode === 'quad' ||
      curMode === 'escooter' ||
      curMode === 'skateboard';
    sim.parkedVehicle = {
      kind: curMode,
      worldX: sim.worldX,
      worldZ: sim.worldZ,
      headingYaw: sim.headingYaw,
      groundY: sim.groundY,
      routeId: isBus ? stateRefs.current.careerState.activeTransitShift?.routeId : undefined,
      taxiTier: isTaxi ? stateRefs.current.careerState.activeTaxiOrder?.tier : undefined,
      ownedCarId: isOwnedCar ? stateRefs.current.activeOwnedCarId ?? undefined : undefined,
    };

    const rightX = Math.cos(sim.headingYaw);
    const rightZ = -Math.sin(sim.headingYaw);
    const fwdX = -Math.sin(sim.headingYaw);
    const fwdZ = -Math.cos(sim.headingYaw);
    let spawnX = isBus
      ? sim.worldX + rightX * 1.65 + fwdX * 0.25
      : isTaxi || isOwnedCar
        ? sim.worldX - rightX * 1.25 + fwdX * 0.15
        : isMobility
          ? sim.worldX - rightX * 0.85
          : sim.worldX - rightX * 0.95;
    let spawnZ = isBus
      ? sim.worldZ + rightZ * 1.65 + fwdZ * 0.25
      : isTaxi || isOwnedCar
        ? sim.worldZ - rightZ * 1.25 + fwdZ * 0.15
        : isMobility
          ? sim.worldZ - rightZ * 0.85
          : sim.worldZ - rightZ * 0.95;

    const wallRes = resolveCityVenueCollisions(spawnX, spawnZ, 0.42);
    if (wallRes.hit) {
      spawnX = wallRes.resolvedX;
      spawnZ = wallRes.resolvedZ;
    }
    if (sim.envRig) {
      const infraRes = sim.envRig.resolveRoadInfrastructureCollisions(spawnX, spawnZ, 0.42);
      if (infraRes.hit) {
        spawnX = infraRes.resolvedX;
        spawnZ = infraRes.resolvedZ;
      }
      const urbRes = sim.envRig.urbanLife.resolveUrbanStaticCollisions(spawnX, spawnZ, 0.42);
      if (urbRes.hit) {
        spawnX = urbRes.resolvedX;
        spawnZ = urbRes.resolvedZ;
      }
      const autoRes = sim.envRig.autoWorld.resolveCollisions(spawnX, spawnZ, 0.42);
      if (autoRes.hit) {
        spawnX = autoRes.resolvedX;
        spawnZ = autoRes.resolvedZ;
      }
    }

    sim.worldX = spawnX;
    sim.worldZ = spawnZ;
    sim.speed = 0;
    sim.onFootSpeedMps = 0;
    sim.onFootFwdMps = 0;
    sim.onFootLatMps = 0;
    sim.onFootVelX = 0;
    sim.onFootVelZ = 0;
    sim.onFootTurnRateRad = 0;
    sim.onFootSprinting = false;
    sim.camOrbitYaw = sim.headingYaw;
    sim.camOrbitPitch = -0.17;
    sim.vehCamOrbitYaw = 0;
    sim.lateralVel = 0;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.skateSpinYaw = 0;
    sim.skateFlipRoll = 0;
    sim.skateOlliePitch = 0;
    sim.skateGrab01 = 0;
    sim.skateAirTrickName = '';
    sim.skateAirTricksCount = 0;
    sim.skateAirPoints = 0;
    sim.skateGrinding = false;
    setSkateTrickHud(null);
    lastSkateHudKeyRef.current = '';
    sim.parkedLatch = true;
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    sim.touchWheelie = false;

    if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = false;
    sim.vehicleCockpitManager?.setVisible(null);
    if (curMode === 'bike') {
      sim.superbikeRig?.setRiderMounted?.(false);
    } else if (isMobility) {
      sim.playerMobilityRigs[curMode]?.setRiderMounted(false);
    }

    const charRig = sim.ensurePlayerCharacterRig?.();
    if (charRig) {
      const is1st = stateRefs.current.cameraMode !== CameraMode.Chase;
      charRig.setFirstPersonMode(is1st);
      charRig.rootGroup.visible = true;
      charRig.updateLocomotion({
        worldX: sim.worldX,
        groundY: sim.groundY,
        worldZ: sim.worldZ,
        headingYaw: sim.headingYaw,
        signedSpeedMps: 0,
        lateralSpeedMps: 0,
        isRunning: false,
        turnRateRad: 0,
        timeSec: performance.now() * 0.001,
        dt: 0.016,
      });
    }

    stateRefs.current.lastDrivenVehicleMode = curMode;
    stateRefs.current.playerVehicleMode = 'on_foot';
    setPlayerVehicleMode('on_foot');
    setParkedVehicleKind(curMode);
    setNearParkedVehiclePrompt({
      kind: curMode,
      distanceM: isBus ? 1.7 : isTaxi || isOwnedCar ? 1.3 : 1.0,
    });
    setIsSprintingOnFoot(false);
    sim.audio?.playVehicleDismount(isBus || isTaxi || isOwnedCar);
    const kindLabel = isBus
      ? 'маршрутку'
      : isTaxi
        ? 'такси'
        : isOwnedCar
          ? 'автомобиль'
          : isMobility
            ? PERSONAL_MOBILITY_SPECS[curMode].name.toLowerCase()
            : 'байк';
    showPopup(
      'ВЫ ВЫШЛИ ИЗ ТРАНСПОРТА',
      'cyan',
      `Мышь — обзор · WASD — бег 360° · Shift — спринт · Ctrl — присед · Space — прыжок · [E] сесть в ${kindLabel}`
    );
    return true;
  };

  const mountParkedVehicle = (): boolean => {
    const sim = simRef.current;
    if (sim.towPhase !== 'idle') return false;
    if (stateRefs.current.playerVehicleMode !== 'on_foot' || !sim.parkedVehicle) return false;
    const dist = Math.hypot(sim.parkedVehicle.worldX - sim.worldX, sim.parkedVehicle.worldZ - sim.worldZ);
    if (dist > 3.85) return false;

    sim.audio?.init();
    const target = sim.parkedVehicle;
    const isBus = target.kind === 'marshrutka';
    const isTaxi = target.kind === 'taxi';
    const isOwnedCar = target.kind === 'car';
    const isMobility =
      target.kind === 'moped' ||
      target.kind === 'quad' ||
      target.kind === 'escooter' ||
      target.kind === 'skateboard';

    sim.worldX = target.worldX;
    sim.worldZ = target.worldZ;
    sim.headingYaw = target.headingYaw;
    sim.groundY = target.groundY;
    sim.speed = 0;
    sim.onFootSpeedMps = 0;
    sim.onFootFwdMps = 0;
    sim.onFootLatMps = 0;
    sim.onFootVelX = 0;
    sim.onFootVelZ = 0;
    sim.onFootTurnRateRad = 0;
    sim.onFootSprinting = false;
    sim.onFootJumpY = 0;
    sim.onFootJumpVelY = 0;
    sim.onFootGrounded = true;
    sim.onFootCrouch01 = 0;
    sim.onFootLandingImpact = 0;
    sim.vehCamOrbitYaw = 0;
    sim.vehCamOrbitPitch = -0.14;
    sim.vehCamIdleTimer = 0;
    sim.touchJumpPending = false;
    sim.touchCrouch = false;
    sim.lateralVel = 0;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.parkedLatch = true;
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    sim.touchWheelie = false;

    sim.parkedVehicle = null;
    if (sim.playerCharacterRig) {
      sim.playerCharacterRig.rootGroup.visible = false;
    }
    if (sim.superbikeRig) sim.superbikeRig.rootGroup.visible = false;
    if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = false;
    if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
    if (sim.playerTaxiRig) sim.playerTaxiRig.rootGroup.visible = false;
    if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
    for (const mKey of PERSONAL_MOBILITY_ORDER) {
      const mRig = sim.playerMobilityRigs[mKey];
      if (mRig) mRig.rootGroup.visible = false;
    }

    const cam = stateRefs.current.cameraMode;
    if (isBus) {
      if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = true;
    } else if (isTaxi) {
      const taxiTier =
        target.taxiTier || stateRefs.current.careerState.activeTaxiOrder?.tier || 'economy';
      const taxiRig = sim.ensurePlayerTaxiRig?.(taxiTier);
      if (taxiRig) {
        taxiRig.setTier(taxiTier);
        taxiRig.rootGroup.visible = true;
      }
    } else if (isOwnedCar) {
      const carObj =
        stateRefs.current.autoBusiness.ownedCars.find(
          (c) => c.id === (target.ownedCarId || stateRefs.current.activeOwnedCarId)
        ) || stateRefs.current.autoBusiness.ownedCars[0];
      if (carObj) {
        stateRefs.current.activeOwnedCarId = carObj.id;
        setActiveOwnedCarId(carObj.id);
        sim.ensurePlayerCarRig?.(carObj);
        if (sim.playerCarRoot) sim.playerCarRoot.visible = true;
      }
    } else if (isMobility) {
      const mRig = sim.ensurePlayerMobilityRig?.(target.kind as PersonalMobilityId);
      if (mRig) {
        mRig.setRiderMounted(true);
        mRig.rootGroup.visible = true;
      }
    } else {
      sim.superbikeRig?.setRiderMounted?.(true);
      if (sim.superbikeRig) sim.superbikeRig.rootGroup.visible = cam === CameraMode.Chase;
      if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = cam === CameraMode.Cockpit;
    }

    if (target.kind === 'bike' || target.kind === 'moped' || target.kind === 'quad') {
      const curApp = stateRefs.current.playerAppearance;
      if (curApp.hatId !== 'moto_helmet') {
        if (curApp.hatId !== 'none') {
          lastWornHeadwearRef.current = curApp.hatId;
        }
        applyPlayerAppearance({ ...curApp, hatId: 'moto_helmet' }, 'bike_mount_helmet');
      }
    }

    const mountFuel = isTaxi
      ? sim.taxiFuelLiters
      : isBus
        ? sim.marshrutkaFuelLiters
        : isOwnedCar
          ? (stateRefs.current.activeOwnedCarId
              ? (sim.ownedCarFuelMap[stateRefs.current.activeOwnedCarId] ?? 48)
              : 48)
          : target.kind === 'quad'
            ? sim.quadFuelLiters
            : target.kind === 'moped'
              ? sim.mopedFuelLiters
              : target.kind === 'escooter' || target.kind === 'skateboard'
                ? 100
                : sim.bikeFuelLiters;
    const mountMaxFuel = isTaxi
      ? TAXI_FUEL_MAX_LITERS
      : isBus
        ? MARSHRUTKA_FUEL_MAX_LITERS
        : isOwnedCar
          ? 56
          : target.kind === 'quad'
            ? 20
            : target.kind === 'moped'
              ? 12
              : target.kind === 'escooter' || target.kind === 'skateboard'
                ? 100
                : BIKE_FUEL_MAX_LITERS;
    sim.isFuelEmpty =
      target.kind !== 'escooter' &&
      target.kind !== 'skateboard' &&
      mountFuel <= 0.01;
    setFuelLitersUi(mountFuel);
    setFuelMaxUi(mountMaxFuel);
    setIsFuelEmptyUi(sim.isFuelEmpty);

    stateRefs.current.playerVehicleMode = target.kind;
    stateRefs.current.lastDrivenVehicleMode = target.kind;
    setPlayerVehicleMode(target.kind);
    activateFirstPersonOnBoard(target.kind);
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);
    setIsSprintingOnFoot(false);
    setIsCrouchingOnFoot(false);
    sim.audio?.playVehicleMount(isBus || isTaxi || isOwnedCar);
    showPopup(
      isBus
        ? 'ВЫ ВЕРНУЛИСЬ В МАРШРУТКУ'
        : isTaxi
          ? 'ВЫ ВЕРНУЛИСЬ В ТАКСИ'
          : isOwnedCar
            ? 'ВЫ СЕЛИ В АВТОМОБИЛЬ'
            : isMobility
              ? `ВЫ ВСТАЛИ НА ${PERSONAL_MOBILITY_SPECS[target.kind as PersonalMobilityId].name.toUpperCase()}`
              : 'ВЫ СЕЛИ НА МОТОЦИКЛ',
      'cyan',
      isBus || isTaxi || isOwnedCar
        ? '[W] — движение · [E] — выйти'
        : target.kind === 'skateboard'
          ? '[W] разгон · [Space] Олли · [Q/R] флипы · [Shift] Грэб · [E] сойти'
          : '[W] — движение · [E] — выйти (шлем останется, [Y] снять)'
    );
    return true;
  };

  const openWardrobeModal = () => {
    const sim = simRef.current;
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    stateRefs.current.seatedFurnitureId = null;
    if (stateRefs.current.playerLocation === 'interior') {
      if (stateRefs.current.interiorKind === 'dacha') {
        sim.worldX = 5.45;
        sim.worldZ = -4.95;
        sim.groundY = 3.2;
        sim.headingYaw = -Math.PI / 2;
      } else {
        sim.worldX = -4.72;
        sim.worldZ = -1.1;
        sim.groundY = 9.6;
        sim.headingYaw = Math.PI / 2;
      }
      sim.onFootSpeedMps = 0;
      sim.onFootTurnRateRad = 0;
      sim.interiorCamPos = null;
    }
    stateRefs.current.isWardrobeOpen = true;
    setIsWardrobeOpen(true);
  };

  const closeWardrobeModal = () => {
    simRef.current.interiorCamPos = null;
    stateRefs.current.isWardrobeOpen = false;
    setIsWardrobeOpen(false);
  };

  const openSmartHomeModal = () => {
    simRef.current.keys = {};
    simRef.current.touchGas = false;
    simRef.current.touchBrake = false;
    simRef.current.touchBoost = false;
    const activeRig =
      stateRefs.current.interiorKind === 'dacha'
        ? simRef.current.playerDachaRig
        : simRef.current.playerApartmentRig;
    const currentSmart = activeRig?.getSmartHomeState();
    if (currentSmart) {
      setSmartHomeState(currentSmart);
    }
    stateRefs.current.isSmartHomeOpen = true;
    setIsSmartHomeOpen(true);
  };

  const closeSmartHomeModal = () => {
    stateRefs.current.isSmartHomeOpen = false;
    setIsSmartHomeOpen(false);
  };

  const applyPlayerAppearance = (next: PlayerAppearanceConfig, reason: string) => {
    stateRefs.current.playerAppearance = next;
    setPlayerAppearance(next);
    simRef.current.playerCharacterRig?.setAppearance(next);
    simRef.current.playerApartmentRig?.setShowcaseAppearance(next);
    simRef.current.playerDachaRig?.setShowcaseAppearance(next);
    saveManager.update(
      (d) => {
        d.playerAppearance = next;
      },
      true,
      reason
    );
  };

  const handleSelectHat = (hatId: PlayerHatId) => {
    simRef.current.audio?.playSmartHomeClick();
    if (hatId !== 'none') {
      lastWornHeadwearRef.current = hatId;
    }
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      hatId,
    };
    applyPlayerAppearance(next, 'wardrobe_hat_changed');
  };

  const handleSelectGlasses = (glassesId: PlayerGlassesId) => {
    simRef.current.audio?.playSmartHomeClick();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      glassesId,
    };
    applyPlayerAppearance(next, 'wardrobe_glasses_changed');
  };

  const handleSelectShirt = (shirtId: PlayerShirtId) => {
    simRef.current.audio?.playSmartHomeClick();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      shirtId,
    };
    applyPlayerAppearance(next, 'wardrobe_shirt_changed');
  };

  const handleSelectPants = (pantsId: PlayerPantsId) => {
    simRef.current.audio?.playSmartHomeClick();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      pantsId,
    };
    applyPlayerAppearance(next, 'wardrobe_pants_changed');
  };

  const handleSelectBelt = (beltId: PlayerBeltId) => {
    simRef.current.audio?.playSmartHomeClick();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      beltId,
    };
    applyPlayerAppearance(next, 'wardrobe_belt_changed');
  };

  const handleSelectBag = (bagId: PlayerBagId) => {
    const sim = simRef.current;
    sim.audio?.playSmartHomeClick();
    if (sim.droppedBag?.active) {
      sim.droppedBag = null;
      if (sim.droppedBagRig) {
        sim.droppedBagRig.rootGroup.visible = false;
      }
      lastDroppedBagKeyRef.current = '';
      setDroppedBagUi(null);
    }
    sim.playerCharacterRig?.setBagCarried(true);
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      bagId,
    };
    applyPlayerAppearance(next, 'wardrobe_bag_changed');
  };

  const handleSelectShoes = (shoesId: PlayerShoesId) => {
    simRef.current.audio?.playSmartHomeClick();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      shoesId,
    };
    applyPlayerAppearance(next, 'wardrobe_shoes_changed');
  };

  const handleSelectWatch = (watchId: PlayerWatchId) => {
    simRef.current.audio?.playSmartHomeClick();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      watchId,
    };
    applyPlayerAppearance(next, 'wardrobe_watch_changed');
  };

  const handleSelectChain = (chainId: PlayerChainId) => {
    simRef.current.audio?.playSmartHomeClick();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      chainId,
    };
    applyPlayerAppearance(next, 'wardrobe_chain_changed');
  };

  const handleApplyPerfume = (perfumeId: Exclude<PlayerPerfumeId, 'none'>) => {
    simRef.current.audio?.playPerfumeSpray();
    const next: PlayerAppearanceConfig = {
      ...stateRefs.current.playerAppearance,
      perfumeId,
    };
    applyPlayerAppearance(next, 'wardrobe_perfume_applied');
    simRef.current.hp = Math.min(100, simRef.current.hp + 10);
    setHp(Math.round(simRef.current.hp));
    const perfumeSpec = PLAYER_PERFUMES.find((p) => p.id === perfumeId);
    showPopupRef.current(
      `АРОМАТ: ${(perfumeSpec?.name || 'ПАРФЮМ').toUpperCase()}`,
      'magenta',
      '+10% СВЕЖЕСТИ И ЗДОРОВЬЯ'
    );
  };

  const toggleHeadwearHotkey = () => {
    const st = stateRefs.current;
    if (
      st.screenMode !== 'highway' ||
      st.isGameOver ||
      st.isPaused ||
      st.isIntercomOpen ||
      st.isCityMapOpen ||
      st.isWardrobeOpen ||
      st.isSmartHomeOpen ||
      st.isStoOpen ||
      st.isDealershipOpen ||
      st.isPizzaDispatchOpen ||
      st.isPizzaResultOpen ||
      st.isProfessionsHubOpen ||
      st.isTransitModalOpen ||
      st.isTransitResultOpen
    ) {
      return;
    }
    const sim = simRef.current;
    sim.audio?.init();
    if (st.playerVehicleMode === 'bike') {
      showPopupRef.current(
        'ШЛЕМ ЗАСТЁГНУТ В ПОЕЗДКЕ',
        'cyan',
        'Остановитесь и сойдите с мотоцикла [E], затем нажмите [Y]'
      );
      return;
    }
    const cur = st.playerAppearance;
    sim.audio?.playSmartHomeClick();
    if (cur.hatId !== 'none') {
      lastWornHeadwearRef.current = cur.hatId;
      const wasHelmet = cur.hatId === 'moto_helmet';
      applyPlayerAppearance({ ...cur, hatId: 'none' }, 'hotkey_headwear_removed');
      showPopupRef.current(
        wasHelmet ? 'МОТОШЛЕМ СНЯТ' : 'КЕПКА СНЯТА',
        'cyan',
        'Нажмите [Y], чтобы надеть обратно'
      );
    } else {
      const restoreHat = lastWornHeadwearRef.current || 'moto_helmet';
      const hatSpec = PLAYER_HATS.find((h) => h.id === restoreHat);
      const isHelmet = restoreHat === 'moto_helmet';
      applyPlayerAppearance({ ...cur, hatId: restoreHat }, 'hotkey_headwear_worn');
      showPopupRef.current(
        isHelmet ? 'МОТОШЛЕМ НАДЕТ' : `НАДЕТА: ${(hatSpec?.name || 'КЕПКА').toUpperCase()}`,
        'cyan',
        '[Y] — снять головной убор'
      );
    }
  };

  const toggleDropOrPickupBagHotkey = () => {
    const st = stateRefs.current;
    if (
      st.screenMode !== 'highway' ||
      st.isGameOver ||
      st.isPaused ||
      st.isIntercomOpen ||
      st.isCityMapOpen ||
      st.isWardrobeOpen ||
      st.isSmartHomeOpen ||
      st.isStoOpen ||
      st.isDealershipOpen ||
      st.isPizzaDispatchOpen ||
      st.isPizzaResultOpen ||
      st.isProfessionsHubOpen ||
      st.isTransitModalOpen ||
      st.isTransitResultOpen
    ) {
      return;
    }
    const sim = simRef.current;
    sim.audio?.init();
    if (st.playerVehicleMode !== 'on_foot') {
      showPopupRef.current(
        'СУМОЧКА ТОЛЬКО ПЕШКОМ',
        'amber',
        'Сойдите с транспорта [E], чтобы поставить или взять сумку [Z]'
      );
      return;
    }

    const curLoc = st.playerLocation;
    const dropped = sim.droppedBag;
    if (dropped && dropped.active) {
      const sameLocation = dropped.location === curLoc;
      const dist = Math.hypot(dropped.worldX - sim.worldX, dropped.worldZ - sim.worldZ);
      if (sameLocation && dist <= 2.85) {
        const pickedBagId = dropped.bagId;
        sim.droppedBag = null;
        if (sim.droppedBagRig) {
          sim.droppedBagRig.rootGroup.visible = false;
        }
        sim.playerCharacterRig?.setBagCarried(true);
        if (st.playerAppearance.bagId !== pickedBagId) {
          applyPlayerAppearance({ ...st.playerAppearance, bagId: pickedBagId }, 'bag_picked_up');
        }
        lastDroppedBagKeyRef.current = '';
        setDroppedBagUi(null);
        sim.audio?.playSmartHomeClick();
        const bagSpec = PLAYER_BAGS.find((b) => b.id === pickedBagId);
        showPopupRef.current(
          `СУМОЧКА ВЗЯТА: ${(bagSpec?.name || 'СУМКА').toUpperCase()}`,
          'cyan',
          '[Z] — поставить рядом'
        );
      } else {
        showPopupRef.current(
          'СУМОЧКА ОСТАВЛЕНА',
          'amber',
          sameLocation
            ? `Подойдите ближе к сумочке (~${dist.toFixed(1)} м) и нажмите [Z]`
            : dropped.location === 'interior'
              ? 'Сумочка оставлена дома в квартире №42'
              : 'Сумочка оставлена на улице в городе'
        );
      }
      return;
    }

    const curBagId = st.playerAppearance.bagId;
    if (curBagId === 'none') {
      showPopupRef.current(
        'СУМОЧКА НЕ ВЫБРАНА',
        'amber',
        'Выберите слинг, барсетку, мессенджер или мини-рюкзак в гардеробе дома'
      );
      return;
    }

    const rightX = Math.cos(sim.headingYaw);
    const rightZ = -Math.sin(sim.headingYaw);
    const fwdX = -Math.sin(sim.headingYaw);
    const fwdZ = -Math.cos(sim.headingYaw);
    const dropX = sim.worldX + rightX * 0.42 + fwdX * 0.24;
    const dropZ = sim.worldZ + rightZ * 0.42 + fwdZ * 0.24;
    const dropY = sim.groundY;
    const dropYaw = sim.headingYaw + 0.28;

    const dbRig = sim.ensureDroppedBagRig?.();
    if (dbRig) {
      dbRig.setBagId(curBagId);
      dbRig.setMode('dropped');
      dbRig.rootGroup.position.set(dropX, dropY, dropZ);
      dbRig.rootGroup.rotation.set(0, dropYaw, 0);
      dbRig.rootGroup.visible = true;
    }
    sim.droppedBag = {
      active: true,
      bagId: curBagId,
      location: curLoc,
      worldX: dropX,
      groundY: dropY,
      worldZ: dropZ,
      yaw: dropYaw,
    };
    sim.playerCharacterRig?.setBagCarried(false);
    sim.audio?.playSmartHomeClick();
    const bagSpec = PLAYER_BAGS.find((b) => b.id === curBagId);
    showPopupRef.current(
      `СУМОЧКА ПОСТАВЛЕНА: ${(bagSpec?.name || 'СУМКА').toUpperCase()}`,
      'cyan',
      'Подойдите и нажмите [Z], чтобы забрать с собой'
    );
  };

  const getInteriorAudioCallbacks = (): InteriorAudioCallbacks => ({
    onDoorOpenClose: (isOpen) => simRef.current.audio?.playDoorOpenClose(isOpen),
    onDoorbell: () => simRef.current.audio?.playDoorbell(),
    onElevatorChime: () => simRef.current.audio?.playElevatorChime(),
    onFridgeDoor: (isOpen) => simRef.current.audio?.playFridgeDoor(isOpen),
    onWaterTap: (active) => simRef.current.audio?.playWaterTap(active),
    onAlarmRing: () => simRef.current.audio?.playAlarmRing(),
    onMicrowaveBeep: () => simRef.current.audio?.playMicrowaveBeep(),
    onSmartHomeClick: () => simRef.current.audio?.playSmartHomeClick(),
    onOpenWardrobe: () => openWardrobeModal(),
    onOpenSmartHome: () => openSmartHomeModal(),
    onToast: (msg) => showPopupRef.current(msg, 'cyan'),
    onHeal: (amount, msg) => {
      simRef.current.hp = Math.min(100, simRef.current.hp + amount);
      setHp(Math.round(simRef.current.hp));
      showPopupRef.current(msg, 'amber', `+${amount}% ЗДОРОВЬЯ`);
    },
    onSaveHomeProgress: () => {
      const isDacha = stateRefs.current.interiorKind === 'dacha';
      const saved = saveManager.update(
        (d) => {
          d.selectedBike = stateRefs.current.bikeId;
          d.missionState = stateRefs.current.missionState;
          d.pizzaState = stateRefs.current.pizzaState;
          d.careerState = stateRefs.current.careerState;
          d.autoBusiness = {
            ...stateRefs.current.autoBusiness,
            activePlayerCarId: stateRefs.current.activeOwnedCarId,
          };
          d.playerAppearance = stateRefs.current.playerAppearance;
          d.bikeFuelLiters = Number(simRef.current.bikeFuelLiters.toFixed(2));
          d.marshrutkaFuelLiters = Number(simRef.current.marshrutkaFuelLiters.toFixed(2));
          d.taxiFuelLiters = Number(simRef.current.taxiFuelLiters.toFixed(2));
          if (stateRefs.current.screenMode === 'highway') {
            d.bestDistance = Math.max(d.bestDistance, Math.floor(simRef.current.distance));
          }
        },
        true,
        isDacha ? 'dacha_sleep_save' : 'apartment_sleep'
      );
      saveManager.upsertMissionAutosaveSlot(
        isDacha ? 'Загородная дача на окраине' : 'Дом №12 · Кв. 42',
        saved
      );
      setHasSavedProgress(true);
      simRef.current.audio?.playUnlockFanfare();
      showPopupRef.current(
        isDacha ? 'ИГРА СОХРАНЕНА НА ДАЧЕ' : 'ИГРА СОХРАНЕНА ДОМА',
        'amber',
        isDacha ? 'Загородная дача · Все машины в сохранности' : PLAYER_HOME_ANCHOR.addressLabel
      );
    },
  });

  const handleSmartHomeToggle = (key: SmartHomeToggleKey) => {
    const activeRig =
      stateRefs.current.interiorKind === 'dacha'
        ? simRef.current.playerDachaRig
        : simRef.current.playerApartmentRig;
    const nextState = activeRig?.setSmartHomeSetting(key, getInteriorAudioCallbacks());
    if (nextState) {
      setSmartHomeState(nextState);
      simRef.current.envRig?.setInteriorDarkMode(!nextState.daylightOn);
    }
  };

  const openIntercomModal = (): boolean => {
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.playerVehicleMode !== 'on_foot' ||
      stateRefs.current.playerLocation !== 'street'
    ) {
      return false;
    }
    simRef.current.keys = {};
    simRef.current.touchGas = false;
    simRef.current.touchBrake = false;
    simRef.current.touchBoost = false;
    stateRefs.current.isIntercomOpen = true;
    setIsIntercomOpen(true);
    return true;
  };

  const closeIntercomModal = () => {
    stateRefs.current.isIntercomOpen = false;
    setIsIntercomOpen(false);
  };

  const enterPlayerHomeBuilding = () => {
    const sim = simRef.current;
    sim.audio?.init();
    closeIntercomModal();

    sim.streetReturnPose = {
      worldX: sim.worldX,
      worldZ: sim.worldZ,
      headingYaw: sim.headingYaw,
      groundY: sim.groundY,
    };

    sim.envRig?.urbanLife.setPlayerHomeDoorOpen(true);
    sim.envRig?.setInteriorMode(true);
    sim.traffic.forEach((c) => {
      c.group.visible = false;
    });
    sim.orbs.forEach((o) => {
      o.group.visible = false;
    });
    if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = false;
    if (sim.superbikeRig) sim.superbikeRig.rootGroup.visible = false;
    if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
    if (sim.playerTaxiRig) sim.playerTaxiRig.rootGroup.visible = false;
    if (sim.transitBeaconRig) sim.transitBeaconRig.group.visible = false;
    if (sim.taxiBeaconRig) sim.taxiBeaconRig.group.visible = false;
    if (sim.pizzaBeaconRig) sim.pizzaBeaconRig.group.visible = false;
    if (sim.customBeaconRig) sim.customBeaconRig.group.visible = false;
    if (sim.wayfinderArrowRig) sim.wayfinderArrowRig.group.visible = false;
    sim.routeObstacleRig?.clear();

    if (sim.playerDachaRig) {
      sim.playerDachaRig.rootGroup.visible = false;
    }
    const aptRig = sim.playerApartmentRig;
    if (aptRig) {
      aptRig.rootGroup.visible = true;
      const pose = aptRig.getSpawnPoseAtLobby();
      sim.worldX = pose.x;
      sim.groundY = pose.y;
      sim.worldZ = pose.z;
      sim.headingYaw = pose.yaw;
      const shState = aptRig.getSmartHomeState();
      setSmartHomeState(shState);
      sim.envRig?.setInteriorDarkMode(!shState.daylightOn);
    } else if (sim.ensurePlayerApartmentRig) {
      showPopup('ЗАГРУЗКА КВАРТИРЫ...', 'cyan', 'Подготовка 3D-интерьера');
      void sim.ensurePlayerApartmentRig().then((loadedRig) => {
        if (!loadedRig || stateRefs.current.playerLocation !== 'interior' || stateRefs.current.interiorKind !== 'apartment') return;
        loadedRig.rootGroup.visible = true;
        const pose = loadedRig.getSpawnPoseAtLobby();
        sim.worldX = pose.x;
        sim.groundY = pose.y;
        sim.worldZ = pose.z;
        sim.headingYaw = pose.yaw;
        const shState = loadedRig.getSmartHomeState();
        setSmartHomeState(shState);
        sim.envRig?.setInteriorDarkMode(!shState.daylightOn);
      });
    }

    sim.onFootSpeedMps = 0;
    sim.onFootFwdMps = 0;
    sim.onFootLatMps = 0;
    sim.onFootVelX = 0;
    sim.onFootVelZ = 0;
    sim.onFootTurnRateRad = 0;
    sim.onFootSprinting = false;
    sim.camOrbitYaw = sim.headingYaw;
    sim.camOrbitPitch = -0.15;
    sim.onFootJumpY = 0;
    sim.onFootJumpVelY = 0;
    sim.onFootGrounded = true;
    sim.onFootCrouch01 = 0;
    sim.onFootLandingImpact = 0;
    sim.touchJumpPending = false;
    sim.touchCrouch = false;
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    sim.interiorCamPos = null;
    stateRefs.current.seatedFurnitureId = null;

    stateRefs.current.interiorKind = 'apartment';
    setInteriorKind('apartment');
    stateRefs.current.playerLocation = 'interior';
    setPlayerLocation('interior');
    setNearHomePorchPrompt(false);
    lastNearHomeKeyRef.current = false;
    sim.audio?.playDoorOpenClose(true);
    showPopup(
      `ПОДЪЕЗД №${PLAYER_HOME_ANCHOR.porchNumber} · ${PLAYER_HOME_ANCHOR.buildingNumber}`,
      'cyan',
      `Лифт и лестница на ${PLAYER_HOME_ANCHOR.floorNumber} этаж · Ваша Кв. ${PLAYER_HOME_ANCHOR.apartmentNumber}`
    );
  };

  const enterPlayerDachaBuilding = () => {
    const sim = simRef.current;
    sim.audio?.init();
    closeIntercomModal();

    sim.streetReturnPose = {
      worldX: sim.worldX,
      worldZ: sim.worldZ,
      headingYaw: sim.headingYaw,
      groundY: sim.groundY,
    };

    sim.envRig?.setInteriorMode(true);
    sim.traffic.forEach((c) => {
      c.group.visible = false;
    });
    sim.orbs.forEach((o) => {
      o.group.visible = false;
    });
    if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = false;
    if (sim.superbikeRig) sim.superbikeRig.rootGroup.visible = false;
    if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
    if (sim.playerTaxiRig) sim.playerTaxiRig.rootGroup.visible = false;
    if (sim.transitBeaconRig) sim.transitBeaconRig.group.visible = false;
    if (sim.taxiBeaconRig) sim.taxiBeaconRig.group.visible = false;
    if (sim.pizzaBeaconRig) sim.pizzaBeaconRig.group.visible = false;
    if (sim.customBeaconRig) sim.customBeaconRig.group.visible = false;
    if (sim.wayfinderArrowRig) sim.wayfinderArrowRig.group.visible = false;
    sim.routeObstacleRig?.clear();

    if (sim.playerApartmentRig) {
      sim.playerApartmentRig.rootGroup.visible = false;
    }
    const dachaRig = sim.playerDachaRig;
    if (dachaRig) {
      dachaRig.rootGroup.visible = true;
      const pose = dachaRig.getSpawnPoseAtLobby();
      sim.worldX = pose.x;
      sim.groundY = pose.y;
      sim.worldZ = pose.z;
      sim.headingYaw = pose.yaw;
      const shState = dachaRig.getSmartHomeState();
      setSmartHomeState(shState);
      sim.envRig?.setInteriorDarkMode(!shState.daylightOn);
    } else if (sim.ensurePlayerDachaRig) {
      showPopup('ЗАГРУЗКА ДАЧИ...', 'cyan', 'Подготовка 3D-интерьера');
      void sim.ensurePlayerDachaRig().then((loadedRig) => {
        if (!loadedRig || stateRefs.current.playerLocation !== 'interior' || stateRefs.current.interiorKind !== 'dacha') return;
        loadedRig.rootGroup.visible = true;
        const pose = loadedRig.getSpawnPoseAtLobby();
        sim.worldX = pose.x;
        sim.groundY = pose.y;
        sim.worldZ = pose.z;
        sim.headingYaw = pose.yaw;
        const shState = loadedRig.getSmartHomeState();
        setSmartHomeState(shState);
        sim.envRig?.setInteriorDarkMode(!shState.daylightOn);
      });
    }

    sim.onFootSpeedMps = 0;
    sim.onFootFwdMps = 0;
    sim.onFootLatMps = 0;
    sim.onFootVelX = 0;
    sim.onFootVelZ = 0;
    sim.onFootTurnRateRad = 0;
    sim.onFootSprinting = false;
    sim.camOrbitYaw = sim.headingYaw;
    sim.camOrbitPitch = -0.15;
    sim.onFootJumpY = 0;
    sim.onFootJumpVelY = 0;
    sim.onFootGrounded = true;
    sim.onFootCrouch01 = 0;
    sim.onFootLandingImpact = 0;
    sim.touchJumpPending = false;
    sim.touchCrouch = false;
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    sim.interiorCamPos = null;
    stateRefs.current.seatedFurnitureId = null;

    stateRefs.current.interiorKind = 'dacha';
    setInteriorKind('dacha');
    stateRefs.current.playerLocation = 'interior';
    setPlayerLocation('interior');
    setNearHomePorchPrompt(false);
    lastNearHomeKeyRef.current = false;
    sim.audio?.playDoorOpenClose(true);
    showPopup(
      'ЗАГОРОДНАЯ ДАЧА',
      'amber',
      'Каминная, кедровая баня, кухня и спальня-лофт'
    );
  };

  const exitPlayerHomeBuilding = () => {
    const sim = simRef.current;
    const wasDacha = stateRefs.current.interiorKind === 'dacha';
    sim.audio?.init();
    if (sim.playerApartmentRig) {
      sim.playerApartmentRig.rootGroup.visible = false;
    }
    if (sim.playerDachaRig) {
      sim.playerDachaRig.rootGroup.visible = false;
    }
    sim.envRig?.setInteriorMode(false);
    sim.envRig?.setInteriorDarkMode(false);
    sim.envRig?.urbanLife.setPlayerHomeDoorOpen(false);

    const ret = sim.streetReturnPose;
    if (ret) {
      sim.worldX = ret.worldX;
      sim.worldZ = ret.worldZ;
      sim.headingYaw = ret.headingYaw;
      sim.groundY = ret.groundY;
    } else if (wasDacha) {
      sim.worldX = DACHA_ENTRANCE_ANCHOR.porchWorldX;
      sim.worldZ = DACHA_ENTRANCE_ANCHOR.porchWorldZ;
      sim.headingYaw = DACHA_ENTRANCE_ANCHOR.facingYaw;
      sim.groundY = 0.25;
    } else {
      sim.worldX = PLAYER_HOME_ANCHOR.porchWorldX;
      sim.worldZ = PLAYER_HOME_ANCHOR.porchWorldZ - 0.6;
      sim.headingYaw = 0;
      sim.groundY = 0.16;
    }

    const activeTransit = stateRefs.current.careerState.activeTransitShift;
    if (activeTransit) {
      sim.routeObstacleRig?.syncRouteObstacles(activeTransit.obstacles || []);
    }

    sim.onFootSpeedMps = 0;
    sim.onFootFwdMps = 0;
    sim.onFootLatMps = 0;
    sim.onFootVelX = 0;
    sim.onFootVelZ = 0;
    sim.onFootTurnRateRad = 0;
    sim.onFootSprinting = false;
    sim.camOrbitYaw = sim.headingYaw;
    sim.camOrbitPitch = -0.17;
    sim.onFootJumpY = 0;
    sim.onFootJumpVelY = 0;
    sim.onFootGrounded = true;
    sim.onFootCrouch01 = 0;
    sim.onFootLandingImpact = 0;
    sim.touchJumpPending = false;
    sim.touchCrouch = false;
    sim.keys = {};
    sim.interiorCamPos = null;
    stateRefs.current.seatedFurnitureId = null;

    stateRefs.current.playerLocation = 'street';
    setPlayerLocation('street');
    setInteriorPrompt(null);
    lastInteriorPromptKeyRef.current = '';
    setElevatorUiState(null);
    lastElevatorKeyRef.current = '';
    sim.audio?.playDoorOpenClose(false);
    showPopup(
      wasDacha ? 'ВЫ ВЫШЛИ НА УЧАСТОК ДАЧИ' : 'ВЫ ВЫШЛИ НА УЛИЦУ',
      wasDacha ? 'amber' : 'cyan',
      wasDacha ? 'Загородная дача и боксы гаража' : PLAYER_HOME_ANCHOR.addressLabel
    );
  };

  const openCityMap = () => {
    if (stateRefs.current.screenMode !== 'highway' || stateRefs.current.isGameOver) return;
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    simRef.current.keys = {};
    stateRefs.current.isCityMapOpen = true;
    setIsCityMapOpen(true);
  };

  const closeCityMap = () => {
    stateRefs.current.isCityMapOpen = false;
    setIsCityMapOpen(false);
  };

  const selectElevatorFloor = (floor: 1 | 2 | 3 | 4) => {
    if (stateRefs.current.interiorKind !== 'apartment') return;
    simRef.current.playerApartmentRig?.selectElevatorFloor(floor, getInteriorAudioCallbacks());
  };

  const syncGpsLiveToTarget = (
    target: { worldX: number; worldZ: number; label: string } | null
  ) => {
    const sim = simRef.current;
    const interiorExitAnchor =
      stateRefs.current.interiorKind === 'dacha' ? DACHA_ENTRANCE_ANCHOR : PLAYER_HOME_ANCHOR;
    const mapX =
      stateRefs.current.playerLocation === 'interior'
        ? interiorExitAnchor.porchWorldX
        : sim.worldX;
    const mapZ =
      stateRefs.current.playerLocation === 'interior'
        ? interiorExitAnchor.porchWorldZ
        : sim.worldZ;
    const surfNow = queryCitySurface(mapX, mapZ, sim.headingYaw);
    const activeShift =
      stateRefs.current.playerVehicleMode === 'marshrutka'
        ? stateRefs.current.careerState.activeTransitShift
        : null;
    const activeTaxi =
      stateRefs.current.careerState.activeTaxiOrder &&
      (stateRefs.current.playerVehicleMode === 'taxi' || sim.parkedVehicle?.kind === 'taxi')
        ? stateRefs.current.careerState.activeTaxiOrder
        : null;
    const activePizza =
      activeShift || activeTaxi ? null : getActivePizzaTargetWorld(stateRefs.current.pizzaState);

    if (!target) {
      gpsLiveRef.current.customTargetActive = false;
      gpsLiveRef.current.customTargetLabel = null;
      gpsLiveRef.current.homeTargetActive = false;
      if (!activeShift && !activeTaxi && !activePizza) {
        const g = computeDynamicGpsGuidance(
          mapX,
          mapZ,
          sim.headingYaw,
          surfNow.activeAxis,
          sim.gpsTargetIx,
          sim.gpsTargetIz
        );
        gpsLiveRef.current.cornerWorldX = g.cornerWorldX;
        gpsLiveRef.current.cornerWorldZ = g.cornerWorldZ;
        gpsLiveRef.current.waypointWorldX = g.waypointWorldX;
        gpsLiveRef.current.waypointWorldZ = g.waypointWorldZ;
        gpsLiveRef.current.missionTargetActive = false;
      }
      return;
    }

    const isHomeWp =
      Math.hypot(
        target.worldX - PLAYER_HOME_ANCHOR.approachWorldX,
        target.worldZ - PLAYER_HOME_ANCHOR.approachWorldZ
      ) < 16 ||
      Math.hypot(
        target.worldX - PLAYER_HOME_ANCHOR.porchWorldX,
        target.worldZ - PLAYER_HOME_ANCHOR.porchWorldZ
      ) < 16;
    const g = computeDynamicGpsGuidanceToWorld(
      mapX,
      mapZ,
      sim.headingYaw,
      surfNow.activeAxis,
      target.worldX,
      target.worldZ
    );
    gpsLiveRef.current.playerWorldX = mapX;
    gpsLiveRef.current.playerWorldZ = mapZ;
    gpsLiveRef.current.cornerWorldX = g.cornerWorldX;
    gpsLiveRef.current.cornerWorldZ = g.cornerWorldZ;
    gpsLiveRef.current.waypointWorldX = g.waypointWorldX;
    gpsLiveRef.current.waypointWorldZ = g.waypointWorldZ;
    gpsLiveRef.current.customTargetActive = true;
    gpsLiveRef.current.customTargetLabel = target.label;
    gpsLiveRef.current.homeTargetActive = isHomeWp;
    gpsLiveRef.current.missionTargetActive = true;
  };

  const clearCustomGpsTarget = () => {
    stateRefs.current.customGpsTarget = null;
    setCustomGpsTarget(null);
    setNavGuideHud(null);
    lastNavGuideKeyRef.current = '';
    syncGpsLiveToTarget(null);
  };

  const routeGpsToHome = () => {
    const nextWp = {
      worldX: PLAYER_HOME_ANCHOR.approachWorldX,
      worldZ: PLAYER_HOME_ANCHOR.approachWorldZ,
      label: `Мой дом · д. ${PLAYER_HOME_ANCHOR.buildingNumber}, Кв. ${PLAYER_HOME_ANCHOR.apartmentNumber}`,
    };
    stateRefs.current.customGpsTarget = nextWp;
    setCustomGpsTarget(nextWp);
    syncGpsLiveToTarget(nextWp);
    simRef.current.audio?.playUiClick();
    showPopup('МАРШРУТ ДОМОЙ ПОСТРОЕН', 'cyan', PLAYER_HOME_ANCHOR.addressLabel);
  };

  const startMarshrutkaShift = (routeId: string) => {
    const sim = simRef.current;
    sim.audio?.init();
    if (stateRefs.current.screenMode === 'garage') {
      launchHighwayRace();
    }
    const route = getTransitRouteById(routeId) ?? getTransitRouteById('marsh_7')!;
    const spawnPose = getSpawnPoseForTransitShift(route, sim.worldX, sim.worldZ);
    const prevBikeX =
      stateRefs.current.playerVehicleMode === 'marshrutka' &&
      stateRefs.current.careerState.activeTransitShift
        ? stateRefs.current.careerState.activeTransitShift.parkedBikeX
        : sim.parkedVehicle?.kind === 'bike'
          ? sim.parkedVehicle.worldX
          : sim.worldX;
    const prevBikeZ =
      stateRefs.current.playerVehicleMode === 'marshrutka' &&
      stateRefs.current.careerState.activeTransitShift
        ? stateRefs.current.careerState.activeTransitShift.parkedBikeZ
        : sim.parkedVehicle?.kind === 'bike'
          ? sim.parkedVehicle.worldZ
          : sim.worldZ;
    const prevBikeYaw =
      stateRefs.current.playerVehicleMode === 'marshrutka' &&
      stateRefs.current.careerState.activeTransitShift
        ? stateRefs.current.careerState.activeTransitShift.parkedBikeYaw
        : sim.parkedVehicle?.kind === 'bike'
          ? sim.parkedVehicle.headingYaw
          : sim.headingYaw;

    const shift = createActiveTransitShift(
      route.id,
      prevBikeX,
      prevBikeZ,
      prevBikeYaw,
      spawnPose.worldX,
      spawnPose.worldZ,
      'marshrutka_driver'
    );
    const mission = createMissionFromTransitShift(shift);

    sim.parkedVehicle = null;
    sim.onFootSpeedMps = 0;
    sim.onFootSprinting = false;
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);
    if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
    sim.superbikeRig?.setRiderMounted?.(true);

    sim.worldX = spawnPose.worldX;
    sim.worldZ = spawnPose.worldZ;
    sim.headingYaw = spawnPose.headingYaw;
    sim.speed = 18;
    sim.parkedLatch = false;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.hp = 100;
    sim.keys = {};
    sim.preparedStopKey = '';
    sim.startedStopExchangeKey = '';
    sim.prevTransitDoorOpen = false;
    sim.transitWaypointIndex = 0;
    sim.transitLastStopIndex = 0;
    sim.transitHarshBrakeHoldSec = 0;
    sim.transitHarshBrakeCooldown = 0;
    sim.envRig?.urbanLife.cancelMarshrutkaStopExchange();
    sim.ensureAllTrafficReady();
    sim.routeObstacleRig?.syncRouteObstacles(shift.obstacles || []);
    if (sim.entityFactory) {
      const sFwdX = -Math.sin(spawnPose.headingYaw);
      const sFwdZ = -Math.cos(spawnPose.headingYaw);
      for (let i = 0; i < sim.traffic.length; i++) {
        const car = sim.traffic[i];
        const dxS = car.worldX - spawnPose.worldX;
        const dzS = car.worldZ - spawnPose.worldZ;
        const distS = Math.hypot(dxS, dzS);
        const fwdDotS = dxS * sFwdX + dzS * sFwdZ;
        if (distS < 185 || (fwdDotS > -120 && distS < 530)) {
          sim.entityFactory.respawnTrafficVehicleInCity(
            car,
            spawnPose.worldX,
            spawnPose.worldZ,
            sim.traffic,
            true,
            spawnPose.headingYaw
          );
        }
      }
      sim.entityFactory.assignPlayerRouteSisters(
        sim.traffic,
        route.id,
        spawnPose.worldX,
        spawnPose.worldZ,
        spawnPose.headingYaw
      );
    }
    sim.envRig?.urbanLife.reseedDynamicBehindPlayer(
      spawnPose.worldX,
      spawnPose.worldZ,
      spawnPose.headingYaw
    );
    if (sim.marshrutkaFuelLiters < 6) {
      sim.marshrutkaFuelLiters = 32;
    }
    sim.isFuelEmpty = sim.marshrutkaFuelLiters <= 0.01;
    setFuelLitersUi(sim.marshrutkaFuelLiters);
    setFuelMaxUi(MARSHRUTKA_FUEL_MAX_LITERS);
    setIsFuelEmptyUi(sim.isFuelEmpty);
    setHp(100);
    setStopInteractPrompt(null);

    if (sim.playerMarshrutkaRig) {
      sim.playerMarshrutkaRig.setRoute(route.id);
    }

    stateRefs.current.playerVehicleMode = 'marshrutka';
    stateRefs.current.lastDrivenVehicleMode = 'marshrutka';
    setPlayerVehicleMode('marshrutka');
    activateFirstPersonOnBoard('marshrutka');
    stateRefs.current.isProfessionsHubOpen = false;
    stateRefs.current.isTransitModalOpen = false;
    stateRefs.current.isTransitResultOpen = false;
    setIsProfessionsHubOpen(false);
    setTransitRouteModalAnchor(null);
    setTransitResultSummary(null);

    const nextCareer: CareerSaveData = {
      ...sanitizeCareerSaveData(stateRefs.current.careerState),
      activeProfessionId: 'marshrutka_driver',
      activeTransitShift: shift,
      activeMission: mission,
      updatedAt: Date.now(),
    };
    syncCareerAndSave(nextCareer, 'marshrutka_shift_started', true);
    sim.audio?.playOrbPickup(true);
    showPopup(
      `РЕЙС ${route.number} ОТКРЫТ`,
      'amber',
      `${route.terminalA} — ${route.terminalB} · Остановок: ${shift.stops.length}`
    );
  };

  const abandonMarshrutkaShift = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    const curCareer = stateRefs.current.careerState;
    const mission =
      curCareer.activeMission ??
      (curCareer.activeTransitShift
        ? createMissionFromTransitShift(curCareer.activeTransitShift)
        : null);
    restoreBikeFromMarshrutka(true);
    const nextCareer = mission
      ? cancelMissionInCareer(curCareer, mission)
      : { ...curCareer, activeTransitShift: null, activeMission: null, updatedAt: Date.now() };
    syncCareerAndSave(nextCareer, 'marshrutka_shift_cancelled', true);
    showPopup('РЕЙС ОТМЕНЁН', 'cyan', 'Вы вернулись на свой мотоцикл');
  };

  const completeOrFailMarshrutkaShift = (failedReason?: string) => {
    const sim = simRef.current;
    const curCareer = stateRefs.current.careerState;
    const shift = curCareer.activeTransitShift;
    if (!shift) return;

    const smoothLvl = curCareer.skillLevels.transit_smooth_braking || 0;
    const { summary, nextCareerSave } = computeTransitShiftResult(
      shift,
      curCareer,
      smoothLvl,
      failedReason
    );
    restoreBikeFromMarshrutka(true);
    syncCareerAndSave(nextCareerSave, 'career_shift_completed', true, summary.totalCredits);
    setTransitResultSummary(summary);
    stateRefs.current.isTransitResultOpen = true;
    if (summary.success) {
      sim.audio?.playUnlockFanfare();
    } else {
      sim.audio?.playCrash();
    }
  };
  const completeOrFailMarshrutkaShiftRef = useRef(completeOrFailMarshrutkaShift);
  completeOrFailMarshrutkaShiftRef.current = completeOrFailMarshrutkaShift;

  const restoreBikeFromTaxi = (restorePose = true) => {
    const sim = simRef.current;
    const activeTaxi = stateRefs.current.careerState.activeTaxiOrder;
    if (restorePose && activeTaxi) {
      sim.worldX = activeTaxi.parkedBikeX;
      sim.worldZ = activeTaxi.parkedBikeZ;
      sim.headingYaw = activeTaxi.parkedBikeYaw;
    }
    sim.parkedVehicle = null;
    sim.onFootSpeedMps = 0;
    sim.onFootSprinting = false;
    sim.onFootTurnRateRad = 0;
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);
    if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
    sim.superbikeRig?.setRiderMounted?.(true);

    sim.speed = 0;
    sim.parkedLatch = true;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.hp = Math.max(45, sim.hp);
    sim.preparedTaxiPickupKey = '';
    sim.prevTaxiDoorOpen = false;
    sim.prevTaxiSpeedKmh = 0;
    sim.taxiHarshBrakeCooldown = 0;
    sim.envRig?.urbanLife.cancelTaxiPassengerExchange();
    stateRefs.current.playerVehicleMode = 'bike';
    stateRefs.current.lastDrivenVehicleMode = 'bike';
    setPlayerVehicleMode('bike');
    sim.isFuelEmpty = sim.bikeFuelLiters <= 0.01;
    setFuelLitersUi(sim.bikeFuelLiters);
    setFuelMaxUi(BIKE_FUEL_MAX_LITERS);
    setIsFuelEmptyUi(sim.isFuelEmpty);
    if (sim.playerTaxiRig) sim.playerTaxiRig.rootGroup.visible = false;
    if (sim.taxiBeaconRig) sim.taxiBeaconRig.group.visible = false;
    activateFirstPersonOnBoard('bike');
  };

  const computeTaxiRoadPose = (
    targetX: number,
    targetZ: number,
    fallbackYaw: number,
    offsetBackM = 0
  ): { worldX: number; worldZ: number; headingYaw: number } => {
    const nearestIx = Math.round(targetX / CITY_BLOCK_PITCH);
    const nearestIz = Math.round(targetZ / CITY_BLOCK_PITCH);
    const ns0 = evalNsRoadAtZ(nearestIx, targetZ);
    const ew0 = evalEwRoadAtX(nearestIz, targetX);
    const onNs = Math.abs(targetX - ns0.centerX) <= Math.abs(targetZ - ew0.centerZ);

    if (onNs) {
      const goNorth = Math.cos(fallbackYaw) >= 0;
      const yaw = goNorth ? 0 : Math.PI;
      const laneSign = goNorth ? 1 : -1;
      const z = targetZ + (goNorth ? offsetBackM : -offsetBackM);
      const ns = evalNsRoadAtZ(nearestIx, z);
      return { worldX: ns.centerX + laneSign * 4.9, worldZ: z, headingYaw: yaw };
    }
    const goEast = -Math.sin(fallbackYaw) >= 0;
    const yaw = goEast ? -Math.PI / 2 : Math.PI / 2;
    const laneSign = goEast ? 1 : -1;
    const x = targetX + (goEast ? -offsetBackM : offsetBackM);
    const ew = evalEwRoadAtX(nearestIz, x);
    return { worldX: x, worldZ: ew.centerZ + laneSign * 4.9, headingYaw: yaw };
  };

  const createMissionFromTaxiOrder = (order: ActiveTaxiOrder): Mission => {
    const isPickup = order.phase === 'to_pickup' || order.phase === 'boarding';
    return {
      missionId: order.orderId,
      jobId: `job_taxi_${order.tier}`,
      professionId: 'taxi_driver',
      title: `Такси (${order.tierLabel}): ${order.pickupLabel} → ${order.dropoffLabel}`,
      description: `${order.clientName} · ${order.clientMoodTag}`,
      startLocation: {
        id: 'taxi_pickup',
        label: order.pickupLabel,
        districtLabel: order.pickupDistrict,
        worldX: order.pickupWorldX,
        worldZ: order.pickupWorldZ,
      },
      destinationLocation: {
        id: isPickup ? 'taxi_pickup' : 'taxi_dropoff',
        label: isPickup ? order.pickupLabel : order.dropoffLabel,
        districtLabel: isPickup ? order.pickupDistrict : order.dropoffDistrict,
        worldX: isPickup ? order.pickupWorldX : order.dropoffWorldX,
        worldZ: isPickup ? order.pickupWorldZ : order.dropoffWorldZ,
      },
      customerNpc: {
        id: `npc_taxi_${order.orderId}`,
        name: order.clientName,
        role: 'Пассажир такси',
        charKind: order.clientCharKind,
        appearanceSeed: order.clientAppearanceSeed,
        locationLabel: order.pickupLabel,
        worldX: order.pickupWorldX,
        worldZ: order.pickupWorldZ,
        greetingLine: order.clientMoodTag,
      },
      timerMaxSec: order.maxTimeSec,
      timerRemainingSec: Math.round(order.remainingSec),
      conditions: {
        successCriteria: [
          'Подать 3D-такси к клиенту (< 22 км/ч) и посадить в правую дверь',
          'Доставить пассажира к точке назначения до истечения времени',
        ],
        failCriteria: [
          'Истечение таймера подачи или поездки',
          'Критическое повреждение автомобиля или отказ от заказа',
        ],
      },
      reward: {
        moneyCredits: Math.round(order.meterFareCredits),
        professionXp: TAXI_TIER_META[order.tier].xpBase,
        reputationDelta: TAXI_TIER_META[order.tier].repBase,
      },
      status: 'active',
      canCancel: true,
      repeatable: true,
      isRandomRoute: true,
      progressPct:
        order.phase === 'to_pickup'
          ? 15
          : order.phase === 'boarding'
            ? 35
            : order.phase === 'in_transit'
              ? 70
              : 95,
      startedAt: order.startedAt,
      updatedAt: order.updatedAt,
      completedAt: null,
      vehicleId: order.chassisId,
      sourceOrderId: order.orderId,
    };
  };

  const openTaxiDispatch = (standAnchor?: NearestTaxiStandAnchor) => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    if (stateRefs.current.screenMode === 'garage') {
      launchHighwayRaceInternal(false);
    }
    const anchor = standAnchor ?? findNearestTaxiDispatchAnchor(sim.worldX, sim.worldZ);
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    stateRefs.current.isTaxiDispatchOpen = true;
    setTaxiDispatchAnchor(anchor);
  };

  const closeTaxiDispatch = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    stateRefs.current.isTaxiDispatchOpen = false;
    setTaxiDispatchAnchor(null);
  };

  const startTaxiOrder = (offer: TaxiOrderOffer) => {
    const sim = simRef.current;
    sim.audio?.init();
    if (stateRefs.current.screenMode === 'garage') {
      launchHighwayRaceInternal(false);
    }

    const prevBikeX =
      stateRefs.current.playerVehicleMode === 'taxi' &&
      stateRefs.current.careerState.activeTaxiOrder
        ? stateRefs.current.careerState.activeTaxiOrder.parkedBikeX
        : sim.parkedVehicle?.kind === 'bike'
          ? sim.parkedVehicle.worldX
          : sim.worldX;
    const prevBikeZ =
      stateRefs.current.playerVehicleMode === 'taxi' &&
      stateRefs.current.careerState.activeTaxiOrder
        ? stateRefs.current.careerState.activeTaxiOrder.parkedBikeZ
        : sim.parkedVehicle?.kind === 'bike'
          ? sim.parkedVehicle.worldZ
          : sim.worldZ;
    const prevBikeYaw =
      stateRefs.current.playerVehicleMode === 'taxi' &&
      stateRefs.current.careerState.activeTaxiOrder
        ? stateRefs.current.careerState.activeTaxiOrder.parkedBikeYaw
        : sim.parkedVehicle?.kind === 'bike'
          ? sim.parkedVehicle.headingYaw
          : sim.headingYaw;

    const order = createActiveTaxiOrder(offer, prevBikeX, prevBikeZ, prevBikeYaw);
    const towardPickupYaw = Math.atan2(
      -(offer.pickupWorldX - sim.worldX),
      -(offer.pickupWorldZ - sim.worldZ)
    );
    const spawnPose = computeTaxiRoadPose(sim.worldX, sim.worldZ, towardPickupYaw, 0);

    sim.parkedVehicle = null;
    sim.onFootSpeedMps = 0;
    sim.onFootSprinting = false;
    sim.onFootTurnRateRad = 0;
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);
    if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
    if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
    if (sim.transitBeaconRig) sim.transitBeaconRig.group.visible = false;
    sim.routeObstacleRig?.clear();
    if (sim.entityFactory) sim.entityFactory.clearPlayerRouteSisters(sim.traffic);

    sim.worldX = spawnPose.worldX;
    sim.worldZ = spawnPose.worldZ;
    sim.headingYaw = spawnPose.headingYaw;
    sim.speed = 16;
    sim.parkedLatch = false;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.hp = 100;
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    sim.touchBoost = false;
    sim.touchWheelie = false;
    sim.preparedTaxiPickupKey = '';
    sim.prevTaxiDoorOpen = false;
    sim.prevTaxiSpeedKmh = 16;
    sim.taxiHarshBrakeCooldown = 0;
    sim.envRig?.urbanLife.cancelMarshrutkaStopExchange();
    sim.envRig?.urbanLife.cancelTaxiPassengerExchange();
    sim.ensureAllTrafficReady();
    if (sim.entityFactory) {
      const tFwdX = -Math.sin(sim.headingYaw);
      const tFwdZ = -Math.cos(sim.headingYaw);
      for (let i = 0; i < sim.traffic.length; i++) {
        const car = sim.traffic[i];
        const dxT = car.worldX - sim.worldX;
        const dzT = car.worldZ - sim.worldZ;
        const distT = Math.hypot(dxT, dzT);
        const fwdDotT = dxT * tFwdX + dzT * tFwdZ;
        if (distT < 210 || (fwdDotT > -170 && distT < 540)) {
          sim.entityFactory.respawnTrafficVehicleInCity(
            car,
            sim.worldX,
            sim.worldZ,
            sim.traffic,
            true,
            sim.headingYaw
          );
        }
        car.group.visible =
          Math.hypot(car.worldX - sim.worldX, car.worldZ - sim.worldZ) < 540;
      }
    }
    sim.envRig?.urbanLife.reseedDynamicBehindPlayer(sim.worldX, sim.worldZ, sim.headingYaw);

    if (sim.taxiFuelLiters < 6) {
      sim.taxiFuelLiters = 28;
    }
    sim.isFuelEmpty = sim.taxiFuelLiters <= 0.01;
    setFuelLitersUi(sim.taxiFuelLiters);
    setFuelMaxUi(TAXI_FUEL_MAX_LITERS);
    setIsFuelEmptyUi(sim.isFuelEmpty);
    setHp(100);
    setTaxiInteractPrompt(null);
    setStopInteractPrompt(null);

    const taxiRig = sim.ensurePlayerTaxiRig?.(order.tier);
    if (taxiRig) {
      taxiRig.setTier(order.tier);
    }

    stateRefs.current.playerVehicleMode = 'taxi';
    stateRefs.current.lastDrivenVehicleMode = 'taxi';
    setPlayerVehicleMode('taxi');
    activateFirstPersonOnBoard('taxi');
    stateRefs.current.isProfessionsHubOpen = false;
    stateRefs.current.isTaxiDispatchOpen = false;
    stateRefs.current.isTaxiResultOpen = false;
    setIsProfessionsHubOpen(false);
    setTaxiDispatchAnchor(null);
    setTaxiResultSummary(null);

    const mission = createMissionFromTaxiOrder(order);
    const nextCareer: CareerSaveData = {
      ...sanitizeCareerSaveData(stateRefs.current.careerState),
      activeProfessionId: 'taxi_driver',
      activeTaxiOrder: order,
      activeMission: mission,
      updatedAt: Date.now(),
    };
    syncCareerAndSave(nextCareer, 'taxi_order_started', true);
    lastTaxiTierRef.current = offer.tier;
    sim.audio?.playOrbPickup(true);
    showPopup(
      `ТАКСИ · ${offer.tierLabel.toUpperCase()}`,
      'amber',
      `Подача: ${offer.pickupLabel} · Клиент: ${offer.clientName}`
    );
  };

  const handleAcceptUniversalTaxiOffer = (offerId: string, job?: Job) => {
    const sim = simRef.current;
    const offers = generateTaxiOrderOffers(
      stateRefs.current.careerState,
      sim.worldX,
      sim.worldZ,
      stateRefs.current.weatherPreset,
      taxiOfferSeed
    );
    let found = offers.find((o) => o.offerId === offerId);
    if (!found && job) {
      const inferredTier: TaxiTierId =
        job.title.includes('Ночной трансфер')
          ? 'night_transfer'
          : job.vehicleId === 'taxi_biz'
            ? 'business_vip'
            : job.vehicleId === 'taxi_cab'
              ? 'comfort'
              : 'economy';
      found = offers.find((o) => o.tier === inferredTier) ?? offers[0];
    }
    if (!found) found = offers[0];
    if (!found) return;
    startTaxiOrder(found);
  };

  const repeatTaxiTier = (tier: TaxiTierId) => {
    const sim = simRef.current;
    const nextSeed = taxiOfferSeed + 1;
    setTaxiOfferSeed(nextSeed);
    const offers = generateTaxiOrderOffers(
      stateRefs.current.careerState,
      sim.worldX,
      sim.worldZ,
      stateRefs.current.weatherPreset,
      nextSeed
    );
    const match = offers.find((o) => o.tier === tier) ?? offers[0];
    stateRefs.current.isTaxiResultOpen = false;
    setTaxiResultSummary(null);
    if (match) {
      startTaxiOrder(match);
    }
  };

  const abandonTaxiOrder = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    const curCareer = stateRefs.current.careerState;
    const activeTaxi = curCareer.activeTaxiOrder;
    const mission =
      curCareer.activeMission ??
      (activeTaxi ? createMissionFromTaxiOrder(activeTaxi) : null);
    restoreBikeFromTaxi(true);
    const nextCareer = mission
      ? cancelMissionInCareer(curCareer, mission)
      : { ...curCareer, activeTaxiOrder: null, activeMission: null, updatedAt: Date.now() };
    syncCareerAndSave(nextCareer, 'taxi_order_cancelled', true);
    showPopup('ЗАКАЗ ТАКСИ ОТМЕНЁН', 'cyan', 'Вы вернулись на свой мотоцикл');
  };

  const completeOrFailTaxiOrder = (success: boolean, failReason?: string) => {
    const sim = simRef.current;
    const curCareer = stateRefs.current.careerState;
    const order = curCareer.activeTaxiOrder;
    if (!order) return;

    const { summary, nextCareerState } = computeTaxiOrderResult({
      order,
      success,
      failReason,
      careerState: curCareer,
    });
    restoreBikeFromTaxi(true);
    stateRefs.current.careerState = nextCareerState;
    lastSyncedCareerRef.current = nextCareerState;
    setCareerState(nextCareerState);
    const saved = saveManager.update(
      (d) => {
        d.careerState = nextCareerState;
        d.taxiFuelLiters = Number(sim.taxiFuelLiters.toFixed(2));
        if (summary.totalCredits !== 0) {
          d.tuningCredits = Math.max(
            0,
            Math.round((d.tuningCredits + summary.totalCredits) * 100) / 100
          );
        }
      },
      true,
      'taxi_order_completed'
    );
    setTuningCredits(saved.tuningCredits);
    if (summary.success) {
      saveManager.upsertMissionAutosaveSlot(
        `Такси (${summary.tierLabel}): ${summary.dropoffLabel}`,
        saved
      );
    }
    setTaxiResultSummary(summary);
    stateRefs.current.isTaxiResultOpen = true;
    if (summary.success) {
      sim.audio?.playUnlockFanfare();
    } else {
      sim.audio?.playCrash();
    }
  };
  const completeOrFailTaxiOrderRef = useRef(completeOrFailTaxiOrder);
  completeOrFailTaxiOrderRef.current = completeOrFailTaxiOrder;

  const handleAcceptUniversalPizzaOffer = (offerId: string) => {
    const sim = simRef.current;
    const offers = generatePizzaOrderOffers(
      stateRefs.current.pizzaState,
      sim.worldX,
      sim.worldZ,
      stateRefs.current.weatherPreset,
      undefined,
      pizzaOfferSeedRef.current
    );
    const found = offers.find((o) => o.offerId === offerId) || offers[0];
    if (!found) return;
    if (stateRefs.current.screenMode === 'garage') launchHighwayRaceInternal(false);
    stateRefs.current.isProfessionsHubOpen = false;
    setIsProfessionsHubOpen(false);
    acceptPizzaOffer(found);
  };

  const handleStartRandomProfessionJob = (job: Job) => {
    const sim = simRef.current;
    if (job.professionId === 'marshrutka_driver' && job.transitRouteId) {
      startMarshrutkaShift(job.transitRouteId);
      return;
    }
    if (job.professionId === 'taxi_driver') {
      handleAcceptUniversalTaxiOffer(job.sourceOrderId || '', job);
      return;
    }
    if (job.professionId === 'pizza_courier') {
      if (stateRefs.current.screenMode === 'garage') launchHighwayRaceInternal(false);
      stateRefs.current.isProfessionsHubOpen = false;
      setIsProfessionsHubOpen(false);
      const customOffer: PizzaOrderOffer = {
        offerId: job.id,
        orderName: 'Срочный заказ по городу',
        pizzaTitle: job.title,
        type: 'express',
        pizzeriaId: (job.startLocation.id as PizzeriaLocation['id']) || 'napoli',
        targetPointId: job.destinationLocation.id,
        clientId: job.customerNpc.id,
        clientName: job.customerNpc.name,
        clientApartment: 24,
        clientCharKind:
          job.customerNpc.charKind === 'female' ||
          job.customerNpc.charKind === 'elderly_man' ||
          job.customerNpc.charKind === 'elderly_woman' ||
          job.customerNpc.charKind === 'student' ||
          job.customerNpc.charKind === 'rapper' ||
          job.customerNpc.charKind === 'musician'
            ? job.customerNpc.charKind
            : 'male',
        clientAppearanceSeed: job.customerNpc.appearanceSeed,
        clientIsRepeat: false,
        clientLoyaltyLevel: 1,
        baseCredits: job.reward.moneyCredits,
        estimatedTipCredits: 120,
        maxTimeSec: job.timerSec,
        isAgencyVip: false,
      };
      acceptPizzaOffer(customOffer);
      return;
    }
    if (PROFESSION_TEMPLATE_CONFIGS[job.professionId]) {
      if (stateRefs.current.screenMode === 'garage') launchHighwayRaceInternal(false);
      stateRefs.current.isProfessionsHubOpen = false;
      setIsProfessionsHubOpen(false);
      const nextMission = createMissionFromJob(job, job.isRandomRoute);
      const nextCareer: CareerSaveData = {
        ...sanitizeCareerSaveData(stateRefs.current.careerState),
        activeProfessionId: job.professionId,
        activeMission: nextMission,
        updatedAt: Date.now(),
      };
      syncCareerAndSave(nextCareer, 'career_mission_started', true);
      sim.gpsTargetIx = Math.round(job.destinationLocation.worldX / CITY_BLOCK_PITCH);
      sim.gpsTargetIz = Math.round(job.destinationLocation.worldZ / CITY_BLOCK_PITCH);
      sim.audio?.playOrbPickup(true);
      showPopup(
        job.title.toUpperCase(),
        'amber',
        `${job.destinationLocation.label} · Таймер ${job.timerSec} с`
      );
      return;
    }
    sim.audio?.playUiClick();
    showPopup(
      getProfessionById(job.professionId).title.toUpperCase(),
      'cyan',
      'Профессия откроется в следующем этапе обновления города'
    );
  };

  const abandonUniversalMission = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    const curMission = stateRefs.current.careerState.activeMission;
    if (!curMission) return;
    const cancelledCareer = cancelMissionInCareer(stateRefs.current.careerState, curMission);
    syncCareerAndSave(cancelledCareer, 'career_mission_cancelled', true);
    showPopup('ЗАДАНИЕ ОТМЕНЕНО', 'cyan', curMission.title);
  };

  const handleReplayCareerHistoryItem = (item: CompletedMissionHistoryItem) => {
    if (item.professionId === 'marshrutka_driver' && item.transitRouteId) {
      startMarshrutkaShift(item.transitRouteId);
      return;
    }
    if (item.professionId === 'taxi_driver') {
      const inferredTier: TaxiTierId =
        item.title.includes('Ночной трансфер')
          ? 'night_transfer'
          : item.title.includes('Бизнес VIP')
            ? 'business_vip'
            : item.title.includes('Комфорт')
              ? 'comfort'
              : lastTaxiTierRef.current || 'economy';
      repeatTaxiTier(inferredTier);
      return;
    }
    const replayed = replayJobFromHistoryItem(item);
    if (replayed) {
      handleStartRandomProfessionJob(replayed);
      return;
    }
    if (item.professionId === 'pizza_courier' && lastPizzaOfferRef.current) {
      if (stateRefs.current.screenMode === 'garage') launchHighwayRaceInternal(false);
      stateRefs.current.isProfessionsHubOpen = false;
      setIsProfessionsHubOpen(false);
      acceptPizzaOffer(lastPizzaOfferRef.current);
      return;
    }
    simRef.current.audio?.playUiClick();
    showPopup('ПОВТОР НЕДОСТУПЕН', 'amber', 'Выберите новый маршрут во вкладке заданий');
  };

  const handleUpgradeProfessionSkill = (skillId: string) => {
    const sim = simRef.current;
    const res = upgradeProfessionSkill(stateRefs.current.careerState, skillId, tuningCredits);
    if (!res.upgraded) {
      showPopup('НЕДОСТАТОЧНО РЕСУРСОВ', 'amber', res.reason || '');
      return;
    }
    sim.audio?.playUnlockFanfare();
    syncCareerAndSave(res.nextSave, 'career_skill_upgraded', true, -res.creditsCost);
    showPopup('НАВЫК ПОВЫШЕН', 'cyan');
  };

  const handleNavigateToProfessionStart = (professionId: ProfessionId) => {
    const sim = simRef.current;
    if (stateRefs.current.screenMode === 'garage') launchHighwayRaceInternal(false);
    closeProfessionsHub();
    if (professionId === 'racer') {
      const target = {
        worldX: RACE_PADDOCK_ANCHOR.worldX,
        worldZ: RACE_PADDOCK_ANCHOR.worldZ,
        label: RACE_PADDOCK_ANCHOR.label,
      };
      stateRefs.current.customGpsTarget = target;
      setCustomGpsTarget(target);
      syncGpsLiveToTarget(target);
      sim.gpsTargetIx = Math.round(target.worldX / CITY_BLOCK_PITCH);
      sim.gpsTargetIz = Math.round(target.worldZ / CITY_BLOCK_PITCH);
      showPopup('GPS: ПАДДОК MIDNIGHT GP', 'magenta', 'Двигайтесь к арке старта на Центральном проспекте');
      return;
    }
    if (professionId === 'pizza_courier') {
      const pizzeria = getNearestPizzeriaFromWorld(sim.worldX, sim.worldZ);
      sim.gpsTargetIx = Math.round(pizzeria.worldX / CITY_BLOCK_PITCH);
      sim.gpsTargetIz = Math.round(pizzeria.worldZ / CITY_BLOCK_PITCH);
      showPopup(`GPS: ${pizzeria.name}`, 'amber', 'Двигайтесь к точке пиццерии');
      return;
    }
    if (professionId === 'taxi_driver') {
      const standAnchor = findNearestTaxiDispatchAnchor(sim.worldX, sim.worldZ);
      if (standAnchor.dockWorldX !== 0 || standAnchor.dockWorldZ !== 0) {
        const label = standAnchor.venueName || 'Стоянка такси';
        stateRefs.current.customGpsTarget = {
          worldX: standAnchor.dockWorldX,
          worldZ: standAnchor.dockWorldZ,
          label,
        };
        setCustomGpsTarget(stateRefs.current.customGpsTarget);
        syncGpsLiveToTarget(stateRefs.current.customGpsTarget);
        sim.gpsTargetIx = Math.round(standAnchor.dockWorldX / CITY_BLOCK_PITCH);
        sim.gpsTargetIz = Math.round(standAnchor.dockWorldZ / CITY_BLOCK_PITCH);
        showPopup(`GPS: ${label}`, 'amber', 'Подъезжайте к стоянке такси и нажмите [E]');
        return;
      }
      openTaxiDispatch(standAnchor);
      return;
    }
    const tmpl = PROFESSION_TEMPLATE_CONFIGS[professionId];
    if (tmpl && tmpl.destinationAnchors[0]) {
      const pt = tmpl.destinationAnchors[0];
      sim.gpsTargetIx = Math.round(pt.worldX / CITY_BLOCK_PITCH);
      sim.gpsTargetIz = Math.round(pt.worldZ / CITY_BLOCK_PITCH);
      showPopup(
        `GPS: ${getProfessionById(professionId).shortTitle}`,
        'amber',
        `Двигайтесь к точке: ${pt.label}`
      );
      return;
    }
    if (sim.envRig) {
      const stopAnchor = findNearestCityStop(
        sim.worldX,
        sim.worldZ,
        sim.envRig.urbanLife.busStopZones,
        sim.envRig.urbanLife.marshrutkaStopZones
      );
      sim.gpsTargetIx = Math.round(stopAnchor.worldX / CITY_BLOCK_PITCH);
      sim.gpsTargetIz = Math.round(stopAnchor.worldZ / CITY_BLOCK_PITCH);
      showPopup(`GPS: ${stopAnchor.stopName}`, 'amber', 'Подъезжайте к остановке и нажмите [E]');
    }
  };

  // ==========================================================================
  // PHYSICAL GARAGES, DACHA, AUTO MARKET, LIVING NPCS, PC BROWSER & MOBILITY
  // ==========================================================================
  const syncAutoWorld = () => {
    const sim = simRef.current;
    if (!sim.envRig) return;
    const unlockedBikes = BIKE_ORDER.filter(
      (id) => stateRefs.current.bestDistance >= BIKE_SPECS[id].unlockDistance
    );
    sim.envRig.autoWorld.syncState({
      autoBusiness: stateRefs.current.autoBusiness,
      unlockedBikes,
      selectedBikeId: stateRefs.current.bikeId,
      bikePaints: stateRefs.current.bikePaints,
      activeVehicleMode: stateRefs.current.playerVehicleMode,
      activeOwnedCarId: stateRefs.current.activeOwnedCarId,
      playerInInterior: stateRefs.current.playerLocation === 'interior',
    });
  };
  const syncAutoWorldRef = useRef(syncAutoWorld);
  syncAutoWorldRef.current = syncAutoWorld;

  const commitAutoBusiness = (
    updater: (prev: AutoBusinessState) => AutoBusinessState,
    reason: string,
    creditsDelta = 0,
    extraMutate?: (d: SaveProfileV2) => void
  ) => {
    const nextAb = updater(stateRefs.current.autoBusiness);
    stateRefs.current.autoBusiness = nextAb;
    setAutoBusiness(nextAb);
    const saved = saveManager.update(
      (d) => {
        d.autoBusiness = {
          ...nextAb,
          activePlayerCarId: stateRefs.current.activeOwnedCarId,
        };
        if (creditsDelta !== 0) {
          d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + creditsDelta) * 100) / 100);
        }
        extraMutate?.(d);
      },
      true,
      reason
    );
    if (creditsDelta !== 0) {
      setTuningCredits(saved.tuningCredits);
    }
    syncAutoWorldRef.current();
    return { nextAb, saved };
  };

  // Background ticker (1Hz): crew repair/wash/tuning jobs, randomized consignment sales, PC online buyers
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      const cur = stateRefs.current.autoBusiness;
      let changed = false;
      let incomeUsd = 0;
      let nextCars = [...cur.ownedCars];
      let nextJobs = [...cur.crewJobs];
      let nextMotos = [...cur.motoConsignments];
      let nextDeals = [...cur.dealsHistory];
      let flippedCount = cur.totalFlippedCarsCount;
      let flipProfit = cur.totalFlipProfitUsd;
      const notifications: Array<{ title: string; subtitle: string; sound: 'chime' | 'wrench' }> = [];

      // 1. Crew Jobs Completion
      const remainingJobs: typeof nextJobs = [];
      for (const job of nextJobs) {
        if (now >= job.completesAtTs) {
          changed = true;
          nextCars = nextCars.map((car) => {
            if (car.id !== job.carId) return car;
            const nextCond = { ...car.condition };
            const nextUpg = { ...car.upgrades };
            let nextLoc = car.storedLocationFallback;
            let nextFallback = car.storedLocationFallback;
            let nextOnlinePrice = car.onlineListingPriceUsd;
            if (job.jobType === 'repair_body') nextCond.bodyHealth = 100;
            else if (job.jobType === 'repair_engine') nextCond.engineHealth = 100;
            else if (job.jobType === 'repair_suspension') nextCond.suspensionHealth = 100;
            else if (job.jobType === 'full_restore') {
              nextCond.bodyHealth = 100;
              nextCond.engineHealth = 100;
              nextCond.suspensionHealth = 100;
            } else if (job.jobType === 'wash_detail') {
              nextCond.cleanliness = 100;
            } else if (job.jobType === 'upgrade_tune') {
              if (nextUpg.engine < 3) nextUpg.engine += 1;
              else if (nextUpg.brakes < 3) nextUpg.brakes += 1;
              else if (nextUpg.suspension < 3) nextUpg.suspension += 1;
            } else if (job.jobType === 'prep_and_list') {
              nextCond.bodyHealth = Math.max(nextCond.bodyHealth, 92);
              nextCond.cleanliness = 100;
              const tmp = { ...car, condition: nextCond };
              nextOnlinePrice =
                job.targetListedPriceUsd ?? evaluateCarMarketValuation(tmp).maxMarkupUsd;
            } else if (job.jobType === 'relocate' && job.targetLocation) {
              nextLoc = job.targetLocation;
              nextFallback = job.targetLocation;
            }
            return {
              ...car,
              location: nextLoc,
              storedLocationFallback: nextFallback,
              condition: nextCond,
              upgrades: nextUpg,
              onlineListingPriceUsd: nextOnlinePrice,
            };
          });
          notifications.push({
            title: `МАСТЕР ЗАВЕРШИЛ РАБОТУ`,
            subtitle: `${job.npcName}: ${job.vehicleLabel}`,
            sound: 'wrench',
          });
        } else {
          remainingJobs.push(job);
        }
      }
      nextJobs = remainingJobs;

      // 2. Consignment Car Sales (randomized timestamps — silent background pickup)
      const activeIdsAfterConsign: OwnedCarRecord[] = [];
      for (const car of nextCars) {
        if (car.location === 'on_consignment' && car.consignmentOrder && now >= car.consignmentOrder.resolvesAtTs) {
          changed = true;
          const co = car.consignmentOrder;
          const netPayout = Math.round(co.listedPriceUsd * (1 - co.commissionPct / 100));
          const profit = netPayout - car.purchasePriceUsd - car.investedRepairUsd;
          incomeUsd += netPayout;
          flippedCount += 1;
          flipProfit += profit;
          nextDeals = [
            {
              id: `deal_${now}_${car.id}`,
              timestamp: now,
              kind: 'sell_consignment' as const,
              title: `Комиссия: ${car.brand} ${car.modelName}`,
              amountUsd: netPayout,
              detail: `${co.venueName} · брокер ${co.brokerName} (комиссия ${co.commissionPct}%)`,
            },
            ...nextDeals,
          ].slice(0, 40);
          notifications.push({
            title: `ПРОДАНО ПО КОМИССИИ: +$${netPayout}`,
            subtitle: `${car.brand} ${car.modelName} · Брокер ${co.brokerName}`,
            sound: 'chime',
          });
        } else {
          activeIdsAfterConsign.push(car);
        }
      }
      nextCars = activeIdsAfterConsign;

      // 3. Consignment Motorcycle Sales
      const remainingMotos: typeof nextMotos = [];
      for (const mc of nextMotos) {
        if (now >= mc.resolvesAtTs) {
          changed = true;
          const netPayout = Math.round(mc.listedPriceUsd * (1 - mc.commissionPct / 100));
          incomeUsd += netPayout;
          flippedCount += 1;
          flipProfit += Math.round(netPayout * 0.25);
          nextDeals = [
            {
              id: `deal_moto_${now}_${mc.bikeId}`,
              timestamp: now,
              kind: 'sell_consignment' as const,
              title: `Продажа мото: ${mc.bikeName}`,
              amountUsd: netPayout,
              detail: `${mc.venueName} · брокер ${mc.brokerName}`,
            },
            ...nextDeals,
          ].slice(0, 40);
          notifications.push({
            title: `МОТОЦИКЛ ПРОДАН: +$${netPayout}`,
            subtitle: `${mc.bikeName} · ${mc.brokerName}`,
            sound: 'chime',
          });
        } else {
          remainingMotos.push(mc);
        }
      }
      nextMotos = remainingMotos;

      // 4. Online Portal Listings (АвтоНочь.com random chance every tick if competitively priced)
      if (Math.floor(now / 1000) % 14 === 0) {
        const carsAfterOnline: OwnedCarRecord[] = [];
        for (const car of nextCars) {
          if (
            car.onlineListingPriceUsd &&
            car.location !== 'on_consignment' &&
            car.location !== 'crew_in_service' &&
            car.id !== stateRefs.current.activeOwnedCarId
          ) {
            const val = evaluateCarMarketValuation(car);
            const priceRatio = car.onlineListingPriceUsd / Math.max(200, val.fairMarketUsd);
            const buyProb = priceRatio <= 0.96 ? 0.42 : priceRatio <= 1.12 ? 0.24 : priceRatio <= 1.26 ? 0.1 : 0;
            if (Math.random() < buyProb) {
              changed = true;
              const soldPrice = car.onlineListingPriceUsd;
              const profit = soldPrice - car.purchasePriceUsd - car.investedRepairUsd;
              incomeUsd += soldPrice;
              flippedCount += 1;
              flipProfit += profit;
              nextDeals = [
                {
                  id: `deal_web_${now}_${car.id}`,
                  timestamp: now,
                  kind: 'sell_direct' as const,
                  title: `Онлайн-продажа: ${car.brand} ${car.modelName}`,
                  amountUsd: soldPrice,
                  detail: 'АвтоНочь.com · Выкуп клиентом с сайта',
                },
                ...nextDeals,
              ].slice(0, 40);
              notifications.push({
                title: `ПОКУПКА НА АВТОНОЧЬ.COM: +$${soldPrice}`,
                subtitle: `${car.brand} ${car.modelName} уехала к новому владельцу`,
                sound: 'chime',
              });
              continue;
            }
          }
          carsAfterOnline.push(car);
        }
        nextCars = carsAfterOnline;
      }

      if (changed) {
        const nextAb: AutoBusinessState = {
          ...cur,
          ownedCars: nextCars,
          crewJobs: nextJobs,
          motoConsignments: nextMotos,
          dealsHistory: nextDeals,
          totalFlippedCarsCount: flippedCount,
          totalFlipProfitUsd: flipProfit,
        };
        if (
          stateRefs.current.activeOwnedCarId &&
          !nextCars.some((c) => c.id === stateRefs.current.activeOwnedCarId)
        ) {
          stateRefs.current.activeOwnedCarId = null;
          setActiveOwnedCarId(null);
        }
        stateRefs.current.autoBusiness = nextAb;
        setAutoBusiness(nextAb);
        const saved = saveManager.update(
          (d) => {
            d.autoBusiness = {
              ...nextAb,
              activePlayerCarId: stateRefs.current.activeOwnedCarId,
            };
            if (incomeUsd > 0) {
              d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + incomeUsd) * 100) / 100);
            }
          },
          true,
          incomeUsd > 0 ? 'consignment_sold' : 'crew_job_completed'
        );
        if (incomeUsd > 0) {
          setTuningCredits(saved.tuningCredits);
        }
        syncAutoWorldRef.current();
        const topNotice = notifications[0];
        if (topNotice) {
          if (topNotice.sound === 'chime') {
            simRef.current.audio?.playDealCompleteChime();
          } else {
            simRef.current.audio?.playPneumaticWrench();
          }
          showPopupRef.current(topNotice.title, 'amber', topNotice.subtitle);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hideAllPlayerVehicleRigs = () => {
    const sim = simRef.current;
    if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = false;
    sim.vehicleCockpitManager?.setVisible(null);
    if (sim.superbikeRig) sim.superbikeRig.rootGroup.visible = false;
    if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
    if (sim.playerTaxiRig) sim.playerTaxiRig.rootGroup.visible = false;
    if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
    if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
    for (const mId of PERSONAL_MOBILITY_ORDER) {
      const mRig = sim.playerMobilityRigs[mId];
      if (mRig) mRig.rootGroup.visible = false;
    }
  };

  const ensureNoActiveShiftConflict = (): boolean => {
    if (stateRefs.current.careerState.activeTransitShift || stateRefs.current.careerState.activeTaxiOrder) {
      showPopup('ЗАВЕРШИТЕ СМЕНУ ПЕРЕД СМЕНОЙ ТРАНСПОРТА', 'amber', 'У вас активен рейс маршрутки или заказ такси');
      return false;
    }
    return true;
  };

  const mountOwnedCar = (
    carId: string,
    spawnOverride?: { worldX: number; worldZ: number; headingYaw: number }
  ) => {
    if (!ensureNoActiveShiftConflict()) return;
    const car = stateRefs.current.autoBusiness.ownedCars.find((c) => c.id === carId);
    if (!car) return;
    if (car.location === 'on_consignment' || car.location === 'crew_in_service') {
      showPopup('МАШИНА В РАБОТЕ', 'amber', car.location === 'on_consignment' ? 'Стоит на комиссии' : 'На обслуживании у мастеров');
      return;
    }
    const sim = simRef.current;
    sim.audio?.init();
    const enteredHighwayFromGarage = stateRefs.current.screenMode === 'garage';
    if (enteredHighwayFromGarage) {
      stateRefs.current.screenMode = 'highway';
      setScreenMode('highway');
      sim.envRig?.setSceneMode('highway');
      sim.ensureAllTrafficReady();
      sim.orbs.forEach((o) => (o.group.visible = true));
    }
    if (stateRefs.current.playerLocation === 'interior') {
      if (sim.playerApartmentRig) sim.playerApartmentRig.rootGroup.visible = false;
      if (sim.playerDachaRig) sim.playerDachaRig.rootGroup.visible = false;
      sim.envRig?.setInteriorMode(false);
      stateRefs.current.playerLocation = 'street';
      setPlayerLocation('street');
    }

    const fallbackAnchor =
      car.location === 'dacha_garage'
        ? getCountryDachaAnchor()
        : getPlayerGaragesAnchor();
    const poseX = spawnOverride?.worldX ?? fallbackAnchor.apronWorldX;
    const poseZ = spawnOverride?.worldZ ?? fallbackAnchor.apronWorldZ;
    const poseYaw = spawnOverride?.headingYaw ?? fallbackAnchor.facingYaw;

    hideAllPlayerVehicleRigs();
    sim.parkedVehicle = null;
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);

    stateRefs.current.activeOwnedCarId = car.id;
    setActiveOwnedCarId(car.id);
    const carRig = sim.ensurePlayerCarRig?.(car);
    if (carRig && sim.playerCarRoot) {
      sim.playerCarRoot.visible = true;
    }

    const teleportDist = Math.hypot(poseX - sim.worldX, poseZ - sim.worldZ);
    sim.worldX = poseX;
    sim.worldZ = poseZ;
    sim.headingYaw = poseYaw;
    sim.groundY = queryCitySurface(poseX, poseZ, poseYaw).groundY;
    sim.speed = 0;
    sim.lateralVel = 0;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.parkedLatch = true;
    sim.keys = {};
    sim.hp = 100;
    setHp(100);
    if (enteredHighwayFromGarage || teleportDist > 45) {
      if (sim.entityFactory) {
        const pFwdX = -Math.sin(poseYaw);
        const pFwdZ = -Math.cos(poseYaw);
        for (let i = 0; i < sim.traffic.length; i++) {
          const tc = sim.traffic[i];
          const dxC = tc.worldX - poseX;
          const dzC = tc.worldZ - poseZ;
          const dC = Math.hypot(dxC, dzC);
          const fDot = dxC * pFwdX + dzC * pFwdZ;
          if (enteredHighwayFromGarage || dC < 210 || (fDot > -170 && dC < 540)) {
            sim.entityFactory.respawnTrafficVehicleInCity(
              tc,
              poseX,
              poseZ,
              sim.traffic,
              true,
              poseYaw
            );
          }
          tc.group.visible =
            Math.hypot(tc.worldX - poseX, tc.worldZ - poseZ) < 540;
        }
      }
      sim.envRig?.urbanLife.reseedDynamicBehindPlayer(poseX, poseZ, poseYaw);
    }

    const fuelL = sim.ownedCarFuelMap[car.id] ?? 48;
    sim.ownedCarFuelMap[car.id] = fuelL;
    sim.isFuelEmpty = fuelL <= 0.01;
    setFuelLitersUi(fuelL);
    setFuelMaxUi(56);
    setIsFuelEmptyUi(sim.isFuelEmpty);

    stateRefs.current.playerVehicleMode = 'car';
    stateRefs.current.lastDrivenVehicleMode = 'car';
    setPlayerVehicleMode('car');
    activateFirstPersonOnBoard('car');

    closeGarageFleetModal();
    closePcBrowserModal();
    closeAutoNpcDialogue();
    sim.audio?.playVehicleMount(true);
    commitAutoBusiness((prev) => ({ ...prev, activePlayerCarId: car.id }), 'car_mounted');
    showPopup(`ВЫ СЕЛИ В ${car.brand}`, 'cyan', `${car.modelName} · Состояние ${evaluateCarMarketValuation(car).overallConditionPct}%`);
  };

  const mountPersonalMobility = (
    mobilityId: PersonalMobilityId,
    spawnOverride?: { worldX: number; worldZ: number; headingYaw: number }
  ) => {
    if (!ensureNoActiveShiftConflict()) return;
    const unit = stateRefs.current.autoBusiness.ownedMobility[mobilityId];
    if (!unit?.owned) {
      showPopup('ТРАНСПОРТ НЕ КУПЛЕН', 'amber', 'Приобретите его на МотоСкейт Маркете или в меню гаража');
      return;
    }
    const sim = simRef.current;
    sim.audio?.init();
    const enteredHighwayFromGarage = stateRefs.current.screenMode === 'garage';
    if (enteredHighwayFromGarage) {
      stateRefs.current.screenMode = 'highway';
      setScreenMode('highway');
      sim.envRig?.setSceneMode('highway');
      sim.ensureAllTrafficReady();
      sim.orbs.forEach((o) => (o.group.visible = true));
    }
    if (stateRefs.current.playerLocation === 'interior') {
      if (sim.playerApartmentRig) sim.playerApartmentRig.rootGroup.visible = false;
      if (sim.playerDachaRig) sim.playerDachaRig.rootGroup.visible = false;
      sim.envRig?.setInteriorMode(false);
      stateRefs.current.playerLocation = 'street';
      setPlayerLocation('street');
    }

    const fallbackAnchor =
      unit.location === 'dacha_garage' ? getCountryDachaAnchor() : getPlayerGaragesAnchor();
    const poseX = spawnOverride?.worldX ?? fallbackAnchor.apronWorldX;
    const poseZ = spawnOverride?.worldZ ?? fallbackAnchor.apronWorldZ;
    const poseYaw = spawnOverride?.headingYaw ?? fallbackAnchor.facingYaw;

    hideAllPlayerVehicleRigs();
    sim.parkedVehicle = null;
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);

    const mRig = sim.ensurePlayerMobilityRig?.(mobilityId);
    if (mRig) {
      mRig.applyPaint(unit.bodyHex, unit.neonHex);
      mRig.setRiderMounted(true);
      mRig.rootGroup.visible = true;
    }

    const teleportDist = Math.hypot(poseX - sim.worldX, poseZ - sim.worldZ);
    sim.worldX = poseX;
    sim.worldZ = poseZ;
    sim.headingYaw = poseYaw;
    sim.groundY = queryCitySurface(poseX, poseZ, poseYaw).groundY;
    if (enteredHighwayFromGarage || teleportDist > 45) {
      if (sim.entityFactory) {
        const pFwdX = -Math.sin(poseYaw);
        const pFwdZ = -Math.cos(poseYaw);
        for (let i = 0; i < sim.traffic.length; i++) {
          const tc = sim.traffic[i];
          const dxC = tc.worldX - poseX;
          const dzC = tc.worldZ - poseZ;
          const dC = Math.hypot(dxC, dzC);
          const fDot = dxC * pFwdX + dzC * pFwdZ;
          if (enteredHighwayFromGarage || dC < 210 || (fDot > -170 && dC < 540)) {
            sim.entityFactory.respawnTrafficVehicleInCity(
              tc,
              poseX,
              poseZ,
              sim.traffic,
              true,
              poseYaw
            );
          }
          tc.group.visible =
            Math.hypot(tc.worldX - poseX, tc.worldZ - poseZ) < 540;
        }
      }
      sim.envRig?.urbanLife.reseedDynamicBehindPlayer(poseX, poseZ, poseYaw);
    }
    sim.speed = 0;
    sim.lateralVel = 0;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.wheelieAngle = 0;
    sim.skateSpinYaw = 0;
    sim.skateFlipRoll = 0;
    sim.skateOlliePitch = 0;
    sim.skateGrab01 = 0;
    sim.skateAirTrickName = '';
    sim.skateAirTricksCount = 0;
    sim.skateAirPoints = 0;
    sim.skateComboScore = 0;
    sim.skateComboTimer = 0;
    sim.skateGrinding = false;
    sim.parkedLatch = true;
    sim.keys = {};
    sim.hp = 100;
    setHp(100);

    const fVal =
      mobilityId === 'quad' ? sim.quadFuelLiters : mobilityId === 'moped' ? sim.mopedFuelLiters : 100;
    const fMax = mobilityId === 'quad' ? 20 : mobilityId === 'moped' ? 12 : 100;
    sim.isFuelEmpty = mobilityId !== 'escooter' && mobilityId !== 'skateboard' && fVal <= 0.01;
    setFuelLitersUi(fVal);
    setFuelMaxUi(fMax);
    setIsFuelEmptyUi(sim.isFuelEmpty);

    stateRefs.current.playerVehicleMode = mobilityId;
    stateRefs.current.lastDrivenVehicleMode = mobilityId;
    setPlayerVehicleMode(mobilityId);
    activateFirstPersonOnBoard(mobilityId);

    closeGarageFleetModal();
    closePcBrowserModal();
    closeAutoNpcDialogue();
    sim.audio?.playVehicleMount(false);
    syncAutoWorldRef.current();
    const spec = PERSONAL_MOBILITY_SPECS[mobilityId];
    showPopup(
      spec.name.toUpperCase(),
      'cyan',
      mobilityId === 'skateboard'
        ? '[W] разгон · [Space] Олли · [Q/R] флипы · [Shift] Грэб · [E] сойти'
        : `${spec.tagline}`
    );
  };

  const mountMotoBikeFromGarage = (
    bikeIdTarget: BikeId,
    spawnOverride?: { worldX: number; worldZ: number; headingYaw: number }
  ) => {
    if (!ensureNoActiveShiftConflict()) return;
    const unlocked = stateRefs.current.bestDistance >= BIKE_SPECS[bikeIdTarget].unlockDistance;
    if (!unlocked) {
      showPopup('МОТОЦИКЛ ЕЩЁ ЗАБЛОКИРОВАН', 'amber', `Пробег ${BIKE_SPECS[bikeIdTarget].unlockDistance} м откроет его`);
      return;
    }
    const sim = simRef.current;
    sim.audio?.init();
    const enteredHighwayFromGarage = stateRefs.current.screenMode === 'garage';
    if (enteredHighwayFromGarage) {
      stateRefs.current.screenMode = 'highway';
      setScreenMode('highway');
      sim.envRig?.setSceneMode('highway');
      sim.ensureAllTrafficReady();
      sim.orbs.forEach((o) => (o.group.visible = true));
    }
    if (stateRefs.current.playerLocation === 'interior') {
      if (sim.playerApartmentRig) sim.playerApartmentRig.rootGroup.visible = false;
      if (sim.playerDachaRig) sim.playerDachaRig.rootGroup.visible = false;
      sim.envRig?.setInteriorMode(false);
      stateRefs.current.playerLocation = 'street';
      setPlayerLocation('street');
    }

    stateRefs.current.bikeId = bikeIdTarget;
    stateRefs.current.previewBikeId = bikeIdTarget;
    setBikeId(bikeIdTarget);
    setPreviewBikeId(bikeIdTarget);
    applyBikeVisualPaint(bikeIdTarget);

    hideAllPlayerVehicleRigs();
    sim.parkedVehicle = null;
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);

    const prevX = sim.worldX;
    const prevZ = sim.worldZ;
    if (spawnOverride) {
      sim.worldX = spawnOverride.worldX;
      sim.worldZ = spawnOverride.worldZ;
      sim.headingYaw = spawnOverride.headingYaw;
      sim.groundY = queryCitySurface(sim.worldX, sim.worldZ, sim.headingYaw).groundY;
    } else if (stateRefs.current.playerVehicleMode === 'car' || stateRefs.current.playerVehicleMode !== 'bike') {
      const anchor = getPlayerGaragesAnchor();
      sim.worldX = anchor.apronWorldX;
      sim.worldZ = anchor.apronWorldZ;
      sim.headingYaw = anchor.facingYaw;
      sim.groundY = queryCitySurface(sim.worldX, sim.worldZ, sim.headingYaw).groundY;
    }
    const teleportDist = Math.hypot(sim.worldX - prevX, sim.worldZ - prevZ);
    if (enteredHighwayFromGarage || teleportDist > 45) {
      if (sim.entityFactory) {
        const pFwdX = -Math.sin(sim.headingYaw);
        const pFwdZ = -Math.cos(sim.headingYaw);
        for (let i = 0; i < sim.traffic.length; i++) {
          const tc = sim.traffic[i];
          const dxC = tc.worldX - sim.worldX;
          const dzC = tc.worldZ - sim.worldZ;
          const dC = Math.hypot(dxC, dzC);
          const fDot = dxC * pFwdX + dzC * pFwdZ;
          if (enteredHighwayFromGarage || dC < 210 || (fDot > -170 && dC < 540)) {
            sim.entityFactory.respawnTrafficVehicleInCity(
              tc,
              sim.worldX,
              sim.worldZ,
              sim.traffic,
              true,
              sim.headingYaw
            );
          }
          tc.group.visible =
            Math.hypot(tc.worldX - sim.worldX, tc.worldZ - sim.worldZ) < 540;
        }
      }
      sim.envRig?.urbanLife.reseedDynamicBehindPlayer(sim.worldX, sim.worldZ, sim.headingYaw);
    }

    sim.speed = 0;
    sim.parkedLatch = true;
    sim.keys = {};
    sim.isFuelEmpty = sim.bikeFuelLiters <= 0.01;
    setFuelLitersUi(sim.bikeFuelLiters);
    setFuelMaxUi(BIKE_FUEL_MAX_LITERS);
    setIsFuelEmptyUi(sim.isFuelEmpty);

    stateRefs.current.playerVehicleMode = 'bike';
    stateRefs.current.lastDrivenVehicleMode = 'bike';
    setPlayerVehicleMode('bike');
    activateFirstPersonOnBoard('bike');

    closeGarageFleetModal();
    closePcBrowserModal();
    saveManager.update(
      (d) => {
        d.selectedBike = bikeIdTarget;
      },
      true,
      'bike_swapped_in_garage'
    );
    syncAutoWorldRef.current();
    sim.audio?.playVehicleMount(false);
    showPopup(`ВЫ СЕЛИ НА ${BIKE_SPECS[bikeIdTarget].name.toUpperCase()}`, 'cyan', 'Мотоцикл готов к выезду из гаража');
  };

  const openGarageFleetModal = (
    tab: 'city_garage' | 'dacha_garage' | 'moto_mobility' | 'market' = 'city_garage',
    initialCarId?: string | null
  ) => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    sim.keys = {};
    sim.touchGas = false;
    sim.touchBrake = false;
    stateRefs.current.isGarageFleetOpen = true;
    stateRefs.current.isHudMenuOpen = false;
    setIsHudMenuOpen(false);
    setGarageFleetModal({ initialTab: tab, initialCarId });
  };

  const closeGarageFleetModal = () => {
    stateRefs.current.isGarageFleetOpen = false;
    setGarageFleetModal(null);
  };

  const openPcBrowserModal = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playSmartHomeClick();
    sim.keys = {};
    stateRefs.current.isPcBrowserOpen = true;
    setIsPcBrowserOpen(true);
  };

  const closePcBrowserModal = () => {
    stateRefs.current.isPcBrowserOpen = false;
    setIsPcBrowserOpen(false);
  };

  const openAutoNpcById = (npcId: string, lotId?: string, carId?: string) => {
    const env = simRef.current.envRig;
    if (!env) return;
    const spec = env.autoWorld.getNpcSpecs().find((n) => n.id === npcId);
    if (!spec) return;
    const snap = env.autoWorld.getNpcSnapshot(npcId);
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    simRef.current.keys = {};
    stateRefs.current.talkingNpcId = npcId;
    stateRefs.current.isAutoNpcOpen = true;
    setAutoNpcDialogue({
      npcSpec: spec,
      npcActivity: snap?.activity || spec.waypoints[0]?.activity || 'На посту',
      lotId: lotId ?? null,
      carId: carId ?? null,
    });
  };

  const closeAutoNpcDialogue = () => {
    stateRefs.current.talkingNpcId = null;
    stateRefs.current.isAutoNpcOpen = false;
    setAutoNpcDialogue(null);
  };

  const handleBuyMobilityUnit = (mobilityId: PersonalMobilityId) => {
    const spec = PERSONAL_MOBILITY_SPECS[mobilityId];
    const curUnit = stateRefs.current.autoBusiness.ownedMobility[mobilityId];
    if (curUnit?.owned) return;
    const cash = saveManager.load().tuningCredits;
    if (cash < spec.priceUsd) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(spec.priceUsd)}`);
      return;
    }
    simRef.current.audio?.init();
    simRef.current.audio?.playUnlockFanfare();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedMobility: {
          ...prev.ownedMobility,
          [mobilityId]: {
            ...prev.ownedMobility[mobilityId],
            owned: true,
          },
        },
        dealsHistory: [
          {
            id: `buy_mob_${Date.now()}_${mobilityId}`,
            timestamp: Date.now(),
            kind: 'buy' as const,
            title: `Покупка: ${spec.name}`,
            amountUsd: -spec.priceUsd,
            detail: `Доставлен в ваш гараж (${spec.maker})`,
          },
          ...prev.dealsHistory,
        ].slice(0, 40),
      }),
      'mobility_purchased',
      -spec.priceUsd
    );
    showPopup(`КУПЛЕНО: ${spec.name.toUpperCase()}`, 'amber', 'Уже припарковано в гараже');
  };

  const handleBuyMarketLot = (
    lotId: string,
    negotiatedPriceUsd: number,
    targetGarage: GarageLocationId
  ) => {
    const lot = stateRefs.current.autoBusiness.marketLots.find((l) => l.lotId === lotId);
    if (!lot) return;
    const price = Math.max(250, Math.round(negotiatedPriceUsd));
    const cash = saveManager.load().tuningCredits;
    if (cash < price) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(price)}`);
      return;
    }
    const newCar: OwnedCarRecord = {
      id: `car_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      catalogKey: lot.catalogKey,
      brand: lot.brand,
      modelName: lot.modelName,
      categoryLabel: lot.categoryLabel,
      chassisId: lot.chassisId,
      sourceType: lot.isWrecked ? 'wrecked' : 'used',
      location: targetGarage,
      storedLocationFallback: targetGarage,
      condition: { ...lot.condition },
      upgrades: {
        engine: 0,
        brakes: 0,
        suspension: 0,
        paintHex: lot.paintHex,
        neonHex: lot.neonHex,
      },
      purchasePriceUsd: price,
      investedRepairUsd: 0,
      baseMarketValueUsd: lot.baseMarketValueUsd,
      acquiredAt: Date.now(),
    };
    simRef.current.audio?.init();
    simRef.current.audio?.playUnlockFanfare();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: [...prev.ownedCars, newCar],
        marketLots: prev.marketLots.filter((l) => l.lotId !== lotId),
        dealsHistory: [
          {
            id: `buy_lot_${Date.now()}_${newCar.id}`,
            timestamp: Date.now(),
            kind: 'buy' as const,
            title: `Куплен лот: ${newCar.brand} ${newCar.modelName}`,
            amountUsd: -price,
            detail: `${targetGarage === 'dacha_garage' ? 'Гараж на даче' : 'Городской гараж'} · ${lot.isWrecked ? 'Битый' : 'Б/У'}`,
          },
          ...prev.dealsHistory,
        ].slice(0, 40),
      }),
      'market_lot_purchased',
      -price
    );
    showPopup(
      `АВТО ДОСТАВЛЕНО: ${newCar.modelName.toUpperCase()}`,
      'amber',
      `Припарковано в ${targetGarage === 'dacha_garage' ? 'гараже на даче' : 'городском гараже'}`
    );
  };

  const handleBuyShowroomCarOnline = (
    item: ShowroomCarCatalogItem,
    targetGarage: GarageLocationId
  ) => {
    const cash = saveManager.load().tuningCredits;
    if (cash < item.cost) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(item.cost)}`);
      return;
    }
    const newCar = createShowroomCarRecord(item, targetGarage);
    simRef.current.audio?.init();
    simRef.current.audio?.playUnlockFanfare();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: [...prev.ownedCars, newCar],
        dealsHistory: [
          {
            id: `buy_show_${Date.now()}_${newCar.id}`,
            timestamp: Date.now(),
            kind: 'buy' as const,
            title: `Автосалон онлайн: ${item.brand} ${item.modelName}`,
            amountUsd: -item.cost,
            detail: targetGarage === 'dacha_garage' ? 'Доставка на дачу' : 'Доставка в гараж у дома',
          },
          ...prev.dealsHistory,
        ].slice(0, 40),
      }),
      'showroom_car_online_purchased',
      -item.cost,
      (d) => {
        if (!d.ownedShowroomCars.includes(item.index)) {
          d.ownedShowroomCars = [...d.ownedShowroomCars, item.index];
        }
      }
    );
    setOwnedShowroomCars(saveManager.load().ownedShowroomCars);
    stateRefs.current.ownedShowroomCars = saveManager.load().ownedShowroomCars;
    showPopup(`ПОКУПКА ОФОРМЛЕНА: ${item.modelName.toUpperCase()}`, 'amber');
  };

  const handleRefreshMarketLots = () => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    const now = Date.now();
    const fresh = generateAutoMarketLots(now);
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        marketLots: fresh,
        marketLotsRefreshedAtTs: now,
      }),
      'market_lots_refreshed'
    );
    showPopup('АВТОРЫНОК ОБНОВЛЁН', 'cyan', `Привезены ${fresh.length} свежих лотов`);
  };

  const handleTransferCarGarage = (carId: string, target: GarageLocationId) => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId ? { ...c, location: target, storedLocationFallback: target } : c
        ),
      }),
      'car_garage_transferred'
    );
    showPopup('ПЕРЕПАРКОВКА ВЫПОЛНЕНА', 'cyan', target === 'dacha_garage' ? 'Перенесено на дачу' : 'Перенесено в гараж у дома');
  };

  const handleInstantRepairCar = (
    carId: string,
    part: 'body' | 'engine' | 'suspension' | 'all'
  ) => {
    const car = stateRefs.current.autoBusiness.ownedCars.find((c) => c.id === carId);
    if (!car) return;
    const val = evaluateCarMarketValuation(car);
    const cost =
      part === 'all'
        ? Math.max(40, val.estimatedFullRepairCostUsd)
        : Math.max(30, Math.round(val.estimatedFullRepairCostUsd * 0.42));
    const cash = saveManager.load().tuningCredits;
    if (cash < cost) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(cost)}`);
      return;
    }
    simRef.current.audio?.init();
    simRef.current.audio?.playPneumaticWrench();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) => {
          if (c.id !== carId) return c;
          return {
            ...c,
            investedRepairUsd: c.investedRepairUsd + cost,
            condition: {
              ...c.condition,
              bodyHealth: part === 'body' || part === 'all' ? 100 : c.condition.bodyHealth,
              engineHealth: part === 'engine' || part === 'all' ? 100 : c.condition.engineHealth,
              suspensionHealth:
                part === 'suspension' || part === 'all' ? 100 : c.condition.suspensionHealth,
            },
          };
        }),
        dealsHistory: [
          {
            id: `rep_${Date.now()}_${carId}`,
            timestamp: Date.now(),
            kind: 'repair' as const,
            title: `Ремонт: ${car.modelName}`,
            amountUsd: -cost,
            detail: part === 'all' ? 'Полное восстановление узлов' : `Ремонт (${part})`,
          },
          ...prev.dealsHistory,
        ].slice(0, 40),
      }),
      'car_repaired',
      -cost
    );
    if (stateRefs.current.activeOwnedCarId === carId) {
      simRef.current.hp = 100;
      setHp(100);
      simRef.current.playerCarCond?.applyCondition({
        bodyHealth: 100,
        engineHealth: 100,
        cleanliness: car.condition.cleanliness,
      });
    }
  };

  const handleInstantWashCar = (carId: string) => {
    const car = stateRefs.current.autoBusiness.ownedCars.find((c) => c.id === carId);
    if (!car) return;
    const val = evaluateCarMarketValuation(car);
    const cost = Math.max(25, val.washCostUsd);
    const cash = saveManager.load().tuningCredits;
    if (cash < cost) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(cost)}`);
      return;
    }
    simRef.current.audio?.init();
    simRef.current.audio?.playCarWashSpray();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId
            ? {
                ...c,
                investedRepairUsd: c.investedRepairUsd + cost,
                condition: { ...c.condition, cleanliness: 100 },
              }
            : c
        ),
        dealsHistory: [
          {
            id: `wash_${Date.now()}_${carId}`,
            timestamp: Date.now(),
            kind: 'wash' as const,
            title: `Детейлинг-мойка: ${car.modelName}`,
            amountUsd: -cost,
            detail: 'Кузов и салон отполированы до 100%',
          },
          ...prev.dealsHistory,
        ].slice(0, 40),
      }),
      'car_washed',
      -cost
    );
    if (stateRefs.current.activeOwnedCarId === carId) {
      simRef.current.playerCarCond?.applyCondition({
        ...car.condition,
        cleanliness: 100,
      });
    }
  };

  const handleUpgradeCarPart = (
    carId: string,
    part: 'engine' | 'brakes' | 'suspension'
  ) => {
    const car = stateRefs.current.autoBusiness.ownedCars.find((c) => c.id === carId);
    if (!car) return;
    const curLvl = car.upgrades[part] || 0;
    if (curLvl >= 3) return;
    const cost = Math.round(320 * (curLvl + 1) * Math.max(0.75, car.baseMarketValueUsd / 3500));
    const cash = saveManager.load().tuningCredits;
    if (cash < cost) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(cost)}`);
      return;
    }
    simRef.current.audio?.init();
    simRef.current.audio?.playPneumaticWrench();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId
            ? {
                ...c,
                investedRepairUsd: c.investedRepairUsd + cost,
                upgrades: { ...c.upgrades, [part]: curLvl + 1 },
              }
            : c
        ),
      }),
      'car_upgraded',
      -cost
    );
    showPopup(`ТЮНИНГ УРОВЕНЬ ${curLvl + 1}`, 'amber', `${car.modelName} · ${part.toUpperCase()}`);
  };

  const handlePaintCar = (carId: string, paintHex: string, neonHex: string) => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    const nextRes = commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId
            ? { ...c, upgrades: { ...c.upgrades, paintHex, neonHex } }
            : c
        ),
      }),
      'car_painted'
    );
    if (stateRefs.current.activeOwnedCarId === carId) {
      const updatedCar = nextRes.nextAb.ownedCars.find((c) => c.id === carId);
      if (updatedCar) {
        const wasVisible = Boolean(simRef.current.playerCarRoot?.visible);
        simRef.current.ensurePlayerCarRig?.(updatedCar);
        if (simRef.current.playerCarRoot) {
          simRef.current.playerCarRoot.visible = wasVisible;
        }
      }
    }
  };

  const handleListCarOnline = (carId: string, priceUsd: number | undefined) => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId ? { ...c, onlineListingPriceUsd: priceUsd } : c
        ),
      }),
      priceUsd ? 'car_listed_online' : 'car_unlisted_online'
    );
    showPopup(
      priceUsd ? `ОБЪЯВЛЕНИЕ НА АВТОНОЧЬ.COM: $${priceUsd}` : 'ОБЪЯВЛЕНИЕ СНЯТО',
      'cyan',
      priceUsd ? 'Ждём отклик онлайн-покупателя' : undefined
    );
  };

  const handleHireCrewJob = (
    carId: string,
    jobType: CrewJobType,
    npcId: string,
    npcName: string,
    costUsd: number,
    durationSec: number,
    targetLocation?: GarageLocationId
  ) => {
    const car = stateRefs.current.autoBusiness.ownedCars.find((c) => c.id === carId);
    if (!car) return;
    if (car.location === 'on_consignment' || car.location === 'crew_in_service') {
      showPopup('АВТО ЗАНЯТО', 'amber', 'Дождитесь завершения текущей задачи');
      return;
    }
    const cash = saveManager.load().tuningCredits;
    if (cash < costUsd) {
      showPopup('НЕДОСТАТОЧНО СРЕДСТВ', 'danger', `Нужно ${formatUsd(costUsd)}`);
      return;
    }
    const now = Date.now();
    simRef.current.audio?.init();
    simRef.current.audio?.playPneumaticWrench();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId ? { ...c, location: 'crew_in_service' } : c
        ),
        crewJobs: [
          ...prev.crewJobs,
          {
            id: `job_${now}_${carId}`,
            carId,
            vehicleLabel: `${car.brand} ${car.modelName}`,
            npcId,
            npcName,
            jobType,
            costUsd,
            startedAtTs: now,
            completesAtTs: now + Math.max(5, durationSec) * 1000,
            targetLocation: targetLocation ?? car.storedLocationFallback,
          },
        ],
        dealsHistory: [
          {
            id: `crew_${now}_${carId}`,
            timestamp: now,
            kind: 'crew' as const,
            title: `Наряд: ${npcName}`,
            amountUsd: -costUsd,
            detail: `${car.modelName} (${jobType})`,
          },
          ...prev.dealsHistory,
        ].slice(0, 40),
      }),
      'crew_job_hired',
      -costUsd
    );
    showPopup(`ПЕРЕДАНО МАСТЕРУ: ${npcName.toUpperCase()}`, 'cyan', `${car.modelName} принята в работу`);
  };

  const handleStartCarConsignment = (
    carId: string,
    venueKind: 'car_dealership' | 'auto_market',
    strategy: ConsignmentStrategyId,
    npcId = 'market_booth_vadim',
    npcName = 'Вадим Брокер'
  ) => {
    const car = stateRefs.current.autoBusiness.ownedCars.find((c) => c.id === carId);
    if (!car) return;
    if (car.id === stateRefs.current.activeOwnedCarId && stateRefs.current.playerVehicleMode === 'car') {
      showPopup('ВЫЙДИТЕ ИЗ АВТО ПЕРЕД КОМИССИЕЙ', 'amber', 'Пересядьте на другой транспорт или выйдите из машины');
      return;
    }
    const val = evaluateCarMarketValuation(car);
    const params = getConsignmentOfferParameters(val.fairMarketUsd, strategy);
    const now = Date.now();
    const resolvesAtTs = computeRandomConsignmentResolveTs(strategy, val.overallConditionPct, now);
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId
            ? {
                ...c,
                location: 'on_consignment',
                onlineListingPriceUsd: undefined,
                consignmentOrder: {
                  venueKind,
                  venueName:
                    venueKind === 'car_dealership'
                      ? 'Комиссия автосалона'
                      : 'Авторынок «Ночной Базар»',
                  brokerNpcId: npcId,
                  brokerName: npcName,
                  listedPriceUsd: params.listedPriceUsd,
                  commissionPct: params.commissionPct,
                  strategy,
                  listedAtTs: now,
                  resolvesAtTs,
                },
              }
            : c
        ),
      }),
      'car_consigned'
    );
    showPopup(
      'ВЫСТАВЛЕНО НА КОМИССИЮ',
      'amber',
      `${car.modelName} · Ориентир $${params.listedPriceUsd} (${npcName} ищет покупателя)`
    );
  };

  const handleStartMotoConsignment = (
    bikeIdTarget: BikeId,
    venueKind: 'car_dealership' | 'auto_market',
    strategy: ConsignmentStrategyId,
    npcId: string,
    npcName: string
  ) => {
    if (stateRefs.current.autoBusiness.motoConsignments.some((m) => m.bikeId === bikeIdTarget)) {
      return;
    }
    const baseVal = 950 + BIKE_ORDER.indexOf(bikeIdTarget) * 480;
    const params = getConsignmentOfferParameters(baseVal, strategy);
    const now = Date.now();
    const resolvesAtTs = computeRandomConsignmentResolveTs(strategy, 94, now);
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        motoConsignments: [
          ...prev.motoConsignments,
          {
            bikeId: bikeIdTarget,
            bikeName: BIKE_SPECS[bikeIdTarget].name,
            venueKind,
            venueName:
              venueKind === 'car_dealership' ? 'Комиссия автосалона' : 'Авторынок «Ночной Базар»',
            brokerNpcId: npcId,
            brokerName: npcName,
            listedPriceUsd: params.listedPriceUsd,
            commissionPct: params.commissionPct,
            strategy,
            listedAtTs: now,
            resolvesAtTs,
          },
        ],
      }),
      'moto_consigned'
    );
    showPopup('МОТОЦИКЛ ПРИНЯТ НА КОМИССИЮ', 'amber', `${BIKE_SPECS[bikeIdTarget].name} · Брокер ${npcName}`);
  };

  const handleCancelConsignment = (carId: string) => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.map((c) =>
          c.id === carId
            ? { ...c, location: c.storedLocationFallback, consignmentOrder: undefined }
            : c
        ),
      }),
      'car_consignment_cancelled'
    );
    showPopup('МАШИНА ВОЗВРАЩЕНА В ГАРАЖ', 'cyan');
  };

  const handleSellCarDirectToBuyer = (
    carId: string,
    agreedPriceUsd: number,
    buyerName: string
  ) => {
    const car = stateRefs.current.autoBusiness.ownedCars.find((c) => c.id === carId);
    if (!car) return;
    if (car.id === stateRefs.current.activeOwnedCarId && stateRefs.current.playerVehicleMode === 'car') {
      showPopup('ВЫЙДИТЕ ИЗ МАШИНЫ ПЕРЕД ПРОДАЖЕЙ', 'amber');
      return;
    }
    const price = Math.max(250, Math.round(agreedPriceUsd));
    const profit = price - car.purchasePriceUsd - car.investedRepairUsd;
    simRef.current.audio?.init();
    simRef.current.audio?.playDealCompleteChime();
    commitAutoBusiness(
      (prev) => ({
        ...prev,
        ownedCars: prev.ownedCars.filter((c) => c.id !== carId),
        totalFlippedCarsCount: prev.totalFlippedCarsCount + 1,
        totalFlipProfitUsd: prev.totalFlipProfitUsd + profit,
        dealsHistory: [
          {
            id: `sell_${Date.now()}_${carId}`,
            timestamp: Date.now(),
            kind: 'sell_direct' as const,
            title: `Продано с рук: ${car.brand} ${car.modelName}`,
            amountUsd: price,
            detail: `Покупатель: ${buyerName} (${profit >= 0 ? `+$${profit}` : `-$${Math.abs(profit)}`} прибыль)`,
          },
          ...prev.dealsHistory,
        ].slice(0, 40),
      }),
      'car_sold_direct',
      price
    );
    showPopup(`ПРОДАНО ЗА $${price}!`, 'amber', `${car.modelName} → ${buyerName}`);
  };

  const tryWorldAutoInteract = (): boolean => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.isGameOver ||
      stateRefs.current.isPaused ||
      stateRefs.current.playerLocation === 'interior' ||
      !sim.envRig
    ) {
      return false;
    }
    const isOnFoot = stateRefs.current.playerVehicleMode === 'on_foot';
    const target = sim.envRig.autoWorld.queryNearestInteraction(sim.worldX, sim.worldZ, isOnFoot);
    if (!target) return false;

    if (target.kind === 'npc') {
      openAutoNpcById(target.npcId);
      return true;
    }
    if (target.kind === 'garage_terminal') {
      openGarageFleetModal(
        target.garageLocation === 'dacha_garage' ? 'dacha_garage' : 'city_garage'
      );
      return true;
    }
    if (target.kind === 'garage_bike') {
      if (!isOnFoot) return false;
      mountMotoBikeFromGarage(target.bikeId, {
        worldX: target.worldX,
        worldZ: target.worldZ,
        headingYaw: stateRefs.current.playerVehicleMode === 'on_foot' ? sim.headingYaw : 0,
      });
      return true;
    }
    if (target.kind === 'garage_mobility') {
      if (!isOnFoot) return false;
      mountPersonalMobility(target.mobilityId, {
        worldX: target.worldX,
        worldZ: target.worldZ,
        headingYaw: sim.headingYaw,
      });
      return true;
    }
    if (target.kind === 'garage_car') {
      if (!isOnFoot) return false;
      mountOwnedCar(target.car.id, {
        worldX: target.worldX,
        worldZ: target.worldZ,
        headingYaw: sim.headingYaw,
      });
      return true;
    }
    if (target.kind === 'market_lot') {
      openAutoNpcById(target.lot.sellerNpcId, target.lot.lotId);
      return true;
    }
    if (target.kind === 'dacha_porch') {
      if (!isOnFoot) return false;
      enterPlayerDachaBuilding();
      return true;
    }
    return false;
  };

  const tryWorldAutoSecondaryInteract = (): boolean => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.playerLocation === 'interior' ||
      !sim.envRig
    ) {
      return false;
    }
    const isOnFoot = stateRefs.current.playerVehicleMode === 'on_foot';
    const target = sim.envRig.autoWorld.queryNearestInteraction(sim.worldX, sim.worldZ, isOnFoot);
    if (!target) return false;
    if (target.kind === 'garage_car') {
      openGarageFleetModal(
        target.car.location === 'dacha_garage' ? 'dacha_garage' : 'city_garage',
        target.car.id
      );
      return true;
    }
    if (target.kind === 'garage_bike' || target.kind === 'garage_mobility') {
      openGarageFleetModal('moto_mobility');
      return true;
    }
    if (target.kind === 'market_lot') {
      openGarageFleetModal('market');
      return true;
    }
    if (target.kind === 'dacha_porch') {
      openGarageFleetModal('dacha_garage');
      return true;
    }
    return false;
  };

  const actionsRef = useRef({
    togglePause: () => {},
    launchHighwayRace: () => {},
    openGarage: () => {},
    cycleCamera: () => {},
    toggleMouseLookLock: () => {},
    toggleDashboardStyle: () => {},
    toggleMusic: () => {},
    nextRadioTrack: () => {},
    cycleRideMode: () => {},
    selectRideMode: (_mode: RideSpeedMode) => {},
    cycleWeather: () => {},
    toggleHighBeam: () => {},
    toggleTransmission: () => {},
    shiftGear: (_delta: -1 | 1) => {},
    honkHorn: () => {},
    toggleZen: () => {},
    triggerDodge: (_dir: -1 | 1) => {},
    tryPizzaInteract: () => false as boolean,
    tryPaddockInteract: () => false as boolean,
    tryGasStationRefuel: () => false as boolean,
    tryWorldAutoInteract: () => false as boolean,
    tryWorldAutoSecondaryInteract: () => false as boolean,
    openPcBrowserModal: () => {},
    closePcBrowserModal: () => {},
    closeGarageFleetModal: () => {},
    closeAutoNpcDialogue: () => {},
    dismountCurrentVehicle: () => false as boolean,
    mountParkedVehicle: () => false as boolean,
    toggleHeadwearHotkey: () => {},
    toggleDropOrPickupBagHotkey: () => {},
    openIntercomModal: () => false as boolean,
    closeIntercomModal: () => {},
    enterPlayerHomeBuilding: () => {},
    enterPlayerDachaBuilding: () => {},
    exitPlayerHomeBuilding: () => {},
    openCityMap: () => {},
    closeCityMap: () => {},
    selectElevatorFloor: (_floor: 1 | 2 | 3 | 4) => {},
    openStoWorkshop: (
      _chainName: string,
      _zoneKey: string,
      _exitX: number,
      _exitZ: number,
      _exitYaw: number
    ) => {},
    closeStoWorkshop: () => {},
    openDealershipShowroom: (
      _chainName: string,
      _zoneKey: string,
      _rosterIndices: number[],
      _exitX: number,
      _exitZ: number,
      _exitYaw: number
    ) => {},
    closeDealershipShowroom: () => {},
    openPizzaDispatch: (_preferredPizzeriaId?: PizzeriaLocation['id']) => {},
    closePizzaDispatch: () => {},
    openProfessionsHub: (_profId?: ProfessionId) => {},
    closeProfessionsHub: () => {},
    openMidnightGp: () => {},
    closeMidnightGp: () => {},
    abandonNightMotoRace: () => {},
    openTransitRoutePicker: () => {},
    closeTransitRoutePicker: () => {},
    openTaxiDispatch: () => {},
    closeTaxiDispatch: () => {},
  });

  const applyBikeVisualPaint = (
    targetBikeId: BikeId,
    paintsMap = stateRefs.current.bikePaints
  ) => {
    const paint = paintsMap[targetBikeId] || {
      bodyHex: BIKE_SPECS[targetBikeId].defaultBodyHex,
      neonHex: BIKE_SPECS[targetBikeId].defaultNeonHex,
    };
    simRef.current.superbikeRig?.applyPaint(paint.bodyHex, paint.neonHex);
    simRef.current.cockpitRig?.applyPaint(paint.bodyHex, paint.neonHex);
    simRef.current.envRig?.setGarageNeon(paint.neonHex);
  };

  const handleProfileRestored = (profile: SaveProfileV2) => {
    const sim = simRef.current;

    stateRefs.current.bikeId = profile.selectedBike;
    stateRefs.current.previewBikeId = profile.selectedBike;
    stateRefs.current.bikePaints = { ...profile.bikePaints };
    stateRefs.current.bestDistance = profile.bestDistance;
    stateRefs.current.equippedTire = profile.equippedTire;
    stateRefs.current.upgradeLevels = { ...profile.upgradeLevels };
    stateRefs.current.ownedShowroomCars = [...profile.ownedShowroomCars];
    stateRefs.current.cameraMode = profile.settings.cameraMode;
    stateRefs.current.dashboardStyle = profile.settings.dashboardStyle;
    stateRefs.current.weatherPreset = profile.settings.weatherPreset;
    stateRefs.current.transmissionMode = profile.settings.transmissionMode;

    const restoredAppearance = sanitizePlayerAppearance(profile.playerAppearance);
    stateRefs.current.playerAppearance = restoredAppearance;
    setPlayerAppearance(restoredAppearance);
    if (restoredAppearance.hatId !== 'none') {
      lastWornHeadwearRef.current = restoredAppearance.hatId;
    }
    sim.droppedBag = null;
    if (sim.droppedBagRig) {
      sim.droppedBagRig.rootGroup.visible = false;
    }
    lastDroppedBagKeyRef.current = '';
    setDroppedBagUi(null);
    sim.playerCharacterRig?.setBagCarried(true);
    sim.playerCharacterRig?.setAppearance(restoredAppearance);
    sim.playerApartmentRig?.setShowcaseAppearance(restoredAppearance);
    sim.playerDachaRig?.setShowcaseAppearance(restoredAppearance);

    const restoredMissionState = sanitizeMissionState(profile.missionState);
    stateRefs.current.missionState = restoredMissionState;
    lastSyncedMissionRef.current = restoredMissionState;

    const restoredPizzaState = sanitizePizzaProfessionState(profile.pizzaState);
    stateRefs.current.pizzaState = restoredPizzaState;
    lastSyncedPizzaRef.current = restoredPizzaState;

    const restoredCareerState = migratePizzaAndMissionsToCareer(
      profile.careerState,
      restoredPizzaState,
      restoredMissionState,
      cloudSaveAdapter.getSession()
    );
    stateRefs.current.careerState = restoredCareerState;
    lastSyncedCareerRef.current = restoredCareerState;

    setBikeId(profile.selectedBike);
    setPreviewBikeId(profile.selectedBike);
    setBikePaints({ ...profile.bikePaints });
    setBestDistance(profile.bestDistance);
    setCareerNearMisses(profile.totalNearMisses);
    setTuningCredits(profile.tuningCredits);
    setOwnedTires([...profile.ownedTires]);
    setEquippedTire(profile.equippedTire);
    setUpgradeLevels({ ...profile.upgradeLevels });
    setOwnedShowroomCars([...profile.ownedShowroomCars]);
    setMissionState(restoredMissionState);
    setPizzaState(restoredPizzaState);
    setCareerState(restoredCareerState);
    const restoredRaceProgress = sanitizeNightMotoRaceProgress(
      profile.nightMotoRace ?? restoredCareerState.nightMotoRace ?? createDefaultNightMotoRaceProgress()
    );
    stateRefs.current.raceProgress = restoredRaceProgress;
    setRaceProgress(restoredRaceProgress);
    if (sim.activeRaceState) {
      abandonNightMotoRace(true);
    }
    stateRefs.current.isMidnightGpOpen = false;
    setIsMidnightGpOpen(false);
    stateRefs.current.isRaceResultOpen = false;
    setRaceResultSummary(null);
    const restoredAutoBiz = sanitizeAutoBusinessState(
      profile.autoBusiness,
      profile.ownedShowroomCars,
      restoredCareerState,
      SHOWROOM_VEHICLE_CATALOG
    );
    stateRefs.current.autoBusiness = restoredAutoBiz;
    stateRefs.current.activeOwnedCarId = restoredAutoBiz.activePlayerCarId ?? null;
    setAutoBusiness(restoredAutoBiz);
    setActiveOwnedCarId(restoredAutoBiz.activePlayerCarId ?? null);
    syncAutoWorldRef.current();
    sim.bikeFuelLiters = profile.bikeFuelLiters;
    sim.marshrutkaFuelLiters = profile.marshrutkaFuelLiters;
    sim.taxiFuelLiters = profile.taxiFuelLiters ?? TAXI_FUEL_MAX_LITERS;
    sim.preparedStopKey = '';
    sim.startedStopExchangeKey = '';
    sim.prevTransitDoorOpen = Boolean(restoredCareerState.activeTransitShift?.doorOpen);
    sim.transitWaypointIndex = 0;
    sim.transitLastStopIndex = restoredCareerState.activeTransitShift?.currentStopIndex ?? 0;
    sim.preparedTaxiPickupKey = '';
    sim.prevTaxiDoorOpen = false;
    sim.prevTaxiSpeedKmh = 0;
    sim.taxiHarshBrakeCooldown = 0;
    sim.envRig?.urbanLife.cancelMarshrutkaStopExchange();
    sim.envRig?.urbanLife.cancelTaxiPassengerExchange();

    let finalRestoredCareer = restoredCareerState;
    if (finalRestoredCareer.activeTaxiOrder) {
      const rawTaxi = finalRestoredCareer.activeTaxiOrder;
      const safePhase =
        rawTaxi.phase === 'boarding'
          ? 'to_pickup'
          : rawTaxi.phase === 'alighting'
            ? 'in_transit'
            : rawTaxi.phase;
      const cleanTaxi: ActiveTaxiOrder = {
        ...rawTaxi,
        phase: safePhase,
        doorOpen: false,
        boardingProgress01: safePhase === 'in_transit' ? 1 : 0,
      };
      finalRestoredCareer = {
        ...finalRestoredCareer,
        activeTaxiOrder: cleanTaxi,
        activeMission: createMissionFromTaxiOrder(cleanTaxi),
      };
      const isPickupTarget = cleanTaxi.phase === 'to_pickup';
      const taxiPose = computeTaxiRoadPose(
        isPickupTarget ? cleanTaxi.pickupWorldX : cleanTaxi.dropoffWorldX,
        isPickupTarget ? cleanTaxi.pickupWorldZ : cleanTaxi.dropoffWorldZ,
        isPickupTarget ? cleanTaxi.pickupHeadingYaw : cleanTaxi.dropoffHeadingYaw,
        38
      );
      sim.worldX = taxiPose.worldX;
      sim.worldZ = taxiPose.worldZ;
      sim.headingYaw = taxiPose.headingYaw;
      sim.speed = 0;
      sim.parkedLatch = true;
      sim.parkedVehicle = null;
      sim.hp = Math.max(45, sim.hp);
      if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
      if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
      const tRig = sim.ensurePlayerTaxiRig?.(cleanTaxi.tier);
      if (tRig) {
        tRig.setTier(cleanTaxi.tier);
        tRig.rootGroup.visible = stateRefs.current.screenMode === 'highway';
      }
      if (isPickupTarget && stateRefs.current.screenMode === 'highway') {
        sim.preparedTaxiPickupKey = cleanTaxi.orderId;
        sim.envRig?.urbanLife.prepareTaxiPickupPassenger({
          pickupWorldX: cleanTaxi.pickupWorldX,
          pickupWorldZ: cleanTaxi.pickupWorldZ,
          pickupHeadingYaw: cleanTaxi.pickupHeadingYaw,
          charKind: cleanTaxi.clientCharKind,
          seed: cleanTaxi.clientAppearanceSeed,
        });
      }
      stateRefs.current.playerVehicleMode = 'taxi';
      stateRefs.current.lastDrivenVehicleMode = 'taxi';
      setPlayerVehicleMode('taxi');
      setParkedVehicleKind(null);
      setNearParkedVehiclePrompt(null);
      sim.routeObstacleRig?.clear();
    } else {
      if (
        stateRefs.current.playerVehicleMode === 'taxi' ||
        (stateRefs.current.playerVehicleMode === 'on_foot' &&
          stateRefs.current.lastDrivenVehicleMode === 'taxi')
      ) {
        restoreBikeFromTaxi(false);
      }
      if (finalRestoredCareer.activeTransitShift) {
        sim.routeObstacleRig?.syncRouteObstacles(
          finalRestoredCareer.activeTransitShift.obstacles || []
        );
        const shiftRoute = getTransitRouteById(finalRestoredCareer.activeTransitShift.routeId);
        if (shiftRoute) {
          const curStop =
            finalRestoredCareer.activeTransitShift.stops[
              finalRestoredCareer.activeTransitShift.currentStopIndex
            ];
          const nearRefX = curStop?.worldX ?? sim.worldX;
          const nearRefZ = curStop?.worldZ ?? sim.worldZ;
          const mPose = getSpawnPoseForTransitShift(shiftRoute, nearRefX, nearRefZ);
          sim.worldX = mPose.worldX;
          sim.worldZ = mPose.worldZ;
          sim.headingYaw = mPose.headingYaw;
          sim.speed = 0;
          sim.parkedLatch = true;
          sim.parkedVehicle = null;
        }
        stateRefs.current.playerVehicleMode = 'marshrutka';
        stateRefs.current.lastDrivenVehicleMode = 'marshrutka';
        setPlayerVehicleMode('marshrutka');
        setParkedVehicleKind(null);
        setNearParkedVehiclePrompt(null);
        const mRig = sim.ensurePlayerMarshrutkaRig?.(finalRestoredCareer.activeTransitShift.routeId);
        if (mRig) {
          mRig.setRoute(finalRestoredCareer.activeTransitShift.routeId);
          mRig.rootGroup.visible = stateRefs.current.screenMode === 'highway';
        }
        if (stateRefs.current.screenMode === 'highway') {
          sim.ensureAllTrafficReady();
          sim.entityFactory?.assignPlayerRouteSisters(
            sim.traffic,
            finalRestoredCareer.activeTransitShift.routeId,
            sim.worldX,
            sim.worldZ,
            sim.headingYaw
          );
          sim.envRig?.urbanLife.reseedDynamicBehindPlayer(
            sim.worldX,
            sim.worldZ,
            sim.headingYaw
          );
        }
      } else if (stateRefs.current.playerVehicleMode === 'marshrutka') {
        restoreBikeFromMarshrutka(false);
      } else {
        sim.routeObstacleRig?.clear();
      }
    }

    stateRefs.current.careerState = finalRestoredCareer;
    lastSyncedCareerRef.current = finalRestoredCareer;
    setCareerState(finalRestoredCareer);

    const vModeNow: 'bike' | 'marshrutka' | 'taxi' = finalRestoredCareer.activeTaxiOrder
      ? 'taxi'
      : finalRestoredCareer.activeTransitShift
        ? 'marshrutka'
        : 'bike';
    const fValNow =
      vModeNow === 'taxi'
        ? sim.taxiFuelLiters
        : vModeNow === 'marshrutka'
          ? sim.marshrutkaFuelLiters
          : sim.bikeFuelLiters;
    const fMaxNow =
      vModeNow === 'taxi'
        ? TAXI_FUEL_MAX_LITERS
        : vModeNow === 'marshrutka'
          ? MARSHRUTKA_FUEL_MAX_LITERS
          : BIKE_FUEL_MAX_LITERS;
    sim.isFuelEmpty = fValNow <= 0.01;
    setFuelLitersUi(fValNow);
    setFuelMaxUi(fMaxNow);
    setIsFuelEmptyUi(sim.isFuelEmpty);
    setSoundEnabled(profile.settings.soundEnabled);
    setMusicEnabled(profile.settings.musicEnabled);
    setCameraMode(profile.settings.cameraMode);
    setDashboardStyle(profile.settings.dashboardStyle);
    setWeatherPreset(profile.settings.weatherPreset);
    setTransmissionMode(profile.settings.transmissionMode);
    setLeaderboard([...profile.leaderboard]);
    setHasSavedProgress(saveManager.hasSavedGame());

    applyBikeVisualPaint(profile.selectedBike, profile.bikePaints);
    sim.audio?.setSoundEnabled(profile.settings.soundEnabled);
    sim.audio?.setMusicEnabled(profile.settings.musicEnabled);
    sim.envRig?.setWeatherPreset(profile.settings.weatherPreset);
    sim.audio?.setWeatherPreset(profile.settings.weatherPreset);
    syncMissionTargetToGps(restoredMissionState);

    if (stateRefs.current.screenMode === 'highway') {
      if (sim.cockpitRig) {
        sim.cockpitRig.cockpitGroup.visible =
          stateRefs.current.playerVehicleMode === 'bike' &&
          profile.settings.cameraMode === CameraMode.Cockpit;
      }
      if (sim.superbikeRig) {
        sim.superbikeRig.rootGroup.visible =
          stateRefs.current.playerVehicleMode === 'bike' &&
          profile.settings.cameraMode === CameraMode.Chase;
      }
      setHudPos({ x: sim.worldX, z: sim.worldZ });
    }

    showPopup(`Профиль загружен · ${BIKE_SPECS[profile.selectedBike]?.name || 'Мотоцикл'}`, 'cyan');
  };
  handleProfileRestoredRef.current = handleProfileRestored;

  const resetHighwayEntities = (preserveActiveShift = false) => {
    const sim = simRef.current;
    sim.audio?.init();

    const startMode = stateRefs.current.rideMode;
    const startCruiseSpeed =
      startMode === 1 ? 50 : startMode === 2 ? 100 : startMode === 3 ? 175 : 225;
    sim.keys['boost'] = false;
    sim.touchBoost = false;

    const keepActiveShift = Boolean(
      preserveActiveShift &&
        (stateRefs.current.careerState.activeTransitShift ||
          stateRefs.current.careerState.activeTaxiOrder)
    );
    const keepTaxi = Boolean(keepActiveShift && stateRefs.current.careerState.activeTaxiOrder);
    const keepMarsh = Boolean(
      keepActiveShift && !keepTaxi && stateRefs.current.careerState.activeTransitShift
    );

    if (!keepActiveShift) {
      // Spawn on central North-South avenue in middle Northbound lane (X = +5.5m, Z = -48m)
      sim.worldX = 5.5;
      sim.worldZ = -48;
      sim.headingYaw = 0;
      sim.speed = startCruiseSpeed;
      sim.isBoosting = startMode === 4;
      sim.parkedLatch = false;
      sim.maxSpeedAchieved = startCruiseSpeed;
    } else {
      sim.speed = 0;
      sim.isBoosting = false;
      sim.parkedLatch = true;
      sim.maxSpeedAchieved = Math.max(sim.maxSpeedAchieved, 60);
    }

    sim.gpsStepSeed = 1;
    sim.gpsTargetIx = 2;
    sim.gpsTargetIz = -2;
    sim.reverseHoldTimer = 0;

    sim.steerFiltered = 0;
    sim.leanAngle = 0;
    sim.leanVel = 0;
    sim.lateralVel = 0;
    sim.pitchAngle = 0;
    sim.distance = 0;
    sim.score = 0;
    sim.nitro = 95;
    sim.hp = 100;
    sim.combo = 1.0;
    sim.comboTimer = 0;
    sim.shake = 0;
    sim.crashCooldown = 0;

    sim.nearMissCount = 0;
    sim.maxComboAchieved = 1.0;

    let initGear = 1;
    for (let g = 1; g <= 6; g++) {
      if (sim.speed > GEAR_MAX_SPEEDS[g - 1] - 4) initGear = Math.min(6, g + 1);
    }
    sim.manualGear = initGear;
    sim.revLimiterActive = false;
    sim.clutchTimer = 0;
    sim.forkDive = 0;
    sim.wheelieAngle = 0;
    sim.wasWheelie = false;
    sim.backfireTimer = 0;
    sim.wasHighRpmGas = false;
    sim.skidEmitAccum = 0;
    sim.groundY = 0;
    sim.hopY = 0;
    sim.hopVelY = 0;
    sim.wasOnSidewalk = false;
    sim.curbSoundCooldown = 0;
    sim.wallBumpCooldown = 0;
    sim.parkingDwellTimer = 0;
    sim.marketCooldowns = {};
    sim.bankedRunScore = 0;
    sim.octaneBoostTimer = 0;
    sim.pizzaImpactCooldown = 0;
    sim.pizzaParkLock = false;
    sim.pizzaParkLockTimer = 0;
    sim.towPhase = 'idle';
    sim.towTimer = 0;
    if (sim.towTruckRig) sim.towTruckRig.rootGroup.visible = false;
    setTowCutsceneUi(null);
    stateRefs.current.isHudMenuOpen = false;
    setIsHudMenuOpen(false);
    sim.preparedStopKey = '';
    sim.startedStopExchangeKey = '';
    sim.envRig?.urbanLife.cancelPizzaScene();
    if (!keepActiveShift) {
      sim.preparedTaxiPickupKey = '';
      sim.prevTaxiDoorOpen = false;
      sim.prevTaxiSpeedKmh = 0;
      sim.taxiHarshBrakeCooldown = 0;
      sim.envRig?.urbanLife.cancelMarshrutkaStopExchange();
      sim.envRig?.urbanLife.cancelTaxiPassengerExchange();
    }
    sim.parkedVehicle = null;
    sim.onFootSpeedMps = 0;
    sim.onFootFwdMps = 0;
    sim.onFootLatMps = 0;
    sim.onFootVelX = 0;
    sim.onFootVelZ = 0;
    sim.onFootSprinting = false;
    sim.onFootTurnRateRad = 0;
    sim.camOrbitYaw = sim.headingYaw;
    sim.camOrbitPitch = -0.17;
    sim.vehCamOrbitYaw = 0;
    sim.onFootJumpY = 0;
    sim.onFootJumpVelY = 0;
    sim.onFootGrounded = true;
    sim.onFootCrouch01 = 0;
    sim.onFootLandingImpact = 0;
    sim.touchJumpPending = false;
    sim.touchCrouch = false;
    sim.streetReturnPose = null;
    if (sim.playerApartmentRig) sim.playerApartmentRig.rootGroup.visible = false;
    if (sim.playerDachaRig) sim.playerDachaRig.rootGroup.visible = false;
    sim.envRig?.urbanLife.setPlayerHomeDoorOpen(false);
    stateRefs.current.playerLocation = 'street';
    stateRefs.current.isIntercomOpen = false;
    stateRefs.current.isCityMapOpen = false;
    stateRefs.current.isWardrobeOpen = false;
    stateRefs.current.isSmartHomeOpen = false;
    stateRefs.current.seatedFurnitureId = null;
    setPlayerLocation('street');
    setIsIntercomOpen(false);
    setIsCityMapOpen(false);
    setIsWardrobeOpen(false);
    setIsSmartHomeOpen(false);
    setNearHomePorchPrompt(false);
    setInteriorPrompt(null);
    setElevatorUiState(null);
    setParkedVehicleKind(null);
    setNearParkedVehiclePrompt(null);
    setIsSprintingOnFoot(false);
    setIsCrouchingOnFoot(false);
    if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
    sim.superbikeRig?.setRiderMounted?.(!keepActiveShift);

    if (keepTaxi) {
      stateRefs.current.playerVehicleMode = 'taxi';
      stateRefs.current.lastDrivenVehicleMode = 'taxi';
      setPlayerVehicleMode('taxi');
    } else if (keepMarsh) {
      stateRefs.current.playerVehicleMode = 'marshrutka';
      stateRefs.current.lastDrivenVehicleMode = 'marshrutka';
      setPlayerVehicleMode('marshrutka');
    } else if (
      stateRefs.current.playerVehicleMode === 'on_foot' &&
      !stateRefs.current.careerState.activeTransitShift &&
      !stateRefs.current.careerState.activeTaxiOrder
    ) {
      stateRefs.current.playerVehicleMode = 'bike';
      stateRefs.current.lastDrivenVehicleMode = 'bike';
      setPlayerVehicleMode('bike');
    }

    const activeFMode = stateRefs.current.playerVehicleMode;
    const fuelNow =
      activeFMode === 'taxi'
        ? sim.taxiFuelLiters
        : activeFMode === 'marshrutka'
          ? sim.marshrutkaFuelLiters
          : sim.bikeFuelLiters;
    const fuelMaxNow =
      activeFMode === 'taxi'
        ? TAXI_FUEL_MAX_LITERS
        : activeFMode === 'marshrutka'
          ? MARSHRUTKA_FUEL_MAX_LITERS
          : BIKE_FUEL_MAX_LITERS;
    sim.isFuelEmpty = fuelNow <= 0.01;
    setFuelLitersUi(fuelNow);
    setFuelMaxUi(fuelMaxNow);
    setIsFuelEmptyUi(sim.isFuelEmpty);
    lastInteractKeyRef.current = '';
    lastSpeechKeyRef.current = '';
    sim.touchWheelie = false;
    stateRefs.current.isStoOpen = false;
    stateRefs.current.isDealershipOpen = false;
    stateRefs.current.isPizzaDispatchOpen = false;
    stateRefs.current.isPizzaResultOpen = false;
    stateRefs.current.isUniversalResultOpen = false;
    stateRefs.current.isTaxiDispatchOpen = false;
    stateRefs.current.isTaxiResultOpen = false;
    stateRefs.current.isMidnightGpOpen = false;
    stateRefs.current.isRaceResultOpen = false;
    if (sim.activeRaceState) {
      abandonNightMotoRace(true);
    }
    setStoSession(null);
    setDealershipSession(null);
    setPizzaDispatchSession(null);
    setPizzaResultSummary(null);
    setTaxiDispatchAnchor(null);
    setTaxiResultSummary(null);
    setUniversalMissionResult(null);
    setIsMidnightGpOpen(false);
    setRaceResultSummary(null);
    setPizzaInteractPrompt(null);
    setTaxiInteractPrompt(null);
    setPizzaSpeechData(null);
    setManualGear(initGear);
    setRevLimiterUi(false);
    setIsWheelieUi(false);
    setVenueHudStatus(null);

    sim.ensureAllTrafficReady();
    sim.envRig?.warmUpCityStep();
    sim.envRig?.urbanLife.reseedDynamicBehindPlayer(sim.worldX, sim.worldZ, sim.headingYaw);
    sim.envRig?.enableEnvReflections();

    if (sim.entityFactory) {
      for (let i = 0; i < sim.traffic.length; i++) {
        sim.entityFactory.respawnTrafficVehicleInCity(
          sim.traffic[i],
          sim.worldX,
          sim.worldZ,
          sim.traffic.slice(0, i),
          true,
          sim.headingYaw
        );
      }
      if (keepMarsh && stateRefs.current.careerState.activeTransitShift) {
        sim.entityFactory.assignPlayerRouteSisters(
          sim.traffic,
          stateRefs.current.careerState.activeTransitShift.routeId,
          sim.worldX,
          sim.worldZ,
          sim.headingYaw
        );
      }
      for (let i = 0; i < sim.orbs.length; i++) {
        sim.entityFactory.respawnOrbInCity(sim.orbs[i], sim.worldX, sim.worldZ, true);
      }
    }

    const initGuidance = computeDynamicGpsGuidance(
      sim.worldX,
      sim.worldZ,
      sim.headingYaw,
      'ns',
      sim.gpsTargetIx,
      sim.gpsTargetIz
    );
    setDistrictName(getDistrictName(sim.worldX, sim.worldZ));
    setCurrentStreet(NS_AVENUE_NAMES[0]);
    setNextTurnDir(initGuidance.turnDir);
    setNextTurnMeters(initGuidance.metersToTurn);
    setNextStreetName(initGuidance.targetStreetName);

    stateRefs.current.isGameOver = false;
    stateRefs.current.isPaused = false;

    setIsGameOver(false);
    setIsPaused(false);
    setScore(0);
    setDistance(0);
    setSpeedKmh(Math.round(sim.speed));
    setNitro(95);
    setHp(100);
    setCombo(1.0);
    setComboPct(0);
    setIsOncomingLane(false);
    setPopup(null);
  };

  const launchHighwayRaceInternal = (preserveActiveShift = false) => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();

    if (stateRefs.current.screenMode === 'highway' && !stateRefs.current.isGameOver) {
      bankUnbankedRunPoints();
    }

    const keepTaxi = Boolean(preserveActiveShift && stateRefs.current.careerState.activeTaxiOrder);
    const keepMarsh = Boolean(
      preserveActiveShift && !keepTaxi && stateRefs.current.careerState.activeTransitShift
    );

    if (!keepMarsh && (
      stateRefs.current.playerVehicleMode === 'marshrutka' ||
      (stateRefs.current.playerVehicleMode === 'on_foot' &&
        stateRefs.current.lastDrivenVehicleMode === 'marshrutka')
    )) {
      const curCareer = stateRefs.current.careerState;
      const activeShiftMission =
        curCareer.activeMission ??
        (curCareer.activeTransitShift
          ? createMissionFromTransitShift(curCareer.activeTransitShift)
          : null);
      restoreBikeFromMarshrutka(false);
      if (activeShiftMission) {
        const cleanedCareer = cancelMissionInCareer(curCareer, activeShiftMission);
        syncCareerAndSave(cleanedCareer, 'marshrutka_shift_cancelled', false);
      }
    } else if (!keepTaxi && (
      stateRefs.current.playerVehicleMode === 'taxi' ||
      (stateRefs.current.playerVehicleMode === 'on_foot' &&
        stateRefs.current.lastDrivenVehicleMode === 'taxi')
    )) {
      const curCareer = stateRefs.current.careerState;
      const activeTaxiMission =
        curCareer.activeMission ??
        (curCareer.activeTaxiOrder
          ? createMissionFromTaxiOrder(curCareer.activeTaxiOrder)
          : null);
      restoreBikeFromTaxi(false);
      if (activeTaxiMission) {
        const cleanedCareer = cancelMissionInCareer(curCareer, activeTaxiMission);
        syncCareerAndSave(cleanedCareer, 'taxi_order_cancelled', false);
      }
    } else if (!keepTaxi && !keepMarsh && stateRefs.current.playerVehicleMode !== 'bike') {
      sim.parkedVehicle = null;
      if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
      if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
      for (const mId of PERSONAL_MOBILITY_ORDER) {
        const mRig = sim.playerMobilityRigs[mId];
        if (mRig) mRig.rootGroup.visible = false;
      }
      sim.superbikeRig?.setRiderMounted?.(true);
      const curApp = stateRefs.current.playerAppearance;
      if (curApp.hatId !== 'moto_helmet') {
        if (curApp.hatId !== 'none') {
          lastWornHeadwearRef.current = curApp.hatId;
        }
        applyPlayerAppearance({ ...curApp, hatId: 'moto_helmet' }, 'bike_mount_helmet');
      }
      stateRefs.current.playerVehicleMode = 'bike';
      stateRefs.current.lastDrivenVehicleMode = 'bike';
      setPlayerVehicleMode('bike');
      setParkedVehicleKind(null);
      setNearParkedVehiclePrompt(null);
    }

    const activeBike = stateRefs.current.bikeId;
    setPreviewBikeId(activeBike);
    stateRefs.current.previewBikeId = activeBike;
    applyBikeVisualPaint(activeBike);

    stateRefs.current.screenMode = 'highway';
    setScreenMode('highway');
    sim.entityFactory?.warmUpProfilesStep(999);
    sim.ensureAllTrafficReady();
    sim.envRig?.enableEnvReflections();
    sim.envRig?.setSceneMode('highway');
    sim.envRig?.warmUpCityStep();

    sim.traffic.forEach((c) => {
      c.group.visible = true;
    });
    sim.orbs.forEach((o) => {
      o.group.visible = true;
    });

    const boardTargetMode: 'bike' | 'marshrutka' | 'taxi' = keepTaxi
      ? 'taxi'
      : keepMarsh
        ? 'marshrutka'
        : 'bike';
    if (keepTaxi && stateRefs.current.careerState.activeTaxiOrder) {
      const tOrd = stateRefs.current.careerState.activeTaxiOrder;
      const tRig = sim.ensurePlayerTaxiRig?.(tOrd.tier);
      if (tRig) tRig.setTier(tOrd.tier);
    } else if (keepMarsh && stateRefs.current.careerState.activeTransitShift) {
      const mRig = sim.ensurePlayerMarshrutkaRig?.(
        stateRefs.current.careerState.activeTransitShift.routeId
      );
      if (mRig) mRig.setRoute(stateRefs.current.careerState.activeTransitShift.routeId);
    }

    resetHighwayEntities(preserveActiveShift);
    activateFirstPersonOnBoard(boardTargetMode);
    syncMissionTargetToGps(stateRefs.current.missionState);
    const activeTarget = getActiveMissionTargetCoord(stateRefs.current.missionState);
    if (activeTarget) {
      const mGuidance = computeDynamicGpsGuidance(
        sim.worldX,
        sim.worldZ,
        sim.headingYaw,
        'ns',
        activeTarget.ix,
        activeTarget.iz
      );
      setNextTurnDir(mGuidance.turnDir);
      setNextTurnMeters(mGuidance.metersToTurn);
      setNextStreetName(mGuidance.targetStreetName);
    }
    setHudPos({ x: sim.worldX, z: sim.worldZ });

    saveManager.update(
      (d) => {
        d.selectedBike = activeBike;
        d.missionState = stateRefs.current.missionState;
        d.pizzaState = stateRefs.current.pizzaState;
        d.careerState = stateRefs.current.careerState;
        d.taxiFuelLiters = Number(sim.taxiFuelLiters.toFixed(2));
      },
      true,
      'mode_switch_highway'
    );
  };

  const launchHighwayRace = () => launchHighwayRaceInternal(false);

  const continueSavedRace = () => {
    const profile = saveManager.continueGame();
    handleProfileRestored(profile);
    if (stateRefs.current.screenMode === 'garage') {
      launchHighwayRaceInternal(true);
    } else if (stateRefs.current.isPaused) {
      stateRefs.current.isPaused = false;
      setIsPaused(false);
    }
  };

  const openGarage = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();

    if (stateRefs.current.screenMode === 'highway' && !stateRefs.current.isGameOver) {
      bankUnbankedRunPoints();
    }

    if (
      stateRefs.current.playerVehicleMode === 'marshrutka' ||
      (stateRefs.current.playerVehicleMode === 'on_foot' &&
        stateRefs.current.lastDrivenVehicleMode === 'marshrutka')
    ) {
      const curCareer = stateRefs.current.careerState;
      const activeShiftMission =
        curCareer.activeMission ??
        (curCareer.activeTransitShift
          ? createMissionFromTransitShift(curCareer.activeTransitShift)
          : null);
      restoreBikeFromMarshrutka(true);
      if (activeShiftMission) {
        const cleanedCareer = cancelMissionInCareer(curCareer, activeShiftMission);
        syncCareerAndSave(cleanedCareer, 'marshrutka_shift_cancelled', false);
      }
    } else if (
      stateRefs.current.playerVehicleMode === 'taxi' ||
      (stateRefs.current.playerVehicleMode === 'on_foot' &&
        stateRefs.current.lastDrivenVehicleMode === 'taxi')
    ) {
      const curCareer = stateRefs.current.careerState;
      const activeTaxiMission =
        curCareer.activeMission ??
        (curCareer.activeTaxiOrder
          ? createMissionFromTaxiOrder(curCareer.activeTaxiOrder)
          : null);
      restoreBikeFromTaxi(true);
      if (activeTaxiMission) {
        const cleanedCareer = cancelMissionInCareer(curCareer, activeTaxiMission);
        syncCareerAndSave(cleanedCareer, 'taxi_order_cancelled', false);
      }
    } else if (stateRefs.current.playerVehicleMode === 'on_foot') {
      sim.parkedVehicle = null;
      stateRefs.current.playerVehicleMode = 'bike';
      stateRefs.current.lastDrivenVehicleMode = 'bike';
      setPlayerVehicleMode('bike');
      setParkedVehicleKind(null);
      setNearParkedVehiclePrompt(null);
    }

    stateRefs.current.screenMode = 'garage';
    stateRefs.current.isPaused = false;
    stateRefs.current.isStoOpen = false;
    stateRefs.current.isDealershipOpen = false;
    stateRefs.current.isPizzaDispatchOpen = false;
    stateRefs.current.isPizzaResultOpen = false;
    stateRefs.current.isProfessionsHubOpen = false;
    stateRefs.current.isTransitModalOpen = false;
    stateRefs.current.isTransitResultOpen = false;
    stateRefs.current.isTaxiDispatchOpen = false;
    stateRefs.current.isTaxiResultOpen = false;
    stateRefs.current.isUniversalResultOpen = false;
    stateRefs.current.isIntercomOpen = false;
    stateRefs.current.isCityMapOpen = false;
    stateRefs.current.isWardrobeOpen = false;
    stateRefs.current.isSmartHomeOpen = false;
    stateRefs.current.seatedFurnitureId = null;
    stateRefs.current.playerLocation = 'street';
    stateRefs.current.isGameOver = false;
    if (sim.playerApartmentRig) sim.playerApartmentRig.rootGroup.visible = false;
    if (sim.playerDachaRig) sim.playerDachaRig.rootGroup.visible = false;
    sim.envRig?.urbanLife.setPlayerHomeDoorOpen(false);
    setPlayerLocation('street');
    setIsIntercomOpen(false);
    setIsCityMapOpen(false);
    setIsWardrobeOpen(false);
    setIsSmartHomeOpen(false);
    setNearHomePorchPrompt(false);
    setInteriorPrompt(null);
    setElevatorUiState(null);
    sim.pizzaParkLock = false;
    sim.pizzaParkLockTimer = 0;
    if (sim.towPhase !== 'idle') {
      const nextL = Math.min(
        sim.towVehicleKind === 'taxi'
          ? TAXI_FUEL_MAX_LITERS
          : sim.towVehicleKind === 'marshrutka'
            ? MARSHRUTKA_FUEL_MAX_LITERS
            : BIKE_FUEL_MAX_LITERS,
        TOW_TRUCK_RESERVE_LITERS
      );
      if (sim.towVehicleKind === 'taxi') sim.taxiFuelLiters = nextL;
      else if (sim.towVehicleKind === 'marshrutka') sim.marshrutkaFuelLiters = nextL;
      else sim.bikeFuelLiters = nextL;
      sim.isFuelEmpty = false;
      sim.towPhase = 'idle';
      setTowCutsceneUi(null);
    }
    stateRefs.current.isHudMenuOpen = false;
    setIsHudMenuOpen(false);
    if (sim.towTruckRig) sim.towTruckRig.rootGroup.visible = false;
    sim.preparedStopKey = '';
    sim.startedStopExchangeKey = '';
    sim.preparedTaxiPickupKey = '';
    sim.prevTaxiDoorOpen = false;
    sim.envRig?.urbanLife.cancelPizzaScene();
    sim.envRig?.urbanLife.cancelMarshrutkaStopExchange();
    sim.envRig?.urbanLife.cancelTaxiPassengerExchange();
    lastInteractKeyRef.current = '';
    lastSpeechKeyRef.current = '';
    setScreenMode('garage');
    setIsPaused(false);
    setStoSession(null);
    setDealershipSession(null);
    setPizzaDispatchSession(null);
    setPizzaResultSummary(null);
    setIsProfessionsHubOpen(false);
    setTransitRouteModalAnchor(null);
    setTransitResultSummary(null);
    setTaxiDispatchAnchor(null);
    setTaxiResultSummary(null);
    setUniversalMissionResult(null);
    setStopInteractPrompt(null);
    setTaxiInteractPrompt(null);
    setPizzaInteractPrompt(null);
    setPizzaSpeechData(null);
    setIsGameOver(false);
    setPopup(null);
    setVenueHudStatus(null);

    sim.envRig?.setSceneMode('garage');

    sim.traffic.forEach((c) => {
      c.group.visible = false;
    });
    sim.orbs.forEach((o) => {
      o.group.visible = false;
    });
    if (sim.cockpitRig) sim.cockpitRig.cockpitGroup.visible = false;
    sim.vehicleCockpitManager?.setVisible(null);
    if (sim.playerMarshrutkaRig) sim.playerMarshrutkaRig.rootGroup.visible = false;
    if (sim.playerTaxiRig) sim.playerTaxiRig.rootGroup.visible = false;
    if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
    for (const mId of PERSONAL_MOBILITY_ORDER) {
      const mRig = sim.playerMobilityRigs[mId];
      if (mRig) mRig.rootGroup.visible = false;
    }
    if (sim.playerCharacterRig) sim.playerCharacterRig.rootGroup.visible = false;
    if (sim.droppedBagRig) sim.droppedBagRig.rootGroup.visible = false;
    if (sim.transitBeaconRig) sim.transitBeaconRig.group.visible = false;
    if (sim.taxiBeaconRig) sim.taxiBeaconRig.group.visible = false;
    if (sim.customBeaconRig) sim.customBeaconRig.group.visible = false;
    if (sim.wayfinderArrowRig) sim.wayfinderArrowRig.group.visible = false;
    if (sim.towTruckRig) sim.towTruckRig.rootGroup.visible = false;

    if (sim.superbikeRig) {
      sim.superbikeRig.setRiderMounted?.(true);
      sim.superbikeRig.rootGroup.visible = true;
      sim.superbikeRig.rootGroup.position.set(0, 0, 0);
      sim.superbikeRig.rootGroup.scale.setScalar(1.15);
      sim.superbikeRig.rootGroup.rotation.set(0, sim.turntableYaw, 0);
    }
    applyBikeVisualPaint(stateRefs.current.previewBikeId);
    saveManager.update(
      (d) => {
        d.selectedBike = stateRefs.current.bikeId;
        d.missionState = stateRefs.current.missionState;
        d.pizzaState = stateRefs.current.pizzaState;
        d.careerState = stateRefs.current.careerState;
        d.autoBusiness = {
          ...stateRefs.current.autoBusiness,
          activePlayerCarId: stateRefs.current.activeOwnedCarId,
        };
        d.bikeFuelLiters = Number(sim.bikeFuelLiters.toFixed(2));
        d.marshrutkaFuelLiters = Number(sim.marshrutkaFuelLiters.toFixed(2));
        d.taxiFuelLiters = Number(sim.taxiFuelLiters.toFixed(2));
      },
      true,
      'mode_switch_garage'
    );
  };

  const togglePause = () => {
    if (stateRefs.current.isStoOpen) {
      actionsRef.current.closeStoWorkshop();
      return;
    }
    if (stateRefs.current.isDealershipOpen) {
      actionsRef.current.closeDealershipShowroom();
      return;
    }
    if (stateRefs.current.isPizzaDispatchOpen) {
      actionsRef.current.closePizzaDispatch();
      return;
    }
    if (stateRefs.current.isPizzaResultOpen) {
      stateRefs.current.isPizzaResultOpen = false;
      setPizzaResultSummary(null);
      return;
    }
    if (stateRefs.current.isTaxiDispatchOpen) {
      actionsRef.current.closeTaxiDispatch();
      return;
    }
    if (stateRefs.current.isTaxiResultOpen) {
      stateRefs.current.isTaxiResultOpen = false;
      setTaxiResultSummary(null);
      return;
    }
    if (stateRefs.current.isUniversalResultOpen) {
      stateRefs.current.isUniversalResultOpen = false;
      setUniversalMissionResult(null);
      return;
    }
    if (stateRefs.current.screenMode !== 'highway' || stateRefs.current.isGameOver) return;
    simRef.current.audio?.init();
    const next = !stateRefs.current.isPaused;
    stateRefs.current.isPaused = next;
    setIsPaused(next);
  };

  const toggleSound = () => {
    simRef.current.audio?.init();
    setSoundEnabled((prev) => {
      const next = !prev;
      simRef.current.audio?.setSoundEnabled(next);
      saveManager.update(
        (d) => {
          d.settings.soundEnabled = next;
        },
        false,
        'sound_toggled'
      );
      return next;
    });
  };

  const toggleMusic = () => {
    simRef.current.audio?.init();
    setMusicEnabled((prev) => {
      const next = !prev;
      simRef.current.audio?.setMusicEnabled(next);
      saveManager.update(
        (d) => {
          d.settings.musicEnabled = next;
        },
        false,
        'music_toggled'
      );
      return next;
    });
  };

  const nextRadioTrack = () => {
    const audio = simRef.current.audio;
    if (!audio) return;
    audio.init();
    if (!musicEnabled) {
      setMusicEnabled(true);
      audio.setMusicEnabled(true);
      saveManager.update(
        (d) => {
          d.settings.musicEnabled = true;
        },
        false,
        'music_toggled'
      );
    }
    audio.nextTrack();
  };

  const selectRideMode = (mode: RideSpeedMode) => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    stateRefs.current.rideMode = mode;
    simRef.current.parkedLatch = false;
    setRideMode(mode);
    if (stateRefs.current.screenMode === 'highway') {
      const preset = RIDE_MODE_PRESETS.find((p) => p.mode === mode) || RIDE_MODE_PRESETS[0];
      showPopup(preset.popupTitle, mode === 4 ? 'magenta' : 'cyan', preset.popupSubtitle);
    }
  };

  const cycleRideMode = () => {
    const order: RideSpeedMode[] = [1, 2, 3, 4];
    const idx = order.indexOf(stateRefs.current.rideMode);
    const next = order[(idx + 1) % order.length];
    selectRideMode(next);
  };

  const toggleZen = () => {
    const next = !stateRefs.current.zenMode;
    stateRefs.current.zenMode = next;
    setZenMode(next);
    if (next && stateRefs.current.isHudMenuOpen) {
      stateRefs.current.isHudMenuOpen = false;
      setIsHudMenuOpen(false);
    }
  };

  const toggleHudMenu = () => {
    if (stateRefs.current.screenMode !== 'highway' || stateRefs.current.isGameOver) return;
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    const next = !stateRefs.current.isHudMenuOpen;
    stateRefs.current.isHudMenuOpen = next;
    setIsHudMenuOpen(next);
  };

  const toggleDashboardStyle = () => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    const next: DashboardStyle =
      stateRefs.current.dashboardStyle === 'moto_neon' ? 'midnight_shield' : 'moto_neon';
    stateRefs.current.dashboardStyle = next;
    setDashboardStyle(next);
    saveManager.update(
      (d) => {
        d.settings.dashboardStyle = next;
      },
      false,
      'dashboard_changed'
    );
    if (stateRefs.current.screenMode === 'highway') {
      showPopup(`ПРИБОРКА: ${DASHBOARD_LABELS[next].toUpperCase()}`, 'magenta');
    }
  };

  const toggleMouseLookLock = () => {
    if (stateRefs.current.screenMode !== 'highway' || stateRefs.current.isGameOver) return;
    const el = canvasMountRef.current;
    if (!el) return;
    try {
      if (document.pointerLockElement === el) {
        document.exitPointerLock?.();
      } else {
        el.requestPointerLock?.();
      }
    } catch {
      // Fallback: mouse drag always rotates free camera seamlessly inside restricted frames
    }
  };

  useEffect(() => {
    const anyOverlayOpen =
      screenMode !== 'highway' ||
      isPaused ||
      isGameOver ||
      isHudMenuOpen ||
      savesModalOpen ||
      rigLabOpen ||
      isCityMapOpen ||
      isWardrobeOpen ||
      isSmartHomeOpen ||
      isIntercomOpen ||
      isPcBrowserOpen ||
      Boolean(autoNpcDialogue) ||
      Boolean(garageFleetModal) ||
      Boolean(stoSession) ||
      Boolean(dealershipSession) ||
      isProfessionsHubOpen ||
      Boolean(transitRouteModalAnchor) ||
      Boolean(taxiDispatchAnchor) ||
      Boolean(pizzaDispatchSession) ||
      Boolean(pizzaResultSummary) ||
      Boolean(transitResultSummary) ||
      Boolean(taxiResultSummary) ||
      Boolean(universalMissionResult);

    if (!anyOverlayOpen) return;

    simRef.current.isOrbitDragging = false;
    simRef.current.touchSteerActive = false;
    simRef.current.keys = {};

    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore browser restriction errors when exiting pointer lock
      }
      setIsMouseLookLocked(false);
    }
  }, [
    screenMode,
    isPaused,
    isGameOver,
    isHudMenuOpen,
    savesModalOpen,
    rigLabOpen,
    isCityMapOpen,
    isWardrobeOpen,
    isSmartHomeOpen,
    isIntercomOpen,
    isPcBrowserOpen,
    autoNpcDialogue,
    garageFleetModal,
    stoSession,
    dealershipSession,
    isProfessionsHubOpen,
    transitRouteModalAnchor,
    taxiDispatchAnchor,
    pizzaDispatchSession,
    pizzaResultSummary,
    transitResultSummary,
    taxiResultSummary,
    universalMissionResult,
  ]);

  const cycleCamera = () => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    if (stateRefs.current.playerVehicleMode === 'on_foot') {
      const next =
        stateRefs.current.cameraMode === CameraMode.Chase ? CameraMode.Cockpit : CameraMode.Chase;
      stateRefs.current.cameraMode = next;
      setCameraMode(next);
      saveManager.update(
        (d) => {
          d.settings.cameraMode = next;
        },
        false,
        'camera_changed'
      );
      simRef.current.playerCharacterRig?.setFirstPersonMode(next !== CameraMode.Chase);
      if (simRef.current.cockpitRig) simRef.current.cockpitRig.cockpitGroup.visible = false;
      simRef.current.vehicleCockpitManager?.setVisible(null);
      if (stateRefs.current.screenMode === 'highway') {
        showPopup(
          `КАМЕРА (ПЕШКОМ): ${next === CameraMode.Chase ? '3-Е ЛИЦО' : '1-Е ЛИЦО'}`,
          'cyan'
        );
      }
      return;
    }

    const order = [CameraMode.Cockpit, CameraMode.Visor, CameraMode.Chase];
    const next = order[(order.indexOf(stateRefs.current.cameraMode) + 1) % order.length];
    stateRefs.current.cameraMode = next;
    setCameraMode(next);
    saveManager.update(
      (d) => {
        d.settings.cameraMode = next;
      },
      false,
      'camera_changed'
    );

    if (stateRefs.current.screenMode === 'highway') {
      const vMode = stateRefs.current.playerVehicleMode;
      const showExt = next === CameraMode.Chase;
      if (simRef.current.cockpitRig) {
        simRef.current.cockpitRig.cockpitGroup.visible =
          vMode === 'bike' && next === CameraMode.Cockpit;
      }
      if (vMode !== 'bike' && next === CameraMode.Cockpit) {
        simRef.current.vehicleCockpitManager?.setVisible(vMode as CockpitVehicleKind);
      } else {
        simRef.current.vehicleCockpitManager?.setVisible(null);
      }
      if (simRef.current.superbikeRig) {
        simRef.current.superbikeRig.rootGroup.visible = vMode === 'bike' && showExt;
      }
      if (simRef.current.playerMarshrutkaRig) {
        simRef.current.playerMarshrutkaRig.rootGroup.visible = vMode === 'marshrutka' && showExt;
      }
      if (simRef.current.playerTaxiRig) {
        simRef.current.playerTaxiRig.rootGroup.visible = vMode === 'taxi' && showExt;
      }
      if (simRef.current.playerCarRoot) {
        simRef.current.playerCarRoot.visible = vMode === 'car' && showExt;
      }
      for (const mKey of PERSONAL_MOBILITY_ORDER) {
        const mRig = simRef.current.playerMobilityRigs[mKey];
        if (mRig) mRig.rootGroup.visible = vMode === mKey && showExt;
      }
      showPopup(`КАМЕРА: ${CAMERA_LABELS[next].toUpperCase()}`, 'cyan');
    }
  };

  const selectShowroomBike = (id: BikeId) => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();

    setPreviewBikeId(id);
    stateRefs.current.previewBikeId = id;
    applyBikeVisualPaint(id);

    const spec = BIKE_SPECS[id];
    if (stateRefs.current.bestDistance >= spec.unlockDistance) {
      stateRefs.current.bikeId = id;
      setBikeId(id);
      saveManager.update(
        (d) => {
          d.selectedBike = id;
        },
        true,
        'bike_selected'
      );
      syncAutoWorldRef.current();
    }
  };

  const updateBikePaint = (patch: Partial<BikePaintConfig>) => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    const targetId = stateRefs.current.previewBikeId;

    setBikePaints((prev) => {
      const current = prev[targetId] || {
        bodyHex: BIKE_SPECS[targetId].defaultBodyHex,
        neonHex: BIKE_SPECS[targetId].defaultNeonHex,
      };
      const updatedConfig: BikePaintConfig = { ...current, ...patch };
      const nextMap = { ...prev, [targetId]: updatedConfig };
      stateRefs.current.bikePaints = nextMap;
      applyBikeVisualPaint(targetId, nextMap);
      saveManager.update(
        (d) => {
          d.bikePaints[targetId] = updatedConfig;
        },
        false,
        'paint_updated'
      );
      return nextMap;
    });
  };

  const triggerDodge = (dir: -1 | 1) => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.isGameOver ||
      stateRefs.current.isPaused ||
      stateRefs.current.playerVehicleMode === 'on_foot'
    )
      return;
    sim.audio?.init();
    if (sim.nitro < 7) return;

    const spec = BIKE_SPECS[stateRefs.current.bikeId];
    sim.nitro = Math.max(0, sim.nitro - 8);
    sim.lateralVel += dir * spec.dodgeImpulse * 4.4;
    sim.leanVel -= dir * 1.35;
    sim.audio?.playDodge();
    setDodgeSwipe(dir === -1 ? 'left' : 'right');
    setTimeout(() => setDodgeSwipe(null), 200);
  };

  const cycleWeather = () => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    const cur = stateRefs.current.weatherPreset;
    const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(cur) + 1) % WEATHER_ORDER.length];
    stateRefs.current.weatherPreset = next;
    setWeatherPreset(next);
    simRef.current.envRig?.setWeatherPreset(next);
    simRef.current.audio?.setWeatherPreset(next);
    saveManager.update(
      (d) => {
        d.settings.weatherPreset = next;
      },
      false,
      'weather_changed'
    );
    if (stateRefs.current.screenMode === 'highway') {
      showPopup(`ПОГОДА: ${WEATHER_LABELS[next].toUpperCase()}`, 'cyan');
    }
  };

  const toggleHighBeam = () => {
    simRef.current.audio?.init();
    simRef.current.audio?.playUiClick();
    const next = !stateRefs.current.highBeam;
    stateRefs.current.highBeam = next;
    setHighBeam(next);
    if (stateRefs.current.screenMode === 'highway') {
      showPopup(next ? 'ФАРА: ДАЛЬНИЙ СВЕТ' : 'ФАРА: БЛИЖНИЙ СВЕТ', 'cyan');
    }
  };

  const toggleTransmission = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();
    const next: TransmissionMode =
      stateRefs.current.transmissionMode === 'auto' ? 'manual' : 'auto';
    stateRefs.current.transmissionMode = next;
    setTransmissionMode(next);
    if (next === 'manual') {
      let matchedGear = 1;
      const absSpd = Math.abs(sim.speed);
      for (let g = 1; g <= 6; g++) {
        if (absSpd > GEAR_MAX_SPEEDS[g - 1] - 4) matchedGear = Math.min(6, g + 1);
      }
      sim.manualGear = matchedGear;
      setManualGear(matchedGear);
    } else {
      sim.revLimiterActive = false;
      setRevLimiterUi(false);
    }
    saveManager.update(
      (d) => {
        d.settings.transmissionMode = next;
      },
      false,
      'transmission_toggled'
    );
    if (stateRefs.current.screenMode === 'highway') {
      showPopup(
        next === 'manual' ? 'КОРОБКА: РУЧНАЯ 6-СТ. (МКПП)' : 'КОРОБКА: АВТОМАТ (АКПП)',
        next === 'manual' ? 'amber' : 'cyan',
        next === 'manual' ? '[Shift / +] ВВЕРХ · [Ctrl / -] ВНИЗ' : undefined
      );
    }
  };

  const shiftGear = (delta: -1 | 1) => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.isGameOver ||
      stateRefs.current.isPaused
    )
      return;
    sim.audio?.init();

    // Auto-engage Manual mode if user explicitly clicks +/- or presses [ / ]
    if (stateRefs.current.transmissionMode !== 'manual') {
      stateRefs.current.transmissionMode = 'manual';
      setTransmissionMode('manual');
      saveManager.update(
        (d) => {
          d.settings.transmissionMode = 'manual';
        },
        false,
        'transmission_toggled'
      );
    }

    const nextGear = Math.max(1, Math.min(6, sim.manualGear + delta));
    if (nextGear === sim.manualGear) return;

    sim.manualGear = nextGear;
    sim.clutchTimer = 0.22;
    sim.revLimiterActive = false;
    setManualGear(nextGear);
    setRevLimiterUi(false);
    sim.audio?.playGearShift();

    // Downshift exhaust crackle & blue-amber tailpipe flames at speed!
    if (delta === -1 && sim.speed > 55) {
      sim.backfireTimer = 0.34;
      sim.audio?.playBackfirePop(1.0);
    }
  };

  const honkHorn = () => {
    const sim = simRef.current;
    if (
      stateRefs.current.screenMode !== 'highway' ||
      stateRefs.current.isPaused ||
      stateRefs.current.isStoOpen ||
      stateRefs.current.isDealershipOpen
    )
      return;
    sim.audio?.init();
    sim.audio?.playBikeHorn();
    sim.envRig?.urbanLife?.triggerHornReaction(sim.worldX, sim.worldZ);
  };

  const openStoWorkshop = (
    chainName: string,
    zoneKey: string,
    exitX: number,
    exitZ: number,
    exitYaw: number
  ) => {
    const sim = simRef.current;
    sim.audio?.init();
    if (zoneKey !== 'garage') {
      bankUnbankedRunPoints();
      applyMissionEventRef.current({ kind: 'venue_visit', venueKind: 'sto' });
      sim.hp = 100;
      sim.nitro = 100;
      setHp(100);
      setNitro(100);
      sim.audio?.playPneumaticWrench();
    } else {
      sim.audio?.playUiClick();
    }
    stateRefs.current.isStoOpen = true;
    setStoSession({ chainName, zoneKey, exitX, exitZ, exitYaw });
  };

  const closeStoWorkshop = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();

    setStoSession((prev) => {
      if (prev && prev.zoneKey !== 'garage') {
        const onFoot = stateRefs.current.playerVehicleMode === 'on_foot';
        sim.marketCooldowns[prev.zoneKey] = 14.0;
        sim.worldX = prev.exitX;
        sim.worldZ = prev.exitZ;
        sim.headingYaw = prev.exitYaw;
        sim.speed = 0;
        sim.onFootSpeedMps = 0;
        sim.parkedLatch = true;
        sim.lateralVel = 0;
        sim.leanAngle = 0;
        sim.leanVel = 0;
        sim.parkingDwellTimer = 0;
        sim.hp = 100;
        sim.nitro = 100;
        setHp(100);
        setNitro(100);
        setSpeedKmh(0);
        const tireLabel = TIRE_COMPOUNDS[stateRefs.current.equippedTire].name.toUpperCase();
        showPopup(
          onFoot ? `ВЫХОД ИЗ СТО: ${prev.chainName}` : `ВЫЕЗД ИЗ БОКСА: ${prev.chainName}`,
          'cyan',
          onFoot
            ? `ШИНЫ: ${tireLabel} · [E] вернуться к транспорту`
            : `ШИНЫ: ${tireLabel} · БРОНЯ 100% · [W] ГАЗ`
        );
      }
      return null;
    });
    stateRefs.current.isStoOpen = false;
  };

  const handleSelectOrBuyTire = (tireId: TireCompoundId) => {
    const sim = simRef.current;
    sim.audio?.init();
    const spec = TIRE_COMPOUNDS[tireId];
    if (ownedTires.includes(tireId)) {
      if (equippedTire === tireId) return;
      stateRefs.current.equippedTire = tireId;
      setEquippedTire(tireId);
      saveManager.update(
        (d) => {
          d.equippedTire = tireId;
        },
        true,
        'tire_equipped'
      );
      sim.audio?.playPneumaticWrench();
      return;
    }

    if (tuningCredits < spec.cost) return;

    const saved = saveManager.update(
      (d) => {
        d.tuningCredits = Math.max(0, Math.round((d.tuningCredits - spec.cost) * 100) / 100);
        if (!d.ownedTires.includes(tireId)) {
          d.ownedTires = [...d.ownedTires, tireId];
        }
        d.equippedTire = tireId;
      },
      true,
      'tire_purchased'
    );

    stateRefs.current.equippedTire = saved.equippedTire;
    setTuningCredits(saved.tuningCredits);
    setOwnedTires(saved.ownedTires);
    setEquippedTire(saved.equippedTire);
    sim.audio?.playPneumaticWrench();
  };

  const handleBuyUpgradeNode = (nodeId: UpgradeNodeId) => {
    const sim = simRef.current;
    sim.audio?.init();
    const curLvl = upgradeLevels[nodeId] || 0;
    if (curLvl >= MAX_UPGRADE_LEVEL) return;
    const price = UPGRADE_NODE_SPECS[nodeId].costs[curLvl];
    if (tuningCredits < price) return;

    const saved = saveManager.update(
      (d) => {
        d.tuningCredits = Math.max(0, Math.round((d.tuningCredits - price) * 100) / 100);
        d.upgradeLevels = {
          ...d.upgradeLevels,
          [nodeId]: curLvl + 1,
        };
      },
      true,
      'tuning_upgraded'
    );

    stateRefs.current.upgradeLevels = saved.upgradeLevels;
    setTuningCredits(saved.tuningCredits);
    setUpgradeLevels(saved.upgradeLevels);
    sim.hp = 100;
    sim.nitro = 100;
    setHp(100);
    setNitro(100);
    sim.audio?.playPneumaticWrench();
  };

  const handleStoExpressRepair = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.hp = 100;
    sim.nitro = 100;
    setHp(100);
    setNitro(100);
    sim.audio?.playMarketPitStop();
  };

  const openDealershipShowroom = (
    chainName: string,
    zoneKey: string,
    rosterIndices: number[],
    exitX: number,
    exitZ: number,
    exitYaw: number
  ) => {
    const sim = simRef.current;
    sim.audio?.init();
    bankUnbankedRunPoints();
    applyMissionEventRef.current({ kind: 'venue_visit', venueKind: 'car_dealership' });
    sim.audio?.playUiClick();
    const validRoster =
      rosterIndices.length > 0
        ? rosterIndices.filter((idx) => idx >= 0 && idx < SHOWROOM_VEHICLE_CATALOG.length)
        : [0, 1, 2, 4];
    const finalRoster = validRoster.length > 0 ? validRoster : [0, 1, 2, 4];
    stateRefs.current.isDealershipOpen = true;
    setDealershipSession({
      chainName,
      zoneKey,
      rosterIndices: finalRoster,
      selectedCarIndex: finalRoster[0],
      exitX,
      exitZ,
      exitYaw,
    });
  };

  const closeDealershipShowroom = () => {
    const sim = simRef.current;
    sim.audio?.init();
    sim.audio?.playUiClick();

    setDealershipSession((prev) => {
      if (prev) {
        const onFoot = stateRefs.current.playerVehicleMode === 'on_foot';
        sim.marketCooldowns[prev.zoneKey] = 14.0;
        sim.worldX = prev.exitX;
        sim.worldZ = prev.exitZ;
        sim.headingYaw = prev.exitYaw;
        sim.speed = 0;
        sim.onFootSpeedMps = 0;
        sim.parkedLatch = true;
        sim.lateralVel = 0;
        sim.leanAngle = 0;
        sim.leanVel = 0;
        sim.parkingDwellTimer = 0;
        setSpeedKmh(0);
        const ownedCount = stateRefs.current.ownedShowroomCars.length;
        showPopup(
          onFoot ? `ВЫХОД ИЗ АВТОСАЛОНА: ${prev.chainName}` : `ВЫЕЗД ИЗ АВТОСАЛОНА: ${prev.chainName}`,
          'amber',
          `КОЛЛЕКЦИЯ ${ownedCount}/${SHOWROOM_VEHICLE_CATALOG.length} АВТО (+${Math.min(
            40,
            ownedCount * 2
          )}%)${onFoot ? '' : ' · [W] ГАЗ'}`
        );
      }
      return null;
    });
    stateRefs.current.isDealershipOpen = false;
  };

  const handleBuyShowroomCar = (carIdx: number) => {
    const sim = simRef.current;
    sim.audio?.init();
    const spec = SHOWROOM_VEHICLE_CATALOG[carIdx];
    if (!spec) return;
    if (ownedShowroomCars.includes(carIdx)) return;
    if (tuningCredits < spec.cost) return;

    const newRecord = createShowroomCarRecord(spec, 'city_garage');
    const saved = saveManager.update(
      (d) => {
        d.tuningCredits = Math.max(0, Math.round((d.tuningCredits - spec.cost) * 100) / 100);
        if (!d.ownedShowroomCars.includes(carIdx)) {
          d.ownedShowroomCars = [...d.ownedShowroomCars, carIdx];
        }
        const curAb = d.autoBusiness ?? stateRefs.current.autoBusiness;
        const hasRec = curAb.ownedCars.some((c) => c.showroomIndex === carIdx);
        const nextAb: AutoBusinessState = {
          ...curAb,
          ownedCars: hasRec ? curAb.ownedCars : [...curAb.ownedCars, newRecord],
        };
        d.autoBusiness = nextAb;
        stateRefs.current.autoBusiness = nextAb;
      },
      true,
      'showroom_car_purchased'
    );

    stateRefs.current.ownedShowroomCars = saved.ownedShowroomCars;
    setAutoBusiness(stateRefs.current.autoBusiness);
    setTuningCredits(saved.tuningCredits);
    setOwnedShowroomCars(saved.ownedShowroomCars);
    syncAutoWorldRef.current();
    sim.audio?.playUnlockFanfare();
  };

  const handleClaimDealershipVipBonus = () => {
    const sim = simRef.current;
    if (!dealershipSession) return;
    const vipKey = `vip:${dealershipSession.zoneKey}`;
    if ((sim.marketCooldowns[vipKey] || 0) > 0) return;

    sim.audio?.init();
    sim.marketCooldowns[vipKey] = 90.0;
    const saved = saveManager.update(
      (d) => {
        d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + 65) * 100) / 100);
      },
      true,
      'vip_bonus_claimed'
    );
    setTuningCredits(saved.tuningCredits);
    sim.hp = 100;
    sim.nitro = 100;
    setHp(100);
    setNitro(100);
    sim.audio?.playMarketPitStop();
  };

  actionsRef.current = {
    togglePause,
    launchHighwayRace,
    openGarage,
    cycleCamera,
    toggleMouseLookLock,
    toggleDashboardStyle,
    toggleMusic,
    nextRadioTrack,
    cycleRideMode,
    selectRideMode,
    cycleWeather,
    toggleHighBeam,
    toggleTransmission,
    shiftGear,
    honkHorn,
    toggleZen,
    triggerDodge,
    tryPizzaInteract,
    tryPaddockInteract,
    tryGasStationRefuel: () => refuelAtGasStation('full'),
    tryWorldAutoInteract,
    tryWorldAutoSecondaryInteract,
    openPcBrowserModal,
    closePcBrowserModal,
    closeGarageFleetModal,
    closeAutoNpcDialogue,
    dismountCurrentVehicle,
    mountParkedVehicle,
    toggleHeadwearHotkey,
    toggleDropOrPickupBagHotkey,
    openIntercomModal,
    closeIntercomModal,
    enterPlayerHomeBuilding,
    enterPlayerDachaBuilding,
    exitPlayerHomeBuilding,
    openCityMap,
    closeCityMap,
    selectElevatorFloor,
    openStoWorkshop,
    closeStoWorkshop,
    openDealershipShowroom,
    closeDealershipShowroom,
    openPizzaDispatch,
    closePizzaDispatch,
    openProfessionsHub,
    closeProfessionsHub,
    openMidnightGp,
    closeMidnightGp,
    abandonNightMotoRace: () => abandonNightMotoRace(false),
    openTransitRoutePicker,
    closeTransitRoutePicker,
    openTaxiDispatch,
    closeTaxiDispatch,
  };

  /* ==========================================================================
     THREE.JS ENGINE & 60FPS OPEN-CITY SIMULATION LOOP
     ========================================================================== */
  useEffect(() => {
    const _speechProjVec = new THREE.Vector3();
    const _towMountPos = new THREE.Vector3();
    const mount = canvasMountRef.current;
    if (!mount) return;

    THREE.Cache.enabled = true;
    stagedLoader.beginSession();

    const basePerf = getPerfProfile();
    const audio = new CyberAudioEngine();
    audio.setSoundEnabled(initialSave.current.settings.soundEnabled);
    audio.setMusicEnabled(initialSave.current.settings.musicEnabled);
    audio.setOnTrackChange((trackIndex) => {
      setRadioTrackIdx(trackIndex);
      const trackInfo = RADIO_TRACKS[trackIndex];
      if (trackInfo && stateRefs.current.screenMode === 'highway') {
        showPopupRef.current(
          `РАДИО: ${trackInfo.title.toUpperCase()}`,
          'magenta',
          trackInfo.subtitle
        );
      }
    });
    simRef.current.audio = audio;

    const scene = new THREE.Scene();
    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(75, width / height, 0.22, 780);
    // YXZ Euler order guarantees camera.rotation.z horizon lean always rolls around view forward across all 360° headings!
    camera.rotation.order = 'YXZ';
    const startInHighway = stateRefs.current.screenMode === 'highway';
    if (startInHighway) {
      camera.position.set(5.5, 1.48, -48);
      camera.lookAt(5.5, 1.32, -80);
    } else {
      camera.position.set(0, 1.38, 3.62);
      camera.lookAt(0, 0.72, 0);
    }

    stagedLoader.setStage('city_streaming', 35, 'Загрузка ночного города...', '');

    const renderer = new THREE.WebGLRenderer({
      antialias: !basePerf.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.debug.checkShaderErrors = false;
    const perf = syncPerfProfileFromGl(renderer.getContext());
    const isSoftwareGl = perf.isSoftwareGl;
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      perf.isSoftwareGl ? 1 : perf.maxPixelRatio
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = startInHighway ? 1.22 : 1.12;

    const canvasEl = renderer.domElement;
    canvasEl.className = 'block w-full h-full outline-none';
    mount.appendChild(canvasEl);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    canvasEl.addEventListener('webglcontextlost', onContextLost, false);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored, false);

    let disposed = false;
    let composer: EffectComposer | null = null;
    let composerTarget: THREE.WebGLRenderTarget | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let fxaaPass: FXAAPass | null = null;
    const initBloomComposer = () => {
      if (!perf.enableBloom || composer || disposed) return;
      const w = Math.max(8, mount.clientWidth || window.innerWidth);
      const h = Math.max(8, mount.clientHeight || window.innerHeight);
      const pr = renderer.getPixelRatio();
      const rtW = Math.max(8, Math.floor(w * pr));
      const rtH = Math.max(8, Math.floor(h * pr));
      const hasFloatRt =
        renderer.capabilities.isWebGL2 &&
        Boolean(renderer.extensions.has('EXT_color_buffer_float')) &&
        !perf.isLowEnd &&
        !perf.isIntegratedGpu;
      // Use samples: 0 (no multisampled HalfFloatType FBO) to prevent ANGLE/GPU single-frame black flashes
      const nextTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: hasFloatRt ? THREE.HalfFloatType : THREE.UnsignedByteType,
        samples: 0,
      });
      const nextComposer = new EffectComposer(renderer, nextTarget);
      nextComposer.addPass(new RenderPass(scene, camera));
      // Reference playgamefree.app selective bloom (0.38, 0.30, 1.32 in open city)
      const bloomDiv = perf.isLowEnd || perf.isIntegratedGpu ? 4 : 3;
      const nextBloom = new UnrealBloomPass(
        new THREE.Vector2(
          Math.max(8, Math.floor(w / bloomDiv)),
          Math.max(8, Math.floor(h / bloomDiv))
        ),
        startInHighway ? 0.38 : 0.45,
        startInHighway ? 0.30 : 0.34,
        startInHighway ? 1.32 : 0.86
      );
      // Guard against NaN / Infinity HDR texels spreading into a full-screen black frame through the bloom mip chain
      if (nextBloom.materialHighPassFilter?.fragmentShader) {
        nextBloom.materialHighPassFilter.fragmentShader =
          nextBloom.materialHighPassFilter.fragmentShader.replace(
            'vec4 texel = texture2D( tDiffuse, vUv );',
            `vec4 texel = texture2D( tDiffuse, vUv );
            texel.r = (texel.r >= 0.0 && texel.r < 65000.0) ? min(texel.r, 12.0) : 0.0;
            texel.g = (texel.g >= 0.0 && texel.g < 65000.0) ? min(texel.g, 12.0) : 0.0;
            texel.b = (texel.b >= 0.0 && texel.b < 65000.0) ? min(texel.b, 12.0) : 0.0;`
          );
        nextBloom.materialHighPassFilter.needsUpdate = true;
      }
      nextComposer.addPass(nextBloom);
      nextComposer.addPass(new OutputPass());
      const nextFxaa = new FXAAPass();
      nextFxaa.material.uniforms['resolution'].value.set(1 / rtW, 1 / rtH);
      nextComposer.addPass(nextFxaa);
      fxaaPass = nextFxaa;
      nextComposer.setPixelRatio(pr);
      nextComposer.setSize(w, h);
      composerTarget = nextTarget;
      bloomPass = nextBloom;
      composer = nextComposer;
    };
    if (perf.enableBloom) {
      initBloomComposer();
    }

    const maxAnisotropy = Math.min(perf.isLowEnd ? 8 : 16, renderer.capabilities.getMaxAnisotropy());
    stagedLoader.setStage('city_streaming', 60, 'Построение кварталов...', '');
    const envRig = buildNightCityEnvironment(scene, renderer, maxAnisotropy, startInHighway ? 'highway' : 'garage');
    envRig.enableEnvReflections();
    envRig.setWeatherPreset(stateRefs.current.weatherPreset);
    audio.setWeatherPreset(stateRefs.current.weatherPreset);
    simRef.current.envRig = envRig;

    const startBikeId = stateRefs.current.bikeId;
    const startPaint = stateRefs.current.bikePaints[startBikeId] || {
      bodyHex: BIKE_SPECS[startBikeId].defaultBodyHex,
      neonHex: BIKE_SPECS[startBikeId].defaultNeonHex,
    };
    envRig.setGarageNeon(startPaint.neonHex);

    // 1st-Person Handlebar Cockpit (lazy-built only when Cockpit mode is active)
    const startCam = stateRefs.current.cameraMode;
    let cockpitRig: CockpitRig | null = null;
    const ensureCockpitRig = (): CockpitRig => {
      if (!cockpitRig) {
        const activeId = stateRefs.current.bikeId;
        const p = stateRefs.current.bikePaints[activeId] || startPaint;
        cockpitRig = buildCyberCockpitRig(maxAnisotropy, p.bodyHex, p.neonHex);
        cockpitRig.applyTuning(rigLabStoreRef.current.vehicles.moto);
        cockpitRig.cockpitGroup.visible = false;
        camera.add(cockpitRig.cockpitGroup);
        simRef.current.cockpitRig = cockpitRig;
      }
      return cockpitRig;
    };
    const cockpitProxyGroup = new THREE.Group();
    cockpitProxyGroup.visible = false;
    let realVehicleCockpitMgr: VehicleCockpitManager | null = null;
    let vehicleCockpitLoadPromise: Promise<void> | null = null;
    let pendingCockpitVisible: CockpitVehicleKind | null = null;
    let pendingCockpitAllTuning: Parameters<VehicleCockpitManager['applyAllTuning']>[0] =
      rigLabStoreRef.current.vehicles;
    const ensureVehicleCockpitManagerLoading = () => {
      if (realVehicleCockpitMgr || vehicleCockpitLoadPromise || disposed) return;
      vehicleCockpitLoadPromise = import('./game/vehicleCockpits')
        .then(({ buildVehicleCockpitManager }) => {
          if (disposed) return;
          const mgr = buildVehicleCockpitManager(maxAnisotropy);
          mgr.applyAllTuning(pendingCockpitAllTuning);
          mgr.setVisible(pendingCockpitVisible);
          cockpitProxyGroup.add(mgr.cockpitGroup);
          cockpitProxyGroup.visible = pendingCockpitVisible !== null;
          realVehicleCockpitMgr = mgr;
        })
        .catch((err) => {
          vehicleCockpitLoadPromise = null;
          console.warn('[MidnightRider] Failed to load vehicleCockpits chunk:', err);
        });
    };
    const vehicleCockpitManager: VehicleCockpitManager = {
      cockpitGroup: cockpitProxyGroup,
      setVisible: (kind) => {
        pendingCockpitVisible = kind;
        if (realVehicleCockpitMgr) {
          realVehicleCockpitMgr.setVisible(kind);
          cockpitProxyGroup.visible = kind !== null;
        } else if (kind !== null) {
          cockpitProxyGroup.visible = false;
          ensureVehicleCockpitManagerLoading();
        } else {
          cockpitProxyGroup.visible = false;
        }
      },
      applyTuning: (kind, tuning) => {
        if (realVehicleCockpitMgr) {
          realVehicleCockpitMgr.applyTuning(kind, tuning);
        }
      },
      applyAllTuning: (map) => {
        pendingCockpitAllTuning = map;
        if (realVehicleCockpitMgr) {
          realVehicleCockpitMgr.applyAllTuning(map);
        }
      },
      update: (kind, tel, dt) => {
        if (realVehicleCockpitMgr) {
          realVehicleCockpitMgr.update(kind, tel, dt);
        } else if (kind !== null) {
          ensureVehicleCockpitManagerLoading();
        }
      },
      dispose: () => {
        realVehicleCockpitMgr?.dispose();
      },
    };
    vehicleCockpitManager.applyAllTuning(rigLabStoreRef.current.vehicles);
    vehicleCockpitManager.setVisible(null);
    camera.add(vehicleCockpitManager.cockpitGroup);
    simRef.current.vehicleCockpitManager = vehicleCockpitManager;
    scene.add(camera);
    if (startInHighway && startCam === CameraMode.Cockpit) {
      const bootMode = stateRefs.current.playerVehicleMode;
      if (bootMode === 'bike') {
        ensureCockpitRig().cockpitGroup.visible = true;
      } else if (bootMode !== 'on_foot') {
        vehicleCockpitManager.setVisible(bootMode as CockpitVehicleKind);
      }
    }

    // Detailed 3D Superbike + Rider (built eagerly only for Garage or Chase Cam; deferred past Frame 1 in Cockpit mode)
    stagedLoader.setStage('city_streaming', 82, 'Подготовка байка...', '');
    let superbikeRig: SuperbikeRig | null = null;
    const ensureSuperbikeRig = (): SuperbikeRig => {
      if (!superbikeRig) {
        const activeId =
          stateRefs.current.screenMode === 'garage'
            ? stateRefs.current.previewBikeId
            : stateRefs.current.bikeId;
        const p = stateRefs.current.bikePaints[activeId] || {
          bodyHex: BIKE_SPECS[activeId].defaultBodyHex,
          neonHex: BIKE_SPECS[activeId].defaultNeonHex,
        };
        superbikeRig = buildDetailedSuperbike3D(p.bodyHex, p.neonHex);
        superbikeRig.rootGroup.visible = false;
        scene.add(superbikeRig.rootGroup);
        simRef.current.superbikeRig = superbikeRig;
      }
      return superbikeRig;
    };
    let playerMarshrutkaRig: PlayerMarshrutkaRig | null = null;
    const ensurePlayerMarshrutkaRig = (routeId: string): PlayerMarshrutkaRig => {
      if (!playerMarshrutkaRig) {
        playerMarshrutkaRig = createPlayerMarshrutkaRig(routeId);
        playerMarshrutkaRig.rootGroup.visible = false;
        scene.add(playerMarshrutkaRig.rootGroup);
        simRef.current.playerMarshrutkaRig = playerMarshrutkaRig;
      } else {
        playerMarshrutkaRig.setRoute(routeId);
      }
      return playerMarshrutkaRig;
    };
    simRef.current.ensurePlayerMarshrutkaRig = ensurePlayerMarshrutkaRig;
    let playerTaxiRig: PlayerTaxiRig | null = null;
    const ensurePlayerTaxiRig = (tier: TaxiTierId): PlayerTaxiRig => {
      if (!playerTaxiRig) {
        playerTaxiRig = createPlayerTaxiRig(tier);
        playerTaxiRig.rootGroup.visible = false;
        scene.add(playerTaxiRig.rootGroup);
        simRef.current.playerTaxiRig = playerTaxiRig;
      } else {
        playerTaxiRig.setTier(tier);
      }
      return playerTaxiRig;
    };
    simRef.current.ensurePlayerTaxiRig = ensurePlayerTaxiRig;
    const ensurePlayerCarRig = (car: OwnedCarRecord): Car3DInstance | null => {
      const key = `${car.id}|${car.chassisId}|${car.upgrades.paintHex}|${car.upgrades.neonHex}`;
      if (!simRef.current.playerCarRoot) {
        const root = new THREE.Group();
        root.rotation.order = 'YXZ';
        root.visible = false;
        scene.add(root);
        simRef.current.playerCarRoot = root;
      }
      if (!simRef.current.playerCar3d || simRef.current.playerCarKey !== key) {
        if (simRef.current.playerCarCond) {
          simRef.current.playerCarCond.dispose();
          simRef.current.playerCarCond = null;
        }
        if (simRef.current.playerCar3d) {
          simRef.current.playerCarRoot.remove(simRef.current.playerCar3d.group);
          simRef.current.playerCar3d.dispose();
          simRef.current.playerCar3d = null;
        }
        const car3d = createCar3D(
          car.chassisId,
          car.upgrades.paintHex,
          car.upgrades.neonHex,
          false,
          {
            body: car.upgrades.paintHex,
            neon: car.upgrades.neonHex,
            vinylColor: car.upgrades.neonHex,
            windowTint: '#0f172a',
            bodyKit: car.upgrades.suspension >= 2 ? 1 : 0,
            spoiler: car.upgrades.engine >= 2 ? 1 : 0,
            hood: car.upgrades.engine >= 3 ? 1 : 0,
            roofScoop: 0,
            rimStyle: 1,
            vinylStyle: 0,
          },
          true
        );
        car3d.group.rotation.y = Math.PI;
        const hw = car3d.collisionHalfWidth || 0.96;
        const hl = car3d.collisionHalfLength || 2.24;
        const cond = attachCarConditionOverlay(car3d.group, hw, hl);
        simRef.current.playerCarRoot.add(car3d.group);
        simRef.current.playerCar3d = car3d;
        simRef.current.playerCarCond = cond;
        simRef.current.playerCarKey = key;
      }
      simRef.current.playerCarCond?.applyCondition({
        bodyHealth: car.condition.bodyHealth,
        engineHealth: car.condition.engineHealth,
        cleanliness: car.condition.cleanliness,
        isForSale: false,
      });
      return simRef.current.playerCar3d;
    };
    simRef.current.ensurePlayerCarRig = ensurePlayerCarRig;
    const ensurePlayerMobilityRig = (mId: PersonalMobilityId): PersonalMobilityRig => {
      let rig = simRef.current.playerMobilityRigs[mId];
      if (!rig) {
        const unit = stateRefs.current.autoBusiness.ownedMobility[mId];
        rig = createPersonalMobilityRig(
          mId,
          unit?.bodyHex || '#0ea5e9',
          unit?.neonHex || '#22d3ee'
        );
        rig.rootGroup.visible = false;
        scene.add(rig.rootGroup);
        simRef.current.playerMobilityRigs[mId] = rig;
      }
      return rig;
    };
    simRef.current.ensurePlayerMobilityRig = ensurePlayerMobilityRig;
    syncAutoWorldRef.current();
    let playerCharacterRig: PlayerCharacterRig | null = null;
    let playerCharacterLoadPromise: Promise<void> | null = null;
    const ensurePlayerCharacterRig = (): PlayerCharacterRig | null => {
      if (playerCharacterRig) return playerCharacterRig;
      if (!playerCharacterLoadPromise && !disposed) {
        playerCharacterLoadPromise = import('./game/playerCharacter3d')
          .then(({ buildPlayerCharacter3D }) => {
            if (disposed || playerCharacterRig) return;
            const rig = buildPlayerCharacter3D();
            rig.setAppearance(stateRefs.current.playerAppearance);
            rig.applyTuning(rigLabStoreRef.current.character);
            rig.setBagCarried(!(simRef.current.droppedBag?.active));
            rig.rootGroup.visible = false;
            scene.add(rig.rootGroup);
            playerCharacterRig = rig;
            simRef.current.playerCharacterRig = rig;
          })
          .catch((err) => {
            playerCharacterLoadPromise = null;
            console.warn('[MidnightRider] Failed to load playerCharacter3d chunk:', err);
          });
      }
      return playerCharacterRig;
    };
    simRef.current.ensurePlayerCharacterRig = ensurePlayerCharacterRig;
    let droppedBagRig: WearableBagRig | null = null;
    let droppedBagLoadPromise: Promise<void> | null = null;
    const ensureDroppedBagRig = (): WearableBagRig | null => {
      if (droppedBagRig) return droppedBagRig;
      if (!droppedBagLoadPromise && !disposed) {
        droppedBagLoadPromise = import('./game/wearables3d')
          .then(({ buildWearableBagRig }) => {
            if (disposed || droppedBagRig) return;
            const rig = buildWearableBagRig();
            rig.setMode('dropped');
            rig.rootGroup.visible = false;
            scene.add(rig.rootGroup);
            droppedBagRig = rig;
            simRef.current.droppedBagRig = rig;
          })
          .catch((err) => {
            droppedBagLoadPromise = null;
            console.warn('[MidnightRider] Failed to load wearables3d chunk:', err);
          });
      }
      return droppedBagRig;
    };
    simRef.current.ensureDroppedBagRig = ensureDroppedBagRig;
    let playerApartmentRig: PlayerApartmentRig | null = null;
    let playerApartmentLoadPromise: Promise<PlayerApartmentRig | null> | null = null;
    const ensurePlayerApartmentRig = (): Promise<PlayerApartmentRig | null> => {
      if (playerApartmentRig) return Promise.resolve(playerApartmentRig);
      if (playerApartmentLoadPromise) return playerApartmentLoadPromise;
      playerApartmentLoadPromise = import('./game/playerApartment3d')
        .then(({ buildPlayerResidentialInteriorRig }) => {
          if (disposed) return null;
          const rig = buildPlayerResidentialInteriorRig(scene, maxAnisotropy);
          rig.setMirrorCallbacks({
            onBeforeMirrorRender: () => {
              simRef.current.playerCharacterRig?.setMirrorReflectionPass(true);
            },
            onAfterMirrorRender: () => {
              simRef.current.playerCharacterRig?.setMirrorReflectionPass(false);
            },
          });
          rig.setShowcaseAppearance(stateRefs.current.playerAppearance);
          playerApartmentRig = rig;
          simRef.current.playerApartmentRig = rig;
          return rig;
        })
        .catch((err) => {
          playerApartmentLoadPromise = null;
          console.warn('[MidnightRider] Failed to load playerApartment3d chunk:', err);
          return null;
        });
      return playerApartmentLoadPromise;
    };
    simRef.current.ensurePlayerApartmentRig = ensurePlayerApartmentRig;
    let playerDachaRig: PlayerApartmentRig | null = null;
    let playerDachaLoadPromise: Promise<PlayerApartmentRig | null> | null = null;
    const ensurePlayerDachaRig = (): Promise<PlayerApartmentRig | null> => {
      if (playerDachaRig) return Promise.resolve(playerDachaRig);
      if (playerDachaLoadPromise) return playerDachaLoadPromise;
      playerDachaLoadPromise = import('./game/playerDachaInterior3d')
        .then(({ buildPlayerDachaInteriorRig }) => {
          if (disposed) return null;
          const rig = buildPlayerDachaInteriorRig(scene, maxAnisotropy);
          rig.setMirrorCallbacks({
            onBeforeMirrorRender: () => {
              simRef.current.playerCharacterRig?.setMirrorReflectionPass(true);
            },
            onAfterMirrorRender: () => {
              simRef.current.playerCharacterRig?.setMirrorReflectionPass(false);
            },
          });
          rig.setShowcaseAppearance(stateRefs.current.playerAppearance);
          playerDachaRig = rig;
          simRef.current.playerDachaRig = rig;
          return rig;
        })
        .catch((err) => {
          playerDachaLoadPromise = null;
          console.warn('[MidnightRider] Failed to load playerDachaInterior3d chunk:', err);
          return null;
        });
      return playerDachaLoadPromise;
    };
    simRef.current.ensurePlayerDachaRig = ensurePlayerDachaRig;
    let transitBeaconRig: TransitStopBeaconRig | null = null;
    const ensureTransitBeaconRig = (): TransitStopBeaconRig => {
      if (!transitBeaconRig) {
        transitBeaconRig = createTransitStopBeaconRig();
        scene.add(transitBeaconRig.group);
        simRef.current.transitBeaconRig = transitBeaconRig;
      }
      return transitBeaconRig;
    };
    let taxiBeaconRig: TaxiBeaconRig | null = null;
    const ensureTaxiBeaconRig = (): TaxiBeaconRig => {
      if (!taxiBeaconRig) {
        taxiBeaconRig = createTaxiBeaconRig();
        scene.add(taxiBeaconRig.group);
        simRef.current.taxiBeaconRig = taxiBeaconRig;
      }
      return taxiBeaconRig;
    };
    let pizzaBeaconRig: TransitStopBeaconRig | null = null;
    const ensurePizzaBeaconRig = (): TransitStopBeaconRig => {
      if (!pizzaBeaconRig) {
        pizzaBeaconRig = createTransitStopBeaconRig();
        scene.add(pizzaBeaconRig.group);
        simRef.current.pizzaBeaconRig = pizzaBeaconRig;
      }
      return pizzaBeaconRig;
    };
    let customBeaconRig: TransitStopBeaconRig | null = null;
    const ensureCustomBeaconRig = (): TransitStopBeaconRig => {
      if (!customBeaconRig) {
        customBeaconRig = createTransitStopBeaconRig();
        scene.add(customBeaconRig.group);
        simRef.current.customBeaconRig = customBeaconRig;
      }
      return customBeaconRig;
    };
    let wayfinderArrowRig: WayfinderArrowRig | null = null;
    const ensureWayfinderArrowRig = (): WayfinderArrowRig => {
      if (!wayfinderArrowRig) {
        wayfinderArrowRig = createWayfinderArrowRig();
        scene.add(wayfinderArrowRig.group);
        simRef.current.wayfinderArrowRig = wayfinderArrowRig;
      }
      return wayfinderArrowRig;
    };
    const routeObstacleRig = createRouteObstacleRig(scene);
    simRef.current.routeObstacleRig = routeObstacleRig;
    let towTruckRig: TowTruckRig | null = null;
    let towTruckLoadPromise: Promise<void> | null = null;
    const ensureTowTruckRig = (): TowTruckRig | null => {
      if (towTruckRig) return towTruckRig;
      if (!towTruckLoadPromise && !disposed) {
        towTruckLoadPromise = import('./game/towTruck3d')
          .then(({ buildTowTruck3D }) => {
            if (disposed || towTruckRig) return;
            const rig = buildTowTruck3D();
            scene.add(rig.rootGroup);
            towTruckRig = rig;
            simRef.current.towTruckRig = rig;
          })
          .catch((err) => {
            towTruckLoadPromise = null;
            console.warn('[MidnightRider] Failed to load towTruck3d chunk:', err);
          });
      }
      return towTruckRig;
    };
    const permanentPaddockRig = createPermanentPaddockRig();
    scene.add(permanentPaddockRig.rootGroup);
    simRef.current.permanentPaddockRig = permanentPaddockRig;

    let activeRaceRig: ActiveRaceSceneRig | null = null;
    simRef.current.clearActiveRaceSceneRig = () => {
      if (activeRaceRig) {
        scene.remove(activeRaceRig.rootGroup);
        activeRaceRig.dispose();
        activeRaceRig = null;
        simRef.current.activeRaceRig = null;
      }
    };
    simRef.current.mountActiveRaceSceneRig = (
      track: BuiltRaceTrack,
      initialState: ActiveMotoRaceState
    ) => {
      simRef.current.clearActiveRaceSceneRig?.();
      activeRaceRig = createActiveRaceSceneRig(track, initialState);
      scene.add(activeRaceRig.rootGroup);
      simRef.current.activeRaceRig = activeRaceRig;
      return activeRaceRig;
    };
    if (startInHighway && stateRefs.current.playerVehicleMode === 'taxi' && stateRefs.current.careerState.activeTaxiOrder) {
      const bootTaxi = stateRefs.current.careerState.activeTaxiOrder;
      const tPose = computeTaxiRoadPose(
        simRef.current.worldX === 5.5 && simRef.current.worldZ === -48
          ? bootTaxi.pickupWorldX
          : simRef.current.worldX,
        simRef.current.worldX === 5.5 && simRef.current.worldZ === -48
          ? bootTaxi.pickupWorldZ
          : simRef.current.worldZ,
        simRef.current.headingYaw,
        38
      );
      simRef.current.worldX = tPose.worldX;
      simRef.current.worldZ = tPose.worldZ;
      simRef.current.headingYaw = tPose.headingYaw;
      simRef.current.groundY = queryCitySurface(tPose.worldX, tPose.worldZ, tPose.headingYaw).groundY;
      simRef.current.parkedVehicle = {
        kind: 'bike',
        worldX: tPose.worldX + 2.4,
        worldZ: tPose.worldZ + 2.2,
        headingYaw: tPose.headingYaw,
        groundY: simRef.current.groundY,
      };
      const tRig = ensurePlayerTaxiRig(bootTaxi.tier);
      tRig.rootGroup.visible = startCam === CameraMode.Chase;
      tRig.rootGroup.position.set(tPose.worldX, simRef.current.groundY, tPose.worldZ);
      tRig.rootGroup.rotation.set(0, tPose.headingYaw, 0);
      const bFwdX = -Math.sin(tPose.headingYaw);
      const bFwdZ = -Math.cos(tPose.headingYaw);
      camera.position.set(tPose.worldX - bFwdX * 5.4, simRef.current.groundY + 2.35, tPose.worldZ - bFwdZ * 5.4);
      camera.lookAt(tPose.worldX, simRef.current.groundY + 1.0, tPose.worldZ);
      if (simRef.current.cockpitRig) simRef.current.cockpitRig.cockpitGroup.visible = false;
      if (simRef.current.superbikeRig) simRef.current.superbikeRig.rootGroup.visible = false;
      if (simRef.current.playerMarshrutkaRig) simRef.current.playerMarshrutkaRig.rootGroup.visible = false;
    } else if (startInHighway && stateRefs.current.playerVehicleMode === 'marshrutka' && stateRefs.current.careerState.activeTransitShift) {
      const mRig = ensurePlayerMarshrutkaRig(stateRefs.current.careerState.activeTransitShift.routeId);
      mRig.rootGroup.visible = startCam === CameraMode.Chase;
      mRig.rootGroup.position.set(simRef.current.worldX, simRef.current.groundY, simRef.current.worldZ);
      mRig.rootGroup.rotation.set(0, simRef.current.headingYaw, 0);
      if (simRef.current.cockpitRig) simRef.current.cockpitRig.cockpitGroup.visible = false;
      if (simRef.current.superbikeRig) simRef.current.superbikeRig.rootGroup.visible = false;
    } else if (!startInHighway || (startCam === CameraMode.Chase && stateRefs.current.playerVehicleMode === 'bike')) {
      const bike = ensureSuperbikeRig();
      bike.rootGroup.visible = true;
      if (startInHighway) {
        bike.rootGroup.position.set(simRef.current.worldX, 0, simRef.current.worldZ);
        bike.rootGroup.scale.setScalar(1.0);
      } else {
        bike.rootGroup.position.set(0, 0, 0);
        bike.rootGroup.scale.setScalar(1.15);
        bike.rootGroup.rotation.set(0, simRef.current.turntableYaw, 0);
      }
    }

    // Authentic Neon Drift 3D Cars & Buses — 8 nearest spawned immediately, rest streamed smoothly while riding
    const entityFactory = createEntityFactory();
    simRef.current.entityFactory = entityFactory;

    const traffic: TrafficVehicle[] = [];
    simRef.current.traffic = traffic;

    const spawnTrafficStep = (maxCount: number) => {
      let built = 0;
      const inHighway = stateRefs.current.screenMode === 'highway';
      while (
        traffic.length < FULL_NEON_DRIFT_TRAFFIC_ROSTER.length &&
        built < maxCount
      ) {
        const idx = traffic.length;
        const car = entityFactory.createTrafficVehicle(idx, FULL_NEON_DRIFT_TRAFFIC_ROSTER[idx]);
        entityFactory.respawnTrafficVehicleInCity(
          car,
          simRef.current.worldX,
          simRef.current.worldZ,
          traffic,
          true,
          simRef.current.headingYaw
        );
        car.group.visible = inHighway;
        scene.add(car.group);
        traffic.push(car);
        built++;
      }
    };
    simRef.current.ensureInitialTrafficReady = () => {
      if (traffic.length < 2) {
        spawnTrafficStep(2 - traffic.length);
      }
    };
    simRef.current.ensureAllTrafficReady = () => {
      entityFactory.warmUpProfilesStep(999);
      spawnTrafficStep(FULL_NEON_DRIFT_TRAFFIC_ROSTER.length);
    };

    const orbs: BonusOrb[] = [];
    for (let i = 0; i < 6; i++) {
      const orb = entityFactory.createBonusOrb(5.5, -110 - i * 65);
      entityFactory.respawnOrbInCity(orb, 5.5, -48, true);
      orb.group.visible = startInHighway;
      scene.add(orb.group);
      orbs.push(orb);
    }
    simRef.current.orbs = orbs;

    // Traffic & urbanLife stream smoothly right after Frame 1 for fastest possible boot
    if (startInHighway) {
      envRig.urbanLife.reseedDynamicBehindPlayer(
        simRef.current.worldX,
        simRef.current.worldZ,
        simRef.current.headingYaw
      );
      const restoredShift = stateRefs.current.careerState.activeTransitShift;
      if (stateRefs.current.playerVehicleMode === 'marshrutka' && restoredShift) {
        routeObstacleRig.syncRouteObstacles(restoredShift.obstacles || []);
        entityFactory.assignPlayerRouteSisters(
          traffic,
          restoredShift.routeId,
          simRef.current.worldX,
          simRef.current.worldZ,
          simRef.current.headingYaw
        );
      }
    }

    // Resize Observer
    const handleResize = () => {
      if (!mount) return;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (w < 8 || h < 8) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        const pr = renderer.getPixelRatio();
        composer.setPixelRatio(pr);
        composer.setSize(w, h);
        if (fxaaPass) {
          fxaaPass.material.uniforms['resolution'].value.set(
            1 / Math.max(1, Math.floor(w * pr)),
            1 / Math.max(1, Math.floor(h * pr))
          );
        }
      }
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(mount);

    // Universal Keyboard Controls (QWERTY + Cyrillic Ц/Ы/Ф/В + Arrows)
    const mapKey = (e: KeyboardEvent) => {
      const code = e.code;
      const k = e.key.toLowerCase();
      if (code === 'KeyA' || code === 'ArrowLeft' || k === 'a' || k === 'ф') return 'left';
      if (code === 'KeyD' || code === 'ArrowRight' || k === 'd' || k === 'в') return 'right';
      if (code === 'KeyW' || code === 'ArrowUp' || k === 'w' || k === 'ц') return 'gas';
      if (code === 'KeyS' || code === 'ArrowDown' || k === 's' || k === 'ы') return 'brake';
      if (code === 'KeyX' || k === 'x' || k === 'ч') return 'wheelie';
      if (code === 'Space' && stateRefs.current.playerVehicleMode !== 'on_foot') return 'boost';
      if (
        (code === 'ShiftLeft' || code === 'ShiftRight') &&
        (stateRefs.current.transmissionMode === 'auto' ||
          stateRefs.current.playerVehicleMode === 'on_foot')
      ) {
        return 'boost';
      }
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      simRef.current.audio?.init();
      const code = e.code;

      if (
        [
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Space',
          'Tab',
          'PageUp',
          'PageDown',
        ].includes(code) &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
      }

      if (
        rigLabOpenRef.current ||
        stateRefs.current.isIntercomOpen ||
        stateRefs.current.isWardrobeOpen ||
        stateRefs.current.isSmartHomeOpen
      ) {
        return;
      }

      if (stateRefs.current.isAutoNpcOpen) {
        if (code === 'Escape' && !e.repeat) {
          actionsRef.current.closeAutoNpcDialogue();
        }
        return;
      }

      if (stateRefs.current.isGarageFleetOpen) {
        if (code === 'Escape' && !e.repeat) {
          actionsRef.current.closeGarageFleetModal();
        }
        return;
      }

      if (stateRefs.current.isPcBrowserOpen) {
        if (code === 'Escape' && !e.repeat) {
          actionsRef.current.closePcBrowserModal();
        }
        return;
      }

      if (stateRefs.current.isCityMapOpen) {
        if (
          (code === 'Escape' || (code === 'Tab' && !(e.target instanceof HTMLInputElement))) &&
          !e.repeat
        ) {
          actionsRef.current.closeCityMap();
        }
        return;
      }

      if (code === 'KeyN' && !e.repeat) {
        actionsRef.current.nextRadioTrack();
        return;
      }

      if (stateRefs.current.isStoOpen) {
        if ((code === 'Escape' || code === 'Enter') && !e.repeat) {
          actionsRef.current.closeStoWorkshop();
        }
        return;
      }

      if (stateRefs.current.isDealershipOpen) {
        if ((code === 'Escape' || code === 'Enter') && !e.repeat) {
          actionsRef.current.closeDealershipShowroom();
        }
        return;
      }

      if (stateRefs.current.isProfessionsHubOpen) {
        if ((code === 'Escape' || code === 'KeyU') && !e.repeat) {
          actionsRef.current.closeProfessionsHub();
        }
        return;
      }

      if (stateRefs.current.isTransitModalOpen) {
        if (code === 'Escape' && !e.repeat) {
          actionsRef.current.closeTransitRoutePicker();
        }
        return;
      }

      if (stateRefs.current.isTransitResultOpen) {
        return;
      }

      if (stateRefs.current.isTaxiDispatchOpen) {
        if (code === 'Escape' && !e.repeat) {
          actionsRef.current.closeTaxiDispatch();
        }
        return;
      }

      if (stateRefs.current.isTaxiResultOpen) {
        return;
      }

      if (stateRefs.current.isMidnightGpOpen) {
        if (code === 'Escape' && !e.repeat) {
          actionsRef.current.closeMidnightGp();
        }
        return;
      }

      if (stateRefs.current.isRaceResultOpen) {
        return;
      }

      if (code === 'KeyU' && !e.repeat) {
        actionsRef.current.openProfessionsHub();
        return;
      }

      if (stateRefs.current.screenMode === 'garage') {
        if ((code === 'Enter' || code === 'Space') && !e.repeat) {
          actionsRef.current.launchHighwayRace();
          return;
        }
        if (code === 'KeyM' && !e.repeat) {
          actionsRef.current.toggleMusic();
        }
        return;
      }

      // Skateboard Stunt Controls ([Space] Ollie, [Q] Kickflip, [R] Heelflip, [Shift] Grab) & E-Scooter Curb Hop
      if (stateRefs.current.playerVehicleMode === 'skateboard') {
        const s = simRef.current;
        if (code === 'Space' && !e.repeat && !stateRefs.current.isPaused && !stateRefs.current.isGameOver) {
          if (s.hopY <= 0.09) {
            s.hopVelY = 4.65;
            s.hopY = 0.1;
            s.skateOlliePitch = 0.42;
            s.skateAirTrickName = 'OLLIE';
            s.skateAirTricksCount = 1;
            s.skateAirPoints += 120;
            s.audio?.playSkateTrickSound('ollie');
          }
          return;
        }
        if (code === 'KeyQ' && !e.repeat && s.hopY > 0.12) {
          s.skateFlipRoll += Math.PI * 2;
          s.skateAirTrickName = 'KICKFLIP';
          s.skateAirTricksCount += 1;
          s.skateAirPoints += 180;
          s.audio?.playSkateTrickSound('ollie');
          return;
        }
        if (code === 'KeyR' && !e.repeat && s.hopY > 0.12) {
          s.skateFlipRoll -= Math.PI * 2;
          s.skateAirTrickName = 'HEELFLIP';
          s.skateAirTricksCount += 1;
          s.skateAirPoints += 195;
          s.audio?.playSkateTrickSound('ollie');
          return;
        }
        if (code === 'ShiftLeft' || code === 'ShiftRight') {
          if (s.hopY > 0.12) {
            if (s.skateGrab01 < 0.2) {
              s.skateAirTrickName = 'INDY GRAB';
              s.skateAirTricksCount += 1;
              s.skateAirPoints += 160;
            }
            s.skateGrab01 = 1;
          }
          return;
        }
      } else if (stateRefs.current.playerVehicleMode === 'escooter') {
        if (code === 'Space' && !e.repeat && !stateRefs.current.isPaused && !stateRefs.current.isGameOver) {
          if (simRef.current.hopY <= 0.08) {
            simRef.current.hopVelY = 3.15;
            simRef.current.hopY = 0.09;
            simRef.current.audio?.playCurbBump(0.42);
          }
          return;
        }
      }

      // On-foot Jump [Space] & Crouch [Ctrl]
      if (stateRefs.current.playerVehicleMode === 'on_foot') {
        if (code === 'Space') {
          if (
            !e.repeat &&
            !stateRefs.current.isPaused &&
            !stateRefs.current.isGameOver &&
            simRef.current.onFootGrounded
          ) {
            simRef.current.onFootJumpVelY =
              stateRefs.current.playerLocation === 'interior' ? 5.3 : 6.95;
            simRef.current.onFootGrounded = false;
            simRef.current.audio?.playJump();
          }
          return;
        }
        if (code === 'ControlLeft' || code === 'ControlRight') {
          simRef.current.keys['crouch'] = true;
          return;
        }
      }

      // Manual 6-Speed Gearbox Shift Keys (Shift/Ctrl in MT mode when driving, plus [/] and PageUp/PageDown anytime)
      if (!e.repeat && stateRefs.current.playerVehicleMode !== 'on_foot') {
        if (
          stateRefs.current.transmissionMode === 'manual' &&
          (code === 'ShiftLeft' || code === 'ShiftRight')
        ) {
          actionsRef.current.shiftGear(1);
          return;
        }
        if (
          stateRefs.current.transmissionMode === 'manual' &&
          (code === 'ControlLeft' || code === 'ControlRight')
        ) {
          actionsRef.current.shiftGear(-1);
          return;
        }
        if (code === 'BracketRight' || code === 'PageUp' || code === 'Equal') {
          actionsRef.current.shiftGear(1);
          return;
        }
        if (code === 'BracketLeft' || code === 'PageDown' || code === 'Minus') {
          actionsRef.current.shiftGear(-1);
          return;
        }
      }

      const mapped = mapKey(e);
      if (mapped) {
        simRef.current.keys[mapped] = true;
      }

      if (code === 'KeyQ' && !e.repeat && stateRefs.current.playerVehicleMode !== 'on_foot') {
        actionsRef.current.triggerDodge(-1);
      }
      if (code === 'KeyE' && !e.repeat) {
        if (stateRefs.current.playerVehicleMode === 'on_foot') {
          if (stateRefs.current.playerLocation === 'interior') {
            const apt =
              stateRefs.current.interiorKind === 'dacha'
                ? simRef.current.playerDachaRig
                : simRef.current.playerApartmentRig;
            if (apt) {
              const curSeat = stateRefs.current.seatedFurnitureId;
              const res = apt.interact(
                simRef.current.worldX,
                simRef.current.worldZ,
                simRef.current.groundY,
                getInteriorAudioCallbacks(),
                curSeat
              );
              if (res.action === 'exit_street') {
                actionsRef.current.exitPlayerHomeBuilding();
              } else {
                const shState = apt.getSmartHomeState();
                setSmartHomeState(shState);
                simRef.current.envRig?.setInteriorDarkMode(!shState.daylightOn);
                if (res.action === 'elevator_panel') {
                  const elSt = apt.getElevatorState(simRef.current.worldX, simRef.current.worldZ);
                  const nextFloor = (elSt.currentFloor >= 4 ? 1 : elSt.currentFloor + 1) as
                    | 1
                    | 2
                    | 3
                    | 4;
                  actionsRef.current.selectElevatorFloor(nextFloor);
                } else if (res.action === 'toggle_sit' && res.seatId) {
                  const sim = simRef.current;
                  if (curSeat) {
                    const pose = apt.getSeatPose(curSeat);
                    stateRefs.current.seatedFurnitureId = null;
                    if (pose) {
                      sim.worldX = pose.standX;
                      sim.worldZ = pose.standZ;
                      sim.groundY = pose.seatY;
                    }
                    sim.onFootSpeedMps = 0;
                    sim.onFootFwdMps = 0;
                    sim.onFootLatMps = 0;
                    sim.onFootVelX = 0;
                    sim.onFootVelZ = 0;
                    sim.camOrbitYaw = sim.headingYaw;
                    sim.speed = 0;
                    sim.interiorCamPos = null;
                  } else {
                    const pose = apt.getSeatPose(res.seatId);
                    if (pose) {
                      stateRefs.current.seatedFurnitureId = res.seatId;
                      sim.worldX = pose.seatX;
                      sim.worldZ = pose.seatZ;
                      sim.headingYaw = pose.seatYaw;
                      sim.camOrbitYaw = pose.seatYaw;
                      sim.groundY = pose.seatY;
                      sim.onFootSpeedMps = 0;
                      sim.onFootFwdMps = 0;
                      sim.onFootLatMps = 0;
                      sim.onFootVelX = 0;
                      sim.onFootVelZ = 0;
                      sim.onFootTurnRateRad = 0;
                      sim.onFootSprinting = false;
                      sim.onFootJumpY = 0;
                      sim.onFootJumpVelY = 0;
                      sim.onFootGrounded = true;
                      sim.onFootCrouch01 = 0;
                      sim.speed = 0;
                      sim.interiorCamPos = null;
                    }
                  }
                }
              }
            }
          } else {
            const pv = simRef.current.parkedVehicle;
            const distPv = pv
              ? Math.hypot(pv.worldX - simRef.current.worldX, pv.worldZ - simRef.current.worldZ)
              : Infinity;
            const distHome = Math.min(
              Math.hypot(
                PLAYER_HOME_ANCHOR.porchWorldX - simRef.current.worldX,
                PLAYER_HOME_ANCHOR.porchWorldZ - simRef.current.worldZ
              ),
              Math.hypot(
                PLAYER_HOME_ANCHOR.doorWorldX - simRef.current.worldX,
                PLAYER_HOME_ANCHOR.doorWorldZ - simRef.current.worldZ
              )
            );
            const distDacha = Math.min(
              Math.hypot(
                DACHA_ENTRANCE_ANCHOR.porchWorldX - simRef.current.worldX,
                DACHA_ENTRANCE_ANCHOR.porchWorldZ - simRef.current.worldZ
              ),
              Math.hypot(
                DACHA_ENTRANCE_ANCHOR.doorWorldX - simRef.current.worldX,
                DACHA_ENTRANCE_ANCHOR.doorWorldZ - simRef.current.worldZ
              )
            );
            if (actionsRef.current.tryWorldAutoInteract()) {
              return;
            }
            if (distDacha <= 3.8 && distPv > 2.15) {
              actionsRef.current.enterPlayerDachaBuilding();
            } else if (distHome <= 4.0 && distPv > 2.15) {
              actionsRef.current.openIntercomModal();
            } else if (
              !(
                distPv <= 3.85 &&
                distPv <= 2.3 &&
                actionsRef.current.mountParkedVehicle()
              )
            ) {
              if (
                !actionsRef.current.tryGasStationRefuel() &&
                !actionsRef.current.mountParkedVehicle() &&
                !actionsRef.current.tryPizzaInteract() &&
                !actionsRef.current.tryPaddockInteract() &&
                distHome <= 4.0
              ) {
                actionsRef.current.openIntercomModal();
              } else if (distDacha <= 3.8) {
                actionsRef.current.enterPlayerDachaBuilding();
              }
            }
          }
        } else {
          if (
            !actionsRef.current.tryGasStationRefuel() &&
            !actionsRef.current.tryPaddockInteract() &&
            !actionsRef.current.tryPizzaInteract() &&
            !actionsRef.current.tryWorldAutoInteract()
          ) {
            if (Math.abs(simRef.current.speed) <= 18) {
              actionsRef.current.dismountCurrentVehicle();
            } else {
              actionsRef.current.triggerDodge(1);
            }
          }
        }
      }
      if ((code === 'KeyL' || code === 'Tab') && !e.repeat) {
        if (stateRefs.current.playerVehicleMode === 'on_foot' && code === 'Tab') {
          actionsRef.current.openCityMap();
        } else {
          actionsRef.current.cycleRideMode();
        }
      }
      if ((code === 'Digit1' || code === 'Numpad1') && !e.repeat) {
        if (stateRefs.current.playerLocation === 'interior') {
          actionsRef.current.selectElevatorFloor(1);
        } else {
          actionsRef.current.selectRideMode(1);
        }
      }
      if ((code === 'Digit2' || code === 'Numpad2') && !e.repeat) {
        if (stateRefs.current.playerLocation === 'interior') {
          actionsRef.current.selectElevatorFloor(2);
        } else {
          actionsRef.current.selectRideMode(2);
        }
      }
      if ((code === 'Digit3' || code === 'Numpad3') && !e.repeat) {
        if (stateRefs.current.playerLocation === 'interior') {
          actionsRef.current.selectElevatorFloor(3);
        } else {
          actionsRef.current.selectRideMode(3);
        }
      }
      if ((code === 'Digit4' || code === 'Numpad4') && !e.repeat) {
        if (stateRefs.current.playerLocation === 'interior') {
          actionsRef.current.selectElevatorFloor(4);
        } else {
          actionsRef.current.selectRideMode(4);
        }
      }
      if (code === 'KeyF' && !e.repeat) {
        if (
          stateRefs.current.playerLocation === 'interior' &&
          stateRefs.current.playerVehicleMode === 'on_foot'
        ) {
          const apt =
            stateRefs.current.interiorKind === 'dacha'
              ? simRef.current.playerDachaRig
              : simRef.current.playerApartmentRig;
          const isNearDesk =
            stateRefs.current.seatedFurnitureId === 'pc_chair' ||
            (apt?.isNearPcDesk?.(
              simRef.current.worldX,
              simRef.current.worldZ,
              simRef.current.groundY
            ) ??
              (simRef.current.groundY > 8.8 &&
                Math.hypot(simRef.current.worldX - 0.82, simRef.current.worldZ - -9.05) < 2.2));
          if (isNearDesk) {
            actionsRef.current.openPcBrowserModal();
            return;
          }
          if (
            apt?.toggleNearestRecliner(
              simRef.current.worldX,
              simRef.current.worldZ,
              simRef.current.groundY,
              stateRefs.current.seatedFurnitureId,
              getInteriorAudioCallbacks()
            )
          ) {
            const shState = apt.getSmartHomeState();
            setSmartHomeState(shState);
            simRef.current.envRig?.setInteriorDarkMode(!shState.daylightOn);
          }
        } else {
          if (!actionsRef.current.tryWorldAutoSecondaryInteract()) {
            actionsRef.current.toggleHighBeam();
          }
        }
      }
      if (code === 'KeyT' && !e.repeat) actionsRef.current.cycleWeather();
      if (code === 'KeyK' && !e.repeat) actionsRef.current.toggleTransmission();
      if (code === 'KeyB' && !e.repeat) actionsRef.current.honkHorn();
      if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
        if (code === 'Escape' && stateRefs.current.isHudMenuOpen) {
          stateRefs.current.isHudMenuOpen = false;
          setIsHudMenuOpen(false);
          return;
        }
        actionsRef.current.togglePause();
      }
      if (code === 'KeyC' && !e.repeat) actionsRef.current.cycleCamera();
      if (code === 'KeyV' && !e.repeat) actionsRef.current.toggleDashboardStyle();
      if (code === 'KeyM' && !e.repeat) {
        if (stateRefs.current.screenMode === 'highway') {
          const nextMenu = !stateRefs.current.isHudMenuOpen;
          stateRefs.current.isHudMenuOpen = nextMenu;
          setIsHudMenuOpen(nextMenu);
        } else {
          actionsRef.current.toggleMusic();
        }
      }
      if (code === 'KeyO' && !e.repeat) actionsRef.current.toggleMouseLookLock();
      if (code === 'KeyY' && !e.repeat) actionsRef.current.toggleHeadwearHotkey();
      if (code === 'KeyZ' && !e.repeat) actionsRef.current.toggleDropOrPickupBagHotkey();
      if (code === 'KeyH' && !e.repeat) actionsRef.current.toggleZen();
      if (code === 'KeyJ' && !e.repeat) {
        if (stateRefs.current.isPizzaDispatchOpen) actionsRef.current.closePizzaDispatch();
        else actionsRef.current.openPizzaDispatch();
      }
      if (code === 'KeyG' && !e.repeat) actionsRef.current.openGarage();
      if (
        (code === 'KeyR' || (stateRefs.current.isGameOver && code === 'Enter')) &&
        !e.repeat &&
        stateRefs.current.playerVehicleMode !== 'skateboard'
      ) {
        actionsRef.current.launchHighwayRace();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = mapKey(e);
      if (mapped) {
        simRef.current.keys[mapped] = false;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        simRef.current.keys['boost'] = false;
        simRef.current.skateGrab01 = 0;
      }
      if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
        simRef.current.keys['crouch'] = false;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (stateRefs.current.screenMode !== 'highway' || stateRefs.current.isPaused || stateRefs.current.isGameOver) {
        return;
      }
      if (
        stateRefs.current.transmissionMode === 'manual' &&
        stateRefs.current.playerVehicleMode !== 'on_foot' &&
        Math.abs(e.deltaY) > 8
      ) {
        actionsRef.current.shiftGear(e.deltaY < 0 ? 1 : -1);
        return;
      }
      if (
        (stateRefs.current.playerVehicleMode === 'on_foot' ||
          stateRefs.current.cameraMode === CameraMode.Chase) &&
        Math.abs(e.deltaY) > 4
      ) {
        const step = e.deltaY > 0 ? 0.08 : -0.08;
        simRef.current.camOrbitDistScale = Math.max(
          0.72,
          Math.min(1.55, simRef.current.camOrbitDistScale + step)
        );
      }
    };

    const onWindowBlur = () => {
      simRef.current.keys = {};
      simRef.current.isOrbitDragging = false;
      simRef.current.touchSteerActive = false;
      simRef.current.touchJoyActive = false;
      simRef.current.touchJoyX = 0;
      simRef.current.touchJoyY = 0;
      simRef.current.touchJoySprint = false;
      simRef.current.touchBoost = false;
      simRef.current.touchGas = false;
      simRef.current.touchBrake = false;
      simRef.current.touchWheelie = false;
      simRef.current.touchCrouch = false;
      simRef.current.audio?.updateTireScreech(0, false);
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === mount;
      setIsMouseLookLocked(locked);
    };

    const onMouseMoveLocked = (e: MouseEvent) => {
      if (document.pointerLockElement !== mount) return;
      if (
        stateRefs.current.screenMode !== 'highway' ||
        stateRefs.current.isPaused ||
        stateRefs.current.isGameOver
      ) {
        return;
      }
      const sim = simRef.current;
      const dx = e.movementX || 0;
      const dy = e.movementY || 0;
      if (stateRefs.current.playerVehicleMode === 'on_foot') {
        sim.camOrbitYaw = Math.atan2(
          Math.sin(sim.camOrbitYaw - dx * 0.0036),
          Math.cos(sim.camOrbitYaw - dx * 0.0036)
        );
        const minP = stateRefs.current.cameraMode === CameraMode.Chase ? -0.68 : -0.58;
        const maxP = stateRefs.current.cameraMode === CameraMode.Chase ? 0.56 : 0.52;
        sim.camOrbitPitch = Math.max(minP, Math.min(maxP, sim.camOrbitPitch - dy * 0.0032));
      } else {
        sim.vehCamOrbitYaw = Math.atan2(
          Math.sin(sim.vehCamOrbitYaw - dx * 0.0036),
          Math.cos(sim.vehCamOrbitYaw - dx * 0.0036)
        );
        sim.vehCamOrbitPitch = Math.max(
          -0.56,
          Math.min(0.32, sim.vehCamOrbitPitch - dy * 0.003)
        );
        sim.vehCamIdleTimer = 1.1;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('mousemove', onMouseMoveLocked);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    // Software WebGL GPU Fence Pacing (fast 8ms yield instead of 80ms)
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const afterDraw = isSoftwareGl
      ? () =>
          new Promise<void>((resolve) => {
            if (typeof gl.fenceSync !== 'function') {
              setTimeout(resolve, 8);
              return;
            }
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            if (!sync) {
              setTimeout(resolve, 8);
              return;
            }
            let settled = false;
            const done = () => {
              if (!settled) {
                settled = true;
                clearTimeout(guard);
                gl.deleteSync(sync);
                setTimeout(resolve, 60);
              }
            };
            const guard = setTimeout(done, 120);
            const poll = () => {
              if (settled) return;
              const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
              if (state === gl.UNSIGNALED) setTimeout(poll, 4);
              else done();
            };
            setTimeout(poll, 4);
          })
      : () => Promise.resolve();

    let rafId = 0;
    let glbWarmupTimer: number | null = null;
    let lastUiSync = 0;
    let garageFramesRendered = 0;
    let highwayFramesRendered = 0;
    let firstHighwayFrameDone = false;
    let cachedServiceBays: ServiceBayTarget[] = [];
    let cachedRadarPois: RadarVenuePoi[] = [];
    let lastServiceBayX = Number.NaN;
    let lastServiceBayZ = Number.NaN;
    const clock = new THREE.Clock();
    let smoothDt = 1 / 60;

    const frame = () => {
      if (disposed) return;
      const rawDt = Math.min(Math.max(clock.getDelta(), 0.001), 0.036);
      smoothDt = smoothDt * 0.72 + rawDt * 0.28;
      const dt = smoothDt;
      const elapsed = clock.elapsedTime;
      const sim = simRef.current;
      const mode = stateRefs.current.screenMode;

      /* ======================================================================
         MODE A: 360° 3D GARAGE SHOWROOM
         ====================================================================== */
      if (mode === 'garage') {
        renderer.toneMappingExposure = THREE.MathUtils.damp(
          renderer.toneMappingExposure,
          1.12,
          6,
          dt
        );
        if (bloomPass) {
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.45, 6, dt);
          bloomPass.radius = THREE.MathUtils.damp(bloomPass.radius, 0.34, 6, dt);
          bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, 0.86, 6, dt);
        }

        if (!sim.isDraggingTurntable) {
          sim.turntableYaw += dt * 0.32;
        }
        const bike = ensureSuperbikeRig();
        bike.rootGroup.visible = true;
        bike.rootGroup.position.set(0, 0, 0);
        bike.rootGroup.scale.setScalar(1.15);
        bike.rootGroup.rotation.set(0, sim.turntableYaw, 0);

        bike.updateVisuals({
          speedKmh: 48,
          steerAngle: 0,
          pitchAngle: 0,
          altitudeMeters: 0,
          isBoosting: false,
          timeSec: elapsed,
          dt,
        });

        camera.fov = THREE.MathUtils.damp(camera.fov, 42, 8, dt);
        camera.updateProjectionMatrix();
        camera.position.set(0, 1.35, 3.36);
        camera.lookAt(0, 0.87, 0);

        envRig.updateEnvironment('garage', 0, 0, elapsed, dt, camera.position);
        audio.updateTireScreech(0, false);
        audio.updateFountainAmbience(false, 0, 0);
        audio.updateTelemetry(false, 0, 235, false, false, 0, 0, 0, false, dt, 0, false);

        permanentPaddockRig.rootGroup.visible = false;
        if (activeRaceRig) activeRaceRig.rootGroup.visible = false;
        if (composer) composer.render();
        else renderer.render(scene, camera);

        // After Garage showroom is painted, progressively stream vehicle profiles, city blocks, traffic & pedestrians at 60fps!
        garageFramesRendered++;
        if (garageFramesRendered === 1) {
          stagedLoader.setStage('hero_bike', 65, 'Супербайк загружен', 'Гараж полностью интерактивен');
          preloadFerrariGlb();
        } else if (!stagedLoader.getMetrics().isCityReady) {
          if (!entityFactory.warmUpProfilesStep(4)) {
            // Warming vehicle chassis geometries 4 profiles per frame with zero startup stall
            stagedLoader.updateCityProgress(0.18, 'Компиляция геометрий транспорта...');
          } else if (!envRig.warmUpCityStep()) {
            // Warming city textures, block shells & 40 building archetypes incrementally
            const cityRatio = 0.18 + 0.4 * envRig.getCityWarmupProgress();
            stagedLoader.updateCityProgress(cityRatio, 'Стриминг 16 кварталов города и 40 зданий...');
          } else if (traffic.length < FULL_NEON_DRIFT_TRAFFIC_ROSTER.length) {
            spawnTrafficStep(3);
            const ratio = 0.58 + 0.3 * (traffic.length / FULL_NEON_DRIFT_TRAFFIC_ROSTER.length);
            stagedLoader.updateCityProgress(ratio, `Спавн пула трафика (${traffic.length}/${FULL_NEON_DRIFT_TRAFFIC_ROSTER.length})...`);
          } else {
            const urbanDone = envRig.urbanLife.warmUpStep(2);
            if (!urbanDone) {
              stagedLoader.updateCityProgress(0.95, 'Инициализация пешеходов и трамваев...');
            } else {
              warmUpDracoGlbCache();
              stagedLoader.setStage('complete', 100, 'Все системы открытого города готовы', 'Переход в город мгновенный');
            }
          }
        }

        afterDraw().then(() => {
          if (!disposed) rafId = requestAnimationFrame(frame);
        });
        return;
      }

      /* ======================================================================
         MODE B: 360° OPEN-WORLD DRIFT KING CITY × MIDNIGHT RIDER COCKPIT + GPS
         ====================================================================== */
      if (
        firstHighwayFrameDone &&
        highwayFramesRendered >= 4 &&
        highwayFramesRendered % 4 === 0 &&
        traffic.length < FULL_NEON_DRIFT_TRAFFIC_ROSTER.length
      ) {
        if ((highwayFramesRendered & 4) === 0 && traffic.length > 0) {
          entityFactory.warmUpProfilesStep(1);
        } else {
          spawnTrafficStep(1);
        }
      }
      if (!superbikeRig && stateRefs.current.cameraMode === CameraMode.Chase) {
        ensureSuperbikeRig();
      }
      if (Math.abs(renderer.toneMappingExposure - 1.22) > 0.002) {
        renderer.toneMappingExposure = THREE.MathUtils.damp(
          renderer.toneMappingExposure,
          1.22,
          6,
          dt
        );
      }
      if (bloomPass) {
        if (Math.abs(bloomPass.strength - 0.38) > 0.001) {
          bloomPass.strength = THREE.MathUtils.damp(bloomPass.strength, 0.38, 6, dt);
        }
        if (Math.abs(bloomPass.radius - 0.30) > 0.001) {
          bloomPass.radius = THREE.MathUtils.damp(bloomPass.radius, 0.30, 6, dt);
        }
        if (Math.abs(bloomPass.threshold - 1.32) > 0.002) {
          bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, 1.32, 6, dt);
        }
      }

      const activeBikeId = stateRefs.current.bikeId;
      const spec = BIKE_SPECS[activeBikeId];
      const eff = computeEffectiveBikePerformance(
        spec,
        stateRefs.current.upgradeLevels,
        stateRefs.current.equippedTire
      );
      const octaneAdd = sim.octaneBoostTimer > 0 ? 12 : 0;
      const effMaxBaseSpeed = eff.maxBaseSpeed + octaneAdd;
      const effMaxBoostSpeed = eff.maxBoostSpeed + octaneAdd;

      const activePaint = stateRefs.current.bikePaints[activeBikeId] || {
        bodyHex: spec.defaultBodyHex,
        neonHex: spec.defaultNeonHex,
      };

      const k = sim.keys;
      const joyOn = sim.touchJoyActive;
      const joyY = sim.touchJoyY;
      const gas = Boolean(k['gas'] || sim.touchGas || (joyOn && joyY > 0.14));
      const brake = Boolean(k['brake'] || sim.touchBrake || (joyOn && joyY < -0.14));
      const left = Boolean(k['left']);
      const right = Boolean(k['right']);
      const wantBoost = Boolean(
        k['boost'] || sim.touchBoost || (joyOn && sim.touchJoySprint && joyY > 0.25)
      );
      const wantWheelieKey = Boolean(k['wheelie'] || sim.touchWheelie);
      const activeWeather = stateRefs.current.weatherPreset;
      const isWetRoad = activeWeather === 'wet' || activeWeather === 'rain';
      const isManualBox = stateRefs.current.transmissionMode === 'manual';

      const inInterior = stateRefs.current.playerLocation === 'interior';
      let surf = inInterior
        ? {
            groundY: sim.groundY,
            onSidewalk: true,
            isOnRamp: false,
            isWrongWay: false,
            activeAxis: 'ns' as const,
            curbNormalX: 0,
            curbNormalZ: 0,
            curbEdgeX: 0,
            curbEdgeZ: 0,
            districtName: 'Северный Бульвар',
            currentStreetName: `${PLAYER_HOME_ANCHOR.buildingNumber} · Кв. ${PLAYER_HOME_ANCHOR.apartmentNumber}`,
          }
        : queryCitySurface(sim.worldX, sim.worldZ, sim.headingYaw);
      if (!inInterior) {
        const porchPreY = queryResidentialPorchElevation(sim.worldX, sim.worldZ);
        if (porchPreY !== null) {
          surf.groundY = Math.max(surf.groundY, porchPreY);
          surf.onSidewalk = true;
        }
      }
      const preVenue = inInterior
        ? {
            kind: 'none' as InteractiveVenueKind,
            chainName: '',
            zoneKey: '',
            inForecourt: false,
            inServiceZone: false,
          }
        : queryCityVenueZone(sim.worldX, sim.worldZ);

      if (
        !stateRefs.current.isGameOver &&
        !stateRefs.current.isPaused &&
        !stateRefs.current.isStoOpen &&
        !stateRefs.current.isDealershipOpen &&
        !stateRefs.current.isPizzaDispatchOpen &&
        !stateRefs.current.isPizzaResultOpen &&
        !stateRefs.current.isProfessionsHubOpen &&
        !stateRefs.current.isTransitModalOpen &&
        !stateRefs.current.isTransitResultOpen &&
        !stateRefs.current.isTaxiDispatchOpen &&
        !stateRefs.current.isTaxiResultOpen &&
        !stateRefs.current.isUniversalResultOpen &&
        !stateRefs.current.isMidnightGpOpen &&
        !stateRefs.current.isRaceResultOpen &&
        !stateRefs.current.isIntercomOpen &&
        !stateRefs.current.isCityMapOpen &&
        !stateRefs.current.isWardrobeOpen &&
        !stateRefs.current.isSmartHomeOpen &&
        !stateRefs.current.isAutoNpcOpen &&
        !stateRefs.current.isGarageFleetOpen &&
        !stateRefs.current.isPcBrowserOpen
      ) {
        sim.curbSoundCooldown = Math.max(0, sim.curbSoundCooldown - dt);
        sim.wallBumpCooldown = Math.max(0, sim.wallBumpCooldown - dt);
        sim.octaneBoostTimer = Math.max(0, sim.octaneBoostTimer - dt);
        sim.pizzaImpactCooldown = Math.max(0, sim.pizzaImpactCooldown - dt);
        let taxiFuelBurnedDelta = 0;
        let taxiFuelCostDelta = 0;
        for (const mKey of Object.keys(sim.marketCooldowns)) {
          const nextCd = sim.marketCooldowns[mKey] - dt;
          if (nextCd <= 0) delete sim.marketCooldowns[mKey];
          else sim.marketCooldowns[mKey] = nextCd;
        }

        // Animated 3D Flatbed Tow Truck Cutscene State Machine
        if (sim.towPhase !== 'idle') {
          const ttRig = ensureTowTruckRig();
          if (ttRig) {
            ttRig.rootGroup.visible = true;
            ttRig.setBeacons(true, elapsed);
          sim.towTimer += dt;
          let ttWheelSpeed = 0;
          let ttSteer = 0;

          if (sim.towPhase === 'approaching') {
            const wp = sim.towWaypoints[sim.towWaypointIdx];
            if (wp) {
              const dxW = wp.x - sim.towTruckX;
              const dzW = wp.z - sim.towTruckZ;
              const dW = Math.hypot(dxW, dzW);
              const isFinalWp = sim.towWaypointIdx >= sim.towWaypoints.length - 1;
              const spd = isFinalWp ? Math.max(7.5, Math.min(18, dW * 1.45)) : 20;
              if (dW < (isFinalWp ? 0.55 : 2.8)) {
                if (!isFinalWp) {
                  sim.towWaypointIdx += 1;
                } else {
                  sim.towTruckX = wp.x;
                  sim.towTruckZ = wp.z;
                  sim.towTruckYaw = sim.towPickupYaw;
                  sim.towPhase = 'loading';
                  sim.towTimer = 0;
                  setTowCutsceneUi({ phase: 'loading', chainName: sim.towDestChainName });
                  audio.playUiClick();
                }
              } else {
                const targetYaw = Math.atan2(-dxW, -dzW);
                const yDiff = Math.atan2(
                  Math.sin(targetYaw - sim.towTruckYaw),
                  Math.cos(targetYaw - sim.towTruckYaw)
                );
                ttSteer = Math.max(-0.38, Math.min(0.38, yDiff * 1.6));
                sim.towTruckYaw += yDiff * Math.min(1, dt * 6.5);
                const step = Math.min(dW, spd * dt);
                sim.towTruckX += (dxW / dW) * step;
                sim.towTruckZ += (dzW / dW) * step;
                ttWheelSpeed = spd;
              }
            }
            const tSurf = queryCitySurface(sim.towTruckX, sim.towTruckZ, sim.towTruckYaw);
            sim.towTruckY = THREE.MathUtils.damp(sim.towTruckY, tSurf.groundY, 18, dt);
            ttRig.rootGroup.position.set(sim.towTruckX, sim.towTruckY, sim.towTruckZ);
            ttRig.rootGroup.rotation.set(0, sim.towTruckYaw, 0);
            ttRig.updateMotion(ttWheelSpeed, 0, ttSteer, dt);
          } else if (sim.towPhase === 'loading') {
            const yawDiff = Math.atan2(
              Math.sin(sim.towPickupYaw - sim.towTruckYaw),
              Math.cos(sim.towPickupYaw - sim.towTruckYaw)
            );
            sim.towTruckYaw += yawDiff * Math.min(1, dt * 8);
            const tSurf = queryCitySurface(sim.towTruckX, sim.towTruckZ, sim.towTruckYaw);
            sim.towTruckY = tSurf.groundY;

            const t = sim.towTimer;
            if (t < 0.65) {
              const u = t / 0.65;
              sim.towDeckTilt = 0.34 * u * u * (3 - 2 * u);
              sim.towWinchProgress = 0;
            } else if (t < 1.95) {
              const u = (t - 0.65) / 1.3;
              sim.towDeckTilt = 0.34;
              sim.towWinchProgress = u * u * (3 - 2 * u);
            } else if (t < 2.55) {
              const u = (t - 1.95) / 0.6;
              sim.towDeckTilt = 0.34 * (1 - u * u * (3 - 2 * u));
              sim.towWinchProgress = 1;
            } else {
              sim.towDeckTilt = 0;
              sim.towWinchProgress = 1;
              const dFwdX = -Math.sin(sim.towDestYaw);
              const dFwdZ = -Math.cos(sim.towDestYaw);
              const destStopX = sim.towDestX + dFwdX * 4.8;
              const destStopZ = sim.towDestZ + dFwdZ * 4.8;
              const towWps = buildTowTruckRoadPath(
                sim.towTruckX,
                sim.towTruckZ,
                destStopX,
                destStopZ,
                3.4
              );
              let routeLen = 0;
              let pxPrev = sim.towTruckX;
              let pzPrev = sim.towTruckZ;
              for (let wIdx = 0; wIdx < towWps.length; wIdx++) {
                routeLen += Math.hypot(towWps[wIdx].x - pxPrev, towWps[wIdx].z - pzPrev);
                pxPrev = towWps[wIdx].x;
                pzPrev = towWps[wIdx].z;
              }
              sim.towWaypoints = towWps;
              sim.towWaypointIdx = 0;
              sim.towRouteSpeedMps = Math.max(22, Math.min(48, routeLen / 8.5));
              sim.towPhase = 'towing';
              sim.towTimer = 0;
              setTowCutsceneUi({ phase: 'towing', chainName: sim.towDestChainName });
              showPopup(
                `БУКСИРОВКА НА АЗС · ${sim.towDestChainName}`,
                'cyan',
                'Техника закреплена на платформе'
              );
            }
            ttRig.rootGroup.position.set(sim.towTruckX, sim.towTruckY, sim.towTruckZ);
            ttRig.rootGroup.rotation.set(0, sim.towTruckYaw, 0);
            ttRig.updateMotion(0, sim.towDeckTilt, 0, dt);
          } else if (sim.towPhase === 'towing') {
            const wp = sim.towWaypoints[sim.towWaypointIdx];
            if (wp) {
              const dxW = wp.x - sim.towTruckX;
              const dzW = wp.z - sim.towTruckZ;
              const dW = Math.hypot(dxW, dzW);
              const isFinalWp = sim.towWaypointIdx >= sim.towWaypoints.length - 1;
              const cruise = sim.towRouteSpeedMps;
              const spd = isFinalWp ? Math.max(7.0, Math.min(cruise, dW * 1.45)) : cruise;
              if (dW < (isFinalWp ? 0.65 : 4.2)) {
                if (!isFinalWp) {
                  sim.towWaypointIdx += 1;
                } else {
                  sim.towTruckX = wp.x;
                  sim.towTruckZ = wp.z;
                  sim.towTruckYaw = sim.towDestYaw;
                  sim.towPhase = 'unloading';
                  sim.towTimer = 0;
                  setTowCutsceneUi({ phase: 'unloading', chainName: sim.towDestChainName });
                  audio.playUiClick();
                }
              } else {
                const targetYaw = Math.atan2(-dxW, -dzW);
                const yDiff = Math.atan2(
                  Math.sin(targetYaw - sim.towTruckYaw),
                  Math.cos(targetYaw - sim.towTruckYaw)
                );
                ttSteer = Math.max(-0.36, Math.min(0.36, yDiff * 1.5));
                sim.towTruckYaw += yDiff * Math.min(1, dt * 6.5);
                const step = Math.min(dW, spd * dt);
                sim.towTruckX += (dxW / dW) * step;
                sim.towTruckZ += (dzW / dW) * step;
                const colRes = resolveCityVenueCollisions(sim.towTruckX, sim.towTruckZ, 1.12);
                if (colRes.hit) {
                  sim.towTruckX = colRes.resolvedX;
                  sim.towTruckZ = colRes.resolvedZ;
                }
                ttWheelSpeed = spd;
              }
            }
            const tSurf = queryCitySurface(sim.towTruckX, sim.towTruckZ, sim.towTruckYaw);
            sim.towTruckY = THREE.MathUtils.damp(sim.towTruckY, tSurf.groundY, 18, dt);
            sim.worldX = sim.towTruckX;
            sim.worldZ = sim.towTruckZ;
            sim.headingYaw = sim.towTruckYaw;
            sim.groundY = sim.towTruckY;
            ttRig.rootGroup.position.set(sim.towTruckX, sim.towTruckY, sim.towTruckZ);
            ttRig.rootGroup.rotation.set(0, sim.towTruckYaw, 0);
            ttRig.updateMotion(ttWheelSpeed, 0, ttSteer, dt);
          } else if (sim.towPhase === 'unloading') {
            const yawDiff = Math.atan2(
              Math.sin(sim.towDestYaw - sim.towTruckYaw),
              Math.cos(sim.towDestYaw - sim.towTruckYaw)
            );
            sim.towTruckYaw += yawDiff * Math.min(1, dt * 8);
            const tSurf = queryCitySurface(sim.towTruckX, sim.towTruckZ, sim.towTruckYaw);
            sim.towTruckY = tSurf.groundY;
            const dSurf = queryCitySurface(sim.towDestX, sim.towDestZ, sim.towDestYaw);

            const t = sim.towTimer;
            if (t < 0.55) {
              const u = t / 0.55;
              sim.towDeckTilt = 0.34 * u * u * (3 - 2 * u);
              sim.towWinchProgress = 1;
            } else if (t < 1.8) {
              const u = (t - 0.55) / 1.25;
              sim.towDeckTilt = 0.34;
              sim.towWinchProgress = 1 - u * u * (3 - 2 * u);
            } else if (t < 2.35) {
              const u = (t - 1.8) / 0.55;
              sim.towDeckTilt = 0.34 * (1 - u * u * (3 - 2 * u));
              sim.towWinchProgress = 0;
            } else {
              // Complete unloading right under the АЗС pump bay
              sim.towDeckTilt = 0;
              sim.towWinchProgress = 0;
              ttRig.setBeacons(false, elapsed);
              ttRig.rootGroup.visible = false;

              if (sim.towWasOnFoot && sim.parkedVehicle) {
                sim.parkedVehicle.worldX = sim.towDestX;
                sim.parkedVehicle.worldZ = sim.towDestZ;
                sim.parkedVehicle.headingYaw = sim.towDestYaw;
                sim.parkedVehicle.groundY = dSurf.groundY;
                const dRightX = Math.cos(sim.towDestYaw);
                const dRightZ = -Math.sin(sim.towDestYaw);
                sim.worldX = sim.towDestX - dRightX * 1.15;
                sim.worldZ = sim.towDestZ - dRightZ * 1.15;
              } else {
                sim.worldX = sim.towDestX;
                sim.worldZ = sim.towDestZ;
              }
              sim.headingYaw = sim.towDestYaw;
              sim.groundY = dSurf.groundY;
              sim.speed = 0;
              sim.onFootSpeedMps = 0;
              sim.parkedLatch = true;
              sim.lateralVel = 0;
              sim.leanAngle = 0;
              sim.leanVel = 0;
              sim.wheelieAngle = 0;

              const towCarId = stateRefs.current.activeOwnedCarId;
              const maxL =
                sim.towVehicleKind === 'marshrutka'
                  ? MARSHRUTKA_FUEL_MAX_LITERS
                  : sim.towVehicleKind === 'taxi'
                    ? TAXI_FUEL_MAX_LITERS
                    : sim.towVehicleKind === 'car'
                      ? 56
                      : sim.towVehicleKind === 'quad'
                        ? 20
                        : sim.towVehicleKind === 'moped'
                          ? 12
                          : BIKE_FUEL_MAX_LITERS;
              const nextL = Math.min(maxL, TOW_TRUCK_RESERVE_LITERS);
              if (sim.towVehicleKind === 'marshrutka') sim.marshrutkaFuelLiters = nextL;
              else if (sim.towVehicleKind === 'taxi') sim.taxiFuelLiters = nextL;
              else if (sim.towVehicleKind === 'car' && towCarId) sim.ownedCarFuelMap[towCarId] = nextL;
              else if (sim.towVehicleKind === 'quad') sim.quadFuelLiters = nextL;
              else if (sim.towVehicleKind === 'moped') sim.mopedFuelLiters = nextL;
              else sim.bikeFuelLiters = nextL;
              sim.isFuelEmpty = false;
              sim.lowFuelWarnedVehicle = '';
              setFuelLitersUi(nextL);
              setIsFuelEmptyUi(false);

              if (sim.towVehicleKind === 'marshrutka' && stateRefs.current.careerState.activeTransitShift) {
                const s = stateRefs.current.careerState.activeTransitShift;
                stateRefs.current.careerState = {
                  ...stateRefs.current.careerState,
                  activeTransitShift: {
                    ...s,
                    shiftFuelCostUsd:
                      Math.round(((s.shiftFuelCostUsd ?? 0) + sim.towCostPaid) * 100) / 100,
                  },
                };
              } else if (sim.towVehicleKind === 'taxi' && stateRefs.current.careerState.activeTaxiOrder) {
                const tx = stateRefs.current.careerState.activeTaxiOrder;
                stateRefs.current.careerState = {
                  ...stateRefs.current.careerState,
                  activeTaxiOrder: {
                    ...tx,
                    shiftFuelCostUsd:
                      Math.round(((tx.shiftFuelCostUsd ?? 0) + sim.towCostPaid) * 100) / 100,
                  },
                };
              }
              const savedEnd = saveManager.update(
                (d) => {
                  d.bikeFuelLiters = Number(sim.bikeFuelLiters.toFixed(2));
                  d.marshrutkaFuelLiters = Number(sim.marshrutkaFuelLiters.toFixed(2));
                  d.taxiFuelLiters = Number(sim.taxiFuelLiters.toFixed(2));
                  d.careerState = stateRefs.current.careerState;
                },
                true,
                'roadside_assistance'
              );
              setTuningCredits(savedEnd.tuningCredits);

              sim.towPhase = 'idle';
              setTowCutsceneUi(null);
              audio.playMarketPitStop();
              showPopup(
                sim.towIsEmergency
                  ? `БУКСИРОВКА НА АЗС · ${sim.towDestChainName}`
                  : `ДОСТАВЛЕНО НА АЗС · ${sim.towDestChainName}`,
                'cyan',
                sim.towIsEmergency
                  ? `Резерв +${TOW_TRUCK_RESERVE_LITERS} л · Нажмите [E] у колонки`
                  : `+${TOW_TRUCK_RESERVE_LITERS} л · Нажмите [E] у колонки для заправки`
              );
            }
            ttRig.rootGroup.position.set(sim.towTruckX, sim.towTruckY, sim.towTruckZ);
            ttRig.rootGroup.rotation.set(0, sim.towTruckYaw, 0);
            ttRig.updateMotion(0, sim.towDeckTilt, 0, dt);
          }
          }
        }

        const raceCountdownLock = sim.activeRaceState?.phase === 'countdown';
        const cutLocked = sim.pizzaParkLock || sim.towPhase !== 'idle' || raceCountdownLock;
        const isOnFootMode = stateRefs.current.playerVehicleMode === 'on_foot';
        if (cutLocked) {
          if (raceCountdownLock && sim.activeRaceState) {
            sim.worldX = sim.activeRaceState.gridSpawnPlayerX;
            sim.worldZ = sim.activeRaceState.gridSpawnPlayerZ;
            sim.headingYaw = sim.activeRaceState.gridSpawnPlayerYaw;
            sim.groundY = sim.activeRaceState.gridSpawnPlayerY;
            sim.speed = 0;
          } else if (sim.pizzaParkLock) {
            sim.pizzaParkLockTimer -= dt;
            sim.worldX = THREE.MathUtils.damp(sim.worldX, sim.pizzaParkTargetX, 6.2, dt);
            sim.worldZ = THREE.MathUtils.damp(sim.worldZ, sim.pizzaParkTargetZ, 6.2, dt);
            const yawDiff = Math.atan2(
              Math.sin(sim.pizzaParkTargetYaw - sim.headingYaw),
              Math.cos(sim.pizzaParkTargetYaw - sim.headingYaw)
            );
            sim.headingYaw += yawDiff * Math.min(1, dt * 6.2);
            if (sim.pizzaParkLockTimer <= 0) {
              sim.pizzaParkLock = false;
              sim.pizzaParkLockTimer = 0;
              envRig.urbanLife.cancelPizzaScene(true);
            }
          }
          sim.speed = raceCountdownLock ? 0 : THREE.MathUtils.damp(sim.speed, 0, 10, dt);
          sim.onFootSpeedMps = 0;
          sim.onFootSprinting = false;
          sim.isBoosting = false;
          sim.revLimiterActive = false;
          sim.throttlePos = THREE.MathUtils.damp(sim.throttlePos, 0, 12, dt);
          sim.brakePos = THREE.MathUtils.damp(sim.brakePos, 0.25, 12, dt);
          sim.wheelieAngle = THREE.MathUtils.damp(sim.wheelieAngle, 0, 12, dt);
          sim.leanAngle = THREE.MathUtils.damp(sim.leanAngle, 0, 10, dt);
          sim.leanVel = 0;
          sim.lateralVel = 0;
        } else if (isOnFootMode) {
          const activeSeatRig =
            stateRefs.current.interiorKind === 'dacha'
              ? sim.playerDachaRig
              : sim.playerApartmentRig;
          if (inInterior && stateRefs.current.seatedFurnitureId && activeSeatRig) {
            const pose = activeSeatRig.getSeatPose(stateRefs.current.seatedFurnitureId);
            if (pose) {
              sim.worldX = pose.seatX;
              sim.worldZ = pose.seatZ;
              sim.headingYaw = pose.seatYaw;
              sim.groundY = pose.seatY;
            }
            sim.onFootSpeedMps = 0;
            sim.onFootTurnRateRad = 0;
            sim.onFootSprinting = false;
            sim.onFootJumpY = 0;
            sim.onFootJumpVelY = 0;
            sim.onFootGrounded = true;
            sim.onFootCrouch01 = 0;
            sim.onFootLandingImpact = 0;
            sim.touchJumpPending = false;
            sim.speed = 0;
            sim.nitro = Math.min(100, sim.nitro + eff.nitroRegenRate * 0.6 * dt);
          } else {
          // ====================================================================
          // ON-FOOT 360° FREE-CAMERA OMNI MOVEMENT, SMOOTH SPRINT, JUMP & CROUCH
          // ====================================================================
          sim.isFuelEmpty = false;
          sim.isBoosting = false;
          sim.revLimiterActive = false;
          sim.throttlePos = 0;
          sim.brakePos = 0;
          sim.clutchPos = 0;
          sim.forkDive = 0;
          sim.wheelieAngle = 0;
          sim.leanAngle = 0;
          sim.leanVel = 0;
          sim.lateralVel = 0;
          sim.pitchAngle = 0;
          sim.nitro = Math.min(100, sim.nitro + eff.nitroRegenRate * 0.6 * dt);

          const wantCrouch = Boolean(k['crouch'] || sim.touchCrouch);
          sim.onFootCrouch01 = THREE.MathUtils.damp(sim.onFootCrouch01, wantCrouch ? 1 : 0, 14, dt);

          const jumpImpulse = inInterior ? 5.3 : 6.95;
          if (sim.touchJumpPending) {
            sim.touchJumpPending = false;
            if (sim.onFootGrounded) {
              sim.onFootJumpVelY = jumpImpulse;
              sim.onFootGrounded = false;
              audio.playJump();
            }
          }
          if (!sim.onFootGrounded || sim.onFootJumpY > 0 || sim.onFootJumpVelY > 0) {
            sim.onFootJumpVelY -= 15.4 * dt;
            sim.onFootJumpY += sim.onFootJumpVelY * dt;
            if (sim.onFootJumpY <= 0) {
              const impactVel = Math.abs(sim.onFootJumpVelY);
              sim.onFootJumpY = 0;
              sim.onFootJumpVelY = 0;
              sim.onFootGrounded = true;
              if (impactVel > 1.8) {
                sim.onFootLandingImpact = Math.min(1, impactVel / 7.4);
                audio.playLand(sim.onFootLandingImpact);
              }
            }
          } else {
            sim.onFootLandingImpact = THREE.MathUtils.damp(sim.onFootLandingImpact, 0, 14, dt);
          }

          const kbFwd = (k['gas'] || sim.touchGas ? 1 : 0) - (k['brake'] || sim.touchBrake ? 1 : 0);
          const kbRight = (right ? 1 : 0) - (left ? 1 : 0);
          let inFwd = kbFwd;
          let inRight = kbRight;
          if (joyOn && kbFwd === 0 && kbRight === 0) {
            inFwd = sim.touchJoyY;
            inRight = sim.touchJoyX;
          }
          const inLen = Math.hypot(inFwd, inRight);
          const analogMag = joyOn && kbFwd === 0 && kbRight === 0 ? Math.min(1, inLen) : 1;
          const normFwd = inLen > 0.01 ? inFwd / inLen : 0;
          const normRight = inLen > 0.01 ? inRight / inLen : 0;

          const camFwdX = -Math.sin(sim.camOrbitYaw);
          const camFwdZ = -Math.cos(sim.camOrbitYaw);
          const camRightX = Math.cos(sim.camOrbitYaw);
          const camRightZ = -Math.sin(sim.camOrbitYaw);

          const wishX = camFwdX * normFwd + camRightX * normRight;
          const wishZ = camFwdZ * normFwd + camRightZ * normRight;
          const hasMoveInput = inLen > 0.05;

          const is1stPersonInput = stateRefs.current.cameraMode !== CameraMode.Chase;
          const wantSprint = Boolean(
            (wantBoost || (joyOn && sim.touchJoySprint)) &&
              hasMoveInput &&
              !wantCrouch &&
              (!is1stPersonInput || normFwd > -0.25)
          );
          const walkMps = wantCrouch ? 1.02 : inInterior ? 1.52 : 1.72;
          const sprintMps = inInterior ? 3.45 : 5.65;
          const targetSpdMps = hasMoveInput
            ? wantSprint
              ? sprintMps
              : walkMps * (0.45 + 0.55 * analogMag)
            : 0;
          const velDamp = hasMoveInput ? (wantSprint ? 7.4 : 9.4) : 12.2;

          sim.onFootVelX = THREE.MathUtils.damp(sim.onFootVelX, wishX * targetSpdMps, velDamp, dt);
          sim.onFootVelZ = THREE.MathUtils.damp(sim.onFootVelZ, wishZ * targetSpdMps, velDamp, dt);
          if (!hasMoveInput && Math.hypot(sim.onFootVelX, sim.onFootVelZ) < 0.03) {
            sim.onFootVelX = 0;
            sim.onFootVelZ = 0;
          }

          let footTurnRate = 0;
          if (is1stPersonInput) {
            const diff = Math.atan2(
              Math.sin(sim.camOrbitYaw - sim.headingYaw),
              Math.cos(sim.camOrbitYaw - sim.headingYaw)
            );
            footTurnRate = Math.max(-14, Math.min(14, diff * 18));
            sim.headingYaw = Math.atan2(
              Math.sin(sim.headingYaw + diff * Math.min(1, 20 * dt)),
              Math.cos(sim.headingYaw + diff * Math.min(1, 20 * dt))
            );
          } else if (hasMoveInput) {
            const targetHeading = Math.atan2(-wishX, -wishZ);
            const diff = Math.atan2(
              Math.sin(targetHeading - sim.headingYaw),
              Math.cos(targetHeading - sim.headingYaw)
            );
            const turnAlpha = 1 - Math.exp(-10.5 * dt);
            const step = diff * turnAlpha;
            footTurnRate = dt > 0.0001 ? Math.max(-10, Math.min(10, step / dt)) : 0;
            sim.headingYaw = Math.atan2(
              Math.sin(sim.headingYaw + step),
              Math.cos(sim.headingYaw + step)
            );
          }

          const charFwdX = -Math.sin(sim.headingYaw);
          const charFwdZ = -Math.cos(sim.headingYaw);
          const charRightX = Math.cos(sim.headingYaw);
          const charRightZ = -Math.sin(sim.headingYaw);
          sim.onFootFwdMps = sim.onFootVelX * charFwdX + sim.onFootVelZ * charFwdZ;
          sim.onFootLatMps = sim.onFootVelX * charRightX + sim.onFootVelZ * charRightZ;
          sim.onFootSpeedMps = Math.hypot(sim.onFootVelX, sim.onFootVelZ);
          sim.onFootSprinting = wantSprint && sim.onFootSpeedMps > 2.2;
          sim.onFootTurnRateRad = footTurnRate;
          sim.steerFiltered = THREE.MathUtils.damp(sim.steerFiltered, normRight, 12, dt);
          sim.speed = sim.onFootSpeedMps * 3.6;
          }
        } else {
          // 1. REAL FUEL CONSUMPTION, EMPTY-TANK ENGINE STALL + 4 CRUISE MODES + MANUAL GEARBOX
          const rawVehMode = stateRefs.current.playerVehicleMode;
          const activeOwnedCar =
            rawVehMode === 'car'
              ? stateRefs.current.autoBusiness.ownedCars.find(
                  (c) => c.id === stateRefs.current.activeOwnedCarId
                ) ?? null
              : null;
          const isZeroFuelMobility = rawVehMode === 'escooter' || rawVehMode === 'skateboard';
          const isPersonalMob =
            rawVehMode === 'moped' ||
            rawVehMode === 'quad' ||
            rawVehMode === 'escooter' ||
            rawVehMode === 'skateboard';

          if (isZeroFuelMobility) {
            sim.isFuelEmpty = false;
          } else {
            const burnCalcMode: 'bike' | 'marshrutka' | 'taxi' =
              rawVehMode === 'marshrutka'
                ? 'marshrutka'
                : rawVehMode === 'taxi' || rawVehMode === 'car'
                  ? 'taxi'
                  : 'bike';
            const maxFuelForVeh =
              rawVehMode === 'marshrutka'
                ? MARSHRUTKA_FUEL_MAX_LITERS
                : rawVehMode === 'taxi'
                  ? TAXI_FUEL_MAX_LITERS
                  : rawVehMode === 'car'
                    ? 56
                    : rawVehMode === 'quad'
                      ? 20
                      : rawVehMode === 'moped'
                        ? 12
                        : BIKE_FUEL_MAX_LITERS;
            const lowFuelThreshold =
              rawVehMode === 'marshrutka'
                ? MARSHRUTKA_LOW_FUEL_THRESHOLD_LITERS
                : rawVehMode === 'taxi'
                  ? TAXI_LOW_FUEL_THRESHOLD_LITERS
                  : rawVehMode === 'car'
                    ? 7
                    : rawVehMode === 'quad'
                      ? 3.5
                      : rawVehMode === 'moped'
                        ? 2
                        : BIKE_LOW_FUEL_THRESHOLD_LITERS;
            const activeCarIdNow = activeOwnedCar?.id ?? stateRefs.current.activeOwnedCarId;
            const fuelBefore =
              rawVehMode === 'marshrutka'
                ? sim.marshrutkaFuelLiters
                : rawVehMode === 'taxi'
                  ? sim.taxiFuelLiters
                  : rawVehMode === 'car'
                    ? (activeCarIdNow ? (sim.ownedCarFuelMap[activeCarIdNow] ?? 48) : 48)
                    : rawVehMode === 'quad'
                      ? sim.quadFuelLiters
                      : rawVehMode === 'moped'
                        ? sim.mopedFuelLiters
                        : sim.bikeFuelLiters;
            const isMovingOrThrottle =
              gas || wantBoost || Math.abs(sim.speed) > 1.5 || (!sim.parkedLatch && !brake);
            const fuelScale = rawVehMode === 'moped' ? 0.42 : rawVehMode === 'quad' ? 0.78 : 1.0;
            const burnedLiters =
              fuelBefore > 0.01 && isMovingOrThrottle
                ? computeFrameFuelBurnLiters({
                    vehicleMode: burnCalcMode,
                    speedKmh: sim.speed,
                    throttle: gas || (!sim.parkedLatch && !brake && sim.speed > 5),
                    isBoosting: sim.isBoosting,
                    dt,
                  }) * fuelScale
                : 0;
            const fuelAfter = Math.max(0, fuelBefore - burnedLiters);
            if (rawVehMode === 'marshrutka') {
              sim.marshrutkaFuelLiters = fuelAfter;
              if (burnedLiters > 0 && stateRefs.current.careerState.activeTransitShift) {
                const curS = stateRefs.current.careerState.activeTransitShift;
                stateRefs.current.careerState = {
                  ...stateRefs.current.careerState,
                  activeTransitShift: {
                    ...curS,
                    shiftFuelBurnedLiters: (curS.shiftFuelBurnedLiters ?? 0) + burnedLiters,
                  },
                };
              }
            } else if (rawVehMode === 'taxi') {
              sim.taxiFuelLiters = fuelAfter;
              if (burnedLiters > 0 && stateRefs.current.careerState.activeTaxiOrder) {
                taxiFuelBurnedDelta = burnedLiters;
                taxiFuelCostDelta = burnedLiters * 1.45;
              }
            } else if (rawVehMode === 'car' && activeCarIdNow) {
              sim.ownedCarFuelMap[activeCarIdNow] = fuelAfter;
            } else if (rawVehMode === 'quad') {
              sim.quadFuelLiters = fuelAfter;
            } else if (rawVehMode === 'moped') {
              sim.mopedFuelLiters = fuelAfter;
            } else {
              sim.bikeFuelLiters = fuelAfter;
            }
            const wasEmptyFuel = sim.isFuelEmpty;
            sim.isFuelEmpty = fuelAfter <= 0.01;
            const warnKey =
              rawVehMode === 'car' && activeCarIdNow ? `car:${activeCarIdNow}` : String(rawVehMode);
            if (
              !sim.isFuelEmpty &&
              fuelAfter <= lowFuelThreshold &&
              sim.lowFuelWarnedVehicle !== warnKey
            ) {
              sim.lowFuelWarnedVehicle = warnKey;
              showPopup(
                'НИЗКИЙ УРОВЕНЬ ТОПЛИВА',
                'amber',
                `Осталось ${fuelAfter.toFixed(1)} / ${maxFuelForVeh} л · Заезжайте на АЗС`
              );
            }
            if (sim.isFuelEmpty && !wasEmptyFuel) {
              sim.isBoosting = false;
              sim.revLimiterActive = false;
              audio.playCrash();
              showPopup(
                'БАК ПУСТ! ДВИГАТЕЛЬ ЗАГЛОХ',
                'danger',
                `Вызовите канистру ($${CANISTER_DELIVERY_COST_USD}) или эвакуатор на АЗС ($${TOW_TRUCK_COST_USD})`
              );
            }
          }

          const effGas = !sim.isFuelEmpty && gas;
          const effWantBoost = !sim.isFuelEmpty && wantBoost;

          const activeMode = stateRefs.current.rideMode;
          const slowForecourt =
            preVenue.inForecourt && preVenue.kind !== 'car_wash' && preVenue.kind !== 'restaurant_drive_thru';
          const nitroModeActive =
            !sim.isFuelEmpty && activeMode === 4 && !brake && !sim.parkedLatch && !slowForecourt;

          if (nitroModeActive) {
            sim.isBoosting = true;
            sim.nitro = Math.min(100, sim.nitro + 18 * dt);
          } else if (effWantBoost && sim.nitro > 1.5 && !brake) {
            sim.isBoosting = true;
            sim.parkedLatch = false;
            sim.nitro = Math.max(0, sim.nitro - 25 * dt);
          } else {
            sim.isBoosting = false;
            sim.nitro = Math.min(100, sim.nitro + eff.nitroRegenRate * dt);
          }

          const baseCruiseTarget =
            activeMode === 1
              ? 50
              : activeMode === 2
                ? 100
                : activeMode === 3
                  ? 175
                  : effMaxBoostSpeed;
          const baseManualCap =
            activeMode === 1
              ? 75
              : activeMode === 2
                ? 135
                : activeMode === 3
                  ? effMaxBaseSpeed
                  : effMaxBoostSpeed;
          const baseModeBoostCap =
            activeMode === 1
              ? 88
              : activeMode === 2
                ? 155
                : activeMode === 3
                  ? Math.min(effMaxBoostSpeed, effMaxBaseSpeed + 28)
                  : effMaxBoostSpeed;

          // Manual 6-Speed Gearbox ceiling & low-RPM lugging torque curve
          const gIdx = Math.max(1, Math.min(6, sim.manualGear)) - 1;
          const gearScale = effMaxBoostSpeed / Math.max(1, spec.maxBoostSpeed);
          const gearSpeedCap =
            gIdx === 5
              ? effMaxBoostSpeed
              : Math.min(effMaxBoostSpeed, Math.round(GEAR_MAX_SPEEDS[gIdx] * gearScale));
          const rawCruiseTarget = isManualBox
            ? Math.min(baseCruiseTarget, gearSpeedCap)
            : baseCruiseTarget;
          // Gently ease idle auto-cruise inside supermarket / СТО / АЗС forecourts so tight parking feels natural ([W] still accelerates fully!)
          const cruiseTarget = slowForecourt ? Math.min(rawCruiseTarget, 26) : rawCruiseTarget;
          const manualCap = isManualBox ? Math.min(baseManualCap, gearSpeedCap) : baseManualCap;
          const modeBoostCap = isManualBox
            ? Math.min(baseModeBoostCap, gearSpeedCap)
            : baseModeBoostCap;

          const gearOptimalFloor = gIdx === 0 ? 0 : GEAR_MAX_SPEEDS[gIdx - 1] * 0.62;
          const lugTorqueMod =
            isManualBox && sim.speed >= 0 && sim.speed < gearOptimalFloor
              ? Math.max(0.4, sim.speed / Math.max(1, gearOptimalFloor))
              : 1.0;

          // Smooth continuous progressive braking on [S] / [ArrowDown] (zero sudden threshold step + gentle apex feathering)
          const baseBrakeDecel = isWetRoad
            ? Math.max(eff.brakeDecelDry * 0.88, eff.brakeDecelWet)
            : eff.brakeDecelDry;
          const isSteeringNow = left || right || sim.touchSteerActive || sim.touchJoyActive;
          const brakeSpdNorm = THREE.MathUtils.clamp((sim.speed - 18) / 145, 0, 1);
          const smoothBrakeShape = brakeSpdNorm * brakeSpdNorm * (3 - 2 * brakeSpdNorm);
          let smoothBrakeDecel =
            baseBrakeDecel * THREE.MathUtils.lerp(0.95, 2.55, smoothBrakeShape) +
            Math.max(0, sim.speed - 70) * 1.15;
          if (isSteeringNow && sim.speed > 0 && sim.speed < 52) {
            const apexEase = THREE.MathUtils.clamp(sim.speed / 52, 0.28, 1.0);
            smoothBrakeDecel *= apexEase * apexEase;
          }

          if (brake) {
            sim.revLimiterActive = false;
            sim.isBoosting = false;
            sim.lateralVel = THREE.MathUtils.damp(sim.lateralVel, 0, 32, dt);
            if (Math.abs(sim.lateralVel) < 0.08) sim.lateralVel = 0;
            if (sim.speed > 0.35) {
              sim.speed = Math.max(0, sim.speed - smoothBrakeDecel * dt);
              sim.reverseHoldTimer = 0;
              if (sim.speed === 0) {
                sim.parkedLatch = true;
              }
            } else {
              sim.parkedLatch = true;
              sim.reverseHoldTimer += dt;
              if (sim.reverseHoldTimer > 0.24) {
                sim.speed = Math.max(-24, sim.speed - 42 * dt);
              } else {
                sim.speed = 0;
              }
            }
          } else if (sim.isFuelEmpty) {
            sim.revLimiterActive = false;
            sim.isBoosting = false;
            sim.reverseHoldTimer = 0;
            if (sim.speed > 0.35) {
              sim.speed = Math.max(0, sim.speed - 22 * dt);
            } else if (sim.speed < -0.35) {
              sim.speed = Math.min(0, sim.speed + 26 * dt);
            } else {
              sim.speed = 0;
              sim.parkedLatch = true;
            }
          } else if (sim.isBoosting) {
            sim.parkedLatch = false;
            sim.reverseHoldTimer = 0;
            if (sim.speed <= modeBoostCap) {
              sim.speed = Math.min(
                modeBoostCap,
                sim.speed + eff.accelRate * 1.55 * lugTorqueMod * dt
              );
            } else {
              sim.speed = Math.max(modeBoostCap, sim.speed - 165 * dt);
            }
          } else if (effGas) {
            sim.parkedLatch = false;
            sim.reverseHoldTimer = 0;
            if (sim.speed < 0) {
              sim.speed = Math.min(0, sim.speed + 145 * dt);
            } else if (sim.speed <= manualCap) {
              const lowSpeedMod = sim.speed < 65 ? 0.78 : 1.0;
              sim.speed = Math.min(
                manualCap,
                sim.speed + eff.accelRate * lowSpeedMod * lugTorqueMod * dt
              );
            } else {
              sim.speed = Math.max(manualCap, sim.speed - 155 * dt);
            }
          } else {
            sim.reverseHoldTimer = 0;
            if (sim.parkedLatch) {
              if (sim.speed < 0) {
                sim.speed = Math.min(0, sim.speed + 60 * dt);
              } else {
                sim.speed = 0;
              }
            } else if (sim.speed < cruiseTarget) {
              const cruiseAccel = (activeMode === 1 ? 38 : 56) * lugTorqueMod;
              sim.speed = Math.min(cruiseTarget, sim.speed + cruiseAccel * dt);
            } else if (sim.speed > cruiseTarget) {
              const downshiftDecel = sim.speed > cruiseTarget + 22 ? 160 : 58;
              sim.speed = Math.max(cruiseTarget, sim.speed - downshiftDecel * dt);
            }
          }

          // Sync Auto gear or trigger authentic Rev Limiter ("Отсечка") in Manual MT!
          if (!isManualBox) {
            sim.revLimiterActive = false;
            let autoG = 1;
            const absSpd = Math.abs(sim.speed);
            for (let g = 1; g <= 6; g++) {
              if (absSpd > GEAR_MAX_SPEEDS[g - 1] - 4) autoG = Math.min(6, g + 1);
            }
            sim.manualGear = autoG;
          } else if (!sim.isFuelEmpty) {
            const demandingMoreSpeed =
              (effGas && baseManualCap > gearSpeedCap) ||
              (sim.isBoosting && baseModeBoostCap > gearSpeedCap) ||
              (!sim.parkedLatch && !brake && baseCruiseTarget > gearSpeedCap);
            if (demandingMoreSpeed && sim.manualGear < 6 && sim.speed >= gearSpeedCap - 1.5) {
              sim.revLimiterActive = true;
              sim.speed = gearSpeedCap - 0.6 + Math.sin(elapsed * 58) * 0.75;
            } else {
              sim.revLimiterActive = false;
            }
          }

          // Exhaust Backfire Pops & Twin Blue-Amber Flames on high-RPM throttle release
          const highRpmGasNow = (effGas || sim.isBoosting) && sim.speed > 76;
          if (sim.wasHighRpmGas && !effGas && !sim.isBoosting && sim.speed > 70) {
            sim.backfireTimer = 0.36;
            audio.playBackfirePop(brake ? 1.0 : 0.75);
          }
          sim.wasHighRpmGas = highRpmGasNow;
          sim.backfireTimer = Math.max(0, sim.backfireTimer - dt);

          // Articulated Rider Hand Controls, Telescopic Fork Dive & Rear-Wheel Wheelie [X]
          const targetThrottle = brake || sim.isFuelEmpty
            ? 0
            : effGas || sim.isBoosting
              ? 1.0
              : !sim.parkedLatch && sim.speed > 8
                ? 0.42
                : 0;
          sim.throttlePos = THREE.MathUtils.damp(sim.throttlePos, targetThrottle, 14, dt);
          sim.brakePos = THREE.MathUtils.damp(sim.brakePos, brake ? 1.0 : 0, 16, dt);
          sim.clutchTimer = Math.max(0, sim.clutchTimer - dt);
          sim.clutchPos = THREE.MathUtils.damp(
            sim.clutchPos,
            sim.clutchTimer > 0 ? 1.0 : 0,
            18,
            dt
          );

          const canWheelie =
            wantWheelieKey && !brake && sim.speed > 28 && !sim.parkedLatch && sim.crashCooldown <= 0;
          const targetWheelie = canWheelie
            ? Math.min(0.27, 0.14 + (sim.speed / 260) * 0.12)
            : 0;
          sim.wheelieAngle = THREE.MathUtils.damp(
            sim.wheelieAngle,
            targetWheelie,
            canWheelie ? 7.5 : 9.5,
            dt
          );
          // Subtle front suspension compression dip when touching down from a Wheelie
          if (sim.wasWheelie && sim.wheelieAngle < 0.03) {
            sim.forkDive = Math.max(sim.forkDive, 0.68);
          }
          sim.wasWheelie = sim.wheelieAngle > 0.08;

          const targetForkDive =
            brake && sim.speed > 5 && sim.wheelieAngle < 0.03
              ? Math.min(1, 0.36 + sim.speed / 205)
              : 0;
          sim.forkDive = THREE.MathUtils.damp(sim.forkDive, targetForkDive, 9.5, dt);

          if (sim.speed > sim.maxSpeedAchieved) sim.maxSpeedAchieved = sim.speed;

          // 2. DIRECT ZERO-DRIFT CORNERING & 2X TIGHTER TRAIL-BRAKING TURN RADIUS
          let rawSteer = 0;
          if (left) rawSteer -= 1;
          if (right) rawSteer += 1;
          if (sim.touchJoyActive && !left && !right) {
            rawSteer = Math.max(-1, Math.min(1, sim.touchJoyX));
          } else if (sim.touchSteerActive) {
            rawSteer = Math.max(-1, Math.min(1, sim.touchSteerRatio));
          }

          const absSpeed = Math.abs(sim.speed);
          const steerSpeedNorm = Math.min(1, absSpeed / 190);
          const isReleasingSteer = Math.abs(rawSteer) < 0.05;
          const steerDampRate = isReleasingSteer
            ? 26.0
            : brake
              ? THREE.MathUtils.lerp(21.0, 17.0, steerSpeedNorm)
              : THREE.MathUtils.lerp(18.5, 14.5, steerSpeedNorm);
          sim.steerFiltered = THREE.MathUtils.damp(sim.steerFiltered, rawSteer, steerDampRate, dt);
          if (isReleasingSteer && Math.abs(sim.steerFiltered) < 0.015) {
            sim.steerFiltered = 0;
          }

          const stopSteerAuth = Math.min(1, absSpeed / 2.2);
          const leanSpeedScale = Math.min(1.0, (0.14 + absSpeed / 64) * stopSteerAuth);
          const maxLeanRad = 0.26 * leanSpeedScale;
          const targetLean = -sim.steerFiltered * maxLeanRad;
          const stiffness = 46;
          const damping = isReleasingSteer ? 20.5 : 16.5;
          const leanAccel = (targetLean - sim.leanAngle) * stiffness - sim.leanVel * damping;
          sim.leanVel += leanAccel * dt;
          sim.leanAngle = Math.max(-0.34, Math.min(0.34, sim.leanAngle + sim.leanVel * dt));

          const isHeavy4Wheel =
            stateRefs.current.playerVehicleMode === 'marshrutka' ||
            stateRefs.current.playerVehicleMode === 'taxi' ||
            stateRefs.current.playerVehicleMode === 'car';

          let yawRate = 0;
          if (sim.speed < -0.35) {
            yawRate = sim.steerFiltered * (isHeavy4Wheel ? 1.65 : 2.15);
          } else {
            // 2x faster & snappier steering across ALL modes + fast 180-deg pivot when stopped or moving slowly
            const gripAuth = Math.min(1.18, 0.92 + (eff.steerResponse - 1.0) * 0.36);
            const pivotMaxYaw = isHeavy4Wheel ? 2.35 : 3.45;
            const pivotBlend = 1 - THREE.MathUtils.clamp(absSpeed / 18, 0, 1);
            const pivotS = pivotBlend * pivotBlend * (3 - 2 * pivotBlend);

            const baseCornerRate = brake
              ? isHeavy4Wheel
                ? 2.15
                : 2.95
              : isHeavy4Wheel
                ? 1.48
                : 1.92;
            const speedDenominator = brake ? 225 : 175;
            const speedAnchor = brake ? 44 : 40;
            const speedFactor = 1 / (1 + Math.max(0, absSpeed - speedAnchor) / speedDenominator);
            const wheelieSteerMod = sim.wheelieAngle > 0.06 ? 0.82 : 1.0;
            const maxCornerYaw = brake
              ? isHeavy4Wheel
                ? 2.35
                : 3.25
              : isHeavy4Wheel
                ? 1.55
                : 2.18;
            const movingYaw = Math.min(
              maxCornerYaw,
              baseCornerRate * gripAuth * speedFactor * wheelieSteerMod
            );
            yawRate = -sim.steerFiltered * THREE.MathUtils.lerp(movingYaw, pivotMaxYaw, pivotS);
          }
          sim.headingYaw += yawRate * dt;

          // Marshrutka / Taxi / Owned Car / Personal Mobility handling envelopes
          if (stateRefs.current.playerVehicleMode === 'marshrutka') {
            const marshCap = VEHICLE_CATALOG.gazelle_marshrutka.maxSpeedKmh;
            sim.speed = Math.max(-20, Math.min(marshCap, sim.speed));
            sim.wheelieAngle = 0;
            sim.leanAngle = 0;
            sim.leanVel = 0;
          } else if (stateRefs.current.playerVehicleMode === 'taxi') {
            const taxiChassisId =
              stateRefs.current.careerState.activeTaxiOrder?.chassisId ?? 'taxi_econ';
            const taxiCap = VEHICLE_CATALOG[taxiChassisId]?.maxSpeedKmh ?? 142;
            sim.speed = Math.max(-24, Math.min(taxiCap, sim.speed));
            sim.wheelieAngle = 0;
            sim.leanAngle = 0;
            sim.leanVel = 0;
          } else if (stateRefs.current.playerVehicleMode === 'car') {
            const engLvl = activeOwnedCar?.upgrades.engine ?? 0;
            const engHpFactor = 0.72 + ((activeOwnedCar?.condition.engineHealth ?? 100) / 100) * 0.28;
            const chassisTop = VEHICLE_CATALOG[activeOwnedCar?.chassisId ?? 'sedan']?.maxSpeedKmh ?? 175;
            const carCap = Math.round((chassisTop + engLvl * 18) * engHpFactor);
            sim.speed = Math.max(-26, Math.min(carCap, sim.speed));
            sim.wheelieAngle = 0;
            sim.leanAngle = 0;
            sim.leanVel = 0;
          } else if (isPersonalMob) {
            const mobId = rawVehMode as PersonalMobilityId;
            const mobSpec = PERSONAL_MOBILITY_SPECS[mobId];
            sim.speed = Math.max(-14, Math.min(mobSpec.maxSpeedKmh, sim.speed));
            sim.wheelieAngle = 0;
            if (mobSpec.leanMaxRad <= 0.01) {
              sim.leanAngle = 0;
              sim.leanVel = 0;
            } else {
              sim.leanAngle = Math.max(
                -mobSpec.leanMaxRad,
                Math.min(mobSpec.leanMaxRad, sim.leanAngle * (mobSpec.leanMaxRad / 0.34))
              );
            }
            if (isZeroFuelMobility) {
              sim.revLimiterActive = false;
              sim.backfireTimer = 0;
            }
          }

          // Maximum cornering tire grip: immediately eliminate sideways slip while turning or trail-braking
          const cornerGripBoost = Math.abs(sim.steerFiltered) > 0.05 ? (brake ? 30.0 : 20.0) : 0;
          const activeLatDamp = Math.max(
            cornerGripBoost,
            isWetRoad ? eff.lateralDampWet : eff.lateralDampDry
          );
          sim.lateralVel = THREE.MathUtils.damp(sim.lateralVel, 0, activeLatDamp, dt);
          if (Math.abs(sim.lateralVel) < 0.06) sim.lateralVel = 0;
        }

        // 3. 2D World Movement, Realistic Curb Suspension Hop, Venue OBB Collisions & Interactive City Venues!
        const vMetersPerSec = cutLocked
          ? 0
          : isOnFootMode
            ? sim.onFootSpeedMps
            : sim.speed / 3.6;
        const fwdX = -Math.sin(sim.headingYaw);
        const fwdZ = -Math.cos(sim.headingYaw);
        const rightX = Math.cos(sim.headingYaw);
        const rightZ = -Math.sin(sim.headingYaw);

        if (isOnFootMode) {
          sim.worldX += (cutLocked ? 0 : sim.onFootVelX) * dt;
          sim.worldZ += (cutLocked ? 0 : sim.onFootVelZ) * dt;
        } else {
          sim.worldX += (fwdX * vMetersPerSec + rightX * sim.lateralVel) * dt;
          sim.worldZ += (fwdZ * vMetersPerSec + rightZ * sim.lateralVel) * dt;
        }

        if (inInterior && isOnFootMode) {
          const isDacha = stateRefs.current.interiorKind === 'dacha';
          if (isDacha) {
            if (playerApartmentRig) playerApartmentRig.rootGroup.visible = false;
          } else {
            if (playerDachaRig) playerDachaRig.rootGroup.visible = false;
          }
          const aptRig = isDacha ? playerDachaRig : playerApartmentRig;
          if (!aptRig) {
            void (isDacha ? ensurePlayerDachaRig() : ensurePlayerApartmentRig());
          } else {
            aptRig.rootGroup.visible = true;
            aptRig.update(dt, elapsed, sim.groundY, sim.worldZ);
            if (stateRefs.current.seatedFurnitureId) {
              const pose = aptRig.getSeatPose(stateRefs.current.seatedFurnitureId);
              if (pose) {
                sim.worldX = pose.seatX;
                sim.worldZ = pose.seatZ;
                sim.headingYaw = pose.seatYaw;
                sim.groundY = pose.seatY;
              }
            } else {
              const floorY = aptRig.getFloorY(sim.worldX, sim.worldZ, sim.groundY);
              if (floorY > sim.groundY) {
                sim.groundY = Math.max(
                  THREE.MathUtils.damp(sim.groundY, floorY, 48, dt),
                  floorY - 0.004
                );
              } else {
                sim.groundY = THREE.MathUtils.damp(sim.groundY, floorY, 38, dt);
              }
              const colApt = aptRig.resolveCollision(sim.worldX, sim.worldZ, sim.groundY, 0.3);
              sim.worldX = colApt.x;
              sim.worldZ = colApt.z;
            }
          }
          sim.hopY = 0;
          sim.hopVelY = 0;
        } else {
          if (playerApartmentRig) playerApartmentRig.rootGroup.visible = false;
          if (playerDachaRig) playerDachaRig.rootGroup.visible = false;
          surf = queryCitySurface(sim.worldX, sim.worldZ, sim.headingYaw);
          const porchPostY = queryResidentialPorchElevation(sim.worldX, sim.worldZ);
          if (porchPostY !== null) {
            surf.groundY = Math.max(surf.groundY, porchPostY);
            surf.onSidewalk = true;
          }

          const skateSurf = querySkateParkSurface(sim.worldX, sim.worldZ, sim.speed);
          if (skateSurf.inPark) {
            surf.groundY = Math.max(surf.groundY, skateSurf.elevation);
            surf.onSidewalk = true;
            surf.isOnRamp = true;
            if (!isOnFootMode && skateSurf.launchImpulseY > 0 && sim.hopY <= 0.15) {
              sim.hopVelY = Math.max(sim.hopVelY, skateSurf.launchImpulseY);
              sim.shake = Math.max(sim.shake, 0.25);
              if (sim.curbSoundCooldown <= 0) {
                sim.curbSoundCooldown = 0.25;
                audio.playCurbBump(0.9);
              }
            }
          }

          if (!isOnFootMode) {
            // A. Shallow-angle raised-granite curb tire rub (prevents accidental drift off-road when riding parallel < 10° without steering)
            if (!sim.wasOnSidewalk && surf.onSidewalk && !surf.isOnRamp) {
              const outwardCos = -(fwdX * surf.curbNormalX + fwdZ * surf.curbNormalZ);
              if (
                sim.speed > 28 &&
                Math.abs(outwardCos) < 0.16 &&
                Math.abs(sim.steerFiltered) < 0.34
              ) {
                sim.worldX = surf.curbEdgeX + surf.curbNormalX * 0.22;
                sim.worldZ = surf.curbEdgeZ + surf.curbNormalZ * 0.22;
                sim.lateralVel = 0;
                const tx1 = -surf.curbNormalZ;
                const tz1 = surf.curbNormalX;
                const dot1 = fwdX * tx1 + fwdZ * tz1;
                const alignX = dot1 >= 0 ? tx1 : -tx1;
                const alignZ = dot1 >= 0 ? tz1 : -tz1;
                const desiredYaw = Math.atan2(-alignX, -alignZ);
                let diff = desiredYaw - sim.headingYaw;
                diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                sim.headingYaw += diff * Math.min(1, 5.2 * dt);
                envRig.emitSparks(sim.worldX, 0.14, sim.worldZ, 2, 0xffd35c);
                surf = queryCitySurface(sim.worldX, sim.worldZ, sim.headingYaw);
              }
            }

            // B. Realistic Suspension Hop & Tire-Granite Thud when climbing/dropping over a raised curb (smoothed by Enduro tires & frame upgrade!)
            if (surf.onSidewalk !== sim.wasOnSidewalk) {
              if (!surf.isOnRamp) {
                const climbingUp = surf.onSidewalk && !sim.wasOnSidewalk;
                const spd01 = Math.min(1.0, Math.max(0.28, Math.abs(sim.speed) / 85));
                const curbAtten = 1 / Math.max(0.75, eff.curbSmoothMult);
                sim.hopVelY =
                  (climbingUp ? 1.35 + spd01 * 1.45 : 0.42 + spd01 * 0.65) * curbAtten;
                sim.forkDive = Math.min(
                  1.0,
                  sim.forkDive + (climbingUp ? 0.52 : 0.36) * spd01 * curbAtten
                );
                sim.shake = Math.max(sim.shake, (climbingUp ? 0.24 : 0.15) * spd01 * curbAtten);
                if (climbingUp && sim.speed > 18) {
                  sim.speed *= 1 - 0.035 * curbAtten;
                }
                if (sim.curbSoundCooldown <= 0) {
                  sim.curbSoundCooldown = 0.2;
                  audio.playCurbBump(spd01 * curbAtten);
                }
              } else if (Math.abs(sim.speed) > 38) {
                sim.forkDive = Math.min(1.0, sim.forkDive + 0.08);
              }
              sim.wasOnSidewalk = surf.onSidewalk;
            }

            // C. 2nd-Order Vertical Suspension Spring-Damper & Sidewalk/Ramp Elevation Tracking
            sim.groundY = THREE.MathUtils.damp(sim.groundY, surf.groundY, skateSurf.inPark ? 30 : 22, dt);
            if (sim.hopY > 0.08) {
              // Ballistic air-time trajectory when airborne off ramp or funbox
              sim.hopVelY -= 15.2 * dt;
              sim.hopY += sim.hopVelY * dt;
              if (sim.hopY <= 0) {
                const landingImpactVel = sim.hopVelY;
                sim.hopY = 0;
                sim.hopVelY = 0;
                sim.forkDive = Math.min(1.0, sim.forkDive + 0.42);
                sim.shake = Math.max(sim.shake, 0.3);
                audio.playCurbBump(0.95);
                if (landingImpactVel < -6.8) {
                  applyPizzaBoxDamageRef.current(
                    Math.min(18, Math.round(Math.abs(landingImpactVel) * 1.45)),
                    'Жёсткое приземление'
                  );
                }
                if (
                  stateRefs.current.playerVehicleMode === 'skateboard' &&
                  sim.skateAirPoints > 0
                ) {
                  const mult = Math.max(1, sim.skateAirTricksCount);
                  const pts = Math.round(sim.skateAirPoints * mult);
                  sim.skateComboScore += pts;
                  sim.skateComboTimer = 3.2;
                  sim.skateTotalScore += pts;
                  sim.score += pts;
                  audio.playSkateTrickSound('land');
                  showPopup(
                    `${sim.skateAirTrickName || 'OLLIE'} · +${pts}`,
                    'cyan',
                    `Комбо: ${sim.skateComboScore.toLocaleString('ru-RU')} очков`
                  );
                  sim.skateAirPoints = 0;
                  sim.skateAirTricksCount = 0;
                  sim.skateAirTrickName = '';
                  sim.skateSpinYaw = 0;
                  sim.skateFlipRoll = 0;
                  sim.skateOlliePitch = 0;
                  sim.skateGrab01 = 0;
                }
              }
            } else {
              const hopAccel = -sim.hopY * 165 - sim.hopVelY * 17.5;
              sim.hopVelY += hopAccel * dt;
              sim.hopY = Math.max(-0.045, Math.min(2.85, sim.hopY + sim.hopVelY * dt));
            }

            // C2. Skateboard Air Spins, Grinds on Curbs/Skatepark & Combo Banking
            if (stateRefs.current.playerVehicleMode === 'skateboard') {
              const curbEdgeDist = Math.hypot(
                sim.worldX - surf.curbEdgeX,
                sim.worldZ - surf.curbEdgeZ
              );
              const canGrind =
                sim.hopY > 0.04 &&
                sim.hopY < 0.56 &&
                sim.speed > 12 &&
                (curbEdgeDist < 0.65 || skateSurf.inPark);
              if (sim.hopY > 0.1) {
                const spinDir = (left ? 1 : 0) - (right ? 1 : 0);
                if (spinDir !== 0) {
                  sim.skateSpinYaw += spinDir * 5.6 * dt;
                  if (Math.abs(sim.skateSpinYaw) >= Math.PI * 0.9 && !sim.skateAirTrickName.includes('180')) {
                    sim.skateAirTrickName = sim.skateAirTrickName
                      ? `${sim.skateAirTrickName} + 180`
                      : '180° Spin';
                    sim.skateAirTricksCount += 1;
                    sim.skateAirPoints += 150;
                  }
                }
                sim.skateFlipRoll = THREE.MathUtils.damp(sim.skateFlipRoll, 0, 3.2, dt);
                sim.skateOlliePitch = THREE.MathUtils.damp(sim.skateOlliePitch, 0, 5.0, dt);
              } else {
                sim.skateFlipRoll = THREE.MathUtils.damp(sim.skateFlipRoll, 0, 14, dt);
                sim.skateOlliePitch = THREE.MathUtils.damp(sim.skateOlliePitch, 0, 14, dt);
                sim.skateSpinYaw = THREE.MathUtils.damp(sim.skateSpinYaw, 0, 14, dt);
                sim.skateGrab01 = 0;
              }
              if (canGrind) {
                sim.skateGrinding = true;
                const grindGain = 150 * dt;
                sim.skateComboScore += grindGain;
                sim.skateTotalScore += grindGain;
                sim.score += grindGain;
                sim.skateComboTimer = 3.2;
                sim.skateGrindCooldown -= dt;
                if (sim.skateGrindCooldown <= 0) {
                  sim.skateGrindCooldown = 0.24;
                  audio.playSkateTrickSound('grind');
                }
                envRig.emitSparks(sim.worldX, sim.groundY + sim.hopY + 0.06, sim.worldZ, 2, 0xfbbf24);
              } else {
                sim.skateGrinding = false;
              }
              if (sim.skateComboTimer > 0) {
                sim.skateComboTimer = Math.max(0, sim.skateComboTimer - dt);
                if (sim.skateComboTimer === 0 && sim.skateComboScore > 0) {
                  const bankedCombo = Math.round(sim.skateComboScore);
                  const bestBefore =
                    stateRefs.current.autoBusiness.ownedMobility.skateboard
                      ?.bestTrickComboScore || 0;
                  if (bankedCombo > 0) {
                    commitAutoBusiness(
                      (prev) => ({
                        ...prev,
                        ownedMobility: {
                          ...prev.ownedMobility,
                          skateboard: {
                            ...prev.ownedMobility.skateboard,
                            bestTrickComboScore: Math.max(
                              prev.ownedMobility.skateboard?.bestTrickComboScore || 0,
                              bankedCombo
                            ),
                            totalTricksLanded:
                              (prev.ownedMobility.skateboard?.totalTricksLanded || 0) + 1,
                          },
                        },
                      }),
                      bankedCombo > bestBefore ? 'skate_best_combo' : 'skate_trick_banked'
                    );
                  }
                  sim.skateComboScore = 0;
                }
              }
            } else {
              sim.skateGrinding = false;
            }
          } else {
            // Instant upward clamp when stepping onto curbs/steps so feet NEVER sink into pavement
            sim.wasOnSidewalk = surf.onSidewalk;
            if (surf.groundY > sim.groundY) {
              sim.groundY = Math.max(
                THREE.MathUtils.damp(sim.groundY, surf.groundY, 55, dt),
                surf.groundY - 0.002
              );
            } else {
              sim.groundY = THREE.MathUtils.damp(sim.groundY, surf.groundY, 24, dt);
            }
            sim.hopY = 0;
            sim.hopVelY = 0;
          }

          // D. Solid Storefronts, Trees, Flowerbeds, Benches, Poles, Traffic Masts, Shelters, ГАИ Posts & Parked Garage Cars
          const playerColR = isOnFootMode
            ? 0.38
            : stateRefs.current.playerVehicleMode === 'car'
              ? 0.96
              : 0.54;
          let venueHit = resolveCityVenueCollisions(sim.worldX, sim.worldZ, playerColR);
          if (venueHit.hit) {
            sim.worldX = venueHit.resolvedX;
            sim.worldZ = venueHit.resolvedZ;
          }
          const infraHit = envRig.resolveRoadInfrastructureCollisions(sim.worldX, sim.worldZ, playerColR);
          if (infraHit.hit) {
            sim.worldX = infraHit.resolvedX;
            sim.worldZ = infraHit.resolvedZ;
            if (!venueHit.hit) venueHit = infraHit;
          }
          const urbanStaticHit = envRig.urbanLife.resolveUrbanStaticCollisions(sim.worldX, sim.worldZ, playerColR);
          if (urbanStaticHit.hit) {
            sim.worldX = urbanStaticHit.resolvedX;
            sim.worldZ = urbanStaticHit.resolvedZ;
            if (!venueHit.hit) venueHit = urbanStaticHit;
          }
          const autoWorldHit = envRig.autoWorld.resolveCollisions(sim.worldX, sim.worldZ, playerColR);
          if (autoWorldHit.hit) {
            sim.worldX = autoWorldHit.resolvedX;
            sim.worldZ = autoWorldHit.resolvedZ;
            if (!venueHit.hit) venueHit = autoWorldHit;
          }
          if (isOnFootMode) {
            const postColPorchY = queryResidentialPorchElevation(sim.worldX, sim.worldZ);
            if (postColPorchY !== null) {
              sim.groundY = Math.max(sim.groundY, postColPorchY);
            }
          }

          // Solid collision with player's own parked vehicle when on foot
          if (isOnFootMode && sim.parkedVehicle) {
          const pvOwn = sim.parkedVehicle;
          const pdx = sim.worldX - pvOwn.worldX;
          const pdz = sim.worldZ - pvOwn.worldZ;
          if (
            pvOwn.kind === 'bike' ||
            pvOwn.kind === 'moped' ||
            pvOwn.kind === 'quad' ||
            pvOwn.kind === 'escooter' ||
            pvOwn.kind === 'skateboard'
          ) {
            const minSep = pvOwn.kind === 'bike' ? 0.78 : pvOwn.kind === 'quad' ? 0.82 : 0.6;
            const dSq = pdx * pdx + pdz * pdz;
            if (dSq < minSep * minSep && dSq > 1e-6) {
              const d = Math.sqrt(dSq);
              sim.worldX = pvOwn.worldX + (pdx / d) * minSep;
              sim.worldZ = pvOwn.worldZ + (pdz / d) * minSep;
            }
          } else {
            const pFwdX = -Math.sin(pvOwn.headingYaw);
            const pFwdZ = -Math.cos(pvOwn.headingYaw);
            const pRightX = Math.cos(pvOwn.headingYaw);
            const pRightZ = -Math.sin(pvOwn.headingYaw);
            const lLat = pdx * pRightX + pdz * pRightZ;
            const lLong = pdx * pFwdX + pdz * pFwdZ;
            const aLat = Math.abs(lLat);
            const aLong = Math.abs(lLong);
            const limLat = (pvOwn.kind === 'marshrutka' ? 1.08 : 0.96) + 0.36;
            const limLong = (pvOwn.kind === 'marshrutka' ? 2.62 : 2.25) + 0.36;
            if (aLat < limLat && aLong < limLong) {
              const pushLat = limLat - aLat;
              const pushLong = limLong - aLong;
              if (pushLat <= pushLong) {
                const sgn = lLat >= 0 ? 1 : -1;
                sim.worldX += pRightX * sgn * pushLat;
                sim.worldZ += pRightZ * sgn * pushLat;
              } else {
                const sgn = lLong >= 0 ? 1 : -1;
                sim.worldX += pFwdX * sgn * pushLong;
                sim.worldZ += pFwdZ * sgn * pushLong;
              }
            }
          }
        }

        const activeObstacleRig = sim.routeObstacleRig;
        if (
          activeObstacleRig &&
          (stateRefs.current.playerVehicleMode === 'marshrutka' ||
            (isOnFootMode && sim.parkedVehicle?.kind === 'marshrutka'))
        ) {
          const obsRes = activeObstacleRig.updateAndCheck({
            playerX: sim.worldX,
            playerZ: sim.worldZ,
            playerHeadingYaw: sim.headingYaw,
            speedKmh: sim.speed,
            halfWidth: isOnFootMode ? 0.36 : 1.02,
            halfLength: isOnFootMode ? 0.36 : 2.55,
            dt,
            elapsedSec: elapsed,
          });
          if (obsRes.hitSolid) {
            sim.worldX = obsRes.pushX;
            sim.worldZ = obsRes.pushZ;
            if (!venueHit.hit) {
              venueHit = {
                hit: true,
                resolvedX: obsRes.pushX,
                resolvedZ: obsRes.pushZ,
                normalX: obsRes.normalX,
                normalZ: obsRes.normalZ,
                hitLabel: obsRes.hitLabel,
              };
            }
          }
          if (!isOnFootMode && obsRes.coneKnockedCount > 0) {
            sim.shake = Math.max(sim.shake, 0.16);
            audio.playCurbBump(0.45);
            envRig.emitSparks(sim.worldX, sim.groundY + 0.35, sim.worldZ, 6, 0xf97316);
          }
          if (!isOnFootMode && obsRes.speedBumpHit) {
            if (obsRes.speedBumpExceeded) {
              sim.hopVelY = Math.max(sim.hopVelY, 2.35);
              sim.shake = Math.max(sim.shake, 0.36);
              audio.playSpeedBumpThump(1.0);
              const shiftBeforeBump = stateRefs.current.careerState.activeTransitShift;
              if (shiftBeforeBump) {
                stateRefs.current.careerState = {
                  ...stateRefs.current.careerState,
                  activeTransitShift: {
                    ...shiftBeforeBump,
                    smoothnessPct: Math.max(20, shiftBeforeBump.smoothnessPct - 4),
                  },
                };
              }
              showPopup(
                'ЛЕЖАЧИЙ ПОЛИЦЕЙСКИЙ!',
                'amber',
                'Превышена скорость · Снижайте до 32 км/ч (-4%)'
              );
            } else {
              sim.hopVelY = Math.max(sim.hopVelY, 0.68);
              audio.playSpeedBumpThump(0.32);
            }
          }
          const shiftForWarn = stateRefs.current.careerState.activeTransitShift;
          if (!isOnFootMode && shiftForWarn && shiftForWarn.activeObstacleWarning !== obsRes.activeWarning) {
            stateRefs.current.careerState = {
              ...stateRefs.current.careerState,
              activeTransitShift: {
                ...shiftForWarn,
                activeObstacleWarning: obsRes.activeWarning,
              },
            };
          }
        }

        if (venueHit.hit) {
          sim.lateralVel = 0;

          const moveSign = sim.speed >= 0 ? 1 : -1;
          const intoWall = -(
            fwdX * moveSign * venueHit.normalX +
            fwdZ * moveSign * venueHit.normalZ
          );
          const normalImpactKmh = Math.abs(sim.speed) * Math.max(0.25, intoWall);

          if (normalImpactKmh >= 28 && Math.abs(sim.speed) >= 32) {
            if (sim.crashCooldown <= 0) {
              sim.crashCooldown = 0.95;
              sim.hadCrashThisFrame = true;
              const rawDmg = Math.max(
                6,
                Math.round(18 * eff.armorFactor * Math.min(1.2, normalImpactKmh / 95))
              );
              sim.hp = Math.max(0, sim.hp - rawDmg);
              sim.speed *= 0.35;
              if (
                stateRefs.current.playerVehicleMode === 'car' &&
                stateRefs.current.activeOwnedCarId
              ) {
                const crashCarId = stateRefs.current.activeOwnedCarId;
                const dmgBody = Math.max(4, Math.round(rawDmg * 0.65));
                const dmgEng = Math.max(2, Math.round(rawDmg * 0.35));
                commitAutoBusiness(
                  (prev) => ({
                    ...prev,
                    ownedCars: prev.ownedCars.map((c) =>
                      c.id === crashCarId
                        ? {
                            ...c,
                            condition: {
                              ...c.condition,
                              bodyHealth: Math.max(12, c.condition.bodyHealth - dmgBody),
                              engineHealth: Math.max(18, c.condition.engineHealth - dmgEng),
                              suspensionHealth: Math.max(
                                18,
                                c.condition.suspensionHealth - Math.round(dmgEng * 0.8)
                              ),
                            },
                          }
                        : c
                    ),
                  }),
                  'car_crash_wear'
                );
                const updatedCrashCar = stateRefs.current.autoBusiness.ownedCars.find(
                  (c) => c.id === crashCarId
                );
                if (updatedCrashCar) {
                  sim.playerCarCond?.applyCondition({
                    bodyHealth: updatedCrashCar.condition.bodyHealth,
                    engineHealth: updatedCrashCar.condition.engineHealth,
                    cleanliness: updatedCrashCar.condition.cleanliness,
                    isForSale: false,
                  });
                }
              }
              applyPizzaBoxDamageRef.current(Math.max(10, rawDmg), 'Удар о препятствие');
              sim.combo = 1.0;
              sim.comboTimer = 0;
              sim.shake = 0.65;

              const tx1 = -venueHit.normalZ;
              const tz1 = venueHit.normalX;
              const dotT = fwdX * tx1 + fwdZ * tz1;
              const alignX = dotT >= 0 ? tx1 : -tx1;
              const alignZ = dotT >= 0 ? tz1 : -tz1;
              const desiredYaw = Math.atan2(-alignX, -alignZ);
              let diff = desiredYaw - sim.headingYaw;
              diff = Math.atan2(Math.sin(diff), Math.cos(diff));
              sim.headingYaw += diff * 0.42;

              audio.playCrash();
              envRig.emitSparks(sim.worldX, sim.groundY + 0.48, sim.worldZ, 18, 0xffaa00);
              setDamageFlash(true);
              setTimeout(() => setDamageFlash(false), 220);
              showPopup(
                venueHit.hitLabel || 'СТОЛКНОВЕНИЕ С ПРЕПЯТСТВИЕМ',
                'danger',
                `-${rawDmg}% БРОНИ`
              );

              if (sim.hp <= 0) {
                if (
                  stateRefs.current.playerVehicleMode === 'marshrutka' &&
                  stateRefs.current.careerState.activeTransitShift
                ) {
                  completeOrFailMarshrutkaShiftRef.current(
                    'Маршрутка получила критические повреждения'
                  );
                } else if (
                  (stateRefs.current.playerVehicleMode === 'taxi' ||
                    (isOnFootMode && stateRefs.current.lastDrivenVehicleMode === 'taxi')) &&
                  stateRefs.current.careerState.activeTaxiOrder
                ) {
                  completeOrFailTaxiOrderRef.current(
                    false,
                    'Автомобиль такси получил критические повреждения'
                  );
                } else if (sim.activeRaceState && !sim.activeRaceState.playerFinished) {
                  sim.activeRaceState.crashesCount += 1;
                  sim.hp = 38;
                  sim.speed = Math.min(Math.abs(sim.speed), 24);
                  showPopup(
                    'АВАРИЯ НА ТРАССЕ!',
                    'danger',
                    'Аварийное восстановление байка (+38% брони)'
                  );
                } else {
                  stateRefs.current.isGameOver = true;
                  setIsGameOver(true);
                  setTopSpeed(Math.round(sim.maxSpeedAchieved));
                  setNearMissCount(sim.nearMissCount);
                  setMaxCombo(Number(sim.maxComboAchieved.toFixed(1)));
                  const unbankedDelta = Math.max(
                    0,
                    Math.floor(sim.score) - sim.bankedRunScore
                  );
                  sim.bankedRunScore = Math.floor(sim.score);
                  const saved = saveManager.recordRunResult(
                    sim.score,
                    sim.distance,
                    sim.maxSpeedAchieved,
                    spec.name,
                    sim.nearMissCount,
                    unbankedDelta
                  );
                  setBestDistance(saved.bestDistance);
                  setCareerNearMisses(saved.totalNearMisses);
                  setLeaderboard(saved.leaderboard);
                  setTuningCredits(saved.tuningCredits);
                }
              }
            } else {
              sim.speed *= 0.45;
            }
          } else {
            // Smooth GTA-style low-speed wall/bollard/wheel-stop slide for tight parking & reversing!
            if (intoWall > 0.58) {
              sim.speed *= 0.42;
            } else {
              sim.speed *= 0.86;
            }
            if (sim.wallBumpCooldown <= 0 && Math.abs(sim.speed) > 4.2) {
              sim.wallBumpCooldown = 0.42;
              audio.playCurbBump(0.38);
            }
          }
        }

        // D2. Impenetrable Close-Range Human Actor Contour (Pedestrians step aside early; close contact smoothly deflects with zero pass-through)
        const humanCols = envRig.urbanLife.humanColliders;
        let touchedHuman = false;
        for (let hIdx = 0; hIdx < humanCols.length; hIdx++) {
          const hc = humanCols[hIdx];
          const hdx = sim.worldX - hc.worldX;
          const hdz = sim.worldZ - hc.worldZ;
          const minSep = hc.radius + playerColR;
          const distSq = hdx * hdx + hdz * hdz;
          if (distSq < minSep * minSep) {
            const dist = Math.sqrt(distSq);
            const nx = dist > 0.0001 ? hdx / dist : -fwdZ;
            const nz = dist > 0.0001 ? hdz / dist : fwdX;
            sim.worldX = hc.worldX + nx * minSep;
            sim.worldZ = hc.worldZ + nz * minSep;
            sim.lateralVel = 0;
            touchedHuman = true;

            if (!isOnFootMode) {
              const moveSign = sim.speed >= 0 ? 1 : -1;
              const intoHuman = -(fwdX * moveSign * nx + fwdZ * moveSign * nz);
              if (intoHuman > 0.38) {
                sim.speed *= 0.56;
                const tx1 = -nz;
                const tz1 = nx;
                const dotT = fwdX * tx1 + fwdZ * tz1;
                const alignX = dotT >= 0 ? tx1 : -tx1;
                const alignZ = dotT >= 0 ? tz1 : -tz1;
                const desiredYaw = Math.atan2(-alignX, -alignZ);
                let diff = desiredYaw - sim.headingYaw;
                diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                sim.headingYaw += diff * 0.2;
              } else {
                sim.speed *= 0.88;
              }

              if (sim.wallBumpCooldown <= 0 && Math.abs(sim.speed) > 3.5) {
                sim.wallBumpCooldown = 0.36;
                audio.playCurbBump(0.24);
              }
            }
          }
        }
        if (touchedHuman) {
          const recheckWall = resolveCityVenueCollisions(sim.worldX, sim.worldZ, playerColR);
          if (recheckWall.hit) {
            sim.worldX = recheckWall.resolvedX;
            sim.worldZ = recheckWall.resolvedZ;
          }
        }

        // E. Interactive City Venues: Supermarkets, Gas Stations (АЗС), Car Washes, СТО, Dealerships & Leisure Venues!
        const vNow = queryCityVenueZone(sim.worldX, sim.worldZ);
        if (vNow.inServiceZone && vNow.zoneKey && vNow.kind !== 'none') {
          const zoneCd = sim.marketCooldowns[vNow.zoneKey] || 0;
          if (zoneCd > 0) {
            sim.parkingDwellTimer = 0;
          } else if (vNow.kind === 'supermarket') {
            if (Math.abs(sim.speed) < 3.5) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.5) {
                sim.marketCooldowns[vNow.zoneKey] = 42.0;
                sim.parkingDwellTimer = 0;
                sim.parkedLatch = true;
                sim.speed = 0;
                const bonusPts = Math.round(800 * sim.combo);
                sim.score += bonusPts;
                sim.hp = 100;
                sim.nitro = 100;
                sim.combo = Math.min(8.0, sim.combo + 0.5);
                sim.comboTimer = 4.2;
                audio.playMarketPitStop();
                envRig.emitSparks(sim.worldX, sim.groundY + 0.35, sim.worldZ, 16, 0x00ffaa);
                showPopup(
                  `ПАРКОВКА У ${vNow.chainName}`,
                  'cyan',
                  `БРОНЯ 100% · N2O 100% · +${bonusPts} ОЧКОВ`
                );
                applyMissionEventRef.current({ kind: 'venue_visit', venueKind: 'supermarket' });
              }
            } else {
              sim.parkingDwellTimer = Math.max(0, sim.parkingDwellTimer - dt * 2.0);
            }
          } else if (vNow.kind === 'gas_station') {
            if (Math.abs(sim.speed) >= 28 && Math.abs(sim.speed) < 52) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.28) {
                sim.marketCooldowns[vNow.zoneKey] = 35.0;
                sim.parkingDwellTimer = 0;
                const bonusPts = Math.round(550 * sim.combo);
                sim.score += bonusPts;
                sim.nitro = 100;
                sim.hp = Math.min(100, sim.hp + 30);
                sim.octaneBoostTimer = 8.0;
                sim.combo = Math.min(8.0, sim.combo + 0.4);
                sim.comboTimer = 4.2;
                audio.playFuelRefill();
                envRig.emitSparks(sim.worldX, sim.groundY + 0.42, sim.worldZ, 14, 0x38bdf8);
                showPopup(
                  `АЗС ${vNow.chainName}`,
                  'amber',
                  `БАК N2O 100% · ОКТАН +12 КМ/Ч · +${bonusPts} ОЧКОВ`
                );
                applyMissionEventRef.current({ kind: 'venue_visit', venueKind: 'gas_station' });
              }
            } else {
              sim.parkingDwellTimer = Math.max(0, sim.parkingDwellTimer - dt * 2.0);
            }
          } else if (vNow.kind === 'car_wash') {
            if (Math.abs(sim.speed) < 75) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.18) {
                sim.marketCooldowns[vNow.zoneKey] = 32.0;
                sim.parkingDwellTimer = 0;
                sim.combo = Math.min(8.0, sim.combo + 0.8);
                sim.comboTimer = 4.2;
                const bonusPts = Math.round(700 * sim.combo);
                sim.score += bonusPts;
                sim.hp = Math.min(100, sim.hp + 20);
                sim.nitro = Math.min(100, sim.nitro + 35);
                if (
                  stateRefs.current.playerVehicleMode === 'car' &&
                  stateRefs.current.activeOwnedCarId
                ) {
                  const washCarId = stateRefs.current.activeOwnedCarId;
                  commitAutoBusiness(
                    (prev) => ({
                      ...prev,
                      ownedCars: prev.ownedCars.map((c) =>
                        c.id === washCarId
                          ? { ...c, condition: { ...c.condition, cleanliness: 100 } }
                          : c
                      ),
                    }),
                    'car_washed_drive_thru'
                  );
                  const wCar = stateRefs.current.autoBusiness.ownedCars.find(
                    (c) => c.id === washCarId
                  );
                  if (wCar) {
                    sim.playerCarCond?.applyCondition({
                      bodyHealth: wCar.condition.bodyHealth,
                      engineHealth: wCar.condition.engineHealth,
                      cleanliness: 100,
                      isForSale: false,
                    });
                  }
                }
                audio.playCarWashSpray();
                envRig.emitSparks(sim.worldX, sim.groundY + 0.78, sim.worldZ, 20, 0x7dd3fc);
                envRig.emitTireSmoke(sim.worldX, sim.worldZ, 0, 0);
                showPopup(
                  `АВТОМОЙКА ${vNow.chainName}`,
                  'cyan',
                  `АКТИВНАЯ ПЕНА + ВОСК · КОМБО x${sim.combo.toFixed(1)} · +${bonusPts}`
                );
                applyMissionEventRef.current({ kind: 'venue_visit', venueKind: 'car_wash' });
              }
            } else {
              sim.parkingDwellTimer = Math.max(0, sim.parkingDwellTimer - dt * 2.0);
            }
          } else if (vNow.kind === 'restaurant_drive_thru') {
            if (Math.abs(sim.speed) < 55) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.2) {
                sim.marketCooldowns[vNow.zoneKey] = 25.0;
                sim.parkingDwellTimer = 0;
                sim.hp = 100;
                sim.nitro = 100;
                sim.combo = Math.min(8.0, sim.combo + 0.6);
                sim.comboTimer = 4.2;
                const crBonus = 25;
                const bonusPts = Math.round(750 * sim.combo);
                sim.score += bonusPts;
                audio.playMarketPitStop();
                envRig.emitSparks(sim.worldX, sim.groundY + 0.45, sim.worldZ, 22, 0xf59e0b);
                const nextSave = saveManager.update(
                  (d) => {
                    d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + crBonus) * 100) / 100);
                  },
                  true,
                  'venue_bonus_completed'
                );
                setTuningCredits(nextSave.tuningCredits);
                showPopup(
                  `DRIVE-THRU · ${vNow.chainName}`,
                  'amber',
                  `БРОНЯ 100% · ПОЛНЫЙ БАК N2O · +${formatUsd(crBonus)}`
                );
                applyMissionEventRef.current({
                  kind: 'venue_visit',
                  venueKind: 'restaurant_drive_thru',
                });
              }
            } else {
              sim.parkingDwellTimer = Math.max(0, sim.parkingDwellTimer - dt * 2.0);
            }
          } else if (vNow.kind === 'sto') {
            if (Math.abs(sim.speed) < 14) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.32) {
                sim.parkingDwellTimer = 0;
                sim.speed = 0;
                sim.parkedLatch = true;
                sim.keys = {};
                actionsRef.current.openStoWorkshop(
                  vNow.chainName,
                  vNow.zoneKey,
                  vNow.exitWorldX,
                  vNow.exitWorldZ,
                  vNow.exitHeadingYaw
                );
              }
            } else {
              sim.parkingDwellTimer = Math.max(0, sim.parkingDwellTimer - dt * 2.0);
            }
          } else if (vNow.kind === 'car_dealership') {
            if (Math.abs(sim.speed) < 16) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.32) {
                sim.parkingDwellTimer = 0;
                sim.speed = 0;
                sim.parkedLatch = true;
                sim.keys = {};
                actionsRef.current.openDealershipShowroom(
                  vNow.chainName,
                  vNow.zoneKey,
                  vNow.showroomRosterIndices || [0, 1, 2, 4],
                  vNow.exitWorldX,
                  vNow.exitWorldZ,
                  vNow.exitHeadingYaw
                );
              }
            } else {
              sim.parkingDwellTimer = Math.max(0, sim.parkingDwellTimer - dt * 2.0);
            }
          } else if (
            vNow.kind === 'amusement_park' ||
            vNow.kind === 'casino' ||
            vNow.kind === 'cinema' ||
            vNow.kind === 'pc_club'
          ) {
            if (Math.abs(sim.speed) < 26) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.34) {
                sim.marketCooldowns[vNow.zoneKey] = 45.0;
                sim.parkingDwellTimer = 0;

                let crBonus = 40;
                let baseScore = 900;
                let sparkHex = 0xf43f5e;
                let popupTitle = vNow.chainName;
                let popupSub = '';
                let popupTone: PopupEvent['tone'] = 'magenta';

                if (vNow.kind === 'amusement_park') {
                  crBonus = 45;
                  baseScore = 950;
                  sim.nitro = 100;
                  sim.hp = Math.min(100, sim.hp + 35);
                  sim.combo = Math.min(8.0, sim.combo + 0.7);
                  sparkHex = 0xf43f5e;
                  popupTone = 'magenta';
                  popupTitle = `ОТДЫХ · ${vNow.chainName}`;
                  popupSub = `+${formatUsd(crBonus)} · N2O 100% · КОМБО x${sim.combo.toFixed(1)}`;
                } else if (vNow.kind === 'casino') {
                  const jackpots = [35, 65, 120];
                  crBonus = jackpots[Math.floor(Math.random() * jackpots.length)];
                  baseScore = 1100;
                  sim.nitro = 100;
                  sim.combo = Math.min(8.0, sim.combo + 0.6);
                  sparkHex = 0xfbbf24;
                  popupTone = 'amber';
                  popupTitle = `VIP ДЖЕКПОТ · ${vNow.chainName}`;
                  popupSub = `+${formatUsd(crBonus)} · N2O 100% · КОМБО x${sim.combo.toFixed(1)}`;
                } else if (vNow.kind === 'cinema') {
                  crBonus = 35;
                  baseScore = 800;
                  sim.hp = 100;
                  sim.nitro = Math.min(100, sim.nitro + 55);
                  sim.combo = Math.min(8.0, sim.combo + 0.5);
                  sparkHex = 0xf59e0b;
                  popupTone = 'amber';
                  popupTitle = `КИНОПРЕМЬЕРА · ${vNow.chainName}`;
                  popupSub = `БРОНЯ 100% · +${formatUsd(crBonus)} · N2O +55%`;
                } else {
                  crBonus = 40;
                  baseScore = 900;
                  sim.nitro = 100;
                  sim.octaneBoostTimer = 9.0;
                  sim.combo = Math.min(8.0, sim.combo + 0.6);
                  sparkHex = 0x22d3ee;
                  popupTone = 'cyan';
                  popupTitle = `КИБЕРКЛУБ · ${vNow.chainName}`;
                  popupSub = `БУТКЕМП N2O 100% · БУСТ +12 КМ/Ч · +${formatUsd(crBonus)}`;
                }

                sim.comboTimer = 4.2;
                const bonusPts = Math.round(baseScore * sim.combo);
                sim.score += bonusPts;

                const nextSave = saveManager.update(
                  (d) => {
                    d.tuningCredits = Math.max(0, Math.round((d.tuningCredits + crBonus) * 100) / 100);
                  },
                  true,
                  'venue_bonus_completed'
                );
                setTuningCredits(nextSave.tuningCredits);

                audio.playMarketPitStop();
                envRig.emitSparks(sim.worldX, sim.groundY + 0.45, sim.worldZ, 18, sparkHex);
                showPopup(popupTitle, popupTone, popupSub);
                applyMissionEventRef.current({ kind: 'venue_visit', venueKind: vNow.kind });
              }
            } else {
              sim.parkingDwellTimer = Math.max(0, sim.parkingDwellTimer - dt * 2.0);
            }
          } else if (vNow.kind === 'pizzeria') {
            const activePizza = stateRefs.current.pizzaState.activeOrder;
            const zonePizzeriaId: PizzeriaLocation['id'] =
              PIZZERIA_LOCATIONS.find((p) => p.zoneKey === vNow.zoneKey)?.id || 'napoli';
            // Pizzeria pickups use explicit [E] interaction to summon the slow waiter;
            // only open shift dispatch automatically when idle and stopped in forecourt.
            if (!activePizza && Math.abs(sim.speed) < 26 && !sim.pizzaParkLock) {
              sim.parkingDwellTimer += dt;
              if (sim.parkingDwellTimer >= 0.28) {
                sim.marketCooldowns[vNow.zoneKey] = 8.0;
                sim.parkingDwellTimer = 0;
                sim.speed = 0;
                sim.parkedLatch = true;
                sim.keys = {};
                actionsRef.current.openPizzaDispatch(zonePizzeriaId);
              }
            } else {
              sim.parkingDwellTimer = 0;
            }
          }
        } else {
          sim.parkingDwellTimer = 0;
        }

        // Tire Screech, Persistent Asphalt Skid Marks & Billowing Smoke / Water Mist Spray
        const hardBraking = !isOnFootMode && brake && sim.speed > 50 && sim.wheelieAngle < 0.04;
        const screechIntensity = hardBraking ? Math.min(1, (sim.speed - 44) / 135) : 0;
        audio.updateTireScreech(screechIntensity, isWetRoad);
        if (hardBraking) {
          sim.skidEmitAccum += vMetersPerSec * dt;
          if (sim.skidEmitAccum >= 0.92) {
            sim.skidEmitAccum = 0;
            const rearTireX = sim.worldX - fwdX * 0.62;
            const rearTireZ = sim.worldZ - fwdZ * 0.62;
            envRig.addSkidMark(
              rearTireX,
              rearTireZ,
              sim.headingYaw,
              screechIntensity,
              sim.groundY
            );
            envRig.emitTireSmoke(
              rearTireX,
              rearTireZ,
              fwdX * vMetersPerSec,
              fwdZ * vMetersPerSec
            );
          }
        } else {
          sim.skidEmitAccum = 0;
        }

        const movedForward = Math.max(0, vMetersPerSec * dt);
        sim.distance += movedForward;

        const targetPitch = isOnFootMode
          ? 0
          : sim.isBoosting
            ? 0.028
            : brake && sim.speed > 4 && sim.wheelieAngle < 0.03
              ? -0.048
              : sim.speed < -1
                ? 0.018
                : 0;
        sim.pitchAngle = THREE.MathUtils.damp(sim.pitchAngle, targetPitch, 8.5, dt);

        const oncomingNow = !isOnFootMode && surf.isWrongWay && sim.speed > 42;
        const wheelieMult = !isOnFootMode && sim.wheelieAngle > 0.09 ? 1.5 : 1.0;
        const prestigeMult =
          1 + Math.min(20, stateRefs.current.ownedShowroomCars.length) * 0.02;
        const laneMult = (oncomingNow ? 2.0 : 1.0) * wheelieMult * prestigeMult;
        const missionScoreDelta =
          !isOnFootMode && sim.speed > 10 ? movedForward * (sim.speed / 55) * sim.combo * laneMult : 0;
        if (missionScoreDelta > 0) {
          sim.score += missionScoreDelta;
        }

        // Advance active Mission progress on riding tick
        applyMissionEventRef.current({
          kind: 'ride_tick',
          worldX: sim.worldX,
          worldZ: sim.worldZ,
          deltaDist: movedForward,
          speedKmh: isOnFootMode ? 0 : sim.speed,
          isWheelie: !isOnFootMode && sim.wheelieAngle > 0.09,
          dt,
          deltaScore: missionScoreDelta,
        });

        // Advance active Pizza Delivery countdown ONLY outside waiter/resident 3D handoff cutscenes
        const curPizza = stateRefs.current.pizzaState;
        const pizzaCutsceneRunning = envRig.urbanLife.isPizzaCutsceneActive() || sim.pizzaParkLock;
        if (curPizza.activeOrder && curPizza.activeOrder.phase === 'delivering' && !pizzaCutsceneRunning) {
          const pizzaSpeedKmh = isOnFootMode ? sim.onFootSpeedMps * 3.6 : Math.abs(sim.speed);
          const tickRes = tickActivePizzaOrder(curPizza, dt, activeWeather, pizzaSpeedKmh);
          stateRefs.current.pizzaState = tickRes.nextState;
          if (tickRes.expired) {
            lastSyncedPizzaRef.current = tickRes.nextState;
            setPizzaState(tickRes.nextState);
            const expiredPizzaMission =
              stateRefs.current.careerState.activeMission ??
              syncPizzaOrderToMission(curPizza.activeOrder, null);
            const failedCareer = expiredPizzaMission
              ? recordFailedMissionInCareer(
                  stateRefs.current.careerState,
                  expiredPizzaMission,
                  'Таймер доставки истёк — клиент отменил заказ.'
                )
              : migratePizzaAndMissionsToCareer(
                  stateRefs.current.careerState,
                  tickRes.nextState,
                  stateRefs.current.missionState,
                  cloudSaveAdapter.getSession()
                );
            stateRefs.current.careerState = failedCareer;
            lastSyncedCareerRef.current = failedCareer;
            setCareerState(failedCareer);
            saveManager.update(
              (d) => {
                d.pizzaState = tickRes.nextState;
                d.careerState = failedCareer;
              },
              true,
              'pizza_order_failed'
            );
            audio.playCrash();
            stateRefs.current.isPizzaResultOpen = true;
            setPizzaResultSummary(
              buildFailedSummary(
                curPizza,
                tickRes.nextState,
                'Таймер доставки истёк — клиент отменил заказ.'
              )
            );
          }
        }

        // Advance active Public Transit (Marshrutka) Shift loop: 3D walking stop exchange, schedule & penalties
        const curTransitShift = stateRefs.current.careerState.activeTransitShift;
        if (stateRefs.current.playerVehicleMode === 'marshrutka' && curTransitShift) {
          const activeStopObj = curTransitShift.stops[curTransitShift.currentStopIndex];
          let stopExchangeStatus = undefined;
          if (activeStopObj) {
            const stopDist = Math.hypot(
              activeStopObj.worldX - sim.worldX,
              activeStopObj.worldZ - sim.worldZ
            );
            if (stopDist < 175 && sim.preparedStopKey !== activeStopObj.stopId) {
              sim.preparedStopKey = activeStopObj.stopId;
              envRig.urbanLife.prepareMarshrutkaNextStop(
                activeStopObj.worldX,
                activeStopObj.worldZ,
                activeStopObj.headingYaw,
                activeStopObj.waitingPassengers
              );
            }
            const doorWorldX = sim.worldX + rightX * 1.16 + fwdX * 0.24;
            const doorWorldZ = sim.worldZ + rightZ * 1.16 + fwdZ * 0.24;
            if (stopDist <= 18 && Math.abs(sim.speed) <= 24) {
              if (sim.startedStopExchangeKey !== activeStopObj.stopId) {
                sim.startedStopExchangeKey = activeStopObj.stopId;
                const isFinalStop =
                  curTransitShift.currentStopIndex === curTransitShift.stops.length - 1;
                const alightCount = isFinalStop
                  ? curTransitShift.passengersOnboard
                  : Math.min(
                      curTransitShift.passengersOnboard,
                      activeStopObj.alightingPassengers
                    );
                const afterAlight = Math.max(0, curTransitShift.passengersOnboard - alightCount);
                const freeSeats = Math.max(0, curTransitShift.maxCapacity - afterAlight);
                const boardCount = isFinalStop
                  ? 0
                  : Math.min(freeSeats, activeStopObj.waitingPassengers);
                envRig.urbanLife.beginMarshrutkaStopExchange({
                  stopWorldX: activeStopObj.worldX,
                  stopWorldZ: activeStopObj.worldZ,
                  stopHeadingYaw: activeStopObj.headingYaw,
                  doorWorldX,
                  doorWorldZ,
                  boardTargetCount: boardCount,
                  alightTargetCount: alightCount,
                });
              } else {
                envRig.urbanLife.updateMarshrutkaDoorTarget(doorWorldX, doorWorldZ);
              }
              stopExchangeStatus = envRig.urbanLife.getMarshrutkaStopExchangeStatus();
            } else if (sim.startedStopExchangeKey === activeStopObj.stopId) {
              sim.startedStopExchangeKey = '';
              envRig.urbanLife.cancelMarshrutkaStopExchange();
            }
          }
          const fastBoardLvl =
            stateRefs.current.careerState.skillLevels.transit_express_boarding || 0;
          sim.transitHarshBrakeCooldown = Math.max(0, sim.transitHarshBrakeCooldown - dt);
          let harshBrakePenalty = 0;
          if (!isOnFootMode && curTransitShift.passengersOnboard > 0 && brake && sim.speed > 42) {
            sim.transitHarshBrakeHoldSec += dt;
            if (sim.transitHarshBrakeHoldSec >= 0.34 && sim.transitHarshBrakeCooldown <= 0) {
              harshBrakePenalty = 3.5;
              sim.transitHarshBrakeCooldown = 2.8;
              sim.transitHarshBrakeHoldSec = 0;
              audio.playCurbBump(0.28);
              showPopup(
                'РЕЗКОЕ ТОРМОЖЕНИЕ!',
                'amber',
                'Пассажиров качнуло в салоне (-4% плавности)'
              );
            }
          } else if (!brake || sim.speed <= 32) {
            sim.transitHarshBrakeHoldSec = 0;
          }
          const tOutcome = updateActiveTransitShift(
            curTransitShift,
            sim.worldX,
            sim.worldZ,
            sim.speed,
            dt,
            sim.hadCrashThisFrame,
            fastBoardLvl,
            stopExchangeStatus,
            harshBrakePenalty
          );
          const nextDoorOpen = Boolean(tOutcome.nextShift.doorOpen);
          if (nextDoorOpen !== sim.prevTransitDoorOpen) {
            if (nextDoorOpen) {
              audio.playTransitDoorOpen();
            } else {
              audio.playTransitDoorClose();
            }
            sim.prevTransitDoorOpen = nextDoorOpen;
          }
          stateRefs.current.careerState = {
            ...stateRefs.current.careerState,
            activeTransitShift: tOutcome.nextShift,
            activeMission: createMissionFromTransitShift(tOutcome.nextShift),
            updatedAt: Date.now(),
          };
          if (tOutcome.stopServiced) {
            sim.startedStopExchangeKey = '';
            sim.preparedStopKey = '';
            envRig.urbanLife.cancelMarshrutkaStopExchange();
            audio.playOrbPickup(true);
            showPopup(
              `ОСТАНОВКА: ${tOutcome.stopServiced.name.toUpperCase()}`,
              'cyan',
              `+${formatUsd(tOutcome.fareGained)} · Село: ${tOutcome.boardedCount} · Вышло: ${tOutcome.alightedCount}`
            );
          }
          if (tOutcome.missedStop) {
            sim.startedStopExchangeKey = '';
            sim.preparedStopKey = '';
            envRig.urbanLife.cancelMarshrutkaStopExchange();
            audio.playCrash();
            showPopup(
              'ПРОПУЩЕНА ОСТАНОВКА!',
              'danger',
              `${tOutcome.missedStop.name} · Штраф -${formatUsd(tOutcome.penaltyCredits)}`
            );
          }
          const activeStopNode = tOutcome.nextShift.stops[tOutcome.nextShift.currentStopIndex];
          ensureTransitBeaconRig().update(
            Boolean(activeStopNode),
            activeStopNode?.worldX || 0,
            activeStopNode?.worldZ || 0,
            tOutcome.nextShift.accentHex,
            tOutcome.nextShift.isBoardingNow,
            elapsed
          );
          if (tOutcome.completed) {
            completeOrFailMarshrutkaShiftRef.current();
          }
        } else if (transitBeaconRig) {
          transitBeaconRig.group.visible = false;
        }

        // Advance active Taxi Driver order, taximeter, comfort score & 3D NPC passenger pickup/dropoff
        const curTaxiOrder = stateRefs.current.careerState.activeTaxiOrder;
        if (curTaxiOrder && stateRefs.current.playerVehicleMode === 'taxi') {
          if (curTaxiOrder.phase === 'to_pickup') {
            const distToPick = Math.hypot(
              curTaxiOrder.pickupWorldX - sim.worldX,
              curTaxiOrder.pickupWorldZ - sim.worldZ
            );
            if (distToPick < 175 && sim.preparedTaxiPickupKey !== curTaxiOrder.orderId) {
              sim.preparedTaxiPickupKey = curTaxiOrder.orderId;
              envRig.urbanLife.prepareTaxiPickupPassenger({
                pickupWorldX: curTaxiOrder.pickupWorldX,
                pickupWorldZ: curTaxiOrder.pickupWorldZ,
                pickupHeadingYaw: curTaxiOrder.pickupHeadingYaw,
                charKind: curTaxiOrder.clientCharKind,
                seed: curTaxiOrder.clientAppearanceSeed,
              });
            }
          }
          const doorWorldX = sim.worldX + rightX * 1.05 - fwdX * 0.28;
          const doorWorldZ = sim.worldZ + rightZ * 1.05 - fwdZ * 0.28;
          envRig.urbanLife.updateTaxiDoorTarget(doorWorldX, doorWorldZ);
          const paxEx = envRig.urbanLife.getTaxiPassengerExchangeStatus();
          const suspSkill = stateRefs.current.careerState.skillLevels.taxi_vip_comfort || 0;
          const taxiRes = tickActiveTaxiOrder(curTaxiOrder, {
            playerWorldX: sim.worldX,
            playerWorldZ: sim.worldZ,
            speedKmh: sim.speed,
            prevSpeedKmh: sim.prevTaxiSpeedKmh,
            isCollisionImpact: sim.hadCrashThisFrame,
            fuelCostDeltaUsd: taxiFuelCostDelta,
            fuelLitersDelta: taxiFuelBurnedDelta,
            boardingAllDone: paxEx.allDone,
            suspensionSkillLevel: suspSkill,
            dt,
          });
          sim.prevTaxiSpeedKmh = sim.speed;
          sim.taxiHarshBrakeCooldown = Math.max(0, sim.taxiHarshBrakeCooldown - dt);
          if (
            taxiRes.nextOrder.harshBrakeCount > curTaxiOrder.harshBrakeCount &&
            sim.taxiHarshBrakeCooldown <= 0
          ) {
            sim.taxiHarshBrakeCooldown = 2.5;
            audio.playCurbBump(0.28);
            showPopup('РЕЗКОЕ ТОРМОЖЕНИЕ!', 'amber', 'Пассажиру некомфортно');
          }
          const nextTaxiDoorOpen = Boolean(taxiRes.nextOrder.doorOpen);
          if (nextTaxiDoorOpen !== sim.prevTaxiDoorOpen) {
            if (nextTaxiDoorOpen) audio.playTransitDoorOpen();
            else audio.playTransitDoorClose();
            sim.prevTaxiDoorOpen = nextTaxiDoorOpen;
          }

          stateRefs.current.careerState = {
            ...stateRefs.current.careerState,
            activeTaxiOrder: taxiRes.nextOrder,
            activeMission: createMissionFromTaxiOrder(taxiRes.nextOrder),
            updatedAt: Date.now(),
          };

          if (taxiRes.transition === 'start_boarding') {
            envRig.urbanLife.beginTaxiPassengerExchange({
              mode: 'boarding',
              doorWorldX,
              doorWorldZ,
              headingYaw: sim.headingYaw,
              charKind: curTaxiOrder.clientCharKind,
              seed: curTaxiOrder.clientAppearanceSeed,
            });
            showPopup('ПОСАДКА ПАССАЖИРА', 'cyan', curTaxiOrder.clientName);
          } else if (taxiRes.transition === 'abort_boarding') {
            envRig.urbanLife.prepareTaxiPickupPassenger({
              pickupWorldX: curTaxiOrder.pickupWorldX,
              pickupWorldZ: curTaxiOrder.pickupWorldZ,
              pickupHeadingYaw: curTaxiOrder.pickupHeadingYaw,
              charKind: curTaxiOrder.clientCharKind,
              seed: curTaxiOrder.clientAppearanceSeed,
            });
          } else if (taxiRes.transition === 'picked_up') {
            envRig.urbanLife.cancelTaxiPassengerExchange();
            audio.playOrbPickup(true);
            showPopup('ПАССАЖИР В САЛОНЕ', 'cyan', `Едем: ${taxiRes.nextOrder.dropoffLabel}`);
            saveManager.update(
              (d) => {
                d.careerState = stateRefs.current.careerState;
                d.taxiFuelLiters = Number(sim.taxiFuelLiters.toFixed(2));
              },
              true,
              'taxi_passenger_picked_up'
            );
          } else if (taxiRes.transition === 'start_alighting') {
            envRig.urbanLife.beginTaxiPassengerExchange({
              mode: 'alighting',
              doorWorldX,
              doorWorldZ,
              headingYaw: sim.headingYaw,
              charKind: curTaxiOrder.clientCharKind,
              seed: curTaxiOrder.clientAppearanceSeed,
            });
          } else if (taxiRes.transition === 'completed') {
            envRig.urbanLife.cancelTaxiPassengerExchange();
            completeOrFailTaxiOrderRef.current(true);
          } else if (taxiRes.transition === 'failed') {
            envRig.urbanLife.cancelTaxiPassengerExchange();
            completeOrFailTaxiOrderRef.current(false, taxiRes.failReason);
          }

          if (taxiRes.transition !== 'completed' && taxiRes.transition !== 'failed') {
            const isPickupPhase =
              taxiRes.nextOrder.phase === 'to_pickup' || taxiRes.nextOrder.phase === 'boarding';
            ensureTaxiBeaconRig().update(
              true,
              isPickupPhase ? taxiRes.nextOrder.pickupWorldX : taxiRes.nextOrder.dropoffWorldX,
              isPickupPhase ? taxiRes.nextOrder.pickupWorldZ : taxiRes.nextOrder.dropoffWorldZ,
              taxiRes.nextOrder.accentHex,
              taxiRes.nextOrder.phase === 'boarding' || taxiRes.nextOrder.phase === 'alighting',
              elapsed
            );
          } else if (taxiBeaconRig) {
            taxiBeaconRig.group.visible = false;
          }
        } else {
          if (taxiBeaconRig) taxiBeaconRig.group.visible = false;
          sim.prevTaxiSpeedKmh = 0;
        }
        sim.hadCrashThisFrame = false;

        // Advance active config-driven Universal Profession Mission (future roles)
        const activeUnivMission = stateRefs.current.careerState.activeMission;
        if (
          activeUnivMission &&
          activeUnivMission.status === 'active' &&
          activeUnivMission.professionId !== 'pizza_courier' &&
          activeUnivMission.professionId !== 'taxi_driver' &&
          !stateRefs.current.careerState.activeTransitShift &&
          !stateRefs.current.careerState.activeTaxiOrder
        ) {
          const completionRadius =
            PROFESSION_TEMPLATE_CONFIGS[activeUnivMission.professionId]?.completionRadiusM ?? 14;
          const uTick = tickUniversalMission(
            activeUnivMission,
            sim.worldX,
            sim.worldZ,
            dt,
            completionRadius
          );
          if (uTick.completed) {
            const jobForReplay = buildJobFromMission(uTick.nextMission);
            const nextCareer = recordCompletedMissionInCareer(
              stateRefs.current.careerState,
              uTick.nextMission,
              uTick.nextMission.reward,
              96
            );
            const saved = saveManager.update(
              (d) => {
                d.careerState = nextCareer;
                d.tuningCredits = Math.max(
                  0,
                  Math.round((d.tuningCredits + uTick.nextMission.reward.moneyCredits) * 100) / 100
                );
              },
              true,
              'career_mission_completed'
            );
            saveManager.upsertMissionAutosaveSlot(
              `${getProfessionById(uTick.nextMission.professionId).shortTitle}: ${uTick.nextMission.title}`,
              saved
            );
            stateRefs.current.careerState = nextCareer;
            lastSyncedCareerRef.current = nextCareer;
            setCareerState(nextCareer);
            setTuningCredits(saved.tuningCredits);
            const profMeta = getProfessionById(uTick.nextMission.professionId);
            stateRefs.current.isUniversalResultOpen = true;
            setUniversalMissionResult({
              success: true,
              professionId: uTick.nextMission.professionId,
              professionTitle: profMeta.title,
              title: uTick.nextMission.title,
              customerName: uTick.nextMission.customerNpc.name,
              destinationLabel: uTick.nextMission.destinationLocation.label,
              moneyCredits: uTick.nextMission.reward.moneyCredits,
              professionXp: uTick.nextMission.reward.professionXp,
              reputationDelta: uTick.nextMission.reward.reputationDelta,
              newLevel: nextCareer.progressByProfession[uTick.nextMission.professionId].level,
              jobForReplay,
            });
            audio.playUnlockFanfare();
          } else if (uTick.failed) {
            const jobForReplay = buildJobFromMission(uTick.nextMission);
            const nextCareer = recordFailedMissionInCareer(
              stateRefs.current.careerState,
              uTick.nextMission,
              uTick.failReason || 'Таймер задания истёк'
            );
            saveManager.update(
              (d) => {
                d.careerState = nextCareer;
              },
              true,
              'career_mission_failed'
            );
            stateRefs.current.careerState = nextCareer;
            lastSyncedCareerRef.current = nextCareer;
            setCareerState(nextCareer);
            const profMeta = getProfessionById(uTick.nextMission.professionId);
            stateRefs.current.isUniversalResultOpen = true;
            setUniversalMissionResult({
              success: false,
              professionId: uTick.nextMission.professionId,
              professionTitle: profMeta.title,
              title: uTick.nextMission.title,
              customerName: uTick.nextMission.customerNpc.name,
              destinationLabel: uTick.nextMission.destinationLocation.label,
              failReason: uTick.failReason,
              moneyCredits: 0,
              professionXp: 0,
              reputationDelta: -8,
              newLevel: nextCareer.progressByProfession[uTick.nextMission.professionId].level,
              jobForReplay,
            });
            audio.playCrash();
          } else {
            stateRefs.current.careerState = {
              ...stateRefs.current.careerState,
              activeMission: uTick.nextMission,
              updatedAt: Date.now(),
            };
          }
        }

        // Dynamic GPS Waypoint Arrival (+600 Bonus & Next District Route)
        const pizzaTarget = getActivePizzaTargetWorld(stateRefs.current.pizzaState);
        if (
          pizzaTarget &&
          !pizzaCutsceneRunning &&
          stateRefs.current.playerLocation === 'street'
        ) {
          const distToPizza = Math.hypot(
            pizzaTarget.worldX - sim.worldX,
            pizzaTarget.worldZ - sim.worldZ
          );
          ensurePizzaBeaconRig().update(
            true,
            pizzaTarget.worldX,
            pizzaTarget.worldZ,
            '#fb923c',
            distToPizza <= 34,
            elapsed
          );
        } else if (pizzaBeaconRig) {
          pizzaBeaconRig.group.visible = false;
        }
        const univMissionForGps =
          stateRefs.current.careerState.activeMission &&
          stateRefs.current.careerState.activeMission.status === 'active' &&
          stateRefs.current.careerState.activeMission.professionId !== 'pizza_courier' &&
          stateRefs.current.careerState.activeMission.professionId !== 'taxi_driver' &&
          !stateRefs.current.careerState.activeTransitShift &&
          !stateRefs.current.careerState.activeTaxiOrder
            ? stateRefs.current.careerState.activeMission
            : null;
        const missionWaypointCoord = getActiveMissionTargetCoord(stateRefs.current.missionState);
        if (pizzaTarget) {
          sim.gpsTargetIx = Math.round(pizzaTarget.worldX / CITY_BLOCK_PITCH);
          sim.gpsTargetIz = Math.round(pizzaTarget.worldZ / CITY_BLOCK_PITCH);
        } else if (univMissionForGps) {
          sim.gpsTargetIx = Math.round(
            univMissionForGps.destinationLocation.worldX / CITY_BLOCK_PITCH
          );
          sim.gpsTargetIz = Math.round(
            univMissionForGps.destinationLocation.worldZ / CITY_BLOCK_PITCH
          );
        } else if (missionWaypointCoord) {
          sim.gpsTargetIx = missionWaypointCoord.ix;
          sim.gpsTargetIz = missionWaypointCoord.iz;
        } else {
          const wpX = sim.gpsTargetIx * CITY_BLOCK_PITCH;
          const wpZ = sim.gpsTargetIz * CITY_BLOCK_PITCH;
          if (Math.hypot(wpX - sim.worldX, wpZ - sim.worldZ) < 28) {
            const pts = Math.round(600 * sim.combo * prestigeMult);
            sim.score += pts;
            sim.nitro = Math.min(100, sim.nitro + 22);
            sim.gpsStepSeed += 1;
            const nextWp = pickNextGpsTarget(sim.gpsTargetIx, sim.gpsTargetIz, sim.gpsStepSeed);
            sim.gpsTargetIx = nextWp.ix;
            sim.gpsTargetIz = nextWp.iz;
            audio.playOrbPickup(false);
            showPopup(
              `ТОЧКА GPS: ${getDistrictName(wpX, wpZ).toUpperCase()}`,
              'cyan',
              `+${pts} ОЧКОВ · НОВЫЙ МАРШРУТ ПОСТРОЕН`
            );
          }
        }

        // Live Distance-Based Bike Unlocks
        if (Math.floor(sim.distance) > stateRefs.current.bestDistance) {
          const prevBest = stateRefs.current.bestDistance;
          const nextBest = Math.floor(sim.distance);
          stateRefs.current.bestDistance = nextBest;

          for (const bId of BIKE_ORDER) {
            const unlockAt = BIKE_SPECS[bId].unlockDistance;
            if (unlockAt > 0 && prevBest < unlockAt && nextBest >= unlockAt) {
              audio.playUnlockFanfare();
              showPopup(
                `ОТКРЫТ В ГАРАЖЕ: ${BIKE_SPECS[bId].name.toUpperCase()}`,
                'amber',
                `РЕКОРД ДИСТАНЦИИ ${unlockAt} М`
              );
              saveManager.update(
                (d) => {
                  d.bestDistance = nextBest;
                },
                true,
                'bike_unlocked'
              );
            }
          }
        }

        if (sim.comboTimer > 0) {
          sim.comboTimer = Math.max(0, sim.comboTimer - dt);
          if (sim.comboTimer === 0) sim.combo = 1.0;
        }
        if (sim.combo > sim.maxComboAchieved) sim.maxComboAchieved = sim.combo;

        sim.crashCooldown = Math.max(0, sim.crashCooldown - dt);

        // 4. 2D Multi-Axis Neon Drift 3D Traffic, Service Bays, Route Terminals, Marshrutka Stops & Roadside ГАИ Posts!
        const blinkerOn = Math.sin(elapsed * 14) > 0;
        const busStopZones = envRig.urbanLife.busStopZones;
        const marshrutkaStopZones = envRig.urbanLife.marshrutkaStopZones;
        const gaiZones = envRig.urbanLife.gaiCheckpointZones;
        for (let gIdx = 0; gIdx < gaiZones.length; gIdx++) {
          const gz = gaiZones[gIdx];
          gz.cooldownTimer = Math.max(0, gz.cooldownTimer - dt);
          if (gz.inspectedCarUid !== 0) {
            const stillInspecting = traffic.some(
              (tc) =>
                tc.vehicleUid === gz.inspectedCarUid &&
                tc.isGaiInspection &&
                tc.servicePhase !== 'none'
            );
            if (!stillInspecting) {
              gz.inspectedCarUid = 0;
              gz.inspectionProgress01 = 0;
            }
          }
        }
        if (
          Number.isNaN(lastServiceBayX) ||
          Math.hypot(sim.worldX - lastServiceBayX, sim.worldZ - lastServiceBayZ) > 28
        ) {
          cachedServiceBays = getNearbyServiceBayTargets(sim.worldX, sim.worldZ, 305);
          cachedRadarPois = getNearbyRadarVenuePois(sim.worldX, sim.worldZ, 310);
          lastServiceBayX = sim.worldX;
          lastServiceBayZ = sim.worldZ;
        }

        for (let i = 0; i < traffic.length; i++) {
          const car = traffic[i];
          if (sim.activeRaceState && !isTrafficSlotActiveInRace(i, sim.activeRaceState.difficulty)) {
            car.group.visible = false;
            continue;
          }
          car.nearMissCooldown = Math.max(0, car.nearMissCooldown - dt);
          car.passByCooldown = Math.max(0, car.passByCooldown - dt);

          let targetCarSpeed = car.baseSpeed;

          if (car.servicePhase !== 'none') {
            if (car.servicePhase === 'pulling_in') {
              car.signalDir = 1;
              targetCarSpeed = 20;
            } else if (car.servicePhase === 'docked') {
              car.signalDir = 1;
              targetCarSpeed = 0;
            } else {
              car.signalDir = -1;
              targetCarSpeed = 24;
              if (car.serviceProgress < 0.16) {
                for (let k = 0; k < traffic.length; k++) {
                  const other = traffic[k];
                  if (
                    other !== car &&
                    other.servicePhase === 'none' &&
                    other.axis === car.axis &&
                    other.gridLine === car.gridLine &&
                    other.travelSign === car.travelSign &&
                    other.laneOffset > 7.0
                  ) {
                    const relAlong = (car.serviceExitAlong - other.alongCoord) * car.travelSign;
                    if (relAlong > -12 && relAlong < 22) {
                      targetCarSpeed = 0;
                      break;
                    }
                  }
                }
              }
            }
          } else if (car.turnPhase === 'turning') {
            // Smooth cornering speed & active blinker along G1 quadratic Bézier arc
            targetCarSpeed = car.isHeavyTransit ? 22 : car.turnDir === 1 ? 27 : 33;
            car.signalDir = car.turnDir;
          } else {
            // A0. Service Fleet Pull-Ins: Fire Trucks -> Fire Stations, Police -> Precincts,
            // Ambulances -> Houses & Hospitals, Taxis -> Taxi Depots / Airports / Rail / Malls, Buses -> Bus Terminals!
            if (
              car.turnPhase === 'none' &&
              car.convoyId === 0 &&
              (car.kind === 'fire_truck' ||
                car.kind === 'police_car' ||
                car.kind === 'ambulance' ||
                car.kind === 'taxi' ||
                car.kind === 'taxi_econ' ||
                car.kind === 'taxi_biz' ||
                car.kind === 'city_bus' ||
                car.kind === 'school_bus' ||
                car.kind === 'gazelle_marshrutka')
            ) {
              for (let sIdx = 0; sIdx < cachedServiceBays.length; sIdx++) {
                const bay = cachedServiceBays[sIdx];
                const matchesServiceRole =
                  bay.role === car.kind ||
                  (bay.role === 'taxi' &&
                    (car.kind === 'taxi' ||
                      car.kind === 'taxi_econ' ||
                      car.kind === 'taxi_biz')) ||
                  (bay.role === 'city_bus' &&
                    (car.kind === 'city_bus' ||
                      car.kind === 'school_bus' ||
                      car.kind === 'gazelle_marshrutka'));
                if (
                  !matchesServiceRole ||
                  bay.axis !== car.axis ||
                  bay.gridLine !== car.gridLine ||
                  bay.travelSign !== car.travelSign ||
                  car.lastServiceZoneKey === bay.zoneKey
                ) {
                  continue;
                }
                const distEntry = (bay.entryAlong - car.alongCoord) * car.travelSign;
                if (distEntry > 20 && distEntry < 68 && car.laneIndex < 2 && car.signalDir === 0) {
                  const candIdx = car.laneIndex + 1;
                  const candOffset = RIGHT_SIDE_LANES[candIdx];
                  const laneBusy = traffic.some(
                    (other) =>
                      other !== car &&
                      other.servicePhase === 'none' &&
                      other.axis === car.axis &&
                      other.gridLine === car.gridLine &&
                      other.travelSign === car.travelSign &&
                      Math.abs(other.laneOffset - candOffset) < 2.2 &&
                      Math.abs(other.alongCoord - car.alongCoord) < 20
                  );
                  if (!laneBusy) {
                    car.signalDir = 1;
                    car.signalTimer = 0.45;
                    car.targetLaneIndex = candIdx;
                    car.targetLaneOffset = candOffset;
                  }
                  break;
                }
                if (distEntry >= 0.5 && distEntry <= 18.0 && car.laneIndex === 2) {
                  const bayOccupied = traffic.some(
                    (other) => other !== car && other.activeServiceZoneKey === bay.zoneKey
                  );
                  if (!bayOccupied) {
                    let exitCx = 0;
                    let exitCz = 0;
                    let exitTx = 0;
                    let exitTz = -1;
                    if (bay.axis === 'ns') {
                      const ev = evalNsRoadAtZ(bay.gridLine, bay.exitAlong);
                      exitCx = ev.centerX;
                      exitCz = bay.exitAlong;
                      const rawTx = ev.dxdz * bay.travelSign;
                      const rawTz = 1 * bay.travelSign;
                      const len = Math.hypot(rawTx, rawTz) || 1;
                      exitTx = rawTx / len;
                      exitTz = rawTz / len;
                    } else {
                      const ev = evalEwRoadAtX(bay.gridLine, bay.exitAlong);
                      exitCx = bay.exitAlong;
                      exitCz = ev.centerZ;
                      const rawTx = 1 * bay.travelSign;
                      const rawTz = ev.dzdx * bay.travelSign;
                      const len = Math.hypot(rawTx, rawTz) || 1;
                      exitTx = rawTx / len;
                      exitTz = rawTz / len;
                    }
                    const exitRx = -exitTz;
                    const exitRz = exitTx;

                    car.serviceStartX = car.worldX;
                    car.serviceStartZ = car.worldZ;
                    car.serviceDockX = bay.dockWorldX;
                    car.serviceDockZ = bay.dockWorldZ;
                    car.serviceDockYaw = bay.dockYaw;
                    car.serviceExitX = exitCx + exitRx * 9.2;
                    car.serviceExitZ = exitCz + exitRz * 9.2;
                    car.serviceExitAlong = bay.exitAlong;
                    car.servicePhase = 'pulling_in';
                    car.serviceProgress = 0;
                    car.serviceTimer = 6.5;
                    car.activeServiceZoneKey = bay.zoneKey;
                    car.lastServiceZoneKey = bay.zoneKey;
                    car.signalDir = 1;
                    car.signalTimer = 0;
                    targetCarSpeed = 20;
                  }
                  break;
                }
              }
            }

            // A0b. Numbered Route Multi-Leg Corner Turns & Terminal Turnaround ("Конечная А ◄► Конечная Б")!
            if (
              car.servicePhase === 'none' &&
              car.turnPhase === 'none' &&
              car.transitRouteId
            ) {
              const routeDef = getTransitRouteById(car.transitRouteId);
              if (routeDef) {
                const routeLegs = routeDef.legs;
                const matchedCurLeg =
                  routeLegs && routeLegs.length > 0
                    ? routeLegs[Math.max(0, Math.min(routeLegs.length - 1, car.routeLegIndex ?? 0))]
                    : null;
                if (
                  routeLegs &&
                  matchedCurLeg &&
                  car.axis === matchedCurLeg.axis &&
                  car.gridLine === matchedCurLeg.gridLine
                ) {
                  const legIdx = Math.max(0, Math.min(routeLegs.length - 1, car.routeLegIndex ?? 0));
                  const legDir: 1 | -1 = car.routeDir === -1 ? -1 : 1;
                  const nextLegIdx = legIdx + legDir;
                  const legEndAlong = legDir === 1 ? matchedCurLeg.endAlong : matchedCurLeg.startAlong;
                  const distToLegEnd = (legEndAlong - car.alongCoord) * car.travelSign;

                  if (nextLegIdx >= 0 && nextLegIdx < routeLegs.length) {
                    const nextLeg = routeLegs[nextLegIdx];
                    if (nextLeg.axis === matchedCurLeg.axis && nextLeg.gridLine === matchedCurLeg.gridLine) {
                      if (distToLegEnd <= 10) {
                        car.routeLegIndex = nextLegIdx;
                      }
                    } else {
                      const nextTravelSign = (nextLeg.travelSign * legDir) as -1 | 1;
                      const f0x = matchedCurLeg.axis === 'ew' ? car.travelSign : 0;
                      const f0z = matchedCurLeg.axis === 'ns' ? car.travelSign : 0;
                      const r0x = -f0z;
                      const r0z = f0x;
                      const f1x = nextLeg.axis === 'ew' ? nextTravelSign : 0;
                      const f1z = nextLeg.axis === 'ns' ? nextTravelSign : 0;
                      const r1x = -f1z;
                      const r1z = f1x;
                      const tDir: -1 | 1 = f1x * r0x + f1z * r0z >= 0 ? 1 : -1;
                      const onTram = hasTramLine(matchedCurLeg.axis, matchedCurLeg.gridLine);
                      const desiredTurnLane = tDir === 1 ? 2 : onTram ? 1 : 0;

                      if (
                        distToLegEnd > 22 &&
                        distToLegEnd < 78 &&
                        car.laneIndex !== desiredTurnLane &&
                        car.signalDir === 0
                      ) {
                        const stepDir: -1 | 1 = desiredTurnLane > car.laneIndex ? 1 : -1;
                        const candIdx = car.laneIndex + stepDir;
                        car.signalDir = stepDir;
                        car.signalTimer = 0.25;
                        car.targetLaneIndex = candIdx;
                        car.targetLaneOffset = RIGHT_SIDE_LANES[candIdx];
                      }

                      const interIx =
                        matchedCurLeg.axis === 'ns'
                          ? matchedCurLeg.gridLine
                          : Math.round(legEndAlong / CITY_BLOCK_PITCH);
                      const interIz =
                        matchedCurLeg.axis === 'ns'
                          ? Math.round(legEndAlong / CITY_BLOCK_PITCH)
                          : matchedCurLeg.gridLine;
                      const interKey = `${interIx},${interIz}`;

                      if (distToLegEnd > 14 && distToLegEnd <= 46 && car.lastTurnedInterKey !== interKey) {
                        car.lastTurnedInterKey = interKey;
                        const interX = interIx * CITY_BLOCK_PITCH;
                        const interZ = interIz * CITY_BLOCK_PITCH;
                        const dClear = 18.5;
                        const inLaneL = car.laneOffset;
                        const outLaneIdx = hasTramLine(nextLeg.axis, nextLeg.gridLine)
                          ? Math.max(1, car.laneIndex)
                          : car.laneIndex;
                        const outLaneL = RIGHT_SIDE_LANES[outLaneIdx];

                        const sX = interX - f0x * dClear + r0x * inLaneL;
                        const sZ = interZ - f0z * dClear + r0z * inLaneL;
                        const eX = interX + f1x * dClear + r1x * outLaneL;
                        const eZ = interZ + f1z * dClear + r1z * outLaneL;
                        const cX = interX + r0x * inLaneL + r1x * outLaneL;
                        const cZ = interZ + r0z * inLaneL + r1z * outLaneL;

                        car.turnPhase = 'approaching';
                        car.turnDir = tDir;
                        car.turnInterIx = interIx;
                        car.turnInterIz = interIz;
                        car.turnProgress = 0;
                        car.turnStartX = sX;
                        car.turnStartZ = sZ;
                        car.turnCtrlX = cX;
                        car.turnCtrlZ = cZ;
                        car.turnEndX = eX;
                        car.turnEndZ = eZ;
                        car.turnArcLength = Math.max(8, Math.hypot(cX - sX, cZ - sZ) * 1.54);
                        car.turnTargetAxis = nextLeg.axis;
                        car.turnTargetGridLine = nextLeg.gridLine;
                        car.turnTargetTravelSign = nextTravelSign;
                        car.turnTargetAlong = nextLeg.axis === 'ns' ? eZ : eX;
                        car.signalDir = tDir;
                        car.signalTimer = 99;
                        car.targetLaneIndex = outLaneIdx;
                        car.targetLaneOffset = outLaneL;
                      }
                    }
                  } else {
                    const targetTermAlong = legEndAlong;
                    const distToTerm = distToLegEnd;
                    if (distToTerm > 18 && distToTerm < 74 && car.laneIndex < 2 && car.signalDir === 0) {
                      const candIdx = car.laneIndex + 1;
                      const candOffset = RIGHT_SIDE_LANES[candIdx];
                      car.signalDir = 1;
                      car.signalTimer = 0.35;
                      car.targetLaneIndex = candIdx;
                      car.targetLaneOffset = candOffset;
                    } else if (distToTerm <= 18.0) {
                      let dockCx = 0;
                      let dockCz = 0;
                      let dockTx = 0;
                      let dockTz = -1;
                      if (car.axis === 'ns') {
                        const ev = evalNsRoadAtZ(car.gridLine, targetTermAlong);
                        dockCx = ev.centerX;
                        dockCz = targetTermAlong;
                        const rawTx = ev.dxdz * car.travelSign;
                        const rawTz = 1 * car.travelSign;
                        const len = Math.hypot(rawTx, rawTz) || 1;
                        dockTx = rawTx / len;
                        dockTz = rawTz / len;
                      } else {
                        const ev = evalEwRoadAtX(car.gridLine, targetTermAlong);
                        dockCx = targetTermAlong;
                        dockCz = ev.centerZ;
                        const rawTx = 1 * car.travelSign;
                        const rawTz = ev.dzdx * car.travelSign;
                        const len = Math.hypot(rawTx, rawTz) || 1;
                        dockTx = rawTx / len;
                        dockTz = rawTz / len;
                      }
                      const dockRx = -dockTz;
                      const dockRz = dockTx;

                      const retSign = (-car.travelSign) as -1 | 1;
                      const exitAlong = targetTermAlong + retSign * 24;
                      let retCx = 0;
                      let retCz = 0;
                      let retTx = 0;
                      let retTz = -1;
                      if (car.axis === 'ns') {
                        const evRet = evalNsRoadAtZ(car.gridLine, exitAlong);
                        retCx = evRet.centerX;
                        retCz = exitAlong;
                        const rawTx = evRet.dxdz * retSign;
                        const rawTz = 1 * retSign;
                        const len = Math.hypot(rawTx, rawTz) || 1;
                        retTx = rawTx / len;
                        retTz = rawTz / len;
                      } else {
                        const evRet = evalEwRoadAtX(car.gridLine, exitAlong);
                        retCx = exitAlong;
                        retCz = evRet.centerZ;
                        const rawTx = 1 * retSign;
                        const rawTz = evRet.dzdx * retSign;
                        const len = Math.hypot(rawTx, rawTz) || 1;
                        retTx = rawTx / len;
                        retTz = rawTz / len;
                      }
                      const retRx = -retTz;
                      const retRz = retTx;

                      car.serviceStartX = car.worldX;
                      car.serviceStartZ = car.worldZ;
                      car.serviceDockX = dockCx + dockRx * 11.2;
                      car.serviceDockZ = dockCz + dockRz * 11.2;
                      car.serviceDockYaw = Math.atan2(dockTx, dockTz);
                      car.serviceExitX = retCx + retRx * 9.2;
                      car.serviceExitZ = retCz + retRz * 9.2;
                      car.serviceExitAlong = exitAlong;
                      car.servicePhase = 'pulling_in';
                      car.serviceProgress = 0;
                      car.serviceTimer = 5.0;
                      car.isTerminalTurnaround = true;
                      car.isGaiInspection = false;
                      car.activeServiceZoneKey = `term:${car.axis}:${car.gridLine}:${Math.round(targetTermAlong)}`;
                      car.signalDir = 1;
                      car.signalTimer = 0;
                      targetCarSpeed = 20;
                    }
                  }
                } else {
                  const termBounds = getRouteTerminalBounds(
                    routeDef,
                    car.axis,
                    car.gridLine,
                    car.alongCoord
                  );
                  const targetTermAlong =
                    car.travelSign > 0 ? termBounds.maxAlong : termBounds.minAlong;
                  const distToTerm = (targetTermAlong - car.alongCoord) * car.travelSign;

                  if (distToTerm > 18 && distToTerm < 74 && car.laneIndex < 2 && car.signalDir === 0) {
                    const candIdx = car.laneIndex + 1;
                    const candOffset = RIGHT_SIDE_LANES[candIdx];
                    car.signalDir = 1;
                    car.signalTimer = 0.35;
                    car.targetLaneIndex = candIdx;
                    car.targetLaneOffset = candOffset;
                  } else if (distToTerm <= 18.0) {
                    let dockCx = 0;
                    let dockCz = 0;
                    let dockTx = 0;
                    let dockTz = -1;
                    if (car.axis === 'ns') {
                      const ev = evalNsRoadAtZ(car.gridLine, targetTermAlong);
                      dockCx = ev.centerX;
                      dockCz = targetTermAlong;
                      const rawTx = ev.dxdz * car.travelSign;
                      const rawTz = 1 * car.travelSign;
                      const len = Math.hypot(rawTx, rawTz) || 1;
                      dockTx = rawTx / len;
                      dockTz = rawTz / len;
                    } else {
                      const ev = evalEwRoadAtX(car.gridLine, targetTermAlong);
                      dockCx = targetTermAlong;
                      dockCz = ev.centerZ;
                      const rawTx = 1 * car.travelSign;
                      const rawTz = ev.dzdx * car.travelSign;
                      const len = Math.hypot(rawTx, rawTz) || 1;
                      dockTx = rawTx / len;
                      dockTz = rawTz / len;
                    }
                    const dockRx = -dockTz;
                    const dockRz = dockTx;

                    const retSign = (-car.travelSign) as -1 | 1;
                    const exitAlong = targetTermAlong + retSign * 24;
                    let retCx = 0;
                    let retCz = 0;
                    let retTx = 0;
                    let retTz = -1;
                    if (car.axis === 'ns') {
                      const evRet = evalNsRoadAtZ(car.gridLine, exitAlong);
                      retCx = evRet.centerX;
                      retCz = exitAlong;
                      const rawTx = evRet.dxdz * retSign;
                      const rawTz = 1 * retSign;
                      const len = Math.hypot(rawTx, rawTz) || 1;
                      retTx = rawTx / len;
                      retTz = rawTz / len;
                    } else {
                      const evRet = evalEwRoadAtX(car.gridLine, exitAlong);
                      retCx = exitAlong;
                      retCz = evRet.centerZ;
                      const rawTx = 1 * retSign;
                      const rawTz = evRet.dzdx * retSign;
                      const len = Math.hypot(rawTx, rawTz) || 1;
                      retTx = rawTx / len;
                      retTz = rawTz / len;
                    }
                    const retRx = -retTz;
                    const retRz = retTx;

                    car.serviceStartX = car.worldX;
                    car.serviceStartZ = car.worldZ;
                    car.serviceDockX = dockCx + dockRx * 11.2;
                    car.serviceDockZ = dockCz + dockRz * 11.2;
                    car.serviceDockYaw = Math.atan2(dockTx, dockTz);
                    car.serviceExitX = retCx + retRx * 9.2;
                    car.serviceExitZ = retCz + retRz * 9.2;
                    car.serviceExitAlong = exitAlong;
                    car.servicePhase = 'pulling_in';
                    car.serviceProgress = 0;
                    car.serviceTimer = 5.0;
                    car.isTerminalTurnaround = true;
                    car.isGaiInspection = false;
                    car.activeServiceZoneKey = `term:${car.axis}:${car.gridLine}:${Math.round(targetTermAlong)}`;
                    car.signalDir = 1;
                    car.signalTimer = 0;
                    targetCarSpeed = 20;
                  }
                }
              }
            }

            // A0c. Roadside ГАИ / ДПС Checkpoint Stop & Document Inspection (ONLY NPC stream cars — never stops player!)
            if (
              car.servicePhase === 'none' &&
              car.turnPhase === 'none' &&
              car.convoyId === 0 &&
              !car.isEmergency &&
              !car.isHeavyTransit &&
              !car.transitRouteId &&
              car.kind !== 'cyber_moto' &&
              car.kind !== 'atv_quad'
            ) {
              for (let gIdx = 0; gIdx < gaiZones.length; gIdx++) {
                const gz = gaiZones[gIdx];
                if (
                  !gz.active ||
                  gz.inspectedCarUid !== 0 ||
                  gz.cooldownTimer > 0 ||
                  gz.axis !== car.axis ||
                  gz.gridLine !== car.gridLine ||
                  gz.travelSign !== car.travelSign ||
                  car.lastServiceZoneKey === gz.key
                ) {
                  continue;
                }
                const distGai = (gz.entryAlong - car.alongCoord) * car.travelSign;
                if (distGai > 20 && distGai < 66 && car.laneIndex === 1 && car.signalDir === 0) {
                  const candOffset = RIGHT_SIDE_LANES[2];
                  const laneBusy = traffic.some(
                    (other) =>
                      other !== car &&
                      other.servicePhase === 'none' &&
                      other.axis === car.axis &&
                      other.gridLine === car.gridLine &&
                      other.travelSign === car.travelSign &&
                      Math.abs(other.laneOffset - candOffset) < 2.2 &&
                      Math.abs(other.alongCoord - car.alongCoord) < 20
                  );
                  if (!laneBusy) {
                    car.signalDir = 1;
                    car.signalTimer = 0.4;
                    car.targetLaneIndex = 2;
                    car.targetLaneOffset = candOffset;
                  }
                  break;
                }
                if (distGai >= 0.5 && distGai <= 18.0 && car.laneIndex === 2) {
                  let exitCx = 0;
                  let exitCz = 0;
                  let exitTx = 0;
                  let exitTz = -1;
                  if (gz.axis === 'ns') {
                    const ev = evalNsRoadAtZ(gz.gridLine, gz.exitAlong);
                    exitCx = ev.centerX;
                    exitCz = gz.exitAlong;
                    const rawTx = ev.dxdz * gz.travelSign;
                    const rawTz = 1 * gz.travelSign;
                    const len = Math.hypot(rawTx, rawTz) || 1;
                    exitTx = rawTx / len;
                    exitTz = rawTz / len;
                  } else {
                    const ev = evalEwRoadAtX(gz.gridLine, gz.exitAlong);
                    exitCx = gz.exitAlong;
                    exitCz = ev.centerZ;
                    const rawTx = 1 * gz.travelSign;
                    const rawTz = ev.dzdx * gz.travelSign;
                    const len = Math.hypot(rawTx, rawTz) || 1;
                    exitTx = rawTx / len;
                    exitTz = rawTz / len;
                  }
                  const exitRx = -exitTz;
                  const exitRz = exitTx;

                  gz.inspectedCarUid = car.vehicleUid;
                  gz.inspectionProgress01 = 0.06;

                  car.serviceStartX = car.worldX;
                  car.serviceStartZ = car.worldZ;
                  car.serviceDockX = gz.dockWorldX;
                  car.serviceDockZ = gz.dockWorldZ;
                  car.serviceDockYaw = gz.dockYaw;
                  car.serviceExitX = exitCx + exitRx * 9.2;
                  car.serviceExitZ = exitCz + exitRz * 9.2;
                  car.serviceExitAlong = gz.exitAlong;
                  car.servicePhase = 'pulling_in';
                  car.serviceProgress = 0;
                  car.serviceTimer = 7.2;
                  car.isGaiInspection = true;
                  car.isTerminalTurnaround = false;
                  car.activeServiceZoneKey = gz.key;
                  car.lastServiceZoneKey = gz.key;
                  car.signalDir = 1;
                  car.signalTimer = 0;
                  targetCarSpeed = 18;
                  break;
                }
              }
            }

            if (car.servicePhase === 'none') {
              // A. Check upcoming signalized intersection stop-line & evaluate left/right turns
              const nextGrid =
                car.travelSign > 0
                  ? Math.ceil((car.alongCoord + 19) / CITY_BLOCK_PITCH)
                  : Math.floor((car.alongCoord - 19) / CITY_BLOCK_PITCH);
              const interCenterAlong = nextGrid * CITY_BLOCK_PITCH;
              const stopLineCoord = interCenterAlong - car.travelSign * 20.5;
              const distToStop = (stopLineCoord - car.alongCoord) * car.travelSign;
              const interIx = car.axis === 'ns' ? car.gridLine : nextGrid;
              const interIz = car.axis === 'ns' ? nextGrid : car.gridLine;
              const sig = getIntersectionLightState(interIx, interIz, car.axis, elapsed);
              const onTramStreet = hasTramLine(car.axis, car.gridLine);
              const leftTurnLaneIdx = onTramStreet ? 1 : 0;

              // Strictly keep all automobiles off dedicated tramway rails (lane 0 = 1.8m) on tram avenues!
              if (
                onTramStreet &&
                car.turnPhase === 'none' &&
                car.laneIndex === 0 &&
                car.signalDir === 0
              ) {
                car.signalDir = 1;
                car.signalTimer = 0;
                car.targetLaneIndex = 1;
                car.targetLaneOffset = RIGHT_SIDE_LANES[1];
              }

              // Decide once per intersection approach whether outer-lane (right) or inner legal lane (left) vehicle turns
              if (
                car.turnPhase === 'none' &&
                car.convoyId === 0 &&
                !car.isEmergency &&
                !car.transitRouteId &&
                car.kind !== 'trolleybus' &&
                car.kind !== 'wedding_limo' &&
                car.signalDir === 0 &&
                (car.laneIndex === 2 || car.laneIndex === leftTurnLaneIdx) &&
                distToStop > 15 &&
                distToStop < 45
              ) {
                const interKey = `${interIx},${interIz}`;
                if (car.lastTurnedInterKey !== interKey) {
                  car.lastTurnedInterKey = interKey;
                  const turnChance = car.isHeavyTransit ? 0.22 : 0.38;
                  if (Math.random() < turnChance) {
                    const tDir: -1 | 1 = car.laneIndex === 2 ? 1 : -1;
                    const interX = interIx * CITY_BLOCK_PITCH;
                    const interZ = interIz * CITY_BLOCK_PITCH;
                    const f0x = car.axis === 'ew' ? car.travelSign : 0;
                    const f0z = car.axis === 'ns' ? car.travelSign : 0;
                    const r0x = -f0z;
                    const r0z = f0x;
                    const f1x = tDir * r0x;
                    const f1z = tDir * r0z;
                    const r1x = -f1z;
                    const r1z = f1x;
                    const dClear = 18.5;
                    const inLaneL = car.laneOffset;
                    const targetAxis = car.axis === 'ns' ? 'ew' : 'ns';
                    const targetGrid = targetAxis === 'ns' ? interIx : interIz;
                    const targetSign: -1 | 1 = (targetAxis === 'ns' ? f1z : f1x) >= 0 ? 1 : -1;
                    // Never turn onto tramway rails (lane 0) on target street!
                    const outLaneIdx = hasTramLine(targetAxis, targetGrid)
                      ? Math.max(1, car.laneIndex)
                      : car.laneIndex;
                    const outLaneL = RIGHT_SIDE_LANES[outLaneIdx];

                    const sX = interX - f0x * dClear + r0x * inLaneL;
                    const sZ = interZ - f0z * dClear + r0z * inLaneL;
                    const eX = interX + f1x * dClear + r1x * outLaneL;
                    const eZ = interZ + f1z * dClear + r1z * outLaneL;
                    const cX = interX + r0x * inLaneL + r1x * outLaneL;
                    const cZ = interZ + r0z * inLaneL + r1z * outLaneL;

                    car.turnPhase = 'approaching';
                    car.turnDir = tDir;
                    car.turnInterIx = interIx;
                    car.turnInterIz = interIz;
                    car.turnProgress = 0;
                    car.turnStartX = sX;
                    car.turnStartZ = sZ;
                    car.turnCtrlX = cX;
                    car.turnCtrlZ = cZ;
                    car.turnEndX = eX;
                    car.turnEndZ = eZ;
                    car.turnArcLength = Math.max(8, Math.hypot(cX - sX, cZ - sZ) * 1.54);
                    car.turnTargetAxis = targetAxis;
                    car.turnTargetGridLine = targetGrid;
                    car.turnTargetTravelSign = targetSign;
                    car.turnTargetAlong = targetAxis === 'ns' ? eZ : eX;
                    car.signalDir = tDir;
                    car.signalTimer = 99;
                    car.targetLaneIndex = outLaneIdx;
                    car.targetLaneOffset = outLaneL;
                  }
                }
              }

              // Mayor Motorcade Formation Pacing & Green-Light Follow-Through (3 black G-Wagens + Mayor Limousine)
              let convoyFollowThrough = false;
              if (car.convoyId > 0 && car.convoyRole !== 'lead') {
                for (let mIdx = 0; mIdx < traffic.length; mIdx++) {
                  const leadCar = traffic[mIdx];
                  if (
                    leadCar.convoyId === car.convoyId &&
                    leadCar.convoyRole === 'lead' &&
                    leadCar.axis === car.axis &&
                    leadCar.gridLine === car.gridLine &&
                    leadCar.travelSign === car.travelSign
                  ) {
                    const leadDistToStop = (stopLineCoord - leadCar.alongCoord) * car.travelSign;
                    if (leadDistToStop <= 0.4) {
                      convoyFollowThrough = true;
                    }
                    const desiredAlong =
                      leadCar.alongCoord - leadCar.travelSign * car.convoyOffsetMeters;
                    const errAlong = (desiredAlong - car.alongCoord) * car.travelSign;
                    targetCarSpeed = Math.max(
                      0,
                      Math.min(leadCar.baseSpeed + 18, leadCar.speed + errAlong * 2.8)
                    );
                    break;
                  }
                }
              }

              if (!car.isEmergency && car.convoyId === 0 && !convoyFollowThrough && distToStop > 0.4 && distToStop < 38) {
                if (sig === 'red' || sig === 'yellow') {
                  const stopSpd = distToStop < 4.2 ? 0 : Math.min(car.baseSpeed, distToStop * 2.1);
                  if (stopSpd < targetCarSpeed) targetCarSpeed = stopSpd;
                }
              }

              if (car.turnPhase === 'approaching') {
                car.signalDir = car.turnDir;
                const entryAlong =
                  (car.axis === 'ns' ? car.turnInterIz : car.turnInterIx) * CITY_BLOCK_PITCH -
                  car.travelSign * 18.5;
                const distToEntry = (entryAlong - car.alongCoord) * car.travelSign;

                if (distToEntry < -8) {
                  car.turnPhase = 'none';
                  car.turnDir = 0;
                  car.signalDir = 0;
                  car.signalTimer = 0;
                } else {
                  const cornerApproachKmh = car.isHeavyTransit ? 22 : car.turnDir === 1 ? 26 : 32;
                  if (distToEntry < 34) {
                    targetCarSpeed = Math.min(
                      targetCarSpeed,
                      Math.max(cornerApproachKmh, distToEntry * 1.55)
                    );
                  }

                  // Left-turning vehicles yield to oncoming straight traffic entering the intersection
                  let oncomingBusy = false;
                  if (car.turnDir === -1 && distToEntry < 8) {
                    const interCenter =
                      (car.axis === 'ns' ? car.turnInterIz : car.turnInterIx) * CITY_BLOCK_PITCH;
                    for (let k = 0; k < traffic.length; k++) {
                      const onc = traffic[k];
                      if (
                        onc !== car &&
                        onc.turnPhase !== 'turning' &&
                        onc.servicePhase === 'none' &&
                        onc.axis === car.axis &&
                        onc.gridLine === car.gridLine &&
                        onc.travelSign === -car.travelSign &&
                        onc.speed > 8
                      ) {
                        const oncDist = (interCenter - onc.alongCoord) * onc.travelSign;
                        if (oncDist > -12 && oncDist < 34) {
                          oncomingBusy = true;
                          break;
                        }
                      }
                    }

                    // Also yield to any same-direction or oncoming City Tram approaching the intersection!
                    if (!oncomingBusy) {
                      const trams = envRig.urbanLife.tramVehicles;
                      for (let tIdx = 0; tIdx < trams.length; tIdx++) {
                        const tr = trams[tIdx];
                        if (tr.active && tr.axis === car.axis && tr.gridLine === car.gridLine) {
                          const trDist = (interCenter - tr.alongCoord) * tr.travelSign;
                          if (trDist > -16 && trDist < 42 && tr.speed > 4) {
                            oncomingBusy = true;
                            break;
                          }
                        }
                      }
                    }
                  }

                  if (oncomingBusy && distToEntry < 6.5) {
                    targetCarSpeed = 0;
                  } else if (
                    distToEntry <= 0.75 &&
                    (sig === 'green' || sig === 'blink_green' || distToStop <= 0.4)
                  ) {
                    car.turnPhase = 'turning';
                    car.turnProgress = 0;
                  }
                }
              }

              // A2. City buses & trolleybuses stop at Bus Stops; Gazelle marshrutkas stop at dedicated Marshrutka Stops!
              if (
                (car.kind === 'city_bus' ||
                  car.kind === 'trolleybus' ||
                  car.kind === 'gazelle_marshrutka') &&
                car.turnPhase === 'none' &&
                car.laneIndex === 2
              ) {
                const isMarsh = car.kind === 'gazelle_marshrutka';
                const stopPool = isMarsh ? marshrutkaStopZones : busStopZones;
                const dwellWindow = isMarsh ? 6.8 : 10.5;
                const fullStopWindow = isMarsh ? 5.0 : 8.0;
                for (let bIdx = 0; bIdx < stopPool.length; bIdx++) {
                  const bz = stopPool[bIdx];
                  if (
                    bz.active &&
                    bz.axis === car.axis &&
                    bz.gridLine === car.gridLine &&
                    bz.travelSign === car.travelSign
                  ) {
                    const distBus = (bz.alongCoord - car.alongCoord) * car.travelSign;
                    if (distBus > -3.5 && distBus < 34) {
                      const dwellPhase = (elapsed + Math.abs(bz.gridLine) * 7.3 + i * 2.1) % 24;
                      if (dwellPhase < dwellWindow) {
                        if (car.signalDir === 0) {
                          car.signalDir = 1;
                          car.signalTimer = 0.6;
                          car.targetLaneIndex = car.laneIndex;
                          car.targetLaneOffset = car.laneOffset;
                        }
                        const busStopSpd =
                          distBus < 3.2 && dwellPhase < fullStopWindow
                            ? 0
                            : Math.max(12, distBus * 1.35);
                        if (busStopSpd < targetCarSpeed) targetCarSpeed = busStopSpd;
                      }
                      break;
                    }
                  }
                }
              }

              // C. Occasional signaled lane changes on multi-lane avenues (away from intersections)
              car.laneChangeCooldown -= dt;
              if (
                car.turnPhase === 'none' &&
                car.convoyId === 0 &&
                car.kind !== 'trolleybus' &&
                !car.isHeavyTransit &&
                car.laneChangeCooldown <= 0 &&
                car.signalDir === 0 &&
                car.speed > 45 &&
                distToStop > 46
              ) {
                const dir: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
                const candIdx = car.laneIndex + dir;
                const minLegalLaneIdx = onTramStreet ? 1 : 0;
                if (candIdx >= minLegalLaneIdx && candIdx < RIGHT_SIDE_LANES.length) {
                  const candOffset = RIGHT_SIDE_LANES[candIdx];
                  const blocked = traffic.some(
                    (other) =>
                      other !== car &&
                      other.servicePhase === 'none' &&
                      other.axis === car.axis &&
                      other.gridLine === car.gridLine &&
                      other.travelSign === car.travelSign &&
                      Math.abs(other.laneOffset - candOffset) < 2.2 &&
                      Math.abs(other.alongCoord - car.alongCoord) < 24
                  );
                  if (!blocked) {
                    car.signalDir = dir;
                    car.signalTimer = 1.0;
                    car.targetLaneIndex = candIdx;
                    car.targetLaneOffset = candOffset;
                  }
                }
                car.laneChangeCooldown = 5.5 + Math.random() * 6;
              }

              // D. AI Traffic Avoidance around active Route Obstacles (roadworks, parked trucks, chicanes, accidents & speed bumps)
              if (
                sim.routeObstacleRig &&
                stateRefs.current.playerVehicleMode === 'marshrutka' &&
                car.turnPhase === 'none'
              ) {
                const aiObs = sim.routeObstacleRig.queryAiAvoidance(
                  car.axis,
                  car.gridLine,
                  car.travelSign,
                  car.alongCoord
                );
                if (aiObs.hasObstacleAhead) {
                  if (aiObs.isSpeedBump) {
                    const bumpSpd = aiObs.distMeters < 18 ? 24 : 36;
                    if (bumpSpd < targetCarSpeed) targetCarSpeed = bumpSpd;
                  } else {
                    const laneBlocked =
                      (car.laneIndex === 2 && aiObs.blockedOuterLane) ||
                      (car.laneIndex === 1 && aiObs.blockedMidLane);
                    if (laneBlocked) {
                      if (car.signalDir === 0) {
                        const minLegIdx = onTramStreet ? 1 : 0;
                        const candIdx =
                          car.laneIndex === 2
                            ? 1
                            : aiObs.blockedMidLane && minLegIdx === 0
                              ? 0
                              : car.laneIndex;
                        if (candIdx !== car.laneIndex && candIdx >= minLegIdx) {
                          const candOffset = RIGHT_SIDE_LANES[candIdx];
                          const busy = traffic.some(
                            (other) =>
                              other !== car &&
                              other.servicePhase === 'none' &&
                              other.axis === car.axis &&
                              other.gridLine === car.gridLine &&
                              other.travelSign === car.travelSign &&
                              Math.abs(other.laneOffset - candOffset) < 2.2 &&
                              Math.abs(other.alongCoord - car.alongCoord) < 18
                          );
                          if (!busy) {
                            car.signalDir = -1;
                            car.signalTimer = 0.2;
                            car.targetLaneIndex = candIdx;
                            car.targetLaneOffset = candOffset;
                          }
                        }
                      }
                      const cautionSpd =
                        aiObs.distMeters < 14 ? 8 : Math.min(34, aiObs.distMeters * 1.15);
                      if (cautionSpd < targetCarSpeed) targetCarSpeed = cautionSpd;
                    }
                  }
                }
              }
            }
          }

          // B. 2D Forward/Lateral Queueing behind slower/stopped/turning vehicles ahead
          if (car.servicePhase !== 'docked') {
            const myFwdX = Math.sin(car.headingYaw);
            const myFwdZ = Math.cos(car.headingYaw);
            const myRightX = Math.cos(car.headingYaw);
            const myRightZ = -Math.sin(car.headingYaw);

            for (let j = 0; j < traffic.length; j++) {
              if (i === j) continue;
              if (sim.activeRaceState && !isTrafficSlotActiveInRace(j, sim.activeRaceState.difficulty)) continue;
              const other = traffic[j];
              if (other.servicePhase === 'docked') continue;
              const odx = other.worldX - car.worldX;
              const odz = other.worldZ - car.worldZ;
              if (Math.abs(odx) > 28 || Math.abs(odz) > 28) continue;

              const lonDist = odx * myFwdX + odz * myFwdZ;
              if (lonDist <= 0) continue;
              const latDist = Math.abs(odx * myRightX + odz * myRightZ);

              const oFwdX = Math.sin(other.headingYaw);
              const oFwdZ = Math.cos(other.headingYaw);
              const alignDot = myFwdX * oFwdX + myFwdZ * oFwdZ;

              if (alignDot > 0.28 && latDist < car.halfWidth + other.halfWidth + 0.55) {
                const gap = lonDist - (car.halfLength + other.halfLength);
                const isSameConvoy = car.convoyId > 0 && car.convoyId === other.convoyId;
                if (isSameConvoy) {
                  if (gap < 4.2) {
                    const safeFollow = gap < 1.8 ? 0 : Math.min(other.speed + 2, gap * 12);
                    if (safeFollow < targetCarSpeed) targetCarSpeed = safeFollow;
                  }
                } else if (gap < 14.5) {
                  const safeFollow = gap < 2.5 ? 0 : Math.min(other.speed, gap * 3.6);
                  if (safeFollow < targetCarSpeed) targetCarSpeed = safeFollow;
                }
              } else if (
                other.turnPhase === 'turning' &&
                lonDist < car.halfLength + other.halfWidth + 8.0 &&
                latDist < car.halfWidth + other.halfLength + 1.6
              ) {
                const yieldSpd = lonDist < car.halfLength + other.halfWidth + 3.4 ? 0 : 18;
                if (yieldSpd < targetCarSpeed) targetCarSpeed = yieldSpd;
              }
            }

            // Mutual 2D intersection & rail clearance against active City Trams (cars NEVER drive through trams!)
            const trams = envRig.urbanLife.tramVehicles;
            for (let tIdx = 0; tIdx < trams.length; tIdx++) {
              const tr = trams[tIdx];
              if (!tr.active) continue;
              const tdx = tr.worldX - car.worldX;
              const tdz = tr.worldZ - car.worldZ;
              if (Math.abs(tdx) > 32 || Math.abs(tdz) > 32) continue;

              const lonDist = tdx * myFwdX + tdz * myFwdZ;
              if (lonDist <= 0) continue;
              const latDist = Math.abs(tdx * myRightX + tdz * myRightZ);
              const trFwdX = Math.sin(tr.headingYaw);
              const trFwdZ = Math.cos(tr.headingYaw);
              const alignAbs = Math.abs(myFwdX * trFwdX + myFwdZ * trFwdZ);
              const effHalfW = alignAbs > 0.7 ? tr.halfWidth : tr.halfLength;
              const effHalfL = alignAbs > 0.7 ? tr.halfLength : tr.halfWidth;

              if (latDist < car.halfWidth + effHalfW + 0.95) {
                const gap = lonDist - (car.halfLength + effHalfL);
                if (gap < 15.5) {
                  const safeYield = gap < 3.6 ? 0 : Math.min(tr.speed, gap * 2.8);
                  if (safeYield < targetCarSpeed) targetCarSpeed = safeYield;
                }
              }
            }
          }

          car.speed =
            car.servicePhase === 'docked'
              ? 0
              : THREE.MathUtils.damp(car.speed, targetCarSpeed, 6.8, dt);

          // Dynamic High-Intensity LED Brake Lamps + CHMSL + Ruby Asphalt Pool
          const brakingNow =
            targetCarSpeed < car.speed - 2.6 ||
            car.speed < 4.5 ||
            (car.turnPhase === 'approaching' && car.speed > 26);
          if (car.isBraking !== brakingNow) {
            car.isBraking = brakingNow;
            car.car3d.setBrakeLights(brakingNow);
          }

          if (car.servicePhase === 'none' && car.turnPhase === 'none' && car.signalDir !== 0) {
            car.signalTimer -= dt;
            if (car.signalTimer <= 0) {
              car.laneOffset = THREE.MathUtils.damp(car.laneOffset, car.targetLaneOffset, 3.8, dt);
              if (Math.abs(car.laneOffset - car.targetLaneOffset) < 0.08) {
                car.laneOffset = car.targetLaneOffset;
                car.laneIndex = car.targetLaneIndex;
                car.signalDir = 0;
              }
            }
          }

          const hazardsActive = car.servicePhase === 'docked';
          for (const b of car.leftBlinkers) {
            b.visible = (hazardsActive || car.signalDir === -1) && blinkerOn;
          }
          for (const b of car.rightBlinkers) {
            b.visible = (hazardsActive || car.signalDir === 1) && blinkerOn;
          }

          if (car.servicePhase === 'pulling_in') {
            car.serviceProgress += (Math.max(4.0, car.speed / 3.6) / 28) * dt;
            if (car.isGaiInspection) {
              const gz = gaiZones.find((z) => z.inspectedCarUid === car.vehicleUid);
              if (gz) gz.inspectionProgress01 = 0.05 + Math.min(1, car.serviceProgress) * 0.19;
            }
            if (car.serviceProgress >= 1) {
              car.servicePhase = 'docked';
              car.serviceProgress = 1;
              car.serviceTimer = car.isGaiInspection
                ? 7.2
                : car.isTerminalTurnaround
                  ? 5.0
                  : 6.0 + (i % 4) * 1.1;
              car.speed = 0;
            }
          } else if (car.servicePhase === 'docked') {
            car.serviceTimer -= dt;
            if (car.isGaiInspection) {
              const gz = gaiZones.find((z) => z.inspectedCarUid === car.vehicleUid);
              if (gz) {
                const dock01 = 1 - Math.max(0, Math.min(1, car.serviceTimer / 7.2));
                gz.inspectionProgress01 = 0.25 + dock01 * 0.63;
              }
            }
            if (car.serviceTimer <= 0) {
              if (car.isTerminalTurnaround) {
                car.travelSign = (-car.travelSign) as -1 | 1;
                car.routeDir = (car.routeDir === -1 ? 1 : -1) as 1 | -1;
              }
              car.servicePhase = 'merging_out';
              car.serviceProgress = 0;
            }
          } else if (car.servicePhase === 'merging_out') {
            const mergeArcLen = car.isTerminalTurnaround ? 38 : 28;
            car.serviceProgress += (Math.max(3.8, car.speed / 3.6) / mergeArcLen) * dt;
            if (car.isGaiInspection) {
              const gz = gaiZones.find((z) => z.inspectedCarUid === car.vehicleUid);
              if (gz) gz.inspectionProgress01 = 0.9 + Math.min(1, car.serviceProgress) * 0.09;
            }
            if (car.serviceProgress >= 1) {
              if (car.isGaiInspection) {
                const gz = gaiZones.find((z) => z.inspectedCarUid === car.vehicleUid);
                if (gz) {
                  gz.inspectedCarUid = 0;
                  gz.inspectionProgress01 = 0;
                  gz.cooldownTimer = 7.5;
                }
              }
              car.isGaiInspection = false;
              car.isTerminalTurnaround = false;
              car.servicePhase = 'none';
              car.serviceProgress = 0;
              car.alongCoord = car.serviceExitAlong;
              car.laneIndex = 2;
              car.laneOffset = 9.2;
              car.targetLaneIndex = 2;
              car.targetLaneOffset = 9.2;
              car.signalDir = 0;
              car.signalTimer = 0;
              car.activeServiceZoneKey = '';
              car.laneChangeCooldown = 5 + Math.random() * 5;
            }
          } else if (car.turnPhase === 'turning') {
            car.turnProgress += (Math.max(4.2, car.speed / 3.6) / car.turnArcLength) * dt;
            if (car.turnProgress >= 1) {
              car.axis = car.turnTargetAxis;
              car.gridLine = car.turnTargetGridLine;
              car.travelSign = car.turnTargetTravelSign;
              car.alongCoord = car.turnTargetAlong;
              car.laneIndex = car.targetLaneIndex;
              car.laneOffset = car.targetLaneOffset;
              car.turnPhase = 'none';
              car.turnDir = 0;
              car.turnProgress = 0;
              car.signalDir = 0;
              car.signalTimer = 0;
              car.laneChangeCooldown = 5 + Math.random() * 5;
              if (car.transitRouteId) {
                const rDef = getTransitRouteById(car.transitRouteId);
                if (rDef?.legs && rDef.legs.length > 0) {
                  const nextLegIdx =
                    (car.routeLegIndex ?? 0) + (car.routeDir === -1 ? -1 : 1);
                  if (nextLegIdx >= 0 && nextLegIdx < rDef.legs.length) {
                    car.routeLegIndex = nextLegIdx;
                  }
                }
              }
            }
          } else {
            car.alongCoord += car.travelSign * (car.speed / 3.6) * dt;
          }
          entityFactory.updateTrafficWorldPose(car);

          if (car.knockbackVelX !== 0 || car.knockbackVelZ !== 0) {
            car.worldX += car.knockbackVelX * dt;
            car.worldZ += car.knockbackVelZ * dt;
            car.group.position.set(car.worldX, 0, car.worldZ);
            car.knockbackVelX = THREE.MathUtils.damp(car.knockbackVelX, 0, 4.5, dt);
            car.knockbackVelZ = THREE.MathUtils.damp(car.knockbackVelZ, 0, 4.5, dt);
            if (Math.abs(car.knockbackVelX) < 0.15) car.knockbackVelX = 0;
            if (Math.abs(car.knockbackVelZ) < 0.15) car.knockbackVelZ = 0;
          }

          // AI Traffic Solid Obstacle Enforcement (buildings, poles, trees, shelters, ГАИ booths, barriers, parked cars)
          if (car.servicePhase !== 'docked') {
            const carColR = Math.min(car.halfWidth * 0.9, 1.05);
            let aiHitAny = false;
            const aiVenueHit = resolveCityVenueCollisions(car.worldX, car.worldZ, carColR);
            if (aiVenueHit.hit) {
              car.worldX = aiVenueHit.resolvedX;
              car.worldZ = aiVenueHit.resolvedZ;
              aiHitAny = true;
            }
            const aiInfraHit = envRig.resolveRoadInfrastructureCollisions(car.worldX, car.worldZ, carColR);
            if (aiInfraHit.hit) {
              car.worldX = aiInfraHit.resolvedX;
              car.worldZ = aiInfraHit.resolvedZ;
              aiHitAny = true;
            }
            const aiUrbanHit = envRig.urbanLife.resolveUrbanStaticCollisions(car.worldX, car.worldZ, carColR);
            if (aiUrbanHit.hit) {
              car.worldX = aiUrbanHit.resolvedX;
              car.worldZ = aiUrbanHit.resolvedZ;
              aiHitAny = true;
            }
            const parkedCars = envRig.urbanLife.parkedVehicles;
            for (let pvIdx = 0; pvIdx < parkedCars.length; pvIdx++) {
              const pv = parkedCars[pvIdx];
              if (!pv.active) continue;
              const pdx = car.worldX - pv.worldX;
              const pdz = car.worldZ - pv.worldZ;
              if (pdx * pdx + pdz * pdz > 25) continue;
              const pFwdX = Math.sin(pv.headingYaw);
              const pFwdZ = Math.cos(pv.headingYaw);
              const pRightX = Math.cos(pv.headingYaw);
              const pRightZ = -Math.sin(pv.headingYaw);
              const lLat = pdx * pRightX + pdz * pRightZ;
              const lLong = pdx * pFwdX + pdz * pFwdZ;
              const aLat = Math.abs(lLat);
              const aLong = Math.abs(lLong);
              const limLat = pv.halfWidth + carColR * 0.85;
              const limLong = pv.halfLength + carColR * 0.85;
              if (aLat < limLat && aLong < limLong) {
                const pushLat = limLat - aLat;
                const pushLong = limLong - aLong;
                if (pushLat <= pushLong) {
                  const sgn = lLat >= 0 ? 1 : -1;
                  car.worldX += pRightX * sgn * pushLat;
                  car.worldZ += pRightZ * sgn * pushLat;
                } else {
                  const sgn = lLong >= 0 ? 1 : -1;
                  car.worldX += pFwdX * sgn * pushLong;
                  car.worldZ += pFwdZ * sgn * pushLong;
                }
                aiHitAny = true;
              }
            }
            if (aiHitAny) {
              car.group.position.set(car.worldX, 0, car.worldZ);
              car.knockbackVelX *= 0.25;
              car.knockbackVelZ *= 0.25;
              car.speed *= 0.72;
            }
          }

          const dx = sim.worldX - car.worldX;
          const dz = sim.worldZ - car.worldZ;
          const distCarToPlayer = Math.hypot(dx, dz);

          // Distance LOD aligned beyond night fog horizon (540m) at full 100% scale so cars never shrink or pop
          car.group.visible = distCarToPlayer < 540;
          if (Math.abs(car.group.scale.x - car.baseScale) > 0.002) {
            car.group.scale.setScalar(car.baseScale);
          }
          if (distCarToPlayer < 135) {
            const visualSteer =
              car.turnPhase === 'turning'
                ? car.turnDir * 0.34
                : car.signalTimer <= 0
                  ? car.signalDir * 0.16
                  : 0;
            const visualRoll = car.turnPhase === 'turning' ? -car.turnDir * 0.032 : 0;

            car.car3d.updateVisuals({
              forwardSpeed: car.speed / 3.6,
              steerAngle: visualSteer,
              pitch: brakingNow && car.speed > 8 ? 0.014 : 0,
              roll: visualRoll,
              nitroActive: false,
              shieldActive: false,
              dt,
            });
          }

          if (distCarToPlayer > 540) {
            if (car.convoyId > 0) {
              if (car.convoyRole === 'lead' && distCarToPlayer > 605) {
                const allConvoyFar = traffic.every(
                  (other) =>
                    other.convoyId !== car.convoyId ||
                    Math.hypot(sim.worldX - other.worldX, sim.worldZ - other.worldZ) > 535
                );
                if (allConvoyFar) {
                  entityFactory.respawnTrafficVehicleInCity(
                    car,
                    sim.worldX,
                    sim.worldZ,
                    traffic,
                    false,
                    sim.headingYaw
                  );
                }
              }
            } else if (distCarToPlayer > (car.isPlayerRouteSister ? 750 : 648)) {
              entityFactory.respawnTrafficVehicleInCity(
                car,
                sim.worldX,
                sim.worldZ,
                traffic,
                false,
                sim.headingYaw
              );
            }
            continue;
          }

          // D. 2D Oriented Bounding-Box (OBB) Collision & Near-Miss Detection
          const carFwdX = Math.sin(car.headingYaw);
          const carFwdZ = Math.cos(car.headingYaw);
          const carRightX = Math.cos(car.headingYaw);
          const carRightZ = -Math.sin(car.headingYaw);

          const localLat = dx * carRightX + dz * carRightZ;
          const localLong = dx * carFwdX + dz * carFwdZ;
          const absLat = Math.abs(localLat);
          const absLong = Math.abs(localLong);

          const hitHalfW = car.halfWidth + (isOnFootMode ? 0.34 : 0.46);
          const hitHalfL = car.halfLength + (isOnFootMode ? 0.34 : 0.78);
          if (absLat < hitHalfW && absLong < hitHalfL) {
            const pVx = fwdX * sim.speed;
            const pVz = fwdZ * sim.speed;
            const cVx = carFwdX * car.speed;
            const cVz = carFwdZ * car.speed;
            const relImpactKmh = Math.hypot(pVx - cVx, pVz - cVz);

            const pushSign = localLat >= 0 ? 1 : -1;
            if (isOnFootMode) {
              const overlapLat = hitHalfW + 0.06 - absLat;
              const overlapLong = hitHalfL + 0.06 - absLong;
              if (overlapLat <= overlapLong) {
                sim.worldX += carRightX * pushSign * overlapLat;
                sim.worldZ += carRightZ * pushSign * overlapLat;
              } else {
                const longSign = localLong >= 0 ? 1 : -1;
                sim.worldX += carFwdX * longSign * overlapLong;
                sim.worldZ += carFwdZ * longSign * overlapLong;
              }
              if (relImpactKmh > 16 && sim.crashCooldown <= 0) {
                sim.crashCooldown = 1.4;
                sim.hp = Math.max(0, sim.hp - 8);
                sim.onFootSpeedMps = 0;
                sim.shake = 0.34;
                audio.playCurbBump(0.85);
                setDamageFlash(true);
                setTimeout(() => setDamageFlash(false), 200);
                showPopup('ОСТОРОЖНО НА ДОРОГЕ!', 'danger', '-8% БРОНИ');
                if (sim.hp <= 0) {
                  if (
                    stateRefs.current.lastDrivenVehicleMode === 'marshrutka' &&
                    stateRefs.current.careerState.activeTransitShift
                  ) {
                    completeOrFailMarshrutkaShiftRef.current('Водитель получил травму в пути');
                  } else if (
                    stateRefs.current.lastDrivenVehicleMode === 'taxi' &&
                    stateRefs.current.careerState.activeTaxiOrder
                  ) {
                    completeOrFailTaxiOrderRef.current(false, 'Водитель такси получил травму в пути');
                  } else if (sim.activeRaceState && !sim.activeRaceState.playerFinished) {
                    sim.activeRaceState.crashesCount += 1;
                    sim.hp = 38;
                    showPopup('АВАРИЯ НА ТРАССЕ!', 'danger', 'Аварийное восстановление (+38% брони)');
                  } else {
                    stateRefs.current.isGameOver = true;
                    setIsGameOver(true);
                  }
                }
              }
            } else {
              // Soft low-speed pushback when maneuvering gently near stopped cars
              const overlapLat = car.halfWidth + 0.52 - absLat;
              if (overlapLat > 0) {
                sim.worldX += carRightX * pushSign * overlapLat;
                sim.worldZ += carRightZ * pushSign * overlapLat;
              }

              if (relImpactKmh > 26 && sim.crashCooldown <= 0) {
                sim.crashCooldown = 1.05;
                sim.hadCrashThisFrame = true;
                const headOn = fwdX * carFwdX + fwdZ * carFwdZ < -0.35;
                const baseImpact = headOn ? 36 : 26;
                const rawDmg = Math.max(
                  8,
                  Math.round(baseImpact * eff.armorFactor * Math.min(1.15, relImpactKmh / 140))
                );
                sim.hp = Math.max(0, sim.hp - rawDmg);
                sim.speed *= 0.42;
                applyPizzaBoxDamageRef.current(Math.max(12, Math.round(rawDmg * 0.9)), 'Удар о трафик');
                sim.combo = 1.0;
                sim.comboTimer = 0;
                sim.shake = 0.78;

                const worldPushRight =
                  (carRightX * pushSign) * rightX + (carRightZ * pushSign) * rightZ;
                sim.lateralVel = (worldPushRight >= 0 ? 1 : -1) * 11.5;
                car.knockbackVelX = -carRightX * pushSign * 7;
                car.knockbackVelZ = -carRightZ * pushSign * 7;

                audio.playCrash();
                envRig.emitSparks(sim.worldX, 0.55, sim.worldZ, 24, 0xff1e56);
                setDamageFlash(true);
                setTimeout(() => setDamageFlash(false), 240);
                showPopup(
                  headOn ? 'ЛОБОВОЕ СТОЛКНОВЕНИЕ!' : 'УДАР О ТРАФИК',
                  'danger',
                  `-${rawDmg}% БРОНИ`
                );

                if (sim.hp <= 0) {
                  if (
                    stateRefs.current.playerVehicleMode === 'marshrutka' &&
                    stateRefs.current.careerState.activeTransitShift
                  ) {
                    completeOrFailMarshrutkaShiftRef.current(
                      'Маршрутка получила критические повреждения'
                    );
                  } else if (
                    (stateRefs.current.playerVehicleMode === 'taxi' ||
                      (isOnFootMode && stateRefs.current.lastDrivenVehicleMode === 'taxi')) &&
                    stateRefs.current.careerState.activeTaxiOrder
                  ) {
                    completeOrFailTaxiOrderRef.current(
                      false,
                      'Автомобиль такси получил критические повреждения'
                    );
                  } else if (sim.activeRaceState && !sim.activeRaceState.playerFinished) {
                    sim.activeRaceState.crashesCount += 1;
                    sim.hp = 38;
                    sim.speed = Math.min(Math.abs(sim.speed), 24);
                    showPopup('АВАРИЯ НА ТРАССЕ!', 'danger', 'Аварийное восстановление байка (+38% брони)');
                  } else {
                    stateRefs.current.isGameOver = true;
                    setIsGameOver(true);
                    setTopSpeed(Math.round(sim.maxSpeedAchieved));
                    setNearMissCount(sim.nearMissCount);
                    setMaxCombo(Number(sim.maxComboAchieved.toFixed(1)));
                    const unbankedDelta = Math.max(
                      0,
                      Math.floor(sim.score) - sim.bankedRunScore
                    );
                    sim.bankedRunScore = Math.floor(sim.score);
                    const saved = saveManager.recordRunResult(
                      sim.score,
                      sim.distance,
                      sim.maxSpeedAchieved,
                      spec.name,
                      sim.nearMissCount,
                      unbankedDelta
                    );
                    setBestDistance(saved.bestDistance);
                    setCareerNearMisses(saved.totalNearMisses);
                    setLeaderboard(saved.leaderboard);
                    setTuningCredits(saved.tuningCredits);
                  }
                }
              } else if (relImpactKmh <= 26) {
                sim.speed *= 0.65;
              }
            }
          } else if (
            !isOnFootMode &&
            car.nearMissCooldown <= 0 &&
            absLat < car.halfWidth + 2.35 &&
            absLong < car.halfLength + 1.1 &&
            sim.speed > 55
          ) {
            car.nearMissCooldown = 3.2;
            const headOn = fwdX * carFwdX + fwdZ * carFwdZ < -0.35;
            sim.nearMissCount += 1;
            const comboGain = headOn ? 0.45 : 0.25;
            sim.combo = Math.min(8.0, sim.combo + comboGain);
            sim.comboTimer = 4.2;
            sim.nitro = Math.min(100, sim.nitro + (headOn ? 12 : 8));
            const isMayorConvoy = car.kind === 'mayor_limo' || car.kind === 'mayor_escort';
            const isWeddingLimo = car.kind === 'wedding_limo';
            const bonusMult = isMayorConvoy ? 1.5 : isWeddingLimo ? 1.35 : 1.0;
            const pts = Math.round(
              (headOn ? 340 : 180) * sim.combo * bonusMult * prestigeMult
            );
            sim.score += pts;
            audio.playNearMiss(sim.combo);
            envRig.emitSparks(
              (sim.worldX + car.worldX) * 0.5,
              0.45,
              (sim.worldZ + car.worldZ) * 0.5,
              8,
              isMayorConvoy || headOn ? 0xffb800 : isWeddingLimo ? 0xff00e5 : 0x00ffff
            );
            showPopup(
              isMayorConvoy
                ? `КОРТЕЖ МЭРА ГОРОДА! x${sim.combo.toFixed(1)}`
                : isWeddingLimo
                  ? `СВАДЕБНЫЙ ЛИМУЗИН! x${sim.combo.toFixed(1)}`
                  : headOn
                    ? `ВСТРЕЧНЫЙ РАЗЪЕЗД x${sim.combo.toFixed(1)}`
                    : `ОПАСНЫЙ ОБГОН x${sim.combo.toFixed(1)}`,
              isMayorConvoy ? 'amber' : isWeddingLimo ? 'magenta' : headOn ? 'amber' : 'cyan',
              `+${pts} ОЧКОВ`
            );
            applyMissionEventRef.current({ kind: 'near_miss', count: 1 });
            if (stateRefs.current.pizzaState.activeOrder?.phase === 'delivering') {
              stateRefs.current.pizzaState = recordPizzaNearMiss(stateRefs.current.pizzaState);
            }
          }

          // Spatial Stereo Doppler Pass-By Whoosh & Oncoming Traffic Horns!
          if (
            car.passByCooldown <= 0 &&
            absLat < car.halfWidth + 4.8 &&
            absLong < car.halfLength + 3.6
          ) {
            const pVx = fwdX * sim.speed;
            const pVz = fwdZ * sim.speed;
            const cVx = carFwdX * car.speed;
            const cVz = carFwdZ * car.speed;
            const relPassKmh = Math.hypot(pVx - cVx, pVz - cVz);
            if (relPassKmh > 52) {
              car.passByCooldown = 2.4;
              const rdx = car.worldX - sim.worldX;
              const rdz = car.worldZ - sim.worldZ;
              const pLatEar = rdx * rightX + rdz * rightZ;
              const stereoPan = Math.max(-1, Math.min(1, pLatEar / 5.5));
              const headOnPass = fwdX * carFwdX + fwdZ * carFwdZ < -0.35;
              const honkAlert =
                (headOnPass && relPassKmh > 95 && Math.random() < 0.45) ||
                (!headOnPass && absLat < car.halfWidth + 2.1 && Math.random() < 0.25);
              audio.playTrafficPassBy(stereoPan, relPassKmh, honkAlert);
            }
          }

          // E. Maintain 100% full vehicle scale inside the 540m fog envelope (zero scale-popping)
          if (Math.abs(car.group.scale.x - car.baseScale) > 0.002) {
            car.group.scale.setScalar(car.baseScale);
          }
        }

        // 4B. Living City Update: Calm Pedestrians, Bus Stops, Supermarket Shoppers, Roadwork & Parked Cars
        envRig.urbanLife.updateUrbanLife(
          sim.worldX,
          sim.worldZ,
          sim.speed,
          elapsed,
          dt,
          (coneX, coneZ) => {
            audio.playConeHit();
            envRig.emitSparks(coneX, 0.26, coneZ, 8, 0xff7b00);
            sim.shake = Math.max(sim.shake, 0.16);
          },
          (pushX, pushZ) => {
            sim.worldX += pushX;
            sim.worldZ += pushZ;
            if (isOnFootMode) {
              sim.onFootSpeedMps *= 0.35;
            } else {
              sim.speed *= 0.72;
              sim.shake = Math.max(sim.shake, 0.36);
              audio.playConeHit();
              envRig.emitSparks(sim.worldX, 0.45, sim.worldZ, 14, 0xffaa00);
              showPopup('ДОРОЖНЫЕ РАБОТЫ!', 'amber', 'ОБЪЕЗЖАЙТЕ КОРИДОР РЕМОНТА');
            }
          },
          sim.headingYaw,
          false,
          undefined,
          traffic,
          (porchX, porchZ) => {
            const dx = porchX - sim.worldX;
            const dz = porchZ - sim.worldZ;
            const dist = Math.hypot(dx, dz);
            if (dist < 85) {
              const relAngle = Math.atan2(dx, dz) - sim.headingYaw;
              const pan = Math.sin(relAngle);
              audio.playDomofonChime(pan);
            }
          },
          (porchX, porchZ) => {
            const dx = porchX - sim.worldX;
            const dz = porchZ - sim.worldZ;
            const dist = Math.hypot(dx, dz);
            if (dist < 85) {
              const relAngle = Math.atan2(dx, dz) - sim.headingYaw;
              const pan = Math.sin(relAngle);
              audio.playDoorCloser(pan);
            }
          },
          (churchX, churchZ) => {
            const dx = churchX - sim.worldX;
            const dz = churchZ - sim.worldZ;
            const relAngle = Math.atan2(dx, dz) - sim.headingYaw;
            const pan = Math.sin(relAngle);
            audio.playChurchBells(pan);
          },
          (musicianX, musicianZ) => {
            const dx = musicianX - sim.worldX;
            const dz = musicianZ - sim.worldZ;
            const relAngle = Math.atan2(dx, dz) - sim.headingYaw;
            const pan = Math.sin(relAngle);
            audio.playStreetMusicianTune(pan);
          },
          (fountainX, fountainZ, distMeters) => {
            if (distMeters < 68) {
              const relAngle = Math.atan2(fountainX - sim.worldX, fountainZ - sim.worldZ) - sim.headingYaw;
              const proximity01 = Math.max(0, 1 - distMeters / 68);
              audio.updateFountainAmbience(true, proximity01, Math.sin(relAngle));
            } else {
              audio.updateFountainAmbience(false, 0, 0);
            }
          },
          (type, bballX, bballZ) => {
            const dx = bballX - sim.worldX;
            const dz = bballZ - sim.worldZ;
            const dist = Math.hypot(dx, dz);
            if (dist < 65) {
              const relAngle = Math.atan2(dx, dz) - sim.headingYaw;
              const pan = Math.max(-1, Math.min(1, Math.sin(relAngle)));
              const intensity = Math.max(0.18, 1 - dist / 65);
              if (type === 'bounce') audio.playBasketballBounce(pan, intensity);
              else audio.playBasketballRim(pan);
            }
          }
        );
        if (firstHighwayFrameDone) {
          envRig.autoWorld.update(dt, elapsed, sim.worldX, sim.worldZ, stateRefs.current.talkingNpcId);
        }

        // Curbside Parked Vehicles & Taxis on Hazard Lights OBB & Near-Miss
        const parkedList = envRig.urbanLife.parkedVehicles;
        for (let i = 0; i < parkedList.length; i++) {
          const pv = parkedList[i];
          if (!pv.active) continue;
          const pdx = sim.worldX - pv.worldX;
          const pdz = sim.worldZ - pv.worldZ;
          if (pdx * pdx + pdz * pdz > 400) continue;

          const pFwdX = Math.sin(pv.headingYaw);
          const pFwdZ = Math.cos(pv.headingYaw);
          const pRightX = Math.cos(pv.headingYaw);
          const pRightZ = -Math.sin(pv.headingYaw);
          const lLat = pdx * pRightX + pdz * pRightZ;
          const lLong = pdx * pFwdX + pdz * pFwdZ;
          const aLat = Math.abs(lLat);
          const aLong = Math.abs(lLong);

          const pvHitW = pv.halfWidth + (isOnFootMode ? 0.34 : 0.44);
          const pvHitL = pv.halfLength + (isOnFootMode ? 0.34 : 0.74);
          if (aLat < pvHitW && aLong < pvHitL) {
            if (isOnFootMode) {
              const overlapLat = pvHitW + 0.04 - aLat;
              const overlapLong = pvHitL + 0.04 - aLong;
              if (overlapLat <= overlapLong) {
                const sgn = lLat >= 0 ? 1 : -1;
                sim.worldX += pRightX * sgn * overlapLat;
                sim.worldZ += pRightZ * sgn * overlapLat;
              } else {
                const sgn = lLong >= 0 ? 1 : -1;
                sim.worldX += pFwdX * sgn * overlapLong;
                sim.worldZ += pFwdZ * sgn * overlapLong;
              }
            } else {
              const pushSign = lLat >= 0 ? 1 : -1;
              const overlap = pv.halfWidth + 0.5 - aLat;
              if (overlap > 0) {
                sim.worldX += pRightX * pushSign * overlap;
                sim.worldZ += pRightZ * pushSign * overlap;
              }
              if (Math.abs(sim.speed) > 28 && sim.crashCooldown <= 0) {
                sim.crashCooldown = 0.95;
                sim.hadCrashThisFrame = true;
                const rawDmg = Math.max(6, Math.round(18 * eff.armorFactor));
                sim.hp = Math.max(0, sim.hp - rawDmg);
                sim.speed *= 0.48;
                applyPizzaBoxDamageRef.current(Math.max(10, rawDmg), 'Наезд на авто');
                sim.combo = 1.0;
                sim.comboTimer = 0;
                sim.shake = 0.62;
                audio.playCrash();
                envRig.emitSparks(sim.worldX, 0.5, sim.worldZ, 18, 0xffaa00);
                setDamageFlash(true);
                setTimeout(() => setDamageFlash(false), 220);
                showPopup('УДАР О ПРИПАРКОВАННОЕ АВТО', 'danger', `-${rawDmg}% БРОНИ`);

                if (sim.hp <= 0) {
                  if (
                    stateRefs.current.playerVehicleMode === 'marshrutka' &&
                    stateRefs.current.careerState.activeTransitShift
                  ) {
                    completeOrFailMarshrutkaShiftRef.current(
                      'Маршрутка получила критические повреждения'
                    );
                  } else if (
                    (stateRefs.current.playerVehicleMode === 'taxi' ||
                      (isOnFootMode && stateRefs.current.lastDrivenVehicleMode === 'taxi')) &&
                    stateRefs.current.careerState.activeTaxiOrder
                  ) {
                    completeOrFailTaxiOrderRef.current(
                      false,
                      'Автомобиль такси получил критические повреждения'
                    );
                  } else if (sim.activeRaceState && !sim.activeRaceState.playerFinished) {
                    sim.activeRaceState.crashesCount += 1;
                    sim.hp = 38;
                    sim.speed = Math.min(Math.abs(sim.speed), 24);
                    showPopup('АВАРИЯ НА ТРАССЕ!', 'danger', 'Аварийное восстановление байка (+38% брони)');
                  } else {
                    stateRefs.current.isGameOver = true;
                    setIsGameOver(true);
                    setTopSpeed(Math.round(sim.maxSpeedAchieved));
                    setNearMissCount(sim.nearMissCount);
                    setMaxCombo(Number(sim.maxComboAchieved.toFixed(1)));
                    const unbankedDelta = Math.max(
                      0,
                      Math.floor(sim.score) - sim.bankedRunScore
                    );
                    sim.bankedRunScore = Math.floor(sim.score);
                    const saved = saveManager.recordRunResult(
                      sim.score,
                      sim.distance,
                      sim.maxSpeedAchieved,
                      spec.name,
                      sim.nearMissCount,
                      unbankedDelta
                    );
                    setBestDistance(saved.bestDistance);
                    setCareerNearMisses(saved.totalNearMisses);
                    setLeaderboard(saved.leaderboard);
                    setTuningCredits(saved.tuningCredits);
                  }
                }
              } else {
                sim.speed *= 0.7;
              }
            }
          } else if (
            !isOnFootMode &&
            pv.nearMissCooldown <= 0 &&
            aLat < pv.halfWidth + 1.85 &&
            aLong < pv.halfLength + 0.9 &&
            sim.speed > 75
          ) {
            pv.nearMissCooldown = 4.0;
            sim.nearMissCount += 1;
            sim.combo = Math.min(8.0, sim.combo + 0.2);
            sim.comboTimer = 4.2;
            const pts = Math.round(140 * sim.combo);
            sim.score += pts;
            audio.playNearMiss(sim.combo);
            applyMissionEventRef.current({ kind: 'near_miss', count: 1 });
            if (stateRefs.current.pizzaState.activeOrder?.phase === 'delivering') {
              stateRefs.current.pizzaState = recordPizzaNearMiss(stateRefs.current.pizzaState);
            }
          }
        }

        // Articulated 3D City Trams on Rail Avenues: OBB Collision & Near-Miss Bonus
        const tramList = envRig.urbanLife.tramVehicles;
        for (let i = 0; i < tramList.length; i++) {
          const tram = tramList[i];
          if (!tram.active) continue;
          const tdx = sim.worldX - tram.worldX;
          const tdz = sim.worldZ - tram.worldZ;
          if (tdx * tdx + tdz * tdz > 550) continue;

          const tFwdX = Math.sin(tram.headingYaw);
          const tFwdZ = Math.cos(tram.headingYaw);
          const tRightX = Math.cos(tram.headingYaw);
          const tRightZ = -Math.sin(tram.headingYaw);
          const lLat = tdx * tRightX + tdz * tRightZ;
          const lLong = tdx * tFwdX + tdz * tFwdZ;
          const aLat = Math.abs(lLat);
          const aLong = Math.abs(lLong);

          const tramHitW = tram.halfWidth + (isOnFootMode ? 0.34 : 0.46);
          const tramHitL = tram.halfLength + (isOnFootMode ? 0.34 : 0.78);
          if (aLat < tramHitW && aLong < tramHitL) {
            const pFwdXNow = -Math.sin(sim.headingYaw);
            const pFwdZNow = -Math.cos(sim.headingYaw);
            const relImpactKmh = Math.hypot(
              pFwdXNow * sim.speed - tFwdX * tram.speed,
              pFwdZNow * sim.speed - tFwdZ * tram.speed
            );

            if (isOnFootMode) {
              const overlapLat = tramHitW + 0.06 - aLat;
              const overlapLong = tramHitL + 0.06 - aLong;
              if (overlapLat <= overlapLong) {
                const sgn = lLat >= 0 ? 1 : -1;
                sim.worldX += tRightX * sgn * overlapLat;
                sim.worldZ += tRightZ * sgn * overlapLat;
              } else {
                const sgn = lLong >= 0 ? 1 : -1;
                sim.worldX += tFwdX * sgn * overlapLong;
                sim.worldZ += tFwdZ * sgn * overlapLong;
              }
              if (relImpactKmh > 16 && sim.crashCooldown <= 0) {
                sim.crashCooldown = 1.4;
                sim.hp = Math.max(0, sim.hp - 10);
                sim.onFootSpeedMps = 0;
                sim.shake = 0.36;
                audio.playCurbBump(0.95);
                setDamageFlash(true);
                setTimeout(() => setDamageFlash(false), 200);
                showPopup('ОСТОРОЖНО — ТРАМВАЙ!', 'danger', '-10% БРОНИ');
                if (sim.hp <= 0) {
                  if (
                    stateRefs.current.lastDrivenVehicleMode === 'marshrutka' &&
                    stateRefs.current.careerState.activeTransitShift
                  ) {
                    completeOrFailMarshrutkaShiftRef.current('Водитель получил травму в пути');
                  } else if (
                    stateRefs.current.lastDrivenVehicleMode === 'taxi' &&
                    stateRefs.current.careerState.activeTaxiOrder
                  ) {
                    completeOrFailTaxiOrderRef.current(false, 'Водитель такси получил травму в пути');
                  } else if (sim.activeRaceState && !sim.activeRaceState.playerFinished) {
                    sim.activeRaceState.crashesCount += 1;
                    sim.hp = 38;
                    showPopup('АВАРИЯ НА ТРАССЕ!', 'danger', 'Аварийное восстановление (+38% брони)');
                  } else {
                    stateRefs.current.isGameOver = true;
                    setIsGameOver(true);
                  }
                }
              }
            } else {
              const pushSign = lLat >= 0 ? 1 : -1;
              const overlap = tram.halfWidth + 0.52 - aLat;
              if (overlap > 0) {
                sim.worldX += tRightX * pushSign * overlap;
                sim.worldZ += tRightZ * pushSign * overlap;
              }

              if (relImpactKmh > 26 && sim.crashCooldown <= 0) {
                sim.crashCooldown = 1.05;
                sim.hadCrashThisFrame = true;
                const rawDmg = Math.max(8, Math.round(28 * eff.armorFactor));
                sim.hp = Math.max(0, sim.hp - rawDmg);
                sim.speed *= 0.44;
                applyPizzaBoxDamageRef.current(Math.max(16, rawDmg), 'Столкновение с трамваем');
                sim.combo = 1.0;
                sim.comboTimer = 0;
                sim.shake = 0.74;
                audio.playCrash();
                envRig.emitSparks(sim.worldX, 0.55, sim.worldZ, 24, 0xffaa00);
                setDamageFlash(true);
                setTimeout(() => setDamageFlash(false), 220);
                showPopup('СТОЛКНОВЕНИЕ С ТРАМВАЕМ!', 'danger', `-${rawDmg}% БРОНИ`);

                if (sim.hp <= 0) {
                  if (
                    stateRefs.current.playerVehicleMode === 'marshrutka' &&
                    stateRefs.current.careerState.activeTransitShift
                  ) {
                    completeOrFailMarshrutkaShiftRef.current(
                      'Маршрутка получила критические повреждения'
                    );
                  } else if (
                    (stateRefs.current.playerVehicleMode === 'taxi' ||
                      (isOnFootMode && stateRefs.current.lastDrivenVehicleMode === 'taxi')) &&
                    stateRefs.current.careerState.activeTaxiOrder
                  ) {
                    completeOrFailTaxiOrderRef.current(
                      false,
                      'Автомобиль такси получил критические повреждения'
                    );
                  } else if (sim.activeRaceState && !sim.activeRaceState.playerFinished) {
                    sim.activeRaceState.crashesCount += 1;
                    sim.hp = 38;
                    sim.speed = Math.min(Math.abs(sim.speed), 24);
                    showPopup('АВАРИЯ НА ТРАССЕ!', 'danger', 'Аварийное восстановление байка (+38% брони)');
                  } else {
                    stateRefs.current.isGameOver = true;
                    setIsGameOver(true);
                    setTopSpeed(Math.round(sim.maxSpeedAchieved));
                    setNearMissCount(sim.nearMissCount);
                    setMaxCombo(Number(sim.maxComboAchieved.toFixed(1)));
                    const unbankedDelta = Math.max(
                      0,
                      Math.floor(sim.score) - sim.bankedRunScore
                    );
                    sim.bankedRunScore = Math.floor(sim.score);
                    const saved = saveManager.recordRunResult(
                      sim.score,
                      sim.distance,
                      sim.maxSpeedAchieved,
                      spec.name,
                      sim.nearMissCount,
                      unbankedDelta
                    );
                    setBestDistance(saved.bestDistance);
                    setCareerNearMisses(saved.totalNearMisses);
                    setLeaderboard(saved.leaderboard);
                    setTuningCredits(saved.tuningCredits);
                  }
                }
              } else {
                sim.speed *= 0.68;
              }
            }
          } else if (
            !isOnFootMode &&
            tram.nearMissCooldown <= 0 &&
            aLat < tram.halfWidth + 2.25 &&
            aLong < tram.halfLength + 1.0 &&
            sim.speed > 58
          ) {
            tram.nearMissCooldown = 3.8;
            sim.nearMissCount += 1;
            sim.combo = Math.min(8.0, sim.combo + 0.3);
            sim.comboTimer = 4.4;
            sim.nitro = Math.min(100, sim.nitro + 8);
            const pts = Math.round(210 * sim.combo);
            sim.score += pts;
            audio.playNearMiss(sim.combo);
            showPopup(`ОБГОН ТРАМВАЯ x${sim.combo.toFixed(1)}`, 'cyan', `+${pts} ОЧКОВ · +8% N2O`);
            applyMissionEventRef.current({ kind: 'near_miss', count: 1 });
            if (stateRefs.current.pizzaState.activeOrder?.phase === 'delivering') {
              stateRefs.current.pizzaState = recordPizzaNearMiss(stateRefs.current.pizzaState);
            }
          }
        }

        // 5. Collectible 2D N2O Energy Orbs across City Streets
        for (let i = 0; i < orbs.length; i++) {
          const orb = orbs[i];
          orb.group.position.y = 0.2 + Math.sin(elapsed * 4 + i) * 0.1;
          orb.coreMesh.rotation.y += 2.6 * dt;
          orb.ringMesh.rotation.z -= 3.2 * dt;

          const distOrb = Math.hypot(orb.worldX - sim.worldX, orb.worldZ - sim.worldZ);
          if (!orb.collected && distOrb < 2.45) {
            orb.collected = true;
            orb.group.visible = false;
            sim.nitro = Math.min(100, sim.nitro + 32);
            const pts = Math.round(300 * sim.combo);
            sim.score += pts;
            audio.playOrbPickup(false);
            showPopup('ЯЧЕЙКА АЗОТА +32%', 'magenta', `+${pts} ОЧКОВ`);
            entityFactory.respawnOrbInCity(orb, sim.worldX, sim.worldZ, false);
          } else if (distOrb > 515) {
            entityFactory.respawnOrbInCity(orb, sim.worldX, sim.worldZ, false);
          }
        }

        // 5B. Midnight GP Night Moto Race Simulation & Paddock Gantry Lights
        if (sim.activeRaceState && sim.activeRaceTrack) {
          const raceSt = sim.activeRaceState;
          const raceEv = stepRaceSimulation(raceSt, {
            dt,
            track: sim.activeRaceTrack,
            playerWorldX: sim.worldX,
            playerWorldZ: sim.worldZ,
            playerHeadingYaw: sim.headingYaw,
            playerSpeedKmh: Math.max(0, sim.speed),
            traffic,
          });
          sim.activeRaceRig?.update(raceSt, elapsed, dt);

          const litLights =
            raceSt.phase === 'countdown'
              ? Math.max(1, Math.min(5, Math.ceil((3.0 - raceSt.countdownSec) * (5 / 3))))
              : 0;
          const isGoGreen = raceSt.phase === 'racing' && raceSt.countdownGoBannerSec > 0;
          sim.permanentPaddockRig?.update(elapsed, litLights, isGoGreen);

          if (raceEv.countdownTickBeep) {
            audio.playRaceCountdownTone(false);
          }
          if (raceEv.raceGoTriggered) {
            audio.playRaceCountdownTone(true);
            showPopup('СТАРТ! ПОЛНЫЙ ГАЗ!', 'cyan', 'Вырывайтесь вперёд через шиканы и шпильки');
          }
          if (raceEv.checkpointPassed) {
            audio.playRaceCheckpointBeep();
          }
          if (raceEv.lapCompleted !== null) {
            showPopup(
              raceEv.lapCompleted === raceSt.totalLaps
                ? `ФИНАЛЬНЫЙ КРУГ ${raceEv.lapCompleted}/${raceSt.totalLaps}!`
                : `КРУГ ${raceEv.lapCompleted}/${raceSt.totalLaps}`,
              'magenta',
              `Позиция: ${raceSt.playerRank} / 7`
            );
          }
          if (raceEv.boostPadTriggered) {
            sim.nitro = Math.min(100, sim.nitro + 38);
            sim.speed = Math.max(sim.speed, 195);
            sim.isBoosting = true;
            audio.playNitroIgnition();
            envRig.emitSparks(sim.worldX, sim.groundY + 0.35, sim.worldZ, 18, 0x22d3ee);
            showPopup('N2O УСКОРИТЕЛЬ +38%', 'cyan', 'Рывок по трассе!');
          }
          if (raceEv.rivalBumpIntensity > 0.1 && sim.wallBumpCooldown <= 0) {
            sim.wallBumpCooldown = 0.25;
            audio.playCurbBump(raceEv.rivalBumpIntensity);
            sim.shake = Math.max(sim.shake, 0.24);
          }
          if (raceEv.raceFinished) {
            completeNightMotoRace(raceSt);
          }
        } else {
          sim.permanentPaddockRig?.update(elapsed, 0, false);
        }
        }
      } else {
        audio.updateTireScreech(0, false);
      }

      // 6. 360° Camera Pose, Horizon Banking & Cockpit Synchronization
      sim.shake = Math.max(0, sim.shake - 2.8 * dt);
      const sx = (Math.random() - 0.5) * sim.shake * 0.22;
      const sy = (Math.random() - 0.5) * sim.shake * 0.22;

      const fwdX = -Math.sin(sim.headingYaw);
      const fwdZ = -Math.cos(sim.headingYaw);
      const rightX = Math.cos(sim.headingYaw);
      const rightZ = -Math.sin(sim.headingYaw);

      const camMode = stateRefs.current.cameraMode;
      const isOnFootRender = stateRefs.current.playerVehicleMode === 'on_foot';
      const baseFov = isOnFootRender
        ? camMode === CameraMode.Chase
          ? 62
          : 74
        : camMode === CameraMode.Chase
          ? 64
          : 75;
      const speedFovAdd = isOnFootRender
        ? sim.onFootSprinting
          ? 3.2
          : 0
        : (Math.max(0, sim.speed) / effMaxBoostSpeed) * 14;
      const boostFovAdd = !isOnFootRender && sim.isBoosting ? 7 : 0;
      camera.fov = THREE.MathUtils.damp(
        camera.fov,
        baseFov + speedFovAdd + boostFovAdd,
        7.0,
        dt
      );
      camera.updateProjectionMatrix();

      const backfireFlameIntensity =
        sim.backfireTimer > 0
          ? (0.55 + 0.45 * Math.sin(elapsed * 65)) * Math.min(1, sim.backfireTimer * 4)
          : 0;

      const bikeElevY = sim.groundY + sim.hopY;
      const vib = Math.sin(elapsed * 38) * (Math.abs(sim.speed) / 300) * 0.0022;

      if (!isOnFootRender && !sim.isOrbitDragging && document.pointerLockElement !== mount) {
        sim.vehCamIdleTimer = Math.max(0, sim.vehCamIdleTimer - dt);
        const isTurningVeh = Math.abs(sim.steerFiltered) > 0.04 || left || right;
        if (
          (isTurningVeh || sim.vehCamIdleTimer <= 0) &&
          (isTurningVeh || Math.abs(sim.speed) > 1.5 || camMode !== CameraMode.Chase)
        ) {
          const yawDiffVeh = Math.atan2(
            Math.sin(-sim.vehCamOrbitYaw),
            Math.cos(-sim.vehCamOrbitYaw)
          );
          const camFollowRate = isTurningVeh ? 14.5 : 8.5;
          sim.vehCamOrbitYaw = Math.atan2(
            Math.sin(sim.vehCamOrbitYaw + yawDiffVeh * Math.min(1, camFollowRate * dt)),
            Math.cos(sim.vehCamOrbitYaw + yawDiffVeh * Math.min(1, camFollowRate * dt))
          );
          const targetRestPitch = camMode === CameraMode.Chase ? -0.14 : 0;
          sim.vehCamOrbitPitch = THREE.MathUtils.damp(sim.vehCamOrbitPitch, targetRestPitch, 7.5, dt);
        }
      }

      if (sim.towPhase !== 'idle' && sim.towTruckRig) {
        if (cockpitRig) cockpitRig.cockpitGroup.visible = false;
        vehicleCockpitManager.setVisible(null);
        if (playerCharacterRig) playerCharacterRig.rootGroup.visible = false;
        sim.towTruckRig.mountPoint.getWorldPosition(_towMountPos);
        const wProg = sim.towWinchProgress;
        const baseX = sim.towPhase === 'unloading' ? sim.towDestX : sim.towPickupX;
        const baseZ = sim.towPhase === 'unloading' ? sim.towDestZ : sim.towPickupZ;
        const baseYaw = sim.towPhase === 'unloading' ? sim.towDestYaw : sim.towPickupYaw;
        const baseSurf = queryCitySurface(baseX, baseZ, baseYaw);
        const vehX = baseX + (_towMountPos.x - baseX) * wProg;
        const vehY = baseSurf.groundY + (_towMountPos.y - baseSurf.groundY) * wProg;
        const vehZ = baseZ + (_towMountPos.z - baseZ) * wProg;
        const yawDelta = Math.atan2(
          Math.sin(sim.towTruckYaw - baseYaw),
          Math.cos(sim.towTruckYaw - baseYaw)
        );
        const vehYaw = baseYaw + yawDelta * wProg;
        const vehPitch = sim.towDeckTilt * wProg;

        if (sim.towVehicleKind === 'marshrutka') {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const activeShift = stateRefs.current.careerState.activeTransitShift;
          const marsh = ensurePlayerMarshrutkaRig(activeShift?.routeId || 'marsh_7');
          marsh.rootGroup.visible = true;
          marsh.rootGroup.position.set(vehX, vehY, vehZ);
          marsh.rootGroup.rotation.set(vehPitch, vehYaw, 0);
          marsh.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            pitchAngle: 0,
            rollAngle: 0,
            isBraking: false,
            doorOpen: false,
            dt,
          });
        } else if (sim.towVehicleKind === 'taxi') {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const activeTaxi = stateRefs.current.careerState.activeTaxiOrder;
          const tRig = ensurePlayerTaxiRig(activeTaxi?.tier || 'economy');
          tRig.rootGroup.visible = true;
          tRig.rootGroup.position.set(vehX, vehY, vehZ);
          tRig.rootGroup.rotation.set(vehPitch, vehYaw, 0);
          tRig.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            pitchAngle: 0,
            rollAngle: 0,
            isBraking: false,
            doorOpen: false,
            dt,
          });
        } else if (sim.towVehicleKind === 'car') {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const carObj =
            stateRefs.current.autoBusiness.ownedCars.find(
              (c) => c.id === stateRefs.current.activeOwnedCarId
            ) ?? stateRefs.current.autoBusiness.ownedCars[0];
          if (carObj) {
            const cRig = ensurePlayerCarRig(carObj);
            if (cRig && sim.playerCarRoot) {
              sim.playerCarRoot.visible = true;
              sim.playerCarRoot.position.set(vehX, vehY, vehZ);
              sim.playerCarRoot.rotation.set(vehPitch, vehYaw, 0);
              cRig.updateVisuals({
                forwardSpeed: 0,
                steerAngle: 0,
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
            }
          }
        } else if (sim.towVehicleKind === 'moped' || sim.towVehicleKind === 'quad') {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          const mRig = ensurePlayerMobilityRig(sim.towVehicleKind);
          mRig.setRiderMounted(!sim.towWasOnFoot);
          mRig.rootGroup.visible = true;
          mRig.rootGroup.position.set(vehX, vehY, vehZ);
          mRig.rootGroup.rotation.set(vehPitch, vehYaw, 0);
          mRig.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            leanAngle: 0,
            pitchAngle: 0,
            altitudeMeters: 0,
            timeSec: elapsed,
            dt,
          });
        } else {
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const bike = ensureSuperbikeRig();
          bike.setRiderMounted?.(!sim.towWasOnFoot);
          bike.rootGroup.visible = true;
          bike.rootGroup.scale.setScalar(1.0);
          bike.rootGroup.position.set(vehX, vehY, vehZ);
          bike.rootGroup.rotation.set(vehPitch, vehYaw, 0);
          bike.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            pitchAngle: 0,
            wheelieAngle: 0,
            forkCompression: 0,
            backfireIntensity: 0,
            throttle01: 0,
            brake01: 0,
            clutch01: 0,
            altitudeMeters: 0,
            isBoosting: false,
            timeSec: elapsed,
            dt,
          });
        }

        // Smooth cinematic 3D chase camera following the flatbed tow truck & loaded vehicle
        const focusX = sim.towTruckX * 0.72 + vehX * 0.28;
        const focusZ = sim.towTruckZ * 0.72 + vehZ * 0.28;
        const tFwdX = -Math.sin(sim.towTruckYaw);
        const tFwdZ = -Math.cos(sim.towTruckYaw);
        const tRightX = Math.cos(sim.towTruckYaw);
        const tRightZ = -Math.sin(sim.towTruckYaw);
        const camDist = sim.towPhase === 'towing' ? 9.8 : 9.4;
        const camSide = sim.towPhase === 'towing' ? 2.4 : 4.2;
        const desiredCamX = focusX - tFwdX * camDist + tRightX * camSide;
        const desiredCamY = sim.towTruckY + (sim.towPhase === 'towing' ? 4.3 : 3.6);
        const desiredCamZ = focusZ - tFwdZ * camDist + tRightZ * camSide;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamY, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 5.5, dt);
        camera.lookAt(focusX, sim.towTruckY + 1.15, focusZ);
      } else if (isOnFootRender) {
        if (cockpitRig) cockpitRig.cockpitGroup.visible = false;
        vehicleCockpitManager.setVisible(null);

        // Render parked bike, marshrutka, taxi, owned car, or personal mobility only when outdoors
        const pv = !inInterior ? sim.parkedVehicle : null;
        if (pv?.kind === 'bike') {
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const parkedBike = ensureSuperbikeRig();
          parkedBike.setRiderMounted?.(false);
          parkedBike.rootGroup.visible = true;
          parkedBike.rootGroup.scale.setScalar(1.0);
          parkedBike.rootGroup.position.set(pv.worldX, pv.groundY, pv.worldZ);
          parkedBike.rootGroup.rotation.set(0, pv.headingYaw, 0);
          parkedBike.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            pitchAngle: 0,
            wheelieAngle: 0,
            forkCompression: 0,
            backfireIntensity: 0,
            throttle01: 0,
            brake01: 0,
            clutch01: 0,
            altitudeMeters: 0,
            isBoosting: false,
            timeSec: elapsed,
            dt,
          });
        } else if (pv?.kind === 'marshrutka') {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const parkedMarsh = ensurePlayerMarshrutkaRig(pv.routeId || 'marsh_7');
          parkedMarsh.rootGroup.visible = true;
          parkedMarsh.rootGroup.position.set(pv.worldX, pv.groundY, pv.worldZ);
          parkedMarsh.rootGroup.rotation.set(0, pv.headingYaw, 0);
          parkedMarsh.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            pitchAngle: 0,
            rollAngle: 0,
            isBraking: false,
            doorOpen: false,
            dt,
          });
        } else if (pv?.kind === 'taxi') {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const parkedTaxi = ensurePlayerTaxiRig(pv.taxiTier || 'economy');
          parkedTaxi.rootGroup.visible = true;
          parkedTaxi.rootGroup.position.set(pv.worldX, pv.groundY, pv.worldZ);
          parkedTaxi.rootGroup.rotation.set(0, pv.headingYaw, 0);
          parkedTaxi.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            pitchAngle: 0,
            rollAngle: 0,
            isBraking: false,
            doorOpen: false,
            dt,
          });
        } else if (pv?.kind === 'car') {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
          const pCar =
            stateRefs.current.autoBusiness.ownedCars.find(
              (c) => c.id === (pv.ownedCarId || stateRefs.current.activeOwnedCarId)
            ) ?? stateRefs.current.autoBusiness.ownedCars[0];
          if (pCar) {
            const parkedCarRig = ensurePlayerCarRig(pCar);
            if (parkedCarRig && sim.playerCarRoot) {
              sim.playerCarRoot.visible = true;
              sim.playerCarRoot.position.set(pv.worldX, pv.groundY, pv.worldZ);
              sim.playerCarRoot.rotation.set(0, pv.headingYaw, 0);
              parkedCarRig.updateVisuals({
                forwardSpeed: 0,
                steerAngle: 0,
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
              sim.playerCarCond?.updateAnimation(elapsed);
            }
          }
        } else if (
          pv?.kind === 'moped' ||
          pv?.kind === 'quad' ||
          pv?.kind === 'escooter' ||
          pv?.kind === 'skateboard'
        ) {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const otherRig = sim.playerMobilityRigs[mKey];
            if (otherRig && mKey !== pv.kind) otherRig.rootGroup.visible = false;
          }
          const parkedMob = ensurePlayerMobilityRig(pv.kind);
          parkedMob.setRiderMounted(false);
          parkedMob.rootGroup.visible = true;
          parkedMob.rootGroup.position.set(pv.worldX, pv.groundY, pv.worldZ);
          parkedMob.rootGroup.rotation.set(0, pv.headingYaw, 0);
          parkedMob.updateVisuals({
            speedKmh: 0,
            steerAngle: 0,
            leanAngle: 0,
            pitchAngle: 0,
            altitudeMeters: 0,
            timeSec: elapsed,
            dt,
          });
        } else {
          if (superbikeRig) superbikeRig.rootGroup.visible = false;
          if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
          if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
          if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
          for (const mKey of PERSONAL_MOBILITY_ORDER) {
            const mRig = sim.playerMobilityRigs[mKey];
            if (mRig) mRig.rootGroup.visible = false;
          }
        }

        const charRig = ensurePlayerCharacterRig();
        charRig?.setBagCarried(!(sim.droppedBag?.active));
        if (sim.droppedBag?.active) {
          const dbRig = ensureDroppedBagRig();
          if (dbRig) {
            dbRig.setBagId(sim.droppedBag.bagId);
            dbRig.setMode('dropped');
            dbRig.rootGroup.position.set(sim.droppedBag.worldX, sim.droppedBag.groundY, sim.droppedBag.worldZ);
            dbRig.rootGroup.rotation.set(0, sim.droppedBag.yaw, 0);
            dbRig.rootGroup.visible = sim.droppedBag.location === (inInterior ? 'interior' : 'street');
          }
        } else if (droppedBagRig) {
          droppedBagRig.rootGroup.visible = false;
        }
        const activeIntRigCam =
          stateRefs.current.interiorKind === 'dacha'
            ? sim.playerDachaRig
            : sim.playerApartmentRig;
        const isWardrobeCam = inInterior && stateRefs.current.isWardrobeOpen;
        const activeSeatId =
          inInterior && !isWardrobeCam ? stateRefs.current.seatedFurnitureId : null;
        const activeSeatPose =
          activeSeatId && activeIntRigCam
            ? activeIntRigCam.getSeatPose(activeSeatId)
            : null;
        if (isWardrobeCam && activeIntRigCam) {
          activeIntRigCam.rootGroup.visible = true;
          activeIntRigCam.update(dt, elapsed, sim.groundY, sim.worldZ);
        }

        const is1stPersonFoot = !isWardrobeCam && camMode !== CameraMode.Chase;
        if (charRig) {
          charRig.setFirstPersonMode(is1stPersonFoot);
          charRig.rootGroup.visible = true;
        }
        const camHeadRelYaw = Math.atan2(
          Math.sin(sim.camOrbitYaw - sim.headingYaw),
          Math.cos(sim.camOrbitYaw - sim.headingYaw)
        );
        const stepRes = charRig
          ? charRig.updateLocomotion({
              worldX: sim.worldX,
              groundY: sim.groundY,
              worldZ: sim.worldZ,
              headingYaw: sim.headingYaw,
              signedSpeedMps:
                sim.pizzaParkLock || isWardrobeCam || activeSeatPose ? 0 : sim.onFootFwdMps,
              lateralSpeedMps:
                sim.pizzaParkLock || isWardrobeCam || activeSeatPose ? 0 : sim.onFootLatMps,
              isRunning: !activeSeatPose && sim.onFootSprinting,
              turnRateRad: activeSeatPose ? 0 : sim.onFootTurnRateRad,
              timeSec: elapsed,
              dt,
              jumpOffsetY: activeSeatPose ? 0 : sim.onFootJumpY,
              verticalVelY: activeSeatPose ? 0 : sim.onFootJumpVelY,
              isGrounded: activeSeatPose ? true : sim.onFootGrounded,
              crouch01: activeSeatPose ? 0 : sim.onFootCrouch01,
              landingImpact01: activeSeatPose ? 0 : sim.onFootLandingImpact,
              camLookRelYaw:
                activeSeatPose || isWardrobeCam || Math.abs(camHeadRelYaw) > 1.35 ? 0 : camHeadRelYaw,
              camLookRelPitch: activeSeatPose || isWardrobeCam ? 0 : sim.camOrbitPitch + 0.14,
              sitState: activeSeatPose,
            })
          : null;
        if (
          stepRes?.footstepEvent &&
          !sim.pizzaParkLock &&
          !activeSeatPose &&
          !isWardrobeCam &&
          sim.onFootGrounded
        ) {
          audio.playFootstep(stepRes.isSprintStep);
        }

        const crouchEyeDrop = sim.onFootCrouch01 * 0.54;
        const jumpEyeY = sim.onFootJumpY;

        if (isWardrobeCam) {
          const wPose = activeIntRigCam?.getWardrobeCamPose?.();
          if (wPose) {
            camera.position.set(wPose.camX, wPose.camY, wPose.camZ);
            camera.lookAt(wPose.lookX, wPose.lookY, wPose.lookZ);
          } else {
            camera.position.set(-5.95, sim.groundY + 1.28, -0.58);
            camera.lookAt(-4.65, sim.groundY + 1.0, -1.28);
          }
        } else if (is1stPersonFoot) {
          if (activeSeatPose) {
            if (activeSeatPose.isBed) {
              camera.position.set(
                activeSeatPose.seatX - 0.68,
                activeSeatPose.seatY + 0.86,
                activeSeatPose.seatZ
              );
              camera.rotation.set(0.24, activeSeatPose.seatYaw, 0);
            } else {
              const sFwdX = -Math.sin(activeSeatPose.seatYaw);
              const sFwdZ = -Math.cos(activeSeatPose.seatYaw);
              const eyeH = activeSeatPose.onDesk
                ? 1.18
                : THREE.MathUtils.lerp(1.16, 0.94, activeSeatPose.recline01);
              const fwdShift = activeSeatPose.onDesk
                ? 0.14
                : THREE.MathUtils.lerp(0.1, -0.06, activeSeatPose.recline01);
              const eyePitch = activeSeatPose.onDesk
                ? -0.1
                : THREE.MathUtils.lerp(-0.04, 0.18, activeSeatPose.recline01);
              camera.position.set(
                activeSeatPose.seatX + sFwdX * fwdShift,
                activeSeatPose.seatY + eyeH,
                activeSeatPose.seatZ + sFwdZ * fwdShift
              );
              camera.rotation.set(eyePitch, activeSeatPose.seatYaw, 0);
            }
          } else {
            const walkAbs = Math.abs(sim.onFootSpeedMps);
            const bobAmp =
              sim.onFootGrounded && walkAbs > 0.2
                ? (sim.onFootSprinting ? 0.036 : 0.018) * Math.min(1, walkAbs / 1.8)
                : 0;
            const bobFreq = sim.onFootSprinting ? 14.2 : 9.4;
            const bobY = Math.sin(elapsed * bobFreq) * bobAmp;
            const bobX = Math.cos(elapsed * bobFreq * 0.5) * bobAmp * 0.45;
            const eyeFwdX = -Math.sin(sim.camOrbitYaw);
            const eyeFwdZ = -Math.cos(sim.camOrbitYaw);
            const eyeRightX = Math.cos(sim.camOrbitYaw);
            const eyeRightZ = -Math.sin(sim.camOrbitYaw);
            camera.position.set(
              sim.worldX + eyeFwdX * 0.14 + eyeRightX * (sx + bobX),
              sim.groundY + jumpEyeY + 1.64 - crouchEyeDrop + bobY + sy,
              sim.worldZ + eyeFwdZ * 0.14 + eyeRightZ * (sx + bobX)
            );
            camera.rotation.set(sim.camOrbitPitch + 0.14 + bobY * 0.32, sim.camOrbitYaw, 0);
          }
        } else {
          const isBedSeat = Boolean(activeSeatPose?.isBed);
          const baseFollowDist = activeSeatPose ? 2.55 : sim.onFootSprinting ? 3.25 : 2.95;
          const followDist = baseFollowDist * (activeSeatPose ? 1 : sim.camOrbitDistScale);
          const pivotY =
            sim.groundY +
            (isBedSeat
              ? 0.68
              : activeSeatPose
                ? 1.05
                : jumpEyeY + 1.38 - crouchEyeDrop * 0.54);
          const camYaw = isBedSeat ? activeSeatPose!.seatYaw : sim.camOrbitYaw;
          const camPitch = isBedSeat ? -0.38 : sim.camOrbitPitch;
          const orbCosP = Math.cos(camPitch);
          const orbSinP = Math.sin(camPitch);
          const orbRightX = Math.cos(camYaw);
          const orbRightZ = -Math.sin(camYaw);
          const desX = isBedSeat
            ? activeSeatPose!.seatX + 1.85 + orbRightX * sx * 0.4
            : sim.worldX + Math.sin(camYaw) * orbCosP * followDist + orbRightX * sx;
          const desY = isBedSeat
            ? sim.groundY + 1.92 + sy
            : Math.max(sim.groundY + 0.25, pivotY - orbSinP * followDist + sy);
          const desZ = isBedSeat
            ? activeSeatPose!.seatZ + 2.15
            : sim.worldZ + Math.cos(camYaw) * orbCosP * followDist + orbRightZ * sx;
          if (inInterior && activeIntRigCam) {
            const clamped = activeIntRigCam.clampCameraPosition(
              sim.worldX,
              sim.groundY + jumpEyeY,
              sim.worldZ,
              desX,
              desY,
              desZ
            );
            if (!sim.interiorCamPos) {
              sim.interiorCamPos = { x: clamped.x, y: clamped.y, z: clamped.z };
            } else {
              const rawX = THREE.MathUtils.damp(sim.interiorCamPos.x, clamped.x, 15, dt);
              const rawY = THREE.MathUtils.damp(sim.interiorCamPos.y, clamped.y, 15, dt);
              const rawZ = THREE.MathUtils.damp(sim.interiorCamPos.z, clamped.z, 15, dt);
              sim.interiorCamPos = activeIntRigCam.clampCameraPosition(
                sim.worldX,
                sim.groundY + jumpEyeY,
                sim.worldZ,
                rawX,
                rawY,
                rawZ
              );
            }
            camera.position.set(sim.interiorCamPos.x, sim.interiorCamPos.y, sim.interiorCamPos.z);
            camera.lookAt(
              isBedSeat ? activeSeatPose!.seatX - 0.08 : sim.worldX,
              pivotY,
              sim.worldZ
            );
          } else {
            sim.interiorCamPos = null;
            camera.position.set(desX, desY, desZ);
            camera.lookAt(sim.worldX, pivotY, sim.worldZ);
          }
        }
      } else if (stateRefs.current.playerVehicleMode === 'marshrutka') {
        if (playerCharacterRig) playerCharacterRig.rootGroup.visible = false;
        if (droppedBagRig && sim.droppedBag?.active) {
          droppedBagRig.rootGroup.visible = sim.droppedBag.location === 'street';
        }
        if (cockpitRig) cockpitRig.cockpitGroup.visible = false;
        if (superbikeRig) superbikeRig.rootGroup.visible = false;
        if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
        if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
        for (const mKey of PERSONAL_MOBILITY_ORDER) {
          const mRig = sim.playerMobilityRigs[mKey];
          if (mRig) mRig.rootGroup.visible = false;
        }
        const activeShift = stateRefs.current.careerState.activeTransitShift;
        const marshRig = ensurePlayerMarshrutkaRig(activeShift?.routeId || 'marsh_7');
        const isFirstPersonVeh = camMode !== CameraMode.Chase;
        marshRig.rootGroup.visible = !isFirstPersonVeh;
        marshRig.rootGroup.position.set(sim.worldX, sim.groundY + sim.hopY, sim.worldZ);
        marshRig.rootGroup.rotation.set(0, sim.headingYaw, 0);
        if (!isFirstPersonVeh) {
          marshRig.updateVisuals({
            speedKmh: sim.speed,
            steerAngle: sim.steerFiltered * 0.42,
            pitchAngle: sim.pitchAngle,
            rollAngle: sim.steerFiltered * Math.min(0.06, Math.abs(sim.speed) / 700),
            isBraking: brake,
            doorOpen: Boolean(activeShift?.doorOpen),
            dt,
          });
        }

        if (isFirstPersonVeh) {
          vehicleCockpitManager.setVisible(camMode === CameraMode.Cockpit ? 'marshrutka' : null);
          const headYaw = THREE.MathUtils.clamp(sim.vehCamOrbitYaw, -0.85, 0.85);
          const headPitch = THREE.MathUtils.clamp(sim.vehCamOrbitPitch, -0.28, 0.24);
          if (camMode === CameraMode.Cockpit && (Math.abs(headYaw) > 0.001 || Math.abs(headPitch) > 0.001)) {
            vehicleCockpitManager.cockpitGroup.rotation.set(-headPitch, -headYaw, 0, 'ZXY');
          } else {
            vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          }
          camera.position.set(
            sim.worldX + fwdX * 1.15 - rightX * 0.34 + rightX * sx,
            sim.groundY + sim.hopY + 2.02 + vib + sy,
            sim.worldZ + fwdZ * 1.15 - rightZ * 0.34 + rightZ * sx
          );
          camera.rotation.set(sim.pitchAngle * 0.72 + headPitch, sim.headingYaw + headYaw, sim.steerFiltered * 0.04);
        } else {
          vehicleCockpitManager.setVisible(null);
          vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          const vYaw = sim.headingYaw + sim.vehCamOrbitYaw;
          const vPitch = sim.vehCamOrbitPitch + sim.pitchAngle * 0.25;
          const vDist = 7.6 * sim.camOrbitDistScale;
          const vPivotY = sim.groundY + sim.hopY * 0.55 + 1.95;
          camera.position.set(
            sim.worldX + Math.sin(vYaw) * Math.cos(vPitch) * vDist + rightX * sx,
            Math.max(sim.groundY + 0.5, vPivotY - Math.sin(vPitch) * vDist + sy),
            sim.worldZ + Math.cos(vYaw) * Math.cos(vPitch) * vDist + rightZ * sx
          );
          camera.rotation.set(vPitch, vYaw, 0);
        }
      } else if (stateRefs.current.playerVehicleMode === 'taxi') {
        if (playerCharacterRig) playerCharacterRig.rootGroup.visible = false;
        if (droppedBagRig && sim.droppedBag?.active) {
          droppedBagRig.rootGroup.visible = sim.droppedBag.location === 'street';
        }
        if (cockpitRig) cockpitRig.cockpitGroup.visible = false;
        if (superbikeRig) superbikeRig.rootGroup.visible = false;
        if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
        if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
        for (const mKey of PERSONAL_MOBILITY_ORDER) {
          const mRig = sim.playerMobilityRigs[mKey];
          if (mRig) mRig.rootGroup.visible = false;
        }
        const activeTaxi = stateRefs.current.careerState.activeTaxiOrder;
        const tRig = ensurePlayerTaxiRig(activeTaxi?.tier || 'economy');
        const isFirstPersonVeh = camMode !== CameraMode.Chase;
        tRig.rootGroup.visible = !isFirstPersonVeh;
        tRig.rootGroup.position.set(sim.worldX, sim.groundY + sim.hopY, sim.worldZ);
        tRig.rootGroup.rotation.set(0, sim.headingYaw, 0);
        if (!isFirstPersonVeh) {
          tRig.updateVisuals({
            speedKmh: sim.speed,
            steerAngle: sim.steerFiltered * 0.42,
            pitchAngle: sim.pitchAngle,
            rollAngle: sim.steerFiltered * Math.min(0.05, Math.abs(sim.speed) / 780),
            isBraking: brake,
            doorOpen: Boolean(activeTaxi?.doorOpen),
            dt,
          });
        }

        if (isFirstPersonVeh) {
          vehicleCockpitManager.setVisible(camMode === CameraMode.Cockpit ? 'taxi' : null);
          const headYaw = THREE.MathUtils.clamp(sim.vehCamOrbitYaw, -0.85, 0.85);
          const headPitch = THREE.MathUtils.clamp(sim.vehCamOrbitPitch, -0.28, 0.24);
          if (camMode === CameraMode.Cockpit && (Math.abs(headYaw) > 0.001 || Math.abs(headPitch) > 0.001)) {
            vehicleCockpitManager.cockpitGroup.rotation.set(-headPitch, -headYaw, 0, 'ZXY');
          } else {
            vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          }
          camera.position.set(
            sim.worldX + fwdX * 0.22 - rightX * 0.32 + rightX * sx,
            sim.groundY + sim.hopY + 1.26 + vib + sy,
            sim.worldZ + fwdZ * 0.22 - rightZ * 0.32 + rightZ * sx
          );
          camera.rotation.set(sim.pitchAngle * 0.75 + headPitch, sim.headingYaw + headYaw, sim.steerFiltered * 0.05);
        } else {
          vehicleCockpitManager.setVisible(null);
          vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          const vYaw = sim.headingYaw + sim.vehCamOrbitYaw;
          const vPitch = sim.vehCamOrbitPitch + sim.pitchAngle * 0.22;
          const vDist = 5.4 * sim.camOrbitDistScale;
          const vPivotY = sim.groundY + sim.hopY * 0.55 + 1.58;
          camera.position.set(
            sim.worldX + Math.sin(vYaw) * Math.cos(vPitch) * vDist + rightX * sx,
            Math.max(sim.groundY + 0.45, vPivotY - Math.sin(vPitch) * vDist + sy),
            sim.worldZ + Math.cos(vYaw) * Math.cos(vPitch) * vDist + rightZ * sx
          );
          camera.rotation.set(vPitch, vYaw, 0);
        }
      } else if (stateRefs.current.playerVehicleMode === 'car') {
        if (playerCharacterRig) playerCharacterRig.rootGroup.visible = false;
        if (droppedBagRig && sim.droppedBag?.active) {
          droppedBagRig.rootGroup.visible = sim.droppedBag.location === 'street';
        }
        if (cockpitRig) cockpitRig.cockpitGroup.visible = false;
        if (superbikeRig) superbikeRig.rootGroup.visible = false;
        if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
        if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
        for (const mKey of PERSONAL_MOBILITY_ORDER) {
          const mRig = sim.playerMobilityRigs[mKey];
          if (mRig) mRig.rootGroup.visible = false;
        }
        const ownedCar =
          stateRefs.current.autoBusiness.ownedCars.find(
            (c) => c.id === stateRefs.current.activeOwnedCarId
          ) ?? stateRefs.current.autoBusiness.ownedCars[0];
        const isFirstPersonVeh = camMode !== CameraMode.Chase;
        if (ownedCar) {
          const carRig = ensurePlayerCarRig(ownedCar);
          if (carRig && sim.playerCarRoot) {
            sim.playerCarRoot.visible = !isFirstPersonVeh;
            sim.playerCarRoot.position.set(sim.worldX, sim.groundY + sim.hopY, sim.worldZ);
            sim.playerCarRoot.rotation.set(0, sim.headingYaw, 0);
            if (!isFirstPersonVeh) {
              carRig.setBrakeLights(brake);
              carRig.setReverseLights?.(sim.speed < -0.5);
              carRig.updateVisuals({
                forwardSpeed: sim.speed,
                steerAngle: sim.steerFiltered * 0.42,
                pitch: sim.pitchAngle,
                roll: sim.steerFiltered * Math.min(0.05, Math.abs(sim.speed) / 760),
                nitroActive: sim.isBoosting,
                shieldActive: false,
                dt,
              });
              sim.playerCarCond?.updateAnimation(elapsed);
            }
          }
        }
        if (isFirstPersonVeh) {
          vehicleCockpitManager.setVisible(camMode === CameraMode.Cockpit ? 'car' : null);
          const headYaw = THREE.MathUtils.clamp(sim.vehCamOrbitYaw, -0.85, 0.85);
          const headPitch = THREE.MathUtils.clamp(sim.vehCamOrbitPitch, -0.28, 0.24);
          if (camMode === CameraMode.Cockpit && (Math.abs(headYaw) > 0.001 || Math.abs(headPitch) > 0.001)) {
            vehicleCockpitManager.cockpitGroup.rotation.set(-headPitch, -headYaw, 0, 'ZXY');
          } else {
            vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          }
          camera.position.set(
            sim.worldX + fwdX * 0.22 - rightX * 0.32 + rightX * sx,
            sim.groundY + sim.hopY + 1.24 + vib + sy,
            sim.worldZ + fwdZ * 0.22 - rightZ * 0.32 + rightZ * sx
          );
          camera.rotation.set(sim.pitchAngle * 0.75 + headPitch, sim.headingYaw + headYaw, sim.steerFiltered * 0.055);
        } else {
          vehicleCockpitManager.setVisible(null);
          vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          const vYaw = sim.headingYaw + sim.vehCamOrbitYaw;
          const vPitch = sim.vehCamOrbitPitch + sim.pitchAngle * 0.22;
          const vDist = 5.6 * sim.camOrbitDistScale;
          const vPivotY = sim.groundY + sim.hopY * 0.55 + 1.54;
          camera.position.set(
            sim.worldX + Math.sin(vYaw) * Math.cos(vPitch) * vDist + rightX * sx,
            Math.max(sim.groundY + 0.45, vPivotY - Math.sin(vPitch) * vDist + sy),
            sim.worldZ + Math.cos(vYaw) * Math.cos(vPitch) * vDist + rightZ * sx
          );
          camera.rotation.set(vPitch, vYaw, 0);
        }
      } else if (
        stateRefs.current.playerVehicleMode === 'moped' ||
        stateRefs.current.playerVehicleMode === 'quad' ||
        stateRefs.current.playerVehicleMode === 'escooter' ||
        stateRefs.current.playerVehicleMode === 'skateboard'
      ) {
        const activeMobId = stateRefs.current.playerVehicleMode;
        if (playerCharacterRig) playerCharacterRig.rootGroup.visible = false;
        if (droppedBagRig && sim.droppedBag?.active) {
          droppedBagRig.rootGroup.visible = sim.droppedBag.location === 'street';
        }
        if (cockpitRig) cockpitRig.cockpitGroup.visible = false;
        if (superbikeRig) superbikeRig.rootGroup.visible = false;
        if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
        if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
        if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
        for (const mKey of PERSONAL_MOBILITY_ORDER) {
          const otherRig = sim.playerMobilityRigs[mKey];
          if (otherRig && mKey !== activeMobId) otherRig.rootGroup.visible = false;
        }
        const mRig = ensurePlayerMobilityRig(activeMobId);
        const isFirstPersonVeh = camMode !== CameraMode.Chase;
        mRig.setRiderMounted(true);
        mRig.rootGroup.visible = !isFirstPersonVeh;
        mRig.rootGroup.position.set(sim.worldX, sim.groundY, sim.worldZ);
        mRig.rootGroup.rotation.set(0, sim.headingYaw, 0);
        if (!isFirstPersonVeh) {
          mRig.updateVisuals({
            speedKmh: sim.speed,
            steerAngle: sim.steerFiltered * 0.36,
            leanAngle: sim.leanAngle,
            pitchAngle: sim.pitchAngle,
            altitudeMeters: Math.max(0, sim.hopY),
            trickFlipRoll: activeMobId === 'skateboard' ? sim.skateFlipRoll : 0,
            trickSpinYaw: activeMobId === 'skateboard' ? sim.skateSpinYaw : 0,
            trickOlliePitch: activeMobId === 'skateboard' ? sim.skateOlliePitch : 0,
            isGrinding: activeMobId === 'skateboard' ? sim.skateGrinding : false,
            isGrabbing: activeMobId === 'skateboard' ? sim.skateGrab01 > 0.5 : false,
            throttle01: sim.throttlePos,
            timeSec: elapsed,
            dt,
          });
        }
        if (isFirstPersonVeh) {
          vehicleCockpitManager.setVisible(camMode === CameraMode.Cockpit ? activeMobId : null);
          const headYaw = THREE.MathUtils.clamp(sim.vehCamOrbitYaw, -0.85, 0.85);
          const headPitch = THREE.MathUtils.clamp(sim.vehCamOrbitPitch, -0.28, 0.24);
          if (camMode === CameraMode.Cockpit && (Math.abs(headYaw) > 0.001 || Math.abs(headPitch) > 0.001)) {
            vehicleCockpitManager.cockpitGroup.rotation.set(-headPitch, -headYaw, 0, 'ZXY');
          } else {
            vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          }
          const eyeFwd = activeMobId === 'quad' ? 0.08 : activeMobId === 'moped' ? 0.06 : activeMobId === 'escooter' ? 0.04 : 0;
          const eyeH = activeMobId === 'quad' ? 1.28 : activeMobId === 'moped' ? 1.26 : activeMobId === 'escooter' ? 1.62 : 1.64;
          const basePitch = activeMobId === 'skateboard' ? -0.065 + sim.pitchAngle * 0.65 : -0.015 + sim.pitchAngle * 0.8;
          const baseRoll = activeMobId === 'quad' ? sim.steerFiltered * 0.09 : sim.leanAngle * 0.22;
          camera.position.set(
            sim.worldX + fwdX * eyeFwd + rightX * sx,
            sim.groundY + sim.hopY + eyeH + vib + sy,
            sim.worldZ + fwdZ * eyeFwd + rightZ * sx
          );
          camera.rotation.set(basePitch + headPitch, sim.headingYaw + headYaw, baseRoll);
        } else {
          vehicleCockpitManager.setVisible(null);
          vehicleCockpitManager.cockpitGroup.rotation.set(0, 0, 0, 'YXZ');
          const camBack = (activeMobId === 'quad' ? 4.35 : activeMobId === 'skateboard' ? 3.4 : 3.75) * sim.camOrbitDistScale;
          const camPivotUp = activeMobId === 'quad' ? 1.44 : activeMobId === 'skateboard' ? 1.2 : 1.3;
          const vYaw = sim.headingYaw + sim.vehCamOrbitYaw;
          const vPitch = sim.vehCamOrbitPitch + sim.pitchAngle * 0.28;
          camera.position.set(
            sim.worldX + Math.sin(vYaw) * Math.cos(vPitch) * camBack + rightX * sx,
            Math.max(sim.groundY + 0.35, camPivotUp + sim.groundY + sim.hopY * 0.65 - Math.sin(vPitch) * camBack + sy),
            sim.worldZ + Math.cos(vYaw) * Math.cos(vPitch) * camBack + rightZ * sx
          );
          camera.rotation.set(
            vPitch,
            vYaw,
            Math.abs(sim.vehCamOrbitYaw) < 0.35 ? sim.leanAngle * 0.22 : 0
          );
        }
      } else if (camMode === CameraMode.Chase) {
        vehicleCockpitManager.setVisible(null);
        if (playerCharacterRig) playerCharacterRig.rootGroup.visible = false;
        if (droppedBagRig && sim.droppedBag?.active) {
          droppedBagRig.rootGroup.visible = sim.droppedBag.location === 'street';
        }
        if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
        if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
        if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
        for (const mKey of PERSONAL_MOBILITY_ORDER) {
          const mRig = sim.playerMobilityRigs[mKey];
          if (mRig) mRig.rootGroup.visible = false;
        }
        if (cockpitRig) cockpitRig.cockpitGroup.visible = false;
        const bike = ensureSuperbikeRig();
        bike.setRiderMounted?.(true);
        bike.rootGroup.visible = true;
        bike.rootGroup.scale.setScalar(1.0);
        bike.rootGroup.position.set(sim.worldX, sim.groundY, sim.worldZ);
        bike.rootGroup.rotation.set(0, sim.headingYaw, 0);
        bike.updateVisuals({
          speedKmh: sim.speed,
          steerAngle: sim.leanAngle,
          pitchAngle: sim.pitchAngle,
          wheelieAngle: sim.wheelieAngle,
          forkCompression: sim.forkDive,
          backfireIntensity: backfireFlameIntensity,
          throttle01: sim.throttlePos,
          brake01: sim.brakePos,
          clutch01: sim.clutchPos,
          altitudeMeters: Math.max(0, sim.hopY),
          isBoosting: sim.isBoosting,
          timeSec: elapsed,
          dt,
        });

        const vYaw = sim.headingYaw + sim.vehCamOrbitYaw;
        const vPitch = sim.vehCamOrbitPitch + sim.pitchAngle * 0.35 + sim.wheelieAngle * 0.18;
        const vDist = 4.25 * sim.camOrbitDistScale;
        const vPivotY = sim.groundY + sim.hopY * 0.62 + 1.36;
        camera.position.set(
          sim.worldX + Math.sin(vYaw) * Math.cos(vPitch) * vDist + rightX * sx,
          Math.max(sim.groundY + 0.35, vPivotY - Math.sin(vPitch) * vDist + sy),
          sim.worldZ + Math.cos(vYaw) * Math.cos(vPitch) * vDist + rightZ * sx
        );
        camera.rotation.set(
          vPitch,
          vYaw,
          Math.abs(sim.vehCamOrbitYaw) < 0.35 ? sim.leanAngle * 0.26 : 0
        );
      } else {
        vehicleCockpitManager.setVisible(null);
        if (playerCharacterRig) playerCharacterRig.rootGroup.visible = false;
        if (droppedBagRig && sim.droppedBag?.active) {
          droppedBagRig.rootGroup.visible = sim.droppedBag.location === 'street';
        }
        if (playerMarshrutkaRig) playerMarshrutkaRig.rootGroup.visible = false;
        if (playerTaxiRig) playerTaxiRig.rootGroup.visible = false;
        if (sim.playerCarRoot) sim.playerCarRoot.visible = false;
        for (const mKey of PERSONAL_MOBILITY_ORDER) {
          const mRig = sim.playerMobilityRigs[mKey];
          if (mRig) mRig.rootGroup.visible = false;
        }
        if (camMode === CameraMode.Cockpit) {
          ensureCockpitRig().cockpitGroup.visible = true;
        } else if (cockpitRig) {
          cockpitRig.cockpitGroup.visible = false;
        }
        if (superbikeRig) {
          superbikeRig.setRiderMounted?.(true);
          superbikeRig.rootGroup.visible = false;
        }

        const wheelieLiftY = Math.sin(sim.wheelieAngle) * 0.42;
        const forkDipY = sim.forkDive * 0.042;
        camera.position.set(
          sim.worldX + rightX * sx,
          1.18 + bikeElevY + vib - Math.abs(sim.leanAngle) * 0.04 + wheelieLiftY - forkDipY + sy,
          sim.worldZ + rightZ * sx
        );
        camera.rotation.set(
          -0.012 + sim.pitchAngle + sim.wheelieAngle * 0.85,
          sim.headingYaw + sim.leanAngle * 0.03,
          sim.leanAngle * 0.24
        );
      }

      // Update Projected Vehicle Headlight SpotLight cleanly ahead of bumper (or keep parked vehicle's headlight shining when on foot)
      if (isOnFootRender && sim.parkedVehicle) {
        const parkedFwdOffset =
          sim.parkedVehicle.kind === 'marshrutka'
            ? 2.75
            : sim.parkedVehicle.kind === 'car' || sim.parkedVehicle.kind === 'taxi'
              ? 2.15
              : sim.parkedVehicle.kind === 'quad'
                ? 1.1
                : 0.85;
        envRig.updateBikeHeadlight(
          sim.parkedVehicle.worldX,
          sim.parkedVehicle.worldZ,
          sim.parkedVehicle.headingYaw,
          0,
          0,
          stateRefs.current.highBeam,
          sim.parkedVehicle.groundY,
          parkedFwdOffset
        );
      } else {
        const activeVM = stateRefs.current.playerVehicleMode;
        const activeFwdOffset =
          activeVM === 'marshrutka'
            ? 2.75
            : activeVM === 'car' || activeVM === 'taxi'
              ? 2.15
              : activeVM === 'quad'
                ? 1.1
                : 0.85;
        envRig.updateBikeHeadlight(
          sim.worldX,
          sim.worldZ,
          sim.headingYaw,
          sim.leanAngle,
          sim.pitchAngle + sim.wheelieAngle,
          stateRefs.current.highBeam,
          bikeElevY,
          activeFwdOffset
        );
      }

      envRig.updateEnvironment(
        'highway',
        sim.worldX,
        sim.worldZ,
        elapsed,
        dt,
        camera.position
      );

      // Zero-allocation 60fps projection for Waiter/Resident 3D speech bubble
      const speechAnchor = envRig.urbanLife.getPizzaSpeechAnchor();
      const bubbleEl = pizzaBubbleElRef.current;
      if (speechAnchor.active) {
        _speechProjVec.set(speechAnchor.worldX, speechAnchor.worldY, speechAnchor.worldZ);
        _speechProjVec.project(camera);
        if (_speechProjVec.z > -1 && _speechProjVec.z < 1) {
          const cw = canvasEl.clientWidth || window.innerWidth;
          const ch = canvasEl.clientHeight || window.innerHeight;
          const px = Math.max(140, Math.min(cw - 140, (_speechProjVec.x * 0.5 + 0.5) * cw));
          const py = Math.max(88, Math.min(ch - 115, (-_speechProjVec.y * 0.5 + 0.5) * ch));
          if (bubbleEl) {
            bubbleEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
            bubbleEl.style.opacity = '1';
          }
        } else if (bubbleEl) {
          bubbleEl.style.opacity = '0';
        }
        const speechKey = `${speechAnchor.speakerName}|${speechAnchor.subtitle}|${speechAnchor.line}|${speechAnchor.mode}`;
        if (speechKey !== lastSpeechKeyRef.current) {
          lastSpeechKeyRef.current = speechKey;
          setPizzaSpeechData({
            speakerName: speechAnchor.speakerName,
            subtitle: speechAnchor.subtitle,
            line: speechAnchor.line,
            accentHex: speechAnchor.accentHex,
            mode: speechAnchor.mode,
          });
        }
      } else {
        if (bubbleEl) bubbleEl.style.opacity = '0';
        if (lastSpeechKeyRef.current !== '') {
          lastSpeechKeyRef.current = '';
          setPizzaSpeechData(null);
        }
      }

      // Compute real-time 2D GPS guidance & update 60fps radar ref
      const activeShiftForGps =
        stateRefs.current.playerVehicleMode === 'marshrutka'
          ? stateRefs.current.careerState.activeTransitShift
          : null;
      if (activeShiftForGps) {
        if (sim.transitLastStopIndex !== activeShiftForGps.currentStopIndex) {
          sim.transitLastStopIndex = activeShiftForGps.currentStopIndex;
          sim.transitWaypointIndex = 0;
        }
      } else {
        sim.transitWaypointIndex = 0;
        sim.transitLastStopIndex = 0;
      }
      const activeTransitStop = activeShiftForGps
        ? activeShiftForGps.stops[activeShiftForGps.currentStopIndex] ?? null
        : null;
      const activeTransitWps = activeTransitStop?.routeWaypoints;
      if (activeTransitWps && activeTransitWps.length > 0) {
        while (
          sim.transitWaypointIndex < activeTransitWps.length &&
          Math.hypot(
            activeTransitWps[sim.transitWaypointIndex].worldX - sim.worldX,
            activeTransitWps[sim.transitWaypointIndex].worldZ - sim.worldZ
          ) < 34
        ) {
          sim.transitWaypointIndex += 1;
        }
      }
      const interiorExitForMap =
        stateRefs.current.interiorKind === 'dacha' ? DACHA_ENTRANCE_ANCHOR : PLAYER_HOME_ANCHOR;
      const mapWorldX = inInterior ? interiorExitForMap.porchWorldX : sim.worldX;
      const mapWorldZ = inInterior ? interiorExitForMap.porchWorldZ : sim.worldZ;

      const activeTaxiOrderForGps =
        !activeTransitStop &&
        stateRefs.current.careerState.activeTaxiOrder &&
        (stateRefs.current.playerVehicleMode === 'taxi' || sim.parkedVehicle?.kind === 'taxi')
          ? stateRefs.current.careerState.activeTaxiOrder
          : null;
      const activeTaxiTarget = activeTaxiOrderForGps
        ? {
            phase: activeTaxiOrderForGps.phase,
            worldX:
              activeTaxiOrderForGps.phase === 'to_pickup' ||
              activeTaxiOrderForGps.phase === 'boarding'
                ? activeTaxiOrderForGps.pickupWorldX
                : activeTaxiOrderForGps.dropoffWorldX,
            worldZ:
              activeTaxiOrderForGps.phase === 'to_pickup' ||
              activeTaxiOrderForGps.phase === 'boarding'
                ? activeTaxiOrderForGps.pickupWorldZ
                : activeTaxiOrderForGps.dropoffWorldZ,
            label:
              activeTaxiOrderForGps.phase === 'to_pickup' ||
              activeTaxiOrderForGps.phase === 'boarding'
                ? `Клиент: ${activeTaxiOrderForGps.pickupLabel}`
                : `Высадка: ${activeTaxiOrderForGps.dropoffLabel}`,
          }
        : null;
      const activePizzaTarget =
        activeTransitStop || activeTaxiTarget
          ? null
          : getActivePizzaTargetWorld(stateRefs.current.pizzaState);
      const customTargetNow = stateRefs.current.customGpsTarget;
      if (
        customTargetNow &&
        !inInterior &&
        Math.hypot(customTargetNow.worldX - sim.worldX, customTargetNow.worldZ - sim.worldZ) < 18
      ) {
        stateRefs.current.customGpsTarget = null;
        setCustomGpsTarget(null);
        gpsLiveRef.current.customTargetActive = false;
        gpsLiveRef.current.customTargetLabel = null;
        showPopup('ТОЧКА НА КАРТЕ ДОСТИГНУТА', 'cyan', customTargetNow.label);
      }
      const activeCustomTarget = stateRefs.current.customGpsTarget;
      const activeUnivMissionGps =
        !activeTransitStop &&
        !activeTaxiTarget &&
        !activePizzaTarget &&
        stateRefs.current.careerState.activeMission &&
        stateRefs.current.careerState.activeMission.status === 'active' &&
        stateRefs.current.careerState.activeMission.professionId !== 'pizza_courier' &&
        stateRefs.current.careerState.activeMission.professionId !== 'taxi_driver' &&
        !stateRefs.current.careerState.activeTransitShift &&
        !stateRefs.current.careerState.activeTaxiOrder
          ? {
              worldX: stateRefs.current.careerState.activeMission.destinationLocation.worldX,
              worldZ: stateRefs.current.careerState.activeMission.destinationLocation.worldZ,
            }
          : null;
      const missionWaypointCoordNow = getActiveMissionTargetCoord(stateRefs.current.missionState);
      const activeRaceForGps =
        sim.activeRaceState && sim.activeRaceTrack && !sim.activeRaceState.playerFinished
          ? {
              state: sim.activeRaceState,
              track: sim.activeRaceTrack,
              nextCp:
                sim.activeRaceTrack.checkpoints[sim.activeRaceState.nextCheckpointIndex] ??
                sim.activeRaceTrack.checkpoints[0],
            }
          : null;
      const gpsOverrideTarget = activeRaceForGps
        ? {
            worldX: activeRaceForGps.nextCp.worldX,
            worldZ: activeRaceForGps.nextCp.worldZ,
          }
        : activeTransitStop
          ? activeTransitWps && sim.transitWaypointIndex < activeTransitWps.length
            ? activeTransitWps[sim.transitWaypointIndex]
            : { worldX: activeTransitStop.worldX, worldZ: activeTransitStop.worldZ }
          : activeTaxiTarget ?? activePizzaTarget ?? activeUnivMissionGps ?? activeCustomTarget;

      const guidance = gpsOverrideTarget
        ? computeDynamicGpsGuidanceToWorld(
            mapWorldX,
            mapWorldZ,
            sim.headingYaw,
            surf.activeAxis,
            gpsOverrideTarget.worldX,
            gpsOverrideTarget.worldZ
          )
        : computeDynamicGpsGuidance(
            mapWorldX,
            mapWorldZ,
            sim.headingYaw,
            surf.activeAxis,
            sim.gpsTargetIx,
            sim.gpsTargetIz
          );

      let wfTargetX: number | null = null;
      let wfTargetZ: number | null = null;
      let wfLabel = '';
      let wfHex = '#22d3ee';
      let wfIsCustom = false;
      if (activeRaceForGps) {
        wfTargetX = activeRaceForGps.nextCp.worldX;
        wfTargetZ = activeRaceForGps.nextCp.worldZ;
        wfLabel = `Чекпоинт ${activeRaceForGps.state.nextCheckpointIndex + 1}/${activeRaceForGps.track.checkpoints.length}`;
        wfHex = activeRaceForGps.state.accentHex;
      } else if (activeTransitStop) {
        wfTargetX = gpsOverrideTarget?.worldX ?? activeTransitStop.worldX;
        wfTargetZ = gpsOverrideTarget?.worldZ ?? activeTransitStop.worldZ;
        wfLabel = activeTransitStop.name;
        wfHex = activeShiftForGps?.accentHex || '#facc15';
      } else if (activeTaxiTarget) {
        wfTargetX = activeTaxiTarget.worldX;
        wfTargetZ = activeTaxiTarget.worldZ;
        wfLabel = activeTaxiTarget.label;
        wfHex =
          activeTaxiTarget.phase === 'to_pickup' || activeTaxiTarget.phase === 'boarding'
            ? '#38bdf8'
            : '#facc15';
      } else if (activePizzaTarget) {
        wfTargetX = activePizzaTarget.worldX;
        wfTargetZ = activePizzaTarget.worldZ;
        wfLabel = activePizzaTarget.label;
        wfHex = '#fb923c';
      } else if (activeUnivMissionGps) {
        wfTargetX = activeUnivMissionGps.worldX;
        wfTargetZ = activeUnivMissionGps.worldZ;
        wfLabel =
          stateRefs.current.careerState.activeMission?.destinationLocation.label ?? 'Цель задания';
        wfHex = '#38bdf8';
      } else if (activeCustomTarget) {
        wfTargetX = activeCustomTarget.worldX;
        wfTargetZ = activeCustomTarget.worldZ;
        wfLabel = activeCustomTarget.label;
        wfHex = activeCustomTarget.label.includes('Дача')
          ? '#4ade80'
          : activeCustomTarget.label.includes('Мой дом')
            ? '#10b981'
            : activeCustomTarget.label.includes('Авторынок') ||
                activeCustomTarget.label.includes('Автосалон')
              ? '#f59e0b'
              : '#22d3ee';
        wfIsCustom = true;
      } else if (missionWaypointCoordNow) {
        wfTargetX = missionWaypointCoordNow.ix * CITY_BLOCK_PITCH;
        wfTargetZ = missionWaypointCoordNow.iz * CITY_BLOCK_PITCH;
        wfLabel = missionWaypointCoordNow.districtLabel;
        wfHex = '#a855f7';
      }

      if (!inInterior && activeCustomTarget) {
        const distCustom = Math.hypot(
          activeCustomTarget.worldX - sim.worldX,
          activeCustomTarget.worldZ - sim.worldZ
        );
        const cBeaconHex = activeCustomTarget.label.includes('Дача')
          ? '#4ade80'
          : activeCustomTarget.label.includes('Мой дом')
            ? '#10b981'
            : activeCustomTarget.label.includes('Авторынок') ||
                activeCustomTarget.label.includes('Автосалон')
              ? '#f59e0b'
              : '#22d3ee';
        ensureCustomBeaconRig().update(
          true,
          activeCustomTarget.worldX,
          activeCustomTarget.worldZ,
          cBeaconHex,
          distCustom <= 28,
          elapsed
        );
      } else if (customBeaconRig) {
        customBeaconRig.group.visible = false;
      }

      if (!inInterior && wfTargetX !== null && wfTargetZ !== null) {
        const vModeWf = stateRefs.current.playerVehicleMode;
        const wfIsOnFootFirstPerson = isOnFootRender && camMode !== CameraMode.Chase;
        const wfIsVehFirstPerson =
          !isOnFootRender &&
          (camMode === CameraMode.Cockpit || camMode === CameraMode.Visor);
        const wfIsFirstPerson = wfIsVehFirstPerson || wfIsOnFootFirstPerson;

        const wfLookYaw = wfIsOnFootFirstPerson ? sim.camOrbitYaw : sim.headingYaw;
        const wfFwdX = -Math.sin(wfLookYaw);
        const wfFwdZ = -Math.cos(wfLookYaw);

        const wfArrowY = wfIsVehFirstPerson
          ? camera.position.y + (vModeWf === 'marshrutka' ? 0.36 : 0.32)
          : wfIsOnFootFirstPerson
            ? camera.position.y + 0.3
            : sim.groundY +
              sim.hopY +
              (vModeWf === 'marshrutka'
                ? 3.85
                : vModeWf === 'car' || vModeWf === 'taxi'
                  ? 3.25
                  : vModeWf === 'quad'
                    ? 2.95
                    : 2.88);
        const wfAnchorX = wfIsFirstPerson ? sim.worldX + wfFwdX * 3.8 : sim.worldX;
        const wfAnchorZ = wfIsFirstPerson ? sim.worldZ + wfFwdZ * 3.8 : sim.worldZ;
        const camDx = camera.position.x - sim.worldX;
        const camDz = camera.position.z - sim.worldZ;
        const wfCamYaw = wfIsFirstPerson
          ? wfLookYaw
          : camDx * camDx + camDz * camDz > 0.04
            ? Math.atan2(camDx, camDz)
            : sim.headingYaw;
        ensureWayfinderArrowRig().update(
          true,
          wfAnchorX,
          wfArrowY,
          wfAnchorZ,
          wfTargetX,
          wfTargetZ,
          wfCamYaw,
          wfHex,
          elapsed,
          wfIsFirstPerson ? 0.42 : 0.92,
          wfIsFirstPerson ? 0.60 : 0.54
        );
      } else if (wayfinderArrowRig) {
        wayfinderArrowRig.group.visible = false;
      }

      gpsLiveRef.current.playerWorldX = mapWorldX;
      gpsLiveRef.current.playerWorldZ = mapWorldZ;
      gpsLiveRef.current.playerHeadingYaw = sim.headingYaw;
      gpsLiveRef.current.cornerWorldX = guidance.cornerWorldX;
      gpsLiveRef.current.cornerWorldZ = guidance.cornerWorldZ;
      gpsLiveRef.current.waypointWorldX = guidance.waypointWorldX;
      gpsLiveRef.current.waypointWorldZ = guidance.waypointWorldZ;
      gpsLiveRef.current.elapsedSec = elapsed;
      gpsLiveRef.current.traffic = traffic;
      const radarPois: GpsRadarPoi[] = [];
      for (let rIdx = 0; rIdx < cachedRadarPois.length; rIdx++) {
        const rp = cachedRadarPois[rIdx];
        radarPois.push({ kind: rp.kind, worldX: rp.worldX, worldZ: rp.worldZ });
      }
      const activeGaiList = envRig.urbanLife.gaiCheckpointZones;
      for (let gIdx = 0; gIdx < activeGaiList.length; gIdx++) {
        const gz = activeGaiList[gIdx];
        if (gz.active) {
          radarPois.push({ kind: 'gai', worldX: gz.worldX, worldZ: gz.worldZ });
        }
      }
      radarPois.push({
        kind: 'player_home',
        worldX: PLAYER_HOME_ANCHOR.porchWorldX,
        worldZ: PLAYER_HOME_ANCHOR.porchWorldZ,
      });
      radarPois.push({
        kind: 'race_paddock',
        worldX: RACE_PADDOCK_ANCHOR.worldX,
        worldZ: RACE_PADDOCK_ANCHOR.worldZ,
      });
      if (sim.parkedVehicle) {
        radarPois.push({
          kind: 'parked_vehicle',
          worldX: sim.parkedVehicle.worldX,
          worldZ: sim.parkedVehicle.worldZ,
        });
      }
      gpsLiveRef.current.pois = radarPois;
      gpsLiveRef.current.raceMode = activeRaceForGps
        ? {
            active: true,
            accentHex: activeRaceForGps.state.accentHex,
            trackOutline: activeRaceForGps.track.mapOutline,
            nextCheckpointWorldX: activeRaceForGps.nextCp.worldX,
            nextCheckpointWorldZ: activeRaceForGps.nextCp.worldZ,
            rivals: activeRaceForGps.state.rivals.map((r) => ({
              worldX: r.worldX,
              worldZ: r.worldZ,
              bodyHex: r.spec.bodyHex,
            })),
          }
        : null;
      gpsLiveRef.current.pizzaTargetActive = Boolean(activePizzaTarget);
      gpsLiveRef.current.pizzaTargetWorldX = activePizzaTarget?.worldX;
      gpsLiveRef.current.pizzaTargetWorldZ = activePizzaTarget?.worldZ;
      gpsLiveRef.current.pizzaTargetLabel = activePizzaTarget?.label ?? null;
      gpsLiveRef.current.pizzaTargetPhase = activePizzaTarget?.phase ?? null;
      gpsLiveRef.current.taxiTargetActive = Boolean(activeTaxiTarget);
      gpsLiveRef.current.taxiTargetPhase = activeTaxiTarget?.phase ?? null;
      gpsLiveRef.current.taxiTargetWorldX = activeTaxiTarget?.worldX;
      gpsLiveRef.current.taxiTargetWorldZ = activeTaxiTarget?.worldZ;
      gpsLiveRef.current.taxiTargetLabel = activeTaxiTarget?.label ?? null;
      gpsLiveRef.current.customTargetActive = Boolean(
        !activeRaceForGps &&
          !activeTransitStop &&
          !activeTaxiTarget &&
          !activePizzaTarget &&
          !activeUnivMissionGps &&
          activeCustomTarget
      );
      gpsLiveRef.current.customTargetLabel = activeCustomTarget?.label ?? null;
      gpsLiveRef.current.homeTargetActive = Boolean(
        !activeRaceForGps &&
          !activeTransitStop &&
          !activeTaxiTarget &&
          !activePizzaTarget &&
          activeCustomTarget &&
          (Math.hypot(
            activeCustomTarget.worldX - PLAYER_HOME_ANCHOR.approachWorldX,
            activeCustomTarget.worldZ - PLAYER_HOME_ANCHOR.approachWorldZ
          ) < 16 ||
            Math.hypot(
              activeCustomTarget.worldX - PLAYER_HOME_ANCHOR.porchWorldX,
              activeCustomTarget.worldZ - PLAYER_HOME_ANCHOR.porchWorldZ
            ) < 16)
      );
      gpsLiveRef.current.missionTargetActive = Boolean(
        !activeRaceForGps &&
          !activeTransitStop &&
          !activeTaxiTarget &&
          !activePizzaTarget &&
          (activeUnivMissionGps || activeCustomTarget || missionWaypointCoordNow)
      );
      gpsLiveRef.current.transitRoute = activeShiftForGps
        ? {
            accentHex: activeShiftForGps.accentHex,
            activeStopIndex: activeShiftForGps.currentStopIndex,
            pathPoints: activeShiftForGps.routePathPoints,
            stops: activeShiftForGps.stops.map((s) => ({
              worldX: s.worldX,
              worldZ: s.worldZ,
              status: s.status,
              name: s.name,
            })),
          }
        : null;
      const nearbyBusStops: Array<{ worldX: number; worldZ: number }> = [];
      const bStops = envRig.urbanLife.busStopZones;
      for (let i = 0; i < bStops.length; i++) {
        const zs = bStops[i];
        if (zs.active && Math.hypot(zs.worldX - sim.worldX, zs.worldZ - sim.worldZ) < 380) {
          nearbyBusStops.push({ worldX: zs.worldX, worldZ: zs.worldZ });
        }
      }
      const mStops = envRig.urbanLife.marshrutkaStopZones;
      for (let i = 0; i < mStops.length; i++) {
        const zs = mStops[i];
        if (zs.active && Math.hypot(zs.worldX - sim.worldX, zs.worldZ - sim.worldZ) < 380) {
          nearbyBusStops.push({ worldX: zs.worldX, worldZ: zs.worldZ });
        }
      }
      gpsLiveRef.current.busStops = nearbyBusStops;

      // 360° Mirror Blind-Spot Detection + Live Dynamic Rear-View Mirror Blips!
      let warnLeft = false;
      let warnRight = false;
      const mirrorBlips: MirrorVehicleBlip[] = [];
      for (let i = 0; i < traffic.length; i++) {
        if (sim.activeRaceState && !isTrafficSlotActiveInRace(i, sim.activeRaceState.difficulty)) continue;
        const tc = traffic[i];
        const rdx = tc.worldX - sim.worldX;
        const rdz = tc.worldZ - sim.worldZ;
        const pLong = rdx * fwdX + rdz * fwdZ;
        const pLat = rdx * rightX + rdz * rightZ;
        if (pLong > -28 && pLong < 6) {
          if (pLat < -0.9 && pLat > -5.5) warnLeft = true;
          if (pLat > 0.9 && pLat < 5.5) warnRight = true;
        }
        if (pLong < -1.2 && pLong > -88 && Math.abs(pLat) < 15.5) {
          mirrorBlips.push({
            relLat: pLat,
            relDistBack: -pLong,
            bodyHex: tc.bodyHex,
            isEmergency: tc.isEmergency,
            isHeavy: tc.isHeavyTransit,
          });
        }
      }
      const mirrorParked = envRig.urbanLife.parkedVehicles;
      for (let i = 0; i < mirrorParked.length; i++) {
        const pv = mirrorParked[i];
        const rdx = pv.worldX - sim.worldX;
        const rdz = pv.worldZ - sim.worldZ;
        const pLong = rdx * fwdX + rdz * fwdZ;
        const pLat = rdx * rightX + rdz * rightZ;
        if (pLong < -1.5 && pLong > -65 && Math.abs(pLat) < 15.5) {
          mirrorBlips.push({
            relLat: pLat,
            relDistBack: -pLong,
            bodyHex: pv.hasHazardsOn ? '#facc15' : '#475569',
            isEmergency: false,
            isHeavy: pv.halfLength > 2.7,
          });
        }
      }
      const mirrorTrams = envRig.urbanLife.tramVehicles;
      for (let i = 0; i < mirrorTrams.length; i++) {
        const tr = mirrorTrams[i];
        if (!tr.active) continue;
        const rdx = tr.worldX - sim.worldX;
        const rdz = tr.worldZ - sim.worldZ;
        const pLong = rdx * fwdX + rdz * fwdZ;
        const pLat = rdx * rightX + rdz * rightZ;
        if (pLong > -30 && pLong < 8) {
          if (pLat < -0.9 && pLat > -5.8) warnLeft = true;
          if (pLat > 0.9 && pLat < 5.8) warnRight = true;
        }
        if (pLong < -1.5 && pLong > -92 && Math.abs(pLat) < 15.5) {
          mirrorBlips.push({
            relLat: pLat,
            relDistBack: -pLong,
            bodyHex: '#dc2626',
            isEmergency: false,
            isHeavy: true,
          });
        }
      }

      const oncomingFlag = !isOnFootRender && surf.isWrongWay && sim.speed > 42;

      if (cockpitRig && cockpitRig.cockpitGroup.visible) {
        cockpitRig.updateCockpit(
          {
            speedKmh: sim.speed,
            maxSpeedKmh: effMaxBoostSpeed,
            rideMode: stateRefs.current.rideMode,
            transmissionMode: stateRefs.current.transmissionMode,
            manualGear: sim.manualGear,
            revLimiterActive: sim.revLimiterActive,
            highBeam: stateRefs.current.highBeam,
            weatherPreset: stateRefs.current.weatherPreset,
            throttle01: sim.throttlePos,
            brake01: sim.brakePos,
            clutch01: sim.clutchPos,
            forkDive01: sim.forkDive,
            wheelieAngle: sim.wheelieAngle,
            mirrorBlips,
            hp: sim.hp,
            nitro: sim.nitro,
            combo: sim.combo,
            isAccelerating: gas || sim.isBoosting || (!sim.parkedLatch && !brake && sim.speed > 10),
            isBoosting: sim.isBoosting,
            isBraking: brake,
            isOncoming: oncomingFlag,
            warnLeft,
            warnRight,
            bodyHex: activePaint.bodyHex,
            neonHex: activePaint.neonHex,
            dashboardStyle: stateRefs.current.dashboardStyle,
            timeSec: elapsed,
          },
          sim.leanAngle,
          sim.leanVel,
          dt
        );
      } else if (
        camMode === CameraMode.Cockpit &&
        stateRefs.current.playerVehicleMode !== 'bike' &&
        stateRefs.current.playerVehicleMode !== 'on_foot'
      ) {
        const vKind = stateRefs.current.playerVehicleMode as CockpitVehicleKind;
        const activeOwned =
          vKind === 'car'
            ? (stateRefs.current.autoBusiness.ownedCars.find(
                (c) => c.id === stateRefs.current.activeOwnedCarId
              ) ?? stateRefs.current.autoBusiness.ownedCars[0])
            : undefined;
        const activeTaxiNow = stateRefs.current.careerState.activeTaxiOrder;
        const activeShiftNow = stateRefs.current.careerState.activeTransitShift;
        const activeMobUnit =
          vKind === 'quad' || vKind === 'moped' || vKind === 'escooter' || vKind === 'skateboard'
            ? stateRefs.current.autoBusiness.ownedMobility[vKind]
            : undefined;
        const fuelFrac =
          vKind === 'car'
            ? Math.max(0, Math.min(1, (sim.ownedCarFuelMap[activeOwned?.id ?? ''] ?? 48) / 56))
            : vKind === 'taxi'
              ? Math.max(0, Math.min(1, sim.taxiFuelLiters / TAXI_FUEL_MAX_LITERS))
              : vKind === 'marshrutka'
                ? Math.max(0, Math.min(1, sim.marshrutkaFuelLiters / MARSHRUTKA_FUEL_MAX_LITERS))
                : vKind === 'quad'
                  ? Math.max(0, Math.min(1, sim.quadFuelLiters / 20))
                  : vKind === 'moped'
                    ? Math.max(0, Math.min(1, sim.mopedFuelLiters / 12))
                    : 1;
        const vBodyHex =
          vKind === 'car'
            ? (activeOwned?.upgrades.paintHex ?? '#0ea5e9')
            : vKind === 'taxi'
              ? activeTaxiNow?.tier === 'business_vip'
                ? '#1e293b'
                : activeTaxiNow?.tier === 'night_transfer'
                  ? '#4f46e5'
                  : activeTaxiNow?.tier === 'comfort'
                    ? '#f59e0b'
                    : '#facc15'
              : vKind === 'marshrutka' || vKind === 'bus'
                ? (activeShiftNow?.accentHex ?? (vKind === 'bus' ? '#0ea5e9' : '#facc15'))
                : (activeMobUnit?.bodyHex ?? PERSONAL_MOBILITY_SPECS[vKind]?.defaultBodyHex ?? '#0ea5e9');
        const vNeonHex =
          vKind === 'car'
            ? (activeOwned?.upgrades.neonHex ?? '#00f2ff')
            : vKind === 'taxi'
              ? '#facc15'
              : vKind === 'marshrutka' || vKind === 'bus'
                ? (activeShiftNow?.accentHex ?? (vKind === 'bus' ? '#38bdf8' : '#f59e0b'))
                : (activeMobUnit?.neonHex ?? PERSONAL_MOBILITY_SPECS[vKind]?.defaultNeonHex ?? '#00f2ff');
        const taxiDistM = activeTaxiNow
          ? Math.hypot(
              (activeTaxiNow.phase === 'to_pickup' ? activeTaxiNow.pickupWorldX : activeTaxiNow.dropoffWorldX) - sim.worldX,
              (activeTaxiNow.phase === 'to_pickup' ? activeTaxiNow.pickupWorldZ : activeTaxiNow.dropoffWorldZ) - sim.worldZ
            )
          : undefined;
        const marshStop = activeShiftNow?.stops[activeShiftNow.currentStopIndex];
        vehicleCockpitManager.update(
          vKind,
          {
            speedKmh: sim.speed,
            maxSpeedKmh:
              vKind === 'car'
                ? 240
                : vKind === 'taxi'
                  ? 185
                  : vKind === 'marshrutka'
                    ? 135
                    : vKind === 'bus'
                      ? 105
                      : (PERSONAL_MOBILITY_SPECS[vKind]?.maxSpeedKmh ?? 70),
            steerFiltered: sim.steerFiltered,
            leanAngle: sim.leanAngle,
            throttle01: sim.throttlePos,
            brake01: sim.brakePos,
            isBoosting: sim.isBoosting,
            highBeam: stateRefs.current.highBeam,
            weatherPreset: stateRefs.current.weatherPreset,
            timeSec: elapsed,
            bodyHex: vBodyHex,
            neonHex: vNeonHex,
            warnLeft,
            warnRight,
            mirrorBlips,
            fuelFraction: fuelFrac,
            isFuelEmpty: sim.isFuelEmpty,
            oncomingFlag,
            hp: sim.hp,
            nitro: sim.nitro,
            dashboardStyle: stateRefs.current.dashboardStyle,
            carTitle: activeOwned ? `${activeOwned.brand} ${activeOwned.modelName}` : undefined,
            carConditionPct: activeOwned ? evaluateCarMarketValuation(activeOwned).overallConditionPct : undefined,
            taxiTier: activeTaxiNow?.tier,
            taxiPhase: activeTaxiNow?.phase,
            taxiFareUsd: activeTaxiNow?.meterFareCredits,
            taxiRemainingSec: activeTaxiNow?.remainingSec,
            taxiClientName: activeTaxiNow?.clientName,
            taxiDoorOpen: activeTaxiNow?.doorOpen,
            taxiDistanceM: taxiDistM,
            marshRouteNum: activeShiftNow?.routeNumber,
            marshRouteTitle: activeShiftNow?.routeTitle,
            marshPassengers: activeShiftNow?.passengersOnboard,
            marshCapacity: activeShiftNow?.maxCapacity,
            marshDoorOpen: activeShiftNow?.doorOpen,
            marshStopLabel: marshStop?.name,
            marshScheduleDeltaSec: activeShiftNow?.scheduleDeltaSec,
            marshIsBoarding: Boolean(activeShiftNow?.isBoardingNow),
            marshBoardedDone: Math.max(
              0,
              (activeShiftNow?.boardingTotal ?? 0) - (activeShiftNow?.boardingRemaining ?? 0)
            ),
            marshBoardTotal: activeShiftNow?.boardingTotal ?? 0,
            marshAlightingDone: Math.max(
              0,
              (activeShiftNow?.alightingTotal ?? 0) - (activeShiftNow?.alightingRemaining ?? 0)
            ),
            marshAlightingTotal: activeShiftNow?.alightingTotal ?? 0,
            marshBoardingPct: marshStop ? Math.round(marshStop.dwellProgress01 * 100) : 0,
            marshWaitingAtStop: marshStop?.waitingPassengers ?? 0,
            skateOlliePitch: vKind === 'skateboard' ? sim.skateOlliePitch : 0,
            skateFlipRoll: vKind === 'skateboard' ? sim.skateFlipRoll : 0,
            skateSpinYaw: vKind === 'skateboard' ? sim.skateSpinYaw : 0,
            skateGrinding: vKind === 'skateboard' ? sim.skateGrinding : false,
            skateGrab01: vKind === 'skateboard' ? sim.skateGrab01 : 0,
          },
          dt
        );
      }

      const engineRunning = !isOnFootRender && !sim.isFuelEmpty;
      const curSoundMode = stateRefs.current.playerVehicleMode;
      const soundProfile:
        | 'superbike'
        | 'moped_2stroke'
        | 'quad_atv'
        | 'escooter_ev'
        | 'skateboard_street' =
        curSoundMode === 'moped'
          ? 'moped_2stroke'
          : curSoundMode === 'quad'
            ? 'quad_atv'
            : curSoundMode === 'escooter'
              ? 'escooter_ev'
              : curSoundMode === 'skateboard'
                ? 'skateboard_street'
                : 'superbike';
      audio.updateTelemetry(
        !stateRefs.current.isGameOver &&
          !stateRefs.current.isPaused &&
          !stateRefs.current.isStoOpen &&
          !stateRefs.current.isDealershipOpen &&
          !stateRefs.current.isPizzaDispatchOpen &&
          !stateRefs.current.isPizzaResultOpen &&
          !stateRefs.current.isProfessionsHubOpen &&
          !stateRefs.current.isTransitModalOpen &&
          !stateRefs.current.isTransitResultOpen &&
          !stateRefs.current.isTaxiDispatchOpen &&
          !stateRefs.current.isTaxiResultOpen &&
          !stateRefs.current.isUniversalResultOpen &&
          !stateRefs.current.isMidnightGpOpen &&
          !stateRefs.current.isRaceResultOpen &&
          !stateRefs.current.isAutoNpcOpen &&
          !stateRefs.current.isGarageFleetOpen &&
          !stateRefs.current.isPcBrowserOpen,
        isOnFootRender ? 0 : sim.speed,
        effMaxBaseSpeed,
        !isOnFootRender && sim.isBoosting,
        !isOnFootRender && sim.wheelieAngle > 0.1,
        0,
        0,
        0,
        false,
        dt,
        !isOnFootRender && isManualBox ? sim.manualGear : 0,
        !isOnFootRender && sim.revLimiterActive,
        engineRunning,
        soundProfile
      );

      // Throttled 20Hz React HUD Sync
      const nowMs = performance.now();
      if (nowMs - lastUiSync > 50) {
        lastUiSync = nowMs;
        setSpeedKmh(Math.round(sim.speed));
        setDistance(Math.floor(sim.distance));
        setScore(Math.floor(sim.score));
        setNitro(Math.round(sim.nitro));
        setHp(Math.round(sim.hp));
        setCombo(Number(sim.combo.toFixed(1)));
        setComboPct(Math.round((sim.comboTimer / 4.2) * 100));
        setIsOncomingLane(oncomingFlag);
        setManualGear(sim.manualGear);
        setRevLimiterUi(!isOnFootRender && sim.revLimiterActive);
        setIsWheelieUi(!isOnFootRender && sim.wheelieAngle > 0.09);

        setDistrictName(surf.districtName);
        setCurrentStreet(surf.currentStreetName);
        setNextTurnDir(guidance.turnDir);
        setNextTurnMeters(guidance.metersToTurn);
        setNextStreetName(guidance.targetStreetName);

        if (wfTargetX !== null && wfTargetZ !== null && !inInterior) {
          const wfDx = wfTargetX - sim.worldX;
          const wfDz = wfTargetZ - sim.worldZ;
          const wfDist = Math.round(Math.hypot(wfDx, wfDz));
          const wfFwdDot = wfDx * fwdX + wfDz * fwdZ;
          const wfRightDot = wfDx * rightX + wfDz * rightZ;
          const rawDeg = Math.round(Math.atan2(wfRightDot, wfFwdDot) * (180 / Math.PI));
          const snappedDeg = Math.round(rawDeg / 2) * 2;
          const distBucket = wfDist < 120 ? wfDist : Math.round(wfDist / 5) * 5;
          const navKey = `${wfLabel}|${distBucket}|${snappedDeg}|${guidance.turnDir}|${Math.round(guidance.metersToTurn / 10)}|${guidance.targetStreetName}|${wfHex}|${wfIsCustom ? 1 : 0}`;
          if (navKey !== lastNavGuideKeyRef.current) {
            lastNavGuideKeyRef.current = navKey;
            setNavGuideHud({
              label: wfLabel,
              distanceMeters: wfDist,
              relativeBearingDeg: snappedDeg,
              turnDir: guidance.turnDir,
              metersToTurn: guidance.metersToTurn,
              nextStreetName: guidance.targetStreetName,
              accentHex: wfHex,
              isCustom: wfIsCustom,
            });
          }
        } else if (lastNavGuideKeyRef.current !== '') {
          lastNavGuideKeyRef.current = '';
          setNavGuideHud(null);
        }

        const vModeHud = stateRefs.current.playerVehicleMode;
        const vModeFuelHud =
          vModeHud === 'on_foot' ? stateRefs.current.lastDrivenVehicleMode : vModeHud;
        const hudCarId = stateRefs.current.activeOwnedCarId;
        const isZeroFuelHud =
          vModeFuelHud === 'escooter' || vModeFuelHud === 'skateboard';
        const curFuelHud = isZeroFuelHud
          ? 100
          : vModeFuelHud === 'marshrutka'
            ? sim.marshrutkaFuelLiters
            : vModeFuelHud === 'taxi'
              ? sim.taxiFuelLiters
              : vModeFuelHud === 'car'
                ? (hudCarId ? (sim.ownedCarFuelMap[hudCarId] ?? 48) : 48)
                : vModeFuelHud === 'quad'
                  ? sim.quadFuelLiters
                  : vModeFuelHud === 'moped'
                    ? sim.mopedFuelLiters
                    : sim.bikeFuelLiters;
        const curMaxHud = isZeroFuelHud
          ? 100
          : vModeFuelHud === 'marshrutka'
            ? MARSHRUTKA_FUEL_MAX_LITERS
            : vModeFuelHud === 'taxi'
              ? TAXI_FUEL_MAX_LITERS
              : vModeFuelHud === 'car'
                ? 56
                : vModeFuelHud === 'quad'
                  ? 20
                  : vModeFuelHud === 'moped'
                    ? 12
                    : BIKE_FUEL_MAX_LITERS;
        const curEmptyHud = !isZeroFuelHud && curFuelHud <= 0.01;
        const fKey = `${vModeHud}|${vModeFuelHud}|${curFuelHud.toFixed(1)}|${curMaxHud}|${curEmptyHud ? 1 : 0}`;
        if (fKey !== lastFuelUiKeyRef.current) {
          lastFuelUiKeyRef.current = fKey;
          setFuelLitersUi(curFuelHud);
          setFuelMaxUi(curMaxHud);
          setIsFuelEmptyUi(curEmptyHud);
        }
        setIsSprintingOnFoot(vModeHud === 'on_foot' && sim.onFootSprinting);
        setIsCrouchingOnFoot(vModeHud === 'on_foot' && sim.onFootCrouch01 > 0.45);

        let nextNearHome = false;
        if (
          vModeHud === 'on_foot' &&
          !inInterior &&
          !stateRefs.current.isGameOver &&
          !stateRefs.current.isPaused &&
          !stateRefs.current.isIntercomOpen
        ) {
          const dHome = Math.min(
            Math.hypot(PLAYER_HOME_ANCHOR.porchWorldX - sim.worldX, PLAYER_HOME_ANCHOR.porchWorldZ - sim.worldZ),
            Math.hypot(PLAYER_HOME_ANCHOR.doorWorldX - sim.worldX, PLAYER_HOME_ANCHOR.doorWorldZ - sim.worldZ)
          );
          nextNearHome = dHome <= 4.0;
        }
        if (nextNearHome !== lastNearHomeKeyRef.current) {
          lastNearHomeKeyRef.current = nextNearHome;
          setNearHomePorchPrompt(nextNearHome);
        }

        let nextIntPrompt: string | null = null;
        let nextElevUi: {
          currentFloor: number;
          targetFloor: number;
          isMoving: boolean;
          playerInsideCab: boolean;
        } | null = null;
        const activeIntRigHud =
          stateRefs.current.interiorKind === 'dacha'
            ? sim.playerDachaRig
            : sim.playerApartmentRig;
        if (inInterior && activeIntRigHud) {
          nextIntPrompt = activeIntRigHud.getInteractPrompt(
            sim.worldX,
            sim.worldZ,
            sim.groundY,
            stateRefs.current.seatedFurnitureId
          );
          if (stateRefs.current.interiorKind === 'apartment') {
            const elState = activeIntRigHud.getElevatorState(sim.worldX, sim.worldZ);
            if (elState.playerInsideCab) {
              nextElevUi = elState;
            }
          }
        }
        const intKey = nextIntPrompt || '';
        if (intKey !== lastInteriorPromptKeyRef.current) {
          lastInteriorPromptKeyRef.current = intKey;
          setInteriorPrompt(nextIntPrompt);
        }
        const elevKey = nextElevUi
          ? `${nextElevUi.currentFloor}|${nextElevUi.targetFloor}|${nextElevUi.isMoving ? 1 : 0}`
          : '';
        if (elevKey !== lastElevatorKeyRef.current) {
          lastElevatorKeyRef.current = elevKey;
          setElevatorUiState(nextElevUi);
        }

        let nextParkedPrompt: {
          kind: 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId;
          distanceM: number;
        } | null = null;
        if (!inInterior && vModeHud === 'on_foot' && sim.parkedVehicle) {
          const dPv = Math.hypot(
            sim.parkedVehicle.worldX - sim.worldX,
            sim.parkedVehicle.worldZ - sim.worldZ
          );
          if (dPv <= 3.85) {
            nextParkedPrompt = {
              kind: sim.parkedVehicle.kind,
              distanceM: Math.round(dPv * 10) / 10,
            };
          }
        }
        const parkedKey = nextParkedPrompt
          ? `${nextParkedPrompt.kind}|${Math.round(nextParkedPrompt.distanceM)}`
          : '';
        if (parkedKey !== lastParkedPromptKeyRef.current) {
          lastParkedPromptKeyRef.current = parkedKey;
          setNearParkedVehiclePrompt(nextParkedPrompt);
        }

        let nextWorldPrompt: AutoWorldInteractTarget | null = null;
        if (
          !inInterior &&
          !stateRefs.current.isGameOver &&
          !stateRefs.current.isPaused &&
          !stateRefs.current.isAutoNpcOpen &&
          !stateRefs.current.isGarageFleetOpen &&
          !stateRefs.current.isPcBrowserOpen
        ) {
          nextWorldPrompt = envRig.autoWorld.queryNearestInteraction(
            sim.worldX,
            sim.worldZ,
            vModeHud === 'on_foot'
          );
        }
        const wKey = nextWorldPrompt
          ? `${nextWorldPrompt.kind}|${Math.round(nextWorldPrompt.distanceM)}|${nextWorldPrompt.kind === 'npc' ? nextWorldPrompt.statusActivity : ''}`
          : '';
        if (wKey !== lastWorldPromptKeyRef.current) {
          lastWorldPromptKeyRef.current = wKey;
          setWorldInteractPrompt(nextWorldPrompt);
        }

        const nextSkateHud =
          vModeHud === 'skateboard'
            ? {
                trickName: sim.skateAirTrickName || (sim.skateGrinding ? '50-50 Grind' : 'Свободное катание'),
                comboScore: Math.round(sim.skateComboScore),
                totalScore: Math.round(sim.skateTotalScore),
                isGrinding: sim.skateGrinding,
              }
            : null;
        const sHudKey = nextSkateHud
          ? `${nextSkateHud.trickName}|${nextSkateHud.comboScore}|${nextSkateHud.totalScore}|${nextSkateHud.isGrinding ? 1 : 0}`
          : '';
        if (sHudKey !== lastSkateHudKeyRef.current) {
          lastSkateHudKeyRef.current = sHudKey;
          setSkateTrickHud(nextSkateHud);
        }

        let nextBagUi: {
          active: boolean;
          bagName: string;
          nearby: boolean;
          distanceM: number;
          sameLocation: boolean;
        } | null = null;
        if (sim.droppedBag?.active && vModeHud === 'on_foot') {
          const sameLoc = sim.droppedBag.location === (inInterior ? 'interior' : 'street');
          const dBag = Math.hypot(sim.droppedBag.worldX - sim.worldX, sim.droppedBag.worldZ - sim.worldZ);
          const bagSpec = PLAYER_BAGS.find((b) => b.id === sim.droppedBag?.bagId);
          nextBagUi = {
            active: true,
            bagName: bagSpec?.name || 'Сумочка',
            nearby: sameLoc && dBag <= 2.85,
            distanceM: Math.round(dBag * 10) / 10,
            sameLocation: sameLoc,
          };
        }
        const bagUiKey = nextBagUi
          ? `${nextBagUi.bagName}|${nextBagUi.nearby ? 1 : 0}|${nextBagUi.sameLocation ? 1 : 0}|${Math.round(nextBagUi.distanceM)}`
          : '';
        if (bagUiKey !== lastDroppedBagKeyRef.current) {
          lastDroppedBagKeyRef.current = bagUiKey;
          setDroppedBagUi(nextBagUi);
        }

        const hudVenue = inInterior
          ? {
              kind: 'none' as InteractiveVenueKind,
              chainName: '',
              zoneKey: '',
              inForecourt: false,
              inServiceZone: false,
            }
          : queryCityVenueZone(sim.worldX, sim.worldZ);
        let nextPump: {
          chainName: string;
          zoneKey: string;
          pricePerLiter: number;
          neededLiters: number;
          fullCostUsd: number;
          tenLitersCostUsd: number;
          ready: boolean;
        } | null = null;
        if (
          hudVenue.kind === 'gas_station' &&
          hudVenue.inServiceZone &&
          Math.abs(sim.speed) < 28 &&
          !stateRefs.current.isGameOver &&
          !stateRefs.current.isPaused &&
          !stateRefs.current.isStoOpen &&
          !stateRefs.current.isDealershipOpen &&
          !stateRefs.current.isPizzaDispatchOpen &&
          !stateRefs.current.isProfessionsHubOpen &&
          !stateRefs.current.isTransitModalOpen
        ) {
          const pricePerLiter = getGasStationPricePerLiter(hudVenue.chainName);
          const neededLiters = Math.max(0, curMaxHud - curFuelHud);
          const fullCostUsd = Math.round(neededLiters * pricePerLiter * 100) / 100;
          const tenLitersCostUsd =
            Math.round(Math.min(neededLiters, 10) * pricePerLiter * 100) / 100;
          nextPump = {
            chainName: hudVenue.chainName,
            zoneKey: hudVenue.zoneKey || hudVenue.chainName,
            pricePerLiter,
            neededLiters,
            fullCostUsd,
            tenLitersCostUsd,
            ready: neededLiters >= 0.15,
          };
        }
        const gpKey = nextPump
          ? `${nextPump.zoneKey}|${nextPump.neededLiters.toFixed(1)}|${nextPump.fullCostUsd.toFixed(2)}`
          : '';
        if (gpKey !== lastGasPumpKeyRef.current) {
          lastGasPumpKeyRef.current = gpKey;
          setGasStationPumpInfo(nextPump);
        }

        if (hudVenue.kind !== 'none' && hudVenue.inServiceZone && hudVenue.zoneKey) {
          const cd = sim.marketCooldowns[hudVenue.zoneKey] || 0;
          if (cd > 0) {
            setVenueHudStatus({
              venueType: hudVenue.kind,
              chainName: hudVenue.chainName,
              mode: 'cooldown',
              pct: 100,
              cooldownSec: Math.ceil(cd),
            });
          } else {
            const reqDur =
              hudVenue.kind === 'restaurant_drive_thru'
                ? 0.2
                : hudVenue.kind === 'supermarket'
                  ? 0.5
                  : hudVenue.kind === 'amusement_park' ||
                      hudVenue.kind === 'casino' ||
                      hudVenue.kind === 'cinema' ||
                      hudVenue.kind === 'pc_club'
                    ? 0.34
                    : hudVenue.kind === 'sto' || hudVenue.kind === 'car_dealership'
                      ? 0.32
                      : hudVenue.kind === 'pizzeria'
                        ? 0.25
                      : hudVenue.kind === 'gas_station'
                        ? 0.28
                        : 0.18;
            setVenueHudStatus({
              venueType: hudVenue.kind,
              chainName: hudVenue.chainName,
              mode: 'active',
              pct: Math.min(100, Math.round((sim.parkingDwellTimer / reqDur) * 100)),
              cooldownSec: 0,
            });
          }
        } else if (hudVenue.kind !== 'none' && hudVenue.inForecourt) {
          setVenueHudStatus({
            venueType: hudVenue.kind,
            chainName: hudVenue.chainName,
            mode: 'forecourt',
            pct: 0,
            cooldownSec: 0,
          });
        } else {
          setVenueHudStatus(null);
        }

        if (stateRefs.current.bestDistance > bestDistance) {
          setBestDistance(stateRefs.current.bestDistance);
        }

        if (stateRefs.current.missionState !== lastSyncedMissionRef.current) {
          lastSyncedMissionRef.current = stateRefs.current.missionState;
          setMissionState(stateRefs.current.missionState);
        }
        if (stateRefs.current.pizzaState !== lastSyncedPizzaRef.current) {
          lastSyncedPizzaRef.current = stateRefs.current.pizzaState;
          setPizzaState(stateRefs.current.pizzaState);
        }
        if (stateRefs.current.careerState !== lastSyncedCareerRef.current) {
          lastSyncedCareerRef.current = stateRefs.current.careerState;
          setCareerState(stateRefs.current.careerState);
        }
        if (
          (stateRefs.current.missionState.activeMission ||
            stateRefs.current.pizzaState.activeOrder ||
            stateRefs.current.careerState.activeTransitShift ||
            stateRefs.current.careerState.activeTaxiOrder ||
            stateRefs.current.careerState.activeMission ||
            sim.parkedVehicle) &&
          Math.hypot(sim.worldX - lastHudPosRef.current.x, sim.worldZ - lastHudPosRef.current.z) >= 0.5
        ) {
          lastHudPosRef.current = { x: sim.worldX, z: sim.worldZ };
          setHudPos({ x: sim.worldX, z: sim.worldZ });
        }

        // Sync interactive [E] Pizza Pickup / Dropoff prompt badge (deduplicated)
        const aoHud = stateRefs.current.pizzaState.activeOrder;
        let nextPrompt: {
          mode: 'pickup' | 'dropoff';
          ready: boolean;
          label: string;
          subLabel: string;
          accentHex: string;
        } | null = null;

        if (
          aoHud &&
          !sim.pizzaParkLock &&
          !envRig.urbanLife.isPizzaCutsceneActive() &&
          !stateRefs.current.isGameOver &&
          !stateRefs.current.isPaused &&
          !stateRefs.current.isPizzaDispatchOpen &&
          !stateRefs.current.isPizzaResultOpen
        ) {
          const pLoc = getPizzeriaById(aoHud.pizzeriaId);
          if (aoHud.phase === 'picking_up') {
            const dPick = Math.hypot(pLoc.worldX - sim.worldX, pLoc.worldZ - sim.worldZ);
            if (dPick <= PIZZA_PICKUP_RADIUS_METERS) {
              const ready = Math.abs(sim.speed) <= 42;
              nextPrompt = {
                mode: 'pickup',
                ready,
                label: ready
                  ? '[E] Позвать официанта и забрать пиццу'
                  : 'Притормозите у пиццерии (< 42 км/ч) и нажмите [E]',
                subLabel: `${pLoc.name} · ${aoHud.pizzaTitle}`,
                accentHex: pLoc.accentHex,
              };
            }
          } else {
            const ptLoc = getDeliveryPointById(aoHud.targetPointId);
            const dDrop = Math.hypot(ptLoc.worldX - sim.worldX, ptLoc.worldZ - sim.worldZ);
            if (dDrop <= PIZZA_DROPOFF_RADIUS_METERS) {
              const ready = Math.abs(sim.speed) <= 42;
              nextPrompt = {
                mode: 'dropoff',
                ready,
                label: ready
                  ? `[E] Передать заказ жильцу · ${aoHud.clientName}`
                  : `Притормозите у подъезда №${ptLoc.porchNum} (< 42 км/ч) для [E]`,
                subLabel: `${ptLoc.title} · Подъезд ${ptLoc.porchNum} · кв. ${aoHud.clientApartment}`,
                accentHex: pLoc.accentHex,
              };
            }
          }
        }

        const interactKey = nextPrompt
          ? `${nextPrompt.mode}|${nextPrompt.ready ? 1 : 0}|${nextPrompt.label}|${nextPrompt.subLabel}`
          : '';
        if (interactKey !== lastInteractKeyRef.current) {
          lastInteractKeyRef.current = interactKey;
          setPizzaInteractPrompt(nextPrompt);
        }

        // Sync interactive [E] Midnight GP Paddock Prompt (deduplicated)
        const distPaddockHud = Math.hypot(
          RACE_PADDOCK_ANCHOR.worldX - sim.worldX,
          RACE_PADDOCK_ANCHOR.worldZ - sim.worldZ
        );
        const nextPaddockPrompt = Boolean(
          stateRefs.current.screenMode === 'highway' &&
            !inInterior &&
            !sim.activeRaceState &&
            !aoHud &&
            !stateRefs.current.careerState.activeTransitShift &&
            !stateRefs.current.careerState.activeTaxiOrder &&
            !stateRefs.current.isGameOver &&
            !stateRefs.current.isPaused &&
            !stateRefs.current.isStoOpen &&
            !stateRefs.current.isDealershipOpen &&
            !stateRefs.current.isPizzaDispatchOpen &&
            !stateRefs.current.isProfessionsHubOpen &&
            !stateRefs.current.isMidnightGpOpen &&
            !stateRefs.current.isRaceResultOpen &&
            distPaddockHud <= 28
        );
        if (nextPaddockPrompt !== lastPaddockPromptKeyRef.current) {
          lastPaddockPromptKeyRef.current = nextPaddockPrompt;
          setPaddockInteractPrompt(nextPaddockPrompt);
        }

        // Sync interactive [E] Public Transit Bus/Marshrutka Stop prompt (deduplicated)
        let nextStopPrompt: NearestStopAnchor | null = null;
        if (
          stateRefs.current.playerVehicleMode === 'bike' &&
          !sim.activeRaceState &&
          !nextPaddockPrompt &&
          !aoHud &&
          !stateRefs.current.isGameOver &&
          !stateRefs.current.isPaused &&
          !stateRefs.current.isStoOpen &&
          !stateRefs.current.isDealershipOpen &&
          !stateRefs.current.isPizzaDispatchOpen &&
          !stateRefs.current.isProfessionsHubOpen &&
          !stateRefs.current.isTransitModalOpen
        ) {
          const stopAnchor = findNearestCityStop(
            sim.worldX,
            sim.worldZ,
            envRig.urbanLife.busStopZones,
            envRig.urbanLife.marshrutkaStopZones
          );
          if (stopAnchor.found) {
            nextStopPrompt = stopAnchor;
          }
        }
        const nextStopKey = nextStopPrompt
          ? `${nextStopPrompt.stopName}|${nextStopPrompt.worldX}|${nextStopPrompt.worldZ}`
          : '';
        if (nextStopKey !== lastStopPromptKeyRef.current) {
          lastStopPromptKeyRef.current = nextStopKey;
          setStopInteractPrompt(nextStopPrompt);
        }

        // Sync interactive [E] Taxi Stand Dispatch prompt (deduplicated)
        let nextTaxiPrompt: NearestTaxiStandAnchor | null = null;
        if (
          stateRefs.current.playerVehicleMode === 'bike' &&
          !sim.activeRaceState &&
          !nextPaddockPrompt &&
          !aoHud &&
          !nextStopPrompt &&
          !stateRefs.current.careerState.activeTransitShift &&
          !stateRefs.current.careerState.activeTaxiOrder &&
          !stateRefs.current.isGameOver &&
          !stateRefs.current.isPaused &&
          !stateRefs.current.isStoOpen &&
          !stateRefs.current.isDealershipOpen &&
          !stateRefs.current.isPizzaDispatchOpen &&
          !stateRefs.current.isProfessionsHubOpen &&
          !stateRefs.current.isTransitModalOpen &&
          !stateRefs.current.isTaxiDispatchOpen &&
          !stateRefs.current.isTaxiResultOpen
        ) {
          const tStand = findNearestTaxiDispatchAnchor(sim.worldX, sim.worldZ);
          if (tStand.found) {
            nextTaxiPrompt = tStand;
          }
        }
        const nextTaxiKey = nextTaxiPrompt
          ? `${nextTaxiPrompt.venueName}|${nextTaxiPrompt.dockWorldX}|${nextTaxiPrompt.dockWorldZ}`
          : '';
        if (nextTaxiKey !== lastTaxiPromptKeyRef.current) {
          lastTaxiPromptKeyRef.current = nextTaxiKey;
          setTaxiInteractPrompt(nextTaxiPrompt);
        }

        if (sim.activeRaceState) {
          setActiveRaceUi({
            ...sim.activeRaceState,
            standings: [...sim.activeRaceState.standings],
          });
        }
      }

      permanentPaddockRig.rootGroup.visible = !inInterior;
      if (activeRaceRig) activeRaceRig.rootGroup.visible = !inInterior;
      if (composer) composer.render();
      else renderer.render(scene, camera);

      highwayFramesRendered++;
      if (!firstHighwayFrameDone) {
        firstHighwayFrameDone = true;
        stagedLoader.setStage('complete', 100, 'Город готов', '');
        setHighwayBootReady(true);
        glbWarmupTimer = window.setTimeout(() => {
          glbWarmupTimer = null;
          if (!disposed) {
            preloadFerrariGlb();
            warmUpDracoGlbCache();
          }
        }, 30000);
      }

      afterDraw().then(() => {
        if (!disposed) rafId = requestAnimationFrame(frame);
      });
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (glbWarmupTimer !== null) window.clearTimeout(glbWarmupTimer);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('mousemove', onMouseMoveLocked);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      if (document.pointerLockElement === mount) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);

      saveManager.flush();
      audio.dispose();
      cockpitRig?.dispose();
      vehicleCockpitManager.dispose();
      superbikeRig?.dispose();
      playerMarshrutkaRig?.dispose();
      playerTaxiRig?.dispose();
      simRef.current.playerCarCond?.dispose();
      simRef.current.playerCar3d?.dispose();
      for (const mKey of PERSONAL_MOBILITY_ORDER) {
        simRef.current.playerMobilityRigs[mKey]?.dispose();
      }
      playerCharacterRig?.dispose();
      droppedBagRig?.dispose();
      playerApartmentRig?.dispose();
      playerDachaRig?.dispose();
      transitBeaconRig?.dispose();
      taxiBeaconRig?.dispose();
      pizzaBeaconRig?.dispose();
      customBeaconRig?.dispose();
      wayfinderArrowRig?.dispose();
      towTruckRig?.dispose();
      permanentPaddockRig.dispose();
      activeRaceRig?.dispose();
      routeObstacleRig.dispose();
      envRig.dispose();
      entityFactory.dispose();
      bloomPass?.dispose();
      fxaaPass?.dispose();
      composerTarget?.dispose();
      composer?.dispose();
      renderer.dispose();
      if (canvasEl.parentNode === mount) {
        mount.removeChild(canvasEl);
      }
    };
  }, []);

  /* ==========================================================================
     POINTER HANDLERS (360° Turntable Drag + Free Mouse/Touch Camera Orbit)
     ========================================================================== */
  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    simRef.current.audio?.init();
    if (screenMode === 'garage') {
      simRef.current.isDraggingTurntable = true;
      simRef.current.lastPointerX = e.clientX;
      return;
    }
    if (isGameOver || isPaused) return;
    const sim = simRef.current;
    if (
      e.pointerType === 'mouse' ||
      stateRefs.current.playerVehicleMode === 'on_foot' ||
      showMobileControls ||
      sim.touchJoyActive
    ) {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      sim.isOrbitDragging = true;
      sim.lastOrbitPointerX = e.clientX;
      sim.lastOrbitPointerY = e.clientY;
      return;
    }
    const ratio = (e.clientX / window.innerWidth) * 2 - 1;
    sim.touchSteerActive = true;
    sim.touchSteerRatio = ratio;
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (screenMode === 'garage') {
      if (!simRef.current.isDraggingTurntable) return;
      const dx = e.clientX - simRef.current.lastPointerX;
      simRef.current.lastPointerX = e.clientX;
      simRef.current.turntableYaw += dx * 0.011;
      return;
    }
    const sim = simRef.current;
    if (sim.isOrbitDragging) {
      const dx = e.clientX - sim.lastOrbitPointerX;
      const dy = e.clientY - sim.lastOrbitPointerY;
      sim.lastOrbitPointerX = e.clientX;
      sim.lastOrbitPointerY = e.clientY;
      if (stateRefs.current.playerVehicleMode === 'on_foot') {
        sim.camOrbitYaw = Math.atan2(
          Math.sin(sim.camOrbitYaw - dx * 0.0058),
          Math.cos(sim.camOrbitYaw - dx * 0.0058)
        );
        const minP = stateRefs.current.cameraMode === CameraMode.Chase ? -0.68 : -0.58;
        const maxP = stateRefs.current.cameraMode === CameraMode.Chase ? 0.56 : 0.52;
        sim.camOrbitPitch = Math.max(minP, Math.min(maxP, sim.camOrbitPitch - dy * 0.0046));
      } else {
        sim.vehCamOrbitYaw = Math.atan2(
          Math.sin(sim.vehCamOrbitYaw - dx * 0.0056),
          Math.cos(sim.vehCamOrbitYaw - dx * 0.0056)
        );
        sim.vehCamOrbitPitch = Math.max(
          -0.56,
          Math.min(0.32, sim.vehCamOrbitPitch - dy * 0.0042)
        );
        sim.vehCamIdleTimer = 2.6;
      }
      return;
    }
    if (!sim.touchSteerActive) return;
    const ratio = (e.clientX / window.innerWidth) * 2 - 1;
    sim.touchSteerRatio = ratio;
  };

  const handleViewportPointerUp = () => {
    simRef.current.isDraggingTurntable = false;
    simRef.current.isOrbitDragging = false;
    simRef.current.touchSteerActive = false;
    simRef.current.touchSteerRatio = 0;
  };

  const handleJoystickChange = useCallback((st: JoystickState) => {
    const sim = simRef.current;
    const active = Math.abs(st.x) > 0.001 || Math.abs(st.y) > 0.001;
    sim.touchJoyActive = active;
    sim.touchJoyX = st.x;
    sim.touchJoyY = st.y;
    sim.touchJoySprint = st.sprint;
  }, []);

  const triggerMobileActionE = useCallback(() => {
    simRef.current.audio?.init();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true }));
  }, []);

  const handleMobileSpaceDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const sim = simRef.current;
    sim.audio?.init();
    const mode = stateRefs.current.playerVehicleMode;
    if (mode === 'on_foot') {
      sim.touchJumpPending = true;
    } else if (mode === 'skateboard' || mode === 'escooter') {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }));
    } else {
      sim.touchBoost = true;
    }
  }, []);

  const handleMobileSpaceUp = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const mode = stateRefs.current.playerVehicleMode;
    if (mode !== 'on_foot' && mode !== 'skateboard' && mode !== 'escooter') {
      simRef.current.touchBoost = false;
    }
  }, []);

  const handleMobileBoostDown = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const sim = simRef.current;
    sim.audio?.init();
    sim.touchBoost = true;
    if (stateRefs.current.playerVehicleMode === 'on_foot' && !sim.touchJoyActive) {
      sim.touchGas = true;
    }
  }, []);

  const handleMobileBoostUp = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const sim = simRef.current;
    sim.touchBoost = false;
    sim.touchGas = false;
  }, []);

  const hasActiveInteractPrompt = Boolean(
    nearParkedVehiclePrompt ||
      paddockInteractPrompt ||
      pizzaInteractPrompt ||
      taxiInteractPrompt ||
      stopInteractPrompt ||
      nearHomePorchPrompt ||
      interiorPrompt ||
      worldInteractPrompt
  );

  const previewSpec = BIKE_SPECS[previewBikeId];
  const previewPerf = computeEffectiveBikePerformance(previewSpec, upgradeLevels, equippedTire);
  const previewUnlocked = bestDistance >= previewSpec.unlockDistance;
  const previewPaint = bikePaints[previewBikeId] || {
    bodyHex: previewSpec.defaultBodyHex,
    neonHex: previewSpec.defaultNeonHex,
  };
  const equippedSpec = BIKE_SPECS[bikeId];
  const equippedPerf = computeEffectiveBikePerformance(equippedSpec, upgradeLevels, equippedTire);
  const activeTireSpec = TIRE_COMPOUNDS[equippedTire];
  const activeTrack = RADIO_TRACKS[radioTrackIdx] || RADIO_TRACKS[0];

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#04010c] select-none text-white touch-manipulation">
      {/* Full-Viewport 3D WebGL Canvas */}
      <div
        ref={canvasMountRef}
        onPointerDown={handleViewportPointerDown}
        onPointerMove={handleViewportPointerMove}
        onPointerUp={handleViewportPointerUp}
        onPointerCancel={handleViewportPointerUp}
        onPointerLeave={handleViewportPointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute inset-0 w-full h-full ${
          screenMode === 'garage' ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      />

      {/* Simple Fast Loading Screen (no 3D garage behind) */}
      <CyberLoadingOverlay isHighwayMode={screenMode === 'highway'} isReady={highwayBootReady} />

      {/* 1st-Person Helmet Visor Raindrops Overlay (Rain Weather + Helmeted Open Rides in Cockpit/Visor View) */}
      {screenMode === 'highway' &&
        weatherPreset === 'rain' &&
        cameraMode !== CameraMode.Chase &&
        (playerVehicleMode === 'bike' || playerVehicleMode === 'quad' || playerVehicleMode === 'moped') &&
        !isPaused &&
        !isGameOver && <VisorRainOverlay speedKmh={speedKmh} />}

      {/* Screen Feedback Flashes (City Only) */}
      {screenMode === 'highway' && damageFlash && (
        <div className="pointer-events-none absolute inset-0 bg-rose-600/25 border-4 border-rose-500/75 z-20" />
      )}
      {screenMode === 'highway' && dodgeSwipe === 'left' && (
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-cyan-400/20 to-transparent z-20" />
      )}
      {screenMode === 'highway' && dodgeSwipe === 'right' && (
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-cyan-400/20 to-transparent z-20" />
      )}

      {/* ====================================================================
         STRICT 3-ZONE TOP BAR CONTRACT (Garage Only — Highway uses Minimal HUD + Menu [M])
         ==================================================================== */}
      {!zenMode && screenMode === 'garage' && (
        <header className="pointer-events-none absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-8 px-4 sm:px-6 py-2.5 bg-[#05030e]/85 border-b border-white/10">
          {/* Zone 1: Back to Game Selector + Brand Wordmark */}
          <div className="pointer-events-auto flex items-center gap-3 shrink-0">
            {(onBackToLauncher || onBackToNeonDrift) && (
              <button
                onClick={() => {
                  saveManager.flush();
                  if (onBackToLauncher) onBackToLauncher();
                  else onBackToNeonDrift?.();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-display font-bold text-xs tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Вернуться к выбору игры"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
                <span>Игры</span>
              </button>
            )}
            <span className="font-display font-black tracking-wider text-sm sm:text-base text-white whitespace-nowrap shrink-0">
              NIGHT MOTO RACE
            </span>
          </div>

          {/* Zone 2: Clean Single-Line Nav & Utility Links */}
          <nav className="pointer-events-auto flex items-center gap-5 text-xs sm:text-sm font-medium text-slate-300">
            <button
              onClick={openGarage}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                screenMode === 'garage'
                  ? 'text-cyan-400 underline underline-offset-4'
                  : 'hover:text-white'
              }`}
            >
              3D Гараж
            </button>
            <button
              onClick={launchHighwayRace}
              className="transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:text-white"
            >
              Открытый город
            </button>
            <button
              onClick={() => openProfessionsHub()}
              className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isProfessionsHubOpen ||
                playerVehicleMode === 'marshrutka' ||
                playerVehicleMode === 'taxi' ||
                Boolean(careerState.activeTaxiOrder) ||
                Boolean(pizzaState.activeOrder)
                  ? 'text-amber-300 font-semibold'
                  : 'hover:text-white'
              }`}
              title="Открыть меню профессий и заданий [U]"
            >
              <Briefcase className="w-3.5 h-3.5 text-cyan-400" />
              <span>Профессии [U]</span>
            </button>
            <button
              onClick={nextRadioTrack}
              title={`Следующий трек [N]: ${activeTrack.title}`}
              className={`hidden md:inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                musicEnabled
                  ? 'text-fuchsia-300 hover:text-white'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span className="truncate max-w-44">{activeTrack.title}</span>
            </button>
            <button
              onClick={toggleSound}
              title="Звук двигателя и радио"
              className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                soundEnabled
                  ? 'text-slate-200 hover:text-white'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">Звук</span>
            </button>
            <button
              onClick={() => {
                setSavesModalTab('slots');
                setSavesModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 text-amber-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer font-semibold"
              title="Слоты, импорт, экспорт и автосохранение"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Сохранения</span>
            </button>
          </nav>

          {/* Zone 3: Single Primary Action + Cloud Sync Badge */}
          <div className="pointer-events-auto flex items-center gap-2.5 shrink-0">
            <CloudSyncStatusBadge compact={true} />
            <button
              onClick={launchHighwayRace}
              className="px-4 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-xs tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Выехать в город
            </button>
          </div>
        </header>
      )}

      {/* Restore HUD Button when Zen Mode is Active */}
      {zenMode && (
        <button
          onClick={toggleZen}
          className="absolute top-3 right-4 z-30 flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#080614]/90 border border-white/15 text-xs text-slate-200 hover:border-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-cyan-400" />
          <span>HUD [H]</span>
        </button>
      )}

      {/* ====================================================================
         VIEW 1: 360° 3D GARAGE SHOWROOM & CUSTOM PAINT
         ==================================================================== */}
      {screenMode === 'garage' && !zenMode && (
        <div className="pointer-events-none absolute inset-0 pt-15 pb-5 px-4 sm:px-6 flex flex-col justify-between z-20">
          <div className="flex-1 flex flex-col lg:flex-row items-stretch lg:items-start justify-between gap-4 overflow-y-auto lg:overflow-visible py-1">
            {/* LEFT PANEL: Distance-Unlocked Cyber-Bike Roster & Contracts */}
            <aside
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto w-full lg:w-80 bg-[#070614]/92 border border-white/12 rounded-xl p-4 space-y-3 shrink-0"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0b091a] border border-white/10">
                  <button
                    onClick={() => setGarageRosterTab('bikes')}
                    className={`px-2.5 py-1 rounded text-xs font-display font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      garageRosterTab === 'bikes'
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Мотопарк
                  </button>
                  <button
                    onClick={() => setGarageRosterTab('contracts')}
                    className={`px-2.5 py-1 rounded text-xs font-display font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      garageRosterTab === 'contracts'
                        ? 'bg-amber-400 text-slate-950'
                        : missionState.activeMission
                          ? 'text-amber-300 hover:text-white'
                          : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Контракты
                  </button>
                </div>
                <span className="font-mono-num text-xs text-cyan-300 whitespace-nowrap">
                  {bestDistance.toLocaleString('ru-RU')} м
                </span>
              </div>

              {garageRosterTab === 'bikes' ? (
                <div className="space-y-1.5">
                  {BIKE_ORDER.map((id) => {
                    const s = BIKE_SPECS[id];
                    const unlocked = bestDistance >= s.unlockDistance;
                    const isPreview = previewBikeId === id;
                    const isEquipped = bikeId === id;
                    const paint = bikePaints[id] || {
                      bodyHex: s.defaultBodyHex,
                      neonHex: s.defaultNeonHex,
                    };

                    return (
                      <button
                        key={id}
                        onClick={() => selectShowroomBike(id)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                          isPreview
                            ? 'bg-[#120d28] border-cyan-400/75'
                            : 'bg-[#0b091a] border-white/8 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                              style={{
                                backgroundColor: paint.bodyHex,
                                boxShadow: `0 0 8px ${paint.neonHex}`,
                              }}
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold tracking-wider text-slate-400">
                                {s.maker}
                              </div>
                              <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                                {s.name}
                              </div>
                            </div>
                          </div>

                          {unlocked ? (
                            <span
                              className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                isEquipped ? 'text-cyan-300' : 'text-slate-400'
                              }`}
                            >
                              {isEquipped ? 'Выбран' : 'Открыт'}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-[11px] font-mono-num text-amber-400 whitespace-nowrap shrink-0">
                              <Lock className="w-3.5 h-3.5" />
                              {s.unlockDistance} м
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <MissionGaragePanel
                  missionState={missionState}
                  onAcceptMission={acceptMission}
                  onAbandonMission={abandonMission}
                />
              )}

              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Близких обгонов за карьеру:</span>
                  <strong className="font-mono-num text-white">{careerNearMisses}</strong>
                </div>
                <div className="text-[11px] font-mono text-slate-400 leading-snug">
                  <span className="text-cyan-300">
                    {new Date(lastSaveMeta.updatedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="text-slate-300">{formatSaveReasonLabel(lastSaveMeta.reason)}</span>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  {hasSavedProgress && (
                    <button
                      onClick={continueSavedRace}
                      className="flex-1 py-1.5 px-2.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Продолжить
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setSavesModalTab('slots');
                      setSavesModalOpen(true);
                    }}
                    className="py-1.5 px-2.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/12 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Слоты
                  </button>
                  <button
                    onClick={() => {
                      setSavesModalTab('reset');
                      setSavesModalOpen(true);
                    }}
                    className="py-1.5 px-2.5 rounded-md bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Новая игра
                  </button>
                </div>
              </div>
            </aside>

            {/* RIGHT PANEL: Specs, Custom Paint & Launch CTA */}
            <aside
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto w-full lg:w-88 bg-[#070614]/92 border border-white/12 rounded-xl p-4 space-y-4 shrink-0"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{previewSpec.maker}</span>
                  <span className="font-mono-num text-cyan-300">
                    Макс. {previewPerf.maxBoostSpeed} км/ч
                  </span>
                </div>
                <h1 className="font-display text-lg font-black text-white mt-0.5">
                  {previewSpec.name}
                </h1>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {previewSpec.tagline}
                </p>
              </div>

              {/* 10-Segment Performance Bars (reflecting equipped tires & СТО upgrades) */}
              <div className="space-y-2.5 pt-0.5">
                <StatSegmentedBar
                  label="Максимальная скорость"
                  value={Math.min(
                    10,
                    previewSpec.speedRating +
                      (previewPerf.maxBoostSpeed - previewSpec.maxBoostSpeed) / 14
                  )}
                  accentHex={previewPaint.neonHex}
                />
                <StatSegmentedBar
                  label="Динамика разгона"
                  value={Math.min(
                    10,
                    previewSpec.accelRating + upgradeLevels.engine * 0.22 + upgradeLevels.transmission * 0.25
                  )}
                  accentHex={previewPaint.neonHex}
                />
                <StatSegmentedBar
                  label="Держак и манёвренность"
                  value={Math.min(
                    10,
                    previewSpec.handlingRating +
                      (previewPerf.steerResponse - previewSpec.steerResponse) * 4.2 +
                      upgradeLevels.brakes * 0.16
                  )}
                  accentHex={previewPaint.neonHex}
                />
                <StatSegmentedBar
                  label="Защита рамы и подвеска"
                  value={Math.min(10, previewSpec.armorRating + upgradeLevels.armor * 0.45)}
                  accentHex={previewPaint.neonHex}
                />
              </div>

              {/* Active Tire & СТО Tuning Summary + Workshop Trigger */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 truncate">
                    Шины: <strong className="text-slate-200">{activeTireSpec.name}</strong>
                  </span>
                  <span className="font-mono-num text-amber-300 shrink-0">
                    {formatUsd(tuningCredits)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
                  <span>
                    Автоколлекция: {ownedShowroomCars.length}/{SHOWROOM_VEHICLE_CATALOG.length}
                  </span>
                  <span className="text-amber-300">
                    Престиж +{Math.min(40, ownedShowroomCars.length * 2)}% к очкам
                  </span>
                </div>
                <button
                  onClick={() => openStoWorkshop('МАСТЕРСКАЯ СТО · ГАРАЖ', 'garage', 0, 0, 0)}
                  className="w-full py-2 px-3 rounded-lg bg-[#11152b] hover:bg-[#171d3a] border border-cyan-400/35 text-cyan-200 font-semibold text-xs flex items-center justify-between transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Шиномонтаж и апгрейд узлов</span>
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    Ур.{' '}
                    {upgradeLevels.engine +
                      upgradeLevels.transmission +
                      upgradeLevels.brakes +
                      upgradeLevels.armor}
                    /{MAX_UPGRADE_LEVEL * 4}
                  </span>
                </button>
                <button
                  onClick={() => openPizzaDispatch()}
                  className="w-full py-2 px-3 rounded-lg bg-[#1a1310] hover:bg-[#241914] border border-orange-400/40 text-orange-200 font-semibold text-xs flex items-center justify-between transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>
                      {pizzaState.deliveryAgency.unlocked
                        ? pizzaState.deliveryAgency.brandName
                        : 'Карьера: Доставка пиццы'}
                    </span>
                  </span>
                  <span className="font-mono-num text-[11px] text-orange-300">
                    Ранг {pizzaState.rank}/5 · {pizzaState.totalDeliveries} дост.
                  </span>
                </button>
              </div>

              {/* Custom Paint & Neon Swatches */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Paintbrush className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Покраска обтекателя</span>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5">
                    {BODY_COLORS.map((c) => {
                      const active = previewPaint.bodyHex.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.hex}
                          onClick={() => updateBikePaint({ bodyHex: c.hex })}
                          title={c.name}
                          className={`h-7 rounded-md border transition-transform cursor-pointer ${
                            active
                              ? 'border-white scale-110 ring-2 ring-cyan-400/70'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-200">
                    Неоновый контур дисков и кокпита
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {NEON_COLORS.map((n) => {
                      const active = previewPaint.neonHex.toLowerCase() === n.hex.toLowerCase();
                      return (
                        <button
                          key={n.hex}
                          onClick={() => updateBikePaint({ neonHex: n.hex })}
                          title={n.name}
                          className={`h-7 rounded-md border transition-transform cursor-pointer ${
                            active
                              ? 'border-white scale-105 ring-2 ring-white/80'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: n.hex }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Active Contract Summary in Garage */}
              {(() => {
                const activeContract = getActiveMissionStepInfo(missionState);
                if (!activeContract) return null;
                return (
                  <div className="pt-2 border-t border-white/10">
                    <button
                      onClick={() => setGarageRosterTab('contracts')}
                      className="w-full text-left px-3 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/15 border border-amber-400/35 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-display font-bold text-amber-300 truncate">
                          Контракт: {activeContract.mission.title}
                        </span>
                        <span className="font-mono-num text-slate-300 shrink-0 ml-2">
                          Шаг {activeContract.stepIndex + 1}/{activeContract.totalSteps}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-200 truncate mt-0.5">
                        {activeContract.step.label}
                      </div>
                    </button>
                  </div>
                );
              })()}

              {/* Unlock Progress or Launch Button */}
              {!previewUnlocked ? (
                <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-400/40 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-300 font-semibold flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      Нужен рекорд {previewSpec.unlockDistance} м
                    </span>
                    <span className="font-mono-num text-amber-200">
                      Осталось {Math.max(0, previewSpec.unlockDistance - bestDistance)} м
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((bestDistance / previewSpec.unlockDistance) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <button
                    onClick={launchHighwayRace}
                    className="w-full py-2.5 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-xs tracking-wider transition-colors whitespace-nowrap cursor-pointer"
                  >
                    ВЫЕХАТЬ НА {equippedSpec.name.toUpperCase()}
                  </button>
                </div>
              ) : (
                <button
                  onClick={launchHighwayRace}
                  className="w-full py-3 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-sm tracking-wider flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>ВЫЕХАТЬ В ОТКРЫТЫЙ ГОРОД</span>
                </button>
              )}
            </aside>
          </div>

          {/* Bottom 360° Turntable Hint */}
          <div className="hidden sm:flex items-center justify-between text-xs text-slate-400 px-2">
            <div className="flex items-center gap-2">
              <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
              <span>Потяните мышью или пальцем по подиуму для обзора байка на 360°</span>
            </div>
            <div className="flex items-center gap-2 font-mono-num">
              <span>Фудтраки, летние кафе, клумбы и 20 билбордов</span>
              <span aria-hidden="true">·</span>
              <span>Реальные скорости 50–295 км/ч [1–4]</span>
              <span aria-hidden="true">·</span>
              <span>6 студийных треков радио</span>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
         VIEW 2: MINIMALIST OPEN-WORLD HUD (Speed + USD + FM Radio + Menu [M] + GPS Map)
         ==================================================================== */}
      {screenMode === 'highway' && !zenMode && !isGameOver && (
        <>
          {/* Sleek Luxury Top Mini-Navigator Bar */}
          {navGuideHud && (
            <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[92vw]">
              <div className="pointer-events-auto inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#070a14]/88 border border-white/12 shadow-md">
                <svg
                  viewBox="0 0 24 24"
                  className="w-3.5 h-3.5 shrink-0 transition-transform duration-100"
                  style={{
                    transform: `rotate(${navGuideHud.relativeBearingDeg}deg)`,
                    color: navGuideHud.accentHex,
                  }}
                  fill="currentColor"
                >
                  <path d="M12 2L19.5 20.5L12 16.5L4.5 20.5L12 2Z" />
                </svg>
                <span className="text-[11px] font-medium text-slate-100 truncate max-w-[145px] sm:max-w-[205px]">
                  {navGuideHud.label}
                </span>
                <span className="text-[11px] font-mono-num tabular-nums font-semibold text-white shrink-0">
                  {navGuideHud.distanceMeters >= 1000
                    ? `${(navGuideHud.distanceMeters / 1000).toFixed(2)} км`
                    : `${navGuideHud.distanceMeters} м`}
                </span>
                <span className="text-white/20 text-[10px] shrink-0">|</span>
                <span className="text-[10px] text-slate-300 truncate max-w-[145px] sm:max-w-[205px]">
                  {navGuideHud.turnDir === 1
                    ? '↱ Направо'
                    : navGuideHud.turnDir === -1
                      ? '↰ Налево'
                      : '↑ Прямо'}
                  <span className="font-mono-num tabular-nums text-cyan-300">
                    {' '}
                    · {navGuideHud.metersToTurn} м
                  </span>
                  {navGuideHud.nextStreetName ? ` → ${navGuideHud.nextStreetName}` : ''}
                </span>
                {navGuideHud.isCustom && (
                  <button
                    onClick={() => {
                      simRef.current.audio?.playUiClick();
                      clearCustomGpsTarget();
                    }}
                    title="Сбросить маршрут"
                    className="w-5 h-5 rounded bg-white/6 hover:bg-rose-500/30 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Minimalist Top-Left Speedometer + USD Balance (+ Active Shift Trackers) */}
          <div className="pointer-events-none absolute top-2.5 left-3 safe-inset-tl z-20 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {cameraMode !== CameraMode.Cockpit && (
                <div className="inline-flex items-baseline gap-1 px-2 py-0.5 rounded-md bg-[#070a14]/88 border border-white/12 shadow-md">
                  <span className="font-display font-bold text-sm sm:text-base tracking-wider font-mono-num tabular-nums leading-none text-white">
                    {speedKmh < 0 ? `R ${Math.abs(speedKmh)}` : speedKmh}
                  </span>
                  <span className="text-[10px] font-semibold tracking-wider text-cyan-300 leading-none">
                    КМ/Ч
                  </span>
                  {playerVehicleMode === 'on_foot' && (
                    <span className="ml-1 text-[10px] font-semibold text-emerald-300 leading-none">
                      {isSprintingOnFoot ? 'БЕГ' : Math.abs(speedKmh) > 1 ? 'ШАГ' : 'ПЕШКОМ'}
                    </span>
                  )}
                </div>
              )}

              <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#070a14]/88 border border-white/12 shadow-md">
                <span className="font-mono-num tabular-nums font-semibold text-xs sm:text-sm leading-none text-amber-200">
                  {formatUsd(tuningCredits)}
                </span>
              </div>

              {isFuelEmptyUi && !towCutsceneUi && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#080a16]/90 border border-rose-500/70 text-[10px] font-bold text-rose-300 animate-pulse">
                  <Fuel className="w-3 h-3" />
                  <span>БАК ПУСТ</span>
                </span>
              )}
            </div>

            {playerVehicleMode === 'on_foot' && playerLocation === 'interior' && !showMobileControls && (
              <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#080a16]/92 border border-emerald-400/50 text-[10px] font-semibold text-emerald-200">
                <Home className="w-3 h-3 text-emerald-300 shrink-0" />
                <span>
                  {interiorKind === 'dacha'
                    ? 'ЗАГОРОДНАЯ ДАЧА · Каминная, баня и спальня-лофт'
                    : `ДОМ №12 · Подъезд ${PLAYER_HOME_ANCHOR.porchNumber} · Кв. ${PLAYER_HOME_ANCHOR.apartmentNumber}`}
                </span>
                <span className="text-slate-500">|</span>
                <span className="text-cyan-200">
                  Мышь/[O] Обзор{isMouseLookLocked ? ' (вкл)' : ''} · [C] {cameraMode === CameraMode.Chase ? '3-е лицо' : '1-е лицо'}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-200">
                  {interiorKind === 'dacha'
                    ? '[E] Действие · Лестница на 2-й эт.'
                    : '[E] Действие · [1–4] Лифт'}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-sky-200">[Y] Головной убор</span>
                <span className="text-slate-500">·</span>
                <span className="text-violet-200">[Z] Сумочка</span>
              </div>
            )}

            {playerVehicleMode === 'on_foot' && playerLocation === 'street' && !showMobileControls && (
              <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#080a16]/92 border border-cyan-400/35 text-[10px] font-semibold text-slate-200">
                <span className="text-cyan-300">
                  Мышь/[O] Обзор{isMouseLookLocked ? ' (вкл)' : ''}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-200">WASD 360° · Shift Бег · Ctrl Присед · Space Прыжок</span>
                <span className="text-slate-500">·</span>
                <span className="text-sky-300">[Y] Шлем / кепка</span>
                <span className="text-slate-500">·</span>
                <span className="text-violet-300">
                  {droppedBagUi?.active
                    ? droppedBagUi.sameLocation
                      ? `[Z] Сумка оставлена (${droppedBagUi.distanceM.toFixed(1)} м)`
                      : '[Z] Сумка оставлена дома'
                    : playerAppearance.bagId !== 'none'
                      ? '[Z] Поставить сумку'
                      : 'Сумка: в гардеробе'}
                </span>
              </div>
            )}

            {venueHudStatus && (
              <div className="text-[11px] font-mono-num text-emerald-300 font-semibold leading-tight">
                {venueHudStatus.mode === 'cooldown'
                  ? `${venueHudStatus.chainName} · Обслужено · Повтор через ${venueHudStatus.cooldownSec} с · [W] выезд`
                  : venueHudStatus.venueType === 'sto'
                    ? venueHudStatus.mode === 'active'
                      ? `${venueHudStatus.chainName} · Сбросьте ход [S] в открытом боксе (${venueHudStatus.pct}%)`
                      : `${venueHudStatus.chainName} · Заезжайте в открытый правый бокс — Шины и Апгрейд`
                    : venueHudStatus.venueType === 'car_dealership'
                      ? venueHudStatus.mode === 'active'
                        ? `${venueHudStatus.chainName} · Сбросьте ход [S] у подиума шоурума (${venueHudStatus.pct}%)`
                        : `${venueHudStatus.chainName} · Заезжайте в открытую галерею справа — Коллекция авто и VIP-бонус`
                      : venueHudStatus.venueType === 'amusement_park'
                        ? venueHudStatus.mode === 'active'
                          ? `${venueHudStatus.chainName} · Зона отдыха у аттракционов (${venueHudStatus.pct}%)`
                          : `${venueHudStatus.chainName} · Притормозите у арки парка — +$45 · N2O 100% · Комбо`
                        : venueHudStatus.venueType === 'casino'
                          ? venueHudStatus.mode === 'active'
                            ? `${venueHudStatus.chainName} · VIP-подъезд казино (${venueHudStatus.pct}%)`
                            : `${venueHudStatus.chainName} · Притормозите у золотого входа — VIP Джекпот $ и N2O`
                          : venueHudStatus.venueType === 'cinema'
                            ? venueHudStatus.mode === 'active'
                              ? `${venueHudStatus.chainName} · Зона кинопремьеры (${venueHudStatus.pct}%)`
                              : `${venueHudStatus.chainName} · Притормозите у касс кинотеатра — Броня 100% и +$35`
                            : venueHudStatus.venueType === 'pc_club'
                              ? venueHudStatus.mode === 'active'
                                ? `${venueHudStatus.chainName} · Кибер-буткемп (${venueHudStatus.pct}%)`
                                : `${venueHudStatus.chainName} · Притормозите у входа в клуб — N2O 100% · Буст +12 км/ч · +$40`
                              : venueHudStatus.venueType === 'restaurant_drive_thru'
                                ? venueHudStatus.mode === 'active'
                                  ? `DRIVE-THRU ${venueHudStatus.chainName} · Обслуживание (${venueHudStatus.pct}%)`
                                  : `${venueHudStatus.chainName} · Проезжайте через окно Drive-Thru — 100% Нитро и Ремонт`
                              : venueHudStatus.venueType === 'gas_station'
                                ? Math.abs(speedKmh) < 28
                                  ? `АЗС ${venueHudStatus.chainName} · Нажмите [E] у колонки для заправки`
                                  : `АЗС ${venueHudStatus.chainName} · Притормозите у колонок (< 28 км/ч) и нажмите [E]`
                                : venueHudStatus.venueType === 'car_wash'
                                  ? `${venueHudStatus.chainName} · Сквозной моечный бокс — Активная пена + Комбо`
                                  : venueHudStatus.venueType === 'pizzeria'
                                    ? venueHudStatus.mode === 'active'
                                      ? `${venueHudStatus.chainName} · Притормозите у кассы пиццерии (${venueHudStatus.pct}%)`
                                      : `${venueHudStatus.chainName} · Заезжайте к стойке выдачи — Заказы пиццы`
                                  : venueHudStatus.mode === 'active'
                                    ? `ПАРКОВКА ${venueHudStatus.chainName} · Остановитесь [S] для починки (${venueHudStatus.pct}%)`
                                    : `${venueHudStatus.chainName} · Заезжайте на свободное место [S — парковка и ремонт]`}
              </div>
            )}

            {/* Active Pizza Delivery Profession Tracker */}
            {pizzaState.activeOrder && (
              <PizzaHudTracker
                pizzaState={pizzaState}
                playerWorldX={hudPos.x}
                playerWorldZ={hudPos.z}
                onOpenDispatch={() => openPizzaDispatch()}
                onAbandonOrder={abandonActivePizzaOrder}
              />
            )}

            {/* Active Public Transit (Marshrutka) Shift Tracker */}
            {careerState.activeTransitShift &&
              (playerVehicleMode === 'marshrutka' || parkedVehicleKind === 'marshrutka') && (
              <TransitHudOverlay
                shift={careerState.activeTransitShift}
                playerWorldX={hudPos.x}
                playerWorldZ={hudPos.z}
                onCancelShift={abandonMarshrutkaShift}
              />
            )}

            {/* Active Taxi Order Tracker & Live Taximeter */}
            {careerState.activeTaxiOrder &&
              (playerVehicleMode === 'taxi' || parkedVehicleKind === 'taxi') && (
              <TaxiHudOverlay
                order={careerState.activeTaxiOrder}
                playerWorldX={hudPos.x}
                playerWorldZ={hudPos.z}
                onCancelOrder={abandonTaxiOrder}
              />
            )}

            {/* Active Config-Driven Universal Profession Mission Tracker */}
            {careerState.activeMission &&
              careerState.activeMission.status === 'active' &&
              careerState.activeMission.professionId !== 'pizza_courier' &&
              careerState.activeMission.professionId !== 'taxi_driver' &&
              !careerState.activeTransitShift &&
              !careerState.activeTaxiOrder && (
              <UniversalMissionTracker
                mission={careerState.activeMission}
                playerWorldX={hudPos.x}
                playerWorldZ={hudPos.z}
                onCancelMission={abandonUniversalMission}
              />
            )}

            {/* Active Mission Compact Live Tracker */}
            {missionState.activeMission &&
              playerVehicleMode !== 'marshrutka' &&
              parkedVehicleKind !== 'marshrutka' &&
              playerVehicleMode !== 'taxi' &&
              parkedVehicleKind !== 'taxi' && (
              <MissionHudTracker
                missionState={missionState}
                playerWorldX={hudPos.x}
                playerWorldZ={hudPos.z}
              />
            )}

            {/* Skateboard Trick & Grind Stunt HUD */}
            {playerVehicleMode === 'skateboard' && skateTrickHud && (
              <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#080a16]/95 border border-lime-400/60 shadow-lg">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-xs font-black tracking-wide text-lime-300 truncate max-w-[190px]">
                      {skateTrickHud.trickName}
                    </span>
                    {skateTrickHud.isGrinding && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-display text-[9px] font-black tracking-wider">
                        GRIND
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono-num tabular-nums text-slate-300">
                    Комбо:{' '}
                    <span className="text-white font-bold">
                      +{skateTrickHud.comboScore.toLocaleString('ru-RU')}
                    </span>{' '}
                    · Всего:{' '}
                    <span className="text-lime-200 font-bold">
                      {skateTrickHud.totalScore.toLocaleString('ru-RU')}
                    </span>
                  </div>
                </div>
              </div>
            )}

          </div>

          {/* Minimalist Top-Right FM Radio Station + Menu [M] Button */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto absolute top-2.5 right-3 safe-inset-tr z-30 flex items-center gap-1.5"
          >
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#080a16]/94 border border-white/15 shadow-lg">
              <button
                onClick={toggleMusic}
                title={musicEnabled ? 'Выключить FM-радио' : 'Включить FM-радио'}
                className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
              >
                <Music
                  className={`w-3 h-3 ${musicEnabled ? 'text-fuchsia-400' : 'text-slate-500'}`}
                />
                <span
                  className={`hidden sm:inline truncate max-w-32 ${
                    musicEnabled ? 'text-slate-100' : 'text-slate-500'
                  }`}
                >
                  {activeTrack.title}
                </span>
              </button>
              <button
                onClick={nextRadioTrack}
                title="Следующий трек FM [N]"
                className="inline-flex items-center gap-0.5 pl-1.5 border-l border-white/12 text-[10px] font-mono-num text-fuchsia-300 hover:text-white cursor-pointer"
              >
                <SkipForward className="w-3 h-3" />
                <span className="hidden md:inline">[N]</span>
              </button>
            </div>

            <button
              onClick={toggleHudMenu}
              title="Открыть / закрыть меню [M]"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-display font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg ${
                isHudMenuOpen
                  ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                  : 'bg-[#080a16]/94 hover:bg-[#11152c] border-cyan-400/50 text-white'
              }`}
            >
              {isHudMenuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5 text-cyan-400" />}
              <span>
                Меню<span className="hidden sm:inline"> [M]</span>
              </span>
            </button>
          </div>

          {/* Opaque Slide-Over Menu [M] Drawer */}
          {isHudMenuOpen && (
            <aside
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute top-12 right-3 z-40 w-[min(92vw,370px)] max-h-[calc(100vh-4.5rem)] overflow-y-auto rounded-2xl bg-[#080a16] border border-white/15 p-4 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <div>
                  <div className="font-display text-sm font-black tracking-wider text-white">
                    БОРТОВОЕ МЕНЮ
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {districtName} · {currentStreet}
                  </div>
                </div>
                <button
                  onClick={toggleHudMenu}
                  className="p-1.5 rounded-lg bg-[#11162c] hover:bg-[#1a2242] border border-white/12 text-slate-300 hover:text-white cursor-pointer"
                  title="Закрыть [M]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Score, Distance & USD */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[#0d1124] border border-white/10 p-2.5">
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <Trophy className="w-3 h-3 text-cyan-400" />
                    <span>Счёт</span>
                  </div>
                  <div className="font-mono-num text-sm font-black text-white mt-0.5 truncate">
                    {score.toLocaleString('ru-RU')}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0d1124] border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Дистанция</div>
                  <div className="font-mono-num text-sm font-black text-cyan-300 mt-0.5 truncate">
                    {distance.toLocaleString('ru-RU')} м
                  </div>
                </div>
                <div className="rounded-xl bg-[#0d1124] border border-white/10 p-2.5">
                  <div className="text-[10px] text-slate-400">Баланс</div>
                  <div className="font-mono-num text-sm font-black text-amber-300 mt-0.5 truncate">
                    {formatUsd(tuningCredits)}
                  </div>
                </div>
              </div>

              {/* Hull, Nitro & Fuel Bars */}
              {(() => {
                const effFuelVehicle =
                  playerVehicleMode === 'on_foot'
                    ? parkedVehicleKind ?? 'bike'
                    : playerVehicleMode;
                const isZeroFuelMobility =
                  effFuelVehicle === 'escooter' || effFuelVehicle === 'skateboard';
                const rangeVehicleMode: 'bike' | 'marshrutka' | 'taxi' =
                  effFuelVehicle === 'marshrutka'
                    ? 'marshrutka'
                    : effFuelVehicle === 'taxi' || effFuelVehicle === 'car'
                      ? 'taxi'
                      : 'bike';
                const fuelPct =
                  fuelMaxUi > 0
                    ? Math.max(0, Math.min(100, Math.round((fuelLitersUi / fuelMaxUi) * 100)))
                    : 0;
                const isLowFuel = fuelPct > 0 && fuelPct <= 20;
                const rangeKm = estimateRemainingRangeKm(fuelLitersUi, rangeVehicleMode);
                return (
                  <div className="rounded-xl bg-[#0d1124] border border-white/10 p-3 space-y-2.5 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">Броня техники</span>
                        <span className="font-mono-num font-bold text-cyan-300">{Math.round(hp)}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full transition-all duration-75"
                          style={{
                            width: `${hp}%`,
                            backgroundColor: hp > 60 ? '#00ffff' : hp > 30 ? '#ffb800' : '#ff2b4e',
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">Нитро N2O</span>
                        <span className="font-mono-num font-bold text-fuchsia-300">
                          {Math.round(nitro)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-[#ff00e5] transition-all duration-75"
                          style={{ width: `${nitro}%` }}
                        />
                      </div>
                    </div>

                    {!isZeroFuelMobility && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-300 flex items-center gap-1">
                            <Fuel className="w-3 h-3 text-emerald-400" />
                            <span>Топливо</span>
                          </span>
                          <span
                            className={`font-mono-num font-bold ${
                              isFuelEmptyUi
                                ? 'text-rose-400'
                                : isLowFuel
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                            }`}
                          >
                            {fuelLitersUi.toFixed(1)}/{fuelMaxUi} л ({fuelPct}%) · ~{rangeKm} км
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full transition-all duration-100"
                            style={{
                              width: `${fuelPct}%`,
                              backgroundColor: isFuelEmptyUi
                                ? '#f43f5e'
                                : isLowFuel
                                  ? '#f59e0b'
                                  : '#10b981',
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Ride Modes 1-4 & Transmission (Vehicle Mode) */}
              {playerVehicleMode !== 'on_foot' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Режимы скорости [1–4] и КПП [K]
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {RIDE_MODE_PRESETS.map((preset) => {
                      const active = rideMode === preset.mode;
                      const isNitro = preset.mode === 4;
                      return (
                        <button
                          key={preset.mode}
                          onClick={() => selectRideMode(preset.mode)}
                          title={preset.popupSubtitle}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? isNitro
                                ? 'bg-fuchsia-500 text-white'
                                : 'bg-cyan-400 text-slate-950 font-bold'
                              : 'bg-[#0d1124] border border-white/12 text-slate-300 hover:text-white'
                          }`}
                        >
                          {preset.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={toggleTransmission}
                      className={`flex-1 py-2 px-3 rounded-lg border text-xs font-mono-num font-semibold cursor-pointer ${
                        transmissionMode === 'manual'
                          ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                          : 'bg-[#0d1124] border-white/12 text-slate-200 hover:text-white'
                      }`}
                    >
                      {speedKmh < 0
                        ? `${transmissionMode === 'manual' ? 'МКПП' : 'АКПП'} R`
                        : speedKmh === 0
                          ? `${transmissionMode === 'manual' ? 'МКПП' : 'АКПП'} N`
                          : transmissionMode === 'manual'
                            ? `МКПП · ${manualGear} пер.`
                            : `АКПП · D${manualGear}`}
                    </button>
                    {transmissionMode === 'manual' && (
                      <>
                        <button
                          onClick={() => shiftGear(-1)}
                          className="px-3 py-2 rounded-lg bg-[#0d1124] border border-white/12 text-xs font-mono-num font-bold text-slate-200 hover:text-white cursor-pointer"
                        >
                          −
                        </button>
                        <button
                          onClick={() => shiftGear(1)}
                          className="px-3 py-2 rounded-lg bg-[#0d1124] border border-white/12 text-xs font-mono-num font-bold text-amber-300 hover:text-white cursor-pointer"
                        >
                          +
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Vehicle, Camera, Weather & Audio Controls */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Управление и среда
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                  <button
                    onClick={cycleCamera}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-slate-200 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">
                      {playerVehicleMode === 'on_foot'
                        ? cameraMode === CameraMode.Chase
                          ? '3-е лицо [C]'
                          : '1-е лицо [C]'
                        : `${CAMERA_LABELS[cameraMode]} [C]`}
                    </span>
                  </button>

                  <button
                    onClick={cycleWeather}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-slate-200 cursor-pointer"
                  >
                    {weatherPreset === 'sunset' ? (
                      <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : (
                      <CloudRain className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    )}
                    <span className="truncate">{WEATHER_LABELS[weatherPreset]} [T]</span>
                  </button>

                  {playerVehicleMode !== 'on_foot' && (
                    <button
                      onClick={toggleHighBeam}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border cursor-pointer ${
                        highBeam
                          ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                          : 'bg-[#0d1124] hover:bg-[#151b38] border-white/12 text-slate-200'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>{highBeam ? 'Дальний [F]' : 'Ближний [F]'}</span>
                    </button>
                  )}

                  {playerVehicleMode !== 'on_foot' && (
                    <button
                      onClick={honkHorn}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-slate-200 cursor-pointer"
                    >
                      <span>Сигнал [B]</span>
                    </button>
                  )}

                  {cameraMode === CameraMode.Cockpit && (
                    <button
                      onClick={toggleDashboardStyle}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-fuchsia-300 cursor-pointer"
                    >
                      <Gauge className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{DASHBOARD_LABELS[dashboardStyle]} [V]</span>
                    </button>
                  )}

                  <button
                    onClick={toggleSound}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border cursor-pointer ${
                      soundEnabled
                        ? 'bg-[#0d1124] border-white/12 text-slate-200'
                        : 'bg-[#0d1124] border-rose-400/40 text-slate-400'
                    }`}
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{soundEnabled ? 'Звук вкл.' : 'Звук выкл.'}</span>
                  </button>

                  {playerVehicleMode !== 'on_foot' && Math.abs(speedKmh) <= 18 && !towCutsceneUi && (
                    <button
                      onClick={() => {
                        actionsRef.current.dismountCurrentVehicle();
                        setIsHudMenuOpen(false);
                        stateRefs.current.isHudMenuOpen = false;
                      }}
                      className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 cursor-pointer"
                    >
                      Выйти [E]
                    </button>
                  )}

                  {playerVehicleMode === 'on_foot' && nearParkedVehiclePrompt && !towCutsceneUi && (
                    <button
                      onClick={() => {
                        actionsRef.current.mountParkedVehicle();
                        setIsHudMenuOpen(false);
                        stateRefs.current.isHudMenuOpen = false;
                      }}
                      className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold cursor-pointer"
                    >
                      Сесть{' '}
                      {nearParkedVehiclePrompt.kind === 'marshrutka'
                        ? 'в маршрутку'
                        : nearParkedVehiclePrompt.kind === 'taxi'
                          ? 'в такси'
                          : nearParkedVehiclePrompt.kind === 'car'
                            ? 'в машину'
                            : nearParkedVehiclePrompt.kind === 'moped'
                              ? 'на мопед'
                              : nearParkedVehiclePrompt.kind === 'quad'
                                ? 'на квадроцикл'
                                : nearParkedVehiclePrompt.kind === 'escooter'
                                  ? 'на самокат'
                                  : nearParkedVehiclePrompt.kind === 'skateboard'
                                    ? 'на скейт'
                                    : 'на байк'}{' '}
                      [E]
                    </button>
                  )}
                </div>
              </div>

              {/* Navigation & Modals */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Город и разделы
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      openCityMap();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-cyan-400/40 text-cyan-200 cursor-pointer"
                  >
                    <MapIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>Карта [Tab]</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      routeGpsToHome();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-emerald-400/40 text-emerald-200 cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Маршрут домой</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      openMidnightGp();
                    }}
                    className="col-span-2 inline-flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/35 border border-purple-400/60 text-purple-100 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Midnight GP · Мотогонка (5 этапов)</span>
                    </span>
                    <span className="text-[10px] font-mono-num text-purple-200">
                      {raceProgress.unlockedStageNumber}/5
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      openProfessionsHub();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-slate-200 cursor-pointer"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>Профессии [U]</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      openPizzaDispatch();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-orange-400/40 text-orange-200 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>Пицца [J]</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      setSavesModalTab('slots');
                      setSavesModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-amber-400/35 text-amber-200 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Сохранения</span>
                  </button>
                  <button
                    onClick={openGarage}
                    className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-slate-200 cursor-pointer"
                  >
                    3D Гараж [G]
                  </button>
                  <button
                    onClick={() => openGarageFleetModal('city_garage')}
                    className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-cyan-400/45 text-cyan-200 cursor-pointer"
                  >
                    <Car className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>Гаражи, авто и мобильность</span>
                  </button>
                  <button
                    onClick={toggleZen}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-slate-300 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Скрыть HUD [H]</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      togglePause();
                    }}
                    className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-[#11162c] hover:bg-[#1a2242] border border-white/15 text-white cursor-pointer"
                  >
                    {isPaused ? 'Продолжить [P]' : 'Пауза [P]'}
                  </button>
                  <button
                    onClick={() => {
                      setIsHudMenuOpen(false);
                      stateRefs.current.isHudMenuOpen = false;
                      launchHighwayRace();
                    }}
                    className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-[#11162c] hover:bg-[#1a2242] border border-white/15 text-slate-200 cursor-pointer"
                  >
                    Новый заезд [R]
                  </button>
                </div>

                {(onBackToLauncher || onBackToNeonDrift) && (
                  <button
                    onClick={() => {
                      saveManager.flush();
                      if (onBackToLauncher) onBackToLauncher();
                      else onBackToNeonDrift?.();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#0d1124] hover:bg-[#151b38] border border-white/12 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    <ChevronsLeft className="w-3.5 h-3.5" />
                    <span>Вернуться к выбору игры</span>
                  </button>
                )}
              </div>
            </aside>
          )}

          {/* Center-Top Event Popup */}
          {popup && (
            <div
              className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 ${
                navGuideHud ? 'top-16' : 'top-14'
              }`}
            >
              <div
                key={popup.id}
                className={`bg-[#070514]/90 border rounded-lg px-4 py-1.5 text-center ${
                  popup.tone === 'danger'
                    ? 'border-rose-500 text-rose-200'
                    : popup.tone === 'amber'
                      ? 'border-amber-400 text-amber-200'
                      : popup.tone === 'magenta'
                        ? 'border-fuchsia-400 text-fuchsia-200'
                        : 'border-cyan-400 text-cyan-200'
                }`}
              >
                <div className="font-display text-xs sm:text-sm font-black tracking-wide">
                  {popup.title}
                </div>
                {popup.subtitle && (
                  <div className="text-[11px] font-mono-num text-white/85 mt-0.5">
                    {popup.subtitle}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3D->2D Live Speech Bubble over Waiter / Residential Client */}
          <div
            ref={pizzaBubbleElRef}
            className="pointer-events-none fixed left-0 top-0 z-30 w-72 transition-opacity duration-150"
            style={{ opacity: 0 }}
          >
            {pizzaSpeechData && (
              <div
                className="bg-[#090616]/95 border rounded-xl px-3.5 py-2.5 shadow-2xl"
                style={{ borderColor: pizzaSpeechData.accentHex }}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-display font-bold">
                  <span style={{ color: pizzaSpeechData.accentHex }}>
                    {pizzaSpeechData.speakerName}
                  </span>
                  <span className="text-slate-400 text-[10px] truncate">
                    {pizzaSpeechData.subtitle}
                  </span>
                </div>
                <p className="text-xs text-white leading-snug mt-1">
                  «{pizzaSpeechData.line}»
                </p>
              </div>
            )}
          </div>

          {/* Interactive АЗС Gas Station Pump Card */}
          {gasStationPumpInfo && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,440px)] rounded-xl border border-amber-400/75 bg-[#070a15]/95 p-3.5 shadow-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Fuel className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="font-display text-xs sm:text-sm font-bold text-white truncate">
                    АЗС {gasStationPumpInfo.chainName}
                  </span>
                </div>
                <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                  {formatUsd(gasStationPumpInfo.pricePerLiter, true)}/л · Баланс{' '}
                  {formatUsd(tuningCredits)}
                </span>
              </div>
              {gasStationPumpInfo.ready ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => refuelAtGasStation('full')}
                      className="flex-1 py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs transition-colors cursor-pointer"
                    >
                      [E] Полный бак (+{gasStationPumpInfo.neededLiters.toFixed(1)} л ·{' '}
                      {formatUsd(gasStationPumpInfo.fullCostUsd, true)})
                    </button>
                    {gasStationPumpInfo.neededLiters > 10.5 && (
                      <button
                        onClick={() => refuelAtGasStation('ten')}
                        className="py-2 px-3 rounded-lg bg-[#11172d] hover:bg-[#192242] border border-cyan-400/50 text-cyan-200 font-semibold text-xs transition-colors cursor-pointer"
                      >
                        +10 л · {formatUsd(gasStationPumpInfo.tenLitersCostUsd, true)}
                      </button>
                    )}
                  </div>
                  {isFuelEmptyUi && tuningCredits < 1 && (
                    <button
                      onClick={() => handleRoadsideAssistance('emergency_credit')}
                      className="w-full py-1.5 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Аварийный резерв (+{TOW_TRUCK_RESERVE_LITERS} л · бесплатно при нуле)
                    </button>
                  )}
                </div>
              ) : (
                <div className="text-xs text-emerald-300 font-semibold">
                  Бак полон ({fuelLitersUi.toFixed(1)}/{fuelMaxUi} л) — можно выезжать [W]
                </div>
              )}
            </div>
          )}

          {/* Animated 3D Flatbed Tow Truck Cutscene Status Card */}
          {towCutsceneUi && (
            <div className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-[min(92vw,440px)] rounded-xl border border-amber-400/75 bg-[#080a16] px-4 py-3 shadow-2xl flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-400/60 flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5 text-amber-300 animate-pulse" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xs sm:text-sm font-black tracking-wide text-amber-300">
                  {towCutsceneUi.phase === 'approaching'
                    ? 'ЭВАКУАТОР В ПУТИ'
                    : towCutsceneUi.phase === 'loading'
                      ? 'ПОГРУЗКА НА ПЛАТФОРМУ'
                      : towCutsceneUi.phase === 'towing'
                        ? `БУКСИРОВКА НА АЗС ${towCutsceneUi.chainName.toUpperCase()}`
                        : `ВЫГРУЗКА НА АЗС ${towCutsceneUi.chainName.toUpperCase()}`}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5 truncate">
                  {towCutsceneUi.phase === 'approaching'
                    ? 'Спецтехника с проблесковыми маячками подъезжает к вашему транспорту…'
                    : towCutsceneUi.phase === 'loading'
                      ? 'Гидравлическая платформа опускается, лебёдка затягивает технику…'
                      : towCutsceneUi.phase === 'towing'
                        ? `Движемся по улицам города к ближайшей колонке ${towCutsceneUi.chainName}…`
                        : `Техника выгружена (+${TOW_TRUCK_RESERVE_LITERS} л резерв). Нажмите [E] у колонки для заправки.`}
                </div>
              </div>
            </div>
          )}

          {/* Roadside Assistance Modal/Card when Tank Hits 0 L */}
          {isFuelEmptyUi && !gasStationPumpInfo && !towCutsceneUi && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,470px)] rounded-xl border border-rose-500/80 bg-[#080a16] p-4 shadow-2xl space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-rose-500/20 border border-rose-400/50 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5 text-rose-400" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-black text-rose-200 tracking-wide">
                      Бензин закончился — двигатель заглох
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      Вызовите доставку канистры на трассу или эвакуатор на ближайшую АЗС.
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                  {formatUsd(tuningCredits)}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={() => handleRoadsideAssistance('canister')}
                  disabled={tuningCredits < CANISTER_DELIVERY_COST_USD}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    tuningCredits >= CANISTER_DELIVERY_COST_USD
                      ? 'bg-amber-400 hover:bg-amber-300 border-amber-300 text-slate-950 font-bold cursor-pointer'
                      : 'bg-white/5 border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Fuel className="w-3.5 h-3.5" />
                  <span>
                    Канистра (+{CANISTER_REFILL_LITERS} л) · {formatUsd(CANISTER_DELIVERY_COST_USD)}
                  </span>
                </button>
                <button
                  onClick={() => handleRoadsideAssistance('tow')}
                  disabled={tuningCredits < TOW_TRUCK_COST_USD}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    tuningCredits >= TOW_TRUCK_COST_USD
                      ? 'bg-cyan-400 hover:bg-cyan-300 border-cyan-300 text-slate-950 font-bold cursor-pointer'
                      : 'bg-white/5 border-white/10 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>
                    Эвакуатор на АЗС · {formatUsd(TOW_TRUCK_COST_USD)}
                  </span>
                </button>
              </div>
              {tuningCredits < CANISTER_DELIVERY_COST_USD && (
                <button
                  onClick={() => handleRoadsideAssistance('emergency_credit')}
                  className="w-full py-2 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Аварийный буксир до АЗС (+{TOW_TRUCK_RESERVE_LITERS} л · $0 сейчас)
                </button>
              )}
            </div>
          )}

          {/* Interactive [E] Pizzeria Waiter & Residential Porch Handoff Prompt */}
          {!gasStationPumpInfo && !isFuelEmptyUi && pizzaInteractPrompt && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30"
            >
              <button
                onClick={() => actionsRef.current.tryPizzaInteract()}
                disabled={!pizzaInteractPrompt.ready}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-left transition-all ${
                  pizzaInteractPrompt.ready
                    ? 'bg-[#0b071c]/95 hover:bg-[#140e30] text-white cursor-pointer shadow-xl'
                    : 'bg-[#070514]/90 border-slate-500/40 text-slate-300 cursor-default'
                }`}
                style={{
                  borderColor: pizzaInteractPrompt.ready
                    ? pizzaInteractPrompt.accentHex
                    : undefined,
                }}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0"
                  style={{
                    backgroundColor: pizzaInteractPrompt.ready
                      ? pizzaInteractPrompt.accentHex
                      : '#64748b',
                  }}
                >
                  E
                </div>
                <div className="min-w-0">
                  <div className="font-display text-xs sm:text-sm font-bold tracking-wide">
                    {pizzaInteractPrompt.label}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate mt-0.5">
                    {pizzaInteractPrompt.subLabel}
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Interactive [E] Public Transit Stop Prompt (Marshrutka Dispatcher) */}
          {!gasStationPumpInfo &&
            !isFuelEmptyUi &&
            stopInteractPrompt &&
            !pizzaInteractPrompt &&
            !careerState.activeTransitShift &&
            !careerState.activeTaxiOrder &&
            playerVehicleMode === 'bike' && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30"
              >
                <button
                  onClick={() => openTransitRoutePicker(stopInteractPrompt)}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-amber-400/75 bg-[#0b071c]/95 hover:bg-[#140e30] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-400 flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide">
                      [E] Сесть за руль маршрутки · выбрать рейс
                    </div>
                    <div className="text-[11px] text-amber-200 truncate mt-0.5">
                      {stopInteractPrompt.stopName} · Профессия «Маршрутчик»
                    </div>
                  </div>
                </button>
              </div>
            )}

          {/* Interactive [E] Midnight GP Paddock Prompt */}
          {!gasStationPumpInfo &&
            !isFuelEmptyUi &&
            paddockInteractPrompt &&
            !activeRaceUi &&
            !pizzaInteractPrompt &&
            !careerState.activeTransitShift &&
            !careerState.activeTaxiOrder && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30"
              >
                <button
                  onClick={openMidnightGp}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-purple-400/80 bg-[#0b071c]/95 hover:bg-[#160f36] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-8 h-8 rounded-lg bg-purple-400 flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide">
                      [E] Старт ночной мотогонки · Midnight GP
                    </div>
                    <div className="text-[11px] text-purple-200 truncate mt-0.5">
                      5 этапов · 6 соперников · Призовые и бонусы ({raceProgress.unlockedStageNumber}/5 открыто)
                    </div>
                  </div>
                </button>
              </div>
            )}

          {/* Interactive [E] Taxi Stand Dispatch Prompt */}
          {!gasStationPumpInfo &&
            !isFuelEmptyUi &&
            !paddockInteractPrompt &&
            taxiInteractPrompt &&
            !stopInteractPrompt &&
            !pizzaInteractPrompt &&
            !careerState.activeTransitShift &&
            !careerState.activeTaxiOrder &&
            playerVehicleMode === 'bike' && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30"
              >
                <button
                  onClick={() => openTaxiDispatch(taxiInteractPrompt)}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-yellow-400/75 bg-[#0b071c]/95 hover:bg-[#140e30] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-8 h-8 rounded-lg bg-yellow-400 flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide">
                      [E] Взять смену такси · диспетчерская
                    </div>
                    <div className="text-[11px] text-yellow-200 truncate mt-0.5">
                      {taxiInteractPrompt.venueName} · Профессия «Таксист»
                    </div>
                  </div>
                </button>
              </div>
            )}

          {/* Interactive [Z] Dropped Bag Pickup Prompt */}
          {!gasStationPumpInfo &&
            !isFuelEmptyUi &&
            playerVehicleMode === 'on_foot' &&
            droppedBagUi?.active &&
            droppedBagUi.nearby && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute bottom-40 left-1/2 -translate-x-1/2 z-30"
              >
                <button
                  onClick={() => actionsRef.current.toggleDropOrPickupBagHotkey()}
                  className="flex items-center gap-3 px-4 py-2 rounded-xl border border-violet-400/80 bg-[#0b071c]/95 hover:bg-[#140e30] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-7 h-7 rounded-lg bg-violet-400 flex items-center justify-center font-display font-black text-xs text-slate-950 shrink-0">
                    Z
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold tracking-wide">
                      [Z] Забрать сумочку · {droppedBagUi.bagName}
                    </div>
                  </div>
                </button>
              </div>
            )}

          {/* Interactive [E] Mount Parked Vehicle Prompt (Bike / Marshrutka / Taxi) */}
          {!gasStationPumpInfo &&
            !isFuelEmptyUi &&
            !pizzaInteractPrompt &&
            playerVehicleMode === 'on_foot' &&
            nearParkedVehiclePrompt && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30"
              >
                <button
                  onClick={() => actionsRef.current.mountParkedVehicle()}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-cyan-400/80 bg-[#0b071c]/95 hover:bg-[#140e30] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-8 h-8 rounded-lg bg-cyan-400 flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide">
                      {nearParkedVehiclePrompt.kind === 'marshrutka'
                        ? '[E] Сесть за руль маршрутки'
                        : nearParkedVehiclePrompt.kind === 'taxi'
                          ? '[E] Сесть за руль такси'
                          : nearParkedVehiclePrompt.kind === 'car'
                            ? '[E] Сесть за руль автомобиля'
                            : nearParkedVehiclePrompt.kind === 'moped'
                              ? '[E] Сесть на мопед'
                              : nearParkedVehiclePrompt.kind === 'quad'
                                ? '[E] Сесть на квадроцикл'
                                : nearParkedVehiclePrompt.kind === 'escooter'
                                  ? '[E] Встать на электросамокат'
                                  : nearParkedVehiclePrompt.kind === 'skateboard'
                                    ? '[E] Встать на скейтборд'
                                    : '[E] Сесть на мотоцикл'}
                    </div>
                    <div className="text-[11px] text-cyan-200 truncate mt-0.5">
                      Транспорт рядом ({nearParkedVehiclePrompt.distanceM.toFixed(1)} м)
                    </div>
                  </div>
                </button>
              </div>
            )}

          {/* Interactive [E] Home Intercom Porch Prompt */}
          {!gasStationPumpInfo &&
            !isFuelEmptyUi &&
            !pizzaInteractPrompt &&
            playerLocation === 'street' &&
            playerVehicleMode === 'on_foot' &&
            nearHomePorchPrompt &&
            (!nearParkedVehiclePrompt || nearParkedVehiclePrompt.distanceM > 2.15) && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30"
              >
                <button
                  onClick={() => actionsRef.current.openIntercomModal()}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-emerald-400/80 bg-[#0b071c]/95 hover:bg-[#140e30] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-400 flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide">
                      [E] Домофон · Войти в подъезд №{PLAYER_HOME_ANCHOR.porchNumber}
                    </div>
                    <div className="text-[11px] text-emerald-200 truncate mt-0.5">
                      {PLAYER_HOME_ANCHOR.addressLabel}
                    </div>
                  </div>
                </button>
              </div>
            )}

          {/* Interactive [E] / [F] Physical Garages, Dacha, Auto Market & NPCs Prompt */}
          {!gasStationPumpInfo &&
            !isFuelEmptyUi &&
            !pizzaInteractPrompt &&
            !nearParkedVehiclePrompt &&
            !nearHomePorchPrompt &&
            playerLocation === 'street' &&
            worldInteractPrompt && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]"
              >
                <button
                  onClick={() => actionsRef.current.tryWorldAutoInteract()}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-amber-400/80 bg-[#0b071c]/95 hover:bg-[#140e30] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-400 flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide truncate max-w-[300px]">
                      {worldInteractPrompt.kind === 'npc'
                        ? `[E] Поговорить · ${worldInteractPrompt.npcName}`
                        : worldInteractPrompt.kind === 'garage_terminal'
                          ? '[E] Терминал гаражей и автопарка'
                          : worldInteractPrompt.kind === 'garage_bike'
                            ? `[E] Сесть на ${worldInteractPrompt.label}`
                            : worldInteractPrompt.kind === 'garage_mobility'
                              ? `[E] Выехать: ${worldInteractPrompt.label}`
                              : worldInteractPrompt.kind === 'garage_car'
                                ? `[E] Сесть в ${worldInteractPrompt.car.brand} ${worldInteractPrompt.car.modelName}`
                                : worldInteractPrompt.kind === 'market_lot'
                                  ? `[E] Осмотреть и торговаться · ${worldInteractPrompt.lot.brand} ${worldInteractPrompt.lot.modelName} ($${worldInteractPrompt.lot.askingPriceUsd.toLocaleString('ru-RU')})`
                                  : '[E] Войти внутрь дачи'}
                    </div>
                    <div className="text-[11px] text-amber-200 truncate max-w-[300px] mt-0.5">
                      {worldInteractPrompt.kind === 'npc'
                        ? `${worldInteractPrompt.roleLabel} · ${worldInteractPrompt.statusActivity}`
                        : worldInteractPrompt.kind === 'garage_terminal'
                          ? worldInteractPrompt.label
                          : worldInteractPrompt.kind === 'garage_bike'
                            ? 'Мотоцикл в гараже · [F] Открыть гараж и мобильность'
                            : worldInteractPrompt.kind === 'garage_mobility'
                              ? 'Личный транспорт в гараже · [F] Парк мобильности'
                              : worldInteractPrompt.kind === 'garage_car'
                                ? `Кузов ${Math.round(worldInteractPrompt.car.condition.bodyHealth)}% · Чистота ${Math.round(worldInteractPrompt.car.condition.cleanliness)}% · [F] Тюнинг и продажа`
                                : worldInteractPrompt.kind === 'market_lot'
                                  ? `${worldInteractPrompt.lot.isWrecked ? 'Битый лот' : 'С пробегом'} · Кузов ${Math.round(worldInteractPrompt.lot.condition.bodyHealth)}% · [F] Сравнить на рынке`
                                  : `${worldInteractPrompt.label} · [F] Боксы дачи`}
                    </div>
                  </div>
                </button>

                {(worldInteractPrompt.kind === 'garage_car' ||
                  worldInteractPrompt.kind === 'garage_bike' ||
                  worldInteractPrompt.kind === 'garage_mobility' ||
                  worldInteractPrompt.kind === 'market_lot' ||
                  worldInteractPrompt.kind === 'dacha_porch') && (
                  <button
                    onClick={() => actionsRef.current.tryWorldAutoSecondaryInteract()}
                    className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-cyan-400/75 bg-[#080a16]/95 hover:bg-[#131932] text-cyan-200 text-xs font-display font-bold cursor-pointer shadow-xl"
                  >
                    <span className="w-6 h-6 rounded-md bg-cyan-400 text-slate-950 font-black flex items-center justify-center text-xs shrink-0">
                      F
                    </span>
                    <span>
                      {worldInteractPrompt.kind === 'market_lot'
                        ? 'Авторынок'
                        : worldInteractPrompt.kind === 'garage_car'
                          ? 'Тюнинг и продажа'
                          : worldInteractPrompt.kind === 'dacha_porch'
                            ? 'Боксы дачи'
                            : 'Автопарк'}
                    </span>
                  </button>
                )}
              </div>
            )}

          {/* Interactive [E] Interior & Apartment Object Prompt + Elevator Cab Floor Selector */}
          {playerLocation === 'interior' && (interiorPrompt || elevatorUiState) && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2"
            >
              {elevatorUiState?.playerInsideCab && (
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-cyan-400/60 bg-[#070a15]/95 shadow-2xl">
                  <span className="text-[11px] font-display font-bold text-cyan-300 mr-1">
                    ЛИФТ (Эт. {elevatorUiState.currentFloor})
                  </span>
                  {([1, 2, 3, 4] as const).map((fl) => (
                    <button
                      key={fl}
                      onClick={() => actionsRef.current.selectElevatorFloor(fl)}
                      className={`w-8 h-8 rounded-lg text-xs font-display font-black transition-colors cursor-pointer ${
                        elevatorUiState.targetFloor === fl
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-[#131932] hover:bg-[#1f294d] text-slate-200 border border-white/15'
                      }`}
                    >
                      {fl}
                    </button>
                  ))}
                </div>
              )}
              {interiorPrompt && (
                <button
                  onClick={() => {
                    const apt =
                      stateRefs.current.interiorKind === 'dacha'
                        ? simRef.current.playerDachaRig
                        : simRef.current.playerApartmentRig;
                    if (!apt) return;
                    const curSeat = stateRefs.current.seatedFurnitureId;
                    const res = apt.interact(
                      simRef.current.worldX,
                      simRef.current.worldZ,
                      simRef.current.groundY,
                      getInteriorAudioCallbacks(),
                      curSeat
                    );
                    if (res.action === 'exit_street') {
                      actionsRef.current.exitPlayerHomeBuilding();
                    } else {
                      const shState = apt.getSmartHomeState();
                      setSmartHomeState(shState);
                      simRef.current.envRig?.setInteriorDarkMode(!shState.daylightOn);
                      if (res.action === 'elevator_panel') {
                        const elSt = apt.getElevatorState(simRef.current.worldX, simRef.current.worldZ);
                        const nextFloor = (elSt.currentFloor >= 4 ? 1 : elSt.currentFloor + 1) as
                          | 1
                          | 2
                          | 3
                          | 4;
                        actionsRef.current.selectElevatorFloor(nextFloor);
                      } else if (res.action === 'toggle_sit' && res.seatId) {
                        const sim = simRef.current;
                        if (curSeat) {
                          const pose = apt.getSeatPose(curSeat);
                          stateRefs.current.seatedFurnitureId = null;
                          if (pose) {
                            sim.worldX = pose.standX;
                            sim.worldZ = pose.standZ;
                            sim.groundY = pose.seatY;
                          }
                          sim.onFootSpeedMps = 0;
                          sim.speed = 0;
                          sim.interiorCamPos = null;
                        } else {
                          const pose = apt.getSeatPose(res.seatId);
                          if (pose) {
                            stateRefs.current.seatedFurnitureId = res.seatId;
                            sim.worldX = pose.seatX;
                            sim.worldZ = pose.seatZ;
                            sim.headingYaw = pose.seatYaw;
                            sim.groundY = pose.seatY;
                            sim.onFootSpeedMps = 0;
                            sim.onFootTurnRateRad = 0;
                            sim.onFootSprinting = false;
                            sim.onFootJumpY = 0;
                            sim.onFootJumpVelY = 0;
                            sim.onFootGrounded = true;
                            sim.onFootCrouch01 = 0;
                            sim.speed = 0;
                            sim.interiorCamPos = null;
                          }
                        }
                      }
                    }
                  }}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-xl border border-cyan-400/80 bg-[#0b071c]/95 hover:bg-[#140e30] text-white text-left transition-all cursor-pointer shadow-xl"
                >
                  <div className="w-8 h-8 rounded-lg bg-cyan-400 flex items-center justify-center font-display font-black text-sm text-slate-950 shrink-0">
                    E
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs sm:text-sm font-bold tracking-wide">
                      {interiorPrompt}
                    </div>
                  </div>
                </button>
              )}
              {interiorPrompt &&
                (interiorPrompt.includes('ПК') || interiorPrompt.includes('АвтоНочь')) && (
                  <button
                    onClick={openPcBrowserModal}
                    className="flex items-center gap-2.5 px-4 py-2 rounded-xl border border-emerald-400/80 bg-[#08121a]/95 hover:bg-[#0d202e] text-emerald-200 text-xs font-display font-bold cursor-pointer shadow-xl"
                  >
                    <span className="w-6 h-6 rounded-md bg-emerald-400 text-slate-950 font-black flex items-center justify-center text-xs shrink-0">
                      F
                    </span>
                    <span>Открыть АвтоНочь.com (покупка, продажа авто и транспорт)</span>
                  </button>
                )}
            </div>
          )}

          {/* Circular Corner 2D Open-City GPS Navigator Map */}
          {playerLocation === 'street' && (
            <div
              className={`pointer-events-none absolute z-20 ${
                showMobileControls
                  ? 'safe-inset-tr-below-bar scale-[0.58] sm:scale-[0.68] origin-top-right'
                  : 'bottom-5 right-6'
              }`}
            >
              <GpsNavigator
                gpsRef={gpsLiveRef}
                districtName={districtName}
                currentStreet={currentStreet}
                nextTurnDir={nextTurnDir}
                nextTurnMeters={nextTurnMeters}
                nextStreetName={nextStreetName}
                pizzaTargetLabel={getActivePizzaTargetWorld(pizzaState)?.label ?? null}
                taxiTargetLabel={
                  (playerVehicleMode === 'taxi' || parkedVehicleKind === 'taxi') &&
                  careerState.activeTaxiOrder
                    ? careerState.activeTaxiOrder.phase === 'to_pickup' ||
                      careerState.activeTaxiOrder.phase === 'boarding'
                      ? `Клиент: ${careerState.activeTaxiOrder.pickupLabel}`
                      : `Высадка: ${careerState.activeTaxiOrder.dropoffLabel}`
                    : null
                }
                missionTargetLabel={
                  careerState.activeMission &&
                  careerState.activeMission.status === 'active' &&
                  careerState.activeMission.professionId !== 'pizza_courier' &&
                  careerState.activeMission.professionId !== 'taxi_driver' &&
                  !careerState.activeTransitShift &&
                  !careerState.activeTaxiOrder
                    ? careerState.activeMission.destinationLocation.label
                    : customGpsTarget?.label ??
                      getActiveMissionTargetCoord(missionState)?.districtLabel ??
                      null
                }
                customTargetLabel={customGpsTarget?.label ?? null}
                transitTargetLabel={
                  (playerVehicleMode === 'marshrutka' || parkedVehicleKind === 'marshrutka') &&
                  careerState.activeTransitShift
                    ? careerState.activeTransitShift.stops[
                        careerState.activeTransitShift.currentStopIndex
                      ]?.name ?? null
                    : null
                }
                onOpenFullMap={openCityMap}
              />
            </div>
          )}

          {/* Mobile Touch Controls: Light-Blue/Cyan VirtualJoystick + Right Thumb Action Cluster */}
          {showMobileControls && !isPaused && !isHudMenuOpen && (
            <>
              <VirtualJoystick onChange={handleJoystickChange} />

              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-none fixed inset-0 z-[25] select-none overflow-hidden"
              >
                <div className="absolute safe-inset-br mobile-landscape-compact-br flex flex-col items-end gap-2.5">
                  {/* Top secondary row: Crouch/Wheelie + Action [E] */}
                  <div className="pointer-events-auto flex items-center gap-2">
                    {playerVehicleMode === 'on_foot' ? (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          try {
                            e.currentTarget.setPointerCapture(e.pointerId);
                          } catch {
                            // ignore
                          }
                          simRef.current.touchCrouch = true;
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          simRef.current.touchCrouch = false;
                        }}
                        onPointerCancel={(e) => {
                          e.stopPropagation();
                          simRef.current.touchCrouch = false;
                        }}
                        className={`h-10 px-3 rounded-full border text-[11px] font-display font-bold flex items-center gap-1 touch-none backdrop-blur-sm transition-all cursor-pointer ${
                          isCrouchingOnFoot
                            ? 'bg-sky-300 text-slate-950 border-white shadow-[0_0_16px_rgba(125,211,252,0.85)]'
                            : 'bg-[#050d1e]/76 border-sky-400/55 text-sky-100 shadow-[0_4px_16px_rgba(2,132,199,0.28)]'
                        }`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                        <span>Присед</span>
                      </button>
                    ) : playerVehicleMode === 'bike' ||
                      playerVehicleMode === 'moped' ||
                      playerVehicleMode === 'quad' ? (
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          try {
                            e.currentTarget.setPointerCapture(e.pointerId);
                          } catch {
                            // ignore
                          }
                          simRef.current.touchWheelie = true;
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation();
                          simRef.current.touchWheelie = false;
                        }}
                        onPointerCancel={(e) => {
                          e.stopPropagation();
                          simRef.current.touchWheelie = false;
                        }}
                        className={`h-10 px-3 rounded-full border text-[11px] font-display font-bold flex items-center gap-1 touch-none backdrop-blur-sm transition-all cursor-pointer ${
                          isWheelieUi
                            ? 'bg-sky-300 text-slate-950 border-white shadow-[0_0_16px_rgba(125,211,252,0.85)]'
                            : 'bg-[#050d1e]/76 border-sky-400/55 text-sky-100 shadow-[0_4px_16px_rgba(2,132,199,0.28)]'
                        }`}
                      >
                        <span>Вилли</span>
                      </button>
                    ) : null}

                    {/* Interact / Action [E] button */}
                    <button
                      type="button"
                      aria-label="Действие E"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        triggerMobileActionE();
                      }}
                      className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full border-2 flex flex-col items-center justify-center touch-none backdrop-blur-sm transition-all active:scale-95 cursor-pointer ${
                        hasActiveInteractPrompt
                          ? 'bg-gradient-to-b from-sky-200 via-cyan-400 to-sky-600 border-white text-slate-950 shadow-[0_0_22px_rgba(125,211,252,0.95)] animate-pulse'
                          : 'bg-[#050d1e]/78 border-sky-400/65 text-sky-100 shadow-[0_6px_20px_rgba(2,132,199,0.34)]'
                      }`}
                    >
                      <span className="font-display text-base font-black leading-none">E</span>
                      <span
                        className={`text-[7px] font-bold tracking-wider uppercase leading-none mt-0.5 ${
                          hasActiveInteractPrompt ? 'text-slate-900' : 'text-sky-300/85'
                        }`}
                      >
                        ДЕЙСТВ.
                      </span>
                    </button>
                  </div>

                  {/* Primary thumb row: Boost/Sprint + Space/Jump/N2O */}
                  <div className="pointer-events-auto flex items-end gap-2.5">
                    <button
                      type="button"
                      aria-label={playerVehicleMode === 'on_foot' ? 'Бег' : 'Ускорение'}
                      onPointerDown={handleMobileBoostDown}
                      onPointerUp={handleMobileBoostUp}
                      onPointerCancel={handleMobileBoostUp}
                      className="w-13 h-13 sm:w-14 sm:h-14 rounded-full border-2 border-cyan-300/75 bg-[#07203a]/80 active:bg-cyan-400 active:text-slate-950 active:border-white text-sky-100 flex flex-col items-center justify-center touch-none backdrop-blur-sm shadow-[0_6px_22px_rgba(6,182,212,0.38)] active:scale-95 transition-all cursor-pointer"
                    >
                      <Zap className="w-4 h-4 text-cyan-300" />
                      <span className="text-[8px] font-display font-black tracking-wide leading-none mt-0.5">
                        {playerVehicleMode === 'on_foot' ? 'БЕГ' : 'УСК.'}
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label={
                        playerVehicleMode === 'on_foot'
                          ? 'Прыжок'
                          : playerVehicleMode === 'skateboard'
                            ? 'Олли'
                            : playerVehicleMode === 'escooter'
                              ? 'Прыжок'
                              : 'Нитро'
                      }
                      onPointerDown={handleMobileSpaceDown}
                      onPointerUp={handleMobileSpaceUp}
                      onPointerCancel={handleMobileSpaceUp}
                      className="w-16 h-16 sm:w-18 sm:h-18 rounded-full border-2 border-sky-200 bg-gradient-to-b from-sky-300/90 via-cyan-500/85 to-sky-700/90 active:from-white active:via-sky-200 active:to-cyan-400 text-slate-950 flex flex-col items-center justify-center touch-none backdrop-blur-sm shadow-[0_0_26px_rgba(56,189,248,0.58)] active:scale-95 transition-all cursor-pointer"
                    >
                      {playerVehicleMode === 'on_foot' ||
                      playerVehicleMode === 'skateboard' ||
                      playerVehicleMode === 'escooter' ? (
                        <ArrowUp className="w-6 h-6 stroke-[2.8]" />
                      ) : (
                        <Zap className="w-6 h-6 fill-slate-950" />
                      )}
                      <span className="text-[9px] font-display font-black tracking-wider leading-none mt-0.5">
                        {playerVehicleMode === 'on_foot'
                          ? 'ПРЫЖОК'
                          : playerVehicleMode === 'skateboard'
                            ? 'ОЛЛИ'
                            : playerVehicleMode === 'escooter'
                              ? 'ПРЫЖОК'
                              : 'N2O'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ====================================================================
         INTERACTIVE СТО · TIRE SHOP & TECHNICAL UPGRADE WORKSHOP MODAL
         ==================================================================== */}
      {stoSession && !isGameOver && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute inset-0 z-40 bg-[#04030d]/88 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div className="w-full max-w-4xl bg-[#080718] border border-cyan-400/35 rounded-2xl p-4 sm:p-6 space-y-5 my-auto">
            {/* Workshop Top Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div>
                <div className="text-xs font-semibold text-cyan-300 tracking-wide">
                  СЕРВИСНЫЙ БОКС · ШИНОМОНТАЖ И ТЮНИНГ
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-black text-white mt-0.5">
                  {stoSession.chainName}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="px-3.5 py-2 rounded-lg bg-[#110f29] border border-amber-400/35">
                  <div className="text-[11px] text-slate-400">Баланс профиля</div>
                  <div className="font-display font-bold text-sm sm:text-base font-mono-num text-amber-300">
                    {formatUsd(tuningCredits)}
                  </div>
                </div>
                <button
                  onClick={closeStoWorkshop}
                  className="py-2.5 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-xs sm:text-sm tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {stoSession.zoneKey === 'garage'
                    ? 'ВЕРНУТЬСЯ К ПОДИУМУ [Esc]'
                    : 'ВЫЕХАТЬ ИЗ БОКСА [Esc]'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Live Diagnostic & Effective Telemetry */}
              <div className="lg:col-span-4 bg-[#0d0b22] border border-white/10 rounded-xl p-4 space-y-4 flex flex-col justify-between">
                <div className="space-y-3.5">
                  <div>
                    <div className="text-xs text-slate-400">{equippedSpec.maker}</div>
                    <div className="font-display text-base font-bold text-white">
                      {equippedSpec.name}
                    </div>
                    <div className="text-xs text-cyan-300 mt-0.5">
                      Шины: {activeTireSpec.name}
                    </div>
                  </div>

                  <div className="space-y-2 text-xs border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Макс. с N2O</span>
                      <span className="font-mono-num font-bold text-white">
                        {equippedPerf.maxBoostSpeed} км/ч
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Крейсер без N2O</span>
                      <span className="font-mono-num font-bold text-slate-200">
                        {equippedPerf.maxBaseSpeed} км/ч
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Тормоза (сухо / дождь)</span>
                      <span className="font-mono-num font-bold text-cyan-300">
                        {Math.round(equippedPerf.brakeDecelDry)} /{' '}
                        {Math.round(equippedPerf.brakeDecelWet)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Мягкость бордюров</span>
                      <span className="font-mono-num font-bold text-emerald-300">
                        x{equippedPerf.curbSmoothMult.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Снижение урона рамы</span>
                      <span className="font-mono-num font-bold text-amber-300">
                        {Math.round((1 - equippedPerf.armorFactor) * 100)}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="text-slate-400">Броня {hp}% · N2O {nitro}%</span>
                    <span className="text-emerald-300">Бесплатно на СТО</span>
                  </div>
                  <button
                    onClick={handleStoExpressRepair}
                    className="w-full py-2.5 px-3 rounded-lg bg-[#141936] hover:bg-[#1b2248] border border-emerald-400/40 text-emerald-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Полное ТО (Броня 100% + N2O)</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Switchable Tire Shop & Technical Node Upgrades */}
              <div className="lg:col-span-8 space-y-3.5">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0d0b22] border border-white/10">
                  <button
                    onClick={() => setStoTab('tires')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      stoTab === 'tires'
                        ? 'bg-cyan-400 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Disc className="w-3.5 h-3.5" />
                    <span>Шиномонтаж (4 комплекта)</span>
                  </button>
                  <button
                    onClick={() => setStoTab('upgrades')}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      stoTab === 'upgrades'
                        ? 'bg-cyan-400 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Тех-апгрейд узлов (Ур. 0–5)</span>
                  </button>
                </div>

                {stoTab === 'tires' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {TIRE_COMPOUND_ORDER.map((tId) => {
                      const t = TIRE_COMPOUNDS[tId];
                      const isOwned = ownedTires.includes(tId);
                      const isEquipped = equippedTire === tId;
                      const canAfford = tuningCredits >= t.cost;

                      return (
                        <div
                          key={tId}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                            isEquipped
                              ? 'bg-[#131130] border-cyan-400/75'
                              : 'bg-[#0c0a1e] border-white/10'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-[11px] font-semibold tracking-wider text-cyan-300">
                                  {t.brand}
                                </div>
                                <div className="font-display text-sm font-bold text-white">
                                  {t.name}
                                </div>
                              </div>
                              <span className="font-mono-num text-xs font-bold text-amber-300 whitespace-nowrap shrink-0">
                                {isOwned
                                  ? 'В гараже'
                                  : formatUsd(t.cost)}
                              </span>
                            </div>

                            <p className="text-xs text-slate-300 leading-relaxed">
                              {t.subtitle}
                            </p>

                            <div className="text-[11px] font-mono-num text-slate-400 pt-1">
                              Сухо x{t.dryGripMult.toFixed(2)} · Дождь x{t.wetGripMult.toFixed(2)} ·
                              Бордюр x{t.curbSmoothMult.toFixed(2)}
                              {t.topSpeedBonusKmh !== 0
                                ? ` · ${t.topSpeedBonusKmh > 0 ? '+' : ''}${t.topSpeedBonusKmh} км/ч`
                                : ''}
                            </div>
                          </div>

                          <button
                            onClick={() => handleSelectOrBuyTire(tId)}
                            disabled={isEquipped || (!isOwned && !canAfford)}
                            className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                              isEquipped
                                ? 'bg-cyan-400/15 border border-cyan-400/40 text-cyan-200 cursor-default'
                                : isOwned
                                  ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold cursor-pointer'
                                  : canAfford
                                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer'
                                    : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {isEquipped ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Установлены на байк</span>
                              </>
                            ) : isOwned ? (
                              <span>Установить комплект</span>
                            ) : canAfford ? (
                              <span>Купить за {formatUsd(t.cost)}</span>
                            ) : (
                              <span>Нужно {formatUsd(t.cost)}</span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {UPGRADE_NODE_ORDER.map((nodeId) => {
                      const u = UPGRADE_NODE_SPECS[nodeId];
                      const lvl = upgradeLevels[nodeId] || 0;
                      const isMax = lvl >= MAX_UPGRADE_LEVEL;
                      const nextPrice = isMax ? 0 : u.costs[lvl];
                      const canAfford = !isMax && tuningCredits >= nextPrice;

                      return (
                        <div
                          key={nodeId}
                          className="rounded-xl bg-[#0c0a1e] border border-white/10 p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-display text-sm font-bold text-white">
                                  {u.title}
                                </div>
                                <div className="text-[11px] text-cyan-300 font-semibold">
                                  {u.effectPerLevelLabel}
                                </div>
                              </div>
                              <span className="font-mono-num text-xs font-bold text-white whitespace-nowrap shrink-0">
                                Ур. {lvl} / {MAX_UPGRADE_LEVEL}
                              </span>
                            </div>

                            <div className="grid grid-cols-5 gap-1">
                              {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                                <div
                                  key={idx}
                                  className="h-1.5 rounded-[2px]"
                                  style={{
                                    backgroundColor:
                                      idx < lvl ? '#22d3ee' : 'rgba(255,255,255,0.12)',
                                  }}
                                />
                              ))}
                            </div>

                            <p className="text-xs text-slate-300 leading-relaxed">
                              {u.subtitle}
                            </p>
                          </div>

                          <button
                            onClick={() => handleBuyUpgradeNode(nodeId)}
                            disabled={isMax || !canAfford}
                            className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              isMax
                                ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 cursor-default'
                                : canAfford
                                  ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold cursor-pointer'
                                  : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {isMax
                              ? 'Максимальный Stage 5'
                              : canAfford
                                ? `Улучшить до Ур. ${lvl + 1} (${formatUsd(nextPrice)})`
                                : `Нужно ${formatUsd(nextPrice)}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
         INTERACTIVE CAR DEALERSHIP · SHOWROOM COLLECTION & VIP BONUS MODAL
         ==================================================================== */}
      {dealershipSession && !isGameOver && (() => {
        const selectedSpec =
          SHOWROOM_VEHICLE_CATALOG[dealershipSession.selectedCarIndex] ||
          SHOWROOM_VEHICLE_CATALOG[0];
        const selectedOwned = ownedShowroomCars.includes(selectedSpec.index);
        const selectedAffordable = tuningCredits >= selectedSpec.cost;
        const vipCooldownSec = Math.ceil(
          simRef.current.marketCooldowns[`vip:${dealershipSession.zoneKey}`] || 0
        );
        const prestigeBonusPct = Math.min(40, ownedShowroomCars.length * 2);

        return (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-0 z-40 bg-[#04030d]/90 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          >
            <div className="w-full max-w-4xl bg-[#080718] border border-amber-400/35 rounded-2xl p-4 sm:p-6 space-y-5 my-auto">
              {/* Dealership Top Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div>
                  <div className="text-xs text-amber-300 font-semibold">
                    Автосалон и клуб коллекционеров · Коллекция {ownedShowroomCars.length}/
                    {SHOWROOM_VEHICLE_CATALOG.length} · Престиж +{prestigeBonusPct}% к очкам
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-black text-white mt-0.5">
                    {dealershipSession.chainName}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-3.5 py-2 rounded-lg bg-[#110f29] border border-amber-400/35">
                    <div className="text-[11px] text-slate-400">Баланс профиля</div>
                    <div className="font-display font-bold text-sm sm:text-base font-mono-num text-amber-300">
                      {formatUsd(tuningCredits)}
                    </div>
                  </div>
                  <button
                    onClick={closeDealershipShowroom}
                    className="py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs sm:text-sm tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    ВЫЕХАТЬ В ГОРОД [Esc]
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Left Column: Selected Podium Vehicle Specification & VIP Sponsorship */}
                <div className="lg:col-span-5 bg-[#0d0b22] border border-white/10 rounded-xl p-4 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-400">{selectedSpec.brand}</div>
                        <div className="font-display text-lg font-bold text-white truncate">
                          {selectedSpec.modelName}
                        </div>
                        <div className="text-xs text-slate-300 mt-0.5">
                          {selectedSpec.categoryLabel} · {selectedSpec.driveLabel}
                        </div>
                      </div>
                      <span
                        className="w-6 h-6 rounded-md border border-white/25 shrink-0"
                        style={{ backgroundColor: selectedSpec.bodyHex }}
                        title={selectedSpec.modelName}
                      />
                    </div>

                    <div className="space-y-2 text-xs border-t border-white/10 pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Мощность двигателя</span>
                        <span className="font-mono-num font-bold text-white">
                          {selectedSpec.hp} л.с.
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Разгон 0–100 км/ч</span>
                        <span className="font-mono-num font-bold text-cyan-300">
                          {selectedSpec.zeroToHundredSec.toFixed(1)} с
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Максимальная скорость</span>
                        <span className="font-mono-num font-bold text-slate-100">
                          {selectedSpec.topSpeedKmh} км/ч
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Бонус автоколлекции</span>
                        <span className="font-mono-num font-bold text-amber-300">
                          +2% к очкам навсегда
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleBuyShowroomCar(selectedSpec.index)}
                      disabled={selectedOwned || !selectedAffordable}
                      className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        selectedOwned
                          ? 'bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 cursor-default'
                          : selectedAffordable
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer'
                            : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {selectedOwned ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Автомобиль в вашей коллекции</span>
                        </>
                      ) : selectedAffordable ? (
                        <span>
                          Купить в коллекцию за {formatUsd(selectedSpec.cost)}
                        </span>
                      ) : (
                        <span>
                          Нужно {formatUsd(selectedSpec.cost)}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* VIP Dealership Sponsorship Bonus */}
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-semibold">VIP-бонус гостя шоурума</span>
                      <span className="font-mono-num text-emerald-300">
                        +$65 · ТО 100%
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Спонсорская выплата автосалона, полная зарядка N2O и восстановление брони
                      байка перед выездом.
                    </p>
                    <button
                      onClick={handleClaimDealershipVipBonus}
                      disabled={vipCooldownSec > 0}
                      className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        vipCooldownSec > 0
                          ? 'bg-white/5 border border-white/10 text-slate-400 cursor-not-allowed'
                          : 'bg-[#141936] hover:bg-[#1c234b] border border-emerald-400/45 text-emerald-200 cursor-pointer'
                      }`}
                    >
                      <Award className="w-3.5 h-3.5 text-emerald-400" />
                      <span>
                        {vipCooldownSec > 0
                          ? `VIP-бонус получен · Повтор через ${vipCooldownSec} с`
                          : 'Получить VIP-бонус (+$65 и N2O 100%)'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Right Column: 4 Live Showroom Podium Cars */}
                <div className="lg:col-span-7 flex flex-col justify-between space-y-3.5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                        <Car className="w-3.5 h-3.5 text-amber-400" />
                        <span>Экспозиция этого зала (4 автомобиля на подиумах)</span>
                      </span>
                      <span className="font-mono-num text-slate-400 whitespace-nowrap shrink-0">
                        Нажмите для осмотра
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {dealershipSession.rosterIndices.map((carIdx, slotNum) => {
                        const item =
                          SHOWROOM_VEHICLE_CATALOG[carIdx] || SHOWROOM_VEHICLE_CATALOG[0];
                        const isSelected = dealershipSession.selectedCarIndex === item.index;
                        const isOwned = ownedShowroomCars.includes(item.index);
                        const canAfford = tuningCredits >= item.cost;

                        return (
                          <div
                            key={`${item.index}-${slotNum}`}
                            onClick={() =>
                              setDealershipSession((prev) =>
                                prev ? { ...prev, selectedCarIndex: item.index } : null
                              )
                            }
                            className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#141132] border-amber-400/80'
                                : 'bg-[#0c0a1e] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[11px] text-slate-400 truncate">
                                    Подиум {slotNum + 1} · {item.brand}
                                  </div>
                                  <div className="font-display text-sm font-bold text-white truncate">
                                    {item.modelName}
                                  </div>
                                </div>
                                <span
                                  className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0 mt-0.5"
                                  style={{ backgroundColor: item.bodyHex }}
                                />
                              </div>

                              <div className="text-[11px] text-slate-300">
                                {item.categoryLabel} · {item.driveLabel}
                              </div>

                              <div className="text-[11px] font-mono-num text-slate-400 pt-0.5">
                                {item.hp} л.с. · 0–100 {item.zeroToHundredSec.toFixed(1)} с ·{' '}
                                {item.topSpeedKmh} км/ч
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                              <span className="font-mono-num text-xs font-bold text-amber-300 whitespace-nowrap shrink-0">
                                {isOwned
                                  ? 'В коллекции'
                                  : formatUsd(item.cost)}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isOwned && canAfford) {
                                    handleBuyShowroomCar(item.index);
                                  } else {
                                    setDealershipSession((prev) =>
                                      prev ? { ...prev, selectedCarIndex: item.index } : null
                                    );
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  isOwned
                                    ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                                    : canAfford
                                      ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold'
                                      : 'bg-white/8 hover:bg-white/12 text-slate-300'
                                }`}
                              >
                                {isOwned ? 'Осмотреть' : canAfford ? 'Купить' : 'Характеристики'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
                    <span>
                      В разных районах города выставлены разные четвёрки из 20 суперкаров и
                      внедорожников.
                    </span>
                    <span className="font-mono-num text-amber-300 whitespace-nowrap shrink-0">
                      Собрано: {ownedShowroomCars.length} / {SHOWROOM_VEHICLE_CATALOG.length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
         PAUSE MODAL
         ==================================================================== */}
      {screenMode === 'highway' &&
        isPaused &&
        !rigLabOpen &&
        !stoSession &&
        !dealershipSession &&
        !isGameOver && (
        <div className="absolute inset-0 z-40 bg-[#04020c]/85 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#09071a] border border-cyan-400/40 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-xl font-black text-white">ПАУЗА</h2>
              <p className="text-xs text-slate-400 mt-1">
                {equippedSpec.name} · {districtName} · {distance.toLocaleString('ru-RU')} м
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={togglePause}
                className="w-full py-3 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                ПРОДОЛЖИТЬ ПОЕЗДКУ
              </button>
              <button
                onClick={() => {
                  openCityMap();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <MapIcon className="w-4 h-4 text-cyan-400" />
                <span>КАРТА ГОРОДА (ГДЕ Я · ДОМ · БАЙК)</span>
              </button>
              <button
                onClick={() => {
                  setSavesModalTab('slots');
                  setSavesModalOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-amber-400" />
                <span>УПРАВЛЕНИЕ СОХРАНЕНИЯМИ И СЛОТАМИ</span>
              </button>
              <button
                onClick={() => {
                  setRigLabOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-amber-300 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Wrench className="w-4 h-4 text-amber-400" />
                <span>ЛАБОРАТОРИЯ РУК И ПЕРСОНАЖА</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={cycleWeather}
                  className="py-2.5 px-3 rounded-lg bg-[#11182d] hover:bg-[#17203a] border border-white/12 text-cyan-200 font-semibold text-xs whitespace-nowrap cursor-pointer"
                >
                  ПОГОДА: {WEATHER_LABELS[weatherPreset].toUpperCase()} [T]
                </button>
                <button
                  onClick={toggleTransmission}
                  className="py-2.5 px-3 rounded-lg bg-[#11182d] hover:bg-[#17203a] border border-white/12 text-amber-200 font-semibold text-xs whitespace-nowrap cursor-pointer"
                >
                  КПП: {transmissionMode === 'manual' ? 'РУЧНАЯ 6-СТ.' : 'АВТОМАТ'} [K]
                </button>
              </div>
              <button
                onClick={nextRadioTrack}
                className="w-full py-2.5 px-4 rounded-lg bg-[#130e2b] hover:bg-[#1a1338] border border-white/12 text-fuchsia-300 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
                <span>СЛЕДУЮЩИЙ ТРЕК [N]: {activeTrack.title}</span>
              </button>
              <button
                onClick={toggleMusic}
                className="w-full py-2.5 px-4 rounded-lg bg-[#11182d] hover:bg-[#17203a] border border-white/12 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                {musicEnabled ? 'ВЫКЛЮЧИТЬ МУЗЫКУ [M]' : 'ВКЛЮЧИТЬ МУЗЫКУ [M]'}
              </button>
              <button
                onClick={toggleDashboardStyle}
                className="w-full py-2.5 px-4 rounded-lg bg-[#11182d] hover:bg-[#17203a] border border-white/12 text-cyan-200 font-semibold text-sm cursor-pointer"
              >
                ПРИБОРКА НА РУЛЕ: {DASHBOARD_LABELS[dashboardStyle].toUpperCase()} [V]
              </button>
              <button
                onClick={launchHighwayRace}
                className="w-full py-2.5 px-4 rounded-lg bg-[#11182d] hover:bg-[#17203a] border border-white/12 text-white font-semibold text-sm cursor-pointer"
              >
                НАЧАТЬ С ЦЕНТРА ГОРОДА [R]
              </button>
              <button
                onClick={openGarage}
                className="w-full py-2.5 px-4 rounded-lg bg-[#11182d] hover:bg-[#17203a] border border-white/12 text-cyan-300 font-semibold text-sm cursor-pointer"
              >
                ВЕРНУТЬСЯ В 3D ГАРАЖ [G]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
         GAME OVER SUMMARY & LEADERBOARD MODAL
         ==================================================================== */}
      {screenMode === 'highway' && isGameOver && (
        <div className="absolute inset-0 z-40 bg-[#04020c]/88 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-[#09071a] border border-rose-500/45 rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-black text-white">АВАРИЯ В ГОРОДЕ</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Заезд завершён · Рекорд и статистика сохранены
                </p>
              </div>
              <Award className="w-8 h-8 text-cyan-400 shrink-0" />
            </div>

            {/* Key Run Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#110d26] border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400">Счёт</div>
                <div className="font-display font-black text-lg font-mono-num text-white mt-0.5">
                  {score.toLocaleString('ru-RU')}
                </div>
              </div>
              <div className="bg-[#110d26] border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400">Дистанция</div>
                <div className="font-display font-bold text-lg font-mono-num text-cyan-300 mt-0.5">
                  {distance.toLocaleString('ru-RU')} м
                </div>
              </div>
              <div className="bg-[#110d26] border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400">Макс. скорость</div>
                <div className="font-display font-bold text-lg font-mono-num text-fuchsia-300 mt-0.5">
                  {topSpeed} км/ч
                </div>
              </div>
              <div className="bg-[#110d26] border border-white/10 rounded-xl p-3">
                <div className="text-xs text-slate-400">Обгонов впритирку</div>
                <div className="font-mono-num font-bold text-lg text-amber-300 mt-0.5">
                  {nearMissCount} <span className="text-xs text-slate-400">(x{maxCombo})</span>
                </div>
              </div>
            </div>

            {/* Top-5 Leaderboard */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>Лучшие заезды ночного города</span>
              </div>
              <div className="divide-y divide-white/8 border border-white/10 rounded-xl overflow-hidden bg-[#0d0a1f]">
                {leaderboard.map((entry) => (
                  <div
                    key={`${entry.rank}-${entry.name}`}
                    className={`flex items-center justify-between px-3.5 py-2 text-xs ${
                      entry.isCurrent
                        ? 'bg-cyan-950/50 text-cyan-200 font-semibold'
                        : 'text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num text-slate-400 w-4">#{entry.rank}</span>
                      <span className="truncate">{entry.name}</span>
                      <span className="text-slate-500 hidden sm:inline">· {entry.bike}</span>
                    </div>
                    <div className="font-mono-num flex items-center gap-3 shrink-0">
                      <span className="text-slate-400">{entry.distance} м</span>
                      <span className="text-white font-bold">
                        {entry.score.toLocaleString('ru-RU')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                onClick={launchHighwayRace}
                className="flex-1 py-3 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>НОВЫЙ ВЫЕЗД [Enter]</span>
              </button>
              <button
                onClick={openGarage}
                className="flex-1 py-3 px-4 rounded-lg bg-[#140f2d] hover:bg-[#1c153d] border border-cyan-400/40 text-cyan-300 font-display font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Wrench className="w-4 h-4" />
                <span>В 3D ГАРАЖ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {webglLost && (
        <div className="absolute inset-0 z-50 bg-[#05030e] flex items-center justify-center p-6 text-center">
          <div className="max-w-sm space-y-3">
            <h2 className="font-display text-lg font-bold text-white">
              Восстановление графического ядра WebGL
            </h2>
            <p className="text-xs text-slate-400">
              Графический контекст браузера перезапускается. Подождите пару секунд или обновите
              вкладку.
            </p>
          </div>
        </div>
      )}

      {/* HUD Save Toast Notification */}
      <SaveToastNotification />

      {/* Cyberpunk Saves & Slots Modal */}
      {savesModalOpen && (
        <Suspense fallback={null}>
          <NightMotoSavesModal
            isOpen={savesModalOpen}
            initialTab={savesModalTab}
            onClose={() => setSavesModalOpen(false)}
            onProfileRestored={handleProfileRestored}
            onContinueGame={() => {
              if (stateRefs.current.screenMode === 'garage') {
                launchHighwayRaceInternal(true);
              } else if (stateRefs.current.isPaused) {
                stateRefs.current.isPaused = false;
                setIsPaused(false);
              }
            }}
          />
        </Suspense>
      )}

      {/* Hands & Character Lab Overlay */}
      {rigLabOpen && (
        <Suspense fallback={null}>
          <HandsAndCharacterLabModal
            initialStore={rigLabStore}
            initialVehicleId={(() => {
              const vm = stateRefs.current.playerVehicleMode;
              if (
                vm === 'car' ||
                vm === 'taxi' ||
                vm === 'marshrutka' ||
                vm === 'quad' ||
                vm === 'moped' ||
                vm === 'escooter'
              ) {
                return vm as LabVehicleId;
              }
              return 'moto';
            })()}
            onApply={(nextStore) => {
              saveAppliedLabStore(nextStore);
              setRigLabStore(nextStore);
              rigLabStoreRef.current = nextStore;
              simRef.current.cockpitRig?.applyTuning(nextStore.vehicles.moto);
              simRef.current.vehicleCockpitManager?.applyAllTuning(nextStore.vehicles);
              simRef.current.playerCharacterRig?.applyTuning(nextStore.character);
            }}
            onClose={() => setRigLabOpen(false)}
          />
        </Suspense>
      )}

      {/* Pizza Delivery Profession Dispatch & Career Modal */}
      {Boolean(pizzaDispatchSession) && (
        <Suspense fallback={null}>
          <PizzaDispatchModal
            isOpen={Boolean(pizzaDispatchSession)}
            pizzaState={pizzaState}
            offers={pizzaDispatchSession?.offers || []}
            nearbyPizzeria={pizzaDispatchSession?.pizzeria || null}
            playerWorldX={hudPos.x}
            playerWorldZ={hudPos.z}
            onClose={closePizzaDispatch}
            onRefreshOffers={refreshPizzaOffers}
            onAcceptOffer={acceptPizzaOffer}
            onAbandonOrder={abandonActivePizzaOrder}
            onRenameAgency={renameDeliveryAgency}
            onClaimAgencyDividend={claimAgencyDividend}
          />
        </Suspense>
      )}

      {/* Pizza Delivery Scorecard Result Modal */}
      {Boolean(pizzaResultSummary) && (
        <Suspense fallback={null}>
          <PizzaDeliveryResultModal
            summary={pizzaResultSummary}
            agencyBrandName={pizzaState.deliveryAgency.brandName}
            onClose={() => {
              stateRefs.current.isPizzaResultOpen = false;
              setPizzaResultSummary(null);
            }}
            onNextOrder={() => {
              stateRefs.current.isPizzaResultOpen = false;
              setPizzaResultSummary(null);
              openPizzaDispatch();
            }}
            onRepeatOrder={
              lastPizzaOfferRef.current
                ? () => {
                    const offer = lastPizzaOfferRef.current;
                    stateRefs.current.isPizzaResultOpen = false;
                    setPizzaResultSummary(null);
                    if (offer) acceptPizzaOffer(offer);
                  }
                : undefined
            }
          />
        </Suspense>
      )}

      {/* Unified Professions Hub & Universal Job/Mission Center ([U]) */}
      {isProfessionsHubOpen && (
        <Suspense fallback={null}>
          <ProfessionsHubModal
            isOpen={isProfessionsHubOpen}
            initialProfessionId={hubInitialProfId}
            careerState={careerState}
            pizzaState={pizzaState}
            pizzaOffers={generatePizzaOrderOffers(
              pizzaState,
              hudPos.x,
              hudPos.z,
              weatherPreset,
              undefined,
              pizzaOfferSeedRef.current
            )}
            taxiOffers={generateTaxiOrderOffers(
              careerState,
              hudPos.x,
              hudPos.z,
              weatherPreset,
              taxiOfferSeed
            )}
            raceProgress={raceProgress}
            raceDifficulty={raceProgress.preferredDifficulty}
            playerCredits={tuningCredits}
            playerWorldX={hudPos.x}
            playerWorldZ={hudPos.z}
            weatherPreset={weatherPreset}
            isAtBusStop={Boolean(stopInteractPrompt?.found)}
            nearestStopName={stopInteractPrompt?.stopName || 'Городская остановка'}
            onClose={closeProfessionsHub}
            onSelectProfession={(profId) => {
              syncCareerAndSave(
                {
                  ...stateRefs.current.careerState,
                  activeProfessionId: profId,
                  updatedAt: Date.now(),
                },
                'profession_selected',
                false
              );
            }}
            onAcceptPizzaOffer={handleAcceptUniversalPizzaOffer}
            onStartMarshrutkaRoute={startMarshrutkaShift}
            onAcceptTaxiOffer={handleAcceptUniversalTaxiOffer}
            onOpenTaxiDispatch={() => {
              closeProfessionsHub();
              openTaxiDispatch();
            }}
            onOpenMidnightGp={() => {
              closeProfessionsHub();
              openMidnightGp();
            }}
            onChangeRaceDifficulty={handleChangeRaceDifficulty}
            onStartRaceStage={startNightMotoRace}
            onStartRandomJob={handleStartRandomProfessionJob}
            onReplayHistoryItem={handleReplayCareerHistoryItem}
            onCancelActiveMission={() => {
              if (stateRefs.current.careerState.activeTaxiOrder) {
                abandonTaxiOrder();
              } else if (stateRefs.current.careerState.activeTransitShift) {
                abandonMarshrutkaShift();
              } else if (stateRefs.current.pizzaState.activeOrder) {
                abandonActivePizzaOrder();
              } else if (stateRefs.current.careerState.activeMission) {
                abandonUniversalMission();
              }
            }}
            onUpgradeSkill={handleUpgradeProfessionSkill}
            onNavigateToStart={handleNavigateToProfessionStart}
          />
        </Suspense>
      )}

      {/* Midnight GP Live Telemetry & Countdown Overlay */}
      {screenMode === 'highway' && activeRaceUi && !zenMode && (
        <RaceHudOverlay
          raceState={activeRaceUi}
          onRestart={() => startNightMotoRace(activeRaceUi.stageId, activeRaceUi.difficulty)}
          onExit={() => abandonNightMotoRace(false)}
        />
      )}

      {/* Midnight GP Championship Briefing & Stage Selector Modal */}
      {isMidnightGpOpen && (
        <Suspense fallback={null}>
          <MidnightGPModal
            isOpen={isMidnightGpOpen}
            progress={raceProgress}
            difficulty={raceProgress.preferredDifficulty}
            playerCredits={tuningCredits}
            playerWorldX={hudPos.x}
            playerWorldZ={hudPos.z}
            hasBlockingShift={Boolean(
              careerState.activeTransitShift ||
                careerState.activeTaxiOrder ||
                pizzaState.activeOrder
            )}
            onClose={closeMidnightGp}
            onChangeDifficulty={handleChangeRaceDifficulty}
            onStartStage={startNightMotoRace}
            onNavigateToPaddock={() => {
              closeMidnightGp();
              handleNavigateToProfessionStart('racer');
            }}
            onOpenGarageTuning={() => {
              closeMidnightGp();
              openGarage();
            }}
          />
        </Suspense>
      )}

      {/* Midnight GP Post-Race Podium & Prize Result Modal */}
      {Boolean(raceResultSummary) && (
        <Suspense fallback={null}>
          <RaceResultModal
            result={raceResultSummary}
            onNextStage={() => {
              if (!raceResultSummary) return;
              const nextNum = Math.min(5, raceResultSummary.stageNumber + 1);
              const nextIds: RaceStageId[] = [
                'stage_1_midtown_snake',
                'stage_2_arasaka_chicanes',
                'stage_3_harbor_hairpins',
                'stage_4_canal_bridge',
                'stage_5_grand_finale',
              ];
              const nextId = nextIds[nextNum - 1] ?? 'stage_5_grand_finale';
              const runDiff = raceResultSummary.difficulty;
              stateRefs.current.isRaceResultOpen = false;
              setRaceResultSummary(null);
              startNightMotoRace(nextId, runDiff);
            }}
            onReplay={() => {
              if (!raceResultSummary) return;
              const sid = raceResultSummary.stageId;
              const runDiff = raceResultSummary.difficulty;
              stateRefs.current.isRaceResultOpen = false;
              setRaceResultSummary(null);
              startNightMotoRace(sid, runDiff);
            }}
            onReturnToCity={() => {
              stateRefs.current.isRaceResultOpen = false;
              setRaceResultSummary(null);
            }}
          />
        </Suspense>
      )}

      {/* Public Transit Route Selection Modal (Stop [E]) */}
      {Boolean(transitRouteModalAnchor) && (
        <Suspense fallback={null}>
          <TransitRouteModal
            isOpen={Boolean(transitRouteModalAnchor)}
            stopAnchor={transitRouteModalAnchor}
            careerState={careerState}
            onSelectRoute={startMarshrutkaShift}
            onClose={closeTransitRoutePicker}
          />
        </Suspense>
      )}

      {/* Public Transit Shift Result Modal */}
      {Boolean(transitResultSummary) && (
        <Suspense fallback={null}>
          <TransitResultModal
            summary={transitResultSummary}
            driverReputation={careerState.reputation.byProfession.marshrutka_driver ?? 0}
            onRepeatRoute={(routeId) => {
              stateRefs.current.isTransitResultOpen = false;
              setTransitResultSummary(null);
              startMarshrutkaShift(routeId);
            }}
            onReturnToBike={() => {
              stateRefs.current.isTransitResultOpen = false;
              setTransitResultSummary(null);
            }}
          />
        </Suspense>
      )}

      {/* Taxi Dispatch Modal (Stand [E] / Professions Hub) */}
      {Boolean(taxiDispatchAnchor) && (
        <Suspense fallback={null}>
          <TaxiDispatchModal
            isOpen={Boolean(taxiDispatchAnchor)}
            standName={taxiDispatchAnchor?.venueName || 'Стоянка такси'}
            careerState={careerState}
            taxiOffers={generateTaxiOrderOffers(
              careerState,
              hudPos.x,
              hudPos.z,
              weatherPreset,
              taxiOfferSeed
            )}
            hasActiveJob={
              Boolean(careerState.activeTaxiOrder) ||
              Boolean(careerState.activeTransitShift) ||
              Boolean(pizzaState.activeOrder)
            }
            onRefreshOffers={() => setTaxiOfferSeed((s) => s + 1)}
            onAcceptOffer={startTaxiOrder}
            onClose={closeTaxiDispatch}
          />
        </Suspense>
      )}

      {/* Taxi Order Result Scorecard Modal */}
      {Boolean(taxiResultSummary) && (
        <Suspense fallback={null}>
          <TaxiResultModal
            summary={taxiResultSummary}
            driverReputation={careerState.reputation.byProfession.taxi_driver ?? 0}
            onRepeatTier={repeatTaxiTier}
            onOpenDispatch={() => {
              stateRefs.current.isTaxiResultOpen = false;
              setTaxiResultSummary(null);
              openTaxiDispatch();
            }}
            onClose={() => {
              stateRefs.current.isTaxiResultOpen = false;
              setTaxiResultSummary(null);
            }}
          />
        </Suspense>
      )}

      {/* Universal Config-Driven Profession Result Modal */}
      <UniversalMissionResultModal
        summary={universalMissionResult}
        onRepeat={(job) => {
          stateRefs.current.isUniversalResultOpen = false;
          setUniversalMissionResult(null);
          handleStartRandomProfessionJob(job);
        }}
        onClose={() => {
          stateRefs.current.isUniversalResultOpen = false;
          setUniversalMissionResult(null);
        }}
      />

      {/* Full-City Interactive Map Modal */}
      {isCityMapOpen && (
        <Suspense fallback={null}>
          <CityMapModal
            isOpen={isCityMapOpen}
            onClose={closeCityMap}
            gpsRef={gpsLiveRef}
            homeAnchor={{
              worldX: PLAYER_HOME_ANCHOR.porchWorldX,
              worldZ: PLAYER_HOME_ANCHOR.porchWorldZ,
              addressLabel: PLAYER_HOME_ANCHOR.addressLabel,
              porchNumber: PLAYER_HOME_ANCHOR.porchNumber,
            }}
            parkedVehicle={
              simRef.current.parkedVehicle
                ? {
                    kind: simRef.current.parkedVehicle.kind,
                    worldX: simRef.current.parkedVehicle.worldX,
                    worldZ: simRef.current.parkedVehicle.worldZ,
                  }
                : null
            }
            onSetWaypoint={(wx, wz, explicitLabel) => {
              const isHomeWp =
                Math.hypot(
                  wx - PLAYER_HOME_ANCHOR.approachWorldX,
                  wz - PLAYER_HOME_ANCHOR.approachWorldZ
                ) < 16 ||
                Math.hypot(
                  wx - PLAYER_HOME_ANCHOR.porchWorldX,
                  wz - PLAYER_HOME_ANCHOR.porchWorldZ
                ) < 16;
              const isDachaWp =
                Math.hypot(
                  wx - COUNTRY_DACHA_ANCHOR.apronWorldX,
                  wz - COUNTRY_DACHA_ANCHOR.apronWorldZ
                ) < 28 ||
                Math.hypot(
                  wx - COUNTRY_DACHA_ANCHOR.worldX,
                  wz - COUNTRY_DACHA_ANCHOR.worldZ
                ) < 28;
              const isGaragesWp =
                Math.hypot(
                  wx - PLAYER_GARAGES_ANCHOR.apronWorldX,
                  wz - PLAYER_GARAGES_ANCHOR.apronWorldZ
                ) < 24 ||
                Math.hypot(
                  wx - PLAYER_GARAGES_ANCHOR.worldX,
                  wz - PLAYER_GARAGES_ANCHOR.worldZ
                ) < 24;
              const isAutoMarketWp =
                Math.hypot(
                  wx - AUTO_MARKET_ANCHOR.apronWorldX,
                  wz - AUTO_MARKET_ANCHOR.apronWorldZ
                ) < 28 ||
                Math.hypot(
                  wx - AUTO_MARKET_ANCHOR.worldX,
                  wz - AUTO_MARKET_ANCHOR.worldZ
                ) < 28;
              const district = isHomeWp ? PLAYER_HOME_ANCHOR.addressLabel : getDistrictName(wx, wz);
              const resolvedLabel = explicitLabel?.trim()
                ? explicitLabel.trim()
                : isHomeWp
                  ? `Мой дом · д. ${PLAYER_HOME_ANCHOR.buildingNumber}, Кв. ${PLAYER_HOME_ANCHOR.apartmentNumber}`
                  : isDachaWp
                    ? 'Загородная дача и гаражи'
                    : isGaragesWp
                      ? 'Мои гаражи у дома'
                      : isAutoMarketWp
                        ? 'Авторынок «Ночной Базар»'
                        : `Метка: ${district}`;
              const nextWp = {
                worldX: wx,
                worldZ: wz,
                label: resolvedLabel,
              };
              stateRefs.current.customGpsTarget = nextWp;
              setCustomGpsTarget(nextWp);
              syncGpsLiveToTarget(nextWp);
              simRef.current.audio?.playUiClick();
              showPopup(
                isDachaWp
                  ? 'МАРШРУТ НА ДАЧУ ПОСТРОЕН'
                  : isHomeWp
                    ? 'МАРШРУТ ДОМОЙ ПОСТРОЕН'
                    : 'МАРШРУТ НА ОБЪЕКТ ПОСТРОЕН',
                'cyan',
                resolvedLabel
              );
            }}
            onClearWaypoint={clearCustomGpsTarget}
          />
        </Suspense>
      )}

      {/* Interactive Residential Building Intercom Keypad + RFID Key Modal */}
      {isIntercomOpen && (
        <Suspense fallback={null}>
          <IntercomModal
            addressLabel={PLAYER_HOME_ANCHOR.addressLabel}
            targetApartment={PLAYER_HOME_ANCHOR.apartmentNumber}
            onPlayKeyTone={(digitIdx) => simRef.current.audio?.playIntercomKey(digitIdx)}
            onPlayRfidTone={(success) => simRef.current.audio?.playIntercomRfidBeep(success)}
            onUnlocked={enterPlayerHomeBuilding}
            onClose={closeIntercomModal}
          />
        </Suspense>
      )}

      {/* Penthouse №42 Dressing Room Wardrobe Modal (GTA SA Style) */}
      {isWardrobeOpen && (
        <Suspense fallback={null}>
          <WardrobeModal
            appearance={playerAppearance}
            onChangeHat={handleSelectHat}
            onChangeGlasses={handleSelectGlasses}
            onChangeShirt={handleSelectShirt}
            onChangePants={handleSelectPants}
            onChangeBelt={handleSelectBelt}
            onChangeBag={handleSelectBag}
            onChangeShoes={handleSelectShoes}
            onChangeWatch={handleSelectWatch}
            onChangeChain={handleSelectChain}
            onApplyPerfume={handleApplyPerfume}
            onClose={closeWardrobeModal}
          />
        </Suspense>
      )}

      {/* Penthouse №42 Entrance Smart Home Touch Panel Modal */}
      {isSmartHomeOpen && (
        <Suspense fallback={null}>
          <SmartHomeModal
            state={smartHomeState}
            interiorKind={interiorKind}
            onToggle={handleSmartHomeToggle}
            onClose={closeSmartHomeModal}
          />
        </Suspense>
      )}

      {/* Living Automotive NPCs Dialogue, Service Crew & Haggle Modal */}
      {Boolean(autoNpcDialogue) && (
        <Suspense fallback={null}>
          <AutoNpcDialogueModal
            isOpen={Boolean(autoNpcDialogue)}
            npcSpec={autoNpcDialogue?.npcSpec ?? null}
            npcActivity={autoNpcDialogue?.npcActivity ?? ''}
            credits={tuningCredits}
            autoBusiness={autoBusiness}
            unlockedBikes={BIKE_ORDER.filter((id) => bestDistance >= BIKE_SPECS[id].unlockDistance)}
            selectedBikeId={bikeId}
            initialLotId={autoNpcDialogue?.lotId}
            initialCarId={autoNpcDialogue?.carId}
            onClose={closeAutoNpcDialogue}
            onHireCrewJob={handleHireCrewJob}
            onStartCarConsignment={handleStartCarConsignment}
            onStartMotoConsignment={handleStartMotoConsignment}
            onBuyMarketLot={handleBuyMarketLot}
            onSellCarDirectToBuyer={handleSellCarDirectToBuyer}
            onRefreshMarketLots={handleRefreshMarketLots}
            onOpenGarageFleet={() => {
              closeAutoNpcDialogue();
              openGarageFleetModal('city_garage');
            }}
          />
        </Suspense>
      )}

      {/* Physical Garages (Home & Dacha), Fleet, Tuning, Mobility & Auto Market Modal */}
      {Boolean(garageFleetModal) && (
        <Suspense fallback={null}>
          <GarageFleetModal
            isOpen={Boolean(garageFleetModal)}
            initialTab={garageFleetModal?.initialTab ?? 'city_garage'}
            initialCarId={garageFleetModal?.initialCarId}
            credits={tuningCredits}
            autoBusiness={autoBusiness}
            unlockedBikes={BIKE_ORDER.filter((id) => bestDistance >= BIKE_SPECS[id].unlockDistance)}
            selectedBikeId={bikeId}
            activeOwnedCarId={activeOwnedCarId}
            activeVehicleMode={playerVehicleMode}
            onClose={closeGarageFleetModal}
            onSelectDriveCar={(carId) => mountOwnedCar(carId)}
            onSelectRideBike={(bId) => mountMotoBikeFromGarage(bId)}
            onSelectRideMobility={(mId) => mountPersonalMobility(mId)}
            onBuyMobility={handleBuyMobilityUnit}
            onTransferCarGarage={handleTransferCarGarage}
            onInstantRepairCar={handleInstantRepairCar}
            onInstantWashCar={handleInstantWashCar}
            onUpgradeCarPart={handleUpgradeCarPart}
            onPaintCar={handlePaintCar}
            onListCarOnline={handleListCarOnline}
            onStartConsignment={(carId, venueKind, strategy) =>
              handleStartCarConsignment(carId, venueKind, strategy)
            }
            onCancelConsignment={handleCancelConsignment}
            onQuickBuyMarketLot={(lotId, targetGarage) => {
              const lot = stateRefs.current.autoBusiness.marketLots.find((x) => x.lotId === lotId);
              if (lot) {
                handleBuyMarketLot(lotId, lot.askingPriceUsd, targetGarage);
              }
            }}
            onOpenTalkWithNpc={(npcId, lotId, carId) => {
              closeGarageFleetModal();
              openAutoNpcById(npcId, lotId, carId);
            }}
          />
        </Suspense>
      )}

      {/* Home PC Auto Portal Browser (АвтоНочь.com) */}
      {isPcBrowserOpen && (
        <Suspense fallback={null}>
          <PcAutoBrowserModal
            isOpen={isPcBrowserOpen}
            credits={tuningCredits}
            autoBusiness={autoBusiness}
            unlockedBikes={BIKE_ORDER.filter((id) => bestDistance >= BIKE_SPECS[id].unlockDistance)}
            selectedBikeId={bikeId}
            onClose={closePcBrowserModal}
            onBuyMarketLot={handleBuyMarketLot}
            onBuyShowroomCarOnline={handleBuyShowroomCarOnline}
            onRefreshMarketLots={handleRefreshMarketLots}
            onBuyMobility={handleBuyMobilityUnit}
            onSelectMobilityReady={(mId) => mountPersonalMobility(mId)}
            onSelectBikeReady={(bId) => mountMotoBikeFromGarage(bId)}
            onTransferCarGarage={handleTransferCarGarage}
            onHireCrewOnline={(carId, jobType, npcId, npcName, costUsd, durationSec) =>
              handleHireCrewJob(carId, jobType, npcId, npcName, costUsd, durationSec)
            }
            onListCarOnline={handleListCarOnline}
            onStartConsignmentOnline={(carId, venueKind, strategy) =>
              handleStartCarConsignment(carId, venueKind, strategy)
            }
            onCancelConsignment={handleCancelConsignment}
          />
        </Suspense>
      )}
    </div>
  );
}
