const CACHE_NAME = 'smart-money-pwa-v9';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './firebase-client.js',
  './storage.js',
  './charts.js',
  './ai.js',
  './snow.js',
  './theme.js',
  './analytics.js',
  './investments.js',
  './investments-ui.js',
  './personalize-ui.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/ai-banner.jpg',
  './assets/empty-wallet.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isCodeAsset(req, url) {
  return (
    req.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    /\.(?:html|js|css|webmanifest)$/i.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Cache immutable Firebase JS SDK modules from gstatic, let API calls hit network directly.
  if (url.origin !== self.location.origin) {
    if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
      event.respondWith(
        caches.match(req).then((cached) => cached || fetch(req).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        }))
      );
      return;
    }
    event.respondWith(fetch(req));
    return;
  }

  // Network-first for HTML/JS/CSS/manifest so deployed updates appear immediately.
  if (isCodeAsset(req, url)) {
    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-first for static media assets with background revalidation.
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
