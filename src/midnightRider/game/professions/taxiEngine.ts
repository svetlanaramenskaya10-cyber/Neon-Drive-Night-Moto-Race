import { getCityAtlasPlots, getNearbyServiceBayTargets } from '../cityBuildings';
import {
  CITY_BLOCK_PITCH,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  getDistrictName,
} from '../roadCurve';
import type { PizzaClientCharKind } from '../pizzaDelivery';
import type { TrafficChassisId } from '../neonDrift/coreStub';
import type { WeatherPreset } from '../types';
import { computeProfessionLevelFromXp, sanitizeCareerSaveData } from './registry';
import type {
  ActiveTaxiOrder,
  CompletedMissionHistoryItem,
  SaveData,
  TaxiOrderOffer,
  TaxiOrderResultSummary,
  TaxiTierId,
} from './types';

/* ============================================================================
 * TAXI DRIVER PROFESSION ENGINE («Таксист»)
 * 4 tariff tiers (Эконом, Комфорт, Бизнес VIP, Ночной трансфер),
 * live taximeter, passenger comfort & 1..5★ rating, 3D pickup/dropoff anchors,
 * and idempotent payout protection via claimedMissionIds.
 * ============================================================================ */

export interface TaxiTierConfig {
  tier: TaxiTierId;
  label: string;
  carTitle: string;
  chassisId: TrafficChassisId;
  accentHex: string;
  boardingFeeUsd: number;
  ratePerKmUsd: number;
  maxComfortBonusUsd: number;
  maxVipTipUsd: number;
  minDistMeters: number;
  maxDistMeters: number;
  comfortSensitivity: number;
  speedBaseMps: number;
  xpBase: number;
  repBase: number;
}

export const TAXI_TIER_META: Record<TaxiTierId, TaxiTierConfig> = {
  economy: {
    tier: 'economy',
    label: 'Эконом',
    carTitle: 'Такси «Эконом»',
    chassisId: 'taxi_econ',
    accentHex: '#facc15',
    boardingFeeUsd: 14,
    ratePerKmUsd: 26,
    maxComfortBonusUsd: 12,
    maxVipTipUsd: 8,
    minDistMeters: 340,
    maxDistMeters: 780,
    comfortSensitivity: 0.85,
    speedBaseMps: 14.5,
    xpBase: 72,
    repBase: 14,
  },
  comfort: {
    tier: 'comfort',
    label: 'Комфорт',
    carTitle: 'Такси «Комфорт»',
    chassisId: 'taxi_cab',
    accentHex: '#38bdf8',
    boardingFeeUsd: 22,
    ratePerKmUsd: 36,
    maxComfortBonusUsd: 20,
    maxVipTipUsd: 16,
    minDistMeters: 440,
    maxDistMeters: 980,
    comfortSensitivity: 1.0,
    speedBaseMps: 15.2,
    xpBase: 95,
    repBase: 19,
  },
  business_vip: {
    tier: 'business_vip',
    label: 'Бизнес VIP',
    carTitle: 'Такси «Бизнес VIP»',
    chassisId: 'taxi_biz',
    accentHex: '#a855f7',
    boardingFeeUsd: 34,
    ratePerKmUsd: 52,
    maxComfortBonusUsd: 34,
    maxVipTipUsd: 28,
    minDistMeters: 520,
    maxDistMeters: 1180,
    comfortSensitivity: 1.32,
    speedBaseMps: 15.8,
    xpBase: 132,
    repBase: 26,
  },
  night_transfer: {
    tier: 'night_transfer',
    label: 'Ночной трансфер',
    carTitle: 'Такси «Бизнес VIP» · Трансфер',
    chassisId: 'taxi_biz',
    accentHex: '#fb923c',
    boardingFeeUsd: 46,
    ratePerKmUsd: 58,
    maxComfortBonusUsd: 44,
    maxVipTipUsd: 36,
    minDistMeters: 740,
    maxDistMeters: 1650,
    comfortSensitivity: 1.2,
    speedBaseMps: 16.4,
    xpBase: 160,
    repBase: 32,
  },
};

export const TAXI_TIER_ORDER: ReadonlyArray<TaxiTierId> = [
  'economy',
  'comfort',
  'business_vip',
  'night_transfer',
];

export const TAXI_STAND_TRIGGER_RADIUS_M = 28;
export const TAXI_PICKUP_STOP_RADIUS_M = 16.5;
export const TAXI_DROPOFF_STOP_RADIUS_M = 17.5;
export const TAXI_BOARDING_MAX_SPEED_KMH = 22;

export interface NearestTaxiStandAnchor {
  found: boolean;
  distanceMeters: number;
  venueName: string;
  dockWorldX: number;
  dockWorldZ: number;
  dockYaw: number;
}

export function findNearestTaxiDispatchAnchor(
  playerX: number,
  playerZ: number
): NearestTaxiStandAnchor {
  const bays = getNearbyServiceBayTargets(playerX, playerZ, 380).filter((b) => b.role === 'taxi');
  if (bays.length === 0) {
    return {
      found: false,
      distanceMeters: 999,
      venueName: 'Стоянка такси',
      dockWorldX: 0,
      dockWorldZ: 0,
      dockYaw: 0,
    };
  }
  let best = bays[0];
  let bestDist = Math.hypot(best.dockWorldX - playerX, best.dockWorldZ - playerZ);
  for (let i = 1; i < bays.length; i++) {
    const d = Math.hypot(bays[i].dockWorldX - playerX, bays[i].dockWorldZ - playerZ);
    if (d < bestDist) {
      bestDist = d;
      best = bays[i];
    }
  }
  return {
    found: bestDist <= TAXI_STAND_TRIGGER_RADIUS_M,
    distanceMeters: Math.round(bestDist),
    venueName: best.venueName,
    dockWorldX: best.dockWorldX,
    dockWorldZ: best.dockWorldZ,
    dockYaw: best.dockYaw,
  };
}

interface TaxiCityStopPoint {
  id: string;
  label: string;
  district: string;
  worldX: number;
  worldZ: number;
  headingYaw: number;
  isHub: boolean;
}

const TAXI_PASSENGER_PROFILES: ReadonlyArray<{
  name: string;
  charKind: PizzaClientCharKind;
  moodByTier: Record<TaxiTierId, string>;
}> = [
  {
    name: 'Алина Громова',
    charKind: 'female',
    moodByTier: {
      economy: 'Торопится домой после смены',
      comfort: 'Хочет доехать спокойно без резких торможений',
      business_vip: 'Деловой выезд · ценит тишину и плавный ход',
      night_transfer: 'Ночной трансфер с багажом в другой район',
    },
  },
  {
    name: 'Дмитрий Волков',
    charKind: 'male',
    moodByTier: {
      economy: 'Вышел из магазина, нужен быстрый маршрут',
      comfort: 'Попросил вести ровно и без лишних перестроений',
      business_vip: 'После поздних переговоров · приоритет VIP',
      night_transfer: 'Трансфер до вокзала к ночному рейсу',
    },
  },
  {
    name: 'Елена Соколова',
    charKind: 'female',
    moodByTier: {
      economy: 'Короткая поездка по проспекту',
      comfort: 'Возвращается из ресторана · просит аккуратную езду',
      business_vip: 'Премиальный заказ из отеля',
      night_transfer: 'Поздний вылет · срочный ночной трансфер',
    },
  },
  {
    name: 'Кирилл Артемьев',
    charKind: 'student',
    moodByTier: {
      economy: 'Студент с рюкзаком — едет к общежитию',
      comfort: 'Готовится к сессии по дороге',
      business_vip: 'Важная встреча · не терпит тряски',
      night_transfer: 'Ночная пересадка через два района',
    },
  },
  {
    name: 'Марк Савин',
    charKind: 'musician',
    moodByTier: {
      economy: 'Возвращается после репетиции в центре',
      comfort: 'Везёт инструмент — осторожнее на поворотах',
      business_vip: 'VIP-гость ночного клуба',
      night_transfer: 'Трансфер с концерта до загородного шоссе',
    },
  },
  {
    name: 'Виктор Павлов',
    charKind: 'elderly_man',
    moodByTier: {
      economy: 'Просит ехать спокойно по правилам',
      comfort: 'Очень важна плавность торможения',
      business_vip: 'Почётный гость города — требует образцовый ход',
      night_transfer: 'Дальняя поездка через набережную',
    },
  },
];

function snapPointToRoadCurb(
  plotOriginX: number,
  plotOriginZ: number
): { worldX: number; worldZ: number; headingYaw: number } {
  const bx = Math.floor(plotOriginX / CITY_BLOCK_PITCH);
  const bz = Math.floor(plotOriginZ / CITY_BLOCK_PITCH);
  const centerX = (bx + 0.5) * CITY_BLOCK_PITCH;
  const centerZ = (bz + 0.5) * CITY_BLOCK_PITCH;

  const dx = plotOriginX - centerX;
  const dz = plotOriginZ - centerZ;

  // Snap to closest perimeter road lane around the block so player taxi is always on asphalt
  if (Math.abs(dz) >= Math.abs(dx)) {
    const iz = dz < 0 ? bz : bz + 1;
    const laneSign = dz < 0 ? -1 : 1; // north perimeter lane drives West(-X), south drives East(+X)
    const roadZ = evalEwRoadAtX(iz, plotOriginX).centerZ + laneSign * 4.9;
    return {
      worldX: Math.round(plotOriginX),
      worldZ: Math.round(roadZ),
      headingYaw: laneSign > 0 ? -Math.PI / 2 : Math.PI / 2,
    };
  }

  const ix = dx < 0 ? bx : bx + 1;
  const laneSign = dx < 0 ? 1 : -1;
  const roadX = evalNsRoadAtZ(ix, plotOriginZ).centerX - laneSign * 4.9;
  return {
    worldX: Math.round(roadX),
    worldZ: Math.round(plotOriginZ),
    headingYaw: laneSign > 0 ? Math.PI : 0,
  };
}

function collectCityTaxiPoints(playerX: number, playerZ: number): TaxiCityStopPoint[] {
  const cBx = Math.floor(playerX / CITY_BLOCK_PITCH);
  const cBz = Math.floor(playerZ / CITY_BLOCK_PITCH);
  const plots = getCityAtlasPlots(cBx - 2, cBx + 2, cBz - 2, cBz + 2);
  const seen = new Set<string>();
  const out: TaxiCityStopPoint[] = [];

  // Add real taxi bays nearby first (Airport, Station, Taxi Depot, Galleria Mall, Hotels)
  const bays = getNearbyServiceBayTargets(playerX, playerZ, 420).filter((b) => b.role === 'taxi');
  for (let i = 0; i < bays.length; i++) {
    const b = bays[i];
    const key = `bay_${Math.round(b.dockWorldX)}_${Math.round(b.dockWorldZ)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: b.zoneKey,
      label: b.venueName,
      district: getDistrictName(b.dockWorldX, b.dockWorldZ),
      worldX: Math.round(b.dockWorldX),
      worldZ: Math.round(b.dockWorldZ),
      headingYaw: b.dockYaw,
      isHub: true,
    });
  }

  for (let i = 0; i < plots.length; i++) {
    const p = plots[i];
    if (!p.isSearchable) continue;
    const road = snapPointToRoadCurb(p.worldX, p.worldZ);
    const key = `${Math.round(road.worldX / 12)}_${Math.round(road.worldZ / 12)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: p.key,
      label: p.name,
      district: getDistrictName(road.worldX, road.worldZ),
      worldX: road.worldX,
      worldZ: road.worldZ,
      headingYaw: road.headingYaw,
      isHub: p.category === 'leisure' || p.category === 'civic' || p.category === 'food_shop',
    });
  }

  // Fallback anchors if plots list was small
  if (out.length < 4) {
    const fallbackOffsets: Array<[number, number, string]> = [
      [0, -1, 'Центральный проспект'],
      [1, 0, 'Восточная площадь'],
      [-1, 1, 'Южный бульвар'],
      [2, -2, 'Деловой квартал'],
    ];
    for (let i = 0; i < fallbackOffsets.length; i++) {
      const [dx, dz, title] = fallbackOffsets[i];
      const wx = (cBx + dx + 0.5) * CITY_BLOCK_PITCH;
      const wz = (cBz + dz + 0.5) * CITY_BLOCK_PITCH;
      const road = snapPointToRoadCurb(wx, wz);
      out.push({
        id: `fb_${i}`,
        label: title,
        district: getDistrictName(road.worldX, road.worldZ),
        worldX: road.worldX,
        worldZ: road.worldZ,
        headingYaw: road.headingYaw,
        isHub: true,
      });
    }
  }

  return out;
}

export function generateTaxiOrderOffers(
  careerState: SaveData,
  playerX: number,
  playerZ: number,
  weather: WeatherPreset,
  seedOffset = 0
): TaxiOrderOffer[] {
  const points = collectCityTaxiPoints(playerX, playerZ);
  const tariffSkillLvl = careerState.skillLevels?.taxi_city_tariff ?? 0;
  const fleetUnlocked = Boolean(careerState.businesses?.taxi_fleet_hq?.unlocked);
  const weatherBonusMult = weather === 'rain' || weather === 'wet' ? 1.18 : 1.0;
  const skillMult = 1 + tariffSkillLvl * 0.08 + (fleetUnlocked ? 0.14 : 0);

  const seedBase = Math.abs(Math.floor(Date.now() / 15000) + seedOffset * 73);

  return TAXI_TIER_ORDER.map((tier, tierIdx) => {
    const cfg = TAXI_TIER_META[tier];

    // Pick a pickup point reasonably close (for night_transfer prefer hubs like club/hotel/station/mall)
    const pickupCandidates = [...points].sort((a, b) => {
      const da = Math.hypot(a.worldX - playerX, a.worldZ - playerZ);
      const db = Math.hypot(b.worldX - playerX, b.worldZ - playerZ);
      if (tier === 'night_transfer' && a.isHub !== b.isHub) return a.isHub ? -1 : 1;
      // Prefer pickups 90m..380m away so driver actually drives up to the passenger
      const scoreA = Math.abs(da - 210);
      const scoreB = Math.abs(db - 210);
      return scoreA - scoreB;
    });
    const pickup =
      pickupCandidates[(seedBase + tierIdx) % Math.max(1, Math.min(6, pickupCandidates.length))];

    // Pick a distinct dropoff within desired distance envelope for this tier
    const dropoffCandidates = points
      .filter((p) => p.id !== pickup.id)
      .map((p) => ({
        p,
        dist: Math.hypot(p.worldX - pickup.worldX, p.worldZ - pickup.worldZ),
      }))
      .sort((a, b) => {
        const targetD = (cfg.minDistMeters + cfg.maxDistMeters) * 0.5;
        return Math.abs(a.dist - targetD) - Math.abs(b.dist - targetD);
      });

    const chosenDrop =
      dropoffCandidates[(seedBase + tierIdx * 3) % Math.max(1, Math.min(5, dropoffCandidates.length))]
        ?.p ?? points[(tierIdx + 1) % points.length];

    const routeDistM = Math.max(
      240,
      Math.round(Math.hypot(chosenDrop.worldX - pickup.worldX, chosenDrop.worldZ - pickup.worldZ))
    );
    const approachDistM = Math.round(
      Math.hypot(pickup.worldX - playerX, pickup.worldZ - playerZ)
    );

    const pax = TAXI_PASSENGER_PROFILES[(seedBase + tierIdx * 2) % TAXI_PASSENGER_PROFILES.length];
    const boardingFeeUsd = Math.round(cfg.boardingFeeUsd * skillMult * weatherBonusMult);
    const ratePerKmUsd = Math.round(cfg.ratePerKmUsd * skillMult * weatherBonusMult);
    const estimatedFareUsd = Math.round(boardingFeeUsd + (routeDistM / 1000) * ratePerKmUsd);
    const estimatedTipUsd = Math.round((cfg.maxComfortBonusUsd + cfg.maxVipTipUsd) * 0.65 * skillMult);

    const maxTimeSec = Math.max(
      65,
      Math.min(185, Math.round(30 + (approachDistM + routeDistM * 1.2) / cfg.speedBaseMps))
    );

    return {
      offerId: `taxi_offer_${tier}_${seedBase}_${tierIdx}`,
      tier,
      tierLabel: cfg.label,
      carTitle: cfg.carTitle,
      chassisId: cfg.chassisId,
      clientName: pax.name,
      clientCharKind: pax.charKind,
      clientAppearanceSeed: 4100 + ((seedBase + tierIdx * 19) % 5000),
      clientMoodTag: pax.moodByTier[tier],
      pickupLabel: pickup.label,
      pickupDistrict: pickup.district,
      pickupWorldX: pickup.worldX,
      pickupWorldZ: pickup.worldZ,
      pickupHeadingYaw: pickup.headingYaw,
      dropoffLabel: chosenDrop.label,
      dropoffDistrict: chosenDrop.district,
      dropoffWorldX: chosenDrop.worldX,
      dropoffWorldZ: chosenDrop.worldZ,
      dropoffHeadingYaw: chosenDrop.headingYaw,
      distanceMeters: routeDistM,
      boardingFeeUsd,
      ratePerKmUsd,
      estimatedFareUsd,
      estimatedTipUsd,
      maxTimeSec,
      comfortSensitivity: cfg.comfortSensitivity,
      accentHex: cfg.accentHex,
    };
  });
}

export function createActiveTaxiOrder(
  offer: TaxiOrderOffer,
  parkedBikeX: number,
  parkedBikeZ: number,
  parkedBikeYaw: number
): ActiveTaxiOrder {
  const now = Date.now();
  return {
    orderId: `${offer.offerId}_${now}`,
    tier: offer.tier,
    tierLabel: offer.tierLabel,
    carTitle: offer.carTitle,
    chassisId: offer.chassisId,
    accentHex: offer.accentHex,
    phase: 'to_pickup',
    clientName: offer.clientName,
    clientCharKind: offer.clientCharKind,
    clientAppearanceSeed: offer.clientAppearanceSeed,
    clientMoodTag: offer.clientMoodTag,
    pickupLabel: offer.pickupLabel,
    pickupDistrict: offer.pickupDistrict,
    pickupWorldX: offer.pickupWorldX,
    pickupWorldZ: offer.pickupWorldZ,
    pickupHeadingYaw: offer.pickupHeadingYaw,
    dropoffLabel: offer.dropoffLabel,
    dropoffDistrict: offer.dropoffDistrict,
    dropoffWorldX: offer.dropoffWorldX,
    dropoffWorldZ: offer.dropoffWorldZ,
    dropoffHeadingYaw: offer.dropoffHeadingYaw,
    parkedBikeX,
    parkedBikeZ,
    parkedBikeYaw,
    plannedDistanceMeters: offer.distanceMeters,
    distanceDrivenMeters: 0,
    boardingFeeUsd: offer.boardingFeeUsd,
    ratePerKmUsd: offer.ratePerKmUsd,
    meterFareCredits: offer.boardingFeeUsd,
    maxTimeSec: offer.maxTimeSec,
    remainingSec: offer.maxTimeSec,
    tripElapsedSec: 0,
    comfortPct: 100,
    ratingStars: 5,
    collisionCount: 0,
    harshBrakeCount: 0,
    speedSumKmh: 0,
    speedSamples: 0,
    peakSpeedKmh: 0,
    doorOpen: false,
    boardingProgress01: 0,
    shiftFuelCostUsd: 0,
    shiftFuelBurnedLiters: 0,
    startedAt: now,
    pickedUpAt: null,
    updatedAt: now,
  };
}

export function computeTaxiStarsFromComfort(
  comfortPct: number,
  remainingSec: number,
  maxTimeSec: number
): number {
  const timePenalty = remainingSec < Math.max(8, maxTimeSec * 0.1) ? 0.5 : 0;
  const eff = comfortPct - timePenalty * 14;
  if (eff >= 88) return 5;
  if (eff >= 72) return 4;
  if (eff >= 52) return 3;
  if (eff >= 32) return 2;
  return 1;
}

export interface TaxiTickResult {
  nextOrder: ActiveTaxiOrder;
  transition: 'none' | 'start_boarding' | 'abort_boarding' | 'picked_up' | 'start_alighting' | 'completed' | 'failed';
  failReason?: string;
}

export function tickActiveTaxiOrder(
  order: ActiveTaxiOrder,
  params: {
    playerWorldX: number;
    playerWorldZ: number;
    speedKmh: number;
    prevSpeedKmh: number;
    isCollisionImpact: boolean;
    fuelCostDeltaUsd: number;
    fuelLitersDelta: number;
    boardingAllDone: boolean;
    suspensionSkillLevel: number;
    dt: number;
  }
): TaxiTickResult {
  const {
    playerWorldX,
    playerWorldZ,
    speedKmh,
    prevSpeedKmh,
    isCollisionImpact,
    fuelCostDeltaUsd,
    fuelLitersDelta,
    boardingAllDone,
    suspensionSkillLevel,
    dt,
  } = params;

  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
  const absSpd = Math.abs(speedKmh);
  const nextFuelCost = order.shiftFuelCostUsd + Math.max(0, fuelCostDeltaUsd);
  const nextFuelBurned = order.shiftFuelBurnedLiters + Math.max(0, fuelLitersDelta);
  const nextElapsed = order.tripElapsedSec + safeDt;
  const isPassengerHandoff = order.phase === 'boarding' || order.phase === 'alighting';
  const nextRemaining = isPassengerHandoff
    ? order.remainingSec
    : Math.max(0, order.remainingSec - safeDt);

  const comfortSensitivity = TAXI_TIER_META[order.tier].comfortSensitivity;
  const skillArmorMult = Math.max(0.45, 1 - suspensionSkillLevel * 0.1);

  let nextComfort = order.comfortPct;
  let nextCollisions = order.collisionCount;
  let nextHarshBrakes = order.harshBrakeCount;

  if (isCollisionImpact) {
    nextCollisions += 1;
    const hitPenalty = (order.phase === 'in_transit' ? 11.5 : 5.5) * comfortSensitivity * skillArmorMult;
    nextComfort = Math.max(0, nextComfort - hitPenalty);
  }

  // Harsh braking check only while passenger is inside
  if (order.phase === 'in_transit' && safeDt > 0.001) {
    const decelKmhPerSec = (prevSpeedKmh - speedKmh) / safeDt;
    if (speedKmh > 12 && prevSpeedKmh > 42 && decelKmhPerSec > 58) {
      nextHarshBrakes += 1;
      nextComfort = Math.max(0, nextComfort - 2.8 * comfortSensitivity * skillArmorMult * safeDt * 8);
    }
  }

  const nextSpeedSum = order.speedSumKmh + absSpd;
  const nextSpeedSamples = order.speedSamples + 1;
  const nextPeakSpeed = Math.max(order.peakSpeedKmh, absSpd);
  const nextStars = computeTaxiStarsFromComfort(nextComfort, nextRemaining, order.maxTimeSec);

  const commonPatch = {
    tripElapsedSec: nextElapsed,
    remainingSec: nextRemaining,
    comfortPct: nextComfort,
    ratingStars: nextStars,
    collisionCount: nextCollisions,
    harshBrakeCount: nextHarshBrakes,
    speedSumKmh: nextSpeedSum,
    speedSamples: nextSpeedSamples,
    peakSpeedKmh: nextPeakSpeed,
    shiftFuelCostUsd: nextFuelCost,
    shiftFuelBurnedLiters: nextFuelBurned,
    updatedAt: Date.now(),
  };

  // Phase 1: Driving to pickup
  if (order.phase === 'to_pickup') {
    if (nextRemaining <= 0) {
      return {
        nextOrder: { ...order, ...commonPatch, remainingSec: 0 },
        transition: 'failed',
        failReason: 'Время подачи такси истекло — клиент отменил заказ.',
      };
    }
    const distPickup = Math.hypot(
      order.pickupWorldX - playerWorldX,
      order.pickupWorldZ - playerWorldZ
    );
    if (distPickup <= TAXI_PICKUP_STOP_RADIUS_M && absSpd <= TAXI_BOARDING_MAX_SPEED_KMH) {
      return {
        nextOrder: {
          ...order,
          ...commonPatch,
          phase: 'boarding',
          doorOpen: true,
          boardingProgress01: 0,
        },
        transition: 'start_boarding',
      };
    }
    return {
      nextOrder: { ...order, ...commonPatch },
      transition: 'none',
    };
  }

  // Phase 2: 3D NPC Passenger walking into taxi door
  if (order.phase === 'boarding') {
    const distPickup = Math.hypot(
      order.pickupWorldX - playerWorldX,
      order.pickupWorldZ - playerWorldZ
    );
    if (absSpd > 26 || distPickup > TAXI_PICKUP_STOP_RADIUS_M + 10) {
      return {
        nextOrder: {
          ...order,
          ...commonPatch,
          phase: 'to_pickup',
          doorOpen: false,
          boardingProgress01: 0,
        },
        transition: 'abort_boarding',
      };
    }
    const nextProg = Math.min(1, order.boardingProgress01 + safeDt / 2.2);
    if (boardingAllDone || nextProg >= 1) {
      // Bonus time for actual trip leg if player picked up fast
      const tripTimer = Math.max(nextRemaining, Math.round(45 + order.plannedDistanceMeters / 13.5));
      return {
        nextOrder: {
          ...order,
          ...commonPatch,
          remainingSec: tripTimer,
          maxTimeSec: Math.max(order.maxTimeSec, tripTimer),
          phase: 'in_transit',
          doorOpen: false,
          boardingProgress01: 1,
          pickedUpAt: Date.now(),
        },
        transition: 'picked_up',
      };
    }
    return {
      nextOrder: {
        ...order,
        ...commonPatch,
        doorOpen: true,
        boardingProgress01: nextProg,
      },
      transition: 'none',
    };
  }

  // Phase 3: Driving passenger with active taximeter
  if (order.phase === 'in_transit') {
    const distStepM = (absSpd / 3.6) * safeDt;
    const nextDistDriven = order.distanceDrivenMeters + distStepM;
    const nextMeterFare =
      Math.round((order.boardingFeeUsd + (nextDistDriven / 1000) * order.ratePerKmUsd) * 100) / 100;

    if (nextRemaining <= 0) {
      return {
        nextOrder: {
          ...order,
          ...commonPatch,
          distanceDrivenMeters: nextDistDriven,
          meterFareCredits: nextMeterFare,
          remainingSec: 0,
        },
        transition: 'failed',
        failReason: 'Пассажир опоздал — время поездки истекло.',
      };
    }

    const distDrop = Math.hypot(
      order.dropoffWorldX - playerWorldX,
      order.dropoffWorldZ - playerWorldZ
    );
    if (distDrop <= TAXI_DROPOFF_STOP_RADIUS_M && absSpd <= TAXI_BOARDING_MAX_SPEED_KMH) {
      return {
        nextOrder: {
          ...order,
          ...commonPatch,
          distanceDrivenMeters: nextDistDriven,
          meterFareCredits: nextMeterFare,
          phase: 'alighting',
          doorOpen: true,
          boardingProgress01: 0,
        },
        transition: 'start_alighting',
      };
    }

    return {
      nextOrder: {
        ...order,
        ...commonPatch,
        distanceDrivenMeters: nextDistDriven,
        meterFareCredits: nextMeterFare,
      },
      transition: 'none',
    };
  }

  // Phase 4: Alighting passenger at destination curb
  const nextProg = Math.min(1, order.boardingProgress01 + safeDt / 1.9);
  if (boardingAllDone || nextProg >= 1) {
    return {
      nextOrder: {
        ...order,
        ...commonPatch,
        doorOpen: false,
        boardingProgress01: 1,
      },
      transition: 'completed',
    };
  }
  return {
    nextOrder: {
      ...order,
      ...commonPatch,
      doorOpen: true,
      boardingProgress01: nextProg,
    },
    transition: 'none',
  };
}

export function computeTaxiOrderResult(params: {
  order: ActiveTaxiOrder;
  success: boolean;
  failReason?: string;
  careerState: SaveData;
}): {
  summary: TaxiOrderResultSummary;
  nextCareerState: SaveData;
} {
  const { order, success, failReason, careerState } = params;
  const cleanCareer = sanitizeCareerSaveData(careerState);
  const cfg = TAXI_TIER_META[order.tier];

  const claimedSet = new Set(cleanCareer.claimedMissionIds ?? []);
  const alreadyClaimed = claimedSet.has(order.orderId);

  const comfortRounded = Math.round(order.comfortPct);
  const stars = success
    ? order.ratingStars
    : Math.min(2, order.ratingStars);

  const tariffSkill = cleanCareer.skillLevels?.taxi_city_tariff ?? 0;
  const skillTipMult = 1 + tariffSkill * 0.08;

  const boardingFeeUsd = success ? Math.round(order.boardingFeeUsd) : 0;
  const effectiveDistKm = Math.max(
    order.plannedDistanceMeters / 1000,
    order.distanceDrivenMeters / 1000
  );
  const distanceFareUsd = success ? Math.round(effectiveDistKm * order.ratePerKmUsd) : 0;
  const comfortBonusUsd =
    success && comfortRounded >= 78
      ? Math.round(
          cfg.maxComfortBonusUsd *
            ((comfortRounded - 68) / 32) *
            skillTipMult
        )
      : 0;
  const vipTipUsd =
    success && stars >= 4
      ? Math.round((stars === 5 ? cfg.maxVipTipUsd : cfg.maxVipTipUsd * 0.5) * skillTipMult)
      : 0;

  const rawTotalCredits = success
    ? Math.max(15, boardingFeeUsd + distanceFareUsd + comfortBonusUsd + vipTipUsd)
    : 0;

  // Idempotency guard against double-crediting
  const totalCredits = alreadyClaimed ? 0 : rawTotalCredits;
  const fuelCostUsd = Math.round(order.shiftFuelCostUsd * 100) / 100;
  const netProfitUsd = Math.round((totalCredits - fuelCostUsd) * 100) / 100;

  const xpEarned = alreadyClaimed
    ? 0
    : success
      ? Math.round(cfg.xpBase + stars * 14 + (comfortRounded >= 90 ? 18 : 0))
      : 12;
  const reputationDelta = alreadyClaimed
    ? 0
    : success
      ? Math.round(cfg.repBase + (stars === 5 ? 8 : stars === 4 ? 4 : 0))
      : -10;

  const clientReviewLine = !success
    ? failReason || 'Поездка сорвалась — пассажир не добрался до места.'
    : stars === 5
      ? 'Идеальная подача и мягкий ход! Обязательно поставлю 5 звёзд и оставлю чаевые.'
      : stars === 4
        ? 'Доехали быстро и удобно, спасибо за поездку по ночному городу.'
        : stars === 3
          ? 'Добрались вовремя, но хотелось бы ехать чуть плавнее на поворотах.'
          : 'Слишком резкая езда, в следующий раз поеду аккуратнее с другим водителем.';

  const avgSpeedKmh =
    order.speedSamples > 0 ? Math.round(order.speedSumKmh / order.speedSamples) : 0;

  const curProg = cleanCareer.progressByProfession.taxi_driver;
  const nextXp = curProg.xp + xpEarned;
  const nextLevel = Math.max(curProg.level, computeProfessionLevelFromXp(nextXp));
  const now = Date.now();

  const histItem: CompletedMissionHistoryItem = {
    missionId: order.orderId,
    professionId: 'taxi_driver',
    title: `Такси (${order.tierLabel}): ${order.pickupLabel} → ${order.dropoffLabel}`,
    status: success ? 'completed' : 'failed',
    moneyCredits: totalCredits,
    professionXp: xpEarned,
    reputationDelta,
    completedAt: now,
    failReason: success ? undefined : failReason,
    sourceOrderId: order.orderId,
  };

  if (success && !alreadyClaimed) {
    claimedSet.add(order.orderId);
  }

  const prevRep = cleanCareer.reputation.byProfession.taxi_driver ?? 0;
  const nextRep = Math.max(-20, prevRep + reputationDelta);
  const nextCityRep = Math.max(0, cleanCareer.reputation.cityReputation + reputationDelta);

  const nextCareerState: SaveData = {
    ...cleanCareer,
    activeProfessionId: 'taxi_driver',
    activeMission: null,
    activeTaxiOrder: null,
    progressByProfession: {
      ...cleanCareer.progressByProfession,
      taxi_driver: {
        ...curProg,
        xp: nextXp,
        level: nextLevel,
        completedJobs: curProg.completedJobs + (success && !alreadyClaimed ? 1 : 0),
        failedJobs: curProg.failedJobs + (!success ? 1 : 0),
        totalMoneyEarned: curProg.totalMoneyEarned + totalCredits,
        bestRatingPct: Math.max(curProg.bestRatingPct, success ? comfortRounded : 0),
        lastWorkedAt: now,
      },
    },
    reputation: {
      cityReputation: nextCityRep,
      byProfession: {
        ...cleanCareer.reputation.byProfession,
        taxi_driver: nextRep,
      },
    },
    history: [histItem, ...cleanCareer.history].slice(0, 40),
    claimedMissionIds: Array.from(claimedSet).slice(-120),
    updatedAt: now,
  };

  return {
    summary: {
      success,
      failReason,
      orderId: order.orderId,
      tier: order.tier,
      tierLabel: order.tierLabel,
      carTitle: order.carTitle,
      clientName: order.clientName,
      pickupLabel: order.pickupLabel,
      dropoffLabel: order.dropoffLabel,
      distanceDrivenMeters: Math.round(Math.max(order.plannedDistanceMeters, order.distanceDrivenMeters)),
      tripElapsedSec: Math.round(order.tripElapsedSec),
      avgSpeedKmh,
      comfortPct: comfortRounded,
      ratingStars: stars,
      clientReviewLine,
      boardingFeeUsd,
      distanceFareUsd,
      comfortBonusUsd,
      vipTipUsd,
      totalCredits,
      fuelCostUsd,
      netProfitUsd,
      xpEarned,
      reputationDelta,
      newDriverLevel: nextLevel,
    },
    nextCareerState,
  };
}
