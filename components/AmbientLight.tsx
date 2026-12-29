import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "@/lib/theme";

/** Two soft lights behind the content. Drawn once and never animated, so scrolling stays smooth. */
export default function AmbientLight({ on = "page" }: { on?: "page" | "hero" }) {
  const { colors, scheme } = useTheme();
  const strength = on === "hero" ? 0.28 : scheme === "dark" ? 0.55 : 0.6;
  const light = (id: string, cx: string, cy: string, r: string, color: string) => (
    <RadialGradient id={id} cx={cx} cy={cy} r={r}>
      <Stop offset="0" stopColor={color} stopOpacity={strength} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </RadialGradient>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Svg width="100%" height="100%">
        <Defs>
          {light(`${on}-warm`, "95%", "0%", on === "hero" ? "75%" : "55%", colors.glowWarm)}
          {light(`${on}-leaf`, "0%", on === "hero" ? "85%" : "35%", on === "hero" ? "80%" : "50%", colors.glowLeaf)}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${on}-warm)`} />
        <Rect width="100%" height="100%" fill={`url(#${on}-leaf)`} />
      </Svg>
    </View>
  );
}
