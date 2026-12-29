import { ActivityIndicator, Image, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CameraView } from "expo-camera";
import { Camera, Check, CircleAlert, ImageIcon, RefreshCw, Search, X } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import WaitState from "@/components/WaitState";
import { tokens } from "@/lib/theme";
import type { MealScan } from "./useMealScan";

const STAGES = {
  device: ["Preparing your photo", "Finding the foods"],
  api: ["Preparing your photo", "Checking it online"],
};

const pressed = ({ pressed }: { pressed: boolean }) => (pressed ? { opacity: 0.7 } : null);

function BarButton({ icon: Icon, label, onPress, primary }: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={(s) => [styles.barBtn, primary && { backgroundColor: tokens.palettes.light.primary }, pressed(s)]}
    >
      <Icon size={20} color={tokens.fixed.white} />
      <Text style={styles.barBtnText}>{label}</Text>
    </Pressable>
  );
}

/** Full-screen camera, then the photo, then the real progress of the scan. */
export default function CameraScreen({ scan, onSearchInstead }: { scan: MealScan; onSearchInstead: () => void }) {
  const insets = useSafeAreaInsets();
  const { photoUri, progress, error, capturing } = scan;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="contain"
          accessibilityLabel="Your meal photo"
        />
      ) : (
        <CameraView ref={scan.cameraRef} style={StyleSheet.absoluteFill} facing="back" />
      )}

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={scan.close}
          style={(s) => [styles.roundBtn, pressed(s)]}
          accessibilityRole="button"
          accessibilityLabel="Close camera"
        >
          <X size={24} color={tokens.fixed.white} />
        </Pressable>
        <Text style={styles.topTitle} accessibilityRole="header">
          {progress ? "Scanning" : photoUri ? "Use this photo?" : "Scan your meal"}
        </Text>
        <View style={{ width: 56 }} />
      </View>

      {progress ? (
        <View style={[styles.waitArea, { paddingBottom: insets.bottom + 24 }]}>
          <View className="bg-card rounded-lg px-4 w-full max-w-[560px] self-center">
            <WaitState
              title="Looking at your meal"
              stages={STAGES[progress.source]}
              current={progress.step}
              slowMessage="This is taking longer than usual. You can keep waiting, or search for the food by name."
              actions={[
                { label: "Cancel", icon: X, onPress: scan.cancel },
                { label: "Search by name instead", icon: Search, onPress: onSearchInstead },
              ]}
            />
          </View>
        </View>
      ) : (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 24 }]}>
          {photoUri ? (
            <>
              {error ? (
                <View style={styles.error} accessibilityLiveRegion="assertive">
                  <CircleAlert size={20} color={tokens.fixed.white} />
                  <Text style={styles.errorText}>We couldn't scan this photo. {error}</Text>
                </View>
              ) : null}
              <View style={styles.row}>
                <BarButton icon={Camera} label="Retake" onPress={scan.retake} />
                <BarButton
                  icon={error ? RefreshCw : Check}
                  label={error ? "Try again" : "Use photo"}
                  onPress={scan.detect}
                  primary
                />
              </View>
              {error ? (
                <View style={[styles.row, { marginTop: 12 }]}>
                  <BarButton icon={Search} label="Search by name instead" onPress={onSearchInstead} />
                </View>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.hint}>
                {capturing ? "Hold still, taking the photo…" : "Fit the whole plate in the frame"}
              </Text>
              <View style={styles.captureRow}>
                <Pressable
                  onPress={scan.pickFromGallery}
                  disabled={capturing}
                  style={(s) => [styles.sideBtn, pressed(s)]}
                  accessibilityRole="button"
                  accessibilityLabel="Choose from gallery"
                >
                  <View style={styles.roundBtn}>
                    <ImageIcon size={24} color={tokens.fixed.white} />
                  </View>
                  <Text style={styles.sideBtnText}>Gallery</Text>
                </Pressable>
                <Pressable
                  onPress={scan.takePicture}
                  disabled={capturing}
                  style={(s) => [styles.captureBtn, pressed(s)]}
                  accessibilityRole="button"
                  accessibilityLabel="Take photo"
                  accessibilityState={{ busy: capturing }}
                >
                  {capturing ? (
                    <ActivityIndicator size="large" color={tokens.fixed.white} />
                  ) : (
                    <View style={styles.captureInner} />
                  )}
                </Pressable>
                <View style={styles.sideBtn} />
              </View>
            </>
          )}
        </View>
      )}
    </View>
  );
}

/* The camera sits on a live photo, so it uses fixed colours. */
const { fixed, font, fontSize, radius } = tokens;
const text = (size: number, family = font.normal) => ({ color: fixed.white, fontSize: size, fontFamily: family });

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: fixed.black },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: fixed.scrim,
  },
  topTitle: text(fontSize.title[0], font.bold),
  roundBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: fixed.scrim,
    alignItems: "center",
    justifyContent: "center",
  },
  waitArea: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: fixed.scrim,
    justifyContent: "flex-end",
    paddingHorizontal: 16,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 16,
    backgroundColor: fixed.scrim,
  },
  hint: { ...text(fontSize.body[0]), textAlign: "center", marginBottom: 16 },
  captureRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sideBtn: { width: 72, alignItems: "center" },
  sideBtnText: { ...text(fontSize.caption[0], font.bold), marginTop: 4 },
  captureBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: fixed.white,
    alignItems: "center",
    justifyContent: "center",
  },
  captureInner: { width: 64, height: 64, borderRadius: 32, backgroundColor: fixed.white },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    marginBottom: 16,
    borderRadius: radius.md,
    backgroundColor: tokens.palettes.light.danger,
  },
  errorText: { ...text(fontSize.body[0]), flex: 1 },
  row: { flexDirection: "row", gap: 16 },
  barBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: fixed.scrim,
    borderWidth: 2,
    borderColor: fixed.white,
    minHeight: 56,
    borderRadius: radius.md,
    gap: 8,
  },
  barBtnText: text(fontSize.body[0], font.bold),
});
