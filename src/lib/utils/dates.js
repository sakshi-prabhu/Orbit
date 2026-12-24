// Small date helpers shared by the browser and the server.
//
// Days are passed around as "YYYY-MM-DD" text and months as "YYYY-MM" text.
// Plain text has no time zone, so a day can't slip to the day before.

const pad = (n) => String(n).padStart(2, "0");

// A day as "YYYY-MM-DD" text, in the local time zone of whoever runs this.
// offsetDays: 0 = today, 1 = tomorrow, -1 = yesterday.
export function dayString(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return localDayOf(d);
}

// The local "YYYY-MM-DD" day that a Date falls on.
export function localDayOf(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 9 am on a day, in the local time zone, as an exact ISO time: when all-day
// events notify. Only call it in the browser, which knows the user's time zone.
export const morningOf = (day) => new Date(`${day}T09:00`).toISOString();

// "2026-12-30" + 3 days -> "2027-01-02".
// The maths is done in UTC, which has no daylight-saving jumps, so it's exact.
export function addDays(day, n) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// "2026-12" + 1 -> "2027-01", "2026-12" - 1 -> "2026-11".
export function shiftMonth(month, n) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

// Is this text a real "YYYY-MM" month?
export function isMonth(text) {
  return typeof text === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
}

// Weeks start on Monday. Change to 0 for Sunday.
export const WEEK_STARTS_ON = 1;

// Every day shown on a month's calendar grid: whole weeks, from the week the
// month starts in to the week it ends in (so 35 or 42 days, sometimes 28).
export function monthGridDays(month) {
  const first = `${month}-01`;
  const weekday = new Date(`${first}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const start = addDays(first, -((weekday - WEEK_STARTS_ON + 7) % 7));
  const lastOfMonth = addDays(`${shiftMonth(month, 1)}-01`, -1);

  const days = [];
  for (let day = start; day <= lastOfMonth || days.length % 7 !== 0; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

// "2026-12" -> "December 2026"
export function monthLabel(month) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// "Today, 18:00" / "Tomorrow, 09:00" / "Mon 15 Dec, 09:00", in the user's own time zone.
export function describeWhen(iso) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const day = localDayOf(date);
  if (day === dayString()) return `Today, ${time}`;
  if (day === dayString(1)) return `Tomorrow, ${time}`;
  if (day === dayString(-1)) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

// --- For the server, which has to be told the user's time zone ---

// The day ("2026-12-20") and time ("14:05") of an exact moment, in that time zone.
export const dayIn = (moment, timeZone) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(moment));

export const timeIn = (moment, timeZone) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(moment));

// Is this a real time zone name, like "Asia/Kolkata"?
export function isTimeZone(name) {
  if (typeof name !== "string") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}
