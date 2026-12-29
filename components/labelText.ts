import type { Parsed } from "@/lib/parseInput";

/**
 * Labels often print additive numbers without "E" or "INS", e.g.
 * "emulsifiers (450, 451)". Mark those as codes so they are not missed.
 * A number with a unit ("450 g") is an amount and is left alone.
 */
export function markAdditiveCodes(text: string): string {
  return text.replace(
    /(^|[([,;:&/+]\s*|\b(?:no\.?|and|dan)\s+)(\d{3}[a-z]?)(?=\s*(?:\([ivx]+\)\s*)?(?:[)\],;&/+.]|and\b|dan\b|$))/gi,
    "$1E$2"
  );
}

export function parseIngredients(text: string): Parsed<string> {
  const clean = text.trim();
  if (clean.length < 3) return { ok: false, error: "Type at least one ingredient, for example salt or E339." };
  return { ok: true, value: clean };
}
