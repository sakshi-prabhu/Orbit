// The "look_up" tool: lets the assistant read the user's own data.
// It answers in short lines of text, because the model reads text, and less
// text means a faster answer.
//
// userId always comes from the session, never from the model, so the assistant
// can't read anyone else's data whatever it's asked.
import "server-only";
import * as z from "zod";
import { listEvents } from "@/lib/data/events";
import { listHabits } from "@/lib/data/habits";
import { listNotes } from "@/lib/data/notes";
import { listReminders } from "@/lib/data/reminders";
import { listTasks } from "@/lib/data/tasks";
import { addDays } from "@/lib/utils/dates";
import { currentStreak } from "@/lib/utils/streaks";
import { dayIn, timeIn, withWeekday } from "./when";

const MAX_LINES = 40;

export const lookUpTool = {
  type: "function",
  function: {
    name: "look_up",
    description: "Read the user's saved data, to answer a question about it. Not for adding things.",
    parameters: {
      type: "object",
      required: ["what"],
      properties: {
        what: { type: "string", enum: ["tasks", "events", "reminders", "notes", "habits"] },
        from: { type: "string", description: "First day, YYYY-MM-DD. Optional." },
        to: { type: "string", description: "Last day, YYYY-MM-DD. Optional." },
        query: { type: "string", description: "Words to find in notes. Only for notes." },
      },
    },
  },
};

// Small models sometimes send "" for something they mean to leave out.
const optional = (schema) => z.preprocess((v) => (v === "" || v === null ? undefined : v), schema.optional());

export const LookUpArgs = z.object({
  what: z.enum(["tasks", "events", "reminders", "notes", "habits"]),
  from: optional(z.iso.date()),
  to: optional(z.iso.date()),
  query: optional(z.string()),
});

export async function lookUp({ what, from, to, query }, { userId, timeZone, today }) {
  const inRange = (day) => (!from || day >= from) && (!to || day <= to);
  let lines;

  if (what === "tasks") {
    const tasks = await listTasks(userId);
    lines = tasks
      .filter((t) => (from || to ? t.dueDate && inRange(t.dueDate) : true))
      .map((t) => {
        const due = t.dueDate ? `due ${withWeekday(t.dueDate)}` : "no due date";
        const state = t.done ? "done" : t.dueDate && t.dueDate < today ? "OVERDUE" : "open";
        return `${t.title} (${state}, ${due}${t.remindTime ? ` at ${t.remindTime}` : ""}, ${t.priority} priority)`;
      });
    // Asking about certain days skips tasks without a day, so mention those.
    const undated = tasks.filter((t) => !t.done && !t.dueDate);
    if ((from || to) && undated.length > 0) {
      lines.push(`Open tasks with no due date: ${undated.slice(0, 10).map((t) => t.title).join(", ")}`);
    }
  }

  if (what === "events") {
    const first = from ?? today;
    const last = to ?? addDays(first, 30);
    const events = await listEvents(userId, first, last);
    lines = events
      .map((e) => {
        const start = e.allDay ? e.start.slice(0, 10) : dayIn(e.start, timeZone);
        const end = e.allDay ? e.end.slice(0, 10) : dayIn(e.end, timeZone);
        return { ...e, startDay: start, endDay: end };
      })
      // listEvents fetches a day extra on each side; keep only the days asked for.
      .filter((e) => e.startDay <= last && e.endDay >= first)
      .map((e) => {
        const endDay = e.endDay === e.startDay ? "" : ` to ${withWeekday(e.endDay)}`;
        const when = e.allDay
          ? `${withWeekday(e.startDay)}${endDay}, all day`
          : `${withWeekday(e.startDay)} ${timeIn(e.start, timeZone)} to${endDay.replace(" to", "")} ${timeIn(e.end, timeZone)}`;
        return `${e.title}: ${when}`;
      });
  }

  if (what === "reminders") {
    const reminders = await listReminders(userId);
    lines = reminders
      .filter((r) => inRange(dayIn(r.remindAt, timeZone)))
      .map((r) => `${r.message}: ${withWeekday(dayIn(r.remindAt, timeZone))} ${timeIn(r.remindAt, timeZone)}${{ ringing: " (ringing now)", missed: " (missed)", done: " (already sent)" }[r.state] ?? ""}`);
  }

  if (what === "habits") {
    const habits = await listHabits(userId);
    lines = habits
      .filter((h) => !h.archived)
      .map((h) => `${h.name}: ${h.completions.includes(today) ? "done today" : "not done today"}, streak ${currentStreak(h.completions, today)} days${h.remindTime ? `, notifies at ${h.remindTime}` : ""}`);
  }

  if (what === "notes") {
    const notes = findNotes(await listNotes(userId), query);
    lines = notes.map((n) => {
      const tags = n.tags.length ? ` [tags: ${n.tags.join(", ")}]` : "";
      // With a search, show the text; without one, only a short preview of each note.
      return `"${n.title}"${tags}: ${n.content.slice(0, query ? 1500 : 100)}`;
    });
  }

  if (lines.length === 0) return `No ${what} found.`;
  const extra = lines.length > MAX_LINES ? `\n(and ${lines.length - MAX_LINES} more)` : "";
  return lines.slice(0, MAX_LINES).map((l) => `- ${l}`).join("\n") + extra;
}

// The best 5 matches: notes containing the most of the searched words come first.
function findNotes(notes, query) {
  const words = (query ?? "").toLowerCase().split(/[\s,#]+/).filter(Boolean);
  if (words.length === 0) return notes;
  return notes
    .map((note) => {
      const text = `${note.title} ${note.content} ${note.tags.join(" ")}`.toLowerCase();
      return { note, score: words.filter((w) => text.includes(w)).length };
    })
    .filter((n) => n.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((n) => n.note);
}
