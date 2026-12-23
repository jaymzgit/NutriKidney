import {
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  ChefHat,
  Clock,
  Database,
  Droplets,
  FileText,
  Flame,
  Heart,
  Leaf,
  Link,
  LogOut,
  MessageCircle,
  Palette,
  ScanText,
  Shield,
  Stethoscope,
  Trophy,
  User,
  Type,
  Zap,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";

export type SettingsTab = "health" | "diet" | "display" | "data" | "account";

export const SETTINGS_TABS: { key: SettingsTab; label: string; icon: LucideIcon; subtitle: string }[] = [
  { key: "health", label: "Health", icon: Heart, subtitle: "CKD stage, conditions, eGFR" },
  { key: "diet", label: "Diet", icon: Leaf, subtitle: "Activity, food preference, allergies" },
  { key: "display", label: "Display", icon: Palette, subtitle: "Theme and text size" },
  { key: "data", label: "Data & privacy", icon: Database, subtitle: "Saved answers, reports" },
  { key: "account", label: "Account", icon: User, subtitle: "Email and sign out" },
];

export type SearchItem = {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  /** Extra words people might type. */
  keywords: string;
  href: string;
};

const settings = (tab: SettingsTab) => `/settings?tab=${tab}`;

/** Everything the Profile search bar can jump to: features and settings. */
export const SEARCH_ITEMS: SearchItem[] = [
  // Features
  { title: "Log a meal", subtitle: "Scan or search food", icon: Camera, keywords: "scan photo camera food add eat", href: "/(tabs)/scan" },
  { title: "Meal history", subtitle: "Past meals and daily totals", icon: Clock, keywords: "history log past yesterday", href: "/(tabs)/history" },
  { title: "Diet assistant chat", subtitle: "Ask about CKD food", icon: MessageCircle, keywords: "chat ask question help bot", href: "/(tabs)/chat" },
  { title: "Recipes", subtitle: "Kidney-friendly dishes", icon: ChefHat, keywords: "recipe cook dish food", href: "/recipes" },
  { title: "Import a recipe", subtitle: "From a web link", icon: Link, keywords: "recipe url link website import", href: "/recipe-import" },
  { title: "Meal plan", subtitle: "Your day of meals", icon: CalendarDays, keywords: "plan breakfast lunch dinner", href: "/meal-plan" },
  { title: "Check a food label", subtitle: "Hidden phosphate and potassium", icon: ScanText, keywords: "label additive ingredient packet phosphate", href: "/label-check" },
  { title: "Diet tips", subtitle: "Based on your stage and eGFR", icon: BookOpen, keywords: "tips advice learn guide", href: "/tips" },
  { title: "Doctor report (PDF)", subtitle: "Share at clinic", icon: FileText, keywords: "pdf report doctor dietitian share export print", href: "/report" },
  { title: "Achievements", subtitle: "Badges, XP and level", icon: Trophy, keywords: "badge xp level reward", href: "/achievements" },
  { title: "Streak calendar", subtitle: "Days you logged meals", icon: Flame, keywords: "streak calendar days", href: "/streak" },
  { title: "Nutrient alerts", subtitle: "Limits gone over today", icon: Bell, keywords: "alert warning over limit swap", href: "/alerts" },
  { title: "Fluid tracker", subtitle: "On the Home screen", icon: Droplets, keywords: "water fluid drink", href: "/(tabs)" },
  // Settings
  { title: "CKD stage", subtitle: "Settings · Health", icon: Heart, keywords: "stage kidney dialysis transplant", href: settings("health") },
  { title: "Other conditions", subtitle: "Settings · Health", icon: Stethoscope, keywords: "diabetes hypertension blood pressure gender sex", href: settings("health") },
  { title: "eGFR and diagnosis date", subtitle: "Settings · Health", icon: Stethoscope, keywords: "egfr clinical diagnosis", href: settings("health") },
  { title: "Activity level", subtitle: "Settings · Diet", icon: Zap, keywords: "activity exercise sedentary", href: settings("diet") },
  { title: "Dietary preference", subtitle: "Settings · Diet", icon: Leaf, keywords: "halal vegetarian vegan pescatarian", href: settings("diet") },
  { title: "Food allergies", subtitle: "Settings · Diet", icon: Leaf, keywords: "allergy intolerance peanut shellfish dairy", href: settings("diet") },
  { title: "Theme", subtitle: "Settings · Display", icon: Palette, keywords: "dark light mode colour color", href: settings("display") },
  { title: "Text size", subtitle: "Settings · Display", icon: Type, keywords: "font text bigger larger smaller zoom", href: settings("display") },
  { title: "Saved chat answers", subtitle: "Settings · Data & privacy", icon: Shield, keywords: "clear cache offline privacy data", href: settings("data") },
  { title: "Sign out", subtitle: "Settings · Account", icon: LogOut, keywords: "logout log out account email", href: settings("account") },
];

/** Every word typed must appear in the title, subtitle or keywords. */
export function searchApp(query: string): SearchItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return SEARCH_ITEMS.filter((i) => {
    const hay = `${i.title} ${i.subtitle} ${i.keywords}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}
