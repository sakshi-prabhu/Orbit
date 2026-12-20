// The Habits page. Same shape as the Tasks page: the heading shows instantly,
// the habits load inside <Suspense> because they depend on who is logged in.
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { listHabits } from "@/lib/data/habits";
import HabitsView, { HabitsSkeleton } from "@/components/habits/HabitsView";

export const metadata = { title: "Habits · Orbit" };

export default function HabitsPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Habits</h1>
      <Suspense fallback={<HabitsSkeleton />}>
        <HabitsLoader />
      </Suspense>
    </div>
  );
}

async function HabitsLoader() {
  const user = await getCurrentUser();
  const habits = await listHabits(user.id);
  return <HabitsView habits={habits} />;
}
