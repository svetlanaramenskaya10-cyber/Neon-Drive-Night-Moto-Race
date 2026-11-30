import * as THREE from 'three';
import { CITY_BLOCK_PITCH, hasTramLine } from './roadCurve';

export type TransitCategory = 'tram' | 'bus' | 'trolley' | 'marshrutka';
export type TransitAxis = 'ns' | 'ew';

export interface RouteLegStopDef {
  alongCoord: number;
  name: string;
  landmarkTag?: string;
}

export interface RouteLegDef {
  axis: TransitAxis;
  gridLine: number;
  startAlong: number;
  endAlong: number;
  travelSign: -1 | 1;
  stops: RouteLegStopDef[];
}

export interface TransitRouteDef {
  id: string;
  category: TransitCategory;
  number: string;
  terminalA: string; // Start terminal name
  terminalB: string; // End terminal name
  axis: TransitAxis;
  /** Preferred grid line selector (e.g. even/odd avenue or tram corridor) */
  corridorSlot: number;
  /** Number of 260m blocks between Конечная А and Конечная Б (3 or 6 so 100% align with 3D terminal stations!) */
  spanBlocks: 3 | 6;
  /** Half-cycle selector (0 or 1) when spanBlocks === 3 */
  halfCycle: 0 | 1;
  accentHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  landmarksSummary?: string;
  approxDistanceKm?: number;
  legs?: RouteLegDef[];
}

export const TRANSIT_ROUTES: ReadonlyArray<TransitRouteDef> = [
  // === ТРАМВАИ (4 индивидуальных маршрута по трамвайным веткам) ===
  {
    id: 'tram_t1',
    category: 'tram',
    number: 'Т-1',
    terminalA: 'ЦЕНТР. ВОКЗАЛ',
    terminalB: 'ЮЖНЫЙ ПАРК',
    axis: 'ns',
    corridorSlot: 0,
    spanBlocks: 3,
    halfCycle: 0,
    accentHex: '#fbbf24',
    badgeBgHex: '#dc2626',
    badgeTextHex: '#ffffff',
  },
  {
    id: 'tram_t3',
    category: 'tram',
    number: 'Т-3',
    terminalA: 'РЕЧНОЙ ПОРТ',
    terminalB: 'УНИВЕРСИТЕТ',
    axis: 'ew',
    corridorSlot: 2,
    spanBlocks: 3,
    halfCycle: 0,
    accentHex: '#fde047',
    badgeBgHex: '#b91c1c',
    badgeTextHex: '#ffffff',
  },
  {
    id: 'tram_t5',
    category: 'tram',
    number: 'Т-5',
    terminalA: 'ПР. МИРА',
    terminalB: 'СТАДИОН АРЕНА',
    axis: 'ns',
    corridorSlot: 0,
    spanBlocks: 6,
    halfCycle: 0,
    accentHex: '#fb923c',
    badgeBgHex: '#991b1b',
    badgeTextHex: '#fef08a',
  },
  {
    id: 'tram_t7',
    category: 'tram',
    number: 'Т-7',
    terminalA: 'НАБЕРЕЖНАЯ',
    terminalB: 'ТЕХНОПАРК',
    axis: 'ew',
    corridorSlot: 2,
    spanBlocks: 6,
    halfCycle: 0,
    accentHex: '#fcd34d',
    badgeBgHex: '#dc2626',
    badgeTextHex: '#ffffff',
  },

  // === АВТОБУСЫ (4 индивидуальных городских маршрута) ===
  {
    id: 'bus_12',
    category: 'bus',
    number: '12',
    terminalA: 'Ж/Д ВОКЗАЛ',
    terminalB: 'МОРСКОЙ ПОРТ',
    axis: 'ns',
    corridorSlot: 0,
    spanBlocks: 3,
    halfCycle: 0,
    accentHex: '#38bdf8',
    badgeBgHex: '#0284c7',
    badgeTextHex: '#ffffff',
  },
  {
    id: 'bus_24',
    category: 'bus',
    number: '24',
    terminalA: 'АЭРОПОРТ',
    terminalB: 'ЦЕНТР ГОРОДА',
    axis: 'ew',
    corridorSlot: 0,
    spanBlocks: 3,
    halfCycle: 0,
    accentHex: '#4ade80',
    badgeBgHex: '#0369a1',
    badgeTextHex: '#f8fafc',
  },
  {
    id: 'bus_47',
    category: 'bus',
    number: '47',
    terminalA: 'АВТОВОКЗАЛ',
    terminalB: 'ОЛИМП-ПАРК',
    axis: 'ns',
    corridorSlot: 1,
    spanBlocks: 6,
    halfCycle: 1,
    accentHex: '#22d3ee',
    badgeBgHex: '#0284c7',
    badgeTextHex: '#fef08a',
  },
  {
    id: 'bus_65',
    category: 'bus',
    number: '65',
    terminalA: 'СТУДГОРОДОК',
    terminalB: 'ЛАЗУРНЫЙ БЕРЕГ',
    axis: 'ew',
    corridorSlot: 1,
    spanBlocks: 6,
    halfCycle: 1,
    accentHex: '#60a5fa',
    badgeBgHex: '#1d4ed8',
    badgeTextHex: '#ffffff',
  },

  // === ТРОЛЛЕЙБУСЫ (3 индивидуальных маршрута) ===
  {
    id: 'trolley_4',
    category: 'trolley',
    number: '4',
    terminalA: 'ПЛ. ПОБЕДЫ',
    terminalB: 'БОТАНИЧЕСКИЙ САД',
    axis: 'ns',
    corridorSlot: 0,
    spanBlocks: 3,
    halfCycle: 0,
    accentHex: '#2dd4bf',
    badgeBgHex: '#0d9488',
    badgeTextHex: '#ffffff',
  },
  {
    id: 'trolley_8',
    category: 'trolley',
    number: '8',
    terminalA: 'ДОМ КУЛЬТУРЫ',
    terminalB: 'СЕВЕРНЫЙ ЛУЧ',
    axis: 'ew',
    corridorSlot: 0,
    spanBlocks: 3,
    halfCycle: 1,
    accentHex: '#34d399',
    badgeBgHex: '#0f766e',
    badgeTextHex: '#fef9c3',
  },
  {
    id: 'trolley_15',
    category: 'trolley',
    number: '15',
    terminalA: 'МЕТРО ЦЕНТР',
    terminalB: 'ПРИМОРСКИЙ ПР.',
    axis: 'ns',
    corridorSlot: 1,
    spanBlocks: 6,
    halfCycle: 0,
    accentHex: '#38bdf8',
    badgeBgHex: '#0e7490',
    badgeTextHex: '#ffffff',
  },

  // === МАРШРУТНЫЕ ГАЗЕЛИ (4 длинных извилистых маршрута «Конечная А ↔ Конечная Б» мимо ориентиров) ===
  {
    id: 'marsh_7',
    category: 'marshrutka',
    number: 'М-7',
    terminalA: 'ТРЦ ГАЛЕРЕЯ',
    terminalB: 'УНИВЕРСИТЕТ',
    axis: 'ns',
    corridorSlot: 0,
    spanBlocks: 6,
    halfCycle: 0,
    accentHex: '#facc15',
    badgeBgHex: '#eab308',
    badgeTextHex: '#0f172a',
    approxDistanceKm: 3.2,
    landmarksSummary: 'Маркет 24 · Школа №1 · Детсад · Мост Харбор · Университет',
    legs: [
      {
        axis: 'ns',
        gridLine: 0,
        startAlong: -165,
        endAlong: 260,
        travelSign: 1,
        stops: [
          { alongCoord: -86, name: 'Конечная «ТРЦ Галерея»', landmarkTag: 'Супермаркет Маркет 24' },
          { alongCoord: 184, name: 'Ост. «Глобус Fresh»', landmarkTag: 'Супермаркет' },
        ],
      },
      {
        axis: 'ew',
        gridLine: 1,
        startAlong: 0,
        endAlong: 520,
        travelSign: 1,
        stops: [
          { alongCoord: 438, name: 'Ост. «Школа №1»', landmarkTag: 'Школа №1' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 2,
        startAlong: 260,
        endAlong: 0,
        travelSign: -1,
        stops: [
          { alongCoord: 78, name: 'Ост. «Детсад «Солнышко»»', landmarkTag: 'Детский сад' },
        ],
      },
      {
        axis: 'ew',
        gridLine: 0,
        startAlong: 520,
        endAlong: 260,
        travelSign: -1,
        stops: [
          { alongCoord: 342, name: 'Ост. «Городской Автовокзал»', landmarkTag: 'Автовокзал' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 1,
        startAlong: 0,
        endAlong: 780,
        travelSign: 1,
        stops: [
          { alongCoord: 428, name: 'Ост. «Соборная площадь»', landmarkTag: 'Кафедральный собор' },
        ],
      },
      {
        axis: 'ew',
        gridLine: 3,
        startAlong: 260,
        endAlong: -260,
        travelSign: -1,
        stops: [
          { alongCoord: 120, name: 'Ост. «Большой Мост Харбор»', landmarkTag: 'Мост через канал' },
        ],
      },
      {
        axis: 'ns',
        gridLine: -1,
        startAlong: 780,
        endAlong: 300,
        travelSign: -1,
        stops: [
          { alongCoord: 348, name: 'Конечная «Университет»', landmarkTag: 'Государственный университет' },
        ],
      },
    ],
  },
  {
    id: 'marsh_19',
    category: 'marshrutka',
    number: 'М-19',
    terminalA: 'Ж/Д ВОКЗАЛ',
    terminalB: 'АВТОВОКЗАЛ',
    axis: 'ns',
    corridorSlot: 1,
    spanBlocks: 6,
    halfCycle: 0,
    accentHex: '#fde047',
    badgeBgHex: '#f59e0b',
    badgeTextHex: '#090d16',
    approxDistanceKm: 2.7,
    landmarksSummary: 'Ж/Д Вокзал · Таксопарк · Полиция 102 · Больница №1 · Euro Market',
    legs: [
      {
        axis: 'ns',
        gridLine: 1,
        startAlong: -310,
        endAlong: -780,
        travelSign: -1,
        stops: [
          { alongCoord: -385, name: 'Конечная «Ж/Д Вокзал»', landmarkTag: 'Ж/Д Вокзал' },
          { alongCoord: -688, name: 'Ост. «Аэропорт · Север»', landmarkTag: 'Аэропорт' },
        ],
      },
      {
        axis: 'ew',
        gridLine: -3,
        startAlong: 260,
        endAlong: 0,
        travelSign: -1,
        stops: [
          { alongCoord: 82, name: 'Ост. «Таксопарк 24/7»', landmarkTag: 'Служба такси' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 0,
        startAlong: -780,
        endAlong: -520,
        travelSign: 1,
        stops: [
          { alongCoord: -692, name: 'Ост. «Полиция · Участок 102»', landmarkTag: 'Полицейский участок' },
        ],
      },
      {
        axis: 'ew',
        gridLine: -2,
        startAlong: 0,
        endAlong: -260,
        travelSign: -1,
        stops: [
          { alongCoord: -135, name: 'Ост. «Аква Мойка · Sever Oil»', landmarkTag: 'АЗС' },
        ],
      },
      {
        axis: 'ns',
        gridLine: -1,
        startAlong: -520,
        endAlong: -260,
        travelSign: 1,
        stops: [
          { alongCoord: -435, name: 'Ост. «Аэропорт · Терминал А»', landmarkTag: 'Аэропорт' },
        ],
      },
      {
        axis: 'ew',
        gridLine: -1,
        startAlong: -260,
        endAlong: 260,
        travelSign: 1,
        stops: [
          { alongCoord: -78, name: 'Ост. «Больница №1 · 103»', landmarkTag: 'Больница №1' },
          { alongCoord: 78, name: 'Ост. «Euro Market»', landmarkTag: 'Супермаркет' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 1,
        startAlong: -260,
        endAlong: 220,
        travelSign: 1,
        stops: [
          { alongCoord: 185, name: 'Конечная «Автовокзал»', landmarkTag: 'Автовокзал' },
        ],
      },
    ],
  },
  {
    id: 'marsh_33',
    category: 'marshrutka',
    number: 'М-33',
    terminalA: 'БОЛЬНИЦА №1',
    terminalB: 'ПРИЧАЛ ХАРБОР',
    axis: 'ew',
    corridorSlot: 1,
    spanBlocks: 6,
    halfCycle: 1,
    accentHex: '#fbbf24',
    badgeBgHex: '#eab308',
    badgeTextHex: '#0f172a',
    approxDistanceKm: 2.8,
    landmarksSummary: 'Больница №1 · Мэрия · Детсад · Школа №1 · Мост через канал',
    legs: [
      {
        axis: 'ew',
        gridLine: -1,
        startAlong: -200,
        endAlong: 0,
        travelSign: 1,
        stops: [
          { alongCoord: -115, name: 'Конечная «Больница №1»', landmarkTag: 'Больница №1' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 0,
        startAlong: -260,
        endAlong: 0,
        travelSign: 1,
        stops: [
          { alongCoord: -86, name: 'Ост. «Маркет 24»', landmarkTag: 'Супермаркет' },
        ],
      },
      {
        axis: 'ew',
        gridLine: 0,
        startAlong: 0,
        endAlong: 520,
        travelSign: 1,
        stops: [
          { alongCoord: 142, name: 'Ост. «Мэрия города»', landmarkTag: 'Администрация' },
          { alongCoord: 392, name: 'Ост. «Кинотеатр Премьера»', landmarkTag: 'Кинотеатр' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 2,
        startAlong: 0,
        endAlong: 260,
        travelSign: 1,
        stops: [
          { alongCoord: 88, name: 'Ост. «Детсад «Солнышко»»', landmarkTag: 'Детский сад' },
        ],
      },
      {
        axis: 'ew',
        gridLine: 1,
        startAlong: 520,
        endAlong: 0,
        travelSign: -1,
        stops: [
          { alongCoord: 432, name: 'Ост. «Школа №1 · Гимназия»', landmarkTag: 'Школа №1' },
          { alongCoord: 175, name: 'Ост. «Глобус Fresh»', landmarkTag: 'Супермаркет' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 0,
        startAlong: 260,
        endAlong: 780,
        travelSign: 1,
        stops: [
          { alongCoord: 445, name: 'Ост. «Въезд на Большой Мост»', landmarkTag: 'Мост через канал' },
        ],
      },
      {
        axis: 'ew',
        gridLine: 3,
        startAlong: 0,
        endAlong: -260,
        travelSign: -1,
        stops: [
          { alongCoord: -165, name: 'Конечная «Причал Харбор»', landmarkTag: 'Набережная канала' },
        ],
      },
    ],
  },
  {
    id: 'marsh_51',
    category: 'marshrutka',
    number: 'М-51',
    terminalA: 'ТАКСОПАРК 24/7',
    terminalB: 'ЮЖНЫЙ МОСТ',
    axis: 'ew',
    corridorSlot: 1,
    spanBlocks: 6,
    halfCycle: 1,
    accentHex: '#fde047',
    badgeBgHex: '#d97706',
    badgeTextHex: '#ffffff',
    approxDistanceKm: 3.0,
    landmarksSummary: 'Таксопарк · Полиция 102 · Больница №1 · Университет · Мост',
    legs: [
      {
        axis: 'ew',
        gridLine: -3,
        startAlong: 195,
        endAlong: 0,
        travelSign: -1,
        stops: [
          { alongCoord: 105, name: 'Конечная «Таксопарк 24/7»', landmarkTag: 'Служба такси' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 0,
        startAlong: -780,
        endAlong: -260,
        travelSign: 1,
        stops: [
          { alongCoord: -692, name: 'Ост. «Управление Полиции»', landmarkTag: 'Полицейский участок' },
          { alongCoord: -412, name: 'Ост. «Пожарная часть №1»', landmarkTag: 'МЧС 101' },
        ],
      },
      {
        axis: 'ew',
        gridLine: -1,
        startAlong: 0,
        endAlong: -520,
        travelSign: -1,
        stops: [
          { alongCoord: -92, name: 'Ост. «Больница №1»', landmarkTag: 'Больница №1' },
          { alongCoord: -385, name: 'Ост. «Западная Аллея»', landmarkTag: 'Жилой квартал' },
        ],
      },
      {
        axis: 'ns',
        gridLine: -2,
        startAlong: -260,
        endAlong: 260,
        travelSign: 1,
        stops: [
          { alongCoord: 92, name: 'Ост. «Набережная Харбор»', landmarkTag: 'Харбор' },
        ],
      },
      {
        axis: 'ew',
        gridLine: 1,
        startAlong: -520,
        endAlong: 0,
        travelSign: 1,
        stops: [
          { alongCoord: -182, name: 'Ост. «Университет»', landmarkTag: 'Государственный университет' },
        ],
      },
      {
        axis: 'ns',
        gridLine: 0,
        startAlong: 260,
        endAlong: 860,
        travelSign: 1,
        stops: [
          { alongCoord: 830, name: 'Конечная «Южный Мост Харбор»', landmarkTag: 'Большой Мост' },
        ],
      },
    ],
  },
];

const ROUTE_BY_ID = new Map<string, TransitRouteDef>(
  TRANSIT_ROUTES.map((r) => [r.id, r])
);

export function getTransitRouteById(id?: string): TransitRouteDef | undefined {
  if (!id) return undefined;
  return ROUTE_BY_ID.get(id);
}

export function pickRouteForTransitKind(
  category: TransitCategory,
  seedIndex: number,
  forceAxis?: TransitAxis
): TransitRouteDef {
  const candidates = TRANSIT_ROUTES.filter(
    (r) => r.category === category && (!forceAxis || r.axis === forceAxis)
  );
  const pool =
    candidates.length > 0
      ? candidates
      : TRANSIT_ROUTES.filter((r) => r.category === category);
  const idx = ((seedIndex % pool.length) + pool.length) % pool.length;
  return pool[idx];
}

/**
 * Deterministic corridor phase so Central Avenue (ns, 0) keeps segment -1 (player spawn z = -78)
 * 100% through-running while placing equipped 3D Terminal Stations at seg = -2 (z = -464) and seg = 0 (z = +204)!
 */
export function getCorridorTerminalPhase(axis: TransitAxis, lineIdx: number): number {
  if (axis === 'ns' && lineIdx === 0) return 2;
  return (((lineIdx * 2 + (axis === 'ew' ? 1 : 2)) % 3) + 3) % 3;
}

export const TERMINAL_LOCAL_OFFSET = 74;

/**
 * Computes the active [minAlong, maxAlong] terminal-to-terminal bounds for a specific route
 * around the vehicle's current position. Both endpoints coincide with real 3D Terminal Stations!
 */
export function getRouteTerminalBounds(
  route: TransitRouteDef,
  axis: TransitAxis,
  lineIdx: number,
  refAlong: number
): {
  minAlong: number;
  maxAlong: number;
  minSeg: number;
  maxSeg: number;
} {
  const phase = getCorridorTerminalPhase(axis, lineIdx);
  const seg = Math.floor(refAlong / CITY_BLOCK_PITCH);
  if (route.spanBlocks === 6) {
    const epoch6 = Math.floor((seg + phase) / 6);
    const minSeg = epoch6 * 6 - phase;
    const maxSeg = minSeg + 5;
    return {
      minSeg,
      maxSeg,
      minAlong: (minSeg + 0.5) * CITY_BLOCK_PITCH - TERMINAL_LOCAL_OFFSET,
      maxAlong: (maxSeg + 0.5) * CITY_BLOCK_PITCH + TERMINAL_LOCAL_OFFSET,
    };
  }
  const epoch3 = Math.floor((seg + phase) / 3);
  const minSeg = epoch3 * 3 - phase;
  const maxSeg = minSeg + 2;
  return {
    minSeg,
    maxSeg,
    minAlong: (minSeg + 0.5) * CITY_BLOCK_PITCH - TERMINAL_LOCAL_OFFSET,
    maxAlong: (maxSeg + 0.5) * CITY_BLOCK_PITCH + TERMINAL_LOCAL_OFFSET,
  };
}

export interface CorridorTerminalSpec {
  axis: TransitAxis;
  lineIdx: number;
  segIdx: number;
  localAlong: number;
  worldAlong: number;
  /** Travel sign of vehicles ARRIVING into this terminal before turning around */
  arrivalTravelSign: -1 | 1;
  stationName: string;
  hasTram: boolean;
  routes: TransitRouteDef[];
}

const TERMINAL_STATION_TITLES_A = [
  'КОНЕЧНАЯ «ЦЕНТР. ВОКЗАЛ»',
  'КОНЕЧНАЯ «РЕЧНОЙ ПОРТ»',
  'КОНЕЧНАЯ «СЕВЕРНЫЙ ЛУЧ»',
  'КОНЕЧНАЯ «АЭРОПОРТ»',
];

const TERMINAL_STATION_TITLES_B = [
  'КОНЕЧНАЯ «ЮЖНЫЙ ПАРК»',
  'КОНЕЧНАЯ «МОРСКОЙ ПОРТ»',
  'КОНЕЧНАЯ «УНИВЕРСИТЕТ»',
  'КОНЕЧНАЯ «ЛАЗУРНЫЙ БЕРЕГ»',
];

/**
 * Checks whether a road segment `(axis, lineIdx, segIdx)` hosts a 3D Terminal Station ("Конечная станция").
 * Placed on major transit corridors (Central/even avenues, tram corridors, and primary E-W corridors).
 */
export function getSegmentTerminalStationSpec(
  axis: TransitAxis,
  lineIdx: number,
  segIdx: number
): CorridorTerminalSpec | null {
  const hasTram = hasTramLine(axis, lineIdx);
  // Equip tram corridors and every even avenue/cross-street + +/-1 avenues with terminal stations
  const isTransitCorridor =
    hasTram || Math.abs(lineIdx) <= 1 || ((lineIdx % 2) + 2) % 2 === 0;
  if (!isTransitCorridor) return null;

  const phase = getCorridorTerminalPhase(axis, lineIdx);
  const mod3 = (((segIdx + phase) % 3) + 3) % 3;
  if (mod3 !== 0 && mod3 !== 2) return null;

  const isNorthOrWestEnd = mod3 === 0;
  const arrivalTravelSign: -1 | 1 = isNorthOrWestEnd ? -1 : 1;
  const localAlong = isNorthOrWestEnd ? -TERMINAL_LOCAL_OFFSET : TERMINAL_LOCAL_OFFSET;
  const worldAlong = (segIdx + 0.5) * CITY_BLOCK_PITCH + localAlong;

  const routes = TRANSIT_ROUTES.filter((r) => {
    if (r.category === 'tram' && !hasTram) return false;
    return r.axis === axis;
  });

  const titlePool = isNorthOrWestEnd ? TERMINAL_STATION_TITLES_A : TERMINAL_STATION_TITLES_B;
  const titleIdx = Math.abs(lineIdx * 3 + segIdx) % titlePool.length;
  const primaryRoute = routes[0];
  const stationName = primaryRoute
    ? `КОНЕЧНАЯ «${isNorthOrWestEnd ? primaryRoute.terminalA : primaryRoute.terminalB}»`
    : titlePool[titleIdx];

  return {
    axis,
    lineIdx,
    segIdx,
    localAlong,
    worldAlong,
    arrivalTravelSign,
    stationName,
    hasTram,
    routes,
  };
}

/**
 * Snap a transit vehicle's grid line near `centerLine` onto its assigned route corridor.
 */
export function pickCorridorLineForRoute(
  route: TransitRouteDef,
  centerLine: number
): number {
  if (route.category === 'tram') {
    for (let d = 0; d <= 4; d++) {
      if (hasTramLine(route.axis, centerLine + d)) return centerLine + d;
      if (d > 0 && hasTramLine(route.axis, centerLine - d)) return centerLine - d;
    }
    return route.axis === 'ns' ? 0 : 2;
  }
  const wantParity = Math.abs(route.corridorSlot) % 2;
  if (Math.abs(centerLine % 2) === wantParity) return centerLine;
  return centerLine + (centerLine >= 0 ? 1 : -1);
}

/* ============================================================================
 * SHARED CACHED LED ROUTE NUMBER & DESTINATION BOARD MATERIALS (FRONT/SIDE/REAR)
 * ============================================================================ */
const wideBoardMatCache = new Map<string, THREE.MeshBasicMaterial>();
const rearBadgeMatCache = new Map<string, THREE.MeshBasicMaterial>();
const terminalBoardMatCache = new Map<string, THREE.MeshStandardMaterial>();

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function getTransitWideRouteBoardMaterial(routeId: string): THREE.MeshBasicMaterial {
  const route = getTransitRouteById(routeId) ?? TRANSIT_ROUTES[0];
  let mat = wideBoardMatCache.get(route.id);
  if (mat) return mat;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep recessed LED matrix housing
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, 512, 112);

    ctx.strokeStyle = route.accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 506, 106);

    // High-contrast route number badge on left
    ctx.fillStyle = route.badgeBgHex;
    drawRoundRect(ctx, 10, 10, 146, 92, 12);
    ctx.fill();

    ctx.fillStyle = route.badgeTextHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = route.number.length >= 4 ? '900 48px system-ui, sans-serif' : '900 58px system-ui, sans-serif';
    ctx.fillText(route.number, 83, 58);

    // Two-line LED destination matrix: КОНЕЧНАЯ А ◄► КОНЕЧНАЯ Б
    ctx.textAlign = 'left';
    ctx.fillStyle = route.accentHex;
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.fillText(route.terminalA, 172, 38, 326);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(`◄► ${route.terminalB}`, 172, 79, 326);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.userData.shared = true;
  wideBoardMatCache.set(route.id, mat);
  return mat;
}

export function getTransitRearBadgeMaterial(routeId: string): THREE.MeshBasicMaterial {
  const route = getTransitRouteById(routeId) ?? TRANSIT_ROUTES[0];
  let mat = rearBadgeMatCache.get(route.id);
  if (mat) return mat;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, 256, 128);

    ctx.fillStyle = route.badgeBgHex;
    drawRoundRect(ctx, 8, 8, 240, 112, 16);
    ctx.fill();

    ctx.strokeStyle = route.accentHex;
    ctx.lineWidth = 5;
    drawRoundRect(ctx, 8, 8, 240, 112, 16);
    ctx.stroke();

    ctx.fillStyle = route.badgeTextHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = route.number.length >= 4 ? '900 66px system-ui, sans-serif' : '900 78px system-ui, sans-serif';
    ctx.fillText(route.number, 128, 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.userData.shared = true;
  rearBadgeMatCache.set(route.id, mat);
  return mat;
}

/**
 * Tall illuminated LED Departure Board texture for 3D Terminal Stations ("КОНЕЧНАЯ СТАНЦИЯ • ТАБЛО ОТПРАВЛЕНИЯ")
 */
export function getTerminalDepartureBoardMaterial(
  spec: CorridorTerminalSpec,
  maxAnisotropy = 4
): THREE.MeshStandardMaterial {
  const key = `${spec.axis}:${spec.hasTram ? 1 : 0}:${spec.stationName}`;
  let mat = terminalBoardMatCache.get(key);
  if (mat) return mat;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#060b16';
    ctx.fillRect(0, 0, 512, 384);

    // Header banner
    const hdrGrad = ctx.createLinearGradient(0, 0, 512, 0);
    hdrGrad.addColorStop(0, spec.hasTram ? '#991b1b' : '#0369a1');
    hdrGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(0, 0, 512, 82);

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 82, 512, 5);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(spec.stationName, 18, 36, 370);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('ЭЛЕКТРОННОЕ ТАБЛО ОТПРАВЛЕНИЯ • РАЗВОРОТ', 18, 66, 390);

    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'right';
    ctx.font = '900 28px monospace';
    ctx.fillText('23:45', 494, 48);

    // Column headers
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('МАРШРУТ', 18, 108);
    ctx.fillText('НАПРАВЛЕНИЕ РЕЙСА', 124, 108);
    ctx.textAlign = 'right';
    ctx.fillText('ОТПРАВЛ.', 492, 108);

    const rows = spec.routes.slice(0, 5);
    const waitLabels = ['ПОСАДКА', '1 МИН', '3 МИН', '5 МИН', '7 МИН'];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const ry = 122 + i * 50;
      ctx.fillStyle = i % 2 === 0 ? '#0d1526' : '#111c33';
      ctx.fillRect(12, ry, 488, 42);

      // Route badge
      ctx.fillStyle = r.badgeBgHex;
      drawRoundRect(ctx, 18, ry + 5, 86, 32, 7);
      ctx.fill();
      ctx.fillStyle = r.badgeTextHex;
      ctx.textAlign = 'center';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(r.number, 61, ry + 28);

      // Destination
      const targetDest = spec.arrivalTravelSign === -1 ? r.terminalB : r.terminalA;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(`► ${targetDest}`, 122, ry + 28, 255);

      // Departure status
      ctx.textAlign = 'right';
      ctx.fillStyle = i === 0 ? '#4ade80' : '#fbbf24';
      ctx.font = '900 19px monospace';
      ctx.fillText(waitLabels[i], 488, ry + 28);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.userData.shared = true;
  mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  mat.userData.shared = true;
  terminalBoardMatCache.set(key, mat);
  return mat;
}
