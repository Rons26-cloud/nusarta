// NUSARTA Web-APK (PWA) Service Worker
// Always fetches fresh app updates automatically without reinstalling.
// Never caches authenticated Supabase API calls or sensitive auth/app HTML.
const CACHE_NAME = "nusarta-webapk-v9";
const STATIC_ASSETS = [
  "/site.webmanifest",
  "/nusarta02.webp",
  "/android-chrome-192x192.png?v=official-n",
  "/android-chrome-512x512.png?v=official-n",
];
const NO_CACHE_PATHS = new Set([
  "/app",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
]);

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

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Never intercept cross-origin API calls (e.g. Supabase, GitHub).
  if (url.origin !== self.location.origin) return;
  // Always hit live network for sensitive app/auth/api routes.
  if (NO_CACHE_PATHS.has(url.pathname) || url.pathname.startsWith("/api/")) return;
  event.respondWith(
    fetch(request).catch(() => caches.match(request)),
  );
});
