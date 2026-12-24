// Notifications for habits and tasks. The timer runs this every minute
// (/api/cron/send-reminders). Each one is sent once, not repeated like a reminder:
//   - a habit with a time: every day at that time, unless it's already ticked;
//   - a task with a time: on its due day at that time, unless it's done;
//   - tasks due today without a time: all in one message at 9 am.
//
// Habits and tasks store plain days and times ("2026-12-24", "07:30"), so we need
// each user's time zone to know when that is. The browser saves it (SaveTimeZone.jsx).
import "server-only";
import { connectDB } from "@/lib/db/connect";
import Habit from "@/models/Habit";
import Task from "@/models/Task";
import User from "@/models/User";
import { dayIn, timeIn } from "@/lib/utils/dates";
import { pushToUser } from "./send";

const MORNING = "09:00";
const MORNING_ENDS = "09:10"; // so a task added at 9:30 doesn't set it off straight away
// If the timer was off for a while, things up to an hour late are still sent.
const LATE_MS = 60 * 60_000;

export async function sendDailyNotifications() {
  await connectDB();
  const now = Date.now();
  let sent = 0;
  for (const timeZone of await User.distinct("timeZone")) {
    if (!timeZone) continue;
    const userIds = await User.distinct("_id", { timeZone });
    for (const window of windows(now, timeZone)) {
      sent += await sendHabits(userIds, window);
      sent += await sendTimedTasks(userIds, window);
      if (window.to >= MORNING && window.to <= MORNING_ENDS) sent += await sendMorningTasks(userIds, window.day);
    }
  }
  return sent;
}

// The last hour as { day, from, to } in that time zone: times after `from`, up to
// and including `to`. Just after midnight it's two pieces, because the end of
// yesterday still counts.
function windows(now, timeZone) {
  const start = { day: dayIn(now - LATE_MS, timeZone), time: timeIn(now - LATE_MS, timeZone) };
  const end = { day: dayIn(now, timeZone), time: timeIn(now, timeZone) };
  if (start.day === end.day) return [{ day: end.day, from: start.time, to: end.time }];
  return [
    { day: start.day, from: start.time, to: "23:59" },
    { day: end.day, from: "", to: end.time }, // "" comes before "00:00"
  ];
}

// `notifiedOn` remembers the day something was last sent. Changing it only if it isn't
// that day yet means that two timers running at once can't both send it.
async function claim(Model, id, day, field = "notifiedOn") {
  const { modifiedCount } = await Model.updateOne({ _id: id, [field]: { $ne: day } }, { $set: { [field]: day } }, { timestamps: false });
  return modifiedCount === 1;
}

async function sendHabits(userIds, { day, from, to }) {
  const habits = await Habit.find({
    userId: { $in: userIds },
    remindTime: { $gt: from, $lte: to },
    archived: false,
    notifiedOn: { $ne: day },
    completions: { $ne: day }, // not ticked for that day
  }).lean();
  let sent = 0;
  for (const habit of habits) {
    if (!(await claim(Habit, habit._id, day))) continue;
    const id = habit._id.toString();
    await pushToUser(habit.userId, { title: "Orbit habit", body: `Time for: ${habit.name}`, url: "/habits", tag: id }, id);
    sent++;
  }
  return sent;
}

async function sendTimedTasks(userIds, { day, from, to }) {
  const tasks = await Task.find({
    userId: { $in: userIds },
    dueDate: day,
    remindTime: { $gt: from, $lte: to },
    done: false,
    notifiedOn: { $ne: day },
  }).lean();
  let sent = 0;
  for (const task of tasks) {
    if (!(await claim(Task, task._id, day))) continue;
    const id = task._id.toString();
    await pushToUser(task.userId, { title: "Orbit task", body: `Due today: ${task.title}`, url: "/tasks", tag: id }, id);
    sent++;
  }
  return sent;
}

async function sendMorningTasks(userIds, day) {
  const tasks = await Task.find({ userId: { $in: userIds }, dueDate: day, remindTime: null, done: false }) // null also matches "no time"
    .sort({ createdAt: 1 })
    .lean();
  const byUser = new Map();
  for (const task of tasks) {
    const userId = task.userId.toString();
    byUser.set(userId, [...(byUser.get(userId) ?? []), task]);
  }
  let sent = 0;
  for (const [userId, due] of byUser) {
    if (!(await claim(User, userId, day, "tasksNotifiedOn"))) continue;
    const names = due.slice(0, 3).map((t) => t.title).join(", ");
    const more = due.length > 3 ? ` and ${due.length - 3} more` : "";
    await pushToUser(
      userId,
      { title: due.length === 1 ? "1 task due today" : `${due.length} tasks due today`, body: names + more, url: "/tasks", tag: "orbit-tasks-today" },
      "orbit-tasks-today"
    );
    sent++;
  }
  return sent;
}
