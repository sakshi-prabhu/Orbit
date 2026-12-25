// Accounts: signing in with Google, and what the Settings page can change.
import "server-only";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db/connect";
import User from "@/models/User";
import AssistantUsage from "@/models/AssistantUsage";
import Event from "@/models/Event";
import Habit from "@/models/Habit";
import Note from "@/models/Note";
import PushSubscription from "@/models/PushSubscription";
import Reminder from "@/models/Reminder";
import Task from "@/models/Task";
import { TASKS_MESSAGE_DEFAULT } from "./remind-time";

// Everything that belongs to a user. A new model with a userId must be added here,
// or its rows are left behind when someone deletes their account.
const OWNED = [Task, Event, Reminder, Note, Habit, PushSubscription, AssistantUsage];

// Returns one of:
//   { user }                 log them in (found, or a new account just made)
//   { needsPassword: true }  this email has a password account that isn't connected yet
//   { conflict: true }       this email's account is connected to another Google account
//
// Why ask for the password instead of connecting by email alone? Orbit doesn't
// check that an email is really yours when you sign up with a password. Someone
// could sign up with your email first, wait for you to use Google, and then read
// everything you save. The password proves both are the same person.
export async function findOrCreateGoogleUser({ googleId, email, name }) {
  await connectDB();

  const connected = await User.findOne({ googleId });
  if (connected) return { user: connected };

  const sameEmail = await User.findOne({ email });
  if (sameEmail) return sameEmail.googleId ? { conflict: true } : { needsPassword: true };

  try {
    return { user: await User.create({ googleId, email, name }) };
  } catch (err) {
    // 11000 = "duplicate key": two sign-ins at the same moment, and the other one made it.
    const user = err.code === 11000 && (await User.findOne({ googleId }));
    if (user) return { user };
    throw err;
  }
}

// Connects Google to a password account. Returns the user, or null if the password is wrong.
export async function connectGoogleUser({ googleId, email }, password) {
  await connectDB();
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) return null;
  // Only if it still isn't connected to anything.
  return User.findOneAndUpdate(
    { _id: user._id, googleId: { $exists: false } },
    { googleId },
    { returnDocument: "after" }
  );
}

// --- The Settings page -----------------------------------------------------------

// { name, email, hasPassword, hasGoogle, tasksMessage }, or null if there's no such user.
export async function getAccount(userId) {
  await connectDB();
  const user = await User.findById(userId).select("name email googleId tasksMessage +passwordHash").lean();
  if (!user) return null;
  return {
    name: user.name,
    email: user.email,
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleId),
    tasksMessage: user.tasksMessage ?? TASKS_MESSAGE_DEFAULT,
  };
}

export async function renameUser(userId, name) {
  await connectDB();
  await User.updateOne({ _id: userId }, { $set: { name } });
}

export async function setTimeZone(userId, timeZone) {
  await connectDB();
  await User.updateOne({ _id: userId }, { $set: { timeZone } });
}

export async function checkPassword(userId, password) {
  await connectDB();
  const user = await User.findById(userId).select("+passwordHash").lean();
  return Boolean(user?.passwordHash) && bcrypt.compare(password, user.passwordHash);
}

// Also ends every login made before now. The caller logs this browser in again.
export async function setPassword(userId, password) {
  const passwordHash = await bcrypt.hash(password, 10);
  // Whole seconds, like the time in the login cookie, so the new login isn't "too old".
  const sessionsFrom = new Date(Math.floor(Date.now() / 1000) * 1000);
  await connectDB();
  await User.updateOne({ _id: userId }, { $set: { passwordHash, sessionsFrom } });
}

// The user goes after their data: if something fails halfway, they can still log
// in and try again. Then once more, for anything another device saved meanwhile.
export async function deleteUser(userId) {
  await connectDB();
  const deleteData = () => Promise.all(OWNED.map((model) => model.deleteMany({ userId })));
  await deleteData();
  await User.deleteOne({ _id: userId });
  await deleteData();
}
