import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { X } from "lucide-react-native";
import Banner from "@/components/Banner";
import Card from "@/components/Card";
import Disclosure from "@/components/Disclosure";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import SectionTitle from "@/components/SectionTitle";
import StatusBadge, { toStatus } from "@/components/StatusBadge";
import SyncStatusBanner from "@/components/SyncStatusBanner";
import { approx, approxNumber } from "@/lib/estimate";
import type { KidneyTotals } from "@/lib/mealTargets";
import { CLASS_NAMES } from "@/lib/yolo";
import { cartCalories } from "./cart";
import PhotoWithBoxes from "./PhotoWithBoxes";
import ReviewItem from "./ReviewItem";
import type { Cart } from "./useCart";
import type { ScanPhoto, ScanSource } from "./useMealScan";

/** Check what the scan found: names and portions first, then how the meal fits. */
export default function ReviewScreen({
  cart,
  photo,
  source,
  totals,
  riskLevel,
  allergyNote,
  search,
  impact,
  sources,
  footer,
  onDiscard,
}: {
  cart: Cart;
  photo: ScanPhoto | null;
  source: ScanSource | null;
  /** Meal totals with cooking swaps applied. */
  totals: KidneyTotals;
  /** Null until the CKD stage is set. */
  riskLevel: string | null;
  allergyNote: ReactNode;
  search: ReactNode;
  impact: ReactNode;
  sources: ReactNode;
  footer?: ReactNode;
  onDiscard: () => void;
}) {
  const items = cart.cart;
  const scanned = items.filter((c) => !c.added);
  const average = scanned.reduce((a, c) => a + c.confidence, 0) / scanned.length;
  const low = scanned.filter((c) => c.confidence < 0.4).length;
  const scope = `The app knows only ${CLASS_NAMES.length} dishes, so another food can get a wrong name.`;

  return (
    <Screen
      header={
        <ScreenHeader
          title="Review your meal"
          subtitle={source ? (source === "device" ? "Scanned on your phone" : "Scanned online") : undefined}
          onBack={onDiscard}
          backIcon={X}
          backLabel="Discard this scan"
        />
      }
      footer={footer}
    >
      <MedicalDisclaimer />
      <SyncStatusBanner />
      {photo ? <PhotoWithBoxes photo={photo} cart={items} /> : null}

      {scanned.length > 0 ? (
        <Banner
          tone={low > 0 ? "caution" : "info"}
          title={`Scan confidence: ${Math.round(average * 100)}% on average`}
          message={
            low > 0
              ? `${low} food${low > 1 ? "s are" : " is"} uncertain. Please confirm or remove ${low > 1 ? "them" : "it"}. ${scope}`
              : `Check each name and portion below. ${scope}`
          }
        />
      ) : items.length > 0 ? (
        <Banner tone="info" title="Foods you added" message="These start at a standard portion. Change them below if needed." />
      ) : (
        <Banner
          tone="info"
          title="No food on the list yet"
          message="We couldn't name a dish in this photo, or you removed it. Search for what you ate."
        />
      )}

      {allergyNote}
      {items.map((item, i) => (
        <ReviewItem key={item.id} item={item} index={i} cart={cart} />
      ))}

      <Card className="mb-4">
        <SectionTitle title="Missing a food?" />
        {search}
      </Card>

      {scanned.length > 0 ? (
        <Card className="mb-4">
          <Disclosure title="How we estimate portions" className="-my-2">
            <Text className="text-caption text-foreground">
              We measure how much of the photo each food's box covers and compare it with the usual size of that dish in
              our training photos. The usual size counts as one standard serving from our Malaysian food database. Bigger
              or smaller boxes scale the portion between half and double a serving. Nutrients then scale with the portion.
              Camera distance and plate size change the result, so please adjust the portion if it looks wrong.
            </Text>
          </Disclosure>
        </Card>
      ) : null}

      {items.length > 0 ? (
        <>
          {impact}
          <Card>
            <SectionTitle
              title="This meal in total"
              action={riskLevel ? <StatusBadge level={toStatus(riskLevel)} /> : undefined}
            />
            <Text className="text-display font-bold text-foreground">
              {approxNumber(cartCalories(items), "kcal")}
              <Text className="text-body font-normal text-muted-foreground"> kcal</Text>
            </Text>
            <View className="flex-row flex-wrap mt-2">
              {[
                ["Potassium", approx(totals.potassium, "mg")],
                ["Phosphorus", approx(totals.phosphorus, "mg")],
                ["Sodium", approx(totals.sodium, "mg")],
                ["Protein", approx(totals.protein, "g")],
              ].map(([label, value]) => (
                <View key={label} className="w-1/2 py-1">
                  <Text className="text-caption text-muted-foreground">{label}</Text>
                  <Text className="text-body font-bold text-foreground">{value}</Text>
                </View>
              ))}
            </View>
          </Card>
        </>
      ) : null}
      {sources}
    </Screen>
  );
}
