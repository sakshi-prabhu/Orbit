// How many questions one user asked the assistant on one day.
// Free AI services allow only so many requests a day for everyone together,
// so each user gets a daily share (see src/lib/data/assistant-usage.js).
import mongoose from "mongoose";

const assistantUsageSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // A UTC day, "YYYY-MM-DD": the same for everyone, so changing your time zone
    // doesn't give you a fresh day.
    day: { type: String, required: true },
    count: { type: Number, default: 0 },
    // Like Reminder.sentAt: `expires` makes MongoDB delete old days by itself.
    createdAt: { type: Date, default: Date.now, expires: "3d" },
  },
  { versionKey: false }
);

// One row per user per day. Also what makes counting safe when two questions
// arrive at once (see takeQuestion).
assistantUsageSchema.index({ userId: 1, day: 1 }, { unique: true });

export default mongoose.models.AssistantUsage || mongoose.model("AssistantUsage", assistantUsageSchema);
