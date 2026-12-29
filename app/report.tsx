import { useCallback, useMemo, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { FileDown } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import SegmentedControl from "@/components/SegmentedControl";
import Skeleton, { Bone } from "@/components/Skeleton";
import ErrorState from "@/components/ErrorState";
import RefreshNote from "@/components/RefreshNote";
import { useToast } from "@/components/Toast";
import Button from "@/components/Button";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useAuth } from "@/lib/AuthContext";
import { useMeals } from "@/lib/useMeals";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { fluidTotalsForDays, useFluids } from "@/lib/fluids";
import { buildReportHtml, summarise } from "@/lib/doctorReport";
import { KIDNEY_NUTRIENTS } from "@/lib/mealTargets";

type Range = "7" | "30" | "90";
const RANGES: { value: Range; label: string }[] = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
];

export default function DoctorReport() {
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const { meals, loading, refreshing, error, hasData, refetch } = useMeals();
  const waiting = meals.filter((m) => m.pending).length;
  const fluids = useFluids(user?.id);
  const [range, setRange] = useState<Range>("30");
  const [fluidDays, setFluidDays] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const days = Number(range);
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) fluidTotalsForDays(user.id, days).then(setFluidDays).catch(() => {});
    }, [user?.id, days])
  );

  const summary = useMemo(() => summarise(meals.filter((m) => !m.pending), limits, days, fluidDays), [meals, limits, days, fluidDays]);

  const share = async () => {
    setBusy(true);
    try {
      const html = buildReportHtml({
        name: user?.full_name || "Patient",
        stageText: stageLabel(user?.ckd_stage),
        weightKg: user?.weight_kg,
        limits,
        fluidGoal: fluids.goal,
        summary,
      });
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: "Share diet report" });
      } else {
        Alert.alert("Report saved", uri);
      }
    } catch {
      toast("Couldn't create the report.", "danger", { action: { label: "Retry", onPress: share }, durationMs: 8000 });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={<ScreenHeader title="Doctor report" subtitle="Nutrient trends as a PDF" onBack={() => router.back()} />}
      footer={
        hasData ? (
          <Button icon={FileDown} onPress={share} loading={busy} loadingLabel="Creating PDF…">
            Create PDF and share
          </Button>
        ) : undefined
      }
    >
      <MedicalDisclaimer />
      {error && hasData ? <RefreshNote onRetry={refetch} busy={refreshing} /> : null}
      <SegmentedControl options={RANGES} value={range} onChange={setRange} className="mb-4" />

      {loading ? (
        <Skeleton label="Loading your averages">
          <View className="bg-card rounded-md border border-border p-5 mb-4">
            <Bone className="h-5 w-2/3 mb-4" />
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} className="flex-row justify-between py-1">
                <Bone className="h-5 w-1/4" />
                <Bone className="h-5 w-1/2" />
              </View>
            ))}
          </View>
        </Skeleton>
      ) : !hasData ? (
        <Card className="mb-4">
          <ErrorState title="Couldn't load your meals" onRetry={refetch} />
        </Card>
      ) : summary.loggedDays === 0 ? (
        <Card className="mb-4">
          <SectionTitle title={`No meals in the last ${days} days`} className="mb-2" />
          <Text className="text-body text-foreground">
            {days < 90 ? "Choose a longer period above, or log a meal to start your report." : "Log a meal to start your report."}
          </Text>
        </Card>
      ) : (
      <Card className="mb-4">
        <SectionTitle title={`Daily averages · ${summary.loggedDays} logged day${summary.loggedDays === 1 ? "" : "s"}`} />
        {KIDNEY_NUTRIENTS.map((n) => (
          <View key={n.key} className="flex-row justify-between py-1">
            <Text className="text-body text-foreground">{n.label}</Text>
            <Text className="flex-1 ml-3 text-right text-body font-bold text-foreground">
              ~{Math.round(summary.avg[n.key])} / {limits[n.key]} {n.unit}
              <Text className="text-caption font-normal text-muted-foreground">
                {"  "}over on {summary.overDays[n.key]} day{summary.overDays[n.key] === 1 ? "" : "s"}
              </Text>
            </Text>
          </View>
        ))}
        <View className="flex-row justify-between py-1">
          <Text className="text-body text-foreground">Fluids</Text>
          <Text className="text-body font-bold text-foreground">
            {summary.avg.fluid == null ? "Not tracked" : `~${Math.round(summary.avg.fluid)} / ${fluids.goal} mL`}
          </Text>
        </View>
      </Card>
      )}
      {waiting > 0 ? (
        <Text className="text-caption text-muted-foreground mb-4">
          {waiting} meal{waiting === 1 ? " is" : "s are"} waiting to sync and not in this report yet.
        </Text>
      ) : null}

      <Card>
        <SectionTitle title="Included in the PDF" />
        <Text className="text-body text-foreground">• Daily averages vs your limits and days over each limit</Text>
        <Text className="text-body text-foreground">• A day-by-day table of meals, nutrients and fluids</Text>
        <Text className="text-caption text-muted-foreground mt-2">
          The PDF says that values are estimates. Only you choose who to share it with.
        </Text>
      </Card>
    </Screen>
  );
}
