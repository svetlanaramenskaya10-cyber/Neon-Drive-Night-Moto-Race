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
