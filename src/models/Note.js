// A free-form note on the Notes page.
import mongoose from "mongoose";

const noteSchema = new mongoose.Schema(
  {
    // Who owns this record. Every query will filter by it, so users only see their own data.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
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
