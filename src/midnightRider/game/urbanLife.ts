import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  AmbulanceSceneAnchor,
  AmusementParkAnchor,
  BurgerVenueAnchor,
  getNearbyAmbulanceSceneAnchors,
  getNearbyAmusementParkAnchors,
  getNearbyBurgerVenueAnchors,
  getNearbyLivingDestAnchors,
  getNearbySupermarketPedestrianAnchors,
  getNearbyResidentialEntrances,
  getNearestResidentialEntranceAnchor,
  getPlayerHomeAnchor,
  LivingNpcDestinationAnchor,
  queryResidentialPorchElevation,
  ResidentialEntranceAnchor,
  resolveCityVenueCollisions,
  SupermarketPedestrianAnchor,
} from './cityBuildings';
import { solveTwoBoneIK } from './biomechanicsIK';
import { createSculptedHeadGeometry } from './sculptedHeadGeometry';
import { createCar3D, Car3DInstance } from './neonDrift/car3d';
import {
  CarVisualTuning,
  RAINBOW_PAINT_PALETTE,
  TrafficChassisId,
} from './neonDrift/coreStub';
import {
  CANAL_BLOCK_Z,
  CITY_BLOCK_PITCH,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  getEwStreetName,
  getIntersectionLightState,
  getIntersectionRedTimeRemaining,
  getNsStreetName,
  hasTramStopOnSegment,
  queryCitySurface,
  SIDEWALK_ELEVATION,
} from './roadCurve';
import {
  ActivityBenchSeat,
  BlockActivityAnchor,
  BlockActivityKind,
  BlockTrashBinAnchor,
  getActivityAdjacentBenchSeats,
  getNearbyBlockActivityAnchors,
  getNearbyTrashBinAnchors,
} from './streetProps';
import {
  ACTIVITY_BUILD_QUEUE,
  AQUAPARK_GUESTS_PER_BLOCK,
  BLOCK_ACTIVITY_VISIBILITY_DIST,
  BURGER_CUSTOMERS_PER_VENUE,
  CitizenDepartureOutcome,
  HOTDOG_CUSTOMERS_PER_KIOSK,
  HOTDOG_FRONT_APRON_Z,
  MIN_WALK_ACTUAL_SPEED_MPS,
  MOBILE_TERMINAL_OUTCOME_CYCLE,
  PORCH_CHORE_ROLES,
  POSTMAN_ROUTE_COUNT,
  PorchChoreKind,
  SCOOTER_RIDERS_PER_STATION,
  SUPERMARKET_SHOPPERS_PER_STORE,
  computeDynamicSeatedLocalY,
  computeGroundSquatLocalY,
  computePreSeatedLocalY,
  getCharacterAppearanceKey,
} from './urbanLifeInvariants';
import {
  AQUAPARK_AND_LUNAPARK_NAMED_GUESTS,
  COURTYARD_NAMED_CREW,
  HOTDOG_NAMED_CUSTOMERS,
  MOBILE_TERMINAL_NAMED_CUSTOMERS,
  NAMED_COURTYARD_AND_FAMILIES,
  NAMED_MUSICIANS_AND_FANS,
  PATROL_AND_POSTMAN_NAMED,
  PORCH_CHORE_NAMED_RESIDENTS,
  SCOOTER_NAMED_RIDERS,
  SUPERMARKET_AND_CAFE_NAMED_GUESTS,
} from './namedCitizensRegistry';
import {
  CorridorTerminalSpec,
  getRouteTerminalBounds,
  getSegmentTerminalStationSpec,
  getTerminalDepartureBoardMaterial,
  getTransitRouteById,
  pickCorridorLineForRoute,
  pickRouteForTransitKind,
} from './transitRoutes';
import { RoadAxis } from './types';
import { PIZZERIA_LOCATIONS, PizzaClientCharKind, PizzeriaId } from './pizzaDelivery';

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _tmpMat4 = new THREE.Matrix4();
const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();
const _tmpPos = new THREE.Vector3();
const _tmpScale = new THREE.Vector3();
const _ikTargetL = new THREE.Vector3();
const _ikTargetR = new THREE.Vector3();
const _ikPoleL = new THREE.Vector3();
const _ikPoleR = new THREE.Vector3();

export interface ParkedCurbVehicle {
  group: THREE.Group;
  car3d: Car3DInstance;
  active: boolean;
  worldX: number;
  worldZ: number;
  headingYaw: number;
  halfWidth: number;
  halfLength: number;
  baseScale: number;
  hazardBlinkers: THREE.Mesh[];
  hasHazardsOn: boolean;
  nearMissCooldown: number;
}

export interface BusStopZoneInfo {
  active: boolean;
  worldX: number;
  worldZ: number;
  axis: RoadAxis;
  gridLine: number;
  travelSign: -1 | 1;
  alongCoord: number;
}

export interface TramVehicleInstance {
  active: boolean;
  group: THREE.Group;
  car3d: Car3DInstance;
  baseScale: number;
  isBraking: boolean;
  worldX: number;
  worldZ: number;
  headingYaw: number;
  speed: number;
  halfWidth: number;
  halfLength: number;
  axis: RoadAxis;
  gridLine: number;
  travelSign: -1 | 1;
  alongCoord: number;
  nearMissCooldown: number;
  transitRouteId: string;
  turnaroundTimer: number;
  turnaroundStartYaw: number;
}

export interface TerminalStationZoneInfo {
  key: string;
  active: boolean;
  worldX: number;
  worldZ: number;
  axis: RoadAxis;
  gridLine: number;
  arrivalSign: -1 | 1;
  alongCoord: number;
  stationTitle: string;
}

export interface GaiCheckpointZoneInfo {
  key: string;
  active: boolean;
  worldX: number;
  worldZ: number;
  axis: RoadAxis;
  gridLine: number;
  travelSign: -1 | 1;
  entryAlong: number;
  dockWorldX: number;
  dockWorldZ: number;
  dockYaw: number;
  exitAlong: number;
  inspectedCarUid: number;
  inspectionProgress01: number;
  cooldownTimer: number;
}

export interface KnockableCone {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  hitTimer: number;
  knocked?: boolean;
  settled?: boolean;
}

export interface HumanActorCollider {
  worldX: number;
  worldZ: number;
  radius: number;
}

export interface PizzaSpeechAnchor {
  active: boolean;
  worldX: number;
  worldY: number;
  worldZ: number;
  speakerName: string;
  subtitle: string;
  line: string;
  accentHex: string;
  mode: 'waiter' | 'resident';
}

export interface PizzaWaiterPickupParams {
  pizzeriaId: PizzeriaId;
  waiterName: string;
  subtitle: string;
  waiterLine: string;
  accentHex: string;
  doorWorldX: number;
  doorWorldZ: number;
  curbTargetX: number;
  curbTargetZ: number;
  facingYaw: number;
  onHandoff: () => void;
  onFinished?: () => void;
}

export interface PizzaResidentDropoffParams {
  pizzeriaId: PizzeriaId;
  clientKind: PizzaClientCharKind;
  clientSeed: number;
  clientName: string;
  subtitle: string;
  reactionLine: string;
  accentHex: string;
  doorWorldX: number;
  doorWorldZ: number;
  porchWorldX: number;
  porchWorldZ: number;
  approachWorldX: number;
  approachWorldZ: number;
  curbTargetX: number;
  curbTargetZ: number;
  hasElevatedStairs: boolean;
  facingYaw: number;
  onHandoff: () => void;
  onFinished: () => void;
}

export interface UrbanStaticCollisionResult {
  hit: boolean;
  resolvedX: number;
  resolvedZ: number;
  normalX: number;
  normalZ: number;
  hitLabel: string;
}

export interface MarshrutkaStopExchangeStatus {
  active: boolean;
  atShelterOrStage: boolean;
  remainingToBoard: number;
  totalToBoard: number;
  remainingToAlight: number;
  totalToAlight: number;
  allDone: boolean;
  doorShouldBeOpen: boolean;
}

export interface TaxiPassengerExchangeStatus {
  active: boolean;
  mode: 'none' | 'waiting_pickup' | 'boarding' | 'alighting';
  allDone: boolean;
  doorShouldBeOpen: boolean;
}

export interface UrbanLifeRig {
  parkedVehicles: ParkedCurbVehicle[];
  humanColliders: HumanActorCollider[];
  busStopZones: BusStopZoneInfo[];
  marshrutkaStopZones: BusStopZoneInfo[];
  terminalStationZones: TerminalStationZoneInfo[];
  gaiCheckpointZones: GaiCheckpointZoneInfo[];
  tramVehicles: TramVehicleInstance[];
  updateUrbanLife: (
    playerX: number,
    playerZ: number,
    playerSpeedKmh: number,
    elapsedSec: number,
    dt: number,
    onConeKnocked?: (x: number, z: number) => void,
    onBarrierBump?: (pushX: number, pushZ: number) => void,
    playerHeadingYaw?: number,
    playerOnSidewalk?: boolean,
    onPoliceWhistle?: (officerX: number, officerZ: number) => void,
    trafficObstacles?: ReadonlyArray<{
      worldX: number;
      worldZ: number;
      halfWidth: number;
      halfLength: number;
      speed: number;
      servicePhase?: string;
    }>,
    onDomofonChime?: (porchX: number, porchZ: number) => void,
    onDoorCloser?: (porchX: number, porchZ: number) => void,
    onChurchBells?: (churchX: number, churchZ: number) => void,
    onStreetMusician?: (musicianX: number, musicianZ: number) => void,
    onFountainAudio?: (fountainX: number, fountainZ: number, distMeters: number) => void,
    onBasketballAudio?: (type: 'bounce' | 'rim', worldX: number, worldZ: number) => void
  ) => void;
  warmUpStep: (maxSlots?: number) => boolean;
  reseedDynamicBehindPlayer: (
    playerX: number,
    playerZ: number,
    playerHeadingYaw?: number
  ) => void;
  resolveUrbanStaticCollisions: (
    worldX: number,
    worldZ: number,
    radius?: number
  ) => UrbanStaticCollisionResult;
  triggerHornReaction: (playerX: number, playerZ: number) => void;
  startPizzaWaiterScene: (params: PizzaWaiterPickupParams) => void;
  startPizzaResidentScene: (params: PizzaResidentDropoffParams) => void;
  isPizzaCutsceneActive: () => boolean;
  getPizzaSpeechAnchor: () => PizzaSpeechAnchor;
  cancelPizzaScene: (flushCallbacks?: boolean) => void;
  prepareMarshrutkaNextStop: (
    stopWorldX: number,
    stopWorldZ: number,
    stopHeadingYaw: number,
    waitingCount: number
  ) => void;
  beginMarshrutkaStopExchange: (params: {
    stopWorldX: number;
    stopWorldZ: number;
    stopHeadingYaw: number;
    doorWorldX: number;
    doorWorldZ: number;
    boardTargetCount: number;
    alightTargetCount: number;
  }) => void;
  updateMarshrutkaDoorTarget: (doorWorldX: number, doorWorldZ: number) => void;
  cancelMarshrutkaStopExchange: () => void;
  getMarshrutkaStopExchangeStatus: () => MarshrutkaStopExchangeStatus;
  prepareTaxiPickupPassenger: (params: {
    pickupWorldX: number;
    pickupWorldZ: number;
    pickupHeadingYaw: number;
    charKind: CharacterKind;
    seed: number;
  }) => void;
  beginTaxiPassengerExchange: (params: {
    mode: 'boarding' | 'alighting';
    doorWorldX: number;
    doorWorldZ: number;
    headingYaw: number;
    charKind: CharacterKind;
    seed: number;
  }) => void;
  updateTaxiDoorTarget: (doorWorldX: number, doorWorldZ: number) => void;
  cancelTaxiPassengerExchange: () => void;
  getTaxiPassengerExchangeStatus: () => TaxiPassengerExchangeStatus;
  setPlayerHomeDoorOpen: (open: boolean) => void;
  dispose: () => void;
}

function hash2D(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function smoothWindowFade(distMeters: number, fullUntil: number, cullBeyond: number): number {
  if (distMeters <= fullUntil) return 1.0;
  if (distMeters >= cullBeyond) return 0.0;
  const t = (distMeters - fullUntil) / (cullBeyond - fullUntil);
  return Math.max(0, 1 - t * t * (3 - 2 * t));
}

interface ColoredPartSpec {
  geo: THREE.BufferGeometry;
  hex: number;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

interface CachedPartTemplate {
  pos: Float32Array;
  norm: Float32Array;
  uv: Float32Array | null;
  count: number;
}

const _partTemplateCache = new WeakMap<THREE.BufferGeometry, CachedPartTemplate>();
const _bakeColorCache = new Map<number, [number, number, number]>();
const _tmpNormalMat3 = new THREE.Matrix3();

function getCachedPartTemplate(geo: THREE.BufferGeometry): CachedPartTemplate {
  let cached = _partTemplateCache.get(geo);
  if (cached) return cached;

  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (!nonIdx.hasAttribute('normal')) {
    if (nonIdx === geo) {
      const cloned = geo.clone();
      cloned.computeVertexNormals();
      const posAttr = cloned.getAttribute('position');
      const normAttr = cloned.getAttribute('normal');
      const uvAttr = cloned.getAttribute('uv');
      cached = {
        pos: new Float32Array(posAttr.array as Float32Array),
        norm: new Float32Array(normAttr.array as Float32Array),
        uv: uvAttr ? new Float32Array(uvAttr.array as Float32Array) : null,
        count: posAttr.count,
      };
      cloned.dispose();
      _partTemplateCache.set(geo, cached);
      return cached;
    }
    nonIdx.computeVertexNormals();
  }

  const posAttr = nonIdx.getAttribute('position');
  const normAttr = nonIdx.getAttribute('normal');
  const uvAttr = nonIdx.getAttribute('uv');
  cached = {
    pos:
      nonIdx === geo
        ? (posAttr.array as Float32Array)
        : new Float32Array(posAttr.array as Float32Array),
    norm:
      nonIdx === geo
        ? (normAttr.array as Float32Array)
        : new Float32Array(normAttr.array as Float32Array),
    uv: uvAttr
      ? nonIdx === geo
        ? (uvAttr.array as Float32Array)
        : new Float32Array(uvAttr.array as Float32Array)
      : null,
    count: posAttr.count,
  };
  if (nonIdx !== geo) {
    nonIdx.dispose();
  }
  _partTemplateCache.set(geo, cached);
  return cached;
}

function getBakeLinearRgb(hex: number): [number, number, number] {
  let rgb = _bakeColorCache.get(hex);
  if (rgb) return rgb;
  _tmpColor.setHex(hex);
  rgb = [_tmpColor.r, _tmpColor.g, _tmpColor.b];
  _bakeColorCache.set(hex, rgb);
  return rgb;
}

function bakeColoredParts(parts: ColoredPartSpec[]): THREE.BufferGeometry {
  const countParts = parts.length;
  if (countParts === 0) return new THREE.BufferGeometry();

  const templates = new Array<CachedPartTemplate>(countParts);
  let totalVerts = 0;
  for (let i = 0; i < countParts; i++) {
    const tpl = getCachedPartTemplate(parts[i].geo);
    templates[i] = tpl;
    totalVerts += tpl.count;
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);

  let vOffset = 0;
  for (let i = 0; i < countParts; i++) {
    const p = parts[i];
    const tpl = templates[i];
    const srcPos = tpl.pos;
    const srcNorm = tpl.norm;
    const pCount = tpl.count;

    const px = p.pos ? p.pos[0] : 0;
    const py = p.pos ? p.pos[1] : 0;
    const pz = p.pos ? p.pos[2] : 0;
    const rx = p.rot ? p.rot[0] : 0;
    const ry = p.rot ? p.rot[1] : 0;
    const rz = p.rot ? p.rot[2] : 0;
    const sx = p.scale ? p.scale[0] : 1;
    const sy = p.scale ? p.scale[1] : 1;
    const sz = p.scale ? p.scale[2] : 1;

    const hasRot = rx !== 0 || ry !== 0 || rz !== 0;
    const hasScale = sx !== 1 || sy !== 1 || sz !== 1;
    const rgb = getBakeLinearRgb(p.hex);
    const cr = rgb[0];
    const cg = rgb[1];
    const cb = rgb[2];

    let o = vOffset * 3;
      const hasUniformScale = sx === sy && sy === sz;
      if (!hasRot && !hasScale) {
        for (let v = 0; v < pCount; v++) {
          const s = v * 3;
          posOut[o] = srcPos[s] + px;
          posOut[o + 1] = srcPos[s + 1] + py;
          posOut[o + 2] = srcPos[s + 2] + pz;
          normOut[o] = srcNorm[s];
          normOut[o + 1] = srcNorm[s + 1];
          normOut[o + 2] = srcNorm[s + 2];
          colOut[o] = cr;
          colOut[o + 1] = cg;
          colOut[o + 2] = cb;
          o += 3;
        }
      } else if (hasUniformScale && !hasRot) {
        for (let v = 0; v < pCount; v++) {
          const s = v * 3;
          posOut[o] = srcPos[s] * sx + px;
          posOut[o + 1] = srcPos[s + 1] * sy + py;
          posOut[o + 2] = srcPos[s + 2] * sz + pz;
          normOut[o] = srcNorm[s];
          normOut[o + 1] = srcNorm[s + 1];
          normOut[o + 2] = srcNorm[s + 2];
          colOut[o] = cr;
          colOut[o + 1] = cg;
          colOut[o + 2] = cb;
          o += 3;
        }
      } else {
        _tmpPos.set(px, py, pz);
        _tmpEuler.set(rx, ry, rz);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.set(sx, sy, sz);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        const m = _tmpMat4.elements;
        const m0 = m[0], m1 = m[1], m2 = m[2];
        const m4 = m[4], m5 = m[5], m6 = m[6];
        const m8 = m[8], m9 = m[9], m10 = m[10];
        const m12 = m[12], m13 = m[13], m14 = m[14];

        if (hasUniformScale) {
          const invS = 1 / (sx || 1);
          const n0 = m0 * invS, n1 = m1 * invS, n2 = m2 * invS;
          const n3 = m4 * invS, n4 = m5 * invS, n5 = m6 * invS;
          const n6 = m8 * invS, n7 = m9 * invS, n8 = m10 * invS;
          for (let v = 0; v < pCount; v++) {
            const s = v * 3;
            const x = srcPos[s];
            const y = srcPos[s + 1];
            const z = srcPos[s + 2];
            posOut[o] = m0 * x + m4 * y + m8 * z + m12;
            posOut[o + 1] = m1 * x + m5 * y + m9 * z + m13;
            posOut[o + 2] = m2 * x + m6 * y + m10 * z + m14;

            const nx = srcNorm[s];
            const ny = srcNorm[s + 1];
            const nz = srcNorm[s + 2];
            normOut[o] = n0 * nx + n3 * ny + n6 * nz;
            normOut[o + 1] = n1 * nx + n4 * ny + n7 * nz;
            normOut[o + 2] = n2 * nx + n5 * ny + n8 * nz;

            colOut[o] = cr;
            colOut[o + 1] = cg;
            colOut[o + 2] = cb;
            o += 3;
          }
        } else {
          _tmpNormalMat3.getNormalMatrix(_tmpMat4);
          const nm = _tmpNormalMat3.elements;
          const n0 = nm[0], n1 = nm[1], n2 = nm[2];
          const n3 = nm[3], n4 = nm[4], n5 = nm[5];
          const n6 = nm[6], n7 = nm[7], n8 = nm[8];

          for (let v = 0; v < pCount; v++) {
            const s = v * 3;
            const x = srcPos[s];
            const y = srcPos[s + 1];
            const z = srcPos[s + 2];
            posOut[o] = m0 * x + m4 * y + m8 * z + m12;
            posOut[o + 1] = m1 * x + m5 * y + m9 * z + m13;
            posOut[o + 2] = m2 * x + m6 * y + m10 * z + m14;

            const nx = srcNorm[s];
            const ny = srcNorm[s + 1];
            const nz = srcNorm[s + 2];
            const tnx = n0 * nx + n3 * ny + n6 * nz;
            const tny = n1 * nx + n4 * ny + n7 * nz;
            const tnz = n2 * nx + n5 * ny + n8 * nz;
            const lenSq = tnx * tnx + tny * tny + tnz * tnz;
            const invLen = lenSq > 1e-12 ? 1 / Math.sqrt(lenSq) : 1;
            normOut[o] = tnx * invLen;
            normOut[o + 1] = tny * invLen;
            normOut[o + 2] = tnz * invLen;

            colOut[o] = cr;
            colOut[o + 1] = cg;
            colOut[o + 2] = cb;
            o += 3;
          }
        }
      }
    vOffset += pCount;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  return out;
}

function bakeStaticMeshParts(
  parts: Array<{
    geo: THREE.BufferGeometry;
    pos?: [number, number, number];
    rot?: [number, number, number];
    scale?: [number, number, number];
  }>
): THREE.BufferGeometry {
  const countParts = parts.length;
  if (countParts === 0) return new THREE.BufferGeometry();

  const templates = new Array<CachedPartTemplate>(countParts);
  let totalVerts = 0;
  let allHaveUv = true;
  for (let i = 0; i < countParts; i++) {
    const tpl = getCachedPartTemplate(parts[i].geo);
    templates[i] = tpl;
    totalVerts += tpl.count;
    if (!tpl.uv) allHaveUv = false;
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const uvOut = allHaveUv ? new Float32Array(totalVerts * 2) : null;

  let vOffset = 0;
  for (let i = 0; i < countParts; i++) {
    const p = parts[i];
    const tpl = templates[i];
    const srcPos = tpl.pos;
    const srcNorm = tpl.norm;
    const srcUv = tpl.uv;
    const pCount = tpl.count;

    _tmpPos.set(p.pos?.[0] ?? 0, p.pos?.[1] ?? 0, p.pos?.[2] ?? 0);
    _tmpEuler.set(p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(p.scale?.[0] ?? 1, p.scale?.[1] ?? 1, p.scale?.[2] ?? 1);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    const m = _tmpMat4.elements;
    const m0 = m[0], m1 = m[1], m2 = m[2];
    const m4 = m[4], m5 = m[5], m6 = m[6];
    const m8 = m[8], m9 = m[9], m10 = m[10];
    const m12 = m[12], m13 = m[13], m14 = m[14];

    _tmpNormalMat3.getNormalMatrix(_tmpMat4);
    const nm = _tmpNormalMat3.elements;
    const n0 = nm[0], n1 = nm[1], n2 = nm[2];
    const n3 = nm[3], n4 = nm[4], n5 = nm[5];
    const n6 = nm[6], n7 = nm[7], n8 = nm[8];

    let o = vOffset * 3;
    const uo = vOffset * 2;
    for (let v = 0; v < pCount; v++) {
      const s = v * 3;
      const x = srcPos[s];
      const y = srcPos[s + 1];
      const z = srcPos[s + 2];
      posOut[o] = m0 * x + m4 * y + m8 * z + m12;
      posOut[o + 1] = m1 * x + m5 * y + m9 * z + m13;
      posOut[o + 2] = m2 * x + m6 * y + m10 * z + m14;

      const nx = srcNorm[s];
      const ny = srcNorm[s + 1];
      const nz = srcNorm[s + 2];
      const tnx = n0 * nx + n3 * ny + n6 * nz;
      const tny = n1 * nx + n4 * ny + n7 * nz;
      const tnz = n2 * nx + n5 * ny + n8 * nz;
      const lenSq = tnx * tnx + tny * tny + tnz * tnz;
      const invLen = lenSq > 1e-12 ? 1 / Math.sqrt(lenSq) : 1;
      normOut[o] = tnx * invLen;
      normOut[o + 1] = tny * invLen;
      normOut[o + 2] = tnz * invLen;
      o += 3;
    }
    if (uvOut && srcUv) {
      uvOut.set(srcUv, uo);
    }
    vOffset += pCount;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  if (uvOut) {
    out.setAttribute('uv', new THREE.BufferAttribute(uvOut, 2));
  }
  return out;
}

function createRoadSignAtlasTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 512);

  // Tile 0 (0,0): Speed Limit 50
  {
    const cx = 128;
    const cy = 128;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(cx, cy, 106, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 96px "Orbitron", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('50', cx, cy + 5);
  }

  // Tile 1 (256,0): Blue Pedestrian Crosswalk Sign
  {
    const x0 = 256;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x0 + 20, 20, 216, 216);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x0 + 30, 30, 196, 196);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x0 + 128, 48);
    ctx.lineTo(x0 + 208, 198);
    ctx.lineTo(x0 + 48, 198);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(x0 + 128 + i * 18 - 5, 174, 10, 18);
    }
    ctx.beginPath();
    ctx.arc(x0 + 128, 104, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#0f172a';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0 + 128, 116);
    ctx.lineTo(x0 + 124, 146);
    ctx.lineTo(x0 + 110, 170);
    ctx.moveTo(x0 + 124, 146);
    ctx.lineTo(x0 + 144, 170);
    ctx.moveTo(x0 + 112, 134);
    ctx.lineTo(x0 + 144, 128);
    ctx.stroke();
  }

  // Tile 2 (512,0): Priority Road Yellow-White Diamond
  {
    const cx = 640;
    const cy = 128;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-76, -76, 152, 152);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(-76, -76, 152, 152);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-52, -52, 104, 104);
    ctx.restore();
  }

  // Tile 3 (768,0): Amber Roadwork Warning Sign
  {
    const x0 = 768;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(x0 + 128, 22);
    ctx.lineTo(x0 + 234, 218);
    ctx.lineTo(x0 + 22, 218);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('РАБОТЫ', x0 + 128, 168);
    ctx.font = '900 44px "Orbitron", sans-serif';
    ctx.fillText('40', x0 + 128, 122);
  }

  // Row 1 (y = 256..512): Illuminated Street Name Blades
  const blades = [
    'ЦЕНТРАЛЬНЫЙ ПР-Т',
    'ШИБУЯ · МИДТАУН',
    'ХАРБОР · АВЕНЮ',
    'СКАЙЛАЙН · ДРАЙВ',
  ];
  for (let i = 0; i < 4; i++) {
    const x0 = i * 256;
    const y0 = 256;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x0 + 10, y0 + 76, 236, 104);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(x0 + 14, y0 + 80, 228, 96);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(x0 + 17, y0 + 83, 222, 24);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NIGHT CITY DISTRICT', x0 + 128, y0 + 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px sans-serif';
    ctx.fillText(blades[i], x0 + 128, y0 + 140);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBusStopScheduleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b1222';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 496);

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(14, 14, 228, 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ОСТАНОВКА', 128, 42);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '700 13px sans-serif';
  ctx.fillText('АВТОБУС · ТРОЛЛЕЙБУС', 128, 66);

  const routes = [
    { num: '101', name: 'ЦЕНТР ЭКСПРЕСС', eta: '2 МИН', col: '#10b981' },
    { num: 'Т88', name: 'ХАРБОР ЭЛЕКТРО', eta: '4 МИН', col: '#38bdf8' },
    { num: 'М4', name: 'НОЧНОЙ ПРОСПЕКТ', eta: '7 МИН', col: '#f59e0b' },
    { num: '205', name: 'СКАЙЛАЙН ПАРК', eta: '11 МИН', col: '#a855f7' },
  ];

  routes.forEach((rt, idx) => {
    const y = 100 + idx * 62;
    ctx.fillStyle = '#141e33';
    ctx.fillRect(20, y, 216, 50);
    ctx.fillStyle = rt.col;
    ctx.fillRect(24, y + 7, 50, 36);
    ctx.fillStyle = '#090d16';
    ctx.font = '900 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(rt.num, 49, y + 31);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(rt.name, 82, y + 23);

    ctx.fillStyle = '#fde047';
    ctx.font = '800 13px monospace';
    ctx.fillText(rt.eta, 82, y + 41);
  });

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(20, 360, 216, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 360, 216, 128);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(36, 456);
  ctx.lineTo(96, 405);
  ctx.lineTo(168, 405);
  ctx.lineTo(220, 378);
  ctx.stroke();

  ctx.strokeStyle = '#10b981';
  ctx.beginPath();
  ctx.moveTo(42, 384);
  ctx.lineTo(118, 434);
  ctx.lineTo(214, 434);
  ctx.stroke();

  for (const [sx, sy] of [
    [96, 405],
    [168, 405],
    [118, 434],
  ]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeTilePlane(
  w: number,
  h: number,
  col: number,
  row: number
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h);
  const u0 = col * 0.25 + 0.006;
  const u1 = (col + 1) * 0.25 - 0.006;
  const vTop = 1 - row * 0.5 - 0.01;
  const vBot = 1 - (row + 1) * 0.5 + 0.01;
  const uv = geo.attributes.uv;
  uv.setXY(0, u0, vTop);
  uv.setXY(1, u1, vTop);
  uv.setXY(2, u0, vBot);
  uv.setXY(3, u1, vBot);
  return geo;
}

type CharacterKind =
  | 'male'
  | 'female'
  | 'child_girl'
  | 'child_boy'
  | 'police'
  | 'rapper'
  | 'paramedic'
  | 'builder'
  | 'student'
  | 'school_child'
  | 'elderly_woman'
  | 'elderly_man'
  | 'musician'
  | 'chef';

type HandPropKind =
  | 'none'
  | 'grocery_bag'
  | 'coffee'
  | 'phone'
  | 'handbag'
  | 'boombox'
  | 'baton'
  | 'hotdog'
  | 'soda_can'
  | 'tennis_racket'
  | 'pingpong_paddle'
  | 'cotton_candy'
  | 'garden_shears'
  | 'broom'
  | 'trash_bag'
  | 'chalk_piece'
  | 'lunch_sandwich'
  | 'walking_cane'
  | 'school_satchel'
  | 'acoustic_guitar'
  | 'accordion'
  | 'mic_handheld'
  | 'violin'
  | 'rolling_luggage'
  | 'spatula'
  | 'ice_cream';

interface CharacterBuildOptions {
  kind: CharacterKind;
  seed: number;
  leftProp?: HandPropKind;
  rightProp?: HandPropKind;
  seated?: boolean;
  forceBlackDress?: boolean;
  hasBackpack?: boolean;
}

interface ArticulatedHuman {
  group: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  shearPivotL?: THREE.Group;
  shearPivotR?: THREE.Group;
  baseScale: number;
  restLeftArmX: number;
  restRightArmX: number;
  restLeftArmZ: number;
  restRightArmZ: number;
  restLeftForearmX: number;
  restRightForearmX: number;
}

interface DogRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  tailPivot: THREE.Group;
  flLeg: THREE.Group;
  frLeg: THREE.Group;
  blLeg: THREE.Group;
  brLeg: THREE.Group;
  collarHeight: number;
}

const CELL_OFFSETS_SORTED: Array<[number, number]> = [
  [0, 0],
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
  [0, -2],
  [0, 2],
  [-2, 0],
  [2, 0],
  [-1, -2],
  [1, -2],
  [-1, 2],
  [1, 2],
  [-2, -1],
  [2, -1],
  [-2, 1],
  [2, 1],
  [-2, -2],
  [2, -2],
  [-2, 2],
  [2, 2],
];

export function buildUrbanLifeRig(
  highwayGroup: THREE.Group,
  maxAnisotropy: number,
  resolveRoadInfrastructureCollisions?: (
    worldX: number,
    worldZ: number,
    radius?: number
  ) => UrbanStaticCollisionResult
): UrbanLifeRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  /* ==========================================================================
     ORGANIC SCULPTED HUMAN & DOG PRIMITIVES + SHARED VERTEX-COLORED MATERIAL
     Zero rectangular "Minecraft" body boxes — 100% smooth spheres, capsules,
     tapered cylinders, and flared conical dresses/coats merged into 1 draw
     call per articulated bone!
     ========================================================================== */
  const humanVertexMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.42,
    })
  );

  // Memoized baked limb/torso BufferGeometry cache — eliminates duplicate BufferGeometry allocations across pedestrians!
  const partGeoCache = new Map<string, THREE.BufferGeometry>();
  const getOrBakeParts = (
    cacheKey: string,
    buildFn: () => ColoredPartSpec[]
  ): THREE.BufferGeometry => {
    const cached = partGeoCache.get(cacheKey);
    if (cached) return cached;
    const baked = track(bakeColoredParts(buildFn()));
    partGeoCache.set(cacheKey, baked);
    return baked;
  };

  const leashLineMat = track(
    new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.88 })
  );

  const skinPalette = [0xf6d4ba, 0xe8bc9e, 0xd69f7e, 0xad744e, 0x74482e];
  const irisPalette = [0x2563eb, 0x059669, 0x78350f, 0x0891b2, 0x475569];
  const hairPalette = [
    0x16161a, // jet black
    0x382012, // dark espresso
    0x6b3211, // warm chestnut
    0xa84b0d, // copper auburn
    0xe2b124, // honey blonde
    0xcbd5e1, // silver platinum
    0x94a3b8, // salt and pepper grey
    0x64748b, // aged slate grey
    0xd97706, // ginger gold
    0x451a03, // deep chocolate
    0xbe185d, // stylish berry accent
    0x0284c7, // electric blue student dye
    0xa855f7, // lavender student dye
  ];

  // Signature female dress palette featuring 16 stylish distinct dresses!
  const femaleDressPalette = [
    0x11131a, // classic little black dress (featured!)
    0x111827, // midnight onyx dress
    0xbe123c, // ruby cocktail dress
    0x065f46, // deep emerald dress
    0x1e3a8a, // sapphire evening dress
    0xf8fafc, // pearl ivory dress
    0x86198f, // plum velvet dress
    0x0d9488, // peacock teal dress
    0xd97706, // golden amber silk
    0x4338ca, // royal indigo dress
    0xe11d48, // crimson satin
    0x047857, // forest green dress
    0x701a75, // deep fuchsia dress
    0x334155, // slate business suit dress
    0x11131a, // classic little black dress
    0xfbcfe8, // blush rose dress
  ];

  const jacketPalette = [
    0xe11d48, // crimson jacket
    0x0284c7, // cobalt parka
    0xf59e0b, // amber coat
    0x10b981, // emerald windbreaker
    0x7c3aed, // violet puffer
    0xf8fafc, // ivory trench
    0xdb2777, // rose coat
    0x0d9488, // teal jacket
    0xd97706, // camel wool coat
    0x334155, // graphite blazer
    0x111827, // sleek black coat
    0x9f1239, // burgundy coat
    0x065f46, // dark pine parka
    0x1e3a8a, // navy wool pea coat
    0x475569, // charcoal winter jacket
    0xca8a04, // mustard storm jacket
    0x0891b2, // cyan windbreaker
    0x4f46e5, // indigo hoodie
    0x84cc16, // lime sport anorak
    0x64748b, // ash denim jacket
    0x78716c, // warm stone fleece
    0x9333ea, // royal purple parka
    0x0369a1, // alpine blue jacket
    0xb91c1c, // dark scarlet coat
    0x15803d, // racing green jacket
    0x581c87, // eggplant puffer
    0x1c1917, // obsidian matte coat
    0xe0e7ff, // silver white bomber
  ];

  const childDressPalette = [
    0xf472b6, // pastel rose
    0xfacc15, // sunny yellow
    0x38bdf8, // sky blue
    0xa78bfa, // soft lavender
    0x34d399, // mint green
    0xf97316, // tangerine orange
    0xec4899, // candy pink
    0x22c55e, // bright apple green
    0x06b6d4, // bright turquoise
  ];

  const trousersPalette = [
    0x1e293b, // dark slate trousers
    0x1d4ed8, // classic indigo denim
    0x60a5fa, // light wash jeans
    0x78716c, // warm taupe chinos
    0x0f172a, // tailored black pants
    0xe2e8f0, // cream trousers
    0x334155, // charcoal slacks
    0x3f3f46, // faded black jeans
    0x047857, // olive green cargo
    0x9a3412, // rust corduroy
    0x1e1b4b, // deep navy denim
    0xd97706, // tan chinos
  ];

  const shoePalette = [
    0xf8fafc, // crisp white sneakers
    0x141418, // sleek black leather boots/heels
    0x6b3410, // cognac Chelsea boots
    0xdc2626, // street high-tops
  ];

  const bagPalette = [
    0xf8fafc, // white market tote
    0x10b981, // МАРКЕТ 24 emerald tote
    0xe11d48, // EURO MARKET ruby tote
    0xf59e0b, // ГЛОБУС FRESH craft tote
    0x38bdf8, // sky retail bag
  ];

  // Smooth Organic Base Geometries (used strictly as baking templates)
  const unitSphere = track(new THREE.SphereGeometry(1, 9, 7));
  const softSphere = track(new THREE.SphereGeometry(1, 7, 5));
  // Strictly above-equator crown dome (0.43 * PI) so hair & caps NEVER droop down over eyebrows or eyes!
  const hairCrownDome = track(
    new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.43)
  );
  const unitCone = track(new THREE.ConeGeometry(1, 1, 10));
  const softCone = track(new THREE.ConeGeometry(1, 1, 8));
  const unitCyl = track(new THREE.CylinderGeometry(1, 1, 1, 8));
  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const taperCyl82 = track(new THREE.CylinderGeometry(1, 0.82, 1, 8));
  const taperCyl72 = track(new THREE.CylinderGeometry(1, 0.72, 1, 8));
  const flareCyl155 = track(new THREE.CylinderGeometry(0.62, 1, 1, 10));
  const unitCapsule = track(new THREE.CapsuleGeometry(0.32, 0.52, 3, 7));
  const slimCapsule = track(new THREE.CapsuleGeometry(0.24, 0.62, 3, 6));
  const waistTorus = track(new THREE.TorusGeometry(1, 0.13, 5, 10));
  const handleArchTorus = track(new THREE.TorusGeometry(1, 0.16, 4, 8, Math.PI));
  const curlyDodeca = track(new THREE.DodecahedronGeometry(1, 0));
  const sculptedMaleHead = track(createSculptedHeadGeometry('npc_male'));
  const sculptedFemaleHead = track(createSculptedHeadGeometry('npc_female'));

  // Appends hand props in forearm-local coordinates (origin = elbow pivot at y = -0.21 below shoulder)
  const appendForearmPropParts = (
    parts: ColoredPartSpec[],
    prop: HandPropKind,
    sideSign: -1 | 1,
    seed: number
  ): { restArmX: number; restArmZ: number; restForearmX: number } => {
    if (prop === 'none') {
      return { restArmX: 0, restArmZ: 0, restForearmX: -0.14 };
    }

    if (prop === 'grocery_bag') {
      const bagHex = bagPalette[seed % bagPalette.length];
      const bx = sideSign * 0.035;
      parts.push(
        {
          geo: flareCyl155,
          hex: bagHex,
          pos: [bx, -0.32, 0.02],
          scale: [0.072, 0.25, 0.125],
        },
        {
          geo: softSphere,
          hex: bagHex,
          pos: [bx, -0.43, 0.02],
          scale: [0.068, 0.035, 0.118],
        },
        {
          geo: handleArchTorus,
          hex: bagHex,
          pos: [bx, -0.195, 0.02],
          rot: [0, Math.PI / 2, 0],
          scale: [0.052, 0.062, 0.052],
        },
        {
          geo: slimCapsule,
          hex: 0xd97706,
          pos: [bx, -0.16, 0.055],
          rot: [0.28, 0, 0.08],
          scale: [0.085, 0.19, 0.085],
        },
        {
          geo: softSphere,
          hex: 0x22c55e,
          pos: [bx, -0.18, -0.028],
          scale: [0.048, 0.052, 0.048],
        }
      );
      return { restArmX: -0.05, restArmZ: sideSign * 0.08, restForearmX: -0.22 };
    }

    if (prop === 'handbag') {
      const purseHex =
        seed % 3 === 0 ? 0x18181b : jacketPalette[(seed + 4) % jacketPalette.length];
      const px = sideSign * 0.042;
      parts.push(
        {
          geo: unitCapsule,
          hex: purseHex,
          pos: [px, -0.26, 0.02],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.12, 0.22, 0.24],
        },
        {
          geo: handleArchTorus,
          hex: 0xd4af37,
          pos: [px, -0.175, 0.02],
          rot: [0, Math.PI / 2, 0],
          scale: [0.048, 0.065, 0.048],
        }
      );
      return { restArmX: -0.06, restArmZ: sideSign * 0.08, restForearmX: -0.34 };
    }

    if (prop === 'coffee') {
      const cupHex = bagPalette[(seed + 2) % bagPalette.length];
      const cx = -sideSign * 0.028;
      // Natural elbow bend (-0.94 rad) brings hand to chest height while cup stays upright!
      parts.push(
        {
          geo: taperCyl72,
          hex: cupHex,
          pos: [cx, -0.185, 0.064],
          rot: [1.14, 0, 0],
          scale: [0.036, 0.105, 0.036],
        },
        {
          geo: unitCyl,
          hex: 0xf8fafc,
          pos: [cx, -0.162, 0.114],
          rot: [1.14, 0, 0],
          scale: [0.039, 0.018, 0.039],
        }
      );
      return { restArmX: -0.2, restArmZ: -sideSign * 0.13, restForearmX: -0.94 };
    }

    if (prop === 'phone') {
      parts.push({
        geo: unitCapsule,
        hex: 0x7dd3fc,
        pos: [-sideSign * 0.035, -0.175, 0.072],
        rot: [0.82, 0, 0],
        scale: [0.075, 0.11, 0.025],
      });
      return { restArmX: -0.24, restArmZ: -sideSign * 0.16, restForearmX: -0.98 };
    }

    if (prop === 'baton') {
      parts.push(
        {
          geo: unitCyl,
          hex: 0x111827,
          pos: [0, -0.2, 0.05],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.016, 0.11, 0.016],
        },
        {
          geo: unitCyl,
          hex: 0xef4444,
          pos: [0, -0.2, 0.19],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.018, 0.2, 0.018],
        }
      );
      return { restArmX: -0.08, restArmZ: 0.05, restForearmX: -0.26 };
    }

    if (prop === 'boombox') {
      const bx = sideSign * 0.11;
      parts.push(
        {
          geo: unitCapsule,
          hex: 0x18181b,
          pos: [bx, -0.145, 0.06],
          rot: [0, 0, Math.PI / 2],
          scale: [0.28, 0.42, 0.25],
        },
        {
          geo: unitCyl,
          hex: 0xe2e8f0,
          pos: [bx - 0.1, -0.145, 0.135],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.058, 0.02, 0.058],
        },
        {
          geo: unitCyl,
          hex: 0xe2e8f0,
          pos: [bx + 0.1, -0.145, 0.135],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.058, 0.02, 0.058],
        },
        {
          geo: handleArchTorus,
          hex: 0x94a3b8,
          pos: [bx, -0.055, 0.06],
          scale: [0.11, 0.055, 0.08],
        }
      );
      return { restArmX: -0.26, restArmZ: sideSign * 0.14, restForearmX: -1.04 };
    }

    if (prop === 'hotdog') {
      parts.push(
        {
          geo: unitCapsule,
          hex: 0xd97706,
          pos: [0, -0.205, 0.065],
          rot: [0, 0, Math.PI / 2],
          scale: [0.095, 0.19, 0.085],
        },
        {
          geo: slimCapsule,
          hex: 0x9a3412,
          pos: [0, -0.192, 0.072],
          rot: [0, 0, Math.PI / 2],
          scale: [0.065, 0.22, 0.065],
        },
        {
          geo: slimCapsule,
          hex: 0xfacc15,
          pos: [0, -0.182, 0.076],
          rot: [0, 0, Math.PI / 2],
          scale: [0.028, 0.18, 0.028],
        }
      );
      return { restArmX: -0.44, restArmZ: sideSign * 0.12, restForearmX: -1.1 };
    }

    if (prop === 'soda_can') {
      const canHex = seed % 3 === 0 ? 0xef4444 : seed % 3 === 1 ? 0x0284c7 : 0x10b981;
      parts.push(
        {
          geo: unitCyl,
          hex: canHex,
          pos: [0, -0.2, 0.062],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.034, 0.125, 0.034],
        },
        {
          geo: unitCyl,
          hex: 0xe2e8f0,
          pos: [0, -0.2, 0.126],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.032, 0.012, 0.032],
        }
      );
      return { restArmX: -0.38, restArmZ: sideSign * 0.1, restForearmX: -1.04 };
    }

    if (prop === 'tennis_racket') {
      parts.push(
        {
          geo: unitCyl,
          hex: 0x1e293b,
          pos: [0, -0.21, 0.06],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.014, 0.18, 0.014],
        },
        {
          geo: unitCyl,
          hex: 0x38bdf8,
          pos: [0, -0.21, 0.2],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.011, 0.16, 0.011],
        },
        {
          geo: waistTorus,
          hex: 0xfacc15,
          pos: [0, -0.21, 0.42],
          scale: [0.115, 0.09, 0.22],
        },
        {
          geo: softSphere,
          hex: 0xe2e8f0,
          pos: [0, -0.21, 0.42],
          scale: [0.1, 0.006, 0.145],
        }
      );
      return { restArmX: -0.32, restArmZ: sideSign * -0.16, restForearmX: -0.68 };
    }

    if (prop === 'pingpong_paddle') {
      parts.push(
        {
          geo: unitCyl,
          hex: 0x92400e,
          pos: [0, -0.205, 0.055],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.013, 0.11, 0.013],
        },
        {
          geo: softSphere,
          hex: 0xdc2626,
          pos: [0, -0.205, 0.165],
          scale: [0.078, 0.012, 0.088],
        }
      );
      return { restArmX: -0.42, restArmZ: sideSign * -0.1, restForearmX: -0.9 };
    }

    if (prop === 'cotton_candy') {
      const flossHex = seed % 2 === 0 ? 0xf472b6 : 0x38bdf8;
      parts.push(
        {
          geo: unitCone,
          hex: 0xfef3c7,
          pos: [0, -0.18, 0.08],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.022, 0.22, 0.022],
        },
        {
          geo: softSphere,
          hex: flossHex,
          pos: [0, -0.17, 0.23],
          scale: [0.095, 0.095, 0.125],
        },
        {
          geo: softSphere,
          hex: flossHex,
          pos: [0, -0.16, 0.31],
          scale: [0.072, 0.072, 0.085],
        }
      );
      return { restArmX: -0.46, restArmZ: sideSign * 0.08, restForearmX: -1.06 };
    }

    if (prop === 'garden_shears') {
      // Static handle collar at wrist; articulated blades are mounted cleanly on shearPivotL / shearPivotR
      parts.push({
        geo: unitCyl,
        hex: 0x334155,
        pos: [0, -0.21, 0.02],
        rot: [0, 0, Math.PI / 2],
        scale: [0.022, 0.055, 0.022],
      });
      return { restArmX: -0.88, restArmZ: sideSign * -0.05, restForearmX: -0.48 };
    }

    if (prop === 'broom') {
      return { restArmX: -0.46, restArmZ: sideSign * -0.08, restForearmX: -0.68 };
    }

    if (prop === 'trash_bag') {
      parts.push(
        {
          geo: softSphere,
          hex: 0x1e293b,
          pos: [0, -0.34, 0.08],
          scale: [0.16, 0.21, 0.16],
        },
        {
          geo: unitCone,
          hex: 0x334155,
          pos: [0, -0.16, 0.08],
          scale: [0.055, 0.09, 0.055],
        }
      );
      return { restArmX: -0.22, restArmZ: sideSign * 0.12, restForearmX: -0.48 };
    }

    if (prop === 'chalk_piece') {
      const chalkHex = seed % 3 === 0 ? 0xfacc15 : seed % 3 === 1 ? 0x38bdf8 : 0xf472b6;
      parts.push({
        geo: taperCyl82,
        hex: chalkHex,
        pos: [0, -0.19, 0.06],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.016, 0.08, 0.016],
      });
      return { restArmX: -0.65, restArmZ: sideSign * 0.08, restForearmX: -0.85 };
    }

    if (prop === 'lunch_sandwich') {
      parts.push(
        {
          geo: unitBox,
          hex: 0xfde047,
          pos: [0, -0.18, 0.07],
          rot: [0.45, 0, 0],
          scale: [0.075, 0.045, 0.075],
        },
        {
          geo: unitBox,
          hex: 0x22c55e,
          pos: [0, -0.18, 0.075],
          rot: [0.45, 0, 0],
          scale: [0.082, 0.015, 0.082],
        },
        {
          geo: unitBox,
          hex: 0xef4444,
          pos: [0, -0.18, 0.065],
          rot: [0.45, 0, 0],
          scale: [0.072, 0.012, 0.072],
        }
      );
      return { restArmX: -0.42, restArmZ: sideSign * 0.12, restForearmX: -1.05 };
    }

    if (prop === 'walking_cane') {
      parts.push(
        {
          geo: unitCyl,
          hex: 0x5c2d16, // polished dark mahogany
          pos: [0, -0.22, 0.22],
          rot: [0.65, 0, 0],
          scale: [0.016, 0.88, 0.016],
        },
        {
          geo: waistTorus,
          hex: 0xca8a04, // brass / golden curved handle
          pos: [0, -0.19, 0.04],
          rot: [0, Math.PI / 2, 0],
          scale: [0.042, 0.042, 0.042],
        },
        {
          geo: unitCyl,
          hex: 0x18181b, // rubber bottom tip
          pos: [0, -0.52, 0.45],
          rot: [0.65, 0, 0],
          scale: [0.02, 0.06, 0.02],
        }
      );
      return { restArmX: -0.26, restArmZ: sideSign * 0.08, restForearmX: -0.42 };
    }

    if (prop === 'school_satchel') {
      const bagCol = jacketPalette[(seed + 3) % jacketPalette.length];
      parts.push(
        {
          geo: unitBox,
          hex: bagCol,
          pos: [0, -0.29, 0.06],
          rot: [0, 0, 0],
          scale: [0.12, 0.22, 0.18],
        },
        {
          geo: unitBox,
          hex: 0x1e293b,
          pos: [0, -0.26, 0.06],
          rot: [0, 0, 0],
          scale: [0.125, 0.08, 0.185],
        },
        {
          geo: unitBox,
          hex: 0xfacc15,
          pos: [0, -0.29, 0.155],
          rot: [0, 0, 0],
          scale: [0.08, 0.03, 0.015],
        }
      );
      return { restArmX: -0.08, restArmZ: sideSign * 0.06, restForearmX: -0.18 };
    }

    if (prop === 'acoustic_guitar') {
      // Unmistakable Dreadnought Acoustic Guitar: figure-8 spruce top + mahogany sides + sound-hole rosette + bridge + neck + headstock/pegs
      parts.push(
        // Mahogany back/ribs thickness
        {
          geo: unitCyl,
          hex: 0x7c2d12,
          pos: [0, -0.17, 0.165],
          rot: [Math.PI / 2, 0, -sideSign * 0.25],
          scale: [0.165, 0.085, 0.205],
        },
        {
          geo: unitCyl,
          hex: 0x7c2d12,
          pos: [sideSign * 0.055, -0.02, 0.165],
          rot: [Math.PI / 2, 0, -sideSign * 0.25],
          scale: [0.132, 0.082, 0.155],
        },
        // Warm Sitka spruce soundboard (front face)
        {
          geo: unitCyl,
          hex: 0xeab308,
          pos: [0, -0.17, 0.195],
          rot: [Math.PI / 2, 0, -sideSign * 0.25],
          scale: [0.152, 0.032, 0.192],
        },
        {
          geo: unitCyl,
          hex: 0xeab308,
          pos: [sideSign * 0.055, -0.02, 0.195],
          rot: [Math.PI / 2, 0, -sideSign * 0.25],
          scale: [0.12, 0.032, 0.145],
        },
        // Black tortoise pickguard & dark rosewood bridge
        {
          geo: unitBox,
          hex: 0x27120b,
          pos: [0, -0.22, 0.214],
          rot: [0, 0, -sideSign * 0.25],
          scale: [0.14, 0.036, 0.018],
        },
        // Dark round soundhole + cream rosette ring
        {
          geo: unitCyl,
          hex: 0xfef3c7,
          pos: [sideSign * 0.025, -0.09, 0.212],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.068, 0.012, 0.068],
        },
        {
          geo: unitCyl,
          hex: 0x09090b,
          pos: [sideSign * 0.025, -0.09, 0.216],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.056, 0.014, 0.056],
        },
        // Rosewood fretboard neck angled across chest toward left fretting hand
        {
          geo: unitBox,
          hex: 0x451a03,
          pos: [sideSign * 0.19, 0.19, 0.175],
          rot: [0, 0, -sideSign * 0.56],
          scale: [0.048, 0.48, 0.026],
        },
        // Headstock + chrome tuning pegs
        {
          geo: unitBox,
          hex: 0x18181b,
          pos: [sideSign * 0.32, 0.42, 0.17],
          rot: [0, 0, -sideSign * 0.56],
          scale: [0.072, 0.13, 0.026],
        },
        {
          geo: unitBox,
          hex: 0xe2e8f0,
          pos: [sideSign * 0.34, 0.44, 0.17],
          rot: [0, 0, -sideSign * 0.56],
          scale: [0.095, 0.075, 0.012],
        }
      );
      return { restArmX: -0.68, restArmZ: sideSign * -0.18, restForearmX: -0.92 };
    }

    if (prop === 'accordion') {
      // Classic Russian/French Street Accordion: pleated white/black bellows + crimson treble & bass housings + pearl keys!
      parts.push(
        {
          geo: unitBox,
          hex: 0x18181b,
          pos: [0, -0.08, 0.2],
          scale: [0.22, 0.3, 0.16],
        },
        // Bellows pleats highlights
        {
          geo: unitBox,
          hex: 0xf8fafc,
          pos: [-0.04, -0.08, 0.205],
          scale: [0.018, 0.29, 0.165],
        },
        {
          geo: unitBox,
          hex: 0xf8fafc,
          pos: [0, -0.08, 0.205],
          scale: [0.018, 0.29, 0.165],
        },
        {
          geo: unitBox,
          hex: 0xf8fafc,
          pos: [0.04, -0.08, 0.205],
          scale: [0.018, 0.29, 0.165],
        },
        // Crimson treble & bass endboxes
        {
          geo: unitBox,
          hex: 0xbe123c,
          pos: [-0.145, -0.08, 0.2],
          scale: [0.08, 0.33, 0.18],
        },
        {
          geo: unitBox,
          hex: 0xbe123c,
          pos: [0.145, -0.08, 0.2],
          scale: [0.08, 0.33, 0.18],
        },
        // Ivory piano keyboard strip on treble side
        {
          geo: unitBox,
          hex: 0xfefce8,
          pos: [0.175, -0.08, 0.24],
          scale: [0.03, 0.28, 0.06],
        }
      );
      return { restArmX: -0.62, restArmZ: sideSign * -0.12, restForearmX: -0.95 };
    }

    if (prop === 'mic_handheld') {
      parts.push(
        {
          geo: unitCyl,
          hex: 0x18181b,
          pos: [0, -0.19, 0.065],
          rot: [1.1, 0, 0],
          scale: [0.018, 0.15, 0.018],
        },
        {
          geo: unitSphere,
          hex: 0xe2e8f0,
          pos: [0, -0.15, 0.13],
          scale: [0.036, 0.036, 0.036],
        }
      );
      return { restArmX: -0.58, restArmZ: -sideSign * 0.12, restForearmX: -1.18 };
    }

    if (prop === 'violin') {
      parts.push(
        {
          geo: softSphere,
          hex: 0x92400e,
          pos: [0, -0.16, 0.15],
          scale: [0.12, 0.22, 0.06],
        },
        {
          geo: unitBox,
          hex: 0x451a03,
          pos: [sideSign * 0.12, 0.12, 0.14],
          rot: [0, 0, -sideSign * 0.35],
          scale: [0.025, 0.32, 0.02],
        }
      );
      return { restArmX: -0.58, restArmZ: sideSign * -0.18, restForearmX: -0.78 };
    }

    if (prop === 'rolling_luggage') {
      const casePalette = [0x1e293b, 0x0f766e, 0x9f1239, 0x1d4ed8, 0x475569];
      const caseHex = casePalette[seed % casePalette.length];
      const bx = sideSign * 0.095;
      parts.push(
        // Telescoping handle extending from hand grip back-down to wheeled suitcase
        {
          geo: unitCyl,
          hex: 0xcbd5e1,
          pos: [bx, -0.34, -0.09],
          rot: [-0.52, 0, 0],
          scale: [0.012, 0.34, 0.012],
        },
        {
          geo: unitBox,
          hex: 0x0f172a,
          pos: [bx, -0.21, -0.01],
          rot: [-0.52, 0, 0],
          scale: [0.056, 0.022, 0.026],
        },
        // Hard-shell rolling luggage body tilted slightly behind traveler
        {
          geo: unitBox,
          hex: caseHex,
          pos: [bx, -0.59, -0.22],
          rot: [-0.26, 0, 0],
          scale: [0.16, 0.36, 0.25],
        },
        // Accent rib & front zip pocket
        {
          geo: unitBox,
          hex: 0x090d16,
          pos: [bx, -0.59, -0.22],
          rot: [-0.26, 0, 0],
          scale: [0.168, 0.04, 0.256],
        },
        // Two heavy-duty rubber spinner wheels
        {
          geo: unitCyl,
          hex: 0x090d16,
          pos: [bx - 0.058, -0.78, -0.26],
          rot: [0, 0, Math.PI / 2],
          scale: [0.042, 0.024, 0.042],
        },
        {
          geo: unitCyl,
          hex: 0x090d16,
          pos: [bx + 0.058, -0.78, -0.26],
          rot: [0, 0, Math.PI / 2],
          scale: [0.042, 0.024, 0.042],
        }
      );
      return { restArmX: 0.16, restArmZ: sideSign * 0.09, restForearmX: -0.05 };
    }

    if (prop === 'spatula') {
      parts.push(
        {
          geo: unitCyl,
          hex: 0x0f172a,
          pos: [0, -0.2, 0.06],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.015, 0.11, 0.015],
        },
        {
          geo: unitCyl,
          hex: 0xe2e8f0,
          pos: [0, -0.2, 0.17],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.009, 0.14, 0.009],
        },
        {
          geo: unitBox,
          hex: 0xcbd5e1,
          pos: [0, -0.2, 0.27],
          scale: [0.075, 0.012, 0.11],
        }
      );
      return { restArmX: -0.45, restArmZ: sideSign * 0.08, restForearmX: -0.92 };
    }

    if (prop === 'ice_cream') {
      const scoopHex = seed % 2 === 0 ? 0xf9a8d4 : 0xfef3c7;
      parts.push(
        {
          geo: unitCone,
          hex: 0xd97706,
          pos: [0, -0.22, 0.07],
          rot: [Math.PI - 0.25, 0, 0],
          scale: [0.036, 0.11, 0.036],
        },
        {
          geo: unitSphere,
          hex: scoopHex,
          pos: [0, -0.155, 0.088],
          scale: [0.042, 0.042, 0.042],
        },
        {
          geo: unitSphere,
          hex: 0xfffbeb,
          pos: [0, -0.125, 0.092],
          scale: [0.028, 0.028, 0.028],
        }
      );
      return { restArmX: -0.38, restArmZ: sideSign * 0.08, restForearmX: -0.86 };
    }

    return { restArmX: 0, restArmZ: 0, restForearmX: -0.14 };
  };

  const createDetailedCharacter = (opts: CharacterBuildOptions): ArticulatedHuman => {
    const {
      kind,
      seed,
      leftProp = 'none',
      rightProp = 'none',
      seated = false,
      forceBlackDress = false,
      hasBackpack = false,
    } = opts;

    const g = new THREE.Group();
    const isFemale = kind === 'female' || kind === 'child_girl' || kind === 'elderly_woman';
    const isChild = kind === 'child_girl' || kind === 'child_boy' || kind === 'school_child';
    const isPolice = kind === 'police';
    const isParamedic = kind === 'paramedic';
    const isRapper = kind === 'rapper';
    const isBuilder = kind === 'builder';
    const isStudent = kind === 'student';
    const isElderly = kind === 'elderly_woman' || kind === 'elderly_man';
    const isSchoolChild = kind === 'school_child';
    const isMusician = kind === 'musician';
    const isChef = kind === 'chef';

    const wantsBackpack = hasBackpack || isStudent || isSchoolChild;

    const skinHex = skinPalette[seed % skinPalette.length];
    const hairHex = isElderly
      ? (seed % 2 === 0 ? 0xcbd5e1 : 0x94a3b8)
      : hairPalette[(seed * 3 + 1) % hairPalette.length];
    const irisHex = irisPalette[(seed * 5 + 2) % irisPalette.length];
    const browHex = isElderly ? 0x94a3b8 : hairHex === 0xcbd5e1 ? 0x64748b : hairHex;
    const lipHex = 0xc06c64;

    const wearsDress =
      forceBlackDress ||
      kind === 'child_girl' ||
      (kind === 'female' && seed % 5 < 3) ||
      (kind === 'elderly_woman' && seed % 3 === 0);
    const wearsCoat = !wearsDress && !isChef && (kind === 'female' || isElderly) && seed % 2 === 0;

    const topHex = forceBlackDress
      ? 0x11131a
      : isChef
        ? 0xf8fafc
        : isPolice
          ? 0x0f1f3d
          : isParamedic
            ? 0xdc2626
            : isBuilder
              ? 0xea580c
              : kind === 'child_girl'
                ? childDressPalette[seed % childDressPalette.length]
                : wearsDress
                  ? femaleDressPalette[seed % femaleDressPalette.length]
                  : isChild
                    ? jacketPalette[(seed * 5 + 3) % jacketPalette.length]
                    : isRapper
                      ? jacketPalette[[0, 4, 5, 10, 2][seed % 5]]
                      : jacketPalette[seed % jacketPalette.length];

    const dressSkirtHex = forceBlackDress
      ? 0x11131a
      : kind === 'child_girl'
        ? topHex
        : seed % 3 === 0 && topHex !== 0x11131a
          ? 0x11131a
          : topHex;

    const botHex = isChef
      ? 0x1e293b
      : isPolice
        ? 0x0f1f3d
        : isParamedic
          ? 0x0f172a
          : isBuilder
            ? 0x1e293b
            : isRapper
              ? trousersPalette[seed % 3 === 0 ? 4 : 1]
              : trousersPalette[(seed * 3) % trousersPalette.length];

    const shoeHex =
      forceBlackDress || (wearsDress && kind === 'female')
        ? 0x141418
        : isPolice || isParamedic
          ? 0x141418
          : isBuilder
            ? 0xd97706
            : isRapper
              ? shoePalette[seed % 2 === 0 ? 0 : 3]
              : shoePalette[seed % shoePalette.length];

    const yShift = seated ? -0.36 : 0;
    const zTorso = seated ? 0.02 : 0;

    /* --- 1. Sculpted Organic Torso, Bust/Chest, Waist & Conical Dress/Coat --- */
    const torsoKey = `torso:${kind}:${skinHex}:${topHex}:${dressSkirtHex}:${botHex}:${wearsDress ? 1 : 0}:${wearsCoat ? 1 : 0}:${seated ? 1 : 0}:${seed % 4 === 0 ? 1 : 0}`;
    const torsoGeo = getOrBakeParts(torsoKey, () => {
      const torsoParts: ColoredPartSpec[] = [];

      torsoParts.push({
        geo: taperCyl82,
        hex: skinHex,
        pos: [0, 1.39 + yShift, zTorso + 0.006],
        scale: [isFemale ? 0.042 : 0.05, 0.11, isFemale ? 0.042 : 0.05],
      });

      if (isFemale) {
        torsoParts.push(
          {
            geo: taperCyl72,
            hex: topHex,
            pos: [0, 1.21 + yShift, zTorso],
            scale: [0.132, 0.22, 0.098],
          },
          {
            geo: softSphere,
            hex: topHex,
            pos: [-0.048, 1.21 + yShift, zTorso + 0.056],
            scale: [0.056, 0.058, 0.052],
          },
          {
            geo: softSphere,
            hex: topHex,
            pos: [0.048, 1.21 + yShift, zTorso + 0.056],
            scale: [0.056, 0.058, 0.052],
          },
          {
            geo: softSphere,
            hex: skinHex,
            pos: [0, 1.32 + yShift, zTorso + 0.022],
            scale: [0.058, 0.032, 0.046],
          },
          {
            geo: softSphere,
            hex: wearsDress && topHex === 0x11131a && !isChild ? skinHex : topHex,
            pos: [-0.145, 1.29 + yShift, zTorso],
            scale: [0.052, 0.052, 0.05],
          },
          {
            geo: softSphere,
            hex: wearsDress && topHex === 0x11131a && !isChild ? skinHex : topHex,
            pos: [0.145, 1.29 + yShift, zTorso],
            scale: [0.052, 0.052, 0.05],
          },
          {
            geo: unitCyl,
            hex: topHex,
            pos: [0, 1.05 + yShift, zTorso],
            scale: [0.098, 0.14, 0.078],
          }
        );

        if (wearsDress) {
          const beltHex = dressSkirtHex === 0x11131a ? 0xd4af37 : 0x18181b;
          torsoParts.push(
            {
              geo: waistTorus,
              hex: beltHex,
              pos: [0, 1.02 + yShift, zTorso],
              rot: [Math.PI / 2, 0, 0],
              scale: [0.102, 0.08, 0.09],
            },
            {
              geo: unitCone,
              hex: dressSkirtHex,
              pos: [0, 0.84 + yShift, seated ? 0.08 : 0],
              scale: [0.245, 0.44, 0.215],
            },
            {
              geo: flareCyl155,
              hex: dressSkirtHex,
              pos: [0, 0.67 + yShift, seated ? 0.1 : 0],
              scale: [0.248, 0.09, 0.22],
            }
          );
        } else if (wearsCoat) {
          torsoParts.push(
            {
              geo: waistTorus,
              hex: 0x18181b,
              pos: [0, 1.02 + yShift, zTorso],
              rot: [Math.PI / 2, 0, 0],
              scale: [0.11, 0.086, 0.095],
            },
            {
              geo: flareCyl155,
              hex: topHex,
              pos: [0, 0.87 + yShift, zTorso],
              scale: [0.21, 0.34, 0.175],
            }
          );
        } else {
          torsoParts.push({
            geo: unitSphere,
            hex: botHex,
            pos: [0, 0.91 + yShift, zTorso],
            scale: [0.136, 0.105, 0.102],
          });
        }
      } else if (isRapper) {
        torsoParts.push(
          {
            geo: unitSphere,
            hex: topHex,
            pos: [0, 1.25 + yShift, zTorso],
            scale: [0.195, 0.135, 0.142],
          },
          {
            geo: unitSphere,
            hex: topHex,
            pos: [0, 1.09 + yShift, zTorso],
            scale: [0.185, 0.13, 0.138],
          },
          {
            geo: unitSphere,
            hex: botHex,
            pos: [0, 0.91 + yShift, zTorso],
            scale: [0.155, 0.11, 0.12],
          },
          {
            geo: waistTorus,
            hex: topHex,
            pos: [0, 1.37 + yShift, zTorso - 0.03],
            rot: [Math.PI / 2 - 0.25, 0, 0],
            scale: [0.118, 0.105, 0.16],
          },
          {
            geo: waistTorus,
            hex: 0xfacc15,
            pos: [0, 1.27 + yShift, zTorso + 0.105],
            rot: [0.42, 0, 0],
            scale: [0.088, 0.095, 0.085],
          },
          {
            geo: unitCyl,
            hex: 0xfacc15,
            pos: [0, 1.16 + yShift, zTorso + 0.135],
            rot: [Math.PI / 2, 0, 0],
            scale: [0.034, 0.014, 0.034],
          }
        );
      } else {
        torsoParts.push(
          {
            geo: taperCyl82,
            hex: topHex,
            pos: [0, 1.21 + yShift, zTorso],
            scale: [0.172, 0.25, 0.118],
          },
          {
            geo: unitCapsule,
            hex: topHex,
            pos: [0, 1.3 + yShift, zTorso],
            rot: [0, 0, Math.PI / 2],
            scale: [0.185, 0.34, 0.175],
          },
          {
            geo: unitCyl,
            hex: topHex,
            pos: [0, 1.03 + yShift, zTorso],
            scale: [0.138, 0.18, 0.104],
          },
          {
            geo: unitSphere,
            hex: botHex,
            pos: [0, 0.89 + yShift, zTorso],
            scale: [0.144, 0.105, 0.106],
          }
        );

        if (isPolice) {
          torsoParts.push(
            {
              geo: unitCyl,
              hex: 0xa3e635,
              pos: [0, 1.18 + yShift, zTorso],
              scale: [0.174, 0.072, 0.121],
            },
            {
              geo: waistTorus,
              hex: 0x090d16,
              pos: [0, 0.94 + yShift, zTorso],
              rot: [Math.PI / 2, 0, 0],
              scale: [0.14, 0.108, 0.11],
            },
            {
              geo: unitCyl,
              hex: 0xfacc15,
              pos: [-0.078, 1.26 + yShift, zTorso + 0.115],
              rot: [Math.PI / 2, 0, 0],
              scale: [0.022, 0.012, 0.026],
            }
          );
        } else if (isParamedic) {
          // High-visibility white & lime EMS reflective bands + medical badge on paramedic jacket
          torsoParts.push(
            {
              geo: unitCyl,
              hex: 0xf8fafc,
              pos: [0, 1.21 + yShift, zTorso],
              scale: [0.175, 0.068, 0.122],
            },
            {
              geo: unitCyl,
              hex: 0xa3e635,
              pos: [0, 1.06 + yShift, zTorso],
              scale: [0.145, 0.042, 0.11],
            },
            {
              geo: unitCyl,
              hex: 0x38bdf8,
              pos: [0.075, 1.27 + yShift, zTorso + 0.116],
              rot: [Math.PI / 2, 0, 0],
              scale: [0.025, 0.012, 0.025],
            }
          );
        } else if (isBuilder) {
          // Fluorescent orange high-vis roadwork vest + silver retroreflective cross & waist bands
          torsoParts.push(
            {
              geo: unitCyl,
              hex: 0xea580c,
              pos: [0, 1.2 + yShift, zTorso],
              scale: [0.176, 0.22, 0.122],
            },
            {
              geo: unitCyl,
              hex: 0xf8fafc,
              pos: [0, 1.25 + yShift, zTorso],
              scale: [0.178, 0.038, 0.124],
            },
            {
              geo: unitCyl,
              hex: 0xf8fafc,
              pos: [0, 1.1 + yShift, zTorso],
              scale: [0.154, 0.035, 0.112],
            },
            {
              geo: unitBox,
              hex: 0x334155,
              pos: [0, 0.94 + yShift, zTorso],
              scale: [0.16, 0.05, 0.12],
            }
          );
        } else if (isChef) {
          // Crisp crimson bistro apron + double-breasted buttons & collar scarf on white chef tunic
          torsoParts.push(
            {
              geo: unitBox,
              hex: 0xb91c1c,
              pos: [0, 0.98 + yShift, zTorso + 0.085],
              scale: [0.23, 0.36, 0.075],
            },
            {
              geo: unitBox,
              hex: 0xfacc15,
              pos: [0, 1.13 + yShift, zTorso + 0.125],
              scale: [0.15, 0.032, 0.015],
            },
            {
              geo: waistTorus,
              hex: 0xb91c1c,
              pos: [0, 1.38 + yShift, zTorso + 0.008],
              rot: [Math.PI / 2, 0, 0],
              scale: [0.068, 0.068, 0.04],
            }
          );
        } else if (!seated && (wantsBackpack || seed % 3 === 0)) {
          const packHex = isSchoolChild
            ? childDressPalette[(seed * 2 + 1) % childDressPalette.length]
            : isChild
              ? jacketPalette[(seed + 2) % jacketPalette.length]
              : isStudent
                ? [0x0284c7, 0x1e293b, 0xbe123c, 0x059669, 0x7c3aed][seed % 5]
                : 0x1e293b;
          torsoParts.push({
            geo: unitCapsule,
            hex: packHex,
            pos: [0, 1.15 + yShift, zTorso - 0.145],
            scale: [0.26, 0.3, 0.16],
          });
          // Outer front zipper pocket
          torsoParts.push({
            geo: unitBox,
            hex: isSchoolChild ? 0xfacc15 : 0x0f172a,
            pos: [0, 1.08 + yShift, zTorso - 0.22],
            scale: [0.18, 0.14, 0.06],
          });
          // Shoulder straps looping around shoulders
          torsoParts.push(
            {
              geo: waistTorus,
              hex: 0x18181b,
              pos: [-0.075, 1.22 + yShift, zTorso - 0.02],
              rot: [0, Math.PI / 2, 0],
              scale: [0.09, 0.07, 0.035],
            },
            {
              geo: waistTorus,
              hex: 0x18181b,
              pos: [0.075, 1.22 + yShift, zTorso - 0.02],
              rot: [0, Math.PI / 2, 0],
              scale: [0.09, 0.07, 0.035],
            }
          );
        }
      }
      return torsoParts;
    });
    g.add(new THREE.Mesh(torsoGeo, humanVertexMat));

    /* --- 2. Sculpted Oval Head, 3-Layer Expressive Eyes, Eyebrows & Non-Occluding Hairstyles --- */
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.49 + yShift, zTorso);
    if (isChild) {
      headGroup.scale.setScalar(1.12);
    }

    const headStyleIdx = forceBlackDress ? 1 : seed % 4;
    const headKey = `head:${kind}:${skinHex}:${hairHex}:${irisHex}:${headStyleIdx}:${rightProp === 'boombox' ? 1 : 0}`;
    const headMergedGeo = getOrBakeParts(headKey, () => {
      const eyeX = isFemale ? 0.0335 : 0.034;
      const eyeZ = isFemale ? 0.0825 : 0.0835;
      const earX = isFemale ? 0.085 : 0.089;
      const headParts: ColoredPartSpec[] = [
        // Continuous sculpted anatomical head (cheekbones, brow ridge, orbital sockets, nose, philtrum, jawline & chin)
        {
          geo: isFemale ? sculptedFemaleHead : sculptedMaleHead,
          hex: skinHex,
          pos: [0, 0, 0],
        },
        // Snug ears tucked cleanly behind temples
        {
          geo: softSphere,
          hex: skinHex,
          pos: [-earX, -0.002, -0.008],
          rot: [0, -0.2, 0],
          scale: [0.012, 0.025, 0.018],
        },
        {
          geo: softSphere,
          hex: skinHex,
          pos: [earX, -0.002, -0.008],
          rot: [0, 0.2, 0],
          scale: [0.012, 0.025, 0.018],
        },
        // 3-Layer Anatomical Eyes tucked cleanly inside sculpted orbital hollows
        {
          geo: softSphere,
          hex: 0xf4f6f9,
          pos: [-eyeX, 0.018, eyeZ],
          rot: [0, -0.18, 0],
          scale: [0.0145, 0.0098, 0.0085],
        },
        {
          geo: softSphere,
          hex: 0xf4f6f9,
          pos: [eyeX, 0.018, eyeZ],
          rot: [0, 0.18, 0],
          scale: [0.0145, 0.0098, 0.0085],
        },
        {
          geo: softSphere,
          hex: irisHex,
          pos: [-eyeX, 0.018, eyeZ + 0.0046],
          scale: [0.0082, 0.0085, 0.0056],
        },
        {
          geo: softSphere,
          hex: irisHex,
          pos: [eyeX, 0.018, eyeZ + 0.0046],
          scale: [0.0082, 0.0085, 0.0056],
        },
        {
          geo: softSphere,
          hex: 0x090d16,
          pos: [-eyeX, 0.018, eyeZ + 0.0074],
          scale: [0.0045, 0.0048, 0.0044],
        },
        {
          geo: softSphere,
          hex: 0x090d16,
          pos: [eyeX, 0.018, eyeZ + 0.0074],
          scale: [0.0045, 0.0048, 0.0044],
        },
        // Upper lash line framing eye cleanly
        {
          geo: softSphere,
          hex: isFemale ? 0x11131a : browHex,
          pos: [-eyeX, 0.0245, eyeZ + 0.0038],
          rot: [0, -0.18, -0.05],
          scale: [0.0148, 0.0026, 0.0062],
        },
        {
          geo: softSphere,
          hex: isFemale ? 0x11131a : browHex,
          pos: [eyeX, 0.0245, eyeZ + 0.0038],
          rot: [0, 0.18, 0.05],
          scale: [0.0148, 0.0026, 0.0062],
        },
        // Sculpted eyebrows along supraorbital ridge
        {
          geo: softSphere,
          hex: browHex,
          pos: [-0.0345, 0.0365, 0.0925],
          rot: [0, -0.18, 0.06],
          scale: [0.0175, 0.0035, 0.0058],
        },
        {
          geo: softSphere,
          hex: browHex,
          pos: [0.0345, 0.0365, 0.0925],
          rot: [0, 0.18, -0.06],
          scale: [0.0175, 0.0035, 0.0058],
        },
        // Refined upper & lower lip color accents aligned to sculpted mouth
        {
          geo: softSphere,
          hex: isFemale ? lipHex : 0xc07e70,
          pos: [0, -0.0365, 0.0875],
          scale: [0.0175, 0.0038, 0.009],
        },
        {
          geo: softSphere,
          hex: isFemale ? lipHex : 0xc98a7c,
          pos: [0, -0.0468, 0.087],
          scale: [0.0145, 0.0042, 0.009],
        },
      ];

      if (isPolice) {
        // Peaked Police Cap ("фуражка") — visor sits cleanly at y = 0.055 above eyebrows & eyes!
        headParts.push(
          {
            geo: hairCrownDome,
            hex: 0x0f1f3d,
            pos: [0, 0.028, -0.008],
            rot: [-0.22, 0, 0],
            scale: [0.104, 0.108, 0.11],
          },
          {
            geo: flareCyl155,
            hex: 0x0f1f3d,
            pos: [0, 0.094, 0.006],
            rot: [Math.PI - 0.08, 0, 0],
            scale: [0.145, 0.056, 0.145],
          },
          {
            geo: unitCyl,
            hex: 0x090d16,
            pos: [0, 0.055, 0.094],
            rot: [-0.06, 0, 0],
            scale: [0.088, 0.013, 0.062],
          },
          {
            geo: softSphere,
            hex: 0xfacc15,
            pos: [0, 0.082, 0.122],
            scale: [0.018, 0.022, 0.01],
          }
        );
      } else if (isParamedic) {
        // Clean neat cropped hair + EMS cap/headband above forehead (100% open eyes!)
        headParts.push(
          {
            geo: hairCrownDome,
            hex: 0xdc2626,
            pos: [0, 0.03, -0.008],
            rot: [-0.24, 0, 0],
            scale: [0.104, 0.108, 0.11],
          },
          {
            geo: softSphere,
            hex: hairHex,
            pos: [0, 0.0, -0.036],
            scale: [0.096, 0.084, 0.076],
          },
          {
            geo: unitCyl,
            hex: 0x0f172a,
            pos: [0, 0.056, 0.096],
            rot: [-0.08, 0, 0],
            scale: [0.082, 0.012, 0.058],
          }
        );
      } else if (isBuilder) {
        // Bright yellow protective construction hard hat («строительная каска») with brim, crown dome and ridge
        headParts.push(
          {
            geo: hairCrownDome,
            hex: 0xfacc15,
            pos: [0, 0.034, -0.006],
            rot: [-0.18, 0, 0],
            scale: [0.108, 0.116, 0.114],
          },
          {
            geo: unitCyl,
            hex: 0xfacc15,
            pos: [0, 0.054, 0.022],
            rot: [-0.08, 0, 0],
            scale: [0.115, 0.016, 0.128],
          },
          {
            geo: unitBox,
            hex: 0xeab308,
            pos: [0, 0.084, 0.01],
            scale: [0.032, 0.026, 0.14],
          }
        );
      } else if (isChef) {
        // Tall pleated white chef toque hat («поварской колпак») + cropped hair at nape
        headParts.push(
          {
            geo: softSphere,
            hex: hairHex,
            pos: [0, -0.002, -0.038],
            scale: [0.095, 0.082, 0.074],
          },
          {
            geo: unitCyl,
            hex: 0xf8fafc,
            pos: [0, 0.068, -0.004],
            rot: [-0.08, 0, 0],
            scale: [0.106, 0.058, 0.112],
          },
          {
            geo: softSphere,
            hex: 0xffffff,
            pos: [0, 0.152, -0.008],
            scale: [0.122, 0.098, 0.122],
          }
        );
      } else if (isRapper) {
        const capHex = jacketPalette[(seed + 1) % jacketPalette.length];
        headParts.push(
          {
            geo: hairCrownDome,
            hex: capHex,
            pos: [0, 0.028, -0.008],
            rot: [-0.22, 0, 0],
            scale: [0.105, 0.11, 0.11],
          },
          {
            geo: unitCyl,
            hex: 0x090d16,
            pos: headStyleIdx % 2 === 0 ? [0, 0.044, -0.105] : [0.065, 0.055, 0.082],
            rot: [0, headStyleIdx % 2 === 0 ? 0 : 0.55, 0],
            scale: [0.085, 0.012, 0.062],
          },
          // Sleek wraparound sunglasses
          {
            geo: slimCapsule,
            hex: 0x090d16,
            pos: [0, 0.02, 0.097],
            rot: [0, 0, Math.PI / 2],
            scale: [0.072, 0.168, 0.062],
          }
        );
        if (rightProp !== 'boombox') {
          headParts.push(
            {
              geo: handleArchTorus,
              hex: 0xe2e8f0,
              pos: [0, 0.024, 0],
              scale: [0.118, 0.124, 0.1],
            },
            {
              geo: unitCyl,
              hex: topHex,
              pos: [-0.114, 0.002, 0],
              rot: [0, 0, Math.PI / 2],
              scale: [0.04, 0.032, 0.04],
            },
            {
              geo: unitCyl,
              hex: topHex,
              pos: [0.114, 0.002, 0],
              rot: [0, 0, Math.PI / 2],
              scale: [0.04, 0.032, 0.04],
            }
          );
        }
      } else if (kind === 'child_girl') {
        // Crown tilted back above forehead + back nape cup + twin pigtails (never touches eyes!)
        headParts.push(
          {
            geo: hairCrownDome,
            hex: hairHex,
            pos: [0, 0.026, -0.012],
            rot: [-0.26, 0, 0],
            scale: [0.104, 0.112, 0.11],
          },
          {
            geo: softSphere,
            hex: hairHex,
            pos: [0, -0.002, -0.036],
            scale: [0.098, 0.088, 0.078],
          },
          {
            geo: softSphere,
            hex: hairHex,
            pos: [-0.118, 0.025, -0.024],
            scale: [0.056, 0.058, 0.056],
          },
          {
            geo: softSphere,
            hex: hairHex,
            pos: [0.118, 0.025, -0.024],
            scale: [0.056, 0.058, 0.056],
          }
        );
      } else if (kind === 'female') {
        const style = headStyleIdx;
        // Tilted crown + lush back nape volume keeps hairline at y >= +0.068 above eyes!
        headParts.push(
          {
            geo: hairCrownDome,
            hex: hairHex,
            pos: [0, 0.026, -0.012],
            rot: [-0.26, 0, 0],
            scale: [0.105, 0.114, 0.112],
          },
          {
            geo: softSphere,
            hex: hairHex,
            pos: [0, -0.004, -0.038],
            scale: [0.1, 0.092, 0.08],
          }
        );
        if (style === 0) {
          // Flowing layered long hair framing cheeks beside ears (z = -0.012, clear of eyes!)
          headParts.push(
            {
              geo: unitCone,
              hex: hairHex,
              pos: [0, -0.11, -0.058],
              scale: [0.125, 0.34, 0.095],
            },
            {
              geo: slimCapsule,
              hex: hairHex,
              pos: [-0.096, -0.062, -0.01],
              scale: [0.105, 0.2, 0.115],
            },
            {
              geo: slimCapsule,
              hex: hairHex,
              pos: [0.096, -0.062, -0.01],
              scale: [0.105, 0.2, 0.115],
            }
          );
        } else if (style === 1) {
          headParts.push(
            {
              geo: softSphere,
              hex: hairHex,
              pos: [0, 0.065, -0.088],
              scale: [0.048, 0.048, 0.048],
            },
            {
              geo: unitCone,
              hex: hairHex,
              pos: [0, -0.035, -0.14],
              rot: [-0.52, 0, 0],
              scale: [0.056, 0.26, 0.056],
            }
          );
        } else if (style === 2) {
          // French bob tucked cleanly behind temples (x = ±0.096, z = -0.008)
          headParts.push(
            {
              geo: slimCapsule,
              hex: hairHex,
              pos: [-0.096, -0.028, -0.008],
              rot: [0, 0, 0.1],
              scale: [0.115, 0.185, 0.145],
            },
            {
              geo: slimCapsule,
              hex: hairHex,
              pos: [0.096, -0.028, -0.008],
              rot: [0, 0, -0.1],
              scale: [0.115, 0.185, 0.145],
            },
            {
              geo: softSphere,
              hex: hairHex,
              pos: [0, -0.022, -0.058],
              scale: [0.104, 0.095, 0.072],
            }
          );
        } else {
          headParts.push(
            {
              geo: softSphere,
              hex: hairHex,
              pos: [0, 0.134, -0.032],
              scale: [0.062, 0.058, 0.062],
            },
            {
              geo: waistTorus,
              hex: dressSkirtHex,
              pos: [0, 0.102, -0.026],
              rot: [Math.PI / 2 - 0.2, 0, 0],
              scale: [0.046, 0.046, 0.05],
            }
          );
        }
      } else {
        // Men & Boys: clean forehead clearance across all 4 styles!
        const style = headStyleIdx;
        if (style === 0) {
          headParts.push(
            {
              geo: hairCrownDome,
              hex: hairHex,
              pos: [0, 0.028, -0.012],
              rot: [-0.26, 0, 0],
              scale: [0.103, 0.11, 0.108],
            },
            {
              geo: softSphere,
              hex: hairHex,
              pos: [0, 0.0, -0.036],
              scale: [0.096, 0.086, 0.076],
            },
            {
              geo: softSphere,
              hex: hairHex,
              pos: [0, 0.094, 0.026],
              scale: [0.074, 0.036, 0.058],
            }
          );
        } else if (style === 1) {
          // Textured top curls raised cleanly to y = 0.076 so curls NEVER cover eyebrows or eyes!
          headParts.push(
            {
              geo: curlyDodeca,
              hex: hairHex,
              pos: [0, 0.076, -0.02],
              scale: [0.106, 0.064, 0.102],
            },
            {
              geo: softSphere,
              hex: hairHex,
              pos: [0, 0.008, -0.04],
              scale: [0.098, 0.084, 0.076],
            }
          );
        } else if (style === 2) {
          const capHex = jacketPalette[(seed + 4) % jacketPalette.length];
          headParts.push(
            {
              geo: hairCrownDome,
              hex: capHex,
              pos: [0, 0.028, -0.008],
              rot: [-0.22, 0, 0],
              scale: [0.104, 0.108, 0.11],
            },
            {
              geo: softSphere,
              hex: hairHex,
              pos: [0, -0.002, -0.036],
              scale: [0.095, 0.082, 0.074],
            },
            {
              geo: unitCyl,
              hex: capHex,
              pos: [0, 0.056, 0.096],
              rot: [-0.08, 0, 0],
              scale: [0.084, 0.012, 0.062],
            }
          );
        } else {
          const beanieHex = jacketPalette[(seed + 2) % jacketPalette.length];
          headParts.push(
            {
              geo: hairCrownDome,
              hex: beanieHex,
              pos: [0, 0.034, -0.01],
              rot: [-0.24, 0, 0],
              scale: [0.106, 0.122, 0.11],
            },
            {
              geo: waistTorus,
              hex: beanieHex,
              pos: [0, 0.058, -0.006],
              rot: [Math.PI / 2 - 0.18, 0, 0],
              scale: [0.101, 0.105, 0.11],
            }
          );
        }
      }
      return headParts;
    });
    headGroup.add(new THREE.Mesh(headMergedGeo, humanVertexMat));
    g.add(headGroup);

    /* --- 3. Two-Bone Articulated Arms: Shoulder -> Upper Arm -> Elbow Joint -> Forearm & Hand --- */
    const shoulderX = isRapper ? 0.215 : isFemale ? 0.158 : 0.192;
    const shoulderY = 1.29 + yShift;
    const upperR = isRapper ? 0.056 : isFemale ? 0.038 : 0.046;
    const elbowR = isRapper ? 0.048 : isFemale ? 0.032 : 0.039;
    const wristR = isRapper ? 0.04 : isFemale ? 0.025 : 0.032;
    const bareForearm = wearsDress && !wearsCoat && (forceBlackDress || seed % 2 === 0);

    const makeArm = (sx: number, sideSign: -1 | 1, prop: HandPropKind) => {
      const ag = new THREE.Group();
      ag.position.set(sx, shoulderY, zTorso);

      const upperSleeveHex =
        bareForearm && topHex === 0x11131a && !isChild ? skinHex : topHex;
      const forearmHex = bareForearm ? skinHex : topHex;

      const upperKey = `uarm:${upperSleeveHex}:${upperR.toFixed(3)}`;
      const upperGeo = getOrBakeParts(upperKey, () => [
        {
          geo: softSphere,
          hex: upperSleeveHex,
          pos: [0, 0, 0],
          scale: [upperR * 1.08, upperR * 1.08, upperR * 1.05],
        },
        {
          geo: taperCyl82,
          hex: upperSleeveHex,
          pos: [0, -0.105, 0],
          scale: [upperR, 0.21, upperR],
        },
      ]);
      ag.add(new THREE.Mesh(upperGeo, humanVertexMat));

      // True Elbow Pivot at y = -0.21m below shoulder!
      const fg = new THREE.Group();
      fg.position.set(0, -0.21, 0);

      let restInfo = { restArmX: 0, restArmZ: 0, restForearmX: -0.14 };
      const forearmKey = `farm:${forearmHex}:${skinHex}:${elbowR.toFixed(3)}:${sideSign}:${prop}:${seed % 12}`;
      const forearmGeo = getOrBakeParts(forearmKey, () => {
        const fParts: ColoredPartSpec[] = [
          // Anatomical rounded olecranon / elbow joint sphere centered on pivot (zero gap when flexing!)
          {
            geo: softSphere,
            hex: forearmHex,
            pos: [0, 0, 0],
            scale: [elbowR * 1.08, elbowR * 1.08, elbowR * 1.08],
          },
          {
            geo: taperCyl72,
            hex: forearmHex,
            pos: [0, -0.1, 0.008],
            rot: [-0.04, 0, 0],
            scale: [elbowR, 0.2, elbowR],
          },
          {
            geo: softSphere,
            hex: skinHex,
            pos: [0, -0.205, 0.016],
            scale: [wristR * 1.08, 0.044, wristR * 0.94],
          },
        ];
        appendForearmPropParts(fParts, prop, sideSign, seed);
        return fParts;
      });
      // Compute deterministic rest angles even when forearmGeo came from cache
      restInfo = appendForearmPropParts([], prop, sideSign, seed);

      fg.add(new THREE.Mesh(forearmGeo, humanVertexMat));
      ag.add(fg);
      g.add(ag);
      return { ag, fg, rest: restInfo };
    };

    const leftBuilt = makeArm(-shoulderX, -1, leftProp);
    const rightBuilt = makeArm(shoulderX, 1, rightProp);

    let shearPivotL: THREE.Group | undefined;
    let shearPivotR: THREE.Group | undefined;
    if (rightProp === 'garden_shears') {
      // Two articulated blade+handle halves extending horizontally forward along -Y of forearm toward the hedge foliage
      const pivotCenter = new THREE.Group();
      pivotCenter.position.set(0, -0.21, 0.02);

      const bladeHalfLGeo = getOrBakeParts('articulated_shear_half_L', () => [
        { geo: unitCyl, hex: 0xea580c, pos: [-0.022, 0.08, 0], rot: [0, 0, -0.12], scale: [0.015, 0.19, 0.015] },
        { geo: unitBox, hex: 0xe2e8f0, pos: [0.008, -0.20, 0], rot: [0, 0, -0.03], scale: [0.028, 0.36, 0.008] },
        { geo: unitCyl, hex: 0x1e293b, pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0], scale: [0.014, 0.018, 0.014] },
      ]);
      const bladeHalfRGeo = getOrBakeParts('articulated_shear_half_R', () => [
        { geo: unitCyl, hex: 0xea580c, pos: [0.022, 0.08, 0], rot: [0, 0, 0.12], scale: [0.015, 0.19, 0.015] },
        { geo: unitBox, hex: 0xcbd5e1, pos: [-0.008, -0.20, 0.005], rot: [0, 0, 0.03], scale: [0.028, 0.36, 0.008] },
      ]);

      shearPivotL = new THREE.Group();
      shearPivotL.add(new THREE.Mesh(bladeHalfLGeo, humanVertexMat));
      shearPivotR = new THREE.Group();
      shearPivotR.add(new THREE.Mesh(bladeHalfRGeo, humanVertexMat));
      pivotCenter.add(shearPivotL, shearPivotR);
      rightBuilt.fg.add(pivotCenter);
    }

    /* --- 4. Two-Bone Articulated Legs: Hip -> Thigh -> Patella Knee Joint -> Shin/Calf & Footwear --- */
    const hipX = isFemale ? 0.072 : 0.086;
    const thighR = isRapper ? 0.072 : isFemale ? 0.056 : 0.064;
    const kneeR = isRapper ? 0.058 : isFemale ? 0.042 : 0.049;
    const ankleR = isRapper ? 0.048 : isFemale ? 0.028 : 0.036;
    const legSkinOrTightsHex = wearsDress
      ? forceBlackDress && seed % 3 === 1
        ? 0x1f222d
        : skinHex
      : botHex;

    const makeLeg = (lx: number) => {
      const lg = new THREE.Group();
      const sg = new THREE.Group();

      if (seated) {
        lg.position.set(lx, 0.5, 0.04);
        sg.position.set(0, 0, 0.33);

        const thighKey = `sthigh2:${legSkinOrTightsHex}:${thighR.toFixed(3)}:${kneeR.toFixed(3)}`;
        const thighGeo = getOrBakeParts(thighKey, () => [
          {
            geo: softSphere,
            hex: legSkinOrTightsHex,
            pos: [0, 0, 0],
            scale: [thighR * 0.96, thighR * 0.96, thighR * 0.96],
          },
          {
            geo: taperCyl82,
            hex: legSkinOrTightsHex,
            pos: [0, 0, 0.165],
            rot: [Math.PI / 2, 0, 0],
            scale: [thighR, 0.33, thighR],
          },
          {
            geo: softSphere,
            hex: legSkinOrTightsHex,
            pos: [0, 0, 0.33],
            scale: [kneeR * 1.05, kneeR * 1.05, kneeR * 1.06],
          },
        ]);
        lg.add(new THREE.Mesh(thighGeo, humanVertexMat));

        const shinKey = `sshin2:${legSkinOrTightsHex}:${shoeHex}:${kneeR.toFixed(3)}`;
        const shinGeo = getOrBakeParts(shinKey, () => [
          {
            geo: softSphere,
            hex: legSkinOrTightsHex,
            pos: [0, 0, 0.005],
            scale: [kneeR * 1.08, kneeR * 1.10, kneeR * 1.12],
          },
          {
            geo: taperCyl72,
            hex: legSkinOrTightsHex,
            pos: [0, -0.2, -0.005],
            scale: [kneeR * 1.02, 0.38, kneeR * 1.02],
          },
          {
            geo: softSphere,
            hex: legSkinOrTightsHex,
            pos: [0, -0.115, -0.02],
            scale: [kneeR * 0.92, 0.088, kneeR * 0.88],
          },
          {
            geo: unitCapsule,
            hex: shoeHex,
            pos: [0, -0.425, 0.035],
            rot: [Math.PI / 2, 0, 0],
            scale: [0.135, 0.16, 0.11],
          },
        ]);
        sg.add(new THREE.Mesh(shinGeo, humanVertexMat));
      } else {
        lg.position.set(lx, 0.86, 0);
        // True Patella / Knee Joint Pivot centered at y = -0.385m below hip on sagittal axis
        sg.position.set(0, -0.385, 0);

        const hipTopHex = wearsDress ? dressSkirtHex : botHex;
        const thighKey = `thigh2:${hipTopHex}:${legSkinOrTightsHex}:${thighR.toFixed(3)}:${kneeR.toFixed(3)}`;
        const thighGeo = getOrBakeParts(thighKey, () => [
          {
            geo: softSphere,
            hex: hipTopHex,
            pos: [0, -0.01, 0],
            scale: [thighR, thighR, thighR],
          },
          {
            geo: taperCyl72,
            hex: legSkinOrTightsHex,
            pos: [0, -0.195, 0],
            scale: [thighR, 0.37, thighR],
          },
          // Distal femoral knee condyle cap eliminates joint seam across 0..90deg sagittal flexion
          {
            geo: softSphere,
            hex: legSkinOrTightsHex,
            pos: [0, -0.382, 0],
            scale: [kneeR * 1.04, kneeR * 1.08, kneeR * 1.05],
          },
        ]);
        lg.add(new THREE.Mesh(thighGeo, humanVertexMat));

        const hasHeel = isFemale && wearsDress && !isChild;
        const shinKey = `shin2:${legSkinOrTightsHex}:${shoeHex}:${kneeR.toFixed(3)}:${isFemale ? 1 : 0}:${isRapper ? 1 : 0}:${hasHeel ? 1 : 0}`;
        const shinGeo = getOrBakeParts(shinKey, () => {
          const sParts: ColoredPartSpec[] = [
            // Sculpted anatomical kneecap / patella joint sphere centered on knee pivot!
            {
              geo: softSphere,
              hex: legSkinOrTightsHex,
              pos: [0, 0, 0.006],
              scale: [kneeR * 1.08, kneeR * 1.12, kneeR * 1.14],
            },
            // Tapered shin & sculpted gastrocnemius calf contour
            {
              geo: taperCyl72,
              hex: legSkinOrTightsHex,
              pos: [0, -0.2, -0.006],
              scale: [kneeR * 1.04, 0.39, kneeR * 1.04],
            },
            {
              geo: softSphere,
              hex: legSkinOrTightsHex,
              pos: [0, -0.115, -0.022],
              scale: [kneeR * 0.94, 0.092, kneeR * 0.9],
            },
            {
              geo: softSphere,
              hex: legSkinOrTightsHex,
              pos: [0, -0.395, -0.004],
              scale: [ankleR, ankleR, ankleR],
            },
            // Rounded anatomical footwear
            {
              geo: unitCapsule,
              hex: shoeHex,
              pos: [0, -0.437, 0.032],
              rot: [Math.PI / 2, 0, 0],
              scale: [isFemale ? 0.125 : 0.148, 0.168, 0.105],
            },
            {
              geo: unitCyl,
              hex: shoeHex === 0xf8fafc ? 0xe2e8f0 : isRapper ? 0xf8fafc : shoeHex,
              pos: [0, -0.463, 0.03],
              scale: [isFemale ? 0.039 : 0.046, 0.022, 0.09],
            },
          ];
          if (hasHeel) {
            sParts.push({
              geo: unitCyl,
              hex: shoeHex,
              pos: [0, -0.45, -0.028],
              scale: [0.018, 0.048, 0.018],
            });
          }
          return sParts;
        });
        sg.add(new THREE.Mesh(shinGeo, humanVertexMat));
      }

      lg.add(sg);
      g.add(lg);
      return { lg, sg };
    };

    const leftLegBuilt = makeLeg(-hipX);
    const rightLegBuilt = makeLeg(hipX);

    const baseScale = isSchoolChild
      ? 0.74 + (seed % 3) * 0.02
      : isChild
        ? 0.62 + (seed % 3) * 0.028
        : isStudent
          ? 0.97 + (seed % 3) * 0.025
          : isElderly
            ? 0.94 + (seed % 3) * 0.02
            : isFemale
              ? 0.93 + (seed % 4) * 0.022
              : isPolice || isParamedic
                ? 1.01 + (seed % 2) * 0.02
                : isRapper
                  ? 1.0 + (seed % 3) * 0.022
                  : 0.96 + (seed % 4) * 0.025;

    if (isElderly) {
      headGroup.position.z += 0.035;
      headGroup.rotation.x = 0.08; // slightly bowed dignified posture
    }

    g.scale.setScalar(baseScale);

    leftBuilt.ag.rotation.x = leftBuilt.rest.restArmX;
    leftBuilt.ag.rotation.z = leftBuilt.rest.restArmZ;
    leftBuilt.fg.rotation.x = leftBuilt.rest.restForearmX;

    rightBuilt.ag.rotation.x = rightBuilt.rest.restArmX;
    rightBuilt.ag.rotation.z = rightBuilt.rest.restArmZ;
    rightBuilt.fg.rotation.x = rightBuilt.rest.restForearmX;

    return {
      group: g,
      headGroup,
      leftArm: leftBuilt.ag,
      rightArm: rightBuilt.ag,
      leftForearm: leftBuilt.fg,
      rightForearm: rightBuilt.fg,
      leftLeg: leftLegBuilt.lg,
      rightLeg: rightLegBuilt.lg,
      leftShin: leftLegBuilt.sg,
      rightShin: rightLegBuilt.sg,
      shearPivotL,
      shearPivotR,
      baseScale,
      restLeftArmX: leftBuilt.rest.restArmX,
      restRightArmX: rightBuilt.rest.restArmX,
      restLeftArmZ: leftBuilt.rest.restArmZ,
      restRightArmZ: rightBuilt.rest.restArmZ,
      restLeftForearmX: leftBuilt.rest.restForearmX,
      restRightForearmX: rightBuilt.rest.restForearmX,
    };
  };

  /**
   * Organic Sculpted 3D Dog Builder across 4 distinct breeds (zero BoxGeometry parts!):
   * 0 = Welsh Corgi, 1 = Siberian Husky, 2 = Poodle, 3 = French Bulldog
   */
  const dogCoatPalette = [0xea580c, 0x334155, 0xfde68a, 0xd6b48a];
  const collarPalette = [0xef4444, 0x06b6d4, 0xf59e0b];

  const createDog3D = (breedIdx: number, seed: number): DogRig => {
    const breed = ((breedIdx % 4) + 4) % 4;
    const isShortLeg = breed === 0 || breed === 3;
    const isPoodle = breed === 2;
    const isFrenchie = breed === 3;
    const coatHex = dogCoatPalette[breed];
    const whiteHex = 0xf8fafc;
    const muzzleDarkHex = 0x18181b;
    const colHex = collarPalette[seed % collarPalette.length];

    const root = new THREE.Group();
    const legTopY = isShortLeg ? 0.14 : 0.24;
    const bodyY = legTopY + 0.075;

    // 1. Merged Organic Capsule Body + Fluffy Chest
    const bodyParts: ColoredPartSpec[] = [
      {
        geo: unitCapsule,
        hex: coatHex,
        pos: [0, bodyY, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [isFrenchie ? 0.34 : 0.3, isFrenchie ? 0.36 : 0.48, 0.3],
      },
      {
        geo: softSphere,
        hex: breed === 0 || breed === 1 ? whiteHex : coatHex,
        pos: [0, bodyY - 0.01, 0.14],
        scale: [0.105, isPoodle ? 0.115 : 0.095, 0.105],
      },
    ];
    root.add(new THREE.Mesh(track(bakeColoredParts(bodyParts)), humanVertexMat));

    // 2. Merged Organic Spherical Skull + Conical/Capsule Snout + Collar + Ears
    const headGroup = new THREE.Group();
    headGroup.position.set(0, bodyY + 0.115, isFrenchie ? 0.18 : 0.22);

    const snoutHex = isFrenchie ? muzzleDarkHex : breed === 1 ? whiteHex : coatHex;
    const headParts: ColoredPartSpec[] = [
      {
        geo: unitSphere,
        hex: coatHex,
        pos: [0, 0, 0],
        scale: [0.092, 0.088, 0.095],
      },
      {
        geo: unitCapsule,
        hex: snoutHex,
        pos: [0, -0.022, isFrenchie ? 0.075 : 0.105],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.14, isFrenchie ? 0.08 : 0.15, 0.125],
      },
      {
        geo: softSphere,
        hex: muzzleDarkHex,
        pos: [0, -0.005, isFrenchie ? 0.12 : 0.168],
        scale: [0.02, 0.018, 0.02],
      },
      {
        geo: softSphere,
        hex: muzzleDarkHex,
        pos: [-0.036, 0.022, 0.078],
        scale: [0.012, 0.012, 0.01],
      },
      {
        geo: softSphere,
        hex: muzzleDarkHex,
        pos: [0.036, 0.022, 0.078],
        scale: [0.012, 0.012, 0.01],
      },
      {
        geo: waistTorus,
        hex: colHex,
        pos: [0, -0.068, -0.025],
        rot: [Math.PI / 2 + 0.32, 0, 0],
        scale: [0.082, 0.085, 0.12],
      },
    ];

    if (isPoodle) {
      headParts.push(
        {
          geo: softSphere,
          hex: coatHex,
          pos: [0, 0.092, 0],
          scale: [0.062, 0.056, 0.062],
        },
        {
          geo: slimCapsule,
          hex: coatHex,
          pos: [-0.092, -0.015, 0],
          scale: [0.11, 0.16, 0.12],
        },
        {
          geo: slimCapsule,
          hex: coatHex,
          pos: [0.092, -0.015, 0],
          scale: [0.11, 0.16, 0.12],
        }
      );
    } else {
      headParts.push(
        {
          geo: softCone,
          hex: coatHex,
          pos: [-0.058, 0.105, -0.01],
          rot: [0, 0, 0.16],
          scale: [0.038, 0.095, 0.032],
        },
        {
          geo: softCone,
          hex: coatHex,
          pos: [0.058, 0.105, -0.01],
          rot: [0, 0, -0.16],
          scale: [0.038, 0.095, 0.032],
        }
      );
    }
    headGroup.add(new THREE.Mesh(track(bakeColoredParts(headParts)), humanVertexMat));
    root.add(headGroup);

    // 3. Tail Pivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, bodyY + 0.055, isFrenchie ? -0.18 : -0.22);
    const tailParts: ColoredPartSpec[] = isPoodle
      ? [{ geo: softSphere, hex: coatHex, pos: [0, 0.03, -0.02], scale: [0.05, 0.05, 0.05] }]
      : [
          {
            geo: softCone,
            hex: coatHex,
            pos: [0, 0.07, -0.03],
            rot: [-0.48, 0, 0],
            scale: [0.03, 0.17, 0.03],
          },
        ];
    tailPivot.add(new THREE.Mesh(track(bakeColoredParts(tailParts)), humanVertexMat));
    root.add(tailPivot);

    // 4. Tapered Cylindrical Legs + Rounded Paws
    const legLen = isShortLeg ? 0.13 : 0.225;
    const legHex = breed === 1 ? whiteHex : coatHex;
    const sharedLegGeo = track(
      bakeColoredParts([
        {
          geo: taperCyl72,
          hex: legHex,
          pos: [0, -legLen * 0.5, 0],
          scale: [0.026, legLen, 0.026],
        },
        {
          geo: softSphere,
          hex: legHex,
          pos: [0, -legLen, 0.01],
          scale: [0.024, 0.018, 0.03],
        },
      ])
    );

    const zOff = isFrenchie ? 0.125 : 0.155;
    const makeDogLeg = (lx: number, lz: number) => {
      const lp = new THREE.Group();
      lp.position.set(lx, legTopY, lz);
      lp.add(new THREE.Mesh(sharedLegGeo, humanVertexMat));
      root.add(lp);
      return lp;
    };

    const flLeg = makeDogLeg(-0.068, zOff);
    const frLeg = makeDogLeg(0.068, zOff);
    const blLeg = makeDogLeg(-0.068, -zOff);
    const brLeg = makeDogLeg(0.068, -zOff);

    return {
      root,
      headGroup,
      tailPivot,
      flLeg,
      frLeg,
      blLeg,
      brLeg,
      collarHeight: bodyY + 0.045,
    };
  };

  const createPushedShoppingCartMesh = (accentHex: number): THREE.Mesh => {
    const cartParts: ColoredPartSpec[] = [
      // Lower tubular base
      {
        geo: unitCapsule,
        hex: 0xcbd5e1,
        pos: [0, 0.18, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.72, 0.88, 0.12],
      },
      // Rounded wire basket
      {
        geo: flareCyl155,
        hex: 0xe2e8f0,
        pos: [0, 0.56, 0.04],
        scale: [0.27, 0.36, 0.39],
      },
      // Ergonomic push handle
      {
        geo: unitCyl,
        hex: accentHex,
        pos: [0, 0.84, -0.36],
        rot: [0, 0, Math.PI / 2],
        scale: [0.02, 0.5, 0.02],
      },
      // Colorful groceries & baguette inside basket
      {
        geo: unitCapsule,
        hex: 0x10b981,
        pos: [-0.09, 0.62, 0.1],
        scale: [0.22, 0.24, 0.22],
      },
      {
        geo: unitCapsule,
        hex: 0xf59e0b,
        pos: [0.09, 0.64, 0.08],
        scale: [0.22, 0.24, 0.22],
      },
      {
        geo: softSphere,
        hex: 0xe11d48,
        pos: [-0.07, 0.61, -0.1],
        scale: [0.085, 0.09, 0.085],
      },
      {
        geo: slimCapsule,
        hex: 0xd97706,
        pos: [0.09, 0.78, 0.06],
        rot: [0.15, 0, -0.35],
        scale: [0.09, 0.22, 0.09],
      },
    ];
    for (const wx of [-0.21, 0.21]) {
      for (const wz of [-0.3, 0.3]) {
        cartParts.push({
          geo: unitCyl,
          hex: 0x18181b,
          pos: [wx, 0.06, wz],
          rot: [0, 0, Math.PI / 2],
          scale: [0.055, 0.036, 0.055],
        });
      }
    }
    return new THREE.Mesh(track(bakeColoredParts(cartParts)), humanVertexMat);
  };

  /* ==========================================================================
     UNIFIED MULTI-MEMBER / DOG / CART / MICRO-MOBILITY PEDESTRIAN UNIT BUILDER
     (Includes Sidewalk Cyclists, BMX Freestyle Riders, Skaters, Electric Scooters & Rare Monowheel!)
     ========================================================================== */
  type PedestrianUnitKind =
    | 'citizen'
    | 'shopper'
    | 'cart_shopper'
    | 'family'
    | 'dog_walker'
    | 'rapper'
    | 'police'
    | 'cyclist'
    | 'bmx_rider'
    | 'skater'
    | 'scooter_rider'
    | 'monowheel_rider'
    | 'student_walker'
    | 'school_kid'
    | 'elderly_citizen'
    | 'mom_and_toddler';

  const isMicroMobilityUnit = (kind: PedestrianUnitKind): boolean =>
    kind === 'cyclist' ||
    kind === 'bmx_rider' ||
    kind === 'skater' ||
    kind === 'scooter_rider' ||
    kind === 'monowheel_rider';

  interface UnitMember {
    fig: ArticulatedHuman;
    holdLeft: boolean;
    holdRight: boolean;
  }

  interface DogCompanionState {
    dog: DogRig;
    leashAttr: THREE.BufferAttribute;
    localX: number;
    localZ: number;
  }

  interface MicroMobilityWheel {
    pivot: THREE.Group;
    radius: number;
  }

  interface MicroMobilityState {
    kind: 'bicycle' | 'bmx' | 'skateboard' | 'scooter' | 'monowheel';
    root: THREE.Group;
    tiltGroup: THREE.Group;
    wheels: MicroMobilityWheel[];
  }

  const microGlowMat = track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
    })
  );

  const createBicycleRig = (isBmx: boolean, seed: number): MicroMobilityState => {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    const framePalette = isBmx
      ? [0xfacc15, 0x10b981, 0xf43f5e, 0x38bdf8, 0xa855f7]
      : [0x0284c7, 0x059669, 0xe11d48, 0xf59e0b, 0xe2e8f0];
    const frameHex = framePalette[seed % framePalette.length];
    const rWheel = isBmx ? 0.245 : 0.33;
    const zFront = isBmx ? 0.44 : 0.53;
    const zRear = isBmx ? -0.42 : -0.51;

    const wheelGeo = getOrBakeParts(isBmx ? 'micro_bmx_wheel_v1' : 'micro_road_wheel_v1', () => {
      const wParts: ColoredPartSpec[] = [
        // Rubber tire torus in YZ plane
        {
          geo: waistTorus,
          hex: 0x14161f,
          rot: [0, Math.PI / 2, 0],
          scale: [rWheel * 0.92, rWheel * 0.92, isBmx ? 0.28 : 0.18],
        },
        // Alloy rim ring
        {
          geo: waistTorus,
          hex: isBmx ? 0xfbbf24 : 0xe2e8f0,
          rot: [0, Math.PI / 2, 0],
          scale: [rWheel * 0.8, rWheel * 0.8, 0.14],
        },
        // Central hub
        {
          geo: unitCyl,
          hex: 0xcbd5e1,
          rot: [0, 0, Math.PI / 2],
          scale: [0.028, 0.09, 0.028],
        },
      ];
      // 4 crossed steel spokes (8 radii)
      for (let s = 0; s < 4; s++) {
        wParts.push({
          geo: unitCyl,
          hex: 0x94a3b8,
          rot: [(s * Math.PI) / 4, 0, 0],
          scale: [0.0045, rWheel * 1.62, 0.0045],
        });
      }
      if (isBmx) {
        // Chrome stunt axle pegs on BMX wheels!
        wParts.push({
          geo: unitCyl,
          hex: 0xf8fafc,
          rot: [0, 0, Math.PI / 2],
          scale: [0.018, 0.24, 0.018],
        });
      }
      return wParts;
    });

    const bbY = isBmx ? 0.26 : 0.31;
    const bbZ = -0.04;
    const seatTopY = isBmx ? 0.62 : 0.82;
    const seatZ = isBmx ? -0.15 : -0.18;
    const headTopY = isBmx ? 0.68 : 0.82;
    const headZ = isBmx ? 0.32 : 0.38;
    const barY = isBmx ? 0.94 : 0.98;
    const barZ = isBmx ? 0.35 : 0.39;

    const frameGeo = getOrBakeParts(`micro_bike_frame:${isBmx ? 'bmx' : 'road'}:${frameHex}`, () => {
      const fParts: ColoredPartSpec[] = [
        // Down tube (BB to head tube)
        {
          geo: unitCyl,
          hex: frameHex,
          pos: [0, (bbY + headTopY * 0.82) * 0.5, (bbZ + headZ) * 0.5],
          rot: [-Math.atan2(headZ - bbZ, headTopY * 0.82 - bbY), 0, 0],
          scale: [0.018, Math.hypot(headZ - bbZ, headTopY * 0.82 - bbY), 0.018],
        },
        // Top tube (seat cluster to head tube)
        {
          geo: unitCyl,
          hex: frameHex,
          pos: [0, (seatTopY * 0.86 + headTopY) * 0.5, (seatZ + headZ) * 0.5],
          rot: [-Math.atan2(headZ - seatZ, headTopY - seatTopY * 0.86), 0, 0],
          scale: [0.016, Math.hypot(headZ - seatZ, headTopY - seatTopY * 0.86), 0.016],
        },
        // Seat tube + seatpost
        {
          geo: unitCyl,
          hex: frameHex,
          pos: [0, (bbY + seatTopY * 0.88) * 0.5, (bbZ + seatZ) * 0.5],
          rot: [0.22, 0, 0],
          scale: [0.017, seatTopY * 0.88 - bbY + 0.04, 0.017],
        },
        {
          geo: unitCyl,
          hex: 0x334155,
          pos: [0, seatTopY - 0.04, seatZ - 0.01],
          rot: [0.22, 0, 0],
          scale: [0.013, 0.14, 0.013],
        },
        // Sculpted saddle
        {
          geo: unitCapsule,
          hex: 0x111827,
          pos: [0, seatTopY + 0.02, seatZ - 0.02],
          rot: [Math.PI / 2 + (isBmx ? 0.18 : 0.02), 0, 0],
          scale: [0.22, 0.26, 0.11],
        },
        // Chainstays & seatstays (twin rear triangle)
        {
          geo: unitCyl,
          hex: frameHex,
          pos: [-0.042, (rWheel + bbY) * 0.5, (zRear + bbZ) * 0.5],
          rot: [Math.PI / 2 - 0.1, 0, 0],
          scale: [0.011, Math.abs(bbZ - zRear), 0.011],
        },
        {
          geo: unitCyl,
          hex: frameHex,
          pos: [0.042, (rWheel + bbY) * 0.5, (zRear + bbZ) * 0.5],
          rot: [Math.PI / 2 - 0.1, 0, 0],
          scale: [0.011, Math.abs(bbZ - zRear), 0.011],
        },
        // Front fork blades + head tube + handlebar riser
        {
          geo: unitCyl,
          hex: isBmx ? 0x1e293b : frameHex,
          pos: [-0.045, (rWheel + headTopY) * 0.5, (headZ + zFront) * 0.5],
          rot: [-0.26, 0, 0],
          scale: [0.013, headTopY - rWheel + 0.08, 0.013],
        },
        {
          geo: unitCyl,
          hex: isBmx ? 0x1e293b : frameHex,
          pos: [0.045, (rWheel + headTopY) * 0.5, (headZ + zFront) * 0.5],
          rot: [-0.26, 0, 0],
          scale: [0.013, headTopY - rWheel + 0.08, 0.013],
        },
        {
          geo: unitCyl,
          hex: 0x1e293b,
          pos: [0, (headTopY + barY) * 0.5, barZ - 0.02],
          rot: [-0.18, 0, 0],
          scale: [0.015, barY - headTopY + 0.06, 0.015],
        },
        // Handlebars + rubber grips
        {
          geo: unitCyl,
          hex: isBmx ? 0x0f172a : 0xcbd5e1,
          pos: [0, barY, barZ],
          rot: [0, 0, Math.PI / 2],
          scale: [0.013, isBmx ? 0.54 : 0.5, 0.013],
        },
        {
          geo: unitCyl,
          hex: 0x090d16,
          pos: [-0.21, barY, barZ],
          rot: [0, 0, Math.PI / 2],
          scale: [0.018, 0.11, 0.018],
        },
        {
          geo: unitCyl,
          hex: 0x090d16,
          pos: [0.21, barY, barZ],
          rot: [0, 0, Math.PI / 2],
          scale: [0.018, 0.11, 0.018],
        },
        // Crankset chainring + pedals shell
        {
          geo: unitCyl,
          hex: 0x475569,
          pos: [0.045, bbY, bbZ],
          rot: [0, 0, Math.PI / 2],
          scale: [0.075, 0.012, 0.075],
        },
      ];
      if (isBmx) {
        // Tall BMX U-riser uprights & crossbar pad
        fParts.push(
          {
            geo: unitCyl,
            hex: 0x0f172a,
            pos: [-0.11, barY - 0.09, barZ - 0.01],
            scale: [0.012, 0.18, 0.012],
          },
          {
            geo: unitCyl,
            hex: 0x0f172a,
            pos: [0.11, barY - 0.09, barZ - 0.01],
            scale: [0.012, 0.18, 0.012],
          },
          {
            geo: unitCyl,
            hex: frameHex,
            pos: [0, barY - 0.05, barZ - 0.005],
            rot: [0, 0, Math.PI / 2],
            scale: [0.018, 0.2, 0.018],
          }
        );
      }
      return fParts;
    });

    const lightGeo = getOrBakeParts(isBmx ? 'micro_bmx_lights_v1' : 'micro_road_lights_v1', () => [
      {
        geo: softSphere,
        hex: 0xffffff,
        pos: [0, barY - 0.02, barZ + 0.04],
        scale: [0.026, 0.022, 0.022],
      },
      {
        geo: softSphere,
        hex: 0xef4444,
        pos: [0, seatTopY - 0.04, seatZ - 0.11],
        scale: [0.022, 0.018, 0.018],
      },
    ]);

    tiltGroup.add(
      new THREE.Mesh(frameGeo, humanVertexMat),
      new THREE.Mesh(lightGeo, microGlowMat)
    );

    const fWheel = new THREE.Group();
    fWheel.position.set(0, rWheel, zFront);
    fWheel.add(new THREE.Mesh(wheelGeo, humanVertexMat));
    const rWheelG = new THREE.Group();
    rWheelG.position.set(0, rWheel, zRear);
    rWheelG.add(new THREE.Mesh(wheelGeo, humanVertexMat));
    tiltGroup.add(fWheel, rWheelG);

    return {
      kind: isBmx ? 'bmx' : 'bicycle',
      root,
      tiltGroup,
      wheels: [
        { pivot: fWheel, radius: rWheel },
        { pivot: rWheelG, radius: rWheel },
      ],
    };
  };

  const createSkateboardRig = (seed: number): MicroMobilityState => {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    const graphicPalette = [0xf43f5e, 0x00ffff, 0xfacc15, 0xa855f7, 0x10b981];
    const graphicHex = graphicPalette[seed % graphicPalette.length];

    const deckGeo = getOrBakeParts(`micro_skateboard_deck:${graphicHex}`, () => [
      // Dark grip-tape concave top deck
      {
        geo: unitCapsule,
        hex: 0x18181b,
        pos: [0, 0.098, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.34, 0.56, 0.045],
      },
      // Colorful street-art bottom ply
      {
        geo: unitCapsule,
        hex: graphicHex,
        pos: [0, 0.088, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.33, 0.54, 0.04],
      },
      // Upturned nose & kicktail
      {
        geo: softSphere,
        hex: 0x18181b,
        pos: [0, 0.112, 0.34],
        rot: [-0.28, 0, 0],
        scale: [0.105, 0.016, 0.085],
      },
      {
        geo: softSphere,
        hex: 0x18181b,
        pos: [0, 0.112, -0.34],
        rot: [0.28, 0, 0],
        scale: [0.105, 0.016, 0.085],
      },
      // Aluminum skateboard trucks
      {
        geo: unitCyl,
        hex: 0xcbd5e1,
        pos: [0, 0.056, 0.22],
        rot: [0, 0, Math.PI / 2],
        scale: [0.014, 0.21, 0.014],
      },
      {
        geo: unitCyl,
        hex: 0xcbd5e1,
        pos: [0, 0.056, -0.22],
        rot: [0, 0, Math.PI / 2],
        scale: [0.014, 0.21, 0.014],
      },
    ]);

    const wheelGeo = getOrBakeParts('micro_skate_wheel_v1', () => [
      {
        geo: unitCyl,
        hex: 0xf8fafc,
        rot: [0, 0, Math.PI / 2],
        scale: [0.036, 0.032, 0.036],
      },
    ]);

    tiltGroup.add(new THREE.Mesh(deckGeo, humanVertexMat));
    const wheels: MicroMobilityWheel[] = [];
    for (const wz of [-0.22, 0.22]) {
      for (const wx of [-0.095, 0.095]) {
        const wp = new THREE.Group();
        wp.position.set(wx, 0.036, wz);
        wp.add(new THREE.Mesh(wheelGeo, humanVertexMat));
        tiltGroup.add(wp);
        wheels.push({ pivot: wp, radius: 0.036 });
      }
    }

    return { kind: 'skateboard', root, tiltGroup, wheels };
  };

  const createScooterRig = (seed: number): MicroMobilityState => {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    const accentHex = seed % 2 === 0 ? 0x00ffff : 0xfacc15;
    const rWheel = 0.105;

    const frameGeo = getOrBakeParts(`micro_escooter_frame:${accentHex}`, () => [
      // Battery deck platform
      {
        geo: unitCapsule,
        hex: 0x1e293b,
        pos: [0, 0.125, -0.02],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.32, 0.56, 0.09],
      },
      // Angled steering stem + neck gusset
      {
        geo: unitCyl,
        hex: 0x0f172a,
        pos: [0, 0.58, 0.3],
        rot: [-0.14, 0, 0],
        scale: [0.02, 0.92, 0.02],
      },
      // T-bar handlebars + grips
      {
        geo: unitCyl,
        hex: 0x334155,
        pos: [0, 1.03, 0.24],
        rot: [0, 0, Math.PI / 2],
        scale: [0.015, 0.44, 0.015],
      },
      {
        geo: unitCyl,
        hex: accentHex,
        pos: [-0.18, 1.03, 0.24],
        rot: [0, 0, Math.PI / 2],
        scale: [0.019, 0.1, 0.019],
      },
      {
        geo: unitCyl,
        hex: accentHex,
        pos: [0.18, 1.03, 0.24],
        rot: [0, 0, Math.PI / 2],
        scale: [0.019, 0.1, 0.019],
      },
      // Rear fender arch
      {
        geo: softSphere,
        hex: 0x0f172a,
        pos: [0, 0.19, -0.36],
        scale: [0.055, 0.065, 0.11],
      },
    ]);

    const glowGeo = getOrBakeParts(`micro_escooter_glow:${accentHex}`, () => [
      // Bright LED stem headlight
      {
        geo: softSphere,
        hex: 0xffffff,
        pos: [0, 0.96, 0.27],
        scale: [0.028, 0.032, 0.022],
      },
      // Under-deck neon side rails
      {
        geo: unitCyl,
        hex: accentHex,
        pos: [-0.105, 0.12, -0.02],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.008, 0.52, 0.008],
      },
      {
        geo: unitCyl,
        hex: accentHex,
        pos: [0.105, 0.12, -0.02],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.008, 0.52, 0.008],
      },
      // Rear red fender LED
      {
        geo: softSphere,
        hex: 0xef4444,
        pos: [0, 0.18, -0.44],
        scale: [0.022, 0.018, 0.018],
      },
    ]);

    const wheelGeo = getOrBakeParts('micro_escooter_wheel_v1', () => [
      {
        geo: waistTorus,
        hex: 0x111827,
        rot: [0, Math.PI / 2, 0],
        scale: [rWheel * 0.88, rWheel * 0.88, 0.28],
      },
      {
        geo: unitCyl,
        hex: 0x94a3b8,
        rot: [0, 0, Math.PI / 2],
        scale: [rWheel * 0.58, 0.036, rWheel * 0.58],
      },
    ]);

    tiltGroup.add(
      new THREE.Mesh(frameGeo, humanVertexMat),
      new THREE.Mesh(glowGeo, microGlowMat)
    );

    const fw = new THREE.Group();
    fw.position.set(0, rWheel, 0.37);
    fw.add(new THREE.Mesh(wheelGeo, humanVertexMat));
    const rw = new THREE.Group();
    rw.position.set(0, rWheel, -0.37);
    rw.add(new THREE.Mesh(wheelGeo, humanVertexMat));
    tiltGroup.add(fw, rw);

    return {
      kind: 'scooter',
      root,
      tiltGroup,
      wheels: [
        { pivot: fw, radius: rWheel },
        { pivot: rw, radius: rWheel },
      ],
    };
  };

  const createMonowheelRig = (_seed: number): MicroMobilityState => {
    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);

    const rWheel = 0.24;
    const shellGeo = getOrBakeParts('micro_monowheel_shell_v1', () => [
      // Sculpted carbon & crimson upper shell flanking the fat central tire
      {
        geo: softSphere,
        hex: 0x111827,
        pos: [0, 0.31, 0],
        scale: [0.115, 0.22, 0.23],
      },
      {
        geo: softSphere,
        hex: 0xe11d48,
        pos: [-0.095, 0.31, 0],
        scale: [0.032, 0.16, 0.17],
      },
      {
        geo: softSphere,
        hex: 0xe11d48,
        pos: [0.095, 0.31, 0],
        scale: [0.032, 0.16, 0.17],
      },
      // Top carry handle arch
      {
        geo: handleArchTorus,
        hex: 0x334155,
        pos: [0, 0.5, 0],
        rot: [0, Math.PI / 2, 0],
        scale: [0.09, 0.045, 0.08],
      },
      // Fold-out aluminum rider footpads on left & right!
      {
        geo: unitCapsule,
        hex: 0xcbd5e1,
        pos: [-0.155, 0.165, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.22, 0.24, 0.045],
      },
      {
        geo: unitCapsule,
        hex: 0xcbd5e1,
        pos: [0.155, 0.165, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.22, 0.24, 0.045],
      },
    ]);

    const glowGeo = getOrBakeParts('micro_monowheel_glow_v1', () => [
      // Front bright halo projector + twin cyan battery telemetry bars + rear red tail LED
      {
        geo: softSphere,
        hex: 0xffffff,
        pos: [0, 0.33, 0.225],
        scale: [0.036, 0.036, 0.02],
      },
      {
        geo: unitCyl,
        hex: 0x00ffff,
        pos: [-0.122, 0.32, 0.04],
        scale: [0.008, 0.18, 0.008],
      },
      {
        geo: unitCyl,
        hex: 0x00ffff,
        pos: [0.122, 0.32, 0.04],
        scale: [0.008, 0.18, 0.008],
      },
      {
        geo: softSphere,
        hex: 0xef4444,
        pos: [0, 0.33, -0.225],
        scale: [0.032, 0.024, 0.02],
      },
    ]);

    const wheelGeo = getOrBakeParts('micro_monowheel_wheel_v1', () => [
      {
        geo: waistTorus,
        hex: 0x0f172a,
        rot: [0, Math.PI / 2, 0],
        scale: [rWheel * 0.88, rWheel * 0.88, 0.38],
      },
      {
        geo: waistTorus,
        hex: 0x94a3b8,
        rot: [0, Math.PI / 2, 0],
        scale: [rWheel * 0.64, rWheel * 0.64, 0.22],
      },
    ]);

    tiltGroup.add(
      new THREE.Mesh(shellGeo, humanVertexMat),
      new THREE.Mesh(glowGeo, microGlowMat)
    );
    const mw = new THREE.Group();
    mw.position.set(0, rWheel, 0);
    mw.add(new THREE.Mesh(wheelGeo, humanVertexMat));
    tiltGroup.add(mw);

    return {
      kind: 'monowheel',
      root,
      tiltGroup,
      wheels: [{ pivot: mw, radius: rWheel }],
    };
  };

  const buildPedestrianUnitVisuals = (
    unitKind: PedestrianUnitKind,
    seed: number
  ): {
    group: THREE.Group;
    members: UnitMember[];
    dogCompanion: DogCompanionState | null;
    microMobility: MicroMobilityState | null;
  } => {
    const group = new THREE.Group();
    const members: UnitMember[] = [];
    let dogCompanion: DogCompanionState | null = null;
    let microMobility: MicroMobilityState | null = null;

    if (unitKind === 'cyclist' || unitKind === 'bmx_rider') {
      const isBmx = unitKind === 'bmx_rider';
      microMobility = createBicycleRig(isBmx, seed);
      // Sporty trousers seed (seed * 10 + 3 -> % 5 === 3 & odd -> wearsDress = false, wearsCoat = false!)
      const riderKind: CharacterKind = isBmx
        ? seed % 2 === 0
          ? 'rapper'
          : 'male'
        : seed % 3 === 0
          ? 'female'
          : 'male';
      const rider = createDetailedCharacter({
        kind: riderKind,
        seed: seed * 10 + 3,
      });
      rider.group.position.set(0, isBmx ? 0.09 : 0.08, isBmx ? -0.05 : -0.1);
      rider.group.rotation.x = isBmx ? 0.14 : 0.2;
      rider.headGroup.rotation.x = isBmx ? -0.12 : -0.18;
      rider.leftArm.rotation.set(-0.74, 0, 0.12);
      rider.rightArm.rotation.set(-0.74, 0, -0.12);
      rider.leftForearm.rotation.x = -0.32;
      rider.rightForearm.rotation.x = -0.32;
      rider.restLeftArmX = -0.74;
      rider.restRightArmX = -0.74;
      rider.restLeftArmZ = 0.12;
      rider.restRightArmZ = -0.12;
      rider.restLeftForearmX = -0.32;
      rider.restRightForearmX = -0.32;

      microMobility.tiltGroup.add(rider.group);
      group.add(microMobility.root);
      members.push({ fig: rider, holdLeft: true, holdRight: true });
    } else if (unitKind === 'skater') {
      microMobility = createSkateboardRig(seed);
      const skaterKind: CharacterKind =
        seed % 3 === 0 ? 'rapper' : seed % 3 === 1 ? 'male' : 'female';
      const skater = createDetailedCharacter({
        kind: skaterKind,
        seed: seed * 10 + 3,
      });
      skater.group.position.set(0, 0.105, -0.02);
      skater.group.rotation.y = 0.5;
      skater.headGroup.rotation.y = -0.48;
      skater.leftArm.rotation.set(-0.18, 0, 0.26);
      skater.rightArm.rotation.set(0.18, 0, -0.26);
      skater.leftForearm.rotation.x = -0.36;
      skater.rightForearm.rotation.x = -0.32;
      skater.restLeftArmX = -0.18;
      skater.restRightArmX = 0.18;
      skater.restLeftArmZ = 0.26;
      skater.restRightArmZ = -0.26;
      skater.restLeftForearmX = -0.36;
      skater.restRightForearmX = -0.32;

      microMobility.tiltGroup.add(skater.group);
      group.add(microMobility.root);
      members.push({ fig: skater, holdLeft: true, holdRight: true });
    } else if (unitKind === 'scooter_rider') {
      microMobility = createScooterRig(seed);
      const riderKind: CharacterKind = seed % 2 === 0 ? 'female' : 'male';
      const rider = createDetailedCharacter({
        kind: riderKind,
        seed: seed * 10 + 3,
      });
      rider.group.position.set(0, 0.13, -0.06);
      rider.leftArm.rotation.set(-0.56, 0, 0.08);
      rider.rightArm.rotation.set(-0.56, 0, -0.08);
      rider.leftForearm.rotation.x = -0.44;
      rider.rightForearm.rotation.x = -0.44;
      rider.leftLeg.rotation.x = -0.14;
      rider.leftShin.rotation.x = 0.18;
      rider.rightLeg.rotation.x = 0.1;
      rider.rightShin.rotation.x = 0.14;
      rider.restLeftArmX = -0.56;
      rider.restRightArmX = -0.56;
      rider.restLeftArmZ = 0.08;
      rider.restRightArmZ = -0.08;
      rider.restLeftForearmX = -0.44;
      rider.restRightForearmX = -0.44;

      microMobility.tiltGroup.add(rider.group);
      group.add(microMobility.root);
      members.push({ fig: rider, holdLeft: true, holdRight: true });
    } else if (unitKind === 'monowheel_rider') {
      microMobility = createMonowheelRig(seed);
      const rider = createDetailedCharacter({
        kind: 'male',
        seed: seed * 10 + 3,
      });
      rider.group.position.set(0, 0.165, 0);
      rider.leftLeg.rotation.set(-0.16, 0, 0.08);
      rider.rightLeg.rotation.set(-0.16, 0, -0.08);
      rider.leftShin.rotation.x = 0.28;
      rider.rightShin.rotation.x = 0.28;
      rider.leftArm.rotation.set(-0.1, 0, 0.14);
      rider.rightArm.rotation.set(-0.1, 0, -0.14);
      rider.leftForearm.rotation.x = -0.34;
      rider.rightForearm.rotation.x = -0.34;
      rider.restLeftArmX = -0.1;
      rider.restRightArmX = -0.1;
      rider.restLeftArmZ = 0.14;
      rider.restRightArmZ = -0.14;
      rider.restLeftForearmX = -0.34;
      rider.restRightForearmX = -0.34;

      microMobility.tiltGroup.add(rider.group);
      group.add(microMobility.root);
      members.push({ fig: rider, holdLeft: true, holdRight: true });
    } else if (unitKind === 'family') {
      const isTrio = seed % 3 !== 0;
      const childKind: CharacterKind = seed % 2 === 0 ? 'child_girl' : 'child_boy';

      if (isTrio) {
        const father = createDetailedCharacter({
          kind: 'male',
          seed: seed * 7 + 1,
          leftProp: 'grocery_bag',
          rightProp: 'none',
        });
        father.group.position.set(-0.48, 0, 0);
        father.rightArm.rotation.z = -0.42;
        father.restRightArmZ = -0.42;

        const child = createDetailedCharacter({
          kind: childKind,
          seed: seed * 7 + 2,
        });
        child.group.position.set(0, 0, 0.02);
        child.leftArm.rotation.z = 0.62;
        child.rightArm.rotation.z = -0.62;
        child.restLeftArmZ = 0.62;
        child.restRightArmZ = -0.62;

        const mother = createDetailedCharacter({
          kind: 'female',
          seed: seed * 7 + 3,
          leftProp: 'none',
          rightProp: seed % 2 === 0 ? 'grocery_bag' : 'handbag',
        });
        mother.group.position.set(0.48, 0, 0);
        mother.leftArm.rotation.z = 0.42;
        mother.restLeftArmZ = 0.42;

        group.add(father.group, child.group, mother.group);
        members.push(
          { fig: father, holdLeft: false, holdRight: true },
          { fig: child, holdLeft: true, holdRight: true },
          { fig: mother, holdLeft: true, holdRight: false }
        );
      } else {
        const mother = createDetailedCharacter({
          kind: seed % 4 === 0 ? 'male' : 'female',
          seed: seed * 5 + 4,
          leftProp: 'grocery_bag',
          rightProp: 'none',
        });
        mother.group.position.set(-0.25, 0, 0);
        mother.rightArm.rotation.z = -0.4;
        mother.restRightArmZ = -0.4;

        const child = createDetailedCharacter({
          kind: childKind,
          seed: seed * 5 + 9,
        });
        child.group.position.set(0.25, 0, 0.02);
        child.leftArm.rotation.z = 0.6;
        child.restLeftArmZ = 0.6;

        group.add(mother.group, child.group);
        members.push(
          { fig: mother, holdLeft: false, holdRight: true },
          { fig: child, holdLeft: true, holdRight: false }
        );
      }
    } else if (unitKind === 'dog_walker') {
      const walker = createDetailedCharacter({
        kind: 'female',
        seed: seed * 11 + 3,
        leftProp: seed % 2 === 0 ? 'coffee' : 'handbag',
        rightProp: 'none',
        forceBlackDress: seed % 3 === 0,
      });
      walker.rightArm.rotation.x = -0.18;
      walker.rightArm.rotation.z = 0.14;
      walker.rightForearm.rotation.x = -0.38;
      walker.restRightArmX = -0.18;
      walker.restRightArmZ = 0.14;
      walker.restRightForearmX = -0.38;
      group.add(walker.group);
      members.push({ fig: walker, holdLeft: false, holdRight: true });

      const dog = createDog3D(seed, seed * 3);
      const dogLx = 0.5;
      const dogLz = 0.1;
      dog.root.position.set(dogLx, 0, dogLz);
      group.add(dog.root);

      const leashPts = new Float32Array(5 * 3);
      const leashGeo = track(new THREE.BufferGeometry());
      const leashAttr = new THREE.BufferAttribute(leashPts, 3);
      leashAttr.setUsage(THREE.DynamicDrawUsage);
      leashGeo.setAttribute('position', leashAttr);
      const leashLine = new THREE.Line(leashGeo, leashLineMat);
      leashLine.frustumCulled = false;
      group.add(leashLine);

      dogCompanion = { dog, leashAttr, localX: dogLx, localZ: dogLz };
    } else if (unitKind === 'cart_shopper') {
      const shopper = createDetailedCharacter({
        kind: seed % 2 === 0 ? 'female' : 'male',
        seed: seed * 9 + 2,
      });
      shopper.leftArm.rotation.x = -0.48;
      shopper.rightArm.rotation.x = -0.48;
      shopper.leftForearm.rotation.x = -0.62;
      shopper.rightForearm.rotation.x = -0.62;
      shopper.restLeftArmX = -0.48;
      shopper.restRightArmX = -0.48;
      shopper.restLeftForearmX = -0.62;
      shopper.restRightForearmX = -0.62;

      const cartColors = [0x10b981, 0xe11d48, 0xf59e0b];
      const cart = createPushedShoppingCartMesh(cartColors[seed % 3]);
      cart.position.set(0, 0, 0.64);
      group.add(shopper.group, cart);
      members.push({ fig: shopper, holdLeft: true, holdRight: true });
    } else if (unitKind === 'police') {
      const officer = createDetailedCharacter({
        kind: 'police',
        seed: seed * 7 + 5,
        leftProp: 'none',
        rightProp: 'baton',
      });
      group.add(officer.group);
      members.push({ fig: officer, holdLeft: false, holdRight: false });
    } else if (unitKind === 'rapper') {
      const hasBoombox = seed % 2 === 0;
      const rapper = createDetailedCharacter({
        kind: 'rapper',
        seed: seed * 13 + 1,
        leftProp: 'none',
        rightProp: hasBoombox ? 'boombox' : 'none',
      });
      group.add(rapper.group);
      members.push({ fig: rapper, holdLeft: false, holdRight: hasBoombox });
    } else if (unitKind === 'shopper') {
      const isWoman = seed % 2 === 0;
      const shopper = createDetailedCharacter({
        kind: isWoman ? 'female' : 'male',
        seed: seed * 7 + 6,
        leftProp: 'grocery_bag',
        rightProp: seed % 3 === 0 ? (isWoman ? 'handbag' : 'coffee') : 'grocery_bag',
        forceBlackDress: isWoman && seed % 4 === 0,
      });
      group.add(shopper.group);
      members.push({ fig: shopper, holdLeft: false, holdRight: false });
    } else if (unitKind === 'student_walker') {
      const isFemaleStudent = seed % 2 === 0;
      const student = createDetailedCharacter({
        kind: 'student',
        seed: seed * 17 + 3,
        hasBackpack: true,
        leftProp: seed % 2 === 0 ? 'coffee' : 'phone',
        rightProp: seed % 3 === 0 ? 'phone' : 'none',
      });
      group.add(student.group);
      members.push({ fig: student, holdLeft: false, holdRight: false });
    } else if (unitKind === 'school_kid') {
      const isGirl = seed % 2 === 0;
      const kid = createDetailedCharacter({
        kind: 'school_child',
        seed: seed * 19 + 5,
        hasBackpack: true,
        leftProp: 'none',
        rightProp: seed % 2 === 0 ? 'school_satchel' : 'none',
      });
      group.add(kid.group);
      members.push({ fig: kid, holdLeft: false, holdRight: false });
    } else if (unitKind === 'elderly_citizen') {
      const isElderlyWoman = seed % 2 === 0;
      const elder = createDetailedCharacter({
        kind: isElderlyWoman ? 'elderly_woman' : 'elderly_man',
        seed: seed * 23 + 7,
        leftProp: seed % 2 === 0 ? 'grocery_bag' : 'none',
        rightProp: 'walking_cane',
      });
      group.add(elder.group);
      members.push({ fig: elder, holdLeft: false, holdRight: true });
    } else if (unitKind === 'mom_and_toddler') {
      const isDaughter = seed % 2 === 0;
      // Mother walking calmly
      const mother = createDetailedCharacter({
        kind: 'female',
        seed: seed * 13 + 4,
        leftProp: seed % 2 === 0 ? 'handbag' : 'grocery_bag',
        rightProp: 'none',
      });
      mother.group.position.set(-0.28, 0, 0);
      mother.rightArm.rotation.set(-0.15, 0, -0.38);
      mother.restRightArmX = -0.15;
      mother.restRightArmZ = -0.38;

      // Small toddler holding mother's hand on the sidewalk (daughter carries ice-cream cone)
      const toddler = createDetailedCharacter({
        kind: isDaughter ? 'child_girl' : 'child_boy',
        seed: seed * 13 + 9,
        rightProp: isDaughter ? 'ice_cream' : 'none',
        hasBackpack: true,
      });
      toddler.group.position.set(0.28, 0, 0.02);
      toddler.leftArm.rotation.set(0.1, 0, 0.58);
      toddler.restLeftArmZ = 0.58;

      group.add(mother.group, toddler.group);
      members.push(
        { fig: mother, holdLeft: false, holdRight: true },
        { fig: toddler, holdLeft: true, holdRight: false }
      );
    } else {
      const isWoman = seed % 2 === 1;
      const lProp: HandPropKind =
        seed % 6 === 0
          ? 'grocery_bag'
          : isWoman && seed % 3 === 0
            ? 'handbag'
            : 'none';
      const rProp: HandPropKind =
        seed % 5 === 0
          ? 'coffee'
          : seed % 7 === 0
            ? 'phone'
            : 'none';
      const citizen = createDetailedCharacter({
        kind: isWoman ? 'female' : 'male',
        seed: seed * 11 + 8,
        leftProp: lProp,
        rightProp: rProp,
        forceBlackDress: isWoman && seed % 3 === 0,
      });
      group.add(citizen.group);
      members.push({ fig: citizen, holdLeft: false, holdRight: false });
    }

    return { group, members, dogCompanion, microMobility };
  };

  /**
   * Unified anatomical human knee flexion during walking/jogging:
   * - Thighs swing strictly in the sagittal plane (negative X = forward +Z, positive X = trailing push-off)
   * - Knees flex strictly backward (+X on shin, >= 0.04 rad) peaking at mid-swing clearance while extending near heel strike & stance.
   * - Lateral Z/Y rotation is explicitly zeroed so knees never bow sideways.
   */
  const applyAnatomicalWalkLegs = (
    fig: ArticulatedHuman,
    stridePhase: number,
    thighAmp = 0.4,
    kneeFlexAmp = 0.68
  ) => {
    const s = Math.sin(stridePhase);
    const legMult = fig.baseScale < 0.72 ? 1.18 : 1.0;
    const shinMult = fig.baseScale < 0.72 ? 1.08 : 1.0;
    fig.leftLeg.rotation.set(-s * thighAmp * legMult, 0, 0);
    fig.rightLeg.rotation.set(s * thighAmp * legMult, 0, 0);
    const leftSwingFlex = Math.max(0, Math.cos(stridePhase - 0.16));
    const rightSwingFlex = Math.max(0, -Math.cos(stridePhase - 0.16));
    fig.leftShin.rotation.set((0.05 + leftSwingFlex * kneeFlexAmp) * shinMult, 0, 0);
    fig.rightShin.rotation.set((0.05 + rightSwingFlex * kneeFlexAmp) * shinMult, 0, 0);
  };

  const applyAnatomicalStandLegs = (fig: ArticulatedHuman, dt = 0) => {
    if (dt > 0) {
      fig.leftLeg.rotation.x = THREE.MathUtils.damp(fig.leftLeg.rotation.x, 0, 10, dt);
      fig.rightLeg.rotation.x = THREE.MathUtils.damp(fig.rightLeg.rotation.x, 0, 10, dt);
      fig.leftShin.rotation.x = THREE.MathUtils.damp(fig.leftShin.rotation.x, 0.04, 10, dt);
      fig.rightShin.rotation.x = THREE.MathUtils.damp(fig.rightShin.rotation.x, 0.04, 10, dt);
      fig.leftLeg.rotation.y = 0;
      fig.leftLeg.rotation.z = 0;
      fig.rightLeg.rotation.y = 0;
      fig.rightLeg.rotation.z = 0;
      fig.leftShin.rotation.y = 0;
      fig.leftShin.rotation.z = 0;
      fig.rightShin.rotation.y = 0;
      fig.rightShin.rotation.z = 0;
    } else {
      fig.leftLeg.rotation.set(0, 0, 0);
      fig.rightLeg.rotation.set(0, 0, 0);
      fig.leftShin.rotation.set(0.04, 0, 0);
      fig.rightShin.rotation.set(0.04, 0, 0);
    }
  };

  /**
   * Biomechanical two-bone human, dog & sidewalk micro-mobility kinematics:
   * - True knee flexion & elbow flexion for walkers
   * - Circular crank pedaling, BMX manual wheelies, skateboard street push-strokes,
   *   scooter carving & monowheel self-balancing lean!
   */
  const animatePedestrianUnit = (
    members: UnitMember[],
    dogCompanion: DogCompanionState | null,
    unitKind: PedestrianUnitKind,
    moving: boolean,
    stridePhase: number,
    dt: number,
    microMobility: MicroMobilityState | null = null,
    speedMps = 1.1
  ) => {
    if (microMobility) {
      if (moving) {
        for (let w = 0; w < microMobility.wheels.length; w++) {
          const wh = microMobility.wheels[w];
          wh.pivot.rotation.x += (speedMps * dt) / wh.radius;
        }
      }
      const fig = members[0]?.fig;
      if (!fig) return;

      if (unitKind === 'cyclist' || unitKind === 'bmx_rider') {
        const isBmx = unitKind === 'bmx_rider';
        const pAngle = stridePhase * 0.65;
        const sL = Math.sin(pAngle);
        const cL = Math.cos(pAngle);
        const sR = Math.sin(pAngle + Math.PI);
        const cR = Math.cos(pAngle + Math.PI);

        fig.leftLeg.rotation.set(moving ? -0.68 - sL * 0.36 : -0.5, 0, 0);
        fig.leftShin.rotation.set(moving ? 0.88 + (sL * 0.5 - cL * 0.25) * 0.48 : 0.72, 0, 0);
        fig.rightLeg.rotation.set(moving ? -0.68 - sR * 0.36 : -0.5, 0, 0);
        fig.rightShin.rotation.set(moving ? 0.88 + (sR * 0.5 - cR * 0.25) * 0.48 : 0.72, 0, 0);

        fig.headGroup.rotation.y = moving ? Math.sin(stridePhase * 0.25) * 0.08 : 0;
        if (isBmx && moving) {
          // Occasional smooth BMX manual front-wheel lift around rear axle!
          const manualWave = Math.max(0, Math.sin(stridePhase * 0.14) - 0.74) * 0.62;
          microMobility.tiltGroup.rotation.x = -manualWave;
          microMobility.tiltGroup.rotation.z = Math.sin(stridePhase * 0.35) * 0.05;
        } else {
          microMobility.tiltGroup.rotation.z = moving ? Math.sin(stridePhase * 0.3) * 0.035 : 0;
        }
        return;
      }

      if (unitKind === 'skater') {
        // Periodic skateboard street push-stroke followed by smooth crouch glide!
        const cycle = (stridePhase * 0.16) % (Math.PI * 2);
        const pushing = moving && cycle < 2.2;
        const pushSin = pushing ? Math.sin((cycle / 2.2) * Math.PI * 2) : 0;
        fig.leftLeg.rotation.set(-0.28 - (pushing ? Math.max(0, pushSin) * 0.14 : 0), 0, 0);
        fig.leftShin.rotation.set(0.48 + (pushing ? Math.max(0, pushSin) * 0.18 : 0), 0, 0);
        fig.rightLeg.rotation.set(pushing ? pushSin * 0.52 : -0.22, 0, 0);
        fig.rightShin.rotation.set(pushing ? 0.35 + Math.max(0, -pushSin) * 0.55 : 0.42, 0, 0);
        fig.leftArm.rotation.x = -0.18 - pushSin * 0.24;
        fig.rightArm.rotation.x = 0.18 + pushSin * 0.24;
        microMobility.tiltGroup.rotation.z = moving ? Math.sin(stridePhase * 0.28) * 0.04 : 0;
        return;
      }

      if (unitKind === 'scooter_rider') {
        const carve = moving ? Math.sin(stridePhase * 0.26) : 0;
        microMobility.tiltGroup.rotation.z = carve * 0.045;
        fig.headGroup.rotation.y = -carve * 0.08;
        fig.leftShin.rotation.set(0.18 + Math.abs(carve) * 0.06, 0, 0);
        fig.rightShin.rotation.set(0.14 + Math.abs(carve) * 0.06, 0, 0);
        return;
      }

      if (unitKind === 'monowheel_rider') {
        const carve = moving ? Math.sin(stridePhase * 0.24) : 0;
        microMobility.tiltGroup.rotation.x = moving ? 0.068 : 0;
        microMobility.tiltGroup.rotation.z = carve * 0.06;
        fig.headGroup.rotation.x = moving ? -0.05 : 0;
        fig.headGroup.rotation.y = -carve * 0.1;
        return;
      }
    }

    const s = Math.sin(stridePhase);
    const swing = s * 0.42;
    const familyArmSwing = s * 0.11;

    for (let m = 0; m < members.length; m++) {
      const mem = members[m];
      const fig = mem.fig;

      if (unitKind === 'rapper' && moving) {
        fig.headGroup.rotation.x = Math.sin(stridePhase * 1.5) * 0.11;
        fig.headGroup.rotation.y = Math.sin(stridePhase * 0.75) * 0.14;
      } else {
        fig.headGroup.rotation.x = 0;
        fig.headGroup.rotation.y = moving ? Math.sin(stridePhase * 0.5) * 0.06 : 0;
      }

      if (moving) {
        applyAnatomicalWalkLegs(fig, stridePhase, 0.42, 0.68);

        // Contralateral shoulder + elbow swing (-X bends forearm forward)
        fig.leftArm.rotation.x = mem.holdLeft
          ? fig.restLeftArmX + familyArmSwing
          : unitKind === 'rapper'
            ? -0.25 + Math.sin(stridePhase * 1.5) * 0.28
            : fig.restLeftArmX !== 0
              ? fig.restLeftArmX + swing * 0.1
              : swing * 0.54;

        fig.rightArm.rotation.x = mem.holdRight
          ? fig.restRightArmX - familyArmSwing
          : fig.restRightArmX !== 0
            ? fig.restRightArmX - swing * 0.1
            : -swing * 0.54;

        fig.leftForearm.rotation.x =
          mem.holdLeft || fig.restLeftForearmX < -0.25
            ? fig.restLeftForearmX + Math.sin(stridePhase) * 0.04
            : unitKind === 'rapper'
              ? -0.58 - Math.max(0, Math.sin(stridePhase * 1.5)) * 0.42
              : -(0.14 + Math.max(0, -s) * 0.48);

        fig.rightForearm.rotation.x =
          mem.holdRight || fig.restRightForearmX < -0.25
            ? fig.restRightForearmX - Math.sin(stridePhase) * 0.04
            : -(0.14 + Math.max(0, s) * 0.48);
      } else {
        applyAnatomicalStandLegs(fig, dt);
        fig.leftArm.rotation.x = THREE.MathUtils.damp(
          fig.leftArm.rotation.x,
          fig.restLeftArmX,
          10,
          dt
        );
        fig.rightArm.rotation.x = THREE.MathUtils.damp(
          fig.rightArm.rotation.x,
          fig.restRightArmX,
          10,
          dt
        );
        fig.leftForearm.rotation.x = THREE.MathUtils.damp(
          fig.leftForearm.rotation.x,
          fig.restLeftForearmX,
          10,
          dt
        );
        fig.rightForearm.rotation.x = THREE.MathUtils.damp(
          fig.rightForearm.rotation.x,
          fig.restRightForearmX,
          10,
          dt
        );
      }
    }

    if (dogCompanion) {
      const { dog, leashAttr, localX, localZ } = dogCompanion;
      const trot = moving ? Math.sin(stridePhase * 1.8) * 0.55 : 0;
      dog.flLeg.rotation.x = trot;
      dog.brLeg.rotation.x = trot;
      dog.frLeg.rotation.x = -trot;
      dog.blLeg.rotation.x = -trot;
      dog.tailPivot.rotation.y = Math.sin(stridePhase * 2.2 + 0.5) * 0.42;
      dog.headGroup.rotation.x = moving ? Math.sin(stridePhase * 1.8) * 0.06 : -0.05;

      const walkerScale = members[0]?.fig.baseScale ?? 0.94;
      const handX = 0.22 * walkerScale;
      const handY = 0.94 * walkerScale;
      const handZ = 0.2 - Math.sin(stridePhase) * 0.04;
      const colX = localX;
      const colY = dog.collarHeight;
      const colZ = localZ + 0.14;

      for (let sIdx = 0; sIdx < 5; sIdx++) {
        const t = sIdx / 4;
        const sag = Math.sin(t * Math.PI) * 0.075;
        leashAttr.setXYZ(
          sIdx,
          handX + (colX - handX) * t,
          handY + (colY - handY) * t - sag,
          handZ + (colZ - handZ) * t
        );
      }
      leashAttr.needsUpdate = true;
    }
  };

  /* ==========================================================================
     1. EVENLY DISTRIBUTED STREET PEDESTRIANS + SIDEWALK MICRO-MOBILITY RIDERS
     ========================================================================== */
  const PED_COUNT = 16; // Calm, evenly distributed street walkers & occasional cyclists across 5x5 blocks
  const SIDEWALK_COUNT = 12;
  const PED_VISIBLE_DIST = 375;
  const PED_FULL_DIST = 340;
  const PED_ANIM_DIST = 148;
  const PED_RECYCLE_DIST = 485;

  interface PedestrianAgent {
    group: THREE.Group;
    members: UnitMember[];
    dogCompanion: DogCompanionState | null;
    microMobility: MicroMobilityState | null;
    unitKind: PedestrianUnitKind;
    role: 'sidewalk' | 'crosswalk';
    axis: RoadAxis;
    gridIx: number;
    gridIz: number;
    sideSign: -1 | 1;
    alongCoord: number;
    dirSign: -1 | 1;
    walkSpeed: number;
    stridePhase: number;
    cornerCooldown: number;
    dodgeLatOffset: number;
    wallBlockedTimer: number;
    patrolPauseTimer?: number;
    worldX: number;
    worldZ: number;
  }

  const pedestrians: PedestrianAgent[] = [];
  const humanColliders: HumanActorCollider[] = [];
  const humanCollidersPool: HumanActorCollider[] = [];

  const recordHumanCollider = (wx: number, wz: number, playerX: number, playerZ: number, radius = 0.36) => {
    if (Math.abs(wx - playerX) > 34 || Math.abs(wz - playerZ) > 34) return;
    const idx = humanColliders.length;
    let item = humanCollidersPool[idx];
    if (!item) {
      item = { worldX: wx, worldZ: wz, radius };
      humanCollidersPool.push(item);
    } else {
      item.worldX = wx;
      item.worldZ = wz;
      item.radius = radius;
    }
    humanColliders.push(item);
  };

  // Stratified segment table across all 5x5 city grid blocks around player for uniform yet district-weighted coverage
  const buildStratifiedSegments = (): Array<{
    axis: RoadAxis;
    lineOff: number;
    segOff: number;
    slotInSeg: number;
    slotsTotal: number;
  }> => {
    const list: Array<{
      axis: RoadAxis;
      lineOff: number;
      segOff: number;
      slotInSeg: number;
      slotsTotal: number;
    }> = [];

    const addSeg = (axis: RoadAxis, lineOff: number, segOff: number, slotsTotal: number) => {
      for (let s = 0; s < slotsTotal; s++) {
        list.push({ axis, lineOff, segOff, slotInSeg: s, slotsTotal });
      }
    };

    const axes: RoadAxis[] = ['ns', 'ew'];
    for (const axis of axes) {
      // Line 0: Central Boulevard & Downtown Retail Corridor (dense active pedestrian flows)
      addSeg(axis, 0, 0, 14); // Central plaza intersection
      addSeg(axis, 0, -1, 10);
      addSeg(axis, 0, 1, 10);
      addSeg(axis, 0, -2, 7);
      addSeg(axis, 0, 2, 7);

      // Lines -1 and +1: Urban Residential Blocks & Transit Corridors (lively, families and shoppers)
      for (const lOff of [-1, 1]) {
        addSeg(axis, lOff, 0, 8);
        addSeg(axis, lOff, -1, 7);
        addSeg(axis, lOff, 1, 7);
        addSeg(axis, lOff, -2, 5);
        addSeg(axis, lOff, 2, 5);
      }

      // Lines -2 and +2: Neighborhood Perimeter & Industrial Edges (active sidewalks, but more spaced)
      for (const lOff of [-2, 2]) {
        addSeg(axis, lOff, 0, 6);
        addSeg(axis, lOff, -1, 5);
        addSeg(axis, lOff, 1, 5);
        addSeg(axis, lOff, -2, 4);
        addSeg(axis, lOff, 2, 4);
      }
    }
    return list;
  };

  const STRATIFIED_SEGMENTS = buildStratifiedSegments();

  const getSidewalkLaneOffset = (dirSign: -1 | 1, idx: number, isMicro = false): number => {
    // Dedicated outer sidewalk bike/micro-mobility path (19.12..19.68m) keeps faster cyclists/skaters/scooters
    // 100% clear of walking pedestrians (16.85..18.67m) and bus/tram shelters (15.55..16.05m)!
    if (isMicro) {
      const microSub = (idx % 2) * 0.32;
      return dirSign > 0 ? 19.55 + microSub : 19.12 - microSub;
    }
    // 4 parallel walking channels prevent clumping in dense crowd streams
    const subLane = (idx % 4) * 0.34;
    return dirSign > 0 ? 17.65 + subLane : 16.85 + subLane;
  };

  const respawnPedestrian = (
    p: PedestrianAgent,
    playerX: number,
    playerZ: number,
    idx: number,
    initialSeed: boolean,
    playerHeadingYaw = 0
  ) => {
    const centerIx = Math.round(playerX / CITY_BLOCK_PITCH);
    const centerIz = Math.round(playerZ / CITY_BLOCK_PITCH);
    const h = hash2D(idx * 37 + centerIx * 17, centerIz * 31 + 19);
    const isMicro = isMicroMobilityUnit(p.unitKind);
    const pFwdX = -Math.sin(playerHeadingYaw);
    const pFwdZ = -Math.cos(playerHeadingYaw);
    const domAxis: RoadAxis = Math.abs(pFwdZ) >= Math.abs(pFwdX) ? 'ns' : 'ew';
    const minBehindMeters = initialSeed ? 95 : 210;
    const minRadialDist = initialSeed ? 110 : 380;

    const isSpotStrictlyBehind = (wx: number, wz: number): boolean => {
      const dx = wx - playerX;
      const dz = wz - playerZ;
      const dist = Math.hypot(dx, dz);
      const fwdDot = dx * pFwdX + dz * pFwdZ;
      return fwdDot <= -minBehindMeters && dist >= minRadialDist;
    };

    p.cornerCooldown = 2.0;
    p.dodgeLatOffset = 0;

    if (p.role === 'sidewalk') {
      p.sideSign = ((idx + (h & 1)) & 1) === 0 ? 1 : -1;
      p.dirSign = (h & 2) === 0 ? 1 : -1;

      if (initialSeed) {
        p.axis = domAxis;
        const lineChoices = [0, -1, 1];
        const lineOff = lineChoices[idx % lineChoices.length];
        const axisFwdComp = p.axis === 'ns' ? pFwdZ : pFwdX;
        const behindSign: -1 | 1 = axisFwdComp >= 0 ? -1 : 1;
        const alongBackDist = 115 + ((idx * 37 + (h & 63)) % 185);
        if (p.axis === 'ns') {
          p.gridIx = centerIx + lineOff;
          p.alongCoord = playerZ + behindSign * alongBackDist;
          p.gridIz = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
        } else {
          p.gridIz = centerIz + lineOff;
          p.alongCoord = playerX + behindSign * alongBackDist;
          p.gridIx = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
        }
      } else {
        // Recycle strictly behind the player AND beyond the 375m pedestrian visibility horizon
        const lineChoices = [-1, 0, 1];
        const targetR = 384 + ((h >>> 6) % 28); // 384..412m > PED_VISIBLE_DIST (375m) and < PED_RECYCLE_DIST (485m)
        let placedSidewalk = false;

        for (let attempt = 0; attempt < 6; attempt++) {
          const tryAxis: RoadAxis = attempt < 4 ? domAxis : domAxis === 'ns' ? 'ew' : 'ns';
          const lineOff = lineChoices[(idx + attempt + (h >>> 3)) % lineChoices.length];
          const axisFwdComp = tryAxis === 'ns' ? pFwdZ : pFwdX;

          if (Math.abs(axisFwdComp) > 0.25) {
            const behindSign: -1 | 1 = axisFwdComp >= 0 ? -1 : 1;
            p.axis = tryAxis;
            if (p.axis === 'ns') {
              p.gridIx = centerIx + lineOff;
              const perpDist = Math.abs(p.gridIx * CITY_BLOCK_PITCH - playerX);
              const dz =
                perpDist >= targetR - 25
                  ? 160 + ((h >>> 10) % 90)
                  : Math.sqrt(Math.max(48400, targetR * targetR - perpDist * perpDist));
              p.alongCoord = playerZ + behindSign * dz;
              p.gridIz = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
            } else {
              p.gridIz = centerIz + lineOff;
              const perpDist = Math.abs(p.gridIz * CITY_BLOCK_PITCH - playerZ);
              const dx =
                perpDist >= targetR - 25
                  ? 160 + ((h >>> 10) % 90)
                  : Math.sqrt(Math.max(48400, targetR * targetR - perpDist * perpDist));
              p.alongCoord = playerX + behindSign * dx;
              p.gridIx = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
            }
          } else {
            // Perpendicular sidewalk: choose grid line strictly behind player
            const perpFwdComp = tryAxis === 'ns' ? pFwdX : pFwdZ;
            const behindGridSign = perpFwdComp >= 0 ? -1 : 1;
            p.axis = tryAxis;
            if (p.axis === 'ns') {
              p.gridIx = centerIx + behindGridSign * 2;
              p.alongCoord = playerZ + (((idx + attempt) % 2 === 0 ? 1 : -1) * (120 + (h & 63)));
              p.gridIz = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
            } else {
              p.gridIz = centerIz + behindGridSign * 2;
              p.alongCoord = playerX + (((idx + attempt) % 2 === 0 ? 1 : -1) * (120 + (h & 63)));
              p.gridIx = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
            }
          }

          const laneBandTry = getSidewalkLaneOffset(p.dirSign, idx, isMicro);
          const testX =
            p.axis === 'ns'
              ? evalNsRoadAtZ(p.gridIx, p.alongCoord).centerX + p.sideSign * laneBandTry
              : p.alongCoord;
          const testZ =
            p.axis === 'ns'
              ? p.alongCoord
              : evalEwRoadAtX(p.gridIz, p.alongCoord).centerZ + p.sideSign * laneBandTry;

          if (isSpotStrictlyBehind(testX, testZ) && Math.hypot(testX - playerX, testZ - playerZ) < 465) {
            placedSidewalk = true;
            break;
          }
        }

        if (!placedSidewalk) {
          p.axis = domAxis;
          const lineOff = lineChoices[idx % lineChoices.length];
          const axisFwdComp = p.axis === 'ns' ? pFwdZ : pFwdX;
          const behindSign: -1 | 1 = axisFwdComp >= 0 ? -1 : 1;
          if (p.axis === 'ns') {
            p.gridIx = centerIx + lineOff;
            p.alongCoord = playerZ + behindSign * (392 + (idx % 4) * 8);
            p.gridIz = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
          } else {
            p.gridIz = centerIz + lineOff;
            p.alongCoord = playerX + behindSign * (392 + (idx % 4) * 8);
            p.gridIx = Math.floor(p.alongCoord / CITY_BLOCK_PITCH);
          }
        }

        // Prevent clumping on spawn: nudge alongCoord further behind if another same-band agent is nearby
        const axisFwdComp = p.axis === 'ns' ? pFwdZ : pFwdX;
        const behindSign: -1 | 1 = axisFwdComp >= 0 ? -1 : 1;
        for (let k = 0; k < pedestrians.length; k++) {
          const other = pedestrians[k];
          if (
            other !== p &&
            other.role === 'sidewalk' &&
            isMicroMobilityUnit(other.unitKind) === isMicro &&
            other.axis === p.axis &&
            other.sideSign === p.sideSign &&
            (p.axis === 'ns' ? other.gridIx === p.gridIx : other.gridIz === p.gridIz) &&
            Math.abs(other.alongCoord - p.alongCoord) < 22
          ) {
            p.alongCoord += behindSign * 26;
          }
        }
      }

      const laneBand = getSidewalkLaneOffset(p.dirSign, idx, isMicro);
      if (p.axis === 'ns') {
        const ev = evalNsRoadAtZ(p.gridIx, p.alongCoord);
        p.worldX = ev.centerX + p.sideSign * laneBand;
        p.worldZ = p.alongCoord;
      } else {
        const ev = evalEwRoadAtX(p.gridIz, p.alongCoord);
        p.worldX = p.alongCoord;
        p.worldZ = ev.centerZ + p.sideSign * laneBand;
      }
    } else {
      const cwIdx = idx - SIDEWALK_COUNT;
      // Search candidate intersections strictly BEHIND the player's current facing vector
      const candidates: Array<{ ix: number; iz: number; score: number }> = [];
      for (let ox = -2; ox <= 2; ox++) {
        for (let oz = -2; oz <= 2; oz++) {
          const ix = centerIx + ox;
          const iz = centerIz + oz;
          const wx = ix * CITY_BLOCK_PITCH;
          const wz = iz * CITY_BLOCK_PITCH;
          const dx = wx - playerX;
          const dz = wz - playerZ;
          const dist = Math.hypot(dx, dz);
          const fwdDot = dx * pFwdX + dz * pFwdZ;
          if (initialSeed) {
            if (fwdDot <= -95 && dist >= 115 && dist <= 430) {
              candidates.push({ ix, iz, score: dist });
            }
          } else {
            if (fwdDot <= -190 && dist >= 380 && dist <= 465) {
              candidates.push({ ix, iz, score: Math.abs(dist - 405) });
            }
          }
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.score - b.score);
        const picked = candidates[cwIdx % Math.min(candidates.length, 4)];
        p.gridIx = picked.ix;
        p.gridIz = picked.iz;
      } else {
        // Fallback strictly behind player on dominant axis
        const stepIx = domAxis === 'ew' ? (pFwdX >= 0 ? -1 : 1) * (initialSeed ? 1 : 2) : ((cwIdx % 3) - 1);
        const stepIz = domAxis === 'ns' ? (pFwdZ >= 0 ? -1 : 1) * (initialSeed ? 1 : 2) : ((cwIdx % 3) - 1);
        p.gridIx = centerIx + stepIx;
        p.gridIz = centerIz + stepIz;
      }

      p.axis = cwIdx % 2 === 0 ? 'ns' : 'ew';
      p.sideSign = (cwIdx & 1) === 0 ? 1 : -1;
      p.dirSign = (h & 1) === 0 ? 1 : -1;
      const curbWait = 15.9 + (cwIdx % 4) * 0.4;
      p.alongCoord = p.dirSign * -curbWait;
      const interX = p.gridIx * CITY_BLOCK_PITCH;
      const interZ = p.gridIz * CITY_BLOCK_PITCH;
      const zebraLat = 15.2 + (cwIdx % 4) * 0.62;
      if (p.axis === 'ns') {
        p.worldX = interX + p.alongCoord;
        p.worldZ = interZ + p.sideSign * zebraLat;
      } else {
        p.worldX = interX + p.sideSign * zebraLat;
        p.worldZ = interZ + p.alongCoord;
      }
    }
  };

  const createOneStreetPedestrian = (i: number) => {
    const role: 'sidewalk' | 'crosswalk' = i >= SIDEWALK_COUNT ? 'crosswalk' : 'sidewalk';
    let unitKind: PedestrianUnitKind = 'citizen';
    if (role === 'sidewalk') {
      const uMod = i % 28;
      if (uMod === 27) unitKind = 'monowheel_rider';
      else if (uMod === 2 || uMod === 16) unitKind = 'cyclist';
      else if (uMod === 8) unitKind = 'bmx_rider';
      else if (uMod === 22) unitKind = 'skater';
      else if (uMod === 12 || uMod === 24) unitKind = 'scooter_rider';
      else if (uMod === 4 || uMod === 18) unitKind = 'dog_walker';
      else if (uMod === 6) unitKind = 'family';
      else if (uMod === 14) unitKind = 'rapper';
      else if (uMod === 26) unitKind = 'police';
      else if (uMod === 1 || uMod === 15) unitKind = 'student_walker';
      else if (uMod === 5 || uMod === 19) unitKind = 'school_kid';
      else if (uMod === 7 || uMod === 21) unitKind = 'elderly_citizen';
      else if (uMod === 11 || uMod === 25) unitKind = 'mom_and_toddler';
      else if (uMod % 3 === 0) unitKind = 'shopper';
      else unitKind = 'citizen';
    } else {
      const cwMod = i % 14;
      if (cwMod === 1) unitKind = 'dog_walker';
      else if (cwMod === 3) unitKind = 'student_walker';
      else if (cwMod === 5) unitKind = 'school_kid';
      else if (cwMod === 7) unitKind = 'elderly_citizen';
      else if (cwMod === 9) unitKind = 'mom_and_toddler';
      else if (cwMod === 11) unitKind = 'shopper';
      else if (cwMod === 13) unitKind = 'police';
      else unitKind = 'citizen';
    }

    const vis = buildPedestrianUnitVisuals(unitKind, i + 1);
    vis.group.visible = false;
    highwayGroup.add(vis.group);

    // Realistic speeds: bicycles/BMX ~4.4-5.1 m/s, scooters/monowheel ~4.0-4.6 m/s, skaters ~3.3 m/s, walkers ~0.92-1.15 m/s
    const walkSpeed =
      unitKind === 'cyclist'
        ? 4.6 + (i % 3) * 0.25
        : unitKind === 'bmx_rider'
          ? 4.35 + (i % 2) * 0.25
          : unitKind === 'scooter_rider'
            ? 4.15 + (i % 2) * 0.25
            : unitKind === 'monowheel_rider'
              ? 4.55
              : unitKind === 'skater'
                ? 3.35 + (i % 2) * 0.2
                : unitKind === 'school_kid'
                  ? 1.08 + (i % 2) * 0.05
                  : unitKind === 'student_walker'
                    ? 1.15 + (i % 2) * 0.06
                    : unitKind === 'elderly_citizen'
                      ? 0.92 + (i % 2) * 0.04
                      : unitKind === 'mom_and_toddler'
                        ? 0.96 + (i % 2) * 0.04
                        : unitKind === 'police'
                          ? 1.04
                          : unitKind === 'family'
                            ? 0.98
                            : unitKind === 'rapper'
                              ? 1.08
                              : unitKind === 'dog_walker'
                                ? 1.14
                                : 1.06 + (i % 4) * 0.05;

    const agent: PedestrianAgent = {
      group: vis.group,
      members: vis.members,
      dogCompanion: vis.dogCompanion,
      microMobility: vis.microMobility,
      unitKind,
      role,
      axis: i % 2 === 0 ? 'ns' : 'ew',
      gridIx: 0,
      gridIz: 0,
      sideSign: 1,
      alongCoord: -48,
      dirSign: 1,
      walkSpeed,
      stridePhase: i * 1.15,
      cornerCooldown: 0,
      dodgeLatOffset: 0,
      wallBlockedTimer: 0,
      worldX: 18,
      worldZ: -48,
    };
    pedestrians.push(agent);
    respawnPedestrian(agent, 5.5, -48, i, true);
  };

  /* ==========================================================================
     1B. SUPERMARKET SHOPPERS & HAND-HOLDING FAMILIES
         Strictly 3 named shoppers per supermarket (12 total across up to 4 anchors)!
     ========================================================================== */
  const MAX_MARKET_ANCHORS = 4;
  const AGENTS_PER_SUPERMARKET = SUPERMARKET_SHOPPERS_PER_STORE;
  const SUPERMARKET_AGENT_COUNT = MAX_MARKET_ANCHORS * AGENTS_PER_SUPERMARKET;

  interface SupermarketShopperAgent {
    group: THREE.Group;
    members: UnitMember[];
    dogCompanion: DogCompanionState | null;
    unitKind: PedestrianUnitKind;
    routeVariant: 0 | 1 | 2;
    progress: number;
    speed: number;
    stridePhase: number;
    worldX: number;
    worldZ: number;
    hasSampledPos: boolean;
  }

  const supermarketAgents: SupermarketShopperAgent[] = [];

  const createOneSupermarketAgent = (i: number) => {
    const slotInStore = i % AGENTS_PER_SUPERMARKET;
    const storeIdx = Math.floor(i / AGENTS_PER_SUPERMARKET);
    const namedShopper = SUPERMARKET_AND_CAFE_NAMED_GUESTS[slotInStore];
    const mKind: PedestrianUnitKind =
      slotInStore === 2
        ? 'family'
        : slotInStore === 1
          ? 'cart_shopper'
          : 'shopper';

    const vis = buildPedestrianUnitVisuals(
      mKind,
      namedShopper?.appearance.seed ?? 200 + i * 5
    );
    vis.group.visible = false;
    highwayGroup.add(vis.group);

    supermarketAgents.push({
      group: vis.group,
      members: vis.members,
      dogCompanion: vis.dogCompanion,
      unitKind: mKind,
      routeVariant: (slotInStore % 3) as 0 | 1 | 2,
      progress: ((slotInStore * 0.27) + storeIdx * 0.11) % 1.0,
      speed: namedShopper?.appearance.walkSpeedMps ?? (mKind === 'family' ? 1.18 : 1.28),
      stridePhase: i * 1.4,
      worldX: 0,
      worldZ: 0,
      hasSampledPos: false,
    });
  };

  let cachedMarketAnchors: SupermarketPedestrianAnchor[] = [];
  let lastMarketQueryX = Number.NaN;
  let lastMarketQueryZ = Number.NaN;

  const sampleSupermarketWalkPath = (
    routeVariant: 0 | 1 | 2,
    u01: number
  ): { lx: number; lz: number; dlx: number; dlz: number; paused: boolean } => {
    if (routeVariant === 0) {
      if (u01 < 0.16) {
        const k = u01 / 0.16;
        return { lx: -0.55, lz: 4.5 + k * 3.0, dlx: 0, dlz: 1, paused: false };
      }
      if (u01 < 0.44) {
        const k = (u01 - 0.16) / 0.28;
        return { lx: -0.55 - k * 9.8, lz: 7.5, dlx: -1, dlz: 0, paused: false };
      }
      if (u01 < 0.56) {
        return { lx: -10.35, lz: 7.5 + ((u01 - 0.44) / 0.12) * 1.9, dlx: 0, dlz: 1, paused: false };
      }
      if (u01 < 0.68) {
        return { lx: -10.35, lz: 9.4, dlx: 0, dlz: 1, paused: true };
      }
      if (u01 < 0.9) {
        const k = (u01 - 0.68) / 0.22;
        return { lx: -10.35 + k * 9.8, lz: 7.3, dlx: 1, dlz: 0, paused: false };
      }
      const k = (u01 - 0.9) / 0.1;
      return { lx: -0.55, lz: 7.3 - k * 2.8, dlx: 0, dlz: -1, paused: false };
    }

    if (routeVariant === 1) {
      if (u01 < 0.16) {
        const k = u01 / 0.16;
        return { lx: 0.45, lz: 4.5 + k * 3.1, dlx: 0, dlz: 1, paused: false };
      }
      if (u01 < 0.42) {
        const k = (u01 - 0.16) / 0.26;
        return { lx: 0.45 + k * 13.7, lz: 7.6, dlx: 1, dlz: 0, paused: false };
      }
      if (u01 < 0.52) {
        return { lx: 14.15, lz: 7.6, dlx: 0, dlz: -1, paused: true };
      }
      const k = (u01 - 0.52) / 0.48;
      return { lx: 14.15, lz: 7.6 + k * 21.8, dlx: 0, dlz: 1, paused: false };
    }

    if (u01 < 0.16) {
      const k = u01 / 0.16;
      return { lx: -0.15, lz: 4.5 + k * 3.1, dlx: 0, dlz: 1, paused: false };
    }
    if (u01 < 0.42) {
      const k = (u01 - 0.16) / 0.26;
      return { lx: -0.15 - k * 14.2, lz: 7.6, dlx: -1, dlz: 0, paused: false };
    }
    if (u01 < 0.52) {
      return { lx: -14.35, lz: 7.6, dlx: 0, dlz: -1, paused: true };
    }
    const k = (u01 - 0.52) / 0.48;
    return { lx: -14.35, lz: 7.6 + k * 21.8, dlx: 0, dlz: 1, paused: false };
  };

  /* ==========================================================================
     2. WORLD-ANCHORED 3×3 BLOCK CELL POOL (780m × 780m around player)
        - Curbside Parked Cars & Taxis (LOD culled > 195m)
        - Merged Glass-Roofed Bus Stops with 3 Sculpted Commuters (incl. Black-Dress Woman)
        - Venting Night Manholes + Reflective Road Signs & Street Blades
        - Night Roadwork Zones with Knockable Cones
     ========================================================================== */
  const GRID_RADIUS = 2;
  const CELL_POOL_COUNT = (GRID_RADIUS * 2 + 1) * (GRID_RADIUS * 2 + 1); // 25 cells (±650m)

  const PARKED_SPECS: Array<{
    id: TrafficChassisId;
    body?: string;
    neon: string;
    hazard: boolean;
    baseScale: number;
    tuning?: CarVisualTuning;
  }> = [
    { id: 'taxi_econ', body: '#facc15', neon: '#fbbf24', hazard: true, baseScale: 1.01 },
    { id: 'ferrari_458_glb', neon: '#00ffff', hazard: false, baseScale: 1.04 },
    { id: 'bmw_m4_comp', neon: '#38bdf8', hazard: false, baseScale: 1.04 },
    { id: 'gazelle_marshrutka', body: '#eab308', neon: '#fbbf24', hazard: true, baseScale: 1.03 },
    { id: 'range_rover_sv', neon: '#fbbf24', hazard: false, baseScale: 1.09 },
    { id: 'taxi_cab', body: '#dce4ee', neon: '#fbbf24', hazard: true, baseScale: 1.03 },
    { id: 'g_wagon', neon: '#38bdf8', hazard: false, baseScale: 1.09 },
    { id: 'audi_rs6_avant', neon: '#ef4444', hazard: false, baseScale: 1.07 },
    { id: 'ae86_neo', neon: '#00ffff', hazard: false, baseScale: 0.99 },
    { id: 'taxi_biz', body: '#090d16', neon: '#fde047', hazard: true, baseScale: 1.05 },
    {
      id: 'bmw_m3_cyber',
      body: '#1d4ed8',
      neon: '#38bdf8',
      hazard: true,
      baseScale: 1.03,
      tuning: {
        body: '#1d4ed8',
        neon: '#38bdf8',
        vinylColor: '#e2e8f0',
        windowTint: '#070b16',
        bodyKit: 2,
        spoiler: 2,
        hood: 1,
        roofScoop: 0,
        rimStyle: 1,
        vinylStyle: 1,
      },
    },
    { id: 'porsche_cayenne', neon: '#38bdf8', hazard: false, baseScale: 1.08 },
    { id: 'dodge_charger', neon: '#f59e0b', hazard: false, baseScale: 1.06 },
    { id: 'toyota_supra', neon: '#ff00e5', hazard: false, baseScale: 1.02 },
    { id: 'porsche_911', neon: '#00ffff', hazard: false, baseScale: 1.02 },
    { id: 'cadillac_escalade', neon: '#fbbf24', hazard: true, baseScale: 1.1 },
    { id: 'lambo_urus', neon: '#fbbf24', hazard: false, baseScale: 1.08 },
    { id: 'gtr_r35', neon: '#ef4444', hazard: true, baseScale: 1.04 },
  ];

  const hazardBlinkerGeo = track(new THREE.BoxGeometry(0.2, 0.11, 0.15));
  const hazardBlinkerMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb800').multiplyScalar(1.18) })
  );

  const createParkedVehicleSlot = (seedIdx: number): ParkedCurbVehicle => {
    const spec = PARKED_SPECS[seedIdx % PARKED_SPECS.length];
    const bodyHex =
      spec.body ?? RAINBOW_PAINT_PALETTE[(seedIdx * 7 + 3) % RAINBOW_PAINT_PALETTE.length];
    const car3d = createCar3D(spec.id, bodyHex, spec.neon, false, spec.tuning, false);
    const group = new THREE.Group();
    group.add(car3d.group);
    group.scale.setScalar(spec.baseScale);
    group.visible = false;

    const hazardBlinkers: THREE.Mesh[] = [];
    const bx = Math.max(0.76, car3d.collisionHalfWidth - 0.16);
    const bzF = car3d.collisionHalfLength - 0.04;
    const bzR = -car3d.collisionHalfLength + 0.04;
    for (const sx of [-bx, bx]) {
      for (const sz of [bzF, bzR]) {
        const bm = new THREE.Mesh(hazardBlinkerGeo, hazardBlinkerMat);
        bm.position.set(sx, 0.64, sz);
        bm.visible = false;
        car3d.group.add(bm);
        hazardBlinkers.push(bm);
      }
    }

    highwayGroup.add(group);
    return {
      group,
      car3d,
      active: true,
      worldX: 12.15,
      worldZ: -120 - seedIdx * 40,
      headingYaw: Math.PI,
      halfWidth: car3d.collisionHalfWidth * spec.baseScale,
      halfLength: car3d.collisionHalfLength * spec.baseScale,
      baseScale: spec.baseScale,
      hazardBlinkers,
      hasHazardsOn: spec.hazard,
      nearMissCooldown: 0,
    };
  };

  const parkedVehicles: ParkedCurbVehicle[] = [];

  /* --- Manholes & Steam --- */
  const manholeCanvas = document.createElement('canvas');
  manholeCanvas.width = 128;
  manholeCanvas.height = 128;
  {
    const mctx = manholeCanvas.getContext('2d')!;
    mctx.clearRect(0, 0, 128, 128);
    mctx.fillStyle = '#272938';
    mctx.beginPath();
    mctx.arc(64, 64, 58, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = '#474b66';
    mctx.lineWidth = 6;
    mctx.stroke();
    mctx.strokeStyle = '#181924';
    mctx.lineWidth = 3;
    for (let r = 18; r <= 44; r += 13) {
      mctx.beginPath();
      mctx.arc(64, 64, r, 0, Math.PI * 2);
      mctx.stroke();
    }
    for (let a = 0; a < 6; a++) {
      const ang = (a * Math.PI) / 3;
      mctx.beginPath();
      mctx.moveTo(64 + Math.cos(ang) * 14, 64 + Math.sin(ang) * 14);
      mctx.lineTo(64 + Math.cos(ang) * 54, 64 + Math.sin(ang) * 54);
      mctx.stroke();
    }
  }
  const manholeTex = track(new THREE.CanvasTexture(manholeCanvas));
  manholeTex.colorSpace = THREE.SRGBColorSpace;
  const manholeMat = track(
    new THREE.MeshStandardMaterial({
      map: manholeTex,
      transparent: true,
      roughness: 0.45,
      metalness: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const manholeGeo = track(new THREE.PlaneGeometry(1.18, 1.18));
  manholeGeo.rotateX(-Math.PI / 2);

  const MANHOLE_PER_CELL = 3;
  const MANHOLE_COUNT = CELL_POOL_COUNT * MANHOLE_PER_CELL;
  const manholeMesh = new THREE.InstancedMesh(manholeGeo, manholeMat, MANHOLE_COUNT);
  manholeMesh.frustumCulled = false;
  highwayGroup.add(manholeMesh);

  const manholeCoords: Array<{ x: number; z: number; rotY: number; venting: boolean }> =
    Array.from({ length: MANHOLE_COUNT }, () => ({ x: 0, z: 0, rotY: 0, venting: false }));

  const STEAM_PUFFS = 48;
  const steamGeo = track(new THREE.DodecahedronGeometry(0.42, 1));
  const steamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, STEAM_PUFFS);
  steamInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  steamInst.frustumCulled = false;
  highwayGroup.add(steamInst);

  /* --- Roadside Signs & Street Name Blades --- */
  const signAtlasTex = track(createRoadSignAtlasTexture(maxAnisotropy));
  const signFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: signAtlasTex,
      emissiveMap: signAtlasTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.34,
      roughness: 0.52,
      metalness: 0.12,
      side: THREE.DoubleSide,
    })
  );
  const signPoleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.75 })
  );
  const signPoleGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 3.1, 6));
  const signFaceGeos = [
    track(makeTilePlane(0.86, 0.86, 0, 0)),
    track(makeTilePlane(0.86, 0.86, 1, 0)),
    track(makeTilePlane(0.86, 0.86, 2, 0)),
    track(makeTilePlane(0.95, 0.95, 3, 0)),
  ];
  const bladeGeos = [
    track(makeTilePlane(1.75, 0.68, 0, 1)),
    track(makeTilePlane(1.75, 0.68, 1, 1)),
    track(makeTilePlane(1.75, 0.68, 2, 1)),
    track(makeTilePlane(1.75, 0.68, 3, 1)),
  ];

  interface RoadsideSignSlot {
    root: THREE.Group;
    face: THREE.Mesh;
    blade: THREE.Mesh;
    worldX: number;
    worldZ: number;
    baseRotY: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rotX: number;
    rotZ: number;
    hitTimer: number;
    knocked: boolean;
    settled: boolean;
  }

  const createRoadsideSignSlot = (): RoadsideSignSlot => {
    const root = new THREE.Group();
    const pole = new THREE.Mesh(signPoleGeo, signPoleMat);
    pole.position.y = 1.55;
    const face = new THREE.Mesh(signFaceGeos[0], signFaceMat);
    face.position.set(0, 2.75, 0.06);
    const blade = new THREE.Mesh(bladeGeos[0], signFaceMat);
    blade.position.set(0.55, 3.18, 0.06);
    root.add(pole, face, blade);
    root.visible = false;
    highwayGroup.add(root);
    return {
      root,
      face,
      blade,
      worldX: 0,
      worldZ: 0,
      baseRotY: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      hitTimer: 0,
      knocked: false,
      settled: false,
    };
  };

  /* --- Dynamic Knockable Sidewalk & Courtyard Trash Urn Pool --- */
  const trashUrnGeo = getOrBakeParts('dynamic_sidewalk_trash_urn_v1', () => [
    { geo: unitCyl, hex: 0x1e293b, pos: [0, 0.39, 0], scale: [0.26, 0.78, 0.26] },
    { geo: unitCyl, hex: 0x78350f, pos: [0, 0.41, 0], scale: [0.268, 0.52, 0.268] },
    { geo: unitCyl, hex: 0x334155, pos: [0, 0.89, 0], scale: [0.28, 0.12, 0.28] },
    { geo: unitBox, hex: 0x475569, pos: [0, 0.81, 0], scale: [0.06, 0.16, 0.48] },
  ]);
  interface KnockableTrashUrnSlot {
    mesh: THREE.Mesh;
    key: string;
    baseX: number;
    baseZ: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rotX: number;
    rotZ: number;
    hitTimer: number;
    knocked: boolean;
    settled: boolean;
  }
  const MAX_TRASH_URNS = 72;
  const trashUrnPool: KnockableTrashUrnSlot[] = Array.from({ length: MAX_TRASH_URNS }, () => {
    const mesh = new THREE.Mesh(trashUrnGeo, humanVertexMat);
    mesh.visible = false;
    highwayGroup.add(mesh);
    return {
      mesh,
      key: '',
      baseX: 0,
      baseZ: 0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      hitTimer: 0,
      knocked: false,
      settled: false,
    };
  });
  let cachedTrashAnchors: BlockTrashBinAnchor[] = [];
  let lastTrashQueryX = Number.NaN;
  let lastTrashQueryZ = Number.NaN;

  /* --- Merged Glass-Roofed Bus Stop Shelters with 3 Sculpted Commuters --- */
  const shelterFrameMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.82 })
  );
  const shelterGlassMat = track(
    createAdaptivePbrMaterial({
      color: 0x1e3a5f,
      metalness: 0.12,
      roughness: 0.08,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const shelterBenchMat = track(
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.62, metalness: 0.12 })
  );
  const shelterLightBarMat = track(new THREE.MeshBasicMaterial({ color: 0xe6d6ad }));
  const busFlagMat = track(new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
  const scheduleTex = track(createBusStopScheduleTexture(maxAnisotropy));
  const scheduleMat = track(
    new THREE.MeshStandardMaterial({
      map: scheduleTex,
      emissiveMap: scheduleTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.42,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );

  const stopPoolCanvas = document.createElement('canvas');
  stopPoolCanvas.width = 128;
  stopPoolCanvas.height = 128;
  {
    const sctx = stopPoolCanvas.getContext('2d')!;
    const sg = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    sg.addColorStop(0, 'rgba(254, 243, 199, 0.22)');
    sg.addColorStop(0.55, 'rgba(251, 191, 36, 0.09)');
    sg.addColorStop(1, 'rgba(251, 191, 36, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
  }
  const stopPoolTex = track(new THREE.CanvasTexture(stopPoolCanvas));
  stopPoolTex.colorSpace = THREE.SRGBColorSpace;
  const stopPoolMat = track(
    new THREE.MeshBasicMaterial({
      map: stopPoolTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.NormalBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  // Pre-merged static shelter geometries (cuts 14 child meshes per bus stop down to 2!)
  const tmpPostGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.55, 8);
  const tmpRoofTrimGeo = new THREE.BoxGeometry(2.12, 0.09, 4.86);
  const tmpLightboxGeo = new THREE.BoxGeometry(1.08, 1.92, 0.14);
  const tmpBenchLegGeo = new THREE.BoxGeometry(0.42, 0.44, 0.08);
  const tmpBinGeo = new THREE.CylinderGeometry(0.2, 0.17, 0.68, 8);
  const tmpFlagPoleGeo = new THREE.CylinderGeometry(0.04, 0.045, 3.25, 6);
  const mergedShelterFrameGeo = track(
    bakeStaticMeshParts([
      { geo: tmpPostGeo, pos: [0.82, 1.28, -2.15] },
      { geo: tmpPostGeo, pos: [0.82, 1.28, 0] },
      { geo: tmpPostGeo, pos: [0.82, 1.28, 2.15] },
      { geo: tmpPostGeo, pos: [-0.62, 1.28, -2.15] },
      { geo: tmpPostGeo, pos: [-0.62, 1.28, 2.15] },
      { geo: tmpRoofTrimGeo, pos: [0.05, 2.58, 0] },
      { geo: tmpLightboxGeo, pos: [0.08, 1.22, 2.16] },
      { geo: tmpBenchLegGeo, pos: [0.46, 0.23, -1.25] },
      { geo: tmpBenchLegGeo, pos: [0.46, 0.23, 0.75] },
      { geo: tmpBinGeo, pos: [0.54, 0.35, -2.55] },
      { geo: tmpFlagPoleGeo, pos: [-0.78, 1.62, 2.75] },
    ])
  );
  tmpPostGeo.dispose();
  tmpRoofTrimGeo.dispose();
  tmpLightboxGeo.dispose();
  tmpBenchLegGeo.dispose();
  tmpBinGeo.dispose();
  tmpFlagPoleGeo.dispose();

  const tmpRoofGlassGeo = new THREE.BoxGeometry(2.05, 0.07, 4.8);
  const tmpBackGlassGeo = new THREE.PlaneGeometry(4.5, 2.15);
  const tmpSideGlassGeo = new THREE.PlaneGeometry(1.75, 2.15);
  const mergedShelterGlassGeo = track(
    bakeStaticMeshParts([
      { geo: tmpRoofGlassGeo, pos: [0.05, 2.61, 0] },
      { geo: tmpBackGlassGeo, pos: [0.81, 1.28, 0], rot: [0, -Math.PI / 2, 0] },
      { geo: tmpSideGlassGeo, pos: [0.08, 1.28, -2.15] },
    ])
  );
  tmpRoofGlassGeo.dispose();
  tmpBackGlassGeo.dispose();
  tmpSideGlassGeo.dispose();

  const tmpSchedFaceGeo = new THREE.PlaneGeometry(0.94, 1.78);
  const mergedScheduleFacesGeo = track(
    bakeStaticMeshParts([
      { geo: tmpSchedFaceGeo, pos: [0.08, 1.22, 2.08], rot: [0, Math.PI, 0] },
      { geo: tmpSchedFaceGeo, pos: [0.08, 1.22, 2.24] },
    ])
  );
  tmpSchedFaceGeo.dispose();

  const shelterBenchSeatGeo = track(new THREE.BoxGeometry(0.48, 0.07, 2.65));
  const shelterCeilingLedGeo = track(new THREE.BoxGeometry(0.22, 0.04, 4.1));
  const shelterFloorPoolGeo = track(new THREE.PlaneGeometry(4.4, 6.6));
  shelterFloorPoolGeo.rotateX(-Math.PI / 2);
  const shelterFlagSignGeo = track(new THREE.BoxGeometry(0.52, 0.56, 0.07));

  type WaiterBoardingState = 'idle' | 'standing_up' | 'walking_to_door' | 'entered';

  interface WaitingPassenger {
    fig: ArticulatedHuman;
    phaseOffset: number;
    isSeatedHome: boolean;
    baseLocalX: number;
    baseLocalY: number;
    baseLocalZ: number;
    baseLocalYaw: number;
    localX: number;
    localZ: number;
    walkSpeedMps: number;
    standUp01: number;
    boardingState: WaiterBoardingState;
    boardDelaySec: number;
    stridePhase: number;
  }

  interface BusStopShelterSlot {
    root: THREE.Group;
    passengerGroup: THREE.Group;
    passengers: WaitingPassenger[];
    zoneInfo: BusStopZoneInfo;
    ensurePassengers?: () => void;
  }

  const pendingPassengerInits: Array<() => void> = [];
  const enqueuePassengerInit = (fn?: () => void) => {
    if (!fn) return;
    if (!pendingPassengerInits.includes(fn)) pendingPassengerInits.push(fn);
  };

  const applyWaitingPassengerSitOrStandPose = (
    pax: WaitingPassenger,
    standFrac: number,
    stridePhase: number,
    isWalking: boolean,
    elapsedNow: number
  ) => {
    const f = pax.fig;
    const clamped = Math.max(0, Math.min(1, standFrac));
    const sitBend = 1 - clamped;
    const sitY = computeDynamicSeatedLocalY(0.515, f.baseScale);
    const benchForwardStep = pax.isSeatedHome ? clamped * 0.28 : 0;
    const fwdX = Math.sin(pax.baseLocalYaw) * benchForwardStep;
    const fwdZ = Math.cos(pax.baseLocalYaw) * benchForwardStep;
    f.group.position.set(
      pax.localX + fwdX,
      THREE.MathUtils.lerp(sitY, pax.baseLocalY, clamped),
      pax.localZ + fwdZ
    );

    if (sitBend > 0.02) {
      f.leftLeg.rotation.set((-Math.PI / 2) * sitBend, 0, 0);
      f.rightLeg.rotation.set((-Math.PI / 2) * sitBend, 0, 0);
      f.leftShin.rotation.set((Math.PI / 2) * sitBend, 0, 0);
      f.rightShin.rotation.set((Math.PI / 2) * sitBend, 0, 0);
      f.leftArm.rotation.x = f.restLeftArmX - 0.14 * sitBend;
      f.rightArm.rotation.x = f.restRightArmX - 0.14 * sitBend;
      f.leftForearm.rotation.x = f.restLeftForearmX - 0.2 * sitBend;
      f.rightForearm.rotation.x = f.restRightForearmX - 0.2 * sitBend;
      f.headGroup.rotation.y = Math.sin(elapsedNow * 0.95 + pax.phaseOffset) * 0.22;
    } else if (isWalking) {
      const sw = Math.sin(stridePhase) * 0.42;
      applyAnatomicalWalkLegs(f, stridePhase, 0.42, 0.68);
      f.leftArm.rotation.x = f.restLeftArmX + sw * 0.34;
      f.rightArm.rotation.x = f.restRightArmX - sw * 0.34;
      f.leftArm.rotation.z = f.restLeftArmZ;
      f.rightArm.rotation.z = f.restRightArmZ;
      f.leftForearm.rotation.x = f.restLeftForearmX;
      f.rightForearm.rotation.x = f.restRightForearmX;
      f.headGroup.rotation.y = 0;
    } else {
      applyAnatomicalStandLegs(f);
      f.leftArm.rotation.x = f.restLeftArmX;
      f.rightArm.rotation.x = f.restRightArmX;
      f.leftArm.rotation.z = f.restLeftArmZ;
      f.rightArm.rotation.z = f.restRightArmZ;
      f.leftForearm.rotation.x = f.restLeftForearmX;
      f.rightForearm.rotation.x = f.restRightForearmX;
      f.headGroup.rotation.y = Math.sin(elapsedNow * 0.95 + pax.phaseOffset) * 0.24;
    }
  };

  const resetWaitingPassengersList = (list: WaitingPassenger[]) => {
    for (let i = 0; i < list.length; i++) {
      const pax = list[i];
      pax.localX = pax.baseLocalX;
      pax.localZ = pax.baseLocalZ;
      pax.standUp01 = pax.isSeatedHome ? 0 : 1;
      pax.boardingState = 'idle';
      pax.boardDelaySec = 0;
      pax.stridePhase = 0;
      pax.fig.group.visible = true;
      pax.fig.group.rotation.y = pax.baseLocalYaw;
      applyWaitingPassengerSitOrStandPose(pax, pax.standUp01, 0, false, 0);
    }
  };

  const createDiverseWaitingPassengers = (
    passengerGroup: THREE.Group,
    seedIdx: number,
    isTramStop: boolean,
    isMarshrutkaStop: boolean
  ): WaitingPassenger[] => {
    const specs: Array<{
      kind: CharacterKind;
      seed: number;
      leftProp: HandPropKind;
      rightProp: HandPropKind;
      hasBackpack?: boolean;
      forceBlackDress?: boolean;
      isSeatedHome: boolean;
      x: number;
      y: number;
      z: number;
      yaw: number;
      walkSpeedMps: number;
      phaseOffset: number;
    }> = [
      // 0: Elderly man with walking cane seated on bench (slow careful walk 0.84 m/s)
      {
        kind: 'elderly_man',
        seed: seedIdx * 7 + (isMarshrutkaStop ? 23 : 11),
        leftProp: 'none',
        rightProp: 'walking_cane',
        isSeatedHome: true,
        x: 0.44,
        y: 0.03,
        z: -0.58,
        yaw: -Math.PI / 2,
        walkSpeedMps: 0.84,
        phaseOffset: seedIdx * 1.3 + 0.5,
      },
      // 1: Middle-aged woman standing with handbag/phone (steady 1.44 m/s)
      {
        kind: 'female',
        seed: seedIdx * 7 + 19,
        leftProp: 'handbag',
        rightProp: seedIdx % 2 === 0 ? 'phone' : 'none',
        forceBlackDress: !isTramStop && !isMarshrutkaStop && seedIdx % 2 === 0,
        isSeatedHome: false,
        x: -0.24,
        y: 0.03,
        z: 0.96,
        yaw: -Math.PI / 2 - 0.12,
        walkSpeedMps: 1.44,
        phaseOffset: seedIdx * 1.7 + 1.9,
      },
      // 2: School child / kid with satchel & no heavy luggage (quick agile 1.78 m/s)
      {
        kind: seedIdx % 2 === 0 ? 'school_child' : 'child_boy',
        seed: seedIdx * 7 + 29,
        leftProp: 'none',
        rightProp: 'school_satchel',
        hasBackpack: true,
        isSeatedHome: false,
        x: -0.34,
        y: 0.03,
        z: -1.42,
        yaw: -Math.PI / 2 + 0.18,
        walkSpeedMps: 1.78,
        phaseOffset: seedIdx * 1.6 + 2.8,
      },
      // 3: Elderly woman seated on bench with heavy rolling wheeled suitcase (0.90 m/s)
      {
        kind: 'elderly_woman',
        seed: seedIdx * 7 + 43,
        leftProp: 'rolling_luggage',
        rightProp: 'none',
        isSeatedHome: true,
        x: 0.44,
        y: 0.03,
        z: 0.32,
        yaw: -Math.PI / 2,
        walkSpeedMps: 0.9,
        phaseOffset: seedIdx * 2.1 + 3.2,
      },
      // 4: Student / young woman with backpack (brisk 1.68 m/s)
      {
        kind: seedIdx % 3 === 0 ? 'child_girl' : 'student',
        seed: seedIdx * 7 + 57,
        leftProp: 'none',
        rightProp: 'phone',
        hasBackpack: true,
        isSeatedHome: false,
        x: 0.12,
        y: 0.03,
        z: 1.78,
        yaw: -Math.PI / 2 + 0.32,
        walkSpeedMps: 1.68,
        phaseOffset: seedIdx * 1.4 + 4.2,
      },
      // 5: Working adult (builder / musician / office) with rolling suitcase or grocery bag
      {
        kind: seedIdx % 3 === 0 ? 'builder' : seedIdx % 3 === 1 ? 'musician' : 'male',
        seed: seedIdx * 7 + 69,
        leftProp: seedIdx % 2 === 0 ? 'rolling_luggage' : 'grocery_bag',
        rightProp: seedIdx % 2 === 0 ? 'none' : 'coffee',
        isSeatedHome: false,
        x: -0.18,
        y: 0.03,
        z: -0.74,
        yaw: -Math.PI / 2 - 0.22,
        walkSpeedMps: seedIdx % 2 === 0 ? 1.02 : 1.38,
        phaseOffset: seedIdx * 2.3 + 0.9,
      },
    ];

    const list: WaitingPassenger[] = [];
    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      // Build with seated: false so hip/knee joints can smoothly bend from sitting to standing!
      const fig = createDetailedCharacter({
        kind: sp.kind,
        seed: sp.seed,
        leftProp: sp.leftProp,
        rightProp: sp.rightProp,
        forceBlackDress: sp.forceBlackDress,
        hasBackpack: sp.hasBackpack,
        seated: false,
      });
      passengerGroup.add(fig.group);
      const pax: WaitingPassenger = {
        fig,
        phaseOffset: sp.phaseOffset,
        isSeatedHome: sp.isSeatedHome,
        baseLocalX: sp.x,
        baseLocalY: sp.y,
        baseLocalZ: sp.z,
        baseLocalYaw: sp.yaw,
        localX: sp.x,
        localZ: sp.z,
        walkSpeedMps: sp.walkSpeedMps,
        standUp01: sp.isSeatedHome ? 0 : 1,
        boardingState: 'idle',
        boardDelaySec: 0,
        stridePhase: 0,
      };
      fig.group.rotation.y = sp.yaw;
      applyWaitingPassengerSitOrStandPose(pax, pax.standUp01, 0, false, 0);
      list.push(pax);
    }
    return list;
  };

  const busStopZones: BusStopZoneInfo[] = [];
  const tramStopZones: BusStopZoneInfo[] = [];
  const marshrutkaStopZones: BusStopZoneInfo[] = [];
  const terminalStationZones: TerminalStationZoneInfo[] = [];
  const gaiCheckpointZones: GaiCheckpointZoneInfo[] = [];

  // Dedicated Crimson-and-Cream Tram Stop Schedule & Flag Sign Material (for sparse tramway corridors!)
  const tramFlagMat = track(new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  const marshrutkaFlagMat = track(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const tramSafetyStripGeo = track(new THREE.BoxGeometry(0.42, 0.032, 5.2));
  const tramSafetyStripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x785008,
      emissiveIntensity: 0.16,
      roughness: 0.72,
    })
  );
  const tramScheduleCanvas = document.createElement('canvas');
  tramScheduleCanvas.width = 256;
  tramScheduleCanvas.height = 512;
  {
    const tctx = tramScheduleCanvas.getContext('2d')!;
    tctx.fillStyle = '#0f172a';
    tctx.fillRect(0, 0, 256, 512);
    tctx.fillStyle = '#dc2626';
    tctx.fillRect(0, 0, 256, 118);
    tctx.fillStyle = '#fbbf24';
    tctx.fillRect(0, 118, 256, 10);
    tctx.fillStyle = '#ffffff';
    tctx.font = '900 44px system-ui, sans-serif';
    tctx.textAlign = 'center';
    tctx.fillText('ТРАМВАЙ', 128, 56);
    tctx.font = '800 22px system-ui, sans-serif';
    tctx.fillStyle = '#fef3c7';
    tctx.fillText('ОСТАНОВКА • ЛИНИИ Т-1 / Т-3', 128, 96);

    tctx.fillStyle = '#1e293b';
    tctx.fillRect(18, 148, 220, 140);
    tctx.strokeStyle = '#fbbf24';
    tctx.lineWidth = 4;
    tctx.strokeRect(18, 148, 220, 140);
    tctx.fillStyle = '#facc15';
    tctx.font = '900 38px system-ui, sans-serif';
    tctx.fillText('Т-1 · Т-3 · Т-5', 128, 204);
    tctx.fillStyle = '#f8fafc';
    tctx.font = '700 20px system-ui, sans-serif';
    tctx.fillText('МЭРИЯ — Ж/Д ВОКЗАЛ', 128, 242);
    tctx.fillStyle = '#38bdf8';
    tctx.font = '700 18px system-ui, sans-serif';
    tctx.fillText('ИНТЕРВАЛ: 4 МИН', 128, 272);

    tctx.fillStyle = '#e2e8f0';
    tctx.font = '700 19px system-ui, sans-serif';
    tctx.fillText('05:30 — 01:00 ЕЖЕДНЕВНО', 128, 344);
    tctx.fillStyle = '#dc2626';
    tctx.fillRect(24, 384, 208, 86);
    tctx.fillStyle = '#ffffff';
    tctx.font = '900 26px system-ui, sans-serif';
    tctx.fillText('ВНИМАНИЕ!', 128, 422);
    tctx.font = '700 18px system-ui, sans-serif';
    tctx.fillText('БЕРЕГИСЬ ТРАМВАЯ', 128, 452);
  }
  const tramScheduleTex = track(new THREE.CanvasTexture(tramScheduleCanvas));
  tramScheduleTex.colorSpace = THREE.SRGBColorSpace;
  tramScheduleTex.anisotropy = maxAnisotropy;
  const tramScheduleMat = track(
    new THREE.MeshStandardMaterial({
      map: tramScheduleTex,
      emissiveMap: tramScheduleTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.44,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );

  // Dedicated Yellow-and-Graphite Marshrutka Stop Schedule Material («МАРШРУТНОЕ ТАКСИ»)
  const marshrutkaScheduleCanvas = document.createElement('canvas');
  marshrutkaScheduleCanvas.width = 256;
  marshrutkaScheduleCanvas.height = 512;
  {
    const mctx = marshrutkaScheduleCanvas.getContext('2d')!;
    mctx.fillStyle = '#0b0f19';
    mctx.fillRect(0, 0, 256, 512);
    mctx.fillStyle = '#eab308';
    mctx.fillRect(0, 0, 256, 122);
    mctx.fillStyle = '#111827';
    mctx.fillRect(0, 122, 256, 10);
    mctx.fillStyle = '#090d16';
    mctx.font = '900 34px system-ui, sans-serif';
    mctx.textAlign = 'center';
    mctx.fillText('МАРШРУТКА', 128, 52);
    mctx.font = '800 20px system-ui, sans-serif';
    mctx.fillText('МАРШРУТНОЕ ТАКСИ', 128, 92);

    mctx.fillStyle = '#1e293b';
    mctx.fillRect(16, 150, 224, 152);
    mctx.strokeStyle = '#facc15';
    mctx.lineWidth = 4;
    mctx.strokeRect(16, 150, 224, 152);
    mctx.fillStyle = '#fde047';
    mctx.font = '900 32px system-ui, sans-serif';
    mctx.fillText('М-12 · М-27', 128, 198);
    mctx.fillText('М-44 · М-51', 128, 238);
    mctx.fillStyle = '#f8fafc';
    mctx.font = '700 18px system-ui, sans-serif';
    mctx.fillText('ИНТЕРВАЛ: 3 МИН', 128, 280);

    mctx.fillStyle = '#f59e0b';
    mctx.fillRect(22, 336, 212, 118);
    mctx.fillStyle = '#090d16';
    mctx.font = '900 24px system-ui, sans-serif';
    mctx.fillText('ПОСАДКА', 128, 378);
    mctx.font = '800 19px system-ui, sans-serif';
    mctx.fillText('ЭКСПРЕСС ПО ГОРОДУ', 128, 412);
    mctx.fillText('ОПЛАТА КАРТОЙ / QR', 128, 438);
  }
  const marshrutkaScheduleTex = track(new THREE.CanvasTexture(marshrutkaScheduleCanvas));
  marshrutkaScheduleTex.colorSpace = THREE.SRGBColorSpace;
  marshrutkaScheduleTex.anisotropy = maxAnisotropy;
  const marshrutkaScheduleMat = track(
    new THREE.MeshStandardMaterial({
      map: marshrutkaScheduleTex,
      emissiveMap: marshrutkaScheduleTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.44,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
  );

  const createBusStopShelterSlot = (
    seedIdx: number,
    stopMode: 'bus' | 'tram' | 'marshrutka' = 'bus'
  ): BusStopShelterSlot => {
    const isTramStop = stopMode === 'tram';
    const isMarshrutkaStop = stopMode === 'marshrutka';
    const root = new THREE.Group();
    root.visible = false;

    const frameMesh = new THREE.Mesh(mergedShelterFrameGeo, shelterFrameMat);
    const glassMesh = new THREE.Mesh(mergedShelterGlassGeo, shelterGlassMat);
    const schedMesh = new THREE.Mesh(
      mergedScheduleFacesGeo,
      isTramStop
        ? tramScheduleMat
        : isMarshrutkaStop
          ? marshrutkaScheduleMat
          : scheduleMat
    );

    const ceilingLed = new THREE.Mesh(shelterCeilingLedGeo, shelterLightBarMat);
    ceilingLed.position.set(0.02, 2.52, 0);

    const benchSeat = new THREE.Mesh(shelterBenchSeatGeo, shelterBenchMat);
    benchSeat.position.set(0.46, 0.48, -0.25);

    const flagSign = new THREE.Mesh(
      shelterFlagSignGeo,
      isTramStop ? tramFlagMat : isMarshrutkaStop ? marshrutkaFlagMat : busFlagMat
    );
    flagSign.position.set(-0.78, 2.98, 2.75);

    const floorPool = new THREE.Mesh(shelterFloorPoolGeo, stopPoolMat);
    floorPool.position.set(-0.25, 0.024, 0);

    root.add(frameMesh, glassMesh, schedMesh, ceilingLed, benchSeat, flagSign, floorPool);
    if (isTramStop || isMarshrutkaStop) {
      const safetyStrip = new THREE.Mesh(tramSafetyStripGeo, tramSafetyStripMat);
      safetyStrip.position.set(-0.88, 0.022, 0);
      root.add(safetyStrip);
    }

    const passengerGroup = new THREE.Group();
    const passengers: WaitingPassenger[] = [];
    let passengersBuilt = false;
    const ensurePassengers = () => {
      if (passengersBuilt) return;
      passengersBuilt = true;
      const built = createDiverseWaitingPassengers(
        passengerGroup,
        seedIdx,
        isTramStop,
        isMarshrutkaStop
      );
      for (let i = 0; i < built.length; i++) passengers.push(built[i]);
    };

    root.add(passengerGroup);
    highwayGroup.add(root);

    const zoneInfo: BusStopZoneInfo = {
      active: false,
      worldX: 0,
      worldZ: 0,
      axis: 'ns',
      gridLine: 0,
      travelSign: -1,
      alongCoord: 0,
    };
    if (isTramStop) {
      tramStopZones.push(zoneInfo);
    } else if (isMarshrutkaStop) {
      marshrutkaStopZones.push(zoneInfo);
    } else {
      busStopZones.push(zoneInfo);
    }

    return { root, passengerGroup, passengers, zoneInfo, ensurePassengers };
  };

  // Pooled Sidewalk Marshrutka Stage (bench + waiting diverse passengers + alighting pool)
  // Ensures 100% of route stops always feature seated/standing commuters walking on foot!
  const marshStageGroup = new THREE.Group();
  marshStageGroup.visible = false;
  const marshStageBench = new THREE.Mesh(shelterBenchSeatGeo, shelterBenchMat);
  marshStageBench.position.set(0.46, 0.48, -0.25);
  const marshStageLegA = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.4, 0.46, 0.12)),
    shelterFrameMat
  );
  marshStageLegA.position.set(0.46, 0.24, -1.25);
  const marshStageLegB = new THREE.Mesh(marshStageLegA.geometry, shelterFrameMat);
  marshStageLegB.position.set(0.46, 0.24, 0.75);
  const marshStagePost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.055, 0.055, 3.0, 10)),
    shelterFrameMat
  );
  marshStagePost.position.set(-0.78, 1.5, 2.25);
  const marshStageFlag = new THREE.Mesh(shelterFlagSignGeo, marshrutkaFlagMat);
  marshStageFlag.position.set(-0.78, 2.86, 2.25);
  const marshStageStrip = new THREE.Mesh(tramSafetyStripGeo, tramSafetyStripMat);
  marshStageStrip.position.set(-0.92, 0.022, 0);
  // Warm illuminated streetlamp (фонарь) attached to stop stage so stop furniture is always clearly lit
  const marshStageLampPost = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.05, 0.075, 3.6, 8)),
    shelterFrameMat
  );
  marshStageLampPost.position.set(0.68, 1.8, -1.75);
  const marshStageLampArm = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.65, 0.06, 0.06)),
    shelterFrameMat
  );
  marshStageLampArm.position.set(0.38, 3.55, -1.75);
  const marshStageLampHead = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.2, 10, 8)),
    track(new THREE.MeshBasicMaterial({ color: new THREE.Color('#efe2b0').multiplyScalar(1.06) }))
  );
  marshStageLampHead.position.set(0.08, 3.48, -1.75);
  const marshStagePassengerGroup = new THREE.Group();
  const marshStagePassengers: WaitingPassenger[] = [];
  let marshStagePassengersBuilt = false;
  const ensureMarshStagePassengers = () => {
    if (marshStagePassengersBuilt) return;
    marshStagePassengersBuilt = true;
    const built = createDiverseWaitingPassengers(
      marshStagePassengerGroup,
      907,
      false,
      true
    );
    for (let i = 0; i < built.length; i++) marshStagePassengers.push(built[i]);
  };
  marshStageGroup.add(
    marshStageBench,
    marshStageLegA,
    marshStageLegB,
    marshStagePost,
    marshStageFlag,
    marshStageStrip,
    marshStageLampPost,
    marshStageLampArm,
    marshStageLampHead,
    marshStagePassengerGroup
  );
  highwayGroup.add(marshStageGroup);

  interface AlightActorState {
    fig: ArticulatedHuman;
    active: boolean;
    done: boolean;
    delaySec: number;
    lingerSec: number;
    worldX: number;
    worldZ: number;
    targetX: number;
    targetZ: number;
    yaw: number;
    walkSpeedMps: number;
    stridePhase: number;
  }

  const ALIGHT_POOL_SIZE = 6;
  const alightSpecs: Array<{
    kind: CharacterKind;
    seed: number;
    leftProp: HandPropKind;
    rightProp: HandPropKind;
    hasBackpack?: boolean;
    walkSpeedMps: number;
  }> = [
    { kind: 'elderly_woman', seed: 811, leftProp: 'rolling_luggage', rightProp: 'none', walkSpeedMps: 0.92 },
    { kind: 'female', seed: 823, leftProp: 'handbag', rightProp: 'coffee', walkSpeedMps: 1.42 },
    { kind: 'school_child', seed: 839, leftProp: 'none', rightProp: 'school_satchel', hasBackpack: true, walkSpeedMps: 1.72 },
    { kind: 'elderly_man', seed: 853, leftProp: 'none', rightProp: 'walking_cane', walkSpeedMps: 0.86 },
    { kind: 'student', seed: 863, leftProp: 'none', rightProp: 'phone', hasBackpack: true, walkSpeedMps: 1.62 },
    { kind: 'male', seed: 877, leftProp: 'grocery_bag', rightProp: 'none', walkSpeedMps: 1.32 },
  ];
  const alightActors: AlightActorState[] = [];
  let alightActorsBuilt = false;
  const ensureAlightActors = () => {
    if (alightActorsBuilt) return;
    alightActorsBuilt = true;
    for (let i = 0; i < alightSpecs.length; i++) {
      const sp = alightSpecs[i];
      const fig = createDetailedCharacter({
        kind: sp.kind,
        seed: sp.seed,
        leftProp: sp.leftProp,
        rightProp: sp.rightProp,
        hasBackpack: sp.hasBackpack,
        seated: false,
      });
      fig.group.visible = false;
      highwayGroup.add(fig.group);
      alightActors.push({
        fig,
        active: false,
        done: true,
        delaySec: 0,
        lingerSec: 0,
        worldX: 0,
        worldZ: 0,
        targetX: 0,
        targetZ: 0,
        yaw: 0,
        walkSpeedMps: sp.walkSpeedMps,
        stridePhase: 0,
      });
    }
  };

  const marshExchangeState = {
    active: false,
    atShelterOrStage: false,
    activeStopKey: '',
    preparedStopKey: '',
    preparedStopX: 0,
    preparedStopZ: 0,
    preparedHeadingYaw: 0,
    doorWorldX: 0,
    doorWorldZ: 0,
    targetShelter: null as BusStopShelterSlot | null,
    usingStage: false,
    totalToBoard: 0,
    totalToAlight: 0,
    exchangeElapsedSec: 0,
  };

  const findNearestVisibleShelterSlot = (
    wx: number,
    wz: number,
    stopHeadingYaw?: number,
    maxDist = 14
  ): BusStopShelterSlot | null => {
    const hasHeading = typeof stopHeadingYaw === 'number' && Number.isFinite(stopHeadingYaw);
    const stopFwdX = hasHeading ? -Math.sin(stopHeadingYaw) : 0;
    const stopFwdZ = hasHeading ? -Math.cos(stopHeadingYaw) : 0;
    const stopRightX = hasHeading ? Math.cos(stopHeadingYaw) : 0;
    const stopRightZ = hasHeading ? -Math.sin(stopHeadingYaw) : 0;
    let bestDist = maxDist;
    let best: BusStopShelterSlot | null = null;
    for (const cell of activeCells.values()) {
      for (const st of [cell.marshrutkaStop, cell.busStop, cell.tramStop]) {
        if (!st.zoneInfo.active) continue;
        const dx = st.zoneInfo.worldX - wx;
        const dz = st.zoneInfo.worldZ - wz;
        const d = Math.hypot(dx, dz);
        if (d >= bestDist) continue;
        if (hasHeading) {
          // Require shelter to face the same lane direction and sit on the RIGHT side (never across the road)
          const sFwdX = st.zoneInfo.axis === 'ew' ? st.zoneInfo.travelSign : 0;
          const sFwdZ = st.zoneInfo.axis === 'ns' ? st.zoneInfo.travelSign : 0;
          if (sFwdX * stopFwdX + sFwdZ * stopFwdZ < 0.65) continue;
          const lateral = dx * stopRightX + dz * stopRightZ;
          if (lateral < -3.5 || lateral > 11.5) continue;
        }
        bestDist = d;
        best = st;
      }
    }
    return best;
  };

  const prepareMarshrutkaNextStop = (
    stopWorldX: number,
    stopWorldZ: number,
    stopHeadingYaw: number,
    waitingCount: number
  ) => {
    const key = `${Math.round(stopWorldX)}:${Math.round(stopWorldZ)}`;
    if (
      marshExchangeState.active &&
      marshExchangeState.activeStopKey === key
    ) {
      return;
    }
    if (marshExchangeState.preparedStopKey === key) return;
    marshExchangeState.preparedStopKey = key;
    marshExchangeState.preparedStopX = stopWorldX;
    marshExchangeState.preparedStopZ = stopWorldZ;
    marshExchangeState.preparedHeadingYaw = stopHeadingYaw;

    const nearbyShelter = findNearestVisibleShelterSlot(stopWorldX, stopWorldZ, stopHeadingYaw, 14);
    if (nearbyShelter) {
      nearbyShelter.ensurePassengers?.();
      marshStageGroup.visible = false;
      resetWaitingPassengersList(nearbyShelter.passengers);
      const visibleLimit = Math.max(2, Math.min(nearbyShelter.passengers.length, waitingCount + 1));
      for (let i = 0; i < nearbyShelter.passengers.length; i++) {
        nearbyShelter.passengers[i].fig.group.visible = i < visibleLimit;
      }
    } else {
      ensureMarshStagePassengers();
      const rightX = Math.cos(stopHeadingYaw);
      const rightZ = -Math.sin(stopHeadingYaw);
      marshStageGroup.position.set(
        stopWorldX + rightX * 5.65,
        SIDEWALK_ELEVATION - 0.02,
        stopWorldZ + rightZ * 5.65
      );
      marshStageGroup.rotation.set(0, stopHeadingYaw, 0);
      marshStageGroup.scale.setScalar(1);
      marshStageGroup.visible = true;
      resetWaitingPassengersList(marshStagePassengers);
      const visibleLimit = Math.max(2, Math.min(marshStagePassengers.length, waitingCount + 1));
      for (let i = 0; i < marshStagePassengers.length; i++) {
        marshStagePassengers[i].fig.group.visible = i < visibleLimit;
      }
    }
  };

  const beginMarshrutkaStopExchange = (params: {
    stopWorldX: number;
    stopWorldZ: number;
    stopHeadingYaw: number;
    doorWorldX: number;
    doorWorldZ: number;
    boardTargetCount: number;
    alightTargetCount: number;
  }) => {
    prepareMarshrutkaNextStop(
      params.stopWorldX,
      params.stopWorldZ,
      params.stopHeadingYaw,
      Math.max(2, params.boardTargetCount)
    );
    const key = `${Math.round(params.stopWorldX)}:${Math.round(params.stopWorldZ)}`;
    marshExchangeState.active = true;
    marshExchangeState.activeStopKey = key;
    marshExchangeState.doorWorldX = params.doorWorldX;
    marshExchangeState.doorWorldZ = params.doorWorldZ;
    marshExchangeState.exchangeElapsedSec = 0;

    // Prefer same-side shelter within reach of the parked door so waiters never freeze or cross traffic
    const nearbyShelter =
      findNearestVisibleShelterSlot(params.doorWorldX, params.doorWorldZ, params.stopHeadingYaw, 11) ??
      findNearestVisibleShelterSlot(params.stopWorldX, params.stopWorldZ, params.stopHeadingYaw, 12);
    const shelterDist = nearbyShelter
      ? Math.hypot(
          nearbyShelter.root.position.x - params.doorWorldX,
          nearbyShelter.root.position.z - params.doorWorldZ
        )
      : Infinity;
    const validShelter = nearbyShelter && shelterDist <= 14.5 ? nearbyShelter : null;
    if (!validShelter) {
      const rightX = Math.cos(params.stopHeadingYaw);
      const rightZ = -Math.sin(params.stopHeadingYaw);
      const doorDistFromStop = Math.hypot(
        params.doorWorldX - params.stopWorldX,
        params.doorWorldZ - params.stopWorldZ
      );
      const anchorX = doorDistFromStop > 6 ? params.doorWorldX : params.stopWorldX;
      const anchorZ = doorDistFromStop > 6 ? params.doorWorldZ : params.stopWorldZ;
      marshStageGroup.position.set(
        anchorX + rightX * 4.2,
        SIDEWALK_ELEVATION - 0.02,
        anchorZ + rightZ * 4.2
      );
      marshStageGroup.rotation.set(0, params.stopHeadingYaw, 0);
      marshStageGroup.scale.setScalar(1);
      marshStageGroup.visible = true;
    }
    marshExchangeState.targetShelter = validShelter;
    marshExchangeState.usingStage = !validShelter;
    marshExchangeState.atShelterOrStage = Boolean(validShelter || marshStageGroup.visible);

    if (validShelter) validShelter.ensurePassengers?.();
    else ensureMarshStagePassengers();
    ensureAlightActors();
    const pool = validShelter ? validShelter.passengers : marshStagePassengers;
    resetWaitingPassengersList(pool);
    const boardCount = Math.max(
      0,
      Math.min(pool.length, Math.round(params.boardTargetCount))
    );
    marshExchangeState.totalToBoard = boardCount;
    for (let i = 0; i < pool.length; i++) {
      const pax = pool[i];
      if (i < boardCount) {
        pax.fig.group.visible = true;
        pax.boardDelaySec = i * 0.42;
        pax.boardingState = pax.isSeatedHome ? 'standing_up' : 'walking_to_door';
      } else {
        pax.boardingState = 'idle';
        pax.fig.group.visible = i < Math.min(pool.length, boardCount + 2);
      }
    }

    const alightCount = Math.max(0, Math.min(ALIGHT_POOL_SIZE, Math.round(params.alightTargetCount)));
    marshExchangeState.totalToAlight = alightCount;
    const rightX = Math.cos(params.stopHeadingYaw);
    const rightZ = -Math.sin(params.stopHeadingYaw);
    const fwdX = -Math.sin(params.stopHeadingYaw);
    const fwdZ = -Math.cos(params.stopHeadingYaw);
    for (let k = 0; k < alightActors.length; k++) {
      const al = alightActors[k];
      if (k < alightCount) {
        al.active = true;
        al.done = false;
        al.delaySec = k * 0.55;
        al.lingerSec = 1.35;
        al.worldX = params.doorWorldX;
        al.worldZ = params.doorWorldZ;
        const rawTargetX =
          params.doorWorldX +
          rightX * (3.0 + (k % 2) * 1.15) +
          fwdX * ((k - (alightCount - 1) * 0.5) * 1.25);
        const rawTargetZ =
          params.doorWorldZ +
          rightZ * (3.0 + (k % 2) * 1.15) +
          fwdZ * ((k - (alightCount - 1) * 0.5) * 1.25);
        clampPedestrianToSidewalkOrZebra(rawTargetX, rawTargetZ, _pedSafeOut, false);
        al.targetX = _pedSafeOut[0];
        al.targetZ = _pedSafeOut[1];
        al.yaw = Math.atan2(al.targetX - al.worldX, al.targetZ - al.worldZ);
        al.stridePhase = 0;
        al.fig.group.visible = false;
      } else {
        al.active = false;
        al.done = true;
        al.fig.group.visible = false;
      }
    }
  };

  const updateMarshrutkaDoorTarget = (doorWorldX: number, doorWorldZ: number) => {
    marshExchangeState.doorWorldX = doorWorldX;
    marshExchangeState.doorWorldZ = doorWorldZ;
  };

  const cancelMarshrutkaStopExchange = () => {
    marshExchangeState.active = false;
    marshExchangeState.activeStopKey = '';
    marshExchangeState.preparedStopKey = '';
    marshExchangeState.targetShelter = null;
    marshExchangeState.usingStage = false;
    marshExchangeState.totalToBoard = 0;
    marshExchangeState.totalToAlight = 0;
    marshExchangeState.exchangeElapsedSec = 0;
    // Keep marshStageGroup (bench, pole, flag & streetlamp) visible so stop furniture never disappears when commuters board!
    for (let k = 0; k < alightActors.length; k++) {
      alightActors[k].active = false;
      alightActors[k].done = true;
      alightActors[k].fig.group.visible = false;
    }
  };

  const getMarshrutkaStopExchangeStatus = (): MarshrutkaStopExchangeStatus => {
    if (!marshExchangeState.active) {
      return {
        active: false,
        atShelterOrStage: false,
        remainingToBoard: 0,
        totalToBoard: 0,
        remainingToAlight: 0,
        totalToAlight: 0,
        allDone: true,
        doorShouldBeOpen: false,
      };
    }
    const pool = marshExchangeState.targetShelter
      ? marshExchangeState.targetShelter.passengers
      : marshStagePassengers;
    let remBoard = 0;
    for (let i = 0; i < marshExchangeState.totalToBoard && i < pool.length; i++) {
      if (pool[i].boardingState !== 'entered') remBoard++;
    }
    let remAlight = 0;
    for (let k = 0; k < marshExchangeState.totalToAlight && k < alightActors.length; k++) {
      if (alightActors[k].active && !alightActors[k].done) remAlight++;
    }
    const allDone = remBoard === 0 && remAlight === 0;
    return {
      active: true,
      atShelterOrStage: marshExchangeState.atShelterOrStage,
      remainingToBoard: remBoard,
      totalToBoard: marshExchangeState.totalToBoard,
      remainingToAlight: remAlight,
      totalToAlight: marshExchangeState.totalToAlight,
      allDone,
      doorShouldBeOpen: !allDone,
    };
  };

  /* --- 3D Taxi Passenger Waiting, Boarding & Alighting Pool --- */
  const taxiActorCache = new Map<string, ArticulatedHuman>();
  const getOrCreateTaxiActor = (kind: CharacterKind, seed: number): ArticulatedHuman => {
    const key = `${kind}_${seed % 29}`;
    let existing = taxiActorCache.get(key);
    if (!existing) {
      existing = createDetailedCharacter({
        kind,
        seed,
        leftProp: kind === 'student' ? 'none' : 'phone',
        rightProp: 'none',
        hasBackpack: kind === 'student',
        seated: false,
      });
      existing.group.visible = false;
      highwayGroup.add(existing.group);
      taxiActorCache.set(key, existing);
    }
    return existing;
  };

  const taxiExchangeState = {
    active: false,
    mode: 'none' as 'none' | 'waiting_pickup' | 'boarding' | 'alighting',
    fig: null as ArticulatedHuman | null,
    worldX: 0,
    worldZ: 0,
    targetX: 0,
    targetZ: 0,
    doorWorldX: 0,
    doorWorldZ: 0,
    yaw: 0,
    stridePhase: 0,
    allDone: true,
    lingerSec: 0,
    exchangeElapsedSec: 0,
  };

  const hideAllTaxiActors = () => {
    for (const f of taxiActorCache.values()) {
      f.group.visible = false;
    }
  };

  const prepareTaxiPickupPassenger = (params: {
    pickupWorldX: number;
    pickupWorldZ: number;
    pickupHeadingYaw: number;
    charKind: CharacterKind;
    seed: number;
  }) => {
    hideAllTaxiActors();
    const fig = getOrCreateTaxiActor(params.charKind, params.seed);
    const rightX = Math.cos(params.pickupHeadingYaw);
    const rightZ = -Math.sin(params.pickupHeadingYaw);
    const waitX = params.pickupWorldX + rightX * 3.8;
    const waitZ = params.pickupWorldZ + rightZ * 3.8;
    taxiExchangeState.active = true;
    taxiExchangeState.mode = 'waiting_pickup';
    taxiExchangeState.fig = fig;
    taxiExchangeState.worldX = waitX;
    taxiExchangeState.worldZ = waitZ;
    taxiExchangeState.doorWorldX = params.pickupWorldX;
    taxiExchangeState.doorWorldZ = params.pickupWorldZ;
    taxiExchangeState.yaw = Math.atan2(
      params.pickupWorldX - waitX,
      params.pickupWorldZ - waitZ
    );
    taxiExchangeState.stridePhase = 0;
    taxiExchangeState.allDone = false;
    taxiExchangeState.lingerSec = 0;
    taxiExchangeState.exchangeElapsedSec = 0;
    fig.group.position.set(waitX, SIDEWALK_ELEVATION + 0.015, waitZ);
    fig.group.rotation.set(0, taxiExchangeState.yaw, 0);
    fig.group.visible = true;
  };

  const beginTaxiPassengerExchange = (params: {
    mode: 'boarding' | 'alighting';
    doorWorldX: number;
    doorWorldZ: number;
    headingYaw: number;
    charKind: CharacterKind;
    seed: number;
  }) => {
    hideAllTaxiActors();
    const fig = getOrCreateTaxiActor(params.charKind, params.seed);
    taxiExchangeState.fig = fig;
    taxiExchangeState.active = true;
    taxiExchangeState.mode = params.mode;
    taxiExchangeState.doorWorldX = params.doorWorldX;
    taxiExchangeState.doorWorldZ = params.doorWorldZ;
    taxiExchangeState.stridePhase = 0;
    taxiExchangeState.allDone = false;
    taxiExchangeState.lingerSec = 1.1;
    taxiExchangeState.exchangeElapsedSec = 0;

    const rightX = Math.cos(params.headingYaw);
    const rightZ = -Math.sin(params.headingYaw);

    if (params.mode === 'boarding') {
      if (
        Math.hypot(
          taxiExchangeState.worldX - params.doorWorldX,
          taxiExchangeState.worldZ - params.doorWorldZ
        ) > 12
      ) {
        clampPedestrianToSidewalkOrZebra(
          params.doorWorldX + rightX * 3.5,
          params.doorWorldZ + rightZ * 3.5,
          _pedSafeOut,
          false
        );
        taxiExchangeState.worldX = _pedSafeOut[0];
        taxiExchangeState.worldZ = _pedSafeOut[1];
      }
      taxiExchangeState.targetX = params.doorWorldX;
      taxiExchangeState.targetZ = params.doorWorldZ;
      fig.group.visible = true;
    } else {
      taxiExchangeState.worldX = params.doorWorldX;
      taxiExchangeState.worldZ = params.doorWorldZ;
      clampPedestrianToSidewalkOrZebra(
        params.doorWorldX + rightX * 3.8,
        params.doorWorldZ + rightZ * 3.8,
        _pedSafeOut,
        false
      );
      taxiExchangeState.targetX = _pedSafeOut[0];
      taxiExchangeState.targetZ = _pedSafeOut[1];
      fig.group.position.set(params.doorWorldX, 0.04, params.doorWorldZ);
      fig.group.visible = true;
    }
  };

  const updateTaxiDoorTarget = (doorWorldX: number, doorWorldZ: number) => {
    taxiExchangeState.doorWorldX = doorWorldX;
    taxiExchangeState.doorWorldZ = doorWorldZ;
    if (taxiExchangeState.mode === 'boarding') {
      taxiExchangeState.targetX = doorWorldX;
      taxiExchangeState.targetZ = doorWorldZ;
    }
  };

  const cancelTaxiPassengerExchange = () => {
    taxiExchangeState.active = false;
    taxiExchangeState.mode = 'none';
    taxiExchangeState.allDone = true;
    taxiExchangeState.fig = null;
    hideAllTaxiActors();
  };

  const getTaxiPassengerExchangeStatus = (): TaxiPassengerExchangeStatus => ({
    active: taxiExchangeState.active,
    mode: taxiExchangeState.mode,
    allDone: taxiExchangeState.allDone,
    doorShouldBeOpen:
      taxiExchangeState.active &&
      (taxiExchangeState.mode === 'boarding' || taxiExchangeState.mode === 'alighting') &&
      !taxiExchangeState.allDone,
  });

  /* --- 3D Transit Terminal Stations («КОНЕЧНАЯ СТАНЦИЯ • ЭЛЕКТРОННОЕ ТАБЛО ОТПРАВЛЕНИЯ») --- */
  const terminalArchGeo = getOrBakeParts('transit_terminal_arch_v1', () => [
    // Twin graphite support pylons + overarching roof canopy + turnaround Totem column
    { geo: unitBox, hex: 0x1e293b, pos: [0.65, 1.65, -2.85], scale: [0.24, 3.3, 0.24] },
    { geo: unitBox, hex: 0x1e293b, pos: [0.65, 1.65, 2.85], scale: [0.24, 3.3, 0.24] },
    { geo: unitBox, hex: 0x0f172a, pos: [0.15, 3.32, 0], scale: [2.45, 0.18, 6.4] },
    { geo: unitBox, hex: 0x38bdf8, pos: [-1.06, 3.33, 0], scale: [0.06, 0.12, 6.38] },
    // Tall Electronic LED Board Mast at front of terminal platform
    { geo: unitCyl, hex: 0x334155, pos: [-0.35, 1.85, 3.65], scale: [0.09, 3.7, 0.09] },
    { geo: unitBox, hex: 0x090d16, pos: [-0.35, 3.05, 3.65], scale: [0.16, 1.62, 2.28] },
    { geo: unitBox, hex: 0xfacc15, pos: [-0.35, 3.88, 3.65], scale: [0.18, 0.06, 2.3] },
    // Waiting bench & yellow turnaround curb strip
    { geo: unitBox, hex: 0x78350f, pos: [0.55, 0.48, 0], scale: [0.52, 0.08, 3.6] },
    { geo: unitBox, hex: 0x334155, pos: [0.55, 0.24, -1.35], scale: [0.42, 0.48, 0.12] },
    { geo: unitBox, hex: 0x334155, pos: [0.55, 0.24, 1.35], scale: [0.42, 0.48, 0.12] },
    { geo: unitBox, hex: 0xfacc15, pos: [-0.92, 0.025, 0], scale: [0.36, 0.035, 6.8] },
  ]);
  const terminalLedPlaneGeo = track(new THREE.PlaneGeometry(2.14, 1.48));

  interface TerminalStationSlot {
    root: THREE.Group;
    boardFront: THREE.Mesh;
    boardBack: THREE.Mesh;
    beaconMesh: THREE.Mesh;
    passengerGroup: THREE.Group;
    passengers: WaitingPassenger[];
    zoneInfo: TerminalStationZoneInfo;
    ensurePassengers?: () => void;
  }

  const createTerminalStationSlot = (seedIdx: number): TerminalStationSlot => {
    const root = new THREE.Group();
    root.visible = false;

    const archMesh = new THREE.Mesh(terminalArchGeo, humanVertexMat);
    const ceilingStrip = new THREE.Mesh(shelterCeilingLedGeo, shelterLightBarMat);
    ceilingStrip.position.set(0.05, 3.2, 0);

    const boardFront = new THREE.Mesh(terminalLedPlaneGeo, scheduleMat);
    boardFront.position.set(-0.44, 3.05, 3.65);
    boardFront.rotation.y = -Math.PI / 2;

    const boardBack = new THREE.Mesh(terminalLedPlaneGeo, scheduleMat);
    boardBack.position.set(-0.26, 3.05, 3.65);
    boardBack.rotation.y = Math.PI / 2;

    const beaconMesh = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.13, 8, 8)),
      shelterLightBarMat
    );
    beaconMesh.position.set(-0.35, 4.04, 3.65);

    const passengerGroup = new THREE.Group();
    const passengers: WaitingPassenger[] = [];
    let passengersBuilt = false;
    const ensurePassengers = () => {
      if (passengersBuilt) return;
      passengersBuilt = true;
      for (let p = 0; p < 6; p++) {
        const isTerminalSeated = p === 1 || p === 4;
        const fig = createDetailedCharacter({
          kind: (seedIdx + p) % 2 === 0 ? 'male' : 'female',
          seed: seedIdx * 13 + p * 7 + 41,
          rightProp: p % 2 === 0 ? 'phone' : 'coffee',
          leftProp: p % 3 === 0 ? 'handbag' : p % 3 === 1 ? 'grocery_bag' : 'none',
          seated: isTerminalSeated,
        });
        const posZ = -3.2 + p * 1.35;
        const posX = isTerminalSeated ? 0.56 : -0.22;
        const posY = isTerminalSeated ? computePreSeatedLocalY(0.52, fig.baseScale) : 0.03;
        fig.group.position.set(posX, posY, posZ);
        fig.group.rotation.y = -Math.PI / 2;
        passengerGroup.add(fig.group);
        passengers.push({
          fig,
          phaseOffset: seedIdx * 1.9 + p * 1.5,
          isSeatedHome: false,
          baseLocalX: posX,
          baseLocalY: posY,
          baseLocalZ: posZ,
          baseLocalYaw: -Math.PI / 2,
          localX: posX,
          localZ: posZ,
          walkSpeedMps: 1.4,
          standUp01: 1,
          boardingState: 'idle',
          boardDelaySec: 0,
          stridePhase: 0,
        });
      }
    };

    root.add(archMesh, ceilingStrip, boardFront, boardBack, beaconMesh, passengerGroup);
    highwayGroup.add(root);

    const zoneInfo: TerminalStationZoneInfo = {
      key: '',
      active: false,
      worldX: 0,
      worldZ: 0,
      axis: 'ns',
      gridLine: 0,
      arrivalSign: -1,
      alongCoord: 0,
      stationTitle: '',
    };
    terminalStationZones.push(zoneInfo);

    return { root, boardFront, boardBack, beaconMesh, passengerGroup, passengers, zoneInfo, ensurePassengers };
  };

  /* --- Night Roadwork Zones Pool --- */
  const coneOrangeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xea6a18,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.08,
      roughness: 0.72,
    })
  );
  const coneStripeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      emissive: 0x64748b,
      emissiveIntensity: 0.10,
      roughness: 0.70,
    })
  );
  const beaconOnMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb800').multiplyScalar(1.18) })
  );
  const beaconOffMat = track(new THREE.MeshBasicMaterial({ color: 0x332008 }));

  const coneGeo = track(new THREE.ConeGeometry(0.24, 0.72, 10));
  coneGeo.translate(0, 0.36, 0);
  const coneCollarGeo = track(new THREE.CylinderGeometry(0.11, 0.16, 0.18, 10));
  coneCollarGeo.translate(0, 0.42, 0);
  const barrierBoardGeo = track(new THREE.BoxGeometry(2.3, 0.36, 0.1));
  const barrierLegGeo = track(new THREE.BoxGeometry(0.12, 1.05, 0.55));
  const beaconLensGeo = track(new THREE.SphereGeometry(0.11, 8, 8));

  interface RoadworkZone {
    active: boolean;
    root: THREE.Group;
    worldX: number;
    worldZ: number;
    headingYaw: number;
    beacons: THREE.Mesh[];
    cones: KnockableCone[];
    bumpCooldown: number;
  }

  const ROADWORK_POOL_SIZE = 5;
  const roadworkPool: RoadworkZone[] = Array.from({ length: ROADWORK_POOL_SIZE }, () => {
    const root = new THREE.Group();
    const legL = new THREE.Mesh(barrierLegGeo, signPoleMat);
    legL.position.set(-0.95, 0.52, 0);
    const legR = new THREE.Mesh(barrierLegGeo, signPoleMat);
    legR.position.set(0.95, 0.52, 0);
    const boardTop = new THREE.Mesh(barrierBoardGeo, coneOrangeMat);
    boardTop.position.set(0, 0.88, 0);
    const boardMid = new THREE.Mesh(barrierBoardGeo, coneStripeMat);
    boardMid.position.set(0, 0.52, 0.01);
    const rwSign = new THREE.Mesh(signFaceGeos[3], signFaceMat);
    rwSign.position.set(0, 1.48, 0.06);
    root.add(legL, legR, boardTop, boardMid, rwSign);

    const beacons: THREE.Mesh[] = [];
    for (const bx of [-0.85, 0, 0.85]) {
      const b = new THREE.Mesh(beaconLensGeo, beaconOnMat);
      b.position.set(bx, 1.14, 0);
      root.add(b);
      beacons.push(b);
    }
    root.visible = false;
    highwayGroup.add(root);

    const cones: KnockableCone[] = [];
    for (let c = 0; c < 8; c++) {
      const coneGroup = new THREE.Mesh(coneGeo, coneOrangeMat);
      const collar = new THREE.Mesh(coneCollarGeo, coneStripeMat);
      coneGroup.add(collar);
      coneGroup.visible = false;
      highwayGroup.add(coneGroup);
      cones.push({
        mesh: coneGroup,
        baseX: 0,
        baseZ: 0,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotZ: 0,
        hitTimer: 0,
        knocked: false,
        settled: false,
      });
    }

    return {
      active: false,
      root,
      worldX: 0,
      worldZ: 0,
      headingYaw: 0,
      beacons,
      cones,
      bumpCooldown: 0,
    };
  });
  const freeRoadworkSlots: RoadworkZone[] = [...roadworkPool];

  /* --- Roadside ГАИ / ДПС Traffic Checkpoints Pool (Посты ГАИ) --- */
  const gaiSignCanvas = document.createElement('canvas');
  gaiSignCanvas.width = 256;
  gaiSignCanvas.height = 96;
  {
    const gctx = gaiSignCanvas.getContext('2d')!;
    gctx.fillStyle = '#1d4ed8';
    gctx.fillRect(0, 0, 256, 96);
    gctx.fillStyle = '#ef4444';
    gctx.fillRect(0, 82, 256, 14);
    gctx.fillStyle = '#ffffff';
    gctx.font = '900 40px system-ui, sans-serif';
    gctx.textAlign = 'center';
    gctx.fillText('ДПС • ГАИ', 128, 48);
    gctx.font = '800 18px system-ui, sans-serif';
    gctx.fillStyle = '#fde047';
    gctx.fillText('ПОСТ КОНТРОЛЯ', 128, 74);
  }
  const gaiSignTex = track(new THREE.CanvasTexture(gaiSignCanvas));
  gaiSignTex.colorSpace = THREE.SRGBColorSpace;
  gaiSignTex.anisotropy = maxAnisotropy;
  const gaiSignMat = track(
    new THREE.MeshStandardMaterial({
      map: gaiSignTex,
      emissiveMap: gaiSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.38,
      roughness: 0.58,
      side: THREE.DoubleSide,
    })
  );
  const gaiBoothGeo = getOrBakeParts('gai_dps_booth_v1', () => [
    // White-and-blue modular ДПС cabin with panoramic tinted glass & roof overhang
    { geo: unitBox, hex: 0x334155, pos: [0, 0.08, 0], scale: [2.15, 0.16, 2.45] },
    { geo: unitBox, hex: 0xd8e0ea, pos: [0, 1.24, 0], scale: [1.96, 2.16, 2.24] },
    { geo: unitBox, hex: 0x2563eb, pos: [0, 0.68, 0], scale: [2.0, 0.36, 2.28] },
    { geo: unitBox, hex: 0xef4444, pos: [0, 0.46, 0], scale: [2.01, 0.08, 2.29] },
    { geo: unitBox, hex: 0x0f172a, pos: [-0.99, 1.54, 0], scale: [0.04, 0.86, 1.72] },
    { geo: unitBox, hex: 0x0f172a, pos: [0, 1.54, -1.13], scale: [1.46, 0.86, 0.04] },
    { geo: unitBox, hex: 0x0f172a, pos: [0, 1.54, 1.13], scale: [1.46, 0.86, 0.04] },
    { geo: unitBox, hex: 0x1e3a8a, pos: [0, 2.42, 0], scale: [2.28, 0.22, 2.58] },
  ]);
  const gaiSignPlaneGeo = track(new THREE.PlaneGeometry(1.78, 0.64));
  const gaiStrobeRedMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff1e38').multiplyScalar(1.22) })
  );
  const gaiStrobeBlueMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#2563eb').multiplyScalar(1.25) })
  );
  const gaiStrobeOffMat = track(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
  const gaiStrobeGeo = track(new THREE.BoxGeometry(0.36, 0.14, 0.2));

  interface GaiCheckpointSlot {
    active: boolean;
    root: THREE.Group;
    cruiserCar: Car3DInstance;
    strobeRed: THREE.Mesh;
    strobeBlue: THREE.Mesh;
    boothOfficer: ArticulatedHuman;
    roadOfficer: ArticulatedHuman;
    zoneInfo: GaiCheckpointZoneInfo;
  }

  const GAI_POOL_SIZE = 4;
  let gaiCreatedCount = 0;
  const createGaiSlot = (gIdx: number): GaiCheckpointSlot => {
    const root = new THREE.Group();
    root.visible = false;

    // 1. Modular ДПС Booth on sidewalk (+X side of curb)
    const boothMesh = new THREE.Mesh(gaiBoothGeo, humanVertexMat);
    boothMesh.position.set(1.48, 0, -2.0);
    const signFace = new THREE.Mesh(gaiSignPlaneGeo, gaiSignMat);
    signFace.position.set(0.32, 2.48, -2.0);
    signFace.rotation.y = -Math.PI / 2;
    root.add(boothMesh, signFace);

    // 2. Parked Police Patrol Cruiser angled at shoulder (-X road side, ahead of inspection pocket)
    const cruiserCar = createCar3D('titan_2099', '#dce4ee', '#2563eb', false, undefined, true);
    cruiserCar.group.position.set(-3.35, -SIDEWALK_ELEVATION + 0.03, -6.2);
    cruiserCar.group.rotation.y = Math.PI - 0.24;
    const strobeRed = new THREE.Mesh(gaiStrobeGeo, gaiStrobeRedMat);
    strobeRed.position.set(-0.34, cruiserCar.roofHeight + 0.14, -0.1);
    const strobeBlue = new THREE.Mesh(gaiStrobeGeo, gaiStrobeBlueMat);
    strobeBlue.position.set(0.34, cruiserCar.roofHeight + 0.14, -0.1);
    cruiserCar.group.add(strobeRed, strobeBlue);
    root.add(cruiserCar.group);

    // 3. Orange/white cones framing the pull-over inspection pocket (centered around lx=-3.95, lz=+1.4)
    const pocketConeCoords: Array<[number, number]> = [
      [-2.15, 7.6],
      [-3.35, 5.4],
      [-4.65, 3.2],
      [-4.65, -0.8],
      [-3.15, -3.0],
    ];
    for (let c = 0; c < pocketConeCoords.length; c++) {
      const [cx, cz] = pocketConeCoords[c];
      const cm = new THREE.Mesh(coneGeo, coneOrangeMat);
      const col = new THREE.Mesh(coneCollarGeo, coneStripeMat);
      cm.add(col);
      cm.position.set(cx, -SIDEWALK_ELEVATION + 0.02, cz);
      root.add(cm);
    }

    // 4. Two Uniformed ГАИ Inspectors with striped glowing batons
    const boothOfficer = createDetailedCharacter({
      kind: 'police',
      seed: 910 + gIdx * 17,
      rightProp: 'baton',
    });
    boothOfficer.group.position.set(0.18, 0.02, -3.65);
    boothOfficer.group.rotation.y = -Math.PI / 2 + 0.25;

    const roadOfficer = createDetailedCharacter({
      kind: 'police',
      seed: 925 + gIdx * 17,
      rightProp: 'baton',
    });
    roadOfficer.group.position.set(-0.85, 0.02, 1.85);
    roadOfficer.group.rotation.y = -Math.PI / 2 + 0.35;

    root.add(boothOfficer.group, roadOfficer.group);
    highwayGroup.add(root);

    const zoneInfo: GaiCheckpointZoneInfo = {
      key: '',
      active: false,
      worldX: 0,
      worldZ: 0,
      axis: 'ns',
      gridLine: 0,
      travelSign: -1,
      entryAlong: 0,
      dockWorldX: 0,
      dockWorldZ: 0,
      dockYaw: 0,
      exitAlong: 0,
      inspectedCarUid: 0,
      inspectionProgress01: 0,
      cooldownTimer: 0,
    };
    gaiCheckpointZones.push(zoneInfo);

    return {
      active: false,
      root,
      cruiserCar,
      strobeRed,
      strobeBlue,
      boothOfficer,
      roadOfficer,
      zoneInfo,
    };
  };
  const gaiPool: GaiCheckpointSlot[] = [];
  const freeGaiSlots: GaiCheckpointSlot[] = [];
  const acquireGaiSlot = (): GaiCheckpointSlot | null => {
    if (freeGaiSlots.length > 0) return freeGaiSlots.pop()!;
    if (gaiCreatedCount < GAI_POOL_SIZE) {
      const slot = createGaiSlot(gaiCreatedCount++);
      gaiPool.push(slot);
      return slot;
    }
    return null;
  };

  interface UrbanCellSlot {
    ix: number;
    iz: number;
    manholeIndices: [number, number, number];
    signs: [RoadsideSignSlot, RoadsideSignSlot, RoadsideSignSlot];
    parkedPair: [ParkedCurbVehicle, ParkedCurbVehicle];
    busStop: BusStopShelterSlot;
    tramStop: BusStopShelterSlot;
    marshrutkaStop: BusStopShelterSlot;
    terminalStation: TerminalStationSlot;
    roadwork: RoadworkZone | null;
    gaiCheckpoint: GaiCheckpointSlot | null;
  }

  const createOneCellSlot = (idx: number): UrbanCellSlot => {
    const pvA = createParkedVehicleSlot(idx * 2);
    const pvB = createParkedVehicleSlot(idx * 2 + 1);
    parkedVehicles.push(pvA, pvB);

    const mhBase = idx * MANHOLE_PER_CELL;
    return {
      ix: 0,
      iz: 0,
      manholeIndices: [mhBase, mhBase + 1, mhBase + 2],
      signs: [
        createRoadsideSignSlot(),
        createRoadsideSignSlot(),
        createRoadsideSignSlot(),
      ],
      parkedPair: [pvA, pvB],
      busStop: createBusStopShelterSlot(idx, 'bus'),
      tramStop: createBusStopShelterSlot(idx + 50, 'tram'),
      marshrutkaStop: createBusStopShelterSlot(idx + 100, 'marshrutka'),
      terminalStation: createTerminalStationSlot(idx),
      roadwork: null,
      gaiCheckpoint: null,
    };
  };

  const allCellSlots: UrbanCellSlot[] = [];
  const activeCells = new Map<string, UrbanCellSlot>();
  const freeCellSlots: UrbanCellSlot[] = [];

  const populateWorldCell = (slot: UrbanCellSlot, ix: number, iz: number) => {
    slot.ix = ix;
    slot.iz = iz;
    const baseX = ix * CITY_BLOCK_PITCH;
    const baseZ = iz * CITY_BLOCK_PITCH;

    // 1. 3 Venting Manholes permanently anchored to cell (ix, iz)
    for (let sub = 0; sub < MANHOLE_PER_CELL; sub++) {
      const mhIdx = slot.manholeIndices[sub];
      const h = hash2D(ix * 41 + sub * 7, iz * 53 + 19);
      const onNs = (h & 1) === 0;
      const alongOff = -82 + sub * 74 + ((h >>> 4) % 24);
      const latOff = ((h >>> 8) % 2 === 0 ? 1 : -1) * (3.6 + ((h >>> 10) % 4));
      let wx = 0;
      let wz = 0;
      if (onNs) {
        wz = (iz + 0.5) * CITY_BLOCK_PITCH + alongOff;
        wx = evalNsRoadAtZ(ix, wz).centerX + latOff;
      } else {
        wx = (ix + 0.5) * CITY_BLOCK_PITCH + alongOff;
        wz = evalEwRoadAtX(iz, wx).centerZ + latOff;
      }
      const rotY = (h % 6) * 1.04;
      manholeCoords[mhIdx] = { x: wx, z: wz, rotY, venting: (h % 3) !== 0 };
      _dummy.position.set(wx, 0.017, wz);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      manholeMesh.setMatrixAt(mhIdx, _dummy.matrix);
    }

    // 2. 3 Roadside Signs & Street Name Blades permanently anchored to cell (ix, iz)
    const bladeIdx = Math.abs(ix + iz * 2) % bladeGeos.length;
    const signConfigs: Array<{
      x: number;
      z: number;
      rot: number;
      signType: number;
      showBlade: boolean;
    }> = [
      { x: baseX + 15.8, z: baseZ + 22.5, rot: 0, signType: 1, showBlade: true },
      { x: baseX - 15.8, z: baseZ - 22.5, rot: Math.PI, signType: 2, showBlade: true },
      {
        x: evalNsRoadAtZ(ix, baseZ + 96).centerX + 15.6,
        z: baseZ + 96,
        rot: 0,
        signType: 0,
        showBlade: false,
      },
    ];
    for (let s = 0; s < 3; s++) {
      const cfg = signConfigs[s];
      const sSlot = slot.signs[s];
      sSlot.worldX = cfg.x;
      sSlot.worldZ = cfg.z;
      sSlot.baseRotY = cfg.rot;
      sSlot.x = cfg.x;
      sSlot.y = 0;
      sSlot.z = cfg.z;
      sSlot.vx = 0;
      sSlot.vy = 0;
      sSlot.vz = 0;
      sSlot.rotX = 0;
      sSlot.rotZ = 0;
      sSlot.hitTimer = 0;
      sSlot.knocked = false;
      sSlot.settled = false;
      sSlot.root.visible = true;
      sSlot.root.position.set(cfg.x, 0, cfg.z);
      sSlot.root.rotation.set(0, cfg.rot, 0);
      sSlot.root.scale.setScalar(1);
      sSlot.face.geometry = signFaceGeos[cfg.signType];
      sSlot.blade.visible = cfg.showBlade;
      if (cfg.showBlade) {
        const nameSeed =
          (getNsStreetName(ix).length + getEwStreetName(iz).length + bladeIdx + s) %
          bladeGeos.length;
        sSlot.blade.geometry = bladeGeos[nameSeed];
      }
    }

    // 3A. Dedicated Tram Stop Pavilion (ONLY on sparse tram corridors at realistic 520m spacing!)
    const nsHasTramStop = hasTramStopOnSegment('ns', ix, iz);
    const ewHasTramStop = !nsHasTramStop && hasTramStopOnSegment('ew', iz, ix);
    const tStop = slot.tramStop;
    if (nsHasTramStop || ewHasTramStop) {
      const hTram = hash2D(ix * 47 + 7, iz * 73 + 11);
      const tSideSign: -1 | 1 = (hTram & 1) === 0 ? 1 : -1;
      tStop.root.visible = true;
      if (nsHasTramStop) {
        const wz = (iz + 0.5) * CITY_BLOCK_PITCH - 34 * tSideSign;
        const ev = evalNsRoadAtZ(ix, wz);
        const wx = ev.centerX + tSideSign * 15.85;
        tStop.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        tStop.root.rotation.y = (tSideSign > 0 ? 0 : Math.PI) + Math.atan(ev.dxdz);
        tStop.zoneInfo.active = true;
        tStop.zoneInfo.worldX = wx;
        tStop.zoneInfo.worldZ = wz;
        tStop.zoneInfo.axis = 'ns';
        tStop.zoneInfo.gridLine = ix;
        tStop.zoneInfo.travelSign = tSideSign > 0 ? -1 : 1;
        tStop.zoneInfo.alongCoord = wz;
      } else {
        const wx = (ix + 0.5) * CITY_BLOCK_PITCH - 34 * tSideSign;
        const ev = evalEwRoadAtX(iz, wx);
        const wz = ev.centerZ + tSideSign * 15.85;
        tStop.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        tStop.root.rotation.y =
          (tSideSign > 0 ? -Math.PI / 2 : Math.PI / 2) - Math.atan(ev.dzdx);
        tStop.zoneInfo.active = true;
        tStop.zoneInfo.worldX = wx;
        tStop.zoneInfo.worldZ = wz;
        tStop.zoneInfo.axis = 'ew';
        tStop.zoneInfo.gridLine = iz;
        tStop.zoneInfo.travelSign = tSideSign > 0 ? 1 : -1;
        tStop.zoneInfo.alongCoord = wx;
      }
      tStop.root.scale.setScalar(1);
      if (tStop.passengers.length > 0) resetWaitingPassengersList(tStop.passengers);
      else enqueuePassengerInit(tStop.ensurePassengers);
    } else {
      tStop.root.visible = false;
      tStop.zoneInfo.active = false;
    }

    // 3B. Glass-Roofed Bus Stop Shelter with 3 Sculpted Commuters
    let stopOnNs = false;
    {
      const hStop = hash2D(ix * 61 + 13, iz * 83 + 29);
      stopOnNs = iz === CANAL_BLOCK_Z ? false : nsHasTramStop ? false : ewHasTramStop ? true : (hStop & 1) === 0;
      const sideSign: -1 | 1 = (hStop & 2) === 0 ? 1 : -1;
      const bStop = slot.busStop;
      bStop.root.visible = true;

      if (stopOnNs) {
        const wz = (iz + 0.5) * CITY_BLOCK_PITCH + 25 * sideSign;
        const ev = evalNsRoadAtZ(ix, wz);
        const wx = ev.centerX + sideSign * 16.05;
        bStop.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        bStop.root.rotation.y = (sideSign > 0 ? 0 : Math.PI) + Math.atan(ev.dxdz);
        bStop.zoneInfo.active = true;
        bStop.zoneInfo.worldX = wx;
        bStop.zoneInfo.worldZ = wz;
        bStop.zoneInfo.axis = 'ns';
        bStop.zoneInfo.gridLine = ix;
        bStop.zoneInfo.travelSign = sideSign > 0 ? -1 : 1;
        bStop.zoneInfo.alongCoord = wz;
      } else {
        const wx = (ix + 0.5) * CITY_BLOCK_PITCH + 25 * sideSign;
        const ev = evalEwRoadAtX(iz, wx);
        const wz = ev.centerZ + sideSign * 16.05;
        bStop.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        bStop.root.rotation.y =
          (sideSign > 0 ? -Math.PI / 2 : Math.PI / 2) - Math.atan(ev.dzdx);
        bStop.zoneInfo.active = true;
        bStop.zoneInfo.worldX = wx;
        bStop.zoneInfo.worldZ = wz;
        bStop.zoneInfo.axis = 'ew';
        bStop.zoneInfo.gridLine = iz;
        bStop.zoneInfo.travelSign = sideSign > 0 ? 1 : -1;
        bStop.zoneInfo.alongCoord = wx;
      }
      bStop.root.scale.setScalar(1);
      if (bStop.passengers.length > 0) resetWaitingPassengersList(bStop.passengers);
      else enqueuePassengerInit(bStop.ensurePassengers);
    }

    // 3C. Dedicated Yellow-Graphite Marshrutka Stop («МАРШРУТНОЕ ТАКСИ») on complementary axis/offset
    {
      const hMar = hash2D(ix * 59 + 17, iz * 79 + 43);
      const marOnNs = iz === CANAL_BLOCK_Z ? false : !stopOnNs;
      const mSideSign: -1 | 1 = (hMar & 1) === 0 ? 1 : -1;
      const mStop = slot.marshrutkaStop;
      mStop.root.visible = true;

      if (marOnNs) {
        const wz = (iz + 0.5) * CITY_BLOCK_PITCH + 46 * mSideSign;
        const ev = evalNsRoadAtZ(ix, wz);
        const wx = ev.centerX + mSideSign * 16.05;
        mStop.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        mStop.root.rotation.y = (mSideSign > 0 ? 0 : Math.PI) + Math.atan(ev.dxdz);
        mStop.zoneInfo.active = true;
        mStop.zoneInfo.worldX = wx;
        mStop.zoneInfo.worldZ = wz;
        mStop.zoneInfo.axis = 'ns';
        mStop.zoneInfo.gridLine = ix;
        mStop.zoneInfo.travelSign = mSideSign > 0 ? -1 : 1;
        mStop.zoneInfo.alongCoord = wz;
      } else {
        const wx = (ix + 0.5) * CITY_BLOCK_PITCH + 46 * mSideSign;
        const ev = evalEwRoadAtX(iz, wx);
        const wz = ev.centerZ + mSideSign * 16.05;
        mStop.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        mStop.root.rotation.y =
          (mSideSign > 0 ? -Math.PI / 2 : Math.PI / 2) - Math.atan(ev.dzdx);
        mStop.zoneInfo.active = true;
        mStop.zoneInfo.worldX = wx;
        mStop.zoneInfo.worldZ = wz;
        mStop.zoneInfo.axis = 'ew';
        mStop.zoneInfo.gridLine = iz;
        mStop.zoneInfo.travelSign = mSideSign > 0 ? 1 : -1;
        mStop.zoneInfo.alongCoord = wx;
      }
      mStop.root.scale.setScalar(1);
      if (mStop.passengers.length > 0) resetWaitingPassengersList(mStop.passengers);
      else enqueuePassengerInit(mStop.ensurePassengers);
    }

    // 3D. 3D Terminal Station with Electronic LED Departure Board («КОНЕЧНАЯ СТАНЦИЯ • РАЗВОРОТ»)
    {
      const nsTerm: CorridorTerminalSpec | null = getSegmentTerminalStationSpec('ns', ix, iz);
      const ewTerm: CorridorTerminalSpec | null = !nsTerm
        ? getSegmentTerminalStationSpec('ew', iz, ix)
        : null;
      const chosenTerm = nsTerm || ewTerm;
      const termSlot = slot.terminalStation;

      if (chosenTerm) {
        const boardMat = getTerminalDepartureBoardMaterial(chosenTerm, maxAnisotropy);
        termSlot.boardFront.material = boardMat;
        termSlot.boardBack.material = boardMat;
        termSlot.root.visible = true;
        termSlot.root.scale.setScalar(1);

        if (chosenTerm.axis === 'ns') {
          const tSide: -1 | 1 = chosenTerm.arrivalTravelSign < 0 ? 1 : -1;
          const wz = chosenTerm.worldAlong;
          const ev = evalNsRoadAtZ(ix, wz);
          const wx = ev.centerX + tSide * 16.25;
          termSlot.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
          termSlot.root.rotation.y = (tSide > 0 ? 0 : Math.PI) + Math.atan(ev.dxdz);
          termSlot.zoneInfo.key = `term:ns:${ix}:${iz}`;
          termSlot.zoneInfo.active = true;
          termSlot.zoneInfo.worldX = wx;
          termSlot.zoneInfo.worldZ = wz;
          termSlot.zoneInfo.axis = 'ns';
          termSlot.zoneInfo.gridLine = ix;
          termSlot.zoneInfo.arrivalSign = chosenTerm.arrivalTravelSign;
          termSlot.zoneInfo.alongCoord = wz;
          termSlot.zoneInfo.stationTitle = chosenTerm.stationName;
        } else {
          const tSide: -1 | 1 = chosenTerm.arrivalTravelSign > 0 ? 1 : -1;
          const wx = chosenTerm.worldAlong;
          const ev = evalEwRoadAtX(iz, wx);
          const wz = ev.centerZ + tSide * 16.25;
          termSlot.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
          termSlot.root.rotation.y =
            (tSide > 0 ? -Math.PI / 2 : Math.PI / 2) - Math.atan(ev.dzdx);
          termSlot.zoneInfo.key = `term:ew:${iz}:${ix}`;
          termSlot.zoneInfo.active = true;
          termSlot.zoneInfo.worldX = wx;
          termSlot.zoneInfo.worldZ = wz;
          termSlot.zoneInfo.axis = 'ew';
          termSlot.zoneInfo.gridLine = iz;
          termSlot.zoneInfo.arrivalSign = chosenTerm.arrivalTravelSign;
          termSlot.zoneInfo.alongCoord = wx;
          termSlot.zoneInfo.stationTitle = chosenTerm.stationName;
        }
        if (termSlot.passengers.length === 0) enqueuePassengerInit(termSlot.ensurePassengers);
      } else {
        termSlot.root.visible = false;
        termSlot.zoneInfo.active = false;
      }
    }

    // 4. 2 Curbside Parked Cars per Cell
    for (let pIdx = 0; pIdx < 2; pIdx++) {
      const pv = slot.parkedPair[pIdx];
      const hp = hash2D(ix * 97 + pIdx * 31, iz * 131 + pIdx * 59);
      const onNs = pIdx === 0;
      const sideSign: -1 | 1 = (hp & 1) === 0 ? 1 : -1;
      const curbLane = 12.15 * sideSign;
      const localOff =
        (hp & 2) === 0 ? -94 + ((hp >>> 4) % 24) : -16 + ((hp >>> 4) % 24);

      if (onNs) {
        let wz = (iz + 0.5) * CITY_BLOCK_PITCH + localOff;
        if (ix === 0 && Math.abs(wz - -48) < 30) {
          wz = (iz + 0.5) * CITY_BLOCK_PITCH - 88;
        }
        const ev = evalNsRoadAtZ(ix, wz);
        pv.worldX = ev.centerX + curbLane;
        pv.worldZ = wz;
        pv.headingYaw = sideSign > 0 ? Math.PI + Math.atan(ev.dxdz) : Math.atan(ev.dxdz);
      } else {
        const wx = (ix + 0.5) * CITY_BLOCK_PITCH + localOff;
        const ev = evalEwRoadAtX(iz, wx);
        pv.worldX = wx;
        pv.worldZ = ev.centerZ + curbLane;
        pv.headingYaw =
          sideSign > 0
            ? -Math.PI / 2 - Math.atan(ev.dzdx)
            : Math.PI / 2 - Math.atan(ev.dzdx);
      }

      pv.active = (hp % 5) !== 0 && !(onNs && iz === CANAL_BLOCK_Z);
      pv.group.visible = pv.active;
      pv.group.position.set(pv.worldX, 0, pv.worldZ);
      pv.group.rotation.set(0, pv.headingYaw, 0);
      pv.group.scale.setScalar(pv.baseScale);
    }

    // 5. Deterministic Night Roadwork Zone
    const hRw = hash2D(ix * 71 + 3, iz * 89 + 5);
    const qualifiesForRoadwork =
      iz !== CANAL_BLOCK_Z &&
      ((ix === 0 && iz === -1) || (hRw % 5 === 0 && !(ix === 0 && iz === 0) && !(ix === 0 && iz === -2)));

    if (qualifiesForRoadwork && freeRoadworkSlots.length > 0) {
      const rz = freeRoadworkSlots.pop()!;
      slot.roadwork = rz;
      rz.active = true;
      rz.root.visible = true;

      const onNs = iz === CANAL_BLOCK_Z ? false : ix === 0 && iz === -1 ? true : (hRw & 2) === 0;
      const side: -1 | 1 = (hRw & 1) === 0 ? 1 : -1;
      const outerLane = 9.55 * side;

      if (onNs) {
        const wz =
          ix === 0 && iz === -1
            ? -152
            : (iz + 0.5) * CITY_BLOCK_PITCH + (((hRw >>> 4) % 40) - 20);
        const ev = evalNsRoadAtZ(ix, wz);
        rz.worldX = ev.centerX + outerLane;
        rz.worldZ = wz;
        rz.headingYaw = side > 0 ? 0 : Math.PI;
      } else {
        const wx = (ix + 0.5) * CITY_BLOCK_PITCH + (((hRw >>> 4) % 40) - 20);
        const ev = evalEwRoadAtX(iz, wx);
        rz.worldX = wx;
        rz.worldZ = ev.centerZ + outerLane;
        rz.headingYaw = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      }

      rz.root.position.set(rz.worldX, 0, rz.worldZ);
      rz.root.rotation.set(0, rz.headingYaw, 0);
      rz.root.scale.setScalar(1);

      const fwdX = -Math.sin(rz.headingYaw);
      const fwdZ = -Math.cos(rz.headingYaw);
      const rightX = Math.cos(rz.headingYaw);
      const rightZ = -Math.sin(rz.headingYaw);

      for (let c = 0; c < rz.cones.length; c++) {
        const cone = rz.cones[c];
        const along = c < 4 ? -3.2 + c * 2.4 : 5.5 + (c - 4) * 3.6;
        const lat = c < 4 ? (c - 1.5) * 0.45 : -1.05;
        cone.baseX = rz.worldX + fwdX * along + rightX * lat;
        cone.baseZ = rz.worldZ + fwdZ * along + rightZ * lat;
        cone.x = cone.baseX;
        cone.y = 0;
        cone.z = cone.baseZ;
        cone.vx = 0;
        cone.vy = 0;
        cone.vz = 0;
        cone.rotX = 0;
        cone.rotZ = 0;
        cone.hitTimer = 0;
        cone.knocked = false;
        cone.settled = false;
        cone.mesh.visible = true;
        cone.mesh.position.set(cone.x, 0, cone.z);
        cone.mesh.rotation.set(0, 0, 0);
        cone.mesh.scale.setScalar(1);
      }
    } else {
      slot.roadwork = null;
    }

    // 6. Roadside ГАИ / ДПС Checkpoint (Пост ГАИ — stops NPC traffic cars for document inspection!)
    const hGai = hash2D(ix * 83 + 19, iz * 107 + 31);
    const qualifiesForGai =
      iz !== CANAL_BLOCK_Z &&
      !slot.roadwork &&
      ((ix === 0 && iz === -2) ||
        (ix === 0 && iz === 0) ||
        (hGai % 3 === 0 && !(ix === 0 && iz === -1)));

    const gz = qualifiesForGai ? acquireGaiSlot() : null;
    if (gz) {
      slot.gaiCheckpoint = gz;
      gz.active = true;
      gz.root.visible = true;
      gz.root.scale.setScalar(1);

      const gOnNs =
        ix === 0 && (iz === -2 || iz === 0) ? true : (hGai & 2) === 0;
      const gTravelSign: -1 | 1 =
        ix === 0 && iz === -2
          ? -1
          : ix === 0 && iz === 0
            ? 1
            : (hGai & 1) === 0
              ? -1
              : 1;

      if (gOnNs) {
        const gSide: -1 | 1 = gTravelSign < 0 ? 1 : -1;
        const wz =
          ix === 0 && iz === -2
            ? -396
            : ix === 0 && iz === 0
              ? 68
              : (iz + 0.5) * CITY_BLOCK_PITCH - 56 * gSide;
        const ev = evalNsRoadAtZ(ix, wz);
        const wx = ev.centerX + gSide * 15.85;
        const curbRot = (gSide > 0 ? 0 : Math.PI) + Math.atan(ev.dxdz);
        gz.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        gz.root.rotation.y = curbRot;

        const cosC = Math.cos(curbRot);
        const sinC = Math.sin(curbRot);
        const dockLx = -3.85;
        const dockLz = 1.45;
        gz.zoneInfo.key = `gai:ns:${ix}:${iz}`;
        gz.zoneInfo.active = true;
        gz.zoneInfo.worldX = wx;
        gz.zoneInfo.worldZ = wz;
        gz.zoneInfo.axis = 'ns';
        gz.zoneInfo.gridLine = ix;
        gz.zoneInfo.travelSign = gTravelSign;
        gz.zoneInfo.entryAlong = wz - gTravelSign * 14.0;
        gz.zoneInfo.dockWorldX = wx + dockLx * cosC + dockLz * sinC;
        gz.zoneInfo.dockWorldZ = wz - dockLx * sinC + dockLz * cosC;
        gz.zoneInfo.dockYaw = (gTravelSign > 0 ? 0 : Math.PI) + Math.atan(ev.dxdz);
        gz.zoneInfo.exitAlong = wz + gTravelSign * 15.0;
        gz.zoneInfo.inspectedCarUid = 0;
        gz.zoneInfo.inspectionProgress01 = 0;
        gz.zoneInfo.cooldownTimer = 0;
      } else {
        const gSide: -1 | 1 = gTravelSign > 0 ? 1 : -1;
        const wx = (ix + 0.5) * CITY_BLOCK_PITCH - 56 * gSide;
        const ev = evalEwRoadAtX(iz, wx);
        const wz = ev.centerZ + gSide * 15.85;
        const curbRot =
          (gSide > 0 ? -Math.PI / 2 : Math.PI / 2) - Math.atan(ev.dzdx);
        gz.root.position.set(wx, SIDEWALK_ELEVATION - 0.02, wz);
        gz.root.rotation.y = curbRot;

        const cosC = Math.cos(curbRot);
        const sinC = Math.sin(curbRot);
        const dockLx = -3.85;
        const dockLz = 1.45;
        gz.zoneInfo.key = `gai:ew:${iz}:${ix}`;
        gz.zoneInfo.active = true;
        gz.zoneInfo.worldX = wx;
        gz.zoneInfo.worldZ = wz;
        gz.zoneInfo.axis = 'ew';
        gz.zoneInfo.gridLine = iz;
        gz.zoneInfo.travelSign = gTravelSign;
        gz.zoneInfo.entryAlong = wx - gTravelSign * 14.0;
        gz.zoneInfo.dockWorldX = wx + dockLx * cosC + dockLz * sinC;
        gz.zoneInfo.dockWorldZ = wz - dockLx * sinC + dockLz * cosC;
        gz.zoneInfo.dockYaw =
          (gTravelSign > 0 ? Math.PI / 2 : -Math.PI / 2) - Math.atan(ev.dzdx);
        gz.zoneInfo.exitAlong = wx + gTravelSign * 15.0;
        gz.zoneInfo.inspectedCarUid = 0;
        gz.zoneInfo.inspectionProgress01 = 0;
        gz.zoneInfo.cooldownTimer = 0;
      }
    } else {
      slot.gaiCheckpoint = null;
    }
  };

  /* ==========================================================================
     3. LIVE PARAMEDIC + WHEELED MEDICAL STRETCHER + AMBULANCE RESCUE SCENES
        - Residential Houses (14, 15, 16): Paramedics wheel a patient out on a
          medical stretcher and load them into the waiting ambulance!
        - City Hospital ER (26): Paramedics unload a patient from the ambulance
          and wheel them through the ER entrance!
     ========================================================================== */
  const MAX_AMBULANCE_SCENES = 4;
  const strobeRedMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff1e38').multiplyScalar(1.22) })
  );
  const strobeBlueMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#2563eb').multiplyScalar(1.25) })
  );
  const strobeOffMat = track(new THREE.MeshBasicMaterial({ color: 0x1e293b }));
  const strobeLensGeo = track(new THREE.BoxGeometry(0.42, 0.14, 0.22));

  const sharedStretcherGeo = getOrBakeParts('ems_wheeled_stretcher_v1', () => {
    const sParts: ColoredPartSpec[] = [
      // Tubular aluminum gurney frame rails & push handles
      {
        geo: unitCyl,
        hex: 0xcbd5e1,
        pos: [-0.28, 0.64, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.022, 1.92, 0.022],
      },
      {
        geo: unitCyl,
        hex: 0xcbd5e1,
        pos: [0.28, 0.64, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.022, 1.92, 0.022],
      },
      {
        geo: unitCyl,
        hex: 0xef4444,
        pos: [0, 0.72, -0.96],
        rot: [0, 0, Math.PI / 2],
        scale: [0.022, 0.56, 0.022],
      },
      {
        geo: unitCyl,
        hex: 0xef4444,
        pos: [0, 0.72, 0.96],
        rot: [0, 0, Math.PI / 2],
        scale: [0.022, 0.56, 0.022],
      },
      // X-scissor collapsible undercarriage legs
      {
        geo: unitCyl,
        hex: 0x94a3b8,
        pos: [-0.24, 0.36, 0],
        rot: [0.85, 0, 0],
        scale: [0.018, 0.92, 0.018],
      },
      {
        geo: unitCyl,
        hex: 0x94a3b8,
        pos: [0.24, 0.36, 0],
        rot: [0.85, 0, 0],
        scale: [0.018, 0.92, 0.018],
      },
      {
        geo: unitCyl,
        hex: 0x94a3b8,
        pos: [-0.24, 0.36, 0],
        rot: [-0.85, 0, 0],
        scale: [0.018, 0.92, 0.018],
      },
      {
        geo: unitCyl,
        hex: 0x94a3b8,
        pos: [0.24, 0.36, 0],
        rot: [-0.85, 0, 0],
        scale: [0.018, 0.92, 0.018],
      },
      // High-visibility orange EMS mattress + inclined headrest + crisp medical blanket
      {
        geo: unitCapsule,
        hex: 0xf97316,
        pos: [0, 0.69, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.82, 1.48, 0.22],
      },
      {
        geo: unitCapsule,
        hex: 0xdce4ee,
        pos: [0, 0.78, 0.14],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.76, 1.05, 0.26],
      },
      // Restraint safety straps across blanket
      {
        geo: unitCyl,
        hex: 0x0f172a,
        pos: [0, 0.85, 0.02],
        rot: [0, 0, Math.PI / 2],
        scale: [0.018, 0.54, 0.032],
      },
      {
        geo: unitCyl,
        hex: 0x0f172a,
        pos: [0, 0.84, 0.38],
        rot: [0, 0, Math.PI / 2],
        scale: [0.018, 0.52, 0.032],
      },
    ];
    for (const wx of [-0.24, 0.24]) {
      for (const wz of [-0.62, 0.62]) {
        sParts.push({
          geo: unitCyl,
          hex: 0x18181b,
          pos: [wx, 0.075, wz],
          rot: [0, 0, Math.PI / 2],
          scale: [0.072, 0.038, 0.072],
        });
      }
    }
    return sParts;
  });

  interface AmbulanceRescueSceneSlot {
    parkedAmb: ParkedCurbVehicle;
    redStrobe: THREE.Mesh;
    blueStrobe: THREE.Mesh;
    teamGroup: THREE.Group;
    stretcherGroup: THREE.Group;
    patientGroup: THREE.Group;
    rearMedic: ArticulatedHuman;
    frontMedic: ArticulatedHuman;
    progress: number;
    stridePhase: number;
  }

  const ambulanceScenes: AmbulanceRescueSceneSlot[] = [];
  let cachedAmbAnchors: AmbulanceSceneAnchor[] = [];
  let lastAmbQueryX = Number.NaN;
  let lastAmbQueryZ = Number.NaN;

  const createOneAmbulanceRescueScene = (idx: number) => {
    const baseScale = 1.05;
    const car3d = createCar3D('ambulance', '#dce4ee', '#ef4444', false, undefined, false);
    car3d.setBrakeLights(true);
    const ambGroup = new THREE.Group();
    ambGroup.add(car3d.group);
    ambGroup.scale.setScalar(baseScale);
    ambGroup.visible = false;

    const redStrobe = new THREE.Mesh(strobeLensGeo, strobeRedMat);
    redStrobe.position.set(-0.48, 2.38, 0.85);
    const blueStrobe = new THREE.Mesh(strobeLensGeo, strobeBlueMat);
    blueStrobe.position.set(0.48, 2.38, 0.85);
    car3d.group.add(redStrobe, blueStrobe);

    const hazardBlinkers: THREE.Mesh[] = [];
    const bx = Math.max(0.84, car3d.collisionHalfWidth - 0.14);
    const bzF = car3d.collisionHalfLength - 0.05;
    const bzR = -car3d.collisionHalfLength + 0.05;
    for (const sx of [-bx, bx]) {
      for (const sz of [bzF, bzR]) {
        const bm = new THREE.Mesh(hazardBlinkerGeo, hazardBlinkerMat);
        bm.position.set(sx, 0.68, sz);
        bm.visible = false;
        car3d.group.add(bm);
        hazardBlinkers.push(bm);
      }
    }
    highwayGroup.add(ambGroup);

    const parkedAmb: ParkedCurbVehicle = {
      group: ambGroup,
      car3d,
      active: false,
      worldX: 0,
      worldZ: -500,
      headingYaw: 0,
      halfWidth: car3d.collisionHalfWidth * baseScale,
      halfLength: car3d.collisionHalfLength * baseScale,
      baseScale,
      hazardBlinkers,
      hasHazardsOn: true,
      nearMissCooldown: 0,
    };
    // Register in parkedVehicles so player & rear-view mirror automatically see & collide with the parked ambulance!
    parkedVehicles.push(parkedAmb);

    const teamGroup = new THREE.Group();
    teamGroup.visible = false;

    const stretcherGroup = new THREE.Group();
    stretcherGroup.add(new THREE.Mesh(sharedStretcherGeo, humanVertexMat));

    // Supine patient resting on the medical gurney mattress under the blanket
    const patientFig = createDetailedCharacter({
      kind: idx % 2 === 0 ? 'male' : 'female',
      seed: 510 + idx * 13,
    });
    const patientGroup = new THREE.Group();
    patientFig.group.rotation.x = -Math.PI / 2;
    patientFig.group.position.set(0, 0.78, 0.74);
    patientFig.headGroup.rotation.x = 0.26; // cushioned on pillow
    patientFig.leftArm.rotation.z = 0.14;
    patientFig.rightArm.rotation.z = -0.14;
    patientGroup.add(patientFig.group);
    stretcherGroup.add(patientGroup);
    teamGroup.add(stretcherGroup);

    // Rear & Front EMS Paramedics gripping gurney push-handles with bent elbows
    const rearMedic = createDetailedCharacter({
      kind: 'paramedic',
      seed: 610 + idx * 17,
    });
    rearMedic.group.position.set(0, 0, -1.28);
    rearMedic.leftArm.rotation.x = -0.46;
    rearMedic.rightArm.rotation.x = -0.46;
    rearMedic.leftForearm.rotation.x = -0.58;
    rearMedic.rightForearm.rotation.x = -0.58;
    rearMedic.restLeftArmX = -0.46;
    rearMedic.restRightArmX = -0.46;
    rearMedic.restLeftForearmX = -0.58;
    rearMedic.restRightForearmX = -0.58;

    const frontMedic = createDetailedCharacter({
      kind: 'paramedic',
      seed: 640 + idx * 19,
    });
    frontMedic.group.position.set(0, 0, 1.28);
    // Front medic walks forward pulling/guiding the stretcher (hands angled slightly back toward front handle)
    frontMedic.leftArm.rotation.x = 0.28;
    frontMedic.rightArm.rotation.x = 0.28;
    frontMedic.leftForearm.rotation.x = -0.22;
    frontMedic.rightForearm.rotation.x = -0.22;
    frontMedic.restLeftArmX = 0.28;
    frontMedic.restRightArmX = 0.28;
    frontMedic.restLeftForearmX = -0.22;
    frontMedic.restRightForearmX = -0.22;

    teamGroup.add(rearMedic.group, frontMedic.group);
    highwayGroup.add(teamGroup);

    ambulanceScenes.push({
      parkedAmb,
      redStrobe,
      blueStrobe,
      teamGroup,
      stretcherGroup,
      patientGroup,
      rearMedic,
      frontMedic,
      progress: (idx * 0.37) % 1.0,
      stridePhase: idx * 2.1,
    });
  };

  /* ==========================================================================
     4. TROLLEYBUS-SCALE 3D CITY TRAMS WITH ROOF COLLECTOR POLES ("РОЖКИ")
        ON SPARSE TRAMWAY CORRIDORS (6 Units)
     ========================================================================== */
  const TRAM_COUNT = 6;
  const tramVehicles: TramVehicleInstance[] = [];

  const respawnTramInCity = (
    tram: TramVehicleInstance,
    idx: number,
    playerX: number,
    playerZ: number,
    initial: boolean,
    playerHeadingYaw = 0
  ) => {
    // Snap strictly to valid sparse tram corridors, ALWAYS strictly behind the player!
    // NS tram lines: ix % 4 === 0 (1040m spacing)
    // EW tram lines: ((iz % 5) + 5) % 5 === 2 (1300m spacing)
    const pFwdX = -Math.sin(playerHeadingYaw);
    const pFwdZ = -Math.cos(playerHeadingYaw);
    const nearestNsTram = Math.round(playerX / (CITY_BLOCK_PITCH * 4)) * 4;
    const nearestEwTram =
      Math.round((playerZ - 2 * CITY_BLOCK_PITCH) / (CITY_BLOCK_PITCH * 5)) * 5 + 2;

    const nsPerpDist = Math.abs(nearestNsTram * CITY_BLOCK_PITCH - playerX);
    const ewPerpDist = Math.abs(nearestEwTram * CITY_BLOCK_PITCH - playerZ);
    const preferredAxis: RoadAxis = idx < 4 ? 'ns' : 'ew';

    const canPlaceParallel = (axis: RoadAxis): boolean => {
      const fwdComp = axis === 'ns' ? pFwdZ : pFwdX;
      const perpDist = axis === 'ns' ? nsPerpDist : ewPerpDist;
      const maxPerp = initial ? 410 : 495;
      return Math.abs(fwdComp) > 0.25 && perpDist < maxPerp;
    };

    if (canPlaceParallel(preferredAxis)) {
      tram.axis = preferredAxis;
    } else if (canPlaceParallel('ns')) {
      tram.axis = 'ns';
    } else if (canPlaceParallel('ew')) {
      tram.axis = 'ew';
    } else {
      tram.axis = Math.abs(pFwdZ) >= Math.abs(pFwdX) ? 'ns' : 'ew';
    }

    const axisFwdComp = tram.axis === 'ns' ? pFwdZ : pFwdX;
    const behindSign: -1 | 1 = axisFwdComp >= 0 ? -1 : 1;
    tram.travelSign = (idx & 1) === 0 ? ((-behindSign) as -1 | 1) : behindSign;

    if (tram.axis === 'ns') {
      tram.gridLine = nearestNsTram;
      const minRadial = initial ? 175 + (idx % 4) * 52 : 538 + (idx % 3) * 16;
      const dz =
        nsPerpDist < minRadial - 35
          ? Math.sqrt(minRadial * minRadial - nsPerpDist * nsPerpDist)
          : minRadial;
      tram.alongCoord = playerZ + behindSign * Math.max(initial ? 160 : 360, dz);
    } else {
      tram.gridLine = nearestEwTram;
      const minRadial = initial ? 185 + (idx % 3) * 55 : 540 + (idx % 2) * 18;
      const dx =
        ewPerpDist < minRadial - 35
          ? Math.sqrt(minRadial * minRadial - ewPerpDist * ewPerpDist)
          : minRadial;
      tram.alongCoord = playerX + behindSign * Math.max(initial ? 160 : 360, dx);
    }

    // Keep same-track trams cleanly spaced apart by >= 95m (nudging further BEHIND player)
    for (let k = 0; k < tramVehicles.length; k++) {
      const other = tramVehicles[k];
      if (
        other !== tram &&
        other.axis === tram.axis &&
        other.gridLine === tram.gridLine &&
        other.travelSign === tram.travelSign &&
        Math.abs(other.alongCoord - tram.alongCoord) < 95
      ) {
        tram.alongCoord += behindSign * 105;
      }
    }
    tram.speed = 38;
    tram.isBraking = false;
    tram.turnaroundTimer = 0;
    tram.car3d.setBrakeLights(false);
    tram.active = true;
  };

  const createOneTramVehicle = (idx: number) => {
    const baseScale = 1.07;
    const tramAxis: RoadAxis = idx < 4 ? 'ns' : 'ew';
    const assignedRoute = pickRouteForTransitKind('tram', idx, tramAxis);
    const tramLiveries = ['#dc2626', '#b91c1c', '#e11d48'];
    const bodyHex = tramLiveries[idx % tramLiveries.length];
    const car3d = createCar3D(
      'city_tram',
      bodyHex,
      '#fbbf24',
      false,
      undefined,
      true,
      assignedRoute.id
    );
    const group = new THREE.Group();
    group.add(car3d.group);
    group.scale.setScalar(baseScale);
    group.visible = false;
    highwayGroup.add(group);

    const tram: TramVehicleInstance = {
      active: true,
      group,
      car3d,
      baseScale,
      isBraking: false,
      worldX: 1.8,
      worldZ: -140 - idx * 90,
      headingYaw: 0,
      speed: 38,
      halfWidth: car3d.collisionHalfWidth * baseScale,
      halfLength: car3d.collisionHalfLength * baseScale,
      axis: tramAxis,
      gridLine: 0,
      travelSign: 1,
      alongCoord: -140,
      nearMissCooldown: 0,
      transitRouteId: assignedRoute.id,
      turnaroundTimer: 0,
      turnaroundStartYaw: 0,
    };
    tramVehicles.push(tram);
    respawnTramInCity(tram, idx, 5.5, -48, true);
  };

  /* ==========================================================================
     4B. COMPOSITE 3D PIGEONS (OVERHEAD SKY FLOCKS + CALM SEED-FEEDING DOVES)
         & RIVIERA (NICE / MONACO) COLORFUL RENTAL ELECTRIC SCOOTERS!
     ========================================================================== */
  const pigeonBodyGeo = getOrBakeParts('urban_pigeon_body_v1', () => [
    // Plump slate-blue body, light grey breast, iridescent emerald/purple collar, head, coral beak, tail fan & orange legs
    { geo: softSphere, hex: 0x64748b, pos: [0, 0.115, 0], scale: [0.072, 0.066, 0.122] },
    { geo: softSphere, hex: 0x94a3b8, pos: [0, 0.106, 0.056], scale: [0.06, 0.058, 0.07] },
    { geo: unitCyl, hex: 0x10b981, pos: [0, 0.158, 0.084], scale: [0.036, 0.038, 0.036] },
    { geo: unitCyl, hex: 0x8b5cf6, pos: [0, 0.174, 0.088], scale: [0.034, 0.022, 0.034] },
    { geo: softSphere, hex: 0x475569, pos: [0, 0.198, 0.098], scale: [0.044, 0.044, 0.048] },
    {
      geo: unitCone,
      hex: 0xf59e0b,
      pos: [0, 0.194, 0.152],
      rot: [Math.PI / 2, 0, 0],
      scale: [0.015, 0.044, 0.015],
    },
    {
      geo: unitBox,
      hex: 0x1e293b,
      pos: [0, 0.1, -0.14],
      rot: [-0.18, 0, 0],
      scale: [0.082, 0.015, 0.105],
    },
    { geo: unitCyl, hex: 0xf97316, pos: [-0.026, 0.044, 0.01], scale: [0.009, 0.086, 0.009] },
    { geo: unitCyl, hex: 0xf97316, pos: [0.026, 0.044, 0.01], scale: [0.009, 0.086, 0.009] },
  ]);
  const pigeonWingLeftGeo = getOrBakeParts('urban_pigeon_wing_l_v1', () => [
    { geo: unitBox, hex: 0x94a3b8, pos: [-0.095, 0, -0.01], scale: [0.165, 0.014, 0.105] },
    { geo: unitBox, hex: 0x1e293b, pos: [-0.135, 0.002, -0.022], scale: [0.08, 0.016, 0.088] },
  ]);
  const pigeonWingRightGeo = getOrBakeParts('urban_pigeon_wing_r_v1', () => [
    { geo: unitBox, hex: 0x94a3b8, pos: [0.095, 0, -0.01], scale: [0.165, 0.014, 0.105] },
    { geo: unitBox, hex: 0x1e293b, pos: [0.135, 0.002, -0.022], scale: [0.08, 0.016, 0.088] },
  ]);
  const seedCrumbGeo = getOrBakeParts('pigeon_sunflower_crumb_v1', () => [
    { geo: unitSphere, hex: 0xfde047, scale: [0.022, 0.016, 0.032] },
    { geo: unitSphere, hex: 0xfef08a, pos: [0.05, -0.03, 0.04], scale: [0.02, 0.015, 0.028] },
    { geo: unitSphere, hex: 0xfacc15, pos: [-0.04, 0.02, -0.03], scale: [0.02, 0.015, 0.028] },
  ]);

  interface Pigeon3DActor {
    root: THREE.Group;
    bodyPivot: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    seedOffset: number;
    homeX: number;
    homeZ: number;
  }

  const createPigeon3DActor = (seedOffset: number, scale = 1.18): Pigeon3DActor => {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    const bodyMesh = new THREE.Mesh(pigeonBodyGeo, humanVertexMat);
    const leftWing = new THREE.Mesh(pigeonWingLeftGeo, humanVertexMat);
    leftWing.position.set(-0.048, 0.136, 0.01);
    const rightWing = new THREE.Mesh(pigeonWingRightGeo, humanVertexMat);
    rightWing.position.set(0.048, 0.136, 0.01);
    bodyPivot.add(bodyMesh, leftWing, rightWing);
    root.add(bodyPivot);
    root.scale.setScalar(scale);
    return {
      root,
      bodyPivot,
      leftWing,
      rightWing,
      seedOffset,
      homeX: 0,
      homeZ: 0,
    };
  };

  // 4 Overhead Sky Pigeon Flocks (7 composite 3D pigeons per flock = 28 wheeling sky birds!)
  interface SkyPigeonFlock {
    group: THREE.Group;
    birds: Pigeon3DActor[];
    radius: number;
    altY: number;
    angSpeed: number;
    blockOffX: number;
    blockOffZ: number;
    phase: number;
  }
  const skyFlocks: SkyPigeonFlock[] = Array.from({ length: 4 }, (_, fIdx) => {
    const group = new THREE.Group();
    const birds: Pigeon3DActor[] = [];
    for (let b = 0; b < 7; b++) {
      const bird = createPigeon3DActor(fIdx * 11 + b * 1.7, 1.48);
      const row = Math.floor((b + 1) / 2);
      const side = b === 0 ? 0 : b % 2 === 1 ? -1 : 1;
      bird.root.position.set(side * row * 1.15, (b % 3) * 0.28, -row * 1.05);
      group.add(bird.root);
      birds.push(bird);
    }
    highwayGroup.add(group);
    const blockOffsets: Array<[number, number]> = [
      [-55, -75],
      [62, -165],
      [-72, 85],
      [78, 45],
    ];
    return {
      group,
      birds,
      radius: 22 + fIdx * 5.5,
      altY: 14.5 + (fIdx % 3) * 3.4,
      angSpeed: (fIdx % 2 === 0 ? 1 : -1) * (0.34 + fIdx * 0.04),
      blockOffX: blockOffsets[fIdx][0],
      blockOffZ: blockOffsets[fIdx][1],
      phase: fIdx * 1.65,
    };
  });

  // Colorful Riviera (Nice / Monaco) Rental Electric Scooters (6 distinct hues matching streetProps dock!)
  const RIVIERA_SCOOTER_HEX: ReadonlyArray<number> = [
    0x06b6d4,
    0xfb7185,
    0xfacc15,
    0x38bdf8,
    0xa855f7,
    0x84cc16,
  ];
  const createRentalScooterMesh = (colorIdx: number): THREE.Mesh => {
    const col = RIVIERA_SCOOTER_HEX[colorIdx % RIVIERA_SCOOTER_HEX.length];
    const geo = getOrBakeParts(`riviera_rental_scooter_${colorIdx}`, () => [
      // Deck footboard + colored battery mast + handlebar T-stem + grips + wheels
      { geo: unitBox, hex: 0x1e293b, pos: [0, 0.13, 0], scale: [0.16, 0.045, 0.68] },
      { geo: unitBox, hex: col, pos: [0, 0.16, 0], scale: [0.145, 0.025, 0.56] },
      {
        geo: unitCyl,
        hex: col,
        pos: [0, 0.58, 0.26],
        rot: [-0.16, 0, 0],
        scale: [0.028, 0.88, 0.028],
      },
      {
        geo: unitCyl,
        hex: 0x0f172a,
        pos: [0, 1.02, 0.19],
        rot: [0, 0, Math.PI / 2],
        scale: [0.018, 0.44, 0.018],
      },
      { geo: unitBox, hex: 0xfef08a, pos: [0, 0.94, 0.25], scale: [0.06, 0.06, 0.04] },
      {
        geo: unitCyl,
        hex: 0x090d16,
        pos: [0, 0.12, 0.31],
        rot: [0, 0, Math.PI / 2],
        scale: [0.115, 0.055, 0.115],
      },
      {
        geo: unitCyl,
        hex: 0x090d16,
        pos: [0, 0.12, -0.31],
        rot: [0, 0, Math.PI / 2],
        scale: [0.115, 0.055, 0.115],
      },
      { geo: unitBox, hex: col, pos: [0, 0.21, -0.29], scale: [0.11, 0.05, 0.18] },
    ]);
    return new THREE.Mesh(geo, humanVertexMat);
  };

  /* ==========================================================================
     5. POOLED BLOCK SPORTS GROUNDS, CALISTHENICS, SKATE/BMX PARKS,
        SANDBOX PLAYGROUNDS, HOT-DOG / VENDING QUEUES, SEED-FEEDING PIGEONS,
        OUTDOOR CAFÉS & NICE / MONACO SCOOTER RENTAL STATIONS!
     ========================================================================== */
  interface FountainDropletSeed {
    kind: 'main' | 'rim' | 'sat';
    phase: number;
    angle: number;
    speedMul: number;
    radiusScale: number;
    satIdx: number;
  }

  interface VipFountainRig {
    waterPoolMat: THREE.ShaderMaterial;
    waterStreamMat: THREE.ShaderMaterial;
    neonRingMat: THREE.MeshBasicMaterial;
    dropletMat: THREE.MeshBasicMaterial;
    droplets: THREE.InstancedMesh;
    dropletSeeds: FountainDropletSeed[];
    curNeonColor: THREE.Color;
    curAltColor: THREE.Color;
  }

  interface DominoChessRig {
    isChess: boolean;
    tableRoot: THREE.Group;
    activePiece: THREE.Mesh;
    mugMesh: THREE.Mesh;
  }

  interface GaragePlaygroundRig {
    carouselPivot: THREE.Group;
    carouselKids: [ArticulatedHuman, ArticulatedHuman];
    slideChild: ArticulatedHuman;
    sandKids: [ArticulatedHuman, ArticulatedHuman];
    benchParent: ArticulatedHuman;
    bballPlayers: [ArticulatedHuman, ArticulatedHuman];
    basketball: THREE.Mesh;
  }

  interface HotdogCustomerState {
    mode: 'absent' | 'arriving' | 'queued';
    namedId: string;
    preferredOutcome: CitizenDepartureOutcome;
    appearance: CharacterBuildOptions;
    lx: number;
    lz: number;
    yaw: number;
    stride: number;
    walkSpeed: number;
    worldX: number;
    worldZ: number;
    headingYaw: number;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
    detourX?: number;
    detourZ?: number;
    detourTimer?: number;
    arrivalAgeSec: number;
    worldWaypoints: Array<[number, number]>;
    wpIdx: number;
    originPorchKey: string;
    originDoorX: number;
    originDoorZ: number;
    originDoorTimer: number;
  }

  interface HotdogStandRuntime {
    init: boolean;
    serveTimer: number;
    spawnCooldown: number;
    wavePhaseOffset: number;
    lastServedEpoch: number;
    arrivalCursor: number;
    custs: HotdogCustomerState[];
  }

  interface SidewalkQueueCustomer {
    mode: 'absent' | 'arriving' | 'queued';
    appearance: CharacterBuildOptions;
    lx: number;
    lz: number;
    yaw: number;
    stride: number;
    walkSpeed: number;
    serviceProgress: number;
    targetSlotX: number;
    worldWaypoints: Array<[number, number]>;
    wpIdx: number;
    originPorchKey: string;
    originDoorX: number;
    originDoorZ: number;
    originDoorTimer: number;
    preferredOutcome?: CitizenDepartureOutcome;
  }

  interface SidewalkQueueRuntime {
    init: boolean;
    serveTimer: number;
    spawnCooldown: number;
    wavePhaseOffset: number;
    arrivalCursor: number;
    serveCount: number;
    custs: SidewalkQueueCustomer[];
  }

  type ScooterRentalPhase =
    | 'idle'
    | 'walking_to_station'
    | 'paying_qr'
    | 'mounting'
    | 'riding_loop'
    | 'returning_to_dock'
    | 'walking_home';

  interface ScooterStationRuntime {
    init: boolean;
    activeRiderIdx: number;
    activeSlotIdx: number;
    phase: ScooterRentalPhase;
    phaseTimer: number;
    stride: number;
    worldX: number;
    worldZ: number;
    headingYaw: number;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
    detourX?: number;
    detourZ?: number;
    detourTimer?: number;
    worldWaypoints: Array<[number, number]>;
    wpIdx: number;
    homeEnt: ResidentialEntranceAnchor | null;
    originPorchKey: string;
    originDoorX: number;
    originDoorZ: number;
    originDoorTimer: number;
    intercomFired: boolean;
    loopCount: number;
  }

  interface BlockActivitySlot {
    kind: BlockActivityKind;
    root: THREE.Group;
    assignedKey: string;
    figs: ArticulatedHuman[];
    balls: THREE.Mesh[];
    swingPivot: THREE.Group | null;
    bmxUnit: ReturnType<typeof buildPedestrianUnitVisuals> | null;
    skaterUnit: ReturnType<typeof buildPedestrianUnitVisuals> | null;
    pigeons: Pigeon3DActor[];
    dockedScooters: THREE.Mesh[];
    activeScooterGroup: THREE.Group | null;
    beaconMesh?: THREE.Mesh | null;
    car3dInstance?: Car3DInstance | null;
    carGroup?: THREE.Group | null;
    garageDoorPivot?: THREE.Group | null;
    carHeadlightsGroup?: THREE.Group | null;
    phaseSeed: number;
    chimeTriggered?: boolean;
    doorCloserTriggered?: boolean;
    dogRig?: DogRig | null;
    lastAudioSec?: number;
    fountainRig?: VipFountainRig | null;
    dominoChessRig?: DominoChessRig | null;
    garagePlaygroundRig?: GaragePlaygroundRig | null;
    broomPivot?: THREE.Group | null;
    trimLeaves?: THREE.Mesh[];
    hotdogState?: HotdogStandRuntime | null;
    vendingState?: SidewalkQueueRuntime | null;
    paymentState?: SidewalkQueueRuntime | null;
    scooterState?: ScooterStationRuntime | null;
    drinkMeshes?: THREE.Mesh[];
    workerTrashBags?: THREE.Mesh[];
    musicianInstrKind?: 'acoustic_guitar' | 'accordion';
    lastBballBounceIdx?: number;
    lastBballRimEpoch?: number;
  }

  const VIP_NEON_PALETTE: THREE.Color[] = [
    new THREE.Color(0xec4899), // Розовый (Pink)
    new THREE.Color(0x38bdf8), // Синий (Blue)
    new THREE.Color(0xfacc15), // Жёлтый (Yellow)
    new THREE.Color(0x22c55e), // Зелёный (Green)
  ];

  // 1 shared non-shadow PointLight placed dynamically at the closest visible VIP fountain
  const vipFountainPointLight = new THREE.PointLight(0xec4899, 0, 32, 1.5);
  vipFountainPointLight.castShadow = false;
  vipFountainPointLight.position.set(0, 2.5, 0);
  // Intentionally detached from highwayGroup: adding a PointLight mid-session changes
  // NUM_POINT_LIGHTS and triggers a multi-second WebGL shader recompile across the entire city.

  // Shared pre-built VIP fountain geometries
  const makeHorizontalWaterDiscGeo = (radius: number) => {
    const geo = new THREE.RingGeometry(0.02, radius, 28, 7);
    geo.rotateX(-Math.PI / 2);
    return track(geo);
  };
  const vipMainPoolGeo = makeHorizontalWaterDiscGeo(3.46);
  const vipUpperPoolGeo = makeHorizontalWaterDiscGeo(1.74);
  const vipSatPoolGeo = makeHorizontalWaterDiscGeo(1.12);

  const vipCentralPlumeOuterGeo = track(new THREE.CylinderGeometry(0.26, 0.14, 2.25, 14, 5, true));
  const vipCentralPlumeCoreGeo = track(new THREE.CylinderGeometry(0.11, 0.07, 2.65, 10, 4, true));
  const vipCascadeCurtainGeo = track(new THREE.CylinderGeometry(1.82, 2.12, 1.24, 24, 4, true));
  const vipSatPlumeGeo = track(new THREE.CylinderGeometry(0.18, 0.09, 1.12, 10, 3, true));

  const vipMainNeonRingGeo = track(new THREE.TorusGeometry(3.26, 0.045, 6, 32));
  vipMainNeonRingGeo.rotateX(Math.PI / 2);
  const vipUpperNeonRingGeo = track(new THREE.TorusGeometry(1.62, 0.036, 6, 24));
  vipUpperNeonRingGeo.rotateX(Math.PI / 2);
  const vipSatNeonRingGeo = track(new THREE.TorusGeometry(1.02, 0.03, 6, 18));
  vipSatNeonRingGeo.rotateX(Math.PI / 2);

  // 12 Parabolic arching nozzle water streams baked into a single multi-ribbon BufferGeometry
  const buildNozzleArcsGeo = () => {
    const arcs: THREE.BufferGeometry[] = [];
    for (let n = 0; n < 12; n++) {
      const ang = (n / 12) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const pts: THREE.Vector3[] = [];
      const steps = 8;
      for (let k = 0; k <= steps; k++) {
        const u = k / steps;
        const r = 2.65 - u * 1.18;
        const y = 0.72 + Math.sin(u * Math.PI) * 1.05 - u * 0.08;
        pts.push(new THREE.Vector3(cosA * r, y, sinA * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.TubeGeometry(curve, 10, 0.034, 5, false);
      arcs.push(tube);
    }
    const merged = mergeGeometries(arcs, false);
    for (const a of arcs) a.dispose();
    return track(merged);
  };
  const vipNozzleArcsGeo = buildNozzleArcsGeo();

  const createVipWaterPoolShaderMat = () =>
    track(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uNeonColor: { value: new THREE.Color(0xec4899) },
          uAltColor: { value: new THREE.Color(0x38bdf8) },
        },
        vertexShader: `
          uniform float uTime;
          varying vec2 vLocalXZ;
          varying float vWave;
          void main() {
            vec3 pos = position;
            float r = length(pos.xz);
            float w = sin(r * 11.0 - uTime * 5.2) * 0.015
                    + sin(pos.x * 6.0 + uTime * 3.4) * cos(pos.z * 6.0 - uTime * 2.9) * 0.008;
            pos.y += w;
            vLocalXZ = pos.xz;
            vWave = w;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uNeonColor;
          uniform vec3 uAltColor;
          varying vec2 vLocalXZ;
          varying float vWave;
          void main() {
            float r = length(vLocalXZ);
            float ang = atan(vLocalXZ.y, vLocalXZ.x);
            float ripple1 = 0.5 + 0.5 * sin(r * 13.5 - uTime * 5.6 + sin(ang * 4.0 + uTime) * 0.45);
            float ripple2 = 0.5 + 0.5 * sin((r - 2.1) * 18.0 + uTime * 4.2);
            float ringPulse = smoothstep(0.55, 0.96, ripple1) * 0.65 + smoothstep(0.65, 0.98, ripple2) * 0.35;
            vec3 baseWater = vec3(0.03, 0.16, 0.28);
            float rimGlow = smoothstep(0.6, 3.4, r) * 0.42 + 0.38;
            vec3 col = mix(baseWater, uNeonColor * 1.15, rimGlow);
            col += mix(uAltColor, vec3(0.88, 0.98, 1.0), 0.55) * ringPulse * (0.48 + vWave * 8.0);
            gl_FragColor = vec4(col, 0.88);
          }
        `,
        transparent: true,
        depthWrite: false,
      })
    );

  const createVipWaterStreamShaderMat = () =>
    track(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uNeonColor: { value: new THREE.Color(0xec4899) },
          uAltColor: { value: new THREE.Color(0x38bdf8) },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uNeonColor;
          uniform vec3 uAltColor;
          varying vec2 vUv;
          void main() {
            float streaks = 0.5 + 0.5 * sin(vUv.x * 42.0 + sin(vUv.y * 8.0 - uTime * 4.0) * 1.4);
            float flow = 0.5 + 0.5 * sin(vUv.y * 20.0 - uTime * 9.5 + streaks * 2.2);
            float fadeEnds = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
            float foam = pow(streaks * flow, 1.25);
            vec3 streamCol = mix(uNeonColor, vec3(0.86, 0.97, 1.0), 0.38 + foam * 0.55);
            streamCol += uAltColor * 0.25 * (1.0 - vUv.y);
            float alpha = fadeEnds * (0.34 + foam * 0.56);
            gl_FragColor = vec4(streamCol, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );

  // Reusable scratch objects for zero-allocation InstancedMesh droplet updates
  const _dropDummyPos = new THREE.Vector3();
  const _dropDummyQuat = new THREE.Quaternion();
  const _dropDummyScale = new THREE.Vector3();
  const _dropDummyMat = new THREE.Matrix4();
  const _fountainWhiteColor = new THREE.Color(0xffffff);
  const vipDropletGeo = track(new THREE.SphereGeometry(0.055, 6, 5));

  // Chess & Dominoes static tabletop base geometries (baked cleanly with getOrBakeParts)
  const buildChessBoardGeo = () => {
    const parts: ColoredPartSpec[] = [
      { geo: unitBox, hex: 0x451a03, pos: [0, 0.012, 0], scale: [0.58, 0.024, 0.58] }, // frame
    ];
    const sq = 0.08;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const light = (r + c) % 2 === 0;
        parts.push({
          geo: unitBox,
          hex: light ? 0xfef3c7 : 0x1e293b,
          pos: [(c - 2.5) * sq, 0.026, (r - 2.5) * sq],
          scale: [sq * 0.96, 0.006, sq * 0.96],
        });
      }
    }
    // Stationary carved chess pieces on board
    const pieceCoords: Array<[number, number, boolean, number]> = [
      [-0.2, -0.2, false, 0.065],
      [-0.04, -0.2, false, 0.085],
      [0.12, -0.12, false, 0.055],
      [0.2, -0.2, false, 0.07],
      [-0.12, -0.04, false, 0.055],
      [-0.2, 0.2, true, 0.07],
      [0.04, 0.2, true, 0.088],
      [0.2, 0.12, true, 0.055],
      [-0.12, 0.12, true, 0.055],
      [0.12, 0.04, true, 0.062],
    ];
    for (const [px, pz, isWhite, h] of pieceCoords) {
      const col = isWhite ? 0xf8fafc : 0x0f172a;
      parts.push({ geo: unitCyl, hex: col, pos: [px, 0.029 + h * 0.4, pz], scale: [0.018, h * 0.8, 0.018] });
      parts.push({ geo: unitSphere, hex: col, pos: [px, 0.029 + h * 0.9, pz], scale: [0.014, 0.014, 0.014] });
    }
    // Wooden mechanical chess clock beside board
    parts.push({ geo: unitBox, hex: 0x78350f, pos: [0.38, 0.045, -0.05], scale: [0.09, 0.075, 0.16] });
    parts.push({ geo: unitCyl, hex: 0xfef9c3, pos: [0.333, 0.05, -0.09], rot: [0, 0, Math.PI / 2], scale: [0.024, 0.008, 0.024] });
    parts.push({ geo: unitCyl, hex: 0xfef9c3, pos: [0.333, 0.05, -0.01], rot: [0, 0, Math.PI / 2], scale: [0.024, 0.008, 0.024] });
    return getOrBakeParts('courtyard_chessboard_set_v1', () => parts);
  };
  const courtyardChessGeo = buildChessBoardGeo();

  const buildDominoTableGeo = () => {
    const parts: ColoredPartSpec[] = [
      { geo: unitBox, hex: 0x14532d, pos: [0, 0.008, 0], scale: [0.74, 0.016, 0.56] }, // green felt mat
    ];
    // Snaking laid domino chain on table
    const tiles: Array<[number, number, number]> = [
      [-0.22, -0.06, 0],
      [-0.12, -0.06, 0],
      [-0.02, -0.06, 0],
      [0.06, -0.01, Math.PI / 2],
      [0.06, 0.09, Math.PI / 2],
      [-0.04, 0.14, 0],
      [-0.14, 0.14, 0],
      [0.16, -0.06, 0],
      [0.24, -0.01, Math.PI / 2],
    ];
    for (const [tx, tz, rY] of tiles) {
      parts.push({ geo: unitBox, hex: 0xf8fafc, pos: [tx, 0.022, tz], rot: [0, rY, 0], scale: [0.088, 0.012, 0.044] });
      parts.push({ geo: unitBox, hex: 0x0f172a, pos: [tx, 0.029, tz], rot: [0, rY, 0], scale: [0.006, 0.004, 0.04] });
    }
    // Standing domino racks in front of each player
    for (const sideZ of [-0.36, 0.36]) {
      parts.push({ geo: unitBox, hex: 0x78350f, pos: [0, 0.015, sideZ], scale: [0.36, 0.03, 0.04] });
      for (let i = -2; i <= 2; i++) {
        parts.push({
          geo: unitBox,
          hex: 0xf1f5f9,
          pos: [i * 0.056, 0.048, sideZ],
          scale: [0.038, 0.062, 0.014],
        });
      }
    }
    return getOrBakeParts('courtyard_domino_set_v1', () => parts);
  };
  const courtyardDominoGeo = buildDominoTableGeo();

  const activeChessPieceGeo = getOrBakeParts('courtyard_active_chess_piece_v1', () => [
    { geo: unitCyl, hex: 0xf8fafc, pos: [0, 0.036, 0], scale: [0.02, 0.072, 0.02] },
    { geo: unitSphere, hex: 0xf8fafc, pos: [0, 0.08, 0], scale: [0.018, 0.02, 0.018] },
  ]);
  const activeDominoTileGeo = getOrBakeParts('courtyard_active_domino_tile_v1', () => [
    { geo: unitBox, hex: 0xf8fafc, pos: [0, 0.008, 0], scale: [0.088, 0.014, 0.044] },
    { geo: unitBox, hex: 0x0f172a, pos: [0, 0.016, 0], scale: [0.007, 0.004, 0.04] },
  ]);
  const elderRedMugGeo = getOrBakeParts('courtyard_elder_red_mug_v1', () => [
    { geo: unitCyl, hex: 0xe11d48, pos: [0, 0.048, 0], scale: [0.042, 0.095, 0.042] },
    { geo: unitCyl, hex: 0x451a03, pos: [0, 0.092, 0], scale: [0.036, 0.01, 0.036] },
    { geo: unitBox, hex: 0xe11d48, pos: [0.046, 0.048, 0], scale: [0.024, 0.052, 0.012] },
  ]);

  const buildCourtyardCarouselGeo = () => {
    const parts: ColoredPartSpec[] = [
      { geo: unitCyl, hex: 0x10b981, pos: [0, 0.08, 0], scale: [2.4, 0.12, 2.4] },
      { geo: unitCyl, hex: 0xfacc15, pos: [0, 0.142, 0], scale: [2.26, 0.014, 2.26] },
      { geo: unitCyl, hex: 0x334155, pos: [0, 0.15, 0], scale: [1.85, 0.01, 1.85] },
      { geo: unitCyl, hex: 0xf59e0b, pos: [0, 0.55, 0], scale: [0.24, 0.85, 0.24] },
      { geo: unitSphere, hex: 0xef4444, pos: [0, 0.99, 0], scale: [0.11, 0.11, 0.11] },
    ];
    for (let cr = 0; cr < 4; cr++) {
      const ang = (cr / 4) * Math.PI * 2;
      const hx = Math.cos(ang) * 0.75;
      const hz = Math.sin(ang) * 0.75;
      parts.push({ geo: unitBox, hex: 0x38bdf8, pos: [hx, 0.42, hz], rot: [0, -ang, 0], scale: [0.06, 0.56, 0.06] });
      parts.push({ geo: unitBox, hex: 0xe11d48, pos: [hx, 0.7, hz], rot: [0, -ang, 0], scale: [0.06, 0.06, 0.55] });
    }
    return getOrBakeParts('courtyard_carousel_deck_v1', () => parts);
  };
  const courtyardCarouselDeckGeo = buildCourtyardCarouselGeo();

  const courtyardSandboxToysGeo = getOrBakeParts('courtyard_sandbox_toys_v1', () => [
    { geo: unitCyl, hex: 0xfde047, pos: [0, 0.055, 0], scale: [0.42, 0.11, 0.42] },
    { geo: unitCyl, hex: 0xfef08a, pos: [0, 0.14, 0], scale: [0.22, 0.1, 0.22] },
    { geo: unitBox, hex: 0xf59e0b, pos: [0, 0.21, 0], scale: [0.07, 0.05, 0.07] },
    { geo: unitCyl, hex: 0xef4444, pos: [0.34, 0.065, 0.18], scale: [0.14, 0.13, 0.14] },
    { geo: unitBox, hex: 0x38bdf8, pos: [0.34, 0.135, 0.18], scale: [0.15, 0.018, 0.018] },
    { geo: unitBox, hex: 0x22c55e, pos: [-0.28, 0.015, -0.16], rot: [0, 0.6, 0], scale: [0.075, 0.016, 0.24] },
  ]);

  // Mechanized ribbed steel roll-up shutter door for residential Garage Bay #15 (top-hinged at y=0, hanging down -2.44m)
  const buildCourtyardGarageDoorGeo = () => {
    const parts: ColoredPartSpec[] = [
      { geo: unitBox, hex: 0x0369a1, pos: [0, -1.22, 0], scale: [2.86, 2.44, 0.06] },
      { geo: unitBox, hex: 0xcbd5e1, pos: [0, -2.415, 0.025], scale: [2.88, 0.05, 0.075] },
      { geo: unitBox, hex: 0xe2e8f0, pos: [0, -1.32, 0.048], scale: [0.24, 0.06, 0.04] },
    ];
    for (let rib = 0; rib < 7; rib++) {
      parts.push({
        geo: unitBox,
        hex: 0x0f172a,
        pos: [0, -0.22 - rib * 0.33, 0.032],
        scale: [2.84, 0.055, 0.03],
      });
    }
    return getOrBakeParts('courtyard_garage_door_v1', () => parts);
  };
  const courtyardGarageDoorGeo = buildCourtyardGarageDoorGeo();

  // 3D Yellow-Green Thermal Delivery Backpack for courtyard courier (torso-aligned)
  const courierThermalPackGeo = getOrBakeParts('courier_thermal_pack_v1', () => [
    // Insulated yellow cargo cube
    { geo: unitBox, hex: 0xfacc15, pos: [0, 1.15, -0.23], scale: [0.35, 0.42, 0.24] },
    // Dark forest-green hinged insulated lid
    { geo: unitBox, hex: 0x15803d, pos: [0, 1.375, -0.23], scale: [0.37, 0.055, 0.26] },
    // Green reinforced side pockets
    { geo: unitBox, hex: 0x15803d, pos: [-0.178, 1.15, -0.23], scale: [0.018, 0.34, 0.21] },
    { geo: unitBox, hex: 0x15803d, pos: [0.178, 1.15, -0.23], scale: [0.018, 0.34, 0.21] },
    // Lime-green branding stripe & high-vis reflective strip
    { geo: unitBox, hex: 0x84cc16, pos: [0, 1.24, -0.352], scale: [0.33, 0.08, 0.016] },
    { geo: unitBox, hex: 0xe2e8f0, pos: [0, 1.07, -0.354], scale: [0.31, 0.032, 0.016] },
    { geo: unitBox, hex: 0xe2e8f0, pos: [-0.184, 1.07, -0.23], scale: [0.014, 0.032, 0.16] },
    { geo: unitBox, hex: 0xe2e8f0, pos: [0.184, 1.07, -0.23], scale: [0.014, 0.032, 0.16] },
    // Top carry handle & padded dark shoulder harness straps
    { geo: unitBox, hex: 0x1e293b, pos: [0, 1.415, -0.21], scale: [0.12, 0.024, 0.032] },
    { geo: waistTorus, hex: 0x1e293b, pos: [-0.102, 1.22, -0.025], rot: [0, Math.PI / 2, 0], scale: [0.105, 0.078, 0.036] },
    { geo: waistTorus, hex: 0x1e293b, pos: [0.102, 1.22, -0.025], rot: [0, Math.PI / 2, 0], scale: [0.105, 0.078, 0.036] },
    { geo: unitBox, hex: 0x0f172a, pos: [0, 1.16, 0.092], scale: [0.16, 0.024, 0.02] },
  ]);

  // Shared additive low-beam headlight cone & asphalt light pool for commuting resident BMW M3 Cyber
  const carHeadlightConeGeo = (() => {
    const geo = new THREE.ConeGeometry(0.95, 5.4, 14, 1, true);
    geo.translate(0, -2.7, 0); // apex at (0,0,0), base at (0,-5.4,0)
    geo.rotateX(-Math.PI / 2 + 0.095); // point along +Z with gentle downward low-beam pitch
    return track(geo);
  })();
  const carHeadlightPoolGeo = (() => {
    const geo = new THREE.CircleGeometry(1.45, 18);
    geo.rotateX(-Math.PI / 2);
    geo.scale(1.15, 1, 2.25);
    return track(geo);
  })();
  const carHeadlightLensGeo = track(new THREE.SphereGeometry(0.085, 8, 6));
  const carHeadlightBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    })
  );
  const carHeadlightPoolMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      blending: THREE.NormalBlending,
    })
  );
  const carHeadlightLensMat = track(new THREE.MeshBasicMaterial({ color: 0xf5deb3 }));

  const blockActivitySlots: BlockActivitySlot[] = [];

  // Composite 3D Municipal Garbage Truck («ЭКО-ГОРОД МУСОРОВОЗ») with cab, ribbed compactor body, open rear hopper & 6 wheels!
  const garbageTruckGeo = getOrBakeParts('municipal_garbage_truck_v1', () => [
    // Chassis frame + heavy axles
    { geo: unitBox, hex: 0x0f172a, pos: [0, 0.56, 0], scale: [2.36, 0.34, 7.9] },
    // Forward cab (white & municipal emerald trim + dark panoramic windshield + bumper + grille + side mirrors)
    { geo: unitBox, hex: 0xdce4ee, pos: [0, 1.56, 2.75], scale: [2.44, 1.88, 2.15] },
    { geo: unitBox, hex: 0x10b981, pos: [0, 0.92, 2.78], scale: [2.48, 0.52, 2.18] },
    { geo: unitBox, hex: 0x0f172a, pos: [0, 1.82, 3.84], scale: [2.18, 0.78, 0.08] },
    { geo: unitBox, hex: 0x1e293b, pos: [0, 0.54, 3.92], scale: [2.52, 0.36, 0.28] },
    { geo: unitBox, hex: 0xfef08a, pos: [-0.92, 0.82, 3.88], scale: [0.34, 0.18, 0.06] },
    { geo: unitBox, hex: 0xfef08a, pos: [0.92, 0.82, 3.88], scale: [0.34, 0.18, 0.06] },
    // Ribbed orange & emerald compactor body + rear hydraulic tailgate hopper at z = -3.85
    { geo: unitBox, hex: 0xf97316, pos: [0, 1.88, -0.85], scale: [2.56, 2.32, 4.85] },
    { geo: unitBox, hex: 0x15803d, pos: [0, 1.15, -0.85], scale: [2.6, 0.48, 4.9] },
    { geo: unitBox, hex: 0xea580c, pos: [0, 1.92, -3.55], scale: [2.46, 2.18, 0.82] },
    // Dark open rear hopper trough where sanitation workers toss trash bags!
    { geo: unitBox, hex: 0x1e293b, pos: [0, 1.08, -3.96], scale: [2.16, 0.78, 0.56] },
    { geo: unitCyl, hex: 0xef4444, pos: [-1.02, 0.82, -3.98], rot: [Math.PI / 2, 0, 0], scale: [0.11, 0.06, 0.11] },
    { geo: unitCyl, hex: 0xef4444, pos: [1.02, 0.82, -3.98], rot: [Math.PI / 2, 0, 0], scale: [0.11, 0.06, 0.11] },
    // 6 heavy radial truck wheels
    { geo: unitCyl, hex: 0x090d16, pos: [-1.22, 0.52, 2.65], rot: [0, 0, Math.PI / 2], scale: [0.52, 0.32, 0.52] },
    { geo: unitCyl, hex: 0x090d16, pos: [1.22, 0.52, 2.65], rot: [0, 0, Math.PI / 2], scale: [0.52, 0.32, 0.52] },
    { geo: unitCyl, hex: 0x090d16, pos: [-1.22, 0.52, -1.35], rot: [0, 0, Math.PI / 2], scale: [0.52, 0.36, 0.52] },
    { geo: unitCyl, hex: 0x090d16, pos: [1.22, 0.52, -1.35], rot: [0, 0, Math.PI / 2], scale: [0.52, 0.36, 0.52] },
    { geo: unitCyl, hex: 0x090d16, pos: [-1.22, 0.52, -2.68], rot: [0, 0, Math.PI / 2], scale: [0.52, 0.36, 0.52] },
    { geo: unitCyl, hex: 0x090d16, pos: [1.22, 0.52, -2.68], rot: [0, 0, Math.PI / 2], scale: [0.52, 0.36, 0.52] },
  ]);
  const amberBeaconOnMat = track(
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#f59e0b').multiplyScalar(1.20) })
  );

  const soccerBallGeo = getOrBakeParts('sport_soccer_ball_v1', () => [
    { geo: unitSphere, hex: 0xf8fafc, scale: [0.13, 0.13, 0.13] },
    { geo: softSphere, hex: 0x0f172a, pos: [0, 0.11, 0], scale: [0.055, 0.03, 0.055] },
    { geo: softSphere, hex: 0x0f172a, pos: [0.1, -0.04, 0.04], scale: [0.045, 0.045, 0.03] },
    { geo: softSphere, hex: 0x0f172a, pos: [-0.09, -0.04, -0.05], scale: [0.045, 0.045, 0.03] },
  ]);
  const basketBallGeo = getOrBakeParts('sport_basket_ball_v1', () => [
    { geo: unitSphere, hex: 0xea580c, scale: [0.14, 0.14, 0.14] },
    { geo: waistTorus, hex: 0x18181b, scale: [0.115, 0.115, 0.04] },
  ]);
  const tennisBallGeo = getOrBakeParts('sport_tennis_ball_v1', () => [
    { geo: unitSphere, hex: 0xa3e635, scale: [0.055, 0.055, 0.055] },
  ]);
  const pingPongBallGeo = getOrBakeParts('sport_pingpong_ball_v1', () => [
    { geo: unitSphere, hex: 0xffffff, scale: [0.036, 0.036, 0.036] },
  ]);

  // Pre-baked Crisp CanvasTexture Signage for Hotdog / Burger / Shawarma Kiosk (Zero per-frame allocation)
  const buildHotdogSignageAssets = () => {
    const mkTex = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
      const cvs = document.createElement('canvas');
      cvs.width = w;
      cvs.height = h;
      const ctx = cvs.getContext('2d');
      if (ctx) draw(ctx);
      const tex = track(new THREE.CanvasTexture(cvs));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return track(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    };

    const roofMat = mkTex(1024, 160, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 1024, 0);
      grad.addColorStop(0, '#7f1d1d');
      grad.addColorStop(0.5, '#b91c1c');
      grad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 160);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 1008, 144);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 54px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ХОТ-ДОГ • БУРГЕР • ШАУРМА', 512, 66);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px "Inter", system-ui, sans-serif';
      ctx.fillText('ГОРЯЧИЙ СТРИТ-ФУД И КОФЕ • 24/7', 512, 122);
    });

    const menuMat = mkTex(640, 224, (ctx) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 640, 224);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, 628, 212);
      ctx.fillStyle = '#facc15';
      ctx.font = '900 32px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('МЕНЮ • СВЕЖИЙ ГРИЛЬ', 320, 42);
      ctx.textAlign = 'left';
      ctx.font = '700 28px "Inter", system-ui, sans-serif';
      const rows = [
        ['ХОТ-ДОГ КЛАССИК', '$2.50'],
        ['ДВОЙНОЙ БУРГЕР', '$4.00'],
        ['ШАУРМА НА ВЕРТЕЛЕ', '$3.50'],
        ['КОФЕ / ЛИМОНАД', '$2.00'],
      ];
      rows.forEach(([label, price], i) => {
        const y = 86 + i * 35;
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(label, 34, y);
        ctx.fillStyle = '#4ade80';
        ctx.textAlign = 'right';
        ctx.fillText(price, 606, y);
        ctx.textAlign = 'left';
      });
    });

    const promoMat = mkTex(384, 512, (ctx) => {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, 384, 512);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 368, 496);

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(20, 22, 344, 88);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 46px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('АКЦИЯ -30%', 192, 78);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 26px "Inter", system-ui, sans-serif';
      ctx.fillText('КОМБО ДНЯ НА ВЫНОС', 192, 146);

      const items = [
        { name: 'ХОТ-ДОГ', price: '$2.50', old: '$3.50', col: '#f97316' },
        { name: 'БУРГЕР', price: '$4.00', old: '$5.80', col: '#facc15' },
        { name: 'ШАУРМА', price: '$3.50', old: '$5.00', col: '#22c55e' },
      ];
      items.forEach((it, idx) => {
        const top = 176 + idx * 96;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(26, top, 332, 82);
        ctx.fillStyle = it.col;
        ctx.fillRect(26, top, 12, 82);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.font = '900 32px "Inter", system-ui, sans-serif';
        ctx.fillText(it.name, 52, top + 38);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 20px "Inter", system-ui, sans-serif';
        ctx.fillText('ВСЕГДА ГОРЯЧИЙ', 52, top + 66);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#4ade80';
        ctx.font = '900 34px "Inter", system-ui, sans-serif';
        ctx.fillText(it.price, 344, top + 40);
        ctx.fillStyle = '#f87171';
        ctx.font = '700 20px "Inter", system-ui, sans-serif';
        ctx.fillText(it.old, 344, top + 68);
      });

      ctx.fillStyle = '#facc15';
      ctx.textAlign = 'center';
      ctx.font = '800 24px "Inter", system-ui, sans-serif';
      ctx.fillText('ОТКРЫТО 24/7 • ЖДЁМ ВАС!', 192, 482);
    });

    const roofGeo = track(new THREE.PlaneGeometry(3.48, 0.45));
    const menuGeo = track(new THREE.PlaneGeometry(1.96, 0.68));
    const promoGeo = track(new THREE.PlaneGeometry(0.74, 1.02));
    return { roofMat, menuMat, promoMat, roofGeo, menuGeo, promoGeo };
  };
  const hotdogSignageAssets = buildHotdogSignageAssets();

  const createOneBlockActivitySlot = (slotIdx: number) => {
    const kind = ACTIVITY_BUILD_QUEUE[slotIdx];
    const root = new THREE.Group();
    root.visible = false;
    highwayGroup.add(root);

    const figs: ArticulatedHuman[] = [];
    const balls: THREE.Mesh[] = [];
    const pigeons: Pigeon3DActor[] = [];
    const dockedScooters: THREE.Mesh[] = [];
    let activeScooterGroup: THREE.Group | null = null;
    let beaconMesh: THREE.Mesh | null = null;
    let swingPivot: THREE.Group | null = null;
    let bmxUnit: ReturnType<typeof buildPedestrianUnitVisuals> | null = null;
    let skaterUnit: ReturnType<typeof buildPedestrianUnitVisuals> | null = null;
    let car3dInstance: Car3DInstance | null = null;
    let carGroup: THREE.Group | null = null;
    let garageDoorPivot: THREE.Group | null = null;
    let carHeadlightsGroup: THREE.Group | null = null;
    let dogRig: DogRig | null = null;
    let fountainRig: VipFountainRig | null = null;
    let dominoChessRig: DominoChessRig | null = null;
    let garagePlaygroundRig: GaragePlaygroundRig | null = null;
    const baseSeed = 4100 + slotIdx * 37;

    let hotdogState: HotdogStandRuntime | null = null;
    let vendingState: SidewalkQueueRuntime | null = null;
    let paymentState: SidewalkQueueRuntime | null = null;
    let scooterState: ScooterStationRuntime | null = null;
    const drinkMeshes: THREE.Mesh[] = [];
    const workerTrashBags: THREE.Mesh[] = [];
    if (kind === 'football_cage') {
      for (let p = 0; p < 4; p++) {
        const fig = createDetailedCharacter({
          kind: p % 2 === 0 ? 'male' : 'rapper',
          seed: baseSeed + p * 10 + 3,
        });
        root.add(fig.group);
        figs.push(fig);
      }
      const ball = new THREE.Mesh(soccerBallGeo, humanVertexMat);
      root.add(ball);
      balls.push(ball);
    } else if (kind === 'basketball_court') {
      for (let p = 0; p < 3; p++) {
        const fig = createDetailedCharacter({
          kind: p === 0 ? 'rapper' : 'male',
          seed: baseSeed + p * 10 + 3,
        });
        root.add(fig.group);
        figs.push(fig);
      }
      const ball = new THREE.Mesh(basketBallGeo, humanVertexMat);
      root.add(ball);
      balls.push(ball);
    } else if (kind === 'workout_gym') {
      for (let p = 0; p < 3; p++) {
        const fig = createDetailedCharacter({
          kind: p === 2 ? 'female' : 'male',
          seed: baseSeed + p * 10 + 3,
        });
        root.add(fig.group);
        figs.push(fig);
      }
    } else if (kind === 'tennis_court') {
      for (let p = 0; p < 2; p++) {
        const fig = createDetailedCharacter({
          kind: p === 0 ? 'male' : 'female',
          seed: baseSeed + p * 10 + 3,
          rightProp: 'tennis_racket',
        });
        root.add(fig.group);
        figs.push(fig);
      }
      const ball = new THREE.Mesh(tennisBallGeo, microGlowMat);
      root.add(ball);
      balls.push(ball);
    } else if (kind === 'ping_pong_zone') {
      for (let p = 0; p < 4; p++) {
        const fig = createDetailedCharacter({
          kind: p % 2 === 0 ? 'male' : 'female',
          seed: baseSeed + p * 10 + 3,
          rightProp: 'pingpong_paddle',
        });
        root.add(fig.group);
        figs.push(fig);
      }
      const ball1 = new THREE.Mesh(pingPongBallGeo, microGlowMat);
      const ball2 = new THREE.Mesh(pingPongBallGeo, microGlowMat);
      root.add(ball1, ball2);
      balls.push(ball1, ball2);
    } else if (kind === 'skate_bmx_park') {
      bmxUnit = buildPedestrianUnitVisuals('bmx_rider', baseSeed + 5);
      skaterUnit = buildPedestrianUnitVisuals('skater', baseSeed + 17);
      root.add(bmxUnit.group, skaterUnit.group);
    } else if (kind === 'kids_sandbox_playground') {
      const sandBoy = createDetailedCharacter({
        kind: 'child_boy',
        seed: baseSeed + 3,
        seated: true,
      });
      const sandGirl = createDetailedCharacter({
        kind: 'child_girl',
        seed: baseSeed + 11,
        seated: true,
      });
      const parentFig = createDetailedCharacter({
        kind: slotIdx % 2 === 0 ? 'female' : 'male',
        seed: baseSeed + 19,
        seated: true,
        rightProp: 'coffee',
      });
      sandBoy.group.position.set(-4.55, computePreSeatedLocalY(0.24, sandBoy.baseScale), -1.85);
      sandBoy.group.rotation.y = 0.72;
      sandGirl.group.position.set(-3.65, computePreSeatedLocalY(0.24, sandGirl.baseScale), -1.15);
      sandGirl.group.rotation.y = -2.35;
      parentFig.group.position.set(-0.2, computePreSeatedLocalY(0.5, parentFig.baseScale), 4.8);
      parentFig.group.rotation.y = Math.PI;
      root.add(sandBoy.group, sandGirl.group, parentFig.group);

      swingPivot = new THREE.Group();
      swingPivot.position.set(3.25, 2.38, 2.9);
      const sbChainGeo = track(new THREE.BoxGeometry(0.02, 1.82, 0.02));
      const sbChainMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4 }));
      const sbChL = new THREE.Mesh(sbChainGeo, sbChainMat);
      sbChL.position.set(-0.21, -0.91, 0);
      const sbChR = new THREE.Mesh(sbChainGeo, sbChainMat);
      sbChR.position.set(0.21, -0.91, 0);
      const sbSeatMesh = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.52, 0.06, 0.34)),
        track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 }))
      );
      sbSeatMesh.position.set(0, -1.82, 0);
      swingPivot.add(sbChL, sbChR, sbSeatMesh);

      const swingChild = createDetailedCharacter({
        kind: 'child_girl',
        seed: baseSeed + 27,
        seated: true,
      });
      swingChild.group.position.set(0, computePreSeatedLocalY(-1.79, swingChild.baseScale), 0);
      swingPivot.add(swingChild.group);
      root.add(swingPivot);
      figs.push(sandBoy, sandGirl, parentFig, swingChild);
    } else if (kind === 'hotdog_stand') {
      // Kiosk signs & sidewalk A-frame promo boards
      const roofSignMesh = new THREE.Mesh(hotdogSignageAssets.roofGeo, hotdogSignageAssets.roofMat);
      roofSignMesh.position.set(0, 2.86, 0.905);
      const menuBoardMesh = new THREE.Mesh(hotdogSignageAssets.menuGeo, hotdogSignageAssets.menuMat);
      menuBoardMesh.position.set(0, 1.98, -0.845);

      const standGrp = new THREE.Group();
      standGrp.position.set(2.18, 0, 1.68);
      standGrp.rotation.y = -0.36;
      const promoFront = new THREE.Mesh(hotdogSignageAssets.promoGeo, hotdogSignageAssets.promoMat);
      promoFront.position.set(0, 0.59, 0.178);
      promoFront.rotation.x = -0.17;
      const promoBack = new THREE.Mesh(hotdogSignageAssets.promoGeo, hotdogSignageAssets.promoMat);
      promoBack.position.set(0, 0.59, -0.178);
      promoBack.rotation.set(0.17, Math.PI, 0);
      standGrp.add(promoFront, promoBack);
      root.add(roofSignMesh, menuBoardMesh, standGrp);

      // Street-food Chef clearly visible inside the open serving window (Дядя Гриша / Тимур Асанов)
      const vendor = createDetailedCharacter({
        kind: 'chef',
        seed: slotIdx % 2 === 0 ? 2101 : 2102,
        rightProp: 'spatula',
      });
      vendor.group.position.set(0, 0.08, -0.26);
      vendor.group.rotation.y = 0;
      root.add(vendor.group);
      figs.push(vendor);

      const custs: HotdogCustomerState[] = [];
      for (let q = 0; q < Math.min(HOTDOG_CUSTOMERS_PER_KIOSK, HOTDOG_NAMED_CUSTOMERS.length); q++) {
        const custSpec = HOTDOG_NAMED_CUSTOMERS[q];
        const custAppearance: CharacterBuildOptions = {
          kind: custSpec.appearance.kind as CharacterKind,
          seed: custSpec.appearance.seed,
          leftProp: (custSpec.appearance.leftProp ?? 'none') as HandPropKind,
          rightProp: (custSpec.appearance.rightProp ?? 'none') as HandPropKind,
          hasBackpack: custSpec.appearance.hasBackpack,
        };
        const cust = createDetailedCharacter(custAppearance);
        cust.group.visible = false;
        root.add(cust.group);
        figs.push(cust);
        custs.push({
          mode: 'absent',
          namedId: custSpec.id,
          preferredOutcome: custSpec.primaryOutcome ?? 'porch',
          appearance: custAppearance,
          lx: 0,
          lz: HOTDOG_FRONT_APRON_Z,
          yaw: Math.PI,
          stride: q * 1.4,
          walkSpeed: custSpec.appearance.walkSpeedMps ?? 1.38,
          worldX: 0,
          worldZ: 0,
          headingYaw: Math.PI,
          avoidSide: 0,
          avoidTimer: 0,
          stuckTimer: 0,
          lastWpDist: 999,
          detourTimer: 0,
          arrivalAgeSec: 0,
          worldWaypoints: [],
          wpIdx: 0,
          originPorchKey: '',
          originDoorX: 0,
          originDoorZ: 0,
          originDoorTimer: 0,
        });
      }
      hotdogState = {
        init: false,
        serveTimer: 3.5 + (slotIdx % 4) * 1.1,
        spawnCooldown: 0.6 + (slotIdx % 3) * 0.8,
        wavePhaseOffset: (slotIdx * 1.73) % (Math.PI * 2),
        lastServedEpoch: 0,
        arrivalCursor: slotIdx % Math.max(1, custs.length),
        custs,
      };
    } else if (kind === 'drink_vending_bank') {
      const vendCanGeo = getOrBakeParts('vending_soda_cup_v1', () => [
        { geo: unitCyl, hex: 0x0284c7, pos: [0, -0.2, 0.062], rot: [Math.PI / 2, 0, 0], scale: [0.034, 0.125, 0.034] },
        { geo: unitCyl, hex: 0xe2e8f0, pos: [0, -0.2, 0.126], rot: [Math.PI / 2, 0, 0], scale: [0.032, 0.012, 0.032] },
      ]);
      const vendKinds: Array<'female' | 'male' | 'student' | 'rapper' | 'elderly_woman' | 'elderly_man'> = [
        'female',
        'male',
        'student',
        'rapper',
        'elderly_woman',
        'elderly_man',
      ];
      const vCusts: SidewalkQueueCustomer[] = [];
      for (let q = 0; q < 6; q++) {
        const vendAppearance: CharacterBuildOptions = {
          kind: vendKinds[q],
          seed: baseSeed + 5 + q * 13,
          leftProp: q % 3 === 0 ? 'handbag' : q % 3 === 2 ? 'phone' : 'none',
        };
        const cust = createDetailedCharacter(vendAppearance);
        const drinkMesh = new THREE.Mesh(vendCanGeo, humanVertexMat);
        drinkMesh.visible = false;
        cust.rightForearm.add(drinkMesh);
        drinkMeshes.push(drinkMesh);
        cust.group.visible = false;
        root.add(cust.group);
        figs.push(cust);
        vCusts.push({
          mode: 'absent',
          appearance: vendAppearance,
          lx: 0,
          lz: 2.2,
          yaw: Math.PI,
          stride: q * 1.2,
          walkSpeed: 1.3 + (q % 3) * 0.12,
          serviceProgress: 0,
          targetSlotX: q % 2 === 0 ? -0.68 : 0.68,
          worldWaypoints: [],
          wpIdx: 0,
          originPorchKey: '',
          originDoorX: 0,
          originDoorZ: 0,
          originDoorTimer: 0,
        });
      }
      vendingState = {
        init: false,
        serveTimer: 3.8 + (slotIdx % 3) * 1.1,
        spawnCooldown: 0.7 + (slotIdx % 4) * 0.6,
        wavePhaseOffset: (slotIdx * 1.37) % (Math.PI * 2),
        arrivalCursor: slotIdx % 6,
        serveCount: 0,
        custs: vCusts,
      };
    } else if (kind === 'pigeon_feeding') {
      // Girl or Mother-with-Daughter tossing sunflower seeds onto the asphalt to a calm flock of 9 3D pigeons!
      const isMomAndDaughter = slotIdx % 2 === 0;
      const momOrGirl = createDetailedCharacter({
        kind: 'female',
        seed: baseSeed + 7,
        leftProp: 'handbag',
      });
      momOrGirl.group.position.set(isMomAndDaughter ? -0.32 : 0, 0.02, -0.92);
      momOrGirl.group.rotation.y = 0;
      root.add(momOrGirl.group);
      figs.push(momOrGirl);

      if (isMomAndDaughter) {
        const daughter = createDetailedCharacter({
          kind: 'child_girl',
          seed: baseSeed + 19,
          rightProp: 'ice_cream',
        });
        daughter.group.position.set(0.34, 0.02, -0.78);
        daughter.group.rotation.y = -0.14;
        root.add(daughter.group);
        figs.push(daughter);
      }

      // Thrown sunflower seed stream mesh
      const seedCluster = new THREE.Mesh(seedCrumbGeo, humanVertexMat);
      root.add(seedCluster);
      balls.push(seedCluster);

      // 9 calm ground-walking & pecking 3D pigeons gathered on the sunflower seed patch!
      for (let pg = 0; pg < 9; pg++) {
        const ang = (pg / 9) * Math.PI * 2 + (slotIdx % 3) * 0.4;
        const rad = 0.28 + (pg % 3) * 0.42;
        const bird = createPigeon3DActor(pg * 1.43 + slotIdx, 1.18);
        bird.homeX = Math.cos(ang) * rad * 1.15;
        bird.homeZ = 0.58 + Math.sin(ang) * rad * 0.85;
        bird.root.position.set(bird.homeX, 0.02, bird.homeZ);
        root.add(bird.root);
        pigeons.push(bird);
      }
    } else if (kind === 'outdoor_cafe') {
      // 5 permanent seated café guests eating french fries & sipping cola/coffee under patio umbrellas + 1 arriving/departing guest!
      const seatSpecs: Array<{
        lx: number;
        lz: number;
        rotY: number;
        kind: 'male' | 'female';
        prop: HandPropKind;
      }> = [
        { lx: -3.94, lz: 0, rotY: Math.PI / 2, kind: 'female', prop: 'soda_can' },
        { lx: -2.26, lz: 0, rotY: -Math.PI / 2, kind: 'male', prop: 'coffee' },
        { lx: 0, lz: 0.88, rotY: Math.PI, kind: 'female', prop: 'coffee' },
        { lx: 2.26, lz: 0, rotY: Math.PI / 2, kind: 'male', prop: 'soda_can' },
        { lx: 3.94, lz: 0, rotY: -Math.PI / 2, kind: 'female', prop: 'soda_can' },
      ];
      for (let s = 0; s < seatSpecs.length; s++) {
        const sp = seatSpecs[s];
        const guest = createDetailedCharacter({
          kind: sp.kind,
          seed: baseSeed + s * 11 + 5,
          seated: true,
          rightProp: sp.prop,
        });
        guest.group.position.set(sp.lx, computePreSeatedLocalY(0.5, guest.baseScale), sp.lz);
        guest.group.rotation.y = sp.rotY;
        root.add(guest.group);
        figs.push(guest);
      }

      // Strolling patron arriving/leaving the outdoor café terrace with a cup of coffee
      const patron = createDetailedCharacter({
        kind: slotIdx % 2 === 0 ? 'female' : 'male',
        seed: baseSeed + 71,
        rightProp: 'coffee',
        leftProp: slotIdx % 2 === 0 ? 'handbag' : 'none',
      });
      root.add(patron.group);
      figs.push(patron);
    } else if (kind === 'scooter_station') {
      // 6 Colorful Riviera Electric Scooters docked in the 6 slots (-2.1 + i * 0.7)
      for (let i = 0; i < 6; i++) {
        const scMesh = createRentalScooterMesh(i);
        scMesh.position.set(-2.1 + i * 0.7, 0.1, -0.12);
        scMesh.rotation.y = 0;
        root.add(scMesh);
        dockedScooters.push(scMesh);
      }

      // Active unlockable rental scooter + 3 rotating Named Renters (SCOOTER_NAMED_RIDERS)
      // executing full lifecycle: walk from porch -> scan QR -> mount -> block ride -> return -> walk home!
      const activeColorIdx = slotIdx % 6;
      activeScooterGroup = new THREE.Group();
      activeScooterGroup.visible = false;
      const ridingScooter = createRentalScooterMesh(activeColorIdx);
      activeScooterGroup.add(ridingScooter);
      root.add(activeScooterGroup);

      for (let r = 0; r < Math.min(SCOOTER_RIDERS_PER_STATION, SCOOTER_NAMED_RIDERS.length); r++) {
        const riderSpec = SCOOTER_NAMED_RIDERS[r];
        const riderFig = createDetailedCharacter({
          kind: riderSpec.appearance.kind as CharacterKind,
          seed: riderSpec.appearance.seed,
          leftProp: (riderSpec.appearance.leftProp ?? 'none') as HandPropKind,
          rightProp: (riderSpec.appearance.rightProp ?? 'phone') as HandPropKind,
          hasBackpack: riderSpec.appearance.hasBackpack,
        });
        riderFig.group.visible = false;
        root.add(riderFig.group);
        figs.push(riderFig);
      }

      scooterState = {
        init: false,
        activeRiderIdx: slotIdx % Math.max(1, figs.length),
        activeSlotIdx: activeColorIdx,
        phase: 'idle',
        phaseTimer: 0,
        stride: slotIdx * 1.2,
        worldX: 0,
        worldZ: 0,
        headingYaw: 0,
        avoidSide: 0,
        avoidTimer: 0,
        stuckTimer: 0,
        lastWpDist: 999,
        detourTimer: 0,
        worldWaypoints: [],
        wpIdx: 0,
        homeEnt: null,
        originPorchKey: '',
        originDoorX: 0,
        originDoorZ: 0,
        originDoorTimer: 0,
        intercomFired: false,
        loopCount: 0,
      };
    } else if (kind === 'mobile_payment_terminal') {
      const pCusts: SidewalkQueueCustomer[] = [];
      for (let q = 0; q < MOBILE_TERMINAL_NAMED_CUSTOMERS.length; q++) {
        const custSpec = MOBILE_TERMINAL_NAMED_CUSTOMERS[q];
        const payAppearance: CharacterBuildOptions = {
          kind: custSpec.appearance.kind as CharacterKind,
          seed: custSpec.appearance.seed,
          leftProp: (custSpec.appearance.leftProp ?? 'none') as HandPropKind,
          rightProp: (custSpec.appearance.rightProp ?? 'none') as HandPropKind,
          hasBackpack: custSpec.appearance.hasBackpack,
        };
        const payer = createDetailedCharacter(payAppearance);
        payer.group.visible = false;
        root.add(payer.group);
        figs.push(payer);
        pCusts.push({
          mode: 'absent',
          appearance: payAppearance,
          lx: 0,
          lz: 2.0,
          yaw: Math.PI,
          stride: q * 1.1,
          walkSpeed: custSpec.appearance.walkSpeedMps ?? (1.32 + (q % 3) * 0.1),
          serviceProgress: 0,
          targetSlotX: q % 2 === 0 ? -0.34 : 0.34,
          worldWaypoints: [],
          wpIdx: 0,
          originPorchKey: '',
          originDoorX: 0,
          originDoorZ: 0,
          originDoorTimer: 0,
          preferredOutcome: custSpec.primaryOutcome ?? MOBILE_TERMINAL_OUTCOME_CYCLE[q],
        });
      }
      paymentState = {
        init: false,
        serveTimer: 3.4 + (slotIdx % 4) * 1.0,
        spawnCooldown: 0.6 + (slotIdx % 3) * 0.7,
        wavePhaseOffset: (slotIdx * 2.11) % (Math.PI * 2),
        arrivalCursor: slotIdx % MOBILE_TERMINAL_NAMED_CUSTOMERS.length,
        serveCount: 0,
        custs: pCusts,
      };
    }
    let broomPivot: THREE.Group | null = null;
    const trimLeaves: THREE.Mesh[] = [];
    const trimLeafGeo = getOrBakeParts('trimmed_shrub_leaf_v1', () => [
      { geo: unitBox, hex: 0x22c55e, pos: [0, 0, 0], scale: [0.055, 0.018, 0.032] },
    ]);
    const detailedBroomGeo = getOrBakeParts('courtyard_detailed_broom_v2', () => [
      // Long ash-wood handle shaft (1.44m)
      { geo: unitCyl, hex: 0xa16207, pos: [0, -0.34, 0], scale: [0.019, 1.44, 0.019] },
      // Red/black rubber hanging grip cap at top of broomstick
      { geo: unitCyl, hex: 0xdc2626, pos: [0, 0.38, 0], scale: [0.025, 0.08, 0.025] },
      // Reinforced steel yoke bracket
      { geo: unitCyl, hex: 0x475569, pos: [0, -0.96, 0], scale: [0.028, 0.09, 0.028] },
      // Solid flared hardwood push-broom block shoulder (0.44m wide)
      { geo: unitBox, hex: 0x78350f, pos: [0, -1.03, 0], scale: [0.44, 0.065, 0.085] },
      // Multi-layered dense amber/straw bristles sweeping flush across pavement
      { geo: unitBox, hex: 0xd97706, pos: [0, -1.11, 0], scale: [0.45, 0.11, 0.078] },
      { geo: unitBox, hex: 0xf59e0b, pos: [-0.14, -1.13, 0.012], scale: [0.14, 0.09, 0.06] },
      { geo: unitBox, hex: 0xf59e0b, pos: [0, -1.13, -0.012], scale: [0.14, 0.09, 0.06] },
      { geo: unitBox, hex: 0xf59e0b, pos: [0.14, -1.13, 0.012], scale: [0.14, 0.09, 0.06] },
    ]);
    if (kind === 'gardener_flowerbed') {
      // Municipal Gardener (садовник) trimming shrubs & flowerbeds with articulated 3D garden shears!
      const gardener = createDetailedCharacter({
        kind: slotIdx % 3 === 0 ? 'female' : 'male',
        seed: baseSeed + 15,
        rightProp: 'garden_shears',
      });
      root.add(gardener.group);
      figs.push(gardener);
      for (let lc = 0; lc < 5; lc++) {
        const leaf = new THREE.Mesh(trimLeafGeo, humanVertexMat);
        leaf.visible = false;
        root.add(leaf);
        trimLeaves.push(leaf);
      }
    } else if (kind === 'courtyard_sweeper') {
      // Courtyard Sweeper (дворник) holding realistic long-handled two-handed wooden & bristle broom flush on ground!
      const sweeper = createDetailedCharacter({
        kind: slotIdx % 3 === 1 ? 'female' : 'male',
        seed: baseSeed + 31,
      });
      broomPivot = new THREE.Group();
      broomPivot.position.set(0.06, 1.07, 0.24);
      broomPivot.rotation.set(-0.36, 0, 0);
      broomPivot.add(new THREE.Mesh(detailedBroomGeo, humanVertexMat));
      sweeper.group.add(broomPivot);
      root.add(sweeper.group);
      figs.push(sweeper);
    } else if (kind === 'garbage_truck_scene') {
      // Stationary 3D Municipal Garbage Truck + flashing amber beacon + 2 Sanitation Workers with toggleable trash bags!
      const truckMesh = new THREE.Mesh(garbageTruckGeo, humanVertexMat);
      truckMesh.position.set(1.35, 0.01, 0.35);
      truckMesh.rotation.y = 0;
      beaconMesh = new THREE.Mesh(strobeLensGeo, amberBeaconOnMat);
      beaconMesh.position.set(1.35, 2.58, 3.15);
      root.add(truckMesh, beaconMesh);

      const workerBagGeo = getOrBakeParts('worker_trash_bag_v1', () => [
        { geo: softSphere, hex: 0x1e293b, pos: [0, -0.34, 0.08], scale: [0.16, 0.21, 0.16] },
        { geo: unitCone, hex: 0x334155, pos: [0, -0.16, 0.08], scale: [0.055, 0.09, 0.055] },
      ]);
      for (let w = 0; w < 2; w++) {
        const worker = createDetailedCharacter({
          kind: 'male',
          seed: baseSeed + 41 + w * 13,
          rightProp: 'none',
        });
        const bagMesh = new THREE.Mesh(workerBagGeo, humanVertexMat);
        bagMesh.visible = false;
        worker.rightForearm.add(bagMesh);
        workerTrashBags.push(bagMesh);
        root.add(worker.group);
        figs.push(worker);
      }
    } else if (kind === 'road_asphalt_works') {
      // 3 Road Construction Workers («дорожные строители в касках и светоотражающих жилетах»)
      // Worker 0: Screed operator / asphalt raker at rear of asphalt paver
      const wScreed = createDetailedCharacter({
        kind: 'builder',
        seed: baseSeed + 12,
        rightProp: 'lunch_sandwich',
      });
      wScreed.group.position.set(0.85, 0.02, -2.85);
      root.add(wScreed.group);
      figs.push(wScreed);

      // Worker 1: Asphalt roller operator / compaction inspector
      const wRoller = createDetailedCharacter({
        kind: 'builder',
        seed: baseSeed + 24,
      });
      wRoller.group.position.set(3.75, 0.02, 1.25);
      wRoller.group.rotation.y = -Math.PI / 2;
      root.add(wRoller.group);
      figs.push(wRoller);

      // Worker 2: Warning traffic flagger with baton / detour guide
      const wFlagger = createDetailedCharacter({
        kind: 'builder',
        seed: baseSeed + 36,
        rightProp: 'baton',
      });
      wFlagger.group.position.set(-3.15, 0.02, -4.65);
      wFlagger.group.rotation.y = Math.PI;
      root.add(wFlagger.group);
      figs.push(wFlagger);
    } else if (kind === 'courtyard_chalk_hopscotch') {
      // 1. Named Алиса hopping directly across the real chalk hopscotch grid at lx = 0!
      const hopSpec = NAMED_COURTYARD_AND_FAMILIES[0];
      const hopGirl = createDetailedCharacter({
        kind: hopSpec.appearance.kind as CharacterKind,
        seed: hopSpec.appearance.seed,
      });
      hopGirl.group.position.set(0, 0.02, -2.35);
      root.add(hopGirl.group);
      figs.push(hopGirl);

      // 2. Named Тёма squatting flush on asphalt drawing sun, grass & flowers with chalk beside chalk sun (2.4, 0.6)
      const boySpec = NAMED_COURTYARD_AND_FAMILIES[1];
      const chalkBoy = createDetailedCharacter({
        kind: boySpec.appearance.kind as CharacterKind,
        seed: boySpec.appearance.seed,
        rightProp: (boySpec.appearance.rightProp ?? 'chalk_piece') as HandPropKind,
      });
      chalkBoy.group.position.set(1.85, computeGroundSquatLocalY(0.02, chalkBoy.baseScale, -1.42, 1.48), -0.55);
      chalkBoy.group.rotation.y = 0.45;
      root.add(chalkBoy.group);
      figs.push(chalkBoy);

      // 3. Named Ольга seated flush on bench bn1 (2.4, -2.9) watching children play!
      const momSpec = NAMED_COURTYARD_AND_FAMILIES[2];
      const parentFig = createDetailedCharacter({
        kind: momSpec.appearance.kind as CharacterKind,
        seed: momSpec.appearance.seed,
        seated: true,
        leftProp: (momSpec.appearance.leftProp ?? 'handbag') as HandPropKind,
        rightProp: (momSpec.appearance.rightProp ?? 'coffee') as HandPropKind,
      });
      parentFig.group.position.set(2.4, computePreSeatedLocalY(0.5, parentFig.baseScale), -2.9);
      parentFig.group.rotation.y = 0;
      root.add(parentFig.group);
      figs.push(parentFig);
    } else if (kind === 'grand_fountain_ensemble') {
      // Bench 0 at r=9.55, 30° facing fountain inward: Mother & Daughter enjoying coffee & tossing seeds!
      const bAng0 = Math.PI / 6;
      const blx0 = Math.cos(bAng0) * 9.55;
      const blz0 = Math.sin(bAng0) * 9.55;
      const bRot0 = Math.atan2(-blx0, -blz0);

      const mother = createDetailedCharacter({
        kind: 'female',
        seed: baseSeed + 5,
        seated: true,
        rightProp: 'coffee',
      });
      mother.group.position.set(
        blx0 - 0.42 * Math.cos(bRot0),
        computePreSeatedLocalY(0.5, mother.baseScale),
        blz0 + 0.42 * Math.sin(bRot0)
      );
      mother.group.rotation.y = bRot0;

      const daughter = createDetailedCharacter({
        kind: 'female',
        seed: baseSeed + 9,
        seated: true,
        rightProp: 'ice_cream',
      });
      daughter.group.scale.setScalar(0.7);
      daughter.group.position.set(
        blx0 + 0.42 * Math.cos(bRot0),
        computePreSeatedLocalY(0.5, 0.7),
        blz0 - 0.42 * Math.sin(bRot0)
      );
      daughter.group.rotation.y = bRot0;

      // Bench 4 at r=9.55, 270° (0, -9.55) facing fountain (+Z)
      const otherChild = createDetailedCharacter({
        kind: 'male',
        seed: baseSeed + 22,
        seated: true,
      });
      otherChild.group.scale.setScalar(0.74);
      otherChild.group.position.set(0, computePreSeatedLocalY(0.5, 0.74), -9.55);
      otherChild.group.rotation.y = 0;

      // Bench 2 at r=9.55, 150° facing fountain inward
      const bAng2 = (2 / 6) * Math.PI * 2 + Math.PI / 6;
      const blx2 = Math.cos(bAng2) * 9.55;
      const blz2 = Math.sin(bAng2) * 9.55;
      const bRot2 = Math.atan2(-blx2, -blz2);
      const businessman = createDetailedCharacter({
        kind: 'male',
        seed: baseSeed + 37,
        seated: true,
        rightProp: 'phone',
      });
      businessman.group.position.set(blx2, computePreSeatedLocalY(0.5, businessman.baseScale), blz2);
      businessman.group.rotation.y = bRot2;

      root.add(mother.group, daughter.group, otherChild.group, businessman.group);
      figs.push(mother, daughter, otherChild, businessman);

      // 3. Standing citizen beside open seed patch (4.8, 1.8) sprinkling breadcrumbs
      const feeder = createDetailedCharacter({
        kind: 'female',
        seed: baseSeed + 51,
      });
      feeder.group.position.set(4.15, 0.02, 2.55);
      feeder.group.rotation.y = Math.atan2(4.8 - 4.15, 1.8 - 2.55);
      root.add(feeder.group);
      figs.push(feeder);

      // 4. Seed toss crumbs
      const seedDrop = new THREE.Mesh(soccerBallGeo, humanVertexMat);
      seedDrop.scale.setScalar(0.22);
      seedDrop.visible = false;
      root.add(seedDrop);
      balls.push(seedDrop);

      // 5. 8 3D pigeons: 2 perched directly on fountain coping rim drinking water, 6 on open seed patch (4.8, 1.8)!
      for (let p = 0; p < 8; p++) {
        const pActor = createPigeon3DActor((p * 37) % 100, 1.18);
        if (p < 2) {
          const rimAng = p === 0 ? 0.65 : 2.45;
          const rx = Math.cos(rimAng) * 3.65;
          const rz = Math.sin(rimAng) * 3.65;
          pActor.homeX = rx;
          pActor.homeZ = rz;
          pActor.root.position.set(rx, 0.68, rz);
          pActor.root.rotation.set(0, rimAng + Math.PI, 0);
        } else {
          const pAng = ((p - 2) / 6) * Math.PI * 2;
          const pRad = 0.45 + ((p - 2) % 3) * 0.28;
          const hx = 4.8 + Math.cos(pAng) * pRad;
          const hz = 1.8 + Math.sin(pAng) * pRad;
          pActor.homeX = hx;
          pActor.homeZ = hz;
          pActor.root.position.set(hx, 0.02, hz);
        }
        root.add(pActor.root);
        pigeons.push(pActor);
      }

      // 6. Flowing VIP Neon Fountain Water Plumes, Rippling Pools, Cascade Curtain & 64 Ballistic Droplets
      const waterPoolMat = createVipWaterPoolShaderMat();
      const waterStreamMat = createVipWaterStreamShaderMat();
      const neonRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xec4899,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const dropletMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.86,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );

      const mainPoolMesh = new THREE.Mesh(vipMainPoolGeo, waterPoolMat);
      mainPoolMesh.position.set(0, 0.645, 0);
      const upperPoolMesh = new THREE.Mesh(vipUpperPoolGeo, waterPoolMat);
      upperPoolMesh.position.set(0, 1.885, 0);

      const plumeOuterMesh = new THREE.Mesh(vipCentralPlumeOuterGeo, waterStreamMat);
      plumeOuterMesh.position.set(0, 3.98, 0);
      const plumeCoreMesh = new THREE.Mesh(vipCentralPlumeCoreGeo, waterStreamMat);
      plumeCoreMesh.position.set(0, 4.18, 0);
      const cascadeMesh = new THREE.Mesh(vipCascadeCurtainGeo, waterStreamMat);
      cascadeMesh.position.set(0, 1.26, 0);
      const nozzleArcsMesh = new THREE.Mesh(vipNozzleArcsGeo, waterStreamMat);

      const mainNeonRing = new THREE.Mesh(vipMainNeonRingGeo, neonRingMat);
      mainNeonRing.position.set(0, 0.615, 0);
      const upperNeonRing = new THREE.Mesh(vipUpperNeonRingGeo, neonRingMat);
      upperNeonRing.position.set(0, 1.86, 0);

      root.add(
        mainPoolMesh,
        upperPoolMesh,
        plumeOuterMesh,
        plumeCoreMesh,
        cascadeMesh,
        nozzleArcsMesh,
        mainNeonRing,
        upperNeonRing
      );

      const satCoords: Array<[number, number]> = [
        [-5.6, -5.6],
        [5.6, -5.6],
        [-5.6, 5.6],
        [5.6, 5.6],
      ];
      for (const [sx, sz] of satCoords) {
        const satPool = new THREE.Mesh(vipSatPoolGeo, waterPoolMat);
        satPool.position.set(sx, 0.515, sz);
        const satPlume = new THREE.Mesh(vipSatPlumeGeo, waterStreamMat);
        satPlume.position.set(sx, 1.74, sz);
        const satRing = new THREE.Mesh(vipSatNeonRingGeo, neonRingMat);
        satRing.position.set(sx, 0.49, sz);
        root.add(satPool, satPlume, satRing);
      }

      const dropletCount = 64;
      const droplets = new THREE.InstancedMesh(vipDropletGeo, dropletMat, dropletCount);
      droplets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      droplets.frustumCulled = false;
      const dropletSeeds: FountainDropletSeed[] = [];
      for (let d = 0; d < dropletCount; d++) {
        const kindD: FountainDropletSeed['kind'] = d < 24 ? 'main' : d < 48 ? 'rim' : 'sat';
        dropletSeeds.push({
          kind: kindD,
          phase: ((d * 0.61803398875 + slotIdx * 0.17) % 1),
          angle: ((d * 2.39996323) % (Math.PI * 2)),
          speedMul: kindD === 'main' ? 0.85 + (d % 5) * 0.1 : kindD === 'rim' ? 1.05 + (d % 4) * 0.12 : 0.95 + (d % 4) * 0.1,
          radiusScale: ((d * 7) % 11) / 10,
          satIdx: d % 4,
        });
      }
      root.add(droplets);

      fountainRig = {
        waterPoolMat,
        waterStreamMat,
        neonRingMat,
        dropletMat,
        droplets,
        dropletSeeds,
        curNeonColor: new THREE.Color(0xec4899),
        curAltColor: new THREE.Color(0x38bdf8),
      };
    } else if (kind === 'residential_garages') {
      // 1. Resident worker figure with bag (leaves entrance path, walks to garage, drives to work, returns)
      const resident = createDetailedCharacter({
        kind: 'male',
        seed: baseSeed + 67,
        leftProp: 'handbag',
      });
      resident.group.position.set(-8.5, 0.02, 7.8); // starts at building entrance porch
      root.add(resident.group);
      figs.push(resident);

      // 2. Resident Car centered cleanly inside Garage Bay #15 (x=-1.69, z=0.65) behind mechanized roll-up shutter
      const carInst = createCar3D('bmw_m3_cyber', '#1d4ed8', '#0f172a', false, undefined, false);
      carInst.group.position.set(-1.69, 0.01, 0.65);

      const turnSignalsGroup = new THREE.Group();
      turnSignalsGroup.name = 'turnSignals';
      const sigGeo = track(new THREE.BoxGeometry(0.08, 0.04, 0.06));
      const sigMat = track(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
      const fR = new THREE.Mesh(sigGeo, sigMat);
      fR.position.set(0.92, 0.65, 2.1);
      const rR = new THREE.Mesh(sigGeo, sigMat);
      rR.position.set(0.92, 0.72, -2.1);
      const fL = new THREE.Mesh(sigGeo, sigMat);
      fL.position.set(-0.92, 0.65, 2.1);
      const rL = new THREE.Mesh(sigGeo, sigMat);
      rL.position.set(-0.92, 0.72, -2.1);
      turnSignalsGroup.add(fR, rR, fL, rL);
      turnSignalsGroup.visible = false;
      carInst.group.add(turnSignalsGroup);

      // Low-beam additive headlight cones + ground projection pool (off by default when parked)
      const headlightsGrp = new THREE.Group();
      headlightsGrp.name = 'headlightBeams';
      const coneL = new THREE.Mesh(carHeadlightConeGeo, carHeadlightBeamMat);
      coneL.position.set(-0.72, 0.68, 2.16);
      const coneR = new THREE.Mesh(carHeadlightConeGeo, carHeadlightBeamMat);
      coneR.position.set(0.72, 0.68, 2.16);
      const lensL = new THREE.Mesh(carHeadlightLensGeo, carHeadlightLensMat);
      lensL.position.set(-0.72, 0.68, 2.14);
      const lensR = new THREE.Mesh(carHeadlightLensGeo, carHeadlightLensMat);
      lensR.position.set(0.72, 0.68, 2.14);
      const groundPool = new THREE.Mesh(carHeadlightPoolGeo, carHeadlightPoolMat);
      groundPool.position.set(0, 0.04, 4.75);
      headlightsGrp.add(coneL, coneR, lensL, lensR, groundPool);
      headlightsGrp.visible = false;
      carInst.group.add(headlightsGrp);

      // Mechanized Roll-Up Shutter Door mounted inside Garage Bay #15 opening (-1.69, 2.46, 2.42)
      const doorPiv = new THREE.Group();
      doorPiv.position.set(-1.69, 2.46, 2.42);
      const doorPanelMesh = new THREE.Mesh(courtyardGarageDoorGeo, humanVertexMat);
      doorPiv.add(doorPanelMesh);
      root.add(doorPiv);

      root.add(carInst.group);
      car3dInstance = carInst;
      carGroup = carInst.group;
      garageDoorPivot = doorPiv;
      carHeadlightsGroup = headlightsGrp;

      // 3. Children's Playground Swing with swinging child (left bay lx = 8.15)
      const swPiv = new THREE.Group();
      swPiv.position.set(8.15, 2.85, 1.4);
      const chainGeo = track(new THREE.BoxGeometry(0.02, 2.38, 0.02));
      const chainMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4 }));
      const chL = new THREE.Mesh(chainGeo, chainMat);
      chL.position.set(-0.24, -1.19, 0);
      const chR = new THREE.Mesh(chainGeo, chainMat);
      chR.position.set(0.24, -1.19, 0);
      swPiv.add(chL, chR);

      const seatMesh = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.55, 0.06, 0.28)),
        track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }))
      );
      seatMesh.position.set(0, -2.38, 0);
      swPiv.add(seatMesh);

      const swingChild = createDetailedCharacter({
        kind: 'child_boy',
        seed: baseSeed + 101,
        seated: true,
      });
      swingChild.group.position.set(0, computePreSeatedLocalY(-2.35, swingChild.baseScale), 0);
      swPiv.add(swingChild.group);
      root.add(swPiv);
      swingPivot = swPiv;
      figs.push(swingChild);

      // 4. Courtyard Domino & Chess Table elderly neighbors (-13.2, 4.8) seated flush on benches (seatTop = 0.50m)
      const elder1 = createDetailedCharacter({
        kind: 'elderly_man',
        seed: baseSeed + 202,
        seated: true,
      });
      elder1.group.position.set(-13.2, computePreSeatedLocalY(0.5, elder1.baseScale), 3.8);
      elder1.group.rotation.y = 0;
      root.add(elder1.group);
      figs.push(elder1);

      const elder2 = createDetailedCharacter({
        kind: slotIdx % 2 === 0 ? 'elderly_woman' : 'elderly_man',
        seed: baseSeed + 303,
        seated: true,
      });
      elder2.group.position.set(-13.2, computePreSeatedLocalY(0.5, elder2.baseScale), 5.8);
      elder2.group.rotation.y = Math.PI;
      root.add(elder2.group);
      figs.push(elder2);

      // 5. Delivery Courier with 3D Yellow-Green Thermal Backpack & smartphone near bicycle
      const courierRawSeed = baseSeed + 404;
      const courier = createDetailedCharacter({
        kind: 'male',
        seed: courierRawSeed % 3 === 0 ? courierRawSeed + 1 : courierRawSeed,
        rightProp: 'phone',
      });
      courier.group.add(new THREE.Mesh(courierThermalPackGeo, humanVertexMat));
      courier.group.position.set(-10.4, 0.02, 5.8);
      courier.group.rotation.y = -Math.PI * 0.35;
      root.add(courier.group);
      figs.push(courier);

      // 6. Resident walking dog around courtyard flowerbeds
      const dogWalker = createDetailedCharacter({
        kind: 'female',
        seed: baseSeed + 505,
      });
      dogWalker.group.position.set(2.0, 0.02, 2.5);
      root.add(dogWalker.group);
      figs.push(dogWalker);

      const dogInstance = createDog3D(0, baseSeed + 606); // Corgi / Husky
      dogInstance.root.position.set(2.0, 0.02, 1.7);
      root.add(dogInstance.root);
      dogRig = dogInstance;

      // 7. Standing elderly kibitzer with walking cane watching the chess/dominoes match! (figs[6])
      const elderKibitzer = createDetailedCharacter({
        kind: 'elderly_man',
        seed: baseSeed + 355,
        leftProp: 'walking_cane',
      });
      elderKibitzer.group.position.set(-12.22, 0.02, 4.82);
      elderKibitzer.group.rotation.y = -Math.PI / 2;
      root.add(elderKibitzer.group);
      figs.push(elderKibitzer);

      // Interactive Chess or Dominoes set on courtyard wooden table (-13.2, 0.802, 4.8)
      const isChessTable = slotIdx % 2 === 0;
      const tableRoot = new THREE.Group();
      tableRoot.position.set(-13.2, 0.802, 4.8);
      const boardMesh = new THREE.Mesh(
        isChessTable ? courtyardChessGeo : courtyardDominoGeo,
        humanVertexMat
      );
      tableRoot.add(boardMesh);

      const activePiece = new THREE.Mesh(
        isChessTable ? activeChessPieceGeo : activeDominoTileGeo,
        humanVertexMat
      );
      activePiece.position.set(0.04, isChessTable ? 0.029 : 0.018, 0.04);
      tableRoot.add(activePiece);

      const mugMesh = new THREE.Mesh(elderRedMugGeo, humanVertexMat);
      mugMesh.position.set(-0.46, 0.0, -0.26);
      tableRoot.add(mugMesh);

      root.add(tableRoot);
      dominoChessRig = {
        isChess: isChessTable,
        tableRoot,
        activePiece,
        mugMesh,
      };

      // 8. Spinning Courtyard Carousel with 2 Children (12.8, 0.02, -0.4)
      const carouselPivot = new THREE.Group();
      carouselPivot.position.set(12.8, 0.02, -0.4);
      const carouselDeckMesh = new THREE.Mesh(courtyardCarouselDeckGeo, humanVertexMat);
      carouselPivot.add(carouselDeckMesh);

      const carouselKid1 = createDetailedCharacter({
        kind: 'child_girl',
        seed: baseSeed + 711,
      });
      carouselKid1.group.position.set(0.94, 0.14, 0);
      carouselKid1.group.rotation.y = -Math.PI / 2;
      carouselPivot.add(carouselKid1.group);

      const carouselKid2 = createDetailedCharacter({
        kind: 'child_boy',
        seed: baseSeed + 719,
      });
      carouselKid2.group.position.set(-0.94, 0.14, 0);
      carouselKid2.group.rotation.y = Math.PI / 2;
      carouselPivot.add(carouselKid2.group);
      root.add(carouselPivot);

      // 9. Child climbing & sliding on Courtyard Slide (6.2, 2.2)
      const slideChild = createDetailedCharacter({
        kind: 'child_girl',
        seed: baseSeed + 733,
      });
      slideChild.group.position.set(6.2, 0.02, 0.88);
      root.add(slideChild.group);
      figs.push(slideChild);

      // 10. Two toddlers building sandcastles in Wooden Sandbox (8.8, 3.8) + Watching Parent on Bench (12.6, 3.6)
      const sandboxToysMesh = new THREE.Mesh(courtyardSandboxToysGeo, humanVertexMat);
      sandboxToysMesh.position.set(8.8, 0.305, 3.8);
      root.add(sandboxToysMesh);

      const sandKid1 = createDetailedCharacter({
        kind: 'child_boy',
        seed: baseSeed + 755,
        seated: true,
      });
      sandKid1.group.position.set(8.22, computePreSeatedLocalY(0.26, sandKid1.baseScale), 3.65);
      sandKid1.group.rotation.y = 1.25;

      const sandKid2 = createDetailedCharacter({
        kind: 'child_girl',
        seed: baseSeed + 777,
        seated: true,
      });
      sandKid2.group.position.set(9.35, computePreSeatedLocalY(0.26, sandKid2.baseScale), 3.92);
      sandKid2.group.rotation.y = -1.65;
      root.add(sandKid1.group, sandKid2.group);
      figs.push(sandKid1, sandKid2);

      const benchParent = createDetailedCharacter({
        kind: slotIdx % 2 === 0 ? 'female' : 'male',
        seed: baseSeed + 799,
        seated: true,
        leftProp: 'handbag',
        rightProp: 'coffee',
      });
      benchParent.group.position.set(12.6, computePreSeatedLocalY(0.5, benchParent.baseScale), 3.6);
      benchParent.group.rotation.y = -Math.PI / 2;
      root.add(benchParent.group);
      figs.push(benchParent);

      // 11. Two-Player Streetball at Brick Garage Wall Basketball Hoop (-3.38, 2.78, 3.00)
      const bballPlayer1 = createDetailedCharacter({
        kind: 'rapper',
        seed: baseSeed + 811,
      });
      bballPlayer1.group.position.set(-4.75, 0.02, 4.95);
      bballPlayer1.group.rotation.y = Math.atan2(1.37, -1.95);

      const bballPlayer2 = createDetailedCharacter({
        kind: 'male',
        seed: baseSeed + 833,
      });
      bballPlayer2.group.position.set(-2.15, 0.02, 5.25);
      bballPlayer2.group.rotation.y = Math.atan2(-1.23, -2.25);

      const basketballMesh = new THREE.Mesh(basketBallGeo, humanVertexMat);
      basketballMesh.position.set(-4.4, 0.45, 4.8);

      root.add(bballPlayer1.group, bballPlayer2.group, basketballMesh);
      figs.push(bballPlayer1, bballPlayer2);
      balls.push(basketballMesh);

      garagePlaygroundRig = {
        carouselPivot,
        carouselKids: [carouselKid1, carouselKid2],
        slideChild,
        sandKids: [sandKid1, sandKid2],
        benchParent,
        bballPlayers: [bballPlayer1, bballPlayer2],
        basketball: basketballMesh,
      };
    } else if (kind === 'street_musicians') {
      // 1. Named Street Musician strictly locked to acoustic_guitar (Вадим) on even slots or accordion (Аркадий) on odd slots
      const musSpec = NAMED_MUSICIANS_AND_FANS[slotIdx % 2];
      const instrKind: 'acoustic_guitar' | 'accordion' = slotIdx % 2 === 0 ? 'acoustic_guitar' : 'accordion';
      const musician = createDetailedCharacter({
        kind: musSpec.appearance.kind as CharacterKind,
        seed: musSpec.appearance.seed,
        seated: true,
        rightProp: instrKind,
      });
      musician.group.position.set(-0.95, computePreSeatedLocalY(0.44, musician.baseScale), 0.1);
      musician.group.rotation.y = Math.atan2(0.95, 1.05);
      root.add(musician.group);
      figs.push(musician);

      // 2. Seated listeners flush on park benches (-2.2, 1.6) rot +0.4 and (2.2, 1.6) rot -0.4 (seatTop = 0.50m)
      const fanSpec = NAMED_MUSICIANS_AND_FANS[3];
      const benchGuest1 = createDetailedCharacter({
        kind: slotIdx % 2 === 0 ? 'female' : (fanSpec.appearance.kind as CharacterKind),
        seed: fanSpec.appearance.seed,
        seated: true,
        rightProp: 'coffee',
      });
      benchGuest1.group.position.set(-2.2, computePreSeatedLocalY(0.5, benchGuest1.baseScale), 1.6);
      benchGuest1.group.rotation.y = 0.4;
      root.add(benchGuest1.group);
      figs.push(benchGuest1);

      const benchGuest2 = createDetailedCharacter({
        kind: slotIdx % 2 === 0 ? 'elderly_man' : 'female',
        seed: baseSeed + 29,
        seated: true,
      });
      benchGuest2.group.position.set(2.2, computePreSeatedLocalY(0.5, benchGuest2.baseScale), 1.6);
      benchGuest2.group.rotation.y = -0.4;
      root.add(benchGuest2.group);
      figs.push(benchGuest2);

      // 3. Standing listeners in a clear semicircle facing the musicians
      const standing1 = createDetailedCharacter({
        kind: 'student',
        seed: baseSeed + 43,
        leftProp: 'school_satchel',
      });
      standing1.group.position.set(-1.18, 0.02, 2.05);
      standing1.group.rotation.y = Math.atan2(-0.95 - -1.18, 0.1 - 2.05);
      root.add(standing1.group);
      figs.push(standing1);

      const standing2 = createDetailedCharacter({
        kind: 'female',
        seed: baseSeed + 57,
        leftProp: 'handbag',
      });
      standing2.group.position.set(0.15, 0.02, 2.38);
      standing2.group.rotation.y = Math.atan2(-0.95 - 0.15, 0.1 - 2.38);
      root.add(standing2.group);
      figs.push(standing2);

      const standing3 = createDetailedCharacter({
        kind: 'male',
        seed: baseSeed + 71,
        rightProp: 'phone',
      });
      standing3.group.position.set(1.25, 0.02, 1.98);
      standing3.group.rotation.y = Math.atan2(-0.95 - 1.25, 0.1 - 1.98);
      root.add(standing3.group);
      figs.push(standing3);

      // 4. Named Vocalist (Лера Соколова) standing behind boom microphone stand
      const vocSpec = NAMED_MUSICIANS_AND_FANS[2];
      const vocalist = createDetailedCharacter({
        kind: slotIdx % 2 === 0 ? (vocSpec.appearance.kind as CharacterKind) : 'musician',
        seed: vocSpec.appearance.seed,
      });
      vocalist.group.position.set(0.55, 0.02, -0.60);
      vocalist.group.rotation.y = 0;
      root.add(vocalist.group);
      figs.push(vocalist);

      blockActivitySlots.push({
        kind,
        root,
        assignedKey: '',
        figs,
        balls,
        swingPivot,
        bmxUnit,
        skaterUnit,
        pigeons,
        dockedScooters,
        activeScooterGroup,
        beaconMesh,
        car3dInstance,
        carGroup,
        garageDoorPivot,
        carHeadlightsGroup,
        phaseSeed: slotIdx * 2.17,
        dogRig: dogRig ?? null,
        doorCloserTriggered: false,
        fountainRig: fountainRig ?? null,
        dominoChessRig: dominoChessRig ?? null,
        garagePlaygroundRig: garagePlaygroundRig ?? null,
        broomPivot,
        trimLeaves,
        hotdogState,
        vendingState,
        paymentState,
        scooterState,
        drinkMeshes,
        workerTrashBags,
        musicianInstrKind: instrKind,
        lastBballBounceIdx: -1,
        lastBballRimEpoch: -1,
      });
      return;
    }

    blockActivitySlots.push({
      kind,
      root,
      assignedKey: '',
      figs,
      balls,
      swingPivot,
      bmxUnit,
      skaterUnit,
      pigeons,
      dockedScooters,
      activeScooterGroup,
      beaconMesh,
      car3dInstance,
      carGroup,
      garageDoorPivot,
      carHeadlightsGroup,
      phaseSeed: slotIdx * 2.17,
      dogRig: dogRig ?? null,
      doorCloserTriggered: false,
      fountainRig: fountainRig ?? null,
      dominoChessRig: dominoChessRig ?? null,
      garagePlaygroundRig: garagePlaygroundRig ?? null,
      broomPivot,
      trimLeaves,
      hotdogState,
      vendingState,
      paymentState,
      scooterState,
      drinkMeshes,
      workerTrashBags,
      lastBballBounceIdx: -1,
      lastBballRimEpoch: -1,
    });
  };

  /* Pool of persistent world-space served Buyers: benches, transit stops, or 6-mode personal transport home to подъезд! */
  type PersonalVehicleMode = 'car' | 'motorcycle' | 'bicycle' | 'scooter' | 'moped' | 'monowheel';
  const PERSONAL_VEHICLE_MODES: readonly PersonalVehicleMode[] = [
    'car',
    'motorcycle',
    'bicycle',
    'scooter',
    'moped',
    'monowheel',
  ];

  type HotdogDepPhase =
    | 'to_bench'
    | 'sitting_eating'
    | 'to_bus_stop'
    | 'waiting_bus'
    | 'boarding_bus'
    | 'to_vehicle'
    | 'mounting_vehicle'
    | 'riding_home'
    | 'dismounting_at_home'
    | 'to_porch';

  interface DepVehicleRig {
    mode: PersonalVehicleMode;
    root: THREE.Group;
    tiltGroup: THREE.Group;
    wheels: Array<{ pivot: THREE.Group; radius: number }>;
  }

  interface HotdogDepartureAgent {
    fig: ArticulatedHuman;
    defaultFig: ArticulatedHuman;
    figCache: Map<string, ArticulatedHuman>;
    propGroup: THREE.Group;
    matchedRightProp: HandPropKind;
    hotdogMesh: THREE.Mesh;
    burgerMesh: THREE.Mesh;
    phoneMesh: THREE.Mesh;
    drinkMesh: THREE.Mesh;
    carriedProp: 'hotdog' | 'burger' | 'phone' | 'drink' | 'none';
    assignedVehicle: PersonalVehicleMode;
    vehicleRig: DepVehicleRig;
    vehicleVisible: boolean;
    vehicleParkedTimer: number;
    vehicleX: number;
    vehicleZ: number;
    vehicleY: number;
    vehicleYaw: number;
    active: boolean;
    phase: HotdogDepPhase;
    destType: 'porch' | 'car';
    waypoints: Array<[number, number]>;
    roadWaypoints: Array<[number, number]>;
    roadWpIndex: number;
    wpIndex: number;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    walkSpeed: number;
    rideSpeed: number;
    stridePhase: number;
    hasElevatedStairs: boolean;
    sitTimer: number;
    sitFacingYaw: number;
    sitBenchKey: string;
    busStopTargetX: number;
    busStopTargetZ: number;
    busStopFacingYaw: number;
    busWaitTimer: number;
    mountTimer: number;
    intercomTimer: number;
    enteringDoor: boolean;
    doorEnterProgress: number;
    targetFacingYaw: number;
    carPauseTimer: number;
    doorClosedTriggered: boolean;
    targetPorchKey: string;
    targetEnt: ResidentialEntranceAnchor | null;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
    benchThenPorchOnly: boolean;
  }

  const depHotdogGeo = getOrBakeParts('dep_hotdog_prop_v1', () => [
    { geo: unitCapsule, hex: 0xd97706, pos: [0, -0.205, 0.065], rot: [0, 0, Math.PI / 2], scale: [0.095, 0.19, 0.085] },
    { geo: slimCapsule, hex: 0x9a3412, pos: [0, -0.192, 0.072], rot: [0, 0, Math.PI / 2], scale: [0.065, 0.22, 0.065] },
    { geo: slimCapsule, hex: 0xfacc15, pos: [0, -0.182, 0.076], rot: [0, 0, Math.PI / 2], scale: [0.028, 0.18, 0.028] },
  ]);
  const depBurgerGeo = getOrBakeParts('dep_burger_prop_v1', () => [
    // Bottom toasted bun
    { geo: unitCyl, hex: 0xd97706, pos: [0, -0.215, 0.068], rot: [0.18, 0, 0], scale: [0.072, 0.026, 0.072] },
    // Seared beef patty
    { geo: unitCyl, hex: 0x451a03, pos: [0, -0.195, 0.07], rot: [0.18, 0, 0], scale: [0.075, 0.024, 0.075] },
    // Melted cheddar + crisp lettuce
    { geo: unitBox, hex: 0xfacc15, pos: [0, -0.181, 0.072], rot: [0.18, 0.4, 0], scale: [0.118, 0.012, 0.118] },
    { geo: unitCyl, hex: 0x22c55e, pos: [0, -0.174, 0.072], rot: [0.18, 0, 0], scale: [0.078, 0.012, 0.078] },
    // Golden sesame top dome bun
    { geo: unitSphere, hex: 0xf59e0b, pos: [0, -0.162, 0.074], rot: [0.18, 0, 0], scale: [0.074, 0.04, 0.074] },
  ]);
  const depPhoneGeo = getOrBakeParts('dep_phone_prop_v1', () => [
    { geo: unitCapsule, hex: 0x7dd3fc, pos: [-0.035, -0.175, 0.072], rot: [0.82, 0, 0], scale: [0.075, 0.11, 0.025] },
  ]);
  const depDrinkGeo = getOrBakeParts('dep_drink_prop_v1', () => [
    { geo: taperCyl82, hex: 0xf8fafc, pos: [0, -0.19, 0.068], rot: [0.15, 0, 0], scale: [0.044, 0.13, 0.044] },
    { geo: unitCyl, hex: 0x1e293b, pos: [0, -0.122, 0.076], rot: [0.15, 0, 0], scale: [0.047, 0.02, 0.047] },
  ]);

  const depVehicleColors = [0x3b82f6, 0xef4444, 0x10b981, 0xeab308, 0xa855f7, 0xf97316, 0x06b6d4, 0x64748b];
  const createDepVehicleRig = (mode: PersonalVehicleMode, seed: number): DepVehicleRig => {
    if (mode === 'bicycle') {
      const m = createBicycleRig(seed % 2 === 0, seed);
      return { mode, root: m.root, tiltGroup: m.tiltGroup, wheels: m.wheels };
    }
    if (mode === 'scooter') {
      const m = createScooterRig(seed);
      return { mode, root: m.root, tiltGroup: m.tiltGroup, wheels: m.wheels };
    }
    if (mode === 'monowheel') {
      const m = createMonowheelRig(seed);
      return { mode, root: m.root, tiltGroup: m.tiltGroup, wheels: m.wheels };
    }

    const root = new THREE.Group();
    const tiltGroup = new THREE.Group();
    root.add(tiltGroup);
    const wheels: Array<{ pivot: THREE.Group; radius: number }> = [];
    const accentHex = depVehicleColors[seed % depVehicleColors.length];

    if (mode === 'car') {
      const bodyGeo = getOrBakeParts(`dep_veh_car_v1:${accentHex}`, () => [
        // Lower chassis body
        { geo: unitBox, hex: accentHex, pos: [0, 0.56, 0], scale: [1.66, 0.56, 3.65] },
        // Cabin & sloped roof + dark tinted windows
        { geo: unitBox, hex: accentHex, pos: [0, 1.06, -0.16], scale: [1.46, 0.46, 1.85] },
        { geo: unitBox, hex: 0x1e293b, pos: [0, 1.04, -0.16], scale: [1.48, 0.34, 1.66] },
        { geo: unitBox, hex: 0x1e293b, pos: [0, 1.04, -0.16], scale: [1.34, 0.34, 1.88] },
        // Front & rear bumpers + side mirrors
        { geo: unitBox, hex: 0x111827, pos: [0, 0.36, 1.84], scale: [1.68, 0.22, 0.14] },
        { geo: unitBox, hex: 0x111827, pos: [0, 0.36, -1.84], scale: [1.68, 0.22, 0.14] },
        { geo: unitBox, hex: accentHex, pos: [-0.88, 0.88, 0.52], scale: [0.14, 0.08, 0.12] },
        { geo: unitBox, hex: accentHex, pos: [0.88, 0.88, 0.52], scale: [0.14, 0.08, 0.12] },
      ]);
      const glowGeo = getOrBakeParts('dep_veh_car_glow_v1', () => [
        { geo: unitBox, hex: 0xfef08a, pos: [-0.58, 0.58, 1.84], scale: [0.3, 0.12, 0.04] },
        { geo: unitBox, hex: 0xfef08a, pos: [0.58, 0.58, 1.84], scale: [0.3, 0.12, 0.04] },
        { geo: unitBox, hex: 0xef4444, pos: [-0.58, 0.62, -1.84], scale: [0.32, 0.12, 0.04] },
        { geo: unitBox, hex: 0xef4444, pos: [0.58, 0.62, -1.84], scale: [0.32, 0.12, 0.04] },
      ]);
      const wheelGeo = getOrBakeParts('dep_veh_car_wheel_v1', () => [
        { geo: unitCyl, hex: 0x0f172a, rot: [0, 0, Math.PI / 2], scale: [0.29, 0.21, 0.29] },
        { geo: unitCyl, hex: 0xcbd5e1, rot: [0, 0, Math.PI / 2], scale: [0.17, 0.22, 0.17] },
      ]);
      tiltGroup.add(new THREE.Mesh(bodyGeo, humanVertexMat), new THREE.Mesh(glowGeo, microGlowMat));
      const wheelPositions: Array<[number, number, number]> = [
        [-0.78, 0.29, 1.16],
        [0.78, 0.29, 1.16],
        [-0.78, 0.29, -1.16],
        [0.78, 0.29, -1.16],
      ];
      for (const [wx, wy, wz] of wheelPositions) {
        const wp = new THREE.Group();
        wp.position.set(wx, wy, wz);
        wp.add(new THREE.Mesh(wheelGeo, humanVertexMat));
        tiltGroup.add(wp);
        wheels.push({ pivot: wp, radius: 0.29 });
      }
      return { mode, root, tiltGroup, wheels };
    }

    if (mode === 'motorcycle') {
      const frameGeo = getOrBakeParts(`dep_veh_moto_v1:${accentHex}`, () => [
        // Frame & engine block
        { geo: unitBox, hex: 0x1e293b, pos: [0, 0.44, 0], scale: [0.28, 0.34, 0.88] },
        // Fuel tank & sport fairing
        { geo: unitCapsule, hex: accentHex, pos: [0, 0.74, 0.18], rot: [Math.PI / 2 - 0.18, 0, 0], scale: [0.26, 0.48, 0.24] },
        // Contoured black saddle
        { geo: unitCapsule, hex: 0x0f172a, pos: [0, 0.68, -0.24], rot: [Math.PI / 2, 0, 0], scale: [0.22, 0.5, 0.14] },
        // Front forks & wide handlebars
        { geo: unitCyl, hex: 0x94a3b8, pos: [-0.09, 0.62, 0.48], rot: [-0.36, 0, 0], scale: [0.025, 0.64, 0.025] },
        { geo: unitCyl, hex: 0x94a3b8, pos: [0.09, 0.62, 0.48], rot: [-0.36, 0, 0], scale: [0.025, 0.64, 0.025] },
        { geo: unitCyl, hex: 0x111827, pos: [0, 0.96, 0.34], rot: [0, 0, Math.PI / 2], scale: [0.02, 0.62, 0.02] },
        // Chrome side exhaust
        { geo: unitCyl, hex: 0xcbd5e1, pos: [0.16, 0.34, -0.34], rot: [Math.PI / 2 - 0.12, 0, 0], scale: [0.036, 0.56, 0.036] },
      ]);
      const glowGeo = getOrBakeParts('dep_veh_moto_glow_v1', () => [
        { geo: softSphere, hex: 0xfef08a, pos: [0, 0.82, 0.56], scale: [0.08, 0.08, 0.05] },
        { geo: softSphere, hex: 0xef4444, pos: [0, 0.72, -0.78], scale: [0.05, 0.04, 0.04] },
      ]);
      const wheelGeo = getOrBakeParts('dep_veh_moto_wheel_v1', () => [
        { geo: waistTorus, hex: 0x0f172a, rot: [0, Math.PI / 2, 0], scale: [0.24, 0.24, 0.32] },
        { geo: unitCyl, hex: 0x94a3b8, rot: [0, 0, Math.PI / 2], scale: [0.16, 0.1, 0.16] },
      ]);
      tiltGroup.add(new THREE.Mesh(frameGeo, humanVertexMat), new THREE.Mesh(glowGeo, microGlowMat));
      for (const zPos of [0.66, -0.66]) {
        const wp = new THREE.Group();
        wp.position.set(0, 0.28, zPos);
        wp.add(new THREE.Mesh(wheelGeo, humanVertexMat));
        tiltGroup.add(wp);
        wheels.push({ pivot: wp, radius: 0.28 });
      }
      return { mode, root, tiltGroup, wheels };
    }

    // Moped step-through city scooter
    const mopedGeo = getOrBakeParts(`dep_veh_moped_v1:${accentHex}`, () => [
      // Low step-through floorboard
      { geo: unitBox, hex: 0x1e293b, pos: [0, 0.22, 0.06], scale: [0.34, 0.07, 0.68] },
      // Front leg shield apron
      { geo: unitBox, hex: accentHex, pos: [0, 0.56, 0.42], rot: [-0.22, 0, 0], scale: [0.36, 0.62, 0.12] },
      // Rear body cowling + cushion bench seat + delivery topbox
      { geo: unitBox, hex: accentHex, pos: [0, 0.44, -0.34], scale: [0.34, 0.32, 0.62] },
      { geo: unitCapsule, hex: 0x0f172a, pos: [0, 0.64, -0.26], rot: [Math.PI / 2, 0, 0], scale: [0.24, 0.56, 0.14] },
      { geo: unitBox, hex: 0x334155, pos: [0, 0.72, -0.62], scale: [0.28, 0.24, 0.26] },
      // Handlebars + mirrors
      { geo: unitCyl, hex: 0xcbd5e1, pos: [0, 0.94, 0.36], rot: [0, 0, Math.PI / 2], scale: [0.018, 0.54, 0.018] },
    ]);
    const glowGeo = getOrBakeParts('dep_veh_moped_glow_v1', () => [
      { geo: softSphere, hex: 0xffffff, pos: [0, 0.86, 0.48], scale: [0.065, 0.065, 0.04] },
      { geo: softSphere, hex: 0xef4444, pos: [0, 0.58, -0.68], scale: [0.05, 0.04, 0.03] },
    ]);
    const wheelGeo = getOrBakeParts('dep_veh_moped_wheel_v1', () => [
      { geo: waistTorus, hex: 0x0f172a, rot: [0, Math.PI / 2, 0], scale: [0.19, 0.19, 0.28] },
      { geo: unitCyl, hex: 0x94a3b8, rot: [0, 0, Math.PI / 2], scale: [0.12, 0.09, 0.12] },
    ]);
    tiltGroup.add(new THREE.Mesh(mopedGeo, humanVertexMat), new THREE.Mesh(glowGeo, microGlowMat));
    for (const zPos of [0.54, -0.54]) {
      const wp = new THREE.Group();
      wp.position.set(0, 0.22, zPos);
      wp.add(new THREE.Mesh(wheelGeo, humanVertexMat));
      tiltGroup.add(wp);
      wheels.push({ pivot: wp, radius: 0.22 });
    }
    return { mode, root, tiltGroup, wheels };
  };

  const MAX_HOTDOG_DEPARTURES = 40;
  let hotdogDepCursor = 0;
  const benchSeatOccupancy = new Map<string, string>();
  const hotdogDepartures: HotdogDepartureAgent[] = Array.from(
    { length: MAX_HOTDOG_DEPARTURES },
    (_, dIdx) => {
      const depKinds: Array<CharacterKind> = [
        'female',
        'male',
        'student',
        'rapper',
        'elderly_woman',
        'builder',
        'elderly_man',
        'female',
        'musician',
        'male',
        'student',
        'female',
      ];
      const assignedVehicle = PERSONAL_VEHICLE_MODES[dIdx % PERSONAL_VEHICLE_MODES.length];
      const useDressOk = assignedVehicle === 'car' || assignedVehicle === 'scooter';
      const charSeed = 9100 + dIdx * 37 + (useDressOk ? 0 : 3);
      const defaultOptions: CharacterBuildOptions = {
        kind: depKinds[dIdx % depKinds.length],
        seed: charSeed,
        rightProp: 'none',
        leftProp: dIdx % 4 === 0 ? 'handbag' : dIdx % 4 === 1 ? 'school_satchel' : 'none',
      };
      const fig = createDetailedCharacter(defaultOptions);
      const figCache = new Map<string, ArticulatedHuman>();
      figCache.set(getCharacterAppearanceKey(defaultOptions), fig);
      const propGroup = new THREE.Group();
      const hotdogMesh = new THREE.Mesh(depHotdogGeo, humanVertexMat);
      const burgerMesh = new THREE.Mesh(depBurgerGeo, humanVertexMat);
      const phoneMesh = new THREE.Mesh(depPhoneGeo, humanVertexMat);
      const drinkMesh = new THREE.Mesh(depDrinkGeo, humanVertexMat);
      burgerMesh.visible = false;
      phoneMesh.visible = false;
      drinkMesh.visible = false;
      propGroup.add(hotdogMesh, burgerMesh, phoneMesh, drinkMesh);
      fig.rightForearm.add(propGroup);
      fig.group.visible = false;
      highwayGroup.add(fig.group);

      const vehicleRig = createDepVehicleRig(assignedVehicle, 9200 + dIdx * 19);
      vehicleRig.root.visible = false;
      highwayGroup.add(vehicleRig.root);

      return {
        fig,
        defaultFig: fig,
        figCache,
        propGroup,
        matchedRightProp: 'none',
        hotdogMesh,
        burgerMesh,
        phoneMesh,
        drinkMesh,
        carriedProp: 'hotdog',
        assignedVehicle,
        vehicleRig,
        vehicleVisible: false,
        vehicleParkedTimer: 0,
        vehicleX: 0,
        vehicleZ: 0,
        vehicleY: SIDEWALK_ELEVATION,
        vehicleYaw: 0,
        active: false,
        phase: 'to_porch',
        destType: 'porch',
        waypoints: [],
        roadWaypoints: [],
        roadWpIndex: 0,
        wpIndex: 0,
        worldX: 0,
        worldZ: 0,
        worldY: SIDEWALK_ELEVATION + 0.02,
        headingYaw: 0,
        walkSpeed: 1.42 + (dIdx % 4) * 0.07,
        rideSpeed:
          assignedVehicle === 'car'
            ? 10.5
            : assignedVehicle === 'motorcycle'
              ? 11.2
              : assignedVehicle === 'moped'
                ? 8.4
                : assignedVehicle === 'bicycle'
                  ? 5.8
                  : assignedVehicle === 'monowheel'
                    ? 5.4
                    : 5.0,
        stridePhase: dIdx * 1.1,
        hasElevatedStairs: false,
        sitTimer: 0,
        sitFacingYaw: 0,
        sitBenchKey: '',
        busStopTargetX: 0,
        busStopTargetZ: 0,
        busStopFacingYaw: 0,
        busWaitTimer: 0,
        mountTimer: 0,
        intercomTimer: 0,
        enteringDoor: false,
        doorEnterProgress: 0,
        targetFacingYaw: 0,
        carPauseTimer: 0,
        doorClosedTriggered: false,
        targetPorchKey: '',
        targetEnt: null,
        avoidSide: 0,
        avoidTimer: 0,
        stuckTimer: 0,
        lastWpDist: 999,
        benchThenPorchOnly: false,
      };
    }
  );

  /* ==========================================================================
     5B. PERSISTENT HOMEBOUND BUYERS (GIRL WITH HOT-DOG & DRINK BUYERS):
         Never vanishes after a few steps — walks continuously 60m–220m+ along
         sidewalks & courtyards all the way home to a real 3D подъезд, pauses
         at the ДОМОФОН intercom, and steps inside the warm lit vestibule!
     ========================================================================== */
  interface HomeboundBuyerAgent {
    fig: ArticulatedHuman;
    companionFig?: ArticulatedHuman;
    isPair: boolean;
    isHotdogGirl: boolean;
    isExitingHome: boolean;
    hasElevatedStairs: boolean;
    active: boolean;
    respawnDelay: number;
    waypoints: Array<[number, number]>;
    wpIndex: number;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    walkSpeed: number;
    stridePhase: number;
    intercomTimer: number;
    enteringDoor: boolean;
    doorEnterProgress: number;
    targetFacingYaw: number;
    tripCounter: number;
    doorClosedTriggered: boolean;
  }

  const HOMEBOUND_BUYER_COUNT = 0;
  const homeboundBuyers: HomeboundBuyerAgent[] = [];

  /* ==========================================================================
     5B-2. PERSISTENT LIVING CITY CITIZENS (HOME -> SHOP/CAFE/PARK -> HOME)
           Every citizen spawns inside a real residential подъезд, opens the
           3D steel entrance door, walks/rides along sidewalks to a real shop,
           cafe, or park, spends time there, and returns strictly home through
           their own подъезд door — never popping from thin air or sinking!
     ========================================================================== */
  type LivingCitizenPhase =
    | 'resting_home'
    | 'exiting_door'
    | 'walking_to_dest'
    | 'to_kiosk'
    | 'buying_food'
    | 'at_dest'
    | 'returning_home'
    | 'dialing_intercom'
    | 'entering_door';

  interface LivingCitizenAgent {
    fig: ArticulatedHuman;
    groceryBagMesh: THREE.Mesh;
    hotdogMesh: THREE.Mesh;
    vehicleUnit: { group: THREE.Group; microMobility: MicroMobilityState | null } | null;
    unitKind: PedestrianUnitKind;
    home: ResidentialEntranceAnchor | null;
    dest: LivingNpcDestinationAnchor | null;
    phase: LivingCitizenPhase;
    resumePhase: 'walking_to_dest' | 'returning_home';
    buyingKioskKey: string;
    buyingKioskWorldX: number;
    buyingKioskWorldZ: number;
    buyingKioskYaw: number;
    boughtFood: boolean;
    phaseTimer: number;
    waypoints: Array<[number, number]>;
    wpIndex: number;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    walkSpeed: number;
    stridePhase: number;
    doorProgress: number;
    doorCloserFired: boolean;
    tripSeed: number;
    destOffsetX: number;
    destOffsetZ: number;
    waitOffsetLat: number;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
  }

  const LIVING_CITIZEN_COUNT = 8;
  const livingCitizens: LivingCitizenAgent[] = [];
  const livingBagGeo = track(new THREE.BoxGeometry(0.18, 0.24, 0.1));
  const livingBagMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.72, metalness: 0.05 })
  );
  const playerHomeInfo = getPlayerHomeAnchor();
  const porchOccupancy = new Map<string, string>();
  const porchCooldownUntil = new Map<string, number>();
  const porchWaitQueue = new Map<string, string[]>();
  const _porchWaitTmp: [number, number] = [0, 0];

  const enqueuePorchWait = (porchKey: string, ownerId: string): void => {
    if (!porchKey) return;
    let q = porchWaitQueue.get(porchKey);
    if (!q) {
      q = [ownerId];
      porchWaitQueue.set(porchKey, q);
      return;
    }
    if (!q.includes(ownerId)) q.push(ownerId);
  };

  const dequeuePorchWait = (porchKey: string, ownerId: string): void => {
    if (!porchKey) return;
    const q = porchWaitQueue.get(porchKey);
    if (!q) return;
    const idx = q.indexOf(ownerId);
    if (idx >= 0) q.splice(idx, 1);
    if (q.length === 0) porchWaitQueue.delete(porchKey);
  };

  const getPorchWaitRank = (porchKey: string, ownerId: string): number => {
    if (!porchKey) return 0;
    const q = porchWaitQueue.get(porchKey);
    if (!q) return 0;
    const idx = q.indexOf(ownerId);
    return idx >= 0 ? idx : 0;
  };

  const isPorchFreeFor = (porchKey: string, ownerId: string, nowSec: number): boolean => {
    const holder = porchOccupancy.get(porchKey);
    if (holder && holder !== ownerId) return false;
    if (!holder) {
      const cd = porchCooldownUntil.get(porchKey) ?? 0;
      if (nowSec < cd) return false;
      const q = porchWaitQueue.get(porchKey);
      if (q && q.length > 0 && q[0] !== ownerId) return false;
    }
    return true;
  };

  const claimPorch = (porchKey: string, ownerId: string, nowSec: number): boolean => {
    if (!porchKey) return true;
    if (!isPorchFreeFor(porchKey, ownerId, nowSec)) return false;
    dequeuePorchWait(porchKey, ownerId);
    porchOccupancy.set(porchKey, ownerId);
    return true;
  };

  const releasePorch = (porchKey: string, ownerId: string, nowSec: number): void => {
    if (!porchKey) return;
    dequeuePorchWait(porchKey, ownerId);
    if (porchOccupancy.get(porchKey) === ownerId) {
      porchOccupancy.delete(porchKey);
      porchCooldownUntil.set(porchKey, nowSec + 2.4);
    }
  };

  const dampAngle = (current: number, target: number, lambda: number, dt: number): number => {
    const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    return current + diff * (1 - Math.exp(-lambda * dt));
  };

  interface NpcCollisionHit {
    hit: boolean;
    resolvedX: number;
    resolvedZ: number;
    normalX: number;
    normalZ: number;
  }

  const _npcColOut: NpcCollisionHit = {
    hit: false,
    resolvedX: 0,
    resolvedZ: 0,
    normalX: 0,
    normalZ: 0,
  };
  const _npcColSecond: NpcCollisionHit = {
    hit: false,
    resolvedX: 0,
    resolvedZ: 0,
    normalX: 0,
    normalZ: 0,
  };
  const _npcColProbe: NpcCollisionHit = {
    hit: false,
    resolvedX: 0,
    resolvedZ: 0,
    normalX: 0,
    normalZ: 0,
  };

  const resolveAllStaticForNpc = (
    wx: number,
    wz: number,
    radius: number,
    out: NpcCollisionHit
  ): boolean => {
    let curX = wx;
    let curZ = wz;
    let anyHit = false;
    let lastNx = 0;
    let lastNz = 0;

    // 1. Buildings, terraces, stairs, billboards, and all landscape plaza colliders
    const vCol = resolveCityVenueCollisions(curX, curZ, radius);
    if (vCol.hit) {
      anyHit = true;
      curX = vCol.resolvedX;
      curZ = vCol.resolvedZ;
      lastNx = vCol.normalX;
      lastNz = vCol.normalZ;
    }

    // 2. Transit stops, terminals, checkpoints, barriers, metro pavilions
    const uCol = resolveUrbanStaticCollisions(curX, curZ, radius);
    if (uCol.hit) {
      anyHit = true;
      curX = uCol.resolvedX;
      curZ = uCol.resolvedZ;
      lastNx = uCol.normalX;
      lastNz = uCol.normalZ;
    }

    // 3. Road signal masts & streetlamp poles
    if (resolveRoadInfrastructureCollisions) {
      const rCol = resolveRoadInfrastructureCollisions(curX, curZ, radius);
      if (rCol.hit) {
        anyHit = true;
        curX = rCol.resolvedX;
        curZ = rCol.resolvedZ;
        lastNx = rCol.normalX;
        lastNz = rCol.normalZ;
      }
    }

    // 4. Parked curb vehicles (OBB check)
    for (let pvIdx = 0; pvIdx < parkedVehicles.length; pvIdx++) {
      const pv = parkedVehicles[pvIdx];
      if (!pv.active) continue;
      const pdx = curX - pv.worldX;
      const pdz = curZ - pv.worldZ;
      if (Math.abs(pdx) > 5.5 || Math.abs(pdz) > 5.5) continue;
      const cosV = Math.cos(pv.headingYaw);
      const sinV = Math.sin(pv.headingYaw);
      const lx = pdx * cosV - pdz * sinV;
      const lz = pdx * sinV + pdz * cosV;
      const ex = pv.halfWidth + radius;
      const ez = pv.halfLength + radius;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        const penX = ex - Math.abs(lx);
        const penZ = ez - Math.abs(lz);
        let newLx = lx;
        let newLz = lz;
        let nLx = 0;
        let nLz = 0;
        if (penX < penZ) {
          const sgn = lx >= 0 ? 1 : -1;
          newLx = sgn * ex;
          nLx = sgn;
        } else {
          const sgn = lz >= 0 ? 1 : -1;
          newLz = sgn * ez;
          nLz = sgn;
        }
        anyHit = true;
        curX = pv.worldX + newLx * cosV + newLz * sinV;
        curZ = pv.worldZ - newLx * sinV + newLz * cosV;
        lastNx = nLx * cosV + nLz * sinV;
        lastNz = -nLx * sinV + nLz * cosV;
      }
    }

    out.hit = anyHit;
    out.resolvedX = curX;
    out.resolvedZ = curZ;
    out.normalX = lastNx;
    out.normalZ = lastNz;
    return anyHit;
  };

  const ZEBRA_CORRIDOR_CENTER = 16.2;
  const ZEBRA_BAND_MIN = 15.1;
  const ZEBRA_BAND_MAX = 17.3;
  const PED_CURB_SAFE_OFFSET = 15.45;
  const PED_ASPHALT_EDGE = 15.25;
  const _pedSafeOut: [number, number] = [0, 0];
  let currentElapsedSec = 0;
  let currentTrafficObstacles: ReadonlyArray<{
    worldX: number;
    worldZ: number;
    halfWidth: number;
    halfLength: number;
    headingYaw?: number;
    speed: number;
    servicePhase?: string;
  }> | undefined = undefined;

  const isTrafficNearPoint = (wx: number, wz: number, padDist: number): boolean => {
    const obsList = currentTrafficObstacles;
    if (!obsList || obsList.length === 0) return false;
    for (let ti = 0; ti < obsList.length; ti++) {
      const obs = obsList[ti];
      if (Math.abs(obs.speed) < 0.8 && obs.servicePhase === 'docked') continue;
      const reach = Math.max(obs.halfWidth, obs.halfLength) + padDist;
      const dx = obs.worldX - wx;
      const dz = obs.worldZ - wz;
      if (dx * dx + dz * dz < reach * reach) {
        return true;
      }
    }
    return false;
  };

  const isPointOnAsphalt = (wx: number, wz: number): boolean => {
    const nearIx = Math.round(wx / CITY_BLOCK_PITCH);
    const nearIz = Math.round(wz / CITY_BLOCK_PITCH);
    const evNs = evalNsRoadAtZ(nearIx, wz);
    const evEw = evalEwRoadAtX(nearIz, wx);
    return (
      Math.abs(wx - evNs.centerX) < PED_ASPHALT_EDGE ||
      Math.abs(wz - evEw.centerZ) < PED_ASPHALT_EDGE
    );
  };

  const isPointOnSidewalkOrZebra = (wx: number, wz: number): boolean => {
    const nearIx = Math.round(wx / CITY_BLOCK_PITCH);
    const nearIz = Math.round(wz / CITY_BLOCK_PITCH);
    const evNs = evalNsRoadAtZ(nearIx, wz);
    const evEw = evalEwRoadAtX(nearIz, wx);
    const absDx = Math.abs(wx - evNs.centerX);
    const absDz = Math.abs(wz - evEw.centerZ);
    if (absDx >= PED_CURB_SAFE_OFFSET - 0.12 && absDz >= PED_CURB_SAFE_OFFSET - 0.12) {
      return true;
    }
    if (absDx < PED_CURB_SAFE_OFFSET - 0.12 && absDz >= ZEBRA_BAND_MIN && absDz <= ZEBRA_BAND_MAX) {
      return true;
    }
    if (absDz < PED_CURB_SAFE_OFFSET - 0.12 && absDx >= ZEBRA_BAND_MIN && absDx <= ZEBRA_BAND_MAX) {
      return true;
    }
    return false;
  };

  const isSegmentOnSidewalkOrZebra = (
    ax: number,
    az: number,
    bx: number,
    bz: number
  ): boolean => {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.min(20, Math.ceil(dist / 2.2)));
    for (let s = 1; s < steps; s++) {
      const u = s / steps;
      if (!isPointOnSidewalkOrZebra(ax + (bx - ax) * u, az + (bz - az) * u)) {
        return false;
      }
    }
    return isPointOnSidewalkOrZebra(bx, bz);
  };

  const PED_MIN_ENTER_RED_SEC = 7.2;
  const PED_CROSSWALK_SPEED_MPS = 3.85;

  const canEnterCrosswalkNow = (
    prevX: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    elapsedSec: number
  ): boolean => {
    const nearIx = Math.round(nextX / CITY_BLOCK_PITCH);
    const nearIz = Math.round(nextZ / CITY_BLOCK_PITCH);
    const evNs = evalNsRoadAtZ(nearIx, nextZ);
    const evEw = evalEwRoadAtX(nearIz, nextX);
    const prevNs = evalNsRoadAtZ(nearIx, prevZ);
    const prevEw = evalEwRoadAtX(nearIz, prevX);

    const prevAbsDx = Math.abs(prevX - prevNs.centerX);
    const prevAbsDz = Math.abs(prevZ - prevEw.centerZ);
    const nextAbsDx = Math.abs(nextX - evNs.centerX);
    const nextAbsDz = Math.abs(nextZ - evEw.centerZ);

    // Entering NS roadway from curb: must be strictly inside painted EW zebra band AND NS vehicle light MUST be red with enough time left
    if (prevAbsDx >= PED_ASPHALT_EDGE && nextAbsDx < PED_ASPHALT_EDGE) {
      if (nextAbsDz < ZEBRA_BAND_MIN || nextAbsDz > ZEBRA_BAND_MAX) {
        return false;
      }
      if (getIntersectionLightState(nearIx, nearIz, 'ns', elapsedSec) !== 'red') {
        return false;
      }
      if (getIntersectionRedTimeRemaining(nearIx, nearIz, 'ns', elapsedSec) < PED_MIN_ENTER_RED_SEC) {
        return false;
      }
      if (isTrafficNearPoint(nextX, nextZ, 7.2)) {
        return false;
      }
    }

    // Entering EW roadway from curb: must be strictly inside painted NS zebra band AND EW vehicle light MUST be red with enough time left
    if (prevAbsDz >= PED_ASPHALT_EDGE && nextAbsDz < PED_ASPHALT_EDGE) {
      if (nextAbsDx < ZEBRA_BAND_MIN || nextAbsDx > ZEBRA_BAND_MAX) {
        return false;
      }
      if (getIntersectionLightState(nearIx, nearIz, 'ew', elapsedSec) !== 'red') {
        return false;
      }
      if (getIntersectionRedTimeRemaining(nearIx, nearIz, 'ew', elapsedSec) < PED_MIN_ENTER_RED_SEC) {
        return false;
      }
      if (isTrafficNearPoint(nextX, nextZ, 7.2)) {
        return false;
      }
    }

    return true;
  };

  const clampPedestrianToSidewalkOrZebra = (
    wx: number,
    wz: number,
    out: [number, number],
    respectTrafficLight = true
  ): void => {
    const nearIx = Math.round(wx / CITY_BLOCK_PITCH);
    const nearIz = Math.round(wz / CITY_BLOCK_PITCH);
    const evNs = evalNsRoadAtZ(nearIx, wz);
    const evEw = evalEwRoadAtX(nearIz, wx);
    const dxNs = wx - evNs.centerX;
    const dzEw = wz - evEw.centerZ;
    const absDx = Math.abs(dxNs);
    const absDz = Math.abs(dzEw);

    if (absDx >= PED_CURB_SAFE_OFFSET && absDz >= PED_CURB_SAFE_OFFSET) {
      out[0] = wx;
      out[1] = wz;
      return;
    }

    // Inside painted zebra crossing corridor only AND strictly during vehicle RED light (pedestrian GREEN)!
    if (absDx < PED_CURB_SAFE_OFFSET && absDz >= ZEBRA_BAND_MIN && absDz <= ZEBRA_BAND_MAX) {
      const clampedZ =
        evEw.centerZ + (dzEw >= 0 ? 1 : -1) * THREE.MathUtils.clamp(absDz, ZEBRA_BAND_MIN, ZEBRA_BAND_MAX);
      if (
        !respectTrafficLight ||
        getIntersectionLightState(nearIx, nearIz, 'ns', currentElapsedSec) === 'red'
      ) {
        out[0] = wx;
        out[1] = clampedZ;
        return;
      }
      // Vehicle light is green/yellow — eject cleanly to nearest safe sidewalk curb!
      out[0] = evNs.centerX + (dxNs >= 0 ? 1 : -1) * (PED_CURB_SAFE_OFFSET + 0.35);
      out[1] = clampedZ;
      return;
    }
    if (absDz < PED_CURB_SAFE_OFFSET && absDx >= ZEBRA_BAND_MIN && absDx <= ZEBRA_BAND_MAX) {
      const clampedX =
        evNs.centerX + (dxNs >= 0 ? 1 : -1) * THREE.MathUtils.clamp(absDx, ZEBRA_BAND_MIN, ZEBRA_BAND_MAX);
      if (
        !respectTrafficLight ||
        getIntersectionLightState(nearIx, nearIz, 'ew', currentElapsedSec) === 'red'
      ) {
        out[0] = clampedX;
        out[1] = wz;
        return;
      }
      out[0] = clampedX;
      out[1] = evEw.centerZ + (dzEw >= 0 ? 1 : -1) * (PED_CURB_SAFE_OFFSET + 0.35);
      return;
    }

    // Never dump an out-of-bounds pedestrian into the intersection roadway — eject to nearest safe sidewalk corner!
    if (absDx < PED_CURB_SAFE_OFFSET && absDz < PED_CURB_SAFE_OFFSET) {
      out[0] = evNs.centerX + (dxNs >= 0 ? 1 : -1) * (PED_CURB_SAFE_OFFSET + 0.45);
      out[1] = evEw.centerZ + (dzEw >= 0 ? 1 : -1) * (PED_CURB_SAFE_OFFSET + 0.45);
      return;
    }

    out[0] =
      absDx < PED_CURB_SAFE_OFFSET
        ? evNs.centerX + (dxNs >= 0 ? 1 : -1) * (PED_CURB_SAFE_OFFSET + 0.2)
        : wx;
    out[1] =
      absDz < PED_CURB_SAFE_OFFSET
        ? evEw.centerZ + (dzEw >= 0 ? 1 : -1) * (PED_CURB_SAFE_OFFSET + 0.2)
        : wz;
  };

  interface NpcMoveState {
    worldX: number;
    worldZ: number;
    headingYaw: number;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
    detourX?: number;
    detourZ?: number;
    detourTimer?: number;
  }

  const stepNpcWithAvoidance = (
    st: NpcMoveState,
    tx: number,
    tz: number,
    speed: number,
    dt: number,
    radius: number,
    pushX: number,
    pushZ: number,
    checkCollisions: boolean,
    allowRoadwayForVehicle = false
  ): { advancedWp: boolean; movedDist: number; actualSpeed: number } => {
    const prevX = st.worldX;
    const prevZ = st.worldZ;

    st.avoidTimer = Math.max(0, st.avoidTimer - dt);
    if (st.avoidTimer <= 0) {
      st.avoidSide = 0;
    }

    // Active wall-clearance / turnaround detour overrides raw straight-line wall pushing
    let aimX = tx;
    let aimZ = tz;
    if (st.detourTimer && st.detourTimer > 0 && st.detourX !== undefined && st.detourZ !== undefined) {
      st.detourTimer = Math.max(0, st.detourTimer - dt);
      const dDetour = Math.hypot(st.detourX - prevX, st.detourZ - prevZ);
      if (dDetour < 0.72) {
        st.detourTimer = 0;
      } else {
        aimX = st.detourX;
        aimZ = st.detourZ;
      }
    }

    const dx = aimX - prevX;
    const dz = aimZ - prevZ;
    const distAim = Math.hypot(dx, dz) || 0.001;
    const dirX = dx / distAim;
    const dirZ = dz / distAim;

    let steerX = dirX;
    let steerZ = dirZ;
    let lastWallNx = -dirX;
    let lastWallNz = -dirZ;
    let wallSensed = false;

    if (checkCollisions) {
      const lookDist = Math.min(1.25, Math.max(0.55, distAim * 0.75));
      const lookX = prevX + dirX * lookDist;
      const lookZ = prevZ + dirZ * lookDist;
      if (resolveAllStaticForNpc(lookX, lookZ, radius + 0.04, _npcColProbe)) {
        wallSensed = true;
        const pnx = _npcColProbe.normalX;
        const pnz = _npcColProbe.normalZ;
        if (Math.hypot(pnx, pnz) > 0.2) {
          lastWallNx = pnx;
          lastWallNz = pnz;
        }
        const tangX = -lastWallNz;
        const tangZ = lastWallNx;
        if (st.avoidSide === 0 || st.avoidTimer <= 0) {
          // Test BOTH left (+1) and right (-1) tangent clearances at 0.95m and 1.75m
          let bestSide: -1 | 1 = tangX * dirX + tangZ * dirZ >= 0 ? 1 : -1;
          let bestScore = -1e9;
          for (const sgn of [-1, 1] as const) {
            const p1x = prevX + tangX * sgn * 0.95 + lastWallNx * 0.22;
            const p1z = prevZ + tangZ * sgn * 0.95 + lastWallNz * 0.22;
            const p2x = prevX + tangX * sgn * 1.75 + lastWallNx * 0.28;
            const p2z = prevZ + tangZ * sgn * 1.75 + lastWallNz * 0.28;
            const p1Clear =
              (allowRoadwayForVehicle || isPointOnSidewalkOrZebra(p1x, p1z)) &&
              !resolveAllStaticForNpc(p1x, p1z, radius, _npcColSecond);
            const p2Clear =
              (allowRoadwayForVehicle || isPointOnSidewalkOrZebra(p2x, p2z)) &&
              !resolveAllStaticForNpc(p2x, p2z, radius, _npcColSecond);
            const alignGoal = (tangX * sgn * (tx - prevX) + tangZ * sgn * (tz - prevZ)) / (Math.hypot(tx - prevX, tz - prevZ) || 1);
            const score = (p1Clear ? 4.0 : 0) + (p2Clear ? 3.5 : 0) + alignGoal * 2.0;
            if (score > bestScore) {
              bestScore = score;
              bestSide = sgn;
            }
          }
          st.avoidSide = bestSide;
          st.avoidTimer = 0.95;
        }
        const blendX = tangX * st.avoidSide * 0.88 + lastWallNx * 0.34;
        const blendZ = tangZ * st.avoidSide * 0.88 + lastWallNz * 0.34;
        const bLen = Math.hypot(blendX, blendZ) || 1;
        steerX = blendX / bLen;
        steerZ = blendZ / bLen;
      }
    }

    const alreadyOnAsphalt = !allowRoadwayForVehicle && isPointOnAsphalt(prevX, prevZ);
    const effectiveSpeed = alreadyOnAsphalt ? Math.max(speed, PED_CROSSWALK_SPEED_MPS) : speed;
    let stepX = prevX + steerX * effectiveSpeed * dt + pushX;
    let stepZ = prevZ + steerZ * effectiveSpeed * dt + pushZ;

    if (checkCollisions) {
      if (resolveAllStaticForNpc(stepX, stepZ, radius, _npcColOut)) {
        wallSensed = true;
        const nx = _npcColOut.normalX;
        const nz = _npcColOut.normalZ;
        if (Math.hypot(nx, nz) > 0.2) {
          lastWallNx = nx;
          lastWallNz = nz;
        }
        const resX = _npcColOut.resolvedX + nx * 0.08;
        const resZ = _npcColOut.resolvedZ + nz * 0.08;
        const vn = steerX * nx + steerZ * nz;
        if (vn < -0.04) {
          const tangX = -nz;
          const tangZ = nx;
          if (st.avoidSide === 0 || st.avoidTimer <= 0) {
            st.avoidSide = tangX * steerX + tangZ * steerZ >= 0 ? 1 : -1;
            st.avoidTimer = 0.95;
          }
          const slideDist = effectiveSpeed * dt * 0.92;
          const candX = resX + tangX * st.avoidSide * slideDist;
          const candZ = resZ + tangZ * st.avoidSide * slideDist;
          if (resolveAllStaticForNpc(candX, candZ, radius, _npcColSecond)) {
            stepX = _npcColSecond.resolvedX + _npcColSecond.normalX * 0.08;
            stepZ = _npcColSecond.resolvedZ + _npcColSecond.normalZ * 0.08;
          } else {
            stepX = candX;
            stepZ = candZ;
          }
        } else {
          stepX = resX;
          stepZ = resZ;
        }
      }
    }

    if (!allowRoadwayForVehicle) {
      clampPedestrianToSidewalkOrZebra(stepX, stepZ, _pedSafeOut);
      stepX = _pedSafeOut[0];
      stepZ = _pedSafeOut[1];

      // Strict traffic-light gate: NEVER step off the curb onto asphalt unless inside painted zebra & vehicle light is RED!
      if (!alreadyOnAsphalt && !canEnterCrosswalkNow(prevX, prevZ, stepX, stepZ, currentElapsedSec)) {
        st.headingYaw = dampAngle(st.headingYaw, Math.atan2(dirX, dirZ), 10.0, dt);
        return { advancedWp: false, movedDist: 0, actualSpeed: 0 };
      }
    }

    st.worldX = stepX;
    st.worldZ = stepZ;

    const moveX = stepX - prevX;
    const moveZ = stepZ - prevZ;
    const moveLen = Math.hypot(moveX, moveZ);
    const actualSpeed = dt > 1e-4 ? moveLen / dt : 0;
    const targetYaw =
      moveLen > 0.004 ? Math.atan2(moveX, moveZ) : Math.atan2(steerX, steerZ);
    st.headingYaw = dampAngle(st.headingYaw, targetYaw, 11.0, dt);

    const newDistWp = Math.hypot(tx - stepX, tz - stepZ);
    const activeDetour = st.detourTimer !== undefined && st.detourTimer > 0;
    if (!activeDetour && st.lastWpDist - newDistWp < 0.02 * speed * dt) {
      st.stuckTimer += dt;
    } else if (!activeDetour && newDistWp < st.lastWpDist - 0.04 * speed * dt) {
      st.stuckTimer = 0;
    }
    st.lastWpDist = newDistWp;

    // Corner / wide-wall recovery: smoothly turn away toward a clear escape point before ever forcing a waypoint skip
    if (checkCollisions && st.stuckTimer > 1.15 && !activeDetour) {
      const tangX = -lastWallNz;
      const tangZ = lastWallNx;
      const candidates: Array<[number, number]> = [
        [prevX + lastWallNx * 1.65 + tangX * 1.45, prevZ + lastWallNz * 1.65 + tangZ * 1.45],
        [prevX + lastWallNx * 1.65 - tangX * 1.45, prevZ + lastWallNz * 1.65 - tangZ * 1.45],
        [prevX + lastWallNx * 2.4, prevZ + lastWallNz * 2.4],
        [prevX - dirX * 2.1 + tangX * 0.9, prevZ - dirZ * 2.1 + tangZ * 0.9],
        [prevX - dirX * 2.1 - tangX * 0.9, prevZ - dirZ * 2.1 - tangZ * 0.9],
      ];
      clampPedestrianToSidewalkOrZebra(prevX + lastWallNx * 2.0, prevZ + lastWallNz * 2.0, _pedSafeOut);
      let pickedX = _pedSafeOut[0];
      let pickedZ = _pedSafeOut[1];
      for (let c = 0; c < candidates.length; c++) {
        const [cx, cz] = candidates[c];
        if (
          (allowRoadwayForVehicle || (isPointOnSidewalkOrZebra(cx, cz) && !isPointOnAsphalt(cx, cz))) &&
          !resolveAllStaticForNpc(cx, cz, radius + 0.08, _npcColProbe)
        ) {
          pickedX = cx;
          pickedZ = cz;
          break;
        }
      }
      st.detourX = pickedX;
      st.detourZ = pickedZ;
      st.detourTimer = 1.25;
      st.avoidSide = wallSensed ? ((st.avoidSide === -1 ? 1 : -1) as -1 | 1) : 0;
      st.avoidTimer = 0.85;
      st.stuckTimer = 0;
      return { advancedWp: false, movedDist: moveLen, actualSpeed };
    }

    if (st.stuckTimer > 2.6) {
      st.stuckTimer = 0;
      st.avoidTimer = 0;
      st.avoidSide = 0;
      st.detourTimer = 0;
      return { advancedWp: true, movedDist: moveLen, actualSpeed };
    }
    return { advancedWp: false, movedDist: moveLen, actualSpeed };
  };

  const clampWaypointClear = (wx: number, wz: number): [number, number] => {
    if (resolveAllStaticForNpc(wx, wz, 0.65, _npcColOut)) {
      return [_npcColOut.resolvedX + _npcColOut.normalX * 0.16, _npcColOut.resolvedZ + _npcColOut.normalZ * 0.16];
    }
    return [wx, wz];
  };

  const computePorchWaitPos = (
    ent: ResidentialEntranceAnchor,
    rank: number,
    out: [number, number]
  ): void => {
    const outX = -Math.sin(ent.facingYaw);
    const outZ = -Math.cos(ent.facingYaw);
    const wx = ent.approachWorldX + outX * (rank * 1.15);
    const wz = ent.approachWorldZ + outZ * (rank * 1.15);
    if (resolveAllStaticForNpc(wx, wz, 0.38, _npcColOut)) {
      out[0] = _npcColOut.resolvedX + _npcColOut.normalX * 0.06;
      out[1] = _npcColOut.resolvedZ + _npcColOut.normalZ * 0.06;
    } else {
      out[0] = wx;
      out[1] = wz;
    }
  };

  const HOPSCOTCH_Z_STEPS: readonly number[] = [
    -2.35, -1.45, -0.55, 0.38, 1.32, 2.25, 3.18, 3.82, 2.25, 1.32, 0.38, -0.55, -1.45,
  ];

  const releaseBenchSeat = (seatKey: string, ownerId: string) => {
    if (!seatKey) return;
    if (benchSeatOccupancy.get(seatKey) === ownerId) {
      benchSeatOccupancy.delete(seatKey);
    }
  };

  const resetDepartureLimbRest = (fig: ArticulatedHuman) => {
    fig.leftLeg.rotation.set(0, 0, 0);
    fig.rightLeg.rotation.set(0, 0, 0);
    fig.leftShin.rotation.set(0.03, 0, 0);
    fig.rightShin.rotation.set(0.03, 0, 0);
    fig.leftArm.rotation.set(fig.restLeftArmX, 0, fig.restLeftArmZ);
    fig.rightArm.rotation.set(fig.restRightArmX, 0, fig.restRightArmZ);
    fig.leftForearm.rotation.set(fig.restLeftForearmX, 0, 0);
    fig.rightForearm.rotation.set(fig.restRightForearmX, 0, 0);
    fig.headGroup.rotation.set(0, 0, 0);
    fig.group.rotation.set(0, 0, 0);
    fig.group.scale.setScalar(fig.baseScale);
  };

  const snapParkCoordToRoadCurb = (
    nearX: number,
    nearZ: number,
    latAbsRoad: number,
    slotShiftIdx: number
  ): { wx: number; wz: number; yaw: number; axis: 'ns' | 'ew'; lineIdx: number; sideSign: -1 | 1; along: number } => {
    const sw = getNearestSidewalkNode(nearX, nearZ);
    const keepClearCross = (coord: number): number => {
      const grid = Math.round(coord / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH;
      const dCross = coord - grid;
      if (Math.abs(dCross) < 30) {
        return grid + (dCross >= 0 ? 1 : -1) * (32 + (slotShiftIdx % 4) * 5.2);
      }
      return coord;
    };
    if (sw.axis === 'ns') {
      const wz = keepClearCross(nearZ + ((slotShiftIdx % 3) - 1) * 5.2);
      const ev = evalNsRoadAtZ(sw.lineIdx, wz);
      const wx = ev.centerX + sw.sideSign * latAbsRoad;
      const tDir = sw.sideSign > 0 ? -1 : 1;
      const tangentYaw = tDir > 0 ? Math.atan(ev.dxdz) : Math.PI + Math.atan(ev.dxdz);
      return { wx, wz, yaw: tangentYaw, axis: 'ns', lineIdx: sw.lineIdx, sideSign: sw.sideSign, along: wz };
    }
    const wx = keepClearCross(nearX + ((slotShiftIdx % 3) - 1) * 5.2);
    const ev = evalEwRoadAtX(sw.lineIdx, wx);
    const wz = ev.centerZ + sw.sideSign * latAbsRoad;
    const tDir = sw.sideSign > 0 ? 1 : -1;
    const tangentYaw =
      tDir > 0 ? Math.PI * 0.5 - Math.atan(ev.dzdx) : -Math.PI * 0.5 - Math.atan(ev.dzdx);
    return { wx, wz, yaw: tangentYaw, axis: 'ew', lineIdx: sw.lineIdx, sideSign: sw.sideSign, along: wx };
  };

  const buildVehicleRoadRoute = (
    startX: number,
    startZ: number,
    endX: number,
    endZ: number,
    latAbsRoad: number
  ): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    const sSw = getNearestSidewalkNode(startX, startZ);
    const eSw = getNearestSidewalkNode(endX, endZ);

    const pushSampledNs = (ix: number, sSign: number, z0: number, z1: number) => {
      const steps = Math.max(1, Math.min(5, Math.ceil(Math.abs(z1 - z0) / 36)));
      for (let i = 1; i <= steps; i++) {
        const z = THREE.MathUtils.lerp(z0, z1, i / steps);
        const x = evalNsRoadAtZ(ix, z).centerX + sSign * latAbsRoad;
        pts.push([x, z]);
      }
    };
    const pushSampledEw = (iz: number, sSign: number, x0: number, x1: number) => {
      const steps = Math.max(1, Math.min(5, Math.ceil(Math.abs(x1 - x0) / 36)));
      for (let i = 1; i <= steps; i++) {
        const x = THREE.MathUtils.lerp(x0, x1, i / steps);
        const z = evalEwRoadAtX(iz, x).centerZ + sSign * latAbsRoad;
        pts.push([x, z]);
      }
    };

    if (sSw.axis === eSw.axis && sSw.lineIdx === eSw.lineIdx && sSw.sideSign === eSw.sideSign) {
      if (sSw.axis === 'ns') pushSampledNs(sSw.lineIdx, sSw.sideSign, startZ, endZ);
      else pushSampledEw(sSw.lineIdx, sSw.sideSign, startX, endX);
    } else if (sSw.axis !== eSw.axis) {
      const nsNode = sSw.axis === 'ns' ? sSw : eSw;
      const ewNode = sSw.axis === 'ew' ? sSw : eSw;
      const cornerZ = evalEwRoadAtX(ewNode.lineIdx, nsNode.lineIdx * CITY_BLOCK_PITCH).centerZ + ewNode.sideSign * latAbsRoad;
      const cornerX = evalNsRoadAtZ(nsNode.lineIdx, cornerZ).centerX + nsNode.sideSign * latAbsRoad;
      if (sSw.axis === 'ns') {
        pushSampledNs(sSw.lineIdx, sSw.sideSign, startZ, cornerZ);
        pushSampledEw(eSw.lineIdx, eSw.sideSign, cornerX, endX);
      } else {
        pushSampledEw(sSw.lineIdx, sSw.sideSign, startX, cornerX);
        pushSampledNs(eSw.lineIdx, eSw.sideSign, cornerZ, endZ);
      }
    } else {
      const crossGrid = Math.round(((sSw.axis === 'ns' ? startZ + endZ : startX + endX) * 0.5) / CITY_BLOCK_PITCH);
      if (sSw.axis === 'ns') {
        const cZ = evalEwRoadAtX(crossGrid, startX).centerZ + 11.4;
        const cX1 = evalNsRoadAtZ(sSw.lineIdx, cZ).centerX + sSw.sideSign * latAbsRoad;
        const cX2 = evalNsRoadAtZ(eSw.lineIdx, cZ).centerX + eSw.sideSign * latAbsRoad;
        pushSampledNs(sSw.lineIdx, sSw.sideSign, startZ, cZ);
        pushSampledEw(crossGrid, 1, cX1, cX2);
        pushSampledNs(eSw.lineIdx, eSw.sideSign, cZ, endZ);
      } else {
        const cX = evalNsRoadAtZ(crossGrid, startZ).centerX + 11.4;
        const cZ1 = evalEwRoadAtX(sSw.lineIdx, cX).centerZ + sSw.sideSign * latAbsRoad;
        const cZ2 = evalEwRoadAtX(eSw.lineIdx, cX).centerZ + eSw.sideSign * latAbsRoad;
        pushSampledEw(sSw.lineIdx, sSw.sideSign, startX, cX);
        pushSampledNs(crossGrid, 1, cZ1, cZ2);
        pushSampledEw(eSw.lineIdx, eSw.sideSign, cX, endX);
      }
    }
    if (pts.length === 0 || Math.hypot(pts[pts.length - 1][0] - endX, pts[pts.length - 1][1] - endZ) > 0.5) {
      pts.push([endX, endZ]);
    }
    return pts;
  };

  const assignDepartureToPorch = (dep: HotdogDepartureAgent, fromX: number, fromZ: number): boolean => {
    const ent = dep.targetEnt;
    if (!ent) return false;
    dep.phase = 'to_porch';
    dep.destType = 'porch';
    dep.targetPorchKey = ent.key;
    dep.hasElevatedStairs = ent.hasElevatedStairs;
    dep.waypoints = [
      ...buildCitizenSidewalkRoute(fromX, fromZ, ent.approachWorldX, ent.approachWorldZ),
      [ent.porchWorldX, ent.porchWorldZ],
      [ent.doorWorldX, ent.doorWorldZ],
    ];
    dep.targetFacingYaw = ent.facingYaw;
    dep.wpIndex = 0;
    dep.intercomTimer = 0;
    dep.enteringDoor = false;
    dep.doorEnterProgress = 0;
    dep.doorClosedTriggered = false;
    dep.stuckTimer = 0;
    dep.lastWpDist = 999;
    return true;
  };

  const assignDepartureToBusStop = (dep: HotdogDepartureAgent, fromX: number, fromZ: number, idxSalt: number): boolean => {
    let bestStop: BusStopZoneInfo | null = null;
    let bestDist = 215;
    const scanZones = (list: BusStopZoneInfo[]) => {
      for (let i = 0; i < list.length; i++) {
        const z = list[i];
        if (!z.active) continue;
        const d = Math.hypot(z.worldX - fromX, z.worldZ - fromZ);
        if (d < bestDist) {
          bestDist = d;
          bestStop = z;
        }
      }
    };
    scanZones(busStopZones);
    scanZones(marshrutkaStopZones);
    if (!bestStop) return false;

    const st: BusStopZoneInfo = bestStop;
    const waitOffsetAlong = -st.travelSign * (2.6 + (idxSalt % 3) * 0.95);
    let waitX = st.worldX;
    let waitZ = st.worldZ;
    let waitFaceYaw = 0;
    if (st.axis === 'ns') {
      const ev = evalNsRoadAtZ(st.gridLine, st.worldZ + waitOffsetAlong);
      const sideSign = st.travelSign < 0 ? 1 : -1;
      waitX = ev.centerX + sideSign * 16.0;
      waitZ = st.worldZ + waitOffsetAlong;
      waitFaceYaw = sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    } else {
      const ev = evalEwRoadAtX(st.gridLine, st.worldX + waitOffsetAlong);
      const sideSign = st.travelSign > 0 ? 1 : -1;
      waitX = st.worldX + waitOffsetAlong;
      waitZ = ev.centerZ + sideSign * 16.0;
      waitFaceYaw = sideSign > 0 ? Math.PI : 0;
    }
    const clearPt = clampWaypointClear(waitX, waitZ);
    dep.phase = 'to_bus_stop';
    dep.destType = 'car';
    dep.busStopTargetX = clearPt[0];
    dep.busStopTargetZ = clearPt[1];
    dep.busStopFacingYaw = waitFaceYaw;
    dep.busWaitTimer = 0;
    dep.waypoints = buildCitizenSidewalkRoute(fromX, fromZ, clearPt[0], clearPt[1]);
    dep.wpIndex = 0;
    dep.stuckTimer = 0;
    dep.lastWpDist = 999;
    return true;
  };

  const assignDepartureToVehicle = (dep: HotdogDepartureAgent, fromX: number, fromZ: number, idxSalt: number): boolean => {
    if (!dep.targetEnt) return false;
    const isRoadVeh =
      dep.assignedVehicle === 'car' ||
      dep.assignedVehicle === 'motorcycle' ||
      dep.assignedVehicle === 'moped';
    const latAbsRoad = isRoadVeh ? 12.6 : 16.2;
    const startCurb = snapParkCoordToRoadCurb(fromX, fromZ, latAbsRoad, idxSalt);
    const homeCurb = snapParkCoordToRoadCurb(
      dep.targetEnt.approachWorldX,
      dep.targetEnt.approachWorldZ,
      latAbsRoad,
      idxSalt + 2
    );
    const startSideX =
      startCurb.axis === 'ns'
        ? evalNsRoadAtZ(startCurb.lineIdx, startCurb.wz).centerX + startCurb.sideSign * 15.7
        : startCurb.wx;
    const startSideZ =
      startCurb.axis === 'ew'
        ? evalEwRoadAtX(startCurb.lineIdx, startCurb.wx).centerZ + startCurb.sideSign * 15.7
        : startCurb.wz;
    const mountRaw = clampWaypointClear(startSideX, startSideZ);
    clampPedestrianToSidewalkOrZebra(mountRaw[0], mountRaw[1], _pedSafeOut);
    const mountPt: [number, number] = [_pedSafeOut[0], _pedSafeOut[1]];

    dep.vehicleX = startCurb.wx;
    dep.vehicleZ = startCurb.wz;
    dep.vehicleY = queryCitySurface(startCurb.wx, startCurb.wz, startCurb.yaw).groundY;
    dep.vehicleYaw = startCurb.yaw;
    dep.vehicleVisible = true;
    dep.vehicleParkedTimer = 0;

    dep.roadWaypoints = buildVehicleRoadRoute(startCurb.wx, startCurb.wz, homeCurb.wx, homeCurb.wz, latAbsRoad);
    dep.roadWpIndex = 0;

    dep.phase = 'to_vehicle';
    dep.destType = 'porch';
    dep.waypoints = buildCitizenSidewalkRoute(fromX, fromZ, mountPt[0], mountPt[1]);
    dep.wpIndex = 0;
    dep.mountTimer = 0;
    dep.stuckTimer = 0;
    dep.lastWpDist = 999;
    return true;
  };

  const attachDepartureAppearance = (
    dep: HotdogDepartureAgent,
    appearance?: CharacterBuildOptions
  ) => {
    dep.fig.group.visible = false;
    let nextFig = dep.defaultFig;
    let nextRightProp: HandPropKind = 'none';
    if (appearance) {
      const normalizedSpec: CharacterBuildOptions = {
        ...appearance,
        seated: false,
        rightProp: appearance.rightProp ?? 'none',
        leftProp: appearance.leftProp ?? 'none',
      };
      nextRightProp = normalizedSpec.rightProp ?? 'none';
      const key = getCharacterAppearanceKey(normalizedSpec);
      let cached = dep.figCache.get(key);
      if (!cached) {
        cached = createDetailedCharacter(normalizedSpec);
        cached.group.visible = false;
        highwayGroup.add(cached.group);
        dep.figCache.set(key, cached);
      }
      nextFig = cached;
    }
    dep.fig = nextFig;
    dep.matchedRightProp = nextRightProp;
    nextFig.rightForearm.add(dep.propGroup);
  };

  const dispatchServedBuyer = (
    startWx: number,
    startWz: number,
    epochIdx: number,
    rightProp: 'hotdog' | 'burger' | 'phone' | 'drink' | 'none' = 'hotdog',
    sourceAnc?: BlockActivityAnchor,
    appearance?: CharacterBuildOptions,
    preferredOutcome?: CitizenDepartureOutcome
  ): boolean => {
    for (let dOff = 0; dOff < hotdogDepartures.length; dOff++) {
      const dIdx = (hotdogDepCursor + dOff) % hotdogDepartures.length;
      const dep = hotdogDepartures[dIdx];
      if (dep.active) continue;

      const porches = getNearbyResidentialEntrances(startWx, startWz, 280);
      if (porches.length === 0) return false;
      const nonPlayerPorches = porches.filter((p) => p.key !== playerHomeInfo.key);
      const pool = nonPlayerPorches.length > 0 ? nonPlayerPorches : porches;
      const untargeted = pool.filter(
        (p) => !hotdogDepartures.some((other) => other.active && other.targetPorchKey === p.key)
      );
      const finalPool = untargeted.length > 0 ? untargeted : pool;
      const ent = finalPool[(epochIdx + dIdx) % finalPool.length];

      attachDepartureAppearance(dep, appearance);
      dep.targetEnt = ent;
      dep.targetPorchKey = ent.key;
      dep.hasElevatedStairs = ent.hasElevatedStairs;
      dep.targetFacingYaw = ent.facingYaw;
      dep.carriedProp = rightProp;
      dep.hotdogMesh.visible = rightProp === 'hotdog';
      dep.burgerMesh.visible = rightProp === 'burger';
      dep.phoneMesh.visible = rightProp === 'phone' && dep.matchedRightProp !== 'phone';
      dep.drinkMesh.visible = rightProp === 'drink';
      dep.worldX = startWx;
      dep.worldZ = startWz;
      dep.worldY =
        queryResidentialPorchElevation(startWx, startWz) ??
        queryCitySurface(startWx, startWz, 0).groundY + 0.008;
      dep.sitBenchKey = '';
      dep.sitTimer = 0;
      dep.vehicleVisible = false;
      dep.vehicleParkedTimer = 0;
      dep.intercomTimer = 0;
      dep.enteringDoor = false;
      dep.doorEnterProgress = 0;
      dep.carPauseTimer = 0;
      dep.doorClosedTriggered = false;
      dep.avoidSide = 0;
      dep.avoidTimer = 0;
      dep.stuckTimer = 0;
      dep.lastWpDist = 999;
      dep.benchThenPorchOnly = preferredOutcome === 'bench';
      resetDepartureLimbRest(dep.fig);

      // Strict, non-vanishing buyer routes:
      // - Mobile terminal customers follow the deterministic 3/3/3/1 split (3 vehicle, 3 bench->home, 3 porch, 1 bus_stop)
      //   with a rare ~14% alternate realistic branch on later service epochs.
      // - Food & drink buyers: optional bench eat -> straight to nearby residential house (pod'ezd).
      const depOwnerId = `dep_${dIdx}`;
      const isFoodBuyer = rightProp === 'hotdog' || rightProp === 'burger' || rightProp === 'drink';
      let assigned = false;

      if (preferredOutcome) {
        let effectiveOutcome: CitizenDepartureOutcome = preferredOutcome;
        // ~14% realistic rare alternate scenario on later loops
        if (epochIdx >= 10 && (epochIdx + dIdx) % 7 === 0) {
          effectiveOutcome =
            preferredOutcome === 'vehicle'
              ? 'bench'
              : preferredOutcome === 'bench'
                ? 'porch'
                : preferredOutcome === 'porch'
                  ? 'bench'
                  : 'porch';
        }

        if (effectiveOutcome === 'bench' && sourceAnc) {
          const seats: ActivityBenchSeat[] = getActivityAdjacentBenchSeats(sourceAnc);
          for (let s = 0; s < seats.length; s++) {
            const cand = seats[(s + epochIdx + dIdx) % seats.length];
            if (!benchSeatOccupancy.has(cand.seatKey)) {
              benchSeatOccupancy.set(cand.seatKey, depOwnerId);
              dep.phase = 'to_bench';
              dep.destType = 'porch';
              dep.sitBenchKey = cand.seatKey;
              dep.sitFacingYaw = cand.facingYaw;
              dep.sitTimer = 8.5 + ((epochIdx + dIdx) % 5) * 1.1;
              dep.waypoints = [[cand.worldX, cand.worldZ]];
              dep.wpIndex = 0;
              assigned = true;
              break;
            }
          }
        } else if (effectiveOutcome === 'vehicle') {
          assigned = assignDepartureToVehicle(dep, startWx, startWz, epochIdx + dIdx);
        } else if (effectiveOutcome === 'bus_stop') {
          assigned = assignDepartureToBusStop(dep, startWx, startWz, epochIdx + dIdx);
        }
      } else {
        const outcomeRoll = (epochIdx + dIdx) % 3;
        if (outcomeRoll === 0 && sourceAnc) {
          const seats: ActivityBenchSeat[] = getActivityAdjacentBenchSeats(sourceAnc);
          for (let s = 0; s < seats.length; s++) {
            const cand = seats[(s + epochIdx + dIdx) % seats.length];
            if (!benchSeatOccupancy.has(cand.seatKey)) {
              benchSeatOccupancy.set(cand.seatKey, depOwnerId);
              dep.phase = 'to_bench';
              dep.destType = 'porch';
              dep.sitBenchKey = cand.seatKey;
              dep.sitFacingYaw = cand.facingYaw;
              dep.sitTimer = 8.5 + ((epochIdx + dIdx) % 5) * 1.1;
              dep.waypoints = [[cand.worldX, cand.worldZ]];
              dep.wpIndex = 0;
              assigned = true;
              break;
            }
          }
        }

        if (!assigned && !isFoodBuyer && outcomeRoll === 1) {
          assigned = assignDepartureToVehicle(dep, startWx, startWz, epochIdx + dIdx);
        }
      }

      if (!assigned) {
        assignDepartureToPorch(dep, startWx, startWz);
      }

      dep.active = true;
      hotdogDepCursor = (dIdx + 1) % hotdogDepartures.length;
      return true;
    }
    return false;
  };

  const worldToAnchorLocal = (
    wx: number,
    wz: number,
    anc: { worldX: number; worldZ: number; cosR: number; sinR: number }
  ): [number, number] => {
    const dx = wx - anc.worldX;
    const dz = wz - anc.worldZ;
    return [dx * anc.cosR - dz * anc.sinR, dx * anc.sinR + dz * anc.cosR];
  };

  const pickHiddenQueueOrigin = (
    anc: { worldX: number; worldZ: number; cosR: number; sinR: number },
    approachLocalX: number,
    approachLocalZ: number,
    salt: number,
    ownerId: string,
    nowSec: number
  ): {
    startLx: number;
    startLz: number;
    worldWaypoints: Array<[number, number]>;
    originPorchKey: string;
    originDoorX: number;
    originDoorZ: number;
    originDoorTimer: number;
  } => {
    const approachWx = anc.worldX + approachLocalX * anc.cosR + approachLocalZ * anc.sinR;
    const approachWz = anc.worldZ - approachLocalX * anc.sinR + approachLocalZ * anc.cosR;

    const porches = getNearbyResidentialEntrances(anc.worldX, anc.worldZ, 135).filter(
      (p) =>
        p.key !== playerHomeInfo.key &&
        Math.hypot(p.doorWorldX - anc.worldX, p.doorWorldZ - anc.worldZ) >= 24 &&
        isPorchFreeFor(p.key, ownerId, nowSec)
    );
    if (porches.length > 0) {
      const ent = porches[Math.abs(salt) % porches.length];
      if (claimPorch(ent.key, ownerId, nowSec)) {
        const [startLx, startLz] = worldToAnchorLocal(ent.doorWorldX, ent.doorWorldZ, anc);
        const route = buildCitizenSidewalkRoute(ent.approachWorldX, ent.approachWorldZ, approachWx, approachWz);
        return {
          startLx,
          startLz,
          worldWaypoints: [[ent.porchWorldX, ent.porchWorldZ], [ent.approachWorldX, ent.approachWorldZ], ...route],
          originPorchKey: ent.key,
          originDoorX: ent.doorWorldX,
          originDoorZ: ent.doorWorldZ,
          originDoorTimer: 2.3,
        };
      }
    }

    // Fallback: emerge around a distant sidewalk corner (>52m away) instead of open pavement near venue
    const dir = salt % 2 === 0 ? 1 : -1;
    const farLx = dir * (52 + (Math.abs(salt) % 4) * 6);
    const farLz = 2.6;
    const farWx = anc.worldX + farLx * anc.cosR + farLz * anc.sinR;
    const farWz = anc.worldZ - farLx * anc.sinR + farLz * anc.cosR;
    const sw = getNearestSidewalkNode(farWx, farWz);
    const [startLx, startLz] = worldToAnchorLocal(sw.swX, sw.swZ, anc);
    return {
      startLx,
      startLz,
      worldWaypoints: buildCitizenSidewalkRoute(sw.swX, sw.swZ, approachWx, approachWz),
      originPorchKey: '',
      originDoorX: 0,
      originDoorZ: 0,
      originDoorTimer: 0,
    };
  };

  const updateSidewalkQueueScene = (
    rt: SidewalkQueueRuntime,
    figs: ArticulatedHuman[],
    t: number,
    dt: number,
    nowSec: number,
    slotKeyPrefix: string,
    phaseSeed: number,
    slotXFn: (q: number, serveCount: number) => number,
    queueZFront: number,
    queueZStep: number,
    tapArmX: number,
    anc: { worldX: number; worldZ: number; cosR: number; sinR: number },
    actGroundY: number,
    drinkMeshes?: THREE.Mesh[],
    onServed?: (c: SidewalkQueueCustomer, qIdx: number) => boolean
  ) => {
    const wave =
      0.65 * Math.sin(t * 0.13 + rt.wavePhaseOffset + phaseSeed) +
      0.35 * Math.cos(t * 0.08 + phaseSeed * 1.9);
    const targetQ = Math.max(1, Math.min(4, Math.round(2.4 + wave * 1.6)));

    if (!rt.init) {
      rt.init = true;
      if (targetQ > 0 && rt.custs.length > 0) {
        const initCount = Math.min(targetQ, 2);
        for (let i = 0; i < initCount; i++) {
          const idx = (rt.arrivalCursor + i) % rt.custs.length;
          const c = rt.custs[idx];
          c.mode = 'queued';
          c.targetSlotX = slotXFn(idx, rt.serveCount);
          c.lx = c.targetSlotX;
          c.lz = queueZFront + i * queueZStep;
          c.yaw = Math.PI;
          c.serviceProgress = i === 0 ? 0.25 : 0;
          c.worldWaypoints = [];
          c.wpIdx = 0;
          c.originPorchKey = '';
          c.originDoorTimer = 0;
        }
        rt.arrivalCursor = (rt.arrivalCursor + initCount) % rt.custs.length;
      }
    }

    let activeQueued = 0;
    let activeArriving = 0;
    for (let q = 0; q < rt.custs.length; q++) {
      if (rt.custs[q].mode === 'queued') activeQueued++;
      else if (rt.custs[q].mode === 'arriving') activeArriving++;
    }

    rt.spawnCooldown = Math.max(0, rt.spawnCooldown - dt);
    const wantNew =
      activeQueued + activeArriving < targetQ ||
      (targetQ === 0 &&
        activeQueued + activeArriving === 0 &&
        Math.sin(t * 0.33 + rt.wavePhaseOffset) > 0.9);
    if (wantNew && rt.spawnCooldown <= 0) {
      for (let off = 0; off < rt.custs.length; off++) {
        const q = (rt.arrivalCursor + off) % rt.custs.length;
        const c = rt.custs[q];
        if (c.mode === 'absent') {
          c.targetSlotX = slotXFn(q, rt.serveCount);
          const origin = pickHiddenQueueOrigin(
            anc,
            c.targetSlotX,
            queueZFront + Math.min(3, activeQueued) * queueZStep + 0.5,
            q + rt.serveCount + Math.floor(t),
            `${slotKeyPrefix}:q${q}`,
            nowSec
          );
          c.mode = 'arriving';
          c.lx = origin.startLx;
          c.lz = origin.startLz;
          c.worldWaypoints = origin.worldWaypoints;
          c.wpIdx = 0;
          c.originPorchKey = origin.originPorchKey;
          c.originDoorX = origin.originDoorX;
          c.originDoorZ = origin.originDoorZ;
          c.originDoorTimer = origin.originDoorTimer;
          c.serviceProgress = 0;
          rt.arrivalCursor = (q + 1) % rt.custs.length;
          rt.spawnCooldown = 2.6 + ((q + rt.serveCount) % 3) * 1.1;
          break;
        }
      }
    }

    for (let q = 0; q < rt.custs.length; q++) {
      const c = rt.custs[q];
      const qFig = figs[q];
      if (!qFig) continue;
      if (c.mode === 'absent') {
        if (c.originPorchKey) {
          releasePorch(c.originPorchKey, `${slotKeyPrefix}:q${q}`, nowSec);
          c.originPorchKey = '';
        }
        qFig.group.visible = false;
        c.originDoorTimer = 0;
        if (drinkMeshes?.[q]) drinkMeshes[q].visible = false;
        continue;
      }
      qFig.group.visible = true;
      if (c.originDoorTimer > 0) c.originDoorTimer = Math.max(0, c.originDoorTimer - dt);

      let goalX = c.lx;
      let goalZ = c.lz;
      let rank = 0;
      const followingWorldPath =
        c.mode === 'arriving' && c.worldWaypoints.length > 0 && c.wpIdx < c.worldWaypoints.length;
      if (followingWorldPath) {
        const wp = c.worldWaypoints[c.wpIdx];
        [goalX, goalZ] = worldToAnchorLocal(wp[0], wp[1], anc);
      } else if (c.mode === 'arriving') {
        goalX = c.targetSlotX;
        goalZ = queueZFront + Math.min(3, activeQueued) * queueZStep;
      } else {
        for (let o = 0; o < rt.custs.length; o++) {
          if (o !== q && rt.custs[o].mode === 'queued') {
            if (rt.custs[o].lz < c.lz || (Math.abs(rt.custs[o].lz - c.lz) < 0.01 && o < q)) {
              rank++;
            }
          }
        }
        goalX = c.targetSlotX;
        goalZ = queueZFront + rank * queueZStep;
      }

      const dx = goalX - c.lx;
      const dz = goalZ - c.lz;
      const d = Math.hypot(dx, dz);
      const moving = followingWorldPath ? d > 0.55 : d > 0.09;
      if (moving) {
        const prevLx = c.lx;
        const prevLz = c.lz;
        const step = Math.min(d, c.walkSpeed * dt);
        c.lx += (dx / d) * step;
        c.lz += (dz / d) * step;
        c.yaw = dampAngle(c.yaw, Math.atan2(dx, dz), 12.0, dt);
        const qActualSpd = dt > 1e-4 ? Math.hypot(c.lx - prevLx, c.lz - prevLz) / dt : 0;
        if (qActualSpd >= MIN_WALK_ACTUAL_SPEED_MPS) {
          c.stride += dt * c.walkSpeed * 5.0;
          const sw = Math.sin(c.stride) * 0.36;
          applyAnatomicalWalkLegs(qFig, c.stride, 0.36, 0.64);
          qFig.rightArm.rotation.x = qFig.restRightArmX - sw * 0.25;
          qFig.rightForearm.rotation.x = qFig.restRightForearmX;
          qFig.headGroup.rotation.x = 0.04;
        } else {
          applyAnatomicalStandLegs(qFig);
        }
      } else if (followingWorldPath) {
        c.wpIdx++;
        if (c.wpIdx >= 2 && c.originPorchKey) {
          releasePorch(c.originPorchKey, `${slotKeyPrefix}:q${q}`, nowSec);
          c.originPorchKey = '';
        }
      } else {
        if (c.mode === 'arriving') {
          c.mode = 'queued';
          c.serviceProgress = 0;
          if (c.originPorchKey) {
            releasePorch(c.originPorchKey, `${slotKeyPrefix}:q${q}`, nowSec);
            c.originPorchKey = '';
          }
        }
        c.yaw = dampAngle(c.yaw, Math.PI, 10.0, dt);
        applyAnatomicalStandLegs(qFig);
        if (c.mode === 'queued' && rank === 0) {
          const serviceDur = 5.2 + (q % 3) * 0.8;
          c.serviceProgress += dt / serviceDur;
          const tapWave = Math.sin(t * 5.2) * 0.5 + 0.5;
          if (drinkMeshes) {
            if (c.serviceProgress < 0.55) {
              if (drinkMeshes[q]) drinkMeshes[q].visible = false;
              qFig.rightArm.rotation.x = tapArmX - tapWave * 0.16;
              qFig.rightForearm.rotation.x = -0.44 + tapWave * 0.14;
              qFig.headGroup.rotation.x = -0.06;
            } else {
              if (drinkMeshes[q]) drinkMeshes[q].visible = true;
              qFig.rightArm.rotation.x = -0.68;
              qFig.rightForearm.rotation.x = -0.82;
              qFig.headGroup.rotation.x = 0.04;
            }
          } else {
            if (c.serviceProgress < 0.78) {
              qFig.rightArm.rotation.x = tapArmX - tapWave * 0.22;
              qFig.rightForearm.rotation.x = -0.42 + tapWave * 0.16;
              qFig.headGroup.rotation.x = -0.08;
            } else {
              qFig.rightArm.rotation.x = qFig.restRightArmX;
              qFig.rightForearm.rotation.x = qFig.restRightForearmX;
              qFig.headGroup.rotation.x = 0.02;
            }
          }
          if (c.serviceProgress >= 1.0) {
            if (!onServed || onServed(c, q)) {
              rt.serveCount++;
              c.mode = 'absent';
              qFig.group.visible = false;
              if (drinkMeshes?.[q]) drinkMeshes[q].visible = false;
              continue;
            }
            c.serviceProgress = 0.88; // wait slightly if departure pool momentarily saturated
          }
        } else {
          qFig.rightArm.rotation.x = qFig.restRightArmX;
          qFig.rightForearm.rotation.x = qFig.restRightForearmX;
          qFig.headGroup.rotation.y = Math.sin(t * 1.1 + q * 1.3) * 0.16;
        }
      }

      let cWx = anc.worldX + c.lx * anc.cosR + c.lz * anc.sinR;
      let cWz = anc.worldZ - c.lx * anc.sinR + c.lz * anc.cosR;
      if (c.mode === 'arriving' && c.wpIdx >= 2) {
        if (resolveAllStaticForNpc(cWx, cWz, 0.36, _npcColOut)) {
          cWx = _npcColOut.resolvedX;
          cWz = _npcColOut.resolvedZ;
        }
        clampPedestrianToSidewalkOrZebra(cWx, cWz, _pedSafeOut);
        cWx = _pedSafeOut[0];
        cWz = _pedSafeOut[1];
        [c.lx, c.lz] = worldToAnchorLocal(cWx, cWz, anc);
      }
      const cGround = queryResidentialPorchElevation(cWx, cWz) ?? queryCitySurface(cWx, cWz, 0).groundY;
      qFig.group.scale.setScalar(qFig.baseScale);
      qFig.group.position.set(c.lx, cGround - actGroundY + 0.012, c.lz);
      qFig.group.rotation.y = c.yaw;
    }
  };

  const getNearestSidewalkNode = (wx: number, wz: number): {
    axis: 'ns' | 'ew';
    lineIdx: number;
    sideSign: -1 | 1;
    swX: number;
    swZ: number;
  } => {
    const nearIx = Math.round(wx / CITY_BLOCK_PITCH);
    const nearIz = Math.round(wz / CITY_BLOCK_PITCH);
    const evNs = evalNsRoadAtZ(nearIx, wz);
    const evEw = evalEwRoadAtX(nearIz, wx);
    const dxRoad = wx - evNs.centerX;
    const dzRoad = wz - evEw.centerZ;
    const nsSign: -1 | 1 = dxRoad >= 0 ? 1 : -1;
    const ewSign: -1 | 1 = dzRoad >= 0 ? 1 : -1;
    const swLaneOff = 17.4;
    const nsDistToSw = Math.abs(Math.abs(dxRoad) - swLaneOff);
    const ewDistToSw = Math.abs(Math.abs(dzRoad) - swLaneOff);
    if (nsDistToSw <= ewDistToSw) {
      return {
        axis: 'ns',
        lineIdx: nearIx,
        sideSign: nsSign,
        swX: evNs.centerX + nsSign * swLaneOff,
        swZ: wz,
      };
    }
    return {
      axis: 'ew',
      lineIdx: nearIz,
      sideSign: ewSign,
      swX: wx,
      swZ: evEw.centerZ + ewSign * swLaneOff,
    };
  };

  const isChordClear = (ax: number, az: number, bx: number, bz: number): boolean => {
    const dist = Math.hypot(bx - ax, bz - az);
    const samples = Math.max(1, Math.min(8, Math.ceil(dist / 3.8)));
    for (let s = 1; s < samples; s++) {
      const u = s / samples;
      if (resolveAllStaticForNpc(ax + (bx - ax) * u, az + (bz - az) * u, 0.38, _npcColProbe)) {
        return false;
      }
    }
    return true;
  };

  const buildCitizenSidewalkRoute = (
    sx: number,
    sz: number,
    tx: number,
    tz: number
  ): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    const dist = Math.hypot(tx - sx, tz - sz);
    const clearRaw = clampWaypointClear(tx, tz);
    clampPedestrianToSidewalkOrZebra(clearRaw[0], clearRaw[1], _pedSafeOut);
    const clearTarget: [number, number] = [_pedSafeOut[0], _pedSafeOut[1]];

    if (
      dist < 14 &&
      isChordClear(sx, sz, clearTarget[0], clearTarget[1]) &&
      isSegmentOnSidewalkOrZebra(sx, sz, clearTarget[0], clearTarget[1])
    ) {
      pts.push(clearTarget);
      return pts;
    }

    const startSw = getNearestSidewalkNode(sx, sz);
    const endSw = getNearestSidewalkNode(clearTarget[0], clearTarget[1]);

    const pushSafePt = (px: number, pz: number) => {
      const cl = clampWaypointClear(px, pz);
      clampPedestrianToSidewalkOrZebra(cl[0], cl[1], _pedSafeOut);
      const nx = _pedSafeOut[0];
      const nz = _pedSafeOut[1];
      if (pts.length === 0 || Math.hypot(nx - pts[pts.length - 1][0], nz - pts[pts.length - 1][1]) > 0.75) {
        pts.push([nx, nz]);
      }
    };

    const pushNsAlong = (lineIx: number, sideSign: -1 | 1, zFrom: number, zTo: number) => {
      const steps = Math.max(1, Math.min(6, Math.ceil(Math.abs(zTo - zFrom) / 38)));
      for (let s = 1; s <= steps; s++) {
        const zMid = THREE.MathUtils.lerp(zFrom, zTo, s / steps);
        const relInter = Math.abs(zMid - Math.round(zMid / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH);
        const latOff = relInter < 20 ? ZEBRA_CORRIDOR_CENTER : 17.4;
        const xMid = evalNsRoadAtZ(lineIx, zMid).centerX + sideSign * latOff;
        pushSafePt(xMid, zMid);
      }
    };

    const pushEwAlong = (lineIz: number, sideSign: -1 | 1, xFrom: number, xTo: number) => {
      const steps = Math.max(1, Math.min(6, Math.ceil(Math.abs(xTo - xFrom) / 38)));
      for (let s = 1; s <= steps; s++) {
        const xMid = THREE.MathUtils.lerp(xFrom, xTo, s / steps);
        const relInter = Math.abs(xMid - Math.round(xMid / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH);
        const latOff = relInter < 20 ? ZEBRA_CORRIDOR_CENTER : 17.4;
        const zMid = evalEwRoadAtX(lineIz, xMid).centerZ + sideSign * latOff;
        pushSafePt(xMid, zMid);
      }
    };

    if (Math.hypot(startSw.swX - sx, startSw.swZ - sz) > 1.2) {
      pushSafePt(startSw.swX, startSw.swZ);
    }

    if (startSw.axis === endSw.axis && startSw.lineIdx === endSw.lineIdx && startSw.sideSign === endSw.sideSign) {
      if (startSw.axis === 'ns') {
        pushNsAlong(startSw.lineIdx, startSw.sideSign, startSw.swZ, endSw.swZ);
      } else {
        pushEwAlong(startSw.lineIdx, startSw.sideSign, startSw.swX, endSw.swX);
      }
    } else if (startSw.axis !== endSw.axis) {
      // Perpendicular streets: follow sidewalk to corner (aligned at ±16.2m zebra edge) and cross strictly over zebra!
      const nsNode = startSw.axis === 'ns' ? startSw : endSw;
      const ewNode = startSw.axis === 'ew' ? startSw : endSw;
      const cornerZ = ewNode.lineIdx * CITY_BLOCK_PITCH + ewNode.sideSign * ZEBRA_CORRIDOR_CENTER;
      const cornerX = nsNode.lineIdx * CITY_BLOCK_PITCH + nsNode.sideSign * ZEBRA_CORRIDOR_CENTER;
      if (startSw.axis === 'ns') {
        pushNsAlong(nsNode.lineIdx, nsNode.sideSign, startSw.swZ, cornerZ);
        pushSafePt(cornerX, cornerZ);
        pushEwAlong(ewNode.lineIdx, ewNode.sideSign, cornerX, endSw.swX);
      } else {
        pushEwAlong(ewNode.lineIdx, ewNode.sideSign, startSw.swX, cornerX);
        pushSafePt(cornerX, cornerZ);
        pushNsAlong(nsNode.lineIdx, nsNode.sideSign, cornerZ, endSw.swZ);
      }
    } else {
      // Opposite sidewalk or parallel block: go to nearest cross-street zebra corridor (±16.2m) and cross strictly orthogonally!
      if (startSw.axis === 'ns') {
        const crossIz = Math.round(((startSw.swZ + endSw.swZ) * 0.5) / CITY_BLOCK_PITCH);
        const crossSide: -1 | 1 = startSw.swZ <= crossIz * CITY_BLOCK_PITCH ? -1 : 1;
        const crossZ = crossIz * CITY_BLOCK_PITCH + crossSide * ZEBRA_CORRIDOR_CENTER;
        const cX1 = startSw.lineIdx * CITY_BLOCK_PITCH + startSw.sideSign * ZEBRA_CORRIDOR_CENTER;
        const cX2 = endSw.lineIdx * CITY_BLOCK_PITCH + endSw.sideSign * ZEBRA_CORRIDOR_CENTER;
        pushNsAlong(startSw.lineIdx, startSw.sideSign, startSw.swZ, crossZ);
        pushSafePt(cX1, crossZ);
        pushSafePt(cX2, crossZ);
        pushNsAlong(endSw.lineIdx, endSw.sideSign, crossZ, endSw.swZ);
      } else {
        const crossIx = Math.round(((startSw.swX + endSw.swX) * 0.5) / CITY_BLOCK_PITCH);
        const crossSide: -1 | 1 = startSw.swX <= crossIx * CITY_BLOCK_PITCH ? -1 : 1;
        const crossX = crossIx * CITY_BLOCK_PITCH + crossSide * ZEBRA_CORRIDOR_CENTER;
        const cZ1 = startSw.lineIdx * CITY_BLOCK_PITCH + startSw.sideSign * ZEBRA_CORRIDOR_CENTER;
        const cZ2 = endSw.lineIdx * CITY_BLOCK_PITCH + endSw.sideSign * ZEBRA_CORRIDOR_CENTER;
        pushEwAlong(startSw.lineIdx, startSw.sideSign, startSw.swX, crossX);
        pushSafePt(crossX, cZ1);
        pushSafePt(crossX, cZ2);
        pushEwAlong(endSw.lineIdx, endSw.sideSign, crossX, endSw.swX);
      }
    }

    if (Math.hypot(endSw.swX - clearTarget[0], endSw.swZ - clearTarget[1]) > 1.2) {
      pushSafePt(endSw.swX, endSw.swZ);
    }

    // If final chord crosses a building/kiosk wall, insert an unobstructed corner bypass strictly off roadways
    const prevPt = pts.length > 0 ? pts[pts.length - 1] : [sx, sz];
    if (!isChordClear(prevPt[0], prevPt[1], clearTarget[0], clearTarget[1])) {
      const segDx = clearTarget[0] - prevPt[0];
      const segDz = clearTarget[1] - prevPt[1];
      const segLen = Math.hypot(segDx, segDz) || 1;
      const perpX = -segDz / segLen;
      const perpZ = segDx / segLen;
      const midX = (prevPt[0] + clearTarget[0]) * 0.5;
      const midZ = (prevPt[1] + clearTarget[1]) * 0.5;
      for (const sgn of [-1, 1] as const) {
        const candX = midX + perpX * sgn * 5.2;
        const candZ = midZ + perpZ * sgn * 5.2;
        if (
          isPointOnSidewalkOrZebra(candX, candZ) &&
          !resolveAllStaticForNpc(candX, candZ, 0.45, _npcColProbe) &&
          isChordClear(prevPt[0], prevPt[1], candX, candZ) &&
          isSegmentOnSidewalkOrZebra(prevPt[0], prevPt[1], candX, candZ) &&
          isSegmentOnSidewalkOrZebra(candX, candZ, clearTarget[0], clearTarget[1])
        ) {
          pts.push([candX, candZ]);
          break;
        }
      }
    }

    pts.push(clearTarget);
    return pts;
  };

  const LIVING_UNIT_KINDS: PedestrianUnitKind[] = [
    'citizen',
    'shopper',
    'student_walker',
    'citizen',
    'elderly_citizen',
    'cyclist',
    'scooter_rider',
    'skater',
    'citizen',
    'shopper',
    'rapper',
  ];

  const createOneLivingCitizen = (idx: number) => {
    const unitKind = LIVING_UNIT_KINDS[idx % LIVING_UNIT_KINDS.length];
    const isRider = unitKind === 'cyclist' || unitKind === 'scooter_rider' || unitKind === 'skater';
    const fig = createDetailedCharacter({
      kind:
        unitKind === 'elderly_citizen'
          ? idx % 2 === 0
            ? 'elderly_woman'
            : 'elderly_man'
          : unitKind === 'student_walker'
            ? 'student'
            : unitKind === 'rapper'
              ? 'rapper'
              : idx % 2 === 0
                ? 'female'
                : 'male',
      seed: 14100 + idx * 43,
      hasBackpack: unitKind === 'student_walker',
      leftProp: unitKind === 'shopper' ? 'handbag' : 'none',
      rightProp: unitKind === 'elderly_citizen' ? 'walking_cane' : 'none',
    });

    const groceryBagMesh = new THREE.Mesh(livingBagGeo, livingBagMat);
    groceryBagMesh.position.set(0.02, -0.34, 0.05);
    groceryBagMesh.visible = false;
    fig.leftForearm.add(groceryBagMesh);

    const hotdogMesh = new THREE.Mesh(depHotdogGeo, humanVertexMat);
    hotdogMesh.visible = false;
    fig.rightForearm.add(hotdogMesh);

    let vehicleUnit: { group: THREE.Group; microMobility: MicroMobilityState | null } | null = null;
    if (isRider) {
      const unit = buildPedestrianUnitVisuals(unitKind, 14900 + idx * 17);
      // Replace inner member fig with unit's mounted figure so limbs align with bike/scooter/board
      const mountedFig = unit.members[0]?.fig;
      if (mountedFig) {
        mountedFig.leftForearm.add(groceryBagMesh);
        mountedFig.rightForearm.add(hotdogMesh);
        unit.group.visible = false;
        highwayGroup.add(unit.group);
        fig.group.visible = false;
        vehicleUnit = { group: unit.group, microMobility: unit.microMobility };
        const destAng = idx * 2.17;
        const destRad = 0.48 + (idx % 3) * 0.18;
        livingCitizens.push({
          fig: mountedFig,
          groceryBagMesh,
          hotdogMesh,
          vehicleUnit,
          unitKind,
          home: null,
          dest: null,
          phase: 'resting_home',
          resumePhase: 'walking_to_dest',
          buyingKioskKey: '',
          buyingKioskWorldX: 0,
          buyingKioskWorldZ: 0,
          buyingKioskYaw: 0,
          boughtFood: false,
          phaseTimer: 1.8 + idx * 3.6,
          waypoints: [],
          wpIndex: 0,
          worldX: 0,
          worldZ: 0,
          worldY: SIDEWALK_ELEVATION + 0.01,
          headingYaw: 0,
          walkSpeed: unitKind === 'cyclist' ? 3.2 : unitKind === 'scooter_rider' ? 2.75 : 2.35,
          stridePhase: idx * 0.9,
          doorProgress: 0,
          doorCloserFired: false,
          tripSeed: idx * 7 + 3,
          destOffsetX: Math.cos(destAng) * destRad,
          destOffsetZ: Math.sin(destAng) * destRad,
          waitOffsetLat: 0,
          avoidSide: 0,
          avoidTimer: 0,
          stuckTimer: 0,
          lastWpDist: 999,
        });
        return;
      }
    }

    fig.group.visible = false;
    highwayGroup.add(fig.group);
    const destAng = idx * 2.17;
    const destRad = 0.48 + (idx % 3) * 0.18;
    livingCitizens.push({
      fig,
      groceryBagMesh,
      hotdogMesh,
      vehicleUnit: null,
      unitKind,
      home: null,
      dest: null,
      phase: 'resting_home',
      resumePhase: 'walking_to_dest',
      buyingKioskKey: '',
      buyingKioskWorldX: 0,
      buyingKioskWorldZ: 0,
      buyingKioskYaw: 0,
      boughtFood: false,
      phaseTimer: 1.5 + idx * 3.6,
      waypoints: [],
      wpIndex: 0,
      worldX: 0,
      worldZ: 0,
      worldY: SIDEWALK_ELEVATION + 0.01,
      headingYaw: 0,
      walkSpeed: unitKind === 'elderly_citizen' ? 1.08 : 1.38 + (idx % 4) * 0.1,
      stridePhase: idx * 1.13,
      doorProgress: 0,
      doorCloserFired: false,
      tripSeed: idx * 11 + 5,
      destOffsetX: Math.cos(destAng) * destRad,
      destOffsetZ: Math.sin(destAng) * destRad,
      waitOffsetLat: 0,
      avoidSide: 0,
      avoidTimer: 0,
      stuckTimer: 0,
      lastWpDist: 999,
    });
  };

  const createOneHomeboundBuyer = (idx: number) => {
    const isExitingHome = idx % 2 === 0;
    const isPair = idx % 4 === 2;
    const isHotdogGirl = !isExitingHome && !isPair && idx % 8 === 1;
    const fig = createDetailedCharacter({
      kind: isHotdogGirl ? 'female' : idx % 3 === 0 ? 'female' : 'male',
      seed: 8200 + idx * 29,
      rightProp: isHotdogGirl ? 'hotdog' : isExitingHome ? (idx % 2 === 0 ? 'grocery_bag' : 'phone') : 'soda_can',
      leftProp: isHotdogGirl ? 'handbag' : 'none',
    });
    fig.group.visible = false;
    highwayGroup.add(fig.group);

    let companionFig: ArticulatedHuman | undefined;
    if (isPair) {
      companionFig = createDetailedCharacter({
        kind: 'female',
        seed: 8750 + idx * 31,
        leftProp: 'handbag',
        rightProp: 'phone',
      });
      companionFig.group.visible = false;
      highwayGroup.add(companionFig.group);
    }

    homeboundBuyers.push({
      fig,
      companionFig,
      isPair,
      isHotdogGirl,
      isExitingHome,
      hasElevatedStairs: true,
      active: false,
      respawnDelay: (idx % 16) * 0.28,
      waypoints: [],
      wpIndex: 0,
      worldX: 0,
      worldZ: 0,
      worldY: SIDEWALK_ELEVATION + 0.02,
      headingYaw: 0,
      walkSpeed: 1.44 + (idx % 3) * 0.08,
      stridePhase: idx * 1.3,
      intercomTimer: 0,
      enteringDoor: false,
      doorEnterProgress: 0,
      targetFacingYaw: 0,
      tripCounter: idx,
      doorClosedTriggered: false,
    });
  };

  /* ==========================================================================
     5B-2B. NAMED PORCH CHORE RESIDENTS (TRASH, DOG WALK, MAILBOX, NEIGHBOR VISIT)
            & CITY POSTMEN (DOOR-TO-DOOR MAIL CARRIERS)
     ========================================================================== */
  type PorchChorePhase =
    | 'idle'
    | 'exiting_door'
    | 'outbound'
    | 'chore_action'
    | 'returning'
    | 'dialing_intercom'
    | 'entering_door';

  interface PorchChoreAgent {
    chore: PorchChoreKind;
    namedId: string;
    fig: ArticulatedHuman;
    partnerFig?: ArticulatedHuman;
    dogRig?: DogRig;
    trashBagMesh?: THREE.Mesh;
    home: ResidentialEntranceAnchor | null;
    visitorOriginHome: ResidentialEntranceAnchor | null;
    phase: PorchChorePhase;
    doorOpenTimer: number;
    partnerDoorOpenTimer: number;
    partnerX: number;
    partnerZ: number;
    partnerY: number;
    partnerYaw: number;
    partnerVisible: boolean;
    waypoints: Array<[number, number]>;
    wpIndex: number;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    walkSpeed: number;
    stridePhase: number;
    phaseTimer: number;
    doorProgress: number;
    doorCloserFired: boolean;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
    detourX?: number;
    detourZ?: number;
    detourTimer?: number;
    tripSeed: number;
  }

  const porchChoreAgents: PorchChoreAgent[] = [];
  const porchTrashBagGeo = getOrBakeParts('porch_trash_bag_v1', () => [
    { geo: unitSphere, hex: 0x0f172a, pos: [0, -0.34, 0.04], scale: [0.16, 0.21, 0.14] },
    { geo: unitCyl, hex: 0x334155, pos: [0, -0.15, 0.04], scale: [0.05, 0.07, 0.05] },
  ]);

  const createOnePorchChoreAgent = (idx: number) => {
    const chore = PORCH_CHORE_ROLES[idx % PORCH_CHORE_ROLES.length];
    const spec = PORCH_CHORE_NAMED_RESIDENTS[idx % PORCH_CHORE_NAMED_RESIDENTS.length];
    const isTrash = chore === 'trash_drop';
    const fig = createDetailedCharacter({
      kind: (spec?.appearance.kind ?? 'male') as CharacterKind,
      seed: spec?.appearance.seed ?? 2401 + idx,
      leftProp: ((spec?.appearance.leftProp ?? 'none') as HandPropKind),
      rightProp: (isTrash ? 'none' : ((spec?.appearance.rightProp ?? 'none') as HandPropKind)),
      hasBackpack: spec?.appearance.hasBackpack,
    });
    fig.group.visible = false;
    highwayGroup.add(fig.group);

    let trashBagMesh: THREE.Mesh | undefined;
    if (isTrash) {
      trashBagMesh = new THREE.Mesh(porchTrashBagGeo, humanVertexMat);
      trashBagMesh.visible = false;
      fig.rightForearm.add(trashBagMesh);
    }

    let dogRig: DogRig | undefined;
    if (chore === 'dog_walk') {
      dogRig = createDog3D(1, 2499);
      dogRig.root.visible = false;
      highwayGroup.add(dogRig.root);
    }

    let partnerFig: ArticulatedHuman | undefined;
    if (chore === 'neighbor_visit') {
      partnerFig = createDetailedCharacter({
        kind: 'male',
        seed: 2405,
        rightProp: 'none',
      });
      partnerFig.group.visible = false;
      highwayGroup.add(partnerFig.group);
    }

    porchChoreAgents.push({
      chore,
      namedId: spec?.id ?? `porch_${idx}`,
      fig,
      partnerFig,
      dogRig,
      trashBagMesh,
      home: null,
      visitorOriginHome: null,
      phase: 'idle',
      doorOpenTimer: 0,
      partnerDoorOpenTimer: 0,
      partnerX: 0,
      partnerZ: 0,
      partnerY: SIDEWALK_ELEVATION + 0.02,
      partnerYaw: 0,
      partnerVisible: false,
      waypoints: [],
      wpIndex: 0,
      worldX: 0,
      worldZ: 0,
      worldY: SIDEWALK_ELEVATION + 0.02,
      headingYaw: 0,
      walkSpeed: spec?.appearance.walkSpeedMps ?? 1.28,
      stridePhase: idx * 1.4,
      phaseTimer: 0.4 + idx * 1.35,
      doorProgress: 0,
      doorCloserFired: false,
      avoidSide: 0,
      avoidTimer: 0,
      stuckTimer: 0,
      lastWpDist: 999,
      detourTimer: 0,
      tripSeed: idx * 7 + 1,
    });
  };

  interface PostmanAgent {
    fig: ArticulatedHuman;
    namedId: string;
    active: boolean;
    routeAnchors: ResidentialEntranceAnchor[];
    anchorIdx: number;
    phase: 'walking_to_porch' | 'delivering_mail';
    waypoints: Array<[number, number]>;
    wpIndex: number;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    walkSpeed: number;
    stridePhase: number;
    pauseTimer: number;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
    detourX?: number;
    detourZ?: number;
    detourTimer?: number;
    routeSeed: number;
  }

  const postmanAgents: PostmanAgent[] = [];
  const postmanSatchelGeo = getOrBakeParts('postman_mail_satchel_v1', () => [
    { geo: unitBox, hex: 0x1d4ed8, pos: [-0.22, 0.96, 0.04], scale: [0.14, 0.28, 0.24] },
    { geo: unitBox, hex: 0xf8fafc, pos: [-0.24, 1.06, 0.06], scale: [0.11, 0.05, 0.17] },
  ]);

  const createOnePostmanAgent = (idx: number) => {
    const postSpec = PATROL_AND_POSTMAN_NAMED[2];
    const fig = createDetailedCharacter({
      kind: (postSpec?.appearance.kind ?? 'female') as CharacterKind,
      seed: (postSpec?.appearance.seed ?? 2903) + idx * 13,
      leftProp: 'none',
      rightProp: 'phone',
    });
    fig.group.add(new THREE.Mesh(postmanSatchelGeo, humanVertexMat));
    fig.group.visible = false;
    highwayGroup.add(fig.group);

    postmanAgents.push({
      fig,
      namedId: postSpec?.id ?? `post_${idx}`,
      active: false,
      routeAnchors: [],
      anchorIdx: 0,
      phase: 'walking_to_porch',
      waypoints: [],
      wpIndex: 0,
      worldX: 0,
      worldZ: 0,
      worldY: SIDEWALK_ELEVATION + 0.02,
      headingYaw: 0,
      walkSpeed: postSpec?.appearance.walkSpeedMps ?? 1.32,
      stridePhase: idx * 2.1,
      pauseTimer: 0.6 + idx * 1.1,
      avoidSide: 0,
      avoidTimer: 0,
      stuckTimer: 0,
      lastWpDist: 999,
      detourTimer: 0,
      routeSeed: idx * 5 + 2,
    });
  };

  /* ==========================================================================
     5B-3. BURGER DINER WALK-IN QUEUES & ROTATING CAR-SWAP BAYS
           (Serves BOTH Hot-Dog/Shawarma Kiosks AND Star Burger / Drive-Thru)
     ========================================================================== */
  interface BurgerCustomerState {
    mode: 'absent' | 'arriving' | 'queued';
    preferredOutcome: CitizenDepartureOutcome;
    appearance: CharacterBuildOptions;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    stride: number;
    walkSpeed: number;
    serviceProgress: number;
    queueRankHint: number;
    worldWaypoints: Array<[number, number]>;
    wpIdx: number;
    originPorchKey: string;
    originDoorX: number;
    originDoorZ: number;
    originDoorTimer: number;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
  }

  interface BurgerVenueSlot {
    assignedKey: string;
    anchor: BurgerVenueAnchor | null;
    figs: ArticulatedHuman[];
    custs: BurgerCustomerState[];
    init: boolean;
    serveTimer: number;
    spawnCooldown: number;
    arrivalCursor: number;
    serveCount: number;
    phaseSeed: number;
  }

  const MAX_BURGER_VENUE_SLOTS = 4;
  const burgerVenueSlots: BurgerVenueSlot[] = Array.from(
    { length: MAX_BURGER_VENUE_SLOTS },
    (_, bIdx) => {
      const burgerGuests = SUPERMARKET_AND_CAFE_NAMED_GUESTS.slice(3, 3 + BURGER_CUSTOMERS_PER_VENUE);
      const figs: ArticulatedHuman[] = [];
      const custs: BurgerCustomerState[] = [];
      for (let q = 0; q < BURGER_CUSTOMERS_PER_VENUE; q++) {
        const bgSpec = burgerGuests[q];
        const custAppearance: CharacterBuildOptions = {
          kind: (bgSpec?.appearance.kind ?? 'male') as CharacterKind,
          seed: (bgSpec?.appearance.seed ?? 16200 + q * 19) + bIdx * 37,
          leftProp: (bgSpec?.appearance.leftProp ?? 'none') as HandPropKind,
          rightProp: (bgSpec?.appearance.rightProp ?? 'none') as HandPropKind,
          hasBackpack: bgSpec?.appearance.hasBackpack,
        };
        const fig = createDetailedCharacter(custAppearance);
        fig.group.visible = false;
        highwayGroup.add(fig.group);
        figs.push(fig);
        custs.push({
          mode: 'absent',
          preferredOutcome: bgSpec?.primaryOutcome ?? 'porch',
          appearance: custAppearance,
          worldX: 0,
          worldZ: 0,
          worldY: SIDEWALK_ELEVATION + 0.01,
          headingYaw: 0,
          stride: q * 1.1,
          walkSpeed: bgSpec?.appearance.walkSpeedMps ?? 1.38,
          serviceProgress: 0,
          queueRankHint: q,
          worldWaypoints: [],
          wpIdx: 0,
          originPorchKey: '',
          originDoorX: 0,
          originDoorZ: 0,
          originDoorTimer: 0,
          avoidSide: 0,
          avoidTimer: 0,
          stuckTimer: 0,
          lastWpDist: 999,
        });
      }
      return {
        assignedKey: '',
        anchor: null,
        figs,
        custs,
        init: false,
        serveTimer: 2.5 + bIdx * 1.2,
        spawnCooldown: 0.6 + bIdx * 0.4,
        arrivalCursor: bIdx % BURGER_CUSTOMERS_PER_VENUE,
        serveCount: 0,
        phaseSeed: bIdx * 1.87,
      };
    }
  );

  type CarBayPhase =
    | 'cooldown'
    | 'approaching_bay'
    | 'parked_exiting'
    | 'walking_to_venue'
    | 'buying_at_venue'
    | 'returning_to_car'
    | 'mounting_car'
    | 'driving_away';

  interface CarBayVehicleVariant {
    car3d: Car3DInstance;
    root: THREE.Group;
    hazardBlinkers: THREE.Mesh[];
    proxy: ParkedCurbVehicle;
  }

  interface CarBayDriverVariant {
    fig: ArticulatedHuman;
    hotdogMesh: THREE.Mesh;
    burgerMesh: THREE.Mesh;
  }

  interface CustomerCarBay {
    bayIdx: number;
    bayKey: string;
    venueKey: string;
    foodProp: 'hotdog' | 'burger';
    venueX: number;
    venueZ: number;
    venueOrderX: number;
    venueOrderZ: number;
    venueFaceYaw: number;
    bayX: number;
    bayZ: number;
    bayYaw: number;
    bayAxis: 'ns' | 'ew';
    bayLineIdx: number;
    baySideSign: -1 | 1;
    bayAlong: number;
    curbStepX: number;
    curbStepZ: number;
    phase: CarBayPhase;
    cycleCount: number;
    activeCarIdx: number;
    activeDriverIdx: number;
    carVariants: CarBayVehicleVariant[];
    driverVariants: CarBayDriverVariant[];
    carX: number;
    carZ: number;
    carY: number;
    carYaw: number;
    carSpeed: number;
    roadWaypoints: Array<[number, number]>;
    roadWpIndex: number;
    walkWaypoints: Array<[number, number]>;
    wpIndex: number;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    walkSpeed: number;
    stridePhase: number;
    phaseTimer: number;
    avoidSide: -1 | 0 | 1;
    avoidTimer: number;
    stuckTimer: number;
    lastWpDist: number;
  }

  const MAX_ROTATING_CAR_BAYS = 8;
  const ROTATING_CAR_CHASSIS: TrafficChassisId[] = [
    'porsche_911',
    'bmw_m4_comp',
    'dodge_charger',
    'toyota_supra',
    'gtr_r35',
    'porsche_cayenne',
    'cadillac_escalade',
    'lambo_urus',
  ];
  const rotatingCarProxySet = new Set<ParkedCurbVehicle>();

  const customerCarBays: CustomerCarBay[] = Array.from(
    { length: MAX_ROTATING_CAR_BAYS },
    (_, bayIdx) => {
      const carVariants: CarBayVehicleVariant[] = [];
      for (let v = 0; v < 2; v++) {
        const chassis = ROTATING_CAR_CHASSIS[(bayIdx * 2 + v * 3) % ROTATING_CAR_CHASSIS.length];
        const bodyHex = RAINBOW_PAINT_PALETTE[(bayIdx * 5 + v * 7 + 2) % RAINBOW_PAINT_PALETTE.length];
        const neonHex = v === 0 ? '#38bdf8' : '#fbbf24';
        const baseScale = 1.03;
        const car3d = createCar3D(chassis, bodyHex, neonHex, false, undefined, false);
        const root = new THREE.Group();
        root.add(car3d.group);
        root.scale.setScalar(baseScale);
        root.visible = false;

        const hazardBlinkers: THREE.Mesh[] = [];
        const bx = Math.max(0.76, car3d.collisionHalfWidth - 0.16);
        const bzF = car3d.collisionHalfLength - 0.04;
        const bzR = -car3d.collisionHalfLength + 0.04;
        for (const sx of [-bx, bx]) {
          for (const sz of [bzF, bzR]) {
            const bm = new THREE.Mesh(hazardBlinkerGeo, hazardBlinkerMat);
            bm.position.set(sx, 0.64, sz);
            bm.visible = false;
            car3d.group.add(bm);
            hazardBlinkers.push(bm);
          }
        }
        highwayGroup.add(root);

        const proxy: ParkedCurbVehicle = {
          group: root,
          car3d,
          active: false,
          worldX: 0,
          worldZ: -600,
          headingYaw: 0,
          halfWidth: car3d.collisionHalfWidth * baseScale,
          halfLength: car3d.collisionHalfLength * baseScale,
          baseScale,
          hazardBlinkers,
          hasHazardsOn: false,
          nearMissCooldown: 0,
        };
        parkedVehicles.push(proxy);
        rotatingCarProxySet.add(proxy);
        carVariants.push({ car3d, root, hazardBlinkers, proxy });
      }

      const driverVariants: CarBayDriverVariant[] = [];
      const driverKinds: CharacterKind[] = ['male', 'female', 'rapper', 'student', 'elderly_man', 'female'];
      for (let d = 0; d < 2; d++) {
        const fig = createDetailedCharacter({
          kind: driverKinds[(bayIdx + d * 3) % driverKinds.length],
          seed: 17300 + bayIdx * 41 + d * 17,
          leftProp: d === 1 ? 'handbag' : 'none',
        });
        const hotdogMesh = new THREE.Mesh(depHotdogGeo, humanVertexMat);
        const burgerMesh = new THREE.Mesh(depBurgerGeo, humanVertexMat);
        hotdogMesh.visible = false;
        burgerMesh.visible = false;
        fig.rightForearm.add(hotdogMesh, burgerMesh);
        fig.group.visible = false;
        highwayGroup.add(fig.group);
        driverVariants.push({ fig, hotdogMesh, burgerMesh });
      }

      return {
        bayIdx,
        bayKey: '',
        venueKey: '',
        foodProp: 'burger',
        venueX: 0,
        venueZ: 0,
        venueOrderX: 0,
        venueOrderZ: 0,
        venueFaceYaw: 0,
        bayX: 0,
        bayZ: 0,
        bayYaw: 0,
        bayAxis: 'ns',
        bayLineIdx: 0,
        baySideSign: 1,
        bayAlong: 0,
        curbStepX: 0,
        curbStepZ: 0,
        phase: 'cooldown',
        cycleCount: 0,
        activeCarIdx: 0,
        activeDriverIdx: 0,
        carVariants,
        driverVariants,
        carX: 0,
        carZ: 0,
        carY: SIDEWALK_ELEVATION,
        carYaw: 0,
        carSpeed: 0,
        roadWaypoints: [],
        roadWpIndex: 0,
        walkWaypoints: [],
        wpIndex: 0,
        worldX: 0,
        worldZ: 0,
        worldY: SIDEWALK_ELEVATION + 0.01,
        headingYaw: 0,
        walkSpeed: 1.44 + (bayIdx % 3) * 0.07,
        stridePhase: bayIdx * 0.85,
        phaseTimer: 0.4 + bayIdx * 0.35,
        avoidSide: 0,
        avoidTimer: 0,
        stuckTimer: 0,
        lastWpDist: 999,
      };
    }
  );

  const findClearFoodCurbBay = (
    nearX: number,
    nearZ: number,
    baySub: number,
    reservedPositions: Array<[number, number]>
  ): {
    wx: number;
    wz: number;
    yaw: number;
    axis: 'ns' | 'ew';
    lineIdx: number;
    sideSign: -1 | 1;
    along: number;
    curbStepX: number;
    curbStepZ: number;
  } => {
    const base = snapParkCoordToRoadCurb(nearX, nearZ, 12.6, 1);
    const keepClearIntersections = (coord: number, prefDir: number): number => {
      const grid = Math.round(coord / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH;
      const dCross = coord - grid;
      if (Math.abs(dCross) < 33) {
        const sgn = Math.abs(dCross) < 1 ? prefDir : dCross >= 0 ? 1 : -1;
        return grid + sgn * 34;
      }
      return coord;
    };
    const shifts = baySub === 0 ? [-4.8, -11.6, 11.6, -18.4, 18.4] : [4.8, 11.6, -11.6, 18.4, -18.4];
    for (let s = 0; s < shifts.length; s++) {
      const shift = shifts[s];
      const along = keepClearIntersections(base.along + shift, shift >= 0 ? 1 : -1);
      let wx = base.wx;
      let wz = base.wz;
      let yaw = base.yaw;
      if (base.axis === 'ns') {
        const ev = evalNsRoadAtZ(base.lineIdx, along);
        wx = ev.centerX + base.sideSign * 12.6;
        wz = along;
        const tDir = base.sideSign > 0 ? -1 : 1;
        yaw = tDir > 0 ? Math.atan(ev.dxdz) : Math.PI + Math.atan(ev.dxdz);
      } else {
        const ev = evalEwRoadAtX(base.lineIdx, along);
        wx = along;
        wz = ev.centerZ + base.sideSign * 12.6;
        const tDir = base.sideSign > 0 ? 1 : -1;
        yaw = tDir > 0 ? Math.PI * 0.5 - Math.atan(ev.dzdx) : -Math.PI * 0.5 - Math.atan(ev.dzdx);
      }

      let blocked = false;
      for (let i = 0; i < parkedVehicles.length; i++) {
        const pv = parkedVehicles[i];
        if (!pv.active || rotatingCarProxySet.has(pv)) continue;
        if (Math.hypot(pv.worldX - wx, pv.worldZ - wz) < 6.8) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (let i = 0; i < reservedPositions.length; i++) {
          if (Math.hypot(reservedPositions[i][0] - wx, reservedPositions[i][1] - wz) < 6.8) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked || s === shifts.length - 1) {
        const curbStepX =
          base.axis === 'ns'
            ? evalNsRoadAtZ(base.lineIdx, along).centerX + base.sideSign * 15.7
            : wx;
        const curbStepZ =
          base.axis === 'ew'
            ? evalEwRoadAtX(base.lineIdx, along).centerZ + base.sideSign * 15.7
            : wz;
        return {
          wx,
          wz,
          yaw,
          axis: base.axis,
          lineIdx: base.lineIdx,
          sideSign: base.sideSign,
          along,
          curbStepX,
          curbStepZ,
        };
      }
    }
    return {
      wx: base.wx,
      wz: base.wz,
      yaw: base.yaw,
      axis: base.axis,
      lineIdx: base.lineIdx,
      sideSign: base.sideSign,
      along: base.along,
      curbStepX:
        base.axis === 'ns'
          ? evalNsRoadAtZ(base.lineIdx, base.along).centerX + base.sideSign * 15.7
          : base.wx,
      curbStepZ:
        base.axis === 'ew'
          ? evalEwRoadAtX(base.lineIdx, base.along).centerZ + base.sideSign * 15.7
          : base.wz,
    };
  };

  const buildFoodCarAlongRoute = (
    axis: 'ns' | 'ew',
    lineIdx: number,
    sideSign: -1 | 1,
    fromAlong: number,
    toAlong: number,
    fromLatAbs: number,
    toLatAbs: number,
    steps: number
  ): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const along = THREE.MathUtils.lerp(fromAlong, toAlong, u);
      const easeU = u * u * (3 - 2 * u);
      const latAbs = THREE.MathUtils.lerp(fromLatAbs, toLatAbs, easeU);
      if (axis === 'ns') {
        const x = evalNsRoadAtZ(lineIdx, along).centerX + sideSign * latAbs;
        pts.push([x, along]);
      } else {
        const z = evalEwRoadAtX(lineIdx, along).centerZ + sideSign * latAbs;
        pts.push([along, z]);
      }
    }
    return pts;
  };

  /* ==========================================================================
     5C. DYNAMIC 3D AMUSEMENT PARK RIDES («ЛУНА-ПАРК», archIdx === 53):
         - Rotating 3D Колесо обозрения with 10 upright counter-rotating cabins
         - Spinning 3D Карусель with 8 bobbing mounts & seated riders
         - 4 Gliding 3D Автодром Bumper Cars with drivers & collector poles
         - Сладкая вата vendor & visitors with pastel cotton-candy cones!
     ========================================================================== */
  interface AmusementParkDynamicSlot {
    root: THREE.Group;
    assignedKey: string;
    ferrisWheelGroup: THREE.Group;
    gondolaPivots: THREE.Group[];
    carouselGroup: THREE.Group;
    carouselMounts: THREE.Group[];
    bumperCars: THREE.Group[];
    visitorFigs: ArticulatedHuman[];
  }

  const MAX_AMUSEMENT_PARKS = 2;
  const amusementParkSlots: AmusementParkDynamicSlot[] = [];
  let cachedParkAnchors: AmusementParkAnchor[] = [];
  let lastParkQueryX = Number.NaN;
  let lastParkQueryZ = Number.NaN;

  const ferrisSpokeWheelGeo = getOrBakeParts('luna_ferris_wheel_rim_v1', () => {
    const parts: ColoredPartSpec[] = [
      { geo: waistTorus, hex: 0xf43f5e, pos: [0, 0, -0.78], scale: [7.6, 7.6, 0.9] },
      { geo: waistTorus, hex: 0x38bdf8, pos: [0, 0, 0.78], scale: [7.6, 7.6, 0.9] },
      { geo: waistTorus, hex: 0xfacc15, pos: [0, 0, -0.78], scale: [4.2, 4.2, 0.65] },
      { geo: waistTorus, hex: 0xfacc15, pos: [0, 0, 0.78], scale: [4.2, 4.2, 0.65] },
    ];
    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      const cx = Math.cos(ang) * 3.8;
      const cy = Math.sin(ang) * 3.8;
      parts.push(
        {
          geo: unitCyl,
          hex: 0xe2e8f0,
          pos: [cx, cy, -0.78],
          rot: [0, 0, ang - Math.PI / 2],
          scale: [0.055, 7.6, 0.055],
        },
        {
          geo: unitCyl,
          hex: 0xe2e8f0,
          pos: [cx, cy, 0.78],
          rot: [0, 0, ang - Math.PI / 2],
          scale: [0.055, 7.6, 0.055],
        },
        {
          geo: unitCyl,
          hex: 0xfde047,
          pos: [Math.cos(ang) * 7.6, Math.sin(ang) * 7.6, 0],
          rot: [Math.PI / 2, 0, 0],
          scale: [0.06, 1.65, 0.06],
        }
      );
    }
    return parts;
  });

  const GONDOLA_HEX = [0xf43f5e, 0x38bdf8, 0xfacc15, 0xa855f7, 0x10b981];
  const createOneAmusementParkSlot = (pIdx: number) => {
    const root = new THREE.Group();
    root.visible = false;
    highwayGroup.add(root);

    // 1. Ferris Wheel at (-9.6, 10.6, -5.8)
    const ferrisWheelGroup = new THREE.Group();
    ferrisWheelGroup.position.set(-9.6, 10.6, -5.8);
    ferrisWheelGroup.add(new THREE.Mesh(ferrisSpokeWheelGeo, humanVertexMat));
    const gondolaPivots: THREE.Group[] = [];
    for (let g = 0; g < 10; g++) {
      const ang = (g / 10) * Math.PI * 2;
      const piv = new THREE.Group();
      piv.position.set(Math.cos(ang) * 7.6, Math.sin(ang) * 7.6, 0);
      const col = GONDOLA_HEX[g % GONDOLA_HEX.length];
      const cabGeo = getOrBakeParts(`luna_gondola_${g % 5}`, () => [
        { geo: unitCyl, hex: 0xcbd5e1, pos: [0, -0.35, 0], scale: [0.035, 0.7, 0.035] },
        { geo: unitBox, hex: col, pos: [0, -1.05, 0], scale: [1.18, 0.62, 1.05] },
        { geo: unitBox, hex: 0xe0f2fe, pos: [0, -0.62, 0], scale: [1.12, 0.36, 0.98] },
        { geo: unitCone, hex: col, pos: [0, -0.32, 0], scale: [0.78, 0.28, 0.78] },
      ]);
      piv.add(new THREE.Mesh(cabGeo, humanVertexMat));
      ferrisWheelGroup.add(piv);
      gondolaPivots.push(piv);
    }
    root.add(ferrisWheelGroup);

    // 2. Carousel at (-10.4, 0.44, 8.2)
    const carouselGroup = new THREE.Group();
    carouselGroup.position.set(-10.4, 0.44, 8.2);
    const carouselMounts: THREE.Group[] = [];
    for (let m = 0; m < 8; m++) {
      const ang = (m / 8) * Math.PI * 2;
      const rx = Math.cos(ang) * 3.15;
      const rz = Math.sin(ang) * 3.15;
      const poleMesh = new THREE.Mesh(
        getOrBakeParts('luna_carousel_pole_v1', () => [
          { geo: unitCyl, hex: 0xfacc15, pos: [0, 2.05, 0], scale: [0.045, 4.1, 0.045] },
        ]),
        humanVertexMat
      );
      poleMesh.position.set(rx, 0, rz);
      carouselGroup.add(poleMesh);

      const mountGroup = new THREE.Group();
      mountGroup.position.set(rx, 1.05, rz);
      mountGroup.rotation.y = -ang + Math.PI / 2;
      const mountCol = m % 2 === 0 ? 0xf8fafc : GONDOLA_HEX[m % GONDOLA_HEX.length];
      const horseGeo = getOrBakeParts(`luna_carousel_mount_${m % 5}`, () => [
        // Sculpted carousel horse/steed body, neck, head, saddle & tail
        { geo: unitCapsule, hex: mountCol, pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0], scale: [0.68, 0.92, 0.68] },
        { geo: unitCyl, hex: mountCol, pos: [0, 0.34, 0.34], rot: [0.42, 0, 0], scale: [0.13, 0.48, 0.13] },
        { geo: softSphere, hex: mountCol, pos: [0, 0.52, 0.48], scale: [0.13, 0.13, 0.22] },
        { geo: unitBox, hex: 0xe11d48, pos: [0, 0.18, -0.02], scale: [0.34, 0.08, 0.36] },
        { geo: unitCone, hex: 0xfde047, pos: [0, 0.06, -0.46], rot: [-0.8, 0, 0], scale: [0.09, 0.34, 0.09] },
      ]);
      mountGroup.add(new THREE.Mesh(horseGeo, humanVertexMat));
      if (m % 2 === 0) {
        const rider = createDetailedCharacter({
          kind: m % 4 === 0 ? 'child_girl' : 'child_boy',
          seed: 9100 + pIdx * 31 + m * 7,
          seated: true,
        });
        rider.group.position.set(0, -0.18, -0.04);
        mountGroup.add(rider.group);
      }
      carouselGroup.add(mountGroup);
      carouselMounts.push(mountGroup);
    }
    root.add(carouselGroup);

    // 3. 4 Gliding Автодром Bumper Cars inside (8.6, 0.36, -3.8)
    const bumperCars: THREE.Group[] = [];
    for (let b = 0; b < 4; b++) {
      const bCol = [0xe11d48, 0x06b6d4, 0x84cc16, 0xf59e0b][b];
      const bcGroup = new THREE.Group();
      const bcGeo = getOrBakeParts(`luna_bumper_car_${b}`, () => [
        // Thick rubber bumper skirt + glossy shell + headlights + steering column + collector mast
        { geo: unitBox, hex: 0x090d16, pos: [0, 0.16, 0], scale: [1.34, 0.24, 1.98] },
        { geo: unitBox, hex: bCol, pos: [0, 0.36, -0.05], scale: [1.16, 0.32, 1.72] },
        { geo: softSphere, hex: bCol, pos: [0, 0.42, 0.48], scale: [0.54, 0.24, 0.48] },
        { geo: unitSphere, hex: 0xfef08a, pos: [-0.38, 0.38, 0.84], scale: [0.09, 0.09, 0.06] },
        { geo: unitSphere, hex: 0xfef08a, pos: [0.38, 0.38, 0.84], scale: [0.09, 0.09, 0.06] },
        { geo: unitCyl, hex: 0x94a3b8, pos: [0, 2.15, -0.78], scale: [0.025, 3.8, 0.025] },
      ]);
      bcGroup.add(new THREE.Mesh(bcGeo, humanVertexMat));
      const driver = createDetailedCharacter({
        kind: b % 2 === 0 ? 'female' : 'male',
        seed: 9300 + pIdx * 19 + b * 11,
        seated: true,
      });
      driver.group.position.set(0, 0.05, -0.14);
      bcGroup.add(driver.group);
      root.add(bcGroup);
      bumperCars.push(bcGroup);
    }

    // 4. Cotton Candy Kiosk Vendor & Strolling Visitors (Валерия и Тимофей Захаровы)
    const visitorFigs: ArticulatedHuman[] = [];
    const ccVendor = createDetailedCharacter({
      kind: 'female',
      seed: 9500 + pIdx * 13,
      rightProp: 'cotton_candy',
    });
    ccVendor.group.position.set(9.8, 0.04, 12.25);
    ccVendor.group.rotation.y = 0;
    const lunaMom = AQUAPARK_AND_LUNAPARK_NAMED_GUESTS[3];
    const ccMom = createDetailedCharacter({
      kind: (lunaMom?.appearance.kind ?? 'female') as CharacterKind,
      seed: (lunaMom?.appearance.seed ?? 2804) + pIdx * 17,
      leftProp: (lunaMom?.appearance.leftProp ?? 'handbag') as HandPropKind,
      rightProp: (lunaMom?.appearance.rightProp ?? 'cotton_candy') as HandPropKind,
    });
    ccMom.group.position.set(10.35, 0.04, 13.45);
    ccMom.group.rotation.y = Math.PI - 0.25;
    const ccKid = createDetailedCharacter({
      kind: 'child_girl',
      seed: 9540 + pIdx * 23,
      rightProp: 'cotton_candy',
    });
    ccKid.group.position.set(11.15, 0.04, 13.35);
    ccKid.group.rotation.y = Math.PI + 0.2;
    root.add(ccVendor.group, ccMom.group, ccKid.group);
    visitorFigs.push(ccVendor, ccMom, ccKid);

    amusementParkSlots.push({
      root,
      assignedKey: '',
      ferrisWheelGroup,
      gondolaPivots,
      carouselGroup,
      carouselMounts,
      bumperCars,
      visitorFigs,
    });
  };

  /* ==========================================================================
     5C-2. AQUAPARK & POOL PROMENADE NAMED STAFF + GUESTS (bz === CANAL_BLOCK_Z)
           Lifeguard patrolling North Promenade + Sun-Deck/Slide Guest + Timber Pier Stroller
     ========================================================================== */
  interface AquaparkPromenadeSlot {
    root: THREE.Group;
    assignedBx: number;
    active: boolean;
    figs: ArticulatedHuman[];
  }

  const MAX_AQUAPARK_SLOTS = 2;
  const aquaparkPromenadeSlots: AquaparkPromenadeSlot[] = [];

  const createOneAquaparkPromenadeSlot = (aIdx: number) => {
    const root = new THREE.Group();
    root.visible = false;
    highwayGroup.add(root);

    const figs: ArticulatedHuman[] = [];
    for (let g = 0; g < AQUAPARK_GUESTS_PER_BLOCK; g++) {
      const spec = AQUAPARK_AND_LUNAPARK_NAMED_GUESTS[g];
      const fig = createDetailedCharacter({
        kind: (spec?.appearance.kind ?? 'male') as CharacterKind,
        seed: (spec?.appearance.seed ?? 2801 + g) + aIdx * 29,
        leftProp: (spec?.appearance.leftProp ?? 'none') as HandPropKind,
        rightProp: (spec?.appearance.rightProp ?? 'none') as HandPropKind,
      });
      root.add(fig.group);
      figs.push(fig);
    }

    aquaparkPromenadeSlots.push({
      root,
      assignedBx: Number.NaN,
      active: false,
      figs,
    });
  };

  let streamedIx = Number.NaN;
  let streamedIz = Number.NaN;
  let streamedSlotCount = 0;

  const streamWorldCells = (centerIx: number, centerIz: number) => {
    if (
      centerIx === streamedIx &&
      centerIz === streamedIz &&
      streamedSlotCount === allCellSlots.length
    ) {
      return;
    }
    streamedIx = centerIx;
    streamedIz = centerIz;
    streamedSlotCount = allCellSlots.length;

    for (const [key, slot] of activeCells.entries()) {
      if (
        Math.abs(slot.ix - centerIx) > GRID_RADIUS ||
        Math.abs(slot.iz - centerIz) > GRID_RADIUS
      ) {
        if (slot.roadwork) {
          const rz = slot.roadwork;
          rz.active = false;
          rz.root.visible = false;
          for (const c of rz.cones) c.mesh.visible = false;
          freeRoadworkSlots.push(rz);
          slot.roadwork = null;
        }
        if (slot.gaiCheckpoint) {
          const gz = slot.gaiCheckpoint;
          gz.active = false;
          gz.root.visible = false;
          gz.zoneInfo.active = false;
          gz.zoneInfo.inspectedCarUid = 0;
          gz.zoneInfo.inspectionProgress01 = 0;
          freeGaiSlots.push(gz);
          slot.gaiCheckpoint = null;
        }
        slot.terminalStation.root.visible = false;
        slot.terminalStation.zoneInfo.active = false;
        activeCells.delete(key);
        freeCellSlots.push(slot);
      }
    }

    for (let k = 0; k < CELL_OFFSETS_SORTED.length; k++) {
      if (freeCellSlots.length === 0) break;
      const [dx, dz] = CELL_OFFSETS_SORTED[k];
      const ix = centerIx + dx;
      const iz = centerIz + dz;
      const key = `${ix},${iz}`;
      if (!activeCells.has(key)) {
        const slot = freeCellSlots.pop()!;
        populateWorldCell(slot, ix, iz);
        activeCells.set(key, slot);
      }
    }
    manholeMesh.instanceMatrix.needsUpdate = true;
  };

  /**
   * Progressive Zero-Stutter Background Warmup:
   * Streams sculpted pedestrians, supermarket families, trams, ambulance rescue teams, and 3x3 urban cells without blocking Frame 0!
   */
  const warmUpStep = (maxSlots = 1): boolean => {
    let budget = Math.max(1, maxSlots);

    // 1. Prioritize nearest 2 urban cells + initial trams so Central Avenue immediately has bus stops, parked cars & trams!
    while (allCellSlots.length < Math.min(2, CELL_POOL_COUNT) && budget > 0) {
      const slot = createOneCellSlot(allCellSlots.length);
      allCellSlots.push(slot);
      freeCellSlots.push(slot);
      budget--;
    }

    while (tramVehicles.length < TRAM_COUNT && budget > 0) {
      createOneTramVehicle(tramVehicles.length);
      budget--;
    }

    // 2. Build street pedestrians (memoized partGeoCache + fast template baker)
    let pedBuilt = 0;
    const pedBatchLimit = maxSlots >= 99 ? budget * 24 : Math.max(1, budget * 2);
    while (pedestrians.length < PED_COUNT && budget > 0 && pedBuilt < pedBatchLimit) {
      createOneStreetPedestrian(pedestrians.length);
      pedBuilt++;
    }
    if (pedBuilt > 0) {
      budget = Math.max(0, budget - 1);
    }

    // 3. Build supermarket shoppers & families
    let mktBuilt = 0;
    const mktBatchLimit = maxSlots >= 99 ? budget * 12 : Math.max(1, budget * 2);
    while (supermarketAgents.length < SUPERMARKET_AGENT_COUNT && budget > 0 && mktBuilt < mktBatchLimit) {
      createOneSupermarketAgent(supermarketAgents.length);
      mktBuilt++;
    }
    if (mktBuilt > 0) {
      budget = Math.max(0, budget - 1);
    }

    // 4. Build pooled Paramedic + Stretcher + Ambulance rescue scenes (1 per budget step)
    while (ambulanceScenes.length < MAX_AMBULANCE_SCENES && budget > 0) {
      createOneAmbulanceRescueScene(ambulanceScenes.length);
      budget--;
    }

    // 5. Build pooled Sports Grounds, Playgrounds, Municipal Workers & Terminals
    const actBatchLimit = maxSlots >= 99 ? budget * 12 : 1;
    let actBuilt = 0;
    while (blockActivitySlots.length < ACTIVITY_BUILD_QUEUE.length && budget > 0 && actBuilt < actBatchLimit) {
      createOneBlockActivitySlot(blockActivitySlots.length);
      actBuilt++;
    }
    if (actBuilt > 0) {
      budget = Math.max(0, budget - 1);
    }

    // 5B. Build persistent Homebound Buyers (residents walking to 3D подъезды) + Amusement Park Rigs
    let hbBuilt = 0;
    while (homeboundBuyers.length < HOMEBOUND_BUYER_COUNT && budget > 0 && hbBuilt < budget * 8) {
      createOneHomeboundBuyer(homeboundBuyers.length);
      hbBuilt++;
    }
    if (hbBuilt > 0) {
      budget = Math.max(0, budget - 1);
    }
    while (amusementParkSlots.length < MAX_AMUSEMENT_PARKS && budget > 0) {
      createOneAmusementParkSlot(amusementParkSlots.length);
      budget--;
    }

    while (porchChoreAgents.length < PORCH_CHORE_ROLES.length && budget > 0) {
      createOnePorchChoreAgent(porchChoreAgents.length);
      budget--;
    }
    while (postmanAgents.length < POSTMAN_ROUTE_COUNT && budget > 0) {
      createOnePostmanAgent(postmanAgents.length);
      budget--;
    }
    while (aquaparkPromenadeSlots.length < MAX_AQUAPARK_SLOTS && budget > 0) {
      createOneAquaparkPromenadeSlot(aquaparkPromenadeSlots.length);
      budget--;
    }

    // 6. Build remaining 3x3 urban cells
    while (allCellSlots.length < CELL_POOL_COUNT && budget > 0) {
      const slot = createOneCellSlot(allCellSlots.length);
      allCellSlots.push(slot);
      freeCellSlots.push(slot);
      budget--;
    }

    // 7. Pre-warm GAI checkpoints 1 slot per step so streamWorldCells(0,0) never stalls building all 4 at once
    while (gaiCreatedCount < GAI_POOL_SIZE && budget > 0) {
      const slot = createGaiSlot(gaiCreatedCount++);
      gaiPool.push(slot);
      freeGaiSlots.push(slot);
      budget--;
    }

    const done =
      allCellSlots.length >= CELL_POOL_COUNT &&
      gaiCreatedCount >= GAI_POOL_SIZE &&
      pedestrians.length >= PED_COUNT &&
      supermarketAgents.length >= SUPERMARKET_AGENT_COUNT &&
      ambulanceScenes.length >= MAX_AMBULANCE_SCENES &&
      blockActivitySlots.length >= ACTIVITY_BUILD_QUEUE.length &&
      homeboundBuyers.length >= HOMEBOUND_BUYER_COUNT &&
      amusementParkSlots.length >= MAX_AMUSEMENT_PARKS &&
      porchChoreAgents.length >= PORCH_CHORE_ROLES.length &&
      postmanAgents.length >= POSTMAN_ROUTE_COUNT &&
      aquaparkPromenadeSlots.length >= MAX_AQUAPARK_SLOTS &&
      tramVehicles.length >= TRAM_COUNT;

    if (done && Number.isNaN(streamedIx)) {
      streamWorldCells(0, 0);
    }
    return done;
  };

  /* ==========================================================================
     5D. INSTANCED MEGACITY CROWD ENGINE (1220+ INSTANCED CITIZENS, 60 FPS)
         - 200 Shibuya Scramble Crossing Pedestrians (waves on pedestrian green)
         - 180 Arbat Promenade Pedestrians (3D Busker, 40 audience, 139 strollers)
         - 180 Metro Station Commuters (Emerging from subway stairs & pavilions)
         - 160 Transit Stop Queues (Waiting crowds along bus & tram curbs)
         - 240 Outdoor Cafe Terraces & Park Benches (Seated dining & chatting)
         - 260 Dense Avenue Sidewalk Streamers (Continuous urban street flows)
         Combined with 480 articulated interactive agents = 1700 LIVING CITIZENS!
     ========================================================================== */
  const POSE_STAND = 0;
  const POSE_WALK_A = 1;
  const POSE_WALK_B = 2;
  const POSE_SEATED = 3;
  const POSE_CLAP = 4;
  const POSE_COUNT = 5;
  const PALETTE_COUNT = 4;

  interface CrowdPalette {
    skin: number;
    hair: number;
    top: number;
    bottom: number;
    shoes: number;
  }
  const CROWD_PALETTES: CrowdPalette[] = [
    { skin: 0xfcd34d, hair: 0x3e2723, top: 0xdc2626, bottom: 0x334155, shoes: 0x1e293b },
    { skin: 0xfef3c7, hair: 0xd4a373, top: 0xd97706, bottom: 0x1e293b, shoes: 0x78350f },
    { skin: 0xfce7f3, hair: 0x5c2c16, top: 0x059669, bottom: 0x374151, shoes: 0x64748b },
    { skin: 0xfbd0b0, hair: 0x18181b, top: 0x2563eb, bottom: 0x854d0e, shoes: 0xf1f5f9 },
  ];

  const buildCrowdPoseParts = (pose: number, pal: CrowdPalette): ColoredPartSpec[] => {
    const parts: ColoredPartSpec[] = [];
    const skin = pal.skin;
    const hair = pal.hair;
    const top = pal.top;
    const bottom = pal.bottom;
    const shoes = pal.shoes;

    if (pose === POSE_SEATED) {
      parts.push(
        { geo: unitSphere, hex: skin, pos: [0, 1.32, 0], scale: [0.11, 0.12, 0.11] },
        { geo: softSphere, hex: hair, pos: [0, 1.38, -0.01], scale: [0.12, 0.08, 0.12] },
        { geo: unitCyl, hex: skin, pos: [0, 1.18, 0], scale: [0.05, 0.1, 0.05] },
        { geo: taperCyl82, hex: top, pos: [0, 0.88, 0], scale: [0.22, 0.48, 0.14] },
        { geo: unitBox, hex: top, pos: [0, 1.12, 0], scale: [0.15, 0.04, 0.12] },
        { geo: unitBox, hex: bottom, pos: [0, 0.54, 0], scale: [0.21, 0.14, 0.18] },
        { geo: unitCyl, hex: bottom, pos: [-0.1, 0.5, 0.18], rot: [Math.PI / 2, 0, 0], scale: [0.085, 0.38, 0.085] },
        { geo: unitCyl, hex: bottom, pos: [0.1, 0.5, 0.18], rot: [Math.PI / 2, 0, 0], scale: [0.085, 0.38, 0.085] },
        { geo: unitCyl, hex: bottom, pos: [-0.1, 0.25, 0.36], scale: [0.08, 0.44, 0.08] },
        { geo: unitCyl, hex: bottom, pos: [0.1, 0.25, 0.36], scale: [0.08, 0.44, 0.08] },
        { geo: unitBox, hex: shoes, pos: [-0.1, 0.04, 0.4], scale: [0.09, 0.07, 0.18] },
        { geo: unitBox, hex: shoes, pos: [0.1, 0.04, 0.4], scale: [0.09, 0.07, 0.18] },
        { geo: unitCyl, hex: top, pos: [-0.2, 0.8, 0.14], rot: [0.65, 0, 0], scale: [0.06, 0.44, 0.06] },
        { geo: unitSphere, hex: skin, pos: [-0.16, 0.62, 0.28], scale: [0.04, 0.04, 0.04] },
        { geo: unitCyl, hex: top, pos: [0.2, 0.8, 0.14], rot: [0.65, 0, 0], scale: [0.06, 0.44, 0.06] },
        { geo: unitSphere, hex: skin, pos: [0.16, 0.62, 0.28], scale: [0.04, 0.04, 0.04] }
      );
      return parts;
    }

    parts.push(
      { geo: unitSphere, hex: skin, pos: [0, 1.62, 0], scale: [0.11, 0.12, 0.11] },
      { geo: softSphere, hex: hair, pos: [0, 1.68, -0.01], scale: [0.12, 0.08, 0.12] },
      { geo: unitCyl, hex: skin, pos: [0, 1.48, 0], scale: [0.05, 0.1, 0.05] },
      { geo: taperCyl82, hex: top, pos: [0, 1.18, 0], scale: [0.22, 0.48, 0.14] },
      { geo: unitBox, hex: top, pos: [0, 1.43, 0], scale: [0.15, 0.04, 0.12] },
      { geo: unitBox, hex: bottom, pos: [0, 0.88, 0], scale: [0.21, 0.14, 0.14] }
    );

    if (pose === POSE_STAND) {
      parts.push(
        { geo: unitCyl, hex: top, pos: [-0.22, 1.08, 0], scale: [0.065, 0.5, 0.065] },
        { geo: unitSphere, hex: skin, pos: [-0.22, 0.78, 0], scale: [0.04, 0.05, 0.04] },
        { geo: unitCyl, hex: top, pos: [0.22, 1.08, 0], scale: [0.065, 0.5, 0.065] },
        { geo: unitSphere, hex: skin, pos: [0.22, 0.78, 0], scale: [0.04, 0.05, 0.04] },
        { geo: unitCyl, hex: bottom, pos: [-0.1, 0.48, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [-0.1, 0.05, 0.04], scale: [0.09, 0.08, 0.19] },
        { geo: unitCyl, hex: bottom, pos: [0.1, 0.48, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [0.1, 0.05, 0.04], scale: [0.09, 0.08, 0.19] }
      );
    } else if (pose === POSE_WALK_A) {
      parts.push(
        { geo: unitCyl, hex: top, pos: [-0.22, 1.09, -0.12], rot: [0.35, 0, 0], scale: [0.065, 0.5, 0.065] },
        { geo: unitSphere, hex: skin, pos: [-0.22, 0.82, -0.22], scale: [0.04, 0.05, 0.04] },
        { geo: unitCyl, hex: top, pos: [0.22, 1.09, 0.12], rot: [-0.35, 0, 0], scale: [0.065, 0.5, 0.065] },
        { geo: unitSphere, hex: skin, pos: [0.22, 0.82, 0.22], scale: [0.04, 0.05, 0.04] },
        { geo: unitCyl, hex: bottom, pos: [-0.1, 0.47, 0.16], rot: [-0.35, 0, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [-0.1, 0.05, 0.32], scale: [0.09, 0.08, 0.19] },
        { geo: unitCyl, hex: bottom, pos: [0.1, 0.47, -0.16], rot: [0.35, 0, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [0.1, 0.05, -0.28], scale: [0.09, 0.08, 0.19] }
      );
    } else if (pose === POSE_WALK_B) {
      parts.push(
        { geo: unitCyl, hex: top, pos: [-0.22, 1.09, 0.12], rot: [-0.35, 0, 0], scale: [0.065, 0.5, 0.065] },
        { geo: unitSphere, hex: skin, pos: [-0.22, 0.82, 0.22], scale: [0.04, 0.05, 0.04] },
        { geo: unitCyl, hex: top, pos: [0.22, 1.09, -0.12], rot: [0.35, 0, 0], scale: [0.065, 0.5, 0.065] },
        { geo: unitSphere, hex: skin, pos: [0.22, 0.82, -0.22], scale: [0.04, 0.05, 0.04] },
        { geo: unitCyl, hex: bottom, pos: [-0.1, 0.47, -0.16], rot: [0.35, 0, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [-0.1, 0.05, -0.28], scale: [0.09, 0.08, 0.19] },
        { geo: unitCyl, hex: bottom, pos: [0.1, 0.47, 0.16], rot: [-0.35, 0, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [0.1, 0.05, 0.32], scale: [0.09, 0.08, 0.19] }
      );
    } else if (pose === POSE_CLAP) {
      parts.push(
        { geo: unitCyl, hex: top, pos: [-0.16, 1.25, 0.14], rot: [-0.75, 0.45, 0], scale: [0.065, 0.32, 0.065] },
        { geo: unitCyl, hex: top, pos: [0.16, 1.25, 0.14], rot: [-0.75, -0.45, 0], scale: [0.065, 0.32, 0.065] },
        { geo: unitSphere, hex: skin, pos: [0, 1.28, 0.26], scale: [0.08, 0.06, 0.06] },
        { geo: unitCyl, hex: bottom, pos: [-0.1, 0.48, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [-0.1, 0.05, 0.04], scale: [0.09, 0.08, 0.19] },
        { geo: unitCyl, hex: bottom, pos: [0.1, 0.48, 0], scale: [0.085, 0.72, 0.085] },
        { geo: unitBox, hex: shoes, pos: [0.1, 0.05, 0.04], scale: [0.09, 0.08, 0.19] }
      );
    }
    return parts;
  };

  const MAX_PER_MESH = 240;
  const crowdMeshes: THREE.InstancedMesh[][] = [];
  const crowdActiveCounts: number[][] = [];

  for (let p = 0; p < POSE_COUNT; p++) {
    crowdMeshes[p] = [];
    crowdActiveCounts[p] = [];
    for (let pal = 0; pal < PALETTE_COUNT; pal++) {
      const g = getOrBakeParts(`megacity_crowd_geo_${p}_${pal}`, () =>
        buildCrowdPoseParts(p, CROWD_PALETTES[pal])
      );
      const im = track(new THREE.InstancedMesh(g, humanVertexMat, MAX_PER_MESH));
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = false;
      highwayGroup.add(im);
      crowdMeshes[p].push(im);
      crowdActiveCounts[p].push(0);
    }
  }

  // 3D Arbat Busker Scene Props (Persian rug, case with coins, vintage amp, guitar, busker figure)
  const arbatBuskerGroup = new THREE.Group();
  arbatBuskerGroup.visible = false;
  highwayGroup.add(arbatBuskerGroup);

  const buskerRugGeo = getOrBakeParts('arbat_persian_rug_v2', () => [
    { geo: unitBox, hex: 0x881337, pos: [0, 0.015, 0], scale: [2.6, 0.02, 1.8] },
    { geo: unitBox, hex: 0xfacc15, pos: [0, 0.025, 0], scale: [2.35, 0.01, 1.55] },
    { geo: unitBox, hex: 0x991b1b, pos: [0, 0.03, 0], scale: [2.1, 0.01, 1.3] },
    { geo: unitBox, hex: 0xfde047, pos: [0, 0.035, 0], scale: [0.65, 0.01, 0.45] },
  ]);
  arbatBuskerGroup.add(new THREE.Mesh(buskerRugGeo, humanVertexMat));

  const buskerCaseGeo = getOrBakeParts('arbat_guitar_case_v2', () => [
    { geo: unitBox, hex: 0x18181b, pos: [0.65, 0.04, 0.45], rot: [0, -0.3, 0], scale: [1.2, 0.08, 0.48] },
    { geo: unitBox, hex: 0x581c87, pos: [0.65, 0.065, 0.45], rot: [0, -0.3, 0], scale: [1.14, 0.05, 0.42] },
    { geo: unitCyl, hex: 0xfacc15, pos: [0.45, 0.09, 0.48], scale: [0.035, 0.01, 0.035] },
    { geo: unitCyl, hex: 0xe2e8f0, pos: [0.55, 0.09, 0.42], scale: [0.032, 0.01, 0.032] },
    { geo: unitBox, hex: 0x22c55e, pos: [0.75, 0.09, 0.45], scale: [0.14, 0.005, 0.08] },
    { geo: unitBox, hex: 0x3b82f6, pos: [0.88, 0.09, 0.48], scale: [0.12, 0.005, 0.07] },
  ]);
  arbatBuskerGroup.add(new THREE.Mesh(buskerCaseGeo, humanVertexMat));

  const buskerAmpGeo = getOrBakeParts('arbat_guitar_amp_v3', () => [
    // Left & Right PA Speaker Stacks
    { geo: unitBox, hex: 0x0f172a, pos: [-1.35, 0.32, -0.55], rot: [0, 0.22, 0], scale: [0.64, 0.56, 0.54] },
    { geo: unitBox, hex: 0x18181b, pos: [-1.35, 0.98, -0.55], rot: [0, 0.22, 0], scale: [0.56, 0.78, 0.46] },
    { geo: unitCyl, hex: 0x09090b, pos: [-1.3, 0.32, -0.28], rot: [Math.PI / 2, 0, 0.22], scale: [0.2, 0.03, 0.2] },
    { geo: unitCyl, hex: 0x09090b, pos: [-1.3, 0.84, -0.28], rot: [Math.PI / 2, 0, 0.22], scale: [0.16, 0.03, 0.16] },
    { geo: unitBox, hex: 0x0f172a, pos: [1.35, 0.32, -0.55], rot: [0, -0.22, 0], scale: [0.64, 0.56, 0.54] },
    { geo: unitBox, hex: 0x18181b, pos: [1.35, 0.98, -0.55], rot: [0, -0.22, 0], scale: [0.56, 0.78, 0.46] },
    { geo: unitCyl, hex: 0x09090b, pos: [1.3, 0.32, -0.28], rot: [Math.PI / 2, 0, -0.22], scale: [0.2, 0.03, 0.2] },
    { geo: unitCyl, hex: 0x09090b, pos: [1.3, 0.84, -0.28], rot: [Math.PI / 2, 0, -0.22], scale: [0.16, 0.03, 0.16] },
    // Stage floor monitor wedge + electrical junction box + black 220V floor cables
    { geo: unitBox, hex: 0x18181b, pos: [0.18, 0.14, 0.55], rot: [0.35, 0, 0], scale: [0.52, 0.22, 0.34] },
    { geo: unitBox, hex: 0x334155, pos: [-1.62, 0.45, -1.2], scale: [0.24, 0.34, 0.18] },
    { geo: unitBox, hex: 0xeab308, pos: [-1.62, 0.45, -1.1], scale: [0.16, 0.12, 0.02] },
    { geo: unitCyl, hex: 0x09090b, pos: [-1.62, 0.2, -1.2], scale: [0.025, 0.4, 0.025] },
    { geo: unitBox, hex: 0x09090b, pos: [-1.48, 0.03, -0.88], rot: [0, 0.4, 0], scale: [0.04, 0.025, 0.72] },
    { geo: unitBox, hex: 0x09090b, pos: [0, 0.03, -0.62], scale: [2.72, 0.025, 0.04] },
  ]);
  arbatBuskerGroup.add(new THREE.Mesh(buskerAmpGeo, humanVertexMat));

  const buskerFigGroup = new THREE.Group();
  buskerFigGroup.position.set(0, 0.02, -0.15);
  arbatBuskerGroup.add(buskerFigGroup);

  const buskerBodyMesh = new THREE.Mesh(
    getOrBakeParts('arbat_busker_body_v3', () => [
      { geo: unitSphere, hex: 0xfef3c7, pos: [0, 1.58, 0], scale: [0.11, 0.12, 0.11] },
      { geo: softSphere, hex: 0x451a03, pos: [0, 1.64, -0.01], scale: [0.12, 0.08, 0.12] },
      { geo: taperCyl82, hex: 0x0284c7, pos: [0, 1.15, 0], scale: [0.22, 0.48, 0.14] },
      { geo: unitBox, hex: 0x1e293b, pos: [0, 0.86, 0], scale: [0.21, 0.14, 0.14] },
      { geo: unitCyl, hex: 0x1e293b, pos: [-0.1, 0.46, 0], scale: [0.085, 0.72, 0.085] },
      { geo: unitCyl, hex: 0x1e293b, pos: [0.1, 0.46, 0], scale: [0.085, 0.72, 0.085] },
      { geo: unitBox, hex: 0x78350f, pos: [-0.1, 0.05, 0.04], scale: [0.09, 0.08, 0.19] },
      { geo: unitBox, hex: 0x78350f, pos: [0.1, 0.05, 0.04], scale: [0.09, 0.08, 0.19] },
      // Detailed Spruce Dreadnought Acoustic Guitar
      { geo: unitCyl, hex: 0x7c2d12, pos: [0.04, 1.07, 0.18], rot: [Math.PI / 2, 0.25, -0.32], scale: [0.17, 0.085, 0.21] },
      { geo: unitCyl, hex: 0xeab308, pos: [0.04, 1.07, 0.21], rot: [Math.PI / 2, 0.25, -0.32], scale: [0.155, 0.032, 0.195] },
      { geo: unitCyl, hex: 0xfef3c7, pos: [0.01, 1.12, 0.232], rot: [Math.PI / 2, 0.25, -0.32], scale: [0.068, 0.012, 0.068] },
      { geo: unitCyl, hex: 0x09090b, pos: [0.01, 1.12, 0.238], rot: [Math.PI / 2, 0.25, -0.32], scale: [0.055, 0.014, 0.055] },
      { geo: unitBox, hex: 0x451a03, pos: [-0.17, 1.34, 0.18], rot: [0.2, 0.25, -0.52], scale: [0.05, 0.48, 0.028] },
      { geo: unitBox, hex: 0x18181b, pos: [-0.30, 1.56, 0.16], rot: [0.2, 0.25, -0.52], scale: [0.075, 0.12, 0.028] },
    ]),
    humanVertexMat
  );
  buskerFigGroup.add(buskerBodyMesh);

  const buskerStrumArm = new THREE.Group();
  buskerStrumArm.position.set(0.24, 1.25, 0.05);
  buskerStrumArm.add(
    new THREE.Mesh(
      getOrBakeParts('arbat_busker_arm_v2', () => [
        { geo: unitCyl, hex: 0x0284c7, pos: [0, -0.16, 0.08], rot: [-0.65, 0, 0], scale: [0.06, 0.38, 0.06] },
        { geo: unitSphere, hex: 0xfef3c7, pos: [0, -0.32, 0.16], scale: [0.04, 0.04, 0.04] },
      ]),
      humanVertexMat
    )
  );
  buskerFigGroup.add(buskerStrumArm);

  // Metro Pavilions (A & B) with raised stone plinth & illuminated portal stairs (zero negative-Y ground cutouts!)
  const metroPavilionGeo = getOrBakeParts('metro_entrance_pavilion_v4', () => [
    { geo: unitBox, hex: 0x334155, pos: [0, 0.06, 0], scale: [3.8, 0.44, 7.2] },
    { geo: unitBox, hex: 0x0f172a, pos: [0, 0.14, 0], scale: [2.8, 0.44, 6.2] },
    { geo: unitBox, hex: 0x475569, pos: [0, 0.42, -1.8], scale: [2.7, 0.12, 0.5] },
    { geo: unitBox, hex: 0x334155, pos: [0, 0.34, -0.9], scale: [2.7, 0.12, 0.5] },
    { geo: unitBox, hex: 0x1e293b, pos: [0, 0.26, 0], scale: [2.7, 0.12, 0.5] },
    { geo: unitBox, hex: 0x1e293b, pos: [-1.8, 1.6, 0], scale: [0.12, 3, 7] },
    { geo: unitBox, hex: 0x1e293b, pos: [1.8, 1.6, 0], scale: [0.12, 3, 7] },
    { geo: unitBox, hex: 0x0284c7, pos: [0, 3.15, 0], scale: [3.9, 0.15, 7.2] },
    { geo: unitCyl, hex: 0x475569, pos: [0, 2.2, 3.9], scale: [0.09, 4.4, 0.09] },
    { geo: unitBox, hex: 0xdc2626, pos: [0, 4.1, 3.9], scale: [0.65, 0.65, 0.2] },
    { geo: unitBox, hex: 0xffffff, pos: [0, 4.1, 3.9], scale: [0.45, 0.45, 0.22] },
  ]);

  const metroPavilionA = new THREE.Mesh(metroPavilionGeo, humanVertexMat);
  metroPavilionA.visible = false;
  highwayGroup.add(metroPavilionA);

  const metroPavilionB = new THREE.Mesh(metroPavilionGeo, humanVertexMat);
  metroPavilionB.visible = false;
  highwayGroup.add(metroPavilionB);

  interface MegacityCrowdUnit {
    scene: 'scramble' | 'arbat_audience' | 'arbat_stroll' | 'metro' | 'transit_queue' | 'cafe_seated' | 'avenue';
    paletteIdx: number;
    subIdx: number;
    worldX: number;
    worldZ: number;
    worldY: number;
    headingYaw: number;
    stridePhase: number;
    walkSpeed: number;
    scaredTimer: number;
    dodgeX: number;
    dodgeZ: number;
    seed: number;
  }

  const TOTAL_INSTANCED_CROWD = 0; // Completely disabled all swarming crowd agents per user request
  const crowdUnits: MegacityCrowdUnit[] = [];

  for (let i = 0; i < TOTAL_INSTANCED_CROWD; i++) {
    let scene: MegacityCrowdUnit['scene'] = 'avenue';
    if (i < 200) scene = 'scramble';
    else if (i < 240) scene = 'arbat_audience';
    else if (i < 380) scene = 'arbat_stroll';
    else if (i < 560) scene = 'metro';
    else if (i < 720) scene = 'transit_queue';
    else if (i < 960) scene = 'cafe_seated';
    else scene = 'avenue';

    crowdUnits.push({
      scene,
      paletteIdx: i % PALETTE_COUNT,
      subIdx: i,
      worldX: 0,
      worldZ: 0,
      worldY: SIDEWALK_ELEVATION + 0.02,
      headingYaw: 0,
      stridePhase: (i * 1.37) % (Math.PI * 2),
      walkSpeed: 1.15 + (i % 5) * 0.08,
      scaredTimer: 0,
      dodgeX: 0,
      dodgeZ: 0,
      seed: i,
    });
  }

  const tempCrowdMatrix = new THREE.Matrix4();
  const tempCrowdPos = new THREE.Vector3();
  const tempCrowdQuat = new THREE.Quaternion();
  const tempCrowdScale = new THREE.Vector3(1, 1, 1);
  const tempCrowdEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  const triggerCrowdHornScatter = (px: number, pz: number) => {
    for (let i = 0; i < crowdUnits.length; i++) {
      const u = crowdUnits[i];
      const dx = u.worldX - px;
      const dz = u.worldZ - pz;
      const dist = Math.hypot(dx, dz);
      if (dist < 40) {
        u.scaredTimer = 2.8;
        const inv = 1 / Math.max(0.2, dist);
        const candDx = dx * inv * 2.8;
        const candDz = dz * inv * 2.8;
        // Never scatter pedestrians off the sidewalk onto asphalt roadways
        if (!isPointOnAsphalt(u.worldX + candDx * 0.35, u.worldZ + candDz * 0.35)) {
          u.dodgeX = candDx;
          u.dodgeZ = candDz;
        } else {
          u.dodgeX = 0;
          u.dodgeZ = 0;
        }
      }
    }
  };

  const triggerHornReaction = (playerX: number, playerZ: number) => {
    for (let i = 0; i < pedestrians.length; i++) {
      const p = pedestrians[i];
      if (p.role !== 'sidewalk') continue;
      const d = Math.hypot(p.worldX - playerX, p.worldZ - playerZ);
      if (d < 36) {
        // Always step INWARD onto sidewalk (away from asphalt), never into vehicle lanes
        p.dodgeLatOffset = THREE.MathUtils.clamp(p.dodgeLatOffset + 1.15, 0, 1.55);
      }
    }
    triggerCrowdHornScatter(playerX, playerZ);
  };

  const updateMegacityCrowd = (
    playerX: number,
    playerZ: number,
    centerIx: number,
    centerIz: number,
    elapsedSec: number,
    dt: number
  ) => {
    // 1. Arbat Busker Scene Position & Animation (placed inside block's car-free central park plaza away from roads!)
    const arbatX = (centerIx + 0.5) * CITY_BLOCK_PITCH;
    const arbatZ = (centerIz + 0.5) * CITY_BLOCK_PITCH + 17.5;
    arbatBuskerGroup.position.set(arbatX, SIDEWALK_ELEVATION + 0.02, arbatZ);
    const dArbat = Math.hypot(arbatX - playerX, arbatZ - playerZ);
    arbatBuskerGroup.visible = dArbat < 220;
    if (arbatBuskerGroup.visible) {
      buskerStrumArm.rotation.x = -0.45 + Math.sin(elapsedSec * 11) * 0.22;
      buskerFigGroup.rotation.y = Math.PI;
    }

    // 2. Metro Entrance Pavilions Position & Visibility
    const metroAx = centerIx * CITY_BLOCK_PITCH - 24.0;
    const metroAz = centerIz * CITY_BLOCK_PITCH + 52.0;
    metroPavilionA.position.set(metroAx, SIDEWALK_ELEVATION + 0.02, metroAz);
    metroPavilionA.visible = Math.hypot(metroAx - playerX, metroAz - playerZ) < 240;

    const metroBx = centerIx * CITY_BLOCK_PITCH + 24.0;
    const metroBz = centerIz * CITY_BLOCK_PITCH - 52.0;
    metroPavilionB.position.set(metroBx, SIDEWALK_ELEVATION + 0.02, metroBz);
    metroPavilionB.visible = Math.hypot(metroBx - playerX, metroBz - playerZ) < 240;

    // Reset active mesh counters
    for (let p = 0; p < POSE_COUNT; p++) {
      for (let pal = 0; pal < PALETTE_COUNT; pal++) {
        crowdActiveCounts[p][pal] = 0;
      }
    }

    // 3. Update all 1220 crowd agents across 6 mass clusters
    for (let i = 0; i < TOTAL_INSTANCED_CROWD; i++) {
      const u = crowdUnits[i];
      let pose = POSE_STAND;

      if (u.scene === 'scramble') {
        // Strict Orthogonal Crosswalk Crowd (no diagonal crossings; aligned strictly on painted zebra stripes ±15.1..17.3m)
        const interIdx = Math.floor(i / 50);
        const inInterIdx = i % 50;
        const ix = centerIx + (interIdx % 2 === 0 ? 0 : 1);
        const iz = centerIz + (Math.floor(interIdx / 2) === 0 ? 0 : 1);
        const cx = ix * CITY_BLOCK_PITCH;
        const cz = iz * CITY_BLOCK_PITCH;

        const nsSignal = getIntersectionLightState(ix, iz, 'ns', elapsedSec);
        const ewSignal = getIntersectionLightState(ix, iz, 'ew', elapsedSec);
        const nsRemRed = getIntersectionRedTimeRemaining(ix, iz, 'ns', elapsedSec);
        const ewRemRed = getIntersectionRedTimeRemaining(ix, iz, 'ew', elapsedSec);
        const nsRedProg = nsSignal === 'red' ? THREE.MathUtils.clamp((10.0 - nsRemRed) / 8.8, 0, 1) : 0;
        const ewRedProg = ewSignal === 'red' ? THREE.MathUtils.clamp((10.0 - ewRemRed) / 8.8, 0, 1) : 0;

        if (inInterIdx < 13) {
          // North zebra crossing (NS avenue red -> cross X along cz - 16.2)
          const subIdx = inInterIdx;
          const canCross = nsSignal === 'red';
          const f = (subIdx / 12) * 2 - 1;
          const zebraZ = cz - 15.1 - (subIdx % 4) * 0.68;
          const stagger = (subIdx % 4) * 0.08;
          const rawProg = THREE.MathUtils.clamp((nsRedProg - stagger) / (1 - stagger * 0.8), 0, 1);
          const crossDir = subIdx % 2 === 0 ? 1 : -1;
          const curbSide = crossDir > 0 ? -15.9 - (subIdx % 3) * 0.45 : 15.9 + (subIdx % 3) * 0.45;
          u.worldX = canCross ? cx + crossDir * (rawProg * 31.6 - 15.8) : cx + (subIdx % 2 === 0 ? -1 : 1) * Math.abs(curbSide);
          u.worldZ = zebraZ + (canCross ? 0 : f * 0.28);
          u.worldY = Math.abs(u.worldX - cx) > 14.3 ? SIDEWALK_ELEVATION + 0.02 : 0.02;
          u.headingYaw = crossDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          if (canCross && rawProg > 0 && rawProg < 1) {
            u.stridePhase += dt * PED_CROSSWALK_SPEED_MPS * 4.4;
            pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
          }
        } else if (inInterIdx < 25) {
          // South zebra crossing (NS avenue red -> cross X along cz + 16.2)
          const subIdx = inInterIdx - 13;
          const canCross = nsSignal === 'red';
          const f = (subIdx / 11) * 2 - 1;
          const zebraZ = cz + 15.1 + (subIdx % 4) * 0.68;
          const stagger = (subIdx % 4) * 0.08;
          const rawProg = THREE.MathUtils.clamp((nsRedProg - stagger) / (1 - stagger * 0.8), 0, 1);
          const crossDir = subIdx % 2 === 0 ? 1 : -1;
          const curbSide = crossDir > 0 ? -15.9 - (subIdx % 3) * 0.45 : 15.9 + (subIdx % 3) * 0.45;
          u.worldX = canCross ? cx + crossDir * (rawProg * 31.6 - 15.8) : cx + (subIdx % 2 === 0 ? -1 : 1) * Math.abs(curbSide);
          u.worldZ = zebraZ + (canCross ? 0 : f * 0.28);
          u.worldY = Math.abs(u.worldX - cx) > 14.3 ? SIDEWALK_ELEVATION + 0.02 : 0.02;
          u.headingYaw = crossDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          if (canCross && rawProg > 0 && rawProg < 1) {
            u.stridePhase += dt * PED_CROSSWALK_SPEED_MPS * 4.4;
            pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
          }
        } else if (inInterIdx < 38) {
          // East zebra crossing (EW street red -> cross Z along cx + 16.2)
          const subIdx = inInterIdx - 25;
          const canCross = ewSignal === 'red';
          const f = (subIdx / 12) * 2 - 1;
          const zebraX = cx + 15.1 + (subIdx % 4) * 0.68;
          const stagger = (subIdx % 4) * 0.08;
          const rawProg = THREE.MathUtils.clamp((ewRedProg - stagger) / (1 - stagger * 0.8), 0, 1);
          const crossDir = subIdx % 2 === 0 ? 1 : -1;
          const curbSide = crossDir > 0 ? -15.9 - (subIdx % 3) * 0.45 : 15.9 + (subIdx % 3) * 0.45;
          u.worldX = zebraX + (canCross ? 0 : f * 0.28);
          u.worldZ = canCross ? cz + crossDir * (rawProg * 31.6 - 15.8) : cz + (subIdx % 2 === 0 ? -1 : 1) * Math.abs(curbSide);
          u.worldY = Math.abs(u.worldZ - cz) > 14.3 ? SIDEWALK_ELEVATION + 0.02 : 0.02;
          u.headingYaw = crossDir > 0 ? 0 : Math.PI;
          if (canCross && rawProg > 0 && rawProg < 1) {
            u.stridePhase += dt * PED_CROSSWALK_SPEED_MPS * 4.4;
            pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
          }
        } else {
          // West zebra crossing (EW street red -> cross Z along cx - 16.2)
          const subIdx = inInterIdx - 38;
          const canCross = ewSignal === 'red';
          const f = (subIdx / 11) * 2 - 1;
          const zebraX = cx - 15.1 - (subIdx % 4) * 0.68;
          const stagger = (subIdx % 4) * 0.08;
          const rawProg = THREE.MathUtils.clamp((ewRedProg - stagger) / (1 - stagger * 0.8), 0, 1);
          const crossDir = subIdx % 2 === 0 ? 1 : -1;
          const curbSide = crossDir > 0 ? -15.9 - (subIdx % 3) * 0.45 : 15.9 + (subIdx % 3) * 0.45;
          u.worldX = zebraX + (canCross ? 0 : f * 0.28);
          u.worldZ = canCross ? cz + crossDir * (rawProg * 31.6 - 15.8) : cz + (subIdx % 2 === 0 ? -1 : 1) * Math.abs(curbSide);
          u.worldY = Math.abs(u.worldZ - cz) > 14.3 ? SIDEWALK_ELEVATION + 0.02 : 0.02;
          u.headingYaw = crossDir > 0 ? 0 : Math.PI;
          if (canCross && rawProg > 0 && rawProg < 1) {
            u.stridePhase += dt * PED_CROSSWALK_SPEED_MPS * 4.4;
            pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
          }
        }
      } else if (u.scene === 'arbat_audience') {
        // 40 Audience spectators inside central park esplanade facing South toward Arbat Busker
        const specIdx = i - 200;
        const ang = -Math.PI * 0.65 + (specIdx / 39) * Math.PI * 1.3;
        const dist = 3.2 + (specIdx % 4) * 0.72;
        u.worldX = arbatX + Math.sin(ang) * dist;
        u.worldZ = arbatZ - Math.cos(ang) * dist;
        u.worldY = SIDEWALK_ELEVATION + 0.02;
        u.headingYaw = Math.atan2(arbatX - u.worldX, arbatZ - u.worldZ);
        const isClap = (elapsedSec * 4.2 + u.seed * 0.7) % 2.0 < 1.15;
        pose = isClap ? POSE_CLAP : POSE_STAND;
      } else if (u.scene === 'arbat_stroll') {
        // 140 Central Park Square promenade walkers patrolling inside car-free inner plaza perimeter (±15.5m around block center)
        const stIdx = i - 240;
        const parkCX = (centerIx + 0.5) * CITY_BLOCK_PITCH;
        const parkCZ = (centerIz + 0.5) * CITY_BLOCK_PITCH;
        const rLoop = 14.5 + (stIdx % 4) * 1.4;
        const dir = stIdx % 2 === 0 ? 1 : -1;
        const theta = ((elapsedSec * u.walkSpeed * dir * 0.06 + stIdx * 0.19) % (Math.PI * 2));
        u.worldX = parkCX + Math.cos(theta) * rLoop;
        u.worldZ = parkCZ + Math.sin(theta) * rLoop;
        u.worldY = SIDEWALK_ELEVATION + 0.02;
        u.headingYaw = Math.atan2(-Math.sin(theta) * dir, Math.cos(theta) * dir);
        u.stridePhase += dt * u.walkSpeed * 5.2;
        pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
      } else if (u.scene === 'metro') {
        // 180 Metro Station Commuters (90 per pavilion)
        const mStation = i < 470 ? 0 : 1;
        const mIdx = i < 470 ? i - 380 : i - 470;
        const mx = mStation === 0 ? metroAx : metroBx;
        const mz = mStation === 0 ? metroAz : metroBz;

        if (mIdx < 28) {
          // Emerging from stairs upward
          const prog = ((elapsedSec * u.walkSpeed * 0.18 + mIdx * 0.08) % 1 + 1) % 1;
          const stairAlong = (prog - 0.5) * 6.2;
          u.worldX = mx + ((mIdx % 3) - 1) * 0.65;
          u.worldZ = mz + stairAlong;
          u.worldY = THREE.MathUtils.lerp(-0.35, SIDEWALK_ELEVATION + 0.02, prog);
          u.headingYaw = 0;
          u.stridePhase += dt * u.walkSpeed * 5.2;
          pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
        } else if (mIdx < 68) {
          // Streaming out down sidewalk
          const dir = mIdx % 2 === 0 ? 1 : -1;
          const prog = ((elapsedSec * u.walkSpeed * 0.08 * dir + mIdx * 0.11) % 1 + 1) % 1;
          const along = (prog - 0.5) * 48;
          u.worldX = mx + ((mIdx % 4) - 1.5) * 1.1;
          u.worldZ = mz + along;
          u.worldY = SIDEWALK_ELEVATION + 0.02;
          u.headingYaw = dir > 0 ? 0 : Math.PI;
          u.stridePhase += dt * u.walkSpeed * 5.2;
          pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
        } else {
          // Waiting / checking phone near pavilion canopy
          const fanAng = ((mIdx - 68) / 22) * Math.PI * 2;
          u.worldX = mx + Math.cos(fanAng) * 3.2;
          u.worldZ = mz + Math.sin(fanAng) * 3.2;
          u.worldY = SIDEWALK_ELEVATION + 0.02;
          u.headingYaw = fanAng + Math.PI / 2;
          pose = POSE_STAND;
        }
      } else if (u.scene === 'transit_queue') {
        // 160 Waiting commuters standing at 8 transit shelters (zero midair sitters)
        const stopIdx = Math.floor((i - 560) / 20);
        const qIdx = (i - 560) % 20;
        const sGridX = centerIx + (stopIdx % 2 === 0 ? -1 : 1);
        const sGridZ = centerIz + (Math.floor(stopIdx / 2) % 2 === 0 ? -1 : 1);
        const isNs = stopIdx >= 4;

        if (isNs) {
          u.worldX = sGridX * CITY_BLOCK_PITCH + 18.4;
          u.worldZ = sGridZ * CITY_BLOCK_PITCH + (qIdx - 10) * 0.78;
          u.headingYaw = 0;
        } else {
          u.worldX = sGridX * CITY_BLOCK_PITCH + (qIdx - 10) * 0.78;
          u.worldZ = sGridZ * CITY_BLOCK_PITCH + 18.4;
          u.headingYaw = Math.PI / 2;
        }
        u.worldY = queryCitySurface(u.worldX, u.worldZ, 0).groundY + 0.02;
        pose = POSE_STAND;
      } else if (u.scene === 'cafe_seated') {
        // 240 walking park/promenade pedestrians (replaces legacy ungrounded sitters)
        const parkIdx = i - 720;
        const parkCX = (centerIx + 0.5) * CITY_BLOCK_PITCH;
        const parkCZ = (centerIz + 0.5) * CITY_BLOCK_PITCH;
        const rPath = 13.8 + (parkIdx % 4) * 1.1;
        const dir = parkIdx % 2 === 0 ? 1 : -1;
        const theta = (elapsedSec * u.walkSpeed * dir * 0.05 + parkIdx * 0.23) % (Math.PI * 2);
        u.worldX = parkCX + Math.cos(theta) * rPath;
        u.worldZ = parkCZ + Math.sin(theta) * rPath;
        u.worldY = queryCitySurface(u.worldX, u.worldZ, 0).groundY + 0.02;
        u.headingYaw = Math.atan2(-Math.sin(theta) * dir, Math.cos(theta) * dir);
        u.stridePhase += dt * u.walkSpeed * 5.2;
        pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
      } else {
        // 260 Dense avenue sidewalk streamers (strictly stay on sidewalk, stop at curb on non-red lights, cross ONLY inside zebra band ±15.2..17.2m)
        const avIdx = i - 960;
        const isNs = avIdx % 2 === 0;
        const laneSign = (avIdx % 4 < 2) ? 1 : -1;
        const dir = (avIdx % 8 < 4) ? 1 : -1;
        const span = CITY_BLOCK_PITCH * 2.2;
        const t = ((elapsedSec * u.walkSpeed * dir * 0.05 + avIdx * 0.08) % 1 + 1) % 1;
        const along = (t - 0.5) * span;
        let standingAtRed = false;

        if (isNs) {
          const zRaw = centerIz * CITY_BLOCK_PITCH + along;
          const crossIz = Math.round(zRaw / CITY_BLOCK_PITCH);
          const interZ = crossIz * CITY_BLOCK_PITCH;
          let zW = zRaw;
          if (Math.abs(zRaw - interZ) < 16.0) {
            const ewSig = getIntersectionLightState(centerIx, crossIz, 'ew', elapsedSec);
            const ewRem = getIntersectionRedTimeRemaining(centerIx, crossIz, 'ew', elapsedSec);
            if (ewSig !== 'red' || ewRem < 2.2) {
              const waitSide = dir > 0 ? -1 : 1;
              zW = interZ + waitSide * (16.1 + (avIdx % 3) * 0.42);
              standingAtRed = true;
            }
          }
          const nearCrossZ = Math.abs(zW - interZ);
          const lat = nearCrossZ < 20 ? 15.3 + (avIdx % 3) * 0.62 : 17.85 + (avIdx % 3) * 0.65;
          u.worldX = evalNsRoadAtZ(centerIx, zW).centerX + laneSign * lat;
          u.worldZ = zW;
          u.headingYaw = dir > 0 ? 0 : Math.PI;
          u.worldY = nearCrossZ < 14.3 ? 0.02 : SIDEWALK_ELEVATION + 0.02;
        } else {
          const xRaw = centerIx * CITY_BLOCK_PITCH + along;
          const crossIx = Math.round(xRaw / CITY_BLOCK_PITCH);
          const interX = crossIx * CITY_BLOCK_PITCH;
          let xW = xRaw;
          if (Math.abs(xRaw - interX) < 16.0) {
            const nsSig = getIntersectionLightState(crossIx, centerIz, 'ns', elapsedSec);
            const nsRem = getIntersectionRedTimeRemaining(crossIx, centerIz, 'ns', elapsedSec);
            if (nsSig !== 'red' || nsRem < 2.2) {
              const waitSide = dir > 0 ? -1 : 1;
              xW = interX + waitSide * (16.1 + (avIdx % 3) * 0.42);
              standingAtRed = true;
            }
          }
          const nearCrossX = Math.abs(xW - interX);
          const lat = nearCrossX < 20 ? 15.3 + (avIdx % 3) * 0.62 : 17.85 + (avIdx % 3) * 0.65;
          u.worldX = xW;
          u.worldZ = evalEwRoadAtX(centerIz, xW).centerZ + laneSign * lat;
          u.headingYaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          u.worldY = nearCrossX < 14.3 ? 0.02 : SIDEWALK_ELEVATION + 0.02;
        }
        if (!standingAtRed) {
          u.stridePhase += dt * u.walkSpeed * 5.2;
          pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
        } else {
          pose = POSE_STAND;
        }
      }

      const prevCrowdX = u.worldX;
      const prevCrowdZ = u.worldZ;
      const crowdWasOnAsphalt = isPointOnAsphalt(prevCrowdX, prevCrowdZ);

      // Proximity parting: naturally step aside on sidewalk (NEVER step off curb into vehicle lanes!)
      const dx = u.worldX - playerX;
      const dz = u.worldZ - playerZ;
      const distToBike = Math.hypot(dx, dz);
      if (distToBike < 5.8) {
        const push = (5.8 - distToBike) / 5.8;
        const inv = 1 / Math.max(0.1, distToBike);
        const candX = u.worldX + dx * inv * push * 3.8 * dt;
        const candZ = u.worldZ + dz * inv * push * 3.8 * dt;
        if (crowdWasOnAsphalt || !isPointOnAsphalt(candX, candZ)) {
          u.worldX = candX;
          u.worldZ = candZ;
        }
      }

      // Horn honk scatter reaction (strictly kept off vehicle asphalt)
      if (u.scaredTimer > 0) {
        u.scaredTimer -= dt;
        const candX = u.worldX + u.dodgeX * dt * 2.4;
        const candZ = u.worldZ + u.dodgeZ * dt * 2.4;
        if (crowdWasOnAsphalt || !isPointOnAsphalt(candX, candZ)) {
          u.worldX = candX;
          u.worldZ = candZ;
        }
        u.dodgeX *= Math.exp(-dt * 3.2);
        u.dodgeZ *= Math.exp(-dt * 3.2);
        u.stridePhase += dt * 14.0;
        if (pose !== POSE_SEATED) {
          pose = Math.sin(u.stridePhase) > 0 ? POSE_WALK_A : POSE_WALK_B;
        }
      }

      clampPedestrianToSidewalkOrZebra(u.worldX, u.worldZ, _pedSafeOut);
      if (!crowdWasOnAsphalt && isPointOnAsphalt(_pedSafeOut[0], _pedSafeOut[1])) {
        u.worldX = prevCrowdX;
        u.worldZ = prevCrowdZ;
      } else {
        u.worldX = _pedSafeOut[0];
        u.worldZ = _pedSafeOut[1];
      }

      // Physics collision registration near bike
      if (distToBike < 22.0) {
        recordHumanCollider(u.worldX, u.worldZ, playerX, playerZ, 0.38);
      }

      // Write transformation matrix into corresponding InstancedMesh
      if (distToBike < 250) {
        const pal = u.paletteIdx;
        const count = crowdActiveCounts[pose][pal];
        if (count < MAX_PER_MESH) {
          tempCrowdPos.set(u.worldX, u.worldY, u.worldZ);
          tempCrowdEuler.set(0, u.headingYaw, 0);
          tempCrowdQuat.setFromEuler(tempCrowdEuler);
          tempCrowdMatrix.compose(tempCrowdPos, tempCrowdQuat, tempCrowdScale);
          crowdMeshes[pose][pal].setMatrixAt(count, tempCrowdMatrix);
          crowdActiveCounts[pose][pal]++;
        }
      }
    }

    // Flush active instance count to GPU
    for (let p = 0; p < POSE_COUNT; p++) {
      for (let pal = 0; pal < PALETTE_COUNT; pal++) {
        const im = crowdMeshes[p][pal];
        im.count = crowdActiveCounts[p][pal];
        im.visible = im.count > 0;
        if (im.count > 0) {
          im.instanceMatrix.needsUpdate = true;
        }
      }
    }
  };

  /* ==========================================================================
     6. INTERACTIVE 3D PIZZA PROFESSION CUTSCENE CONTROLLER
        - Branded CanvasTexture 3D boxes & thermal bags per pizzeria (Napoli/Roma/Milano/Tokyo)
        - Slow-walking uniformed waiter exiting pizzeria & handing pizza to rider
        - Unique residential client exiting подъезд stairs, receiving box with gratitude speech,
          climbing back up, dialing glowing ДОМОФОН chime, and entering steel door
     ========================================================================== */
  const createPizzaBrandPackTexture = (brand: PizzeriaId): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    if (brand === 'napoli') {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 0, 256, 36);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 220, 256, 36);
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 46, 228, 164);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(128, 108, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(114, 92);
      ctx.lineTo(148, 110);
      ctx.lineTo(116, 126);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7c2d12';
      ctx.textAlign = 'center';
      ctx.font = '900 30px sans-serif';
      ctx.fillText('NAPOLI', 128, 174);
      ctx.font = '700 14px sans-serif';
      ctx.fillText('ПЕЧЬ-ПИЦЦЕРИЯ', 128, 198);
    } else if (brand === 'roma') {
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.strokeRect(12, 12, 232, 232);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(128, 106, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(92, 106);
      ctx.lineTo(164, 106);
      ctx.moveTo(128, 70);
      ctx.lineTo(128, 142);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.font = '900 32px sans-serif';
      ctx.fillText('ROMA 24/7', 128, 178);
      ctx.font = '700 14px sans-serif';
      ctx.fillText('PIZZERIA CLASSICA', 128, 202);
    } else if (brand === 'milano') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, 256, 52);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(0, 52, 256, 10);
      ctx.beginPath();
      ctx.arc(128, 126, 36, 0, Math.PI * 2);
      ctx.fillStyle = '#0c4a6e';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#22d3ee';
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(110, 114);
      ctx.lineTo(152, 124);
      ctx.lineTo(114, 142);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '900 26px sans-serif';
      ctx.fillText('MILANO', 128, 198);
      ctx.fillStyle = '#67e8f9';
      ctx.font = '800 15px sans-serif';
      ctx.fillText('EXPRESS DELIVERY', 128, 222);
    } else {
      ctx.fillStyle = '#11071f';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, 228, 228);
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(128, 60);
      ctx.lineTo(166, 132);
      ctx.lineTo(90, 132);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.textAlign = 'center';
      ctx.font = '900 30px sans-serif';
      ctx.fillText('TOKYO', 128, 178);
      ctx.fillStyle = '#f472b6';
      ctx.font = '800 16px sans-serif';
      ctx.fillText('CYBER SLICE', 128, 204);
    }

    const tex = track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const packVisualsByBrand = new Map<PizzeriaId, THREE.Group>();
  const getPizzaPackageGroup = (brand: PizzeriaId): THREE.Group => {
    const existing = packVisualsByBrand.get(brand);
    if (existing) return existing;

    const grp = new THREE.Group();
    const lidTex = createPizzaBrandPackTexture(brand);
    const sideHex =
      brand === 'napoli'
        ? 0xf3e5c8
        : brand === 'roma'
          ? 0x7f1d1d
          : brand === 'milano'
            ? 0x0f172a
            : 0x1e0b36;
    const trimHex =
      brand === 'napoli'
        ? 0xdc2626
        : brand === 'roma'
          ? 0xfacc15
          : brand === 'milano'
            ? 0x22d3ee
            : 0xf59e0b;

    const topMat = track(
      new THREE.MeshStandardMaterial({
        map: lidTex,
        roughness: 0.48,
        metalness: 0.08,
      })
    );
    const sideMat = track(
      new THREE.MeshStandardMaterial({
        color: sideHex,
        roughness: 0.62,
        metalness: 0.06,
      })
    );
    const trimMat = track(
      new THREE.MeshStandardMaterial({
        color: trimHex,
        roughness: 0.42,
        metalness: 0.16,
      })
    );

    if (brand === 'milano') {
      // Milano Express thermal delivery bag + glowing cyan front flap + sturdy straps
      const bagGeo = track(new THREE.BoxGeometry(0.36, 0.34, 0.28));
      const bagMesh = new THREE.Mesh(bagGeo, [sideMat, sideMat, trimMat, sideMat, topMat, sideMat]);
      bagMesh.position.set(0, 0.02, 0);
      grp.add(bagMesh);
      const handleGeo = track(new THREE.TorusGeometry(0.085, 0.015, 6, 12, Math.PI));
      const handleMesh = new THREE.Mesh(handleGeo, trimMat);
      handleMesh.position.set(0, 0.19, 0);
      grp.add(handleMesh);
    } else {
      // Twin stacked branded pizza boxes with top logo lid cleanly legible!
      const boxGeo = track(new THREE.BoxGeometry(0.44, 0.075, 0.44));
      const botBox = new THREE.Mesh(boxGeo, [sideMat, sideMat, trimMat, sideMat, sideMat, sideMat]);
      botBox.position.set(0, -0.04, 0);
      const topBox = new THREE.Mesh(boxGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      topBox.position.set(0, 0.038, 0);
      const ribbonGeo = track(new THREE.BoxGeometry(0.45, 0.018, 0.04));
      const ribbon = new THREE.Mesh(ribbonGeo, trimMat);
      ribbon.position.set(0, 0.078, 0);
      grp.add(botBox, topBox, ribbon);
    }

    grp.visible = false;
    packVisualsByBrand.set(brand, grp);
    return grp;
  };

  const waiterCache = new Map<PizzeriaId, ArticulatedHuman>();
  const getWaiterFigure = (brand: PizzeriaId): ArticulatedHuman => {
    const cached = waiterCache.get(brand);
    if (cached) return cached;

    const apronHex =
      brand === 'napoli'
        ? 0x15803d
        : brand === 'roma'
          ? 0x991b1b
          : brand === 'milano'
            ? 0x0284c7
            : 0x6d28d9;
    const capTrim =
      brand === 'napoli'
        ? 0xfacc15
        : brand === 'roma'
          ? 0xfacc15
          : brand === 'milano'
            ? 0x22d3ee
            : 0xf59e0b;

    const seed = brand === 'napoli' ? 4102 : brand === 'roma' ? 4109 : brand === 'milano' ? 4116 : 4123;
    const fig = createDetailedCharacter({
      kind: 'male',
      seed,
      leftProp: 'none',
      rightProp: 'none',
    });

    // Crisp pizzeria apron & chest emblem + visor cap on waiter
    const apronMat = track(
      new THREE.MeshStandardMaterial({ color: apronHex, roughness: 0.65, metalness: 0.05 })
    );
    const trimMat = track(
      new THREE.MeshStandardMaterial({ color: capTrim, roughness: 0.4, metalness: 0.12 })
    );
    const apronBib = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.44, 0.04)), apronMat);
    apronBib.position.set(0, 1.03, 0.115);
    const apronStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.244, 0.045, 0.044)), trimMat);
    apronStripe.position.set(0, 1.15, 0.118);
    const capCrown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.104, 0.108, 0.072, 14)), apronMat);
    capCrown.position.set(0, 0.088, -0.004);
    const capVisor = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.014, 0.095)), trimMat);
    capVisor.position.set(0, 0.056, 0.088);
    fig.group.add(apronBib, apronStripe);
    fig.headGroup.add(capCrown, capVisor);

    fig.group.visible = false;
    waiterCache.set(brand, fig);
    return fig;
  };

  const pizzaCutsceneRoot = new THREE.Group();
  pizzaCutsceneRoot.visible = false;
  highwayGroup.add(pizzaCutsceneRoot);

  /* ==========================================================================
     6B. ANIMATED ENTRANCE DOORS (4 Pizzeria Sliding Glass Double-Doors +
         24 Pooled Residential Hinged Steel Подъезд Doors)
     ========================================================================== */
  const doorGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x1e293b,
      emissiveIntensity: 0.25,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.68,
    })
  );
  const doorFrameDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.45, metalness: 0.55 })
  );
  const doorChromeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 })
  );
  const resSteelDoorMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.48 })
  );
  const resDoorVisorMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );

  // Shared leaf geometries for crisp low-draw-call animation
  const pizzeriaGlassGeo = track(new THREE.BoxGeometry(1.02, 2.72, 0.04));
  const pizzeriaStileVertGeo = track(new THREE.BoxGeometry(0.08, 2.86, 0.07));
  const pizzeriaStileHorizGeo = track(new THREE.BoxGeometry(1.14, 0.1, 0.07));
  const pizzeriaHandleGeo = track(new THREE.BoxGeometry(0.05, 1.15, 0.06));
  const resDoorLeafGeo = track(new THREE.BoxGeometry(1.1, 2.22, 0.06));
  const resDoorWindowGeo = track(new THREE.BoxGeometry(0.24, 0.42, 0.072));
  const resDoorHandleGeo = track(new THREE.BoxGeometry(0.05, 0.26, 0.09));

  const buildSlidingGlassLeaf = (isLeft: boolean): THREE.Group => {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(pizzeriaGlassGeo, doorGlassMat);
    glass.position.set(0, 1.44, 0);
    const outerStile = new THREE.Mesh(pizzeriaStileVertGeo, doorFrameDarkMat);
    outerStile.position.set(isLeft ? -0.53 : 0.53, 1.44, 0);
    const innerStile = new THREE.Mesh(pizzeriaStileVertGeo, doorFrameDarkMat);
    innerStile.position.set(isLeft ? 0.53 : -0.53, 1.44, 0);
    const topRail = new THREE.Mesh(pizzeriaStileHorizGeo, doorFrameDarkMat);
    topRail.position.set(0, 2.84, 0);
    const botRail = new THREE.Mesh(pizzeriaStileHorizGeo, doorFrameDarkMat);
    botRail.position.set(0, 0.06, 0);
    const handle = new THREE.Mesh(pizzeriaHandleGeo, doorChromeMat);
    handle.position.set(isLeft ? 0.38 : -0.38, 1.32, 0.055);
    g.add(glass, outerStile, innerStile, topRail, botRail, handle);
    return g;
  };

  interface PizzeriaDoorRig {
    id: PizzeriaId;
    doorWorldX: number;
    doorWorldZ: number;
    root: THREE.Group;
    leftLeaf: THREE.Group;
    rightLeaf: THREE.Group;
    openFrac: number;
  }

  const pizzeriaDoorRigs: PizzeriaDoorRig[] = PIZZERIA_LOCATIONS.map((pz) => {
    const root = new THREE.Group();
    root.position.set(pz.doorWorldX, SIDEWALK_ELEVATION + 0.08, pz.doorWorldZ);
    root.rotation.y = pz.facingYaw;
    const leftLeaf = buildSlidingGlassLeaf(true);
    leftLeaf.position.set(-0.57, 0, 0);
    const rightLeaf = buildSlidingGlassLeaf(false);
    rightLeaf.position.set(0.57, 0, 0);
    root.add(leftLeaf, rightLeaf);
    highwayGroup.add(root);
    return {
      id: pz.id,
      doorWorldX: pz.doorWorldX,
      doorWorldZ: pz.doorWorldZ,
      root,
      leftLeaf,
      rightLeaf,
      openFrac: 0,
    };
  });

  interface ResidentialDoorRig {
    root: THREE.Group;
    hingePivot: THREE.Group;
    assignedKey: string;
    doorWorldX: number;
    doorWorldZ: number;
    openFrac: number;
  }

  const MAX_RESIDENTIAL_DOORS = 24;
  const residentialDoorPool: ResidentialDoorRig[] = [];
  for (let i = 0; i < MAX_RESIDENTIAL_DOORS; i++) {
    const root = new THREE.Group();
    root.visible = false;
    const hingePivot = new THREE.Group();
    // Hinged on left edge (-0.55m), slightly forward (+0.07m) so door swings cleanly outward toward porch
    hingePivot.position.set(-0.55, 0, 0.07);
    const leafMesh = new THREE.Mesh(resDoorLeafGeo, resSteelDoorMat);
    leafMesh.position.set(0.55, 1.11, 0);
    const visorMesh = new THREE.Mesh(resDoorWindowGeo, resDoorVisorMat);
    visorMesh.position.set(0.55, 1.48, 0);
    const handleMesh = new THREE.Mesh(resDoorHandleGeo, doorChromeMat);
    handleMesh.position.set(0.96, 1.08, 0.045);
    hingePivot.add(leafMesh, visorMesh, handleMesh);
    root.add(hingePivot);
    highwayGroup.add(root);
    residentialDoorPool.push({
      root,
      hingePivot,
      assignedKey: '',
      doorWorldX: 0,
      doorWorldZ: 0,
      openFrac: 0,
    });
  }

  let cachedResEntrances: ResidentialEntranceAnchor[] = [];
  let lastResEntrancesX = Number.NaN;
  let lastResEntrancesZ = Number.NaN;
  let playerHomeDoorOpenOverride = false;

  // High-detail 1st-person 3D Домофон (numeric keypad, OLED screen, RFID key reader) + house plaque at player's own porch!
  const playerHomeFixtureGroup = new THREE.Group();
  const buildPlayerHomeIntercomTexture = (): THREE.CanvasTexture => {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 384;
    const ctx = cvs.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, 256, 384);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 244, 372);

      // Top OLED display
      ctx.fillStyle = '#042f2e';
      ctx.fillRect(22, 20, 212, 62);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.strokeRect(22, 20, 212, 62);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ЦИФРАЛ · ДОМ 12', 128, 44);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('КВ. 42 [КЛЮЧ]', 128, 72);

      // Speaker grille
      ctx.fillStyle = '#020617';
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 10; col++) {
          ctx.beginPath();
          ctx.arc(36 + col * 20, 102 + row * 11, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Tactile 3x4 keypad (1..9, *, 0, #)
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
      for (let i = 0; i < keys.length; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const bx = 30 + col * 68;
        const by = 152 + row * 40;
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx, by, 56, 32);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, by, 56, 32);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText(keys[i], bx + 28, by + 23);
      }

      // RFID key-fob reader circle at bottom
      ctx.beginPath();
      ctx.arc(128, 342, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#10b981';
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('RFID', 128, 346);
    }
    const tex = track(new THREE.CanvasTexture(cvs));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAnisotropy);
    return tex;
  };

  const buildPlayerHomePlaqueTexture = (): THREE.CanvasTexture => {
    const cvs = document.createElement('canvas');
    cvs.width = 512;
    cvs.height = 144;
    const ctx = cvs.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0c1938';
      ctx.fillRect(0, 0, 512, 144);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.strokeRect(6, 6, 500, 132);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ул. СЕВЕРНЫЙ БУЛЬВАР, д. 12', 256, 54);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(
        `ПОДЪЕЗД ${playerHomeInfo.porchNumber}  ·  МОЯ КВ. ${playerHomeInfo.apartmentNumber}`,
        256,
        98
      );
    }
    const tex = track(new THREE.CanvasTexture(cvs));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAnisotropy);
    return tex;
  };

  {
    const homeDoorY = playerHomeInfo.hasElevatedStairs
      ? SIDEWALK_ELEVATION + 0.94
      : SIDEWALK_ELEVATION + 0.16;
    const intercomLocalY = playerHomeInfo.hasElevatedStairs ? 1.24 : 1.16;
    const plaqueLocalY = playerHomeInfo.hasElevatedStairs ? 2.48 : 2.55;
    const plaqueHeight = playerHomeInfo.hasElevatedStairs ? 0.34 : 0.28;
    playerHomeFixtureGroup.position.set(
      playerHomeInfo.doorWorldX,
      homeDoorY,
      playerHomeInfo.doorWorldZ
    );
    playerHomeFixtureGroup.rotation.set(0, playerHomeInfo.facingYaw + Math.PI, 0);

    const panelBodyMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.72 })
    );
    const panelFaceMat = track(
      new THREE.MeshStandardMaterial({
        map: buildPlayerHomeIntercomTexture(),
        emissive: new THREE.Color(0x0ea5e9),
        emissiveIntensity: 0.22,
        roughness: 0.32,
        metalness: 0.35,
      })
    );
    const intercomHousing = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.44, 0.09)),
      panelBodyMat
    );
    intercomHousing.position.set(-0.91, intercomLocalY, 0.14);
    const intercomFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.24, 0.38)),
      panelFaceMat
    );
    intercomFace.position.set(-0.91, intercomLocalY, 0.188);

    const rfidLedMat = track(
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    const rfidLedRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.032, 0.006, 8, 20)),
      rfidLedMat
    );
    rfidLedRing.position.set(-0.91, intercomLocalY - 0.14, 0.19);

    const plaqueMat = track(
      new THREE.MeshStandardMaterial({
        map: buildPlayerHomePlaqueTexture(),
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.28,
        roughness: 0.4,
      })
    );
    const plaqueMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.26, plaqueHeight, 0.04)),
      plaqueMat
    );
    plaqueMesh.position.set(0.0, plaqueLocalY, 0.12);

    playerHomeFixtureGroup.add(intercomHousing, intercomFace, rfidLedRing, plaqueMesh);
    highwayGroup.add(playerHomeFixtureGroup);
  }

  let residentSlotKey = '';
  let residentSlotFig: ArticulatedHuman | null = null;
  let activeActorFig: ArticulatedHuman | null = null;
  let activePackGrp: THREE.Group | null = null;

  type PizzaCutsceneSubPhase =
    | 'idle'
    | 'waiter_door_open'
    | 'waiter_exit'
    | 'waiter_handoff'
    | 'waiter_return'
    | 'waiter_door_close'
    | 'resident_door_open'
    | 'resident_exit_door'
    | 'resident_to_rider'
    | 'resident_handoff'
    | 'resident_to_stairs'
    | 'resident_dialing'
    | 'resident_enter_door'
    | 'resident_door_close';

  const pizzaSceneState = {
    active: false,
    mode: 'waiter' as 'waiter' | 'resident',
    subPhase: 'idle' as PizzaCutsceneSubPhase,
    pizzeriaId: 'napoli' as PizzeriaId,
    speakerName: '',
    subtitle: '',
    line: '',
    accentHex: '#fb923c',
    worldX: 0,
    worldY: SIDEWALK_ELEVATION + 0.02,
    worldZ: 0,
    insideWorldX: 0,
    insideWorldZ: 0,
    headingYaw: 0,
    stridePhase: 0,
    phaseTimer: 0,
    phaseElapsedSec: 0,
    doorEnterProgress: 0,
    handoffFired: false,
    domofonFired: false,
    doorCloserFired: false,
    finishFired: false,
    carryingPackage: false,
    doorWorldX: 0,
    doorWorldZ: 0,
    porchWorldX: 0,
    porchWorldZ: 0,
    approachWorldX: 0,
    approachWorldZ: 0,
    curbTargetX: 0,
    curbTargetZ: 0,
    hasElevatedStairs: true,
    entranceFacingYaw: 0,
    onHandoff: null as (() => void) | null,
    onFinished: null as (() => void) | null,
  };

  const pooledSpeechAnchor: PizzaSpeechAnchor = {
    active: false,
    worldX: 0,
    worldY: 0,
    worldZ: 0,
    speakerName: '',
    subtitle: '',
    line: '',
    accentHex: '#fb923c',
    mode: 'waiter',
  };

  const clearPizzaSceneMeshes = () => {
    while (pizzaCutsceneRoot.children.length > 0) {
      pizzaCutsceneRoot.remove(pizzaCutsceneRoot.children[0]);
    }
    if (activeActorFig) activeActorFig.group.visible = false;
    if (activePackGrp) activePackGrp.visible = false;
    activeActorFig = null;
    activePackGrp = null;
    pizzaCutsceneRoot.visible = false;
  };

  const cancelPizzaScene = (flushCallbacks = false) => {
    const pendingHandoff = flushCallbacks && !pizzaSceneState.handoffFired ? pizzaSceneState.onHandoff : null;
    const pendingFinish = flushCallbacks && !pizzaSceneState.finishFired ? pizzaSceneState.onFinished : null;
    if (pendingHandoff) pizzaSceneState.handoffFired = true;
    if (pendingFinish) pizzaSceneState.finishFired = true;
    pizzaSceneState.active = false;
    pizzaSceneState.subPhase = 'idle';
    pizzaSceneState.phaseElapsedSec = 0;
    pizzaSceneState.onHandoff = null;
    pizzaSceneState.onFinished = null;
    pooledSpeechAnchor.active = false;
    clearPizzaSceneMeshes();
    pendingHandoff?.();
    pendingFinish?.();
  };

  const startPizzaWaiterScene = (params: PizzaWaiterPickupParams) => {
    clearPizzaSceneMeshes();
    const waiter = getWaiterFigure(params.pizzeriaId);
    const pkg = getPizzaPackageGroup(params.pizzeriaId);
    waiter.group.visible = true;
    pkg.visible = true;
    pizzaCutsceneRoot.add(waiter.group);
    pizzaCutsceneRoot.add(pkg);
    pizzaCutsceneRoot.visible = true;

    activeActorFig = waiter;
    activePackGrp = pkg;

    // Outward direction from pizzeria doorway is (+sin(facingYaw), +cos(facingYaw))
    const outX = Math.sin(params.facingYaw);
    const outZ = Math.cos(params.facingYaw);
    const insideX = params.doorWorldX - outX * 1.15;
    const insideZ = params.doorWorldZ - outZ * 1.15;

    pizzaSceneState.active = true;
    pizzaSceneState.mode = 'waiter';
    pizzaSceneState.subPhase = 'waiter_door_open';
    pizzaSceneState.pizzeriaId = params.pizzeriaId;
    pizzaSceneState.speakerName = params.waiterName;
    pizzaSceneState.subtitle = params.subtitle;
    pizzaSceneState.line = params.waiterLine;
    pizzaSceneState.accentHex = params.accentHex;
    pizzaSceneState.worldX = insideX;
    pizzaSceneState.worldZ = insideZ;
    pizzaSceneState.insideWorldX = insideX;
    pizzaSceneState.insideWorldZ = insideZ;
    pizzaSceneState.worldY = SIDEWALK_ELEVATION + 0.02;
    pizzaSceneState.doorWorldX = params.doorWorldX;
    pizzaSceneState.doorWorldZ = params.doorWorldZ;
    pizzaSceneState.curbTargetX = params.curbTargetX;
    pizzaSceneState.curbTargetZ = params.curbTargetZ;
    pizzaSceneState.entranceFacingYaw = params.facingYaw;
    pizzaSceneState.headingYaw = params.facingYaw;
    pizzaSceneState.stridePhase = 0;
    pizzaSceneState.phaseTimer = 0.44;
    pizzaSceneState.phaseElapsedSec = 0;
    pizzaSceneState.doorEnterProgress = 0;
    pizzaSceneState.handoffFired = false;
    pizzaSceneState.domofonFired = false;
    pizzaSceneState.doorCloserFired = false;
    pizzaSceneState.finishFired = false;
    pizzaSceneState.carryingPackage = true;
    pizzaSceneState.onHandoff = params.onHandoff;
    pizzaSceneState.onFinished = params.onFinished || null;
  };

  const startPizzaResidentScene = (params: PizzaResidentDropoffParams) => {
    clearPizzaSceneMeshes();
    const key = `${params.clientKind}:${params.clientSeed}`;
    if (!residentSlotFig || residentSlotKey !== key) {
      residentSlotKey = key;
      residentSlotFig = createDetailedCharacter({
        kind: params.clientKind,
        seed: params.clientSeed,
        leftProp: 'none',
        rightProp: 'none',
      });
    }
    const pkg = getPizzaPackageGroup(params.pizzeriaId);
    residentSlotFig.group.visible = true;
    pkg.visible = false;
    pizzaCutsceneRoot.add(residentSlotFig.group);
    pizzaCutsceneRoot.add(pkg);
    pizzaCutsceneRoot.visible = true;

    activeActorFig = residentSlotFig;
    activePackGrp = pkg;

    // For residential entrances, facingYaw points INTO the building; +facingYaw*0.92 is inside the vestibule
    const inX = Math.sin(params.facingYaw);
    const inZ = Math.cos(params.facingYaw);
    const insideX = params.doorWorldX + inX * 0.9;
    const insideZ = params.doorWorldZ + inZ * 0.9;

    pizzaSceneState.active = true;
    pizzaSceneState.mode = 'resident';
    pizzaSceneState.subPhase = 'resident_door_open';
    pizzaSceneState.pizzeriaId = params.pizzeriaId;
    pizzaSceneState.speakerName = params.clientName;
    pizzaSceneState.subtitle = params.subtitle;
    pizzaSceneState.line = params.reactionLine;
    pizzaSceneState.accentHex = params.accentHex;
    pizzaSceneState.worldX = insideX;
    pizzaSceneState.worldZ = insideZ;
    pizzaSceneState.insideWorldX = insideX;
    pizzaSceneState.insideWorldZ = insideZ;
    pizzaSceneState.worldY = params.hasElevatedStairs
      ? SIDEWALK_ELEVATION + 0.94
      : SIDEWALK_ELEVATION + 0.16;
    pizzaSceneState.doorWorldX = params.doorWorldX;
    pizzaSceneState.doorWorldZ = params.doorWorldZ;
    pizzaSceneState.porchWorldX = params.porchWorldX;
    pizzaSceneState.porchWorldZ = params.porchWorldZ;
    pizzaSceneState.approachWorldX = params.approachWorldX;
    pizzaSceneState.approachWorldZ = params.approachWorldZ;
    pizzaSceneState.curbTargetX = params.curbTargetX;
    pizzaSceneState.curbTargetZ = params.curbTargetZ;
    pizzaSceneState.hasElevatedStairs = params.hasElevatedStairs;
    pizzaSceneState.entranceFacingYaw = params.facingYaw;
    pizzaSceneState.headingYaw = params.facingYaw + Math.PI;
    pizzaSceneState.stridePhase = 0;
    pizzaSceneState.phaseTimer = 0.46;
    pizzaSceneState.phaseElapsedSec = 0;
    pizzaSceneState.doorEnterProgress = 0;
    pizzaSceneState.handoffFired = false;
    pizzaSceneState.domofonFired = false;
    pizzaSceneState.doorCloserFired = false;
    pizzaSceneState.finishFired = false;
    pizzaSceneState.carryingPackage = false;
    pizzaSceneState.onHandoff = params.onHandoff;
    pizzaSceneState.onFinished = params.onFinished;
  };

  let lastChurchBellSec = -999;
  let warmUpFrameCounter = 0;

  const updateUrbanLife = (
    playerX: number,
    playerZ: number,
    playerSpeedKmh: number,
    elapsedSec: number,
    dt: number,
    onConeKnocked?: (x: number, z: number) => void,
    onBarrierBump?: (pushX: number, pushZ: number) => void,
    _playerHeadingYaw = 0,
    _playerOnSidewalk = false,
    _onPoliceWhistle?: (officerX: number, officerZ: number) => void,
    trafficObstacles?: ReadonlyArray<{
      worldX: number;
      worldZ: number;
      halfWidth: number;
      halfLength: number;
      headingYaw?: number;
      speed: number;
      servicePhase?: string;
    }>,
    onDomofonChime?: (porchX: number, porchZ: number) => void,
    onDoorCloser?: (porchX: number, porchZ: number) => void,
    onChurchBells?: (churchX: number, churchZ: number) => void,
    onStreetMusician?: (musicianX: number, musicianZ: number) => void,
    onFountainAudio?: (fountainX: number, fountainZ: number, distMeters: number) => void,
    onBasketballAudio?: (type: 'bounce' | 'rim', wx: number, wz: number) => void
  ) => {
    const needsUrbanWarmup =
      allCellSlots.length < CELL_POOL_COUNT ||
      gaiCreatedCount < GAI_POOL_SIZE ||
      pedestrians.length < PED_COUNT ||
      tramVehicles.length < TRAM_COUNT ||
      supermarketAgents.length < SUPERMARKET_AGENT_COUNT ||
      ambulanceScenes.length < MAX_AMBULANCE_SCENES ||
      blockActivitySlots.length < ACTIVITY_BUILD_QUEUE.length ||
      amusementParkSlots.length < MAX_AMUSEMENT_PARKS ||
      porchChoreAgents.length < PORCH_CHORE_ROLES.length ||
      postmanAgents.length < POSTMAN_ROUTE_COUNT ||
      aquaparkPromenadeSlots.length < MAX_AQUAPARK_SLOTS;

    if (needsUrbanWarmup) {
      const warmDeadline = performance.now() + 6;
      let warmCalls = 0;
      while (warmCalls < 4) {
        const stepT0 = performance.now();
        const doneNow = warmUpStep(1);
        warmCalls++;
        if (doneNow || performance.now() - stepT0 >= 3 || performance.now() >= warmDeadline) break;
      }
      warmUpFrameCounter++;
    } else if (pendingPassengerInits.length > 0) {
      const nextInit = pendingPassengerInits.shift();
      if (nextInit) nextInit();
    }

    currentElapsedSec = elapsedSec;
    currentTrafficObstacles = trafficObstacles;

    const centerIx = Math.round(playerX / CITY_BLOCK_PITCH);
    const centerIz = Math.round(playerZ / CITY_BLOCK_PITCH);
    streamWorldCells(centerIx, centerIz);
    updateMegacityCrowd(playerX, playerZ, centerIx, centerIz, elapsedSec, dt);

    const _pFwdX = _playerHeadingYaw !== undefined ? -Math.sin(_playerHeadingYaw) : 0;
    const _pFwdZ = _playerHeadingYaw !== undefined ? -Math.cos(_playerHeadingYaw) : -1;
    const _pRightX = _playerHeadingYaw !== undefined ? Math.cos(_playerHeadingYaw) : 1;
    const _pRightZ = _playerHeadingYaw !== undefined ? -Math.sin(_playerHeadingYaw) : 0;

    let _obbKnockX = 0;
    let _obbKnockZ = 0;
    let _obbKnockSpd = 0;
    const detectVehicleKnock = (
      propX: number,
      propZ: number,
      propRadius: number,
      nearPlayerDist: number
    ): boolean => {
      _obbKnockSpd = 0;
      const pDx = propX - playerX;
      const pDz = propZ - playerZ;
      if (pDx * pDx + pDz * pDz < 4.4) {
        const lLat = Math.abs(pDx * _pRightX + pDz * _pRightZ);
        const lLong = Math.abs(pDx * _pFwdX + pDz * _pFwdZ);
        if (lLat < 0.5 + propRadius && lLong < 1.15 + propRadius) {
          _obbKnockX = -pDx;
          _obbKnockZ = -pDz;
          _obbKnockSpd = Math.max(8, Math.abs(playerSpeedKmh) / 3.0);
          return true;
        }
      }
      if (trafficObstacles && nearPlayerDist < 135) {
        for (let k = 0; k < trafficObstacles.length; k++) {
          const obs = trafficObstacles[k];
          if (obs.speed < 1.5 && obs.servicePhase === 'docked') continue;
          const oDx = propX - obs.worldX;
          const oDz = propZ - obs.worldZ;
          if (Math.abs(oDx) > 6.2 || Math.abs(oDz) > 6.2) continue;
          if (obs.headingYaw !== undefined) {
            const cFwdX = Math.sin(obs.headingYaw);
            const cFwdZ = Math.cos(obs.headingYaw);
            const cRightX = Math.cos(obs.headingYaw);
            const cRightZ = -Math.sin(obs.headingYaw);
            const lLat = Math.abs(oDx * cRightX + oDz * cRightZ);
            const lLong = Math.abs(oDx * cFwdX + oDz * cFwdZ);
            if (lLat < obs.halfWidth + propRadius && lLong < obs.halfLength + propRadius) {
              _obbKnockX = -oDx;
              _obbKnockZ = -oDz;
              _obbKnockSpd = Math.max(7.5, Math.abs(obs.speed) / 3.0);
              return true;
            }
          } else {
            const rHit = obs.halfWidth + propRadius + 0.15;
            if (oDx * oDx + oDz * oDz < rHit * rHit) {
              _obbKnockX = -oDx;
              _obbKnockZ = -oDz;
              _obbKnockSpd = Math.max(7.5, Math.abs(obs.speed) / 3.0);
              return true;
            }
          }
        }
      }
      return false;
    };

    // 1. Smart Distance LOD + Knockable Physics for Roadside Signs, Trash Urns, Bus Stops & Commuters
    const hazardOn = Math.sin(elapsedSec * 11) > 0;

    for (const slot of activeCells.values()) {
      for (let s = 0; s < 3; s++) {
        const sg = slot.signs[s];
        const dSign = Math.hypot(sg.x - playerX, sg.z - playerZ);
        const dSignHome = Math.hypot(sg.worldX - playerX, sg.worldZ - playerZ);

        // Reset knocked sign upright ONLY once player is >= 125m away from both debris & home anchor!
        if (sg.knocked && dSign >= 125 && dSignHome >= 125) {
          sg.knocked = false;
          sg.settled = false;
          sg.hitTimer = 0;
          sg.x = sg.worldX;
          sg.y = 0;
          sg.z = sg.worldZ;
          sg.vx = 0;
          sg.vy = 0;
          sg.vz = 0;
          sg.rotX = 0;
          sg.rotZ = 0;
          sg.root.position.set(sg.worldX, 0, sg.worldZ);
          sg.root.rotation.set(0, sg.baseRotY, 0);
        }

        const fScale = smoothWindowFade(dSign, 200, 235);
        sg.root.visible = fScale > 0.02;
        if (!sg.root.visible) continue;

        if (sg.knocked) {
          if (!sg.settled) {
            sg.x += sg.vx * dt;
            sg.y += sg.vy * dt;
            sg.z += sg.vz * dt;
            sg.vy -= 20 * dt;
            if (sg.y < 0.08) {
              sg.y = 0.08;
              sg.vy = Math.abs(sg.vy) * 0.28;
              sg.vx *= 0.64;
              sg.vz *= 0.64;
            }
            const damp = Math.max(0, 1 - 1.8 * dt);
            sg.vx *= damp;
            sg.vz *= damp;
            sg.rotX += sg.vz * 0.8 * dt;
            sg.rotZ -= sg.vx * 0.8 * dt;
            const tilt = Math.hypot(sg.rotX, sg.rotZ);
            if (tilt > Math.PI * 0.5) {
              const fix = (Math.PI * 0.5) / tilt;
              sg.rotX *= fix;
              sg.rotZ *= fix;
            } else if (sg.y <= 0.1 && tilt < Math.PI * 0.48) {
              const push = Math.min(Math.PI * 0.5 - tilt, 4.2 * dt);
              if (tilt > 0.02) {
                sg.rotX *= 1 + push / tilt;
                sg.rotZ *= 1 + push / tilt;
              } else {
                sg.rotX = push;
              }
            }
            if (Math.hypot(sg.vx, sg.vz) < 0.28 && sg.y <= 0.1 && Math.abs(sg.vy) < 0.35) {
              sg.vx = 0;
              sg.vy = 0;
              sg.vz = 0;
              sg.y = 0.08;
              const finalTilt = Math.hypot(sg.rotX, sg.rotZ) || 1;
              sg.rotX = (sg.rotX / finalTilt) * (Math.PI * 0.5);
              sg.rotZ = (sg.rotZ / finalTilt) * (Math.PI * 0.5);
              sg.settled = true;
            }
            sg.root.position.set(sg.x, sg.y, sg.z);
            sg.root.rotation.set(sg.rotX, sg.baseRotY, sg.rotZ);
          }
          if (Math.abs(sg.root.scale.x - fScale) > 0.015) {
            sg.root.scale.setScalar(fScale);
          }
        } else {
          if (Math.abs(sg.root.scale.x - fScale) > 0.015) {
            sg.root.scale.setScalar(fScale);
          }
          if (detectVehicleKnock(sg.x, sg.z, 0.36, dSign)) {
            sg.knocked = true;
            sg.settled = false;
            sg.hitTimer = 1;
            const norm = Math.hypot(_obbKnockX, _obbKnockZ) || 1;
            sg.vx = -(_obbKnockX / norm) * _obbKnockSpd + (Math.random() - 0.5) * 3.5;
            sg.vz = -(_obbKnockZ / norm) * _obbKnockSpd + (Math.random() - 0.5) * 3.5;
            sg.vy = 3.8 + Math.random() * 3.2;
            onConeKnocked?.(sg.x, sg.z);
          }
        }
      }

      for (const stopSlot of [slot.busStop, slot.tramStop, slot.marshrutkaStop]) {
        if (!stopSlot.zoneInfo.active) {
          stopSlot.root.visible = false;
          continue;
        }
        const dStop = Math.hypot(
          stopSlot.zoneInfo.worldX - playerX,
          stopSlot.zoneInfo.worldZ - playerZ
        );
        stopSlot.root.visible = dStop < 545;
        if (stopSlot.root.visible) {
          if (Math.abs(stopSlot.root.scale.x - 1) > 0.005) {
            stopSlot.root.scale.setScalar(1);
          }
          const paxVis = dStop < PED_VISIBLE_DIST;
          stopSlot.passengerGroup.visible = paxVis;
          const isActiveMarshShelter =
            marshExchangeState.active && marshExchangeState.targetShelter === stopSlot;
          if (paxVis && dStop < 110 && !isActiveMarshShelter) {
            for (let p = 0; p < stopSlot.passengers.length; p++) {
              const pax = stopSlot.passengers[p];
              pax.fig.headGroup.rotation.y =
                Math.sin(elapsedSec * 0.95 + pax.phaseOffset) * 0.24;
            }
          }
        }
      }

      // 1B. 3D Terminal Station with Electronic LED Departure Board LOD
      {
        const tSlot = slot.terminalStation;
        if (!tSlot.zoneInfo.active) {
          tSlot.root.visible = false;
        } else {
          const dTerm = Math.hypot(
            tSlot.zoneInfo.worldX - playerX,
            tSlot.zoneInfo.worldZ - playerZ
          );
          tSlot.root.visible = dTerm < 545;
          if (tSlot.root.visible) {
            if (Math.abs(tSlot.root.scale.x - 1) > 0.005) {
              tSlot.root.scale.setScalar(1);
            }
            tSlot.passengerGroup.visible = dTerm < PED_VISIBLE_DIST;
            if (dTerm < 115) {
              for (let p = 0; p < tSlot.passengers.length; p++) {
                const pax = tSlot.passengers[p];
                pax.fig.headGroup.rotation.y =
                  Math.sin(elapsedSec * 0.85 + pax.phaseOffset) * 0.22;
              }
            }
          }
        }
      }

      // 1C. Roadside ГАИ / ДПС Checkpoint LOD, Cruiser Strobes & Inspector Document Check Animation!
      if (slot.gaiCheckpoint && slot.gaiCheckpoint.active) {
        const gz = slot.gaiCheckpoint;
        gz.zoneInfo.cooldownTimer = Math.max(0, gz.zoneInfo.cooldownTimer - dt);
        const dGai = Math.hypot(gz.zoneInfo.worldX - playerX, gz.zoneInfo.worldZ - playerZ);
        gz.root.visible = dGai < 545;
        if (gz.root.visible) {
          if (Math.abs(gz.root.scale.x - 1) > 0.005) {
            gz.root.scale.setScalar(1);
          }
          const strobeFlip = Math.floor(elapsedSec * 9.5) % 2 === 0;
          gz.strobeRed.material = strobeFlip ? gaiStrobeRedMat : gaiStrobeOffMat;
          gz.strobeBlue.material = !strobeFlip ? gaiStrobeBlueMat : gaiStrobeOffMat;

          if (dGai < 145) {
            gz.boothOfficer.headGroup.rotation.y = Math.sin(elapsedSec * 0.9) * 0.28;
            const prog = gz.zoneInfo.inspectionProgress01;
            const ro = gz.roadOfficer;
            if (prog <= 0.01) {
              // Idle scanning approaching traffic stream at curb edge
              ro.group.position.set(-0.85, 0.02, 1.85);
              ro.group.rotation.y = -Math.PI / 2 + 0.35;
              ro.rightArm.rotation.set(-0.35 + Math.sin(elapsedSec * 1.6) * 0.1, 0, -0.18);
              ro.rightForearm.rotation.x = -0.45;
              ro.leftArm.rotation.x = ro.restLeftArmX;
              ro.leftForearm.rotation.x = ro.restLeftForearmX;
              applyAnatomicalStandLegs(ro);
            } else if (prog < 0.25) {
              // Pulling over NPC car: raise & wave glowing red-white ГАИ baton toward pocket!
              ro.group.position.set(-0.92, 0.02, 1.85);
              ro.group.rotation.y = -Math.PI / 2 + 0.48;
              ro.rightArm.rotation.set(-1.95 + Math.sin(elapsedSec * 7.5) * 0.36, 0, -0.25);
              ro.rightForearm.rotation.x = -0.35 + Math.cos(elapsedSec * 7.5) * 0.32;
              ro.leftArm.rotation.x = -0.25;
              applyAnatomicalStandLegs(ro);
            } else if (prog < 0.88) {
              // Walk to stopped NPC car window, inspect driver documents, and gesture fine warning!
              const sub = (prog - 0.25) / 0.63;
              const walkT = sub < 0.22 ? sub / 0.22 : sub > 0.85 ? (1 - sub) / 0.15 : 1.0;
              const ox = -0.92 + (-2.55 - -0.92) * walkT;
              const oy = 0.02 - SIDEWALK_ELEVATION * walkT;
              ro.group.position.set(ox, oy, 1.55);
              ro.group.rotation.y = -Math.PI / 2;
              if (walkT < 0.98) {
                applyAnatomicalWalkLegs(ro, elapsedSec * 7.5, 0.38, 0.64);
              } else {
                applyAnatomicalStandLegs(ro);
                // First half: reading driver's documents; second half: warning gesture about fine!
                if (sub < 0.58) {
                  ro.leftArm.rotation.x = -0.95;
                  ro.leftForearm.rotation.x = -0.82;
                  ro.rightArm.rotation.set(-0.55, 0, -0.12);
                  ro.headGroup.rotation.x = 0.22;
                } else {
                  ro.leftArm.rotation.x = -0.65;
                  ro.rightArm.rotation.set(-1.35 + Math.sin(elapsedSec * 6.5) * 0.24, 0, -0.15);
                  ro.rightForearm.rotation.x = -0.55;
                  ro.headGroup.rotation.x = 0.05;
                }
              }
            } else {
              // Step back onto sidewalk & wave baton forward releasing the driver!
              ro.group.position.set(-0.9, 0.02, 1.85);
              ro.group.rotation.y = -Math.PI / 2 - 0.25;
              ro.rightArm.rotation.set(-1.55, 0, -0.35 + Math.sin(elapsedSec * 6.0) * 0.35);
              applyAnatomicalStandLegs(ro);
            }
          }
        }
      }

      for (let pIdx = 0; pIdx < 2; pIdx++) {
        const pv = slot.parkedPair[pIdx];
        if (!pv.active) continue;
        pv.nearMissCooldown = Math.max(0, pv.nearMissCooldown - dt);
        const dCar = Math.hypot(pv.worldX - playerX, pv.worldZ - playerZ);
        pv.group.visible = dCar < 545;
        if (pv.group.visible) {
          if (Math.abs(pv.group.scale.x - pv.baseScale) > 0.005) {
            pv.group.scale.setScalar(pv.baseScale);
          }
          if (pv.hasHazardsOn) {
            const showHaz = hazardOn && dCar < 155;
            for (const bm of pv.hazardBlinkers) {
              bm.visible = showHaz;
            }
          }
        }
      }
    }

    // 2. Rising Warm Night Steam above Nearby Venting Manholes (LOD < 155m)
    for (let i = 0; i < STEAM_PUFFS; i++) {
      const mh = manholeCoords[i % MANHOLE_COUNT];
      const dMh = mh ? Math.hypot(mh.x - playerX, mh.z - playerZ) : 999;
      if (!mh || !mh.venting || dMh > 155) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        steamInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const distFade = dMh > 115 ? 1 - (dMh - 115) / 40 : 1.0;
      const life = (elapsedSec * 0.52 + i * 0.29) % 1.0;
      const y = 0.08 + life * 2.55;
      const swayX = Math.sin(elapsedSec * 1.4 + i) * 0.3 * life;
      const swayZ = Math.cos(elapsedSec * 1.1 + i * 1.7) * 0.26 * life;
      const scale = (0.34 + life * 1.4) * (1 - life * 0.65) * distFade;
      _dummy.position.set(mh.x + swayX, y, mh.z + swayZ);
      _dummy.rotation.set(elapsedSec * 0.5, i, 0);
      _dummy.scale.set(scale, scale * 0.78, scale);
      _dummy.updateMatrix();
      steamInst.setMatrixAt(i, _dummy.matrix);
    }
    steamInst.instanceMatrix.needsUpdate = true;

    // 3. Roadwork Sequential Amber Beacons & Knockable Cones Physics (LOD < 225m)
    const activeBeacon = Math.floor(elapsedSec * 7.5) % 3;
    for (let z = 0; z < roadworkPool.length; z++) {
      const rz = roadworkPool[z];
      if (!rz.active) continue;
      rz.bumpCooldown = Math.max(0, rz.bumpCooldown - dt);

      const dRw = Math.hypot(rz.worldX - playerX, rz.worldZ - playerZ);
      const rwScale = smoothWindowFade(dRw, 190, 225);
      rz.root.visible = rwScale > 0.02;
      if (rz.root.visible) {
        if (Math.abs(rz.root.scale.x - rwScale) > 0.015) {
          rz.root.scale.setScalar(rwScale);
        }
        for (let b = 0; b < rz.beacons.length; b++) {
          rz.beacons[b].material = b === activeBeacon ? beaconOnMat : beaconOffMat;
        }
        const bdx = playerX - rz.worldX;
        const bdz = playerZ - rz.worldZ;
        if (rz.bumpCooldown <= 0 && Math.hypot(bdx, bdz) < 1.55) {
          rz.bumpCooldown = 0.9;
          const len = Math.hypot(bdx, bdz) || 1;
          onBarrierBump?.(bdx / len, bdz / len);
        }
      }

      for (let c = 0; c < rz.cones.length; c++) {
        const cone = rz.cones[c];
        const dCone = Math.hypot(cone.x - playerX, cone.z - playerZ);
        const dConeHome = Math.hypot(cone.baseX - playerX, cone.baseZ - playerZ);

        if (cone.knocked && dCone >= 125 && dConeHome >= 125) {
          cone.knocked = false;
          cone.settled = false;
          cone.hitTimer = 0;
          cone.x = cone.baseX;
          cone.y = 0;
          cone.z = cone.baseZ;
          cone.vx = 0;
          cone.vy = 0;
          cone.vz = 0;
          cone.rotX = 0;
          cone.rotZ = 0;
          cone.mesh.position.set(cone.baseX, 0, cone.baseZ);
          cone.mesh.rotation.set(0, 0, 0);
        }

        cone.mesh.visible = rwScale > 0.02;
        if (!cone.mesh.visible) continue;

        if (cone.knocked) {
          if (!cone.settled) {
            cone.x += cone.vx * dt;
            cone.y += cone.vy * dt;
            cone.z += cone.vz * dt;
            cone.vy -= 20 * dt;
            if (cone.y < 0.14) {
              cone.y = 0.14;
              cone.vy = Math.abs(cone.vy) * 0.3;
              cone.vx *= 0.66;
              cone.vz *= 0.66;
            }
            const damp = Math.max(0, 1 - 1.9 * dt);
            cone.vx *= damp;
            cone.vz *= damp;
            cone.rotX += cone.vz * 0.9 * dt;
            cone.rotZ -= cone.vx * 0.9 * dt;
            const tilt = Math.hypot(cone.rotX, cone.rotZ);
            if (tilt > Math.PI * 0.5) {
              const fix = (Math.PI * 0.5) / tilt;
              cone.rotX *= fix;
              cone.rotZ *= fix;
            } else if (cone.y <= 0.16 && tilt < Math.PI * 0.48) {
              const push = Math.min(Math.PI * 0.5 - tilt, 4.6 * dt);
              if (tilt > 0.02) {
                cone.rotX *= 1 + push / tilt;
                cone.rotZ *= 1 + push / tilt;
              } else {
                cone.rotX = push;
              }
            }
            if (Math.hypot(cone.vx, cone.vz) < 0.25 && cone.y <= 0.16 && Math.abs(cone.vy) < 0.35) {
              cone.vx = 0;
              cone.vy = 0;
              cone.vz = 0;
              cone.y = 0.14;
              const finalTilt = Math.hypot(cone.rotX, cone.rotZ) || 1;
              cone.rotX = (cone.rotX / finalTilt) * (Math.PI * 0.5);
              cone.rotZ = (cone.rotZ / finalTilt) * (Math.PI * 0.5);
              cone.settled = true;
            }
            cone.mesh.position.set(cone.x, cone.y, cone.z);
            cone.mesh.rotation.set(cone.rotX, 0, cone.rotZ);
          }
          if (Math.abs(cone.mesh.scale.x - rwScale) > 0.015) {
            cone.mesh.scale.setScalar(rwScale);
          }
        } else {
          if (Math.abs(cone.mesh.scale.x - rwScale) > 0.015) {
            cone.mesh.scale.setScalar(rwScale);
          }
          if (detectVehicleKnock(cone.x, cone.z, 0.34, dCone)) {
            cone.knocked = true;
            cone.settled = false;
            cone.hitTimer = 1;
            const norm = Math.hypot(_obbKnockX, _obbKnockZ) || 1;
            cone.vx = -(_obbKnockX / norm) * _obbKnockSpd + (Math.random() - 0.5) * 4.5;
            cone.vz = -(_obbKnockZ / norm) * _obbKnockSpd + (Math.random() - 0.5) * 4.5;
            cone.vy = 4.2 + Math.random() * 4.0;
            onConeKnocked?.(cone.x, cone.z);
          }
        }
      }
    }

    // 3B. Dynamic Knockable Sidewalk & Courtyard Trash Urns (player + AI traffic 2D OBB collisions!)
    if (
      Number.isNaN(lastTrashQueryX) ||
      Math.hypot(playerX - lastTrashQueryX, playerZ - lastTrashQueryZ) > 22
    ) {
      lastTrashQueryX = playerX;
      lastTrashQueryZ = playerZ;
      cachedTrashAnchors = getNearbyTrashBinAnchors(playerX, playerZ, 235);
      cachedTrashAnchors.sort((a, b) => {
        const da = (a.worldX - playerX) ** 2 + (a.worldZ - playerZ) ** 2;
        const db = (b.worldX - playerX) ** 2 + (b.worldZ - playerZ) ** 2;
        return da - db;
      });
      // Release slots whose anchor left query range
      for (let u = 0; u < trashUrnPool.length; u++) {
        const urn = trashUrnPool[u];
        if (!urn.key) continue;
        let stillNear = false;
        for (let a = 0; a < cachedTrashAnchors.length && a < MAX_TRASH_URNS; a++) {
          if (cachedTrashAnchors[a].key === urn.key) {
            stillNear = true;
            break;
          }
        }
        if (!stillNear) {
          urn.key = '';
          urn.hitTimer = 0;
          urn.knocked = false;
          urn.settled = false;
          urn.mesh.visible = false;
        }
      }
      // Assign free slots to new anchors
      const maxAssign = Math.min(cachedTrashAnchors.length, MAX_TRASH_URNS);
      for (let a = 0; a < maxAssign; a++) {
        const anc = cachedTrashAnchors[a];
        let exists = false;
        let freeSlot: KnockableTrashUrnSlot | null = null;
        for (let u = 0; u < trashUrnPool.length; u++) {
          if (trashUrnPool[u].key === anc.key) {
            exists = true;
            break;
          }
          if (!freeSlot && !trashUrnPool[u].key) {
            freeSlot = trashUrnPool[u];
          }
        }
        if (!exists && freeSlot) {
          freeSlot.key = anc.key;
          freeSlot.baseX = anc.worldX;
          freeSlot.baseZ = anc.worldZ;
          freeSlot.x = anc.worldX;
          freeSlot.y = SIDEWALK_ELEVATION;
          freeSlot.z = anc.worldZ;
          freeSlot.vx = 0;
          freeSlot.vy = 0;
          freeSlot.vz = 0;
          freeSlot.rotX = 0;
          freeSlot.rotZ = 0;
          freeSlot.hitTimer = 0;
          freeSlot.knocked = false;
          freeSlot.settled = false;
          freeSlot.mesh.position.set(freeSlot.x, freeSlot.y, freeSlot.z);
          freeSlot.mesh.rotation.set(0, 0, 0);
        }
      }
    }
    for (let u = 0; u < trashUrnPool.length; u++) {
      const urn = trashUrnPool[u];
      if (!urn.key) {
        urn.mesh.visible = false;
        continue;
      }
      const dUrn = Math.hypot(urn.x - playerX, urn.z - playerZ);
      const dUrnHome = Math.hypot(urn.baseX - playerX, urn.baseZ - playerZ);

      if (urn.knocked && dUrn >= 125 && dUrnHome >= 125) {
        urn.knocked = false;
        urn.settled = false;
        urn.hitTimer = 0;
        urn.x = urn.baseX;
        urn.y = SIDEWALK_ELEVATION;
        urn.z = urn.baseZ;
        urn.vx = 0;
        urn.vy = 0;
        urn.vz = 0;
        urn.rotX = 0;
        urn.rotZ = 0;
        urn.mesh.position.set(urn.baseX, SIDEWALK_ELEVATION, urn.baseZ);
        urn.mesh.rotation.set(0, 0, 0);
      }

      const uScale = smoothWindowFade(dUrn, 185, 222);
      urn.mesh.visible = uScale > 0.02;
      if (!urn.mesh.visible) continue;

      if (urn.knocked) {
        if (!urn.settled) {
          urn.x += urn.vx * dt;
          urn.y += urn.vy * dt;
          urn.z += urn.vz * dt;
          urn.vy -= 20 * dt;
          const restY = SIDEWALK_ELEVATION + 0.16;
          if (urn.y < restY) {
            urn.y = restY;
            urn.vy = Math.abs(urn.vy) * 0.28;
            urn.vx *= 0.66;
            urn.vz *= 0.66;
          }
          const damp = Math.max(0, 1 - 1.9 * dt);
          urn.vx *= damp;
          urn.vz *= damp;
          urn.rotX += urn.vz * 0.9 * dt;
          urn.rotZ -= urn.vx * 0.9 * dt;
          const tilt = Math.hypot(urn.rotX, urn.rotZ);
          if (tilt > Math.PI * 0.5) {
            const fix = (Math.PI * 0.5) / tilt;
            urn.rotX *= fix;
            urn.rotZ *= fix;
          } else if (urn.y <= restY + 0.02 && tilt < Math.PI * 0.48) {
            const push = Math.min(Math.PI * 0.5 - tilt, 4.5 * dt);
            if (tilt > 0.02) {
              urn.rotX *= 1 + push / tilt;
              urn.rotZ *= 1 + push / tilt;
            } else {
              urn.rotX = push;
            }
          }
          if (Math.hypot(urn.vx, urn.vz) < 0.25 && urn.y <= restY + 0.02 && Math.abs(urn.vy) < 0.35) {
            urn.vx = 0;
            urn.vy = 0;
            urn.vz = 0;
            urn.y = restY;
            const finalTilt = Math.hypot(urn.rotX, urn.rotZ) || 1;
            urn.rotX = (urn.rotX / finalTilt) * (Math.PI * 0.5);
            urn.rotZ = (urn.rotZ / finalTilt) * (Math.PI * 0.5);
            urn.settled = true;
          }
          urn.mesh.position.set(urn.x, urn.y, urn.z);
          urn.mesh.rotation.set(urn.rotX, 0, urn.rotZ);
        }
        if (Math.abs(urn.mesh.scale.x - uScale) > 0.015) {
          urn.mesh.scale.setScalar(uScale);
        }
      } else {
        if (Math.abs(urn.mesh.scale.x - uScale) > 0.015) {
          urn.mesh.scale.setScalar(uScale);
        }
        if (detectVehicleKnock(urn.x, urn.z, 0.36, dUrn)) {
          urn.knocked = true;
          urn.settled = false;
          urn.hitTimer = 1;
          const norm = Math.hypot(_obbKnockX, _obbKnockZ) || 1;
          urn.vx = -(_obbKnockX / norm) * _obbKnockSpd + (Math.random() - 0.5) * 4.0;
          urn.vz = -(_obbKnockZ / norm) * _obbKnockSpd + (Math.random() - 0.5) * 4.0;
          urn.vy = 3.8 + Math.random() * 3.6;
          onConeKnocked?.(urn.x, urn.z);
        }
      }
    }

    humanColliders.length = 0;
    const bikeFwdX = _playerHeadingYaw !== undefined ? -Math.sin(_playerHeadingYaw) : 0;
    const bikeFwdZ = _playerHeadingYaw !== undefined ? -Math.cos(_playerHeadingYaw) : -1;

    // 4. Calm, Evenly Distributed Street Pedestrians with Proactive Step-Aside & Solid Object Avoidance!
    for (let i = 0; i < pedestrians.length; i++) {
      const p = pedestrians[i];
      p.cornerCooldown = Math.max(0, p.cornerCooldown - dt);
      const prevPedX = p.worldX;
      const prevPedZ = p.worldZ;

      const distToBike = Math.hypot(p.worldX - playerX, p.worldZ - playerZ);
      if (distToBike > PED_RECYCLE_DIST) {
        respawnPedestrian(p, playerX, playerZ, i, false, _playerHeadingYaw);
      }

      let moving = true;

      if (p.role === 'sidewalk') {
        const isMicro = isMicroMobilityUnit(p.unitKind);
        if (p.unitKind === 'police' && p.patrolPauseTimer && p.patrolPauseTimer > 0) {
          p.patrolPauseTimer = Math.max(0, p.patrolPauseTimer - dt);
          moving = false;
        } else {
        let paceFactor = 1.0;
        for (let j = 0; j < pedestrians.length; j++) {
          if (i === j) continue;
          const other = pedestrians[j];
          if (
            other.role === 'sidewalk' &&
            isMicroMobilityUnit(other.unitKind) === isMicro &&
            other.axis === p.axis &&
            other.sideSign === p.sideSign &&
            other.dirSign === p.dirSign &&
            (p.axis === 'ns' ? other.gridIx === p.gridIx : other.gridIz === p.gridIz)
          ) {
            const gapAhead = (other.alongCoord - p.alongCoord) * p.dirSign;
            const safeDist = isMicro ? 7.8 : 5.2;
            if (gapAhead > 0 && gapAhead < safeDist) {
              paceFactor = gapAhead < (isMicro ? 4.2 : 2.8) ? 0.35 : 0.72;
              break;
            }
          }
        }

        // Proactive Sidewalk Step-Aside when Player Motorcycle Approaches (2.0m..6.4m)
        let targetDodgeLat = 0;
        if (distToBike < 6.4) {
          const baseLane = getSidewalkLaneOffset(p.dirSign, i, isMicro);
          const relPx = p.worldX - playerX;
          const relPz = p.worldZ - playerZ;
          const aheadProj = relPx * bikeFwdX + relPz * bikeFwdZ;
          if (aheadProj > -1.8 && distToBike < 6.4) {
            if (p.axis === 'ns') {
              const ev = evalNsRoadAtZ(p.gridIx, p.alongCoord);
              const playerSideDist = (playerX - ev.centerX) * p.sideSign;
              const awayDir = baseLane >= playerSideDist ? 1 : -1;
              targetDodgeLat = THREE.MathUtils.clamp(
                baseLane + awayDir * 1.25,
                16.25,
                20.55
              ) - baseLane;
            } else {
              const ev = evalEwRoadAtX(p.gridIz, p.alongCoord);
              const playerSideDist = (playerZ - ev.centerZ) * p.sideSign;
              const awayDir = baseLane >= playerSideDist ? 1 : -1;
              targetDodgeLat = THREE.MathUtils.clamp(
                baseLane + awayDir * 1.25,
                16.25,
                20.55
              ) - baseLane;
            }
          }
        }
        p.dodgeLatOffset = THREE.MathUtils.damp(
          p.dodgeLatOffset,
          targetDodgeLat,
          targetDodgeLat !== 0 ? 10.5 : 3.4,
          dt
        );

        const baseLaneNow = getSidewalkLaneOffset(p.dirSign, i, isMicro);
        const stepDelta = p.dirSign * p.walkSpeed * paceFactor * dt;
        const candAlong = p.alongCoord + stepDelta;
        let blockedForward = false;

        if (distToBike < 95) {
          const lookAlong = candAlong + p.dirSign * 1.15;
          const activeCand = baseLaneNow + p.dodgeLatOffset;
          let probeX = 0;
          let probeZ = 0;
          if (p.axis === 'ns') {
            const evP = evalNsRoadAtZ(p.gridIx, lookAlong);
            probeX = evP.centerX + p.sideSign * activeCand;
            probeZ = lookAlong;
          } else {
            const evP = evalEwRoadAtX(p.gridIz, lookAlong);
            probeX = lookAlong;
            probeZ = evP.centerZ + p.sideSign * activeCand;
          }
          if (resolveAllStaticForNpc(probeX, probeZ, 0.44, _npcColProbe)) {
            let foundClearDodge = false;
            for (const latShift of [-1.45, 1.45]) {
              const testLane = THREE.MathUtils.clamp(baseLaneNow + latShift, 16.15, 20.65);
              let tX = 0;
              let tZ = 0;
              if (p.axis === 'ns') {
                const evT = evalNsRoadAtZ(p.gridIx, lookAlong);
                tX = evT.centerX + p.sideSign * testLane;
                tZ = lookAlong;
              } else {
                const evT = evalEwRoadAtX(p.gridIz, lookAlong);
                tX = lookAlong;
                tZ = evT.centerZ + p.sideSign * testLane;
              }
              if (!resolveAllStaticForNpc(tX, tZ, 0.42, _npcColSecond)) {
                p.dodgeLatOffset = THREE.MathUtils.damp(
                  p.dodgeLatOffset,
                  testLane - baseLaneNow,
                  12.0,
                  dt
                );
                foundClearDodge = true;
                break;
              }
            }
            if (!foundClearDodge) {
              blockedForward = true;
            }
          }
        }

        if (blockedForward) {
          p.wallBlockedTimer += dt;
          if (p.wallBlockedTimer > 0.28) {
            p.dirSign = (p.dirSign * -1) as -1 | 1;
            p.dodgeLatOffset = 0;
            p.wallBlockedTimer = 0;
            p.cornerCooldown = Math.max(p.cornerCooldown, 1.8);
            p.alongCoord += p.dirSign * 0.22;
          }
        } else {
          p.wallBlockedTimer = Math.max(0, p.wallBlockedTimer - dt * 2.0);
          const prevGrid = Math.round(p.alongCoord / CITY_BLOCK_PITCH);
          const prevDistInter = p.alongCoord - prevGrid * CITY_BLOCK_PITCH;
          const candDistInter = candAlong - prevGrid * CITY_BLOCK_PITCH;
          const crossAxis: RoadAxis = p.axis === 'ns' ? 'ew' : 'ns';
          const crossIx = p.axis === 'ns' ? p.gridIx : prevGrid;
          const crossIz = p.axis === 'ns' ? prevGrid : p.gridIz;
          const crossSignal = getIntersectionLightState(crossIx, crossIz, crossAxis, elapsedSec);
          const crossRemRed = getIntersectionRedTimeRemaining(crossIx, crossIz, crossAxis, elapsedSec);

          const wasOnCrossAsphalt = Math.abs(prevDistInter) < PED_ASPHALT_EDGE;
          const enteringCrossAsphalt = !wasOnCrossAsphalt && Math.abs(candDistInter) < 15.55;

          if (wasOnCrossAsphalt && crossSignal !== 'red') {
            // Light switched away from red — move cleanly to nearest safe curb immediately!
            p.alongCoord = prevGrid * CITY_BLOCK_PITCH + (prevDistInter >= 0 ? 1 : -1) * 15.85;
            moving = false;
          } else if (wasOnCrossAsphalt && crossSignal === 'red') {
            // Crossing strictly on pedestrian green: brisk pace to finish before light turns green for cars
            p.alongCoord += p.dirSign * Math.max(p.walkSpeed, PED_CROSSWALK_SPEED_MPS) * dt;
          } else if (enteringCrossAsphalt && (crossSignal !== 'red' || crossRemRed < PED_MIN_ENTER_RED_SEC)) {
            // Wait strictly behind curb until pedestrian green has plenty of time left!
            p.alongCoord = prevGrid * CITY_BLOCK_PITCH + (prevDistInter >= 0 ? 1 : -1) * 15.85;
            moving = false;
          } else if (enteringCrossAsphalt && isTrafficNearPoint(p.worldX, p.worldZ, 7.2)) {
            p.alongCoord = prevGrid * CITY_BLOCK_PITCH + (prevDistInter >= 0 ? 1 : -1) * 15.85;
            moving = false;
          } else {
            p.alongCoord = candAlong;
          }
        }

        const nearestGrid = Math.round(p.alongCoord / CITY_BLOCK_PITCH);
        const distFromInter = p.alongCoord - nearestGrid * CITY_BLOCK_PITCH;
        if (
          p.cornerCooldown <= 0 &&
          Math.abs(distFromInter) >= 15.2 &&
          Math.abs(distFromInter) < 17.8 &&
          distFromInter * p.dirSign < 0
        ) {
          p.cornerCooldown = isMicro ? 2.6 : 4.5;
          if (p.unitKind === 'police') {
            p.patrolPauseTimer = 2.2;
          }
          if ((i + Math.abs(nearestGrid)) % 7 === 0) {
            p.dirSign = (p.dirSign * -1) as -1 | 1;
          } else {
            if (p.axis === 'ns') {
              const oldSide = p.sideSign;
              const oldDir = p.dirSign;
              p.axis = 'ew';
              p.gridIz = nearestGrid;
              p.sideSign = (oldDir * -1) as -1 | 1;
              p.dirSign = oldSide;
              p.alongCoord =
                p.gridIx * CITY_BLOCK_PITCH +
                oldSide * getSidewalkLaneOffset(p.dirSign, i, isMicro);
            } else {
              const oldSide = p.sideSign;
              const oldDir = p.dirSign;
              p.axis = 'ns';
              p.gridIx = nearestGrid;
              p.sideSign = (oldDir * -1) as -1 | 1;
              p.dirSign = oldSide;
              p.alongCoord =
                p.gridIz * CITY_BLOCK_PITCH +
                oldSide * getSidewalkLaneOffset(p.dirSign, i, isMicro);
            }
          }
        }

        const baseLaneFinal = getSidewalkLaneOffset(p.dirSign, i, isMicro);
        const activeLane = Math.max(15.65, baseLaneFinal + p.dodgeLatOffset);
        const distFromCrossAbs = Math.abs(p.alongCoord - nearestGrid * CITY_BLOCK_PITCH);
        const alignedLane =
          distFromCrossAbs < 18.0
            ? THREE.MathUtils.clamp(activeLane, ZEBRA_BAND_MIN + 0.1, ZEBRA_BAND_MAX - 0.1)
            : activeLane;
        if (p.axis === 'ns') {
          const ev = evalNsRoadAtZ(p.gridIx, p.alongCoord);
          p.worldX = ev.centerX + p.sideSign * alignedLane;
          p.worldZ = p.alongCoord;
          const desiredYaw = (p.dirSign > 0 ? 0 : Math.PI) + Math.atan(ev.dxdz);
          p.group.rotation.y = dampAngle(p.group.rotation.y, desiredYaw, 10.5, dt);
        } else {
          const ev = evalEwRoadAtX(p.gridIz, p.alongCoord);
          p.worldX = p.alongCoord;
          p.worldZ = ev.centerZ + p.sideSign * alignedLane;
          const desiredYaw = (p.dirSign > 0 ? Math.PI / 2 : -Math.PI / 2) - Math.atan(ev.dzdx);
          p.group.rotation.y = dampAngle(p.group.rotation.y, desiredYaw, 10.5, dt);
        }
        }
      } else {
        const cwIdx = i - SIDEWALK_COUNT;
        const curbWait = 16.0 + (cwIdx % 4) * 0.4;
        const zebraLat = 15.2 + (cwIdx % 4) * 0.62;
        const carSignal = getIntersectionLightState(p.gridIx, p.gridIz, p.axis, elapsedSec);
        const remRed = getIntersectionRedTimeRemaining(p.gridIx, p.gridIz, p.axis, elapsedSec);
        const onRoadway = Math.abs(p.alongCoord) < PED_ASPHALT_EDGE;

        const interX = p.gridIx * CITY_BLOCK_PITCH;
        const interZ = p.gridIz * CITY_BLOCK_PITCH;
        const yieldToBike = distToBike < 5.2 && Math.abs(playerSpeedKmh) > 6;
        const yieldToTraffic = !onRoadway && isTrafficNearPoint(p.worldX, p.worldZ, 7.5);
        const canCrossNow =
          carSignal === 'red' &&
          (onRoadway || remRed >= PED_MIN_ENTER_RED_SEC) &&
          !yieldToBike &&
          !yieldToTraffic;

        if (canCrossNow) {
          p.alongCoord += p.dirSign * Math.max(p.walkSpeed, PED_CROSSWALK_SPEED_MPS) * dt;
          if (p.alongCoord > curbWait) {
            p.alongCoord = curbWait;
            p.dirSign = -1;
            moving = false;
          } else if (p.alongCoord < -curbWait) {
            p.alongCoord = -curbWait;
            p.dirSign = 1;
            moving = false;
          }
        } else if (onRoadway && carSignal !== 'red') {
          // Never leave pedestrians standing or strolling on roadway during car green/yellow!
          p.alongCoord = (p.alongCoord >= 0 ? 1 : -1) * curbWait;
          moving = false;
        } else {
          moving = false;
        }

        if (p.axis === 'ns') {
          p.worldX = interX + p.alongCoord;
          p.worldZ = interZ + p.sideSign * zebraLat;
          p.group.rotation.y = p.dirSign > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          p.worldX = interX + p.sideSign * zebraLat;
          p.worldZ = interZ + p.alongCoord;
          p.group.rotation.y = p.dirSign > 0 ? 0 : Math.PI;
        }
      }

      // Ensure pedestrians NEVER walk through kiosks, terminals, benches, shelters, poles, buildings, or parked cars!
      if (distToBike < 95) {
        const rawPedX = p.worldX;
        const rawPedZ = p.worldZ;
        if (resolveAllStaticForNpc(rawPedX, rawPedZ, 0.4, _npcColOut)) {
          const resX = _npcColOut.resolvedX + _npcColOut.normalX * 0.03;
          const resZ = _npcColOut.resolvedZ + _npcColOut.normalZ * 0.03;
          if (p.role === 'sidewalk' && !isPointOnAsphalt(rawPedX, rawPedZ) && isPointOnAsphalt(resX, resZ)) {
            // Never let obstacle push-out eject a sidewalk pedestrian into traffic!
            p.worldX = rawPedX;
            p.worldZ = rawPedZ;
            p.dirSign = (p.dirSign * -1) as -1 | 1;
          } else {
            p.worldX = resX;
            p.worldZ = resZ;
            if (p.role === 'sidewalk') {
              const pushLat =
                p.axis === 'ns'
                  ? (p.worldX - rawPedX) * p.sideSign
                  : (p.worldZ - rawPedZ) * p.sideSign;
              p.dodgeLatOffset = THREE.MathUtils.clamp(
                p.dodgeLatOffset + pushLat * 0.35,
                0,
                1.85
              );
              const fwdX = Math.sin(p.group.rotation.y);
              const fwdZ = Math.cos(p.group.rotation.y);
              const defX = fwdX * 0.85 + (p.worldX - rawPedX) * 5.0;
              const defZ = fwdZ * 0.85 + (p.worldZ - rawPedZ) * 5.0;
              p.group.rotation.y = dampAngle(
                p.group.rotation.y,
                Math.atan2(defX, defZ),
                12.0,
                dt
              );
            }
          }
        }
      }

      clampPedestrianToSidewalkOrZebra(p.worldX, p.worldZ, _pedSafeOut);
      p.worldX = _pedSafeOut[0];
      p.worldZ = _pedSafeOut[1];

      const pedSurfY = queryCitySurface(p.worldX, p.worldZ, p.group.rotation.y).groundY;
      const pedY = Math.max(
        pedSurfY + 0.008,
        p.role === 'sidewalk' || Math.abs(p.alongCoord) > 14.4 ? SIDEWALK_ELEVATION + 0.008 : 0.01
      );
      p.group.position.set(p.worldX, pedY, p.worldZ);

      const newDist = Math.hypot(p.worldX - playerX, p.worldZ - playerZ);
      const fadeScale = smoothWindowFade(newDist, PED_FULL_DIST, PED_VISIBLE_DIST);
      p.group.visible = fadeScale > 0.03;

      if (p.group.visible) {
        const pedRadius =
          p.unitKind === 'family' || p.unitKind === 'dog_walker'
            ? 0.56
            : 0.38;
        recordHumanCollider(p.worldX, p.worldZ, playerX, playerZ, pedRadius);

        if (Math.abs(p.group.scale.x - fadeScale) > 0.015) {
          p.group.scale.setScalar(fadeScale);
        }
        if (!isMicroMobilityUnit(p.unitKind)) {
          const pedActualSpeed =
            dt > 1e-4 ? Math.hypot(p.worldX - prevPedX, p.worldZ - prevPedZ) / dt : 0;
          if (pedActualSpeed < MIN_WALK_ACTUAL_SPEED_MPS) {
            moving = false;
          }
        }
        if (moving) {
          p.stridePhase += dt * p.walkSpeed * 4.9;
        }
        if (newDist < PED_ANIM_DIST) {
          animatePedestrianUnit(
            p.members,
            p.dogCompanion,
            p.unitKind,
            moving,
            p.stridePhase,
            dt,
            p.microMobility,
            p.walkSpeed
          );
          if (p.unitKind === 'police' && !moving && p.members[0]) {
            p.members[0].fig.headGroup.rotation.y = Math.sin(elapsedSec * 1.45 + i) * 0.42;
            p.members[0].fig.rightArm.rotation.x = -0.38;
          } else if (newDist < 6.5 && p.members[0]) {
            p.members[0].fig.headGroup.rotation.y = THREE.MathUtils.clamp(
              Math.sin(elapsedSec * 2 + i) * 0.28,
              -0.45,
              0.45
            );
          }
        }
      }
    }

    // 5. Calm Supermarket Doorway Shoppers & Families — strictly 3 per Supermarket!
    if (
      Number.isNaN(lastMarketQueryX) ||
      Math.hypot(playerX - lastMarketQueryX, playerZ - lastMarketQueryZ) > 22
    ) {
      lastMarketQueryX = playerX;
      lastMarketQueryZ = playerZ;
      cachedMarketAnchors = getNearbySupermarketPedestrianAnchors(playerX, playerZ, 385);
    }

    const activeAnchorCount = Math.min(MAX_MARKET_ANCHORS, cachedMarketAnchors.length);
    for (let i = 0; i < supermarketAgents.length; i++) {
      const sa = supermarketAgents[i];
      const anchorIdx = Math.floor(i / AGENTS_PER_SUPERMARKET);
      if (anchorIdx >= activeAnchorCount) {
        sa.group.visible = false;
        sa.hasSampledPos = false;
        continue;
      }

      const anchor = cachedMarketAnchors[anchorIdx];
      const prevSaX = sa.worldX;
      const prevSaZ = sa.worldZ;
      sa.progress = (sa.progress + dt * 0.034 * sa.speed) % 1.0;
      const sample = sampleSupermarketWalkPath(sa.routeVariant, sa.progress);

      sa.worldX = anchor.plotOriginX + sample.lx * anchor.cosR + sample.lz * anchor.sinR;
      sa.worldZ = anchor.plotOriginZ - sample.lx * anchor.sinR + sample.lz * anchor.cosR;

      const distNow = Math.hypot(sa.worldX - playerX, sa.worldZ - playerZ);
      const distFade = smoothWindowFade(distNow, PED_FULL_DIST, PED_VISIBLE_DIST);
      if (distFade <= 0.03) {
        sa.group.visible = false;
        sa.hasSampledPos = true;
        continue;
      }

      const doorFade =
        sa.progress < 0.04
          ? sa.progress / 0.04
          : sa.progress > 0.96
            ? (1 - sa.progress) / 0.04
            : 1.0;
      const visScale = doorFade * distFade;
      sa.group.visible = visScale > 0.04;

      if (sa.group.visible) {
        // Proactive step-aside if player rides into supermarket doorway plaza (never push into road!)
        const dPlayerSa = Math.hypot(sa.worldX - playerX, sa.worldZ - playerZ);
        if (dPlayerSa > 0.05 && dPlayerSa < 4.5) {
          const push = (4.5 - dPlayerSa) * 0.28;
          const candX = sa.worldX + ((sa.worldX - playerX) / dPlayerSa) * push;
          const candZ = sa.worldZ + ((sa.worldZ - playerZ) / dPlayerSa) * push;
          if (!isPointOnAsphalt(candX, candZ)) {
            sa.worldX = candX;
            sa.worldZ = candZ;
          }
        }
        clampPedestrianToSidewalkOrZebra(sa.worldX, sa.worldZ, _pedSafeOut);
        sa.worldX = _pedSafeOut[0];
        sa.worldZ = _pedSafeOut[1];
        recordHumanCollider(sa.worldX, sa.worldZ, playerX, playerZ, 0.42);
        const worldDirX = sample.dlx * anchor.cosR + sample.dlz * anchor.sinR;
        const worldDirZ = -sample.dlx * anchor.sinR + sample.dlz * anchor.cosR;
        sa.group.position.set(sa.worldX, SIDEWALK_ELEVATION + 0.02, sa.worldZ);
        sa.group.rotation.y = Math.atan2(worldDirX, worldDirZ);
        sa.group.scale.setScalar(visScale);

        const saActualSpeed =
          sa.hasSampledPos && dt > 1e-4
            ? Math.hypot(sa.worldX - prevSaX, sa.worldZ - prevSaZ) / dt
            : 0;
        sa.hasSampledPos = true;
        const isMoving = !sample.paused && saActualSpeed >= MIN_WALK_ACTUAL_SPEED_MPS;
        if (isMoving) {
          sa.stridePhase += dt * sa.speed * 4.6;
        }
        if (distNow < PED_ANIM_DIST) {
          animatePedestrianUnit(
            sa.members,
            sa.dogCompanion,
            sa.unitKind,
            isMoving,
            sa.stridePhase,
            dt
          );
        }
      } else {
        sa.hasSampledPos = true;
      }
    }

    // 6. Live Ambulance + Paramedics + Wheeled Stretcher Rescue Scenes at Residential Houses & Hospitals!
    if (
      Number.isNaN(lastAmbQueryX) ||
      Math.hypot(playerX - lastAmbQueryX, playerZ - lastAmbQueryZ) > 28
    ) {
      lastAmbQueryX = playerX;
      lastAmbQueryZ = playerZ;
      cachedAmbAnchors = getNearbyAmbulanceSceneAnchors(playerX, playerZ, 560);
    }

    const strobePhaseRed = Math.sin(elapsedSec * 16.5) > 0;
    for (let i = 0; i < ambulanceScenes.length; i++) {
      const sc = ambulanceScenes[i];
      if (i >= cachedAmbAnchors.length) {
        sc.parkedAmb.active = false;
        sc.parkedAmb.group.visible = false;
        sc.teamGroup.visible = false;
        continue;
      }

      const anc = cachedAmbAnchors[i];
      const ambWx = anc.plotOriginX + anc.ambLocalX * anc.cosR + anc.ambLocalZ * anc.sinR;
      const ambWz = anc.plotOriginZ - anc.ambLocalX * anc.sinR + anc.ambLocalZ * anc.cosR;
      // Rotate +PI/2 in plot space so ambulance REAR DOORS face -lx straight toward the house/ER doorway!
      const ambYaw = anc.qRot + Math.PI / 2;

      sc.parkedAmb.nearMissCooldown = Math.max(0, sc.parkedAmb.nearMissCooldown - dt);
      const dAmb = Math.hypot(ambWx - playerX, ambWz - playerZ);

      sc.parkedAmb.active = dAmb < 545;
      sc.parkedAmb.worldX = ambWx;
      sc.parkedAmb.worldZ = ambWz;
      sc.parkedAmb.headingYaw = ambYaw;
      sc.parkedAmb.group.visible = sc.parkedAmb.active;

      if (sc.parkedAmb.active) {
        sc.parkedAmb.group.position.set(ambWx, SIDEWALK_ELEVATION + 0.02, ambWz);
        sc.parkedAmb.group.rotation.set(0, ambYaw, 0);
        sc.parkedAmb.group.scale.setScalar(sc.parkedAmb.baseScale);

        sc.redStrobe.material = strobePhaseRed ? strobeRedMat : strobeOffMat;
        sc.blueStrobe.material = !strobePhaseRed ? strobeBlueMat : strobeOffMat;
        for (const bm of sc.parkedAmb.hazardBlinkers) {
          bm.visible = hazardOn && dAmb < 155;
        }
      }

      const pedFade = smoothWindowFade(dAmb, PED_FULL_DIST, PED_VISIBLE_DIST);
      if (pedFade <= 0.03) {
        sc.teamGroup.visible = false;
        continue;
      }

      // Cycle rescue choreography smoothly (~23s full loop)
      sc.progress = (sc.progress + dt * 0.043) % 1.0;
      const u = sc.progress;
      const rearDoorLx = anc.ambLocalX - 2.95;
      const rearDoorLz = anc.ambLocalZ;

      let curLx = 0;
      let curLz = anc.doorLocalZ;
      let dirLx = 0;
      let dirLz = 1;
      let walking = true;
      let gurneyLiftY = 0;
      let showStretcher = true;
      let showPatient = true;
      let edgeAlpha = 1.0;

      if (anc.kind === 'house_pickup') {
        // Paramedics wheel patient OUT of ordinary residential house -> load onto ambulance!
        if (u < 0.34) {
          const t = u / 0.34;
          curLx = 0;
          curLz = anc.doorLocalZ + (rearDoorLz - anc.doorLocalZ) * t;
          dirLx = 0;
          dirLz = 1;
          edgeAlpha = u < 0.04 ? u / 0.04 : 1.0;
        } else if (u < 0.5) {
          const t = (u - 0.34) / 0.16;
          curLx = rearDoorLx * t;
          curLz = rearDoorLz;
          dirLx = 1;
          dirLz = 0;
        } else if (u < 0.68) {
          // Pause at open rear ambulance doors & lift patient gurney into ambulance!
          const t = (u - 0.5) / 0.18;
          curLx = rearDoorLx + t * 0.45;
          curLz = rearDoorLz;
          dirLx = 1;
          dirLz = 0;
          walking = false;
          gurneyLiftY = Math.min(0.28, t * 0.32);
        } else if (u < 0.88) {
          // Return empty gurney toward residential entrance for next call
          const t = (u - 0.68) / 0.2;
          curLx = rearDoorLx * (1 - t);
          curLz = rearDoorLz;
          dirLx = -1;
          dirLz = 0;
          showPatient = false;
        } else {
          const t = (u - 0.88) / 0.12;
          curLx = 0;
          curLz = rearDoorLz + (anc.doorLocalZ - rearDoorLz) * t;
          dirLx = 0;
          dirLz = -1;
          showPatient = false;
          edgeAlpha = u > 0.96 ? (1 - u) / 0.04 : 1.0;
        }
      } else {
        // Hospital ER Dropoff: Paramedics unload patient from ambulance -> wheel INTO Hospital ER doors!
        if (u < 0.18) {
          const t = u / 0.18;
          curLx = rearDoorLx;
          curLz = rearDoorLz;
          dirLx = -1;
          dirLz = 0;
          walking = false;
          gurneyLiftY = (1 - t) * 0.26;
        } else if (u < 0.36) {
          const t = (u - 0.18) / 0.18;
          curLx = rearDoorLx * (1 - t);
          curLz = rearDoorLz;
          dirLx = -1;
          dirLz = 0;
        } else if (u < 0.68) {
          const t = (u - 0.36) / 0.32;
          curLx = 0;
          curLz = rearDoorLz + (anc.doorLocalZ - rearDoorLz) * t;
          dirLx = 0;
          dirLz = -1;
          edgeAlpha = u > 0.64 ? (0.68 - u) / 0.04 : 1.0;
        } else if (u < 0.76) {
          showStretcher = false;
          edgeAlpha = 0;
          walking = false;
        } else {
          // Paramedics wheel empty gurney back out of ER to ambulance
          const t = (u - 0.76) / 0.24;
          curLx = rearDoorLx * Math.max(0, (t - 0.55) / 0.45);
          curLz = anc.doorLocalZ + (rearDoorLz - anc.doorLocalZ) * Math.min(1, t / 0.55);
          dirLx = t > 0.55 ? 1 : 0;
          dirLz = t > 0.55 ? 0 : 1;
          showPatient = false;
          edgeAlpha = u < 0.8 ? (u - 0.76) / 0.04 : 1.0;
        }
      }

      const finalTeamScale = pedFade * edgeAlpha;
      sc.teamGroup.visible = finalTeamScale > 0.04 && showStretcher;
      if (sc.teamGroup.visible) {
        const twx = anc.plotOriginX + curLx * anc.cosR + curLz * anc.sinR;
        const twz = anc.plotOriginZ - curLx * anc.sinR + curLz * anc.cosR;
        const wDirX = dirLx * anc.cosR + dirLz * anc.sinR;
        const wDirZ = -dirLx * anc.sinR + dirLz * anc.cosR;

        sc.teamGroup.position.set(twx, SIDEWALK_ELEVATION + 0.02, twz);
        sc.teamGroup.rotation.y = Math.atan2(wDirX, wDirZ);
        sc.teamGroup.scale.setScalar(finalTeamScale);
        sc.stretcherGroup.position.y = gurneyLiftY;
        sc.patientGroup.visible = showPatient;

        if (walking) {
          sc.stridePhase += dt * 4.8;
        }
        if (dAmb < PED_ANIM_DIST) {
          animatePedestrianUnit(
            [
              { fig: sc.rearMedic, holdLeft: true, holdRight: true },
              { fig: sc.frontMedic, holdLeft: true, holdRight: true },
            ],
            null,
            'citizen',
            walking,
            sc.stridePhase,
            dt
          );
        }
      }
    }

    // 6B. Live Sports Matches, Calisthenics, Skate/BMX Tricks, Sandbox Kids & Hot-Dog / Vending Queues!
    const nearActivities: BlockActivityAnchor[] =
      blockActivitySlots.length > 0
        ? getNearbyBlockActivityAnchors(playerX, playerZ, 185)
        : [];
    let nearestFountainDist = 9999;
    let nearestFountainX = 0;
    let nearestFountainZ = 0;
    let nearestFountainColor: THREE.Color | null = null;

    if (blockActivitySlots.length > 0) {
      const prevKeys = blockActivitySlots.map((s) => s.assignedKey);
      for (let sIdx = 0; sIdx < blockActivitySlots.length; sIdx++) {
        blockActivitySlots[sIdx].assignedKey = '';
      }

      for (let aIdx = 0; aIdx < nearActivities.length; aIdx++) {
        const anc = nearActivities[aIdx];
        let chosen: BlockActivitySlot | null = null;
        for (let sIdx = 0; sIdx < blockActivitySlots.length; sIdx++) {
          const cand = blockActivitySlots[sIdx];
          if (cand.kind === anc.kind && cand.assignedKey === '' && prevKeys[sIdx] === anc.key) {
            chosen = cand;
            break;
          }
        }
        if (!chosen) {
          for (let sIdx = 0; sIdx < blockActivitySlots.length; sIdx++) {
            const cand = blockActivitySlots[sIdx];
            if (cand.kind === anc.kind && cand.assignedKey === '') {
              chosen = cand;
              break;
            }
          }
        }
        if (!chosen) continue;

        chosen.assignedKey = anc.key;
        const distAct = Math.hypot(anc.worldX - playerX, anc.worldZ - playerZ);
        if (distAct > BLOCK_ACTIVITY_VISIBILITY_DIST) {
          chosen.root.visible = false;
          continue;
        }
        const actSurf = queryCitySurface(anc.worldX, anc.worldZ, 0);
        chosen.root.visible = true;
        chosen.root.position.set(anc.worldX, actSurf.groundY, anc.worldZ);
        chosen.root.rotation.set(0, anc.rotY, 0);
        chosen.root.scale.setScalar(1);

        const t = elapsedSec + chosen.phaseSeed + (anc.variant % 7) * 1.31;

        if (chosen.kind === 'football_cage') {
          // 4-player enclosed cage football match with live passing & goal shots!
          const passPhase = (t * 0.65) % 4;
          const seg = Math.floor(passPhase);
          const u = passPhase - seg;
          const waypoints: Array<[number, number]> = [
            [-5.2, -2.1],
            [4.8, 1.9],
            [-4.6, 2.3],
            [6.4, -1.6],
          ];
          const [x0, z0] = waypoints[seg];
          const [x1, z1] = waypoints[(seg + 1) % 4];
          const bx = x0 + (x1 - x0) * u;
          const bz = z0 + (z1 - z0) * u;
          const by = 0.21 + Math.sin(u * Math.PI) * 0.58;
          const ball = chosen.balls[0];
          ball.position.set(bx, by, bz);
          ball.rotation.x += dt * 7.5;
          ball.rotation.z -= dt * 5.2;

          const homeBases: Array<[number, number]> = [
            [-5.4, -1.8],
            [4.6, 1.6],
            [-4.2, 2.0],
            [5.8, -1.5],
          ];
          for (let p = 0; p < chosen.figs.length; p++) {
            const fig = chosen.figs[p];
            const [hx, hz] = homeBases[p];
            const chase = p === seg ? 0.42 : 0.18;
            const px = hx + (bx - hx) * chase + Math.sin(t * 1.9 + p * 1.7) * 0.85;
            const pz = hz + (bz - hz) * chase + Math.cos(t * 1.7 + p * 2.1) * 0.65;
            fig.group.position.set(px, 0.08, pz);
            fig.group.rotation.y = Math.atan2(bx - px, bz - pz);
            const runPh = t * 8.4 + p * 1.6;
            const sw = Math.sin(runPh);
            applyAnatomicalWalkLegs(fig, runPh, 0.56, 0.78);
            fig.leftArm.rotation.x = sw * 0.46;
            fig.rightArm.rotation.x = -sw * 0.46;
          }
        } else if (chosen.kind === 'basketball_court') {
          // 3-on-hoop streetball: realistic hand-synced dribble -> parabolic jump-shot -> rim/net SFX!
          const cyc = (t * 0.52) % 2;
          const shooting = cyc >= 1.0;
          const u = shooting ? cyc - 1.0 : cyc;
          const shooterX = 2.6 + Math.sin(t * 0.9) * 1.1;
          const shooterZ = Math.cos(t * 0.7) * 1.8;
          const ball = chosen.balls[0];
          const sFig = chosen.figs[0];
          const s = sFig.baseScale;

          if (!shooting) {
            const dribblePhase = u * 4.0;
            const bounceIdx = Math.floor(dribblePhase);
            const frac = dribblePhase - bounceIdx;
            const arc = 4 * frac * (1 - frac);
            const bx = shooterX + 0.34;
            const bz = shooterZ + 0.16;
            const by = 0.16 + arc * 0.86;
            ball.position.set(bx, by, bz);

            // Track floor bounce SFX when palm drives ball down to asphalt
            if (chosen.lastBballBounceIdx !== bounceIdx) {
              chosen.lastBballBounceIdx = bounceIdx;
              if (distAct < 72 && onBasketballAudio) {
                const bWx = anc.worldX + bx * anc.cosR + bz * anc.sinR;
                const bWz = anc.worldZ - bx * anc.sinR + bz * anc.cosR;
                onBasketballAudio('bounce', bWx, bWz);
              }
            }

            sFig.group.position.set(shooterX, 0.08, shooterZ);
            sFig.group.rotation.y = Math.atan2(8.28 - shooterX, -shooterZ);
            // Two-bone IK: right hand meets top of ball smoothly during dribble apex
            const handFollowY = Math.max(0.82, Math.min(1.16, by + 0.15));
            _ikTargetR.set(0.24 / s, (handFollowY - 0.08) / s, 0.28 / s);
            _ikPoleR.set(0.18, 0.25, -0.85);
            solveTwoBoneIK(sFig.rightArm, sFig.rightForearm, _ikTargetR, _ikPoleR, -1, 0.21, 0.205, 0.08, 2.62);
            sFig.leftArm.rotation.set(-0.52, 0, -0.18);
            sFig.leftForearm.rotation.set(-0.62, 0, 0);
            sFig.leftLeg.rotation.set(-0.18, 0, 0);
            sFig.rightLeg.rotation.set(-0.14, 0, 0);
            sFig.leftShin.rotation.set(0.28, 0, 0);
            sFig.rightShin.rotation.set(0.24, 0, 0);
          } else {
            const bx = shooterX + (8.22 - shooterX) * u;
            const bz = shooterZ * (1 - u);
            const by = 1.95 + (3.08 - 1.95) * u + Math.sin(u * Math.PI) * 1.95;
            ball.position.set(bx, by, bz);

            const shotEpoch = Math.floor(t * 0.26);
            if (u > 0.9 && chosen.lastBballRimEpoch !== shotEpoch) {
              chosen.lastBballRimEpoch = shotEpoch;
              if (distAct < 72 && onBasketballAudio) {
                const rimWx = anc.worldX + 8.28 * anc.cosR;
                const rimWz = anc.worldZ - 8.28 * anc.sinR;
                onBasketballAudio('rim', rimWx, rimWz);
              }
            }

            const jumpY = u < 0.42 ? Math.sin((u / 0.42) * Math.PI) * 0.36 : 0;
            sFig.group.position.set(shooterX, 0.08 + jumpY, shooterZ);
            sFig.group.rotation.y = Math.atan2(8.28 - shooterX, -shooterZ);
            sFig.rightArm.rotation.set(u < 0.55 ? -2.45 : -0.65, 0, 0);
            sFig.rightForearm.rotation.set(u < 0.55 ? -0.35 : -0.45, 0, 0);
            sFig.leftArm.rotation.set(-0.55, 0, 0);
            const jumpFlex = jumpY > 0.05 ? 0.42 : 0.14;
            sFig.leftLeg.rotation.set(-jumpFlex * 0.5, 0, 0);
            sFig.rightLeg.rotation.set(-jumpFlex * 0.5, 0, 0);
            sFig.leftShin.rotation.set(jumpFlex, 0, 0);
            sFig.rightShin.rotation.set(jumpFlex, 0, 0);
          }
          ball.rotation.x += dt * 6.0;

          for (let d = 1; d < chosen.figs.length; d++) {
            const df = chosen.figs[d];
            const dx = (d === 1 ? 5.2 : -1.8) + Math.sin(t * 1.6 + d * 2.2) * 1.15;
            const dz = (d === 1 ? -1.7 : 1.9) + Math.cos(t * 1.4 + d * 1.9) * 1.05;
            df.group.position.set(dx, 0.08, dz);
            df.group.rotation.y = Math.atan2(ball.position.x - dx, ball.position.z - dz);
            const dPh = t * 7.2 + d * 2.1;
            const sw = Math.sin(dPh);
            applyAnatomicalWalkLegs(df, dPh, 0.44, 0.7);
            df.leftArm.rotation.x = -0.65 + sw * 0.25;
            df.rightArm.rotation.x = -0.65 - sw * 0.25;
          }
        } else if (chosen.kind === 'workout_gym') {
          // 1) Turnikman doing pull-ups with Two-Bone IK locking BOTH hands flush onto high bar (-3.6 ± 0.24, y=2.38, 0)!
          const pullFig = chosen.figs[0];
          const pullWave = 0.5 + 0.5 * Math.sin(t * 2.35);
          const pullS = pullFig.baseScale;
          const pullBodyY = 2.38 - (1.69 - pullWave * 0.26) * pullS;
          pullFig.group.position.set(-3.6, pullBodyY, 0.05);
          pullFig.group.rotation.y = 0;
          const barRelY = (2.38 - pullBodyY) / pullS;
          const gripHalfX = 0.24 / pullS;
          _ikTargetL.set(-gripHalfX, barRelY, -0.05 / pullS);
          _ikTargetR.set(gripHalfX, barRelY, -0.05 / pullS);
          _ikPoleL.set(-0.22, 0.28, 0.85);
          _ikPoleR.set(0.22, 0.28, 0.85);
          solveTwoBoneIK(pullFig.leftArm, pullFig.leftForearm, _ikTargetL, _ikPoleL, -1, 0.21, 0.205, 0.06, 2.62);
          solveTwoBoneIK(pullFig.rightArm, pullFig.rightForearm, _ikTargetR, _ikPoleR, -1, 0.21, 0.205, 0.06, 2.62);
          pullFig.leftLeg.rotation.set(-0.22, 0, 0);
          pullFig.rightLeg.rotation.set(-0.22, 0, 0);
          pullFig.leftShin.rotation.set(0.68, 0, 0);
          pullFig.rightShin.rotation.set(0.68, 0, 0);

          // 2) Parallel-bars athlete doing triceps dips with Two-Bone IK locking hands flush onto bars at (3.4, y=1.34, -1.6 ± 0.32)!
          const dipFig = chosen.figs[1];
          const dipWave = 0.5 + 0.5 * Math.sin(t * 2.8 + 1.2);
          const dipS = dipFig.baseScale;
          const dipBodyY = 0.28 + dipWave * 0.18;
          dipFig.group.position.set(3.4, dipBodyY, -1.6);
          dipFig.group.rotation.y = Math.PI / 2;
          const dipRelY = (1.34 - dipBodyY) / dipS;
          const railHalfX = 0.32 / dipS;
          _ikTargetL.set(-railHalfX, dipRelY, 0);
          _ikTargetR.set(railHalfX, dipRelY, 0);
          _ikPoleL.set(-0.24, 0.18, -0.95);
          _ikPoleR.set(0.24, 0.18, -0.95);
          solveTwoBoneIK(dipFig.leftArm, dipFig.leftForearm, _ikTargetL, _ikPoleL, -1, 0.21, 0.205, 0.06, 2.62);
          solveTwoBoneIK(dipFig.rightArm, dipFig.rightForearm, _ikTargetR, _ikPoleR, -1, 0.21, 0.205, 0.06, 2.62);
          dipFig.leftLeg.rotation.set(-0.18, 0, 0);
          dipFig.rightLeg.rotation.set(-0.18, 0, 0);
          dipFig.leftShin.rotation.set(1.15, 0, 0);
          dipFig.rightShin.rotation.set(1.15, 0, 0);

          // 3) Athlete doing deep athletic squats on workout mat (0.4, 2.5)
          const sqFig = chosen.figs[2];
          const sqWave = 0.5 + 0.5 * Math.sin(t * 2.6 + 2.4);
          sqFig.group.position.set(0.4, 0.08 - sqWave * 0.28, 2.5);
          sqFig.group.rotation.y = Math.PI;
          sqFig.leftLeg.rotation.set(-sqWave * 0.95, 0, 0);
          sqFig.rightLeg.rotation.set(-sqWave * 0.95, 0, 0);
          sqFig.leftShin.rotation.set(sqWave * 1.45, 0, 0);
          sqFig.rightShin.rotation.set(sqWave * 1.45, 0, 0);
          sqFig.leftArm.rotation.x = -0.35 - sqWave * 1.05;
          sqFig.rightArm.rotation.x = -0.35 - sqWave * 1.05;
        } else if (chosen.kind === 'tennis_court') {
          // Live baseline tennis rally across the net!
          const rally = (t * 0.78) % 2;
          const toRight = rally < 1;
          const u = toRight ? rally : rally - 1;
          const zStart = Math.sin(Math.floor(t * 0.78) * 1.9) * 2.2;
          const zEnd = Math.sin((Math.floor(t * 0.78) + 1) * 1.9) * 2.2;
          const bx = toRight ? -7.4 + 14.8 * u : 7.4 - 14.8 * u;
          const bz = zStart + (zEnd - zStart) * u;
          const by = 0.92 + Math.sin(u * Math.PI) * 1.15;
          chosen.balls[0].position.set(bx, by, bz);

          const pLeft = chosen.figs[0];
          const pRight = chosen.figs[1];
          const leftTargetZ = toRight ? zStart : zEnd;
          const rightTargetZ = toRight ? zEnd : zStart;
          pLeft.group.position.set(-7.8, 0.08, leftTargetZ * 0.85);
          pLeft.group.rotation.y = Math.PI / 2;
          pRight.group.position.set(7.8, 0.08, rightTargetZ * 0.85);
          pRight.group.rotation.y = -Math.PI / 2;

          const leftSwing = toRight && u < 0.28 ? Math.sin((u / 0.28) * Math.PI) : 0;
          const rightSwing = !toRight && u < 0.28 ? Math.sin((u / 0.28) * Math.PI) : 0;
          pLeft.rightArm.rotation.set(-0.45 - leftSwing * 0.95, 0, -0.35 + leftSwing * 0.55);
          pRight.rightArm.rotation.set(-0.45 - rightSwing * 0.95, 0, -0.35 + rightSwing * 0.55);
          applyAnatomicalWalkLegs(pLeft, t * 6.5, 0.22, 0.36);
          applyAnatomicalWalkLegs(pRight, t * 6.5 + Math.PI, 0.22, 0.36);
        } else if (chosen.kind === 'ping_pong_zone') {
          // Fast table-tennis rallies on BOTH outdoor tables (-3.3 and +3.3)!
          for (let tb = 0; tb < 2; tb++) {
            const tableX = tb === 0 ? -3.3 : 3.3;
            const fast = (t * (1.85 + tb * 0.28) + tb * 0.7) % 2;
            const toPosZ = fast < 1;
            const u = toPosZ ? fast : fast - 1;
            const lat = Math.sin((t + tb) * 2.4) * 0.42;
            const bz = toPosZ ? -1.28 + 2.56 * u : 1.28 - 2.56 * u;
            const by = 0.86 + Math.abs(Math.sin(u * Math.PI * 2)) * 0.26;
            chosen.balls[tb].position.set(tableX + lat * 0.65, by, bz);

            const pA = chosen.figs[tb * 2];
            const pB = chosen.figs[tb * 2 + 1];
            pA.group.position.set(tableX + lat * 0.5, 0.04, -1.66);
            pA.group.rotation.y = 0;
            pB.group.position.set(tableX - lat * 0.5, 0.04, 1.66);
            pB.group.rotation.y = Math.PI;
            pA.rightArm.rotation.x = -0.52 - (toPosZ && u < 0.35 ? 0.55 : 0);
            pB.rightArm.rotation.x = -0.52 - (!toPosZ && u < 0.35 ? 0.55 : 0);
          }
        } else if (chosen.kind === 'skate_bmx_park') {
          // Real Skate & BMX Quarter-Pipe Ramp Ascent + Aerial Tricks above Coping + Funbox Jump!
          const evalParkProfile = (lx: number, overFunbox: boolean) => {
            const ax = Math.abs(lx);
            const sgn = lx >= 0 ? 1 : -1;
            if (ax > 6.85) {
              // Curved quarter-pipe transition from x=6.85 (y=0.04) up to coping at x=8.55 (y=1.56)
              const uRamp = Math.min(1, (ax - 6.85) / 1.7);
              const y = 0.04 + uRamp * uRamp * 1.52;
              const dydx = sgn * ((2 * uRamp * 1.52) / 1.7);
              return { y, slopeAngle: Math.atan(dydx) };
            }
            if (overFunbox && ax < 3.05) {
              if (ax <= 1.28) {
                return { y: 0.84, slopeAngle: 0 };
              }
              const uBox = 1 - (ax - 1.28) / (3.05 - 1.28);
              const y = 0.04 + uBox * 0.8;
              const dydx = -sgn * (0.8 / (3.05 - 1.28));
              return { y, slopeAngle: Math.atan(dydx) };
            }
            return { y: 0.04, slopeAngle: 0 };
          };

          if (chosen.bmxUnit) {
            // Full cycle: ride left->right up right quarter-pipe -> Aerial Backflip above coping -> ride right->left over funbox -> Aerial 360 Air on left quarter-pipe!
            const cyc = (t * 0.26) % 2;
            const half = cyc < 1 ? 0 : 1;
            const u = half === 0 ? cyc : cyc - 1;
            let bx = 0;
            let by = 0.04;
            let dir: -1 | 1 = 1;
            let trickPitch = 0;
            let trickYaw = 0;
            let trickRoll = 0;

            if (u < 0.72) {
              // Riding across park & up quarter-pipe wall!
              const rT = u / 0.72;
              dir = half === 0 ? 1 : -1;
              bx = dir > 0 ? -8.45 + 16.9 * rT : 8.45 - 16.9 * rT;
              const prof = evalParkProfile(bx, true);
              // Launch arc over central funbox!
              const funAir =
                Math.abs(bx) < 2.65
                  ? Math.sin(((2.65 - Math.abs(bx)) / 5.3) * Math.PI) * 0.95
                  : 0;
              by = prof.y + funAir;
              trickPitch = -dir * prof.slopeAngle;
              if (funAir > 0.25) {
                // Tabletop / Barspin Whip in mid-air over funbox!
                trickRoll = Math.sin(((bx + 2.65) / 5.3) * Math.PI) * 0.62;
              }
            } else {
              // Blasting vertically ABOVE quarter-pipe coping (x = ±8.45, y = 1.56 -> 2.85 -> 1.56)!
              const airU = (u - 0.72) / 0.28;
              const wallSign = half === 0 ? 1 : -1;
              bx = wallSign * (8.45 - Math.sin(airU * Math.PI) * 0.25);
              by = 1.56 + Math.sin(airU * Math.PI) * 1.28;
              dir = airU < 0.5 ? (wallSign as -1 | 1) : (-wallSign as -1 | 1);
              if (half === 0) {
                // Full 360° BMX Backflip above right quarter-pipe!
                trickPitch = -airU * Math.PI * 2;
              } else {
                // Full 360° Alley-Oop Spin above left quarter-pipe!
                trickYaw = airU * Math.PI * 2;
                trickPitch = -Math.sin(airU * Math.PI) * 0.45;
              }
            }

            const baseYaw = (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + trickYaw;
            chosen.bmxUnit.group.position.set(bx, by, -1.8);
            chosen.bmxUnit.group.rotation.set(0, baseYaw, 0);
            animatePedestrianUnit(
              chosen.bmxUnit.members,
              null,
              'bmx_rider',
              true,
              t * 9.5,
              dt,
              chosen.bmxUnit.microMobility,
              6.2
            );
            if (chosen.bmxUnit.microMobility) {
              chosen.bmxUnit.microMobility.tiltGroup.rotation.set(trickPitch, 0, trickRoll);
            }
          }

          if (chosen.skaterUnit) {
            // Skateboarder: rides quarter-pipe to quarter-pipe at lz = +1.85, launching Indy Grab airs above coping + Kickflip in flat!
            const skCyc = (t * 0.29 + 0.85) % 2;
            const sHalf = skCyc < 1 ? 0 : 1;
            const su = sHalf === 0 ? skCyc : skCyc - 1;
            let sx = 0;
            let sy = 0.04;
            let sDir: -1 | 1 = 1;
            let boardPitch = 0;
            let boardRoll = 0;
            let airSpinYaw = 0;
            let grabbing = false;

            if (su < 0.74) {
              const rT = su / 0.74;
              sDir = sHalf === 0 ? 1 : -1;
              sx = sDir > 0 ? -8.4 + 16.8 * rT : 8.4 - 16.8 * rT;
              const prof = evalParkProfile(sx, false);
              // Mid-flat Kickflip pop around |sx| < 1.8!
              const flatFlip =
                Math.abs(sx) < 1.85 ? 1 - Math.abs(sx) / 1.85 : 0;
              const ollieY = Math.sin(flatFlip * Math.PI) * 0.62;
              sy = prof.y + ollieY;
              boardPitch = -sDir * prof.slopeAngle;
              if (flatFlip > 0.05) {
                boardRoll = flatFlip * Math.PI * 2;
              }
            } else {
              // Aerial Indy Grab + 180° Kickturn above quarter-pipe coping!
              const airU = (su - 0.74) / 0.26;
              const wallSign = sHalf === 0 ? 1 : -1;
              sx = wallSign * (8.4 - Math.sin(airU * Math.PI) * 0.22);
              sy = 1.56 + Math.sin(airU * Math.PI) * 0.98;
              sDir = wallSign as -1 | 1;
              airSpinYaw = -wallSign * airU * Math.PI;
              boardPitch = -Math.sin(airU * Math.PI) * 0.38;
              boardRoll = Math.sin(airU * Math.PI) * 0.42;
              grabbing = true;
            }

            chosen.skaterUnit.group.position.set(sx, sy, 1.85);
            chosen.skaterUnit.group.rotation.set(
              0,
              (sDir > 0 ? Math.PI / 2 : -Math.PI / 2) + airSpinYaw,
              0
            );
            animatePedestrianUnit(
              chosen.skaterUnit.members,
              null,
              'skater',
              true,
              t * 8.4,
              dt,
              chosen.skaterUnit.microMobility,
              5.0
            );
            if (chosen.skaterUnit.microMobility) {
              chosen.skaterUnit.microMobility.tiltGroup.rotation.set(boardPitch, 0, boardRoll);
            }
            if (grabbing && chosen.skaterUnit.members[0]) {
              const sf = chosen.skaterUnit.members[0].fig;
              sf.leftLeg.rotation.x = -0.82;
              sf.rightLeg.rotation.x = -0.78;
              sf.leftShin.rotation.x = 1.15;
              sf.rightShin.rotation.x = 1.12;
              sf.rightArm.rotation.x = -0.95;
            }
          }
        } else if (chosen.kind === 'kids_sandbox_playground') {
          // Kids sculpting sandcastles in sandbox + child swinging on swing + parent watching!
          const sandBoy = chosen.figs[0];
          const sandGirl = chosen.figs[1];
          const parentFig = chosen.figs[2];
          sandBoy.leftArm.rotation.x = -0.68 + Math.sin(t * 4.2) * 0.28;
          sandBoy.rightArm.rotation.x = -0.68 - Math.sin(t * 4.2) * 0.28;
          sandGirl.leftArm.rotation.x = -0.65 - Math.cos(t * 3.8) * 0.26;
          sandGirl.rightArm.rotation.x = -0.65 + Math.cos(t * 3.8) * 0.26;
          parentFig.headGroup.rotation.y = Math.sin(t * 0.85) * 0.28;
          if (chosen.swingPivot) {
            const swAng = Math.sin(t * 2.35) * 0.42;
            chosen.swingPivot.rotation.x = swAng;
            const swingChild = chosen.figs[3];
            swingChild.leftShin.rotation.x = -0.25 + swAng * 0.45;
            swingChild.rightShin.rotation.x = -0.25 + swAng * 0.45;
          }
        } else if (chosen.kind === 'hotdog_stand') {
          // Street-food Kiosk («ХОТ-ДОГ • БУРГЕР • ШАУРМА»): guaranteed single-file queue of 3..5 buyers + world-space obstacle avoidance
          const hs = chosen.hotdogState;
          const vendor = chosen.figs[0];

          if (hs) {
            const wavePhase = t * 0.14 + hs.wavePhaseOffset + chosen.phaseSeed * 1.1;
            const wave =
              0.62 * Math.sin(wavePhase) +
              0.38 * Math.cos(t * 0.083 + chosen.phaseSeed * 2.3);
            const targetQ = Math.max(2, Math.min(4, Math.round(3.1 + wave * 0.9)));

            if (!hs.init) {
              hs.init = true;
              const initQ = Math.min(3, targetQ);
              for (let q = 0; q < hs.custs.length; q++) {
                const c = hs.custs[q];
                if (q < initQ) {
                  c.mode = 'queued';
                  c.lx = q % 2 === 0 ? -0.09 : 0.09;
                  c.lz = 1.32 + q * 0.92;
                  c.yaw = Math.PI;
                  c.worldX = anc.worldX + c.lx * anc.cosR + c.lz * anc.sinR;
                  c.worldZ = anc.worldZ - c.lx * anc.sinR + c.lz * anc.cosR;
                  c.headingYaw = anc.rotY + Math.PI;
                  c.avoidSide = 0;
                  c.avoidTimer = 0;
                  c.stuckTimer = 0;
                  c.lastWpDist = 999;
                  c.detourTimer = 0;
                  c.arrivalAgeSec = 0;
                  c.worldWaypoints = [];
                  c.wpIdx = 0;
                  c.originDoorTimer = 0;
                } else {
                  c.mode = 'absent';
                }
              }
            }

            let activeQueued = 0;
            let activeArriving = 0;
            for (let q = 0; q < hs.custs.length; q++) {
              if (hs.custs[q].mode === 'queued') activeQueued++;
              else if (hs.custs[q].mode === 'arriving') activeArriving++;
            }

            hs.spawnCooldown = Math.max(0, hs.spawnCooldown - dt);
            const wantNewBuyer = activeQueued + activeArriving < targetQ;
            if (wantNewBuyer && hs.spawnCooldown <= 0) {
              for (let offset = 0; offset < hs.custs.length; offset++) {
                const q = (hs.arrivalCursor + offset) % hs.custs.length;
                const c = hs.custs[q];
                if (c.mode === 'absent') {
                  const hotdogOwnerId = `${chosen.assignedKey}:hd:${q}`;
                  const origin = pickHiddenQueueOrigin(
                    anc,
                    0,
                    HOTDOG_FRONT_APRON_Z,
                    q + hs.lastServedEpoch + Math.floor(t),
                    hotdogOwnerId,
                    elapsedSec
                  );
                  c.mode = 'arriving';
                  c.lx = origin.startLx;
                  c.lz = origin.startLz;
                  c.worldX = anc.worldX + c.lx * anc.cosR + c.lz * anc.sinR;
                  c.worldZ = anc.worldZ - c.lx * anc.sinR + c.lz * anc.cosR;
                  c.headingYaw = anc.rotY + Math.PI;
                  c.avoidSide = 0;
                  c.avoidTimer = 0;
                  c.stuckTimer = 0;
                  c.lastWpDist = 999;
                  c.detourTimer = 0;
                  c.arrivalAgeSec = 0;
                  c.worldWaypoints = origin.worldWaypoints;
                  c.wpIdx = 0;
                  c.originPorchKey = origin.originPorchKey;
                  c.originDoorX = origin.originDoorX;
                  c.originDoorZ = origin.originDoorZ;
                  c.originDoorTimer = origin.originDoorTimer;
                  c.walkSpeed = HOTDOG_NAMED_CUSTOMERS[q]?.appearance.walkSpeedMps ?? 1.38;
                  hs.arrivalCursor = (q + 1) % hs.custs.length;
                  hs.spawnCooldown = 2.4 + ((q + hs.lastServedEpoch) % 3) * 0.9;
                  break;
                }
              }
            }

            // Serve front-ranked buyer with real hot-dog or burger (passing exact named preferredOutcome!)
            if (activeQueued > 0) {
              hs.serveTimer -= dt;
              if (hs.serveTimer <= 0) {
                let frontIdx = -1;
                let minLz = 999;
                for (let q = 0; q < hs.custs.length; q++) {
                  if (hs.custs[q].mode === 'queued' && hs.custs[q].lz < minLz) {
                    minLz = hs.custs[q].lz;
                    frontIdx = q;
                  }
                }
                if (frontIdx >= 0) {
                  const servedCust = hs.custs[frontIdx];
                  const startWx = anc.worldX + servedCust.lx * anc.cosR + servedCust.lz * anc.sinR;
                  const startWz = anc.worldZ - servedCust.lx * anc.sinR + servedCust.lz * anc.cosR;
                  const foodChoice: 'hotdog' | 'burger' = hs.lastServedEpoch % 3 === 1 ? 'burger' : 'hotdog';
                  if (dispatchServedBuyer(startWx, startWz, hs.lastServedEpoch + 1, foodChoice, anc, servedCust.appearance, servedCust.preferredOutcome)) {
                    servedCust.mode = 'absent';
                    hs.lastServedEpoch++;
                    hs.serveTimer = 5.8 + ((Math.floor(t * 7) + hs.lastServedEpoch) % 4) * 1.1;
                  } else {
                    hs.serveTimer = 0.7;
                  }
                }
              }
            }

            let qOrderCount = 0;
            for (let q = 0; q < hs.custs.length; q++) {
              if (hs.custs[q].mode === 'queued') qOrderCount++;
            }

            if (qOrderCount > 0) {
              vendor.group.rotation.y = Math.sin(t * 1.45) * 0.28;
              vendor.rightArm.rotation.x = -0.68 + Math.sin(t * 3.8) * 0.24;
              vendor.rightForearm.rotation.x = -0.82 + Math.cos(t * 3.8) * 0.16;
              vendor.leftArm.rotation.x = -0.52 - Math.cos(t * 2.9) * 0.18;
              vendor.headGroup.rotation.x = 0.08;
            } else {
              vendor.group.rotation.y = Math.sin(t * 0.55) * 0.52;
              vendor.rightArm.rotation.x = vendor.restRightArmX - 0.18 * Math.sin(t * 2.1);
              vendor.leftArm.rotation.x = vendor.restLeftArmX;
              vendor.headGroup.rotation.x = 0.12;
            }

            for (let q = 0; q < hs.custs.length; q++) {
              const c = hs.custs[q];
              const hotdogOwnerId = `${chosen.assignedKey}:hd:${q}`;
              const qFig = chosen.figs[1 + q];
              if (!qFig) continue;
              if (c.mode === 'absent') {
                if (c.originPorchKey) {
                  releasePorch(c.originPorchKey, hotdogOwnerId, elapsedSec);
                  c.originPorchKey = '';
                }
                qFig.group.visible = false;
                c.originDoorTimer = 0;
                continue;
              }
              qFig.group.visible = true;
              if (c.originDoorTimer > 0) c.originDoorTimer = Math.max(0, c.originDoorTimer - dt);

              let goalX = c.lx;
              let goalZ = c.lz;
              const followingWorldPath =
                c.mode === 'arriving' && c.worldWaypoints.length > 0 && c.wpIdx < c.worldWaypoints.length;
              if (followingWorldPath) {
                const wp = c.worldWaypoints[c.wpIdx];
                [goalX, goalZ] = worldToAnchorLocal(wp[0], wp[1], anc);
              } else if (c.mode === 'arriving') {
                goalX = q % 2 === 0 ? -0.09 : 0.09;
                goalZ = 1.32 + Math.min(5, activeQueued) * 0.92;
              } else {
                let rank = 0;
                for (let o = 0; o < hs.custs.length; o++) {
                  if (o !== q && hs.custs[o].mode === 'queued') {
                    if (hs.custs[o].lz < c.lz || (Math.abs(hs.custs[o].lz - c.lz) < 0.01 && o < q)) {
                      rank++;
                    }
                  }
                }
                goalX = rank % 2 === 0 ? -0.09 : 0.09;
                goalZ = 1.32 + rank * 0.92;
              }

              const goalWx = anc.worldX + goalX * anc.cosR + goalZ * anc.sinR;
              const goalWz = anc.worldZ - goalX * anc.sinR + goalZ * anc.cosR;

              if (c.mode === 'arriving') {
                c.arrivalAgeSec += dt;
                c.worldX = anc.worldX + c.lx * anc.cosR + c.lz * anc.sinR;
                c.worldZ = anc.worldZ - c.lx * anc.sinR + c.lz * anc.cosR;
                const dGoal = Math.hypot(goalWx - c.worldX, goalWz - c.worldZ);
                const moving = followingWorldPath ? dGoal > 0.65 : dGoal > 0.24;

                if (moving && c.arrivalAgeSec < 24.0) {
                  const moveRes = stepNpcWithAvoidance(
                    c,
                    goalWx,
                    goalWz,
                    c.walkSpeed,
                    dt,
                    0.36,
                    0,
                    0,
                    c.wpIdx >= 1
                  );
                  [c.lx, c.lz] = worldToAnchorLocal(c.worldX, c.worldZ, anc);
                  c.yaw = c.headingYaw - anc.rotY;
                  if (moveRes.actualSpeed >= MIN_WALK_ACTUAL_SPEED_MPS) {
                    c.stride += dt * c.walkSpeed * 5.0;
                    const sw = Math.sin(c.stride) * 0.36;
                    applyAnatomicalWalkLegs(qFig, c.stride, 0.36, 0.64);
                    qFig.rightArm.rotation.x = -sw * 0.25;
                  } else {
                    applyAnatomicalStandLegs(qFig);
                  }
                  if (followingWorldPath && moveRes.advancedWp) {
                    c.wpIdx++;
                    if (c.wpIdx >= 2 && c.originPorchKey) {
                      releasePorch(c.originPorchKey, hotdogOwnerId, elapsedSec);
                      c.originPorchKey = '';
                    }
                  }
                } else if (followingWorldPath && c.arrivalAgeSec < 24.0) {
                  c.wpIdx++;
                  c.avoidSide = 0;
                  c.avoidTimer = 0;
                  c.stuckTimer = 0;
                  c.lastWpDist = 999;
                  c.detourTimer = 0;
                  if (c.wpIdx >= 2 && c.originPorchKey) {
                    releasePorch(c.originPorchKey, hotdogOwnerId, elapsedSec);
                    c.originPorchKey = '';
                  }
                } else {
                  if (c.arrivalAgeSec >= 24.0) {
                    c.lx = 0;
                    c.lz = HOTDOG_FRONT_APRON_Z;
                  }
                  c.mode = 'queued';
                  c.arrivalAgeSec = 0;
                  if (c.originPorchKey) {
                    releasePorch(c.originPorchKey, hotdogOwnerId, elapsedSec);
                    c.originPorchKey = '';
                  }
                }
              } else {
                const dx = goalX - c.lx;
                const dz = goalZ - c.lz;
                const d = Math.hypot(dx, dz);
                if (d > 0.09) {
                  const prevLx = c.lx;
                  const prevLz = c.lz;
                  const step = Math.min(d, c.walkSpeed * dt);
                  c.lx += (dx / d) * step;
                  c.lz += (dz / d) * step;
                  c.yaw = dampAngle(c.yaw, Math.atan2(dx, dz), 12.0, dt);
                  const hdQSpeed = dt > 1e-4 ? Math.hypot(c.lx - prevLx, c.lz - prevLz) / dt : 0;
                  if (hdQSpeed >= MIN_WALK_ACTUAL_SPEED_MPS) {
                    c.stride += dt * c.walkSpeed * 5.0;
                    const sw = Math.sin(c.stride) * 0.36;
                    applyAnatomicalWalkLegs(qFig, c.stride, 0.36, 0.64);
                    qFig.rightArm.rotation.x = -sw * 0.25;
                  } else {
                    applyAnatomicalStandLegs(qFig);
                  }
                } else {
                  c.yaw = Math.PI + Math.sin(t * 0.8 + q * 1.1) * 0.1;
                  applyAnatomicalStandLegs(qFig);
                  qFig.rightArm.rotation.x = c.lz < 1.85 ? -0.78 + Math.sin(t * 2.2) * 0.12 : qFig.restRightArmX;
                }
              }

              let cWx = anc.worldX + c.lx * anc.cosR + c.lz * anc.sinR;
              let cWz = anc.worldZ - c.lx * anc.sinR + c.lz * anc.cosR;
              if (c.mode === 'arriving' && c.wpIdx >= 2) {
                if (resolveAllStaticForNpc(cWx, cWz, 0.36, _npcColOut)) {
                  cWx = _npcColOut.resolvedX;
                  cWz = _npcColOut.resolvedZ;
                }
                clampPedestrianToSidewalkOrZebra(cWx, cWz, _pedSafeOut);
                cWx = _pedSafeOut[0];
                cWz = _pedSafeOut[1];
                [c.lx, c.lz] = worldToAnchorLocal(cWx, cWz, anc);
              }
              c.worldX = cWx;
              c.worldZ = cWz;
              const cGround = queryResidentialPorchElevation(cWx, cWz) ?? queryCitySurface(cWx, cWz, 0).groundY;
              qFig.group.scale.setScalar(qFig.baseScale);
              qFig.group.position.set(c.lx, cGround - actSurf.groundY + 0.012, c.lz);
              qFig.group.rotation.y = c.yaw;
            }
          }
        } else if (chosen.kind === 'drink_vending_bank') {
          if (chosen.vendingState) {
            updateSidewalkQueueScene(
              chosen.vendingState,
              chosen.figs,
              t,
              dt,
              elapsedSec,
              `${chosen.assignedKey}:vend`,
              chosen.phaseSeed,
              (q, sc) => ((q + sc) % 2 === 0 ? -0.66 : 0.66),
              1.18,
              0.88,
              -1.18,
              anc,
              actSurf.groundY,
              chosen.drinkMeshes,
              (servedCust) => {
                const startWx = anc.worldX + servedCust.lx * anc.cosR + servedCust.lz * anc.sinR;
                const startWz = anc.worldZ - servedCust.lx * anc.sinR + servedCust.lz * anc.cosR;
                return dispatchServedBuyer(startWx, startWz, chosen.vendingState?.serveCount ?? 0, 'drink', anc, servedCust.appearance);
              }
            );
          }
        } else if (chosen.kind === 'mobile_payment_terminal') {
          if (chosen.paymentState) {
            updateSidewalkQueueScene(
              chosen.paymentState,
              chosen.figs,
              t,
              dt,
              elapsedSec,
              `${chosen.assignedKey}:pay`,
              chosen.phaseSeed,
              (q, sc) => ((q + sc) % 2 === 0 ? -0.34 : 0.34),
              1.14,
              0.86,
              -1.14,
              anc,
              actSurf.groundY,
              undefined,
              (servedCust) => {
                const startWx = anc.worldX + servedCust.lx * anc.cosR + servedCust.lz * anc.sinR;
                const startWz = anc.worldZ - servedCust.lx * anc.sinR + servedCust.lz * anc.cosR;
                return dispatchServedBuyer(
                  startWx,
                  startWz,
                  chosen.paymentState?.serveCount ?? 0,
                  'phone',
                  anc,
                  servedCust.appearance,
                  servedCust.preferredOutcome
                );
              }
            );
          }
        } else if (chosen.kind === 'gardener_flowerbed') {
          // Municipal Gardener moving cleanly around flowerbed curb (r=2.66m), pausing at each shrub to snip foliage with horizontal articulated shears!
          const gardener = chosen.figs[0];
          const cyc6 = ((t * 0.18 + chosen.phaseSeed) % 6 + 6) % 6;
          const shrubIdx = Math.floor(cyc6);
          const localU = cyc6 - shrubIdx;
          // Anchor rotY alignment of 6 boxwood topiary bushes (`i/6 * 2PI`): pause 0..0.68 to snip, walk 0.68..1.0 to next bush
          const curAng = (shrubIdx / 6) * Math.PI * 2;
          const nextAng = ((shrubIdx + 1) / 6) * Math.PI * 2;
          const walkProg = localU > 0.68 ? (localU - 0.68) / 0.32 : 0;
          const smoothWalk = walkProg * walkProg * (3 - 2 * walkProg);
          const gAng = curAng + (nextAng - curAng) * smoothWalk;
          const walking = walkProg > 0.02 && walkProg < 0.98;
          const orbitR = walking ? 2.74 : 2.62;
          const gx = Math.cos(gAng) * orbitR;
          const gz = Math.sin(gAng) * orbitR;
          gardener.group.position.set(gx, 0.02, gz);
          gardener.group.rotation.y = walking
            ? Math.atan2(-Math.sin(gAng), Math.cos(gAng))
            : Math.atan2(-gx, -gz);

          if (!walking) {
            // Reach horizontally right into the r=1.66±0.56 shrub edge and open/close shear blades + horizontal trimming sweep!
            const snipCycle = Math.sin(t * 9.5);
            const openAmt = 0.02 + Math.max(0, snipCycle) * 0.24;
            const trimSweep = Math.sin(t * 2.2) * 0.16;
            gardener.rightArm.rotation.x = -0.96;
            gardener.rightArm.rotation.z = -0.05 + trimSweep * 0.35;
            gardener.rightArm.rotation.y = trimSweep;
            gardener.rightForearm.rotation.x = -0.44;
            gardener.leftArm.rotation.x = -0.88;
            gardener.leftArm.rotation.z = 0.08 + trimSweep * 0.25;
            gardener.leftForearm.rotation.x = -0.52;
            gardener.headGroup.rotation.x = 0.24;
            if (gardener.shearPivotL) gardener.shearPivotL.rotation.z = openAmt;
            if (gardener.shearPivotR) gardener.shearPivotR.rotation.z = -openAmt;

            // Animate freshly clipped green leaf chips fluttering onto flowerbed rim
            if (chosen.trimLeaves && chosen.trimLeaves.length > 0) {
              const bx = Math.cos(curAng) * 1.98;
              const bz = Math.sin(curAng) * 1.98;
              for (let lc = 0; lc < chosen.trimLeaves.length; lc++) {
                const leaf = chosen.trimLeaves[lc];
                const fallT = ((t * 1.35 + lc * 0.23) % 1 + 1) % 1;
                leaf.visible = fallT < 0.92;
                leaf.position.set(
                  bx + Math.sin(t * 6 + lc * 1.7) * 0.14,
                  THREE.MathUtils.lerp(0.92, 0.48, fallT),
                  bz + Math.cos(t * 5 + lc * 2.1) * 0.14
                );
                leaf.rotation.set(t * 5 + lc, t * 4, lc);
              }
            }
          } else {
            gardener.rightArm.rotation.set(-0.42, 0, -0.08);
            gardener.rightForearm.rotation.x = -0.62;
            gardener.leftArm.rotation.set(-0.22, 0, 0.08);
            gardener.leftForearm.rotation.x = -0.25;
            gardener.headGroup.rotation.x = 0.04;
            if (gardener.shearPivotL) gardener.shearPivotL.rotation.z = 0.04;
            if (gardener.shearPivotR) gardener.shearPivotR.rotation.z = -0.04;
            if (chosen.trimLeaves) {
              for (let lc = 0; lc < chosen.trimLeaves.length; lc++) chosen.trimLeaves[lc].visible = false;
            }
          }
          if (walking) {
            applyAnatomicalWalkLegs(gardener, t * 5.8, 0.34, 0.62);
          } else {
            applyAnatomicalStandLegs(gardener);
          }
        } else if (chosen.kind === 'courtyard_sweeper') {
          // Courtyard Sweeper Кузьмич (Николай Тарасов): 4-corner courtyard route with corner bin-sweeping pauses (zero moonwalk during pause!)
          const sweeper = chosen.figs[0];
          const cyc = ((t * 0.09 + chosen.phaseSeed * 0.37) % 1 + 1) % 1;
          let sx = -2.1;
          let sz = 0.92;
          let yaw = Math.PI * 0.5;
          let sweepWalking = false;

          if (cyc < 0.18) {
            sx = -2.1;
            sz = 0.92;
            yaw = Math.PI * 0.72;
          } else if (cyc < 0.46) {
            const u = (cyc - 0.18) / 0.28;
            sx = THREE.MathUtils.lerp(-2.1, 2.1, u);
            sz = 0.92 + Math.sin(u * Math.PI) * 0.35;
            yaw = Math.PI * 0.5;
            sweepWalking = true;
          } else if (cyc < 0.64) {
            sx = 2.1;
            sz = 0.92;
            yaw = -Math.PI * 0.25;
          } else if (cyc < 0.92) {
            const u = (cyc - 0.64) / 0.28;
            sx = THREE.MathUtils.lerp(2.1, -2.1, u);
            sz = 0.92 - Math.sin(u * Math.PI) * 0.32;
            yaw = -Math.PI * 0.5;
            sweepWalking = true;
          } else {
            sx = -2.1;
            sz = 0.92;
            yaw = 0;
          }

          sweeper.group.position.set(sx, 0.02, sz);
          sweeper.group.rotation.y = dampAngle(sweeper.group.rotation.y, yaw, 8.5, dt);

          const sweep = Math.sin(t * 4.2) * 0.26;
          if (chosen.broomPivot) {
            chosen.broomPivot.rotation.set(-0.36, 0, sweep);
          }
          // Upper & lower hands stay synced with the broom shaft as bristles sweep the grey paving tiles
          sweeper.rightArm.rotation.set(-0.56, 0, -0.08 + sweep * 0.45);
          sweeper.rightForearm.rotation.x = -0.78;
          sweeper.leftArm.rotation.set(-0.48, 0, 0.18 + sweep * 0.55);
          sweeper.leftForearm.rotation.x = -0.68;
          sweeper.headGroup.rotation.x = 0.18;
          if (sweepWalking) {
            applyAnatomicalWalkLegs(sweeper, t * 4.8, 0.28, 0.56);
          } else {
            applyAnatomicalStandLegs(sweeper);
          }
        } else if (chosen.kind === 'garbage_truck_scene') {
          // Municipal Garbage Truck with flashing amber beacon + 2 Sanitation Workers in separate Zone A / Zone B lanes with rest pauses & disappearing bags!
          if (chosen.beaconMesh) {
            chosen.beaconMesh.material =
              Math.sin(elapsedSec * 14.0 + aIdx) > 0 ? amberBeaconOnMat : strobeOffMat;
          }
          for (let w = 0; w < chosen.figs.length; w++) {
            const worker = chosen.figs[w];
            const bagMesh = chosen.workerTrashBags?.[w];
            let wx = -3.65;
            let wz = -0.58;
            let yaw = Math.PI;
            let walking = true;

            if (w === 0) {
              // Zone A: Left bin (-3.65, -0.58) -> outer left corridor (-4.85, -3.4) -> left hopper (0.72, -4.22) -> rest at (0.35, -4.85) -> return
              const cyc = ((t * 0.095 + chosen.phaseSeed * 0.31) % 1 + 1) % 1;
              if (cyc < 0.14) {
                const u = cyc / 0.14;
                wx = -3.65;
                wz = -0.58;
                yaw = Math.PI;
                walking = false;
                const bend = Math.sin(u * Math.PI);
                worker.rightArm.rotation.x = -0.35 - bend * 0.72;
                worker.rightForearm.rotation.x = -0.45;
                if (bagMesh) bagMesh.visible = u >= 0.55;
              } else if (cyc < 0.44) {
                const u = (cyc - 0.14) / 0.30;
                if (u < 0.42) {
                  const s = u / 0.42;
                  wx = THREE.MathUtils.lerp(-3.65, -4.85, s);
                  wz = THREE.MathUtils.lerp(-0.58, -3.25, s);
                  yaw = Math.atan2(-1.2, -2.67);
                } else {
                  const s = (u - 0.42) / 0.58;
                  wx = THREE.MathUtils.lerp(-4.85, 0.72, s);
                  wz = THREE.MathUtils.lerp(-3.25, -4.22, s);
                  yaw = Math.atan2(5.57, -0.97);
                }
                worker.rightArm.rotation.x = -0.35;
                worker.rightForearm.rotation.x = -0.55;
                worker.leftArm.rotation.x = worker.restLeftArmX;
                if (bagMesh) bagMesh.visible = true;
              } else if (cyc < 0.58) {
                const u = (cyc - 0.44) / 0.14;
                wx = 0.72;
                wz = -4.22;
                yaw = 0;
                walking = false;
                const lift = Math.sin(u * Math.PI);
                worker.rightArm.rotation.x = -0.45 - lift * 0.95;
                worker.leftArm.rotation.x = -0.35 - lift * 0.85;
                if (bagMesh) bagMesh.visible = u < 0.50;
              } else if (cyc < 0.72) {
                const u = (cyc - 0.58) / 0.14;
                wx = THREE.MathUtils.lerp(0.72, 0.35, Math.min(1, u * 2.2));
                wz = THREE.MathUtils.lerp(-4.22, -4.85, Math.min(1, u * 2.2));
                yaw = 0.18;
                walking = u < 0.35;
                worker.rightArm.rotation.x = worker.restRightArmX;
                worker.rightForearm.rotation.x = worker.restRightForearmX;
                worker.leftArm.rotation.x = worker.restLeftArmX;
                worker.headGroup.rotation.y = Math.sin(t * 1.1) * 0.24;
                if (bagMesh) bagMesh.visible = false;
              } else {
                const u = (cyc - 0.72) / 0.28;
                if (u < 0.58) {
                  const s = u / 0.58;
                  wx = THREE.MathUtils.lerp(0.35, -4.85, s);
                  wz = THREE.MathUtils.lerp(-4.85, -3.25, s);
                  yaw = Math.atan2(-5.2, 1.6);
                } else {
                  const s = (u - 0.58) / 0.42;
                  wx = THREE.MathUtils.lerp(-4.85, -3.65, s);
                  wz = THREE.MathUtils.lerp(-3.25, -0.58, s);
                  yaw = Math.atan2(1.2, 2.67);
                }
                worker.rightArm.rotation.x = worker.restRightArmX;
                worker.rightForearm.rotation.x = worker.restRightForearmX;
                if (bagMesh) bagMesh.visible = false;
              }
            } else {
              // Zone B: Right bin (-1.45, -0.58) -> inner lane (-0.42, -4.55) -> right hopper (1.98, -4.22) -> compactor lever rest (2.45, -4.35) -> return
              const cyc = ((t * 0.083 + chosen.phaseSeed * 0.73 + 0.41) % 1 + 1) % 1;
              if (cyc < 0.15) {
                const u = cyc / 0.15;
                wx = -1.45;
                wz = -0.58;
                yaw = Math.PI;
                walking = false;
                const bend = Math.sin(u * Math.PI);
                worker.rightArm.rotation.x = -0.35 - bend * 0.72;
                worker.rightForearm.rotation.x = -0.45;
                if (bagMesh) bagMesh.visible = u >= 0.55;
              } else if (cyc < 0.44) {
                const u = (cyc - 0.15) / 0.29;
                if (u < 0.22) {
                  const s = u / 0.22;
                  wx = THREE.MathUtils.lerp(-1.45, -0.42, s);
                  wz = -0.58;
                  yaw = Math.PI * 0.5;
                } else if (u < 0.64) {
                  const s = (u - 0.22) / 0.42;
                  wx = -0.42;
                  wz = THREE.MathUtils.lerp(-0.58, -4.55, s);
                  yaw = Math.PI;
                } else {
                  const s = (u - 0.64) / 0.36;
                  wx = THREE.MathUtils.lerp(-0.42, 1.98, s);
                  wz = THREE.MathUtils.lerp(-4.55, -4.22, s);
                  yaw = Math.atan2(2.4, 0.33);
                }
                worker.rightArm.rotation.x = -0.35;
                worker.rightForearm.rotation.x = -0.55;
                worker.leftArm.rotation.x = worker.restLeftArmX;
                if (bagMesh) bagMesh.visible = true;
              } else if (cyc < 0.58) {
                const u = (cyc - 0.44) / 0.14;
                wx = 1.98;
                wz = -4.22;
                yaw = 0;
                walking = false;
                const lift = Math.sin(u * Math.PI);
                worker.rightArm.rotation.x = -0.45 - lift * 0.95;
                worker.leftArm.rotation.x = -0.35 - lift * 0.85;
                if (bagMesh) bagMesh.visible = u < 0.50;
              } else if (cyc < 0.74) {
                const u = (cyc - 0.58) / 0.16;
                wx = THREE.MathUtils.lerp(1.98, 2.45, Math.min(1, u * 2.5));
                wz = THREE.MathUtils.lerp(-4.22, -4.35, Math.min(1, u * 2.5));
                yaw = -0.25;
                walking = u < 0.30;
                worker.rightArm.rotation.x = -0.62 + Math.sin(t * 2.2) * 0.08;
                worker.rightForearm.rotation.x = -0.45;
                worker.leftArm.rotation.x = worker.restLeftArmX;
                if (bagMesh) bagMesh.visible = false;
              } else {
                const u = (cyc - 0.74) / 0.26;
                if (u < 0.36) {
                  const s = u / 0.36;
                  wx = THREE.MathUtils.lerp(2.45, -0.42, s);
                  wz = THREE.MathUtils.lerp(-4.35, -4.75, s);
                  yaw = Math.atan2(-2.87, -0.40);
                } else if (u < 0.78) {
                  const s = (u - 0.36) / 0.42;
                  wx = -0.42;
                  wz = THREE.MathUtils.lerp(-4.75, -0.58, s);
                  yaw = 0;
                } else {
                  const s = (u - 0.78) / 0.22;
                  wx = THREE.MathUtils.lerp(-0.42, -1.45, s);
                  wz = -0.58;
                  yaw = -Math.PI * 0.5;
                }
                worker.rightArm.rotation.x = worker.restRightArmX;
                worker.rightForearm.rotation.x = worker.restRightForearmX;
                if (bagMesh) bagMesh.visible = false;
              }
            }

            worker.group.position.set(wx, 0.02, wz);
            worker.group.rotation.y = dampAngle(worker.group.rotation.y, yaw, 10.0, dt);
            if (walking) {
              applyAnatomicalWalkLegs(worker, t * 6.2 + w * 2.1, 0.34, 0.64);
            } else {
              applyAnatomicalStandLegs(worker);
            }
          }
        } else if (chosen.kind === 'pigeon_feeding') {
          // Calm 3D Pigeons walking & pecking sunflower seeds tossed by girl / mother & daughter!
          const mainFeeder = chosen.figs[0];
          const tossCycle = (t * 0.75) % 1;
          const tossing = tossCycle < 0.45;
          const tossWave = tossing ? Math.sin((tossCycle / 0.45) * Math.PI) : 0;
          mainFeeder.rightArm.rotation.x = -0.48 - tossWave * 0.78;
          mainFeeder.rightForearm.rotation.x = -0.65 + tossWave * 0.45;
          mainFeeder.headGroup.rotation.x = 0.22;
          mainFeeder.headGroup.rotation.y = Math.sin(t * 0.9) * 0.16;

          if (chosen.figs.length > 1) {
            const childFeeder = chosen.figs[1];
            const cCycle = (t * 0.85 + 0.42) % 1;
            const cWave = cCycle < 0.5 ? Math.sin((cCycle / 0.5) * Math.PI) : 0;
            childFeeder.rightArm.rotation.x = -0.52 - cWave * 0.85;
            childFeeder.rightForearm.rotation.x = -0.55 + cWave * 0.45;
            childFeeder.headGroup.rotation.x = 0.24;
          }

          if (chosen.balls[0]) {
            const seedMesh = chosen.balls[0];
            seedMesh.visible = tossing;
            if (tossing) {
              const su = tossCycle / 0.45;
              seedMesh.position.set(
                (chosen.figs.length > 1 ? -0.18 : 0.1) + su * 0.18,
                0.98 * (1 - su) + Math.sin(su * Math.PI) * 0.34 + 0.04,
                -0.65 + su * 1.25
              );
            }
          }

          // 9 calm ground pigeons walking in gentle arcs and bobbing down to peck sunflower seeds
          for (let pg = 0; pg < chosen.pigeons.length; pg++) {
            const bird = chosen.pigeons[pg];
            const ph = t * 1.45 + bird.seedOffset;
            const px = bird.homeX + Math.sin(ph * 0.72) * 0.26;
            const pz = bird.homeZ + Math.cos(ph * 0.64) * 0.22;
            const dx = Math.cos(ph * 0.72) * 0.72 * 0.26;
            const dz = -Math.sin(ph * 0.64) * 0.64 * 0.22;
            bird.root.position.set(px, 0.02, pz);
            bird.root.rotation.y = Math.atan2(dx, dz);

            const peckPulse = Math.max(0, Math.sin(t * 5.6 + pg * 1.9));
            bird.bodyPivot.rotation.x = peckPulse * 0.62;
            const flutter = pg % 4 === 0 ? Math.max(0, Math.sin(t * 8.0 + pg) - 0.75) * 1.4 : 0;
            bird.leftWing.rotation.z = 0.08 + flutter;
            bird.rightWing.rotation.z = -0.08 - flutter;
          }
        } else if (chosen.kind === 'outdoor_cafe') {
          // 5 permanent seated guests eating french fries & sipping cola/coffee + 1 arriving/departing guest!
          const seatedCount = Math.max(0, chosen.figs.length - 1);
          for (let g = 0; g < seatedCount; g++) {
            const guest = chosen.figs[g];
            const sipWave = Math.max(0, Math.sin(t * 1.15 + g * 1.75) - 0.35) / 0.65;
            const friesWave = Math.max(0, Math.sin(t * 1.35 + g * 2.3 + 2.1) - 0.45) / 0.55;
            guest.rightArm.rotation.x = -0.58 - sipWave * 0.78;
            guest.rightForearm.rotation.x = -0.62 - sipWave * 0.55;
            guest.leftArm.rotation.x = -0.46 - friesWave * 0.58;
            guest.leftForearm.rotation.x = -0.52 - friesWave * 0.48;
            guest.headGroup.rotation.y = Math.sin(t * 0.85 + g * 1.4) * 0.24;
            guest.headGroup.rotation.x = sipWave > 0.4 ? -0.14 : 0.08;
          }

          if (chosen.figs.length > 0) {
            const patron = chosen.figs[chosen.figs.length - 1];
            const cafeCyc = ((t * 0.075 + chosen.phaseSeed * 0.43) % 1 + 1) % 1;
            let px = 3.28;
            let pz = 1.56;
            let pYaw = -Math.PI * 0.72;
            let pWalk = false;
            if (cafeCyc < 0.24) {
              px = 2.05;
              pz = 1.56;
              pYaw = Math.PI;
            } else if (cafeCyc < 0.46) {
              const u = (cafeCyc - 0.24) / 0.22;
              px = THREE.MathUtils.lerp(2.05, 3.65, u);
              pz = 1.56 + Math.sin(u * Math.PI) * 0.22;
              pYaw = Math.PI * 0.5;
              pWalk = true;
            } else if (cafeCyc < 0.74) {
              px = 3.65;
              pz = 1.56;
              pYaw = -Math.PI * 0.72 + Math.sin(t * 0.45) * 0.18;
            } else {
              const u = (cafeCyc - 0.74) / 0.26;
              px = THREE.MathUtils.lerp(3.65, 2.05, u);
              pz = 1.56 + Math.sin(u * Math.PI) * 0.22;
              pYaw = -Math.PI * 0.5;
              pWalk = true;
            }
            patron.group.position.set(px, 0.02, pz);
            patron.group.rotation.y = dampAngle(patron.group.rotation.y, pYaw, 8.5, dt);
            const sipW = !pWalk ? Math.max(0, Math.sin(t * 1.15) - 0.3) / 0.7 : 0;
            if (pWalk) {
              applyAnatomicalWalkLegs(patron, t * 5.6, 0.32, 0.62);
            } else {
              applyAnatomicalStandLegs(patron);
            }
            patron.rightArm.rotation.x = -0.58 - sipW * 0.72;
            patron.rightForearm.rotation.x = -0.62 - sipW * 0.5;
            patron.headGroup.rotation.x = sipW > 0.4 ? -0.12 : 0.06;
          }
        } else if (chosen.kind === 'scooter_station') {
          // Full 6-stage Rental Lifecycle across 3 Named Riders (walking_to_station -> paying_qr -> mounting -> riding_loop -> returning_to_dock -> walking_home)
          const st = chosen.scooterState;
          if (st && chosen.figs.length > 0) {
            const slotCount = chosen.dockedScooters.length;
            const activeSlotIdx = st.activeSlotIdx % Math.max(1, slotCount);
            const slotX = -2.1 + activeSlotIdx * 0.7;
            const termWx = anc.worldX + 2.22 * anc.cosR + 0.56 * anc.sinR;
            const termWz = anc.worldZ - 2.22 * anc.sinR + 0.56 * anc.cosR;
            const dockFrontWx = anc.worldX + slotX * anc.cosR + 0.34 * anc.sinR;
            const dockFrontWz = anc.worldZ - slotX * anc.sinR + 0.34 * anc.cosR;
            const apronWx = anc.worldX + slotX * anc.cosR + 2.25 * anc.sinR;
            const apronWz = anc.worldZ - slotX * anc.sinR + 2.25 * anc.cosR;
            const scOwnerId = `${chosen.assignedKey}:sc:${st.activeRiderIdx}`;

            if (st.originDoorTimer > 0) {
              st.originDoorTimer = Math.max(0, st.originDoorTimer - dt);
            }

            if (!st.init || st.phase === 'idle') {
              const firstStart = !st.init;
              st.init = true;
              st.intercomFired = false;
              st.homeEnt = null;
              st.avoidSide = 0;
              st.avoidTimer = 0;
              st.stuckTimer = 0;
              st.lastWpDist = 999;
              st.detourTimer = 0;

              if (firstStart && Math.floor(chosen.phaseSeed * 10) % 2 === 0) {
                st.phase = 'paying_qr';
                st.phaseTimer = 2.1;
                st.worldX = termWx;
                st.worldZ = termWz;
                st.headingYaw = anc.rotY + Math.PI;
                st.worldWaypoints = [];
                st.wpIdx = 0;
                st.originPorchKey = '';
                st.originDoorTimer = 0;
              } else {
                const origin = pickHiddenQueueOrigin(
                  anc,
                  2.22,
                  0.56,
                  st.activeRiderIdx + st.loopCount + Math.floor(t),
                  scOwnerId,
                  elapsedSec
                );
                st.phase = 'walking_to_station';
                st.phaseTimer = 26.0;
                st.worldX = anc.worldX + origin.startLx * anc.cosR + origin.startLz * anc.sinR;
                st.worldZ = anc.worldZ - origin.startLx * anc.sinR + origin.startLz * anc.cosR;
                st.headingYaw = anc.rotY + Math.PI;
                st.worldWaypoints = origin.worldWaypoints;
                st.wpIdx = 0;
                st.originPorchKey = origin.originPorchKey;
                st.originDoorX = origin.originDoorX;
                st.originDoorZ = origin.originDoorZ;
                st.originDoorTimer = origin.originDoorTimer;
              }
            }

            for (let r = 0; r < chosen.figs.length; r++) {
              chosen.figs[r].group.visible = r === st.activeRiderIdx;
            }
            const riderFig = chosen.figs[st.activeRiderIdx];
            const riderSpec = SCOOTER_NAMED_RIDERS[st.activeRiderIdx];
            const walkSpeed = riderSpec?.appearance.walkSpeedMps ?? 1.44;
            const isRidingNow = st.phase === 'riding_loop';

            for (let i = 0; i < slotCount; i++) {
              chosen.dockedScooters[i].visible = !(i === activeSlotIdx && isRidingNow);
            }
            if (chosen.activeScooterGroup) {
              chosen.activeScooterGroup.visible = isRidingNow;
            }

            if (riderFig) {
              if (st.phase === 'walking_to_station') {
                st.phaseTimer -= dt;
                const hasWp = st.wpIdx < st.worldWaypoints.length;
                const tx = hasWp ? st.worldWaypoints[st.wpIdx][0] : termWx;
                const tz = hasWp ? st.worldWaypoints[st.wpIdx][1] : termWz;
                const dGoal = Math.hypot(tx - st.worldX, tz - st.worldZ);
                if (dGoal > (hasWp ? 0.62 : 0.35) && st.phaseTimer > 0) {
                  const moveRes = stepNpcWithAvoidance(
                    st,
                    tx,
                    tz,
                    walkSpeed,
                    dt,
                    0.36,
                    0,
                    0,
                    st.wpIdx >= 1
                  );
                  if (moveRes.actualSpeed >= MIN_WALK_ACTUAL_SPEED_MPS) {
                    st.stride += dt * walkSpeed * 5.0;
                    const sw = Math.sin(st.stride) * 0.36;
                    applyAnatomicalWalkLegs(riderFig, st.stride, 0.36, 0.64);
                    riderFig.leftArm.rotation.x = riderFig.restLeftArmX + sw * 0.2;
                    riderFig.rightArm.rotation.x = riderFig.restRightArmX - sw * 0.2;
                    riderFig.leftForearm.rotation.x = riderFig.restLeftForearmX;
                    riderFig.rightForearm.rotation.x = riderFig.restRightForearmX;
                  } else {
                    applyAnatomicalStandLegs(riderFig);
                  }
                  if (hasWp && moveRes.advancedWp) {
                    st.wpIdx++;
                  }
                } else if (hasWp && st.phaseTimer > 0) {
                  st.wpIdx++;
                  st.stuckTimer = 0;
                  st.avoidTimer = 0;
                  st.avoidSide = 0;
                  st.lastWpDist = 999;
                  st.detourTimer = 0;
                  if (st.wpIdx >= 2 && st.originPorchKey) {
                    releasePorch(st.originPorchKey, scOwnerId, elapsedSec);
                    st.originPorchKey = '';
                  }
                } else {
                  if (st.originPorchKey) {
                    releasePorch(st.originPorchKey, scOwnerId, elapsedSec);
                    st.originPorchKey = '';
                  }
                  st.worldX = termWx;
                  st.worldZ = termWz;
                  st.phase = 'paying_qr';
                  st.phaseTimer = 2.6;
                }
                const [rlx, rlz] = worldToAnchorLocal(st.worldX, st.worldZ, anc);
                const rGround = queryResidentialPorchElevation(st.worldX, st.worldZ) ?? queryCitySurface(st.worldX, st.worldZ, 0).groundY;
                riderFig.group.scale.setScalar(riderFig.baseScale);
                riderFig.group.position.set(rlx, rGround - actSurf.groundY + 0.012, rlz);
                riderFig.group.rotation.y = st.headingYaw - anc.rotY;
              } else if (st.phase === 'paying_qr') {
                st.phaseTimer -= dt;
                st.worldX = termWx;
                st.worldZ = termWz;
                st.headingYaw = dampAngle(st.headingYaw, anc.rotY + Math.PI, 10.0, dt);
                applyAnatomicalStandLegs(riderFig);
                riderFig.leftArm.rotation.x = riderFig.restLeftArmX;
                riderFig.leftForearm.rotation.x = riderFig.restLeftForearmX;
                riderFig.rightArm.rotation.x = -0.96 + Math.sin(t * 4.2) * 0.14;
                riderFig.rightForearm.rotation.x = -0.45 + Math.cos(t * 4.2) * 0.08;
                riderFig.headGroup.rotation.x = 0.15;
                riderFig.group.scale.setScalar(riderFig.baseScale);
                riderFig.group.position.set(2.22, 0.02, 0.56);
                riderFig.group.rotation.y = st.headingYaw - anc.rotY;

                if (st.phaseTimer <= 0) {
                  st.phase = 'mounting';
                  st.phaseTimer = 0.55;
                  st.avoidSide = 0;
                  st.avoidTimer = 0;
                  st.stuckTimer = 0;
                  st.lastWpDist = 999;
                  st.detourTimer = 0;
                }
              } else if (st.phase === 'mounting') {
                const dDock = Math.hypot(dockFrontWx - st.worldX, dockFrontWz - st.worldZ);
                if (dDock > 0.34) {
                  const mRes = stepNpcWithAvoidance(st, dockFrontWx, dockFrontWz, walkSpeed, dt, 0.32, 0, 0, false);
                  if (mRes.actualSpeed >= MIN_WALK_ACTUAL_SPEED_MPS) {
                    st.stride += dt * walkSpeed * 5.0;
                    applyAnatomicalWalkLegs(riderFig, st.stride, 0.34, 0.62);
                  } else {
                    applyAnatomicalStandLegs(riderFig);
                  }
                  riderFig.rightArm.rotation.x = riderFig.restRightArmX;
                  riderFig.rightForearm.rotation.x = riderFig.restRightForearmX;
                } else {
                  st.phaseTimer -= dt;
                  st.headingYaw = dampAngle(st.headingYaw, anc.rotY + Math.PI, 10.0, dt);
                  applyAnatomicalStandLegs(riderFig);
                  riderFig.rightArm.rotation.x = -0.62;
                  riderFig.rightForearm.rotation.x = -0.58;
                  if (st.phaseTimer <= 0) {
                    // Build complete ~96m unobstructed sidewalk block circuit and launch riding_loop!
                    const clearApron = clampWaypointClear(apronWx, apronWz);
                    const sw = getNearestSidewalkNode(clearApron[0], clearApron[1]);
                    const loopPts: Array<[number, number]> = [clearApron];
                    if (sw.axis === 'ns') {
                      const blkIdx = Math.floor(sw.swZ / CITY_BLOCK_PITCH);
                      const zMidBlk = (blkIdx + 0.5) * CITY_BLOCK_PITCH;
                      const runDir = sw.swZ <= zMidBlk ? 1 : -1;
                      const z1 = sw.swZ + runDir * 22;
                      const z2 = sw.swZ + runDir * 44;
                      const zTurn = z2 + runDir * 4;
                      const laneOut = sw.sideSign * 19.35;
                      const laneBack = sw.sideSign * 17.25;
                      loopPts.push(clampWaypointClear(evalNsRoadAtZ(sw.lineIdx, z1).centerX + laneOut, z1));
                      loopPts.push(clampWaypointClear(evalNsRoadAtZ(sw.lineIdx, z2).centerX + laneOut, z2));
                      loopPts.push(clampWaypointClear(evalNsRoadAtZ(sw.lineIdx, zTurn).centerX + sw.sideSign * 18.2, zTurn));
                      loopPts.push(clampWaypointClear(evalNsRoadAtZ(sw.lineIdx, z1).centerX + laneBack, z1));
                    } else {
                      const blkIdx = Math.floor(sw.swX / CITY_BLOCK_PITCH);
                      const xMidBlk = (blkIdx + 0.5) * CITY_BLOCK_PITCH;
                      const runDir = sw.swX <= xMidBlk ? 1 : -1;
                      const x1 = sw.swX + runDir * 22;
                      const x2 = sw.swX + runDir * 44;
                      const xTurn = x2 + runDir * 4;
                      const laneOut = sw.sideSign * 19.35;
                      const laneBack = sw.sideSign * 17.25;
                      loopPts.push(clampWaypointClear(x1, evalEwRoadAtX(sw.lineIdx, x1).centerZ + laneOut));
                      loopPts.push(clampWaypointClear(x2, evalEwRoadAtX(sw.lineIdx, x2).centerZ + laneOut));
                      loopPts.push(clampWaypointClear(xTurn, evalEwRoadAtX(sw.lineIdx, xTurn).centerZ + sw.sideSign * 18.2));
                      loopPts.push(clampWaypointClear(x1, evalEwRoadAtX(sw.lineIdx, x1).centerZ + laneBack));
                    }
                    loopPts.push(clearApron);
                    loopPts.push([dockFrontWx, dockFrontWz]);
                    st.worldWaypoints = loopPts;
                    st.wpIdx = 0;
                    st.phase = 'riding_loop';
                    st.phaseTimer = 34.0;
                    st.avoidSide = 0;
                    st.avoidTimer = 0;
                    st.stuckTimer = 0;
                    st.lastWpDist = 999;
                    st.detourTimer = 0;
                  }
                }
                const [rlx, rlz] = worldToAnchorLocal(st.worldX, st.worldZ, anc);
                const rGround = queryCitySurface(st.worldX, st.worldZ, 0).groundY;
                riderFig.group.scale.setScalar(riderFig.baseScale);
                riderFig.group.position.set(rlx, rGround - actSurf.groundY + 0.012, rlz);
                riderFig.group.rotation.y = st.headingYaw - anc.rotY;
              } else if (st.phase === 'riding_loop') {
                st.phaseTimer -= dt;
                const hasWp = st.wpIdx < st.worldWaypoints.length;
                if (hasWp && st.phaseTimer > 0) {
                  const [tx, tz] = st.worldWaypoints[st.wpIdx];
                  const dWp = Math.hypot(tx - st.worldX, tz - st.worldZ);
                  const arrivalThresh = st.wpIdx === st.worldWaypoints.length - 1 ? 0.45 : 1.05;
                  if (dWp > arrivalThresh) {
                    const moveRes = stepNpcWithAvoidance(
                      st,
                      tx,
                      tz,
                      4.35,
                      dt,
                      0.44,
                      0,
                      0,
                      st.wpIdx < st.worldWaypoints.length - 1
                    );
                    if (moveRes.advancedWp) {
                      st.wpIdx++;
                    }
                  } else {
                    st.wpIdx++;
                    st.stuckTimer = 0;
                    st.avoidTimer = 0;
                    st.avoidSide = 0;
                    st.lastWpDist = 999;
                    st.detourTimer = 0;
                  }
                } else {
                  st.worldX = dockFrontWx;
                  st.worldZ = dockFrontWz;
                  st.phase = 'returning_to_dock';
                  st.phaseTimer = 1.25;
                }

                const [scLx, scLz] = worldToAnchorLocal(st.worldX, st.worldZ, anc);
                const scGround = queryCitySurface(st.worldX, st.worldZ, 0).groundY;
                const localY = scGround - actSurf.groundY + 0.02;
                const localYaw = st.headingYaw - anc.rotY;
                if (chosen.activeScooterGroup) {
                  chosen.activeScooterGroup.position.set(scLx, localY, scLz);
                  chosen.activeScooterGroup.rotation.y = localYaw;
                }
                riderFig.group.scale.setScalar(riderFig.baseScale);
                riderFig.group.position.set(
                  scLx - Math.sin(localYaw) * 0.06,
                  localY + 0.15,
                  scLz - Math.cos(localYaw) * 0.06
                );
                riderFig.group.rotation.y = localYaw;
                riderFig.leftLeg.rotation.x = 0.04;
                riderFig.rightLeg.rotation.x = -0.06;
                riderFig.leftShin.rotation.x = 0.08;
                riderFig.rightShin.rotation.x = 0.08;
                riderFig.leftArm.rotation.x = -0.68;
                riderFig.rightArm.rotation.x = -0.68;
                riderFig.leftForearm.rotation.x = -0.35;
                riderFig.rightForearm.rotation.x = -0.35;
                riderFig.headGroup.rotation.x = 0.02;
              } else if (st.phase === 'returning_to_dock') {
                st.phaseTimer -= dt;
                const dApron = Math.hypot(apronWx - st.worldX, apronWz - st.worldZ);
                if (dApron > 0.45 && st.phaseTimer > 0) {
                  const retRes = stepNpcWithAvoidance(st, apronWx, apronWz, walkSpeed, dt, 0.34, 0, 0, false);
                  if (retRes.actualSpeed >= MIN_WALK_ACTUAL_SPEED_MPS) {
                    st.stride += dt * walkSpeed * 5.0;
                    const sw = Math.sin(st.stride) * 0.34;
                    applyAnatomicalWalkLegs(riderFig, st.stride, 0.34, 0.62);
                    riderFig.leftArm.rotation.x = riderFig.restLeftArmX + sw * 0.2;
                    riderFig.rightArm.rotation.x = riderFig.restRightArmX - sw * 0.2;
                    riderFig.leftForearm.rotation.x = riderFig.restLeftForearmX;
                    riderFig.rightForearm.rotation.x = riderFig.restRightForearmX;
                  } else {
                    applyAnatomicalStandLegs(riderFig);
                  }
                } else {
                  const entrances = getNearbyResidentialEntrances(anc.worldX, anc.worldZ, 165).filter(
                    (p) => p.key !== playerHomeInfo.key
                  );
                  if (entrances.length > 0) {
                    const ent = entrances[(st.activeRiderIdx + st.loopCount) % entrances.length];
                    st.homeEnt = ent;
                    st.worldWaypoints = [
                      ...buildCitizenSidewalkRoute(st.worldX, st.worldZ, ent.approachWorldX, ent.approachWorldZ),
                      [ent.porchWorldX, ent.porchWorldZ],
                      [ent.doorWorldX, ent.doorWorldZ],
                    ];
                    st.wpIdx = 0;
                    st.phase = 'walking_home';
                    st.phaseTimer = 32.0;
                    st.intercomFired = false;
                    st.avoidSide = 0;
                    st.avoidTimer = 0;
                    st.stuckTimer = 0;
                    st.lastWpDist = 999;
                    st.detourTimer = 0;
                  } else {
                    st.phase = 'idle';
                    st.activeRiderIdx = (st.activeRiderIdx + 1) % chosen.figs.length;
                    st.loopCount++;
                  }
                }
                const [rlx, rlz] = worldToAnchorLocal(st.worldX, st.worldZ, anc);
                const rGround = queryCitySurface(st.worldX, st.worldZ, 0).groundY;
                riderFig.group.scale.setScalar(riderFig.baseScale);
                riderFig.group.position.set(rlx, rGround - actSurf.groundY + 0.012, rlz);
                riderFig.group.rotation.y = st.headingYaw - anc.rotY;
              } else if (st.phase === 'walking_home') {
                st.phaseTimer -= dt;
                const onDoorLeg = st.wpIdx >= Math.max(0, st.worldWaypoints.length - 2);
                const hasWp = st.wpIdx < st.worldWaypoints.length;
                if (hasWp && st.phaseTimer > 0) {
                  const [tx, tz] = st.worldWaypoints[st.wpIdx];
                  const dWp = Math.hypot(tx - st.worldX, tz - st.worldZ);
                  if (dWp > 0.55) {
                    const moveRes = stepNpcWithAvoidance(
                      st,
                      tx,
                      tz,
                      walkSpeed,
                      dt,
                      0.36,
                      0,
                      0,
                      !onDoorLeg
                    );
                    if (moveRes.actualSpeed >= MIN_WALK_ACTUAL_SPEED_MPS) {
                      st.stride += dt * walkSpeed * 5.0;
                      const sw = Math.sin(st.stride) * 0.36;
                      applyAnatomicalWalkLegs(riderFig, st.stride, 0.36, 0.64);
                      riderFig.leftArm.rotation.x = riderFig.restLeftArmX + sw * 0.2;
                      riderFig.rightArm.rotation.x = riderFig.restRightArmX - sw * 0.2;
                      riderFig.leftForearm.rotation.x = riderFig.restLeftForearmX;
                      riderFig.rightForearm.rotation.x = riderFig.restRightForearmX;
                    } else {
                      applyAnatomicalStandLegs(riderFig);
                    }
                    if (moveRes.advancedWp) st.wpIdx++;
                  } else {
                    st.wpIdx++;
                    st.stuckTimer = 0;
                    st.avoidTimer = 0;
                    st.avoidSide = 0;
                    st.lastWpDist = 999;
                    st.detourTimer = 0;
                    if (!st.intercomFired && st.homeEnt && st.wpIdx >= st.worldWaypoints.length - 2) {
                      st.intercomFired = true;
                      st.originDoorX = st.homeEnt.doorWorldX;
                      st.originDoorZ = st.homeEnt.doorWorldZ;
                      st.originDoorTimer = 2.0;
                      onDomofonChime?.(st.worldX, st.worldZ);
                    }
                  }
                  const [rlx, rlz] = worldToAnchorLocal(st.worldX, st.worldZ, anc);
                  const rGround = queryResidentialPorchElevation(st.worldX, st.worldZ) ?? queryCitySurface(st.worldX, st.worldZ, 0).groundY;
                  riderFig.group.scale.setScalar(riderFig.baseScale);
                  riderFig.group.position.set(rlx, rGround - actSurf.groundY + 0.012, rlz);
                  riderFig.group.rotation.y = st.headingYaw - anc.rotY;
                } else {
                  if (st.homeEnt) {
                    onDoorCloser?.(st.homeEnt.doorWorldX, st.homeEnt.doorWorldZ);
                  }
                  riderFig.group.visible = false;
                  st.phase = 'idle';
                  st.activeRiderIdx = (st.activeRiderIdx + 1) % chosen.figs.length;
                  st.loopCount++;
                }
              }
            }
          }
        } else if (chosen.kind === 'road_asphalt_works') {
          // Road Construction Workers with asphalt paver, roller, safety signs & lunch break cycle
          const phaseTime = (t + chosen.phaseSeed * 5.3) % 42;
          const isLunchBreak = phaseTime >= 28;

          const wScreed = chosen.figs[0];
          const wRoller = chosen.figs[1];
          const wFlagger = chosen.figs[2];

          if (!isLunchBreak) {
            // Active asphalt laying & compaction work
            if (wScreed) {
              wScreed.group.position.set(0.85, 0.02, -2.85);
              wScreed.group.rotation.y = Math.PI;
              const tamp = Math.sin(t * 4.2) * 0.28;
              wScreed.rightArm.rotation.x = -0.72 + tamp;
              wScreed.leftArm.rotation.x = -0.58 - tamp;
              wScreed.headGroup.rotation.x = 0.28;
            }
            if (wRoller) {
              const paceZ = 1.25 + Math.sin(t * 0.75) * 0.95;
              wRoller.group.position.set(3.75, 0.02, paceZ);
              wRoller.group.rotation.y = -Math.PI / 2 + Math.sin(t * 0.75) * 0.2;
              wRoller.headGroup.rotation.y = Math.sin(t * 1.4) * 0.32;
              applyAnatomicalWalkLegs(wRoller, t * 3.6, 0.25, 0.52);
            }
            if (wFlagger) {
              wFlagger.group.position.set(-3.15, 0.02, -4.65);
              wFlagger.group.rotation.y = Math.PI;
              // Directing approaching traffic around the paver into the bypass lane
              wFlagger.rightArm.rotation.z = 0.42 + Math.sin(t * 3.8) * 0.4;
              wFlagger.rightArm.rotation.x = -0.55 + Math.cos(t * 3.8) * 0.22;
              wFlagger.headGroup.rotation.y = Math.sin(t * 1.1) * 0.15;
            }
          } else {
            // Lunch Break: workers gather around picnic lunch table, sit on bench, eat sandwiches & chat!
            if (wScreed) {
              wScreed.group.position.set(-4.2, 0.02, 1.85);
              wScreed.group.rotation.y = 0;
              // Eating sandwich: brings hand to mouth
              const chew = Math.sin(t * 2.2) * 0.22;
              wScreed.rightArm.rotation.x = -1.18 + chew;
              wScreed.rightForearm.rotation.x = -0.85;
              wScreed.leftArm.rotation.x = -0.45;
              wScreed.headGroup.rotation.y = Math.sin(t * 0.8) * 0.18;
            }
            if (wRoller) {
              wRoller.group.position.set(-3.45, 0.02, 1.85);
              wRoller.group.rotation.y = 0.2;
              wRoller.headGroup.rotation.y = -0.32 + Math.sin(t * 1.0) * 0.22;
              wRoller.rightArm.rotation.x = -0.42;
              wRoller.leftArm.rotation.x = -0.42;
            }
            if (wFlagger) {
              wFlagger.group.position.set(-4.15, 0.02, 2.95);
              wFlagger.group.rotation.y = Math.PI - 0.15;
              wFlagger.rightArm.rotation.x = -0.32 + Math.sin(t * 1.5) * 0.12;
              wFlagger.rightArm.rotation.z = 0;
              wFlagger.headGroup.rotation.y = Math.sin(t * 1.2) * 0.24;
            }
          }
        } else if (chosen.kind === 'courtyard_chalk_hopscotch') {
          // Child Girl hopping strictly over painted chalk cells along lx = 0!
          const hopGirl = chosen.figs[0];
          const chalkBoy = chosen.figs[1];
          const parentFig = chosen.figs[2];

          if (hopGirl) {
            const totalSteps = HOPSCOTCH_Z_STEPS.length;
            const hopPh = ((t * 1.45 + chosen.phaseSeed) % totalSteps + totalSteps) % totalSteps;
            const sq = Math.floor(hopPh);
            const frac = hopPh - sq;
            const curZ = HOPSCOTCH_Z_STEPS[sq];
            const nextZ = HOPSCOTCH_Z_STEPS[(sq + 1) % totalSteps];
            const smoothFrac = frac * frac * (3 - 2 * frac);
            const lz = curZ + (nextZ - curZ) * smoothFrac;
            const bounce = Math.sin(frac * Math.PI) * 0.28;

            hopGirl.group.position.set(0, 0.02 + bounce, lz);

            const isTwin = curZ === 0.38 || curZ === 2.25 || curZ === 3.18;
            const baseYaw = sq === 7 ? frac * Math.PI : sq >= 8 ? Math.PI : 0;
            hopGirl.group.rotation.y = baseYaw;

            if (isTwin) {
              hopGirl.leftLeg.rotation.set(0, 0, -0.34);
              hopGirl.rightLeg.rotation.set(0, 0, 0.34);
              hopGirl.leftShin.rotation.x = 0.16;
              hopGirl.rightShin.rotation.x = 0.16;
              hopGirl.leftArm.rotation.z = -0.36;
              hopGirl.rightArm.rotation.z = 0.36;
            } else {
              hopGirl.leftLeg.rotation.set(-1.15, 0, 0);
              hopGirl.leftShin.rotation.x = 1.45;
              hopGirl.rightLeg.rotation.set(0, 0, 0);
              hopGirl.rightShin.rotation.x = 0.08;
              hopGirl.leftArm.rotation.z = -0.58;
              hopGirl.rightArm.rotation.z = 0.58;
            }
          }

          if (chalkBoy) {
            chalkBoy.group.position.set(
              1.85,
              computeGroundSquatLocalY(0.02, chalkBoy.baseScale, -1.42, 1.48),
              -0.55
            );
            chalkBoy.leftLeg.rotation.x = -1.42;
            chalkBoy.rightLeg.rotation.x = -1.42;
            chalkBoy.leftShin.rotation.x = 1.48;
            chalkBoy.rightShin.rotation.x = 1.48;
            chalkBoy.headGroup.rotation.x = 0.42;
            const chalkSweep = Math.sin(t * 3.6);
            chalkBoy.rightArm.rotation.x = -0.82 + chalkSweep * 0.32;
            chalkBoy.rightArm.rotation.z = Math.cos(t * 3.6) * 0.26;
          }

          if (parentFig) {
            parentFig.headGroup.rotation.y = Math.sin(t * 0.72) * 0.34;
          }
        } else if (chosen.kind === 'grand_fountain_ensemble') {
          // Mother (figs[0]), Daughter (figs[1]), Children & Citizens enjoying fountain
          const mother = chosen.figs[0];
          const daughter = chosen.figs[1];
          const otherChild = chosen.figs[2];
          const businessman = chosen.figs[3];
          const feeder = chosen.figs[4];

          if (mother) {
            // Mother sips coffee and turns to daughter
            const sip = Math.sin(t * 1.1) * 0.35;
            mother.rightArm.rotation.x = -0.52 - Math.max(0, sip);
            mother.headGroup.rotation.y = 0.28 + Math.sin(t * 0.6) * 0.18;
          }

          if (daughter) {
            // Daughter enthusiastically tosses seeds to pigeons from the bench without floating off seat
            const dCycle = (t * 1.8) % 1;
            const toss = Math.sin(dCycle * Math.PI);
            daughter.rightArm.rotation.x = -0.35 - toss * 0.95;
            daughter.headGroup.rotation.x = 0.28;
            daughter.headGroup.rotation.y = -0.15 + Math.sin(t * 2.2) * 0.18;
            daughter.group.position.y = computePreSeatedLocalY(0.5, 0.7) + toss * 0.03;
          }

          if (otherChild) {
            // Child on opposite bench swinging legs and watching fountain water
            const legSw = Math.sin(t * 3.4) * 0.38;
            otherChild.leftLeg.rotation.x = 1.35 + legSw;
            otherChild.rightLeg.rotation.x = 1.35 - legSw;
            otherChild.headGroup.rotation.y = Math.sin(t * 0.8) * 0.32;
          }

          if (businessman) {
            // Citizen browsing phone
            businessman.headGroup.rotation.x = -0.22;
            businessman.rightArm.rotation.x = -1.15;
            businessman.headGroup.rotation.y = Math.sin(t * 0.4) * 0.12;
          }

          if (feeder) {
            const fCycle = (t * 0.85) % 1;
            const toss = fCycle < 0.45 ? Math.sin((fCycle / 0.45) * Math.PI) : 0;
            feeder.rightArm.rotation.x = -0.48 - toss * 0.78;
            feeder.headGroup.rotation.x = 0.22;
          }

          // 8 Pigeons:
          // Pigeons 0 & 1: Perched on fountain granite coping rim, dipping beaks into water to drink!
          // Pigeons 2..7: Ground flock gathering in front of daughter & mom, occasionally taking flight
          const flightCyc = (t * 0.045 + chosen.phaseSeed) % 1;
          const isFlying = flightCyc >= 0.72;

          for (let p = 0; p < chosen.pigeons.length; p++) {
            const bird = chosen.pigeons[p];
            if (p < 2) {
              // Coping pigeons: Stay perched on the fountain rim, dipping down to drink water!
              const sipCycle = (t * 2.2 + p * 1.8) % 1;
              if (sipCycle < 0.52) {
                // Dip beak into fresh fountain pool water
                const dip = Math.sin((sipCycle / 0.52) * Math.PI);
                bird.bodyPivot.rotation.x = 0.58 + dip * 0.32;
                bird.root.position.y = 0.68 - dip * 0.03;
              } else {
                // Raise head to drink & swallow
                bird.bodyPivot.rotation.x = -0.32;
                bird.root.position.y = 0.68;
              }
              // Gentle tail waggle & wing shuffle while drinking
              bird.leftWing.rotation.z = Math.sin(t * 7.5 + p) * 0.07;
              bird.rightWing.rotation.z = -Math.sin(t * 7.5 + p) * 0.07;
            } else if (!isFlying) {
              // Calm ground pecking around seed patch in front of daughter
              const ph = t * 1.35 + bird.seedOffset;
              const px = bird.homeX + Math.sin(ph * 0.72) * 0.25;
              const pz = bird.homeZ + Math.cos(ph * 0.64) * 0.22;
              bird.root.position.set(px, 0.02, pz);
              bird.root.rotation.set(0, Math.atan2(Math.cos(ph * 0.72), -Math.sin(ph * 0.64)), 0);
              bird.bodyPivot.rotation.x = Math.max(0, Math.sin(t * 5.8 + p * 1.8)) * 0.65;
              bird.leftWing.rotation.z = 0.06;
              bird.rightWing.rotation.z = -0.06;
            } else {
              // Ground flock takes flight in a wide graceful loop over the grand fountain
              const fu = (flightCyc - 0.72) / 0.28;
              const altY = 0.02 + Math.sin(fu * Math.PI) * 5.8;
              const fAng = fu * Math.PI * 3.4 + ((p - 2) / 6) * Math.PI * 2;
              const fRadius = 6.6 + ((p - 2) % 3) * 0.75;
              const fx = Math.cos(fAng) * fRadius;
              const fz = Math.sin(fAng) * fRadius;
              bird.root.position.set(fx, altY, fz);
              bird.root.rotation.set(0, fAng + Math.PI / 2, -0.32);
              const flap = Math.sin(t * 22.0 + p) * 0.72;
              bird.leftWing.rotation.z = flap;
              bird.rightWing.rotation.z = -flap;
            }
          }

          // Flowing water shaders, 4-color smooth neon cycle (Pink -> Blue -> Yellow -> Green) & 64 splash droplets
          if (chosen.fountainRig) {
            const fRig = chosen.fountainRig;
            const colorCycle = ((elapsedSec * 0.36 + chosen.phaseSeed * 0.4) % 4 + 4) % 4;
            const idx0 = Math.floor(colorCycle) % 4;
            const idx1 = (idx0 + 1) % 4;
            const idx2 = (idx1 + 1) % 4;
            const frac = colorCycle - Math.floor(colorCycle);
            const smoothFrac = frac * frac * (3 - 2 * frac);

            fRig.curNeonColor.copy(VIP_NEON_PALETTE[idx0]).lerp(VIP_NEON_PALETTE[idx1], smoothFrac);
            fRig.curAltColor.copy(VIP_NEON_PALETTE[idx1]).lerp(VIP_NEON_PALETTE[idx2], smoothFrac);

            const shaderTime = elapsedSec + chosen.phaseSeed;
            fRig.waterPoolMat.uniforms.uTime.value = shaderTime;
            fRig.waterPoolMat.uniforms.uNeonColor.value.copy(fRig.curNeonColor);
            fRig.waterPoolMat.uniforms.uAltColor.value.copy(fRig.curAltColor);

            fRig.waterStreamMat.uniforms.uTime.value = shaderTime;
            fRig.waterStreamMat.uniforms.uNeonColor.value.copy(fRig.curNeonColor);
            fRig.waterStreamMat.uniforms.uAltColor.value.copy(fRig.curAltColor);

            fRig.neonRingMat.color.copy(fRig.curNeonColor);
            fRig.dropletMat.color.copy(fRig.curNeonColor).lerp(_fountainWhiteColor, 0.44);

            if (distAct < 95) {
              fRig.droplets.visible = true;
              const satOffsets: ReadonlyArray<readonly [number, number]> = [
                [-5.6, -5.6],
                [5.6, -5.6],
                [-5.6, 5.6],
                [5.6, 5.6],
              ];
              _dropDummyQuat.identity();
              for (let d = 0; d < fRig.dropletSeeds.length; d++) {
                const sd = fRig.dropletSeeds[d];
                const u = ((t * sd.speedMul + sd.phase) % 1 + 1) % 1;
                if (sd.kind === 'main') {
                  const r = 0.14 + u * (0.68 + sd.radiusScale * 0.96);
                  const y = 3.35 + u * 2.15 - u * u * 3.25;
                  _dropDummyPos.set(Math.cos(sd.angle) * r, y, Math.sin(sd.angle) * r);
                  const stretch = 0.78 + Math.abs(1 - 2 * u) * 0.85;
                  _dropDummyScale.set(0.85, stretch, 0.85);
                } else if (sd.kind === 'rim') {
                  const r = 1.62 + sd.radiusScale * 0.72 + Math.sin(u * Math.PI) * 0.18;
                  const y = 0.66 + 4 * u * (1 - u) * (0.45 + sd.radiusScale * 0.35);
                  _dropDummyPos.set(Math.cos(sd.angle) * r, y, Math.sin(sd.angle) * r);
                  const splashSz = 0.75 + Math.sin(u * Math.PI) * 0.55;
                  _dropDummyScale.set(splashSz, splashSz * 1.15, splashSz);
                } else {
                  const [sx, sz] = satOffsets[sd.satIdx];
                  const r = 0.08 + u * (0.52 + sd.radiusScale * 0.34);
                  const y = 1.35 + u * 1.15 - u * u * 1.98;
                  _dropDummyPos.set(
                    sx + Math.cos(sd.angle) * r,
                    y,
                    sz + Math.sin(sd.angle) * r
                  );
                  _dropDummyScale.set(0.75, 0.95 + Math.abs(1 - 2 * u) * 0.55, 0.75);
                }
                _dropDummyMat.compose(_dropDummyPos, _dropDummyQuat, _dropDummyScale);
                fRig.droplets.setMatrixAt(d, _dropDummyMat);
              }
              fRig.droplets.instanceMatrix.needsUpdate = true;
            } else {
              fRig.droplets.visible = false;
            }

            if (distAct < nearestFountainDist) {
              nearestFountainDist = distAct;
              nearestFountainX = anc.worldX;
              nearestFountainZ = anc.worldZ;
              nearestFountainColor = fRig.curNeonColor;
            }
          }
        } else if (chosen.kind === 'residential_garages') {
          // Full Daily Round-Trip Commute:
          // Entrance Porch/Stairs -> Courtyard Garage -> Drive to Workplace -> Work in Office -> Drive Home -> Park Garage -> Climb stairs & dial DOMOFON!
          const resident = chosen.figs[0];
          const carInst = chosen.car3dInstance;
          const carGrp = chosen.carGroup;

          const gCyc = (t * 0.022 + chosen.phaseSeed) % 1; // ~45-second complete day loop

          if (resident && carInst && carGrp) {
            const hWx = anc.worldX - 8.5 * anc.cosR + 7.8 * anc.sinR;
            const hWz = anc.worldZ + 8.5 * anc.sinR + 7.8 * anc.cosR;
            const bayX = -1.69;

            // Synchronize Bay #15 roll-up shutter door with departure/return phases (opens 0.165..0.215, closes 0.38..0.43, reopens 0.72..0.77, closes 0.875..0.925)
            if (chosen.garageDoorPivot) {
              let openFrac = 0;
              if (gCyc >= 0.165 && gCyc < 0.215) {
                const uOpen = (gCyc - 0.165) / 0.05;
                openFrac = uOpen * uOpen * (3 - 2 * uOpen);
              } else if (gCyc >= 0.215 && gCyc < 0.38) {
                openFrac = 1;
              } else if (gCyc >= 0.38 && gCyc < 0.43) {
                const uClose = (gCyc - 0.38) / 0.05;
                openFrac = 1 - uClose * uClose * (3 - 2 * uClose);
              } else if (gCyc >= 0.72 && gCyc < 0.77) {
                const uReopen = (gCyc - 0.72) / 0.05;
                openFrac = uReopen * uReopen * (3 - 2 * uReopen);
              } else if (gCyc >= 0.77 && gCyc < 0.875) {
                openFrac = 1;
              } else if (gCyc >= 0.875 && gCyc < 0.925) {
                const uFinalClose = (gCyc - 0.875) / 0.05;
                openFrac = 1 - uFinalClose * uFinalClose * (3 - 2 * uFinalClose);
              }
              chosen.garageDoorPivot.scale.y = Math.max(0.04, 1 - openFrac * 0.96);
            }

            // Low-beam headlight cones turn on strictly when engine runs for departure/commute & evening return
            if (chosen.carHeadlightsGroup) {
              chosen.carHeadlightsGroup.visible =
                (gCyc >= 0.195 && gCyc < 0.48) || (gCyc >= 0.62 && gCyc < 0.86);
            }

            if (gCyc < 0.16) {
              // Phase 1: Resident exits apartment porch (-8.5, 7.8), walks down stairs to (-8.5, 4.4), then walks along sidewalk to Bay #15 (-1.69, 2.75)
              const uWalk = gCyc / 0.16;
              let rx = -8.5;
              let rz = 7.8;
              let ry = 0.94;
              if (uWalk < 0.38) {
                const sU = uWalk / 0.38;
                rx = -8.5;
                rz = 7.8 - sU * 3.4;
                ry = 0.02 + (1 - sU) * 0.92;
                resident.group.rotation.y = Math.PI;
              } else {
                const wU = (uWalk - 0.38) / 0.62;
                rx = -8.5 + wU * (bayX + 8.5);
                rz = 4.4 - wU * (4.4 - 2.75);
                ry = 0.02;
                resident.group.rotation.y = Math.atan2(bayX + 8.5, 2.75 - 4.4);
              }
              resident.group.visible = true;
              resident.group.position.set(rx, ry, rz);
              const sw = Math.sin(t * 6.5) * 0.36;
              applyAnatomicalWalkLegs(resident, t * 6.5, 0.36, 0.64);
              resident.rightArm.rotation.x = -sw * 0.5;
              chosen.chimeTriggered = false;

              if (uWalk > 0.08 && !chosen.doorCloserTriggered) {
                chosen.doorCloserTriggered = true;
                onDoorCloser?.(hWx, hWz);
              }

              carGrp.position.set(bayX, 0.01, 0.65);
              carGrp.rotation.set(0, 0, 0);
              carGrp.scale.setScalar(1);
              carInst.setBrakeLights(true);
              const sig = carGrp.getObjectByName('turnSignals');
              if (sig) sig.visible = false;
            } else if (gCyc < 0.22) {
              // Phase 2: Unlocks garage door & climbs into car inside Bay #15
              const uUnlock = (gCyc - 0.16) / 0.06;
              const rz = uUnlock < 0.3 ? 2.75 : 2.75 - ((uUnlock - 0.3) / 0.7) * 1.5;
              resident.group.position.set(bayX, 0.02, rz);
              resident.group.rotation.y = Math.PI;
              if (uUnlock >= 0.3 && uUnlock < 0.75) {
                applyAnatomicalWalkLegs(resident, t * 6.5, 0.28, 0.56);
              } else {
                applyAnatomicalStandLegs(resident);
              }
              resident.rightArm.rotation.x = uUnlock < 0.35 ? -1.25 : 0;
              resident.group.visible = gCyc < 0.198;
              carGrp.position.set(bayX, 0.01, 0.65);
              carGrp.rotation.set(0, 0, 0);
              carInst.setBrakeLights(false);
              chosen.doorCloserTriggered = false;
              const sig = carGrp.getObjectByName('turnSignals');
              if (sig) sig.visible = false;
            } else if (gCyc < 0.36) {
              // Phase 3: Car pulls straight out of Bay #15 to driveway lane (z=6.0), smoothly turns east clear of sandbox & buildings!
              resident.group.visible = false;
              const uDrive = (gCyc - 0.22) / 0.14;
              if (uDrive < 0.42) {
                const subU = uDrive / 0.42;
                carGrp.position.set(bayX, 0.01, 0.65 + subU * 3.85);
                carGrp.rotation.y = 0;
              } else {
                const uTurn = (uDrive - 0.42) / 0.58;
                const ease = uTurn * uTurn * (3 - 2 * uTurn);
                carGrp.position.set(bayX + (2.4 - bayX) * ease, 0.01, 4.5 + ease * 1.5);
                carGrp.rotation.y = ease * (Math.PI / 2);
              }
              const steer = uDrive >= 0.42 ? Math.sin(((uDrive - 0.42) / 0.58) * Math.PI) * 0.62 : 0;
              carInst.updateVisuals({
                forwardSpeed: 3.5,
                steerAngle: steer,
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
              const sig = carGrp.getObjectByName('turnSignals');
              if (sig) sig.visible = uDrive > 0.42 && Math.sin(t * 14.0) > 0;
            } else if (gCyc < 0.48) {
              // Phase 4: Car drives cleanly down driveway lane (z=6.0) and parks in marked Office Tower bay (17.5, 6.0) — 2.65m clear of glass facade!
              resident.group.visible = false;
              const uAve = (gCyc - 0.36) / 0.12;
              carGrp.position.set(2.4 + uAve * (17.5 - 2.4), 0.01, 6.0);
              carGrp.rotation.y = Math.PI / 2;
              carInst.updateVisuals({
                forwardSpeed: 5.5 * (1 - uAve * 0.6),
                steerAngle: 0,
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
              const sig = carGrp.getObjectByName('turnSignals');
              if (sig) sig.visible = false;
            } else if (gCyc < 0.62) {
              // Phase 5: Car parked cleanly inside striped bay (17.5, 6.0); resident walks into glass foyer at (17.5, 8.55)
              carGrp.position.set(17.5, 0.01, 6.0);
              carGrp.rotation.y = Math.PI / 2;
              carInst.setBrakeLights(false);
              const sig = carGrp.getObjectByName('turnSignals');
              if (sig) sig.visible = false;
              const uWorkWalk = (gCyc - 0.48) / 0.14;
              if (uWorkWalk < 0.35) {
                const subU = uWorkWalk / 0.35;
                resident.group.visible = true;
                resident.group.position.set(17.5, 0.02, 6.8 + subU * 1.7);
                resident.group.rotation.y = 0;
                applyAnatomicalWalkLegs(resident, t * 6.5, 0.36, 0.64);
              } else if (uWorkWalk < 0.75) {
                resident.group.visible = false;
              } else {
                const subU = (uWorkWalk - 0.75) / 0.25;
                resident.group.visible = true;
                resident.group.position.set(17.5, 0.02, 8.5 - subU * 1.7);
                resident.group.rotation.y = Math.PI;
                applyAnatomicalWalkLegs(resident, t * 6.5, 0.36, 0.64);
              }
            } else if (gCyc < 0.78) {
              // Phase 6: Driving west along driveway lane (z=6.0) toward Bay #15 turn
              resident.group.visible = false;
              const uRetDrive = (gCyc - 0.62) / 0.16;
              const carX = 17.5 * (1 - uRetDrive) + 2.4 * uRetDrive;
              carGrp.position.set(carX, 0.01, 6.0);
              carGrp.rotation.y = -Math.PI / 2;
              carInst.updateVisuals({
                forwardSpeed: 4.8,
                steerAngle: 0,
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
              const sig = carGrp.getObjectByName('turnSignals');
              if (sig) sig.visible = uRetDrive > 0.65 && Math.sin(t * 14.0) > 0;
            } else if (gCyc < 0.86) {
              // Phase 7: Turns cleanly from (2.4, 6.0) into Bay #15 apron (-1.69, 4.5 -> 0.65)
              resident.group.visible = false;
              const uPark = (gCyc - 0.78) / 0.08;
              let carX = bayX;
              let carZ = 4.5;
              let rotBlend = 0;
              if (uPark < 0.48) {
                const subU = uPark / 0.48;
                const ease = subU * subU * (3 - 2 * subU);
                carX = 2.4 + (bayX - 2.4) * ease;
                carZ = 6.0 - ease * 1.5;
                rotBlend = -Math.PI / 2 * (1 - ease);
              } else {
                const subU = (uPark - 0.48) / 0.52;
                carX = bayX;
                carZ = 4.5 - subU * (4.5 - 0.65);
                rotBlend = 0;
              }
              carGrp.position.set(carX, 0.01, carZ);
              carGrp.rotation.set(0, rotBlend, 0);
              carInst.setBrakeLights(true);
              carInst.updateVisuals({
                forwardSpeed: 1.5,
                steerAngle: uPark < 0.48 ? -0.45 : 0,
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
              const sig = carGrp.getObjectByName('turnSignals');
              if (sig) sig.visible = false;
              chosen.doorCloserTriggered = false;
            } else {
              // Phase 8: Walks west along sidewalk (-1.69, 2.75 -> -8.5, 4.4), then climbs straight up entrance steps (-8.5, 4.4 -> 7.8) & dials ДОМОФОН
              const uHomeWalk = (gCyc - 0.86) / 0.14;
              resident.group.visible = true;
              if (uHomeWalk < 0.56) {
                const wU = uHomeWalk / 0.56;
                const rx = bayX * (1 - wU) + (-8.5) * wU;
                const rz = 2.75 * (1 - wU) + 4.4 * wU;
                resident.group.position.set(rx, 0.02, rz);
                resident.group.rotation.y = Math.atan2(-8.5 - bayX, 4.4 - 2.75);
                applyAnatomicalWalkLegs(resident, t * 6.5, 0.36, 0.64);
                resident.rightArm.rotation.x = 0;
              } else if (uHomeWalk < 0.82) {
                const sU = (uHomeWalk - 0.56) / 0.26;
                resident.group.position.set(-8.5, 0.02 + sU * 0.92, 4.4 + sU * 3.4);
                resident.group.rotation.y = 0;
                applyAnatomicalWalkLegs(resident, t * 7.2, 0.34, 0.72);
                resident.rightArm.rotation.x = 0;
              } else {
                const stepU = (uHomeWalk - 0.82) / 0.18;
                resident.group.position.set(-8.5, 0.94, 7.8);
                resident.group.rotation.y = 0;
                applyAnatomicalStandLegs(resident);
                resident.rightArm.rotation.x = -1.45;
                resident.rightArm.rotation.z = 0.22;
                resident.headGroup.rotation.x = -0.15;
                if (stepU > 0.25 && !chosen.chimeTriggered) {
                  chosen.chimeTriggered = true;
                  onDomofonChime?.(hWx, hWz);
                }
                if (stepU > 0.85 && !chosen.doorCloserTriggered) {
                  chosen.doorCloserTriggered = true;
                  onDoorCloser?.(hWx, hWz);
                }
              }
              carGrp.position.set(bayX, 0.01, 0.65);
              carGrp.rotation.set(0, 0, 0);
              carInst.setBrakeLights(false);
            }
          }

          // Animate Children's Swing with swinging child
          if (chosen.swingPivot) {
            const swPhase = Math.sin(t * 2.5 + chosen.phaseSeed);
            chosen.swingPivot.rotation.x = swPhase * 0.46;
            const swingChild = chosen.figs[1];
            if (swingChild) {
              swingChild.leftArm.rotation.x = -1.15;
              swingChild.rightArm.rotation.x = -1.15;
              swingChild.leftLeg.rotation.x = 1.45 + swPhase * 0.28;
              swingChild.rightLeg.rotation.x = 1.45 + swPhase * 0.28;
              swingChild.headGroup.rotation.x = -swPhase * 0.15;
            }
          }

          // Animate Courtyard Elderly Chess & Dominoes Players + Standing Kibitzer
          const elder1 = chosen.figs[2];
          const elder2 = chosen.figs[3];
          const elderKibitzer = chosen.figs[6];
          const dcRig = chosen.dominoChessRig;
          if (elder1 && elder2) {
            // 10-second alternating two-player turn cycle:
            // [0.00..0.38] Elder1 studies board & makes a move; [0.38..0.52] Elder1 hits clock / nods;
            // [0.52..0.86] Elder2 ponders & places piece/tile; [0.86..1.00] Both react & sip tea!
            const turnCyc = ((t * 0.14 + chosen.phaseSeed * 0.31) % 1 + 1) % 1;
            if (turnCyc < 0.22) {
              // Elder1 thinking chin-on-hand
              elder1.rightArm.rotation.x = -0.82 + Math.sin(t * 2.2) * 0.08;
              elder1.leftArm.rotation.x = -0.45;
              elder1.headGroup.rotation.x = 0.28;
              elder1.headGroup.rotation.y = Math.sin(t * 1.1) * 0.16;
              elder2.rightArm.rotation.x = -0.52;
              elder2.leftArm.rotation.x = -1.18;
              elder2.headGroup.rotation.x = 0.24;
              elder2.headGroup.rotation.y = 0.08;
            } else if (turnCyc < 0.42) {
              // Elder1 reaches out and lifts/places piece on board
              const mU = (turnCyc - 0.22) / 0.2;
              const reach = Math.sin(mU * Math.PI);
              elder1.rightArm.rotation.x = -0.75 - reach * 0.88;
              elder1.headGroup.rotation.x = 0.22 + reach * 0.12;
              elder2.headGroup.rotation.x = 0.28;
              if (dcRig) {
                dcRig.activePiece.position.set(
                  dcRig.isChess ? -0.12 + mU * 0.16 : 0.06,
                  (dcRig.isChess ? 0.029 : 0.018) + reach * 0.09,
                  dcRig.isChess ? -0.12 + mU * 0.16 : 0.06 - (1 - mU) * 0.26
                );
              }
            } else if (turnCyc < 0.56) {
              // Elder1 taps clock / leans back nodding
              elder1.rightArm.rotation.x = -0.55;
              elder1.leftArm.rotation.x = -0.95;
              elder1.headGroup.rotation.x = 0.14 + Math.sin(t * 5.0) * 0.06;
              elder2.headGroup.rotation.x = 0.32;
              elder2.headGroup.rotation.y = Math.sin(t * 1.8) * 0.18;
            } else if (turnCyc < 0.82) {
              // Elder2 studies board and responds with counter-move
              const mU = (turnCyc - 0.56) / 0.26;
              const reach = mU > 0.35 ? Math.sin(((mU - 0.35) / 0.65) * Math.PI) : 0;
              elder2.rightArm.rotation.x = -0.68 - reach * 0.92;
              elder2.leftArm.rotation.x = -0.5;
              elder2.headGroup.rotation.x = 0.28;
              elder1.rightArm.rotation.x = -0.58;
              elder1.headGroup.rotation.x = 0.24;
              if (dcRig) {
                if (mU > 0.35) {
                  const subU = (mU - 0.35) / 0.65;
                  dcRig.activePiece.position.set(
                    dcRig.isChess ? 0.12 - subU * 0.16 : -0.14 + subU * 0.22,
                    (dcRig.isChess ? 0.029 : 0.018) + reach * 0.095,
                    dcRig.isChess ? 0.12 - subU * 0.16 : -0.06
                  );
                } else {
                  dcRig.activePiece.position.set(
                    dcRig.isChess ? 0.04 : 0.06,
                    dcRig.isChess ? 0.029 : 0.018,
                    dcRig.isChess ? 0.04 : 0.06
                  );
                }
              }
            } else {
              // Pause & tea break: Elder1 lifts red mug on table corner
              const sipU = (turnCyc - 0.82) / 0.18;
              const lift = Math.sin(sipU * Math.PI);
              elder1.leftArm.rotation.x = -0.62 - lift * 0.68;
              elder1.headGroup.rotation.x = 0.08 - lift * 0.14;
              elder2.rightArm.rotation.x = -0.62;
              elder2.headGroup.rotation.x = 0.18;
              elder2.headGroup.rotation.y = Math.sin(t * 2.4) * 0.15;
              if (dcRig) {
                dcRig.mugMesh.position.set(-0.46, lift * 0.14, -0.26 - lift * 0.14);
              }
            }

            if (dcRig && turnCyc < 0.82) {
              dcRig.mugMesh.position.set(-0.46, 0.0, -0.26);
            }

            if (elderKibitzer) {
              // Standing neighbor leans over slightly supporting on cane & reacts to moves
              elderKibitzer.headGroup.rotation.x = 0.26 + Math.sin(t * 2.6 + chosen.phaseSeed) * 0.08;
              elderKibitzer.headGroup.rotation.y = Math.sin(turnCyc * Math.PI * 2) * 0.26;
              elderKibitzer.leftArm.rotation.x = -0.35; // gripping walking cane
              elderKibitzer.rightArm.rotation.x =
                turnCyc > 0.36 && turnCyc < 0.54
                  ? -0.95 + Math.sin(t * 6.0) * 0.18 // gesturing admiringly at move!
                  : -0.45 + Math.sin(t * 1.4) * 0.1;
            }
          }

          // Animate Delivery Courier Самир Рахимов walking between courtyard bike point (-10.4, 5.8) and porch steps (-9.1, 6.8) with zero moonwalk when standing!
          const courier = chosen.figs[4];
          if (courier) {
            const cCyc = ((t * 0.085 + chosen.phaseSeed * 0.37) % 1 + 1) % 1;
            let cx = -10.4;
            let cz = 5.8;
            let cYaw = -Math.PI * 0.35;
            let cWalking = false;

            if (cCyc < 0.24) {
              // Checking delivery address / scrolling order on smartphone
              const scrollJitter = Math.sin(t * 6.5) * 0.04;
              courier.headGroup.rotation.x = 0.3 + scrollJitter * 0.5;
              courier.headGroup.rotation.y = 0.06;
              courier.rightArm.rotation.x = -1.42 + scrollJitter;
              courier.leftArm.rotation.x = -0.45 + Math.sin(t * 2.0) * 0.05;
              courier.leftArm.rotation.z = 0;
            } else if (cCyc < 0.42) {
              // Walking up to building entrance intercom
              const u = (cCyc - 0.24) / 0.18;
              cx = THREE.MathUtils.lerp(-10.4, -9.1, u);
              cz = THREE.MathUtils.lerp(5.8, 6.8, u);
              cYaw = Math.atan2(1.3, 1.0);
              cWalking = true;
              courier.headGroup.rotation.x = 0.06;
              courier.headGroup.rotation.y = 0;
              courier.rightArm.rotation.x = -1.18;
              courier.leftArm.rotation.x = courier.restLeftArmX;
              courier.leftArm.rotation.z = 0;
            } else if (cCyc < 0.72) {
              // Ringing intercom / glancing up at apartment windows waiting for customer
              const u = (cCyc - 0.42) / 0.3;
              cx = -9.1;
              cz = 6.8;
              cYaw = 0.25;
              const lookSweep = Math.sin(u * Math.PI);
              courier.headGroup.rotation.x = -0.28 * lookSweep;
              courier.headGroup.rotation.y = -0.42 * lookSweep;
              courier.rightArm.rotation.x = u < 0.28 ? -1.42 + Math.sin(t * 6.0) * 0.08 : -1.02;
              courier.leftArm.rotation.x = -0.22;
              courier.leftArm.rotation.z = 0;
            } else if (cCyc < 0.88) {
              // Walking back to bike point while adjusting thermal pack strap
              const u = (cCyc - 0.72) / 0.16;
              cx = THREE.MathUtils.lerp(-9.1, -10.4, u);
              cz = THREE.MathUtils.lerp(6.8, 5.8, u);
              cYaw = Math.atan2(-1.3, -1.0);
              cWalking = true;
              courier.headGroup.rotation.x = 0.12;
              courier.headGroup.rotation.y = 0.08;
              courier.rightArm.rotation.x = -1.25;
              courier.leftArm.rotation.x = -1.02;
              courier.leftArm.rotation.z = -0.18;
            } else {
              // Adjusting strap & checking next delivery
              const u = (cCyc - 0.88) / 0.12;
              const adj = Math.sin(u * Math.PI);
              courier.headGroup.rotation.x = 0.18;
              courier.headGroup.rotation.y = 0.1;
              courier.rightArm.rotation.x = -1.32;
              courier.leftArm.rotation.x = -1.12 - adj * 0.28;
              courier.leftArm.rotation.z = -0.22 * adj;
            }

            courier.group.position.set(cx, 0.02, cz);
            courier.group.rotation.y = dampAngle(courier.group.rotation.y, cYaw, 9.0, dt);
            if (cWalking) {
              applyAnatomicalWalkLegs(courier, t * 6.4, 0.34, 0.64);
            } else {
              applyAnatomicalStandLegs(courier);
            }
          }

          // Animate Dog Walker Евгения Новикова & Leashed Corgi circling courtyard flowerbed with genuine sniff pauses
          const dogWalker = chosen.figs[5];
          const dogRig = chosen.dogRig;
          if (dogWalker && dogRig) {
            const circuitWps: [number, number][] = [
              [-4.0, 3.2],
              [4.5, 3.2],
              [5.2, 0.4],
              [-3.8, 0.4],
            ];
            const cTime = (t * 0.045 + chosen.phaseSeed * 0.23) % 1;
            const numLegs = circuitWps.length;
            const legFloat = cTime * numLegs;
            const legIdx = Math.floor(legFloat);
            const nextIdx = (legIdx + 1) % numLegs;
            const legFrac = legFloat - legIdx;
            const isSniffPause = (legIdx === 0 || legIdx === 2) && legFrac < 0.24;
            const legU = (legIdx === 0 || legIdx === 2)
              ? Math.max(0, (legFrac - 0.24) / 0.76)
              : legFrac;

            const [w1x, w1z] = circuitWps[legIdx];
            const [w2x, w2z] = circuitWps[nextIdx];
            const curX = w1x + (w2x - w1x) * legU;
            const curZ = w1z + (w2z - w1z) * legU;
            const heading = Math.atan2(w2x - w1x, w2z - w1z);

            dogWalker.group.position.set(curX, 0.02, curZ);
            dogWalker.group.rotation.y = heading;
            const dwSw = isSniffPause ? 0 : Math.sin(t * 6.5) * 0.36;
            if (isSniffPause) {
              applyAnatomicalStandLegs(dogWalker);
            } else {
              applyAnatomicalWalkLegs(dogWalker, t * 6.5, 0.36, 0.64);
            }
            dogWalker.leftArm.rotation.x = isSniffPause ? dogWalker.restLeftArmX : dwSw * 0.45;
            dogWalker.rightArm.rotation.x = -0.45;
            dogWalker.headGroup.rotation.x = isSniffPause ? 0.22 : 0.04;

            const dogOffX = Math.sin(heading) * 1.15 + Math.cos(heading) * 0.45;
            const dogOffZ = Math.cos(heading) * 1.15 - Math.sin(heading) * 0.45;
            dogRig.root.position.set(curX + dogOffX, 0.02, curZ + dogOffZ);
            dogRig.root.rotation.y = heading;

            const dogSw = isSniffPause ? 0 : Math.sin(t * 9.5) * 0.45;
            dogRig.flLeg.rotation.x = dogSw;
            dogRig.frLeg.rotation.x = -dogSw;
            dogRig.blLeg.rotation.x = -dogSw;
            dogRig.brLeg.rotation.x = dogSw;
            dogRig.tailPivot.rotation.y = Math.sin(t * 15.0) * 0.55;
            dogRig.headGroup.rotation.x = isSniffPause
              ? 0.44 + Math.sin(t * 7.5) * 0.14
              : Math.sin(t * 4.0) * 0.12;
          }

          // Animate Courtyard Carousel, Slide Child, Sandbox Toddlers, Bench Parent & 2-Player Garage Streetball (24/7)
          const pg = chosen.garagePlaygroundRig;
          if (pg) {
            // A) Spinning Roundabout Carousel with 2 children holding crimson handrails
            const carSpeed = 1.28 + 0.34 * Math.sin(t * 0.42);
            pg.carouselPivot.rotation.y += dt * carSpeed;
            for (let k = 0; k < 2; k++) {
              const ck = pg.carouselKids[k];
              ck.leftArm.rotation.x = -1.28;
              ck.rightArm.rotation.x = -1.28;
              ck.leftForearm.rotation.x = -0.35;
              ck.rightForearm.rotation.x = -0.35;
              // Outward centrifugal lean relative to local orientation
              ck.group.rotation.x = 0;
              ck.group.rotation.z = -(0.07 + 0.04 * Math.sin(t * 0.42));
              ck.headGroup.rotation.y = Math.sin(t * 1.45 + k * 2.3) * 0.36;
              ck.leftLeg.rotation.set(0.08 * Math.sin(t * 2.2 + k), 0, 0);
              ck.rightLeg.rotation.set(-0.08 * Math.sin(t * 2.2 + k), 0, 0);
              ck.leftShin.rotation.set(0.08, 0, 0);
              ck.rightShin.rotation.set(0.08, 0, 0);
            }

            // B) Child Climbing 4 Ladder Steps & Sliding Down the Red Chute at (6.2, 2.2)
            const sCyc = ((t * 0.105 + chosen.phaseSeed * 0.41) % 1 + 1) % 1;
            const sc = pg.slideChild;
            if (sCyc < 0.32) {
              // Climb 4 steps upward
              const u = sCyc / 0.32;
              sc.group.position.set(6.2, 0.02 + u * 1.32, 0.88 + u * 0.56);
              sc.group.rotation.set(0, 0, 0);
              const clSw = Math.sin(u * Math.PI * 8) * 0.52;
              sc.leftLeg.rotation.set(Math.min(0, -clSw), 0, 0);
              sc.rightLeg.rotation.set(Math.min(0, clSw), 0, 0);
              sc.leftShin.rotation.set(Math.max(0.08, clSw * 0.9), 0, 0);
              sc.rightShin.rotation.set(Math.max(0.08, -clSw * 0.9), 0, 0);
              sc.leftArm.rotation.set(-1.35 + clSw * 0.45, 0, 0);
              sc.rightArm.rotation.set(-1.35 - clSw * 0.45, 0, 0);
              sc.headGroup.rotation.x = -0.22;
            } else if (sCyc < 0.44) {
              // Step onto top platform & sit down at top of chute (negative leg.rotation.x swings legs forward)
              const u = (sCyc - 0.32) / 0.12;
              sc.group.position.set(6.2, 1.34 - u * 0.44, 1.44 + u * 0.48);
              sc.group.rotation.set(-0.18 * u, 0, 0);
              sc.leftLeg.rotation.set(-1.28 * u, 0, 0);
              sc.rightLeg.rotation.set(-1.28 * u, 0, 0);
              sc.leftShin.rotation.set(0.25, 0, 0);
              sc.rightShin.rotation.set(0.25, 0, 0);
              sc.leftArm.rotation.set(-0.55, 0, 0.25);
              sc.rightArm.rotation.set(-0.55, 0, -0.25);
              sc.headGroup.rotation.x = 0.22;
            } else if (sCyc < 0.64) {
              // Whoosh down the red slide chute!
              const u = (sCyc - 0.44) / 0.2;
              const easeU = u * u * (1.35 - 0.35 * u);
              sc.group.position.set(6.2, 0.9 + (0.02 - 0.9) * easeU, 1.92 + (3.62 - 1.92) * easeU);
              sc.group.rotation.set(-0.24, 0, 0);
              sc.leftLeg.rotation.set(-1.32, 0, 0);
              sc.rightLeg.rotation.set(-1.32, 0, 0);
              sc.leftShin.rotation.set(0.12, 0, 0);
              sc.rightShin.rotation.set(0.12, 0, 0);
              sc.leftArm.rotation.set(-0.85, 0, 0.78);
              sc.rightArm.rotation.set(-0.85, 0, -0.78);
              sc.headGroup.rotation.x = 0.15;
            } else {
              // Stand up at bottom and jog around the side of slide back to ladder
              const u = (sCyc - 0.64) / 0.36;
              sc.group.rotation.x = 0;
              sc.leftArm.rotation.z = 0;
              sc.rightArm.rotation.z = 0;
              sc.headGroup.rotation.x = 0.04;
              if (u < 0.5) {
                const su = u / 0.5;
                const nx = 6.2 - Math.sin(su * Math.PI) * 1.05;
                const nz = 3.62 - su * 1.38;
                sc.group.position.set(nx, 0.02, nz);
                sc.group.rotation.y = Math.atan2(-Math.cos(su * Math.PI) * 1.05, -1.38);
              } else {
                const su = (u - 0.5) / 0.5;
                const nx = 6.2 - Math.sin((1 - su) * Math.PI) * 0.65;
                const nz = 2.24 - su * 1.36;
                sc.group.position.set(nx, 0.02, nz);
                sc.group.rotation.y = Math.atan2(Math.cos((1 - su) * Math.PI) * 0.65, -1.36);
              }
              const jSw = Math.sin(t * 9.5) * 0.48;
              applyAnatomicalWalkLegs(sc, t * 9.5, 0.46, 0.78);
              sc.leftArm.rotation.x = jSw * 0.65;
              sc.rightArm.rotation.x = -jSw * 0.65;
            }

            // C) Sandbox Toddlers Building Sandcastles + Parent Watching from Bench
            const [sk1, sk2] = pg.sandKids;
            sk1.leftArm.rotation.x = -0.68 + Math.sin(t * 3.9) * 0.28;
            sk1.rightArm.rotation.x = -0.68 - Math.sin(t * 3.9) * 0.28;
            sk1.headGroup.rotation.x = 0.24;
            sk1.headGroup.rotation.y = Math.sin(t * 1.2) * 0.2;
            sk2.leftArm.rotation.x = -0.64 - Math.cos(t * 3.5) * 0.26;
            sk2.rightArm.rotation.x = -0.64 + Math.cos(t * 3.5) * 0.26;
            sk2.headGroup.rotation.x = 0.26;
            sk2.headGroup.rotation.y = -Math.sin(t * 1.4) * 0.22;

            pg.benchParent.headGroup.rotation.y = Math.sin(t * 0.52 + chosen.phaseSeed) * 0.44;
            pg.benchParent.headGroup.rotation.x = 0.08;
            pg.benchParent.rightArm.rotation.x = -0.55 - Math.max(0, Math.sin(t * 0.85)) * 0.42;

            // D) Two-Player Garage Streetball at Brick Wall Hoop (-3.38, 2.78, 3.00)
            const [p1, p2] = pg.bballPlayers;
            const bball = pg.basketball;
            const bCyc = ((t * 0.125 + chosen.phaseSeed * 0.27) % 1 + 1) % 1;
            const hoopX = -3.38;
            const hoopY = 2.82;
            const hoopZ = 3.0;

            if (bCyc < 0.28) {
              // Phase 1: Player 1 dribbles inward toward free-throw position with hand-ball IK contact
              const u = bCyc / 0.28;
              const p1x = -4.75 + u * 0.65;
              const p1z = 4.95 - u * 0.55;
              const p1s = p1.baseScale;
              p1.group.position.set(p1x, 0.02, p1z);
              p1.group.rotation.y = Math.atan2(hoopX - p1x, hoopZ - p1z);
              applyAnatomicalWalkLegs(p1, u * Math.PI * 3, 0.28, 0.52);
              p1.leftArm.rotation.set(-0.35, 0, -0.14);

              const dribblePhase = u * 3.0;
              const bIdx = Math.floor(dribblePhase);
              const bFrac = dribblePhase - bIdx;
              const by = 0.16 + 4 * bFrac * (1 - bFrac) * 0.84;
              const bx = p1x + 0.28;
              const bz = p1z - 0.16;
              bball.position.set(bx, by, bz);

              if (chosen.lastBballBounceIdx !== bIdx) {
                chosen.lastBballBounceIdx = bIdx;
                if (distAct < 72 && onBasketballAudio) {
                  onBasketballAudio('bounce', anc.worldX + bx * anc.cosR + bz * anc.sinR, anc.worldZ - bx * anc.sinR + bz * anc.cosR);
                }
              }

              const handY = Math.max(0.8, Math.min(1.14, by + 0.14));
              _ikTargetR.set(0.24 / p1s, (handY - 0.02) / p1s, 0.26 / p1s);
              _ikPoleR.set(0.18, 0.24, -0.85);
              solveTwoBoneIK(p1.rightArm, p1.rightForearm, _ikTargetR, _ikPoleR, -1, 0.21, 0.205, 0.08, 2.62);

              const p2x = -2.15 + Math.sin(u * Math.PI) * 0.18;
              const p2z = 5.25 - u * 0.35;
              p2.group.position.set(p2x, 0.02, p2z);
              p2.group.rotation.y = Math.atan2(p1x - p2x, p1z - p2z);
              p2.leftArm.rotation.x = -0.75;
              p2.rightArm.rotation.x = -0.75;
              applyAnatomicalWalkLegs(p2, u * Math.PI * 3 + Math.PI, 0.2, 0.44);
            } else if (bCyc < 0.44) {
              // Phase 2: Player 1 sends crisp chest pass to Player 2
              const u = (bCyc - 0.28) / 0.16;
              const p1x = -4.1;
              const p1z = 4.4;
              const p2x = -2.15;
              const p2z = 4.9;
              p1.group.position.set(p1x, 0.02, p1z);
              p1.group.rotation.y = Math.atan2(p2x - p1x, p2z - p1z);
              p1.leftArm.rotation.set(-1.25 + u * 0.4, 0, 0);
              p1.rightArm.rotation.set(-1.25 + u * 0.4, 0, 0);
              p1.rightForearm.rotation.set(-0.35, 0, 0);
              applyAnatomicalStandLegs(p1);

              p2.group.position.set(p2x, 0.02, p2z);
              p2.group.rotation.y = Math.atan2(p1x - p2x, p1z - p2z);
              p2.leftArm.rotation.x = -1.05;
              p2.rightArm.rotation.x = -1.05;
              p2.leftLeg.rotation.set(-0.12, 0, 0);
              p2.rightLeg.rotation.set(-0.12, 0, 0);
              p2.leftShin.rotation.set(0.22, 0, 0);
              p2.rightShin.rotation.set(0.22, 0, 0);

              bball.position.set(
                p1x + (p2x - p1x) * u,
                1.08 + Math.sin(u * Math.PI) * 0.44,
                p1z + (p2z - p1z) * u
              );
            } else if (bCyc < 0.72) {
              // Phase 3: Player 2 steps forward & launches parabolic jump-shot into brick-wall hoop!
              const u = (bCyc - 0.44) / 0.28;
              const p2x = -2.15 - Math.min(1, u * 1.4) * 0.25;
              const p2z = 4.9 - Math.min(1, u * 1.4) * 0.35;
              const shotPrep = Math.min(1, u / 0.25);
              const shotFlyU = Math.max(0, (u - 0.25) / 0.75);
              const jumpY = u > 0.15 && u < 0.55 ? Math.sin(((u - 0.15) / 0.4) * Math.PI) * 0.32 : 0;

              p2.group.position.set(p2x, 0.02 + jumpY, p2z);
              p2.group.rotation.y = Math.atan2(hoopX - p2x, hoopZ - p2z);
              p2.rightArm.rotation.set(u < 0.25 ? -0.95 - shotPrep * 1.45 : -2.4 + shotFlyU * 0.9, 0, 0);
              p2.leftArm.rotation.set(-0.85, 0, 0);
              const jFlex = jumpY > 0.05 ? 0.36 : 0.12;
              p2.leftLeg.rotation.set(-jFlex * 0.45, 0, 0);
              p2.rightLeg.rotation.set(-jFlex * 0.45, 0, 0);
              p2.leftShin.rotation.set(jFlex, 0, 0);
              p2.rightShin.rotation.set(jFlex, 0, 0);
              applyAnatomicalStandLegs(p1);

              p1.group.position.set(-4.1 + u * 0.35, 0.02, 4.4 - u * 0.3);
              p1.group.rotation.y = Math.atan2(hoopX - (-4.1 + u * 0.35), hoopZ - (4.4 - u * 0.3));
              p1.leftArm.rotation.set(-0.45, 0, 0);
              p1.rightArm.rotation.set(-0.45, 0, 0);

              if (u < 0.25) {
                bball.position.set(p2x - 0.14, 1.38 + shotPrep * 0.56, p2z - 0.25);
              } else {
                const startX = p2x - 0.14;
                const startZ = p2z - 0.25;
                bball.position.set(
                  startX + (hoopX - startX) * shotFlyU,
                  1.94 + (hoopY - 1.94) * shotFlyU + Math.sin(shotFlyU * Math.PI) * 1.55,
                  startZ + (hoopZ - startZ) * shotFlyU
                );
                const shotEpoch = Math.floor(t * 0.125 + chosen.phaseSeed * 0.27);
                if (shotFlyU > 0.88 && chosen.lastBballRimEpoch !== shotEpoch) {
                  chosen.lastBballRimEpoch = shotEpoch;
                  if (distAct < 72 && onBasketballAudio) {
                    onBasketballAudio('rim', anc.worldX + hoopX * anc.cosR + hoopZ * anc.sinR, anc.worldZ - hoopX * anc.sinR + hoopZ * anc.cosR);
                  }
                }
              }
            } else {
              // Phase 4: Clean swish drop through net + floor bounce back to Player 1
              const u = (bCyc - 0.72) / 0.28;
              if (u < 0.32) {
                const dropU = u / 0.32;
                bball.position.set(hoopX, hoopY - dropU * dropU * (hoopY - 0.18), hoopZ);
              } else {
                const rebU = (u - 0.32) / 0.68;
                const rebBounceIdx = 10 + Math.floor(rebU * 2);
                const rebFrac = rebU * 2 - Math.floor(rebU * 2);
                const rx = hoopX + (-4.5 - hoopX) * rebU;
                const rz = hoopZ + (4.85 - hoopZ) * rebU;
                bball.position.set(rx, 0.16 + 4 * rebFrac * (1 - rebFrac) * (1 - rebU * 0.35) * 0.72, rz);
                if (chosen.lastBballBounceIdx !== rebBounceIdx) {
                  chosen.lastBballBounceIdx = rebBounceIdx;
                  if (distAct < 72 && onBasketballAudio) {
                    onBasketballAudio('bounce', anc.worldX + rx * anc.cosR + rz * anc.sinR, anc.worldZ - rx * anc.sinR + rz * anc.cosR);
                  }
                }
              }
              const retP1X = -3.75 + (-4.75 + 3.75) * u;
              const retP1Z = 4.1 + (4.95 - 4.1) * u;
              p1.group.position.set(retP1X, 0.02, retP1Z);
              p1.group.rotation.y = Math.atan2(bball.position.x - retP1X, bball.position.z - retP1Z);
              applyAnatomicalWalkLegs(p1, t * 7.2, 0.34, 0.64);
              p1.rightArm.rotation.set(-0.65, 0, 0);

              const retP2X = -2.4 + (-2.15 + 2.4) * u;
              const retP2Z = 4.55 + (5.25 - 4.55) * u;
              p2.group.position.set(retP2X, 0.02, retP2Z);
              p2.group.rotation.y = Math.atan2(hoopX - retP2X, hoopZ - retP2Z);
              applyAnatomicalWalkLegs(p2, t * 7.2 + Math.PI, 0.24, 0.5);
              p2.rightArm.rotation.set(-0.45, 0, 0);
            }
            bball.rotation.x += dt * 5.8;
            bball.rotation.z += dt * 3.1;
          }
        } else if (chosen.kind === 'street_musicians') {
          // 1. Seated Musician playing Acoustic Guitar (strumming/fretting) or Accordion (bellows pull/push)
          const mus = chosen.figs[0];
          if (mus) {
            if (chosen.musicianInstrKind === 'accordion') {
              const bellows = Math.sin(t * 3.4);
              mus.leftArm.rotation.set(-0.72, 0, -0.28 - bellows * 0.24);
              mus.leftForearm.rotation.set(-0.92 + bellows * 0.14, 0, 0);
              mus.rightArm.rotation.set(-0.66, 0, 0.22 + bellows * 0.16);
              mus.rightForearm.rotation.set(-0.98 - bellows * 0.12, 0, 0);
              mus.headGroup.rotation.x = 0.08 + Math.sin(t * 3.4) * 0.1;
            } else {
              const strum = Math.sin(t * 8.4);
              mus.rightArm.rotation.set(-0.72, 0, 0.12);
              mus.rightForearm.rotation.set(-0.95 + strum * 0.18, 0, strum * 0.22);
              mus.leftArm.rotation.set(-0.96, 0, -0.22);
              mus.leftForearm.rotation.set(-0.62 + Math.sin(t * 2.2) * 0.12, 0, 0);
              mus.headGroup.rotation.x = 0.12 + Math.sin(t * 4.1) * 0.08;
            }
          }
          // 2. Audience listeners seated on benches (figs[1..2]) + standing listeners (figs[3..5])
          const audienceEnd = chosen.figs.length - 1;
          for (let f = 1; f < audienceEnd; f++) {
            const listener = chosen.figs[f];
            const beatPhase = Math.sin(t * 4.1 + f * 1.25);
            listener.headGroup.rotation.x = 0.06 + beatPhase * 0.14;
            if (f === 1) {
              // Seated listener holding coffee sips calmly while nodding to music
              const sip = Math.max(0, Math.sin(t * 1.45 + 0.4));
              listener.rightArm.rotation.x = -0.58 - sip * 0.42;
              listener.rightForearm.rotation.x = -0.78 - sip * 0.34;
              listener.leftArm.rotation.x = listener.restLeftArmX;
            } else if (f === 2 || f === 4) {
              listener.rightArm.rotation.x = -0.82 + Math.sin(t * 8.2) * 0.18;
              listener.leftArm.rotation.x = -0.82 - Math.sin(t * 8.2) * 0.18;
            }
          }
          // 3. Vocalist singing expressively into the Boom Microphone stand (last fig)
          const vocalist = chosen.figs[audienceEnd];
          if (vocalist && audienceEnd >= 6) {
            const sway = Math.sin(t * 2.6);
            vocalist.headGroup.rotation.x = -0.08 + Math.sin(t * 5.2) * 0.08;
            vocalist.headGroup.rotation.y = sway * 0.12;
            vocalist.rightArm.rotation.set(-1.12, 0, -0.08 + sway * 0.1);
            vocalist.rightForearm.rotation.set(-0.48, 0, 0);
            vocalist.leftArm.rotation.set(-0.42 + sway * 0.14, 0, 0.1);
          }

          // Trigger spatial Arbat live acoustic guitar music when rider is in acoustic range!
          if (distAct < 72) {
            if (!chosen.lastAudioSec || elapsedSec - chosen.lastAudioSec > 7.5) {
              chosen.lastAudioSec = elapsedSec;
              onStreetMusician?.(anc.worldX, anc.worldZ);
            }
          }
        }

        // Register all visible block-activity human actors into close-range humanColliders!
        if (distAct < 36) {
          for (let fIdx = 0; fIdx < chosen.figs.length; fIdx++) {
            const fg = chosen.figs[fIdx].group;
            if (!fg.visible || fg.parent !== chosen.root) continue;
            const hWx = anc.worldX + fg.position.x * anc.cosR + fg.position.z * anc.sinR;
            const hWz = anc.worldZ - fg.position.x * anc.sinR + fg.position.z * anc.cosR;
            recordHumanCollider(hWx, hWz, playerX, playerZ, 0.36);
          }
          if (chosen.activeScooterGroup && chosen.activeScooterGroup.visible) {
            const sg = chosen.activeScooterGroup;
            const sWx = anc.worldX + sg.position.x * anc.cosR + sg.position.z * anc.sinR;
            const sWz = anc.worldZ - sg.position.x * anc.sinR + sg.position.z * anc.cosR;
            recordHumanCollider(sWx, sWz, playerX, playerZ, 0.42);
          }
        }
      }

      for (let sIdx = 0; sIdx < blockActivitySlots.length; sIdx++) {
        const sl = blockActivitySlots[sIdx];
        if (prevKeys[sIdx] && sl.assignedKey !== prevKeys[sIdx]) {
          if (sl.hotdogState) {
            for (let q = 0; q < sl.hotdogState.custs.length; q++) {
              const c = sl.hotdogState.custs[q];
              if (c.originPorchKey) {
                releasePorch(c.originPorchKey, `${prevKeys[sIdx]}:hd:${q}`, elapsedSec);
                c.originPorchKey = '';
              }
            }
          }
          if (sl.vendingState) {
            for (let q = 0; q < sl.vendingState.custs.length; q++) {
              const c = sl.vendingState.custs[q];
              if (c.originPorchKey) {
                releasePorch(c.originPorchKey, `${prevKeys[sIdx]}:vend:q${q}`, elapsedSec);
                c.originPorchKey = '';
              }
            }
          }
          if (sl.paymentState) {
            for (let q = 0; q < sl.paymentState.custs.length; q++) {
              const c = sl.paymentState.custs[q];
              if (c.originPorchKey) {
                releasePorch(c.originPorchKey, `${prevKeys[sIdx]}:pay:q${q}`, elapsedSec);
                c.originPorchKey = '';
              }
            }
          }
          if (sl.scooterState) {
            if (sl.scooterState.originPorchKey) {
              releasePorch(sl.scooterState.originPorchKey, `${prevKeys[sIdx]}:sc:${sl.scooterState.activeRiderIdx}`, elapsedSec);
              sl.scooterState.originPorchKey = '';
            }
            sl.scooterState.init = false;
            sl.scooterState.phase = 'idle';
            sl.scooterState.worldWaypoints = [];
          }
        }
        if (sl.assignedKey === '') {
          sl.root.visible = false;
        }
      }
    }

    // 6B-1A2. Burger Diner Walk-In Queues (Star Burger & Drive-Thru walk-up counter)
    const nearBurgers: BurgerVenueAnchor[] = getNearbyBurgerVenueAnchors(playerX, playerZ, 195);
    {
      const prevBKeys = burgerVenueSlots.map((s) => s.assignedKey);
      for (let bIdx = 0; bIdx < burgerVenueSlots.length; bIdx++) {
        burgerVenueSlots[bIdx].assignedKey = '';
        burgerVenueSlots[bIdx].anchor = null;
      }

      for (let aIdx = 0; aIdx < nearBurgers.length; aIdx++) {
        const anc = nearBurgers[aIdx];
        let chosenSlot: BurgerVenueSlot | null = null;
        for (let bIdx = 0; bIdx < burgerVenueSlots.length; bIdx++) {
          if (burgerVenueSlots[bIdx].assignedKey === '' && prevBKeys[bIdx] === anc.key) {
            chosenSlot = burgerVenueSlots[bIdx];
            break;
          }
        }
        if (!chosenSlot) {
          for (let bIdx = 0; bIdx < burgerVenueSlots.length; bIdx++) {
            if (burgerVenueSlots[bIdx].assignedKey === '') {
              chosenSlot = burgerVenueSlots[bIdx];
              break;
            }
          }
        }
        if (!chosenSlot) break;
        chosenSlot.assignedKey = anc.key;
        chosenSlot.anchor = anc;
      }

      for (let bIdx = 0; bIdx < burgerVenueSlots.length; bIdx++) {
        const slot = burgerVenueSlots[bIdx];
        if (prevBKeys[bIdx] && slot.assignedKey !== prevBKeys[bIdx]) {
          for (let q = 0; q < slot.custs.length; q++) {
            const c = slot.custs[q];
            if (c.originPorchKey) {
              releasePorch(c.originPorchKey, `${prevBKeys[bIdx]}:bg:${q}`, elapsedSec);
              c.originPorchKey = '';
            }
            c.mode = 'absent';
            c.originDoorTimer = 0;
            slot.figs[q].group.visible = false;
          }
          slot.init = false;
        }
        const anc = slot.anchor;
        if (!slot.assignedKey || !anc) {
          for (let q = 0; q < slot.figs.length; q++) slot.figs[q].group.visible = false;
          continue;
        }

        const distVenue = Math.hypot(anc.counterWorldX - playerX, anc.counterWorldZ - playerZ);
        if (distVenue > 188) {
          for (let q = 0; q < slot.figs.length; q++) slot.figs[q].group.visible = false;
          continue;
        }

        const t = elapsedSec + slot.phaseSeed;
        const wave = 0.65 * Math.sin(t * 0.12) + 0.35 * Math.cos(t * 0.08 + 1.4);
        const targetQ = Math.max(1, Math.min(4, Math.round(2.4 + wave * 1.4)));

        if (!slot.init) {
          slot.init = true;
          const initQ = Math.min(2, targetQ);
          for (let q = 0; q < initQ; q++) {
            const idx = (slot.arrivalCursor + q) % slot.custs.length;
            const c = slot.custs[idx];
            c.mode = 'queued';
            c.queueRankHint = q;
            c.worldX = anc.counterWorldX + anc.queueAxisX * (0.45 + q * 1.05);
            c.worldZ = anc.counterWorldZ + anc.queueAxisZ * (0.45 + q * 1.05);
            c.worldY =
              queryResidentialPorchElevation(c.worldX, c.worldZ) ??
              queryCitySurface(c.worldX, c.worldZ, anc.facingYaw).groundY + 0.01;
            c.headingYaw = anc.facingYaw;
            c.serviceProgress = q === 0 ? 0.22 : 0;
            c.worldWaypoints = [];
            c.wpIdx = 0;
            c.originPorchKey = '';
            c.originDoorTimer = 0;
          }
          slot.arrivalCursor = (slot.arrivalCursor + initQ) % slot.custs.length;
        }

        let activeQueued = 0;
        let activeArriving = 0;
        for (let q = 0; q < slot.custs.length; q++) {
          if (slot.custs[q].mode === 'queued') activeQueued++;
          else if (slot.custs[q].mode === 'arriving') activeArriving++;
        }

        slot.spawnCooldown = Math.max(0, slot.spawnCooldown - dt);
        if (activeQueued + activeArriving < targetQ && slot.spawnCooldown <= 0) {
          for (let off = 0; off < slot.custs.length; off++) {
            const q = (slot.arrivalCursor + off) % slot.custs.length;
            const c = slot.custs[q];
            if (c.mode === 'absent') {
              const tailDist = 0.55 + Math.min(4, activeQueued) * 1.05;
              const tailX = anc.counterWorldX + anc.queueAxisX * tailDist;
              const tailZ = anc.counterWorldZ + anc.queueAxisZ * tailDist;
              const origin = pickHiddenQueueOrigin(
                { worldX: anc.counterWorldX, worldZ: anc.counterWorldZ, cosR: 1, sinR: 0 },
                tailX - anc.counterWorldX,
                tailZ - anc.counterWorldZ,
                q + slot.serveCount + Math.floor(t),
                `${slot.assignedKey}:bg:${q}`,
                elapsedSec
              );
              c.mode = 'arriving';
              c.worldX = anc.counterWorldX + origin.startLx;
              c.worldZ = anc.counterWorldZ + origin.startLz;
              c.worldY =
                queryResidentialPorchElevation(c.worldX, c.worldZ) ??
                queryCitySurface(c.worldX, c.worldZ, 0).groundY + 0.01;
              c.worldWaypoints = origin.worldWaypoints;
              c.wpIdx = 0;
              c.originPorchKey = origin.originPorchKey;
              c.originDoorX = origin.originDoorX;
              c.originDoorZ = origin.originDoorZ;
              c.originDoorTimer = origin.originDoorTimer;
              c.serviceProgress = 0;
              c.avoidSide = 0;
              c.avoidTimer = 0;
              c.stuckTimer = 0;
              c.lastWpDist = 999;
              slot.arrivalCursor = (q + 1) % slot.custs.length;
              slot.spawnCooldown = 3.1 + ((q + slot.serveCount) % 3) * 1.2;
              break;
            }
          }
        }

        for (let q = 0; q < slot.custs.length; q++) {
          const c = slot.custs[q];
          const fig = slot.figs[q];
          const ownerId = `${slot.assignedKey}:bg:${q}`;
          if (c.mode === 'absent') {
            if (c.originPorchKey) {
              releasePorch(c.originPorchKey, ownerId, elapsedSec);
              c.originPorchKey = '';
            }
            fig.group.visible = false;
            c.originDoorTimer = 0;
            continue;
          }

          if (c.originDoorTimer > 0) c.originDoorTimer = Math.max(0, c.originDoorTimer - dt);

          let rank = 0;
          const tailGoalX = anc.counterWorldX + anc.queueAxisX * (0.45 + Math.min(4, activeQueued) * 1.05);
          const tailGoalZ = anc.counterWorldZ + anc.queueAxisZ * (0.45 + Math.min(4, activeQueued) * 1.05);
          let goalX = tailGoalX;
          let goalZ = tailGoalZ;
          const followingWorldPath =
            c.mode === 'arriving' && c.worldWaypoints.length > 0 && c.wpIdx < c.worldWaypoints.length;

          if (followingWorldPath) {
            const wp = c.worldWaypoints[c.wpIdx];
            goalX = wp[0];
            goalZ = wp[1];
          } else if (c.mode === 'queued') {
            const myProj = (c.worldX - anc.counterWorldX) * anc.queueAxisX + (c.worldZ - anc.counterWorldZ) * anc.queueAxisZ;
            for (let o = 0; o < slot.custs.length; o++) {
              if (o !== q && slot.custs[o].mode === 'queued') {
                const oProj =
                  (slot.custs[o].worldX - anc.counterWorldX) * anc.queueAxisX +
                  (slot.custs[o].worldZ - anc.counterWorldZ) * anc.queueAxisZ;
                if (oProj < myProj || (Math.abs(oProj - myProj) < 0.02 && o < q)) {
                  rank++;
                }
              }
            }
            goalX = anc.counterWorldX + anc.queueAxisX * (0.45 + rank * 1.05);
            goalZ = anc.counterWorldZ + anc.queueAxisZ * (0.45 + rank * 1.05);
          }

          const d = Math.hypot(goalX - c.worldX, goalZ - c.worldZ);
          const moving = followingWorldPath ? d > 0.58 : d > 0.14;
          let bgMovedActualSpeed = 0;
          if (moving) {
            const prevBgX = c.worldX;
            const prevBgZ = c.worldZ;
            if (followingWorldPath) {
              const onPorchExit = c.wpIdx < 2;
              const moveRes = stepNpcWithAvoidance(
                c,
                goalX,
                goalZ,
                c.walkSpeed,
                dt,
                0.36,
                0,
                0,
                !onPorchExit && distVenue < 130
              );
              bgMovedActualSpeed = moveRes.actualSpeed;
              if (moveRes.advancedWp && !onPorchExit) {
                c.wpIdx++;
              }
            } else {
              const step = Math.min(d, c.walkSpeed * dt);
              c.worldX += ((goalX - c.worldX) / d) * step;
              c.worldZ += ((goalZ - c.worldZ) / d) * step;
              c.headingYaw = dampAngle(c.headingYaw, Math.atan2(goalX - c.worldX, goalZ - c.worldZ), 11.0, dt);
              bgMovedActualSpeed = dt > 1e-4 ? Math.hypot(c.worldX - prevBgX, c.worldZ - prevBgZ) / dt : 0;
            }
            if (bgMovedActualSpeed >= MIN_WALK_ACTUAL_SPEED_MPS) {
              c.stride += dt * c.walkSpeed * 4.8;
              const sw = Math.sin(c.stride) * 0.38;
              applyAnatomicalWalkLegs(fig, c.stride, 0.38, 0.66);
              fig.rightArm.rotation.x = fig.restRightArmX - sw * 0.24;
              fig.rightForearm.rotation.x = fig.restRightForearmX;
            } else {
              applyAnatomicalStandLegs(fig);
            }
          } else if (followingWorldPath) {
            c.wpIdx++;
            if (c.wpIdx >= 2 && c.originPorchKey) {
              releasePorch(c.originPorchKey, ownerId, elapsedSec);
              c.originPorchKey = '';
            }
          } else {
            if (c.mode === 'arriving') {
              c.mode = 'queued';
              c.serviceProgress = 0;
              if (c.originPorchKey) {
                releasePorch(c.originPorchKey, ownerId, elapsedSec);
                c.originPorchKey = '';
              }
            }
            c.headingYaw = dampAngle(c.headingYaw, anc.facingYaw, 10.0, dt);
            applyAnatomicalStandLegs(fig);

            if (c.mode === 'queued' && rank === 0) {
              const serviceDur = 5.0 + (q % 3) * 0.85;
              c.serviceProgress += dt / serviceDur;
              const tapWave = Math.sin(t * 4.8) * 0.5 + 0.5;
              fig.rightArm.rotation.x = c.serviceProgress < 0.65 ? -0.95 - tapWave * 0.16 : -0.68;
              fig.rightForearm.rotation.x = c.serviceProgress < 0.65 ? -0.45 + tapWave * 0.12 : -0.82;
              if (c.serviceProgress >= 1.0) {
                const bgOutcome = c.preferredOutcome;
                if (dispatchServedBuyer(c.worldX, c.worldZ, slot.serveCount + 1, 'burger', undefined, c.appearance, bgOutcome)) {
                  slot.serveCount++;
                  c.mode = 'absent';
                  fig.group.visible = false;
                  continue;
                }
                c.serviceProgress = 0.88;
              }
            } else {
              fig.rightArm.rotation.x = fig.restRightArmX;
              fig.rightForearm.rotation.x = fig.restRightForearmX;
              fig.headGroup.rotation.y = Math.sin(t * 1.1 + q * 1.3) * 0.16;
            }
          }

          clampPedestrianToSidewalkOrZebra(c.worldX, c.worldZ, _pedSafeOut);
          c.worldX = _pedSafeOut[0];
          c.worldZ = _pedSafeOut[1];
          c.worldY =
            queryResidentialPorchElevation(c.worldX, c.worldZ) ??
            queryCitySurface(c.worldX, c.worldZ, c.headingYaw).groundY + 0.01;
          fig.group.visible = distVenue < PED_VISIBLE_DIST;
          if (fig.group.visible) {
            recordHumanCollider(c.worldX, c.worldZ, playerX, playerZ, 0.36);
            fig.group.scale.setScalar(fig.baseScale);
            fig.group.position.set(c.worldX, c.worldY, c.worldZ);
            fig.group.rotation.set(0, c.headingYaw, 0);
          }
        }
      }
    }

    // 6B-1A3. Rotating Car-Swap Food Customer Pool (Arriving Cars -> Curb Park -> Buy Hotdog/Burger -> Drive Away -> Next Car/Driver)
    {
      interface DesiredFoodBayTarget {
        bayKey: string;
        venueKey: string;
        foodProp: 'hotdog' | 'burger';
        venueX: number;
        venueZ: number;
        orderX: number;
        orderZ: number;
        faceYaw: number;
        baySub: number;
      }
      const desiredBays: DesiredFoodBayTarget[] = [];

      for (let aIdx = 0; aIdx < nearActivities.length && desiredBays.length < MAX_ROTATING_CAR_BAYS; aIdx++) {
        const anc = nearActivities[aIdx];
        if (anc.kind !== 'hotdog_stand') continue;
        if (Math.hypot(anc.worldX - playerX, anc.worldZ - playerZ) > 185) continue;
        for (let sub = 0; sub < 2 && desiredBays.length < MAX_ROTATING_CAR_BAYS; sub++) {
          const lx = sub === 0 ? -1.35 : 1.15;
          const lz = 1.65;
          const ox = anc.worldX + lx * anc.cosR + lz * anc.sinR;
          const oz = anc.worldZ - lx * anc.sinR + lz * anc.cosR;
          const clearOrd = clampWaypointClear(ox, oz);
          desiredBays.push({
            bayKey: `${anc.key}:bay${sub}`,
            venueKey: anc.key,
            foodProp: 'hotdog',
            venueX: anc.worldX,
            venueZ: anc.worldZ,
            orderX: clearOrd[0],
            orderZ: clearOrd[1],
            faceYaw: anc.rotY + Math.PI,
            baySub: sub,
          });
        }
      }

      for (let bIdx = 0; bIdx < nearBurgers.length && desiredBays.length < MAX_ROTATING_CAR_BAYS; bIdx++) {
        const anc = nearBurgers[bIdx];
        if (Math.hypot(anc.counterWorldX - playerX, anc.counterWorldZ - playerZ) > 185) continue;
        const perpX = -anc.queueAxisZ;
        const perpZ = anc.queueAxisX;
        for (let sub = 0; sub < 2 && desiredBays.length < MAX_ROTATING_CAR_BAYS; sub++) {
          const latShift = sub === 0 ? -0.95 : 0.95;
          const ox = anc.counterWorldX + anc.queueAxisX * 0.55 + perpX * latShift;
          const oz = anc.counterWorldZ + anc.queueAxisZ * 0.55 + perpZ * latShift;
          const clearOrd = clampWaypointClear(ox, oz);
          desiredBays.push({
            bayKey: `${anc.key}:bay${sub}`,
            venueKey: anc.key,
            foodProp: 'burger',
            venueX: anc.counterWorldX,
            venueZ: anc.counterWorldZ,
            orderX: clearOrd[0],
            orderZ: clearOrd[1],
            faceYaw: anc.facingYaw,
            baySub: sub,
          });
        }
      }

      const prevBayKeys = customerCarBays.map((b) => b.bayKey);
      const keptBaySlots = new Set<number>();
      const matchedTargetKeys = new Set<string>();
      const reservedBayCoords: Array<[number, number]> = [];

      for (let dIdx = 0; dIdx < desiredBays.length; dIdx++) {
        const target = desiredBays[dIdx];
        for (let i = 0; i < customerCarBays.length; i++) {
          if (!keptBaySlots.has(i) && prevBayKeys[i] === target.bayKey) {
            keptBaySlots.add(i);
            matchedTargetKeys.add(target.bayKey);
            customerCarBays[i].venueOrderX = target.orderX;
            customerCarBays[i].venueOrderZ = target.orderZ;
            customerCarBays[i].venueFaceYaw = target.faceYaw;
            reservedBayCoords.push([customerCarBays[i].bayX, customerCarBays[i].bayZ]);
            break;
          }
        }
      }

      const startRotatingCarApproach = (bay: CustomerCarBay, initialStartup: boolean) => {
        const tDir =
          bay.bayAxis === 'ns'
            ? bay.baySideSign > 0
              ? -1
              : 1
            : bay.baySideSign > 0
              ? 1
              : -1;
        const candidateUpstream = initialStartup && elapsedSec < 3.5
          ? [550, 440, 320]
          : [550, 460, 360, 260];
        let chosenUpstream = -1;
        let startX = 0;
        let startZ = 0;
        let fromAlong = 0;
        for (let uIdx = 0; uIdx < candidateUpstream.length; uIdx++) {
          const uDist = candidateUpstream[uIdx];
          const candAlong = bay.bayAlong - tDir * uDist;
          const [cx, cz] =
            bay.bayAxis === 'ns'
              ? [evalNsRoadAtZ(bay.bayLineIdx, candAlong).centerX + bay.baySideSign * 8.4, candAlong]
              : [candAlong, evalEwRoadAtX(bay.bayLineIdx, candAlong).centerZ + bay.baySideSign * 8.4];
          const distToP = Math.hypot(cx - playerX, cz - playerZ);
          const fwdDotToP = (cx - playerX) * _pFwdX + (cz - playerZ) * _pFwdZ;
          const isOutOfSight = distToP >= 542 || (fwdDotToP <= -175 && distToP >= 210);
          if (isOutOfSight) {
            chosenUpstream = uDist;
            startX = cx;
            startZ = cz;
            fromAlong = candAlong;
            break;
          }
        }
        if (chosenUpstream < 0) {
          bay.phase = 'cooldown';
          bay.phaseTimer = 1.6 + (bay.bayIdx % 3) * 0.6;
          return;
        }
        const mergeStartAlong = bay.bayAlong - tDir * Math.min(28, chosenUpstream * 0.5);
        const startLane = buildFoodCarAlongRoute(
          bay.bayAxis,
          bay.bayLineIdx,
          bay.baySideSign,
          fromAlong,
          mergeStartAlong,
          8.4,
          8.4,
          8
        );
        const pullIn = buildFoodCarAlongRoute(
          bay.bayAxis,
          bay.bayLineIdx,
          bay.baySideSign,
          mergeStartAlong,
          bay.bayAlong,
          8.4,
          12.6,
          4
        );

        bay.roadWaypoints = [...startLane, ...pullIn];
        bay.roadWpIndex = 0;
        bay.carX = startX;
        bay.carZ = startZ;
        bay.carY = queryCitySurface(startX, startZ, bay.bayYaw).groundY;
        bay.carYaw = bay.bayYaw;
        bay.carSpeed = 11.5;
        bay.phase = 'approaching_bay';
        bay.phaseTimer = 0;
        bay.avoidSide = 0;
        bay.avoidTimer = 0;
        bay.stuckTimer = 0;
        bay.lastWpDist = 999;
      };

      for (let dIdx = 0; dIdx < desiredBays.length; dIdx++) {
        const target = desiredBays[dIdx];
        if (matchedTargetKeys.has(target.bayKey)) continue;
        let freeIdx = -1;
        for (let i = 0; i < customerCarBays.length; i++) {
          if (!keptBaySlots.has(i)) {
            freeIdx = i;
            break;
          }
        }
        if (freeIdx < 0) break;

        keptBaySlots.add(freeIdx);
        matchedTargetKeys.add(target.bayKey);
        const bay = customerCarBays[freeIdx];
        const curb = findClearFoodCurbBay(target.venueX, target.venueZ, target.baySub, reservedBayCoords);
        reservedBayCoords.push([curb.wx, curb.wz]);

        bay.bayKey = target.bayKey;
        bay.venueKey = target.venueKey;
        bay.foodProp = target.foodProp;
        bay.venueX = target.venueX;
        bay.venueZ = target.venueZ;
        bay.venueOrderX = target.orderX;
        bay.venueOrderZ = target.orderZ;
        bay.venueFaceYaw = target.faceYaw;
        bay.bayX = curb.wx;
        bay.bayZ = curb.wz;
        bay.bayYaw = curb.yaw;
        bay.bayAxis = curb.axis;
        bay.bayLineIdx = curb.lineIdx;
        bay.baySideSign = curb.sideSign;
        bay.bayAlong = curb.along;
        bay.curbStepX = curb.curbStepX;
        bay.curbStepZ = curb.curbStepZ;
        bay.cycleCount = freeIdx % 2;
        bay.activeCarIdx = bay.cycleCount % 2;
        bay.activeDriverIdx = bay.cycleCount % 2;

        startRotatingCarApproach(bay, true);
      }

      for (let i = 0; i < customerCarBays.length; i++) {
        const bay = customerCarBays[i];
        if (!keptBaySlots.has(i)) {
          bay.bayKey = '';
          bay.phase = 'cooldown';
          bay.phaseTimer = 0.6;
          for (let v = 0; v < bay.carVariants.length; v++) {
            bay.carVariants[v].root.visible = false;
            bay.carVariants[v].proxy.active = false;
            bay.carVariants[v].proxy.hasHazardsOn = false;
          }
          for (let d = 0; d < bay.driverVariants.length; d++) {
            bay.driverVariants[d].fig.group.visible = false;
            bay.driverVariants[d].hotdogMesh.visible = false;
            bay.driverVariants[d].burgerMesh.visible = false;
          }
          continue;
        }

        const activeCar = bay.carVariants[bay.activeCarIdx];
        const inactiveCar = bay.carVariants[1 - bay.activeCarIdx];
        inactiveCar.root.visible = false;
        inactiveCar.proxy.active = false;
        inactiveCar.proxy.hasHazardsOn = false;

        const activeDriver = bay.driverVariants[bay.activeDriverIdx];
        const inactiveDriver = bay.driverVariants[1 - bay.activeDriverIdx];
        inactiveDriver.fig.group.visible = false;
        inactiveDriver.hotdogMesh.visible = false;
        inactiveDriver.burgerMesh.visible = false;

        let showCar = false;
        let showDriver = false;
        let driverWalking = false;

        if (bay.phase === 'cooldown') {
          bay.phaseTimer -= dt;
          if (bay.phaseTimer <= 0) {
            bay.cycleCount++;
            bay.activeCarIdx = bay.cycleCount % 2;
            bay.activeDriverIdx = bay.cycleCount % 2;
            startRotatingCarApproach(bay, false);
          }
        } else if (bay.phase === 'approaching_bay') {
          showCar = true;
          const wp = bay.roadWaypoints[bay.roadWpIndex];
          if (!wp) {
            bay.carX = bay.bayX;
            bay.carZ = bay.bayZ;
            bay.carYaw = bay.bayYaw;
            bay.carSpeed = 0;
            bay.phase = 'parked_exiting';
            bay.phaseTimer = 0.9;
            activeCar.car3d.setBrakeLights(false);
          } else {
            const dx = wp[0] - bay.carX;
            const dz = wp[1] - bay.carZ;
            const dWp = Math.hypot(dx, dz);
            const distToBay = Math.hypot(bay.bayX - bay.carX, bay.bayZ - bay.carZ);
            let targetSpd = distToBay < 18 ? Math.max(1.9, distToBay * 0.56) : 11.5;

            for (let pvIdx = 0; pvIdx < parkedVehicles.length; pvIdx++) {
              const pv = parkedVehicles[pvIdx];
              if (!pv.active || pv === activeCar.proxy) continue;
              const pdx = pv.worldX - bay.carX;
              const pdz = pv.worldZ - bay.carZ;
              const pDist = Math.hypot(pdx, pdz);
              if (pDist < 9.5) {
                const fwd = Math.sin(bay.carYaw) * pdx + Math.cos(bay.carYaw) * pdz;
                if (fwd > 0 && Math.abs(Math.cos(bay.carYaw) * pdx - Math.sin(bay.carYaw) * pdz) < 2.2) {
                  targetSpd = Math.min(targetSpd, 1.2);
                }
              }
            }

            const prevSpd = bay.carSpeed;
            bay.carSpeed = THREE.MathUtils.damp(bay.carSpeed, targetSpd, 3.2, dt);
            const braking = bay.carSpeed < prevSpd - 0.15 * dt || distToBay < 14;
            activeCar.car3d.setBrakeLights(braking);

            if (dWp < 0.9) {
              bay.roadWpIndex++;
              if (bay.roadWpIndex >= bay.roadWaypoints.length) {
                bay.carX = bay.bayX;
                bay.carZ = bay.bayZ;
                bay.carYaw = bay.bayYaw;
                bay.carSpeed = 0;
                bay.phase = 'parked_exiting';
                bay.phaseTimer = 0.9;
                activeCar.car3d.setBrakeLights(false);
              }
            } else {
              const step = Math.min(dWp, bay.carSpeed * dt);
              bay.carX += (dx / dWp) * step;
              bay.carZ += (dz / dWp) * step;
              const desiredYaw = Math.atan2(dx, dz);
              const steerDiff = Math.atan2(Math.sin(desiredYaw - bay.carYaw), Math.cos(desiredYaw - bay.carYaw));
              bay.carYaw = dampAngle(bay.carYaw, desiredYaw, 6.8, dt);
              bay.carY = queryCitySurface(bay.carX, bay.carZ, bay.carYaw).groundY;
              activeCar.car3d.updateVisuals({
                forwardSpeed: bay.carSpeed,
                steerAngle: THREE.MathUtils.clamp(steerDiff * 1.4, -0.45, 0.45),
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
            }
          }
        } else if (bay.phase === 'parked_exiting') {
          showCar = true;
          bay.carX = bay.bayX;
          bay.carZ = bay.bayZ;
          bay.carYaw = bay.bayYaw;
          bay.carY = queryCitySurface(bay.carX, bay.carZ, bay.carYaw).groundY;
          bay.carSpeed = 0;
          activeCar.car3d.setBrakeLights(false);
          bay.phaseTimer -= dt;
          if (bay.phaseTimer < 0.45) {
            showDriver = true;
            bay.worldX = bay.curbStepX;
            bay.worldZ = bay.curbStepZ;
            bay.worldY = queryCitySurface(bay.worldX, bay.worldZ, bay.headingYaw).groundY + 0.01;
            bay.headingYaw = dampAngle(
              bay.headingYaw,
              Math.atan2(bay.venueOrderX - bay.worldX, bay.venueOrderZ - bay.worldZ),
              9.0,
              dt
            );
          }
          if (bay.phaseTimer <= 0) {
            bay.walkWaypoints = buildCitizenSidewalkRoute(
              bay.curbStepX,
              bay.curbStepZ,
              bay.venueOrderX,
              bay.venueOrderZ
            );
            bay.wpIndex = 0;
            bay.avoidSide = 0;
            bay.avoidTimer = 0;
            bay.stuckTimer = 0;
            bay.lastWpDist = 999;
            activeDriver.hotdogMesh.visible = false;
            activeDriver.burgerMesh.visible = false;
            bay.phase = 'walking_to_venue';
          }
        } else if (bay.phase === 'walking_to_venue') {
          showCar = true;
          showDriver = true;
          const wp = bay.walkWaypoints[bay.wpIndex];
          if (!wp) {
            bay.phase = 'buying_at_venue';
            bay.phaseTimer = 4.2 + (bay.bayIdx % 3) * 0.7;
          } else {
            const distWp = Math.hypot(wp[0] - bay.worldX, wp[1] - bay.worldZ);
            if (distWp < 0.58) {
              bay.wpIndex++;
              if (bay.wpIndex >= bay.walkWaypoints.length) {
                bay.phase = 'buying_at_venue';
                bay.phaseTimer = 4.2 + (bay.bayIdx % 3) * 0.7;
              }
            } else {
              const dPlayer = Math.hypot(bay.worldX - playerX, bay.worldZ - playerZ);
              const res = stepNpcWithAvoidance(
                bay,
                wp[0],
                wp[1],
                bay.walkSpeed,
                dt,
                0.36,
                0,
                0,
                dPlayer < 120,
                false
              );
              if (res.advancedWp) {
                bay.wpIndex++;
                if (bay.wpIndex >= bay.walkWaypoints.length) {
                  bay.phase = 'buying_at_venue';
                  bay.phaseTimer = 4.2 + (bay.bayIdx % 3) * 0.7;
                }
              }
              bay.worldY =
                queryResidentialPorchElevation(bay.worldX, bay.worldZ) ??
                queryCitySurface(bay.worldX, bay.worldZ, bay.headingYaw).groundY + 0.01;
              driverWalking = true;
            }
          }
        } else if (bay.phase === 'buying_at_venue') {
          showCar = true;
          showDriver = true;
          bay.headingYaw = dampAngle(bay.headingYaw, bay.venueFaceYaw, 10.0, dt);
          bay.worldY =
            queryResidentialPorchElevation(bay.worldX, bay.worldZ) ??
            queryCitySurface(bay.worldX, bay.worldZ, bay.headingYaw).groundY + 0.01;
          bay.phaseTimer -= dt;
          if (bay.phaseTimer <= 1.35) {
            activeDriver.hotdogMesh.visible = bay.foodProp === 'hotdog';
            activeDriver.burgerMesh.visible = bay.foodProp === 'burger';
          }
          if (bay.phaseTimer <= 0) {
            bay.walkWaypoints = buildCitizenSidewalkRoute(
              bay.worldX,
              bay.worldZ,
              bay.curbStepX,
              bay.curbStepZ
            );
            bay.wpIndex = 0;
            bay.avoidSide = 0;
            bay.avoidTimer = 0;
            bay.stuckTimer = 0;
            bay.lastWpDist = 999;
            bay.phase = 'returning_to_car';
          }
        } else if (bay.phase === 'returning_to_car') {
          showCar = true;
          showDriver = true;
          activeDriver.hotdogMesh.visible = bay.foodProp === 'hotdog';
          activeDriver.burgerMesh.visible = bay.foodProp === 'burger';
          const wp = bay.walkWaypoints[bay.wpIndex];
          if (!wp) {
            bay.phase = 'mounting_car';
            bay.phaseTimer = 0.85;
          } else {
            const distWp = Math.hypot(wp[0] - bay.worldX, wp[1] - bay.worldZ);
            if (distWp < 0.62) {
              bay.wpIndex++;
              if (bay.wpIndex >= bay.walkWaypoints.length) {
                bay.phase = 'mounting_car';
                bay.phaseTimer = 0.85;
              }
            } else {
              const dPlayer = Math.hypot(bay.worldX - playerX, bay.worldZ - playerZ);
              const nearOwnCar =
                showCar &&
                bay.wpIndex >= bay.walkWaypoints.length - 1 &&
                Math.hypot(bay.bayX - bay.worldX, bay.bayZ - bay.worldZ) < 2.9;
              const res = stepNpcWithAvoidance(
                bay,
                wp[0],
                wp[1],
                bay.walkSpeed,
                dt,
                0.36,
                0,
                0,
                dPlayer < 120,
                nearOwnCar
              );
              if (res.advancedWp) {
                bay.wpIndex++;
                if (bay.wpIndex >= bay.walkWaypoints.length) {
                  bay.phase = 'mounting_car';
                  bay.phaseTimer = 0.85;
                }
              }
              bay.worldY =
                queryResidentialPorchElevation(bay.worldX, bay.worldZ) ??
                queryCitySurface(bay.worldX, bay.worldZ, bay.headingYaw).groundY + 0.01;
              driverWalking = true;
            }
          }
        } else if (bay.phase === 'mounting_car') {
          showCar = true;
          bay.phaseTimer -= dt;
          showDriver = bay.phaseTimer > 0.28;
          bay.worldX = THREE.MathUtils.lerp(bay.worldX, bay.bayX, Math.min(1, dt * 4.2));
          bay.worldZ = THREE.MathUtils.lerp(bay.worldZ, bay.bayZ, Math.min(1, dt * 4.2));
          bay.headingYaw = dampAngle(bay.headingYaw, bay.bayYaw, 10.0, dt);
          if (bay.phaseTimer <= 0) {
            activeDriver.hotdogMesh.visible = false;
            activeDriver.burgerMesh.visible = false;
            const tDir =
              bay.bayAxis === 'ns'
                ? bay.baySideSign > 0
                  ? -1
                  : 1
                : bay.baySideSign > 0
                  ? 1
                  : -1;
            const pullOut = buildFoodCarAlongRoute(
              bay.bayAxis,
              bay.bayLineIdx,
              bay.baySideSign,
              bay.bayAlong,
              bay.bayAlong + tDir * 24,
              12.6,
              8.4,
              4
            );
            const driveOut = buildFoodCarAlongRoute(
              bay.bayAxis,
              bay.bayLineIdx,
              bay.baySideSign,
              bay.bayAlong + tDir * 24,
              bay.bayAlong + tDir * 555,
              8.4,
              8.4,
              10
            );
            bay.roadWaypoints = [...pullOut, ...driveOut];
            bay.roadWpIndex = 0;
            bay.carSpeed = 1.6;
            bay.phase = 'driving_away';
          }
        } else if (bay.phase === 'driving_away') {
          showCar = true;
          const dToPlayerCar = Math.hypot(bay.carX - playerX, bay.carZ - playerZ);
          const wp = bay.roadWaypoints[bay.roadWpIndex];
          if (!wp || dToPlayerCar > 550) {
            showCar = false;
            bay.phase = 'cooldown';
            bay.phaseTimer = 2.2 + (bay.bayIdx % 4) * 1.1;
          } else {
            const dx = wp[0] - bay.carX;
            const dz = wp[1] - bay.carZ;
            const dWp = Math.hypot(dx, dz);
            bay.carSpeed = THREE.MathUtils.damp(bay.carSpeed, 13.5, 2.2, dt);
            activeCar.car3d.setBrakeLights(false);
            if (dWp < 1.1) {
              bay.roadWpIndex++;
              if (bay.roadWpIndex >= bay.roadWaypoints.length) {
                showCar = false;
                bay.phase = 'cooldown';
                bay.phaseTimer = 2.2 + (bay.bayIdx % 4) * 1.1;
              }
            } else {
              const step = Math.min(dWp, bay.carSpeed * dt);
              bay.carX += (dx / dWp) * step;
              bay.carZ += (dz / dWp) * step;
              const desiredYaw = Math.atan2(dx, dz);
              const steerDiff = Math.atan2(Math.sin(desiredYaw - bay.carYaw), Math.cos(desiredYaw - bay.carYaw));
              bay.carYaw = dampAngle(bay.carYaw, desiredYaw, 6.8, dt);
              bay.carY = queryCitySurface(bay.carX, bay.carZ, bay.carYaw).groundY;
              activeCar.car3d.updateVisuals({
                forwardSpeed: bay.carSpeed,
                steerAngle: THREE.MathUtils.clamp(steerDiff * 1.4, -0.45, 0.45),
                pitch: 0,
                roll: 0,
                nitroActive: false,
                shieldActive: false,
                dt,
              });
            }
          }
        }

        const dCarToPlayer = Math.hypot(bay.carX - playerX, bay.carZ - playerZ);
        if (showCar && dCarToPlayer < 545) {
          activeCar.root.visible = true;
          activeCar.root.position.set(bay.carX, bay.carY, bay.carZ);
          activeCar.root.rotation.set(0, bay.carYaw, 0);
          activeCar.proxy.active = true;
          activeCar.proxy.worldX = bay.carX;
          activeCar.proxy.worldZ = bay.carZ;
          activeCar.proxy.headingYaw = bay.carYaw;
          activeCar.proxy.hasHazardsOn = false;
          for (let b = 0; b < activeCar.hazardBlinkers.length; b++) {
            activeCar.hazardBlinkers[b].visible = false;
          }
        } else {
          activeCar.root.visible = false;
          activeCar.proxy.active = false;
          activeCar.proxy.hasHazardsOn = false;
        }

        const dDrvToPlayer = Math.hypot(bay.worldX - playerX, bay.worldZ - playerZ);
        const drvFig = activeDriver.fig;
        drvFig.group.visible = showDriver && dDrvToPlayer < PED_VISIBLE_DIST;
        if (drvFig.group.visible) {
          const allowBayRoad =
            bay.phase === 'mounting_car' ||
            (bay.phase === 'returning_to_car' &&
              showCar &&
              Math.hypot(bay.bayX - bay.worldX, bay.bayZ - bay.worldZ) < 2.9);
          if (!allowBayRoad) {
            clampPedestrianToSidewalkOrZebra(bay.worldX, bay.worldZ, _pedSafeOut);
            bay.worldX = _pedSafeOut[0];
            bay.worldZ = _pedSafeOut[1];
          }
          recordHumanCollider(bay.worldX, bay.worldZ, playerX, playerZ, 0.36);
          drvFig.group.scale.setScalar(drvFig.baseScale);
          drvFig.group.position.set(bay.worldX, bay.worldY, bay.worldZ);
          drvFig.group.rotation.set(0, bay.headingYaw, 0);
          if (driverWalking) {
            bay.stridePhase += dt * bay.walkSpeed * 4.8;
            const sw = Math.sin(bay.stridePhase) * 0.4;
            applyAnatomicalWalkLegs(drvFig, bay.stridePhase, 0.4, 0.68);
            drvFig.leftArm.rotation.x = drvFig.restLeftArmX + sw * 0.16;
            if (bay.phase === 'returning_to_car') {
              const biteWave = Math.max(0, Math.sin(elapsedSec * 1.15 + i * 1.7) - 0.55) / 0.45;
              drvFig.rightArm.rotation.x = drvFig.restRightArmX - biteWave * 0.55;
              drvFig.rightForearm.rotation.x = drvFig.restRightForearmX - biteWave * 0.42;
            } else {
              drvFig.rightArm.rotation.x = drvFig.restRightArmX - sw * 0.24;
              drvFig.rightForearm.rotation.x = drvFig.restRightForearmX;
            }
          } else {
            applyAnatomicalStandLegs(drvFig);
            if (bay.phase === 'buying_at_venue') {
              const wave = Math.sin(elapsedSec * 4.2 + i) * 0.5 + 0.5;
              drvFig.rightArm.rotation.x = bay.phaseTimer > 1.35 ? -0.92 - wave * 0.16 : -0.66;
              drvFig.rightForearm.rotation.x = bay.phaseTimer > 1.35 ? -0.44 : -0.82;
            } else {
              drvFig.rightArm.rotation.x = drvFig.restRightArmX;
              drvFig.rightForearm.rotation.x = drvFig.restRightForearmX;
            }
          }
        }
      }
    }

    // Update dynamic pooled neon PointLight and spatial babbling water audio for nearest VIP fountain
    if (nearestFountainColor && nearestFountainDist < 85) {
      vipFountainPointLight.position.set(nearestFountainX, 2.5, nearestFountainZ);
      vipFountainPointLight.color.copy(nearestFountainColor);
      vipFountainPointLight.intensity = 2.2 * Math.max(0, 1 - nearestFountainDist / 85);
    } else {
      vipFountainPointLight.intensity = 0;
    }
    onFountainAudio?.(nearestFountainX, nearestFountainZ, nearestFountainDist);

    // 6A-3. Spatial Orthodox Cathedral Polyphonic Bell Chime (Благовест & звонница)
    const dCathedral = Math.min(
      Math.hypot(240 - playerX, 240 - playerZ),
      Math.hypot(314 - playerX, 314 - playerZ)
    );
    if (dCathedral < 190 && elapsedSec - lastChurchBellSec > 14.0) {
      lastChurchBellSec = elapsedSec;
      onChurchBells?.(240, 240);
    }

    // 6B-1B. Served Buyers: Sidewalk Benches, Transit Stop Boarding, 6-Mode Vehicles & Home Подъезд
    for (let dIdx = 0; dIdx < hotdogDepartures.length; dIdx++) {
      const dep = hotdogDepartures[dIdx];
      const depOwnerId = `dep_${dIdx}`;
      if (!dep.active) {
        dep.fig.group.visible = false;
        if (dep.vehicleVisible) {
          dep.vehicleParkedTimer -= dt;
          if (dep.vehicleParkedTimer <= 0 || Math.hypot(dep.vehicleX - playerX, dep.vehicleZ - playerZ) > 260) {
            dep.vehicleVisible = false;
            dep.vehicleRig.root.visible = false;
          } else {
            dep.vehicleRig.root.visible = true;
            dep.vehicleRig.root.position.set(dep.vehicleX, dep.vehicleY, dep.vehicleZ);
            dep.vehicleRig.root.rotation.y = dep.vehicleYaw;
          }
        } else {
          dep.vehicleRig.root.visible = false;
        }
        continue;
      }

      const dToPlayer = Math.hypot(dep.worldX - playerX, dep.worldZ - playerZ);
      if (dToPlayer > 290) {
        releasePorch(dep.targetPorchKey, depOwnerId, elapsedSec);
        releaseBenchSeat(dep.sitBenchKey, depOwnerId);
        dep.sitBenchKey = '';
        dep.vehicleVisible = false;
        dep.vehicleRig.root.visible = false;
        dep.active = false;
        dep.fig.group.visible = false;
        continue;
      }

      if (dep.vehicleVisible && (dep.phase === 'to_vehicle' || dep.phase === 'mounting_vehicle' || dep.phase === 'dismounting_at_home' || dep.phase === 'to_porch')) {
        const dVeh = Math.hypot(dep.vehicleX - playerX, dep.vehicleZ - playerZ);
        dep.vehicleRig.root.visible = dVeh < PED_VISIBLE_DIST;
        dep.vehicleRig.root.position.set(dep.vehicleX, dep.vehicleY, dep.vehicleZ);
        dep.vehicleRig.root.rotation.y = dep.vehicleYaw;
        dep.vehicleRig.tiltGroup.rotation.set(0, 0, 0);
        if (dep.phase === 'dismounting_at_home' || dep.phase === 'to_porch') {
          dep.vehicleParkedTimer -= dt;
          if (dep.vehicleParkedTimer <= 0) {
            dep.vehicleVisible = false;
            dep.vehicleRig.root.visible = false;
          }
        }
      } else if (!dep.vehicleVisible) {
        dep.vehicleRig.root.visible = false;
      }

      let isWalk = false;
      let isSittingPose = false;
      let isRidingPose = false;
      const prevDepX = dep.worldX;
      const prevDepZ = dep.worldZ;

      if (dep.phase === 'to_bench') {
        const [bx, bz] = dep.waypoints[0];
        const dx = bx - dep.worldX;
        const dz = bz - dep.worldZ;
        const distB = Math.hypot(dx, dz);
        if (distB < 0.35) {
          dep.worldX = bx;
          dep.worldZ = bz;
          dep.headingYaw = dep.sitFacingYaw;
          dep.phase = 'sitting_eating';
          isSittingPose = true;
        } else {
          stepNpcWithAvoidance(dep, bx, bz, dep.walkSpeed, dt, 0.34, 0, 0, false);
          dep.worldY =
            queryResidentialPorchElevation(dep.worldX, dep.worldZ) ??
            queryCitySurface(dep.worldX, dep.worldZ, dep.headingYaw).groundY + 0.008;
          isWalk = true;
        }
      } else if (dep.phase === 'sitting_eating') {
        isSittingPose = true;
        dep.headingYaw = dep.sitFacingYaw;
        const benchGroundY = queryCitySurface(dep.worldX, dep.worldZ, dep.sitFacingYaw).groundY;
        dep.worldY = computeDynamicSeatedLocalY(benchGroundY + 0.5, dep.fig.baseScale);
        dep.sitTimer -= dt;
        if (dep.sitTimer <= 0) {
          releaseBenchSeat(dep.sitBenchKey, depOwnerId);
          dep.sitBenchKey = '';
          resetDepartureLimbRest(dep.fig);
          dep.worldY = benchGroundY + 0.01;
          const isPhoneOrPlain = dep.carriedProp === 'phone' || dep.carriedProp === 'none';
          const nextMode = (dIdx + Math.floor(elapsedSec)) % 3;
          if (isPhoneOrPlain && !dep.benchThenPorchOnly && nextMode === 1 && assignDepartureToVehicle(dep, dep.worldX, dep.worldZ, dIdx + 5)) {
            // phone/plain buyer walks to personal vehicle home
          } else if (!assignDepartureToPorch(dep, dep.worldX, dep.worldZ)) {
            dep.active = false;
            dep.fig.group.visible = false;
            continue;
          }
        }
      } else if (dep.phase === 'to_bus_stop') {
        const [tx, tz] = dep.waypoints[dep.wpIndex] ?? [dep.busStopTargetX, dep.busStopTargetZ];
        const distWp = Math.hypot(tx - dep.worldX, tz - dep.worldZ);
        if (distWp < 0.65) {
          dep.wpIndex++;
          if (dep.wpIndex >= dep.waypoints.length) {
            dep.phase = 'waiting_bus';
            dep.busWaitTimer = 0;
          }
        } else {
          const moveRes = stepNpcWithAvoidance(dep, tx, tz, dep.walkSpeed, dt, 0.36, 0, 0, dToPlayer < 120);
          if (moveRes.advancedWp) {
            dep.wpIndex++;
            if (dep.wpIndex >= dep.waypoints.length) {
              dep.phase = 'waiting_bus';
              dep.busWaitTimer = 0;
            }
          }
          dep.worldY =
            queryResidentialPorchElevation(dep.worldX, dep.worldZ) ??
            queryCitySurface(dep.worldX, dep.worldZ, dep.headingYaw).groundY + 0.008;
          isWalk = true;
        }
      } else if (dep.phase === 'waiting_bus') {
        dep.busWaitTimer += dt;
        dep.headingYaw = dampAngle(dep.headingYaw, dep.busStopFacingYaw, 8.0, dt);
        dep.worldY = queryCitySurface(dep.worldX, dep.worldZ, dep.headingYaw).groundY + 0.008;
        let dockedBus: { worldX: number; worldZ: number } | null = null;
        if (trafficObstacles) {
          for (let ti = 0; ti < trafficObstacles.length; ti++) {
            const obs = trafficObstacles[ti];
            if (obs.halfLength < 2.65) continue;
            if (obs.servicePhase !== 'docked' || Math.abs(obs.speed) > 0.8) continue;
            const dBus = Math.hypot(obs.worldX - dep.worldX, obs.worldZ - dep.worldZ);
            if (dBus < 4.8) {
              dockedBus = obs;
              break;
            }
          }
        }
        if (dockedBus) {
          dep.phase = 'boarding_bus';
          dep.busStopTargetX = dockedBus.worldX;
          dep.busStopTargetZ = dockedBus.worldZ;
        } else if (dep.busWaitTimer > 28.0) {
          // Walk or ride home instead of standing indefinitely if traffic stream is busy
          if (!assignDepartureToPorch(dep, dep.worldX, dep.worldZ)) {
            dep.active = false;
            dep.fig.group.visible = false;
            continue;
          }
        }
      } else if (dep.phase === 'boarding_bus') {
        let busStillDocked = false;
        if (trafficObstacles) {
          for (let ti = 0; ti < trafficObstacles.length; ti++) {
            const obs = trafficObstacles[ti];
            if (obs.halfLength < 2.65) continue;
            if (obs.servicePhase !== 'docked' || Math.abs(obs.speed) > 0.8) continue;
            if (Math.hypot(obs.worldX - dep.busStopTargetX, obs.worldZ - dep.busStopTargetZ) < 4.8) {
              dep.busStopTargetX = obs.worldX;
              dep.busStopTargetZ = obs.worldZ;
              busStillDocked = true;
              break;
            }
          }
        }
        if (!busStillDocked) {
          clampPedestrianToSidewalkOrZebra(dep.worldX, dep.worldZ, _pedSafeOut);
          dep.worldX = _pedSafeOut[0];
          dep.worldZ = _pedSafeOut[1];
          dep.phase = 'waiting_bus';
        } else {
          const dx = dep.busStopTargetX - dep.worldX;
          const dz = dep.busStopTargetZ - dep.worldZ;
          const dBoard = Math.hypot(dx, dz);
          if (dBoard < 3.6) {
            dep.active = false;
            dep.fig.group.visible = false;
            continue;
          }
          stepNpcWithAvoidance(dep, dep.busStopTargetX, dep.busStopTargetZ, dep.walkSpeed * 1.15, dt, 0.34, 0, 0, false, dBoard < 3.6);
          dep.worldY = queryCitySurface(dep.worldX, dep.worldZ, dep.headingYaw).groundY + 0.008;
          isWalk = true;
        }
      } else if (dep.phase === 'to_vehicle') {
        const wp = dep.waypoints[dep.wpIndex];
        if (!wp) {
          dep.phase = 'mounting_vehicle';
          dep.mountTimer = 0.65;
        } else {
          const [tx, tz] = wp;
          const distWp = Math.hypot(tx - dep.worldX, tz - dep.worldZ);
          if (distWp < 0.72) {
            dep.wpIndex++;
            if (dep.wpIndex >= dep.waypoints.length) {
              dep.phase = 'mounting_vehicle';
              dep.mountTimer = 0.65;
            }
          } else {
            const nearOwnVehicle =
              dep.vehicleVisible &&
              dep.wpIndex >= dep.waypoints.length - 1 &&
              Math.hypot(dep.vehicleX - dep.worldX, dep.vehicleZ - dep.worldZ) < 2.9;
            const moveRes = stepNpcWithAvoidance(dep, tx, tz, dep.walkSpeed, dt, 0.36, 0, 0, dToPlayer < 120, nearOwnVehicle);
            if (moveRes.advancedWp) {
              dep.wpIndex++;
              if (dep.wpIndex >= dep.waypoints.length) {
                dep.phase = 'mounting_vehicle';
                dep.mountTimer = 0.65;
              }
            }
            dep.worldY =
              queryResidentialPorchElevation(dep.worldX, dep.worldZ) ??
              queryCitySurface(dep.worldX, dep.worldZ, dep.headingYaw).groundY + 0.008;
            isWalk = true;
          }
        }
      } else if (dep.phase === 'mounting_vehicle') {
        dep.mountTimer -= dt;
        dep.headingYaw = dampAngle(dep.headingYaw, dep.vehicleYaw, 10.0, dt);
        dep.worldX = THREE.MathUtils.lerp(dep.worldX, dep.vehicleX, Math.min(1, dt * 6.0));
        dep.worldZ = THREE.MathUtils.lerp(dep.worldZ, dep.vehicleZ, Math.min(1, dt * 6.0));
        isRidingPose = dep.mountTimer < 0.25;
        if (dep.mountTimer <= 0) {
          dep.phase = 'riding_home';
          dep.roadWpIndex = 0;
          dep.hotdogMesh.visible = false;
          dep.burgerMesh.visible = false;
          dep.phoneMesh.visible = false;
          dep.drinkMesh.visible = false;
        }
      } else if (dep.phase === 'riding_home') {
        isRidingPose = true;
        const rWp = dep.roadWaypoints[dep.roadWpIndex];
        if (!rWp) {
          dep.phase = 'dismounting_at_home';
          dep.mountTimer = 0.55;
        } else {
          const [rtx, rtz] = rWp;
          const rdx = rtx - dep.vehicleX;
          const rdz = rtz - dep.vehicleZ;
          const rDist = Math.hypot(rdx, rdz);
          if (rDist < 1.2) {
            dep.roadWpIndex++;
            if (dep.roadWpIndex >= dep.roadWaypoints.length) {
              dep.phase = 'dismounting_at_home';
              dep.mountTimer = 0.55;
            }
          } else {
            const step = Math.min(rDist, dep.rideSpeed * dt);
            dep.vehicleX += (rdx / rDist) * step;
            dep.vehicleZ += (rdz / rDist) * step;
            const targetYaw = Math.atan2(rdx, rdz);
            dep.vehicleYaw = dampAngle(dep.vehicleYaw, targetYaw, 9.0, dt);
            const vSurf = queryCitySurface(dep.vehicleX, dep.vehicleZ, dep.vehicleYaw);
            dep.vehicleY = vSurf.groundY;
            dep.worldX = dep.vehicleX;
            dep.worldZ = dep.vehicleZ;
            dep.worldY = dep.vehicleY;
            dep.headingYaw = dep.vehicleYaw;
            dep.stridePhase += dt * dep.rideSpeed * 1.4;

            for (let w = 0; w < dep.vehicleRig.wheels.length; w++) {
              const wh = dep.vehicleRig.wheels[w];
              wh.pivot.rotation.x += (dep.rideSpeed * dt) / wh.radius;
            }
            dep.vehicleRig.root.visible = dToPlayer < PED_VISIBLE_DIST;
            dep.vehicleRig.root.position.set(dep.vehicleX, dep.vehicleY, dep.vehicleZ);
            dep.vehicleRig.root.rotation.y = dep.vehicleYaw;
            if (dep.assignedVehicle === 'motorcycle' || dep.assignedVehicle === 'bicycle' || dep.assignedVehicle === 'monowheel') {
              dep.vehicleRig.tiltGroup.rotation.z = Math.sin(dep.stridePhase * 0.4) * 0.04;
            }
          }
        }
      } else if (dep.phase === 'dismounting_at_home') {
        dep.mountTimer -= dt;
        isRidingPose = dep.mountTimer > 0.25;
        if (dep.mountTimer <= 0) {
          resetDepartureLimbRest(dep.fig);
          dep.hotdogMesh.visible = dep.carriedProp === 'hotdog';
          dep.burgerMesh.visible = dep.carriedProp === 'burger';
          dep.phoneMesh.visible = dep.carriedProp === 'phone' && dep.matchedRightProp !== 'phone';
          dep.drinkMesh.visible = dep.carriedProp === 'drink';
          dep.vehicleParkedTimer = 14.0;
          // Always dismount OUTWARD onto the nearest safe sidewalk (>= 15.65m from road center), NEVER into the driving lane!
          clampPedestrianToSidewalkOrZebra(dep.vehicleX, dep.vehicleZ, _pedSafeOut);
          dep.worldX = _pedSafeOut[0];
          dep.worldZ = _pedSafeOut[1];
          dep.worldY = queryCitySurface(dep.worldX, dep.worldZ, dep.headingYaw).groundY + 0.008;
          if (!assignDepartureToPorch(dep, dep.worldX, dep.worldZ)) {
            dep.active = false;
            dep.fig.group.visible = false;
            continue;
          }
        }
      } else {
        // 'to_porch': Walk along sidewalk, wait in single-file queue outside porch stairs, climb stairs, ring DOMOFON, enter vestibule
        if (dep.carPauseTimer > 0) {
          dep.carPauseTimer -= dt;
          dep.headingYaw = dep.targetFacingYaw;
          if (dep.carPauseTimer <= 0) {
            releasePorch(dep.targetPorchKey, depOwnerId, elapsedSec);
            dep.active = false;
            dep.fig.group.visible = false;
            continue;
          }
        } else if (dep.enteringDoor) {
          dep.doorEnterProgress += dt * 1.15;
          const doorWp = dep.waypoints[dep.waypoints.length - 1];
          dep.worldX = THREE.MathUtils.lerp(dep.worldX, doorWp[0], Math.min(1, dt * 3.2));
          dep.worldZ = THREE.MathUtils.lerp(dep.worldZ, doorWp[1], Math.min(1, dt * 3.2));
          dep.worldY = dep.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
          dep.headingYaw = dep.targetFacingYaw;
          isWalk = true;
          if (dep.doorEnterProgress >= 0.72 && !dep.doorClosedTriggered) {
            dep.doorClosedTriggered = true;
            onDoorCloser?.(dep.worldX, dep.worldZ);
          }
          if (dep.doorEnterProgress >= 1.0) {
            releasePorch(dep.targetPorchKey, depOwnerId, elapsedSec);
            dep.active = false;
            dep.fig.group.visible = false;
            continue;
          }
        } else if (dep.intercomTimer > 0) {
          dep.intercomTimer -= dt;
          dep.headingYaw = dep.targetFacingYaw;
          dep.worldY = dep.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
          if (dep.intercomTimer <= 0) {
            dep.enteringDoor = true;
            dep.doorEnterProgress = 0;
          }
        } else if (dep.wpIndex < dep.waypoints.length) {
          const isWaitBeforePorch = dep.destType === 'porch' && dep.wpIndex === dep.waypoints.length - 3;
          const [rawTx, rawTz] = dep.waypoints[dep.wpIndex];
          let tx = rawTx;
          let tz = rawTz;
          if (isWaitBeforePorch && dep.targetEnt) {
            if (Math.hypot(rawTx - dep.worldX, rawTz - dep.worldZ) < 4.5 && !isPorchFreeFor(dep.targetPorchKey, depOwnerId, elapsedSec)) {
              enqueuePorchWait(dep.targetPorchKey, depOwnerId);
            }
            const waitRank = getPorchWaitRank(dep.targetPorchKey, depOwnerId);
            computePorchWaitPos(dep.targetEnt, waitRank, _porchWaitTmp);
            tx = _porchWaitTmp[0];
            tz = _porchWaitTmp[1];
          }
          const dx = tx - dep.worldX;
          const dz = tz - dep.worldZ;
          const distWp = Math.hypot(dx, dz);
          const onPorchLeg = dep.destType === 'porch' && dep.wpIndex >= dep.waypoints.length - 2;

          if (distWp < 0.65) {
            if (isWaitBeforePorch) {
              enqueuePorchWait(dep.targetPorchKey, depOwnerId);
              if (claimPorch(dep.targetPorchKey, depOwnerId, elapsedSec)) {
                dep.wpIndex++;
                dep.stuckTimer = 0;
                dep.lastWpDist = 999;
              } else {
                dep.stuckTimer = 0;
                dep.headingYaw = dep.targetFacingYaw;
              }
            } else if (dep.destType === 'porch' && dep.wpIndex === dep.waypoints.length - 2) {
              dep.intercomTimer = 1.65;
              dep.wpIndex++;
              onDomofonChime?.(dep.worldX, dep.worldZ);
            } else {
              dep.wpIndex++;
              if (dep.destType === 'porch' && dep.wpIndex >= dep.waypoints.length) {
                dep.intercomTimer = 1.65;
                dep.enteringDoor = false;
                onDomofonChime?.(dep.worldX, dep.worldZ);
              }
            }
          } else {
            const moveRes = stepNpcWithAvoidance(
              dep,
              tx,
              tz,
              dep.walkSpeed,
              dt,
              0.38,
              0,
              0,
              !onPorchLeg && dToPlayer < 120
            );
            if (moveRes.advancedWp && !isWaitBeforePorch && !onPorchLeg) {
              dep.wpIndex++;
              if (dep.destType === 'porch' && dep.wpIndex >= dep.waypoints.length) {
                dep.intercomTimer = 1.65;
                dep.enteringDoor = false;
                onDomofonChime?.(dep.worldX, dep.worldZ);
              }
            }
            const newDistWp = Math.hypot(tx - dep.worldX, tz - dep.worldZ);
            const porchY = queryResidentialPorchElevation(dep.worldX, dep.worldZ);
            const appSurf =
              porchY ?? queryCitySurface(dep.worldX, dep.worldZ, dep.headingYaw).groundY + 0.008;
            if (dep.destType === 'porch' && dep.hasElevatedStairs) {
              if (porchY !== null) dep.worldY = porchY;
              else if (dep.wpIndex >= dep.waypoints.length - 2) dep.worldY = SIDEWALK_ELEVATION + 0.94;
              else if (dep.wpIndex === dep.waypoints.length - 3)
                dep.worldY = appSurf + (1 - Math.min(1, newDistWp / 2.8)) * (0.94 - (appSurf - SIDEWALK_ELEVATION));
              else dep.worldY = appSurf;
            } else if (dep.destType === 'porch') {
              dep.worldY = porchY ?? (onPorchLeg ? SIDEWALK_ELEVATION + 0.16 : appSurf);
            } else {
              dep.worldY = appSurf;
            }
            isWalk = true;
          }
        }
      }

      const hideInsideSedan = isRidingPose && dep.assignedVehicle === 'car';
      const hideBehindDoor = dep.enteringDoor && dep.doorEnterProgress >= 0.78;
      dep.fig.group.visible = dToPlayer < PED_VISIBLE_DIST && !hideBehindDoor && !hideInsideSedan;
      if (dep.fig.group.visible) {
        const allowDepRoad =
          isRidingPose ||
          dep.phase === 'mounting_vehicle' ||
          dep.phase === 'dismounting_at_home' ||
          dep.phase === 'boarding_bus' ||
          (dep.phase === 'to_vehicle' &&
            dep.vehicleVisible &&
            Math.hypot(dep.vehicleX - dep.worldX, dep.vehicleZ - dep.worldZ) < 2.9);
        if (!allowDepRoad && !dep.enteringDoor) {
          clampPedestrianToSidewalkOrZebra(dep.worldX, dep.worldZ, _pedSafeOut);
          dep.worldX = _pedSafeOut[0];
          dep.worldZ = _pedSafeOut[1];
        }
        if (!dep.enteringDoor && !isRidingPose) {
          recordHumanCollider(dep.worldX, dep.worldZ, playerX, playerZ, 0.36);
        }
        dep.fig.group.scale.setScalar(dep.fig.baseScale);
        if (isRidingPose) {
          const s = dep.fig.baseScale;
          const veh = dep.assignedVehicle;
          if (veh === 'motorcycle' || veh === 'moped') {
            const seatY = veh === 'motorcycle' ? 0.69 : 0.66;
            const seatZ = veh === 'motorcycle' ? -0.20 : -0.22;
            const fx = Math.sin(dep.vehicleYaw);
            const fz = Math.cos(dep.vehicleYaw);
            dep.fig.group.position.set(
              dep.vehicleX + fx * seatZ,
              computeDynamicSeatedLocalY(dep.vehicleY + seatY, s),
              dep.vehicleZ + fz * seatZ
            );
            dep.fig.group.rotation.set(veh === 'motorcycle' ? 0.16 : 0.04, dep.vehicleYaw, 0);
            dep.fig.leftLeg.rotation.set(-1.05, 0, -0.22);
            dep.fig.rightLeg.rotation.set(-1.05, 0, 0.22);
            dep.fig.leftShin.rotation.x = 1.15;
            dep.fig.rightShin.rotation.x = 1.15;
            dep.fig.leftArm.rotation.set(-0.92, 0, 0.12);
            dep.fig.rightArm.rotation.set(-0.92, 0, -0.12);
            dep.fig.leftForearm.rotation.x = -0.35;
            dep.fig.rightForearm.rotation.x = -0.35;
          } else if (veh === 'bicycle') {
            const fx = Math.sin(dep.vehicleYaw);
            const fz = Math.cos(dep.vehicleYaw);
            dep.fig.group.position.set(
              dep.vehicleX - fx * 0.08,
              dep.vehicleY + 0.08,
              dep.vehicleZ - fz * 0.08
            );
            dep.fig.group.rotation.set(0.18, dep.vehicleYaw, 0);
            const pA = dep.stridePhase * 0.65;
            dep.fig.leftLeg.rotation.set(-0.68 - Math.sin(pA) * 0.34, 0, 0);
            dep.fig.rightLeg.rotation.set(-0.68 - Math.sin(pA + Math.PI) * 0.34, 0, 0);
            dep.fig.leftShin.rotation.x = 0.88;
            dep.fig.rightShin.rotation.x = 0.88;
            dep.fig.leftArm.rotation.set(-0.74, 0, 0.12);
            dep.fig.rightArm.rotation.set(-0.74, 0, -0.12);
          } else if (veh === 'scooter') {
            const fx = Math.sin(dep.vehicleYaw);
            const fz = Math.cos(dep.vehicleYaw);
            dep.fig.group.position.set(
              dep.vehicleX - fx * 0.06,
              dep.vehicleY + 0.13,
              dep.vehicleZ - fz * 0.06
            );
            dep.fig.group.rotation.set(0, dep.vehicleYaw, 0);
            dep.fig.leftLeg.rotation.set(-0.14, 0, 0);
            dep.fig.rightLeg.rotation.set(0.1, 0, 0);
            dep.fig.leftShin.rotation.x = 0.18;
            dep.fig.rightShin.rotation.x = 0.14;
            dep.fig.leftArm.rotation.set(-0.56, 0, 0.08);
            dep.fig.rightArm.rotation.set(-0.56, 0, -0.08);
          } else {
            // monowheel
            dep.fig.group.position.set(dep.vehicleX, dep.vehicleY + 0.165, dep.vehicleZ);
            dep.fig.group.rotation.set(0.06, dep.vehicleYaw, 0);
            dep.fig.leftLeg.rotation.set(-0.16, 0, 0.08);
            dep.fig.rightLeg.rotation.set(-0.16, 0, -0.08);
            dep.fig.leftShin.rotation.x = 0.28;
            dep.fig.rightShin.rotation.x = 0.28;
            dep.fig.leftArm.rotation.set(-0.12, 0, 0.14);
            dep.fig.rightArm.rotation.set(-0.12, 0, -0.14);
          }
        } else if (isSittingPose) {
          dep.fig.group.position.set(dep.worldX, dep.worldY, dep.worldZ);
          dep.fig.group.rotation.set(0, dep.headingYaw, 0);
          dep.fig.leftLeg.rotation.set(-1.48, 0, 0);
          dep.fig.rightLeg.rotation.set(-1.48, 0, 0);
          dep.fig.leftShin.rotation.x = 1.48;
          dep.fig.rightShin.rotation.x = 1.48;
          dep.fig.leftArm.rotation.x = dep.fig.restLeftArmX;
          if (dep.carriedProp === 'hotdog' || dep.carriedProp === 'burger' || dep.carriedProp === 'drink') {
            const sipWave = Math.max(0, Math.sin(elapsedSec * 1.15 + dIdx * 2.1) - 0.35) / 0.65;
            dep.fig.rightArm.rotation.x = -0.58 - sipWave * 0.72;
            dep.fig.rightForearm.rotation.x = -0.62 - sipWave * 0.52;
          } else if (dep.carriedProp === 'phone') {
            dep.fig.rightArm.rotation.x = -1.24;
            dep.fig.rightForearm.rotation.x = -0.68;
            dep.fig.headGroup.rotation.x = 0.24;
          }
        } else if (isWalk) {
          const depActualSpd =
            dt > 1e-4 ? Math.hypot(dep.worldX - prevDepX, dep.worldZ - prevDepZ) / dt : 0;
          dep.fig.group.position.set(dep.worldX, dep.worldY, dep.worldZ);
          dep.fig.group.rotation.set(0, dep.headingYaw, 0);
          if (depActualSpd >= MIN_WALK_ACTUAL_SPEED_MPS) {
            dep.stridePhase += dt * dep.walkSpeed * 4.8;
            const sw = Math.sin(dep.stridePhase) * 0.42;
            applyAnatomicalWalkLegs(dep.fig, dep.stridePhase, 0.42, 0.68);
            dep.fig.leftArm.rotation.x = dep.fig.restLeftArmX + sw * 0.16;
            if (dep.carriedProp !== 'none') {
              const biteWave = Math.max(0, Math.sin(elapsedSec * 1.1 + dIdx * 2.1) - 0.55) / 0.45;
              dep.fig.rightArm.rotation.x = dep.fig.restRightArmX - biteWave * 0.58;
              dep.fig.rightForearm.rotation.x = dep.fig.restRightForearmX - biteWave * 0.45;
            } else {
              dep.fig.rightArm.rotation.x = dep.fig.restRightArmX - sw * 0.24;
              dep.fig.rightForearm.rotation.x = dep.fig.restRightForearmX;
            }
          } else {
            applyAnatomicalStandLegs(dep.fig);
            dep.fig.leftArm.rotation.x = dep.fig.restLeftArmX;
            dep.fig.rightArm.rotation.x = dep.fig.restRightArmX;
            dep.fig.rightForearm.rotation.x = dep.fig.restRightForearmX;
          }
        } else {
          dep.fig.group.position.set(dep.worldX, dep.worldY, dep.worldZ);
          dep.fig.group.rotation.set(0, dep.headingYaw, 0);
          applyAnatomicalStandLegs(dep.fig);
          if (dep.intercomTimer > 0) {
            dep.fig.rightArm.rotation.x = -1.35 + Math.sin(elapsedSec * 5.0) * 0.1;
          } else {
            dep.fig.rightArm.rotation.x = dep.fig.restRightArmX;
          }
        }
      }
    }

    // 6B-1C. Persistent Living Citizens (Home Подъезд -> Store/Cafe/Park -> Home Подъезд, single-occupancy doors & personal spacing!)
    while (livingCitizens.length < LIVING_CITIZEN_COUNT) {
      createOneLivingCitizen(livingCitizens.length);
    }
    for (let cIdx = 0; cIdx < livingCitizens.length; cIdx++) {
      const lc = livingCitizens[cIdx];
      const ownerId = `lc_${cIdx}`;
      const hostObj = lc.vehicleUnit ? lc.vehicleUnit.group : lc.fig.group;

      if (lc.phase === 'resting_home') {
        hostObj.visible = false;
        lc.phaseTimer -= dt;
        if (lc.phaseTimer <= 0) {
          const allHomes = getNearbyResidentialEntrances(playerX, playerZ, 220);
          const validHomes = allHomes.filter((h) => h.key !== playerHomeInfo.key);
          const freeHomes = validHomes.filter(
            (h) =>
              isPorchFreeFor(h.key, ownerId, elapsedSec) &&
              !livingCitizens.some(
                (other, oIdx) => oIdx !== cIdx && other.phase !== 'resting_home' && other.home?.key === h.key
              )
          );
          const homePool = freeHomes.length > 0 ? freeHomes : validHomes.filter((h) => isPorchFreeFor(h.key, ownerId, elapsedSec));
          const allDests = getNearbyLivingDestAnchors(playerX, playerZ, 235);
          if (homePool.length > 0 && allDests.length > 0) {
            const chosenHome = homePool[(cIdx + lc.tripSeed) % homePool.length];
            const freeDests = allDests.filter(
              (d) =>
                !livingCitizens.some(
                  (other, oIdx) => oIdx !== cIdx && other.phase !== 'resting_home' && other.dest?.key === d.key
                )
            );
            const destPool = freeDests.length > 0 ? freeDests : allDests;
            const chosenDest = destPool[(cIdx * 3 + lc.tripSeed) % destPool.length];
            if (!claimPorch(chosenHome.key, ownerId, elapsedSec)) {
              lc.phaseTimer = 1.4 + (cIdx % 3) * 0.6;
              continue;
            }
            lc.home = chosenHome;
            lc.dest = chosenDest;
            lc.tripSeed += 5;
            lc.groceryBagMesh.visible = false;
            lc.hotdogMesh.visible = false;
            lc.boughtFood = false;
            lc.buyingKioskKey = '';
            lc.resumePhase = 'walking_to_dest';
            lc.phase = 'exiting_door';
            lc.doorProgress = 0;
            lc.doorCloserFired = false;
            const inX = Math.sin(chosenHome.facingYaw);
            const inZ = Math.cos(chosenHome.facingYaw);
            lc.worldX = chosenHome.doorWorldX + inX * 0.72;
            lc.worldZ = chosenHome.doorWorldZ + inZ * 0.72;
            lc.worldY = chosenHome.hasElevatedStairs
              ? SIDEWALK_ELEVATION + 0.94
              : SIDEWALK_ELEVATION + 0.16;
            lc.headingYaw = chosenHome.facingYaw + Math.PI;
            let finalDestX = chosenDest.worldX + lc.destOffsetX;
            let finalDestZ = chosenDest.worldZ + lc.destOffsetZ;
            if (resolveAllStaticForNpc(finalDestX, finalDestZ, 0.45, _npcColOut)) {
              finalDestX = _npcColOut.resolvedX + _npcColOut.normalX * 0.12;
              finalDestZ = _npcColOut.resolvedZ + _npcColOut.normalZ * 0.12;
            }
            lc.waypoints = [
              [chosenHome.porchWorldX, chosenHome.porchWorldZ],
              [chosenHome.approachWorldX, chosenHome.approachWorldZ],
              ...buildCitizenSidewalkRoute(
                chosenHome.approachWorldX,
                chosenHome.approachWorldZ,
                finalDestX,
                finalDestZ
              ),
            ];
            lc.wpIndex = 0;
            lc.avoidSide = 0;
            lc.avoidTimer = 0;
            lc.stuckTimer = 0;
            lc.lastWpDist = 999;
          } else {
            lc.phaseTimer = 1.8;
          }
        }
        continue;
      }

      if (!lc.home || !lc.dest) {
        lc.phase = 'resting_home';
        lc.phaseTimer = 1.5;
        hostObj.visible = false;
        continue;
      }

      const dToPlayer = Math.hypot(lc.worldX - playerX, lc.worldZ - playerZ);
      if (dToPlayer > 285) {
        releasePorch(lc.home.key, ownerId, elapsedSec);
        lc.phase = 'resting_home';
        lc.phaseTimer = 2.0 + cIdx * 0.5;
        hostObj.visible = false;
        continue;
      }

      // Named hotdog buyers have dedicated full routes; roaming livingCitizens stay on their own shop/park/home routes without crowding kiosks.

      let isMovingNow = false;
      const prevLcX = lc.worldX;
      const prevLcZ = lc.worldZ;
      if (lc.phase === 'exiting_door') {
        lc.doorProgress += dt * 1.1;
        lc.worldX = THREE.MathUtils.lerp(lc.worldX, lc.home.porchWorldX, Math.min(1, dt * 2.4));
        lc.worldZ = THREE.MathUtils.lerp(lc.worldZ, lc.home.porchWorldZ, Math.min(1, dt * 2.4));
        lc.worldY = lc.home.hasElevatedStairs
          ? SIDEWALK_ELEVATION + 0.94
          : SIDEWALK_ELEVATION + 0.16;
        lc.headingYaw = lc.home.facingYaw + Math.PI;
        isMovingNow = true;
        if (lc.doorProgress >= 0.78) {
          if (!lc.doorCloserFired) {
            lc.doorCloserFired = true;
            onDoorCloser?.(lc.worldX, lc.worldZ);
          }
          lc.phase = 'walking_to_dest';
          lc.wpIndex = 1;
        }
      } else if (lc.phase === 'buying_food') {
        lc.phaseTimer -= dt;
        lc.headingYaw = dampAngle(lc.headingYaw, lc.buyingKioskYaw, 8.0, dt);
        lc.worldY = queryCitySurface(lc.worldX, lc.worldZ, lc.headingYaw).groundY + 0.008;
        if (lc.phaseTimer <= 0) {
          lc.hotdogMesh.visible = true;
          lc.boughtFood = true;
          lc.buyingKioskKey = '';
          lc.phase = lc.resumePhase;
          if (lc.phase === 'walking_to_dest') {
            let finalDestX = lc.dest.worldX + lc.destOffsetX;
            let finalDestZ = lc.dest.worldZ + lc.destOffsetZ;
            if (resolveAllStaticForNpc(finalDestX, finalDestZ, 0.45, _npcColOut)) {
              finalDestX = _npcColOut.resolvedX + _npcColOut.normalX * 0.12;
              finalDestZ = _npcColOut.resolvedZ + _npcColOut.normalZ * 0.12;
            }
            lc.waypoints = buildCitizenSidewalkRoute(lc.worldX, lc.worldZ, finalDestX, finalDestZ);
          } else {
            lc.waypoints = [
              ...buildCitizenSidewalkRoute(
                lc.worldX,
                lc.worldZ,
                lc.home.approachWorldX,
                lc.home.approachWorldZ
              ),
              [lc.home.porchWorldX, lc.home.porchWorldZ],
              [lc.home.doorWorldX, lc.home.doorWorldZ],
            ];
          }
          lc.wpIndex = 0;
          lc.avoidSide = 0;
          lc.avoidTimer = 0;
          lc.stuckTimer = 0;
          lc.lastWpDist = 999;
        }
      } else if (lc.phase === 'at_dest') {
        lc.phaseTimer -= dt;
        lc.headingYaw = lc.dest.facingYaw;
        lc.worldY = queryCitySurface(lc.worldX, lc.worldZ, lc.headingYaw).groundY + 0.008;
        if (lc.phaseTimer <= 0) {
          if (lc.dest.kind === 'shop') {
            lc.groceryBagMesh.visible = true;
          }
          lc.phase = 'returning_home';
          lc.waypoints = [
            ...buildCitizenSidewalkRoute(
              lc.worldX,
              lc.worldZ,
              lc.home.approachWorldX,
              lc.home.approachWorldZ
            ),
            [lc.home.porchWorldX, lc.home.porchWorldZ],
            [lc.home.doorWorldX, lc.home.doorWorldZ],
          ];
          lc.wpIndex = 0;
          lc.avoidSide = 0;
          lc.avoidTimer = 0;
          lc.stuckTimer = 0;
          lc.lastWpDist = 999;
        }
      } else if (lc.phase === 'dialing_intercom') {
        lc.phaseTimer -= dt;
        lc.headingYaw = lc.home.facingYaw;
        lc.worldY = lc.home.hasElevatedStairs
          ? SIDEWALK_ELEVATION + 0.94
          : SIDEWALK_ELEVATION + 0.16;
        if (lc.phaseTimer <= 0) {
          lc.phase = 'entering_door';
          lc.doorProgress = 0;
          lc.doorCloserFired = false;
        }
      } else if (lc.phase === 'entering_door') {
        lc.doorProgress += dt * 1.15;
        lc.worldX = THREE.MathUtils.lerp(lc.worldX, lc.home.doorWorldX, Math.min(1, dt * 3.0));
        lc.worldZ = THREE.MathUtils.lerp(lc.worldZ, lc.home.doorWorldZ, Math.min(1, dt * 3.0));
        lc.worldY = lc.home.hasElevatedStairs
          ? SIDEWALK_ELEVATION + 0.94
          : SIDEWALK_ELEVATION + 0.16;
        lc.headingYaw = lc.home.facingYaw;
        isMovingNow = true;
        if (lc.doorProgress >= 0.72 && !lc.doorCloserFired) {
          lc.doorCloserFired = true;
          onDoorCloser?.(lc.worldX, lc.worldZ);
        }
        if (lc.doorProgress >= 1.0) {
          releasePorch(lc.home.key, ownerId, elapsedSec);
          lc.phase = 'resting_home';
          lc.phaseTimer = 6.5 + (cIdx % 5) * 1.8;
          hostObj.visible = false;
          continue;
        }
      } else if (lc.wpIndex < lc.waypoints.length) {
        const isWaitingApproachLeg =
          lc.phase === 'returning_home' && lc.wpIndex === lc.waypoints.length - 3;
        const [rawTx, rawTz] = lc.waypoints[lc.wpIndex];
        let tx = rawTx;
        let tz = rawTz;
        if (isWaitingApproachLeg) {
          if (Math.hypot(rawTx - lc.worldX, rawTz - lc.worldZ) < 4.5 && !isPorchFreeFor(lc.home.key, ownerId, elapsedSec)) {
            enqueuePorchWait(lc.home.key, ownerId);
          }
          const waitRank = getPorchWaitRank(lc.home.key, ownerId);
          computePorchWaitPos(lc.home, waitRank, _porchWaitTmp);
          tx = _porchWaitTmp[0];
          tz = _porchWaitTmp[1];
        }
        const dx = tx - lc.worldX;
        const dz = tz - lc.worldZ;
        const distWp = Math.hypot(dx, dz);
        const onPorchExitLeg = lc.phase === 'walking_to_dest' && lc.wpIndex <= 1;
        const onPorchReturnLeg =
          lc.phase === 'returning_home' && lc.wpIndex >= lc.waypoints.length - 2;

        if (distWp < 0.65) {
          if (isWaitingApproachLeg) {
            enqueuePorchWait(lc.home.key, ownerId);
            if (claimPorch(lc.home.key, ownerId, elapsedSec)) {
              lc.wpIndex++;
              lc.avoidSide = 0;
              lc.avoidTimer = 0;
              lc.stuckTimer = 0;
              lc.lastWpDist = 999;
            } else {
              // Another resident is using this porch — wait calmly in single-file queue outside stairs!
              lc.stuckTimer = 0;
              lc.headingYaw = lc.home.facingYaw;
            }
          } else if (lc.phase === 'returning_home' && lc.wpIndex === lc.waypoints.length - 2) {
            lc.phase = 'dialing_intercom';
            lc.phaseTimer = 1.45;
            lc.wpIndex++;
            lc.avoidSide = 0;
            lc.avoidTimer = 0;
            lc.stuckTimer = 0;
            lc.lastWpDist = 999;
            onDomofonChime?.(lc.worldX, lc.worldZ);
          } else {
            lc.wpIndex++;
            lc.avoidSide = 0;
            lc.avoidTimer = 0;
            lc.stuckTimer = 0;
            lc.lastWpDist = 999;
            if (lc.phase === 'walking_to_dest' && lc.wpIndex >= 2) {
              releasePorch(lc.home.key, ownerId, elapsedSec);
            }
            if (lc.phase === 'to_kiosk' && lc.wpIndex >= lc.waypoints.length) {
              lc.phase = 'buying_food';
              lc.phaseTimer = 3.6;
            } else if (lc.phase === 'walking_to_dest' && lc.wpIndex >= lc.waypoints.length) {
              lc.phase = 'at_dest';
              lc.phaseTimer = 6.0 + (cIdx % 5) * 1.8;
            }
          }
        } else {
          let pushX = 0;
          let pushZ = 0;
          if (!onPorchExitLeg && !onPorchReturnLeg && dToPlayer < 120) {
            if (dToPlayer > 0.08 && dToPlayer < 4.5) {
              const awayX = (lc.worldX - playerX) / dToPlayer;
              const awayZ = (lc.worldZ - playerZ) / dToPlayer;
              const push = (4.5 - dToPlayer) * 0.45 * dt * 3.0;
              pushX = awayX * push;
              pushZ = awayZ * push;
            }
          }

          const moveRes = stepNpcWithAvoidance(
            lc,
            tx,
            tz,
            lc.walkSpeed,
            dt,
            lc.vehicleUnit ? 0.48 : 0.38,
            pushX,
            pushZ,
            !onPorchExitLeg && !onPorchReturnLeg && dToPlayer < 120
          );
          if (moveRes.advancedWp && !isWaitingApproachLeg && !onPorchReturnLeg) {
            lc.wpIndex++;
            if (lc.phase === 'walking_to_dest' && lc.wpIndex >= 2) {
              releasePorch(lc.home.key, ownerId, elapsedSec);
            }
            if (lc.phase === 'to_kiosk' && lc.wpIndex >= lc.waypoints.length) {
              lc.phase = 'buying_food';
              lc.phaseTimer = 3.6;
            } else if (lc.phase === 'walking_to_dest' && lc.wpIndex >= lc.waypoints.length) {
              lc.phase = 'at_dest';
              lc.phaseTimer = 6.0 + (cIdx % 5) * 1.8;
            }
          }

          const newDistWp = Math.hypot(tx - lc.worldX, tz - lc.worldZ);
          const porchY = queryResidentialPorchElevation(lc.worldX, lc.worldZ);
          const flatY =
            porchY ?? queryCitySurface(lc.worldX, lc.worldZ, lc.headingYaw).groundY + 0.008;
          if (lc.home.hasElevatedStairs && onPorchExitLeg) {
            lc.worldY =
              porchY ??
              (lc.wpIndex === 0
                ? SIDEWALK_ELEVATION + 0.94
                : flatY + Math.min(1, newDistWp / 2.8) * (SIDEWALK_ELEVATION + 0.94 - flatY));
          } else if (lc.home.hasElevatedStairs && onPorchReturnLeg) {
            lc.worldY =
              porchY ??
              (lc.wpIndex >= lc.waypoints.length - 1
                ? SIDEWALK_ELEVATION + 0.94
                : flatY + (1 - Math.min(1, newDistWp / 2.8)) * (SIDEWALK_ELEVATION + 0.94 - flatY));
          } else if (onPorchExitLeg || onPorchReturnLeg) {
            lc.worldY = porchY ?? SIDEWALK_ELEVATION + 0.16;
          } else {
            lc.worldY = flatY;
          }
          isMovingNow = true;
        }
      }

      const hideInsideDoor =
        (lc.phase === 'entering_door' && lc.doorProgress > 0.78) ||
        (lc.phase === 'exiting_door' && lc.doorProgress < 0.16);
      hostObj.visible = dToPlayer < PED_VISIBLE_DIST && !hideInsideDoor;
      if (hostObj.visible) {
        if (lc.phase !== 'entering_door' && lc.phase !== 'exiting_door' && lc.phase !== 'dialing_intercom') {
          clampPedestrianToSidewalkOrZebra(lc.worldX, lc.worldZ, _pedSafeOut);
          lc.worldX = _pedSafeOut[0];
          lc.worldZ = _pedSafeOut[1];
        }
        if (lc.phase !== 'entering_door' && lc.phase !== 'exiting_door') {
          recordHumanCollider(lc.worldX, lc.worldZ, playerX, playerZ, 0.36);
        }
        hostObj.position.set(lc.worldX, lc.worldY, lc.worldZ);
        hostObj.rotation.set(0, lc.headingYaw, 0);
        hostObj.scale.setScalar(lc.vehicleUnit ? 1 : lc.fig.baseScale);

        if (!lc.vehicleUnit) {
          const lcActualSpd =
            dt > 1e-4 ? Math.hypot(lc.worldX - prevLcX, lc.worldZ - prevLcZ) / dt : 0;
          if (lcActualSpd < MIN_WALK_ACTUAL_SPEED_MPS) {
            isMovingNow = false;
          }
        }
        if (isMovingNow) {
          lc.stridePhase += dt * lc.walkSpeed * 4.6;
        }
        if (dToPlayer < PED_ANIM_DIST) {
          if (lc.phase === 'buying_food') {
            applyAnatomicalStandLegs(lc.fig);
            lc.fig.rightArm.rotation.x = -0.82 + Math.sin(elapsedSec * 2.4) * 0.14;
            lc.fig.rightArm.rotation.z = 0;
          } else if (lc.phase === 'dialing_intercom') {
            applyAnatomicalStandLegs(lc.fig);
            lc.fig.rightArm.rotation.x = -1.42 + Math.sin(elapsedSec * 5.2) * 0.08;
            lc.fig.rightArm.rotation.z = 0.18;
          } else {
            animatePedestrianUnit(
              [{ fig: lc.fig, holdLeft: false, holdRight: lc.unitKind === 'elderly_citizen' || lc.boughtFood }],
              null,
              lc.unitKind,
              isMovingNow,
              lc.stridePhase,
              dt,
              lc.vehicleUnit?.microMobility ?? null,
              lc.walkSpeed
            );
            if (lc.boughtFood && !lc.vehicleUnit) {
              const biteWave = Math.max(0, Math.sin(elapsedSec * 2.1 + cIdx));
              lc.fig.rightArm.rotation.x = -0.68 - biteWave * 0.35;
              lc.fig.rightForearm.rotation.x = -0.58 - biteWave * 0.32;
            }
          }
        }
      }
    }

    // 6B-1C2. Named Porch Chore Residents (Юрий: trash, Ксения: dog_walk, Валентин: mailbox, Вера & Борис: neighbor_visit)
    for (let chIdx = 0; chIdx < porchChoreAgents.length; chIdx++) {
      const ch = porchChoreAgents[chIdx];
      const chOwnerId = `porch_chore_${chIdx}`;
      if (ch.doorOpenTimer > 0) ch.doorOpenTimer = Math.max(0, ch.doorOpenTimer - dt);
      if (ch.partnerDoorOpenTimer > 0) ch.partnerDoorOpenTimer = Math.max(0, ch.partnerDoorOpenTimer - dt);

      if (ch.phase === 'idle') {
        ch.fig.group.visible = false;
        if (ch.partnerFig) ch.partnerFig.group.visible = false;
        if (ch.dogRig) ch.dogRig.root.visible = false;
        ch.phaseTimer -= dt;
        if (ch.phaseTimer <= 0) {
          const nearHomes = getNearbyResidentialEntrances(playerX, playerZ, 190).filter(
            (h) => h.key !== playerHomeInfo.key && isPorchFreeFor(h.key, chOwnerId, elapsedSec)
          );
          if (nearHomes.length > 0) {
            const chosenHome = nearHomes[(chIdx + ch.tripSeed) % nearHomes.length];
            if (!claimPorch(chosenHome.key, chOwnerId, elapsedSec)) {
              ch.phaseTimer = 1.6;
              continue;
            }
            ch.home = chosenHome;
            ch.tripSeed += 3;
            ch.doorCloserFired = false;
            ch.avoidSide = 0;
            ch.avoidTimer = 0;
            ch.stuckTimer = 0;
            ch.lastWpDist = 999;
            ch.detourTimer = 0;

            const inX = Math.sin(chosenHome.facingYaw);
            const inZ = Math.cos(chosenHome.facingYaw);
            const tangX = Math.cos(chosenHome.facingYaw);
            const tangZ = -Math.sin(chosenHome.facingYaw);

            if (ch.chore === 'neighbor_visit') {
              const otherHomes = nearHomes.filter((h) => h.key !== chosenHome.key);
              const originHome = otherHomes.length > 0 ? otherHomes[(chIdx + ch.tripSeed) % otherHomes.length] : null;
              ch.visitorOriginHome = originHome;
              const startPt: [number, number] = originHome
                ? [originHome.approachWorldX, originHome.approachWorldZ]
                : clampWaypointClear(chosenHome.approachWorldX + tangX * 18, chosenHome.approachWorldZ + tangZ * 18);
              ch.worldX = startPt[0];
              ch.worldZ = startPt[1];
              ch.worldY = queryCitySurface(ch.worldX, ch.worldZ, 0).groundY + 0.01;
              ch.waypoints = [
                ...buildCitizenSidewalkRoute(startPt[0], startPt[1], chosenHome.approachWorldX, chosenHome.approachWorldZ),
                [chosenHome.porchWorldX, chosenHome.porchWorldZ],
              ];
              ch.wpIndex = 0;
              ch.phase = 'outbound';
              ch.partnerVisible = false;
            } else {
              ch.visitorOriginHome = null;
              ch.worldX = chosenHome.doorWorldX + inX * 0.65;
              ch.worldZ = chosenHome.doorWorldZ + inZ * 0.65;
              ch.worldY = chosenHome.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
              ch.headingYaw = chosenHome.facingYaw + Math.PI;
              ch.doorProgress = 0;
              ch.doorOpenTimer = 2.2;
              ch.phase = 'exiting_door';

              if (ch.chore === 'trash_drop') {
                let bestBin: BlockTrashBinAnchor | null = null;
                let bestBinD = 54;
                for (let b = 0; b < cachedTrashAnchors.length; b++) {
                  const bin = cachedTrashAnchors[b];
                  const db = Math.hypot(bin.worldX - chosenHome.approachWorldX, bin.worldZ - chosenHome.approachWorldZ);
                  if (db >= 4.0 && db < bestBinD) {
                    bestBinD = db;
                    bestBin = bin;
                  }
                }
                const binGoal: [number, number] = bestBin
                  ? clampWaypointClear(bestBin.worldX, bestBin.worldZ)
                  : clampWaypointClear(chosenHome.approachWorldX + tangX * 12.5, chosenHome.approachWorldZ + tangZ * 12.5);
                ch.waypoints = [
                  [chosenHome.porchWorldX, chosenHome.porchWorldZ],
                  [chosenHome.approachWorldX, chosenHome.approachWorldZ],
                  ...buildCitizenSidewalkRoute(chosenHome.approachWorldX, chosenHome.approachWorldZ, binGoal[0], binGoal[1]),
                ];
                if (ch.trashBagMesh) ch.trashBagMesh.visible = true;
              } else if (ch.chore === 'dog_walk') {
                const walkGoal = clampWaypointClear(chosenHome.approachWorldX + tangX * 14.5, chosenHome.approachWorldZ + tangZ * 14.5);
                ch.waypoints = [
                  [chosenHome.porchWorldX, chosenHome.porchWorldZ],
                  [chosenHome.approachWorldX, chosenHome.approachWorldZ],
                  ...buildCitizenSidewalkRoute(chosenHome.approachWorldX, chosenHome.approachWorldZ, walkGoal[0], walkGoal[1]),
                ];
              } else {
                // mailbox_check
                ch.waypoints = [[chosenHome.porchWorldX, chosenHome.porchWorldZ]];
              }
              ch.wpIndex = 0;
            }
          } else {
            ch.phaseTimer = 1.8;
          }
        }
        continue;
      }

      if (!ch.home) {
        ch.phase = 'idle';
        ch.phaseTimer = 1.5;
        continue;
      }

      const dChPlayer = Math.hypot(ch.worldX - playerX, ch.worldZ - playerZ);
      if (dChPlayer > 265) {
        releasePorch(ch.home.key, chOwnerId, elapsedSec);
        ch.phase = 'idle';
        ch.phaseTimer = 2.0 + chIdx;
        ch.fig.group.visible = false;
        if (ch.partnerFig) ch.partnerFig.group.visible = false;
        if (ch.dogRig) ch.dogRig.root.visible = false;
        continue;
      }

      const prevChX = ch.worldX;
      const prevChZ = ch.worldZ;
      const tangX = Math.cos(ch.home.facingYaw);
      const tangZ = -Math.sin(ch.home.facingYaw);

      if (ch.phase === 'exiting_door') {
        ch.doorProgress += dt * 1.15;
        ch.doorOpenTimer = Math.max(ch.doorOpenTimer, 0.35);
        const dx = ch.home.porchWorldX - ch.worldX;
        const dz = ch.home.porchWorldZ - ch.worldZ;
        const distP = Math.hypot(dx, dz);
        if (distP > 0.08) {
          const step = Math.min(distP, ch.walkSpeed * 0.88 * dt);
          ch.worldX += (dx / distP) * step;
          ch.worldZ += (dz / distP) * step;
        }
        ch.worldY = ch.home.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
        ch.headingYaw = ch.home.facingYaw + Math.PI;
        if (ch.doorProgress >= 0.78) {
          if (!ch.doorCloserFired) {
            ch.doorCloserFired = true;
            onDoorCloser?.(ch.worldX, ch.worldZ);
          }
          ch.phase = 'outbound';
          ch.wpIndex = ch.chore === 'mailbox_check' ? 0 : 1;
        }
      } else if (ch.phase === 'outbound') {
        if (ch.wpIndex < ch.waypoints.length) {
          const [tx, tz] = ch.waypoints[ch.wpIndex];
          const dWp = Math.hypot(tx - ch.worldX, tz - ch.worldZ);
          const onPorchLeg = ch.chore === 'neighbor_visit'
            ? ch.wpIndex >= ch.waypoints.length - 1
            : ch.wpIndex <= 1;
          const thresh = onPorchLeg ? 0.42 : 0.62;
          if (dWp < thresh) {
            ch.wpIndex++;
            ch.avoidSide = 0;
            ch.avoidTimer = 0;
            ch.stuckTimer = 0;
            ch.lastWpDist = 999;
            ch.detourTimer = 0;
            if (ch.chore !== 'neighbor_visit' && ch.wpIndex >= 2) {
              releasePorch(ch.home.key, chOwnerId, elapsedSec);
            }
          } else {
            const moveRes = stepNpcWithAvoidance(
              ch,
              tx,
              tz,
              ch.walkSpeed,
              dt,
              0.36,
              0,
              0,
              !onPorchLeg && dChPlayer < 120
            );
            if (moveRes.advancedWp && !onPorchLeg) {
              ch.wpIndex++;
            }
          }
          const porchY = queryResidentialPorchElevation(ch.worldX, ch.worldZ);
          ch.worldY = porchY ?? (onPorchLeg && ch.home.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : queryCitySurface(ch.worldX, ch.worldZ, ch.headingYaw).groundY + 0.01);
        } else {
          ch.phase = 'chore_action';
          if (ch.chore === 'trash_drop') ch.phaseTimer = 2.2;
          else if (ch.chore === 'dog_walk') ch.phaseTimer = 3.2;
          else if (ch.chore === 'mailbox_check') ch.phaseTimer = 3.8;
          else {
            ch.phaseTimer = 4.6;
            ch.partnerVisible = true;
            ch.partnerDoorOpenTimer = 2.2;
            ch.partnerX = ch.home.doorWorldX;
            ch.partnerZ = ch.home.doorWorldZ;
            ch.partnerY = ch.home.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
            ch.partnerYaw = ch.home.facingYaw + Math.PI;
            onDomofonChime?.(ch.worldX, ch.worldZ);
          }
        }
      } else if (ch.phase === 'chore_action') {
        ch.phaseTimer -= dt;
        const porchY = queryResidentialPorchElevation(ch.worldX, ch.worldZ);
        if (ch.chore === 'mailbox_check' || ch.chore === 'neighbor_visit') {
          ch.worldY = porchY ?? (ch.home.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16);
          ch.headingYaw = dampAngle(ch.headingYaw, ch.home.facingYaw, 9.0, dt);
        } else {
          ch.worldY = porchY ?? queryCitySurface(ch.worldX, ch.worldZ, ch.headingYaw).groundY + 0.01;
        }
        if (ch.chore === 'trash_drop' && ch.trashBagMesh && ch.phaseTimer < 1.1) {
          ch.trashBagMesh.visible = false;
        }
        if (ch.chore === 'neighbor_visit' && ch.partnerFig) {
          const tgtPx = ch.home.porchWorldX + tangX * 0.56;
          const tgtPz = ch.home.porchWorldZ + tangZ * 0.56;
          const pdx = tgtPx - ch.partnerX;
          const pdz = tgtPz - ch.partnerZ;
          const pd = Math.hypot(pdx, pdz);
          if (pd > 0.08 && ch.phaseTimer > 0.8) {
            const pStep = Math.min(pd, 1.1 * dt);
            ch.partnerX += (pdx / pd) * pStep;
            ch.partnerZ += (pdz / pd) * pStep;
            ch.partnerYaw = Math.atan2(ch.worldX - ch.partnerX, ch.worldZ - ch.partnerZ);
          } else {
            ch.partnerYaw = dampAngle(ch.partnerYaw, Math.atan2(ch.worldX - ch.partnerX, ch.worldZ - ch.partnerZ), 9.0, dt);
          }
        }

        if (ch.phaseTimer <= 0) {
          if (ch.chore === 'mailbox_check') {
            ch.phase = 'entering_door';
            ch.doorProgress = 0;
            ch.doorCloserFired = false;
            ch.doorOpenTimer = 2.0;
            ch.waypoints = [[ch.home.doorWorldX, ch.home.doorWorldZ]];
          } else if (ch.chore === 'neighbor_visit') {
            ch.partnerVisible = false;
            ch.partnerDoorOpenTimer = 1.6;
            onDoorCloser?.(ch.home.doorWorldX, ch.home.doorWorldZ);
            releasePorch(ch.home.key, chOwnerId, elapsedSec);
            const retOrigin = ch.visitorOriginHome;
            const retGoal: [number, number] = retOrigin
              ? [retOrigin.approachWorldX, retOrigin.approachWorldZ]
              : clampWaypointClear(ch.home.approachWorldX + tangX * 18, ch.home.approachWorldZ + tangZ * 18);
            ch.waypoints = [
              [ch.home.approachWorldX, ch.home.approachWorldZ],
              ...buildCitizenSidewalkRoute(ch.home.approachWorldX, ch.home.approachWorldZ, retGoal[0], retGoal[1]),
            ];
            ch.wpIndex = 0;
            ch.phase = 'returning';
          } else {
            ch.waypoints = [
              ...buildCitizenSidewalkRoute(ch.worldX, ch.worldZ, ch.home.approachWorldX, ch.home.approachWorldZ),
              [ch.home.porchWorldX, ch.home.porchWorldZ],
              [ch.home.doorWorldX, ch.home.doorWorldZ],
            ];
            ch.wpIndex = 0;
            ch.phase = 'returning';
          }
        }
      } else if (ch.phase === 'returning') {
        if (ch.wpIndex < ch.waypoints.length) {
          const isWaitPorch =
            ch.chore !== 'neighbor_visit' && ch.wpIndex === ch.waypoints.length - 3;
          const [rawTx, rawTz] = ch.waypoints[ch.wpIndex];
          let tx = rawTx;
          let tz = rawTz;
          if (isWaitPorch) {
            if (Math.hypot(rawTx - ch.worldX, rawTz - ch.worldZ) < 4.5 && !isPorchFreeFor(ch.home.key, chOwnerId, elapsedSec)) {
              enqueuePorchWait(ch.home.key, chOwnerId);
            }
            const waitRank = getPorchWaitRank(ch.home.key, chOwnerId);
            computePorchWaitPos(ch.home, waitRank, _porchWaitTmp);
            tx = _porchWaitTmp[0];
            tz = _porchWaitTmp[1];
          }
          const dWp = Math.hypot(tx - ch.worldX, tz - ch.worldZ);
          const onPorchReturn = ch.chore !== 'neighbor_visit' && ch.wpIndex >= ch.waypoints.length - 2;
          if (dWp < 0.62) {
            if (isWaitPorch) {
              enqueuePorchWait(ch.home.key, chOwnerId);
              if (claimPorch(ch.home.key, chOwnerId, elapsedSec)) {
                ch.wpIndex++;
                ch.stuckTimer = 0;
                ch.lastWpDist = 999;
              } else {
                ch.stuckTimer = 0;
                ch.headingYaw = ch.home.facingYaw;
              }
            } else if (ch.chore !== 'neighbor_visit' && ch.wpIndex === ch.waypoints.length - 2) {
              ch.phase = 'dialing_intercom';
              ch.phaseTimer = 1.4;
              ch.wpIndex++;
              onDomofonChime?.(ch.worldX, ch.worldZ);
            } else {
              ch.wpIndex++;
              if (ch.chore === 'neighbor_visit' && ch.wpIndex >= ch.waypoints.length) {
                ch.phase = 'idle';
                ch.phaseTimer = 5.0 + chIdx * 1.3;
                ch.fig.group.visible = false;
                continue;
              }
            }
          } else {
            const moveRes = stepNpcWithAvoidance(
              ch,
              tx,
              tz,
              ch.walkSpeed,
              dt,
              0.36,
              0,
              0,
              !onPorchReturn && dChPlayer < 120
            );
            if (moveRes.advancedWp && !isWaitPorch && !onPorchReturn) {
              ch.wpIndex++;
              if (ch.chore === 'neighbor_visit' && ch.wpIndex >= ch.waypoints.length) {
                ch.phase = 'idle';
                ch.phaseTimer = 5.0 + chIdx * 1.3;
                ch.fig.group.visible = false;
                continue;
              }
            }
          }
          const porchY = queryResidentialPorchElevation(ch.worldX, ch.worldZ);
          ch.worldY = porchY ?? (onPorchReturn && ch.home.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : queryCitySurface(ch.worldX, ch.worldZ, ch.headingYaw).groundY + 0.01);
        } else {
          if (ch.chore === 'neighbor_visit') {
            ch.phase = 'idle';
            ch.phaseTimer = 5.0 + chIdx * 1.3;
            ch.fig.group.visible = false;
            continue;
          }
          ch.phase = 'dialing_intercom';
          ch.phaseTimer = 1.4;
        }
      } else if (ch.phase === 'dialing_intercom') {
        ch.phaseTimer -= dt;
        ch.headingYaw = ch.home.facingYaw;
        ch.worldY = ch.home.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
        if (ch.phaseTimer <= 0) {
          ch.phase = 'entering_door';
          ch.doorProgress = 0;
          ch.doorCloserFired = false;
          ch.doorOpenTimer = 2.0;
        }
      } else if (ch.phase === 'entering_door') {
        ch.doorProgress += dt * 1.15;
        ch.doorOpenTimer = Math.max(ch.doorOpenTimer, 0.35);
        const dx = ch.home.doorWorldX - ch.worldX;
        const dz = ch.home.doorWorldZ - ch.worldZ;
        const distD = Math.hypot(dx, dz);
        if (distD > 0.08) {
          const step = Math.min(distD, ch.walkSpeed * 0.85 * dt);
          ch.worldX += (dx / distD) * step;
          ch.worldZ += (dz / distD) * step;
        }
        ch.worldY = ch.home.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
        ch.headingYaw = ch.home.facingYaw;
        if (ch.doorProgress >= 0.72 && !ch.doorCloserFired) {
          ch.doorCloserFired = true;
          onDoorCloser?.(ch.worldX, ch.worldZ);
        }
        if (ch.doorProgress >= 1.0) {
          releasePorch(ch.home.key, chOwnerId, elapsedSec);
          ch.phase = 'idle';
          ch.phaseTimer = 4.8 + chIdx * 1.4;
          ch.fig.group.visible = false;
          if (ch.dogRig) ch.dogRig.root.visible = false;
          continue;
        }
      }

      const hideChDoor =
        (ch.phase === 'entering_door' && ch.doorProgress > 0.78) ||
        (ch.phase === 'exiting_door' && ch.doorProgress < 0.16);
      ch.fig.group.visible = dChPlayer < PED_VISIBLE_DIST && !hideChDoor;
      if (ch.fig.group.visible) {
        if (ch.phase !== 'entering_door' && ch.phase !== 'exiting_door' && ch.phase !== 'dialing_intercom') {
          clampPedestrianToSidewalkOrZebra(ch.worldX, ch.worldZ, _pedSafeOut);
          ch.worldX = _pedSafeOut[0];
          ch.worldZ = _pedSafeOut[1];
        }
        if (ch.phase !== 'entering_door' && ch.phase !== 'exiting_door') {
          recordHumanCollider(ch.worldX, ch.worldZ, playerX, playerZ, 0.36);
        }
        ch.fig.group.position.set(ch.worldX, ch.worldY, ch.worldZ);
        ch.fig.group.rotation.set(0, ch.headingYaw, 0);
        ch.fig.group.scale.setScalar(ch.fig.baseScale);

        const chActualSpd = dt > 1e-4 ? Math.hypot(ch.worldX - prevChX, ch.worldZ - prevChZ) / dt : 0;
        const chWalking = chActualSpd >= MIN_WALK_ACTUAL_SPEED_MPS;
        if (chWalking) {
          ch.stridePhase += dt * ch.walkSpeed * 4.8;
          const sw = Math.sin(ch.stridePhase) * 0.38;
          applyAnatomicalWalkLegs(ch.fig, ch.stridePhase, 0.38, 0.66);
          ch.fig.leftArm.rotation.x = ch.fig.restLeftArmX + sw * 0.18;
          ch.fig.rightArm.rotation.x = ch.fig.restRightArmX - sw * 0.18;
        } else {
          applyAnatomicalStandLegs(ch.fig);
          if (ch.phase === 'dialing_intercom') {
            ch.fig.rightArm.rotation.x = -1.42 + Math.sin(elapsedSec * 5.2) * 0.08;
          } else if (ch.phase === 'chore_action') {
            if (ch.chore === 'trash_drop') {
              ch.fig.rightArm.rotation.x = -0.78 - Math.sin(elapsedSec * 4.0) * 0.22;
            } else if (ch.chore === 'mailbox_check') {
              ch.fig.rightArm.rotation.x = -0.96 + Math.sin(elapsedSec * 3.6) * 0.14;
              ch.fig.headGroup.rotation.x = 0.16;
            } else if (ch.chore === 'neighbor_visit') {
              ch.fig.rightArm.rotation.x = -0.68 + Math.sin(elapsedSec * 2.2) * 0.14;
              ch.fig.headGroup.rotation.y = Math.sin(elapsedSec * 1.4) * 0.18;
            } else {
              ch.fig.rightArm.rotation.x = -0.45;
            }
          } else {
            ch.fig.leftArm.rotation.x = ch.fig.restLeftArmX;
            ch.fig.rightArm.rotation.x = ch.fig.restRightArmX;
          }
        }

        if (ch.dogRig) {
          ch.dogRig.root.visible = true;
          const dOffX = Math.sin(ch.headingYaw) * 0.95 + Math.cos(ch.headingYaw) * 0.42;
          const dOffZ = Math.cos(ch.headingYaw) * 0.95 - Math.sin(ch.headingYaw) * 0.42;
          const dogX = ch.worldX + dOffX;
          const dogZ = ch.worldZ + dOffZ;
          const dogY = queryResidentialPorchElevation(dogX, dogZ) ?? queryCitySurface(dogX, dogZ, ch.headingYaw).groundY + 0.01;
          ch.dogRig.root.position.set(dogX, dogY, dogZ);
          ch.dogRig.root.rotation.y = ch.headingYaw;
          const dSw = chWalking ? Math.sin(ch.stridePhase * 1.35) * 0.42 : 0;
          ch.dogRig.flLeg.rotation.x = dSw;
          ch.dogRig.frLeg.rotation.x = -dSw;
          ch.dogRig.blLeg.rotation.x = -dSw;
          ch.dogRig.brLeg.rotation.x = dSw;
          ch.dogRig.tailPivot.rotation.y = Math.sin(elapsedSec * 14.0) * 0.52;
          ch.dogRig.headGroup.rotation.x = ch.phase === 'chore_action' ? 0.45 + Math.sin(elapsedSec * 7.2) * 0.14 : Math.sin(elapsedSec * 3.5) * 0.1;
        }
      } else if (ch.dogRig) {
        ch.dogRig.root.visible = false;
      }

      if (ch.partnerFig) {
        ch.partnerFig.group.visible = ch.partnerVisible && dChPlayer < PED_VISIBLE_DIST;
        if (ch.partnerFig.group.visible) {
          ch.partnerFig.group.position.set(ch.partnerX, ch.partnerY, ch.partnerZ);
          ch.partnerFig.group.rotation.set(0, ch.partnerYaw, 0);
          ch.partnerFig.group.scale.setScalar(ch.partnerFig.baseScale);
          applyAnatomicalStandLegs(ch.partnerFig);
          ch.partnerFig.leftArm.rotation.x = ch.partnerFig.restLeftArmX;
          ch.partnerFig.rightArm.rotation.x = -0.62 + Math.sin(elapsedSec * 2.6 + 1.1) * 0.18;
          ch.partnerFig.headGroup.rotation.y = Math.sin(elapsedSec * 1.5 + 0.8) * 0.2;
        }
      }
    }

    // 6B-1C3. Named Door-to-Door City Postmen (Людмила Галкина — sequential residential porch mail route)
    for (let pIdx = 0; pIdx < postmanAgents.length; pIdx++) {
      const pm = postmanAgents[pIdx];
      if (!pm.active) {
        pm.fig.group.visible = false;
        pm.pauseTimer -= dt;
        if (pm.pauseTimer <= 0) {
          const allHomes = getNearbyResidentialEntrances(playerX, playerZ, 195).filter(
            (h) => h.key !== playerHomeInfo.key
          );
          if (allHomes.length >= 2) {
            const startIdx = (pIdx * 5 + pm.routeSeed) % allHomes.length;
            const picked: ResidentialEntranceAnchor[] = [];
            const used = new Set<number>();
            let cur = startIdx;
            for (let k = 0; k < Math.min(4, allHomes.length); k++) {
              used.add(cur);
              picked.push(allHomes[cur]);
              let bestNext = -1;
              let bestDist = Infinity;
              for (let j = 0; j < allHomes.length; j++) {
                if (used.has(j)) continue;
                const d = Math.hypot(
                  allHomes[j].approachWorldX - allHomes[cur].approachWorldX,
                  allHomes[j].approachWorldZ - allHomes[cur].approachWorldZ
                );
                if (d < bestDist) {
                  bestDist = d;
                  bestNext = j;
                }
              }
              if (bestNext < 0) break;
              cur = bestNext;
            }
            if (picked.length >= 2) {
              pm.routeAnchors = picked;
              pm.anchorIdx = 1;
              const startHome = picked[0];
              const nextHome = picked[1];
              pm.worldX = startHome.approachWorldX;
              pm.worldZ = startHome.approachWorldZ;
              pm.worldY = queryCitySurface(pm.worldX, pm.worldZ, 0).groundY + 0.01;
              pm.waypoints = [
                ...buildCitizenSidewalkRoute(startHome.approachWorldX, startHome.approachWorldZ, nextHome.approachWorldX, nextHome.approachWorldZ),
                [nextHome.porchWorldX, nextHome.porchWorldZ],
              ];
              pm.wpIndex = 0;
              pm.phase = 'walking_to_porch';
              pm.active = true;
              pm.avoidSide = 0;
              pm.avoidTimer = 0;
              pm.stuckTimer = 0;
              pm.lastWpDist = 999;
              pm.detourTimer = 0;
            }
          } else {
            pm.pauseTimer = 2.0;
          }
        }
        continue;
      }

      const dPmPlayer = Math.hypot(pm.worldX - playerX, pm.worldZ - playerZ);
      if (dPmPlayer > 265) {
        pm.active = false;
        pm.pauseTimer = 1.5;
        pm.fig.group.visible = false;
        continue;
      }

      const prevPmX = pm.worldX;
      const prevPmZ = pm.worldZ;
      const curHome = pm.routeAnchors[pm.anchorIdx];

      if (pm.phase === 'delivering_mail') {
        pm.pauseTimer -= dt;
        if (curHome) {
          pm.headingYaw = dampAngle(pm.headingYaw, curHome.facingYaw, 9.0, dt);
          pm.worldY =
            queryResidentialPorchElevation(pm.worldX, pm.worldZ) ??
            (curHome.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16);
        }
        if (pm.pauseTimer <= 0) {
          const prevHome = curHome;
          pm.anchorIdx = (pm.anchorIdx + 1) % pm.routeAnchors.length;
          const nextHome = pm.routeAnchors[pm.anchorIdx];
          if (prevHome && nextHome) {
            pm.waypoints = [
              [prevHome.approachWorldX, prevHome.approachWorldZ],
              ...buildCitizenSidewalkRoute(prevHome.approachWorldX, prevHome.approachWorldZ, nextHome.approachWorldX, nextHome.approachWorldZ),
              [nextHome.porchWorldX, nextHome.porchWorldZ],
            ];
            pm.wpIndex = 0;
            pm.phase = 'walking_to_porch';
            pm.avoidSide = 0;
            pm.avoidTimer = 0;
            pm.stuckTimer = 0;
            pm.lastWpDist = 999;
            pm.detourTimer = 0;
          } else {
            pm.active = false;
            pm.pauseTimer = 2.0;
          }
        }
      } else if (pm.wpIndex < pm.waypoints.length) {
        const [tx, tz] = pm.waypoints[pm.wpIndex];
        const onPorchLeg = pm.wpIndex >= pm.waypoints.length - 1;
        const dWp = Math.hypot(tx - pm.worldX, tz - pm.worldZ);
        if (dWp < (onPorchLeg ? 0.45 : 0.65)) {
          pm.wpIndex++;
          pm.avoidSide = 0;
          pm.avoidTimer = 0;
          pm.stuckTimer = 0;
          pm.lastWpDist = 999;
          pm.detourTimer = 0;
          if (pm.wpIndex >= pm.waypoints.length) {
            pm.phase = 'delivering_mail';
            pm.pauseTimer = 2.2;
          }
        } else {
          const moveRes = stepNpcWithAvoidance(
            pm,
            tx,
            tz,
            pm.walkSpeed,
            dt,
            0.36,
            0,
            0,
            !onPorchLeg && dPmPlayer < 120
          );
          if (moveRes.advancedWp && !onPorchLeg) {
            pm.wpIndex++;
          }
        }
        const porchY = queryResidentialPorchElevation(pm.worldX, pm.worldZ);
        pm.worldY =
          porchY ??
          (onPorchLeg && curHome?.hasElevatedStairs
            ? SIDEWALK_ELEVATION + 0.94
            : queryCitySurface(pm.worldX, pm.worldZ, pm.headingYaw).groundY + 0.01);
      } else {
        pm.phase = 'delivering_mail';
        pm.pauseTimer = 2.2;
      }

      pm.fig.group.visible = dPmPlayer < PED_VISIBLE_DIST;
      if (pm.fig.group.visible) {
        if (pm.phase !== 'delivering_mail') {
          clampPedestrianToSidewalkOrZebra(pm.worldX, pm.worldZ, _pedSafeOut);
          pm.worldX = _pedSafeOut[0];
          pm.worldZ = _pedSafeOut[1];
        }
        recordHumanCollider(pm.worldX, pm.worldZ, playerX, playerZ, 0.36);
        pm.fig.group.position.set(pm.worldX, pm.worldY, pm.worldZ);
        pm.fig.group.rotation.set(0, pm.headingYaw, 0);
        pm.fig.group.scale.setScalar(pm.fig.baseScale);

        const pmActualSpd = dt > 1e-4 ? Math.hypot(pm.worldX - prevPmX, pm.worldZ - prevPmZ) / dt : 0;
        if (pmActualSpd >= MIN_WALK_ACTUAL_SPEED_MPS) {
          pm.stridePhase += dt * pm.walkSpeed * 4.8;
          const sw = Math.sin(pm.stridePhase) * 0.38;
          applyAnatomicalWalkLegs(pm.fig, pm.stridePhase, 0.38, 0.66);
          pm.fig.leftArm.rotation.x = pm.fig.restLeftArmX + sw * 0.16;
          pm.fig.rightArm.rotation.x = pm.fig.restRightArmX - sw * 0.16;
        } else {
          applyAnatomicalStandLegs(pm.fig);
          pm.fig.leftArm.rotation.x = pm.fig.restLeftArmX;
          pm.fig.rightArm.rotation.x =
            pm.phase === 'delivering_mail'
              ? -1.04 + Math.sin(elapsedSec * 4.2) * 0.18
              : pm.fig.restRightArmX;
        }
      }
    }

    // 6B-1D. Personal-Space Separation Pass across ALL sidewalk walkers so nobody ever overlaps or clips into stairs/walls!
    {
      const minSep = 1.28;
      const walkers: Array<{
        getX: () => number;
        getZ: () => number;
        applyPos: (nx: number, nz: number) => void;
      }> = [];

      for (let cIdx = 0; cIdx < livingCitizens.length; cIdx++) {
        const lc = livingCitizens[cIdx];
        const onDoorOrStairs =
          lc.phase === 'resting_home' ||
          lc.phase === 'exiting_door' ||
          lc.phase === 'dialing_intercom' ||
          lc.phase === 'entering_door' ||
          (lc.phase === 'walking_to_dest' && lc.wpIndex <= 1) ||
          (lc.phase === 'returning_home' && lc.wpIndex >= lc.waypoints.length - 3);
        if (onDoorOrStairs) continue;
        const hostObj = lc.vehicleUnit ? lc.vehicleUnit.group : lc.fig.group;
        if (!hostObj.visible) continue;
        walkers.push({
          getX: () => lc.worldX,
          getZ: () => lc.worldZ,
          applyPos: (nx, nz) => {
            if (resolveAllStaticForNpc(nx, nz, lc.vehicleUnit ? 0.48 : 0.38, _npcColOut)) {
              nx = _npcColOut.resolvedX;
              nz = _npcColOut.resolvedZ;
            }
            clampPedestrianToSidewalkOrZebra(nx, nz, _pedSafeOut);
            nx = _pedSafeOut[0];
            nz = _pedSafeOut[1];
            lc.worldX = nx;
            lc.worldZ = nz;
            lc.worldY =
              queryResidentialPorchElevation(nx, nz) ??
              queryCitySurface(nx, nz, lc.headingYaw).groundY + 0.008;
            hostObj.position.set(nx, lc.worldY, nz);
          },
        });
      }
      for (let dIdx = 0; dIdx < hotdogDepartures.length; dIdx++) {
        const dep = hotdogDepartures[dIdx];
        if (!dep.active || !dep.fig.group.visible) continue;
        const onDoorOrStairs =
          dep.enteringDoor ||
          dep.intercomTimer > 0 ||
          dep.phase === 'riding_home' ||
          dep.phase === 'mounting_vehicle' ||
          dep.phase === 'dismounting_at_home' ||
          (dep.destType === 'porch' && dep.wpIndex >= dep.waypoints.length - 3);
        if (onDoorOrStairs) continue;
        walkers.push({
          getX: () => dep.worldX,
          getZ: () => dep.worldZ,
          applyPos: (nx, nz) => {
            if (resolveAllStaticForNpc(nx, nz, 0.38, _npcColOut)) {
              nx = _npcColOut.resolvedX;
              nz = _npcColOut.resolvedZ;
            }
            clampPedestrianToSidewalkOrZebra(nx, nz, _pedSafeOut);
            nx = _pedSafeOut[0];
            nz = _pedSafeOut[1];
            dep.worldX = nx;
            dep.worldZ = nz;
            dep.worldY =
              queryResidentialPorchElevation(nx, nz) ??
              queryCitySurface(nx, nz, dep.headingYaw).groundY + 0.008;
            dep.fig.group.position.set(nx, dep.worldY, nz);
          },
        });
      }
      for (let sIdx = 0; sIdx < blockActivitySlots.length; sIdx++) {
        const sl = blockActivitySlots[sIdx];
        if (!sl.assignedKey) continue;
        let anc: BlockActivityAnchor | null = null;
        for (let aIdx = 0; aIdx < nearActivities.length; aIdx++) {
          if (nearActivities[aIdx].key === sl.assignedKey) {
            anc = nearActivities[aIdx];
            break;
          }
        }
        if (!anc) continue;
        const slGround = sl.root.position.y;
        const hdList = sl.hotdogState?.custs;
        if (hdList) {
          for (let q = 0; q < hdList.length; q++) {
            const c = hdList[q];
            const fig = sl.figs[1 + q];
            if (c.mode !== 'arriving' || c.wpIdx < 2 || !fig || !fig.group.visible) continue;
            walkers.push({
              getX: () => anc!.worldX + c.lx * anc!.cosR + c.lz * anc!.sinR,
              getZ: () => anc!.worldZ - c.lx * anc!.sinR + c.lz * anc!.cosR,
              applyPos: (nx, nz) => {
                if (resolveAllStaticForNpc(nx, nz, 0.36, _npcColOut)) {
                  nx = _npcColOut.resolvedX;
                  nz = _npcColOut.resolvedZ;
                }
                clampPedestrianToSidewalkOrZebra(nx, nz, _pedSafeOut);
                nx = _pedSafeOut[0];
                nz = _pedSafeOut[1];
                [c.lx, c.lz] = worldToAnchorLocal(nx, nz, anc!);
                const gY = queryResidentialPorchElevation(nx, nz) ?? queryCitySurface(nx, nz, 0).groundY;
                fig.group.position.set(c.lx, gY - slGround + 0.012, c.lz);
              },
            });
          }
        }
        const swList = sl.vendingState?.custs ?? sl.paymentState?.custs;
        if (swList) {
          for (let q = 0; q < swList.length; q++) {
            const c = swList[q];
            const fig = sl.figs[q];
            if (c.mode !== 'arriving' || c.wpIdx < 2 || !fig || !fig.group.visible) continue;
            walkers.push({
              getX: () => anc!.worldX + c.lx * anc!.cosR + c.lz * anc!.sinR,
              getZ: () => anc!.worldZ - c.lx * anc!.sinR + c.lz * anc!.cosR,
              applyPos: (nx, nz) => {
                if (resolveAllStaticForNpc(nx, nz, 0.36, _npcColOut)) {
                  nx = _npcColOut.resolvedX;
                  nz = _npcColOut.resolvedZ;
                }
                clampPedestrianToSidewalkOrZebra(nx, nz, _pedSafeOut);
                nx = _pedSafeOut[0];
                nz = _pedSafeOut[1];
                [c.lx, c.lz] = worldToAnchorLocal(nx, nz, anc!);
                const gY = queryResidentialPorchElevation(nx, nz) ?? queryCitySurface(nx, nz, 0).groundY;
                fig.group.position.set(c.lx, gY - slGround + 0.012, c.lz);
              },
            });
          }
        }
      }
      for (let bIdx = 0; bIdx < burgerVenueSlots.length; bIdx++) {
        const slot = burgerVenueSlots[bIdx];
        if (!slot.assignedKey) continue;
        for (let q = 0; q < slot.custs.length; q++) {
          const c = slot.custs[q];
          const fig = slot.figs[q];
          if (c.mode !== 'arriving' || c.wpIdx < 2 || !fig || !fig.group.visible) continue;
          walkers.push({
            getX: () => c.worldX,
            getZ: () => c.worldZ,
            applyPos: (nx, nz) => {
              if (resolveAllStaticForNpc(nx, nz, 0.36, _npcColOut)) {
                nx = _npcColOut.resolvedX;
                nz = _npcColOut.resolvedZ;
              }
              clampPedestrianToSidewalkOrZebra(nx, nz, _pedSafeOut);
              nx = _pedSafeOut[0];
              nz = _pedSafeOut[1];
              c.worldX = nx;
              c.worldZ = nz;
              c.worldY =
                queryResidentialPorchElevation(nx, nz) ??
                queryCitySurface(nx, nz, c.headingYaw).groundY + 0.01;
              fig.group.position.set(nx, c.worldY, nz);
            },
          });
        }
      }
      for (let bayI = 0; bayI < customerCarBays.length; bayI++) {
        const bay = customerCarBays[bayI];
        if (bay.phase !== 'walking_to_venue' && bay.phase !== 'returning_to_car') continue;
        const fig = bay.driverVariants[bay.activeDriverIdx].fig;
        if (!fig.group.visible) continue;
        walkers.push({
          getX: () => bay.worldX,
          getZ: () => bay.worldZ,
          applyPos: (nx, nz) => {
            if (resolveAllStaticForNpc(nx, nz, 0.36, _npcColOut)) {
              nx = _npcColOut.resolvedX;
              nz = _npcColOut.resolvedZ;
            }
            clampPedestrianToSidewalkOrZebra(nx, nz, _pedSafeOut);
            nx = _pedSafeOut[0];
            nz = _pedSafeOut[1];
            bay.worldX = nx;
            bay.worldZ = nz;
            bay.worldY =
              queryResidentialPorchElevation(nx, nz) ??
              queryCitySurface(nx, nz, bay.headingYaw).groundY + 0.01;
            fig.group.position.set(nx, bay.worldY, nz);
          },
        });
      }

      for (let i = 0; i < walkers.length; i++) {
        for (let j = i + 1; j < walkers.length; j++) {
          const ax = walkers[i].getX();
          const az = walkers[i].getZ();
          const bx = walkers[j].getX();
          const bz = walkers[j].getZ();
          let dx = bx - ax;
          let dz = bz - az;
          let dist = Math.hypot(dx, dz);
          if (dist < minSep) {
            if (dist < 0.02) {
              const ang = (i * 1.7 + j * 2.3) % (Math.PI * 2);
              dx = Math.cos(ang);
              dz = Math.sin(ang);
              dist = 1;
            }
            const push = (minSep - dist) * 0.52;
            const nx = dx / dist;
            const nz = dz / dist;
            const nextAx = ax - nx * push;
            const nextAz = az - nz * push;
            const nextBx = bx + nx * push;
            const nextBz = bz + nz * push;
            if (isPointOnAsphalt(ax, az) || !isPointOnAsphalt(nextAx, nextAz)) {
              walkers[i].applyPos(nextAx, nextAz);
            }
            if (isPointOnAsphalt(bx, bz) || !isPointOnAsphalt(nextBx, nextBz)) {
              walkers[j].applyPos(nextBx, nextBz);
            }
          }
        }
      }
    }

    // 6B-2. Active Residential Entrances Life (Residents exiting alone or as pairs, climbing stairs, dialing glowing ДОМОФОН)
    for (let bIdx = 0; bIdx < homeboundBuyers.length; bIdx++) {
      const hb = homeboundBuyers[bIdx];

      if (!hb.active) {
        hb.respawnDelay -= dt;
        if (hb.respawnDelay <= 0) {
          const nearbyPorches = getNearbyResidentialEntrances(playerX, playerZ, 240);
          if (nearbyPorches.length > 0) {
            const homePorch = nearbyPorches[(bIdx + hb.tripCounter) % nearbyPorches.length];
            hb.hasElevatedStairs = homePorch.hasElevatedStairs;

            // Compute courtyard promenade target point ~25-45m outward from building entrance
            const outDirX = Math.sin(homePorch.facingYaw + Math.PI);
            const outDirZ = Math.cos(homePorch.facingYaw + Math.PI);
            const sideDirX = -outDirZ;
            const sideDirZ = outDirX;
            const walkDist = 24.0 + (bIdx % 4) * 6.5;
            const sideShift = ((bIdx % 3) - 1) * 8.5;
            const rawDestX = homePorch.approachWorldX + outDirX * walkDist + sideDirX * sideShift;
            const rawDestZ = homePorch.approachWorldZ + outDirZ * walkDist + sideDirZ * sideShift;
            clampPedestrianToSidewalkOrZebra(rawDestX, rawDestZ, _pedSafeOut);
            const courtyardDestX = _pedSafeOut[0];
            const courtyardDestZ = _pedSafeOut[1];

            if (hb.isExitingHome) {
              // Resident (or pair) exits the 3D подъезд through the door, walks down porch steps, and follows strict sidewalk/zebra route!
              hb.waypoints = [
                [homePorch.porchWorldX, homePorch.porchWorldZ],
                [homePorch.approachWorldX, homePorch.approachWorldZ],
                ...buildCitizenSidewalkRoute(homePorch.approachWorldX, homePorch.approachWorldZ, courtyardDestX, courtyardDestZ),
              ];
              hb.wpIndex = 0;
              hb.worldX = homePorch.doorWorldX;
              hb.worldZ = homePorch.doorWorldZ;
              hb.worldY = hb.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
              hb.intercomTimer = 0;
              hb.enteringDoor = false;
              hb.doorEnterProgress = 0;
              hb.doorClosedTriggered = false;
              hb.targetFacingYaw = homePorch.facingYaw + Math.PI;
              hb.active = true;
              hb.tripCounter++;
            } else {
              // Returning resident follows strict sidewalk/zebra route, climbs porch stairs, dials ДОМОФОН, and enters!
              hb.waypoints = [
                ...buildCitizenSidewalkRoute(courtyardDestX, courtyardDestZ, homePorch.approachWorldX, homePorch.approachWorldZ),
                [homePorch.approachWorldX, homePorch.approachWorldZ],
                [homePorch.porchWorldX, homePorch.porchWorldZ],
                [homePorch.doorWorldX, homePorch.doorWorldZ],
              ];
              hb.wpIndex = 0;
              hb.worldX = courtyardDestX;
              hb.worldZ = courtyardDestZ;
              hb.worldY = SIDEWALK_ELEVATION + 0.02;
              hb.intercomTimer = 0;
              hb.enteringDoor = false;
              hb.doorEnterProgress = 0;
              hb.doorClosedTriggered = false;
              hb.targetFacingYaw = homePorch.facingYaw;
              hb.active = true;
              hb.tripCounter++;
            }
          } else {
            hb.respawnDelay = 1.5;
          }
        }
        hb.fig.group.visible = false;
        if (hb.companionFig) hb.companionFig.group.visible = false;
        continue;
      }

      const dBuyerToPlayer = Math.hypot(hb.worldX - playerX, hb.worldZ - playerZ);
      if (dBuyerToPlayer > 295) {
        // Only recycle if player rode very far away across multiple districts (>295m, well outside visibility!)
        hb.active = false;
        hb.fig.group.visible = false;
        if (hb.companionFig) hb.companionFig.group.visible = false;
        hb.respawnDelay = 1.0;
        continue;
      }

      let isWalkingNow = false;
      const prevHbX = hb.worldX;
      const prevHbZ = hb.worldZ;
      if (hb.enteringDoor) {
        hb.doorEnterProgress += dt * 1.15;
        const doorWp = hb.waypoints[hb.waypoints.length - 1];
        hb.worldX = THREE.MathUtils.lerp(hb.worldX, doorWp[0], Math.min(1, dt * 3.2));
        hb.worldZ = THREE.MathUtils.lerp(hb.worldZ, doorWp[1], Math.min(1, dt * 3.2));
        hb.worldY = hb.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
        hb.headingYaw = hb.targetFacingYaw;
        isWalkingNow = true;
        if (hb.doorEnterProgress >= 0.72 && !hb.doorClosedTriggered) {
          hb.doorClosedTriggered = true;
          onDoorCloser?.(hb.worldX, hb.worldZ);
        }
        if (hb.doorEnterProgress >= 1.0) {
          hb.active = false;
          hb.fig.group.visible = false;
          if (hb.companionFig) hb.companionFig.group.visible = false;
          hb.respawnDelay = 2.6;
          continue;
        }
      } else if (hb.intercomTimer > 0) {
        // Pausing on the подъезд porch steps pressing the glowing ДОМОФОН intercom!
        hb.intercomTimer -= dt;
        hb.headingYaw = hb.targetFacingYaw;
        hb.worldY = hb.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
        if (hb.intercomTimer <= 0) {
          hb.enteringDoor = true;
          hb.doorEnterProgress = 0;
        }
      } else if (hb.wpIndex < hb.waypoints.length) {
        const [tx, tz] = hb.waypoints[hb.wpIndex];
        const dx = tx - hb.worldX;
        const dz = tz - hb.worldZ;
        const distWp = Math.hypot(dx, dz);
        const onPorchLeg = hb.wpIndex >= hb.waypoints.length - 2;

        if (distWp < 0.55) {
          if (!hb.isExitingHome && hb.wpIndex === hb.waypoints.length - 2) {
            // Reached the подъезд porch landing — pause to dial the glowing ДОМОФОН intercom before entering!
            hb.intercomTimer = 1.85;
            hb.wpIndex++;
            onDomofonChime?.(hb.worldX, hb.worldZ);
          } else {
            hb.wpIndex++;
            if (hb.isExitingHome && hb.wpIndex === 1 && !hb.doorClosedTriggered) {
              hb.doorClosedTriggered = true;
              onDoorCloser?.(hb.worldX, hb.worldZ);
            }
            if (hb.isExitingHome && hb.wpIndex >= hb.waypoints.length) {
              hb.active = false;
              hb.fig.group.visible = false;
              if (hb.companionFig) hb.companionFig.group.visible = false;
              hb.respawnDelay = 2.4;
              continue;
            }
          }
        } else {
          const dirX = dx / distWp;
          const dirZ = dz / distWp;
          const hbWasOnAsphalt = !onPorchLeg && isPointOnAsphalt(hb.worldX, hb.worldZ);
          const hbSpeed = hbWasOnAsphalt ? Math.max(hb.walkSpeed, PED_CROSSWALK_SPEED_MPS) : hb.walkSpeed;
          let stepX = hb.worldX + dirX * hbSpeed * dt;
          let stepZ = hb.worldZ + dirZ * hbSpeed * dt;

          // Proactive step-aside if player's motorcycle rides near the pedestrian (NEVER push off sidewalk!)
          if (dBuyerToPlayer > 0.05 && dBuyerToPlayer < 5.2 && !onPorchLeg) {
            const awayX = (stepX - playerX) / dBuyerToPlayer;
            const awayZ = (stepZ - playerZ) / dBuyerToPlayer;
            const sideShift = (5.2 - dBuyerToPlayer) * 0.52 * dt * 3.2;
            const candX = stepX + awayX * sideShift;
            const candZ = stepZ + awayZ * sideShift;
            if (hbWasOnAsphalt || !isPointOnAsphalt(candX, candZ)) {
              stepX = candX;
              stepZ = candZ;
            }
          }

          // Smoothly skirt around any building walls, kiosks, or parked cars along courtyard route
          if (!onPorchLeg && dBuyerToPlayer < 120) {
            const col = resolveCityVenueCollisions(stepX, stepZ, 0.4);
            if (col.hit) {
              stepX = col.resolvedX + col.normalX * 0.08;
              stepZ = col.resolvedZ + col.normalZ * 0.08;
            }
          }
          if (!onPorchLeg) {
            clampPedestrianToSidewalkOrZebra(stepX, stepZ, _pedSafeOut);
            stepX = _pedSafeOut[0];
            stepZ = _pedSafeOut[1];
            if (!hbWasOnAsphalt && !canEnterCrosswalkNow(hb.worldX, hb.worldZ, stepX, stepZ, elapsedSec)) {
              stepX = hb.worldX;
              stepZ = hb.worldZ;
            }
          }

          hb.worldX = stepX;
          hb.worldZ = stepZ;

          // Smooth progressive elevation while stepping on stairs
          if (hb.hasElevatedStairs) {
            if (hb.isExitingHome) {
              if (hb.wpIndex === 0) hb.worldY = SIDEWALK_ELEVATION + 0.94;
              else if (hb.wpIndex === 1) hb.worldY = SIDEWALK_ELEVATION + 0.02 + Math.min(1, distWp / 2.8) * 0.92;
              else hb.worldY = SIDEWALK_ELEVATION + 0.02;
            } else {
              if (hb.wpIndex >= hb.waypoints.length - 2) hb.worldY = SIDEWALK_ELEVATION + 0.94;
              else if (hb.wpIndex === hb.waypoints.length - 3) hb.worldY = SIDEWALK_ELEVATION + 0.02 + (1 - Math.min(1, distWp / 2.8)) * 0.92;
              else hb.worldY = SIDEWALK_ELEVATION + 0.02;
            }
          } else {
            hb.worldY = onPorchLeg ? SIDEWALK_ELEVATION + 0.16 : SIDEWALK_ELEVATION + 0.02;
          }

          hb.headingYaw = Math.atan2(dirX, dirZ);
          isWalkingNow = true;
        }
      }

      const hbFade = smoothWindowFade(dBuyerToPlayer, PED_FULL_DIST, PED_VISIBLE_DIST);
      const doorScale = hb.enteringDoor ? Math.max(0.01, 1 - hb.doorEnterProgress) : 1.0;
      const finalHbScale = hbFade * doorScale * hb.fig.baseScale;
      hb.fig.group.visible = finalHbScale > 0.04;

      if (hb.companionFig) {
        hb.companionFig.group.visible = hb.fig.group.visible;
      }

      if (hb.fig.group.visible) {
        if (!hb.enteringDoor && hb.intercomTimer <= 0) {
          clampPedestrianToSidewalkOrZebra(hb.worldX, hb.worldZ, _pedSafeOut);
          hb.worldX = _pedSafeOut[0];
          hb.worldZ = _pedSafeOut[1];
        }
        if (!hb.enteringDoor) {
          recordHumanCollider(hb.worldX, hb.worldZ, playerX, playerZ, 0.36);
        }
        hb.fig.group.position.set(hb.worldX, hb.worldY, hb.worldZ);
        hb.fig.group.rotation.y = hb.headingYaw;
        hb.fig.group.scale.setScalar(finalHbScale);

        // Companion side-by-side positioning (offset 0.52m laterally, strictly clamped off roadways)
        if (hb.companionFig && hb.isPair) {
          const sideLatX = -Math.sin(hb.headingYaw) * 0.52;
          const sideLatZ = Math.cos(hb.headingYaw) * 0.52;
          let compX = hb.worldX + sideLatX;
          let compZ = hb.worldZ + sideLatZ;
          if (!hb.enteringDoor && hb.intercomTimer <= 0) {
            clampPedestrianToSidewalkOrZebra(compX, compZ, _pedSafeOut);
            compX = _pedSafeOut[0];
            compZ = _pedSafeOut[1];
          }
          hb.companionFig.group.position.set(compX, hb.worldY, compZ);
          hb.companionFig.group.rotation.y = hb.headingYaw;
          hb.companionFig.group.scale.setScalar(finalHbScale);
        }

        const hbActualSpd =
          dt > 1e-4 ? Math.hypot(hb.worldX - prevHbX, hb.worldZ - prevHbZ) / dt : 0;
        if (hbActualSpd < MIN_WALK_ACTUAL_SPEED_MPS) {
          isWalkingNow = false;
        }
        if (isWalkingNow) {
          hb.stridePhase += dt * hb.walkSpeed * 4.8;
          const sw = Math.sin(hb.stridePhase) * 0.42;
          applyAnatomicalWalkLegs(hb.fig, hb.stridePhase, 0.42, 0.68);
          hb.fig.leftArm.rotation.x = hb.fig.restLeftArmX + sw * 0.16;

          // Natural gesture while strolling
          const biteWave = Math.max(0, Math.sin(elapsedSec * 0.95 + bIdx * 2.1) - 0.55) / 0.45;
          hb.fig.rightArm.rotation.x = hb.fig.restRightArmX - biteWave * 0.52;
          hb.fig.rightForearm.rotation.x = hb.fig.restRightForearmX - biteWave * 0.38;

          if (hb.companionFig && hb.isPair) {
            const compPhase = hb.stridePhase + 0.35;
            const swComp = Math.sin(compPhase) * 0.42;
            applyAnatomicalWalkLegs(hb.companionFig, compPhase, 0.42, 0.68);
            hb.companionFig.leftArm.rotation.x = hb.companionFig.restLeftArmX + swComp * 0.16;
            hb.companionFig.rightArm.rotation.x = hb.companionFig.restRightArmX - swComp * 0.16;
          }
        } else {
          // Pressing ДОМОФОН intercom keypad on the подъезд doorframe!
          applyAnatomicalStandLegs(hb.fig);
          hb.fig.rightArm.rotation.x = -1.45 + Math.sin(elapsedSec * 5.0) * 0.1;
          hb.fig.rightArm.rotation.z = 0.22;
          hb.fig.headGroup.rotation.x = -0.15;

          if (hb.companionFig && hb.isPair) {
            applyAnatomicalStandLegs(hb.companionFig);
            hb.companionFig.headGroup.rotation.y = -0.22; // glancing at partner dialing intercom
          }
        }
      }
    }

    // 6B-3. Live Animated 3D Amusement Park Rides («Луна-Парк»: Ferris Wheel, Carousel, Bumper Cars & Cotton Candy!)
    if (
      Number.isNaN(lastParkQueryX) ||
      Math.hypot(playerX - lastParkQueryX, playerZ - lastParkQueryZ) > 26
    ) {
      lastParkQueryX = playerX;
      lastParkQueryZ = playerZ;
      cachedParkAnchors = getNearbyAmusementParkAnchors(playerX, playerZ, 255);
    }
    for (let pIdx = 0; pIdx < amusementParkSlots.length; pIdx++) {
      const pSlot = amusementParkSlots[pIdx];
      if (pIdx >= cachedParkAnchors.length) {
        pSlot.assignedKey = '';
        pSlot.root.visible = false;
        continue;
      }
      const pAnc = cachedParkAnchors[pIdx];
      const dPark = Math.hypot(pAnc.plotOriginX - playerX, pAnc.plotOriginZ - playerZ);
      const pFade = smoothWindowFade(dPark, 220, 255);
      pSlot.root.visible = pFade > 0.02;
      if (!pSlot.root.visible) continue;

      pSlot.assignedKey = pAnc.key;
      pSlot.root.position.set(pAnc.plotOriginX, SIDEWALK_ELEVATION, pAnc.plotOriginZ);
      pSlot.root.rotation.set(0, pAnc.rotY, 0);
      pSlot.root.scale.setScalar(pFade);

      // 1. Rotate Giant 3D Ferris Wheel + counter-rotate all 10 gondolas so cabins stay 100% upright!
      const wheelAng = elapsedSec * 0.32 + pIdx * 1.2;
      pSlot.ferrisWheelGroup.rotation.z = wheelAng;
      for (let g = 0; g < pSlot.gondolaPivots.length; g++) {
        pSlot.gondolaPivots[g].rotation.z = -wheelAng;
      }

      // 2. Spin 3D Carousel + bob all 8 mounts smoothly up and down!
      pSlot.carouselGroup.rotation.y = elapsedSec * 0.78 + pIdx;
      for (let m = 0; m < pSlot.carouselMounts.length; m++) {
        pSlot.carouselMounts[m].position.y = 1.05 + Math.sin(elapsedSec * 2.9 + m * 0.85) * 0.28;
      }

      // 3. Glide 4 3D Автодром Bumper Cars inside the covered neon pavilion (lx in [3.8..13.4], lz in [-7.8..+0.2])!
      for (let b = 0; b < pSlot.bumperCars.length; b++) {
        const bc = pSlot.bumperCars[b];
        const bt = elapsedSec * (0.85 + b * 0.11) + b * 1.65;
        const freqX = b % 2 === 0 ? 1.0 : 1.5;
        const freqZ = b % 2 === 0 ? 1.5 : 1.0;
        const bx = 8.6 + Math.sin(bt * freqX) * 4.1;
        const bz = -3.8 + Math.cos(bt * freqZ) * 3.4;
        const vx = Math.cos(bt * freqX) * freqX * 4.1;
        const vz = -Math.sin(bt * freqZ) * freqZ * 3.4;
        bc.position.set(bx, 0.36, bz);
        bc.rotation.y = Math.atan2(vx, vz);
      }

      // 4. Cotton Candy Kiosk vendor & strolling named visitors (Валерия и Тимофей Захаровы) + register in close-range humanColliders!
      if (pSlot.visitorFigs[0]) {
        pSlot.visitorFigs[0].rightArm.rotation.x = -0.58 + Math.sin(elapsedSec * 4.2) * 0.22;
      }
      if (pSlot.visitorFigs[1] && pSlot.visitorFigs[2]) {
        const mom = pSlot.visitorFigs[1];
        const kid = pSlot.visitorFigs[2];
        const lCyc = ((elapsedSec * 0.032 + pIdx * 0.37) % 1 + 1) % 1;
        let mx = 10.2;
        let mz = 13.5;
        let mYaw = Math.PI;
        let mWalking = false;

        if (lCyc < 0.16) {
          mx = 10.2;
          mz = 13.5;
          mYaw = Math.PI;
        } else if (lCyc < 0.32) {
          const u = (lCyc - 0.16) / 0.16;
          mx = THREE.MathUtils.lerp(10.2, 5.2, u);
          mz = THREE.MathUtils.lerp(13.5, 2.2, u);
          mYaw = Math.atan2(-5.0, -11.3);
          mWalking = true;
        } else if (lCyc < 0.48) {
          mx = 5.2;
          mz = 2.2;
          mYaw = Math.PI;
        } else if (lCyc < 0.62) {
          const u = (lCyc - 0.48) / 0.14;
          mx = THREE.MathUtils.lerp(5.2, -3.2, u);
          mz = THREE.MathUtils.lerp(2.2, 2.4, u);
          mYaw = Math.atan2(-8.4, 0.2);
          mWalking = true;
        } else if (lCyc < 0.76) {
          mx = -3.2;
          mz = 2.4;
          mYaw = Math.atan2(-6.4, -8.2);
        } else if (lCyc < 0.86) {
          const u = (lCyc - 0.76) / 0.1;
          mx = THREE.MathUtils.lerp(-3.2, -3.8, u);
          mz = THREE.MathUtils.lerp(2.4, 8.8, u);
          mYaw = Math.atan2(-0.6, 6.4);
          mWalking = true;
        } else if (lCyc < 0.92) {
          mx = -3.8;
          mz = 8.8;
          mYaw = -Math.PI * 0.5;
        } else {
          const u = (lCyc - 0.92) / 0.08;
          mx = THREE.MathUtils.lerp(-3.8, 10.2, u);
          mz = THREE.MathUtils.lerp(8.8, 13.5, u);
          mYaw = Math.atan2(14.0, 4.7);
          mWalking = true;
        }

        mom.group.position.set(mx, 0.04, mz);
        mom.group.rotation.y = dampAngle(mom.group.rotation.y, mYaw, 7.5, dt);
        const sideX = Math.cos(mom.group.rotation.y) * 0.68;
        const sideZ = -Math.sin(mom.group.rotation.y) * 0.68;
        kid.group.position.set(mx + sideX, 0.04, mz + sideZ);
        kid.group.rotation.y = mom.group.rotation.y;

        if (mWalking) {
          applyAnatomicalWalkLegs(mom, elapsedSec * 5.8, 0.36, 0.64);
          applyAnatomicalWalkLegs(kid, elapsedSec * 5.8, 0.39, 0.66);
        } else {
          applyAnatomicalStandLegs(mom);
          applyAnatomicalStandLegs(kid);
        }
        mom.headGroup.rotation.x = mWalking ? 0.02 : -0.14;
        kid.headGroup.rotation.x = mWalking ? 0.02 : -0.22;
      }
      if (dPark < 38) {
        for (let v = 0; v < pSlot.visitorFigs.length; v++) {
          const vf = pSlot.visitorFigs[v].group;
          const vWx = pAnc.plotOriginX + vf.position.x * pAnc.cosR + vf.position.z * pAnc.sinR;
          const vWz = pAnc.plotOriginZ - vf.position.x * pAnc.sinR + vf.position.z * pAnc.cosR;
          recordHumanCollider(vWx, vWz, playerX, playerZ, 0.38);
        }
      }
    }

    // 6B-4. Aquapark & Pool Promenade Named Lifeguard + Guests (bz === CANAL_BLOCK_Z)
    {
      const playerBx = Math.round(playerX / CITY_BLOCK_PITCH - 0.5);
      const canalCenterZ = (CANAL_BLOCK_Z + 0.5) * CITY_BLOCK_PITCH;
      const distZ = Math.abs(playerZ - canalCenterZ);
      const candBxs: number[] = distZ < 245 ? [playerBx, playerBx - 1, playerBx + 1] : [];
      candBxs.sort((a, b) => Math.abs((a + 0.5) * CITY_BLOCK_PITCH - playerX) - Math.abs((b + 0.5) * CITY_BLOCK_PITCH - playerX));

      for (let sIdx = 0; sIdx < aquaparkPromenadeSlots.length; sIdx++) {
        const aq = aquaparkPromenadeSlots[sIdx];
        const targetBx = candBxs[sIdx];
        if (targetBx === undefined) {
          aq.active = false;
          aq.assignedBx = Number.NaN;
          aq.root.visible = false;
          continue;
        }
        const blockWx = (targetBx + 0.5) * CITY_BLOCK_PITCH;
        const dAq = Math.hypot(blockWx - playerX, canalCenterZ - playerZ);
        if (dAq > 235) {
          aq.active = false;
          aq.root.visible = false;
          continue;
        }

        aq.active = true;
        aq.assignedBx = targetBx;
        aq.root.visible = true;
        aq.root.position.set(blockWx, 0, canalCenterZ);

        // 0: Lifeguard Илья Береговой patrolling North Promenade (lz = -85.4, outside -83.85 rail)
        const lg = aq.figs[0];
        if (lg) {
          const cyc = ((elapsedSec * 0.048 + sIdx * 0.31) % 1 + 1) % 1;
          let lx = -12;
          const lz = -85.4;
          let yaw = Math.PI * 0.5;
          let walking = false;
          if (cyc < 0.28) {
            const u = cyc / 0.28;
            lx = THREE.MathUtils.lerp(-12, 18, u);
            yaw = Math.PI * 0.5;
            walking = true;
          } else if (cyc < 0.52) {
            lx = 18;
            yaw = 0; // Looking South toward pool water
          } else if (cyc < 0.68) {
            const u = (cyc - 0.52) / 0.16;
            lx = THREE.MathUtils.lerp(18, 30, u);
            yaw = Math.PI * 0.5;
            walking = true;
          } else if (cyc < 0.82) {
            lx = 30;
            yaw = 0;
          } else {
            const u = (cyc - 0.82) / 0.18;
            lx = THREE.MathUtils.lerp(30, -12, u);
            yaw = -Math.PI * 0.5;
            walking = true;
          }
          lg.group.position.set(lx, 0.15, lz);
          lg.group.rotation.y = dampAngle(lg.group.rotation.y, yaw, 8.0, dt);
          const sw = walking ? Math.sin(elapsedSec * 5.2) * 0.34 : 0;
          if (walking) {
            applyAnatomicalWalkLegs(lg, elapsedSec * 5.2, 0.34, 0.64);
          } else {
            applyAnatomicalStandLegs(lg);
          }
          lg.headGroup.rotation.y = walking ? 0 : Math.sin(elapsedSec * 1.1) * 0.45;
          lg.rightArm.rotation.x = walking ? lg.restRightArmX - sw * 0.18 : -1.05;
        }

        // 1: Guest Альбина Романова strolling South Promenade between loungers & twin slides (lz = 92.2)
        const gs = aq.figs[1];
        if (gs) {
          const cyc = ((elapsedSec * 0.036 + sIdx * 0.41) % 1 + 1) % 1;
          let gx = -50;
          const gz = 92.2;
          let yaw = Math.PI * 0.5;
          let walking = false;
          if (cyc < 0.38) {
            const u = cyc / 0.38;
            gx = THREE.MathUtils.lerp(-50, 52, u);
            yaw = Math.PI * 0.5;
            walking = true;
          } else if (cyc < 0.56) {
            gx = 52;
            yaw = Math.PI; // Admiring twin water slides
          } else if (cyc < 0.88) {
            const u = (cyc - 0.56) / 0.32;
            gx = THREE.MathUtils.lerp(52, -50, u);
            yaw = -Math.PI * 0.5;
            walking = true;
          } else {
            gx = -50;
            yaw = Math.PI; // Near loungers & parasols
          }
          gs.group.position.set(gx, 0.15, gz);
          gs.group.rotation.y = dampAngle(gs.group.rotation.y, yaw, 8.0, dt);
          if (walking) {
            applyAnatomicalWalkLegs(gs, elapsedSec * 5.0, 0.34, 0.64);
          } else {
            applyAnatomicalStandLegs(gs);
          }
          gs.rightArm.rotation.x = walking ? -0.45 : -0.78 - Math.max(0, Math.sin(elapsedSec * 1.4)) * 0.38;
        }

        // 2: Guest Марк Литвинов walking between South Promenade and Timber Sun-Pier (-38.8, 63.5..85.4)
        const gp = aq.figs[2];
        if (gp) {
          const cyc = ((elapsedSec * 0.044 + sIdx * 0.53) % 1 + 1) % 1;
          let px = -38.8;
          let pz = 85.4;
          let yaw = Math.PI;
          let walking = false;
          if (cyc < 0.34) {
            const u = cyc / 0.34;
            px = THREE.MathUtils.lerp(-42.5, -38.8, Math.min(1, u * 3));
            pz = THREE.MathUtils.lerp(85.4, 63.5, u);
            yaw = Math.PI;
            walking = true;
          } else if (cyc < 0.58) {
            px = -38.8;
            pz = 63.5;
            yaw = Math.PI; // Taking photo on pier edge over recessed pool
          } else if (cyc < 0.88) {
            const u = (cyc - 0.58) / 0.3;
            px = THREE.MathUtils.lerp(-38.8, -42.5, Math.max(0, (u - 0.65) / 0.35));
            pz = THREE.MathUtils.lerp(63.5, 85.4, u);
            yaw = 0;
            walking = true;
          } else {
            px = -42.5;
            pz = 85.4;
            yaw = Math.PI * 0.75;
          }
          const py = (pz < 82.8 ? 0.26 : 0.14) + 0.012;
          gp.group.position.set(px, py, pz);
          gp.group.rotation.y = dampAngle(gp.group.rotation.y, yaw, 8.0, dt);
          const sw = walking ? Math.sin(elapsedSec * 5.2) * 0.34 : 0;
          if (walking) {
            applyAnatomicalWalkLegs(gp, elapsedSec * 5.2, 0.34, 0.64);
          } else {
            applyAnatomicalStandLegs(gp);
          }
          gp.rightArm.rotation.x = walking ? gp.restRightArmX - sw * 0.2 : -1.35;
        }
      }
    }

    // 6C. Overhead Sky Flocks of 3D Pigeons Wheeling & Flapping Gracefully above City Blocks!
    {
      const baseBx = Math.round(playerX / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH;
      const baseBz = Math.round(playerZ / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH;
      for (let f = 0; f < skyFlocks.length; f++) {
        const fl = skyFlocks[f];
        const cx = baseBx + fl.blockOffX;
        const cz = baseBz + fl.blockOffZ;
        const ang = elapsedSec * fl.angSpeed + fl.phase;
        const fx = cx + Math.cos(ang) * fl.radius;
        const fz = cz + Math.sin(ang) * fl.radius;
        const fy = fl.altY + Math.sin(elapsedSec * 0.9 + f * 1.7) * 1.4;
        const dFlock = Math.hypot(fx - playerX, fz - playerZ);
        const fFade = smoothWindowFade(dFlock, 210, 260);
        fl.group.visible = fFade > 0.02;
        if (!fl.group.visible) continue;

        const tx = -Math.sin(ang) * Math.sign(fl.angSpeed);
        const tz = Math.cos(ang) * Math.sign(fl.angSpeed);
        fl.group.position.set(fx, fy, fz);
        fl.group.rotation.set(0, Math.atan2(tx, tz), -Math.sign(fl.angSpeed) * 0.24);
        fl.group.scale.setScalar(fFade);

        if (dFlock < 215) {
          // Alternate active wingbeats with smooth soaring glides!
          const glideWave = Math.sin(elapsedSec * 1.1 + f * 2.1);
          const flapping = glideWave > -0.25;
          for (let b = 0; b < fl.birds.length; b++) {
            const bird = fl.birds[b];
            const flapAng = flapping
              ? Math.sin(elapsedSec * 11.5 + bird.seedOffset) * 0.68
              : 0.12 + Math.sin(elapsedSec * 2.2 + b) * 0.05;
            bird.leftWing.rotation.z = flapAng;
            bird.rightWing.rotation.z = -flapAng;
          }
        }
      }
    }

    // 7. Moving Trolleybus-Scale 3D City Trams with Numbered LED Route Boards & Terminal Turnarounds!
    for (let i = 0; i < tramVehicles.length; i++) {
      const tram = tramVehicles[i];
      tram.nearMissCooldown = Math.max(0, tram.nearMissCooldown - dt);

      if (tram.turnaroundTimer > 0) {
        tram.turnaroundTimer = Math.max(0, tram.turnaroundTimer - dt);
        tram.speed = 0;
        if (!tram.isBraking) {
          tram.isBraking = true;
          tram.car3d.setBrakeLights(true);
        }
        // First 2.6s: dwell at terminal platform; final 2.0s: smooth 180° turnaround onto return track!
        const rotProgress =
          tram.turnaroundTimer < 2.0 ? (2.0 - tram.turnaroundTimer) / 2.0 : 0;
        const smoothRot = rotProgress * rotProgress * (3 - 2 * rotProgress);
        const curYaw = tram.turnaroundStartYaw + smoothRot * Math.PI;
        const railShift = 1.8 * (1 - 2 * smoothRot);
        if (tram.axis === 'ns') {
          const ev = evalNsRoadAtZ(tram.gridLine, tram.alongCoord);
          const origSide = tram.travelSign < 0 ? 1 : -1;
          tram.worldX = ev.centerX + origSide * railShift;
          tram.worldZ = tram.alongCoord;
        } else {
          const ev = evalEwRoadAtX(tram.gridLine, tram.alongCoord);
          const origSide = tram.travelSign > 0 ? 1 : -1;
          tram.worldX = tram.alongCoord;
          tram.worldZ = ev.centerZ + origSide * railShift;
        }
        tram.headingYaw = curYaw;

        if (tram.turnaroundTimer <= 0) {
          tram.travelSign = (tram.travelSign * -1) as -1 | 1;
          tram.alongCoord += tram.travelSign * 6.5;
        }

        const dTramTurn = Math.hypot(tram.worldX - playerX, tram.worldZ - playerZ);
        const tFade = smoothWindowFade(dTramTurn, 485, 525);
        tram.group.visible = tFade > 0.02;
        if (tram.group.visible) {
          tram.group.position.set(tram.worldX, 0.01, tram.worldZ);
          tram.group.rotation.set(0, tram.headingYaw, 0);
          tram.group.scale.setScalar(tram.baseScale * tFade);
        }
        continue;
      }

      // Check route Terminal Station turnaround bounds!
      const tramRoute = getTransitRouteById(tram.transitRouteId);
      if (tramRoute) {
        const tBounds = getRouteTerminalBounds(
          tramRoute,
          tram.axis,
          tram.gridLine,
          tram.alongCoord
        );
        const distToTerminal =
          tram.travelSign > 0
            ? tBounds.maxAlong - tram.alongCoord
            : tram.alongCoord - tBounds.minAlong;
        if (distToTerminal <= 2.5) {
          tram.turnaroundTimer = 4.6;
          tram.turnaroundStartYaw = tram.headingYaw;
          tram.speed = 0;
          continue;
        }
      }

      // Obey intersection traffic lights + dwell smoothly at dedicated 520m-spaced Tram Stops!
      const nextGrid =
        tram.travelSign > 0
          ? Math.ceil((tram.alongCoord + 21) / CITY_BLOCK_PITCH)
          : Math.floor((tram.alongCoord - 21) / CITY_BLOCK_PITCH);
      const stopLineCoord = nextGrid * CITY_BLOCK_PITCH - tram.travelSign * 22.0;
      const distToStop = (stopLineCoord - tram.alongCoord) * tram.travelSign;
      const interIx = tram.axis === 'ns' ? tram.gridLine : nextGrid;
      const interIz = tram.axis === 'ns' ? nextGrid : tram.gridLine;
      const sig = getIntersectionLightState(interIx, interIz, tram.axis, elapsedSec);

      let targetTramKmh = 42;
      if (distToStop > 0.4 && distToStop < 42 && (sig === 'red' || sig === 'yellow')) {
        targetTramKmh = distToStop < 4.5 ? 0 : Math.min(42, distToStop * 1.85);
      }

      // Decelerate smoothly when approaching assigned route Terminal Station
      if (tramRoute) {
        const tBounds = getRouteTerminalBounds(
          tramRoute,
          tram.axis,
          tram.gridLine,
          tram.alongCoord
        );
        const distToTerminal =
          tram.travelSign > 0
            ? tBounds.maxAlong - tram.alongCoord
            : tram.alongCoord - tBounds.minAlong;
        if (distToTerminal < 38) {
          const termSpd = Math.max(8, distToTerminal * 1.15);
          if (termSpd < targetTramKmh) targetTramKmh = termSpd;
        }
      }

      // Smooth passenger boarding pause at dedicated Tram Stops (tramStopZones)
      for (let tIdx = 0; tIdx < tramStopZones.length; tIdx++) {
        const tzZone = tramStopZones[tIdx];
        if (
          tzZone.active &&
          tzZone.axis === tram.axis &&
          tzZone.gridLine === tram.gridLine &&
          tzZone.travelSign === tram.travelSign
        ) {
          const dPlatform = (tzZone.alongCoord - tram.alongCoord) * tram.travelSign;
          if (dPlatform > -4 && dPlatform < 34) {
            const dwell = (elapsedSec + i * 6.3) % 28;
            if (dwell < 8.0) {
              const stopSpd = dPlatform < 3.5 ? 0 : Math.max(10, dPlatform * 1.25);
              if (stopSpd < targetTramKmh) targetTramKmh = stopSpd;
            }
            break;
          }
        }
      }

      // Prevent trams on the same track from catching up to each other
      for (let j = 0; j < tramVehicles.length; j++) {
        if (i === j) continue;
        const other = tramVehicles[j];
        if (
          other.axis === tram.axis &&
          other.gridLine === tram.gridLine &&
          other.travelSign === tram.travelSign
        ) {
          const gap = (other.alongCoord - tram.alongCoord) * tram.travelSign - 12.5;
          if (gap > 0 && gap < 28) {
            const follow = gap < 4 ? 0 : Math.min(other.speed, gap * 2.2);
            if (follow < targetTramKmh) targetTramKmh = follow;
          }
        }
      }

      // Yield smoothly to any cross-street or turning automobile inside an intersection ahead (0% tram-car overlap!)
      if (trafficObstacles && trafficObstacles.length > 0) {
        const tFwdX = Math.sin(tram.headingYaw);
        const tFwdZ = Math.cos(tram.headingYaw);
        const tRightX = Math.cos(tram.headingYaw);
        const tRightZ = -Math.sin(tram.headingYaw);
        for (let k = 0; k < trafficObstacles.length; k++) {
          const obs = trafficObstacles[k];
          if (obs.servicePhase === 'docked') continue;
          const odx = obs.worldX - tram.worldX;
          const odz = obs.worldZ - tram.worldZ;
          if (Math.abs(odx) > 30 || Math.abs(odz) > 30) continue;
          const lon = odx * tFwdX + odz * tFwdZ;
          if (lon <= 0) continue;
          const lat = Math.abs(odx * tRightX + odz * tRightZ);
          const safeLat = tram.halfWidth + Math.max(obs.halfWidth, obs.halfLength * 0.55) + 0.75;
          if (lat < safeLat) {
            const gap = lon - (tram.halfLength + Math.max(obs.halfLength, obs.halfWidth));
            if (gap < 16) {
              const safeTramSpd = gap < 3.8 ? 0 : Math.min(obs.speed, gap * 2.3);
              if (safeTramSpd < targetTramKmh) targetTramKmh = safeTramSpd;
            }
          }
        }
      }

      tram.speed = THREE.MathUtils.damp(tram.speed, targetTramKmh, 5.2, dt);
      tram.alongCoord += tram.travelSign * (tram.speed / 3.6) * dt;

      const brakingNow = targetTramKmh < tram.speed - 2.4 || tram.speed < 4.0;
      if (tram.isBraking !== brakingNow) {
        tram.isBraking = brakingNow;
        tram.car3d.setBrakeLights(brakingNow);
      }

      const railLaneOffset = 1.8;
      if (tram.axis === 'ns') {
        const ev = evalNsRoadAtZ(tram.gridLine, tram.alongCoord);
        const s = tram.travelSign;
        const inv = 1 / Math.hypot(ev.dxdz, 1);
        const tx = ev.dxdz * s * inv;
        const tz = s * inv;
        const rx = -tz;
        tram.worldX = ev.centerX + rx * railLaneOffset;
        tram.worldZ = tram.alongCoord;
        tram.headingYaw = Math.atan2(tx, tz);
      } else {
        const ev = evalEwRoadAtX(tram.gridLine, tram.alongCoord);
        const s = tram.travelSign;
        const inv = 1 / Math.hypot(1, ev.dzdx);
        const tx = s * inv;
        const tz = ev.dzdx * s * inv;
        const rz = tx;
        tram.worldX = tram.alongCoord;
        tram.worldZ = ev.centerZ + rz * railLaneOffset;
        tram.headingYaw = Math.atan2(tx, tz);
      }

      const dTram = Math.hypot(tram.worldX - playerX, tram.worldZ - playerZ);
      if (dTram > 635) {
        respawnTramInCity(tram, i, playerX, playerZ, false, _playerHeadingYaw);
        tram.group.visible = false;
        continue;
      }

      const tramFade = smoothWindowFade(dTram, 485, 525);
      tram.group.visible = tramFade > 0.02;
      if (tram.group.visible) {
        tram.group.position.set(tram.worldX, 0.01, tram.worldZ);
        tram.group.rotation.set(0, tram.headingYaw, 0);
        const targetTramScale = tram.baseScale * tramFade;
        if (Math.abs(tram.group.scale.x - targetTramScale) > 0.015) {
          tram.group.scale.setScalar(targetTramScale);
        }
        if (dTram < 135) {
          tram.car3d.updateVisuals({
            forwardSpeed: tram.speed / 3.6,
            steerAngle: 0,
            pitch: brakingNow && tram.speed > 6 ? 0.009 : 0,
            roll: 0,
            nitroActive: false,
            shieldActive: false,
            dt,
          });
        }
      }
    }

    // 8. Interactive 3D Pizza Waiter Pickup & Residential Client Drop-off Cutscene + Live Entrance Doors
    pooledSpeechAnchor.active = false;
    let activePizzaDoorOpenTarget = false;
    let hideActorBehindClosingDoor = false;

    if (pizzaSceneState.active && activeActorFig) {
      const ps = pizzaSceneState;
      const fig = activeActorFig;
      let isWalkingNow = false;
      let extendArms = false;
      let waveHand = false;
      let dialDomofon = false;
      const actorScale = fig.baseScale;

      const moveActorToward = (tx: number, tz: number, speedMps: number): boolean => {
        const dx = tx - ps.worldX;
        const dz = tz - ps.worldZ;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.2) {
          ps.worldX = tx;
          ps.worldZ = tz;
          return true;
        }
        const inv = 1 / dist;
        const step = Math.min(dist, speedMps * dt);
        ps.worldX += dx * inv * step;
        ps.worldZ += dz * inv * step;
        ps.headingYaw = Math.atan2(dx * inv, dz * inv);
        isWalkingNow = true;
        return dist <= 0.22;
      };

      ps.phaseElapsedSec += dt;
      if (ps.mode === 'waiter') {
        const distDoor = Math.hypot(ps.doorWorldX - ps.worldX, ps.doorWorldZ - ps.worldZ);
        if (ps.subPhase === 'waiter_door_open') {
          ps.phaseTimer -= dt;
          ps.carryingPackage = true;
          ps.worldY = SIDEWALK_ELEVATION + 0.02;
          ps.headingYaw = ps.entranceFacingYaw;
          activePizzaDoorOpenTarget = true;
          if (ps.phaseTimer <= 0) {
            ps.subPhase = 'waiter_exit';
            ps.phaseElapsedSec = 0;
          }
        } else if (ps.subPhase === 'waiter_exit') {
          ps.carryingPackage = true;
          ps.worldY = SIDEWALK_ELEVATION + 0.02;
          activePizzaDoorOpenTarget = distDoor < 2.6;
          const arrived = moveActorToward(ps.curbTargetX, ps.curbTargetZ, 1.44);
          if (arrived || ps.phaseElapsedSec >= 6.0) {
            ps.worldX = ps.curbTargetX;
            ps.worldZ = ps.curbTargetZ;
            ps.subPhase = 'waiter_handoff';
            ps.phaseTimer = 1.65;
            ps.phaseElapsedSec = 0;
            ps.headingYaw = Math.atan2(playerX - ps.worldX, playerZ - ps.worldZ);
            if (!ps.handoffFired) {
              ps.handoffFired = true;
              ps.onHandoff?.();
            }
          }
        } else if (ps.subPhase === 'waiter_handoff') {
          ps.phaseTimer -= dt;
          ps.headingYaw = Math.atan2(playerX - ps.worldX, playerZ - ps.worldZ);
          extendArms = true;
          ps.carryingPackage = ps.phaseTimer > 0.72;
          if (ps.phaseTimer <= 0) {
            ps.carryingPackage = false;
            ps.subPhase = 'waiter_return';
            ps.phaseElapsedSec = 0;
            if (!ps.finishFired) {
              ps.finishFired = true;
              ps.onFinished?.();
            }
          }
        } else if (ps.subPhase === 'waiter_return') {
          ps.carryingPackage = false;
          ps.worldY = SIDEWALK_ELEVATION + 0.02;
          activePizzaDoorOpenTarget = distDoor < 3.4;
          const backIn = moveActorToward(ps.insideWorldX, ps.insideWorldZ, 1.48);
          if (backIn || ps.phaseElapsedSec >= 6.0) {
            ps.subPhase = 'waiter_door_close';
            ps.phaseTimer = 0.42;
            ps.phaseElapsedSec = 0;
          }
        } else if (ps.subPhase === 'waiter_door_close') {
          ps.phaseTimer -= dt;
          ps.carryingPackage = false;
          hideActorBehindClosingDoor = ps.phaseTimer < 0.25;
          activePizzaDoorOpenTarget = false;
          if (ps.phaseTimer <= 0) {
            cancelPizzaScene(false);
          }
        }
      } else {
        // Residential подъезд cutscene: steel door swings open -> resident walks out -> delivers -> dials ДОМОФОН -> door swings open -> walks back inside!
        const distDoor = Math.hypot(ps.doorWorldX - ps.worldX, ps.doorWorldZ - ps.worldZ);
        if (ps.subPhase === 'resident_door_open') {
          ps.phaseTimer -= dt;
          ps.carryingPackage = false;
          ps.worldY = ps.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
          ps.headingYaw = ps.entranceFacingYaw + Math.PI;
          activePizzaDoorOpenTarget = true;
          if (ps.phaseTimer <= 0) {
            ps.subPhase = 'resident_exit_door';
            ps.phaseElapsedSec = 0;
          }
        } else if (ps.subPhase === 'resident_exit_door') {
          ps.carryingPackage = false;
          ps.worldY = ps.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
          activePizzaDoorOpenTarget = distDoor < 1.35;
          const onPorch = moveActorToward(ps.porchWorldX, ps.porchWorldZ, 1.38);
          if (onPorch || ps.phaseElapsedSec >= 5.0) {
            ps.worldX = ps.porchWorldX;
            ps.worldZ = ps.porchWorldZ;
            if (!ps.doorCloserFired) {
              ps.doorCloserFired = true;
              onDoorCloser?.(ps.doorWorldX, ps.doorWorldZ);
            }
            ps.doorCloserFired = false;
            ps.subPhase = 'resident_to_rider';
            ps.phaseElapsedSec = 0;
          }
        } else if (ps.subPhase === 'resident_to_rider') {
          ps.carryingPackage = false;
          const distApproach = Math.hypot(ps.approachWorldX - ps.worldX, ps.approachWorldZ - ps.worldZ);
          const distPorchToApp = Math.max(
            0.5,
            Math.hypot(ps.approachWorldX - ps.porchWorldX, ps.approachWorldZ - ps.porchWorldZ)
          );
          const dPorch = Math.hypot(ps.worldX - ps.porchWorldX, ps.worldZ - ps.porchWorldZ);
          if (ps.hasElevatedStairs) {
            const stairT = Math.max(0, Math.min(1, dPorch / Math.min(3.2, distPorchToApp)));
            ps.worldY = SIDEWALK_ELEVATION + 0.94 - stairT * 0.92;
          } else {
            const stairT = Math.max(0, Math.min(1, dPorch / 1.5));
            ps.worldY = SIDEWALK_ELEVATION + 0.16 - stairT * 0.14;
          }

          const pastApproach = distApproach <= 1.2 || dPorch >= distPorchToApp * 0.72;
          const curGoalX = pastApproach ? ps.curbTargetX : ps.approachWorldX;
          const curGoalZ = pastApproach ? ps.curbTargetZ : ps.approachWorldZ;
          const reached = moveActorToward(curGoalX, curGoalZ, 1.48);
          const distToCurb = Math.hypot(ps.curbTargetX - ps.worldX, ps.curbTargetZ - ps.worldZ);
          if ((reached && distToCurb < 0.55) || ps.phaseElapsedSec >= 7.0) {
            ps.worldX = ps.curbTargetX;
            ps.worldZ = ps.curbTargetZ;
            ps.worldY = SIDEWALK_ELEVATION + 0.02;
            ps.subPhase = 'resident_handoff';
            ps.phaseTimer = 2.05;
            ps.phaseElapsedSec = 0;
            ps.headingYaw = Math.atan2(playerX - ps.worldX, playerZ - ps.worldZ);
            if (!ps.handoffFired) {
              ps.handoffFired = true;
              ps.onHandoff?.();
            }
          }
        } else if (ps.subPhase === 'resident_handoff') {
          ps.phaseTimer -= dt;
          ps.worldY = SIDEWALK_ELEVATION + 0.02;
          ps.headingYaw = Math.atan2(playerX - ps.worldX, playerZ - ps.worldZ);
          ps.carryingPackage = ps.phaseTimer < 1.65;
          extendArms = ps.phaseTimer > 1.15;
          waveHand = ps.phaseTimer <= 1.15;
          if (ps.phaseTimer <= 0) {
            ps.carryingPackage = true;
            ps.subPhase = 'resident_to_stairs';
            ps.phaseElapsedSec = 0;
          }
        } else if (ps.subPhase === 'resident_to_stairs') {
          ps.carryingPackage = true;
          const dToPorch = Math.hypot(ps.porchWorldX - ps.worldX, ps.porchWorldZ - ps.worldZ);
          const dToApp = Math.hypot(ps.approachWorldX - ps.worldX, ps.approachWorldZ - ps.worldZ);
          let onPorch = false;
          if (dToPorch > 4.6 && dToApp > 0.6 && ps.phaseElapsedSec < 4.5) {
            ps.worldY = SIDEWALK_ELEVATION + 0.02;
            moveActorToward(ps.approachWorldX, ps.approachWorldZ, 1.48);
          } else {
            if (ps.hasElevatedStairs) {
              const tClimb = 1 - Math.min(1, dToPorch / 3.2);
              ps.worldY = SIDEWALK_ELEVATION + 0.02 + tClimb * 0.92;
            } else {
              const tClimb = 1 - Math.min(1, dToPorch / 1.5);
              ps.worldY = SIDEWALK_ELEVATION + 0.02 + tClimb * 0.14;
            }
            onPorch = moveActorToward(ps.porchWorldX, ps.porchWorldZ, 1.38);
          }
          if (onPorch || ps.phaseElapsedSec >= 7.0) {
            ps.worldX = ps.porchWorldX;
            ps.worldZ = ps.porchWorldZ;
            ps.worldY = ps.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
            ps.headingYaw = ps.entranceFacingYaw;
            ps.subPhase = 'resident_dialing';
            ps.phaseTimer = 1.45;
            ps.phaseElapsedSec = 0;
            if (!ps.domofonFired) {
              ps.domofonFired = true;
              onDomofonChime?.(ps.porchWorldX, ps.porchWorldZ);
            }
          }
        } else if (ps.subPhase === 'resident_dialing') {
          ps.phaseTimer -= dt;
          ps.carryingPackage = true;
          ps.worldY = ps.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
          ps.headingYaw = ps.entranceFacingYaw;
          dialDomofon = true;
          if (ps.phaseTimer <= 0) {
            ps.subPhase = 'resident_enter_door';
            ps.phaseTimer = 0.44;
            ps.phaseElapsedSec = 0;
          }
        } else if (ps.subPhase === 'resident_enter_door') {
          ps.carryingPackage = true;
          ps.worldY = ps.hasElevatedStairs ? SIDEWALK_ELEVATION + 0.94 : SIDEWALK_ELEVATION + 0.16;
          activePizzaDoorOpenTarget = true;
          if (ps.phaseTimer > 0) {
            // Wait on landing until steel door swings open
            ps.phaseTimer -= dt;
            ps.headingYaw = ps.entranceFacingYaw;
          } else {
            const backIn = moveActorToward(ps.insideWorldX, ps.insideWorldZ, 1.32);
            if (backIn || ps.phaseElapsedSec >= 5.0) {
              ps.subPhase = 'resident_door_close';
              ps.phaseTimer = 0.46;
              ps.phaseElapsedSec = 0;
            }
          }
        } else if (ps.subPhase === 'resident_door_close') {
          ps.phaseTimer -= dt;
          ps.carryingPackage = true;
          hideActorBehindClosingDoor = ps.phaseTimer < 0.28;
          activePizzaDoorOpenTarget = false;
          if (ps.phaseTimer <= 0.18 && !ps.doorCloserFired) {
            ps.doorCloserFired = true;
            onDoorCloser?.(ps.doorWorldX, ps.doorWorldZ);
          }
          if (ps.phaseTimer <= 0) {
            cancelPizzaScene(true);
          }
        }
      }

      // Apply pose & package transform if still active
      if (ps.active && activeActorFig) {
        fig.group.visible = !hideActorBehindClosingDoor;
        fig.group.position.set(ps.worldX, ps.worldY, ps.worldZ);
        fig.group.rotation.set(0, ps.headingYaw, 0);
        fig.group.scale.setScalar(actorScale);

        if (isWalkingNow) {
          ps.stridePhase += dt * 6.2;
          const sw = Math.sin(ps.stridePhase) * 0.44;
          applyAnatomicalWalkLegs(fig, ps.stridePhase, 0.44, 0.7);
          if (!ps.carryingPackage) {
            fig.leftArm.rotation.x = fig.restLeftArmX + sw * 0.35;
            fig.rightArm.rotation.x = fig.restRightArmX - sw * 0.35;
            fig.leftArm.rotation.z = fig.restLeftArmZ;
            fig.rightArm.rotation.z = fig.restRightArmZ;
            fig.leftForearm.rotation.x = fig.restLeftForearmX;
            fig.rightForearm.rotation.x = fig.restRightForearmX;
          }
        } else {
          applyAnatomicalStandLegs(fig);
        }

        if (ps.carryingPackage) {
          if (dialDomofon) {
            // Left arm cradles pizza while right arm presses the glowing ДОМОФОН keypad
            fig.leftArm.rotation.x = -0.62;
            fig.leftArm.rotation.z = 0.22;
            fig.leftForearm.rotation.x = -0.98;
            fig.rightArm.rotation.x = -1.46 + Math.sin(elapsedSec * 5.2) * 0.08;
            fig.rightArm.rotation.z = -0.18;
            fig.rightForearm.rotation.x = -0.35;
            fig.headGroup.rotation.x = -0.12;
          } else if (extendArms) {
            // Extending branded pizza box/bag forward toward rider's handlebars!
            fig.leftArm.rotation.x = -0.82;
            fig.rightArm.rotation.x = -0.82;
            fig.leftArm.rotation.z = 0.14;
            fig.rightArm.rotation.z = -0.14;
            fig.leftForearm.rotation.x = -0.46;
            fig.rightForearm.rotation.x = -0.46;
            fig.headGroup.rotation.x = 0.06;
          } else {
            // Carrying branded box cleanly with both forearms
            fig.leftArm.rotation.x = -0.56;
            fig.rightArm.rotation.x = -0.56;
            fig.leftArm.rotation.z = 0.16;
            fig.rightArm.rotation.z = -0.16;
            fig.leftForearm.rotation.x = -0.95;
            fig.rightForearm.rotation.x = -0.95;
            fig.headGroup.rotation.x = 0;
          }
        } else if (waveHand) {
          fig.rightArm.rotation.x = -1.65;
          fig.rightArm.rotation.z = -0.35 + Math.sin(elapsedSec * 9.0) * 0.24;
          fig.rightForearm.rotation.x = -0.25;
          fig.leftArm.rotation.x = fig.restLeftArmX;
          fig.leftForearm.rotation.x = fig.restLeftForearmX;
        } else if (extendArms) {
          fig.leftArm.rotation.x = -0.78;
          fig.rightArm.rotation.x = -0.78;
          fig.leftForearm.rotation.x = -0.38;
          fig.rightForearm.rotation.x = -0.38;
        } else if (!isWalkingNow) {
          fig.leftArm.rotation.x = fig.restLeftArmX;
          fig.rightArm.rotation.x = fig.restRightArmX;
          fig.leftArm.rotation.z = fig.restLeftArmZ;
          fig.rightArm.rotation.z = fig.restRightArmZ;
          fig.leftForearm.rotation.x = fig.restLeftForearmX;
          fig.rightForearm.rotation.x = fig.restRightForearmX;
        }

        if (activePackGrp) {
          activePackGrp.visible = ps.carryingPackage && !hideActorBehindClosingDoor;
          if (activePackGrp.visible) {
            const forwardOffset = extendArms ? 0.48 : dialDomofon ? 0.26 : 0.36;
            const sideOffset = dialDomofon ? -0.12 : 0;
            const heightOffset = extendArms ? 1.02 : 1.06;
            const sinY = Math.sin(ps.headingYaw);
            const cosY = Math.cos(ps.headingYaw);
            activePackGrp.position.set(
              ps.worldX + sinY * forwardOffset + cosY * sideOffset,
              ps.worldY + heightOffset * actorScale,
              ps.worldZ + cosY * forwardOffset - sinY * sideOffset
            );
            activePackGrp.rotation.set(0, ps.headingYaw, 0);
            activePackGrp.scale.setScalar(actorScale);
          }
        }

        // Show live 3D->2D speech bubble during approach/handoff/return dialog!
        const showWaiterSpeech =
          ps.mode === 'waiter' &&
          (ps.subPhase === 'waiter_handoff' || ps.subPhase === 'waiter_exit');
        const showResidentSpeech =
          ps.mode === 'resident' &&
          (ps.subPhase === 'resident_handoff' ||
            ps.subPhase === 'resident_to_stairs' ||
            ps.subPhase === 'resident_dialing');
        if (showWaiterSpeech || showResidentSpeech) {
          pooledSpeechAnchor.active = true;
          pooledSpeechAnchor.worldX = ps.worldX;
          pooledSpeechAnchor.worldY = ps.worldY + 1.88 * actorScale;
          pooledSpeechAnchor.worldZ = ps.worldZ;
          pooledSpeechAnchor.speakerName = ps.speakerName;
          pooledSpeechAnchor.subtitle =
            ps.subPhase === 'resident_dialing' ? 'Набирает код домофона' : ps.subtitle;
          pooledSpeechAnchor.line =
            ps.subPhase === 'resident_dialing'
              ? 'Сейчас открою домофон — приятной смены!'
              : ps.line;
          pooledSpeechAnchor.accentHex = ps.accentHex;
          pooledSpeechAnchor.mode = ps.mode;
        }
      }
    }

    // 8B. Animate Pizzeria Sliding Glass Double-Doors & Pooled Residential Hinged Steel Doors
    for (let i = 0; i < pizzeriaDoorRigs.length; i++) {
      const rig = pizzeriaDoorRigs[i];
      const dPlayer = Math.hypot(rig.doorWorldX - playerX, rig.doorWorldZ - playerZ);
      const isCutsceneDoor =
        pizzaSceneState.active &&
        pizzaSceneState.mode === 'waiter' &&
        pizzaSceneState.pizzeriaId === rig.id;
      const sensorOpen = dPlayer < 6.8;
      const targetFrac =
        (isCutsceneDoor && activePizzaDoorOpenTarget) || sensorOpen ? 1 : 0;
      rig.openFrac = THREE.MathUtils.damp(rig.openFrac, targetFrac, 7.2, dt);
      const slide = rig.openFrac * 0.94;
      rig.leftLeaf.position.x = -0.57 - slide;
      rig.rightLeaf.position.x = 0.57 + slide;
      rig.root.visible = dPlayer < 210;
    }

    if (
      Number.isNaN(lastResEntrancesX) ||
      Math.hypot(playerX - lastResEntrancesX, playerZ - lastResEntrancesZ) > 24
    ) {
      lastResEntrancesX = playerX;
      lastResEntrancesZ = playerZ;
      cachedResEntrances = getNearbyResidentialEntrances(playerX, playerZ, 195);
      cachedResEntrances.sort((a, b) => {
        const da = (a.doorWorldX - playerX) ** 2 + (a.doorWorldZ - playerZ) ** 2;
        const db = (b.doorWorldX - playerX) ** 2 + (b.doorWorldZ - playerZ) ** 2;
        return da - db;
      });
    }

    let assignCount = Math.min(MAX_RESIDENTIAL_DOORS, cachedResEntrances.length);
    for (let i = 0; i < assignCount; i++) {
      const ent = cachedResEntrances[i];
      const slot = residentialDoorPool[i];
      if (slot.assignedKey !== ent.key) {
        slot.assignedKey = ent.key;
        slot.doorWorldX = ent.doorWorldX;
        slot.doorWorldZ = ent.doorWorldZ;
        const doorY = ent.hasElevatedStairs
          ? SIDEWALK_ELEVATION + 0.94
          : SIDEWALK_ELEVATION + 0.16;
        slot.root.position.set(ent.doorWorldX, doorY, ent.doorWorldZ);
        slot.root.rotation.set(0, ent.facingYaw + Math.PI, 0);
        slot.openFrac = 0;
      }
      slot.root.visible = true;
      let isHotdogDoor = false;
      for (let hIdx = 0; hIdx < hotdogDepartures.length; hIdx++) {
        const dep = hotdogDepartures[hIdx];
        if (!dep.active || dep.destType !== 'porch' || !dep.enteringDoor) continue;
        const lastWp = dep.waypoints[dep.waypoints.length - 1];
        if (lastWp && Math.hypot(lastWp[0] - ent.doorWorldX, lastWp[1] - ent.doorWorldZ) < 1.2) {
          isHotdogDoor = true;
          break;
        }
      }
      let isLivingCitizenDoor = false;
      for (let cIdx = 0; cIdx < livingCitizens.length; cIdx++) {
        const lc = livingCitizens[cIdx];
        if (
          lc.home &&
          (lc.phase === 'exiting_door' || lc.phase === 'entering_door') &&
          Math.hypot(lc.home.doorWorldX - ent.doorWorldX, lc.home.doorWorldZ - ent.doorWorldZ) < 1.2
        ) {
          isLivingCitizenDoor = true;
          break;
        }
      }
      let isQueueOriginDoor = false;
      for (let sIdx = 0; sIdx < blockActivitySlots.length && !isQueueOriginDoor; sIdx++) {
        const sl = blockActivitySlots[sIdx];
        if (!sl.assignedKey) continue;
        const qList = sl.hotdogState?.custs ?? sl.vendingState?.custs ?? sl.paymentState?.custs;
        if (qList) {
          for (let q = 0; q < qList.length; q++) {
            const qc = qList[q];
            if (
              qc.originDoorTimer > 0 &&
              Math.hypot(qc.originDoorX - ent.doorWorldX, qc.originDoorZ - ent.doorWorldZ) < 1.2
            ) {
              isQueueOriginDoor = true;
              break;
            }
          }
        }
        if (
          !isQueueOriginDoor &&
          sl.scooterState &&
          sl.scooterState.originDoorTimer > 0 &&
          Math.hypot(sl.scooterState.originDoorX - ent.doorWorldX, sl.scooterState.originDoorZ - ent.doorWorldZ) < 1.2
        ) {
          isQueueOriginDoor = true;
        }
      }
      for (let bIdx = 0; bIdx < burgerVenueSlots.length && !isQueueOriginDoor; bIdx++) {
        const bSlot = burgerVenueSlots[bIdx];
        if (!bSlot.assignedKey) continue;
        for (let q = 0; q < bSlot.custs.length; q++) {
          const qc = bSlot.custs[q];
          if (
            qc.originDoorTimer > 0 &&
            Math.hypot(qc.originDoorX - ent.doorWorldX, qc.originDoorZ - ent.doorWorldZ) < 1.2
          ) {
            isQueueOriginDoor = true;
            break;
          }
        }
      }
      let isPorchChoreDoor = false;
      for (let chIdx = 0; chIdx < porchChoreAgents.length; chIdx++) {
        const ch = porchChoreAgents[chIdx];
        if (!ch.home) continue;
        const doorMatch = Math.hypot(ch.home.doorWorldX - ent.doorWorldX, ch.home.doorWorldZ - ent.doorWorldZ) < 1.2;
        if (doorMatch && (ch.doorOpenTimer > 0 || ch.partnerDoorOpenTimer > 0 || ch.phase === 'exiting_door' || ch.phase === 'entering_door')) {
          isPorchChoreDoor = true;
          break;
        }
      }
      const isPlayerDoor =
        playerHomeDoorOpenOverride &&
        Math.hypot(playerHomeInfo.doorWorldX - ent.doorWorldX, playerHomeInfo.doorWorldZ - ent.doorWorldZ) <
          1.2;
      const isActiveResDoor =
        isHotdogDoor ||
        isLivingCitizenDoor ||
        isQueueOriginDoor ||
        isPorchChoreDoor ||
        isPlayerDoor ||
        (pizzaSceneState.active &&
          pizzaSceneState.mode === 'resident' &&
          Math.hypot(pizzaSceneState.doorWorldX - ent.doorWorldX, pizzaSceneState.doorWorldZ - ent.doorWorldZ) <
            1.2);
      const targetFrac =
        isHotdogDoor ||
        isLivingCitizenDoor ||
        isQueueOriginDoor ||
        isPorchChoreDoor ||
        isPlayerDoor ||
        (isActiveResDoor && activePizzaDoorOpenTarget)
          ? 1
          : 0;
      slot.openFrac = THREE.MathUtils.damp(slot.openFrac, targetFrac, 7.6, dt);
      slot.hingePivot.rotation.y = -1.48 * slot.openFrac;
    }
    for (let i = assignCount; i < MAX_RESIDENTIAL_DOORS; i++) {
      residentialDoorPool[i].root.visible = false;
    }
    // 8C. Marshrutka Stop Exchange: Bench Standing-Up, Walking Commuters & Alighting Pool
    if (marshStageGroup.visible && !marshExchangeState.active) {
      const dStage = Math.hypot(
        marshStageGroup.position.x - playerX,
        marshStageGroup.position.z - playerZ
      );
      if (dStage > 175) {
        marshStageGroup.visible = false;
      } else {
        for (let p = 0; p < marshStagePassengers.length; p++) {
          const pax = marshStagePassengers[p];
          if (pax.fig.group.visible) {
            pax.fig.headGroup.rotation.y =
              Math.sin(elapsedSec * 0.95 + pax.phaseOffset) * 0.24;
          }
        }
      }
    }

    if (marshExchangeState.active) {
      marshExchangeState.exchangeElapsedSec += dt;
      const maxExchangeSec = Math.max(
        7.5,
        Math.max(marshExchangeState.totalToBoard, marshExchangeState.totalToAlight) * 1.4 + 4.5
      );
      const exchangeTimedOut = marshExchangeState.exchangeElapsedSec >= maxExchangeSec;

      const hostRoot = marshExchangeState.targetShelter
        ? marshExchangeState.targetShelter.root
        : marshStageGroup;
      const pool = marshExchangeState.targetShelter
        ? marshExchangeState.targetShelter.passengers
        : marshStagePassengers;
      hostRoot.visible = true;
      hostRoot.scale.setScalar(1);

      const dxDoor = marshExchangeState.doorWorldX - hostRoot.position.x;
      const dzDoor = marshExchangeState.doorWorldZ - hostRoot.position.z;
      const rotH = hostRoot.rotation.y;
      const cosR = Math.cos(rotH);
      const sinR = Math.sin(rotH);
      const doorLx = dxDoor * cosR - dzDoor * sinR;
      const doorLz = dxDoor * sinR + dzDoor * cosR;

      for (let i = 0; i < pool.length; i++) {
        const pax = pool[i];
        if (pax.boardingState === 'entered') {
          pax.fig.group.visible = false;
          continue;
        }
        if (pax.boardingState === 'idle') {
          if (pax.fig.group.visible) {
            pax.fig.headGroup.rotation.y =
              Math.sin(elapsedSec * 0.95 + pax.phaseOffset) * 0.22;
          }
          continue;
        }

        // Protective anti-softlock watchdog: complete any still-waiting boarded actor instead of freezing forever
        if (exchangeTimedOut) {
          pax.boardingState = 'entered';
          pax.fig.group.visible = false;
          continue;
        }

        if (pax.boardDelaySec > 0) {
          pax.boardDelaySec -= dt;
          applyWaitingPassengerSitOrStandPose(pax, pax.standUp01, 0, false, elapsedSec);
          continue;
        }

        if (pax.boardingState === 'standing_up') {
          pax.standUp01 = Math.min(1, pax.standUp01 + dt / 0.85);
          applyWaitingPassengerSitOrStandPose(pax, pax.standUp01, 0, false, elapsedSec);
          if (pax.standUp01 >= 1) {
            // Lock world/local position cleanly at front of bench after standing
            pax.localX += Math.sin(pax.baseLocalYaw) * 0.28;
            pax.localZ += Math.cos(pax.baseLocalYaw) * 0.28;
            pax.boardingState = 'walking_to_door';
          }
          continue;
        }

        if (pax.boardingState === 'walking_to_door') {
          const dlx = doorLx - pax.localX;
          const dlz = doorLz - pax.localZ;
          const distToDoor = Math.hypot(dlx, dlz);
          if (distToDoor <= 0.72 || distToDoor > 24) {
            pax.boardingState = 'entered';
            pax.fig.group.visible = false;
          } else {
            const inv = 1 / distToDoor;
            const effSpeed = distToDoor > 8 ? pax.walkSpeedMps * 1.45 : pax.walkSpeedMps;
            const step = Math.min(distToDoor, effSpeed * dt);
            pax.localX += dlx * inv * step;
            pax.localZ += dlz * inv * step;
            const walkYaw = Math.atan2(dlx * inv, dlz * inv);
            pax.fig.group.rotation.y = walkYaw;
            pax.stridePhase += dt * (4.4 + effSpeed * 1.85);
            // Smoothly step down 0.16m curb once close to road edge (lx < -0.9)
            const curbDrop = pax.localX < -0.9 ? Math.min(0.16, (-0.9 - pax.localX) * 0.18) : 0;
            pax.fig.group.position.set(
              pax.localX,
              Math.max(0.01, pax.baseLocalY - curbDrop),
              pax.localZ
            );
            const f = pax.fig;
            const sw = Math.sin(pax.stridePhase) * 0.44;
            applyAnatomicalWalkLegs(f, pax.stridePhase, 0.42, 0.68);
            f.leftArm.rotation.x = f.restLeftArmX + sw * 0.34;
            f.rightArm.rotation.x = f.restRightArmX - sw * 0.34;
            f.leftArm.rotation.z = f.restLeftArmZ;
            f.rightArm.rotation.z = f.restRightArmZ;
            f.leftForearm.rotation.x = f.restLeftForearmX;
            f.rightForearm.rotation.x = f.restRightForearmX;
            f.headGroup.rotation.y = 0;
          }
        }
      }

      // Alighting commuters stepping out of open door onto sidewalk
      for (let k = 0; k < ALIGHT_POOL_SIZE; k++) {
        const al = alightActors[k];
        if (!al.active) continue;
        if (exchangeTimedOut) {
          al.done = true;
          al.active = false;
          al.fig.group.visible = false;
          continue;
        }
        if (al.delaySec > 0) {
          al.delaySec -= dt;
          al.fig.group.visible = false;
          continue;
        }
        al.fig.group.visible = true;
        const adx = al.targetX - al.worldX;
        const adz = al.targetZ - al.worldZ;
        const aDist = Math.hypot(adx, adz);
        if (aDist > 0.25) {
          const inv = 1 / aDist;
          const step = Math.min(aDist, al.walkSpeedMps * dt);
          al.worldX += adx * inv * step;
          al.worldZ += adz * inv * step;
          al.yaw = Math.atan2(adx * inv, adz * inv);
          al.stridePhase += dt * (4.4 + al.walkSpeedMps * 1.8);
          const dFromDoor = Math.hypot(
            al.worldX - marshExchangeState.doorWorldX,
            al.worldZ - marshExchangeState.doorWorldZ
          );
          if (dFromDoor > 1.7) {
            al.done = true; // stepped completely clear of doorway onto sidewalk
          }
          if (dFromDoor > 2.2) {
            clampPedestrianToSidewalkOrZebra(al.worldX, al.worldZ, _pedSafeOut);
            al.worldX = _pedSafeOut[0];
            al.worldZ = _pedSafeOut[1];
          }
          const curbLift = Math.min(SIDEWALK_ELEVATION + 0.02, 0.02 + dFromDoor * 0.08);
          al.fig.group.position.set(al.worldX, curbLift, al.worldZ);
          al.fig.group.rotation.set(0, al.yaw, 0);
          const sw = Math.sin(al.stridePhase) * 0.44;
          applyAnatomicalWalkLegs(al.fig, al.stridePhase, 0.42, 0.68);
          al.fig.leftArm.rotation.x = al.fig.restLeftArmX + sw * 0.34;
          al.fig.rightArm.rotation.x = al.fig.restRightArmX - sw * 0.34;
          al.fig.leftForearm.rotation.x = al.fig.restLeftForearmX;
          al.fig.rightForearm.rotation.x = al.fig.restRightForearmX;
        } else {
          al.done = true;
          al.lingerSec -= dt;
          applyAnatomicalStandLegs(al.fig);
          al.fig.headGroup.rotation.y = Math.sin(elapsedSec * 1.1 + k) * 0.25;
          if (al.lingerSec <= 0) {
            al.active = false;
            al.fig.group.visible = false;
          }
        }
      }
    }

    // 8D. Taxi Passenger Scene (Waiting wave -> Boarding walk -> Alighting walk)
    if (taxiExchangeState.active && taxiExchangeState.fig) {
      const f = taxiExchangeState.fig;
      if (taxiExchangeState.mode === 'waiting_pickup') {
        f.group.visible = true;
        applyAnatomicalStandLegs(f);
        f.rightArm.rotation.x = -2.2 + Math.sin(elapsedSec * 5.2) * 0.28;
        f.rightArm.rotation.z = -0.32;
        f.rightForearm.rotation.x = -0.38;
        f.headGroup.rotation.y = Math.sin(elapsedSec * 1.4) * 0.25;
      } else if (taxiExchangeState.mode === 'boarding') {
        taxiExchangeState.exchangeElapsedSec += dt;
        const dx = taxiExchangeState.doorWorldX - taxiExchangeState.worldX;
        const dz = taxiExchangeState.doorWorldZ - taxiExchangeState.worldZ;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.62 || dist > 26 || taxiExchangeState.exchangeElapsedSec >= 5.5) {
          taxiExchangeState.allDone = true;
          f.group.visible = false;
        } else {
          const inv = 1 / dist;
          const effSpeed = dist > 6 ? 2.65 : 1.85;
          const step = Math.min(dist, effSpeed * dt);
          taxiExchangeState.worldX += dx * inv * step;
          taxiExchangeState.worldZ += dz * inv * step;
          taxiExchangeState.yaw = Math.atan2(dx * inv, dz * inv);
          taxiExchangeState.stridePhase += dt * (effSpeed * 4.1);
          const groundH = Math.max(0.02, Math.min(SIDEWALK_ELEVATION + 0.015, dist * 0.06));
          f.group.position.set(taxiExchangeState.worldX, groundH, taxiExchangeState.worldZ);
          f.group.rotation.set(0, taxiExchangeState.yaw, 0);
          f.group.visible = true;
          const sw = Math.sin(taxiExchangeState.stridePhase) * 0.44;
          applyAnatomicalWalkLegs(f, taxiExchangeState.stridePhase, 0.42, 0.68);
          f.leftArm.rotation.x = f.restLeftArmX + sw * 0.34;
          f.rightArm.rotation.x = f.restRightArmX - sw * 0.34;
          f.leftArm.rotation.z = f.restLeftArmZ;
          f.rightArm.rotation.z = f.restRightArmZ;
          f.leftForearm.rotation.x = f.restLeftForearmX;
          f.rightForearm.rotation.x = f.restRightForearmX;
        }
      } else if (taxiExchangeState.mode === 'alighting') {
        taxiExchangeState.exchangeElapsedSec += dt;
        const dx = taxiExchangeState.targetX - taxiExchangeState.worldX;
        const dz = taxiExchangeState.targetZ - taxiExchangeState.worldZ;
        const dist = Math.hypot(dx, dz);
        if (taxiExchangeState.exchangeElapsedSec >= 4.5) {
          taxiExchangeState.allDone = true;
        }
        if (dist > 0.25) {
          const inv = 1 / dist;
          const step = Math.min(dist, 1.7 * dt);
          taxiExchangeState.worldX += dx * inv * step;
          taxiExchangeState.worldZ += dz * inv * step;
          taxiExchangeState.yaw = Math.atan2(dx * inv, dz * inv);
          taxiExchangeState.stridePhase += dt * 7.4;
          const walkedDist = Math.hypot(
            taxiExchangeState.worldX - taxiExchangeState.doorWorldX,
            taxiExchangeState.worldZ - taxiExchangeState.doorWorldZ
          );
          if (walkedDist > 1.85) {
            taxiExchangeState.allDone = true;
          }
          if (walkedDist > 2.2) {
            clampPedestrianToSidewalkOrZebra(taxiExchangeState.worldX, taxiExchangeState.worldZ, _pedSafeOut);
            taxiExchangeState.worldX = _pedSafeOut[0];
            taxiExchangeState.worldZ = _pedSafeOut[1];
          }
          const curbLift = Math.min(SIDEWALK_ELEVATION + 0.02, 0.02 + walkedDist * 0.08);
          f.group.position.set(taxiExchangeState.worldX, curbLift, taxiExchangeState.worldZ);
          f.group.rotation.set(0, taxiExchangeState.yaw, 0);
          f.group.visible = true;
          const sw = Math.sin(taxiExchangeState.stridePhase) * 0.44;
          applyAnatomicalWalkLegs(f, taxiExchangeState.stridePhase, 0.42, 0.68);
          f.leftArm.rotation.x = f.restLeftArmX + sw * 0.34;
          f.rightArm.rotation.x = f.restRightArmX - sw * 0.34;
          f.leftForearm.rotation.x = f.restLeftForearmX;
          f.rightForearm.rotation.x = f.restRightForearmX;
        } else {
          taxiExchangeState.allDone = true;
          taxiExchangeState.lingerSec -= dt;
          applyAnatomicalStandLegs(f);
          f.headGroup.rotation.y = Math.sin(elapsedSec * 1.1) * 0.25;
          if (taxiExchangeState.lingerSec <= 0) {
            f.group.visible = false;
            taxiExchangeState.active = false;
          }
        }
      }
    }
  };

  const resolveOrientedBox2D = (
    wx: number,
    wz: number,
    cx: number,
    cz: number,
    rotY: number,
    halfW: number,
    halfD: number,
    radius: number,
    label: string
  ): UrbanStaticCollisionResult | null => {
    const dx = wx - cx;
    const dz = wz - cz;
    if (Math.abs(dx) > halfW + halfD + radius + 1 && Math.abs(dz) > halfW + halfD + radius + 1) {
      return null;
    }
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    const ex = halfW + radius;
    const ez = halfD + radius;
    if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return null;
    const penX = ex - Math.abs(lx);
    const penZ = ez - Math.abs(lz);
    let nLx = 0;
    let nLz = 0;
    let newLx = lx;
    let newLz = lz;
    if (penX < penZ) {
      nLx = lx >= 0 ? 1 : -1;
      newLx = nLx * ex;
    } else {
      nLz = lz >= 0 ? 1 : -1;
      newLz = nLz * ez;
    }
    return {
      hit: true,
      resolvedX: cx + newLx * cosR + newLz * sinR,
      resolvedZ: cz - newLx * sinR + newLz * cosR,
      normalX: nLx * cosR + nLz * sinR,
      normalZ: -nLx * sinR + nLz * cosR,
      hitLabel: label,
    };
  };

  const resolveUrbanStaticCollisions = (
    worldX: number,
    worldZ: number,
    radius = 0.52
  ): UrbanStaticCollisionResult => {
    // 1. Transit shelters (bus, tram, marshrutka) & terminal stations
    for (const slot of activeCells.values()) {
      for (const st of [slot.busStop, slot.tramStop, slot.marshrutkaStop]) {
        if (!st.zoneInfo.active || !st.root.visible) continue;
        const rot = st.root.rotation.y;
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const res = resolveOrientedBox2D(
          worldX,
          worldZ,
          st.root.position.x + 0.05 * c,
          st.root.position.z - 0.05 * s,
          rot,
          1.06,
          2.45,
          radius,
          'ОСТАНОВКА ТРАНСПОРТА'
        );
        if (res) return res;
      }

      if (slot.terminalStation.zoneInfo.active && slot.terminalStation.root.visible) {
        const res = resolveOrientedBox2D(
          worldX,
          worldZ,
          slot.terminalStation.root.position.x,
          slot.terminalStation.root.position.z,
          slot.terminalStation.root.rotation.y,
          1.65,
          4.25,
          radius,
          'КОНЕЧНАЯ СТАНЦИЯ'
        );
        if (res) return res;
      }

      if (slot.gaiCheckpoint && slot.gaiCheckpoint.active && slot.gaiCheckpoint.root.visible) {
        const gRot = slot.gaiCheckpoint.root.rotation.y;
        const gx = slot.gaiCheckpoint.root.position.x;
        const gz = slot.gaiCheckpoint.root.position.z;
        const gc = Math.cos(gRot);
        const gs = Math.sin(gRot);
        // ДПС booth at local (1.48, -2.0)
        const bRes = resolveOrientedBox2D(
          worldX,
          worldZ,
          gx + 1.48 * gc - 2.0 * gs,
          gz - 1.48 * gs - 2.0 * gc,
          gRot,
          1.08,
          1.18,
          radius,
          'ПОСТ ДПС · ГАИ'
        );
        if (bRes) return bRes;
        // Parked ГАИ Patrol Cruiser at local (-3.35, -6.2) rotated by -0.24
        const cRes = resolveOrientedBox2D(
          worldX,
          worldZ,
          gx - 3.35 * gc - 6.2 * gs,
          gz + 3.35 * gs - 6.2 * gc,
          gRot - 0.24,
          1.08,
          2.38,
          radius,
          'ПАТРУЛЬНЫЙ АВТОМОБИЛЬ ГАИ'
        );
        if (cRes) return cRes;
      }

      if (slot.roadwork && slot.roadwork.active && slot.roadwork.root.visible) {
        const rw = slot.roadwork;
        const rRes = resolveOrientedBox2D(
          worldX,
          worldZ,
          rw.worldX,
          rw.worldZ,
          rw.headingYaw,
          1.22,
          0.38,
          radius,
          'БАРЬЕР ДОРОЖНЫХ РАБОТ'
        );
        if (rRes) return rRes;
      }
    }

    // 2. Metro Entrance Pavilions (A & B)
    for (const metro of [metroPavilionA, metroPavilionB]) {
      if (!metro.visible) continue;
      const mRes = resolveOrientedBox2D(
        worldX,
        worldZ,
        metro.position.x,
        metro.position.z,
        0,
        1.95,
        3.65,
        radius,
        'ПАВИЛЬОН МЕТРО'
      );
      if (mRes) return mRes;
    }

    return {
      hit: false,
      resolvedX: worldX,
      resolvedZ: worldZ,
      normalX: 0,
      normalZ: 0,
      hitLabel: '',
    };
  };

  return {
    parkedVehicles,
    humanColliders,
    busStopZones,
    marshrutkaStopZones,
    terminalStationZones,
    gaiCheckpointZones,
    tramVehicles,
    updateUrbanLife,
    resolveUrbanStaticCollisions,
    warmUpStep,
    reseedDynamicBehindPlayer: (
      playerX: number,
      playerZ: number,
      playerHeadingYaw = 0
    ) => {
      for (let i = 0; i < pedestrians.length; i++) {
        const p = pedestrians[i];
        respawnPedestrian(p, playerX, playerZ, i, true, playerHeadingYaw);
        const pedSurfY = queryCitySurface(p.worldX, p.worldZ, p.group.rotation.y).groundY;
        const pedY = Math.max(
          pedSurfY + 0.008,
          p.role === 'sidewalk' || Math.abs(p.alongCoord) > 14.4 ? SIDEWALK_ELEVATION + 0.008 : 0.01
        );
        p.group.position.set(p.worldX, pedY, p.worldZ);
        const distNow = Math.hypot(p.worldX - playerX, p.worldZ - playerZ);
        const fadeScale = smoothWindowFade(distNow, PED_FULL_DIST, PED_VISIBLE_DIST);
        p.group.visible = fadeScale > 0.03;
        if (p.group.visible) {
          p.group.scale.setScalar(fadeScale);
        }
      }
      for (let i = 0; i < tramVehicles.length; i++) {
        const tram = tramVehicles[i];
        respawnTramInCity(tram, i, playerX, playerZ, true, playerHeadingYaw);
        const railLaneOffset = 1.8;
        if (tram.axis === 'ns') {
          const ev = evalNsRoadAtZ(tram.gridLine, tram.alongCoord);
          const s = tram.travelSign;
          const inv = 1 / Math.hypot(ev.dxdz, 1);
          const tx = ev.dxdz * s * inv;
          const tz = s * inv;
          tram.worldX = ev.centerX - tz * railLaneOffset;
          tram.worldZ = tram.alongCoord;
          tram.headingYaw = Math.atan2(tx, tz);
        } else {
          const ev = evalEwRoadAtX(tram.gridLine, tram.alongCoord);
          const s = tram.travelSign;
          const inv = 1 / Math.hypot(1, ev.dzdx);
          const tx = s * inv;
          const tz = ev.dzdx * s * inv;
          tram.worldX = tram.alongCoord;
          tram.worldZ = ev.centerZ + tx * railLaneOffset;
          tram.headingYaw = Math.atan2(tx, tz);
        }
        const dTram = Math.hypot(tram.worldX - playerX, tram.worldZ - playerZ);
        const tramFade = smoothWindowFade(dTram, 485, 525);
        tram.group.visible = tramFade > 0.02;
        if (tram.group.visible) {
          tram.group.position.set(tram.worldX, 0.01, tram.worldZ);
          tram.group.rotation.set(0, tram.headingYaw, 0);
          tram.group.scale.setScalar(tram.baseScale * tramFade);
        }
      }
    },
    triggerHornReaction,
    startPizzaWaiterScene,
    startPizzaResidentScene,
    isPizzaCutsceneActive: () => pizzaSceneState.active,
    getPizzaSpeechAnchor: () => pooledSpeechAnchor,
    cancelPizzaScene,
    prepareMarshrutkaNextStop,
    beginMarshrutkaStopExchange,
    updateMarshrutkaDoorTarget,
    cancelMarshrutkaStopExchange,
    getMarshrutkaStopExchangeStatus,
    prepareTaxiPickupPassenger,
    beginTaxiPassengerExchange,
    updateTaxiDoorTarget,
    cancelTaxiPassengerExchange,
    getTaxiPassengerExchangeStatus,
    setPlayerHomeDoorOpen: (open: boolean) => {
      playerHomeDoorOpenOverride = open;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
