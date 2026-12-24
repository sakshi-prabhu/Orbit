"use server";
// Server actions for the Habits page. Same three steps as actions/tasks.js:
//   1. find out who is logged in (never trusting an id from the browser),
//   2. call the data layer (src/lib/data/habits.js),
//   3. call updateTag() so the page re-renders with fresh data.
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createHabit, deleteHabit, habitsTag, updateHabit } from "@/lib/data/habits";

async function currentUserId() {
  const userId = await requireUserId();
  if (!userId) redirect("/login");
  return userId;
}

// Used by the "add habit" form (through useActionState, hence prevState).
export async function addHabit(prevState, formData) {
  const userId = await currentUserId();
  const result = await createHabit(userId, { name: formData.get("name"), remindTime: formData.get("remindTime") ?? undefined });
  if (result.errors) return { errors: result.errors };

  updateTag(habitsTag(userId));
  return { ok: true };
}

// changeHabit(id, changes): changes is one of
//   { day, done }   tick or untick a day
//   { name, remindTime }   rename, change the notification time ("" = none), or both
//   { archived }    archive or bring back
export async function changeHabit(habitId, changes) {
  const userId = await currentUserId();
  const result = await updateHabit(userId, habitId, changes);
  updateTag(habitsTag(userId));
  return result;
}

export async function removeHabit(habitId) {
  const userId = await currentUserId();
  const result = await deleteHabit(userId, habitId);
  updateTag(habitsTag(userId));
  return result;
}
