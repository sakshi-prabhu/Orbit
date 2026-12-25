// What Orbit saves and who else sees it, in plain words. Open to everyone, logged
// in or not (see proxy.js). Keep it true: when Orbit starts saving something new
// or using another service, change this page too.
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";

export const metadata = { title: "Privacy · Orbit" };

const UPDATED = "25 December 2026";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 p-6 md:py-12">
      <div>
        <Link href="/" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">← Orbit</Link>
        <h1 className="mt-4 text-2xl font-semibold">Privacy</h1>
        <p className="mt-1 text-sm text-zinc-500">What Orbit saves, and who else sees it. Last changed {UPDATED}.</p>
      </div>

      <Part title="What Orbit saves">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Your name and email address.</li>
          <li>If you use a password: a scrambled version of it. Nobody can read the password itself.</li>
          <li>If you use Google: the ID Google gives your account. Orbit never sees your Google password, emails or contacts.</li>
          <li>What you add: tasks, events, reminders, notes and habits.</li>
          <li>If you turn on notifications: the address your browser gives Orbit for sending them.</li>
          <li>Your time zone, such as Asia/Kolkata, so notifications come at the right time.</li>
          <li>How many questions you asked the assistant each day, for the daily limit. This is deleted after about 3 days.</li>
        </ul>
        <p>To stop password guessing, Orbit also counts login and sign-up tries for up to an hour or so. Emails and internet addresses are scrambled in that count.</p>
        <p>Orbit has no ads and no tracking, and doesn&apos;t sell your data. Its cookies are only for logging you in.</p>
      </Part>

      <Part title="The assistant">
        <p>
          When you ask the assistant something, your chat is sent to an outside AI service: Google Gemini, or Groq when Gemini is busy. If it needs your
          tasks, events, reminders, notes or habits to answer, those are sent too. If you don&apos;t use the assistant, nothing is sent to them.
        </p>
        <p>
          If you talk to the assistant, your browser turns your voice into text. Many browsers send the sound to the company behind them for this, such as
          Google for Chrome or Apple for Safari. Orbit only gets the text, never the sound. The microphone is only on after you tap it, until you finish talking.
        </p>
        <p>
          Orbit uses the free plans of Google Gemini and Groq. On Google&apos;s, what is sent may be used to improve Google&apos;s products, and people at Google may read some of it. Groq says it normally doesn&apos;t keep what is sent.
          So <strong>don&apos;t type passwords, bank details, health information or other secrets</strong> into the assistant, or keep them in notes it might look up.
        </p>
        <p>
          Orbit itself doesn&apos;t save your chats. They&apos;re gone when you close or reload the page. The services have their own rules:{" "}
          <Out href="https://ai.google.dev/gemini-api/terms">Gemini</Out> and <Out href="https://groq.com/privacy-policy">Groq</Out>.
        </p>
      </Part>

      <Part title="Who else is involved">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Google, if you choose to sign in with it.</li>
          <li>The company behind your browser, such as Google, Apple or Mozilla, delivers notifications. Their contents are encrypted on the way.</li>
          <li>The companies that run Orbit&apos;s server and database store the data for Orbit.</li>
        </ul>
        <p>Other people who use Orbit can&apos;t see your data. The person who runs Orbit can reach the database, and only uses that to keep Orbit working.</p>
      </Part>

      <Part title="Deleting your data">
        <p>
          You can delete anything you added at any time, or your whole account and everything in it on the Settings page. Finished tasks are deleted by themselves after 15 days, and sent reminders after 7.
        </p>
        <Suspense fallback={null}>
          <Contact />
        </Suspense>
      </Part>
    </main>
  );
}

// The address comes from the settings, so it isn't in the code on GitHub.
async function Contact() {
  await connection();
  const email = process.env.CONTACT_EMAIL;
  if (!email) return null;
  return (
    <p>
      To ask anything about your data, write to{" "}
      <a href={`mailto:${email}`} className="text-indigo-600 hover:underline dark:text-indigo-400">{email}</a>.
    </p>
  );
}

function Part({ title, children }) {
  return (
    <section className="flex flex-col gap-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
      {children}
    </section>
  );
}

function Out({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">{children}</a>
  );
}
