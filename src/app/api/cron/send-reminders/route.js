// /api/cron/send-reminders: sends every reminder that is due, and the
// notifications for habits and tasks.
//
// Something has to call this every minute:
//   - while Orbit runs on your computer: the timer in src/instrumentation.js;
//   - if Orbit is ever hosted: a cron service (Vercel Cron, GitHub Actions,
//     cron-job.org...), all of which can send the same header.
//
// It isn't tied to a logged-in user, so instead of a session it checks a shared
// password: the request must carry "Authorization: Bearer <CRON_SECRET>".
// Without that, anyone on the internet could make it run.
import { revalidateTag } from "next/cache";
import { remindersTag } from "@/lib/data/reminders";
import { sendDailyNotifications } from "@/lib/push/daily";
import { sendDueReminders } from "@/lib/push/send";

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Not allowed" }, { status: 401 });
  }

  const { sent, userIds } = await sendDueReminders();
  // Those users' Reminders pages now show the reminder under "Sent".
  for (const userId of userIds) revalidateTag(remindersTag(userId), { expire: 0 });

  const daily = await sendDailyNotifications();
  return Response.json({ sent, daily });
}
