// Something that happens at a set time, shown on the Calendar page.
import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    // Who owns this record. Every query will filter by it, so users only see their own data.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: "" },
    start: { type: Date, required: true },
    end: {
      type: Date,
      required: true,
      validate: {
        validator(value) {
          return value >= this.start;
        },
        message: "An event cannot end before it starts.",
      },
    },
    allDay: { type: Boolean, default: false },
    color: { type: String, default: "blue" },
    // "Remind me N minutes before it starts". Empty = no reminder.
    // Only for timed events: an all-day event has no start time to count back from.
    remindBefore: { type: Number, min: 0 },
  },
  { timestamps: true }
);

// The calendar asks "which of MY events fall in this week?", so index by user, then start time.
eventSchema.index({ userId: 1, start: 1 });

export default mongoose.models.Event || mongoose.model("Event", eventSchema);
