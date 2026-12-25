"use client";
// The "add a task" bar at the top of the Tasks page.
// After a successful submit React clears the form by itself.
import { useActionState, useState } from "react";
import { Plus, StickyNote } from "lucide-react";
import RemindTimeField from "@/components/RemindTimeField";
import { addTask } from "@/app/actions/tasks";
import { dayString } from "@/lib/utils/dates";
import { dayForTime, NOTES_MAX } from "./task-form";

export default function AddTaskForm() {
  const [withNotes, setWithNotes] = useState(false);
  const [state, action, pending] = useActionState(async (prev, form) => {
    if (form.get("remindTime") && !form.get("dueDate")) form.set("dueDate", dayForTime(form.get("remindTime")));
    const result = await addTask(prev, form);
    if (result.ok) setWithNotes(false);
    return result;
  }, undefined);

  return (
    <form action={action} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-white p-2 focus-within:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950">
        <input
          name="title"
          placeholder="Add a task…"
          aria-label="Task title"
          required
          maxLength={200}
          className="min-w-40 flex-1 bg-transparent px-2 py-1.5 text-sm outline-none"
        />
        <select
          name="priority"
          defaultValue="medium"
          aria-label="Priority"
          // A solid background (not transparent) so the open list always has readable colors.
          className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        >
          <option value="low" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Low</option>
          <option value="medium" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">Medium</option>
          <option value="high" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">High</option>
        </select>
        <input
          type="date"
          name="dueDate"
          aria-label="Due date"
          // min = earliest day the picker allows: today. It's set when the user
          // opens the picker, using their own clock (the server's "today" can differ).
          onFocus={(e) => (e.target.min = dayString())}
          onPointerDown={(e) => (e.target.min = dayString())}
          className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"
        />
        <RemindTimeField />
        <button
          type="button"
          onClick={() => setWithNotes(!withNotes)}
          aria-expanded={withNotes}
          className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 ${withNotes ? "text-indigo-600 dark:text-indigo-400" : "text-zinc-500"}`}
        >
          <StickyNote size={16} aria-hidden /> Notes
        </button>
        <button
          type="submit"
          disabled={pending}
          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Plus size={16} /> Add
        </button>
        {withNotes && (
          <textarea
            name="notes"
            autoFocus
            rows={3}
            maxLength={NOTES_MAX}
            placeholder="Details…"
            aria-label="Notes"
            className="w-full resize-y rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700"
          />
        )}
      </div>
      {Object.values(state?.errors ?? {}).flat().map((e) => (
        <p key={e} className="px-2 text-xs text-red-600">{e}</p>
      ))}
    </form>
  );
}
