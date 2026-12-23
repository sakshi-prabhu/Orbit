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

// A push message arrived from the server (src/lib/push/send.js): show it.
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    (async () => {
      const alert = await loadAlert();
      const page = alert.sound === "silent" ? null : await findPageThatCanPlay();
      // Orbit's own sound, from an open page. The notification itself is then
      // silent, so you don't hear two sounds.
      page?.postMessage({ type: "play", ...alert });
      const silent = alert.sound === "silent" || Boolean(page);

      await self.registration.showNotification(data.title || "Orbit", {
        body: data.body || "",
        data: { url: data.url || "/reminders" },
        // Same tag = replace the old notification instead of stacking a copy.
        // renotify: still make a sound when that happens.
        ...(data.tag && { tag: data.tag, renotify: !silent }),
        // Browsers refuse a silent notification that vibrates; the page does it then.
        ...(silent ? { silent: true } : { vibrate: alert.vibrate ? [200, 100, 200] : [] }),
      });
    })()
  );
});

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

// The notification was clicked: bring Orbit to the front on the right page,
// or open a new tab if Orbit isn't open.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;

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
