// Orbit's service worker: a small script the browser keeps installed for this
// site and wakes up when a push message arrives, even if no Orbit tab is open.
// It lives in /public so it's served from the site root (/sw.js), which lets it
// look after every page of the site.
//
// Plain browser JavaScript: it isn't bundled by Next.js and can't import our code.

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
