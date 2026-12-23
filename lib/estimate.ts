/**
 * Display helpers for approximate portions and nutrient values.
 *
 * Stored values stay numeric (risk calculations need numbers); only the
 * presentation is softened into estimates so users don't read them as
 * measured facts.
 */

type Unit = "g" | "mg" | "kcal" | string;

function stepFor(value: number, unit: Unit): number {
  if (unit === "kcal") {
    if (value < 100) return 5;
    if (value < 500) return 10;
    return 25;
  }
  if (unit === "mg") {
    if (value < 20) return 1;
    if (value < 100) return 5;
    if (value < 1000) return 10;
    return 50;
  }
  // grams
  if (value < 25) return 1;
  if (value < 100) return 5;
  return 10;
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** Approximate number only: approxNumber(89, "kcal") → "~90". */
export function approxNumber(value: number, unit: Unit): string {
  if (!Number.isFinite(value) || value <= 0) return "~0";
  return `~${roundTo(value, stepFor(value, unit))}`;
}

/** Approximate value with unit: approx(89, "kcal") → "~90 kcal". */
export function approx(value: number, unit: Unit): string {
  return `${approxNumber(value, unit)} ${unit}`;
}

/** Approximate portion range: approxPortion(55) → "~50–60 g". */
export function approxPortion(grams: number, pct = 0.1): string {
  if (!Number.isFinite(grams) || grams <= 0) return "~0 g";
  const step = stepFor(grams, "g");
  const low = Math.max(0, roundTo(grams * (1 - pct), step));
  const high = roundTo(grams * (1 + pct), step);
  if (high <= low) return approx(grams, "g");
  return `~${low}–${high} g`;
}
