"use client";
// The Install button in the sidebar and (compact) in the phone's top bar.
//   - Chrome, Edge, Android: opens the browser's own install box;
//   - iPhone and iPad: goes to the steps on the Settings page;
//   - already an app, or this browser can't install: shows nothing.
import Link from "next/link";
import { Download } from "lucide-react";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { isAppleTouch, runsAsApp } from "@/lib/utils/install";
import { useInstallPrompt } from "./ServiceWorker";

export default function InstallButton({ compact = false }) {
  const isBrowser = useIsBrowser();
  const { canInstall, install } = useInstallPrompt();
  if (!isBrowser || runsAsApp()) return null;

  const className = compact
    ? "flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-indigo-600 dark:text-indigo-400"
    : "flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800";
  const content = (
    <>
      <Download size={18} />
      {compact ? "Install" : "Install Orbit"}
    </>
  );

  if (canInstall) return <button type="button" onClick={install} className={className}>{content}</button>;
  if (isAppleTouch()) return <Link href="/settings#install" className={className}>{content}</Link>;
  return null;
}
