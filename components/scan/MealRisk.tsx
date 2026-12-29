import Banner from "@/components/Banner";
import { KIDNEY_NUTRIENTS } from "@/lib/mealTargets";
import type { getMealRiskLevel } from "@/lib/riskEngine";

type Risk = ReturnType<typeof getMealRiskLevel>;

/** Sits above the Log button, so a high meal is never logged without seeing the warning. */
export default function MealRisk({ risk }: { risk: Risk }) {
  if (risk.level !== "danger" && risk.level !== "caution") return null;
  const high = (risk.perNutrient as { key: string; level: string; projected: number }[])
    .filter((n) => n.level === risk.level)
    .map((n) => {
      const label = KIDNEY_NUTRIENTS.find((k) => k.key === n.key)?.label ?? n.key;
      return `${label} ${Math.round(n.projected * 100)}%`;
    });
  return (
    <Banner
      tone={risk.level}
      title={risk.level === "danger" ? "Danger" : "Caution"}
      message={`Share of today's limit with this meal: ${high.join(", ")}.`}
      className="mb-3"
    />
  );
}
