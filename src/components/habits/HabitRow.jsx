"use client";
// One habit: its name, streak, buttons, and the last 7 days.
// Only today can be ticked. The other days just show what you did.
import { useState } from "react";
import { Archive, Bell, Check, Flame, Pencil, Trash2 } from "lucide-react";
import RemindTimeField from "@/components/RemindTimeField";
import { addDays } from "@/lib/utils/dates";
import { bestStreak, currentStreak } from "@/lib/utils/streaks";

const ICON_BUTTON = "rounded-md p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800";

export default function HabitRow({ habit, today, onChange, onDelete }) {
  const [editing, setEditing] = useState(false);
  const streak = currentStreak(habit.completions, today);
  const best = bestStreak(habit.completions);
  const week = [-6, -5, -4, -3, -2, -1, 0].map((n) => addDays(today, n));

  function save(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const changes = {};
    const name = form.get("name").trim();
    const remindTime = form.get("remindTime") || null; // empty = no notification
    if (name && name !== habit.name) changes.name = name;
    if (remindTime !== habit.remindTime) changes.remindTime = remindTime;
    if (Object.keys(changes).length > 0) onChange(changes);
    setEditing(false);
  }

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center gap-1">
        {editing ? (
          <form onSubmit={save} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <input
              name="name"
              autoFocus
              required
              maxLength={100}
              defaultValue={habit.name}
              aria-label="Habit name"
              className="min-w-40 flex-1 rounded-lg border border-zinc-200 bg-transparent px-2 py-1 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700"
            />
            <RemindTimeField defaultValue={habit.remindTime} />
            <button type="submit" className="rounded-lg bg-indigo-600 px-3 py-1 text-sm font-medium text-white hover:bg-indigo-700">
              Save
            </button>
          </form>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{habit.name}</p>
              {habit.remindTime && (
                <p className="flex items-center gap-1 text-xs text-zinc-500">
                  <Bell size={12} aria-hidden /> Every day at {habit.remindTime}
                </p>
              )}
            </div>
            <button onClick={() => setEditing(true)} aria-label={`Edit "${habit.name}"`} title="Edit name and notification" className={ICON_BUTTON}>
              <Pencil size={16} />
            </button>
            <button onClick={() => onChange({ archived: true })} aria-label={`Archive "${habit.name}"`} title="Archive: hide it, but keep its history" className={ICON_BUTTON}>
              <Archive size={16} />
            </button>
            <button onClick={onDelete} aria-label={`Delete "${habit.name}"`} title="Delete" className={`${ICON_BUTTON} hover:text-red-600`}>
              <Trash2 size={16} />
            </button>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex gap-1.5">
          {week.map((day) => {
            const done = habit.completions.includes(day);
            const date = dayLabel(day, { weekday: "long", day: "numeric", month: "long" });
            if (day === today) {
              return (
                <button
                  key={day}
                  onClick={() => onChange({ day, done: !done })}
                  aria-pressed={done}
                  aria-label={`${habit.name}, today, ${date}`}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">Today</span>
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                      done ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                    }`}
                  >
                    {done && <Check size={16} />}
                  </span>
                </button>
              );
            }
            return (
              <div key={day} role="img" aria-label={`${date}: ${done ? "done" : "not done"}`} className="flex flex-col items-center gap-1">
                <span className="text-xs text-zinc-500">{dayLabel(day, { weekday: "short" })}</span>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                    done ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300" : "bg-zinc-100 dark:bg-zinc-900"
                  }`}
                >
                  {done && <Check size={16} />}
                </span>
              </div>
            );
          })}
        </div>

        <p className="flex items-center gap-1 text-xs text-zinc-500">
          <Flame size={16} className={streak > 0 ? "text-orange-500" : "text-zinc-400"} />
          <span className="font-medium">{streak} {streak === 1 ? "day" : "days"}</span>
          {best > streak && <span>· best {best}</span>}
        </p>
      </div>
    </li>
  );
}

// "2026-12-20" -> "Sun". Read as UTC and shown as UTC, so the day can't shift.
function dayLabel(day, options) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
}
