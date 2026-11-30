/**
 * Automated Test Suite for Step G3: CloudSaveAdapter & postMessage Bridge
 */

// 1. Setup mock browser window & parent environment for Node.js / tsx
const sentMessages: any[] = [];

(global as any).window = {
  addEventListener: (type: string, listener: any) => {
    (global as any).window[`__on_${type}`] = listener;
  },
  removeEventListener: () => {},
  parent: {
    postMessage: (msg: any, targetOrigin: string) => {
      sentMessages.push({ msg, targetOrigin });
    },
  },
  localStorage: {
    _data: {} as Record<string, string>,
    getItem(k: string) {
      return this._data[k] || null;
    },
    setItem(k: string, v: string) {
      this._data[k] = String(v);
    },
    removeItem(k: string) {
      delete this._data[k];
    },
    clear() {
      this._data = {};
    },
  },
};

(global as any).localStorage = (global as any).window.localStorage;

async function runTests() {
  console.log('--- STARTING CLOUD SAVE ADAPTER & POSTMESSAGE BRIDGE TESTS ---');

  const { cloudSaveAdapter } = await import('../src/save/cloudSaveAdapter');
  const { portalBridge } = await import('../src/save/portal-bridge');
  const { saveManager } = await import('../src/save/save-manager');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string) {
    total++;
    if (condition) {
      console.log(`  [PASS] Test ${total}: ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] Test ${total}: ${testName}`);
      throw new Error(`Test failed: ${testName}`);
    }
  }

  // TEST 1: Default Guest / Standalone Initial State
  const initial = cloudSaveAdapter.getSession();
  assert(initial.userId === 'guest_pilot', 'Initial userId is guest_pilot');
  assert(initial.isAuthenticated === false, 'Initial state is unauthenticated');
  assert(initial.syncState === 'offline', 'Initial syncState is offline');

  // TEST 2: Portal Bridge Initialization sends PLAYGAMEFREE_GAME_LOADING
  portalBridge.init();
  const loadingMsg = sentMessages.find((m) => m.msg.type === 'PLAYGAMEFREE_GAME_LOADING');
  assert(!!loadingMsg, 'portalBridge sent PLAYGAMEFREE_GAME_LOADING to parent');

  // TEST 3: Inbound PLAYGAMEFREE_AUTH_SESSION activates authenticated cloud session
  const mockAuthPayload = {
    userId: 'pilot_pro_888',
    saveId: 'cloud_save_888',
    displayName: 'CyberRider888',
    provider: 'playgamefree',
  };

  const windowMsgHandler = (global as any).window.__on_message;
  assert(typeof windowMsgHandler === 'function', 'Window message listener is registered');

  // Simulate portal sending authenticated session
  windowMsgHandler({
    data: {
      type: 'PLAYGAMEFREE_AUTH_SESSION',
      payload: mockAuthPayload,
    },
  });

  // Give dynamic import promise a tick
  await new Promise((r) => setTimeout(r, 20));

  const authSession = cloudSaveAdapter.getSession();
  assert(authSession.userId === 'pilot_pro_888', 'Session userId updated to pilot_pro_888');
  assert(authSession.isAuthenticated === true, 'Session isAuthenticated is true');
  assert(authSession.isPortalConnected === true, 'isPortalConnected is true');
  assert(authSession.syncState === 'saved', 'Sync state updated to saved');
  assert(authSession.displayName === 'CyberRider888', 'DisplayName updated properly');

  // TEST 4: Outbound PLAYGAMEFREE_CLOUD_SAVE_PUT on saveGame
  const dummyContainer = saveManager.loadGame('pilot_pro_888');
  dummyContainer.payload.economy.coins = 99999;

  sentMessages.length = 0; // reset
  cloudSaveAdapter.syncToCloud(dummyContainer, 'car_purchased', true);

  const savingSession = cloudSaveAdapter.getSession();
  assert(savingSession.syncState === 'saving', 'State switched to saving');

  const putMsg = sentMessages.find((m) => m.msg.type === 'PLAYGAMEFREE_CLOUD_SAVE_PUT');
  assert(!!putMsg, 'Parent received PLAYGAMEFREE_CLOUD_SAVE_PUT');
  assert(putMsg.msg.payload.userId === 'pilot_pro_888', 'PUT payload contains correct userId');
  assert(putMsg.msg.payload.container.payload.economy.coins === 99999, 'PUT payload contains accurate game container');
  assert(putMsg.msg.payload.unifiedProfile !== undefined, 'PUT payload includes unifiedProfile');

  // TEST 5: Inbound PLAYGAMEFREE_CLOUD_SAVE_ACK marks save as confirmed
  const ackTime = Date.now();
  windowMsgHandler({
    data: {
      type: 'PLAYGAMEFREE_CLOUD_SAVE_ACK',
      payload: {
        success: true,
        saveId: 'cloud_save_888',
        updatedAt: ackTime,
      },
    },
  });

  await new Promise((r) => setTimeout(r, 20));
  const ackSession = cloudSaveAdapter.getSession();
  assert(ackSession.syncState === 'saved', 'State confirmed as saved after ACK');
  assert(ackSession.lastSavedAt === ackTime, 'lastSavedAt recorded accurately');

  // TEST 6: Inbound PLAYGAMEFREE_CONFLICT_ACTION sets conflict state
  windowMsgHandler({
    data: {
      type: 'PLAYGAMEFREE_CONFLICT_ACTION',
      payload: {
        localUpdatedAt: ackTime,
        cloudUpdatedAt: ackTime + 5000,
      },
    },
  });

  await new Promise((r) => setTimeout(r, 20));
  const conflictSession = cloudSaveAdapter.getSession();
  assert(conflictSession.syncState === 'conflict', 'State set to conflict');

  // TEST 7: Inbound error ACK sets error state with safe local fallback
  windowMsgHandler({
    data: {
      type: 'PLAYGAMEFREE_CLOUD_SAVE_ACK',
      payload: {
        success: false,
        error: 'Portal quota exceeded',
      },
    },
  });

  await new Promise((r) => setTimeout(r, 20));
  const errSession = cloudSaveAdapter.getSession();
  assert(errSession.syncState === 'error', 'State set to error');
  assert(errSession.errorMessage === 'Portal quota exceeded', 'ErrorMessage captured');

  console.log(`\n--- ALL ${passed}/${total} TESTS PASSED SUCCESSFULLY! ---`);
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
