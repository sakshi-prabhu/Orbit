"use client";
// Pop-up to write a new note or edit/delete an existing one.
//   <NoteEditor note={null} />   -> new note
//   <NoteEditor note={note} />   -> edit that note
// It never throws away your text silently: closing with unsaved changes asks
// first, and if saving fails the editor stays open.
import { useEffect, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Trash2, X } from "lucide-react";
import { removeNote, saveNote } from "@/app/actions/notes";

export default function NoteEditor({ note, onClose }) {
  const [start] = useState(() => ({
    title: note?.title ?? "",
    content: note?.content ?? "",
    tags: note?.tags.join(", ") ?? "",
  }));
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState([]);
  const [pending, startTransition] = useTransition();

  const changed = Object.keys(start).some((field) => values[field] !== start[field]);
  const change = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  function close() {
    if (pending) return;
    if (!changed || window.confirm("Close without saving your changes?")) onClose();
  }

  // Escape closes the editor. No dependency list, so it's renewed on every render
  // and close() always knows the latest text.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Runs a server action, then closes, or shows what went wrong.
  function run(action) {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.errors) setErrors(Object.values(result.errors).flat());
        else onClose();
      } catch (err) {
        unstable_rethrow(err); // a redirect to /login also arrives as an "error"; let Next.js handle it
        setErrors(["Something went wrong. Your text is still here, so please try again."]);
      }
    });
  }

  function submit(e) {
    e.preventDefault();
    // "work, ideas" -> ["work", " ideas"]; the server tidies up spaces, # and repeats.
    run(() => saveNote({ id: note?.id, title: values.title, content: values.content, tags: values.tags.split(",") }));
  }

  function remove() {
    if (window.confirm(`Delete "${note.title}"? This can't be undone.`)) run(() => removeNote(note.id));
  }

  return (
    // The dark backdrop: clicking it (but not the form itself) closes the editor.
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-label={note ? "Edit note" : "New note"}
        className="flex max-h-full w-full max-w-2xl flex-col gap-3 rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-950 dark:ring-1 dark:ring-zinc-800"
      >
        <div className="flex items-center gap-2">
          <input
            autoFocus={!note}
            maxLength={200}
            placeholder="Title"
            aria-label="Title"
            value={values.title}
            onChange={change("title")}
            className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
          />
          <button type="button" onClick={close} aria-label="Close" className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X size={18} />
          </button>
        </div>

        <textarea
          autoFocus={Boolean(note)}
          // Opening a note puts the cursor after the text, ready to continue writing.
          onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
          rows={14}
          maxLength={50_000}
          placeholder="Write something…"
          aria-label="Note text"
          value={values.content}
          onChange={change("content")}
          className="min-h-24 resize-none bg-transparent text-sm leading-relaxed outline-none"
        />

        <input
          placeholder="Tags, separated by commas"
          aria-label="Tags, separated by commas"
          value={values.tags}
          onChange={change("tags")}
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />

        {errors.map((msg) => (
          <p key={msg} role="alert" className="text-xs text-red-600">{msg}</p>
        ))}

        <div className="flex items-center gap-2">
          {note && (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60 dark:hover:bg-red-500/10"
            >
              <Trash2 size={16} /> Delete
            </button>
          )}
          <div className="flex-1" />
          <button type="button" onClick={close} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800">
            Cancel
          </button>
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
