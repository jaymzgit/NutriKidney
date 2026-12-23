import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { BookOpen, ChevronDown, ChevronUp, ExternalLink } from "lucide-react-native";
import Card from "./Card";
import { useTheme } from "@/lib/theme";
import { REFERENCES, refsFor } from "@/lib/references";
import type { RefKey } from "@/lib/references";

/** Sources for the numbers on a screen. Tap an item to open its link. */
export default function References({
  keys,
  note,
  defaultOpen = false,
  className = "mt-2 mb-4",
}: {
  /** Omit to list every reference. */
  keys?: RefKey[];
  /** One line on what the sources back up. */
  note?: string;
  defaultOpen?: boolean;
  className?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  const refs = keys ? refsFor(keys) : REFERENCES;

  return (
    <Card className={className}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Sources, ${refs.length}`}
        className="flex-row items-center min-h-touch -my-2 active:opacity-70"
      >
        <View className="h-8 w-8 rounded-full bg-info items-center justify-center">
          <BookOpen size={16} color={colors.card} strokeWidth={2.5} />
        </View>
        <Text className="flex-1 ml-2 text-body font-bold text-foreground">Sources ({refs.length})</Text>
        {open ? <ChevronUp size={20} color={colors.mutedForeground} /> : <ChevronDown size={20} color={colors.mutedForeground} />}
      </Pressable>
      {open ? (
        <View className="mt-3">
          {note ? <Text className="text-caption text-muted-foreground mb-2">{note}</Text> : null}
          {refs.map((r) => (
            <Pressable
              key={r.short}
              disabled={!r.url}
              onPress={() => r.url && Linking.openURL(r.url)}
              accessibilityRole={r.url ? "link" : "text"}
              accessibilityHint={r.url ? "Opens in your browser" : undefined}
              className="flex-row items-start py-2 border-t border-border active:opacity-70"
            >
              <Text className="flex-1 text-caption text-foreground">
                <Text className="font-bold">{r.short}: </Text>
                {r.full}
              </Text>
              {r.url ? <ExternalLink size={16} color={colors.info} style={{ marginLeft: 8, marginTop: 2 }} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
