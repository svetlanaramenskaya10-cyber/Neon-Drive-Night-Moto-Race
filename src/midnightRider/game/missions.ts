import type { InteractiveVenueKind } from './cityBuildings';
import { CITY_BLOCK_PITCH, getDistrictName } from './roadCurve';

export type MissionCategory = 'route' | 'stunt' | 'combo';

export type MissionStepType =
  | 'reach_zone'
  | 'service_visit'
  | 'near_miss'
  | 'distance'
  | 'top_speed'
  | 'wheelie_seconds'
  | 'combo_score';

export interface MissionTargetCoord {
  ix: number;
  iz: number;
  districtLabel: string;
}

export interface MissionStepDefinition {
  id: string;
  label: string;
  type: MissionStepType;
  targetValue: number;
  unitLabel: string;
  targetCoord?: MissionTargetCoord;
  targetVenueKind?: InteractiveVenueKind | 'any';
}

export interface MissionDefinition {
  id: string;
  title: string;
  description: string;
  category: MissionCategory;
  rewardCredits: number;
  steps: MissionStepDefinition[];
}

export interface ActiveMissionProgress {
  missionId: string;
  currentStepIndex: number;
  stepProgress: number;
  startedAt: number;
  updatedAt: number;
}

export interface MissionStateStats {
  totalRouteContractsCompleted: number;
  totalStuntContractsCompleted: number;
  totalComboContractsCompleted: number;
  lastCompletedMissionId: string | null;
  lastCompletedAt: number | null;
}

export interface MissionState {
  activeMission: ActiveMissionProgress | null;
  completedMissionIds: string[];
  totalMissionsCompleted: number;
  missionStats: MissionStateStats;
}

export const REACH_ZONE_RADIUS_METERS = 38;

export const MISSION_CATALOG: MissionDefinition[] = [
  {
    id: 'route_downtown_sprint',
    title: 'Ночной транзит по центру',
    description: 'Доберитесь до перекрёстка Сити-Центра по GPS и обслужите байк на любой городской точке.',
    category: 'route',
    rewardCredits: 90,
    steps: [
      {
        id: 'reach_downtown',
        label: 'Прибыть в Сити-Центр (GPS-узел)',
        type: 'reach_zone',
        targetValue: 1,
        unitLabel: 'точка',
        targetCoord: { ix: 2, iz: -2, districtLabel: 'Сити-Центр' },
      },
      {
        id: 'visit_any_venue',
        label: 'Заехать на АЗС, Drive-Thru, мойку или СТО',
        type: 'service_visit',
        targetValue: 1,
        unitLabel: 'визит',
        targetVenueKind: 'any',
      },
    ],
  },
  {
    id: 'stunt_shadow_weaver',
    title: 'Тень между полосами',
    description: 'Покажите мастерство плотного потока: серия обгонов впритирку и скоростной рывок.',
    category: 'stunt',
    rewardCredits: 110,
    steps: [
      {
        id: 'close_overtakes_6',
        label: 'Опасные обгоны впритирку',
        type: 'near_miss',
        targetValue: 6,
        unitLabel: 'обг.',
      },
      {
        id: 'hit_speed_230',
        label: 'Разогнаться до 230 км/ч',
        type: 'top_speed',
        targetValue: 230,
        unitLabel: 'км/ч',
      },
    ],
  },
  {
    id: 'combo_express_courier',
    title: 'Северный экспресс-маршрут',
    description: 'Пройдите дальний перегон на Северный проспект и закрепите его чистыми обгонами.',
    category: 'combo',
    rewardCredits: 150,
    steps: [
      {
        id: 'cover_1000m',
        label: 'Преодолеть дистанцию по городу',
        type: 'distance',
        targetValue: 1000,
        unitLabel: 'м',
      },
      {
        id: 'reach_north_ave',
        label: 'Выйти на Северный проспект (GPS-узел)',
        type: 'reach_zone',
        targetValue: 1,
        unitLabel: 'точка',
        targetCoord: { ix: -1, iz: -3, districtLabel: 'Северный проспект' },
      },
      {
        id: 'express_overtakes_4',
        label: 'Совершить обгоны на финальном отрезке',
        type: 'near_miss',
        targetValue: 4,
        unitLabel: 'обг.',
      },
    ],
  },
  {
    id: 'stunt_night_wheelie',
    title: 'Ночной вилли-рейд',
    description: 'Удерживайте байк на заднем колесе и наберите серию очков стиля.',
    category: 'stunt',
    rewardCredits: 135,
    steps: [
      {
        id: 'wheelie_4s',
        label: 'Удерживать вилли на трассе [Пробел / E]',
        type: 'wheelie_seconds',
        targetValue: 4,
        unitLabel: 'с',
      },
      {
        id: 'style_score_3500',
        label: 'Набрать очки за шаг',
        type: 'combo_score',
        targetValue: 3500,
        unitLabel: 'очк. стиля',
      },
    ],
  },
  {
    id: 'combo_cyber_ring',
    title: 'Кольцо Неон-Драйва',
    description: 'Прорвитесь к Восточной развязке, пройдите пит-стоп и удерживайте высокий темп.',
    category: 'combo',
    rewardCredits: 180,
    steps: [
      {
        id: 'reach_east_ring',
        label: 'Достичь Восточной развязки (GPS-узел)',
        type: 'reach_zone',
        targetValue: 1,
        unitLabel: 'точка',
        targetCoord: { ix: 3, iz: 1, districtLabel: 'Восточная развязка' },
      },
      {
        id: 'pitstop_refuel',
        label: 'Пройти пит-стоп на АЗС, Drive-Thru или СТО',
        type: 'service_visit',
        targetValue: 1,
        unitLabel: 'пит-стоп',
        targetVenueKind: 'any',
      },
      {
        id: 'sprint_1200m',
        label: 'Проехать скоростной участок',
        type: 'distance',
        targetValue: 1200,
        unitLabel: 'м',
      },
    ],
  },
  {
    id: 'stunt_hyper_overdrive',
    title: 'Предел гипербайка',
    description: 'Экстремальный контракт: выйдите за 265 км/ч и пройдите 10 машин вплотную.',
    category: 'stunt',
    rewardCredits: 220,
    steps: [
      {
        id: 'hit_speed_265',
        label: 'Развить скорость 265 км/ч',
        type: 'top_speed',
        targetValue: 265,
        unitLabel: 'км/ч',
      },
      {
        id: 'hyper_overtakes_10',
        label: 'Десять опасных обгонов подряд',
        type: 'near_miss',
        targetValue: 10,
        unitLabel: 'обг.',
      },
    ],
  },
];

export function createDefaultMissionState(): MissionState {
  return {
    activeMission: null,
    completedMissionIds: [],
    totalMissionsCompleted: 0,
    missionStats: {
      totalRouteContractsCompleted: 0,
      totalStuntContractsCompleted: 0,
      totalComboContractsCompleted: 0,
      lastCompletedMissionId: null,
      lastCompletedAt: null,
    },
  };
}

export function getMissionDefinition(missionId: string | null | undefined): MissionDefinition | undefined {
  if (!missionId) return undefined;
  return MISSION_CATALOG.find((m) => m.id === missionId);
}

export function sanitizeMissionState(raw: unknown): MissionState {
  const def = createDefaultMissionState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return def;
  }

  const r = raw as any;
  const completedIds: string[] = Array.isArray(r.completedMissionIds)
    ? Array.from(
        new Set(
          r.completedMissionIds.filter(
            (id: unknown): id is string =>
              typeof id === 'string' && Boolean(getMissionDefinition(id))
          )
        )
      )
    : [];

  let activeMission: ActiveMissionProgress | null = null;
  const rawActive = r.activeMission;
  if (rawActive && typeof rawActive === 'object' && typeof rawActive.missionId === 'string') {
    const mDef = getMissionDefinition(rawActive.missionId);
    if (mDef && mDef.steps.length > 0) {
      const stepIdx =
        typeof rawActive.currentStepIndex === 'number' && Number.isFinite(rawActive.currentStepIndex)
          ? Math.max(0, Math.min(mDef.steps.length - 1, Math.floor(rawActive.currentStepIndex)))
          : 0;
      const stepDef = mDef.steps[stepIdx];
      const rawProg =
        typeof rawActive.stepProgress === 'number' && Number.isFinite(rawActive.stepProgress)
          ? Math.max(0, rawActive.stepProgress)
          : 0;
      activeMission = {
        missionId: mDef.id,
        currentStepIndex: stepIdx,
        stepProgress: Math.min(stepDef.targetValue, rawProg),
        startedAt:
          typeof rawActive.startedAt === 'number' && rawActive.startedAt > 0
            ? rawActive.startedAt
            : Date.now(),
        updatedAt:
          typeof rawActive.updatedAt === 'number' && rawActive.updatedAt > 0
            ? rawActive.updatedAt
            : Date.now(),
      };
    }
  }

  const totalCompleted =
    typeof r.totalMissionsCompleted === 'number' && Number.isFinite(r.totalMissionsCompleted)
      ? Math.max(completedIds.length, Math.floor(r.totalMissionsCompleted))
      : completedIds.length;

  const rawStats = r.missionStats && typeof r.missionStats === 'object' ? r.missionStats : {};

  return {
    activeMission,
    completedMissionIds: completedIds,
    totalMissionsCompleted: totalCompleted,
    missionStats: {
      totalRouteContractsCompleted:
        typeof rawStats.totalRouteContractsCompleted === 'number' &&
        Number.isFinite(rawStats.totalRouteContractsCompleted)
          ? Math.max(0, Math.floor(rawStats.totalRouteContractsCompleted))
          : 0,
      totalStuntContractsCompleted:
        typeof rawStats.totalStuntContractsCompleted === 'number' &&
        Number.isFinite(rawStats.totalStuntContractsCompleted)
          ? Math.max(0, Math.floor(rawStats.totalStuntContractsCompleted))
          : 0,
      totalComboContractsCompleted:
        typeof rawStats.totalComboContractsCompleted === 'number' &&
        Number.isFinite(rawStats.totalComboContractsCompleted)
          ? Math.max(0, Math.floor(rawStats.totalComboContractsCompleted))
          : 0,
      lastCompletedMissionId:
        typeof rawStats.lastCompletedMissionId === 'string'
          ? rawStats.lastCompletedMissionId
          : null,
      lastCompletedAt:
        typeof rawStats.lastCompletedAt === 'number' && Number.isFinite(rawStats.lastCompletedAt)
          ? rawStats.lastCompletedAt
          : null,
    },
  };
}

export function acceptMissionState(state: MissionState, missionId: string): MissionState {
  const def = getMissionDefinition(missionId);
  if (!def) return state;

  const now = Date.now();
  return {
    ...sanitizeMissionState(state),
    activeMission: {
      missionId: def.id,
      currentStepIndex: 0,
      stepProgress: 0,
      startedAt: now,
      updatedAt: now,
    },
  };
}

export function abandonMissionState(state: MissionState): MissionState {
  return {
    ...sanitizeMissionState(state),
    activeMission: null,
  };
}

export function getActiveMissionStepInfo(state: MissionState): {
  mission: MissionDefinition;
  step: MissionStepDefinition;
  stepIndex: number;
  totalSteps: number;
  progressValue: number;
  progressPct: number;
} | null {
  if (!state.activeMission) return null;
  const mission = getMissionDefinition(state.activeMission.missionId);
  if (!mission || mission.steps.length === 0) return null;

  const idx = Math.max(0, Math.min(mission.steps.length - 1, state.activeMission.currentStepIndex));
  const step = mission.steps[idx];
  const progressValue = Math.max(0, Math.min(step.targetValue, state.activeMission.stepProgress));
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((progressValue / Math.max(1, step.targetValue)) * 100))
  );

  return {
    mission,
    step,
    stepIndex: idx,
    totalSteps: mission.steps.length,
    progressValue,
    progressPct,
  };
}

export function getActiveMissionTargetCoord(
  state: MissionState
): (MissionTargetCoord & { worldX: number; worldZ: number; districtName: string }) | null {
  const info = getActiveMissionStepInfo(state);
  if (!info || info.step.type !== 'reach_zone' || !info.step.targetCoord) return null;
  const worldX = info.step.targetCoord.ix * CITY_BLOCK_PITCH;
  const worldZ = info.step.targetCoord.iz * CITY_BLOCK_PITCH;
  return {
    ...info.step.targetCoord,
    worldX,
    worldZ,
    districtName: info.step.targetCoord.districtLabel || getDistrictName(worldX, worldZ),
  };
}

export type MissionProgressEvent =
  | {
      kind: 'ride_tick';
      worldX: number;
      worldZ: number;
      deltaDist: number;
      speedKmh: number;
      isWheelie: boolean;
      dt: number;
      deltaScore: number;
    }
  | {
      kind: 'near_miss';
      count: number;
    }
  | {
      kind: 'venue_visit';
      venueKind: InteractiveVenueKind;
    };

export interface MissionAdvanceResult {
  nextState: MissionState;
  changed: boolean;
  stepCompleted?: MissionStepDefinition;
  missionCompleted?: MissionDefinition;
}

export function advanceMissionProgress(
  currentState: MissionState,
  event: MissionProgressEvent
): MissionAdvanceResult {
  if (!currentState.activeMission) {
    return { nextState: currentState, changed: false };
  }

  const mission = getMissionDefinition(currentState.activeMission.missionId);
  if (!mission || mission.steps.length === 0) {
    return { nextState: currentState, changed: false };
  }

  const stepIdx = Math.max(
    0,
    Math.min(mission.steps.length - 1, currentState.activeMission.currentStepIndex)
  );
  const step = mission.steps[stepIdx];
  const prevProgress = currentState.activeMission.stepProgress;
  let nextProgress = prevProgress;
  let reached = false;

  if (event.kind === 'ride_tick') {
    if (step.type === 'reach_zone' && step.targetCoord) {
      const tx = step.targetCoord.ix * CITY_BLOCK_PITCH;
      const tz = step.targetCoord.iz * CITY_BLOCK_PITCH;
      if (Math.hypot(tx - event.worldX, tz - event.worldZ) <= REACH_ZONE_RADIUS_METERS) {
        nextProgress = step.targetValue;
        reached = true;
      }
    } else if (step.type === 'distance' && event.deltaDist > 0) {
      nextProgress = Math.min(step.targetValue, prevProgress + event.deltaDist);
      reached = nextProgress >= step.targetValue;
    } else if (step.type === 'top_speed' && event.speedKmh > prevProgress) {
      nextProgress = Math.min(step.targetValue, Math.round(event.speedKmh));
      reached = event.speedKmh >= step.targetValue;
    } else if (step.type === 'wheelie_seconds' && event.isWheelie && event.dt > 0) {
      nextProgress = Math.min(step.targetValue, Number((prevProgress + event.dt).toFixed(2)));
      reached = nextProgress >= step.targetValue;
    } else if (step.type === 'combo_score' && event.deltaScore > 0) {
      nextProgress = Math.min(step.targetValue, prevProgress + event.deltaScore);
      reached = nextProgress >= step.targetValue;
    }
  } else if (event.kind === 'near_miss') {
    if (step.type === 'near_miss' && event.count > 0) {
      nextProgress = Math.min(step.targetValue, prevProgress + event.count);
      reached = nextProgress >= step.targetValue;
    }
  } else if (event.kind === 'venue_visit') {
    if (
      step.type === 'service_visit' &&
      event.venueKind !== 'none' &&
      (!step.targetVenueKind ||
        step.targetVenueKind === 'any' ||
        step.targetVenueKind === event.venueKind)
    ) {
      nextProgress = Math.min(step.targetValue, prevProgress + 1);
      reached = nextProgress >= step.targetValue;
    }
  }

  const changed = nextProgress !== prevProgress || reached;
  if (!changed) {
    return { nextState: currentState, changed: false };
  }

  const now = Date.now();
  if (!reached) {
    return {
      changed: true,
      nextState: {
        ...currentState,
        activeMission: {
          ...currentState.activeMission,
          stepProgress: nextProgress,
          updatedAt: now,
        },
      },
    };
  }

  // Step completed! Either advance to next step or finish contract
  const nextStepIdx = stepIdx + 1;
  if (nextStepIdx < mission.steps.length) {
    return {
      changed: true,
      stepCompleted: step,
      nextState: {
        ...currentState,
        activeMission: {
          ...currentState.activeMission,
          currentStepIndex: nextStepIdx,
          stepProgress: 0,
          updatedAt: now,
        },
      },
    };
  }

  // Entire mission completed!
  const completedIds = currentState.completedMissionIds.includes(mission.id)
    ? [...currentState.completedMissionIds]
    : [...currentState.completedMissionIds, mission.id];

  const stats = { ...currentState.missionStats };
  if (mission.category === 'route') stats.totalRouteContractsCompleted += 1;
  else if (mission.category === 'stunt') stats.totalStuntContractsCompleted += 1;
  else stats.totalComboContractsCompleted += 1;
  stats.lastCompletedMissionId = mission.id;
  stats.lastCompletedAt = now;

  return {
    changed: true,
    stepCompleted: step,
    missionCompleted: mission,
    nextState: {
      activeMission: null,
      completedMissionIds: completedIds,
      totalMissionsCompleted: currentState.totalMissionsCompleted + 1,
      missionStats: stats,
    },
  };
}
