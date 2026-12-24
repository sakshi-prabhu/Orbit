// Picks out "today" from what loadToday() sent, and writes the greeting.
// Runs in the browser, because only the browser knows the user's time zone.
import { localDayOf } from "@/lib/utils/dates";

// What's on for `today` ("YYYY-MM-DD", the user's own day).
export function pickToday({ tasks, events, reminders, habits }, today) {
  return {
    // Open tasks due today or earlier (overdue first, as listTasks sorts them),
    // plus tasks ticked off today, so ticking one doesn't make it vanish.
    tasks: tasks.filter(
      (t) => t.dueDate && t.dueDate <= today && (!t.done || (t.completedAt && localDayOf(new Date(t.completedAt)) === today))
    ),
    events: events
      .filter((e) => {
        const first = e.allDay ? e.start.slice(0, 10) : localDayOf(new Date(e.start));
        const last = e.allDay ? e.end.slice(0, 10) : localDayOf(new Date(e.end));
        return first <= today && today <= last;
      })
      .sort((a, b) => (a.allDay !== b.allDay ? (a.allDay ? -1 : 1) : a.start < b.start ? -1 : 1)),
    // Still to come today. (Ones due earlier today have been sent already.)
    // Not the calendar's own notifications: those events are listed above.
    reminders: reminders.filter((r) => !r.eventId && localDayOf(new Date(r.remindAt)) === today),
    habits: habits.map((h) => ({ ...h, doneToday: h.completions.includes(today) })),
  };
}

// "Good morning" until 12, "Good afternoon" until 17, then "Good evening".
// Before 5 in the morning it's still evening, for night owls.
export function greetingFor(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

// "Sakshi Prabhu" -> "Sakshi"; "sakshi" -> "Sakshi".
export function firstName(name = "") {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

// One friendly line about the day, e.g.
// "Today you have 2 tasks, 1 event and 3 habits to tick off."
export function summarize(day) {
  const openTasks = day.tasks.filter((t) => !t.done).length;
  const habitsLeft = day.habits.filter((h) => !h.doneToday).length;
  const parts = [
    count(openTasks, "task"),
    count(day.events.length, "event"),
    count(day.reminders.length, "reminder"),
  ].filter(Boolean);

  if (parts.length === 0 && habitsLeft === 0) {
    return day.habits.length > 0 ? "Your day is clear and every habit is done. Nice work! 🎉" : "Your day is clear so far.";
  }
  const habits = habitsLeft > 0 ? `${count(habitsLeft, "habit")} to tick off` : null;
  if (parts.length === 0) return `Your day is clear, with ${habits}.`;
  return `Today you have ${list(habits ? [...parts, habits] : parts)}.`;
}

const count = (n, word) => (n > 0 ? `${n} ${word}${n === 1 ? "" : "s"}` : null);
const list = (items) => (items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
