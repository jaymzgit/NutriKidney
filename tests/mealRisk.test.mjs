import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
  resolve(spec, ctx, next) {
    return next(spec === "./ckdLimits" ? "./ckdLimits.ts" : spec, ctx);
  },
});
const { getMealRiskLevel } = await import("../lib/riskEngine.js");
const { getLimitsForStage } = await import("../lib/ckdLimits.ts");

const STAGES = ["1", "2", "3a", "3b", "4", "5", "hd", "pd", "tx"];
const KEYS = ["potassium", "phosphorus", "sodium", "protein"];
const none = { potassium: 0, phosphorus: 0, sodium: 0, protein: 0 };

/** Every stage, with and without diabetes, one nutrient at a time. */
const each = (check) => {
  let n = 0;
  for (const stage of STAGES)
    for (const diabetes of [false, true])
      for (const key of KEYS) {
        const limit = getLimitsForStage(stage, 60, diabetes)[key];
        check((share, today = 0) => {
          n++;
          return getMealRiskLevel([{ ...none, [key]: limit * share }], stage, 60, { ...none, [key]: limit * today }, diabetes).level;
        });
      }
  return n;
};

test("one meal alone: caution from 40% of a daily limit, danger above 60%", () => {
  const n = each((level) => {
    assert.equal(level(0.2), "safe");
    assert.equal(level(0.399), "safe");
    assert.equal(level(0.401), "caution");
    assert.equal(level(0.599), "caution");
    assert.equal(level(0.601), "danger");
  });
  assert.equal(n, 360);
});

test("a small meal is judged with what was already eaten today", () => {
  const n = each((level) => {
    assert.equal(level(0.1, 0.69), "safe");
    assert.equal(level(0.1, 0.71), "caution");
    assert.equal(level(0.1, 0.89), "caution");
    assert.equal(level(0.1, 0.91), "danger");
  });
  assert.equal(n, 288);
});

test("the worst nutrient decides, and items on one plate are added up", () => {
  const { sodium } = getLimitsForStage("4", 60, false);
  const half = { ...none, sodium: sodium * 0.35 };
  assert.equal(getMealRiskLevel([half], "4", 60, null, false).level, "safe");
  assert.equal(getMealRiskLevel([half, half], "4", 60, null, false).level, "danger");
});
