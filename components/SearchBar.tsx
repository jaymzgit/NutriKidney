import { Pressable, TextInput, View } from "react-native";
import { Search, X } from "lucide-react-native";
import { useTheme } from "@/lib/theme";

export default function SearchBar({
  value,
  onChangeText,
  placeholder,
  className = "mb-4",
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  const { colors, shadow } = useTheme();
  return (
    <View
      className={`flex-row items-center bg-card rounded-full border border-border pl-4 ${className}`}
      style={shadow}
    >
      <Search size={20} color={colors.mutedForeground} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.primary}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        className="flex-1 min-h-touch px-3 text-body text-foreground"
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText("")}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          className="h-12 w-12 items-center justify-center active:opacity-70"
        >
          <X size={20} color={colors.mutedForeground} />
        </Pressable>
      ) : null}
    </View>
  );
}
