"use client";
// The interactive part of the Reminders page: notifications card, add form, list.
// Like the calendar, it waits for the browser before drawing, because the times
// ("Today, 18:00") depend on the user's time zone.
import { startTransition, useOptimistic, useState } from "react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import PushToggle from "./PushToggle";
import { addReminder, removeReminder } from "@/app/actions/reminders";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { dayString, localDayOf } from "@/lib/utils/dates";

const INPUT =
  "rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export default function RemindersView({ reminders }) {
  const isBrowser = useIsBrowser();
  if (!isBrowser) return <RemindersSkeleton />;
  return <Reminders reminders={reminders} />;
}

function Reminders({ reminders }) {
  // Deleting feels instant: the row goes at once, while the server action runs.
  const [shown, removeShown] = useOptimistic(reminders, (current, id) => current.filter((r) => r.id !== id));

  function remove(id) {
    startTransition(async () => {
      removeShown(id);
      await removeReminder(id);
    });
  }

  const upcoming = shown.filter((r) => !r.sent);
  const sent = shown.filter((r) => r.sent);

  return (
    <div className="flex flex-col gap-6">
      <PushToggle />
      <AddReminderForm />

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-500">Upcoming</h2>
        {upcoming.length === 0 ? (
          <p className="py-4 text-center text-sm text-zinc-500">No reminders set.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {upcoming.map((r) => (
              <ReminderRow key={r.id} reminder={r} onDelete={() => remove(r.id)} />
            ))}
          </ul>
        )}
      </section>

      {sent.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-500">Sent (kept for 7 days)</h2>
          <ul className="flex flex-col gap-2 opacity-60">
            {sent.map((r) => (
              <ReminderRow key={r.id} reminder={r} onDelete={() => remove(r.id)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// Message + date + time. The browser turns the local date and time into an
// exact timestamp before sending (it knows the time zone, the server doesn't).
function AddReminderForm() {
  const [values, setValues] = useState(defaultValues);
  const [errors, setErrors] = useState([]);
  const [pending, setPending] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setPending(true);
    const result = await addReminder({
      message: values.message,
      remindAt: new Date(`${values.day}T${values.time}`).toISOString(),
    });
    setPending(false);
    if (result.errors) {
      setErrors(Object.values(result.errors).flat());
    } else {
      setErrors([]);
      setValues(defaultValues());
    }
  }

  const change = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-white p-2 focus-within:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950">
        <input
          required
          maxLength={300}
          placeholder="Remind me to…"
          aria-label="Reminder message"
          value={values.message}
          onChange={change("message")}
          className="min-w-40 flex-1 bg-transparent px-2 py-1.5 text-sm outline-none"
        />
        <input type="date" required aria-label="Date" min={dayString()} value={values.day} onChange={change("day")} className={INPUT} />
        <input type="time" required aria-label="Time" value={values.time} onChange={change("time")} className={INPUT} />
        <button
          type="submit"
          disabled={pending}
          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Plus size={16} /> Add
        </button>
      </div>
      {errors.map((msg) => (
        <p key={msg} className="px-2 text-xs text-red-600">{msg}</p>
      ))}
    </form>
  );
}

// Starts at the next full hour: at 14:20 that's today 15:00; at 23:40, tomorrow 00:00.
function defaultValues() {
  const next = new Date();
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return { message: "", day: localDayOf(next), time: `${String(next.getHours()).padStart(2, "0")}:00` };
}

function ReminderRow({ reminder, onDelete }) {
  return (
    <li className="group flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{reminder.message}</p>
        <p className="flex items-center gap-1 text-xs text-zinc-500">
          {reminder.eventId && <CalendarDays size={12} aria-label="From a calendar event" />}
          {describeWhen(reminder.remindAt)}
        </p>
      </div>
      <button
        onClick={onDelete}
        aria-label={`Delete reminder "${reminder.message}"`}
        className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 dark:hover:bg-zinc-800"
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

// "Today, 18:00" / "Tomorrow, 09:00" / "Mon 15 Dec, 09:00", in the user's own time zone.
function describeWhen(iso) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const day = localDayOf(date);
  if (day === dayString()) return `Today, ${time}`;
  if (day === dayString(1)) return `Tomorrow, ${time}`;
  if (day === dayString(-1)) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

export function RemindersSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4">
      <div className="h-16 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      {[1, 2].map((i) => (
        <div key={i} className="h-14 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      ))}
    </div>
  );
}
