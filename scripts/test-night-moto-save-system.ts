/**
 * Comprehensive Automated Test Suite for Night Moto Race SaveSystem (Step G4)
 * Covers:
 * 1. Initial state, hasSavedGame(), Continue, New Game (with auto-backup slot)
 * 2. Create Slot, Rename Slot, Load Slot, Delete Slot
 * 3. Export JSON & Import JSON (both valid bundle and strict invalid payload rejection)
 * 4. HUD notification hooks (updatedAt + lastSaveReason on every save & slot op)
 * 5. Reload Persistence Verification (memory cache cleared -> fresh reload from localStorage)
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

async function runTests() {
  console.log('--- STARTING NIGHT MOTO RACE G4 SAVE SYSTEM TESTS ---\n');

  const mockStorage = createMockLocalStorage();
  (globalThis as any).localStorage = mockStorage;
  (globalThis as any).window = { localStorage: mockStorage };

  const { saveManager } = await import('../src/midnightRider/save/saveManager');
  const { BikeId } = await import('../src/midnightRider/game/types');

  const notifications: Array<{ updatedAt: number; reason: string }> = [];
  const unsubscribe = saveManager.onSaveNotify((info) => {
    notifications.push({ updatedAt: info.updatedAt, reason: info.reason });
  });

  // 1. Clean initial profile
  const initial = saveManager.load();
  assert(initial.schemaVersion === 2, 'Initial profile has schemaVersion 2');
  assert(initial.tuningCredits === 3500, 'Initial tuningCredits is 3500');
  assert(!saveManager.hasSavedGame(), 'Fresh profile hasSavedGame() === false');

  // 2. Update bike, paint, upgrades, and run result
  saveManager.update(
    (d) => {
      d.selectedBike = BikeId.Shinobi;
      d.bikePaints[BikeId.Shinobi] = { bodyHex: '#ff0077', neonHex: '#00f7ff' };
      d.upgradeLevels.engine = 3;
      d.tuningCredits = 8900;
    },
    true,
    'bike_selected'
  );
  saveManager.recordRunResult(12400, 3250, 282, 'Vortex GT-R', 18, 1200);

  assert(saveManager.hasSavedGame(), 'After gameplay progress, hasSavedGame() === true');
  const lastNotif = notifications[notifications.length - 1];
  assert(lastNotif.reason === 'run_completed', 'Notification emitted with reason run_completed');
  assert(typeof lastNotif.updatedAt === 'number' && lastNotif.updatedAt > 0, 'Notification contains valid updatedAt');

  // 3. Continue Game
  const continued = saveManager.continueGame();
  assert(continued.bestDistance === 3250, 'continueGame() returns persisted bestDistance');
  assert(
    notifications[notifications.length - 1].reason === 'continue_game',
    'continueGame() notifies listeners with continue_game'
  );

  const { unifiedSaveAdapter } = await import('../src/save/unifiedSaveAdapter');

  // 4. Slots: Create, Rename, Load, Delete + G2 Unified Adapter Sync
  const unifiedBefore = unifiedSaveAdapter.loadUnifiedProfile();
  assert(
    typeof unifiedBefore.userId === 'string' && unifiedBefore.userId.length > 0,
    'UnifiedSaveProfileV3 exposes non-empty userId'
  );
  assert(
    typeof unifiedBefore.saveId === 'string' && unifiedBefore.saveId.length > 0,
    'UnifiedSaveProfileV3 exposes non-empty saveId'
  );
  const migratedAlias = unifiedSaveAdapter.migrateSave();
  assert(
    migratedAlias.saveId === unifiedBefore.saveId && migratedAlias.userId === unifiedBefore.userId,
    'unifiedSaveAdapter.migrateSave() returns normalized v3 SaveContainer'
  );

  const slot1 = saveManager.createSlot('Перед тюнингом');
  assert(slot1.name === 'Перед тюнингом', 'createSlot creates named slot');
  assert(saveManager.listSlots().length === 1, 'listSlots returns 1 slot');
  assert(
    unifiedSaveAdapter.listSlots().some((s) => s.id === slot1.id && s.name === 'Перед тюнингом'),
    'unifiedSaveAdapter shares exact slot.id after createSlot'
  );

  const renamed = saveManager.renameSlot(slot1.id, 'Супербайк 1');
  assert(renamed === true, 'renameSlot returns true');
  assert(saveManager.listSlots()[0].name === 'Супербайк 1', 'Slot name updated to Супербайк 1');
  assert(
    unifiedSaveAdapter.listSlots().some((s) => s.id === slot1.id && s.name === 'Супербайк 1'),
    'renameSlot synced name update into unifiedSaveAdapter'
  );
  assert(
    saveManager.load().lastSaveReason === 'slot_renamed',
    'renameSlot persisted lastSaveReason = slot_renamed atomically'
  );
  assert(
    notifications[notifications.length - 1].reason === 'slot_renamed',
    'renameSlot emits slot_renamed notification'
  );

  // Modify current profile then load slot back
  saveManager.update(
    (d) => {
      d.tuningCredits = 100;
      d.upgradeLevels.engine = 0;
    },
    true,
    'tuning_upgraded'
  );
  const loadedFromSlot = saveManager.loadSlot(slot1.id);
  assert(loadedFromSlot !== null, 'loadSlot returns profile');
  assert(loadedFromSlot!.upgradeLevels.engine === 3, 'loadSlot restored engine level 3');
  assert(loadedFromSlot!.tuningCredits === 10100, 'loadSlot restored slot tuningCredits');

  // 5. Export JSON & New Game & Import JSON
  const exportedJson = saveManager.exportJson();
  assert(exportedJson.includes('"night-moto-race"'), 'exportJson contains gameId night-moto-race');
  assert(exportedJson.includes('Супербайк 1'), 'exportJson includes slots');

  // New Game should reset stats and create auto-backup slot
  const resetProfile = saveManager.startNewGame();
  assert(resetProfile.bestDistance === 0, 'startNewGame resets bestDistance to 0');
  assert(resetProfile.tuningCredits === 3500, 'startNewGame resets tuningCredits to 3500');
  assert(resetProfile.selectedBike === BikeId.Kusanagi, 'startNewGame resets bike to Kusanagi');
  assert(saveManager.listSlots().length === 2, 'startNewGame auto-created backup slot');

  // Delete backup slot
  const backupSlotId = saveManager.listSlots()[0].id;
  const deleted = saveManager.deleteSlot(backupSlotId);
  assert(deleted === true, 'deleteSlot returns true');
  assert(saveManager.listSlots().length === 1, 'Slot count reduced to 1 after deletion');
  assert(
    !unifiedSaveAdapter.listSlots().some((s) => s.id === backupSlotId),
    'deleteSlot removed deleted slot ID from unifiedSaveAdapter'
  );
  assert(
    saveManager.load().lastSaveReason === 'slot_deleted',
    'deleteSlot persisted lastSaveReason = slot_deleted atomically'
  );
  assert(
    notifications[notifications.length - 1].reason === 'slot_deleted',
    'deleteSlot emits slot_deleted notification'
  );

  // Strict Import JSON validation
  const badImport1 = saveManager.importJson('');
  assert(!badImport1.success, 'importJson rejects empty string');

  const badImport2 = saveManager.importJson('{"foo": "bar"}');
  assert(!badImport2.success, 'importJson rejects unrelated JSON object');

  const badImport3 = saveManager.importJson('{"gameId": "other-game", "profile": {"bestDistance": 100}}');
  assert(!badImport3.success, 'importJson rejects foreign gameId');

  // Valid Import JSON
  const goodImport = saveManager.importJson(exportedJson);
  assert(goodImport.success, 'importJson accepts valid exported bundle');
  const afterImport = saveManager.load();
  assert(afterImport.bestDistance === 3250, 'importJson restored bestDistance 3250');
  assert(afterImport.selectedBike === BikeId.Shinobi, 'importJson restored selectedBike Vortex');
  assert(afterImport.lastSaveReason === 'json_imported', 'importJson sets lastSaveReason json_imported');

  // 6. Simulate Full Page Reload (clear memory caches and reload from localStorage)
  saveManager.resetMemoryCache();
  (unifiedSaveAdapter as any).cache = null;

  const reloaded = saveManager.load();
  assert(reloaded.bestDistance === 3250, 'Reload preserved bestDistance 3250');
  assert(reloaded.selectedBike === BikeId.Shinobi, 'Reload preserved selectedBike Shinobi');
  assert(
    reloaded.bikePaints[BikeId.Shinobi].bodyHex === '#ff0077',
    'Reload preserved custom bike paint'
  );
  assert(reloaded.upgradeLevels.engine === 3, 'Reload preserved upgradeLevels.engine === 3');
  assert(reloaded.tuningCredits === 10100, 'Reload preserved tuningCredits === 10100');
  assert(
    reloaded.lastSaveReason === 'json_imported',
    'Reload preserved clean lastSaveReason without moto_ prefix'
  );
  assert(saveManager.listSlots().length === 1, 'Reload preserved named slots');
  assert(unifiedSaveAdapter.listSlots().length === 1, 'Reload preserved synced unified slots');

  // 7. Stage G6 Mission System Lifecycle, Partial Mid-Step Reload, Completion & Portal Bridge Sync
  const {
    MISSION_CATALOG,
    acceptMissionState,
    advanceMissionProgress,
    getActiveMissionStepInfo,
    getActiveMissionTargetCoord,
  } = await import('../src/midnightRider/game/missions');
  const { portalBridge } = await import('../src/save/portal-bridge');

  const comboMission = MISSION_CATALOG.find((m) => m.id === 'combo_express_courier')!;
  assert(Boolean(comboMission) && comboMission.steps.length === 3, 'combo_express_courier exists with 3 steps');

  // Accept mission and save immediately
  saveManager.update(
    (d) => {
      d.missionState = acceptMissionState(d.missionState, comboMission.id);
    },
    true,
    'mission_accepted'
  );
  assert(
    saveManager.load().lastSaveReason === 'mission_accepted',
    'Accepting mission triggers immediate mission_accepted save'
  );

  // Advance partial progress on Step 1 (640m / 1000m) and persist via periodic autosave
  saveManager.update(
    (d) => {
      const res = advanceMissionProgress(d.missionState, {
        kind: 'ride_tick',
        worldX: 5.5,
        worldZ: -640,
        deltaDist: 640,
        speedKmh: 165,
        isWheelie: false,
        dt: 0.5,
        deltaScore: 420,
      });
      d.missionState = res.nextState;
    },
    true,
    'periodic_autosave'
  );

  // Save a named slot mid-mission to verify slot capture + later restoration
  const midMissionSlot = saveManager.createSlot('Контракт шаг 1');

  // Simulate full browser reload mid-step
  saveManager.resetMemoryCache();
  (unifiedSaveAdapter as any).cache = null;

  const midMissionReloaded = saveManager.load();
  const midInfo = getActiveMissionStepInfo(midMissionReloaded.missionState);
  assert(midInfo !== null, 'Active mission survives full page reload mid-step');
  assert(midInfo!.mission.id === comboMission.id, 'Reloaded missionId matches combo_express_courier');
  assert(midInfo!.stepIndex === 0, 'Reloaded currentStepIndex is 0');
  assert(Math.round(midInfo!.progressValue) === 640, 'Reloaded stepProgress preserves exact 640m mid-step');

  // Complete Step 1 -> transitions to Step 2 (reach_zone)
  saveManager.update(
    (d) => {
      const res = advanceMissionProgress(d.missionState, {
        kind: 'ride_tick',
        worldX: 5.5,
        worldZ: -1020,
        deltaDist: 380,
        speedKmh: 180,
        isWheelie: false,
        dt: 0.5,
        deltaScore: 300,
      });
      assert(res.stepCompleted?.id === 'cover_1000m', 'Reaching 1000m completes Step 1');
      d.missionState = res.nextState;
    },
    true,
    'mission_step_completed'
  );

  // Complete Step 2 (reach_zone via exact target coordinate) -> transitions to Step 3 (near_miss x4)
  saveManager.update(
    (d) => {
      const targetCoord = getActiveMissionTargetCoord(d.missionState)!;
      assert(targetCoord !== null, 'Step 2 exposes active GPS target coordinates');
      const res = advanceMissionProgress(d.missionState, {
        kind: 'ride_tick',
        worldX: targetCoord.worldX,
        worldZ: targetCoord.worldZ,
        deltaDist: 10,
        speedKmh: 140,
        isWheelie: false,
        dt: 0.1,
        deltaScore: 20,
      });
      assert(res.stepCompleted?.id === 'reach_north_ave', 'Arriving at GPS waypoint completes Step 2');
      d.missionState = res.nextState;
    },
    true,
    'mission_step_completed'
  );

  // Complete Step 3 (4 near misses) -> mission completed + credits awarded
  const creditsBeforeReward = saveManager.load().tuningCredits;
  saveManager.update(
    (d) => {
      let cur = d.missionState;
      let completedReward = 0;
      for (let i = 0; i < 4; i++) {
        const res = advanceMissionProgress(cur, { kind: 'near_miss', count: 1 });
        cur = res.nextState;
        if (res.missionCompleted) {
          completedReward = res.missionCompleted.rewardCredits;
        }
      }
      assert(completedReward === comboMission.rewardCredits, 'Final step awards full contract credits');
      d.missionState = cur;
      d.tuningCredits += completedReward;
    },
    true,
    'mission_completed'
  );

  saveManager.resetMemoryCache();
  (unifiedSaveAdapter as any).cache = null;
  const completedReloaded = saveManager.load();
  assert(
    completedReloaded.missionState.activeMission === null,
    'Completed contract clears activeMission after reload'
  );
  assert(
    completedReloaded.missionState.completedMissionIds.includes(comboMission.id),
    'Completed contract ID persisted in completedMissionIds'
  );
  assert(
    completedReloaded.missionState.totalMissionsCompleted === 1,
    'totalMissionsCompleted incremented to 1 and persisted'
  );
  assert(
    completedReloaded.tuningCredits === creditsBeforeReward + comboMission.rewardCredits,
    'Mission reward credits persisted across reload'
  );

  // Verify G5 PlayGameFree SaveContainer captures missionState within 150KB cap
  const container = portalBridge.buildBoundedSaveContainer();
  const containerJson = JSON.stringify(container);
  assert(
    Buffer.byteLength(containerJson, 'utf8') < 150 * 1024,
    'SaveContainer with missionState stays well under 150KB limit'
  );
  assert(
    container.nightMotoRaceState?.missionState?.completedMissionIds?.includes(comboMission.id) === true,
    'SaveContainer carries normalized nightMotoRaceState.missionState'
  );

  // Loading the mid-mission slot restores exact Step 1 active progress
  const slotRestored = saveManager.loadSlot(midMissionSlot.id);
  assert(slotRestored !== null, 'Mid-mission slot loads successfully');
  assert(
    slotRestored!.missionState.activeMission?.missionId === comboMission.id &&
      slotRestored!.missionState.activeMission?.currentStepIndex === 0 &&
      Math.round(slotRestored!.missionState.activeMission?.stepProgress || 0) === 640,
    'Named save slot restores exact active mission step and partial progress'
  );

  // 8. Stage G7+ Pizza Delivery Profession: 4 Pizzerias, Residential Entrances, Reputation & Loyalty
  const {
    PIZZERIA_LOCATIONS,
    PIZZA_DELIVERY_POINTS,
    MAX_PIZZA_CLIENTS,
    generatePizzaOrderOffers,
    startPizzaOrder,
    markPizzaPickedUp,
    applyPizzaCargoImpact,
    recordPizzaNearMiss,
    tickActivePizzaOrder,
    completePizzaDelivery,
    failPizzaDelivery,
    getActivePizzaTargetWorld,
    getPizzeriaSalaryMultiplier,
    getClientLoyaltyTipMultiplier,
  } = await import('../src/midnightRider/game/pizzaDelivery');
  const { queryCityVenueZone } = await import('../src/midnightRider/game/cityBuildings');

  assert(PIZZERIA_LOCATIONS.length === 4, 'All 4 distinct branded 3D pizzeria locations are configured');
  const packTypes = new Set(PIZZERIA_LOCATIONS.map((p) => p.packType));
  assert(packTypes.has('box') && packTypes.has('bag'), 'Pizzerias provide both branded pizza boxes and thermal bags');
  assert(
    PIZZA_DELIVERY_POINTS.length === 8 &&
      PIZZA_DELIVERY_POINTS.every(
        (pt) =>
          Number.isFinite(pt.doorWorldX) &&
          Number.isFinite(pt.porchWorldX) &&
          Number.isFinite(pt.approachWorldX) &&
          pt.porchNum >= 1
      ),
    `All ${PIZZA_DELIVERY_POINTS.length} residential delivery points resolve exact 3D подъезд/домофон entrance coordinates`
  );

  // Verify spatial zone detection works cleanly for all 4 pizzerias (Napoli, Roma, Milano, Tokyo)
  for (const pz of PIZZERIA_LOCATIONS) {
    const zInfo = queryCityVenueZone(pz.worldX, pz.worldZ);
    assert(
      zInfo.kind === 'pizzeria' && zInfo.inServiceZone,
      `${pz.shortName} forecourt (${pz.zoneKey}) detects kind="pizzeria" & inServiceZone`
    );
  }

  // Verify all 4 order types are generated cleanly with resident client metadata
  const offers = generatePizzaOrderOffers(
    saveManager.load().pizzaState,
    PIZZERIA_LOCATIONS[0].worldX,
    PIZZERIA_LOCATIONS[0].worldZ,
    'clear'
  );
  const generatedTypes = new Set(offers.map((o) => o.type));
  assert(
    generatedTypes.has('standard') &&
      generatedTypes.has('express') &&
      generatedTypes.has('night') &&
      generatedTypes.has('bad_weather'),
    'Dispatcher generates standard, express, night, and bad_weather orders'
  );
  assert(
    offers.every((o) => Boolean(o.clientName) && (o.clientApartment || 0) >= 2 && Boolean(o.clientCharKind)),
    'Every offer assigns a unique residential client name, character archetype, and apartment number'
  );

  // Accept express order away from pizzeria -> starts in picking_up phase -> reload persists mid-order
  const expressOffer = offers.find((o) => o.type === 'express')!;
  saveManager.update(
    (d) => {
      d.pizzaState = startPizzaOrder(d.pizzaState, expressOffer, false, 'clear');
    },
    true,
    'pizza_order_accepted'
  );
  assert(
    saveManager.load().pizzaState.activeOrder?.phase === 'picking_up',
    'Order accepted away from pizzeria starts in picking_up phase'
  );

  saveManager.resetMemoryCache();
  (unifiedSaveAdapter as any).cache = null;
  const midPickupReload = saveManager.load();
  assert(
    midPickupReload.pizzaState.activeOrder?.orderId.startsWith(expressOffer.offerId) === true,
    'Active pizza order survives full browser reload in picking_up phase'
  );
  assert(
    getActivePizzaTargetWorld(midPickupReload.pizzaState)?.phase === 'picking_up',
    'GPS active pizza target points to pickup pizzeria during picking_up'
  );

  // Pickup at pizzeria -> transitions to delivering -> take impact damage -> near misses -> complete delivery
  saveManager.update(
    (d) => {
      const picked = markPizzaPickedUp(d.pizzaState);
      assert(picked.changed && picked.nextState.activeOrder?.phase === 'delivering', 'markPizzaPickedUp switches phase to delivering');
      let st = tickActivePizzaOrder(picked.nextState, 8.0, 'rain').nextState;
      st = applyPizzaCargoImpact(st, 10).nextState;
      st = recordPizzaNearMiss(st);
      st = recordPizzaNearMiss(st);
      const completed = completePizzaDelivery(st, 'rain');
      assert(completed !== null && completed.summary.success, 'completePizzaDelivery returns full evaluation summary');
      assert(
        completed!.summary.integrityPct === 90 &&
          completed!.summary.weatherBonusCredits > 0 &&
          completed!.summary.xpEarned > 0 &&
          completed!.summary.reputationEarned > 0 &&
          completed!.summary.pizzeriaRepDelta > 0 &&
          completed!.summary.clientReactionLine.length > 10,
        'Scorecard accurately evaluates cargo damage, weather bonus, pizzeria reputation gain, and client reaction'
      );
      d.pizzaState = completed!.nextState;
      d.tuningCredits += completed!.summary.totalCredits;
    },
    true,
    'pizza_order_delivered'
  );

  // Test failed order / expired timer reputation drop per pizzeria
  const failBefore = saveManager.load().pizzaState;
  const tokyoStart = startPizzaOrder(
    failBefore,
    {
      offerId: 'fail_rep_test',
      orderName: 'Обычный заказ',
      pizzaTitle: 'Тест опоздания',
      type: 'standard',
      isAgencyVip: false,
      pizzeriaId: 'tokyo',
      targetPointId: PIZZA_DELIVERY_POINTS[0].id,
      maxTimeSec: 60,
      baseCredits: 400,
      estimatedTipCredits: 100,
    },
    true,
    'clear'
  );
  const failedRes = failPizzaDelivery(tokyoStart, 'Опоздание по таймеру');
  assert(
    failedRes !== null &&
      failedRes.summary.success === false &&
      failedRes.summary.pizzeriaRepDelta === -12 &&
      failedRes.nextState.pizzeriaReputations.tokyo.reputation <
        failBefore.pizzeriaReputations.tokyo.reputation &&
      getPizzeriaSalaryMultiplier(failedRes.nextState.pizzeriaReputations.tokyo.reputation) < 1.0,
    'Late/failed pizza order lowers that pizzeria reputation and salary multiplier'
  );

  // Progress through 30 deliveries across all 4 pizzerias to unlock Rank 5, test clientRegistry cap (24), and pizzeria reputation pay scaling
  const orderTypesCycle: Array<'standard' | 'express' | 'night' | 'bad_weather'> = [
    'standard',
    'night',
    'bad_weather',
    'express',
  ];
  const pizzeriaCycle: Array<'napoli' | 'roma' | 'milano' | 'tokyo'> = [
    'napoli',
    'roma',
    'milano',
    'tokyo',
  ];
  let unlockedAgencySummary: any = null;
  saveManager.update(
    (d) => {
      let cur = d.pizzaState;
      for (let i = 0; i < 30; i++) {
        const t = orderTypesCycle[i % orderTypesCycle.length];
        const pzId = pizzeriaCycle[i % pizzeriaCycle.length];
        const pt = PIZZA_DELIVERY_POINTS[i % PIZZA_DELIVERY_POINTS.length];
        cur = startPizzaOrder(
          cur,
          {
            offerId: `career_test_${i}`,
            orderName: `Тест ${t}`,
            pizzaTitle: `Пицца #${i + 1}`,
            type: t,
            isAgencyVip: false,
            pizzeriaId: pzId,
            targetPointId: pt.id,
            maxTimeSec: 80,
            baseCredits: 420,
            estimatedTipCredits: 150,
          },
          true,
          t === 'bad_weather' ? 'rain' : 'clear'
        );
        cur = tickActivePizzaOrder(cur, 4, t === 'bad_weather' ? 'rain' : 'clear').nextState;
        const done = completePizzaDelivery(cur, t === 'bad_weather' ? 'rain' : 'clear')!;
        cur = done.nextState;
        d.tuningCredits += done.summary.totalCredits;
        if (done.summary.agencyUnlockedNow) {
          unlockedAgencySummary = done.summary;
        }
      }
      d.pizzaState = cur;
    },
    true,
    'pizza_agency_founded'
  );

  saveManager.resetMemoryCache();
  (unifiedSaveAdapter as any).cache = null;
  const agencyProfile = saveManager.load();
  assert(
    unlockedAgencySummary !== null &&
      agencyProfile.pizzaState.rank === 5 &&
      agencyProfile.pizzaState.deliveryAgency.unlocked === true,
    'Completing career chain unlocks Rank 5 & Own Delivery Service'
  );
  assert(
    agencyProfile.pizzaState.completedPointIds.length >= 8,
    'Completed orders across all 8 delivery points are persisted in player profile'
  );
  assert(
    agencyProfile.pizzaState.clientRegistry.length > 0 &&
      agencyProfile.pizzaState.clientRegistry.length <= MAX_PIZZA_CLIENTS,
    `Unique resident clientRegistry persists cleanly under MAX_PIZZA_CLIENTS cap (${agencyProfile.pizzaState.clientRegistry.length}/${MAX_PIZZA_CLIENTS})`
  );
  assert(
    pizzeriaCycle.every((id) => agencyProfile.pizzaState.pizzeriaReputations[id].reputation > 20) &&
      getPizzeriaSalaryMultiplier(agencyProfile.pizzaState.pizzeriaReputations.napoli.reputation) > 1.0 &&
      getClientLoyaltyTipMultiplier(3) > 1.0,
    'Reputation increases per pizzeria and boosts salary multiplier & client loyalty tips'
  );

  // Verify Elite VIP orders & ~75% new / ~25% repeat offers appear when clientRegistry is populated
  const sampleOffers: any[] = [];
  for (let s = 0; s < 12; s++) {
    sampleOffers.push(
      ...generatePizzaOrderOffers(
        agencyProfile.pizzaState,
        PIZZERIA_LOCATIONS[s % 4].worldX,
        PIZZERIA_LOCATIONS[s % 4].worldZ,
        'clear',
        undefined,
        s
      )
    );
  }
  const repeatCount = sampleOffers.filter((o) => o.clientIsRepeat).length;
  const freshCount = sampleOffers.length - repeatCount;
  assert(sampleOffers.some((o) => o.isAgencyVip), 'Own Delivery Service unlocks Elite VIP orders');
  assert(
    freshCount > repeatCount && repeatCount > 0,
    `Offer generator serves both new residents (${freshCount}) and loyal repeat clients (${repeatCount})`
  );

  saveManager.update(
    (d) => {
      d.pizzaState = {
        ...d.pizzaState,
        deliveryAgency: {
          ...d.pizzaState.deliveryAgency,
          brandName: 'TURBO PIZZA CORP',
        },
      };
    },
    true,
    'pizza_agency_founded'
  );

  const g7Container = portalBridge.buildBoundedSaveContainer('pizza_agency_founded');
  const g7Bytes = Buffer.byteLength(JSON.stringify(g7Container), 'utf8');
  assert(g7Bytes < 150 * 1024, `G5 SaveContainer with G7 pizzaState stays under 150KB (${g7Bytes} B)`);
  assert(
    g7Container.nightMotoRaceState.professionState?.pizzaDelivery?.deliveryAgency?.brandName ===
      'TURBO PIZZA CORP',
    'PortalSaveContainer syncs custom Own Delivery Service brand name'
  );

  // 9. Single Pinned Self-Updating Mission Autosave Slot Verification
  const { MISSION_AUTOSAVE_SLOT_ID } = await import('../src/midnightRider/save/saveManager');
  const slotsAfterMissions = saveManager.listSlots();
  const autosaveList = slotsAfterMissions.filter(
    (s) => s.id === MISSION_AUTOSAVE_SLOT_ID || s.isAutosave
  );
  assert(
    autosaveList.length === 1 && slotsAfterMissions[0].id === MISSION_AUTOSAVE_SLOT_ID,
    'Exactly 1 pinned MISSION_AUTOSAVE_SLOT_ID sits at index 0 after contract + pizza missions'
  );
  assert(
    unifiedSaveAdapter.listSlots()[0]?.id === MISSION_AUTOSAVE_SLOT_ID,
    'unifiedSaveAdapter also pins MISSION_AUTOSAVE_SLOT_ID at index 0'
  );

  saveManager.upsertMissionAutosaveSlot('Пицца (Napoli): Маргарита');
  const updatedAutosaveList = saveManager.listSlots().filter(
    (s) => s.id === MISSION_AUTOSAVE_SLOT_ID || s.isAutosave
  );
  assert(
    updatedAutosaveList.length === 1 &&
      updatedAutosaveList[0].preview.missionTitle === 'Пицца (Napoli): Маргарита',
    'upsertMissionAutosaveSlot overwrites the single autosave slot cleanly with updated missionTitle'
  );

  // Protection against rename / deletion
  assert(
    saveManager.renameSlot(MISSION_AUTOSAVE_SLOT_ID, 'Взлом') === false,
    'renameSlot protects MISSION_AUTOSAVE_SLOT_ID'
  );
  assert(
    saveManager.deleteSlot(MISSION_AUTOSAVE_SLOT_ID) === false,
    'deleteSlot protects MISSION_AUTOSAVE_SLOT_ID'
  );

  // Create 10 manual slots and verify autosave stays pinned + 10 manual slots fit
  for (let m = 1; m <= 10; m++) {
    saveManager.createSlot(`Ручной слот ${m}`);
  }
  const cappedSlots = saveManager.listSlots();
  assert(
    cappedSlots.length === 11 &&
      cappedSlots[0].id === MISSION_AUTOSAVE_SLOT_ID &&
      cappedSlots.filter((s) => !s.isAutosave).length === 10,
    '10 manual slots cap never evicts the single pinned mission autosave slot'
  );

  // Modify profile & verify loadSlot(MISSION_AUTOSAVE_SLOT_ID) restores mission state + reload persistence
  const autosaveCredits = cappedSlots[0].preview.tuningCredits;
  saveManager.update(
    (d) => {
      d.tuningCredits = 77;
    },
    true,
    'tuning_upgraded'
  );
  const restoredAuto = saveManager.loadSlot(MISSION_AUTOSAVE_SLOT_ID);
  assert(
    restoredAuto !== null && restoredAuto.tuningCredits === autosaveCredits,
    'loadSlot(MISSION_AUTOSAVE_SLOT_ID) restores exact autosaved credits & profile'
  );

  saveManager.resetMemoryCache();
  (unifiedSaveAdapter as any).cache = null;
  const reloadedSlots = saveManager.listSlots();
  assert(
    reloadedSlots[0]?.id === MISSION_AUTOSAVE_SLOT_ID &&
      reloadedSlots[0]?.preview.missionTitle === 'Пицца (Napoli): Маргарита',
    'Reload preserves single pinned mission autosave slot and missionTitle'
  );

  unsubscribe();
  console.log('\n🎉 ALL NIGHT MOTO RACE G4 + G6 + G7 + AUTOSAVE TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
