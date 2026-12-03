const prefix = 'fusiona-' + self.registration.scope + '-';
const cacheName = prefix + 'chat-2';
const files = ['./', 'index.html', 'style.css?v=chat-2', 'dashboard.css?v=chat-2', 'app.js?v=chat-2', 'equipe.js?v=chat-2', 'analytics.js?v=chat-2', 'studio.js?v=chat-2', 'design.css?v=chat-2', 'studio-oak.webp', 'studio-carpet.webp', 'counters.js?v=chat-2','search.js?v=chat-2','planning.js?v=chat-2','workspace.css?v=chat-2','menus.js?v=chat-2','messagerie.sql','chat.js?v=chat-2','manifest.json', 'juga-logo.png', 'juga-icon.png'];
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
