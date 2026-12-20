// Talks to Ollama, the program that runs the AI model on this computer.
// Nothing here knows about tasks or notes, so to switch to another AI service,
// write a file with the same chat() function and import it in assistant.js.
import "server-only";

const URL_BASE = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL || "qwen3:4b-instruct";

// An error whose message is written for the user, so it's safe to show on the page.
export class AIError extends Error {}

// Sends the conversation and returns the model's reply: { content, toolCalls }.
//   messages  [{ role: "system" | "user" | "assistant" | "tool", content, ... }]
//   tools     what the model may ask us to do (see tools/index.js)
//   onText    called with each piece of text as soon as it's written
//   signal    stops the model when the user presses Stop or leaves
export async function chat({ messages, tools, onText, signal }) {
  let res;
  try {
    res = await fetch(`${URL_BASE}/api/chat`, {
      method: "POST",
      signal,
      body: JSON.stringify({
        model: MODEL,
        messages,
        tools,
        think: false, // skip the long "thinking out loud" step, which is slow without a GPU
        keep_alive: "10m", // keep the model in memory between questions, then free it
        options: {
          temperature: 0.2, // low = sticks to the facts
          num_ctx: 8192, // how much text (in tokens) it can consider at once
          num_predict: 1024, // longest reply, so it can't ramble forever
        },
      }),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new AIError("Ollama isn't running. Start it with: systemctl --user start ollama");
  }
  if (res.status === 404) throw new AIError(`The AI model isn't downloaded yet. Run: ollama pull ${MODEL}`);
  if (!res.ok) {
    console.error("[assistant] Ollama answered", res.status, await res.text());
    throw new AIError("The AI model couldn't answer. Please try again.");
  }

  // The reply arrives as many small JSON lines, a word or so in each.
  let content = "";
  const toolCalls = [];
  for await (const part of jsonLines(res.body)) {
    if (part.error) {
      console.error("[assistant] Ollama error:", part.error);
      throw new AIError("The AI model stopped unexpectedly. Please try again.");
    }
    if (part.message?.content) {
      content += part.message.content;
      onText(part.message.content);
    }
    if (part.message?.tool_calls) toolCalls.push(...part.message.tool_calls);
  }
  return { content, toolCalls };
}

// Network pieces can end in the middle of a line, so keep the unfinished end for the next round.
async function* jsonLines(body) {
  let rest = "";
  for await (const text of body.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + text).split("\n");
    rest = lines.pop();
    for (const line of lines) if (line.trim()) yield JSON.parse(line);
  }
  if (rest.trim()) yield JSON.parse(rest);
}
