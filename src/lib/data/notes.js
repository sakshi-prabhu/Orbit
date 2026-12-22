// Everything that reads or writes notes goes through this file,
// the same way src/lib/data/tasks.js does for tasks.
//
// THE RULE (same as tasks): every function takes a `userId` from the session,
// and every query filters by it.
import "server-only";
import mongoose from "mongoose";
import * as z from "zod";
import { cacheLife, cacheTag } from "next/cache";
import { connectDB } from "@/lib/db/connect";
import Note from "@/models/Note";

export const notesTag = (userId) => `notes:${userId}`;

function toPlain(doc) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    content: doc.content,
    pinned: doc.pinned,
    tags: [...(doc.tags ?? [])],
    updatedAt: doc.updatedAt.toISOString(),
  };
}

// --- Reading ---------------------------------------------------------------

// All of this user's notes: pinned first, then the most recently edited.
export async function listNotes(userId) {
  "use cache";
  cacheTag(notesTag(userId));
  cacheLife("hours");

  await connectDB();
  const docs = await Note.find({ userId }).sort({ pinned: -1, updatedAt: -1 }).lean();
  return docs.map(toPlain);
}

// --- Checking input ----------------------------------------------------------

// "#Work " -> "work". Removes blanks and repeats, so ["Work", "#work", ""] -> ["work"].
const tags = z
  .array(z.string())
  .transform((list) => [...new Set(list.map((t) => t.trim().replace(/^#+/, "").trim().toLowerCase()))].filter(Boolean))
  .refine((list) => list.length <= 10, { error: "Use at most 10 tags." })
  .refine((list) => list.every((t) => t.length <= 30), { error: "Keep each tag under 30 characters." });

const NoteFields = z.object({
  title: z.string().trim().max(200, { error: "Keep the title under 200 characters." }).optional(),
  content: z.string().max(50_000, { error: "This note is too long (50,000 characters at most)." }).optional(),
  pinned: z.boolean().optional(),
  tags: tags.optional(),
});

// A new note needs a title or some text; either one is enough.
const NewNoteSchema = NoteFields.refine((n) => n.title || n.content?.trim(), {
  error: "Write a title or some text first.",
  path: ["content"],
});

const invalid = (error) => ({ errors: z.flattenError(error).fieldErrors });

// A note saved without a title is called "Untitled".
const nameBlankTitle = (fields) => (fields.title === "" ? { ...fields, title: "Untitled" } : fields);

// --- Writing ---------------------------------------------------------------

// Returns { note } or { errors }.
export async function createNote(userId, input) {
  const parsed = NewNoteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  await connectDB();
  const doc = await Note.create({ ...nameBlankTitle(parsed.data), userId });
  return { note: toPlain(doc) };
}

// `changes` may hold any of title, content, pinned and tags; the rest stays as it is.
// Returns { note }, { errors }, or { notFound: true } if it isn't this user's note.
export async function updateNote(userId, noteId, changes) {
  if (!mongoose.isValidObjectId(noteId)) return { notFound: true };
  const parsed = NoteFields.safeParse(changes);
  if (!parsed.success) return invalid(parsed.error);

  // Pinning isn't editing: leave updatedAt alone, so the note keeps its
  // "edited" date and its place in the list when it's unpinned again.
  const fields = Object.keys(parsed.data);
  const onlyPinning = fields.length === 1 && fields[0] === "pinned";

  await connectDB();
  // Matching on BOTH _id and userId: someone else's note id simply isn't found.
  const doc = await Note.findOneAndUpdate(
    { _id: noteId, userId },
    { $set: nameBlankTitle(parsed.data) },
    { returnDocument: "after", runValidators: true, timestamps: !onlyPinning }
  ).lean();
  return doc ? { note: toPlain(doc) } : { notFound: true };
}

// For the assistant: adds text on a new line at the end of a note.
// Returns { note }, { errors } or { notFound: true }.
export async function appendToNote(userId, noteId, text) {
  if (!mongoose.isValidObjectId(noteId)) return { notFound: true };
  await connectDB();
  const doc = await Note.findOne({ _id: noteId, userId }, { content: 1 }).lean();
  if (!doc) return { notFound: true };
  const content = doc.content.trim() ? `${doc.content.trimEnd()}\n${text}` : text;
  return updateNote(userId, noteId, { content });
}

// Returns { deleted: true } or { notFound: true }.
export async function deleteNote(userId, noteId) {
  if (!mongoose.isValidObjectId(noteId)) return { notFound: true };
  await connectDB();
  const { deletedCount } = await Note.deleteOne({ _id: noteId, userId });
  return deletedCount ? { deleted: true } : { notFound: true };
}
