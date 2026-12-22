"use server";
// Server actions for the Notes page. Same three steps as actions/tasks.js:
//   1. find out who is logged in (never trusting an id from the browser),
//   2. call the data layer (src/lib/data/notes.js),
//   3. call updateTag() so the page re-renders with fresh data.
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { appendToNote, createNote, deleteNote, notesTag, updateNote } from "@/lib/data/notes";

async function currentUserId() {
  const userId = await requireUserId();
  if (!userId) redirect("/login");
  return userId;
}

// saveNote({ id?, title, content, tags }): with an id it edits that note, without one it adds a new note.
export async function saveNote(input) {
  const userId = await currentUserId();
  const { id, ...fields } = input ?? {};
  const result = id ? await updateNote(userId, id, fields) : await createNote(userId, fields);
  if (result.errors) return { errors: result.errors };
  if (result.notFound) return { errors: { content: ["This note no longer exists. Copy your text before closing."] } };

  updateTag(notesTag(userId));
  return { ok: true };
}

export async function setNotePinned(noteId, pinned) {
  const userId = await currentUserId();
  const result = await updateNote(userId, noteId, { pinned });
  updateTag(notesTag(userId));
  return result;
}

// From the assistant's cards: adds text on a new line at the end of a note.
export async function addToNote(noteId, text) {
  const userId = await currentUserId();
  const result = await appendToNote(userId, noteId, String(text ?? ""));
  updateTag(notesTag(userId));
  if (result.errors) return { errors: result.errors };
  if (result.notFound) return { notFound: true };
  return { ok: true };
}

export async function removeNote(noteId) {
  const userId = await currentUserId();
  const result = await deleteNote(userId, noteId);
  updateTag(notesTag(userId));
  return result;
}
