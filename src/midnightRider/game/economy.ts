/* ============================================================================
 * UNIFIED USD ($) ECONOMY & REALISTIC FUEL SIMULATION HELPERS
 * Single source of truth for USD currency formatting, gas station pricing,
 * tank capacities, realistic consumption rates, and roadside emergency costs.
 * ============================================================================ */

export const BIKE_FUEL_MAX_LITERS = 18;
export const MARSHRUTKA_FUEL_MAX_LITERS = 68;
export const TAXI_FUEL_MAX_LITERS = 54;
export const BIKE_LOW_FUEL_THRESHOLD_LITERS = 3.6; // 20%
export const MARSHRUTKA_LOW_FUEL_THRESHOLD_LITERS = 13.6; // 20%
export const TAXI_LOW_FUEL_THRESHOLD_LITERS = 10.8; // 20%

export const CANISTER_DELIVERY_COST_USD = 25;
export const CANISTER_REFILL_LITERS = 12;
export const TOW_TRUCK_COST_USD = 45;
export const TOW_TRUCK_RESERVE_LITERS = 6;

export const DEFAULT_FUEL_PRICE_PER_LITER = 1.56;

const GAS_STATION_CHAIN_PRICES: Record<string, number> = {
  HYPERCHARGE: 1.54,
  'SEVER OIL': 1.49,
  'APEX FUEL 102': 1.62,
  'NEON SHELL': 1.58,
};

export function getGasStationPricePerLiter(chainName?: string): number {
  if (!chainName) return DEFAULT_FUEL_PRICE_PER_LITER;
  const upper = chainName.toUpperCase();
  for (const [key, price] of Object.entries(GAS_STATION_CHAIN_PRICES)) {
    if (upper.includes(key)) return price;
  }
  return DEFAULT_FUEL_PRICE_PER_LITER;
}

/**
 * Formats USD amount consistently across all UI surfaces.
 * Uses integer formatting for whole dollar amounts ($1,250) and 2 decimals when fractional ($18.40).
 */
export function formatUsd(amount: number, forceDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const hasCents = forceDecimals || Math.abs(abs - Math.round(abs)) >= 0.005;
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  });
  return safe < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatUsdSigned(amount: number, forceDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (safe > 0) return `+${formatUsd(safe, forceDecimals)}`;
  if (safe < 0) return formatUsd(safe, forceDecimals);
  return formatUsd(0, forceDecimals);
}

/**
 * Computes realistic fuel burn in liters for the current physics frame.
 * Tuned so long city rides and multi-stop transit shifts genuinely require refueling at АЗС,
 * without becoming tedious during a short 1-minute errand.
 */
export function computeFrameFuelBurnLiters(params: {
  vehicleMode: 'bike' | 'marshrutka' | 'taxi';
  speedKmh: number;
  throttle: boolean;
  isBoosting: boolean;
  dt: number;
}): number {
  const { vehicleMode, speedKmh, throttle, isBoosting, dt } = params;
  const absSpd = Math.abs(speedKmh);
  if (vehicleMode === 'marshrutka') {
    const idleBurn = 0.012; // ~0.72 L/min idling at stops
    const loadRatio = Math.min(1.5, absSpd / 72);
    const accelExtra = throttle ? 0.095 : 0.015;
    return (idleBurn + loadRatio * 0.085 + (throttle ? accelExtra * Math.max(0.25, loadRatio) : 0)) * dt;
  }
  if (vehicleMode === 'taxi') {
    const idleBurn = 0.007; // ~0.42 L/min idling at pickup/lights
    const loadRatio = Math.min(1.5, absSpd / 95);
    const accelExtra = throttle ? 0.068 : 0.009;
    return (idleBurn + loadRatio * 0.062 + (throttle ? accelExtra * Math.max(0.25, loadRatio) : 0)) * dt;
  }

  // Superbike: ~18 L tank
  const idleBurn = 0.004;
  const loadRatio = Math.min(1.6, absSpd / 145);
  const throttleBurn = throttle ? 0.042 + loadRatio * 0.048 : 0.004;
  const nitroBurn = isBoosting ? 0.085 : 0;
  return (idleBurn + throttleBurn + nitroBurn) * dt;
}

export function estimateRemainingRangeKm(
  fuelLiters: number,
  vehicleMode: 'bike' | 'marshrutka' | 'taxi'
): number {
  const kmPerLiter =
    vehicleMode === 'marshrutka' ? 4.2 : vehicleMode === 'taxi' ? 6.8 : 9.5;
  return Math.max(0, Math.round(fuelLiters * kmPerLiter));
}
