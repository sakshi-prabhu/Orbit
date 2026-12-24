"use server";
// Server actions for the Reminders page. Same three steps as actions/tasks.js:
//   1. find out who is logged in (never trusting an id from the browser),
//   2. call the data layer (src/lib/data/reminders.js) or the push code (src/lib/push/send.js),
//   3. call updateTag() so the page re-renders with fresh data.
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createReminder, deleteReminder, remindersTag, stopReminder, updateReminder } from "@/lib/data/reminders";
import { pushToUser, removeSubscription, saveSubscription } from "@/lib/push/send";

async function currentUserId() {
  const userId = await requireUserId();
  if (!userId) redirect("/login");
  return userId;
}

// addReminder({ message, remindAt }): remindAt is an ISO timestamp made by the browser.
export async function addReminder(input) {
  const userId = await currentUserId();
  const result = await createReminder(userId, input ?? {});
  if (result.errors) return { errors: result.errors };

  updateTag(remindersTag(userId));
  return { ok: true };
}

// editReminder(id, { message?, remindAt? }): only the fields that changed.
// Returns { ok }, { errors }, or { notFound } (already sent, or deleted).
export async function editReminder(reminderId, changes) {
  const userId = await currentUserId();
  const result = await updateReminder(userId, reminderId, changes);
  updateTag(remindersTag(userId)); // even on notFound: the page then shows it as sent
  if (result.errors) return { errors: result.errors };
  if (result.notFound) return { notFound: true };
  return { ok: true };
}

export async function removeReminder(reminderId) {
  const userId = await currentUserId();
  const result = await deleteReminder(userId, reminderId);
  updateTag(remindersTag(userId));
  return result;
}

// Done or Snooze on a ringing or missed reminder. action: "done" | "snooze".
export async function answerReminder(reminderId, action) {
  const userId = await currentUserId();
  const result = await stopReminder(userId, reminderId, action === "snooze" ? "snooze" : "done");
  updateTag(remindersTag(userId));
  return result;
}

// --- Push notifications on this device -----------------------------------------
// These don't change what the page shows, so no updateTag().

// Called with sub.toJSON() after the browser subscribes.
export async function savePushSubscription(subscription) {
  const userId = await currentUserId();
  return saveSubscription(userId, subscription);
}

export async function removePushSubscription(endpoint) {
  const userId = await currentUserId();
  await removeSubscription(userId, endpoint);
  return { ok: true };
}

// The "Send a test" button. Returns how many of your devices got it.
export async function sendTestPush() {
  const userId = await currentUserId();
  const delivered = await pushToUser(userId, {
    title: "Orbit",
    body: "Notifications are working 🎉",
    url: "/reminders",
    tag: "orbit-test",
  });
  return { delivered };
}
