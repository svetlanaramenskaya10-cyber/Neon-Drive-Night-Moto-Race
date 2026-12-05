/**
 * Automated Invariant & Spatial Audit Suite for Urban Life NPCs, Food Kiosks,
 * Seating Grounding, and Zero-Morphing Customer Pipelines.
 *
 * Run: npx tsx scripts/audit-urban-life.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  LANDSCAPE_TEMPLATE_COUNT,
  getTemplateActivitySpecs,
  getBlockLandscapeColliders,
  getNearbyBlockActivityAnchors,
  getActivityAdjacentBenchSeats,
  type BlockActivityKind,
  type BlockActivityAnchor,
  type BlockLocalCollider,
} from '../src/midnightRider/game/streetProps';
import {
  ACTIVITY_BUILD_QUEUE,
  AQUAPARK_GUESTS_PER_BLOCK,
  AQUAPARK_QUAY_X_OFFSET,
  AQUAPARK_QUAY_X_THICKNESS,
  AQUAPARK_QUAY_Z_OFFSET,
  AQUAPARK_QUAY_Z_THICKNESS,
  AQUAPARK_WATER_BASE_Y,
  AQUAPARK_WATER_DEPTH,
  AQUAPARK_WATER_WIDTH,
  AQUAPARK_WAVE_MAX_AMPLITUDE,
  BLOCK_ACTIVITY_VISIBILITY_DIST,
  BURGER_CUSTOMERS_PER_VENUE,
  HOTDOG_CUSTOMERS_PER_KIOSK,
  HOTDOG_FRONT_APRON_Z,
  MIN_WALK_ACTUAL_SPEED_MPS,
  MOBILE_TERMINAL_OUTCOME_CYCLE,
  PORCH_CHORE_ROLES,
  POSTMAN_ROUTE_COUNT,
  SCOOTER_RIDERS_PER_STATION,
  SUPERMARKET_SHOPPERS_PER_STORE,
  computeDynamicSeatedLocalY,
  computeGroundSquatLocalY,
  computePreSeatedLocalY,
  getCharacterAppearanceKey,
} from '../src/midnightRider/game/urbanLifeInvariants';
import {
  AQUAPARK_AND_LUNAPARK_NAMED_GUESTS,
  COURTYARD_NAMED_CREW,
  HOTDOG_NAMED_CUSTOMERS,
  MOBILE_TERMINAL_NAMED_CUSTOMERS,
  NAMED_CITIZENS_REGISTRY,
  PATROL_AND_POSTMAN_NAMED,
  PORCH_CHORE_NAMED_RESIDENTS,
  SCOOTER_NAMED_RIDERS,
  SUPERMARKET_AND_CAFE_NAMED_GUESTS,
  type CitizenRegistryCategory,
} from '../src/midnightRider/game/namedCitizensRegistry';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    console.error(`❌ AUDIT FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

function isPointInsideCollider(lx: number, lz: number, c: BlockLocalCollider, pad = 0.08): boolean {
  const dx = lx - c.lx;
  const dz = lz - c.lz;
  const cosR = Math.cos(c.rotY);
  const sinR = Math.sin(c.rotY);
  // Inverse rotation of block-local (dx, dz) into collider local frame
  const localX = dx * cosR - dz * sinR;
  const localZ = dx * sinR + dz * cosR;
  return Math.abs(localX) <= c.halfW + pad && Math.abs(localZ) <= c.halfD + pad;
}

function runAudit(): void {
  console.log('--- STARTING URBAN LIFE INVARIANT AUDIT ---\n');

  // ---------------------------------------------------------------------------
  // 1. KINEMATIC GROUNDING & APPEARANCE KEY UNIT CHECKS
  // ---------------------------------------------------------------------------
  const preSeatY = computePreSeatedLocalY(0.5, 1.0);
  assert(Math.abs(preSeatY - 0.062) < 1e-6, `computePreSeatedLocalY(0.5, 1.0) === 0.062 (got ${preSeatY.toFixed(4)})`);

  const dynSeatY = computeDynamicSeatedLocalY(0.5, 1.0);
  assert(Math.abs(dynSeatY - -0.3) < 1e-6, `computeDynamicSeatedLocalY(0.5, 1.0) === -0.300 (got ${dynSeatY.toFixed(4)})`);

  const chalkScale = 0.72;
  const chalkHip = -1.42;
  const chalkKnee = 1.48;
  const chalkY = computeGroundSquatLocalY(0.02, chalkScale, chalkHip, chalkKnee);
  const footWorldY =
    chalkY + (0.86 - 0.385 * Math.cos(chalkHip) - 0.474 * Math.cos(chalkHip + chalkKnee)) * chalkScale;
  assert(
    Math.abs(footWorldY - 0.02) < 1e-6,
    `computeGroundSquatLocalY plants chalkBoy soles cleanly at groundY=0.02 (footWorldY=${footWorldY.toFixed(6)})`
  );

  const keyA = getCharacterAppearanceKey({ kind: 'citizen', seed: 101, leftProp: 'phone', hasBackpack: true });
  const keyB = getCharacterAppearanceKey({ kind: 'citizen', seed: 102, leftProp: 'phone', hasBackpack: true });
  const keyC = getCharacterAppearanceKey({ kind: 'woman', seed: 101, leftProp: 'phone', hasBackpack: true });
  const keyD = getCharacterAppearanceKey({ kind: 'citizen', seed: 101, leftProp: 'none', hasBackpack: true });
  assert(
    keyA !== keyB && keyA !== keyC && keyA !== keyD,
    'getCharacterAppearanceKey distinguishes kind, seed, and leftProp uniquely'
  );

  assert(
    BLOCK_ACTIVITY_VISIBILITY_DIST >= 170 && BLOCK_ACTIVITY_VISIBILITY_DIST <= 200,
    `BLOCK_ACTIVITY_VISIBILITY_DIST (${BLOCK_ACTIVITY_VISIBILITY_DIST}m) covers visible sidewalk radius cleanly`
  );

  // ---------------------------------------------------------------------------
  // 2. EXHAUSTIVE 3x3 NEIGHBORHOOD DEMAND vs ACTIVITY_BUILD_QUEUE CAPACITY
  // ---------------------------------------------------------------------------
  const poolCounts = new Map<BlockActivityKind, number>();
  for (const kind of ACTIVITY_BUILD_QUEUE) {
    poolCounts.set(kind, (poolCounts.get(kind) ?? 0) + 1);
  }

  const maxDemand = new Map<BlockActivityKind, number>();
  for (let t = 0; t < LANDSCAPE_TEMPLATE_COUNT; t++) {
    for (const s of getTemplateActivitySpecs(t)) {
      if (s.kind !== 'pergola_fountain' && !maxDemand.has(s.kind)) {
        maxDemand.set(s.kind, 0);
      }
    }
  }

  const maxScanRange = 260 * 6;
  const step = 26;
  let samplePoints = 0;
  for (let px = -260; px <= maxScanRange; px += step) {
    for (let pz = -260; pz <= maxScanRange; pz += step) {
      samplePoints++;
      const anchors = getNearbyBlockActivityAnchors(px, pz, 185);
      const localCount = new Map<BlockActivityKind, number>();
      for (const a of anchors) {
        localCount.set(a.kind, (localCount.get(a.kind) ?? 0) + 1);
      }
      for (const [k, cnt] of localCount.entries()) {
        if (cnt > (maxDemand.get(k) ?? 0)) {
          maxDemand.set(k, cnt);
        }
      }
    }
  }

  console.log(`Scanned ${samplePoints} grid sample positions across 185m 3x3 neighborhood window:`);
  let allPoolsSufficient = true;
  for (const [kind, demand] of Array.from(maxDemand.entries()).sort((a, b) => b[1] - a[1])) {
    const supply = poolCounts.get(kind) ?? 0;
    const ok = supply >= demand;
    if (!ok) allPoolsSufficient = false;
    console.log(
      `   ${ok ? '✔' : '✖'} ${kind.padEnd(26)} | maxDemand@185m=${String(demand).padStart(2)} | poolSupply=${String(supply).padStart(2)}`
    );
  }
  assert(
    allPoolsSufficient,
    'Every BlockActivityKind has ACTIVITY_BUILD_QUEUE capacity >= worst-case 185m 3x3 neighborhood demand'
  );

  // ---------------------------------------------------------------------------
  // 3. BENCH GEOMETRY & COLLIDER ALIGNMENT ACROSS ALL 12 BLOCK TEMPLATES
  // ---------------------------------------------------------------------------
  let checkedBenchSeats = 0;
  for (let t = 0; t < LANDSCAPE_TEMPLATE_COUNT; t++) {
    const specs = getTemplateActivitySpecs(t);
    const colliders = getBlockLandscapeColliders(t);
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      if (s.kind !== 'hotdog_stand' && s.kind !== 'mobile_payment_terminal') continue;

      const anchor: BlockActivityAnchor = {
        key: `tmpl-${t}-${i}`,
        kind: s.kind,
        worldX: 130 + s.lx,
        worldZ: 130 + s.lz,
        rotY: s.rotY,
        cosR: Math.cos(s.rotY),
        sinR: Math.sin(s.rotY),
        variant: s.variant,
      };
      const seats = getActivityAdjacentBenchSeats(anchor);
      if (seats.length !== 4) {
        console.error(`❌ AUDIT FAILED: Template ${t} ${s.kind} provides ${seats.length} bench seats (expected 4)`);
        process.exit(1);
      }

      const expectedLabel = s.kind === 'hotdog_stand' ? 'СКАМЬЯ У КИОСКА' : 'СКАМЬЯ У ТЕРМИНАЛА ОПЛАТЫ';
      const matchingColliders = colliders.filter((c) => c.label.includes(expectedLabel));
      if (matchingColliders.length < 2) {
        console.error(`❌ AUDIT FAILED: Template ${t} ${s.kind} exposes < 2 matching colliders (${expectedLabel})`);
        process.exit(1);
      }

      for (const seat of seats) {
        checkedBenchSeats++;
        if (Math.abs(seat.seatTopY - 0.5) >= 1e-6) {
          console.error(`❌ AUDIT FAILED: Seat ${seat.seatKey} seatTopY=${seat.seatTopY} !== 0.50m`);
          process.exit(1);
        }
        const localSeatX = seat.worldX - 130;
        const localSeatZ = seat.worldZ - 130;
        const hitsBenchCollider = matchingColliders.some((c) => isPointInsideCollider(localSeatX, localSeatZ, c, 0.08));
        if (!hitsBenchCollider) {
          console.error(
            `❌ AUDIT FAILED: Seat ${seat.seatKey} at block-local (${localSeatX.toFixed(2)}, ${localSeatZ.toFixed(2)}) misses '${expectedLabel}' mesh collider`
          );
          process.exit(1);
        }
      }
    }
  }
  assert(
    checkedBenchSeats === 240,
    `Verified seatTopY === 0.50m and physical collider alignment for all ${checkedBenchSeats} sidewalk bench seats across ${LANDSCAPE_TEMPLATE_COUNT} templates`
  );

  // ---------------------------------------------------------------------------
  // 4. STATIC SOURCE INVARIANTS (ZERO REGRESSIONS)
  // ---------------------------------------------------------------------------
  const rootDir = process.cwd();
  const streetPropsSrc = fs.readFileSync(path.join(rootDir, 'src/midnightRider/game/streetProps.ts'), 'utf8');
  const urbanLifeSrc = fs.readFileSync(path.join(rootDir, 'src/midnightRider/game/urbanLife.ts'), 'utf8');

  assert(
    !/appendFoodTruck|appendStreetKiosk/.test(streetPropsSrc),
    'streetProps.ts contains zero static vendorless food booths (appendFoodTruck/appendStreetKiosk removed)'
  );
  assert(
    !/if\s*\(\s*distAct\s*>\s*142\s*\)/.test(urbanLifeSrc),
    'urbanLife.ts contains no premature distAct > 142 animation freeze cutoff'
  );
  assert(
    urbanLifeSrc.includes('BLOCK_ACTIVITY_VISIBILITY_DIST') &&
      urbanLifeSrc.includes('from \'./urbanLifeInvariants\''),
    'urbanLife.ts consumes shared invariants & BLOCK_ACTIVITY_VISIBILITY_DIST from urbanLifeInvariants.ts'
  );

  // Verify every dispatchServedBuyer(...) invocation passes `.appearance`
  const dispatchCalls =
    urbanLifeSrc.match(/(?<!const\s)\bdispatchServedBuyer\(([^)]+)\)/g) ?? [];
  assert(dispatchCalls.length >= 4, `Found ${dispatchCalls.length} dispatchServedBuyer(...) call sites`);
  for (const call of dispatchCalls) {
    assert(
      call.includes('.appearance'),
      `dispatchServedBuyer call preserves appearance: ${call.replace(/\s+/g, ' ')}`
    );
  }

  // Verify chalkBoy grounding invariants
  assert(
    urbanLifeSrc.includes('computeGroundSquatLocalY(0.02, chalkBoy.baseScale, -1.42, 1.48)'),
    'chalkBoy uses calibrated full-squat computeGroundSquatLocalY(0.02, chalkBoy.baseScale, -1.42, 1.48)'
  );
  assert(
    !/chalkBoy\.leftLeg\.rotation\.x\s*=\s*-1\.18/.test(urbanLifeSrc) &&
      !/chalkBoy\.leftKnee\.rotation\.x\s*=\s*1\.38/.test(urbanLifeSrc),
    'Old mid-air chalkBoy (-1.18 / 1.38) pose literals do not exist'
  );

  // Verify no scattered pre-seated / dynamic-seated magic numbers in urbanLife.ts
  assert(
    !/0\.438\s*\*/.test(urbanLifeSrc),
    'No raw 0.438 * magic seat offset duplicated in urbanLife.ts (uses computePreSeatedLocalY)'
  );
  assert(
    !/-?\s*0\.80?\s*\*\s*\w*\.baseScale/.test(urbanLifeSrc),
    'No raw 0.80 * baseScale magic seat offset duplicated in urbanLife.ts (uses computeDynamicSeatedLocalY)'
  );
  assert(
    !/const ACTIVITY_BUILD_QUEUE\s*:/.test(urbanLifeSrc),
    'ACTIVITY_BUILD_QUEUE is not redeclared inline in urbanLife.ts'
  );

  // ---------------------------------------------------------------------------
  // 5. ENCLOSED AQUAPARK BASIN CONTAINMENT & HEIGHT INVARIANTS (bz = 2)
  // ---------------------------------------------------------------------------
  const maxWaterCrestY = AQUAPARK_WATER_BASE_Y + AQUAPARK_WAVE_MAX_AMPLITUDE;
  assert(
    maxWaterCrestY < 0,
    `Aquapark water crest (${maxWaterCrestY.toFixed(3)}m) stays strictly below road Y=0.0m`
  );
  const innerQuayWallX = AQUAPARK_QUAY_X_OFFSET - AQUAPARK_QUAY_X_THICKNESS * 0.5;
  const innerQuayWallZ = AQUAPARK_QUAY_Z_OFFSET - AQUAPARK_QUAY_Z_THICKNESS * 0.5;
  assert(
    AQUAPARK_WATER_WIDTH * 0.5 <= innerQuayWallX + 1e-6 &&
      AQUAPARK_WATER_DEPTH * 0.5 <= innerQuayWallZ + 1e-6,
    `Aquapark water basin (${AQUAPARK_WATER_WIDTH}x${AQUAPARK_WATER_DEPTH}m) stays sealed inside 4-sided stone walls (±${innerQuayWallX}m, ±${innerQuayWallZ}m)`
  );

  const envSrc = fs.readFileSync(path.join(rootDir, 'src/midnightRider/game/environment.ts'), 'utf8');
  assert(
    envSrc.includes('AQUAPARK_WATER_BASE_Y') && !envSrc.includes('PlaneGeometry(264, 212'),
    'environment.ts uses enclosed AQUAPARK_* geometry instead of overflowing 264x212 canal plane'
  );

  // ---------------------------------------------------------------------------
  // 6. NAMED NPC REGISTRY, 10-CUSTOMER 3/3/3/1 TERMINAL SPLIT & EMERGENCY CREWS
  // ---------------------------------------------------------------------------
  assert(
    MOBILE_TERMINAL_OUTCOME_CYCLE.length === 10 &&
      MOBILE_TERMINAL_NAMED_CUSTOMERS.length === 10,
    'Mobile payment terminal defines exactly 10 named customers'
  );

  const countOutcome = (list: ReadonlyArray<string>, target: string) =>
    list.filter((x) => x === target).length;
  const cycleOutcomes = MOBILE_TERMINAL_OUTCOME_CYCLE;
  const customerOutcomes = MOBILE_TERMINAL_NAMED_CUSTOMERS.map((c) => c.primaryOutcome ?? '');
  for (const [label, arr] of [
    ['MOBILE_TERMINAL_OUTCOME_CYCLE', cycleOutcomes],
    ['MOBILE_TERMINAL_NAMED_CUSTOMERS', customerOutcomes],
  ] as const) {
    const vCnt = countOutcome(arr, 'vehicle');
    const bCnt = countOutcome(arr, 'bench');
    const pCnt = countOutcome(arr, 'porch');
    const sCnt = countOutcome(arr, 'bus_stop');
    assert(
      vCnt === 3 && bCnt === 3 && pCnt === 3 && sCnt === 1,
      `${label} preserves exact 3/3/3/1 split (vehicle=${vCnt}, bench=${bCnt}, porch=${pCnt}, bus_stop=${sCnt})`
    );
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const seenCats = new Set<CitizenRegistryCategory>();
  for (const npc of NAMED_CITIZENS_REGISTRY) {
    assert(!seenIds.has(npc.id), `Unique citizen ID: ${npc.id}`);
    assert(!seenNames.has(npc.name), `Unique citizen name: ${npc.name}`);
    seenIds.add(npc.id);
    seenNames.add(npc.name);
    seenCats.add(npc.category);
  }
  const requiredCategories: CitizenRegistryCategory[] = [
    'terminal_10',
    'vendor',
    'musician',
    'courtyard_hopscotch',
    'retiree',
    'school_kid',
    'mom_daughter_icecream',
    'athlete',
    'transit_passenger',
    'emergency_crew',
    'traffic_driver',
    'hotdog_buyer',
    'scooter_renter',
    'porch_resident',
    'supermarket_shopper',
    'burger_cafe_guest',
    'courtyard_worker',
    'aquapark_lunapark',
    'patrol_postman',
  ];
  assert(
    requiredCategories.every((cat) => seenCats.has(cat)),
    `NAMED_CITIZENS_REGISTRY covers all ${requiredCategories.length} city NPC/driver/emergency categories`
  );

  // ---------------------------------------------------------------------------
  // 7. HOTDOG 1+6 NAMED CAST, FULL 6-STAGE SCOOTER LIFECYCLE & WALL AVOIDANCE
  // ---------------------------------------------------------------------------
  assert(
    HOTDOG_NAMED_CUSTOMERS.length === HOTDOG_CUSTOMERS_PER_KIOSK && HOTDOG_CUSTOMERS_PER_KIOSK === 6,
    `Hotdog kiosk defines strictly ${HOTDOG_NAMED_CUSTOMERS.length} named customers (+ 1 chef)`
  );
  assert(
    SCOOTER_NAMED_RIDERS.length === SCOOTER_RIDERS_PER_STATION && SCOOTER_RIDERS_PER_STATION === 3,
    `Scooter station defines strictly ${SCOOTER_NAMED_RIDERS.length} named riders`
  );
  assert(
    urbanLifeSrc.includes('HOTDOG_NAMED_CUSTOMERS') &&
      urbanLifeSrc.includes('HOTDOG_FRONT_APRON_Z') &&
      !urbanLifeSrc.includes("lc.phase = 'to_kiosk'"),
    'urbanLife.ts uses HOTDOG_NAMED_CUSTOMERS, front-apron gateway (+4.4m), and removes livingCitizens kiosk hijack'
  );
  const scooterLifecycleStates = [
    'walking_to_station',
    'paying_qr',
    'mounting',
    'riding_loop',
    'returning_to_dock',
    'walking_home',
  ];
  assert(
    scooterLifecycleStates.every((st) => urbanLifeSrc.includes(`'${st}'`)) &&
      !urbanLifeSrc.includes('outT * 6.2') &&
      !urbanLifeSrc.includes('queuePerson'),
    'scooter_station implements all 6 rental lifecycle stages with zero 6.2m wire oscillation or static queuePerson'
  );
  assert(
    urbanLifeSrc.includes('_npcColProbe') &&
      urbanLifeSrc.includes('st.detourTimer') &&
      urbanLifeSrc.includes('isChordClear') &&
      urbanLifeSrc.includes('p.wallBlockedTimer'),
    'urbanLife.ts enforces proactive lookahead wall avoidance, chord detours, and smooth sidewalk turnarounds'
  );

  const ambMatch = urbanLifeSrc.match(/const MAX_AMBULANCE_SCENES\s*=\s*(\d+)/);
  assert(
    Boolean(ambMatch && Number(ambMatch[1]) >= 2),
    `Ambulance 103 rescue scenes are active in urbanLife.ts (MAX_AMBULANCE_SCENES=${ambMatch?.[1] ?? 'none'})`
  );
  assert(
    urbanLifeSrc.includes('MOBILE_TERMINAL_NAMED_CUSTOMERS') &&
      urbanLifeSrc.includes('servedCust.preferredOutcome') &&
      urbanLifeSrc.includes("'ice_cream'"),
    'urbanLife.ts wires 10 named terminal customers, preferredOutcome routing, and ice_cream family prop'
  );

  const appSrc = fs.readFileSync(path.join(rootDir, 'src/midnightRider/MidnightRiderApp.tsx'), 'utf8');
  assert(
    appSrc.includes("car.kind === 'school_bus'") && appSrc.includes("bay.role === 'city_bus'"),
    'MidnightRiderApp.tsx allows school_bus to dock at bus stops and terminals'
  );

  const namedDocsPath = path.join(rootDir, 'docs/project_registry/NAMED_NPCS_AND_ROUTES.md');
  const namedDocsSrc = fs.readFileSync(namedDocsPath, 'utf8');
  const canonReadmeSrc = fs.readFileSync(path.join(rootDir, 'franchise_canon_megacity/README.md'), 'utf8');
  assert(
    fs.existsSync(namedDocsPath) && canonReadmeSrc.includes('NAMED_NPCS_AND_ROUTES.md'),
    'docs/project_registry/NAMED_NPCS_AND_ROUTES.md exists and is linked from franchise_canon_megacity/README.md'
  );

  // ---------------------------------------------------------------------------
  // 8. ANTI-MOONWALK VELOCITY GATE, PORCH CHORES, SHOPS, AQUAPARK & POSTMEN
  // ---------------------------------------------------------------------------
  assert(
    MIN_WALK_ACTUAL_SPEED_MPS >= 0.1 && MIN_WALK_ACTUAL_SPEED_MPS <= 0.3 &&
      urbanLifeSrc.includes('MIN_WALK_ACTUAL_SPEED_MPS'),
    `Global anti-moonwalk gate MIN_WALK_ACTUAL_SPEED_MPS (${MIN_WALK_ACTUAL_SPEED_MPS} m/s) is wired in urbanLife.ts`
  );
  assert(
    PORCH_CHORE_ROLES.length === 4 &&
      PORCH_CHORE_NAMED_RESIDENTS.length === PORCH_CHORE_ROLES.length &&
      urbanLifeSrc.includes('porchChoreAgents') &&
      urbanLifeSrc.includes('isPorchChoreDoor'),
    `Porch chores define ${PORCH_CHORE_ROLES.length} named residents wired to porchChoreAgents & hinged residential doors`
  );
  assert(
    SUPERMARKET_SHOPPERS_PER_STORE === 3 &&
      BURGER_CUSTOMERS_PER_VENUE === 6 &&
      SUPERMARKET_AND_CAFE_NAMED_GUESTS.filter((c) => c.category === 'supermarket_shopper').length === SUPERMARKET_SHOPPERS_PER_STORE &&
      SUPERMARKET_AND_CAFE_NAMED_GUESTS.filter((c) => c.category === 'burger_cafe_guest').length >= BURGER_CUSTOMERS_PER_VENUE + 1,
    'Supermarket (3 named shoppers/store) + Star Burger (6 named guests) + outdoor cafe patron match invariants'
  );
  assert(
    COURTYARD_NAMED_CREW.length === 4 &&
      AQUAPARK_GUESTS_PER_BLOCK === 3 &&
      AQUAPARK_AND_LUNAPARK_NAMED_GUESTS.length >= AQUAPARK_GUESTS_PER_BLOCK + 1 &&
      POSTMAN_ROUTE_COUNT === 2 &&
      PATROL_AND_POSTMAN_NAMED.length >= 3,
    'Courtyard crew (4), aquapark+lunapark guests (4), and foot patrol + postmen (3) are registered'
  );
  assert(
    urbanLifeSrc.includes('aquaparkPromenadeSlots') &&
      urbanLifeSrc.includes('postmanAgents') &&
      urbanLifeSrc.includes('patrolPauseTimer') &&
      urbanLifeSrc.includes('bgOutcome'),
    'urbanLife.ts wires aquaparkPromenadeSlots, postmanAgents, foot-patrol corner pauses, and Star Burger preferredOutcome'
  );
  assert(
    namedDocsSrc.includes('porch_01_yuri') &&
      namedDocsSrc.includes('aqua_01_ilya_lifeguard') &&
      namedDocsSrc.includes('post_01_ludmila') &&
      namedDocsSrc.includes('yard_w01_kuzmich'),
    'NAMED_NPCS_AND_ROUTES.md documents all Section 9 named casts'
  );

  console.log('\n🎉 ALL URBAN LIFE INVARIANT AUDITS PASSED!');
}

runAudit();
