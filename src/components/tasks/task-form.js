// Shared by the add bar and the edit form on the Tasks page. Runs in the browser.
import { dayString } from "@/lib/utils/dates";

// A notification time without a due day means the next time the clock shows it:
// today, or tomorrow if it has already passed. Only the browser knows the user's
// clock for sure, so it's worked out here.
export function dayForTime(time) {
  const now = new Date().toTimeString().slice(0, 5); // "14:05"
  return time >= now ? dayString() : dayString(1);
}

export const NOTES_MAX = 5000;
