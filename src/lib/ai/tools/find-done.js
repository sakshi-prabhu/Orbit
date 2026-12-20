// Finds which open task or habit the user means by "I walked" or "the electricity bill".
// The model only passes on the words; matching them is done here, because small
// models are bad at copying ids and sometimes pick something that doesn't exist.
import "server-only";
import { listHabits } from "@/lib/data/habits";
import { listTasks } from "@/lib/data/tasks";

const IGNORE = new Set(["a", "an", "the", "my", "to", "of", "for", "and", "task", "habit", "today", "daily", "done", "did", "i"]);

// "Solving LeetCode daily" -> ["solv", "leetcod"], so that solve, solved and solving all match.
const wordsOf = (text) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((w) => w && !IGNORE.has(w))
    .map((w) => (w.length > 3 ? w.replace(/(ing|ed|es|e|s)$/, "") : w));

// Returns { match: { what, id, name } }, or { problem } with a sentence for the model to pass on.
export async function findDone(text, { userId, today }) {
  const [tasks, habits] = await Promise.all([listTasks(userId), listHabits(userId)]);
  const items = [
    ...tasks.map((t) => ({ what: "task", id: t.id, name: t.title, done: t.done })),
    ...habits.filter((h) => !h.archived).map((h) => ({ what: "habit", id: h.id, name: h.name, done: h.completions.includes(today) })),
  ];

  const wanted = wordsOf(text);
  const scored = items
    .map((item) => {
      const words = wordsOf(item.name);
      const shared = wanted.filter((w) => words.includes(w)).length;
      // Both directions count: "walk" fits "Walk" better than "Walk the dog".
      // Good enough when at least half of what the user said is in the name ("paid the electricity"),
      // or the whole name is in what they said ("read for 20 minutes" fits "Read").
      const fits = shared > 0 && (shared >= wanted.length / 2 || shared === words.length);
      return { item, fits, score: shared / (wanted.length || 1) + shared / (words.length || 1) };
    })
    .filter((s) => s.fits);

  const open = scored.filter((s) => !s.item.done);
  if (open.length === 0) {
    if (scored.length > 0) return { problem: `"${scored[0].item.name}" is already done.` };
    return { problem: `The user has no open task or habit like "${text}". Tell them so.` };
  }

  const top = Math.max(...open.map((s) => s.score));
  const best = open.filter((s) => s.score === top).map((s) => s.item);
  if (best.length > 1) {
    return { problem: `Several match. Ask the user which one: ${best.map((i) => `${i.what} "${i.name}"`).join(", ")}.` };
  }
  const { what, id, name } = best[0];
  return { match: { what, id, name } };
}
