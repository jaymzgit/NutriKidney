import Banner from "@/components/Banner";
import { AllergyTag } from "@/components/AllergyNotice";
import { checkAllergies, parseAllergies } from "@/lib/allergies";
import type { CartItem } from "./cart";

/** Dishes have no ingredient list, so the app must say it can't check them. */
export default function ScanAllergyNote({ allergies }: { allergies: string | null | undefined }) {
  const saved = parseAllergies(allergies);
  if (!saved.length) return null;
  return (
    <Banner
      tone="caution"
      title="We can't check these foods for allergies"
      message={`We don't know the ingredients of a dish. You saved: ${saved.join(", ")}. Ask what is in it before you eat.`}
    />
  );
}

/** A dish name can still give an allergy away, e.g. Prawn Noodle. Shown above the Log button. */
export function DishNameAllergy({ allergies, items }: { allergies: string | null | undefined; items: CartItem[] }) {
  return <AllergyTag check={checkAllergies(allergies, items.map((i) => i.name))} className="mb-3" />;
}
