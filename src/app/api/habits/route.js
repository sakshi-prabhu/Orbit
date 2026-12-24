// /api/habits: habits as JSON, for anything that isn't the Habits page
// (the assistant later, scripts, or testing with curl).
//   GET  /api/habits   -> { habits: [...] }
//   POST /api/habits   body { name, remindTime? } -> 201 { habit }
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createHabit, habitsTag, listHabits } from "@/lib/data/habits";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  return Response.json({ habits: await listHabits(userId) });
}

export async function POST(request) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await createHabit(userId, body);
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(habitsTag(userId), { expire: 0 });
  return Response.json({ habit: result.habit }, { status: 201 });
}
