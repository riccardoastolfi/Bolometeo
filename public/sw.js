const name = "bolometeo-v1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches.open(name).then(async (cache) => {
      const r = await fetch("./", { cache: "reload" });
      const html = await r.clone().text();
      await cache.put("./", r);
      await cache.addAll([
        "./manifest.webmanifest",
        "./icon.png",
        "./icon512.png",
        "./bologna.png",
        ...Array.from(
          html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g),
          (m) => m[1],
        ),
      ]);
      await Promise.allSettled(
        [
          "city/index.gz",
          "city/terrain.gz",
          "city/0_0.gz",
          "city/-1_0.gz",
          "city/0_-1.gz",
          "city/-1_-1.gz",
          ...["models0", "arpa", "ens", "air", "alerts", "radar"].map(
            (x) => "weather/" + x + ".json.gz",
          ),
        ].map((url) => cache.add("./" + url)),
      );
      await self.skipWaiting();
    }),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.registration.scope))
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name),
        old = await cache.match(req);
      if (old && req.url.includes("/assets/")) return old;
      try {
        const res = await fetch(req);
        if (!res.ok) return old || res;
        if (
          (req.url.includes("/weather/") || req.url.includes("/api/live")) &&
          res.headers.get("content-type")?.includes("html")
        )
          return old || res;
        await cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch {
        return (
          old ||
          (req.mode === "navigate" && (await cache.match("./"))) ||
          Response.error()
        );
      }
    })(),
  );
});
