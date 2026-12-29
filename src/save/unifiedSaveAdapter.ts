/**
 * Unified Save Architecture v3
 * Unifies Neon Drift (Cars) and Night Moto Race / Midnight Rider (Motorcycles & Open City)
 * into a single atomic, versioned profile with bidirectional backward-compatible sync.
 */

import {
  CAR_CATALOG,
  CarChassisId,
  CarVisualTuning,
  getDefaultSave,
  MAX_UPGRADE_LEVEL,
  NIGHT_MOTO_VISUAL_SYNC_KEY,
  PlayerSaveData,
  TrackBiomeId,
  UpgradeLevels,
} from '../game/core';
import { Language } from '../game/i18n';
import type { CameraMode as CarCameraMode, GameMode } from '../game/ThreeViewport';
import {
  BIKE_ORDER,
  BIKE_SPECS,
  BikeId,
  BikePaintConfig,
  BikeUpgradeLevels,
  CameraMode as MotoCameraMode,
  DashboardStyle,
  LeaderboardEntry,
  PlayerAppearanceConfig,
  TIRE_COMPOUNDS,
  TireCompoundId,
  TransmissionMode,
  WeatherPreset,
} from '../midnightRider/game/types';
import {
  createDefaultMissionState,
  MissionState,
  sanitizeMissionState,
} from '../midnightRider/game/missions';
import {
  createDefaultPizzaProfessionState,
  PizzaProfessionState,
  sanitizePizzaProfessionState,
} from '../midnightRider/game/pizzaStateDefaults';
import type { SaveData as CareerSaveData } from '../midnightRider/game/professions/types';
import {
  createDefaultCareerSaveData,
  sanitizeCareerSaveData,
} from '../midnightRider/game/professions/registry';
import {
  AutoBusinessState,
  createDefaultAutoBusinessState,
} from '../midnightRider/game/autoBusiness';
import {
  createDefaultNightMotoRaceProgress,
  NightMotoRaceProgress,
} from '../midnightRider/game/race/nightMotoRaceTracks';

// ==================== STORAGE KEYS ====================

export const UNIFIED_SAVE_KEY = 'unified_cyber_drive_save_v3';
export const UNIFIED_SAVE_TMP_KEY = 'unified_cyber_drive_save_v3_tmp';
export const UNIFIED_SAVE_BACKUP_KEY = 'unified_cyber_drive_save_v3_backup';
export const UNIFIED_MIGRATION_FLAG_KEY = 'unified_save_migration_v3_done';

// Known legacy keys to migrate from (never deleted during migration)
export const LEGACY_CAR_SAVE_KEY = 'playgamefree-neon-drift-save-v2';
export const LEGACY_CAR_TMP_KEY = 'playgamefree-neon-drift-save-v2-tmp';
export const LEGACY_CAR_SLOTS_KEY = 'playgamefree-neon-drift-named-slots-v2';
export const LEGACY_CAR_USERS_KEY = 'playgamefree-neon-drift-users-v2';
export const LEGACY_CAR_ACTIVE_USER_KEY = 'playgamefree-neon-drift-active-user-v2';
export const LEGACY_CAR_OLD_V1_KEY = 'neon_drift_save_v1';
export const LEGACY_CAR_OLD_V3_KEY = 'cyber_drive_2099_v3_save';

export const LEGACY_MOTO_PRIMARY_KEY = 'neon_overdrive_save_schema_v2';
export const LEGACY_MOTO_TMP_KEY = 'neon_overdrive_save_schema_v2_tmp';
export const LEGACY_MOTO_DIST_KEY = 'neon_overdrive_best_distance_v3';
export const LEGACY_MOTO_LB_KEY = 'neon_overdrive_leaderboard_v3';

// ==================== UNIFIED SAVE SCHEMA V3 ====================

export interface GameplayCheckpoint {
  mode: GameMode;
  pos: { x: number; y: number; z: number };
  speedKmh: number;
  driftScore: number;
  roadCoins: number;
  driftBonusCoins: number;
  usdCollected: number;
  eurCollected: number;
  btcCollected: number;
  hullHp: number;
  nitroPct: number;
  distanceMeters: number;
  raceProgressPct: number;
  position: number;
  stageLevel: number;
  biome: TrackBiomeId;
  carId: CarChassisId;
}

export interface NeonDriftSaveState {
  selectedCar: CarChassisId;
  unlockedCars: CarChassisId[];
  carPaint: Record<CarChassisId, { body: string; neon: string }>;
  carVisuals: Record<CarChassisId, CarVisualTuning>;
  coins: number;
  usdCount: number;
  eurCount: number;
  btcCount: number;
  upgrades: UpgradeLevels;
  raceStats: {
    bestDistance: number;
    racesWon: number;
    bestDriftScore: number;
    totalJumps: number;
    totalNearMisses: number;
  };
  claimedMissions: string[];
  selectedBiome: TrackBiomeId;
  selectedStage: number;
  activeCheckpoint?: GameplayCheckpoint | null;
}

export interface OpenCityRiderState {
  worldX: number;
  worldZ: number;
  headingYaw: number;
  speed: number;
  hp: number;
  score: number;
}

export interface NightMotoSaveState {
  selectedBike: BikeId;
  ownedBikes: BikeId[];
  bikePaints: Record<BikeId, BikePaintConfig>;
  tuningCredits: number;
  bikeFuelLiters?: number;
  marshrutkaFuelLiters?: number;
  taxiFuelLiters?: number;
  totalFuelSpentUsd?: number;
  totalRoadsideSpentUsd?: number;
  ownedTires: TireCompoundId[];
  equippedTire: TireCompoundId;
  ownedShowroomCars: number[];
  upgradeLevels: BikeUpgradeLevels;
  weatherPreset: WeatherPreset;
  cameraMode: MotoCameraMode;
  dashboardStyle: DashboardStyle;
  gearboxMode: TransmissionMode;
  playerAppearance?: PlayerAppearanceConfig;
  openCityState?: OpenCityRiderState | null;
  stats: {
    bestDistance: number;
    totalNearMisses: number;
  };
  leaderboard: LeaderboardEntry[];
  // G6 Mission System & G7 Pizza Profession State
  missionState: MissionState;
  professionState: {
    currentProfession: string | null;
    reputation: Record<string, number>;
    pizzaDelivery?: PizzaProfessionState;
    careerData?: CareerSaveData;
  };
  autoBusiness?: AutoBusinessState;
  nightMotoRaceProgress?: NightMotoRaceProgress;
}

export interface SharedProfileState {
  pilotName: string;
  totalPlaytimeSeconds: number;
  achievements: string[];
  accountTier: 'bronze' | 'silver' | 'gold' | 'cyber_legend';
}

export interface UnifiedNamedSlotV3 {
  id: string;
  name: string;
  mode: 'neon_drift' | 'night_moto';
  createdAt: number;
  updatedAt: number;
  preview: {
    carOrBikeName: string;
    coinsOrCredits: number;
    distance: number;
    dateFormatted: string;
    timeFormatted: string;
    hasCheckpoint: boolean;
  };
  checkpoint?: GameplayCheckpoint | any | null;
  snapshot: {
    neonDriftState?: NeonDriftSaveState;
    nightMotoRaceState?: NightMotoSaveState;
  };
}

export interface UnifiedSettings {
  lang: Language;
  soundMuted: boolean;
  musicMuted: boolean;
  masterVolume?: number;
  cameraModeCar?: CarCameraMode;
  touchControlsVisible?: boolean;
}

export interface UnifiedSaveProfileV3 {
  schemaVersion: 3;
  gameId: 'playgamefree-neon-drift-night-moto';
  userId: string;
  saveId: string;
  localUserId: string;
  activeMode: 'neon_drift' | 'night_moto';
  createdAt: number;
  updatedAt: number;
  lastSaveReason: string;
  gameVersion: string;
  neonDriftState: NeonDriftSaveState;
  nightMotoRaceState: NightMotoSaveState;
  sharedProfileState: SharedProfileState;
  slots: UnifiedNamedSlotV3[];
  settings: UnifiedSettings;
}

// ==================== STORAGE ADAPTER INTERFACE ====================

export interface ISaveStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class LocalStorageAdapter implements ISaveStorageAdapter {
  getItem(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch (err) {
      console.warn('[LocalStorageAdapter] Failed reading key:', key, err);
      return null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(key, value);
    } catch (err) {
      console.warn('[LocalStorageAdapter] Failed writing key:', key, err);
    }
  }

  removeItem(key: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(key);
    } catch (err) {
      console.warn('[LocalStorageAdapter] Failed removing key:', key, err);
    }
  }
}

// ==================== DEFAULT FACTORIES ====================

export function createDefaultNeonDriftState(): NeonDriftSaveState {
  const def = getDefaultSave();
  return {
    selectedCar: def.selectedCar,
    unlockedCars: [...def.unlockedCars],
    carPaint: { ...def.carPaint },
    carVisuals: { ...def.carVisuals },
    coins: def.coins,
    usdCount: def.usdCount,
    eurCount: def.eurCount,
    btcCount: def.btcCount,
    upgrades: { ...def.upgrades },
    raceStats: {
      bestDistance: 0,
      racesWon: 0,
      bestDriftScore: 0,
      totalJumps: 0,
      totalNearMisses: 0,
    },
    claimedMissions: [...def.claimedMissions],
    selectedBiome: def.selectedBiome,
    selectedStage: def.selectedStage,
    activeCheckpoint: null,
  };
}

export function createDefaultNightMotoState(): NightMotoSaveState {
  const paints = {} as Record<BikeId, BikePaintConfig>;
  for (const id of BIKE_ORDER) {
    paints[id] = {
      bodyHex: BIKE_SPECS[id].defaultBodyHex,
      neonHex: BIKE_SPECS[id].defaultNeonHex,
    };
  }

  const defaultLeaderboard: LeaderboardEntry[] = [
    { rank: 1, name: 'MIDNIGHT_01', bike: 'Caliburn-M Hyper', score: 46800, distance: 8420, topSpeed: 294 },
    { rank: 2, name: 'AKIRA_KZ', bike: 'Shinobi Type-R', score: 31200, distance: 5640, topSpeed: 289 },
    { rank: 3, name: 'NIGHT_RUNNER', bike: 'Vortex GT-R', score: 21400, distance: 3820, topSpeed: 284 },
    { rank: 4, name: 'KOBOLD_V8', bike: 'Nazaré Kobold', score: 14500, distance: 2650, topSpeed: 274 },
    { rank: 5, name: 'GHOST_RIDER', bike: 'Kusanagi CT-3X', score: 9200, distance: 1890, topSpeed: 279 },
  ];

  return {
    selectedBike: BikeId.Kusanagi,
    ownedBikes: [BikeId.Kusanagi, BikeId.Nazare, BikeId.Scrambler, BikeId.Shinobi, BikeId.Caliburn],
    bikePaints: paints,
    tuningCredits: 3500,
    ownedTires: ['street_sport'],
    equippedTire: 'street_sport',
    ownedShowroomCars: [],
    upgradeLevels: { engine: 0, transmission: 0, brakes: 0, armor: 0 },
    weatherPreset: 'clear',
    cameraMode: MotoCameraMode.Chase,
    dashboardStyle: 'midnight_shield',
    gearboxMode: 'auto',
    openCityState: null,
    stats: {
      bestDistance: 0,
      totalNearMisses: 0,
    },
    leaderboard: defaultLeaderboard,
    missionState: createDefaultMissionState(),
    professionState: {
      currentProfession: null,
      reputation: {},
      pizzaDelivery: createDefaultPizzaProfessionState(),
      careerData: createDefaultCareerSaveData(),
    },
    autoBusiness: createDefaultAutoBusinessState(),
    nightMotoRaceProgress: createDefaultNightMotoRaceProgress(),
  };
}

export function createDefaultUnifiedProfile(localUserId = 'guest_pilot'): UnifiedSaveProfileV3 {
  const now = Date.now();
  return {
    schemaVersion: 3,
    gameId: 'playgamefree-neon-drift-night-moto',
    userId: localUserId,
    saveId: `local_save_${localUserId}`,
    localUserId,
    activeMode: 'neon_drift',
    createdAt: now,
    updatedAt: now,
    lastSaveReason: 'initial_creation',
    gameVersion: '3.0.0',
    neonDriftState: createDefaultNeonDriftState(),
    nightMotoRaceState: createDefaultNightMotoState(),
    sharedProfileState: {
      pilotName: 'Локальный пилот',
      totalPlaytimeSeconds: 0,
      achievements: [],
      accountTier: 'bronze',
    },
    slots: [],
    settings: {
      lang: 'ru',
      soundMuted: false,
      musicMuted: false,
      masterVolume: 1.0,
      cameraModeCar: 'chase',
      touchControlsVisible: false,
    },
  };
}

// ==================== REUSABLE SAVE ADAPTER ====================

export class UnifiedSaveAdapter {
  private storage: ISaveStorageAdapter;
  private cache: UnifiedSaveProfileV3 | null = null;
  private debounceTimer: any = null;
  private lastFlushTime = 0;
  private listeners: Array<(profile: UnifiedSaveProfileV3, reason: string) => void> = [];

  constructor(storage: ISaveStorageAdapter = new LocalStorageAdapter()) {
    this.storage = storage;
  }

  public setStorage(storage: ISaveStorageAdapter) {
    this.storage = storage;
    this.cache = null;
  }

  public subscribe(fn: (profile: UnifiedSaveProfileV3, reason: string) => void) {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private notify(profile: UnifiedSaveProfileV3, reason: string) {
    for (const listener of this.listeners) {
      try {
        listener(profile, reason);
      } catch (err) {
        console.error('[UnifiedSaveAdapter] Listener error:', err);
      }
    }
  }

  // 1. Validate Save Schema (supports backward-compatible normalization of G2 userId/saveId)
  public validateSave(data: unknown): data is UnifiedSaveProfileV3 {
    if (!data || typeof data !== 'object') return false;
    const p = data as any;
    if (p.schemaVersion !== 3) return false;
    if (p.gameId !== 'playgamefree-neon-drift-night-moto') return false;
    const resolvedUserId =
      typeof p.userId === 'string' && p.userId
        ? p.userId
        : typeof p.localUserId === 'string' && p.localUserId
          ? p.localUserId
          : null;
    if (!resolvedUserId) return false;
    if (!p.userId) p.userId = resolvedUserId;
    if (!p.localUserId) p.localUserId = resolvedUserId;
    if (typeof p.saveId !== 'string' || !p.saveId) {
      p.saveId = `local_save_${resolvedUserId}`;
    }
    if (!p.neonDriftState || typeof p.neonDriftState !== 'object') return false;
    if (!p.nightMotoRaceState || typeof p.nightMotoRaceState !== 'object') return false;
    if (!p.sharedProfileState || typeof p.sharedProfileState !== 'object') return false;
    if (!Array.isArray(p.slots)) return false;
    if (!p.settings || typeof p.settings !== 'object') return false;
    return true;
  }

  // Alias matching G2 specification
  public migrateSave(): UnifiedSaveProfileV3 {
    return this.migrateLegacySaves();
  }

  // 2. Load Unified Profile with automatic fallback & atomic repair
  public loadUnifiedProfile(): UnifiedSaveProfileV3 {
    if (this.cache && this.validateSave(this.cache)) {
      return this.cache;
    }

    // Try primary key
    const primaryRaw = this.storage.getItem(UNIFIED_SAVE_KEY);
    if (primaryRaw) {
      try {
        const parsed = JSON.parse(primaryRaw);
        if (this.validateSave(parsed)) {
          this.cache = parsed;
          return parsed;
        }
      } catch (err) {
        console.warn('[UnifiedSaveAdapter] Corrupt primary save detected:', err);
      }
    }

    // Try tmp key recovery
    const tmpRaw = this.storage.getItem(UNIFIED_SAVE_TMP_KEY);
    if (tmpRaw) {
      try {
        const parsed = JSON.parse(tmpRaw);
        if (this.validateSave(parsed)) {
          this.storage.setItem(UNIFIED_SAVE_KEY, tmpRaw);
          this.storage.removeItem(UNIFIED_SAVE_TMP_KEY);
          this.cache = parsed;
          return parsed;
        }
      } catch {
        this.storage.removeItem(UNIFIED_SAVE_TMP_KEY);
      }
    }

    // Try backup key recovery
    const backupRaw = this.storage.getItem(UNIFIED_SAVE_BACKUP_KEY);
    if (backupRaw) {
      try {
        const parsed = JSON.parse(backupRaw);
        if (this.validateSave(parsed)) {
          console.warn('[UnifiedSaveAdapter] Restoring from valid backup key');
          this.storage.setItem(UNIFIED_SAVE_KEY, backupRaw);
          this.cache = parsed;
          return parsed;
        }
      } catch {
        // backup was corrupt too
      }
    }

    // Perform safe migration from existing v2 saves
    const migrated = this.migrateLegacySaves();
    this.cache = migrated;
    this.atomicCommit(migrated, 'migration_initial');
    return migrated;
  }

  // 3. Save Unified Profile (debounced or immediate)
  public saveUnifiedProfile(reason: string, immediate = false): boolean {
    const profile = this.cache || this.loadUnifiedProfile();
    profile.updatedAt = Date.now();
    profile.lastSaveReason = reason;

    this.notify(profile, reason);

    const performWrite = () => {
      this.atomicCommit(profile, reason);
      if (typeof window !== 'undefined') {
        import('./cloudSaveAdapter').then(({ cloudSaveAdapter }) => {
          import('./save-manager').then(({ saveManager }) => {
            try {
              cloudSaveAdapter.syncToCloud(saveManager.loadGame(), reason, immediate);
            } catch {
              // ignore
            }
          });
        }).catch(() => {});
      }
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = null;
      }
    };

    if (immediate || Date.now() - this.lastFlushTime > 4000) {
      performWrite();
      return true;
    } else {
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(performWrite, 800);
      return true;
    }
  }

  // 4. Force Flush debounced memory state to disk
  public flush(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.cache) {
      this.atomicCommit(this.cache, 'flush');
    }
  }

  // Atomic two-phase commit + backup maintenance
  private atomicCommit(profile: UnifiedSaveProfileV3, reason: string): boolean {
    try {
      const json = JSON.stringify(profile);

      // 1. Write tmp
      this.storage.setItem(UNIFIED_SAVE_TMP_KEY, json);
      const verify = this.storage.getItem(UNIFIED_SAVE_TMP_KEY);
      if (!verify || verify.length !== json.length) {
        throw new Error('Verification failed for tmp key');
      }

      // 2. Promote to primary
      this.storage.setItem(UNIFIED_SAVE_KEY, json);
      this.storage.removeItem(UNIFIED_SAVE_TMP_KEY);

      // 3. Update backup
      this.storage.setItem(UNIFIED_SAVE_BACKUP_KEY, json);

      this.cache = profile;
      this.lastFlushTime = Date.now();
      return true;
    } catch (err) {
      console.error('[UnifiedSaveAdapter] Atomic commit failed:', err);
      return false;
    }
  }

  // 5. Named Slots Management (unified list)
  public listSlots(): UnifiedNamedSlotV3[] {
    const profile = this.loadUnifiedProfile();
    return [...profile.slots].sort((a, b) => {
      if (a.id === 'moto_autosave_mission' && b.id !== 'moto_autosave_mission') return -1;
      if (b.id === 'moto_autosave_mission' && a.id !== 'moto_autosave_mission') return 1;
      return b.updatedAt - a.updatedAt;
    });
  }

  public createSlot(
    name: string,
    mode: 'neon_drift' | 'night_moto' = 'neon_drift',
    checkpoint?: any,
    explicitId?: string,
    isMissionAutosave = false
  ): UnifiedNamedSlotV3 {
    const profile = this.loadUnifiedProfile();
    const now = Date.now();

    const d = new Date(now);
    const dateFormatted = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const timeFormatted = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

    let carOrBikeName = 'Автомобиль';
    let coinsOrCredits = 0;
    let distance = 0;

    if (mode === 'neon_drift') {
      const carId = checkpoint?.carId || profile.neonDriftState.selectedCar;
      const spec = CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];
      carOrBikeName = spec.name;
      coinsOrCredits = profile.neonDriftState.coins;
      distance = checkpoint?.distanceMeters || profile.neonDriftState.raceStats.bestDistance;
    } else {
      const bikeId = profile.nightMotoRaceState.selectedBike;
      carOrBikeName = BIKE_SPECS[bikeId]?.name || 'Midnight Bike';
      coinsOrCredits = profile.nightMotoRaceState.tuningCredits;
      distance = checkpoint?.distance || profile.nightMotoRaceState.stats.bestDistance;
    }

    const cleanName =
      name.trim() ||
      `${mode === 'neon_drift' ? 'Авто' : 'Байк'} · ${carOrBikeName} (${timeFormatted})`;

    const slotId =
      explicitId && explicitId.trim()
        ? explicitId.trim()
        : `slot_${now}_${Math.random().toString(36).substring(2, 7)}`;

    const newSlot: UnifiedNamedSlotV3 = {
      id: slotId,
      name: cleanName,
      mode,
      createdAt: now,
      updatedAt: now,
      preview: {
        carOrBikeName,
        coinsOrCredits,
        distance,
        dateFormatted,
        timeFormatted,
        hasCheckpoint: Boolean(checkpoint),
      },
      checkpoint: checkpoint || null,
      snapshot: {
        neonDriftState: JSON.parse(JSON.stringify(profile.neonDriftState)),
        nightMotoRaceState: JSON.parse(JSON.stringify(profile.nightMotoRaceState)),
      },
    };

    const existingAuto =
      slotId === 'moto_autosave_mission'
        ? null
        : profile.slots.find((s) => s.id === 'moto_autosave_mission');
    const otherSlots = profile.slots
      .filter((s) => s.id !== slotId && s.id !== 'moto_autosave_mission')
      .slice(0, 29);

    profile.slots =
      slotId === 'moto_autosave_mission'
        ? [newSlot, ...otherSlots]
        : [...(existingAuto ? [existingAuto] : []), newSlot, ...otherSlots].slice(0, 30);

    this.saveUnifiedProfile(
      isMissionAutosave ? profile.lastSaveReason || 'mission_completed' : 'slot_created',
      true
    );
    return newSlot;
  }

  public renameSlot(slotId: string, newName: string): boolean {
    const profile = this.loadUnifiedProfile();
    const target = profile.slots.find((s) => s.id === slotId);
    const trimmed = newName.trim();
    if (!target || !trimmed) return false;
    target.name = trimmed;
    target.updatedAt = Date.now();
    this.saveUnifiedProfile('slot_renamed', true);
    return true;
  }

  public loadSlot(slotId: string): UnifiedNamedSlotV3 | null {
    const profile = this.loadUnifiedProfile();
    const slot = profile.slots.find((s) => s.id === slotId);
    if (!slot) return null;

    if (slot.snapshot.neonDriftState) {
      profile.neonDriftState = JSON.parse(JSON.stringify(slot.snapshot.neonDriftState));
    }
    if (slot.snapshot.nightMotoRaceState) {
      profile.nightMotoRaceState = JSON.parse(JSON.stringify(slot.snapshot.nightMotoRaceState));
    }
    if (slot.checkpoint && slot.mode === 'neon_drift') {
      profile.neonDriftState.activeCheckpoint = slot.checkpoint;
    }

    profile.activeMode = slot.mode;
    profile.updatedAt = Date.now();
    this.saveUnifiedProfile('slot_loaded', true);
    return slot;
  }

  public deleteSlot(slotId: string): boolean {
    const profile = this.loadUnifiedProfile();
    const lenBefore = profile.slots.length;
    profile.slots = profile.slots.filter((s) => s.id !== slotId);
    if (profile.slots.length !== lenBefore) {
      this.saveUnifiedProfile('slot_deleted', true);
      return true;
    }
    return false;
  }

  // 6. Reset Mode or All
  public resetMode(mode: 'neon_drift' | 'night_moto' | 'all'): UnifiedSaveProfileV3 {
    const profile = this.loadUnifiedProfile();
    if (mode === 'neon_drift' || mode === 'all') {
      profile.neonDriftState = createDefaultNeonDriftState();
      profile.slots = profile.slots.filter((s) => s.mode !== 'neon_drift');
    }
    if (mode === 'night_moto' || mode === 'all') {
      profile.nightMotoRaceState = createDefaultNightMotoState();
      profile.slots = profile.slots.filter((s) => s.mode !== 'night_moto');
    }
    if (mode === 'all') {
      profile.sharedProfileState = {
        pilotName: 'Локальный пилот',
        totalPlaytimeSeconds: 0,
        achievements: [],
        accountTier: 'bronze',
      };
      profile.slots = [];
    }
    this.saveUnifiedProfile(`reset_${mode}`, true);
    return profile;
  }

  // 7. Export / Import
  public exportSave(): string {
    const profile = this.loadUnifiedProfile();
    return JSON.stringify(profile, null, 2);
  }

  public importSave(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (this.validateSave(parsed)) {
        this.cache = parsed;
        this.atomicCommit(parsed, 'import_verified');
        return true;
      }
      return false;
    } catch (err) {
      console.warn('[UnifiedSaveAdapter] Failed to import save:', err);
      return false;
    }
  }

  // 8. Safe & Idempotent Migration from existing save keys
  public migrateLegacySaves(): UnifiedSaveProfileV3 {
    const profile = createDefaultUnifiedProfile('guest_pilot');

    try {
      // ---------------- A. MIGRATE NEON DRIFT CARS ----------------
      const rawCarV2 =
        this.storage.getItem(LEGACY_CAR_SAVE_KEY) ||
        this.storage.getItem(LEGACY_CAR_OLD_V3_KEY) ||
        this.storage.getItem(LEGACY_CAR_OLD_V1_KEY);

      if (rawCarV2) {
        try {
          const parsed = JSON.parse(rawCarV2);
          const p = parsed?.schemaVersion === 2 && parsed?.payload ? parsed.payload : parsed;

          if (p && typeof p === 'object') {
            const defCar = createDefaultNeonDriftState();
            const validCarIds = new Set(CAR_CATALOG.map((c) => c.id));

            // Selected Car & Unlocked Cars
            const rawSel = p.garage?.selectedCar || p.selectedCar;
            if (rawSel && validCarIds.has(rawSel)) {
              profile.neonDriftState.selectedCar = rawSel;
            }
            const rawUnlocked = p.garage?.unlockedCars || p.unlockedCars;
            if (Array.isArray(rawUnlocked)) {
              const cleaned = rawUnlocked.filter((id) => validCarIds.has(id));
              profile.neonDriftState.unlockedCars = Array.from(
                new Set([...defCar.unlockedCars, ...cleaned])
              );
            }

            // Paint & Visuals
            const rawPaint = p.garage?.carPaint || p.carPaint;
            if (rawPaint && typeof rawPaint === 'object') {
              profile.neonDriftState.carPaint = { ...defCar.carPaint, ...rawPaint };
            }
            const rawVis = p.garage?.carVisuals || p.carVisuals;
            if (rawVis && typeof rawVis === 'object') {
              profile.neonDriftState.carVisuals = { ...defCar.carVisuals, ...rawVis };
            }

            // Economy
            const rawEco = p.economy || p;
            if (typeof rawEco.coins === 'number' && Number.isFinite(rawEco.coins)) {
              profile.neonDriftState.coins = Math.max(0, Math.floor(rawEco.coins));
            }
            if (typeof rawEco.usdCount === 'number') profile.neonDriftState.usdCount = rawEco.usdCount;
            if (typeof rawEco.eurCount === 'number') profile.neonDriftState.eurCount = rawEco.eurCount;
            if (typeof rawEco.btcCount === 'number') profile.neonDriftState.btcCount = rawEco.btcCount;

            // Upgrades
            const rawUpg = p.upgrades;
            if (rawUpg && typeof rawUpg === 'object') {
              const clampLv = (v: any) =>
                typeof v === 'number' && !Number.isNaN(v)
                  ? Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.round(v)))
                  : 1;
              profile.neonDriftState.upgrades = {
                magnet: clampLv(rawUpg.magnet ?? rawUpg.turbo),
                engine: clampLv(rawUpg.engine),
                transmission: clampLv(rawUpg.transmission ?? rawUpg.engine),
                suspension: clampLv(rawUpg.suspension ?? rawUpg.handling),
                nitro: clampLv(rawUpg.nitro),
                tires: clampLv(rawUpg.tires ?? rawUpg.handling),
                brakes: clampLv(rawUpg.brakes ?? rawUpg.handling),
                turbo: clampLv(rawUpg.turbo ?? rawUpg.magnet),
              };
            }

            // Session Stats
            const rawSess = p.session || p;
            if (typeof rawSess.bestDistance === 'number') {
              profile.neonDriftState.raceStats.bestDistance = Math.max(
                0,
                Math.floor(rawSess.bestDistance)
              );
            }
            if (typeof rawSess.racesWon === 'number') {
              profile.neonDriftState.raceStats.racesWon = Math.max(0, Math.floor(rawSess.racesWon));
            }
            if (typeof rawSess.bestDriftScore === 'number') {
              profile.neonDriftState.raceStats.bestDriftScore = Math.max(
                0,
                Math.floor(rawSess.bestDriftScore)
              );
            }
            if (typeof rawSess.totalJumps === 'number') {
              profile.neonDriftState.raceStats.totalJumps = Math.max(0, Math.floor(rawSess.totalJumps));
            }
            if (typeof rawSess.totalNearMisses === 'number') {
              profile.neonDriftState.raceStats.totalNearMisses = Math.max(
                0,
                Math.floor(rawSess.totalNearMisses)
              );
            }

            // Claimed Missions
            const rawClaimed = p.content?.claimedMissions || p.claimedMissions;
            if (Array.isArray(rawClaimed)) {
              profile.neonDriftState.claimedMissions = Array.from(new Set(rawClaimed));
            }

            // Biome & Stage
            const rawBiome = p.content?.selectedBiome || p.selectedBiome;
            if (rawBiome) profile.neonDriftState.selectedBiome = rawBiome;
            const rawStage = p.content?.selectedStage || p.selectedStage;
            if (typeof rawStage === 'number') {
              profile.neonDriftState.selectedStage = Math.max(1, Math.min(5, Math.round(rawStage)));
            }

            // Settings
            if (p.settings) {
              if (p.settings.lang) profile.settings.lang = p.settings.lang;
              if (typeof p.settings.soundMuted === 'boolean') {
                profile.settings.soundMuted = p.settings.soundMuted;
              }
              if (typeof p.settings.musicMuted === 'boolean') {
                profile.settings.musicMuted = p.settings.musicMuted;
              }
              if (p.settings.cameraMode) profile.settings.cameraModeCar = p.settings.cameraMode;
            }
          }
        } catch (err) {
          console.warn('[UnifiedSaveAdapter] Failed reading legacy car save:', err);
        }
      }

      // ---------------- B. MIGRATE NEON DRIFT SLOTS ----------------
      const rawSlots = this.storage.getItem(LEGACY_CAR_SLOTS_KEY);
      if (rawSlots) {
        try {
          const parsedSlots = JSON.parse(rawSlots);
          if (Array.isArray(parsedSlots)) {
            const migratedSlots: UnifiedNamedSlotV3[] = [];
            for (const oldSlot of parsedSlots) {
              if (!oldSlot || !oldSlot.id) continue;
              migratedSlots.push({
                id: oldSlot.id,
                name: oldSlot.name || 'Слот Neon Drift',
                mode: 'neon_drift',
                createdAt: oldSlot.savedAt || Date.now(),
                updatedAt: oldSlot.savedAt || Date.now(),
                preview: {
                  carOrBikeName: oldSlot.preview?.carName || 'Спорткар',
                  coinsOrCredits: oldSlot.preview?.coins || 0,
                  distance: oldSlot.preview?.distanceMeters || 0,
                  dateFormatted: oldSlot.preview?.dateFormatted || '',
                  timeFormatted: oldSlot.preview?.timeFormatted || '',
                  hasCheckpoint: Boolean(oldSlot.checkpoint),
                },
                checkpoint: oldSlot.checkpoint || null,
                snapshot: {
                  neonDriftState: oldSlot.container?.payload
                    ? {
                        selectedCar: oldSlot.container.payload.garage.selectedCar,
                        unlockedCars: oldSlot.container.payload.garage.unlockedCars,
                        carPaint: oldSlot.container.payload.garage.carPaint,
                        carVisuals: oldSlot.container.payload.garage.carVisuals,
                        coins: oldSlot.container.payload.economy.coins,
                        usdCount: oldSlot.container.payload.economy.usdCount,
                        eurCount: oldSlot.container.payload.economy.eurCount,
                        btcCount: oldSlot.container.payload.economy.btcCount,
                        upgrades: oldSlot.container.payload.upgrades,
                        raceStats: {
                          bestDistance: oldSlot.container.payload.session.bestDistance,
                          racesWon: oldSlot.container.payload.session.racesWon,
                          bestDriftScore: oldSlot.container.payload.session.bestDriftScore,
                          totalJumps: oldSlot.container.payload.session.totalJumps,
                          totalNearMisses: oldSlot.container.payload.session.totalNearMisses,
                        },
                        claimedMissions: oldSlot.container.payload.content.claimedMissions,
                        selectedBiome: oldSlot.container.payload.content.selectedBiome,
                        selectedStage: oldSlot.container.payload.content.selectedStage,
                        activeCheckpoint: oldSlot.checkpoint || null,
                      }
                    : undefined,
                },
              });
            }
            profile.slots = migratedSlots.slice(0, 30);
          }
        } catch (err) {
          console.warn('[UnifiedSaveAdapter] Failed reading legacy slots:', err);
        }
      }

      // ---------------- C. MIGRATE MIDNIGHT RIDER MOTORCYCLES ----------------
      const rawMoto =
        this.storage.getItem(LEGACY_MOTO_PRIMARY_KEY) ||
        this.storage.getItem(LEGACY_MOTO_TMP_KEY);

      if (rawMoto) {
        try {
          const parsed = JSON.parse(rawMoto);
          if (parsed && typeof parsed === 'object') {
            // Selected Bike
            if (
              parsed.selectedBike &&
              Object.prototype.hasOwnProperty.call(BIKE_SPECS, parsed.selectedBike)
            ) {
              profile.nightMotoRaceState.selectedBike = parsed.selectedBike as BikeId;
            }
            // Tuning Credits
            if (typeof parsed.tuningCredits === 'number' && Number.isFinite(parsed.tuningCredits)) {
              profile.nightMotoRaceState.tuningCredits = Math.max(
                0,
                Math.floor(parsed.tuningCredits)
              );
            }
            // Best Distance & Near Misses
            if (typeof parsed.bestDistance === 'number') {
              profile.nightMotoRaceState.stats.bestDistance = Math.max(
                0,
                Math.floor(parsed.bestDistance)
              );
            }
            if (typeof parsed.totalNearMisses === 'number') {
              profile.nightMotoRaceState.stats.totalNearMisses = Math.max(
                0,
                Math.floor(parsed.totalNearMisses)
              );
            }
            // Paints
            if (parsed.bikePaints && typeof parsed.bikePaints === 'object') {
              profile.nightMotoRaceState.bikePaints = {
                ...profile.nightMotoRaceState.bikePaints,
                ...parsed.bikePaints,
              };
            }
            // Tires
            if (Array.isArray(parsed.ownedTires)) {
              const validTires = parsed.ownedTires.filter(
                (t: any): t is TireCompoundId =>
                  Boolean(t && Object.prototype.hasOwnProperty.call(TIRE_COMPOUNDS, t))
              );
              if (!validTires.includes('street_sport')) validTires.unshift('street_sport');
              profile.nightMotoRaceState.ownedTires = validTires;
            }
            if (
              parsed.equippedTire &&
              profile.nightMotoRaceState.ownedTires.includes(parsed.equippedTire)
            ) {
              profile.nightMotoRaceState.equippedTire = parsed.equippedTire;
            }
            // Showroom Cars
            if (Array.isArray(parsed.ownedShowroomCars)) {
              profile.nightMotoRaceState.ownedShowroomCars = Array.from(
                new Set(
                  parsed.ownedShowroomCars
                    .filter((n: any) => typeof n === 'number' && Number.isFinite(n))
                    .map((n: number) => Math.floor(n))
                )
              );
            }
            // Upgrades
            if (parsed.upgradeLevels && typeof parsed.upgradeLevels === 'object') {
              const clampLvl = (v: any) =>
                typeof v === 'number' && Number.isFinite(v)
                  ? Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(v)))
                  : 0;
              profile.nightMotoRaceState.upgradeLevels = {
                engine: clampLvl(parsed.upgradeLevels.engine),
                transmission: clampLvl(parsed.upgradeLevels.transmission),
                brakes: clampLvl(parsed.upgradeLevels.brakes),
                armor: clampLvl(parsed.upgradeLevels.armor),
              };
            }
            // Settings
            if (parsed.settings) {
              if (parsed.settings.weatherPreset) {
                profile.nightMotoRaceState.weatherPreset = parsed.settings.weatherPreset;
              }
              if (parsed.settings.cameraMode) {
                profile.nightMotoRaceState.cameraMode = parsed.settings.cameraMode;
              }
              if (parsed.settings.dashboardStyle) {
                profile.nightMotoRaceState.dashboardStyle = parsed.settings.dashboardStyle;
              }
              if (parsed.settings.transmissionMode) {
                profile.nightMotoRaceState.gearboxMode = parsed.settings.transmissionMode;
              }
            }
            // Leaderboard
            if (Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0) {
              profile.nightMotoRaceState.leaderboard = parsed.leaderboard;
            }
            // Mission State (G6)
            if (parsed.missionState) {
              profile.nightMotoRaceState.missionState = sanitizeMissionState(parsed.missionState);
            }
            // Pizza Profession State (G7)
            if (parsed.pizzaState) {
              const sanitizedPizza = sanitizePizzaProfessionState(parsed.pizzaState);
              profile.nightMotoRaceState.professionState.pizzaDelivery = sanitizedPizza;
              profile.nightMotoRaceState.professionState.reputation.pizza_delivery =
                sanitizedPizza.reputation;
              if (sanitizedPizza.activeOrder || sanitizedPizza.deliveryAgency.unlocked) {
                profile.nightMotoRaceState.professionState.currentProfession = 'pizza_delivery';
              }
            }
            if (parsed.careerState) {
              profile.nightMotoRaceState.professionState.careerData = sanitizeCareerSaveData(
                parsed.careerState
              );
            }
          }
        } catch (err) {
          console.warn('[UnifiedSaveAdapter] Failed reading legacy moto save:', err);
        }
      } else {
        // Fallback check legacy dist / lb keys
        try {
          const rawDist = this.storage.getItem(LEGACY_MOTO_DIST_KEY);
          if (rawDist && Number.isFinite(Number(rawDist))) {
            profile.nightMotoRaceState.stats.bestDistance = Math.max(0, Math.floor(Number(rawDist)));
          }
          const rawLb = this.storage.getItem(LEGACY_MOTO_LB_KEY);
          if (rawLb) {
            const parsed = JSON.parse(rawLb);
            if (Array.isArray(parsed) && parsed.length > 0) {
              profile.nightMotoRaceState.leaderboard = parsed;
            }
          }
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.error('[UnifiedSaveAdapter] Migration error:', err);
    }

    // Set migration flag
    this.storage.setItem(UNIFIED_MIGRATION_FLAG_KEY, '1');
    return profile;
  }
}

// Singleton export and alias as requested by prompt
export const unifiedSaveAdapter = new UnifiedSaveAdapter();
export const SaveAdapter = UnifiedSaveAdapter;
