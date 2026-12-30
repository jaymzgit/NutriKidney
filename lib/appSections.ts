import {
  Bell, BookOpen, CalendarDays, Camera, ChefHat, Clock, FileText, Flame, Home, MessageCircle, ScanText,
  Settings, Trophy, User,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import type { Tone } from "@/components/IconSpot";

type Item = { label: string; icon: LucideIcon; href: string; hint: string };
export type Feature = Item & { tone: Tone };
export type Section = { title: string; tone: Tone; items: Item[] };

/** Every feature, once, under the job it does. The side menu and the search use this. */
export const SECTIONS: Section[] = [
  {
    title: "Track", tone: "primary",
    items: [
      { label: "Home", icon: Home, href: "/(tabs)", hint: "Today against your limits" },
      { label: "Log a meal", icon: Camera, href: "/(tabs)/scan", hint: "Photo or search" },
      { label: "History", icon: Clock, href: "/(tabs)/history", hint: "Every meal by day" },
      { label: "Alerts", icon: Bell, href: "/alerts", hint: "Limits passed today" },
    ],
  },
  {
    title: "Eat well", tone: "bandung",
    items: [
      { label: "Recipes", icon: ChefHat, href: "/recipes", hint: "Low-salt Malaysian dishes" },
      { label: "Meal plan", icon: CalendarDays, href: "/meal-plan", hint: "A day that fits your limits" },
      { label: "Label check", icon: ScanText, href: "/label-check", hint: "Find hidden additives" },
    ],
  },
  {
    title: "Learn", tone: "telang",
    items: [
      { label: "Ask", icon: MessageCircle, href: "/(tabs)/chat", hint: "Answers from kidney guides" },
      { label: "Diet tips", icon: BookOpen, href: "/tips", hint: "Chosen for your stage" },
    ],
  },
  {
    title: "Progress", tone: "mango",
    items: [
      { label: "Streak", icon: Flame, href: "/streak", hint: "Days you logged" },
      { label: "Achievements", icon: Trophy, href: "/achievements", hint: "Badges and level" },
      { label: "Report", icon: FileText, href: "/report", hint: "A PDF for your doctor" },
    ],
  },
  {
    title: "You", tone: "primary",
    items: [
      { label: "Profile", icon: User, href: "/(tabs)/profile", hint: "Weight, plan and stage" },
      { label: "Settings", icon: Settings, href: "/settings", hint: "Health, diet and display" },
    ],
  },
];

/** On Home: the tools that the bottom bar, the streak flame and the tip card do not already open. */
export const TOOLS = SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, tone: s.tone }))).filter((i) =>
  ["/recipes", "/meal-plan", "/label-check", "/report"].includes(i.href)
);

/** "/(tabs)/chat" → "/chat", as usePathname() reports it. */
export const pathOf = (href: string) => href.replace("/(tabs)", "") || "/";
