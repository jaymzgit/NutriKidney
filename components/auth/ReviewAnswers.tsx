import { Pressable, Text, View } from "react-native";
import Card from "@/components/Card";

export type ReviewSection = { title: string; step: number; rows: { label: string; value: string | null }[] };

/** Last look before the account is made. Blank answers are shown as blank, never as "No". */
export default function ReviewAnswers({ sections, onEdit }: { sections: ReviewSection[]; onEdit: (step: number) => void }) {
  return (
    <>
      {sections.map(({ title, step, rows }) => (
        <Card key={title} className="mb-3">
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-title font-bold text-foreground" accessibilityRole="header">
              {title}
            </Text>
            <Pressable
              onPress={() => onEdit(step)}
              accessibilityRole="button"
              accessibilityLabel={`Change ${title.toLowerCase()}`}
              className="min-h-touch min-w-touch px-3 -mr-3 items-center justify-center active:opacity-70"
            >
              <Text className="text-body font-bold text-primary">Change</Text>
            </Pressable>
          </View>
          {rows.map(({ label, value }) => (
            <View key={label} className="py-2 border-t border-border" accessible>
              <Text className="text-caption text-muted-foreground">{label}</Text>
              <Text className={`text-body ${value ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                {value ?? "Not answered"}
              </Text>
            </View>
          ))}
        </Card>
      ))}
    </>
  );
}
