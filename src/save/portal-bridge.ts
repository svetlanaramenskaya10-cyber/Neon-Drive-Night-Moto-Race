import { saveManager, SaveContainerV2, SaveMetadataSummary } from './save-manager';
import { unifiedSaveAdapter, UnifiedSaveProfileV3 } from './unifiedSaveAdapter';
import { cloudSaveAdapter } from './cloudSaveAdapter';
import {
  saveManager as motoSaveManager,
  SaveProfileV2,
} from '../midnightRider/save/saveManager';

export const PLAYGAMEFREE_ORIGIN = 'https://playgamefree.app';
export const PLAYGAMEFREE_GAME_ID = 'playgamefree-neon-drift';
export const MAX_SAVE_PAYLOAD_BYTES = 150 * 1024; // 150 KB strict portal limit

export type PortalInboundAction =
  | 'PLAYGAMEFREE_LOAD_SAVE'
  | 'PLAYGAMEFREE_SAVE_ACK'
  | 'PLAYGAMEFREE_CHECK_SAVE'
  | 'PLAYGAMEFREE_CONTINUE'
  | 'PLAYGAMEFREE_NEW_GAME'
  | 'PLAYGAMEFREE_SAVE'
  | 'PLAYGAMEFREE_PAUSE';

export interface PortalMessageEventData {
  type: string;
  gameId?: string;
  save?: any;
  ok?: boolean;
  updatedAt?: number;
  error?: string;
  source?: string;
  payload?: any;
}

export interface PortalBridgeHandlers {
  onContinue?: () => void;
  onNewGame?: () => void;
  onPause?: () => void;
  onSaveRequested?: () => void;
  onMotoSaveLoaded?: (profile: SaveProfileV2) => void;
  onCarSaveLoaded?: (container: SaveContainerV2) => void;
}

/**
 * Checks whether the game is running embedded inside https://playgamefree.app.
 * Returns false when opened standalone (window === window.parent) or on third-party portals (e.g. CrazyGames).
 */
export function isPlayGameFreeEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (!window.parent || window.parent === window) {
      return false;
    }

    const ancestorOrigins = (window.location as unknown as { ancestorOrigins?: ArrayLike<string> })
      ?.ancestorOrigins;
    if (ancestorOrigins && ancestorOrigins.length > 0) {
      return ancestorOrigins[0] === PLAYGAMEFREE_ORIGIN;
    }

    if (typeof document !== 'undefined' && document.referrer) {
      try {
        return new URL(document.referrer).origin === PLAYGAMEFREE_ORIGIN;
      } catch {
        return false;
      }
    }

    return false;
  } catch {
    return false;
  }
}

function measureUtf8Bytes(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 2;
}

export interface PortalSaveContainer {
  gameId: typeof PLAYGAMEFREE_GAME_ID;
  schemaVersion: 3;
  userId: string;
  createdAt: number;
  savedAt: number;
  updatedAt: number;
  lastSaveReason: string;
  gameVersion: string;
  activeMode: 'neon_drift' | 'night_moto';
  payload: SaveContainerV2['payload'];
  meta: SaveContainerV2['meta'];
  nightMotoRaceState: UnifiedSaveProfileV3['nightMotoRaceState'];
  settings: UnifiedSaveProfileV3['settings'];
  motoSlots: ReturnType<typeof motoSaveManager.listSlots>;
  slots: UnifiedSaveProfileV3['slots'];
}

class PortalBridge {
  private handlers: PortalBridgeHandlers = {};
  private initialized = false;
  private readySent = false;
  private portalConfirmedByInbound = false;
  private suppressOutbound = false;
  private unsubMoto: (() => void) | null = null;
  private unsubCar: (() => void) | null = null;

  public isPortalActive(): boolean {
    if (typeof window === 'undefined') return false;
    if (!window.parent || window.parent === window) return false;
    return this.portalConfirmedByInbound || isPlayGameFreeEnvironment();
  }

  public init(handlers: PortalBridgeHandlers = {}) {
    this.handlers = { ...this.handlers, ...handlers };
    if (this.initialized) return;
    this.initialized = true;

    if (typeof window === 'undefined') return;
    if (!window.parent || window.parent === window) {
      // Standalone mode: bridge remains completely inactive
      return;
    }

    window.addEventListener('message', this.handleWindowMessage);

    // Subscribe to Night Moto Race SaveManager events (lastSaveReason)
    this.unsubMoto = motoSaveManager.onSaveNotify(({ reason }) => {
      if (this.suppressOutbound) return;
      if (
        reason === 'initial_profile' ||
        reason === 'initial_creation' ||
        reason === 'continue_game' ||
        reason === 'cloud_save_loaded'
      ) {
        return;
      }
      this.sendSaveData(reason);
    });

    // Subscribe to Neon Drift SaveManager events
    this.unsubCar = saveManager.subscribe((_container, reason) => {
      if (this.suppressOutbound) return;
      if (
        reason === 'initial_profile' ||
        reason === 'initial_creation' ||
        reason === 'cloud_save_loaded' ||
        reason === 'import'
      ) {
        return;
      }
      this.sendSaveData(reason);
    });

    if (this.isPortalActive()) {
      cloudSaveAdapter.init();
    }
  }

  public setHandlers(handlers: PortalBridgeHandlers) {
    this.handlers = { ...this.handlers, ...handlers };
  }

  public resetForTests(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('message', this.handleWindowMessage);
    }
    if (this.unsubMoto) {
      this.unsubMoto();
      this.unsubMoto = null;
    }
    if (this.unsubCar) {
      this.unsubCar();
      this.unsubCar = null;
    }
    this.handlers = {};
    this.initialized = false;
    this.readySent = false;
    this.portalConfirmedByInbound = false;
    this.suppressOutbound = false;
  }

  /**
   * Builds a unified SaveContainer strictly under MAX_SAVE_PAYLOAD_BYTES (150 KB).
   */
  public buildBoundedSaveContainer(reasonOverride?: string): PortalSaveContainer {
    const unified = unifiedSaveAdapter.loadUnifiedProfile();
    const carContainer = saveManager.loadGame();
    const motoProfile = motoSaveManager.load();

    const updatedAt = Math.max(
      unified.updatedAt || 0,
      motoProfile.savedAt || 0,
      carContainer.savedAt || 0,
      Date.now()
    );

    const container: PortalSaveContainer = {
      gameId: PLAYGAMEFREE_GAME_ID,
      schemaVersion: 3,
      userId: carContainer.userId || unified.localUserId || 'guest_pilot',
      createdAt: unified.createdAt || updatedAt,
      savedAt: updatedAt,
      updatedAt,
      lastSaveReason:
        reasonOverride ||
        motoProfile.lastSaveReason ||
        unified.lastSaveReason ||
        'state_update',
      gameVersion: unified.gameVersion || '3.0.0',
      activeMode: unified.activeMode || 'night_moto',
      payload: carContainer.payload,
      meta: carContainer.meta,
      nightMotoRaceState: {
        ...unified.nightMotoRaceState,
        selectedBike: motoProfile.selectedBike,
        tuningCredits: motoProfile.tuningCredits,
        bikeFuelLiters: motoProfile.bikeFuelLiters,
        marshrutkaFuelLiters: motoProfile.marshrutkaFuelLiters,
        taxiFuelLiters: motoProfile.taxiFuelLiters,
        totalFuelSpentUsd: motoProfile.totalFuelSpentUsd,
        totalRoadsideSpentUsd: motoProfile.totalRoadsideSpentUsd,
        bikePaints: { ...motoProfile.bikePaints },
        ownedTires: [...motoProfile.ownedTires],
        equippedTire: motoProfile.equippedTire,
        ownedShowroomCars: [...motoProfile.ownedShowroomCars],
        upgradeLevels: { ...motoProfile.upgradeLevels },
        cameraMode: motoProfile.settings.cameraMode,
        dashboardStyle: motoProfile.settings.dashboardStyle,
        weatherPreset: motoProfile.settings.weatherPreset,
        gearboxMode: motoProfile.settings.transmissionMode,
        stats: {
          bestDistance: motoProfile.bestDistance,
          totalNearMisses: motoProfile.totalNearMisses,
        },
        leaderboard: motoProfile.leaderboard.slice(0, 5),
        missionState: JSON.parse(JSON.stringify(motoProfile.missionState)),
        professionState: {
          currentProfession:
            motoProfile.careerState?.activeTaxiOrder
              ? 'taxi_driver'
              : motoProfile.careerState?.activeTransitShift
                ? motoProfile.careerState.activeTransitShift.professionId
                : motoProfile.pizzaState?.activeOrder ||
                    motoProfile.pizzaState?.deliveryAgency?.unlocked
                  ? 'pizza_delivery'
                  : unified.nightMotoRaceState.professionState?.currentProfession || null,
          reputation: {
            ...(unified.nightMotoRaceState.professionState?.reputation || {}),
            pizza_delivery: motoProfile.pizzaState?.reputation || 0,
            marshrutka_driver:
              motoProfile.careerState?.reputation?.byProfession?.marshrutka_driver ?? 0,
            taxi_driver:
              motoProfile.careerState?.reputation?.byProfession?.taxi_driver ?? 0,
          },
          pizzaDelivery: JSON.parse(JSON.stringify(motoProfile.pizzaState)),
          careerData: motoProfile.careerState
            ? JSON.parse(JSON.stringify(motoProfile.careerState))
            : unified.nightMotoRaceState.professionState?.careerData,
        },
      },
      settings: {
        ...unified.settings,
        soundMuted: !motoProfile.settings.soundEnabled,
        musicMuted: !motoProfile.settings.musicEnabled,
      },
      motoSlots: motoSaveManager.listSlots(),
      slots: unified.slots,
    };

    const envelope = {
      type: 'PLAYGAMEFREE_SAVE_DATA',
      gameId: PLAYGAMEFREE_GAME_ID,
      save: container,
    };

    if (measureUtf8Bytes(JSON.stringify(envelope)) <= MAX_SAVE_PAYLOAD_BYTES) {
      return container;
    }

    // Step 1 compaction: keep up to 3 most recent slots
    container.motoSlots = container.motoSlots.slice(0, 3);
    container.slots = container.slots.slice(0, 3);
    if (measureUtf8Bytes(JSON.stringify(envelope)) <= MAX_SAVE_PAYLOAD_BYTES) {
      return container;
    }

    // Step 2 compaction: drop slot history arrays, retain 100% of active progress
    container.motoSlots = [];
    container.slots = [];
    if (measureUtf8Bytes(JSON.stringify(envelope)) <= MAX_SAVE_PAYLOAD_BYTES) {
      return container;
    }

    // Step 2b compaction: trim historical mission snapshots in careerData while keeping active shifts, stats & XP intact
    const cd = container.nightMotoRaceState.professionState?.careerData;
    if (cd) {
      if (Array.isArray(cd.history)) {
        cd.history = cd.history.slice(0, 10).map((item) => ({
          ...item,
          jobSnapshot: undefined,
        }));
      }
      if (Array.isArray(cd.claimedMissionIds)) {
        cd.claimedMissionIds = cd.claimedMissionIds.slice(-24);
      }
    }
    if (measureUtf8Bytes(JSON.stringify(envelope)) <= MAX_SAVE_PAYLOAD_BYTES) {
      return container;
    }

    // Step 3 compaction: trim leaderboard and visual map extras if still over limit
    container.nightMotoRaceState.leaderboard = container.nightMotoRaceState.leaderboard.slice(0, 3);
    container.payload = {
      ...container.payload,
      garage: {
        ...container.payload.garage,
        carVisuals: {} as SaveContainerV2['payload']['garage']['carVisuals'],
      },
    };
    return container;
  }

  /**
   * Sends PLAYGAMEFREE_SAVE_DATA strictly to https://playgamefree.app.
   */
  public sendSaveData(reason?: string): boolean {
    if (!this.isPortalActive()) return false;
    try {
      const currentSaveContainer = this.buildBoundedSaveContainer(reason);
      const message = {
        type: 'PLAYGAMEFREE_SAVE_DATA',
        gameId: PLAYGAMEFREE_GAME_ID,
        save: currentSaveContainer,
      };
      const serialized = JSON.stringify(message);
      if (measureUtf8Bytes(serialized) > MAX_SAVE_PAYLOAD_BYTES) {
        return false;
      }

      cloudSaveAdapter.setSyncState('saving', 'Сохранение в облако PlayGameFree...');
      window.parent.postMessage(message, PLAYGAMEFREE_ORIGIN);
      return true;
    } catch {
      return false;
    }
  }

  private handleWindowMessage = (event: MessageEvent) => {
    if (typeof window === 'undefined') return;
    if (!window.parent || window.parent === window) return;

    // Strict origin & source validation per SAVE_CONTRACT.md
    if (event.origin !== PLAYGAMEFREE_ORIGIN) return;
    if (event.source !== window.parent) return;

    const data = event.data as PortalMessageEventData;
    if (!data || typeof data !== 'object' || typeof data.type !== 'string') {
      return;
    }

    this.portalConfirmedByInbound = true;

    switch (data.type) {
      case 'PLAYGAMEFREE_LOAD_SAVE': {
        this.handleInboundCloudSave(data.save || data.payload?.save || data.payload?.container);
        break;
      }
      case 'PLAYGAMEFREE_SAVE_ACK': {
        const ok = data.ok === true || data.payload?.success === true || data.payload?.ok === true;
        if (ok) {
          cloudSaveAdapter.markPortalSynced(data.updatedAt || Date.now());
        } else {
          cloudSaveAdapter.handleCloudSaveAck({
            success: false,
            error: data.error || data.payload?.error || 'Portal ACK returned ok: false',
          });
        }
        break;
      }
      case 'PLAYGAMEFREE_AUTH_SESSION': {
        if (data.payload) {
          cloudSaveAdapter.handleAuthSession(data.payload);
          const incomingSave = data.payload.cloudSave || data.payload.unifiedProfile;
          if (incomingSave) {
            this.handleInboundCloudSave(incomingSave, data.payload.userId);
          }
        }
        break;
      }
      case 'PLAYGAMEFREE_CLOUD_SAVE_ACK': {
        if (data.payload) {
          cloudSaveAdapter.handleCloudSaveAck(data.payload);
        }
        break;
      }
      case 'PLAYGAMEFREE_CONFLICT_ACTION': {
        if (data.payload) {
          cloudSaveAdapter.handleConflict(data.payload);
          if (data.payload.action === 'use_cloud') {
            const incomingSave = data.payload.cloudSave || data.payload.unifiedProfile;
            if (incomingSave) {
              this.handleInboundCloudSave(incomingSave, data.payload.userId, true);
            }
          }
        }
        break;
      }
      case 'PLAYGAMEFREE_LOAD_CLOUD_SAVE': {
        const incomingSave =
          data.payload?.unifiedProfile || data.payload?.container || data.save;
        if (incomingSave) {
          this.handleInboundCloudSave(incomingSave, data.payload?.userId);
        }
        break;
      }
      case 'PLAYGAMEFREE_CHECK_SAVE': {
        const info = saveManager.getSaveInfo();
        this.sendToParent('PLAYGAMEFREE_SAVE_STATUS', {
          exists: info.exists,
          hasProgress: info.hasProgress,
          summary: info,
        });
        break;
      }
      case 'PLAYGAMEFREE_CONTINUE': {
        if (this.handlers.onContinue) {
          this.handlers.onContinue();
        }
        break;
      }
      case 'PLAYGAMEFREE_NEW_GAME': {
        if (this.handlers.onNewGame) {
          this.handlers.onNewGame();
        }
        break;
      }
      case 'PLAYGAMEFREE_SAVE': {
        if (this.handlers.onSaveRequested) {
          this.handlers.onSaveRequested();
        } else {
          motoSaveManager.flush('portal_save_requested');
          saveManager.flush();
        }
        this.sendSaveData('portal_save_requested');
        break;
      }
      case 'PLAYGAMEFREE_PAUSE': {
        if (this.handlers.onPause) {
          this.handlers.onPause();
        }
        break;
      }
    }
  };

  /**
   * Applies incoming cloud save seamlessly without page reload if non-empty and fresher than local progress.
   */
  public handleInboundCloudSave(
    incomingSave: any,
    userIdOverride?: string,
    forceApply = false
  ): boolean {
    if (!incomingSave || typeof incomingSave !== 'object' || Array.isArray(incomingSave)) {
      return false;
    }
    if (Object.keys(incomingSave).length === 0) {
      return false;
    }

    const incomingUpdatedAt = Number(
      incomingSave.updatedAt ??
        incomingSave.savedAt ??
        incomingSave.profile?.savedAt ??
        0
    );

    const hasMotoProgress = motoSaveManager.hasSavedGame();
    const hasCarProgress = saveManager.getSaveInfo().hasProgress;
    const hasLocalProgress = hasMotoProgress || hasCarProgress;

    const localUpdatedAt = hasLocalProgress
      ? Math.max(
          motoSaveManager.load().savedAt || 0,
          saveManager.loadGame().savedAt || 0,
          unifiedSaveAdapter.loadUnifiedProfile().updatedAt || 0
        )
      : 0;

    if (!forceApply && !(incomingUpdatedAt > localUpdatedAt)) {
      return false;
    }

    this.suppressOutbound = true;
    try {
      // 1. Apply Unified v3 fields if present
      if (incomingSave.schemaVersion === 3 && incomingSave.nightMotoRaceState) {
        const unified = unifiedSaveAdapter.loadUnifiedProfile();
        if (incomingSave.neonDriftState) {
          unified.neonDriftState = {
            ...unified.neonDriftState,
            ...incomingSave.neonDriftState,
          };
        }
        if (incomingSave.settings) {
          unified.settings = {
            ...unified.settings,
            ...incomingSave.settings,
          };
        }
        if (Array.isArray(incomingSave.slots)) {
          unified.slots = incomingSave.slots;
        }
        unified.updatedAt = incomingUpdatedAt || Date.now();
        unifiedSaveAdapter.saveUnifiedProfile('cloud_save_loaded', true);
      }

      // 2. Apply Neon Drift SaveContainerV2 if payload exists
      if (incomingSave.payload && typeof incomingSave.payload === 'object') {
        const importedCar = saveManager.importSave(
          {
            gameId: 'playgamefree-neon-drift',
            schemaVersion: 2,
            savedAt: incomingUpdatedAt || Date.now(),
            userId: userIdOverride || incomingSave.userId || 'guest_pilot',
            payload: incomingSave.payload,
            meta: incomingSave.meta || {
              hasProgress: true,
              currentMode: incomingSave.activeMode || 'garage',
              selectedCarId: incomingSave.payload?.garage?.selectedCar || 'lada_cyber',
              coins: incomingSave.payload?.economy?.coins || 0,
              totalRaces: incomingSave.payload?.session?.racesWon || 0,
              lastSavedReadable: new Date(incomingUpdatedAt || Date.now()).toLocaleTimeString(),
            },
          },
          userIdOverride || incomingSave.userId
        );
        if (importedCar && this.handlers.onCarSaveLoaded) {
          this.handlers.onCarSaveLoaded(importedCar);
        }
      }

      // 3. Apply Night Moto Race state seamlessly using G4 mechanisms
      const rawMotoSource =
        incomingSave.nightMotoRaceState ||
        incomingSave.profile ||
        (incomingSave.selectedBike || incomingSave.bikePaints || incomingSave.tuningCredits !== undefined
          ? incomingSave
          : null);

      if (rawMotoSource) {
        const mergedMotoRaw = {
          ...rawMotoSource,
          settings: {
            ...(rawMotoSource.settings || {}),
            soundEnabled:
              rawMotoSource.settings?.soundEnabled ??
              (typeof incomingSave.settings?.soundMuted === 'boolean'
                ? !incomingSave.settings.soundMuted
                : true),
            musicEnabled:
              rawMotoSource.settings?.musicEnabled ??
              (typeof incomingSave.settings?.musicMuted === 'boolean'
                ? !incomingSave.settings.musicMuted
                : true),
            cameraMode: rawMotoSource.cameraMode ?? rawMotoSource.settings?.cameraMode,
            dashboardStyle:
              rawMotoSource.dashboardStyle ?? rawMotoSource.settings?.dashboardStyle,
            weatherPreset: rawMotoSource.weatherPreset ?? rawMotoSource.settings?.weatherPreset,
            transmissionMode:
              rawMotoSource.gearboxMode ?? rawMotoSource.settings?.transmissionMode,
          },
        };
        const appliedMoto = motoSaveManager.applyExternalCloudProfile(
          mergedMotoRaw,
          incomingUpdatedAt || Date.now(),
          'cloud_save_loaded',
          Array.isArray(incomingSave.motoSlots) ? incomingSave.motoSlots : undefined
        );
        if (appliedMoto && this.handlers.onMotoSaveLoaded) {
          this.handlers.onMotoSaveLoaded(appliedMoto);
        }
      }

      cloudSaveAdapter.markPortalSynced(
        incomingUpdatedAt || Date.now(),
        'Облако: Прогресс загружен'
      );
      return true;
    } finally {
      this.suppressOutbound = false;
    }
  }

  public sendToParent(type: string, payload: Record<string, any> = {}) {
    if (!this.isPortalActive()) return;
    try {
      const msg = {
        source: PLAYGAMEFREE_GAME_ID,
        gameId: PLAYGAMEFREE_GAME_ID,
        type,
        payload,
        timestamp: Date.now(),
      };
      window.parent.postMessage(msg, PLAYGAMEFREE_ORIGIN);
    } catch {
      // Never leak console errors in sandboxed/cross-origin environments
    }
  }

  public notifyGameReady() {
    if (!this.isPortalActive()) return;
    if (this.readySent) return;
    this.readySent = true;
    try {
      window.parent.postMessage(
        {
          type: 'PLAYGAMEFREE_GAME_READY',
          gameId: PLAYGAMEFREE_GAME_ID,
        },
        PLAYGAMEFREE_ORIGIN
      );
    } catch {
      // ignore
    }
  }

  public notifyGameStarted(mode: string, carId: string) {
    this.sendToParent('PLAYGAMEFREE_GAME_STARTED', {
      mode,
      carId,
    });
  }

  public notifyGameCompleted(stats: {
    distance: number;
    coinsEarned: number;
    score: number;
    rivalsDefeated?: number;
  }) {
    this.sendToParent('PLAYGAMEFREE_GAME_COMPLETED', {
      stats,
      savedAt: Date.now(),
    });
  }

  public notifySaveStatus(summary: SaveMetadataSummary) {
    this.sendToParent('PLAYGAMEFREE_SAVE_STATUS', {
      exists: summary.exists,
      hasProgress: summary.hasProgress,
      summary,
    });
  }
}

export const portalBridge = new PortalBridge();
