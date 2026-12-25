// The Tasks page.
// The heading is static and shows instantly. The list depends on who is
// logged in, so it loads inside <Suspense>, with a grey placeholder meanwhile.
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { TASKS_MESSAGE_DEFAULT } from "@/lib/data/remind-time";
import { listTasks } from "@/lib/data/tasks";
import TaskBoard from "@/components/tasks/TaskBoard";

export const metadata = { title: "Tasks · Orbit" };

export default function TasksPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Tasks</h1>
      <Suspense fallback={<TasksSkeleton />}>
        <TasksLoader />
      </Suspense>
    </div>
  );
}

// Server Component: fetches on the server, then hands plain data to the
// interactive TaskBoard, which runs in the browser.
async function TasksLoader() {
  const user = await getCurrentUser();
  const tasks = await listTasks(user.id);
  return <TaskBoard tasks={tasks} dailyMessage={user.tasksMessage ?? TASKS_MESSAGE_DEFAULT} />;
}

function TasksSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-3">
      <div className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-14 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      ))}
    </div>
  );
}
