import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Keyboard, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Camera, Check, ImageIcon, Search, Sun, Trash2 } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import Card from "@/components/Card";
import IconButton from "@/components/IconButton";
import MealImpact from "@/components/MealImpact";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import References from "@/components/References";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import SectionTitle from "@/components/SectionTitle";
import SegmentedControl from "@/components/SegmentedControl";
import SyncStatusBanner from "@/components/SyncStatusBanner";
import { useToast } from "@/components/Toast";
import CameraScreen from "@/components/scan/CameraScreen";
import DescribeMeal, { useDescribeMeal } from "@/components/scan/DescribeMeal";
import FoodSearch from "@/components/scan/FoodSearch";
import MealRisk from "@/components/scan/MealRisk";
import PortionControls from "@/components/scan/PortionControls";
import ScanAllergyNote, { DishNameAllergy } from "@/components/scan/ScanAllergyNote";
import ReviewScreen from "@/components/scan/ReviewScreen";
import { cartCalories, cartTotals, frequentFoodNames, toLogItems, type CartItem, type FoodResult } from "@/components/scan/cart";
import { foodByName } from "@/components/scan/foods";
import { portionError, useCart } from "@/components/scan/useCart";
import { useMealScan, type ScanPhoto, type ScanSource } from "@/components/scan/useMealScan";
import { friendlyError } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { swapFactors, swapsToNote, type SwapKey } from "@/lib/cookingSwaps";
import { approx } from "@/lib/estimate";
import { UNDO_MS } from "@/lib/mealsStore";
import { slotForTime, SLOT_LABEL, type KidneyTotals, type MealSlot } from "@/lib/mealTargets";
import { useOfflineSync } from "@/lib/offlineQueue";
import { getMealRiskLevel } from "@/lib/riskEngine";
import { useTabBar } from "@/lib/tabBar";
import { useTheme } from "@/lib/theme";
import { useMeals } from "@/lib/useMeals";
import { isModelLoaded } from "@/lib/yolo";

type ModeKey = "scan" | "manual";

const MODE_OPTIONS: { value: ModeKey; label: string; icon: LucideIcon }[] = [
  { value: "scan", label: "Scan photo", icon: Camera },
  { value: "manual", label: "Search", icon: Search },
];

const sources = (
  <References
    keys={["Haron 2022", "MyFCD", "ASEAN FCD 2014", "Yeo 2021", "TKPI", "USDA FDC"]}
    note="Food values come from published food tables; some dishes use the closest listed dish. The portion read from a photo is an estimate."
  />
);

export default function ScanMeal() {
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();
  const { user } = useAuth();
  const ckdStage = user?.ckd_stage ?? null;
  const weightKg = user?.weight_kg ?? null;
  const { meals, removeMeal } = useMeals();
  const { logMeal, removePending } = useOfflineSync();

  const [active, setActive] = useState<ModeKey>("scan");
  const [query, setQuery] = useState("");
  const [modelReady, setModelReady] = useState(false);

  const cart = useCart();
  const { cart: items, setCart } = cart;
  const [showReview, setShowReview] = useState(false);
  const [photo, setPhoto] = useState<ScanPhoto | null>(null);
  const [source, setSource] = useState<ScanSource | null>(null);
  const [slot, setSlot] = useState<MealSlot>(() => slotForTime());
  const [swaps, setSwaps] = useState<SwapKey[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const saving = useRef(false);

  const append = useCallback((found: CartItem[]) => setCart((prev) => [...prev, ...found]), [setCart]);
  const describe = useDescribeMeal(append);
  const scan = useMealScan(
    useCallback(
      (result) => {
        append(result.items);
        setPhoto(result.photo);
        setSource(result.source);
        setQuery("");
        setShowReview(true);
      },
      [append]
    )
  );
  const { open: cameraOpen, progress, cancel: cancelScan, close: closeCamera } = scan;

  /* ── What this meal does to today ─────────────────── */

  const limits = getLimitsForStage(ckdStage, weightKg, user?.has_diabetes);
  const todayTotals = useMemo<KidneyTotals>(() => {
    const today = new Date().toDateString();
    return meals
      .filter((m) => new Date(m.logged_at).toDateString() === today)
      .reduce(
        (acc, m) => ({
          potassium: acc.potassium + (m.total_potassium || 0),
          phosphorus: acc.phosphorus + (m.total_phosphorus || 0),
          sodium: acc.sodium + (m.total_sodium || 0),
          protein: acc.protein + (m.total_protein || 0),
        }),
        { potassium: 0, phosphorus: 0, sodium: 0, protein: 0 }
      );
  }, [meals]);

  const rawTotals = useMemo(() => cartTotals(items), [items]); // before swaps: MealImpact applies them
  const factors = swapFactors(swaps);
  const totals: KidneyTotals = {
    ...rawTotals,
    sodium: rawTotals.sodium * factors.sodium,
    potassium: rawTotals.potassium * factors.potassium,
  };
  const risk = getMealRiskLevel([totals], ckdStage, weightKg, todayTotals, user?.has_diabetes);

  const frequent = useMemo(
    // Ask for spares: an old meal can hold a dish that is no longer in the food list.
    () => frequentFoodNames(meals, 20).flatMap((n) => foodByName(n) ?? []).slice(0, 6),
    [meals]
  );

  /* ── Screen steps ─────────────────────────────────── */

  // The camera and the review step use the whole screen, so the tab bar steps aside.
  const { setHidden } = useTabBar();
  const fullScreen = cameraOpen || showReview;
  useFocusEffect(
    useCallback(() => {
      setHidden(fullScreen);
      return () => setHidden(false);
    }, [fullScreen, setHidden])
  );

  // The model is preloaded at the root layout: just track when it is ready.
  useEffect(() => {
    if (isModelLoaded()) {
      setModelReady(true);
      return;
    }
    const t = setInterval(() => {
      if (isModelLoaded()) {
        setModelReady(true);
        clearInterval(t);
      }
    }, 250);
    return () => clearInterval(t);
  }, []);

  // With nothing left to log, a later meal must not keep this photo.
  useEffect(() => {
    if (!showReview && items.length === 0) setPhoto(null);
  }, [showReview, items.length]);

  // Android back steps out of the scan, camera or review instead of leaving the tab.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (progress) cancelScan();
        else if (cameraOpen) closeCamera();
        else if (showReview) setShowReview(false);
        else return false;
        return true;
      });
      return () => sub.remove();
    }, [progress, cameraOpen, showReview, cancelScan, closeCamera])
  );

  /** Empty the screen for the next meal. Returns a function that brings this one back. */
  const clearMeal = () => {
    const before = { items, photo, source, showReview, slot, swaps };
    setCart([]);
    setPhoto(null);
    setSource(null);
    setShowReview(false);
    setSwaps([]);
    setSlot(slotForTime());
    setQuery("");
    return () => {
      setCart((now) => [...before.items, ...now]);
      setPhoto(before.photo);
      setSource(before.source);
      setShowReview(before.showReview);
      setSlot(before.slot);
      setSwaps(before.swaps);
    };
  };

  const discard = () => {
    const restore = clearMeal();
    if (items.length > 0) toast("Scan discarded", "info", { action: { label: "Undo", onPress: restore } });
  };

  const addFood = (food: FoodResult) => {
    cart.addFood(food);
    if (!showReview) return; // keep the results, to add more than one
    setQuery("");
    Keyboard.dismiss();
  };

  /* ── Save ─────────────────────────────────────────── */

  const submitMeal = async () => {
    if (items.length === 0 || saving.current) return;
    const wrong = items.find(portionError);
    if (wrong) {
      Keyboard.dismiss(); // blur shows the message under the box
      toast(`Check the portion of ${wrong.name} first.`, "danger");
      return;
    }
    saving.current = true;
    setSubmitting(true);
    try {
      const rows = toLogItems(items, factors);
      const level = getMealRiskLevel(rows, ckdStage, weightKg, todayTotals, user?.has_diabetes).level;
      // Saved on the phone and counted at once. The upload runs in the background.
      const { id, queued } = await logMeal({
        method: active,
        risk_level: ckdStage ? (level as "safe" | "caution" | "danger") : null,
        notes: [SLOT_LABEL[slot], swapsToNote(swaps)].filter(Boolean).join(" · "),
        photoUri: photo?.uri ?? null,
        items: rows,
      });
      const restore = clearMeal();
      toast(queued ? "Saved on your phone. It will sync when you're online." : "Meal saved", "success", {
        durationMs: UNDO_MS,
        action: {
          label: "Undo",
          onPress: () => {
            // It may be waiting, uploading or already synced: each call ignores the other cases.
            removePending(id);
            removeMeal(id, () => toast("We couldn't undo that meal. Delete it in History.", "danger"));
            restore();
            router.navigate("/(tabs)/scan");
          },
        },
      });
      router.navigate("/(tabs)");
    } catch (e) {
      toast(`Meal not saved. ${friendlyError(e)}`, "danger");
    } finally {
      saving.current = false;
      setSubmitting(false);
    }
  };

  const footer =
    items.length > 0 ? (
      <>
        <DishNameAllergy allergies={user?.food_allergies} items={items} />
        <MealRisk risk={risk} />
        <Button onPress={submitMeal} loading={submitting} loadingLabel="Saving…" icon={Check}>
          {`Log meal · ${items.length} item${items.length > 1 ? "s" : ""}`}
        </Button>
      </>
    ) : undefined;

  const search = (
    <FoodSearch
      query={query}
      onQueryChange={setQuery}
      frequent={frequent}
      onAdd={addFood}
      placeholder={showReview ? "Search to add, e.g. nasi lemak" : "Type a food, e.g. nasi"}
    />
  );

  const impact = (
    <MealImpact
      rawTotals={rawTotals}
      todayTotals={todayTotals}
      limits={limits}
      hasStage={!!ckdStage}
      slot={slot}
      onSlotChange={setSlot}
      swaps={swaps}
      onSwapsChange={setSwaps}
    />
  );

  if (cameraOpen) {
    return (
      <CameraScreen
        scan={scan}
        onSearchInstead={() => {
          closeCamera();
          setActive("manual");
        }}
      />
    );
  }

  if (showReview) {
    return (
      <ReviewScreen
        cart={cart}
        photo={photo}
        source={source}
        totals={totals}
        riskLevel={ckdStage ? risk.level : null}
        allergyNote={<ScanAllergyNote allergies={user?.food_allergies} />}
        search={search}
        impact={impact}
        sources={sources}
        footer={footer}
        onDiscard={discard}
      />
    );
  }

  return (
    <Screen
      header={<ScreenHeader title="Log a meal" subtitle="Take a photo or search for what you ate" />}
      footer={footer}
    >
      <MedicalDisclaimer />
      <SyncStatusBanner />
      <SegmentedControl options={MODE_OPTIONS} value={active} onChange={setActive} className="mb-3" />

      {active === "scan" ? (
        <Card>
          <Text className="text-title font-bold text-foreground">Scan your plate</Text>
          <Text className="text-body text-muted-foreground mt-1 mb-5">
            Take a photo and we'll find each food and check it against your limits.
          </Text>
          {!modelReady ? (
            <Banner
              tone="caution"
              title="Scanning needs internet"
              message="The offline food scanner isn't available on this device, so photos will be checked online instead."
            />
          ) : null}
          <Button onPress={scan.openCamera} icon={Camera} className="mb-3">
            Take a photo
          </Button>
          <Button variant="outline" onPress={scan.pickFromGallery} icon={ImageIcon}>
            Choose from gallery
          </Button>
          <View className="flex-row items-center mt-4">
            <Sun size={20} color={colors.mutedForeground} />
            <Text className="flex-1 text-caption text-muted-foreground ml-2">
              Good light and a photo from above give the best results.
            </Text>
          </View>
        </Card>
      ) : (
        <Card>
          {search}
          {query.trim().length < 2 ? <DescribeMeal describe={describe} /> : null}
        </Card>
      )}

      {items.length > 0 ? (
        <>
          <View className="mt-4">
            <ScanAllergyNote allergies={user?.food_allergies} />
          </View>
          <Card className="mb-4">
            <SectionTitle
              title="Your meal"
              action={
                <Text className="text-body font-bold text-foreground">{approx(cartCalories(items), "kcal")}</Text>
              }
            />
            {items.map((item) => (
              <View key={item.id} className="border-t border-border pt-4 mb-4">
                <View className="flex-row items-center mb-2">
                  <View className="flex-1">
                    <Text className="text-body font-bold text-foreground">{item.name}</Text>
                    <Text className="text-caption text-muted-foreground">
                      {approx(item.calories * item.quantity, "kcal")}
                    </Text>
                  </View>
                  <IconButton
                    icon={Trash2}
                    tone="danger"
                    accessibilityLabel={`Remove ${item.name}`}
                    onPress={() => cart.remove(item)}
                  />
                </View>
                <PortionControls item={item} cart={cart} />
              </View>
            ))}
          </Card>
          {impact}
        </>
      ) : null}
      {sources}
    </Screen>
  );
}
