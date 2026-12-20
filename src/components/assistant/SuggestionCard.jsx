"use client";
// Something the assistant wants to add or tick off. Nothing is saved until you confirm it.
// The day and time can be corrected on the card first.
// Saving uses the same server actions as the normal pages, with the same checks.
import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Bell, CalendarDays, Check, CheckSquare, CircleCheck, Flame, StickyNote } from "lucide-react";
import { saveEvent } from "@/app/actions/events";
import { addHabit, changeHabit } from "@/app/actions/habits";
import { saveNote } from "@/app/actions/notes";
import { addReminder } from "@/app/actions/reminders";
import { addTask, setTaskDone } from "@/app/actions/tasks";
import { dayString } from "@/lib/utils/dates";

// The browser turns a local day and time into an exact moment (it knows the time zone).
const moment = (day, time) => new Date(`${day}T${time}`);

const KINDS = {
  task: {
    label: "Task",
    fields: [{ name: "dueDate", type: "date", label: "Due date" }],
    icon: CheckSquare,
    details: (s) => [s.dueDate ? `Due ${dayLabel(s.dueDate)}` : "No due date", s.priority && `${s.priority} priority`],
    save: (s) => {
      const form = new FormData();
      form.set("title", s.title);
      form.set("priority", s.priority ?? "medium");
      form.set("dueDate", s.dueDate ?? "");
      return addTask(undefined, form);
    },
  },
  event: {
    label: "Event",
    fields: [
      { name: "day", type: "date", label: "Day", required: true },
      { name: "startTime", type: "time", label: "Start time (empty = all day)" },
    ],
    icon: CalendarDays,
    details: (s) => [dayLabel(s.day), s.startTime ? `${s.startTime} to ${clock(eventEnd(s))}` : "All day"],
    save: (s) =>
      s.startTime
        ? saveEvent({ title: s.title, start: moment(s.day, s.startTime).toISOString(), end: eventEnd(s).toISOString() })
        : saveEvent({ title: s.title, allDay: true, start: s.day, end: s.day }),
  },
  reminder: {
    label: "Reminder",
    fields: [
      { name: "day", type: "date", label: "Day", required: true },
      { name: "time", type: "time", label: "Time", required: true },
    ],
    icon: Bell,
    details: (s) => [dayLabel(s.day), s.time],
    save: (s) => addReminder({ message: s.message, remindAt: moment(s.day, s.time).toISOString() }),
  },
  habit: {
    label: "Habit",
    fields: [],
    icon: Flame,
    details: () => ["Every day"],
    save: (s) => {
      const form = new FormData();
      form.set("name", s.name);
      return addHabit(undefined, form);
    },
  },
  done: {
    label: "Tick off",
    button: "Mark as done",
    confirmed: "Done",
    declined: "Not changed",
    fields: [],
    icon: CircleCheck,
    details: (s) => [s.what === "habit" ? "Habit, for today" : "Task"],
    save: (s) => (s.what === "habit" ? changeHabit(s.id, { day: dayString(), done: true }) : setTaskDone(s.id, true)),
  },
  note: {
    label: "Note",
    fields: [],
    icon: StickyNote,
    details: (s) => [s.content],
    save: (s) => saveNote({ title: s.title, content: s.content }),
  },
};

export default function SuggestionCard({ suggestion, onChange }) {
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();
  const { label, icon: Icon, fields, details, save, button = "Add", confirmed = "Added", declined = "Not added" } = KINDS[suggestion.kind];
  const isNew = suggestion.status === "new";
  const incomplete = fields.some((f) => f.required && !suggestion[f.name]);

  function edit(name, value) {
    // Moving the start drops the old end time, so the event gets the usual one hour.
    onChange({ [name]: value, ...(name === "startTime" && { endTime: undefined }) });
  }

  function add() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await save(suggestion);
        if (result.errors) setError(Object.values(result.errors).flat()[0]);
        else if (result.notFound) setError("That no longer exists.");
        else onChange({ status: "added" });
      } catch (err) {
        unstable_rethrow(err); // a redirect to /login also arrives as an "error"; let Next.js handle it
        setError("That didn't save. Please try again.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-start gap-3">
        <Icon size={18} className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-label={label} />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-medium">{suggestion.title || suggestion.message || suggestion.name || "Untitled"}</p>
          <p className="line-clamp-6 whitespace-pre-line break-words text-xs text-zinc-500">
            {label}
            {!incomplete && ` · ${details(suggestion).filter(Boolean).join(" · ")}`}
          </p>
        </div>
      </div>
      {isNew && fields.length > 0 && (
        <div className="flex flex-wrap gap-2 pl-7">
          {fields.map((f) => (
            <input
              key={f.name}
              type={f.type}
              aria-label={f.label}
              title={f.label}
              value={suggestion[f.name] ?? ""}
              onChange={(e) => edit(f.name, e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-sm text-zinc-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      <div className="flex justify-end gap-2 text-sm font-medium">
        {suggestion.status === "added" && (
          <p className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><Check size={16} /> {confirmed}</p>
        )}
        {suggestion.status === "dismissed" && <p className="text-zinc-500">{declined}</p>}
        {isNew && (
          <>
            <button onClick={() => onChange({ status: "dismissed" })} disabled={pending} className="rounded-lg px-3 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800">
              No thanks
            </button>
            <button onClick={add} disabled={pending || incomplete} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700 disabled:opacity-60">
              {pending ? "Saving…" : button}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// Events without an end time last one hour, like in the calendar form.
function eventEnd(s) {
  return s.endTime ? moment(s.day, s.endTime) : new Date(moment(s.day, s.startTime).getTime() + 60 * 60 * 1000);
}

const clock = (date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

// "2026-12-25" -> "Fri 25 Dec 2026"
const dayLabel = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace(",", "");
