const CACHE_NAME = 'study-space-baby-sky-blue-range-v5';
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const url of CORE) {
      try { await cache.add(url); } catch (e) { /* keep installation resilient */ }
    }
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const response = await fetch(req);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(req, response.clone());
      }
      return response;
    } catch (e) {
      if (req.mode === 'navigate') {
        return (await caches.match('./index.html')) || new Response('Study Space 暂时无法连接网络。', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
      return new Response('', {status:504});
    }
  })());
});
