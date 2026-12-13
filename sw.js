const prefix = 'fusiona-' + self.registration.scope + '-';
const cacheName = prefix + 'juga-9';
const files = ['./', 'index.html', 'style.css?v=juga-9', 'dashboard.css?v=juga-9', 'app.js?v=juga-9', 'equipe.js?v=juga-9', 'analytics.js?v=juga-9', 'studio.js?v=juga-9', 'design.css?v=juga-9', 'studio-oak.webp', 'studio-carpet.webp', 'search.js?v=juga-9','planning.js?v=juga-9','workspace.css?v=juga-9','menus.js?v=juga-9','messagerie.sql','chat.js?v=juga-9','revenue.js?v=juga-9','jugia.js?v=juga-9','manifest.json','theme.css?v=juga-9','colis.js?v=juga-9','filtres.js?v=juga-9','refonte.js?v=juga-9','refonte.css?v=juga-9','refonte2.js?v=juga-9','refonte2.css?v=juga-9','accueil.js?v=juga-9','accueil.css?v=juga-9','push.js?v=juga-9','reglages.js?v=juga-9','juga9.js?v=juga-9','juga9.css?v=juga-9','animations.js?v=juga-9','animations.css?v=juga-9','vitrine.html','assets/juga-wordmark.png','assets/favicon-32.png','assets/favicon-64.png','assets/apple-touch-icon.png','assets/icon-192.png','assets/icon-512.png'];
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

/* Rappels de colis envoyés par le serveur (fonction Supabase colis-rappel) */
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (error) { data = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'Juga', {
    body: data.body || '', icon: 'assets/icon-192.png', tag: data.tag || 'juga', renotify: true,
    data: { url: data.url || './#colis' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope)) {
        await client.focus();
        client.postMessage({ juga: 'go', page: 'colis' });
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
