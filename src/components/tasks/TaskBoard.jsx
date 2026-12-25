"use client";
// The interactive part of the Tasks page: add form, filter tabs and the list.
//
// useOptimistic makes ticking and deleting feel instant: we change the list on
// screen right away, while the server action runs. When the server answers,
// the page re-renders with the real data and the guess is replaced.
import { useOptimistic, useState, startTransition } from "react";
import Link from "next/link";
import AddTaskForm from "./AddTaskForm";
import TaskItem from "./TaskItem";
import PushToggle from "@/components/reminders/PushToggle";
import { editTask, removeTask, setTaskDone } from "@/app/actions/tasks";

const FILTERS = [
  { key: "all", label: "All", test: () => true },
  { key: "active", label: "Active", test: (t) => !t.done },
  { key: "done", label: "Done", test: (t) => t.done },
];

export default function TaskBoard({ tasks, dailyMessage }) {
  const [filter, setFilter] = useState("active");
  const [shownTasks, applyOptimistic] = useOptimistic(tasks, (current, change) =>
    change.type === "delete"
      ? current.filter((t) => t.id !== change.id)
      : current.map((t) =>
          t.id === change.id
            ? { ...t, done: change.done, completedAt: change.done ? new Date().toISOString() : null }
            : t
        )
  );

  function toggle(task) {
    startTransition(async () => {
      applyOptimistic({ type: "toggle", id: task.id, done: !task.done });
      await setTaskDone(task.id, !task.done);
    });
  }

  function remove(task) {
    startTransition(async () => {
      applyOptimistic({ type: "delete", id: task.id });
      await removeTask(task.id);
    });
  }

  const { test } = FILTERS.find((f) => f.key === filter);
  const visible = shownTasks.filter(test);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <AddTaskForm />
        <p className="px-1 text-xs text-zinc-500">
          {dailyMessage === "off"
            ? "Only tasks with a time notify you. The daily message is off. "
            : `Tasks without a time are in one message at ${dailyMessage} on their day. For a task added later than that, pick a time. `}
          <Link href="/settings#tasks-message" className="text-indigo-600 hover:underline dark:text-indigo-400">Change</Link>
        </p>
      </div>
      {shownTasks.some((t) => !t.done && t.dueDate) && <PushToggle onlyWhenOff />}

      <div className="flex gap-1 rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-900">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium ${
              filter === f.key
                ? "bg-white shadow-sm dark:bg-zinc-800"
                : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            }`}
          >
            {f.label}
            <span className="ml-1.5 text-xs text-zinc-400">{shownTasks.filter(f.test).length}</span>
          </button>
        ))}
      </div>

      {filter === "done" && (
        <p className="px-1 text-xs text-zinc-500">
          Finished tasks are kept for 15 days, then removed automatically.
        </p>
      )}

      {visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-zinc-500">
          {filter === "done" ? "Nothing finished yet." : "No tasks here. Add one above."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              onToggle={() => toggle(task)}
              onEdit={(changes) => editTask(task.id, changes)}
              onDelete={() => remove(task)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
