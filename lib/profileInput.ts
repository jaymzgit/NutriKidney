/**
 * Choices and pure helpers for the health profile, shared by sign up, Settings
 * and Profile. Only type imports, so tests/ can run this file in plain Node.
 */
import type { Parsed } from "./parseInput";

export type Option<T> = { value: T; label: string };

export const YES_NO: Option<boolean>[] = [
  { value: true, label: "Yes" },
  { value: false, label: "No" },
];

export const GENDERS: Option<string>[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

export const ACTIVITY_LEVELS: Option<string>[] = [
  { value: "sedentary", label: "Mostly sitting" },
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "active", label: "Active" },
];

export const DIETARY_PREFERENCES: Option<string>[] = [
  { value: "none", label: "No restriction" },
  { value: "halal", label: "Halal" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "pescatarian", label: "Pescatarian" },
];

export const COMMON_ALLERGIES = ["Peanuts", "Tree nuts", "Shellfish", "Fish", "Eggs", "Milk", "Soy", "Wheat", "Sesame"];

/** Answers picked from a list. null means "not answered", which is never the same as "no". */
export type Choices = {
  ckdStage: string | null;
  hasDiabetes: boolean | null;
  hasHypertension: boolean | null;
  gender: string | null;
  activityLevel: string | null;
  dietaryPreference: string | null;
  foodAllergies: string;
};

export const NO_CHOICES: Choices = {
  ckdStage: null,
  hasDiabetes: null,
  hasHypertension: null,
  gender: null,
  activityLevel: null,
  dietaryPreference: null,
  foodAllergies: "",
};

/** Column name of each choice in the saved profile. */
export const CHOICE_COLUMNS = {
  ckdStage: "ckd_stage",
  hasDiabetes: "has_diabetes",
  hasHypertension: "has_hypertension",
  gender: "gender",
  activityLevel: "activity_level",
  dietaryPreference: "dietary_preference",
  foodAllergies: "food_allergies",
} as const satisfies Record<keyof Choices, string>;

/** Saved profile to choices. Pass user_metadata: AuthContext turns an unanswered yes/no into "no". */
export function choicesFrom(meta: Record<string, any> | null | undefined): Choices {
  const m = meta ?? {};
  return {
    ckdStage: m.ckd_stage != null ? String(m.ckd_stage) : null,
    hasDiabetes: m.has_diabetes ?? null,
    hasHypertension: m.has_hypertension ?? null,
    gender: m.gender || null,
    activityLevel: m.activity_level ?? null,
    dietaryPreference: m.dietary_preference ?? null,
    foodAllergies: m.food_allergies ?? "",
  };
}

/** Choices to profile columns, for the given keys. Blank text is saved as null. */
export function choicesToProfile(choices: Partial<Choices>): Record<string, string | boolean | null> {
  const out: Record<string, string | boolean | null> = {};
  for (const k of Object.keys(choices) as (keyof Choices)[]) {
    const v = choices[k];
    out[CHOICE_COLUMNS[k]] = typeof v === "string" ? v.trim() || null : v ?? null;
  }
  return out;
}

export const labelOf = <T>(options: Option<T>[], value: T | null | undefined): string | null =>
  options.find((o) => o.value === value)?.label ?? null;

const splitList = (text: string) => text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);

export const hasAllergy = (text: string, item: string) =>
  splitList(text).some((s) => s.toLowerCase() === item.toLowerCase());

/** Add or remove one item, leaving everything else the user typed. */
export function toggleAllergy(text: string, item: string): string {
  const list = splitList(text);
  const next = hasAllergy(text, item) ? list.filter((s) => s.toLowerCase() !== item.toLowerCase()) : [...list, item];
  return next.join(", ");
}

// First letters of each month in English and Malay.
const MONTHS = ["jan", "feb", "mar|mac", "apr", "may|mei", "jun", "jul", "aug|ogo", "sep", "oct|okt", "nov", "dec|dis"];

/** "2021-06", "6/2021", "06.2021", "June 2021" and "Jun 2021" all give 2021-06. */
export function parseMonthYear(text: string, now: Date = new Date()): Parsed<string | null> {
  const t = text.trim().toLowerCase();
  if (!t) return { ok: true, value: null };
  let year = 0;
  let month = 0;
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^(\d{4})\s*[-/. ]\s*(\d{1,2})(?:[-/.]\d{1,2})?$/))) [year, month] = [+m[1], +m[2]];
  else if ((m = t.match(/^(\d{1,2})\s*[-/. ]\s*(\d{4})$/))) [month, year] = [+m[1], +m[2]];
  else if ((m = t.match(/^([a-z]{3,})\.?,?\s*(\d{4})$/))) {
    const name = m[1];
    month = MONTHS.findIndex((p) => p.split("|").some((s) => name.startsWith(s))) + 1;
    year = +m[2];
  } else if (/^\d{4}$/.test(t)) return { ok: false, error: `Add the month too, for example 06/${t}.` };
  if (!year || month < 1 || month > 12) return { ok: false, error: "Enter the month and year, for example 06/2021." };
  if (year < now.getFullYear() - 120) return { ok: false, error: "Check the year." };
  if (year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth() + 1)) {
    return { ok: false, error: "This date is in the future. Check the month and year." };
  }
  return { ok: true, value: `${year}-${String(month).padStart(2, "0")}` };
}
