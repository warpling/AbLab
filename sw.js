// Keeps a copy of the app so it opens without a connection. The network comes first, so updates show at once.
const CACHE = "ablab-3";
const FILES = [
  "./", "style.css", "app.js", "workouts.js", "clock.js", "cues.js", "manifest.webmanifest",
  "figure/math.js", "figure/skeleton.js", "figure/motions.js", "figure/shader.js", "figure/figure.js",
  "lock/passcode.js", "lock/early.js", "lock/lock.js", "lock/skin.js", "lock/torso.webp",
  "icon-180.png", "icon-192.png", "icon-512.png",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(name => /^(strength|ablab)-/.test(name) && name !== CACHE).map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, { signal: AbortSignal.timeout(4000) });
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return await cache.match(request, { ignoreSearch: true }) ?? Response.error();
    }
  })());
});
