"use client";
// "Install Orbit" on the Settings page: puts Orbit on your home screen or desktop
// as its own app, with its icon, opening full screen without the browser bar.
//
// Browsers do this differently:
//   - Chrome, Edge, Android: we get a signal and can show our own Install button;
//   - iPhone and iPad (Safari): no button is possible, so we explain the steps;
//   - already running as an app: nothing to install, so the card is hidden.
import { useEffect, useState } from "react";
import { Check, Download, Share } from "lucide-react";
import { useInstallPrompt } from "./ServiceWorker";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { isAppleTouch, runsAsApp } from "@/lib/utils/install";

export default function InstallCard() {
  const isBrowser = useIsBrowser();
  const { canInstall, install } = useInstallPrompt();
  const [justInstalled, setJustInstalled] = useState(false);

  // The iPhone Install button links to /settings#install. This card loads after the
  // page has opened, too late for the browser's own jump, so it scrolls itself into view.
  useEffect(() => {
    if (window.location.hash === "#install") document.getElementById("install")?.scrollIntoView();
  }, [isBrowser]);

  // Only the browser knows whether Orbit is installed.
  if (!isBrowser || (runsAsApp() && !justInstalled)) return null;

  if (justInstalled) {
    return (
      <Card>
        <p className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          <Check size={16} className="text-emerald-600" />
          Installed. Open Orbit from your home screen or app list.
        </p>
      </Card>
    );
  }

  if (canInstall) {
    return (
      <Card>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Add Orbit to your home screen or desktop, with its own icon and window.</p>
        <button
          onClick={async () => setJustInstalled(await install())}
          className="flex w-fit items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Download size={16} /> Install Orbit
        </button>
      </Card>
    );
  }

  if (isAppleTouch()) {
    return (
      <Card>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
          <li>
            Open Orbit in Safari and tap Share <Share size={14} className="inline align-text-top" aria-label="(the square with an arrow)" />.
          </li>
          <li>Choose “Add to Home Screen”, then “Add”.</li>
        </ol>
      </Card>
    );
  }

  return (
    <Card>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Open your browser’s menu and choose “Install Orbit”, “Install app” or “Add to Home screen”. If you don’t see it, this browser
        can’t install apps; try Chrome or Edge. On a phone, Orbit can be installed once it’s online with an https:// address.
      </p>
    </Card>
  );
}

function Card({ children }) {
  return (
    <section id="install" className="scroll-mt-6 flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-medium">Install Orbit</h2>
      {children}
    </section>
  );
}
