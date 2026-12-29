import assert from "node:assert/strict";
import test from "node:test";
import { cartTotals, frequentFoodNames, PORTION_RULE, toLogItems, withPortion, withQuantity } from "../components/scan/cart.ts";
import { parseNumber } from "../lib/parseInput.ts";

const food = {
  name: "Satay", portion_g: 75, calories: 133, potassium_mg: 201, phosphorus_mg: 99, sodium_mg: 333,
  protein_g: 11.3, carbs_g: 7.7, fat_g: 6.1, confidence: 1,
};
const item = { ...food, base: food, id: "a", quantity: 1 };

test("portion changes scale every nutrient and never drift", () => {
  const doubled = withPortion(item, 150);
  assert.equal(doubled.sodium_mg, 666);
  assert.equal(doubled.protein_g, 22.6);
  let moved = withPortion(item, 10);
  for (let g = 15; g <= 75; g += 5) moved = withPortion(moved, g);
  assert.deepEqual({ ...moved, portionText: undefined }, { ...item, portionText: undefined });
});

test("portion and servings stay in range", () => {
  assert.equal(withPortion(item, 0).portion_g, 10);
  assert.equal(withPortion(item, 99999).portion_g, 2000);
  assert.equal(withQuantity(item, 0).quantity, 1);
  assert.equal(withQuantity(item, 21).quantity, 20);
});

test("typed portions are tolerant but not guessed", () => {
  for (const t of ["250", " 250 g", "~250g", "250 grams", "0.25 kg", "0,25kg"]) {
    assert.deepEqual(parseNumber(t, PORTION_RULE), { ok: true, value: 250 }, t);
  }
  for (const t of ["", "abc", "2 5", "5", "2500", "250 ml"]) assert.equal(parseNumber(t, PORTION_RULE).ok, false, t);
});

test("saved rows include servings and cooking swaps", () => {
  const cart = [withQuantity(item, 2)];
  assert.equal(cartTotals(cart).sodium, 666);
  const [row] = toLogItems(cart, { sodium: 0.7, potassium: 1 });
  assert.equal(row.food_name, "Satay ×2");
  assert.equal(row.portion_g, 150);
  assert.equal(row.sodium_mg, 466);
  assert.equal(row.potassium_mg, 402);
});

test("frequent foods ignore the servings suffix and keep recent ones first on a tie", () => {
  const meals = [["Popiah"], ["Satay ×2", "Soto"], ["Satay"], []].map((names) => ({
    meal_items: names.map((food_name) => ({ food_name })),
  }));
  assert.deepEqual(frequentFoodNames([...meals, {}], 2), ["Satay", "Popiah"]);
});
