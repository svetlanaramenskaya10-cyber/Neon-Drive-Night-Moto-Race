import {
  CANAL_BLOCK_Z,
  CITY_BLOCK_PITCH,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  getDistrictName,
  getEwStreetName,
  getNsStreetName,
} from '../roadCurve';
import { getTransitRouteById, TRANSIT_ROUTES, TransitRouteDef } from '../transitRoutes';
import type { BusStopZoneInfo } from '../urbanLife';
import { computeProfessionLevelFromXp } from './registry';
import type {
  ActiveTransitShiftState,
  Mission,
  RouteCornerWaypoint,
  SaveData,
  TransitLatenessState,
  TransitObstacleSpec,
  TransitShiftResultSummary,
  TransitStopNode,
} from './types';

/* ============================================================================
 * EXTENSIBLE PUBLIC TRANSIT PROFESSION ENGINE
 * Configured declaratively for Marshrutka (active), Tram & Trolleybus (ready).
 * Generates winding multi-turn Terminal-to-Terminal routes passing city landmarks,
 * dynamic road obstacles, and runs the 8-step transit loop.
 * ============================================================================ */

export type PublicTransitProfessionId = 'marshrutka_driver' | 'tram_driver' | 'trolleybus_driver';

export interface PublicTransitRoleConfig {
  professionId: PublicTransitProfessionId;
  category: 'marshrutka' | 'tram' | 'trolley';
  vehicleId: string;
  title: string;
  maxCapacity: number;
  baseRouteCredits: number;
  farePerPassenger: number;
  missedStopPenaltyCredits: number;
  stopRadiusMeters: number;
  stopMaxSpeedKmh: number;
  dwellSeconds: number;
  status: 'active' | 'prototype_locked';
}

export const PUBLIC_TRANSIT_CONFIGS: Record<
  'marshrutka_driver' | 'tram_driver' | 'trolleybus_driver',
  PublicTransitRoleConfig
> = {
  marshrutka_driver: {
    professionId: 'marshrutka_driver',
    category: 'marshrutka',
    vehicleId: 'gazelle_marshrutka',
    title: 'Маршрутчик «ГАЗель-Сити»',
    maxCapacity: 16,
    baseRouteCredits: 85,
    farePerPassenger: 4,
    missedStopPenaltyCredits: 16,
    stopRadiusMeters: 18.0,
    stopMaxSpeedKmh: 24,
    dwellSeconds: 2.6,
    status: 'active',
  },
  tram_driver: {
    professionId: 'tram_driver',
    category: 'tram',
    vehicleId: 'city_tram_car',
    title: 'Водитель трамвая',
    maxCapacity: 48,
    baseRouteCredits: 115,
    farePerPassenger: 3,
    missedStopPenaltyCredits: 18,
    stopRadiusMeters: 21.0,
    stopMaxSpeedKmh: 20,
    dwellSeconds: 3.1,
    status: 'prototype_locked',
  },
  trolleybus_driver: {
    professionId: 'trolleybus_driver',
    category: 'trolley',
    vehicleId: 'city_trolleybus',
    title: 'Водитель троллейбуса',
    maxCapacity: 40,
    baseRouteCredits: 100,
    farePerPassenger: 3,
    missedStopPenaltyCredits: 16,
    stopRadiusMeters: 19.5,
    stopMaxSpeedKmh: 22,
    dwellSeconds: 2.9,
    status: 'prototype_locked',
  },
};

export const STOP_TRIGGER_RADIUS_METERS = 24;

export function getMarshrutkaRoutes(): TransitRouteDef[] {
  return TRANSIT_ROUTES.filter((r) => r.category === 'marshrutka');
}

export interface NearestStopAnchor {
  found: boolean;
  distanceMeters: number;
  worldX: number;
  worldZ: number;
  axis: 'ns' | 'ew';
  gridLine: number;
  travelSign: -1 | 1;
  stopName: string;
}

export function findNearestCityStop(
  worldX: number,
  worldZ: number,
  busStops: BusStopZoneInfo[],
  marshStops: BusStopZoneInfo[]
): NearestStopAnchor {
  let bestDist = Infinity;
  let bestZone: BusStopZoneInfo | null = null;
  let bestIsMarsh = false;

  for (let i = 0; i < marshStops.length; i++) {
    const z = marshStops[i];
    if (!z.active) continue;
    const d = Math.hypot(z.worldX - worldX, z.worldZ - worldZ);
    if (d < bestDist) {
      bestDist = d;
      bestZone = z;
      bestIsMarsh = true;
    }
  }
  for (let i = 0; i < busStops.length; i++) {
    const z = busStops[i];
    if (!z.active) continue;
    const d = Math.hypot(z.worldX - worldX, z.worldZ - worldZ);
    if (d < bestDist) {
      bestDist = d;
      bestZone = z;
      bestIsMarsh = false;
    }
  }

  if (bestZone) {
    const street =
      bestZone.axis === 'ns'
        ? getNsStreetName(bestZone.gridLine)
        : getEwStreetName(bestZone.gridLine);
    return {
      found: bestDist <= STOP_TRIGGER_RADIUS_METERS,
      distanceMeters: Math.round(bestDist),
      worldX: bestZone.worldX,
      worldZ: bestZone.worldZ,
      axis: bestZone.axis,
      gridLine: bestZone.gridLine,
      travelSign: bestZone.travelSign,
      stopName: bestIsMarsh ? `Остановка маршрутки (${street})` : `Остановка (${street})`,
    };
  }

  const ix = Math.round(worldX / CITY_BLOCK_PITCH);
  const ev = evalNsRoadAtZ(ix, worldZ);
  return {
    found: false,
    distanceMeters: 999,
    worldX: ev.centerX + 12,
    worldZ,
    axis: 'ns',
    gridLine: ix,
    travelSign: -1,
    stopName: `Остановка (${getNsStreetName(ix)})`,
  };
}

const URBAN_STOP_TITLES_NS = [
  'ТРЦ «Галерея»',
  'Площадь Неона',
  'Университетская',
  'Деловой квартал',
  'Медцентр Сити',
  'Южный Рынок',
  'Парк Культуры',
  'Технопарк',
];

const URBAN_STOP_TITLES_EW = [
  'Вокзальный сквер',
  'Киноцентр «Мираж»',
  'Набережная Харбор',
  'Старый Квартал',
  'Спортивная арена',
  'Микрорайон №5',
  'Садовая улица',
  'Проспект Мира',
];

export function computePoseOnRoad(
  axis: 'ns' | 'ew',
  gridLine: number,
  alongCoord: number,
  travelSign: -1 | 1,
  laneRightOffset = 9.8
): { worldX: number; worldZ: number; headingYaw: number } {
  // Player headingYaw=0 points toward -Z; fwd=(-sin(yaw), -cos(yaw))
  if (axis === 'ns') {
    const ev = evalNsRoadAtZ(gridLine, alongCoord);
    const len = Math.hypot(ev.dxdz, 1) || 1;
    const fwdX = (ev.dxdz * travelSign) / len;
    const fwdZ = (1 * travelSign) / len;
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const worldX = ev.centerX + rightX * laneRightOffset;
    const worldZ = alongCoord + rightZ * laneRightOffset;
    const headingYaw = Math.atan2(-fwdX, -fwdZ);
    return { worldX, worldZ, headingYaw };
  }

  const ev = evalEwRoadAtX(gridLine, alongCoord);
  const len = Math.hypot(1, ev.dzdx) || 1;
  const fwdX = (1 * travelSign) / len;
  const fwdZ = (ev.dzdx * travelSign) / len;
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const worldX = alongCoord + rightX * laneRightOffset;
  const worldZ = ev.centerZ + rightZ * laneRightOffset;
  const headingYaw = Math.atan2(-fwdX, -fwdZ);
  return { worldX, worldZ, headingYaw };
}

function computeStopPoseOnRoad(
  axis: 'ns' | 'ew',
  gridLine: number,
  alongCoord: number,
  travelSign: -1 | 1
): { worldX: number; worldZ: number; headingYaw: number } {
  return computePoseOnRoad(axis, gridLine, alongCoord, travelSign, 9.8);
}

function isBridgeDeckAlong(axis: 'ns' | 'ew', alongCoord: number): boolean {
  if (axis !== 'ns') return false;
  const bridgeStart = CANAL_BLOCK_Z * CITY_BLOCK_PITCH + 16;
  const bridgeEnd = (CANAL_BLOCK_Z + 1) * CITY_BLOCK_PITCH - 16;
  return alongCoord >= bridgeStart && alongCoord <= bridgeEnd;
}

function isNearIntersectionAlong(alongCoord: number, margin = 42): boolean {
  const nearest = Math.round(alongCoord / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH;
  return Math.abs(alongCoord - nearest) < margin;
}

function getLegCornerIntersection(leg: NonNullable<TransitRouteDef['legs']>[number]): RouteCornerWaypoint {
  const snapStart = Math.round(leg.startAlong / CITY_BLOCK_PITCH);
  const ix = leg.axis === 'ns' ? leg.gridLine : snapStart;
  const iz = leg.axis === 'ns' ? snapStart : leg.gridLine;
  const streetName = leg.axis === 'ns' ? getNsStreetName(ix) : getEwStreetName(iz);
  return {
    worldX: ix * CITY_BLOCK_PITCH,
    worldZ: iz * CITY_BLOCK_PITCH,
    streetName,
  };
}

/**
 * Generates winding multi-turn Terminal-to-Terminal stops (with corner waypoints)
 * or falls back to straight corridor stops for legacy routes without `legs`.
 */
export function generateRouteStops(
  route: TransitRouteDef,
  startWorldX: number,
  startWorldZ: number
): TransitStopNode[] {
  const routeSeed = Math.abs(route.number.charCodeAt(route.number.length - 1) || 7);

  if (route.legs && route.legs.length > 0) {
    const stops: TransitStopNode[] = [];
    const totalLegs = route.legs.length;
    const totalStopCount = route.legs.reduce((acc, leg) => acc + leg.stops.length, 0);

    let globalIdx = 0;
    let accumTimeSec = 0;
    let prevX = computePoseOnRoad(
      route.legs[0].axis,
      route.legs[0].gridLine,
      route.legs[0].startAlong,
      route.legs[0].travelSign,
      5.6
    ).worldX;
    let prevZ = computePoseOnRoad(
      route.legs[0].axis,
      route.legs[0].gridLine,
      route.legs[0].startAlong,
      route.legs[0].travelSign,
      5.6
    ).worldZ;
    let pendingWaypoints: RouteCornerWaypoint[] = [];

    for (let lIdx = 0; lIdx < totalLegs; lIdx++) {
      const leg = route.legs[lIdx];
      if (lIdx > 0) {
        const corner = getLegCornerIntersection(leg);
        pendingWaypoints.push(corner);
        accumTimeSec += Math.hypot(corner.worldX - prevX, corner.worldZ - prevZ) / 13.4 + 4.0;
        prevX = corner.worldX;
        prevZ = corner.worldZ;
      }

      for (let sIdx = 0; sIdx < leg.stops.length; sIdx++) {
        const sDef = leg.stops[sIdx];
        const pose = computeStopPoseOnRoad(leg.axis, leg.gridLine, sDef.alongCoord, leg.travelSign);
        const segDist = Math.hypot(pose.worldX - prevX, pose.worldZ - prevZ);
        accumTimeSec += segDist / 13.0 + (globalIdx === 0 ? 4.0 : 8.5);
        prevX = pose.worldX;
        prevZ = pose.worldZ;

        const isFinal = globalIdx === totalStopCount - 1;
        const waitingPassengers = isFinal
          ? 0
          : 2 + ((routeSeed + globalIdx * 3) % 4);
        const alightingPassengers = isFinal
          ? 99
          : globalIdx === 0
            ? 0
            : 1 + ((routeSeed + globalIdx) % 3);

        stops.push({
          stopIndex: globalIdx,
          stopId: `${route.id}_stop_${globalIdx}`,
          name: sDef.name,
          districtLabel: getDistrictName(pose.worldX, pose.worldZ),
          landmarkTag: sDef.landmarkTag,
          worldX: Number(pose.worldX.toFixed(1)),
          worldZ: Number(pose.worldZ.toFixed(1)),
          headingYaw: pose.headingYaw,
          routeWaypoints: pendingWaypoints.length > 0 ? [...pendingWaypoints] : undefined,
          scheduledElapsedSec: Math.max(14, Math.round(accumTimeSec)),
          waitingPassengers,
          alightingPassengers,
          status: globalIdx === 0 ? 'current' : 'upcoming',
          servicedAtSec: null,
          dwellProgress01: 0,
        });

        pendingWaypoints = [];
        globalIdx += 1;
      }
    }
    return stops;
  }

  // Legacy straight-corridor fallback (e.g. non-marshrutka routes)
  const stopCount = route.spanBlocks === 6 ? 6 : 5;
  const axis = route.axis;
  const gridLine =
    axis === 'ns'
      ? Math.round(startWorldX / CITY_BLOCK_PITCH)
      : Math.round(startWorldZ / CITY_BLOCK_PITCH);

  const playerAlong = axis === 'ns' ? startWorldZ : startWorldX;
  const travelSign: -1 | 1 = axis === 'ns' ? -1 : 1;
  const baseBlock = Math.floor(playerAlong / CITY_BLOCK_PITCH);

  const stops: TransitStopNode[] = [];
  const titlePool = axis === 'ns' ? URBAN_STOP_TITLES_NS : URBAN_STOP_TITLES_EW;

  for (let i = 0; i < stopCount; i++) {
    const blockStep = baseBlock + travelSign * (i + 1);
    const midOffset = (i % 2 === 0 ? 1 : -1) * 32;
    const alongCoord = (blockStep + 0.5) * CITY_BLOCK_PITCH + midOffset;

    const pose = computeStopPoseOnRoad(axis, gridLine, alongCoord, travelSign);
    const districtLabel = getDistrictName(pose.worldX, pose.worldZ);
    const isFinal = i === stopCount - 1;
    const stopName = isFinal
      ? `Конечная «${route.terminalB}»`
      : i === 0
        ? `Ост. «${route.terminalA}»`
        : `Ост. «${titlePool[(routeSeed + i * 2) % titlePool.length]}»`;

    const scheduledElapsedSec = Math.round(18 + i * 21);
    const waitingPassengers = isFinal ? 0 : 2 + ((routeSeed + i * 3) % 4);
    const alightingPassengers = isFinal ? 99 : i === 0 ? 0 : 1 + ((routeSeed + i) % 3);

    stops.push({
      stopIndex: i,
      stopId: `${route.id}_stop_${i}`,
      name: stopName,
      districtLabel,
      worldX: Number(pose.worldX.toFixed(1)),
      worldZ: Number(pose.worldZ.toFixed(1)),
      headingYaw: pose.headingYaw,
      scheduledElapsedSec,
      waitingPassengers,
      alightingPassengers,
      status: i === 0 ? 'current' : 'upcoming',
      servicedAtSec: null,
      dwellProgress01: 0,
    });
  }

  return stops;
}

export function generateRoutePathPoints(
  route: TransitRouteDef,
  stops: TransitStopNode[]
): Array<{ worldX: number; worldZ: number }> {
  const pts: Array<{ worldX: number; worldZ: number }> = [];
  if (route.legs && route.legs.length > 0) {
    const leg0 = route.legs[0];
    const startPose = computePoseOnRoad(
      leg0.axis,
      leg0.gridLine,
      leg0.startAlong,
      leg0.travelSign,
      5.6
    );
    pts.push({
      worldX: Number(startPose.worldX.toFixed(1)),
      worldZ: Number(startPose.worldZ.toFixed(1)),
    });
    for (let i = 0; i < stops.length; i++) {
      const st = stops[i];
      if (st.routeWaypoints) {
        for (let w = 0; w < st.routeWaypoints.length; w++) {
          pts.push({
            worldX: st.routeWaypoints[w].worldX,
            worldZ: st.routeWaypoints[w].worldZ,
          });
        }
      }
      pts.push({ worldX: st.worldX, worldZ: st.worldZ });
    }
  } else {
    for (let i = 0; i < stops.length; i++) {
      pts.push({ worldX: stops[i].worldX, worldZ: stops[i].worldZ });
    }
  }
  return pts;
}

/**
 * Generates all 4 requested dynamic route obstacle categories along a winding route:
 * - Speed bumps (лежачие полицейские) near School, Kindergarten, Hospital, University
 * - Roadworks + cones + lane closure
 * - Parked delivery trucks blocking the outer marshrutka lane
 * - Sudden traffic jam / minor accident scene
 * - Stop-approach chicanes narrowing road right before selected stops
 */
export function generateRouteObstacles(
  route: TransitRouteDef,
  stops: TransitStopNode[]
): TransitObstacleSpec[] {
  if (!route.legs || route.legs.length === 0) return [];

  const obstacles: TransitObstacleSpec[] = [];
  const usedLegAlong: Array<{ axis: 'ns' | 'ew'; gridLine: number; along: number }> = [];

  const isFreeSpot = (axis: 'ns' | 'ew', gridLine: number, alongCoord: number, minGap = 52): boolean => {
    if (isBridgeDeckAlong(axis, alongCoord)) return false;
    if (isNearIntersectionAlong(alongCoord, 40)) return false;
    for (let i = 0; i < usedLegAlong.length; i++) {
      const u = usedLegAlong[i];
      if (u.axis === axis && u.gridLine === gridLine && Math.abs(u.along - alongCoord) < minGap) {
        return false;
      }
    }
    for (let s = 0; s < stops.length; s++) {
      const p = computePoseOnRoad(axis, gridLine, alongCoord, 1, 9.8);
      if (Math.hypot(p.worldX - stops[s].worldX, p.worldZ - stops[s].worldZ) < 28) {
        return false;
      }
    }
    return true;
  };

  const pushObstacle = (
    id: string,
    kind: TransitObstacleSpec['kind'],
    axis: 'ns' | 'ew',
    gridLine: number,
    alongCoord: number,
    travelSign: -1 | 1,
    laneOffset: number,
    label: string
  ) => {
    const pose = computePoseOnRoad(axis, gridLine, alongCoord, travelSign, laneOffset);
    usedLegAlong.push({ axis, gridLine, along: alongCoord });
    obstacles.push({
      id,
      kind,
      worldX: Number(pose.worldX.toFixed(1)),
      worldZ: Number(pose.worldZ.toFixed(1)),
      headingYaw: pose.headingYaw,
      axis,
      gridLine,
      travelSign,
      laneOffset,
      label,
      triggered: false,
    });
  };

  // 1. Speed Bumps (Лежачие полицейские) near School, Kindergarten, Hospital & University
  let speedBumpCount = 0;
  for (let lIdx = 0; lIdx < route.legs.length && speedBumpCount < 4; lIdx++) {
    const leg = route.legs[lIdx];
    for (let sIdx = 0; sIdx < leg.stops.length && speedBumpCount < 4; sIdx++) {
      const st = leg.stops[sIdx];
      const tag = `${st.name} ${st.landmarkTag || ''}`.toLowerCase();
      const socialZone =
        tag.includes('школ') ||
        tag.includes('детсад') ||
        tag.includes('детский') ||
        tag.includes('больниц') ||
        tag.includes('университет');
      if (!socialZone) continue;

      const candidateAlong = st.alongCoord - leg.travelSign * 38;
      const withinLeg =
        leg.travelSign > 0
          ? candidateAlong > leg.startAlong + 28 && candidateAlong < leg.endAlong - 28
          : candidateAlong < leg.startAlong - 28 && candidateAlong > leg.endAlong + 28;
      if (withinLeg && !isBridgeDeckAlong(leg.axis, candidateAlong) && !isNearIntersectionAlong(candidateAlong, 28)) {
        const pose = computePoseOnRoad(leg.axis, leg.gridLine, candidateAlong, leg.travelSign, 6.2);
        usedLegAlong.push({ axis: leg.axis, gridLine: leg.gridLine, along: candidateAlong });
        obstacles.push({
          id: `${route.id}_bump_${speedBumpCount}`,
          kind: 'speed_bump',
          worldX: Number(pose.worldX.toFixed(1)),
          worldZ: Number(pose.worldZ.toFixed(1)),
          headingYaw: pose.headingYaw,
          axis: leg.axis,
          gridLine: leg.gridLine,
          travelSign: leg.travelSign,
          laneOffset: 6.2,
          label: `Лежачий полицейский (${st.landmarkTag || st.name})`,
        });
        speedBumpCount += 1;
      }
    }
  }

  // 2. Stop-Approach Chicanes (Сужение дороги перед остановкой) on 1-2 mid-route stops
  let chicaneCount = 0;
  for (let lIdx = 1; lIdx < route.legs.length - 1 && chicaneCount < 2; lIdx += 2) {
    const leg = route.legs[lIdx];
    if (leg.stops.length === 0) continue;
    const st = leg.stops[0];
    const candAlong = st.alongCoord - leg.travelSign * 56;
    const inLeg =
      leg.travelSign > 0
        ? candAlong > leg.startAlong + 42 && candAlong < leg.endAlong - 42
        : candAlong < leg.startAlong - 42 && candAlong > leg.endAlong + 42;
    if (inLeg && isFreeSpot(leg.axis, leg.gridLine, candAlong, 38)) {
      pushObstacle(
        `${route.id}_chicane_${chicaneCount}`,
        'stop_approach_chicane',
        leg.axis,
        leg.gridLine,
        candAlong,
        leg.travelSign,
        9.4,
        'Сужение дороги перед остановкой'
      );
      chicaneCount += 1;
    }
  }

  // 3. Roadwork Closure, Parked Trucks & Traffic Jam / Accident distributed cleanly across mid-block legs
  const candidateLegSpots: Array<{
    axis: 'ns' | 'ew';
    gridLine: number;
    along: number;
    travelSign: -1 | 1;
  }> = [];

  for (let lIdx = 0; lIdx < route.legs.length; lIdx++) {
    const leg = route.legs[lIdx];
    const span = Math.abs(leg.endAlong - leg.startAlong);
    if (span < 180) continue;
    const fractions = span >= 420 ? [0.28, 0.54, 0.76] : [0.38, 0.66];
    for (let f = 0; f < fractions.length; f++) {
      const along = leg.startAlong + (leg.endAlong - leg.startAlong) * fractions[f];
      if (isFreeSpot(leg.axis, leg.gridLine, along, 58)) {
        candidateLegSpots.push({
          axis: leg.axis,
          gridLine: leg.gridLine,
          along,
          travelSign: leg.travelSign,
        });
      }
    }
  }

  const eventSpecs: Array<{
    kind: TransitObstacleSpec['kind'];
    laneOffset: number;
    label: string;
  }> = [
    { kind: 'parked_truck', laneOffset: 9.5, label: 'Припаркованный грузовик на полосе' },
    { kind: 'roadwork_closure', laneOffset: 9.2, label: 'Дорожные работы и перекрытие полосы' },
    { kind: 'traffic_jam_accident', laneOffset: 6.4, label: 'Внезапный затор / ДТП на проспекте' },
    { kind: 'parked_truck', laneOffset: 9.5, label: 'Разгрузка фургона у обочины' },
    { kind: 'roadwork_closure', laneOffset: 9.1, label: 'Ремонт люка и конусы' },
  ];

  let placedEvents = 0;
  for (let i = 0; i < candidateLegSpots.length && placedEvents < eventSpecs.length; i++) {
    const spot = candidateLegSpots[i];
    if (!isFreeSpot(spot.axis, spot.gridLine, spot.along, 64)) continue;
    const ev = eventSpecs[placedEvents];
    pushObstacle(
      `${route.id}_obs_${placedEvents}`,
      ev.kind,
      spot.axis,
      spot.gridLine,
      spot.along,
      spot.travelSign,
      ev.laneOffset,
      ev.label
    );
    placedEvents += 1;
  }

  return obstacles;
}

export function getSpawnPoseForTransitShift(
  route: TransitRouteDef,
  playerWorldX: number,
  playerWorldZ: number
): { worldX: number; worldZ: number; headingYaw: number } {
  if (route.legs && route.legs.length > 0) {
    const leg0 = route.legs[0];
    return computePoseOnRoad(leg0.axis, leg0.gridLine, leg0.startAlong, leg0.travelSign, 5.6);
  }
  const gridLine =
    route.axis === 'ns'
      ? Math.round(playerWorldX / CITY_BLOCK_PITCH)
      : Math.round(playerWorldZ / CITY_BLOCK_PITCH);
  const alongCoord = route.axis === 'ns' ? playerWorldZ : playerWorldX;
  const travelSign: -1 | 1 = route.axis === 'ns' ? -1 : 1;
  return computeStopPoseOnRoad(route.axis, gridLine, alongCoord, travelSign);
}

export function createActiveTransitShift(
  routeId: string,
  parkedBikeX: number,
  parkedBikeZ: number,
  parkedBikeYaw: number,
  spawnX: number,
  spawnZ: number,
  professionId: PublicTransitProfessionId = 'marshrutka_driver'
): ActiveTransitShiftState {
  const cfg = PUBLIC_TRANSIT_CONFIGS[professionId] ?? PUBLIC_TRANSIT_CONFIGS.marshrutka_driver;
  const targetCategory =
    professionId === 'tram_driver'
      ? 'tram'
      : professionId === 'trolleybus_driver'
        ? 'trolleybus'
        : 'marshrutka';
  const route =
    getTransitRouteById(routeId) ??
    TRANSIT_ROUTES.find((r) => r.category === targetCategory) ??
    TRANSIT_ROUTES.find((r) => r.category === 'marshrutka')!;
  const stops = generateRouteStops(route, spawnX, spawnZ);
  const routePathPoints = generateRoutePathPoints(route, stops);
  const obstacles = generateRouteObstacles(route, stops);
  const now = Date.now();
  const baseRouteCredits = route.legs
    ? stops.length >= 8
      ? Math.round(cfg.baseRouteCredits * 1.9)
      : Math.round(cfg.baseRouteCredits * 1.7)
    : route.spanBlocks === 6
      ? Math.round(cfg.baseRouteCredits * 1.35)
      : cfg.baseRouteCredits;

  return {
    shiftId: `shift_${route.id}_${now}`,
    professionId: cfg.professionId,
    routeId: route.id,
    routeNumber: route.number,
    routeTitle: `${route.terminalA} — ${route.terminalB}`,
    landmarksSummary: route.landmarksSummary,
    approxDistanceKm: route.approxDistanceKm,
    accentHex: route.accentHex,
    vehicleId: cfg.vehicleId,
    parkedBikeX,
    parkedBikeZ,
    parkedBikeYaw,
    stops,
    currentStopIndex: 0,
    routePathPoints,
    obstacles,
    activeObstacleWarning: null,
    elapsedSec: 0,
    scheduleDeltaSec: 0,
    latenessState: 'on_time',
    passengersOnboard: 2,
    maxCapacity: cfg.maxCapacity,
    passengersBoardedTotal: 2,
    passengersAlightedTotal: 0,
    missedStopsCount: 0,
    missedStopPenaltyTotal: 0,
    smoothnessPct: 100,
    collisionCount: 0,
    fareEarnedCredits: 8,
    baseRouteCredits,
    isBoardingNow: false,
    doorOpen: false,
    boardingRemaining: 0,
    boardingTotal: 0,
    alightingRemaining: 0,
    alightingTotal: 0,
    shiftFuelCostUsd: 0,
    shiftFuelBurnedLiters: 0,
    passedNearCurrentStop: false,
    startedAt: now,
    updatedAt: now,
  };
}

export function computeLatenessState(deltaSec: number): TransitLatenessState {
  if (deltaSec < -6) return 'ahead';
  if (deltaSec <= 8) return 'on_time';
  if (deltaSec <= 20) return 'slight_delay';
  return 'late';
}

export interface TransitTickOutcome {
  nextShift: ActiveTransitShiftState;
  stopServiced: TransitStopNode | null;
  alightedCount: number;
  boardedCount: number;
  fareGained: number;
  missedStop: TransitStopNode | null;
  penaltyCredits: number;
  completed: boolean;
}

export interface StopExchangeProgressInput {
  active: boolean;
  remainingToBoard: number;
  totalToBoard: number;
  remainingToAlight: number;
  totalToAlight: number;
  allDone: boolean;
}

export function updateActiveTransitShift(
  shift: ActiveTransitShiftState,
  playerX: number,
  playerZ: number,
  speedKmh: number,
  dt: number,
  hadCrashThisFrame: boolean,
  fastBoardingSkillLevel = 0,
  stopExchangeStatus?: StopExchangeProgressInput,
  harshBrakePenalty = 0
): TransitTickOutcome {
  const cfg = PUBLIC_TRANSIT_CONFIGS[shift.professionId];
  const curIdx = shift.currentStopIndex;
  if (curIdx < 0 || curIdx >= shift.stops.length) {
    return {
      nextShift: shift,
      stopServiced: null,
      alightedCount: 0,
      boardedCount: 0,
      fareGained: 0,
      missedStop: null,
      penaltyCredits: 0,
      completed: true,
    };
  }

  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0;
  const nextElapsed = shift.elapsedSec + safeDt;
  const curStop = shift.stops[curIdx];
  const dx = playerX - curStop.worldX;
  const dz = playerZ - curStop.worldZ;
  const distToStop = Math.hypot(dx, dz);

  // Forward projection relative to stop direction:
  // fwd = (-sin(headingYaw), -cos(headingYaw))
  const fwdX = -Math.sin(curStop.headingYaw);
  const fwdZ = -Math.cos(curStop.headingYaw);
  const alongPastStop = dx * fwdX + dz * fwdZ;

  let nextSmoothness = shift.smoothnessPct;
  let nextCollisionCount = shift.collisionCount;
  if (hadCrashThisFrame) {
    nextSmoothness = Math.max(20, nextSmoothness - 9);
    nextCollisionCount += 1;
  } else if (harshBrakePenalty > 0) {
    nextSmoothness = Math.max(20, nextSmoothness - harshBrakePenalty);
  } else if (Math.abs(speedKmh) > 5 && nextSmoothness < 100) {
    nextSmoothness = Math.min(100, nextSmoothness + safeDt * 0.25);
  }

  const scheduleDeltaSec = Math.round(nextElapsed - curStop.scheduledElapsedSec);
  const latenessState = computeLatenessState(scheduleDeltaSec);

  let passedNear = shift.passedNearCurrentStop || distToStop <= 64;
  let nextStops = shift.stops;
  let nextIdx = curIdx;
  let nextOnboard = shift.passengersOnboard;
  let nextBoardedTotal = shift.passengersBoardedTotal;
  let nextAlightedTotal = shift.passengersAlightedTotal;
  let nextFare = shift.fareEarnedCredits;
  let nextMissed = shift.missedStopsCount;
  let nextPenalty = shift.missedStopPenaltyTotal;
  let isBoardingNow = false;
  let doorOpen = false;
  let boardingRemaining = 0;
  let boardingTotal = 0;
  let alightingRemaining = 0;
  let alightingTotal = 0;

  let stopServiced: TransitStopNode | null = null;
  let alightedCount = 0;
  let boardedCount = 0;
  let fareGained = 0;
  let missedStop: TransitStopNode | null = null;
  let penaltyCredits = 0;
  let completed = false;

  // 1. Check stop boarding/alighting when inside stop bay and slowed down
  if (distToStop <= cfg.stopRadiusMeters && Math.abs(speedKmh) <= cfg.stopMaxSpeedKmh) {
    isBoardingNow = true;
    doorOpen = true;
    const dwellDuration = Math.max(1.25, cfg.dwellSeconds - fastBoardingSkillLevel * 0.24);
    const hasLiveExchange = Boolean(stopExchangeStatus && stopExchangeStatus.active);
    let nextDwell = Math.min(1, curStop.dwellProgress01 + safeDt / dwellDuration);
    let readyToCompleteStop = nextDwell >= 1;

    if (hasLiveExchange && stopExchangeStatus) {
      boardingRemaining = stopExchangeStatus.remainingToBoard;
      boardingTotal = stopExchangeStatus.totalToBoard;
      alightingRemaining = stopExchangeStatus.remainingToAlight;
      alightingTotal = stopExchangeStatus.totalToAlight;
      const totalActors = boardingTotal + alightingTotal;
      const doneActors =
        (boardingTotal - boardingRemaining) + (alightingTotal - alightingRemaining);
      nextDwell = totalActors > 0 ? Math.min(1, doneActors / totalActors) : nextDwell;
      readyToCompleteStop = stopExchangeStatus.allDone;
    }

    nextStops = shift.stops.map((st, i) =>
      i === curIdx ? { ...st, dwellProgress01: nextDwell } : st
    );

    if (readyToCompleteStop) {
      isBoardingNow = false;
      doorOpen = false;
      const isFinalStop = curIdx === shift.stops.length - 1;
      alightedCount = isFinalStop
        ? nextOnboard
        : Math.min(nextOnboard, curStop.alightingPassengers);
      const afterAlight = Math.max(0, nextOnboard - alightedCount);
      const freeSeats = Math.max(0, shift.maxCapacity - afterAlight);
      boardedCount = isFinalStop ? 0 : Math.min(freeSeats, curStop.waitingPassengers);
      nextOnboard = afterAlight + boardedCount;
      nextAlightedTotal += alightedCount;
      nextBoardedTotal += boardedCount;
      fareGained = boardedCount * cfg.farePerPassenger;
      nextFare += fareGained;

      const updatedCur: TransitStopNode = {
        ...curStop,
        status: 'completed',
        servicedAtSec: Math.round(nextElapsed),
        dwellProgress01: 1,
      };
      stopServiced = updatedCur;
      nextIdx = curIdx + 1;
      passedNear = false;

      nextStops = nextStops.map((st, i) => {
        if (i === curIdx) return updatedCur;
        if (i === nextIdx) return { ...st, status: 'current' };
        return st;
      });

      if (nextIdx >= nextStops.length) {
        completed = true;
      }
    }
  } else if (passedNear && alongPastStop > 46 && distToStop > 42) {
    // 2. Player drove right past the current stop without stopping!
    const missedNode: TransitStopNode = {
      ...curStop,
      status: 'missed',
      servicedAtSec: Math.round(nextElapsed),
      dwellProgress01: 0,
    };
    missedStop = missedNode;
    penaltyCredits = cfg.missedStopPenaltyCredits;
    nextMissed += 1;
    nextPenalty += penaltyCredits;
    nextIdx = curIdx + 1;
    passedNear = false;

    nextStops = shift.stops.map((st, i) => {
      if (i === curIdx) return missedNode;
      if (i === nextIdx) return { ...st, status: 'current' };
      return st;
    });

    if (nextIdx >= nextStops.length) {
      completed = true;
    }
  }

  return {
    nextShift: {
      ...shift,
      stops: nextStops,
      currentStopIndex: nextIdx,
      elapsedSec: nextElapsed,
      scheduleDeltaSec,
      latenessState,
      passengersOnboard: nextOnboard,
      passengersBoardedTotal: nextBoardedTotal,
      passengersAlightedTotal: nextAlightedTotal,
      missedStopsCount: nextMissed,
      missedStopPenaltyTotal: nextPenalty,
      smoothnessPct: nextSmoothness,
      collisionCount: nextCollisionCount,
      fareEarnedCredits: nextFare,
      isBoardingNow,
      doorOpen,
      boardingRemaining,
      boardingTotal,
      alightingRemaining,
      alightingTotal,
      passedNearCurrentStop: passedNear,
      updatedAt: Date.now(),
    },
    stopServiced,
    alightedCount,
    boardedCount,
    fareGained,
    missedStop,
    penaltyCredits,
    completed,
  };
}

export function computeTransitShiftResult(
  shift: ActiveTransitShiftState,
  careerSave: SaveData,
  smoothSkillLevel = 0,
  failedReason?: string
): {
  summary: TransitShiftResultSummary;
  nextCareerSave: SaveData;
} {
  const claimedSet = new Set(careerSave.claimedMissionIds ?? []);
  const alreadyClaimed = claimedSet.has(shift.shiftId);

  const stopsServiced = shift.stops.filter((s) => s.status === 'completed').length;
  const totalStops = shift.stops.length;
  const smoothRounded = Math.round(shift.smoothnessPct);

  const failed =
    Boolean(failedReason) || (stopsServiced === 0 && shift.missedStopsCount >= totalStops);

  if (failed) {
    const prevProf = careerSave.progressByProfession[shift.professionId];
    const prevRep = careerSave.reputation.byProfession[shift.professionId] ?? 0;
    const repDelta = alreadyClaimed ? 0 : -10;
    const now = Date.now();
    if (!alreadyClaimed) {
      claimedSet.add(shift.shiftId);
    }
    const summary: TransitShiftResultSummary = {
      success: false,
      failReason: failedReason || 'Рейс сорван: пропущены ключевые остановки.',
      professionId: shift.professionId,
      routeId: shift.routeId,
      routeNumber: shift.routeNumber,
      routeTitle: shift.routeTitle,
      stopsServiced,
      totalStops,
      missedStopsCount: shift.missedStopsCount,
      passengersCarried: shift.passengersBoardedTotal,
      elapsedSec: Math.round(shift.elapsedSec),
      scheduleDeltaSec: shift.scheduleDeltaSec,
      smoothnessPct: smoothRounded,
      baseCredits: 0,
      fareCredits: 0,
      smoothBonusCredits: 0,
      missedPenaltyCredits: shift.missedStopPenaltyTotal,
      totalCredits: 0,
      xpEarned: 0,
      reputationDelta: repDelta,
      newDriverLevel: prevProf.level,
    };

    return {
      summary,
      nextCareerSave: {
        ...careerSave,
        activeTransitShift: null,
        activeMission: null,
        progressByProfession: {
          ...careerSave.progressByProfession,
          [shift.professionId]: {
            ...prevProf,
            failedJobs: prevProf.failedJobs + (alreadyClaimed ? 0 : 1),
            lastWorkedAt: now,
          },
        },
        reputation: {
          cityReputation: Math.max(0, careerSave.reputation.cityReputation + repDelta),
          byProfession: {
            ...careerSave.reputation.byProfession,
            [shift.professionId]: Math.max(-20, prevRep + repDelta),
          },
        },
        history: alreadyClaimed
          ? careerSave.history
          : [
              {
                missionId: shift.shiftId,
                professionId: shift.professionId,
                title: `Маршрут ${shift.routeNumber}: ${shift.routeTitle}`,
                status: 'failed' as const,
                moneyCredits: 0,
                professionXp: 0,
                reputationDelta: repDelta,
                completedAt: now,
              },
              ...careerSave.history,
            ].slice(0, 40),
        claimedMissionIds: Array.from(claimedSet).slice(-120),
        updatedAt: now,
      },
    };
  }

  const serviceRatio = stopsServiced / Math.max(1, totalStops);
  const baseCredits = Math.round(shift.baseRouteCredits * serviceRatio);
  const fareCredits = shift.fareEarnedCredits;
  const smoothBonusBase =
    smoothRounded >= 90
      ? 30
      : smoothRounded >= 75
        ? 18
        : smoothRounded >= 60
          ? 9
          : 0;
  const smoothBonusCredits = Math.round(
    smoothBonusBase * (1 + smoothSkillLevel * 0.12)
  );
  const onTimeBonus = shift.scheduleDeltaSec <= 8 ? 18 : 0;
  const missedPenaltyCredits = shift.missedStopPenaltyTotal;

  const rawTotalCredits = Math.max(
    25,
    baseCredits + fareCredits + smoothBonusCredits + onTimeBonus - missedPenaltyCredits
  );
  const totalCredits = alreadyClaimed ? 0 : rawTotalCredits;
  const fuelCostUsd = Math.round((shift.shiftFuelCostUsd ?? 0) * 100) / 100;
  const netProfitUsd = Math.round((totalCredits - fuelCostUsd) * 100) / 100;

  const rawXpEarned = Math.round(
    75 + stopsServiced * 14 + (smoothRounded >= 85 ? 25 : 0) + (onTimeBonus > 0 ? 15 : 0)
  );
  const xpEarned = alreadyClaimed ? 0 : rawXpEarned;
  const rawReputationDelta = Math.max(
    -8,
    Math.round(
      stopsServiced * 4 +
        (shift.latenessState === 'on_time' || shift.latenessState === 'ahead' ? 6 : 0) +
        (smoothRounded >= 88 ? 4 : 0) -
        shift.missedStopsCount * 6
    )
  );
  const reputationDelta = alreadyClaimed ? 0 : rawReputationDelta;

  if (!alreadyClaimed) {
    claimedSet.add(shift.shiftId);
  }

  const prevProf = careerSave.progressByProfession[shift.professionId];
  const nextXp = prevProf.xp + xpEarned;
  const newDriverLevel = Math.max(prevProf.level, computeProfessionLevelFromXp(nextXp));
  const prevRep = careerSave.reputation.byProfession[shift.professionId] ?? 0;
  const now = Date.now();

  const summary: TransitShiftResultSummary = {
    success: true,
    professionId: shift.professionId,
    routeId: shift.routeId,
    routeNumber: shift.routeNumber,
    routeTitle: shift.routeTitle,
    stopsServiced,
    totalStops,
    missedStopsCount: shift.missedStopsCount,
    passengersCarried: shift.passengersBoardedTotal,
    elapsedSec: Math.round(shift.elapsedSec),
    scheduleDeltaSec: shift.scheduleDeltaSec,
    smoothnessPct: smoothRounded,
    baseCredits,
    fareCredits,
    smoothBonusCredits: smoothBonusCredits + onTimeBonus,
    missedPenaltyCredits,
    totalCredits,
    fuelCostUsd,
    netProfitUsd,
    xpEarned,
    reputationDelta,
    newDriverLevel,
  };

  return {
    summary,
    nextCareerSave: {
      ...careerSave,
      activeProfessionId: shift.professionId,
      activeTransitShift: null,
      activeMission: null,
      progressByProfession: {
        ...careerSave.progressByProfession,
        [shift.professionId]: {
          ...prevProf,
          xp: nextXp,
          level: newDriverLevel,
          completedJobs: prevProf.completedJobs + (alreadyClaimed ? 0 : 1),
          totalMoneyEarned: prevProf.totalMoneyEarned + totalCredits,
          bestRatingPct: Math.max(prevProf.bestRatingPct, smoothRounded),
          lastWorkedAt: now,
        },
      },
      reputation: {
        cityReputation: Math.max(0, careerSave.reputation.cityReputation + reputationDelta),
        byProfession: {
          ...careerSave.reputation.byProfession,
          [shift.professionId]: Math.max(-20, prevRep + reputationDelta),
        },
      },
      history: alreadyClaimed
        ? careerSave.history
        : [
            {
              missionId: shift.shiftId,
              professionId: shift.professionId,
              title: `Маршрут ${shift.routeNumber}: ${shift.routeTitle}`,
              status: 'completed' as const,
              moneyCredits: totalCredits,
              professionXp: xpEarned,
              reputationDelta,
              completedAt: now,
            },
            ...careerSave.history,
          ].slice(0, 40),
      claimedMissionIds: Array.from(claimedSet).slice(-120),
      updatedAt: now,
    },
  };
}

export function createMissionFromTransitShift(shift: ActiveTransitShiftState): Mission {
  const firstStop = shift.stops[0];
  const lastStop = shift.stops[shift.stops.length - 1];
  const servicedCount = shift.stops.filter((s) => s.status === 'completed').length;
  const progressPct = Math.round((servicedCount / Math.max(1, shift.stops.length)) * 100);

  return {
    missionId: shift.shiftId,
    jobId: `job_marshrutka_${shift.routeId}`,
    professionId: shift.professionId,
    title: `Рейс ${shift.routeNumber}: ${shift.routeTitle}`,
    description: `Посадка пассажиров и движение по остановкам маршрута ${shift.routeNumber}.`,
    startLocation: {
      id: firstStop?.stopId || 'stop_0',
      label: firstStop?.name || 'Начальная остановка',
      districtLabel: firstStop?.districtLabel || 'Город',
      worldX: firstStop?.worldX || 0,
      worldZ: firstStop?.worldZ || 0,
    },
    destinationLocation: {
      id: lastStop?.stopId || 'stop_end',
      label: lastStop?.name || 'Конечная',
      districtLabel: lastStop?.districtLabel || 'Город',
      worldX: lastStop?.worldX || 0,
      worldZ: lastStop?.worldZ || 0,
    },
    customerNpc: {
      id: 'npc_transit_dispatcher',
      name: 'Диспетчер маршрута',
      role: 'Служба общественного транспорта',
      charKind: 'dispatcher',
      appearanceSeed: 707,
      locationLabel: 'Линия маршрутного такси',
      worldX: firstStop?.worldX || 0,
      worldZ: firstStop?.worldZ || 0,
    },
    timerMaxSec: lastStop?.scheduledElapsedSec || 120,
    timerRemainingSec: Math.max(0, (lastStop?.scheduledElapsedSec || 120) - shift.elapsedSec),
    conditions: {
      successCriteria: [
        'Останавливаться на каждой остановке (< 24 км/ч)',
        'Высадить и принять пассажиров до конечной',
      ],
      failCriteria: [
        'Штраф -$16 за каждую пропущенную остановку',
        'Потеря репутации при авариях',
      ],
    },
    reward: {
      moneyCredits: shift.baseRouteCredits + shift.fareEarnedCredits,
      professionXp: 110,
      reputationDelta: 18,
    },
    status: 'active',
    canCancel: true,
    repeatable: true,
    isRandomRoute: false,
    progressPct,
    startedAt: shift.startedAt,
    updatedAt: shift.updatedAt,
    completedAt: null,
    vehicleId: shift.vehicleId,
    transitRouteId: shift.routeId,
  };
}
