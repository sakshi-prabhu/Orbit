// A small signed pass inside each ringing reminder's notification. It allows one
// thing: stopping that one reminder. The Done and Snooze buttons send it back, so
// they work without a login. It holds no `userId` field, so it can't be used as a
// login cookie, and a login cookie can't be used as a pass.
import "server-only";
import { decrypt, encrypt } from "@/lib/auth/session";

export const makeStopToken = (owner, reminderId) => encrypt({ stopReminder: reminderId, owner }, "1d");

// Returns the owner's id, or null if the pass is wrong, expired or for another reminder.
export async function readStopToken(token, reminderId) {
  if (typeof token !== "string") return null;
  const pass = await decrypt(token);
  return pass?.stopReminder === reminderId ? pass.owner : null;
}
