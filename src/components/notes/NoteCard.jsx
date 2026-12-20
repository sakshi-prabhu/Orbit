"use client";
// One note in the grid: title, the first lines of text, tags, last-edited day and a pin.
import { Pin } from "lucide-react";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { dayString, localDayOf } from "@/lib/utils/dates";

export default function NoteCard({ note, onOpen, onTogglePin }) {
  const isBrowser = useIsBrowser(); // the day depends on the user's time zone

  return (
    <li className="group relative">
      <button
        onClick={onOpen}
        className="flex h-full min-h-32 w-full flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-4 text-left hover:border-indigo-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-indigo-500"
      >
        <span className="w-full truncate pr-7 text-sm font-medium">{note.title}</span>
        {/* pre-line keeps the note's line breaks; line-clamp cuts it off after 6 lines. */}
        <span className="line-clamp-6 w-full whitespace-pre-line break-words text-sm text-zinc-600 dark:text-zinc-400">
          {note.content.slice(0, 500)}
        </span>
        <span className="mt-auto flex w-full flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-zinc-500">
          <span>{isBrowser ? describeDay(note.updatedAt) : "\u00a0"}</span>
          {note.tags.map((t) => (
            <span key={t} className="max-w-full truncate text-indigo-600 dark:text-indigo-400">#{t}</span>
          ))}
        </span>
      </button>

      {/* Next to the card's button, not inside it: a button can't contain another button. */}
      <button
        onClick={onTogglePin}
        aria-label={note.pinned ? `Unpin "${note.title}"` : `Pin "${note.title}"`}
        aria-pressed={note.pinned}
        className={`absolute right-3 top-3 rounded-md p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
          note.pinned
            ? "text-indigo-600 dark:text-indigo-400"
            : "text-zinc-400 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
        }`}
      >
        <Pin size={16} fill={note.pinned ? "currentColor" : "none"} />
      </button>
    </li>
  );
}

// "Today", "Yesterday" or "12 Dec 2026".
function describeDay(iso) {
  const date = new Date(iso);
  const day = localDayOf(date);
  if (day === dayString()) return "Today";
  if (day === dayString(-1)) return "Yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
