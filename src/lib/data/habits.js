// Everything that reads or writes habits goes through this file,
// the same way src/lib/data/tasks.js does for tasks.
//
// THE RULE (same as tasks): every function takes a `userId` from the session,
// and every query filters by it.
import "server-only";
import mongoose from "mongoose";
import * as z from "zod";
import { cacheLife, cacheTag } from "next/cache";
import { connectDB } from "@/lib/db/connect";
import Habit from "@/models/Habit";
import { dayString } from "@/lib/utils/dates";
import { remindTime, restartNotification } from "./remind-time";

export const habitsTag = (userId) => `habits:${userId}`;

function toPlain(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    completions: [...doc.completions].sort(),
    archived: doc.archived,
    remindTime: doc.remindTime ?? null,
  };
}

// --- Reading ---------------------------------------------------------------

// All of this user's habits, oldest first, so they keep the same place every day.
// Archived ones are included; the page shows them separately.
export async function listHabits(userId) {
  "use cache";
  cacheTag(habitsTag(userId));
  cacheLife("hours");

  await connectDB();
  const docs = await Habit.find({ userId }).sort({ createdAt: 1 }).lean();
  return docs.map(toPlain);
}

// --- Checking input ----------------------------------------------------------

const name = z.string().trim().min(1, { error: "Give the habit a name." }).max(100, { error: "Keep the name under 100 characters." });

// Only today can be ticked or unticked, so a streak always shows what really happened.
// The server doesn't know the user's time zone, and their "today" can be a day before
// or after the server's, so we allow one day of slack. The page itself is exact.
const day = z.iso
  .date({ error: "Use a YYYY-MM-DD date." })
  .refine((d) => d >= dayString(-1) && d <= dayString(1), { error: "You can only tick today." });

const NewHabitSchema = z.object({ name, remindTime: remindTime.optional() });

// `day` and `done` go together: { day: "2026-12-20", done: true } ticks that day.
const HabitChangesSchema = z
  .object({ name, remindTime, archived: z.boolean(), day, done: z.boolean() })
  .partial()
  .refine((c) => (c.day === undefined) === (c.done === undefined), {
    error: "Send day and done together.",
    path: ["day"],
  });

const invalid = (error) => ({ errors: z.flattenError(error).fieldErrors });

// --- Writing ---------------------------------------------------------------

// Returns { habit } or { errors }.
export async function createHabit(userId, input) {
  const parsed = NewHabitSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  await connectDB();
  const { name, remindTime: time } = parsed.data;
  const doc = await Habit.create({ name, userId, ...(time && { remindTime: time }) });
  if (time) await restartNotification(Habit, doc);
  return { habit: toPlain(doc) };
}

// `changes` may hold name, remindTime (null or "" = no notification), archived, and day + done together.
// Returns { habit }, { errors }, or { notFound: true } if it isn't this user's habit.
export async function updateHabit(userId, habitId, changes) {
  if (!mongoose.isValidObjectId(habitId)) return { notFound: true };
  const parsed = HabitChangesSchema.safeParse(changes);
  if (!parsed.success) return invalid(parsed.error);

  const { day, done, remindTime: time, ...fields } = parsed.data;
  const update = { $set: fields };
  if (time) update.$set.remindTime = time;
  if (time === null) update.$unset = { remindTime: 1 };
  // $addToSet adds the day only if it isn't there yet; $pull takes it out.
  // MongoDB changes just that one day, so two quick ticks can't overwrite each other.
  if (done === true) update.$addToSet = { completions: day };
  if (done === false) update.$pull = { completions: day };

  await connectDB();
  // Matching on BOTH _id and userId: someone else's habit id simply isn't found.
  const doc = await Habit.findOneAndUpdate({ _id: habitId, userId }, update, {
    returnDocument: "after",
    runValidators: true,
  }).lean();
  if (doc && time) await restartNotification(Habit, doc);
  return doc ? { habit: toPlain(doc) } : { notFound: true };
}

// Returns { deleted: true } or { notFound: true }.
export async function deleteHabit(userId, habitId) {
  if (!mongoose.isValidObjectId(habitId)) return { notFound: true };
  await connectDB();
  const { deletedCount } = await Habit.deleteOne({ _id: habitId, userId });
  return deletedCount ? { deleted: true } : { notFound: true };
}
