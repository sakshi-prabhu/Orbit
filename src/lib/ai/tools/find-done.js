// Finds which open task or habit the user means by "I walked" or "the electricity bill".
// The model only passes on the words; matching them is done here, because small
// models are bad at copying ids and sometimes pick something that doesn't exist.
import "server-only";
import { listHabits } from "@/lib/data/habits";
import { listTasks } from "@/lib/data/tasks";

const IGNORE = new Set(["a", "an", "the", "my", "to", "of", "for", "and", "task", "habit", "today", "daily", "done", "did", "i"]);

// "Solving LeetCode daily" -> ["solv", "leetcod"], so that solve, solved and solving all match.
const stem = (w) => (w.length > 3 ? w.replace(/(ing|ed|es|e|s)$/, "") : w);
const rawWords = (text) => text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
const wordsOf = (text) => rawWords(text).filter((w) => !IGNORE.has(w)).map(stem);

// What the user said, plus each pair of neighbouring words joined up, so that
// "leet code" also finds "LeetCode" and "work out" finds "Workout".
function saidWords(text) {
  const raw = rawWords(text);
  const pairs = raw.slice(1).map((w, i) => stem(raw[i] + w));
  return [...new Set([...wordsOf(text), ...pairs])];
}

// "habit" or "task" if the text names exactly one of them, otherwise null.
function kindIn(text) {
  const words = rawWords(text);
  const habit = words.includes("habit") || words.includes("habits");
  const task = words.includes("task") || words.includes("tasks");
  return habit === task ? null : habit ? "habit" : "task";
}

// Returns { match: { what, id, name } }, or { problem } with a sentence for the model to pass on.
export async function findDone(text, { userId, today, said = "" }) {
  const [tasks, habits] = await Promise.all([listTasks(userId), listHabits(userId)]);
  let items = [
    ...tasks.map((t) => ({ what: "task", id: t.id, name: t.title, done: t.done })),
    ...habits.filter((h) => !h.archived).map((h) => ({ what: "habit", id: h.id, name: h.name, done: h.completions.includes(today) })),
  ];
  // "the leetcode habit" means a habit, even if a task has the same words.
  // The model's words come first; if they don't say, the user's own message is checked.
  const kind = kindIn(text) ?? kindIn(said);
  if (kind) items = items.filter((i) => i.what === kind);

  const wanted = wordsOf(text);
  const extra = saidWords(text);
  const rated = items.map((item) => {
    const words = wordsOf(item.name);
    const sharedWords = words.filter((w) => extra.includes(w));
    const shared = sharedWords.length;
    // Both directions count: "walk" fits "Walk" better than "Walk the dog".
    // A close fit: at least half of what the user said is in the name ("paid the electricity"),
    // or the whole name is in what they said ("read for 20 minutes" fits "Read").
    const fits = shared > 0 && (shared >= wanted.length / 2 || shared === words.length);
    // A loose fit: one longer word in common ("practised leetcode for an hour" and "solving leetcode").
    const loose = sharedWords.some((w) => w.length >= 5);
    return { item, fits, loose, score: shared / (wanted.length || 1) + shared / (words.length || 1) };
  });
  // Loose fits are only used when nothing fits closely. The card still needs the
  // user's click, so a wrong guess costs one "No".
  let scored = rated.filter((s) => s.fits);
  if (scored.length === 0) scored = rated.filter((s) => s.loose);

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
