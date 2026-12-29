import assert from "node:assert/strict";
import test from "node:test";
import { markAdditiveCodes, parseIngredients } from "../components/labelText.ts";
import { findAdditives } from "../lib/additives.ts";

const found = (t) => findAdditives(markAdditiveCodes(t)).map((h) => h.category);

test("additive numbers are found however the label writes them", () => {
  for (const t of ["E339", "e 339", "INS 339", "INS No. 339", "INS339(ii)", "stabiliser (339)", "Emulsifier: 339", "339",
    "water,339,sugar", "acidity regulator (330, 339(ii))", "330 and 339"]) {
    assert.ok(found(t).includes("phosphate"), t);
  }
  assert.deepEqual(found("emulsifiers (450,451,452)"), ["phosphate", "phosphate", "phosphate"]);
});

test("amounts are not additive numbers", () => {
  for (const t of ["450 g", "chicken (450 g), water", "net weight 340 ml", "calories 450 kcal"]) assert.deepEqual(found(t), [], t);
});

test("a one or two letter entry is not checked", () => {
  assert.equal(parseIngredients(" a ").ok, false);
  assert.deepEqual(parseIngredients(" salt "), { ok: true, value: "salt" });
});
