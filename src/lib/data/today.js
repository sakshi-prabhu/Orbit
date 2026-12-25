// Everything the greeting on the Today page needs to sum up the day, loaded at once.
//
// The server doesn't know the user's time zone, so it can't tell which day is
// "today" for them. It sends a little more than needed (events from yesterday to
// tomorrow, all open tasks and reminders), and the browser picks out today with
// pickToday() in src/lib/utils/today.js.
import "server-only";
import { listEvents } from "@/lib/data/events";
import { listHabits } from "@/lib/data/habits";
import { listReminders } from "@/lib/data/reminders";
import { listTasks } from "@/lib/data/tasks";
import { dayString } from "@/lib/utils/dates";

// Call `await io()` before this in a page: it reads the clock.
export async function loadToday(userId) {
  const [tasks, events, reminders, habits] = await Promise.all([
    listTasks(userId),
    listEvents(userId, dayString(-1), dayString(1)), // listEvents adds one more day on each side
    listReminders(userId),
    listHabits(userId),
  ]);
  return {
    tasks, // the browser keeps the ones due by today, and those ticked off today
    events,
    reminders: reminders.filter((r) => !r.sent),
    unanswered: reminders.filter((r) => r.state === "ringing" || r.state === "missed"),
    habits: habits.filter((h) => !h.archived),
  };
}
