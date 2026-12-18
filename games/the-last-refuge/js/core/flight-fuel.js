import { FLIGHT_LIMITS } from './space-exploration.js';

// V15: fuel is the price of thrust. Nothing here looks at how fast or how far the ship goes.
/** Fuel burnt by one second of full thrust. Speed and distance play no part in it. */
export const fuelFlow = (tuning = {}) => Math.max(0, tuning.fuelPerUnit ?? FLIGHT_LIMITS.fuelPerUnit) * FLIGHT_LIMITS.velocity;
/** Fuel for a trip that accelerates, coasts for free, then slows down with the engines. */
export function tripFuel(distance, tuning = {}) {
    const limits = { ...FLIGHT_LIMITS, ...tuning }, length = Math.max(0, Number(distance) || 0), acceleration = Math.max(1, limits.acceleration);
    return 2 * Math.min(Math.sqrt(length / acceleration), limits.velocity / acceleration) * fuelFlow(limits);
}
