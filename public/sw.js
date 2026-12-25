// Orbit's service worker: a small script the browser keeps installed for this
// site and wakes up when a push message arrives, even if no Orbit tab is open.
// It lives in /public so it's served from the site root (/sw.js), which lets it
// look after every page of the site.
//
// It's registered on every page (src/components/layout/ServiceWorker.jsx), which
// also makes Orbit installable as an app on phones and computers.
//
// Plain browser JavaScript: it isn't bundled by Next.js and can't import our code.

// --- Offline page ------------------------------------------------------------
// When the service worker is installed, it saves the offline page and its icon.
// Bump the number when offline.html changes, so phones fetch the new one.
const CACHE = "orbit-offline-v1";
const OFFLINE_FILES = ["/offline.html", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(OFFLINE_FILES)));
  self.skipWaiting(); // a new version takes over straight away
});

self.addEventListener("activate", (event) => {
  // Throw away offline pages from older versions (but not the reminder settings below).
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith("orbit-offline") && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })()
  );
});

// Pages always come from the server, so you never see old data. Only when that
// fails (no connection, or the server is off) is the saved offline page shown,
// and the saved icon it uses. Everything else (data, scripts, other pictures)
// is left to the browser as usual.
self.addEventListener("fetch", (event) => {
  const { pathname } = new URL(event.request.url);
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.match("/offline.html")));
  } else if (event.request.method === "GET" && OFFLINE_FILES.includes(pathname)) {
    event.respondWith(fetch(event.request).catch(() => caches.match(pathname)));
  }
});

// --- Notifications ------------------------------------------------------------

// Orbit's pictures on every notification. icon = the coloured one beside the text;
// badge = the small one in Android's status bar, which uses only its shape.
// (iPhones ignore both and show the app's own icon.)
const PICTURES = { icon: "/icons/icon-192.png", badge: "/icons/badge-96.png" };

// A push message arrived from the server (src/lib/push/send.js): show it.
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    (async () => {
      const receivedAt = Date.now();
      const alert = await loadAlert();
      const page = alert.sound === "silent" ? null : await findPageThatCanPlay();
      // Orbit's own sound, from an open page. The notification itself is then
      // silent, so you don't hear two sounds.
      page?.postMessage({ type: "play", ...alert });
      const silent = alert.sound === "silent" || Boolean(page);

      await self.registration.showNotification(data.title || "Orbit", {
        ...PICTURES,
        body: data.body || "",
        data: { url: data.url || "/reminders", stop: data.stop },
        // Same tag = replace the old notification instead of stacking a copy.
        // renotify: still make a sound when that happens.
        ...(data.tag && { tag: data.tag, renotify: !silent }),
        // A reminder that rings until it's stopped: stay on screen, with two buttons
        // (Android and computers; iPhones don't show buttons, so there you tap it).
        ...(data.stop && {
          requireInteraction: true,
          actions: [
            { action: "done", title: "Done" },
            { action: "snooze", title: "Snooze 10 min" },
          ],
        }),
        // Browsers refuse a silent notification that vibrates; the page does it then.
        ...(silent ? { silent: true } : { vibrate: alert.vibrate ? [200, 100, 200] : [] }),
      });
      await logPush({ sentAt: data.sentAt, receivedAt, orbitSound: Boolean(page) }).catch(() => {});
      await refreshPages();
    })()
  );
});

// Remembers, on this device only, when the last notifications were sent and when they
// got here. Settings shows it, to tell a late notification from a quiet one.
// Read by src/lib/utils/reminder-alert.js (loadPushLog).
async function logPush(entry) {
  const cache = await caches.open("orbit-settings");
  const saved = await cache.match("/push-log.json");
  const log = [entry, ...(saved ? await saved.json() : [])].slice(0, 12);
  await cache.put("/push-log.json", Response.json(log));
}

// The sound and vibration chosen on this device. Saved by
// src/lib/utils/reminder-alert.js; keep the names and defaults the same there.
async function loadAlert() {
  const defaults = { sound: "orbit", vibrate: true };
  try {
    const saved = await (await caches.open("orbit-settings")).match("/reminder-alert.json");
    return saved ? { ...defaults, ...(await saved.json()) } : defaults;
  } catch {
    return defaults;
  }
}

// Asks every open Orbit page at once whether it can play a sound, and returns the
// first that says yes. Pages that are asleep don't answer, so after half a second
// we give up (null) and the device's own notification sound is used.
async function findPageThatCanPlay() {
  const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const answers = pages.map(
    (page) =>
      new Promise((resolve, reject) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = (e) => (e.data === true ? resolve(page) : reject());
        setTimeout(reject, 500);
        page.postMessage({ type: "can-you-play" }, [port2]);
      })
  );
  return Promise.any(answers).catch(() => null);
}

// Open Orbit pages show the latest reminders again (src/components/layout/ServiceWorker.jsx).
async function refreshPages() {
  for (const page of await self.clients.matchAll({ type: "window" })) page.postMessage({ type: "refresh" });
}

// Done or Snooze was pressed on the notification. The token in the message proves
// it came from Orbit, so this works even if you've been logged out since.
async function stopReminder({ id, token }, action) {
  const res = await fetch(`/api/reminders/${id}/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, action }),
  });
  // 404: already stopped or deleted, which is fine too.
  if (!res.ok && res.status !== 404) throw new Error(`answered ${res.status}`);
  await refreshPages();
}

// The notification was clicked: bring Orbit to the front on the right page,
// or open a new tab if Orbit isn't open.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url: path, stop } = event.notification.data ?? {};
  const url = new URL(path || "/", self.location.origin).href;

  if (stop && event.action) {
    event.waitUntil(
      stopReminder(stop, event.action).catch(() =>
        // No connection: say so, because it will ring again.
        self.registration.showNotification("Couldn't stop the reminder", {
          ...PICTURES,
          body: "Check your connection, then tap here and press Done.",
          data: { url: "/reminders" },
          tag: stop.id,
        })
      )
    );
    return;
  }

  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const tab = tabs.find((t) => t.url.startsWith(self.location.origin));
      if (tab) {
        await tab.focus();
        return tab.navigate(url).catch(() => {});
      }
      return self.clients.openWindow(url);
    })()
  );
});
