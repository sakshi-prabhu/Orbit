// The Assistant page. The chat itself runs in the browser (Chat.jsx).
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import Chat from "@/components/assistant/Chat";

export const metadata = { title: "Assistant · Orbit" };

export default function AssistantPage() {
  // The heading and the New chat button are inside Chat, because the button needs the chat.
  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col">
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <h1 className="text-2xl font-semibold">Assistant</h1>
            <div className="h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-900" />
          </div>
        }
      >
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
