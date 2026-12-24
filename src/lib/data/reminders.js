// Everything that reads or writes reminders goes through this file,
// the same way src/lib/data/tasks.js does for tasks.
//
// THE RULE (same as tasks): every function takes a `userId` from the session,
// and every query filters by it.
//
// There are two kinds of reminder, stored the same way:
//   - your own ("Call mum", 6 PM), made on the Reminders page;
//   - event reminders, made by a calendar event's "Remind me" option
//     (they carry the event's id; see setEventReminder below).
import "server-only";
import mongoose from "mongoose";
import * as z from "zod";
import { cacheLife, cacheTag } from "next/cache";
import { connectDB } from "@/lib/db/connect";
import Reminder from "@/models/Reminder";

export const remindersTag = (userId) => `reminders:${userId}`;

function toPlain(doc) {
  return {
    id: doc._id.toString(),
    message: doc.message,
    remindAt: doc.remindAt.toISOString(),
    sent: doc.sent,
    sentAt: doc.sentAt ? doc.sentAt.toISOString() : null,
    eventId: doc.eventId ? doc.eventId.toString() : null,
    state: stateOf(doc),
  };
}

// "waiting" (not due yet), "ringing", "missed" (rang out, nobody pressed Done) or
// "done" (also event reminders, which ring once, and ones from before ringing existed).
function stateOf(doc) {
  if (!doc.sent) return "waiting";
  if (doc.nextAt) return "ringing";
  return doc.rings && !doc.doneAt ? "missed" : "done";
}

// --- Reading ---------------------------------------------------------------

// All of this user's reminders: upcoming first (soonest at the top),
// then the sent ones (newest at the top). Sent ones disappear after 7 days.
export async function listReminders(userId) {
  "use cache";
  cacheTag(remindersTag(userId));
  cacheLife("hours");

  await connectDB();
  const docs = await Reminder.find({ userId }).lean();
  const upcoming = docs.filter((r) => !r.sent).sort((a, b) => a.remindAt - b.remindAt);
  const sent = docs.filter((r) => r.sent).sort((a, b) => b.remindAt - a.remindAt);
  return [...upcoming, ...sent].map(toPlain);
}

// --- Checking input ----------------------------------------------------------

// remindAt arrives as an exact timestamp, made by the browser from the user's
// local date and time (like timed events). It must not be in the past; we allow
// one minute of slack for the time it takes to fill in the form.
const NewReminderSchema = z.object({
  message: z.string().trim().min(1, { error: "Write what to remind you about." }).max(300),
  remindAt: z
    .string()
    .transform((text) => new Date(text))
    .refine((d) => !isNaN(d), { error: "Pick a valid date and time." })
    .refine((d) => d.getTime() > Date.now() - 60_000, { error: "Pick a time in the future." }),
});

// For edits both fields are optional: only what changed is sent.
const ReminderChangesSchema = NewReminderSchema.partial();

// --- Writing ---------------------------------------------------------------

// Returns { reminder } or { errors }.
export async function createReminder(userId, input) {
  const parsed = NewReminderSchema.safeParse(input);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  await connectDB();
  const doc = await Reminder.create({ ...parsed.data, userId });
  return { reminder: toPlain(doc) };
}

// Change the message and/or the time of one of your own reminders.
// Returns { reminder }, { errors }, or { notFound: true }.
//
// Only reminders that are still waiting can change:
//   - a sent one is history (and is removed after 7 days anyway);
//   - an event's reminder is rebuilt from the event each time the event is
//     saved (see setEventReminder), so it's changed from the Calendar instead.
// Those are left out by the query itself, so if the timer sends the reminder
// a moment before you press Save, the edit is simply "not found".
export async function updateReminder(userId, reminderId, changes) {
  if (!mongoose.isValidObjectId(reminderId)) return { notFound: true };
  const parsed = ReminderChangesSchema.safeParse(changes ?? {});
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  await connectDB();
  const doc = await Reminder.findOneAndUpdate(
    { _id: reminderId, userId, sent: false, eventId: null }, // eventId: null also matches "no eventId"
    { $set: parsed.data },
    { new: true, runValidators: true }
  ).lean();
  return doc ? { reminder: toPlain(doc) } : { notFound: true };
}

// Returns { deleted: true } or { notFound: true }.
export async function deleteReminder(userId, reminderId) {
  if (!mongoose.isValidObjectId(reminderId)) return { notFound: true };
  await connectDB();
  const { deletedCount } = await Reminder.deleteOne({ _id: reminderId, userId });
  return deletedCount ? { deleted: true } : { notFound: true };
}

// Stop a ringing (or missed) reminder. action: "done", or "snooze" to make it
// wait again and ring in 10 minutes. Returns { ok: true } or { notFound: true }.
const SNOOZE_MINUTES = 10;
export async function stopReminder(userId, reminderId, action) {
  if (!mongoose.isValidObjectId(reminderId)) return { notFound: true };
  await connectDB();
  const { matchedCount } = await Reminder.updateOne(
    { _id: reminderId, userId, sent: true, eventId: null, doneAt: null },
    action === "snooze"
      ? { $set: { sent: false, remindAt: new Date(Date.now() + SNOOZE_MINUTES * 60_000) }, $unset: { sentAt: 1, nextAt: 1, rings: 1 } }
      : { $set: { doneAt: new Date() }, $unset: { nextAt: 1 } }
  );
  return matchedCount ? { ok: true } : { notFound: true };
}

// --- Event reminders -----------------------------------------------------------
// Called by src/lib/data/events.js after an event is created or changed.
// The simplest way to keep the reminder in step with the event: throw away its
// unsent reminder and, if one is still wanted, make a fresh one.
export async function setEventReminder(userId, event) {
  await connectDB();
  await Reminder.deleteMany({ userId, eventId: event._id, sent: false });

  if (event.remindBefore == null) return;
  const remindAt = event.allDay ? event.remindAt : new Date(event.start.getTime() - event.remindBefore * 60_000);
  if (!remindAt || remindAt <= new Date()) return; // too late to remind about this one

  await Reminder.create({
    userId,
    eventId: event._id,
    message: `${event.title} ${event.allDay ? "is today" : describeLead(event.remindBefore)}`,
    remindAt,
  });
}

// Called when an event is deleted: its reminders go too.
export async function deleteEventReminders(userId, eventId) {
  await connectDB();
  await Reminder.deleteMany({ userId, eventId });
}

// 0 -> "starts now", 15 -> "starts in 15 minutes", 60 -> "starts in 1 hour".
// We say "in 15 minutes" rather than "at 3:00 PM" because the server doesn't
// know the user's time zone, so it can't write the clock time correctly.
function describeLead(minutes) {
  if (minutes === 0) return "starts now";
  if (minutes % 1440 === 0) return `starts in ${plural(minutes / 1440, "day")}`;
  if (minutes % 60 === 0) return `starts in ${plural(minutes / 60, "hour")}`;
  return `starts in ${plural(minutes, "minute")}`;
}
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
