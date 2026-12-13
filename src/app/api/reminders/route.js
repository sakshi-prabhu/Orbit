// /api/reminders: reminders as JSON, for anything that isn't the Reminders page
// (later: the assistant, a phone app...).
//   GET  /api/reminders   -> { reminders: [...] }  (upcoming first, then sent)
//   POST /api/reminders   body { message, remindAt } -> 201 { reminder }
//        remindAt is an exact timestamp, e.g. "2026-12-13T12:30:00.000Z".
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createReminder, listReminders, remindersTag } from "@/lib/data/reminders";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  return Response.json({ reminders: await listReminders(userId) });
}

export async function POST(request) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await createReminder(userId, body);
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(remindersTag(userId), { expire: 0 });
  return Response.json({ reminder: result.reminder }, { status: 201 });
}
