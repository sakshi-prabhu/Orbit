"use client";
// The "add a task" bar at the top of the Tasks page.
// After a successful submit React clears the form by itself.
import { useActionState } from "react";
import { Plus } from "lucide-react";
import { addTask } from "@/app/actions/tasks";

export default function AddTaskForm() {
  const [state, action, pending] = useActionState(addTask, undefined);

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
          className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <input
          type="date"
          name="dueDate"
          aria-label="Due date"
          className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm dark:border-zinc-700"
        />
        <button
          type="submit"
          disabled={pending}
          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Plus size={16} /> Add
        </button>
      </div>
      {Object.values(state?.errors ?? {}).flat().map((e) => (
        <p key={e} className="px-2 text-xs text-red-600">{e}</p>
      ))}
    </form>
  );
}
