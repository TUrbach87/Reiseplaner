// Service Worker: macht den Reiseplaner installierbar und offline nutzbar.
// Bei jedem Update: CACHE-Nummer erhöhen (sonst sehen Handys bis zu einen Tag lang die alte Version).
const CACHE = 'reiseplaner-v48';
const CDN_CACHE = 'reiseplaner-cdn-v1';
const TILE_CACHE = 'reiseplaner-karten-v1';
const FILES = [
  './', './index.html', './app.css', './app.js', './i18n-en.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
];
// Bibliotheken und Schriften von diesen Adressen werden für offline mitgespeichert
const CDN = ['https://unpkg.com', 'https://cdn.jsdelivr.net', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// Kartenkacheln, die man sich ANSIEHT, werden gemerkt (kein Vorab-Download – das verbieten die Regeln von
// OpenStreetMap). Satellitenbilder (Esri) werden nicht gespeichert, das erlauben deren Bedingungen nicht.
const TILE_HOSTS = /^(tile\.openstreetmap\.(org|de)|[abc]\.tile\.opentopomap\.org)$/;
const TILE_MAX = 6000;                 // ca. 100–150 MB – ältere Kacheln werden dann wieder entfernt
const TILE_KEEP_OFFLINE = 60 * 864e5;  // bis 60 Tage alt dürfen Kacheln offline noch angezeigt werden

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
      .then(keys => Promise.all(keys.filter(k => ![CACHE, CDN_CACHE, TILE_CACHE].includes(k)).map(k => caches.delete(k))))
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

  // Kartenkacheln
  if (TILE_HOSTS.test(url.hostname)) { e.respondWith(tile(req)); return; }

  // Bibliotheken/Schriften: sofort aus dem Cache, im Hintergrund auffrischen
  if (CDN.includes(url.origin)) {
    e.respondWith(
      caches.open(CDN_CACHE).then(c => c.match(req).then(hit => {
        const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }))
    );
  }
  // Alles andere (Satellit, Suche, Routen, Wetter, TikTok, Google) geht direkt ins Netz.
});

// Kachel: solange frisch (laut Server „max-age“) aus dem Speicher, sonst neu laden; ohne Netz die gespeicherte nehmen
let puts = 0;
async function tile(req){
  const c = await caches.open(TILE_CACHE);
  const hit = await c.match(req.url);
  const saved = hit ? +hit.headers.get('x-saved-at') || 0 : 0;
  const maxAge = hit ? (+(/max-age=(\d+)/.exec(hit.headers.get('x-cache-control') || '') || [])[1] || 7 * 86400) * 1000 : 0;
  if (hit && Date.now() - saved < maxAge) return hit;
  try {
    const res = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) return hit || res;
    const blob = await res.clone().blob();
    const copy = new Response(blob, { headers: {
      'content-type': res.headers.get('content-type') || 'image/png',
      'x-cache-control': res.headers.get('cache-control') || '',
      'x-saved-at': String(Date.now())
    } });
    c.put(req.url, copy).then(() => { if (++puts % 100 === 0) trim(c); }).catch(() => {});
    return res;
  } catch {
    if (hit && Date.now() - saved < TILE_KEEP_OFFLINE) return hit;
    return new Response('', { status: 504, statusText: 'offline' });
  }
}
async function trim(c){
  const keys = await c.keys();
  if (keys.length <= TILE_MAX) return;
  await Promise.all(keys.slice(0, keys.length - TILE_MAX).map(k => c.delete(k)));   // älteste zuerst
}

// Die App fragt nach, wie viele Kartenteile gespeichert sind, bzw. lässt sie löschen
self.addEventListener('message', async e => {
  if (e.data === 'tile-count') {
    const n = (await (await caches.open(TILE_CACHE)).keys()).length;
    e.source.postMessage({ type: 'tile-count', n });
  } else if (e.data === 'tile-clear') {
    await caches.delete(TILE_CACHE);
    e.source.postMessage({ type: 'tile-count', n: 0 });
  }
});
