// The Reminders page. Same shape as the Tasks page: the heading shows instantly,
// the list loads inside <Suspense> because it depends on who is logged in.
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { listReminders } from "@/lib/data/reminders";
import RemindersView, { RemindersSkeleton } from "@/components/reminders/RemindersView";

export const metadata = { title: "Reminders · Orbit" };

export default function RemindersPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Reminders</h1>
      <Suspense fallback={<RemindersSkeleton />}>
        <RemindersLoader />
      </Suspense>
    </div>
  );
}

async function RemindersLoader() {
  const user = await getCurrentUser();
  const reminders = await listReminders(user.id);
  return <RemindersView reminders={reminders} />;
}
