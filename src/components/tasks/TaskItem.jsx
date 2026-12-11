"use client";
// One row in the task list: checkbox, title, priority and due day, delete button.
import { Trash2 } from "lucide-react";
import { dayString } from "@/lib/utils/dates";

const PRIORITY_STYLES = {
  high: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
  medium: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
  low: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

export default function TaskItem({ task, onToggle, onDelete }) {
  const due = describeDue(task.dueDate);

  return (
    <li className="group flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
      <input
        type="checkbox"
        checked={task.done}
        onChange={onToggle}
        aria-label={task.done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
        className="h-4 w-4 shrink-0 accent-indigo-600"
      />

      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm ${task.done ? "text-zinc-400 line-through" : ""}`}>{task.title}</p>
        {due && !task.done && (
          <p className={`text-xs ${due.overdue ? "text-red-600" : "text-zinc-500"}`}>{due.label}</p>
        )}
        {task.done && task.completedAt && (
          <p className="text-xs text-zinc-400">{describeRemoval(task.completedAt)}</p>
        )}
      </div>

      <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_STYLES[task.priority]}`}>
        {task.priority}
      </span>

      {/* Always visible on phones (no hover there); on desktop it appears when you hover the row. */}
      <button
        onClick={onDelete}
        aria-label={`Delete "${task.title}"`}
        className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 dark:hover:bg-zinc-800"
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12-12" -> { label: "Due 12 Dec", overdue: false }
function describeDue(dueDate) {
  if (!dueDate) return null;
  const today = dayString();
  if (dueDate === today) return { label: "Due today", overdue: false };
  if (dueDate === dayString(1)) return { label: "Due tomorrow", overdue: false };
  const [, m, d] = dueDate.split("-");
  const label = `${Number(d)} ${MONTHS[Number(m) - 1]}`;
  return dueDate < today ? { label: `Overdue · ${label}`, overdue: true } : { label: `Due ${label}`, overdue: false };
}

// Finished tasks are deleted 15 days after they were ticked (see the Task model).
const KEEP_DAYS = 15;
function describeRemoval(completedAt) {
  const msLeft = new Date(completedAt).getTime() + KEEP_DAYS * 24 * 60 * 60 * 1000 - Date.now();
  const daysLeft = Math.ceil(msLeft / (24 * 60 * 60 * 1000));
  if (daysLeft <= 1) return "Removed within a day";
  return `Removed in ${daysLeft} days`;
}
