import * as THREE from 'three';
import {
  ALL_CAR_PROFILE_KEYS,
  createCar3D,
  prewarmProfileGeometries,
} from './neonDrift/car3d';
import {
  CarVisualTuning,
  RAINBOW_PAINT_PALETTE,
  TrafficChassisId,
} from './neonDrift/coreStub';
import {
  CITY_BLOCK_PITCH,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  evalRoadElevationAt,
  hasTramLine,
} from './roadCurve';
import {
  getRouteTerminalBounds,
  getTransitRouteById,
  pickCorridorLineForRoute,
  pickRouteForTransitKind,
} from './transitRoutes';
import { BonusOrb, RoadAxis, TrafficKind, TrafficVehicle } from './types';

export const RIGHT_SIDE_LANES = [1.8, 5.5, 9.2];

export interface EntityFactory {
  warmUpProfilesStep: (maxCount?: number) => boolean;
  createTrafficVehicle: (index: number, forcedKind?: TrafficKind) => TrafficVehicle;
  respawnTrafficVehicleInCity: (
    car: TrafficVehicle,
    playerWorldX: number,
    playerWorldZ: number,
    existingCars: TrafficVehicle[],
    preferNear?: boolean,
    playerHeadingYaw?: number
  ) => void;
  assignPlayerRouteSisters: (
    existingCars: TrafficVehicle[],
    routeId: string,
    playerWorldX: number,
    playerWorldZ: number,
    playerHeadingYaw?: number
  ) => void;
  clearPlayerRouteSisters: (existingCars: TrafficVehicle[]) => void;
  updateTrafficWorldPose: (car: TrafficVehicle) => void;
  createBonusOrb: (worldX: number, worldZ: number) => BonusOrb;
  respawnOrbInCity: (
    orb: BonusOrb,
    playerWorldX: number,
    playerWorldZ: number,
    preferNear?: boolean
  ) => void;
  dispose: () => void;
}

export interface TrafficBlueprint {
  chassisId: TrafficChassisId;
  palette: string[];
  neonPalette: string[];
  isEmergency: boolean;
  isHeavyTransit: boolean;
  minBaseKmh: number;
  maxBaseKmh: number;
  minScale: number;
  maxScale: number;
  allowStreetTuning?: boolean;
}

const NEON_RAINBOW_ACCENTS = [
  '#00ffff',
  '#38bdf8',
  '#fbbf24',
  '#00ff88',
  '#ff00e5',
  '#f43f5e',
  '#a855f7',
];

export const TRAFFIC_BLUEPRINTS: Record<TrafficKind, TrafficBlueprint> = {
  lada_cyber: {
    chassisId: 'lada_cyber',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#38bdf8', '#f59e0b'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 56,
    maxBaseKmh: 76,
    minScale: 0.98,
    maxScale: 1.03,
    allowStreetTuning: true,
  },
  ae86_neo: {
    chassisId: 'ae86_neo',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ffff', '#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 66,
    maxBaseKmh: 88,
    minScale: 0.98,
    maxScale: 1.03,
    allowStreetTuning: true,
  },
  m3_gtr: {
    chassisId: 'bmw_m3_cyber',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#38bdf8', '#00ffff'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 70,
    maxBaseKmh: 94,
    minScale: 1.01,
    maxScale: 1.06,
    allowStreetTuning: true,
  },
  cyber_2099: {
    chassisId: 'cyber_2099',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ffff', '#ff00e5'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 76,
    maxBaseKmh: 102,
    minScale: 1.02,
    maxScale: 1.07,
    allowStreetTuning: true,
  },
  dodge_charger: {
    chassisId: 'dodge_charger',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#f59e0b', '#ef4444'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 68,
    maxBaseKmh: 92,
    minScale: 1.04,
    maxScale: 1.09,
    allowStreetTuning: true,
  },
  cyber_moto: {
    chassisId: 'cyber_moto',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ffff', '#ff00e5'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 108,
    minScale: 0.99,
    maxScale: 1.03,
  },
  senna: {
    chassisId: 'mclaren_senna',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ffff', '#f59e0b'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 105,
    minScale: 1.01,
    maxScale: 1.06,
  },
  g_wagon: {
    chassisId: 'g_wagon',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#38bdf8', '#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 62,
    maxBaseKmh: 84,
    minScale: 1.06,
    maxScale: 1.12,
  },
  lambo_urus: {
    chassisId: 'lambo_urus',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ff88', '#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 68,
    maxBaseKmh: 94,
    minScale: 1.06,
    maxScale: 1.11,
    allowStreetTuning: true,
  },
  mclaren_p1: {
    chassisId: 'mclaren_p1',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#f59e0b', '#00ffff'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 104,
    minScale: 1.01,
    maxScale: 1.06,
  },
  bentley_gt: {
    chassisId: 'bentley_gt',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#fef08a', '#38bdf8'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 66,
    maxBaseKmh: 88,
    minScale: 1.04,
    maxScale: 1.09,
  },
  gtr_r35: {
    chassisId: 'gtr_r35',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ffff', '#ef4444'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 74,
    maxBaseKmh: 98,
    minScale: 1.02,
    maxScale: 1.07,
    allowStreetTuning: true,
  },
  audi_r8_carbon: {
    chassisId: 'audi_r8_carbon',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#ef4444', '#38bdf8'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 74,
    maxBaseKmh: 98,
    minScale: 1.01,
    maxScale: 1.06,
    allowStreetTuning: true,
  },
  koenigsegg_jesko: {
    chassisId: 'koenigsegg_jesko',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ff88', '#00ffff'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 80,
    maxBaseKmh: 108,
    minScale: 1.02,
    maxScale: 1.07,
  },
  porsche: {
    chassisId: 'porsche_911',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ffff', '#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 72,
    maxBaseKmh: 96,
    minScale: 1.0,
    maxScale: 1.05,
    allowStreetTuning: true,
  },
  police_car: {
    chassisId: 'titan_2099',
    palette: ['#0f172a'],
    neonPalette: ['#38bdf8'],
    isEmergency: true,
    isHeavyTransit: false,
    minBaseKmh: 76,
    maxBaseKmh: 102,
    minScale: 1.03,
    maxScale: 1.08,
  },
  pagani_huayra: {
    chassisId: 'pagani_huayra',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#38bdf8', '#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 104,
    minScale: 1.02,
    maxScale: 1.07,
  },
  ferrari: {
    chassisId: 'ferrari_458',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#ef4444', '#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 76,
    maxBaseKmh: 102,
    minScale: 1.01,
    maxScale: 1.06,
  },
  ferrari_458_glb: {
    chassisId: 'ferrari_458_glb',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 106,
    minScale: 1.02,
    maxScale: 1.08,
  },
  lambo: {
    chassisId: 'lambo_v12',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ff88', '#ff00e5'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 104,
    minScale: 1.02,
    maxScale: 1.07,
  },
  aston_valkyrie: {
    chassisId: 'aston_valkyrie',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#10b981', '#00ffff'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 80,
    maxBaseKmh: 106,
    minScale: 1.01,
    maxScale: 1.06,
  },
  chiron: {
    chassisId: 'omega_zero',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: ['#00ffff', '#38bdf8'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 80,
    maxBaseKmh: 108,
    minScale: 1.03,
    maxScale: 1.08,
  },
  taxi: {
    chassisId: 'taxi_cab',
    palette: ['#f8fafc', '#f1f5f9', '#e2e8f0'],
    neonPalette: ['#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 60,
    maxBaseKmh: 82,
    minScale: 1.02,
    maxScale: 1.06,
  },
  taxi_econ: {
    chassisId: 'taxi_econ',
    palette: ['#facc15', '#eab308', '#fde047'],
    neonPalette: ['#fbbf24'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 54,
    maxBaseKmh: 74,
    minScale: 0.98,
    maxScale: 1.02,
  },
  taxi_biz: {
    chassisId: 'taxi_biz',
    palette: ['#090d16', '#0f172a', '#111827'],
    neonPalette: ['#fde047'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 66,
    maxBaseKmh: 88,
    minScale: 1.04,
    maxScale: 1.08,
  },
  gazelle_marshrutka: {
    chassisId: 'gazelle_marshrutka',
    palette: ['#eab308', '#f8fafc', '#f59e0b'],
    neonPalette: ['#fbbf24'],
    isEmergency: false,
    isHeavyTransit: true,
    minBaseKmh: 50,
    maxBaseKmh: 68,
    minScale: 1.02,
    maxScale: 1.06,
  },
  wedding_limo: {
    chassisId: 'wedding_limo',
    palette: ['#f8fafc'],
    neonPalette: ['#fda4af'],
    isEmergency: false,
    isHeavyTransit: true,
    minBaseKmh: 52,
    maxBaseKmh: 64,
    minScale: 1.04,
    maxScale: 1.07,
  },
  mayor_limo: {
    chassisId: 'mayor_limo',
    palette: ['#070a12'],
    neonPalette: ['#38bdf8'],
    isEmergency: false,
    isHeavyTransit: true,
    minBaseKmh: 62,
    maxBaseKmh: 65,
    minScale: 1.05,
    maxScale: 1.05,
  },
  mayor_escort: {
    chassisId: 'mayor_escort',
    palette: ['#070a12'],
    neonPalette: ['#38bdf8'],
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 62,
    maxBaseKmh: 65,
    minScale: 1.09,
    maxScale: 1.09,
  },
  atv_quad: {
    chassisId: 'atv_quad',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 68,
    maxBaseKmh: 96,
    minScale: 1.0,
    maxScale: 1.05,
  },
  ambulance: {
    chassisId: 'ambulance',
    palette: ['#f8fafc'],
    neonPalette: ['#ef4444'],
    isEmergency: true,
    isHeavyTransit: false,
    minBaseKmh: 70,
    maxBaseKmh: 90,
    minScale: 1.05,
    maxScale: 1.1,
  },
  fire_truck: {
    chassisId: 'fire_truck',
    palette: ['#dc2626'],
    neonPalette: ['#fbbf24'],
    isEmergency: true,
    isHeavyTransit: true,
    minBaseKmh: 60,
    maxBaseKmh: 78,
    minScale: 1.05,
    maxScale: 1.11,
  },
  city_bus: {
    chassisId: 'city_bus',
    palette: ['#0284c7', '#0369a1', '#059669', '#2563eb'],
    neonPalette: ['#38bdf8'],
    isEmergency: false,
    isHeavyTransit: true,
    minBaseKmh: 46,
    maxBaseKmh: 62,
    minScale: 1.04,
    maxScale: 1.1,
  },
  trolleybus: {
    chassisId: 'trolleybus',
    palette: ['#0d9488', '#0284c7', '#10b981'],
    neonPalette: ['#2dd4bf'],
    isEmergency: false,
    isHeavyTransit: true,
    minBaseKmh: 44,
    maxBaseKmh: 60,
    minScale: 1.04,
    maxScale: 1.1,
  },
  school_bus: {
    chassisId: 'school_bus',
    palette: ['#f59e0b'],
    neonPalette: ['#fbbf24'],
    isEmergency: false,
    isHeavyTransit: true,
    minBaseKmh: 46,
    maxBaseKmh: 62,
    minScale: 1.04,
    maxScale: 1.1,
  },
  // 15 New Multi-Brand Rainbow Foreign Cars (Иномарки разных брендов и классов)
  bmw_m4_comp: {
    chassisId: 'bmw_m4_comp',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 72,
    maxBaseKmh: 98,
    minScale: 1.02,
    maxScale: 1.07,
    allowStreetTuning: true,
  },
  merc_amg_gt: {
    chassisId: 'merc_amg_gt',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 72,
    maxBaseKmh: 98,
    minScale: 1.04,
    maxScale: 1.09,
    allowStreetTuning: true,
  },
  audi_rs6_avant: {
    chassisId: 'audi_rs6_avant',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 70,
    maxBaseKmh: 96,
    minScale: 1.05,
    maxScale: 1.1,
    allowStreetTuning: true,
  },
  porsche_taycan: {
    chassisId: 'porsche_taycan',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 72,
    maxBaseKmh: 98,
    minScale: 1.03,
    maxScale: 1.08,
  },
  lambo_huracan: {
    chassisId: 'lambo_huracan',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 106,
    minScale: 1.01,
    maxScale: 1.06,
    allowStreetTuning: true,
  },
  aston_db12: {
    chassisId: 'aston_db12',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 74,
    maxBaseKmh: 98,
    minScale: 1.03,
    maxScale: 1.08,
  },
  mclaren_720s: {
    chassisId: 'mclaren_720s',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 78,
    maxBaseKmh: 106,
    minScale: 1.01,
    maxScale: 1.06,
  },
  range_rover_sv: {
    chassisId: 'range_rover_sv',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 62,
    maxBaseKmh: 86,
    minScale: 1.07,
    maxScale: 1.12,
  },
  porsche_cayenne: {
    chassisId: 'porsche_cayenne',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 66,
    maxBaseKmh: 90,
    minScale: 1.06,
    maxScale: 1.11,
  },
  cadillac_escalade: {
    chassisId: 'cadillac_escalade',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 60,
    maxBaseKmh: 84,
    minScale: 1.08,
    maxScale: 1.12,
  },
  bmw_x6m: {
    chassisId: 'bmw_x6m',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 68,
    maxBaseKmh: 92,
    minScale: 1.06,
    maxScale: 1.11,
    allowStreetTuning: true,
  },
  toyota_supra: {
    chassisId: 'toyota_supra',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 72,
    maxBaseKmh: 98,
    minScale: 1.0,
    maxScale: 1.05,
    allowStreetTuning: true,
  },
  lexus_lc500: {
    chassisId: 'lexus_lc500',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 70,
    maxBaseKmh: 94,
    minScale: 1.02,
    maxScale: 1.07,
  },
  honda_civic_tr: {
    chassisId: 'honda_civic_tr',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 66,
    maxBaseKmh: 90,
    minScale: 0.98,
    maxScale: 1.04,
    allowStreetTuning: true,
  },
  kia_stinger_gt: {
    chassisId: 'kia_stinger_gt',
    palette: RAINBOW_PAINT_PALETTE,
    neonPalette: NEON_RAINBOW_ACCENTS,
    isEmergency: false,
    isHeavyTransit: false,
    minBaseKmh: 64,
    maxBaseKmh: 88,
    minScale: 1.02,
    maxScale: 1.07,
  },
};

// High-Flow 70-Slot Active Urban Traffic Roster:
// Includes 3 Taxi tiers (Yellow Econ, White Standard, Black Business VIP), GAZelle Marshrutkas,
// extra Moto Racers & ATV Quads, 1 rare Wedding Limousine, and 1 rare 4-car Mayor Motorcade (slots 66..69)!
export const FULL_NEON_DRIFT_TRAFFIC_ROSTER: TrafficKind[] = [
  // Wave 1: Three.js Ferrari GLB + Multi-Tier Taxis, Marshrutka, Moto, ATV & Foreign Mix (Slots 0..34)
  'ferrari_458_glb',
  'bmw_m4_comp',
  'city_bus',
  'merc_amg_gt',
  'lada_cyber',
  'audi_rs6_avant',
  'taxi_econ',
  'range_rover_sv',
  'gazelle_marshrutka',
  'porsche',
  'ferrari_458_glb',
  'cyber_moto',
  'toyota_supra',
  'g_wagon',
  'taxi',
  'lambo_huracan',
  'trolleybus',
  'atv_quad',
  'honda_civic_tr',
  'gtr_r35',
  'porsche_cayenne',
  'police_car',
  'taxi_biz',
  'm3_gtr',
  'fire_truck',
  'cadillac_escalade',
  'ae86_neo',
  'aston_db12',
  'dodge_charger',
  'cyber_moto',
  'porsche_taycan',
  'bentley_gt',
  'audi_r8_carbon',
  'ambulance',
  'bmw_x6m',
  // Wave 2: Exotics, SUVs, Marshrutkas, Taxis, Rare Wedding Limo & Rare Mayor Motorcade (Slots 35..69)
  'ferrari_458_glb',
  'gazelle_marshrutka',
  'lexus_lc500',
  'lambo_urus',
  'mclaren_720s',
  'taxi_econ',
  'ferrari',
  'cyber_moto',
  'atv_quad',
  'senna',
  'wedding_limo',
  'school_bus',
  'ferrari_458_glb',
  'taxi',
  'lambo',
  'ambulance',
  'mclaren_p1',
  'gazelle_marshrutka',
  'fire_truck',
  'chiron',
  'taxi_biz',
  'pagani_huayra',
  'cyber_moto',
  'ferrari_458_glb',
  'koenigsegg_jesko',
  'atv_quad',
  'aston_valkyrie',
  'cyber_2099',
  'police_car',
  'kia_stinger_gt',
  'city_bus',
  // Rare 4-Vehicle Government Mayor Motorcade (Slots 66..69: 2 Lead Black G-Wagens + Mayor Limo + Tail Black G-Wagen)
  'mayor_escort',
  'mayor_escort',
  'mayor_limo',
  'mayor_escort',
  // Second 3-Vehicle VIP Escort Motorcade (Slots 70..72: Lead Escort + Mayor Limo + Tail Escort)
  'mayor_escort',
  'mayor_limo',
  'mayor_escort',
];

export function buildVehicleTuning(
  bp: TrafficBlueprint,
  index: number,
  bodyHex: string,
  neonHex: string
): CarVisualTuning | undefined {
  if (
    bp.isEmergency ||
    bp.isHeavyTransit ||
    bp.chassisId === 'taxi_cab' ||
    bp.chassisId === 'taxi_econ' ||
    bp.chassisId === 'taxi_biz' ||
    bp.chassisId === 'mayor_escort' ||
    bp.chassisId === 'cyber_moto' ||
    bp.chassisId === 'atv_quad'
  ) {
    return undefined;
  }

  const vinylColors = ['#ffffff', '#0284c7', '#ef4444', '#f59e0b', '#0f172a'];
  const isTuned = Boolean(bp.allowStreetTuning) && index % 3 === 0;

  return {
    body: bodyHex,
    neon: neonHex,
    vinylColor: vinylColors[index % vinylColors.length],
    windowTint: index % 3 === 0 ? '#0b1324' : '#070b16',
    bodyKit: isTuned ? index % 3 : index % 2,
    spoiler:
      bp.chassisId === 'bmw_m3_cyber' || bp.chassisId === 'honda_civic_tr'
        ? 2
        : isTuned
        ? index % 3
        : 0,
    hood: isTuned ? index % 2 : 0,
    roofScoop: isTuned && index % 7 === 0 ? 1 : 0,
    // Prefer bright silver (0) & chrome (1) alloy rims like Three.js showcase, with occasional gold (2)
    rimStyle: index % 6 === 5 ? 2 : index % 2,
    vinylStyle: bp.chassisId === 'bmw_m3_cyber' ? 1 : isTuned && index % 5 === 0 ? 2 : 0,
  };
}

export function createEntityFactory(): EntityFactory {
  // Progressive background pre-warming: 0ms blocking on Garage Frame 0!
  let profileWarmCursor = 0;
  const warmUpProfilesStep = (maxCount = 4): boolean => {
    let n = 0;
    while (profileWarmCursor < ALL_CAR_PROFILE_KEYS.length && n < maxCount) {
      prewarmProfileGeometries(ALL_CAR_PROFILE_KEYS[profileWarmCursor++]);
      n++;
    }
    return profileWarmCursor >= ALL_CAR_PROFILE_KEYS.length;
  };

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const blinkerGeo = track(new THREE.BoxGeometry(0.2, 0.11, 0.16));
  const orbCoreMat = track(new THREE.MeshBasicMaterial({ color: 0xff00e5 }));
  const orbRingMat = track(new THREE.MeshBasicMaterial({ color: 0x00ffff }));

  const updateTrafficWorldPose = (car: TrafficVehicle) => {
    if (car.servicePhase !== 'none') {
      const dockElev = car.isGaiInspection || car.isTerminalTurnaround ? 0 : 0.12;
      if (car.servicePhase === 'docked') {
        car.worldX = car.serviceDockX;
        car.worldZ = car.serviceDockZ;
        car.x = car.worldX;
        car.z = car.worldZ;
        car.headingYaw = car.serviceDockYaw;
        car.group.position.set(car.worldX, dockElev, car.worldZ);
        car.group.rotation.set(0, car.headingYaw, 0);
        return;
      }

      const rawT = Math.max(0, Math.min(1, car.serviceProgress));
      const s = rawT * rawT * (3 - 2 * rawT);
      const x0 = car.servicePhase === 'pulling_in' ? car.serviceStartX : car.serviceDockX;
      const z0 = car.servicePhase === 'pulling_in' ? car.serviceStartZ : car.serviceDockZ;
      const x1 = car.servicePhase === 'pulling_in' ? car.serviceDockX : car.serviceExitX;
      const z1 = car.servicePhase === 'pulling_in' ? car.serviceDockZ : car.serviceExitZ;

      const roadFwdX = car.axis === 'ew' ? car.travelSign : 0;
      const roadFwdZ = car.axis === 'ns' ? car.travelSign : 0;
      const dockFwdX = Math.sin(car.serviceDockYaw);
      const dockFwdZ = Math.cos(car.serviceDockYaw);

      if (car.isTerminalTurnaround && car.servicePhase === 'merging_out') {
        // Smooth C1 cubic Bezier 180-degree turnaround loop from terminal bay onto opposite return lane
        const p1x = x0 + dockFwdX * 9.5;
        const p1z = z0 + dockFwdZ * 9.5;
        const p2x = x1 - roadFwdX * 11.5;
        const p2z = z1 - roadFwdZ * 11.5;
        const inv = 1 - s;
        const inv2 = inv * inv;
        const s2 = s * s;
        const wx =
          inv2 * inv * x0 +
          3 * inv2 * s * p1x +
          3 * inv * s2 * p2x +
          s2 * s * x1;
        const wz =
          inv2 * inv * z0 +
          3 * inv2 * s * p1z +
          3 * inv * s2 * p2z +
          s2 * s * z1;
        const dxdt =
          3 * inv2 * (p1x - x0) +
          6 * inv * s * (p2x - p1x) +
          3 * s2 * (x1 - p2x);
        const dzdt =
          3 * inv2 * (p1z - z0) +
          6 * inv * s * (p2z - p1z) +
          3 * s2 * (z1 - p2z);

        car.worldX = wx;
        car.worldZ = wz;
        car.x = wx;
        car.z = wz;
        if (dxdt * dxdt + dzdt * dzdt > 1e-5) {
          car.headingYaw = Math.atan2(dxdt, dzdt);
        }
        car.group.position.set(wx, 0, wz);
        car.group.rotation.set(0, car.headingYaw, 0);
        return;
      }

      const ctrlX =
        car.servicePhase === 'pulling_in'
          ? x0 + roadFwdX * 12.5
          : x1 - roadFwdX * 12.5;
      const ctrlZ =
        car.servicePhase === 'pulling_in'
          ? z0 + roadFwdZ * 12.5
          : z1 - roadFwdZ * 12.5;

      const inv = 1 - s;
      const wx = inv * inv * x0 + 2 * inv * s * ctrlX + s * s * x1;
      const wz = inv * inv * z0 + 2 * inv * s * ctrlZ + s * s * z1;
      const wy = car.servicePhase === 'pulling_in' ? s * dockElev : (1 - s) * dockElev;
      const dxdt = 2 * inv * (ctrlX - x0) + 2 * s * (x1 - ctrlX);
      const dzdt = 2 * inv * (ctrlZ - z0) + 2 * s * (z1 - ctrlZ);

      car.worldX = wx;
      car.worldZ = wz;
      car.x = wx;
      car.z = wz;
      if (dxdt * dxdt + dzdt * dzdt > 1e-5) {
        car.headingYaw = Math.atan2(dxdt, dzdt);
      } else {
        car.headingYaw =
          car.servicePhase === 'pulling_in'
            ? Math.atan2(dockFwdX, dockFwdZ)
            : Math.atan2(roadFwdX, roadFwdZ);
      }
      car.group.position.set(wx, wy, wz);
      car.group.rotation.set(0, car.headingYaw, 0);
      return;
    }

    if (car.turnPhase === 'turning') {
      const t = Math.max(0, Math.min(1, car.turnProgress));
      const inv = 1 - t;
      const wx =
        inv * inv * car.turnStartX +
        2 * inv * t * car.turnCtrlX +
        t * t * car.turnEndX;
      const wz =
        inv * inv * car.turnStartZ +
        2 * inv * t * car.turnCtrlZ +
        t * t * car.turnEndZ;

      const dxdt =
        2 * inv * (car.turnCtrlX - car.turnStartX) +
        2 * t * (car.turnEndX - car.turnCtrlX);
      const dzdt =
        2 * inv * (car.turnCtrlZ - car.turnStartZ) +
        2 * t * (car.turnEndZ - car.turnCtrlZ);

      car.worldX = wx;
      car.worldZ = wz;
      car.x = wx;
      car.z = wz;
      if (dxdt * dxdt + dzdt * dzdt > 1e-6) {
        car.headingYaw = Math.atan2(dxdt, dzdt);
      }

      car.group.position.set(wx, 0, wz);
      car.group.rotation.set(0, car.headingYaw, 0);
      return;
    }

    let tx = 0;
    let tz = -1;
    let cx = 0;
    let cz = 0;

    if (car.axis === 'ns') {
      const ev = evalNsRoadAtZ(car.gridLine, car.alongCoord);
      cx = ev.centerX;
      cz = car.alongCoord;
      const rawTx = ev.dxdz * car.travelSign;
      const rawTz = 1 * car.travelSign;
      const len = Math.hypot(rawTx, rawTz) || 1;
      tx = rawTx / len;
      tz = rawTz / len;
    } else {
      const ev = evalEwRoadAtX(car.gridLine, car.alongCoord);
      cx = car.alongCoord;
      cz = ev.centerZ;
      const rawTx = 1 * car.travelSign;
      const rawTz = ev.dzdx * car.travelSign;
      const len = Math.hypot(rawTx, rawTz) || 1;
      tx = rawTx / len;
      tz = rawTz / len;
    }

    const rx = -tz;
    const rz = tx;

    car.worldX = cx + rx * car.laneOffset;
    car.worldZ = cz + rz * car.laneOffset;
    car.x = car.worldX;
    car.z = car.worldZ;
    car.headingYaw = Math.atan2(tx, tz);

    const elevY = evalRoadElevationAt(car.worldX, car.worldZ);
    car.group.position.set(car.worldX, elevY, car.worldZ);
    car.group.rotation.set(0, car.headingYaw, 0);
  };

  const snapFollowerToLead = (follower: TrafficVehicle, lead: TrafficVehicle, preferNear: boolean) => {
    follower.axis = lead.axis;
    follower.gridLine = lead.gridLine;
    follower.travelSign = lead.travelSign;
    follower.laneIndex = lead.laneIndex;
    follower.targetLaneIndex = lead.laneIndex;
    follower.laneOffset = lead.laneOffset;
    follower.targetLaneOffset = lead.laneOffset;
    follower.alongCoord = lead.alongCoord - lead.travelSign * follower.convoyOffsetMeters;
    follower.baseSpeed = lead.baseSpeed;
    follower.speed = lead.speed;
    follower.passed = false;
    follower.nearMissCooldown = 0;
    follower.signalDir = 0;
    follower.signalTimer = 0;
    follower.isBraking = false;
    follower.turnPhase = 'none';
    follower.turnDir = 0;
    follower.turnProgress = 0;
    follower.lastTurnedInterKey = '';
    follower.servicePhase = 'none';
    follower.serviceTimer = 0;
    follower.serviceProgress = 0;
    follower.activeServiceZoneKey = '';
    follower.laneChangeCooldown = 999;
    follower.knockbackVelX = 0;
    follower.knockbackVelZ = 0;
    follower.passByCooldown = 0;
    follower.isGaiInspection = false;
    follower.isTerminalTurnaround = false;

    follower.car3d.setBrakeLights(false);
    for (const lb of follower.leftBlinkers) lb.visible = false;
    for (const rb of follower.rightBlinkers) rb.visible = false;

    updateTrafficWorldPose(follower);
    follower.group.scale.setScalar(follower.baseScale);
  };

  const respawnTrafficVehicleInCity = (
    car: TrafficVehicle,
    playerWorldX: number,
    playerWorldZ: number,
    existingCars: TrafficVehicle[],
    preferNear = false,
    playerHeadingYaw?: number
  ) => {
    // Mayor Motorcade followers always snap directly into tight column behind their lead escort G-Wagen!
    if (car.convoyId > 0 && car.convoyRole !== 'lead') {
      const leadCar = existingCars.find(
        (other) => other.convoyId === car.convoyId && other.convoyRole === 'lead'
      );
      if (leadCar) {
        snapFollowerToLead(car, leadCar, preferNear);
        return;
      }
    }

    const bp = TRAFFIC_BLUEPRINTS[car.kind];
    const centerIx = Math.round(playerWorldX / CITY_BLOCK_PITCH);
    const centerIz = Math.round(playerWorldZ / CITY_BLOCK_PITCH);
    const isRareSpecial = car.kind === 'wedding_limo' || car.convoyId > 0;

    const hasHeading =
      typeof playerHeadingYaw === 'number' && Number.isFinite(playerHeadingYaw);
    const pFwdX = hasHeading ? -Math.sin(playerHeadingYaw) : 0;
    const pFwdZ = hasHeading ? -Math.cos(playerHeadingYaw) : -1;
    const domAxis: RoadAxis = Math.abs(pFwdZ) >= Math.abs(pFwdX) ? 'ns' : 'ew';

    // STRICT rule: NEVER allow spawned or recycled traffic in front of the player or
    // inside camera sightlines (including during fast 180-deg pivot turns).
    // - On initial start (`nearMode = true`): strictly >= 170m behind player's back (`fwdDot <= -170`), dist >= 195m.
    // - On runtime recycle (`nearMode = false`): strictly >= 360m behind player's back (`fwdDot <= -360`)
    //   AND beyond the 540m traffic visibility cutoff (`dist >= 548m`, `< 625m`).
    const isBlockedByPlayerView = (
      candX: number,
      candZ: number,
      nearMode: boolean
    ): boolean => {
      const dx = candX - playerWorldX;
      const dz = candZ - playerWorldZ;
      const dist = Math.hypot(dx, dz);
      const fwdDot = dx * pFwdX + dz * pFwdZ;

      if (nearMode) {
        if (dist < 195 || dist > 540) return true;
        if (fwdDot > -170) return true;
        return false;
      }

      if (dist < 548 || dist > 625) return true;
      if (fwdDot > -360) return true;
      return false;
    };

    const pickLegalLaneIdx = (axis: RoadAxis, gridLine: number): number => {
      if (car.convoyId > 0) return 1;
      if (car.isHeavyTransit) return Math.random() < 0.78 ? 2 : 1;
      if (hasTramLine(axis, gridLine)) {
        // Dedicated tramway corridor on lane 0 (1.8m) — ordinary cars strictly use lanes 1 (5.5m) & 2 (9.2m)!
        return Math.random() < 0.54 ? 1 : 2;
      }
      return Math.floor(Math.random() * 3);
    };

    let chosenAxis: RoadAxis = domAxis;
    let chosenGridLine = domAxis === 'ns' ? centerIx : centerIz;
    let chosenTravelSign: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
    let chosenLaneIdx = pickLegalLaneIdx(chosenAxis, chosenGridLine);
    let chosenLaneOffset = RIGHT_SIDE_LANES[chosenLaneIdx];
    let chosenAlong = 0;

    // Parallel street offsets around player: keep within +-1 block so radial distance stays < 615m recycle threshold
    const linePool =
      car.convoyId > 0
        ? [0, -1, 1]
        : [-1, 0, 1, -1, 1];

    const assignedRoute = getTransitRouteById(car.transitRouteId);
    const isShuttleOrTransit = Boolean(assignedRoute);

    // If this vehicle is an active sister marshrutka on a multi-leg winding route, keep it on its route legs strictly BEHIND player!
    if (car.isPlayerRouteSister && assignedRoute?.legs && assignedRoute.legs.length > 0) {
      const legs = assignedRoute.legs;
      let bestLegIdx = 0;
      let bestLegDist = Infinity;
      for (let li = 0; li < legs.length; li++) {
        const lg = legs[li];
        const mid = (lg.startAlong + lg.endAlong) * 0.5;
        const lx = lg.axis === 'ns' ? lg.gridLine * CITY_BLOCK_PITCH : mid;
        const lz = lg.axis === 'ns' ? mid : lg.gridLine * CITY_BLOCK_PITCH;
        const d = Math.hypot(lx - playerWorldX, lz - playerWorldZ);
        if (d < bestLegDist) {
          bestLegDist = d;
          bestLegIdx = li;
        }
      }

      let safeLegIdx = bestLegIdx;
      let safeAlong = legs[safeLegIdx].startAlong;
      let safeDir: 1 | -1 = 1;
      let foundSisterSlot = false;

      for (let off = 0; off < legs.length; off++) {
        const idx = (bestLegIdx + off) % legs.length;
        const lg = legs[idx];
        const perp = lg.gridLine * CITY_BLOCK_PITCH;
        for (const frac of [0.12, 0.28, 0.45, 0.62, 0.78, 0.9]) {
          const candAlong = lg.startAlong + (lg.endAlong - lg.startAlong) * frac;
          const cx = lg.axis === 'ns' ? perp : candAlong;
          const cz = lg.axis === 'ns' ? candAlong : perp;
          if (!isBlockedByPlayerView(cx, cz, preferNear)) {
            safeLegIdx = idx;
            safeAlong = candAlong;
            safeDir = Math.random() < 0.65 ? 1 : -1;
            foundSisterSlot = true;
            break;
          }
        }
        if (foundSisterSlot) break;
      }

      if (foundSisterSlot) {
        const leg = legs[safeLegIdx];
        car.axis = leg.axis;
        car.gridLine = leg.gridLine;
        car.travelSign = (leg.travelSign * safeDir) as -1 | 1;
        car.routeLegIndex = safeLegIdx;
        car.routeDir = safeDir;
        car.laneIndex = 2;
        car.targetLaneIndex = 2;
        car.laneOffset = RIGHT_SIDE_LANES[2];
        car.targetLaneOffset = RIGHT_SIDE_LANES[2];
        car.alongCoord = safeAlong;
        car.baseSpeed = bp.minBaseKmh + Math.random() * (bp.maxBaseKmh - bp.minBaseKmh);
        car.speed = car.baseSpeed;
        car.passed = false;
        car.nearMissCooldown = 0;
        car.signalDir = 0;
        car.signalTimer = 0;
        car.isBraking = false;
        car.turnPhase = 'none';
        car.turnDir = 0;
        car.turnProgress = 0;
        car.lastTurnedInterKey = '';
        car.servicePhase = 'none';
        car.serviceTimer = 0;
        car.serviceProgress = 0;
        car.activeServiceZoneKey = '';
        car.laneChangeCooldown = 5;
        car.knockbackVelX = 0;
        car.knockbackVelZ = 0;
        car.passByCooldown = 0;
        car.isGaiInspection = false;
        car.isTerminalTurnaround = false;
        car.car3d.setBrakeLights(false);
        for (const lb of car.leftBlinkers) lb.visible = false;
        for (const rb of car.rightBlinkers) rb.visible = false;
        updateTrafficWorldPose(car);
        car.group.scale.setScalar(car.baseScale);
        return;
      }
      // If no fixed sister route slot is strictly behind & outside visibility, continue to general behind-player spawn
    }

    let placedCleanly = false;
    for (let attempt = 0; attempt < 24; attempt++) {
      if (assignedRoute && attempt < 12) {
        chosenAxis = assignedRoute.axis;
        const baseCenter = chosenAxis === 'ns' ? centerIx : centerIz;
        const primaryCorridor = pickCorridorLineForRoute(assignedRoute, baseCenter);
        chosenGridLine =
          attempt < 6
            ? primaryCorridor
            : primaryCorridor + (attempt % 2 === 0 ? 1 : -1);
        if (Math.abs(chosenGridLine - baseCenter) > 1) {
          chosenGridLine = baseCenter + (chosenGridLine >= baseCenter ? 1 : -1);
        }
      } else {
        // Favor roads parallel to player heading so traffic flows naturally behind, or cross streets strictly behind player
        const useParallel = attempt >= 16 || Math.random() < 0.78;
        chosenAxis = useParallel ? domAxis : domAxis === 'ns' ? 'ew' : 'ns';
        const baseCenter = chosenAxis === 'ns' ? centerIx : centerIz;
        const axisFwdComp = chosenAxis === 'ns' ? pFwdZ : pFwdX;
        if (Math.abs(axisFwdComp) > 0.25) {
          const gridOffset = linePool[Math.floor(Math.random() * linePool.length)];
          chosenGridLine = baseCenter + gridOffset;
        } else {
          // Perpendicular street: gridLine itself MUST be strictly on the behind side of the player!
          const perpFwdComp = chosenAxis === 'ns' ? pFwdX : pFwdZ;
          const behindGridSign = perpFwdComp >= 0 ? -1 : 1;
          chosenGridLine = baseCenter + behindGridSign * (preferNear ? 1 : 2);
        }
      }

      chosenLaneIdx =
        car.kind === 'gazelle_marshrutka'
          ? 2
          : pickLegalLaneIdx(chosenAxis, chosenGridLine);
      chosenLaneOffset = RIGHT_SIDE_LANES[chosenLaneIdx];

      const perpCenter = chosenGridLine * CITY_BLOCK_PITCH;
      const perpDist = Math.abs(
        perpCenter - (chosenAxis === 'ns' ? playerWorldX : playerWorldZ)
      );
      const refAlong = chosenAxis === 'ns' ? playerWorldZ : playerWorldX;
      const axisFwdComp = chosenAxis === 'ns' ? pFwdZ : pFwdX;
      const behindSign: -1 | 1 =
        Math.abs(axisFwdComp) > 0.2 ? (axisFwdComp >= 0 ? -1 : 1) : Math.random() < 0.5 ? -1 : 1;

      // STRICT behind placement: never flip to the forward hemisphere!
      const alongSide: -1 | 1 = behindSign;

      if (preferNear) {
        const minDist = car.convoyId > 0 ? 225 : isRareSpecial ? 240 : 205;
        const maxDist = car.convoyId > 0 ? 395 : isRareSpecial ? 445 : 430;
        const alongMag =
          perpDist >= minDist - 10
            ? 180 + Math.random() * 145
            : Math.sqrt(Math.max(180 * 180, Math.pow(minDist + Math.random() * (maxDist - minDist), 2) - perpDist * perpDist));
        chosenAlong = refAlong + alongSide * alongMag;
        chosenTravelSign = isRareSpecial || Math.random() < 0.72
          ? ((-alongSide) as -1 | 1)
          : alongSide;
      } else {
        const targetRadial = 554 + Math.random() * 44; // Strictly beyond 540m visibility and < 648m recycle
        const alongMag =
          perpDist >= targetRadial - 45
            ? 170 + Math.random() * 145
            : Math.sqrt(Math.max(129600, targetRadial * targetRadial - perpDist * perpDist));
        chosenAlong = refAlong + alongSide * alongMag;
        chosenTravelSign =
          car.convoyId > 0 || Math.random() < 0.75
            ? ((-alongSide) as -1 | 1)
            : alongSide;
      }

      if (assignedRoute && attempt < 12) {
        const bounds = getRouteTerminalBounds(
          assignedRoute,
          chosenAxis,
          chosenGridLine,
          chosenAlong
        );
        if (chosenAlong <= bounds.minAlong + 18) {
          chosenAlong = bounds.minAlong + 22;
          chosenTravelSign = 1;
        } else if (chosenAlong >= bounds.maxAlong - 18) {
          chosenAlong = bounds.maxAlong - 22;
          chosenTravelSign = -1;
        }
      }

      const candidateX = chosenAxis === 'ns' ? perpCenter : chosenAlong;
      const candidateZ = chosenAxis === 'ns' ? chosenAlong : perpCenter;
      const distToBike = Math.hypot(candidateX - playerWorldX, candidateZ - playerWorldZ);

      const minAllowedDist = preferNear
        ? 195
        : isShuttleOrTransit
          ? 548
          : 548;
      const maxAllowedDist = preferNear ? 538 : 624;

      const blockedByView = isBlockedByPlayerView(candidateX, candidateZ, preferNear);

      const crowded =
        blockedByView ||
        distToBike < minAllowedDist ||
        distToBike > maxAllowedDist ||
        existingCars.some(
          (other) =>
            other !== car &&
            other.convoyId !== car.convoyId &&
            other.axis === chosenAxis &&
            other.gridLine === chosenGridLine &&
            other.travelSign === chosenTravelSign &&
            Math.abs(other.laneOffset - chosenLaneOffset) < 2.1 &&
            Math.abs(other.alongCoord - chosenAlong) <
              (car.convoyId > 0 ? 52 : car.isHeavyTransit ? 26 : 16.5)
        );

      if (!crowded) {
        placedCleanly = true;
        break;
      }
    }

    // Guaranteed safe deterministic fallback: place directly behind player on parallel corridor outside visibility
    if (!placedCleanly) {
      chosenAxis = domAxis;
      const baseLine = chosenAxis === 'ns' ? centerIx : centerIz;
      const lineOffsets = [0, -1, 1];
      chosenGridLine = baseLine + lineOffsets[car.vehicleUid % lineOffsets.length];
      chosenLaneIdx =
        car.kind === 'gazelle_marshrutka'
          ? 2
          : pickLegalLaneIdx(chosenAxis, chosenGridLine);
      chosenLaneOffset = RIGHT_SIDE_LANES[chosenLaneIdx];
      const refAlong = chosenAxis === 'ns' ? playerWorldZ : playerWorldX;
      const axisFwdComp = chosenAxis === 'ns' ? pFwdZ : pFwdX;
      const behindSign: -1 | 1 = axisFwdComp >= 0 ? -1 : 1;
      const perpDist = Math.abs(
        chosenGridLine * CITY_BLOCK_PITCH - (chosenAxis === 'ns' ? playerWorldX : playerWorldZ)
      );
      const safeDist = preferNear ? 235 + Math.random() * 115 : 558 + Math.random() * 28;
      const alongMag =
        perpDist < safeDist - 40
          ? Math.sqrt(safeDist * safeDist - perpDist * perpDist)
          : safeDist;
      chosenAlong = refAlong + behindSign * Math.max(preferNear ? 205 : 440, alongMag);
      chosenTravelSign = (-behindSign) as -1 | 1;
    }

    const baseSpeed =
      car.convoyId > 0
        ? 64
        : bp.minBaseKmh + Math.random() * (bp.maxBaseKmh - bp.minBaseKmh);

    car.axis = chosenAxis;
    car.gridLine = chosenGridLine;
    car.travelSign = chosenTravelSign;
    car.laneIndex = chosenLaneIdx;
    car.targetLaneIndex = chosenLaneIdx;
    car.laneOffset = chosenLaneOffset;
    car.targetLaneOffset = chosenLaneOffset;
    car.alongCoord = chosenAlong;
    car.baseSpeed = baseSpeed;
    car.speed = baseSpeed;
    car.passed = false;
    car.nearMissCooldown = 0;
    car.signalDir = 0;
    car.signalTimer = 0;
    car.isBraking = false;
    car.turnPhase = 'none';
    car.turnDir = 0;
    car.turnProgress = 0;
    car.lastTurnedInterKey = '';
    car.servicePhase = 'none';
    car.serviceTimer = 0;
    car.serviceProgress = 0;
    car.activeServiceZoneKey = '';
    car.laneChangeCooldown = car.convoyId > 0 ? 999 : 3.5 + Math.random() * 5;
    car.knockbackVelX = 0;
    car.knockbackVelZ = 0;
    car.passByCooldown = 0;
    car.isGaiInspection = false;
    car.isTerminalTurnaround = false;

    car.car3d.setBrakeLights(false);
    for (const lb of car.leftBlinkers) lb.visible = false;
    for (const rb of car.rightBlinkers) rb.visible = false;

    updateTrafficWorldPose(car);
    car.group.scale.setScalar(car.baseScale);

    if (car.convoyId > 0 && car.convoyRole === 'lead') {
      for (let i = 0; i < existingCars.length; i++) {
        const other = existingCars[i];
        if (other !== car && other.convoyId === car.convoyId) {
          snapFollowerToLead(other, car, preferNear);
        }
      }
    }
  };

  const createTrafficVehicle = (
    index: number,
    forcedKind?: TrafficKind
  ): TrafficVehicle => {
    const kind =
      forcedKind ??
      FULL_NEON_DRIFT_TRAFFIC_ROSTER[index % FULL_NEON_DRIFT_TRAFFIC_ROSTER.length];
    const bp = TRAFFIC_BLUEPRINTS[kind];

    // Prime-stride rainbow color indexing guarantees every vehicle gets a distinct, vivid hue!
    const kindSalt = kind.charCodeAt(0) + kind.charCodeAt(kind.length - 1);
    const bodyHex = bp.palette[(index * 5 + kindSalt) % bp.palette.length];
    const neonHex = bp.neonPalette[(index + kindSalt) % bp.neonPalette.length];
    const tuning = buildVehicleTuning(bp, index, bodyHex, neonHex);

    // Subtle realistic 5-12% size variation per class & vehicle while preserving 1.0x reference proportions
    const scaleStep = ((index * 37 + kindSalt) % 11) / 10;
    const baseScale = bp.minScale + scaleStep * (bp.maxScale - bp.minScale);

    // Assign deterministic individual route for City Buses, Trolleybuses & Gazelle Marshrutkas!
    const assignedTransitRoute =
      kind === 'city_bus'
        ? pickRouteForTransitKind('bus', index)
        : kind === 'trolleybus'
          ? pickRouteForTransitKind('trolley', index)
          : kind === 'gazelle_marshrutka'
            ? pickRouteForTransitKind('marshrutka', index)
            : undefined;

    // enableLights = false (zero PointLight uniform cost), showLightCones = true (full xenon asphalt cones & volumetric beams!)
    const car3d = createCar3D(
      bp.chassisId,
      bodyHex,
      neonHex,
      false,
      tuning,
      true,
      assignedTransitRoute?.id
    );

    const wrapper = new THREE.Group();
    wrapper.add(car3d.group);
    wrapper.scale.setScalar(baseScale);

    const blinkerMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ffb800').multiplyScalar(1.18),
      })
    );
    const leftBlinkers: THREE.Mesh[] = [];
    const rightBlinkers: THREE.Mesh[] = [];

    const bx = Math.max(0.42, car3d.collisionHalfWidth - 0.16);
    const bzFront = car3d.collisionHalfLength - 0.04;
    const bzRear = -car3d.collisionHalfLength + 0.04;
    const by =
      bp.chassisId === 'cyber_moto' || bp.chassisId === 'atv_quad' ? 0.86 : 0.66;

    for (const bz of [bzFront, bzRear]) {
      const bl = new THREE.Mesh(blinkerGeo, blinkerMat);
      bl.position.set(-bx, by, bz);
      bl.visible = false;
      car3d.group.add(bl);
      leftBlinkers.push(bl);

      const br = new THREE.Mesh(blinkerGeo, blinkerMat);
      br.position.set(bx, by, bz);
      br.visible = false;
      car3d.group.add(br);
      rightBlinkers.push(br);
    }

    // Assign VIP Mayor Motorcade formation roles (Convoy 1: slots 66..69, Convoy 2: slots 70..72)
    let convoyId = 0;
    let convoyRole: 'none' | 'lead' | 'vip' | 'tail' = 'none';
    let convoyOffsetMeters = 0;
    if (index === 66 && kind === 'mayor_escort') {
      convoyId = 1;
      convoyRole = 'lead';
      convoyOffsetMeters = 0;
    } else if (index === 67 && kind === 'mayor_escort') {
      convoyId = 1;
      convoyRole = 'vip';
      convoyOffsetMeters = 11.8;
    } else if (index === 68 && kind === 'mayor_limo') {
      convoyId = 1;
      convoyRole = 'vip';
      convoyOffsetMeters = 25.4;
    } else if (index === 69 && kind === 'mayor_escort') {
      convoyId = 1;
      convoyRole = 'tail';
      convoyOffsetMeters = 39.0;
    } else if (index === 70 && kind === 'mayor_escort') {
      convoyId = 2;
      convoyRole = 'lead';
      convoyOffsetMeters = 0;
    } else if (index === 71 && kind === 'mayor_limo') {
      convoyId = 2;
      convoyRole = 'vip';
      convoyOffsetMeters = 12.6;
    } else if (index === 72 && kind === 'mayor_escort') {
      convoyId = 2;
      convoyRole = 'tail';
      convoyOffsetMeters = 26.2;
    }

    const vehicle: TrafficVehicle = {
      group: wrapper,
      car3d,
      kind,
      axis: 'ns',
      gridLine: 0,
      travelSign: -1,
      laneOffset: 5.5,
      targetLaneOffset: 5.5,
      alongCoord: -90 - index * 22,
      worldX: 5.5,
      worldZ: -90 - index * 22,
      headingYaw: Math.PI,
      isOncoming: false,
      isEmergency: bp.isEmergency,
      isHeavyTransit: bp.isHeavyTransit,
      speed: bp.minBaseKmh,
      baseSpeed: bp.minBaseKmh,
      laneIndex: 1,
      targetLaneIndex: 1,
      x: 5.5,
      z: -90 - index * 22,
      passed: false,
      nearMissCooldown: 0,
      halfWidth: car3d.collisionHalfWidth * baseScale,
      halfLength: car3d.collisionHalfLength * baseScale,
      roofHeight: car3d.roofHeight * baseScale,
      baseScale,
      laneChangeCooldown: convoyId > 0 ? 999 : 4,
      signalTimer: 0,
      signalDir: 0,
      leftBlinkers,
      rightBlinkers,
      isBraking: false,
      turnPhase: 'none',
      turnDir: 0,
      turnInterIx: 0,
      turnInterIz: 0,
      turnProgress: 0,
      turnArcLength: 18,
      turnStartX: 0,
      turnStartZ: 0,
      turnCtrlX: 0,
      turnCtrlZ: 0,
      turnEndX: 0,
      turnEndZ: 0,
      turnTargetAxis: 'ew',
      turnTargetGridLine: 0,
      turnTargetTravelSign: 1,
      turnTargetAlong: 0,
      lastTurnedInterKey: '',
      servicePhase: 'none',
      serviceTimer: 0,
      serviceProgress: 0,
      serviceStartX: 0,
      serviceStartZ: 0,
      serviceDockX: 0,
      serviceDockZ: 0,
      serviceDockYaw: 0,
      serviceExitX: 0,
      serviceExitZ: 0,
      serviceExitAlong: 0,
      activeServiceZoneKey: '',
      lastServiceZoneKey: '',
      knockbackVelX: 0,
      knockbackVelZ: 0,
      bodyHex,
      passByCooldown: 0,
      convoyId,
      convoyRole,
      convoyOffsetMeters,
      vehicleUid: index + 1,
      transitRouteId: assignedTransitRoute?.id,
      transitRouteNumber: assignedTransitRoute?.number,
      routeLegIndex: 0,
      routeDir: 1,
      isPlayerRouteSister: false,
      isGaiInspection: false,
      isTerminalTurnaround: false,
    };

    return vehicle;
  };

  const respawnOrbInCity = (
    orb: BonusOrb,
    playerWorldX: number,
    playerWorldZ: number,
    preferNear = false
  ) => {
    const centerIx = Math.round(playerWorldX / CITY_BLOCK_PITCH);
    const centerIz = Math.round(playerWorldZ / CITY_BLOCK_PITCH);
    const onNs = Math.random() < 0.5;
    const laneChoices = [-5.5, -1.8, 1.8, 5.5];
    const laneOff = laneChoices[Math.floor(Math.random() * laneChoices.length)];
    const minDist = preferNear ? 95 : 410;
    const maxDist = preferNear ? 340 : 485;

    if (onNs) {
      const ix = centerIx + (Math.floor(Math.random() * 5) - 2);
      const wz =
        playerWorldZ +
        (Math.random() < 0.5 ? -1 : 1) * (minDist + Math.random() * (maxDist - minDist));
      const cx = evalNsRoadAtZ(ix, wz).centerX;
      orb.worldX = cx + laneOff;
      orb.worldZ = wz;
    } else {
      const iz = centerIz + (Math.floor(Math.random() * 5) - 2);
      const wx =
        playerWorldX +
        (Math.random() < 0.5 ? -1 : 1) * (minDist + Math.random() * (maxDist - minDist));
      const cz = evalEwRoadAtX(iz, wx).centerZ;
      orb.worldX = wx;
      orb.worldZ = cz + laneOff;
    }

    orb.x = orb.worldX;
    orb.z = orb.worldZ;
    orb.collected = false;
    orb.group.visible = true;
    orb.group.position.set(orb.worldX, 0.2, orb.worldZ);
  };

  const createBonusOrb = (worldX: number, worldZ: number): BonusOrb => {
    const group = new THREE.Group();
    const coreMesh = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.46, 0)),
      orbCoreMat
    );
    coreMesh.position.y = 0.85;

    const ringMesh = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.72, 0.045, 8, 24)),
      orbRingMat
    );
    ringMesh.position.y = 0.85;

    group.add(coreMesh, ringMesh);
    group.position.set(worldX, 0.2, worldZ);

    return {
      group,
      coreMesh,
      ringMesh,
      worldX,
      worldZ,
      x: worldX,
      z: worldZ,
      collected: false,
    };
  };

  const assignPlayerRouteSisters = (
    existingCars: TrafficVehicle[],
    routeId: string,
    playerWorldX: number,
    playerWorldZ: number,
    playerHeadingYaw?: number
  ) => {
    const route = getTransitRouteById(routeId);
    if (!route || !route.legs || route.legs.length === 0) return;

    // Clear previous sisters first
    for (let i = 0; i < existingCars.length; i++) {
      existingCars[i].isPlayerRouteSister = false;
    }

    const marshCars = existingCars.filter((c) => c.kind === 'gazelle_marshrutka');
    if (marshCars.length === 0) return;

    const leg0 = route.legs[0];

    // Place BOTH sister marshrutkas strictly BEHIND the player so the road ahead starts completely clear!
    const sisterOffsetsBehind = [155, 255];
    for (let sIdx = 0; sIdx < Math.min(2, marshCars.length); sIdx++) {
      const sisterCar = marshCars[sIdx];
      sisterCar.transitRouteId = route.id;
      sisterCar.transitRouteNumber = route.number;
      sisterCar.isPlayerRouteSister = true;
      sisterCar.car3d.setTransitRoute?.(route.id);
      sisterCar.axis = leg0.axis;
      sisterCar.gridLine = leg0.gridLine;
      sisterCar.routeLegIndex = 0;
      sisterCar.routeDir = 1;
      sisterCar.travelSign = leg0.travelSign;
      sisterCar.alongCoord = leg0.startAlong - leg0.travelSign * sisterOffsetsBehind[sIdx];
      sisterCar.laneIndex = 2;
      sisterCar.targetLaneIndex = 2;
      sisterCar.laneOffset = RIGHT_SIDE_LANES[2];
      sisterCar.targetLaneOffset = RIGHT_SIDE_LANES[2];
      sisterCar.speed = 48 + sIdx * 3;
      sisterCar.baseSpeed = 52 + sIdx * 3;
      sisterCar.turnPhase = 'none';
      sisterCar.servicePhase = 'none';
      sisterCar.signalDir = 0;
      sisterCar.lastTurnedInterKey = '';
      sisterCar.group.scale.setScalar(sisterCar.baseScale);
      updateTrafficWorldPose(sisterCar);

      // Verify strict behind-player check relative to actual player position/heading
      const hasYaw = typeof playerHeadingYaw === 'number' && Number.isFinite(playerHeadingYaw);
      const fwdX = hasYaw ? -Math.sin(playerHeadingYaw) : 0;
      const fwdZ = hasYaw ? -Math.cos(playerHeadingYaw) : -1;
      const sisterDist = Math.hypot(sisterCar.worldX - playerWorldX, sisterCar.worldZ - playerWorldZ);
      const fwdDot =
        (sisterCar.worldX - playerWorldX) * fwdX + (sisterCar.worldZ - playerWorldZ) * fwdZ;
      if (fwdDot > -170 || sisterDist < 195) {
        respawnTrafficVehicleInCity(
          sisterCar,
          playerWorldX,
          playerWorldZ,
          existingCars,
          true,
          playerHeadingYaw
        );
      }
    }
  };

  const clearPlayerRouteSisters = (existingCars: TrafficVehicle[]) => {
    for (let i = 0; i < existingCars.length; i++) {
      existingCars[i].isPlayerRouteSister = false;
    }
  };

  return {
    warmUpProfilesStep,
    createTrafficVehicle,
    respawnTrafficVehicleInCity,
    assignPlayerRouteSisters,
    clearPlayerRouteSisters,
    updateTrafficWorldPose,
    createBonusOrb,
    respawnOrbInCity,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
