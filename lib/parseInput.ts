/**
 * Tolerant input parsing (Postel's law): accept the ways people really type a
 * value, store one clean form, and reject only what is unclear or out of range.
 * Pure and import-free so tests/ can run it in plain Node.
 */

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Parsed<T> => ({ ok: true, value });
const fail = (error: string): Parsed<never> => ({ ok: false, error });

/**
 * Split "1,200 mg" into 1200 and "mg". A comma before exactly three digits is a
 * thousands separator, any other single comma is a decimal ("70,5").
 * Returns null when the text is not one positive number with an optional unit.
 */
export function splitNumber(text: string): { value: number; unit: string } | null {
  const m = text
    .trim()
    .toLowerCase()
    .replace(/^(?:about|around|approx\.?|~|\+)\s*/, "")
    .match(/^(\d[\d.,\s]*|[.,]\d+)\s*([a-z%"'²/. ]*)$/);
  if (!m) return null;
  let n = m[1].trim();
  if (/\d\s+\d/.test(n)) {
    // "1 200" is fine, "12 5" is not one number.
    if (!/^\d{1,3}(\s\d{3})+([.,]\d+)?$/.test(n)) return null;
    n = n.replace(/\s/g, "");
  }
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(n)) n = n.replace(/,/g, "");
  else n = n.replace(",", ".");
  n = n.replace(/\.$/, "");
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(n)) return null;
  return { value: Number(n), unit: m[2].trim().replace(/\.$/, "") };
}

export type NumberRule = {
  /** Name used in messages, e.g. "Weight". */
  label: string;
  min: number;
  max: number;
  /** Unit shown in messages, e.g. "kg". */
  unit?: string;
  /** Accepted unit spellings and how to convert each to `unit`. */
  units?: Record<string, number>;
  /** An empty field is valid and gives null. */
  optional?: boolean;
  integer?: boolean;
  example?: string;
};

const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;

export function parseNumber(text: string, rule: NumberRule): Parsed<number | null> {
  const { label, min, max, unit = "", units = {}, optional, integer, example } = rule;
  const suffix = unit ? ` ${unit}` : "";
  if (!text.trim()) return optional ? ok(null) : fail(`Enter your ${label.toLowerCase()}.`);
  const hint = example ? `, for example ${example}` : "";
  const parts = splitNumber(text);
  if (!parts) return fail(`Enter ${label.toLowerCase()} as a number${hint}.`);
  let factor = 1;
  if (parts.unit && parts.unit !== unit.toLowerCase()) {
    if (!(parts.unit in units)) return fail(`Enter ${label.toLowerCase()}${unit ? ` in ${unit}` : ""}${hint}.`);
    factor = units[parts.unit];
  }
  const value = round(parts.value * factor, integer ? 0 : 1);
  if (value < min || value > max) {
    return fail(`${label} should be between ${min} and ${max}${suffix}. Check the number.`);
  }
  return ok(value);
}

export const parseAge = (t: string) =>
  parseNumber(t, {
    label: "Age", min: 1, max: 120, unit: "years", integer: true, optional: true, example: "62",
    units: { year: 1, yrs: 1, yr: 1, y: 1, "years old": 1, tahun: 1 },
  });

export const parseWeightKg = (t: string) =>
  parseNumber(t, {
    label: "Weight", min: 20, max: 300, unit: "kg", optional: true, example: "68.5",
    units: { kgs: 1, kilo: 1, kilos: 1, kilogram: 1, kilograms: 1, lb: 0.45359237, lbs: 0.45359237 },
  });

/** "165", "165 cm", "1.65", "1.65 m" and 5'5" all give 165. */
export function parseHeightCm(text: string): Parsed<number | null> {
  const feet = text.trim().match(/^(\d)\s*(?:'|’|ft|feet)\s*(?:(\d{1,2}(?:\.\d+)?)\s*(?:"|”|''|in|inches)?)?$/i);
  if (feet) {
    const inches = Number(feet[2] ?? 0);
    if (inches >= 12) return fail("Inches should be below 12, for example 5'4\".");
    return parseHeightCm(String(round((Number(feet[1]) * 12 + inches) * 2.54, 1)));
  }
  const parts = splitNumber(text);
  // Nobody is under 3 cm tall, so a small bare number is metres.
  const metres = parts && !parts.unit && parts.value < 3;
  return parseNumber(metres ? `${parts.value} m` : text, {
    label: "Height", min: 80, max: 230, unit: "cm", optional: true, example: "165",
    units: { cms: 1, centimetres: 1, centimeters: 1, m: 100, metre: 100, metres: 100, meter: 100, meters: 100 },
  });
}

export const parseEgfr = (t: string) =>
  parseNumber(t, {
    label: "eGFR", min: 1, max: 150, optional: true, example: "42",
    units: { "ml/min": 1, "ml/min/1.73": 1, "ml/min/1.73m²": 1, "ml/min/1.73 m²": 1, "%": 1 },
  });

export function parseEmail(text: string): Parsed<string> {
  const email = text.replace(/\s/g, "").toLowerCase();
  if (!email) return fail("Enter your email address.");
  if (!email.includes("@")) return fail("Add the @ part, for example name@gmail.com.");
  if (!/^[^@]+@[^@.]+(\.[^@.]+)+$/.test(email)) return fail("Check the part after @, for example gmail.com.");
  return ok(email);
}

/** For matching only: "Nasi-Lemak  " and "nasi lemak" are the same search. */
export function normaliseSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
