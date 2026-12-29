import { getResidentialEntranceForPlot, ResidentialEntranceAnchor } from './cityBuildings';
import { CITY_BLOCK_PITCH, getDistrictName } from './roadCurve';
import { WeatherPreset } from './types';

export type PizzaOrderType = 'standard' | 'express' | 'night' | 'bad_weather' | 'far_district';
export type PizzaDeliveryPhase = 'picking_up' | 'delivering';
export type PizzaDeliveryGrade = 'S' | 'A' | 'B' | 'C';
export type PizzeriaId = 'napoli' | 'roma' | 'milano' | 'tokyo';
export type PizzaClientCharKind =
  | 'male'
  | 'female'
  | 'elderly_man'
  | 'elderly_woman'
  | 'student'
  | 'rapper'
  | 'musician';

export interface PizzeriaLocation {
  id: PizzeriaId;
  name: string;
  shortName: string;
  subtitle: string;
  zoneKey: string;
  brandColorHex: string;
  accentHex: string;
  apronHex: number;
  packType: 'box' | 'bag';
  logoMotif: string;
  worldX: number;
  worldZ: number;
  doorWorldX: number;
  doorWorldZ: number;
  waiterTargetX: number;
  waiterTargetZ: number;
  facingYaw: number;
}

export interface PizzaDeliveryPoint {
  id: string;
  title: string;
  addressLabel: string;
  districtLabel: string;
  clientType: string;
  worldX: number;
  worldZ: number;
  doorWorldX: number;
  doorWorldZ: number;
  porchWorldX: number;
  porchWorldZ: number;
  approachWorldX: number;
  approachWorldZ: number;
  facingYaw: number;
  hasElevatedStairs: boolean;
  porchNum: number;
}

export interface PizzeriaReputationEntry {
  reputation: number; // -20..100
  deliveries: number;
  failed: number;
  bonusEarnedTotal: number;
}

export interface PizzaClientProfile {
  clientId: string;
  name: string;
  charKind: PizzaClientCharKind;
  appearanceSeed: number;
  pointId: string;
  apartment: number;
  loyaltyLevel: number; // 1..5
  ordersCount: number;
  totalTipsCredits: number;
  lastOrderedAt: number;
}

export interface PizzaOrderOffer {
  offerId: string;
  orderName: string;
  pizzaTitle: string;
  type: PizzaOrderType;
  isAgencyVip: boolean;
  pizzeriaId: PizzeriaId;
  targetPointId: string;
  maxTimeSec: number;
  baseCredits: number;
  estimatedTipCredits: number;
  requiresWeather?: WeatherPreset;
  clientId?: string;
  clientName?: string;
  clientIsRepeat?: boolean;
  clientLoyaltyLevel?: number;
  clientAppearanceSeed?: number;
  clientCharKind?: PizzaClientCharKind;
  clientApartment?: number;
}

export interface ActivePizzaOrder {
  orderId: string;
  orderName: string;
  pizzaTitle: string;
  type: PizzaOrderType;
  isAgencyVip: boolean;
  phase: PizzaDeliveryPhase;
  pizzeriaId: PizzeriaId;
  targetPointId: string;
  maxTimeSec: number;
  remainingSec: number;
  warmthPct: number; // 0..100 (maps to ~38°C..94°C)
  integrityPct: number; // 0..100 thermo-box condition
  impactCount: number;
  nearMissesInRun: number;
  distanceTraveledM: number;
  drivingTimeSec: number;
  peakSpeedKmh: number;
  baseCredits: number;
  weatherModeAtAccept: WeatherPreset;
  startedAt: number;
  pickedUpAt: number | null;
  updatedAt: number;
  clientId: string;
  clientName: string;
  clientIsRepeat: boolean;
  clientLoyaltyLevel: number;
  clientAppearanceSeed: number;
  clientCharKind: PizzaClientCharKind;
  clientApartment: number;
}

export interface PizzaOrderHistoryEntry {
  orderId: string;
  pizzeriaId: PizzeriaId;
  pizzaTitle: string;
  targetTitle: string;
  clientName: string;
  type: PizzaOrderType;
  isAgencyVip: boolean;
  grade: PizzaDeliveryGrade;
  totalCredits: number;
  pizzeriaRepDelta: number;
  timeUsedSec: number;
  integrityPct: number;
  warmthPct: number;
  completedAt: number;
}

export interface DeliveryAgencyState {
  unlocked: boolean;
  brandName: string;
  unlockedAt: number | null;
  level: number;
  passiveDividendPool: number;
  totalVipCompleted: number;
}

export interface PizzaProfessionState {
  rank: number; // 1..5
  xp: number;
  reputation: number;
  totalDeliveries: number;
  perfectDeliveries: number; // S-grade deliveries
  failedDeliveries: number;
  totalEarnings: number;
  completedOrdersByType: Record<PizzaOrderType, number>;
  completedPointIds: string[];
  pizzeriaReputations: Record<PizzeriaId, PizzeriaReputationEntry>;
  clientRegistry: PizzaClientProfile[];
  orderHistory: PizzaOrderHistoryEntry[];
  activeOrder: ActivePizzaOrder | null;
  deliveryAgency: DeliveryAgencyState;
}

export interface PizzaCareerRankDef {
  rank: number;
  title: string;
  minXp: number;
  minDeliveries: number;
  requiresWeatherDelivery?: boolean;
  payoutBonusPct: number;
  heatRetentionBonus: number;
  boxArmorBonus: number;
  perkSummary: string;
}

export interface PizzaDeliveryResultSummary {
  success: boolean;
  failReason?: string;
  pizzeriaId: PizzeriaId;
  pizzeriaName: string;
  orderName: string;
  pizzaTitle: string;
  targetTitle: string;
  clientName: string;
  clientApartment: number;
  clientIsRepeat: boolean;
  clientLoyaltyPrev: number;
  clientLoyaltyNext: number;
  clientReactionLine: string;
  type: PizzaOrderType;
  isAgencyVip: boolean;
  grade: PizzaDeliveryGrade;
  timeUsedSec: number;
  maxTimeSec: number;
  warmthFinalC: number;
  warmthPct: number;
  integrityPct: number;
  smoothnessPct: number;
  avgSpeedKmh: number;
  peakSpeedKmh: number;
  baseCredits: number;
  tipCredits: number;
  pizzeriaBonusCredits: number;
  weatherBonusCredits: number;
  agencyBonusCredits: number;
  perfectBonusCredits: number;
  isPerfectDelivery: boolean;
  totalCredits: number;
  xpEarned: number;
  reputationEarned: number;
  pizzeriaRepPrev: number;
  pizzeriaRepNext: number;
  pizzeriaRepDelta: number;
  pizzeriaPayMult: number;
  previousRank: number;
  newRank: number;
  agencyUnlockedNow: boolean;
}

export const PIZZA_PICKUP_RADIUS_METERS = 34;
export const PIZZA_DROPOFF_RADIUS_METERS = 34;
export const MAX_PIZZA_HISTORY_ITEMS = 12;
export const MAX_PIZZA_CLIENTS = 24;
export const DEFAULT_PIZZERIA_REPUTATION = 20;

export const PIZZERIA_IDS: readonly PizzeriaId[] = ['napoli', 'roma', 'milano', 'tokyo'];

export const ORDER_TYPE_META: Record<
  PizzaOrderType,
  {
    label: string;
    shortLabel: string;
    payoutMult: number;
    repMult: number;
    xpMult: number;
    timeMult: number;
    heatDecayPerSec: number;
  }
> = {
  standard: {
    label: 'Обычный заказ',
    shortLabel: 'Обычный',
    payoutMult: 1.0,
    repMult: 1.0,
    xpMult: 1.0,
    timeMult: 1.0,
    heatDecayPerSec: 0.42,
  },
  express: {
    label: 'Срочный экспресс',
    shortLabel: 'Срочный',
    payoutMult: 1.45,
    repMult: 1.35,
    xpMult: 1.35,
    timeMult: 0.72,
    heatDecayPerSec: 0.55,
  },
  night: {
    label: 'Ночной заказ',
    shortLabel: 'Ночной',
    payoutMult: 1.35,
    repMult: 1.45,
    xpMult: 1.3,
    timeMult: 0.92,
    heatDecayPerSec: 0.48,
  },
  bad_weather: {
    label: 'В плохую погоду',
    shortLabel: 'Непогода',
    payoutMult: 1.65,
    repMult: 1.65,
    xpMult: 1.55,
    timeMult: 1.05,
    heatDecayPerSec: 0.68,
  },
  far_district: {
    label: 'Заказ в отдалённый район',
    shortLabel: 'Дальний район',
    payoutMult: 1.75,
    repMult: 1.55,
    xpMult: 1.6,
    timeMult: 1.28,
    heatDecayPerSec: 0.34,
  },
};

const QUAD_OFFSETS_LOCAL: ReadonlyArray<[number, number, number]> = [
  [-54, -54, Math.PI],
  [54, -54, Math.PI / 2],
  [-54, 54, -Math.PI / 2],
  [54, 54, 0],
];

function computeVenueLocalWorld(
  bx: number,
  bz: number,
  q: number,
  lx: number,
  lz: number
): { worldX: number; worldZ: number; facingYaw: number } {
  const blockCenterX = (bx + 0.5) * CITY_BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * CITY_BLOCK_PITCH;
  const [qx, qz, qRot] = QUAD_OFFSETS_LOCAL[q];
  const cosR = Math.cos(qRot);
  const sinR = Math.sin(qRot);
  return {
    worldX: Number((blockCenterX + qx + lx * cosR + lz * sinR).toFixed(2)),
    worldZ: Number((blockCenterZ + qz - lx * sinR + lz * cosR).toFixed(2)),
    facingYaw: Math.atan2(sinR, cosR),
  };
}

function buildPizzeriaEntry(
  id: PizzeriaId,
  name: string,
  shortName: string,
  subtitle: string,
  bx: number,
  bz: number,
  q: number,
  doorLx: number,
  doorLz: number,
  apronLz: number,
  brandColorHex: string,
  accentHex: string,
  apronHex: number,
  packType: 'box' | 'bag',
  logoMotif: string
): PizzeriaLocation {
  const apron = computeVenueLocalWorld(bx, bz, q, doorLx, apronLz);
  const door = computeVenueLocalWorld(bx, bz, q, doorLx, doorLz);
  const target = computeVenueLocalWorld(bx, bz, q, doorLx, doorLz + 5.2);
  return {
    id,
    name,
    shortName,
    subtitle,
    zoneKey: `${bx},${bz},${q}`,
    brandColorHex,
    accentHex,
    apronHex,
    packType,
    logoMotif,
    worldX: Math.round(apron.worldX),
    worldZ: Math.round(apron.worldZ),
    doorWorldX: door.worldX,
    doorWorldZ: door.worldZ,
    waiterTargetX: target.worldX,
    waiterTargetZ: target.worldZ,
    facingYaw: apron.facingYaw,
  };
}

// 4 Distinct Branded 3D Pizzerias across City Districts
export const PIZZERIA_LOCATIONS: PizzeriaLocation[] = [
  buildPizzeriaEntry(
    'napoli',
    'NAPOLI ПЕЧЬ-ПИЦЦЕРИЯ',
    'NAPOLI',
    'Дровяная печь · Итальянская классика',
    0,
    -1,
    1,
    0,
    6.25,
    21.0,
    '#dc2626',
    '#22c55e',
    0x15803d,
    'box',
    'Дровяная печь · Коробка Tri-Color'
  ),
  buildPizzeriaEntry(
    'roma',
    'ROMA PIZZA 24/7',
    'ROMA 24/7',
    'Римская пицца круглосуточно · У клуба Eclipse',
    -1,
    -1,
    2,
    8.6,
    9.85,
    21.0,
    '#b91c1c',
    '#facc15',
    0x991b1b,
    'box',
    'Золотая арка · Бордовая коробка'
  ),
  buildPizzeriaEntry(
    'milano',
    'MILANO EXPRESS PIZZERIA',
    'MILANO',
    'Скоростная доставка · Термопакеты Милан',
    -1,
    1,
    2,
    0,
    5.65,
    20.5,
    '#0284c7',
    '#22d3ee',
    0x0369a1,
    'bag',
    'Крылатый ломтик · Бирюзовый термопакет'
  ),
  buildPizzeriaEntry(
    'tokyo',
    'TOKYO CYBER SLICE',
    'TOKYO',
    'Неоновая пиццерия · Ночные кварталы',
    0,
    -3,
    1,
    0,
    5.65,
    20.5,
    '#7e22ce',
    '#f59e0b',
    0x6b21a8,
    'box',
    'Неон-треугольник · Чёрно-янтарная коробка'
  ),
];

function buildResidentialDeliveryPoint(
  id: string,
  title: string,
  streetAddress: string,
  bx: number,
  bz: number,
  q: number,
  porchIdx: number
): PizzaDeliveryPoint {
  const anchor: ResidentialEntranceAnchor | null = getResidentialEntranceForPlot(bx, bz, q, porchIdx);
  if (anchor) {
    const wx = Math.round(anchor.approachWorldX);
    const wz = Math.round(anchor.approachWorldZ);
    return {
      id,
      title,
      addressLabel: `${streetAddress} · Подъезд ${anchor.porchNum} (домофон)`,
      districtLabel: getDistrictName(wx, wz),
      clientType: 'Жилой многоэтажный дом',
      worldX: wx,
      worldZ: wz,
      doorWorldX: anchor.doorWorldX,
      doorWorldZ: anchor.doorWorldZ,
      porchWorldX: anchor.porchWorldX,
      porchWorldZ: anchor.porchWorldZ,
      approachWorldX: anchor.approachWorldX,
      approachWorldZ: anchor.approachWorldZ,
      facingYaw: anchor.facingYaw,
      hasElevatedStairs: anchor.hasElevatedStairs,
      porchNum: anchor.porchNum,
    };
  }
  const fb = computeVenueLocalWorld(bx, bz, q, 0, 15.3);
  const door = computeVenueLocalWorld(bx, bz, q, 0, 10.1);
  return {
    id,
    title,
    addressLabel: `${streetAddress} · Подъезд ${porchIdx + 1} (домофон)`,
    districtLabel: getDistrictName(fb.worldX, fb.worldZ),
    clientType: 'Жилой многоэтажный дом',
    worldX: Math.round(fb.worldX),
    worldZ: Math.round(fb.worldZ),
    doorWorldX: door.worldX,
    doorWorldZ: door.worldZ,
    porchWorldX: door.worldX,
    porchWorldZ: door.worldZ,
    approachWorldX: fb.worldX,
    approachWorldZ: fb.worldZ,
    facingYaw: fb.facingYaw + Math.PI,
    hasElevatedStairs: true,
    porchNum: porchIdx + 1,
  };
}

// 8 Real Multi-Story Residential Apartment Buildings with exact stairs, steel doors & ДОМОФОН
export const PIZZA_DELIVERY_POINTS: PizzaDeliveryPoint[] = [
  buildResidentialDeliveryPoint(
    'res_central_court',
    'ЖК «Центральный Двор»',
    'ул. Садовая, д. 12',
    0,
    -2,
    0,
    0
  ),
  buildResidentialDeliveryPoint(
    'res_south_tower',
    'ЖК «Южная Башня»',
    'Центральный пр-т, д. 44',
    0,
    1,
    1,
    0
  ),
  buildResidentialDeliveryPoint(
    'res_east_park',
    'Дом у Вокзального сквера',
    'Восточный б-р, д. 8',
    1,
    -2,
    1,
    0
  ),
  buildResidentialDeliveryPoint(
    'res_east_proezd',
    'ЖК «Тихий Проезд»',
    'Восточный проезд, д. 19',
    1,
    -2,
    3,
    0
  ),
  buildResidentialDeliveryPoint(
    'res_west_alley',
    'ЖК «Западная Аллея»',
    'Западная аллея, д. 7',
    -2,
    -1,
    1,
    1
  ),
  buildResidentialDeliveryPoint(
    'res_old_quarter',
    'Дом «Старый Квартал»',
    'ул. Старомосковская, д. 3',
    -2,
    0,
    1,
    0
  ),
  buildResidentialDeliveryPoint(
    'res_sobor_nab',
    'ЖК «Соборная Набережная»',
    'Соборная наб., д. 26',
    1,
    1,
    2,
    0
  ),
  buildResidentialDeliveryPoint(
    'res_north_blvd',
    'ЖК «Северный Бульвар»',
    'Северный б-р, д. 51',
    -1,
    -4,
    3,
    1
  ),
];

export const PIZZA_CAREER_RANKS: PizzaCareerRankDef[] = [
  {
    rank: 1,
    title: 'Стажёр-развозчик',
    minXp: 0,
    minDeliveries: 0,
    payoutBonusPct: 0,
    heatRetentionBonus: 0,
    boxArmorBonus: 0,
    perkSummary: 'Базовые смены во всех 4 пиццериях города',
  },
  {
    rank: 2,
    title: 'Ночной райдер',
    minXp: 120,
    minDeliveries: 3,
    payoutBonusPct: 10,
    heatRetentionBonus: 0.08,
    boxArmorBonus: 0.05,
    perkSummary: '+10% к оплате · бонус к репутации в сетях пиццерий',
  },
  {
    rank: 3,
    title: 'Экспресс-мастер',
    minXp: 320,
    minDeliveries: 6,
    payoutBonusPct: 20,
    heatRetentionBonus: 0.2,
    boxArmorBonus: 0.12,
    perkSummary: '+20% к оплате · термобокс держит жар на 20% дольше',
  },
  {
    rank: 4,
    title: 'Шеф-курьер мегаполиса',
    minXp: 620,
    minDeliveries: 10,
    requiresWeatherDelivery: true,
    payoutBonusPct: 30,
    heatRetentionBonus: 0.28,
    boxArmorBonus: 0.2,
    perkSummary: '+30% к оплате · защита груза от ударов +20%',
  },
  {
    rank: 5,
    title: 'Владелец службы доставки',
    minXp: 1000,
    minDeliveries: 14,
    requiresWeatherDelivery: true,
    payoutBonusPct: 45,
    heatRetentionBonus: 0.35,
    boxArmorBonus: 0.28,
    perkSummary: 'Собственный бренд службы · элитные VIP-заказы · пассивный доход',
  },
];

const PIZZA_MENU_NAMES: Record<PizzaOrderType, string[]> = {
  standard: ['Маргарита Неаполитана', 'Пепперони Классик', 'Четыре Сыра'],
  express: ['Дьявола Острая Экспресс', 'Трюфельный Хит', 'Сет «Турбо 2+1»'],
  night: ['Полуночная Прошутто', 'Неон-Буррата 24/7', 'Чёрная Парма'],
  bad_weather: ['Горячий Кальцоне Шторм', 'Двойная Ветчина и Грибы', 'Острый Сырный Комбо'],
  far_district: ['Гранд-бокс «Дальний рубеж»', 'Семейная Двойная Пепперони', 'Мега-пицца 45 см «Ночной Рейс»'],
};

const VIP_MENU_NAMES = [
  'VIP-сет «Гранд Неаполь» (6 коробок)',
  'Банкет-сет «Империал Трюфель»',
  'Корпоративный кейтеринг «Серебро»',
];

const MALE_CLIENT_NAMES = [
  'Артём Ковалёв',
  'Николай Воронов',
  'Денис Романов',
  'Тимур Исаев',
  'Антон Громов',
  'Сергей Тихонов',
  'Игорь Белов',
  'Кирилл Захаров',
  'Виктор Ефимов',
  'Алексей Соколов',
  'Максим Орлов',
  'Павел Крылов',
];

const FEMALE_CLIENT_NAMES = [
  'Екатерина Морозова',
  'Алина Смирнова',
  'Ольга Полякова',
  'Мария Демидова',
  'Виктория Новикова',
  'Дарья Лебедева',
  'София Волкова',
  'Полина Фёдорова',
  'Надежда Осипова',
  'Ксения Тарасова',
  'Анна Кузнецова',
  'Елена Андреева',
];

const ELDER_MALE_NAMES = ['Владимир Петрович', 'Геннадий Иванович', 'Борис Сергеевич', 'Юрий Николаевич'];
const ELDER_FEMALE_NAMES = ['Татьяна Алексеевна', 'Галина Михайловна', 'Людмила Васильевна', 'Вера Павловна'];

const VALID_CHAR_KINDS: readonly PizzaClientCharKind[] = [
  'male',
  'female',
  'elderly_man',
  'elderly_woman',
  'student',
  'rapper',
  'musician',
];

export function createDefaultPizzeriaReputations(): Record<PizzeriaId, PizzeriaReputationEntry> {
  return {
    napoli: { reputation: DEFAULT_PIZZERIA_REPUTATION, deliveries: 0, failed: 0, bonusEarnedTotal: 0 },
    roma: { reputation: DEFAULT_PIZZERIA_REPUTATION, deliveries: 0, failed: 0, bonusEarnedTotal: 0 },
    milano: { reputation: DEFAULT_PIZZERIA_REPUTATION, deliveries: 0, failed: 0, bonusEarnedTotal: 0 },
    tokyo: { reputation: DEFAULT_PIZZERIA_REPUTATION, deliveries: 0, failed: 0, bonusEarnedTotal: 0 },
  };
}

export function getPizzeriaSalaryMultiplier(reputation: number): number {
  const clamped = Math.max(-20, Math.min(100, reputation));
  if (clamped >= 20) {
    return Number((1 + ((clamped - 20) / 80) * 0.6).toFixed(2));
  }
  return Number((0.85 + ((clamped + 20) / 40) * 0.15).toFixed(2));
}

export function getPizzeriaBonusAmount(
  baseCredits: number,
  reputationAfter: number,
  grade: PizzaDeliveryGrade
): number {
  const repExcess = Math.max(0, reputationAfter - 15);
  if (repExcess <= 0) return 0;
  const gradeFactor = grade === 'S' ? 0.34 : grade === 'A' ? 0.24 : grade === 'B' ? 0.14 : 0.05;
  return Math.max(0, Math.round((baseCredits * (repExcess / 85) * gradeFactor) / 5) * 5);
}

export function getClientLoyaltyTipMultiplier(loyaltyLevel: number): number {
  const lv = Math.max(1, Math.min(5, Math.round(loyaltyLevel)));
  return Number((1 + (lv - 1) * 0.18).toFixed(2));
}

export function getPizzeriaReputationTierLabel(rep: number): string {
  if (rep >= 80) return 'Легенда сети';
  if (rep >= 55) return 'Любимый курьер';
  if (rep >= 32) return 'Надёжный партнёр';
  if (rep >= 10) return 'Штатный курьер';
  return 'На испытательном';
}

function generateUniqueResident(seed: number, pointId: string): {
  clientId: string;
  name: string;
  charKind: PizzaClientCharKind;
  appearanceSeed: number;
  apartment: number;
} {
  const h = Math.abs((seed * 2654435761) | 0);
  const bucket = h % 12;
  let charKind: PizzaClientCharKind;
  let name: string;

  if (bucket <= 3) {
    charKind = 'female';
    name = FEMALE_CLIENT_NAMES[(h + 3) % FEMALE_CLIENT_NAMES.length];
  } else if (bucket <= 7) {
    charKind = 'male';
    name = MALE_CLIENT_NAMES[(h + 5) % MALE_CLIENT_NAMES.length];
  } else if (bucket === 8) {
    charKind = 'student';
    name = (h % 2 === 0 ? MALE_CLIENT_NAMES : FEMALE_CLIENT_NAMES)[(h + 7) % 12];
  } else if (bucket === 9) {
    charKind = 'rapper';
    name = MALE_CLIENT_NAMES[(h + 2) % MALE_CLIENT_NAMES.length];
  } else if (bucket === 10) {
    charKind = 'musician';
    name = (h % 2 === 0 ? MALE_CLIENT_NAMES : FEMALE_CLIENT_NAMES)[(h + 9) % 12];
  } else if (h % 2 === 0) {
    charKind = 'elderly_woman';
    name = ELDER_FEMALE_NAMES[h % ELDER_FEMALE_NAMES.length];
  } else {
    charKind = 'elderly_man';
    name = ELDER_MALE_NAMES[h % ELDER_MALE_NAMES.length];
  }

  const apartment = 2 + (h % 71);
  const appearanceSeed = 1000 + (h % 89000);
  const clientId = `res_${pointId}_${appearanceSeed}_${apartment}`;
  return { clientId, name, charKind, appearanceSeed, apartment };
}

export function getWaiterHandoffLine(
  pizzeria: PizzeriaLocation,
  orderType: PizzaOrderType,
  pizzaTitle: string
): string {
  if (orderType === 'express') {
    return `Срочный заказ из ${pizzeria.shortName}! «${pizzaTitle}» — только из печи, летите!`;
  }
  if (orderType === 'bad_weather') {
    return `Аккуратнее в такую погоду! Вот термоупаковка ${pizzeria.shortName}: «${pizzaTitle}».`;
  }
  if (orderType === 'night') {
    return `Ночная смена ${pizzeria.shortName}. Передаю «${pizzaTitle}», берегите тепло!`;
  }
  if (orderType === 'far_district') {
    return `Дальний рейс от ${pizzeria.shortName}! Термобокс усилен, впереди дальний район — удачи!`;
  }
  return `Заказ от ${pizzeria.shortName} готов! Вот ваша «${pizzaTitle}». Хорошей дороги!`;
}

export function createDefaultPizzaProfessionState(): PizzaProfessionState {
  return {
    rank: 1,
    xp: 0,
    reputation: 0,
    totalDeliveries: 0,
    perfectDeliveries: 0,
    failedDeliveries: 0,
    totalEarnings: 0,
    completedOrdersByType: {
      standard: 0,
      express: 0,
      night: 0,
      bad_weather: 0,
      far_district: 0,
    },
    completedPointIds: [],
    pizzeriaReputations: createDefaultPizzeriaReputations(),
    clientRegistry: [],
    orderHistory: [],
    activeOrder: null,
    deliveryAgency: {
      unlocked: false,
      brandName: 'NEON SLICE EXPRESS',
      unlockedAt: null,
      level: 1,
      passiveDividendPool: 0,
      totalVipCompleted: 0,
    },
  };
}

export function getPizzeriaById(id: PizzeriaId | string | undefined): PizzeriaLocation {
  return PIZZERIA_LOCATIONS.find((p) => p.id === id) || PIZZERIA_LOCATIONS[0];
}

export function getDeliveryPointById(id: string | undefined): PizzaDeliveryPoint {
  return PIZZA_DELIVERY_POINTS.find((pt) => pt.id === id) || PIZZA_DELIVERY_POINTS[0];
}

export function getCareerRankDef(rank: number): PizzaCareerRankDef {
  return PIZZA_CAREER_RANKS.find((r) => r.rank === rank) || PIZZA_CAREER_RANKS[0];
}

export function computeCareerRank(state: PizzaProfessionState): number {
  let achieved = 1;
  for (const def of PIZZA_CAREER_RANKS) {
    const meetsXp = state.xp >= def.minXp;
    const meetsDeliveries = state.totalDeliveries >= def.minDeliveries;
    const meetsWeather =
      !def.requiresWeatherDelivery || (state.completedOrdersByType.bad_weather || 0) >= 1;
    if (meetsXp && meetsDeliveries && meetsWeather) {
      achieved = def.rank;
    }
  }
  return achieved;
}

export function sanitizePizzaProfessionState(raw: unknown): PizzaProfessionState {
  const def = createDefaultPizzaProfessionState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return def;
  }
  const r = raw as any;
  const num = (v: unknown, fallback = 0) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : fallback;
  const signedInt = (v: unknown, fallback: number, min: number, max: number) =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.max(min, Math.min(max, Math.round(v)))
      : fallback;

  const completedOrdersByType: Record<PizzaOrderType, number> = {
    standard: Math.floor(num(r.completedOrdersByType?.standard, 0)),
    express: Math.floor(num(r.completedOrdersByType?.express, 0)),
    night: Math.floor(num(r.completedOrdersByType?.night, 0)),
    bad_weather: Math.floor(num(r.completedOrdersByType?.bad_weather, 0)),
    far_district: Math.floor(num(r.completedOrdersByType?.far_district, 0)),
  };

  const validPointIds = new Set(PIZZA_DELIVERY_POINTS.map((p) => p.id));
  const completedPointIds: string[] = Array.isArray(r.completedPointIds)
    ? Array.from(
        new Set(
          r.completedPointIds.filter(
            (id: unknown): id is string => typeof id === 'string' && validPointIds.has(id)
          )
        )
      )
    : [];

  const pizzeriaReputations = createDefaultPizzeriaReputations();
  if (r.pizzeriaReputations && typeof r.pizzeriaReputations === 'object') {
    for (const pid of PIZZERIA_IDS) {
      const entry = r.pizzeriaReputations[pid];
      if (entry && typeof entry === 'object') {
        pizzeriaReputations[pid] = {
          reputation: signedInt(entry.reputation, DEFAULT_PIZZERIA_REPUTATION, -20, 100),
          deliveries: Math.floor(num(entry.deliveries, 0)),
          failed: Math.floor(num(entry.failed, 0)),
          bonusEarnedTotal: Math.floor(num(entry.bonusEarnedTotal, 0)),
        };
      }
    }
  }

  const clientRegistry: PizzaClientProfile[] = Array.isArray(r.clientRegistry)
    ? r.clientRegistry
        .filter(
          (c: any) =>
            c &&
            typeof c === 'object' &&
            typeof c.clientId === 'string' &&
            typeof c.name === 'string'
        )
        .slice(0, MAX_PIZZA_CLIENTS)
        .map((c: any) => {
          const point = getDeliveryPointById(c.pointId);
          const charKind: PizzaClientCharKind = VALID_CHAR_KINDS.includes(c.charKind)
            ? c.charKind
            : 'male';
          return {
            clientId: String(c.clientId).slice(0, 64),
            name: String(c.name).slice(0, 36),
            charKind,
            appearanceSeed: Math.floor(num(c.appearanceSeed, 1000)),
            pointId: point.id,
            apartment: Math.max(1, Math.min(99, Math.floor(num(c.apartment, 12)))),
            loyaltyLevel: Math.max(1, Math.min(5, Math.floor(num(c.loyaltyLevel, 1)))),
            ordersCount: Math.max(1, Math.floor(num(c.ordersCount, 1))),
            totalTipsCredits: Math.floor(num(c.totalTipsCredits, 0)),
            lastOrderedAt: num(c.lastOrderedAt, Date.now()),
          };
        })
    : [];

  const orderHistory: PizzaOrderHistoryEntry[] = Array.isArray(r.orderHistory)
    ? r.orderHistory
        .filter(
          (item: any) =>
            item &&
            typeof item === 'object' &&
            typeof item.orderId === 'string' &&
            typeof item.targetTitle === 'string'
        )
        .slice(0, MAX_PIZZA_HISTORY_ITEMS)
        .map((item: any) => ({
          orderId: item.orderId,
          pizzeriaId: getPizzeriaById(item.pizzeriaId).id,
          pizzaTitle: typeof item.pizzaTitle === 'string' ? item.pizzaTitle : 'Пицца',
          targetTitle: item.targetTitle,
          clientName: typeof item.clientName === 'string' ? item.clientName : 'Жилец дома',
          type:
            item.type === 'express' ||
            item.type === 'night' ||
            item.type === 'bad_weather' ||
            item.type === 'far_district'
              ? item.type
              : 'standard',
          isAgencyVip: Boolean(item.isAgencyVip),
          grade:
            item.grade === 'S' || item.grade === 'A' || item.grade === 'B' || item.grade === 'C'
              ? item.grade
              : 'B',
          totalCredits: Math.floor(num(item.totalCredits, 0)),
          pizzeriaRepDelta: signedInt(item.pizzeriaRepDelta, 0, -30, 30),
          timeUsedSec: Math.round(num(item.timeUsedSec, 0)),
          integrityPct: Math.min(100, Math.round(num(item.integrityPct, 100))),
          warmthPct: Math.min(100, Math.round(num(item.warmthPct, 80))),
          completedAt: num(item.completedAt, Date.now()),
        }))
    : [];

  let activeOrder: ActivePizzaOrder | null = null;
  if (r.activeOrder && typeof r.activeOrder === 'object' && typeof r.activeOrder.orderId === 'string') {
    const ao = r.activeOrder;
    const pizzeria = getPizzeriaById(ao.pizzeriaId);
    const point = getDeliveryPointById(ao.targetPointId);
    const orderType: PizzaOrderType =
      ao.type === 'express' ||
      ao.type === 'night' ||
      ao.type === 'bad_weather' ||
      ao.type === 'far_district'
        ? ao.type
        : 'standard';
    const maxTimeSec = Math.max(25, Math.floor(num(ao.maxTimeSec, 75)));
    const fallbackClient = generateUniqueResident(Math.floor(num(ao.startedAt, 1000)), point.id);
    const clientCharKind: PizzaClientCharKind = VALID_CHAR_KINDS.includes(ao.clientCharKind)
      ? ao.clientCharKind
      : fallbackClient.charKind;

    activeOrder = {
      orderId: ao.orderId,
      orderName: typeof ao.orderName === 'string' ? ao.orderName : ORDER_TYPE_META[orderType].label,
      pizzaTitle: typeof ao.pizzaTitle === 'string' ? ao.pizzaTitle : 'Пицца Маргарита',
      type: orderType,
      isAgencyVip: Boolean(ao.isAgencyVip),
      phase: ao.phase === 'delivering' ? 'delivering' : 'picking_up',
      pizzeriaId: pizzeria.id,
      targetPointId: point.id,
      maxTimeSec,
      remainingSec: Math.min(maxTimeSec, Math.max(1, num(ao.remainingSec, maxTimeSec))),
      warmthPct: Math.min(100, Math.max(0, num(ao.warmthPct, 96))),
      integrityPct: Math.min(100, Math.max(0, num(ao.integrityPct, 100))),
      impactCount: Math.floor(num(ao.impactCount, 0)),
      nearMissesInRun: Math.floor(num(ao.nearMissesInRun, 0)),
      distanceTraveledM: num(ao.distanceTraveledM, 0),
      drivingTimeSec: num(ao.drivingTimeSec, 0),
      peakSpeedKmh: num(ao.peakSpeedKmh, 0),
      baseCredits: Math.max(15, Math.floor(num(ao.baseCredits, 35))),
      weatherModeAtAccept:
        ao.weatherModeAtAccept === 'wet' ||
        ao.weatherModeAtAccept === 'rain' ||
        ao.weatherModeAtAccept === 'sunset'
          ? ao.weatherModeAtAccept
          : 'clear',
      startedAt: num(ao.startedAt, Date.now()),
      pickedUpAt: typeof ao.pickedUpAt === 'number' ? ao.pickedUpAt : null,
      updatedAt: num(ao.updatedAt, Date.now()),
      clientId: typeof ao.clientId === 'string' ? ao.clientId : fallbackClient.clientId,
      clientName: typeof ao.clientName === 'string' ? ao.clientName : fallbackClient.name,
      clientIsRepeat: Boolean(ao.clientIsRepeat),
      clientLoyaltyLevel: Math.max(1, Math.min(5, Math.floor(num(ao.clientLoyaltyLevel, 1)))),
      clientAppearanceSeed: Math.floor(num(ao.clientAppearanceSeed, fallbackClient.appearanceSeed)),
      clientCharKind,
      clientApartment: Math.max(
        1,
        Math.min(99, Math.floor(num(ao.clientApartment, fallbackClient.apartment)))
      ),
    };
  }

  const agencyRaw = r.deliveryAgency && typeof r.deliveryAgency === 'object' ? r.deliveryAgency : {};
  const baseState: PizzaProfessionState = {
    rank: Math.max(1, Math.min(5, Math.floor(num(r.rank, 1)))),
    xp: Math.floor(num(r.xp, 0)),
    reputation: Math.floor(num(r.reputation, 0)),
    totalDeliveries: Math.floor(num(r.totalDeliveries, 0)),
    perfectDeliveries: Math.floor(num(r.perfectDeliveries, 0)),
    failedDeliveries: Math.floor(num(r.failedDeliveries, 0)),
    totalEarnings: Math.floor(num(r.totalEarnings, 0)),
    completedOrdersByType,
    completedPointIds,
    pizzeriaReputations,
    clientRegistry,
    orderHistory,
    activeOrder,
    deliveryAgency: {
      unlocked: Boolean(agencyRaw.unlocked),
      brandName:
        typeof agencyRaw.brandName === 'string' && agencyRaw.brandName.trim()
          ? agencyRaw.brandName.trim().slice(0, 28)
          : def.deliveryAgency.brandName,
      unlockedAt: typeof agencyRaw.unlockedAt === 'number' ? agencyRaw.unlockedAt : null,
      level: Math.max(1, Math.min(5, Math.floor(num(agencyRaw.level, 1)))),
      passiveDividendPool: Math.floor(num(agencyRaw.passiveDividendPool, 0)),
      totalVipCompleted: Math.floor(num(agencyRaw.totalVipCompleted, 0)),
    },
  };

  baseState.rank = Math.max(baseState.rank, computeCareerRank(baseState));
  if (baseState.rank >= 5 && !baseState.deliveryAgency.unlocked) {
    baseState.deliveryAgency.unlocked = true;
    baseState.deliveryAgency.unlockedAt = baseState.deliveryAgency.unlockedAt || Date.now();
  }
  return baseState;
}

export function warmthPctToCelsius(warmthPct: number): number {
  return Math.round(38 + (Math.max(0, Math.min(100, warmthPct)) / 100) * 56);
}

/**
 * Generates balanced delivery offers covering all 4 pizzerias, order types,
 * per-pizzeria reputation salary scaling, and a ~75% new / ~25% repeat client mix.
 */
export function generatePizzaOrderOffers(
  state: PizzaProfessionState,
  playerWorldX: number,
  playerWorldZ: number,
  currentWeather: WeatherPreset,
  preferredPizzeriaId?: PizzeriaId,
  seedOffset = 0
): PizzaOrderOffer[] {
  const nearestPizzeria = preferredPizzeriaId
    ? getPizzeriaById(preferredPizzeriaId)
    : getNearestPizzeriaFromWorld(playerWorldX, playerWorldZ);

  const otherPizzerias = PIZZERIA_LOCATIONS.filter((p) => p.id !== nearestPizzeria.id);
  const rankDef = getCareerRankDef(state.rank);
  const rankBonusMult = 1 + rankDef.payoutBonusPct / 100;

  const baseSeed = Math.floor(Date.now() / 1000) + state.totalDeliveries * 17 + seedOffset * 13;
  const pickPoint = (idxOffset: number, minDist = 175): PizzaDeliveryPoint => {
    const candidates = PIZZA_DELIVERY_POINTS.filter(
      (pt) => Math.hypot(pt.worldX - nearestPizzeria.worldX, pt.worldZ - nearestPizzeria.worldZ) >= minDist
    );
    const pool = candidates.length > 0 ? candidates : PIZZA_DELIVERY_POINTS;
    return pool[(baseSeed + idxOffset) % pool.length];
  };

  const pickPizzeriaForSlot = (idx: number): PizzeriaLocation => {
    if (preferredPizzeriaId) {
      // Keep the pizzeria where the player parked prominent (slots 0, 2, 4), while mixing other chains too
      return idx % 2 === 0
        ? nearestPizzeria
        : otherPizzerias[(idx + seedOffset) % otherPizzerias.length] || nearestPizzeria;
    }
    if (idx === 0 || idx === 4) return nearestPizzeria;
    return otherPizzerias[(idx - 1 + seedOffset) % otherPizzerias.length] || nearestPizzeria;
  };

  const usedRepeatIds = new Set<string>();

  const makeOffer = (
    type: PizzaOrderType,
    point: PizzaDeliveryPoint,
    idx: number,
    isVip = false
  ): PizzaOrderOffer => {
    const pizzeria = pickPizzeriaForSlot(idx);
    const pRep =
      state.pizzeriaReputations?.[pizzeria.id]?.reputation ?? DEFAULT_PIZZERIA_REPUTATION;
    const pRepSalaryMult = getPizzeriaSalaryMultiplier(pRep);

    // ~25% chance to pick a returning familiar client from clientRegistry; ~75% new unique resident
    const wantsRepeat =
      state.clientRegistry.length > 0 && (isVip ? idx % 2 === 0 : (baseSeed + idx * 5) % 4 === 1);
    let repeatClient: PizzaClientProfile | undefined;
    if (wantsRepeat) {
      const avail = state.clientRegistry.filter((c) => !usedRepeatIds.has(c.clientId));
      if (avail.length > 0) {
        repeatClient = avail[(baseSeed + idx * 3) % avail.length];
        usedRepeatIds.add(repeatClient.clientId);
      }
    }

    const pickFurthestPoint = (idxOffset: number, pizzeria: PizzeriaLocation): PizzaDeliveryPoint => {
      const sorted = [...PIZZA_DELIVERY_POINTS].sort(
        (a, b) =>
          Math.hypot(b.worldX - pizzeria.worldX, b.worldZ - pizzeria.worldZ) -
          Math.hypot(a.worldX - pizzeria.worldX, a.worldZ - pizzeria.worldZ)
      );
      const topPool = sorted.slice(0, Math.min(3, sorted.length));
      return topPool[(baseSeed + idxOffset) % topPool.length];
    };

    const assignedPoint =
      type === 'far_district'
        ? pickFurthestPoint(idx, pizzeria)
        : repeatClient
          ? getDeliveryPointById(repeatClient.pointId)
          : point;
    const freshClient = generateUniqueResident(baseSeed + idx * 97 + 19, assignedPoint.id);
    const clientId = repeatClient ? repeatClient.clientId : freshClient.clientId;
    const clientName = repeatClient ? repeatClient.name : freshClient.name;
    const clientIsRepeat = Boolean(repeatClient);
    const clientLoyaltyLevel = repeatClient ? repeatClient.loyaltyLevel : 1;
    const clientAppearanceSeed = repeatClient
      ? repeatClient.appearanceSeed
      : freshClient.appearanceSeed;
    const clientCharKind = repeatClient ? repeatClient.charKind : freshClient.charKind;
    const clientApartment = repeatClient ? repeatClient.apartment : freshClient.apartment;

    const dist = Math.hypot(
      assignedPoint.worldX - pizzeria.worldX,
      assignedPoint.worldZ - pizzeria.worldZ
    );
    const meta = ORDER_TYPE_META[type];
    const baseTime = Math.max(54, Math.min(145, Math.round(36 + dist / 10.6)));
    const maxTimeSec = Math.max(38, Math.round(baseTime * meta.timeMult));

    const vipMult = isVip ? 1.85 : 1.0;
    const rawPay = (28 + dist * 0.045) * meta.payoutMult * rankBonusMult * pRepSalaryMult * vipMult;
    const baseCredits = Math.max(15, Math.round(rawPay));
    const loyaltyTipMult = getClientLoyaltyTipMultiplier(clientLoyaltyLevel);
    const estimatedTipCredits = Math.round(baseCredits * 0.35 * loyaltyTipMult);

    const names = isVip ? VIP_MENU_NAMES : PIZZA_MENU_NAMES[type];
    const pizzaTitle = names[(baseSeed + idx) % names.length];

    return {
      offerId: `offer_${type}_${isVip ? 'vip_' : ''}${baseSeed}_${idx}`,
      orderName: isVip ? `VIP · ${state.deliveryAgency.brandName}` : meta.label,
      pizzaTitle,
      type,
      isAgencyVip: isVip,
      pizzeriaId: pizzeria.id,
      targetPointId: assignedPoint.id,
      maxTimeSec,
      baseCredits,
      estimatedTipCredits,
      requiresWeather:
        type === 'bad_weather' && currentWeather !== 'rain' && currentWeather !== 'wet'
          ? 'rain'
          : undefined,
      clientId,
      clientName,
      clientIsRepeat,
      clientLoyaltyLevel,
      clientAppearanceSeed,
      clientCharKind,
      clientApartment,
    };
  };

  const offers: PizzaOrderOffer[] = [
    makeOffer('standard', pickPoint(0, 160), 0, false),
    makeOffer('express', pickPoint(2, 200), 1, false),
    makeOffer('night', pickPoint(4, 210), 2, false),
    makeOffer('bad_weather', pickPoint(6, 195), 3, false),
    makeOffer('far_district', pickPoint(7, 420), 4, false),
  ];

  if (state.deliveryAgency.unlocked) {
    offers.unshift(makeOffer('express', pickPoint(5, 250), 5, true));
  }

  return offers;
}

export function startPizzaOrder(
  state: PizzaProfessionState,
  offer: PizzaOrderOffer,
  alreadyAtPizzeria: boolean,
  weatherModeAtAccept: WeatherPreset
): PizzaProfessionState {
  const now = Date.now();
  const sanitized = sanitizePizzaProfessionState(state);
  const existingClient = offer.clientId
    ? sanitized.clientRegistry.find((c) => c.clientId === offer.clientId)
    : undefined;
  const fallbackClient = generateUniqueResident(
    now + sanitized.totalDeliveries * 31,
    offer.targetPointId
  );

  const clientId = offer.clientId || existingClient?.clientId || fallbackClient.clientId;
  const clientName = offer.clientName || existingClient?.name || fallbackClient.name;
  const clientIsRepeat =
    typeof offer.clientIsRepeat === 'boolean' ? offer.clientIsRepeat : Boolean(existingClient);
  const clientLoyaltyLevel =
    offer.clientLoyaltyLevel ?? existingClient?.loyaltyLevel ?? 1;
  const clientAppearanceSeed =
    offer.clientAppearanceSeed ?? existingClient?.appearanceSeed ?? fallbackClient.appearanceSeed;
  const clientCharKind =
    offer.clientCharKind ?? existingClient?.charKind ?? fallbackClient.charKind;
  const clientApartment =
    offer.clientApartment ?? existingClient?.apartment ?? fallbackClient.apartment;

  const activeOrder: ActivePizzaOrder = {
    orderId: `${offer.offerId}_${now}`,
    orderName: offer.orderName,
    pizzaTitle: offer.pizzaTitle,
    type: offer.type,
    isAgencyVip: offer.isAgencyVip,
    phase: alreadyAtPizzeria ? 'delivering' : 'picking_up',
    pizzeriaId: getPizzeriaById(offer.pizzeriaId).id,
    targetPointId: getDeliveryPointById(offer.targetPointId).id,
    maxTimeSec: offer.maxTimeSec,
    remainingSec: offer.maxTimeSec,
    warmthPct: alreadyAtPizzeria ? 98 : 100,
    integrityPct: 100,
    impactCount: 0,
    nearMissesInRun: 0,
    distanceTraveledM: 0,
    drivingTimeSec: 0,
    peakSpeedKmh: 0,
    baseCredits: offer.baseCredits,
    weatherModeAtAccept,
    startedAt: now,
    pickedUpAt: alreadyAtPizzeria ? now : null,
    updatedAt: now,
    clientId,
    clientName,
    clientIsRepeat,
    clientLoyaltyLevel,
    clientAppearanceSeed,
    clientCharKind,
    clientApartment,
  };

  return {
    ...sanitized,
    activeOrder,
  };
}

export function markPizzaPickedUp(state: PizzaProfessionState): {
  nextState: PizzaProfessionState;
  changed: boolean;
} {
  if (!state.activeOrder || state.activeOrder.phase !== 'picking_up') {
    return { nextState: state, changed: false };
  }
  const now = Date.now();
  return {
    changed: true,
    nextState: {
      ...state,
      activeOrder: {
        ...state.activeOrder,
        phase: 'delivering',
        warmthPct: 98,
        pickedUpAt: now,
        updatedAt: now,
      },
    },
  };
}

export function applyPizzaCargoImpact(
  state: PizzaProfessionState,
  rawDamagePct: number
): {
  nextState: PizzaProfessionState;
  changed: boolean;
  ruined: boolean;
} {
  if (!state.activeOrder || state.activeOrder.phase !== 'delivering' || rawDamagePct <= 0) {
    return { nextState: state, changed: false, ruined: false };
  }

  const rankDef = getCareerRankDef(state.rank);
  const effectiveDamage = Math.max(2, Math.round(rawDamagePct * (1 - rankDef.boxArmorBonus)));
  const nextIntegrity = Math.max(0, state.activeOrder.integrityPct - effectiveDamage);

  if (nextIntegrity <= 0) {
    const failed = failPizzaDelivery(
      {
        ...state,
        activeOrder: {
          ...state.activeOrder,
          integrityPct: 0,
        },
      },
      'Термобокс полностью повреждён при столкновении.'
    );
    return {
      changed: true,
      ruined: true,
      nextState: failed ? failed.nextState : { ...state, failedDeliveries: state.failedDeliveries + 1, activeOrder: null },
    };
  }

  return {
    changed: true,
    ruined: false,
    nextState: {
      ...state,
      activeOrder: {
        ...state.activeOrder,
        integrityPct: nextIntegrity,
        impactCount: state.activeOrder.impactCount + 1,
        warmthPct: Math.max(15, state.activeOrder.warmthPct - 2.5),
        updatedAt: Date.now(),
      },
    },
  };
}

export function recordPizzaNearMiss(state: PizzaProfessionState): PizzaProfessionState {
  if (!state.activeOrder || state.activeOrder.phase !== 'delivering') {
    return state;
  }
  return {
    ...state,
    activeOrder: {
      ...state.activeOrder,
      nearMissesInRun: state.activeOrder.nearMissesInRun + 1,
      updatedAt: Date.now(),
    },
  };
}

export function tickActivePizzaOrder(
  state: PizzaProfessionState,
  dt: number,
  currentWeather: WeatherPreset,
  currentSpeedKmh = 0
): {
  nextState: PizzaProfessionState;
  expired: boolean;
} {
  if (!state.activeOrder || state.activeOrder.phase !== 'delivering') {
    return { nextState: state, expired: false };
  }

  const ao = state.activeOrder;
  const meta = ORDER_TYPE_META[ao.type];
  const rankDef = getCareerRankDef(state.rank);
  const weatherHeatMult =
    currentWeather === 'rain' ? 1.32 : currentWeather === 'wet' ? 1.15 : 1.0;

  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
  const absSpeed = Math.abs(currentSpeedKmh);
  const nextDistanceM = (ao.distanceTraveledM || 0) + (absSpeed / 3.6) * safeDt;
  const nextDrivingSec = (ao.drivingTimeSec || 0) + (absSpeed > 4 ? safeDt : 0);
  const nextPeakSpeed = Math.max(ao.peakSpeedKmh || 0, Math.round(absSpeed));

  const nextRemaining = Math.max(0, ao.remainingSec - safeDt);
  const heatDrop =
    meta.heatDecayPerSec * weatherHeatMult * (1 - rankDef.heatRetentionBonus) * safeDt;
  const nextWarmth = Math.max(15, ao.warmthPct - heatDrop);

  if (nextRemaining <= 0) {
    const failed = failPizzaDelivery(
      {
        ...state,
        activeOrder: {
          ...ao,
          remainingSec: 0,
          warmthPct: nextWarmth,
          distanceTraveledM: nextDistanceM,
          drivingTimeSec: nextDrivingSec,
          peakSpeedKmh: nextPeakSpeed,
        },
      },
      'Таймер доставки истёк — клиент отменил заказ.'
    );
    return {
      expired: true,
      nextState: failed ? failed.nextState : { ...state, failedDeliveries: state.failedDeliveries + 1, activeOrder: null },
    };
  }

  return {
    expired: false,
    nextState: {
      ...state,
      activeOrder: {
        ...ao,
        remainingSec: nextRemaining,
        warmthPct: nextWarmth,
        distanceTraveledM: nextDistanceM,
        drivingTimeSec: nextDrivingSec,
        peakSpeedKmh: nextPeakSpeed,
        updatedAt: Date.now(),
      },
    },
  };
}

function upsertClientRegistry(
  registry: PizzaClientProfile[],
  ao: ActivePizzaOrder,
  nextLoyalty: number,
  tipCredits: number
): PizzaClientProfile[] {
  const existingIdx = registry.findIndex((c) => c.clientId === ao.clientId);
  const now = Date.now();
  const updatedProfile: PizzaClientProfile =
    existingIdx >= 0
      ? {
          ...registry[existingIdx],
          loyaltyLevel: nextLoyalty,
          ordersCount: registry[existingIdx].ordersCount + 1,
          totalTipsCredits: registry[existingIdx].totalTipsCredits + tipCredits,
          lastOrderedAt: now,
        }
      : {
          clientId: ao.clientId,
          name: ao.clientName,
          charKind: ao.clientCharKind,
          appearanceSeed: ao.clientAppearanceSeed,
          pointId: ao.targetPointId,
          apartment: ao.clientApartment,
          loyaltyLevel: nextLoyalty,
          ordersCount: 1,
          totalTipsCredits: tipCredits,
          lastOrderedAt: now,
        };

  const merged =
    existingIdx >= 0
      ? registry.map((c, idx) => (idx === existingIdx ? updatedProfile : c))
      : [updatedProfile, ...registry];

  if (merged.length <= MAX_PIZZA_CLIENTS) return merged;

  // Keep highest loyalty & most recent clients under MAX_PIZZA_CLIENTS (24) budget
  return [...merged]
    .sort((a, b) => {
      if (b.loyaltyLevel !== a.loyaltyLevel) return b.loyaltyLevel - a.loyaltyLevel;
      return b.lastOrderedAt - a.lastOrderedAt;
    })
    .slice(0, MAX_PIZZA_CLIENTS);
}

export function failPizzaDelivery(
  state: PizzaProfessionState,
  failReason: string
): {
  nextState: PizzaProfessionState;
  summary: PizzaDeliveryResultSummary;
} | null {
  const ao = state.activeOrder;
  if (!ao) return null;

  const pizzeria = getPizzeriaById(ao.pizzeriaId);
  const targetPoint = getDeliveryPointById(ao.targetPointId);
  const prevRepEntry = state.pizzeriaReputations?.[pizzeria.id] || {
    reputation: DEFAULT_PIZZERIA_REPUTATION,
    deliveries: 0,
    failed: 0,
    bonusEarnedTotal: 0,
  };
  const pizzeriaRepPrev = prevRepEntry.reputation;
  const pizzeriaRepDelta = -12;
  const pizzeriaRepNext = Math.max(-20, Math.min(100, pizzeriaRepPrev + pizzeriaRepDelta));

  const nextPizzeriaReps: Record<PizzeriaId, PizzeriaReputationEntry> = {
    ...createDefaultPizzeriaReputations(),
    ...(state.pizzeriaReputations || {}),
    [pizzeria.id]: {
      ...prevRepEntry,
      reputation: pizzeriaRepNext,
      failed: prevRepEntry.failed + 1,
    },
  };

  const loyaltyPrev = ao.clientLoyaltyLevel;
  const loyaltyNext = Math.max(1, loyaltyPrev - 1);
  const nextRegistry = ao.clientIsRepeat
    ? upsertClientRegistry(state.clientRegistry || [], ao, loyaltyNext, 0)
    : state.clientRegistry || [];

  const nextState: PizzaProfessionState = {
    ...state,
    reputation: Math.max(0, state.reputation - 8),
    failedDeliveries: state.failedDeliveries + 1,
    pizzeriaReputations: nextPizzeriaReps,
    clientRegistry: nextRegistry,
    activeOrder: null,
  };

  return {
    nextState,
    summary: {
      success: false,
      failReason,
      pizzeriaId: pizzeria.id,
      pizzeriaName: pizzeria.name,
      orderName: ao.orderName,
      pizzaTitle: ao.pizzaTitle,
      targetTitle: targetPoint.title,
      clientName: ao.clientName,
      clientApartment: ao.clientApartment,
      clientIsRepeat: ao.clientIsRepeat,
      clientLoyaltyPrev: loyaltyPrev,
      clientLoyaltyNext: loyaltyNext,
      clientReactionLine: 'Очень долго, пицца совсем пропала... Придётся отменить.',
      type: ao.type,
      isAgencyVip: ao.isAgencyVip,
      grade: 'C',
      timeUsedSec: Math.round(ao.maxTimeSec - ao.remainingSec),
      maxTimeSec: ao.maxTimeSec,
      warmthFinalC: warmthPctToCelsius(ao.warmthPct),
      warmthPct: Math.round(ao.warmthPct),
      integrityPct: Math.round(ao.integrityPct),
      smoothnessPct: 18,
      avgSpeedKmh:
        ao.drivingTimeSec > 1.5
          ? Math.round((ao.distanceTraveledM / ao.drivingTimeSec) * 3.6)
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
      reputationEarned: pizzeriaRepDelta,
      pizzeriaRepPrev,
      pizzeriaRepNext,
      pizzeriaRepDelta,
      pizzeriaPayMult: getPizzeriaSalaryMultiplier(pizzeriaRepNext),
      previousRank: state.rank,
      newRank: state.rank,
      agencyUnlockedNow: false,
    },
  };
}

export function completePizzaDelivery(
  state: PizzaProfessionState,
  currentWeather: WeatherPreset
): {
  nextState: PizzaProfessionState;
  summary: PizzaDeliveryResultSummary;
} | null {
  const ao = state.activeOrder;
  if (!ao || ao.phase !== 'delivering') return null;

  const pizzeria = getPizzeriaById(ao.pizzeriaId);
  const targetPoint = getDeliveryPointById(ao.targetPointId);
  const timeUsedSec = Math.max(4, Math.round(ao.maxTimeSec - ao.remainingSec));
  const timeLeftRatio = Math.max(0, Math.min(1, ao.remainingSec / Math.max(1, ao.maxTimeSec)));
  const integrityPct = Math.round(ao.integrityPct);
  const warmthPct = Math.round(ao.warmthPct);
  const warmthFinalC = warmthPctToCelsius(warmthPct);

  const avgSpeedKmh =
    (ao.drivingTimeSec || 0) >= 1.5
      ? Math.round(((ao.distanceTraveledM || 0) / ao.drivingTimeSec) * 3.6)
      : Math.round((ao.peakSpeedKmh || 0) * 0.65);
  const peakSpeedKmh = Math.round(Math.max(avgSpeedKmh, ao.peakSpeedKmh || 0));
  const speedScore = Math.min(100, Math.round((avgSpeedKmh / 76) * 100));

  // Smoothness: starts from integrity, rewarded by near-misses without crashes
  const smoothnessPct = Math.max(
    15,
    Math.min(
      100,
      Math.round(integrityPct - ao.impactCount * 6 + Math.min(12, ao.nearMissesInRun * 3))
    )
  );

  // Composite score (0..100) incorporates integrity, warmth, remaining time & driving speed
  const compositeScore =
    integrityPct * 0.38 + warmthPct * 0.24 + timeLeftRatio * 100 * 0.24 + speedScore * 0.14;

  let grade: PizzaDeliveryGrade = 'C';
  if (compositeScore >= 80 && integrityPct >= 88 && ao.impactCount <= 1) {
    grade = 'S';
  } else if (compositeScore >= 66 && integrityPct >= 70) {
    grade = 'A';
  } else if (compositeScore >= 46) {
    grade = 'B';
  }

  // Per-pizzeria reputation delta strongly driven by delivery speed & cargo care
  const prevRepEntry = state.pizzeriaReputations?.[pizzeria.id] || {
    reputation: DEFAULT_PIZZERIA_REPUTATION,
    deliveries: 0,
    failed: 0,
    bonusEarnedTotal: 0,
  };
  const pizzeriaRepPrev = prevRepEntry.reputation;

  let pizzeriaRepDelta = 2;
  if (grade === 'S' && timeLeftRatio >= 0.45) {
    pizzeriaRepDelta = 14;
  } else if (grade === 'S' || (grade === 'A' && timeLeftRatio >= 0.35)) {
    pizzeriaRepDelta = 10;
  } else if (grade === 'A') {
    pizzeriaRepDelta = 6;
  } else if (grade === 'B' && timeLeftRatio >= 0.18) {
    pizzeriaRepDelta = 3;
  } else if (grade === 'C' && (timeLeftRatio < 0.14 || integrityPct < 55)) {
    pizzeriaRepDelta = -6;
  } else {
    pizzeriaRepDelta = 1;
  }

  const pizzeriaRepNext = Math.max(-20, Math.min(100, pizzeriaRepPrev + pizzeriaRepDelta));
  const pizzeriaPayMult = getPizzeriaSalaryMultiplier(pizzeriaRepNext);

  // Client loyalty progression & tip multiplier
  const loyaltyPrev = ao.clientLoyaltyLevel;
  const loyaltyNext =
    grade === 'S' || grade === 'A'
      ? Math.min(5, loyaltyPrev + 1)
      : grade === 'C' && timeLeftRatio < 0.12
        ? Math.max(1, loyaltyPrev - 1)
        : loyaltyPrev;
  const loyaltyTipMult = getClientLoyaltyTipMultiplier(loyaltyPrev);

  const gradeTipMult = grade === 'S' ? 0.45 : grade === 'A' ? 0.28 : grade === 'B' ? 0.14 : 0.04;
  const baseCredits = ao.baseCredits;
  const tipCredits = Math.round(baseCredits * gradeTipMult * loyaltyTipMult);
  const pizzeriaBonusCredits = getPizzeriaBonusAmount(baseCredits, pizzeriaRepNext, grade);
  const weatherBonusCredits =
    currentWeather === 'rain' || currentWeather === 'wet'
      ? Math.round(baseCredits * 0.22)
      : 0;
  const agencyBonusCredits = state.deliveryAgency.unlocked
    ? Math.round((baseCredits + tipCredits) * (0.2 + state.deliveryAgency.level * 0.05))
    : 0;

  const isPerfectDelivery =
    grade === 'S' && ao.impactCount === 0 && integrityPct >= 95 && warmthPct >= 68;
  const perfectBonusCredits = isPerfectDelivery
    ? Math.max(15, Math.round((baseCredits * 0.35) / 5) * 5)
    : 0;

  const totalCredits =
    baseCredits +
    tipCredits +
    pizzeriaBonusCredits +
    weatherBonusCredits +
    agencyBonusCredits +
    perfectBonusCredits;

  const meta = ORDER_TYPE_META[ao.type];
  const gradeMult = grade === 'S' ? 1.35 : grade === 'A' ? 1.15 : grade === 'B' ? 0.95 : 0.75;

  const xpEarned = Math.round((65 + (ao.isAgencyVip ? 45 : 0)) * meta.xpMult * gradeMult);
  const reputationEarned = Math.round(
    (24 + (ao.isAgencyVip ? 18 : 0)) * meta.repMult * gradeMult
  );

  let clientReactionLine: string;
  if (ao.clientIsRepeat && (grade === 'S' || grade === 'A')) {
    clientReactionLine = `О, приветствую! Как всегда вовремя — ${warmthFinalC}°C! Держите +$${tipCredits} чаевых!`;
  } else if (grade === 'S') {
    clientReactionLine = `Молниеносно! «${ao.pizzaTitle}» ещё обжигает (${warmthFinalC}°C). Спасибо, вот +$${tipCredits}!`;
  } else if (grade === 'A') {
    clientReactionLine = `Отлично довезли, коробка из ${pizzeria.shortName} в идеале! Спасибо и чаевые!`;
  } else if (grade === 'B') {
    clientReactionLine = `Спасибо за доставку до кв. ${ao.clientApartment}! Хорошей дороги!`;
  } else {
    clientReactionLine = `Пицца едва тёплая (${warmthFinalC}°C), но спасибо что довезли.`;
  }

  const prevRank = state.rank;
  const nextByType = {
    ...state.completedOrdersByType,
    [ao.type]: (state.completedOrdersByType[ao.type] || 0) + 1,
  };
  const nextPointIds = state.completedPointIds.includes(targetPoint.id)
    ? [...state.completedPointIds]
    : [...state.completedPointIds, targetPoint.id];

  const nextPizzeriaReps: Record<PizzeriaId, PizzeriaReputationEntry> = {
    ...createDefaultPizzeriaReputations(),
    ...(state.pizzeriaReputations || {}),
    [pizzeria.id]: {
      ...prevRepEntry,
      reputation: pizzeriaRepNext,
      deliveries: prevRepEntry.deliveries + 1,
      bonusEarnedTotal: prevRepEntry.bonusEarnedTotal + pizzeriaBonusCredits,
    },
  };

  const nextRegistry = upsertClientRegistry(state.clientRegistry || [], ao, loyaltyNext, tipCredits);

  const historyEntry: PizzaOrderHistoryEntry = {
    orderId: ao.orderId,
    pizzeriaId: pizzeria.id,
    pizzaTitle: ao.pizzaTitle,
    targetTitle: targetPoint.title,
    clientName: ao.clientName,
    type: ao.type,
    isAgencyVip: ao.isAgencyVip,
    grade,
    totalCredits,
    pizzeriaRepDelta,
    timeUsedSec,
    integrityPct,
    warmthPct,
    completedAt: Date.now(),
  };

  const passiveAgencyCut = state.deliveryAgency.unlocked
    ? Math.round(9 + state.deliveryAgency.level * 4.5)
    : 0;

  const updatedState: PizzaProfessionState = {
    ...state,
    xp: state.xp + xpEarned,
    reputation: state.reputation + reputationEarned,
    totalDeliveries: state.totalDeliveries + 1,
    perfectDeliveries: state.perfectDeliveries + (grade === 'S' ? 1 : 0),
    totalEarnings: state.totalEarnings + totalCredits,
    completedOrdersByType: nextByType,
    completedPointIds: nextPointIds,
    pizzeriaReputations: nextPizzeriaReps,
    clientRegistry: nextRegistry,
    orderHistory: [historyEntry, ...state.orderHistory].slice(0, MAX_PIZZA_HISTORY_ITEMS),
    activeOrder: null,
    deliveryAgency: {
      ...state.deliveryAgency,
      passiveDividendPool: state.deliveryAgency.passiveDividendPool + passiveAgencyCut,
      totalVipCompleted: state.deliveryAgency.totalVipCompleted + (ao.isAgencyVip ? 1 : 0),
    },
  };

  const computedRank = computeCareerRank(updatedState);
  updatedState.rank = Math.max(prevRank, computedRank);

  let agencyUnlockedNow = false;
  if (updatedState.rank >= 5 && !updatedState.deliveryAgency.unlocked) {
    updatedState.deliveryAgency.unlocked = true;
    updatedState.deliveryAgency.unlockedAt = Date.now();
    agencyUnlockedNow = true;
  }

  return {
    nextState: updatedState,
    summary: {
      success: true,
      pizzeriaId: pizzeria.id,
      pizzeriaName: pizzeria.name,
      orderName: ao.orderName,
      pizzaTitle: ao.pizzaTitle,
      targetTitle: targetPoint.title,
      clientName: ao.clientName,
      clientApartment: ao.clientApartment,
      clientIsRepeat: ao.clientIsRepeat,
      clientLoyaltyPrev: loyaltyPrev,
      clientLoyaltyNext: loyaltyNext,
      clientReactionLine,
      type: ao.type,
      isAgencyVip: ao.isAgencyVip,
      grade,
      timeUsedSec,
      maxTimeSec: ao.maxTimeSec,
      warmthFinalC,
      warmthPct,
      integrityPct,
      smoothnessPct,
      avgSpeedKmh,
      peakSpeedKmh,
      baseCredits,
      tipCredits,
      pizzeriaBonusCredits,
      weatherBonusCredits,
      agencyBonusCredits,
      perfectBonusCredits,
      isPerfectDelivery,
      totalCredits,
      xpEarned,
      reputationEarned,
      pizzeriaRepPrev,
      pizzeriaRepNext,
      pizzeriaRepDelta,
      pizzeriaPayMult,
      previousRank: prevRank,
      newRank: updatedState.rank,
      agencyUnlockedNow,
    },
  };
}

export function getActivePizzaTargetWorld(
  state: PizzaProfessionState
): { worldX: number; worldZ: number; label: string; phase: PizzaDeliveryPhase } | null {
  const ao = state.activeOrder;
  if (!ao) return null;
  if (ao.phase === 'picking_up') {
    const pizzeria = getPizzeriaById(ao.pizzeriaId);
    return {
      worldX: pizzeria.worldX,
      worldZ: pizzeria.worldZ,
      label: `Забор: ${pizzeria.shortName}`,
      phase: 'picking_up',
    };
  }
  const point = getDeliveryPointById(ao.targetPointId);
  return {
    worldX: point.worldX,
    worldZ: point.worldZ,
    label: `${point.title} · кв. ${ao.clientApartment}`,
    phase: 'delivering',
  };
}

export function getNearestPizzeriaFromWorld(worldX: number, worldZ: number): PizzeriaLocation {
  let best = PIZZERIA_LOCATIONS[0];
  let bestDist = Infinity;
  for (let i = 0; i < PIZZERIA_LOCATIONS.length; i++) {
    const p = PIZZERIA_LOCATIONS[i];
    const d = Math.hypot(p.worldX - worldX, p.worldZ - worldZ);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function getDistrictNameForPoint(point: PizzaDeliveryPoint): string {
  return point.districtLabel || getDistrictName(point.worldX, point.worldZ);
}
