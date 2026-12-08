import type { TrafficChassisId } from './neonDrift/coreStub';
import type { SaveData, TaxiTierId } from './professions/types';

export type PersonalMobilityId = 'moped' | 'quad' | 'escooter' | 'skateboard';

export type GarageLocationId = 'city_garage' | 'dacha_garage';

export type CarSourceType = 'showroom' | 'used' | 'wrecked' | 'taxi';

export type CarStorageState =
  | 'city_garage'
  | 'dacha_garage'
  | 'on_consignment'
  | 'crew_in_service';

export type ConsignmentStrategyId = 'fast' | 'market' | 'premium';

export type CrewJobType =
  | 'repair_body'
  | 'repair_engine'
  | 'repair_suspension'
  | 'full_restore'
  | 'wash_detail'
  | 'upgrade_tune'
  | 'prep_and_list'
  | 'relocate';

export interface PersonalMobilitySpec {
  id: PersonalMobilityId;
  name: string;
  maker: string;
  tagline: string;
  priceUsd: number;
  maxSpeedKmh: number;
  accelRate: number;
  turnResponse: number;
  curbSmoothMult: number;
  supportsTricks: boolean;
  defaultBodyHex: string;
  defaultNeonHex: string;
  offroadCapable: boolean;
  leanMaxRad: number;
  soundProfile: 'moped_2stroke' | 'quad_atv' | 'escooter_ev' | 'skateboard_street';
}

export const PERSONAL_MOBILITY_ORDER: PersonalMobilityId[] = [
  'moped',
  'quad',
  'escooter',
  'skateboard',
];

export const PERSONAL_MOBILITY_SPECS: Record<PersonalMobilityId, PersonalMobilitySpec> = {
  moped: {
    id: 'moped',
    name: 'Восход Сити-50',
    maker: 'MOTO URBAN',
    tagline: 'Лёгкий городской мопед с мягкой посадкой и маневренностью во дворах',
    priceUsd: 950,
    maxSpeedKmh: 68,
    accelRate: 34,
    turnResponse: 1.45,
    curbSmoothMult: 1.35,
    supportsTricks: false,
    defaultBodyHex: '#0ea5e9',
    defaultNeonHex: '#38bdf8',
    offroadCapable: false,
    leanMaxRad: 0.24,
    soundProfile: 'moped_2stroke',
  },
  quad: {
    id: 'quad',
    name: 'Тайга 4x4 Квад',
    maker: 'URAL ATV',
    tagline: 'Полноприводный квадроцикл: уверенно глотает бордюры, грунтовку и кочки на даче',
    priceUsd: 2450,
    maxSpeedKmh: 94,
    accelRate: 48,
    turnResponse: 1.18,
    curbSmoothMult: 2.35,
    supportsTricks: false,
    defaultBodyHex: '#15803d',
    defaultNeonHex: '#4ade80',
    offroadCapable: true,
    leanMaxRad: 0,
    soundProfile: 'quad_atv',
  },
  escooter: {
    id: 'escooter',
    name: 'VoltGlide Pro',
    maker: 'ELECTRO DRIVE',
    tagline: 'Тихий электросамокат с мгновенным откликом, подсветкой деки и мини-прыжком на бордюр',
    priceUsd: 620,
    maxSpeedKmh: 44,
    accelRate: 32,
    turnResponse: 1.68,
    curbSmoothMult: 1.45,
    supportsTricks: false,
    defaultBodyHex: '#1e293b',
    defaultNeonHex: '#00ffff',
    offroadCapable: false,
    leanMaxRad: 0.16,
    soundProfile: 'escooter_ev',
  },
  skateboard: {
    id: 'skateboard',
    name: 'StreetDeck 8.25',
    maker: 'NIGHT SKATE',
    tagline: 'Трюковой скейтборд: Олли, Кикфлип, 180/360 Спин, грайнды по граням и комбо-очки',
    priceUsd: 280,
    maxSpeedKmh: 38,
    accelRate: 24,
    turnResponse: 1.52,
    curbSmoothMult: 1.25,
    supportsTricks: true,
    defaultBodyHex: '#e11d48',
    defaultNeonHex: '#fbbf24',
    offroadCapable: false,
    leanMaxRad: 0.20,
    soundProfile: 'skateboard_street',
  },
};

export interface PersonalMobilityUnitState {
  id: PersonalMobilityId;
  owned: boolean;
  location: GarageLocationId;
  bodyHex: string;
  neonHex: string;
  bestTrickComboScore: number;
  totalTricksLanded: number;
}

export interface OwnedCarCondition {
  bodyHealth: number; // 0..100
  engineHealth: number; // 0..100
  suspensionHealth: number; // 0..100
  cleanliness: number; // 0..100
}

export interface OwnedCarUpgrades {
  engine: number; // 0..3
  brakes: number; // 0..3
  suspension: number; // 0..3
  paintHex: string;
  neonHex: string;
}

export interface ConsignmentListing {
  venueKind: 'car_dealership' | 'auto_market';
  venueName: string;
  brokerNpcId: string;
  brokerName: string;
  listedPriceUsd: number;
  commissionPct: number;
  strategy: ConsignmentStrategyId;
  listedAtTs: number;
  resolvesAtTs: number;
}

export interface OwnedCarRecord {
  id: string;
  catalogKey: string;
  brand: string;
  modelName: string;
  categoryLabel: string;
  chassisId: TrafficChassisId;
  sourceType: CarSourceType;
  taxiTier?: TaxiTierId;
  showroomIndex?: number;
  location: CarStorageState;
  storedLocationFallback: GarageLocationId;
  condition: OwnedCarCondition;
  upgrades: OwnedCarUpgrades;
  purchasePriceUsd: number;
  investedRepairUsd: number;
  baseMarketValueUsd: number;
  acquiredAt: number;
  consignmentOrder?: ConsignmentListing;
  onlineListingPriceUsd?: number;
}

export interface OwnedMotoConsignment {
  bikeId: string;
  bikeName: string;
  venueKind: 'car_dealership' | 'auto_market';
  venueName: string;
  brokerNpcId: string;
  brokerName: string;
  listedPriceUsd: number;
  commissionPct: number;
  strategy: ConsignmentStrategyId;
  listedAtTs: number;
  resolvesAtTs: number;
}

export interface MarketLotItem {
  lotId: string;
  catalogKey: string;
  brand: string;
  modelName: string;
  categoryLabel: string;
  chassisId: TrafficChassisId;
  isWrecked: boolean;
  year: number;
  mileageKm: number;
  askingPriceUsd: number;
  minNegotiableUsd: number;
  baseMarketValueUsd: number;
  condition: OwnedCarCondition;
  paintHex: string;
  neonHex: string;
  defectSummary: string;
  sellerNpcId: string;
  sellerName: string;
  sellerMoodPct: number;
  stallSlot: number;
  createdAtTs: number;
}

export interface CrewJobTask {
  id: string;
  carId: string;
  vehicleLabel: string;
  npcId: string;
  npcName: string;
  jobType: CrewJobType;
  costUsd: number;
  startedAtTs: number;
  completesAtTs: number;
  targetLocation?: GarageLocationId;
  targetVenueKind?: 'car_dealership' | 'auto_market';
  targetListedPriceUsd?: number;
}

export interface AutoDealHistoryEntry {
  id: string;
  timestamp: number;
  kind: 'buy' | 'repair' | 'wash' | 'sell_direct' | 'sell_consignment' | 'crew';
  title: string;
  amountUsd: number; // + income, - spend
  detail: string;
}

export interface AutoBusinessState {
  dachaUnlocked: boolean;
  ownedMobility: Record<PersonalMobilityId, PersonalMobilityUnitState>;
  ownedCars: OwnedCarRecord[];
  activePlayerCarId: string | null;
  motoConsignments: OwnedMotoConsignment[];
  marketLots: MarketLotItem[];
  marketLotsRefreshedAtTs: number;
  crewJobs: CrewJobTask[];
  dealsHistory: AutoDealHistoryEntry[];
  totalFlippedCarsCount: number;
  totalFlipProfitUsd: number;
}

export interface UsedCarCatalogBlueprint {
  catalogKey: string;
  brand: string;
  modelName: string;
  categoryLabel: string;
  chassisId: TrafficChassisId;
  baseMarketValueUsd: number;
  yearRange: [number, number];
  defaultPaintHex: string;
  defaultNeonHex: string;
}

export const USED_AND_WRECKED_CATALOG: ReadonlyArray<UsedCarCatalogBlueprint> = [
  {
    catalogKey: 'used_ladacyber',
    brand: 'ВАЗ · CYBER LINE',
    modelName: 'Samara Cyber-GT',
    categoryLabel: 'Городской хэтчбек',
    chassisId: 'lada_cyber',
    baseMarketValueUsd: 1650,
    yearRange: [2009, 2016],
    defaultPaintHex: '#dc2626',
    defaultNeonHex: '#fbbf24',
  },
  {
    catalogKey: 'used_ae86',
    brand: 'TAKUMI MOTORS',
    modelName: 'Sprinter Trueno AE86',
    categoryLabel: 'Классическое купе',
    chassisId: 'ae86_neo',
    baseMarketValueUsd: 2450,
    yearRange: [1995, 2003],
    defaultPaintHex: '#f8fafc',
    defaultNeonHex: '#38bdf8',
  },
  {
    catalogKey: 'used_civic',
    brand: 'SOHC JAPAN',
    modelName: 'Civic Type-R Street',
    categoryLabel: 'Спорт-хэтчбек',
    chassisId: 'honda_civic_tr',
    baseMarketValueUsd: 2680,
    yearRange: [2017, 2021],
    defaultPaintHex: '#f1f5f9',
    defaultNeonHex: '#ef4444',
  },
  {
    catalogKey: 'used_stinger',
    brand: 'SEOUL MOTORS',
    modelName: 'Stinger GT V6',
    categoryLabel: 'Фастбэк ГТ',
    chassisId: 'kia_stinger_gt',
    baseMarketValueUsd: 3350,
    yearRange: [2019, 2023],
    defaultPaintHex: '#0284c7',
    defaultNeonHex: '#00ffff',
  },
  {
    catalogKey: 'used_charger',
    brand: 'DETROIT MUSCLE',
    modelName: 'Charger R/T V8',
    categoryLabel: 'Маслкар',
    chassisId: 'dodge_charger',
    baseMarketValueUsd: 3800,
    yearRange: [2016, 2022],
    defaultPaintHex: '#7c2d12',
    defaultNeonHex: '#f59e0b',
  },
  {
    catalogKey: 'used_supra',
    brand: 'GAZOO RACING',
    modelName: 'Supra RZ 3.0',
    categoryLabel: 'Спорткупе',
    chassisId: 'toyota_supra',
    baseMarketValueUsd: 4300,
    yearRange: [2020, 2024],
    defaultPaintHex: '#f97316',
    defaultNeonHex: '#ff00e5',
  },
  {
    catalogKey: 'used_m4',
    brand: 'BAVARIA M-DIV',
    modelName: 'M4 Competition Coupe',
    categoryLabel: 'Спорткупе',
    chassisId: 'bmw_m4_comp',
    baseMarketValueUsd: 4950,
    yearRange: [2021, 2024],
    defaultPaintHex: '#0369a1',
    defaultNeonHex: '#38bdf8',
  },
  {
    catalogKey: 'used_gwagon',
    brand: 'AFFALTERBACH',
    modelName: 'G 63 AMG V8',
    categoryLabel: 'Внедорожник',
    chassisId: 'g_wagon',
    baseMarketValueUsd: 6200,
    yearRange: [2019, 2024],
    defaultPaintHex: '#0f172a',
    defaultNeonHex: '#38bdf8',
  },
  {
    catalogKey: 'used_gtr',
    brand: 'YOKOHAMA NISMO',
    modelName: 'GT-R R35 Spec-V',
    categoryLabel: 'Суперкар',
    chassisId: 'gtr_r35',
    baseMarketValueUsd: 6850,
    yearRange: [2018, 2023],
    defaultPaintHex: '#475569',
    defaultNeonHex: '#ef4444',
  },
];

export interface ShowroomCarCatalogBridge {
  index: number;
  brand: string;
  modelName: string;
  categoryLabel: string;
  cost: number;
  bodyHex: string;
  neonHex: string;
}

const SHOWROOM_INDEX_TO_CHASSIS: TrafficChassisId[] = [
  'ferrari_458_glb',
  'porsche_911',
  'lambo_urus',
  'g_wagon',
  'bmw_m4_comp',
  'gtr_r35',
  'merc_amg_gt',
  'audi_rs6_avant',
  'porsche_taycan',
  'range_rover_sv',
  'toyota_supra',
  'bentley_gt',
  'mclaren_720s',
  'audi_r8_carbon',
  'dodge_charger',
  'porsche_cayenne',
  'lexus_lc500',
  'bmw_m3_cyber',
  'cadillac_escalade',
  'kia_stinger_gt',
];

export function getShowroomChassisId(showroomIndex: number): TrafficChassisId {
  return SHOWROOM_INDEX_TO_CHASSIS[showroomIndex] || 'porsche_911';
}

function clampPct(v: unknown, fallback = 100): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function clampUpg(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(3, Math.floor(v)));
}

export function createDefaultMobilityState(): Record<
  PersonalMobilityId,
  PersonalMobilityUnitState
> {
  return {
    moped: {
      id: 'moped',
      owned: false,
      location: 'city_garage',
      bodyHex: PERSONAL_MOBILITY_SPECS.moped.defaultBodyHex,
      neonHex: PERSONAL_MOBILITY_SPECS.moped.defaultNeonHex,
      bestTrickComboScore: 0,
      totalTricksLanded: 0,
    },
    quad: {
      id: 'quad',
      owned: false,
      location: 'dacha_garage',
      bodyHex: PERSONAL_MOBILITY_SPECS.quad.defaultBodyHex,
      neonHex: PERSONAL_MOBILITY_SPECS.quad.defaultNeonHex,
      bestTrickComboScore: 0,
      totalTricksLanded: 0,
    },
    escooter: {
      id: 'escooter',
      owned: true, // Starter light scooter in yard Moto-Garage so player can immediately test physical swap!
      location: 'city_garage',
      bodyHex: PERSONAL_MOBILITY_SPECS.escooter.defaultBodyHex,
      neonHex: PERSONAL_MOBILITY_SPECS.escooter.defaultNeonHex,
      bestTrickComboScore: 0,
      totalTricksLanded: 0,
    },
    skateboard: {
      id: 'skateboard',
      owned: false,
      location: 'city_garage',
      bodyHex: PERSONAL_MOBILITY_SPECS.skateboard.defaultBodyHex,
      neonHex: PERSONAL_MOBILITY_SPECS.skateboard.defaultNeonHex,
      bestTrickComboScore: 0,
      totalTricksLanded: 0,
    },
  };
}

const MARKET_SELLER_PROFILES: ReadonlyArray<{ id: string; name: string }> = [
  { id: 'market_seller_denis', name: 'Денис Кравцов' },
  { id: 'market_seller_oksana', name: 'Оксана Мельник' },
  { id: 'market_seller_nikolay', name: 'Николай Петрович' },
  { id: 'market_seller_kristina', name: 'Кристина Ли' },
];

const WRECKED_DEFECT_NOTES: ReadonlyArray<string> = [
  'Мятый передний бампер, сбит сход-развал, двигатель троит на холодную',
  'Сколы и вмятина правого крыла после ДТП, течь прокладки, грязный салон',
  'Повреждена стойка амортизатора, треснута оптика, глубокий налёт дорожной грязи',
  'Вмятина на капоте, погнут рычаг подвески, требуется комплексная полировка',
];

const USED_DEFECT_NOTES: ReadonlyArray<string> = [
  'На ходу, мелкие царапины ЛКП, желательна мойка и плановое ТО',
  'Хорошая компрессия, следы городского налёта на кузове, живая подвеска',
  'Второй владелец, небольшие притёртости порогов, салон требует химчистки',
];

function deterministicRand(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateAutoMarketLots(seed = Date.now()): MarketLotItem[] {
  const rng = deterministicRand(Math.floor(seed / 1000) ^ 0x9e3779b9);
  const lots: MarketLotItem[] = [];
  const totalSlots = 6; // 3 wrecked/damaged lots + 3 used lots
  for (let i = 0; i < totalSlots; i++) {
    const isWrecked = i % 2 === 0;
    const bp =
      USED_AND_WRECKED_CATALOG[Math.floor(rng() * USED_AND_WRECKED_CATALOG.length)];
    const seller =
      MARKET_SELLER_PROFILES[i % MARKET_SELLER_PROFILES.length];
    const yearSpan = bp.yearRange[1] - bp.yearRange[0];
    const year = bp.yearRange[0] + Math.floor(rng() * (yearSpan + 1));

    const bodyHealth = isWrecked
      ? 18 + Math.floor(rng() * 28)
      : 68 + Math.floor(rng() * 26);
    const engineHealth = isWrecked
      ? 24 + Math.floor(rng() * 34)
      : 72 + Math.floor(rng() * 24);
    const suspensionHealth = isWrecked
      ? 20 + Math.floor(rng() * 32)
      : 70 + Math.floor(rng() * 25);
    const cleanliness = isWrecked
      ? 12 + Math.floor(rng() * 26)
      : 42 + Math.floor(rng() * 44);

    const avgCond =
      (bodyHealth * 0.32 +
        engineHealth * 0.34 +
        suspensionHealth * 0.22 +
        cleanliness * 0.12) /
      100;
    const rawDiscount = isWrecked
      ? 0.34 + avgCond * 0.24
      : 0.68 + avgCond * 0.22;
    const askingPriceUsd = Math.max(
      380,
      Math.round((bp.baseMarketValueUsd * rawDiscount) / 10) * 10
    );
    const minNegotiableUsd = Math.max(
      320,
      Math.round((askingPriceUsd * (isWrecked ? 0.78 : 0.85)) / 10) * 10
    );

    lots.push({
      lotId: `lot_${Math.floor(seed / 1000)}_${i}_${bp.catalogKey}`,
      catalogKey: bp.catalogKey,
      brand: bp.brand,
      modelName: bp.modelName,
      categoryLabel: bp.categoryLabel,
      chassisId: bp.chassisId,
      isWrecked,
      year,
      mileageKm: isWrecked
        ? 95000 + Math.floor(rng() * 140000)
        : 28000 + Math.floor(rng() * 92000),
      askingPriceUsd,
      minNegotiableUsd,
      baseMarketValueUsd: bp.baseMarketValueUsd,
      condition: {
        bodyHealth,
        engineHealth,
        suspensionHealth,
        cleanliness,
      },
      paintHex: bp.defaultPaintHex,
      neonHex: bp.defaultNeonHex,
      defectSummary: isWrecked
        ? WRECKED_DEFECT_NOTES[i % WRECKED_DEFECT_NOTES.length]
        : USED_DEFECT_NOTES[i % USED_DEFECT_NOTES.length],
      sellerNpcId: seller.id,
      sellerName: seller.name,
      sellerMoodPct: 68 + Math.floor(rng() * 22),
      stallSlot: i,
      createdAtTs: Date.now(),
    });
  }
  return lots;
}

export function createTaxiFleetCarRecord(tier: TaxiTierId): OwnedCarRecord {
  const specs: Record<
    TaxiTierId,
    { modelName: string; chassisId: TrafficChassisId; value: number; paintHex: string }
  > = {
    economy: {
      modelName: 'Такси Эконом · Седан',
      chassisId: 'taxi_econ',
      value: 1450,
      paintHex: '#facc15',
    },
    comfort: {
      modelName: 'Такси Комфорт · Кэб',
      chassisId: 'taxi_cab',
      value: 2900,
      paintHex: '#f8fafc',
    },
    business_vip: {
      modelName: 'Такси Бизнес VIP',
      chassisId: 'taxi_biz',
      value: 5200,
      paintHex: '#090d16',
    },
    night_transfer: {
      modelName: 'Ночной Трансфер VIP',
      chassisId: 'taxi_biz',
      value: 5800,
      paintHex: '#111827',
    },
  };
  const sp = specs[tier];
  return {
    id: `taxi_${tier}`,
    catalogKey: `taxi_${tier}`,
    brand: 'ГОРОДСКОЕ ТАКСИ 24',
    modelName: sp.modelName,
    categoryLabel: 'Служебное такси',
    chassisId: sp.chassisId,
    sourceType: 'taxi',
    taxiTier: tier,
    location: 'city_garage',
    storedLocationFallback: 'city_garage',
    condition: {
      bodyHealth: 94,
      engineHealth: 95,
      suspensionHealth: 92,
      cleanliness: 88,
    },
    upgrades: {
      engine: 0,
      brakes: 0,
      suspension: 0,
      paintHex: sp.paintHex,
      neonHex: '#fbbf24',
    },
    purchasePriceUsd: sp.value,
    investedRepairUsd: 0,
    baseMarketValueUsd: sp.value,
    acquiredAt: Date.now(),
  };
}

export function createShowroomCarRecord(
  item: ShowroomCarCatalogBridge,
  targetGarage: GarageLocationId = 'city_garage'
): OwnedCarRecord {
  return {
    id: `showroom_${item.index}_${Date.now()}`,
    catalogKey: `showroom_${item.index}`,
    brand: item.brand,
    modelName: item.modelName,
    categoryLabel: item.categoryLabel,
    chassisId: getShowroomChassisId(item.index),
    sourceType: 'showroom',
    showroomIndex: item.index,
    location: targetGarage,
    storedLocationFallback: targetGarage,
    condition: {
      bodyHealth: 100,
      engineHealth: 100,
      suspensionHealth: 100,
      cleanliness: 100,
    },
    upgrades: {
      engine: 0,
      brakes: 0,
      suspension: 0,
      paintHex: item.bodyHex,
      neonHex: item.neonHex,
    },
    purchasePriceUsd: item.cost,
    investedRepairUsd: 0,
    baseMarketValueUsd: item.cost,
    acquiredAt: Date.now(),
  };
}

/**
 * Evaluates fair market valuation, max clean-flip ceiling, and repair estimates for an owned car.
 */
export function evaluateCarMarketValuation(car: OwnedCarRecord): {
  overallConditionPct: number;
  fairMarketUsd: number;
  maxMarkupUsd: number;
  estimatedFullRepairCostUsd: number;
  washCostUsd: number;
  isDamaged: boolean;
  isDirty: boolean;
} {
  const c = car.condition;
  const overallConditionPct = Math.round(
    c.bodyHealth * 0.34 +
      c.engineHealth * 0.34 +
      c.suspensionHealth * 0.2 +
      c.cleanliness * 0.12
  );

  // Condition multiplier: wrecked ~0.42 -> pristine restored ~1.18 (allows profitable flipping!)
  const condFactor =
    0.36 +
    (c.bodyHealth / 100) * 0.28 +
    (c.engineHealth / 100) * 0.28 +
    (c.suspensionHealth / 100) * 0.14 +
      (c.cleanliness / 100) * 0.12;

  const upgradeBonusPct =
    (car.upgrades.engine + car.upgrades.brakes + car.upgrades.suspension) * 0.065;
  const flipBonus =
    car.sourceType === 'wrecked' || car.sourceType === 'used'
      ? overallConditionPct >= 92
        ? 1.12
        : 1.0
      : 0.92;

  const fairMarketUsd = Math.max(
    400,
    Math.round(
      (car.baseMarketValueUsd * condFactor * (1 + upgradeBonusPct) * flipBonus) / 10
    ) * 10
  );
  const maxMarkupUsd = Math.round((fairMarketUsd * 1.24) / 10) * 10;

  const missingBody = Math.max(0, 100 - c.bodyHealth);
  const missingEngine = Math.max(0, 100 - c.engineHealth);
  const missingSusp = Math.max(0, 100 - c.suspensionHealth);
  const missingWash = Math.max(0, 100 - c.cleanliness);

  const scalePrice = Math.max(0.55, car.baseMarketValueUsd / 3200);
  const estimatedFullRepairCostUsd = Math.round(
    (missingBody * 4.2 + missingEngine * 4.6 + missingSusp * 3.1) * scalePrice
  );
  const washCostUsd = missingWash <= 4 ? 0 : Math.max(25, Math.round(missingWash * 0.95));

  return {
    overallConditionPct,
    fairMarketUsd,
    maxMarkupUsd,
    estimatedFullRepairCostUsd,
    washCostUsd,
    isDamaged: c.bodyHealth < 72 || c.engineHealth < 72 || c.suspensionHealth < 72,
    isDirty: c.cleanliness < 68,
  };
}

export function getConsignmentOfferParameters(
  baseFairValueUsd: number,
  strategy: ConsignmentStrategyId
): {
  listedPriceUsd: number;
  commissionPct: number;
  minDelaySec: number;
  maxDelaySec: number;
  strategyLabel: string;
} {
  if (strategy === 'fast') {
    return {
      listedPriceUsd: Math.round((baseFairValueUsd * 0.94) / 10) * 10,
      commissionPct: 7,
      minDelaySec: 45,
      maxDelaySec: 95,
      strategyLabel: 'Быстрая продажа (-6%)',
    };
  }
  if (strategy === 'premium') {
    return {
      listedPriceUsd: Math.round((baseFairValueUsd * 1.22) / 10) * 10,
      commissionPct: 12,
      minDelaySec: 165,
      maxDelaySec: 320,
      strategyLabel: 'Премиум наценка (+22%)',
    };
  }
  return {
    listedPriceUsd: Math.round((baseFairValueUsd * 1.07) / 10) * 10,
    commissionPct: 9,
    minDelaySec: 90,
    maxDelaySec: 185,
    strategyLabel: 'Рыночная цена (+7%)',
  };
}

export function computeRandomConsignmentResolveTs(
  strategy: ConsignmentStrategyId,
  overallConditionPct: number,
  nowTs = Date.now()
): number {
  const params = getConsignmentOfferParameters(1000, strategy);
  // Dirty or damaged vehicles stay longer on lot; clean cars sell noticeably faster
  const condDelayMult = overallConditionPct >= 90 ? 0.82 : overallConditionPct < 60 ? 1.38 : 1.0;
  const span = params.maxDelaySec - params.minDelaySec;
  const rndSec = (params.minDelaySec + Math.random() * span) * condDelayMult;
  return nowTs + Math.round(rndSec * 1000);
}

/**
 * Computes direct NPC buyer offer & mood response when player sells/buys a vehicle via live haggling.
 */
export function evaluateNpcHaggleTurn(params: {
  mode: 'buy_from_seller' | 'sell_to_buyer';
  fairValueUsd: number;
  npcTargetPriceUsd: number;
  playerProposalUsd: number;
  currentMoodPct: number;
  attemptNum: number;
}): {
  accepted: boolean;
  walkedAway: boolean;
  nextMoodPct: number;
  counterOfferUsd: number;
  npcReply: string;
} {
  const {
    mode,
    fairValueUsd,
    npcTargetPriceUsd,
    playerProposalUsd,
    currentMoodPct,
    attemptNum,
  } = params;

  if (mode === 'buy_from_seller') {
    const gapRatio = (npcTargetPriceUsd - playerProposalUsd) / Math.max(100, npcTargetPriceUsd);
    if (playerProposalUsd >= npcTargetPriceUsd * 0.96) {
      return {
        accepted: true,
        walkedAway: false,
        nextMoodPct: Math.min(100, currentMoodPct + 12),
        counterOfferUsd: playerProposalUsd,
        npcReply: 'Договорились! Цена честная, оформляем документы прямо сейчас.',
      };
    }
    const minOk = Math.max(fairValueUsd * 0.72, npcTargetPriceUsd * 0.8);
    if (gapRatio > 0.34 || attemptNum >= 4) {
      const moodDrop = gapRatio > 0.34 ? 32 : 24;
      const nextMood = Math.max(0, currentMoodPct - moodDrop);
      if (nextMood <= 15) {
        return {
          accepted: false,
          walkedAway: true,
          nextMoodPct: 0,
          counterOfferUsd: npcTargetPriceUsd,
          npcReply: 'За копейки отдавать не буду. Поищу другого покупателя!',
        };
      }
      const counter = Math.round(((npcTargetPriceUsd + minOk) * 0.5) / 10) * 10;
      return {
        accepted: false,
        walkedAway: false,
        nextMoodPct: nextMood,
        counterOfferUsd: counter,
        npcReply: `Слишком мало просите. Моя крайняя скидка — $${counter}, ниже не уступлю.`,
      };
    }
    if (playerProposalUsd >= minOk && currentMoodPct >= 35) {
      return {
        accepted: true,
        walkedAway: false,
        nextMoodPct: currentMoodPct - 6,
        counterOfferUsd: playerProposalUsd,
        npcReply: 'Ладно, вижу вы разбираетесь в машинах — забирайте за эту сумму!',
      };
    }
    const nextMood = Math.max(10, currentMoodPct - Math.round(14 + gapRatio * 40));
    const stepCounter =
      Math.round((npcTargetPriceUsd - (npcTargetPriceUsd - playerProposalUsd) * 0.45) / 10) * 10;
    return {
      accepted: false,
      walkedAway: nextMood <= 12,
      nextMoodPct: nextMood,
      counterOfferUsd: Math.max(Math.round(minOk / 10) * 10, stepCounter),
      npcReply:
        nextMood <= 12
          ? 'Не тратьте моё время, сделка отменяется.'
          : `Давайте сойдёмся ближе к делу — отдаю за $${Math.max(Math.round(minOk / 10) * 10, stepCounter)}.`,
    };
  }

  // Sell player's restored/owned car to buyer NPC
  const askPremiumRatio = (playerProposalUsd - fairValueUsd) / Math.max(100, fairValueUsd);
  const maxWilling = Math.round((fairValueUsd * 1.19) / 10) * 10;
  if (playerProposalUsd <= fairValueUsd * 1.06) {
    return {
      accepted: true,
      walkedAway: false,
      nextMoodPct: Math.min(100, currentMoodPct + 10),
      counterOfferUsd: playerProposalUsd,
      npcReply: 'Отличное состояние! Сразу перевожу деньги, ключи мне!',
    };
  }
  if (playerProposalUsd <= maxWilling && currentMoodPct >= 42 && attemptNum <= 3) {
    if (askPremiumRatio <= 0.14 || Math.random() < 0.55) {
      return {
        accepted: true,
        walkedAway: false,
        nextMoodPct: currentMoodPct - 8,
        counterOfferUsd: playerProposalUsd,
        npcReply: 'Машина ухоженная, уговорили. Беру по вашей цене!',
      };
    }
  }
  const drop = Math.round(14 + Math.max(0, askPremiumRatio - 0.08) * 55);
  const nextMood = Math.max(0, currentMoodPct - drop);
  if (nextMood <= 12 || attemptNum >= 4) {
    return {
      accepted: false,
      walkedAway: true,
      nextMoodPct: 0,
      counterOfferUsd: fairValueUsd,
      npcReply: 'Дороговато для меня, пойду посмотрю другие варианты по ряду.',
    };
  }
  const counter =
    Math.round(
      Math.min(maxWilling, (fairValueUsd * 1.08 + playerProposalUsd) * 0.5) / 10
    ) * 10;
  return {
    accepted: false,
    walkedAway: false,
    nextMoodPct: nextMood,
    counterOfferUsd: counter,
    npcReply: `Чуть дорого просите. Готов забрать прямо сейчас за $${counter}.`,
  };
}

export function createDefaultAutoBusinessState(): AutoBusinessState {
  const now = Date.now();
  return {
    dachaUnlocked: true,
    ownedMobility: createDefaultMobilityState(),
    ownedCars: [createTaxiFleetCarRecord('economy')],
    activePlayerCarId: null,
    motoConsignments: [],
    marketLots: generateAutoMarketLots(now),
    marketLotsRefreshedAtTs: now,
    crewJobs: [],
    dealsHistory: [],
    totalFlippedCarsCount: 0,
    totalFlipProfitUsd: 0,
  };
}

export function sanitizeAutoBusinessState(
  raw: unknown,
  legacyShowroomCars: number[] = [],
  careerState?: SaveData | null,
  showroomCatalogLookup?: ReadonlyArray<ShowroomCarCatalogBridge>
): AutoBusinessState {
  const def = createDefaultAutoBusinessState();
  const obj = raw && typeof raw === 'object' ? (raw as Partial<AutoBusinessState>) : {};

  // Sanitize 4 personal mobility units
  const mobOut = createDefaultMobilityState();
  if (obj.ownedMobility && typeof obj.ownedMobility === 'object') {
    for (const id of PERSONAL_MOBILITY_ORDER) {
      const m = (obj.ownedMobility as Partial<Record<PersonalMobilityId, PersonalMobilityUnitState>>)[id];
      if (m && typeof m === 'object') {
        mobOut[id] = {
          id,
          owned: typeof m.owned === 'boolean' ? m.owned : mobOut[id].owned,
          location: m.location === 'dacha_garage' ? 'dacha_garage' : 'city_garage',
          bodyHex: typeof m.bodyHex === 'string' && m.bodyHex ? m.bodyHex : mobOut[id].bodyHex,
          neonHex: typeof m.neonHex === 'string' && m.neonHex ? m.neonHex : mobOut[id].neonHex,
          bestTrickComboScore:
            typeof m.bestTrickComboScore === 'number' && Number.isFinite(m.bestTrickComboScore)
              ? Math.max(0, Math.round(m.bestTrickComboScore))
              : 0,
          totalTricksLanded:
            typeof m.totalTricksLanded === 'number' && Number.isFinite(m.totalTricksLanded)
              ? Math.max(0, Math.round(m.totalTricksLanded))
              : 0,
        };
      }
    }
  }

  // Sanitize owned cars
  const ownedCars: OwnedCarRecord[] = [];
  const seenIds = new Set<string>();
  const rawCars = Array.isArray(obj.ownedCars) ? obj.ownedCars : [];
  for (let i = 0; i < rawCars.length; i++) {
    const c = rawCars[i] as Partial<OwnedCarRecord>;
    if (!c || typeof c.id !== 'string' || !c.id || seenIds.has(c.id)) continue;
    seenIds.add(c.id);
    const validStorage: CarStorageState =
      c.location === 'dacha_garage' ||
      c.location === 'on_consignment' ||
      c.location === 'crew_in_service'
        ? c.location
        : 'city_garage';
    const fallbackLoc: GarageLocationId =
      c.storedLocationFallback === 'dacha_garage' ? 'dacha_garage' : 'city_garage';

    ownedCars.push({
      id: c.id,
      catalogKey: typeof c.catalogKey === 'string' ? c.catalogKey : 'used_ladacyber',
      brand: typeof c.brand === 'string' ? c.brand : 'АВТОМОБИЛЬ',
      modelName: typeof c.modelName === 'string' ? c.modelName : 'Городской седан',
      categoryLabel: typeof c.categoryLabel === 'string' ? c.categoryLabel : 'Автомобиль',
      chassisId: (c.chassisId as TrafficChassisId) || 'lada_cyber',
      sourceType:
        c.sourceType === 'showroom' ||
        c.sourceType === 'wrecked' ||
        c.sourceType === 'taxi'
          ? c.sourceType
          : 'used',
      taxiTier: c.taxiTier,
      showroomIndex: typeof c.showroomIndex === 'number' ? c.showroomIndex : undefined,
      location: validStorage,
      storedLocationFallback: fallbackLoc,
      condition: {
        bodyHealth: clampPct(c.condition?.bodyHealth, 100),
        engineHealth: clampPct(c.condition?.engineHealth, 100),
        suspensionHealth: clampPct(c.condition?.suspensionHealth, 100),
        cleanliness: clampPct(c.condition?.cleanliness, 100),
      },
      upgrades: {
        engine: clampUpg(c.upgrades?.engine),
        brakes: clampUpg(c.upgrades?.brakes),
        suspension: clampUpg(c.upgrades?.suspension),
        paintHex:
          typeof c.upgrades?.paintHex === 'string' && c.upgrades.paintHex
            ? c.upgrades.paintHex
            : '#e2e8f0',
        neonHex:
          typeof c.upgrades?.neonHex === 'string' && c.upgrades.neonHex
            ? c.upgrades.neonHex
            : '#38bdf8',
      },
      purchasePriceUsd:
        typeof c.purchasePriceUsd === 'number' && Number.isFinite(c.purchasePriceUsd)
          ? Math.max(0, Math.round(c.purchasePriceUsd))
          : 1500,
      investedRepairUsd:
        typeof c.investedRepairUsd === 'number' && Number.isFinite(c.investedRepairUsd)
          ? Math.max(0, Math.round(c.investedRepairUsd))
          : 0,
      baseMarketValueUsd:
        typeof c.baseMarketValueUsd === 'number' && Number.isFinite(c.baseMarketValueUsd)
          ? Math.max(400, Math.round(c.baseMarketValueUsd))
          : 1800,
      acquiredAt: typeof c.acquiredAt === 'number' ? c.acquiredAt : Date.now(),
      consignmentOrder: c.consignmentOrder,
      onlineListingPriceUsd:
        typeof c.onlineListingPriceUsd === 'number' ? c.onlineListingPriceUsd : undefined,
    });
  }

  // Sync unlocked taxi tiers from careerState if missing
  const taxiLvl = careerState?.progressByProfession?.taxi_driver?.level ?? 1;
  const ownedTaxiTiers: TaxiTierId[] = ['economy'];
  if (taxiLvl >= 2) ownedTaxiTiers.push('comfort');
  if (taxiLvl >= 3) ownedTaxiTiers.push('business_vip');
  for (const tier of ownedTaxiTiers) {
    if (!ownedCars.some((c) => c.sourceType === 'taxi' && c.taxiTier === tier)) {
      ownedCars.push(createTaxiFleetCarRecord(tier));
    }
  }

  // Sync legacy ownedShowroomCars if any weren't yet mirrored as OwnedCarRecord
  if (showroomCatalogLookup && legacyShowroomCars.length > 0) {
    for (const sIdx of legacyShowroomCars) {
      if (
        !ownedCars.some((c) => c.sourceType === 'showroom' && c.showroomIndex === sIdx)
      ) {
        const spec = showroomCatalogLookup.find((x) => x.index === sIdx);
        if (spec) {
          ownedCars.push(createShowroomCarRecord(spec, 'city_garage'));
        }
      }
    }
  }

  const now = Date.now();
  const marketLots =
    Array.isArray(obj.marketLots) && obj.marketLots.length > 0
      ? obj.marketLots
      : def.marketLots;

  return {
    dachaUnlocked: true,
    ownedMobility: mobOut,
    ownedCars,
    activePlayerCarId:
      typeof obj.activePlayerCarId === 'string' &&
      ownedCars.some((c) => c.id === obj.activePlayerCarId)
        ? obj.activePlayerCarId
        : null,
    motoConsignments: Array.isArray(obj.motoConsignments) ? obj.motoConsignments : [],
    marketLots,
    marketLotsRefreshedAtTs:
      typeof obj.marketLotsRefreshedAtTs === 'number' ? obj.marketLotsRefreshedAtTs : now,
    crewJobs: Array.isArray(obj.crewJobs) ? obj.crewJobs : [],
    dealsHistory: Array.isArray(obj.dealsHistory) ? obj.dealsHistory.slice(0, 40) : [],
    totalFlippedCarsCount:
      typeof obj.totalFlippedCarsCount === 'number' ? Math.max(0, obj.totalFlippedCarsCount) : 0,
    totalFlipProfitUsd:
      typeof obj.totalFlipProfitUsd === 'number' ? Math.round(obj.totalFlipProfitUsd) : 0,
  };
}
