"use client";
// Something the assistant wants to add, tick off, change or delete. Nothing happens until you confirm it.
// The day and time can be corrected on the card first.
// Saving uses the same server actions as the normal pages, with the same checks.
import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Bell, CalendarDays, Check, CheckSquare, CircleCheck, Flame, Pencil, StickyNote, Trash2, Undo2 } from "lucide-react";
import { changeEvent, removeEvent, saveEvent } from "@/app/actions/events";
import { addHabit, changeHabit, removeHabit } from "@/app/actions/habits";
import { addToNote, removeNote, saveNote } from "@/app/actions/notes";
import { addReminder, editReminder, removeReminder } from "@/app/actions/reminders";
import { addTask, editTask, removeTask, setTaskDone } from "@/app/actions/tasks";
import { dayForTime } from "@/components/tasks/task-form";
import { dayString, morningOf } from "@/lib/utils/dates";

// The browser turns a local day and time into an exact moment (it knows the time zone).
const moment = (day, time) => new Date(`${day}T${time}`);

const KINDS = {
  task: {
    label: "Task",
    fields: [
      { name: "dueDate", type: "date", label: "Due date" },
      { name: "time", type: "time", label: "Notify at (empty = no notification)" },
    ],
    icon: CheckSquare,
    details: (s) => [s.dueDate ? `Due ${dayLabel(s.dueDate)}` : "No due date", notifyLabel(s.time), s.priority && `${s.priority} priority`],
    save: (s) => {
      const form = new FormData();
      form.set("title", s.title);
      form.set("priority", s.priority ?? "medium");
      form.set("dueDate", s.dueDate || (s.time ? dayForTime(s.time) : ""));
      form.set("remindTime", s.time ?? "");
      return addTask(undefined, form);
    },
  },
  event: {
    label: "Event",
    // The notification time is only there if the user asked for one.
    fields: (s) => [
      { name: "day", type: "date", label: "Day", required: true },
      { name: "startTime", type: "time", label: "Start time (empty = all day)" },
      ...(s.notifyTime === undefined ? [] : [{ name: "notifyTime", type: "time", label: "Notify at (empty = the usual time)" }]),
    ],
    icon: CalendarDays,
    details: (s) => [dayLabel(s.day), s.startTime ? `${s.startTime} to ${clock(eventEnd(s))}` : "All day", notifyLabel(s.notifyTime)],
    save: (s) => {
      if (!s.startTime) {
        const remindAt = s.notifyTime ? moment(s.day, s.notifyTime).toISOString() : morningOf(s.day);
        return saveEvent({ title: s.title, allDay: true, start: s.day, end: s.day, remindAt });
      }
      const start = moment(s.day, s.startTime);
      const remindBefore = s.notifyTime ? (start - moment(s.day, s.notifyTime)) / 60_000 : 0;
      if (remindBefore < 0) return { errors: { notifyTime: ["Pick a notification time before the event starts."] } };
      return saveEvent({ title: s.title, start: start.toISOString(), end: eventEnd(s).toISOString(), remindBefore });
    },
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
    fields: [{ name: "time", type: "time", label: "Notify at (empty = no notification)" }],
    icon: Flame,
    details: (s) => ["Every day", notifyLabel(s.time)],
    save: (s) => {
      const form = new FormData();
      form.set("name", s.name);
      form.set("remindTime", s.time ?? "");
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
  undone: {
    label: "Untick",
    button: "Untick",
    confirmed: "Unticked",
    declined: "Not changed",
    fields: [],
    icon: Undo2,
    details: (s) => [s.what === "habit" ? "Habit, for today" : "Task"],
    save: (s) => (s.what === "habit" ? changeHabit(s.id, { day: dayString(), done: false }) : setTaskDone(s.id, false)),
  },
  edit: {
    label: "Change",
    button: "Save change",
    confirmed: "Changed",
    declined: "Not changed",
    heading: (s) => s.name,
    fields: (s) => EDIT_FIELDS[s.what] ?? [],
    icon: Pencil,
    details: (s) => [
      ITEM_LABELS[s.what],
      s.title && `Rename to "${s.title}"`,
      s.what === "task" && (s.day ?? "") !== (s.from?.day ?? "") && (s.day ? `Due ${dayLabel(s.day)}` : "No due date"),
      (s.what === "task" || s.what === "habit") && newTime(s) && (notifyLabel(s.time) || "No notification"),
      s.what === "task" && s.priority !== s.from?.priority && `${s.priority} priority`,
      moved(s) && `Move to ${dayLabel(s.day)}${s.time ? `, ${s.time}` : s.what === "event" ? ", all day" : ""}`,
      s.addText && `Add: ${s.addText}`,
    ],
    save: saveEdit,
  },
  delete: {
    label: "Delete",
    button: "Delete",
    confirmed: "Deleted",
    declined: "Kept",
    danger: true,
    heading: (s) => s.name,
    fields: [],
    icon: Trash2,
    details: (s) => [ITEM_LABELS[s.what], s.day && dayLabel(s.day), s.time],
    save: (s) => ({ task: removeTask, event: removeEvent, reminder: removeReminder, note: removeNote, habit: removeHabit })[s.what](s.id),
  },
};

const ITEM_LABELS = { task: "Task", event: "Event", reminder: "Reminder", note: "Note", habit: "Habit" };

// What can be corrected on a "change" card before saving.
const EDIT_FIELDS = {
  task: [
    { name: "day", type: "date", label: "Due date (empty = none)" },
    { name: "time", type: "time", label: "Notify at (empty = no notification)" },
  ],
  habit: [{ name: "time", type: "time", label: "Notify at (empty = no notification)" }],
  event: [
    { name: "day", type: "date", label: "Day", required: true },
    { name: "time", type: "time", label: "Start time (empty = all day)" },
  ],
  reminder: [
    { name: "day", type: "date", label: "Day", required: true },
    { name: "time", type: "time", label: "Time", required: true },
  ],
};

const notifyLabel = (time) => time && `Notify at ${time}`;
const newTime = (s) => (s.time ?? "") !== (s.from?.time ?? "");

// Has an event or reminder moved to another day or time?
const moved = (s) => (s.what === "event" || s.what === "reminder") && ((s.day ?? "") !== (s.from?.day ?? "") || (s.time ?? "") !== (s.from?.time ?? ""));

// Saves a "change" card. Only what really changed is sent, so an overdue task or
// a past event can still be renamed without the old day being checked again.
async function saveEdit(s) {
  const changes = {};
  if (s.what === "task") {
    if (s.title) changes.title = s.title;
    if (s.priority && s.priority !== s.from?.priority) changes.priority = s.priority;
    if (newTime(s)) changes.remindTime = s.time ?? "";
    // A new time needs a day; without a day there's no notification.
    const day = s.day || (newTime(s) && s.time ? dayForTime(s.time) : "");
    if (day !== (s.from?.day ?? "")) changes.dueDate = day;
    if (changes.dueDate === "" && s.time) changes.remindTime = "";
    return isEmpty(changes) ?? editTask(s.id, changes);
  }
  if (s.what === "event") {
    if (s.title) changes.title = s.title;
    if (moved(s)) Object.assign(changes, s.time ? { start: moment(s.day, s.time).toISOString(), allDay: false } : { start: s.day, allDay: true, remindAt: morningOf(s.day) });
    return isEmpty(changes) ?? changeEvent(s.id, changes);
  }
  if (s.what === "reminder") {
    if (s.title) changes.message = s.title;
    if (moved(s)) changes.remindAt = moment(s.day, s.time).toISOString();
    return isEmpty(changes) ?? editReminder(s.id, changes);
  }
  if (s.what === "note") {
    if (s.title) {
      const renamed = await saveNote({ id: s.id, title: s.title });
      if (!renamed.ok) return renamed;
    }
    return s.addText ? addToNote(s.id, s.addText) : { ok: true };
  }
  if (s.title) changes.name = s.title;
  if (newTime(s)) changes.remindTime = s.time ?? "";
  return isEmpty(changes) ?? changeHabit(s.id, changes);
}

const isEmpty = (changes) => (Object.keys(changes).length === 0 ? { errors: { changes: ["There's nothing to change."] } } : null);

export default function SuggestionCard({ suggestion, onChange }) {
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();
  const kind = KINDS[suggestion.kind];
  const { label, icon: Icon, details, save, heading, danger, button = "Add", confirmed = "Added", declined = "Not added" } = kind;
  const fields = typeof kind.fields === "function" ? kind.fields(suggestion) : kind.fields;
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
          <p className="break-words text-sm font-medium">{heading?.(suggestion) || suggestion.title || suggestion.message || suggestion.name || "Untitled"}</p>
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
            <button
              onClick={add}
              disabled={pending || incomplete}
              className={`rounded-lg px-3 py-1.5 text-white disabled:opacity-60 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-indigo-600 hover:bg-indigo-700"}`}
            >
              {pending ? (danger ? "Deleting…" : "Saving…") : button}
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
