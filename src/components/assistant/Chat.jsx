"use client";
// The chat: the conversation, the question box, and reading the streamed answer.
// The conversation lives only on this page: reloading starts a new one.
//
// Used in two places:
//   - the Assistant page (full size, heading and New chat at the top);
//   - the Today page, with `embedded`: no heading, and the question box stays
//     where it is instead of sticking to the bottom of the screen.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Sparkles, SquarePen, Square } from "lucide-react";
import SuggestionCard from "./SuggestionCard";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { dayString } from "@/lib/utils/dates";
import { firstName, greetingFor, pickToday, summarize } from "@/lib/utils/today";

const EXAMPLES = ["What's on my week?", "Remind me to call mum tomorrow at 6 pm", "How are my habits going?"];

// name: the user's name, for the greeting. today: what loadToday() returned,
// for the greeting's one-line summary of the day (left out if not given).
export default function Chat({ name = "", today = null, embedded = false }) {
  const router = useRouter();
  // { role: "user" | "assistant", content, suggestions?, error? }
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState(null); // text while the assistant is busy, null when it's idle
  const request = useRef(null); // the running request, so Stop can cancel it
  const end = useRef(null);
  const busy = status !== null;

  useEffect(() => {
    if (messages.length > 0) end.current?.scrollIntoView({ block: "end" });
  }, [messages, status]);

  // Changes the newest message, which is the answer being written.
  const updateAnswer = (change) => setMessages((list) => [...list.slice(0, -1), change(list.at(-1))]);

  async function ask(text) {
    const content = text.trim();
    if (!content || busy) return;

    const conversation = [...messages, { role: "user", content }];
    setMessages([...conversation, { role: "assistant", content: "", suggestions: [] }]);
    setQuestion("");
    setStatus("Thinking…");
    const controller = new AbortController();
    request.current = controller;
    // After New chat, a late piece of the old answer must not land in the new chat.
    const update = (change) => request.current === controller && updateAnswer(change);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          messages: conversation.filter(hasContent).map(({ role, content, suggestions }) => ({ role, content, suggestions })),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (res.status === 401) return router.push("/login");
      if (res.status === 429) {
        // The daily question limit: say when the next questions are possible, in the user's own time.
        const { error, resetAt } = await res.json().catch(() => ({}));
        const at = resetAt ? new Date(resetAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null;
        update((m) => ({ ...m, error: `${error ?? "That's all the questions for today."}${at ? ` You can ask again from ${at}.` : ""}` }));
        return;
      }
      if (!res.ok) throw new Error(`The server answered ${res.status}`);

      for await (const event of readEvents(res.body)) {
        if (request.current !== controller) break;
        if (event.type === "status") setStatus(event.text);
        if (event.type === "text") update((m) => ({ ...m, content: m.content + event.text }));
        if (event.type === "error") update((m) => ({ ...m, error: event.text }));
        if (event.type === "suggestion") {
          update((m) => ({ ...m, suggestions: [...m.suggestions, { ...event.suggestion, status: "new" }] }));
        }
      }
    } catch {
      update((m) => ({ ...m, error: controller.signal.aborted ? "Stopped." : "Couldn't reach Orbit. Please try again." }));
    } finally {
      if (request.current === controller) setStatus(null);
    }
  }

  // Clears the conversation; an answer still being written is stopped first.
  // Called by New chat.
  function newChat() {
    request.current?.abort();
    request.current = null;
    setStatus(null);
    setMessages([]);
  }

  // changes: { status } after Add or No thanks, or an edited field such as { day }.
  function changeSuggestion(messageIndex, suggestionIndex, changes) {
    setMessages((list) =>
      list.map((m, i) =>
        i !== messageIndex
          ? m
          : { ...m, suggestions: m.suggestions.map((s, j) => (j === suggestionIndex ? { ...s, ...changes } : s)) }
      )
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Stays at the top while a long chat scrolls, so New chat is always in reach.
          On the Today page there's no heading, and New chat only shows once there's a chat. */}
      <div
        className={
          embedded
            ? `${messages.length === 0 ? "hidden" : "flex"} justify-end`
            : "sticky top-0 z-10 -mt-2 flex items-center justify-between gap-2 bg-background py-2"
        }
      >
        {!embedded && <h1 className="text-2xl font-semibold">Assistant</h1>}
        <button
          type="button"
          onClick={newChat}
          disabled={messages.length === 0}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-100 disabled:opacity-50 disabled:hover:bg-transparent dark:border-zinc-800 dark:hover:bg-zinc-900"
        >
          <SquarePen size={16} /> New chat
        </button>
      </div>
      {messages.length === 0 ? (
        <Greeting name={name} today={today} embedded={embedded} onAsk={ask} />
      ) : (
        <ul className="flex flex-1 flex-col gap-4" aria-live="polite">
          {messages.map((m, i) => (
            <li key={i} className={m.role === "user" ? "max-w-[85%] self-end" : "flex flex-col gap-2"}>
              {m.content && (
                <p
                  className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${
                    m.role === "user" ? "rounded-2xl bg-indigo-600 px-4 py-2 text-white" : ""
                  }`}
                >
                  {/* Small models sometimes write **bold** anyway; leave out the stars. */}
                  {m.role === "user" ? m.content : m.content.trimStart().replaceAll("**", "")}
                </p>
              )}
              {m.suggestions?.map((s, j) => (
                <SuggestionCard key={j} suggestion={s} onChange={(changes) => changeSuggestion(i, j, changes)} />
              ))}
              {m.error && <p role="alert" className="text-sm text-red-600">{m.error}</p>}
              {busy && i === messages.length - 1 && !m.content && <p className="animate-pulse text-sm text-zinc-500">{status}</p>}
            </li>
          ))}
        </ul>
      )}

      {/* Stays in view at the bottom; on phones, above the navigation bar. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className={`${embedded ? "" : "sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-4"} flex items-end gap-2 rounded-2xl border border-zinc-200 bg-white p-2 focus-within:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950`}
      >
        <textarea
          rows={1}
          maxLength={4000}
          placeholder="Ask Orbit…"
          aria-label="Your question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter makes a new line. isComposing: Enter is picking a
            // suggestion in a keyboard for Hindi, Japanese and so on, not sending.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              ask(question);
            }
          }}
          className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none"
        />
        {busy ? (
          <button type="button" onClick={() => request.current?.abort()} aria-label="Stop" className="rounded-lg bg-zinc-200 p-2 dark:bg-zinc-800">
            <Square size={18} />
          </button>
        ) : (
          <button type="submit" disabled={!question.trim()} aria-label="Send" className="rounded-lg bg-indigo-600 p-2 text-white hover:bg-indigo-700 disabled:opacity-50">
            <ArrowUp size={18} />
          </button>
        )}
      </form>
      <p className="text-center text-xs text-zinc-500">
        The assistant can make mistakes. Nothing changes until you confirm it on a card.
      </p>
      <div ref={end} />
    </div>
  );
}

// The assistant's hello, shown while the chat is empty: "Good evening, Sakshi 👋",
// a line about the day, and example questions to tap.
// It's written here in the browser, not by the AI model, so it shows at once
// (the model can take a while) and always uses the user's own clock.
function Greeting({ name, today, embedded, onAsk }) {
  const isBrowser = useIsBrowser();
  // The server doesn't know the user's time, so the greeting waits for the browser.
  if (!isBrowser) return <div className={embedded ? "h-28" : "h-40"} aria-hidden />;

  const first = firstName(name);
  const hello = first ? `${greetingFor()}, ${first} 👋` : `${greetingFor()} 👋`;
  const summary = today ? summarize(pickToday(today, dayString())) : null;

  return (
    <div className={`flex flex-col gap-4 ${embedded ? "" : "py-6"}`}>
      <div className="fade-up flex gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white" aria-hidden>
          <Sparkles size={18} />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-lg font-semibold">{hello}</p>
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {summary && <>{summary} </>}
            What can I help you with?
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:pl-12">
        {EXAMPLES.map((example, i) => (
          <button
            key={example}
            onClick={() => onAsk(example)}
            style={{ animationDelay: `${150 + i * 80}ms` }}
            className="fade-up rounded-full border border-zinc-200 px-3 py-1.5 text-sm hover:border-indigo-500 hover:bg-indigo-50 dark:border-zinc-800 dark:hover:bg-indigo-500/10"
          >
            {example}
          </button>
        ))}
      </div>
      {!embedded && (
        <p className="fade-up text-xs text-zinc-500 sm:pl-12" style={{ animationDelay: "450ms" }}>
          Ask about your tasks, calendar, reminders, notes and habits, or ask me to add, change, delete or tick off something. I run on your own
          computer, so nothing you write here leaves it. The first answer can take a while.
        </p>
      )}
    </div>
  );
}

// Answers that failed before anything was written have nothing to send back.
const hasContent = (m) => m.content.trim() || m.suggestions?.length > 0;

// The answer comes as one JSON object per line. A network piece can end in the
// middle of a line, so the unfinished end waits for the next piece.
async function* readEvents(body) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) return;
    const lines = (rest + value).split("\n");
    rest = lines.pop();
    for (const line of lines) yield JSON.parse(line);
  }
}
