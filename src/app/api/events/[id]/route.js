// /api/events/<id>: replace or delete one event.
//   PUT    /api/events/<id>   body: the whole event, like POST /api/events -> { event }
//   DELETE /api/events/<id>   -> 204 (no body)
// PUT (not PATCH) because start, end and allDay only make sense together,
// so you always send the full event.
import { revalidateTag } from "next/cache";
import { remindersTag } from "@/lib/data/reminders";
import { requireUserId } from "@/lib/auth/dal";
import { deleteEvent, eventsTag, updateEvent } from "@/lib/data/events";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });
const notFound = () => Response.json({ error: "Event not found" }, { status: 404 });

export async function PUT(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await updateEvent(userId, id, body);
  if (result.notFound) return notFound();
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(eventsTag(userId), { expire: 0 });
  revalidateTag(remindersTag(userId), { expire: 0 });
  return Response.json({ event: result.event });
}

export async function DELETE(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const result = await deleteEvent(userId, id);
  if (result.notFound) return notFound();

  revalidateTag(eventsTag(userId), { expire: 0 });
  revalidateTag(remindersTag(userId), { expire: 0 });
  return new Response(null, { status: 204 });
}
