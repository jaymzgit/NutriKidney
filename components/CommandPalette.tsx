import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ChefHat, MessageCircle, Search, X } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Glass from "./Glass";
import { RECIPES } from "@/data/recipes";
import { searchApp } from "@/lib/appSearch";
import { SECTIONS } from "@/lib/appSections";
import { matchesSearch } from "@/lib/textMatch";
import { useTheme } from "@/lib/theme";
import { useDebounced } from "@/lib/timing";
import { useGo } from "@/lib/useGo";
import { useWide } from "@/lib/useWide";

type Command = { key: string; title: string; subtitle: string; icon: LucideIcon; href: string };

const Ctx = createContext<{ open: () => void }>({ open: () => {} });
export const useCommandPalette = () => useContext(Ctx);

/** With a keyboard: Ctrl/⌘ K or / to search, N to log a meal, Alt 1 to 5 for the tabs. */
const TABS = ["/(tabs)", "/(tabs)/history", "/(tabs)/scan", "/(tabs)/chat", "/(tabs)/profile"];

/** Commands for what was typed. With nothing typed, the main features. */
function commandsFor(query: string): Command[] {
  const q = query.trim();
  if (!q)
    return SECTIONS.flatMap((s) => s.items.map((i) => ({ key: i.href, title: i.label, subtitle: i.hint, icon: i.icon, href: i.href })));
  return [
    ...searchApp(q).slice(0, 6).map((i) => ({ key: i.title, title: i.title, subtitle: i.subtitle, icon: i.icon, href: i.href })),
    ...RECIPES.filter((r) => matchesSearch(q, [r.title, ...r.ingredients]))
      .slice(0, 5)
      .map((r) => ({ key: r.id, title: r.title, subtitle: `Recipe, ${r.minutes} min`, icon: ChefHat, href: `/recipe/${r.id}` })),
    { key: "ask", title: `Ask: ${q}`, subtitle: "Send it to the diet assistant", icon: MessageCircle, href: `/(tabs)/chat?q=${encodeURIComponent(q)}` },
  ];
}

export function CommandPaletteProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const open = useGo();
  const ctx = useMemo(() => ({ open: () => setVisible(true) }), []);

  useEffect(() => {
    if (Platform.OS !== "web" || !enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
      const jump = (href: string) => {
        e.preventDefault();
        setVisible(false);
        open(href);
      };
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setVisible((v) => !v);
      } else if (e.altKey && /^Digit[1-5]$/.test(e.code)) jump(TABS[Number(e.code.slice(5)) - 1]);
      else if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      else if (e.key === "/") {
        e.preventDefault();
        setVisible(true);
      } else if (e.key.toLowerCase() === "n") jump("/(tabs)/scan");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, open]);

  return (
    <Ctx.Provider value={ctx}>
      {children}
      {visible && enabled ? <Palette onClose={() => setVisible(false)} /> : null}
    </Ctx.Provider>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const open = useGo();
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const term = useDebounced(query, 120);
  const list = useMemo(() => commandsFor(term), [term]);
  useEffect(() => setAt(0), [term]);

  const run = (c?: Command) => {
    if (!c) return;
    onClose();
    open(c.href);
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} onShow={() => input.current?.focus()} statusBarTranslucent>
      <View className="flex-1 px-4" style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}>
        <Pressable
          onPress={onClose}
          accessibilityLabel="Close search"
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0,0,0,0.45)" }}
        />
        <Glass style={{ width: "100%", maxWidth: 560, alignSelf: "center", flexShrink: 1 }}>
          <View className="flex-row items-center pl-4 border-b border-border">
            <Search size={20} color={colors.mutedForeground} />
            <TextInput
              ref={input}
              autoFocus
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => run(commandsFor(query)[query === term ? at : 0])}
              onKeyPress={(e) => {
                const k = e.nativeEvent.key;
                if (k === "ArrowDown") setAt((i) => Math.min(i + 1, list.length - 1));
                else if (k === "ArrowUp") setAt((i) => Math.max(i - 1, 0));
                else if (k === "Escape") onClose();
                else return;
                e.preventDefault?.();
              }}
              placeholder="Search features, recipes, settings"
              placeholderTextColor={colors.mutedForeground}
              selectionColor={colors.primary}
              accessibilityLabel="Search features, recipes and settings"
              returnKeyType="go"
              autoCorrect={false}
              className="flex-1 px-3 text-body text-foreground"
              style={{ minHeight: 56, outlineWidth: 0 } as object}
            />
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" className="h-12 w-12 mr-1 items-center justify-center active:opacity-70">
              <X size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 8 }}>
            {list.map((c, i) => (
              <Pressable
                key={c.key}
                onPress={() => run(c)}
                accessibilityRole="button"
                accessibilityState={{ selected: i === at }}
                className={`flex-row items-center px-3 py-2 min-h-touch rounded-sm active:bg-primary-soft ${
                  i === at && wide ? "bg-primary-soft" : ""
                }`}
              >
                <c.icon size={20} color={colors.primary} />
                <View className="flex-1 ml-3">
                  <Text className="text-body font-bold text-foreground" numberOfLines={1}>{c.title}</Text>
                  <Text className="text-caption text-muted-foreground" numberOfLines={1}>{c.subtitle}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
          {Platform.OS === "web" && wide ? (
            <Text className="text-caption text-muted-foreground px-4 py-3 border-t border-border">
              ↑ ↓ choose, Enter open, Esc close. Anywhere: N logs a meal, Alt 1 to 5 switches tab.
            </Text>
          ) : null}
        </Glass>
      </View>
    </Modal>
  );
}
