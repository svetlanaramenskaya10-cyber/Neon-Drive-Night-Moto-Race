/**
 * Automated Verification Suite for Step G5: PlayGameFree Portal postMessage Bridge
 * Covers:
 * 1. Standalone protection (window === window.parent -> inactive, 0 postMessage, localStorage works)
 * 2. CrazyGames / non-PlayGameFree iframe protection (inactive, 0 postMessage, 0 console errors)
 * 3. PlayGameFree iframe active mode:
 *    - targetOrigin strictly === "https://playgamefree.app" (never "*")
 *    - PLAYGAMEFREE_GAME_READY on init/ready
 *    - PLAYGAMEFREE_SAVE_DATA on lastSaveReason events (bike_selected, run_completed, periodic_autosave, slot_created)
 *    - Strict <= 150 KB payload cap including progressive compaction under heavy slot data
 *    - Strict origin & event.source validation on inbound messages
 *    - PLAYGAMEFREE_LOAD_SAVE timestamp comparison (ignores stale, seamlessly loads fresher without echo)
 *    - PLAYGAMEFREE_SAVE_ACK { ok: true } -> cloudSaveAdapter syncState === 'saved'
 */

function createMockLocalStorage() {
  const store = new Map<string, string>();
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    get length() {
      return store.size;
    },
  };
}

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${msg}`);
}

interface PostedCall {
  data: any;
  targetOrigin: string;
}

async function runTests() {
  console.log('--- STARTING PLAYGAMEFREE PORTAL BRIDGE G5 TESTS ---\n');

  const mockStorage = createMockLocalStorage();
  const listeners = new Map<string, Set<(event: any) => void>>();
  const postedCalls: PostedCall[] = [];
  const consoleErrors: any[] = [];
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    consoleErrors.push(args);
    originalConsoleError(...args);
  };

  const mockParent = {
    postMessage(data: any, targetOrigin: string) {
      postedCalls.push({ data, targetOrigin });
    },
  };

  const mockWindow: any = {
    localStorage: mockStorage,
    location: { ancestorOrigins: [] as string[] },
    addEventListener(type: string, fn: (event: any) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (event: any) => void) {
      listeners.get(type)?.delete(fn);
    },
    dispatchMessage(event: any) {
      const set = listeners.get('message');
      if (set) {
        for (const fn of set) fn(event);
      }
    },
  };
  mockWindow.parent = mockWindow; // Start in standalone mode

  const mockDocument: any = {
    referrer: '',
    visibilityState: 'visible',
  };

  (globalThis as any).localStorage = mockStorage;
  (globalThis as any).window = mockWindow;
  (globalThis as any).document = mockDocument;

  const {
    portalBridge,
    isPlayGameFreeEnvironment,
    PLAYGAMEFREE_ORIGIN,
    PLAYGAMEFREE_GAME_ID,
    MAX_SAVE_PAYLOAD_BYTES,
  } = await import('../src/save/portal-bridge');
  const { cloudSaveAdapter } = await import('../src/save/cloudSaveAdapter');
  const { saveManager: motoSaveManager } = await import('../src/midnightRider/save/saveManager');
  const { BikeId } = await import('../src/midnightRider/game/types');

  // ---------------------------------------------------------------------------
  // 1. STANDALONE MODE (window === window.parent)
  // ---------------------------------------------------------------------------
  assert(isPlayGameFreeEnvironment() === false, 'Standalone: isPlayGameFreeEnvironment() === false');
  assert(portalBridge.isPortalActive() === false, 'Standalone: portalBridge.isPortalActive() === false');

  portalBridge.init();
  portalBridge.notifyGameReady();
  motoSaveManager.update(
    (d) => {
      d.selectedBike = BikeId.Nazare;
      d.tuningCredits = 4200;
    },
    true,
    'bike_selected'
  );

  assert(postedCalls.length === 0, 'Standalone: 0 postMessage calls emitted');
  assert(motoSaveManager.load().tuningCredits === 4200, 'Standalone: localStorage save still works');

  // ---------------------------------------------------------------------------
  // 2. CRAZYGAMES / THIRD-PARTY IFRAME MODE
  // ---------------------------------------------------------------------------
  portalBridge.resetForTests();
  cloudSaveAdapter.resetForTests();
  postedCalls.length = 0;

  mockWindow.parent = mockParent;
  mockWindow.location.ancestorOrigins = ['https://www.crazygames.com'];
  mockDocument.referrer = 'https://www.crazygames.com/game/night-moto-race';

  assert(isPlayGameFreeEnvironment() === false, 'CrazyGames iframe: isPlayGameFreeEnvironment() === false');
  assert(portalBridge.isPortalActive() === false, 'CrazyGames iframe: portalBridge.isPortalActive() === false');

  portalBridge.init();
  portalBridge.notifyGameReady();
  motoSaveManager.update(
    (d) => {
      d.tuningCredits = 5100;
    },
    true,
    'bike_selected'
  );
  assert(postedCalls.length === 0, 'CrazyGames iframe: 0 postMessage calls emitted');
  assert(motoSaveManager.load().tuningCredits === 5100, 'CrazyGames iframe: localStorage save unaffected');

  // ---------------------------------------------------------------------------
  // 3. PLAYGAMEFREE.APP IFRAME MODE
  // ---------------------------------------------------------------------------
  portalBridge.resetForTests();
  cloudSaveAdapter.resetForTests();
  mockStorage.clear();
  motoSaveManager.startNewGame();
  postedCalls.length = 0;

  mockWindow.parent = mockParent;
  mockWindow.location.ancestorOrigins = ['https://playgamefree.app'];
  mockDocument.referrer = 'https://playgamefree.app/games/night-moto-race';

  assert(isPlayGameFreeEnvironment() === true, 'PlayGameFree iframe: isPlayGameFreeEnvironment() === true');
  assert(portalBridge.isPortalActive() === true, 'PlayGameFree iframe: portalBridge.isPortalActive() === true');

  let restoredFromCloud: any = null;
  portalBridge.init({
    onMotoSaveLoaded: (profile) => {
      restoredFromCloud = profile;
    },
  });
  portalBridge.notifyGameReady();

  const readyMsg = postedCalls.find((c) => c.data?.type === 'PLAYGAMEFREE_GAME_READY');
  assert(Boolean(readyMsg), 'PlayGameFree: PLAYGAMEFREE_GAME_READY sent on startup');
  assert(
    readyMsg?.data?.gameId === PLAYGAMEFREE_GAME_ID && readyMsg?.targetOrigin === PLAYGAMEFREE_ORIGIN,
    'PlayGameFree: PLAYGAMEFREE_GAME_READY has exact gameId and targetOrigin === https://playgamefree.app'
  );

  // Trigger multiple lastSaveReason events
  postedCalls.length = 0;
  motoSaveManager.update(
    (d) => {
      d.selectedBike = BikeId.Shinobi;
      d.tuningCredits = 7777;
    },
    true,
    'bike_selected'
  );
  motoSaveManager.recordRunResult(9500, 1800, 260, 'Quadra Turbo', 14, 900);
  motoSaveManager.update((d) => {
    d.bestDistance = 9600;
  }, true, 'periodic_autosave');
  motoSaveManager.createSlot('G5 Cloud Slot');

  const saveDataCalls = postedCalls.filter((c) => c.data?.type === 'PLAYGAMEFREE_SAVE_DATA');
  assert(saveDataCalls.length >= 4, `PlayGameFree: emitted PLAYGAMEFREE_SAVE_DATA for each save event (${saveDataCalls.length})`);
  assert(
    postedCalls.every((c) => c.targetOrigin === PLAYGAMEFREE_ORIGIN),
    'Security: ALL postMessage calls strictly use targetOrigin === https://playgamefree.app (never "*")'
  );

  const reasonsSent = saveDataCalls.map((c) => String(c.data?.save?.lastSaveReason || ''));
  assert(
    reasonsSent.includes('bike_selected') &&
      reasonsSent.includes('run_completed') &&
      reasonsSent.includes('periodic_autosave') &&
      reasonsSent.some((r) => r.startsWith('slot_created')),
    `PlayGameFree: lastSaveReason propagated cleanly (${reasonsSent.join(', ')})`
  );

  // Check <= 150 KB payload cap with bloated slots
  for (let i = 0; i < 12; i++) {
    motoSaveManager.createSlot(`Large Slot ${i} ${'X'.repeat(40)}`);
  }
  const latestSaveEnvelope = postedCalls
    .filter((c) => c.data?.type === 'PLAYGAMEFREE_SAVE_DATA')
    .pop();
  const payloadBytes = Buffer.byteLength(JSON.stringify(latestSaveEnvelope?.data), 'utf8');
  assert(
    payloadBytes > 0 && payloadBytes <= MAX_SAVE_PAYLOAD_BYTES,
    `Payload size strictly within 150 KB limit (${payloadBytes} / ${MAX_SAVE_PAYLOAD_BYTES} bytes)`
  );

  // ---------------------------------------------------------------------------
  // 4. INBOUND SECURITY & PLAYGAMEFREE_LOAD_SAVE / PLAYGAMEFREE_SAVE_ACK
  // ---------------------------------------------------------------------------
  const currentLocalSavedAt = motoSaveManager.load().savedAt;

  // Rogue origin must be ignored
  mockWindow.dispatchMessage({
    origin: 'https://evil.example',
    source: mockParent,
    data: {
      type: 'PLAYGAMEFREE_LOAD_SAVE',
      save: {
        updatedAt: currentLocalSavedAt + 50000,
        nightMotoRaceState: { selectedBike: BikeId.Caliburn, tuningCredits: 999999 },
      },
    },
  });
  assert(
    motoSaveManager.load().tuningCredits !== 999999,
    'Security: inbound message from non-playgamefree origin ignored'
  );

  // Wrong event.source must be ignored
  mockWindow.dispatchMessage({
    origin: PLAYGAMEFREE_ORIGIN,
    source: { fake: true },
    data: {
      type: 'PLAYGAMEFREE_LOAD_SAVE',
      save: {
        updatedAt: currentLocalSavedAt + 50000,
        nightMotoRaceState: { selectedBike: BikeId.Caliburn, tuningCredits: 888888 },
      },
    },
  });
  assert(
    motoSaveManager.load().tuningCredits !== 888888,
    'Security: inbound message with event.source !== window.parent ignored'
  );

  // Stale PLAYGAMEFREE_LOAD_SAVE (older updatedAt) must be ignored
  const staleCreditsBefore = motoSaveManager.load().tuningCredits;
  mockWindow.dispatchMessage({
    origin: PLAYGAMEFREE_ORIGIN,
    source: mockParent,
    data: {
      type: 'PLAYGAMEFREE_LOAD_SAVE',
      save: {
        gameId: PLAYGAMEFREE_GAME_ID,
        schemaVersion: 3,
        updatedAt: currentLocalSavedAt - 60000,
        nightMotoRaceState: { selectedBike: BikeId.Caliburn, tuningCredits: 123 },
      },
    },
  });
  assert(
    motoSaveManager.load().tuningCredits === staleCreditsBefore,
    'Inbound PLAYGAMEFREE_LOAD_SAVE with stale updatedAt ignored'
  );

  // Fresher PLAYGAMEFREE_LOAD_SAVE must seamlessly apply without page reload or outbound echo
  postedCalls.length = 0;
  restoredFromCloud = null;
  const freshTimestamp = currentLocalSavedAt + 120000;
  mockWindow.dispatchMessage({
    origin: PLAYGAMEFREE_ORIGIN,
    source: mockParent,
    data: {
      type: 'PLAYGAMEFREE_LOAD_SAVE',
      save: {
        gameId: PLAYGAMEFREE_GAME_ID,
        schemaVersion: 3,
        updatedAt: freshTimestamp,
        nightMotoRaceState: {
          selectedBike: BikeId.Caliburn,
          tuningCredits: 55432,
          stats: { bestDistance: 44100, totalNearMisses: 88 },
        },
      },
    },
  });

  const afterCloud = motoSaveManager.load();
  assert(
    afterCloud.selectedBike === BikeId.Caliburn &&
      afterCloud.tuningCredits === 55432 &&
      afterCloud.bestDistance === 44100,
    'Inbound fresher PLAYGAMEFREE_LOAD_SAVE seamlessly applied to active profile'
  );
  assert(
    restoredFromCloud !== null && restoredFromCloud.tuningCredits === 55432,
    'onMotoSaveLoaded callback invoked for seamless runtime state restoration'
  );
  assert(
    postedCalls.filter((c) => c.data?.type === 'PLAYGAMEFREE_SAVE_DATA').length === 0,
    'Applying inbound cloud save does NOT echo back PLAYGAMEFREE_SAVE_DATA'
  );

  // PLAYGAMEFREE_SAVE_ACK { ok: true }
  cloudSaveAdapter.setSyncState('saving', 'Saving...');
  assert(cloudSaveAdapter.getSession().syncState === 'saving', 'Cloud state transitions to saving');
  mockWindow.dispatchMessage({
    origin: PLAYGAMEFREE_ORIGIN,
    source: mockParent,
    data: {
      type: 'PLAYGAMEFREE_SAVE_ACK',
      ok: true,
      updatedAt: Date.now(),
    },
  });
  assert(
    cloudSaveAdapter.getSession().syncState === 'saved',
    'Inbound PLAYGAMEFREE_SAVE_ACK { ok: true } updates HUD syncState to saved (green cloud icon)'
  );

  assert(consoleErrors.length === 0, 'Zero console.error emitted across all environments');

  portalBridge.resetForTests();
  cloudSaveAdapter.resetForTests();

  console.log('\n🎉 ALL G5 PORTAL BRIDGE TESTS PASSED SUCCESSFULLY!');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
