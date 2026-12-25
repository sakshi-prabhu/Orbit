// /api/tasks/<id>: change or delete one task.
//   PATCH  /api/tasks/<id>   body: any of { title, notes, done, priority, dueDate, remindTime } -> { task }
//   DELETE /api/tasks/<id>   -> 204 (no body)
// [id] in the folder name means "any value here"; Next.js passes it in `params`.
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { deleteTask, tasksTag, updateTask } from "@/lib/data/tasks";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });
const notFound = () => Response.json({ error: "Task not found" }, { status: 404 });

export async function PATCH(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await updateTask(userId, id, body);
  if (result.notFound) return notFound();
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  revalidateTag(tasksTag(userId), { expire: 0 });
  return Response.json({ task: result.task });
}

export async function DELETE(request, { params }) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  const { id } = await params;

  const result = await deleteTask(userId, id);
  if (result.notFound) return notFound();

  revalidateTag(tasksTag(userId), { expire: 0 });
  return new Response(null, { status: 204 });
}
