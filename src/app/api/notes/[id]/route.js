// /api/notes/<id>: change or delete one note.
//   PATCH  /api/notes/<id>   body: any of { title, content, tags, pinned } -> { note }
//   DELETE /api/notes/<id>   -> 204 (no body)
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { deleteNote, notesTag, updateNote } from "@/lib/data/notes";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });
const notFound = () => Response.json({ error: "Note not found" }, { status: 404 });

export async function PATCH(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await updateNote(userId, id, body);
  if (result.notFound) return notFound();
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(notesTag(userId), { expire: 0 });
  return Response.json({ note: result.note });
}

export async function DELETE(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const result = await deleteNote(userId, id);
  if (result.notFound) return notFound();

  revalidateTag(notesTag(userId), { expire: 0 });
  return new Response(null, { status: 204 });
}
