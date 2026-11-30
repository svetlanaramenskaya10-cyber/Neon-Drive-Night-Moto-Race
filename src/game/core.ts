import { TranslationKey } from './i18n';

export type CarChassisId =
  | 'lada_cyber'
  | 'ae86_neo'
  | 'bmw_m3_cyber'
  | 'cyber_2099'
  | 'dodge_charger'
  | 'cyber_moto'
  | 'mclaren_senna'
  | 'g_wagon'
  | 'lambo_urus'
  | 'mclaren_p1'
  | 'bentley_gt'
  | 'gtr_r35'
  | 'audi_r8_carbon'
  | 'koenigsegg_jesko'
  | 'porsche_911'
  | 'titan_2099'
  | 'pagani_huayra'
  | 'ferrari_458'
  | 'lambo_v12'
  | 'aston_valkyrie'
  | 'omega_zero'
  | 'ferrari_458_glb'
  | 'bmw_m4_comp'
  | 'merc_amg_gt'
  | 'audi_rs6_avant'
  | 'porsche_taycan'
  | 'lambo_huracan'
  | 'aston_db12'
  | 'mclaren_720s'
  | 'range_rover_sv'
  | 'porsche_cayenne'
  | 'cadillac_escalade'
  | 'bmw_x6m'
  | 'toyota_supra'
  | 'lexus_lc500'
  | 'honda_civic_tr'
  | 'kia_stinger_gt';

export type TrafficChassisId =
  | CarChassisId
  | 'city_bus'
  | 'trolleybus'
  | 'city_tram'
  | 'gazelle_marshrutka'
  | 'school_bus'
  | 'fire_truck'
  | 'ambulance'
  | 'taxi_cab'
  | 'taxi_econ'
  | 'taxi_biz'
  | 'wedding_limo'
  | 'mayor_limo'
  | 'mayor_escort'
  | 'atv_quad';

export type TrackBiomeId = 'night_city' | 'synth_sunset' | 'acid_sector';

export interface CarSpec {
  id: CarChassisId;
  name: string;
  brand: string;
  blacklistRival: string;
  classLabel: string;
  descKey: TranslationKey;
  plateText: string;
  price: number;
  defaultBodyColor: string;
  defaultNeonColor: string;
  defaultVinylColor: string;
  defaultVinylStyle: number;
  baseMaxSpeed: number; // m/s (multiply by 3.6 for KM/H)
  baseEngine: number;   // acceleration
  baseTurnRate: number; // rad/s
  baseNitroCap: number; // seconds of boost
  baseHull: number;     // max hit points in Race/Traffic mode
}

export const CAR_CATALOG: CarSpec[] = [
  {
    id: 'lada_cyber',
    name: 'LADA 2107 CLASSIC',
    brand: 'ВАЗ · Классика',
    blacklistRival: 'Этап 1 · Городской Старт',
    classLabel: 'Лёгкий старт · Стабильный седан',
    descKey: 'car_lada_cyber_desc',
    plateText: 'A 777 AA 77',
    price: 0,
    defaultBodyColor: '#d91d2f',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 42,   // ~151 km/h base (calm, very easy to control!)
    baseEngine: 24,
    baseTurnRate: 1.85,
    baseNitroCap: 4.5,
    baseHull: 4,
  },
  {
    id: 'ae86_neo',
    name: 'TOYOTA AE86 TRUENO',
    brand: 'Toyota · JDM Классика',
    blacklistRival: 'Этап 1 · Kenji Bushido',
    classLabel: 'Плавное управление · Купе',
    descKey: 'car_ae86_neo_desc',
    plateText: 'JDM 86 GT',
    price: 0,
    defaultBodyColor: '#dce3ec',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 44,   // ~158 km/h
    baseEngine: 25,
    baseTurnRate: 1.92,
    baseNitroCap: 4.6,
    baseHull: 4,
  },
  {
    id: 'bmw_m3_cyber',
    name: 'BMW M3 E46 GTR',
    brand: 'BMW · Легенда Carbon',
    blacklistRival: 'Этап 2 · Most Wanted GTR',
    classLabel: 'Спорт-купе · Идеальный баланс',
    descKey: 'car_bmw_m3_desc',
    plateText: 'MW • 01 • GTR',
    price: 750,
    defaultBodyColor: '#dce3ec',
    defaultNeonColor: '#38bdf8',
    defaultVinylColor: '#0284c7',
    defaultVinylStyle: 0,
    baseMaxSpeed: 48,   // ~173 km/h
    baseEngine: 28,
    baseTurnRate: 1.98,
    baseNitroCap: 5.0,
    baseHull: 4,
  },
  {
    id: 'cyber_2099',
    name: 'NEON DRIFT SENNA-X',
    brand: 'McLaren · Neon Drift Concept',
    blacklistRival: 'Этап 2 · Neon Drift #1',
    classLabel: 'Трековый гиперкар',
    descKey: 'car_cyber_2099_desc',
    plateText: 'NEON • 01',
    price: 950,
    defaultBodyColor: '#0284c7',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#f97316',
    defaultVinylStyle: 0,
    baseMaxSpeed: 52,   // ~187 km/h
    baseEngine: 30,
    baseTurnRate: 2.05,
    baseNitroCap: 5.4,
    baseHull: 4,
  },
  {
    id: 'dodge_charger',
    name: 'DODGE CHARGER R/T V8',
    brand: 'Dodge · 21st Street Muscle',
    blacklistRival: 'Этап 2 · Angie 21st Street',
    classLabel: 'Маслкар Каньона',
    descKey: 'car_dodge_charger_desc',
    plateText: 'V8 • HEMI',
    price: 1400,
    defaultBodyColor: '#334155',
    defaultNeonColor: '#ef4444',
    defaultVinylColor: '#eab308',
    defaultVinylStyle: 0,
    baseMaxSpeed: 50,   // ~180 km/h
    baseEngine: 31,
    baseTurnRate: 1.82,
    baseNitroCap: 5.2,
    baseHull: 5,
  },
  {
    id: 'cyber_moto',
    name: 'DUCATI / KAWASAKI Z',
    brand: 'Monaco · Супербайк 3D',
    blacklistRival: 'Этап 3 · Мото-Пилот',
    classLabel: 'Узкий силуэт · Маневренный',
    descKey: 'car_cyber_moto_desc',
    plateText: 'MC • 999',
    price: 1900,
    defaultBodyColor: '#d91d2f',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 55,   // ~198 km/h
    baseEngine: 34,
    baseTurnRate: 2.18,
    baseNitroCap: 5.6,
    baseHull: 4,
  },
  {
    id: 'mclaren_senna',
    name: 'MCLAREN SENNA GTR',
    brand: 'McLaren · Woking Track',
    blacklistRival: 'Этап 3 · Senna GTR #1',
    classLabel: 'Высокий прижим · Супер-руль',
    descKey: 'car_mclaren_senna_desc',
    plateText: 'MC • SENNA',
    price: 2600,
    defaultBodyColor: '#f97316',
    defaultNeonColor: '#38bdf8',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 64,   // ~230 km/h
    baseEngine: 39,
    baseTurnRate: 2.15,
    baseNitroCap: 6.8,
    baseHull: 4,
  },
  {
    id: 'g_wagon',
    name: 'MERCEDES G63 BRABUS',
    brand: 'Mercedes-AMG · Гелендваген',
    blacklistRival: 'Этап 3 · Dubai VIP G63',
    classLabel: 'Бронированный Люкс-Внедорожник',
    descKey: 'car_g_wagon_desc',
    plateText: 'KSA • G63',
    price: 2900,
    defaultBodyColor: '#334155',
    defaultNeonColor: '#eab308',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 54,   // ~194 km/h
    baseEngine: 32,
    baseTurnRate: 1.88,
    baseNitroCap: 5.6,
    baseHull: 6,
  },
  {
    id: 'lambo_urus',
    name: 'LAMBORGHINI URUS S',
    brand: 'Lamborghini · Супер-SUV',
    blacklistRival: 'Этап 3 · Dubai Performante',
    classLabel: 'Быстрый Люкс-Кроссовер',
    descKey: 'car_lambo_urus_desc',
    plateText: 'DUBAI • 77',
    price: 3600,
    defaultBodyColor: '#eab308',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 58,   // ~209 km/h
    baseEngine: 35,
    baseTurnRate: 1.98,
    baseNitroCap: 5.8,
    baseHull: 5,
  },
  {
    id: 'mclaren_p1',
    name: 'MCLAREN P1 / 765LT',
    brand: 'McLaren · Woking Ultimate',
    blacklistRival: 'Этап 4 · Apex P1',
    classLabel: 'Гибридный Трековый Гиперкар',
    descKey: 'car_mclaren_p1_desc',
    plateText: 'UK • P1 • GTR',
    price: 4200,
    defaultBodyColor: '#eab308',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 62,   // ~223 km/h
    baseEngine: 37,
    baseTurnRate: 2.1,
    baseNitroCap: 6.2,
    baseHull: 4,
  },
  {
    id: 'bentley_gt',
    name: 'BENTLEY CONTINENTAL GT',
    brand: 'Bentley · Monte Carlo W12',
    blacklistRival: 'Этап 4 · TFK Wolf',
    classLabel: 'Гран-Туризмо Монако',
    descKey: 'car_bentley_gt_desc',
    plateText: 'MC • 007 • MO',
    price: 4500,
    defaultBodyColor: '#065f46',
    defaultNeonColor: '#eab308',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 60,   // ~216 km/h
    baseEngine: 36,
    baseTurnRate: 1.96,
    baseNitroCap: 6.0,
    baseHull: 5,
  },
  {
    id: 'gtr_r35',
    name: 'NISSAN GT-R R35 NISMO',
    brand: 'Nissan · AWD Суперкар',
    blacklistRival: 'Этап 4 · Godzilla R35',
    classLabel: 'Полный привод · Супер-зацеп',
    descKey: 'car_gtr_r35_desc',
    plateText: 'GTR • NEON',
    price: 5200,
    defaultBodyColor: '#f97316',
    defaultNeonColor: '#38bdf8',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 61,   // ~220 km/h
    baseEngine: 37,
    baseTurnRate: 2.04,
    baseNitroCap: 6.1,
    baseHull: 4,
  },
  {
    id: 'audi_r8_carbon',
    name: 'AUDI R8 LE MANS CARBON',
    brand: 'Audi · Босс Дариус (Carbon)',
    blacklistRival: 'Этап 4 · Босс Дариус',
    classLabel: 'Легенда NFS Carbon',
    descKey: 'car_audi_r8_desc',
    plateText: 'CARBON • 01',
    price: 6200,
    defaultBodyColor: '#d91d2f',
    defaultNeonColor: '#ef4444',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 63,   // ~227 km/h
    baseEngine: 38,
    baseTurnRate: 2.08,
    baseNitroCap: 6.4,
    baseHull: 5,
  },
  {
    id: 'koenigsegg_jesko',
    name: 'KOENIGSEGG JESKO ABSOLUT',
    brand: 'Koenigsegg · Ängelholm Aero',
    blacklistRival: 'Этап 5 · Nordic Hyper #1',
    classLabel: 'Шведский Мегакар',
    descKey: 'car_koenigsegg_jesko_desc',
    plateText: 'SWE • JESKO',
    price: 7000,
    defaultBodyColor: '#dce3ec',
    defaultNeonColor: '#10b981',
    defaultVinylColor: '#f97316',
    defaultVinylStyle: 0,
    baseMaxSpeed: 68,   // ~245 km/h
    baseEngine: 41,
    baseTurnRate: 2.12,
    baseNitroCap: 7.0,
    baseHull: 4,
  },
  {
    id: 'porsche_911',
    name: 'PORSCHE 911 TURBO S',
    brand: 'Porsche · Monte Carlo Coupe',
    blacklistRival: 'Этап 4 · Baron 911',
    classLabel: 'Эталон управляемости',
    descKey: 'car_porsche_911_desc',
    plateText: 'MC • 911 • S',
    price: 7400,
    defaultBodyColor: '#dce3ec',
    defaultNeonColor: '#38bdf8',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 64,   // ~230 km/h
    baseEngine: 39,
    baseTurnRate: 2.14,
    baseNitroCap: 6.5,
    baseHull: 4,
  },
  {
    id: 'titan_2099',
    name: 'TESLA CYBERTRUCK X',
    brand: 'Tesla · Броне-Титан',
    blacklistRival: 'Этап 4 · Heavy Titan',
    classLabel: 'Тяжёлый экзоскелет (+2 Броня)',
    descKey: 'car_titan_2099_desc',
    plateText: 'TITAN • X',
    price: 7800,
    defaultBodyColor: '#64748b',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 60,   // ~216 km/h
    baseEngine: 36,
    baseTurnRate: 1.88,
    baseNitroCap: 6.3,
    baseHull: 6,
  },
  {
    id: 'pagani_huayra',
    name: 'PAGANI HUAYRA R V12',
    brand: 'Pagani · Carbo-Titanium',
    blacklistRival: 'Этап 5 · Modena Atelier',
    classLabel: 'Итальянский V12 Гиперкар',
    descKey: 'car_pagani_huayra_desc',
    plateText: 'IT • PAGANI',
    price: 8600,
    defaultBodyColor: '#64748b',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#eab308',
    defaultVinylStyle: 0,
    baseMaxSpeed: 67,   // ~241 km/h
    baseEngine: 40,
    baseTurnRate: 2.15,
    baseNitroCap: 7.0,
    baseHull: 4,
  },
  {
    id: 'ferrari_458',
    name: 'FERRARI 458 ITALIA V8',
    brand: 'Ferrari · Maranello Rosso',
    blacklistRival: 'Этап 5 · Maranello #1',
    classLabel: 'Итальянский Суперкар V8',
    descKey: 'car_ferrari_458_desc',
    plateText: 'IT • 458 • GT',
    price: 9200,
    defaultBodyColor: '#d91d2f',
    defaultNeonColor: '#ef4444',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 66,   // ~238 km/h
    baseEngine: 40,
    baseTurnRate: 2.14,
    baseNitroCap: 6.8,
    baseHull: 4,
  },
  {
    id: 'lambo_v12',
    name: 'LAMBO AVENTADOR SVJ',
    brand: 'Lamborghini · Royal V12',
    blacklistRival: 'Этап 5 · Gold SVJ',
    classLabel: 'Королевский V12 Экзотик',
    descKey: 'car_lambo_v12_desc',
    plateText: 'KSA • 1 • SVJ',
    price: 10200,
    defaultBodyColor: '#eab308',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 67,   // ~241 km/h
    baseEngine: 41,
    baseTurnRate: 2.12,
    baseNitroCap: 7.0,
    baseHull: 5,
  },
  {
    id: 'aston_valkyrie',
    name: 'ASTON MARTIN VALKYRIE',
    brand: 'Aston Martin · AMR Track Pro',
    blacklistRival: 'Этап 5 · Valkyrie F1',
    classLabel: 'Болид Формулы-1 для дорог',
    descKey: 'car_aston_valkyrie_desc',
    plateText: 'AMR • 001',
    price: 11500,
    defaultBodyColor: '#065f46',
    defaultNeonColor: '#10b981',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 70,   // ~252 km/h
    baseEngine: 42,
    baseTurnRate: 2.2,
    baseNitroCap: 7.4,
    baseHull: 4,
  },
  {
    id: 'omega_zero',
    name: 'BUGATTI CHIRON W16',
    brand: 'Bugatti · Король Дубая и Монако',
    blacklistRival: 'Финальный Босс · Chiron #1',
    classLabel: 'Королевский Гиперкар W16',
    descKey: 'car_omega_zero_desc',
    plateText: 'DUBAI • 1',
    price: 12500,
    defaultBodyColor: '#0284c7',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 72,   // ~259 km/h base (320+ km/h with full upgrades!)
    baseEngine: 44,
    baseTurnRate: 2.16,
    baseNitroCap: 7.6,
    baseHull: 5,
  },
  {
    id: 'ferrari_458_glb',
    name: 'FERRARI 458 ITALIA 3D',
    brand: 'Ferrari · Original Three.js 3D',
    blacklistRival: 'Спец-серия · Maranello CAD',
    classLabel: 'Эталон 3D · Лак Clearcoat',
    descKey: 'car_ferrari_458_glb_desc',
    plateText: 'F458 • IT',
    price: 0,
    defaultBodyColor: '#dc2626',
    defaultNeonColor: '#ef4444',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 67,
    baseEngine: 41,
    baseTurnRate: 2.16,
    baseNitroCap: 7.0,
    baseHull: 4,
  },
  {
    id: 'honda_civic_tr',
    name: 'HONDA CIVIC TYPE R',
    brand: 'Honda · JDM Hot-Hatch',
    blacklistRival: 'Иномарки · Suzuka Spec',
    classLabel: 'Хот-хэтч · Острый руль',
    descKey: 'car_honda_civic_tr_desc',
    plateText: 'TYPE • R',
    price: 0,
    defaultBodyColor: '#dce3ec',
    defaultNeonColor: '#ef4444',
    defaultVinylColor: '#dc2626',
    defaultVinylStyle: 0,
    baseMaxSpeed: 49,
    baseEngine: 29,
    baseTurnRate: 2.06,
    baseNitroCap: 5.0,
    baseHull: 4,
  },
  {
    id: 'kia_stinger_gt',
    name: 'KIA STINGER GT V6',
    brand: 'Kia · Fastback AWD',
    blacklistRival: 'Иномарки · Seoul GT',
    classLabel: 'Фастбэк · Полный привод',
    descKey: 'car_kia_stinger_gt_desc',
    plateText: 'GT • 370',
    price: 450,
    defaultBodyColor: '#dc2626',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 51,
    baseEngine: 30,
    baseTurnRate: 1.98,
    baseNitroCap: 5.2,
    baseHull: 5,
  },
  {
    id: 'toyota_supra',
    name: 'TOYOTA GR SUPRA A90',
    brand: 'Toyota · Gazoo Racing',
    blacklistRival: 'Иномарки · Shibuya Drift',
    classLabel: 'Спорт-купе · Король дрифта',
    descKey: 'car_toyota_supra_desc',
    plateText: 'GR • SUPRA',
    price: 650,
    defaultBodyColor: '#eab308',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 55,
    baseEngine: 33,
    baseTurnRate: 2.08,
    baseNitroCap: 5.6,
    baseHull: 4,
  },
  {
    id: 'bmw_m4_comp',
    name: 'BMW M4 COMPETITION',
    brand: 'BMW · M Power G82',
    blacklistRival: 'Иномарки · Munich M-Club',
    classLabel: 'Немецкое би-турбо купе',
    descKey: 'car_bmw_m4_comp_desc',
    plateText: 'M4 • COMP',
    price: 850,
    defaultBodyColor: '#16a34a',
    defaultNeonColor: '#10b981',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 58,
    baseEngine: 35,
    baseTurnRate: 2.06,
    baseNitroCap: 5.8,
    baseHull: 4,
  },
  {
    id: 'lexus_lc500',
    name: 'LEXUS LC 500 V8',
    brand: 'Lexus · Bespoke GT',
    blacklistRival: 'Иномарки · Tokyo Ginza',
    classLabel: 'Люкс Гран-Туризмо',
    descKey: 'car_lexus_lc500_desc',
    plateText: 'LC • 500',
    price: 950,
    defaultBodyColor: '#2563eb',
    defaultNeonColor: '#38bdf8',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 57,
    baseEngine: 34,
    baseTurnRate: 2.0,
    baseNitroCap: 5.8,
    baseHull: 5,
  },
  {
    id: 'bmw_x6m',
    name: 'BMW X6 M COMPETITION',
    brand: 'BMW · Кросс-Купе V8',
    blacklistRival: 'Иномарки · Autobahn SUV',
    classLabel: 'Мощный Спорт-Кроссовер',
    descKey: 'car_bmw_x6m_desc',
    plateText: 'X6M • COMP',
    price: 1100,
    defaultBodyColor: '#0891b2',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 56,
    baseEngine: 34,
    baseTurnRate: 1.94,
    baseNitroCap: 5.7,
    baseHull: 5,
  },
  {
    id: 'cadillac_escalade',
    name: 'CADILLAC ESCALADE-V',
    brand: 'Cadillac · V-Series 682 HP',
    blacklistRival: 'Иномарки · VIP Convoy',
    classLabel: 'Тяжёлый Люкс-SUV (+2 Броня)',
    descKey: 'car_cadillac_escalade_desc',
    plateText: 'ESCALADE V',
    price: 1250,
    defaultBodyColor: '#334155',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 54,
    baseEngine: 33,
    baseTurnRate: 1.86,
    baseNitroCap: 5.8,
    baseHull: 6,
  },
  {
    id: 'range_rover_sv',
    name: 'RANGE ROVER SV',
    brand: 'Land Rover · Autobiography',
    blacklistRival: 'Иномарки · Mayfair VIP',
    classLabel: 'Британский Флагман SUV',
    descKey: 'car_range_rover_sv_desc',
    plateText: 'ROVER • SV',
    price: 1350,
    defaultBodyColor: '#b45309',
    defaultNeonColor: '#eab308',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 55,
    baseEngine: 33,
    baseTurnRate: 1.9,
    baseNitroCap: 5.8,
    baseHull: 6,
  },
  {
    id: 'porsche_cayenne',
    name: 'PORSCHE CAYENNE GT',
    brand: 'Porsche · Turbo GT SUV',
    blacklistRival: 'Иномарки · Weissach SUV',
    classLabel: 'Рекордный Купе-Внедорожник',
    descKey: 'car_porsche_cayenne_desc',
    plateText: 'CAYENNE GT',
    price: 1450,
    defaultBodyColor: '#64748b',
    defaultNeonColor: '#38bdf8',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 59,
    baseEngine: 36,
    baseTurnRate: 2.0,
    baseNitroCap: 6.0,
    baseHull: 5,
  },
  {
    id: 'audi_rs6_avant',
    name: 'AUDI RS6 AVANT',
    brand: 'Audi Sport · Quattro V8',
    blacklistRival: 'Иномарки · Autobahn King',
    classLabel: 'Супер-универсал 305+ км/ч',
    descKey: 'car_audi_rs6_avant_desc',
    plateText: 'RS6 • AVT',
    price: 1600,
    defaultBodyColor: '#334155',
    defaultNeonColor: '#ef4444',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 62,
    baseEngine: 38,
    baseTurnRate: 2.04,
    baseNitroCap: 6.2,
    baseHull: 5,
  },
  {
    id: 'porsche_taycan',
    name: 'PORSCHE TAYCAN TURBO GT',
    brand: 'Porsche · Weissach Electric',
    blacklistRival: 'Иномарки · Electro Apex',
    classLabel: 'Электро-гиперседан AWD',
    descKey: 'car_porsche_taycan_desc',
    plateText: 'TAYCAN • S',
    price: 1750,
    defaultBodyColor: '#0284c7',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 63,
    baseEngine: 41,
    baseTurnRate: 2.1,
    baseNitroCap: 6.4,
    baseHull: 5,
  },
  {
    id: 'merc_amg_gt',
    name: 'MERCEDES-AMG GT BLACK',
    brand: 'Mercedes-AMG · Affalterbach',
    blacklistRival: 'Иномарки · Nürburgring GT',
    classLabel: 'Трековое Немецкое Купе V8',
    descKey: 'car_merc_amg_gt_desc',
    plateText: 'AMG • GT63',
    price: 1900,
    defaultBodyColor: '#f97316',
    defaultNeonColor: '#f59e0b',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 64,
    baseEngine: 39,
    baseTurnRate: 2.1,
    baseNitroCap: 6.5,
    baseHull: 4,
  },
  {
    id: 'aston_db12',
    name: 'ASTON MARTIN DB12',
    brand: 'Aston Martin · Gaydon GT',
    blacklistRival: 'Иномарки · Silverstone GT',
    classLabel: 'Британский Супер-Турер',
    descKey: 'car_aston_db12_desc',
    plateText: 'DB12 • UK',
    price: 2050,
    defaultBodyColor: '#065f46',
    defaultNeonColor: '#10b981',
    defaultVinylColor: '#f8fafc',
    defaultVinylStyle: 0,
    baseMaxSpeed: 64,
    baseEngine: 39,
    baseTurnRate: 2.08,
    baseNitroCap: 6.5,
    baseHull: 5,
  },
  {
    id: 'mclaren_720s',
    name: 'MCLAREN 720S SPIDER',
    brand: 'McLaren · Super Series',
    blacklistRival: 'Иномарки · Woking V8',
    classLabel: 'Карбоновый Суперкар V8',
    descKey: 'car_mclaren_720s_desc',
    plateText: '720S • V8',
    price: 2250,
    defaultBodyColor: '#7c3aed',
    defaultNeonColor: '#06b6d4',
    defaultVinylColor: '#090b10',
    defaultVinylStyle: 0,
    baseMaxSpeed: 66,
    baseEngine: 40,
    baseTurnRate: 2.15,
    baseNitroCap: 6.8,
    baseHull: 4,
  },
  {
    id: 'lambo_huracan',
    name: 'LAMBORGHINI HURACÁN STO',
    brand: 'Lamborghini · Squadra Corse',
    blacklistRival: 'Иномарки · Sant’Agata V10',
    classLabel: 'Итальянский Суперкар V10',
    descKey: 'car_lambo_huracan_desc',
    plateText: 'EVO • V10',
    price: 2400,
    defaultBodyColor: '#84cc16',
    defaultNeonColor: '#38bdf8',
    defaultVinylColor: '#f97316',
    defaultVinylStyle: 0,
    baseMaxSpeed: 67,
    baseEngine: 41,
    baseTurnRate: 2.16,
    baseNitroCap: 7.0,
    baseHull: 4,
  },
];

export const FOREIGN_SHOWROOM_IDS: CarChassisId[] = [
  'ferrari_458_glb',
  'honda_civic_tr',
  'kia_stinger_gt',
  'toyota_supra',
  'bmw_m4_comp',
  'lexus_lc500',
  'bmw_x6m',
  'cadillac_escalade',
  'range_rover_sv',
  'porsche_cayenne',
  'audi_rs6_avant',
  'porsche_taycan',
  'merc_amg_gt',
  'aston_db12',
  'mclaren_720s',
  'lambo_huracan',
];

export const BODY_COLORS = [
  { name: 'Dubai Pearl White', hex: '#f8fafc' },
  { name: 'Brabus Obsidian Black', hex: '#090b10' },
  { name: 'Saudi Royal Gold Chrome', hex: '#eab308' },
  { name: 'Bugatti Monte Carlo Blue', hex: '#0284c7' },
  { name: 'NFS Carbon Darius Crimson', hex: '#d91d2f' },
  { name: 'Bentley Emerald Racing Green', hex: '#065f46' },
  { name: 'Titanium Silver Metallic', hex: '#64748b' },
  { name: 'McLaren Papaya Orange', hex: '#f97316' },
];

export const NEON_COLORS = [
  { name: 'Electric Cyan', hex: '#06b6d4' },
  { name: 'Solar Gold', hex: '#f59e0b' },
  { name: 'Crimson Laser', hex: '#ef4444' },
  { name: 'Bio Emerald', hex: '#10b981' },
  { name: 'Ice White', hex: '#f8fafc' },
  { name: 'Hyper Rose', hex: '#f43f5e' },
];

export const WINDOW_TINTS = [
  { name: 'Stock Dark', hex: '#0b1120' },
  { name: 'Midnight Limo', hex: '#020617' },
  { name: 'Cyber Cyan Mirror', hex: '#083344' },
  { name: 'Gold Solar Tint', hex: '#451a03' },
  { name: 'Crimson Redline', hex: '#450a0a' },
];

export const BODY_PART_OPTIONS = {
  bodyKit: [
    { id: 0, ru: 'Заводской (Stock)', en: 'Stock Bumper', price: 0 },
    { id: 1, ru: 'Street Сплиттер + Диффузор', en: 'Street Splitter & Diffuser', price: 300 },
    { id: 2, ru: 'Widebody Most Wanted GTR', en: 'Most Wanted Widebody Kit', price: 650 },
  ],
  spoiler: [
    { id: 0, ru: 'Заводской (Stock)', en: 'Stock Trunk', price: 0 },
    { id: 1, ru: 'Карбоновый Дактейл (Lip)', en: 'Carbon Drag Lip', price: 250 },
    { id: 2, ru: 'Высокое антикрыло GT Razor', en: 'GT Razor Motorsport Wing', price: 500 },
    { id: 3, ru: 'Двухъярусный Blacklist #1', en: 'Blacklist Twin-Deck Wing', price: 850 },
  ],
  hood: [
    { id: 0, ru: 'Заводской капот', en: 'Stock Hood', price: 0 },
    { id: 1, ru: 'Карбон с жабрами (Vented)', en: 'Carbon Vented Hood', price: 300 },
    { id: 2, ru: 'Нагнетатель (Supercharger)', en: 'Chrome Blower Intake', price: 700 },
  ],
  roofScoop: [
    { id: 0, ru: 'Без воздухозаборника', en: 'No Roof Scoop', price: 0 },
    { id: 1, ru: 'Одинарный Aero Scoop', en: 'Single Aero Scoop', price: 220 },
    { id: 2, ru: 'Двойной Twin-Cyclone MW', en: 'Twin Cyclone Scoop', price: 480 },
  ],
  rimStyle: [
    { id: 0, ru: 'Заводские диски', en: 'Stock Alloy Rims', price: 0 },
    { id: 1, ru: 'Хромированная полка (Chrome)', en: 'Deep-Dish Chrome', price: 320 },
    { id: 2, ru: 'Золото Blacklist (Gold)', en: 'Blacklist Gold Spoke', price: 550 },
    { id: 3, ru: 'Турбина Neon Drift', en: 'Neon Drift Turbine', price: 750 },
  ],
  vinylStyle: [
    { id: 0, ru: 'Чистый глянец (Без винила)', en: 'Clean Gloss Paint', price: 0 },
    { id: 1, ru: 'Легенда M3 GTR Most Wanted', en: 'Most Wanted M3 GTR Stripes', price: 400 },
    { id: 2, ru: 'Двойные полосы Blacklist', en: 'Blacklist Dual Racing Stripes', price: 350 },
    { id: 3, ru: 'Карбоновый капот и крыша', en: 'Carbon Fiber Hood & Roof', price: 450 },
  ],
} as const;

export interface CarVisualTuning {
  body: string;
  neon: string;
  vinylColor: string;
  windowTint: string;
  bodyKit: number;   // 0..2
  spoiler: number;   // 0..3
  hood: number;      // 0..2
  roofScoop: number; // 0..2
  rimStyle: number;  // 0..3
  vinylStyle: number;// 0..3
}

// Core Upgrade Categories (including dedicated Coin Magnet from the original game!)
export type UpgradeKey =
  | 'magnet'
  | 'engine'
  | 'suspension'
  | 'nitro'
  | 'brakes'
  | 'transmission'
  | 'tires'
  | 'turbo';

export const MAX_UPGRADE_LEVEL = 5; // 1: Ур.1, 2: Ур.2, 3: Ур.3, 4: Ур.4, 5: МАКС ★

export interface UpgradeLevels {
  magnet: number;
  engine: number;
  transmission: number;
  suspension: number;
  nitro: number;
  tires: number;
  brakes: number;
  turbo: number;
}

export interface StageLevelSpec {
  stage: number; // 1..5
  titleRu: string;
  titleEn: string;
  subtitleRu: string;
  subtitleEn: string;
  trafficCount: number;
  rivalCount: number;
  minSpacingMeters: number;
  speedScaleStart: number;
  speedScaleEnd: number;
  allowOncomingMidLane: boolean;
  laserBarrierCount: number;
  rewardMultiplier: number;
}

export const STAGE_PROGRESSION: StageLevelSpec[] = [
  {
    stage: 1,
    titleRu: 'Уровень 1 · Спокойный Старт',
    titleEn: 'Stage 1 · Calm Start',
    subtitleRu: 'Мало машин, широкие свободные полосы, плавная скорость без заносов',
    subtitleEn: 'Light traffic, wide open lanes, calm & smooth speed control',
    trafficCount: 8,
    rivalCount: 3,
    minSpacingMeters: 120,
    speedScaleStart: 0.72,
    speedScaleEnd: 0.86,
    allowOncomingMidLane: false,
    laserBarrierCount: 0,
    rewardMultiplier: 1.0,
  },
  {
    stage: 2,
    titleRu: 'Уровень 2 · Городской Круиз',
    titleEn: 'Stage 2 · City Cruise',
    subtitleRu: 'Умеренный поток, плавное ускорение, больше монет на дороге',
    subtitleEn: 'Moderate flow, smooth acceleration, more road coins',
    trafficCount: 12,
    rivalCount: 4,
    minSpacingMeters: 95,
    speedScaleStart: 0.80,
    speedScaleEnd: 0.94,
    allowOncomingMidLane: false,
    laserBarrierCount: 0,
    rewardMultiplier: 1.25,
  },
  {
    stage: 3,
    titleRu: 'Уровень 3 · Каньон Карбон',
    titleEn: 'Stage 3 · Carbon Canyon',
    subtitleRu: 'Динамичный поток, трамплины и встречная полоса для обгонов',
    subtitleEn: 'Dynamic traffic flow, stunt ramps, and oncoming lane overtakes',
    trafficCount: 16,
    rivalCount: 5,
    minSpacingMeters: 80,
    speedScaleStart: 0.88,
    speedScaleEnd: 1.0,
    allowOncomingMidLane: true,
    laserBarrierCount: 1,
    rewardMultiplier: 1.5,
  },
  {
    stage: 4,
    titleRu: 'Уровень 4 · Ночной Форсаж',
    titleEn: 'Stage 4 · Night Overdrive',
    subtitleRu: 'Плотный трафик, спецмашины с мигалками и высокие скорости',
    subtitleEn: 'Dense traffic, emergency units with sirens, and high speeds',
    trafficCount: 20,
    rivalCount: 6,
    minSpacingMeters: 68,
    speedScaleStart: 0.94,
    speedScaleEnd: 1.06,
    allowOncomingMidLane: true,
    laserBarrierCount: 1,
    rewardMultiplier: 1.8,
  },
  {
    stage: 5,
    titleRu: 'Уровень 5 · Босс Чёрного Списка',
    titleEn: 'Stage 5 · Blacklist Boss',
    subtitleRu: 'Максимальная скорость гиперкаров, полный поток и двойные призовые!',
    subtitleEn: 'Maximum hypercar velocity, full highway flow & double prizes!',
    trafficCount: 25,
    rivalCount: 7,
    minSpacingMeters: 56,
    speedScaleStart: 1.0,
    speedScaleEnd: 1.12,
    allowOncomingMidLane: true,
    laserBarrierCount: 2,
    rewardMultiplier: 2.2,
  },
];

export function getStageSpec(stage: number): StageLevelSpec {
  const idx = Math.max(0, Math.min(STAGE_PROGRESSION.length - 1, Math.round(stage) - 1));
  return STAGE_PROGRESSION[idx];
}

export interface PlayerSaveData {
  coins: number;
  usdCount: number;
  eurCount: number;
  btcCount: number;
  selectedCar: CarChassisId;
  selectedBiome: TrackBiomeId;
  selectedStage: number; // 1..5 difficulty stage
  unlockedCars: CarChassisId[];
  carPaint: Record<CarChassisId, { body: string; neon: string }>;
  carVisuals: Record<CarChassisId, CarVisualTuning>;
  upgrades: UpgradeLevels;
  bestDistance: number;
  racesWon: number;
  bestDriftScore: number;
  totalJumps: number;
  totalNearMisses: number;
  claimedMissions: string[];
}

export const STORAGE_KEY = 'playgamefree-neon-drift-save-v2';
export const LEGACY_STORAGE_KEY = 'neon_drift_save_v1';
export const LEGACY_OLD_STORAGE_KEY = 'cyber_drive_2099_v3_save';

export const NIGHT_MOTO_VISUAL_SYNC_KEY = 'nd_night_moto_visual_sync_v1';

export function getDefaultVisualTuning(spec: CarSpec): CarVisualTuning {
  return {
    body: spec.defaultBodyColor,
    neon: spec.defaultNeonColor,
    vinylColor: spec.defaultVinylColor,
    windowTint: '#070b16',
    bodyKit: 0,
    spoiler: spec.id === 'bmw_m3_cyber' || spec.id === 'honda_civic_tr' ? 2 : 0,
    hood: 0,
    roofScoop: 0,
    rimStyle: 0,
    vinylStyle: 0,
  };
}

export function getDefaultSave(): PlayerSaveData {
  const carPaint = {} as Record<CarChassisId, { body: string; neon: string }>;
  const carVisuals = {} as Record<CarChassisId, CarVisualTuning>;

  for (const car of CAR_CATALOG) {
    carPaint[car.id] = {
      body: car.defaultBodyColor,
      neon: car.defaultNeonColor,
    };
    carVisuals[car.id] = getDefaultVisualTuning(car);
  }

  return {
    coins: 1500,
    usdCount: 48,
    eurCount: 24,
    btcCount: 6,
    selectedCar: 'bmw_m3_cyber',
    selectedBiome: 'night_city',
    selectedStage: 1,
    unlockedCars: CAR_CATALOG.filter(
      (c) => !FOREIGN_SHOWROOM_IDS.includes(c.id) || c.price === 0
    ).map((c) => c.id),
    carPaint,
    carVisuals,
    upgrades: {
      magnet: 1,
      engine: 1,
      transmission: 1,
      suspension: 1,
      nitro: 1,
      tires: 1,
      brakes: 1,
      turbo: 1,
    },
    bestDistance: 0,
    racesWon: 0,
    bestDriftScore: 0,
    totalJumps: 0,
    totalNearMisses: 0,
    claimedMissions: [],
  };
}

function clampUpgradeLv(val: unknown, fallback = 1): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.round(val)));
}

export function loadSaveData(): PlayerSaveData {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem(LEGACY_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_OLD_STORAGE_KEY);
    if (!raw) return getDefaultSave();
    const rawParsed = JSON.parse(raw);
    const parsed: Partial<PlayerSaveData> & {
      upgrades?: Record<string, number>;
    } =
      rawParsed?.schemaVersion === 2 && rawParsed?.payload
        ? {
            coins: rawParsed.payload.economy?.coins,
            usdCount: rawParsed.payload.economy?.usdCount,
            eurCount: rawParsed.payload.economy?.eurCount,
            btcCount: rawParsed.payload.economy?.btcCount,
            selectedCar: rawParsed.payload.garage?.selectedCar,
            selectedBiome: rawParsed.payload.content?.selectedBiome,
            selectedStage: rawParsed.payload.content?.selectedStage,
            unlockedCars: rawParsed.payload.garage?.unlockedCars,
            carPaint: rawParsed.payload.garage?.carPaint,
            carVisuals: rawParsed.payload.garage?.carVisuals,
            upgrades: rawParsed.payload.upgrades,
            bestDistance: rawParsed.payload.session?.bestDistance,
            racesWon: rawParsed.payload.session?.racesWon,
            bestDriftScore: rawParsed.payload.session?.bestDriftScore,
            totalJumps: rawParsed.payload.session?.totalJumps,
            totalNearMisses: rawParsed.payload.session?.totalNearMisses,
            claimedMissions: rawParsed.payload.content?.claimedMissions,
          }
        : rawParsed;
    const def = getDefaultSave();
    const validCarIds = new Set(CAR_CATALOG.map((c) => c.id));
    const selCar =
      parsed.selectedCar && validCarIds.has(parsed.selectedCar)
        ? parsed.selectedCar
        : def.selectedCar;
    const savedUnlocked = Array.isArray(parsed.unlockedCars)
      ? parsed.unlockedCars.filter((id) => validCarIds.has(id))
      : [];
    const unlocked = Array.from(new Set([...def.unlockedCars, ...savedUnlocked]));

    const alreadySynced =
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(NIGHT_MOTO_VISUAL_SYNC_KEY) === '1';

    const mergedVisuals = { ...def.carVisuals };
    if (alreadySynced && parsed.carVisuals) {
      for (const car of CAR_CATALOG) {
        if (parsed.carVisuals[car.id]) {
          mergedVisuals[car.id] = {
            ...def.carVisuals[car.id],
            ...parsed.carVisuals[car.id],
          };
        }
      }
    }
    if (alreadySynced && parsed.carPaint) {
      for (const car of CAR_CATALOG) {
        if (parsed.carPaint[car.id]) {
          mergedVisuals[car.id].body =
            parsed.carPaint[car.id].body || mergedVisuals[car.id].body;
          mergedVisuals[car.id].neon =
            parsed.carPaint[car.id].neon || mergedVisuals[car.id].neon;
        }
      }
    }
    if (!alreadySynced && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(NIGHT_MOTO_VISUAL_SYNC_KEY, '1');
      } catch {
        // ignore quota errors
      }
    }

    const rawUpg: Record<string, number | undefined> = parsed.upgrades || {};
    const selStage =
      typeof parsed.selectedStage === 'number'
        ? Math.max(1, Math.min(5, Math.round(parsed.selectedStage)))
        : 1;

    return {
      coins: typeof parsed.coins === 'number' ? parsed.coins : def.coins,
      usdCount:
        typeof parsed.usdCount === 'number' ? parsed.usdCount : def.usdCount,
      eurCount:
        typeof parsed.eurCount === 'number' ? parsed.eurCount : def.eurCount,
      btcCount:
        typeof parsed.btcCount === 'number' ? parsed.btcCount : def.btcCount,
      selectedCar: selCar,
      selectedBiome: parsed.selectedBiome || def.selectedBiome,
      selectedStage: selStage,
      unlockedCars: unlocked.length > 0 ? unlocked : def.unlockedCars,
      carPaint: { ...def.carPaint, ...(parsed.carPaint || {}) },
      carVisuals: mergedVisuals,
      upgrades: {
        magnet: clampUpgradeLv(rawUpg.magnet ?? rawUpg.turbo, 1),
        engine: clampUpgradeLv(rawUpg.engine, 1),
        transmission: clampUpgradeLv(rawUpg.transmission ?? rawUpg.engine, 1),
        suspension: clampUpgradeLv(rawUpg.suspension ?? rawUpg.handling, 1),
        nitro: clampUpgradeLv(rawUpg.nitro, 1),
        tires: clampUpgradeLv(rawUpg.tires ?? rawUpg.handling, 1),
        brakes: clampUpgradeLv(rawUpg.brakes ?? rawUpg.handling, 1),
        turbo: clampUpgradeLv(rawUpg.turbo ?? rawUpg.magnet, 1),
      },
      bestDistance:
        typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0,
      racesWon: typeof parsed.racesWon === 'number' ? parsed.racesWon : 0,
      bestDriftScore:
        typeof parsed.bestDriftScore === 'number' ? parsed.bestDriftScore : 0,
      totalJumps:
        typeof parsed.totalJumps === 'number' ? parsed.totalJumps : 0,
      totalNearMisses:
        typeof parsed.totalNearMisses === 'number' ? parsed.totalNearMisses : 0,
      claimedMissions: Array.isArray(parsed.claimedMissions)
        ? parsed.claimedMissions
        : [],
    };
  } catch {
    return getDefaultSave();
  }
}

export function saveGameData(data: PlayerSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const baseCosts: Record<UpgradeKey, number> = {
    magnet: 160,
    engine: 200,
    suspension: 170,
    nitro: 180,
    brakes: 160,
    transmission: 190,
    tires: 180,
    turbo: 220,
  };
  return Math.round(baseCosts[key] * Math.pow(1.55, currentLevel - 1));
}

export const VISUAL_PART_COST = 250;

export function getUpgradeTierKey(level: number): TranslationKey {
  if (level >= 5) return 'tierJunkman';
  if (level === 4) return 'tierUltimate';
  if (level === 3) return 'tierPro';
  if (level === 2) return 'tierStreet';
  return 'tierStock';
}

export function getUpgradeTierInfo(level: number): {
  nameKey: TranslationKey;
  badgeHex: string;
} {
  if (level >= 5) return { nameKey: 'tierJunkman', badgeHex: '#f59e0b' };
  if (level === 4) return { nameKey: 'tierUltimate', badgeHex: '#38bdf8' };
  if (level === 3) return { nameKey: 'tierPro', badgeHex: '#10b981' };
  if (level === 2) return { nameKey: 'tierStreet', badgeHex: '#a78bfa' };
  return { nameKey: 'tierStock', badgeHex: '#94a3b8' };
}

export interface ComputedCarPhysics {
  maxSpeed: number;        // m/s
  maxSpeedKmh: number;     // km/h display
  engineAccel: number;     // m/s^2
  brakeDecel: number;
  turnRate: number;        // rad/s
  grip: number;
  driftGrip: number;
  driftGraceBonus: number;
  nitroCapacity: number;   // seconds
  nitroRechargeRate: number;
  nitroSpeedMultiplier: number;
  coinMagnetRadius: number;
  coinMagnetLevel: number;
  coinValueMultiplier: number;
  maxHull: number;
  topSpeedRating: number;
  accelRating: number;
  handlingRating: number;
  heatLevel: number;
}

export function computeCarPhysics(
  carId: CarChassisId,
  upgrades: UpgradeLevels,
  visuals?: CarVisualTuning
): ComputedCarPhysics {
  const spec = CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];

  const magLv = (upgrades.magnet || 1) - 1;       // 0..4
  const engLv = (upgrades.engine || 1) - 1;       // 0..4
  const trnLv = (upgrades.transmission || 1) - 1; // 0..4
  const susLv = (upgrades.suspension || 1) - 1;   // 0..4
  const nitLv = (upgrades.nitro || 1) - 1;        // 0..4
  const tirLv = (upgrades.tires || 1) - 1;        // 0..4
  const brkLv = (upgrades.brakes || 1) - 1;       // 0..4
  const trbLv = (upgrades.turbo || 1) - 1;        // 0..4

  // Body Aero Bonus from visual tuning
  const aeroBonus =
    visuals ? visuals.spoiler * 0.4 + visuals.bodyKit * 0.5 : 0;

  const maxSpeed =
    spec.baseMaxSpeed + engLv * 4.2 + trbLv * 1.5 + trnLv * 1.0 + aeroBonus;
  const engineAccel =
    spec.baseEngine + engLv * 3.2 + trnLv * 2.0 + susLv * 1.0;
  // Calm, controlled turn rate that increases responsiveness without oversteering
  const turnRate =
    spec.baseTurnRate + susLv * 0.14 + tirLv * 0.06 + aeroBonus * 0.02;
  // Strong lateral tire grip (lower factor = stronger lateral damping = zero unwanted skid!)
  const grip = Math.max(0.68, 0.78 - (susLv + tirLv) * 0.015);
  const driftGrip = Math.min(0.985, 0.968 + (susLv + brkLv) * 0.002);
  const driftGraceBonus = (susLv + tirLv) * 0.16;

  const nitroCapacity = spec.baseNitroCap + nitLv * 1.25;
  const nitroRechargeRate = 0.25 + nitLv * 0.08;
  const nitroSpeedMultiplier = 1.28 + nitLv * 0.05;

  // Dedicated Coin Magnet radius: 6m base -> 12m -> 18m -> 24m -> 30m!
  const coinMagnetRadius = 6.0 + magLv * 6.0;
  const coinValueMultiplier = 1 + magLv * 0.25 + engLv * 0.08;

  // 0..100 Gauge Bars
  const topSpeedRating = Math.min(
    100,
    Math.max(25, Math.round(((maxSpeed - 32) / 58) * 100))
  );
  const accelRating = Math.min(
    100,
    Math.max(25, Math.round(((engineAccel - 18) / 42) * 100))
  );
  const handlingRating = Math.min(
    100,
    Math.max(35, Math.round(((turnRate - 1.5) / 1.1) * 100))
  );

  const avgUpg = (magLv + engLv + susLv + nitLv + brkLv) / 5;
  const visCount = visuals
    ? (visuals.bodyKit > 0 ? 1 : 0) +
      (visuals.spoiler > 0 ? 1 : 0) +
      (visuals.hood > 0 ? 1 : 0) +
      (visuals.roofScoop > 0 ? 1 : 0) +
      (visuals.vinylStyle > 0 ? 1 : 0)
    : 0;
  const heatLevel = Math.min(
    5,
    Math.max(1, Math.round(1 + avgUpg * 0.85 + visCount * 0.25))
  );

  return {
    maxSpeed,
    maxSpeedKmh: Math.round(maxSpeed * 3.6),
    engineAccel,
    brakeDecel: 58 + brkLv * 8 + susLv * 4,
    turnRate,
    grip,
    driftGrip,
    driftGraceBonus,
    nitroCapacity,
    nitroRechargeRate,
    nitroSpeedMultiplier,
    coinMagnetRadius,
    coinMagnetLevel: upgrades.magnet || 1,
    coinValueMultiplier,
    maxHull:
      spec.baseHull +
      Math.floor((brkLv + 1) / 2) +
      (visuals && visuals.bodyKit === 2 ? 1 : 0),
    topSpeedRating,
    accelRating,
    handlingRating,
    heatLevel,
  };
}
