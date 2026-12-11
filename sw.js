// Bump the version when changing a shipped game file.
const PREFIX = 'flappy-brush-' + new URL(self.registration.scope).pathname + '-';
const CACHE = PREFIX + '9';
const SHELL = [
  './', './index.html', './style.css', './game.js', './physics.js', './art.js', './sound.js',
  './manifest.webmanifest', './assets/brush.svg', './assets/van.svg', './assets/van-wrap.svg', './assets/wilson.svg', './assets/wilson.png',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png', './assets/apple-touch-icon.png',
];
const files = new Set(SHELL.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(file => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const entry = url.origin + url.pathname;
  if (!files.has(entry)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const response = await cache.match(entry);
    return response ?? fetch(request);
  }));
});
