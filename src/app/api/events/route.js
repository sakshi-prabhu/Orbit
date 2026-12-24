// /api/events: events as JSON, for anything that isn't the Calendar page.
//   GET  /api/events?from=2026-12-01&to=2026-12-31   -> { events: [...] }
//   POST /api/events   body { title, start, end, allDay?, description?, color?, remindBefore?, remindAt? } -> 201 { event }
// (See src/lib/data/events.js for how start and end are written.)
import { revalidateTag } from "next/cache";
import { remindersTag } from "@/lib/data/reminders";
import { requireUserId } from "@/lib/auth/dal";
import { createEvent, eventsTag, listEvents } from "@/lib/data/events";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();

  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  if (!DAY.test(from ?? "") || !DAY.test(to ?? "") || from > to) {
    return Response.json({ error: "Give ?from= and ?to= as YYYY-MM-DD days" }, { status: 400 });
  }
  return Response.json({ events: await listEvents(userId, from, to) });
}

export async function POST(request) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await createEvent(userId, body);
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(eventsTag(userId), { expire: 0 });
  revalidateTag(remindersTag(userId), { expire: 0 });
  return Response.json({ event: result.event }, { status: 201 });
}
