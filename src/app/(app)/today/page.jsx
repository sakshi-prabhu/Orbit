// The Today page: the assistant's question box, then everything for today
// (tasks, events, reminders, habits) on one screen. It opens after login.
//
// Same shape as the other pages: the heading shows instantly, and the parts
// that depend on the user and the clock load inside <Suspense>.
import { Suspense } from "react";
import { io } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { loadToday } from "@/lib/data/today";
import TodayView, { TodaySkeleton } from "@/components/today/TodayView";

export const metadata = { title: "Today · Orbit" };

export default function TodayPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Suspense fallback={<TodaySkeleton />}>
        <TodayLoader />
      </Suspense>
    </div>
  );
}

async function TodayLoader() {
  await io(); // "today" depends on the clock, so the page is made fresh on every visit
  const user = await getCurrentUser();
  const today = await loadToday(user.id);
  // key: a different user always gets a fresh, empty chat.
  return <TodayView key={user.id} name={user.name} today={today} />;
}
