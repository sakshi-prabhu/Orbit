// /api/reminders/<id>
//   DELETE /api/reminders/<id>   -> 204 (no body)
// (No PUT: to change a reminder, delete it and make a new one.)
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { deleteReminder, remindersTag } from "@/lib/data/reminders";

export async function DELETE(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return Response.json({ error: "Not logged in" }, { status: 401 });
  const { id } = await params;

  const result = await deleteReminder(userId, id);
  if (result.notFound) return Response.json({ error: "Reminder not found" }, { status: 404 });

  revalidateTag(remindersTag(userId), { expire: 0 });
  return new Response(null, { status: 204 });
}
