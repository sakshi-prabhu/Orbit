// Bottom of the sidebar: who is logged in, plus a log-out button.
// It reads the session, so Sidebar wraps it in <Suspense>: the rest of the
// page shows instantly and this part fills in a moment later.
import { getCurrentUser } from "@/lib/auth/dal";
import LogoutButton from "./LogoutButton";

export default async function UserMenu() {
  const user = await getCurrentUser();
  return (
    <div className="mt-2 flex items-center gap-3 border-t border-zinc-200 px-3 pt-3 dark:border-zinc-800">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
        {user.name.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{user.name}</div>
        <div className="truncate text-xs text-zinc-500">{user.email}</div>
      </div>
      <LogoutButton iconOnly />
    </div>
  );
}
