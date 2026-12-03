import type { BlockActivityKind } from './streetProps';

/**
 * Shared Pure Invariants & Kinematics Helpers for Urban Life NPCs.
 * Imported by both runtime `urbanLife.ts` and `scripts/audit-urban-life.ts`
 * so grounding math, appearance identity keys, and activity slot capacities
 * stay locked to one single source of truth.
 */

export interface CharacterAppearanceKeySpec {
  kind: string;
  seed: number;
  leftProp?: string;
  rightProp?: string;
  seated?: boolean;
  forceBlackDress?: boolean;
  hasBackpack?: boolean;
}

export function getCharacterAppearanceKey(spec: CharacterAppearanceKeySpec): string {
  return [
    spec.kind,
    spec.seed,
    spec.leftProp ?? 'none',
    spec.rightProp ?? 'none',
    spec.seated ? '1' : '0',
    spec.forceBlackDress ? '1' : '0',
    spec.hasBackpack ? '1' : '0',
  ].join(':');
}

/**
 * Visibility & simulation cutoff (meters) for block activity scenes.
 * Single shared threshold ensures visible kiosks/terminals never freeze unpopulated.
 */
export const BLOCK_ACTIVITY_VISIBILITY_DIST = 178;

/**
 * Enclosed City Aquapark & Pool Promenade invariants (used by `bz = 2` blocks).
 * Keeps water physically recessed below road level (y < 0) and strictly inside stone coping walls
 * so zero water can ever spill onto sidewalks, avenues, or bridge approaches.
 */
export const AQUAPARK_WATER_WIDTH = 184; // |localX| <= 92
export const AQUAPARK_WATER_DEPTH = 166; // |localZ| <= 83
export const AQUAPARK_WATER_BASE_Y = -0.46;
export const AQUAPARK_WAVE_MAX_AMPLITUDE = 0.095; // max crest = -0.365m < 0.0m road
export const AQUAPARK_QUAY_Z_OFFSET = 98.0; // spans |localZ| in [83.0 .. 113.0]
export const AQUAPARK_QUAY_Z_THICKNESS = 30.0;
export const AQUAPARK_QUAY_X_OFFSET = 102.5; // spans |localX| in [92.0 .. 113.0]
export const AQUAPARK_QUAY_X_THICKNESS = 21.0;

export type CitizenDepartureOutcome = 'vehicle' | 'bench' | 'porch' | 'bus_stop';

/**
 * Exact 10-customer distribution requested for mobile payment terminals:
 * 3 -> personal vehicle, 3 -> sidewalk bench (then home), 3 -> specific house porch, 1 -> bus stop.
 */
export const MOBILE_TERMINAL_OUTCOME_CYCLE: ReadonlyArray<CitizenDepartureOutcome> = [
  'vehicle',
  'vehicle',
  'vehicle',
  'bench',
  'bench',
  'bench',
  'porch',
  'porch',
  'porch',
  'bus_stop',
];

/**
 * Named food-kiosk and e-scooter station invariants.
 * Ensures every visible kiosk serves strictly 1 chef + 6 named buyers approaching
 * through a clear open front-apron gateway (+4.4m) with zero rear-wall clipping.
 */
export const HOTDOG_CUSTOMERS_PER_KIOSK = 6;
export const HOTDOG_FRONT_APRON_Z = 4.4;
export const SCOOTER_RIDERS_PER_STATION = 3;

/**
 * Global anti-moonwalk invariant: no walking NPC may cycle walk leg animation
 * when actual ground displacement speed falls below MIN_WALK_ACTUAL_SPEED_MPS.
 */
export const MIN_WALK_ACTUAL_SPEED_MPS = 0.14;

export type PorchChoreKind = 'trash_drop' | 'dog_walk' | 'mailbox_check' | 'neighbor_visit';

export const PORCH_CHORE_ROLES: ReadonlyArray<PorchChoreKind> = [
  'trash_drop',
  'dog_walk',
  'mailbox_check',
  'neighbor_visit',
];

export const SUPERMARKET_SHOPPERS_PER_STORE = 3;
export const BURGER_CUSTOMERS_PER_VENUE = 6;
export const AQUAPARK_GUESTS_PER_BLOCK = 3;
export const POSTMAN_ROUTE_COUNT = 2;

/**
 * Computes local Y offset for a character built with `seated: true`
 * (where hip pivot is at local y = 0.50m and thigh underside is at 0.438m)
 * so thighs rest flush on `seatTopY`.
 */
export function computePreSeatedLocalY(seatTopY: number, baseScale: number): number {
  return seatTopY - 0.438 * baseScale;
}

/**
 * Computes local/world Y offset for a standing rig (`seated: false`, hip y = 0.86m)
 * bent into a ~90° sitting posture (thigh underside at ~0.80m * baseScale)
 * so thighs rest flush on `seatTopY`.
 */
export function computeDynamicSeatedLocalY(seatTopY: number, baseScale: number): number {
  return seatTopY - 0.8 * baseScale;
}

/**
 * Computes local Y offset for a standing rig (`seated: false`, hip y = 0.86m,
 * thigh len = 0.385m, shin+sole len = 0.474m) in a crouching/squatting pose
 * so the shoe soles touch `groundY` cleanly instead of hovering in mid-air.
 */
export function computeGroundSquatLocalY(
  groundY: number,
  baseScale: number,
  hipPitchRad: number,
  kneeRelPitchRad: number
): number {
  const kneeY = 0.86 - 0.385 * Math.cos(hipPitchRad);
  const footBottom = kneeY - 0.474 * Math.cos(hipPitchRad + kneeRelPitchRad);
  return groundY - footBottom * baseScale;
}

/**
 * Ordered pool of pooled block activity slots.
 * Sidewalk kiosks, payment terminals, vending banks, cafes, and hopscotch courtyards
 * are prioritized early for instant warm-up streaming and sized to exceed the worst-case
 * simultaneous 3x3 block demand within 185m.
 */
export const ACTIVITY_BUILD_QUEUE: BlockActivityKind[] = [
  // Priority Wave 1: High-visibility sidewalk kiosks, terminals, vending, hopscotch, musicians
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'drink_vending_bank',
  'drink_vending_bank',
  'drink_vending_bank',
  'drink_vending_bank',
  'outdoor_cafe',
  'outdoor_cafe',
  'scooter_station',
  'scooter_station',
  'pigeon_feeding',
  'pigeon_feeding',
  'courtyard_chalk_hopscotch',
  'courtyard_chalk_hopscotch',
  'street_musicians',
  'street_musicians',
  'gardener_flowerbed',
  'courtyard_sweeper',
  'grand_fountain_ensemble',
  'residential_garages',

  // Wave 2: Full sidewalk & plaza coverage across adjacent intersections
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'drink_vending_bank',
  'drink_vending_bank',
  'drink_vending_bank',
  'drink_vending_bank',
  'outdoor_cafe',
  'outdoor_cafe',
  'outdoor_cafe',
  'outdoor_cafe',
  'scooter_station',
  'scooter_station',
  'scooter_station',
  'scooter_station',
  'pigeon_feeding',
  'pigeon_feeding',
  'pigeon_feeding',
  'pigeon_feeding',
  'street_musicians',
  'street_musicians',
  'street_musicians',
  'street_musicians',
  'gardener_flowerbed',
  'gardener_flowerbed',
  'gardener_flowerbed',
  'gardener_flowerbed',
  'courtyard_sweeper',
  'courtyard_sweeper',
  'courtyard_sweeper',
  'courtyard_sweeper',
  'garbage_truck_scene',
  'garbage_truck_scene',
  'garbage_truck_scene',
  'garbage_truck_scene',
  'road_asphalt_works',
  'road_asphalt_works',
  'courtyard_chalk_hopscotch',
  'courtyard_chalk_hopscotch',
  'residential_garages',
  'residential_garages',
  'grand_fountain_ensemble',
  'grand_fountain_ensemble',

  // Wave 3: Sports courts & playgrounds
  'football_cage',
  'football_cage',
  'football_cage',
  'basketball_court',
  'basketball_court',
  'basketball_court',
  'workout_gym',
  'workout_gym',
  'workout_gym',
  'tennis_court',
  'tennis_court',
  'tennis_court',
  'ping_pong_zone',
  'ping_pong_zone',
  'ping_pong_zone',
  'skate_bmx_park',
  'skate_bmx_park',
  'skate_bmx_park',
  'kids_sandbox_playground',
  'kids_sandbox_playground',
  'kids_sandbox_playground',

  // Wave 4: Reserve expansion covering worst-case 3x3 diagonal overlap
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'hotdog_stand',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'mobile_payment_terminal',
  'drink_vending_bank',
  'drink_vending_bank',
  'drink_vending_bank',
  'drink_vending_bank',
  'outdoor_cafe',
  'outdoor_cafe',
  'outdoor_cafe',
  'outdoor_cafe',
  'scooter_station',
  'scooter_station',
  'scooter_station',
  'scooter_station',
  'pigeon_feeding',
  'pigeon_feeding',
  'pigeon_feeding',
  'pigeon_feeding',
  'street_musicians',
  'street_musicians',
  'street_musicians',
  'street_musicians',
  'gardener_flowerbed',
  'gardener_flowerbed',
  'gardener_flowerbed',
  'gardener_flowerbed',
  'courtyard_sweeper',
  'courtyard_sweeper',
  'courtyard_sweeper',
  'courtyard_sweeper',
  'garbage_truck_scene',
  'garbage_truck_scene',
  'garbage_truck_scene',
  'garbage_truck_scene',
  'road_asphalt_works',
  'road_asphalt_works',
  'road_asphalt_works',
  'road_asphalt_works',
  'courtyard_chalk_hopscotch',
  'courtyard_chalk_hopscotch',
  'residential_garages',
  'residential_garages',
  'residential_garages',
  'grand_fountain_ensemble',
  'grand_fountain_ensemble',
  'grand_fountain_ensemble',
  'football_cage',
  'football_cage',
  'football_cage',
  'basketball_court',
  'basketball_court',
  'basketball_court',
  'workout_gym',
  'workout_gym',
  'workout_gym',
  'tennis_court',
  'tennis_court',
  'tennis_court',
  'ping_pong_zone',
  'ping_pong_zone',
  'ping_pong_zone',
  'skate_bmx_park',
  'skate_bmx_park',
  'skate_bmx_park',
  'kids_sandbox_playground',
  'kids_sandbox_playground',
  'kids_sandbox_playground',
];
