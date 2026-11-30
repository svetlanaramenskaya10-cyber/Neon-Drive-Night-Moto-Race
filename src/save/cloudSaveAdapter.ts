/**
 * CloudSaveAdapter for PlayGameFree Portal Integration
 * Implements bidirectional postMessage synchronization between the game iframe
 * and the parent portal (playgamefree.app).
 * 
 * Supports explicit sync states:
 * - 'loading': Fetching or restoring cloud save container
 * - 'saving': Emitting PUT payload to parent portal
 * - 'saved': Cloud mirror verified and acknowledged
 * - 'offline': No parent portal response / standalone play (guest fallback)
 * - 'conflict': Concurrent version divergence detected by portal
 * - 'error': Communication or validation failure (safe local save preserved)
 */

import { SaveContainerV2 } from './save-manager';
import { unifiedSaveAdapter } from './unifiedSaveAdapter';

export type CloudSyncState =
  | 'loading'
  | 'saving'
  | 'saved'
  | 'offline'
  | 'conflict'
  | 'error';

export interface CloudSessionInfo {
  userId: string;
  saveId: string;
  displayName: string;
  provider: 'guest' | 'playgamefree' | 'google';
  isAuthenticated: boolean;
  isPortalConnected: boolean;
  lastSavedAt: number | null;
  syncState: CloudSyncState;
  statusMessage: string;
  errorMessage?: string | null;
}

export type CloudSessionListener = (session: CloudSessionInfo) => void;

class CloudSaveAdapter {
  private session: CloudSessionInfo = {
    userId: 'guest_pilot',
    saveId: 'local_slot_default',
    displayName: 'Локальный пилот',
    provider: 'guest',
    isAuthenticated: false,
    isPortalConnected: false,
    lastSavedAt: null,
    syncState: 'offline',
    statusMessage: 'Локальный гость · Без облачной синхронизации',
    errorMessage: null,
  };

  private listeners: Set<CloudSessionListener> = new Set();
  private authTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private saveDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingContainer: SaveContainerV2 | null = null;
  private pendingReason = 'state_update';

  constructor() {
    // Initial state is offline until portal hand-shake succeeds
  }

  public init(): void {
    if (typeof window === 'undefined') return;

    import('./portal-bridge')
      .then(({ portalBridge, isPlayGameFreeEnvironment }) => {
        if (isPlayGameFreeEnvironment()) {
          this.setSyncState('loading', 'Подключение к порталу PlayGameFree...');
          portalBridge.sendToParent('PLAYGAMEFREE_AUTH_CHECK', {
            appVersion: '3.0.0',
            gameId: 'playgamefree-neon-drift',
            timestamp: Date.now(),
          });

          if (this.authTimeoutTimer) clearTimeout(this.authTimeoutTimer);
          this.authTimeoutTimer = setTimeout(() => {
            if (!this.session.isPortalConnected) {
              this.setSyncState(
                'offline',
                'Локальный гость · Портал не обнаружен'
              );
            }
          }, 2500);
        } else {
          this.setSyncState('offline', 'Автономный режим · Сохранение в браузере');
        }
      })
      .catch(() => {
        this.setSyncState('offline', 'Автономный режим · Сохранение в браузере');
      });
  }

  public resetForTests(): void {
    if (this.authTimeoutTimer) {
      clearTimeout(this.authTimeoutTimer);
      this.authTimeoutTimer = null;
    }
    if (this.saveDebounceTimer) {
      clearTimeout(this.saveDebounceTimer);
      this.saveDebounceTimer = null;
    }
    this.pendingContainer = null;
    this.session = {
      userId: 'guest_pilot',
      saveId: 'local_slot_default',
      displayName: 'Локальный пилот',
      provider: 'guest',
      isAuthenticated: false,
      isPortalConnected: false,
      lastSavedAt: null,
      syncState: 'offline',
      statusMessage: 'Локальный гость · Без облачной синхронизации',
      errorMessage: null,
    };
    this.notify();
  }

  public markPortalSynced(updatedAt?: number, message?: string): void {
    if (this.authTimeoutTimer) {
      clearTimeout(this.authTimeoutTimer);
      this.authTimeoutTimer = null;
    }
    this.session.isPortalConnected = true;
    this.session.lastSavedAt = updatedAt || Date.now();
    this.session.errorMessage = null;
    const timeStr = new Date(this.session.lastSavedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    this.setSyncState(
      'saved',
      message || `Облако PlayGameFree: Синхронизировано (${timeStr})`,
      null
    );
  }

  public subscribe(listener: CloudSessionListener): () => void {
    this.listeners.add(listener);
    listener(this.getSession());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSession(): CloudSessionInfo {
    return { ...this.session };
  }

  private notify(): void {
    const info = this.getSession();
    for (const listener of this.listeners) {
      try {
        listener(info);
      } catch (err) {
        console.warn('[CloudSaveAdapter] Listener error:', err);
      }
    }
  }

  public setSyncState(
    state: CloudSyncState,
    message: string,
    error?: string | null
  ): void {
    this.session.syncState = state;
    this.session.statusMessage = message;
    if (error !== undefined) {
      this.session.errorMessage = error;
    }
    this.notify();
  }

  // ==================== INBOUND PORTAL EVENTS ====================

  /**
   * Called when parent portal sends authenticated user profile & save metadata
   */
  public handleAuthSession(payload: {
    userId: string;
    saveId?: string;
    displayName?: string;
    provider?: string;
    cloudSave?: SaveContainerV2 | null;
  }): void {
    if (this.authTimeoutTimer) {
      clearTimeout(this.authTimeoutTimer);
      this.authTimeoutTimer = null;
    }

    const cleanUserId = payload.userId ? payload.userId.trim() : 'guest_pilot';
    const isAuth = cleanUserId !== 'guest_pilot' && cleanUserId.length > 0;

    this.session.userId = cleanUserId;
    this.session.saveId = payload.saveId || `cloud_save_${cleanUserId}`;
    this.session.displayName =
      payload.displayName || (isAuth ? cleanUserId.split('@')[0] : 'Локальный пилот');
    this.session.provider = isAuth ? 'playgamefree' : 'guest';
    this.session.isAuthenticated = isAuth;
    this.session.isPortalConnected = true;
    this.session.errorMessage = null;

    if (isAuth) {
      this.setSyncState('saved', `Облако активно · ${this.session.displayName}`);
    } else {
      this.setSyncState(
        'offline',
        'Гость портала · Войдите для синхронизации между устройствами'
      );
    }
  }

  /**
   * Called when parent acknowledges a PUT save transaction
   */
  public handleCloudSaveAck(payload: {
    success: boolean;
    saveId?: string;
    updatedAt?: number;
    error?: string;
  }): void {
    if (payload.success) {
      this.session.lastSavedAt = payload.updatedAt || Date.now();
      const timeStr = new Date(this.session.lastSavedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      this.setSyncState(
        'saved',
        `Облако: Синхронизировано (${timeStr})`,
        null
      );
    } else {
      this.setSyncState(
        'error',
        'Ошибка облачной синхронизации (сохранено локально)',
        payload.error || 'Portal save rejected'
      );
    }
  }

  /**
   * Called when parent detects a concurrency or version conflict
   */
  public handleConflict(payload: {
    localUpdatedAt: number;
    cloudUpdatedAt: number;
    cloudSave?: SaveContainerV2;
  }): void {
    this.setSyncState(
      'conflict',
      'Конфликт версий: доступно более новое сохранение в облаке'
    );
  }

  // ==================== OUTBOUND GAME SYNC ====================

  /**
   * Dispatches cloud save PUT to parent portal via postMessage
   */
  public syncToCloud(container: SaveContainerV2, reason: string, immediate = false): void {
    if (!this.session.isPortalConnected || !this.session.isAuthenticated) {
      // Offline / guest mode: local storage already committed, nothing to send
      return;
    }

    this.pendingContainer = container;
    this.pendingReason = reason;

    const performSync = () => {
      if (!this.pendingContainer) return;
      const toSend = this.pendingContainer;
      this.pendingContainer = null;

      this.setSyncState('saving', 'Отправка в облако PlayGameFree...');

      let unifiedProfile = null;
      try {
        unifiedProfile = unifiedSaveAdapter.loadUnifiedProfile();
      } catch {
        // ignore
      }

      import('./portal-bridge')
        .then(({ portalBridge }) => {
          portalBridge.sendToParent('PLAYGAMEFREE_CLOUD_SAVE_PUT', {
            userId: this.session.userId,
            saveId: this.session.saveId,
            gameId: toSend.gameId,
            schemaVersion: toSend.schemaVersion,
            savedAt: toSend.savedAt,
            lastSaveReason: this.pendingReason,
            container: toSend,
            unifiedProfile,
          });
        })
        .catch(() => {});

      // Safe fallback: if portal does not respond within 4.5s, return to saved with note
      setTimeout(() => {
        if (this.session.syncState === 'saving') {
          this.setSyncState(
            'saved',
            'Сохранено локально (портал ожидает ответа)'
          );
        }
      }, 4500);
    };

    if (immediate) {
      if (this.saveDebounceTimer) {
        clearTimeout(this.saveDebounceTimer);
        this.saveDebounceTimer = null;
      }
      performSync();
    } else {
      if (this.saveDebounceTimer) clearTimeout(this.saveDebounceTimer);
      this.saveDebounceTimer = setTimeout(performSync, 1000);
    }
  }

  /**
   * Forces flush of any pending cloud save
   */
  public flush(): void {
    if (this.saveDebounceTimer) {
      clearTimeout(this.saveDebounceTimer);
      this.saveDebounceTimer = null;
    }
    if (this.pendingContainer) {
      this.syncToCloud(this.pendingContainer, this.pendingReason, true);
    }
  }
}

export const cloudSaveAdapter = new CloudSaveAdapter();
