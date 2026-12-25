"use client";
// Reminders that are ringing now, or rang out without an answer ("Missed").
// At the top of Reminders, until you press Done or Snooze. (The greeting on Today
// links here when there are any.)
import { startTransition, useOptimistic, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { AlarmClock, Check } from "lucide-react";
import { answerReminder } from "@/app/actions/reminders";
import { describeWhen } from "@/lib/utils/dates";

export default function UnansweredReminders({ reminders }) {
  const [shown, hide] = useOptimistic(reminders, (current, id) => current.filter((r) => r.id !== id));
  const [error, setError] = useState(false);

  function answer(id, action) {
    setError(false);
    startTransition(async () => {
      hide(id);
      try {
        await answerReminder(id, action);
      } catch (err) {
        unstable_rethrow(err); // a redirect to /login also arrives as an "error"
        setError(true); // the reminder comes back on screen by itself
      }
    });
  }

  if (shown.length === 0) return null;
  return (
    <section aria-label="Reminders waiting for you" className="flex flex-col gap-2">
      {shown.map((r) => (
        <div key={r.id} role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-300 bg-red-50 p-4 dark:border-red-500/40 dark:bg-red-500/10">
          <AlarmClock size={20} className="shrink-0 text-red-600 dark:text-red-400" />
          <div className="min-w-40 flex-1">
            <p className="break-words text-sm font-medium">{r.message}</p>
            <p className="text-xs text-zinc-700 dark:text-zinc-300">
              {r.state === "missed" ? "Missed" : "Ringing"} · {describeWhen(r.remindAt)}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => answer(r.id, "snooze")} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-red-100 dark:hover:bg-red-500/20">
              Snooze 10 min
            </button>
            <button onClick={() => answer(r.id, "done")} className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700">
              <Check size={16} /> Done
            </button>
          </div>
        </div>
      ))}
      {error && <p className="px-1 text-sm text-red-600">That didn&apos;t save. Check your connection and try again.</p>}
    </section>
  );
}
