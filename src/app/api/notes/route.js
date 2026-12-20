// /api/notes: notes as JSON, for anything that isn't the Notes page
// (the assistant later, scripts, or testing with curl).
//   GET  /api/notes   -> { notes: [...] }
//   POST /api/notes   body { title?, content?, tags?, pinned? } -> 201 { note }
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createNote, listNotes, notesTag } from "@/lib/data/notes";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  return Response.json({ notes: await listNotes(userId) });
}

export async function POST(request) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await createNote(userId, body);
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(notesTag(userId), { expire: 0 });
  return Response.json({ note: result.note }, { status: 201 });
}
