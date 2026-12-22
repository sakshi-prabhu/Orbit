// One list of every page in the app.
// The sidebar (desktop) and the bottom bar (mobile) both read from here,
// so adding a page later means adding one line to this array.
import {
  Sun,
  CalendarDays,
  CheckSquare,
  Bell,
  StickyNote,
  Flame,
  Sparkles,
  Settings,
} from "lucide-react";

export const navItems = [
  // First: the page that opens after login, with everything for today.
  { href: "/today", label: "Today", icon: Sun },
  // Next, because it can look things up and add things for all the other pages.
  { href: "/assistant", label: "Assistant", icon: Sparkles },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/reminders", label: "Reminders", icon: Bell },
  { href: "/notes", label: "Notes", icon: StickyNote },
  { href: "/habits", label: "Habits", icon: Flame },
];

// Shown separately at the bottom of the sidebar.
export const settingsItem = { href: "/settings", label: "Settings", icon: Settings };
