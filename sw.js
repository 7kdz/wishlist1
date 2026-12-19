// =========================================================
//  SERVICE WORKER · hace que la página y el panel se puedan
//  instalar como app y abrir aunque no haya internet.
//
//  Estrategia:
//   - Archivos propios (html/css/js): primero red, si falla usa caché.
//     Así siempre ves lo último que subiste a GitHub.
//   - Fuentes y librerías del CDN: caché primero.
//   - Supabase (datos e imágenes subidas): nunca se intercepta.
// =========================================================

const VERSION = "wishlist-v6";

const SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./config.js",
  "./data.js",
  "./js/utils.js",
  "./js/store.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./admin/",
  "./admin/index.html",
  "./admin/admin.css",
  "./admin/admin.js",
  "./admin/manifest.webmanifest",
  "./icons/admin-192.png",
];

const CDN_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Archivos propios → red primero
  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request));
    return;
  }

  // CDN → caché primero
  if (CDN_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request));
  }

  // Todo lo demás (Supabase, imágenes externas) pasa directo
});

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === "navigate") {
      const isAdmin = new URL(request.url).pathname.includes("/admin");
      return (await cache.match(isAdmin ? "./admin/" : "./")) || Response.error();
    }
    return Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") cache.put(request, response.clone());
  return response;
}
