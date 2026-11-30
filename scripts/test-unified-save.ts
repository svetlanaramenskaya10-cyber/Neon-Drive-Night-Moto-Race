import {
  UnifiedSaveAdapter,
  ISaveStorageAdapter,
  UNIFIED_SAVE_KEY,
  UNIFIED_SAVE_TMP_KEY,
  UNIFIED_SAVE_BACKUP_KEY,
  UNIFIED_MIGRATION_FLAG_KEY,
  LEGACY_CAR_SAVE_KEY,
  LEGACY_CAR_SLOTS_KEY,
  LEGACY_MOTO_PRIMARY_KEY,
} from '../src/save/unifiedSaveAdapter';

class MemoryStorage implements ISaveStorageAdapter {
  private map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${msg}`);
  }
}

async function runTests() {
  console.log('--- STARTING UNIFIED SAVE ARCHITECTURE TEST SUITE ---\n');

  // ==========================================
  // CASE 1: Existing Neon Drift garage data remains unchanged
  // ==========================================
  console.log('[TEST 1] Existing Neon Drift garage data remains unchanged');
  const storage1 = new MemoryStorage();
  const legacyCarSave = {
    gameId: 'playgamefree-neon-drift',
    schemaVersion: 2,
    savedAt: 1731000000000,
    userId: 'guest_pilot',
    payload: {
      garage: {
        selectedCar: 'gtr_r35',
        unlockedCars: ['lada_cyber', 'ae86_neo', 'bmw_m3_cyber', 'gtr_r35'],
        carPaint: { gtr_r35: { body: '#ff0055', neon: '#00ffff' } },
        carVisuals: { gtr_r35: { body: '#ff0055', neon: '#00ffff', spoilers: 'drift_wing' } },
      },
      economy: {
        coins: 245000,
        usdCount: 15,
        eurCount: 8,
        btcCount: 2,
      },
      upgrades: {
        engine: 4,
        turbo: 3,
        transmission: 3,
        suspension: 4,
        nitro: 5,
        tires: 4,
        brakes: 3,
        magnet: 2,
      },
      content: {
        selectedBiome: 'night_city',
        selectedStage: 3,
        claimedMissions: ['mission_first_win', 'mission_100k_drift'],
      },
      session: {
        bestDistance: 4500,
        racesWon: 12,
        bestDriftScore: 125000,
        totalJumps: 25,
        totalNearMisses: 34,
      },
      settings: {
        lang: 'ru',
        soundMuted: false,
        musicMuted: true,
        cameraMode: 'chase',
      },
    },
    meta: {
      hasProgress: true,
      currentMode: 'garage',
      selectedCarId: 'gtr_r35',
      coins: 245000,
      totalRaces: 12,
      lastSavedReadable: '11/7/2026',
    },
  };
  storage1.setItem(LEGACY_CAR_SAVE_KEY, JSON.stringify(legacyCarSave));

  const adapter1 = new UnifiedSaveAdapter(storage1);
  const profile1 = adapter1.loadUnifiedProfile();

  assert(profile1.neonDriftState.selectedCar === 'gtr_r35', 'Selected car matches gtr_r35');
  assert(profile1.neonDriftState.unlockedCars.includes('gtr_r35'), 'gtr_r35 is in unlockedCars');
  assert(profile1.neonDriftState.coins === 245000, 'Coins match 245,000');
  assert(profile1.neonDriftState.usdCount === 15, 'USD matches 15');
  assert(profile1.neonDriftState.upgrades.engine === 4, 'Engine upgrade level matches 4');
  assert(profile1.neonDriftState.upgrades.nitro === 5, 'Nitro upgrade level matches 5');
  assert(profile1.neonDriftState.raceStats.bestDriftScore === 125000, 'Best drift score matches 125,000');
  assert(profile1.neonDriftState.claimedMissions.includes('mission_100k_drift'), 'Claimed mission preserved');
  assert(storage1.getItem(LEGACY_CAR_SAVE_KEY) !== null, 'Legacy car save key is NEVER deleted');

  // ==========================================
  // CASE 2: Existing Neon Drift named slots remain available
  // ==========================================
  console.log('\n[TEST 2] Existing Neon Drift named slots remain available');
  const legacySlots = [
    {
      id: 'slot_123',
      name: 'Before Boss Stage',
      userId: 'guest_pilot',
      savedAt: 1731010000000,
      preview: {
        carName: 'Nissan GT-R R35',
        coins: 245000,
        distanceMeters: 3800,
        dateFormatted: 'Nov 7',
        timeFormatted: '22:15',
        hasCheckpoint: true,
      },
      checkpoint: {
        mode: 'cyber_track',
        distanceMeters: 3800,
        speedKmh: 240,
        hullHp: 90,
      },
      container: legacyCarSave,
    },
  ];
  storage1.setItem(LEGACY_CAR_SLOTS_KEY, JSON.stringify(legacySlots));
  const migratedSlotsProfile = adapter1.migrateLegacySaves();
  assert(migratedSlotsProfile.slots.length >= 1, 'Slots list has at least 1 slot');
  assert(migratedSlotsProfile.slots[0].id === 'slot_123', 'Slot ID slot_123 preserved');
  assert(migratedSlotsProfile.slots[0].preview.distance === 3800, 'Slot checkpoint preview distance preserved');
  assert(storage1.getItem(LEGACY_CAR_SLOTS_KEY) !== null, 'Legacy slots key is NEVER deleted');

  // ==========================================
  // CASE 3: Existing Night Moto Race bike and tuning data remains unchanged
  // ==========================================
  console.log('\n[TEST 3] Existing Night Moto Race bike and tuning data remains unchanged');
  const storage3 = new MemoryStorage();
  const legacyMotoSave = {
    schemaVersion: 2,
    savedAt: 1731020000000,
    bestDistance: 7420,
    totalNearMisses: 42,
    selectedBike: 'shinobi',
    bikePaints: {
      shinobi: { bodyHex: '#ff3366', neonHex: '#00ffee' },
    },
    tuningCredits: 18400,
    ownedTires: ['street_sport', 'track_slick'],
    equippedTire: 'track_slick',
    ownedShowroomCars: [1, 3],
    upgradeLevels: { engine: 3, transmission: 2, brakes: 3, armor: 1 },
    settings: {
      soundEnabled: true,
      musicEnabled: false,
      cameraMode: 'cockpit',
      dashboardStyle: 'moto_neon',
      weatherPreset: 'fog',
      transmissionMode: 'manual',
    },
    leaderboard: [
      { rank: 1, name: 'ВЫ (ПИЛОТ)', bike: 'Shinobi Type-R', score: 55000, distance: 7420, topSpeed: 295 },
    ],
  };
  storage3.setItem(LEGACY_MOTO_PRIMARY_KEY, JSON.stringify(legacyMotoSave));

  const adapter3 = new UnifiedSaveAdapter(storage3);
  const profile3 = adapter3.loadUnifiedProfile();

  assert(profile3.nightMotoRaceState.selectedBike === 'shinobi', 'Selected bike matches shinobi');
  assert(profile3.nightMotoRaceState.tuningCredits === 18400, 'Tuning credits match 18,400');
  assert(profile3.nightMotoRaceState.stats.bestDistance === 7420, 'Best distance matches 7420');
  assert(profile3.nightMotoRaceState.stats.totalNearMisses === 42, 'Near misses match 42');
  assert(profile3.nightMotoRaceState.equippedTire === 'track_slick', 'Equipped tire matches track_slick');
  assert(profile3.nightMotoRaceState.upgradeLevels.engine === 3, 'Bike engine upgrade level matches 3');
  assert(profile3.nightMotoRaceState.dashboardStyle === 'moto_neon', 'Dashboard style matches moto_neon');
  assert(profile3.nightMotoRaceState.gearboxMode === 'manual', 'Gearbox mode matches manual');
  assert(storage3.getItem(LEGACY_MOTO_PRIMARY_KEY) !== null, 'Legacy moto key is NEVER deleted');

  // ==========================================
  // CASE 4: Reloading the page restores both modes
  // ==========================================
  console.log('\n[TEST 4] Reloading the page restores both modes');
  const storage4 = new MemoryStorage();
  storage4.setItem(LEGACY_CAR_SAVE_KEY, JSON.stringify(legacyCarSave));
  storage4.setItem(LEGACY_MOTO_PRIMARY_KEY, JSON.stringify(legacyMotoSave));

  // First session
  const adapterSession1 = new UnifiedSaveAdapter(storage4);
  const profSession1 = adapterSession1.loadUnifiedProfile();
  profSession1.neonDriftState.coins += 5000;
  profSession1.nightMotoRaceState.tuningCredits += 1200;
  adapterSession1.saveUnifiedProfile('session1_end', true);
  adapterSession1.flush();

  // Simulate complete page reload: fresh adapter reading disk
  const adapterSession2 = new UnifiedSaveAdapter(storage4);
  const profSession2 = adapterSession2.loadUnifiedProfile();

  assert(profSession2.neonDriftState.coins === 250000, 'Reloaded: Car coins incremented and restored');
  assert(profSession2.nightMotoRaceState.tuningCredits === 19600, 'Reloaded: Moto credits incremented and restored');
  assert(profSession2.neonDriftState.selectedCar === 'gtr_r35', 'Reloaded: Car selection intact');
  assert(profSession2.nightMotoRaceState.selectedBike === 'shinobi', 'Reloaded: Bike selection intact');

  // ==========================================
  // CASE 5: Migration can run twice without duplicating data
  // ==========================================
  console.log('\n[TEST 5] Migration can run twice without duplicating data');
  const storage5 = new MemoryStorage();
  storage5.setItem(LEGACY_CAR_SAVE_KEY, JSON.stringify(legacyCarSave));
  storage5.setItem(LEGACY_CAR_SLOTS_KEY, JSON.stringify(legacySlots));
  storage5.setItem(LEGACY_MOTO_PRIMARY_KEY, JSON.stringify(legacyMotoSave));

  const adapter5 = new UnifiedSaveAdapter(storage5);
  const m1 = adapter5.migrateLegacySaves();
  const slotCount1 = m1.slots.length;
  const carCount1 = m1.neonDriftState.unlockedCars.length;
  const coins1 = m1.neonDriftState.coins;

  // Run migration second time
  const m2 = adapter5.migrateLegacySaves();
  const slotCount2 = m2.slots.length;
  const carCount2 = m2.neonDriftState.unlockedCars.length;
  const coins2 = m2.neonDriftState.coins;

  assert(slotCount1 === slotCount2, `Slots not duplicated: ${slotCount1} === ${slotCount2}`);
  assert(carCount1 === carCount2, `Unlocked cars not duplicated: ${carCount1} === ${carCount2}`);
  assert(coins1 === coins2, `Coins not multiplied: ${coins1} === ${coins2}`);

  // ==========================================
  // CASE 6: Corrupted data does not destroy the valid backup
  // ==========================================
  console.log('\n[TEST 6] Corrupted data does not destroy the valid backup');
  const storage6 = new MemoryStorage();
  const adapter6 = new UnifiedSaveAdapter(storage6);
  const validProfile = adapter6.loadUnifiedProfile();
  validProfile.neonDriftState.coins = 999999;
  validProfile.nightMotoRaceState.tuningCredits = 77777;
  adapter6.saveUnifiedProfile('good_save', true);
  adapter6.flush();

  const backupBeforeCorruption = storage6.getItem(UNIFIED_SAVE_BACKUP_KEY);
  assert(backupBeforeCorruption !== null, 'Backup key was written');

  // Now simulate sudden corruption of primary key (e.g. disk write interruption)
  storage6.setItem(UNIFIED_SAVE_KEY, '{"schemaVersion":3,"corrupt_truncated_json');

  // Create new adapter instance
  const recoveryAdapter = new UnifiedSaveAdapter(storage6);
  const recoveredProfile = recoveryAdapter.loadUnifiedProfile();

  assert(recoveredProfile.neonDriftState.coins === 999999, 'Recovered car coins from valid backup');
  assert(recoveredProfile.nightMotoRaceState.tuningCredits === 77777, 'Recovered moto tuning credits from valid backup');
  assert(storage6.getItem(UNIFIED_SAVE_KEY) !== null, 'Primary key repaired from backup');

  // ==========================================
  // CASE 7: Neon Drift and Night Moto Race do not overwrite each other
  // ==========================================
  console.log('\n[TEST 7] Neon Drift and Night Moto Race do not overwrite each other');
  const storage7 = new MemoryStorage();
  const adapter7 = new UnifiedSaveAdapter(storage7);
  const profile7 = adapter7.loadUnifiedProfile();

  // Mode 1: Update Neon Drift
  profile7.activeMode = 'neon_drift';
  profile7.neonDriftState.selectedCar = 'bmw_m3_cyber';
  profile7.neonDriftState.coins = 45000;
  if (!profile7.neonDriftState.unlockedCars.includes('bmw_m3_cyber')) {
    profile7.neonDriftState.unlockedCars.push('bmw_m3_cyber');
  }
  adapter7.saveUnifiedProfile('car_update', true);

  // Verify Night Moto state was not wiped or reset
  const afterCar = adapter7.loadUnifiedProfile();
  assert(afterCar.neonDriftState.selectedCar === 'bmw_m3_cyber', 'Car selected is bmw_m3_cyber');
  assert(afterCar.neonDriftState.coins === 45000, 'Car coins are 45,000');
  assert(afterCar.nightMotoRaceState.selectedBike === 'kusanagi', 'Moto selected bike remained kusanagi default');
  assert(afterCar.nightMotoRaceState.tuningCredits === 3500, 'Moto credits remained 3,500 intact');

  // Mode 2: Update Night Moto
  afterCar.activeMode = 'night_moto';
  afterCar.nightMotoRaceState.selectedBike = 'caliburn' as any;
  afterCar.nightMotoRaceState.tuningCredits = 12000;
  afterCar.nightMotoRaceState.stats.bestDistance = 9900;
  adapter7.saveUnifiedProfile('moto_update', true);

  // Verify Neon Drift was not wiped or reset
  const afterMoto = adapter7.loadUnifiedProfile();
  assert(afterMoto.nightMotoRaceState.selectedBike === 'caliburn', 'Moto bike updated to caliburn');
  assert(afterMoto.nightMotoRaceState.tuningCredits === 12000, 'Moto credits updated to 12,000');
  assert(afterMoto.neonDriftState.selectedCar === 'bmw_m3_cyber', 'Neon drift car is still bmw_m3_cyber');
  assert(afterMoto.neonDriftState.coins === 45000, 'Neon drift coins are still 45,000');
  assert(afterMoto.neonDriftState.unlockedCars.includes('bmw_m3_cyber'), 'Neon drift unlocked cars still has bmw_m3_cyber');

  console.log('\n✨ ALL 7 VERIFICATION CASES PASSED SUCCESSFULLY! ✨\n');
}

runTests().catch((err) => {
  console.error('Fatal error running tests:', err);
  process.exit(1);
});
