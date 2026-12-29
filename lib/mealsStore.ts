/**
 * One shared copy of the signed-in user's meals (stale-while-revalidate).
 *
 * Seven screens read meals. They all share this list, so switching tabs shows
 * it at once and only refetches when it is older than STALE_MS. The last list
 * is also kept on the phone, so the app opens with content and works offline.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Meal } from "@/components/MealCard";
import { deleteMeal, fetchMeals, type CreateMealInput, type FetchedMeal } from "./mealsRepo";

const STALE_MS = 30_000;
/** How long Undo stays available before a meal is deleted for good. */
export const UNDO_MS = 5_000;

const cacheKey = (uid: string) => `meals_cache_${uid}`;

type State = {
  uid: string | null;
  meals: Meal[];
  /** True once there is a list to show, from the phone or the server. */
  hasData: boolean;
  loading: boolean;
  error: string | null;
};

const EMPTY: State = { uid: null, meals: [], hasData: false, loading: false, error: null };

let state = EMPTY;
let fetchedAt = 0;
let inflight: Promise<void> | null = null;
/** Identifies the newest request, so an older one can't write its answer. */
let request = 0;
/** Meals hidden while their delete can still be undone or is being sent. */
const removing = new Map<string, ReturnType<typeof setTimeout> | null>();
/** Goes up on every local change, so a fetch that started earlier can't undo it. */
let version = 0;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const getMealsState = () => state;
export function subscribeMeals(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type Items = CreateMealInput["items"];

const toMealItems = (items: Items): Meal["meal_items"] =>
  items.map((i) => ({
    food_name: i.food_name,
    portion_g: i.portion_g,
    calories: i.calories,
    potassium: i.potassium_mg,
    phosphorus: i.phosphorus_mg,
    sodium: i.sodium_mg,
    protein: i.protein_g,
  }));

function normalize(m: FetchedMeal): Meal {
  return {
    id: m.id,
    method: m.method as Meal["method"],
    risk_level: m.risk_level as Meal["risk_level"],
    notes: m.notes ?? undefined,
    logged_at: m.logged_at,
    photo_url: m.photo_url ?? undefined,
    total_calories: m.total_calories,
    total_potassium: m.total_potassium,
    total_phosphorus: m.total_phosphorus,
    total_sodium: m.total_sodium,
    total_protein: m.total_protein,
    meal_items: toMealItems(m.meal_items),
  };
}

/** A meal as logged on this phone, before the server has sent it back. */
export function mealFromPayload(p: CreateMealInput & { id: string; logged_at: string }): Meal {
  const sum = (k: keyof Items[number]) => p.items.reduce((a, i) => a + (Number(i[k]) || 0), 0);
  return {
    id: p.id,
    method: p.method as Meal["method"],
    risk_level: p.risk_level ?? undefined,
    notes: p.notes ?? undefined,
    logged_at: p.logged_at,
    total_calories: sum("calories"),
    total_potassium: sum("potassium_mg"),
    total_phosphorus: sum("phosphorus_mg"),
    total_sodium: sum("sodium_mg"),
    total_protein: sum("protein_g"),
    meal_items: toMealItems(p.items),
  };
}

/** Android can't read back a stored value over about 2 MB, so keep the newest 1000. */
const MAX_SAVED = 1000;

function save(uid: string, meals: Meal[]) {
  AsyncStorage.setItem(cacheKey(uid), JSON.stringify(meals.slice(0, MAX_SAVED))).catch(() => {});
}

/** Switch to this user's meals, or clear them (memory and phone) on sign out. */
export function setMealsUser(uid: string | null) {
  if (state.uid === uid) return;
  const previous = state.uid;
  // An unfinished delete is dropped: keeping a meal is safer than losing one.
  removing.forEach((t) => t && clearTimeout(t));
  removing.clear();
  version++;
  fetchedAt = 0;
  request++;
  inflight = null;
  set({ ...EMPTY, uid, loading: !!uid });
  if (previous) AsyncStorage.removeItem(cacheKey(previous)).catch(() => {});
  if (!uid) return;
  AsyncStorage.getItem(cacheKey(uid))
    .then((v) => {
      if (v && state.uid === uid && !state.hasData) set({ meals: JSON.parse(v), hasData: true });
    })
    .catch(() => {});
}

/** Refetch when the list is stale, or always with `force`. Screens share one request. */
export async function loadMeals(force = false): Promise<void> {
  const { uid } = state;
  if (!uid) return;
  if (!force && Date.now() - fetchedAt < STALE_MS) return;
  if (inflight) return inflight;
  const started = version;
  set({ loading: true, error: null });
  const id = ++request;
  inflight = (async () => {
    try {
      const meals = (await fetchMeals()).map(normalize);
      if (state.uid !== uid || request !== id) return;
      if (started !== version) {
        // A meal was added or deleted meanwhile: this answer is already out of date.
        inflight = null;
        return loadMeals(true);
      }
      fetchedAt = Date.now();
      save(uid, meals);
      set({ meals: meals.filter((m) => !removing.has(m.id)), hasData: true, loading: false });
    } catch (e: any) {
      if (state.uid === uid && request === id) set({ loading: false, error: e?.message || "Failed to load meals" });
    } finally {
      if (request === id) inflight = null;
    }
  })();
  return inflight;
}

/** Called as a queued meal finishes syncing, so it never blinks out of the list. */
export function addSyncedMeal(uid: string, payload: CreateMealInput & { id: string; logged_at: string }) {
  if (state.uid !== uid) return;
  version++;
  fetchedAt = 0; // the server copy also has the photo
  const meals = [mealFromPayload(payload), ...state.meals.filter((m) => m.id !== payload.id)];
  save(uid, meals);
  set({ meals });
}

/**
 * Hide a synced meal now and delete it after UNDO_MS. Returns undo(), which is
 * true if the meal was brought back. If the delete fails the meal comes back
 * and `onError` runs.
 */
export function removeMeal(id: string, onError: (e: Error) => void): () => boolean {
  const { uid } = state;
  const meal = state.meals.find((m) => m.id === id);
  if (!uid || !meal || removing.has(id)) return () => false;

  const putBack = () => {
    removing.delete(id);
    version++;
    if (state.uid === uid && !state.meals.some((m) => m.id === id)) set({ meals: [...state.meals, meal] });
  };
  const timer = setTimeout(async () => {
    removing.set(id, null);
    try {
      await deleteMeal(id);
      if (state.uid !== uid) return;
      version++;
      removing.delete(id);
      save(uid, state.meals);
    } catch (e: any) {
      if (state.uid !== uid) return;
      putBack();
      onError(e instanceof Error ? e : new Error(String(e)));
    }
  }, UNDO_MS);

  removing.set(id, timer);
  version++;
  set({ meals: state.meals.filter((m) => m.id !== id) });

  return () => {
    // Too late once the delete has been sent.
    if (removing.get(id) !== timer) return false;
    clearTimeout(timer);
    putBack();
    return true;
  };
}
