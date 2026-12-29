import * as THREE from 'three';
import { createAdaptivePbrMaterial } from '../../game/perfProfile';
import type {
  AutoBusinessState,
  MarketLotItem,
  OwnedCarRecord,
  PersonalMobilityId,
} from './autoBusiness';
import { PERSONAL_MOBILITY_ORDER, PERSONAL_MOBILITY_SPECS } from './autoBusiness';
import {
  getAutoMarketAnchor,
  getAutoMarketBayPoses,
  getCityGarageBayPoses,
  getCountryDachaAnchor,
  getDachaGarageBayPoses,
  getDealershipInteriorPoses,
  getPlayerGaragesAnchor,
  GarageBayWorldPose,
  QUAD_OFFSETS,
} from './cityBuildings';
import { attachCarConditionOverlay, CarConditionVisualHandle } from './car3dCondition';
import { buildDetailedSuperbike3D, SuperbikeRig } from './moto3d';
import { Car3DInstance, createCar3D } from './neonDrift/car3d';
import type { TrafficChassisId } from './neonDrift/coreStub';
import { createPersonalMobilityRig, PersonalMobilityRig } from './personalMobility3d';
import {
  BIKE_ORDER,
  BIKE_SPECS,
  BikeId,
  BikePaintConfig,
} from './types';

export type AutoWorldInteractTarget =
  | {
      kind: 'npc';
      npcId: string;
      npcName: string;
      roleLabel: string;
      statusActivity: string;
      distanceM: number;
      worldX: number;
      worldZ: number;
    }
  | {
      kind: 'garage_bike';
      bikeId: BikeId;
      label: string;
      bayId: string;
      distanceM: number;
      worldX: number;
      worldZ: number;
    }
  | {
      kind: 'garage_mobility';
      mobilityId: PersonalMobilityId;
      label: string;
      bayId: string;
      distanceM: number;
      worldX: number;
      worldZ: number;
    }
  | {
      kind: 'garage_car';
      car: OwnedCarRecord;
      bayId: string;
      distanceM: number;
      worldX: number;
      worldZ: number;
    }
  | {
      kind: 'garage_terminal';
      garageLocation: 'city_garage' | 'dacha_garage';
      label: string;
      distanceM: number;
      worldX: number;
      worldZ: number;
    }
  | {
      kind: 'market_lot';
      lot: MarketLotItem;
      bayId: string;
      distanceM: number;
      worldX: number;
      worldZ: number;
    }
  | {
      kind: 'dacha_porch';
      label: string;
      distanceM: number;
      worldX: number;
      worldZ: number;
    };

export interface AutoWorldCollisionResult {
  hit: boolean;
  resolvedX: number;
  resolvedZ: number;
  normalX: number;
  normalZ: number;
  hitLabel: string;
}

export interface AutoWorldSyncPayload {
  autoBusiness: AutoBusinessState;
  unlockedBikes: BikeId[];
  selectedBikeId: BikeId;
  bikePaints: Record<BikeId, BikePaintConfig>;
  activeVehicleMode:
    | 'bike'
    | 'marshrutka'
    | 'taxi'
    | 'car'
    | PersonalMobilityId
    | 'on_foot';
  activeOwnedCarId: string | null;
  playerInInterior: boolean;
}

interface ActiveCarDisplayEntry {
  slotKey: string;
  bay: GarageBayWorldPose;
  car3d: Car3DInstance;
  cond: CarConditionVisualHandle;
  chassisKey: string;
  carRecord?: OwnedCarRecord;
  marketLot?: MarketLotItem;
  isForSale: boolean;
  visible: boolean;
  halfW: number;
  halfL: number;
  label: string;
}

interface ActiveBikeDisplayEntry {
  bikeId: BikeId;
  rig: SuperbikeRig;
  bay: GarageBayWorldPose;
  visible: boolean;
}

interface ActiveMobilityDisplayEntry {
  mobilityId: PersonalMobilityId;
  rig: PersonalMobilityRig;
  bay: GarageBayWorldPose;
  visible: boolean;
}

export type AutoNpcRoleKind =
  | 'mechanic_city'
  | 'mechanic_dacha'
  | 'washer'
  | 'dealer_manager'
  | 'market_broker'
  | 'assistant'
  | 'market_buyer_flipper'
  | 'market_buyer_clean'
  | 'market_seller'
  | 'vip_buyer';

export interface AutoNpcSpec {
  id: string;
  name: string;
  roleLabel: string;
  roleKind: AutoNpcRoleKind;
  waypoints: Array<{ x: number; z: number; pauseSec: number; activity: string; anim: 'wrench' | 'wipe' | 'tablet' | 'inspect' | 'stand' }>;
  shirtHex: string;
  pantsHex: string;
  accentHex: string;
  hairHex: string;
  hasCap: boolean;
  propKind: 'wrench' | 'sponge' | 'tablet' | 'handbag' | 'cane';
}

interface LivingAutoNpcInstance {
  spec: AutoNpcSpec;
  root: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torso: THREE.Group;
  talkRing: THREE.Mesh;
  worldX: number;
  worldZ: number;
  yaw: number;
  wpIdx: number;
  pauseTimer: number;
  walkPhase: number;
  currentActivity: string;
  currentAnim: 'wrench' | 'wipe' | 'tablet' | 'inspect' | 'stand';
}

function makeWorldPointConverter(bx: number, bz: number, q: number) {
  const blockCenterX = (bx + 0.5) * 260;
  const blockCenterZ = (bz + 0.5) * 260;
  const [qx, qz, qRot] = QUAD_OFFSETS[q];
  const cosR = Math.cos(qRot);
  const sinR = Math.sin(qRot);
  return (lx: number, lz: number) => ({
    x: blockCenterX + qx + lx * cosR + lz * sinR,
    z: blockCenterZ + qz - lx * sinR + lz * cosR,
  });
}

function buildAutoNpcList(): AutoNpcSpec[] {
  const cityGar = makeWorldPointConverter(0, -2, 3);
  const dacha = makeWorldPointConverter(0, -5, 2);
  const wash = makeWorldPointConverter(0, -2, 2);
  const market = makeWorldPointConverter(-1, -3, 3);
  const dealer = getDealershipInteriorPoses(0, -2, 1);
  const dealerConv = makeWorldPointConverter(0, -2, 1);

  return [
    {
      id: 'crew_artem_gromov',
      name: 'Артём «Ключ» Громов',
      roleLabel: 'Механик и кузовщик Автогаража',
      roleKind: 'mechanic_city',
      shirtHex: '#b91c1c',
      pantsHex: '#1e293b',
      accentHex: '#f59e0b',
      hairHex: '#1c1917',
      hasCap: true,
      propKind: 'wrench',
      waypoints: [
        { ...cityGar(1.4, -7.2), pauseSec: 5.0, activity: 'Сверяет смету ремонта на стенде', anim: 'tablet' },
        { ...cityGar(5.6, -1.2), pauseSec: 6.5, activity: 'Протягивает рычаги подвески в боксе №1', anim: 'wrench' },
        { ...cityGar(10.8, -1.2), pauseSec: 5.5, activity: 'Осматривает зазоры крыла и бампера', anim: 'inspect' },
      ],
    },
    {
      id: 'crew_viktor_savelyev',
      name: 'Виктор Савельев',
      roleLabel: 'Мастер ДВС и ходовой на Даче',
      roleKind: 'mechanic_dacha',
      shirtHex: '#1d4ed8',
      pantsHex: '#0f172a',
      accentHex: '#38bdf8',
      hairHex: '#57534e',
      hasCap: true,
      propKind: 'wrench',
      waypoints: [
        { ...dacha(3.2, -1.2), pauseSec: 6.0, activity: 'Настраивает зажигание и впуск в дачном боксе', anim: 'wrench' },
        { ...dacha(10.0, -1.2), pauseSec: 5.5, activity: 'Проверяет давление шин у второго бокса', anim: 'inspect' },
        { ...dacha(-3.8, 5.4), pauseSec: 4.5, activity: 'Отдыхает у веранды с термосом', anim: 'stand' },
      ],
    },
    {
      id: 'crew_ruslan_karimov',
      name: 'Руслан «Пена» Каримов',
      roleLabel: 'Мастер автомойки и детейлинга',
      roleKind: 'washer',
      shirtHex: '#0284c7',
      pantsHex: '#0f172a',
      accentHex: '#22d3ee',
      hairHex: '#090d16',
      hasCap: false,
      propKind: 'sponge',
      waypoints: [
        { ...wash(-6.5, 4.5), pauseSec: 6.0, activity: 'Смывает дорожную грязь активной пеной', anim: 'wipe' },
        { ...wash(2.0, 4.5), pauseSec: 5.0, activity: 'Натирает кузов воском до блеска', anim: 'wipe' },
        { ...cityGar(14.5, 5.2), pauseSec: 4.5, activity: 'Заглянул в Автогараж протереть стёкла', anim: 'wipe' },
      ],
    },
    {
      id: 'crew_eduard_volkov',
      name: 'Эдуард «Шоурум» Волков',
      roleLabel: 'Менеджер Prestige Auto Gallery',
      roleKind: 'dealer_manager',
      shirtHex: '#18181b',
      pantsHex: '#09090b',
      accentHex: '#38bdf8',
      hairHex: '#3f3f46',
      hasCap: false,
      propKind: 'tablet',
      waypoints: [
        { x: dealer.receptionNpcPose.worldX, z: dealer.receptionNpcPose.worldZ, pauseSec: 6.0, activity: 'Ведёт прайс-лист комиссионных авто', anim: 'tablet' },
        { ...dealerConv(-7.6, -1.6), pauseSec: 5.0, activity: 'Проверяет экспозицию суперкаров на подиумах', anim: 'inspect' },
        { ...dealerConv(5.2, 2.5), pauseSec: 4.8, activity: 'Встречает гостей у VIP-въезда шоурума', anim: 'stand' },
      ],
    },
    {
      id: 'crew_margarita_zaytseva',
      name: 'Маргарита Зайцева',
      roleLabel: 'Брокер Авторынка «Ночной Базар»',
      roleKind: 'market_broker',
      shirtHex: '#881337',
      pantsHex: '#18181b',
      accentHex: '#fbbf24',
      hairHex: '#451a03',
      hasCap: false,
      propKind: 'tablet',
      waypoints: [
        { ...market(10.8, -3.5), pauseSec: 5.5, activity: 'Оформляет заявки на выкуп и комиссию', anim: 'tablet' },
        { ...market(-1.2, -1.8), pauseSec: 5.0, activity: 'Оценивает рыночную стоимость лотов в ряду', anim: 'inspect' },
        { ...market(-9.0, 2.2), pauseSec: 4.5, activity: 'Проводит покупателей к передней линии авто', anim: 'stand' },
      ],
    },
    {
      id: 'crew_ilya_sorokin',
      name: 'Илья Сорокин',
      roleLabel: 'Помощник по Мотогаражу и перегону',
      roleKind: 'assistant',
      shirtHex: '#059669',
      pantsHex: '#1e293b',
      accentHex: '#a3e635',
      hairHex: '#92400e',
      hasCap: true,
      propKind: 'tablet',
      waypoints: [
        { ...cityGar(-9.6, -0.8), pauseSec: 5.2, activity: 'Проверяет давление шин в Мотогараже', anim: 'inspect' },
        { ...cityGar(-6.0, 5.4), pauseSec: 4.8, activity: 'Протирает самокат и дежурит у терминала', anim: 'wipe' },
        { ...cityGar(-2.2, 7.6), pauseSec: 4.2, activity: 'Готовит ключи к перегону транспорта', anim: 'tablet' },
      ],
    },
    {
      id: 'market_denis_kravtsov',
      name: 'Денис Кравцов',
      roleLabel: 'Перекуп (скупает битые и авто под проект)',
      roleKind: 'market_buyer_flipper',
      shirtHex: '#312e81',
      pantsHex: '#0f172a',
      accentHex: '#f59e0b',
      hairHex: '#090d16',
      hasCap: true,
      propKind: 'tablet',
      waypoints: [
        { ...market(-11.2, -2.2), pauseSec: 6.0, activity: 'Замеряет толщиномером лонжерон и капот', anim: 'inspect' },
        { ...market(-3.6, -2.0), pauseSec: 5.5, activity: 'Прикидывает стоимость ремонта битого седана', anim: 'tablet' },
        { ...market(6.5, 4.2), pauseSec: 4.5, activity: 'Осматривает подъезжающие на оценку машины', anim: 'stand' },
      ],
    },
    {
      id: 'market_oksana_melnik',
      name: 'Оксана Мельник',
      roleLabel: 'Частный покупатель чистых городских авто',
      roleKind: 'market_buyer_clean',
      shirtHex: '#0f766e',
      pantsHex: '#f8fafc',
      accentHex: '#34d399',
      hairHex: '#78350f',
      hasCap: false,
      propKind: 'handbag',
      waypoints: [
        { ...market(-8.4, 9.6), pauseSec: 5.8, activity: 'Ищет чистое небитое авто без переплаты', anim: 'inspect' },
        { ...market(-1.6, 9.6), pauseSec: 5.2, activity: 'Сравнивает пробег и чистоту салона', anim: 'stand' },
        { ...market(7.2, 2.2), pauseSec: 4.8, activity: 'Спрашивает брокера про свежие поступления', anim: 'stand' },
      ],
    },
    {
      id: 'market_nikolay_petrovich',
      name: 'Николай Петрович',
      roleLabel: 'Продавец машин с пробегом и под ремонт',
      roleKind: 'market_seller',
      shirtHex: '#78350f',
      pantsHex: '#292524',
      accentHex: '#fde047',
      hairHex: '#cbd5e1',
      hasCap: true,
      propKind: 'cane',
      waypoints: [
        { ...market(3.5, -2.0), pauseSec: 7.0, activity: 'Продаёт свои потрёпанные и битые авто из гаража', anim: 'stand' },
        { ...market(-4.0, -1.6), pauseSec: 6.0, activity: 'Открывает капот и показывает состояние мотора', anim: 'inspect' },
      ],
    },
    {
      id: 'market_kristina_li',
      name: 'Кристина Ли',
      roleLabel: 'Покупатель спорткаров и шоурум-класса',
      roleKind: 'vip_buyer',
      shirtHex: '#9d174d',
      pantsHex: '#18181b',
      accentHex: '#f472b6',
      hairHex: '#09090b',
      hasCap: false,
      propKind: 'handbag',
      waypoints: [
        { ...dealerConv(-2.2, 1.8), pauseSec: 6.0, activity: 'Любуется блеском суперкаров в Prestige Auto', anim: 'inspect' },
        { ...dealerConv(5.8, 3.8), pauseSec: 5.0, activity: 'Оценивает эксклюзивные купе на VIP-подиуме', anim: 'stand' },
      ],
    },
  ];
}

export interface GarageAndAutoWorldRig {
  syncState: (payload: AutoWorldSyncPayload) => void;
  update: (
    dt: number,
    elapsedSec: number,
    playerX: number,
    playerZ: number,
    talkingNpcId: string | null
  ) => void;
  resolveCollisions: (
    worldX: number,
    worldZ: number,
    radius?: number
  ) => AutoWorldCollisionResult;
  queryNearestInteraction: (
    worldX: number,
    worldZ: number,
    isOnFoot: boolean
  ) => AutoWorldInteractTarget | null;
  getNpcSpecs: () => AutoNpcSpec[];
  getNpcSnapshot: (npcId: string) => { spec: AutoNpcSpec; activity: string; worldX: number; worldZ: number } | null;
  dispose: () => void;
}

export function buildGarageAndAutoWorldRig(
  parentGroup: THREE.Group
): GarageAndAutoWorldRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  parentGroup.add(root);

  const cityGarageBays = getCityGarageBayPoses();
  const dachaBays = getDachaGarageBayPoses();
  const marketBays = getAutoMarketBayPoses();
  const cityGarAnchor = getPlayerGaragesAnchor();
  const dachaAnchor = getCountryDachaAnchor();
  const marketAnchor = getAutoMarketAnchor();

  // Dynamic display pools
  const bikeEntries = new Map<BikeId, ActiveBikeDisplayEntry>();
  const mobilityEntries = new Map<PersonalMobilityId, ActiveMobilityDisplayEntry>();
  const carEntries = new Map<string, ActiveCarDisplayEntry>();

  let lastPayload: AutoWorldSyncPayload | null = null;
  let dirtySync = false;

  const rebuildOrUpdateCars = (payload: AutoWorldSyncPayload) => {
    const ab = payload.autoBusiness;
    const hideOwnedCarId =
      payload.activeVehicleMode === 'car' || payload.activeVehicleMode === 'taxi'
        ? payload.activeOwnedCarId
        : null;

    const desiredSlots = new Map<
      string,
      {
        bay: GarageBayWorldPose;
        chassisId: TrafficChassisId;
        bodyHex: string;
        neonHex: string;
        carRecord?: OwnedCarRecord;
        marketLot?: MarketLotItem;
        isForSale: boolean;
        label: string;
      }
    >();

    // 1. City Auto-Garage cars (excluding actively driven car & consignment away cars)
    const cityCars = ab.ownedCars.filter(
      (c) => c.location === 'city_garage' && c.id !== hideOwnedCarId && !c.consignmentOrder
    );
    for (let i = 0; i < Math.min(cityCars.length, cityGarageBays.autoBays.length); i++) {
      const car = cityCars[i];
      const bay = cityGarageBays.autoBays[i];
      desiredSlots.set(bay.bayId, {
        bay,
        chassisId: car.chassisId,
        bodyHex: car.upgrades.paintHex,
        neonHex: car.upgrades.neonHex,
        carRecord: car,
        isForSale: Boolean(car.onlineListingPriceUsd),
        label: `${car.brand} ${car.modelName}`,
      });
    }

    // 2. Dacha Garage cars
    const dachaCars = ab.ownedCars.filter(
      (c) => c.location === 'dacha_garage' && c.id !== hideOwnedCarId && !c.consignmentOrder
    );
    for (let i = 0; i < Math.min(dachaCars.length, dachaBays.autoBays.length); i++) {
      const car = dachaCars[i];
      const bay = dachaBays.autoBays[i];
      desiredSlots.set(bay.bayId, {
        bay,
        chassisId: car.chassisId,
        bodyHex: car.upgrades.paintHex,
        neonHex: car.upgrades.neonHex,
        carRecord: car,
        isForSale: Boolean(car.onlineListingPriceUsd),
        label: `${car.brand} ${car.modelName}`,
      });
    }

    // 3. Auto Market active lots
    for (let i = 0; i < Math.min(ab.marketLots.length, marketBays.lotBays.length); i++) {
      const lot = ab.marketLots[i];
      const bay = marketBays.lotBays[i];
      desiredSlots.set(bay.bayId, {
        bay,
        chassisId: lot.chassisId,
        bodyHex: lot.paintHex,
        neonHex: lot.neonHex,
        marketLot: lot,
        isForSale: true,
        label: `${lot.brand} ${lot.modelName}`,
      });
    }

    // 4. Player Car currently on Consignment -> sits physically on Market Appraisal Bay or Dealership VIP Turntable!
    const consignCar = ab.ownedCars.find(
      (c) => c.location === 'on_consignment' && Boolean(c.consignmentOrder)
    );
    if (consignCar && consignCar.consignmentOrder) {
      if (consignCar.consignmentOrder.venueKind === 'auto_market') {
        desiredSlots.set(marketBays.appraisalBay.bayId, {
          bay: marketBays.appraisalBay,
          chassisId: consignCar.chassisId,
          bodyHex: consignCar.upgrades.paintHex,
          neonHex: consignCar.upgrades.neonHex,
          carRecord: consignCar,
          isForSale: true,
          label: `На продаже: ${consignCar.brand} ${consignCar.modelName}`,
        });
      } else {
        const dealerVip = getDealershipInteriorPoses(0, -2, 1).vipTurntablePose;
        desiredSlots.set('dealership_vip_consign', {
          bay: {
            bayId: 'dealership_vip_consign',
            zone: 'dealership_vip',
            slotIndex: 0,
            worldX: dealerVip.worldX,
            worldY: dealerVip.worldY,
            worldZ: dealerVip.worldZ,
            worldYaw: dealerVip.worldYaw,
          },
          chassisId: consignCar.chassisId,
          bodyHex: consignCar.upgrades.paintHex,
          neonHex: consignCar.upgrades.neonHex,
          carRecord: consignCar,
          isForSale: true,
          label: `В шоуруме: ${consignCar.brand} ${consignCar.modelName}`,
        });
      }
    }

    // Hide obsolete entries
    for (const [key, entry] of carEntries) {
      if (!desiredSlots.has(key)) {
        entry.visible = false;
        entry.car3d.group.visible = false;
      }
    }

    // Create / update active entries
    for (const [key, spec] of desiredSlots) {
      const chassisKey = `${spec.chassisId}|${spec.bodyHex}|${spec.neonHex}`;
      let entry = carEntries.get(key);
      if (!entry || entry.chassisKey !== chassisKey) {
        if (entry) {
          root.remove(entry.car3d.group);
          entry.cond.dispose();
          entry.car3d.dispose();
        }
        const car3d = createCar3D(spec.chassisId, spec.bodyHex, spec.neonHex, false, undefined, false);
        const halfW = car3d.collisionHalfWidth || 0.96;
        const halfL = car3d.collisionHalfLength || 2.24;
        const cond = attachCarConditionOverlay(car3d.group, halfW, halfL);
        root.add(car3d.group);
        entry = {
          slotKey: key,
          bay: spec.bay,
          car3d,
          cond,
          chassisKey,
          isForSale: spec.isForSale,
          visible: true,
          halfW,
          halfL,
          label: spec.label,
        };
        carEntries.set(key, entry);
      }

      entry.bay = spec.bay;
      entry.carRecord = spec.carRecord;
      entry.marketLot = spec.marketLot;
      entry.isForSale = spec.isForSale;
      entry.label = spec.label;
      entry.visible = true;

      entry.car3d.group.position.set(spec.bay.worldX, spec.bay.worldY, spec.bay.worldZ);
      entry.car3d.group.rotation.set(0, spec.bay.worldYaw, 0);
      entry.car3d.group.visible = true;

      const cCond = spec.carRecord?.condition ?? spec.marketLot?.condition ?? {
        bodyHealth: 100,
        engineHealth: 100,
        suspensionHealth: 100,
        cleanliness: 100,
      };
      entry.cond.applyCondition({
        bodyHealth: cCond.bodyHealth,
        engineHealth: cCond.engineHealth,
        cleanliness: cCond.cleanliness,
        isForSale: spec.isForSale,
      });
    }
  };

  const syncBikeAndMobilitySlots = (payload: AutoWorldSyncPayload, nearCityGarage: boolean) => {
    // Motorcycles in City Moto-Garage
    for (let i = 0; i < BIKE_ORDER.length; i++) {
      const bId = BIKE_ORDER[i];
      const unlocked = payload.unlockedBikes.includes(bId);
      const hiddenBecauseRiding =
        payload.activeVehicleMode === 'bike' && payload.selectedBikeId === bId;
      const shouldShow = unlocked && !hiddenBecauseRiding && nearCityGarage;

      let entry = bikeEntries.get(bId);
      if (shouldShow && !entry) {
        const spec = BIKE_SPECS[bId];
        const paint = payload.bikePaints[bId] || {
          bodyHex: spec.defaultBodyHex,
          neonHex: spec.defaultNeonHex,
        };
        const rig = buildDetailedSuperbike3D(paint.bodyHex, paint.neonHex);
        if (rig.setRiderMounted) rig.setRiderMounted(false);
        const bay = cityGarageBays.motoBays[i % cityGarageBays.motoBays.length];
        rig.rootGroup.position.set(bay.worldX, bay.worldY, bay.worldZ);
        rig.rootGroup.rotation.set(0, bay.worldYaw, 0.08);
        root.add(rig.rootGroup);
        entry = { bikeId: bId, rig, bay, visible: true };
        bikeEntries.set(bId, entry);
      }

      if (entry) {
        entry.visible = unlocked && !hiddenBecauseRiding;
        entry.rig.rootGroup.visible = entry.visible && nearCityGarage;
        if (entry.rig.rootGroup.visible) {
          const spec = BIKE_SPECS[bId];
          const paint = payload.bikePaints[bId] || {
            bodyHex: spec.defaultBodyHex,
            neonHex: spec.defaultNeonHex,
          };
          entry.rig.applyPaint(paint.bodyHex, paint.neonHex);
        }
      }
    }

    // 4 Personal Mobility units in City Moto-Garage front bays
    for (let i = 0; i < PERSONAL_MOBILITY_ORDER.length; i++) {
      const mId = PERSONAL_MOBILITY_ORDER[i];
      const unitState = payload.autoBusiness.ownedMobility[mId];
      const unlocked = Boolean(unitState?.owned);
      const hiddenBecauseRiding = payload.activeVehicleMode === mId;
      const shouldShow = unlocked && !hiddenBecauseRiding && nearCityGarage;

      let entry = mobilityEntries.get(mId);
      if (shouldShow && !entry) {
        const spec = PERSONAL_MOBILITY_SPECS[mId];
        const rig = createPersonalMobilityRig(
          mId,
          unitState?.bodyHex || spec.defaultBodyHex,
          unitState?.neonHex || spec.defaultNeonHex
        );
        rig.setRiderMounted(false);
        const bay = cityGarageBays.mobilityBays[i % cityGarageBays.mobilityBays.length];
        rig.rootGroup.position.set(bay.worldX, bay.worldY, bay.worldZ);
        rig.rootGroup.rotation.set(0, bay.worldYaw, 0);
        root.add(rig.rootGroup);
        entry = { mobilityId: mId, rig, bay, visible: true };
        mobilityEntries.set(mId, entry);
      }
      if (entry) {
        entry.visible = unlocked && !hiddenBecauseRiding;
        entry.rig.rootGroup.visible = entry.visible && nearCityGarage;
      }
    }
  };

  /* ============================================================================
     10 NAMED LIVING AUTOMOTIVE NPCs (Wrenching, Washing, Dealing, Buying!)
     ============================================================================ */
  const npcSpecs = buildAutoNpcList();
  const npcs: LivingAutoNpcInstance[] = [];

  const createNpcInstance = (spec: AutoNpcSpec): LivingAutoNpcInstance => {
    const grp = new THREE.Group();
    const shirtMat = track(createAdaptivePbrMaterial({ color: spec.shirtHex, roughness: 0.65, metalness: 0.12 }));
    const pantsMat = track(createAdaptivePbrMaterial({ color: spec.pantsHex, roughness: 0.78, metalness: 0.06 }));
    const accentMat = track(createAdaptivePbrMaterial({ color: spec.accentHex, roughness: 0.4, metalness: 0.35 }));
    const skinMat = track(createAdaptivePbrMaterial({ color: '#eec49b', roughness: 0.65, metalness: 0.02 }));
    const hairMat = track(createAdaptivePbrMaterial({ color: spec.hairHex, roughness: 0.8, metalness: 0.05 }));
    const shoeMat = track(createAdaptivePbrMaterial({ color: '#0f172a', roughness: 0.7, metalness: 0.1 }));

    const torso = new THREE.Group();
    torso.position.set(0, 0.9, 0);
    const chest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.16, 0.56, 12)), shirtMat);
    chest.position.y = 0.28;
    const stripe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.184, 0.184, 0.09, 12)), accentMat);
    stripe.position.y = 0.38;
    torso.add(chest, stripe);

    const head = new THREE.Group();
    head.position.set(0, 0.64, 0);
    const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 14, 10)), skinMat);
    const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.136, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)), hairMat);
    hair.position.y = 0.02;
    head.add(skull, hair);
    if (spec.hasCap) {
      const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.135, 0.14, 0.09, 12)), accentMat);
      cap.position.y = 0.09;
      const brim = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.02, 0.12)), accentMat);
      brim.position.set(0, 0.06, 0.13);
      head.add(cap, brim);
    }
    torso.add(head);

    const makeArm = (sx: number, withProp: boolean) => {
      const arm = new THREE.Group();
      arm.position.set(sx * 0.22, 0.5, 0);
      const limb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.036, 0.52, 8)), shirtMat);
      limb.position.y = -0.24;
      const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.044, 8, 6)), skinMat);
      hand.position.y = -0.52;
      arm.add(limb, hand);

      if (withProp) {
        if (spec.propKind === 'wrench') {
          const wrench = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.04, 0.32)), track(createAdaptivePbrMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.9 })));
          wrench.position.set(0, -0.53, 0.12);
          arm.add(wrench);
        } else if (spec.propKind === 'sponge') {
          const sponge = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.07, 0.16)), track(createAdaptivePbrMaterial({ color: '#38bdf8', roughness: 0.85, metalness: 0.02 })));
          sponge.position.set(0, -0.54, 0.06);
          arm.add(sponge);
        } else if (spec.propKind === 'tablet') {
          const tab = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.02, 0.26)), track(new THREE.MeshBasicMaterial({ color: '#38bdf8' })));
          tab.position.set(0, -0.5, 0.12);
          tab.rotation.x = 0.4;
          arm.add(tab);
        } else if (spec.propKind === 'handbag') {
          const bag = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.24, 0.28)), accentMat);
          bag.position.set(0, -0.58, 0);
          arm.add(bag);
        } else if (spec.propKind === 'cane') {
          const cane = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.014, 0.82, 6)), track(createAdaptivePbrMaterial({ color: '#451a03', roughness: 0.6 })));
          cane.position.set(0, -0.82, 0.14);
          arm.add(cane);
        }
      }
      torso.add(arm);
      return arm;
    };

    const leftArm = makeArm(-1, false);
    const rightArm = makeArm(1, true);

    const makeLeg = (sx: number) => {
      const leg = new THREE.Group();
      leg.position.set(sx * 0.095, 0.9, 0);
      const pant = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.05, 0.82, 8)), pantsMat);
      pant.position.y = -0.41;
      const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.08, 0.22)), shoeMat);
      shoe.position.set(0, -0.84, 0.04);
      leg.add(pant, shoe);
      return leg;
    };
    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    const talkRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.46, 0.56, 24)),
      track(new THREE.MeshBasicMaterial({ color: spec.accentHex, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }))
    );
    talkRing.rotation.x = -Math.PI / 2;
    talkRing.position.y = 0.04;
    talkRing.visible = false;

    grp.add(torso, leftLeg, rightLeg, talkRing);
    const wp0 = spec.waypoints[0];
    grp.position.set(wp0.x, 0.12, wp0.z);
    root.add(grp);

    return {
      spec,
      root: grp,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      torso,
      talkRing,
      worldX: wp0.x,
      worldZ: wp0.z,
      yaw: 0,
      wpIdx: 0,
      pauseTimer: 2.0 + (npcs.length % 3) * 1.1,
      walkPhase: 0,
      currentActivity: wp0.activity,
      currentAnim: wp0.anim,
    };
  };

  for (const sp of npcSpecs) {
    npcs.push(createNpcInstance(sp));
  }

  return {
    syncState(payload) {
      lastPayload = payload;
      dirtySync = true;
    },
    update(dt, elapsedSec, playerX, playerZ, talkingNpcId) {
      const distCity = Math.hypot(playerX - cityGarAnchor.worldX, playerZ - cityGarAnchor.worldZ);
      const distDacha = Math.hypot(playerX - dachaAnchor.worldX, playerZ - dachaAnchor.worldZ);
      const distMarket = Math.hypot(playerX - marketAnchor.worldX, playerZ - marketAnchor.worldZ);
      const nearCityGarage = distCity < 190;

      if (dirtySync && lastPayload) {
        dirtySync = false;
        rebuildOrUpdateCars(lastPayload);
        syncBikeAndMobilitySlots(lastPayload, nearCityGarage);
      } else if (lastPayload && nearCityGarage) {
        // Ensure bikes/mobility appear smoothly as player drives back toward Home Garage
        for (const [, e] of bikeEntries) {
          e.rig.rootGroup.visible = e.visible;
        }
        for (const [, m] of mobilityEntries) {
          m.rig.rootGroup.visible = m.visible;
        }
      }

      // Animate visible cars (condition smoke / sale cone / gloss)
      if (distCity < 220 || distDacha < 220 || distMarket < 220) {
        for (const [, c] of carEntries) {
          if (c.visible) c.cond.updateAnimation(elapsedSec);
        }
      }

      // Animate & patrol living NPCs
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        const distPlayer = Math.hypot(n.worldX - playerX, n.worldZ - playerZ);
        if (distPlayer > 220) {
          n.root.visible = false;
          continue;
        }
        n.root.visible = true;

        const isTalkingToThis = talkingNpcId === n.spec.id || distPlayer < 3.6;
        n.talkRing.visible = distPlayer < 4.5;
        if (n.talkRing.visible) {
          const s = 1 + Math.sin(elapsedSec * 4.0) * 0.08;
          n.talkRing.scale.set(s, s, 1);
        }

        const wp = n.spec.waypoints[n.wpIdx];
        if (talkingNpcId === n.spec.id || (distPlayer < 2.8 && n.pauseTimer > 0)) {
          // Turn politely toward player
          const wantYaw = Math.atan2(playerX - n.worldX, playerZ - n.worldZ);
          const diff = Math.atan2(Math.sin(wantYaw - n.yaw), Math.cos(wantYaw - n.yaw));
          n.yaw += diff * Math.min(1, dt * 8);
          n.walkPhase = 0;
          n.leftLeg.rotation.x = 0;
          n.rightLeg.rotation.x = 0;
          n.torso.position.y = 0.9;
          n.rightArm.rotation.x = -0.35 + Math.sin(elapsedSec * 2.4) * 0.1;
          n.leftArm.rotation.x = 0.05;
        } else if (n.pauseTimer > 0) {
          n.pauseTimer -= dt;
          n.leftLeg.rotation.x = 0;
          n.rightLeg.rotation.x = 0;

          if (n.currentAnim === 'wrench') {
            n.torso.position.y = 0.72;
            n.torso.rotation.x = 0.32;
            n.rightArm.rotation.x = -0.75 + Math.sin(elapsedSec * 6.5) * 0.25;
            n.leftArm.rotation.x = -0.45;
          } else if (n.currentAnim === 'wipe') {
            n.torso.position.y = 0.88;
            n.torso.rotation.x = 0.14;
            n.rightArm.rotation.x = -0.95;
            n.rightArm.rotation.z = Math.sin(elapsedSec * 7.2) * 0.35;
          } else if (n.currentAnim === 'tablet') {
            n.torso.position.y = 0.9;
            n.torso.rotation.x = 0.05;
            n.rightArm.rotation.x = -0.82;
            n.leftArm.rotation.x = -0.5;
          } else if (n.currentAnim === 'inspect') {
            n.torso.position.y = 0.84;
            n.torso.rotation.x = 0.2;
            n.head.rotation.y = Math.sin(elapsedSec * 1.6) * 0.32;
            n.rightArm.rotation.x = -0.3;
          } else {
            n.torso.position.y = 0.9;
            n.torso.rotation.x = 0;
            n.head.rotation.y = Math.sin(elapsedSec * 0.9 + i) * 0.22;
            n.rightArm.rotation.x = 0;
            n.leftArm.rotation.x = 0;
          }

          if (n.pauseTimer <= 0) {
            n.wpIdx = (n.wpIdx + 1) % n.spec.waypoints.length;
            const nextWp = n.spec.waypoints[n.wpIdx];
            n.currentActivity = `Идёт к точке: ${nextWp.activity}`;
          }
        } else {
          // Walk cleanly to waypoint
          const dx = wp.x - n.worldX;
          const dz = wp.z - n.worldZ;
          const d = Math.hypot(dx, dz);
          if (d < 0.25) {
            n.pauseTimer = wp.pauseSec;
            n.currentActivity = wp.activity;
            n.currentAnim = wp.anim;
          } else {
            const speed = isTalkingToThis ? 0.55 : 1.25;
            const step = Math.min(d, speed * dt);
            n.worldX += (dx / d) * step;
            n.worldZ += (dz / d) * step;
            const wantYaw = Math.atan2(dx, dz);
            const diff = Math.atan2(Math.sin(wantYaw - n.yaw), Math.cos(wantYaw - n.yaw));
            n.yaw += diff * Math.min(1, dt * 8);

            n.walkPhase += dt * 7.2;
            const sw = Math.sin(n.walkPhase);
            n.torso.position.y = 0.9 + Math.abs(Math.cos(n.walkPhase)) * 0.025;
            n.torso.rotation.x = 0.04;
            n.head.rotation.y = 0;
            n.leftLeg.rotation.x = sw * 0.45;
            n.rightLeg.rotation.x = -sw * 0.45;
            n.leftArm.rotation.x = -sw * 0.35;
            n.rightArm.rotation.x = sw * 0.25;
            n.rightArm.rotation.z = 0;
          }
        }

        n.root.position.set(n.worldX, 0.12, n.worldZ);
        n.root.rotation.y = n.yaw;
      }
    },
    resolveCollisions(worldX, worldZ, radius = 0.46) {
      // Check dynamic parked cars in garages & market
      for (const [, entry] of carEntries) {
        if (!entry.visible) continue;
        const dx = worldX - entry.bay.worldX;
        const dz = worldZ - entry.bay.worldZ;
        if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
        const cosR = Math.cos(entry.bay.worldYaw);
        const sinR = Math.sin(entry.bay.worldYaw);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        const ex = entry.halfW + radius;
        const ez = entry.halfL + radius;
        if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
          const penX = ex - Math.abs(lx);
          const penZ = ez - Math.abs(lz);
          let nlx = lx;
          let nlz = lz;
          let nX = 0;
          let nZ = 0;
          if (penX < penZ) {
            const s = lx >= 0 ? 1 : -1;
            nlx = s * ex;
            nX = s;
          } else {
            const s = lz >= 0 ? 1 : -1;
            nlz = s * ez;
            nZ = s;
          }
          return {
            hit: true,
            resolvedX: entry.bay.worldX + nlx * cosR + nlz * sinR,
            resolvedZ: entry.bay.worldZ - nlx * sinR + nlz * cosR,
            normalX: nX * cosR + nZ * sinR,
            normalZ: -nX * sinR + nZ * cosR,
            hitLabel: entry.label,
          };
        }
      }

      // Soft solid separation for living automotive NPCs
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (!n.root.visible) continue;
        const dx = worldX - n.worldX;
        const dz = worldZ - n.worldZ;
        const minSep = 0.36 + radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minSep * minSep && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          return {
            hit: true,
            resolvedX: n.worldX + nx * minSep,
            resolvedZ: n.worldZ + nz * minSep,
            normalX: nx,
            normalZ: nz,
            hitLabel: n.spec.name,
          };
        }
      }

      return { hit: false, resolvedX: worldX, resolvedZ: worldZ, normalX: 0, normalZ: 0, hitLabel: '' };
    },
    queryNearestInteraction(worldX, worldZ, isOnFoot) {
      let bestDist = Infinity;
      let best: AutoWorldInteractTarget | null = null;

      // 1. Living Automotive NPCs (priority when nearby on foot or slow)
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (!n.root.visible) continue;
        const d = Math.hypot(n.worldX - worldX, n.worldZ - worldZ);
        if (d <= (isOnFoot ? 3.2 : 4.2) && d < bestDist) {
          bestDist = d;
          best = {
            kind: 'npc',
            npcId: n.spec.id,
            npcName: n.spec.name,
            roleLabel: n.spec.roleLabel,
            statusActivity: n.currentActivity,
            distanceM: Math.round(d * 10) / 10,
            worldX: n.worldX,
            worldZ: n.worldZ,
          };
        }
      }
      if (best && bestDist <= 2.2) return best;

      // 2. Physical Bikes & Mobility units in Moto-Garage
      if (isOnFoot) {
        for (const [bId, entry] of bikeEntries) {
          if (!entry.visible || !entry.rig.rootGroup.visible) continue;
          const d = Math.hypot(entry.bay.worldX - worldX, entry.bay.worldZ - worldZ);
          if (d <= 2.35 && d < bestDist) {
            bestDist = d;
            best = {
              kind: 'garage_bike',
              bikeId: bId,
              label: BIKE_SPECS[bId].name,
              bayId: entry.bay.bayId,
              distanceM: Math.round(d * 10) / 10,
              worldX: entry.bay.worldX,
              worldZ: entry.bay.worldZ,
            };
          }
        }
        for (const [mId, entry] of mobilityEntries) {
          if (!entry.visible || !entry.rig.rootGroup.visible) continue;
          const d = Math.hypot(entry.bay.worldX - worldX, entry.bay.worldZ - worldZ);
          if (d <= 2.35 && d < bestDist) {
            bestDist = d;
            best = {
              kind: 'garage_mobility',
              mobilityId: mId,
              label: PERSONAL_MOBILITY_SPECS[mId].name,
              bayId: entry.bay.bayId,
              distanceM: Math.round(d * 10) / 10,
              worldX: entry.bay.worldX,
              worldZ: entry.bay.worldZ,
            };
          }
        }
      }

      // 3. Parked Cars in City Auto-Garage, Country Dacha, and Auto Market Lots
      for (const [, entry] of carEntries) {
        if (!entry.visible) continue;
        const d = Math.hypot(entry.bay.worldX - worldX, entry.bay.worldZ - worldZ);
        if (d <= 3.65 && d < bestDist) {
          if (entry.marketLot) {
            bestDist = d;
            best = {
              kind: 'market_lot',
              lot: entry.marketLot,
              bayId: entry.bay.bayId,
              distanceM: Math.round(d * 10) / 10,
              worldX: entry.bay.worldX,
              worldZ: entry.bay.worldZ,
            };
          } else if (entry.carRecord) {
            bestDist = d;
            best = {
              kind: 'garage_car',
              car: entry.carRecord,
              bayId: entry.bay.bayId,
              distanceM: Math.round(d * 10) / 10,
              worldX: entry.bay.worldX,
              worldZ: entry.bay.worldZ,
            };
          }
        }
      }

      // 4. City Garage Terminal Kiosk
      const dTerm = Math.hypot(
        cityGarageBays.terminalPose.worldX - worldX,
        cityGarageBays.terminalPose.worldZ - worldZ
      );
      if (dTerm <= 3.2 && dTerm < bestDist) {
        bestDist = dTerm;
        best = {
          kind: 'garage_terminal',
          garageLocation: 'city_garage',
          label: 'Терминал управления гаражами',
          distanceM: Math.round(dTerm * 10) / 10,
          worldX: cityGarageBays.terminalPose.worldX,
          worldZ: cityGarageBays.terminalPose.worldZ,
        };
      }

      // 5. Country Dacha Porch (enter cottage interior or open dacha garage fleet)
      if (isOnFoot) {
        const dPorch = Math.hypot(
          dachaBays.porchPose.worldX - worldX,
          dachaBays.porchPose.worldZ - worldZ
        );
        if (dPorch <= 3.6 && dPorch < bestDist) {
          bestDist = dPorch;
          best = {
            kind: 'dacha_porch',
            label: 'Загородная дача · Каминная, сауна и спальня-лофт',
            distanceM: Math.round(dPorch * 10) / 10,
            worldX: dachaBays.porchPose.worldX,
            worldZ: dachaBays.porchPose.worldZ,
          };
        }
      }

      return best;
    },
    getNpcSpecs() {
      return npcSpecs;
    },
    getNpcSnapshot(npcId) {
      const f = npcs.find((n) => n.spec.id === npcId);
      if (!f) return null;
      return { spec: f.spec, activity: f.currentActivity, worldX: f.worldX, worldZ: f.worldZ };
    },
    dispose() {
      parentGroup.remove(root);
      for (const [, b] of bikeEntries) b.rig.dispose();
      for (const [, m] of mobilityEntries) m.rig.dispose();
      for (const [, c] of carEntries) {
        c.cond.dispose();
        c.car3d.dispose();
      }
      for (const d of disposables) d.dispose();
    },
  };
}
