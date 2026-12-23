import { Text } from "react-native";

/** Heading above a group of cards on a long screen. */
export default function SectionDivider({ label }: { label: string }) {
  return (
    <Text accessibilityRole="header" className="text-title font-bold text-foreground mt-6 mb-3">
      {label}
    </Text>
  );
}
