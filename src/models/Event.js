// Something that happens at a set time, shown on the Calendar page.
import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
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
  },
  { timestamps: true }
);

// The calendar asks "which events fall in this week?", so index by start time.
eventSchema.index({ start: 1 });

export default mongoose.models.Event || mongoose.model("Event", eventSchema);
