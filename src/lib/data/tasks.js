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
import { dayString } from "@/lib/utils/dates";
import { remindTime, restartNotification } from "./remind-time";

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
    remindTime: doc.remindTime ?? null,
    createdAt: doc.createdAt.toISOString(),
    completedAt: doc.completedAt ? doc.completedAt.toISOString() : null,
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
// A due day can't be in the past. The server doesn't know the user's time zone,
// and somewhere in the world it's still yesterday, so we allow one day of slack.
// (The date picker in the browser already stops past days using the user's own clock.)
const dueDate = z.preprocess(
  (v) => (v === "" ? null : v),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Use a YYYY-MM-DD date." })
    .refine((v) => v >= dayString(-1), { error: "The due date can't be in the past." })
    .nullable()
);

const NewTaskSchema = z.object({
  title: z.string().trim().min(1, { error: "Give the task a title." }).max(200),
  // Forms send line breaks as "\r\n"; keep plain "\n", like the text box itself uses.
  notes: z.string().transform((v) => v.replace(/\r\n/g, "\n").trim()).pipe(z.string().max(5000, { error: "Notes can be at most 5000 characters." })).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  dueDate: dueDate.optional(),
  remindTime: remindTime.optional(), // only with a due day
});

// For edits every field is optional, but `done` may also change.
const TaskChangesSchema = NewTaskSchema.partial().extend({ done: z.boolean().optional() });

// Results look like { task } on success or { errors } on bad input,
// so callers can show the messages next to the right field.
function invalid(error) {
  return { errors: z.flattenError(error).fieldErrors };
}

const NEEDS_DAY = { errors: { remindTime: ["Pick a due date too, so Orbit knows which day to notify you."] } };

// --- Writing ---------------------------------------------------------------

export async function createTask(userId, input) {
  const parsed = NewTaskSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { remindTime: time, ...fields } = parsed.data;
  if (time && !fields.dueDate) return NEEDS_DAY;

  await connectDB();
  const doc = await Task.create({ ...fields, userId, ...(time && { remindTime: time }) });
  if (time) await restartNotification(Task, doc);
  return { task: toPlain(doc) };
}

// Returns { task }, { errors }, or { notFound: true } if it isn't this user's task.
export async function updateTask(userId, taskId, changes) {
  if (!mongoose.isValidObjectId(taskId)) return { notFound: true };
  const parsed = TaskChangesSchema.safeParse(changes);
  if (!parsed.success) return invalid(parsed.error);

  // A null due day means "remove it", which MongoDB does with $unset.
  // Without a due day there is no day to notify on, so the time goes too.
  const { dueDate, remindTime: time, ...rest } = parsed.data;
  if (time && dueDate === null) return NEEDS_DAY;
  const update = { $set: rest, $unset: {} };
  if (dueDate === null) update.$unset.dueDate = 1;
  else if (dueDate !== undefined) update.$set.dueDate = dueDate;
  if (time) update.$set.remindTime = time;
  if (time === null || dueDate === null) update.$unset.remindTime = 1;

  // Ticking a task starts its 15-day countdown (see completedAt in the Task model);
  // unticking it stops the countdown, so it's kept again until deleted.
  if (rest.done === true) update.$set.completedAt = new Date();
  if (rest.done === false) update.$unset.completedAt = 1;
  if (Object.keys(update.$unset).length === 0) delete update.$unset;

  await connectDB();
  // A time on its own only makes sense if the task already has a due day.
  if (time && !dueDate && (await Task.exists({ _id: taskId, userId, dueDate: null }))) return NEEDS_DAY;
  // Matching on BOTH _id and userId: someone else's task id simply isn't found.
  const doc = await Task.findOneAndUpdate({ _id: taskId, userId }, update, {
    new: true,
    runValidators: true,
  }).lean();
  if (doc?.remindTime && (time || dueDate)) await restartNotification(Task, doc);
  return doc ? { task: toPlain(doc) } : { notFound: true };
}

// Returns { deleted: true } or { notFound: true }.
export async function deleteTask(userId, taskId) {
  if (!mongoose.isValidObjectId(taskId)) return { notFound: true };
  await connectDB();
  const { deletedCount } = await Task.deleteOne({ _id: taskId, userId });
  return deletedCount ? { deleted: true } : { notFound: true };
}
