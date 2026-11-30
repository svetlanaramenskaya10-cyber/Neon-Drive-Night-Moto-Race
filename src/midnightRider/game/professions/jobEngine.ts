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
import {
  CompletedMissionHistoryItem,
  Job,
  Mission,
  NPC,
  ProfessionId,
  Reward,
  SaveData,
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

export function generateRandomProfessionJob(
  professionId: ProfessionId,
  playerWorldX: number,
  playerWorldZ: number,
  _pizzaState: PizzaProfessionState,
  _weather: WeatherPreset,
  seedOffset = 0
): Job | null {
  const seed = Math.abs(Math.floor(Date.now() / 1000) + seedOffset * 31);
  if (professionId === 'pizza_courier') {
    const pizzeria = getNearestPizzeriaFromWorld(playerWorldX, playerWorldZ);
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
  }

  if (professionId === 'marshrutka_driver') {
    const jobs = generateMarshrutkaJobs(playerWorldX, playerWorldZ);
    const picked = jobs[seed % jobs.length];
    return picked
      ? {
          ...picked,
          id: `rand_marsh_${seed}`,
          isRandomRoute: true,
        }
      : null;
  }

  const prof = getProfessionById(professionId);
  return {
    id: `preview_job_${professionId}`,
    professionId,
    title: `${prof.shortTitle}: городская смена`,
    description: `${prof.description} (Модуль профессии подключится на следующем этапе развития города.)`,
    startLocation: {
      id: `start_${professionId}`,
      label: prof.startLocationLabel,
      districtLabel: getDistrictName(playerWorldX, playerWorldZ),
      worldX: Math.round(playerWorldX),
      worldZ: Math.round(playerWorldZ),
    },
    destinationLocation: {
      id: `dest_${professionId}`,
      label: prof.startLocationLabel,
      districtLabel: 'Деловой центр',
      worldX: 0,
      worldZ: 0,
    },
    customerNpc: {
      id: `npc_coord_${professionId}`,
      name: 'Городской координатор',
      role: prof.categoryLabel,
      charKind: 'dispatcher',
      appearanceSeed: 500,
      locationLabel: prof.startLocationLabel,
      worldX: 0,
      worldZ: 0,
    },
    timerSec: 120,
    conditions: {
      successCriteria: ['Выполнить условия смены'],
      failCriteria: ['Таймер истёк или смена отменена'],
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
    updatedAt: now,
  };
}

export function recordFailedMissionInCareer(
  saveData: SaveData,
  mission: Mission,
  _failReason: string,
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
