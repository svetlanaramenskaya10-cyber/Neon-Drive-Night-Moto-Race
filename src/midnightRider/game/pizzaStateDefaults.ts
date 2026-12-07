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
  warmthPct: number;
  integrityPct: number;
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
  perfectDeliveries: number;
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

export const PIZZA_PICKUP_RADIUS_METERS = 34;
export const PIZZA_DROPOFF_RADIUS_METERS = 34;
export const MAX_PIZZA_HISTORY_ITEMS = 12;
export const MAX_PIZZA_CLIENTS = 24;
export const DEFAULT_PIZZERIA_REPUTATION = 20;

export const PIZZERIA_IDS: readonly PizzeriaId[] = ['napoli', 'roma', 'milano', 'tokyo'];

export const PIZZA_DELIVERY_POINT_IDS: readonly string[] = [
  'res_central_court',
  'res_south_tower',
  'res_east_park',
  'res_east_proezd',
  'res_west_alley',
  'res_old_quarter',
  'res_sobor_nab',
  'res_north_blvd',
];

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

export const VALID_CHAR_KINDS: readonly PizzaClientCharKind[] = [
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

  const validPointIds = new Set(PIZZA_DELIVERY_POINT_IDS);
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

  const normPointId = (id: unknown) =>
    typeof id === 'string' && validPointIds.has(id) ? id : PIZZA_DELIVERY_POINT_IDS[0];
  const normPizzeriaId = (id: unknown): PizzeriaId =>
    id === 'roma' || id === 'milano' || id === 'tokyo' ? id : 'napoli';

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
          const pointId = normPointId(c.pointId);
          const charKind: PizzaClientCharKind = VALID_CHAR_KINDS.includes(c.charKind)
            ? c.charKind
            : 'male';
          return {
            clientId: String(c.clientId).slice(0, 64),
            name: String(c.name).slice(0, 36),
            charKind,
            appearanceSeed: Math.floor(num(c.appearanceSeed, 1000)),
            pointId,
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
          pizzeriaId: normPizzeriaId(item.pizzeriaId),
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
    const pizzeriaId = normPizzeriaId(ao.pizzeriaId);
    const pointId = normPointId(ao.targetPointId);
    const orderType: PizzaOrderType =
      ao.type === 'express' ||
      ao.type === 'night' ||
      ao.type === 'bad_weather' ||
      ao.type === 'far_district'
        ? ao.type
        : 'standard';
    const maxTimeSec = Math.max(25, Math.floor(num(ao.maxTimeSec, 75)));
    const h = Math.abs((Math.floor(num(ao.startedAt, 1000)) * 2654435761) | 0);
    const fallbackAppearance = 1000 + (h % 89000);
    const fallbackApt = 2 + (h % 71);
    const clientCharKind: PizzaClientCharKind = VALID_CHAR_KINDS.includes(ao.clientCharKind)
      ? ao.clientCharKind
      : 'male';

    activeOrder = {
      orderId: ao.orderId,
      orderName: typeof ao.orderName === 'string' ? ao.orderName : ORDER_TYPE_META[orderType].label,
      pizzaTitle: typeof ao.pizzaTitle === 'string' ? ao.pizzaTitle : 'Пицца Маргарита',
      type: orderType,
      isAgencyVip: Boolean(ao.isAgencyVip),
      phase: ao.phase === 'delivering' ? 'delivering' : 'picking_up',
      pizzeriaId,
      targetPointId: pointId,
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
      clientId: typeof ao.clientId === 'string' ? ao.clientId : `res_${pointId}_${fallbackAppearance}_${fallbackApt}`,
      clientName: typeof ao.clientName === 'string' ? ao.clientName : 'Жилец дома',
      clientIsRepeat: Boolean(ao.clientIsRepeat),
      clientLoyaltyLevel: Math.max(1, Math.min(5, Math.floor(num(ao.clientLoyaltyLevel, 1)))),
      clientAppearanceSeed: Math.floor(num(ao.clientAppearanceSeed, fallbackAppearance)),
      clientCharKind,
      clientApartment: Math.max(
        1,
        Math.min(99, Math.floor(num(ao.clientApartment, fallbackApt)))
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
