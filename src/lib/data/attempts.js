// Limits on password guesses and new accounts, now that anyone can open Orbit.
//
// Every try is counted BEFORE the password is checked, so many guesses sent at the
// same moment can't slip through together. A correct password gives the try back,
// so in practice only wrong ones count. The counts are in the database, so they
// survive a restart and are shared if the host runs several copies of Orbit.
import "server-only";
import { createHmac } from "node:crypto";
import { connectDB } from "@/lib/db/connect";
import Attempt from "@/models/Attempt";

const MINUTE = 60_000;

// The order matters: a try stopped by the first rule isn't counted by the next ones.
// So one visitor alone can't use up an email's total and lock its owner out.
const passwordRules = (email, ip) => [
  { key: `login:${email}:${ip}`, max: 5, ms: 15 * MINUTE }, // one visitor guessing one account
  { key: `login-ip:${ip}`, max: 30, ms: 15 * MINUTE }, // one visitor trying many accounts
  { key: `login-email:${email}`, max: 100, ms: 60 * MINUTE }, // many visitors guessing one account
];
// Not too low: a whole college or office can share one internet address.
const signupRules = (ip) => [{ key: `signup:${ip}`, max: 10, ms: 60 * MINUTE }];

// Each returns null when it's fine to go on, or the message to show.
export const takePasswordTry = (email, ip) => take(passwordRules(email, ip));
export const takeSignup = (ip) => take(signupRules(ip));

// After a correct password: this visitor starts fresh for this account.
export async function giveBackPasswordTry(email, ip) {
  const [mine, ...others] = passwordRules(email, ip).map((rule) => scramble(rule.key));
  await Attempt.deleteOne({ _id: mine });
  await Attempt.updateMany({ _id: { $in: others }, count: { $gt: 0 } }, { $inc: { count: -1 } });
}

async function take(rules) {
  await connectDB();
  for (const { key, max, ms } of rules) {
    const { count, resetAt } = await addOne(scramble(key), ms);
    if (count > max) {
      const minutes = Math.max(1, Math.ceil((resetAt - Date.now()) / MINUTE));
      return `Too many tries. Please wait ${minutes} ${minutes === 1 ? "minute" : "minutes"} and try again.`;
    }
  }
  return null;
}

// Adds 1 in a single database step, starting again at 1 if the old count has run out.
// (MongoDB deletes old rows only about once a minute, so they can still be there.)
async function addOne(_id, ms, retry = true) {
  const now = new Date();
  const running = { $gt: ["$resetAt", now] };
  try {
    return await Attempt.findOneAndUpdate(
      { _id },
      [{
        $set: {
          count: { $cond: [running, { $add: ["$count", 1] }, 1] },
          resetAt: { $cond: [running, "$resetAt", new Date(now.getTime() + ms)] },
        },
      }],
      { upsert: true, returnDocument: "after", updatePipeline: true }
    );
  } catch (err) {
    // 11000: another try made the row at the same moment. It exists now, so count again.
    if (err.code === 11000 && retry) return addOne(_id, ms, false);
    throw err;
  }
}

// One-way, and keyed with our secret, so the table never shows who tried to log in.
const scramble = (key) => createHmac("sha256", process.env.SESSION_SECRET).update(key).digest("base64url");
