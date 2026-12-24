// POST /api/reminders/<id>/stop   body { token, action: "done" | "snooze" } -> 204
// Used by the buttons on a notification (public/sw.js). Instead of a login it needs
// the pass that came inside that notification (src/lib/push/stop-token.js).
import { revalidateTag } from "next/cache";
import { remindersTag, stopReminder } from "@/lib/data/reminders";
import { readStopToken } from "@/lib/push/stop-token";

export async function POST(request, { params }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const userId = await readStopToken(body?.token, id);
  if (!userId) return Response.json({ error: "Not allowed" }, { status: 401 });
  if (body.action !== "done" && body.action !== "snooze") return Response.json({ error: "action must be done or snooze" }, { status: 400 });

  const result = await stopReminder(userId, id, body.action);
  if (result.notFound) return Response.json({ error: "Reminder not found" }, { status: 404 });
  revalidateTag(remindersTag(userId), { expire: 0 });
  return new Response(null, { status: 204 });
}
