// Service Worker: macht den Reiseplaner installierbar und offline nutzbar.
// Bei jedem Update: CACHE-Nummer erhöhen (sonst sehen Handys bis zu einen Tag lang die alte Version).
const CACHE = 'reiseplaner-v15';
const CDN_CACHE = 'reiseplaner-cdn-v1';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
// Bibliotheken und Schriften von diesen Adressen werden für offline mitgespeichert
const CDN = ['https://unpkg.com', 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== CDN_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Eigene Dateien: erst Netz (Updates kommen sofort an), sonst Cache (offline)
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match(req, { ignoreSearch: true })))
    );
    return;
  }

  // Bibliotheken/Schriften: sofort aus dem Cache, im Hintergrund auffrischen
  if (CDN.includes(url.origin)) {
    e.respondWith(
      caches.open(CDN_CACHE).then(c => c.match(req).then(hit => {
        const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }))
    );
  }
  // Alles andere (Karte, Suche, Routen, TikTok, Google) geht direkt ins Netz.
});
