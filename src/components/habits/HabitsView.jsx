"use client";
// The interactive part of the Habits page: add form, today's progress, the
// habits, and the archived ones.
// It waits for the browser before drawing, because which day is "today"
// depends on the user's time zone.
import { startTransition, useOptimistic, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { ArchiveRestore, Trash2 } from "lucide-react";
import AddHabitForm from "./AddHabitForm";
import HabitRow from "./HabitRow";
import PushToggle from "@/components/reminders/PushToggle";
import { changeHabit, removeHabit } from "@/app/actions/habits";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { dayString } from "@/lib/utils/dates";

export default function HabitsView({ habits }) {
  const isBrowser = useIsBrowser();
  if (!isBrowser) return <HabitsSkeleton />;
  return <Habits habits={habits} />;
}

function Habits({ habits }) {
  const [error, setError] = useState(null);
  // Every change shows at once, while the server action runs. If the action
  // fails, React drops the guess and shows the real data again.
  const [shown, applyChange] = useOptimistic(habits, applyToList);

  function run(id, changes, action) {
    setError(null);
    startTransition(async () => {
      applyChange({ id, changes });
      try {
        const result = await action();
        if (result.errors) setError(Object.values(result.errors).flat()[0]);
        else if (result.notFound) setError("That habit no longer exists.");
      } catch (err) {
        unstable_rethrow(err); // a redirect to /login also arrives as an "error"; let Next.js handle it
        setError("That didn't save. Check your connection and try again.");
      }
    });
  }

  function change(id, changes) {
    // The page was left open past midnight: "today" on screen is really yesterday.
    // Showing the message also redraws the page with the right day.
    if (changes.day && changes.day !== dayString()) {
      setError("It's a new day! The page now shows today, so tick it again.");
      return;
    }
    run(id, changes, () => changeHabit(id, changes));
  }

  function remove(habit) {
    if (window.confirm(`Delete "${habit.name}" and its whole history? This can't be undone.`)) {
      run(habit.id, null, () => removeHabit(habit.id));
    }
  }

  const today = dayString();
  const active = shown.filter((h) => !h.archived);
  const archived = shown.filter((h) => h.archived);
  const doneToday = active.filter((h) => h.completions.includes(today)).length;

  return (
    <div className="flex flex-col gap-4">
      <AddHabitForm />
      {active.some((h) => h.remindTime) && <PushToggle onlyWhenOff />}
      {error && <p role="alert" className="px-2 text-sm text-red-600">{error}</p>}

      {active.length === 0 ? (
        <p className="py-10 text-center text-sm text-zinc-500">No habits yet. Add something you want to do every day.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm text-zinc-500">
              {doneToday === active.length ? "All done for today 🎉" : `${doneToday} of ${active.length} done today`}
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${(doneToday / active.length) * 100}%` }}
              />
            </div>
          </div>
          <ul className="flex flex-col gap-2">
            {active.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                today={today}
                onChange={(changes) => change(habit.id, changes)}
                onDelete={() => remove(habit)}
              />
            ))}
          </ul>
        </>
      )}

      {archived.length > 0 && (
        // <details> is the browser's own open/close section, so it needs no state.
        <details className="text-sm">
          <summary className="cursor-pointer text-zinc-500">Archived ({archived.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {archived.map((habit) => (
              <li key={habit.id} className="flex items-center gap-2 rounded-xl border border-zinc-200 px-4 py-2 text-zinc-500 dark:border-zinc-800">
                <span className="min-w-0 flex-1 truncate">{habit.name}</span>
                <button
                  onClick={() => change(habit.id, { archived: false })}
                  aria-label={`Bring back "${habit.name}"`}
                  title="Bring back"
                  className="rounded-md p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <ArchiveRestore size={16} />
                </button>
                <button
                  onClick={() => remove(habit)}
                  aria-label={`Delete "${habit.name}"`}
                  title="Delete"
                  className="rounded-md p-1 hover:bg-zinc-100 hover:text-red-600 dark:hover:bg-zinc-800"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

// The guess useOptimistic shows: the list with one habit changed (changes = null means deleted).
function applyToList(habits, { id, changes }) {
  if (!changes) return habits.filter((h) => h.id !== id);
  const { day, done, ...fields } = changes;
  return habits.map((h) => {
    if (h.id !== id) return h;
    const otherDays = h.completions.filter((d) => d !== day);
    return { ...h, ...fields, completions: done ? [...otherDays, day] : otherDays };
  });
}

export function HabitsSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4">
      <div className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-28 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      ))}
    </div>
  );
}
