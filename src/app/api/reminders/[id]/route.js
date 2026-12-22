// /api/reminders/<id>: change or delete one reminder.
//   PATCH  /api/reminders/<id>   body: any of { message, remindAt } -> { reminder }
//          Only your own reminders that haven't been sent yet; an event's
//          reminder changes with its event. Anything else is a 404.
//   DELETE /api/reminders/<id>   -> 204 (no body)
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { deleteReminder, remindersTag, updateReminder } from "@/lib/data/reminders";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });
const notFound = () => Response.json({ error: "Reminder not found" }, { status: 404 });

export async function PATCH(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await updateReminder(userId, id, body);
  if (result.notFound) return notFound();
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(remindersTag(userId), { expire: 0 });
  return Response.json({ reminder: result.reminder });
}

export async function DELETE(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const result = await deleteReminder(userId, id);
  if (result.notFound) return notFound();

  revalidateTag(remindersTag(userId), { expire: 0 });
  return new Response(null, { status: 204 });
}
