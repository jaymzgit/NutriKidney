/**
 * Gamification — Kidney Score, daily quests, XP/levels and badges.
 *
 * Everything is derived from the meal log (PLAN.md D22): nothing is stored,
 * so deleting a meal updates every reward automatically.
 */
import {
  Award,
  CalendarCheck,
  Camera,
  Droplets,
  Flame,
  Leaf,
  Sparkles,
  Star,
  Trophy,
  Utensils,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import type { Meal } from "@/components/MealCard";
import type { NutrientLimits } from "./ckdLimits";
import { SLOTS, SLOT_LABEL, slotForTime, type KidneyTotals, type MealSlot } from "./mealTargets";
import { swapsFromNote } from "./cookingSwaps";
import { dayKey } from "./streak";

/* ── Kidney Score ─────────────────────────────────── */

const SCORE_KEYS = ["sodium", "potassium", "phosphorus", "protein"] as const;

/** Penalty per nutrient, 0–25: none up to 80 % of target, rising after. */
function penalty(ratio: number): number {
  if (ratio <= 0.8) return 0;
  if (ratio <= 1) return ((ratio - 0.8) / 0.2) * 10;
  return Math.min(25, 10 + (ratio - 1) * 30);
}

/**
 * 0–100, higher is kinder to the kidneys. Compares totals with targets
 * (a day's limits, or one meal's slot targets).
 */
export function kidneyScore(totals: KidneyTotals, targets: KidneyTotals): number {
  let p = 0;
  for (const k of SCORE_KEYS) {
    if (targets[k] > 0) p += penalty(totals[k] / targets[k]);
  }
  return Math.max(0, Math.round(100 - p));
}

export function scoreVerdict(score: number): {
  label: string;
  level: "safe" | "caution" | "danger";
} {
  if (score >= 80) return { label: "Kidney-friendly", level: "safe" };
  if (score >= 50) return { label: "Moderate", level: "caution" };
  return { label: "High burden", level: "danger" };
}

/* ── Helpers over meals ───────────────────────────── */

function totalsOf(meals: Meal[]): KidneyTotals {
  return meals.reduce(
    (a, m) => ({
      sodium: a.sodium + (m.total_sodium || 0),
      potassium: a.potassium + (m.total_potassium || 0),
      phosphorus: a.phosphorus + (m.total_phosphorus || 0),
      protein: a.protein + (m.total_protein || 0),
    }),
    { sodium: 0, potassium: 0, phosphorus: 0, protein: 0 }
  );
}

function withinLimits(t: KidneyTotals, limits: NutrientLimits): boolean {
  return SCORE_KEYS.every((k) => t[k] <= limits[k]);
}

function hasSaltSwap(m: Meal): boolean {
  return swapsFromNote(m.notes).includes("herbs_no_salt");
}

function byDay(meals: Meal[]): Map<string, Meal[]> {
  const map = new Map<string, Meal[]>();
  for (const m of meals) {
    const k = dayKey(new Date(m.logged_at));
    const list = map.get(k);
    if (list) list.push(m);
    else map.set(k, [m]);
  }
  return map;
}

/* ── Daily quests ─────────────────────────────────── */

/** Slot saved in the meal notes ("Lunch · …"), else guessed from the time. */
export function slotOfMeal(m: Meal): MealSlot {
  return SLOTS.find((s) => m.notes?.startsWith(SLOT_LABEL[s])) ?? slotForTime(new Date(m.logged_at));
}

export type Quest = {
  key: string;
  title: string;
  xp: number;
  done: boolean;
  icon: LucideIcon;
};

const SLOT_QUEST: { slot: MealSlot; title: string }[] = [
  { slot: "breakfast", title: "Log breakfast" },
  { slot: "lunch", title: "Log lunch" },
  { slot: "dinner", title: "Log dinner" },
];

export function dailyQuests(
  todayMeals: Meal[],
  limits: NutrientLimits,
  fluidEntries: number,
  hasStage: boolean
): Quest[] {
  const slots = new Set(todayMeals.map(slotOfMeal));
  const quests: Quest[] = SLOT_QUEST.map(({ slot, title }) => ({
    key: slot,
    title,
    xp: 10,
    done: slots.has(slot),
    icon: Utensils,
  }));
  if (hasStage) {
    quests.push({
      key: "limits",
      title: "Stay within all 4 limits",
      xp: 20,
      done: todayMeals.length > 0 && withinLimits(totalsOf(todayMeals), limits),
      icon: Star,
    });
  }
  quests.push(
    {
      key: "fluids",
      title: "Track 3 drinks",
      xp: 10,
      done: fluidEntries >= 3,
      icon: Droplets,
    },
    {
      key: "salt",
      title: "Cook with herbs instead of salt",
      xp: 15,
      done: todayMeals.some(hasSaltSwap),
      icon: Leaf,
    }
  );
  return quests;
}

/* ── XP and levels ────────────────────────────────── */

const LEVEL_NAMES = ["Sprout", "Seedling", "Leaf", "Blossom", "Kidney Hero", "Kidney Champion"];

/**
 * XP earned across the whole history: 10 per meal (max 4 a day), 20 per day
 * within every limit, 15 per meal cooked with herbs instead of salt.
 */
export function totalXp(meals: Meal[], limits: NutrientLimits, hasStage: boolean): number {
  let xp = 0;
  for (const dayMeals of byDay(meals).values()) {
    xp += Math.min(dayMeals.length, 4) * 10;
    if (hasStage && withinLimits(totalsOf(dayMeals), limits)) xp += 20;
    xp += dayMeals.filter(hasSaltSwap).length * 15;
  }
  return xp;
}

/** Level n needs 50·(n−1)² XP: 0, 50, 200, 450, 800, 1250 … */
export function levelFor(xp: number): {
  level: number;
  name: string;
  current: number;
  next: number;
} {
  const level = Math.floor(Math.sqrt(xp / 50)) + 1;
  return {
    level,
    name: LEVEL_NAMES[Math.min(level, LEVEL_NAMES.length) - 1],
    current: 50 * (level - 1) ** 2,
    next: 50 * level ** 2,
  };
}

/* ── Badges ───────────────────────────────────────── */

export type Badge = {
  key: string;
  title: string;
  description: string;
  icon: LucideIcon;
  progress: number;
  target: number;
  earned: boolean;
  /** Badge colour once unlocked. */
  tone: BadgeTone;
};

export type BadgeTone = "gold" | "phosphorus" | "caution" | "potassium" | "sodium" | "info" | "protein" | "primary" | "fluid";

export function computeBadges(
  meals: Meal[],
  limits: NutrientLimits,
  longestStreak: number,
  hasStage: boolean
): Badge[] {
  const days = byDay(meals);
  const goodDays = hasStage
    ? Array.from(days.values()).filter(
        (d) => d.length >= 3 && withinLimits(totalsOf(d), limits)
      ).length
    : 0;
  const scans = meals.filter((m) => m.method === "scan").length;
  const swaps = meals.filter(hasSaltSwap).length;

  const defs: Omit<Badge, "earned">[] = [
    { key: "first", title: "Makan Time!", description: "Log your first meal", icon: Sparkles, progress: meals.length, target: 1, tone: "fluid" },
    { key: "streak3", title: "Hat-Trick Hero", description: "Log meals 3 days in a row", icon: Flame, progress: longestStreak, target: 3, tone: "phosphorus" },
    { key: "streak7", title: "Seven-Day Sizzle", description: "Log meals 7 days in a row", icon: Flame, progress: longestStreak, target: 7, tone: "caution" },
    { key: "streak30", title: "Kidney Legend", description: "Log meals 30 days in a row", icon: Trophy, progress: longestStreak, target: 30, tone: "potassium" },
    { key: "scan5", title: "Snap Happy", description: "Scan 5 meals with the camera", icon: Camera, progress: scans, target: 5, tone: "sodium" },
    { key: "meals25", title: "Food Diary Pro", description: "Log 25 meals", icon: CalendarCheck, progress: meals.length, target: 25, tone: "info" },
    { key: "salt1", title: "Salt Rebel", description: "Cook a meal with herbs or lemon instead of salt", icon: Leaf, progress: swaps, target: 1, tone: "protein" },
    { key: "salt10", title: "Herb Wizard", description: "Cook 10 meals with herbs instead of salt", icon: Leaf, progress: swaps, target: 10, tone: "primary" },
    ...(hasStage
      ? [
          { key: "good1", title: "Happy Kidneys", description: "Log 3+ meals in a day and stay within all limits", icon: Star, progress: goodDays, target: 1, tone: "fluid" as const },
          { key: "good7", title: "Bean Team Captain", description: "Have 7 kidney-friendly days", icon: Award, progress: goodDays, target: 7, tone: "gold" as const },
        ]
      : []),
  ];
  return defs.map((b) => ({ ...b, progress: Math.min(b.progress, b.target), earned: b.progress >= b.target }));
}
