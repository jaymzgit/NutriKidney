import { Text } from "react-native";

/** Heading above a group of cards on a long screen. */
export default function SectionDivider({ label }: { label: string }) {
  return (
    <Text accessibilityRole="header" className="text-title font-bold text-foreground mt-3 mb-2">
      {label}
    </Text>
  );
}
