"use client";
// "Notify at [07:30]": the optional time box on habits and tasks. Empty = no time.
import { Bell } from "lucide-react";

export default function RemindTimeField({ defaultValue }) {
  return (
    <label className="flex items-center gap-1.5 text-sm text-zinc-500" title="Notify me at this time (optional)">
      <Bell size={16} aria-hidden />
      Notify at
      <input
        type="time"
        name="remindTime"
        defaultValue={defaultValue ?? ""}
        className="min-w-24 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      />
    </label>
  );
}
