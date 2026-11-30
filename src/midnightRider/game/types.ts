import * as THREE from 'three';
import type { Car3DInstance } from './neonDrift/car3d';

export type GameScreenMode = 'garage' | 'highway';

export type DashboardStyle = 'moto_neon' | 'midnight_shield';

// 4 switchable riding speed modes: 1 = Easy (50), 2 = Medium (100), 3 = Fast (175), 4 = Nitro (Max Boost)
export type RideSpeedMode = 1 | 2 | 3 | 4;

export type WeatherPreset = 'clear' | 'wet' | 'rain' | 'sunset';

export type TransmissionMode = 'auto' | 'manual';

export interface MirrorVehicleBlip {
  relLat: number; // negative = left behind, positive = right behind (meters)
  relDistBack: number; // positive distance behind bike (meters)
  bodyHex: string;
  isEmergency: boolean;
  isHeavy: boolean;
}

export enum CameraMode {
  Cockpit = 'cockpit',
  Visor = 'visor',
  Chase = 'chase',
}

export enum BikeId {
  Kusanagi = 'kusanagi',
  Nazare = 'nazare',
  Scrambler = 'scrambler',
  Shinobi = 'shinobi',
  Caliburn = 'caliburn',
}

export interface BikePaintConfig {
  bodyHex: string;
  neonHex: string;
}

export const BODY_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Алый Кусанаги', hex: '#e11d48' },
  { name: 'Чёрный обсидиан', hex: '#0b0f19' },
  { name: 'Жемчужно-белый', hex: '#f8fafc' },
  { name: 'Кобальт Шибуя', hex: '#0284c7' },
  { name: 'Королевское золото', hex: '#eab308' },
  { name: 'Изумруд Милитех', hex: '#059669' },
  { name: 'Титановый серебристый', hex: '#64748b' },
  { name: 'Оранжевая папайя', hex: '#f97316' },
];

export const NEON_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Электрический циан', hex: '#00ffff' },
  { name: 'Неоновая фуксия', hex: '#ff00e5' },
  { name: 'Солнечный янтарь', hex: '#ffb800' },
  { name: 'Алый лазер', hex: '#ff1e56' },
  { name: 'Био-изумруд', hex: '#00ff88' },
  { name: 'Ледяной белый', hex: '#f8fafc' },
];

export interface BikeSpec {
  id: BikeId;
  name: string;
  maker: string;
  tagline: string;
  unlockDistance: number;
  maxBaseSpeed: number;
  maxBoostSpeed: number;
  accelRate: number;
  steerResponse: number;
  dodgeImpulse: number;
  armorFactor: number;
  nitroRegenRate: number;
  defaultBodyHex: string;
  defaultNeonHex: string;
  speedRating: number;
  accelRating: number;
  handlingRating: number;
  armorRating: number;
}

export const BIKE_SPECS: Record<BikeId, BikeSpec> = {
  [BikeId.Kusanagi]: {
    id: BikeId.Kusanagi,
    name: 'Kusanagi CT-3X',
    maker: 'YAIBA',
    tagline: 'Эталонный ночной спортбайк с идеальной плавностью крена и честной динамикой',
    unlockDistance: 0,
    maxBaseSpeed: 228,
    maxBoostSpeed: 282,
    accelRate: 68,
    steerResponse: 1.0,
    dodgeImpulse: 5.2,
    armorFactor: 1.0,
    nitroRegenRate: 5.8,
    defaultBodyHex: '#e11d48',
    defaultNeonHex: '#00ffff',
    speedRating: 7.8,
    accelRating: 7.6,
    handlingRating: 8.4,
    armorRating: 7.5,
  },
  [BikeId.Nazare]: {
    id: BikeId.Nazare,
    name: 'Nazaré Kobold',
    maker: 'ARCH',
    tagline: 'Усиленная рама (+30% защиты корпуса) и сочный подхват с городских низов',
    unlockDistance: 0,
    maxBaseSpeed: 222,
    maxBoostSpeed: 275,
    accelRate: 74,
    steerResponse: 0.96,
    dodgeImpulse: 4.9,
    armorFactor: 0.7,
    nitroRegenRate: 5.4,
    defaultBodyHex: '#0b0f19',
    defaultNeonHex: '#ff00e5',
    speedRating: 7.4,
    accelRating: 8.7,
    handlingRating: 7.8,
    armorRating: 9.4,
  },
  [BikeId.Scrambler]: {
    id: BikeId.Scrambler,
    name: 'Vortex GT-R',
    maker: 'QUADRA',
    tagline: 'Тяжёлый перехватчик проспектов с повышенной бронёй и быстрой регенерацией N2O',
    unlockDistance: 2000,
    maxBaseSpeed: 234,
    maxBoostSpeed: 286,
    accelRate: 72,
    steerResponse: 1.05,
    dodgeImpulse: 5.6,
    armorFactor: 0.68,
    nitroRegenRate: 6.5,
    defaultBodyHex: '#059669',
    defaultNeonHex: '#00ffff',
    speedRating: 8.4,
    accelRating: 8.4,
    handlingRating: 8.6,
    armorRating: 9.2,
  },
  [BikeId.Shinobi]: {
    id: BikeId.Shinobi,
    name: 'Shinobi Type-R',
    maker: 'ARASAKA',
    tagline: 'Острый трековый спортбайк 290 км/ч для плавного слалома по ночным проспектам',
    unlockDistance: 4500,
    maxBaseSpeed: 240,
    maxBoostSpeed: 291,
    accelRate: 78,
    steerResponse: 1.12,
    dodgeImpulse: 6.2,
    armorFactor: 0.88,
    nitroRegenRate: 7.2,
    defaultBodyHex: '#f8fafc',
    defaultNeonHex: '#ff00e5',
    speedRating: 9.3,
    accelRating: 9.0,
    handlingRating: 9.6,
    armorRating: 7.8,
  },
  [BikeId.Caliburn]: {
    id: BikeId.Caliburn,
    name: 'Caliburn-M Hyper',
    maker: 'RAYFIELD',
    tagline: 'Флагманский гипербайк 295 км/ч с максимальной тягой N2O и бархатным откликом',
    unlockDistance: 7500,
    maxBaseSpeed: 245,
    maxBoostSpeed: 295,
    accelRate: 82,
    steerResponse: 1.16,
    dodgeImpulse: 6.6,
    armorFactor: 0.75,
    nitroRegenRate: 8.2,
    defaultBodyHex: '#0284c7',
    defaultNeonHex: '#00ffff',
    speedRating: 10.0,
    accelRating: 9.8,
    handlingRating: 9.8,
    armorRating: 8.8,
  },
};

export const BIKE_ORDER: BikeId[] = [
  BikeId.Kusanagi,
  BikeId.Nazare,
  BikeId.Scrambler,
  BikeId.Shinobi,
  BikeId.Caliburn,
];

export const ROAD_WIDTH = 28;
export const ROAD_LENGTH = 560;
// Lanes 0 & 1 (-9.2, -5.5) = Negative travel direction; Lanes 2..5 (-1.8, 1.8, 5.5, 9.2) = Positive/Negative symmetric urban lanes
export const LANES = [-9.2, -5.5, -1.8, 1.8, 5.5, 9.2];

export type TrafficKind =
  | 'lada_cyber'
  | 'ae86_neo'
  | 'm3_gtr'
  | 'cyber_2099'
  | 'dodge_charger'
  | 'cyber_moto'
  | 'senna'
  | 'g_wagon'
  | 'lambo_urus'
  | 'mclaren_p1'
  | 'bentley_gt'
  | 'gtr_r35'
  | 'audi_r8_carbon'
  | 'koenigsegg_jesko'
  | 'porsche'
  | 'police_car'
  | 'pagani_huayra'
  | 'ferrari'
  | 'ferrari_458_glb'
  | 'lambo'
  | 'aston_valkyrie'
  | 'chiron'
  | 'taxi'
  | 'taxi_econ'
  | 'taxi_biz'
  | 'gazelle_marshrutka'
  | 'wedding_limo'
  | 'mayor_limo'
  | 'mayor_escort'
  | 'atv_quad'
  | 'ambulance'
  | 'fire_truck'
  | 'city_bus'
  | 'trolleybus'
  | 'school_bus'
  | 'bmw_m4_comp'
  | 'merc_amg_gt'
  | 'audi_rs6_avant'
  | 'porsche_taycan'
  | 'lambo_huracan'
  | 'aston_db12'
  | 'mclaren_720s'
  | 'range_rover_sv'
  | 'porsche_cayenne'
  | 'cadillac_escalade'
  | 'bmw_x6m'
  | 'toyota_supra'
  | 'lexus_lc500'
  | 'honda_civic_tr'
  | 'kia_stinger_gt';

export interface LeaderboardEntry {
  rank: number;
  name: string;
  bike: string;
  score: number;
  distance: number;
  topSpeed: number;
  isCurrent?: boolean;
}

export type RoadAxis = 'ns' | 'ew';

export interface TrafficVehicle {
  group: THREE.Group;
  car3d: Car3DInstance;
  kind: TrafficKind;
  axis: RoadAxis; // 'ns' = moves along Z on avenue `gridLine`, 'ew' = moves along X on street `gridLine`
  gridLine: number; // integer ix (for 'ns') or iz (for 'ew')
  travelSign: -1 | 1; // -1 = heading toward -Z (North) or -X (West); +1 = heading toward +Z (South) or +X (East)
  laneOffset: number; // signed lateral offset to the right of its travel direction (1.8, 5.5, 9.2)
  targetLaneOffset: number;
  alongCoord: number; // worldZ (for 'ns') or worldX (for 'ew')
  worldX: number;
  worldZ: number;
  headingYaw: number;
  isOncoming: boolean;
  isEmergency: boolean;
  isHeavyTransit: boolean;
  speed: number;
  baseSpeed: number;
  laneIndex: number;
  targetLaneIndex: number;
  x: number;
  z: number;
  passed: boolean;
  nearMissCooldown: number;
  halfWidth: number;
  halfLength: number;
  roofHeight: number;
  baseScale: number;
  laneChangeCooldown: number;
  signalTimer: number;
  signalDir: -1 | 0 | 1;
  leftBlinkers: THREE.Mesh[];
  rightBlinkers: THREE.Mesh[];
  isBraking: boolean;
  turnPhase: 'none' | 'approaching' | 'turning';
  turnDir: -1 | 0 | 1;
  turnInterIx: number;
  turnInterIz: number;
  turnProgress: number;
  turnArcLength: number;
  turnStartX: number;
  turnStartZ: number;
  turnCtrlX: number;
  turnCtrlZ: number;
  turnEndX: number;
  turnEndZ: number;
  turnTargetAxis: RoadAxis;
  turnTargetGridLine: number;
  turnTargetTravelSign: -1 | 1;
  turnTargetAlong: number;
  lastTurnedInterKey: string;
  servicePhase: 'none' | 'pulling_in' | 'docked' | 'merging_out';
  serviceTimer: number;
  serviceProgress: number;
  serviceStartX: number;
  serviceStartZ: number;
  serviceDockX: number;
  serviceDockZ: number;
  serviceDockYaw: number;
  serviceExitX: number;
  serviceExitZ: number;
  serviceExitAlong: number;
  activeServiceZoneKey: string;
  lastServiceZoneKey: string;
  knockbackVelX: number;
  knockbackVelZ: number;
  bodyHex: string;
  passByCooldown: number;
  convoyId: number;
  convoyRole: 'none' | 'lead' | 'vip' | 'tail';
  convoyOffsetMeters: number;
  vehicleUid: number;
  transitRouteId?: string;
  transitRouteNumber?: string;
  routeLegIndex?: number;
  routeDir?: 1 | -1;
  isPlayerRouteSister?: boolean;
  isGaiInspection?: boolean;
  isTerminalTurnaround?: boolean;
}

export interface BonusOrb {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  worldX: number;
  worldZ: number;
  x: number;
  z: number;
  collected: boolean;
}

export interface PopupEvent {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'cyan' | 'magenta' | 'amber' | 'danger';
}

/* ============================================================================
   СТО, ШИНОМОНТАЖ И ПРОКАЧКА (PERSISTENT TIRES & UPGRADE SYSTEM)
   ============================================================================ */

export type TireCompoundId = 'street_sport' | 'track_slick' | 'rain_pro' | 'urban_enduro';

export interface TireCompoundSpec {
  id: TireCompoundId;
  name: string;
  brand: string;
  subtitle: string;
  cost: number;
  dryGripMult: number;
  wetGripMult: number;
  brakeMult: number;
  curbSmoothMult: number;
  topSpeedBonusKmh: number;
  accentHex: string;
}

export const TIRE_COMPOUND_ORDER: TireCompoundId[] = [
  'street_sport',
  'track_slick',
  'rain_pro',
  'urban_enduro',
];

export const TIRE_COMPOUNDS: Record<TireCompoundId, TireCompoundSpec> = {
  street_sport: {
    id: 'street_sport',
    name: 'Городской спорт',
    brand: 'PILOT STREET GT',
    subtitle: 'Сбалансированный заводской протектор для сухого и влажного асфальта',
    cost: 0,
    dryGripMult: 1.0,
    wetGripMult: 1.0,
    brakeMult: 1.0,
    curbSmoothMult: 1.0,
    topSpeedBonusKmh: 0,
    accentHex: '#38bdf8',
  },
  track_slick: {
    id: 'track_slick',
    name: 'Гоночный полуслик',
    brand: 'APEX R-SPEC SLICK',
    subtitle: 'Максимальный зацеп на сухом асфальте, острый отклик руля и +6 км/ч к скорости',
    cost: 420,
    dryGripMult: 1.18,
    wetGripMult: 0.96,
    brakeMult: 1.14,
    curbSmoothMult: 0.96,
    topSpeedBonusKmh: 6,
    accentHex: '#f43f5e',
  },
  rain_pro: {
    id: 'rain_pro',
    name: 'Дождевой микст',
    brand: 'AQUAGRIP WET PRO',
    subtitle: 'Глубокий водоотвод: +30% сцепления и короткий тормозной путь в дождь',
    cost: 480,
    dryGripMult: 1.06,
    wetGripMult: 1.3,
    brakeMult: 1.24,
    curbSmoothMult: 1.08,
    topSpeedBonusKmh: 2,
    accentHex: '#06b6d4',
  },
  urban_enduro: {
    id: 'urban_enduro',
    name: 'Усиленный профиль',
    brand: 'URBAN ENDURO XL',
    subtitle: 'Усиленный корд боковины: на 45% мягче гасит удары о бордюры и плитку тротуара',
    cost: 450,
    dryGripMult: 1.1,
    wetGripMult: 1.16,
    brakeMult: 1.15,
    curbSmoothMult: 1.45,
    topSpeedBonusKmh: 3,
    accentHex: '#10b981',
  },
};

export type UpgradeNodeId = 'engine' | 'transmission' | 'brakes' | 'armor';

export interface BikeUpgradeLevels {
  engine: number;
  transmission: number;
  brakes: number;
  armor: number;
}

export const MAX_UPGRADE_LEVEL = 5;

export interface UpgradeNodeSpec {
  id: UpgradeNodeId;
  title: string;
  subtitle: string;
  effectPerLevelLabel: string;
  costs: [number, number, number, number, number];
}

export const UPGRADE_NODE_ORDER: UpgradeNodeId[] = [
  'engine',
  'transmission',
  'brakes',
  'armor',
];

export const UPGRADE_NODE_SPECS: Record<UpgradeNodeId, UpgradeNodeSpec> = {
  engine: {
    id: 'engine',
    title: 'Форсировка двигателя',
    subtitle: 'Кованая поршневая группа, впуск и прямоточный титановый выхлоп',
    effectPerLevelLabel: '+5 км/ч к макс. скорости за уровень',
    costs: [220, 420, 680, 1050, 1500],
  },
  transmission: {
    id: 'transmission',
    title: 'Трансмиссия и впрыск N2O',
    subtitle: 'Сближенные ряды КПП, квикшифтер и усиленный клапан закиси азота',
    effectPerLevelLabel: '+8% к разгону и +10% к заряду N2O',
    costs: [200, 380, 620, 960, 1400],
  },
  brakes: {
    id: 'brakes',
    title: 'Тормоза и подвеска',
    subtitle: 'Карбон-керамические диски Brembo и регулируемая прогрессивная вилка',
    effectPerLevelLabel: '+9% к торможению и +6% к рулению',
    costs: [180, 350, 580, 900, 1320],
  },
  armor: {
    id: 'armor',
    title: 'Усиление рамы и клетки',
    subtitle: 'Хром-молибденовый подрамник и защитные слайдеры корпуса',
    effectPerLevelLabel: '-8% урона при столкновениях',
    costs: [200, 380, 620, 950, 1380],
  },
};

export interface EffectiveBikePerformance {
  maxBaseSpeed: number;
  maxBoostSpeed: number;
  accelRate: number;
  steerResponse: number;
  brakeDecelDry: number;
  brakeDecelWet: number;
  armorFactor: number;
  nitroRegenRate: number;
  curbSmoothMult: number;
  lateralDampDry: number;
  lateralDampWet: number;
}

export function computeEffectiveBikePerformance(
  base: BikeSpec,
  upgrades: BikeUpgradeLevels,
  tireId: TireCompoundId
): EffectiveBikePerformance {
  const tire = TIRE_COMPOUNDS[tireId] || TIRE_COMPOUNDS.street_sport;
  const engLvl = Math.max(0, Math.min(MAX_UPGRADE_LEVEL, upgrades.engine || 0));
  const transLvl = Math.max(0, Math.min(MAX_UPGRADE_LEVEL, upgrades.transmission || 0));
  const brkLvl = Math.max(0, Math.min(MAX_UPGRADE_LEVEL, upgrades.brakes || 0));
  const armLvl = Math.max(0, Math.min(MAX_UPGRADE_LEVEL, upgrades.armor || 0));

  const speedBonus = engLvl * 5 + tire.topSpeedBonusKmh;
  const accelMult = 1 + transLvl * 0.08;
  const nitroMult = 1 + transLvl * 0.1;
  const steerMult = (1 + brkLvl * 0.06) * tire.dryGripMult;
  const brakeLvlMult = (1 + brkLvl * 0.09) * tire.brakeMult;
  const armorReduction = Math.max(0.45, 1 - armLvl * 0.08);

  return {
    maxBaseSpeed: Math.round(base.maxBaseSpeed + speedBonus),
    maxBoostSpeed: Math.round(base.maxBoostSpeed + speedBonus),
    accelRate: Number((base.accelRate * accelMult).toFixed(1)),
    steerResponse: Number((base.steerResponse * steerMult).toFixed(3)),
    brakeDecelDry: Math.round(175 * brakeLvlMult),
    brakeDecelWet: Math.round(144 * brakeLvlMult * tire.wetGripMult),
    armorFactor: Number((base.armorFactor * armorReduction).toFixed(3)),
    nitroRegenRate: Number((base.nitroRegenRate * nitroMult).toFixed(2)),
    curbSmoothMult: tire.curbSmoothMult,
    lateralDampDry: 7.2 * tire.dryGripMult,
    lateralDampWet: 5.6 * tire.wetGripMult,
  };
}

