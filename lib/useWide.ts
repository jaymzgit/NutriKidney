import { useWindowDimensions } from "react-native";

/** From here up (tablet landscape, browser) the sidebar replaces the bottom bar. */
export const WIDE_PX = 900;

export const useWide = () => useWindowDimensions().width >= WIDE_PX;
