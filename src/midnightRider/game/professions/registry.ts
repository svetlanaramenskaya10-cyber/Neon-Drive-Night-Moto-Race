import type {
  Business,
  Profession,
  ProfessionCategory,
  ProfessionId,
  ProfessionProgressRecord,
  Reputation,
  SaveData,
  Skill,
  Vehicle,
} from './types';

/* ============================================================================
 * DECLARATIVE PROFESSION REGISTRY (32+ ROLES)
 * Adding any future profession requires ONLY registering a config object below
 * and wiring its start trigger — zero duplication of UI, save, or mission loops.
 * ============================================================================ */

export const PROFESSION_CATEGORIES: ReadonlyArray<{
  id: ProfessionCategory | 'all';
  label: string;
}> = [
  { id: 'all', label: 'Все' },
  { id: 'delivery', label: 'Доставка' },
  { id: 'transit', label: 'Обществ. транспорт' },
  { id: 'transport', label: 'Перевозки и гонки' },
  { id: 'emergency', label: 'Экстренные службы' },
  { id: 'municipal', label: 'Город и уборка' },
  { id: 'trades', label: 'Ремонт и стройка' },
  { id: 'hospitality', label: 'Сервис и торговля' },
  { id: 'business', label: 'Бизнес и власть' },
];

export const VEHICLE_CATALOG: Record<string, Vehicle> = {
  player_superbike: {
    id: 'player_superbike',
    kind: 'moto',
    title: 'Личный супербайк',
    seats: 1,
    passengerCapacity: 0,
    maxSpeedKmh: 295,
    accelFactor: 1.0,
    steerFactor: 1.0,
    collisionHalfWidth: 0.44,
    collisionHalfLength: 1.08,
    description: 'Быстрый уличный мотоцикл с термобоксом для срочной доставки.',
  },
  gazelle_marshrutka: {
    id: 'gazelle_marshrutka',
    kind: 'marshrutka',
    title: 'Маршрутное такси «ГАЗель-Сити»',
    chassisId: 'gazelle_marshrutka',
    seats: 16,
    passengerCapacity: 16,
    maxSpeedKmh: 102,
    accelFactor: 0.62,
    steerFactor: 0.78,
    collisionHalfWidth: 1.18,
    collisionHalfLength: 3.18,
    description: 'Городской микроавтобус с электронным табло маршрута и салоном на 16 мест.',
  },
  city_tram_car: {
    id: 'city_tram_car',
    kind: 'tram',
    title: 'Городской трамвай «Неон-Лайн»',
    chassisId: 'city_tram',
    seats: 48,
    passengerCapacity: 48,
    maxSpeedKmh: 76,
    accelFactor: 0.48,
    steerFactor: 0.45,
    collisionHalfWidth: 1.4,
    collisionHalfLength: 6.4,
    description: 'Рельсовый вагон повышенной вместимости (следующий этап расширения).',
  },
  city_trolleybus: {
    id: 'city_trolleybus',
    kind: 'trolley',
    title: 'Электро-троллейбус «Мегаполис»',
    chassisId: 'trolleybus',
    seats: 40,
    passengerCapacity: 40,
    maxSpeedKmh: 84,
    accelFactor: 0.54,
    steerFactor: 0.68,
    collisionHalfWidth: 1.36,
    collisionHalfLength: 5.5,
    description: 'Низкопольный городской троллейбус (следующий этап расширения).',
  },
  taxi_econ: {
    id: 'taxi_econ',
    kind: 'car',
    title: 'Такси «Эконом»',
    chassisId: 'taxi_econ',
    seats: 4,
    passengerCapacity: 3,
    maxSpeedKmh: 162,
    accelFactor: 0.78,
    steerFactor: 0.94,
    collisionHalfWidth: 0.96,
    collisionHalfLength: 2.38,
    description: 'Юркий жёлтый городской седан с таксометром для быстрых заказов по районам.',
  },
  taxi_cab: {
    id: 'taxi_cab',
    kind: 'car',
    title: 'Такси «Комфорт»',
    chassisId: 'taxi_cab',
    seats: 4,
    passengerCapacity: 3,
    maxSpeedKmh: 178,
    accelFactor: 0.86,
    steerFactor: 0.98,
    collisionHalfWidth: 0.98,
    collisionHalfLength: 2.45,
    description: 'Белый комфортный седан класса «Комфорт» с мягкой подвеской и плавным ходом.',
  },
  taxi_biz: {
    id: 'taxi_biz',
    kind: 'car',
    title: 'Такси «Бизнес VIP»',
    chassisId: 'taxi_biz',
    seats: 4,
    passengerCapacity: 3,
    maxSpeedKmh: 204,
    accelFactor: 0.96,
    steerFactor: 1.02,
    collisionHalfWidth: 1.0,
    collisionHalfLength: 2.54,
    description: 'Чёрный представительский седан VIP-класса для ночных трансферов и деловых гостей.',
  },
};

export const SKILL_CATALOG: ReadonlyArray<Skill> = [
  {
    id: 'pizza_thermal_retention',
    professionId: 'pizza_courier',
    title: 'Термо-контейнер PRO',
    description: 'Снижает потерю температуры пиццы в дороге и повышает чаевые.',
    maxLevel: 5,
    xpCostPerLevel: 120,
    effectPerLevelPct: 8,
  },
  {
    id: 'pizza_city_shortcuts',
    professionId: 'pizza_courier',
    title: 'Знание дворов',
    description: 'Увеличивает запас времени на заказ и бонус за быструю доставку.',
    maxLevel: 5,
    xpCostPerLevel: 150,
    effectPerLevelPct: 6,
  },
  {
    id: 'transit_smooth_braking',
    professionId: 'marshrutka_driver',
    title: 'Плавный ход',
    description: 'Увеличивает бонус за аккуратное вождение без резких ударов.',
    maxLevel: 5,
    xpCostPerLevel: 140,
    effectPerLevelPct: 10,
  },
  {
    id: 'transit_express_boarding',
    professionId: 'marshrutka_driver',
    title: 'Быстрая посадка',
    description: 'Ускоряет посадку пассажиров на остановках и уменьшает риск опоздания.',
    maxLevel: 5,
    xpCostPerLevel: 160,
    effectPerLevelPct: 12,
  },
  {
    id: 'taxi_city_tariff',
    professionId: 'taxi_driver',
    title: 'Городской навигатор',
    description: 'Повышает тариф по счётчику и чаевые за поездки с высоким рейтингом.',
    maxLevel: 5,
    xpCostPerLevel: 135,
    effectPerLevelPct: 8,
  },
  {
    id: 'taxi_smooth_suspension',
    professionId: 'taxi_driver',
    title: 'Мягкая подвеска',
    description: 'Снижает потерю комфорта пассажиров при резких торможениях и неровностях.',
    maxLevel: 5,
    xpCostPerLevel: 150,
    effectPerLevelPct: 10,
  },
  {
    id: 'racer_cornering_apex',
    professionId: 'racer',
    title: 'Техника апекса',
    description: 'Улучшает стабильность в змейках и шпильках ночных заездов Midnight GP.',
    maxLevel: 5,
    xpCostPerLevel: 140,
    effectPerLevelPct: 8,
  },
  {
    id: 'racer_nitro_launch',
    professionId: 'racer',
    title: 'Гоночный впрыск N2O',
    description: 'Повышает призовые бонусы за обгоны и чистые круги в кубке Midnight GP.',
    maxLevel: 5,
    xpCostPerLevel: 165,
    effectPerLevelPct: 10,
  },
];

export const BUSINESS_CATALOG: ReadonlyArray<Business> = [
  {
    id: 'delivery_agency_hq',
    professionId: 'pizza_courier',
    title: 'Служба доставки «Ночной Экспресс»',
    description: 'Собственное курьерское агентство с VIP-заказами и пассивным доходом.',
    districtLabel: 'Деловой центр',
    unlockCostCredits: 1200,
    requiredProfessionLevel: 3,
    unlocked: false,
    level: 1,
    passiveIncomePerMin: 12,
  },
  {
    id: 'marshrutka_park_fleet',
    professionId: 'marshrutka_driver',
    title: 'Автоколонна №7',
    description: 'Парк маршрутных такси с повышенным тарифом за пассажира.',
    districtLabel: 'Южный вокзал',
    unlockCostCredits: 1800,
    requiredProfessionLevel: 3,
    unlocked: false,
    level: 1,
    passiveIncomePerMin: 16,
  },
  {
    id: 'taxi_fleet_hq',
    professionId: 'taxi_driver',
    title: 'Таксопарк «Ночное Солнце»',
    description: 'Диспетчерская премиального такси с приоритетом на Бизнес VIP и ночные трансферы.',
    districtLabel: 'Центральный вокзал',
    unlockCostCredits: 2100,
    requiredProfessionLevel: 3,
    unlocked: false,
    level: 1,
    passiveIncomePerMin: 18,
  },
  {
    id: 'cafe_network_city',
    professionId: 'cafe_owner',
    title: 'Сеть ночных кафе',
    description: 'Городская кофейня и летняя терраса на проспекте.',
    districtLabel: 'Центр города',
    unlockCostCredits: 2400,
    requiredProfessionLevel: 2,
    unlocked: false,
    level: 1,
    passiveIncomePerMin: 21,
  },
  {
    id: 'sto_franchise_box',
    professionId: 'service_station_owner',
    title: 'Сеть автосервисов СТО',
    description: 'Сервисные боксы с доходом от обслуживания трафика и байков.',
    districtLabel: 'Промышленный проспект',
    unlockCostCredits: 3000,
    requiredProfessionLevel: 2,
    unlocked: false,
    level: 1,
    passiveIncomePerMin: 26,
  },
  {
    id: 'midnight_gp_paddock_club',
    professionId: 'racer',
    title: 'Паддок-клуб «Midnight GP»',
    description: 'Собственная гоночная команда и VIP-трибуны на Центральном проспекте.',
    districtLabel: 'Центральный проспект',
    unlockCostCredits: 2600,
    requiredProfessionLevel: 3,
    unlocked: false,
    level: 1,
    passiveIncomePerMin: 24,
  },
];

const future = (
  id: ProfessionId,
  title: string,
  shortTitle: string,
  category: ProfessionCategory,
  categoryLabel: string,
  engineKind: Profession['engineKind'],
  description: string,
  accentHex: string,
  startLocationLabel: string,
  startTriggerKind: Profession['startTriggerKind'],
  minCityReputation = 0,
  baseHourlyEstimate = 1400,
  vehicleIds: string[] = ['player_superbike'],
  status: Profession['status'] = 'prototype_locked'
): Profession => ({
  id,
  title,
  shortTitle,
  category,
  categoryLabel,
  description,
  engineKind,
  status,
  accentHex,
  startLocationLabel,
  startTriggerKind,
  vehicleIds,
  skillIds: SKILL_CATALOG.filter((s) => s.professionId === id).map((s) => s.id),
  businessIds: BUSINESS_CATALOG.filter((b) => b.professionId === id).map((b) => b.id),
  minCityReputation,
  baseHourlyEstimate,
});

export const PROFESSION_REGISTRY: ReadonlyArray<Profession> = [
  // === АКТИВНЫЕ ПРОФЕССИИ ПЕРВОГО ЭТАПА ===
  future(
    'pizza_courier',
    'Развозчик пиццы',
    'Пицца-курьер',
    'delivery',
    'Доставка',
    'delivery_point_to_point',
    'Срочная доставка горячей пиццы из городских пиццерий к подъездам жильцов с сохранением тепла и целостности термобокса.',
    '#fb923c',
    'Пиццерии (Napoli, Roma, Milano, Tokyo)',
    'pizzeria',
    0,
    240,
    ['player_superbike'],
    'active'
  ),
  future(
    'marshrutka_driver',
    'Водитель маршрутки (Маршрутчик)',
    'Маршрутчик',
    'transit',
    'Общественный транспорт',
    'public_transit',
    'Перевозка пассажиров на 3D-маршрутке по остановкам города: соблюдение расписания, посадка/высадка и бонус за плавный ход.',
    '#facc15',
    'Любая остановка общественного транспорта',
    'bus_stop',
    0,
    310,
    ['gazelle_marshrutka'],
    'active'
  ),

  // === РАСШИРЕНИЕ ОБЩЕСТВЕННОГО ТРАНСПОРТА ===
  future(
    'tram_driver',
    'Водитель трамвая',
    'Водитель трамвая',
    'transit',
    'Общественный транспорт',
    'public_transit',
    'Рейсы по выделенным трамвайным линиям города между вокзалом, портом и парками.',
    '#ef4444',
    'Трамвайные остановки Т-1 / Т-3',
    'tram_stop',
    25,
    340,
    ['city_tram_car']
  ),
  future(
    'trolleybus_driver',
    'Водитель троллейбуса',
    'Троллейбус',
    'transit',
    'Общественный транспорт',
    'public_transit',
    'Экологичные городские маршруты большой вместимости по центральным магистралям.',
    '#14b8a6',
    'Остановки электротранспорта',
    'bus_stop',
    20,
    325,
    ['city_trolleybus']
  ),

  // === ПЕРЕВОЗКИ, ОБУЧЕНИЕ И ГОНКИ ===
  future(
    'taxi_driver',
    'Таксист',
    'Таксист',
    'transport',
    'Перевозки',
    'taxi_dispatch',
    'Ночные заказы такси на 3D-седанах Эконом, Комфорт и Бизнес VIP: подача к клиенту, посадка NPC, таксометр и оценка комфорта.',
    '#eab308',
    'Служба такси, вокзал, аэропорт и отели',
    'plaza',
    0,
    340,
    ['taxi_econ', 'taxi_cab', 'taxi_biz'],
    'active'
  ),
  future('driving_instructor', 'Тренер по вождению', 'Автоинструктор', 'transport', 'Обучение', 'taxi_dispatch', 'Обучение курсантов городскому вождению, парковке и проезду перекрёстков.', '#38bdf8', 'Площадка автошколы', 'plaza', 15, 230),
  future(
    'racer',
    'Мотогонщик Midnight GP',
    'Гонщик GP',
    'transport',
    'Спорт и гонки',
    'emergency_response',
    'Главный ночной кубок города из 5 этапов: змейка, шиканы, шпильки, мост и гранд-финал против 6 соперников.',
    '#c084fc',
    'Стартовый паддок · Центральный проспект',
    'venue',
    0,
    1200,
    ['player_superbike'],
    'active'
  ),

  // === ЭКСТРЕННЫЕ СЛУЖБЫ ===
  future('ambulance_driver', 'Водитель скорой помощи', 'Скорая помощь', 'emergency', 'Экстренные службы', 'emergency_response', 'Срочная доставка бригады медиков и пациентов по плотному трафику с сиреной.', '#fb7185', 'Городская клиника', 'venue', 20, 380),
  future('firefighter', 'Пожарный', 'Пожарный', 'emergency', 'Экстренные службы', 'emergency_response', 'Оперативные выезды пожарного расчёта на вызовы по всему городу.', '#f97316', 'Пожарное депо', 'venue', 25, 390),
  future('traffic_police', 'Инспектор ГАИ', 'Гаишник', 'emergency', 'Экстренные службы', 'patrol_shift', 'Патрулирование постов ДПС, проверка нарушителей скорости и сопровождение колонн.', '#60a5fa', 'Стационарный пост ДПС', 'venue', 35, 360),

  // === ГОРОДСКОЕ ХОЗЯЙСТВО И УБОРКА ===
  future('street_sweeper', 'Дворник', 'Дворник', 'municipal', 'Город и уборка', 'street_service', 'Поддержание чистоты жилых дворов, скверов и тротуаров.', '#4ade80', 'Жилые дворы', 'park', 0, 140),
  future('gardener', 'Садовник', 'Садовник', 'municipal', 'Город и уборка', 'street_service', 'Уход за цветниками, парковыми аллеями и живыми изгородями.', '#22c55e', 'Парковые скверы', 'park', 0, 160),
  future('flyer_distributor', 'Раздатчик листовок', 'Промоутер', 'municipal', 'Реклама', 'street_service', 'Раздача рекламных флаеров на центральных площадях и у входов в метро.', '#38bdf8', 'Пешеходные площади', 'plaza', 0, 125),
  future('road_repair_tech', 'Ремонтник дорог', 'Дорожник', 'trades', 'Ремонт и стройка', 'street_service', 'Оперативное устранение дорожных повреждений и установка ограждений.', '#f59e0b', 'Дорожные участки', 'venue', 10, 220),
  future('asphalt_paver', 'Оператор асфальтоукладчика', 'Асфальтоукладчик', 'trades', 'Ремонт и стройка', 'street_service', 'Укладка свежего асфальтового покрытия на городских магистралях.', '#fbbf24', 'Строительная зона магистрали', 'venue', 20, 290),

  // === СТРОЙКА И МАСТЕРА ===
  future('builder', 'Строитель', 'Строитель', 'trades', 'Ремонт и стройка', 'street_service', 'Монтаж городских объектов, павильонов и жилых корпусов.', '#f97316', 'Стройплощадка квартала', 'venue', 5, 250),
  future('painter_plasterer', 'Маляр-штукатур', 'Маляр-штукатур', 'trades', 'Ремонт и стройка', 'workshop_service', 'Фасадные и отделочные работы в новых домах и подъездах.', '#fb923c', 'Жилые новостройки', 'venue', 5, 210),
  future('fridge_repair_tech', 'Ремонтник холодильников', 'Мастер техники', 'trades', 'Ремонт и стройка', 'workshop_service', 'Выездной ремонт холодильного оборудования для кафе, киосков и жильцов.', '#22d3ee', 'Сервисная мастерская', 'sto', 10, 240),
  future('auto_mechanic', 'Автомеханик', 'Автомеханик', 'trades', 'Автосервис', 'workshop_service', 'Диагностика двигателей, шиномонтаж и настройка подвески в боксах СТО.', '#38bdf8', 'Боксы СТО', 'sto', 10, 270),
  future('car_repair_tech', 'Ремонтник автомобилей', 'Кузовной мастер', 'trades', 'Автосервис', 'workshop_service', 'Кузовной ремонт и покраска повреждённых машин после ночных ДТП.', '#60a5fa', 'Боксы СТО', 'sto', 15, 285),
  future('car_washer', 'Мойщик автомобилей', 'Мойщик авто', 'hospitality', 'Сервис и торговля', 'workshop_service', 'Экспресс-мойка активной пеной в проездных боксах автомойки.', '#06b6d4', 'Автомойка у проспекта', 'sto', 0, 170),

  // === ТОРГОВЛЯ, СПОРТ, КУЛЬТУРА ===
  future('hotdog_vendor', 'Продавец хот-догов', 'Хот-дог киоск', 'hospitality', 'Сервис и торговля', 'workshop_service', 'Приготовление и выдача горячих хот-догов для вечерней очереди на набережной.', '#f59e0b', 'Киоск хот-догов', 'plaza', 0, 195),
  future('icecream_vendor', 'Продавец мороженого', 'Мороженщик', 'hospitality', 'Сервис и торговля', 'workshop_service', 'Обслуживание посетителей парков, скверов и летних площадок.', '#f472b6', 'Парковые аллеи', 'park', 0, 180),
  future('jewelry_seller', 'Продавец ювелирных изделий', 'Ювелир', 'hospitality', 'Сервис и торговля', 'workshop_service', 'Работа в ночном ювелирном бутике и VIP-доставка украшений.', '#fde047', 'Торговая галерея', 'venue', 40, 390),
  future('dj', 'Диджей', 'Диджей', 'hospitality', 'Развлечения', 'sports_training', 'Проведение ночных музыкальных сетов на открытой сцене и в клубах.', '#e879f9', 'Сцена парка и ночные клубы', 'venue', 15, 290),
  future('tennis_coach', 'Тренер по теннису', 'Теннис-тренер', 'hospitality', 'Спорт', 'sports_training', 'Вечерние тренировки на освещённых городских кортах.', '#84cc16', 'Теннисный корт двора', 'park', 10, 230),
  future('basketball_coach', 'Тренер по баскетболу', 'Баскетбол-тренер', 'hospitality', 'Спорт', 'sports_training', 'Тренировки уличных команд на баскетбольных площадках.', '#fb923c', 'Спортплощадка двора', 'park', 10, 230),

  // === ВЛАДЕНИЕ БИЗНЕСОМ И ГОРОДСКОЕ УПРАВЛЕНИЕ ===
  future('cafe_owner', 'Владелец кафе', 'Владелец кафе', 'business', 'Бизнес и власть', 'business_management', 'Управление летними кафе, закупка продуктов и рост выручки района.', '#f59e0b', 'Городские кафе', 'venue', 45, 520),
  future('garage_owner', 'Владелец гаражей', 'Владелец гаражей', 'business', 'Бизнес и власть', 'business_management', 'Аренда и модернизация гаражных боксов в жилых дворах.', '#94a3b8', 'Гаражные кооперативы', 'venue', 50, 560),
  future('service_station_owner', 'Владелец СТО', 'Владелец СТО', 'business', 'Бизнес и власть', 'business_management', 'Управление сетью техстанций, найм механиков и расширение боксов.', '#22d3ee', 'Сеть СТО города', 'sto', 55, 640),
  future('construction_company_owner', 'Владелец строительной компании', 'Застройщик', 'business', 'Бизнес и власть', 'business_management', 'Крупные подряды по застройке новых кварталов мегаполиса.', '#fb923c', 'Штаб стройкомпании', 'venue', 70, 780),
  future('mayor', 'Мэр города', 'Мэр города', 'business', 'Бизнес и власть', 'civic_governance', 'Управление бюджетом мегаполиса, развитие маршрутов транспорта и городских служб.', '#fde047', 'Здание Мэрии', 'plaza', 100, 950),
];

const PROFESSION_MAP = new Map<ProfessionId, Profession>(
  PROFESSION_REGISTRY.map((p) => [p.id, p])
);

export function getProfessionById(id: ProfessionId): Profession {
  return PROFESSION_MAP.get(id) ?? PROFESSION_REGISTRY[0];
}

export function getDriverReputationTierLabel(rep: number): string {
  if (rep >= 150) return 'Легенда маршрута';
  if (rep >= 90) return 'Профи магистрали';
  if (rep >= 45) return 'Надёжный водитель';
  if (rep >= 15) return 'Стажёр смены';
  return 'Новичок линии';
}

export function createDefaultProgressByProfession(): Record<
  ProfessionId,
  ProfessionProgressRecord
> {
  const rec = {} as Record<ProfessionId, ProfessionProgressRecord>;
  for (const prof of PROFESSION_REGISTRY) {
    rec[prof.id] = {
      professionId: prof.id,
      xp: 0,
      level: 1,
      completedJobs: 0,
      failedJobs: 0,
      cancelledJobs: 0,
      totalMoneyEarned: 0,
      bestRatingPct: 0,
      lastWorkedAt: null,
    };
  }
  return rec;
}

export function createDefaultReputation(): Reputation {
  const byProfession = {} as Record<ProfessionId, number>;
  for (const prof of PROFESSION_REGISTRY) {
    byProfession[prof.id] = 0;
  }
  return {
    cityReputation: 0,
    byProfession,
  };
}

export function createDefaultCareerSaveData(
  ownerUserId = 'guest_pilot',
  ownerDisplayName = 'Локальный пилот',
  isAuthenticated = false
): SaveData {
  const businesses: Record<string, { unlocked: boolean; level: number }> = {};
  for (const b of BUSINESS_CATALOG) {
    businesses[b.id] = { unlocked: b.unlocked, level: b.level };
  }
  const skillLevels: Record<string, number> = {};
  for (const sk of SKILL_CATALOG) {
    skillLevels[sk.id] = 0;
  }
  return {
    schemaVersion: 1,
    ownerUserId,
    ownerDisplayName,
    isAuthenticated,
    activeProfessionId: 'pizza_courier',
    activeMission: null,
    activeTransitShift: null,
    activeTaxiOrder: null,
    progressByProfession: createDefaultProgressByProfession(),
    reputation: createDefaultReputation(),
    skillLevels,
    businesses,
    history: [],
    claimedMissionIds: [],
    updatedAt: Date.now(),
  };
}

export function computeProfessionLevelFromXp(xp: number): number {
  if (xp >= 2800) return 6;
  if (xp >= 1700) return 5;
  if (xp >= 950) return 4;
  if (xp >= 450) return 3;
  if (xp >= 150) return 2;
  return 1;
}

export function sanitizeCareerSaveData(raw?: Partial<SaveData> | null): SaveData {
  const def = createDefaultCareerSaveData();
  if (!raw || typeof raw !== 'object') return def;

  const progress = createDefaultProgressByProfession();
  if (raw.progressByProfession && typeof raw.progressByProfession === 'object') {
    for (const prof of PROFESSION_REGISTRY) {
      const pRaw = raw.progressByProfession[prof.id];
      if (pRaw && typeof pRaw === 'object') {
        const xp = typeof pRaw.xp === 'number' && Number.isFinite(pRaw.xp) ? Math.max(0, Math.round(pRaw.xp)) : 0;
        progress[prof.id] = {
          professionId: prof.id,
          xp,
          level: Math.max(
            computeProfessionLevelFromXp(xp),
            typeof pRaw.level === 'number' && Number.isFinite(pRaw.level) ? Math.max(1, Math.round(pRaw.level)) : 1
          ),
          completedJobs: typeof pRaw.completedJobs === 'number' ? Math.max(0, Math.round(pRaw.completedJobs)) : 0,
          failedJobs: typeof pRaw.failedJobs === 'number' ? Math.max(0, Math.round(pRaw.failedJobs)) : 0,
          cancelledJobs: typeof pRaw.cancelledJobs === 'number' ? Math.max(0, Math.round(pRaw.cancelledJobs)) : 0,
          totalMoneyEarned:
            typeof pRaw.totalMoneyEarned === 'number' && Number.isFinite(pRaw.totalMoneyEarned)
              ? Math.max(0, Math.round(pRaw.totalMoneyEarned))
              : 0,
          bestRatingPct:
            typeof pRaw.bestRatingPct === 'number' && Number.isFinite(pRaw.bestRatingPct)
              ? Math.max(0, Math.min(100, Math.round(pRaw.bestRatingPct)))
              : 0,
          lastWorkedAt: typeof pRaw.lastWorkedAt === 'number' ? pRaw.lastWorkedAt : null,
        };
      }
    }
  }

  const reputation = createDefaultReputation();
  if (raw.reputation && typeof raw.reputation === 'object') {
    if (typeof raw.reputation.cityReputation === 'number' && Number.isFinite(raw.reputation.cityReputation)) {
      reputation.cityReputation = Math.round(raw.reputation.cityReputation);
    }
    if (raw.reputation.byProfession && typeof raw.reputation.byProfession === 'object') {
      for (const prof of PROFESSION_REGISTRY) {
        const val = raw.reputation.byProfession[prof.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          reputation.byProfession[prof.id] = Math.round(val);
        }
      }
    }
  }

  const skillLevels = { ...def.skillLevels };
  if (raw.skillLevels && typeof raw.skillLevels === 'object') {
    for (const sk of SKILL_CATALOG) {
      const lv = raw.skillLevels[sk.id];
      if (typeof lv === 'number' && Number.isFinite(lv)) {
        skillLevels[sk.id] = Math.max(0, Math.min(sk.maxLevel, Math.round(lv)));
      }
    }
  }

  const businesses = { ...def.businesses };
  if (raw.businesses && typeof raw.businesses === 'object') {
    for (const b of BUSINESS_CATALOG) {
      const bRaw = raw.businesses[b.id];
      if (bRaw && typeof bRaw === 'object') {
        businesses[b.id] = {
          unlocked: Boolean(bRaw.unlocked),
          level: typeof bRaw.level === 'number' ? Math.max(1, Math.round(bRaw.level)) : 1,
        };
      }
    }
  }

  return {
    schemaVersion: 1,
    ownerUserId: typeof raw.ownerUserId === 'string' && raw.ownerUserId ? raw.ownerUserId : def.ownerUserId,
    ownerDisplayName:
      typeof raw.ownerDisplayName === 'string' && raw.ownerDisplayName ? raw.ownerDisplayName : def.ownerDisplayName,
    isAuthenticated: Boolean(raw.isAuthenticated),
    activeProfessionId:
      typeof raw.activeProfessionId === 'string' && PROFESSION_MAP.has(raw.activeProfessionId as ProfessionId)
        ? (raw.activeProfessionId as ProfessionId)
        : def.activeProfessionId,
    activeMission: raw.activeMission && typeof raw.activeMission === 'object' ? raw.activeMission : null,
    activeTransitShift:
      raw.activeTransitShift && typeof raw.activeTransitShift === 'object' ? raw.activeTransitShift : null,
    activeTaxiOrder:
      raw.activeTaxiOrder && typeof raw.activeTaxiOrder === 'object' ? raw.activeTaxiOrder : null,
    progressByProfession: progress,
    reputation,
    skillLevels,
    businesses,
    history: Array.isArray(raw.history) ? raw.history.slice(0, 40) : [],
    claimedMissionIds: Array.isArray(raw.claimedMissionIds)
      ? Array.from(
          new Set(
            raw.claimedMissionIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
          )
        ).slice(-120)
      : [],
    legacyPizzaMirror: raw.legacyPizzaMirror ?? null,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
  };
}
