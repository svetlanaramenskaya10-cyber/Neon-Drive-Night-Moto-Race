let prefetchStarted = false;
let prefetchCancelled = false;
const activeTimers: number[] = [];
const prefetchedGames = new Set<'neon_drift' | 'night_moto'>();

function clearScheduledTimers(): void {
  while (activeTimers.length > 0) {
    const id = activeTimers.pop();
    if (id !== undefined) globalThis.clearTimeout(id);
  }
}

/**
 * Targeted hover/focus preload for only the game the user is about to launch,
 * avoiding cross-game JS parse contention on click.
 */
export function prefetchGameModule(game: 'neon_drift' | 'night_moto'): void {
  if (typeof window === 'undefined' || prefetchCancelled || prefetchedGames.has(game)) return;
  prefetchedGames.add(game);
  if (game === 'neon_drift') {
    void import('../NeonDriftApp');
  } else {
    void import('../midnightRider/MidnightRiderApp');
  }
}

/**
 * Silently warms lightweight shared runtime chunks (Three.js core, shared procedural
 * textures, and track props) while idle on the launcher menu without triggering
 * competing 400KB+ game bundle parses right as a user clicks.
 */
export function startLauncherBackgroundPrefetch(): void {
  if (typeof window === 'undefined') return;
  prefetchCancelled = false;
  if (prefetchStarted) return;
  prefetchStarted = true;

  const scheduleIdle = (fn: () => void, fallbackMs = 120) => {
    if (prefetchCancelled) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(() => {
        if (!prefetchCancelled) fn();
      }, { timeout: 350 });
    } else {
      const id = globalThis.setTimeout(() => {
        if (!prefetchCancelled) fn();
      }, fallbackMs);
      activeTimers.push(id as unknown as number);
    }
  };

  const t0 = globalThis.setTimeout(() => {
    if (prefetchCancelled) return;
    scheduleIdle(async () => {
      if (prefetchCancelled) return;
      try {
        await import('three');
        if (prefetchCancelled) return;
        const [tex, trackProps] = await Promise.all([
          import('./environment/textures'),
          import('./environment/trackProps'),
        ]);
        if (prefetchCancelled) return;
        tex.getOrCreateAsphaltTexture();
        tex.getOrCreateTireTreadTexture();
        trackProps.getOrCreateHighwayPool();
      } catch {
        // Non-critical prefetch guard
      }
    }, 150);
  }, 180);
  activeTimers.push(t0 as unknown as number);
}

export function stopLauncherBackgroundPrefetch(): void {
  prefetchCancelled = true;
  clearScheduledTimers();
}
