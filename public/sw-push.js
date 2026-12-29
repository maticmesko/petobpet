/* Top5ob5 — potisna obvestila v service workerju (uvozi ga generirani /sw.js). */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Top5ob5";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "Današnja izdaja je zunaj.",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      tag: data.tag || "top5ob5",
      renotify: false,
      lang: "sl",
      data: { url: data.url || "/", id: data.id || null },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const info = event.notification.data || {};
  const target = new URL(info.url || "/", self.location.origin);
  target.searchParams.set("utm_source", "opomnik");
  event.waitUntil(
    (async () => {
      if (info.id) {
        try {
          await fetch("/api/public/obvestila-klik", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ id: info.id }),
            keepalive: true,
          });
        } catch (e) {
          /* klik ni pomemben za igralca */
        }
      }
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of all) {
        if (new URL(c.url).origin === self.location.origin && "focus" in c) {
          try {
            await c.navigate(target.href);
          } catch (e) {
            /* nekateri brskalniki ne dovolijo navigate */
          }
          return c.focus();
        }
      }
      return self.clients.openWindow(target.href);
    })(),
  );
});
