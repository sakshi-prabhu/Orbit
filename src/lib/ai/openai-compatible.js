// Talks to AI services on the internet that use the common "OpenAI-style" API:
// Google Gemini, Groq, OpenRouter and others all accept the same request, so
// one file covers them all. Which ones are used is set in model.js.
//
// It gives assistant.js exactly what ollama.js gives: chat() returns
// { content, toolCalls }, with tool calls in Ollama's shape
// ({ function: { name, arguments: {…} } }), so nothing else has to change.
import "server-only";
import { AIError, ServiceUnavailable } from "./errors";

// service: { name, url, key, model, extra, thoughtSignatures } from model.js.
export async function chat(service, { messages, tools, onText, signal }) {
  let res;
  try {
    res = await fetch(`${service.url}/chat/completions`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${service.key}` },
      body: JSON.stringify({
        model: service.model,
        messages: toOpenAI(messages, service),
        tools,
        stream: true,
        temperature: 0.2, // low = sticks to the facts
        max_tokens: 1024, // longest reply, so it can't ramble forever
        ...service.extra,
      }),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ServiceUnavailable(`${service.name} can't be reached.`);
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`[assistant] ${service.name} answered ${res.status}:`, detail.slice(0, 500));
    // 429 = its free limit is used up for now; 401/403 (or 400 at Google) = a wrong
    // key; 5xx = it's having trouble; 404 = a model name it no longer has.
    // Whatever it is, another service may still answer, so model.js tries the next.
    const why = res.status === 429 ? "is at its limit" : res.status >= 500 ? "is having trouble" : `refused the request (${res.status})`;
    throw new ServiceUnavailable(`${service.name} ${why}.`, res.status === 429 ? waitTime(res, detail) : null);
  }

  // The reply arrives as "server-sent events": lines starting with "data: ",
  // each holding a small piece. Tool calls also arrive in pieces, numbered by
  // `index`, with their arguments as text to be joined up.
  let content = "";
  const calls = [];
  for await (const data of events(res.body)) {
    if (data === "[DONE]") break;
    let part;
    try {
      part = JSON.parse(data);
    } catch {
      continue;
    }
    if (part.error) {
      console.error(`[assistant] ${service.name} error:`, part.error);
      // Nothing written yet: another service can still answer instead.
      if (!content) throw new ServiceUnavailable(`${service.name} stopped with an error.`);
      throw new AIError("The AI model stopped unexpectedly. Please try again.");
    }
    const delta = part.choices?.[0]?.delta ?? {};
    if (delta.content) {
      content += delta.content;
      onText(delta.content);
    }
    for (const piece of delta.tool_calls ?? []) {
      // Gemini sends each call whole, without an index; others number their pieces.
      const i = piece.index ?? calls.length;
      calls[i] ??= { name: "", args: "" };
      if (piece.function?.name) calls[i].name += piece.function.name;
      if (piece.function?.arguments) calls[i].args += piece.function.arguments;
      if (piece.id) calls[i].id ??= piece.id;
      // Gemini's "thought signature" (see toOpenAI): kept to send back unchanged.
      if (piece.extra_content) calls[i].extra = piece.extra_content;
    }
  }

  const toolCalls = calls.filter(Boolean).map(({ name, args, id, extra }) => ({
    function: { name, arguments: parseArgs(args) },
    ...(id && { id }),
    ...(extra && { extra_content: extra }),
  }));
  return { content, toolCalls };
}

// Our conversation is kept in Ollama's shape. OpenAI-style services want two
// differences: tool calls carry an id and their arguments as text, and each
// tool result names the id of the call it answers.
//
// Gemini also wants back the "thought signature" it attached to each tool call
// (a sealed note of its reasoning), or it refuses the next step. Calls it didn't
// make (cards from earlier in the chat, or from another service) have none, so
// they get the stand-in Google provides for that case.
const NO_SIGNATURE = { google: { thought_signature: "skip_thought_signature_validator" } };

function toOpenAI(messages, service) {
  const out = [];
  let waiting = []; // ids of the last tool calls, in order, waiting for their results
  let n = 0;
  for (const m of messages) {
    if (m.role === "assistant" && m.tool_calls?.length) {
      waiting = m.tool_calls.map((call) => call.id ?? `call_${++n}`);
      out.push({
        role: "assistant",
        content: m.content || null,
        tool_calls: m.tool_calls.map((call, i) => ({
          id: waiting[i],
          type: "function",
          function: { name: call.function.name, arguments: JSON.stringify(call.function.arguments ?? {}) },
          ...(service.thoughtSignatures && { extra_content: call.extra_content ?? NO_SIGNATURE }),
        })),
      });
    } else if (m.role === "tool") {
      out.push({ role: "tool", tool_call_id: waiting.shift() ?? `call_${++n}`, content: String(m.content) });
    } else {
      out.push({ role: m.role, content: m.content });
    }
  }
  return out;
}

// How long a service at its limit says to wait, in milliseconds, or null.
// Groq sends a "retry-after" header in seconds; Gemini writes "retryDelay": "33s"
// (or "retry in 33.4s") in its message.
function waitTime(res, detail) {
  const header = Number(res.headers.get("retry-after"));
  if (header > 0) return header * 1000;
  const seconds = detail.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/)?.[1] ?? detail.match(/(?:retry|try again) in (\d+(?:\.\d+)?)s/i)?.[1];
  return seconds ? Math.ceil(Number(seconds) * 1000) : null;
}

// A model that writes broken arguments gets an empty set; the tool then tells it what's missing.
function parseArgs(text) {
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

// Reads "data: …" lines. A network piece can end mid-line, so the end waits for the next piece.
async function* events(body) {
  let rest = "";
  for await (const text of body.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + text).split("\n");
    rest = lines.pop();
    for (const line of lines) if (line.startsWith("data:")) yield line.slice(5).trim();
  }
  if (rest.startsWith("data:")) yield rest.slice(5).trim();
}
