// A person who can log in to Orbit.
// We never store the password itself, only a bcrypt "hash" of it: a scrambled
// version that can check a password but can't be turned back into one.
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    // unique: MongoDB refuses a second account with the same email.
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    // select: false = left out of every query unless asked for with .select("+passwordHash"),
    // so it can't leak by accident when we load a user for the page.
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);
