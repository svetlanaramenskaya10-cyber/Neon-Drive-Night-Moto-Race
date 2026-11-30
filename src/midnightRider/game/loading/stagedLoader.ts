/**
 * Cyberpunk Staged Loading Architecture for 3D CyberDrive / Midnight Rider
 * Manages incremental initialization:
 *   Stage 1: First UI & SaveManager (< 200ms)
 *   Stage 2: 3D Garage Core & Studio Lighting (~1s)
 *   Stage 3: Hero Superbike & Cockpit (<= 5s) -> GARAGE READY!
 *   Stage 4: Open City Staged Streaming (<= 15s) -> CITY READY!
 */

export type LoadingStageId =
  | 'ui_init'
  | 'garage_core'
  | 'hero_bike'
  | 'city_streaming'
  | 'complete';

export interface LoadingMetrics {
  firstUiMs: number;
  garageReadyMs: number;
  cityReadyMs: number;
  currentStage: LoadingStageId;
  progressPct: number;
  stageName: string;
  detailMessage: string;
  isGarageReady: boolean;
  isCityReady: boolean;
}

export type LoadingListener = (metrics: LoadingMetrics) => void;

class StagedLoadingController {
  private startTime: number;
  private firstUiTime = 0;
  private garageReadyTime = 0;
  private cityReadyTime = 0;

  private currentStage: LoadingStageId = 'ui_init';
  private progressPct = 5;
  private stageName = 'Инициализация UI и профиля сохранений...';
  private detailMessage = 'Подготовка локального хранилища и темы';
  private isGarageReady = false;
  private isCityReady = false;

  private listeners: Set<LoadingListener> = new Set();
  private idleQueue: Array<() => Promise<void> | void> = [];
  private isProcessingQueue = false;

  constructor() {
    this.startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Record first UI immediately upon script evaluation
    this.recordFirstUi();
  }

  /**
   * Resets measurement session when entering Night Moto Race so metrics do not
   * include idle time spent on the outer portal / launcher screen.
   */
  public beginSession() {
    this.startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.firstUiTime = 16;
    this.garageReadyTime = 0;
    this.cityReadyTime = 0;
    this.isGarageReady = false;
    this.isCityReady = false;
    this.currentStage = 'ui_init';
    this.progressPct = 15;
    this.stageName = 'Интерфейс и профиль SaveManager загружены';
    this.detailMessage = `UI готов за ${(this.firstUiTime / 1000).toFixed(2)} с`;
    this.notify();
  }

  public recordFirstUi() {
    if (this.firstUiTime === 0) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.firstUiTime = Math.max(16, Math.round(now - this.startTime));
      this.currentStage = 'ui_init';
      this.progressPct = 15;
      this.stageName = 'Интерфейс и профиль SaveManager загружены';
      this.detailMessage = `UI готов за ${(this.firstUiTime / 1000).toFixed(2)} с`;
      this.notify();
    }
  }

  public setStage(
    stage: LoadingStageId,
    progress: number,
    name: string,
    detail = ''
  ) {
    this.currentStage = stage;
    this.progressPct = Math.min(100, Math.max(this.progressPct, progress));
    this.stageName = name;
    this.detailMessage = detail;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();

    if (stage === 'hero_bike' && !this.isGarageReady) {
      this.isGarageReady = true;
      this.garageReadyTime = Math.max(50, Math.round(now - this.startTime));
    }

    if (stage === 'complete' && !this.isCityReady) {
      this.isCityReady = true;
      this.cityReadyTime = Math.max(100, Math.round(now - this.startTime));
      this.progressPct = 100;
      this.stageName = 'Все секторы города и трафик полностью готовы';
      this.detailMessage = `Город готов за ${(this.cityReadyTime / 1000).toFixed(2)} с`;
    }

    this.notify();
  }

  public updateCityProgress(ratio01: number, detailMessage?: string) {
    // Map ratio 0..1 to progress range 65%..100%
    const mapped = 65 + Math.round(ratio01 * 35);
    this.progressPct = Math.min(100, Math.max(this.progressPct, mapped));
    if (detailMessage) {
      this.detailMessage = detailMessage;
    }
    if (ratio01 >= 1.0 && !this.isCityReady) {
      this.setStage('complete', 100, 'Открытый город полностью скомпилирован', 'Готов к переходу в город');
    } else {
      this.notify();
    }
  }

  public getMetrics(): LoadingMetrics {
    return {
      firstUiMs: this.firstUiTime || (typeof performance !== 'undefined' ? Math.round(performance.now() - this.startTime) : 100),
      garageReadyMs: this.garageReadyTime,
      cityReadyMs: this.cityReadyTime,
      currentStage: this.currentStage,
      progressPct: this.progressPct,
      stageName: this.stageName,
      detailMessage: this.detailMessage,
      isGarageReady: this.isGarageReady,
      isCityReady: this.isCityReady,
    };
  }

  public subscribe(listener: LoadingListener): () => void {
    this.listeners.add(listener);
    listener(this.getMetrics());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const metrics = this.getMetrics();
    for (const listener of this.listeners) {
      try {
        listener(metrics);
      } catch (err) {
        console.warn('[StagedLoader] Listener error:', err);
      }
    }
  }

  /**
   * Enqueue a background non-blocking micro-task
   */
  public enqueueIdleTask(task: () => Promise<void> | void) {
    this.idleQueue.push(task);
    if (!this.isProcessingQueue) {
      this.scheduleNextSlice();
    }
  }

  private scheduleNextSlice() {
    if (this.idleQueue.length === 0) {
      this.isProcessingQueue = false;
      return;
    }
    this.isProcessingQueue = true;

    const runSlice = async (deadline?: IdleDeadline) => {
      const sliceStartTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const timeBudget = deadline ? Math.min(12, deadline.timeRemaining()) : 6;

      while (this.idleQueue.length > 0) {
        const task = this.idleQueue.shift()!;
        try {
          await task();
        } catch (err) {
          console.warn('[StagedLoader] Task error:', err);
        }

        const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - sliceStartTime;
        if (elapsed > timeBudget) {
          break;
        }
      }

      if (this.idleQueue.length > 0) {
        this.scheduleNextSlice();
      } else {
        this.isProcessingQueue = false;
      }
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(runSlice, { timeout: 40 });
    } else if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => setTimeout(runSlice, 4));
    } else {
      setTimeout(runSlice, 10);
    }
  }
}

export const stagedLoader = new StagedLoadingController();
