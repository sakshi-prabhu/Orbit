// The Notes page. Same shape as the Tasks page: the heading shows instantly,
// the notes load inside <Suspense> because they depend on who is logged in.
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { listNotes } from "@/lib/data/notes";
import NotesView from "@/components/notes/NotesView";

export const metadata = { title: "Notes · Orbit" };

export default function NotesPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Notes</h1>
      <Suspense fallback={<NotesSkeleton />}>
        <NotesLoader />
      </Suspense>
    </div>
  );
}

async function NotesLoader() {
  const user = await getCurrentUser();
  const notes = await listNotes(user.id);
  return <NotesView notes={notes} />;
}

function NotesSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4">
      <div className="h-10 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-40 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
        ))}
      </div>
    </div>
  );
}
