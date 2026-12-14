import type { TrafficChassisId } from '../neonDrift/coreStub';
import type { PizzaClientCharKind, PizzaProfessionState } from '../pizzaDelivery';
import type { NightMotoRaceProgress } from '../race/nightMotoRaceTracks';

/* ============================================================================
 * SCALABLE PROFESSION ARCHITECTURE — CORE DOMAIN ENTITIES
 * Supports 32+ modular city professions, universal missions/jobs, public transit,
 * RPG career progression, skills, businesses, reputation & unified cloud save.
 * ============================================================================ */

export type ProfessionId =
  | 'pizza_courier'
  | 'marshrutka_driver'
  | 'tram_driver'
  | 'trolleybus_driver'
  | 'driving_instructor'
  | 'taxi_driver'
  | 'ambulance_driver'
  | 'firefighter'
  | 'traffic_police'
  | 'street_sweeper'
  | 'hotdog_vendor'
  | 'tennis_coach'
  | 'basketball_coach'
  | 'icecream_vendor'
  | 'dj'
  | 'cafe_owner'
  | 'garage_owner'
  | 'builder'
  | 'construction_company_owner'
  | 'racer'
  | 'flyer_distributor'
  | 'auto_mechanic'
  | 'service_station_owner'
  | 'jewelry_seller'
  | 'mayor'
  | 'car_washer'
  | 'painter_plasterer'
  | 'car_repair_tech'
  | 'road_repair_tech'
  | 'fridge_repair_tech'
  | 'asphalt_paver'
  | 'gardener';

export type ProfessionCategory =
  | 'delivery'
  | 'transit'
  | 'transport'
  | 'emergency'
  | 'municipal'
  | 'trades'
  | 'hospitality'
  | 'business';

export type ProfessionEngineKind =
  | 'delivery_point_to_point'
  | 'public_transit'
  | 'taxi_dispatch'
  | 'emergency_response'
  | 'patrol_shift'
  | 'street_service'
  | 'workshop_service'
  | 'sports_training'
  | 'business_management'
  | 'civic_governance';

export type MissionStatus = 'available' | 'active' | 'completed' | 'failed' | 'cancelled';

/** 1. Profession — declarative config blueprint for each city role */
export interface Profession {
  id: ProfessionId;
  title: string;
  shortTitle: string;
  category: ProfessionCategory;
  categoryLabel: string;
  description: string;
  engineKind: ProfessionEngineKind;
  status: 'active' | 'prototype_locked';
  accentHex: string;
  startLocationLabel: string;
  startTriggerKind: 'pizzeria' | 'bus_stop' | 'tram_stop' | 'sto' | 'plaza' | 'park' | 'venue';
  vehicleIds: string[];
  skillIds: string[];
  businessIds: string[];
  minCityReputation: number;
  baseHourlyEstimate: number;
}

/** 2. NPC — customer, dispatcher, passenger or mentor */
export interface NPC {
  id: string;
  name: string;
  role: string;
  charKind: PizzaClientCharKind | 'dispatcher' | 'passenger' | 'inspector' | 'citizen';
  appearanceSeed: number;
  locationLabel: string;
  worldX: number;
  worldZ: number;
  greetingLine?: string;
}

/** 3. Vehicle — unified player vehicle capability descriptor */
export interface Vehicle {
  id: string;
  kind: 'moto' | 'marshrutka' | 'tram' | 'trolley' | 'car' | 'utility';
  title: string;
  chassisId?: TrafficChassisId;
  seats: number;
  passengerCapacity: number;
  maxSpeedKmh: number;
  accelFactor: number;
  steerFactor: number;
  collisionHalfWidth: number;
  collisionHalfLength: number;
  description: string;
}

/** 4. Business — player-owned venues, fleets & commercial enterprises */
export interface Business {
  id: string;
  professionId: ProfessionId;
  title: string;
  description: string;
  districtLabel: string;
  unlockCostCredits: number;
  requiredProfessionLevel: number;
  unlocked: boolean;
  level: number;
  passiveIncomePerMin: number;
}

/** 5. Reward — payout, experience & reputation outcome */
export interface Reward {
  moneyCredits: number;
  professionXp: number;
  reputationDelta: number;
  bonusMoneyCredits?: number;
  penaltyMoneyCredits?: number;
  breakdownLabels?: string[];
}

/** 6. Reputation — global city reputation & per-profession standing */
export interface Reputation {
  cityReputation: number;
  byProfession: Record<ProfessionId, number>;
}

/** 7. Skill — upgradeable profession perks */
export interface Skill {
  id: string;
  professionId: ProfessionId;
  title: string;
  description: string;
  maxLevel: number;
  xpCostPerLevel: number;
  effectPerLevelPct: number;
}

export interface JobLocationAnchor {
  id: string;
  label: string;
  districtLabel: string;
  worldX: number;
  worldZ: number;
}

export interface JobConditionSummary {
  successCriteria: string[];
  failCriteria: string[];
}

/** 8. Job — reusable contract / route template (fixed or procedurally generated) */
export interface Job {
  id: string;
  professionId: ProfessionId;
  title: string;
  description: string;
  startLocation: JobLocationAnchor;
  destinationLocation: JobLocationAnchor;
  customerNpc: NPC;
  timerSec: number;
  conditions: JobConditionSummary;
  reward: Reward;
  repeatable: boolean;
  isRandomRoute: boolean;
  vehicleId: string;
  sourceOrderId?: string;
  transitRouteId?: string;
}

/** 9. Mission — live/persisted runtime instance of a Job */
export interface Mission {
  missionId: string;
  jobId: string;
  professionId: ProfessionId;
  title: string;
  description: string;
  startLocation: JobLocationAnchor;
  destinationLocation: JobLocationAnchor;
  customerNpc: NPC;
  timerMaxSec: number;
  timerRemainingSec: number;
  conditions: JobConditionSummary;
  reward: Reward;
  status: MissionStatus;
  canCancel: boolean;
  repeatable: boolean;
  isRandomRoute: boolean;
  progressPct: number;
  startedAt: number;
  updatedAt: number;
  completedAt: number | null;
  failReason?: string;
  vehicleId: string;
  sourceOrderId?: string;
  transitRouteId?: string;
}

export interface ProfessionProgressRecord {
  professionId: ProfessionId;
  xp: number;
  level: number;
  completedJobs: number;
  failedJobs: number;
  cancelledJobs: number;
  totalMoneyEarned: number;
  bestRatingPct: number;
  lastWorkedAt: number | null;
}

export interface CompletedMissionHistoryItem {
  missionId: string;
  professionId: ProfessionId;
  title: string;
  status: 'completed' | 'failed' | 'cancelled';
  moneyCredits: number;
  professionXp: number;
  reputationDelta: number;
  completedAt: number;
  failReason?: string;
  sourceOrderId?: string;
  transitRouteId?: string;
  jobSnapshot?: Job;
}

/** Declarative configuration blueprint so future professions plug in without duplicating runner/UI code */
export interface ProfessionJobTemplateConfig {
  professionId: ProfessionId;
  defaultTitlePrefix: string;
  defaultVehicleId: string;
  defaultTimerSec: number;
  baseMoneyCredits: number;
  baseXp: number;
  baseReputation: number;
  completionRadiusM: number;
  repeatable: boolean;
  supportsRandomRoute: boolean;
  successCriteria: string[];
  failCriteria: string[];
  destinationAnchors: JobLocationAnchor[];
  customerPool: Array<{
    id: string;
    name: string;
    role: string;
    charKind: NPC['charKind'];
    greetingLine?: string;
  }>;
}

export type TransitStopStatus = 'upcoming' | 'current' | 'completed' | 'missed';

export interface RouteCornerWaypoint {
  worldX: number;
  worldZ: number;
  streetName: string;
  landmarkHint?: string;
}

export type TransitObstacleKind =
  | 'roadwork_closure'
  | 'parked_truck'
  | 'traffic_jam_accident'
  | 'stop_approach_chicane'
  | 'speed_bump';

export interface TransitObstacleSpec {
  id: string;
  kind: TransitObstacleKind;
  worldX: number;
  worldZ: number;
  headingYaw: number;
  axis: 'ns' | 'ew';
  gridLine: number;
  travelSign: -1 | 1;
  laneOffset: number;
  label: string;
  triggered?: boolean;
}

export interface TransitStopNode {
  stopIndex: number;
  stopId: string;
  name: string;
  districtLabel: string;
  landmarkTag?: string;
  worldX: number;
  worldZ: number;
  headingYaw: number;
  routeWaypoints?: RouteCornerWaypoint[];
  scheduledElapsedSec: number;
  waitingPassengers: number;
  alightingPassengers: number;
  status: TransitStopStatus;
  servicedAtSec: number | null;
  dwellProgress01: number;
}

export type TransitLatenessState = 'ahead' | 'on_time' | 'slight_delay' | 'late';

export interface ActiveTransitShiftState {
  shiftId: string;
  professionId: 'marshrutka_driver' | 'tram_driver' | 'trolleybus_driver';
  routeId: string;
  routeNumber: string;
  routeTitle: string;
  landmarksSummary?: string;
  approxDistanceKm?: number;
  accentHex: string;
  vehicleId: string;
  parkedBikeX: number;
  parkedBikeZ: number;
  parkedBikeYaw: number;
  stops: TransitStopNode[];
  currentStopIndex: number;
  routePathPoints?: Array<{ worldX: number; worldZ: number }>;
  obstacles?: TransitObstacleSpec[];
  activeObstacleWarning?: string | null;
  elapsedSec: number;
  scheduleDeltaSec: number; // <0 ahead, >0 late
  latenessState: TransitLatenessState;
  passengersOnboard: number;
  maxCapacity: number;
  passengersBoardedTotal: number;
  passengersAlightedTotal: number;
  missedStopsCount: number;
  missedStopPenaltyTotal: number;
  smoothnessPct: number; // 0..100
  collisionCount: number;
  fareEarnedCredits: number;
  baseRouteCredits: number;
  isBoardingNow: boolean;
  doorOpen?: boolean;
  boardingRemaining?: number;
  boardingTotal?: number;
  alightingRemaining?: number;
  alightingTotal?: number;
  shiftFuelCostUsd?: number;
  shiftFuelBurnedLiters?: number;
  passedNearCurrentStop: boolean;
  startedAt: number;
  updatedAt: number;
}

export interface TransitShiftResultSummary {
  success: boolean;
  failReason?: string;
  professionId: 'marshrutka_driver' | 'tram_driver' | 'trolleybus_driver';
  routeId: string;
  routeNumber: string;
  routeTitle: string;
  stopsServiced: number;
  totalStops: number;
  missedStopsCount: number;
  passengersCarried: number;
  elapsedSec: number;
  scheduleDeltaSec: number;
  smoothnessPct: number;
  baseCredits: number;
  fareCredits: number;
  smoothBonusCredits: number;
  missedPenaltyCredits: number;
  totalCredits: number;
  fuelCostUsd?: number;
  netProfitUsd?: number;
  xpEarned: number;
  reputationDelta: number;
  newDriverLevel: number;
}

export type TaxiTierId = 'economy' | 'comfort' | 'business_vip' | 'night_transfer';

export type TaxiOrderPhase = 'to_pickup' | 'boarding' | 'in_transit' | 'alighting';

export interface TaxiOrderOffer {
  offerId: string;
  tier: TaxiTierId;
  tierLabel: string;
  carTitle: string;
  chassisId: TrafficChassisId;
  clientName: string;
  clientCharKind: PizzaClientCharKind;
  clientAppearanceSeed: number;
  clientMoodTag: string;
  pickupLabel: string;
  pickupDistrict: string;
  pickupWorldX: number;
  pickupWorldZ: number;
  pickupHeadingYaw: number;
  dropoffLabel: string;
  dropoffDistrict: string;
  dropoffWorldX: number;
  dropoffWorldZ: number;
  dropoffHeadingYaw: number;
  distanceMeters: number;
  boardingFeeUsd: number;
  ratePerKmUsd: number;
  estimatedFareUsd: number;
  estimatedTipUsd: number;
  maxTimeSec: number;
  comfortSensitivity: number;
  accentHex: string;
}

export interface ActiveTaxiOrder {
  orderId: string;
  tier: TaxiTierId;
  tierLabel: string;
  carTitle: string;
  chassisId: TrafficChassisId;
  accentHex: string;
  phase: TaxiOrderPhase;
  clientName: string;
  clientCharKind: PizzaClientCharKind;
  clientAppearanceSeed: number;
  clientMoodTag: string;
  pickupLabel: string;
  pickupDistrict: string;
  pickupWorldX: number;
  pickupWorldZ: number;
  pickupHeadingYaw: number;
  dropoffLabel: string;
  dropoffDistrict: string;
  dropoffWorldX: number;
  dropoffWorldZ: number;
  dropoffHeadingYaw: number;
  parkedBikeX: number;
  parkedBikeZ: number;
  parkedBikeYaw: number;
  plannedDistanceMeters: number;
  distanceDrivenMeters: number;
  boardingFeeUsd: number;
  ratePerKmUsd: number;
  meterFareCredits: number;
  maxTimeSec: number;
  remainingSec: number;
  tripElapsedSec: number;
  comfortPct: number; // 0..100
  ratingStars: number; // 1..5
  collisionCount: number;
  harshBrakeCount: number;
  speedSumKmh: number;
  speedSamples: number;
  peakSpeedKmh: number;
  doorOpen: boolean;
  boardingProgress01: number;
  shiftFuelCostUsd: number;
  shiftFuelBurnedLiters: number;
  startedAt: number;
  pickedUpAt: number | null;
  updatedAt: number;
}

export interface TaxiOrderResultSummary {
  success: boolean;
  failReason?: string;
  orderId: string;
  tier: TaxiTierId;
  tierLabel: string;
  carTitle: string;
  clientName: string;
  pickupLabel: string;
  dropoffLabel: string;
  distanceDrivenMeters: number;
  tripElapsedSec: number;
  avgSpeedKmh: number;
  comfortPct: number;
  ratingStars: number;
  clientReviewLine: string;
  boardingFeeUsd: number;
  distanceFareUsd: number;
  comfortBonusUsd: number;
  vipTipUsd: number;
  totalCredits: number;
  fuelCostUsd: number;
  netProfitUsd: number;
  xpEarned: number;
  reputationDelta: number;
  newDriverLevel: number;
}

/** 10. SaveData — portable career persistence model synced with SaveProfileV2 + Auth */
export interface SaveData {
  schemaVersion: 1;
  ownerUserId: string;
  ownerDisplayName: string;
  isAuthenticated: boolean;
  activeProfessionId: ProfessionId;
  activeMission: Mission | null;
  activeTransitShift: ActiveTransitShiftState | null;
  activeTaxiOrder?: ActiveTaxiOrder | null;
  progressByProfession: Record<ProfessionId, ProfessionProgressRecord>;
  reputation: Reputation;
  skillLevels: Record<string, number>;
  businesses: Record<string, { unlocked: boolean; level: number }>;
  history: CompletedMissionHistoryItem[];
  claimedMissionIds?: string[];
  legacyPizzaMirror?: PizzaProfessionState | null;
  bikeFuelLiters?: number;
  marshrutkaFuelLiters?: number;
  taxiFuelLiters?: number;
  totalFuelSpentUsd?: number;
  totalRoadsideSpentUsd?: number;
  nightMotoRace?: NightMotoRaceProgress;
  updatedAt: number;
}
