/**
 * Money arithmetic for AgroPulse (default currency: DZD).
 *
 * All business amounts are stored as Numbers with exactly 2 decimal places.
 * Every computation is performed in integer centimes (1/100 of the major unit)
 * to avoid floating-point drift, then converted back to 2-decimal amounts.
 */

export const MONEY_SCALE = 100;

/** Convert a decimal amount to integer centimes (rounded half-up). */
export function toCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * MONEY_SCALE);
}

/** Convert integer centimes back to a 2-decimal amount. */
export function fromCents(cents: number): number {
  return Math.round(cents) / MONEY_SCALE;
}

/** Round an arbitrary number to 2 decimal places (half-up). */
export function roundMoney(value: number): number {
  return fromCents(toCents(value));
}

/** Sum amounts precisely (centimes arithmetic). */
export function sumMoney(amounts: number[]): number {
  let cents = 0;
  for (const amount of amounts) {
    cents += toCents(amount);
  }
  return fromCents(cents);
}

/** Add two amounts precisely. */
export function addMoney(a: number, b: number): number {
  return fromCents(toCents(a) + toCents(b));
}

/** Subtract b from a precisely. */
export function subMoney(a: number, b: number): number {
  return fromCents(toCents(a) - toCents(b));
}

/**
 * Multiply an amount by a possibly fractional quantity (e.g. weight).
 * Result is rounded half-up to 2 decimals.
 */
export function mulMoney(amount: number, quantity: number): number {
  return roundMoney(amount * quantity);
}

/** Clamp to non-negative 2-decimal amount. */
export function clampMoney(value: number): number {
  return fromCents(Math.max(0, toCents(value)));
}

/** True when the value is a finite number with at most 2 decimal places. */
export function isValidMoney(value: number): boolean {
  return Number.isFinite(value) && toCents(value) === toCents(roundMoney(value));
}
