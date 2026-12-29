import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useToast } from "@/components/Toast";
import { useAuth } from "./AuthContext";
import { supabase } from "./supabase";

export type BodyKey = "weight" | "height" | "age";
export type BodyValues = Record<BodyKey, number | null>;
export type WeightEntry = { id: string; weight_kg: number; recorded_at: string };

const COLUMN = { weight: "weight_kg", height: "height_cm", age: "age" } as const;
/** Wait for the wheel to settle before saving. */
const SETTLE_MS = 800;

const byDate = (a: WeightEntry, b: WeightEntry) => a.recorded_at.localeCompare(b.recorded_at);

/**
 * Weight, height and age on Profile. A change shows at once and saves in the
 * background. If saving fails the old value comes back, with a Retry.
 */
export function useBodyStats() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const userId = user?.id;

  /** Values shown before the server has them. Anything not here comes from the profile. */
  const [shown, setShown] = useState<Partial<BodyValues>>({});
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<WeightEntry[] | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);

  const unsent = useRef<Partial<BodyValues>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Saves run one after another, so a slow old one cannot overwrite a new one.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const values: BodyValues = {
    weight: "weight" in shown ? shown.weight! : user?.weight_kg ?? null,
    height: "height" in shown ? shown.height! : user?.height_cm ?? null,
    age: "age" in shown ? shown.age! : user?.age ?? null,
  };

  /** Newest 60 entries, oldest first. null when loading failed. */
  const loadHistory = useCallback(async (): Promise<WeightEntry[] | null> => {
    if (!userId) return null;
    const { data, error } = await supabase
      .from("weight_history")
      .select("id, weight_kg, recorded_at")
      .eq("user_id", userId)
      .order("recorded_at", { ascending: false })
      .limit(60);
    setHistoryFailed(!!error);
    if (error) return null;
    const entries = [...data].reverse();
    setHistory(entries);
    return entries;
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  /** Stop showing our copy of these values, unless the user has changed them again since. */
  const release = (patch: Partial<BodyValues>) =>
    setShown((s) => {
      const next = { ...s };
      for (const k of Object.keys(patch) as BodyKey[]) {
        if (next[k] === patch[k] && !(k in unsent.current)) delete next[k];
      }
      return next;
    });

  const enqueue = (job: () => Promise<void>) => {
    queue.current = queue.current.then(async () => {
      setSaving(true);
      try {
        await job();
      } catch (e: any) {
        console.log("[body] job failed:", e?.message); // never block the next save
      } finally {
        setSaving(false);
      }
    });
  };

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patch = unsent.current;
    unsent.current = {};
    const keys = Object.keys(patch) as BodyKey[];
    if (!keys.length || !userId) return;

    enqueue(async () => {
      try {
        await updateProfile(Object.fromEntries(keys.map((k) => [COLUMN[k], patch[k]])));
      } catch (e: any) {
        console.log("[body] save failed:", e?.message);
        release(patch);
        toast(`Could not save your ${keys.join(" and ")}. The old value is back.`, "danger", {
          action: { label: "Retry", onPress: () => change(patch, true) },
          durationMs: 8000,
        });
        return;
      }
      release(patch);
      if (patch.weight == null) return;
      // One row per day (unique user_id + recorded_at), so a second change today updates it.
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const { error } = await supabase
        .from("weight_history")
        .upsert({ user_id: userId, weight_kg: patch.weight, recorded_at: today }, { onConflict: "user_id,recorded_at" });
      if (error) {
        console.log("[weight_history] save failed:", error.message);
        toast("Weight saved, but it could not be added to the chart.", "info");
      } else await loadHistory();
    });
  };

  /** Show a new value now. `now` saves at once, otherwise when the wheel has settled. */
  const change = (patch: Partial<BodyValues>, now = false) => {
    unsent.current = { ...unsent.current, ...patch };
    setShown((s) => ({ ...s, ...patch }));
    if (timer.current) clearTimeout(timer.current);
    if (now) flush();
    else timer.current = setTimeout(flush, SETTLE_MS);
  };

  /** Remove an entry now, put it back if the server refuses. */
  const deleteEntry = (entry: WeightEntry) => {
    const left = (history ?? []).filter((e) => e.id !== entry.id);
    const wasLatest = !left.some((e) => e.recorded_at > entry.recorded_at);
    setHistory(left);

    enqueue(async () => {
      const { error } = await supabase.from("weight_history").delete().eq("id", entry.id);
      if (error) {
        console.log("[weight_history] delete failed:", error.message);
        setHistory((h) => [...(h ?? []).filter((e) => e.id !== entry.id), entry].sort(byDate));
        toast("Could not delete that entry. It is back in the list.", "danger", {
          action: { label: "Retry", onPress: () => deleteEntry(entry) },
          durationMs: 8000,
        });
        return;
      }
      const remaining = (await loadHistory()) ?? left;
      if (!wasLatest) return;

      // The newest entry is gone: use the one before it, or limits would keep the deleted weight.
      const weight = remaining[remaining.length - 1]?.weight_kg ?? null;
      delete unsent.current.weight;
      setShown((s) => ({ ...s, weight }));
      const fix = async () => {
        try {
          await updateProfile({ weight_kg: weight });
        } catch (e: any) {
          console.log("[weight_history] profile sync after delete failed:", e?.message);
          toast("Entry deleted, but your current weight was not updated.", "danger", {
            action: { label: "Retry", onPress: () => enqueue(fix) },
            durationMs: 8000,
          });
        }
        release({ weight });
      };
      await fix();
    });
  };

  return { values, change, saving, history, historyFailed, loadHistory, deleteEntry };
}
