// Date helpers for the assistant. It runs on the server but talks about the
// user's days and times, so the browser tells us its time zone.

// The day ("2026-12-20") and time ("14:05") of an exact moment, in that time zone.
export const dayIn = (moment, timeZone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(moment));

export const timeIn = (moment, timeZone) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(moment));

// "2026-12-20" -> "Sunday 2026-12-20". Models are bad at working out weekdays, so we always write them.
export const withWeekday = (day) =>
  `${new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long" }).format(new Date(`${day}T00:00:00Z`))} ${day}`;
