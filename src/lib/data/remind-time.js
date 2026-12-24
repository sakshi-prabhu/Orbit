// The optional notification time of a habit or a task: shared by data/habits.js and data/tasks.js.
import "server-only";
import * as z from "zod";
import User from "@/models/User";
import { dayIn, timeIn } from "@/lib/utils/dates";

// "07:30", or null for no notification. An empty time box sends "".
export const remindTime = z.preprocess(
  (v) => (v === "" ? null : v),
  z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Use a time like 07:30." }).nullable()
);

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
