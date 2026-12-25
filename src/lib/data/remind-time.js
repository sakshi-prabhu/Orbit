// The optional notification time of a habit or a task (shared by data/habits.js and
// data/tasks.js), and the time of the daily message about tasks.
import "server-only";
import * as z from "zod";
import User from "@/models/User";
import { connectDB } from "@/lib/db/connect";
import { dayIn, timeIn } from "@/lib/utils/dates";

// "07:30", or null for no notification. An empty time box sends "".
export const remindTime = z.preprocess(
  (v) => (v === "" ? null : v),
  z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Use a time like 07:30." }).nullable()
);

// --- The daily message about tasks (src/lib/push/daily.js) ---

export const TASKS_MESSAGE_DEFAULT = "09:00";

const TasksMessage = z.union([z.literal("off"), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]);

// value: "18:30" or "off". Returns { ok } or { error }.
export async function setTasksMessage(userId, value) {
  const parsed = TasksMessage.safeParse(value);
  if (!parsed.success) return { error: "Use a time like 09:00." };
  await connectDB();
  const user = await User.findById(userId).select("timeZone").lean();
  const now = Date.now();
  const timeZone = user?.timeZone ?? "UTC";
  // A time still to come today counts for today, even if today's message already came.
  // A time that has passed starts tomorrow.
  const passed = parsed.data !== "off" && parsed.data < timeIn(now, timeZone);
  await User.updateOne(
    { _id: userId },
    passed
      ? { $set: { tasksMessage: parsed.data, tasksNotifiedOn: dayIn(now, timeZone) } }
      : { $set: { tasksMessage: parsed.data }, ...(parsed.data !== "off" && { $unset: { tasksNotifiedOn: 1 } }) }
  );
  return { ok: true };
}

// --- Habits and tasks with their own time ---

// After the time (or a task's due day) was set: if that moment has already passed today,
// count today as sent. Otherwise a habit set to 7:00 at 7:20 would notify straight away.
// src/lib/push/daily.js reads notifiedOn.
export async function restartNotification(Model, doc) {
  const user = await User.findById(doc.userId).select("timeZone").lean();
  const timeZone = user?.timeZone ?? "UTC";
  const now = Date.now();
  const today = dayIn(now, timeZone);
  const passed = Boolean(doc.remindTime) && doc.remindTime < timeIn(now, timeZone);
  await Model.updateOne({ _id: doc._id }, passed ? { $set: { notifiedOn: today } } : { $unset: { notifiedOn: 1 } }, { timestamps: false });
}
