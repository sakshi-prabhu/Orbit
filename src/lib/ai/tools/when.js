// Date helpers for the assistant. It runs on the server but talks about the
// user's days and times, so the browser tells us its time zone.

export { dayIn, timeIn } from "@/lib/utils/dates";

// "2026-12-20" -> "Sunday 2026-12-20". Models are bad at working out weekdays, so we always write them.
export const withWeekday = (day) =>
  `${new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long" }).format(new Date(`${day}T00:00:00Z`))} ${day}`;
