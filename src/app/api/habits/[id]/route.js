// /api/habits/<id>: change or delete one habit.
//   PATCH  /api/habits/<id>   body: any of { name, remindTime, archived }, or { day, done } to tick a day -> { habit }
//   DELETE /api/habits/<id>   -> 204 (no body)
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { deleteHabit, habitsTag, updateHabit } from "@/lib/data/habits";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });
const notFound = () => Response.json({ error: "Habit not found" }, { status: 404 });

export async function PATCH(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await updateHabit(userId, id, body);
  if (result.notFound) return notFound();
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(habitsTag(userId), { expire: 0 });
  return Response.json({ habit: result.habit });
}

export async function DELETE(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const result = await deleteHabit(userId, id);
  if (result.notFound) return notFound();

  revalidateTag(habitsTag(userId), { expire: 0 });
  return new Response(null, { status: 204 });
}
