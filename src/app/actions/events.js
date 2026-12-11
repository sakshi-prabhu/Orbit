"use server";
// Server actions for the Calendar page. Same three steps as actions/tasks.js:
//   1. find out who is logged in (never trusting an id from the browser),
//   2. call the data layer in src/lib/data/events.js,
//   3. call updateTag() so the calendar re-renders with fresh data.
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createEvent, deleteEvent, eventsTag, updateEvent } from "@/lib/data/events";

async function currentUserId() {
  const userId = await requireUserId();
  if (!userId) redirect("/login");
  return userId;
}

// Called from the event form with a plain object:
//   saveEvent({ id?, title, description, allDay, start, end, color })
// With an id it changes that event; without one it makes a new event.
export async function saveEvent(input) {
  const userId = await currentUserId();
  const { id, ...fields } = input ?? {};
  const result = id ? await updateEvent(userId, id, fields) : await createEvent(userId, fields);
  if (result.errors) return { errors: result.errors };
  if (result.notFound) return { errors: { title: ["This event no longer exists."] } };

  updateTag(eventsTag(userId));
  return { ok: true };
}

export async function removeEvent(eventId) {
  const userId = await currentUserId();
  const result = await deleteEvent(userId, eventId);
  updateTag(eventsTag(userId));
  return result;
}
