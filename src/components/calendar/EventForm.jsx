"use client";
// Pop-up form to add a new event or edit/delete an existing one.
//   <EventForm day="2026-12-11" />   -> new event on that day
//   <EventForm event={event} />      -> edit that event
import { useEffect, useState, useTransition } from "react";
import { Bell, Trash2, X } from "lucide-react";
import { COLOR_NAMES, COLOR_STYLES } from "./colors";
import { removeEvent, saveEvent } from "@/app/actions/events";
import { localDayOf } from "@/lib/utils/dates";
import { REMIND_OPTIONS } from "@/lib/utils/remind-options";

const INPUT =
  "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export default function EventForm({ event, day, onClose }) {
  const [values, setValues] = useState(() => startingValues(event, day));
  const [errors, setErrors] = useState({});
  const [pending, startTransition] = useTransition();

  // A notification the assistant set ("20 minutes before") that isn't in the list.
  const custom = event && !event.allDay && event.remindBefore;
  const choices =
    custom && !REMIND_OPTIONS.some((o) => o.minutes === custom)
      ? [...REMIND_OPTIONS, { minutes: custom, label: `${custom} minutes before` }]
      : REMIND_OPTIONS;

  // Escape closes the form.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function change(field, value) {
    setValues((v) => {
      const next = { ...v, [field]: value };
      // Moving the start past the end drags the end along with it.
      if (field === "startDay" && next.endDay < value) next.endDay = value;
      return next;
    });
  }

  function submit(e) {
    e.preventDefault();
    const v = values;
    // The browser turns local times into exact timestamps (it knows the user's
    // time zone, the server doesn't). All-day events just send the days.
    const payload = {
      id: event?.id,
      title: v.title,
      description: v.description,
      allDay: v.allDay,
      color: v.color,
      start: v.allDay ? v.startDay : toTimestamp(v.startDay, v.startTime),
      end: v.allDay ? v.endDay : toTimestamp(v.endDay, v.endTime),
      // The <select> gives text: "" = no notification, "15" = 15 minutes before.
      // An all-day event has no start time to count back from: it's a time that day
      // (9 am, unless the assistant set another) or nothing.
      remindBefore: v.remindBefore === "" ? null : v.allDay ? 0 : Number(v.remindBefore),
      remindAt: v.allDay && v.remindBefore !== "" ? toTimestamp(v.startDay, v.allDayTime) : null,
    };
    startTransition(async () => {
      const result = await saveEvent(payload);
      if (result.errors) setErrors(result.errors);
      else onClose();
    });
  }

  function remove() {
    startTransition(async () => {
      await removeEvent(event.id);
      onClose();
    });
  }

  const errorList = Object.values(errors).flat();

  return (
    // The dark backdrop: clicking it (but not the form itself) closes the form.
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-label={event ? "Edit event" : "New event"}
        className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-950 dark:ring-1 dark:ring-zinc-800"
      >
        <div className="flex items-center">
          <h2 className="flex-1 text-lg font-semibold">{event ? "Edit event" : "New event"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X size={18} />
          </button>
        </div>

        <input
          autoFocus
          required
          maxLength={200}
          placeholder="Title"
          aria-label="Title"
          value={values.title}
          onChange={(e) => change("title", e.target.value)}
          className={INPUT}
        />

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={values.allDay}
            onChange={(e) => change("allDay", e.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
          All day
        </label>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <span className="col-span-2 text-xs font-medium text-zinc-500">Starts</span>
          <input type="date" required aria-label="Start date" value={values.startDay} onChange={(e) => change("startDay", e.target.value)} className={INPUT} />
          {!values.allDay && (
            <input type="time" required aria-label="Start time" value={values.startTime} onChange={(e) => change("startTime", e.target.value)} className={INPUT} />
          )}
          <span className="col-span-2 text-xs font-medium text-zinc-500">Ends</span>
          <input type="date" required aria-label="End date" min={values.startDay} value={values.endDay} onChange={(e) => change("endDay", e.target.value)} className={INPUT} />
          {!values.allDay && (
            <input type="time" required aria-label="End time" value={values.endTime} onChange={(e) => change("endTime", e.target.value)} className={INPUT} />
          )}
        </div>

        <label className="flex items-center gap-2">
          <Bell size={16} className="shrink-0 text-zinc-500" />
          <span className="sr-only">Notification</span>
          <select
            value={values.allDay && values.remindBefore !== "" ? "0" : values.remindBefore}
            onChange={(e) => change("remindBefore", e.target.value)}
            className={INPUT}
          >
            <option value="">No notification</option>
            {values.allDay ? (
              <option value="0">Notify me at {values.allDayTime === "09:00" ? "9 am" : values.allDayTime} that day</option>
            ) : (
              choices.map((o) => (
                <option key={o.minutes} value={o.minutes}>
                  Notify me {o.label.toLowerCase()}
                </option>
              ))
            )}
          </select>
        </label>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-zinc-500">Colour</span>
          {COLOR_NAMES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => change("color", c)}
              aria-label={c}
              aria-pressed={values.color === c}
              className={`h-6 w-6 rounded-full ${COLOR_STYLES[c].dot} ${values.color === c ? "ring-2 ring-zinc-900 ring-offset-2 ring-offset-white dark:ring-zinc-100 dark:ring-offset-zinc-950" : ""}`}
            />
          ))}
        </div>

        <textarea
          rows={3}
          maxLength={5000}
          placeholder="Notes (optional)"
          aria-label="Notes"
          value={values.description}
          onChange={(e) => change("description", e.target.value)}
          className={INPUT}
        />

        {errorList.map((msg) => (
          <p key={msg} className="text-xs text-red-600">{msg}</p>
        ))}

        <div className="flex items-center gap-2">
          {event && (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60 dark:hover:bg-red-500/10"
            >
              <Trash2 size={16} /> Delete
            </button>
          )}
          <div className="flex-1" />
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

// What the form starts with: the event's current details, or sensible defaults.
function startingValues(event, day) {
  if (!event) {
    return { title: "", description: "", allDay: false, color: "blue", startDay: day, endDay: day, startTime: "09:00", endTime: "10:00", remindBefore: "0", allDayTime: "09:00" };
  }
  const start = new Date(event.start);
  const end = new Date(event.end);
  return {
    title: event.title,
    description: event.description,
    allDay: event.allDay,
    color: event.color,
    // All-day events are stored as UTC midnights, so read their days straight from the text.
    startDay: event.allDay ? event.start.slice(0, 10) : localDayOf(start),
    endDay: event.allDay ? event.end.slice(0, 10) : localDayOf(end),
    startTime: event.allDay ? "09:00" : hhmm(start),
    endTime: event.allDay ? "10:00" : hhmm(end),
    remindBefore: event.remindBefore == null ? "" : String(event.remindBefore),
    allDayTime: event.allDay && event.remindAt ? hhmm(new Date(event.remindAt)) : "09:00",
  };
}

const hhmm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

// "2026-12-11" + "09:30" (the user's local time) -> "2026-12-11T04:00:00.000Z" (exact moment, here for UTC+5:30).
const toTimestamp = (day, time) => new Date(`${day}T${time}`).toISOString();
