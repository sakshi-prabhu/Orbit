"use server";
// Server actions for the Calendar page. Same three steps as actions/tasks.js:
//   1. find out who is logged in (never trusting an id from the browser),
//   2. call the data layer in src/lib/data/events.js,
//   3. call updateTag() so the calendar (and the Reminders page, since an
//      event can carry a reminder) re-render with fresh data.
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createEvent, deleteEvent, eventsTag, moveEvent, updateEvent } from "@/lib/data/events";
import { remindersTag } from "@/lib/data/reminders";

function refresh(userId) {
  updateTag(eventsTag(userId));
  updateTag(remindersTag(userId));
}

async function currentUserId() {
  const userId = await requireUserId();
  if (!userId) redirect("/login");
  return userId;
}

// Called from the event form with a plain object:
//   saveEvent({ id?, title, description, allDay, start, end, color, remindBefore, remindAt })
// With an id it changes that event; without one it makes a new event.
export async function saveEvent(input) {
  const userId = await currentUserId();
  const { id, ...fields } = input ?? {};
  const result = id ? await updateEvent(userId, id, fields) : await createEvent(userId, fields);
  if (result.errors) return { errors: result.errors };
  if (result.notFound) return { errors: { title: ["This event no longer exists."] } };

  refresh(userId);
  return { ok: true };
}

// From the assistant's cards: changeEvent(id, { title?, start?, allDay?, remindAt? }), see moveEvent.
export async function changeEvent(eventId, changes) {
  const userId = await currentUserId();
  const result = await moveEvent(userId, eventId, changes ?? {});
  refresh(userId);
  if (result.errors) return { errors: result.errors };
  if (result.notFound) return { notFound: true };
  return { ok: true };
}

export async function removeEvent(eventId) {
  const userId = await currentUserId();
  const result = await deleteEvent(userId, eventId);
  refresh(userId);
  return result;
}
