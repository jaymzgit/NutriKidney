/** Forgiving word search for food names. Pure, so tests/ can run it in plain Node. */
import { normaliseSearch } from "./parseInput";

/** Malay and English words people use for the same food. */
const SAME: string[][] = [
  ["ayam", "chicken"], ["ikan", "fish"], ["telur", "egg"], ["nasi", "rice"], ["udang", "prawn", "shrimp"],
  ["daging", "beef"], ["sayur", "vegetable"], ["kobis", "kubis", "cabbage"], ["tauhu", "tofu"], ["roti", "bread"],
  ["bihun", "beehoon", "vermicelli"], ["mee", "mi", "noodle"], ["bubur", "porridge"], ["sup", "soup"],
  ["halia", "ginger"], ["timun", "cucumber"], ["nanas", "pineapple"], ["betik", "papaya"], ["epal", "apple"],
];

/** True when `a` and `b` differ by at most `max` typing slips (a swap of two letters counts as one). */
export function isNear(a: string, b: string, max = 1): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = prev;
    prev = row;
  }
  return prev[b.length] <= max;
}

/** Every typed word must be in the texts, allowing one slip in longer words. An empty search matches all. */
export function matchesSearch(query: string, texts: (string | null | undefined)[]): boolean {
  const q = normaliseSearch(query);
  if (!q) return !query.trim();
  const text = normaliseSearch(texts.filter(Boolean).join(" "));
  // "beehoon" finds "bee hoon".
  const joined = text.replace(/ /g, "");
  if (q.length >= 4 && joined.includes(q.replace(/ /g, ""))) return true;
  const words = text.split(" ");
  return q.split(" ").every((w) =>
    [w, ...SAME.filter((s) => s.includes(w)).flat()].some((term) =>
      // Joined text again, so "bihun" (beehoon) finds "bee hoon".
      (term.length >= 6 && joined.includes(term)) ||
      words.some((word) => word.includes(term) || (/^[a-z]{4,}$/.test(term) && isNear(term, word)))
    )
  );
}
