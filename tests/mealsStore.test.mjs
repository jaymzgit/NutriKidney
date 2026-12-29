import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test, { beforeEach, mock } from "node:test";

// Stand-ins for the phone storage and Supabase.
const fake = (globalThis.__fake = { disk: new Map(), fetchMeals: null, deleteMeal: null });
const stub = (code) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.endsWith("async-storage"))
      return stub(`const d = globalThis.__fake.disk; export default {
        getItem: async (k) => d.get(k) ?? null,
        setItem: async (k, v) => { d.set(k, v); },
        removeItem: async (k) => { d.delete(k); } };`);
    if (spec === "./mealsRepo")
      return stub(`export const fetchMeals = () => globalThis.__fake.fetchMeals();
        export const deleteMeal = (id) => globalThis.__fake.deleteMeal(id);`);
    return next(spec, ctx);
  },
});
const store = await import("../lib/mealsStore.ts");

const row = (id) => ({ id, method: "manual", logged_at: `2026-12-29T0${id.length}:00:00Z`, meal_items: [], total_potassium: 5 });
const payload = (id) => ({ id, logged_at: "2026-12-29T09:00:00Z", method: "manual", items: [{ food_name: "Rice", potassium_mg: 50 }] });
const ids = () => store.getMealsState().meals.map((m) => m.id).sort();
const settle = () => new Promise((r) => setImmediate(r));

beforeEach(async () => {
  store.setMealsUser(null);
  await settle();
  fake.disk.clear();
  fake.fetchMeals = async () => [row("a"), row("bb")];
  fake.deleteMeal = async () => {};
  store.setMealsUser("u1");
  await settle();
});

test("screens share one request and reuse a fresh list", async () => {
  let calls = 0;
  fake.fetchMeals = async () => { calls++; return [row("a")]; };
  await Promise.all([store.loadMeals(), store.loadMeals(), store.loadMeals(true)]);
  await store.loadMeals();
  assert.equal(calls, 1);
});

test("a failed refresh keeps the old meals", async () => {
  await store.loadMeals();
  fake.fetchMeals = async () => { throw new Error("offline"); };
  await store.loadMeals(true);
  assert.deepEqual(ids(), ["a", "bb"]);
  assert.equal(store.getMealsState().error, "offline");
});

test("a meal synced during a refresh is not dropped by the older answer", async () => {
  let release, calls = 0;
  fake.fetchMeals = () => (++calls === 1 ? new Promise((r) => { release = r; }) : Promise.resolve([row("a"), row("new")]));
  const loading = store.loadMeals(true);
  store.addSyncedMeal("u1", payload("new"));
  release([row("a")]);
  await loading;
  assert.deepEqual(ids(), ["a", "new"]);
  assert.equal(calls, 2);
});

test("one user's answer never shows for the next user", async () => {
  let release;
  fake.fetchMeals = () => new Promise((r) => { release = r; });
  const loading = store.loadMeals(true);
  store.setMealsUser("u2");
  release([row("a")]);
  await loading;
  assert.deepEqual(ids(), []);
  assert.equal(fake.disk.has("meals_cache_u1"), false);
});

test("delete hides at once, can be undone, and comes back if it fails", async () => {
  await store.loadMeals();
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const undo = store.removeMeal("a", () => {});
    assert.deepEqual(ids(), ["bb"]);
    assert.equal(undo(), true);
    assert.deepEqual(ids(), ["a", "bb"]);

    let message;
    fake.deleteMeal = async () => { throw new Error("no network"); };
    const late = store.removeMeal("a", (e) => { message = e.message; });
    mock.timers.tick(store.UNDO_MS);
    assert.equal(late(), false);
    await settle();
    assert.deepEqual(ids(), ["a", "bb"]);
    assert.equal(message, "no network");
  } finally {
    mock.timers.reset();
  }
});
