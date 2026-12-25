"use client";
// The chat: the conversation, the question box, and reading the streamed answer.
// The conversation lives only on this page: reloading starts a new one.
//
// It fills the Today page: the conversation scrolls, the question box stays at the bottom.
//
// The question box is ready for typing as soon as the page opens. On a computer
// you can just type. Phones only open the keyboard after a tap on the page, so
// there, until the chat starts, a tap anywhere on the empty part opens it.
//
// The microphone asks by voice (see useVoice.js): the words appear in the question
// box and are sent when you go quiet. The speaker button under an answer reads it out.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, Mic, Sparkles, SquarePen, Square, Volume2 } from "lucide-react";
import SuggestionCard from "./SuggestionCard";
import { useIsBrowser } from "@/hooks/useIsBrowser";
import { useVoice } from "@/hooks/useVoice";
import { dayString } from "@/lib/utils/dates";
import { firstName, greetingFor, pickToday, summarize } from "@/lib/utils/today";

const EXAMPLES = ["What's on my week?", "Remind me to call mum tomorrow at 6 pm", "How are my habits going?"];

// name: the user's name, for the greeting. today: what loadToday() returned,
// for the greeting's one-line summary of the day (left out if not given).
export default function Chat({ name = "", today = null }) {
  const router = useRouter();
  // { role: "user" | "assistant", content, suggestions?, error? }
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState(null); // text while the assistant is busy, null when it's idle
  const request = useRef(null); // the running request, so Stop can cancel it
  const list = useRef(null); // the scrolling box
  const input = useRef(null); // the question box
  const busy = status !== null;
  const voice = useVoice();

  // Follow the answer as it grows, by scrolling the chat's box and not the page.
  // Editing a card doesn't count, so it won't jump away while you change a time.
  const last = messages.at(-1);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages.length, last?.content, last?.suggestions?.length, last?.error, status]);

  // Ready to type when the page opens, and when you come back to Orbit from another app.
  useEffect(() => {
    const focus = () => input.current?.focus({ preventScroll: true });
    // Coming back: don't take over from a card that's being edited.
    const comeBack = () => document.visibilityState === "visible" && document.activeElement === document.body && focus();
    focus();
    document.addEventListener("visibilitychange", comeBack);
    return () => document.removeEventListener("visibilitychange", comeBack);
  }, []);

  // When the keyboard opens the conversation gets shorter: keep its end in view.
  const started = messages.length > 0;
  useEffect(() => {
    if (!started) return;
    const observer = new ResizeObserver(() => {
      if (document.activeElement === input.current) list.current.scrollTop = list.current.scrollHeight;
    });
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [started]);

  // Changes the newest message, which is the answer being written.
  const updateAnswer = (change) => setMessages((list) => [...list.slice(0, -1), change(list.at(-1))]);

  async function ask(text) {
    const content = text.trim();
    if (!content || busy) return;
    voice.cancel();
    voice.stopSpeaking();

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

  // Asks by voice. Anything already typed stays in front of what is said.
  function talk() {
    const typed = question.trim();
    const withTyped = (heard) => (typed ? `${typed} ${heard}` : heard);
    voice.listen({
      onWords: (heard) => setQuestion(withTyped(heard)),
      onDone: (heard) => latestAsk.current(withTyped(heard)),
    });
  }

  // Talking takes a while, and a card may be confirmed meanwhile. So when it ends, use
  // the newest ask(), which knows that, and not the one from when the microphone was tapped.
  const latestAsk = useRef(ask);
  useEffect(() => {
    latestAsk.current = ask;
  });

  // Clears the conversation; an answer still being written is stopped first.
  // Called by New chat.
  function newChat() {
    request.current?.abort();
    request.current = null;
    if (voice.listening) setQuestion(""); // half a spoken question
    voice.cancel();
    voice.stopSpeaking();
    setStatus(null);
    setMessages([]);
    input.current?.focus();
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
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {started && (
        <button
          type="button"
          onClick={newChat}
          className="flex items-center gap-1.5 self-end rounded-lg border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-900"
        >
          <SquarePen size={16} /> New chat
        </button>
      )}
      {!started ? (
        // my-auto (and not justify-center) keeps the top reachable when it has to scroll.
        <div
          onClick={(e) => !e.target.closest("a, button") && input.current?.focus()}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          <div className="my-auto">
            <Greeting name={name} today={today} onAsk={ask} />
          </div>
        </div>
      ) : (
        <ul ref={list} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pr-1" aria-live="polite">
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
              {/* Read aloud: tap to listen, tap again to stop. Not while the answer is still being written. */}
              {voice.canSpeak && m.role === "assistant" && m.content.trim() && !(busy && i === messages.length - 1) && (
                <button
                  type="button"
                  onClick={() => (voice.speaking === i ? voice.stopSpeaking() : voice.speak(m.content, i))}
                  aria-label={voice.speaking === i ? "Stop reading" : "Read aloud"}
                  title={voice.speaking === i ? "Stop reading" : "Read aloud"}
                  className={`-ml-2 self-start rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-900 ${
                    voice.speaking === i ? "text-indigo-600 dark:text-indigo-400" : "text-zinc-500"
                  }`}
                >
                  {voice.speaking === i ? <Square size={18} /> : <Volume2 size={18} />}
                </button>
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

      {voice.problem && <p role="alert" className="text-center text-sm text-red-600">{voice.problem}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="flex items-end gap-2 rounded-2xl border border-zinc-200 bg-white p-2 focus-within:border-indigo-500 dark:border-zinc-800 dark:bg-zinc-950"
      >
        {/* 16px text on phones: iPhones zoom in on boxes with smaller text. */}
        <textarea
          ref={input}
          rows={1}
          maxLength={4000}
          placeholder={voice.listening ? "Listening…" : "Ask Orbit…"}
          readOnly={voice.listening}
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
          className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-base outline-none md:text-sm"
        />
        {voice.canListen && !busy && (
          <button
            type="button"
            onClick={voice.listening ? voice.finish : talk}
            aria-label={voice.listening ? "Finish talking" : "Talk to Orbit"}
            className={`rounded-lg p-2 ${
              voice.listening ? "animate-pulse bg-red-600 text-white" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
            }`}
          >
            <Mic size={18} />
          </button>
        )}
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
        The assistant can make mistakes. Nothing changes until you confirm it on a card. Questions are sent to Google or Groq, so don&apos;t share secrets.{" "}
        <Link href="/privacy" className="underline">Privacy</Link>
      </p>
    </div>
  );
}

// The assistant's hello, shown while the chat is empty: "Good evening, Sakshi 👋",
// a line about the day, and example questions to tap.
// It's written here in the browser, not by the AI model, so it shows at once
// (the model can take a while) and always uses the user's own clock.
function Greeting({ name, today, onAsk }) {
  const isBrowser = useIsBrowser();
  // The server doesn't know the user's time, so the greeting waits for the browser.
  if (!isBrowser) return <div className="h-28" aria-hidden />;

  const first = firstName(name);
  const hello = first ? `${greetingFor()}, ${first} 👋` : `${greetingFor()} 👋`;
  const summary = today ? summarize(pickToday(today, dayString())) : null;
  const waiting = today?.unanswered.length ?? 0; // reminders ringing or missed

  return (
    <div className="flex flex-col gap-4">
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
          {waiting > 0 && (
            <Link href="/reminders" className="text-sm font-medium text-red-600 hover:underline dark:text-red-400">
              {waiting === 1 ? "1 reminder is" : `${waiting} reminders are`} waiting for you →
            </Link>
          )}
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
