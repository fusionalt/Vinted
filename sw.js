const prefix = 'fusiona-' + self.registration.scope + '-';
const cacheName = prefix + 'juga-4';
const files = ['./', 'index.html', 'style.css?v=juga-4', 'dashboard.css?v=juga-4', 'app.js?v=juga-4', 'equipe.js?v=juga-4', 'analytics.js?v=juga-4', 'studio.js?v=juga-4', 'design.css?v=juga-4', 'studio-oak.webp', 'studio-carpet.webp', 'counters.js?v=juga-4','search.js?v=juga-4','planning.js?v=juga-4','workspace.css?v=juga-4','menus.js?v=juga-4','messagerie.sql','chat.js?v=juga-4','revenue.js?v=juga-4','jugia.js?v=juga-4','manifest.json','theme.css?v=juga-4','colis.js?v=juga-4','filtres.js?v=juga-4','refonte.js?v=juga-4','refonte.css?v=juga-4','reglages.js?v=juga-4','assets/juga-wordmark.png','assets/favicon-32.png','assets/favicon-64.png','assets/apple-touch-icon.png','assets/icon-192.png','assets/icon-512.png'];
const shell = new Set(files.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files.map(file => new Request(new URL(file, self.registration.scope), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const sdk = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  if (request.method !== 'GET' || !(shell.has(request.url) || request.url === sdk)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(request);
      if (response.ok || response.type === 'opaque') await cache.put(request, response.clone());
      return response;
    } catch (error) {
      const saved = await cache.match(request);
      if (saved) return saved;
      throw error;
    }
  })());
});
