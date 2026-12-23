/**
 * Doctor report — nutrient trends as a PDF for the
 * nephrologist/dietitian (PLAN.md 8.15). Pure functions; the screen turns the
 * HTML into a PDF with expo-print and shares it with expo-sharing.
 */
import type { Meal } from "@/components/MealCard";
import type { NutrientLimits } from "./ckdLimits";
import { dayKey } from "./streak";

export type DayRow = {
  day: string;
  meals: number;
  calories: number;
  sodium: number;
  potassium: number;
  phosphorus: number;
  protein: number;
  fluid: number | null;
};

export type ReportSummary = {
  days: number;
  loggedDays: number;
  rows: DayRow[]; // logged days only, newest first
  avg: Omit<DayRow, "day" | "meals" | "fluid"> & { fluid: number | null };
  overDays: Record<"sodium" | "potassium" | "phosphorus" | "protein", number>;
};

const KEYS = ["sodium", "potassium", "phosphorus", "protein"] as const;

export function summarise(
  meals: Meal[],
  limits: NutrientLimits,
  days: number,
  fluidsByDay: Record<string, number> = {},
  now: Date = new Date()
): ReportSummary {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const map = new Map<string, DayRow>();
  for (const m of meals) {
    const t = new Date(m.logged_at);
    if (t < start || t > now) continue;
    const k = dayKey(t);
    const r =
      map.get(k) ??
      { day: k, meals: 0, calories: 0, sodium: 0, potassium: 0, phosphorus: 0, protein: 0, fluid: fluidsByDay[k] ?? null };
    r.meals += 1;
    r.calories += m.total_calories || 0;
    r.sodium += m.total_sodium || 0;
    r.potassium += m.total_potassium || 0;
    r.phosphorus += m.total_phosphorus || 0;
    r.protein += m.total_protein || 0;
    map.set(k, r);
  }
  const rows = Array.from(map.values()).sort((a, b) => b.day.localeCompare(a.day));
  const n = rows.length || 1;
  const mean = (f: (r: DayRow) => number) => rows.reduce((a, r) => a + f(r), 0) / n;
  const fluidRows = rows.filter((r) => r.fluid != null);
  const overDays = { sodium: 0, potassium: 0, phosphorus: 0, protein: 0 };
  for (const r of rows) for (const k of KEYS) if (r[k] > limits[k]) overDays[k] += 1;
  return {
    days,
    loggedDays: rows.length,
    rows,
    avg: {
      calories: mean((r) => r.calories),
      sodium: mean((r) => r.sodium),
      potassium: mean((r) => r.potassium),
      phosphorus: mean((r) => r.phosphorus),
      protein: mean((r) => r.protein),
      fluid: fluidRows.length ? fluidRows.reduce((a, r) => a + (r.fluid ?? 0), 0) / fluidRows.length : null,
    },
    overDays,
  };
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const r0 = (n: number) => Math.round(n).toLocaleString("en-GB");
const r1 = (n: number) => (Math.round(n * 10) / 10).toString();
const dash = (n: number | null | undefined, f = r1) => (n == null ? "—" : f(n));

export function buildReportHtml(input: {
  name: string;
  stageText: string;
  weightKg: number | null | undefined;
  limits: NutrientLimits;
  fluidGoal: number;
  summary: ReportSummary;
  generatedAt?: Date;
}): string {
  const { summary: s, limits } = input;
  const when = (input.generatedAt ?? new Date()).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const pct = (v: number, lim: number) => (lim > 0 ? `${Math.round((v / lim) * 100)}%` : "—");
  const row = (label: string, avg: number, lim: number, unit: string, over: number) =>
    `<tr><td>${label}</td><td>${r0(avg)} ${unit}</td><td>${r0(lim)} ${unit}</td><td>${pct(avg, lim)}</td><td>${over} / ${s.loggedDays}</td></tr>`;

  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body{font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif;color:#222;margin:28px;font-size:12px}
  h1{font-size:20px;margin:0 0 4px} h2{font-size:14px;margin:22px 0 8px;color:#0B6E4F}
  .muted{color:#5E5E5E} table{border-collapse:collapse;width:100%} th,td{border:1px solid #DDD;padding:5px 7px;text-align:left}
  th{background:#F3F6F4} .note{background:#EAF2FB;border:1px solid #C9DDF2;padding:8px 10px;border-radius:6px;margin-top:14px}
  </style></head><body>
  <h1>NutriKidney — diet report</h1>
  <div class="muted">${esc(input.name)} · ${esc(input.stageText)}${input.weightKg ? ` · ${esc(input.weightKg)} kg` : ""} · last ${s.days} days · generated ${esc(when)}</div>

  <h2>Daily averages vs app limits (${s.loggedDays} logged day${s.loggedDays === 1 ? "" : "s"})</h2>
  <table><tr><th>Nutrient</th><th>Average / day</th><th>Limit</th><th>% of limit</th><th>Days over limit</th></tr>
  ${row("Sodium", s.avg.sodium, limits.sodium, "mg", s.overDays.sodium)}
  ${row("Potassium", s.avg.potassium, limits.potassium, "mg", s.overDays.potassium)}
  ${row("Phosphorus", s.avg.phosphorus, limits.phosphorus, "mg", s.overDays.phosphorus)}
  ${row("Protein", s.avg.protein, limits.protein, "g", s.overDays.protein)}
  <tr><td>Energy</td><td>${r0(s.avg.calories)} kcal</td><td>${r0(limits.calories)} kcal</td><td>${pct(s.avg.calories, limits.calories)}</td><td>—</td></tr>
  <tr><td>Fluids</td><td>${dash(s.avg.fluid, r0)} mL</td><td>${r0(input.fluidGoal)} mL (patient's goal)</td><td>${s.avg.fluid == null ? "—" : pct(s.avg.fluid, input.fluidGoal)}</td><td>—</td></tr>
  </table>

  <h2>Day by day</h2>
  ${
    s.rows.length
      ? `<table><tr><th>Date</th><th>Meals</th><th>kcal</th><th>Na mg</th><th>K mg</th><th>P mg</th><th>Protein g</th><th>Fluid mL</th></tr>
  ${s.rows.map((r) => `<tr><td>${esc(r.day)}</td><td>${r.meals}</td><td>${r0(r.calories)}</td><td>${r0(r.sodium)}</td><td>${r0(r.potassium)}</td><td>${r0(r.phosphorus)}</td><td>${r1(r.protein)}</td><td>${dash(r.fluid, r0)}</td></tr>`).join("")}</table>`
      : `<div class="muted">No meals logged in this period.</div>`
  }

  <div class="note"><b>About these numbers.</b> Nutrients are estimates from photo scans, food search and recipes
  (Malaysian food database; MyFCD where available, otherwise serving estimates). Portions are estimated from
  photo size and adjusted by the patient. Only logged meals are counted, so totals may be lower than real intake.
  Limits are the app's stage-based defaults (KDOQI 2020 / KDIGO 2024), not a prescription.</div>
  </body></html>`;
}
