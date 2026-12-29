import { useState } from "react";
import { Alert, Text, View } from "react-native";
import Svg, { Circle as SvgCircle, G, Line as SvgLine, Path, Text as SvgText } from "react-native-svg";
import { Scale, Trash2 } from "lucide-react-native";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Disclosure from "@/components/Disclosure";
import IconButton from "@/components/IconButton";
import SectionTitle from "@/components/SectionTitle";
import Skeleton, { Bone } from "@/components/Skeleton";
import type { WeightEntry } from "@/lib/useBodyStats";
import { tokens, useTheme } from "@/lib/theme";
import type { Palette } from "@/lib/theme";

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Current weight, its trend, and every past entry. `history` is null until the first load. */
export default function WeightHistoryCard({
  weight,
  history,
  failed,
  onRetry,
  onDelete,
}: {
  weight: number | null;
  history: WeightEntry[] | null;
  failed: boolean;
  onRetry: () => void;
  onDelete: (entry: WeightEntry) => void;
}) {
  const { colors, textScale } = useTheme();
  const [chartWidth, setChartWidth] = useState(0);
  const n = history?.length ?? 0;
  const delta = history && n >= 2 ? history[n - 1].weight_kg - history[n - 2].weight_kg : 0;

  const confirmDelete = (entry: WeightEntry) =>
    Alert.alert("Delete weight entry?", `${entry.weight_kg} kg on ${fmtDate(entry.recorded_at)}`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => onDelete(entry) },
    ]);

  return (
    <Card className="mb-4">
      <SectionTitle title="Weight history" />
      {weight != null ? (
        <View className="flex-row flex-wrap items-baseline mb-2">
          <Text className="text-display font-bold text-foreground">{weight}</Text>
          <Text className="text-body text-muted-foreground ml-1 mr-3">kg</Text>
          {delta !== 0 ? (
            <Text className="text-caption text-muted-foreground">
              {delta > 0 ? "+" : "−"}
              {Math.abs(delta).toFixed(1)} kg since last entry
            </Text>
          ) : null}
        </View>
      ) : null}

      {failed ? (
        <View className="mb-3">
          <Text className="text-body text-muted-foreground mb-3">
            {history ? "Could not refresh. These are the last entries we loaded." : "Could not load your weight history."}
          </Text>
          <Button variant="outline" size="sm" onPress={onRetry}>
            Try again
          </Button>
        </View>
      ) : null}

      {!history && !failed ? (
        <Skeleton label="Loading your weight history">
          <Bone className="h-[200px] w-full" />
        </Skeleton>
      ) : null}

      {history ? (
        <View onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}>
          {chartWidth > 0 ? (
            <WeightChart data={history} width={chartWidth} colors={colors} textScale={textScale} onPointPress={confirmDelete} />
          ) : null}
          {n >= 2 ? (
            <Text className="text-caption text-muted-foreground text-center mt-2">Tap a point to delete that entry</Text>
          ) : null}
          {n > 0 ? (
            <Disclosure title="All entries" summary={`${n} saved`} className="mt-2">
              {[...history].reverse().map((entry) => (
                <View key={entry.id} className="flex-row items-center border-t border-border">
                  <Text className="flex-1 text-body text-foreground">{fmtDate(entry.recorded_at)}</Text>
                  <Text className="text-body font-bold text-foreground mr-2">{entry.weight_kg} kg</Text>
                  <IconButton
                    icon={Trash2}
                    accessibilityLabel={`Delete ${entry.weight_kg} kg on ${fmtDate(entry.recorded_at)}`}
                    onPress={() => confirmDelete(entry)}
                  />
                </View>
              ))}
            </Disclosure>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

function WeightChart({
  data,
  width,
  colors,
  textScale,
  onPointPress,
}: {
  data: WeightEntry[];
  width: number;
  colors: Palette;
  textScale: number;
  onPointPress: (entry: WeightEntry) => void;
}) {
  if (data.length < 2) {
    return (
      <View className="items-center py-6">
        <Scale size={28} color={colors.mutedForeground} />
        <Text className="text-body text-muted-foreground mt-2 text-center">
          {data.length === 0
            ? "No weight data yet. Set your weight above to start tracking."
            : "Log your weight again to see a trend."}
        </Text>
      </View>
    );
  }

  const H = 200;
  const LABEL = (tokens.fontSize.caption[0] - 2) * textScale;
  const PAD = { top: 16, right: 16, bottom: 28, left: 40 };
  const cw = width - PAD.left - PAD.right;
  const ch = H - PAD.top - PAD.bottom;

  const weights = data.map((d) => d.weight_kg);
  const minW = Math.floor(Math.min(...weights) - 1);
  const maxW = Math.ceil(Math.max(...weights) + 1);
  const range = maxW - minW || 1;

  const points = data.map((d, i) => ({
    x: PAD.left + (i / (data.length - 1)) * cw,
    y: PAD.top + ch - ((d.weight_kg - minW) / range) * ch,
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(PAD.top + ch).toFixed(1)} L ${points[0].x.toFixed(1)} ${(PAD.top + ch).toFixed(1)} Z`;

  const gridCount = 4;
  const maxXLabels = 4;
  const xInterval = Math.max(1, Math.ceil(data.length / maxXLabels));

  return (
    <Svg width={width} height={H}>
      {/* Grid + Y labels */}
      {Array.from({ length: gridCount + 1 }).map((_, i) => {
        const t = i / gridCount;
        const y = PAD.top + ch - t * ch;
        const val = (minW + t * range).toFixed(0);
        return (
          <G key={`g${i}`}>
            <SvgLine x1={PAD.left} y1={y} x2={width - PAD.right} y2={y} stroke={colors.border} strokeWidth={1} />
            <SvgText x={PAD.left - 8} y={y + 4} fontSize={LABEL} fill={colors.mutedForeground} textAnchor="end" fontFamily={tokens.font.normal}>
              {val}
            </SvgText>
          </G>
        );
      })}
      {/* Area fill */}
      <Path d={areaPath} fill={colors.primary} fillOpacity={0.08} />
      {/* Line */}
      <Path d={linePath} fill="none" stroke={colors.primary} strokeWidth={3} strokeLinejoin="round" />
      {/* Dots — wide transparent hit area + visible inner dot */}
      {points.map((p, i) => (
        <G key={`d${i}`}>
          <SvgCircle cx={p.x} cy={p.y} r={22} fill="transparent" onPress={() => onPointPress(data[i])} />
          <SvgCircle
            cx={p.x}
            cy={p.y}
            r={6}
            fill={colors.primary}
            stroke={colors.card}
            strokeWidth={2}
            onPress={() => onPointPress(data[i])}
          />
        </G>
      ))}
      {/* X labels */}
      {data.map((d, i) => {
        const last = i === data.length - 1;
        // The newest date always shows; drop a regular one that would collide with it.
        if (!last && (i % xInterval !== 0 || data.length - 1 - i < xInterval)) return null;
        const label = new Date(d.recorded_at).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
        });
        return (
          <SvgText key={`x${i}`} x={last ? width : points[i].x} y={H - 6} fontSize={LABEL} fill={colors.mutedForeground} textAnchor={last ? "end" : "middle"} fontFamily={tokens.font.normal}>
            {label}
          </SvgText>
        );
      })}
    </Svg>
  );
}
