"use server";
// Server actions for the account part of the Settings page.
//
// Changing the password and deleting the account ask for proof that it's really
// you, not just someone at your unlocked laptop (see proveItsYou below).
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireUserId, userTag } from "@/lib/auth/dal";
import { clientIp } from "@/lib/auth/client-ip";
import { NameSchema, NewPasswordSchema } from "@/lib/auth/definitions";
import { createSession, deleteSession, getSession } from "@/lib/auth/session";
import { giveBackPasswordTry, takePasswordTry } from "@/lib/data/attempts";
import { eventsTag } from "@/lib/data/events";
import { habitsTag } from "@/lib/data/habits";
import { notesTag } from "@/lib/data/notes";
import { setTasksMessage } from "@/lib/data/remind-time";
import { remindersTag } from "@/lib/data/reminders";
import { tasksTag } from "@/lib/data/tasks";
import { checkPassword, deleteUser, getAccount, renameUser, setPassword, setTimeZone } from "@/lib/data/users";
import { isTimeZone } from "@/lib/utils/dates";

const RECENT = 10 * 60; // seconds

async function currentUserId() {
  const userId = await requireUserId();
  if (!userId) redirect("/login");
  return userId;
}

export async function changeName(prevState, formData) {
  const userId = await currentUserId();
  const parsed = NameSchema.safeParse(formData.get("name"));
  if (!parsed.success) return { errors: { name: parsed.error.issues.map((i) => i.message) } };

  await renameUser(userId, parsed.data);
  updateTag(userTag(userId)); // the name in the sidebar changes too
  return { ok: true };
}

// Sent by the browser when its time zone isn't the one saved (SaveTimeZone.jsx).
export async function saveTimeZone(timeZone) {
  const userId = await currentUserId();
  if (!isTimeZone(timeZone)) return;
  await setTimeZone(userId, timeZone);
  updateTag(userTag(userId));
}

// The daily message about tasks: "18:30" or "off". Returns { ok } or { error }.
export async function changeTasksMessage(value) {
  const userId = await currentUserId();
  const result = await setTasksMessage(userId, value);
  updateTag(userTag(userId));
  return result;
}

// Changes the password, or adds the first one to an account that only uses Google.
export async function changePassword(prevState, formData) {
  const userId = await currentUserId();

  const typed = formData.get("password");
  const parsed = NewPasswordSchema.safeParse(typed);
  const errors = {};
  if (!parsed.success) errors.password = parsed.error.issues.map((i) => i.message);
  if (typed !== formData.get("confirmPassword")) errors.confirmPassword = ["The passwords don't match."];
  if (Object.keys(errors).length > 0) return { errors };

  const refused = await proveItsYou(userId, formData);
  if (refused) return refused;

  // Logs out every device, then logs this one in again.
  await setPassword(userId, parsed.data);
  await createSession(userId);
  updateTag(userTag(userId));
  return { ok: true, savedAt: Date.now() };
}

export async function deleteAccount(prevState, formData) {
  const userId = await currentUserId();
  const refused = await proveItsYou(userId, formData);
  if (refused) return refused;

  await deleteUser(userId);
  // Forget the lists the server was keeping ready, too.
  for (const tag of [userTag, tasksTag, eventsTag, remindersTag, notesTag, habitsTag]) updateTag(tag(userId));
  await deleteSession();
  redirect("/");
}

// Returns null if it's fine to go on, or what the form should show.
//   - With a password: it must be right, with the same limit on guesses as the login page.
//   - Google only: the login must be fresh, so we send people to Google once more.
async function proveItsYou(userId, formData) {
  const { email, hasPassword } = await getAccount(userId);
  if (!hasPassword) {
    const { iat } = await getSession(); // when this login was made, in seconds
    return Date.now() / 1000 - iat < RECENT ? null : { signInAgain: true };
  }

  const ip = await clientIp();
  const tooMany = await takePasswordTry(email, ip);
  if (tooMany) return { errors: { currentPassword: [tooMany] } };
  if (!(await checkPassword(userId, String(formData.get("currentPassword") ?? "")))) {
    return { errors: { currentPassword: ["Wrong password."] } };
  }
  await giveBackPasswordTry(email, ip);
  return null;
}
