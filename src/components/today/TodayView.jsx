"use client";
// The interactive part of the Today page.
//
// The server sends a little more than today (it doesn't know the time zone);
// pickToday() keeps what belongs to the user's own today. Like the Habits page,
// it waits for the browser before drawing, because "today" depends on its clock.
//
// Ticking a task or a habit shows at once (useOptimistic), while the same server
// actions as on the Tasks and Habits pages run.
import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { Bell, CalendarDays, Check, CheckSquare, Flame } from "lucide-react";
import Chat from "@/components/assistant/Chat";
import { COLOR_STYLES } from "@/components/calendar/colors";
import { describeTime } from "@/components/calendar/DayAgenda";
import UnansweredReminders from "@/components/reminders/UnansweredReminders";
import PushToggle from "@/components/reminders/PushToggle";
import { changeHabit } from "@/app/actions/habits";
import { setTaskDone } from "@/app/actions/tasks";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { dayString } from "@/lib/utils/dates";
import { pickToday } from "@/lib/utils/today";
import { currentStreak } from "@/lib/utils/streaks";

export default function TodayView({ name, today }) {
  const isBrowser = useIsBrowser();
  if (!isBrowser) return <TodaySkeleton />;
  return <Today name={name} data={today} />;
}

function Today({ name, data }) {
  const [error, setError] = useState(null);
  // A change is { kind: "task", id, done } or { kind: "habit", id, done, day }.
  const [shown, applyChange] = useOptimistic(data, (current, { kind, id, done, day }) =>
    kind === "task"
      ? { ...current, tasks: current.tasks.map((t) => (t.id === id ? { ...t, done, completedAt: done ? new Date().toISOString() : null } : t)) }
      : {
          ...current,
          habits: current.habits.map((h) =>
            h.id === id ? { ...h, completions: done ? [...h.completions, day] : h.completions.filter((d) => d !== day) } : h
          ),
        }
  );

  const day = dayString();
  const { tasks, events, reminders, habits } = pickToday(shown, day);

  function tick(change, action) {
    setError(null);
    startTransition(async () => {
      applyChange(change);
      try {
        const result = await action();
        if (result?.errors) setError(Object.values(result.errors).flat()[0]);
        else if (result?.notFound) setError("That no longer exists.");
      } catch (err) {
        unstable_rethrow(err); // a redirect to /login also arrives as an "error"; let Next.js handle it
        setError("That didn't save. Check your connection and try again.");
      }
    });
  }

  const toggleTask = (task) => tick({ kind: "task", id: task.id, done: !task.done }, () => setTaskDone(task.id, !task.done));

  function toggleHabit(habit) {
    // The page was left open past midnight: what's on screen is yesterday.
    if (day !== dayString()) return setError("It's a new day! Reload the page to see today.");
    const done = !habit.doneToday;
    tick({ kind: "habit", id: habit.id, done, day }, () => changeHabit(habit.id, { day, done }));
  }

  const habitsDone = habits.filter((h) => h.doneToday).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-zinc-500">{formatDay(day)}</p>
        <h1 className="text-2xl font-semibold">Today</h1>
      </div>

      <UnansweredReminders reminders={data.unanswered} />

      {/* The assistant, with its greeting. Cards it shows save through the same
          actions, so the lists below update when you press Add. */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
        <Chat name={name} today={shown} />
      </section>

      {/* A reminder is waiting, but this device can't be notified: say so. */}
      {shown.reminders.length > 0 && <PushToggle onlyWhenOff />}

      {error && <p role="alert" className="px-1 text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <Section icon={CheckSquare} title="Tasks" href="/tasks" empty="Nothing due today." count={tasks.filter((t) => !t.done).length}>
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-3 px-1 py-1.5">
              <input
                type="checkbox"
                checked={task.done}
                onChange={() => toggleTask(task)}
                aria-label={task.done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
                className="h-4 w-4 shrink-0 accent-indigo-600"
              />
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-sm ${task.done ? "text-zinc-400 line-through" : ""}`}>{task.title}</span>
                {!task.done && task.dueDate < day && <span className="text-xs text-red-600">Overdue · {shortDay(task.dueDate)}</span>}
              </span>
            </li>
          ))}
        </Section>

        <Section icon={CalendarDays} title="Calendar" href="/calendar" empty="No events today." count={events.length}>
          {events.map((event) => (
            <li key={event.id} className="flex items-start gap-3 px-1 py-1.5">
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${COLOR_STYLES[event.color].dot}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{event.title}</span>
                <span className="text-xs text-zinc-500">{describeTime(event, day)}</span>
              </span>
            </li>
          ))}
        </Section>

        <Section icon={Bell} title="Reminders" href="/reminders" empty="No more reminders today." count={reminders.length}>
          {reminders.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-1 py-1.5">
              <span className="w-12 shrink-0 text-xs font-medium tabular-nums text-zinc-500">{formatTime(r.remindAt)}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{r.message}</span>
            </li>
          ))}
        </Section>

        <Section
          icon={Flame}
          title="Habits"
          href="/habits"
          empty="No habits yet."
          count={habits.length - habitsDone}
          extra={
            habits.length > 0 && (
              <div className="flex flex-col gap-1.5 px-1 pb-1">
                <p className="text-xs text-zinc-500">
                  {habitsDone === habits.length ? "All done for today 🎉" : `${habitsDone} of ${habits.length} done`}
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                  <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${(habitsDone / habits.length) * 100}%` }} />
                </div>
              </div>
            )
          }
        >
          {habits.map((habit) => {
            const streak = currentStreak(habit.completions, day);
            return (
              <li key={habit.id} className="flex items-center gap-3 px-1 py-1.5">
                <button
                  onClick={() => toggleHabit(habit)}
                  aria-pressed={habit.doneToday}
                  aria-label={`${habit.name}, today`}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    habit.doneToday ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-500/10"
                  }`}
                >
                  {habit.doneToday && <Check size={14} />}
                </button>
                <span className="min-w-0 flex-1 truncate text-sm">{habit.name}</span>
                {streak > 0 && (
                  <span className="flex items-center gap-0.5 text-xs text-zinc-500" title={`${streak}-day streak`}>
                    <Flame size={12} className="text-orange-500" /> {streak}
                  </span>
                )}
              </li>
            );
          })}
        </Section>
      </div>
    </div>
  );
}

// One box: icon and title, a number badge, the list (or a short note when
// it's empty), and a link to the full page.
function Section({ icon: Icon, title, href, empty, count, extra, children }) {
  const items = [children].flat().filter(Boolean);
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center gap-2">
        <Icon size={16} className="text-indigo-600 dark:text-indigo-400" />
        <h2 className="flex-1 text-sm font-semibold">{title}</h2>
        {count > 0 && (
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">{count}</span>
        )}
      </div>
      {extra}
      {items.length === 0 ? <p className="px-1 py-2 text-sm text-zinc-500">{empty}</p> : <ul className="flex flex-col">{items}</ul>}
      <Link href={href} className="mt-auto px-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400">
        Open {title} →
      </Link>
    </section>
  );
}

// "2026-12-22" -> "Tuesday, 22 December". Read and shown as UTC, so the day can't shift.
function formatDay(day) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

// "2026-12-20" -> "20 Dec"
function shortDay(day) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

// An ISO time -> "18:00", in the user's own time zone.
const formatTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function TodaySkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6">
      <div className="h-12 w-48 rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-44 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-36 rounded-2xl bg-zinc-100 dark:bg-zinc-900" />
        ))}
      </div>
    </div>
  );
}
