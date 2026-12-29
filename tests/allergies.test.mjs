import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, import.meta.url).href, ctx);
    if (/^\.\/\w+$/.test(spec)) return next(`${spec}.ts`, ctx);
    return next(spec, ctx);
  },
});
const { checkAllergies, checkRecipe, parseAllergies } = await import("../lib/allergies.ts");
const { matchesSearch } = await import("../lib/textMatch.ts");
const { RECIPES, recipeById } = await import("../data/recipes.ts");

const foods = (saved, ...texts) => checkAllergies(saved, texts).hits.flatMap((h) => h.foods);
const flagged = (saved) => RECIPES.filter((r) => checkRecipe(saved, r).hits.length).map((r) => r.id);

test("splits what people type and understands none", () => {
  assert.deepEqual(parseAllergies("Peanuts, shellfish and dairy"), ["Peanuts", "shellfish", "dairy"]);
  for (const t of [null, "", "  ", "none", "No", "N/A", "nil.", "No known allergies", "no food allergies", "Tiada", "tidak ada", "-"])
    assert.deepEqual(parseAllergies(t), [], String(t));
});

test("matches other names for the same allergen, in English and Malay", () => {
  assert.deepEqual(foods("shellfish", "1 tsp belacan"), ["belacan"]);
  assert.deepEqual(foods("udang", "200 g shrimps"), ["shrimps"]);
  assert.deepEqual(foods("dairy products", "1 tsp unsalted butter"), ["butter"]);
  assert.deepEqual(foods("nuts", "50 g peanuts"), ["peanuts"]);
  assert.deepEqual(foods("allergic to seafood", "ikan bilis"), ["ikan bilis"]);
  assert.deepEqual(foods("gluten", "2 tbsp kicap"), ["kicap"]);
});

test("forgives spelling slips", () => {
  for (const [typed, text] of [["penuts", "peanut"], ["shelfish", "prawn"], ["diary", "milk"], ["eggs", "Egg whites"]])
    assert.equal(foods(typed, text).length > 0, true, typed);
});

test("does not warn about look-alikes", () => {
  assert.deepEqual(foods("milk", "200 mL coconut milk"), []);
  assert.deepEqual(foods("fish", "shellfish"), []);
  assert.deepEqual(foods("egg", "1 eggplant"), []);
  assert.deepEqual(foods("nuts", "coconut, nutmeg"), []);
});

test("an allergy with no group is matched word for word", () => {
  assert.deepEqual(foods("cinnamon", "Pinch of cinnamon"), ["cinnamon"]);
  assert.deepEqual(foods("cinnamon", "Pinch of cumin"), []);
});

test("scripts it can't read are reported, not skipped", () => {
  const c = checkAllergies("花生, egg", ["1 egg"]);
  assert.deepEqual(c.unchecked, ["花生"]);
  assert.equal(c.hits.length, 1);
});

test("our recipes: finds real ingredients, ignores what is left out", () => {
  assert.deepEqual(flagged("eggs").sort(), ["beehoon-soup", "bihun-goreng-lite", "egg-white-omelette", "nasi-goreng-lite", "telur-kukus"]);
  assert.deepEqual(flagged("shellfish"), []);
  assert.deepEqual(flagged("dairy"), ["roti-bakar"]);
  assert.deepEqual(flagged("soy"), ["tofu-taugeh"]);
  assert.equal(flagged("fish").includes("steamed-fish"), true);
  assert.equal(flagged("sesame").includes("telur-kukus"), true);
  // Cumin is only in the herb blend the dish uses.
  assert.equal(checkRecipe("cumin", recipeById("chicken-cabbage")).hits.length, 1);
});

test("search forgives case, dashes, joined words, typos and Malay names", () => {
  const texts = ["Bee hoon soup with egg white", "Choy sum"];
  for (const q of ["", " BEE-HOON ", "beehoon", "telur", "soup egg", "sooup", "bihun"]) assert.equal(matchesSearch(q, texts), true, q);
  for (const q of ["chicken", "soup durian", "?!"]) assert.equal(matchesSearch(q, texts), false, q);
  assert.equal(matchesSearch("chiken", ["Chicken rice"]), true);
});
