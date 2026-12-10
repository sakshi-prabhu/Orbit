// A form whose action is the logout server action.
// A plain <form> works even before any JavaScript has loaded, and needs no "use client".
import { LogOut } from "lucide-react";
import { logout } from "@/app/actions/auth";

export default function LogoutButton({ iconOnly = false }) {
  return (
    <form action={logout}>
      <button
        type="submit"
        title="Log out"
        className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
      >
        <LogOut size={16} />
        {!iconOnly && "Log out"}
      </button>
    </form>
  );
}
