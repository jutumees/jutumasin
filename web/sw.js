// Keeps the website playable offline after the first visit.
// Pages and scripts: network first, cache as fallback. Images and sounds: cache first.
const CACHE = 'jutumasin-offline-v2';
const CORE = ['./', 'index.html', 'assets/logo.png', 'assets/dating.png', 'assets/party.png',
  'assets/mix.png', 'assets/spicy.png', 'assets/couples.png',
  'assets/party-truth.png', 'assets/party-dare.png', 'assets/party-dare-only.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  const save = response => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(request, copy));
    }
    return response;
  };

  if (/\.(?:png|jpe?g|svg|webp|mp3)$/.test(url.pathname)) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(save)));
    return;
  }
  event.respondWith(fetch(request).then(save).catch(() =>
    caches.match(request).then(hit => hit || (request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
