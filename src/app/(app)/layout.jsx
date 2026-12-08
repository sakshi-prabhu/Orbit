// Layout for every page inside the (app) folder: /calendar, /tasks, /notes, ...
// Next.js wraps each of those pages in this component automatically.
// `children` is whichever page is currently open.
import Sidebar from "@/components/layout/Sidebar";
import MobileNav from "@/components/layout/MobileNav";

export default function AppLayout({ children }) {
  return (
    <div className="flex flex-1">
      <Sidebar />
      {/* pb-20 leaves room so the mobile bottom bar doesn't cover page content */}
      <main className="flex-1 p-6 pb-20 md:p-8">{children}</main>
      <MobileNav />
    </div>
  );
}
