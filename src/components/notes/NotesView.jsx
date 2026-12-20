"use client";
// The interactive part of the Notes page: search box, tag filter, the grid of
// notes, and the pop-up editor.
//
// Searching happens right here in the browser: the page already has all your
// notes, so results change with every key press and no request is needed.
import { startTransition, useOptimistic, useState } from "react";
import { Plus, Search } from "lucide-react";
import NoteCard from "./NoteCard";
import NoteEditor from "./NoteEditor";
import { setNotePinned } from "@/app/actions/notes";

export default function NotesView({ notes }) {
  const [query, setQuery] = useState("");
  const [chosenTag, setChosenTag] = useState(null);
  const [editing, setEditing] = useState(null); // null = closed, {} = new note, a note = edit it

  // Pinning feels instant: the note moves at once, while the server action runs.
  const [shown, applyPin] = useOptimistic(notes, (current, { id, pinned }) =>
    current.map((n) => (n.id === id ? { ...n, pinned } : n)).sort(compareNotes)
  );

  function togglePin(note) {
    startTransition(async () => {
      applyPin({ id: note.id, pinned: !note.pinned });
      await setNotePinned(note.id, !note.pinned);
    });
  }

  const allTags = [...new Set(shown.flatMap((n) => n.tags))].sort();
  // If the last note with the chosen tag is gone, the filter switches itself off.
  const tag = allTags.includes(chosenTag) ? chosenTag : null;
  const visible = shown.filter((n) => (!tag || n.tags.includes(tag)) && matches(n, query));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 focus-within:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950">
          <Search size={16} className="shrink-0 text-zinc-400" />
          <input
            type="search"
            placeholder="Search notes…"
            aria-label="Search notes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
          />
        </label>
        <button
          onClick={() => setEditing({})}
          className="flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={16} /> New note
        </button>
      </div>

      {allTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {allTags.map((t) => (
            <button
              key={t}
              onClick={() => setChosenTag(t === tag ? null : t)}
              aria-pressed={t === tag}
              className={`max-w-full truncate rounded-full px-3 py-1 text-xs font-medium ${
                t === tag
                  ? "bg-indigo-600 text-white"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              }`}
            >
              #{t}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-sm text-zinc-500">
          <p>{notes.length === 0 ? "No notes yet. Write your first one." : `No notes match${tag ? ` in #${tag}` : ""}.`}</p>
          {notes.length > 0 && (
            <button
              onClick={() => {
                setQuery("");
                setChosenTag(null);
              }}
              className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Show all notes
            </button>
          )}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((note) => (
            <NoteCard key={note.id} note={note} onOpen={() => setEditing(note)} onTogglePin={() => togglePin(note)} />
          ))}
        </ul>
      )}

      {editing && <NoteEditor note={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </div>
  );
}

// Same order as listNotes() on the server: pinned first, then most recently edited.
function compareNotes(a, b) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return a.updatedAt < b.updatedAt ? 1 : -1;
}

// Every word you type must appear somewhere in the note: title, text or tags.
// A word starting with # looks only in the tags. Tags are compared without their
// spaces, so the tag "by sakshi" is found by #sakshi, #bysakshi and #by sakshi.
function matches(note, query) {
  const text = `${note.title}\n${note.content}\n${note.tags.join(" ")}`.toLowerCase();
  const tags = note.tags.map((t) => t.replace(/\s+/g, ""));
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);

  return words.every((word) => {
    const inTags = tags.some((t) => t.includes(word.replace(/^#+/, "")));
    return word.startsWith("#") ? inTags : inTags || text.includes(word);
  });
}
