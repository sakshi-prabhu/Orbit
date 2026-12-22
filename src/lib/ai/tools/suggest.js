// The "suggest_..." tools: how the assistant adds, ticks off, changes and deletes things.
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

const ITEM_KINDS = ["task", "event", "reminder", "note", "habit"];
const id = z.string().max(50);
const name = z.string().max(200);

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
  // Unticking, changing and deleting something that exists. find-done.js fills in which one.
  undone: z.object({ what: z.enum(["task", "habit"]), id, name }),
  delete: z.object({ what: z.enum(ITEM_KINDS), id, name, day: optional(day), time: optional(time) }),
  // The day and time hold the values the card will save (the old ones if they don't
  // change); `from` holds the old ones, so only real changes are sent.
  edit: z.object({
    what: z.enum(ITEM_KINDS),
    id,
    name,
    title: optional(z.string().trim().min(1).max(200)),
    day: optional(day),
    time: optional(time),
    priority: optional(z.enum(["low", "medium", "high"])),
    addText: optional(z.string().trim().min(1).max(5000)),
    from: z.object({ day: optional(day), time: optional(time), priority: optional(z.enum(["low", "medium", "high"])) }).optional(),
  }),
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
  tool(
    "undone",
    "Untick a task or habit that was marked as done by mistake.",
    { name: text("The task or habit, in the user's words") },
    ["name"]
  ),
  tool(
    "edit",
    "Change something the user already has: rename it, move it to another day or time, change a task's priority, or add text to a note. Pass only what changes.",
    {
      what: { type: "string", enum: ITEM_KINDS, description: "Optional: the kind of thing, if known" },
      name: text("The thing to change, in the user's words, such as 'dentist' or 'shopping list'"),
      title: text("New name. Leave out if it stays the same."),
      day: text("New day, YYYY-MM-DD. For a task, its due date. Leave out if it stays the same."),
      time: text("New time, 24-hour HH:MM. Leave out if it stays the same."),
      priority: { type: "string", enum: ["low", "medium", "high"], description: "New priority of a task" },
      addText: text("Text to add at the end of a note"),
    },
    ["name"]
  ),
  tool(
    "delete",
    "Delete something the user already has. Also for cancelling an event or a reminder.",
    {
      what: { type: "string", enum: ITEM_KINDS, description: "Optional: the kind of thing, if known" },
      name: text("The thing to delete, in the user's words, such as 'dentist' or 'electricity bill'"),
    },
    ["name"]
  ),
];
