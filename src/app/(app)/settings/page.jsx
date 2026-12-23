import Link from "next/link";
import InstallCard from "@/components/layout/InstallCard";
import LogoutButton from "@/components/layout/LogoutButton";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <InstallCard />
      {/* The sidebar (with its log-out button) is hidden on phones, so log-out lives here too. */}
      <section className="max-w-md rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="mb-2 font-medium">Account</h2>
        <LogoutButton />
      </section>
      <Link href="/privacy" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">Privacy: what Orbit saves</Link>
    </div>
  );
}
