import {
  getDeliveryPointById,
  getDistrictNameForPoint,
  getNearestPizzeriaFromWorld,
  getPizzeriaById,
  ORDER_TYPE_META,
  PIZZA_DELIVERY_POINTS,
  PizzaDeliveryPoint,
  PizzaOrderOffer,
  PizzaProfessionState,
  PizzeriaLocation,
  ActivePizzaOrder,
} from '../pizzaDelivery';
import { MissionState } from '../missions';
import { getDistrictName } from '../roadCurve';
import { TRANSIT_ROUTES, TransitRouteDef } from '../transitRoutes';
import { WeatherPreset } from '../types';
import {
  computeProfessionLevelFromXp,
  getProfessionById,
  PROFESSION_REGISTRY,
  SKILL_CATALOG,
  createDefaultCareerSaveData,
  sanitizeCareerSaveData,
} from './registry';
import { generateTaxiOrderOffers } from './taxiEngine';
import {
  CompletedMissionHistoryItem,
  Job,
  Mission,
  NPC,
  ProfessionId,
  ProfessionJobTemplateConfig,
  Reward,
  SaveData,
  TaxiOrderOffer,
} from './types';

/* ============================================================================
 * UNIVERSAL PROFESSION JOB & MISSION ENGINE
 * Converts declarative Jobs (pizza, marshrutka, future professions) into active
 * Mission instances with timers, success/fail rules, cancellation, and SaveData sync.
 * ============================================================================ */

function getCustomerNpcFromPizzaOffer(
  offer: PizzaOrderOffer,
  point: PizzaDeliveryPoint
): NPC {
  return {
    id: offer.clientId || `npc_pizza_${point.id}`,
    name: offer.clientName || 'Жилец дома',
    role: offer.clientIsRepeat ? 'Постоянный клиент' : 'Заказчик пиццы',
    charKind: offer.clientCharKind || 'male',
    appearanceSeed: offer.clientAppearanceSeed || 1001,
    locationLabel: `${point.title} · кв. ${offer.clientApartment || 12}`,
    worldX: point.worldX,
    worldZ: point.worldZ,
  };
}

export function generatePizzaJobsFromOffers(
  offers: PizzaOrderOffer[],
  playerWorldX: number,
  playerWorldZ: number
): Job[] {
  return offers.map((offer, idx) => {
    const pizzeria: PizzeriaLocation = getPizzeriaById(offer.pizzeriaId);
    const point: PizzaDeliveryPoint = getDeliveryPointById(offer.targetPointId);
    const meta = ORDER_TYPE_META[offer.type];
    const dist = Math.round(
      Math.hypot(point.worldX - pizzeria.worldX, point.worldZ - pizzeria.worldZ)
    );
    const totalEstCredits = offer.baseCredits + offer.estimatedTipCredits;
    const xpEst = Math.round((65 + (offer.isAgencyVip ? 45 : 0)) * meta.xpMult);
    const repEst = Math.round((24 + (offer.isAgencyVip ? 18 : 0)) * meta.repMult);

    return {
      id: offer.offerId || `pizza_job_${idx}`,
      professionId: 'pizza_courier',
      title: `${offer.pizzaTitle}`,
      description: `${offer.orderName} из пиццерии ${pizzeria.shortName} до ${point.title} (${dist} м).`,
      startLocation: {
        id: pizzeria.id,
        label: pizzeria.name,
        districtLabel: getDistrictName(pizzeria.worldX, pizzeria.worldZ),
        worldX: pizzeria.worldX,
        worldZ: pizzeria.worldZ,
      },
      destinationLocation: {
        id: point.id,
        label: `${point.title} · кв. ${offer.clientApartment || 12}`,
        districtLabel: getDistrictNameForPoint(point),
        worldX: point.worldX,
        worldZ: point.worldZ,
      },
      customerNpc: getCustomerNpcFromPizzaOffer(offer, point),
      timerSec: offer.maxTimeSec,
      conditions: {
        successCriteria: [
          `Забрать горячую пиццу у официанта (${pizzeria.shortName}) [E]`,
          `Доставить до подъезда №${point.porchNum} за ${offer.maxTimeSec} сек`,
          'Сохранить целостность термобокса выше 0%',
        ],
        failCriteria: [
          'Истечение таймера доставки',
          'Полное повреждение термобокса (0%) при авариях',
        ],
      },
      reward: {
        moneyCredits: totalEstCredits,
        professionXp: xpEst,
        reputationDelta: repEst,
      },
      repeatable: true,
      isRandomRoute: Math.hypot(playerWorldX - pizzeria.worldX, playerWorldZ - pizzeria.worldZ) > 40,
      vehicleId: 'player_superbike',
      sourceOrderId: offer.offerId,
    };
  });
}

export function generateMarshrutkaJobs(
  playerWorldX: number,
  playerWorldZ: number
): Job[] {
  const routes = TRANSIT_ROUTES.filter((r) => r.category === 'marshrutka');
  return routes.map((route: TransitRouteDef, idx: number) => {
    const stopsCount = route.spanBlocks === 6 ? 6 : 5;
    const baseCredits = route.spanBlocks === 6 ? 115 : 85;
    const estFares = stopsCount * 12;
    const estSmoothBonus = 24;
    const timerSec = route.spanBlocks === 6 ? 165 : 125;

    return {
      id: `job_marshrutka_${route.id}`,
      professionId: 'marshrutka_driver',
      title: `Маршрут ${route.number}: ${route.terminalA} — ${route.terminalB}`,
      description: `Городской рейс на 3D-маршрутке «ГАЗель-Сити» через ${stopsCount} остановок по расписанию.`,
      startLocation: {
        id: `stop_start_${route.id}`,
        label: `Остановка «${route.terminalA}»`,
        districtLabel: getDistrictName(playerWorldX, playerWorldZ),
        worldX: Math.round(playerWorldX),
        worldZ: Math.round(playerWorldZ),
      },
      destinationLocation: {
        id: `stop_end_${route.id}`,
        label: `Конечная «${route.terminalB}»`,
        districtLabel: route.axis === 'ns' ? 'Магистраль С–Ю' : 'Магистраль З–В',
        worldX: Math.round(playerWorldX + (route.axis === 'ew' ? (idx % 2 === 0 ? 780 : -780) : 0)),
        worldZ: Math.round(playerWorldZ + (route.axis === 'ns' ? (idx % 2 === 0 ? -780 : 780) : 0)),
      },
      customerNpc: {
        id: `npc_dispatcher_${route.id}`,
        name: 'Диспетчер Автоколонны',
        role: 'Диспетчер маршрута',
        charKind: 'dispatcher',
        appearanceSeed: 2040 + idx,
        locationLabel: 'Диспетчерская остановок',
        worldX: Math.round(playerWorldX),
        worldZ: Math.round(playerWorldZ),
        greetingLine: `Линия ${route.number} открыта. Соблюдайте график и берите пассажиров на каждой остановке!`,
      },
      timerSec,
      conditions: {
        successCriteria: [
          `Пересесть в маршрутку и проехать ${stopsCount} остановок`,
          'Останавливаться на остановках (< 22 км/ч) для посадки и высадки',
          'Держать темп по графику ради бонуса и репутации',
        ],
        failCriteria: [
          'Пропуск более половины остановок снижает награду штрафами',
          'Полное разрушение транспорта (0% брони) или отмена рейса',
        ],
      },
      reward: {
        moneyCredits: baseCredits + estFares + estSmoothBonus,
        professionXp: route.spanBlocks === 6 ? 145 : 105,
        reputationDelta: route.spanBlocks === 6 ? 26 : 18,
      },
      repeatable: true,
      isRandomRoute: false,
      vehicleId: 'gazelle_marshrutka',
      transitRouteId: route.id,
    };
  });
}

export interface ProfessionDriverContext {
  playerWorldX: number;
  playerWorldZ: number;
  pizzaOffers?: PizzaOrderOffer[];
  taxiOffers?: TaxiOrderOffer[];
  careerState?: SaveData;
  pizzaState: PizzaProfessionState;
  weather: WeatherPreset;
  seedOffset?: number;
}

export interface ProfessionJobDriver {
  listJobs: (ctx: ProfessionDriverContext) => Job[];
  generateRandomJob: (ctx: ProfessionDriverContext) => Job | null;
}

/**
 * Config-driven template registry for declarative city roles.
 * Adding a new profession (taxi, ambulance, mechanic, etc.) only requires registering
 * its template config below or adding a driver entry — zero duplicated runner/HUD/save code.
 */
export const PROFESSION_TEMPLATE_CONFIGS: Partial<Record<ProfessionId, ProfessionJobTemplateConfig>> = {
  taxi_driver: {
    professionId: 'taxi_driver',
    defaultTitlePrefix: 'Ночной заказ такси',
    defaultVehicleId: 'player_superbike',
    defaultTimerSec: 95,
    baseMoneyCredits: 120,
    baseXp: 85,
    baseReputation: 20,
    completionRadiusM: 12,
    repeatable: true,
    supportsRandomRoute: true,
    successCriteria: [
      'Добраться до точки посадки клиента и довезти до адреса',
      'Уложиться в ночной таймер без критических аварий',
    ],
    failCriteria: ['Истечение таймера заказа', 'Отказ от заказа'],
    destinationAnchors: PIZZA_DELIVERY_POINTS.map((pt) => ({
      id: `taxi_${pt.id}`,
      label: pt.title,
      districtLabel: getDistrictNameForPoint(pt),
      worldX: pt.worldX,
      worldZ: pt.worldZ,
    })),
    customerPool: [
      { id: 'taxi_npc_1', name: 'Анна Соколова', role: 'Пассажир', charKind: 'female' },
      { id: 'taxi_npc_2', name: 'Игорь Демидов', role: 'Пассажир', charKind: 'male' },
    ],
  },
};

function buildConfigTemplateJob(
  cfg: ProfessionJobTemplateConfig,
  ctx: ProfessionDriverContext,
  isRandomRoute: boolean
): Job {
  const prof = getProfessionById(cfg.professionId);
  const seed = Math.abs(Math.floor(Date.now() / 1000) + (ctx.seedOffset || 0) * 37);
  const dest =
    cfg.destinationAnchors[seed % Math.max(1, cfg.destinationAnchors.length)] ?? {
      id: `dest_${cfg.professionId}`,
      label: prof.startLocationLabel,
      districtLabel: 'Деловой центр',
      worldX: 120,
      worldZ: -120,
    };
  const npcTmpl = cfg.customerPool[seed % Math.max(1, cfg.customerPool.length)] ?? {
    id: `npc_${cfg.professionId}_${seed}`,
    name: 'Городской координатор',
    role: prof.categoryLabel,
    charKind: 'dispatcher' as const,
  };
  const dist = Math.round(Math.hypot(dest.worldX - ctx.playerWorldX, dest.worldZ - ctx.playerWorldZ));
  return {
    id: `cfg_${cfg.professionId}_${seed}`,
    professionId: cfg.professionId,
    title: `${cfg.defaultTitlePrefix}: ${dest.label}`,
    description: `${prof.description} Маршрут ${dist} м · ${dest.districtLabel}.`,
    startLocation: {
      id: `start_${cfg.professionId}`,
      label: prof.startLocationLabel,
      districtLabel: getDistrictName(ctx.playerWorldX, ctx.playerWorldZ),
      worldX: Math.round(ctx.playerWorldX),
      worldZ: Math.round(ctx.playerWorldZ),
    },
    destinationLocation: dest,
    customerNpc: {
      id: `${npcTmpl.id}_${seed}`,
      name: npcTmpl.name,
      role: npcTmpl.role,
      charKind: npcTmpl.charKind,
      appearanceSeed: seed % 9000,
      locationLabel: dest.label,
      worldX: dest.worldX,
      worldZ: dest.worldZ,
      greetingLine: npcTmpl.greetingLine,
    },
    timerSec: Math.max(45, Math.min(180, Math.round(cfg.defaultTimerSec + dist / 24))),
    conditions: {
      successCriteria: cfg.successCriteria,
      failCriteria: cfg.failCriteria,
    },
    reward: {
      moneyCredits: Math.round(cfg.baseMoneyCredits + dist * 0.04),
      professionXp: cfg.baseXp,
      reputationDelta: cfg.baseReputation,
    },
    repeatable: cfg.repeatable,
    isRandomRoute,
    vehicleId: cfg.defaultVehicleId,
  };
}

function buildFallbackPreviewJob(
  professionId: ProfessionId,
  ctx: ProfessionDriverContext
): Job {
  const prof = getProfessionById(professionId);
  const seed = Math.abs(Math.floor(Date.now() / 1000) + (ctx.seedOffset || 0) * 31);
  const destPt = PIZZA_DELIVERY_POINTS[seed % PIZZA_DELIVERY_POINTS.length];
  const dist = Math.round(Math.hypot(destPt.worldX - ctx.playerWorldX, destPt.worldZ - ctx.playerWorldZ));

  return {
    id: `preview_job_${professionId}_${seed}`,
    professionId,
    title: `${prof.shortTitle}: смена · ${destPt.title}`,
    description: `${prof.description} (Дистанция ${dist} м · подключается через конфигурацию профессии.)`,
    startLocation: {
      id: `start_${professionId}`,
      label: prof.startLocationLabel,
      districtLabel: getDistrictName(ctx.playerWorldX, ctx.playerWorldZ),
      worldX: Math.round(ctx.playerWorldX),
      worldZ: Math.round(ctx.playerWorldZ),
    },
    destinationLocation: {
      id: `dest_${professionId}_${destPt.id}`,
      label: destPt.title,
      districtLabel: getDistrictNameForPoint(destPt),
      worldX: destPt.worldX,
      worldZ: destPt.worldZ,
    },
    customerNpc: {
      id: `npc_coord_${professionId}`,
      name: 'Городской координатор',
      role: prof.categoryLabel,
      charKind: 'dispatcher',
      appearanceSeed: 500 + (seed % 1000),
      locationLabel: prof.startLocationLabel,
      worldX: destPt.worldX,
      worldZ: destPt.worldZ,
    },
    timerSec: 120,
    conditions: {
      successCriteria: ['Добраться до контрольной точки города', 'Выполнить условия смены до конца таймера'],
      failCriteria: ['Таймер истёк', 'Задание отменено игроком'],
    },
    reward: {
      moneyCredits: prof.baseHourlyEstimate,
      professionXp: 90,
      reputationDelta: 15,
    },
    repeatable: true,
    isRandomRoute: true,
    vehicleId: prof.vehicleIds[0] || 'player_superbike',
  };
}

export const PROFESSION_JOB_DRIVERS: Partial<Record<ProfessionId, ProfessionJobDriver>> = {
  pizza_courier: {
    listJobs: (ctx) =>
      generatePizzaJobsFromOffers(
        ctx.pizzaOffers || [],
        ctx.playerWorldX,
        ctx.playerWorldZ
      ),
    generateRandomJob: (ctx) => {
      const seed = Math.abs(Math.floor(Date.now() / 1000) + (ctx.seedOffset || 0) * 31);
      const pizzeria = getNearestPizzeriaFromWorld(ctx.playerWorldX, ctx.playerWorldZ);
      const points = PIZZA_DELIVERY_POINTS;
      const pt = points[seed % points.length];
      const dist = Math.hypot(pt.worldX - pizzeria.worldX, pt.worldZ - pizzeria.worldZ);
      const maxTimeSec = Math.max(48, Math.min(115, Math.round(40 + dist / 10.2)));
      const baseCredits = Math.max(25, Math.round(34 + dist * 0.048));
      return {
        id: `rand_pizza_${seed}`,
        professionId: 'pizza_courier',
        title: `Случайный маршрут: ${pizzeria.shortName} → ${pt.title}`,
        description: `Срочная доставка горячей пиццы до ${pt.addressLabel} (случайный маршрут по городу).`,
        startLocation: {
          id: pizzeria.id,
          label: pizzeria.name,
          districtLabel: getDistrictName(pizzeria.worldX, pizzeria.worldZ),
          worldX: pizzeria.worldX,
          worldZ: pizzeria.worldZ,
        },
        destinationLocation: {
          id: pt.id,
          label: pt.title,
          districtLabel: getDistrictNameForPoint(pt),
          worldX: pt.worldX,
          worldZ: pt.worldZ,
        },
        customerNpc: {
          id: `npc_rand_${seed}`,
          name: 'Дмитрий Соколов',
          role: 'Заказчик пиццы',
          charKind: 'male',
          appearanceSeed: seed % 9000,
          locationLabel: `${pt.title} · кв. ${10 + (seed % 50)}`,
          worldX: pt.worldX,
          worldZ: pt.worldZ,
        },
        timerSec: maxTimeSec,
        conditions: {
          successCriteria: [
            `Забрать заказ в ${pizzeria.shortName} [E]`,
            `Доставить в ${pt.title} за ${maxTimeSec} сек`,
          ],
          failCriteria: ['Истечение таймера', 'Разрушение термобокса'],
        },
        reward: {
          moneyCredits: baseCredits,
          professionXp: 75,
          reputationDelta: 22,
        },
        repeatable: true,
        isRandomRoute: true,
        vehicleId: 'player_superbike',
      };
    },
  },
  marshrutka_driver: {
    listJobs: (ctx) => generateMarshrutkaJobs(ctx.playerWorldX, ctx.playerWorldZ),
    generateRandomJob: (ctx) => {
      const seed = Math.abs(Math.floor(Date.now() / 1000) + (ctx.seedOffset || 0) * 31);
      const jobs = generateMarshrutkaJobs(ctx.playerWorldX, ctx.playerWorldZ);
      const picked = jobs[seed % Math.max(1, jobs.length)];
      return picked
        ? {
            ...picked,
            id: `rand_marsh_${seed}`,
            isRandomRoute: true,
          }
        : null;
    },
  },
  taxi_driver: {
    listJobs: (ctx) => {
      const offers =
        ctx.taxiOffers && ctx.taxiOffers.length > 0
          ? ctx.taxiOffers
          : generateTaxiOrderOffers(
              ctx.careerState || createDefaultCareerSaveData(),
              ctx.playerWorldX,
              ctx.playerWorldZ,
              ctx.weather,
              ctx.seedOffset || 0
            );
      return offers.map((offer) => ({
        id: `job_${offer.offerId}`,
        professionId: 'taxi_driver',
        title: `${offer.tierLabel}: ${offer.pickupLabel} → ${offer.dropoffLabel}`,
        description: `${offer.carTitle} · ${offer.clientMoodTag} (${offer.distanceMeters} м).`,
        startLocation: {
          id: `taxi_pick_${offer.offerId}`,
          label: offer.pickupLabel,
          districtLabel: offer.pickupDistrict,
          worldX: offer.pickupWorldX,
          worldZ: offer.pickupWorldZ,
        },
        destinationLocation: {
          id: `taxi_drop_${offer.offerId}`,
          label: offer.dropoffLabel,
          districtLabel: offer.dropoffDistrict,
          worldX: offer.dropoffWorldX,
          worldZ: offer.dropoffWorldZ,
        },
        customerNpc: {
          id: `npc_taxi_${offer.offerId}`,
          name: offer.clientName,
          role: `Пассажир (${offer.tierLabel})`,
          charKind: offer.clientCharKind,
          appearanceSeed: offer.clientAppearanceSeed,
          locationLabel: offer.pickupLabel,
          worldX: offer.pickupWorldX,
          worldZ: offer.pickupWorldZ,
        },
        timerSec: offer.maxTimeSec,
        conditions: {
          successCriteria: [
            `Подать 3D-такси к точке «${offer.pickupLabel}» (< 22 км/ч)`,
            'Дождаться посадки 3D-пассажира и довезти до адреса',
            'Избегать столкновений и резкого торможения ради 5★ рейтинга',
          ],
          failCriteria: ['Истечение таймера подачи или поездки', 'Отказ от заказа'],
        },
        reward: {
          moneyCredits: offer.estimatedFareUsd + offer.estimatedTipUsd,
          professionXp: offer.tier === 'night_transfer' ? 160 : offer.tier === 'business_vip' ? 132 : offer.tier === 'comfort' ? 95 : 72,
          reputationDelta: offer.tier === 'night_transfer' ? 32 : offer.tier === 'business_vip' ? 26 : offer.tier === 'comfort' ? 19 : 14,
        },
        repeatable: true,
        isRandomRoute: false,
        vehicleId: offer.chassisId,
        sourceOrderId: offer.offerId,
      }));
    },
    generateRandomJob: (ctx) => {
      const offers = generateTaxiOrderOffers(
        ctx.careerState || createDefaultCareerSaveData(),
        ctx.playerWorldX,
        ctx.playerWorldZ,
        ctx.weather,
        (ctx.seedOffset || 0) + 17
      );
      const seed = Math.abs(Math.floor(Date.now() / 1000) + (ctx.seedOffset || 0) * 31);
      const picked = offers[seed % Math.max(1, offers.length)];
      if (!picked) return null;
      return {
        id: `rand_taxi_${seed}`,
        professionId: 'taxi_driver',
        title: `${picked.tierLabel}: ${picked.pickupLabel} → ${picked.dropoffLabel}`,
        description: `${picked.carTitle} · ${picked.clientMoodTag} (${picked.distanceMeters} м).`,
        startLocation: {
          id: `taxi_pick_${picked.offerId}`,
          label: picked.pickupLabel,
          districtLabel: picked.pickupDistrict,
          worldX: picked.pickupWorldX,
          worldZ: picked.pickupWorldZ,
        },
        destinationLocation: {
          id: `taxi_drop_${picked.offerId}`,
          label: picked.dropoffLabel,
          districtLabel: picked.dropoffDistrict,
          worldX: picked.dropoffWorldX,
          worldZ: picked.dropoffWorldZ,
        },
        customerNpc: {
          id: `npc_taxi_${picked.offerId}`,
          name: picked.clientName,
          role: `Пассажир (${picked.tierLabel})`,
          charKind: picked.clientCharKind,
          appearanceSeed: picked.clientAppearanceSeed,
          locationLabel: picked.pickupLabel,
          worldX: picked.pickupWorldX,
          worldZ: picked.pickupWorldZ,
        },
        timerSec: picked.maxTimeSec,
        conditions: {
          successCriteria: [
            `Подать такси к точке «${picked.pickupLabel}»`,
            'Довезти пассажира с высоким рейтингом комфорта',
          ],
          failCriteria: ['Истечение таймера', 'Отказ от заказа'],
        },
        reward: {
          moneyCredits: picked.estimatedFareUsd + picked.estimatedTipUsd,
          professionXp: 110,
          reputationDelta: 20,
        },
        repeatable: true,
        isRandomRoute: true,
        vehicleId: picked.chassisId,
        sourceOrderId: picked.offerId,
      };
    },
  },
};

export function getAvailableJobsForProfession(
  professionId: ProfessionId,
  ctx: ProfessionDriverContext
): Job[] {
  const driver = PROFESSION_JOB_DRIVERS[professionId];
  if (driver) return driver.listJobs(ctx);
  const tmpl = PROFESSION_TEMPLATE_CONFIGS[professionId];
  if (tmpl) return [buildConfigTemplateJob(tmpl, ctx, false)];
  return [buildFallbackPreviewJob(professionId, ctx)];
}

export function generateRandomProfessionJob(
  professionId: ProfessionId,
  playerWorldX: number,
  playerWorldZ: number,
  pizzaState: PizzaProfessionState,
  weather: WeatherPreset,
  seedOffset = 0
): Job | null {
  const ctx: ProfessionDriverContext = {
    playerWorldX,
    playerWorldZ,
    pizzaState,
    weather,
    seedOffset,
  };
  const driver = PROFESSION_JOB_DRIVERS[professionId];
  if (driver) return driver.generateRandomJob(ctx);
  const tmpl = PROFESSION_TEMPLATE_CONFIGS[professionId];
  if (tmpl) return buildConfigTemplateJob(tmpl, ctx, true);
  return buildFallbackPreviewJob(professionId, ctx);
}

export function createMissionFromJob(job: Job, isRandomRoute = job.isRandomRoute): Mission {
  const now = Date.now();
  return {
    missionId: `mission_${job.id}_${now}`,
    jobId: job.id,
    professionId: job.professionId,
    title: job.title,
    description: job.description,
    startLocation: job.startLocation,
    destinationLocation: job.destinationLocation,
    customerNpc: job.customerNpc,
    timerMaxSec: job.timerSec,
    timerRemainingSec: job.timerSec,
    conditions: job.conditions,
    reward: job.reward,
    status: 'active',
    canCancel: true,
    repeatable: job.repeatable,
    isRandomRoute,
    progressPct: 0,
    startedAt: now,
    updatedAt: now,
    completedAt: null,
    vehicleId: job.vehicleId,
    sourceOrderId: job.sourceOrderId,
    transitRouteId: job.transitRouteId,
  };
}

export function buildJobFromMission(mission: Mission): Job {
  return {
    id: mission.jobId,
    professionId: mission.professionId,
    title: mission.title,
    description: mission.description,
    startLocation: mission.startLocation,
    destinationLocation: mission.destinationLocation,
    customerNpc: mission.customerNpc,
    timerSec: mission.timerMaxSec,
    conditions: mission.conditions,
    reward: mission.reward,
    repeatable: mission.repeatable,
    isRandomRoute: mission.isRandomRoute,
    vehicleId: mission.vehicleId,
    sourceOrderId: mission.sourceOrderId,
    transitRouteId: mission.transitRouteId,
  };
}

export function replayJobFromHistoryItem(item: CompletedMissionHistoryItem): Job | null {
  if (!item.jobSnapshot) return null;
  const now = Date.now();
  return {
    ...item.jobSnapshot,
    id: `${item.jobSnapshot.id}_replay_${now}`,
    repeatable: true,
  };
}

export function tickUniversalMission(
  mission: Mission,
  playerWorldX: number,
  playerWorldZ: number,
  dt: number,
  completionRadiusM = 12
): {
  nextMission: Mission;
  completed: boolean;
  failed: boolean;
  failReason?: string;
} {
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
  const remaining = Math.max(0, mission.timerRemainingSec - safeDt);
  const distToDest = Math.hypot(
    mission.destinationLocation.worldX - playerWorldX,
    mission.destinationLocation.worldZ - playerWorldZ
  );
  const totalDist = Math.max(
    40,
    Math.hypot(
      mission.destinationLocation.worldX - mission.startLocation.worldX,
      mission.destinationLocation.worldZ - mission.startLocation.worldZ
    )
  );
  const progressPct = Math.max(
    5,
    Math.min(99, Math.round((1 - Math.min(distToDest, totalDist) / totalDist) * 100))
  );

  if (distToDest <= completionRadiusM) {
    return {
      nextMission: {
        ...mission,
        timerRemainingSec: remaining,
        progressPct: 100,
        status: 'completed',
        updatedAt: Date.now(),
        completedAt: Date.now(),
      },
      completed: true,
      failed: false,
    };
  }

  if (remaining <= 0) {
    const failReason = 'Таймер задания истёк';
    return {
      nextMission: {
        ...mission,
        timerRemainingSec: 0,
        status: 'failed',
        failReason,
        updatedAt: Date.now(),
        completedAt: Date.now(),
      },
      completed: false,
      failed: true,
      failReason,
    };
  }

  return {
    nextMission: {
      ...mission,
      timerRemainingSec: remaining,
      progressPct,
      updatedAt: Date.now(),
    },
    completed: false,
    failed: false,
  };
}

export function syncPizzaOrderToMission(
  activeOrder: ActivePizzaOrder | null,
  prevMission: Mission | null
): Mission | null {
  if (!activeOrder) {
    if (prevMission?.professionId === 'pizza_courier') return null;
    return prevMission;
  }

  const pizzeria = getPizzeriaById(activeOrder.pizzeriaId);
  const point = getDeliveryPointById(activeOrder.targetPointId);
  const meta = ORDER_TYPE_META[activeOrder.type];
  const progressPct =
    activeOrder.phase === 'picking_up'
      ? 20
      : Math.min(
          95,
          Math.max(
            35,
            Math.round(
              35 +
                ((activeOrder.maxTimeSec - activeOrder.remainingSec) /
                  Math.max(1, activeOrder.maxTimeSec)) *
                  55
            )
          )
        );

  return {
    missionId: prevMission?.sourceOrderId === activeOrder.orderId
      ? prevMission.missionId
      : `mission_pizza_${activeOrder.orderId}`,
    jobId: activeOrder.orderId,
    professionId: 'pizza_courier',
    title: `${activeOrder.pizzaTitle} (${pizzeria.shortName})`,
    description: `${activeOrder.orderName} · ${point.title}, кв. ${activeOrder.clientApartment}`,
    startLocation: {
      id: pizzeria.id,
      label: pizzeria.name,
      districtLabel: getDistrictName(pizzeria.worldX, pizzeria.worldZ),
      worldX: pizzeria.worldX,
      worldZ: pizzeria.worldZ,
    },
    destinationLocation: {
      id: point.id,
      label: `${point.title} · Подъезд ${point.porchNum}`,
      districtLabel: getDistrictNameForPoint(point),
      worldX: point.worldX,
      worldZ: point.worldZ,
    },
    customerNpc: {
      id: activeOrder.clientId,
      name: activeOrder.clientName,
      role: activeOrder.clientIsRepeat ? 'Постоянный клиент' : 'Заказчик пиццы',
      charKind: activeOrder.clientCharKind,
      appearanceSeed: activeOrder.clientAppearanceSeed,
      locationLabel: `${point.title} · кв. ${activeOrder.clientApartment}`,
      worldX: point.worldX,
      worldZ: point.worldZ,
    },
    timerMaxSec: activeOrder.maxTimeSec,
    timerRemainingSec: activeOrder.remainingSec,
    conditions: {
      successCriteria: [
        'Забрать пиццу у официанта [E]',
        `Доставить к подъезду №${point.porchNum} за ${activeOrder.maxTimeSec} с`,
      ],
      failCriteria: ['Таймер истёк', 'Бокс повреждён до 0%'],
    },
    reward: {
      moneyCredits: activeOrder.baseCredits,
      professionXp: Math.round(65 * meta.xpMult),
      reputationDelta: Math.round(24 * meta.repMult),
    },
    status: 'active',
    canCancel: true,
    repeatable: true,
    isRandomRoute: false,
    progressPct,
    startedAt: activeOrder.startedAt,
    updatedAt: activeOrder.updatedAt,
    completedAt: null,
    vehicleId: 'player_superbike',
    sourceOrderId: activeOrder.orderId,
  };
}

export function recordCompletedMissionInCareer(
  saveData: SaveData,
  mission: Mission,
  rewardOverride?: Reward,
  ratingPct = 90
): SaveData {
  const clean = sanitizeCareerSaveData(saveData);
  const claimedIds = clean.claimedMissionIds ?? [];
  if (claimedIds.includes(mission.missionId)) {
    // Idempotency guard: prevent duplicate reward payout on frame races or double submission
    return {
      ...clean,
      activeMission: null,
      updatedAt: Date.now(),
    };
  }
  const reward = rewardOverride ?? mission.reward;
  const curProg = clean.progressByProfession[mission.professionId];
  const nextXp = curProg.xp + Math.max(0, Math.round(reward.professionXp));
  const nextLevel = Math.max(curProg.level, computeProfessionLevelFromXp(nextXp));
  const now = Date.now();

  const histItem: CompletedMissionHistoryItem = {
    missionId: mission.missionId,
    professionId: mission.professionId,
    title: mission.title,
    status: 'completed',
    moneyCredits: Math.max(0, Math.round(reward.moneyCredits)),
    professionXp: Math.max(0, Math.round(reward.professionXp)),
    reputationDelta: Math.round(reward.reputationDelta),
    completedAt: now,
    sourceOrderId: mission.sourceOrderId,
    transitRouteId: mission.transitRouteId,
    jobSnapshot: buildJobFromMission(mission),
  };

  const prevProfRep = clean.reputation.byProfession[mission.professionId] ?? 0;
  const nextProfRep = Math.max(-20, prevProfRep + Math.round(reward.reputationDelta));
  const nextCityRep = Math.max(0, clean.reputation.cityReputation + Math.round(reward.reputationDelta));

  return {
    ...clean,
    activeProfessionId: mission.professionId,
    activeMission: null,
    progressByProfession: {
      ...clean.progressByProfession,
      [mission.professionId]: {
        ...curProg,
        xp: nextXp,
        level: nextLevel,
        completedJobs: curProg.completedJobs + 1,
        totalMoneyEarned: curProg.totalMoneyEarned + Math.max(0, Math.round(reward.moneyCredits)),
        bestRatingPct: Math.max(curProg.bestRatingPct, Math.min(100, Math.round(ratingPct))),
        lastWorkedAt: now,
      },
    },
    reputation: {
      cityReputation: nextCityRep,
      byProfession: {
        ...clean.reputation.byProfession,
        [mission.professionId]: nextProfRep,
      },
    },
    history: [histItem, ...clean.history].slice(0, 40),
    claimedMissionIds: [...claimedIds, mission.missionId].slice(-120),
    updatedAt: now,
  };
}

export function recordFailedMissionInCareer(
  saveData: SaveData,
  mission: Mission,
  failReason: string,
  repPenalty = -8
): SaveData {
  const clean = sanitizeCareerSaveData(saveData);
  const curProg = clean.progressByProfession[mission.professionId];
  const now = Date.now();
  const prevProfRep = clean.reputation.byProfession[mission.professionId] ?? 0;

  const histItem: CompletedMissionHistoryItem = {
    missionId: mission.missionId,
    professionId: mission.professionId,
    title: mission.title,
    status: 'failed',
    moneyCredits: 0,
    professionXp: 0,
    reputationDelta: repPenalty,
    completedAt: now,
    failReason,
    sourceOrderId: mission.sourceOrderId,
    transitRouteId: mission.transitRouteId,
    jobSnapshot: buildJobFromMission(mission),
  };

  return {
    ...clean,
    activeMission: null,
    progressByProfession: {
      ...clean.progressByProfession,
      [mission.professionId]: {
        ...curProg,
        failedJobs: curProg.failedJobs + 1,
        lastWorkedAt: now,
      },
    },
    reputation: {
      cityReputation: Math.max(0, clean.reputation.cityReputation + repPenalty),
      byProfession: {
        ...clean.reputation.byProfession,
        [mission.professionId]: Math.max(-20, prevProfRep + repPenalty),
      },
    },
    history: [histItem, ...clean.history].slice(0, 40),
    updatedAt: now,
  };
}

export function cancelMissionInCareer(saveData: SaveData, mission: Mission): SaveData {
  const clean = sanitizeCareerSaveData(saveData);
  const curProg = clean.progressByProfession[mission.professionId];
  const now = Date.now();

  const histItem: CompletedMissionHistoryItem = {
    missionId: mission.missionId,
    professionId: mission.professionId,
    title: mission.title,
    status: 'cancelled',
    moneyCredits: 0,
    professionXp: 0,
    reputationDelta: 0,
    completedAt: now,
    sourceOrderId: mission.sourceOrderId,
    transitRouteId: mission.transitRouteId,
    jobSnapshot: buildJobFromMission(mission),
  };

  return {
    ...clean,
    activeMission: null,
    activeTransitShift:
      mission.professionId === 'marshrutka_driver' ||
      mission.professionId === 'tram_driver' ||
      mission.professionId === 'trolleybus_driver'
        ? null
        : clean.activeTransitShift,
    activeTaxiOrder:
      mission.professionId === 'taxi_driver' ? null : clean.activeTaxiOrder,
    progressByProfession: {
      ...clean.progressByProfession,
      [mission.professionId]: {
        ...curProg,
        cancelledJobs: curProg.cancelledJobs + 1,
        lastWorkedAt: now,
      },
    },
    history: [histItem, ...clean.history].slice(0, 40),
    updatedAt: now,
  };
}

export function upgradeProfessionSkill(
  saveData: SaveData,
  skillId: string,
  playerCredits: number
): {
  nextSave: SaveData;
  upgraded: boolean;
  creditsCost: number;
  reason?: string;
} {
  const clean = sanitizeCareerSaveData(saveData);
  const skill = SKILL_CATALOG.find((s) => s.id === skillId);
  if (!skill) {
    return { nextSave: clean, upgraded: false, creditsCost: 0, reason: 'Навык не найден' };
  }
  const currentLvl = clean.skillLevels[skillId] || 0;
  if (currentLvl >= skill.maxLevel) {
    return { nextSave: clean, upgraded: false, creditsCost: 0, reason: 'Максимальный уровень' };
  }
  const xpCost = skill.xpCostPerLevel * (currentLvl + 1);
  const creditCost = xpCost;
  const prog = clean.progressByProfession[skill.professionId];

  if (prog.xp >= xpCost) {
    return {
      upgraded: true,
      creditsCost: 0,
      nextSave: {
        ...clean,
        progressByProfession: {
          ...clean.progressByProfession,
          [skill.professionId]: {
            ...prog,
            xp: prog.xp - xpCost,
          },
        },
        skillLevels: {
          ...clean.skillLevels,
          [skillId]: currentLvl + 1,
        },
        updatedAt: Date.now(),
      },
    };
  }

  if (playerCredits >= creditCost) {
    return {
      upgraded: true,
      creditsCost: creditCost,
      nextSave: {
        ...clean,
        skillLevels: {
          ...clean.skillLevels,
          [skillId]: currentLvl + 1,
        },
        updatedAt: Date.now(),
      },
    };
  }

  return {
    nextSave: clean,
    upgraded: false,
    creditsCost: creditCost,
    reason: `Нужно ${xpCost} Опыта профессии или $${creditCost.toLocaleString('en-US')}`,
  };
}

export function migratePizzaAndMissionsToCareer(
  careerRaw: Partial<SaveData> | null | undefined,
  pizzaState: PizzaProfessionState,
  _missionState?: MissionState,
  authSession?: { userId: string; displayName: string; isAuthenticated: boolean }
): SaveData {
  const base = careerRaw
    ? sanitizeCareerSaveData(careerRaw)
    : createDefaultCareerSaveData(
        authSession?.userId || 'guest_pilot',
        authSession?.displayName || 'Локальный пилот',
        Boolean(authSession?.isAuthenticated)
      );

  const pizzaProg = base.progressByProfession.pizza_courier;
  const mergedPizzaXp = Math.max(pizzaProg.xp, pizzaState.xp || 0);
  const mergedPizzaDone = Math.max(pizzaProg.completedJobs, pizzaState.totalDeliveries || 0);
  const mergedPizzaFailed = Math.max(pizzaProg.failedJobs, pizzaState.failedDeliveries || 0);
  const mergedPizzaEarned = Math.max(pizzaProg.totalMoneyEarned, pizzaState.totalEarnings || 0);
  const mergedPizzaRep = Math.max(
    base.reputation.byProfession.pizza_courier || 0,
    pizzaState.reputation || 0
  );

  // Compute aggregate city reputation dynamically from all profession standings if higher
  let sumProfRep = 0;
  for (const p of PROFESSION_REGISTRY) {
    if (p.id === 'pizza_courier') sumProfRep += mergedPizzaRep;
    else sumProfRep += base.reputation.byProfession[p.id] || 0;
  }

  const syncedPizzaMission = syncPizzaOrderToMission(pizzaState.activeOrder, base.activeMission);

  return {
    ...base,
    ownerUserId: authSession?.userId || base.ownerUserId,
    ownerDisplayName: authSession?.displayName || base.ownerDisplayName,
    isAuthenticated: authSession ? authSession.isAuthenticated : base.isAuthenticated,
    activeMission: syncedPizzaMission,
    progressByProfession: {
      ...base.progressByProfession,
      pizza_courier: {
        ...pizzaProg,
        xp: mergedPizzaXp,
        level: Math.max(
          pizzaProg.level,
          pizzaState.rank || 1,
          computeProfessionLevelFromXp(mergedPizzaXp)
        ),
        completedJobs: mergedPizzaDone,
        failedJobs: mergedPizzaFailed,
        totalMoneyEarned: mergedPizzaEarned,
      },
    },
    reputation: {
      cityReputation: Math.max(base.reputation.cityReputation, sumProfRep),
      byProfession: {
        ...base.reputation.byProfession,
        pizza_courier: mergedPizzaRep,
      },
    },
    businesses: {
      ...base.businesses,
      delivery_agency_hq: {
        unlocked:
          Boolean(base.businesses.delivery_agency_hq?.unlocked) ||
          Boolean(pizzaState.deliveryAgency?.unlocked),
        level: Math.max(
          base.businesses.delivery_agency_hq?.level || 1,
          pizzaState.deliveryAgency?.level || 1
        ),
      },
    },
    legacyPizzaMirror: pizzaState,
  };
}
