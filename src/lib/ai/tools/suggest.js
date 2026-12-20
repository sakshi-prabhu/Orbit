// The "suggest_..." tools: how the assistant adds things and ticks them off.
//
// They DON'T save anything. Each one becomes a card on the page with an Add
// button, and only the user's click saves it. Small models sometimes get a date
// or a title wrong, so a person always checks first.
import "server-only";
import * as z from "zod";

const day = z.iso.date({ error: "must be a real date as YYYY-MM-DD" });
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "must be a 24-hour time as HH:MM" });
// Small models sometimes send "" for something they mean to leave out.
const optional = (schema) => z.preprocess((v) => (v === "" || v === null ? undefined : v), schema.optional());

// What a suggestion of each kind must contain. Also used to check the
// suggestions the browser sends back as part of the conversation.
export const SUGGESTIONS = {
  task: z.object({
    title: z.string().trim().min(1).max(200),
    dueDate: optional(day),
    priority: optional(z.enum(["low", "medium", "high"])),
  }),
  event: z
    .object({
      title: z.string().trim().min(1).max(200),
      day,
      startTime: optional(time),
      endTime: optional(time),
    })
    .refine((e) => !e.startTime || !e.endTime || e.endTime >= e.startTime, { error: "must not be before startTime", path: ["endTime"] }),
  reminder: z.object({ message: z.string().trim().min(1).max(300), day, time }),
  habit: z.object({ name: z.string().trim().min(1).max(100) }),
  // Ticking off a task, or a habit for today. find-done.js fills in which one.
  done: z.object({ what: z.enum(["task", "habit"]), id: z.string().max(50), name: z.string().max(200) }),
  note: z.object({ title: z.string().trim().max(200), content: z.string().max(10_000) }),
};

const text = (description) => ({ type: "string", description });

function tool(kind, description, properties, required) {
  return {
    type: "function",
    function: { name: `suggest_${kind}`, description, parameters: { type: "object", required, properties } },
  };
}

export const suggestTools = [
  tool(
    "task",
    "Add a to-do. Use for things to get done once.",
    {
      title: text("Short title, without the date"),
      dueDate: text("YYYY-MM-DD. Leave out if the user gave no day."),
      priority: { type: "string", enum: ["low", "medium", "high"] },
    },
    ["title"]
  ),
  tool(
    "event",
    "Add a calendar event. Use for appointments, meetings and plans on a day.",
    {
      title: text("Short title, without the date"),
      day: text("YYYY-MM-DD"),
      startTime: text("24-hour HH:MM. Leave out for an all-day event."),
      endTime: text("24-hour HH:MM. Leave out if not given."),
    },
    ["title", "day"]
  ),
  tool(
    "reminder",
    "Set a notification at an exact time. Use when the user says 'remind me'.",
    {
      message: text("What to remind about"),
      day: text("YYYY-MM-DD"),
      time: text("24-hour HH:MM"),
      inMinutes: { type: "integer", description: "Instead of day and time, for 'in 20 minutes' (20) or 'in 2 hours' (120)" },
    },
    ["message"]
  ),
  tool("habit", "Add a habit: something to do every day, such as walking, reading or practising.", { name: text("Short name, such as 'Walk'") }, ["name"]),
  tool(
    "done",
    "Tick off an existing task or habit. Use when the user says they did or finished something, or asks to mark it as done.",
    { name: text("What was done, in the user's words, such as 'electricity bill' or 'walk'") },
    ["name"]
  ),
  tool("note", "Save a note.", { title: text("Short title"), content: text("The full text of the note") }, ["title", "content"]),
];
