import "../global.css";
import { Stack, useRouter, useSegments } from "expo-router";
import type { Href } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect } from "react";
import { useFonts } from "expo-font";
import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import { ThemeProvider, useTheme } from "@/lib/theme";
import { ToastProvider } from "@/components/Toast";
import { OfflineSyncProvider } from "@/lib/offlineQueue";
import WaitState from "@/components/WaitState";
import Sidebar from "@/components/Sidebar";
import { CommandPaletteProvider } from "@/components/CommandPalette";
import { useWide } from "@/lib/useWide";
import { loadModel } from "@/lib/yolo";

function AuthGate() {
  const { isAuthenticated, isLoadingAuth, isRecovering, user } = useAuth();
  const { colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const wide = useWide();

  useEffect(() => {
    if (isLoadingAuth) return;
    const inAuthGroup = segments[0] === "(auth)";
    // Opening a reset link signs the user in, but they still have to choose a password.
    const resetting = (segments as string[])[1] === "reset-password";
    if (!isAuthenticated && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (isRecovering) {
      if (!resetting) router.replace("/(auth)/reset-password");
    } else if (isAuthenticated && inAuthGroup && !resetting) {
      router.replace("/(tabs)");
    }
  }, [isAuthenticated, isLoadingAuth, isRecovering, segments, router]);

  // Google skips the sign-up questions, so ask once, after Home has opened.
  const inTabs = segments[0] === "(tabs)";
  const askProfile = !!user && user.app_metadata?.provider === "google" && !user.ckd_stage;
  const userId = user?.id;
  useEffect(() => {
    if (!inTabs || !askProfile || isRecovering) return;
    const key = `profile_prompt_${userId}`;
    let cancelled = false;
    AsyncStorage.getItem(key)
      .then((seen) => {
        if (seen || cancelled) return;
        AsyncStorage.setItem(key, "1").catch(() => {});
        router.push("/welcome" as Href);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [inTabs, askProfile, isRecovering, userId, router]);

  if (isLoadingAuth) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <WaitState title="Opening NutriKidney" />
      </View>
    );
  }
  const signedIn = isAuthenticated && segments[0] !== "(auth)";
  return (
    <CommandPaletteProvider enabled={signedIn}>
    <View className="flex-1 flex-row bg-background">
    {wide && signedIn ? <Sidebar /> : null}
    <View className="flex-1">
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="streak" />
      <Stack.Screen name="alerts" />
    </Stack>
    </View>
    </View>
    </CommandPaletteProvider>
  );
}

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Figtree_400Regular, Figtree_600SemiBold });

  useEffect(() => {
    loadModel()
      .then(() => console.log("[YOLO] Model loaded OK (root)"))
      .catch((err) =>
        console.log("[YOLO] Model load FAILED (root):", err?.message ?? err)
      );
  }, []);

  // A failed font load still opens the app, in the system font.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <OfflineSyncProvider>
            <ToastProvider>
              <ThemedStatusBar />
              <AuthGate />
            </ToastProvider>
          </OfflineSyncProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
