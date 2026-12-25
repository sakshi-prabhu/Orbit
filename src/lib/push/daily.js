// Notifications for habits and tasks. The timer runs this every minute
// (/api/cron/send-reminders). Each one is sent once, not repeated like a reminder:
//   - a habit with a time: every day at that time, unless it's already ticked;
//   - a task with a time: on its due day at that time, unless it's done;
//   - the daily message: tasks due today without a time, and overdue ones, all in one.
//     It comes at 9 am unless the user picked another time or turned it off (Settings).
//
// Habits and tasks store plain days and times ("2026-12-24", "07:30"), so we need
// each user's time zone to know when that is. The browser saves it (SaveTimeZone.jsx).
import "server-only";
import { connectDB } from "@/lib/db/connect";
import Habit from "@/models/Habit";
import Task from "@/models/Task";
import User from "@/models/User";
import { TASKS_MESSAGE_DEFAULT } from "@/lib/data/remind-time";
import { dayIn, timeIn } from "@/lib/utils/dates";
import { pushToUser } from "./send";

// If the timer was off for a while, things up to an hour late are still sent.
const LATE_MS = 60 * 60_000;
// The daily message only up to 10 minutes: otherwise adding a task at 9:30 would set it off.
const MESSAGE_LATE_MS = 10 * 60_000;

export async function sendDailyNotifications() {
  await connectDB();
  const now = Date.now();
  let sent = 0;
  for (const timeZone of await User.distinct("timeZone")) {
    if (!timeZone) continue;
    const users = await User.find({ timeZone }).select("tasksMessage").lean();
    const userIds = users.map((u) => u._id);
    for (const window of windows(now, timeZone, LATE_MS)) {
      sent += await sendHabits(userIds, window);
      sent += await sendTimedTasks(userIds, window);
    }
    for (const { day, from, to } of windows(now, timeZone, MESSAGE_LATE_MS)) {
      const isNow = ({ tasksMessage: time = TASKS_MESSAGE_DEFAULT }) => time !== "off" && time > from && time <= to;
      const ids = users.filter(isNow).map((u) => u._id);
      if (ids.length > 0) sent += await sendDailyMessage(ids, day);
    }
  }
  return sent;
}

// The last hour (or other length) as { day, from, to } in that time zone: times after `from`, up to
// and including `to`. Just after midnight it's two pieces, because the end of
// yesterday still counts.
function windows(now, timeZone, length) {
  const start = { day: dayIn(now - length, timeZone), time: timeIn(now - length, timeZone) };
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

async function sendDailyMessage(userIds, day) {
  const tasks = await Task.find({
    userId: { $in: userIds },
    done: false,
    // Due today with a time of its own: that one notifies by itself. (null also matches "no time".)
    $or: [{ dueDate: day, remindTime: null }, { dueDate: { $lt: day } }],
  })
    .sort({ dueDate: -1, createdAt: 1 }) // today's first, then the overdue ones
    .lean();
  const byUser = new Map();
  for (const task of tasks) {
    const userId = task.userId.toString();
    byUser.set(userId, [...(byUser.get(userId) ?? []), task]);
  }
  let sent = 0;
  for (const [userId, list] of byUser) {
    if (!(await claim(User, userId, day, "tasksNotifiedOn"))) continue;
    const names = list.slice(0, 3).map((t) => t.title).join(", ");
    const more = list.length > 3 ? ` and ${list.length - 3} more` : "";
    await pushToUser(
      userId,
      { title: messageTitle(list, day), body: names + more, url: "/tasks", tag: "orbit-tasks-today" },
      "orbit-tasks-today"
    );
    sent++;
  }
  return sent;
}

// "2 tasks due today, 1 overdue" / "1 task due today" / "3 overdue tasks"
function messageTitle(list, day) {
  const today = list.filter((t) => t.dueDate === day).length;
  const overdue = list.length - today;
  if (today === 0) return overdue === 1 ? "1 overdue task" : `${overdue} overdue tasks`;
  return `${today} ${today === 1 ? "task" : "tasks"} due today${overdue > 0 ? `, ${overdue} overdue` : ""}`;
}
