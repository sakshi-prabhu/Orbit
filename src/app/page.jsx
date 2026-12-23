// The front page "/", for people who aren't logged in.
// Someone who is logged in never sees it: src/proxy.js sends them on to /today.
//
// Everything here is the same for every visitor, so Next.js makes the page once,
// when the app is built. Keep the claims true when a feature changes.
import Image from "next/image";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import DayRing from "@/components/landing/DayRing";
import { navItems } from "@/components/layout/nav-items";

const FEATURES = {
  "/tasks": "Set a priority and a due day. Finished tasks clear themselves away after 15 days.",
  "/calendar": "A month at a glance, with your events and the days your tasks are due.",
  "/reminders": "Get a notification on your phone or computer at the time you choose.",
  "/notes": "Write things down, tag them, pin the important ones and search them all.",
  "/habits": "Tick off today and watch the streak grow. Past days are locked, so a streak is always earned.",
};

const primaryButton = "rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700";
const link = "text-indigo-600 hover:underline dark:text-indigo-400";

export default function LandingPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 sm:px-8">
      <header className="flex items-center justify-between py-5">
        <span className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <Image src="/icon.svg" alt="" width={28} height={28} priority unoptimized />
          Orbit
        </span>
        <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900">Log in</Link>
      </header>

      <main className="flex flex-col gap-20 pb-20 md:gap-28 md:pb-28">
        <section className="grid items-center gap-10 pt-8 md:grid-cols-[5fr_6fr] md:pt-14">
          <div className="flex flex-col items-start gap-5">
            <h1 className="text-balance text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl md:text-4xl lg:text-5xl">Your whole day in one place</h1>
            <p className="max-w-md text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
              Orbit keeps your tasks, calendar, reminders, notes and habits together, with an assistant that adds things when you just say them.
            </p>
            <Link href="/signup" className={primaryButton}>Create an account</Link>
          </div>
          <DayRing />
        </section>

        <section className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <div className="flex max-w-md flex-col gap-4">
            <h2 className="text-balance text-3xl font-semibold tracking-tight">Say it the way you&apos;d say it to a friend</h2>
            <p className="leading-relaxed text-zinc-600 dark:text-zinc-400">
              Ask the assistant to add, move or tick something off, or ask what your week looks like. It shows you a card first, and nothing is
              saved until you press the button.
            </p>
          </div>
          <SampleChat />
        </section>

        <section className="flex flex-col gap-6">
          <h2 className="text-3xl font-semibold tracking-tight">What&apos;s inside</h2>
          <ul className="border-t border-zinc-200 dark:border-zinc-800">
            {navItems.filter((item) => FEATURES[item.href]).map(({ href, label, icon: Icon }) => (
              <li key={href} className="grid gap-x-8 gap-y-1 border-b border-zinc-200 py-5 sm:grid-cols-[12rem_1fr] dark:border-zinc-800">
                <h3 className="flex items-center gap-3 font-medium">
                  <Icon size={20} className="text-indigo-600 dark:text-indigo-400" aria-hidden />
                  {label}
                </h3>
                <p className="text-zinc-600 dark:text-zinc-400">{FEATURES[href]}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col items-start gap-5">
          <h2 className="text-3xl font-semibold tracking-tight">No ads and no tracking</h2>
          <p className="max-w-xl leading-relaxed text-zinc-600 dark:text-zinc-400">
            Other people who use Orbit can&apos;t see what you add. If you use the assistant, your questions, and the items needed to answer them, go to Google or Groq.{" "}
            <Link href="/privacy" className={link}>Read what Orbit saves and shares</Link>.
          </p>
          <Link href="/signup" className={primaryButton}>Create an account</Link>
        </section>
      </main>

      <footer className="mt-auto flex justify-between border-t border-zinc-200 py-6 text-sm text-zinc-500 dark:border-zinc-800">
        <span>Orbit</span>
        <Link href="/privacy" className="hover:underline">Privacy</Link>
      </footer>
    </div>
  );
}

// A picture of a chat, made to look like the real one (assistant/Chat.jsx and
// SuggestionCard.jsx). The buttons are only drawn, so screen readers get a description instead.
function SampleChat() {
  return (
    <div
      role="img"
      aria-label="Example: you write “dinner with Asha on Friday at 8”, and the assistant shows an event card for Friday, 20:00 to 21:00, with an Add button."
      className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900/50"
    >
      <p className="max-w-[85%] self-end rounded-2xl bg-indigo-600 px-3.5 py-2 text-white">dinner with Asha on Friday at 8</p>
      <p>Here&apos;s the event. Press Add to save it.</p>
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-start gap-3">
          <CalendarDays size={18} className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <p className="font-medium">Dinner with Asha</p>
            <p className="text-xs text-zinc-500">Event · Friday · 20:00–21:00</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 font-medium">
          <span className="px-3 py-1.5">No thanks</span>
          <span className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white">Add</span>
        </div>
      </div>
    </div>
  );
}
