"use client";
// "use client" = this component runs in the browser.
// We need that because usePathname() reads the current URL, which only the browser knows
// as the user clicks around.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems, settingsItem } from "./nav-items";

// We receive only `href` (plain text) from the server, not the whole item,
// because the icon is a component (a function), and functions can't be sent
// from a Server Component to a Client Component. So we look the item up here, in the browser.
export default function NavLink({ href, compact = false }) {
  const item = [...navItems, settingsItem].find((i) => i.href === href);
  const pathname = usePathname();
  // Active if we're on this page or a sub-page (e.g. /notes/123 keeps "Notes" highlighted).
  const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
  const Icon = item.icon;

  if (compact) {
    // Mobile bottom bar: icon on top, small label below.
    return (
      <Link
        href={item.href}
        className={`flex flex-1 flex-col items-center gap-1 py-2 text-xs ${
          isActive ? "text-indigo-600 dark:text-indigo-400" : "text-zinc-500"
        }`}
      >
        <Icon size={20} />
        {item.label}
      </Link>
    );
  }

  // Desktop sidebar: icon + label in a row, highlighted background when active.
  return (
    <Link
      href={item.href}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        isActive
          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
          : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
      }`}
    >
      <Icon size={18} />
      {item.label}
    </Link>
  );
}
