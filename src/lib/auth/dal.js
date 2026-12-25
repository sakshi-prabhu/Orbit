// Data Access Layer: the one place that answers "who is logged in?".
// Pages, API routes and server actions ask here instead of reading cookies themselves,
// so the rules live in one file.
import "server-only";
import { redirect } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";
import { connectDB } from "@/lib/db/connect";
import User from "@/models/User";
import { getSession } from "./session";

export const userTag = (userId) => `user:${userId}`;

// The logged-in user from the database, or null. A valid cookie isn't enough:
// the account may have been deleted, or its password changed, on another device.
async function findSessionUser() {
  const session = await getSession();
  if (!session) return null;
  await connectDB();
  const user = await User.findById(session.userId).select("name email sessionsFrom timeZone tasksMessage").lean();
  if (!user || (user.sessionsFrom && session.iat * 1000 < user.sessionsFrom.getTime())) return null;
  return user;
}

// For pages and components: returns { id, name, email, timeZone, tasksMessage }, or sends you to /login.
//
// "use cache: private" remembers the answer for this browser only (never shared
// between users), so moving between pages doesn't hit the database every time.
// Anything that calls this must sit inside a <Suspense> boundary, because it
// depends on the request's cookie.
export async function getCurrentUser() {
  "use cache: private";
  cacheLife("minutes");

  const user = await findSessionUser();
  if (!user) redirect("/login");
  cacheTag(userTag(user._id.toString()));

  // Send only what the page needs, as plain text (no Mongoose objects).
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    timeZone: user.timeZone ?? null,
    tasksMessage: user.tasksMessage ?? null, // null = the usual time (see lib/data/remind-time.js)
  };
}

// For API routes and server actions: returns the user id, or null if not logged in.
// They answer with an error themselves instead of redirecting, e.g.
//   const userId = await requireUserId();
//   if (!userId) return Response.json({ error: "Not logged in" }, { status: 401 });
export async function requireUserId() {
  const user = await findSessionUser();
  return user ? user._id.toString() : null;
}
