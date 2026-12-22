// /api/assistant: ask the assistant something.
//   POST /api/assistant   body { messages, timeZone }
//
// The answer is streamed: one JSON object per line, sent as it happens, so the
// page can show words as they're written. Each line is one of
//   { type: "text", text }              more of the answer
//   { type: "status", text }            e.g. "Looking at your tasks…"
//   { type: "suggestion", suggestion }  a card the user confirms (add, tick off, change, delete)
//   { type: "error", text }             something went wrong
//
// Each user may ask a set number of questions a day (src/lib/data/assistant-usage.js).
// Over that, the answer is 429 { error, resetAt } instead of a stream.
import * as z from "zod";
import { answer } from "@/lib/ai/assistant";
import { AIError, NoServiceAnswered } from "@/lib/ai/errors";
import { SUGGESTIONS } from "@/lib/ai/tools/suggest";
import { requireUserId } from "@/lib/auth/dal";
import { giveBackQuestion, takeQuestion } from "@/lib/data/assistant-usage";

const status = z.enum(["new", "added", "dismissed"]);
// A card can be half edited (say, its day cleared) while the user asks something
// else, so incomplete ones are left out instead of refusing the whole question.
const Suggestions = z
  .array(z.looseObject({ kind: z.enum(["task", "event", "reminder", "habit", "note", "done", "undone", "edit", "delete"]), status }))
  .max(20)
  .transform((list) =>
    list.flatMap(({ kind, status, ...fields }) => {
      const parsed = SUGGESTIONS[kind].safeParse(fields);
      return parsed.success ? [{ kind, status, ...parsed.data }] : [];
    })
  );

const Body = z.object({
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({ role: z.literal("user"), content: z.string().trim().min(1).max(4000) }),
        z.object({ role: z.literal("assistant"), content: z.string().max(10_000), suggestions: Suggestions.optional() }),
      ])
    )
    .min(1)
    .refine((list) => list.at(-1)?.role === "user"),
  timeZone: z.string().refine(isTimeZone),
});

export async function POST(request) {
  const userId = await requireUserId();
  if (!userId) return Response.json({ error: "Not logged in" }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send { messages, timeZone }" }, { status: 400 });
  const { messages, timeZone } = parsed.data;

  const quota = await takeQuestion(userId);
  if (!quota.ok) {
    return Response.json(
      { error: `You've asked ${quota.limit} questions today, the most for one day.`, resetAt: quota.resetAt },
      { status: 429 }
    );
  }

  // `stop` fires when the browser goes away, so the model doesn't keep working for nobody.
  const stop = new AbortController();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event) => {
        if (!stop.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        // Only the last few messages: a long history makes every answer slower.
        await answer({ history: messages.slice(-9), userId, timeZone, send, signal: stop.signal });
      } catch (err) {
        if (err instanceof NoServiceAnswered) await giveBackQuestion(userId).catch(() => {});
        if (stop.signal.aborted) return;
        if (!(err instanceof AIError)) console.error("[assistant]", err);
        send({ type: "error", text: err instanceof AIError ? err.message : "Something went wrong. Please try again." });
      }
      if (!stop.signal.aborted) controller.close();
    },
    cancel() {
      stop.abort();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function isTimeZone(name) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}
