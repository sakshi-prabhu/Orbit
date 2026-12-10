// A free-form note on the Notes page.
import mongoose from "mongoose";

const noteSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 200, default: "Untitled" },
    content: { type: String, default: "" },
    pinned: { type: Boolean, default: false },
    tags: [{ type: String, trim: true, lowercase: true }],
  },
  { timestamps: true }
);

// Lets the Notes page (and later the assistant) search inside notes.
noteSchema.index({ title: "text", content: "text" });

export default mongoose.models.Note || mongoose.model("Note", noteSchema);
