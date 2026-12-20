// The Assistant page. The chat itself runs in the browser (Chat.jsx).
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import Chat from "@/components/assistant/Chat";

export const metadata = { title: "Assistant · Orbit" };

export default function AssistantPage() {
  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Assistant</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />}>
        <ChatLoader />
      </Suspense>
    </div>
  );
}

// key: a different user always gets a fresh, empty chat.
async function ChatLoader() {
  const user = await getCurrentUser();
  return <Chat key={user.id} />;
}
