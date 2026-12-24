// The Calendar page: /calendar shows this month, /calendar?month=2027-01 shows January 2027.
//
// Same shape as the Tasks page: the heading is static and shows instantly;
// everything that depends on the user or the URL loads inside <Suspense>.
import { Suspense } from "react";
import { io } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { listEvents } from "@/lib/data/events";
import { listTasks } from "@/lib/data/tasks";
import { dayString, isMonth, monthGridDays } from "@/lib/utils/dates";
import PushToggle from "@/components/reminders/PushToggle";
import CalendarView, { CalendarSkeleton } from "@/components/calendar/CalendarView";

export const metadata = { title: "Calendar · Orbit" };

export default function CalendarPage({ searchParams }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Calendar</h1>
      {/* Events notify you when they start: warn if this device can't be reached. */}
      <PushToggle onlyWhenOff />
      <Suspense fallback={<CalendarSkeleton />}>
        <CalendarLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CalendarLoader({ searchParams }) {
  const { month: asked } = await searchParams;
  // No (or a broken) ?month= means "this month". "This month" depends on the
  // clock, so `await io()` tells Next.js to work it out on every request
  // instead of baking one answer into the page ahead of time.
  let month = asked;
  if (!isMonth(month)) {
    await io();
    month = dayString().slice(0, 7);
  }

  const user = await getCurrentUser();
  const days = monthGridDays(month);
  // Both lists load at the same time instead of one after the other.
  const [events, tasks] = await Promise.all([
    listEvents(user.id, days[0], days.at(-1)),
    listTasks(user.id),
  ]);

  // key={month}: a new month starts a fresh calendar (selected day, open form).
  return (
    <CalendarView
      key={month}
      month={month}
      days={days}
      events={events}
      tasks={tasks.filter((t) => t.dueDate && t.dueDate >= days[0] && t.dueDate <= days.at(-1))}
    />
  );
}
