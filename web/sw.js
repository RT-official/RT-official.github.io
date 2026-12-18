/* Rises — service worker (offline-shell).
   Cache-first dla powłoki aplikacji, sieć dla zapytań do Supabase. */
const CACHE = 'rises-v3610';
// v2.83.0: nowa wersja = nowy cache, żeby przeglądarka nie trzymała starych modułów
const SHELL = ['./', 'index.html', 'rise-platform.js', 'rise-platform.css',
               'rise-social.js', 'rise-music.js', 'rise-security.js', 'rise-redesign.js', 'favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // zapytania do bazy i API zawsze przez sieć
  if (url.pathname.indexOf('/rest/') >= 0 || url.pathname.indexOf('/auth/') >= 0 ||
      url.pathname.indexOf('/functions/') >= 0 || url.pathname.indexOf('/storage/') >= 0) return;

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && url.origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match('index.html'));
    })
  );
});
