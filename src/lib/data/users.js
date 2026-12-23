// Finding and making accounts for people who sign in with Google.
import "server-only";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db/connect";
import User from "@/models/User";

// Returns one of:
//   { user }                 log them in (found, or a new account just made)
//   { needsPassword: true }  this email has a password account that isn't connected yet
//   { conflict: true }       this email's account is connected to another Google account
//
// Why ask for the password instead of connecting by email alone? Orbit doesn't
// check that an email is really yours when you sign up with a password. Someone
// could sign up with your email first, wait for you to use Google, and then read
// everything you save. The password proves both are the same person.
export async function findOrCreateGoogleUser({ googleId, email, name }) {
  await connectDB();

  const connected = await User.findOne({ googleId });
  if (connected) return { user: connected };

  const sameEmail = await User.findOne({ email });
  if (sameEmail) return sameEmail.googleId ? { conflict: true } : { needsPassword: true };

  try {
    return { user: await User.create({ googleId, email, name }) };
  } catch (err) {
    // 11000 = "duplicate key": two sign-ins at the same moment, and the other one made it.
    const user = err.code === 11000 && (await User.findOne({ googleId }));
    if (user) return { user };
    throw err;
  }
}

// Connects Google to a password account. Returns the user, or null if the password is wrong.
export async function connectGoogleUser({ googleId, email }, password) {
  await connectDB();
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) return null;
  // Only if it still isn't connected to anything.
  return User.findOneAndUpdate(
    { _id: user._id, googleId: { $exists: false } },
    { googleId },
    { returnDocument: "after" }
  );
}
