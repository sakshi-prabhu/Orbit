// Data Access Layer: the one place that answers "who is logged in?".
// Pages, API routes and server actions ask here instead of reading cookies themselves,
// so the rules live in one file.
import "server-only";
import { redirect } from "next/navigation";
import { cacheLife } from "next/cache";
import { connectDB } from "@/lib/db/connect";
import User from "@/models/User";
import { getSessionUserId } from "./session";

// For pages and components: returns { id, name, email }, or sends you to /login.
//
// "use cache: private" remembers the answer for this browser only (never shared
// between users), so moving between pages doesn't hit the database every time.
// Anything that calls this must sit inside a <Suspense> boundary, because it
// depends on the request's cookie.
export async function getCurrentUser() {
  "use cache: private";
  cacheLife("minutes");

  const userId = await getSessionUserId();
  if (!userId) redirect("/login");

  await connectDB();
  const user = await User.findById(userId).select("name email").lean();
  if (!user) redirect("/login");

  // Send only what the page needs, as plain text (no Mongoose objects).
  return { id: user._id.toString(), name: user.name, email: user.email };
}

// For API routes and server actions: returns the user id, or null if not logged in.
// They answer with an error themselves instead of redirecting, e.g.
//   const userId = await requireUserId();
//   if (!userId) return Response.json({ error: "Not logged in" }, { status: 401 });
export async function requireUserId() {
  return getSessionUserId();
}
