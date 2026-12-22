// Finds the task or habit the user means for ticking off ("I walked"), unticking,
// changing or deleting. The word matching itself is in find-item.js.
import "server-only";
import { KINDS, kindIn, loadItems, pick } from "./find-item";

// Returns { match: { what, id, name } }, or { problem } with a sentence for the model to pass on.
export async function findDone(text, context) {
  let items = (await loadItems(["task", "habit"], context)).filter((i) => !i.archived);
  // "the leetcode habit" means a habit, even if a task has the same words.
  // The model's words come first; if they don't say, the user's own message is checked.
  const kind = kindIn(text, ["task", "habit"]) ?? kindIn(context.said ?? "", ["task", "habit"]);
  if (kind) items = items.filter((i) => i.what === kind);

  const found = pick(text, items, (i) => i.done && `"${i.name}" is already done.`);
  if (found.none) return { problem: `The user has no open task or habit like "${text}". Tell them so.` };
  if (found.problem) return found;
  const { what, id, name } = found.match;
  return { match: { what, id, name } };
}

// Why something can't be unticked, changed or deleted (null if it can).
const BLOCKED = {
  undone: (i) => (i.what === "habit" && i.done === false ? `"${i.name}" isn't ticked off today.` : i.done === false ? `"${i.name}" isn't ticked off.` : null),
  edit: (i) =>
    i.what === "reminder" && i.sent
      ? `The reminder "${i.name}" was already sent, so it can't be changed.`
      : i.what === "reminder" && i.fromEvent
        ? `The reminder "${i.name}" belongs to an event: change the event instead.`
        : null,
  delete: () => null,
};

// For unticking ("undone"), changing ("edit") or deleting ("delete").
// Returns { match } with the whole item, or { problem }.
export async function findItem(text, action, context) {
  const kinds = action === "undone" ? ["task", "habit"] : KINDS;
  // Archived habits can be deleted or renamed, but they aren't ticked any more.
  const items = (await loadItems(kinds, context)).filter((i) => action !== "undone" || !i.archived);

  // Only a kind named in words counts ("the leetcode habit"). The kind the model picks
  // is often a guess: with a task and a habit both called leetcode, it picked the task.
  const kind = kindIn(text, kinds) ?? kindIn(context.said ?? "", kinds);
  let found = kind ? pick(text, items.filter((i) => i.what === kind), BLOCKED[action]) : { none: true };
  // The kind named may be wrong ("the dentist task" that is really an event), so then try them all.
  if (found.none) found = pick(text, items, BLOCKED[action]);
  if (found.none) return { problem: `The user has no ${kind ?? "task, event, reminder, note or habit"} like "${text}". Tell them so.` };
  return found;
}
