/**
 * Ingredient-list check for kidney-relevant additives (PLAN.md 8.15).
 *
 * Phosphate additives are almost fully absorbed (~90–100 %) versus ~40–60 %
 * for natural phosphorus (Cupisti & Kalantar-Zadeh, Semin Nephrol 2013;
 * NIDDK: look for "phos" in ingredients). Potassium additives and salt
 * substitutes add hidden potassium (NIDDK). Malaysian labels use E or INS
 * numbers, e.g. "E339" or "(INS 451)".
 */

export type AdditiveCategory = "phosphate" | "potassium" | "sodium";

type Additive = { name: string; category: AdditiveCategory; codes: number[]; patterns: RegExp[] };

const A = (name: string, category: AdditiveCategory, codes: number[], ...patterns: RegExp[]): Additive => ({
  name,
  category,
  codes,
  patterns,
});

export const ADDITIVES: Additive[] = [
  A("Phosphoric acid", "phosphate", [338], /phosphoric acid/),
  A("Sodium phosphates", "phosphate", [339], /(mono|di|tri)?sodium (hydrogen )?phosphate/),
  A("Potassium phosphates", "phosphate", [340], /(mono|di|tri)?potassium (hydrogen )?phosphate/),
  A("Calcium phosphates", "phosphate", [341], /(mono|di|tri)?calcium (hydrogen )?phosphate/),
  A("Ammonium phosphates", "phosphate", [342], /ammonium phosphate/),
  A("Magnesium phosphates", "phosphate", [343], /magnesium phosphate/),
  A("Diphosphates (pyrophosphates)", "phosphate", [450], /pyrophosphate|diphosphate/),
  A("Triphosphates", "phosphate", [451], /tripolyphosphate|triphosphate/),
  A("Polyphosphates", "phosphate", [452], /\bpolyphosphate|hexametaphosphate/),
  A("Sodium aluminium phosphate", "phosphate", [541], /sodium alumin(i)?um phosphate/),
  A("Other phosphate (\"phos\")", "phosphate", [], /\b\w*phos\w*\b/),
  A("Potassium chloride (salt substitute)", "potassium", [508], /potassium chloride|lite salt|salt substitute|garam rendah natrium/),
  A("Potassium citrate", "potassium", [332], /potassium citrate/),
  A("Potassium lactate", "potassium", [326], /potassium lactate/),
  A("Potassium bicarbonate / carbonate", "potassium", [501], /potassium (bi)?carbonate/),
  A("Monosodium glutamate (MSG)", "sodium", [621], /monosodium glutamate|\bmsg\b|perisa glutamat/),
  A("Salt", "sodium", [], /\bsalt\b|\bgaram\b|sodium chloride/),
  A("Sodium nitrite / nitrate", "sodium", [250, 251], /sodium nitri(t|d)e|sodium nitrate/),
  A("Sodium bicarbonate (baking soda)", "sodium", [500], /sodium bicarbonate|baking soda/),
  A("Sodium benzoate", "sodium", [211], /sodium benzoate/),
];

export type AdditiveHit = { name: string; category: AdditiveCategory; matched: string };

export function findAdditives(ingredients: string): AdditiveHit[] {
  const text = ingredients.toLowerCase().replace(/\s+/g, " ");
  const hits: AdditiveHit[] = [];
  const seenPhos = new Set<string>();
  for (const a of ADDITIVES) {
    let matched: string | null = null;
    for (const p of a.patterns) {
      const m = text.match(p);
      if (m) {
        matched = m[0];
        break;
      }
    }
    if (!matched) {
      for (const c of a.codes) {
        const m = text.match(new RegExp(`\\b(?:e|ins)\\s*-?\\s*${c}[a-z]?\\b`));
        if (m) {
          matched = m[0];
          break;
        }
      }
    }
    if (!matched) continue;
    // The generic "phos" rule only adds words not already explained above.
    if (a.codes.length === 0 && a.category === "phosphate") {
      if (hits.some((h) => h.category === "phosphate") || seenPhos.has(matched)) continue;
    }
    if (a.category === "phosphate") seenPhos.add(matched);
    hits.push({ name: a.name, category: a.category, matched });
  }
  return hits;
}

export const CATEGORY_ADVICE: Record<AdditiveCategory, string> = {
  phosphate:
    "Phosphate additives are almost fully absorbed, unlike natural phosphorus. If your phosphate is high, choose a product without them.",
  potassium:
    "Adds hidden potassium. Salt substitutes are often potassium chloride. Avoid them unless your doctor says they're safe.",
  sodium: "Adds sodium. Compare labels and pick the one with the lowest sodium per serving.",
};
