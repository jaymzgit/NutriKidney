/**
 * Best-effort cloud copy of phone-stored data (PLAN.md 8.15):
 * user_fluids (per day) and user_settings (fluid goal, meal plan, imported
 * recipes). Tables come from backend/migrations/002_user_fluids_settings.sql.
 *
 * Rules: the phone copy is written first and always works offline. Each
 * local write marks the item "dirty"; a successful push clears it. On load,
 * a dirty item is pushed (local wins) — otherwise the cloud copy, if any,
 * replaces the phone copy. Every failure is swallowed (no tables yet,
 * offline), so this never breaks the screen.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

type SettingKey = "fluid_goal_ml" | "meal_plan" | "imported_recipes";

const dirtyKey = (uid: string, id: string) => `cloud_dirty_${uid}_${id}`;

async function markDirty(uid: string, id: string, dirty: boolean) {
  try {
    if (dirty) await AsyncStorage.setItem(dirtyKey(uid, id), "1");
    else await AsyncStorage.removeItem(dirtyKey(uid, id));
  } catch {}
}

async function isDirty(uid: string, id: string) {
  try {
    return (await AsyncStorage.getItem(dirtyKey(uid, id))) === "1";
  } catch {
    return false;
  }
}

/* ── Settings ─────────────────────────────────────── */

export async function pushSetting(uid: string, key: SettingKey, value: unknown) {
  await markDirty(uid, key, true);
  try {
    const { error } = await supabase
      .from("user_settings")
      .upsert({ user_id: uid, [key]: value, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (!error) await markDirty(uid, key, false);
  } catch {}
}

/**
 * Returns the cloud value to use, or undefined to keep the phone value.
 * Pushes `local` instead when it has unsynced changes.
 */
export async function pullSetting<T>(uid: string, key: SettingKey, local: T): Promise<T | undefined> {
  try {
    if (await isDirty(uid, key)) {
      await pushSetting(uid, key, local);
      return undefined;
    }
    const { data, error } = await supabase.from("user_settings").select(key).eq("user_id", uid).maybeSingle();
    if (error || !data) return undefined;
    const v = (data as Record<string, unknown>)[key];
    return v == null ? undefined : (v as T);
  } catch {
    return undefined;
  }
}

/* ── Fluids ───────────────────────────────────────── */

export async function pushFluids(uid: string, day: string, entries: number[]) {
  const id = `fluids_${day}`;
  await markDirty(uid, id, true);
  try {
    const { error } = await supabase
      .from("user_fluids")
      .upsert({ user_id: uid, day, entries, updated_at: new Date().toISOString() }, { onConflict: "user_id,day" });
    if (!error) await markDirty(uid, id, false);
  } catch {}
}

export async function pullFluids(uid: string, day: string, local: number[]): Promise<number[] | undefined> {
  try {
    if (await isDirty(uid, `fluids_${day}`)) {
      await pushFluids(uid, day, local);
      return undefined;
    }
    const { data, error } = await supabase.from("user_fluids").select("entries").eq("user_id", uid).eq("day", day).maybeSingle();
    if (error || !data) return undefined;
    return Array.isArray(data.entries) ? (data.entries as number[]) : undefined;
  } catch {
    return undefined;
  }
}
