// Everything that reads or writes calendar events goes through this file,
// the same way src/lib/data/tasks.js does for tasks.
//
// THE RULE (same as tasks): every function takes a `userId` from the session,
// and every query filters by it.
//
// How times are stored:
//   - Timed events ("Doctor, 3 PM"): `start` and `end` are exact moments. The
//     browser turns the user's local time into a full timestamp before sending.
//   - All-day events ("Holiday, 24-26 Dec"): `start` and `end` are midnight UTC
//     of the first and last day. The browser reads them back as plain days, so
//     an all-day event stays on the same date in every time zone.
import "server-only";
import mongoose from "mongoose";
import * as z from "zod";
import { cacheLife, cacheTag } from "next/cache";
import { connectDB } from "@/lib/db/connect";
import Event from "@/models/Event";
import { addDays } from "@/lib/utils/dates";

export const eventsTag = (userId) => `events:${userId}`;

export const EVENT_COLORS = ["blue", "green", "red", "amber", "purple"];

function toPlain(doc) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    description: doc.description ?? "",
    start: doc.start.toISOString(),
    end: doc.end.toISOString(),
    allDay: doc.allDay,
    color: EVENT_COLORS.includes(doc.color) ? doc.color : "blue",
  };
}

// --- Reading ---------------------------------------------------------------

// This user's events that touch the days from `fromDay` to `toDay` ("YYYY-MM-DD"),
// sorted by start time.
//
// The server doesn't know the user's time zone, so we fetch one extra day on
// each side; the browser then places each event on its correct local day.
export async function listEvents(userId, fromDay, toDay) {
  "use cache";
  cacheTag(eventsTag(userId));
  cacheLife("hours");

  const from = new Date(`${addDays(fromDay, -1)}T00:00:00Z`);
  const to = new Date(`${addDays(toDay, 2)}T00:00:00Z`);

  await connectDB();
  // "Overlaps the range" = starts before the range ends AND ends after it starts.
  // This also catches long events that began before the range.
  const docs = await Event.find({ userId, start: { $lt: to }, end: { $gte: from } })
    .sort({ start: 1 })
    .lean();
  return docs.map(toPlain);
}

// --- Checking input ----------------------------------------------------------

const DAY = /^\d{4}-\d{2}-\d{2}$/;

const EventSchema = z
  .object({
    title: z.string().trim().min(1, { error: "Give the event a title." }).max(200),
    description: z.string().max(5000).optional().default(""),
    allDay: z.boolean().optional().default(false),
    // All-day: "YYYY-MM-DD". Timed: an ISO timestamp like "2026-12-11T09:30:00.000Z".
    start: z.string(),
    end: z.string(),
    color: z.enum(EVENT_COLORS).optional().default("blue"),
  })
  // Turn the start/end text into real Dates, checking them on the way.
  .transform((v, ctx) => {
    const toDate = (text) => (v.allDay ? DAY.test(text) && new Date(`${text}T00:00:00Z`) : new Date(text));
    const start = toDate(v.start);
    const end = toDate(v.end);

    if (!start || isNaN(start)) {
      ctx.addIssue({ code: "custom", path: ["start"], message: "Pick a valid start." });
      return z.NEVER;
    }
    if (!end || isNaN(end)) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "Pick a valid end." });
      return z.NEVER;
    }
    if (end < start) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "The event can't end before it starts." });
      return z.NEVER;
    }
    return { ...v, start, end };
  });

function parse(input) {
  const parsed = EventSchema.safeParse(input);
  return parsed.success ? { data: parsed.data } : { errors: z.flattenError(parsed.error).fieldErrors };
}

// --- Writing ---------------------------------------------------------------

// Returns { event } or { errors }.
export async function createEvent(userId, input) {
  const { data, errors } = parse(input);
  if (errors) return { errors };

  await connectDB();
  const doc = await Event.create({ ...data, userId });
  return { event: toPlain(doc) };
}

// Replaces an event's details. Returns { event }, { errors } or { notFound: true }.
//
// We load the event and call save() instead of using findOneAndUpdate, because
// the model's "end can't be before start" check reads `this.start`, which only
// works on a loaded document.
export async function updateEvent(userId, eventId, input) {
  if (!mongoose.isValidObjectId(eventId)) return { notFound: true };
  const { data, errors } = parse(input);
  if (errors) return { errors };

  await connectDB();
  const doc = await Event.findOne({ _id: eventId, userId });
  if (!doc) return { notFound: true };
  doc.set(data);
  await doc.save();
  return { event: toPlain(doc) };
}

// Returns { deleted: true } or { notFound: true }.
export async function deleteEvent(userId, eventId) {
  if (!mongoose.isValidObjectId(eventId)) return { notFound: true };
  await connectDB();
  const { deletedCount } = await Event.deleteOne({ _id: eventId, userId });
  return deletedCount ? { deleted: true } : { notFound: true };
}
