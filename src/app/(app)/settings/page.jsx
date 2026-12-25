// The Settings page. Same shape as the other pages: the parts that depend on who
// is logged in load inside <Suspense>.
import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import InstallCard from "@/components/layout/InstallCard";
import LogoutButton from "@/components/layout/LogoutButton";
import PushToggle from "@/components/reminders/PushToggle";
import { DeleteCard, PasswordCard, ProfileCard } from "@/components/settings/AccountSettings";
import TasksMessageCard from "@/components/settings/TasksMessageCard";
import { getCurrentUser } from "@/lib/auth/dal";
import { getAccount } from "@/lib/data/users";

export const metadata = { title: "Settings · Orbit" };

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 lg:max-w-4xl">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />}>
        <Account />
      </Suspense>
      {/* The sidebar (with its log-out button) is hidden on phones, so log-out lives here too. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LogoutButton />
        <Link href="/privacy" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">Privacy: what Orbit saves</Link>
      </div>
    </div>
  );
}

async function Account() {
  await io(); // read fresh from the database on every visit
  const user = await getCurrentUser();
  const account = await getAccount(user.id);
  if (!account) return null; // deleted a moment ago, in another tab
  return (
    // Two columns on a wide screen, one under the other on a phone.
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-6">
        <ProfileCard account={account} />
        <PushToggle />
        <TasksMessageCard saved={account.tasksMessage} />
        <InstallCard />
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <PasswordCard hasPassword={account.hasPassword} />
        <DeleteCard hasPassword={account.hasPassword} />
      </div>
    </div>
  );
}
