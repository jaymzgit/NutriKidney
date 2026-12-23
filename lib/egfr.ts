/**
 * CKD stage from an eGFR the patient enters (PLAN.md D25).
 *
 * A single result cannot stage CKD (needs eGFR sustained over 3 months), so
 * the app only *suggests* a stage and asks the patient to confirm.
 */

/** KDIGO G-categories mapped to the app's stage values. */
export function stageFromEgfr(egfr: number): string {
  if (egfr >= 90) return "1";
  if (egfr >= 60) return "2";
  if (egfr >= 45) return "3a";
  if (egfr >= 30) return "3b";
  if (egfr >= 15) return "4";
  return "5";
}
