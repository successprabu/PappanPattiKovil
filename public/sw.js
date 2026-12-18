const name = "kovil-v2";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(name)
      .then((c) =>
        c.addAll([
          "/",
          "/history/",
          "/guide/",
          "/pooja/",
          "/festivals/",
          "/gallery/",
          "/contact/",
          "/donations/",
          "/deities/",
          "/announcements/",
          "/special/",
          "/login/",
          "/content.json",
          "/temple.webp",
          "/logo.svg",
        ]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    new URL(e.request.url).pathname === "/publish.php" ||
    new URL(e.request.url).pathname.endsWith(".apk") ||
    new URL(e.request.url).origin !== location.origin
  )
    return;
  e.respondWith(
    caches.open(name).then(async (c) => {
      try {
        let r = await fetch(e.request);
        if (r.ok) await c.put(e.request, r.clone());
        return r;
      } catch {
        return (await c.match(e.request)) || Response.error();
      }
    }),
  );
});
self.addEventListener("message", (e) => {
  if (Array.isArray(e.data))
    e.waitUntil(
      caches
        .open(name)
        .then((c) =>
          c.addAll([
            ...new Set(
              e.data.filter((url) =>
                url.startsWith(location.origin + "/_next/static/"),
              ),
            ),
          ]),
        ),
    );
});
