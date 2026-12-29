import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { tokens } from "@/lib/theme";
import type { CartItem } from "./cart";
import type { ScanPhoto } from "./useMealScan";

export const boxColor = (index: number) => tokens.fixed.detection[index % tokens.fixed.detection.length];

/** The meal photo with each detected food outlined in its list colour. */
export default function PhotoWithBoxes({ photo, cart }: { photo: ScanPhoto; cart: CartItem[] }) {
  const { width } = useWindowDimensions();
  if (!photo.size) return null;
  const displayW = Math.min(width - 32, 560); // Screen's content width
  const scale = displayW / photo.size.w;
  const displayH = photo.size.h * scale;

  return (
    <View
      className="rounded-md overflow-hidden mb-4 border border-border"
      style={{ width: displayW, height: displayH }}
    >
      <Image
        source={{ uri: photo.uri }}
        style={{ width: displayW, height: displayH }}
        resizeMode="cover"
        accessibilityLabel="Your meal photo with detected foods outlined"
      />
      {cart.flatMap((item, idx) => {
        if (!item.bbox) return [];
        const left = item.bbox.x * scale;
        const top = item.bbox.y * scale;
        return [
          <View
            key={`bbox-${item.id}`}
            pointerEvents="none"
            style={[
              styles.box,
              { left, top, width: item.bbox.w * scale, height: item.bbox.h * scale, borderColor: boxColor(idx) },
            ]}
          />,
          <View
            key={`lbl-${item.id}`}
            pointerEvents="none"
            style={[styles.label, { backgroundColor: boxColor(idx), left, top: Math.max(0, top - 22) }]}
          >
            <Text style={styles.labelText} numberOfLines={1}>{item.name}</Text>
          </View>,
        ];
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: "absolute", borderWidth: 3, borderRadius: 6 },
  label: { position: "absolute", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  labelText: { color: tokens.fixed.white, fontSize: tokens.fontSize.caption[0], fontFamily: tokens.font.bold },
});
