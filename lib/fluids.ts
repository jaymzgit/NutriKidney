/**
 * Fluid tracking — stored on the phone (PLAN.md D20), keyed by user and
 * local day, so it works offline and resets at midnight.
 *
 * The goal is whatever the patient's care team gives them; fluid needs in
 * CKD vary widely (often restricted on dialysis), so the default is only a
 * placeholder the patient should change.
 */
import { useCallback, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { dayKey } from "./streak";
import { pullFluids, pullSetting, pushFluids, pushSetting } from "./cloudSync";

export const DEFAULT_FLUID_GOAL_ML = 1500;
export const QUICK_ADD_ML = [150, 250, 500];

const entriesKey = (uid: string, day: string) => `fluids_${uid}_${day}`;
const goalKey = (uid: string) => `fluid_goal_${uid}`;

export function useFluids(userId: string | undefined) {
  const [entries, setEntries] = useState<number[]>([]);
  const [goal, setGoalState] = useState(DEFAULT_FLUID_GOAL_ML);
  const [day, setDay] = useState(() => dayKey(new Date()));
  // Latest entries, so two quick taps both count.
  const latest = useRef<number[]>([]);
  /** Goes up on every tap, so a slower cloud answer can't replace a newer drink. */
  const edits = useRef(0);
  const show = useCallback((list: number[]) => {
    latest.current = list;
    setEntries(list);
  }, []);

  // Reload on focus: another screen may have changed the goal, or the day rolled over.
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      const today = dayKey(new Date());
      setDay(today);
      const before = edits.current;
      AsyncStorage.multiGet([entriesKey(userId, today), goalKey(userId)])
        .then(async ([[, e], [, g]]) => {
          const localEntries: number[] = e ? JSON.parse(e) : [];
          const n = Number(g);
          const localGoal = g && n > 0 ? n : DEFAULT_FLUID_GOAL_ML;
          if (edits.current === before) show(localEntries);
          setGoalState(localGoal);
          // Cloud copy (another phone, or a reinstall) replaces it unless local is unsynced.
          const [cloudEntries, cloudGoal] = await Promise.all([
            pullFluids(userId, today, localEntries),
            pullSetting<number>(userId, "fluid_goal_ml", localGoal),
          ]);
          if (cloudEntries && edits.current === before) {
            show(cloudEntries);
            AsyncStorage.setItem(entriesKey(userId, today), JSON.stringify(cloudEntries)).catch(() => {});
          }
          if (cloudGoal && cloudGoal > 0) {
            setGoalState(cloudGoal);
            AsyncStorage.setItem(goalKey(userId), String(cloudGoal)).catch(() => {});
          }
        })
        .catch(() => {});
    }, [userId, show])
  );

  const save = useCallback(
    (next: number[]) => {
      edits.current++;
      show(next);
      if (userId) {
        AsyncStorage.setItem(entriesKey(userId, day), JSON.stringify(next)).catch(() => {});
        pushFluids(userId, day, next);
      }
    },
    [userId, day, show]
  );

  const add = useCallback((ml: number) => save([...latest.current, ml]), [save]);
  const undo = useCallback(() => save(latest.current.slice(0, -1)), [save]);

  // Debounced: the goal ruler emits every 100 mL notch while dragging.
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setGoal = useCallback(
    (ml: number) => {
      setGoalState(ml);
      if (userId) {
        AsyncStorage.setItem(goalKey(userId), String(ml)).catch(() => {});
        if (pushTimer.current) clearTimeout(pushTimer.current);
        pushTimer.current = setTimeout(() => pushSetting(userId, "fluid_goal_ml", ml), 600);
      }
    },
    [userId]
  );

  const total = entries.reduce((a, b) => a + b, 0);
  return { entries, total, goal, add, undo, setGoal };
}

/** Total mL per logged day for the last `days` days (for the doctor report). */
export async function fluidTotalsForDays(userId: string, days: number, now: Date = new Date()) {
  const keys: string[] = [];
  for (let i = 0; i < days; i++) {
    keys.push(dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
  }
  const pairs = await AsyncStorage.multiGet(keys.map((d) => entriesKey(userId, d)));
  const out: Record<string, number> = {};
  pairs.forEach(([, v], i) => {
    const list: number[] = v ? JSON.parse(v) : [];
    if (list.length) out[keys[i]] = list.reduce((a, b) => a + b, 0);
  });
  return out;
}
