/**
 * Looks for the user's saved food allergies in recipe text.
 *
 * It can only warn. A recipe with no match is "nothing spotted", never "safe":
 * brands, sauces and cross-contact are not in the text. When unsure it warns.
 */
import { recipeById, type Recipe } from "@/data/recipes";
import { normaliseSearch } from "./parseInput";
import { isNear } from "./textMatch";

type Group = {
  /** Words for the allergy itself. */
  names: string[];
  /** Foods that contain it. Typing one of these also means the whole group. */
  foods: string[];
  /** Look-alikes to ignore, e.g. coconut milk is not dairy. */
  except?: string[];
};

const GROUPS: Group[] = [
  { names: [], foods: ["peanut", "groundnut", "kacang tanah", "satay sauce", "kuah kacang", "nut"], except: ["tree nut"] },
  {
    names: ["tree nut"],
    foods: ["nut", "almond", "badam", "cashew", "gajus", "walnut", "hazelnut", "pistachio", "macadamia", "pecan", "praline", "marzipan"],
  },
  {
    names: ["shellfish", "seafood", "crustacean", "mollusc", "makanan laut"],
    foods: [
      "prawn", "shrimp", "udang", "crab", "ketam", "lobster", "crayfish", "squid", "sotong", "octopus", "clam", "lala",
      "cockle", "kerang", "oyster", "tiram", "mussel", "kupang", "scallop", "abalone", "belacan", "belachan", "cincalok", "xo sauce",
    ],
  },
  {
    names: ["fish", "seafood", "makanan laut"],
    foods: [
      "ikan", "ikan bilis", "anchovy", "anchovies", "tilapia", "siakap", "barramundi", "salmon", "tuna", "cod", "sardine",
      "mackerel", "tenggiri", "kembung", "pomfret", "bawal", "snapper", "grouper", "budu", "dashi", "bonito", "surimi",
    ],
    except: ["fish mint"],
  },
  { names: [], foods: ["egg", "telur", "telor", "mayonnaise", "mayo", "omelette", "meringue", "kaya", "albumen"] },
  {
    names: ["dairy", "lactose", "tenusu"],
    foods: [
      "milk", "susu", "butter", "mentega", "cheese", "keju", "cream", "yogurt", "yoghurt", "yoghourt", "ghee", "minyak sapi", "whey",
      "casein", "custard", "paneer", "mozzarella", "parmesan", "cheddar",
    ],
    except: [
      "coconut milk", "coconut cream", "soy milk", "soya milk", "rice milk", "oat milk", "almond milk", "cream of tartar",
      "peanut butter", "almond butter", "cashew butter", "nut butter", "cocoa butter", "steamed egg custard",
    ],
  },
  {
    names: ["gluten", "celiac", "coeliac", "gandum"],
    foods: [
      "wheat", "flour", "tepung", "bread", "breadcrumb", "roti", "toast", "oat", "barley", "barli", "rye", "malt", "noodle",
      "mee", "pasta", "spaghetti", "macaroni", "semolina", "couscous", "bun", "biscuit", "cracker", "cake", "seitan", "kicap", "soy sauce", "soya sauce",
    ],
    except: ["rice flour", "tepung beras", "corn flour", "cornflour", "tapioca flour", "rice noodle", "glass noodle"],
  },
  {
    names: ["soybean", "soya bean", "kacang soya"],
    foods: ["soy", "soya", "tofu", "tauhu", "taufu", "tempeh", "tempe", "kicap", "miso", "edamame", "tauchu", "taucu", "fucuk", "teriyaki", "hoisin", "oyster sauce"],
  },
  { names: [], foods: ["sesame", "bijan", "tahini"] },
  { names: [], foods: ["chicken", "ayam"] },
  { names: [], foods: ["beef", "daging lembu"] },
  { names: ["bawang"], foods: ["onion", "shallot", "bawang merah", "leek", "chive"] },
  { names: ["bawang"], foods: ["garlic", "bawang putih"] },
  { names: [], foods: ["chilli", "chili", "cili", "cabai", "sambal"] },
  { names: [], foods: ["pineapple", "nanas"] },
  { names: [], foods: ["papaya", "betik"] },
  { names: [], foods: ["mushroom", "cendawan"] },
  { names: ["citrus"], foods: ["lime", "lemon", "orange", "calamansi", "limau"] },
];

/** Whole words, singular or plural, on text from normaliseSearch(). */
const wordsRe = (terms: string[]) =>
  new RegExp(`\\b(?:${[...terms].sort((a, b) => b.length - a.length).join("|")})(?:s|es)?\\b`, "g");
const without = (text: string, terms: string[] = []) => (terms.length ? text.replace(wordsRe(terms), " | ") : text);

const FILLER =
  /\b(allerg(y|ies|ic|ens?)|alahan|alergi|intoleran(t|ce|ces)|sensitiv(e|ity)|to|the|my|i|am|is|have|has|food|foods|products?|all|any|known|mild|severe|kepada|saya)\b/g;
const NONE = /^(none|no|nil|nope|na|n a|not applicable|nothing|tiada|tidak|tidak ada|tak ada|takde|)$/;

/** Split what the user typed into single allergies. "none" and "no known allergies" give an empty list. */
export function parseAllergies(saved: string | null | undefined): string[] {
  const all = (saved ?? "").trim();
  if (!all || /^n\s*\/\s*a\.?$/i.test(all)) return [];
  return all
    .split(/[,;/\n&+•()]|\.\s|、|，|\b(?:and|or|dan|atau)\b/i)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s) && !(isLatin(s) && NONE.test(core(s))));
}

const isLatin = (s: string) => !!normaliseSearch(s);
const core = (s: string) => normaliseSearch(s).replace(FILLER, " ").replace(/\s+/g, " ").trim();

function groupsFor(term: string): Group[] {
  const exact = GROUPS.filter((g) => without(term, g.except).match(wordsRe([...g.names, ...g.foods])));
  if (exact.length) return exact;
  // "penuts" and "diary" are clearly peanuts and dairy.
  return GROUPS.filter((g) =>
    [...g.names, ...g.foods].some((n) => n.length >= 5 && term.split(" ").some((w) => isNear(w, n) || isNear(w, `${n}s`)))
  );
}

export type AllergyHit = { saved: string; foods: string[] };
export type AllergyCheck = {
  /** What the user saved, one entry per allergy. */
  saved: string[];
  hits: AllergyHit[];
  /** Saved in a script this check can't read. Tell the user, never skip silently. */
  unchecked: string[];
};

export function checkAllergies(saved: string | null | undefined, texts: string[]): AllergyCheck {
  const terms = parseAllergies(saved);
  const text = texts.map(normaliseSearch).join(" | ");
  const hits: AllergyHit[] = [];
  const unchecked: string[] = [];
  for (const label of terms) {
    const term = core(label);
    if (!term) {
      unchecked.push(label);
      continue;
    }
    const groups = groupsFor(term);
    const found = groups.length
      ? groups.flatMap((g) => without(text, g.except).match(wordsRe([...g.names, ...g.foods])) ?? [])
      : text.match(wordsRe([term.replace(/s$/, "")])) ?? [];
    if (found.length) hits.push({ saved: label, foods: [...new Set(found)] });
  }
  return { saved: terms, hits, unchecked };
}

/** Text of one of our own recipes, minus "no belacan" style notes about what is left out. */
function recipeText(r: Recipe): string[] {
  const left = (s: string) => s.replace(/\b(no|not|skip|skipping|without|instead of)\b[^.;:,\u2014]*/gi, " ");
  const texts = [
    r.title,
    ...r.ingredients,
    ...r.steps.map(left),
    // Tips that compare sodium talk about other dishes, not this one.
    ...r.kidneyTips.filter((t) => !/sodium/i.test(t)).map(left),
  ];
  const blend = recipeById("herb-blend");
  const usesBlend = r.id !== "herb-blend" && texts.some((t) => /herb (seasoning )?blend/i.test(t));
  return usesBlend && blend ? [...texts, ...blend.ingredients] : texts;
}

export const checkRecipe = (saved: string | null | undefined, r: Recipe) => checkAllergies(saved, recipeText(r));
