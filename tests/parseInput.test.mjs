import assert from "node:assert/strict";
import test from "node:test";
import {
  normaliseSearch, parseAge, parseEgfr, parseEmail, parseHeightCm, parseWeightKg, splitNumber,
} from "../lib/parseInput.ts";

const value = (r) => (r.ok ? r.value : `ERR ${r.error}`);

test("weight accepts units, spaces and decimal commas", () => {
  for (const t of ["70.5", " 70,5 ", "70.5kg", "70.5 KG", "~70.5 kilos"]) assert.equal(value(parseWeightKg(t)), 70.5, t);
  assert.equal(value(parseWeightKg("150 lb")), 68);
  assert.equal(value(parseWeightKg("")), null);
});

test("weight rejects unclear or impossible values", () => {
  for (const t of ["abc", "7 5", "70-75", "-70", "700", "70 cm", "1.2.3"]) assert.equal(parseWeightKg(t).ok, false, t);
});

test("height accepts metres, cm and feet", () => {
  for (const t of ["165", "165 cm", "1.65", "1,65 m", "1.65m"]) assert.equal(value(parseHeightCm(t)), 165, t);
  assert.equal(value(parseHeightCm("5'4\"")), 162.6);
  assert.equal(value(parseHeightCm("5 ft 4 in")), 162.6);
  assert.equal(value(parseHeightCm("5'")), 152.4);
  for (const t of ["5'14", "16", "1650", "tall"]) assert.equal(parseHeightCm(t).ok, false, t);
});

test("age, eGFR and thousands separators", () => {
  assert.equal(value(parseAge("62 years old")), 62);
  assert.equal(parseAge("620").ok, false);
  assert.equal(value(parseEgfr("42 mL/min")), 42);
  assert.equal(splitNumber("1,200 mg").value, 1200);
  assert.equal(splitNumber("1 200").value, 1200);
  assert.equal(splitNumber("0,125").value, 0.125);
});

test("email is trimmed and lower-cased, with a useful message", () => {
  assert.equal(value(parseEmail(" James@Gmail.com ")), "james@gmail.com");
  assert.match(value(parseEmail("james")), /@/);
  assert.match(value(parseEmail("james@gmail")), /after @/);
});

test("search ignores case, accents, hyphens and spaces", () => {
  assert.equal(normaliseSearch("  Nasi-Lemak "), normaliseSearch("nasi  lemak"));
  assert.equal(normaliseSearch("Laksá"), "laksa");
});
