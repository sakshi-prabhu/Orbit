// Which AI service answers the assistant, chosen with one setting:
//
//   AI_SERVICES=ollama          on your own computer (the default): private, no limits
//   AI_SERVICES=gemini,groq     online: Gemini first, Groq if Gemini can't answer
//
// Services are tried in that order. If one is at its free limit, down, or has a
// wrong key, the next one answers instead, and the one that failed is skipped
// for as long as it asked (or a minute), so the next question doesn't wait for it.
// The free limits are per minute, so if every service is resting but one is back
// within WAIT_MS, we wait for it rather than give up.
//
// Settings for each service (only the API key is needed; the rest have defaults):
//   gemini      GEMINI_API_KEY      GEMINI_MODEL       (free key: aistudio.google.com)
//   groq        GROQ_API_KEY        GROQ_MODEL         (free key: console.groq.com)
//   openrouter  OPENROUTER_API_KEY  OPENROUTER_MODEL   (free key: openrouter.ai)
//   custom      CUSTOM_AI_API_KEY   CUSTOM_AI_MODEL    CUSTOM_AI_URL (any other OpenAI-style service)
//   ollama      OLLAMA_URL          OLLAMA_MODEL       (see ollama.js)
// Model names change over time; set the *_MODEL setting to pick a newer one.
// GEMINI_URL, GROQ_URL and OPENROUTER_URL can change the address too (for tests).
import "server-only";
import { AIError, NoServiceAnswered, ServiceUnavailable } from "./errors";
import { chat as ollamaChat } from "./ollama";
import { chat as openAIChat } from "./openai-compatible";

const ONLINE = {
  gemini: {
    url: process.env.GEMINI_URL || "https://generativelanguage.googleapis.com/v1beta/openai",
    key: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || "gemini-flash-lite-latest",
    thoughtSignatures: true, // see openai-compatible.js
  },
  groq: {
    url: process.env.GROQ_URL || "https://api.groq.com/openai/v1",
    key: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
    extra: { reasoning_effort: "low" }, // this model "thinks" first; keep that short
  },
  openrouter: {
    url: process.env.OPENROUTER_URL || "https://openrouter.ai/api/v1",
    key: process.env.OPENROUTER_API_KEY,
    model: process.env.OPENROUTER_MODEL || "openrouter/free",
  },
  custom: {
    url: process.env.CUSTOM_AI_URL,
    key: process.env.CUSTOM_AI_API_KEY,
    model: process.env.CUSTOM_AI_MODEL,
  },
};

// The services to try, in order. Online ones without an API key are left out.
const services = (process.env.AI_SERVICES || "ollama")
  .split(",")
  .map((name) => name.trim().toLowerCase())
  .filter(Boolean)
  .flatMap((name) => {
    if (name === "ollama") return [{ name: "Ollama", chat: ollamaChat }];
    const online = ONLINE[name];
    if (!online) {
      console.warn(`[assistant] AI_SERVICES: unknown service "${name}", skipped.`);
      return [];
    }
    if (!online.key || !online.url || !online.model) {
      console.warn(`[assistant] AI_SERVICES: ${name} is missing its API key, address or model name, skipped.`);
      return [];
    }
    const service = { ...online, name: name[0].toUpperCase() + name.slice(1) };
    return [{ name: service.name, chat: (args) => openAIChat(service, args) }];
  });

// True when an online service is used, so the daily question limit applies.
export const usesOnlineAI = services.some((s) => s.name !== "Ollama");

const restingUntil = new Map(); // service name -> time it may be tried again
const REST_MS = 60_000; // when a service doesn't say how long
const MAX_REST_MS = 10 * 60_000;
const WAIT_MS = 20_000; // the longest a question waits for a service to be back
const sleep = (ms, signal) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(timer), resolve()), { once: true });
  });

// Same as ollama.js's chat(): returns { content, toolCalls }.
export async function chat(args) {
  try {
    return await tryEach(args);
  } catch (err) {
    // Everyone was busy. If a service is back soon, wait for it and try once more.
    const soonest = Math.min(...services.map((s) => restingUntil.get(s.name) ?? 0)) - Date.now();
    if (!(err instanceof NoServiceAnswered) || !usesOnlineAI || soonest > WAIT_MS || args.signal?.aborted) throw err;
    await sleep(Math.max(soonest, 0) + 250, args.signal);
    if (args.signal?.aborted) throw err;
    return tryEach(args);
  }
}

async function tryEach(args) {
  if (services.length === 0) {
    throw new NoServiceAnswered("No AI service is set up. Check AI_SERVICES and the API keys in the settings.");
  }
  // Resting services go last, not away: if all are resting, still try them.
  const now = Date.now();
  const order = [...services].sort((a, b) => (restingUntil.get(a.name) > now) - (restingUntil.get(b.name) > now));

  let lastError;
  for (const service of order) {
    let wrote = false;
    try {
      const reply = await service.chat({ ...args, onText: (text) => ((wrote = true), args.onText(text)) });
      restingUntil.delete(service.name);
      return reply;
    } catch (err) {
      // Once words are on the user's screen, another service can't take over cleanly.
      if (!(err instanceof ServiceUnavailable) || wrote || args.signal?.aborted) throw err;
      console.warn(`[assistant] ${err.message} Trying the next service.`);
      restingUntil.set(service.name, Date.now() + Math.min(err.retryAfterMs ?? REST_MS, MAX_REST_MS));
      lastError = err;
    }
  }
  // Every service failed. On your own computer (Ollama only), its message says
  // how to fix it; online, people just need to know to try later.
  if (!usesOnlineAI) throw new NoServiceAnswered(lastError.message);
  throw new NoServiceAnswered("The assistant is very busy right now. Please try again in a few minutes.");
}
