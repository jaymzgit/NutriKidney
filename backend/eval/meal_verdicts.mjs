/**
 * What does the app say when a CKD patient eats ONE standard serving of each dish?
 * Runs the app's own rule engine on every dish and stage, then repeats it with the
 * portion wrong by a known amount. Writes results/meal_verdicts.json.
 *
 *   node backend/eval/meal_verdicts.mjs
 */
import fs from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve(spec, ctx, next) {
    return next(spec === "./ckdLimits" ? "./ckdLimits.ts" : spec, ctx);
  },
});
const { getMealRiskLevel } = await import("../../lib/riskEngine.js");

const dishes = JSON.parse(fs.readFileSync(new URL("../data/food_db.json", import.meta.url)));
const WEIGHT_KG = 60;
const STAGES = { "1 and 2": "1", "3a and 3b": "3a", 4: "4", 5: "5", Haemodialysis: "hd", "Peritoneal dialysis": "pd", Transplant: "tx" };
const KEYS = ["potassium_mg", "phosphorus_mg", "sodium_mg", "protein_g"];
const LEVELS = ["safe", "caution", "danger"];
const ERRORS = [0.5, 0.74, 0.9, 1.1, 1.26, 1.5, 2];

const judge = (dish, stage, scale = 1, diabetes = false) =>
  getMealRiskLevel([Object.fromEntries(KEYS.map((k) => [k, dish[k] * scale]))], stage, WEIGHT_KG, null, diabetes);

const out = { weight_kg: WEIGHT_KG, dishes: dishes.length, stages: {} };
for (const [label, stage] of Object.entries(STAGES)) {
  const row = { safe: 0, caution: 0, danger: 0, danger_dishes: [], flagged_by: {}, portion_error: {} };
  for (const d of dishes) {
    const r = judge(d, stage);
    row[r.level]++;
    if (r.level === "danger") row.danger_dishes.push(d.name);
    for (const n of r.perNutrient) if (n.level !== "safe") row.flagged_by[n.key] = (row.flagged_by[n.key] ?? 0) + 1;
  }
  for (const e of ERRORS) {
    const c = { lower: 0, same: 0, higher: 0 };
    for (const d of dishes) {
      const diff = LEVELS.indexOf(judge(d, stage, e).level) - LEVELS.indexOf(judge(d, stage).level);
      c[diff < 0 ? "lower" : diff > 0 ? "higher" : "same"]++;
    }
    row.portion_error[e] = c;
  }
  const changed = dishes.filter((d) => judge(d, stage, 1, true).level !== judge(d, stage).level);
  row.changed_by_diabetes = changed.map((d) => d.name);
  out.stages[label] = row;
}
fs.writeFileSync(new URL("results/meal_verdicts.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
for (const [s, r] of Object.entries(out.stages)) console.log(s.padEnd(20), r.safe, r.caution, r.danger, JSON.stringify(r.flagged_by), JSON.stringify(r.portion_error), "diab", r.changed_by_diabetes.length, "|", r.danger_dishes.join(", "));
