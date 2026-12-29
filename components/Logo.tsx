import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import tokens from "@/theme/tokens";

// The logo keeps its colours in dark mode, so it always matches the icon on the phone.
const { primary, card } = tokens.palettes.light;
const food = tokens.palettes.dark.mango;

/** The app logo as a vector. Same shapes as assets/brand/logo.svg. Hidden from screen readers: put the name next to it. */
export default function Logo({ size = 48 }: { size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Rect width={100} height={100} rx={25} fill={primary} />
        <Path
          d="M20.83 33.33V29.33A8.5 8.5 0 0 1 29.33 20.83H33.33M66.67 20.83H70.67A8.5 8.5 0 0 1 79.17 29.33V33.33M79.17 66.67V70.67A8.5 8.5 0 0 1 70.67 79.17H66.67M33.33 79.17H29.33A8.5 8.5 0 0 1 20.83 70.67V66.67"
          fill="none"
          stroke={card}
          strokeWidth={8.33}
          strokeLinecap="round"
        />
        <Path
          d="M29.2 44.3V39.3A11.8 11.8 0 0 1 51.84 34.63A2.8 2.8 0 0 0 56.24 35.64A8.8 8.8 0 0 1 70.8 42.3V44.3A1.6 1.6 0 0 1 69.2 45.9H30.8A1.6 1.6 0 0 1 29.2 44.3Z"
          fill={food}
        />
        <Path
          d="M28.6 50H71.4A1.6 1.6 0 0 1 73 51.6C73 65.51 63.8 73.5 50 73.5S27 65.51 27 51.6A1.6 1.6 0 0 1 28.6 50Z"
          fill={card}
        />
      </Svg>
    </View>
  );
}
