// The Assistant page. The chat itself runs in the browser (Chat.jsx).
import { Suspense } from "react";
import { io } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { loadToday } from "@/lib/data/today";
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
// name and today are for the greeting ("Good evening, Sakshi 👋 Today you have…").
async function ChatLoader() {
  await io(); // loadToday reads the clock, so this page is made fresh on every visit
  const user = await getCurrentUser();
  const today = await loadToday(user.id);
  return <Chat key={user.id} name={user.name} today={today} />;
}
