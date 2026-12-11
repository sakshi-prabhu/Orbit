// Small date helpers shared by the browser and the server.

// A day as "YYYY-MM-DD" text, in the local time zone of whoever runs this.
// offsetDays: 0 = today, 1 = tomorrow, -1 = yesterday.
export function dayString(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
