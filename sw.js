const prefix = 'fusiona-' + self.registration.scope + '-';
const cacheName = prefix + 'agenda-1';
const files = ['./', 'index.html', 'style.css?v=agenda-1', 'dashboard.css?v=agenda-1', 'app.js?v=agenda-1', 'equipe.js?v=agenda-1', 'analytics.js?v=agenda-1', 'studio.js?v=agenda-1', 'design.css?v=agenda-1', 'studio-oak.webp', 'studio-carpet.webp', 'counters.js?v=agenda-1','search.js?v=agenda-1','planning.js?v=agenda-1','workspace.css?v=agenda-1','manifest.json', 'juga-logo.png', 'juga-icon.png'];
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
