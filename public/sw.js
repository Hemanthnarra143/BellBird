// BellBird Production Service Worker (v2 - Network-First HTML, Stale Cache Purge)
const CACHE_NAME = 'bellbird-v2';
const STATIC_ICON_ASSETS = [
  '/manifest.json',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(STATIC_ICON_ASSETS).catch((err) => {
          console.warn('[SW] Static asset prefetch warning:', err);
        })
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) => {
        const staleCaches = cacheNames.filter((name) => name !== CACHE_NAME);
        return Promise.all(staleCaches.map((name) => caches.delete(name))).then(
          () => staleCaches.length > 0
        );
      })
      .then(async (clearedOldCache) => {
        await self.clients.claim();
        if (clearedOldCache) {
          const windowClients = await self.clients.matchAll({ type: 'window' });
          await Promise.all(
            windowClients.map((client) =>
              'navigate' in client ? client.navigate(client.url).catch(() => {}) : Promise.resolve()
            )
          );
        }
      })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept cross-origin requests, API calls, WebSockets, or the service worker itself
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/ws') ||
    url.pathname === '/sw.js'
  ) {
    return;
  }

  // Always let Vite hashed /assets/* pass directly to network (immutable CDN/browser cache)
  if (url.pathname.startsWith('/assets/')) {
    return;
  }

  // Network-First for HTML navigations so deploys never serve stale index.html pointing to old bundles
  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.ok && (response.headers.get('content-type') || '').includes('text/html')) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
    );
    return;
  }

  // Stale-while-revalidate for icons & manifest only
  if (STATIC_ICON_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
