// Everything the assistant is able to do. The model can't touch the database:
// it can only ask for one of these by name, and we decide what happens.
import "server-only";
import { findDone } from "./find-done";
import { LookUpArgs, lookUp, lookUpTool } from "./look-up";
import { SUGGESTIONS, suggestTools } from "./suggest";
import { dayIn, timeIn } from "./when";

export const tools = [lookUpTool, ...suggestTools];

// Runs one request from the model. Returns { result } (text for the model to
// read) and, for a suggestion, also { suggestion } (the card to show).
// Bad input isn't a crash: the model gets told what's wrong, so it can try again.
export async function runTool(name, args, context) {
  if (name === "look_up") {
    const parsed = LookUpArgs.safeParse(args);
    if (!parsed.success) return { result: explain(parsed.error) };
    return { result: await lookUp(parsed.data, context) };
  }

  if (name === "suggest_done") {
    if (typeof args.name !== "string" || !args.name.trim()) return { result: "Error: name is missing." };
    const { match, problem } = await findDone(args.name, context);
    if (problem) return { result: problem };
    return { result: "Shown to the user. Not ticked off until they confirm.", suggestion: { kind: "done", ...match } };
  }

  const kind = name.replace(/^suggest_/, "");
  if (name.startsWith("suggest_") && Object.hasOwn(SUGGESTIONS, kind)) {
    // "In 2 hours": we do the sum, because small models get clock arithmetic wrong.
    if (kind === "reminder" && args.inMinutes > 0) {
      const at = Date.now() + args.inMinutes * 60_000;
      args = { ...args, day: dayIn(at, context.timeZone), time: timeIn(at, context.timeZone) };
    }
    const parsed = SUGGESTIONS[kind].safeParse(args);
    if (!parsed.success) return { result: explain(parsed.error) };
    if ((parsed.data.dueDate ?? parsed.data.day) < context.today && kind !== "event") {
      return { result: `Error: that day is in the past. Today is ${context.today}.` };
    }
    return { result: "Shown to the user. Not saved until they press Add.", suggestion: { kind, ...parsed.data } };
  }

  return { result: `Error: there is no tool called ${name}.` };
}

const explain = (error) => `Error: ${error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`;
