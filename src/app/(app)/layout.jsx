// Layout for every page inside the (app) folder: /calendar, /tasks, /notes, ...
// Next.js wraps each of those pages in this component automatically.
// `children` is whichever page is currently open.
import Sidebar from "@/components/layout/Sidebar";
import MobileNav from "@/components/layout/MobileNav";

export default function AppLayout({ children }) {
  return (
    <div className="flex flex-1">
      <Sidebar />
      {/* The bottom padding leaves room so the phone's bottom bar (and an iPhone's
          home bar) doesn't cover page content. min-w-0 lets wide content shrink. */}
      <main className="min-w-0 flex-1 p-6 pb-[calc(5rem+env(safe-area-inset-bottom))] md:p-8">{children}</main>
      <MobileNav />
    </div>
  );
}
