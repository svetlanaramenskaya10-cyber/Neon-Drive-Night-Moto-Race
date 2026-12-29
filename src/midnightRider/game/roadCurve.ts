// True 2D Open-World Urban Road Network, Districts, Curving Boulevards, 2-Axis Traffic Lights & Dynamic GPS Router

import { RoadAxis } from './types';

export const CITY_BLOCK_PITCH = 260; // 260m x 260m urban district grid with curving boulevards
export const INTERSECTION_SPACING = CITY_BLOCK_PITCH;
export const INTERSECTION_HALF_CLEARANCE = 18.5; // Open 4-way plaza clearance
export const MAX_RIDE_HALF_WIDTH = 15.2; // Road + gutter half-width reference
export const ROAD_HALF_ASPHALT = 14.0; // Asphalt edge before granite curb
export const SIDEWALK_START_OFFSET = 14.72; // Full sidewalk / forecourt deck start
export const SIDEWALK_ELEVATION = 0.12; // 12cm realistic granite curb & sidewalk height

/** Row `bz = 2` (`z in [520..780]`) is the illuminated City Harbor Canal crossed by elevated N-S bridges! */
export const CANAL_BLOCK_Z = 2;
export const BRIDGE_PEAK_HEIGHT = 4.25;
const BRIDGE_Z_START = CANAL_BLOCK_Z * CITY_BLOCK_PITCH + 26; // 546m
const BRIDGE_Z_END = (CANAL_BLOCK_Z + 1) * CITY_BLOCK_PITCH - 26; // 754m

export function isCanalBlock(_bx: number, bz: number): boolean {
  return bz === CANAL_BLOCK_Z;
}

/**
 * Evaluates smooth C1 cosine arch bridge height & longitudinal slope along N-S corridor segment `segIz === CANAL_BLOCK_Z`.
 */
export function evalNsBridgeProfileAtZ(worldZ: number): { elevationY: number; dzSlope: number } {
  if (worldZ <= BRIDGE_Z_START || worldZ >= BRIDGE_Z_END) {
    return { elevationY: 0, dzSlope: 0 };
  }
  const span = BRIDGE_Z_END - BRIDGE_Z_START; // 208m
  const t = (worldZ - BRIDGE_Z_START) / span; // 0..1
  const sinPi = Math.sin(Math.PI * t);
  const cosPi = Math.cos(Math.PI * t);
  const elevationY = BRIDGE_PEAK_HEIGHT * sinPi * sinPi;
  const dzSlope = (BRIDGE_PEAK_HEIGHT * 2 * Math.PI * sinPi * cosPi) / span;
  return { elevationY, dzSlope };
}

export interface ActiveSpeedBumpRef {
  worldX: number;
  worldZ: number;
  fwdX: number;
  fwdZ: number;
  halfWidth: number;
  halfLength: number;
  height: number;
}

let registeredSpeedBumps: ActiveSpeedBumpRef[] = [];

export function setActiveSpeedBumps(bumps: ActiveSpeedBumpRef[]): void {
  registeredSpeedBumps = bumps;
}

export function evalSpeedBumpElevationAt(worldX: number, worldZ: number): number {
  let maxBump = 0;
  for (let i = 0; i < registeredSpeedBumps.length; i++) {
    const b = registeredSpeedBumps[i];
    const dx = worldX - b.worldX;
    const dz = worldZ - b.worldZ;
    if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue;
    // Project onto bump forward (crossing axis) & lateral (road width)
    const rightX = -b.fwdZ;
    const rightZ = b.fwdX;
    const alongDist = Math.abs(dx * b.fwdX + dz * b.fwdZ);
    const latDist = Math.abs(dx * rightX + dz * rightZ);
    if (alongDist <= b.halfLength && latDist <= b.halfWidth) {
      const u = alongDist / b.halfLength; // 0 at crest, 1 at edge
      const bumpY = b.height * Math.cos(u * Math.PI * 0.5) ** 2;
      if (bumpY > maxBump) maxBump = bumpY;
    }
  }
  return maxBump;
}

/**
 * Evaluates total roadway elevation (3D Bridge + Speed Bumps) at any (worldX, worldZ).
 */
export function evalRoadElevationAt(worldX: number, worldZ: number): number {
  let y = 0;
  if (worldZ > BRIDGE_Z_START && worldZ < BRIDGE_Z_END) {
    const nearestIx = Math.round(worldX / CITY_BLOCK_PITCH);
    const ns = evalNsRoadAtZ(nearestIx, worldZ);
    if (Math.abs(worldX - ns.centerX) <= 19.0) {
      y += evalNsBridgeProfileAtZ(worldZ).elevationY;
    }
  }
  if (registeredSpeedBumps.length > 0) {
    y += evalSpeedBumpElevationAt(worldX, worldZ);
  }
  return y;
}

/**
 * Returns [0..1] lowered curb ramp factor along a 230m boulevard segment (`localAlong` in [-115, +115]):
 * - `1.0` = flush lowered driveway apron (at ±54m venue/supermarket forecourts & ±109..115m crosswalks)
 * - `0.0` = full 12cm raised granite curb stone
 */
export function getSegmentRampFactor(localAlong: number): number {
  const absAlong = Math.abs(localAlong);

  // 1. Crosswalk pedestrian/bike ramps right at intersection approaches (|localAlong| >= 107.5m)
  if (absAlong >= 109.5) return 1.0;
  if (absAlong > 106.0) {
    const t = (absAlong - 106.0) / 3.5;
    return t * t * (3 - 2 * t);
  }

  // 2. Wide 20m smooth vehicle driveways centered at localAlong = -54m and +54m (Supermarkets, Car Washes, Gas Stations!)
  const distDriveway = Math.abs(absAlong - 54.0);
  if (distDriveway <= 8.2) return 1.0;
  if (distDriveway < 11.4) {
    const t = 1 - (distDriveway - 8.2) / 3.2;
    return t * t * (3 - 2 * t);
  }

  return 0.0;
}

export type SignalLightState = 'green' | 'blink_green' | 'yellow' | 'red';
export type TurnDirection = -1 | 0 | 1; // -1 = Left, 0 = Straight, +1 = Right

export const NS_AVENUE_NAMES: string[] = [
  'Центральный проспект',
  'Харбор-авеню',
  'Шибуя-бульвар',
  'Проспект Арасака',
  'Скайлайн-драйв',
  'Неоновая набережная',
  'Пасифика-роуд',
  'Олимпийский проспект',
  'Империал-авеню',
  'Кристалл-бульвар',
];

export const EW_STREET_NAMES: string[] = [
  'Мидтаун-стрит',
  'Звёздный бульвар',
  'Портовая улица',
  'Северное кольцо',
  'Гранд-плаза стрит',
  'Сакура-авеню',
  'Техно-стрит',
  'Оушен-драйв',
  'Южный проезд',
  'Ночной бульвар',
];

function hash2D(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function hashUnit2D(a: number, b: number): number {
  return hash2D(a, b) / 4294967296;
}

export function getNsStreetName(ix: number): string {
  const n = NS_AVENUE_NAMES.length;
  return NS_AVENUE_NAMES[((ix % n) + n) % n];
}

export function getEwStreetName(iz: number): string {
  const n = EW_STREET_NAMES.length;
  return EW_STREET_NAMES[((iz % n) + n) % n];
}

export function getDistrictName(worldX: number, worldZ: number): string {
  const ix = Math.round(worldX / CITY_BLOCK_PITCH);
  const iz = Math.round(worldZ / CITY_BLOCK_PITCH);
  if (Math.abs(ix) <= 1 && Math.abs(iz) <= 1) return 'Деловой центр';
  if (ix <= -2 && iz <= 1) return 'Набережная Харбор';
  if (ix >= 2 && iz <= 0) return 'Шибуя-Плаза';
  if (iz <= -2) return 'Квартал Арасака';
  if (ix >= 2 && iz >= 1) return 'Техно-Порт Пасифика';
  return 'Скайлайн-Парк';
}

/**
 * Rare, realistic municipal tramway network:
 * - N-S avenues: every 4th avenue (`ix % 4 === 0`, 1040m apart, including Central Avenue `ix = 0`)
 * - E-W boulevards: every 5th boulevard (`iz % 5 === 2`, 1300m apart)
 */
export function hasTramLine(axis: RoadAxis, gridLine: number): boolean {
  if (axis === 'ns') {
    return ((gridLine % 4) + 4) % 4 === 0;
  }
  return ((gridLine % 5) + 5) % 5 === 2;
}

/**
 * Dedicated tramway stops placed at realistic ~260m urban block intervals along every tram line
 * (including the initial Central Avenue segment so riders immediately encounter active tram platforms).
 */
export function hasTramStopOnSegment(
  axis: RoadAxis,
  gridLine: number,
  _segIdx: number
): boolean {
  return hasTramLine(axis, gridLine);
}


interface SegmentCurveParams {
  archAmp: number; // Smooth single-arc boulevard bend (m)
  sWaveAmp: number; // Smooth mid-block S-curve (m)
}

function getSegmentCurveParams(seedA: number, seedB: number, axisSalt: number): SegmentCurveParams {
  // Keep initial launch block (ix=0, segIz=-1) a graceful gentle curve so city feels organic right away!
  if (axisSalt === 1 && seedA === 0 && seedB === -1) {
    return { archAmp: 10.5, sWaveAmp: 0 };
  }
  const mode = hashUnit2D(seedA * 17 + axisSalt, seedB * 31 + 5);
  const sign = hashUnit2D(seedA * 23 + 3, seedB * 19 + axisSalt) < 0.5 ? -1 : 1;
  const mag = hashUnit2D(seedA * 29 + 11, seedB * 41 + axisSalt);

  if (mode < 0.34) {
    // Crisp straight urban avenue segment (34%)
    return { archAmp: 0, sWaveAmp: 0 };
  }
  if (mode < 0.76) {
    // Sweeping urban boulevard arc (42%), capped at ±13m so sidewalks & buildings always stay clear
    return { archAmp: sign * (7.5 + mag * 5.5), sWaveAmp: 0 };
  }
  // Smooth S-bend boulevard (24%)
  return { archAmp: 0, sWaveAmp: sign * (7.0 + mag * 5.0) };
}

/**
 * Evaluates C2-continuous lateral curve offset & derivative (dOffset / dAlong)
 * for normalized segment parameter `u` in [0, 1].
 * Strictly 0 (and slope 0) within u <= 0.16 and u >= 0.84 (41.6m straight intersection approaches!).
 */
function evalNormalizedCurve(
  params: SegmentCurveParams,
  u: number
): { offset: number; slope: number } {
  const margin = 0.16;
  if (
    (params.archAmp === 0 && params.sWaveAmp === 0) ||
    u <= margin ||
    u >= 1 - margin
  ) {
    return { offset: 0, slope: 0 };
  }
  const span = 1 - 2 * margin; // 0.68
  const t = (u - margin) / span; // 0..1
  const invSpanMeters = 1 / (span * CITY_BLOCK_PITCH);

  const sinPi = Math.sin(Math.PI * t);
  const cosPi = Math.cos(Math.PI * t);
  // sin^2(pi*t) has value 0 and derivative 0 at t=0 and t=1!
  const bell = sinPi * sinPi;
  const dbelldt = 2 * Math.PI * sinPi * cosPi;

  let offset = params.archAmp * bell;
  let dOffsetDt = params.archAmp * dbelldt;

  if (params.sWaveAmp !== 0) {
    const sin2Pi = Math.sin(2 * Math.PI * t);
    const cos2Pi = Math.cos(2 * Math.PI * t);
    offset += params.sWaveAmp * sin2Pi * bell;
    dOffsetDt += params.sWaveAmp * (2 * Math.PI * cos2Pi * bell + sin2Pi * dbelldt);
  }

  return {
    offset,
    slope: dOffsetDt * invSpanMeters,
  };
}

/**
 * Evaluates lateral X offset & dX/dZ of North-South avenue `ix` at world Z coordinate `worldZ`.
 */
export function evalNsRoadAtZ(ix: number, worldZ: number): { centerX: number; dxdz: number } {
  const segIz = Math.floor(worldZ / CITY_BLOCK_PITCH);
  const u = (worldZ - segIz * CITY_BLOCK_PITCH) / CITY_BLOCK_PITCH;
  const params = getSegmentCurveParams(ix, segIz, 1);
  const c = evalNormalizedCurve(params, u);
  return {
    centerX: ix * CITY_BLOCK_PITCH + c.offset,
    dxdz: c.slope,
  };
}

/**
 * Evaluates lateral Z offset & dZ/dX of East-West street `iz` at world X coordinate `worldX`.
 */
export function evalEwRoadAtX(iz: number, worldX: number): { centerZ: number; dzdx: number } {
  const segIx = Math.floor(worldX / CITY_BLOCK_PITCH);
  const u = (worldX - segIx * CITY_BLOCK_PITCH) / CITY_BLOCK_PITCH;
  const params = getSegmentCurveParams(segIx, iz, 2);
  const c = evalNormalizedCurve(params, u);
  return {
    centerZ: iz * CITY_BLOCK_PITCH + c.offset,
    dzdx: c.slope,
  };
}

/**
 * Synchronized conflict-free 2-axis 4-phase Green-Wave traffic signal controller at (ix, iz).
 * Balanced 20.0s cycle gives cars short stops while giving pedestrians a full 10.0s red-phase crossing window:
 * - [0..7.8):     NS = green,       EW = red
 * - [7.8..9.0):   NS = blink_green, EW = red
 * - [9.0..10.0):  NS = yellow,      EW = red
 * - [10.0..17.8): NS = red,         EW = green
 * - [17.8..19.0): NS = red,         EW = blink_green
 * - [19.0..20.0): NS = red,         EW = yellow
 */
export const TRAFFIC_SIGNAL_CYCLE_SEC = 20.0;

export function getIntersectionLightState(
  ix: number,
  iz: number,
  axis: RoadAxis,
  elapsedSec: number
): SignalLightState {
  const cycle = TRAFFIC_SIGNAL_CYCLE_SEC;
  // Progressive green-wave phase along avenues so platoons of cars cruise smoothly!
  const waveOffset = (((ix + iz) * 3.05) % cycle + cycle) % cycle;
  const t = (((elapsedSec + waveOffset) % cycle) + cycle) % cycle;

  if (axis === 'ns') {
    if (t < 7.8) return 'green';
    if (t < 9.0) return 'blink_green';
    if (t < 10.0) return 'yellow';
    return 'red';
  } else {
    if (t < 10.0) return 'red';
    if (t < 17.8) return 'green';
    if (t < 19.0) return 'blink_green';
    return 'yellow';
  }
}

/**
 * Returns remaining seconds in the vehicle RED phase (i.e. pedestrian GREEN crossing phase)
 * for the given road axis at intersection (ix, iz). Returns 0 if vehicles do not have red.
 */
export function getIntersectionRedTimeRemaining(
  ix: number,
  iz: number,
  axis: RoadAxis,
  elapsedSec: number
): number {
  const cycle = TRAFFIC_SIGNAL_CYCLE_SEC;
  const waveOffset = (((ix + iz) * 3.05) % cycle + cycle) % cycle;
  const t = (((elapsedSec + waveOffset) % cycle) + cycle) % cycle;
  if (axis === 'ns') {
    return t >= 10.0 ? cycle - t : 0;
  }
  return t < 10.0 ? 10.0 - t : 0;
}

export function isGreenBlinkLit(elapsedSec: number): boolean {
  return Math.sin(elapsedSec * 16) > 0;
}

export interface CitySurfaceQuery {
  clampedX: number;
  clampedZ: number;
  hitCurb: boolean;
  onSidewalk: boolean;
  isOnRamp: boolean;
  groundY: number;
  curbEdgeX: number;
  curbEdgeZ: number;
  curbNormalX: number;
  curbNormalZ: number;
  activeAxis: RoadAxis;
  inIntersection: boolean;
  nearestIx: number;
  nearestIz: number;
  currentStreetName: string;
  districtName: string;
  isWrongWay: boolean;
}

/**
 * Resolves 2.5D position & elevation on the open-world city network:
 * - Roadway asphalt (`groundY = 0.00m`)
 * - Smooth lowered driveway / crosswalk ramps (`groundY = 0.00..0.12m`, `isOnRamp = true`)
 * - 12cm raised granite curb, tiled sidewalks & supermarket forecourts (`groundY = 0.12m`, `onSidewalk = true`)
 * Zero invisible road-edge clamping — the rider can freely pull onto sidewalks & supermarket parking lots!
 */
export function queryCitySurface(
  worldX: number,
  worldZ: number,
  headingYaw: number
): CitySurfaceQuery {
  const nearestIx = Math.round(worldX / CITY_BLOCK_PITCH);
  const nearestIz = Math.round(worldZ / CITY_BLOCK_PITCH);

  const ns = evalNsRoadAtZ(nearestIx, worldZ);
  const ew = evalEwRoadAtX(nearestIz, worldX);

  const dxNs = worldX - ns.centerX;
  const dzEw = worldZ - ew.centerZ;
  const absNs = Math.abs(dxNs);
  const absEw = Math.abs(dzEw);

  const inIntersectionPlaza =
    absNs <= ROAD_HALF_ASPHALT + 1.6 && absEw <= ROAD_HALF_ASPHALT + 1.6;
  const inIntersection =
    absNs <= INTERSECTION_HALF_CLEARANCE && absEw <= INTERSECTION_HALF_CLEARANCE;

  let onSidewalk = false;
  let isOnRamp = false;
  let groundY = 0;
  let curbEdgeX = worldX;
  let curbEdgeZ = worldZ;
  let curbNormalX = 0;
  let curbNormalZ = 0;

  if (!inIntersectionPlaza && absNs > ROAD_HALF_ASPHALT && absEw > ROAD_HALF_ASPHALT) {
    const penNs = absNs - ROAD_HALF_ASPHALT;
    const penEw = absEw - ROAD_HALF_ASPHALT;

    if (penNs <= penEw) {
      const sgn = dxNs >= 0 ? 1 : -1;
      curbNormalX = -sgn;
      curbEdgeX = ns.centerX + sgn * (ROAD_HALF_ASPHALT + 0.12);
      const segIz = Math.floor(worldZ / CITY_BLOCK_PITCH);
      const localZ = worldZ - (segIz + 0.5) * CITY_BLOCK_PITCH;
      const rampFactor = getSegmentRampFactor(localZ);
      isOnRamp = rampFactor > 0.35;

      if (rampFactor > 0.02) {
        // Smooth sloped asphalt ramp from road (14.0m -> 0.0m) up onto sidewalk/forecourt (16.8m -> 0.12m)
        const rampSpan = 2.8;
        const slopeT = Math.min(1, Math.max(0, penNs / rampSpan));
        const smoothSlopeY = SIDEWALK_ELEVATION * slopeT * slopeT * (3 - 2 * slopeT);
        const stepY = penNs >= 0.42 ? SIDEWALK_ELEVATION : (penNs / 0.42) * SIDEWALK_ELEVATION;
        groundY = smoothSlopeY * rampFactor + stepY * (1 - rampFactor);
        onSidewalk = penNs >= 0.55;
      } else {
        onSidewalk = penNs >= 0.35;
        groundY = onSidewalk ? SIDEWALK_ELEVATION : (penNs / 0.35) * 0.04;
      }
    } else {
      const sgn = dzEw >= 0 ? 1 : -1;
      curbNormalZ = -sgn;
      curbEdgeZ = ew.centerZ + sgn * (ROAD_HALF_ASPHALT + 0.12);
      const segIx = Math.floor(worldX / CITY_BLOCK_PITCH);
      const localX = worldX - (segIx + 0.5) * CITY_BLOCK_PITCH;
      const rampFactor = getSegmentRampFactor(localX);
      isOnRamp = rampFactor > 0.35;

      if (rampFactor > 0.02) {
        const rampSpan = 2.8;
        const slopeT = Math.min(1, Math.max(0, penEw / rampSpan));
        const smoothSlopeY = SIDEWALK_ELEVATION * slopeT * slopeT * (3 - 2 * slopeT);
        const stepY = penEw >= 0.42 ? SIDEWALK_ELEVATION : (penEw / 0.42) * SIDEWALK_ELEVATION;
        groundY = smoothSlopeY * rampFactor + stepY * (1 - rampFactor);
        onSidewalk = penEw >= 0.55;
      } else {
        onSidewalk = penEw >= 0.35;
        groundY = onSidewalk ? SIDEWALK_ELEVATION : (penEw / 0.35) * 0.04;
      }
    }
  }

  const activeAxis: RoadAxis = absNs <= absEw ? 'ns' : 'ew';
  const currentStreetName =
    activeAxis === 'ns' ? getNsStreetName(nearestIx) : getEwStreetName(nearestIz);
  const districtName = getDistrictName(worldX, worldZ);

  // Forward unit vector in Three.js world space for yaw: (-sin(yaw), -cos(yaw))
  const fwdX = -Math.sin(headingYaw);
  const fwdZ = -Math.cos(headingYaw);

  let isWrongWay = false;
  if (!inIntersection && !onSidewalk) {
    if (activeAxis === 'ns') {
      if (fwdZ < -0.35 && dxNs < -1.6 && absNs < ROAD_HALF_ASPHALT) isWrongWay = true;
      else if (fwdZ > 0.35 && dxNs > 1.6 && absNs < ROAD_HALF_ASPHALT) isWrongWay = true;
    } else {
      if (fwdX > 0.35 && dzEw < -1.6 && absEw < ROAD_HALF_ASPHALT) isWrongWay = true;
      else if (fwdX < -0.35 && dzEw > 1.6 && absEw < ROAD_HALF_ASPHALT) isWrongWay = true;
    }
  }

  const baseDeckY = evalRoadElevationAt(worldX, worldZ);
  groundY += baseDeckY;

  return {
    clampedX: worldX,
    clampedZ: worldZ,
    hitCurb: false,
    onSidewalk,
    isOnRamp,
    groundY,
    curbEdgeX,
    curbEdgeZ,
    curbNormalX,
    curbNormalZ,
    activeAxis,
    inIntersection,
    nearestIx,
    nearestIz,
    currentStreetName,
    districtName,
    isWrongWay,
  };
}

export interface GpsGuidanceInfo {
  turnDir: TurnDirection;
  metersToTurn: number;
  targetStreetName: string;
  waypointWorldX: number;
  waypointWorldZ: number;
  cornerWorldX: number;
  cornerWorldZ: number;
  distToWaypoint: number;
}

/**
 * Picks a new scenic GPS destination intersection 2..4 blocks away in a different district.
 */
export function pickNextGpsTarget(
  currentIx: number,
  currentIz: number,
  stepSeed: number
): { ix: number; iz: number } {
  const dxChoices = [-3, -2, 2, 3];
  const dzChoices = [-3, -2, 2, 3];
  const dx = dxChoices[hash2D(stepSeed, 11) % dxChoices.length];
  const dz = dzChoices[hash2D(stepSeed, 29) % dzChoices.length];
  return {
    ix: currentIx + dx,
    iz: currentIz + dz,
  };
}

/**
 * Computes real-time 2D L-shaped street route & next turn maneuver from any 360° pose to an exact world target (wpX, wpZ).
 */
export function computeDynamicGpsGuidanceToWorld(
  worldX: number,
  worldZ: number,
  headingYaw: number,
  activeAxis: RoadAxis,
  wpX: number,
  wpZ: number
): GpsGuidanceInfo {
  const distToWaypoint = Math.hypot(wpX - worldX, wpZ - worldZ);

  const fwdX = -Math.sin(headingYaw);
  const fwdZ = -Math.cos(headingYaw);
  // Right-hand perpendicular vector in (X, Z) is (-fwdZ, fwdX)
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const snapWpIx = Math.round(wpX / CITY_BLOCK_PITCH);
  const snapWpIz = Math.round(wpZ / CITY_BLOCK_PITCH);

  let cornerX = wpX;
  let cornerZ = wpZ;
  let nextStreet = getNsStreetName(snapWpIx);

  if (activeAxis === 'ns') {
    // Ride along current X avenue to target road Z, then turn onto E-W street!
    const curIx = Math.round(worldX / CITY_BLOCK_PITCH);
    cornerX = curIx * CITY_BLOCK_PITCH;
    cornerZ = wpZ;
    nextStreet = getEwStreetName(snapWpIz);
  } else {
    // Ride along current Z street to target avenue X, then turn onto N-S avenue!
    const curIz = Math.round(worldZ / CITY_BLOCK_PITCH);
    cornerX = wpX;
    cornerZ = curIz * CITY_BLOCK_PITCH;
    nextStreet = getNsStreetName(snapWpIx);
  }

  const toCornerX = cornerX - worldX;
  const toCornerZ = cornerZ - worldZ;
  const metersToCorner = Math.hypot(toCornerX, toCornerZ);

  // Determine turn direction at corner (or toward waypoint if already near corner)
  const leg2X = wpX - cornerX;
  const leg2Z = wpZ - cornerZ;
  const leg2Len = Math.hypot(leg2X, leg2Z);

  let turnDir: TurnDirection = 0;
  let metersToTurn = Math.round(metersToCorner);

  if (metersToCorner > 22 && leg2Len > 22) {
    // Cross product with bike's current right-hand vector tells if leg2 turns Right (+1) or Left (-1)
    const dotRight = (leg2X / leg2Len) * rightX + (leg2Z / leg2Len) * rightZ;
    if (dotRight > 0.35) turnDir = 1;
    else if (dotRight < -0.35) turnDir = -1;
  } else if (distToWaypoint > 20) {
    metersToTurn = Math.round(distToWaypoint);
    const dotRightWp =
      ((wpX - worldX) / distToWaypoint) * rightX + ((wpZ - worldZ) / distToWaypoint) * rightZ;
    if (dotRightWp > 0.45) turnDir = 1;
    else if (dotRightWp < -0.45) turnDir = -1;
  }

  return {
    turnDir,
    metersToTurn,
    targetStreetName: nextStreet,
    waypointWorldX: wpX,
    waypointWorldZ: wpZ,
    cornerWorldX: cornerX,
    cornerWorldZ: cornerZ,
    distToWaypoint,
  };
}

/**
 * Computes real-time 2D L-shaped street route & next turn maneuver from any 360° pose to (targetIx, targetIz).
 */
export function computeDynamicGpsGuidance(
  worldX: number,
  worldZ: number,
  headingYaw: number,
  activeAxis: RoadAxis,
  targetIx: number,
  targetIz: number
): GpsGuidanceInfo {
  return computeDynamicGpsGuidanceToWorld(
    worldX,
    worldZ,
    headingYaw,
    activeAxis,
    targetIx * CITY_BLOCK_PITCH,
    targetIz * CITY_BLOCK_PITCH
  );
}
