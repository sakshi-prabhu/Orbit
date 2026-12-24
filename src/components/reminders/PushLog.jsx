"use client";
// "When notifications reached this device", in Settings: helps find out why a
// reminder wasn't noticed. Late = the phone held it back (battery saving);
// on time but unheard = the phone's sound or lock screen settings.
import { useEffect, useState } from "react";
import { loadPushLog } from "@/lib/utils/reminder-alert";

const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function PushLog() {
  const [log, setLog] = useState([]);

  useEffect(() => {
    const load = () => loadPushLog().then(setLog, () => {});
    load();
    // Read again when you come back to Orbit, and when a notification arrives.
    const onMessage = ({ data }) => data?.type === "refresh" && load();
    document.addEventListener("visibilitychange", load);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      document.removeEventListener("visibilitychange", load);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, []);

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-zinc-600 dark:text-zinc-400">When notifications reached this device</summary>
      {log.length === 0 ? (
        <p className="pt-2 text-xs text-zinc-500">None yet. Press Test, or wait for a reminder.</p>
      ) : (
        <ul className="flex flex-col gap-1 pt-2 text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
          {log.map(({ sentAt, receivedAt, orbitSound }) => {
            const late = sentAt ? Math.max(0, Math.round((receivedAt - sentAt) / 1000)) : 0;
            return (
              <li key={receivedAt}>
                Sent {sentAt ? clock(sentAt) : "?"} · arrived {clock(receivedAt)}{" "}
                <span className={late > 20 ? "font-medium text-red-600 dark:text-red-400" : ""}>({late > 20 ? `${late} s late` : "on time"})</span>
                {orbitSound && " · Orbit's sound"}
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}
