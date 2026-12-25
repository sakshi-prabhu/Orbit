// The Today page: the chat with the assistant, starting with its greeting.
// It opens after login and when the installed app starts.
//
// The greeting depends on the user and the clock, so it loads inside <Suspense>.
import { Suspense } from "react";
import { io } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { loadToday } from "@/lib/data/today";
import TodayView, { TodaySkeleton } from "@/components/today/TodayView";

export const metadata = { title: "Today · Orbit" };

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayLoader />
    </Suspense>
  );
}

async function TodayLoader() {
  await io(); // "today" depends on the clock, so the page is made fresh on every visit
  const user = await getCurrentUser();
  const today = await loadToday(user.id);
  // key: a different user always gets a fresh, empty chat.
  return <TodayView key={user.id} name={user.name} today={today} />;
}
