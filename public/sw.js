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
  // Throw away caches from older versions.
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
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
    self.registration.showNotification(data.title || "Orbit", {
      body: data.body || "",
      // Same tag = replace the old notification instead of stacking a copy.
      tag: data.tag,
      data: { url: data.url || "/reminders" },
    })
  );
});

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
