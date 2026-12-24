// A message to push to the user at a set time.
// The reminder timer (src/instrumentation.js) calls /api/cron/send-reminders
// every minute; that route finds reminders that are due and not yet sent,
// sends them as push notifications, then sets `sent` to true.
import mongoose from "mongoose";

const reminderSchema = new mongoose.Schema(
  {
    // Who owns this record. Every query will filter by it, so users only see their own data.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    message: { type: String, required: true, trim: true, maxlength: 300 },
    remindAt: { type: Date, required: true },
    sent: { type: Boolean, default: false },
    // Your own reminders keep ringing until you stop them (src/lib/push/send.js):
    //   nextAt: when to ring again; not set = not ringing (any more);
    //   rings:  how many times it has rung;
    //   doneAt: when you pressed Done. Rung out without it = missed.
    // Event reminders ring once and don't use these.
    nextAt: { type: Date },
    rings: { type: Number },
    doneAt: { type: Date },
    // Set when the reminder was made by a calendar event's "Remind me" option.
    // Changing or deleting the event changes or deletes this reminder too.
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", index: true },
    // When it was sent. Like Task.completedAt, `expires` makes a TTL index:
    // MongoDB deletes sent reminders 7 days later. Unsent ones are never removed.
    sentAt: { type: Date, expires: "7d" },
  },
  { timestamps: true }
);

// Matches the timer's question exactly: "unsent, and remindAt is in the past".
reminderSchema.index({ sent: 1, remindAt: 1 });
// "Which ones should ring again now?" sparse: only the ringing ones are in it.
reminderSchema.index({ nextAt: 1 }, { sparse: true });

export default mongoose.models.Reminder || mongoose.model("Reminder", reminderSchema);
