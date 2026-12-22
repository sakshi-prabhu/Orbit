// Everything the assistant is able to do. The model can't touch the database:
// it can only ask for one of these by name, and we decide what happens.
import "server-only";
import { findDone, findItem } from "./find-done";
import { loadItems, pick } from "./find-item";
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

  if (name === "suggest_undone" || name === "suggest_delete" || name === "suggest_edit") {
    const action = name.replace(/^suggest_/, "");
    if (typeof args.name !== "string" || !args.name.trim()) return { result: "Error: name is missing." };
    const { match, problem } = await findItem(args.name, action, context);
    if (problem) return { result: problem };

    if (action === "undone") {
      return { result: "Shown to the user. Not unticked until they confirm.", suggestion: { kind: "undone", what: match.what, id: match.id, name: match.name } };
    }
    if (action === "delete") {
      const { what, id, name: itemName, day, time } = match;
      return { result: "Shown to the user. Not deleted until they confirm.", suggestion: { kind: "delete", what, id, name: itemName, day, time } };
    }
    const { error, suggestion } = editSuggestion(match, args, context);
    if (error) return { result: `Error: ${error}` };
    return { result: "Shown to the user. Not changed until they confirm.", suggestion };
  }

  const kind = name.replace(/^suggest_/, "");
  // "Add milk to my shopping list": the model makes that a new task, but if there's a
  // note with that name, the user means adding a line to it.
  // Only once per message: a second task in the same message is a real task.
  if ((kind === "task" || kind === "note") && !context.addedToNote) {
    const toNote = await addToNoteInstead(context);
    if (toNote) {
      context.addedToNote = true;
      return toNote;
    }
  }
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

// "add/put/write X to/in/on my Y (note)", where Y is one of the user's notes.
async function addToNoteInstead(context) {
  const words = context.said.match(/^\s*(?:please\s+)?(?:add|put|write)\s+(.+?)\s+(?:to|in|into|on|onto)\s+(?:my|the)\s+(.+?)\s*(?:note)?\s*[.!]?\s*$/i);
  if (!words) return null;
  const { match } = pick(words[2], await loadItems(["note"], context));
  if (!match) return null;
  const suggestion = { kind: "edit", what: "note", id: match.id, name: match.name, addText: words[1].trim().slice(0, 5000) };
  return { result: `Shown to the user as adding a line to the note "${match.name}". Not changed until they confirm.`, suggestion };
}

// The card for changing `item`. Only what fits that kind is used; anything else
// the model sent is left out. Returns { suggestion } or { error } for the model.
function editSuggestion(item, args, { today, timeZone }) {
  const parsed = SUGGESTIONS.edit.pick({ title: true, day: true, time: true, priority: true, addText: true }).safeParse(args);
  if (!parsed.success) return { error: explain(parsed.error).replace(/^Error: /, "") };
  const { title, day, time, priority, addText } = parsed.data;
  if (day && day < today && item.what !== "event") return { error: `that day is in the past. Today is ${today}.` };

  const s = { kind: "edit", what: item.what, id: item.id, name: item.name };
  if (title && title !== item.name) s.title = title;
  let changes = Boolean(s.title);

  if (item.what === "task") {
    Object.assign(s, { day: day ?? item.dueDate, priority: priority ?? item.priority, from: { day: item.dueDate, priority: item.priority } });
    changes ||= (day && day !== item.dueDate) || (priority && priority !== item.priority);
  }
  if (item.what === "event" || item.what === "reminder") {
    Object.assign(s, { day: day ?? item.day, time: time ?? item.time, from: { day: item.day, time: item.time } });
    changes ||= (day && day !== item.day) || (time && time !== item.time);
    // Moving a reminder to a time that has passed would only be refused on saving.
    if (item.what === "reminder" && s.day === today && s.time < timeIn(Date.now(), timeZone)) {
      return { error: `that time has passed. It's now ${timeIn(Date.now(), timeZone)}.` };
    }
  }
  if (item.what === "note" && addText) {
    s.addText = addText;
    changes = true;
  }
  if (!changes) return { error: `nothing to change for ${item.what} "${item.name}". Ask the user what to change, or pass the new title, day, time, priority or addText.` };
  return { suggestion: s };
}

const explain = (error) => `Error: ${error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`;
