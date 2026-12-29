import {
  Bell, BookOpen, CalendarDays, Camera, ChefHat, Clock, FileText, Flame, Home, MessageCircle, ScanText,
  Settings, Trophy, User,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import type { Tone } from "@/components/IconSpot";

export type Feature = { label: string; icon: LucideIcon; href: string; hint: string };
export type Section = { title: string; tone: Tone; items: Feature[] };

/** Every feature, once, under the job it does. Home, the sidebar and the palette all use this. */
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
      { label: "Doctor report", icon: FileText, href: "/report", hint: "A PDF for your clinic" },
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

/** "/(tabs)/chat" → "/chat", as usePathname() reports it. */
export const pathOf = (href: string) => href.replace("/(tabs)", "") || "/";
