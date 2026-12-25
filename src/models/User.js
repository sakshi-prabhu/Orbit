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
    // Missing for people who only use Google.
    passwordHash: {
      type: String,
      required: [function () { return !this.googleId; }, "A password or a Google account is needed."],
      select: false,
    },
    // Google's own id for this person, if they sign in with Google.
    // sparse: the "unique" rule skips everyone who doesn't have one.
    googleId: { type: String, unique: true, sparse: true },
    // Logins made before this moment no longer count. Set when the password changes,
    // so anyone else who was logged in is out. Missing = never happened.
    sessionsFrom: Date,
    // Such as "Asia/Kolkata", saved by the browser. For notifications (src/lib/push/daily.js).
    timeZone: { type: String, index: true },
    // When the daily message about tasks comes: "09:00", or "off". Missing = 9 am.
    tasksMessage: { type: String, match: /^(off|\d{2}:\d{2})$/ },
    // The last day ("YYYY-MM-DD") that message was sent.
    tasksNotifiedOn: String,
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);
