import { useEffect, useMemo, useState } from "react";
import { Keyboard } from "react-native";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FloatingTabBar, { TAB_BAR_HEIGHT } from "@/components/FloatingTabBar";
import { TabBarContext } from "@/lib/tabBar";
import { useTheme } from "@/lib/theme";
import { useWide } from "@/lib/useWide";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [hidden, setHidden] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const subs = [
      Keyboard.addListener("keyboardDidShow", () => setKeyboardOpen(true)),
      Keyboard.addListener("keyboardDidHide", () => setKeyboardOpen(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  const visible = !useWide() && !hidden && !keyboardOpen;
  const bottom = Math.max(insets.bottom, 12);
  const ctx = useMemo(
    () => ({ space: visible ? TAB_BAR_HEIGHT + bottom : 0, setHidden }),
    [visible, bottom]
  );

  return (
    <TabBarContext.Provider value={ctx}>
      <Tabs
        tabBar={(props) => (visible ? <FloatingTabBar {...props} bottom={bottom} /> : null)}
        screenOptions={{
          headerShown: false,
          lazy: false,
          freezeOnBlur: false,
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Home" }} />
        <Tabs.Screen name="history" options={{ title: "History" }} />
        <Tabs.Screen name="scan" options={{ title: "Log", tabBarAccessibilityLabel: "Log a meal" }} />
        <Tabs.Screen name="chat" options={{ title: "Chat" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      </Tabs>
    </TabBarContext.Provider>
  );
}
