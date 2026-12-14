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
    lateralDampDry: 15.5 * tire.dryGripMult,
    lateralDampWet: 13.0 * tire.wetGripMult,
  };
}

/* ============================================================================
   ГАРДЕРОБ, ОДЕЖДА, ЧАСЫ И ДУХИ (PERSISTENT 3D CHARACTER APPEARANCE)
   ============================================================================ */

export type PlayerShirtId =
  | 'moto'
  | 'white'
  | 'black'
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'hoodie_black'
  | 'hoodie_gray'
  | 'hoodie_red'
  | 'polo_white'
  | 'polo_navy'
  | 'polo_black'
  | 'jacket_bomber'
  | 'jacket_leather'
  | 'suit_black'
  | 'suit_navy'
  | 'suit_charcoal';

export type PlayerPantsId =
  | 'moto'
  | 'sport_black'
  | 'sport_gray'
  | 'sport_white'
  | 'sport_navy'
  | 'shorts_black'
  | 'shorts_gray'
  | 'shorts_beige'
  | 'shorts_navy'
  | 'trousers_black'
  | 'trousers_navy'
  | 'trousers_charcoal';

export type PlayerHatId =
  | 'moto_helmet'
  | 'cap_black'
  | 'cap_white'
  | 'cap_red'
  | 'cap_blue'
  | 'cap_green'
  | 'cap_yellow'
  | 'none';

export type PlayerWatchId =
  | 'none'
  | 'silver'
  | 'gold'
  | 'neon_black'
  | 'smart_black'
  | 'smart_white'
  | 'smart_pink'
  | 'smart_blue'
  | 'smart_green'
  | 'smart_gold';

export type PlayerPerfumeId = 'none' | 'aqua' | 'noir_oud' | 'citrus' | 'vanilla';

export type PlayerGlassesId = 'none' | 'aviator_gold' | 'aviator_black';

export type PlayerBeltId =
  | 'none'
  | 'leather_black'
  | 'leather_brown'
  | 'white_chrome'
  | 'tactical';

export type PlayerBagId =
  | 'none'
  | 'sling_black'
  | 'sling_beige'
  | 'barsetka_black'
  | 'messenger_olive'
  | 'mini_pack_navy';

export type PlayerShoeStyleKind = 'auto' | 'moto' | 'runner' | 'hightop' | 'ked' | 'chelsea';

export type PlayerShoesId =
  | 'auto'
  | 'moto_gp'
  | 'run_white_cyan'
  | 'run_black_volt'
  | 'hightop_red'
  | 'hightop_black_gold'
  | 'ked_white'
  | 'ked_navy'
  | 'chelsea_black'
  | 'chelsea_brown';

export type PlayerChainId =
  | 'none'
  | 'thin_silver'
  | 'thin_gold'
  | 'cuban_silver'
  | 'cuban_gold'
  | 'dogtag_silver';

export interface PlayerAppearanceConfig {
  hatId: PlayerHatId;
  shirtId: PlayerShirtId;
  pantsId: PlayerPantsId;
  watchId: PlayerWatchId;
  perfumeId: PlayerPerfumeId;
  glassesId: PlayerGlassesId;
  beltId: PlayerBeltId;
  bagId: PlayerBagId;
  shoesId: PlayerShoesId;
  chainId: PlayerChainId;
}

export interface WardrobeOptionSpec<T extends string> {
  id: T;
  name: string;
  subtitle: string;
  swatchHex: string;
  accentHex?: string;
  brand?: string;
  kind?: string;
}

export const PLAYER_HATS: ReadonlyArray<WardrobeOptionSpec<PlayerHatId>> = [
  {
    id: 'cap_black',
    name: 'Чёрная кепка',
    subtitle: 'Бейсболка · Jet Black',
    swatchHex: '#111827',
    accentHex: '#38bdf8',
  },
  {
    id: 'cap_white',
    name: 'Белая кепка',
    subtitle: 'Бейсболка · Snow White',
    swatchHex: '#f8fafc',
    accentHex: '#94a3b8',
  },
  {
    id: 'cap_red',
    name: 'Красная кепка',
    subtitle: 'Бейсболка · Racing Red',
    swatchHex: '#dc2626',
    accentHex: '#fca5a5',
  },
  {
    id: 'cap_blue',
    name: 'Синяя кепка',
    subtitle: 'Бейсболка · Miami Blue',
    swatchHex: '#2563eb',
    accentHex: '#93c5fd',
  },
  {
    id: 'cap_green',
    name: 'Зелёная кепка',
    subtitle: 'Бейсболка · Emerald',
    swatchHex: '#16a34a',
    accentHex: '#86efac',
  },
  {
    id: 'cap_yellow',
    name: 'Жёлтая кепка',
    subtitle: 'Бейсболка · Solar Yellow',
    swatchHex: '#eab308',
    accentHex: '#fef08a',
  },
  {
    id: 'none',
    name: 'Без головного убора',
    subtitle: 'Свободная причёска',
    swatchHex: '#334155',
    accentHex: '#cbd5e1',
  },
  {
    id: 'moto_helmet',
    name: 'Мотошлем GP',
    subtitle: 'Карбон и тонированный визор',
    swatchHex: '#0f172a',
    accentHex: '#e11d48',
  },
];

export const PLAYER_SHIRTS: ReadonlyArray<WardrobeOptionSpec<PlayerShirtId>> = [
  {
    id: 'white',
    name: 'Белая футболка',
    subtitle: 'Плотный хлопок · White',
    swatchHex: '#f8fafc',
    accentHex: '#cbd5e1',
    kind: 'tshirt',
  },
  {
    id: 'black',
    name: 'Чёрная футболка',
    subtitle: 'Минимализм · Jet Black',
    swatchHex: '#111827',
    accentHex: '#475569',
    kind: 'tshirt',
  },
  {
    id: 'red',
    name: 'Красная футболка',
    subtitle: 'Спорт-крой · Crimson',
    swatchHex: '#dc2626',
    accentHex: '#fca5a5',
    kind: 'tshirt',
  },
  {
    id: 'blue',
    name: 'Синяя футболка',
    subtitle: 'Океан · Electric Blue',
    swatchHex: '#2563eb',
    accentHex: '#93c5fd',
    kind: 'tshirt',
  },
  {
    id: 'green',
    name: 'Зелёная футболка',
    subtitle: 'Кэжуал · Emerald',
    swatchHex: '#16a34a',
    accentHex: '#86efac',
    kind: 'tshirt',
  },
  {
    id: 'yellow',
    name: 'Жёлтая футболка',
    subtitle: 'Калифорния · Solar',
    swatchHex: '#eab308',
    accentHex: '#fef08a',
    kind: 'tshirt',
  },
  {
    id: 'polo_white',
    name: 'Поло Classic White',
    subtitle: 'Воротник · пуговицы',
    swatchHex: '#f8fafc',
    accentHex: '#1e3a8a',
    kind: 'polo',
  },
  {
    id: 'polo_navy',
    name: 'Поло Yacht Navy',
    subtitle: 'Воротник · Тёмно-синее',
    swatchHex: '#1e3a8a',
    accentHex: '#e2e8f0',
    kind: 'polo',
  },
  {
    id: 'polo_black',
    name: 'Поло Onyx Gold',
    subtitle: 'Воротник · золотой кант',
    swatchHex: '#111827',
    accentHex: '#d4af37',
    kind: 'polo',
  },
  {
    id: 'hoodie_black',
    name: 'Худи Graphite Hood',
    subtitle: 'С капюшоном · Чёрное',
    swatchHex: '#18181b',
    accentHex: '#38bdf8',
    kind: 'hoodie',
  },
  {
    id: 'hoodie_gray',
    name: 'Худи Heather Gray',
    subtitle: 'С капюшоном · Серое',
    swatchHex: '#64748b',
    accentHex: '#f8fafc',
    kind: 'hoodie',
  },
  {
    id: 'hoodie_red',
    name: 'Худи Crimson Street',
    subtitle: 'С капюшоном · Красное',
    swatchHex: '#b91c1c',
    accentHex: '#18181b',
    kind: 'hoodie',
  },
  {
    id: 'jacket_bomber',
    name: 'Куртка Бомбер Olive',
    subtitle: 'Молния · белая майка',
    swatchHex: '#36453b',
    accentHex: '#e2e8f0',
    kind: 'jacket',
  },
  {
    id: 'jacket_leather',
    name: 'Кожаная куртка Noir',
    subtitle: 'Классика · молния хром',
    swatchHex: '#171717',
    accentHex: '#94a3b8',
    kind: 'jacket',
  },
  {
    id: 'suit_black',
    name: 'Костюм-тройка Noir',
    subtitle: 'Пиджак · жилет · галстук',
    swatchHex: '#0f172a',
    accentHex: '#e11d48',
    kind: 'suit',
  },
  {
    id: 'suit_navy',
    name: 'Костюм-тройка Royal Navy',
    subtitle: 'Пиджак · жилет · галстук',
    swatchHex: '#172554',
    accentHex: '#38bdf8',
    kind: 'suit',
  },
  {
    id: 'suit_charcoal',
    name: 'Костюм-тройка Milano Grey',
    subtitle: 'Пиджак · жилет · галстук',
    swatchHex: '#334155',
    accentHex: '#d4af37',
    kind: 'suit',
  },
  {
    id: 'moto',
    name: 'Мотокуртка GP',
    subtitle: 'Карбон, титан и кожа',
    swatchHex: '#1e293b',
    accentHex: '#e11d48',
    kind: 'moto',
  },
];

export const PLAYER_PANTS: ReadonlyArray<WardrobeOptionSpec<PlayerPantsId>> = [
  {
    id: 'sport_black',
    name: 'Чёрные джоггеры',
    subtitle: 'Штаны · белый лампас',
    swatchHex: '#111827',
    accentHex: '#f8fafc',
    kind: 'joggers',
  },
  {
    id: 'sport_gray',
    name: 'Серые джоггеры',
    subtitle: 'Трикотаж · Slate',
    swatchHex: '#64748b',
    accentHex: '#e2e8f0',
    kind: 'joggers',
  },
  {
    id: 'sport_white',
    name: 'Белые джоггеры',
    subtitle: 'Люкс-силуэт · White',
    swatchHex: '#f1f5f9',
    accentHex: '#38bdf8',
    kind: 'joggers',
  },
  {
    id: 'sport_navy',
    name: 'Синие джоггеры',
    subtitle: 'Клубный фит · Navy',
    swatchHex: '#1e3a8a',
    accentHex: '#60a5fa',
    kind: 'joggers',
  },
  {
    id: 'shorts_black',
    name: 'Чёрные шорты',
    subtitle: 'Шорты · летний кэжуал',
    swatchHex: '#111827',
    accentHex: '#475569',
    kind: 'shorts',
  },
  {
    id: 'shorts_gray',
    name: 'Серые шорты',
    subtitle: 'Шорты · Heather Gray',
    swatchHex: '#64748b',
    accentHex: '#e2e8f0',
    kind: 'shorts',
  },
  {
    id: 'shorts_beige',
    name: 'Бежевые чинос-шорты',
    subtitle: 'Шорты · Sand Beige',
    swatchHex: '#d6c3a5',
    accentHex: '#78716c',
    kind: 'shorts',
  },
  {
    id: 'shorts_navy',
    name: 'Тёмно-синие шорты',
    subtitle: 'Шорты · Resort Navy',
    swatchHex: '#1e3a8a',
    accentHex: '#93c5fd',
    kind: 'shorts',
  },
  {
    id: 'trousers_black',
    name: 'Брюки классик Noir',
    subtitle: 'Под костюм-тройку · стрелки',
    swatchHex: '#0f172a',
    accentHex: '#334155',
    kind: 'trousers',
  },
  {
    id: 'trousers_navy',
    name: 'Брюки классик Navy',
    subtitle: 'Под костюм-тройку · Navy',
    swatchHex: '#172554',
    accentHex: '#3b82f6',
    kind: 'trousers',
  },
  {
    id: 'trousers_charcoal',
    name: 'Брюки Milano Grey',
    subtitle: 'Под костюм-тройку · Серые',
    swatchHex: '#334155',
    accentHex: '#94a3b8',
    kind: 'trousers',
  },
  {
    id: 'moto',
    name: 'Мотоштаны со слайдерами',
    subtitle: 'Защита коленей · спорт-крой',
    swatchHex: '#0f172a',
    accentHex: '#e11d48',
    kind: 'moto',
  },
];

export const PLAYER_BELTS: ReadonlyArray<WardrobeOptionSpec<PlayerBeltId>> = [
  {
    id: 'none',
    name: 'Без ремня',
    subtitle: 'Свободный пояс',
    swatchHex: '#334155',
    accentHex: '#64748b',
  },
  {
    id: 'leather_black',
    name: 'Классик Black',
    subtitle: 'Кожа · стальная пряжка',
    swatchHex: '#111827',
    accentHex: '#e2e8f0',
  },
  {
    id: 'leather_brown',
    name: 'Коньячный Heritage',
    subtitle: 'Кожа · золотая пряжка',
    swatchHex: '#7c3f1d',
    accentHex: '#eab308',
  },
  {
    id: 'white_chrome',
    name: 'Снежный Chrome',
    subtitle: 'Белая кожа · хром',
    swatchHex: '#f8fafc',
    accentHex: '#94a3b8',
  },
  {
    id: 'tactical',
    name: 'Тактический Cobra',
    subtitle: 'Нейлон · титан-замок',
    swatchHex: '#1f2937',
    accentHex: '#38bdf8',
  },
];

export const PLAYER_BAGS: ReadonlyArray<WardrobeOptionSpec<PlayerBagId>> = [
  {
    id: 'none',
    name: 'Без сумки',
    subtitle: 'Налегке',
    swatchHex: '#334155',
    accentHex: '#64748b',
  },
  {
    id: 'sling_black',
    name: 'Слинг Urban Black',
    subtitle: 'Через плечо · Tech Nylon',
    swatchHex: '#111827',
    accentHex: '#38bdf8',
  },
  {
    id: 'sling_beige',
    name: 'Слинг Sand Cream',
    subtitle: 'Через плечо · Песочный',
    swatchHex: '#d6c3a5',
    accentHex: '#1e293b',
  },
  {
    id: 'barsetka_black',
    name: 'Барсетка Noir',
    subtitle: 'Компактный клатч на пояс',
    swatchHex: '#0f172a',
    accentHex: '#d4af37',
  },
  {
    id: 'messenger_olive',
    name: 'Мессенджер Field',
    subtitle: 'Через бок · Olive Canvas',
    swatchHex: '#3f4f3c',
    accentHex: '#cbd5e1',
  },
  {
    id: 'mini_pack_navy',
    name: 'Мини-рюкзак Navy',
    subtitle: 'Компактный городской · Blue',
    swatchHex: '#1e3a8a',
    accentHex: '#f8fafc',
  },
];

export const PLAYER_SHOES: ReadonlyArray<WardrobeOptionSpec<PlayerShoesId>> = [
  {
    id: 'auto',
    name: 'Авто по стилю',
    subtitle: 'Мотоботы или кроссовки',
    swatchHex: '#475569',
    accentHex: '#38bdf8',
    brand: 'MIX',
    kind: 'auto',
  },
  {
    id: 'run_white_cyan',
    name: 'AeroRun Pro White',
    subtitle: 'Беговые · AeroRun',
    swatchHex: '#f8fafc',
    accentHex: '#06b6d4',
    brand: 'AERORUN',
    kind: 'runner',
  },
  {
    id: 'run_black_volt',
    name: 'VoltStrike Runner',
    subtitle: 'Беговые · Black & Volt',
    swatchHex: '#111827',
    accentHex: '#a3e635',
    brand: 'VOLT',
    kind: 'runner',
  },
  {
    id: 'hightop_red',
    name: 'CourtLegend High',
    subtitle: 'Хайтопы · Red & White',
    swatchHex: '#dc2626',
    accentHex: '#f8fafc',
    brand: 'COURT',
    kind: 'hightop',
  },
  {
    id: 'hightop_black_gold',
    name: 'Apex High Royal',
    subtitle: 'Хайтопы · Black & Gold',
    swatchHex: '#18181b',
    accentHex: '#eab308',
    brand: 'APEX',
    kind: 'hightop',
  },
  {
    id: 'ked_white',
    name: 'StreetClassic Low',
    subtitle: 'Кеды · White Canvas',
    swatchHex: '#f1f5f9',
    accentHex: '#2563eb',
    brand: 'STREET',
    kind: 'ked',
  },
  {
    id: 'ked_navy',
    name: 'SkateClub Navy',
    subtitle: 'Кеды · Deep Navy',
    swatchHex: '#1e3a8a',
    accentHex: '#f8fafc',
    brand: 'SK8',
    kind: 'ked',
  },
  {
    id: 'chelsea_black',
    name: 'Milano Chelsea Black',
    subtitle: 'Ботинки челси · Кожа',
    swatchHex: '#0f172a',
    accentHex: '#334155',
    brand: 'MILANO',
    kind: 'chelsea',
  },
  {
    id: 'chelsea_brown',
    name: 'Torino Chelsea Cognac',
    subtitle: 'Ботинки челси · Коньяк',
    swatchHex: '#7c3f1d',
    accentHex: '#292524',
    brand: 'TORINO',
    kind: 'chelsea',
  },
  {
    id: 'moto_gp',
    name: 'Мотоботы Corsa GP',
    subtitle: 'Титан-слайдеры · Карбон',
    swatchHex: '#0b0e16',
    accentHex: '#e11d48',
    brand: 'CORSA',
    kind: 'moto',
  },
];

export const PLAYER_WATCHES: ReadonlyArray<WardrobeOptionSpec<PlayerWatchId>> = [
  {
    id: 'smart_black',
    name: 'Смарт-часы Graphite',
    subtitle: 'OLED-дисплей · Чёрный титан',
    swatchHex: '#111827',
    accentHex: '#38bdf8',
  },
  {
    id: 'smart_white',
    name: 'Смарт-часы Snow',
    subtitle: 'OLED-дисплей · Белый ремешок',
    swatchHex: '#f8fafc',
    accentHex: '#0ea5e9',
  },
  {
    id: 'smart_pink',
    name: 'Смарт-часы Neon Rose',
    subtitle: 'OLED-дисплей · Розовый неон',
    swatchHex: '#ec4899',
    accentHex: '#fbcfe8',
  },
  {
    id: 'smart_blue',
    name: 'Смарт-часы Ocean',
    subtitle: 'OLED-дисплей · Синий спорт',
    swatchHex: '#2563eb',
    accentHex: '#93c5fd',
  },
  {
    id: 'smart_green',
    name: 'Смарт-часы Emerald',
    subtitle: 'OLED-дисплей · Зелёный пульс',
    swatchHex: '#16a34a',
    accentHex: '#86efac',
  },
  {
    id: 'smart_gold',
    name: 'Смарт-часы Luxury Gold',
    subtitle: 'OLED-дисплей · Золотой корпус',
    swatchHex: '#eab308',
    accentHex: '#fef3c7',
  },
  {
    id: 'silver',
    name: 'Хронограф Silver Steel',
    subtitle: 'Классика · Полированная сталь',
    swatchHex: '#e2e8f0',
    accentHex: '#38bdf8',
  },
  {
    id: 'gold',
    name: 'Люкс Gold Royal',
    subtitle: 'Классика · Матовое золото 18К',
    swatchHex: '#d97706',
    accentHex: '#fef3c7',
  },
  {
    id: 'neon_black',
    name: 'Carbon Sport Neon',
    subtitle: 'Классика · Чёрный титан',
    swatchHex: '#0f172a',
    accentHex: '#ec4899',
  },
  {
    id: 'none',
    name: 'Без часов',
    subtitle: 'Свободное запястье',
    swatchHex: '#334155',
    accentHex: '#94a3b8',
  },
];

export const PLAYER_PERFUMES: ReadonlyArray<WardrobeOptionSpec<PlayerPerfumeId>> = [
  {
    id: 'aqua',
    name: 'Aqua Monaco',
    subtitle: 'Свежий морской бриз, бергамот и кедр',
    swatchHex: '#38bdf8',
    accentHex: '#bae6fd',
  },
  {
    id: 'noir_oud',
    name: 'Dubai Noir Oud',
    subtitle: 'Восточный уд, чёрная амбра и кожа',
    swatchHex: '#a855f7',
    accentHex: '#f5d0fe',
  },
  {
    id: 'citrus',
    name: 'Beverly Citrus',
    subtitle: 'Калифорнийский грейпфрут и белый чай',
    swatchHex: '#f59e0b',
    accentHex: '#fde68a',
  },
  {
    id: 'vanilla',
    name: 'White Musk',
    subtitle: 'Белый мускус, ирис и кашемир',
    swatchHex: '#f8fafc',
    accentHex: '#f472b6',
  },
];

export const PLAYER_GLASSES: ReadonlyArray<WardrobeOptionSpec<PlayerGlassesId>> = [
  {
    id: 'none',
    name: 'Без очков',
    subtitle: 'Открытый взгляд',
    swatchHex: '#334155',
    accentHex: '#94a3b8',
  },
  {
    id: 'aviator_gold',
    name: 'Авиаторы Gold',
    subtitle: 'Золотая оправа · градиент',
    swatchHex: '#d4af37',
    accentHex: '#6d4c5c',
  },
  {
    id: 'aviator_black',
    name: 'Авиаторы Graphite',
    subtitle: 'Тёмный титан · дымка',
    swatchHex: '#181c24',
    accentHex: '#475569',
  },
];

export const PLAYER_CHAINS: ReadonlyArray<WardrobeOptionSpec<PlayerChainId>> = [
  {
    id: 'none',
    name: 'Без цепочки',
    subtitle: 'Открытая шея',
    swatchHex: '#334155',
    accentHex: '#64748b',
  },
  {
    id: 'thin_silver',
    name: 'Тонкая серебро',
    subtitle: 'Стерлинг 925 · змейка',
    swatchHex: '#e2e8f0',
    accentHex: '#f8fafc',
  },
  {
    id: 'thin_gold',
    name: 'Тонкая золото',
    subtitle: 'Золото 585 · классика',
    swatchHex: '#eab308',
    accentHex: '#fef08a',
  },
  {
    id: 'cuban_silver',
    name: 'Кубинская серебро',
    subtitle: 'Массивное плетение Ice',
    swatchHex: '#cbd5e1',
    accentHex: '#38bdf8',
  },
  {
    id: 'cuban_gold',
    name: 'Кубинская золото',
    subtitle: 'Широкое звено 18К',
    swatchHex: '#d4af37',
    accentHex: '#fef3c7',
  },
  {
    id: 'dogtag_silver',
    name: 'Цепь с жетоном',
    subtitle: 'Сталь · армейский жетон',
    swatchHex: '#94a3b8',
    accentHex: '#e2e8f0',
  },
];

export const DEFAULT_PLAYER_APPEARANCE: PlayerAppearanceConfig = {
  hatId: 'moto_helmet',
  shirtId: 'moto',
  pantsId: 'moto',
  watchId: 'silver',
  perfumeId: 'none',
  glassesId: 'none',
  beltId: 'none',
  bagId: 'none',
  shoesId: 'auto',
  chainId: 'none',
};

export function sanitizePlayerAppearance(
  raw?: Partial<PlayerAppearanceConfig> | null
): PlayerAppearanceConfig {
  const validHat = PLAYER_HATS.some((h) => h.id === raw?.hatId)
    ? (raw!.hatId as PlayerHatId)
    : DEFAULT_PLAYER_APPEARANCE.hatId;
  const validShirt = PLAYER_SHIRTS.some((s) => s.id === raw?.shirtId)
    ? (raw!.shirtId as PlayerShirtId)
    : DEFAULT_PLAYER_APPEARANCE.shirtId;
  const validPants = PLAYER_PANTS.some((p) => p.id === raw?.pantsId)
    ? (raw!.pantsId as PlayerPantsId)
    : DEFAULT_PLAYER_APPEARANCE.pantsId;
  const validWatch = PLAYER_WATCHES.some((w) => w.id === raw?.watchId)
    ? (raw!.watchId as PlayerWatchId)
    : DEFAULT_PLAYER_APPEARANCE.watchId;
  const validPerfume =
    raw?.perfumeId === 'none' || PLAYER_PERFUMES.some((f) => f.id === raw?.perfumeId)
      ? (raw!.perfumeId as PlayerPerfumeId)
      : DEFAULT_PLAYER_APPEARANCE.perfumeId;
  const validGlasses = PLAYER_GLASSES.some((g) => g.id === raw?.glassesId)
    ? (raw!.glassesId as PlayerGlassesId)
    : DEFAULT_PLAYER_APPEARANCE.glassesId;
  const validBelt = PLAYER_BELTS.some((b) => b.id === raw?.beltId)
    ? (raw!.beltId as PlayerBeltId)
    : DEFAULT_PLAYER_APPEARANCE.beltId;
  const validBag = PLAYER_BAGS.some((b) => b.id === raw?.bagId)
    ? (raw!.bagId as PlayerBagId)
    : DEFAULT_PLAYER_APPEARANCE.bagId;
  const validShoes = PLAYER_SHOES.some((s) => s.id === raw?.shoesId)
    ? (raw!.shoesId as PlayerShoesId)
    : DEFAULT_PLAYER_APPEARANCE.shoesId;
  const validChain = PLAYER_CHAINS.some((c) => c.id === raw?.chainId)
    ? (raw!.chainId as PlayerChainId)
    : DEFAULT_PLAYER_APPEARANCE.chainId;

  return {
    hatId: validHat,
    shirtId: validShirt,
    pantsId: validPants,
    watchId: validWatch,
    perfumeId: validPerfume,
    glassesId: validGlasses,
    beltId: validBelt,
    bagId: validBag,
    shoesId: validShoes,
    chainId: validChain,
  };
}



