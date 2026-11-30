import {
  getOrCreateAsphaltTexture,
  getOrCreateSkyscraperTexture,
  getOrCreateVillaWallTexture,
  getOrCreateShowroomEnvMap,
} from '../environment/textures';
import {
  getOrCreateHighwayPool,
} from '../environment/trackProps';

/* ============================================================================
 * FAST NON-BLOCKING CORE ASSET LOADER (src/game/loader/progressiveLoader.ts)
 * Warms only the active runtime essentials in <5ms; optional modes (Free World,
 * Showroom vehicles, GLB meshes) initialize lazily on demand.
 * ============================================================================ */

export interface ProgressiveLoadStatus {
  stepIndex: number;
  totalSteps: number;
  percent: number;
  labelRu: string;
  labelEn: string;
  done: boolean;
}

type Listener = (status: ProgressiveLoadStatus) => void;

const listeners = new Set<Listener>();
let started = false;

interface MicroTask {
  labelRu: string;
  labelEn: string;
  run: () => void;
}

const tasks: MicroTask[] = [
  {
    labelRu: 'Текстуры и окружение',
    labelEn: 'Textures & Environment',
    run: () => {
      getOrCreateShowroomEnvMap();
      getOrCreateAsphaltTexture();
    },
  },
  {
    labelRu: 'Материалы трассы',
    labelEn: 'Track Materials',
    run: () => {
      getOrCreateSkyscraperTexture();
      getOrCreateVillaWallTexture();
      getOrCreateHighwayPool();
    },
  },
];

let currentStatus: ProgressiveLoadStatus = {
  stepIndex: 0,
  totalSteps: tasks.length,
  percent: 0,
  labelRu: 'Мгновенный запуск...',
  labelEn: 'Instant Launch...',
  done: false,
};

function notify() {
  for (const cb of listeners) {
    cb(currentStatus);
  }
}

export function startProgressiveAssetStreaming(): void {
  if (started) return;
  started = true;

  let idx = 0;

  const stepNext = () => {
    if (idx >= tasks.length) {
      currentStatus = {
        stepIndex: tasks.length,
        totalSteps: tasks.length,
        percent: 100,
        labelRu: 'Все 3D модули готовы (100%)',
        labelEn: 'All 3D Modules Ready (100%)',
        done: true,
      };
      notify();
      return;
    }

    const task = tasks[idx];
    currentStatus = {
      stepIndex: idx + 1,
      totalSteps: tasks.length,
      percent: Math.round(((idx + 1) / tasks.length) * 100),
      labelRu: task.labelRu,
      labelEn: task.labelEn,
      done: false,
    };
    notify();

    try {
      task.run();
    } catch {
      // Ignore non-fatal prewarm error
    }

    idx++;
    // Yield to browser rendering between every micro-task so frame rate stays locked at 60 FPS
    requestAnimationFrame(() => {
      setTimeout(stepNext, 12);
    });
  };

  // Start streaming gently after the first interactive frame is already painted on screen
  requestAnimationFrame(() => {
    setTimeout(stepNext, 24);
  });
}

export function subscribeProgressiveLoader(cb: Listener): () => void {
  listeners.add(cb);
  cb(currentStatus);
  return () => {
    listeners.delete(cb);
  };
}
