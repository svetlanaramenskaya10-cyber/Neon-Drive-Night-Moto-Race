import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TrafficChassisId } from './neonDrift/coreStub';
import {
  appendTree3D,
  getBlockBillboardPlacements,
  getBlockLandscapeColliders,
  selectBlockLandscapeIndex,
  TreeSpecies,
} from './streetProps';

import type { RoadAxis, TrafficKind } from './types';
import { isCanalBlock } from './roadCurve';

export const BUILDING_ARCHETYPE_COUNT = 67;

export interface BuildingArchetypeTemplate {
  id: number;
  label: string;
  /** Matte architectural concrete, brick, stucco, canopies, 3D tires, hydraulic lifts, planes, trains & trees */
  solidGeo: THREE.BufferGeometry;
  /** Warm/cool lit apartment/office window grid — ONLY on residential/hotel/tower/hospital/mall buildings */
  windowGeo: THREE.BufferGeometry | null;
  /** Crisp 2048x2048 48-tile HD atlas for storefronts, rooftop signs, fuel totems, terminals & civic banners */
  signGeo: THREE.BufferGeometry | null;
  /** Self-lit neon trims, wash-bay arches, rooftop sign halos, diagnostic screens, Red Cross & beacons */
  accentGeo: THREE.BufferGeometry | null;
  /** High-detail marked/weathered parking lot & service bay asphalt pad */
  asphaltGeo: THREE.BufferGeometry | null;
  /** Street-art & urban mural decals hugging brick/concrete flank walls (1 shared material) */
  graffitiGeo: THREE.BufferGeometry | null;
}

function hashPlot(bx: number, bz: number, q: number, salt = 0): number {
  let h =
    (Math.imul(bx | 0, 374761393) +
      Math.imul(bz | 0, 668265263) +
      Math.imul(q | 0, 2246822519) +
      Math.imul(salt | 0, 1442695041)) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic spatial bijection across 25 diverse urban archetypes:
 * - Supermarkets (3 chains): 3 (МАРКЕТ 24), 20 (EURO MARKET), 21 (ГЛОБУС FRESH)
 * - Gas Stations (3 chains): 2 (HYPERCHARGE АЗС), 22 (SEVER OIL), 23 (APEX FUEL 102)
 * - Car Washes (2 chains):   0 (АКВА МОЙКА 24/7), 24 (FOAM LAB МОЙКА)
 * - СТО + Tires + Upgrades:  5 (APEX TIRE & СТО), 7 (ПРОФИ СТО · ШИНЫ 24)
 * - Street venues, cozy apartments & skyline towers: 1, 4, 6, 8..19
 *
 * Also guarantees flagship showcase venues right along Central Avenue (ix = 0) at launch!
 */
export function selectBuildingArchetypeIndex(
  blockX: number,
  blockZ: number,
  quadrant: number // 0..3
): number {
  // Launch showcase along Central Avenue (ix = 0, rider starts at z = -48 heading -Z) & Central District:
  // Preserved pit-stop & interactive venues right on Central Avenue:
  if (blockX === 0 && blockZ === -1 && quadrant === 2) return 3; // МАРКЕТ 24
  if (blockX === -1 && blockZ === -1 && quadrant === 1) return 5; // APEX TIRE & СТО
  if (blockX === 0 && blockZ === -2 && quadrant === 2) return 0; // АКВА МОЙКА 24/7
  if (blockX === -1 && blockZ === -2 && quadrant === 1) return 22; // SEVER OIL АЗС
  if (blockX === 0 && blockZ === -1 && quadrant === 0) return 20; // EURO MARKET
  if (blockX === -1 && blockZ === -1 && quadrant === 3) return 23; // APEX FUEL 102
  if (blockX === 0 && blockZ === 0 && quadrant === 2) return 21; // ГЛОБУС FRESH
  if (blockX === -1 && blockZ === 0 && quadrant === 1) return 7; // ПРОФИ СТО · ШИНЫ 24

  // Prime Showcase Megapolis Landmarks, Civic Buildings, Emergency Bases & Transit Hubs around Center:
  if (blockX === 0 && blockZ === 0 && quadrant === 0) return 25; // ЗДАНИЕ МЭРИИ — АДМИНИСТРАЦИЯ ГОРОДА
  if (blockX === -1 && blockZ === 0 && quadrant === 3) return 35; // ЦЕНТРАЛЬНЫЙ БАНК
  if (blockX === 0 && blockZ === 0 && quadrant === 3) return 34; // ЮВЕЛИРНЫЙ ДОМ «КРИСТАЛЛ»
  if (blockX === -1 && blockZ === -1 && quadrant === 0) return 33; // ВЫСОТНЫЙ ТРЦ «ГАЛЕРЕЯ ПЛАЗА»
  if (blockX === 0 && blockZ === -1 && quadrant === 1) return 30; // ПЕЧЬ-ПИЦЦЕРИЯ NAPOLI (+ мурал)
  if (blockX === 0 && blockZ === -1 && quadrant === 3) return 31; // САЛОН КРАСОТЫ & SPA AURORA
  if (blockX === -1 && blockZ === -1 && quadrant === 2) return 39; // НОЧНОЙ КЛУБ ECLIPSE & ROMA PIZZA (+ граффити)
  if (blockX === 0 && blockZ === -2 && quadrant === 0) return 14; // ЖИЛОЙ ДОМ (с вызовом Скорой и носилками!)
  if (blockX === -1 && blockZ === -2 && quadrant === 3) return 26; // ГОРОДСКАЯ БОЛЬНИЦА №1 · СКОРАЯ 103
  if (blockX === 0 && blockZ === -3 && quadrant === 2) return 27; // ПОЖАРНАЯ ЧАСТЬ №1 · МЧС 101 (на Центр. пр-те!)
  if (blockX === -1 && blockZ === -3 && quadrant === 1) return 28; // УПРАВЛЕНИЕ ПОЛИЦИИ · УЧАСТОК 102 (на Центр. пр-те!)
  if (blockX === 0 && blockZ === -3 && quadrant === 0) return 29; // ГОРОДСКОЕ ТАКСИ 24/7 · ТАКСОПАРК
  if (blockX === -1 && blockZ === -2 && quadrant === 0) return 49; // HYPER MOTORS · АВТОМАГАЗИН
  if (blockX === 0 && blockZ === -2 && quadrant === 1) return 48; // PRESTIGE AUTO GALLERY · АВТОСАЛОН
  if (blockX === 0 && blockZ === 1 && quadrant === 2) return 48; // PRESTIGE AUTO GALLERY (на Центр. пр-те!)
  if (blockX === -1 && blockZ === 1 && quadrant === 1) return 49; // HYPER MOTORS (на Центр. пр-те!)
  if (blockX === 0 && blockZ === -4 && quadrant === 2) return 48; // PRESTIGE AUTO GALLERY (северный пр-т)
  if (blockX === -1 && blockZ === -4 && quadrant === 1) return 49; // HYPER MOTORS (северный пр-т)
  if (blockX === 1 && blockZ === -1 && quadrant === 0) return 32; // СПОРТКОМПЛЕКС ОЛИМПИЯ
  if (blockX === 1 && blockZ === -1 && quadrant === 2) return 1; // НОЧНОЙ КЛУБ PULSE
  if (blockX === 1 && blockZ === -2 && quadrant === 2) return 37; // ЦЕНТРАЛЬНЫЙ Ж/Д ВОКЗАЛ (с экспрессом!)
  if (blockX === 1 && blockZ === 0 && quadrant === 2) return 38; // ГОРОДСКОЙ АВТОВОКЗАЛ (с автобусами!)
  if (blockX === -2 && blockZ === -2 && quadrant === 1) return 36; // МЕЖДУНАРОДНЫЙ АЭРОПОРТ · ТЕРМИНАЛ A (с лайнером!)
  if (blockX === 1 && blockZ === -3 && quadrant === 2) return 36; // АЭРОПОРТ · СЕВЕРНЫЙ ТЕРМИНАЛ
  if (blockX === 0 && blockZ === -2 && quadrant === 3) return 64; // МОЙ МОТО- И АВТОГАРАЖ У ДОМА
  if (blockX === 0 && blockZ === -5 && quadrant === 2) return 65; // ЗАГОРОДНАЯ ДАЧА НА ОКРАИНЕ (северный пр-т)
  if (blockX === -1 && blockZ === -3 && quadrant === 3) return 66; // АВТОРЫНОК «НОЧНОЙ БАЗАР» (на Центр. пр-те!)
  if (blockX === 1 && blockZ === -1 && quadrant === 1) return 41; // ГОРОДСКАЯ БИБЛИОТЕКА · ДОМ КНИГИ
  if (blockX === -1 && blockZ === 0 && quadrant === 2) return 42; // GRAND STEAKHOUSE · РЕСТОРАН
  if (blockX === 1 && blockZ === -1 && quadrant === 3) return 43; // SAKURA RAMEN & SUSHI
  if (blockX === -1 && blockZ === 0 && quadrant === 0) return 44; // АПТЕКА 24/7 · ЗДОРОВЬЕ
  if (blockX === 1 && blockZ === 0 && quadrant === 0) return 45; // КИНОТЕАТР ПРЕМЬЕРА · IMAX
  if (blockX === 0 && blockZ === 0 && quadrant === 1) return 46; // ROYAL PALACE HOTEL 5★
  if (blockX === -1 && blockZ === -2 && quadrant === 2) return 47; // БУЛОЧНАЯ ПАРИЖАНКА

  // Showcase Education, Amusement Park, Casino, Cyber Club & Multi-Story Residential Houses around Central District:
  if (blockX === 1 && blockZ === -2 && quadrant === 0) return 53; // ПАРК АТТРАКЦИОНОВ «ЛУНА-ПАРК»
  if (blockX === 0 && blockZ === 1 && quadrant === 0) return 53; // ПАРК АТТРАКЦИОНОВ «ЛУНА-ПАРК» (Центр. пр-т!)
  if (blockX === -1 && blockZ === 1 && quadrant === 3) return 54; // КАЗИНО «ROYAL FORTUNE» (Центр. пр-т!)
  if (blockX === 0 && blockZ === -3 && quadrant === 3) return 54; // КАЗИНО «ROYAL FORTUNE» (северный пр-т!)
  if (blockX === 0 && blockZ === 1 && quadrant === 3) return 55; // КОМПЬЮТЕРНЫЙ КЛУБ «CYBER ARENA 24/7»
  if (blockX === -1 && blockZ === -3 && quadrant === 2) return 55; // КОМПЬЮТЕРНЫЙ КЛУБ «CYBER ARENA 24/7»
  if (blockX === 1 && blockZ === 0 && quadrant === 3) return 50; // ШКОЛА №1 · ГИМНАЗИЯ
  if (blockX === 1 && blockZ === 0 && quadrant === 1) return 51; // ДЕТСКИЙ САД «СОЛНЫШКО»
  if (blockX === -1 && blockZ === 1 && quadrant === 0) return 52; // ГОСУДАРСТВЕННЫЙ УНИВЕРСИТЕТ
  if (blockX === 0 && blockZ === 1 && quadrant === 1) return 15; // ЖИЛОЙ ДОМ С ПОДЪЕЗДАМИ (юг Центр. пр-та)
  if (blockX === 1 && blockZ === -2 && quadrant === 1) return 16; // ЖИЛОЙ ДОМ С ПОДЪЕЗДАМИ (восточный квартал)

  // Showcase Venue: Orthodox Cathedral with 5 Golden Onion Domes & Bell Tower
  if (blockX === 1 && blockZ === 1 && quadrant === 0) return 56; // КАФЕДРАЛЬНЫЙ СОБОР СВЯТИТЕЛЯ НИКОЛАЯ

  // 2 Additional Showcase Branded Pizzerias (4 total distinct chains across the city!)
  if (blockX === -1 && blockZ === 1 && quadrant === 2) return 62; // MILANO EXPRESS PIZZERIA
  if (blockX === 0 && blockZ === -3 && quadrant === 1) return 63; // TOKYO CYBER SLICE

  // Additional Deterministic Multi-Story Residential Apartment Buildings for Realistic Door-to-Door Pizza Delivery
  if (blockX === 1 && blockZ === -2 && quadrant === 3) return 14; // ЖИЛОЙ ДОМ (Восточный проезд)
  if (blockX === -2 && blockZ === -1 && quadrant === 1) return 15; // ЖИЛОЙ ДОМ (Западная аллея)
  if (blockX === -2 && blockZ === 0 && quadrant === 1) return 16; // ЖИЛОЙ ДОМ (Старый квартал)
  if (blockX === 1 && blockZ === 1 && quadrant === 2) return 14; // ЖИЛОЙ ДОМ (Соборная набережная)
  if (blockX === -1 && blockZ === -4 && quadrant === 3) return 15; // ЖИЛОЙ ДОМ (Северный бульвар)

  const perm56 = [
    0, 25, 48, 14, 53, 26, 3, 40, 33, 27, 50, 5, 44, 31,
    28, 15, 54, 29, 41, 32, 34, 2, 51, 42, 35, 37, 6, 38,
    20, 49, 55, 39, 43, 16, 22, 7, 45, 52, 11, 24, 4, 36,
    21, 46, 8, 17, 23, 47, 9, 18, 10, 19, 12, 13, 30, 1,
  ];
  const raw =
    (((blockX * 13 + quadrant * 7 + blockZ * 19 + ((blockX ^ blockZ) & 7) * 5) % 56) + 56) % 56;
  return perm56[raw];
}

export function isSupermarketArchetype(archIdx: number): boolean {
  return archIdx === 3 || archIdx === 20 || archIdx === 21;
}

export function isGasStationArchetype(archIdx: number): boolean {
  return archIdx === 2 || archIdx === 22 || archIdx === 23;
}

export function isCarWashArchetype(archIdx: number): boolean {
  return archIdx === 0 || archIdx === 24;
}

export function isStoArchetype(archIdx: number): boolean {
  return archIdx === 5 || archIdx === 7;
}

export function isCarDealershipArchetype(archIdx: number): boolean {
  return archIdx === 48 || archIdx === 49;
}

export function isPlayerGarageArchetype(archIdx: number): boolean {
  return archIdx === 64;
}

export function isCountryDachaArchetype(archIdx: number): boolean {
  return archIdx === 65;
}

export function isAutoMarketArchetype(archIdx: number): boolean {
  return archIdx === 66;
}

export function isResidentialHouseArchetype(archIdx: number): boolean {
  return archIdx === 14 || archIdx === 15 || archIdx === 16;
}

export function isCinemaArchetype(archIdx: number): boolean {
  return archIdx === 10 || archIdx === 45;
}

export function isAmusementParkArchetype(archIdx: number): boolean {
  return archIdx === 53;
}

export function isCasinoArchetype(archIdx: number): boolean {
  return archIdx === 54;
}

export function isPcClubArchetype(archIdx: number): boolean {
  return archIdx === 55;
}

export function isRestaurantDriveThruArchetype(archIdx: number): boolean {
  return archIdx === 42;
}

export function isPizzeriaArchetype(archIdx: number): boolean {
  return archIdx === 30 || archIdx === 39 || archIdx === 62 || archIdx === 63;
}

export function getVenueChainName(archIdx: number): string {
  switch (archIdx) {
    case 0:
      return 'АКВА МОЙКА 24/7';
    case 24:
      return 'FOAM LAB МОЙКА';
    case 2:
      return 'HYPERCHARGE АЗС';
    case 22:
      return 'SEVER OIL · СЕВЕРНЕФТЬ';
    case 23:
      return 'APEX FUEL 102';
    case 3:
      return 'МАРКЕТ 24';
    case 20:
      return 'EURO MARKET';
    case 21:
      return 'ГЛОБУС FRESH';
    case 5:
      return 'APEX TIRE & СТО';
    case 7:
      return 'ПРОФИ СТО · ШИНЫ 24';
    case 25:
      return 'МЭРИЯ · АДМИНИСТРАЦИЯ ГОРОДА';
    case 26:
      return 'ГОРОДСКАЯ БОЛЬНИЦА №1 · СКОРАЯ 103';
    case 27:
      return 'ПОЖАРНАЯ ЧАСТЬ №1 · МЧС 101';
    case 28:
      return 'УПРАВЛЕНИЕ ПОЛИЦИИ · УЧАСТОК 102';
    case 29:
      return 'ГОРОДСКОЕ ТАКСИ 24/7 · ТАКСОПАРК';
    case 30:
      return 'NAPOLI ПЕЧЬ-ПИЦЦЕРИЯ';
    case 31:
      return 'AURORA BEAUTY & SPA';
    case 32:
      return 'СПОРТКОМПЛЕКС ОЛИМПИЯ';
    case 33:
      return 'ГАЛЕРЕЯ ПЛАЗА · ТРЦ';
    case 34:
      return 'ЮВЕЛИРНЫЙ ДОМ «КРИСТАЛЛ»';
    case 35:
      return 'ЦЕНТРАЛЬНЫЙ БАНК';
    case 36:
      return 'МЕЖДУНАРОДНЫЙ АЭРОПОРТ · ТЕРМИНАЛ A';
    case 37:
      return 'ЦЕНТРАЛЬНЫЙ Ж/Д ВОКЗАЛ';
    case 38:
      return 'ГОРОДСКОЙ АВТОВОКЗАЛ';
    case 39:
      return 'ECLIPSE CLUB & ROMA PIZZA';
    case 40:
      return 'СТОМАТОЛОГИЯ · DENTAL CLINIC 24';
    case 41:
      return 'ГОРОДСКАЯ БИБЛИОТЕКА · ДОМ КНИГИ';
    case 42:
      return 'GRAND STEAK & DRIVE-THRU';
    case 43:
      return 'SAKURA RAMEN & SUSHI';
    case 44:
      return 'АПТЕКА 24/7 · ЗДОРОВЬЕ';
    case 10:
      return 'КИНОТЕАТР ЗВЕЗДА';
    case 45:
      return 'КИНОТЕАТР ПРЕМЬЕРА · IMAX';
    case 46:
      return 'ROYAL PALACE HOTEL 5★';
    case 47:
      return 'БУЛОЧНАЯ ПАРИЖАНКА';
    case 48:
      return 'PRESTIGE AUTO GALLERY · АВТОСАЛОН';
    case 49:
      return 'HYPER MOTORS · АВТОМАГАЗИН';
    case 50:
      return 'ШКОЛА №1 · ГИМНАЗИЯ';
    case 51:
      return 'ДЕТСКИЙ САД «СОЛНЫШКО»';
    case 52:
      return 'ГОСУДАРСТВЕННЫЙ УНИВЕРСИТЕТ';
    case 53:
      return 'ПАРК АТТРАКЦИОНОВ «ЛУНА-ПАРК»';
    case 54:
      return 'КАЗИНО «ROYAL FORTUNE»';
    case 55:
      return 'КОМПЬЮТЕРНЫЙ КЛУБ «CYBER ARENA 24/7»';
    case 56:
      return 'КАФЕДРАЛЬНЫЙ СОБОР СВЯТИТЕЛЯ НИКОЛАЯ';
    case 57:
      return 'ЧАСТНЫЙ СЕКТОР · КОТТЕДЖ С ПИРАМИДАЛЬНОЙ КРЫШЕЙ';
    case 58:
      return 'ЧАСТНЫЙ СЕКТОР · ДВУХЭТАЖНЫЙ ДОМ С МАНСАРДОЙ';
    case 59:
      return 'VIP-РЕСТОРАН GRAND METROPOL';
    case 60:
      return 'ШАУРМА & ГРИЛЬ 24 / СТОЛОВАЯ';
    case 61:
      return 'ТРАТТОРИЯ УЮТНЫЙ ДВОРИК';
    case 62:
      return 'MILANO EXPRESS PIZZERIA';
    case 63:
      return 'TOKYO CYBER SLICE';
    case 64:
      return 'МОЙ МОТО- И АВТОГАРАЖ У ДОМА';
    case 65:
      return 'ЗАГОРОДНАЯ ДАЧА НА ОКРАИНЕ';
    case 66:
      return 'АВТОРЫНОК «НОЧНОЙ БАЗАР»';
    default:
      return 'ГОРОДСКОЙ ОБЪЕКТ';
  }
}

/* ============================================================================
   1. HIGH-DEFINITION 2048x2048 (4 COLS x 12 ROWS = 48 TILES) VENUE & CIVIC SIGN ATLAS
   ============================================================================ */

type SignTileStyle =
  | 'wash'
  | 'club'
  | 'retail'
  | 'diner'
  | 'garage'
  | 'cinema'
  | 'parking'
  | 'rooftop'
  | 'totem_fuel'
  | 'totem_market'
  | 'tire_banner'
  | 'bank_fx';

interface VenueTileSpec {
  bg: string;
  headerBg: string;
  accent: string;
  title: string;
  sub: string;
  windowTone: string;
  style: SignTileStyle;
  pizzaBrandLogo?: 'napoli' | 'roma' | 'milano' | 'tokyo';
}

const VENUE_TILES: VenueTileSpec[] = [
  // 0: Aqua Car Wash 24/7
  {
    bg: '#0b1929',
    headerBg: '#0284c7',
    accent: '#38bdf8',
    title: 'АКВА МОЙКА 24/7',
    sub: 'АКТИВНАЯ ПЕНА · ГОРЯЧИЙ ВОСК · ОСМОС',
    windowTone: '#7dd3fc',
    style: 'wash',
  },
  // 1: Night Club Pulse
  {
    bg: '#10071e',
    headerBg: '#4c1d95',
    accent: '#f43f5e',
    title: 'PULSE CLUB',
    sub: 'HOUSE · TECHNO · LOUNGE BAR',
    windowTone: '#e879f9',
    style: 'club',
  },
  // 2: Gas / Hypercharge Station
  {
    bg: '#091820',
    headerBg: '#0d9488',
    accent: '#2dd4bf',
    title: 'HYPERCHARGE АЗС',
    sub: '98 ULTIMATE · EV 350 КВТ · КАФЕ 24Ч',
    windowTone: '#fef3c7',
    style: 'retail',
  },
  // 3: Supermarket МАРКЕТ 24
  {
    bg: '#0f1f1b',
    headerBg: '#059669',
    accent: '#34d399',
    title: 'МАРКЕТ 24',
    sub: 'СВЕЖИЕ ПРОДУКТЫ · ПЕКАРНЯ · НАПИТКИ',
    windowTone: '#fde68a',
    style: 'retail',
  },
  // 4: Retro Burger Diner
  {
    bg: '#231215',
    headerBg: '#e11d48',
    accent: '#fbbf24',
    title: 'STAR BURGER',
    sub: 'БУРГЕРЫ · КАРТОФЕЛЬ · КОКТЕЙЛИ 24Ч',
    windowTone: '#fed7aa',
    style: 'diner',
  },
  // 5: APEX TIRE & СТО
  {
    bg: '#14151c',
    headerBg: '#dc2626',
    accent: '#fbbf24',
    title: 'APEX TIRE & СТО',
    sub: 'ШИНЫ · ДИСКИ · РЕМОНТ · АПГРЕЙД АВТО',
    windowTone: '#fde68a',
    style: 'garage',
  },
  // 6: Velvet Lounge & Karaoke
  {
    bg: '#1c0d18',
    headerBg: '#9d174d',
    accent: '#f472b6',
    title: 'VELVET LOUNGE',
    sub: 'КОКТЕЙЛЬ-БАР · ТЕРРАСА · DJ',
    windowTone: '#fbcfe8',
    style: 'club',
  },
  // 7: ПРОФИ СТО · ШИНЫ 24
  {
    bg: '#171923',
    headerBg: '#d97706',
    accent: '#38bdf8',
    title: 'ПРОФИ СТО · ШИНЫ',
    sub: 'ШИНОМОНТАЖ · ПОДЪЕМНИК · ЧИП-ТЮНИНГ',
    windowTone: '#fef08a',
    style: 'garage',
  },
  // 8: Corner Coffee & Bakery
  {
    bg: '#1f1713',
    headerBg: '#15803d',
    accent: '#fde68a',
    title: 'КОФЕ И ВЫПЕЧКА',
    sub: 'ЭСПРЕССО · КРУАССАНЫ · ДЕСЕРТЫ',
    windowTone: '#ffedd5',
    style: 'diner',
  },
  // 9: Electronics Store
  {
    bg: '#0f172a',
    headerBg: '#1d4ed8',
    accent: '#38bdf8',
    title: 'CYBER TECH',
    sub: 'СМАРТФОНЫ · АУДИО · ИГРОВЫЕ ПК',
    windowTone: '#dbeafe',
    style: 'retail',
  },
  // 10: Pharmacy 24h
  {
    bg: '#0d211a',
    headerBg: '#16a34a',
    accent: '#4ade80',
    title: '+ АПТЕКА 24 +',
    sub: 'ДЕЖУРНАЯ АПТЕКА · ОПТИКА',
    windowTone: '#dcfce7',
    style: 'retail',
  },
  // 11: Cinema IMAX
  {
    bg: '#18122b',
    headerBg: '#7e22ce',
    accent: '#fcd34d',
    title: 'КИНОТЕАТР ЗВЕЗДА',
    sub: 'ПРЕМЬЕРЫ · IMAX ЛАЗЕР · НОЧНЫЕ СЕАНСЫ',
    windowTone: '#fef08a',
    style: 'cinema',
  },
  // 12: Fitness Gym 24h
  {
    bg: '#141a1f',
    headerBg: '#4d7c0f',
    accent: '#a3e635',
    title: 'IRON GYM 24H',
    sub: 'ФИТНЕС · БОКС · КАРДИО-ЗОНА',
    windowTone: '#ecfccb',
    style: 'retail',
  },
  // 13: Multi-Level Parking
  {
    bg: '#111827',
    headerBg: '#0369a1',
    accent: '#38bdf8',
    title: 'P  ПАРКИНГ 24',
    sub: 'СВОБОДНЫЕ МЕСТА · 4 УРОВНЯ',
    windowTone: '#bae6fd',
    style: 'parking',
  },
  // 14: Bowling & Arcade
  {
    bg: '#160f29',
    headerBg: '#6d28d9',
    accent: '#22d3ee',
    title: 'COSMO BOWL',
    sub: 'БОУЛИНГ · АРКАДНЫЕ АВТОМАТЫ · БАР',
    windowTone: '#f5d0fe',
    style: 'club',
  },
  // 15: Grand Hotel Lobby & Boutique
  {
    bg: '#1c1917',
    headerBg: '#92400e',
    accent: '#fde68a',
    title: 'GRAND HOTEL',
    sub: 'РЕСТОРАН · БУТИК · КОНСЬЕРЖ',
    windowTone: '#fef3c7',
    style: 'diner',
  },
  // 16: Rooftop Sign МАРКЕТ 24
  {
    bg: '#042f2e',
    headerBg: '#059669',
    accent: '#6ee7b7',
    title: 'МАРКЕТ 24',
    sub: 'КРУГЛОСУТОЧНЫЙ СУПЕРМАРКЕТ · ПАРКОВКА',
    windowTone: '#fde68a',
    style: 'rooftop',
  },
  // 17: EURO MARKET Storefront
  {
    bg: '#18181b',
    headerBg: '#be123c',
    accent: '#fda4af',
    title: 'EURO MARKET',
    sub: 'ФЕРМЕРСКИЕ ПРОДУКТЫ · ДЕЛИКАТЕСЫ · 24/7',
    windowTone: '#fef3c7',
    style: 'retail',
  },
  // 18: EURO MARKET Rooftop Sign
  {
    bg: '#1f0910',
    headerBg: '#e11d48',
    accent: '#fecdd3',
    title: 'EURO MARKET',
    sub: 'FRESH HYPERMARKET · ОТКРЫТО 24 ЧАСА',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 19: ГЛОБУС FRESH Storefront
  {
    bg: '#1c1510',
    headerBg: '#d97706',
    accent: '#fde68a',
    title: 'ГЛОБУС FRESH',
    sub: 'ГОРЯЧАЯ ПЕКАРНЯ · ФРУКТЫ · КОФЕ С СОБОЙ',
    windowTone: '#ffedd5',
    style: 'retail',
  },
  // 20: ГЛОБУС FRESH Rooftop Sign
  {
    bg: '#271709',
    headerBg: '#ea580c',
    accent: '#fde047',
    title: 'ГЛОБУС FRESH',
    sub: 'ГОРОДСКОЙ ГАСТРОНОМ · ПАРКОВКА 24/7',
    windowTone: '#ffedd5',
    style: 'rooftop',
  },
  // 21: HYPERCHARGE Rooftop Sign
  {
    bg: '#042f2e',
    headerBg: '#0d9488',
    accent: '#5eead4',
    title: 'HYPERCHARGE',
    sub: 'АЗС · 100 ULTIMATE · SUPERFAST EV',
    windowTone: '#ccfbf1',
    style: 'rooftop',
  },
  // 22: SEVER OIL Storefront & Rooftop
  {
    bg: '#081d38',
    headerBg: '#0284c7',
    accent: '#7dd3fc',
    title: 'SEVER OIL',
    sub: 'СЕВЕРНЕФТЬ · АИ-95 · АИ-100 · КАФЕ',
    windowTone: '#e0f2fe',
    style: 'rooftop',
  },
  // 23: APEX FUEL 102 Rooftop Sign
  {
    bg: '#24080c',
    headerBg: '#dc2626',
    accent: '#fbbf24',
    title: 'APEX FUEL 102',
    sub: 'ГОНОЧНОЕ ТОПЛИВО · ЗАКИСЬ N2O · МАРКЕТ',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 24: APEX TIRE & СТО Rooftop Sign
  {
    bg: '#141418',
    headerBg: '#dc2626',
    accent: '#facc15',
    title: 'APEX TIRE & СТО',
    sub: 'ШИНОМОНТАЖ · РЕМОНТ · ТЮНИНГ ЦЕНТР',
    windowTone: '#fef08a',
    style: 'rooftop',
  },
  // 25: ПРОФИ СТО · ШИНЫ 24 Rooftop Sign
  {
    bg: '#171923',
    headerBg: '#d97706',
    accent: '#38bdf8',
    title: 'ПРОФИ СТО · ШИНЫ',
    sub: 'ПРОДАЖА ШИН · ПОДЪЕМНИК · АПГРЕЙД АВТО',
    windowTone: '#fef08a',
    style: 'rooftop',
  },
  // 26: АКВА МОЙКА 24/7 Rooftop Sign
  {
    bg: '#082f49',
    headerBg: '#0284c7',
    accent: '#38bdf8',
    title: 'АКВА МОЙКА 24/7',
    sub: '6 ПОСТОВ · АКТИВНАЯ ПЕНА · ПЫЛЕСОС',
    windowTone: '#e0f2fe',
    style: 'rooftop',
  },
  // 27: FOAM LAB МОЙКА Rooftop Sign
  {
    bg: '#130d26',
    headerBg: '#7c3aed',
    accent: '#34d399',
    title: 'FOAM LAB WASH',
    sub: 'НЕОН-ПЕНА · КВАРЦЕВЫЙ ВОСК · ТУРБОСУШКА',
    windowTone: '#d8b4fe',
    style: 'rooftop',
  },
  // 28: Digital Fuel Price Totem (АИ-95 / АИ-100 / ДТ / N2O)
  {
    bg: '#090d16',
    headerBg: '#0284c7',
    accent: '#38bdf8',
    title: 'ЦЕНЫ АЗС 24/7',
    sub: '95 · 100 · ДТ · N2O',
    windowTone: '#4ade80',
    style: 'totem_fuel',
  },
  // 29: APEX Fuel Price Totem
  {
    bg: '#14090c',
    headerBg: '#dc2626',
    accent: '#fbbf24',
    title: 'APEX RACE FUEL',
    sub: '98 · 102 · N2O',
    windowTone: '#fbbf24',
    style: 'totem_fuel',
  },
  // 30: Tire & Forged Rim Showcase Wall Banner inside СТО
  {
    bg: '#0f131d',
    headerBg: '#dc2626',
    accent: '#facc15',
    title: 'ШИНЫ И ДИСКИ PRO',
    sub: 'SLICK · WET PRO · ENDURO · STAGE 1–5',
    windowTone: '#38bdf8',
    style: 'tire_banner',
  },
  // 31: Supermarket / СТО Customer Parking Totem
  {
    bg: '#091520',
    headerBg: '#059669',
    accent: '#38bdf8',
    title: 'P  ПАРКОВКА 24',
    sub: 'ЗАЕЗД С ПРОСПЕКТА · БЕСПЛАТНО',
    windowTone: '#6ee7b7',
    style: 'totem_market',
  },
  // 32: Здание Мэрии — Администрация Города
  {
    bg: '#0f172a',
    headerBg: '#1e3a8a',
    accent: '#fbbf24',
    title: 'МЭРИЯ ГОРОДА',
    sub: 'АДМИНИСТРАЦИЯ · ГОРОДСКОЙ СОВЕТ',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 33: Городская Больница №1 · Скорая 103
  {
    bg: '#082f49',
    headerBg: '#dc2626',
    accent: '#38bdf8',
    title: 'БОЛЬНИЦА · 103',
    sub: 'ПРИЕМНЫЙ ПОКОЙ · СКОРАЯ ПОМОЩЬ 24/7',
    windowTone: '#e0f2fe',
    style: 'rooftop',
  },
  // 34: Пожарная Часть №1 · МЧС 101
  {
    bg: '#27090d',
    headerBg: '#dc2626',
    accent: '#facc15',
    title: 'ПОЖАРНАЯ ЧАСТЬ 101',
    sub: 'МЧС · СПАСАТЕЛЬНАЯ СЛУЖБА · 24 ЧАСА',
    windowTone: '#fef08a',
    style: 'rooftop',
  },
  // 35: Управление Полиции · Участок 102
  {
    bg: '#09152b',
    headerBg: '#1d4ed8',
    accent: '#7dd3fc',
    title: 'ПОЛИЦИЯ · 102',
    sub: 'ДЕЖУРНАЯ ЧАСТЬ · ПАТРУЛЬНАЯ СЛУЖБА',
    windowTone: '#dbeafe',
    style: 'rooftop',
  },
  // 36: Городское Такси 24/7 · Таксопарк
  {
    bg: '#181408',
    headerBg: '#d97706',
    accent: '#facc15',
    title: 'ТАКСИ ПАРК 24/7',
    sub: 'ДИСПЕТЧЕРСКАЯ · ПОДАЧА АВТО 2 МИН',
    windowTone: '#fef08a',
    style: 'rooftop',
  },
  // 37: Печь-Пиццерия Napoli
  {
    bg: '#24120d',
    headerBg: '#b91c1c',
    accent: '#4ade80',
    title: 'NAPOLI ПИЦЦЕРИЯ',
    sub: 'ДРОВЯНАЯ ПЕЧЬ · ГОРЯЧАЯ ПИЦЦА · ПАСТА',
    windowTone: '#ffedd5',
    style: 'diner',
  },
  // 38: Салон Красоты & SPA Aurora
  {
    bg: '#21101d',
    headerBg: '#be185d',
    accent: '#fbcfe8',
    title: 'AURORA BEAUTY',
    sub: 'САЛОН КРАСОТЫ · СТИЛИСТЫ · SPA УХОД',
    windowTone: '#fdf2f8',
    style: 'retail',
  },
  // 39: Спорткомплекс Олимпия
  {
    bg: '#082026',
    headerBg: '#0891b2',
    accent: '#a3e635',
    title: 'ОЛИМПИЯ СПОРТ',
    sub: 'ТРЕНАЖЕРНЫЙ ЗАЛ · БАССЕЙН · АРЕНА 24/7',
    windowTone: '#ecfeff',
    style: 'rooftop',
  },
  // 40: Высотный ТРЦ «Галерея Плаза»
  {
    bg: '#13112b',
    headerBg: '#4f46e5',
    accent: '#fbbf24',
    title: 'ГАЛЕРЕЯ ПЛАЗА ТРЦ',
    sub: '180 БУТИКОВ · КИНО · ФУДКОРТ · ПАРКИНГ',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 41: Ювелирный Дом «Кристалл»
  {
    bg: '#0c0b10',
    headerBg: '#78350f',
    accent: '#fde68a',
    title: 'КРИСТАЛЛ GOLD',
    sub: 'ЮВЕЛИРНЫЙ ДОМ · БРИЛЛИАНТЫ · ЧАСЫ',
    windowTone: '#fef9c3',
    style: 'retail',
  },
  // 42: Центральный Банк + Курсы валют
  {
    bg: '#071714',
    headerBg: '#047857',
    accent: '#6ee7b7',
    title: 'ЦЕНТРАЛЬНЫЙ БАНК',
    sub: 'USD · EUR · CNY · ЗОЛОТО · БАНКОМАТЫ 24/7',
    windowTone: '#34d399',
    style: 'bank_fx',
  },
  // 43: Международный Аэропорт · Терминал A
  {
    bg: '#07192e',
    headerBg: '#0284c7',
    accent: '#38bdf8',
    title: 'АЭРОПОРТ · TERM A',
    sub: 'МЕЖДУНАРОДНЫЕ ВЫЛЕТЫ · ПРИЛЕТ · VIP',
    windowTone: '#e0f2fe',
    style: 'rooftop',
  },
  // 44: Центральный Ж/Д Вокзал
  {
    bg: '#0d1829',
    headerBg: '#1e40af',
    accent: '#fbbf24',
    title: 'Ж/Д ВОКЗАЛ ЦЕНТР',
    sub: 'СКОРОСТНЫЕ ЭКСПРЕССЫ · ПЛАТФОРМЫ 1–4',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 45: Городской Автовокзал
  {
    bg: '#081f1c',
    headerBg: '#0d9488',
    accent: '#fde047',
    title: 'АВТОВОКЗАЛ 24/7',
    sub: 'МЕЖДУГОРОДНИЕ АВТОБУСЫ · ПЕРРОНЫ 1–6',
    windowTone: '#ccfbf1',
    style: 'rooftop',
  },
  // 46: Eclipse Night Club
  {
    bg: '#090617',
    headerBg: '#6d28d9',
    accent: '#22d3ee',
    title: 'ECLIPSE CLUB',
    sub: 'LASER ARENA · TECHNO · VIP ROOFTOP',
    windowTone: '#f0abfc',
    style: 'club',
  },
  // 47: Roma Pizza 24/7
  {
    bg: '#230d10',
    headerBg: '#dc2626',
    accent: '#fde047',
    title: 'ROMA PIZZA 24/7',
    sub: 'ИТАЛЬЯНСКАЯ ПЕЧЬ · ПИЦЦА · ЭСПРЕССО',
    windowTone: '#ffedd5',
    style: 'diner',
  },
  // 48: Стоматология 24/7
  {
    bg: '#081b26',
    headerBg: '#0284c7',
    accent: '#67e8f9',
    title: 'СТОМАТОЛОГИЯ 24',
    sub: 'DENTAL CLINIC · ИМПЛАНТАЦИЯ · ОРТОДОНТИЯ',
    windowTone: '#e0f2fe',
    style: 'retail',
  },
  // 49: Городская Библиотека / Дом Книги
  {
    bg: '#1c150c',
    headerBg: '#92400e',
    accent: '#fde68a',
    title: 'ДОМ КНИГИ · БИБЛИОТЕКА',
    sub: 'ЧИТАЛЬНЫЕ ЗАЛЫ · РЕДКИЕ ИЗДАНИЯ · ЛЕКТОРИЙ',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 50: Grand Steakhouse Restaurant & Drive-Thru
  {
    bg: '#1c0d09',
    headerBg: '#9a3412',
    accent: '#fbbf24',
    title: 'GRAND STEAK & DRIVE-THRU',
    sub: 'ОТКРЫТЫЙ ГРИЛЬ · ТЕРРАСА С МАРКИЗАМИ · АВТОРАЗДАЧА 24/7',
    windowTone: '#ffedd5',
    style: 'diner',
  },
  // 51: Sakura Ramen & Sushi Restaurant
  {
    bg: '#1f0916',
    headerBg: '#be185d',
    accent: '#fbcfe8',
    title: 'SAKURA RAMEN & SUSHI',
    sub: 'ЯПОНСКАЯ КУХНЯ · РАМЕН · РОЛЛЫ · МАТЧА',
    windowTone: '#fce7f3',
    style: 'diner',
  },
  // 52: Круглосуточная Аптека 24/7 & Оптика
  {
    bg: '#052014',
    headerBg: '#16a34a',
    accent: '#86efac',
    title: 'АПТЕКА 24/7 · ОПТИКА',
    sub: 'ЗДОРОВЬЕ · ВИТАМИНЫ · ДЕЖУРНЫЙ ФАРМАЦЕВТ',
    windowTone: '#dcfce7',
    style: 'retail',
  },
  // 53: Флагманский Кинотеатр Премьера IMAX
  {
    bg: '#140824',
    headerBg: '#7e22ce',
    accent: '#facc15',
    title: 'КИНОТЕАТР ПРЕМЬЕРА',
    sub: 'IMAX LASER · 8 ЗАЛОВ · ПОПКОРН-БАР 24',
    windowTone: '#f3e8ff',
    style: 'cinema',
  },
  // 54: Пятизвездочный Гранд-Отель Royal Palace 5★
  {
    bg: '#12100b',
    headerBg: '#854d0e',
    accent: '#fde047',
    title: 'ROYAL PALACE 5★',
    sub: 'GRAND HOTEL · SPA · ПАНОРАМНЫЙ ЛАУНЖ',
    windowTone: '#fef9c3',
    style: 'rooftop',
  },
  // 55: Французская Булочная-Кондитерская Парижанка
  {
    bg: '#21130d',
    headerBg: '#b45309',
    accent: '#fef08a',
    title: 'БУЛОЧНАЯ ПАРИЖАНКА',
    sub: 'КРУАССАНЫ · РЕМЕСЛЕННЫЙ ХЛЕБ · КОНДИТЕРСКАЯ',
    windowTone: '#ffedd5',
    style: 'diner',
  },
  // 56: Автосалон Премиум Prestige Auto Gallery (Rooftop / Main Fascia)
  {
    bg: '#08101f',
    headerBg: '#0369a1',
    accent: '#38bdf8',
    title: 'PRESTIGE AUTO',
    sub: 'АВТОСАЛОН ПРЕМИУМ · ШОУРУМ · VIP ЗАЕЗД',
    windowTone: '#e0f2fe',
    style: 'rooftop',
  },
  // 57: Автосалон Prestige Auto Gallery (VIP Showroom Portal & Glass)
  {
    bg: '#091326',
    headerBg: '#0284c7',
    accent: '#fde047',
    title: 'АВТОСАЛОН · VIP ЗАЕЗД',
    sub: 'СУПЕРКАРЫ · ПОДИУМ 360° · ТЕСТ-ДРАЙВ',
    windowTone: '#bae6fd',
    style: 'retail',
  },
  // 58: Автомагазин Hyper Motors (Rooftop / Main Fascia)
  {
    bg: '#1c0912',
    headerBg: '#be123c',
    accent: '#fbbf24',
    title: 'HYPER MOTORS 24',
    sub: 'АВТОМАГАЗИН · СПОРТКАРЫ · ВНЕДОРОЖНИКИ',
    windowTone: '#ffe4e6',
    style: 'rooftop',
  },
  // 59: Автомагазин Hyper Motors (VIP Showroom Portal & Glass)
  {
    bg: '#190811',
    headerBg: '#e11d48',
    accent: '#38bdf8',
    title: 'ШОУРУМ АВТОМАГАЗИНА',
    sub: 'ЗАЕЗД ДЛЯ ГОСТЕЙ · ЭКСПОЗИЦИЯ АВТО 24/7',
    windowTone: '#fecdd3',
    style: 'retail',
  },
  // 60: Школа №1 · Гимназия
  {
    bg: '#10203b',
    headerBg: '#1d4ed8',
    accent: '#facc15',
    title: 'ШКОЛА №1 · ГИМНАЗИЯ',
    sub: 'СРЕДНЯЯ ОБЩЕОБРАЗОВАТЕЛЬНАЯ ШКОЛА · СПОРТДВОР',
    windowTone: '#fef08a',
    style: 'rooftop',
  },
  // 61: Детский сад «Солнышко»
  {
    bg: '#1f172a',
    headerBg: '#ea580c',
    accent: '#fde047',
    title: 'ДЕТСКИЙ САД «СОЛНЫШКО»',
    sub: 'ЯСЛИ · ИГРОВЫЕ ВЕРАНДЫ · ЦЕНТР РАЗВИТИЯ',
    windowTone: '#fef3c7',
    style: 'retail',
  },
  // 62: Государственный Университет
  {
    bg: '#0c192c',
    headerBg: '#0369a1',
    accent: '#fde68a',
    title: 'ГОС. УНИВЕРСИТЕТ',
    sub: 'ГЛАВНЫЙ КОРПУС · НАУКА · АКАДЕМИЯ И КАМПУС',
    windowTone: '#e0f2fe',
    style: 'rooftop',
  },
  // 63: Парк аттракционов «Луна-Парк»
  {
    bg: '#1e0b36',
    headerBg: '#db2777',
    accent: '#fde047',
    title: 'ЛУНА-ПАРК · 24/7',
    sub: 'КОЛЕСО ОБОЗРЕНИЯ · КАРУСЕЛЬ · VIP ЗАЕЗД',
    windowTone: '#fbcfe8',
    style: 'rooftop',
  },
  // 64: Автодром & Сладкая вата
  {
    bg: '#170d2e',
    headerBg: '#7c3aed',
    accent: '#38bdf8',
    title: 'АВТОДРОМ · ВАТА',
    sub: 'ЭЛЕКТРОМАШИНКИ · СЛАДКАЯ ВАТА · ПОПКОРН',
    windowTone: '#e9d5ff',
    style: 'retail',
  },
  // 65: Казино «Royal Fortune»
  {
    bg: '#1a070c',
    headerBg: '#b91c1c',
    accent: '#fbbf24',
    title: 'ROYAL FORTUNE CASINO',
    sub: 'РУЛЕТКА · ПОКЕР · ДЖЕКПОТ · VIP ЗАЕЗД 24/7',
    windowTone: '#fde68a',
    style: 'rooftop',
  },
  // 66: Компьютерный клуб «Cyber Arena 24/7»
  {
    bg: '#070b19',
    headerBg: '#6d28d9',
    accent: '#22d3ee',
    title: 'CYBER ARENA · ПК КЛУБ',
    sub: 'КИБЕРСПОРТ · RTX 360HZ · VIP БУТКЕМП 24/7',
    windowTone: '#a5f3fc',
    style: 'rooftop',
  },
  // 67: Табличка жилого подъезда и домофона
  {
    bg: '#0f172a',
    headerBg: '#1d4ed8',
    accent: '#38bdf8',
    title: 'ПОДЪЕЗД · КВ. 1–72',
    sub: 'ДОМОФОН · ЖИЛОЙ ДОМ · УЮТНЫЙ ДВОР',
    windowTone: '#e0f2fe',
    style: 'retail',
  },
  // 68: Кафедральный собор святителя Николая
  {
    bg: '#0f172a',
    headerBg: '#b45309',
    accent: '#facc15',
    title: 'СОБОР СВЯТИТЕЛЯ НИКОЛАЯ',
    sub: 'ПРАВОСЛАВНЫЙ ХРАМ · КОЛОКОЛЬНЯ И СКВЕР',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 69: VIP-ресторан Grand Metropol
  {
    bg: '#1c1917',
    headerBg: '#78350f',
    accent: '#fde047',
    title: 'GRAND RESTAURANT METROPOL',
    sub: 'ВЫСОКАЯ КУХНЯ · VIP ЗАЕЗД И СВАДЕБНЫЙ КОРТЕЖ',
    windowTone: '#fef08a',
    style: 'rooftop',
  },
  // 70: Шаурма & Гриль 24 / Столовая
  {
    bg: '#200e0e',
    headerBg: '#dc2626',
    accent: '#facc15',
    title: 'ШАУРМА & ГРИЛЬ 24Ч',
    sub: 'ВОСТОЧНЫЙ ГРИЛЬ · СТОЛОВАЯ · ВЫПЕЧКА',
    windowTone: '#fed7aa',
    style: 'retail',
  },
  // 71: Траттория «Уютный Дворик»
  {
    bg: '#1a1814',
    headerBg: '#047857',
    accent: '#fbbf24',
    title: 'ТРАТТОРИЯ УЮТНЫЙ ДВОРИК',
    sub: 'СЕМЕЙНЫЙ РЕСТОРАН · ЛЕТНЯЯ ВЕРАНДА И САД',
    windowTone: '#fde68a',
    style: 'rooftop',
  },
  // 72: Загородная Усадьба / Коттедж
  {
    bg: '#1c1917',
    headerBg: '#15803d',
    accent: '#86efac',
    title: 'ЗАГОРОДНЫЙ КОТТЕДЖ',
    sub: 'ЧАСТНЫЙ СЕКТОР · САД И ПАЛИСАДНИК',
    windowTone: '#fef08a',
    style: 'retail',
  },
  // 73: Milano Express Pizzeria
  {
    bg: '#071526',
    headerBg: '#0284c7',
    accent: '#22d3ee',
    title: 'MILANO EXPRESS',
    sub: 'ТУРБО ДОСТАВКА · НЕАПОЛИТАНСКАЯ ПИЦЦА 24/7',
    windowTone: '#e0f2fe',
    style: 'diner',
    pizzaBrandLogo: 'milano',
  },
  // 74: Tokyo Cyber Slice Pizzeria
  {
    bg: '#120722',
    headerBg: '#9333ea',
    accent: '#facc15',
    title: 'TOKYO CYBER SLICE',
    sub: 'НЕОН ПИЦЦА · СЫРНЫЙ РАМЕН · НОЧНОЙ ЗАКАЗ',
    windowTone: '#fef08a',
    style: 'diner',
    pizzaBrandLogo: 'tokyo',
  },
  // 75: Домашний Мотогараж
  {
    bg: '#071324',
    headerBg: '#0284c7',
    accent: '#22d3ee',
    title: 'МОТОГАРАЖ · БАЙКИ',
    sub: 'МОТОЦИКЛЫ · КВАД · МОПЕД · САМОКАТ · СКЕЙТ',
    windowTone: '#e0f2fe',
    style: 'rooftop',
  },
  // 76: Домашний Автогараж
  {
    bg: '#171108',
    headerBg: '#b45309',
    accent: '#fbbf24',
    title: 'АВТОГАРАЖ · АВТОПАРК',
    sub: 'ЛИЧНЫЕ АВТО · ТАКСИ · РЕМОНТ И ТЮНИНГ',
    windowTone: '#fef3c7',
    style: 'rooftop',
  },
  // 77: Семейный Гаражный Комплекс
  {
    bg: '#081421',
    headerBg: '#0369a1',
    accent: '#34d399',
    title: 'ГАРАЖНЫЙ КОМПЛЕКС №1',
    sub: 'СВОИ БОКСЫ У ДОМА · ЧИСТЫЙ ВЫЕЗД 24/7',
    windowTone: '#d1fae5',
    style: 'rooftop',
  },
  // 78: Загородная Дача на Окраине
  {
    bg: '#16120c',
    headerBg: '#15803d',
    accent: '#fde047',
    title: 'ЗАГОРОДНАЯ ДАЧА',
    sub: 'УСАДЬБА НА ОКРАИНЕ · 2 БОКСА · САД И ОТДЫХ',
    windowTone: '#fef08a',
    style: 'rooftop',
  },
  // 79: Авторынок «Ночной Базар»
  {
    bg: '#190e0a',
    headerBg: '#ea580c',
    accent: '#38bdf8',
    title: 'АВТОРЫНОК · БАЗАР',
    sub: 'СКУПКА БИТЫХ АВТО · ПЕРЕПРОДАЖА · КОМИССИЯ',
    windowTone: '#ffedd5',
    style: 'rooftop',
  },
  // 80: Киоск оценки и выкупа авто
  {
    bg: '#0f172a',
    headerBg: '#d97706',
    accent: '#facc15',
    title: 'БРОКЕР И ОЦЕНКА 24/7',
    sub: 'ТОРГ С ПРОДАВЦАМИ · ВЫКУП · ПРОДАЖА НА РЫНКЕ',
    windowTone: '#fef08a',
    style: 'retail',
  },
];

/**
 * Generates a crisp 2048x2048 (4 cols x 14 rows = 56 wide-format tiles) power-of-two texture atlas
 * for storefronts, civic buildings, emergency bases, transit hubs & rooftop signs!
 */
let cachedVenueSignageCanvas: HTMLCanvasElement | null = null;
let cachedGraffitiMuralCanvas: HTMLCanvasElement | null = null;
let cachedParkingAsphaltCanvas: HTMLCanvasElement | null = null;

export function getOrCreateVenueSignageCanvas(): HTMLCanvasElement {
  if (cachedVenueSignageCanvas) return cachedVenueSignageCanvas;
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 2048;
  const ctx = c.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#070911';
    ctx.fillRect(0, 0, 2048, 2048);

    const tileW = 512;
    const tileH = 256;
    const totalRows = Math.ceil(VENUE_TILES.length / 4);
    const physRowH = 2048 / totalRows;

    for (let i = 0; i < VENUE_TILES.length; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x0 = 0;
      const y0 = 0;
      const spec = VENUE_TILES[i];

      ctx.save();
      ctx.translate(col * tileW, row * physRowH);
      ctx.scale(1, physRowH / tileH);
      ctx.beginPath();
      ctx.rect(x0 + 3, y0 + 3, tileW - 6, tileH - 6);
      ctx.clip();

      ctx.fillStyle = spec.bg;
      ctx.fillRect(x0, y0, tileW, tileH);

      if (spec.style === 'rooftop') {
        // Bold Architectural Rooftop Illuminated Lightbox / Channel-Letter Sign!
        const grad = ctx.createLinearGradient(x0, y0, x0, y0 + tileH);
        grad.addColorStop(0, spec.headerBg);
        grad.addColorStop(0.58, spec.bg);
        grad.addColorStop(1, '#05070e');
        ctx.fillStyle = grad;
        ctx.fillRect(x0 + 8, y0 + 8, tileW - 16, tileH - 16);

        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(x0 + 12, y0 + 12, tileW - 24, tileH - 24);

        // Glowing 3D-extruded-look headline
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.textAlign = 'center';
        ctx.font = '900 54px "Chakra Petch", sans-serif';
        ctx.fillText(spec.title, x0 + tileW / 2 + 3, y0 + 130 + 4);

        ctx.fillStyle = '#ffffff';
        ctx.fillText(spec.title, x0 + tileW / 2, y0 + 130);

        // Accent underline bar + crisp Russian/Latin subtitle
        ctx.fillStyle = spec.accent;
        ctx.fillRect(x0 + 56, y0 + 152, tileW - 112, 5);
        ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(spec.sub, x0 + tileW / 2, y0 + 196);
      } else if (spec.style === 'totem_fuel') {
        // Digital LED Gas Station Fuel Price Totem!
        ctx.fillStyle = spec.headerBg;
        ctx.fillRect(x0 + 12, y0 + 10, tileW - 24, 62);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = '900 28px "Chakra Petch", sans-serif';
        ctx.fillText(spec.title, x0 + tileW / 2, y0 + 50);

        const grades = [
          ['АИ-95 EURO', '58.90'],
          ['АИ-100 PRO', '72.40'],
          ['ДТ ЗИМА', '64.50'],
          ['ЗАКИСЬ N2O', '100%'],
        ];
        grades.forEach(([label, price], idx) => {
          const ry = y0 + 82 + idx * 41;
          ctx.fillStyle = '#111827';
          ctx.fillRect(x0 + 24, ry, tileW - 48, 34);
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x0 + 24, ry, tileW - 48, 34);
          ctx.fillStyle = '#e2e8f0';
          ctx.textAlign = 'left';
          ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(label, x0 + 38, ry + 24);
          ctx.fillStyle = spec.windowTone;
          ctx.textAlign = 'right';
          ctx.font = '900 23px "JetBrains Mono", monospace';
          ctx.fillText(price, x0 + tileW - 38, ry + 25);
        });
      } else if (spec.style === 'tire_banner') {
        // СТО Tire Shop & Forged Rim Wall Display Graphic
        ctx.fillStyle = spec.headerBg;
        ctx.fillRect(x0 + 10, y0 + 10, tileW - 20, 66);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = '900 32px "Chakra Petch", sans-serif';
        ctx.fillText(spec.title, x0 + tileW / 2, y0 + 52);

        // Draw 4 stylized alloy rims + tire sidewalls
        const rimColors = ['#e2e8f0', '#fbbf24', '#38bdf8', '#f43f5e'];
        for (let r = 0; r < 4; r++) {
          const cx = x0 + 78 + r * 118;
          const cy = y0 + 156;
          ctx.fillStyle = '#090b10';
          ctx.beginPath();
          ctx.arc(cx, cy, 46, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 8;
          ctx.stroke();

          ctx.strokeStyle = rimColors[r];
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, 28, 0, Math.PI * 2);
          ctx.stroke();
          for (let sp = 0; sp < 5; sp++) {
            const a = (sp / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a) * 27, cy + Math.sin(a) * 27);
            ctx.stroke();
          }
        }
        ctx.fillStyle = spec.accent;
        ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(spec.sub, x0 + tileW / 2, y0 + 236);
      } else if (spec.style === 'totem_market') {
        ctx.fillStyle = spec.headerBg;
        ctx.fillRect(x0 + 12, y0 + 12, tileW - 24, tileH - 24);
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(x0 + 16, y0 + 16, tileW - 32, tileH - 32);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = '900 48px "Chakra Petch", sans-serif';
        ctx.fillText(spec.title, x0 + tileW / 2, y0 + 124);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(spec.sub, x0 + tileW / 2, y0 + 188);
      } else {
        // Standard Ground-Floor Storefront + Illuminated Fascia Banner
        ctx.fillStyle = spec.headerBg;
        ctx.fillRect(x0 + 10, y0 + 8, tileW - 20, 78);
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(x0 + 12, y0 + 10, tileW - 24, 74);

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = '900 34px "Chakra Petch", sans-serif';
        ctx.fillText(spec.title, x0 + tileW / 2, y0 + 48);

        ctx.fillStyle = spec.accent;
        ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(spec.sub, x0 + tileW / 2, y0 + 73);

        // Brand emblem badge for all 4 city pizzerias (37: Napoli, 47: Roma, 73: Milano, 74: Tokyo)
        const brandKey =
          spec.pizzaBrandLogo ||
          (i === 37 ? 'napoli' : i === 47 ? 'roma' : undefined);
        if (brandKey) {
          const cx = x0 + 48;
          const cy = y0 + 47;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.fillStyle = '#090d16';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = spec.accent;
          ctx.stroke();

          if (brandKey === 'napoli') {
            // Wood oven slice + Italian tricolor stripe
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.moveTo(cx - 11, cy - 10);
            ctx.lineTo(cx + 13, cy + 2);
            ctx.lineTo(cx - 8, cy + 12);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.arc(cx - 2, cy + 1, 3.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (brandKey === 'roma') {
            // Roman golden pie ring
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(cx, cy, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx - 12, cy);
            ctx.lineTo(cx + 12, cy);
            ctx.moveTo(cx, cy - 12);
            ctx.lineTo(cx, cy + 12);
            ctx.stroke();
          } else if (brandKey === 'milano') {
            // Speed wing slice
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.moveTo(cx - 14, cy + 6);
            ctx.lineTo(cx + 13, cy - 9);
            ctx.lineTo(cx + 4, cy + 10);
            ctx.closePath();
            ctx.fill();
          } else {
            // Cyber Tokyo triangle + chopstick slash
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx, cy - 13);
            ctx.lineTo(cx + 13, cy + 10);
            ctx.lineTo(cx - 13, cy + 10);
            ctx.closePath();
            ctx.stroke();
            ctx.fillStyle = '#f472b6';
            ctx.beginPath();
            ctx.arc(cx, cy + 2, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const wy = y0 + 96;
        const wh = 148;

        if (spec.style === 'club') {
          ctx.fillStyle = '#070510';
          ctx.fillRect(x0 + 16, wy, tileW - 32, wh);
          ctx.strokeStyle = spec.accent;
          ctx.lineWidth = 6;
          ctx.strokeRect(x0 + 176, wy + 16, 160, wh - 20);
          ctx.fillStyle = '#190d2e';
          ctx.fillRect(x0 + 182, wy + 22, 148, wh - 26);
          for (let b = 0; b < 7; b++) {
            const bh = 24 + ((b * 23 + i * 7) % 64);
            ctx.fillStyle = spec.accent;
            ctx.fillRect(x0 + 34 + b * 16, wy + 122 - bh, 10, bh);
            ctx.fillRect(x0 + 362 + b * 16, wy + 122 - bh, 10, bh);
          }
        } else if (spec.style === 'garage' || spec.style === 'wash') {
          for (let bay = 0; bay < 3; bay++) {
            const bx = x0 + 20 + bay * 158;
            if (bay < 2) {
              ctx.fillStyle = spec.windowTone;
              ctx.fillRect(bx, wy + 10, 142, wh - 14);
              ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
              ctx.fillRect(bx, wy + 82, 142, wh - 86);
            } else {
              ctx.fillStyle = '#334155';
              ctx.fillRect(bx, wy + 10, 142, wh - 14);
              ctx.strokeStyle = '#1e293b';
              ctx.lineWidth = 2.5;
              for (let sy = wy + 20; sy < wy + wh - 6; sy += 12) {
                ctx.beginPath();
                ctx.moveTo(bx, sy);
                ctx.lineTo(bx + 142, sy);
                ctx.stroke();
              }
            }
          }
        } else if (spec.style === 'cinema') {
          const posterColors = ['#f97316', '#38bdf8', '#e879f9', '#4ade80'];
          for (let p = 0; p < 4; p++) {
            const px = x0 + 24 + p * 118;
            ctx.fillStyle = posterColors[p];
            ctx.fillRect(px, wy + 14, 98, 110);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(px + 7, wy + 62, 84, 54);
            ctx.strokeStyle = '#fde68a';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(px, wy + 14, 98, 110);
          }
        } else if (spec.style === 'parking') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(x0 + 18, wy + 10, tileW - 36, wh - 14);
          ctx.fillStyle = '#22c55e';
          ctx.font = '800 30px "JetBrains Mono", monospace';
          ctx.fillText('СВОБОДНО: 148 МЕСТ', x0 + tileW / 2, wy + 68);
          ctx.fillStyle = '#38bdf8';
          ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('ВЪЕЗД 24/7  >>>', x0 + tileW / 2, wy + 114);
        } else if (spec.style === 'bank_fx') {
          ctx.fillStyle = '#071310';
          ctx.fillRect(x0 + 18, wy + 8, tileW - 36, wh - 12);
          const rates = [
            ['USD', '92.40', '93.15'],
            ['EUR', '99.80', '100.65'],
            ['GOLD', '7850', '7990'],
          ];
          rates.forEach(([cur, buy, sell], rIdx) => {
            const ry = wy + 20 + rIdx * 40;
            ctx.fillStyle = '#0d2620';
            ctx.fillRect(x0 + 28, ry, tileW - 56, 32);
            ctx.fillStyle = '#fde68a';
            ctx.textAlign = 'left';
            ctx.font = '900 21px "JetBrains Mono", monospace';
            ctx.fillText(cur, x0 + 44, ry + 23);
            ctx.fillStyle = '#34d399';
            ctx.textAlign = 'right';
            ctx.fillText(`${buy} / ${sell}`, x0 + tileW - 44, ry + 23);
          });
        } else {
          // Crisp 4-pane illuminated retail / bakery / café storefront windows!
          for (let pane = 0; pane < 4; pane++) {
            const px = x0 + 18 + pane * 120;
            ctx.fillStyle = spec.windowTone;
            ctx.fillRect(px, wy + 10, 108, wh - 16);
            ctx.fillStyle = 'rgba(20, 18, 32, 0.34)';
            ctx.fillRect(px + 8, wy + 68, 92, 24);
            ctx.fillStyle = 'rgba(20, 18, 32, 0.54)';
            ctx.fillRect(px, wy + 104, 108, wh - 110);
            ctx.strokeStyle = '#1e293b';
            ctx.lineWidth = 3.5;
            ctx.strokeRect(px, wy + 10, 108, wh - 16);
          }
        }
      }

      ctx.restore();
    }
  }

  cachedVenueSignageCanvas = c;
  return c;
}

export function createVenueSignageAtlasTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = getOrCreateVenueSignageCanvas();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a vibrant 1024x512 (4 cols x 2 rows = 8 street-art murals) Graffiti & Urban Mural Atlas
 * with soft spray-paint overspray, stencils, drips & transparent edges so brick/concrete peeks through!
 */
export function getOrCreateGraffitiMuralCanvas(): HTMLCanvasElement {
  if (cachedGraffitiMuralCanvas) return cachedGraffitiMuralCanvas;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 1024, 512);
    const murals: Array<{
      c1: string;
      c2: string;
      c3: string;
      tag: string;
      sub: string;
      motif: 'moto' | 'boombox' | 'skyline' | 'crown' | 'wave' | 'sport' | 'pizza' | 'cosmos';
    }> = [
      { c1: '#00f0ff', c2: '#ff1e56', c3: '#facc15', tag: 'NIGHT RIDER', sub: '295 KM/H', motif: 'moto' },
      { c1: '#e879f9', c2: '#38bdf8', c3: '#fde047', tag: 'BEAT STREET', sub: 'SOUND SYSTEM', motif: 'boombox' },
      { c1: '#fb7185', c2: '#f59e0b', c3: '#2dd4bf', tag: 'METRO CITY', sub: 'SKYLINE ART', motif: 'skyline' },
      { c1: '#facc15', c2: '#ef4444', c3: '#ffffff', tag: 'KING OF STREETS', sub: 'URBAN LEGEND', motif: 'crown' },
      { c1: '#22d3ee', c2: '#0284c7', c3: '#fda4af', tag: 'SHIBUYA WAVE', sub: 'NEON TIDE', motif: 'wave' },
      { c1: '#a3e635', c2: '#06b6d4', c3: '#f97316', tag: 'POWER & SPEED', sub: 'NO LIMITS', motif: 'sport' },
      { c1: '#ef4444', c2: '#22c55e', c3: '#fef08a', tag: 'BELLA NAPOLI', sub: 'FORNO VIVO', motif: 'pizza' },
      { c1: '#a855f7', c2: '#38bdf8', c3: '#f472b6', tag: 'COSMOS 2099', sub: 'STAR DRIFT', motif: 'cosmos' },
    ];

    const rng = mulberry32(9191);
    for (let i = 0; i < 8; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const ox = col * 256;
      const oy = row * 256;
      const m = murals[i];

      ctx.save();
      ctx.beginPath();
      ctx.rect(ox + 6, oy + 6, 244, 244);
      ctx.clip();

      // Aerosol overspray backdrop clouds
      for (let s = 0; s < 5; s++) {
        const sx = ox + 55 + rng() * 146;
        const sy = oy + 65 + rng() * 126;
        const rad = 48 + rng() * 44;
        const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, rad);
        g.addColorStop(0, s % 2 === 0 ? m.c1 : m.c2);
        g.addColorStop(0.65, s % 3 === 0 ? m.c2 : 'rgba(15,23,42,0.55)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bold graphic stencil motif per mural
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#090d16';
      ctx.fillStyle = m.c3;
      if (m.motif === 'crown') {
        ctx.beginPath();
        ctx.moveTo(ox + 68, oy + 142);
        ctx.lineTo(ox + 78, oy + 68);
        ctx.lineTo(ox + 110, oy + 104);
        ctx.lineTo(ox + 128, oy + 56);
        ctx.lineTo(ox + 146, oy + 104);
        ctx.lineTo(ox + 178, oy + 68);
        ctx.lineTo(ox + 188, oy + 142);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (m.motif === 'boombox') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ox + 54, oy + 74, 148, 78);
        ctx.strokeStyle = m.c1;
        ctx.strokeRect(ox + 54, oy + 74, 148, 78);
        for (const cx of [ox + 92, ox + 164]) {
          ctx.beginPath();
          ctx.arc(cx, oy + 114, 24, 0, Math.PI * 2);
          ctx.fillStyle = m.c3;
          ctx.fill();
          ctx.stroke();
        }
      } else if (m.motif === 'moto') {
        ctx.strokeStyle = m.c3;
        ctx.lineWidth = 7;
        for (const wx of [ox + 82, ox + 174]) {
          ctx.beginPath();
          ctx.arc(wx, oy + 132, 24, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = m.c2;
        ctx.beginPath();
        ctx.moveTo(ox + 76, oy + 124);
        ctx.lineTo(ox + 128, oy + 82);
        ctx.lineTo(ox + 184, oy + 108);
        ctx.lineTo(ox + 146, oy + 132);
        ctx.closePath();
        ctx.fill();
      } else {
        // Dynamic geometric spray rays & stencil circles
        ctx.beginPath();
        ctx.arc(ox + 128, oy + 106, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = m.c1;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(ox + 42, oy + 138);
        ctx.lineTo(ox + 112, oy + 72);
        ctx.lineTo(ox + 150, oy + 118);
        ctx.lineTo(ox + 214, oy + 64);
        ctx.stroke();
      }

      // Vertical spray-paint drips!
      ctx.fillStyle = m.c1;
      for (let d = 0; d < 9; d++) {
        const dx = ox + 46 + d * 20 + (rng() - 0.5) * 8;
        const dh = 18 + rng() * 38;
        ctx.fillRect(dx, oy + 166, 3.5, dh);
        ctx.beginPath();
        ctx.arc(dx + 1.75, oy + 166 + dh, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bold Wildstyle Outlined Graffiti Tag
      ctx.save();
      ctx.translate(ox + 128, oy + 172);
      ctx.rotate(-0.07);
      ctx.textAlign = 'center';
      ctx.font = '900 28px "Chakra Petch", sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#05070e';
      ctx.strokeText(m.tag, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(m.tag, 0, 0);

      ctx.font = '800 15px "JetBrains Mono", monospace';
      ctx.strokeText(m.sub, 0, 24);
      ctx.fillStyle = m.c3;
      ctx.fillText(m.sub, 0, 24);
      ctx.restore();

      ctx.restore();
    }
  }

  cachedGraffitiMuralCanvas = c;
  return c;
}

export function createGraffitiMuralAtlasTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = getOrCreateGraffitiMuralCanvas();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/* ============================================================================
   2. PROCEDURAL 1024x1024 PARKING LOT & SERVICE FORECOURT ASPHALT ATLAS (2x2)
   - Quadrant 0 (Top-Left):     Supermarket Parking Asphalt (grain, oil stains, bays, crosswalk, P)
   - Quadrant 1 (Top-Right):    Gas Station Forecourt Pad (lane arrows, safety hatchings, sheen)
   - Quadrant 2 (Bottom-Left):  Car Wash Wet Concrete & Slotted Drain Grates
   - Quadrant 3 (Bottom-Right): СТО Apron & Two-Tone Epoxy Service Bay Floor
   ============================================================================ */

export function getOrCreateParkingAsphaltCanvas(): HTMLCanvasElement {
  if (cachedParkingAsphaltCanvas) return cachedParkingAsphaltCanvas;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  if (ctx) {
    // Base asphalt coat
    ctx.fillStyle = '#171a26';
    ctx.fillRect(0, 0, 1024, 1024);

    // Rich mineral aggregate grain across entire 1024x1024 sheet
    const rng = mulberry32(8088);
    for (let i = 0; i < 16000; i++) {
      const gx = rng() * 1024;
      const gy = rng() * 1024;
      const lum = 18 + Math.floor(rng() * 34);
      ctx.fillStyle = `rgb(${lum},${lum + 2},${lum + 9})`;
      ctx.fillRect(gx, gy, rng() < 0.7 ? 2 : 3, rng() < 0.7 ? 2 : 3);
    }

    // Subtle weathered asphalt repair seams
    ctx.strokeStyle = 'rgba(9, 11, 18, 0.65)';
    ctx.lineWidth = 2;
    for (let s = 0; s < 18; s++) {
      ctx.beginPath();
      let sx = rng() * 1024;
      let sy = rng() * 1024;
      ctx.moveTo(sx, sy);
      for (let k = 0; k < 4; k++) {
        sx += (rng() - 0.5) * 90;
        sy += (rng() - 0.5) * 90;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    const drawArrow = (cx: number, cy: number, dirY: -1 | 1, color = 'rgba(226,232,240,0.72)') => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, cy + dirY * -22);
      ctx.lineTo(cx + 14, cy + dirY * -2);
      ctx.lineTo(cx + 5, cy + dirY * -2);
      ctx.lineTo(cx + 5, cy + dirY * 20);
      ctx.lineTo(cx - 5, cy + dirY * 20);
      ctx.lineTo(cx - 5, cy + dirY * -2);
      ctx.lineTo(cx - 14, cy + dirY * -2);
      ctx.closePath();
      ctx.fill();
    };

    // --- QUADRANT 0 (0, 0, 512, 512): SUPERMARKET CUSTOMER PARKING LOT ---
    {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, 512, 512);
      ctx.clip();

      // Tire wear arcs sweeping in from street driveway (bottom of tile -> bays at top)
      ctx.strokeStyle = 'rgba(10, 12, 19, 0.55)';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(256, 505);
      ctx.quadraticCurveTo(250, 340, 150, 250);
      ctx.moveTo(256, 505);
      ctx.quadraticCurveTo(268, 340, 355, 250);
      ctx.stroke();

      // Pedestrian zebra walkway right along storefront apron (top strip y = 18..62)
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      for (let zx = 36; zx < 476; zx += 26) {
        ctx.fillRect(zx, 20, 14, 34);
      }

      // 5 Customer Parking Bays (y = 74..218) + subtle oil spots inside stalls
      const bayLefts = [36, 124, 212, 300, 388, 476];
      ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
      for (const bx of bayLefts) {
        ctx.fillRect(bx - 3, 74, 6, 142);
      }
      ctx.fillRect(36, 72, 440, 5);

      for (let b = 0; b < 5; b++) {
        const bcx = 80 + b * 88;
        // Realistic dark oil drip oval in parking bay center
        const og = ctx.createRadialGradient(bcx, 138, 2, bcx, 138, 24);
        og.addColorStop(0, 'rgba(5, 7, 12, 0.78)');
        og.addColorStop(1, 'rgba(5, 7, 12, 0)');
        ctx.fillStyle = og;
        ctx.fillRect(bcx - 26, 112, 52, 52);

        // Highlight open player pit-stop bays (center b=2 & right-center b=3)
        if (b === 2 || b === 3) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
          ctx.lineWidth = 4;
          ctx.strokeRect(bcx - 36, 82, 72, 126);
          ctx.fillStyle = 'rgba(52, 211, 153, 0.82)';
          ctx.textAlign = 'center';
          ctx.font = '900 28px "Chakra Petch", sans-serif';
          ctx.fillText('P', bcx, 154);
        }
      }

      // Driving aisle dashed centerline & entry/exit arrows
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.52)';
      ctx.lineWidth = 4;
      ctx.setLineDash([18, 16]);
      ctx.beginPath();
      ctx.moveTo(64, 310);
      ctx.lineTo(448, 310);
      ctx.stroke();
      ctx.setLineDash([]);

      drawArrow(216, 428, 1);
      drawArrow(296, 428, -1);
      ctx.restore();
    }

    // --- QUADRANT 1 (512, 0, 512, 512): GAS STATION FORECOURT PAD ---
    {
      const ox = 512;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, 0, 512, 512);
      ctx.clip();

      // Lighter concrete refueling apron under canopy
      ctx.fillStyle = 'rgba(38, 45, 62, 0.65)';
      ctx.fillRect(ox + 44, 110, 424, 250);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 4;
      ctx.strokeRect(ox + 44, 110, 424, 250);

      // Yellow safety hatching boxes around the 3 pump islands
      for (const px of [ox + 156, ox + 256, ox + 356]) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.lineWidth = 3;
        ctx.strokeRect(px - 22, 158, 44, 146);
      }

      // Fuel lane guide arrows between islands
      for (const lx of [ox + 102, ox + 206, ox + 306, ox + 410]) {
        drawArrow(lx, 235, 1, 'rgba(226, 232, 240, 0.68)');
      }
      drawArrow(ox + 216, 435, 1);
      drawArrow(ox + 296, 435, -1);
      ctx.restore();
    }

    // --- QUADRANT 2 (0, 512, 512, 512): CAR WASH WET CONCRETE & DRAIN GRATES ---
    {
      const oy = 512;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, oy, 512, 512);
      ctx.clip();

      ctx.fillStyle = '#121c2b';
      ctx.fillRect(0, oy, 512, 512);

      // 3 Wet wash-bay floors with steel trench drainage grates & white foam suds!
      for (let bay = 0; bay < 3; bay++) {
        const bx = 76 + bay * 124;
        ctx.fillStyle = 'rgba(14, 116, 144, 0.24)';
        ctx.fillRect(bx, oy + 96, 108, 256);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 3;
        ctx.strokeRect(bx, oy + 96, 108, 256);

        // Central slotted steel water drain grate
        ctx.fillStyle = '#090d16';
        ctx.fillRect(bx + 42, oy + 112, 24, 224);
        ctx.fillStyle = '#64748b';
        for (let gy = oy + 116; gy < oy + 332; gy += 9) {
          ctx.fillRect(bx + 44, gy, 20, 4);
        }

        // Subtle white foam residue bubbles
        ctx.fillStyle = 'rgba(240, 249, 255, 0.35)';
        for (let f = 0; f < 18; f++) {
          const fx = bx + 12 + rng() * 84;
          const fy = oy + 115 + rng() * 215;
          ctx.beginPath();
          ctx.arc(fx, fy, 3 + rng() * 5, 0, Math.PI * 2);
          ctx.fill();
        }
        drawArrow(bx + 54, oy + 412, 1, 'rgba(56, 189, 248, 0.8)');
      }
      ctx.restore();
    }

    // --- QUADRANT 3 (512, 512, 512, 512): СТО & TIRE WORKSHOP EPOXY + PARKING APRON ---
    {
      const ox = 512;
      const oy = 512;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, 512, 512);
      ctx.clip();

      // Interior two-tone dark-slate & crimson/amber workshop epoxy floor (top half of tile = inside bays)
      ctx.fillStyle = '#1e2536';
      ctx.fillRect(ox + 28, oy + 24, 456, 225);

      // Left bay (hydraulic lift bay) + Right bay (OPEN PLAYER SERVICE & TIRE BAY!)
      ctx.fillStyle = '#151c2c';
      ctx.fillRect(ox + 52, oy + 40, 188, 195);

      // Player Open Service Bay (right side) with bright yellow-amber safety frame & twin wheel tracks!
      ctx.fillStyle = '#122234';
      ctx.fillRect(ox + 272, oy + 40, 188, 195);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(ox + 276, oy + 44, 180, 187);

      // Twin yellow wheel guide tracks leading into the СТО bay
      ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.fillRect(ox + 322, oy + 58, 16, 165);
      ctx.fillRect(ox + 394, oy + 58, 16, 165);

      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'center';
      ctx.font = '900 24px "Chakra Petch", sans-serif';
      ctx.fillText('СТО · ШИНЫ', ox + 366, oy + 282);
      drawArrow(ox + 366, oy + 356, 1, '#facc15');

      // Exterior customer parking bays on left forecourt
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      for (const sx of [ox + 44, ox + 132, ox + 220]) {
        ctx.fillRect(sx, oy + 296, 5, 130);
      }
      ctx.restore();
    }
  }

  cachedParkingAsphaltCanvas = c;
  return c;
}

export function createParkingAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = getOrCreateParkingAsphaltCanvas();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/* ============================================================================
   3. GEOMETRY PRIMITIVES & ARCHITECTURAL HELPERS (3D TIRES, LIFTS, ROOFTOP SIGNS)
   ============================================================================ */

function applyVertexColor(geo: THREE.BufferGeometry, col: THREE.Color): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const pos = nonIdx.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIdx;
}

const CITY_COLOR_CACHE = new Map<string, THREE.Color>();
function getCachedBuildingColor(hex: string | THREE.Color): THREE.Color {
  if (hex instanceof THREE.Color) return hex;
  let c = CITY_COLOR_CACHE.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    CITY_COLOR_CACHE.set(hex, c);
  }
  return c;
}

function solidBox(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  hex: string | THREE.Color,
  rotY = 0
): THREE.BufferGeometry {
  const col = getCachedBuildingColor(hex);
  const g = applyVertexColor(new THREE.BoxGeometry(w, h, d), col);
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

function solidCyl(
  cx: number,
  cy: number,
  cz: number,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  hex: string | THREE.Color,
  rotX = 0,
  rotZ = 0,
  rotY = 0
): THREE.BufferGeometry {
  const col = getCachedBuildingColor(hex);
  const g = applyVertexColor(new THREE.CylinderGeometry(rTop, rBot, h, segs), col);
  if (rotX !== 0) g.rotateX(rotX);
  if (rotZ !== 0) g.rotateZ(rotZ);
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

function solidSphere(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  hex: string | THREE.Color
): THREE.BufferGeometry {
  const col = getCachedBuildingColor(hex);
  const g = applyVertexColor(new THREE.SphereGeometry(1, 8, 6), col);
  g.scale(rx, ry, rz);
  g.translate(cx, cy, cz);
  return g;
}

function windowBox(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  hex: string,
  floorHeight = 4.2
): THREE.BufferGeometry {
  const g = applyVertexColor(new THREE.BoxGeometry(w, h, d), new THREE.Color(hex));
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const uv = g.attributes.uv;
  const repY = Math.max(0.5, h / (floorHeight * 8));
  const repX = Math.max(0.5, w / 34);
  const repZ = Math.max(0.5, d / 34);
  for (let i = 0; i < pos.count; i++) {
    const ny = Math.abs(norm.getY(i));
    const nx = Math.abs(norm.getX(i));
    if (ny > 0.5) {
      uv.setXY(i, 0.02, 0.02);
    } else {
      const repU = nx > 0.5 ? repZ : repX;
      uv.setXY(i, uv.getX(i) * repU, uv.getY(i) * repY);
    }
  }
  g.translate(cx, cy, cz);
  return g;
}

/**
 * Maps a quad to one of the 56 tiles (4 cols x 14 rows) in the 2048x2048 Venue & Civic Atlas!
 */
function signPanel(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  tileIndex: number,
  rotY = 0
): THREE.BufferGeometry {
  const g = applyVertexColor(new THREE.PlaneGeometry(w, h), new THREE.Color(0xffffff));
  const totalTiles = VENUE_TILES.length;
  const totalRows = Math.ceil(totalTiles / 4);
  const safeTile = ((tileIndex % totalTiles) + totalTiles) % totalTiles;
  const col = safeTile % 4;
  const rowFromTop = Math.floor(safeTile / 4);
  const u0 = (col + 0.015) * 0.25;
  const u1 = (col + 0.985) * 0.25;
  const v1 = 1 - (rowFromTop + 0.025) / totalRows;
  const v0 = 1 - (rowFromTop + 0.975) / totalRows;

  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const uOrig = uv.getX(i);
    const vOrig = uv.getY(i);
    uv.setXY(i, u0 + uOrig * (u1 - u0), v0 + vOrig * (v1 - v0));
  }
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

/**
 * Maps a wall mural decal quad to one of the 8 street-art murals (4 cols x 2 rows) in the 1024x512 Graffiti Atlas!
 */
function graffitiPanel(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  muralIndex: number,
  rotY = 0
): THREE.BufferGeometry {
  const g = applyVertexColor(new THREE.PlaneGeometry(w, h), new THREE.Color(0xffffff));
  const safeIdx = ((muralIndex % 8) + 8) % 8;
  const col = safeIdx % 4;
  const rowFromTop = Math.floor(safeIdx / 4);
  const u0 = (col + 0.02) * 0.25;
  const u1 = (col + 0.98) * 0.25;
  const v1 = 1 - (rowFromTop + 0.02) * 0.5;
  const v0 = 1 - (rowFromTop + 0.98) * 0.5;

  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const uOrig = uv.getX(i);
    const vOrig = uv.getY(i);
    uv.setXY(i, u0 + uOrig * (u1 - u0), v0 + vOrig * (v1 - v0));
  }
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

/**
 * Maps a horizontal forecourt asphalt pad to Quadrant 0..3 of the 1024x1024 Parking Asphalt Atlas!
 * Top of tile (+V) maps toward building interior (-Z), bottom of tile (-V) maps toward street (+Z).
 */
function forecourtAsphaltPad(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  d: number,
  quadrantIndex: 0 | 1 | 2 | 3
): THREE.BufferGeometry {
  const g = applyVertexColor(new THREE.PlaneGeometry(w, d), new THREE.Color(0xffffff));
  g.rotateX(-Math.PI / 2);
  const qCol = quadrantIndex % 2;
  const qRowFromTop = Math.floor(quadrantIndex / 2);
  const u0 = qCol * 0.5 + 0.008;
  const u1 = (qCol + 1) * 0.5 - 0.008;
  const v1 = 1 - (qRowFromTop * 0.5 + 0.008);
  const v0 = 1 - ((qRowFromTop + 1) * 0.5 - 0.008);

  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const uOrig = uv.getX(i);
    const vOrig = uv.getY(i);
    uv.setXY(i, u0 + uOrig * (u1 - u0), v0 + vOrig * (v1 - v0));
  }
  g.translate(cx, cy, cz);
  return g;
}

/**
 * Builds a realistic 3D Steel Roof Truss + Double-Sided Illuminated Rooftop Brand Sign ("вывеска сверху")!
 */
function addRooftopTrussSign(
  sParts: THREE.BufferGeometry[],
  pParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  cx: number,
  roofY: number,
  cz: number,
  w: number,
  h: number,
  tileIndex: number,
  accentNeon: THREE.Color
) {
  const postCount = Math.max(3, Math.round(w / 5.5));
  for (let i = 0; i < postCount; i++) {
    const px = cx - (w * 0.42) + (i / (postCount - 1)) * (w * 0.84);
    // Vertical steel leg + angled rear strut brace
    sParts.push(solidBox(px, roofY + h * 0.52, cz, 0.22, h + 0.7, 0.22, '#334155'));
    sParts.push(solidCyl(px, roofY + h * 0.42, cz - 0.95, 0.08, 0.09, h * 0.95, 6, '#475569', 0.46));
  }
  // Cabinet housing + top/bottom neon trim + front & back HD sign panels
  const signCy = roofY + 0.65 + h * 0.5;
  sParts.push(solidBox(cx, signCy, cz, w, h, 0.48, '#0f172a'));
  aParts.push(solidBox(cx, signCy + h * 0.52, cz, w + 0.24, 0.14, 0.56, accentNeon));
  aParts.push(solidBox(cx, signCy - h * 0.52, cz, w + 0.24, 0.12, 0.56, accentNeon));
  pParts.push(signPanel(cx, signCy, cz + 0.26, w - 0.2, h - 0.16, tileIndex, 0));
  pParts.push(signPanel(cx, signCy, cz - 0.26, w - 0.2, h - 0.16, tileIndex, Math.PI));
}

function addPatioUmbrellaTable(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  umbrellaHex: string
) {
  sParts.push(solidCyl(x, 0.45, z, 0.95, 0.95, 0.08, 8, '#cbd5e1'));
  sParts.push(solidCyl(x, 1.35, z, 0.06, 0.07, 2.7, 6, '#475569'));
  sParts.push(solidCyl(x, 2.75, z, 0.15, 2.05, 0.65, 8, umbrellaHex));
  aParts.push(solidBox(x, 0.6, z, 0.16, 0.2, 0.16, new THREE.Color('#ffd37a').multiplyScalar(1.3)));

  // 3D Картошка фри (красная коробочка + золотистые брусочки картофеля фри) на столике кафе!
  sParts.push(solidBox(x - 0.34, 0.56, z + 0.18, 0.16, 0.15, 0.11, '#dc2626', 0.25));
  for (let f = -2; f <= 2; f++) {
    sParts.push(
      solidBox(x - 0.34 + f * 0.026, 0.66 + (Math.abs(f) % 2) * 0.02, z + 0.18, 0.022, 0.11, 0.022, '#facc15', 0.2)
    );
  }
  // 3D Стакан лимонада-колы со льдом и красно-белой трубочкой!
  sParts.push(solidCyl(x + 0.32, 0.59, z + 0.2, 0.068, 0.052, 0.2, 7, '#27130c'));
  sParts.push(solidCyl(x + 0.32, 0.695, z + 0.2, 0.072, 0.07, 0.026, 7, '#f8fafc'));
  sParts.push(solidCyl(x + 0.34, 0.76, z + 0.21, 0.012, 0.012, 0.15, 5, '#ef4444', 0.24));
  // 3D Чашка горячего кофе на блюдце напротив!
  sParts.push(solidCyl(x + 0.12, 0.5, z - 0.34, 0.09, 0.08, 0.02, 7, '#f8fafc'));
  sParts.push(solidCyl(x + 0.12, 0.55, z - 0.34, 0.055, 0.045, 0.09, 7, '#f59e0b'));
}

function addShoppingCart3D(sParts: THREE.BufferGeometry[], cx: number, cz: number, handleHex = '#ef4444') {
  sParts.push(solidBox(cx, 0.2, cz, 0.56, 0.06, 0.88, '#94a3b8'));
  sParts.push(solidBox(cx, 0.62, cz + 0.04, 0.58, 0.44, 0.84, '#cbd5e1'));
  sParts.push(solidBox(cx, 0.92, cz - 0.4, 0.58, 0.06, 0.08, handleHex));
  for (const wx of [-0.24, 0.24]) {
    for (const wz of [-0.36, 0.36]) {
      sParts.push(solidCyl(cx + wx, 0.09, cz + wz, 0.06, 0.06, 0.05, 6, '#0f172a', 0, Math.PI / 2));
    }
  }
}

function addParcelLocker3D(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  rotY: number,
  cabinetHex: string,
  screenNeon: THREE.Color
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toPlot = (lx: number, lz: number): [number, number] => [
    cx + lx * cosR + lz * sinR,
    cz - lx * sinR + lz * cosR,
  ];
  // Main weatherproof parcel locker cabinet + top rain hood
  sParts.push(solidBox(cx, 1.14, cz, 2.35, 2.22, 0.64, cabinetHex, rotY));
  sParts.push(solidBox(cx, 2.3, cz + 0.05 * cosR, 2.46, 0.12, 0.78, '#0f172a', rotY));
  const [hlX, hlZ] = toPlot(0, 0.38);
  aParts.push(solidBox(hlX, 2.22, hlZ, 2.28, 0.05, 0.06, screenNeon, rotY));

  // Central touchscreen pickup terminal + 4 columns of relief parcel compartment doors
  const [scrX, scrZ] = toPlot(0, 0.34);
  sParts.push(solidBox(scrX, 1.38, scrZ, 0.44, 0.68, 0.05, '#090d16', rotY));
  const [glowX, glowZ] = toPlot(0, 0.37);
  aParts.push(solidBox(glowX, 1.46, glowZ, 0.34, 0.38, 0.03, screenNeon, rotY));

  for (const colLx of [-0.88, -0.44, 0.44, 0.88]) {
    for (let r = 0; r < 4; r++) {
      const [dx, dz] = toPlot(colLx, 0.33);
      sParts.push(solidBox(dx, 0.42 + r * 0.46, dz, 0.38, 0.4, 0.04, '#e2e8f0', rotY));
    }
  }
}

function addOutdoorProduceStand3D(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  canopyHex: string,
  warmLight: THREE.Color
) {
  // Steel frame + warm wood crate rack + mini striped canopy
  sParts.push(solidBox(cx, 0.56, cz, 2.45, 0.92, 0.96, '#451a03'));
  sParts.push(solidBox(cx, 1.98, cz + 0.08, 2.62, 0.14, 1.18, canopyHex));
  aParts.push(solidBox(cx, 1.88, cz + 0.16, 2.2, 0.05, 0.22, warmLight));
  for (const sx of [-1.14, 1.14]) {
    sParts.push(solidCyl(cx + sx, 1.02, cz - 0.36, 0.04, 0.04, 1.92, 6, '#475569'));
  }
  // Colorful fresh fruit & produce crates (red tomatoes/apples, oranges, greens, yellow bananas)
  const crateCols = ['#ef4444', '#f97316', '#22c55e', '#eab308'];
  for (let c = 0; c < 4; c++) {
    const bx = cx - 0.84 + c * 0.56;
    sParts.push(solidBox(bx, 1.08, cz + 0.05, 0.48, 0.22, 0.72, '#78350f', 0));
    sParts.push(solidBox(bx, 1.2, cz + 0.05, 0.42, 0.16, 0.64, crateCols[c]));
  }
  // Bottled water / beverage multipacks on lower shelf
  for (const wx of [-0.65, 0, 0.65]) {
    sParts.push(solidBox(cx + wx, 0.26, cz + 0.36, 0.48, 0.34, 0.38, '#38bdf8'));
  }
}

function addSidewalkPromoBoard3D(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  frameHex: string,
  neonCol: THREE.Color
) {
  sParts.push(solidBox(cx, 0.56, cz - 0.14, 0.68, 1.08, 0.06, frameHex));
  sParts.push(solidBox(cx, 0.56, cz + 0.14, 0.68, 1.08, 0.06, frameHex));
  aParts.push(solidBox(cx, 0.62, cz + 0.18, 0.54, 0.76, 0.03, neonCol));
  aParts.push(solidBox(cx, 0.62, cz - 0.18, 0.54, 0.76, 0.03, neonCol));
}

function addFireSafetyStand3D(
  sParts: THREE.BufferGeometry[],
  cx: number,
  cz: number
) {
  // Classic red АЗС Fire-Safety Board ("ПОЖАРНЫЙ ЩИТ") + Sandbox + Cone Buckets + Twin Extinguishers!
  sParts.push(solidCyl(cx - 0.95, 1.08, cz, 0.05, 0.05, 2.16, 6, '#dc2626'));
  sParts.push(solidCyl(cx + 0.95, 1.08, cz, 0.05, 0.05, 2.16, 6, '#dc2626'));
  sParts.push(solidBox(cx, 1.48, cz, 2.05, 1.15, 0.1, '#f8fafc'));
  sParts.push(solidBox(cx, 1.48, cz, 2.14, 1.24, 0.07, '#dc2626'));
  sParts.push(solidBox(cx, 2.16, cz + 0.08, 2.28, 0.12, 0.62, '#dc2626'));
  // Red Sandbox ("ПЕСОК") below board
  sParts.push(solidBox(cx, 0.34, cz + 0.26, 1.65, 0.58, 0.68, '#b91c1c'));
  sParts.push(solidBox(cx, 0.66, cz + 0.26, 1.72, 0.08, 0.74, '#facc15'));
  // Conical fire buckets + 2 3D red fire extinguisher cylinders
  sParts.push(solidCyl(cx - 0.58, 1.42, cz + 0.14, 0.14, 0.02, 0.36, 8, '#dc2626'));
  sParts.push(solidCyl(cx + 0.58, 1.42, cz + 0.14, 0.14, 0.02, 0.36, 8, '#dc2626'));
  sParts.push(solidBox(cx, 1.66, cz + 0.11, 1.55, 0.06, 0.05, '#1e293b'));
  for (const ex of [-1.25, 1.25]) {
    sParts.push(solidCyl(cx + ex, 0.44, cz + 0.22, 0.13, 0.13, 0.72, 8, '#ef4444'));
    sParts.push(solidCyl(cx + ex, 0.84, cz + 0.22, 0.04, 0.05, 0.14, 6, '#0f172a'));
  }
}

function addTireAirWaterPost3D(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  brandHex: string,
  neonCol: THREE.Color
) {
  // Concrete plinth + sleek vertical air/water tower + glowing PSI gauge dial + coiled hose
  sParts.push(solidBox(cx, 0.1, cz, 1.15, 0.18, 1.15, '#64748b'));
  sParts.push(solidBox(cx, 1.18, cz, 0.56, 2.04, 0.46, '#1e293b'));
  sParts.push(solidBox(cx, 2.08, cz, 0.64, 0.32, 0.54, brandHex));
  aParts.push(solidCyl(cx, 1.56, cz + 0.25, 0.18, 0.18, 0.05, 10, neonCol, Math.PI / 2));
  // Coiled rubber air hose & stainless water tap on side
  sParts.push(solidCyl(cx + 0.34, 1.08, cz, 0.22, 0.22, 0.1, 10, '#090d16', 0, Math.PI / 2));
  sParts.push(solidCyl(cx - 0.32, 0.88, cz, 0.04, 0.04, 0.45, 6, '#cbd5e1', 0, 0.4));
}

function addFeatherFlag3D(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  flagHex: string,
  neonCol: THREE.Color
) {
  sParts.push(solidCyl(cx, 2.25, cz, 0.035, 0.05, 4.5, 6, '#cbd5e1'));
  sParts.push(solidBox(cx + 0.36, 2.55, cz, 0.68, 3.15, 0.05, flagHex));
  aParts.push(solidBox(cx + 0.68, 2.55, cz, 0.05, 3.05, 0.06, neonCol));
}

/**
 * Hyper-Detailed 3D Fuel Dispenser Island:
 * - Multi-grade color-coded fuel pistols (95 green, 98 blue, 100 red, ДТ yellow)
 * - Curved 3-segment hanging rubber hoses looping from high retractor mast
 * - Dual illuminated liter/ruble screens, payment keypad, squeegee bucket & steel U-bollards!
 */
function addFuelPumpIsland3D(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  ix: number,
  iz: number,
  brandHex: string,
  accentNeon: THREE.Color,
  warmLight: THREE.Color
) {
  // Raised concrete curb island + yellow/black nose guards + steel U-loop crash bollards
  sParts.push(solidBox(ix, 0.16, iz, 1.72, 0.28, 6.1, '#64748b'));
  sParts.push(solidCyl(ix, 0.16, iz + 2.95, 0.84, 0.84, 0.27, 10, '#475569'));
  sParts.push(solidCyl(ix, 0.16, iz - 2.95, 0.84, 0.84, 0.27, 10, '#475569'));
  for (const bz of [-2.75, 2.75]) {
    sParts.push(solidCyl(ix - 0.36, 0.58, iz + bz, 0.075, 0.085, 0.88, 7, '#facc15'));
    sParts.push(solidCyl(ix + 0.36, 0.58, iz + bz, 0.075, 0.085, 0.88, 7, '#facc15'));
    sParts.push(solidBox(ix, 0.98, iz + bz, 0.82, 0.12, 0.12, '#facc15'));
  }

  // Dispenser cabinet + brushed stainless side columns + branded top valence
  sParts.push(solidBox(ix, 1.34, iz, 0.94, 2.12, 1.72, '#0f172a'));
  sParts.push(solidBox(ix, 1.34, iz - 0.84, 0.98, 2.08, 0.12, '#cbd5e1'));
  sParts.push(solidBox(ix, 1.34, iz + 0.84, 0.98, 2.08, 0.12, '#cbd5e1'));
  sParts.push(solidBox(ix, 2.32, iz, 1.08, 0.42, 1.88, brandHex));
  aParts.push(solidBox(ix, 2.55, iz, 1.12, 0.07, 1.92, accentNeon));

  // Dual-sided illuminated digital liter/price screens + grade selector badges + card reader
  const nozzleCols = ['#22c55e', '#38bdf8', '#ef4444', '#eab308'];
  for (const side of [-1, 1]) {
    aParts.push(solidBox(ix + side * 0.49, 1.68, iz, 0.04, 0.54, 0.92, accentNeon));
    sParts.push(solidBox(ix + side * 0.49, 1.24, iz + 0.52, 0.06, 0.28, 0.24, '#334155'));

    // 4 Color-coded pistol holsters + curved 3D hanging rubber hoses (upper drop + bottom loop + return to pistol)
    for (let n = 0; n < 4; n++) {
      const nz = iz - 0.54 + n * 0.36;
      sParts.push(solidBox(ix + side * 0.5, 1.12, nz, 0.11, 0.22, 0.14, nozzleCols[n]));
      // Pistol handle angled outward
      sParts.push(solidBox(ix + side * 0.56, 1.16, nz, 0.09, 0.08, 0.18, nozzleCols[n]));
    }
    for (const hz of [iz - 0.48, iz + 0.48]) {
      // High retractor mast -> hanging hose drop -> lower loop curve -> up to pistol nozzle!
      sParts.push(solidCyl(ix + side * 0.57, 1.48, hz, 0.028, 0.028, 1.32, 6, '#111827', 0, side * 0.08));
      sParts.push(solidCyl(ix + side * 0.6, 0.76, hz, 0.028, 0.028, 0.24, 6, '#111827', Math.PI / 3));
      sParts.push(solidCyl(ix + side * 0.54, 0.94, hz + 0.08, 0.026, 0.026, 0.42, 6, '#1f2937', -0.28));
    }
  }

  // Island service kit: trash bin + blue windshield washer squeegee bucket + paper towel box!
  sParts.push(solidBox(ix, 0.62, iz - 1.85, 0.62, 0.68, 0.62, '#334155'));
  sParts.push(solidCyl(ix, 0.52, iz + 1.85, 0.22, 0.18, 0.48, 8, '#0284c7'));
  sParts.push(solidCyl(ix + 0.06, 0.88, iz + 1.85, 0.02, 0.02, 0.52, 5, '#e2e8f0', 0.22));
  sParts.push(solidBox(ix, 1.24, iz - 1.85, 0.36, 0.32, 0.26, '#cbd5e1'));
  aParts.push(solidBox(ix, 6.08, iz, 2.0, 0.08, 4.6, warmLight));
}

/**
 * Detailed 3D Tire Rack (`стеллаж с шинами`) with individual round rubber tires & alloy rim centers!
 */
function addTireRack3D(
  sParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  rotY: number,
  frameHex = '#dc2626'
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toPlot = (lx: number, lz: number): [number, number] => [
    cx + lx * cosR + lz * sinR,
    cz - lx * sinR + lz * cosR,
  ];

  // Steel rack uprights + 2 horizontal shelf bars
  for (const ux of [-1.45, 1.45]) {
    const [px, pz] = toPlot(ux, 0);
    sParts.push(solidBox(px, 1.15, pz, 0.1, 2.3, 0.56, frameHex, rotY));
  }
  sParts.push(solidBox(cx, 0.52, cz, 3.0, 0.08, 0.52, '#475569', rotY));
  sParts.push(solidBox(cx, 1.48, cz, 3.0, 0.08, 0.52, '#475569', rotY));

  // 4 upright 3D rubber tires per shelf (8 tires total!)
  for (const ty of [0.92, 1.88]) {
    for (const tx of [-1.05, -0.35, 0.35, 1.05]) {
      const [wx, wz] = toPlot(tx, 0);
      sParts.push(solidCyl(wx, ty, wz, 0.34, 0.34, 0.26, 10, '#0b0f17', 0, Math.PI / 2, rotY));
      sParts.push(solidCyl(wx, ty, wz, 0.19, 0.19, 0.27, 8, '#cbd5e1', 0, Math.PI / 2, rotY));
    }
  }
}

/**
 * Detailed Two-Post Hydraulic Car Lift (`двухстоечный гидравлический подъемник СТО`)
 */
function addHydraulicLift3D(
  sParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  postHex: string
) {
  for (const side of [-1, 1]) {
    const px = cx + side * 1.48;
    // Heavy bolted floor plate + vertical hydraulic column + top motor cylinder
    sParts.push(solidBox(px, 0.06, cz, 0.56, 0.1, 0.68, '#334155'));
    sParts.push(solidBox(px, 1.95, cz, 0.32, 3.8, 0.36, postHex));
    sParts.push(solidCyl(px, 4.05, cz, 0.11, 0.11, 0.55, 8, '#0f172a'));
    // Elevated lifting carriage + front/rear swing arms supporting the raised car at y = 1.44m!
    sParts.push(solidBox(px - side * 0.58, 1.42, cz, 1.15, 0.12, 0.26, '#facc15'));
    sParts.push(solidBox(px - side * 0.72, 1.44, cz - 0.92, 0.95, 0.09, 1.65, '#475569'));
    sParts.push(solidBox(px - side * 0.72, 1.44, cz + 0.92, 0.95, 0.09, 1.65, '#475569'));
  }
  // Overhead hydraulic cable bridge
  sParts.push(solidBox(cx, 3.82, cz, 3.28, 0.16, 0.26, postHex));
}

/**
 * Shared Supermarket Builder for 3 distinct supermarket chains:
 * - variant 0: МАРКЕТ 24 (Emerald & Crisp Alabaster)
 * - variant 1: EURO MARKET (Anthracite Graphite & Ruby Crimson)
 * - variant 2: ГЛОБУС FRESH (Warm Terracotta Timber Slats & Amber Gold)
 */
function buildSupermarketVariant(
  variant: 0 | 1 | 2,
  sParts: THREE.BufferGeometry[],
  pParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  asphParts: THREE.BufferGeometry[],
  warmLight: THREE.Color
) {
  const themes = [
    {
      shell: '#d2dbe6',
      upper: '#dce4ee',
      fascia: '#059669',
      vestibule: '#064e3b',
      neon: new THREE.Color('#4ade80').multiplyScalar(1.08),
      subNeon: new THREE.Color('#38f8ff').multiplyScalar(1.08),
      storeTile: 3,
      roofTile: 16,
      cartHex: '#10b981',
      treeA: 'maple' as TreeSpecies,
      treeB: 'birch' as TreeSpecies,
    },
    {
      shell: '#1e2430',
      upper: '#272f3f',
      fascia: '#be123c',
      vestibule: '#881337',
      neon: new THREE.Color('#fb7185').multiplyScalar(1.10),
      subNeon: new THREE.Color('#ffd15c').multiplyScalar(1.06),
      storeTile: 17,
      roofTile: 18,
      cartHex: '#e11d48',
      treeA: 'oak' as TreeSpecies,
      treeB: 'poplar' as TreeSpecies,
    },
    {
      shell: '#2d241e',
      upper: '#44352b',
      fascia: '#d97706',
      vestibule: '#92400e',
      neon: new THREE.Color('#fbbf24').multiplyScalar(1.08),
      subNeon: new THREE.Color('#4ade80').multiplyScalar(1.06),
      storeTile: 19,
      roofTile: 20,
      cartHex: '#f59e0b',
      treeA: 'spruce' as TreeSpecies,
      treeB: 'maple' as TreeSpecies,
    },
  ];
  const th = themes[variant];
  const rng = mulberry32(4100 + variant * 137);

  // 1. Structural Shell with Architectural Variation per Chain!
  sParts.push(solidBox(0, 4.0, -9.0, 34.4, 8.0, 18.0, th.shell));
  sParts.push(solidBox(-16.2, 4.0, 2.0, 1.9, 8.0, 4.2, th.shell));
  sParts.push(solidBox(16.2, 4.0, 2.0, 1.9, 8.0, 4.2, th.shell));
  sParts.push(solidBox(0, 6.25, 2.0, 34.4, 3.3, 4.2, th.upper));
  sParts.push(solidBox(0, 7.35, -7.0, 35.0, 1.4, 22.8, th.fascia));
  aParts.push(solidBox(0, 8.1, -7.0, 35.2, 0.2, 23.0, th.neon));

  if (variant === 1) {
    // EURO MARKET: Sculpted crimson angled portal frames & vertical metallic fins!
    for (const fx of [-14.2, -10.4, 10.4, 14.2]) {
      sParts.push(solidBox(fx, 4.1, 4.22, 0.42, 7.8, 0.45, '#be123c'));
    }
    sParts.push(solidBox(0, 4.8, 5.25, 34.2, 0.48, 2.7, '#0f172a'));
  } else if (variant === 2) {
    // ГЛОБУС FRESH: Warm timber architectural louver slats across upper facade!
    for (let sx = -15; sx <= 15; sx += 2.5) {
      sParts.push(solidBox(sx, 6.1, 4.18, 0.28, 2.6, 0.32, '#92400e'));
    }
    sParts.push(solidBox(0, 4.65, 5.2, 33.8, 0.42, 2.5, '#451a03'));
  } else {
    sParts.push(solidBox(0, 4.55, 5.1, 33.8, 0.36, 2.45, '#0f172a'));
  }
  aParts.push(solidBox(0, 4.38, 5.45, 32.0, 0.08, 0.45, warmLight));

  // Large 3D Rooftop Illuminated Brand Sign ("вывеска сверху")!
  addRooftopTrussSign(sParts, pParts, aParts, 0, 8.05, -2.5, 21.5, 3.4, th.roofTile, th.neon);

  // 2. Deep Hyper-Detailed See-Through Interior behind Storefront Glass
  // Warm porcelain sales-floor slab + 7 linear LED ceiling banks
  sParts.push(solidBox(0, 0.14, 2.05, 31.2, 0.24, 3.98, '#fef3c7'));
  for (const lx of [-13.2, -8.8, -4.4, 0, 4.4, 8.8, 13.2]) {
    aParts.push(solidBox(lx, 4.28, 2.0, 2.8, 0.09, 3.55, warmLight));
  }

  // Full Back-Wall Illuminated Dairy & Beverage Cooler Cabinets (left & right wings)
  for (const bankX of [-9.6, 9.6]) {
    sParts.push(solidBox(bankX, 2.05, 0.24, 10.6, 3.55, 0.38, '#0f172a'));
    aParts.push(
      solidBox(
        bankX,
        2.05,
        0.46,
        10.2,
        3.2,
        0.06,
        new THREE.Color(bankX < 0 ? '#ccead6' : '#cbe4f8').multiplyScalar(0.96)
      )
    );
    // Stocked horizontal cooler shelves + glass door mullions
    const drinkRowCols = ['#38bdf8', '#ef4444', '#22c55e', '#fbbf24'];
    for (let r = 0; r < 4; r++) {
      sParts.push(
        solidBox(bankX, 0.72 + r * 0.74, 0.52, 9.9, 0.24, 0.16, drinkRowCols[(r + variant) % 4])
      );
    }
    for (let d = -4; d <= 4; d += 2) {
      sParts.push(solidBox(bankX + d * 1.15, 2.05, 0.56, 0.07, 3.25, 0.08, '#475569'));
    }
  }

  // 6 Stocked Multi-Tier Grocery Gondolas + End-Cap Displays + Hanging Illuminated Aisle Signs!
  const shelfColors = ['#ef4444', '#22c55e', '#f59e0b', '#38bdf8', '#a855f7', '#fb7185'];
  const aisleXs = [-13.6, -10.5, -7.4, 7.4, 10.5, 13.6];
  for (let aIdx = 0; aIdx < aisleXs.length; aIdx++) {
    const sx = aisleXs[aIdx];
    sParts.push(solidBox(sx, 1.52, 1.98, 0.98, 2.52, 2.85, '#334155'));
    for (let tier = 0; tier < 4; tier++) {
      const ty = 0.56 + tier * 0.62;
      sParts.push(
        solidBox(sx, ty, 1.98, 1.14, 0.26, 2.72, shelfColors[(aIdx + tier + variant) % 6])
      );
    }
    // Promotional end-cap facing storefront window + hanging illuminated aisle category sign
    sParts.push(solidBox(sx, 1.18, 3.48, 0.92, 1.85, 0.28, th.fascia));
    aParts.push(solidBox(sx, 3.55, 2.25, 1.45, 0.32, 0.08, aIdx % 2 === 0 ? th.neon : th.subNeon));
  }

  // Fresh Produce & Bakery Island near right front window
  sParts.push(solidBox(4.9, 0.62, 1.48, 2.1, 0.78, 1.55, '#78350f'));
  sParts.push(solidBox(4.35, 1.06, 1.48, 0.88, 0.2, 1.35, '#22c55e'));
  sParts.push(solidBox(5.42, 1.06, 1.48, 0.88, 0.2, 1.35, '#f97316'));

  // 3 Staffed Checkout Lanes with Conveyor Belts, Sneeze Guards, POS Screens & Lit Lane Cubes!
  for (let cIdx = 0; cIdx < 3; cIdx++) {
    const cx = [-4.85, -3.35, 3.55][cIdx];
    sParts.push(solidBox(cx, 0.64, 2.68, 1.02, 0.98, 2.35, '#1e293b'));
    sParts.push(solidBox(cx, 1.16, 2.68, 0.9, 0.07, 2.2, '#090d16'));
    aParts.push(solidBox(cx, 1.52, 2.18, 0.38, 0.34, 0.07, th.subNeon));
    // Overhead checkout number pole & illuminated cube
    sParts.push(solidCyl(cx + 0.38, 2.15, 2.2, 0.03, 0.03, 1.8, 5, '#94a3b8'));
    aParts.push(solidBox(cx + 0.38, 3.08, 2.2, 0.34, 0.34, 0.34, th.neon));
  }

  // EAS Anti-Theft Security Gate Pedestals right inside the entrance vestibule!
  for (const gx of [-1.28, 1.28]) {
    sParts.push(solidBox(gx, 0.82, 4.35, 0.08, 1.52, 0.42, '#cbd5e1'));
    aParts.push(solidBox(gx, 1.42, 4.35, 0.1, 0.22, 0.38, th.subNeon));
  }

  // Storefront Mullions, Transom Bars & Kickplate
  sParts.push(solidBox(-9.6, 0.36, 4.02, 11.6, 0.48, 0.18, '#1e293b'));
  sParts.push(solidBox(9.6, 0.36, 4.02, 11.6, 0.48, 0.18, '#1e293b'));
  sParts.push(solidBox(-9.6, 3.25, 4.04, 11.6, 0.12, 0.2, '#0f172a'));
  sParts.push(solidBox(9.6, 3.25, 4.04, 11.6, 0.12, 0.2, '#0f172a'));
  for (const mx of [-15.2, -12.6, -10.0, -7.4, -4.8, 4.8, 7.4, 10.0, 12.6, 15.2]) {
    sParts.push(solidBox(mx, 2.35, 4.04, 0.16, 4.2, 0.22, '#0f172a'));
  }

  // Facade & Side Brand Signage Panels
  pParts.push(signPanel(-8.9, 5.9, 4.18, 13.8, 2.4, th.storeTile, 0));
  pParts.push(signPanel(8.9, 5.9, 4.18, 13.8, 2.4, th.storeTile, 0));
  pParts.push(signPanel(17.28, 3.8, -7.0, 14.5, 5.8, th.storeTile, Math.PI / 2));
  pParts.push(signPanel(-17.28, 3.8, -7.0, 14.5, 5.8, th.storeTile, -Math.PI / 2));

  // 3. Sliding Glass Entrance Vestibule with Overhead Motion Radar & Welcome Mat
  sParts.push(solidBox(-3.0, 2.15, 5.25, 0.28, 4.3, 2.5, '#0f172a'));
  sParts.push(solidBox(3.0, 2.15, 5.25, 0.28, 4.3, 2.5, '#0f172a'));
  sParts.push(solidBox(0, 4.15, 5.25, 6.28, 0.42, 2.6, th.vestibule));
  aParts.push(solidBox(0, 4.38, 5.25, 6.4, 0.16, 2.72, th.neon));
  // Parted automatic sliding doors + radar sensor pod + ribbed entrance mat
  sParts.push(solidBox(-2.02, 1.95, 6.45, 1.75, 3.7, 0.08, '#164e63'));
  sParts.push(solidBox(2.02, 1.95, 6.45, 1.75, 3.7, 0.08, '#164e63'));
  aParts.push(solidBox(-1.12, 1.95, 6.48, 0.06, 3.6, 0.1, th.subNeon));
  aParts.push(solidBox(1.12, 1.95, 6.48, 0.06, 3.6, 0.1, th.subNeon));
  sParts.push(solidBox(0, 3.86, 6.56, 1.15, 0.18, 0.22, '#cbd5e1'));
  sParts.push(solidBox(0, 0.045, 6.85, 3.4, 0.03, 1.35, '#1e293b'));

  // 4. Exterior Forecourt Equipment:
  // A) Covered Shopping Cart Corral
  sParts.push(solidBox(-12.8, 2.55, 8.8, 4.6, 0.18, 4.2, th.fascia));
  aParts.push(solidBox(-12.8, 2.66, 8.8, 4.72, 0.09, 4.32, th.neon));
  for (const cx of [-14.9, -10.7]) {
    for (const cz of [6.9, 10.7]) {
      sParts.push(solidCyl(cx, 1.28, cz, 0.08, 0.09, 2.55, 6, '#94a3b8'));
    }
  }
  for (const rowX of [-13.6, -12.0]) {
    for (const cartZ of [7.6, 8.7, 9.8]) {
      addShoppingCart3D(sParts, rowX, cartZ, th.cartHex);
    }
  }

  // B) Left Facade: Smart Parcel Locker ("ПОСТОМАТ") + Outdoor Fresh Produce & Beverage Stand!
  const lockerColors = ['#0284c7', '#be123c', '#d97706'];
  addParcelLocker3D(sParts, aParts, -5.85, 4.46, 0, lockerColors[variant], th.subNeon);
  addOutdoorProduceStand3D(sParts, aParts, -9.15, 4.64, th.fascia, warmLight);

  // C) Right Facade: Twin 24/7 Drink Coolers + Bank ATM Kiosk with Privacy Wings + Ice Chest!
  sParts.push(solidBox(6.1, 1.18, 4.65, 1.35, 2.32, 0.95, '#991b1b'));
  aParts.push(
    solidBox(6.1, 1.38, 5.14, 1.08, 1.45, 0.06, new THREE.Color('#fb7185').multiplyScalar(1.35))
  );
  sParts.push(solidBox(7.85, 1.18, 4.65, 1.35, 2.32, 0.95, '#0c4a6e'));
  aParts.push(solidBox(7.85, 1.38, 5.14, 1.08, 1.45, 0.06, th.subNeon));

  // Detailed ATM 24/7 with side privacy shields & keypad shelf
  sParts.push(solidBox(10.6, 1.25, 4.48, 1.48, 2.46, 0.8, '#1e293b'));
  sParts.push(solidBox(9.88, 1.42, 4.78, 0.08, 1.25, 0.44, '#334155'));
  sParts.push(solidBox(11.32, 1.42, 4.78, 0.08, 1.25, 0.44, '#334155'));
  aParts.push(solidBox(10.6, 2.24, 4.9, 1.32, 0.28, 0.06, th.neon));
  aParts.push(solidBox(10.6, 1.52, 4.9, 0.72, 0.54, 0.06, th.subNeon));
  sParts.push(solidBox(10.6, 1.12, 4.98, 0.82, 0.08, 0.28, '#64748b'));

  // Outdoor Ice & Bottled Beverage Chest
  sParts.push(solidBox(13.35, 0.62, 4.62, 2.05, 1.16, 0.92, '#e2e8f0'));
  sParts.push(solidBox(13.35, 1.22, 4.62, 2.12, 0.1, 0.98, '#0284c7'));

  // 5. Entrance Bollards, Promotional A-Board & Trash Bins
  for (const bx of [-7.4, -4.8, -2.4, 2.4, 4.8, 7.4]) {
    sParts.push(solidCyl(bx, 0.48, 8.2, 0.11, 0.13, 0.94, 8, '#cbd5e1'));
    aParts.push(
      solidCyl(bx, 0.82, 8.2, 0.118, 0.118, 0.09, 8, new THREE.Color('#ffd15c').multiplyScalar(1.35))
    );
  }
  addSidewalkPromoBoard3D(sParts, aParts, 4.8, 7.45, th.fascia, th.neon);
  for (const tx of [-3.9, 3.9]) {
    sParts.push(solidCyl(tx, 0.42, 6.9, 0.26, 0.23, 0.82, 8, '#1e293b'));
    sParts.push(solidCyl(tx, 0.88, 6.9, 0.28, 0.28, 0.1, 8, th.fascia));
  }

  // 6. High-Detail Textured Customer Parking Asphalt Pad + Concrete Wheel Stops + Overhead Lot Lamps!
  asphParts.push(forecourtAsphaltPad(0, 0.032, 22.0, 35.0, 26.2, 0));
  for (const bayX of [-12, -6, 0, 6, 12]) {
    sParts.push(solidBox(bayX, 0.11, 10.15, 2.1, 0.15, 0.28, '#94a3b8'));
  }
  // Glowing Pit-Stop Welcome Frame in free center bays (X = 0 & X = +6)
  aParts.push(solidBox(-2.75, 0.055, 13.1, 0.16, 0.025, 5.4, th.neon));
  aParts.push(solidBox(2.75, 0.055, 13.1, 0.16, 0.025, 5.4, th.neon));
  aParts.push(solidBox(0, 0.055, 10.45, 5.66, 0.025, 0.18, th.neon));

  // Twin Parking Lot Floodlight Poles + Flanking Temperate Trees on Forecourt Islands!
  for (const side of [-1, 1]) {
    const lx = side * 16.4;
    sParts.push(solidCyl(lx, 3.8, 19.5, 0.11, 0.16, 7.6, 7, '#475569'));
    sParts.push(solidBox(lx - side * 0.75, 7.55, 19.5, 1.6, 0.16, 0.48, '#1e293b'));
    aParts.push(solidBox(lx - side * 0.85, 7.44, 19.5, 1.2, 0.08, 0.38, warmLight));
  }
  appendTree3D(sParts, -16.6, 27.5, th.treeA, 0.92 + variant * 0.08, rng, true);
  appendTree3D(sParts, -16.6, 11.2, th.treeB, 0.78 + variant * 0.07, rng, true);

  // 7. Tall Roadside Brand + P Totem Sign at Driveway Entrance
  sParts.push(solidCyl(15.8, 5.4, 28.5, 0.28, 0.36, 10.8, 8, '#cbd5e1'));
  sParts.push(solidBox(15.8, 9.0, 28.5, 4.4, 3.8, 0.74, '#0f172a'));
  pParts.push(signPanel(15.8, 9.8, 28.9, 4.1, 2.0, th.roofTile, 0));
  pParts.push(signPanel(15.8, 9.8, 28.1, 4.1, 2.0, th.roofTile, Math.PI));
  pParts.push(signPanel(15.8, 7.8, 28.9, 4.1, 1.5, 31, 0));
  pParts.push(signPanel(15.8, 7.8, 28.1, 4.1, 1.5, 31, Math.PI));

  // Rooftop HVAC chillers, galvanized ventilation ducting & access hatch
  sParts.push(solidBox(-9, 8.65, -11.5, 4.6, 1.35, 3.5, '#64748b'));
  sParts.push(solidCyl(-10.1, 9.38, -11.5, 0.82, 0.82, 0.14, 8, '#1e293b'));
  sParts.push(solidCyl(-7.9, 9.38, -11.5, 0.82, 0.82, 0.14, 8, '#1e293b'));
  sParts.push(solidBox(8, 8.55, -12.0, 3.9, 1.25, 3.2, '#64748b'));
  sParts.push(solidBox(-0.5, 8.38, -11.8, 12.6, 0.55, 0.72, '#94a3b8'));
}

/**
 * Shared Gas Station Builder for 3 distinct fuel chains:
 * - variant 0: HYPERCHARGE АЗС (Teal/Cyan Modern Canopy + EV Supercharger)
 * - variant 1: SEVER OIL · СЕВЕРНЕФТЬ (Cobalt Blue Twin-Wing Sculpted Canopy)
 * - variant 2: APEX FUEL 102 (Crimson & Carbon Racing T-Pillar Station)
 */
function buildGasStationVariant(
  variant: 0 | 1 | 2,
  sParts: THREE.BufferGeometry[],
  pParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  asphParts: THREE.BufferGeometry[],
  warmLight: THREE.Color
) {
  const themes = [
    {
      canopyDeck: '#dce4ee',
      fascia: '#0d9488',
      storeWall: '#1e293b',
      neon: new THREE.Color('#38f8ff').multiplyScalar(1.08),
      storeTile: 2,
      roofTile: 21,
      totemTile: 28,
      treeSp: 'birch' as TreeSpecies,
    },
    {
      canopyDeck: '#cbd5e1',
      fascia: '#0284c7',
      storeWall: '#0f172a',
      neon: new THREE.Color('#7dd3fc').multiplyScalar(1.08),
      storeTile: 22,
      roofTile: 22,
      totemTile: 28,
      treeSp: 'spruce' as TreeSpecies,
    },
    {
      canopyDeck: '#18181b',
      fascia: '#dc2626',
      storeWall: '#18181b',
      neon: new THREE.Color('#fbbf24').multiplyScalar(1.08),
      storeTile: 23,
      roofTile: 23,
      totemTile: 29,
      treeSp: 'oak' as TreeSpecies,
    },
  ];
  const th = themes[variant];
  const rng = mulberry32(5200 + variant * 97);

  // Textured Gas Station Forecourt Asphalt Pad
  asphParts.push(forecourtAsphaltPad(0, 0.032, 6.5, 36.0, 30.0, 1));

  // Canopy Architecture (distinct shape per fuel chain!)
  if (variant === 0) {
    // HYPERCHARGE: Clean rectangular high-tech deck on 4 brushed-aluminum columns + EV Supercharger stall!
    sParts.push(solidBox(0, 6.6, 5.5, 28.5, 0.8, 15.2, th.canopyDeck));
    sParts.push(solidBox(0, 7.12, 5.5, 29.2, 0.5, 15.8, th.fascia));
    for (const px of [-10.8, 10.8]) {
      for (const pz of [0.5, 10.5]) {
        sParts.push(solidCyl(px, 3.3, pz, 0.4, 0.46, 6.5, 8, '#cbd5e1'));
      }
    }
    // Futuristic EV Ultra-Fast Charger Cabinet on far-right island
    sParts.push(solidBox(13.8, 1.25, 2.2, 0.92, 2.35, 0.62, '#0f172a'));
    aParts.push(solidBox(13.8, 1.48, 2.53, 0.56, 1.15, 0.05, th.neon));
  } else if (variant === 1) {
    // SEVER OIL: Twin-wing stepped cobalt canopy with angled V-columns!
    sParts.push(solidBox(0, 6.55, 5.5, 30.0, 0.72, 16.0, th.canopyDeck));
    sParts.push(solidBox(0, 7.12, 5.5, 30.8, 0.62, 16.8, th.fascia));
    sParts.push(solidBox(0, 7.62, 5.5, 18.0, 0.42, 17.2, '#0369a1'));
    for (const px of [-10.5, 10.5]) {
      sParts.push(solidBox(px, 3.3, 5.5, 0.72, 6.5, 2.4, '#e2e8f0'));
      aParts.push(solidBox(px + (px > 0 ? 0.39 : -0.39), 3.3, 5.5, 0.06, 5.4, 0.35, th.neon));
    }
  } else {
    // APEX FUEL 102: Motorsport carbon-black & crimson T-portal canopy!
    sParts.push(solidBox(0, 6.65, 5.5, 29.4, 0.82, 15.6, th.canopyDeck));
    sParts.push(solidBox(0, 7.18, 5.5, 30.2, 0.56, 16.4, th.fascia));
    for (const px of [-6.0, 6.0]) {
      sParts.push(solidBox(px, 3.35, 5.5, 0.85, 6.6, 1.25, '#27272a'));
    }
  }

  // Recessed Canopy Ceiling Downlight Grid
  for (const lx of [-9.0, -3.0, 3.0, 9.0]) {
    for (const lz of [2.2, 8.8]) {
      aParts.push(solidBox(lx, 6.16, lz, 1.65, 0.06, 1.15, warmLight));
    }
  }

  aParts.push(solidBox(0, 7.48, 5.5, 30.4, 0.18, 16.6, th.neon));
  // Front & rear illuminated canopy brand signs + Side Fascia Signs!
  pParts.push(signPanel(0, 7.15, 13.95, 15.5, 1.35, th.roofTile, 0));
  pParts.push(signPanel(0, 7.15, -2.95, 15.5, 1.35, th.roofTile, Math.PI));

  // 3 Hyper-Detailed Multi-Nozzle Fuel Dispenser Islands (X = -6, 0, +6; lanes at ±3m & ±9.2m wide open!)
  for (const ix of [-6, 0, 6]) {
    addFuelPumpIsland3D(sParts, aParts, ix, 5.5, th.fascia, th.neon, warmLight);
  }

  // Rear 24/7 Convenience Store & Espresso Café with See-Through 3D Interior!
  // Back & side structural walls (Z in [-13.9..-6.9]) + recessed glass storefront bay (Z in [-6.9..-4.9])
  sParts.push(solidBox(0, 2.75, -10.5, 24.4, 5.5, 6.8, th.storeWall));
  sParts.push(solidBox(-11.4, 2.75, -5.9, 1.6, 5.5, 2.4, th.storeWall));
  sParts.push(solidBox(11.4, 2.75, -5.9, 1.6, 5.5, 2.4, th.storeWall));
  sParts.push(solidBox(0, 4.65, -5.9, 24.4, 1.7, 2.4, th.storeWall));
  sParts.push(solidBox(0, 5.38, -9.2, 25.0, 0.55, 9.8, th.fascia));

  // Warm lit interior floor + ceiling LEDs + back-wall cold drink fridges + espresso machine & pastry bar!
  sParts.push(solidBox(0, 0.12, -5.95, 20.8, 0.2, 2.15, '#fef3c7'));
  for (const clx of [-6.8, 0, 6.8]) {
    aParts.push(solidBox(clx, 3.72, -5.85, 3.4, 0.08, 1.65, warmLight));
  }
  // Glowing cold drink coolers along store rear wall
  aParts.push(
    solidBox(-6.6, 1.85, -6.98, 6.2, 2.65, 0.08, new THREE.Color('#cbe2f8').multiplyScalar(0.95))
  );
  aParts.push(
    solidBox(6.6, 1.85, -6.98, 6.2, 2.65, 0.08, new THREE.Color('#f1e2ab').multiplyScalar(0.95))
  );
  // Espresso coffee bar + chrome 2-group espresso machine + golden pastry case (left)
  sParts.push(solidBox(-5.6, 0.62, -5.75, 4.4, 1.02, 0.85, '#451a03'));
  sParts.push(solidBox(-6.4, 1.32, -5.75, 0.92, 0.46, 0.56, '#e2e8f0')); // espresso machine
  sParts.push(solidBox(-4.3, 1.28, -5.72, 1.45, 0.42, 0.62, '#fde68a')); // pastry display
  // Checkout & hot-dog counter (right)
  sParts.push(solidBox(5.4, 0.62, -5.75, 4.2, 1.02, 0.85, '#1e293b'));
  aParts.push(solidBox(4.4, 1.42, -5.72, 0.48, 0.38, 0.07, th.neon));

  // Storefront glass mullions + central sliding glass entrance door + exterior ice chest
  for (const mx of [-10.4, -7.2, -4.0, -1.5, 1.5, 4.0, 7.2, 10.4]) {
    sParts.push(solidBox(mx, 1.92, -4.84, 0.14, 3.75, 0.16, '#0f172a'));
  }
  aParts.push(solidBox(-0.78, 1.85, -4.82, 0.05, 3.4, 0.08, th.neon));
  aParts.push(solidBox(0.78, 1.85, -4.82, 0.05, 3.4, 0.08, th.neon));
  sParts.push(solidBox(-8.6, 0.58, -4.35, 1.9, 1.05, 0.82, '#e2e8f0')); // outdoor ice chest

  // Upper storefront fascia banners + Rooftop Truss Sign!
  pParts.push(signPanel(-6.0, 4.65, -4.66, 10.8, 1.45, th.storeTile, 0));
  pParts.push(signPanel(6.0, 4.65, -4.66, 10.8, 1.45, th.storeTile, 0));
  addRooftopTrussSign(sParts, pParts, aParts, 0, 5.66, -9.2, 16.8, 2.8, th.roofTile, th.neon);

  // Forecourt Safety & Service Equipment:
  // 1) Red Fire-Safety Stand ("ПОЖАРНЫЙ ЩИТ") with sandbox & extinguishers at rear left corner
  addFireSafetyStand3D(sParts, -14.2, -5.2);
  // 2) Tire Air & Water Tower ("ПОДКАЧКА ШИН · ВОДА") on right island
  addTireAirWaterPost3D(sParts, aParts, 14.3, 8.2, th.fascia, th.neon);
  // 3) Branded Feather Flags ("виндеры") along outer left curb island
  addFeatherFlag3D(sParts, aParts, -15.6, 10.4, th.fascia, th.neon);
  addFeatherFlag3D(sParts, aParts, -15.6, 3.2, th.fascia, th.neon);

  // Tall Digital Fuel Price Totem at Forecourt Entrance + Temperate Tree Island!
  sParts.push(solidBox(15.4, 5.2, 14.5, 3.4, 10.4, 0.92, '#0f172a'));
  aParts.push(solidBox(15.4, 10.48, 14.5, 3.6, 0.18, 1.04, th.neon));
  pParts.push(signPanel(15.4, 6.2, 15.0, 3.1, 6.8, th.totemTile, 0));
  pParts.push(signPanel(15.4, 6.2, 14.0, 3.1, 6.8, th.totemTile, Math.PI));

  appendTree3D(sParts, -16.4, 15.5, th.treeSp, 0.95, rng, true);
}

/**
 * Shared Car Wash Builder for 2 distinct Car Wash chains:
 * - variant 0: АКВА МОЙКА 24/7 (Sky-Blue & Cyan 3-Bay Self-Service Foam Wash)
 * - variant 1: FOAM LAB МОЙКА (Violet & Emerald Neon Tunnel + Turbo-Dryer Wash)
 */
function buildCarWashVariant(
  variant: 0 | 1,
  sParts: THREE.BufferGeometry[],
  pParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  asphParts: THREE.BufferGeometry[],
  warmLight: THREE.Color
) {
  const isFoamLab = variant === 1;
  const roofHex = isFoamLab ? '#1e1b4b' : '#e2e8f0';
  const fasciaHex = isFoamLab ? '#7c3aed' : '#0284c7';
  const wallAccent = isFoamLab ? '#4c1d95' : '#0369a1';
  const neonMain = isFoamLab
    ? new THREE.Color('#34d399').multiplyScalar(1.10)
    : new THREE.Color('#38f8ff').multiplyScalar(1.10);
  const neonSub = isFoamLab
    ? new THREE.Color('#e879f9').multiplyScalar(1.10)
    : new THREE.Color('#ffd15c').multiplyScalar(1.06);
  const storeTile = isFoamLab ? 27 : 0;
  const roofTile = isFoamLab ? 27 : 26;
  const rng = mulberry32(6300 + variant * 71);

  // Wet concrete & slotted drainage grate forecourt pad
  asphParts.push(forecourtAsphaltPad(-1.5, 0.032, 4.5, 34.0, 30.0, 2));

  // Wash Canopy Structure (3 open drive-through bays: X = -9.7, -2.1, +5.5!)
  sParts.push(solidBox(-2.1, 6.15, 0, 25.0, 0.72, 18.2, roofHex));
  sParts.push(solidBox(-2.1, 6.68, 0, 25.8, 0.52, 19.0, fasciaHex));
  aParts.push(solidBox(-2.1, 6.98, 0, 26.0, 0.18, 19.2, neonMain));

  // Rooftop Illuminated Brand Sign ("вывеска сверху")!
  addRooftopTrussSign(sParts, pParts, aParts, -2.1, 6.95, 2.0, 19.5, 3.1, roofTile, neonMain);

  // 4 Bay Partition Walls with stainless hose reels, coin/card payment terminals & swivel booms!
  for (let b = 0; b < 4; b++) {
    const bx = -13.5 + b * 7.6;
    sParts.push(solidBox(bx, 3.05, 0, 0.56, 5.75, 16.6, '#cbd5e1'));
    sParts.push(solidBox(bx, 1.15, 0, 0.68, 2.2, 16.7, wallAccent));
    // Payment terminal box with glowing touch screen inside each bay
    if (b < 3) {
      sParts.push(solidBox(bx + 0.45, 1.38, 3.8, 0.28, 0.92, 0.62, '#0f172a'));
      aParts.push(solidBox(bx + 0.61, 1.48, 3.8, 0.04, 0.42, 0.38, neonMain));
      // Holstered foam gun lance
      sParts.push(solidCyl(bx + 0.48, 1.18, 2.6, 0.03, 0.04, 1.25, 6, '#94a3b8', 0.25));
    }
  }

  // Inside each of the 3 bays: glowing foam/spray arch + overhead 360° stainless swivel boom & hanging hose!
  for (let bay = 0; bay < 3; bay++) {
    const cx = -9.7 + bay * 7.6;
    aParts.push(solidBox(cx - 3.0, 2.95, 3.2, 0.18, 5.3, 0.22, neonMain));
    aParts.push(solidBox(cx + 3.0, 2.95, 3.2, 0.18, 5.3, 0.22, neonMain));
    aParts.push(solidBox(cx, 5.52, 3.2, 6.2, 0.2, 0.24, neonMain));
    aParts.push(solidBox(cx, 2.95, -3.2, 0.16, 5.2, 0.18, neonSub));
    aParts.push(solidBox(cx, 5.65, 0, 5.0, 0.12, 0.55, warmLight));

    // Stainless overhead swivel boom + high-pressure water hose
    sParts.push(solidCyl(cx, 5.55, 0, 0.14, 0.14, 0.35, 8, '#e2e8f0'));
    sParts.push(solidBox(cx + 0.85, 5.4, 0.4, 2.1, 0.08, 0.08, '#cbd5e1', 0.35));
    sParts.push(solidCyl(cx + 1.75, 4.15, 0.75, 0.025, 0.025, 2.4, 6, '#0284c7'));
  }

  // Side Equipment & Coffee Lounge Kiosk + Fascia Banners
  sParts.push(solidBox(13.2, 2.75, 0, 5.2, 5.5, 14.5, '#1e293b'));
  pParts.push(signPanel(13.2, 2.75, 7.3, 4.8, 4.5, storeTile, 0));
  pParts.push(signPanel(-2.1, 5.35, 9.56, 13.5, 2.2, roofTile, 0));
  pParts.push(signPanel(-2.1, 5.35, -9.56, 13.5, 2.2, roofTile, Math.PI));

  // Twin Self-Service Vacuum & Tire-Inflator Islands on Front Apron
  for (const vx of [-13.2, 12.2]) {
    sParts.push(solidBox(vx, 1.38, 13.5, 1.05, 2.55, 1.05, fasciaHex));
    sParts.push(solidCyl(vx + 0.45, 2.85, 13.5, 0.04, 0.05, 1.4, 6, '#cbd5e1', 0, -0.45));
    aParts.push(solidBox(vx, 2.1, 14.06, 0.68, 0.45, 0.05, neonMain));
  }
  appendTree3D(sParts, 15.8, -10.5, 'birch', 0.98, rng, true);
}

/**
 * Shared СТО, Tire Shop & Upgrade Workshop Builder for 2 distinct service chains:
 * - variant 0: APEX TIRE & СТО (Graphite & Motorsport Crimson)
 * - variant 1: ПРОФИ СТО · ШИНЫ 24 (Industrial Slate & Warm Amber)
 *
 * Features:
 * - Left Bay (X = -7.6): Two-post hydraulic lift holding a real 3D garage car + tool cabinets + wheel balancer!
 * - Right Bay (X = +6.6): Wide OPEN PLAYER SERVICE BAY (X in [+2.8..+10.4], Z in [-6.8..+7.2]) with alignment tracks,
 *   diagnostic computer stand, 3D tire racks, forged rim showcase wall & rooftop brand truss sign!
 */
function buildStoWorkshopVariant(
  variant: 0 | 1,
  sParts: THREE.BufferGeometry[],
  pParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  asphParts: THREE.BufferGeometry[],
  warmLight: THREE.Color
) {
  const isProfi = variant === 1;
  const wallHex = isProfi ? '#262f3f' : '#1b1d26';
  const fasciaHex = isProfi ? '#d97706' : '#dc2626';
  const liftHex = isProfi ? '#f59e0b' : '#ef4444';
  const neonMain = isProfi
    ? new THREE.Color('#fbbf24').multiplyScalar(1.10)
    : new THREE.Color('#fb7185').multiplyScalar(1.10);
  const neonSub = new THREE.Color('#38f8ff').multiplyScalar(1.08);
  const storeTile = isProfi ? 7 : 5;
  const roofTile = isProfi ? 25 : 24;
  const rng = mulberry32(7400 + variant * 113);

  // 1. Two-Tone Workshop Epoxy + Forecourt Asphalt Pad
  asphParts.push(forecourtAsphaltPad(0, 0.032, 7.5, 34.4, 31.0, 3));

  // 2. Hollow Open-Bay Workshop Building Shell (Z in [-9.2..+6.8], Y up to 7.8m)
  // Rear workshop wall + Left outer wall + Right outer wall + Center divider pier + Roof slab
  sParts.push(solidBox(0, 3.9, -8.8, 33.6, 7.8, 1.2, wallHex)); // Rear wall
  sParts.push(solidBox(-16.1, 3.9, -1.0, 1.4, 7.8, 15.8, wallHex)); // Left wall
  sParts.push(solidBox(16.1, 3.9, -1.0, 1.4, 7.8, 15.8, wallHex)); // Right wall
  sParts.push(solidBox(-0.6, 3.9, -1.0, 1.4, 7.8, 15.6, '#334155')); // Center bay divider pier
  // Right-side tire showroom / reception room (X in [+11.2..+15.6]) leaving Player Bay X in [+2.8..+10.5] wide open!
  sParts.push(solidBox(13.4, 3.9, -1.0, 4.4, 7.8, 15.6, wallHex));
  pParts.push(signPanel(13.4, 2.75, 6.86, 4.1, 4.6, storeTile, 0));

  // Upper lintel header beam across the 2 open bays (clear headroom Y = 0..5.2m!) + Roof slab + Fascia
  sParts.push(solidBox(-7.8, 6.5, 6.4, 15.6, 2.6, 1.1, wallHex));
  sParts.push(solidBox(5.6, 6.5, 6.4, 11.4, 2.6, 1.1, wallHex));
  sParts.push(solidBox(0, 7.65, -1.0, 34.2, 0.7, 16.4, '#0f172a'));
  sParts.push(solidBox(0, 8.2, -1.0, 34.8, 0.95, 17.0, fasciaHex));
  aParts.push(solidBox(0, 8.74, -1.0, 35.0, 0.18, 17.2, neonMain));

  // Illuminated Bay Portal Frames around the OPEN PLAYER SERVICE BAY (X = +5.6, width 9.6m!)
  aParts.push(solidBox(0.22, 2.65, 6.88, 0.22, 5.2, 0.22, neonMain));
  aParts.push(solidBox(11.05, 2.65, 6.88, 0.22, 5.2, 0.22, neonMain));
  aParts.push(solidBox(5.63, 5.22, 6.88, 11.0, 0.24, 0.26, neonSub));

  // Front fascia banners & Side Tire Showcase Wall + Large 3D Rooftop Truss Sign!
  pParts.push(signPanel(-8.2, 6.45, 7.02, 13.8, 2.1, roofTile, 0));
  pParts.push(signPanel(5.8, 6.45, 7.02, 11.2, 2.1, 30, 0));
  pParts.push(signPanel(-16.86, 3.8, -1.0, 13.8, 5.6, storeTile, -Math.PI / 2));
  pParts.push(signPanel(16.86, 3.8, -1.0, 13.8, 5.6, 30, Math.PI / 2));
  addRooftopTrussSign(sParts, pParts, aParts, 0, 8.68, 1.2, 22.0, 3.4, roofTile, neonMain);

  // Bright Interior Workshop Ceiling LED Light Banks
  for (const lx of [-11.5, -5.0, 3.2, 8.2]) {
    aParts.push(solidBox(lx, 7.18, -1.2, 3.4, 0.1, 9.8, warmLight));
  }

  // 3. LEFT BAY (X = -7.8): Two-Post Hydraulic Lift + Tool Chests + Wheel Balancer + Air Compressor!
  addHydraulicLift3D(sParts, -7.8, -1.5, liftHex);
  // Mechanic's rolling red tool chest + blue air compressor + tire balancer
  sParts.push(solidBox(-13.8, 0.72, -5.2, 1.8, 1.38, 0.85, '#dc2626'));
  sParts.push(solidBox(-13.8, 0.72, -2.2, 1.1, 1.35, 1.1, '#1e293b')); // wheel balancer
  sParts.push(solidCyl(-13.3, 0.88, -2.2, 0.36, 0.36, 0.28, 10, '#090d16', 0, Math.PI / 2));
  sParts.push(solidCyl(-14.2, 0.65, 1.8, 0.38, 0.38, 1.65, 8, '#0284c7', Math.PI / 2)); // compressor tank

  // 4. RIGHT BAY (OPEN PLAYER PIT-BAY, X = +5.6): Tire Racks, Rim Display Banner & Diagnostic Stand!
  pParts.push(signPanel(5.6, 3.6, -8.12, 9.6, 4.2, 30, 0)); // Rear wall tire & rim banner
  addTireRack3D(sParts, 10.45, -1.8, Math.PI / 2, fasciaHex);
  addTireRack3D(sParts, 0.85, -2.2, -Math.PI / 2, fasciaHex);

  // Computerized 3D Alignment & ECU Tuning Stand at rear of Player Bay (Z = -7.2, safe behind stop zone)
  sParts.push(solidBox(5.6, 0.95, -7.35, 1.85, 1.85, 0.72, '#1e293b'));
  aParts.push(solidBox(5.6, 1.62, -6.96, 1.48, 0.82, 0.06, neonSub));

  // Forecourt Exterior Tire Merchandising Racks + Tall Roadside СТО Totem + Trees!
  addTireRack3D(sParts, 13.5, 9.2, 0, fasciaHex);
  for (const stackX of [-14.6, 15.6]) {
    sParts.push(solidCyl(stackX, 0.66, 9.4, 0.42, 0.42, 1.32, 10, '#0b0f17'));
    sParts.push(solidCyl(stackX, 1.35, 9.4, 0.24, 0.24, 0.06, 8, '#fbbf24'));
  }

  sParts.push(solidCyl(15.6, 5.2, 23.5, 0.26, 0.34, 10.4, 8, '#cbd5e1'));
  sParts.push(solidBox(15.6, 8.8, 23.5, 4.4, 3.4, 0.72, '#0f172a'));
  pParts.push(signPanel(15.6, 8.8, 23.9, 4.1, 3.0, roofTile, 0));
  pParts.push(signPanel(15.6, 8.8, 23.1, 4.1, 3.0, roofTile, Math.PI));

  appendTree3D(sParts, -16.4, 21.5, isProfi ? 'poplar' : 'maple', 1.05, rng, true);
}

/* ============================================================================
   4. BUILD ALL 40 URBAN ARCHETYPES (WITH INCREMENTAL STREAMING SUPPORT)
   ============================================================================ */

const _neonCyan = new THREE.Color('#38f8ff').multiplyScalar(1.10);
const _neonMagenta = new THREE.Color('#ff3df2').multiplyScalar(1.10);
const _neonAmber = new THREE.Color('#ffd15c').multiplyScalar(1.06);
const _neonEmerald = new THREE.Color('#4ade80').multiplyScalar(1.06);
const _neonCoral = new THREE.Color('#fb7185').multiplyScalar(1.08);
const _neonViolet = new THREE.Color('#a855f7').multiplyScalar(1.10);
const _neonRed = new THREE.Color('#ff3b4e').multiplyScalar(1.12);
const _neonBlue = new THREE.Color('#38bdf8').multiplyScalar(1.12);
const _warmLight = new THREE.Color('#efe0b0').multiplyScalar(1.02);

/**
 * Universal Commercial & Civic Lobby Entrance Portal with automatic glass double-doors,
 * warm illuminated vestibule, handles, and protective modern overhead canopy!
 */
function addCommercialLobbyEntrance(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  width = 6.4,
  height = 3.6,
  canopyDepth = 2.4,
  frameCol = '#0f172a',
  glowCol: THREE.Color = _warmLight,
  leaveOpening = false
) {
  // Ground approach slab
  sParts.push(solidBox(cx, 0.06, cz + canopyDepth * 0.45, width + 0.8, 0.12, canopyDepth + 0.6, '#334155'));
  if (leaveOpening) {
    // Open recessed illuminated vestibule for live animated sliding double-doors (no static center glass/bars)
    aParts.push(solidBox(cx, height * 0.46 + 0.08, cz - 0.95, width - 0.5, height - 0.3, 0.12, glowCol));
    sParts.push(solidBox(cx, 0.05, cz - 0.42, width - 0.2, 0.1, 1.15, '#1e293b'));
    sParts.push(solidBox(cx - width * 0.5 + 0.14, height * 0.5 + 0.08, cz - 0.4, 0.26, height - 0.16, 1.18, frameCol));
    sParts.push(solidBox(cx + width * 0.5 - 0.14, height * 0.5 + 0.08, cz - 0.4, 0.26, height - 0.16, 1.18, frameCol));
    sParts.push(solidBox(cx, height - 0.14, cz + 0.02, width, 0.34, 0.24, frameCol));
  } else {
    // Interior warm lit entrance lobby opening
    aParts.push(solidBox(cx, height * 0.5 + 0.08, cz + 0.02, width - 0.4, height - 0.2, 0.1, glowCol));
    // Double sliding glass doors with frame and stainless steel vertical push-bars
    sParts.push(solidBox(cx - 0.02, height * 0.5 + 0.08, cz + 0.06, 0.12, height - 0.2, 0.08, frameCol));
    sParts.push(solidBox(cx - width * 0.25, height * 0.5 + 0.08, cz + 0.06, 0.08, height - 0.2, 0.08, frameCol));
    sParts.push(solidBox(cx + width * 0.25, height * 0.5 + 0.08, cz + 0.06, 0.08, height - 0.2, 0.08, frameCol));
    sParts.push(solidBox(cx - 0.42, 1.45, cz + 0.12, 0.05, 1.25, 0.05, '#cbd5e1'));
    sParts.push(solidBox(cx + 0.42, 1.45, cz + 0.12, 0.05, 1.25, 0.05, '#cbd5e1'));
  }
  // Modern cantilevered glass/metal entrance canopy
  sParts.push(solidBox(cx, height + 0.18, cz + canopyDepth * 0.5, width + 1.2, 0.24, canopyDepth + 0.4, '#1e293b'));
  aParts.push(solidBox(cx, height + 0.04, cz + canopyDepth * 0.5, width - 0.4, 0.06, canopyDepth - 0.4, glowCol));
}

/**
 * Detailed 3D Multi-Story Residential Entrance (Подъезд) with:
 * - Choice of elevated concrete stairs (5 steps, side cheek-walls with optional graffiti, steel rails)
 *   OR ground-level flush threshold with ramp
 * - Glowing ДОМОФОН intercom box with numeric keypad and LED indicator
 * - Heavy steel door, lit vestibule alcove, canopy, bench & municipal urn!
 */
function addResidentialEntranceWithStairs(
  sParts: THREE.BufferGeometry[],
  aParts: THREE.BufferGeometry[],
  pParts: THREE.BufferGeometry[],
  gParts: THREE.BufferGeometry[],
  pX: number,
  pZ: number,
  elevatedStairs: boolean,
  withGraffiti: boolean,
  porchNum = 1,
  warmLight: THREE.Color = _warmLight
) {
  if (elevatedStairs) {
    // 1. Deep-grounded concrete landing porch platform at Y = 0.94m (skirted to Y = -0.20m)
    sParts.push(solidBox(pX, 0.38, pZ + 1.25, 3.24, 1.16, 2.38, '#475569'));
    // 5 progressive steps (risers & treads) down to and below street level Z
    for (let step = 1; step <= 5; step++) {
      const stepY = 0.94 - step * 0.18;
      const stepZ = pZ + 2.3 + step * 0.36;
      sParts.push(solidBox(pX, (stepY - 0.2) * 0.5, stepZ, 3.22, stepY + 0.2, 0.44, '#64748b'));
      sParts.push(solidBox(pX, stepY + 0.02, stepZ, 3.26, 0.05, 0.46, '#94a3b8'));
    }
    // Concrete cheek walls / parapets flanking stairs grounded to Y = -0.20m
    sParts.push(solidBox(pX - 1.68, 0.55, pZ + 3.1, 0.24, 1.5, 4.25, '#334155'));
    sParts.push(solidBox(pX + 1.68, 0.55, pZ + 3.1, 0.24, 1.5, 4.25, '#334155'));
    // Steel handrails
    sParts.push(solidBox(pX - 1.68, 1.38, pZ + 3.1, 0.08, 0.1, 4.2, '#cbd5e1'));
    sParts.push(solidBox(pX + 1.68, 1.38, pZ + 3.1, 0.08, 0.1, 4.2, '#cbd5e1'));

    // Authentic colorful street graffiti on the concrete stair cheek wall!
    if (withGraffiti) {
      gParts.push(graffitiPanel(pX - 1.81, 0.68, pZ + 3.1, 3.6, 1.15, porchNum % 8, -Math.PI / 2));
    }

    // Solid vestibule backing box overlapped into facade + glowing doorway & ДОМОФОН
    const dCenterX = pX - 0.15;
    sParts.push(solidBox(dCenterX, 2.08, pZ - 0.06, 1.44, 2.36, 0.22, '#0b1120'));
    aParts.push(solidBox(dCenterX, 2.08, pZ + 0.05, 1.18, 2.24, 0.08, warmLight));
    sParts.push(solidBox(dCenterX - 0.65, 2.1, pZ + 0.09, 0.16, 2.34, 0.14, '#0f172a'));
    sParts.push(solidBox(dCenterX + 0.65, 2.1, pZ + 0.09, 0.18, 2.34, 0.14, '#0f172a'));
    sParts.push(solidBox(dCenterX, 3.28, pZ + 0.09, 1.48, 0.18, 0.16, '#1e293b'));
    // Glowing ДОМОФОН intercom box (dark box + cyan numeric display)
    sParts.push(solidBox(pX + 0.76, 2.12, pZ + 0.15, 0.26, 0.44, 0.07, '#0f172a'));
    aParts.push(solidBox(pX + 0.76, 2.24, pZ + 0.19, 0.2, 0.14, 0.02, _neonCyan));
    aParts.push(solidBox(pX + 0.76, 2.02, pZ + 0.19, 0.18, 0.2, 0.02, warmLight));

    // Sturdy canopy козырёк + warm porch lantern overhead
    sParts.push(solidBox(pX, 3.75, pZ + 1.45, 3.8, 0.26, 2.7, '#1e293b'));
    aParts.push(solidBox(pX, 3.58, pZ + 1.35, 2.2, 0.08, 0.65, warmLight));
    pParts.push(signPanel(pX, 4.18, pZ + 0.12, 3.0, 0.68, 67, 0));
    sParts.push(solidBox(pX - 2.5, 0.02, pZ + 2.4, 1.32, 0.44, 0.42, '#334155'));
    sParts.push(solidBox(pX - 2.5, 0.42, pZ + 2.4, 1.4, 0.44, 0.52, '#78350f'));
    sParts.push(solidCyl(pX + 2.3, 0.26, pZ + 2.4, 0.22, 0.18, 0.92, 8, '#334155'));
  } else {
    // Ground-level entrance: grounded threshold & ramp apron down to Y = -0.20m
    sParts.push(solidBox(pX, -0.02, pZ + 0.95, 3.24, 0.36, 1.98, '#475569'));
    sParts.push(solidBox(pX, -0.06, pZ + 1.98, 3.38, 0.28, 0.52, '#64748b'));
    sParts.push(solidBox(pX - 1.48, 0.54, pZ + 1.15, 0.07, 0.72, 1.5, '#cbd5e1'));
    sParts.push(solidBox(pX + 1.48, 0.54, pZ + 1.15, 0.07, 0.72, 1.5, '#cbd5e1'));

    const dCenterX = pX - 0.15;
    sParts.push(solidBox(dCenterX, 1.28, pZ - 0.06, 1.44, 2.34, 0.22, '#0b1120'));
    aParts.push(solidBox(dCenterX, 1.28, pZ + 0.05, 1.18, 2.22, 0.08, warmLight));
    sParts.push(solidBox(dCenterX - 0.65, 1.3, pZ + 0.09, 0.16, 2.32, 0.14, '#0f172a'));
    sParts.push(solidBox(dCenterX + 0.65, 1.3, pZ + 0.09, 0.18, 2.32, 0.14, '#0f172a'));
    sParts.push(solidBox(dCenterX, 2.48, pZ + 0.09, 1.48, 0.18, 0.16, '#1e293b'));
    // ДОМОФОН
    sParts.push(solidBox(pX + 0.76, 1.32, pZ + 0.15, 0.26, 0.44, 0.07, '#0f172a'));
    aParts.push(solidBox(pX + 0.76, 1.44, pZ + 0.19, 0.2, 0.14, 0.02, _neonCyan));
    aParts.push(solidBox(pX + 0.76, 1.22, pZ + 0.19, 0.18, 0.2, 0.02, warmLight));

    sParts.push(solidBox(pX, 2.98, pZ + 1.1, 3.65, 0.24, 2.25, '#334155'));
    aParts.push(solidBox(pX, 2.82, pZ + 1.25, 1.85, 0.08, 0.48, warmLight));
    pParts.push(signPanel(pX, 3.42, pZ + 0.08, 2.85, 0.65, 67, 0));
    sParts.push(solidBox(pX - 2.4, 0.0, pZ + 1.1, 1.28, 0.4, 0.42, '#334155'));
    sParts.push(solidBox(pX - 2.4, 0.36, pZ + 1.1, 1.35, 0.42, 0.52, '#78350f'));
    sParts.push(solidCyl(pX + 2.2, 0.24, pZ + 1.1, 0.2, 0.18, 0.88, 8, '#334155'));
  }
}

export function buildSingleBuildingArchetype(
  id: number,
  track: <T extends { dispose: () => void }>(item: T) => T
): BuildingArchetypeTemplate {
  const neonCyan = _neonCyan;
  const neonMagenta = _neonMagenta;
  const neonAmber = _neonAmber;
  const neonEmerald = _neonEmerald;
  const neonCoral = _neonCoral;
  const neonViolet = _neonViolet;
  const neonRed = _neonRed;
  const neonBlue = _neonBlue;
  const warmLight = _warmLight;

  const sParts: THREE.BufferGeometry[] = [];
  const wParts: THREE.BufferGeometry[] = [];
  const pParts: THREE.BufferGeometry[] = [];
  const aParts: THREE.BufferGeometry[] = [];
  const asphParts: THREE.BufferGeometry[] = [];
  const gParts: THREE.BufferGeometry[] = [];
  let label = '';

  switch (id) {
    case 0: {
      label = 'Аква Мойка 24/7';
      buildCarWashVariant(0, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    case 1: {
      label = 'Ночной клуб Pulse';
      sParts.push(solidBox(0, 6.0, -1, 30, 12.0, 24, '#12101f'));
      for (let f = -12; f <= 12; f += 4) {
        sParts.push(solidBox(f, 6.2, 11.2, 1.1, 11.4, 0.9, '#1e1936'));
      }
      sParts.push(solidBox(0, 4.3, 13.2, 11.5, 0.6, 4.2, '#1f1235'));
      sParts.push(solidBox(0, 0.16, 13.6, 5.2, 0.08, 4.8, '#881337'));
      // Velvet rope VIP bollards at club entrance
      for (const vx of [-3.4, -2.2, 2.2, 3.4]) {
        sParts.push(solidCyl(vx, 0.52, 14.8, 0.05, 0.06, 0.98, 6, '#fbbf24'));
      }
      pParts.push(signPanel(0, 5.8, 11.72, 11.2, 8.8, 1, 0));
      pParts.push(signPanel(15.08, 6.2, 0, 12.0, 7.6, 1, Math.PI / 2));
      gParts.push(graffitiPanel(-15.08, 3.6, -1.5, 9.6, 4.8, 0, -Math.PI / 2));
      aParts.push(solidBox(0, 4.45, 15.32, 11.6, 0.22, 0.22, neonMagenta));
      aParts.push(solidBox(-14.9, 6.0, 11.1, 0.24, 11.6, 0.24, neonViolet));
      aParts.push(solidBox(14.9, 6.0, 11.1, 0.24, 11.6, 0.24, neonViolet));
      aParts.push(solidBox(0, 12.1, -1, 30.2, 0.22, 24.2, neonMagenta));
      sParts.push(solidCyl(-8, 12.6, 4, 0.6, 0.8, 1.2, 8, '#334155'));
      sParts.push(solidCyl(8, 12.6, 4, 0.6, 0.8, 1.2, 8, '#334155'));
      aParts.push(solidCyl(-8, 17.5, 4, 1.8, 0.25, 8.8, 8, neonViolet, 0, -0.18));
      aParts.push(solidCyl(8, 17.5, 4, 1.8, 0.25, 8.8, 8, neonMagenta, 0, 0.18));
      break;
    }

    case 2: {
      label = 'АЗС Hypercharge';
      buildGasStationVariant(0, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    case 3: {
      label = 'Супермаркет МАРКЕТ 24';
      buildSupermarketVariant(0, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    case 4: {
      label = 'Бургерная Star Burger';
      sParts.push(solidBox(0, 3.0, -5.0, 26, 6.0, 13.0, '#f8fafc'));
      sParts.push(solidBox(-11.8, 3.0, 3.0, 2.4, 6.0, 3.2, '#f8fafc'));
      sParts.push(solidBox(11.8, 3.0, 3.0, 2.4, 6.0, 3.2, '#f8fafc'));
      sParts.push(solidBox(0, 5.05, 3.0, 26.0, 1.9, 3.2, '#f8fafc'));
      sParts.push(solidBox(0, 5.5, -3.5, 26.8, 1.2, 16.8, '#e11d48'));
      sParts.push(solidBox(0, 4.25, 4.95, 26.6, 0.35, 2.2, '#be123c'));
      sParts.push(solidBox(0, 0.12, 3.0, 21.0, 0.2, 2.9, '#fef3c7'));
      for (const bx of [-7.5, -3.5, 3.5, 7.5]) {
        sParts.push(solidBox(bx, 0.58, 3.2, 1.85, 0.82, 0.95, '#dc2626'));
        sParts.push(solidBox(bx, 0.72, 2.2, 1.4, 0.08, 0.85, '#f8fafc'));
      }
      aParts.push(solidBox(0, 2.95, 1.65, 8.5, 0.92, 0.1, neonAmber));
      for (const mx of [-9.5, -5.5, -1.6, 1.6, 5.5, 9.5]) {
        sParts.push(solidBox(mx, 2.1, 4.52, 0.15, 3.9, 0.18, '#1e293b'));
      }
      pParts.push(signPanel(-6.2, 5.05, 4.66, 11.4, 1.65, 4, 0));
      pParts.push(signPanel(6.2, 5.05, 4.66, 11.4, 1.65, 4, 0));
      pParts.push(signPanel(-13.06, 2.85, -3.5, 11.0, 5.2, 4, -Math.PI / 2));
      aParts.push(solidBox(0, 6.18, -3.5, 27.0, 0.2, 17.0, neonCoral));
      aParts.push(solidBox(0, 4.06, 5.85, 24.5, 0.12, 0.45, warmLight));
      addPatioUmbrellaTable(sParts, aParts, -8.5, 10.2, '#e11d48');
      addPatioUmbrellaTable(sParts, aParts, 0, 10.6, '#f59e0b');
      addPatioUmbrellaTable(sParts, aParts, 8.5, 10.2, '#e11d48');
      addSidewalkPromoBoard3D(sParts, aParts, 3.8, 6.8, '#e11d48', neonAmber);
      sParts.push(solidCyl(14.5, 5.5, 11.5, 0.28, 0.36, 11, 8, '#cbd5e1'));
      sParts.push(solidBox(14.5, 9.8, 11.5, 4.4, 2.8, 0.7, '#be123c'));
      aParts.push(solidBox(14.5, 9.8, 11.9, 4.0, 2.3, 0.08, neonAmber));
      break;
    }

    case 5: {
      label = 'APEX TIRE & СТО';
      buildStoWorkshopVariant(0, sParts, pParts, aParts, asphParts, warmLight);
      gParts.push(graffitiPanel(0, 3.4, -9.48, 11.5, 4.4, 1, Math.PI));
      break;
    }

    case 6: {
      label = 'Лаунж-бар Velvet';
      sParts.push(solidBox(0, 4.6, 0, 28, 9.2, 24, '#2d1b28'));
      sParts.push(solidBox(0, 9.4, 0, 28.6, 0.5, 24.6, '#4a1d3d'));
      pParts.push(signPanel(-6.5, 3.4, 12.06, 11.8, 6.2, 6, 0));
      pParts.push(signPanel(6.5, 3.4, 12.06, 11.8, 6.2, 6, 0));
      for (const px of [-10, 0, 10]) {
        sParts.push(solidBox(px, 11.2, 5, 0.45, 3.4, 0.45, '#78350f'));
        sParts.push(solidBox(px, 11.2, -5, 0.45, 3.4, 0.45, '#78350f'));
      }
      sParts.push(solidBox(0, 12.9, 0, 22, 0.3, 11, '#78350f'));
      aParts.push(solidBox(0, 12.65, 5, 21, 0.14, 0.14, warmLight));
      aParts.push(solidBox(0, 12.65, 0, 21, 0.14, 0.14, warmLight));
      aParts.push(solidBox(0, 12.65, -5, 21, 0.14, 0.14, warmLight));
      aParts.push(solidBox(0, 9.72, 0, 28.8, 0.18, 24.8, neonMagenta));
      sParts.push(solidBox(-14.4, 7.5, 11.5, 0.9, 7.2, 1.4, '#831843'));
      aParts.push(solidBox(-14.9, 7.5, 11.5, 0.1, 6.6, 1.1, neonCoral));
      break;
    }

    case 7: {
      label = 'ПРОФИ СТО · ШИНЫ 24';
      buildStoWorkshopVariant(1, sParts, pParts, aParts, asphParts, warmLight);
      gParts.push(graffitiPanel(0, 3.4, -9.48, 11.5, 4.4, 2, Math.PI));
      break;
    }

    case 8: {
      label = 'Кофейня и пекарня';
      sParts.push(solidBox(0, 4.6, -3.2, 26, 9.2, 17.6, '#5c3428'));
      sParts.push(solidBox(-11.8, 4.6, 6.8, 2.4, 9.2, 2.5, '#5c3428'));
      sParts.push(solidBox(11.8, 4.6, 6.8, 2.4, 9.2, 2.5, '#5c3428'));
      sParts.push(solidBox(0, 6.8, 6.8, 26.0, 4.8, 2.5, '#5c3428'));
      sParts.push(solidBox(0, 9.4, -2, 26.8, 0.65, 20.8, '#d6d3d1'));
      sParts.push(solidBox(-6.2, 4.15, 8.95, 10.6, 0.42, 2.3, '#15803d'));
      sParts.push(solidBox(6.2, 4.15, 8.95, 10.6, 0.42, 2.3, '#15803d'));
      sParts.push(solidBox(0, 0.12, 6.8, 21.0, 0.2, 2.3, '#ffedd5'));
      aParts.push(solidBox(-5.8, 3.65, 6.8, 6.8, 0.08, 1.6, warmLight));
      aParts.push(solidBox(5.8, 3.65, 6.8, 6.8, 0.08, 1.6, warmLight));
      sParts.push(solidBox(-5.8, 0.65, 6.9, 6.2, 1.08, 0.92, '#78350f'));
      sParts.push(solidBox(-5.8, 1.32, 6.9, 5.8, 0.36, 0.72, '#fde68a'));
      sParts.push(solidBox(5.8, 0.65, 6.9, 5.6, 1.08, 0.92, '#451a03'));
      sParts.push(solidBox(4.8, 1.38, 6.9, 1.1, 0.48, 0.56, '#cbd5e1'));
      for (const mx of [-9.8, -5.8, -1.6, 1.6, 5.8, 9.8]) {
        sParts.push(solidBox(mx, 2.1, 7.98, 0.15, 4.1, 0.18, '#292524'));
      }
      pParts.push(signPanel(-6.2, 5.2, 8.12, 10.6, 1.75, 8, 0));
      pParts.push(signPanel(6.2, 5.2, 8.12, 10.6, 1.75, 8, 0));
      pParts.push(signPanel(13.06, 2.8, -2, 12.0, 5.0, 8, Math.PI / 2));
      addPatioUmbrellaTable(sParts, aParts, -7.5, 12.0, '#166534');
      addPatioUmbrellaTable(sParts, aParts, 0, 12.2, '#fef3c7');
      addPatioUmbrellaTable(sParts, aParts, 7.5, 12.0, '#166534');
      addSidewalkPromoBoard3D(sParts, aParts, -3.2, 9.8, '#15803d', warmLight);
      aParts.push(solidBox(0, 3.92, 9.9, 22, 0.12, 0.18, warmLight));
      break;
    }

    case 9: {
      label = 'Магазин электроники и Аптека 24';
      sParts.push(solidBox(-8, 4.2, -1.2, 17, 8.4, 19.6, '#1e293b'));
      sParts.push(solidBox(-8, 6.25, 9.8, 17, 4.3, 2.5, '#1e293b'));
      sParts.push(solidBox(-15.6, 4.2, 9.8, 1.8, 8.4, 2.5, '#1e293b'));
      sParts.push(solidBox(-0.4, 4.2, 9.8, 1.6, 8.4, 2.5, '#334155'));
      sParts.push(solidBox(-8, 0.12, 9.8, 14.2, 0.2, 2.3, '#e2e8f0'));
      aParts.push(solidBox(-8, 3.85, 9.8, 13.2, 0.08, 1.8, neonCyan));
      for (const tx of [-11.8, -8.0, -4.2]) {
        sParts.push(solidBox(tx, 0.56, 9.85, 2.2, 0.88, 0.95, '#f8fafc'));
        aParts.push(solidBox(tx, 1.12, 9.85, 1.65, 0.18, 0.52, neonCyan));
      }
      for (const mx of [-14.2, -10.8, -5.2, -1.8]) {
        sParts.push(solidBox(mx, 2.05, 10.98, 0.14, 3.95, 0.16, '#0f172a'));
      }
      addParcelLocker3D(sParts, aParts, -14.8, 11.48, 0, '#0284c7', neonCyan);

      sParts.push(solidBox(8.5, 3.8, -1.2, 16, 7.6, 19.6, '#dce4ee'));
      sParts.push(solidBox(8.5, 5.8, 9.8, 16, 3.6, 2.5, '#dce4ee'));
      sParts.push(solidBox(15.6, 3.8, 9.8, 1.8, 7.6, 2.5, '#dce4ee'));
      sParts.push(solidBox(8.5, 0.12, 9.8, 13.4, 0.2, 2.3, '#cbd5e1'));
      aParts.push(
        solidBox(8.5, 2.0, 8.75, 12.2, 2.9, 0.1, new THREE.Color('#ccead6').multiplyScalar(0.96))
      );
      for (let sh = 0; sh < 3; sh++) {
        sParts.push(solidBox(8.5, 0.78 + sh * 0.76, 8.95, 11.6, 0.18, 0.35, '#16a34a'));
      }
      sParts.push(solidBox(8.5, 0.62, 10.1, 5.2, 0.98, 0.72, '#e2e8f0'));
      for (const mx of [2.2, 5.6, 11.4, 14.6]) {
        sParts.push(solidBox(mx, 2.0, 10.98, 0.14, 3.85, 0.16, '#15803d'));
      }

      pParts.push(signPanel(-8, 5.2, 11.12, 15.2, 2.1, 9, 0));
      pParts.push(signPanel(8.5, 4.95, 11.12, 14.4, 1.95, 10, 0));
      aParts.push(solidBox(16.8, 5.4, 10.2, 0.35, 2.2, 0.7, neonEmerald));
      aParts.push(solidBox(16.8, 5.4, 10.2, 0.35, 0.7, 2.2, neonEmerald));
      aParts.push(solidBox(1.2, 4.8, 11.55, 0.28, 1.65, 0.52, neonEmerald));
      aParts.push(solidBox(1.2, 4.8, 11.55, 0.28, 0.52, 1.65, neonEmerald));
      aParts.push(solidBox(-8, 8.5, 0, 17.3, 0.18, 22.3, neonCyan));
      break;
    }

    case 10: {
      label = 'Кинотеатр Звезда';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 17.5, 32.0, 12.0, 1));
      sParts.push(solidBox(0, 7.2, -2, 32, 14.4, 26, '#27213c'));
      sParts.push(solidBox(0, 15.2, -2, 22, 2.2, 18, '#352c52'));
      sParts.push(solidBox(0, 4.8, 13.2, 15, 1.5, 4.6, '#581c87'));
      sParts.push(solidBox(0, 0.05, 14.2, 6.2, 0.06, 6.4, '#991b1b')); // premiere red carpet
      aParts.push(solidBox(0, 4.8, 15.55, 14.6, 1.1, 0.12, neonAmber));
      aParts.push(solidBox(-7.55, 4.8, 13.2, 0.12, 1.1, 4.4, neonAmber));
      aParts.push(solidBox(7.55, 4.8, 13.2, 0.12, 1.1, 4.4, neonAmber));
      aParts.push(solidBox(0, 4.02, 13.2, 13.2, 0.08, 3.4, warmLight));
      pParts.push(signPanel(-8.5, 3.6, 11.06, 13.2, 6.6, 11, 0));
      pParts.push(signPanel(8.5, 3.6, 11.06, 13.2, 6.6, 11, 0));
      aParts.push(solidBox(0, 14.5, -2, 32.3, 0.2, 26.3, neonViolet));
      break;
    }

    case 11: {
      label = 'Фитнес-клуб Iron Gym';
      // Recessed ground-floor cardio & weight studio visible behind panoramic gym glass!
      sParts.push(solidBox(0, 5.4, -2.0, 30, 10.8, 19.0, '#1e242b'));
      sParts.push(solidBox(-13.8, 5.4, 9.2, 2.4, 10.8, 3.6, '#1e242b'));
      sParts.push(solidBox(13.8, 5.4, 9.2, 2.4, 10.8, 3.6, '#1e242b'));
      sParts.push(solidBox(0, 8.2, 9.2, 30, 5.2, 3.6, '#1e242b'));
      sParts.push(solidBox(0, 0.12, 9.2, 25.0, 0.2, 3.4, '#334155'));
      aParts.push(solidBox(0, 5.1, 9.2, 23.0, 0.1, 2.2, warmLight));
      // 3D Treadmills & squat/barbell racks inside window!
      for (const tx of [-9.0, -5.8, -2.6]) {
        sParts.push(solidBox(tx, 0.28, 9.4, 0.85, 0.22, 1.65, '#0f172a'));
        sParts.push(solidBox(tx, 0.88, 10.05, 0.78, 0.95, 0.16, '#475569'));
        aParts.push(solidBox(tx, 1.25, 10.0, 0.56, 0.26, 0.06, neonEmerald));
      }
      for (const rx of [3.5, 8.2]) {
        sParts.push(solidBox(rx - 0.65, 1.15, 8.8, 0.12, 2.2, 0.12, '#ef4444'));
        sParts.push(solidBox(rx + 0.65, 1.15, 8.8, 0.12, 2.2, 0.12, '#ef4444'));
        sParts.push(solidCyl(rx, 1.35, 8.8, 0.03, 0.03, 2.0, 6, '#e2e8f0', 0, Math.PI / 2));
        sParts.push(solidCyl(rx - 0.82, 1.35, 8.8, 0.24, 0.24, 0.12, 8, '#090d16', 0, Math.PI / 2));
        sParts.push(solidCyl(rx + 0.82, 1.35, 8.8, 0.24, 0.24, 0.12, 8, '#090d16', 0, Math.PI / 2));
      }
      for (let px = -12; px <= 12; px += 6) {
        sParts.push(solidBox(px, 5.5, 11.0, 0.55, 10.8, 0.45, '#475569'));
      }
      addCommercialLobbyEntrance(sParts, aParts, 0, 11.0, 4.8, 3.2, 2.2, '#0f172a', neonEmerald);
      pParts.push(signPanel(-6.5, 6.8, 11.12, 11.8, 2.4, 12, 0));
      pParts.push(signPanel(6.5, 6.8, 11.12, 11.8, 2.4, 12, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 10.95, 2.0, 18.0, 2.8, 12, neonEmerald);
      gParts.push(graffitiPanel(15.08, 3.6, -2.0, 9.8, 4.6, 3, Math.PI / 2));
      aParts.push(solidBox(0, 10.9, -0.2, 30.4, 0.22, 23.4, neonEmerald));
      break;
    }

    case 12: {
      label = 'Многоуровневый паркинг';
      for (let lvl = 0; lvl < 4; lvl++) {
        const ly = lvl * 3.8;
        sParts.push(solidBox(-3, ly + 0.2, 0, 26, 0.4, 24, '#334155'));
        sParts.push(solidBox(-3, ly + 1.1, 11.7, 26, 1.1, 0.55, '#cbd5e1'));
        sParts.push(solidBox(-3, ly + 1.1, -11.7, 26, 1.1, 0.55, '#cbd5e1'));
        if (lvl > 0) {
          aParts.push(solidBox(-3, ly - 0.15, 0, 22, 0.08, 1.2, warmLight));
        }
      }
      for (const cx of [-14, -3, 8]) {
        for (const cz of [-10, 0, 10]) {
          sParts.push(solidBox(cx, 7.6, cz, 0.9, 15.2, 0.9, '#64748b'));
        }
      }
      sParts.push(solidCyl(12.5, 7.8, 0, 5.2, 5.2, 15.6, 12, '#475569'));
      pParts.push(signPanel(-3, 3.2, 12.06, 11.5, 5.4, 13, 0));
      gParts.push(graffitiPanel(-16.08, 2.8, 0, 10.4, 4.2, 4, -Math.PI / 2));
      aParts.push(solidBox(12.5, 13.2, 5.3, 3.2, 3.2, 0.25, neonCyan));
      break;
    }

    case 13: {
      label = 'Боулинг и аркада';
      sParts.push(solidBox(0, 4.4, -1, 32, 8.8, 24, '#1b1433'));
      sParts.push(solidCyl(0, 5.2, 11.2, 5.5, 5.5, 9.8, 12, '#2e1065'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 11.2, 5.0, 3.2, 2.2, '#1e1b4b', neonMagenta);
      pParts.push(signPanel(-9.5, 3.3, 11.06, 10.8, 5.8, 14, 0));
      pParts.push(signPanel(9.5, 3.3, 11.06, 10.8, 5.8, 14, 0));
      gParts.push(graffitiPanel(-16.08, 3.4, -1, 9.5, 4.5, 5, -Math.PI / 2));
      aParts.push(solidBox(0, 8.95, -1, 32.4, 0.2, 24.4, neonCyan));
      aParts.push(solidCyl(0, 10.2, 11.2, 5.65, 5.65, 0.24, 12, neonMagenta));
      break;
    }

    case 14: {
      label = 'Кирпичный жилой дом с подъездами';
      asphParts.push(forecourtAsphaltPad(0, 0.028, 20.5, 28.0, 14.0, 0));
      sParts.push(solidBox(0, 2.2, 0, 28, 4.8, 20, '#292524'));
      wParts.push(windowBox(0, 11.4, 0, 27.2, 13.7, 19.2, '#4a2c2a', 3.4));
      sParts.push(solidBox(0, 18.6, 0, 28.4, 0.9, 20.4, '#1c1917'));
      for (const fy of [7.8, 11.2, 14.6]) {
        for (const bx of [-8.5, 0, 8.5]) {
          sParts.push(solidBox(bx, fy, 10.1, 4.4, 0.95, 1.3, '#57534e'));
        }
      }
      // 2 Detailed 3D Multi-Story Residential Entrances (Подъезд №1 с лестницей и граффити, Подъезд №2 у земли)!
      addResidentialEntranceWithStairs(sParts, aParts, pParts, gParts, 0, 10.02, true, true, 1, warmLight);
      addResidentialEntranceWithStairs(sParts, aParts, pParts, gParts, -9.6, 10.02, false, false, 2, warmLight);
      sParts.push(solidBox(7.6, 3.85, 10.85, 8.6, 0.36, 1.65, '#059669'));
      addParcelLocker3D(sParts, aParts, -13.2, 10.42, 0, '#059669', neonEmerald);
      pParts.push(signPanel(7.6, 2.25, 10.06, 8.2, 4.2, 3, 0));
      gParts.push(graffitiPanel(-14.08, 2.5, -1.5, 8.6, 3.9, 6, -Math.PI / 2));
      break;
    }

    case 15: {
      label = 'Жилой дом с террасами и подъездами';
      asphParts.push(forecourtAsphaltPad(0, 0.028, 21.0, 26.0, 13.0, 0));
      sParts.push(solidBox(-4, 2.2, -3, 24, 4.8, 18, '#334155'));
      sParts.push(solidBox(8, 2.2, 5, 14.2, 4.8, 16.0, '#334155'));
      wParts.push(windowBox(-4, 12.4, -3, 23.4, 16.0, 17.4, '#333d52', 3.6));
      wParts.push(windowBox(8, 10.0, 5, 13.6, 11.4, 15.5, '#3b4252', 3.6));
      sParts.push(solidBox(-4, 20.7, -3, 24.2, 0.7, 18.2, '#e2e8f0'));
      sParts.push(solidBox(8, 15.7, 5, 14.2, 0.7, 16.2, '#e2e8f0'));
      aParts.push(solidBox(8, 16.15, 5, 13.0, 0.14, 15.0, warmLight));
      // 2 Detailed 3D Multi-Story Entrances (Подъезд №1 у земли, Подъезд №2 с лестницей и граффити)!
      addResidentialEntranceWithStairs(sParts, aParts, pParts, gParts, -6.5, 6.02, false, false, 1, warmLight);
      addResidentialEntranceWithStairs(sParts, aParts, pParts, gParts, 8.0, 13.02, true, true, 2, warmLight);
      gParts.push(graffitiPanel(-16.08, 2.4, -3.0, 8.4, 3.8, 7, -Math.PI / 2));
      break;
    }

    case 16: {
      label = 'Многоэтажный дом с мансардой и подъездами';
      asphParts.push(forecourtAsphaltPad(0, 0.028, 20.5, 26.0, 13.0, 0));
      sParts.push(solidBox(0, 2.2, 0, 26, 4.8, 20, '#44403c'));
      wParts.push(windowBox(0, 9.8, 0, 25.4, 10.5, 19.4, '#473c4f', 3.5));
      sParts.push(solidBox(0, 15.5, 0, 26.6, 1.1, 20.6, '#1e1b2e'));
      sParts.push(solidBox(0, 16.8, 0, 22.0, 1.8, 16.0, '#1e293b'));
      // Central & Right 3D Residential Entrances (Подъезд №1 с лестницей и граффити, Подъезд №2 у земли) + Left Boutique!
      addResidentialEntranceWithStairs(sParts, aParts, pParts, gParts, 0.4, 10.02, true, true, 1, warmLight);
      addResidentialEntranceWithStairs(sParts, aParts, pParts, gParts, 9.4, 10.02, false, false, 2, warmLight);
      sParts.push(solidBox(-7.6, 3.85, 10.8, 9.4, 0.35, 1.55, '#92400e'));
      pParts.push(signPanel(-7.6, 2.25, 10.06, 9.0, 4.2, 15, 0));
      break;
    }

    case 17: {
      label = 'Гранд-Отель';
      sParts.push(solidBox(0, 3.2, 0, 28, 6.4, 22, '#292524'));
      wParts.push(windowBox(0, 24.2, -1, 22, 35.6, 17, '#312e4a', 4.0));
      sParts.push(solidBox(0, 42.6, -1, 23.2, 1.2, 18.2, '#92400e'));
      sParts.push(solidBox(0, 4.2, 13.0, 12, 0.65, 4.4, '#78350f'));
      sParts.push(solidCyl(-5.2, 2.1, 14.8, 0.32, 0.36, 4.2, 8, '#d6d3d1'));
      sParts.push(solidCyl(5.2, 2.1, 14.8, 0.32, 0.36, 4.2, 8, '#d6d3d1'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 11.2, 6.2, 3.8, 2.4, '#292524', neonAmber);
      pParts.push(signPanel(0, 3.0, 11.06, 13.5, 5.4, 15, 0));
      aParts.push(solidBox(0, 43.3, -1, 23.4, 0.22, 18.4, neonAmber));
      aParts.push(solidBox(0, 3.82, 13.0, 10.8, 0.1, 3.6, warmLight));
      break;
    }

    case 18: {
      label = 'Бизнес-центр';
      sParts.push(solidBox(0, 3.0, 0, 26, 6.0, 24, '#1e293b'));
      wParts.push(windowBox(0, 30.0, 0, 20, 48.0, 20, '#25364f', 4.2));
      sParts.push(solidBox(0, 54.8, 0, 21.2, 1.5, 21.2, '#0f172a'));
      sParts.push(solidCyl(0, 60.5, 0, 0.18, 0.5, 10, 8, '#64748b'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 12.0, 7.2, 4.2, 2.6, '#0f172a', neonCyan);
      aParts.push(solidBox(0, 55.6, 0, 21.4, 0.24, 21.4, neonCyan));
      break;
    }

    case 19: {
      label = 'Башни с небесным мостом';
      sParts.push(solidBox(-9.5, 2.6, 0, 12, 5.2, 18, '#1e1b2e'));
      sParts.push(solidBox(9.5, 2.6, 0, 12, 5.2, 18, '#1e1b2e'));
      wParts.push(windowBox(-9.5, 26.2, 0, 11.4, 42.0, 16.5, '#2b2d4a', 4.2));
      wParts.push(windowBox(9.5, 23.2, 0, 11.4, 36.0, 16.5, '#332d4a', 4.2));
      sParts.push(solidBox(0, 29.0, 0, 9.2, 3.6, 7.5, '#1e293b'));
      addCommercialLobbyEntrance(sParts, aParts, -9.5, 9.0, 4.8, 3.4, 2.2, '#1e1b2e', neonMagenta);
      addCommercialLobbyEntrance(sParts, aParts, 9.5, 9.0, 4.8, 3.4, 2.2, '#1e1b2e', neonCyan);
      aParts.push(solidBox(0, 27.15, 0, 9.0, 0.16, 7.6, neonCyan));
      aParts.push(solidBox(-9.5, 47.4, 0, 11.8, 0.22, 16.9, neonMagenta));
      aParts.push(solidBox(9.5, 41.4, 0, 11.8, 0.22, 16.9, neonCyan));
      break;
    }

    case 20: {
      label = 'Супермаркет EURO MARKET';
      buildSupermarketVariant(1, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    case 21: {
      label = 'Супермаркет ГЛОБУС FRESH';
      buildSupermarketVariant(2, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    case 22: {
      label = 'АЗС SEVER OIL';
      buildGasStationVariant(1, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    case 23: {
      label = 'АЗС APEX FUEL 102';
      buildGasStationVariant(2, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    case 24: {
      label = 'Автомойка FOAM LAB';
      buildCarWashVariant(1, sParts, pParts, aParts, asphParts, warmLight);
      break;
    }

    /* ========================================================================
       NEW LANDMARKS 25..39: CIVIC, MEDICAL, EMERGENCY, COMMERCIAL & TRANSIT!
       ======================================================================== */
    case 25: {
      label = 'Мэрия · Администрация города';
      // Grand Neoclassical City Hall: Upper portico landing + 4 progressive granite steps, 6 limestone columns, pediment, dome & clock tower!
      sParts.push(solidBox(0, 0.55, 6.9, 26.0, 1.1, 3.8, '#cbd5e1')); // upper portico landing (z 5.0..8.8)
      for (let st = 1; st <= 4; st++) {
        const sh = 1.1 - st * 0.22;
        const sz = 8.8 + (st - 0.5) * 0.75;
        sParts.push(solidBox(0, sh * 0.5, sz, 26.0, sh, 0.78, st % 2 === 0 ? '#cbd5e1' : '#e2e8f0'));
      }
      sParts.push(solidBox(0, 7.8, -2.5, 33.0, 15.6, 20.0, '#e2e8f0')); // limestone main palace
      wParts.push(windowBox(0, 8.4, -2.5, 31.8, 12.6, 18.8, '#fef3c7', 4.2));
      sParts.push(solidBox(0, 15.9, -2.5, 34.2, 1.1, 21.2, '#cbd5e1')); // classical cornice
      // 6 Grand Portico Columns + Pediment
      for (const cx of [-10.0, -6.0, -2.0, 2.0, 6.0, 10.0]) {
        sParts.push(solidCyl(cx, 6.8, 8.8, 0.54, 0.62, 11.8, 10, '#f8fafc'));
        aParts.push(solidBox(cx, 1.25, 9.35, 0.55, 0.22, 0.22, warmLight)); // column uplights
      }
      sParts.push(solidBox(0, 13.2, 8.2, 23.4, 1.2, 3.8, '#f1f5f9'));
      sParts.push(solidCyl(0, 15.4, 8.2, 0.1, 11.5, 3.4, 4, '#cbd5e1', 0, 0, Math.PI / 4)); // triangular pediment
      // Central Clock Drum + Golden Civic Dome + Spire
      sParts.push(solidCyl(0, 19.2, -1.5, 5.6, 6.0, 5.8, 14, '#e2e8f0'));
      aParts.push(solidCyl(0, 19.5, 4.18, 1.65, 1.65, 0.18, 16, warmLight, Math.PI / 2)); // illuminated civic clock face
      sParts.push(solidCyl(0, 24.2, -1.5, 0.4, 5.6, 4.6, 14, '#d97706')); // gold-copper dome
      sParts.push(solidCyl(0, 28.4, -1.5, 0.08, 0.16, 4.2, 6, '#fbbf24'));
      pParts.push(signPanel(0, 13.2, 10.18, 16.5, 1.85, 32, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 16.5, 4.2, 19.5, 2.6, 32, neonAmber);
      // 3 Civic Flagpoles on forecourt plaza
      const flagCols = ['#ffffff', '#2563eb', '#dc2626'];
      for (let f = 0; f < 3; f++) {
        const fx = -7.5 + f * 7.5;
        sParts.push(solidCyl(fx, 4.8, 14.8, 0.07, 0.11, 9.6, 6, '#e2e8f0'));
        sParts.push(solidBox(fx + 0.95, 8.9, 14.8, 1.8, 1.05, 0.08, flagCols[f]));
      }
      break;
    }

    case 26: {
      label = 'Городская больница №1 · Скорая 103';
      // Modern Medical Center + Drive-Through Emergency Ambulance Canopy + Rooftop Helipad [H]!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 18.5, 34.0, 22.0, 1));
      sParts.push(solidBox(0, 3.2, -4.0, 32.0, 6.4, 18.0, '#f8fafc'));
      wParts.push(windowBox(0, 15.8, -4.5, 28.0, 18.8, 15.6, '#bae6fd', 3.8));
      sParts.push(solidBox(0, 25.6, -4.5, 29.0, 1.0, 16.6, '#0284c7'));
      // Rooftop Helipad with glowing cyan/red circle + [H]
      sParts.push(solidCyl(0, 26.25, -4.5, 6.4, 6.8, 0.35, 16, '#334155'));
      aParts.push(solidBox(0, 26.46, -4.5, 3.6, 0.06, 0.65, neonCyan));
      aParts.push(solidBox(-1.5, 26.46, -4.5, 0.65, 0.06, 3.8, neonCyan));
      aParts.push(solidBox(1.5, 26.46, -4.5, 0.65, 0.06, 3.8, neonCyan));
      // Glowing 3D Red Medical Crosses on Tower & ER Canopy
      aParts.push(solidBox(-10.5, 19.5, 3.45, 3.8, 1.15, 0.25, neonRed));
      aParts.push(solidBox(-10.5, 19.5, 3.45, 1.15, 3.8, 0.25, neonRed));
      // Covered ER Ambulance Drop-off Porte-Cochère (Z in [5.0..12.8], clear height 4.8m!)
      sParts.push(solidBox(0, 5.0, 8.8, 18.5, 0.75, 7.8, '#dc2626'));
      sParts.push(solidCyl(-8.2, 2.5, 12.0, 0.28, 0.32, 5.0, 8, '#e2e8f0'));
      sParts.push(solidCyl(8.2, 2.5, 12.0, 0.28, 0.32, 5.0, 8, '#e2e8f0'));
      aParts.push(solidBox(0, 4.58, 8.8, 15.0, 0.1, 4.8, warmLight));
      aParts.push(solidBox(0, 2.1, 5.08, 5.6, 3.6, 0.12, neonBlue)); // ER automatic glass doors
      pParts.push(signPanel(0, 5.0, 12.78, 16.5, 1.45, 33, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 26.2, 2.6, 20.5, 3.0, 33, neonRed);
      break;
    }

    case 27: {
      label = 'Пожарная часть №1 · МЧС 101';
      // Red-Brick & Crimson 3-Bay Firehouse + Hose-Drying Watchtower + Open Apparatus Bay!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 16.5, 34.4, 24.0, 3));
      // Rear & side firehouse walls leaving Center Apparatus Bay (X in [-4.2..+4.2], Z in [-5..+6.8]) OPEN!
      sParts.push(solidBox(0, 4.6, -7.2, 32.0, 9.2, 2.2, '#7f1d1d'));
      sParts.push(solidBox(-15.0, 4.6, -0.5, 2.0, 9.2, 15.4, '#7f1d1d'));
      sParts.push(solidBox(15.0, 4.6, -0.5, 2.0, 9.2, 15.4, '#7f1d1d'));
      sParts.push(solidBox(-5.2, 4.6, -0.5, 1.2, 9.2, 15.0, '#991b1b'));
      sParts.push(solidBox(5.2, 4.6, -0.5, 1.2, 9.2, 15.0, '#991b1b'));
      sParts.push(solidBox(0, 7.1, 6.4, 32.0, 4.2, 1.6, '#991b1b')); // upper bay lintel (clear Y=0..5.0m!)
      sParts.push(solidBox(0, 9.4, -0.5, 33.2, 0.85, 16.6, '#dc2626'));
      // Left & Right bays with red glazed sectional doors; Center Bay OPEN with glowing ceiling lights & brass pole!
      aParts.push(solidBox(-10.1, 2.5, 6.2, 8.2, 4.6, 0.18, warmLight));
      aParts.push(solidBox(10.1, 2.5, 6.2, 8.2, 4.6, 0.18, warmLight));
      aParts.push(solidBox(0, 4.85, 0.0, 6.8, 0.12, 10.5, warmLight));
      sParts.push(solidCyl(3.2, 4.5, -3.5, 0.09, 0.09, 8.8, 8, '#fbbf24')); // classic firefighter brass slide pole!
      aParts.push(solidBox(-4.5, 2.6, 7.15, 0.22, 5.0, 0.22, neonRed));
      aParts.push(solidBox(4.5, 2.6, 7.15, 0.22, 5.0, 0.22, neonRed));
      // Tall Fire Watch & Hose-Drying Tower ("каланча")
      sParts.push(solidBox(-11.5, 14.5, -3.5, 6.6, 11.0, 6.6, '#7f1d1d'));
      aParts.push(solidBox(-11.5, 18.6, -3.5, 6.9, 1.4, 6.9, warmLight));
      sParts.push(solidBox(-11.5, 20.4, -3.5, 7.4, 0.7, 7.4, '#dc2626'));
      pParts.push(signPanel(0, 7.2, 7.28, 22.0, 2.2, 34, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 2.5, 9.85, 2.5, 18.5, 2.8, 34, neonRed);
      break;
    }

    case 28: {
      label = 'Управление полиции · Участок 102';
      // Modern Steel- & Cobalt-Glass Police Precinct + Communications Mast + Cruiser Dispatch Canopy!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 17.5, 34.0, 22.0, 3));
      sParts.push(solidBox(0, 3.2, -3.5, 31.0, 6.4, 17.0, '#0f172a'));
      wParts.push(windowBox(0, 10.8, -3.5, 29.6, 9.2, 15.8, '#1e3a8a', 3.8));
      sParts.push(solidBox(0, 15.8, -3.5, 31.4, 1.0, 17.4, '#1d4ed8'));
      aParts.push(solidBox(0, 16.4, -3.5, 31.6, 0.22, 17.6, neonBlue));
      // Cruiser Dispatch Canopy in front (Z in [5.0..11.6])
      sParts.push(solidBox(0, 4.6, 8.4, 20.0, 0.65, 6.8, '#1e3a8a'));
      sParts.push(solidCyl(-8.8, 2.3, 11.2, 0.25, 0.28, 4.6, 8, '#94a3b8'));
      sParts.push(solidCyl(8.8, 2.3, 11.2, 0.25, 0.28, 4.6, 8, '#94a3b8'));
      aParts.push(solidBox(-6.0, 4.98, 11.6, 4.5, 0.2, 0.28, neonBlue));
      aParts.push(solidBox(6.0, 4.98, 11.6, 4.5, 0.2, 0.28, neonRed));
      // Rooftop Police Radio Communications Lattice Mast
      sParts.push(solidCyl(9.5, 21.5, -4.5, 0.18, 0.55, 11.0, 6, '#94a3b8'));
      aParts.push(solidSphere(9.5, 27.2, -4.5, 0.28, 0.28, 0.28, neonRed));
      pParts.push(signPanel(0, 4.6, 11.88, 17.5, 1.4, 35, 0));
      addRooftopTrussSign(sParts, pParts, aParts, -2.0, 16.35, 2.5, 19.5, 2.9, 35, neonBlue);
      break;
    }

    case 29: {
      label = 'Городское такси 24/7 · Таксопарк';
      // Yellow/Amber Checker-Trimmed Taxi Dispatch Hub & Covered Cab Canopy!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 15.5, 34.4, 25.0, 0));
      sParts.push(solidBox(0, 3.6, -6.5, 28.0, 7.2, 12.0, '#18181b'));
      sParts.push(solidBox(0, 7.4, -6.5, 28.8, 0.75, 12.8, '#f59e0b'));
      // Iconic Yellow-Black Taxi Checker Band along fascia
      for (let cx = -13; cx <= 13; cx += 2) {
        sParts.push(
          solidBox(cx, 6.65, -0.42, 0.95, 0.55, 0.14, ((cx + 14) / 2) % 2 === 0 ? '#facc15' : '#090d16')
        );
      }
      // Dispatch Drive-Under Canopy (Z in [1.5..10.5])
      sParts.push(solidBox(0, 4.9, 6.0, 24.0, 0.58, 9.2, '#27272a'));
      sParts.push(solidBox(0, 5.3, 6.0, 24.6, 0.38, 9.6, '#eab308'));
      for (const px of [-10.5, 10.5]) {
        sParts.push(solidCyl(px, 2.45, 9.6, 0.24, 0.28, 4.9, 8, '#facc15'));
      }
      aParts.push(solidBox(0, 4.55, 6.0, 20.0, 0.1, 4.2, warmLight));
      pParts.push(signPanel(0, 5.15, 10.86, 17.5, 1.35, 36, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 7.82, -4.5, 19.0, 2.8, 36, neonAmber);
      break;
    }

    case 30: {
      label = 'Печь-пиццерия Napoli';
      // Authentic Italian Trattoria & Brick Wood-Fired Pizza Oven visible through warm glass + patio!
      sParts.push(solidBox(0, 4.2, -3.5, 26.0, 8.4, 16.5, '#7c2d12'));
      sParts.push(solidBox(-11.8, 4.2, 6.0, 2.4, 8.4, 2.6, '#7c2d12'));
      sParts.push(solidBox(11.8, 4.2, 6.0, 2.4, 8.4, 2.6, '#7c2d12'));
      sParts.push(solidBox(0, 6.4, 6.0, 26.0, 4.0, 2.6, '#7c2d12'));
      sParts.push(solidBox(0, 8.6, -2.2, 26.8, 0.65, 19.8, '#fef3c7'));
      // Italian Tri-Color Awning Stripes (Green / White / Red)
      sParts.push(solidBox(-7.4, 4.05, 8.2, 7.2, 0.38, 2.2, '#15803d'));
      sParts.push(solidBox(0, 4.05, 8.2, 7.2, 0.38, 2.2, '#f8fafc'));
      sParts.push(solidBox(7.4, 4.05, 8.2, 7.2, 0.38, 2.2, '#dc2626'));
      // Glowing 3D Dome Wood-Fired Pizza Oven & Counter inside window + Open Center Entrance!
      sParts.push(solidBox(0, 0.12, 6.0, 21.0, 0.2, 2.4, '#ffedd5'));
      sParts.push(solidCyl(-4.8, 1.35, 5.5, 1.55, 1.75, 1.8, 12, '#b45309')); // brick pizza oven dome
      aParts.push(solidBox(-4.8, 1.15, 6.42, 0.95, 0.62, 0.12, neonAmber)); // glowing wood fire mouth!
      sParts.push(solidBox(5.2, 0.62, 6.1, 5.4, 1.05, 0.9, '#f8fafc')); // marble pizza prep bar
      addCommercialLobbyEntrance(sParts, aParts, 0, 6.2, 3.8, 3.3, 1.8, '#7c2d12', warmLight, true);
      aParts.push(solidBox(0, 3.65, 6.0, 18.5, 0.08, 1.5, warmLight));
      pParts.push(signPanel(-6.2, 5.15, 7.36, 10.8, 1.85, 37, 0));
      pParts.push(signPanel(6.2, 5.15, 7.36, 10.8, 1.85, 37, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 8.95, 2.0, 16.5, 2.5, 37, neonCoral);
      addPatioUmbrellaTable(sParts, aParts, -7.2, 11.4, '#15803d');
      addPatioUmbrellaTable(sParts, aParts, 0, 11.6, '#dc2626');
      addPatioUmbrellaTable(sParts, aParts, 7.2, 11.4, '#15803d');
      gParts.push(graffitiPanel(-13.08, 2.8, -3.5, 8.8, 4.0, 1, -Math.PI / 2));
      break;
    }

    case 31: {
      label = 'Салон красоты & SPA Aurora';
      // Pearl-Blush Architectural Boutique with 3D Illuminated Halo Styling Mirrors & Velvet Chairs!
      sParts.push(solidBox(0, 4.4, -2.5, 26.0, 8.8, 17.5, '#fdf2f8'));
      sParts.push(solidBox(-11.8, 4.4, 7.4, 2.4, 8.8, 2.4, '#fbcfe8'));
      sParts.push(solidBox(11.8, 4.4, 7.4, 2.4, 8.8, 2.4, '#fbcfe8'));
      sParts.push(solidBox(0, 6.6, 7.4, 26.0, 4.4, 2.4, '#fce7f3'));
      sParts.push(solidBox(0, 9.0, -1.2, 26.8, 0.6, 20.4, '#be185d'));
      aParts.push(solidBox(0, 9.36, -1.2, 27.0, 0.18, 20.6, neonMagenta));
      // Interior Salon Floor + 4 Glowing Halo Styling Mirrors & Rose-Velvet Styling Chairs!
      sParts.push(solidBox(0, 0.12, 7.4, 21.0, 0.2, 2.3, '#fff1f2'));
      for (const sx of [-7.5, -2.5, 2.5, 7.5]) {
        aParts.push(solidCyl(sx, 1.85, 6.35, 0.62, 0.62, 0.08, 14, warmLight, Math.PI / 2)); // halo mirror
        sParts.push(solidCyl(sx, 1.85, 6.39, 0.48, 0.48, 0.09, 14, '#e0f2fe', Math.PI / 2)); // mirror glass
        sParts.push(solidBox(sx, 0.68, 7.25, 0.72, 0.58, 0.68, '#be185d')); // styling chair
        sParts.push(solidCyl(sx, 0.25, 7.25, 0.08, 0.26, 0.38, 8, '#e2e8f0'));
      }
      for (const mx of [-9.6, -4.8, 0, 4.8, 9.6]) {
        sParts.push(solidBox(mx, 2.15, 8.52, 0.14, 4.2, 0.16, '#db2777'));
      }
      pParts.push(signPanel(-6.2, 5.3, 8.66, 10.8, 1.9, 38, 0));
      pParts.push(signPanel(6.2, 5.3, 8.66, 10.8, 1.9, 38, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 9.32, 3.0, 17.0, 2.6, 38, neonMagenta);
      break;
    }

    case 32: {
      label = 'Спорткомплекс Олимпия';
      // Sweeping Arch-Roof Olympic Arena & Aquatics Center with Cyan Glass & Lime Accents!
      sParts.push(solidBox(0, 5.2, -1.0, 33.6, 10.4, 24.0, '#0f172a'));
      // Vaulted arched arena roof ribs
      sParts.push(solidCyl(0, 10.4, -1.0, 11.8, 11.8, 33.8, 14, '#0891b2', 0, Math.PI / 2));
      for (const rx of [-14, -7, 0, 7, 14]) {
        aParts.push(solidBox(rx, 5.4, 11.12, 0.35, 10.2, 0.25, neonCyan));
      }
      // Illuminated Aquatics & Cardio Glass Curtain Wall
      wParts.push(windowBox(0, 4.8, 10.6, 28.0, 7.8, 1.2, '#22d3ee', 3.9));
      pParts.push(signPanel(-7.5, 8.8, 11.2, 13.0, 2.4, 39, 0));
      pParts.push(signPanel(7.5, 8.8, 11.2, 13.0, 2.4, 39, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 13.2, 4.5, 21.0, 3.0, 39, neonEmerald);
      gParts.push(graffitiPanel(16.88, 3.4, -1.0, 10.2, 4.6, 2, Math.PI / 2));
      break;
    }

    case 33: {
      label = 'Высотный ТРЦ «Галерея Плаза»';
      // 4-Level Luxury Shopping Atrium Podium + Soaring 48m Illuminated Glass Mall Tower + Taxi Drop-Off!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 19.5, 34.4, 18.0, 0));
      sParts.push(solidBox(0, 6.8, -1.5, 34.0, 13.6, 22.0, '#1e1b4b'));
      wParts.push(windowBox(0, 6.8, 9.2, 31.6, 11.2, 1.4, '#fde68a', 3.7)); // multi-floor lit atrium!
      wParts.push(windowBox(0, 29.5, -3.5, 21.0, 33.0, 16.5, '#6366f1', 4.1)); // 48m high-rise mall tower!
      sParts.push(solidBox(0, 46.6, -3.5, 22.2, 1.2, 17.6, '#312e81'));
      aParts.push(solidBox(0, 47.3, -3.5, 22.4, 0.24, 17.8, neonAmber));
      aParts.push(solidBox(0, 13.7, -1.5, 34.4, 0.22, 22.4, neonViolet));
      // Grand Entrance Canopy
      sParts.push(solidBox(0, 4.5, 11.8, 16.0, 0.65, 4.4, '#4338ca'));
      aParts.push(solidBox(0, 4.12, 11.8, 14.2, 0.1, 3.2, warmLight));
      pParts.push(signPanel(-9.2, 11.2, 9.65, 13.5, 3.2, 40, 0));
      pParts.push(signPanel(9.2, 11.2, 9.65, 13.5, 3.2, 40, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 14.1, 7.2, 22.0, 3.2, 40, neonAmber);
      break;
    }

    case 34: {
      label = 'Ювелирный дом «Кристалл»';
      // Black-Obsidian & Brushed-Gold Luxury Flagship with Glowing Velvet Ring/Watch Pedestals!
      sParts.push(solidBox(0, 4.8, -2.5, 26.0, 9.6, 17.5, '#09090b'));
      sParts.push(solidBox(-11.8, 4.8, 7.4, 2.4, 9.6, 2.4, '#18181b'));
      sParts.push(solidBox(11.8, 4.8, 7.4, 2.4, 9.6, 2.4, '#18181b'));
      sParts.push(solidBox(0, 7.0, 7.4, 26.0, 5.2, 2.4, '#09090b'));
      sParts.push(solidBox(0, 9.8, -1.2, 26.8, 0.65, 20.4, '#b45309')); // brushed gold cornice
      aParts.push(solidBox(0, 10.18, -1.2, 27.0, 0.18, 20.6, neonAmber));
      // Luxury Jewelry Showcase Pedestals + Sparkling Diamond Spotlights behind security glass!
      sParts.push(solidBox(0, 0.12, 7.4, 21.0, 0.2, 2.3, '#1c1917'));
      for (const jx of [-7.2, -2.4, 2.4, 7.2]) {
        sParts.push(solidCyl(jx, 0.68, 7.4, 0.36, 0.42, 1.12, 10, '#f8fafc')); // marble pedestal
        sParts.push(solidBox(jx, 1.32, 7.4, 0.52, 0.14, 0.52, '#78350f')); // velvet cushion
        aParts.push(solidSphere(jx, 1.52, 7.4, 0.18, 0.22, 0.18, neonCyan)); // sparkling diamond centerpiece!
        aParts.push(solidBox(jx, 4.15, 7.4, 0.9, 0.08, 0.9, warmLight));
      }
      for (const mx of [-9.6, -4.8, 0, 4.8, 9.6]) {
        sParts.push(solidBox(mx, 2.2, 8.54, 0.16, 4.3, 0.18, '#d97706')); // gold mullions
      }
      pParts.push(signPanel(-6.2, 5.6, 8.66, 10.8, 2.0, 41, 0));
      pParts.push(signPanel(6.2, 5.6, 8.66, 10.8, 2.0, 41, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 10.15, 3.2, 17.5, 2.7, 41, neonAmber);
      break;
    }

    case 35: {
      label = 'Центральный Банк';
      // Granite Financial Headquarters + 24/7 Glowing ATM Vestibule + Digital Currency Rate Board!
      sParts.push(solidBox(0, 3.6, -2.0, 30.0, 7.2, 19.0, '#1e293b'));
      wParts.push(windowBox(0, 19.2, -2.5, 24.0, 24.0, 16.5, '#065f46', 4.0));
      sParts.push(solidBox(0, 31.8, -2.5, 25.2, 1.2, 17.6, '#047857'));
      aParts.push(solidBox(0, 32.5, -2.5, 25.4, 0.22, 17.8, neonEmerald));
      // 4 Granite Pillars + 24/7 ATM Row on front facade
      for (const px of [-10.5, -3.5, 3.5, 10.5]) {
        sParts.push(solidBox(px, 3.6, 7.8, 1.2, 7.2, 1.1, '#94a3b8'));
      }
      for (const ax of [-7.8, -6.2, 6.2, 7.8]) {
        sParts.push(solidBox(ax, 1.35, 7.65, 1.1, 2.4, 0.65, '#064e3b'));
        aParts.push(solidBox(ax, 1.58, 8.0, 0.72, 0.56, 0.06, neonEmerald)); // glowing ATM screen!
      }
      pParts.push(signPanel(0, 5.4, 8.42, 18.5, 2.5, 42, 0));
      // Roadside Digital USD/EUR/CNY Exchange Rate Totem
      sParts.push(solidBox(13.8, 4.4, 13.5, 3.6, 8.6, 0.8, '#064e3b'));
      pParts.push(signPanel(13.8, 4.8, 13.95, 3.3, 6.8, 42, 0));
      pParts.push(signPanel(13.8, 4.8, 13.05, 3.3, 6.8, 42, Math.PI));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 32.4, 3.5, 18.5, 2.8, 42, neonEmerald);
      break;
    }

    case 36: {
      label = 'Международный аэропорт · Терминал A';
      // Sweeping Glass Curved-Wing Airport Terminal + Tall ATC Control Tower + Parked 3D Commercial Jet Airliner!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 19.5, 35.0, 18.0, 1));
      sParts.push(solidBox(0, 4.8, 0.5, 34.4, 9.6, 15.0, '#0f172a'));
      wParts.push(windowBox(0, 4.8, 7.6, 32.8, 8.2, 1.4, '#7dd3fc', 4.1));
      // Aerodynamic sweeping gull-wing terminal roof + cantilevered departures drop-off canopy
      sParts.push(solidBox(0, 10.1, 2.2, 36.2, 0.95, 20.5, '#e2e8f0'));
      aParts.push(solidBox(0, 10.65, 2.2, 36.4, 0.2, 20.7, neonCyan));
      for (const cx of [-13.5, -4.5, 4.5, 13.5]) {
        sParts.push(solidCyl(cx, 5.0, 11.4, 0.28, 0.42, 9.8, 8, '#cbd5e1', -0.14));
      }
      // Tall Air Traffic Control (ATC) Tower + Rotating Beacon Dome!
      sParts.push(solidCyl(12.2, 16.5, -5.5, 1.65, 2.3, 24.0, 10, '#cbd5e1'));
      wParts.push(windowBox(12.2, 29.8, -5.5, 6.4, 3.4, 6.4, '#38bdf8', 3.4));
      sParts.push(solidCyl(12.2, 32.1, -5.5, 4.2, 3.6, 1.1, 10, '#f8fafc'));
      aParts.push(solidSphere(12.2, 34.2, -5.5, 0.42, 0.42, 0.42, neonEmerald));
      // 3D Commercial Passenger Jet Airliner docked at Gate Jetbridge behind terminal!
      sParts.push(solidCyl(-3.5, 3.6, -12.8, 1.65, 1.65, 22.0, 12, '#f8fafc', 0, Math.PI / 2)); // fuselage
      sParts.push(solidSphere(-14.5, 3.6, -12.8, 2.2, 1.55, 1.55, '#f8fafc')); // nose cone
      aParts.push(solidBox(-14.9, 4.05, -12.8, 1.2, 0.42, 1.6, neonCyan)); // cockpit windshield
      sParts.push(solidBox(-3.5, 3.3, -12.8, 6.2, 0.28, 19.5, '#cbd5e1')); // swept main wings
      sParts.push(solidCyl(-2.5, 2.45, -7.8, 0.68, 0.68, 2.6, 10, '#0284c7', 0, Math.PI / 2)); // left turbofan engine
      sParts.push(solidCyl(-2.5, 2.45, -17.8, 0.68, 0.68, 2.6, 10, '#0284c7', 0, Math.PI / 2)); // right turbofan engine
      sParts.push(solidBox(6.8, 6.4, -12.8, 3.4, 4.8, 0.35, '#0284c7')); // vertical tail fin!
      aParts.push(solidSphere(-3.5, 3.4, -3.0, 0.24, 0.24, 0.24, neonRed)); // wingtip nav strobe
      aParts.push(solidSphere(7.4, 8.9, -12.8, 0.26, 0.26, 0.26, neonRed)); // tail beacon

      pParts.push(signPanel(-8.5, 8.2, 8.42, 14.5, 2.2, 43, 0));
      pParts.push(signPanel(8.5, 8.2, 8.42, 14.5, 2.2, 43, 0));
      addRooftopTrussSign(sParts, pParts, aParts, -2.5, 10.62, 6.5, 22.0, 3.1, 43, neonCyan);
      break;
    }

    case 37: {
      label = 'Центральный ж/д вокзал';
      // Grand Vaulted Glass Train Station + Clock Tower + Rear Platform with 3D High-Speed Express Train!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 19.5, 34.0, 17.5, 0));
      sParts.push(solidBox(0, 5.8, 1.0, 33.0, 11.6, 14.5, '#1e293b'));
      sParts.push(solidCyl(0, 11.6, 1.0, 8.2, 8.2, 33.2, 12, '#1e3a8a', 0, Math.PI / 2)); // vaulted train-shed roof
      wParts.push(windowBox(0, 5.6, 8.0, 29.0, 8.8, 1.0, '#fef3c7', 4.2));
      // Station Clock Tower
      sParts.push(solidBox(12.2, 12.0, 3.5, 5.6, 24.0, 5.6, '#334155'));
      aParts.push(solidCyl(12.2, 20.2, 6.38, 1.55, 1.55, 0.16, 14, warmLight, Math.PI / 2));
      // Rear Railway Platform Canopy + 3D Aerodynamic High-Speed Express Train ("Сапсан / Экспресс")!
      sParts.push(solidBox(0, 0.55, -11.8, 34.4, 1.1, 4.4, '#64748b')); // concrete platform
      sParts.push(solidBox(0, 4.4, -11.8, 33.0, 0.35, 4.8, '#0f172a')); // platform canopy
      // Sleek Red/Silver High-Speed Express Train Car on Track 1!
      sParts.push(solidBox(0, 2.35, -15.8, 28.5, 3.2, 2.95, '#f8fafc'));
      sParts.push(solidSphere(-14.8, 2.05, -15.8, 2.8, 1.45, 1.45, '#f8fafc')); // bullet nose
      sParts.push(solidBox(0, 2.15, -14.28, 28.6, 0.62, 0.08, '#dc2626')); // crimson livery stripe
      aParts.push(solidBox(0, 2.65, -14.26, 24.5, 0.72, 0.08, warmLight)); // lit passenger windows!
      aParts.push(solidBox(-16.8, 1.85, -15.8, 0.3, 0.32, 1.4, warmLight)); // express headlights

      pParts.push(signPanel(-6.5, 9.2, 8.42, 16.5, 2.4, 44, 0));
      addRooftopTrussSign(sParts, pParts, aParts, -2.5, 14.8, 4.0, 20.5, 3.0, 44, neonAmber);
      break;
    }

    case 38: {
      label = 'Городской автовокзал';
      // Sawtooth-Canopy Intercity Bus Terminal with Numbered Boarding Platforms & Departure LED Boards!
      asphParts.push(forecourtAsphaltPad(0, 0.032, 16.0, 34.6, 24.0, 0));
      sParts.push(solidBox(0, 4.0, -7.2, 31.0, 8.0, 11.5, '#0f172a'));
      wParts.push(windowBox(0, 3.8, -1.5, 28.5, 6.2, 1.0, '#ccfbf1', 3.8));
      // Cantilevered Boarding Canopy over Bus Bays (Z in [-1.5..+9.5], clear height 5.2m for tall buses!)
      sParts.push(solidBox(0, 5.6, 4.2, 32.8, 0.68, 11.6, '#0d9488'));
      aParts.push(solidBox(0, 6.02, 4.2, 33.0, 0.18, 11.8, neonCyan));
      for (const px of [-13.5, -4.5, 4.5, 13.5]) {
        sParts.push(solidCyl(px, 2.8, 8.8, 0.24, 0.28, 5.6, 8, '#cbd5e1'));
        aParts.push(solidBox(px, 4.6, 9.15, 1.6, 0.65, 0.12, neonAmber)); // platform number LEDs (1..4)
      }
      aParts.push(solidBox(0, 5.18, 4.2, 26.0, 0.1, 4.5, warmLight));
      pParts.push(signPanel(0, 5.6, 10.08, 20.0, 1.35, 45, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 8.15, -5.0, 20.5, 2.9, 45, neonCyan);
      gParts.push(graffitiPanel(-15.58, 3.0, -7.2, 8.8, 4.0, 4, -Math.PI / 2));
      break;
    }

    case 39: {
      label = 'Ночной клуб Eclipse и Пиццерия Roma';
      // Dual-Entertainment Block: Cyber-Laser Nightclub ECLIPSE (Left) + 24/7 Wood-Oven ROMA PIZZA (Right)!
      sParts.push(solidBox(-8.2, 6.2, -1.0, 16.8, 12.4, 21.5, '#090617'));
      aParts.push(solidBox(-8.2, 12.5, -1.0, 17.1, 0.22, 21.8, neonCyan));
      aParts.push(solidBox(-16.4, 6.2, 9.8, 0.22, 11.8, 0.22, neonViolet));
      aParts.push(solidBox(-0.1, 6.2, 9.8, 0.22, 11.8, 0.22, neonCyan));
      aParts.push(solidCyl(-8.2, 17.2, 3.0, 1.7, 0.22, 9.2, 8, neonCyan, 0, 0.16)); // sky laser beam
      pParts.push(signPanel(-8.2, 5.8, 9.86, 13.6, 7.6, 46, 0));

      // Right Wing: Roma Pizza 24/7 with warm brick facade, recessed open entrance bay & patio tables!
      sParts.push(solidBox(8.6, 4.2, -2.1, 15.8, 8.4, 19.3, '#451a03'));
      sParts.push(solidBox(3.65, 4.2, 8.65, 5.9, 8.4, 2.2, '#451a03'));
      sParts.push(solidBox(13.55, 4.2, 8.65, 5.9, 8.4, 2.2, '#451a03'));
      sParts.push(solidBox(8.6, 6.0, 8.65, 4.0, 4.8, 2.2, '#451a03'));
      sParts.push(solidBox(8.6, 8.5, -1.0, 16.2, 0.55, 21.9, '#dc2626'));
      sParts.push(solidBox(8.6, 3.85, 10.8, 14.2, 0.36, 2.0, '#b91c1c'));
      aParts.push(solidBox(8.6, 3.62, 11.5, 13.2, 0.1, 0.35, warmLight));
      addCommercialLobbyEntrance(sParts, aParts, 8.6, 9.8, 3.8, 3.3, 1.6, '#451a03', warmLight, true);
      pParts.push(signPanel(8.6, 5.4, 9.86, 13.8, 2.2, 47, 0));
      addPatioUmbrellaTable(sParts, aParts, 5.4, 12.6, '#dc2626');
      addPatioUmbrellaTable(sParts, aParts, 11.8, 12.6, '#15803d');
      gParts.push(graffitiPanel(-16.68, 3.6, -1.0, 10.5, 4.8, 0, -Math.PI / 2));
      gParts.push(graffitiPanel(16.58, 3.2, -1.0, 9.6, 4.2, 5, Math.PI / 2));
      break;
    }

    case 40: {
      label = 'Стоматология Dental Clinic 24/7';
      // Sleek White Porcelain & Ice-Blue Glass Dental Medical Center with 3D Illuminated Molar Emblem!
      sParts.push(solidBox(0, 6.2, -1.5, 27.6, 12.4, 19.6, '#f1f5f9'));
      wParts.push(windowBox(0, 7.8, -1.5, 27.8, 6.8, 19.8, '#bae6fd', 3.6));
      sParts.push(solidBox(0, 12.55, -1.5, 28.4, 0.65, 20.4, '#0284c7'));
      aParts.push(solidBox(0, 12.95, -1.5, 28.6, 0.18, 20.6, neonCyan));
      // Ground-floor glass lobby canopy + brushed aluminum pilasters
      sParts.push(solidBox(0, 3.85, 9.6, 12.8, 0.38, 2.8, '#0f172a'));
      aParts.push(solidBox(0, 3.64, 10.5, 11.6, 0.08, 0.45, neonCyan));
      for (const px of [-12.2, -5.8, 5.8, 12.2]) {
        sParts.push(solidBox(px, 6.2, 8.45, 0.85, 12.2, 0.55, '#cbd5e1'));
      }
      addCommercialLobbyEntrance(sParts, aParts, 0, 8.35, 5.2, 3.2, 2.0, '#0f172a', neonCyan);
      pParts.push(signPanel(0, 2.35, 8.38, 22.8, 3.6, 48, 0));
      pParts.push(signPanel(-13.88, 3.2, -1.5, 15.2, 3.8, 48, -Math.PI / 2));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 12.88, 2.2, 18.8, 3.2, 48, neonCyan);
      // Sculpted 3D Illuminated White Tooth / Molar Emblem on front pylon!
      sParts.push(solidCyl(-11.8, 2.6, 11.8, 0.18, 0.24, 5.2, 8, '#334155'));
      aParts.push(solidSphere(-11.8, 5.55, 11.8, 0.68, 0.62, 0.46, new THREE.Color('#d2eef2').multiplyScalar(1.02)));
      aParts.push(solidCyl(-12.08, 4.95, 11.8, 0.22, 0.1, 0.68, 6, new THREE.Color('#bfeaf2').multiplyScalar(1.0)));
      aParts.push(solidCyl(-11.52, 4.95, 11.8, 0.22, 0.1, 0.68, 6, new THREE.Color('#bfeaf2').multiplyScalar(1.0)));
      break;
    }

    case 41: {
      label = 'Городская Библиотека · Дом Книги';
      // Classical Limestone & Warm Brick City Library with Stylobate, 4 Front Granite Steps, Colonnade & Copper Dome!
      sParts.push(solidBox(0, 0.48, 0.5, 31.6, 0.96, 23.6, '#94a3b8')); // granite stylobate (z -11.3..12.3)
      for (let st = 1; st <= 4; st++) {
        const sh = 0.96 - st * 0.19;
        const sz = 12.3 + (st - 0.5) * 0.62;
        sParts.push(solidBox(0, sh * 0.5, sz, 18.0, sh, 0.66, st % 2 === 0 ? '#94a3b8' : '#cbd5e1'));
      }
      sParts.push(solidBox(0, 7.4, -1.2, 29.8, 13.2, 19.6, '#d6c7b2'));
      wParts.push(windowBox(0, 7.6, -1.2, 30.0, 9.2, 19.8, '#fde68a', 4.4));
      sParts.push(solidBox(0, 14.3, -1.2, 30.8, 0.85, 20.6, '#78350f'));
      // Neoclassical 6-column portico + triangular pediment + verdigris copper dome!
      for (const cx of [-9.5, -5.7, -1.9, 1.9, 5.7, 9.5]) {
        sParts.push(solidCyl(cx, 5.4, 9.8, 0.42, 0.48, 9.8, 10, '#f1f5f9'));
      }
      sParts.push(solidBox(0, 10.6, 9.6, 21.6, 1.15, 2.8, '#e2e8f0'));
      sParts.push(solidCyl(0, 12.1, 9.6, 0.1, 10.8, 2.2, 4, '#cbd5e1', 0, 0, Math.PI / 4));
      sParts.push(solidCyl(0, 15.6, -1.2, 5.6, 6.2, 2.2, 12, '#b45309'));
      sParts.push(solidSphere(0, 17.2, -1.2, 5.4, 3.6, 5.4, '#0f766e')); // oxidized copper library dome
      aParts.push(solidSphere(0, 21.1, -1.2, 0.35, 0.55, 0.35, warmLight));
      addCommercialLobbyEntrance(sParts, aParts, 0, 8.65, 5.6, 3.4, 2.2, '#334155', warmLight);
      pParts.push(signPanel(0, 10.6, 11.06, 18.8, 1.85, 49, 0));
      pParts.push(signPanel(0, 2.6, 8.68, 15.6, 3.4, 49, 0));
      break;
    }

    case 42: {
      label = 'Ресторан Grand Steakhouse & Drive-Thru';
      // 1. Forecourt Asphalt & Dedicated Drive-Thru Lane (Smooth dark asphalt with crisp yellow/white markings)
      asphParts.push(forecourtAsphaltPad(-4.0, 0.03, 16.5, 30.0, 12.0, 1));
      // Drive-Thru asphalt pass-through lane (LX = 9.2, LZ from 20.0 down to -8.0)
      asphParts.push(solidBox(9.2, 0.035, 6.0, 6.2, 0.02, 27.0, '#1e293b'));
      // Crisp road demarcation lines along Drive-Thru lane
      sParts.push(solidBox(6.2, 0.045, 6.0, 0.16, 0.02, 26.0, '#f8fafc'));
      sParts.push(solidBox(12.2, 0.045, 6.0, 0.16, 0.02, 26.0, '#f8fafc'));
      // Yellow directional arrows painted on lane
      for (const az of [15.5, 6.5, -2.5]) {
        sParts.push(solidBox(9.2, 0.05, az, 0.35, 0.015, 1.6, '#facc15'));
        sParts.push(solidBox(9.2, 0.05, az - 0.7, 0.85, 0.015, 0.35, '#facc15'));
      }
      // Outer Drive-Thru curb / landscape median with hedges and warm bollard lights
      sParts.push(solidBox(13.2, 0.18, 6.0, 1.6, 0.32, 26.0, '#334155'));
      for (let hz = -4.0; hz <= 16.0; hz += 3.8) {
        sParts.push(solidBox(13.2, 0.65, hz, 1.1, 0.65, 2.2, '#14532d')); // trimmed thuja hedges
        aParts.push(solidCyl(12.6, 0.5, hz + 1.8, 0.08, 0.1, 0.9, 6, warmLight)); // warm mini bollard
      }

      // 2. Main 2-Story Architectural Building Structure (Dark Rustic Brick & Corten Steel)
      sParts.push(solidBox(-4.5, 5.6, -2.0, 19.5, 11.2, 19.2, '#381e14')); // aged warm brick podium
      // 2nd floor panoramic dining hall & windows
      sParts.push(solidBox(-4.5, 9.4, -2.0, 19.8, 4.2, 19.4, '#1c1917'));
      wParts.push(windowBox(-4.5, 9.4, 7.72, 17.6, 3.4, 0.2, '#fed7aa', 3.8)); // front panoramic glass
      wParts.push(windowBox(-14.42, 9.4, -2.0, 0.2, 3.4, 16.8, '#fed7aa', 3.5)); // side panoramic glass
      // Corten steel architectural cornice and roof parapet
      sParts.push(solidBox(-4.5, 11.4, -2.0, 20.4, 0.65, 20.0, '#78350f'));
      aParts.push(solidBox(-4.5, 11.75, -2.0, 20.6, 0.16, 20.2, neonAmber));
      // Wood-fired grill / smokehouse exhaust stack (copper cylinder with cowl)
      sParts.push(solidCyl(-12.2, 8.8, -6.5, 0.65, 0.75, 17.6, 10, '#b45309'));
      sParts.push(solidCyl(-12.2, 17.8, -6.5, 0.95, 0.65, 0.55, 10, '#78350f')); // chimney cowl

      // 3. Summer Dining Terrace under Striped Marquise Awnings (Летняя терраса)
      // Elevated teak/composite outdoor deck (LX from -13.5 to 2.5, LZ from 7.0 to 14.6)
      sParts.push(solidBox(-5.5, 0.25, 10.8, 16.2, 0.48, 7.6, '#292524'));
      sParts.push(solidBox(-5.5, 0.14, 14.95, 3.6, 0.28, 0.65, '#44403c')); // upper teak entrance step
      sParts.push(solidBox(-5.5, 0.06, 15.45, 3.8, 0.12, 0.55, '#57534e')); // lower entrance step
      // Frameless glass windbreak perimeter balustrade (with open center entry lx in [-7.3..-3.7])
      wParts.push(windowBox(-10.45, 0.95, 14.6, 6.2, 0.92, 0.12, '#7dd3fc', 0.8)); // front-left glass rail
      wParts.push(windowBox(-0.55, 0.95, 14.6, 6.2, 0.92, 0.12, '#7dd3fc', 0.8)); // front-right glass rail
      wParts.push(windowBox(-13.55, 0.95, 10.8, 0.12, 0.92, 7.4, '#7dd3fc', 0.8)); // left glass rail
      wParts.push(windowBox(2.55, 0.95, 10.8, 0.12, 0.92, 7.4, '#7dd3fc', 0.8)); // right glass rail
      // Stainless steel handrails & stanchions
      sParts.push(solidBox(-10.45, 1.42, 14.6, 6.3, 0.06, 0.06, '#94a3b8'));
      sParts.push(solidBox(-0.55, 1.42, 14.6, 6.3, 0.06, 0.06, '#94a3b8'));
      sParts.push(solidBox(-13.55, 1.42, 10.8, 0.06, 0.06, 7.5, '#94a3b8'));
      sParts.push(solidBox(2.55, 1.42, 10.8, 0.06, 0.06, 7.5, '#94a3b8'));
      // Cedar planter boxes with lush evergreen shrubs flanking center terrace steps
      sParts.push(solidBox(-10.45, 0.55, 14.88, 6.0, 0.5, 0.38, '#78350f'));
      sParts.push(solidBox(-0.55, 0.55, 14.88, 6.0, 0.5, 0.38, '#78350f'));
      for (const bx of [-12.5, -10.3, -8.3, -2.7, -0.7, 1.5]) {
        sParts.push(solidSphere(bx, 0.98, 14.88, 0.46, 0.52, 0.46, '#15803d'));
      }
      // Striped Marquise Awnings (White & Burgundy alternating stripes canopy)
      const awningW = 15.6;
      const stripeW = 0.65;
      const numStripes = Math.floor(awningW / stripeW);
      for (let st = 0; st < numStripes; st++) {
        const sx = -5.5 - awningW / 2 + (st + 0.5) * stripeW;
        const col = st % 2 === 0 ? '#991b1b' : '#fef3c7'; // burgundy and warm ivory
        sParts.push(solidBox(sx, 4.15, 10.95, stripeW * 0.96, 0.12, 6.9, col, -0.18));
      }
      // Scalloped decorative front valance of awning
      sParts.push(solidBox(-5.5, 3.42, 14.38, 15.8, 0.28, 0.08, '#991b1b'));
      // Steel cantilever support brackets
      for (const kx of [-12.8, -7.8, -2.8, 2.2]) {
        sParts.push(solidCyl(kx, 3.8, 10.8, 0.04, 0.05, 6.6, 6, '#0f172a', -0.18));
        sParts.push(solidBox(kx, 4.75, 7.7, 0.1, 0.8, 0.1, '#0f172a'));
      }
      // Warm glowing filament lamps under awning
      for (const lx of [-10.5, -5.5, -0.5]) {
        aParts.push(solidSphere(lx, 3.75, 11.2, 0.18, 0.22, 0.18, warmLight));
      }
      // Outdoor dining tables with fries, cola, coffee & empty chairs (zero crowd!)
      for (const tx of [-11.0, -6.8, -2.6]) {
        addPatioUmbrellaTable(sParts, aParts, tx, 10.5, '#78350f');
        addPatioUmbrellaTable(sParts, aParts, tx, 13.0, '#9a3412');
      }
      // Outdoor gas mushroom patio heaters (glowing warm amber heating grid)
      for (const hx of [-9.0, -4.5, 0.5]) {
        sParts.push(solidCyl(hx, 0.08, 11.8, 0.35, 0.35, 0.12, 8, '#334155')); // base
        sParts.push(solidCyl(hx, 1.25, 11.8, 0.04, 0.04, 2.3, 6, '#94a3b8')); // stainless pole
        aParts.push(solidCyl(hx, 2.35, 11.8, 0.18, 0.18, 0.28, 8, warmLight)); // glowing burner mesh
        sParts.push(solidCyl(hx, 2.55, 11.8, 0.55, 0.22, 0.12, 10, '#475569')); // mushroom hood
      }

      // 4. Drive-Thru Service Infrastructure (Right Flank: LX = 5.0 .. 13.0)
      // Clearance Height Arch at Drive-Thru Entrance (LZ = 18.2)
      sParts.push(solidCyl(6.0, 2.2, 18.2, 0.12, 0.14, 4.4, 8, '#0f172a'));
      sParts.push(solidCyl(12.4, 2.2, 18.2, 0.12, 0.14, 4.4, 8, '#0f172a'));
      sParts.push(solidBox(9.2, 4.25, 18.2, 6.8, 0.35, 0.35, '#0f172a'));
      // Hazard striped clearance bar hanging at 2.8m
      sParts.push(solidBox(9.2, 3.4, 18.2, 5.8, 0.18, 0.12, '#facc15'));
      for (let hx = 6.8; hx <= 11.6; hx += 0.8) {
        sParts.push(solidBox(hx, 3.4, 18.21, 0.25, 0.18, 0.13, '#0f172a'));
      }
      aParts.push(solidBox(9.2, 4.25, 18.39, 4.2, 0.22, 0.04, neonAmber)); // illuminated arch banner

      // Illuminated Digital Menu Board (Световой пилон меню автораздачи) at LX = 12.8, LZ = 13.5
      sParts.push(solidBox(12.8, 0.3, 13.5, 0.55, 0.6, 2.2, '#0f172a'));
      sParts.push(solidBox(12.8, 2.2, 13.5, 0.35, 3.2, 2.0, '#1e293b'));
      aParts.push(solidBox(12.6, 2.2, 13.5, 0.05, 2.8, 1.8, neonCyan)); // illuminated LED display face
      aParts.push(solidBox(12.8, 3.7, 13.5, 0.38, 0.2, 2.05, neonAmber)); // top header line

      // Intercom Order Post with microphone / speaker at LX = 12.6, LZ = 10.5
      sParts.push(solidCyl(12.6, 0.7, 10.5, 0.08, 0.08, 1.4, 6, '#334155'));
      sParts.push(solidBox(12.6, 1.4, 10.5, 0.25, 0.45, 0.35, '#0f172a'));
      aParts.push(solidBox(12.46, 1.48, 10.5, 0.04, 0.08, 0.08, neonEmerald)); // status ready green LED
      aParts.push(solidBox(12.46, 1.32, 10.5, 0.04, 0.08, 0.08, neonCoral)); // standby red LED

      // Drive-Thru Pickup Window Booth & Service Canopy (at LX = 4.8, LZ = 5.5)
      sParts.push(solidBox(4.9, 2.1, 5.5, 0.9, 2.6, 4.4, '#1e293b')); // bump-out service booth
      wParts.push(windowBox(5.36, 2.1, 5.5, 0.08, 1.3, 2.6, '#fed7aa', 4.0)); // glowing service window
      sParts.push(solidBox(5.42, 1.4, 5.5, 0.22, 0.08, 2.8, '#475569')); // stainless service counter shelf
      // Overhanging Drive-Thru weather canopy over vehicle lane
      sParts.push(solidBox(6.9, 3.8, 5.5, 4.4, 0.4, 5.2, '#0f172a'));
      sParts.push(solidBox(6.9, 3.8, 8.12, 4.4, 0.36, 0.08, '#78350f')); // canopy fascia
      aParts.push(solidBox(6.9, 3.8, 8.18, 4.0, 0.22, 0.04, neonAmber)); // glowing "DRIVE-THRU" fascia
      aParts.push(solidBox(6.9, 3.58, 5.5, 3.8, 0.06, 0.35, warmLight)); // under-canopy downlight bar

      // 5. Commercial Entrance, Facade Sign & Rooftop Truss Sign
      addCommercialLobbyEntrance(sParts, aParts, -4.5, 7.65, 5.0, 3.2, 2.0, '#381e14', neonAmber);
      pParts.push(signPanel(-4.5, 2.4, 7.68, 22.4, 3.8, 50, 0));
      addRooftopTrussSign(sParts, pParts, aParts, -4.5, 11.75, 1.5, 19.6, 3.2, 50, neonAmber);
      break;
    }

    case 43: {
      label = 'Японский ресторан Sakura Ramen & Sushi';
      // Authentic Tokyo-Modern Charcoal & Crimson Torii-Gate Ramen & Sushi Izakaya with Glowing Paper Lanterns!
      sParts.push(solidBox(0, 5.2, -1.6, 26.8, 10.4, 19.4, '#18181b'));
      sParts.push(solidBox(0, 5.35, 8.4, 28.4, 0.55, 2.4, '#9f1239')); // curved eave tier 1
      sParts.push(solidBox(0, 10.55, -1.6, 28.8, 0.68, 21.2, '#be185d')); // pagoda roof cornice
      aParts.push(solidBox(0, 10.95, -1.6, 29.0, 0.16, 21.4, neonCoral));
      // Iconic Crimson Torii Entrance Portal at Z = 10.4
      sParts.push(solidCyl(-3.2, 2.4, 10.4, 0.24, 0.28, 4.8, 8, '#dc2626'));
      sParts.push(solidCyl(3.2, 2.4, 10.4, 0.24, 0.28, 4.8, 8, '#dc2626'));
      sParts.push(solidBox(0, 4.65, 10.4, 8.4, 0.36, 0.48, '#dc2626'));
      sParts.push(solidBox(0, 3.95, 10.4, 7.0, 0.24, 0.36, '#18181b'));
      // Row of glowing red/warm chochin paper lanterns under front eave!
      for (const lx of [-10.5, -7.5, -4.8, 4.8, 7.5, 10.5]) {
        aParts.push(solidSphere(lx, 4.55, 9.3, 0.26, 0.38, 0.26, neonCoral));
      }
      addCommercialLobbyEntrance(sParts, aParts, 0, 8.15, 4.8, 3.0, 2.0, '#18181b', neonCoral);
      pParts.push(signPanel(0, 2.5, 8.18, 22.2, 3.8, 51, 0));
      pParts.push(signPanel(13.48, 3.6, -1.6, 14.4, 4.2, 51, Math.PI / 2));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 10.92, 1.8, 18.4, 3.1, 51, neonCoral);
      gParts.push(graffitiPanel(-13.48, 3.6, -1.6, 10.2, 4.6, 2, -Math.PI / 2));
      break;
    }

    case 44: {
      label = 'Круглосуточная Аптека 24/7 и Оптика';
      // Crisp Emerald-Glass & Alabaster 24/7 Pharmacy + Optical Clinic with Twin Glowing 3D Green Crosses!
      sParts.push(solidBox(0, 5.6, -1.4, 27.2, 11.2, 19.6, '#f8fafc'));
      wParts.push(windowBox(0, 7.6, -1.4, 27.4, 5.2, 19.8, '#bbf7d0', 3.6));
      sParts.push(solidBox(0, 11.35, -1.4, 28.0, 0.65, 20.4, '#15803d'));
      aParts.push(solidBox(0, 11.75, -1.4, 28.2, 0.18, 20.6, neonEmerald));
      sParts.push(solidBox(0, 4.05, 9.3, 25.4, 0.48, 2.2, '#16a34a'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 8.45, 5.0, 3.2, 2.0, '#15803d', neonEmerald);
      pParts.push(signPanel(0, 2.25, 8.48, 23.6, 3.6, 52, 0));
      pParts.push(signPanel(-13.68, 2.8, -1.4, 15.0, 3.8, 52, -Math.PI / 2));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 11.72, 1.8, 18.6, 3.0, 52, neonEmerald);
      // Twin Projecting 3D Illuminated Green Pharmacy Crosses visible from blocks away!
      for (const side of [-1, 1]) {
        const cx = side * 12.6;
        sParts.push(solidBox(cx, 5.4, 9.4, 0.25, 0.25, 1.6, '#334155'));
        aParts.push(solidBox(cx, 5.4, 10.35, 1.65, 0.52, 0.28, neonEmerald));
        aParts.push(solidBox(cx, 5.4, 10.35, 0.52, 1.65, 0.28, neonEmerald));
      }
      break;
    }

    case 45: {
      label = 'Кинотеатр Премьера · IMAX';
      // Grand Art-Deco / Modern Multiplex IMAX Cinema with Illuminated Marquee Wedge, Poster Lightboxes & Red Carpet!
      sParts.push(solidBox(0, 8.2, -2.0, 33.4, 16.4, 23.6, '#130b24'));
      for (let fx = -14; fx <= 14; fx += 4) {
        sParts.push(solidBox(fx, 8.2, 9.9, 0.9, 15.8, 0.7, '#2e1065'));
        aParts.push(solidBox(fx, 8.2, 10.3, 0.18, 14.8, 0.16, fx % 8 === 0 ? neonAmber : neonViolet));
      }
      // Classic protruding V-Marquee Canopy + Premiere Red Carpet + Brass Stanchions!
      sParts.push(solidBox(0, 4.6, 12.2, 18.8, 1.15, 4.6, '#1e1b4b'));
      aParts.push(solidBox(0, 5.22, 14.52, 19.0, 0.18, 0.24, neonAmber));
      aParts.push(solidBox(0, 4.02, 14.52, 19.0, 0.16, 0.24, neonAmber));
      aParts.push(solidBox(0, 3.96, 12.2, 16.4, 0.08, 3.4, warmLight));
      sParts.push(solidBox(0, 0.06, 13.0, 6.4, 0.08, 6.2, '#991b1b')); // red carpet
      addCommercialLobbyEntrance(sParts, aParts, 0, 9.85, 6.2, 3.6, 2.4, '#130b24', neonAmber);
      pParts.push(signPanel(0, 4.6, 14.56, 17.6, 1.05, 53, 0));
      pParts.push(signPanel(-10.5, 4.2, 9.88, 6.2, 5.8, 53, 0));
      pParts.push(signPanel(10.5, 4.2, 9.88, 6.2, 5.8, 53, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 16.45, 2.6, 23.5, 3.8, 53, neonAmber);
      break;
    }

    case 46: {
      label = 'Гранд-отель Royal Palace 5★';
      // Luxury 5-Star High-Rise Grand Hotel (38m tower!) with Champagne-Gold Porte-Cochère & Illuminated Crown!
      asphParts.push(forecourtAsphaltPad(0, 0.03, 17.5, 33.0, 12.5, 1));
      sParts.push(solidBox(0, 3.2, -1.0, 31.2, 6.4, 21.6, '#1c1917')); // marble podium
      sParts.push(solidBox(0, 20.5, -2.0, 24.8, 29.0, 17.8, '#292524')); // 35m luxury tower shaft
      wParts.push(windowBox(0, 20.5, -2.0, 25.0, 27.2, 18.0, '#fef08a', 3.5));
      sParts.push(solidBox(0, 35.6, -2.0, 26.2, 1.3, 19.2, '#854d0e'));
      aParts.push(solidBox(0, 36.4, -2.0, 26.5, 0.28, 19.5, neonAmber));
      // Porte-Cochère VIP Hotel Drop-Off Canopy (clear headroom for taxis!)
      sParts.push(solidBox(0, 4.65, 12.8, 15.6, 0.58, 5.8, '#78350f'));
      aParts.push(solidBox(0, 4.96, 15.72, 15.8, 0.16, 0.2, neonAmber));
      aParts.push(solidBox(0, 4.32, 12.8, 13.2, 0.09, 4.2, warmLight));
      sParts.push(solidCyl(-6.8, 2.32, 15.1, 0.28, 0.34, 4.64, 8, '#eab308'));
      sParts.push(solidCyl(6.8, 2.32, 15.1, 0.28, 0.34, 4.64, 8, '#eab308'));
      sParts.push(solidBox(0, 0.06, 12.5, 5.2, 0.08, 5.6, '#7f1d1d'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 9.85, 6.2, 3.8, 2.4, '#1c1917', neonAmber);
      pParts.push(signPanel(0, 3.2, 9.88, 20.4, 3.6, 54, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 36.55, 2.0, 20.8, 3.6, 54, neonAmber);
      break;
    }

    case 47: {
      label = 'Булочная-кондитерская Парижанка';
      // Cozy Warm Cream-Stone Parisian Boulangerie & Pâtisserie with Striped Awning, Warm Pastry Cases & Bistro Tables!
      sParts.push(solidBox(0, 5.8, -1.8, 26.2, 11.6, 19.2, '#e7e5e4'));
      wParts.push(windowBox(0, 8.2, -1.8, 26.4, 5.2, 19.4, '#fde68a', 3.8));
      sParts.push(solidBox(0, 11.8, -1.8, 27.0, 0.72, 20.0, '#78350f'));
      sParts.push(solidBox(0, 2.3, 7.9, 25.6, 4.4, 0.6, '#451a03')); // dark timber storefront trim
      // Striped warm-amber & cream French bakery awning + warm bakery display glow!
      for (let st = -5; st <= 5; st++) {
        sParts.push(
          solidBox(st * 2.15, 3.92, 9.15, 2.08, 0.28, 2.3, st % 2 === 0 ? '#b45309' : '#fef3c7', 0)
        );
      }
      aParts.push(solidBox(0, 3.68, 9.8, 22.4, 0.09, 0.38, warmLight));
      pParts.push(signPanel(0, 2.2, 8.26, 22.8, 3.4, 55, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 12.18, 1.4, 17.8, 2.9, 55, neonAmber);
      addPatioUmbrellaTable(sParts, aParts, -6.8, 11.4, '#b45309');
      addPatioUmbrellaTable(sParts, aParts, 6.8, 11.4, '#92400e');
      gParts.push(graffitiPanel(13.18, 3.4, -1.8, 9.8, 4.4, 4, Math.PI / 2));
      break;
    }

    case 48:
    case 49: {
      const isHyper = id === 49;
      label = isHyper
        ? 'Автомагазин Hyper Motors 24 · Шоурум'
        : 'Автосалон Prestige Auto Gallery · Шоурум';
      const roofTile = isHyper ? 58 : 56;
      const bayTile = isHyper ? 59 : 57;
      const primaryNeon = isHyper ? neonCoral : neonCyan;
      const secondaryNeon = isHyper ? neonAmber : neonBlue;
      const fasciaHex = isHyper ? '#881337' : '#0c4a6e';
      const darkFrameHex = isHyper ? '#180d14' : '#0b1324';

      // Marked forecourt asphalt apron + smooth VIP drive-in showroom approach
      asphParts.push(forecourtAsphaltPad(0, 0.03, 15.2, 34.4, 15.0, 3));

      // 1. Left & Center 2-Story Open Walk-In Panoramic Showroom Gallery (lx in [-16.6..+3.2], lz in [-10.4..+4.4])
      // Polished Marble Showroom Interior Floor
      sParts.push(solidBox(-6.7, 0.03, -3.0, 19.6, 0.05, 14.6, '#111827'));
      // Back & Left enclosing architectural walls (ground + 2nd level)
      sParts.push(solidBox(-6.7, 5.4, -10.1, 19.8, 10.8, 0.7, darkFrameHex));
      sParts.push(solidBox(-16.2, 5.4, -3.0, 0.85, 10.8, 14.8, darkFrameHex));
      // Front ground-floor flank walls leaving WIDE 6.2m open double walk-in entrance (lx in [-9.6..-3.4])!
      sParts.push(solidBox(-13.1, 2.3, 4.35, 6.8, 4.6, 0.42, darkFrameHex));
      sParts.push(solidBox(-0.1, 2.3, 4.35, 6.5, 4.6, 0.42, darkFrameHex));
      // Interior dividing rear wall segment leaving open walk-through corridor to VIP Bay (lz in [-2.8..+4.4])
      sParts.push(solidBox(3.1, 2.3, -6.4, 0.65, 4.6, 7.2, darkFrameHex));
      // Glowing open portal neon frame at front glass entrance
      aParts.push(solidBox(-9.65, 2.3, 4.46, 0.16, 4.5, 0.16, primaryNeon));
      aParts.push(solidBox(-3.35, 2.3, 4.46, 0.16, 4.5, 0.16, primaryNeon));
      aParts.push(solidBox(-6.5, 4.58, 4.46, 6.45, 0.16, 0.16, secondaryNeon));
      // Upper 2nd-story mezzanine glass gallery (above y=4.65m so ground floor hall is 100% open!)
      sParts.push(solidBox(-6.7, 7.6, -2.9, 19.8, 5.8, 14.8, darkFrameHex));
      wParts.push(
        windowBox(
          -6.7,
          7.6,
          -2.85,
          20.0,
          5.0,
          14.9,
          isHyper ? '#ffe4e6' : '#e0f2fe',
          3.4
        )
      );
      // Manager Reception Desk inside left rear showroom (Эдуард / Брокер)
      sParts.push(solidBox(-13.6, 0.55, -7.2, 2.8, 1.1, 1.1, '#1e293b'));
      aParts.push(solidBox(-13.6, 1.14, -6.68, 2.7, 0.08, 0.14, primaryNeon));
      sParts.push(solidBox(-13.6, 1.38, -7.2, 0.72, 0.48, 0.08, '#0f172a'));
      aParts.push(solidBox(-13.6, 1.38, -7.14, 0.64, 0.4, 0.04, primaryNeon));
      // Structural glass mullions on mezzanine
      for (const mx of [-16.4, -11.5, -6.7, -1.9, 3.0]) {
        sParts.push(solidBox(mx, 7.6, 4.48, 0.36, 5.8, 0.36, '#334155'));
      }
      // Interior bright gallery ceiling lighting
      aParts.push(solidBox(-6.7, 4.68, -3.0, 14.5, 0.08, 10.5, warmLight));
      // Upper 2nd-story cantilevered roof canopy spanning BOTH the gallery AND the Right VIP Drive-In Bay!
      sParts.push(solidBox(-0.6, 10.85, -2.6, 32.4, 0.95, 15.8, fasciaHex));
      aParts.push(solidBox(-0.6, 11.38, -2.6, 32.7, 0.18, 16.1, primaryNeon));
      aParts.push(solidBox(-0.6, 10.35, 5.32, 32.5, 0.16, 0.24, secondaryNeon));

      // 2 Raised Illuminated Turntable Podiums at front showroom gallery (for 3D exotic cars at localY = 0.56!)
      for (const podX of [-11.4, -2.2]) {
        sParts.push(solidCyl(podX, 0.28, -1.6, 2.75, 2.95, 0.54, 16, '#1e293b'));
        aParts.push(solidCyl(podX, 0.56, -1.6, 2.82, 2.82, 0.05, 16, primaryNeon));
        aParts.push(solidCyl(podX, 4.62, -1.6, 2.4, 2.4, 0.08, 14, warmLight));
      }

      // Outdoor Forecourt Spotlight Podium on Left (lx = -11.8, lz = 12.6) + Tall Dealership Feather Flags!
      sParts.push(solidCyl(-11.8, 0.04, 12.6, 2.85, 3.0, 0.08, 16, '#334155'));
      aParts.push(solidCyl(-11.8, 0.085, 12.6, 2.72, 2.72, 0.03, 16, secondaryNeon));
      for (const fx of [-15.8, -7.8, 15.2]) {
        sParts.push(solidCyl(fx, 2.35, 15.6, 0.05, 0.06, 4.7, 6, '#cbd5e1'));
        aParts.push(solidBox(fx + 0.36, 3.15, 15.6, 0.68, 2.55, 0.06, fx > 0 ? secondaryNeon : primaryNeon));
      }

      // 2. Right Wing Open VIP Drive-In Showroom Bay (lx in [+3.6..+13.8], lz in [-4.5..+9.5] — 100% open to ride in!)
      sParts.push(solidBox(9.2, 5.2, -7.6, 11.8, 10.4, 5.4, darkFrameHex));
      pParts.push(signPanel(8.8, 3.2, -4.82, 9.6, 3.6, bayTile, 0));
      sParts.push(solidBox(14.6, 5.2, -0.4, 1.35, 10.4, 10.2, darkFrameHex));
      aParts.push(solidBox(13.9, 5.0, 4.65, 0.22, 9.6, 0.22, primaryNeon));
      aParts.push(solidBox(3.45, 5.0, 4.65, 0.22, 9.6, 0.22, primaryNeon));

      // Glowing VIP Drive-In Portal Header + Flush Showroom Turntable Ring on Bay Floor (y = 0.04m)
      sParts.push(solidBox(8.8, 5.15, 4.6, 10.8, 1.35, 0.85, fasciaHex));
      pParts.push(signPanel(8.8, 5.15, 5.06, 10.2, 1.18, bayTile, 0));
      aParts.push(solidBox(8.8, 4.44, 4.6, 10.5, 0.12, 0.88, secondaryNeon));
      sParts.push(solidBox(8.8, 0.02, 0.8, 9.8, 0.03, 9.6, '#111827'));
      aParts.push(solidCyl(8.8, 0.042, 1.2, 3.25, 3.25, 0.025, 18, primaryNeon));
      sParts.push(solidCyl(8.8, 0.048, 1.2, 2.92, 2.92, 0.025, 18, '#0f172a'));
      aParts.push(solidBox(8.8, 9.8, 0.8, 7.6, 0.1, 6.8, warmLight));

      pParts.push(signPanel(-6.7, 8.2, 4.56, 18.8, 2.8, roofTile, 0));
      pParts.push(signPanel(-16.68, 4.2, -3.0, 12.6, 3.6, bayTile, -Math.PI / 2));
      addRooftopTrussSign(sParts, pParts, aParts, -1.2, 11.42, 1.2, 24.5, 3.6, roofTile, primaryNeon);
      break;
    }

    case 50: {
      label = 'Школа №1 · Гимназия';
      asphParts.push(forecourtAsphaltPad(-6.5, 0.03, 15.2, 18.0, 10.2, 1));
      // 3-story warm cream & terracotta school main hall + central ceremonial clock-tower projection
      sParts.push(solidBox(0, 6.4, -4.0, 30.2, 12.8, 15.8, '#e7e5e4'));
      wParts.push(windowBox(0, 6.9, -4.0, 30.4, 9.8, 16.0, '#fef08a', 3.4));
      sParts.push(solidBox(0, 1.2, -4.0, 30.6, 2.4, 16.2, '#9a3412'));
      sParts.push(solidBox(0, 13.1, -4.0, 31.0, 0.85, 16.6, '#1d4ed8'));
      // Central entrance projection + 4 classical columns + rooftop illuminated school clock
      sParts.push(solidBox(0, 7.6, 4.4, 9.6, 15.2, 2.4, '#f5f5f4'));
      for (const cx of [-3.6, -1.2, 1.2, 3.6]) {
        sParts.push(solidCyl(cx, 2.6, 6.2, 0.28, 0.32, 5.2, 10, '#f8fafc'));
      }
      sParts.push(solidBox(0, 5.4, 6.2, 8.8, 0.55, 2.4, '#1e3a8a'));
      sParts.push(solidBox(0, 0.18, 6.8, 8.2, 0.34, 2.6, '#78716c'));
      sParts.push(solidBox(0, 0.09, 8.35, 8.6, 0.18, 0.55, '#94a3b8')); // front school step riser
      addCommercialLobbyEntrance(sParts, aParts, 0, 5.4, 5.0, 3.2, 2.0, '#1e3a8a', neonAmber);
      aParts.push(solidCyl(0, 13.4, 5.65, 1.25, 1.25, 0.14, 16, warmLight, Math.PI / 2, 0));
      sParts.push(solidBox(0, 13.55, 5.74, 0.12, 0.78, 0.08, '#0f172a'));
      sParts.push(solidBox(0.32, 13.4, 5.74, 0.65, 0.12, 0.08, '#0f172a'));
      pParts.push(signPanel(0, 8.8, 5.66, 8.8, 2.1, 60, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 15.35, 4.4, 19.5, 3.1, 60, neonAmber);
      // Fenced School Sports Yard on right side (lz = 11.8, lx = 9.2) with mini basketball hoop
      sParts.push(solidBox(9.2, 0.035, 12.2, 11.6, 0.05, 8.6, '#b45309'));
      aParts.push(solidBox(9.2, 0.065, 12.2, 9.6, 0.02, 6.8, warmLight));
      sParts.push(solidCyl(14.2, 1.85, 12.2, 0.09, 0.11, 3.7, 8, '#cbd5e1'));
      sParts.push(solidBox(13.85, 3.2, 12.2, 0.1, 0.85, 1.25, '#f8fafc'));
      aParts.push(solidCyl(13.55, 2.95, 12.2, 0.24, 0.24, 0.05, 10, neonCoral));
      break;
    }

    case 51: {
      label = 'Детский сад «Солнышко»';
      // Cheerful 2-story pastel-apricot, mint & sunny-yellow Kindergarten with 2 outdoor covered play verandas!
      sParts.push(solidBox(0, 4.2, -4.2, 27.6, 8.4, 14.2, '#fed7aa'));
      wParts.push(windowBox(0, 4.6, -4.2, 27.8, 6.2, 14.4, '#fef3c7', 3.4));
      sParts.push(solidBox(-9.2, 8.8, -4.2, 9.2, 0.9, 14.8, '#f97316'));
      sParts.push(solidBox(0, 9.1, -4.2, 9.6, 1.3, 15.0, '#eab308'));
      sParts.push(solidBox(9.2, 8.8, -4.2, 9.2, 0.9, 14.8, '#10b981'));
      // Sunny central entrance canopy + sign
      sParts.push(solidBox(0, 3.4, 4.1, 6.8, 0.36, 2.6, '#ea580c'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 3.6, 4.4, 2.8, 1.8, '#ea580c', neonAmber);
      aParts.push(solidCyl(0, 7.2, 3.05, 1.1, 1.1, 0.14, 16, neonAmber, Math.PI / 2, 0));
      pParts.push(signPanel(0, 5.2, 2.98, 12.6, 2.4, 61, 0));
      // 2 Covered Outdoor Play Verandas (беседки) + colorful mini slide & sandbox in fenced play yard!
      for (const [vx, roofCol] of [
        [-10.4, '#0284c7'],
        [10.4, '#e11d48'],
      ] as const) {
        sParts.push(solidBox(vx, 0.06, 10.6, 6.2, 0.1, 4.8, '#d97706'));
        sParts.push(solidBox(vx, 1.45, 8.3, 6.0, 2.7, 0.18, '#fde68a'));
        sParts.push(solidCyl(vx - 2.6, 1.4, 12.7, 0.09, 0.09, 2.8, 6, '#f8fafc'));
        sParts.push(solidCyl(vx + 2.6, 1.4, 12.7, 0.09, 0.09, 2.8, 6, '#f8fafc'));
        sParts.push(solidBox(vx, 2.85, 10.6, 6.6, 0.28, 5.2, roofCol));
      }
      // Central mini sandbox & bright slide + low painted perimeter safety fence (with wide open gate at X=0!)
      sParts.push(solidBox(-2.8, 0.18, 10.4, 2.8, 0.32, 2.8, '#facc15'));
      sParts.push(solidBox(2.8, 0.95, 10.4, 1.4, 1.8, 2.4, '#ec4899'));
      sParts.push(solidBox(-9.5, 0.55, 15.2, 11.2, 0.95, 0.22, '#38bdf8'));
      sParts.push(solidBox(9.5, 0.55, 15.2, 11.2, 0.95, 0.22, '#4ade80'));
      break;
    }

    case 52: {
      label = 'Государственный Университет';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 17.5, 32.0, 10.5, 1));
      // Monumental 4-story neoclassical limestone & sapphire-glass University Campus Main Hall!
      sParts.push(solidBox(0, 9.2, -4.2, 32.4, 18.4, 17.4, '#d6d3d1'));
      wParts.push(windowBox(0, 9.6, -4.2, 32.6, 14.8, 17.6, '#bae6fd', 3.8));
      sParts.push(solidBox(0, 18.8, -4.2, 33.2, 1.1, 18.2, '#78716c'));
      sParts.push(solidBox(0, 20.6, -4.2, 16.4, 2.6, 12.4, '#1e3a8a'));
      // 6-Column Grand Classical Portico + Pediment + Wide Ceremonial Granite Steps
      sParts.push(solidBox(0, 0.32, 6.8, 19.6, 0.62, 4.8, '#a8a29e'));
      sParts.push(solidBox(0, 0.22, 9.55, 20.2, 0.44, 0.95, '#cbd5e1'));
      sParts.push(solidBox(0, 0.11, 10.45, 20.8, 0.22, 0.95, '#e2e8f0'));
      for (const cx of [-8.0, -4.8, -1.6, 1.6, 4.8, 8.0]) {
        sParts.push(solidCyl(cx, 5.8, 7.8, 0.42, 0.48, 10.4, 12, '#f8fafc'));
      }
      sParts.push(solidBox(0, 11.4, 6.4, 20.2, 1.35, 4.2, '#e7e5e4'));
      sParts.push(solidBox(0, 12.6, 6.6, 14.6, 1.2, 3.8, '#d6d3d1'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 6.4, 5.6, 3.8, 2.2, '#1e3a8a', neonCyan);
      aParts.push(solidBox(0, 10.65, 7.8, 18.4, 0.12, 0.25, warmLight));
      pParts.push(signPanel(0, 11.4, 8.56, 16.8, 1.18, 62, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 22.0, -1.2, 22.5, 3.4, 62, neonCyan);
      break;
    }

    case 53: {
      label = 'Парк аттракционов «Луна-Парк»';
      // Wide Festive Plaza & VIP Drive-In Promenade (central lane lx in [-5.6..+5.6], lz in [6.5..19.5] 100% open!)
      asphParts.push(forecourtAsphaltPad(0, 0.03, 13.5, 34.0, 16.0, 2));

      // 1. Illuminated Entrance Arch «ЛУНА-ПАРК» spanning the open VIP entry promenade (y = 5.4m clearance!)
      sParts.push(solidCyl(-5.8, 2.75, 15.6, 0.34, 0.42, 5.5, 10, '#be185d'));
      sParts.push(solidCyl(5.8, 2.75, 15.6, 0.34, 0.42, 5.5, 10, '#be185d'));
      aParts.push(solidCyl(-5.8, 2.75, 15.6, 0.44, 0.44, 0.16, 10, neonAmber));
      aParts.push(solidCyl(5.8, 2.75, 15.6, 0.44, 0.44, 0.16, 10, neonAmber));
      sParts.push(solidBox(0, 5.85, 15.6, 13.2, 1.55, 0.95, '#4c1d95'));
      pParts.push(signPanel(0, 5.85, 16.12, 12.2, 1.32, 63, 0));
      pParts.push(signPanel(0, 5.85, 15.08, 12.2, 1.32, 63, Math.PI));
      aParts.push(solidBox(0, 6.72, 15.6, 13.5, 0.2, 1.05, neonMagenta));

      // 2. Rear-Left: Structural Steel Stanchions & Boarding Deck for the Live Rotating 3D Ferris Wheel (-9.6, 10.6, -5.8)!
      sParts.push(solidBox(-9.6, 0.28, -5.8, 8.8, 0.54, 5.6, '#1e293b'));
      aParts.push(solidBox(-9.6, 0.58, -3.1, 7.6, 0.08, 0.24, neonCyan));
      for (const zOff of [-1.65, 1.65]) {
        sParts.push(solidCyl(-12.2, 5.4, -5.8 + zOff, 0.22, 0.32, 10.8, 8, '#f8fafc', 0, -0.24));
        sParts.push(solidCyl(-7.0, 5.4, -5.8 + zOff, 0.22, 0.32, 10.8, 8, '#f8fafc', 0, 0.24));
      }
      aParts.push(solidCyl(-9.6, 10.6, -5.8, 0.72, 0.72, 3.8, 12, neonAmber, Math.PI / 2, 0));

      // 3. Front-Left: Classic Tiered Plinth & Conical Striped Canopy Spire for the Live Spinning 3D Carousel (-10.4, 0, 8.2)!
      sParts.push(solidCyl(-10.4, 0.21, 8.2, 4.35, 4.65, 0.42, 20, '#7c2d12'));
      aParts.push(solidCyl(-10.4, 0.43, 8.2, 4.4, 4.4, 0.05, 20, neonAmber));
      sParts.push(solidCyl(-10.4, 2.6, 8.2, 0.42, 0.48, 4.4, 12, '#fde047'));
      sParts.push(solidCyl(-10.4, 4.85, 8.2, 4.55, 4.55, 0.36, 20, '#db2777'));
      aParts.push(solidCyl(-10.4, 4.65, 8.2, 4.62, 4.62, 0.1, 20, warmLight));
      sParts.push(solidCyl(-10.4, 5.85, 8.2, 0.08, 4.55, 1.75, 20, '#f43f5e'));
      aParts.push(solidCyl(-10.4, 6.85, 8.2, 0.28, 0.28, 0.45, 10, neonAmber));

      // 4. Rear-Right: Covered Neon 3D Автодром (Bumper Cars Pavilion at lx = 8.6, lz = -3.8, 13.6m x 11.6m)!
      sParts.push(solidBox(8.6, 0.18, -3.8, 13.8, 0.34, 11.8, '#0f172a'));
      aParts.push(solidBox(8.6, 0.38, 1.98, 13.6, 0.26, 0.28, neonCyan));
      aParts.push(solidBox(8.6, 0.38, -9.58, 13.6, 0.26, 0.28, neonMagenta));
      aParts.push(solidBox(1.82, 0.38, -3.8, 0.28, 0.26, 11.6, neonCyan));
      aParts.push(solidBox(15.38, 0.38, -3.8, 0.28, 0.26, 11.6, neonMagenta));
      for (const px of [2.1, 15.1]) {
        for (const pz of [-9.2, 1.6]) {
          sParts.push(solidCyl(px, 2.35, pz, 0.18, 0.22, 4.4, 8, '#334155'));
        }
      }
      sParts.push(solidBox(8.6, 4.65, -3.8, 14.4, 0.58, 12.4, '#312e81'));
      aParts.push(solidBox(8.6, 4.32, -3.8, 12.6, 0.08, 10.6, warmLight));
      pParts.push(signPanel(8.6, 4.65, 2.46, 11.8, 0.95, 64, 0));

      // 5. Front-Right: Pastel Pink & Sky-Blue «Сладкая вата» Cotton Candy Kiosk (lx = 10.8, lz = 10.6)!
      sParts.push(solidBox(10.8, 1.15, 10.6, 3.6, 2.25, 2.6, '#fbcfe8'));
      sParts.push(solidBox(10.8, 2.48, 10.6, 4.1, 0.38, 3.1, '#ec4899'));
      aParts.push(solidBox(10.8, 2.72, 10.6, 4.2, 0.12, 3.2, neonCyan));
      aParts.push(solidCyl(10.1, 1.32, 11.95, 0.38, 0.32, 0.24, 12, neonMagenta));
      pParts.push(signPanel(10.8, 2.48, 12.19, 3.6, 0.65, 64, 0));
      break;
    }

    case 54: {
      label = 'Казино «Royal Fortune»';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 16.5, 33.0, 13.5, 1));
      // Opulent Onyx-Marble, Ruby-Velvet & 24k-Gold Casino Palace + VIP Porte-Cochère!
      sParts.push(solidBox(0, 7.6, -3.2, 31.6, 15.2, 18.8, '#14090d'));
      wParts.push(windowBox(0, 8.8, -3.2, 31.8, 10.4, 19.0, '#fde68a', 4.0));
      sParts.push(solidBox(0, 15.6, -3.2, 32.6, 1.2, 19.8, '#78350f'));
      aParts.push(solidBox(0, 16.32, -3.2, 32.9, 0.24, 20.1, neonAmber));
      for (const mx of [-13.5, -8.5, 8.5, 13.5]) {
        aParts.push(solidBox(mx, 7.6, 6.28, 0.24, 13.8, 0.18, neonAmber));
      }
      // Grand Golden VIP Porte-Cochère Canopy (clear height y = 4.8m for player drive-through bonus!)
      sParts.push(solidBox(0, 5.05, 10.6, 15.4, 0.85, 8.4, '#7f1d1d'));
      aParts.push(solidBox(0, 5.54, 14.85, 15.7, 0.22, 0.26, neonAmber));
      aParts.push(solidBox(0, 4.58, 10.6, 12.8, 0.1, 6.4, warmLight));
      sParts.push(solidCyl(-6.8, 2.45, 14.2, 0.32, 0.38, 4.9, 10, '#eab308'));
      sParts.push(solidCyl(6.8, 2.45, 14.2, 0.32, 0.38, 4.9, 10, '#eab308'));
      sParts.push(solidBox(0, 0.05, 11.8, 6.4, 0.07, 9.2, '#991b1b')); // casino VIP red carpet
      addCommercialLobbyEntrance(sParts, aParts, 0, 8.4, 5.8, 3.8, 2.4, '#7f1d1d', neonAmber);
      pParts.push(signPanel(0, 5.05, 14.88, 14.2, 0.92, 65, 0));
      pParts.push(signPanel(-10.8, 3.8, 6.28, 7.2, 4.8, 65, 0));
      pParts.push(signPanel(10.8, 3.8, 6.28, 7.2, 4.8, 65, 0));
      // Rooftop Golden Roulette Wheel Emblem & Truss Marquee
      sParts.push(solidCyl(0, 18.8, 4.2, 2.8, 2.8, 0.42, 20, '#b91c1c', Math.PI / 2, 0));
      aParts.push(solidCyl(0, 18.8, 4.45, 2.95, 2.95, 0.12, 20, neonAmber, Math.PI / 2, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 16.45, -1.6, 24.5, 3.8, 65, neonAmber);
      break;
    }

    case 55:
    default: {
      label = 'Компьютерный клуб «Cyber Arena 24/7»';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 15.8, 31.6, 12.5, 2));
      // Sleek Obsidian-Carbon & Electric Cyan/Magenta 24/7 Esports Club with Visible RGB PC Rows!
      sParts.push(solidBox(0, 6.2, -3.4, 30.2, 12.4, 17.6, '#090d1a'));
      sParts.push(solidBox(0, 9.4, 5.6, 30.2, 6.0, 2.4, '#111827'));
      sParts.push(solidBox(-13.8, 3.2, 5.6, 2.6, 6.4, 2.4, '#111827'));
      sParts.push(solidBox(13.8, 3.2, 5.6, 2.6, 6.4, 2.4, '#111827'));
      // Recessed Esports Bootcamp Hall behind panoramic front window: 8 Glowing Curved RGB Monitors & Gaming Chairs!
      sParts.push(solidBox(0, 0.12, 5.4, 24.6, 0.2, 2.6, '#1e1b4b'));
      aParts.push(solidBox(0, 5.85, 5.4, 23.2, 0.1, 1.4, neonMagenta));
      for (let m = 0; m < 8; m++) {
        const mx = -10.5 + m * 3.0;
        const monCol = m % 2 === 0 ? neonCyan : neonMagenta;
        // Desk + glowing curved monitor + RGB tower case + gaming chair backrest
        sParts.push(solidBox(mx, 0.78, 5.1, 2.1, 0.08, 0.9, '#1e293b'));
        aParts.push(solidBox(mx, 1.18, 4.92, 1.15, 0.56, 0.06, monCol));
        aParts.push(solidBox(mx + 0.75, 1.06, 5.05, 0.22, 0.46, 0.42, m % 2 === 0 ? neonMagenta : neonEmerald));
        sParts.push(solidBox(mx, 0.88, 5.88, 0.66, 1.15, 0.18, m % 2 === 0 ? '#db2777' : '#0284c7'));
      }
      // Cyber Portal Canopy over open VIP Drive-In Zone
      sParts.push(solidBox(0, 4.85, 9.8, 14.4, 0.72, 6.2, '#1e1b4b'));
      aParts.push(solidBox(0, 5.26, 12.95, 14.6, 0.18, 0.24, neonCyan));
      aParts.push(solidBox(0, 4.44, 12.95, 14.6, 0.14, 0.22, neonMagenta));
      addCommercialLobbyEntrance(sParts, aParts, 0, 7.8, 5.4, 3.4, 2.2, '#1e1b4b', neonCyan);
      pParts.push(signPanel(0, 8.8, 6.86, 22.8, 2.6, 66, 0));
      pParts.push(signPanel(-15.18, 4.8, -3.4, 12.4, 3.4, 66, -Math.PI / 2));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 12.55, 0.4, 23.2, 3.5, 66, neonCyan);
      break;
    }

    case 56: {
      label = 'Кафедральный собор святителя Николая';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 16.0, 32.0, 13.5, 3));
      // Traditional White-Stone Russian Orthodox Cathedral with 5 Golden Onion Domes, Belfry & Bell Ringer!
      sParts.push(solidBox(0, 8.5, -2.0, 24.0, 17.0, 22.0, '#f8fafc'));
      sParts.push(solidBox(0, 12.0, -2.0, 25.2, 1.2, 23.2, '#e2e8f0')); // architectural zakomary cornice
      // East Apse Vaults
      sParts.push(solidCyl(0, 7.5, -13.0, 4.2, 4.2, 15.0, 16, '#f8fafc', Math.PI / 2, 0));
      sParts.push(solidSphere(0, 15.0, -13.0, 4.2, 2.8, 4.2, '#f8fafc'));
      // Narrow Arched Windows with Warm Liturgical Amber Glow
      wParts.push(windowBox(-8.0, 8.5, -2.0, 1.2, 7.2, 22.4, '#fef08a', 4.0));
      wParts.push(windowBox(8.0, 8.5, -2.0, 1.2, 7.2, 22.4, '#fef08a', 4.0));

      // Multi-tier Bell Tower (Колокольня) with Belfry Deck & Bronze Bells at Z = 8.5
      sParts.push(solidBox(0, 11.0, 8.5, 9.6, 22.0, 8.6, '#f8fafc'));
      sParts.push(solidBox(0, 24.0, 8.5, 8.4, 5.0, 7.4, '#e2e8f0'));
      // 3 Bronze Bells in Belfry Deck
      sParts.push(solidCyl(0, 24.2, 8.5, 0.35, 0.72, 1.35, 12, '#b45309')); // large central bell
      sParts.push(solidCyl(-2.2, 24.5, 8.5, 0.22, 0.45, 0.9, 10, '#b45309')); // side bell
      sParts.push(solidCyl(2.2, 24.5, 8.5, 0.22, 0.45, 0.9, 10, '#b45309')); // side bell
      // Bell Ringer Figure (Звонарь) on the upper belfry deck with bell ropes
      sParts.push(solidBox(0, 22.3, 7.6, 0.45, 1.35, 0.45, '#1e293b'));
      sParts.push(solidSphere(0, 23.2, 7.6, 0.22, 0.26, 0.22, '#e8bc9e'));
      // Bell Tower Spire & Gilded Cross
      sParts.push(solidCyl(0, 28.5, 8.5, 0.1, 4.4, 5.2, 4, '#0f766e', 0, 0, Math.PI / 4));
      sParts.push(solidSphere(0, 31.8, 8.5, 0.85, 0.95, 0.85, '#f59e0b'));
      sParts.push(solidCyl(0, 32.8, 8.5, 0.05, 0.65, 1.2, 12, '#f59e0b'));
      aParts.push(solidBox(0, 33.8, 8.5, 0.12, 1.2, 0.12, neonAmber));
      aParts.push(solidBox(0, 34.0, 8.5, 0.75, 0.12, 0.12, neonAmber));

      // 5 Gilded Golden Onion Domes on Cathedral Main Roof:
      // 1. Grand Central Gilded Golden Onion Dome (28m high!)
      sParts.push(solidCyl(0, 19.5, -2.0, 3.8, 4.0, 5.5, 18, '#f8fafc')); // drum
      sParts.push(solidCyl(0, 21.8, -2.0, 4.2, 4.2, 0.45, 18, '#e2e8f0'));
      sParts.push(solidSphere(0, 23.5, -2.0, 4.6, 3.8, 4.6, '#f59e0b')); // golden bulb
      sParts.push(solidCyl(0, 26.2, -2.0, 0.1, 3.6, 3.2, 18, '#facc15')); // pointed spire
      aParts.push(solidBox(0, 28.4, -2.0, 0.18, 1.8, 0.18, neonAmber)); // grand golden cross
      aParts.push(solidBox(0, 28.8, -2.0, 1.2, 0.14, 0.18, neonAmber));
      aParts.push(solidBox(0, 27.9, -2.0, 0.7, 0.1, 0.18, neonAmber)); // slanted bar

      // 2-5. 4 Corner Golden Onion Domes with Gilded Crosses
      const cornerDomes: [number, number][] = [
        [-7.5, -9.5],
        [7.5, -9.5],
        [-7.5, 5.5],
        [7.5, 5.5],
      ];
      for (const [cx, cz] of cornerDomes) {
        sParts.push(solidCyl(cx, 19.0, cz, 2.1, 2.2, 4.2, 12, '#f8fafc'));
        sParts.push(solidCyl(cx, 20.8, cz, 2.3, 2.3, 0.35, 12, '#e2e8f0'));
        sParts.push(solidSphere(cx, 21.8, cz, 2.6, 2.2, 2.6, '#f59e0b')); // golden dome
        sParts.push(solidCyl(cx, 23.4, cz, 0.08, 2.0, 1.9, 12, '#facc15'));
        aParts.push(solidBox(cx, 24.8, cz, 0.12, 1.1, 0.12, neonAmber));
        aParts.push(solidBox(cx, 25.0, cz, 0.65, 0.1, 0.12, neonAmber));
        aParts.push(solidBox(cx, 24.4, cz, 0.4, 0.08, 0.12, neonAmber));
      }

      // Arched Entrance Portal with Icon Lightbox & Warm Lantern Sconces
      sParts.push(solidBox(0, 3.5, 12.8, 6.2, 7.0, 1.8, '#e2e8f0'));
      sParts.push(solidCyl(0, 7.0, 12.8, 3.1, 3.1, 1.8, 16, '#e2e8f0', Math.PI / 2, 0));
      pParts.push(signPanel(0, 7.2, 13.72, 4.5, 3.4, 68, 0));
      aParts.push(solidSphere(-3.4, 3.8, 13.6, 0.22, 0.26, 0.22, warmLight));
      aParts.push(solidSphere(3.4, 3.8, 13.6, 0.22, 0.26, 0.22, warmLight));
      aParts.push(solidSphere(0, 8.8, 13.78, 0.22, 0.22, 0.22, warmLight)); // icon lampada

      // Grand Granite Papert (4 tiers of entrance stairs leading to the Portal)
      sParts.push(solidBox(0, 0.25, 16.5, 15.0, 0.25, 2.0, '#94a3b8'));
      sParts.push(solidBox(0, 0.50, 15.5, 13.6, 0.25, 2.0, '#94a3b8'));
      sParts.push(solidBox(0, 0.75, 14.5, 12.2, 0.25, 2.0, '#64748b'));
      sParts.push(solidBox(0, 1.05, 13.3, 10.8, 0.35, 2.4, '#475569')); // top landing
      // Side parapets with carved finials
      sParts.push(solidBox(-6.0, 0.85, 15.0, 0.45, 1.4, 4.8, '#cbd5e1'));
      sParts.push(solidBox(6.0, 0.85, 15.0, 0.45, 1.4, 4.8, '#cbd5e1'));
      sParts.push(solidSphere(-6.0, 1.65, 17.2, 0.28, 0.28, 0.28, '#f8fafc'));
      sParts.push(solidSphere(6.0, 1.65, 17.2, 0.28, 0.28, 0.28, '#f8fafc'));

      // Priests & Clergy on top landing (X = -1.2 and X = +1.2 at Z = 13.0, Y = 1.05)
      // Priest 1 (Иерей в черной рясе с золотым наперсным крестом и благословляющей десницей)
      sParts.push(solidCyl(-1.2, 1.95, 13.0, 0.26, 0.42, 1.45, 10, '#090d16')); // robe
      sParts.push(solidBox(-1.58, 2.12, 13.0, 0.2, 0.52, 0.24, '#090d16')); // sleeves
      sParts.push(solidBox(-0.82, 2.22, 13.05, 0.2, 0.52, 0.24, '#090d16'));
      sParts.push(solidBox(-0.82, 1.92, 13.05, 0.22, 0.06, 0.26, '#d97706')); // gold trim
      aParts.push(solidBox(-1.2, 2.2, 13.25, 0.04, 0.26, 0.04, '#fbbf24')); // cross
      aParts.push(solidBox(-1.2, 2.27, 13.25, 0.16, 0.04, 0.04, '#fbbf24'));
      sParts.push(solidSphere(-1.2, 2.78, 13.0, 0.16, 0.2, 0.17, '#fcd34d')); // face
      sParts.push(solidBox(-1.2, 2.65, 13.12, 0.18, 0.24, 0.12, '#cbd5e1')); // beard
      sParts.push(solidCyl(-1.2, 3.0, 13.0, 0.19, 0.17, 0.22, 10, '#090d16')); // kamilavka
      sParts.push(solidBox(-0.8, 2.45, 13.22, 0.08, 0.14, 0.08, '#fcd34d')); // blessing hand

      // Priest 2 (Диакон в темно-синей шелковой рясе с Евангелием)
      sParts.push(solidCyl(1.2, 1.95, 13.0, 0.25, 0.4, 1.45, 10, '#1e1b4b'));
      sParts.push(solidBox(0.85, 2.12, 13.05, 0.2, 0.48, 0.24, '#1e1b4b'));
      sParts.push(solidBox(1.55, 2.12, 13.05, 0.2, 0.48, 0.24, '#1e1b4b'));
      aParts.push(solidBox(1.2, 2.18, 13.24, 0.04, 0.24, 0.04, '#fbbf24'));
      aParts.push(solidBox(1.2, 2.24, 13.24, 0.15, 0.04, 0.04, '#fbbf24'));
      sParts.push(solidBox(1.2, 2.02, 13.32, 0.3, 0.38, 0.1, '#991b1b')); // gospel book
      aParts.push(solidBox(1.2, 2.02, 13.38, 0.2, 0.26, 0.02, '#fbbf24'));
      sParts.push(solidSphere(1.2, 2.76, 13.0, 0.16, 0.19, 0.16, '#fed7aa'));
      sParts.push(solidBox(1.2, 2.62, 13.11, 0.16, 0.22, 0.1, '#475569'));
      sParts.push(solidCyl(1.2, 2.98, 13.0, 0.18, 0.16, 0.2, 10, '#1e1b4b'));

      // Faithful Parishioners on stairs (3–4 figures)
      // Parishioner 1 (Elderly woman in white shawl & indigo coat)
      sParts.push(solidSphere(-2.8, 2.18, 14.5, 0.19, 0.22, 0.21, '#f8fafc'));
      sParts.push(solidCyl(-2.8, 1.42, 14.5, 0.24, 0.36, 1.25, 8, '#1e293b'));
      sParts.push(solidBox(-3.15, 1.18, 14.5, 0.12, 0.22, 0.18, '#475569'));
      // Parishioner 2 (Man in black overcoat & scarf)
      sParts.push(solidBox(2.6, 1.52, 14.6, 0.48, 1.25, 0.32, '#0f172a'));
      sParts.push(solidBox(2.6, 2.08, 14.65, 0.38, 0.18, 0.16, '#991b1b'));
      sParts.push(solidSphere(2.6, 2.38, 14.6, 0.16, 0.18, 0.16, '#fed7aa'));
      // Parishioner 3 with child on bottom landing
      sParts.push(solidCyl(-4.5, 0.98, 15.8, 0.22, 0.34, 1.25, 8, '#064e3b'));
      sParts.push(solidSphere(-4.5, 1.74, 15.8, 0.18, 0.2, 0.19, '#fef3c7'));
      sParts.push(solidCyl(-3.85, 0.60, 15.8, 0.16, 0.24, 0.75, 8, '#a21caf'));
      sParts.push(solidSphere(-3.85, 1.06, 15.8, 0.13, 0.15, 0.14, '#fbcfe8'));
      // Parishioner 4 with walking cane
      sParts.push(solidCyl(4.2, 0.95, 16.0, 0.24, 0.35, 1.25, 8, '#475569'));
      sParts.push(solidSphere(4.2, 1.7, 16.0, 0.16, 0.18, 0.16, '#fed7aa'));
      sParts.push(solidCyl(4.55, 0.55, 16.1, 0.02, 0.02, 0.95, 6, '#78350f'));

      // Upward Golden Architectural Spotlights (Ночная золотая подсветка фасада)
      aParts.push(solidSphere(-11.5, 0.45, 14.5, 0.35, 0.25, 0.35, warmLight));
      aParts.push(solidSphere(11.5, 0.45, 14.5, 0.35, 0.25, 0.35, warmLight));
      aParts.push(solidSphere(-4.8, 0.45, 16.8, 0.28, 0.2, 0.28, warmLight));
      aParts.push(solidSphere(4.8, 0.45, 16.8, 0.28, 0.2, 0.28, warmLight));
      sParts.push(solidBox(-11.5, 0.2, 14.5, 0.6, 0.35, 0.6, '#334155'));
      sParts.push(solidBox(11.5, 0.2, 14.5, 0.6, 0.35, 0.6, '#334155'));
      sParts.push(solidBox(-4.8, 0.2, 16.8, 0.5, 0.35, 0.5, '#334155'));
      sParts.push(solidBox(4.8, 0.2, 16.8, 0.5, 0.35, 0.5, '#334155'));

      // Wrought Iron Fence, Gate & Park Lanterns
      sParts.push(solidBox(-15.5, 1.2, 17.5, 0.7, 2.4, 0.7, '#f8fafc'));
      sParts.push(solidCyl(-15.5, 2.6, 17.5, 0.05, 0.45, 0.45, 4, '#f59e0b', 0, 0, Math.PI / 4));
      sParts.push(solidBox(15.5, 1.2, 17.5, 0.7, 2.4, 0.7, '#f8fafc'));
      sParts.push(solidCyl(15.5, 2.6, 17.5, 0.05, 0.45, 0.45, 4, '#f59e0b', 0, 0, Math.PI / 4));
      sParts.push(solidBox(-8.0, 1.2, 17.5, 0.65, 2.4, 0.65, '#f8fafc'));
      sParts.push(solidBox(8.0, 1.2, 17.5, 0.65, 2.4, 0.65, '#f8fafc'));
      sParts.push(solidBox(-11.75, 1.0, 17.5, 6.8, 1.6, 0.08, '#1e293b'));
      sParts.push(solidBox(11.75, 1.0, 17.5, 6.8, 1.6, 0.08, '#1e293b'));
      sParts.push(solidCyl(-7.9, 2.6, 17.5, 0.06, 0.06, 0.45, 6, '#1e293b'));
      aParts.push(solidSphere(-7.9, 2.9, 17.5, 0.2, 0.25, 0.2, warmLight));
      sParts.push(solidCyl(7.9, 2.6, 17.5, 0.06, 0.06, 0.45, 6, '#1e293b'));
      aParts.push(solidSphere(7.9, 2.9, 17.5, 0.2, 0.25, 0.2, warmLight));

      // Landscaped Church Park: Russian Birch Trees, Gravel Paths & Park Benches
      const chRng = mulberry32(777);
      appendTree3D(sParts, -12.5, 12.0, 'birch', 1.05, chRng, true);
      appendTree3D(sParts, 12.5, 12.0, 'birch', 1.08, chRng, true);
      appendTree3D(sParts, -12.5, -4.0, 'birch', 0.96, chRng, true);
      appendTree3D(sParts, 12.5, -4.0, 'birch', 0.98, chRng, true);
      sParts.push(solidBox(-8.5, 0.45, 12.0, 2.4, 0.48, 0.8, '#78350f'));
      sParts.push(solidBox(8.5, 0.45, 12.0, 2.4, 0.48, 0.8, '#78350f'));
      break;
    }

    case 57: {
      label = 'Частный сектор · Коттедж с пирамидальной крышей';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 16.5, 33.0, 13.5, 0));
      // Cozy 1-Story Private Cottage with 4-Slope Pyramidal Roof, Chimney, Garden & Picket Fence!
      sParts.push(solidBox(-2.5, 3.0, -1.5, 14.2, 6.0, 12.8, '#fef3c7')); // ivory stucco cottage
      wParts.push(windowBox(-2.5, 3.5, -1.5, 14.4, 3.8, 13.0, '#fef08a', 3.5));
      // 4-Slope Pyramidal Hipped Roof (Terracotta Tiles)
      sParts.push(solidBox(-2.5, 6.1, -1.5, 15.6, 0.4, 14.2, '#78350f')); // dark timber overhanging eaves
      sParts.push(solidCyl(-2.5, 8.6, -1.5, 0.15, 11.2, 5.0, 4, '#991b1b', 0, 0, Math.PI / 4)); // terracotta pyramid
      // Red Brick Chimney with Copper Cap
      sParts.push(solidBox(2.2, 9.4, -3.8, 1.05, 3.8, 1.05, '#b91c1c'));
      sParts.push(solidBox(2.2, 11.4, -3.8, 1.3, 0.25, 1.3, '#78350f'));

      // Carved Wooden Front Porch with 3 Progressive Steps & Canopy
      sParts.push(solidBox(-2.5, 0.4, 5.8, 3.8, 0.8, 2.6, '#78350f'));
      sParts.push(solidBox(-2.5, 0.30, 7.30, 2.9, 0.60, 0.44, '#92400e'));
      sParts.push(solidBox(-2.5, 0.20, 7.72, 2.9, 0.40, 0.44, '#78350f'));
      sParts.push(solidBox(-2.5, 0.10, 8.14, 2.9, 0.20, 0.44, '#92400e'));
      sParts.push(solidBox(-2.5, 3.2, 6.6, 4.0, 0.35, 1.8, '#991b1b'));
      sParts.push(solidCyl(-4.1, 1.7, 6.6, 0.08, 0.1, 2.6, 8, '#78350f'));
      sParts.push(solidCyl(-0.9, 1.7, 6.6, 0.08, 0.1, 2.6, 8, '#78350f'));
      aParts.push(solidSphere(-2.5, 2.9, 6.4, 0.18, 0.22, 0.18, warmLight)); // warm porch lantern
      pParts.push(signPanel(-2.5, 2.4, 5.05, 1.8, 0.9, 72, 0));

      // White Wooden Picket Fence along Street Boundary with Open Gate
      for (let fx = -15.5; fx <= 15.5; fx += 0.85) {
        if (fx > -4.5 && fx < 0.5) continue; // open gate path to front porch
        if (fx > 6.0 && fx < 11.5) continue; // open driveway to parking spot
        sParts.push(solidBox(fx, 0.65, 13.2, 0.12, 1.3, 0.06, '#f8fafc'));
        sParts.push(solidCyl(fx, 1.35, 13.2, 0.01, 0.07, 0.16, 4, '#f8fafc', 0, 0, Math.PI / 4));
      }
      sParts.push(solidBox(-8.0, 0.65, 13.2, 7.2, 0.08, 0.04, '#cbd5e1')); // fence crossrail
      sParts.push(solidBox(3.5, 0.65, 13.2, 3.2, 0.08, 0.04, '#cbd5e1'));
      sParts.push(solidBox(13.5, 0.65, 13.2, 4.2, 0.08, 0.04, '#cbd5e1'));

      // Private Front Garden with Birch Trees, Blooming Shrubs, Bench & Mailbox
      const cotRng = mulberry32(577);
      appendTree3D(sParts, -10.5, 7.5, 'birch', 1.05, cotRng, true);
      appendTree3D(sParts, 8.5, 0.5, 'maple', 0.92, cotRng, true);
      sParts.push(solidBox(-9.5, 0.42, 3.5, 2.2, 0.45, 0.7, '#78350f')); // garden bench under tree
      sParts.push(solidCyl(-4.2, 0.95, 13.1, 0.06, 0.06, 0.9, 8, '#78350f')); // mailbox post
      sParts.push(solidBox(-4.2, 1.35, 13.1, 0.35, 0.28, 0.45, '#1e293b')); // mailbox
      break;
    }

    case 58: {
      label = 'Частный сектор · Двухэтажный дом с мансардой';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 16.5, 33.0, 13.5, 0));
      // 2-Story Rural/Suburban Country House with Triangular Gable Roof, Dormers & Attached Garage!
      sParts.push(solidBox(-3.6, 4.8, -2.0, 13.5, 9.6, 13.0, '#e2e8f0')); // light slate facade
      wParts.push(windowBox(-3.6, 5.0, -2.0, 13.7, 7.8, 13.2, '#fef08a', 3.8));
      // Triangular Gable Roof in Dark Slate
      sParts.push(solidBox(-3.6, 9.8, -2.0, 14.8, 0.4, 14.2, '#1e293b'));
      sParts.push(solidCyl(-3.6, 12.2, -2.0, 0.2, 10.8, 5.2, 4, '#1e293b', 0, 0, Math.PI / 4));
      // 2 Attic Dormer Windows (Кукушки) on Front Roof
      for (const dmx of [-6.8, -0.4]) {
        sParts.push(solidBox(dmx, 11.5, 2.4, 2.2, 2.2, 2.2, '#e2e8f0'));
        sParts.push(solidCyl(dmx, 12.9, 2.4, 0.1, 1.8, 1.4, 4, '#1e293b', 0, 0, Math.PI / 4));
        aParts.push(solidBox(dmx, 11.5, 3.52, 1.4, 1.4, 0.05, warmLight));
      }
      // Stone Fireplace Chimney
      sParts.push(solidBox(-10.2, 8.5, -2.0, 1.3, 11.0, 2.2, '#475569'));

      // Attached Private Garage on Right Flank
      sParts.push(solidBox(8.5, 2.8, -1.0, 8.5, 5.6, 11.5, '#cbd5e1'));
      sParts.push(solidBox(8.5, 2.4, 4.8, 6.2, 4.2, 0.2, '#78350f')); // wooden garage door
      sParts.push(solidCyl(8.5, 6.4, -1.0, 0.15, 6.5, 2.4, 4, '#1e293b', 0, 0, Math.PI / 4));

      // Veranda Pergola with 3 Progressive Wooden Steps, Grapevines & Flowers
      sParts.push(solidBox(-3.6, 0.35, 6.2, 6.5, 0.7, 3.2, '#78350f'));
      sParts.push(solidBox(-3.6, 0.26, 8.00, 3.2, 0.52, 0.44, '#92400e'));
      sParts.push(solidBox(-3.6, 0.175, 8.42, 3.2, 0.35, 0.44, '#78350f'));
      sParts.push(solidBox(-3.6, 0.09, 8.84, 3.2, 0.18, 0.44, '#92400e'));
      sParts.push(solidBox(-3.6, 3.8, 6.2, 6.8, 0.3, 3.4, '#451a03'));
      sParts.push(solidCyl(-6.6, 2.0, 7.6, 0.09, 0.11, 3.4, 8, '#78350f'));
      sParts.push(solidCyl(-0.6, 2.0, 7.6, 0.09, 0.11, 3.4, 8, '#78350f'));
      aParts.push(solidSphere(-3.6, 3.5, 6.2, 0.2, 0.24, 0.2, warmLight));
      pParts.push(signPanel(-3.6, 2.4, 4.75, 2.0, 0.95, 72, 0));

      // Surrounding Wooden Fence with Garden Trees
      for (let fx = -15.5; fx <= 15.5; fx += 0.85) {
        if (fx > -5.0 && fx < -2.0) continue; // front walk
        if (fx > 4.5 && fx < 12.5) continue; // garage driveway
        sParts.push(solidBox(fx, 0.65, 13.2, 0.12, 1.3, 0.06, '#78350f'));
      }
      const h2Rng = mulberry32(588);
      appendTree3D(sParts, -11.5, 8.5, 'oak', 1.04, h2Rng, true);
      appendTree3D(sParts, 12.8, -2.5, 'birch', 0.95, h2Rng, true);
      break;
    }

    case 59: {
      label = 'VIP-ресторан Grand Metropol';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 16.5, 33.0, 13.5, 1));
      // Grand Luxury Neoclassical Restaurant & Hotel Metropol with Classical Portico & Red Carpet!
      sParts.push(solidBox(0, 8.5, -3.0, 31.8, 17.0, 18.2, '#1c1917'));
      wParts.push(windowBox(0, 9.8, -3.0, 32.0, 12.8, 18.4, '#fef08a', 3.8));
      sParts.push(solidBox(0, 17.2, -3.0, 32.6, 1.2, 19.0, '#78350f'));
      aParts.push(solidBox(0, 17.9, -3.0, 32.8, 0.25, 19.2, neonAmber));

      // Neoclassical Grand Portico: 6 Fluted White Marble Columns with Golden Capitals
      for (let cx = -11.5; cx <= 11.5; cx += 4.6) {
        sParts.push(solidCyl(cx, 4.8, 8.5, 0.42, 0.52, 9.6, 12, '#e2e8f0')); // white marble column
        sParts.push(solidBox(cx, 9.8, 8.5, 1.3, 0.45, 1.3, '#f59e0b')); // golden capital
      }
      // Neoclassical Triangular Pediment over Portico
      sParts.push(solidBox(0, 10.4, 8.5, 26.5, 1.2, 3.8, '#e2e8f0'));
      sParts.push(solidCyl(0, 12.2, 8.5, 0.1, 14.8, 2.6, 4, '#e2e8f0', 0, 0, Math.PI / 4));

      // Scarlet VIP Red Carpet leading directly to Limousine Drop-off
      sParts.push(solidBox(0, 0.06, 12.5, 5.8, 0.08, 11.8, '#991b1b'));
      // Polished Brass Stanchions with Velvet Ropes flanking Red Carpet
      for (let rz = 7.5; rz <= 16.5; rz += 2.2) {
        sParts.push(solidCyl(-3.2, 0.55, rz, 0.06, 0.16, 1.1, 8, '#f59e0b'));
        sParts.push(solidCyl(3.2, 0.55, rz, 0.06, 0.16, 1.1, 8, '#f59e0b'));
        sParts.push(solidBox(-3.2, 0.85, rz + 1.1, 0.04, 0.06, 2.1, '#991b1b'));
        sParts.push(solidBox(3.2, 0.85, rz + 1.1, 0.04, 0.06, 2.1, '#991b1b'));
      }
      // Grand Crystal Chandelier under Portico
      aParts.push(solidSphere(0, 8.5, 8.5, 1.1, 0.8, 1.1, warmLight));
      addCommercialLobbyEntrance(sParts, aParts, 0, 7.8, 6.4, 3.8, 2.6, '#1c1917', neonAmber);
      pParts.push(signPanel(0, 10.4, 10.42, 22.8, 1.8, 69, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 17.5, -2.0, 24.0, 3.6, 69, neonAmber);
      break;
    }

    case 60: {
      label = 'Шаурма & Гриль 24 / Столовая';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 16.0, 32.0, 12.5, 2));
      // Economy 24/7 Bistro & Shawarma Grill with Outdoor Seating & Bright Red Awnings!
      sParts.push(solidBox(0, 5.0, -1.5, 26.5, 10.0, 18.0, '#262626'));
      sParts.push(solidBox(0, 3.8, 8.5, 24.5, 0.45, 3.2, '#dc2626')); // bright red awning
      aParts.push(solidBox(0, 4.05, 10.15, 24.7, 0.16, 0.22, neonAmber));
      // Panoramic Glass Front with Shawarma Rotisseries
      wParts.push(windowBox(0, 4.2, 5.8, 22.5, 3.6, 2.0, '#fed7aa', 3.6));
      sParts.push(solidCyl(-3.5, 2.2, 5.8, 0.25, 0.25, 1.4, 10, '#b45309'));
      sParts.push(solidCyl(3.5, 2.2, 5.8, 0.25, 0.25, 1.4, 10, '#b45309'));
      addCommercialLobbyEntrance(sParts, aParts, 0, 7.5, 4.8, 3.2, 2.0, '#1c1917', neonCoral);
      pParts.push(signPanel(0, 6.2, 7.55, 22.0, 2.6, 70, 0));
      pParts.push(signPanel(-13.3, 3.8, -1.5, 12.5, 3.6, 70, -Math.PI / 2));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 10.6, 1.5, 18.5, 3.0, 70, neonCoral);
      for (const tx of [-7.5, 0, 7.5]) {
        addPatioUmbrellaTable(sParts, aParts, tx, 11.5, '#ea580c');
      }
      break;
    }

    case 61: {
      label = 'Траттория «Уютный Дворик»';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 16.5, 32.0, 13.0, 1));
      // Mid-Tier Family Trattoria with Covered Wooden Summer Terrace, Flowerboxes & Fairy Lights!
      sParts.push(solidBox(0, 5.6, -2.0, 28.0, 11.2, 18.8, '#5c2d16')); // aged rustic brick
      wParts.push(windowBox(0, 6.5, -2.0, 28.2, 5.5, 19.0, '#fde68a', 3.8));
      sParts.push(solidBox(0, 11.4, -2.0, 28.8, 0.65, 19.6, '#1c1917'));
      aParts.push(solidBox(0, 11.8, -2.0, 29.0, 0.18, 19.8, neonEmerald));

      // Covered Wooden Summer Terrace (Веранда) with open central entrance & 3 wooden steps
      sParts.push(solidBox(0, 0.35, 9.5, 24.0, 0.7, 6.2, '#78350f')); // elevated wooden deck (z 6.4..12.6)
      sParts.push(solidBox(0, 0.26, 12.82, 5.4, 0.52, 0.48, '#92400e'));
      sParts.push(solidBox(0, 0.175, 13.28, 5.4, 0.35, 0.48, '#78350f'));
      sParts.push(solidBox(0, 0.09, 13.74, 5.4, 0.18, 0.48, '#92400e'));
      sParts.push(solidBox(0, 4.5, 9.5, 24.8, 0.4, 6.6, '#451a03')); // pergola roof
      // Flowering Planter Balustrades flanking center entry [-2.7..+2.7]
      for (const sideX of [-7.25, 7.25]) {
        sParts.push(solidBox(sideX, 1.25, 12.5, 9.1, 0.8, 0.15, '#78350f'));
        sParts.push(solidBox(sideX, 1.7, 12.5, 9.2, 0.22, 0.35, '#15803d')); // flowering ivy
        aParts.push(solidBox(sideX, 1.75, 12.5, 8.4, 0.1, 0.15, neonCoral)); // blooming flowers
      }
      // Festive Warm Fairy Lights
      for (let lx = -9.5; lx <= 9.5; lx += 2.4) {
        aParts.push(solidSphere(lx, 4.2, 9.5, 0.14, 0.18, 0.14, warmLight));
      }
      // 4 Outdoor Dining Tables on Terrace with Tablecloths & Wine Bottles
      for (const tx of [-8.5, -3.0, 3.0, 8.5]) {
        sParts.push(solidBox(tx, 1.2, 9.5, 1.8, 0.85, 1.8, '#b91c1c'));
        sParts.push(solidBox(tx, 1.65, 9.5, 1.85, 0.05, 1.85, '#fef2f2'));
        sParts.push(solidCyl(tx, 1.95, 9.5, 0.06, 0.12, 0.55, 8, '#047857'));
      }
      addCommercialLobbyEntrance(sParts, aParts, 0, 7.8, 5.2, 3.4, 2.2, '#5c2d16', neonEmerald);
      pParts.push(signPanel(0, 7.8, 7.42, 21.0, 2.5, 71, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 11.8, 0, 19.5, 3.2, 71, neonEmerald);
      break;
    }

    case 62: {
      label = 'Milano Express Pizzeria';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 15.5, 32.0, 13.0, 2));
      // Sleek Modern Navy & Ice-Cyan Express Pizzeria with Scooter Dispatch Canopy & Glass Counter!
      sParts.push(solidBox(0, 4.4, -3.2, 26.8, 8.8, 16.4, '#0f172a'));
      sParts.push(solidBox(0, 9.0, -2.0, 27.6, 0.65, 19.6, '#0284c7'));
      aParts.push(solidBox(0, 9.38, -2.0, 27.8, 0.16, 19.8, neonCyan));
      // Cyan & White Diagonal Express Canopy Awning
      sParts.push(solidBox(-6.6, 3.9, 7.6, 12.6, 0.36, 3.2, '#0284c7'));
      sParts.push(solidBox(6.6, 3.9, 7.6, 12.6, 0.36, 3.2, '#e0f2fe'));
      aParts.push(solidBox(0, 4.14, 9.22, 25.4, 0.14, 0.18, neonCyan));
      // Illuminated Stainless Dispatch Counter shifted left to leave center doorway clear!
      sParts.push(solidBox(0, 0.14, 5.6, 20.6, 0.22, 2.5, '#0c192c'));
      sParts.push(solidBox(-5.2, 0.9, 5.5, 5.6, 1.15, 0.95, '#e2e8f0'));
      aParts.push(solidBox(5.2, 1.45, 5.1, 3.6, 1.3, 0.4, warmLight));
      aParts.push(solidBox(0, 3.5, 5.6, 18.0, 0.08, 1.2, neonCyan));
      addCommercialLobbyEntrance(sParts, aParts, 0, 5.6, 3.8, 3.3, 2.0, '#0284c7', neonCyan, true);
      pParts.push(signPanel(-6.2, 5.35, 6.26, 10.8, 1.9, 73, 0));
      pParts.push(signPanel(6.2, 5.35, 6.26, 10.8, 1.9, 73, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 9.36, 2.2, 18.0, 2.7, 73, neonCyan);
      addPatioUmbrellaTable(sParts, aParts, -7.8, 11.4, '#0284c7');
      addPatioUmbrellaTable(sParts, aParts, 7.8, 11.4, '#06b6d4');
      break;
    }

    case 63: {
      label = 'Tokyo Cyber Slice Pizzeria';
      asphParts.push(forecourtAsphaltPad(0, 0.03, 15.5, 32.0, 13.0, 2));
      // Cyberpunk Purple-Obsidian & Amber Neon Midnight Slice Shop with Glowing Lanterns!
      sParts.push(solidBox(0, 4.6, -3.2, 26.4, 9.2, 16.4, '#11071f'));
      sParts.push(solidBox(0, 9.4, -2.0, 27.4, 0.65, 19.6, '#7e22ce'));
      aParts.push(solidBox(0, 9.8, -2.0, 27.6, 0.18, 19.8, neonAmber));
      // Neon Magenta / Amber Cantilevered Canopy + Hanging Paper Lanterns!
      sParts.push(solidBox(0, 3.95, 7.6, 24.4, 0.36, 3.2, '#581c87'));
      aParts.push(solidBox(0, 4.16, 9.22, 24.6, 0.16, 0.18, neonMagenta));
      for (const lx of [-8.8, -4.4, 4.4, 8.8]) {
        aParts.push(solidCyl(lx, 3.18, 8.8, 0.28, 0.28, 0.65, 10, lx < 0 ? neonCoral : neonAmber));
      }
      // Illuminated Late-Night Slice Counter shifted right to keep center doorway unobstructed!
      sParts.push(solidBox(0, 0.14, 5.6, 20.6, 0.22, 2.5, '#1e0b36'));
      sParts.push(solidBox(5.2, 0.72, 5.6, 5.8, 1.08, 0.9, '#1f2937'));
      aParts.push(solidBox(5.2, 1.3, 5.6, 5.9, 0.08, 0.92, neonAmber));
      addCommercialLobbyEntrance(sParts, aParts, 0, 5.6, 3.8, 3.3, 2.0, '#6d28d9', neonAmber, true);
      pParts.push(signPanel(-6.2, 5.45, 6.26, 10.8, 1.9, 74, 0));
      pParts.push(signPanel(6.2, 5.45, 6.26, 10.8, 1.9, 74, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 9.72, 2.2, 18.4, 2.7, 74, neonAmber);
      addPatioUmbrellaTable(sParts, aParts, -7.8, 11.4, '#9333ea');
      addPatioUmbrellaTable(sParts, aParts, 7.8, 11.4, '#d97706');
      gParts.push(graffitiPanel(-13.28, 3.0, -3.2, 8.8, 4.0, 4, -Math.PI / 2));
      break;
    }

    case 64: {
      label = 'Мой Мото- и Автогараж у дома';
      // Wide drive-in concrete/asphalt forecourt
      asphParts.push(forecourtAsphaltPad(0, 0.03, 14.5, 34.8, 15.6, 3));
      // Epoxy garage floor slab across both wings
      sParts.push(solidBox(0, 0.035, -2.5, 33.4, 0.05, 16.4, '#0f172a'));
      // Back wall, outer left/right walls, roof deck & center divider (with open doorway gap lz in [1.4..5.4]!)
      sParts.push(solidBox(0, 3.0, -10.5, 33.4, 6.0, 0.9, '#1e293b'));
      sParts.push(solidBox(-16.3, 3.0, -2.5, 0.85, 6.0, 16.4, '#1e293b'));
      sParts.push(solidBox(16.3, 3.0, -2.5, 0.85, 6.0, 16.4, '#1e293b'));
      sParts.push(solidBox(-0.6, 3.0, -4.5, 0.75, 6.0, 11.6, '#334155'));
      // Roof fascia + neon strips
      sParts.push(solidBox(0, 6.15, -2.2, 34.4, 0.75, 17.6, '#0b1324'));
      aParts.push(solidBox(-8.6, 6.58, -2.2, 15.8, 0.16, 17.6, neonCyan));
      aParts.push(solidBox(8.2, 6.58, -2.2, 16.2, 0.16, 17.6, neonAmber));

      // Rolled-up sectional garage doors over portals (clear height Y = 0..4.55m!)
      sParts.push(solidBox(-8.6, 5.1, 5.45, 14.2, 1.4, 0.55, '#0284c7'));
      sParts.push(solidBox(8.2, 5.1, 5.45, 14.6, 1.4, 0.55, '#b45309'));
      aParts.push(solidBox(-8.6, 4.35, 5.75, 14.0, 0.12, 0.12, neonCyan));
      aParts.push(solidBox(8.2, 4.35, 5.75, 14.4, 0.12, 0.12, neonAmber));

      // Interior LED ceiling lights & Left Moto-Garage glowing floor pads (rear bikes + front mobility rack!)
      aParts.push(solidBox(-8.6, 5.7, -2.5, 11.2, 0.08, 12.2, warmLight));
      aParts.push(solidBox(8.2, 5.7, -2.5, 11.6, 0.08, 12.2, warmLight));
      for (const mx of [-13.6, -10.6, -7.6, -4.6]) {
        aParts.push(solidCyl(mx, 0.068, -4.2, 1.15, 1.15, 0.025, 14, neonCyan));
        sParts.push(solidCyl(mx, 0.075, -4.2, 0.98, 0.98, 0.025, 14, '#111827'));
        // Front personal mobility floor markers (Moped, Quad, E-Scooter, Skateboard)
        aParts.push(solidBox(mx, 0.068, 2.2, 1.6, 0.025, 2.1, neonEmerald));
        sParts.push(solidBox(mx, 0.075, 2.2, 1.42, 0.025, 1.92, '#0f172a'));
      }
      // Moto workbench & tire shelf on back wall
      sParts.push(solidBox(-8.6, 0.62, -9.4, 9.6, 1.1, 1.1, '#334155'));
      aParts.push(solidBox(-8.6, 1.95, -9.92, 6.2, 0.9, 0.08, neonCyan));

      // Right Auto-Garage 3 marked car bays + corner diagnostic console
      for (const ax of [3.2, 8.4, 13.4]) {
        sParts.push(solidBox(ax - 2.15, 0.068, -3.2, 0.12, 0.02, 6.6, '#facc15'));
        sParts.push(solidBox(ax + 2.15, 0.068, -3.2, 0.12, 0.02, 6.6, '#facc15'));
        aParts.push(solidBox(ax, 0.07, -7.4, 2.8, 0.02, 0.16, neonAmber));
      }
      sParts.push(solidBox(1.1, 0.75, -9.1, 1.6, 1.5, 1.1, '#0284c7'));
      aParts.push(solidBox(1.1, 1.25, -8.52, 1.15, 0.55, 0.06, neonCyan));
      // Garage Terminal Kiosk near center pier (lz = 6.2)
      sParts.push(solidBox(-0.6, 0.95, 5.2, 0.95, 1.9, 0.65, '#0f172a'));
      aParts.push(solidBox(-0.6, 1.25, 5.56, 0.72, 0.68, 0.06, neonCyan));

      // Signage Panels
      pParts.push(signPanel(-8.6, 5.15, 5.82, 12.6, 1.18, 75, 0));
      pParts.push(signPanel(8.2, 5.15, 5.82, 12.8, 1.18, 76, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 6.65, 1.4, 22.0, 2.8, 77, neonCyan);
      break;
    }

    case 65: {
      label = 'Загородная дача на окраине';
      // Rural gravel & pine yard apron
      asphParts.push(forecourtAsphaltPad(0, 0.025, 13.5, 34.4, 16.5, 0));
      // Lush green grass lawn beneath house & garden side
      sParts.push(solidBox(-7.8, 0.02, -0.5, 18.2, 0.04, 26.8, '#14532d'));
      // Compacted gravel driveway + floor on garage side
      sParts.push(solidBox(8.8, 0.03, 0.5, 16.2, 0.05, 25.0, '#3f3f46'));

      // Cozy 2-Story Timber Log Country Cottage (lx in [-14.8..-2.8], lz in [-10.5..-0.5])
      sParts.push(solidBox(-8.8, 3.6, -5.5, 12.0, 7.2, 10.0, '#7c2d12'));
      wParts.push(windowBox(-8.8, 3.9, -5.5, 12.2, 5.2, 10.2, '#fef08a', 3.4));
      sParts.push(solidBox(-8.8, 7.45, -5.5, 13.4, 0.45, 11.4, '#451a03'));
      sParts.push(solidCyl(-8.8, 9.7, -5.5, 0.25, 9.6, 4.4, 4, '#1e293b', 0, 0, Math.PI / 4));
      sParts.push(solidBox(-5.2, 9.8, -7.8, 1.1, 3.8, 1.1, '#991b1b'));

      // Walkable Wooden Veranda Porch + 3 Steps + Welcoming Oak Cottage Entrance Door (lx in [-12.5..-5.0], lz in [0.0..3.6])
      sParts.push(solidBox(-8.8, 0.29, 1.8, 7.5, 0.58, 3.6, '#78350f'));
      sParts.push(solidBox(-8.8, 0.21, 3.95, 3.4, 0.42, 0.44, '#92400e'));
      sParts.push(solidBox(-8.8, 0.14, 4.38, 3.4, 0.28, 0.44, '#78350f'));
      sParts.push(solidBox(-8.8, 0.07, 4.81, 3.4, 0.14, 0.44, '#92400e'));
      sParts.push(solidBox(-8.8, 3.4, 1.8, 7.8, 0.3, 3.8, '#451a03'));
      sParts.push(solidCyl(-12.2, 1.9, 3.4, 0.1, 0.11, 3.0, 8, '#78350f'));
      sParts.push(solidCyl(-5.4, 1.9, 3.4, 0.1, 0.11, 3.0, 8, '#78350f'));
      // Carved Oak Entrance Door Frame, Glass Transom, Brass Handle & Welcome Mat
      sParts.push(solidBox(-8.8, 1.72, -0.45, 1.56, 2.36, 0.18, '#291408'));
      sParts.push(solidBox(-8.8, 1.68, -0.41, 1.24, 2.18, 0.12, '#7c2d12'));
      aParts.push(solidBox(-8.8, 2.02, -0.34, 0.68, 0.84, 0.04, warmLight));
      aParts.push(solidBox(-8.28, 1.58, -0.32, 0.06, 0.22, 0.06, '#fbbf24'));
      sParts.push(solidBox(-8.8, 0.59, 0.45, 1.32, 0.03, 0.72, '#92400e'));
      aParts.push(solidSphere(-9.85, 2.15, -0.35, 0.13, 0.18, 0.13, warmLight));
      aParts.push(solidSphere(-7.75, 2.15, -0.35, 0.13, 0.18, 0.13, warmLight));
      aParts.push(solidSphere(-8.8, 3.05, 3.2, 0.22, 0.26, 0.22, warmLight));

      // Birch & Spruce Country Garden + Split-Rail Wooden Fence (leaving open driveway gate + walkway!)
      const dachaRng = mulberry32(6565);
      appendTree3D(sParts, -13.8, 7.5, 'birch', 1.08, dachaRng, false);
      appendTree3D(sParts, -5.2, 8.8, 'spruce', 1.1, dachaRng, false);
      appendTree3D(sParts, -13.2, -11.5, 'spruce', 1.18, dachaRng, false);
      for (let fx = -16.0; fx <= 16.0; fx += 1.6) {
        if (fx > -10.6 && fx < -6.8) continue; // open walk path to porch
        if (fx > 1.2 && fx < 15.6) continue; // wide open dacha garage driveway
        sParts.push(solidBox(fx, 0.62, 12.6, 0.16, 1.24, 0.16, '#78350f'));
      }
      sParts.push(solidBox(-13.4, 0.72, 12.6, 5.2, 0.12, 0.08, '#92400e'));
      sParts.push(solidBox(-2.8, 0.72, 12.6, 7.8, 0.12, 0.08, '#92400e'));

      // Open 2-Bay Country Dacha Garage (lx in [+1.2..+16.2], lz in [-10.5..+2.2])
      sParts.push(solidBox(8.7, 2.75, -10.1, 15.0, 5.5, 0.85, '#334155'));
      sParts.push(solidBox(1.4, 2.75, -4.0, 0.8, 5.5, 13.0, '#475569'));
      sParts.push(solidBox(16.0, 2.75, -4.0, 0.8, 5.5, 13.0, '#475569'));
      sParts.push(solidBox(8.7, 5.65, -4.0, 15.6, 0.55, 13.6, '#1e293b'));
      sParts.push(solidBox(8.7, 4.75, 2.45, 14.4, 1.3, 0.5, '#15803d'));
      aParts.push(solidBox(8.7, 5.3, -4.0, 11.4, 0.08, 9.6, warmLight));
      aParts.push(solidCyl(5.2, 0.065, -3.6, 1.8, 1.8, 0.02, 16, neonEmerald));
      aParts.push(solidCyl(12.0, 0.065, -3.6, 1.8, 1.8, 0.02, 16, neonAmber));
      pParts.push(signPanel(8.7, 4.78, 2.76, 12.4, 1.15, 78, 0));
      pParts.push(signPanel(-8.8, 4.6, -0.45, 5.2, 1.25, 78, 0));
      break;
    }

    case 66: {
      label = 'Авторынок «Ночной Базар»';
      // Wide open illuminated car market lot
      asphParts.push(forecourtAsphaltPad(0, 0.032, 8.0, 35.4, 28.5, 3));
      sParts.push(solidBox(0, 0.036, -1.5, 34.4, 0.05, 22.8, '#18181b'));
      // Overhead market truss canopy covering back car bays (clear height 5.4m!)
      for (const cx of [-15.8, -5.2, 5.2, 15.8]) {
        sParts.push(solidCyl(cx, 2.8, -10.8, 0.24, 0.28, 5.6, 8, '#475569'));
        sParts.push(solidCyl(cx, 2.8, 0.6, 0.24, 0.28, 5.6, 8, '#475569'));
      }
      sParts.push(solidBox(0, 5.85, -5.1, 33.4, 0.55, 12.6, '#7c2d12'));
      aParts.push(solidBox(0, 6.18, -5.1, 33.6, 0.16, 12.8, neonAmber));
      aParts.push(solidBox(0, 5.5, -5.1, 29.0, 0.08, 8.8, warmLight));

      // Marked yellow bays for 5 market cars + 1 inspection bay
      for (const bx of [-11.6, -4.2, 3.2]) {
        sParts.push(solidBox(bx - 1.9, 0.065, -5.6, 0.1, 0.02, 5.6, '#facc15'));
        sParts.push(solidBox(bx + 1.9, 0.065, -5.6, 0.1, 0.02, 5.6, '#facc15'));
      }
      for (const fx of [-10.8, -2.2, 10.6]) {
        sParts.push(solidBox(fx - 1.9, 0.065, 6.4, 0.1, 0.02, 5.6, '#38bdf8'));
        sParts.push(solidBox(fx + 1.9, 0.065, 6.4, 0.1, 0.02, 5.6, '#38bdf8'));
      }

      // Broker Appraisal & Deal Booth at back-right (lx = +13.3, lz = -7.6)
      sParts.push(solidBox(13.3, 1.9, -7.6, 4.8, 3.8, 4.6, '#0f172a'));
      aParts.push(solidBox(13.3, 2.1, -5.26, 3.6, 1.4, 0.08, warmLight));
      aParts.push(solidBox(13.3, 3.9, -7.6, 5.0, 0.16, 4.8, neonCyan));
      pParts.push(signPanel(13.3, 3.25, -5.22, 4.4, 0.95, 80, 0));

      // Grand Neon Market Portal Sign
      pParts.push(signPanel(0, 6.15, 1.24, 21.0, 1.85, 79, 0));
      addRooftopTrussSign(sParts, pParts, aParts, 0, 6.5, -2.5, 23.0, 3.0, 79, neonAmber);
      break;
    }
  }

  const solidGeo = track(mergeGeometries(sParts, false));
  for (const p of sParts) p.dispose();

  let windowGeo: THREE.BufferGeometry | null = null;
  if (wParts.length > 0) {
    windowGeo = track(mergeGeometries(wParts, false));
    for (const p of wParts) p.dispose();
  }

  let signGeo: THREE.BufferGeometry | null = null;
  if (pParts.length > 0) {
    signGeo = track(mergeGeometries(pParts, false));
    for (const p of pParts) p.dispose();
  }

  let accentGeo: THREE.BufferGeometry | null = null;
  if (aParts.length > 0) {
    accentGeo = track(mergeGeometries(aParts, false));
    for (const p of aParts) p.dispose();
  }

  let asphaltGeo: THREE.BufferGeometry | null = null;
  if (asphParts.length > 0) {
    asphaltGeo = track(mergeGeometries(asphParts, false));
    for (const p of asphParts) p.dispose();
  }

  let graffitiGeo: THREE.BufferGeometry | null = null;
  if (gParts.length > 0) {
    graffitiGeo = track(mergeGeometries(gParts, false));
    for (const p of gParts) p.dispose();
  }

  return {
    id,
    label,
    solidGeo,
    windowGeo,
    signGeo,
    accentGeo,
    asphaltGeo,
    graffitiGeo,
  };
}

export function buildAll20BuildingArchetypes(
  track: <T extends { dispose: () => void }>(item: T) => T
): BuildingArchetypeTemplate[] {
  const templates: BuildingArchetypeTemplate[] = [];
  for (let id = 0; id < BUILDING_ARCHETYPE_COUNT; id++) {
    templates.push(buildSingleBuildingArchetype(id, track));
  }
  return templates;
}

/* ============================================================================
   5. REAL GARAGE 3D CARS & STATIONED FLEET ON PARKING LOTS, DEPOTS & TERMINALS!
   ============================================================================ */

const BLOCK_PITCH = 260;
export const QUAD_OFFSETS: ReadonlyArray<[number, number, number]> = [
  [-54, -54, Math.PI],
  [54, -54, Math.PI / 2],
  [-54, 54, -Math.PI / 2],
  [54, 54, 0],
];

const CUSTOMER_SHOWCASE_COUNT = 20;

export const GARAGE_PARKING_SHOWCASE_ROSTER: ReadonlyArray<{
  chassisId: TrafficChassisId;
  bodyHex: string;
  neonHex: string;
  scale: number;
}> = [
  // 0..19: Customer sports cars & SUVs
  { chassisId: 'ferrari_458_glb', bodyHex: '#e11d48', neonHex: '#fbbf24', scale: 1.04 },
  { chassisId: 'porsche_911', bodyHex: '#f8fafc', neonHex: '#38bdf8', scale: 1.03 },
  { chassisId: 'lambo_urus', bodyHex: '#eab308', neonHex: '#fbbf24', scale: 1.08 },
  { chassisId: 'g_wagon', bodyHex: '#0f172a', neonHex: '#38bdf8', scale: 1.09 },
  { chassisId: 'bmw_m4_comp', bodyHex: '#0284c7', neonHex: '#00ffff', scale: 1.04 },
  { chassisId: 'gtr_r35', bodyHex: '#64748b', neonHex: '#ef4444', scale: 1.04 },
  { chassisId: 'merc_amg_gt', bodyHex: '#059669', neonHex: '#34d399', scale: 1.05 },
  { chassisId: 'audi_rs6_avant', bodyHex: '#1e293b', neonHex: '#ef4444', scale: 1.06 },
  { chassisId: 'porsche_taycan', bodyHex: '#e2e8f0', neonHex: '#38bdf8', scale: 1.04 },
  { chassisId: 'range_rover_sv', bodyHex: '#1e3a8a', neonHex: '#fbbf24', scale: 1.09 },
  { chassisId: 'toyota_supra', bodyHex: '#f97316', neonHex: '#ff00e5', scale: 1.03 },
  { chassisId: 'bentley_gt', bodyHex: '#064e3b', neonHex: '#fde68a', scale: 1.06 },
  { chassisId: 'mclaren_720s', bodyHex: '#f43f5e', neonHex: '#00ffff', scale: 1.03 },
  { chassisId: 'audi_r8_carbon', bodyHex: '#334155', neonHex: '#ef4444', scale: 1.03 },
  { chassisId: 'dodge_charger', bodyHex: '#7c2d12', neonHex: '#f59e0b', scale: 1.05 },
  { chassisId: 'porsche_cayenne', bodyHex: '#f1f5f9', neonHex: '#38bdf8', scale: 1.08 },
  { chassisId: 'lexus_lc500', bodyHex: '#991b1b', neonHex: '#fbbf24', scale: 1.04 },
  { chassisId: 'bmw_m3_cyber', bodyHex: '#1d4ed8', neonHex: '#38bdf8', scale: 1.03 },
  { chassisId: 'cadillac_escalade', bodyHex: '#090d16', neonHex: '#fbbf24', scale: 1.1 },
  { chassisId: 'kia_stinger_gt', bodyHex: '#0284c7', neonHex: '#00ffff', scale: 1.04 },
  // 20..26: Stationed Municipal, Multi-Tier Taxi & Marshrutka Transit Fleet Units!
  { chassisId: 'fire_truck', bodyHex: '#dc2626', neonHex: '#ef4444', scale: 1.04 }, // 20: Пожарная машина МЧС 101
  { chassisId: 'titan_2099', bodyHex: '#f8fafc', neonHex: '#38bdf8', scale: 1.04 }, // 21: Полицейский патруль 102
  { chassisId: 'taxi_econ', bodyHex: '#facc15', neonHex: '#fbbf24', scale: 1.01 }, // 22: Эконом-Такси (Желтое)
  { chassisId: 'city_bus', bodyHex: '#0284c7', neonHex: '#38bdf8', scale: 1.02 }, // 23: Городской автобус
  { chassisId: 'taxi_cab', bodyHex: '#f8fafc', neonHex: '#fbbf24', scale: 1.03 }, // 24: Стандарт-Такси (Белое)
  { chassisId: 'taxi_biz', bodyHex: '#090d16', neonHex: '#fde047', scale: 1.05 }, // 25: Бизнес-Такси VIP (Черное)
  { chassisId: 'gazelle_marshrutka', bodyHex: '#eab308', neonHex: '#fbbf24', scale: 1.03 }, // 26: Маршрутка Газель Next
  { chassisId: 'school_bus', bodyHex: '#facc15', neonHex: '#fbbf24', scale: 1.02 }, // 27: Школьный автобус
  // 28..32: VIP Wedding Limousine, Black & White G-Wagon Cortege & Luxury Supercars!
  { chassisId: 'wedding_limo', bodyHex: '#f8fafc', neonHex: '#fbbf24', scale: 1.04 }, // 28: Свадебный перламутровый лимузин
  { chassisId: 'g_wagon', bodyHex: '#090d16', neonHex: '#38bdf8', scale: 1.09 }, // 29: Черный Mercedes G-Class (Гелендваген кортежа)
  { chassisId: 'g_wagon', bodyHex: '#f8fafc', neonHex: '#fbbf24', scale: 1.09 }, // 30: Белый Mercedes G-Class (Гелендваген кортежа)
  { chassisId: 'ferrari_458', bodyHex: '#dc2626', neonHex: '#fbbf24', scale: 1.04 }, // 31: Премиальный спорткар Ferrari
  { chassisId: 'bentley_gt', bodyHex: '#064e3b', neonHex: '#fde68a', scale: 1.06 }, // 32: Bentley Continental GT
];

export interface VenueParkedCarPlacement {
  localX: number;
  localY: number;
  localZ: number;
  localRotY: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  worldRotY: number;
  rosterIndex: number;
  label: string;
}

/**
 * Single deterministic source of truth for BOTH visual 3D Garage/Fleet Cars AND OBB Physics Colliders!
 */
export function getPlotParkedCarPlacements(
  bx: number,
  bz: number,
  q: number
): VenueParkedCarPlacement[] {
  const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
  const [qx, qz, qRot] = QUAD_OFFSETS[q];
  const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
  const cosR = Math.cos(qRot);
  const sinR = Math.sin(qRot);
  const h = hashPlot(bx, bz, q, 517);

  const makeSpec = (
    lx: number,
    ly: number,
    lz: number,
    localRotY: number,
    slotSalt: number,
    label: string,
    fixedRosterIdx?: number
  ): VenueParkedCarPlacement => {
    const wx = blockCenterX + qx + lx * cosR + lz * sinR;
    const wz = blockCenterZ + qz - lx * sinR + lz * cosR;
    const rosterIndex =
      fixedRosterIdx !== undefined
        ? fixedRosterIdx
        : ((h >>> (slotSalt * 3)) + slotSalt * 7 + Math.abs(bx * 3 + bz * 5 + q * 2)) %
          CUSTOMER_SHOWCASE_COUNT;
    return {
      localX: lx,
      localY: ly,
      localZ: lz,
      localRotY,
      worldX: wx,
      worldY: 0.12 + ly,
      worldZ: wz,
      worldRotY: qRot + localRotY,
      rosterIndex,
      label,
    };
  };

  if (isSupermarketArchetype(archIdx)) {
    const noseInA = (h & 1) === 0 ? Math.PI : 0;
    const noseInB = (h & 2) === 0 ? 0 : Math.PI;
    const noseInC = (h & 4) === 0 ? Math.PI : 0;
    return [
      makeSpec(-12.0, 0.03, 13.1, noseInA, 0, 'АВТО НА ПАРКОВКЕ СУПЕРМАРКЕТА'),
      makeSpec(-6.0, 0.03, 13.1, noseInB, 1, 'АВТО НА ПАРКОВКЕ СУПЕРМАРКЕТА'),
      makeSpec(12.0, 0.03, 13.1, noseInC, 2, 'АВТО НА ПАРКОВКЕ СУПЕРМАРКЕТА'),
    ];
  }

  if (isGasStationArchetype(archIdx)) {
    return [
      makeSpec(-9.2, 0.03, 5.5, 0, 0, 'АВТО НА ЗАПРАВКЕ АЗС'),
      makeSpec(13.2, 0.03, -2.2, Math.PI, 1, 'АВТО У МАГАЗИНА АЗС'),
    ];
  }

  if (isCarWashArchetype(archIdx)) {
    return [makeSpec(-9.7, 0.03, 0.0, 0, 0, 'АВТО В БОКСЕ АВТОМОЙКИ')];
  }

  if (isStoArchetype(archIdx)) {
    return [
      makeSpec(-7.8, 1.48, -1.5, 0, 0, 'АВТО НА ПОДЪЕМНИКЕ СТО'),
      makeSpec(-11.2, 0.03, 12.8, 0, 1, 'АВТО КЛИЕНТА СТО'),
    ];
  }

  // Stationed Fire Engine ready on Firehouse apron (leaving center bay X=0 open for incoming fire trucks!)
  if (archIdx === 27) {
    return [makeSpec(-10.1, 0.03, 11.8, 0, 0, 'ПОЖАРНАЯ МАШИНА МЧС 101', 20)];
  }

  // Stationed Police Cruiser at Precinct (leaving center dispatch lane open for incoming police cars!)
  if (archIdx === 28) {
    return [
      makeSpec(-10.8, 0.03, 13.2, 0, 0, 'ПАТРУЛЬНЫЙ АВТОМОБИЛЬ ПОЛИЦИИ', 21),
      makeSpec(10.8, 0.03, 13.2, 0, 1, 'ПАТРУЛЬНЫЙ АВТОМОБИЛЬ ПОЛИЦИИ', 21),
    ];
  }

  // Stationed Economy, Standard & Business Taxis at Taxi Depot (leaving center dispatch lane open!)
  if (archIdx === 29) {
    const rightTier = (h & 1) === 0 ? 24 : 25;
    return [
      makeSpec(-9.2, 0.03, 12.5, 0, 0, 'ЭКОНОМ-ТАКСИ СЛУЖБЫ ТАКСИ', 22),
      makeSpec(
        9.2,
        0.03,
        12.5,
        0,
        1,
        rightTier === 25 ? 'БИЗНЕС-ТАКСИ СЛУЖБЫ ТАКСИ' : 'СТАНДАРТ-ТАКСИ СЛУЖБЫ ТАКСИ',
        rightTier
      ),
    ];
  }

  // Stationed Coach Bus & Gazelle Marshrutka at Bus Terminal Platforms (leaving center bay open!)
  if (archIdx === 38) {
    return [
      makeSpec(-10.5, 0.03, 12.8, 0, 0, 'АВТОБУС НА ПЕРРОНЕ ВОКЗАЛА', 23),
      makeSpec(10.5, 0.03, 12.8, 0, 1, 'МАРШРУТНАЯ ГАЗЕЛЬ НА АВТОВОКЗАЛЕ', 26),
    ];
  }

  // Stationed Airport / Rail Station / Mall / Hotel / Cinema VIP Business & Standard Taxis
  if (archIdx === 36 || archIdx === 37 || archIdx === 33 || archIdx === 45 || archIdx === 46) {
    const taxiTier = archIdx === 36 || archIdx === 46 ? 25 : (h & 1) === 0 ? 25 : 24;
    return [
      makeSpec(
        -12.2,
        0.03,
        15.2,
        0,
        0,
        taxiTier === 25 ? 'БИЗНЕС-ТАКСИ VIP У ВХОДА' : 'СТАНДАРТ-ТАКСИ У ВХОДА',
        taxiTier
      ),
      makeSpec(12.2, 0.03, 15.2, 0, 1, 'АВТОМОБИЛЬ ГОСТЯ'),
    ];
  }

  if (archIdx === 42) {
    return [
      makeSpec(-11.4, 0.03, 16.2, 0, 0, 'АВТОМОБИЛЬ У РЕСТОРАНА'),
      makeSpec(-16.2, 0.03, 16.2, 0, 1, 'БИЗНЕС-ТАКСИ У РЕСТОРАНА', 25),
    ];
  }

  // Flagship 3D Car Dealerships & Auto Stores (2 indoor turntable supercars + 1 outdoor podium SUV/GT!)
  if (isCarDealershipArchetype(archIdx)) {
    const picks = getDealershipShowcaseRosterIndices(bx, bz, q);
    return [
      makeSpec(-11.4, 0.56, -1.6, 0.36, 0, 'СУПЕРКАР НА ПОДИУМЕ АВТОСАЛОНА', picks[0]),
      makeSpec(-2.2, 0.56, -1.6, -0.34, 1, 'ГРАН-ТУРИЗМО В ШОУРУМЕ АВТОСАЛОНА', picks[1]),
      makeSpec(-11.8, 0.08, 12.6, 0.42, 2, 'ЭКСПОЗИЦИЯ АВТОСАЛОНА У ВХОДА', picks[2]),
    ];
  }

  // Stationed Yellow School Bus in front of School №1
  if (archIdx === 50) {
    return [makeSpec(-9.2, 0.03, 14.8, Math.PI / 2, 0, 'ШКОЛЬНЫЙ АВТОБУС', 27)];
  }

  // Campus cars at State University
  if (archIdx === 52) {
    return [
      makeSpec(-12.2, 0.03, 16.5, 0, 0, 'АВТОМОБИЛЬ У УНИВЕРСИТЕТА'),
      makeSpec(12.2, 0.03, 16.5, 0, 1, 'АВТОМОБИЛЬ ПРЕПОДАВАТЕЛЯ'),
    ];
  }

  // Exotic Supercars & VIP Black Taxi flanking Royal Fortune Casino (leaving center Porte-Cochère open!)
  if (archIdx === 54) {
    return [
      makeSpec(-12.2, 0.03, 14.6, 0.22, 0, 'СУПЕРКАР У КАЗИНО ROYAL FORTUNE', 0),
      makeSpec(12.2, 0.03, 14.6, -0.22, 1, 'VIP ТАКСИ У КАЗИНО ROYAL FORTUNE', 25),
    ];
  }

  // Tuned Sportscars flanking Cyber Arena 24/7 PC Club (leaving center VIP forecourt open!)
  if (archIdx === 55) {
    return [
      makeSpec(-11.8, 0.03, 14.4, 0.18, 0, 'СПОРТКАР У КИБЕРКЛУБА', 10),
      makeSpec(11.8, 0.03, 14.4, -0.18, 1, 'АВТО ИГРОКА КИБЕРКЛУБА', 4),
    ];
  }

  // VIP Grand Restaurant Metropol: Wedding Limousine + Cortege of Mercedes-Benz G-Class (Black & White) + Ferrari Supercar!
  if (archIdx === 59) {
    return [
      makeSpec(0, 0.03, 19.2, Math.PI / 2, 0, 'СВАДЕБНЫЙ ЛИМУЗИН У РЕСТОРАНА', 28),
      makeSpec(-7.4, 0.03, 14.0, -0.12, 1, 'ЧЕРНЫЙ ГЕЛЕНДВАГЕН КОРТЕЖА', 29),
      makeSpec(7.4, 0.03, 14.0, 0.12, 2, 'БЕЛЫЙ ГЕЛЕНДВАГЕН КОРТЕЖА', 30),
      makeSpec(-13.8, 0.03, 13.4, 0.05, 3, 'ЧЕРНЫЙ ГЕЛЕНДВАГЕН ОХРАНЫ', 29),
      makeSpec(13.8, 0.03, 13.4, -0.05, 4, 'ПРЕМИАЛЬНЫЙ СПОРТКАР У РЕСТОРАНА', 31),
    ];
  }

  // Mid-Tier Trattoria «Уютный Дворик» (guest car & delivery car clear of covered veranda edge)
  if (archIdx === 61) {
    return [
      makeSpec(-11.5, 0.03, 15.8, 0, 0, 'АВТОМОБИЛЬ ГОСТЕЙ ТРАТТОРИИ', 1),
      makeSpec(11.5, 0.03, 15.8, 0, 1, 'КУРЬЕР ДОСТАВКИ ТРАТТОРИИ', 22),
    ];
  }

  // Economy Shawarma & Grill 24
  if (archIdx === 60) {
    return [
      makeSpec(-10.2, 0.03, 14.2, 0, 0, 'АВТОМОБИЛЬ У БИСТРО 24', 4),
      makeSpec(10.2, 0.03, 14.2, 0, 1, 'ТАКСИ У ШАУРМЫ 24Ч', 22),
    ];
  }

  // Suburban Private Cottages (family crossover / sedan parked inside driveway clear of fence gate)
  if (archIdx === 57 || archIdx === 58) {
    const carIdx = archIdx === 58 ? 14 : 9;
    return [makeSpec(8.8, 0.03, archIdx === 58 ? 10.6 : 11.4, 0, 0, 'АВТОМОБИЛЬ ХОЗЯЕВ ДОМА', carIdx)];
  }

  // Player City Garages (64), Country Dacha (65), Auto Market (66): populated dynamically by GarageWorldSync!
  return [];
}

/**
 * Deterministic 4-car showroom catalog for each Car Dealership plot (first 3 match its live 3D podium cars!).
 */
export interface ShowroomCarCatalogItem {
  index: number;
  brand: string;
  modelName: string;
  categoryLabel: string;
  hp: number;
  zeroToHundredSec: number;
  topSpeedKmh: number;
  driveLabel: string;
  cost: number;
  bodyHex: string;
  neonHex: string;
}

export const SHOWROOM_VEHICLE_CATALOG: ReadonlyArray<ShowroomCarCatalogItem> = [
  {
    index: 0,
    brand: 'SCUDERIA ITALIA',
    modelName: '458 Speciale V8',
    categoryLabel: 'Суперкар',
    hp: 605,
    zeroToHundredSec: 3.0,
    topSpeedKmh: 325,
    driveLabel: 'RWD · V8 4.5',
    cost: 6800,
    bodyHex: '#e11d48',
    neonHex: '#fbbf24',
  },
  {
    index: 1,
    brand: 'STUTTGART MOTORSPORT',
    modelName: '911 Carrera GT3',
    categoryLabel: 'Гран-туризмо',
    hp: 510,
    zeroToHundredSec: 3.4,
    topSpeedKmh: 318,
    driveLabel: 'RWD · Flat-6',
    cost: 5200,
    bodyHex: '#f8fafc',
    neonHex: '#38bdf8',
  },
  {
    index: 2,
    brand: 'SANT’AGATA',
    modelName: 'Urus Performante',
    categoryLabel: 'Супер-SUV',
    hp: 666,
    zeroToHundredSec: 3.3,
    topSpeedKmh: 306,
    driveLabel: 'AWD · V8 Twin-Turbo',
    cost: 5600,
    bodyHex: '#eab308',
    neonHex: '#fbbf24',
  },
  {
    index: 3,
    brand: 'AFFALTERBACH',
    modelName: 'G 63 V8 Biturbo',
    categoryLabel: 'Премиум-внедорожник',
    hp: 585,
    zeroToHundredSec: 4.5,
    topSpeedKmh: 240,
    driveLabel: '4MATIC · V8 4.0',
    cost: 4900,
    bodyHex: '#0f172a',
    neonHex: '#38bdf8',
  },
  {
    index: 4,
    brand: 'BAVARIA M-DIVISION',
    modelName: 'M4 Competition xDrive',
    categoryLabel: 'Спорткупе',
    hp: 530,
    zeroToHundredSec: 3.5,
    topSpeedKmh: 290,
    driveLabel: 'AWD · I6 Twin-Turbo',
    cost: 3900,
    bodyHex: '#0284c7',
    neonHex: '#00ffff',
  },
  {
    index: 5,
    brand: 'YOKOHAMA NISMO',
    modelName: 'GT-R R35 Spec-V',
    categoryLabel: 'Суперкар',
    hp: 600,
    zeroToHundredSec: 2.9,
    topSpeedKmh: 315,
    driveLabel: 'ATTESA AWD · VR38',
    cost: 5400,
    bodyHex: '#64748b',
    neonHex: '#ef4444',
  },
  {
    index: 6,
    brand: 'AFFALTERBACH',
    modelName: 'AMG GT Black Series',
    categoryLabel: 'Суперкар',
    hp: 730,
    zeroToHundredSec: 3.2,
    topSpeedKmh: 325,
    driveLabel: 'RWD · V8 Flat-Plane',
    cost: 6400,
    bodyHex: '#059669',
    neonHex: '#34d399',
  },
  {
    index: 7,
    brand: 'INGOLSTADT SPORT',
    modelName: 'RS6 Avant Performance',
    categoryLabel: 'Спорт-универсал',
    hp: 630,
    zeroToHundredSec: 3.4,
    topSpeedKmh: 305,
    driveLabel: 'Quattro · V8 4.0',
    cost: 4600,
    bodyHex: '#1e293b',
    neonHex: '#ef4444',
  },
  {
    index: 8,
    brand: 'STUTTGART E-PERF',
    modelName: 'Taycan Turbo S',
    categoryLabel: 'Электро-GT',
    hp: 761,
    zeroToHundredSec: 2.8,
    topSpeedKmh: 260,
    driveLabel: 'AWD · 800V Dual-Motor',
    cost: 4800,
    bodyHex: '#e2e8f0',
    neonHex: '#38bdf8',
  },
  {
    index: 9,
    brand: 'SOLIHULL BESPOKE',
    modelName: 'Range Rover SV V8',
    categoryLabel: 'Люкс-SUV',
    hp: 615,
    zeroToHundredSec: 4.5,
    topSpeedKmh: 261,
    driveLabel: 'AWD · V8 Twin-Turbo',
    cost: 4700,
    bodyHex: '#1e3a8a',
    neonHex: '#fbbf24',
  },
  {
    index: 10,
    brand: 'GAZOO RACING',
    modelName: 'GR Supra RZ 3.0',
    categoryLabel: 'Спорткупе',
    hp: 387,
    zeroToHundredSec: 4.1,
    topSpeedKmh: 265,
    driveLabel: 'RWD · I6 Turbo',
    cost: 3200,
    bodyHex: '#f97316',
    neonHex: '#ff00e5',
  },
  {
    index: 11,
    brand: 'CREWE GRAND TOURER',
    modelName: 'Continental GT Speed',
    categoryLabel: 'Гран-туризмо',
    hp: 659,
    zeroToHundredSec: 3.6,
    topSpeedKmh: 335,
    driveLabel: 'AWD · W12 6.0',
    cost: 5900,
    bodyHex: '#064e3b',
    neonHex: '#fde68a',
  },
  {
    index: 12,
    brand: 'WOKING CARBON',
    modelName: '720S Coupé V8',
    categoryLabel: 'Гиперкар',
    hp: 720,
    zeroToHundredSec: 2.9,
    topSpeedKmh: 341,
    driveLabel: 'RWD · M840T V8',
    cost: 7200,
    bodyHex: '#f43f5e',
    neonHex: '#00ffff',
  },
  {
    index: 13,
    brand: 'INGOLSTADT SPORT',
    modelName: 'R8 V10 Carbon',
    categoryLabel: 'Суперкар',
    hp: 620,
    zeroToHundredSec: 3.1,
    topSpeedKmh: 331,
    driveLabel: 'Quattro · V10 5.2',
    cost: 6100,
    bodyHex: '#334155',
    neonHex: '#ef4444',
  },
  {
    index: 14,
    brand: 'DETROIT MUSCLE',
    modelName: 'Charger SRT Hellcat',
    categoryLabel: 'Маслкар',
    hp: 717,
    zeroToHundredSec: 3.6,
    topSpeedKmh: 315,
    driveLabel: 'RWD · HEMI V8 6.2',
    cost: 4100,
    bodyHex: '#7c2d12',
    neonHex: '#f59e0b',
  },
  {
    index: 15,
    brand: 'STUTTGART MOTORSPORT',
    modelName: 'Cayenne Turbo GT',
    categoryLabel: 'Спорт-SUV',
    hp: 659,
    zeroToHundredSec: 3.3,
    topSpeedKmh: 305,
    driveLabel: 'AWD · V8 4.0',
    cost: 5100,
    bodyHex: '#f1f5f9',
    neonHex: '#38bdf8',
  },
  {
    index: 16,
    brand: 'AICHI FLAGSHIP',
    modelName: 'LC 500 Bespoke V8',
    categoryLabel: 'Гран-туризмо',
    hp: 477,
    zeroToHundredSec: 4.4,
    topSpeedKmh: 270,
    driveLabel: 'RWD · V8 5.0 NA',
    cost: 3800,
    bodyHex: '#991b1b',
    neonHex: '#fbbf24',
  },
  {
    index: 17,
    brand: 'BAVARIA MOTORSPORT',
    modelName: 'M3 GTR Street Spec',
    categoryLabel: 'Купе-легенда',
    hp: 490,
    zeroToHundredSec: 3.6,
    topSpeedKmh: 298,
    driveLabel: 'RWD · V8 4.0',
    cost: 4500,
    bodyHex: '#1d4ed8',
    neonHex: '#38bdf8',
  },
  {
    index: 18,
    brand: 'DETROIT LUXURY',
    modelName: 'Escalade-V Supercharged',
    categoryLabel: 'Флагман-SUV',
    hp: 682,
    zeroToHundredSec: 4.4,
    topSpeedKmh: 200,
    driveLabel: 'AWD · V8 6.2 SC',
    cost: 4400,
    bodyHex: '#090d16',
    neonHex: '#fbbf24',
  },
  {
    index: 19,
    brand: 'SEOUL GT STUDIO',
    modelName: 'Stinger GT AWD',
    categoryLabel: 'Фастбэк-GT',
    hp: 370,
    zeroToHundredSec: 4.7,
    topSpeedKmh: 270,
    driveLabel: 'AWD · V6 3.3 Bi-Turbo',
    cost: 2900,
    bodyHex: '#0284c7',
    neonHex: '#00ffff',
  },
];

export function getDealershipShowcaseRosterIndices(
  bx: number,
  bz: number,
  q: number
): number[] {
  const h = hashPlot(bx, bz, q, 733);
  const supercars = [0, 12, 6, 13, 5, 10];
  const grandTourers = [1, 11, 8, 16, 4, 17];
  const luxurySuvs = [2, 3, 9, 18, 15, 7];
  const specials = [14, 19, 5, 10, 8, 17, 7, 16];
  const p0 = supercars[h % supercars.length];
  const p1 = grandTourers[(h >>> 4) % grandTourers.length];
  const p2 = luxurySuvs[(h >>> 8) % luxurySuvs.length];
  let p3 = specials[(h >>> 12) % specials.length];
  for (let step = 0; step < specials.length; step++) {
    if (p3 !== p0 && p3 !== p1 && p3 !== p2) break;
    p3 = specials[((h >>> 12) + step + 1) % specials.length];
  }
  return [p0, p1, p2, p3];
}

/**
 * Returns active Car Wash nozzle world anchors for the 3D water/foam mist particle system!
 */
export function getPlotCarWashSprayAnchors(
  bx: number,
  bz: number,
  q: number
): Array<{ worldX: number; worldZ: number; rotY: number }> {
  const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
  if (!isCarWashArchetype(archIdx)) return [];
  const [qx, qz, qRot] = QUAD_OFFSETS[q];
  const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
  const cosR = Math.cos(qRot);
  const sinR = Math.sin(qRot);

  return [-9.7, -2.1, 5.5].map((bayLx) => ({
    worldX: blockCenterX + qx + bayLx * cosR,
    worldZ: blockCenterZ + qz - bayLx * sinR,
    rotY: qRot,
  }));
}

export interface SupermarketPedestrianAnchor {
  key: string;
  plotOriginX: number;
  plotOriginZ: number;
  cosR: number;
  sinR: number;
  qRot: number;
  chainName: string;
}

/**
 * Deterministic supermarket doorway & forecourt coordinate frames around the player
 * so shoppers with grocery bags/carts and hand-holding families walk directly out of supermarket doors!
 */
export function getNearbySupermarketPedestrianAnchors(
  playerX: number,
  playerZ: number,
  maxDist = 290
): SupermarketPedestrianAnchor[] {
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  const out: SupermarketPedestrianAnchor[] = [];
  const maxDistSq = maxDist * maxDist;

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        if (!isSupermarketArchetype(archIdx)) continue;
        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const plotOriginX = blockCenterX + qx;
        const plotOriginZ = blockCenterZ + qz;
        const ddx = plotOriginX - playerX;
        const ddz = plotOriginZ - playerZ;
        if (ddx * ddx + ddz * ddz > maxDistSq) continue;

        out.push({
          key: `${bx},${bz},${q}`,
          plotOriginX,
          plotOriginZ,
          cosR: Math.cos(qRot),
          sinR: Math.sin(qRot),
          qRot,
          chainName: getVenueChainName(archIdx),
        });
      }
    }
  }
  return out;
}

export interface AmbulanceSceneAnchor {
  key: string;
  kind: 'house_pickup' | 'hospital_dropoff';
  plotOriginX: number;
  plotOriginZ: number;
  cosR: number;
  sinR: number;
  qRot: number;
  doorLocalX: number;
  doorLocalZ: number;
  ambLocalX: number;
  ambLocalZ: number;
  ambLocalYaw: number;
}

/**
 * Deterministic anchors for live Paramedic + Wheeled Stretcher + Ambulance rescue scenes:
 * - Residential Houses (14, 15, 16): Paramedics wheel a patient out of the house entrance and load into the ambulance!
 * - City Hospital ER (26): Paramedics unload a patient from the ambulance and wheel them into the ER doors!
 */
export function getNearbyAmbulanceSceneAnchors(
  playerX: number,
  playerZ: number,
  maxDist = 560
): AmbulanceSceneAnchor[] {
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  const out: AmbulanceSceneAnchor[] = [];
  const maxDistSq = maxDist * maxDist;

  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        const isHosp = archIdx === 26;
        const isHouse = isResidentialHouseArchetype(archIdx);
        if (!isHosp && !isHouse) continue;
        // Deterministic subset of residential houses (~50%) + 100% of Hospitals so scenes feel authentic!
        if (isHouse && (hashPlot(bx, bz, q, 911) % 2) !== 0 && !(bx === 0 && bz === -1)) {
          continue;
        }

        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const plotOriginX = blockCenterX + qx;
        const plotOriginZ = blockCenterZ + qz;
        const ddx = plotOriginX - playerX;
        const ddz = plotOriginZ - playerZ;
        if (ddx * ddx + ddz * ddz > maxDistSq) continue;

        out.push({
          key: `${bx},${bz},${q}`,
          kind: isHosp ? 'hospital_dropoff' : 'house_pickup',
          plotOriginX,
          plotOriginZ,
          cosR: Math.cos(qRot),
          sinR: Math.sin(qRot),
          qRot,
          doorLocalX: isHosp ? 0 : 0,
          doorLocalZ: isHosp ? 6.2 : 11.4,
          ambLocalX: isHosp ? 4.8 : 4.2,
          ambLocalZ: isHosp ? 15.8 : 19.2,
          ambLocalYaw: -Math.PI / 2,
        });
      }
    }
  }

  out.sort((a, b) => {
    const da =
      (a.plotOriginX - playerX) * (a.plotOriginX - playerX) +
      (a.plotOriginZ - playerZ) * (a.plotOriginZ - playerZ);
    const db =
      (b.plotOriginX - playerX) * (b.plotOriginX - playerX) +
      (b.plotOriginZ - playerZ) * (b.plotOriginZ - playerZ);
    return da - db;
  });
  return out;
}

export type ServiceVehicleRole = 'fire_truck' | 'police_car' | 'ambulance' | 'taxi' | 'city_bus';

export interface ServiceBayTarget {
  zoneKey: string;
  role: ServiceVehicleRole;
  venueName: string;
  axis: 'ns' | 'ew';
  gridLine: number;
  travelSign: -1 | 1;
  entryAlong: number;
  exitAlong: number;
  dockWorldX: number;
  dockWorldZ: number;
  dockYaw: number;
}

/**
 * Returns frontage-road pull-in bays for moving Fire Trucks (27), Police Cars (28),
 * Ambulances (26 + residential houses 14..16), Taxis (29, 36, 37, 33), and City Buses (38, 36, 37)!
 */
export function getNearbyServiceBayTargets(
  playerX: number,
  playerZ: number,
  maxDist = 310
): ServiceBayTarget[] {
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  const out: ServiceBayTarget[] = [];
  const maxDistSq = maxDist * maxDist;

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        let role: ServiceVehicleRole | null = null;
        let dockLx = 0;
        let dockLz = 23.5;

        if (archIdx === 27) {
          role = 'fire_truck';
          dockLx = 0;
          dockLz = 16.5;
        } else if (archIdx === 28) {
          role = 'police_car';
          dockLx = 0;
          dockLz = 18.0;
        } else if (archIdx === 26 || archIdx === 14 || archIdx === 15 || archIdx === 16) {
          role = 'ambulance';
          dockLx = -3.8;
          dockLz = archIdx === 26 ? 19.5 : 22.8;
        } else if (
          archIdx === 29 ||
          archIdx === 36 ||
          archIdx === 37 ||
          archIdx === 33 ||
          archIdx === 45 ||
          archIdx === 46
        ) {
          role = 'taxi';
          dockLx = 0;
          dockLz = archIdx === 29 ? 17.5 : archIdx === 46 ? 19.2 : 22.5;
        } else if (archIdx === 38) {
          role = 'city_bus';
          dockLx = 0;
          dockLz = 18.5;
        }

        if (!role) continue;

        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const plotOriginX = blockCenterX + qx;
        const plotOriginZ = blockCenterZ + qz;
        const ddx = plotOriginX - playerX;
        const ddz = plotOriginZ - playerZ;
        if (ddx * ddx + ddz * ddz > maxDistSq) continue;

        const cosR = Math.cos(qRot);
        const sinR = Math.sin(qRot);
        const dockWorldX = plotOriginX + dockLx * cosR + dockLz * sinR;
        const dockWorldZ = plotOriginZ - dockLx * sinR + dockLz * cosR;
        // Exact frontage-road heading identity across all 4 quadrants: roadYaw = qRot - PI/2
        const dockYaw = qRot - Math.PI / 2;

        let axis: 'ns' | 'ew' = 'ns';
        let gridLine = bx;
        let travelSign: -1 | 1 = -1;
        let alongCenter = plotOriginZ;

        if (q === 0) {
          axis = 'ew';
          gridLine = bz;
          travelSign = 1;
          alongCenter = plotOriginX;
        } else if (q === 1) {
          axis = 'ns';
          gridLine = bx + 1;
          travelSign = 1;
          alongCenter = plotOriginZ;
        } else if (q === 2) {
          axis = 'ns';
          gridLine = bx;
          travelSign = -1;
          alongCenter = plotOriginZ;
        } else {
          axis = 'ew';
          gridLine = bz + 1;
          travelSign = -1;
          alongCenter = plotOriginX;
        }

        out.push({
          zoneKey: `${bx},${bz},${q}`,
          role,
          venueName: getVenueChainName(archIdx),
          axis,
          gridLine,
          travelSign,
          entryAlong: alongCenter - travelSign * 26.0,
          exitAlong: alongCenter + travelSign * 28.0,
          dockWorldX,
          dockWorldZ,
          dockYaw,
        });
      }
    }
  }
  return out;
}

/* ============================================================================
   6. O(1) UNIFIED VENUE OBB COLLISION RESOLVER & PIT-STOP / СТО ZONE QUERY
   ============================================================================ */

const ARCHETYPE_BOX_BOUNDS: ReadonlyArray<ReadonlyArray<[number, number, number, number]>> = [
  // 0: Aqua Car Wash 24/7
  [
    [-13.5, 0, 0.38, 8.35],
    [-5.9, 0, 0.38, 8.35],
    [1.7, 0, 0.38, 8.35],
    [9.3, 0, 0.38, 8.35],
    [13.2, 0, 2.7, 7.3],
  ],
  // 1: Night Club Pulse
  [[0, -1, 15.1, 12.2]],
  // 2: Gas Station Hypercharge
  [
    [0, -9.4, 12.2, 4.6],
    [-6, 5.5, 0.92, 3.0],
    [0, 5.5, 0.92, 3.0],
    [6, 5.5, 0.92, 3.0],
  ],
  // 3: Supermarket МАРКЕТ 24
  [],
  // 4: Star Burger Diner
  [[0, -3.5, 13.2, 8.2]],
  // 5: APEX TIRE & СТО
  [
    [0, -8.8, 16.9, 0.75],
    [-16.1, -1.0, 0.8, 8.0],
    [-0.6, -1.0, 0.78, 7.9],
    [13.7, -1.0, 2.9, 7.9],
    [-9.28, -1.5, 0.35, 0.45],
    [-6.32, -1.5, 0.35, 0.45],
    [5.6, -7.35, 1.1, 0.55],
  ],
  // 6: Velvet Lounge
  [[0, 0, 14.2, 12.2]],
  // 7: ПРОФИ СТО · ШИНЫ 24
  [
    [0, -8.8, 16.9, 0.75],
    [-16.1, -1.0, 0.8, 8.0],
    [-0.6, -1.0, 0.78, 7.9],
    [13.7, -1.0, 2.9, 7.9],
    [-9.28, -1.5, 0.35, 0.45],
    [-6.32, -1.5, 0.35, 0.45],
    [5.6, -7.35, 1.1, 0.55],
  ],
  // 8: Coffee & Bakery
  [[0, -2, 13.2, 10.2]],
  // 9: Cyber Tech + Pharmacy
  [[-0.2, 0, 16.8, 11.2]],
  // 10: Cinema Starlight
  [[0, -2, 16.2, 13.2]],
  // 11: Iron Gym
  [[0, -0.2, 15.2, 11.6]],
  // 12: Multi-Level Parking
  [
    [-3, 0, 13.1, 12.1],
    [12.5, 0, 5.3, 5.3],
  ],
  // 13: Cosmo Bowl
  [[0, -1, 16.1, 12.2]],
  // 14: Brick Residential (porch cheek walls, benches & urns collide while stairs/landings remain walkable)
  [
    [0, 0, 14.2, 10.2],
    [-1.68, 13.12, 0.14, 2.15],
    [1.68, 13.12, 0.14, 2.15],
    [-2.5, 12.42, 0.72, 0.28],
    [2.3, 12.42, 0.24, 0.24],
    [-12.0, 11.12, 0.68, 0.28],
    [-7.4, 11.12, 0.22, 0.22],
    [-13.2, 10.42, 0.85, 0.45],
  ],
  // 15: Terrace Apartments
  [
    [-4, -3, 12.2, 9.2],
    [8, 5, 7.2, 8.1],
    [-8.9, 7.12, 0.68, 0.28],
    [-4.3, 7.12, 0.22, 0.22],
    [6.32, 16.12, 0.14, 2.15],
    [9.68, 16.12, 0.14, 2.15],
    [5.5, 15.42, 0.72, 0.28],
    [10.3, 15.42, 0.24, 0.24],
  ],
  // 16: Mansard Boutique
  [
    [0, 0, 13.2, 10.2],
    [-1.28, 13.12, 0.14, 2.15],
    [2.08, 13.12, 0.14, 2.15],
    [-2.1, 12.42, 0.72, 0.28],
    [2.7, 12.42, 0.24, 0.24],
    [7.0, 11.12, 0.68, 0.28],
    [11.6, 11.12, 0.22, 0.22],
  ],
  // 17: Grand Hotel
  [[0, 0, 14.2, 11.2]],
  // 18: Business Tower
  [[0, 0, 13.2, 12.2]],
  // 19: Skybridge Towers
  [
    [-9.5, 0, 6.2, 9.2],
    [9.5, 0, 6.2, 9.2],
  ],
  // 20: EURO MARKET
  [],
  // 21: ГЛОБУС FRESH
  [],
  // 22: SEVER OIL Gas Station
  [
    [0, -9.4, 12.2, 4.6],
    [-6, 5.5, 0.92, 3.0],
    [0, 5.5, 0.92, 3.0],
    [6, 5.5, 0.92, 3.0],
  ],
  // 23: APEX FUEL 102 Gas Station
  [
    [0, -9.4, 12.2, 4.6],
    [-6, 5.5, 0.92, 3.0],
    [0, 5.5, 0.92, 3.0],
    [6, 5.5, 0.92, 3.0],
  ],
  // 24: FOAM LAB Car Wash
  [
    [-13.5, 0, 0.38, 8.35],
    [-5.9, 0, 0.38, 8.35],
    [1.7, 0, 0.38, 8.35],
    [9.3, 0, 0.38, 8.35],
    [13.2, 0, 2.7, 7.3],
  ],
  // 25: City Hall (Мэрия города) — portico steps open, only building & 6 columns collide
  [
    [0, -2.5, 16.6, 10.2],
    [-10.0, 8.8, 0.62, 0.62],
    [-6.0, 8.8, 0.62, 0.62],
    [-2.0, 8.8, 0.62, 0.62],
    [2.0, 8.8, 0.62, 0.62],
    [6.0, 8.8, 0.62, 0.62],
    [10.0, 8.8, 0.62, 0.62],
  ],
  // 26: City Hospital ER (Городская больница №1 — drive-through ER canopy open!)
  [
    [0, -4.0, 16.1, 9.1],
    [-8.2, 12.0, 0.45, 0.45],
    [8.2, 12.0, 0.45, 0.45],
  ],
  // 27: Fire Station №1 (Пожарная часть — center bay X in [-4.2..+4.2] open!)
  [
    [0, -7.2, 16.2, 1.2],
    [-10.4, -0.5, 5.8, 7.6],
    [10.4, -0.5, 5.8, 7.6],
  ],
  // 28: Police Precinct (Управление полиции)
  [
    [0, -3.5, 15.6, 8.6],
    [-8.8, 11.2, 0.45, 0.45],
    [8.8, 11.2, 0.45, 0.45],
  ],
  // 29: Taxi Depot (Служба такси)
  [
    [0, -6.5, 14.2, 6.2],
    [-10.5, 9.6, 0.45, 0.45],
    [10.5, 9.6, 0.45, 0.45],
  ],
  // 30: Napoli Pizzeria
  [[0, -2.2, 13.2, 9.8]],
  // 31: Aurora Beauty & SPA
  [[0, -1.2, 13.2, 10.0]],
  // 32: Olympia Sport Complex
  [[0, -1.0, 16.9, 12.1]],
  // 33: Galleria Plaza High-Rise Mall
  [[0, -1.5, 17.1, 11.1]],
  // 34: Kristall Jewelry House
  [[0, -1.2, 13.2, 10.0]],
  // 35: Central Bank
  [
    [0, -2.0, 15.2, 9.8],
    [13.8, 13.5, 1.9, 0.6],
  ],
  // 36: International Airport Terminal A + Parked Jet Airliner
  [
    [0, 0.5, 17.3, 7.6],
    [-3.5, -12.8, 12.0, 9.8],
  ],
  // 37: Central Railway Station + Platform Express Train
  [
    [0, 1.0, 16.6, 7.4],
    [0, -14.2, 17.2, 3.8],
  ],
  // 38: City Bus Terminal (covered bus bays open in front!)
  [[0, -7.2, 15.6, 5.8]],
  // 39: Eclipse Night Club + Roma Pizza
  [[0, -1.0, 16.9, 10.9]],
  // 40: Dental Clinic 24/7
  [[0, -1.5, 13.9, 9.9]],
  // 41: City Library / House of Books — walkable stylobate & front granite stairs
  [
    [0, -1.2, 15.0, 9.9],
    [-9.5, 9.8, 0.5, 0.5],
    [-5.7, 9.8, 0.5, 0.5],
    [-1.9, 9.8, 0.5, 0.5],
    [1.9, 9.8, 0.5, 0.5],
    [5.7, 9.8, 0.5, 0.5],
    [9.5, 9.8, 0.5, 0.5],
  ],
  // 42: Grand Steakhouse Restaurant & Drive-Thru — open center stair gap onto walkable summer dining deck
  [
    [-4.5, -2.0, 9.8, 9.6], // Main 2-story building
    [-10.45, 14.7, 3.15, 0.35], // Front-left balustrade & planter
    [-0.55, 14.7, 3.15, 0.35], // Front-right balustrade & planter
    [-13.55, 10.8, 0.2, 3.8], // Left glass rail
    [2.55, 10.8, 0.2, 3.8], // Right glass rail
    [13.2, 6.0, 0.8, 13.0], // Outer Drive-Thru curb / hedge median
  ],
  // 43: Sakura Ramen & Sushi
  [[0, -1.6, 13.6, 9.8]],
  // 44: 24/7 Pharmacy & Optical
  [[0, -1.4, 13.8, 9.9]],
  // 45: Premiere IMAX Cinema
  [[0, -2.0, 16.8, 11.9]],
  // 46: Royal Palace 5-Star Grand Hotel (+ Porte-Cochère pillars)
  [
    [0, -1.0, 15.7, 10.9],
    [-6.8, 15.1, 0.42, 0.42],
    [6.8, 15.1, 0.42, 0.42],
  ],
  // 47: Parisian Bakery & Patisserie
  [[0, -1.8, 13.2, 9.7]],
  // 48: Prestige Auto Gallery Dealership (Walk-In Open Glass Gallery + Open Right VIP Bay!)
  [
    [-6.7, -10.1, 9.9, 0.45],
    [-16.2, -3.0, 0.5, 7.45],
    [-13.1, 4.35, 3.45, 0.3],
    [-0.1, 4.35, 3.3, 0.3],
    [3.1, -6.4, 0.4, 3.6],
    [-13.6, -7.2, 1.5, 0.65],
    [-11.4, -1.6, 2.75, 2.75],
    [-2.2, -1.6, 2.75, 2.75],
    [9.2, -7.6, 5.9, 2.75],
    [14.6, -0.4, 0.72, 5.15],
  ],
  // 49: Hyper Motors Auto Store (Walk-In Open Glass Gallery + Open Right VIP Bay!)
  [
    [-6.7, -10.1, 9.9, 0.45],
    [-16.2, -3.0, 0.5, 7.45],
    [-13.1, 4.35, 3.45, 0.3],
    [-0.1, 4.35, 3.3, 0.3],
    [3.1, -6.4, 0.4, 3.6],
    [-13.6, -7.2, 1.5, 0.65],
    [-11.4, -1.6, 2.75, 2.75],
    [-2.2, -1.6, 2.75, 2.75],
    [9.2, -7.6, 5.9, 2.75],
    [14.6, -0.4, 0.72, 5.15],
  ],
  // 50: School №1 · Gymnasium (+ walkable ceremonial porch & step)
  [
    [0, -4.0, 15.3, 8.1],
    [0, 4.4, 4.8, 1.2],
    [-3.6, 6.2, 0.34, 0.34],
    [-1.2, 6.2, 0.34, 0.34],
    [1.2, 6.2, 0.34, 0.34],
    [3.6, 6.2, 0.34, 0.34],
  ],
  // 51: Kindergarten "Solnyshko" (+ 2 walkable covered outdoor play verandas, center gate open!)
  [
    [0, -4.2, 13.9, 7.2],
    [-10.4, 8.3, 3.0, 0.18],
    [-13.0, 12.7, 0.16, 0.16],
    [-7.8, 12.7, 0.16, 0.16],
    [10.4, 8.3, 3.0, 0.18],
    [7.8, 12.7, 0.16, 0.16],
    [13.0, 12.7, 0.16, 0.16],
  ],
  // 52: State University (+ walkable portico & granite steps)
  [
    [0, -4.2, 16.3, 8.8],
    [-8.0, 7.8, 0.48, 0.48],
    [-4.8, 7.8, 0.48, 0.48],
    [-1.6, 7.8, 0.48, 0.48],
    [1.6, 7.8, 0.48, 0.48],
    [4.8, 7.8, 0.48, 0.48],
    [8.0, 7.8, 0.48, 0.48],
  ],
  // 53: Amusement Park "Luna-Park" (Center VIP Drive-In Promenade lx in [-5.4..+5.4] 100% open!)
  [
    [-5.8, 15.6, 0.48, 0.48],
    [5.8, 15.6, 0.48, 0.48],
    [-9.6, -5.8, 4.5, 2.9],
    [-10.4, 8.2, 4.6, 4.6],
    [8.6, -3.8, 6.95, 5.95],
    [10.8, 10.6, 2.05, 1.55],
  ],
  // 54: Casino "Royal Fortune" (Porte-Cochère center lane lx in [-6.2..+6.2] open for player!)
  [
    [0, -3.2, 15.9, 9.5],
    [-6.8, 14.2, 0.45, 0.45],
    [6.8, 14.2, 0.45, 0.45],
  ],
  // 55: PC Club "Cyber Arena 24/7" (Front VIP Cyber Forecourt open for player!)
  [[0, -2.4, 15.2, 9.2]],
  // 56: Orthodox Cathedral (4-tier walkable granite stairs, belfry & side parapets)
  [
    [0, -2.0, 12.5, 11.0],
    [0, 8.5, 4.8, 4.3],
    [-6.0, 15.0, 0.25, 2.45],
    [6.0, 15.0, 0.25, 2.45],
    [-11.75, 17.5, 4.0, 0.38],
    [11.75, 17.5, 4.0, 0.38],
  ],
  // 57: Private Cottage (walkable porch & steps + open picket gate)
  [
    [-2.5, -1.5, 7.2, 6.6],
    [-4.1, 6.6, 0.14, 0.14],
    [-0.9, 6.6, 0.14, 0.14],
    [-10.0, 13.2, 5.5, 0.18],
    [3.2, 13.2, 2.7, 0.18],
    [13.5, 13.2, 2.1, 0.18],
  ],
  // 58: Two-Story Country House (walkable veranda & steps + open garden gate)
  [
    [-3.6, -2.0, 7.0, 6.8],
    [8.5, -1.0, 4.4, 5.8],
    [-6.6, 7.6, 0.14, 0.14],
    [-0.6, 7.6, 0.14, 0.14],
    [-10.3, 13.2, 5.2, 0.18],
    [1.2, 13.2, 3.2, 0.18],
    [14.0, 13.2, 1.5, 0.18],
  ],
  // 59: Grand Metropol
  [[0, -3.0, 15.9, 9.2]],
  // 60: Shawarma & Grill 24
  [[0, -1.5, 13.4, 9.1]],
  // 61: Trattoria "Уютный Дворик" (walkable veranda, steps & open front entrance)
  [
    [0, -2.0, 14.0, 9.5],
    [-7.25, 12.5, 4.55, 0.24],
    [7.25, 12.5, 4.55, 0.24],
    [-8.5, 9.5, 0.95, 0.95],
    [-3.0, 9.5, 0.95, 0.95],
    [3.0, 9.5, 0.95, 0.95],
    [8.5, 9.5, 0.95, 0.95],
  ],
  // 62: Milano Express Pizzeria (front patio apron clear!)
  [[0, -3.2, 13.5, 8.6]],
  // 63: Tokyo Cyber Slice Pizzeria (front patio apron clear!)
  [[0, -3.2, 13.4, 8.6]],
  // 64: Player City Garages Complex (Moto-Garage Left + Auto-Garage Right, 100% open portals!)
  [
    [0, -10.5, 16.7, 0.5],
    [-16.3, -2.5, 0.48, 8.2],
    [16.3, -2.5, 0.48, 8.2],
    [-0.6, -4.5, 0.42, 5.8],
    [-8.6, -9.4, 4.8, 0.6],
    [1.1, -9.1, 0.85, 0.6],
    [-0.6, 5.2, 0.52, 0.38],
  ],
  // 65: Country Dacha Estate (open garden walk + 2-bay garage open!)
  [
    [-8.8, -5.5, 6.1, 5.1],
    [8.7, -10.1, 7.5, 0.48],
    [1.4, -4.0, 0.45, 6.5],
    [16.0, -4.0, 0.45, 6.5],
    [-13.4, 12.6, 2.6, 0.22],
    [-2.8, 12.6, 3.9, 0.22],
  ],
  // 66: Auto Market «Ночной Базар» (open browsing lot + canopy posts + broker booth)
  [
    [13.3, -7.6, 2.45, 2.35],
    [-15.8, -10.8, 0.35, 0.35],
    [-5.2, -10.8, 0.35, 0.35],
    [5.2, -10.8, 0.35, 0.35],
    [15.8, -10.8, 0.35, 0.35],
    [-15.8, 0.6, 0.35, 0.35],
    [-5.2, 0.6, 0.35, 0.35],
    [5.2, 0.6, 0.35, 0.35],
    [15.8, 0.6, 0.35, 0.35],
  ],
];

export interface VenueCollisionResult {
  hit: boolean;
  resolvedX: number;
  resolvedZ: number;
  normalX: number;
  normalZ: number;
  hitLabel: string;
}

function pushOutLocalBox(
  lx: number,
  lz: number,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  radius: number
): { hit: boolean; newLx: number; newLz: number; nLx: number; nLz: number } {
  const dx = lx - cx;
  const dz = lz - cz;
  const ex = halfW + radius;
  const ez = halfD + radius;
  if (Math.abs(dx) >= ex || Math.abs(dz) >= ez) {
    return { hit: false, newLx: lx, newLz: lz, nLx: 0, nLz: 0 };
  }
  const penX = ex - Math.abs(dx);
  const penZ = ez - Math.abs(dz);
  if (penX < penZ) {
    const sgn = dx >= 0 ? 1 : -1;
    return { hit: true, newLx: cx + sgn * ex, newLz: lz, nLx: sgn, nLz: 0 };
  } else {
    const sgn = dz >= 0 ? 1 : -1;
    return { hit: true, newLx: lx, newLz: cz + sgn * ez, nLx: 0, nLz: sgn };
  }
}

export function resolveCityVenueCollisions(
  worldX: number,
  worldZ: number,
  bikeRadius = 0.52
): VenueCollisionResult {
  const bx = Math.floor(worldX / BLOCK_PITCH);
  const bz = Math.floor(worldZ / BLOCK_PITCH);
  if (isCanalBlock(bx, bz)) {
    return {
      hit: false,
      resolvedX: worldX,
      resolvedZ: worldZ,
      normalX: 0,
      normalZ: 0,
      hitLabel: '',
    };
  }
  const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

  const relBlockX = worldX - blockCenterX;
  const relBlockZ = worldZ - blockCenterZ;

  if (Math.abs(relBlockX) > 101 || Math.abs(relBlockZ) > 101) {
    return {
      hit: false,
      resolvedX: worldX,
      resolvedZ: worldZ,
      normalX: 0,
      normalZ: 0,
      hitLabel: '',
    };
  }

  // 0a. Collide with Block Sports Courts, Skate/BMX Ramps, Sandbox Playgrounds, Hot-Dog Stands & Vending Machines!
  const landColliders = getBlockLandscapeColliders(selectBlockLandscapeIndex(bx, bz));
  for (let i = 0; i < landColliders.length; i++) {
    const col = landColliders[i];
    const cdx = relBlockX - col.lx;
    const cdz = relBlockZ - col.lz;
    if (Math.abs(cdx) > 15 && Math.abs(cdz) > 15) continue;
    const cosC = Math.cos(col.rotY);
    const sinC = Math.sin(col.rotY);
    const ox = cdx * cosC - cdz * sinC;
    const oz = cdx * sinC + cdz * cosC;
    const cRes = pushOutLocalBox(ox, oz, 0, 0, col.halfW, col.halfD, bikeRadius);
    if (cRes.hit) {
      return {
        hit: true,
        resolvedX: blockCenterX + col.lx + cRes.newLx * cosC + cRes.newLz * sinC,
        resolvedZ: blockCenterZ + col.lz - cRes.newLx * sinC + cRes.newLz * cosC,
        normalX: cRes.nLx * cosC + cRes.nLz * sinC,
        normalZ: -cRes.nLx * sinC + cRes.nLz * cosC,
        hitLabel: col.label,
      };
    }
  }

  // 0b. Collide with Visible Roadside Billboard Support Columns & Street Lightboxes!
  const billboards = getBlockBillboardPlacements(bx, bz);
  for (let i = 0; i < billboards.length; i++) {
    const bb = billboards[i];
    if (!bb.visible) continue;
    const cosB = Math.cos(bb.rotY);
    const sinB = Math.sin(bb.rotY);
    const bdx = relBlockX - bb.localX;
    const bdz = relBlockZ - bb.localZ;
    if (Math.abs(bdx) > 9 && Math.abs(bdz) > 9) continue;
    const ox = bdx * cosB - bdz * sinB;
    const oz = bdx * sinB + bdz * cosB;

    if (bb.styleIdx === 2) {
      for (const legSgn of [-1, 1]) {
        const lRes = pushOutLocalBox(ox, oz, legSgn * 2.99, 0, 0.26, 0.26, bikeRadius);
        if (lRes.hit) {
          return {
            hit: true,
            resolvedX: blockCenterX + bb.localX + lRes.newLx * cosB + lRes.newLz * sinB,
            resolvedZ: blockCenterZ + bb.localZ - lRes.newLx * sinB + lRes.newLz * cosB,
            normalX: lRes.nLx * cosB + lRes.nLz * sinB,
            normalZ: -lRes.nLx * sinB + lRes.nLz * cosB,
            hitLabel: 'ОПОРА РЕКЛАМНОГО ЩИТА',
          };
        }
      }
    } else {
      const pCx = bb.styleIdx === 1 ? -6.15 : 0;
      const pHw = bb.styleIdx === 3 ? 1.52 : bb.styleIdx === 1 ? 0.95 : 1.1;
      const pHd = bb.styleIdx === 3 ? 0.38 : bb.styleIdx === 1 ? 0.95 : 1.1;
      const bRes = pushOutLocalBox(ox, oz, pCx, 0, pHw, pHd, bikeRadius);
      if (bRes.hit) {
        return {
          hit: true,
          resolvedX: blockCenterX + bb.localX + bRes.newLx * cosB + bRes.newLz * sinB,
          resolvedZ: blockCenterZ + bb.localZ - bRes.newLx * sinB + bRes.newLz * cosB,
          normalX: bRes.nLx * cosB + bRes.nLz * sinB,
          normalZ: -bRes.nLx * sinB + bRes.nLz * cosB,
          hitLabel: bb.styleIdx === 3 ? 'СИТИ-ФОРМАТ' : 'ОПОРА РЕКЛАМНОГО ЩИТА',
        };
      }
    }
  }

  for (let q = 0; q < 4; q++) {
    const [qx, qz, qRot] = QUAD_OFFSETS[q];
    const dx = relBlockX - qx;
    const dz = relBlockZ - qz;
    if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;

    const cosR = Math.cos(qRot);
    const sinR = Math.sin(qRot);
    let lx = dx * cosR - dz * sinR;
    let lz = dx * sinR + dz * cosR;

    const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
    const chainName = getVenueChainName(archIdx);

    // 1. Collide with all Ground-Level Parked 3D Garage & Fleet Cars on this plot!
    const parkedCars = getPlotParkedCarPlacements(bx, bz, q);
    for (let c = 0; c < parkedCars.length; c++) {
      const pc = parkedCars[c];
      if (pc.localY > 0.5) continue;
      const isHeavyFleet = pc.rosterIndex === 20 || pc.rosterIndex === 23 || pc.rosterIndex === 27;
      const carHalfW = isHeavyFleet ? 1.38 : 1.04;
      const carHalfD = isHeavyFleet ? 4.45 : 2.32;
      const res = pushOutLocalBox(lx, lz, pc.localX, pc.localZ, carHalfW, carHalfD, bikeRadius);
      if (res.hit) {
        lx = res.newLx;
        lz = res.newLz;
        return {
          hit: true,
          resolvedX: blockCenterX + qx + lx * cosR + lz * sinR,
          resolvedZ: blockCenterZ + qz - lx * sinR + lz * cosR,
          normalX: res.nLx * cosR + res.nLz * sinR,
          normalZ: -res.nLx * sinR + res.nLz * cosR,
          hitLabel: pc.label,
        };
      }
    }

    // 2. Collide with Supermarket or Venue Structure Bounds
    if (isSupermarketArchetype(archIdx)) {
      const marketBoxes: Array<[number, number, number, number, string]> = [
        [0, -6.9, 17.2, 11.15, `ВИТРИНА ${chainName}`],
        [-2.2, 5.3, 0.9, 1.25, `ВХОД ${chainName}`],
        [2.2, 5.3, 0.9, 1.25, `ВХОД ${chainName}`],
        [-12.8, 8.8, 2.35, 2.15, 'ТЕЛЕЖКИ СУПЕРМАРКЕТА'],
        [-7.5, 4.6, 3.05, 0.55, 'ПОСТОМАТ И ВИТРИНА'],
        [9.8, 4.6, 4.65, 0.55, 'БАНКОМАТ И АВТОМАТЫ'],
      ];

      for (const [cx, cz, hw, hd, lbl] of marketBoxes) {
        const res = pushOutLocalBox(lx, lz, cx, cz, hw, hd, bikeRadius);
        if (res.hit) {
          lx = res.newLx;
          lz = res.newLz;
          return {
            hit: true,
            resolvedX: blockCenterX + qx + lx * cosR + lz * sinR,
            resolvedZ: blockCenterZ + qz - lx * sinR + lz * cosR,
            normalX: res.nLx * cosR + res.nLz * sinR,
            normalZ: -res.nLx * sinR + res.nLz * cosR,
            hitLabel: lbl,
          };
        }
      }

      for (const bolX of [-7.4, -4.8, -2.4, 2.4, 4.8, 7.4]) {
        const bdx = lx - bolX;
        const bdz = lz - 8.2;
        const dist = Math.hypot(bdx, bdz);
        const minR = 0.16 + bikeRadius * 0.72;
        if (dist < minR) {
          const inv = dist > 0.001 ? 1 / dist : 0;
          const nlx = dist > 0.001 ? bdx * inv : 0;
          const nlz = dist > 0.001 ? bdz * inv : 1;
          lx = bolX + nlx * minR;
          lz = 8.2 + nlz * minR;
          return {
            hit: true,
            resolvedX: blockCenterX + qx + lx * cosR + lz * sinR,
            resolvedZ: blockCenterZ + qz - lx * sinR + lz * cosR,
            normalX: nlx * cosR + nlz * sinR,
            normalZ: -nlx * sinR + nlz * cosR,
            hitLabel: 'ЗАЩИТНЫЙ СТОЛБИК',
          };
        }
      }
    } else {
      const boxes = ARCHETYPE_BOX_BOUNDS[archIdx] || ARCHETYPE_BOX_BOUNDS[1];
      const boxLabel = isGasStationArchetype(archIdx)
        ? `КОЛОНКА ${chainName}`
        : isCarWashArchetype(archIdx)
          ? `ПОСТ ${chainName}`
          : isStoArchetype(archIdx)
            ? `БОКС ${chainName}`
            : `ФАСАД: ${chainName}`;

      for (let b = 0; b < boxes.length; b++) {
        const [cx, cz, hw, hd] = boxes[b];
        const res = pushOutLocalBox(lx, lz, cx, cz, hw, hd, bikeRadius);
        if (res.hit) {
          lx = res.newLx;
          lz = res.newLz;
          return {
            hit: true,
            resolvedX: blockCenterX + qx + lx * cosR + lz * sinR,
            resolvedZ: blockCenterZ + qz - lx * sinR + lz * cosR,
            normalX: res.nLx * cosR + res.nLz * sinR,
            normalZ: -res.nLx * sinR + res.nLz * cosR,
            hitLabel: boxLabel,
          };
        }
      }
    }
  }

  return {
    hit: false,
    resolvedX: worldX,
    resolvedZ: worldZ,
    normalX: 0,
    normalZ: 0,
    hitLabel: '',
  };
}

const RESIDENTIAL_PORCH_SPECS: Readonly<
  Record<number, ReadonlyArray<readonly [number, number, boolean]>>
> = {
  14: [
    [0, 10.02, true],
    [-9.6, 10.02, false],
  ],
  15: [
    [-6.5, 6.02, false],
    [8.0, 13.02, true],
  ],
  16: [
    [0.4, 10.02, true],
    [9.4, 10.02, false],
  ],
};

/**
 * Exact walkable concrete landing, stair tread, and threshold slab elevation
 * for multi-story residential building entrances (archetypes 14, 15, 16), plus
 * residential garage porch slabs (`residential_garages` courtyard).
 * Returns world-space Y or `null` when not standing on a residential porch/step.
 */
export function queryResidentialPorchElevation(
  worldX: number,
  worldZ: number
): number | null {
  const bx = Math.floor(worldX / BLOCK_PITCH);
  const bz = Math.floor(worldZ / BLOCK_PITCH);
  if (isCanalBlock(bx, bz)) return null;

  const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
  const relBlockX = worldX - blockCenterX;
  const relBlockZ = worldZ - blockCenterZ;
  if (Math.abs(relBlockX) > 100 || Math.abs(relBlockZ) > 100) return null;

  const PLOT_BASE_Y = 0.12;
  let bestY: number | null = null;
  const pushBest = (localTop: number) => {
    if (localTop <= 0) return;
    const y = PLOT_BASE_Y + localTop;
    if (bestY === null || y > bestY) bestY = y;
  };

  // 1. Courtyard residential_garages entrance porch & 5 steps (present in every city block!)
  const landIdx = selectBlockLandscapeIndex(bx, bz);
  {
    const gAnchX = landIdx % 2 === 0 ? -52.0 : 52.0;
    const gAnchZ = landIdx % 2 === 0 ? 22.0 : -22.0;
    const cosG = landIdx % 2 === 0 ? 1 : -1;
    const gdx = relBlockX - gAnchX;
    const gdz = relBlockZ - gAnchZ;
    const glx = gdx * cosG;
    const glz = gdz * cosG;
    if (Math.abs(glx - -8.5) <= 1.72) {
      if (glz >= 7.16 && glz <= 9.64) {
        pushBest(0.96);
      } else if (glz >= 5.52 && glz < 7.16) {
        const sIdx = Math.min(5, Math.max(1, Math.ceil(((7.2 - glz) / 1.8) * 5)));
        const stepTop = Math.max(0.08, 0.94 - sIdx * 0.17 + 0.045);
        pushBest(stepTop);
      }
    }
  }

  // 2. All 4 building quadrant plots (residential porches + civic/commercial/private stairs & terraces)
  for (let q = 0; q < 4; q++) {
    const [qx, qz, qRot] = QUAD_OFFSETS[q];
    const dx = relBlockX - qx;
    const dz = relBlockZ - qz;
    if (Math.abs(dx) > 26 || Math.abs(dz) > 26) continue;

    const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
    const cosR = Math.cos(qRot);
    const sinR = Math.sin(qRot);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;

    const porches = RESIDENTIAL_PORCH_SPECS[archIdx];
    if (porches) {
      for (let i = 0; i < porches.length; i++) {
        const [pX, pZ, elevated] = porches[i];
        if (Math.abs(lx - pX) > 1.66) continue;
        if (elevated) {
          if (lz >= pZ - 0.1 && lz <= pZ + 2.48) {
            pushBest(0.96);
          } else if (lz > pZ + 2.48 && lz <= pZ + 4.42) {
            const tStep = Math.max(0, Math.min(1, (lz - (pZ + 2.48)) / (4.42 - 2.48)));
            const stepIdx = Math.min(5, Math.max(1, Math.ceil(tStep * 5)));
            pushBest(Math.max(0.08, 0.94 - stepIdx * 0.18 + 0.045));
          }
        } else {
          if (lz >= pZ - 0.08 && lz <= pZ + 1.94) {
            pushBest(0.16);
          } else if (lz > pZ + 1.94 && lz <= pZ + 2.28) {
            const tRamp = 1 - (lz - (pZ + 1.94)) / 0.34;
            pushBest(Math.max(0, tRamp * 0.16));
          }
        }
      }
      continue;
    }

    if (archIdx === 25) {
      // City Hall: portico landing + 4 progressive granite steps
      if (Math.abs(lx) <= 13.05) {
        if (lz >= 5.0 && lz <= 8.85) {
          pushBest(1.1);
        } else if (lz > 8.85 && lz <= 11.88) {
          const st = Math.min(4, Math.max(1, Math.ceil((lz - 8.85) / 0.75)));
          pushBest(1.1 - st * 0.22);
        }
      }
    } else if (archIdx === 41) {
      // City Library: stylobate + 4 front granite stairs
      if (Math.abs(lx) <= 15.8 && lz >= -11.3 && lz <= 12.35) {
        pushBest(0.96);
      } else if (Math.abs(lx) <= 9.05 && lz > 12.35 && lz <= 14.85) {
        const st = Math.min(4, Math.max(1, Math.ceil((lz - 12.35) / 0.62)));
        pushBest(0.96 - st * 0.19);
      }
    } else if (archIdx === 42) {
      // Grand Steakhouse: elevated teak terrace + center steps
      if (lx >= -13.6 && lx <= 2.6 && lz >= 7.0 && lz <= 14.65) {
        pushBest(0.49);
      } else if (Math.abs(lx - -5.5) <= 1.95 && lz > 14.65 && lz <= 15.75) {
        pushBest(lz <= 15.25 ? 0.28 : 0.12);
      }
    } else if (archIdx === 50) {
      // School #1: ceremonial porch + front step
      if (Math.abs(lx) <= 4.3 && lz >= 5.5 && lz <= 8.65) {
        pushBest(lz <= 8.1 ? 0.35 : 0.18);
      }
    } else if (archIdx === 51) {
      // Kindergarten: 2 outdoor play veranda decks
      if (lz >= 8.2 && lz <= 13.0 && (Math.abs(lx - -10.4) <= 3.1 || Math.abs(lx - 10.4) <= 3.1)) {
        pushBest(0.11);
      }
    } else if (archIdx === 52) {
      // State University: classical portico + 2 wide steps
      if (Math.abs(lx) <= 10.4) {
        if (Math.abs(lx) <= 9.8 && lz >= 4.4 && lz <= 9.2) pushBest(0.63);
        else if (lz > 9.1 && lz <= 10.02) pushBest(0.44);
        else if (lz > 10.02 && lz <= 10.95) pushBest(0.22);
      }
    } else if (archIdx === 56) {
      // Orthodox Cathedral: 4-tier granite papert stairs
      if (lz >= 12.1 && lz <= 14.5 && Math.abs(lx) <= 5.4) pushBest(1.225);
      if (lz >= 13.5 && lz <= 15.5 && Math.abs(lx) <= 6.1) pushBest(0.875);
      if (lz >= 14.5 && lz <= 16.5 && Math.abs(lx) <= 6.8) pushBest(0.625);
      if (lz >= 15.5 && lz <= 17.55 && Math.abs(lx) <= 7.5) pushBest(0.375);
    } else if (archIdx === 57) {
      // Private Cottage: raised wooden porch + 3 progressive steps
      if (Math.abs(lx - -2.5) <= 1.92 && lz >= 4.5 && lz <= 7.12) {
        pushBest(0.8);
      } else if (Math.abs(lx - -2.5) <= 1.48 && lz > 7.12 && lz <= 8.38) {
        if (lz <= 7.52) pushBest(0.6);
        else if (lz <= 7.94) pushBest(0.4);
        else pushBest(0.2);
      }
    } else if (archIdx === 58) {
      // Two-Story Country House: veranda + 3 wooden steps
      if (Math.abs(lx - -3.6) <= 3.25 && lz >= 4.6 && lz <= 7.82) {
        pushBest(0.7);
      } else if (Math.abs(lx - -3.6) <= 1.62 && lz > 7.82 && lz <= 9.08) {
        if (lz <= 8.22) pushBest(0.52);
        else if (lz <= 8.64) pushBest(0.35);
        else pushBest(0.18);
      }
    } else if (archIdx === 61) {
      // Trattoria: wooden terrace veranda + 3 wide front steps
      if (Math.abs(lx) <= 12.0 && lz >= 6.4 && lz <= 12.62) {
        pushBest(0.7);
      } else if (Math.abs(lx) <= 2.72 && lz > 12.62 && lz <= 14.0) {
        if (lz <= 13.06) pushBest(0.52);
        else if (lz <= 13.52) pushBest(0.35);
        else pushBest(0.18);
      }
    } else if (archIdx === 65) {
      // Country Dacha Estate: walkable wooden veranda + 3 progressive steps
      if (Math.abs(lx - -8.8) <= 3.75 && lz >= 0.0 && lz <= 3.65) {
        pushBest(0.58);
      } else if (Math.abs(lx - -8.8) <= 1.75 && lz > 3.65 && lz <= 5.05) {
        if (lz <= 4.17) pushBest(0.42);
        else if (lz <= 4.6) pushBest(0.28);
        else pushBest(0.14);
      }
    }
  }

  return bestY;
}

export type InteractiveVenueKind =
  | 'none'
  | 'supermarket'
  | 'gas_station'
  | 'car_wash'
  | 'sto'
  | 'car_dealership'
  | 'player_garage'
  | 'country_dacha'
  | 'auto_market'
  | 'amusement_park'
  | 'casino'
  | 'cinema'
  | 'pc_club'
  | 'restaurant_drive_thru'
  | 'pizzeria';

export interface CityVenueZoneQuery {
  kind: InteractiveVenueKind;
  chainName: string;
  inForecourt: boolean;
  inServiceZone: boolean;
  zoneKey: string;
  exitWorldX: number;
  exitWorldZ: number;
  exitHeadingYaw: number;
  showroomRosterIndices?: number[];
}

/**
 * Unified spatial query for Supermarkets, Gas Stations, Car Washes, СТО, Car Dealerships,
 * plus Interactive Leisure Bonus Zones (Amusement Park, Casino, Cinema, PC Esports Club)!
 */
export function queryCityVenueZone(worldX: number, worldZ: number): CityVenueZoneQuery {
  const empty: CityVenueZoneQuery = {
    kind: 'none',
    chainName: '',
    inForecourt: false,
    inServiceZone: false,
    zoneKey: '',
    exitWorldX: worldX,
    exitWorldZ: worldZ,
    exitHeadingYaw: 0,
  };

  const bx = Math.floor(worldX / BLOCK_PITCH);
  const bz = Math.floor(worldZ / BLOCK_PITCH);
  if (isCanalBlock(bx, bz)) {
    return empty;
  }
  const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
  const relBlockX = worldX - blockCenterX;
  const relBlockZ = worldZ - blockCenterZ;

  if (Math.abs(relBlockX) > 100 || Math.abs(relBlockZ) > 100) {
    return empty;
  }

  for (let q = 0; q < 4; q++) {
    const [qx, qz, qRot] = QUAD_OFFSETS[q];
    const dx = relBlockX - qx;
    const dz = relBlockZ - qz;
    if (Math.abs(dx) > 38 || Math.abs(dz) > 38) continue;

    const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
    const cosR = Math.cos(qRot);
    const sinR = Math.sin(qRot);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    const chainName = getVenueChainName(archIdx);
    const zoneKey = `${bx},${bz},${q}`;

    const exitHeadingYaw = Math.atan2(-sinR, -cosR);

    if (isSupermarketArchetype(archIdx)) {
      if (lx >= -17.5 && lx <= 17.5 && lz >= 4.3 && lz <= 34.5) {
        const inServiceZone = lx >= -3.1 && lx <= 9.1 && lz >= 6.8 && lz <= 17.6;
        return {
          kind: 'supermarket',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isGasStationArchetype(archIdx)) {
      if (lx >= -17.5 && lx <= 17.5 && lz >= -3.5 && lz <= 24.0) {
        const inServiceZone = lx >= -5.1 && lx <= 10.8 && lz >= 0.5 && lz <= 10.5;
        return {
          kind: 'gas_station',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isCarWashArchetype(archIdx)) {
      if (lx >= -15.5 && lx <= 15.5 && lz >= -10.5 && lz <= 22.0) {
        const inServiceZone = lx >= -5.4 && lx <= 9.0 && lz >= -8.0 && lz <= 8.0;
        return {
          kind: 'car_wash',
          chainName,
          inForecourt: false,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isRestaurantDriveThruArchetype(archIdx)) {
      if (lx >= -16.5 && lx <= 15.5 && lz >= 0.0 && lz <= 24.5) {
        const inServiceZone = lx >= 5.5 && lx <= 12.5 && lz >= 1.5 && lz <= 16.5;
        return {
          kind: 'restaurant_drive_thru',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isStoArchetype(archIdx)) {
      if (lx >= -16.5 && lx <= 16.5 && lz >= -7.2 && lz <= 26.0) {
        const inServiceZone = lx >= 1.2 && lx <= 10.2 && lz >= -6.5 && lz <= 7.8;
        const exitLocalX = 5.6;
        const exitLocalZ = 9.5;
        return {
          kind: 'sto',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: blockCenterX + qx + exitLocalX * cosR + exitLocalZ * sinR,
          exitWorldZ: blockCenterZ + qz - exitLocalX * sinR + exitLocalZ * cosR,
          exitHeadingYaw,
        };
      }
    } else if (isCarDealershipArchetype(archIdx)) {
      if (lx >= -17.0 && lx <= 16.5 && lz >= -5.0 && lz <= 26.0) {
        const inServiceZone = lx >= 4.0 && lx <= 13.4 && lz >= -4.2 && lz <= 7.8;
        const exitLocalX = 8.8;
        const exitLocalZ = 12.2;
        return {
          kind: 'car_dealership',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: blockCenterX + qx + exitLocalX * cosR + exitLocalZ * sinR,
          exitWorldZ: blockCenterZ + qz - exitLocalX * sinR + exitLocalZ * cosR,
          exitHeadingYaw,
          showroomRosterIndices: getDealershipShowcaseRosterIndices(bx, bz, q),
        };
      }
    } else if (isAmusementParkArchetype(archIdx)) {
      if (lx >= -16.5 && lx <= 16.5 && lz >= 4.5 && lz <= 24.5) {
        const inServiceZone = lx >= -5.1 && lx <= 5.1 && lz >= 7.0 && lz <= 18.8;
        return {
          kind: 'amusement_park',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isCasinoArchetype(archIdx)) {
      if (lx >= -16.0 && lx <= 16.0 && lz >= 6.6 && lz <= 25.0) {
        const inServiceZone = lx >= -5.8 && lx <= 5.8 && lz >= 7.6 && lz <= 17.8;
        return {
          kind: 'casino',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isCinemaArchetype(archIdx)) {
      const minLz = archIdx === 10 ? 11.4 : 10.2;
      if (lx >= -16.0 && lx <= 16.0 && lz >= minLz && lz <= 24.5) {
        const inServiceZone = lx >= -7.6 && lx <= 7.6 && lz >= minLz + 0.4 && lz <= 19.2;
        return {
          kind: 'cinema',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isPcClubArchetype(archIdx)) {
      if (lx >= -15.5 && lx <= 15.5 && lz >= 7.0 && lz <= 24.5) {
        const inServiceZone = lx >= -7.2 && lx <= 7.2 && lz >= 7.8 && lz <= 18.2;
        return {
          kind: 'pc_club',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isPizzeriaArchetype(archIdx)) {
      const minLz = archIdx === 39 ? 10.4 : 8.2;
      if (lx >= -15.5 && lx <= 15.5 && lz >= minLz && lz <= 26.0) {
        const inServiceZone =
          archIdx === 39
            ? lx >= -2.5 && lx <= 15.0 && lz >= minLz + 0.4 && lz <= 24.5
            : lx >= -8.5 && lx <= 8.5 && lz >= minLz + 0.6 && lz <= 23.5;
        return {
          kind: 'pizzeria',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: worldX,
          exitWorldZ: worldZ,
          exitHeadingYaw,
        };
      }
    } else if (isPlayerGarageArchetype(archIdx)) {
      if (lx >= -16.5 && lx <= 16.5 && lz >= -10.2 && lz <= 22.5) {
        const inServiceZone = lx >= -15.6 && lx <= 15.6 && lz >= -9.5 && lz <= 11.5;
        return {
          kind: 'player_garage',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: blockCenterX + qx + 8.2 * cosR + 13.2 * sinR,
          exitWorldZ: blockCenterZ + qz - 8.2 * sinR + 13.2 * cosR,
          exitHeadingYaw,
        };
      }
    } else if (isCountryDachaArchetype(archIdx)) {
      if (lx >= -16.5 && lx <= 16.5 && lz >= -10.5 && lz <= 22.0) {
        const inServiceZone = lx >= -14.0 && lx <= 15.5 && lz >= -9.5 && lz <= 11.5;
        return {
          kind: 'country_dacha',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: blockCenterX + qx + 8.5 * cosR + 12.8 * sinR,
          exitWorldZ: blockCenterZ + qz - 8.5 * sinR + 12.8 * cosR,
          exitHeadingYaw,
        };
      }
    } else if (isAutoMarketArchetype(archIdx)) {
      if (lx >= -17.5 && lx <= 17.5 && lz >= -11.5 && lz <= 22.5) {
        const inServiceZone = lx >= -16.0 && lx <= 16.0 && lz >= -10.0 && lz <= 12.0;
        return {
          kind: 'auto_market',
          chainName,
          inForecourt: true,
          inServiceZone,
          zoneKey,
          exitWorldX: blockCenterX + qx + 6.0 * cosR + 14.5 * sinR,
          exitWorldZ: blockCenterZ + qz - 6.0 * sinR + 14.5 * cosR,
          exitHeadingYaw,
        };
      }
    }
  }

  return empty;
}

export interface ResidentialEntranceAnchor {
  key: string;
  approachWorldX: number;
  approachWorldZ: number;
  porchWorldX: number;
  porchWorldZ: number;
  doorWorldX: number;
  doorWorldZ: number;
  facingYaw: number;
  hasElevatedStairs: boolean;
  porchNum: number;
}

/**
 * Exact 3D world-space coordinates for a specific residential plot entrance (подъезд с домофоном)
 * so pizza deliveries, GPS waypoints, and exiting/returning 3D customers match the rendered stairs & door 1:1.
 */
export function getResidentialEntranceForPlot(
  bx: number,
  bz: number,
  q: number,
  porchIdx = 0
): ResidentialEntranceAnchor | null {
  const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
  if (!isResidentialHouseArchetype(archIdx)) return null;

  const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
  const [qx, qz, qRot] = QUAD_OFFSETS[q];
  const cosR = Math.cos(qRot);
  const sinR = Math.sin(qRot);

  const localPorches: ReadonlyArray<[number, number]> =
    archIdx === 14
      ? [
          [0, 10.02],
          [-9.6, 10.02],
        ]
      : archIdx === 15
        ? [
            [-6.5, 6.02],
            [8.0, 13.02],
          ]
        : [
            [0.4, 10.02],
            [9.4, 10.02],
          ];

  const safeIdx = ((porchIdx % localPorches.length) + localPorches.length) % localPorches.length;
  const [pLx, pLz] = localPorches[safeIdx];
  const toW = (lx: number, lz: number): [number, number] => [
    blockCenterX + qx + lx * cosR + lz * sinR,
    blockCenterZ + qz - lx * sinR + lz * cosR,
  ];
  // Street curb approach & rider handoff spot (lx, lz + 5.95 sits cleanly on pavement well clear of bottom steps & cheek walls!)
  const [appX, appZ] = toW(pLx, pLz + 5.95);
  const [porchX, porchZ] = toW(pLx, pLz + 1.05);
  const [doorX, doorZ] = toW(pLx - 0.15, pLz + 0.05);
  const hasElevatedStairs =
    archIdx === 14 ? safeIdx === 0 : archIdx === 15 ? safeIdx === 1 : safeIdx === 0;
  const inDirX = -sinR;
  const inDirZ = -cosR;

  return {
    key: `${bx},${bz},${q},${safeIdx}`,
    approachWorldX: appX,
    approachWorldZ: appZ,
    porchWorldX: porchX,
    porchWorldZ: porchZ,
    doorWorldX: doorX,
    doorWorldZ: doorZ,
    facingYaw: Math.atan2(inDirX, inDirZ),
    hasElevatedStairs,
    porchNum: safeIdx + 1,
  };
}

/**
 * Finds a real 3D multi-story residential entrance (подъезд с домофоном и козырьком)
 * for street-food & drink buyers walking all the way home from sidewalk kiosks!
 */
export function getNearestResidentialEntranceAnchor(
  fromWorldX: number,
  fromWorldZ: number,
  variantSalt = 0
): ResidentialEntranceAnchor | null {
  const centerBx = Math.floor(fromWorldX / BLOCK_PITCH);
  const centerBz = Math.floor(fromWorldZ / BLOCK_PITCH);
  const candidates: Array<{ dist: number; anchor: ResidentialEntranceAnchor }> = [];

  for (let radius = 1; radius <= 2; radius++) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (radius === 2 && Math.abs(dx) <= 1 && Math.abs(dz) <= 1) continue;
        const bx = centerBx + dx;
        const bz = centerBz + dz;
        const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
        const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

        for (let q = 0; q < 4; q++) {
          const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
          if (!isResidentialHouseArchetype(archIdx)) continue;

          const [qx, qz, qRot] = QUAD_OFFSETS[q];
          const cosR = Math.cos(qRot);
          const sinR = Math.sin(qRot);

          const localPorches: ReadonlyArray<[number, number]> =
            archIdx === 14
              ? [
                  [0, 10.02],
                  [-9.6, 10.02],
                ]
              : archIdx === 15
                ? [
                    [-6.5, 6.02],
                    [8.0, 13.02],
                  ]
                : [
                    [0.4, 10.02],
                    [9.4, 10.02],
                  ];

          for (let pIdx = 0; pIdx < localPorches.length; pIdx++) {
            const [pLx, pLz] = localPorches[pIdx];
            const toW = (lx: number, lz: number): [number, number] => [
              blockCenterX + qx + lx * cosR + lz * sinR,
              blockCenterZ + qz - lx * sinR + lz * cosR,
            ];
            const [appX, appZ] = toW(pLx, pLz + 5.95);
            const [porchX, porchZ] = toW(pLx, pLz + 1.05);
            const [doorX, doorZ] = toW(pLx - 0.15, pLz + 0.05);
            const dist = Math.hypot(porchX - fromWorldX, porchZ - fromWorldZ);
            if (dist < 22) continue;

            const hasElevatedStairs =
              archIdx === 14 ? pIdx === 0 : archIdx === 15 ? pIdx === 1 : pIdx === 0;

            // Facing into the подъезд (-localZ direction)
            const inDirX = -sinR;
            const inDirZ = -cosR;
            candidates.push({
              dist,
              anchor: {
                key: `${bx},${bz},${q},${pIdx}`,
                approachWorldX: appX,
                approachWorldZ: appZ,
                porchWorldX: porchX,
                porchWorldZ: porchZ,
                doorWorldX: doorX,
                doorWorldZ: doorZ,
                facingYaw: Math.atan2(inDirX, inDirZ),
                hasElevatedStairs,
                porchNum: pIdx + 1,
              },
            });
          }
        }
      }
    }
    if (candidates.length > 0) break;
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.dist - b.dist);
  const pickPool = Math.min(3, candidates.length);
  return candidates[Math.abs(variantSalt) % pickPool].anchor;
}

/**
 * Returns all real 3D residential building entrances (подъезды) in the active vicinity of the player
 */
export function getNearbyResidentialEntrances(
  playerX: number,
  playerZ: number,
  maxDist = 240
): ResidentialEntranceAnchor[] {
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  const maxDistSq = maxDist * maxDist;
  const out: ResidentialEntranceAnchor[] = [];

  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        if (!isResidentialHouseArchetype(archIdx)) continue;

        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const cosR = Math.cos(qRot);
        const sinR = Math.sin(qRot);

        const localPorches: ReadonlyArray<[number, number]> =
          archIdx === 14
            ? [
                [0, 10.02],
                [-9.6, 10.02],
              ]
            : archIdx === 15
              ? [
                  [-6.5, 6.02],
                  [8.0, 13.02],
                ]
              : [
                  [0.4, 10.02],
                  [9.4, 10.02],
                ];

        for (let pIdx = 0; pIdx < localPorches.length; pIdx++) {
          const [pLx, pLz] = localPorches[pIdx];
          const toW = (lx: number, lz: number): [number, number] => [
            blockCenterX + qx + lx * cosR + lz * sinR,
            blockCenterZ + qz - lx * sinR + lz * cosR,
          ];
          const [porchX, porchZ] = toW(pLx, pLz + 1.05);
          const ddx = porchX - playerX;
          const ddz = porchZ - playerZ;
          if (ddx * ddx + ddz * ddz > maxDistSq) continue;

          const [appX, appZ] = toW(pLx, pLz + 5.95);
          const [doorX, doorZ] = toW(pLx - 0.15, pLz + 0.05);
          const inDirX = -sinR;
          const inDirZ = -cosR;
          const hasElevatedStairs =
            archIdx === 14 ? pIdx === 0 : archIdx === 15 ? pIdx === 1 : pIdx === 0;

          out.push({
            key: `${bx},${bz},${q},${pIdx}`,
            approachWorldX: appX,
            approachWorldZ: appZ,
            porchWorldX: porchX,
            porchWorldZ: porchZ,
            doorWorldX: doorX,
            doorWorldZ: doorZ,
            facingYaw: Math.atan2(inDirX, inDirZ),
            hasElevatedStairs,
            porchNum: pIdx + 1,
          });
        }
      }

      // Also expose the courtyard residential_garages elevated подъезд in this block!
      const landIdx = selectBlockLandscapeIndex(bx, bz);
      const gAnchX = blockCenterX + (landIdx % 2 === 0 ? -52.0 : 52.0);
      const gAnchZ = blockCenterZ + (landIdx % 2 === 0 ? 22.0 : -22.0);
      const cosG = landIdx % 2 === 0 ? 1 : -1;
      const porchX = gAnchX + (-8.5) * cosG;
      const porchZ = gAnchZ + 7.75 * cosG;
      const gdx = porchX - playerX;
      const gdz = porchZ - playerZ;
      if (gdx * gdx + gdz * gdz <= maxDistSq) {
        out.push({
          key: `${bx},${bz},courtyard_garages`,
          approachWorldX: gAnchX + (-8.5) * cosG,
          approachWorldZ: gAnchZ + 3.75 * cosG,
          porchWorldX: porchX,
          porchWorldZ: porchZ,
          doorWorldX: gAnchX + (-8.88) * cosG,
          doorWorldZ: gAnchZ + 8.58 * cosG,
          facingYaw: landIdx % 2 === 0 ? 0 : Math.PI,
          hasElevatedStairs: true,
          porchNum: 1,
        });
      }
    }
  }

  return out;
}

export interface AmusementParkAnchor {
  key: string;
  plotOriginX: number;
  plotOriginZ: number;
  rotY: number;
  cosR: number;
  sinR: number;
}

export function getNearbyAmusementParkAnchors(
  playerX: number,
  playerZ: number,
  maxDist = 255
): AmusementParkAnchor[] {
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  const maxDistSq = maxDist * maxDist;
  const out: AmusementParkAnchor[] = [];

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
      for (let q = 0; q < 4; q++) {
        if (!isAmusementParkArchetype(selectBuildingArchetypeIndex(bx, bz, q))) continue;
        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const wx = blockCenterX + qx;
        const wz = blockCenterZ + qz;
        const ddx = wx - playerX;
        const ddz = wz - playerZ;
        if (ddx * ddx + ddz * ddz > maxDistSq) continue;
        out.push({
          key: `${bx},${bz},${q}`,
          plotOriginX: wx,
          plotOriginZ: wz,
          rotY: qRot,
          cosR: Math.cos(qRot),
          sinR: Math.sin(qRot),
        });
      }
    }
  }
  return out;
}

export interface RadarVenuePoi {
  key: string;
  kind: 'dealership' | 'service' | 'leisure' | 'cathedral' | 'restaurant' | 'pizzeria';
  worldX: number;
  worldZ: number;
}

/**
 * Returns nearby Car Dealerships, Rider Services (СТО, Gas Stations, Car Washes),
 * Interactive Leisure Landmarks, Orthodox Cathedrals, Restaurant & Drive-Thru complexes, and Pizzerias for the 2D GPS radar.
 */
export function getNearbyRadarVenuePois(
  playerX: number,
  playerZ: number,
  maxDist = 310
): RadarVenuePoi[] {
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  const maxDistSq = maxDist * maxDist;
  const out: RadarVenuePoi[] = [];

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        const isCathedral = archIdx === 56;
        const isPizzeria = !isCathedral && isPizzeriaArchetype(archIdx);
        const isRestaurant = !isCathedral && !isPizzeria && isRestaurantDriveThruArchetype(archIdx);
        const isDealer =
          !isCathedral &&
          !isPizzeria &&
          !isRestaurant &&
          (isCarDealershipArchetype(archIdx) || isAutoMarketArchetype(archIdx));
        const isService =
          !isCathedral &&
          !isPizzeria &&
          !isRestaurant &&
          !isDealer &&
          (isStoArchetype(archIdx) ||
            isGasStationArchetype(archIdx) ||
            isCarWashArchetype(archIdx) ||
            isPlayerGarageArchetype(archIdx) ||
            isCountryDachaArchetype(archIdx));
        const isLeisure =
          !isCathedral &&
          !isPizzeria &&
          !isRestaurant &&
          !isDealer &&
          !isService &&
          (isAmusementParkArchetype(archIdx) ||
            isCasinoArchetype(archIdx) ||
            isCinemaArchetype(archIdx) ||
            isPcClubArchetype(archIdx));
        if (!isDealer && !isService && !isLeisure && !isCathedral && !isRestaurant && !isPizzeria) {
          continue;
        }

        const [qx, qz] = QUAD_OFFSETS[q];
        const wx = blockCenterX + qx;
        const wz = blockCenterZ + qz;
        const ddx = wx - playerX;
        const ddz = wz - playerZ;
        if (ddx * ddx + ddz * ddz > maxDistSq) continue;

        out.push({
          key: `${bx},${bz},${q}`,
          kind: isCathedral
            ? 'cathedral'
            : isPizzeria
              ? 'pizzeria'
              : isRestaurant
                ? 'restaurant'
                : isDealer
                  ? 'dealership'
                  : isService
                    ? 'service'
                    : 'leisure',
          worldX: wx,
          worldZ: wz,
        });
      }
    }
  }
  return out;
}

export interface NearestGasStationAnchor {
  found: boolean;
  chainName: string;
  zoneKey: string;
  dockWorldX: number;
  dockWorldZ: number;
  headingYaw: number;
  distanceMeters: number;
}

/**
 * Finds the nearest gas station canopy fuel bay around the given world position
 * so empty-tank tow trucks and low-fuel GPS guidance can route directly under a pump roof.
 */
export function findNearestGasStationAnchor(
  playerX: number,
  playerZ: number,
  searchBlocksRadius = 3
): NearestGasStationAnchor {
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  let bestDist = Infinity;
  let best: NearestGasStationAnchor | null = null;

  for (let dz = -searchBlocksRadius; dz <= searchBlocksRadius; dz++) {
    for (let dx = -searchBlocksRadius; dx <= searchBlocksRadius; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        if (!isGasStationArchetype(archIdx)) continue;
        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const cosR = Math.cos(qRot);
        const sinR = Math.sin(qRot);
        // Center of gas_station canopy pump bay inside inServiceZone (lx in [-5.1..10.8], lz in [0.5..10.5])
        const localX = 2.6;
        const localZ = 5.4;
        const dockWorldX = blockCenterX + qx + localX * cosR + localZ * sinR;
        const dockWorldZ = blockCenterZ + qz - localX * sinR + localZ * cosR;
        const d = Math.hypot(dockWorldX - playerX, dockWorldZ - playerZ);
        if (d < bestDist) {
          bestDist = d;
          best = {
            found: true,
            chainName: getVenueChainName(archIdx),
            zoneKey: `${bx},${bz},${q}`,
            dockWorldX: Number(dockWorldX.toFixed(1)),
            dockWorldZ: Number(dockWorldZ.toFixed(1)),
            headingYaw: Math.atan2(-sinR, -cosR),
            distanceMeters: Math.round(d),
          };
        }
      }
    }
  }

  if (best) return best;

  return {
    found: false,
    chainName: 'HYPERCHARGE',
    zoneKey: '0,0,0',
    dockWorldX: Math.round(playerX),
    dockWorldZ: Math.round(playerZ),
    headingYaw: 0,
    distanceMeters: 0,
  };
}

export interface PlayerHomeAnchor {
  key: string;
  addressLabel: string;
  streetName: string;
  buildingNumber: string;
  porchNumber: number;
  floorNumber: number;
  apartmentNumber: number;
  approachWorldX: number;
  approachWorldZ: number;
  porchWorldX: number;
  porchWorldZ: number;
  doorWorldX: number;
  doorWorldZ: number;
  facingYaw: number;
  hasElevatedStairs: boolean;
}

const PLAYER_HOME_FALLBACK: PlayerHomeAnchor = {
  key: '0,-2,0,1',
  addressLabel: 'ул. Северный Бульвар, д. 12 · Подъезд 2 · Кв. 42',
  streetName: 'ул. Северный Бульвар',
  buildingNumber: 'д. 12',
  porchNumber: 2,
  floorNumber: 4,
  apartmentNumber: 42,
  approachWorldX: 85.6,
  approachWorldZ: -459.97,
  porchWorldX: 85.6,
  porchWorldZ: -455.07,
  doorWorldX: 85.75,
  doorWorldZ: -454.07,
  facingYaw: 0,
  hasElevatedStairs: false,
};

/**
 * Exact world-space entrance of the player's own multi-story apartment building
 * (block 0,-2, quadrant 0, clean porch 2 — ЖИЛОЙ ДОМ archIdx=14 right near Central Avenue).
 */
export function getPlayerHomeAnchor(): PlayerHomeAnchor {
  const ent = getResidentialEntranceForPlot(0, -2, 0, 1);
  if (!ent) return PLAYER_HOME_FALLBACK;
  return {
    key: ent.key,
    addressLabel: `ул. Северный Бульвар, д. 12 · Подъезд ${ent.porchNum} · Кв. 42`,
    streetName: 'ул. Северный Бульвар',
    buildingNumber: 'д. 12',
    porchNumber: ent.porchNum,
    floorNumber: 4,
    apartmentNumber: 42,
    approachWorldX: ent.approachWorldX,
    approachWorldZ: ent.approachWorldZ,
    porchWorldX: ent.porchWorldX,
    porchWorldZ: ent.porchWorldZ,
    doorWorldX: ent.doorWorldX,
    doorWorldZ: ent.doorWorldZ,
    facingYaw: ent.facingYaw,
    hasElevatedStairs: ent.hasElevatedStairs,
  };
}

export interface LivingNpcDestinationAnchor {
  key: string;
  kind: 'shop' | 'cafe' | 'park';
  label: string;
  worldX: number;
  worldZ: number;
  facingYaw: number;
}

/**
 * Real storefront, cafe/bakery/pizzeria, and park/plaza destinations around the given position
 * so living citizens walk from their own apartment porch to real venues and back home again.
 */
export function getNearbyLivingDestAnchors(
  centerX: number,
  centerZ: number,
  maxDist = 260
): LivingNpcDestinationAnchor[] {
  const centerBx = Math.floor(centerX / BLOCK_PITCH);
  const centerBz = Math.floor(centerZ / BLOCK_PITCH);
  const maxDistSq = maxDist * maxDist;
  const out: LivingNpcDestinationAnchor[] = [];

  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        let destKind: 'shop' | 'cafe' | 'park' | null = null;
        let localX = 0;
        let localZ = 16.4;

        if (isSupermarketArchetype(archIdx) || archIdx === 33 || archIdx === 44) {
          destKind = 'shop';
          localX = archIdx === 20 ? -1.4 : 0.8;
          localZ = 16.4;
        } else if (isPizzeriaArchetype(archIdx) || archIdx === 42 || archIdx === 43 || archIdx === 47) {
          destKind = 'cafe';
          localX = archIdx === 42 ? 2.5 : 0;
          localZ = 16.5;
        } else if (isAmusementParkArchetype(archIdx) || archIdx === 32 || archIdx === 41 || archIdx === 45) {
          destKind = 'park';
          localX = 1.6;
          localZ = 16.6;
        }
        if (!destKind) continue;

        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const cosR = Math.cos(qRot);
        const sinR = Math.sin(qRot);
        let wx = blockCenterX + qx + localX * cosR + localZ * sinR;
        let wz = blockCenterZ + qz - localX * sinR + localZ * cosR;
        const col = resolveCityVenueCollisions(wx, wz, 0.85);
        if (col.hit) {
          wx = col.resolvedX + col.normalX * 0.25;
          wz = col.resolvedZ + col.normalZ * 0.25;
        }
        const d2 = (wx - centerX) ** 2 + (wz - centerZ) ** 2;
        if (d2 > maxDistSq) continue;

        out.push({
          key: `${bx},${bz},${q}`,
          kind: destKind,
          label: getVenueChainName(archIdx),
          worldX: wx,
          worldZ: wz,
          facingYaw: Math.atan2(-sinR, -cosR),
        });
      }
    }
  }

  return out;
}

export type AtlasVenueCategory = 'residential' | 'food_shop' | 'service' | 'leisure' | 'civic';

export interface CityAtlasPlot {
  key: string;
  bx: number;
  bz: number;
  q: number;
  archIdx: number;
  category: AtlasVenueCategory;
  name: string;
  shortTag: string;
  worldX: number;
  worldZ: number;
  rotY: number;
  isSearchable: boolean;
}

export function getCityAtlasPlots(
  minBx: number,
  maxBx: number,
  minBz: number,
  maxBz: number
): CityAtlasPlot[] {
  const out: CityAtlasPlot[] = [];
  for (let bz = minBz; bz <= maxBz; bz++) {
    for (let bx = minBx; bx <= maxBx; bx++) {
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const worldX = blockCenterX + qx;
        const worldZ = blockCenterZ + qz;
        const name = getVenueChainName(archIdx);

        let category: AtlasVenueCategory = 'residential';
        let shortTag = '';
        let isSearchable = false;

        if (
          isResidentialHouseArchetype(archIdx) ||
          archIdx === 57 ||
          archIdx === 58 ||
          isCountryDachaArchetype(archIdx)
        ) {
          category = 'residential';
          shortTag = isCountryDachaArchetype(archIdx)
            ? 'Дача'
            : archIdx >= 57
              ? 'Частный дом'
              : 'Жилой дом';
          isSearchable = (bx === 0 && bz === -2 && q === 0) || isCountryDachaArchetype(archIdx);
        } else if (
          isGasStationArchetype(archIdx) ||
          isStoArchetype(archIdx) ||
          isCarWashArchetype(archIdx) ||
          isCarDealershipArchetype(archIdx) ||
          isPlayerGarageArchetype(archIdx) ||
          isAutoMarketArchetype(archIdx)
        ) {
          category = 'service';
          shortTag = isPlayerGarageArchetype(archIdx)
            ? 'Мой гараж'
            : isAutoMarketArchetype(archIdx)
              ? 'Авторынок'
              : isGasStationArchetype(archIdx)
                ? 'АЗС'
                : isStoArchetype(archIdx)
                  ? 'СТО'
                  : isCarWashArchetype(archIdx)
                    ? 'Мойка'
                    : 'Автосалон';
          isSearchable = true;
        } else if (
          isSupermarketArchetype(archIdx) ||
          isPizzeriaArchetype(archIdx) ||
          isRestaurantDriveThruArchetype(archIdx) ||
          archIdx === 33 ||
          archIdx === 43 ||
          archIdx === 44 ||
          archIdx === 47 ||
          archIdx === 59 ||
          archIdx === 60 ||
          archIdx === 61
        ) {
          category = 'food_shop';
          shortTag = isSupermarketArchetype(archIdx)
            ? 'Маркет'
            : isPizzeriaArchetype(archIdx)
              ? 'Пиццерия'
              : archIdx === 44
                ? 'Аптека'
                : archIdx === 33
                  ? 'ТРЦ'
                  : 'Кафе';
          isSearchable = true;
        } else if (
          isAmusementParkArchetype(archIdx) ||
          isCinemaArchetype(archIdx) ||
          isCasinoArchetype(archIdx) ||
          isPcClubArchetype(archIdx) ||
          archIdx === 31 ||
          archIdx === 32 ||
          archIdx === 41 ||
          archIdx === 46
        ) {
          category = 'leisure';
          shortTag = isAmusementParkArchetype(archIdx)
            ? 'Луна-Парк'
            : isCinemaArchetype(archIdx)
              ? 'Кино'
              : isCasinoArchetype(archIdx)
                ? 'Казино'
                : isPcClubArchetype(archIdx)
                  ? 'Киберклуб'
                  : archIdx === 32
                    ? 'Спорт'
                    : archIdx === 41
                      ? 'Библиотека'
                      : 'Досуг';
          isSearchable = true;
        } else {
          category = 'civic';
          shortTag =
            archIdx === 56
              ? 'Собор'
              : archIdx === 25
                ? 'Мэрия'
                : archIdx === 26
                  ? 'Больница'
                  : archIdx === 27
                    ? 'МЧС'
                    : archIdx === 28
                      ? 'Полиция'
                      : archIdx === 36
                        ? 'Аэропорт'
                        : archIdx === 37
                          ? 'Ж/Д Вокзал'
                          : archIdx === 38
                            ? 'Автовокзал'
                            : archIdx === 52
                              ? 'Университет'
                              : archIdx === 50
                                ? 'Школа'
                                : 'Объект';
          isSearchable =
            archIdx === 25 ||
            archIdx === 26 ||
            archIdx === 28 ||
            archIdx === 35 ||
            archIdx === 36 ||
            archIdx === 37 ||
            archIdx === 38 ||
            archIdx === 52 ||
            archIdx === 56;
        }

        out.push({
          key: `${bx},${bz},${q}`,
          bx,
          bz,
          q,
          archIdx,
          category,
          name,
          shortTag,
          worldX,
          worldZ,
          rotY: qRot,
          isSearchable,
        });
      }
    }
  }
  return out;
}

export interface BurgerVenueAnchor {
  key: string;
  archIdx: 4 | 42;
  label: string;
  plotOriginX: number;
  plotOriginZ: number;
  rotY: number;
  cosR: number;
  sinR: number;
  counterWorldX: number;
  counterWorldZ: number;
  facingYaw: number;
  queueAxisX: number;
  queueAxisZ: number;
  variant: number;
}

export function getNearbyBurgerVenueAnchors(
  centerX: number,
  centerZ: number,
  maxDist = 210
): BurgerVenueAnchor[] {
  const centerBx = Math.floor(centerX / BLOCK_PITCH);
  const centerBz = Math.floor(centerZ / BLOCK_PITCH);
  const maxDistSq = maxDist * maxDist;
  const out: Array<BurgerVenueAnchor & { distSq: number }> = [];

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;

      for (let q = 0; q < 4; q++) {
        const archIdx = selectBuildingArchetypeIndex(bx, bz, q);
        if (archIdx !== 4 && archIdx !== 42) continue;

        const [qx, qz, qRot] = QUAD_OFFSETS[q];
        const cosR = Math.cos(qRot);
        const sinR = Math.sin(qRot);
        const originX = blockCenterX + qx;
        const originZ = blockCenterZ + qz;
        const localCounterX = archIdx === 4 ? -1.6 : -5.5;
        const localCounterZ = archIdx === 4 ? 5.8 : 16.4;
        const counterWorldX = originX + localCounterX * cosR + localCounterZ * sinR;
        const counterWorldZ = originZ - localCounterX * sinR + localCounterZ * cosR;
        const ddx = counterWorldX - centerX;
        const ddz = counterWorldZ - centerZ;
        const distSq = ddx * ddx + ddz * ddz;
        if (distSq > maxDistSq) continue;

        out.push({
          key: `burger:${bx},${bz},${q}`,
          archIdx,
          label: getVenueChainName(archIdx),
          plotOriginX: originX,
          plotOriginZ: originZ,
          rotY: qRot,
          cosR,
          sinR,
          counterWorldX,
          counterWorldZ,
          facingYaw: Math.atan2(-sinR, -cosR),
          queueAxisX: sinR,
          queueAxisZ: cosR,
          variant: Math.abs(bx * 7 + bz * 13 + q),
          distSq,
        });
      }
    }
  }

  out.sort((a, b) => a.distSq - b.distSq);
  return out;
}

/* ============================================================================
   7. PLAYER GARAGES, COUNTRY DACHA & AUTO MARKET WORLD BAY COORDINATE REGISTRY
   ============================================================================ */

export const PLAYER_GARAGES_PLOT = { bx: 0, bz: -2, q: 3 } as const;
export const COUNTRY_DACHA_PLOT = { bx: 0, bz: -5, q: 2 } as const;
export const AUTO_MARKET_PLOT = { bx: -1, bz: -3, q: 3 } as const;

function plotLocalToWorld(
  bx: number,
  bz: number,
  q: number,
  lx: number,
  lz: number,
  localYaw = 0
): { worldX: number; worldZ: number; worldYaw: number } {
  const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
  const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
  const [qx, qz, qRot] = QUAD_OFFSETS[q];
  const cosR = Math.cos(qRot);
  const sinR = Math.sin(qRot);
  return {
    worldX: blockCenterX + qx + lx * cosR + lz * sinR,
    worldZ: blockCenterZ + qz - lx * sinR + lz * cosR,
    worldYaw: qRot + localYaw,
  };
}

export interface PropertyAnchor {
  key: string;
  label: string;
  worldX: number;
  worldZ: number;
  apronWorldX: number;
  apronWorldZ: number;
  facingYaw: number;
}

export function getPlayerGaragesAnchor(): PropertyAnchor {
  const c = plotLocalToWorld(PLAYER_GARAGES_PLOT.bx, PLAYER_GARAGES_PLOT.bz, PLAYER_GARAGES_PLOT.q, -0.6, 5.8, 0);
  const a = plotLocalToWorld(PLAYER_GARAGES_PLOT.bx, PLAYER_GARAGES_PLOT.bz, PLAYER_GARAGES_PLOT.q, 2.0, 14.5, 0);
  return {
    key: `${PLAYER_GARAGES_PLOT.bx},${PLAYER_GARAGES_PLOT.bz},${PLAYER_GARAGES_PLOT.q}`,
    label: 'Мой Мото- и Автогараж у дома',
    worldX: c.worldX,
    worldZ: c.worldZ,
    apronWorldX: a.worldX,
    apronWorldZ: a.worldZ,
    facingYaw: c.worldYaw,
  };
}

export function getCountryDachaAnchor(): PropertyAnchor {
  const c = plotLocalToWorld(COUNTRY_DACHA_PLOT.bx, COUNTRY_DACHA_PLOT.bz, COUNTRY_DACHA_PLOT.q, -8.8, 2.4, 0);
  const a = plotLocalToWorld(COUNTRY_DACHA_PLOT.bx, COUNTRY_DACHA_PLOT.bz, COUNTRY_DACHA_PLOT.q, 8.5, 13.5, 0);
  return {
    key: `${COUNTRY_DACHA_PLOT.bx},${COUNTRY_DACHA_PLOT.bz},${COUNTRY_DACHA_PLOT.q}`,
    label: 'Загородная дача на окраине',
    worldX: c.worldX,
    worldZ: c.worldZ,
    apronWorldX: a.worldX,
    apronWorldZ: a.worldZ,
    facingYaw: c.worldYaw,
  };
}

export function getDachaEntranceAnchor(): {
  porchWorldX: number;
  porchWorldZ: number;
  doorWorldX: number;
  doorWorldZ: number;
  facingYaw: number;
} {
  const { bx, bz, q } = COUNTRY_DACHA_PLOT;
  const porch = plotLocalToWorld(bx, bz, q, -8.8, 2.1, 0);
  const door = plotLocalToWorld(bx, bz, q, -8.8, 0.25, 0);
  return {
    porchWorldX: porch.worldX,
    porchWorldZ: porch.worldZ,
    doorWorldX: door.worldX,
    doorWorldZ: door.worldZ,
    facingYaw: door.worldYaw,
  };
}

export function getAutoMarketAnchor(): PropertyAnchor {
  const c = plotLocalToWorld(AUTO_MARKET_PLOT.bx, AUTO_MARKET_PLOT.bz, AUTO_MARKET_PLOT.q, 0, 1.5, 0);
  const a = plotLocalToWorld(AUTO_MARKET_PLOT.bx, AUTO_MARKET_PLOT.bz, AUTO_MARKET_PLOT.q, 4.0, 15.5, 0);
  return {
    key: `${AUTO_MARKET_PLOT.bx},${AUTO_MARKET_PLOT.bz},${AUTO_MARKET_PLOT.q}`,
    label: 'Авторынок «Ночной Базар»',
    worldX: c.worldX,
    worldZ: c.worldZ,
    apronWorldX: a.worldX,
    apronWorldZ: a.worldZ,
    facingYaw: c.worldYaw,
  };
}

export interface GarageBayWorldPose {
  bayId: string;
  zone: 'city_moto' | 'city_mobility' | 'city_auto' | 'dacha_auto' | 'auto_market' | 'dealership_vip';
  slotIndex: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  worldYaw: number;
}

export function getCityGarageBayPoses(): {
  motoBays: GarageBayWorldPose[];
  mobilityBays: GarageBayWorldPose[];
  autoBays: GarageBayWorldPose[];
  terminalPose: { worldX: number; worldZ: number; worldYaw: number };
} {
  const { bx, bz, q } = PLAYER_GARAGES_PLOT;
  const bikeXs = [-13.6, -10.6, -7.6, -4.6];
  const carXs = [3.2, 8.4, 13.4];
  const motoBays: GarageBayWorldPose[] = bikeXs.map((lx, idx) => {
    const p = plotLocalToWorld(bx, bz, q, lx, -4.2, 0.14);
    return {
      bayId: `city_moto_${idx}`,
      zone: 'city_moto',
      slotIndex: idx,
      worldX: p.worldX,
      worldY: 0.19,
      worldZ: p.worldZ,
      worldYaw: p.worldYaw,
    };
  });
  const mobilityBays: GarageBayWorldPose[] = bikeXs.map((lx, idx) => {
    const p = plotLocalToWorld(bx, bz, q, lx, 2.2, 0.1);
    return {
      bayId: `city_mobility_${idx}`,
      zone: 'city_mobility',
      slotIndex: idx,
      worldX: p.worldX,
      worldY: 0.19,
      worldZ: p.worldZ,
      worldYaw: p.worldYaw,
    };
  });
  const autoBays: GarageBayWorldPose[] = carXs.map((lx, idx) => {
    const p = plotLocalToWorld(bx, bz, q, lx, -3.4, 0);
    return {
      bayId: `city_auto_${idx}`,
      zone: 'city_auto',
      slotIndex: idx,
      worldX: p.worldX,
      worldY: 0.19,
      worldZ: p.worldZ,
      worldYaw: p.worldYaw,
    };
  });
  const apronExtra = plotLocalToWorld(bx, bz, q, 11.4, 11.4, -0.2);
  autoBays.push({
    bayId: 'city_auto_3',
    zone: 'city_auto',
    slotIndex: 3,
    worldX: apronExtra.worldX,
    worldY: 0.15,
    worldZ: apronExtra.worldZ,
    worldYaw: apronExtra.worldYaw,
  });
  const t = plotLocalToWorld(bx, bz, q, -0.6, 5.8, 0);
  return {
    motoBays,
    mobilityBays,
    autoBays,
    terminalPose: { worldX: t.worldX, worldZ: t.worldZ, worldYaw: t.worldYaw },
  };
}

export function getDachaGarageBayPoses(): {
  autoBays: GarageBayWorldPose[];
  porchPose: { worldX: number; worldY: number; worldZ: number; worldYaw: number };
} {
  const { bx, bz, q } = COUNTRY_DACHA_PLOT;
  const specs: Array<[number, number, number]> = [
    [5.2, -3.6, 0],
    [12.0, -3.6, 0],
    [9.2, 10.2, -0.22],
  ];
  const autoBays: GarageBayWorldPose[] = specs.map(([lx, lz, yaw], idx) => {
    const p = plotLocalToWorld(bx, bz, q, lx, lz, yaw);
    return {
      bayId: `dacha_auto_${idx}`,
      zone: 'dacha_auto',
      slotIndex: idx,
      worldX: p.worldX,
      worldY: 0.18,
      worldZ: p.worldZ,
      worldYaw: p.worldYaw,
    };
  });
  const porch = plotLocalToWorld(bx, bz, q, -8.8, 2.2, 0);
  return {
    autoBays,
    porchPose: { worldX: porch.worldX, worldY: 0.7, worldZ: porch.worldZ, worldYaw: porch.worldYaw },
  };
}

export function getAutoMarketBayPoses(): {
  lotBays: GarageBayWorldPose[];
  appraisalBay: GarageBayWorldPose;
  boothNpcPose: { worldX: number; worldZ: number; worldYaw: number };
} {
  const { bx, bz, q } = AUTO_MARKET_PLOT;
  const coords: Array<[number, number, number]> = [
    [-11.6, -5.6, 0.08],
    [-4.2, -5.6, -0.06],
    [3.2, -5.6, 0.05],
    [-10.8, 6.4, 0.18],
    [-2.2, 6.4, -0.15],
  ];
  const lotBays: GarageBayWorldPose[] = coords.map(([lx, lz, yaw], idx) => {
    const p = plotLocalToWorld(bx, bz, q, lx, lz, yaw);
    return {
      bayId: `market_lot_${idx}`,
      zone: 'auto_market',
      slotIndex: idx,
      worldX: p.worldX,
      worldY: 0.16,
      worldZ: p.worldZ,
      worldYaw: p.worldYaw,
    };
  });
  const app = plotLocalToWorld(bx, bz, q, 10.6, 6.4, -0.22);
  const npc = plotLocalToWorld(bx, bz, q, 11.4, -3.8, -0.35);
  return {
    lotBays,
    appraisalBay: {
      bayId: 'market_appraisal',
      zone: 'auto_market',
      slotIndex: 5,
      worldX: app.worldX,
      worldY: 0.16,
      worldZ: app.worldZ,
      worldYaw: app.worldYaw,
    },
    boothNpcPose: { worldX: npc.worldX, worldZ: npc.worldZ, worldYaw: npc.worldYaw },
  };
}

export function getDealershipInteriorPoses(bx: number, bz: number, q: number): {
  receptionNpcPose: { worldX: number; worldZ: number; worldYaw: number };
  vipTurntablePose: { worldX: number; worldY: number; worldZ: number; worldYaw: number };
} {
  const npc = plotLocalToWorld(bx, bz, q, -11.4, -5.6, 0.35);
  const vip = plotLocalToWorld(bx, bz, q, 8.8, 1.2, 0.25);
  return {
    receptionNpcPose: { worldX: npc.worldX, worldZ: npc.worldZ, worldYaw: npc.worldYaw },
    vipTurntablePose: {
      worldX: vip.worldX,
      worldY: 0.16,
      worldZ: vip.worldZ,
      worldYaw: vip.worldYaw,
    },
  };
}

