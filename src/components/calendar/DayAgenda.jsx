"use client";
// The selected day, in full: its events (click one to edit) and the tasks due that day.
import Link from "next/link";
import { Bell, CheckSquare, Plus, Square } from "lucide-react";
import { COLOR_STYLES } from "./colors";
import { formatTime } from "./MonthGrid";

export default function DayAgenda({ day, items, onAddEvent, onOpenEvent }) {
  const { events, tasks } = items;

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800 lg:self-start">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-semibold">{formatDay(day)}</h2>
        <button
          onClick={onAddEvent}
          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={16} /> Event
        </button>
      </div>

      {events.length === 0 && tasks.length === 0 && (
        <p className="py-4 text-center text-sm text-zinc-500">Nothing planned.</p>
      )}

      {events.length > 0 && (
        <ul className="flex flex-col gap-2">
          {events.map((event) => (
            <li key={event.id}>
              <button
                onClick={() => onOpenEvent(event)}
                className="flex w-full items-start gap-3 rounded-lg p-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${COLOR_STYLES[event.color].dot}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{event.title}</span>
                  <span className="flex items-center gap-1 text-xs text-zinc-500">
                    {describeTime(event, day)}
                    {event.remindBefore != null && <Bell size={12} aria-label="Has a notification" />}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {tasks.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium uppercase tracking-wide text-zinc-500">Tasks due</h3>
          <ul className="flex flex-col gap-1">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-2 px-2 text-sm">
                {task.done ? (
                  <CheckSquare size={16} className="shrink-0 text-indigo-600" />
                ) : (
                  <Square size={16} className="shrink-0 text-zinc-400" />
                )}
                <span className={`truncate ${task.done ? "text-zinc-400 line-through" : ""}`}>{task.title}</span>
              </li>
            ))}
          </ul>
          <Link href="/tasks" className="px-2 text-xs text-indigo-600 hover:underline dark:text-indigo-400">
            Open Tasks →
          </Link>
        </div>
      )}
    </section>
  );
}

// "2026-12-11" -> "Friday, 11 December"
function formatDay(day) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

// "All day", "09:00 – 10:00", or for events spanning days e.g. "From 22:00" / "Until 02:00".
export function describeTime(event, day) {
  if (event.allDay) return "All day";
  const startDay = new Date(event.start).toDateString() === new Date(`${day}T12:00`).toDateString();
  const endDay = new Date(event.end).toDateString() === new Date(`${day}T12:00`).toDateString();
  if (startDay && endDay) return `${formatTime(event.start)} – ${formatTime(event.end)}`;
  if (startDay) return `From ${formatTime(event.start)}`;
  if (endDay) return `Until ${formatTime(event.end)}`;
  return "All day";
}
