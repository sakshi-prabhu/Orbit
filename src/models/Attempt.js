// How many times something was tried lately, such as a wrong password for one
// email. Used to stop password guessing (see src/lib/data/attempts.js).
import mongoose from "mongoose";

const attemptSchema = new mongoose.Schema(
  {
    // What is counted, scrambled: no emails or internet addresses are stored here.
    _id: { type: String },
    count: { type: Number, default: 0 },
    // When the count starts again. expires: 0 = MongoDB deletes the row after this time.
    resetAt: { type: Date, expires: 0 },
  },
  { versionKey: false }
);

export default mongoose.models.Attempt || mongoose.model("Attempt", attemptSchema);
