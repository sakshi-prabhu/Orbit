// Desktop navigation (hidden on small screens via "hidden md:flex").
// This is a Server Component (no "use client"): it just lays things out.
// Only the small NavLink pieces inside it run in the browser.
import { Suspense } from "react";
import NavLink from "./NavLink";
import UserMenu from "./UserMenu";
import { navItems, settingsItem } from "./nav-items";

export default function Sidebar() {
  return (
    <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-zinc-200 bg-white px-3 py-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-6 px-3 text-xl font-bold tracking-tight">
        <span className="text-indigo-600">●</span> Orbit
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {navItems.map((item) => (
          <NavLink key={item.href} href={item.href} />
        ))}
      </nav>

      <NavLink href={settingsItem.href} />

      {/* UserMenu reads the login cookie, so it loads separately; until then an empty space of the same height holds its place. */}
      <Suspense fallback={<div className="mt-2 h-[49px]" />}>
        <UserMenu />
      </Suspense>
    </aside>
  );
}
