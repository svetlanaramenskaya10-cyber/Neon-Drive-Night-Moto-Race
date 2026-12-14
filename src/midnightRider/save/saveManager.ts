import {
  BIKE_ORDER,
  BIKE_SPECS,
  BikeId,
  BikePaintConfig,
  BikeUpgradeLevels,
  CameraMode,
  DashboardStyle,
  DEFAULT_PLAYER_APPEARANCE,
  LeaderboardEntry,
  MAX_UPGRADE_LEVEL,
  PlayerAppearanceConfig,
  sanitizePlayerAppearance,
  TIRE_COMPOUNDS,
  TireCompoundId,
  TransmissionMode,
  WeatherPreset,
} from '../game/types';
import {
  createDefaultMissionState,
  MissionState,
  sanitizeMissionState,
} from '../game/missions';
import {
  createDefaultPizzaProfessionState,
  PizzaProfessionState,
  sanitizePizzaProfessionState,
} from '../game/pizzaStateDefaults';
import type { SaveData as CareerSaveData } from '../game/professions/types';
import {
  createDefaultCareerSaveData,
  sanitizeCareerSaveData,
} from '../game/professions/registry';
import { migratePizzaAndMissionsToCareer } from '../game/professions/jobEngine';
import { cloudSaveAdapter } from '../../save/cloudSaveAdapter';
import { unifiedSaveAdapter } from '../../save/unifiedSaveAdapter';
import {
  BIKE_FUEL_MAX_LITERS,
  MARSHRUTKA_FUEL_MAX_LITERS,
  TAXI_FUEL_MAX_LITERS,
} from '../game/economy';
import {
  AutoBusinessState,
  createDefaultAutoBusinessState,
  sanitizeAutoBusinessState,
} from '../game/autoBusiness';
import {
  createDefaultNightMotoRaceProgress,
  NightMotoRaceProgress,
  sanitizeNightMotoRaceProgress,
} from '../game/race/nightMotoRaceTracks';
import { SHOWROOM_VEHICLE_CATALOG } from '../game/cityBuildings';

export const PRIMARY_KEY = 'neon_overdrive_save_schema_v2';
export const TMP_KEY = 'neon_overdrive_save_schema_v2_tmp';
export const BACKUP_KEY = 'neon_overdrive_save_schema_v2_backup';
export const SLOTS_KEY = 'neon_overdrive_named_slots_v2';
export const MISSION_AUTOSAVE_SLOT_ID = 'moto_autosave_mission';
export const MAX_MANUAL_SLOTS = 10;
export const LEGACY_DIST_KEY = 'neon_overdrive_best_distance_v3';
export const LEGACY_LB_KEY = 'neon_overdrive_leaderboard_v3';

export interface SaveProfileV2 {
  schemaVersion: 2;
  savedAt: number;
  lastSaveReason?: string;
  bestDistance: number;
  totalNearMisses: number;
  selectedBike: BikeId;
  bikePaints: Record<BikeId, BikePaintConfig>;
  tuningCredits: number;
  bikeFuelLiters: number;
  marshrutkaFuelLiters: number;
  taxiFuelLiters: number;
  totalFuelSpentUsd: number;
  totalRoadsideSpentUsd: number;
  ownedTires: TireCompoundId[];
  equippedTire: TireCompoundId;
  ownedShowroomCars: number[];
  upgradeLevels: BikeUpgradeLevels;
  settings: {
    soundEnabled: boolean;
    musicEnabled: boolean;
    cameraMode: CameraMode;
    dashboardStyle: DashboardStyle;
    weatherPreset: WeatherPreset;
    transmissionMode: TransmissionMode;
    shieldDefaultV3?: boolean;
    chaseRiderDefaultV4?: boolean;
  };
  leaderboard: LeaderboardEntry[];
  missionState: MissionState;
  pizzaState: PizzaProfessionState;
  careerState?: CareerSaveData;
  playerAppearance?: PlayerAppearanceConfig;
  autoBusiness?: AutoBusinessState;
  nightMotoRace?: NightMotoRaceProgress;
}

export interface NightMotoSaveSlot {
  id: string;
  name: string;
  savedAt: number;
  isAutosave?: boolean;
  preview: {
    bikeId: BikeId;
    bikeName: string;
    tuningCredits: number;
    bestDistance: number;
    totalNearMisses: number;
    dateFormatted: string;
    timeFormatted: string;
    missionTitle?: string;
    careerSummary?: string;
  };
  profile: SaveProfileV2;
}

export type SaveNotifyListener = (info: {
  updatedAt: number;
  reason: string;
  profile: SaveProfileV2;
}) => void;

export const DEFAULT_LEADERBOARD: LeaderboardEntry[] = [
  { rank: 1, name: 'MIDNIGHT_01', bike: 'Caliburn-M Hyper', score: 46800, distance: 8420, topSpeed: 294 },
  { rank: 2, name: 'AKIRA_KZ', bike: 'Shinobi Type-R', score: 31200, distance: 5640, topSpeed: 289 },
  { rank: 3, name: 'NIGHT_RUNNER', bike: 'Vortex GT-R', score: 21400, distance: 3820, topSpeed: 284 },
  { rank: 4, name: 'KOBOLD_V8', bike: 'Nazaré Kobold', score: 14500, distance: 2650, topSpeed: 274 },
  { rank: 5, name: 'GHOST_RIDER', bike: 'Kusanagi CT-3X', score: 9200, distance: 1890, topSpeed: 279 },
];

export function createDefaultPaints(): Record<BikeId, BikePaintConfig> {
  const paints = {} as Record<BikeId, BikePaintConfig>;
  for (const id of BIKE_ORDER) {
    paints[id] = {
      bodyHex: BIKE_SPECS[id].defaultBodyHex,
      neonHex: BIKE_SPECS[id].defaultNeonHex,
    };
  }
  return paints;
}

export function createDefaultUpgradeLevels(): BikeUpgradeLevels {
  return {
    engine: 0,
    transmission: 0,
    brakes: 0,
    armor: 0,
  };
}

export function sanitizeUpgradeLevels(raw?: Partial<BikeUpgradeLevels>): BikeUpgradeLevels {
  const clampLvl = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(v)))
      : 0;
  return {
    engine: clampLvl(raw?.engine),
    transmission: clampLvl(raw?.transmission),
    brakes: clampLvl(raw?.brakes),
    armor: clampLvl(raw?.armor),
  };
}

export function createDefaultSaveProfile(): SaveProfileV2 {
  let legacyBest = 0;
  let legacyLb = DEFAULT_LEADERBOARD;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawDist = localStorage.getItem(LEGACY_DIST_KEY);
      if (rawDist && Number.isFinite(Number(rawDist))) {
        legacyBest = Math.max(0, Math.floor(Number(rawDist)));
      }
      const rawLb = localStorage.getItem(LEGACY_LB_KEY);
      if (rawLb) {
        const parsed = JSON.parse(rawLb);
        if (Array.isArray(parsed) && parsed.length > 0) legacyLb = parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    schemaVersion: 2,
    savedAt: Date.now(),
    lastSaveReason: 'initial_profile',
    bestDistance: legacyBest,
    totalNearMisses: 0,
    selectedBike: BikeId.Kusanagi,
    bikePaints: createDefaultPaints(),
    tuningCredits: 3500,
    bikeFuelLiters: BIKE_FUEL_MAX_LITERS,
    marshrutkaFuelLiters: MARSHRUTKA_FUEL_MAX_LITERS,
    taxiFuelLiters: TAXI_FUEL_MAX_LITERS,
    totalFuelSpentUsd: 0,
    totalRoadsideSpentUsd: 0,
    ownedTires: ['street_sport'],
    equippedTire: 'street_sport',
    ownedShowroomCars: [],
    upgradeLevels: createDefaultUpgradeLevels(),
    settings: {
      soundEnabled: true,
      musicEnabled: true,
      cameraMode: CameraMode.Chase,
      dashboardStyle: 'midnight_shield',
      weatherPreset: 'clear',
      transmissionMode: 'auto',
      shieldDefaultV3: true,
      chaseRiderDefaultV4: true,
    },
    leaderboard: legacyLb,
    missionState: createDefaultMissionState(),
    pizzaState: createDefaultPizzaProfessionState(),
    careerState: createDefaultCareerSaveData(),
    playerAppearance: { ...DEFAULT_PLAYER_APPEARANCE },
    autoBusiness: createDefaultAutoBusinessState(),
    nightMotoRace: createDefaultNightMotoRaceProgress(),
  };
}

class AtomicSaveManager {
  private cache: SaveProfileV2 | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingReason = 'state_update';
  private listeners: Set<SaveNotifyListener> = new Set();

  /**
   * Clear in-memory cache (used to simulate reload / force re-read from storage)
   */
  public resetMemoryCache(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.cache = null;
  }

  /**
   * Register listener for save notifications (updatedAt + reason)
   */
  public onSaveNotify(listener: SaveNotifyListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(info: { updatedAt: number; reason: string; profile: SaveProfileV2 }) {
    for (const listener of this.listeners) {
      try {
        listener(info);
      } catch (err) {
        console.warn('[SaveManager] Listener error:', err);
      }
    }
  }

  public hasSavedGame(): boolean {
    const current = this.load();
    const hasUpg = Object.values(current.upgradeLevels).some((v) => v > 0);
    const slots = this.listSlots();
    return (
      current.bestDistance > 0 ||
      current.tuningCredits !== 3500 ||
      current.totalNearMisses > 0 ||
      hasUpg ||
      current.ownedShowroomCars.length > 0 ||
      Boolean(current.missionState?.activeMission) ||
      (current.missionState?.totalMissionsCompleted || 0) > 0 ||
      Boolean(current.pizzaState?.activeOrder) ||
      (current.pizzaState?.totalDeliveries || 0) > 0 ||
      (current.pizzaState?.rank || 1) > 1 ||
      Boolean(current.careerState?.activeTransitShift) ||
      Boolean(current.careerState?.activeTaxiOrder) ||
      (current.careerState?.reputation?.cityReputation || 0) > 0 ||
      (current.careerState?.history?.length || 0) > 0 ||
      (current.nightMotoRace?.totalRacesEntered || 0) > 0 ||
      slots.length > 0
    );
  }

  public continueGame(): SaveProfileV2 {
    const profile = this.load();
    this.notify({
      updatedAt: profile.savedAt,
      reason: 'continue_game',
      profile,
    });
    return profile;
  }

  public startNewGame(): SaveProfileV2 {
    // 1. If existing profile has progress, backup as auto-slot
    if (this.hasSavedGame()) {
      try {
        this.createSlot(`Резервная копия (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`);
      } catch {
        // ignore
      }
    }

    const fresh = createDefaultSaveProfile();
    fresh.savedAt = Date.now();
    fresh.lastSaveReason = 'new_game_reset';
    this.cache = fresh;
    this.atomicWrite(fresh, 'new_game_reset');
    return fresh;
  }

  public load(): SaveProfileV2 {
    if (this.cache) return this.cache;

    const tryParse = (raw: string | null): SaveProfileV2 | null => {
      if (!raw) return null;
      try {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object' && p.schemaVersion === 2) {
          const def = createDefaultSaveProfile();
          const migratedStyle: DashboardStyle = p.settings?.shieldDefaultV3
            ? p.settings.dashboardStyle ?? 'midnight_shield'
            : 'midnight_shield';
          const migratedCamera: CameraMode = p.settings?.chaseRiderDefaultV4
            ? p.settings.cameraMode ?? CameraMode.Chase
            : CameraMode.Chase;
          const validOwned: TireCompoundId[] = Array.isArray(p.ownedTires)
            ? (p.ownedTires as unknown[]).filter(
                (t: unknown): t is TireCompoundId =>
                  typeof t === 'string' && Boolean(TIRE_COMPOUNDS[t as TireCompoundId])
              )
            : [];
          if (!validOwned.includes('street_sport')) {
            validOwned.unshift('street_sport');
          }
          const equippedTire: TireCompoundId =
            p.equippedTire && validOwned.includes(p.equippedTire as TireCompoundId)
              ? (p.equippedTire as TireCompoundId)
              : 'street_sport';
          const validShowroomCars: number[] = Array.isArray(p.ownedShowroomCars)
            ? Array.from(
                new Set<number>(
                  (p.ownedShowroomCars as unknown[])
                    .filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n))
                    .map((n: number) => Math.floor(n))
                    .filter((n: number) => n >= 0 && n < 20)
                )
              )
            : [];

          return {
            schemaVersion: 2,
            savedAt: p.savedAt || Date.now(),
            lastSaveReason: p.lastSaveReason || 'loaded_disk',
            bestDistance: Math.max(def.bestDistance, Math.floor(p.bestDistance || 0)),
            totalNearMisses: p.totalNearMisses || 0,
            selectedBike:
              typeof p.selectedBike === 'string' && BIKE_SPECS[p.selectedBike as BikeId]
                ? (p.selectedBike as BikeId)
                : BikeId.Kusanagi,
            bikePaints: { ...def.bikePaints, ...(p.bikePaints || {}) },
            tuningCredits:
              typeof p.tuningCredits === 'number' && Number.isFinite(p.tuningCredits)
                ? Math.max(0, Math.round(p.tuningCredits * 100) / 100)
                : def.tuningCredits,
            bikeFuelLiters:
              typeof p.bikeFuelLiters === 'number' && Number.isFinite(p.bikeFuelLiters)
                ? Math.max(0, Math.min(BIKE_FUEL_MAX_LITERS, Math.round(p.bikeFuelLiters * 100) / 100))
                : BIKE_FUEL_MAX_LITERS,
            marshrutkaFuelLiters:
              typeof p.marshrutkaFuelLiters === 'number' && Number.isFinite(p.marshrutkaFuelLiters)
                ? Math.max(
                    0,
                    Math.min(MARSHRUTKA_FUEL_MAX_LITERS, Math.round(p.marshrutkaFuelLiters * 100) / 100)
                  )
                : MARSHRUTKA_FUEL_MAX_LITERS,
            taxiFuelLiters:
              typeof p.taxiFuelLiters === 'number' && Number.isFinite(p.taxiFuelLiters)
                ? Math.max(
                    0,
                    Math.min(TAXI_FUEL_MAX_LITERS, Math.round(p.taxiFuelLiters * 100) / 100)
                  )
                : TAXI_FUEL_MAX_LITERS,
            totalFuelSpentUsd:
              typeof p.totalFuelSpentUsd === 'number' && Number.isFinite(p.totalFuelSpentUsd)
                ? Math.max(0, Math.round(p.totalFuelSpentUsd * 100) / 100)
                : 0,
            totalRoadsideSpentUsd:
              typeof p.totalRoadsideSpentUsd === 'number' && Number.isFinite(p.totalRoadsideSpentUsd)
                ? Math.max(0, Math.round(p.totalRoadsideSpentUsd * 100) / 100)
                : 0,
            ownedTires: validOwned,
            equippedTire,
            ownedShowroomCars: validShowroomCars,
            upgradeLevels: sanitizeUpgradeLevels(p.upgradeLevels),
            settings: {
              soundEnabled: p.settings?.soundEnabled ?? def.settings.soundEnabled,
              musicEnabled: p.settings?.musicEnabled ?? def.settings.musicEnabled,
              cameraMode: migratedCamera,
              dashboardStyle: migratedStyle,
              weatherPreset: p.settings?.weatherPreset ?? 'clear',
              transmissionMode: p.settings?.transmissionMode ?? 'auto',
              shieldDefaultV3: true,
              chaseRiderDefaultV4: true,
            },
            leaderboard:
              Array.isArray(p.leaderboard) && p.leaderboard.length > 0
                ? p.leaderboard
                : def.leaderboard,
            missionState: sanitizeMissionState(p.missionState),
            pizzaState: sanitizePizzaProfessionState(p.pizzaState),
            careerState: migratePizzaAndMissionsToCareer(
              p.careerState,
              sanitizePizzaProfessionState(p.pizzaState),
              sanitizeMissionState(p.missionState),
              cloudSaveAdapter.getSession()
            ),
            playerAppearance: sanitizePlayerAppearance(p.playerAppearance),
            autoBusiness: sanitizeAutoBusinessState(
              p.autoBusiness,
              validShowroomCars,
              p.careerState,
              SHOWROOM_VEHICLE_CATALOG
            ),
            nightMotoRace: sanitizeNightMotoRaceProgress(p.nightMotoRace),
          };
        }
      } catch {
        // corrupt payload
      }
      return null;
    };

    try {
      const unified = unifiedSaveAdapter.loadUnifiedProfile();
      if (unified && unified.nightMotoRaceState) {
        const moto = unified.nightMotoRaceState;
        const rawReason = unified.lastSaveReason || 'unified_adapter';
        const cleanReason = rawReason.startsWith('moto_') ? rawReason.slice(5) : rawReason;
        const profile: SaveProfileV2 = {
          schemaVersion: 2,
          savedAt: unified.updatedAt || Date.now(),
          lastSaveReason: cleanReason,
          bestDistance: moto.stats?.bestDistance || 0,
          totalNearMisses: moto.stats?.totalNearMisses || 0,
          selectedBike:
            moto.selectedBike && BIKE_SPECS[moto.selectedBike]
              ? moto.selectedBike
              : BikeId.Kusanagi,
          bikePaints: { ...moto.bikePaints },
          tuningCredits:
            typeof moto.tuningCredits === 'number' && Number.isFinite(moto.tuningCredits)
              ? Math.max(0, Math.round(moto.tuningCredits * 100) / 100)
              : 3500,
          bikeFuelLiters:
            typeof moto.bikeFuelLiters === 'number' && Number.isFinite(moto.bikeFuelLiters)
              ? Math.max(0, Math.min(BIKE_FUEL_MAX_LITERS, Math.round(moto.bikeFuelLiters * 100) / 100))
              : BIKE_FUEL_MAX_LITERS,
          marshrutkaFuelLiters:
            typeof moto.marshrutkaFuelLiters === 'number' && Number.isFinite(moto.marshrutkaFuelLiters)
              ? Math.max(
                  0,
                  Math.min(MARSHRUTKA_FUEL_MAX_LITERS, Math.round(moto.marshrutkaFuelLiters * 100) / 100)
                )
              : MARSHRUTKA_FUEL_MAX_LITERS,
          taxiFuelLiters:
            typeof moto.taxiFuelLiters === 'number' && Number.isFinite(moto.taxiFuelLiters)
              ? Math.max(
                  0,
                  Math.min(TAXI_FUEL_MAX_LITERS, Math.round(moto.taxiFuelLiters * 100) / 100)
                )
              : TAXI_FUEL_MAX_LITERS,
          totalFuelSpentUsd:
            typeof moto.totalFuelSpentUsd === 'number' && Number.isFinite(moto.totalFuelSpentUsd)
              ? Math.max(0, Math.round(moto.totalFuelSpentUsd * 100) / 100)
              : 0,
          totalRoadsideSpentUsd:
            typeof moto.totalRoadsideSpentUsd === 'number' && Number.isFinite(moto.totalRoadsideSpentUsd)
              ? Math.max(0, Math.round(moto.totalRoadsideSpentUsd * 100) / 100)
              : 0,
          ownedTires: moto.ownedTires?.length ? [...moto.ownedTires] : ['street_sport'],
          equippedTire: moto.equippedTire || 'street_sport',
          ownedShowroomCars: moto.ownedShowroomCars ? [...moto.ownedShowroomCars] : [],
          upgradeLevels: sanitizeUpgradeLevels(moto.upgradeLevels),
          settings: {
            soundEnabled: !unified.settings?.soundMuted,
            musicEnabled: !unified.settings?.musicMuted,
            cameraMode: moto.cameraMode ?? CameraMode.Chase,
            dashboardStyle: moto.dashboardStyle ?? 'midnight_shield',
            weatherPreset: moto.weatherPreset ?? 'clear',
            transmissionMode: moto.gearboxMode ?? 'auto',
            shieldDefaultV3: true,
            chaseRiderDefaultV4: true,
          },
          leaderboard:
            Array.isArray(moto.leaderboard) && moto.leaderboard.length > 0
              ? moto.leaderboard
              : DEFAULT_LEADERBOARD,
          missionState: sanitizeMissionState(moto.missionState),
          pizzaState: sanitizePizzaProfessionState(moto.professionState?.pizzaDelivery),
          careerState: migratePizzaAndMissionsToCareer(
            moto.professionState?.careerData,
            sanitizePizzaProfessionState(moto.professionState?.pizzaDelivery),
            sanitizeMissionState(moto.missionState),
            cloudSaveAdapter.getSession()
          ),
          playerAppearance: sanitizePlayerAppearance(moto.playerAppearance),
          autoBusiness: sanitizeAutoBusinessState(
            moto.autoBusiness,
            Array.isArray(moto.ownedShowroomCars) ? [...moto.ownedShowroomCars] : [],
            moto.professionState?.careerData,
            SHOWROOM_VEHICLE_CATALOG
          ),
          nightMotoRace: sanitizeNightMotoRaceProgress(moto.nightMotoRaceProgress),
        };
        this.cache = profile;
        return profile;
      }
    } catch {
      // fallback
    }

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const primary = tryParse(localStorage.getItem(PRIMARY_KEY));
        if (primary) {
          this.cache = primary;
          return primary;
        }
        const recovered = tryParse(localStorage.getItem(TMP_KEY));
        if (recovered) {
          this.atomicWrite(recovered, 'recovered_from_tmp');
          this.cache = recovered;
          return recovered;
        }
        const backup = tryParse(localStorage.getItem(BACKUP_KEY));
        if (backup) {
          this.atomicWrite(backup, 'recovered_from_backup');
          this.cache = backup;
          return backup;
        }
      }
    } catch {
      // ignore
    }

    const fresh = createDefaultSaveProfile();
    this.cache = fresh;
    this.atomicWrite(fresh, 'initial_creation');
    return fresh;
  }

  private atomicWrite(
    profile: SaveProfileV2,
    reason = 'state_update',
    preserveTimestamp?: number
  ): void {
    profile.lastSaveReason = reason;
    profile.savedAt =
      typeof preserveTimestamp === 'number' && preserveTimestamp > 0
        ? preserveTimestamp
        : Date.now();

    // 1. Sync to UnifiedSaveAdapter
    try {
      const unified = unifiedSaveAdapter.loadUnifiedProfile();
      unified.activeMode = 'night_moto';
      unified.nightMotoRaceState.selectedBike = profile.selectedBike;
      unified.nightMotoRaceState.ownedBikes = BIKE_ORDER.filter(
        (id) => profile.bestDistance >= BIKE_SPECS[id].unlockDistance
      );
      unified.nightMotoRaceState.tuningCredits = profile.tuningCredits;
      unified.nightMotoRaceState.bikeFuelLiters = profile.bikeFuelLiters;
      unified.nightMotoRaceState.marshrutkaFuelLiters = profile.marshrutkaFuelLiters;
      unified.nightMotoRaceState.taxiFuelLiters = profile.taxiFuelLiters;
      unified.nightMotoRaceState.totalFuelSpentUsd = profile.totalFuelSpentUsd;
      unified.nightMotoRaceState.totalRoadsideSpentUsd = profile.totalRoadsideSpentUsd;
      unified.nightMotoRaceState.stats.bestDistance = profile.bestDistance;
      unified.nightMotoRaceState.stats.totalNearMisses = profile.totalNearMisses;
      unified.nightMotoRaceState.bikePaints = { ...profile.bikePaints };
      unified.nightMotoRaceState.ownedTires = [...profile.ownedTires];
      unified.nightMotoRaceState.equippedTire = profile.equippedTire;
      unified.nightMotoRaceState.ownedShowroomCars = [...profile.ownedShowroomCars];
      unified.nightMotoRaceState.upgradeLevels = { ...profile.upgradeLevels };
      unified.nightMotoRaceState.cameraMode = profile.settings.cameraMode;
      unified.nightMotoRaceState.dashboardStyle = profile.settings.dashboardStyle;
      unified.nightMotoRaceState.weatherPreset = profile.settings.weatherPreset;
      unified.nightMotoRaceState.gearboxMode = profile.settings.transmissionMode;
      unified.nightMotoRaceState.playerAppearance = sanitizePlayerAppearance(profile.playerAppearance);
      unified.nightMotoRaceState.leaderboard = profile.leaderboard;
      unified.nightMotoRaceState.missionState = JSON.parse(
        JSON.stringify(sanitizeMissionState(profile.missionState))
      );
      const cleanPizza = sanitizePizzaProfessionState(profile.pizzaState);
      if (!unified.nightMotoRaceState.professionState) {
        unified.nightMotoRaceState.professionState = {
          currentProfession: null,
          reputation: {},
        };
      }
      unified.nightMotoRaceState.professionState.pizzaDelivery = JSON.parse(
        JSON.stringify(cleanPizza)
      );
      const cleanCareer = sanitizeCareerSaveData(
        profile.careerState ??
          migratePizzaAndMissionsToCareer(
            null,
            cleanPizza,
            sanitizeMissionState(profile.missionState),
            cloudSaveAdapter.getSession()
          )
      );
      unified.nightMotoRaceState.autoBusiness = JSON.parse(
        JSON.stringify(
          sanitizeAutoBusinessState(
            profile.autoBusiness,
            profile.ownedShowroomCars,
            cleanCareer,
            SHOWROOM_VEHICLE_CATALOG
          )
        )
      );
      unified.nightMotoRaceState.nightMotoRaceProgress = JSON.parse(
        JSON.stringify(sanitizeNightMotoRaceProgress(profile.nightMotoRace))
      );
      unified.nightMotoRaceState.professionState.reputation = {
        ...(unified.nightMotoRaceState.professionState.reputation || {}),
        pizza_delivery: cleanPizza.reputation,
      };
      if (cleanCareer.activeTaxiOrder) {
        unified.nightMotoRaceState.professionState.currentProfession = 'taxi_driver';
      } else if (cleanCareer.activeTransitShift) {
        unified.nightMotoRaceState.professionState.currentProfession = cleanCareer.activeTransitShift.professionId;
      } else if (cleanPizza.activeOrder || cleanPizza.deliveryAgency.unlocked) {
        unified.nightMotoRaceState.professionState.currentProfession = 'pizza_delivery';
      }
      unified.nightMotoRaceState.professionState.careerData = JSON.parse(
        JSON.stringify(cleanCareer)
      );
      unified.nightMotoRaceState.professionState.reputation = {
        ...(unified.nightMotoRaceState.professionState.reputation || {}),
        pizza_delivery: cleanPizza.reputation,
        marshrutka_driver: cleanCareer.reputation.byProfession.marshrutka_driver ?? 0,
        taxi_driver: cleanCareer.reputation.byProfession.taxi_driver ?? 0,
      };
      unified.settings.soundMuted = !profile.settings.soundEnabled;
      unified.settings.musicMuted = !profile.settings.musicEnabled;
      unifiedSaveAdapter.saveUnifiedProfile(`moto_${reason}`, true);
    } catch (e) {
      console.warn('[MidnightRider Save] Sync to unified failed:', e);
    }

    // 2. Mirror to primary, tmp and backup keys in localStorage
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const json = JSON.stringify(profile);
        localStorage.setItem(TMP_KEY, json);
        const check = localStorage.getItem(TMP_KEY);
        if (check && check.length === json.length) {
          localStorage.setItem(PRIMARY_KEY, json);
          localStorage.removeItem(TMP_KEY);
          localStorage.setItem(BACKUP_KEY, json);
        }
      }
    } catch {
      // ignore quota / private mode
    }

    // 3. Notify subscribers with exact time and reason
    this.notify({
      updatedAt: profile.savedAt,
      reason,
      profile,
    });
  }

  public applyExternalCloudProfile(
    rawProfile: any,
    updatedAt?: number,
    reason = 'cloud_save_loaded',
    incomingSlots?: any[]
  ): SaveProfileV2 | null {
    if (!rawProfile || typeof rawProfile !== 'object') return null;

    const def = createDefaultSaveProfile();
    const hasValidBike =
      typeof rawProfile.selectedBike === 'string' &&
      Boolean(BIKE_SPECS[rawProfile.selectedBike as BikeId]);

    const validOwnedTires: TireCompoundId[] = Array.isArray(rawProfile.ownedTires)
      ? (rawProfile.ownedTires as unknown[]).filter(
          (t: unknown): t is TireCompoundId =>
            typeof t === 'string' && Boolean(TIRE_COMPOUNDS[t as TireCompoundId])
        )
      : [];
    if (!validOwnedTires.includes('street_sport')) {
      validOwnedTires.unshift('street_sport');
    }

    const equippedTire: TireCompoundId =
      rawProfile.equippedTire && validOwnedTires.includes(rawProfile.equippedTire as TireCompoundId)
        ? (rawProfile.equippedTire as TireCompoundId)
        : 'street_sport';

    const validShowroomCars: number[] = Array.isArray(rawProfile.ownedShowroomCars)
      ? Array.from(
          new Set<number>(
            (rawProfile.ownedShowroomCars as unknown[])
              .filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n))
              .map((n: number) => Math.floor(n))
              .filter((n: number) => n >= 0 && n < 20)
          )
        )
      : [];

    const rawStats = rawProfile.stats || rawProfile;
    const rawSettings = rawProfile.settings || rawProfile;

    const applied: SaveProfileV2 = {
      schemaVersion: 2,
      savedAt: typeof updatedAt === 'number' && updatedAt > 0 ? updatedAt : Date.now(),
      lastSaveReason: reason,
      bestDistance:
        typeof rawStats.bestDistance === 'number' && Number.isFinite(rawStats.bestDistance)
          ? Math.max(0, Math.floor(rawStats.bestDistance))
          : 0,
      totalNearMisses:
        typeof rawStats.totalNearMisses === 'number' && Number.isFinite(rawStats.totalNearMisses)
          ? Math.max(0, Math.floor(rawStats.totalNearMisses))
          : 0,
      selectedBike: hasValidBike ? (rawProfile.selectedBike as BikeId) : def.selectedBike,
      bikePaints: { ...def.bikePaints, ...(rawProfile.bikePaints || {}) },
      tuningCredits:
        typeof rawProfile.tuningCredits === 'number' && Number.isFinite(rawProfile.tuningCredits)
          ? Math.max(0, Math.round(rawProfile.tuningCredits * 100) / 100)
          : def.tuningCredits,
      bikeFuelLiters:
        typeof rawProfile.bikeFuelLiters === 'number' && Number.isFinite(rawProfile.bikeFuelLiters)
          ? Math.max(0, Math.min(BIKE_FUEL_MAX_LITERS, Math.round(rawProfile.bikeFuelLiters * 100) / 100))
          : BIKE_FUEL_MAX_LITERS,
      marshrutkaFuelLiters:
        typeof rawProfile.marshrutkaFuelLiters === 'number' &&
        Number.isFinite(rawProfile.marshrutkaFuelLiters)
          ? Math.max(
              0,
              Math.min(
                MARSHRUTKA_FUEL_MAX_LITERS,
                Math.round(rawProfile.marshrutkaFuelLiters * 100) / 100
              )
            )
          : MARSHRUTKA_FUEL_MAX_LITERS,
      taxiFuelLiters:
        typeof rawProfile.taxiFuelLiters === 'number' &&
        Number.isFinite(rawProfile.taxiFuelLiters)
          ? Math.max(
              0,
              Math.min(
                TAXI_FUEL_MAX_LITERS,
                Math.round(rawProfile.taxiFuelLiters * 100) / 100
              )
            )
          : TAXI_FUEL_MAX_LITERS,
      totalFuelSpentUsd:
        typeof rawProfile.totalFuelSpentUsd === 'number' && Number.isFinite(rawProfile.totalFuelSpentUsd)
          ? Math.max(0, Math.round(rawProfile.totalFuelSpentUsd * 100) / 100)
          : 0,
      totalRoadsideSpentUsd:
        typeof rawProfile.totalRoadsideSpentUsd === 'number' &&
        Number.isFinite(rawProfile.totalRoadsideSpentUsd)
          ? Math.max(0, Math.round(rawProfile.totalRoadsideSpentUsd * 100) / 100)
          : 0,
      ownedTires: validOwnedTires,
      equippedTire,
      ownedShowroomCars: validShowroomCars,
      upgradeLevels: sanitizeUpgradeLevels(rawProfile.upgradeLevels),
      settings: {
        soundEnabled:
          typeof rawSettings.soundEnabled === 'boolean'
            ? rawSettings.soundEnabled
            : typeof rawSettings.soundMuted === 'boolean'
              ? !rawSettings.soundMuted
              : def.settings.soundEnabled,
        musicEnabled:
          typeof rawSettings.musicEnabled === 'boolean'
            ? rawSettings.musicEnabled
            : typeof rawSettings.musicMuted === 'boolean'
              ? !rawSettings.musicMuted
              : def.settings.musicEnabled,
        cameraMode: rawSettings.cameraMode ?? CameraMode.Chase,
        dashboardStyle: rawSettings.dashboardStyle ?? 'midnight_shield',
        weatherPreset: rawSettings.weatherPreset ?? 'clear',
        transmissionMode:
          rawSettings.transmissionMode ?? rawSettings.gearboxMode ?? 'auto',
        shieldDefaultV3: true,
        chaseRiderDefaultV4: true,
      },
      leaderboard:
        Array.isArray(rawProfile.leaderboard) && rawProfile.leaderboard.length > 0
          ? rawProfile.leaderboard
          : def.leaderboard,
      missionState: sanitizeMissionState(rawProfile.missionState),
      pizzaState: sanitizePizzaProfessionState(
        rawProfile.pizzaState ?? rawProfile.professionState?.pizzaDelivery
      ),
      careerState: migratePizzaAndMissionsToCareer(
        rawProfile.careerState ?? rawProfile.professionState?.careerData,
        sanitizePizzaProfessionState(
          rawProfile.pizzaState ?? rawProfile.professionState?.pizzaDelivery
        ),
        sanitizeMissionState(rawProfile.missionState),
        cloudSaveAdapter.getSession()
      ),
      playerAppearance: sanitizePlayerAppearance(rawProfile.playerAppearance),
      autoBusiness: sanitizeAutoBusinessState(
        rawProfile.autoBusiness,
        validShowroomCars,
        rawProfile.careerState ?? rawProfile.professionState?.careerData,
        SHOWROOM_VEHICLE_CATALOG
      ),
      nightMotoRace: sanitizeNightMotoRaceProgress(
        rawProfile.nightMotoRace ?? rawProfile.nightMotoRaceProgress
      ),
    };

    if (Array.isArray(incomingSlots)) {
      const sanitizedSlots = this.sortAndCapSlots(
        incomingSlots.filter(
          (s: any) =>
            s &&
            typeof s === 'object' &&
            typeof s.id === 'string' &&
            typeof s.name === 'string' &&
            s.profile &&
            typeof s.profile === 'object'
        )
      );
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.setItem(SLOTS_KEY, JSON.stringify(sanitizedSlots));
        }
      } catch {
        // ignore
      }
    }

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.cache = applied;
    this.atomicWrite(applied, reason, applied.savedAt);
    return applied;
  }

  public update(
    mutator: (draft: SaveProfileV2) => void,
    immediate = false,
    reason = 'state_update'
  ): SaveProfileV2 {
    const current = this.load();
    mutator(current);
    this.cache = current;
    this.pendingReason = reason;

    if (immediate) {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = null;
      }
      this.atomicWrite(current, reason);
      if (
        reason === 'mission_completed' ||
        reason === 'pizza_order_delivered' ||
        reason === 'pizza_agency_founded' ||
        reason === 'career_shift_completed' ||
        reason === 'taxi_order_completed'
      ) {
        const autoLabel =
          reason === 'pizza_agency_founded'
            ? 'Открыта своя служба доставки'
            : reason === 'pizza_order_delivered'
              ? 'Доставка пиццы выполнена'
              : reason === 'taxi_order_completed'
                ? 'Заказ такси выполнен'
                : reason === 'career_shift_completed'
                  ? 'Рейс маршрутки завершён'
                  : 'Городской контракт выполнен';
        this.upsertMissionAutosaveSlot(autoLabel, current);
      }
    } else {
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        if (this.cache) this.atomicWrite(this.cache, this.pendingReason);
      }, 650);
    }
    return current;
  }

  public recordRunResult(
    score: number,
    distance: number,
    topSpeed: number,
    bikeName: string,
    nearMisses: number,
    unbankedScoreDelta?: number
  ): SaveProfileV2 {
    return this.update(
      (draft) => {
        draft.bestDistance = Math.max(draft.bestDistance, Math.floor(distance));
        draft.totalNearMisses += nearMisses;
        const creditAdd =
          typeof unbankedScoreDelta === 'number'
            ? Math.max(0, Math.floor(unbankedScoreDelta))
            : Math.max(0, Math.floor(score));
        draft.tuningCredits = Math.max(0, (draft.tuningCredits || 0) + creditAdd);

        const cleanExisting = draft.leaderboard.filter((e) => !e.isCurrent);
        const entry: LeaderboardEntry = {
          rank: 1,
          name: 'ВЫ (ПИЛОТ)',
          bike: bikeName,
          score: Math.max(0, Math.round(score)),
          distance: Math.max(0, Math.round(distance)),
          topSpeed: Math.max(0, Math.round(topSpeed)),
          isCurrent: true,
        };
        draft.leaderboard = [...cleanExisting, entry]
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map((item, idx) => ({ ...item, rank: idx + 1 }));
      },
      true,
      'run_completed'
    );
  }

  public flush(reasonOverride?: string): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
      if (this.cache) {
        this.atomicWrite(this.cache, reasonOverride || this.pendingReason || 'flush');
      }
    }
    try {
      unifiedSaveAdapter.flush();
    } catch {
      // ignore
    }
  }

  // ==================== SLOTS MANAGEMENT ====================

  private sortAndCapSlots(rawSlots: NightMotoSaveSlot[]): NightMotoSaveSlot[] {
    let autosaveSlot: NightMotoSaveSlot | null = null;
    const manualSlots: NightMotoSaveSlot[] = [];

    for (const s of rawSlots) {
      if (!s || typeof s !== 'object' || typeof s.id !== 'string') continue;
      if (s.id === MISSION_AUTOSAVE_SLOT_ID || s.isAutosave) {
        const normalized: NightMotoSaveSlot = {
          ...s,
          id: MISSION_AUTOSAVE_SLOT_ID,
          isAutosave: true,
        };
        if (!autosaveSlot || (normalized.savedAt || 0) >= (autosaveSlot.savedAt || 0)) {
          autosaveSlot = normalized;
        }
      } else {
        manualSlots.push({ ...s, isAutosave: false });
      }
    }

    manualSlots.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    const cappedManual = manualSlots.slice(0, MAX_MANUAL_SLOTS);
    return autosaveSlot ? [autosaveSlot, ...cappedManual] : cappedManual;
  }

  public listSlots(): NightMotoSaveSlot[] {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return [];
      const raw = localStorage.getItem(SLOTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return this.sortAndCapSlots(parsed);
      }
    } catch {
      // ignore
    }
    return [];
  }

  public upsertMissionAutosaveSlot(
    missionTitle?: string,
    profileSnapshot?: SaveProfileV2
  ): NightMotoSaveSlot {
    const current = profileSnapshot || this.load();
    const now = Date.now();
    const d = new Date(now);
    const dateFormatted = d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    const timeFormatted = d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    const bikeSpec = BIKE_SPECS[current.selectedBike] || BIKE_SPECS[BikeId.Kusanagi];
    const existing = this.listSlots();
    const cleanMission = missionTitle?.trim();

    const careerSummary = (() => {
      const c = current.careerState;
      if (!c) return undefined;
      if (c.activeTaxiOrder) {
        return `Активный заказ такси (${c.activeTaxiOrder.tierLabel})`;
      }
      if (c.activeTransitShift) {
        return `Активный рейс маршрутки ${c.activeTransitShift.routeNumber}`;
      }
      const rep = c.reputation?.cityReputation || 0;
      const done =
        (c.progressByProfession?.pizza_courier?.completedJobs || 0) +
        (c.progressByProfession?.marshrutka_driver?.completedJobs || 0) +
        (c.progressByProfession?.taxi_driver?.completedJobs || 0);
      return done > 0 || rep > 0 ? `Карьера: ${done} зак. · Реп. ${rep}` : undefined;
    })();

    const autosaveSlot: NightMotoSaveSlot = {
      id: MISSION_AUTOSAVE_SLOT_ID,
      name: 'Автосохранение',
      savedAt: now,
      isAutosave: true,
      preview: {
        bikeId: current.selectedBike,
        bikeName: bikeSpec.name,
        tuningCredits: current.tuningCredits,
        bestDistance: current.bestDistance,
        totalNearMisses: current.totalNearMisses,
        dateFormatted,
        timeFormatted,
        missionTitle: cleanMission || 'Миссия пройдена',
        careerSummary,
      },
      profile: JSON.parse(JSON.stringify(current)),
    };

    const updated = this.sortAndCapSlots([
      autosaveSlot,
      ...existing.filter((s) => s.id !== MISSION_AUTOSAVE_SLOT_ID && !s.isAutosave),
    ]);

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(SLOTS_KEY, JSON.stringify(updated));
      }
    } catch {
      // ignore
    }

    try {
      unifiedSaveAdapter.createSlot(
        cleanMission ? `Автосохранение · ${cleanMission}` : 'Автосохранение',
        'night_moto',
        undefined,
        MISSION_AUTOSAVE_SLOT_ID,
        true
      );
    } catch {
      // ignore
    }

    return autosaveSlot;
  }

  public createSlot(name?: string): NightMotoSaveSlot {
    const current = this.load();
    const now = Date.now();
    const d = new Date(now);
    const dateFormatted = d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    const timeFormatted = d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    const bikeSpec = BIKE_SPECS[current.selectedBike] || BIKE_SPECS[BikeId.Kusanagi];
    const existing = this.listSlots();
    const manualCount = existing.filter(
      (s) => s.id !== MISSION_AUTOSAVE_SLOT_ID && !s.isAutosave
    ).length;
    const cleanName =
      name?.trim() || `Слот #${manualCount + 1} (${bikeSpec.name})`;

    const slotCareerSummary = (() => {
      const c = current.careerState;
      if (!c) return undefined;
      if (c.activeTaxiOrder) {
        return `Активный заказ такси (${c.activeTaxiOrder.tierLabel})`;
      }
      if (c.activeTransitShift) {
        return `Активный рейс маршрутки ${c.activeTransitShift.routeNumber}`;
      }
      const rep = c.reputation?.cityReputation || 0;
      const done =
        (c.progressByProfession?.pizza_courier?.completedJobs || 0) +
        (c.progressByProfession?.marshrutka_driver?.completedJobs || 0) +
        (c.progressByProfession?.taxi_driver?.completedJobs || 0);
      return done > 0 || rep > 0 ? `Карьера: ${done} зак. · Реп. ${rep}` : undefined;
    })();

    const slot: NightMotoSaveSlot = {
      id: `moto_slot_${now}_${Math.random().toString(36).substring(2, 7)}`,
      name: cleanName,
      savedAt: now,
      isAutosave: false,
      preview: {
        bikeId: current.selectedBike,
        bikeName: bikeSpec.name,
        tuningCredits: current.tuningCredits,
        bestDistance: current.bestDistance,
        totalNearMisses: current.totalNearMisses,
        dateFormatted,
        timeFormatted,
        careerSummary: slotCareerSummary,
      },
      profile: JSON.parse(JSON.stringify(current)),
    };

    const updated = this.sortAndCapSlots([slot, ...existing]);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(SLOTS_KEY, JSON.stringify(updated));
      }
    } catch {
      // ignore
    }

    try {
      unifiedSaveAdapter.createSlot(cleanName, 'night_moto', undefined, slot.id);
    } catch {
      // ignore
    }

    this.notify({
      updatedAt: now,
      reason: `slot_created: ${cleanName}`,
      profile: current,
    });

    return slot;
  }

  public renameSlot(slotId: string, newName: string): boolean {
    if (slotId === MISSION_AUTOSAVE_SLOT_ID) return false;
    const slots = this.listSlots();
    const idx = slots.findIndex((s) => s.id === slotId);
    if (idx === -1 || slots[idx].isAutosave) return false;

    const trimmed = newName.trim();
    if (!trimmed) return false;

    const now = Date.now();
    slots[idx].name = trimmed;
    slots[idx].savedAt = now;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(SLOTS_KEY, JSON.stringify(slots));
      }
      try {
        unifiedSaveAdapter.renameSlot(slotId, trimmed);
      } catch {
        // ignore
      }
      const current = this.load();
      this.cache = current;
      this.atomicWrite(current, 'slot_renamed', now);
      return true;
    } catch {
      // ignore
    }
    return false;
  }

  public deleteSlot(slotId: string): boolean {
    if (slotId === MISSION_AUTOSAVE_SLOT_ID) return false;
    const slots = this.listSlots();
    const target = slots.find((s) => s.id === slotId);
    if (!target || target.isAutosave) return false;

    const filtered = slots.filter((s) => s.id !== slotId);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(SLOTS_KEY, JSON.stringify(filtered));
      }
      try {
        unifiedSaveAdapter.deleteSlot(slotId);
      } catch {
        // ignore
      }
      const current = this.load();
      this.cache = current;
      this.atomicWrite(current, 'slot_deleted');
      return true;
    } catch {
      return false;
    }
  }

  public loadSlot(slotId: string): SaveProfileV2 | null {
    const slots = this.listSlots();
    const found = slots.find((s) => s.id === slotId);
    if (!found) return null;

    const restored: SaveProfileV2 = JSON.parse(JSON.stringify(found.profile));
    restored.missionState = sanitizeMissionState(restored.missionState);
    restored.pizzaState = sanitizePizzaProfessionState(restored.pizzaState);
    restored.careerState = migratePizzaAndMissionsToCareer(
      restored.careerState,
      restored.pizzaState,
      restored.missionState,
      cloudSaveAdapter.getSession()
    );
    restored.playerAppearance = sanitizePlayerAppearance(restored.playerAppearance);
    restored.nightMotoRace = sanitizeNightMotoRaceProgress(restored.nightMotoRace);
    restored.savedAt = Date.now();
    restored.lastSaveReason = `slot_loaded: ${found.name}`;
    this.cache = restored;
    this.atomicWrite(restored, `slot_loaded: ${found.name}`);
    return restored;
  }

  // ==================== EXPORT / IMPORT ====================

  public exportJson(): string {
    const current = this.load();
    const slots = this.listSlots();
    const exportBundle = {
      gameId: 'night-moto-race',
      schemaVersion: 2,
      exportedAt: Date.now(),
      profile: current,
      slots,
    };
    return JSON.stringify(exportBundle, null, 2);
  }

  public importJson(jsonString: string): { success: boolean; error?: string } {
    try {
      if (!jsonString || typeof jsonString !== 'string' || !jsonString.trim()) {
        return { success: false, error: 'Строка JSON пуста' };
      }
      const parsed = JSON.parse(jsonString);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { success: false, error: 'Неверная структура JSON' };
      }

      if (parsed.gameId && parsed.gameId !== 'night-moto-race') {
        return {
          success: false,
          error: `Несовместимый формат сохранения (${String(parsed.gameId)})`,
        };
      }

      // Check if it's an export bundle or raw profile
      const rawProfile = parsed.profile || parsed;
      if (!rawProfile || typeof rawProfile !== 'object' || Array.isArray(rawProfile)) {
        return { success: false, error: 'Отсутствует профиль сохранения' };
      }

      // Strict schema signature check to prevent silent reset on unrelated JSON objects
      const hasValidBike =
        typeof rawProfile.selectedBike === 'string' &&
        Boolean(BIKE_SPECS[rawProfile.selectedBike as BikeId]);
      const hasNumericProgress =
        typeof rawProfile.bestDistance === 'number' ||
        typeof rawProfile.tuningCredits === 'number';
      const hasPaints =
        rawProfile.bikePaints !== null && typeof rawProfile.bikePaints === 'object';

      if (!hasValidBike && !hasNumericProgress && !hasPaints) {
        return {
          success: false,
          error: 'JSON не содержит данных профиля Night Moto Race',
        };
      }

      const def = createDefaultSaveProfile();
      const validShowroomCars: number[] = Array.isArray(rawProfile.ownedShowroomCars)
        ? Array.from(
            new Set<number>(
              (rawProfile.ownedShowroomCars as unknown[])
                .filter((n: unknown): n is number => typeof n === 'number' && Number.isFinite(n))
                .map((n: number) => Math.floor(n))
                .filter((n: number) => n >= 0 && n < 20)
            )
          )
        : [];

      const validOwnedTires = Array.isArray(rawProfile.ownedTires)
        ? rawProfile.ownedTires.filter((t: any): t is TireCompoundId =>
            Boolean(TIRE_COMPOUNDS[t as TireCompoundId])
          )
        : [];
      if (!validOwnedTires.includes('street_sport')) {
        validOwnedTires.unshift('street_sport');
      }
      const equippedTire: TireCompoundId =
        rawProfile.equippedTire && validOwnedTires.includes(rawProfile.equippedTire)
          ? rawProfile.equippedTire
          : 'street_sport';

      const imported: SaveProfileV2 = {
        schemaVersion: 2,
        savedAt: Date.now(),
        lastSaveReason: 'json_imported',
        bestDistance:
          typeof rawProfile.bestDistance === 'number' && Number.isFinite(rawProfile.bestDistance)
            ? Math.max(0, Math.floor(rawProfile.bestDistance))
            : 0,
        totalNearMisses:
          typeof rawProfile.totalNearMisses === 'number' &&
          Number.isFinite(rawProfile.totalNearMisses)
            ? Math.max(0, Math.floor(rawProfile.totalNearMisses))
            : 0,
        selectedBike: hasValidBike
          ? (rawProfile.selectedBike as BikeId)
          : def.selectedBike,
        bikePaints: { ...def.bikePaints, ...(rawProfile.bikePaints || {}) },
        tuningCredits:
          typeof rawProfile.tuningCredits === 'number' &&
          Number.isFinite(rawProfile.tuningCredits)
            ? Math.max(0, Math.round(rawProfile.tuningCredits * 100) / 100)
            : def.tuningCredits,
        bikeFuelLiters:
          typeof rawProfile.bikeFuelLiters === 'number' && Number.isFinite(rawProfile.bikeFuelLiters)
            ? Math.max(
                0,
                Math.min(BIKE_FUEL_MAX_LITERS, Math.round(rawProfile.bikeFuelLiters * 100) / 100)
              )
            : BIKE_FUEL_MAX_LITERS,
        marshrutkaFuelLiters:
          typeof rawProfile.marshrutkaFuelLiters === 'number' &&
          Number.isFinite(rawProfile.marshrutkaFuelLiters)
            ? Math.max(
                0,
                Math.min(
                  MARSHRUTKA_FUEL_MAX_LITERS,
                  Math.round(rawProfile.marshrutkaFuelLiters * 100) / 100
                )
              )
            : MARSHRUTKA_FUEL_MAX_LITERS,
        taxiFuelLiters:
          typeof rawProfile.taxiFuelLiters === 'number' &&
          Number.isFinite(rawProfile.taxiFuelLiters)
            ? Math.max(
                0,
                Math.min(
                  TAXI_FUEL_MAX_LITERS,
                  Math.round(rawProfile.taxiFuelLiters * 100) / 100
                )
              )
            : TAXI_FUEL_MAX_LITERS,
        totalFuelSpentUsd:
          typeof rawProfile.totalFuelSpentUsd === 'number' &&
          Number.isFinite(rawProfile.totalFuelSpentUsd)
            ? Math.max(0, Math.round(rawProfile.totalFuelSpentUsd * 100) / 100)
            : 0,
        totalRoadsideSpentUsd:
          typeof rawProfile.totalRoadsideSpentUsd === 'number' &&
          Number.isFinite(rawProfile.totalRoadsideSpentUsd)
            ? Math.max(0, Math.round(rawProfile.totalRoadsideSpentUsd * 100) / 100)
            : 0,
        ownedTires: validOwnedTires,
        equippedTire,
        ownedShowroomCars: validShowroomCars,
        upgradeLevels: sanitizeUpgradeLevels(rawProfile.upgradeLevels),
        settings: {
          soundEnabled: rawProfile.settings?.soundEnabled ?? def.settings.soundEnabled,
          musicEnabled: rawProfile.settings?.musicEnabled ?? def.settings.musicEnabled,
          cameraMode: rawProfile.settings?.cameraMode ?? CameraMode.Chase,
          dashboardStyle: rawProfile.settings?.dashboardStyle ?? 'midnight_shield',
          weatherPreset: rawProfile.settings?.weatherPreset ?? 'clear',
          transmissionMode: rawProfile.settings?.transmissionMode ?? 'auto',
          shieldDefaultV3: true,
          chaseRiderDefaultV4: true,
        },
        leaderboard:
          Array.isArray(rawProfile.leaderboard) && rawProfile.leaderboard.length > 0
            ? rawProfile.leaderboard
            : def.leaderboard,
        missionState: sanitizeMissionState(rawProfile.missionState),
        pizzaState: sanitizePizzaProfessionState(
          rawProfile.pizzaState ?? rawProfile.professionState?.pizzaDelivery
        ),
        careerState: migratePizzaAndMissionsToCareer(
          rawProfile.careerState ?? rawProfile.professionState?.careerData,
          sanitizePizzaProfessionState(
            rawProfile.pizzaState ?? rawProfile.professionState?.pizzaDelivery
          ),
          sanitizeMissionState(rawProfile.missionState),
          cloudSaveAdapter.getSession()
        ),
        playerAppearance: sanitizePlayerAppearance(rawProfile.playerAppearance),
        autoBusiness: sanitizeAutoBusinessState(
          rawProfile.autoBusiness,
          validShowroomCars,
          rawProfile.careerState ?? rawProfile.professionState?.careerData,
          SHOWROOM_VEHICLE_CATALOG
        ),
        nightMotoRace: sanitizeNightMotoRaceProgress(
          rawProfile.nightMotoRace ?? rawProfile.nightMotoRaceProgress
        ),
      };

      // Import validated slots if present in bundle
      if (Array.isArray(parsed.slots)) {
        const sanitizedSlots = parsed.slots
          .filter(
            (s: any) =>
              s &&
              typeof s === 'object' &&
              typeof s.id === 'string' &&
              typeof s.name === 'string' &&
              s.profile &&
              typeof s.profile === 'object'
          )
          .slice(0, 10);
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            localStorage.setItem(SLOTS_KEY, JSON.stringify(sanitizedSlots));
          }
        } catch {
          // ignore
        }
      }

      this.cache = imported;
      this.atomicWrite(imported, 'json_imported');
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Ошибка парсинга JSON',
      };
    }
  }
}

export const saveManager = new AtomicSaveManager();
