// A message to push to the user at a set time.
// The cron job (api/cron/send-reminders) will look for reminders that are
// due and not yet sent, send them, then set `sent` to true.
import mongoose from "mongoose";

const reminderSchema = new mongoose.Schema(
  {
    // Who owns this record. Every query will filter by it, so users only see their own data.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    message: { type: String, required: true, trim: true, maxlength: 300 },
    remindAt: { type: Date, required: true },
    sent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Matches the cron job's question exactly: "unsent, and remindAt is in the past".
reminderSchema.index({ sent: 1, remindAt: 1 });

export default mongoose.models.Reminder || mongoose.model("Reminder", reminderSchema);
