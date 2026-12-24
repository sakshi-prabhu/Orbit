"use client";
// Four small jobs for every page, done once the page has loaded in the browser:
//
// 1. Register the service worker (public/sw.js). That's what makes Orbit
//    installable as an app, shows the offline page, and shows notifications.
//    Registering again on every page is fine: the browser keeps just one.
//
// 2. Keep the browser's "this site can be installed" signal (Chrome, Edge and
//    Android send `beforeinstallprompt`; Safari doesn't). It usually arrives once,
//    soon after the first page loads, so it's kept here for the Install buttons
//    (InstallButton and InstallCard, see useInstallPrompt below), whichever page you're on.
//
// 3. Play Orbit's sound when a reminder arrives (src/lib/utils/reminder-alert.js).
//
// 4. Show the latest data when a reminder arrives or is stopped from its notification.
import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { listenForReminders } from "@/lib/utils/reminder-alert";

let installPrompt = null; // the saved signal, or null
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

export default function ServiceWorker() {
  const router = useRouter();
  useEffect(() => listenForReminders(), []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let timer;
    const refresh = ({ data }) => {
      if (data?.type !== "refresh") return;
      // The notification can arrive just before the server has finished its round.
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 2000);
    };
    navigator.serviceWorker.addEventListener("message", refresh);
    return () => {
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener("message", refresh);
    };
  }, [router]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
    const keep = (event) => {
      event.preventDefault(); // we show our own Install button instead of the browser's banner
      installPrompt = event;
      notify();
    };
    const installed = () => {
      installPrompt = null;
      notify();
    };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return null;
}

// For the Install button: { canInstall, install }.
// install() opens the browser's own "Install Orbit?" box and returns true if
// the user said yes. The signal can only be used once.
export function useInstallPrompt() {
  const prompt = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => installPrompt,
    () => null
  );

  async function install() {
    if (!installPrompt) return false;
    const event = installPrompt;
    installPrompt = null;
    notify();
    await event.prompt();
    const { outcome } = await event.userChoice;
    return outcome === "accepted";
  }

  return { canInstall: prompt !== null, install };
}
