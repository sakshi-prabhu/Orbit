"use client";
// Settings: the daily message about tasks (sent by src/lib/push/daily.js).
// It belongs to the account, so it's the same on all your devices.
import { useState } from "react";
import { changeTasksMessage } from "@/app/actions/account";

export default function TasksMessageCard({ saved }) {
  const [on, setOn] = useState(saved !== "off");
  const [time, setTime] = useState(saved === "off" ? "09:00" : saved);
  const [current, setCurrent] = useState(saved); // what the server has
  const [note, setNote] = useState(null);
  const [pending, setPending] = useState(false);
  const wanted = on ? time : "off";

  async function save(e) {
    e.preventDefault();
    setPending(true);
    setNote(null);
    const result = await changeTasksMessage(wanted).catch(() => ({ error: "Couldn't save. Please try again." }));
    setPending(false);
    if (result.error) return setNote(result);
    setCurrent(wanted);
    setNote({ ok: on ? `Saved. It comes at ${time} on days when something is due or overdue.` : "Saved. The daily message is off." });
  }

  return (
    <section id="tasks-message" className="flex scroll-mt-6 flex-col gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-medium">Daily tasks message</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        One notification with the tasks due that day and any overdue ones. Nothing is sent when there are none. Tasks with their own time also notify at that time, on or off here.
      </p>
      <form onSubmit={save} className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
          Send it every day at
        </label>
        <input
          type="time"
          required={on}
          disabled={!on}
          value={time}
          onChange={(e) => setTime(e.target.value)}
          aria-label="Time of the daily tasks message"
          className="min-w-24 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <button
          type="submit"
          disabled={pending || wanted === current}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          Save
        </button>
      </form>
      {note?.ok && wanted === current && <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{note.ok}</p>}
      {note?.error && <p role="alert" className="text-sm text-red-600">{note.error}</p>}
    </section>
  );
}
