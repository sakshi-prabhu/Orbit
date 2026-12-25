"use client";
// One row in the task list: checkbox, title, notes, priority and due day, edit and
// delete buttons. Pressing edit turns the row into a small form (EditTaskForm).
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import RemindTimeField from "@/components/RemindTimeField";
import { dayString } from "@/lib/utils/dates";
import { dayForTime, NOTES_MAX } from "./task-form";

const PRIORITY_STYLES = {
  high: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
  medium: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
  low: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

const ROW_BUTTON =
  "rounded-md p-1 text-zinc-400 hover:bg-zinc-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100 dark:hover:bg-zinc-800";

export default function TaskItem({ task, onToggle, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false); // all of the notes, or just the first two lines
  const due = describeDue(task.dueDate);

  if (editing) return <EditTaskForm task={task} onSave={onEdit} onClose={() => setEditing(false)} />;

  return (
    <li className="group flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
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
          <p className={`text-xs ${due.overdue ? "text-red-600" : "text-zinc-500"}`}>{due.label}{task.remindTime && `, ${task.remindTime}`}</p>
        )}
        {task.done && task.completedAt && (
          <p className="text-xs text-zinc-400">{describeRemoval(task.completedAt)}</p>
        )}
        {task.notes && (
          <button
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            title={open ? "Show less" : "Show all"}
            className="mt-1 block w-full text-left text-xs text-zinc-600 dark:text-zinc-400"
          >
            <span className={`break-words whitespace-pre-wrap ${open ? "block" : "line-clamp-2"}`}>{task.notes}</span>
          </button>
        )}
      </div>

      <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_STYLES[task.priority]}`}>
        {task.priority}
      </span>

      {/* Always visible on phones (no hover there); on desktop they appear when you hover the row. */}
      <div className="flex">
        <button onClick={() => setEditing(true)} aria-label={`Edit "${task.title}"`} title="Edit" className={`${ROW_BUTTON} hover:text-indigo-600`}>
          <Pencil size={16} />
        </button>
        <button onClick={onDelete} aria-label={`Delete "${task.title}"`} title="Delete" className={`${ROW_BUTTON} hover:text-red-600`}>
          <Trash2 size={16} />
        </button>
      </div>
    </li>
  );
}

const FIELD =
  "rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

// The row while it's being edited: title, notes, priority, due day, notification time.
// It stays open until the server says yes, so a refused change can be fixed.
function EditTaskForm({ task, onSave, onClose }) {
  const [errors, setErrors] = useState([]);
  const [pending, setPending] = useState(false);

  async function save(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    // Send only what changed. An overdue task keeps its past due day unless
    // you change it, and the server would refuse a past day if we sent it.
    const changes = {};
    const title = form.get("title").trim();
    if (title !== task.title) changes.title = title;
    const notes = form.get("notes").replace(/\r\n/g, "\n").trim();
    if (notes !== task.notes) changes.notes = notes;
    if (form.get("priority") !== task.priority) changes.priority = form.get("priority");
    let dueDate = form.get("dueDate"); // "" = no due day
    const remindTime = form.get("remindTime") || null;
    if (remindTime !== task.remindTime) {
      changes.remindTime = remindTime;
      if (remindTime && !dueDate) dueDate = dayForTime(remindTime);
    }
    if ((dueDate || null) !== task.dueDate) changes.dueDate = dueDate;
    // Removing the due day removes its notification time too.
    if (changes.dueDate === "" && remindTime === task.remindTime) changes.remindTime = null;
    if (Object.keys(changes).length === 0) return onClose();

    setPending(true);
    const result = await onSave(changes);
    setPending(false);
    if (result?.errors) setErrors(Object.values(result.errors).flat());
    else if (result?.notFound) setErrors(["This task has been deleted."]);
    else onClose();
  }

  // The picker starts at today, or at the old due day if that has already passed
  // (otherwise the browser would refuse to save the unchanged overdue day).
  const earliest = (dueDay) => (task.dueDate && task.dueDate < dueDay ? task.dueDate : dueDay);

  return (
    <li className="rounded-xl border border-indigo-500 bg-white p-2 dark:bg-zinc-950">
      <form onSubmit={save} onKeyDown={(e) => e.key === "Escape" && onClose()} className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <input
            name="title"
            required
            autoFocus
            maxLength={200}
            defaultValue={task.title}
            aria-label="Task title"
            className="min-w-40 flex-1 bg-transparent px-2 py-1.5 text-sm outline-none"
          />
          <select name="priority" defaultValue={task.priority} aria-label="Priority" className={FIELD}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
          <input
            type="date"
            name="dueDate"
            defaultValue={task.dueDate ?? ""}
            aria-label="Due date"
            onFocus={(e) => (e.target.min = earliest(dayString()))}
            onPointerDown={(e) => (e.target.min = earliest(dayString()))}
            className={FIELD}
          />
          <RemindTimeField defaultValue={task.remindTime} />
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            Save
          </button>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">
            Cancel
          </button>
          <textarea
            name="notes"
            rows={3}
            maxLength={NOTES_MAX}
            defaultValue={task.notes}
            placeholder="Notes…"
            aria-label="Notes"
            className="w-full resize-y rounded-lg border border-zinc-200 bg-transparent px-2 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700"
          />
        </div>
        {errors.map((msg) => (
          <p key={msg} className="px-2 text-xs text-red-600">{msg}</p>
        ))}
      </form>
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
