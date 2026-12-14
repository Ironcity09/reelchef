const nameCache = "reelchef-static-1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(nameCache)
      .then((c) => c.addAll(["/192.png", "/512.png", "/offline.html"])),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== "GET") return;
  if (e.request.mode === "navigate")
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
  else if (/^\/(192\.png|512\.png|\d+\.webp)$/.test(u.pathname) && !u.search)
    e.respondWith(
      caches.open(nameCache).then(async (c) => {
        const hit = await c.match(e.request);
        if (hit) return hit;
        const r = await fetch(e.request);
        if (r.ok) await c.put(e.request, r.clone());
        return r;
      }),
    );
});
