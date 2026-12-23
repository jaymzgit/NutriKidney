import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CheckCircle2, ChevronDown, ChevronUp, Circle } from "lucide-react-native";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import { useTheme } from "@/lib/theme";
import type { Quest } from "@/lib/gamification";

/**
 * Today's quests — collapsed to the next quest to do, with "+N more" to expand.
 * Each done item shows a tick + "Done", never colour alone.
 */
export default function QuestList({ quests }: { quests: Quest[] }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const done = quests.filter((q) => q.done).length;
  const earned = quests.filter((q) => q.done).reduce((a, q) => a + q.xp, 0);
  const all = quests.reduce((a, q) => a + q.xp, 0);

  // Next quest to do first, finished ones last.
  const ordered = [...quests.filter((q) => !q.done), ...quests.filter((q) => q.done)];
  const shown = open ? ordered : ordered.slice(0, 1);
  const hidden = ordered.length - 1;

  return (
    <Card className="mb-4">
      <SectionTitle
        title="Today's quests"
        action={
          <Text className="text-caption text-muted-foreground">
            {earned} / {all} XP
          </Text>
        }
      />
      <View className="h-2 bg-muted rounded-full overflow-hidden mb-2">
        <View
          style={{
            width: `${quests.length ? (done / quests.length) * 100 : 0}%`,
            height: "100%",
            backgroundColor: colors.primary, borderRadius: 999,
          }}
        />
      </View>
      <Text className="text-caption text-muted-foreground mb-2">
        {done === quests.length ? "All quests done today" : `${done} of ${quests.length} done`}
      </Text>
      {shown.map((q) => {
        const Icon = q.icon;
        return (
          <View
            key={q.key}
            className="flex-row items-center py-2"
            accessible
            accessibilityLabel={`${q.title}, ${q.xp} XP, ${q.done ? "done" : "not done yet"}`}
          >
            {q.done ? (
              <CheckCircle2 size={24} color={colors.primary} fill={colors.primarySoft} />
            ) : (
              <Circle size={24} color={colors.input} />
            )}
            <Icon size={18} color={colors.mutedForeground} style={{ marginLeft: 10 }} />
            <Text
              className={`flex-1 ml-2 text-body ${q.done ? "text-muted-foreground" : "text-foreground"}`}
            >
              {q.title}
            </Text>
            <Text className={`text-caption font-bold ${q.done ? "text-primary" : "text-muted-foreground"}`}>
              {q.done ? "Done" : `+${q.xp} XP`}
            </Text>
          </View>
        );
      })}
      {hidden > 0 ? (
        <Pressable
          onPress={() => setOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? "Show fewer quests" : `Show ${hidden} more quests`}
          className="flex-row items-center justify-center min-h-touch mt-2 -mb-3 border-t border-border active:opacity-70"
        >
          <Text className="text-caption font-bold text-primary mr-1">{open ? "Show less" : `+${hidden} more`}</Text>
          {open ? <ChevronUp size={18} color={colors.primary} /> : <ChevronDown size={18} color={colors.primary} />}
        </Pressable>
      ) : null}
    </Card>
  );
}
