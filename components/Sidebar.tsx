import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Pressable, ScrollView, Text, View } from "react-native";
import { usePathname } from "expo-router";
import { PanelLeftClose, PanelLeftOpen, Search } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Logo from "./Logo";
import { useCommandPalette } from "./CommandPalette";
import { SECTIONS, pathOf } from "@/lib/appSections";
import { useTheme } from "@/lib/theme";
import { useGo } from "@/lib/useGo";

const KEY = "sidebar_collapsed";

/** Always beside the content on a tablet or in a browser. Phones use the bottom bar. */
export default function Sidebar() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const go = useGo();
  const path = usePathname();
  const palette = useCommandPalette();
  const [small, setSmall] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => setSmall(v === "1")).catch(() => {});
  }, []);
  const toggle = () => {
    setSmall(!small);
    AsyncStorage.setItem(KEY, small ? "0" : "1").catch(() => {});
  };
  const Toggle = small ? PanelLeftOpen : PanelLeftClose;

  return (
    <View
      className="bg-card border-r border-border"
      style={{ width: small ? 80 : 264, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 8 }}
    >
      <View className={`flex-row items-center px-4 mb-4 ${small ? "justify-center" : ""}`}>
        <Logo size={32} />
        {small ? null : <Text className="text-title font-bold text-foreground ml-3">NutriKidney</Text>}
      </View>
      <Pressable
        onPress={palette.open}
        accessibilityRole="button"
        accessibilityLabel="Search the app"
        className={`flex-row items-center min-h-touch rounded-sm bg-muted mx-3 px-4 mb-2 active:opacity-70 ${small ? "justify-center" : ""}`}
      >
        <Search size={20} color={colors.mutedForeground} />
        {small ? null : (
          <>
            <Text className="flex-1 text-body text-muted-foreground ml-3">Search</Text>
            <Text className="text-caption text-muted-foreground">Ctrl K</Text>
          </>
        )}
      </Pressable>
      <ScrollView showsVerticalScrollIndicator={false}>
        {SECTIONS.map((s) => (
          <View key={s.title} className="px-3 mt-4">
            {small ? null : (
              <Text accessibilityRole="header" className="text-caption text-muted-foreground px-4 mb-1">
                {s.title}
              </Text>
            )}
            {s.items.map(({ label, icon: Icon, href }) => {
              const here = path === pathOf(href);
              return (
                <Pressable
                  key={href}
                  onPress={() => go(href)}
                  accessibilityRole="link"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: here }}
                  className={`flex-row items-center min-h-touch rounded-sm px-4 active:opacity-70 ${
                    here ? "bg-primary-soft" : ""
                  } ${small ? "justify-center" : ""}`}
                >
                  <Icon size={20} color={here ? colors.primary : colors.mutedForeground} />
                  {small ? null : (
                    <Text className={`text-body ml-3 ${here ? "font-bold text-primary" : "text-foreground"}`}>{label}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={small ? "Widen the sidebar" : "Shrink the sidebar"}
        className={`flex-row items-center min-h-touch px-7 active:opacity-70 ${small ? "justify-center" : ""}`}
      >
        <Toggle size={20} color={colors.mutedForeground} />
        {small ? null : <Text className="text-body text-muted-foreground ml-3">Shrink</Text>}
      </Pressable>
    </View>
  );
}
