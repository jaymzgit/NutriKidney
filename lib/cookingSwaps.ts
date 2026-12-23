/**
 * Kidney-friendly cooking swaps the patient can tick on the Review screen.
 *
 * Reductions are fixed, conservative estimates applied to the whole meal
 * (PLAN.md D24). Real savings vary by recipe:
 * - Salt and seasoning (salt, kicap, stock cubes, MSG) supply most sodium in
 *   home and hawker cooking; herbs/lemon/spices add flavour without it
 *   (NIDDK; FDA "Sodium in Your Diet"). We assume −30 %.
 * - Boiling vegetables and discarding the water cut their potassium by
 *   roughly 30–60 % (Martinez-Pineda et al., Nefrologia 2016). Vegetables are
 *   only part of a meal, so we assume −20 % of the meal's potassium.
 *
 * The chosen swaps are saved in the meal notes so History and badges can
 * show them later.
 */

export type SwapKey = "herbs_no_salt" | "leached_veg";

export type CookingSwap = {
  key: SwapKey;
  /** Chip text. */
  label: string;
  /** Text written into meal notes — also how we detect the swap later. */
  note: string;
  detail: string;
  nutrient: "sodium" | "potassium";
  factor: number;
};

export const COOKING_SWAPS: CookingSwap[] = [
  {
    key: "herbs_no_salt",
    label: "Herbs, lemon or spices instead of salt",
    note: "Herbs/lemon instead of salt",
    detail: "No added salt, kicap or stock cubes. Estimated −30 % sodium.",
    nutrient: "sodium",
    factor: 0.7,
  },
  {
    key: "leached_veg",
    label: "Vegetables boiled, water thrown away",
    note: "Vegetables leached",
    detail: "Boiling and draining pulls potassium out. Estimated −20 % potassium.",
    nutrient: "potassium",
    factor: 0.8,
  },
];

const NOTE_PREFIX = "Cooking swaps: ";

/** Multipliers for sodium/potassium given the chosen swaps. */
export function swapFactors(keys: SwapKey[]): { sodium: number; potassium: number } {
  const f = { sodium: 1, potassium: 1 };
  for (const s of COOKING_SWAPS) if (keys.includes(s.key)) f[s.nutrient] *= s.factor;
  return f;
}

export function swapsToNote(keys: SwapKey[]): string | null {
  const notes = COOKING_SWAPS.filter((s) => keys.includes(s.key)).map((s) => s.note);
  return notes.length ? NOTE_PREFIX + notes.join("; ") : null;
}

export function swapsFromNote(note: string | null | undefined): SwapKey[] {
  if (!note) return [];
  return COOKING_SWAPS.filter((s) => note.includes(s.note)).map((s) => s.key);
}
