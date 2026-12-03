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
  BLOCK_ACTIVITY_VISIBILITY_DIST,
  computeDynamicSeatedLocalY,
  computeGroundSquatLocalY,
  computePreSeatedLocalY,
  getCharacterAppearanceKey,
} from '../src/midnightRider/game/urbanLifeInvariants';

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

  console.log('\n🎉 ALL URBAN LIFE INVARIANT AUDITS PASSED!');
}

runAudit();
