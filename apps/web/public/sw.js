// NUSARTA Web-APK (PWA) Service Worker
// Network-first strategy: never caches authenticated Supabase API requests.
const CACHE_NAME = "nusarta-webapk-v1";
const STATIC_ASSETS = [
  "/site.webmanifest",
  "/nusarta02.webp",
  "/android-chrome-192x192.png?v=official-n",
  "/android-chrome-512x512.png?v=official-n",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never intercept cross-origin API calls (e.g. Supabase, GitHub).
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(request).catch(() => caches.match(request)),
  );
});
