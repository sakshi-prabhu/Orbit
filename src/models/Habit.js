// A habit you want to do every day, shown on the Habits page.
// Each day you tick it off, that date is added to `completions`.
// The streak (days in a row) is worked out from that list, not stored,
// so it can never get out of sync.
import mongoose from "mongoose";

const habitSchema = new mongoose.Schema(
  {
    // Who owns this record. Every query will filter by it, so users only see their own data.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    // Dates as "YYYY-MM-DD" text. Plain dates avoid time-zone surprises:
    // "2026-12-10" means the same day wherever the server runs.
    completions: [{ type: String, match: /^\d{4}-\d{2}-\d{2}$/ }],
    archived: { type: Boolean, default: false },
    // Optional: notify every day at this time ("07:30", the user's own clock), and the
    // last day that was sent. See src/lib/push/daily.js.
    remindTime: { type: String, match: /^\d{2}:\d{2}$/ },
    notifiedOn: String,
  },
  { timestamps: true }
);

export default mongoose.models.Habit || mongoose.model("Habit", habitSchema);
