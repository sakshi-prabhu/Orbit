// Layout for every page inside the (app) folder: /calendar, /tasks, /notes, ...
// Next.js wraps each of those pages in this component automatically.
// `children` is whichever page is currently open.
import { Suspense } from "react";
import SaveTimeZone from "@/components/layout/SaveTimeZone";
import Sidebar from "@/components/layout/Sidebar";
import MobileHeader from "@/components/layout/MobileHeader";
import MobileNav from "@/components/layout/MobileNav";
import { getCurrentUser } from "@/lib/auth/dal";

// Reads who is logged in, so it loads separately (see Suspense below).
async function TimeZone() {
  const user = await getCurrentUser();
  return <SaveTimeZone key={user.id} saved={user.timeZone} />;
}

export default function AppLayout({ children }) {
  return (
    <div className="flex flex-1">
      <Sidebar />
      {/* The bottom padding leaves room so the phone's bottom bar (and an iPhone's
          home bar) doesn't cover page content. min-w-0 lets wide content shrink. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <main className="flex-1 p-6 pb-[calc(5rem+env(safe-area-inset-bottom))] md:p-8">{children}</main>
      </div>
      <MobileNav />
      <Suspense fallback={null}>
        <TimeZone />
      </Suspense>
    </div>
  );
}
