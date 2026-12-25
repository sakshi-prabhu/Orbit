// The choices for an event's notification in the event form. The assistant can
// also set other times; the form then shows that one as an extra choice.
// `minutes` = how long before the event starts (1440 = 1 day).
export const REMIND_OPTIONS = [
  { minutes: 0, label: "When it starts" },
  { minutes: 5, label: "5 minutes before" },
  { minutes: 10, label: "10 minutes before" },
  { minutes: 15, label: "15 minutes before" },
  { minutes: 30, label: "30 minutes before" },
  { minutes: 60, label: "1 hour before" },
  { minutes: 1440, label: "1 day before" },
];
