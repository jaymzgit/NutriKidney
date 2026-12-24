/**
 * CKD Nutrient Limits Engine
 *
 * Sources:
 * - KDOQI Clinical Practice Guideline for Nutrition in CKD
 *   Energy: 25-35 kcal/kg/day (using 30 as midpoint)
 *   Protein CKD 1-2: 0.8 g/kg/day
 *   Protein CKD 3-5: 0.55-0.60 g/kg/day (using 0.6), without diabetes only
 *   Protein on dialysis (HD/PD): 1.0-1.2 g/kg/day (using 1.1)
 *   Sodium < 2.3 g/day for CKD 3-5, dialysis and transplant
 * - MOH Malaysia CPG Management of CKD, 2nd ed. (2018), section 4.3
 *   Protein CKD 3-5 with diabetes: 0.8 g/kg/day; 0.6 is "not advised" (malnutrition risk)
 * Dialysis potassium/phosphorus and transplant values are common starting
 * points only — care teams individualise them (KDOQI 2020; Kistler 2021).
 */

export type CkdStage = '1' | '2' | '3a' | '3b' | '4' | '5' | 'hd' | 'pd' | 'tx';

/** Options for stage pickers (registration + Profile). */
export const CKD_STAGE_OPTIONS: { value: CkdStage; label: string }[] = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3a', label: '3a' },
  { value: '3b', label: '3b' },
  { value: '4', label: '4' },
  { value: '5', label: '5' },
  { value: 'hd', label: 'Haemodialysis' },
  { value: 'pd', label: 'Peritoneal dialysis' },
  { value: 'tx', label: 'Transplant' },
];

export const CKD_STAGE_DESCRIPTIONS: Record<string, string> = {
  '1': 'Stage 1: Normal GFR (≥90)',
  '2': 'Stage 2: Mild decrease (60–89)',
  '3a': 'Stage 3a: Mild-moderate (45–59)',
  '3b': 'Stage 3b: Moderate-severe (30–44)',
  '4': 'Stage 4: Severe decrease (15–29)',
  '5': 'Stage 5: Kidney failure (<15), not on dialysis',
  hd: 'On haemodialysis — protein needs go up; fluid, potassium and phosphorus are set by your unit',
  pd: 'On peritoneal dialysis — protein needs go up; your unit sets potassium and fluid',
  tx: 'Kidney transplant — your transplant team sets your targets',
};

/** Treatment modalities rather than GFR stages. */
export const isTreatmentStage = (s: string | null | undefined) => s === 'hd' || s === 'pd' || s === 'tx';

/** Short text for badges: "3a", "HD", "PD", "Tx". */
export function stageShort(s: string | null | undefined): string {
  if (!s) return '—';
  return s === 'hd' ? 'HD' : s === 'pd' ? 'PD' : s === 'tx' ? 'Tx' : s;
}

/** Sentence text: "CKD stage 3a", "haemodialysis", "a kidney transplant". */
export function stageLabel(s: string | null | undefined): string {
  if (!s) return 'CKD stage not set';
  if (s === 'hd') return 'haemodialysis';
  if (s === 'pd') return 'peritoneal dialysis';
  if (s === 'tx') return 'a kidney transplant';
  return `CKD stage ${s}`;
}

export type NutrientLimits = {
  calories: number;
  protein: number;
  sodium: number;
  potassium: number;
  phosphorus: number;
};

type StageConfig = {
  energy_kcal_per_kg: number;
  protein_g_per_kg: number;
  sodium_mg_max: number;
  potassium_mg_max: number;
  phosphorus_mg_max: number;
};

const DEFAULT_WEIGHT_KG = 60;
/** Least protein for a patient with diabetes. Dialysis targets are already higher. */
const DIABETES_PROTEIN_G_PER_KG = 0.8;

const CKD_STAGE_CONFIGS: Record<CkdStage, StageConfig> = {
  '1': { energy_kcal_per_kg: 30, protein_g_per_kg: 0.8, sodium_mg_max: 2300, potassium_mg_max: 4000, phosphorus_mg_max: 1000 },
  '2': { energy_kcal_per_kg: 30, protein_g_per_kg: 0.8, sodium_mg_max: 2300, potassium_mg_max: 4000, phosphorus_mg_max: 1000 },
  '3a': { energy_kcal_per_kg: 30, protein_g_per_kg: 0.6, sodium_mg_max: 2300, potassium_mg_max: 2500, phosphorus_mg_max: 900 },
  '3b': { energy_kcal_per_kg: 30, protein_g_per_kg: 0.6, sodium_mg_max: 2300, potassium_mg_max: 2500, phosphorus_mg_max: 900 },
  '4': { energy_kcal_per_kg: 30, protein_g_per_kg: 0.6, sodium_mg_max: 2000, potassium_mg_max: 2000, phosphorus_mg_max: 800 },
  '5': { energy_kcal_per_kg: 30, protein_g_per_kg: 0.6, sodium_mg_max: 2000, potassium_mg_max: 1500, phosphorus_mg_max: 800 },
  hd: { energy_kcal_per_kg: 30, protein_g_per_kg: 1.1, sodium_mg_max: 2000, potassium_mg_max: 2500, phosphorus_mg_max: 1000 },
  pd: { energy_kcal_per_kg: 30, protein_g_per_kg: 1.1, sodium_mg_max: 2300, potassium_mg_max: 3000, phosphorus_mg_max: 1000 },
  tx: { energy_kcal_per_kg: 30, protein_g_per_kg: 0.8, sodium_mg_max: 2300, potassium_mg_max: 4000, phosphorus_mg_max: 1000 },
};

const DEFAULT_CONFIG: StageConfig = {
  energy_kcal_per_kg: 30,
  protein_g_per_kg: 0.8,
  sodium_mg_max: 2300,
  potassium_mg_max: 3000,
  phosphorus_mg_max: 800,
};

export function getLimitsForStage(
  stage: string | null | undefined,
  weightKg: number | null | undefined,
  // Required, so a screen that forgets it fails to compile.
  hasDiabetes: boolean | null | undefined,
): NutrientLimits {
  const config = (stage && CKD_STAGE_CONFIGS[stage as CkdStage]) || DEFAULT_CONFIG;
  const w = weightKg && weightKg > 0 ? weightKg : DEFAULT_WEIGHT_KG;

  const proteinPerKg = hasDiabetes ? Math.max(config.protein_g_per_kg, DIABETES_PROTEIN_G_PER_KG) : config.protein_g_per_kg;

  return {
    calories: Math.round(config.energy_kcal_per_kg * w),
    protein: Math.round(proteinPerKg * w),
    sodium: config.sodium_mg_max,
    potassium: config.potassium_mg_max,
    phosphorus: config.phosphorus_mg_max,
  };
}

export { CKD_STAGE_CONFIGS };