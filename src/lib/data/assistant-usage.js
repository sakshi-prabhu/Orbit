// The daily question limit for the assistant.
//
// Online AI services are free only up to a daily limit shared by everyone, so
// each user may ask ASSISTANT_DAILY_LIMIT questions a day (20 unless set; 0 = no
// limit). With Ollama on your own computer there's nothing to share, so no limit.
// The count starts again at midnight UTC.
import "server-only";
import { connectDB } from "@/lib/db/connect";
import { usesOnlineAI } from "@/lib/ai/model";
import AssistantUsage from "@/models/AssistantUsage";

const setting = process.env.ASSISTANT_DAILY_LIMIT;
export const DAILY_LIMIT = setting !== undefined && setting !== "" ? Number(setting) : usesOnlineAI ? 20 : 0;

const utcDay = () => new Date().toISOString().slice(0, 10);
const nextMidnightUTC = () => {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
};

// Counts one question. Returns { ok: true } or, over the limit,
// { ok: false, limit, resetAt } (resetAt: when the count starts again).
export async function takeQuestion(userId) {
  if (!(DAILY_LIMIT > 0)) return { ok: true };
  await connectDB();
  try {
    // One step, so two questions at the same moment can't both slip past the limit:
    // "add 1 to today's row, if it's still under the limit, or make the row".
    // At the limit the filter finds nothing and making a second row for the same
    // day breaks the unique rule (error 11000), which means: no questions left.
    await AssistantUsage.findOneAndUpdate(
      { userId, day: utcDay(), count: { $lt: DAILY_LIMIT } },
      { $inc: { count: 1 } },
      { upsert: true, new: true }
    );
    return { ok: true };
  } catch (err) {
    if (err.code === 11000) return { ok: false, limit: DAILY_LIMIT, resetAt: nextMidnightUTC() };
    throw err;
  }
}

// Gives the question back when no AI service could answer at all, so a busy
// service doesn't use up someone's share.
export async function giveBackQuestion(userId) {
  if (!(DAILY_LIMIT > 0)) return;
  await connectDB();
  await AssistantUsage.updateOne({ userId, day: utcDay(), count: { $gt: 0 } }, { $inc: { count: -1 } });
}
