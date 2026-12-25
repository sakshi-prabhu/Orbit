// Finds which of the user's things they mean by "the dentist" or "my leetcode habit".
// The model only passes on the words; matching them is done here, because small
// models are bad at copying ids and sometimes pick something that doesn't exist.
import "server-only";
import { listEvents } from "@/lib/data/events";
import { listHabits } from "@/lib/data/habits";
import { listNotes } from "@/lib/data/notes";
import { listReminders } from "@/lib/data/reminders";
import { listTasks } from "@/lib/data/tasks";
import { addDays } from "@/lib/utils/dates";
import { dayIn, timeIn, withWeekday } from "./when";

export const KINDS = ["task", "event", "reminder", "note", "habit"];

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

// The one kind ("habit", "task", ...) the text names, or null if it names none or several.
export function kindIn(text, among = KINDS) {
  const words = rawWords(text);
  const named = among.filter((kind) => words.includes(kind) || words.includes(`${kind}s`));
  return named.length === 1 ? named[0] : null;
}

// How a thing is named to the model: `event "Dentist" on Friday 2026-12-25 at 16:00`.
export function describe(item) {
  const when = item.day ? ` on ${withWeekday(item.day)}${item.time ? ` at ${item.time}` : ""}` : "";
  return `${item.what} "${item.name}"${when}`;
}

// The user's things of the given kinds, in one shape: { what, id, name, ... }.
export async function loadItems(kinds, { userId, timeZone, today }) {
  const load = {
    task: async () =>
      (await listTasks(userId)).map((t) => ({ what: "task", id: t.id, name: t.title, done: t.done, dueDate: t.dueDate ?? "", time: t.remindTime ?? "", priority: t.priority })),
    // From a month back to a year ahead: older events are rarely changed.
    event: async () =>
      (await listEvents(userId, addDays(today, -30), addDays(today, 365))).map((e) => ({
        what: "event",
        id: e.id,
        name: e.title,
        day: e.allDay ? e.start.slice(0, 10) : dayIn(e.start, timeZone),
        time: e.allDay ? "" : timeIn(e.start, timeZone),
      })),
    reminder: async () =>
      (await listReminders(userId)).map((r) => ({
        what: "reminder",
        id: r.id,
        name: r.message,
        day: dayIn(r.remindAt, timeZone),
        time: timeIn(r.remindAt, timeZone),
        sent: r.sent,
        fromEvent: Boolean(r.eventId),
      })),
    note: async () => (await listNotes(userId)).map((n) => ({ what: "note", id: n.id, name: n.title || n.content.slice(0, 60) })),
    habit: async () =>
      (await listHabits(userId)).map((h) => ({ what: "habit", id: h.id, name: h.name, time: h.remindTime ?? "", archived: h.archived, done: h.completions.includes(today) })),
  };
  return (await Promise.all(kinds.map((kind) => load[kind]()))).flat();
}

// Which of `items` the words fit, best first. `blocked(item)` gives a sentence
// for things that fit but can't be used (say, a task that's already done).
// Returns { match }, { problem } with a sentence for the model, or { none: true }.
export function pick(text, items, blocked = () => null) {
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
  if (scored.length === 0) return { none: true };

  const usable = scored.filter((s) => !blocked(s.item));
  if (usable.length === 0) return { problem: blocked(scored[0].item) };

  const top = Math.max(...usable.map((s) => s.score));
  const best = usable.filter((s) => s.score === top).map((s) => s.item);
  if (best.length > 1) return { problem: `Several match. Ask the user which one: ${best.map(describe).join(", ")}.` };
  return { match: best[0] };
}
