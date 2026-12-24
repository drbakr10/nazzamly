const CACHE_NAME = 'nazzamly-offline-v19';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './themes/seasonal.css',
  './manifest.json',
  './assets/icons/icon-default.svg',
  './assets/icons/icon-ramadan.svg',
  './assets/icons/icon-christmas.svg',
  './assets/icons/icon-eid-fitr.svg',
  './assets/icons/icon-eid-adha.svg',
  './icon-192.png',
  './icon-512.png',
  './nazzamly-icon.png',
  './quizme-icon.png'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).catch(() => {}));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nazzamly-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  if (
    url.pathname.includes('themes.json') ||
    url.pathname.endsWith('/theme-config') ||
    url.pathname.startsWith('/admin/')
  ) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }).catch(() => caches.match(e.request)));
    return;
  }

  if (url.pathname.includes('/assets/icons/')) {
    e.respondWith(
      fetch(e.request, { cache: 'no-store' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true }))
    );
    return;
  }

  if (url.origin !== self.location.origin && !FONT_HOSTS.includes(url.hostname)) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok || res.type === 'opaque') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })
        .then((hit) => hit || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
