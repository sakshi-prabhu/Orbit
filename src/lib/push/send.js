// Sending push notifications, with the free `web-push` library.
//
// How a notification gets to you:
//   1. Your browser subscribed (see src/models/PushSubscription.js) and gave us
//      an endpoint URL at its push service, plus keys.
//   2. web-push encrypts our message with those keys and signs the request with
//      our VAPID private key (so the push service knows it really comes from Orbit).
//   3. The push service wakes up your browser, which runs public/sw.js,
//      which shows the notification.
import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import * as z from "zod";
import { makeStopToken } from "./stop-token";
import { connectDB } from "@/lib/db/connect";
import PushSubscription from "@/models/PushSubscription";
import Reminder from "@/models/Reminder";

// Who the push service can contact about our messages. Apple may refuse made-up
// addresses (.local, localhost), so then the site's own address is used instead.
function contact() {
  const subject = process.env.VAPID_SUBJECT;
  if (subject && !/\.local$|localhost/i.test(subject)) return subject;
  const site = process.env.APP_URL;
  if (site?.startsWith("https://")) return site;
  return subject || "mailto:admin@orbit.local"; // on your own computer
}

let ready = false;
function setup() {
  if (ready) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    throw new Error("VAPID keys are missing. Add them to .env.local (see .env.example).");
  }
  setVapidDetails(contact(), publicKey, privateKey);
  ready = true;
}

// --- Subscriptions ---------------------------------------------------------------

// What the browser sends us: sub.toJSON() from the Push API.
const SubscriptionSchema = z.object({
  // https only: a real push service is always https, and this stops anyone
  // pointing our server at some other address.
  endpoint: z.url({ protocol: /^https$/ }),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

// Save (or move to this user) a browser's subscription. Returns { ok } or { error }.
export async function saveSubscription(userId, input) {
  const parsed = SubscriptionSchema.safeParse(input);
  if (!parsed.success) return { error: "That isn't a valid push subscription." };

  await connectDB();
  // "upsert": update the row with this endpoint, or create it if there isn't one.
  await PushSubscription.updateOne(
    { endpoint: parsed.data.endpoint },
    { $set: { userId, keys: parsed.data.keys } },
    { upsert: true }
  );
  return { ok: true };
}

export async function removeSubscription(userId, endpoint) {
  if (typeof endpoint !== "string") return;
  await connectDB();
  await PushSubscription.deleteOne({ userId, endpoint });
}

// --- Sending ---------------------------------------------------------------------

// Send one notification to every browser this user has subscribed.
// payload: { title, body, url, tag, stop } (read by public/sw.js).
// topic: a newer message with the same topic replaces one the phone hasn't got yet,
// so a phone that was off isn't flooded.
// Returns how many browsers accepted it.
export async function pushToUser(userId, payload, topic) {
  setup();
  await connectDB();
  const subs = await PushSubscription.find({ userId }).lean();

  const results = await Promise.all(
    subs.map(async (sub) => {
      try {
        // TTL: if the device is off, the push service keeps trying for 1 hour.
        // urgency: "high" asks for it to be delivered straight away. With the usual
        // "normal", a locked phone that's saving battery may only get it once unlocked.
        await sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          JSON.stringify({ ...payload, sentAt: Date.now() }), // sentAt: see logPush in public/sw.js
          { TTL: 60 * 60, urgency: "high", ...(topic && { topic }) }
        );
        return true;
      } catch (err) {
        // 404/410 = this subscription is dead (you turned notifications off,
        // cleared site data...). Forget it so we stop trying.
        if (err.statusCode === 404 || err.statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id });
        } else {
          console.error("[push] could not send:", err.statusCode ?? "", err.body || err.message);
        }
        return false;
      }
    })
  );
  return results.filter(Boolean).length;
}

// Your own reminders ring like an alarm: at their time, then again about every
// minute until you press Done or Snooze, at most 10 more times.
const REPEATS = 10;
// A little under a minute, because the timer doesn't come at exactly the same second
// each time; with a full 60 seconds it would now and then skip a minute.
const RING_AGAIN_MS = 45_000;

// The job the timer runs every minute: send every reminder that is due, and ring
// the ones nobody has stopped yet.
// Returns { sent, userIds } so the caller can refresh those users' pages.
export async function sendDueReminders() {
  await connectDB();
  const now = new Date();
  const due = await Reminder.find({ $or: [{ sent: false, remindAt: { $lte: now } }, { nextAt: { $lte: now } }] })
    .sort({ remindAt: 1 })
    .limit(100) // anything left over goes out on the next run, a minute later
    .lean();

  const userIds = new Set();
  let sent = 0;
  for (const reminder of due) {
    // "Claim" the reminder before sending: only update it if it is STILL due.
    // If two timers ever run at once, only one of them wins, so you never get
    // the same one twice. It also notices a reminder that was edited to a later
    // time or stopped since we looked it up; and we send the reminder as it is
    // now, with any new message.
    const first = !reminder.sent;
    const rings = first ? 1 : reminder.rings + 1;
    const again = !reminder.eventId && rings <= REPEATS;
    const claimed = await Reminder.findOneAndUpdate(
      first ? { _id: reminder._id, sent: false, remindAt: { $lte: now } } : { _id: reminder._id, nextAt: reminder.nextAt },
      {
        $set: {
          ...(first && { sent: true, sentAt: now }),
          ...(!reminder.eventId && { rings }),
          ...(again && { nextAt: new Date(now.getTime() + RING_AGAIN_MS) }),
        },
        ...(!again && { $unset: { nextAt: 1 } }),
      },
      { returnDocument: "after" }
    ).lean();
    if (!claimed) continue;

    // The pages only look different after the first ring and once it has rung out.
    if (first || !again) userIds.add(claimed.userId.toString());
    const id = claimed._id.toString();
    await pushToUser(
      claimed.userId,
      {
        title: claimed.eventId ? "Orbit calendar" : "Orbit reminder",
        body: claimed.message,
        url: claimed.eventId ? "/calendar" : "/reminders",
        tag: id,
        // For the Done and Snooze buttons on the notification.
        ...(!claimed.eventId && { stop: { id, token: await makeStopToken(claimed.userId.toString(), id) } }),
      },
      id
    );
    sent++;
  }
  return { sent, userIds: [...userIds] };
}
