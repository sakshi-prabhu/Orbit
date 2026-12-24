"use client";
// The top of every page on phones: the logo (goes to Today), Install and Settings.
// On bigger screens the sidebar has them all, so this is hidden there.
// "use client" because usePathname() only works in the browser (see NavLink).
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import InstallButton from "./InstallButton";
import { settingsItem } from "./nav-items";

export default function MobileHeader() {
  const isActive = usePathname() === settingsItem.href;
  const Icon = settingsItem.icon;
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-4 pb-1 pt-[calc(0.25rem+env(safe-area-inset-top))] md:hidden dark:border-zinc-800">
      <Link href="/today" aria-label="Orbit, go to Today" className="flex items-center gap-2 py-2 text-lg font-bold tracking-tight">
        <Image src="/icon.svg" alt="" width={24} height={24} unoptimized />
        Orbit
      </Link>
      <div className="flex items-center">
        <InstallButton compact />
        <Link
          href={settingsItem.href}
          aria-label={settingsItem.label}
          aria-current={isActive ? "page" : undefined}
          className={`-mr-2 flex h-11 w-11 items-center justify-center rounded-lg ${isActive ? "text-indigo-600 dark:text-indigo-400" : "text-zinc-500"}`}
        >
          <Icon size={22} />
        </Link>
      </div>
    </header>
  );
}
