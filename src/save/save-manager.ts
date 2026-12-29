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
import type { CameraMode, GameMode } from '../game/ThreeViewport';
import { unifiedSaveAdapter } from './unifiedSaveAdapter';
import { cloudSaveAdapter } from './cloudSaveAdapter';

export const SAVE_STORAGE_KEY = 'playgamefree-neon-drift-save-v2';
export const SAVE_TMP_KEY = 'playgamefree-neon-drift-save-v2-tmp';
export const SLOTS_STORAGE_KEY = 'playgamefree-neon-drift-named-slots-v2';
export const USERS_STORAGE_KEY = 'playgamefree-neon-drift-users-v2';
export const ACTIVE_USER_STORAGE_KEY = 'playgamefree-neon-drift-active-user-v2';

export const LEGACY_STORAGE_KEYS = [
  'neon_drift_save_v1',
  'cyber_drive_2099_v3_save',
];

export interface SaveV2Settings {
  lang: Language;
  soundMuted: boolean;
  musicMuted: boolean;
  cameraMode: CameraMode;
}

export interface SaveV2Payload {
  garage: {
    selectedCar: CarChassisId;
    unlockedCars: CarChassisId[];
    carPaint: Record<CarChassisId, { body: string; neon: string }>;
    carVisuals: Record<CarChassisId, CarVisualTuning>;
  };
  economy: {
    coins: number;
    usdCount: number;
    eurCount: number;
    btcCount: number;
  };
  upgrades: UpgradeLevels;
  content: {
    selectedBiome: TrackBiomeId;
    selectedStage: number;
    claimedMissions: string[];
  };
  session: {
    bestDistance: number;
    racesWon: number;
    bestDriftScore: number;
    totalJumps: number;
    totalNearMisses: number;
  };
  settings: SaveV2Settings;
}

export interface SaveContainerV2 {
  gameId: 'playgamefree-neon-drift';
  schemaVersion: 2;
  savedAt: number; // Unix timestamp ms
  userId?: string;
  payload: SaveV2Payload;
  meta: {
    hasProgress: boolean;
    currentMode: string;
    selectedCarId: string;
    coins: number;
    totalRaces: number;
    lastSavedReadable: string;
  };
}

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

export interface UserProfile {
  id: string; // e.g. "guest_pilot" or "google_musicmen1508@gmail.com"
  email?: string;
  displayName: string;
  provider: 'guest' | 'google';
  lastActiveAt: number;
}

export interface NamedSaveSlot {
  id: string;
  name: string;
  userId: string;
  savedAt: number;
  preview: {
    mode: GameMode;
    carId: CarChassisId;
    carName: string;
    coins: number;
    distanceMeters: number;
    racesWon: number;
    dateFormatted: string;
    timeFormatted: string;
    hasCheckpoint: boolean;
  };
  checkpoint?: GameplayCheckpoint | null;
  container: SaveContainerV2;
}

export interface SaveMetadataSummary {
  exists: boolean;
  hasProgress: boolean;
  savedAt: number;
  savedAtFormatted: string;
  selectedCarId: CarChassisId;
  selectedCarName: string;
  coins: number;
  usdCount: number;
  eurCount: number;
  btcCount: number;
  racesWon: number;
  bestDriftScore: number;
  bestDistance: number;
  unlockedCarCount: number;
  totalCarCount: number;
  checkpoint?: GameplayCheckpoint | null;
}

// Storage Adapter pattern
export interface ISaveAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class LocalStorageSaveAdapter implements ISaveAdapter {
  getItem(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch (err) {
      console.warn('[SaveAdapter] Failed reading localStorage key:', key, err);
      return null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(key, value);
    } catch (err) {
      console.warn('[SaveAdapter] Failed writing localStorage key:', key, err);
    }
  }

  removeItem(key: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(key);
    } catch (err) {
      console.warn('[SaveAdapter] Failed removing localStorage key:', key, err);
    }
  }
}

// Save Manager Class
export class SaveManager {
  private adapter: ISaveAdapter;
  private memoryCache: SaveContainerV2 | null = null;
  private activeUserCache: UserProfile | null = null;
  private pendingTimeout: any = null;
  private lastDiskWriteTime = 0;
  private subscribers: Array<(save: SaveContainerV2, reason: string) => void> = [];

  constructor(adapter: ISaveAdapter = new LocalStorageSaveAdapter()) {
    this.adapter = adapter;
  }

  public setAdapter(adapter: ISaveAdapter) {
    this.adapter = adapter;
    this.memoryCache = null;
    this.activeUserCache = null;
  }

  public subscribe(fn: (save: SaveContainerV2, reason: string) => void) {
    this.subscribers.push(fn);
    return () => {
      this.subscribers = this.subscribers.filter((s) => s !== fn);
    };
  }

  private notify(save: SaveContainerV2, reason: string) {
    for (const sub of this.subscribers) {
      try {
        sub(save, reason);
      } catch (err) {
        console.error('[SaveManager] Subscriber error:', err);
      }
    }
  }

  // ==================== USER PROFILE MANAGEMENT ====================

  public getDefaultGuestUser(): UserProfile {
    return {
      id: 'guest_pilot',
      displayName: 'Локальный пилот',
      provider: 'guest',
      lastActiveAt: Date.now(),
    };
  }

  public getActiveUser(): UserProfile {
    if (this.activeUserCache) return this.activeUserCache;
    const raw = this.adapter.getItem(ACTIVE_USER_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.id === 'string') {
          this.activeUserCache = parsed;
          return parsed;
        }
      } catch {
        // fallback
      }
    }
    const def = this.getDefaultGuestUser();
    this.activeUserCache = def;
    this.adapter.setItem(ACTIVE_USER_STORAGE_KEY, JSON.stringify(def));
    return def;
  }

  public setActiveUser(user: UserProfile): void {
    this.activeUserCache = user;
    this.adapter.setItem(ACTIVE_USER_STORAGE_KEY, JSON.stringify(user));
    // Also record in users list
    const users = this.getAllUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...user, lastActiveAt: Date.now() };
    } else {
      users.push({ ...user, lastActiveAt: Date.now() });
    }
    this.adapter.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    this.memoryCache = null; // force reload for new user
  }

  public getAllUsers(): UserProfile[] {
    const raw = this.adapter.getItem(USERS_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // ignore
      }
    }
    const def = this.getDefaultGuestUser();
    return [def];
  }

  public loginWithGoogle(email: string, displayName?: string): UserProfile {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = displayName?.trim() || cleanEmail.split('@')[0] || 'Google Pilot';
    const id = `google_${cleanEmail.replace(/[^a-z0-9_]/g, '_')}`;

    const profile: UserProfile = {
      id,
      email: cleanEmail,
      displayName: cleanName,
      provider: 'google',
      lastActiveAt: Date.now(),
    };
    this.setActiveUser(profile);
    return profile;
  }

  public logoutToGuest(): UserProfile {
    const guest = this.getDefaultGuestUser();
    this.setActiveUser(guest);
    return guest;
  }

  // ==================== DEFAULT CONTAINER & SCHEMA ====================

  public getDefaultSettings(): SaveV2Settings {
    return {
      lang: 'ru',
      soundMuted: false,
      musicMuted: false,
      cameraMode: 'chase',
    };
  }

  public createDefaultContainer(userId?: string): SaveContainerV2 {
    const def = getDefaultSave();
    const settings = this.getDefaultSettings();
    const now = Date.now();
    const uId = userId || this.getActiveUser().id;

    return {
      gameId: 'playgamefree-neon-drift',
      schemaVersion: 2,
      savedAt: now,
      userId: uId,
      payload: {
        garage: {
          selectedCar: def.selectedCar,
          unlockedCars: [...def.unlockedCars],
          carPaint: { ...def.carPaint },
          carVisuals: { ...def.carVisuals },
        },
        economy: {
          coins: def.coins,
          usdCount: def.usdCount,
          eurCount: def.eurCount,
          btcCount: def.btcCount,
        },
        upgrades: { ...def.upgrades },
        content: {
          selectedBiome: def.selectedBiome,
          selectedStage: def.selectedStage,
          claimedMissions: [...def.claimedMissions],
        },
        session: {
          bestDistance: 0,
          racesWon: 0,
          bestDriftScore: 0,
          totalJumps: 0,
          totalNearMisses: 0,
        },
        settings,
      },
      meta: {
        hasProgress: false,
        currentMode: 'garage',
        selectedCarId: def.selectedCar,
        coins: def.coins,
        totalRaces: 0,
        lastSavedReadable: new Date(now).toLocaleDateString(),
      },
    };
  }

  public isSaveValid(data: unknown): data is SaveContainerV2 {
    if (!data || typeof data !== 'object') return false;
    const item = data as any;
    if (item.gameId !== 'playgamefree-neon-drift' || item.schemaVersion !== 2) {
      return false;
    }
    if (!item.payload || typeof item.payload !== 'object') return false;
    if (!item.payload.garage || !item.payload.economy || !item.payload.upgrades) {
      return false;
    }
    if (typeof item.payload.economy.coins !== 'number') return false;
    return true;
  }

  private getUserStorageKey(userId?: string): string {
    const uId = userId || this.getActiveUser().id;
    if (uId === 'guest_pilot') return SAVE_STORAGE_KEY;
    return `${SAVE_STORAGE_KEY}__${uId}`;
  }

  // ==================== NAMED SAVE SLOTS ====================

  public getNamedSlots(userId?: string): NamedSaveSlot[] {
    const raw = this.adapter.getItem(SLOTS_STORAGE_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const filterUser = userId || this.getActiveUser().id;
      return parsed
        .filter((slot: NamedSaveSlot) => slot && slot.userId === filterUser)
        .sort((a, b) => b.savedAt - a.savedAt);
    } catch {
      return [];
    }
  }

  public getAllNamedSlots(): NamedSaveSlot[] {
    const raw = this.adapter.getItem(SLOTS_STORAGE_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  public saveNamedSlot(
    name: string,
    playerData: PlayerSaveData,
    checkpoint?: GameplayCheckpoint | null,
    settings?: Partial<SaveV2Settings>,
    mode: GameMode = 'garage',
    overwriteSlotId?: string
  ): NamedSaveSlot {
    const activeUser = this.getActiveUser();
    const now = Date.now();
    const carId = checkpoint ? checkpoint.carId : playerData.selectedCar;
    const spec = CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];

    const d = new Date(now);
    const dateFormatted = d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    const timeFormatted = d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    const cleanName =
      name.trim() ||
      (checkpoint
        ? `${mode.toUpperCase()} · ${checkpoint.distanceMeters}m (${timeFormatted})`
        : `Гараж · ${spec.name} (${timeFormatted})`);

    const slotId = overwriteSlotId || `slot_${now}_${Math.random().toString(36).substring(2, 7)}`;

    // Build standard SaveContainerV2
    const container: SaveContainerV2 = {
      gameId: 'playgamefree-neon-drift',
      schemaVersion: 2,
      savedAt: now,
      userId: activeUser.id,
      payload: {
        garage: {
          selectedCar: carId,
          unlockedCars: [...playerData.unlockedCars],
          carPaint: { ...playerData.carPaint },
          carVisuals: { ...playerData.carVisuals },
        },
        economy: {
          coins: playerData.coins + (checkpoint?.roadCoins || 0) + (checkpoint?.driftBonusCoins || 0),
          usdCount: playerData.usdCount + (checkpoint?.usdCollected || 0),
          eurCount: playerData.eurCount + (checkpoint?.eurCollected || 0),
          btcCount: playerData.btcCount + (checkpoint?.btcCollected || 0),
        },
        upgrades: { ...playerData.upgrades },
        content: {
          selectedBiome: checkpoint?.biome || playerData.selectedBiome,
          selectedStage: checkpoint?.stageLevel || playerData.selectedStage,
          claimedMissions: [...playerData.claimedMissions],
        },
        session: {
          bestDistance: Math.max(playerData.bestDistance, checkpoint?.distanceMeters || 0),
          racesWon: playerData.racesWon,
          bestDriftScore: Math.max(playerData.bestDriftScore, checkpoint?.driftScore || 0),
          totalJumps: playerData.totalJumps,
          totalNearMisses: playerData.totalNearMisses,
        },
        settings: {
          lang: settings?.lang || 'ru',
          soundMuted: settings?.soundMuted ?? false,
          musicMuted: settings?.musicMuted ?? false,
          cameraMode: settings?.cameraMode || 'chase',
        },
      },
      meta: {
        hasProgress: true,
        currentMode: mode,
        selectedCarId: carId,
        coins: playerData.coins,
        totalRaces: playerData.racesWon,
        lastSavedReadable: `${dateFormatted} ${timeFormatted}`,
      },
    };

    const newSlot: NamedSaveSlot = {
      id: slotId,
      name: cleanName,
      userId: activeUser.id,
      savedAt: now,
      preview: {
        mode,
        carId,
        carName: spec.name,
        coins: container.payload.economy.coins,
        distanceMeters: checkpoint?.distanceMeters || playerData.bestDistance || 0,
        racesWon: playerData.racesWon,
        dateFormatted,
        timeFormatted,
        hasCheckpoint: Boolean(checkpoint),
      },
      checkpoint: checkpoint || null,
      container,
    };

    const allSlots = this.getAllNamedSlots();
    const existingIdx = allSlots.findIndex((s) => s.id === slotId);
    if (existingIdx >= 0) {
      allSlots[existingIdx] = newSlot;
    } else {
      allSlots.unshift(newSlot);
    }

    // Keep up to 30 named slots maximum to prevent local storage quota bloat
    const trimmed = allSlots.slice(0, 30);
    this.adapter.setItem(SLOTS_STORAGE_KEY, JSON.stringify(trimmed));

    // Also sync to UnifiedSaveAdapter
    try {
      unifiedSaveAdapter.createSlot(cleanName, 'neon_drift', checkpoint);
    } catch {
      // ignore
    }

    // Also update the primary user container
    this.saveGame('named_slot_saved', playerData, settings, mode, true);

    return newSlot;
  }

  public loadNamedSlot(slotId: string): NamedSaveSlot | null {
    const allSlots = this.getAllNamedSlots();
    const slot = allSlots.find((s) => s.id === slotId);
    if (!slot) return null;

    try {
      unifiedSaveAdapter.loadSlot(slotId);
    } catch {
      // ignore
    }

    // Load container into memory cache and save as primary for active user
    this.memoryCache = slot.container;
    this.atomicCommit(slot.container, slot.userId);
    this.notify(slot.container, 'slot_loaded');
    return slot;
  }

  public deleteNamedSlot(slotId: string): boolean {
    const allSlots = this.getAllNamedSlots();
    const filtered = allSlots.filter((s) => s.id !== slotId);
    this.adapter.setItem(SLOTS_STORAGE_KEY, JSON.stringify(filtered));
    try {
      unifiedSaveAdapter.deleteSlot(slotId);
    } catch {
      // ignore
    }
    return true;
  }

  // ==================== STORAGE LIFECYCLE & MIGRATION ====================

  public migrateLegacy(legacyRaw: string): SaveContainerV2 | null {
    try {
      const parsed = JSON.parse(legacyRaw) as Partial<PlayerSaveData> & {
        upgrades?: Record<string, number>;
      };
      if (!parsed || typeof parsed !== 'object') return null;

      const def = getDefaultSave();
      const validCarIds = new Set(CAR_CATALOG.map((c) => c.id));
      const selCar =
        parsed.selectedCar && validCarIds.has(parsed.selectedCar)
          ? parsed.selectedCar
          : def.selectedCar;

      const mergedVisuals = { ...def.carVisuals };
      if (parsed.carVisuals) {
        for (const car of CAR_CATALOG) {
          if (parsed.carVisuals[car.id]) {
            mergedVisuals[car.id] = {
              ...def.carVisuals[car.id],
              ...parsed.carVisuals[car.id],
            };
          }
        }
      }
      if (parsed.carPaint) {
        for (const car of CAR_CATALOG) {
          if (parsed.carPaint[car.id]) {
            mergedVisuals[car.id].body =
              parsed.carPaint[car.id].body || mergedVisuals[car.id].body;
            mergedVisuals[car.id].neon =
              parsed.carPaint[car.id].neon || mergedVisuals[car.id].neon;
          }
        }
      }

      const rawUpg: Record<string, any> = (parsed.upgrades as any) || {};
      const clampLv = (v: any) =>
        typeof v === 'number' && !Number.isNaN(v)
          ? Math.max(1, Math.min(MAX_UPGRADE_LEVEL, Math.round(v)))
          : 1;

      const upgrades: UpgradeLevels = {
        magnet: clampLv(rawUpg.magnet ?? rawUpg.turbo),
        engine: clampLv(rawUpg.engine),
        transmission: clampLv(rawUpg.transmission ?? rawUpg.engine),
        suspension: clampLv(rawUpg.suspension ?? rawUpg.handling),
        nitro: clampLv(rawUpg.nitro),
        tires: clampLv(rawUpg.tires ?? rawUpg.handling),
        brakes: clampLv(rawUpg.brakes ?? rawUpg.handling),
        turbo: clampLv(rawUpg.turbo),
      };

      const coins = typeof parsed.coins === 'number' ? parsed.coins : def.coins;
      const racesWon = typeof parsed.racesWon === 'number' ? parsed.racesWon : 0;
      const bestDistance = typeof parsed.bestDistance === 'number' ? parsed.bestDistance : 0;
      const hasProgress = racesWon > 0 || bestDistance > 0 || coins !== 1500;

      const now = Date.now();
      const migrated: SaveContainerV2 = {
        gameId: 'playgamefree-neon-drift',
        schemaVersion: 2,
        savedAt: now,
        userId: this.getActiveUser().id,
        payload: {
          garage: {
            selectedCar: selCar,
            unlockedCars:
              Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
                ? parsed.unlockedCars.filter((id) => validCarIds.has(id))
                : [...def.unlockedCars],
            carPaint: { ...def.carPaint, ...(parsed.carPaint || {}) },
            carVisuals: mergedVisuals,
          },
          economy: {
            coins,
            usdCount: typeof parsed.usdCount === 'number' ? parsed.usdCount : def.usdCount,
            eurCount: typeof parsed.eurCount === 'number' ? parsed.eurCount : def.eurCount,
            btcCount: typeof parsed.btcCount === 'number' ? parsed.btcCount : def.btcCount,
          },
          upgrades,
          content: {
            selectedBiome: parsed.selectedBiome || def.selectedBiome,
            selectedStage:
              typeof parsed.selectedStage === 'number'
                ? Math.max(1, Math.min(5, Math.round(parsed.selectedStage)))
                : 1,
            claimedMissions: Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions : [],
          },
          session: {
            bestDistance,
            racesWon,
            bestDriftScore: typeof parsed.bestDriftScore === 'number' ? parsed.bestDriftScore : 0,
            totalJumps: typeof parsed.totalJumps === 'number' ? parsed.totalJumps : 0,
            totalNearMisses: typeof parsed.totalNearMisses === 'number' ? parsed.totalNearMisses : 0,
          },
          settings: this.getDefaultSettings(),
        },
        meta: {
          hasProgress,
          currentMode: 'garage',
          selectedCarId: selCar,
          coins,
          totalRaces: racesWon,
          lastSavedReadable: new Date(now).toLocaleDateString(),
        },
      };

      return migrated;
    } catch (err) {
      console.warn('[SaveManager] Failed migrating legacy data:', err);
      return null;
    }
  }

  public loadGame(userId?: string): SaveContainerV2 {
    const activeUserId = userId || this.getActiveUser().id;

    if (this.memoryCache && this.isSaveValid(this.memoryCache) && this.memoryCache.userId === activeUserId) {
      return this.memoryCache;
    }

    // 0. Sync with UnifiedSaveAdapter if guest
    if (activeUserId === 'guest_pilot') {
      try {
        const unified = unifiedSaveAdapter.loadUnifiedProfile();
        if (unified && unified.neonDriftState) {
          const c = unified.neonDriftState;
          const container: SaveContainerV2 = {
            gameId: 'playgamefree-neon-drift',
            schemaVersion: 2,
            savedAt: unified.updatedAt,
            userId: activeUserId,
            payload: {
              garage: {
                selectedCar: c.selectedCar,
                unlockedCars: [...c.unlockedCars],
                carPaint: { ...c.carPaint },
                carVisuals: { ...c.carVisuals },
              },
              economy: {
                coins: c.coins,
                usdCount: c.usdCount,
                eurCount: c.eurCount,
                btcCount: c.btcCount,
              },
              upgrades: { ...c.upgrades },
              content: {
                selectedBiome: c.selectedBiome,
                selectedStage: c.selectedStage,
                claimedMissions: [...c.claimedMissions],
              },
              session: {
                bestDistance: c.raceStats.bestDistance,
                racesWon: c.raceStats.racesWon,
                bestDriftScore: c.raceStats.bestDriftScore,
                totalJumps: c.raceStats.totalJumps,
                totalNearMisses: c.raceStats.totalNearMisses,
              },
              settings: {
                lang: unified.settings.lang,
                soundMuted: unified.settings.soundMuted,
                musicMuted: unified.settings.musicMuted,
                cameraMode: unified.settings.cameraModeCar || 'chase',
              },
            },
            meta: {
              hasProgress: true,
              currentMode: 'garage',
              selectedCarId: c.selectedCar,
              coins: c.coins,
              totalRaces: c.raceStats.racesWon,
              lastSavedReadable: new Date(unified.updatedAt).toLocaleDateString(),
            },
          };
          this.memoryCache = container;
          return container;
        }
      } catch {
        // fallback
      }
    }

    const key = this.getUserStorageKey(activeUserId);

    // 1. Try User Primary Key
    const primaryRaw = this.adapter.getItem(key);
    if (primaryRaw) {
      try {
        const parsed = JSON.parse(primaryRaw);
        if (this.isSaveValid(parsed)) {
          this.memoryCache = parsed;
          return parsed;
        }
      } catch (err) {
        console.warn('[SaveManager] Corrupt primary save detected:', err);
      }
    }

    // 2. Try Atomic Temporary Key recovery if primary was incomplete
    const tmpRaw = this.adapter.getItem(SAVE_TMP_KEY);
    if (tmpRaw) {
      try {
        const parsed = JSON.parse(tmpRaw);
        if (this.isSaveValid(parsed)) {
          this.adapter.setItem(key, tmpRaw);
          this.adapter.removeItem(SAVE_TMP_KEY);
          this.memoryCache = parsed;
          return parsed;
        }
      } catch {
        this.adapter.removeItem(SAVE_TMP_KEY);
      }
    }

    // 3. Try Legacy Migration if guest
    if (activeUserId === 'guest_pilot') {
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        const legRaw = this.adapter.getItem(legacyKey);
        if (legRaw) {
          const migrated = this.migrateLegacy(legRaw);
          if (migrated) {
            this.atomicCommit(migrated, activeUserId);
            this.memoryCache = migrated;
            return migrated;
          }
        }
      }
    }

    // 4. Fallback Default for this user
    const fresh = this.createDefaultContainer(activeUserId);
    this.memoryCache = fresh;
    return fresh;
  }

  public hasSavedGame(userId?: string): boolean {
    const activeUserId = userId || this.getActiveUser().id;
    const key = this.getUserStorageKey(activeUserId);
    const raw = this.adapter.getItem(key);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (this.isSaveValid(parsed)) {
          const s = parsed.payload.session;
          const eco = parsed.payload.economy;
          const upg = parsed.payload.upgrades;
          const isUpgChanged = Object.values(upg).some((v) => v > 1);
          return (
            parsed.meta?.hasProgress ||
            s.racesWon > 0 ||
            s.bestDistance > 0 ||
            eco.coins !== 1500 ||
            isUpgChanged ||
            parsed.payload.garage.unlockedCars.length > 2
          );
        }
      } catch {
        // ignore
      }
    }

    // Check named slots for this user
    const slots = this.getNamedSlots(activeUserId);
    if (slots.length > 0) return true;

    // Check legacy if guest
    if (activeUserId === 'guest_pilot') {
      for (const lk of LEGACY_STORAGE_KEYS) {
        if (this.adapter.getItem(lk)) return true;
      }
    }
    return false;
  }

  public getSaveInfo(userId?: string): SaveMetadataSummary {
    const container = this.loadGame(userId);
    const hasProgress = this.hasSavedGame(userId);
    const carId = container.payload.garage.selectedCar;
    const carSpec = CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];

    const d = new Date(container.savedAt);
    const dateStr = d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const timeStr = d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });

    return {
      exists: hasProgress,
      hasProgress,
      savedAt: container.savedAt,
      savedAtFormatted: `${dateStr} ${timeStr}`,
      selectedCarId: carId,
      selectedCarName: carSpec.name,
      coins: container.payload.economy.coins,
      usdCount: container.payload.economy.usdCount,
      eurCount: container.payload.economy.eurCount,
      btcCount: container.payload.economy.btcCount,
      racesWon: container.payload.session.racesWon,
      bestDriftScore: container.payload.session.bestDriftScore,
      bestDistance: container.payload.session.bestDistance,
      unlockedCarCount: container.payload.garage.unlockedCars.length,
      totalCarCount: CAR_CATALOG.length,
    };
  }

  private atomicCommit(container: SaveContainerV2, userId?: string): boolean {
    try {
      const serialized = JSON.stringify(container);
      const key = this.getUserStorageKey(userId || container.userId);

      // 1. Write tmp
      this.adapter.setItem(SAVE_TMP_KEY, serialized);

      // 2. Read back & verify integrity
      const verify = this.adapter.getItem(SAVE_TMP_KEY);
      if (!verify || verify.length !== serialized.length) {
        throw new Error('Integrity verification failed during tmp write');
      }

      // 3. Write primary key for user
      this.adapter.setItem(key, serialized);

      // 4. Delete tmp
      this.adapter.removeItem(SAVE_TMP_KEY);

      this.memoryCache = container;
      this.lastDiskWriteTime = Date.now();
      return true;
    } catch (err) {
      console.error('[SaveManager] Atomic commit failed:', err);
      return false;
    }
  }

  public saveGame(
    reason: string,
    playerData: PlayerSaveData,
    settings?: Partial<SaveV2Settings>,
    mode: GameMode = 'garage',
    immediate = false
  ): void {
    const activeUser = this.getActiveUser();
    const now = Date.now();
    const hasProgress =
      playerData.racesWon > 0 ||
      playerData.bestDistance > 0 ||
      playerData.coins !== 1500 ||
      Object.values(playerData.upgrades).some((v) => v > 1) ||
      playerData.unlockedCars.length > 2;

    const mergedSettings: SaveV2Settings = {
      lang: settings?.lang || this.memoryCache?.payload.settings.lang || 'ru',
      soundMuted:
        settings?.soundMuted ??
        this.memoryCache?.payload.settings.soundMuted ??
        false,
      musicMuted:
        settings?.musicMuted ??
        this.memoryCache?.payload.settings.musicMuted ??
        false,
      cameraMode:
        settings?.cameraMode ||
        this.memoryCache?.payload.settings.cameraMode ||
        'chase',
    };

    const container: SaveContainerV2 = {
      gameId: 'playgamefree-neon-drift',
      schemaVersion: 2,
      savedAt: now,
      userId: activeUser.id,
      payload: {
        garage: {
          selectedCar: playerData.selectedCar,
          unlockedCars: [...playerData.unlockedCars],
          carPaint: { ...playerData.carPaint },
          carVisuals: { ...playerData.carVisuals },
        },
        economy: {
          coins: playerData.coins,
          usdCount: playerData.usdCount,
          eurCount: playerData.eurCount,
          btcCount: playerData.btcCount,
        },
        upgrades: { ...playerData.upgrades },
        content: {
          selectedBiome: playerData.selectedBiome,
          selectedStage: playerData.selectedStage,
          claimedMissions: [...playerData.claimedMissions],
        },
        session: {
          bestDistance: playerData.bestDistance,
          racesWon: playerData.racesWon,
          bestDriftScore: playerData.bestDriftScore,
          totalJumps: playerData.totalJumps,
          totalNearMisses: playerData.totalNearMisses,
        },
        settings: mergedSettings,
      },
      meta: {
        hasProgress,
        currentMode: mode,
        selectedCarId: playerData.selectedCar,
        coins: playerData.coins,
        totalRaces: playerData.racesWon,
        lastSavedReadable: new Date(now).toLocaleTimeString(),
      },
    };

    this.memoryCache = container;
    this.notify(container, reason);

    // Sync to UnifiedSaveAdapter if guest
    if (activeUser.id === 'guest_pilot') {
      try {
        const unified = unifiedSaveAdapter.loadUnifiedProfile();
        unified.neonDriftState = {
          selectedCar: playerData.selectedCar,
          unlockedCars: [...playerData.unlockedCars],
          carPaint: { ...playerData.carPaint },
          carVisuals: { ...playerData.carVisuals },
          coins: playerData.coins,
          usdCount: playerData.usdCount,
          eurCount: playerData.eurCount,
          btcCount: playerData.btcCount,
          upgrades: { ...playerData.upgrades },
          raceStats: {
            bestDistance: playerData.bestDistance,
            racesWon: playerData.racesWon,
            bestDriftScore: playerData.bestDriftScore,
            totalJumps: playerData.totalJumps,
            totalNearMisses: playerData.totalNearMisses,
          },
          claimedMissions: [...playerData.claimedMissions],
          selectedBiome: playerData.selectedBiome,
          selectedStage: playerData.selectedStage,
          activeCheckpoint: null,
        };
        unified.settings.lang = mergedSettings.lang;
        unified.settings.soundMuted = mergedSettings.soundMuted;
        unified.settings.musicMuted = mergedSettings.musicMuted;
        unified.settings.cameraModeCar = mergedSettings.cameraMode;
        unifiedSaveAdapter.saveUnifiedProfile(`car_${reason}`, immediate);
      } catch {
        // ignore
      }
    }

    const performWrite = () => {
      this.atomicCommit(container, activeUser.id);
      try {
        cloudSaveAdapter.syncToCloud(container, reason, immediate);
      } catch (err) {
        console.warn('[SaveManager] cloudSaveAdapter.syncToCloud failed:', err);
      }
      if (this.pendingTimeout) {
        clearTimeout(this.pendingTimeout);
        this.pendingTimeout = null;
      }
    };

    if (immediate || now - this.lastDiskWriteTime > 4000) {
      performWrite();
    } else {
      if (this.pendingTimeout) clearTimeout(this.pendingTimeout);
      this.pendingTimeout = setTimeout(performWrite, 1200);
    }
  }

  public flush(): void {
    if (this.pendingTimeout && this.memoryCache) {
      clearTimeout(this.pendingTimeout);
      this.pendingTimeout = null;
      this.atomicCommit(this.memoryCache);
      try {
        cloudSaveAdapter.syncToCloud(this.memoryCache, 'flush_unload', true);
      } catch {
        // ignore
      }
    }
    try {
      unifiedSaveAdapter.flush();
      cloudSaveAdapter.flush();
    } catch {
      // ignore
    }
  }

  public deleteSavedGame(userId?: string): boolean {
    const activeUserId = userId || this.getActiveUser().id;
    try {
      const key = this.getUserStorageKey(activeUserId);
      this.adapter.removeItem(key);
      this.adapter.removeItem(SAVE_TMP_KEY);

      // Remove named slots belonging to this user
      const allSlots = this.getAllNamedSlots();
      const filtered = allSlots.filter((s) => s.userId !== activeUserId);
      this.adapter.setItem(SLOTS_STORAGE_KEY, JSON.stringify(filtered));

      if (activeUserId === 'guest_pilot') {
        for (const k of LEGACY_STORAGE_KEYS) {
          this.adapter.removeItem(k);
        }
      }
      this.memoryCache = null;
      return true;
    } catch {
      return false;
    }
  }

  public startNewGame(userId?: string): SaveContainerV2 {
    const activeUserId = userId || this.getActiveUser().id;
    const key = this.getUserStorageKey(activeUserId);
    this.adapter.removeItem(key);

    const fresh = this.createDefaultContainer(activeUserId);
    this.atomicCommit(fresh, activeUserId);
    this.memoryCache = fresh;
    this.notify(fresh, 'new_game_reset');
    return fresh;
  }

  public migrateSave(legacyData: unknown): SaveContainerV2 | null {
    if (typeof legacyData === 'string') {
      return this.migrateLegacy(legacyData);
    }
    if (legacyData && typeof legacyData === 'object') {
      return this.migrateLegacy(JSON.stringify(legacyData));
    }
    return null;
  }

  public exportSave(userId?: string): string {
    const container = this.loadGame(userId);
    return JSON.stringify(container, null, 2);
  }

  public importSave(data: string | unknown, userId?: string): SaveContainerV2 | null {
    try {
      const parsed = typeof data === 'string' ? JSON.parse(data) : data;
      if (this.isSaveValid(parsed)) {
        this.atomicCommit(parsed, userId);
        this.memoryCache = parsed;
        this.notify(parsed, 'import');
        return parsed;
      }
      const migrated = this.migrateSave(parsed);
      if (migrated) {
        this.atomicCommit(migrated, userId);
        this.memoryCache = migrated;
        this.notify(migrated, 'import_migrated');
        return migrated;
      }
      return null;
    } catch (err) {
      console.warn('[SaveManager] Failed to import save data:', err);
      return null;
    }
  }

  public toPlayerSaveData(container: SaveContainerV2): PlayerSaveData {
    const p = container.payload;
    const def = getDefaultSave();
    const validCarIds = new Set(CAR_CATALOG.map((c) => c.id));
    const savedUnlocked = Array.isArray(p.garage.unlockedCars)
      ? p.garage.unlockedCars.filter((id) => validCarIds.has(id))
      : [];
    const unlockedCars = Array.from(
      new Set([...def.unlockedCars, ...savedUnlocked])
    );

    const alreadySynced =
      this.adapter.getItem(NIGHT_MOTO_VISUAL_SYNC_KEY) === '1';

    const mergedVisuals = { ...def.carVisuals };
    if (alreadySynced && p.garage.carVisuals) {
      for (const car of CAR_CATALOG) {
        if (p.garage.carVisuals[car.id]) {
          mergedVisuals[car.id] = {
            ...def.carVisuals[car.id],
            ...p.garage.carVisuals[car.id],
          };
        }
      }
    }
    if (!alreadySynced) {
      p.garage.carVisuals = mergedVisuals;
      p.garage.carPaint = { ...def.carPaint };
      this.atomicCommit(container, container.userId);
      this.adapter.setItem(NIGHT_MOTO_VISUAL_SYNC_KEY, '1');
    }

    return {
      coins: p.economy.coins,
      usdCount: p.economy.usdCount,
      eurCount: p.economy.eurCount,
      btcCount: p.economy.btcCount,
      selectedCar: validCarIds.has(p.garage.selectedCar)
        ? p.garage.selectedCar
        : def.selectedCar,
      selectedBiome: p.content.selectedBiome,
      selectedStage: p.content.selectedStage,
      unlockedCars,
      carPaint: alreadySynced
        ? { ...def.carPaint, ...(p.garage.carPaint || {}) }
        : { ...def.carPaint },
      carVisuals: mergedVisuals,
      upgrades: { ...p.upgrades },
      bestDistance: p.session.bestDistance,
      racesWon: p.session.racesWon,
      bestDriftScore: p.session.bestDriftScore,
      totalJumps: p.session.totalJumps,
      totalNearMisses: p.session.totalNearMisses,
      claimedMissions: [...p.content.claimedMissions],
    };
  }
}

export const saveManager = new SaveManager();
