// Everything that reads or writes tasks goes through this file.
// The Tasks page (via server actions), the /api/tasks routes and, later, the
// assistant all call these same functions, so the rules live in one place.
//
// THE RULE: every function takes a `userId`, and every query filters by it.
// That id must always come from the session (requireUserId / getCurrentUser),
// never from the browser. That's what keeps your tasks yours.
//
// These functions don't refresh the cache themselves, because how you do it
// depends on who's calling: server actions use updateTag(), API routes use
// revalidateTag(). Both use the tag from tasksTag().
import "server-only";
import mongoose from "mongoose";
import * as z from "zod";
import { cacheLife, cacheTag } from "next/cache";
import { connectDB } from "@/lib/db/connect";
import Task from "@/models/Task";

export const tasksTag = (userId) => `tasks:${userId}`;

// What a task looks like when it leaves the server: plain values only.
function toPlain(doc) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    notes: doc.notes ?? "",
    done: doc.done,
    priority: doc.priority,
    dueDate: doc.dueDate ?? null,
    createdAt: doc.createdAt.toISOString(),
  };
}

// --- Reading ---------------------------------------------------------------

// All of this user's tasks, in display order: open tasks first, then by due day
// (no due day goes last), then newest first.
//
// "use cache" keeps the result on the server, keyed by userId, so opening the
// page again doesn't query MongoDB. The tag lets us throw it away the moment
// a task changes.
export async function listTasks(userId) {
  "use cache";
  cacheTag(tasksTag(userId));
  cacheLife("hours");

  await connectDB();
  const docs = await Task.find({ userId }).lean();
  return docs.map(toPlain).sort(compareTasks);
}

function compareTasks(a, b) {
  if (a.done !== b.done) return a.done ? 1 : -1;
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : 1; // "YYYY-MM-DD" text sorts like dates
  }
  return a.createdAt < b.createdAt ? 1 : -1;
}

// --- Checking input ----------------------------------------------------------

// An empty date box sends "", which we treat as "no due day".
const dueDate = z.preprocess(
  (v) => (v === "" ? null : v),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Use a YYYY-MM-DD date." }).nullable()
);

const NewTaskSchema = z.object({
  title: z.string().trim().min(1, { error: "Give the task a title." }).max(200),
  notes: z.string().max(5000).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueDate: dueDate.optional(),
});

// For edits every field is optional, but `done` may also change.
const TaskChangesSchema = NewTaskSchema.partial().extend({ done: z.boolean().optional() });

// Results look like { task } on success or { errors } on bad input,
// so callers can show the messages next to the right field.
function invalid(error) {
  return { errors: z.flattenError(error).fieldErrors };
}

// --- Writing ---------------------------------------------------------------

export async function createTask(userId, input) {
  const parsed = NewTaskSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  await connectDB();
  const doc = await Task.create({ ...parsed.data, userId });
  return { task: toPlain(doc) };
}

// Returns { task }, { errors }, or { notFound: true } if it isn't this user's task.
export async function updateTask(userId, taskId, changes) {
  if (!mongoose.isValidObjectId(taskId)) return { notFound: true };
  const parsed = TaskChangesSchema.safeParse(changes);
  if (!parsed.success) return invalid(parsed.error);

  // A null due day means "remove it", which MongoDB does with $unset.
  const { dueDate, ...rest } = parsed.data;
  const update = { $set: rest };
  if (dueDate === null) update.$unset = { dueDate: 1 };
  else if (dueDate !== undefined) update.$set.dueDate = dueDate;

  await connectDB();
  // Matching on BOTH _id and userId: someone else's task id simply isn't found.
  const doc = await Task.findOneAndUpdate({ _id: taskId, userId }, update, {
    new: true,
    runValidators: true,
  }).lean();
  return doc ? { task: toPlain(doc) } : { notFound: true };
}

// Returns { deleted: true } or { notFound: true }.
export async function deleteTask(userId, taskId) {
  if (!mongoose.isValidObjectId(taskId)) return { notFound: true };
  await connectDB();
  const { deletedCount } = await Task.deleteOne({ _id: taskId, userId });
  return deletedCount ? { deleted: true } : { notFound: true };
}
