"use client";
// The "add a habit" bar. After a submit React clears the form by itself.
import { useActionState } from "react";
import { Plus } from "lucide-react";
import RemindTimeField from "@/components/RemindTimeField";
import { addHabit } from "@/app/actions/habits";

export default function AddHabitForm() {
  const [state, action, pending] = useActionState(addHabit, undefined);

  return (
    <form action={action} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-white p-2 focus-within:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950">
        <input
          name="name"
          placeholder="Add a daily habit…"
          aria-label="Habit name"
          required
          maxLength={100}
          className="min-w-40 flex-1 bg-transparent px-2 py-1.5 text-sm outline-none"
        />
        <RemindTimeField />
        <button
          type="submit"
          disabled={pending}
          className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Plus size={16} /> Add
        </button>
      </div>
      {Object.values(state?.errors ?? {}).flat().map((e) => (
        <p key={e} role="alert" className="px-2 text-xs text-red-600">{e}</p>
      ))}
    </form>
  );
}
