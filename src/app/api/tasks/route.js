// /api/tasks: tasks as JSON, for anything that isn't the Tasks page
// (the assistant later, scripts, or testing with curl).
//   GET  /api/tasks   -> { tasks: [...] }
//   POST /api/tasks   body { title, priority?, dueDate?, remindTime?, notes? } -> 201 { task }
import { revalidateTag } from "next/cache";
import { requireUserId } from "@/lib/auth/dal";
import { createTask, listTasks, tasksTag } from "@/lib/data/tasks";

const notLoggedIn = () => Response.json({ error: "Not logged in" }, { status: 401 });

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();
  return Response.json({ tasks: await listTasks(userId) });
}

export async function POST(request) {
  const userId = await requireUserId();
  if (!userId) return notLoggedIn();

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Send a JSON body" }, { status: 400 });

  const result = await createTask(userId, body);
  if (result.errors) return Response.json({ errors: result.errors }, { status: 400 });

  // API routes use revalidateTag; expire: 0 = the very next read gets fresh data.
  revalidateTag(tasksTag(userId), { expire: 0 });
  return Response.json({ task: result.task }, { status: 201 });
}
