// A to-do item on the Tasks page.
import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    // Who owns this record. Every query will filter by it, so users only see their own data.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    notes: { type: String, default: "" },
    done: { type: Boolean, default: false },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    // Optional. A plain day as "YYYY-MM-DD" text, like Habit's dates: a due day has no
    // time, and storing a full Date could shift it to the day before in some time zones.
    dueDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    // Optional: notify on the due day at this time ("16:00", the user's own clock), and
    // the day that was sent. Without a time it's only in the daily message. See src/lib/push/daily.js.
    remindTime: { type: String, match: /^\d{2}:\d{2}$/ },
    notifiedOn: String,
    // When the task was ticked off; empty while it's still open.
    // `expires` makes a MongoDB "TTL index": MongoDB checks about once a minute and
    // deletes any task whose completedAt is more than 15 days old. Open tasks have
    // no completedAt, so they are never removed automatically, only by the user.
    completedAt: { type: Date, expires: "15d" },
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

// Reuse the model if it was already compiled (happens on dev reloads).
export default mongoose.models.Task || mongoose.model("Task", taskSchema);
