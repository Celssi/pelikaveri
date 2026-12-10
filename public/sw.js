// Replaced on each response with the Cloud Run revision (see /api/pwa-sw).
const CACHE_NAME = 'pelikaveri-v2026-11-15T12-48-01-345Z';
const OFFLINE_URL = '/offline.html';
const PRECACHE_URLS = [
  OFFLINE_URL,
  '/manifest.json',
  '/favicon.ico',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/apple-touch-icon.png',
  '/apple-touch-icon.png',
];

let updating = false;

self.addEventListener('install', event => {
  // An update (a worker is already active) reloads open windows.
  updating = Boolean(self.registration.active);
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache =>
        Promise.all(
          PRECACHE_URLS.map(url => cache.add(url).catch(() => undefined))
        )
      )
      .then(() => self.skipWaiting())
  );
});

function reloadOpenClients() {
  return self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then(clients =>
      Promise.all(
        clients.map(client => {
          if (!client.navigate) return undefined;
          return client.navigate(client.url).catch(() => undefined);
        })
      )
    );
}

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(cacheNames =>
        Promise.all(
          cacheNames
            .filter(cacheName => cacheName !== CACHE_NAME)
            .map(cacheName => caches.delete(cacheName))
        )
      )
      .then(() => self.clients.claim())
      .then(() => {
        if (updating) return reloadOpenClients();
      })
  );
});

function isHashedAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/splash/') ||
    url.pathname === '/favicon.ico' ||
    url.pathname === '/apple-touch-icon.png' ||
    url.pathname === '/manifest.json'
  );
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') {
    const cache = await caches.open(CACHE_NAME);
    cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never intercept API or auth routes; they must always hit the network.
  if (url.pathname.startsWith('/api/')) return;

  if (isHashedAsset(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() =>
        caches.match(OFFLINE_URL).then(cached => cached || Response.error())
      )
    );
    return;
  }
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'GET_VERSION') {
    const version = CACHE_NAME;
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ type: 'SW_VERSION', version });
    }
  }
});
