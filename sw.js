/* ==========================================================================
   活字标本志 · Service Worker (Offline Cache for Static Assets & Data)
   ========================================================================== */

const CACHE_NAME = "glyph-atlas-u17-v4";
const SHELL_URLS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/styles.css",
  "./assets/i18n.js",
  "./assets/landing.js",
  "./assets/fonts.js",
  "./assets/tools.js",
  "./assets/app.js",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./data/blocks.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept local server PDF API endpoints
  if (url.pathname.includes("/api/")) return;

  // Cache-first for immutable Unicode JSON datasets
  if (url.pathname.includes("/data/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with cache fallback for HTML/CSS/JS shell
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
