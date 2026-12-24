"use client";
// The "Notifications on this device" card, on the Reminders, Calendar, Habits, Tasks, Today and Settings pages.
// All but Settings pass onlyWhenOff: there it only warns that reminders can't reach
// this device, and goes away once notifications are on. The sound, Test and Turn off are always in Settings.
//
// Turning notifications on takes four steps, all in the browser except the last:
//   1. register the service worker (public/sw.js), the script that shows notifications;
//   2. ask your permission (the browser's own "Allow notifications?" pop-up);
//   3. subscribe at the browser's push service, which hands back an "address";
//   4. send that address to our server, which stores it (savePushSubscription).
import { useEffect, useState } from "react";
import Link from "next/link";
import { BellOff, BellRing, Send } from "lucide-react";
import AlertSettings from "./AlertSettings";
import PushLog from "./PushLog";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/app/actions/reminders";
import { isAppleTouch, runsAsApp } from "@/lib/utils/install";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export default function PushToggle({ onlyWhenOff = false }) {
  // "checking" | "install" | "unsupported" | "blocked" | "off" | "on"
  const [status, setStatus] = useState("checking");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  // On load: is this browser able to do push, and is it already subscribed?
  useEffect(() => {
    (async () => {
      // iPhones and iPads only allow notifications once Orbit is on the Home Screen.
      if (isAppleTouch() && !runsAsApp()) {
        setStatus("install");
        return;
      }
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !PUBLIC_KEY) {
        setStatus("unsupported");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const sub = await registration.pushManager.getSubscription();
      if (sub) {
        // Tell the server again, in case it forgot (or a different user logged in here).
        await savePushSubscription(sub.toJSON());
        setStatus("on");
      } else {
        setStatus(Notification.permission === "denied" ? "blocked" : "off");
      }
    })().catch(() => setStatus("unsupported"));
  }, []);

  async function turnOn() {
    setBusy(true);
    setNote("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus(permission === "denied" ? "blocked" : "off");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true, // a promise to the browser: every push shows a notification
        applicationServerKey: base64ToBytes(PUBLIC_KEY), // only our server can push to this address
      });
      const result = await savePushSubscription(sub.toJSON());
      if (result.error) throw new Error(result.error);
      setStatus("on");
    } catch (err) {
      setNote(`Couldn't turn notifications on: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setNote("");
    const registration = await navigator.serviceWorker.ready;
    const sub = await registration.pushManager.getSubscription();
    if (sub) {
      await removePushSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setStatus("off");
    setBusy(false);
  }

  async function test() {
    setBusy(true);
    const { delivered } = await sendTestPush();
    setNote(delivered ? "Test sent. It should pop up in a moment." : "No device got it. Try turning notifications off and on.");
    setBusy(false);
  }

  // Also hidden while checking, so it doesn't flash up when notifications are already on.
  if (onlyWhenOff && (status === "on" || status === "checking")) return null;

  return (
    <section
      className={`flex flex-col gap-3 rounded-xl border p-4 ${
        onlyWhenOff ? "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10" : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <div className="flex items-center gap-3">
        {status === "on" ? (
          <BellRing size={20} className="shrink-0 text-indigo-600" />
        ) : (
          <BellOff size={20} className="shrink-0 text-zinc-400" />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{onlyWhenOff ? "Notifications can't reach this device yet" : "Notifications on this device"}</p>
          <p className={`text-xs ${onlyWhenOff ? "text-zinc-700 dark:text-zinc-300" : "text-zinc-500"}`}>{STATUS_TEXT[status]}</p>
        </div>
        {status === "install" && onlyWhenOff && (
          <Link href="/settings#install" className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
            Show me how
          </Link>
        )}
        {status === "off" && (
          <button onClick={turnOn} disabled={busy} className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            Turn on
          </button>
        )}
        {status === "on" && (
          <>
            <button onClick={test} disabled={busy} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 disabled:opacity-60 dark:hover:bg-zinc-800">
              <Send size={14} /> Test
            </button>
            <button onClick={turnOff} disabled={busy} className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-500 hover:bg-zinc-100 disabled:opacity-60 dark:hover:bg-zinc-800">
              Turn off
            </button>
          </>
        )}
      </div>
      {note && <p className="text-xs text-zinc-500">{note}</p>}
      {status === "on" && <AlertSettings />}
      {status === "on" && <PushLog />}
    </section>
  );
}

const STATUS_TEXT = {
  checking: "Checking…",
  install: "On an iPhone or iPad, first add Orbit to your Home Screen. Then open it from there and turn notifications on.",
  unsupported: "This browser can't receive push notifications.",
  blocked: "Blocked. Allow notifications for this site in your browser's settings, then reload.",
  off: "Off. Turn on to hear about reminders, events, habits and tasks even when Orbit isn't open.",
  on: "On. Reminders, events, habits and tasks will pop up here, even when Orbit is closed.",
};

// The public key is written in "URL-safe base64" text; the Push API wants raw bytes.
function base64ToBytes(base64) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}
