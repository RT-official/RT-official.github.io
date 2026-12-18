// Wycofanie dawnego workera aplikacji z głównego adresu; aplikacja ma własny worker w /web/.
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { await self.clients.claim(); await self.registration.unregister(); })()));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(fetch(e.request)); });
