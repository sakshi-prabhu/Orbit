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

export default mongoose.models.Reminder || mongoose.model("Reminder", reminderSchema);
