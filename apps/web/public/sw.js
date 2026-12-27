// NUSARTA Web-APK (PWA) Service Worker
// Always fetches fresh app updates automatically without reinstalling.
// Never caches authenticated Supabase API calls or sensitive auth/app HTML.
const CACHE_NAME = "nusarta-webapk-v11";
const LEGACY_HOSTS = new Set([
  "nusarta.nusarta-official.workers.dev",
  "www.nusarta.com",
]);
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
  if (LEGACY_HOSTS.has(self.location.hostname)) {
    self.skipWaiting();
    return;
  }
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  if (LEGACY_HOSTS.has(self.location.hostname)) {
    // Clean up legacy caches and unregister SW so browser follows 301 redirects cleanly.
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .then(() => self.registration.unregister()),
    );
    return;
  }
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
  // Never intercept requests on legacy hostnames or full-page navigations so 301 redirects always work natively.
  if (LEGACY_HOSTS.has(self.location.hostname) || request.mode === "navigate") return;
  const url = new URL(request.url);
  // Never intercept cross-origin API calls (e.g. Supabase, GitHub).
  if (url.origin !== self.location.origin) return;
  // Always hit live network for sensitive app/auth/api/Next.js RSC & chunk routes.
  if (
    NO_CACHE_PATHS.has(url.pathname) ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/_next/") ||
    url.searchParams.has("_rsc")
  ) {
    return;
  }
  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(request);
      return cached ?? new Response("Offline", { status: 503, statusText: "Offline" });
    }),
  );
});
