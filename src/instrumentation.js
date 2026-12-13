// Next.js runs register() once, when the server starts (both `npm run dev`
// and `npm start`). We use it to start the reminder timer.
//
// The timer is a tiny alarm clock: every minute it calls our own
// /api/cron/send-reminders route, exactly like an outside cron service would.
// So reminders go out within a minute of their time, as long as the server is running.
// (Server not running = nothing is sent; they go out as soon as it starts again.)
//
// If Orbit is ever hosted with a real cron service, set REMINDER_TIMER=off.
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return; // not in the Edge runtime
  if (process.env.NEXT_PHASE === "phase-production-build") return; // not during `next build`
  if (process.env.REMINDER_TIMER === "off") return;
  if (globalThis.__orbitReminderTimer) return; // already running (dev reloads)

  if (!process.env.CRON_SECRET) {
    console.warn("[reminders] CRON_SECRET is missing in .env.local, so reminders won't be sent.");
    return;
  }

  const url = `http://localhost:${process.env.PORT || 3000}/api/cron/send-reminders`;
  const tick = async () => {
    try {
      const res = await fetch(url, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
      if (!res.ok) console.error(`[reminders] ${url} answered ${res.status}`);
    } catch (err) {
      console.error(`[reminders] couldn't reach ${url}:`, err.message);
    }
  };

  globalThis.__orbitReminderTimer = setInterval(tick, 60_000);
  globalThis.__orbitReminderTimer.unref(); // don't keep the process alive just for the timer
}
