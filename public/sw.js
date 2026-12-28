/// <reference lib="webworker" />

const CACHE_NAME = 'jesan-v1';

const STATIC_ASSETS = ['/icons/icon-192x192.png', '/icons/icon-512x512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // API requests: network-first, fall back to cache for GET list/detail endpoints
  if (url.pathname.startsWith('/api/v1/')) {
    // Skip auth endpoints — never cache those
    if (url.pathname.includes('/auth/')) return;

    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(
          () =>
            caches.match(request).then((cached) => cached || new Response('{}', { status: 503 })) ||
            new Response('{}', { status: 503 }),
        ),
    );
    return;
  }

  // Static assets and pages: network-first with cache fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || new Response('', { status: 503 })),
      ),
  );
});
