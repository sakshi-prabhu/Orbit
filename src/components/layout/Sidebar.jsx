// Desktop navigation (hidden on small screens via "hidden md:flex").
// This is a Server Component (no "use client"): it just lays things out.
// Only the small NavLink pieces inside it run in the browser.
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import InstallButton from "./InstallButton";
import NavLink from "./NavLink";
import UserMenu from "./UserMenu";
import { navItems, settingsItem } from "./nav-items";

export default function Sidebar() {
  // sticky + h-dvh: the sidebar stays in place while a long page (like a long chat) scrolls.
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r md:flex border-zinc-200 bg-white px-3 py-4 dark:border-zinc-800 dark:bg-zinc-950">
      {/* The logo goes back to Today, the home page, like on most sites. */}
      <Link
        href="/today"
        aria-label="Orbit, go to Today"
        className="mb-6 flex w-fit items-center gap-2 rounded-lg px-3 py-1 text-xl font-bold tracking-tight hover:opacity-80"
      >
        <Image src="/icon.svg" alt="" width={28} height={28} priority unoptimized />
        Orbit
      </Link>

      <nav className="flex flex-1 flex-col gap-1">
        {navItems.map((item) => (
          <NavLink key={item.href} href={item.href} />
        ))}
      </nav>

      <InstallButton />
      <NavLink href={settingsItem.href} />

      {/* UserMenu reads the login cookie, so it loads separately; until then an empty space of the same height holds its place. */}
      <Suspense fallback={<div className="mt-2 h-[49px]" />}>
        <UserMenu />
      </Suspense>
    </aside>
  );
}
