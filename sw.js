/* Service worker — réseau d'abord (les mises à jour arrivent vite), cache en secours hors-ligne.
   Quand tu ajoutes un fichier à l'app, ajoute-le à CORE et change le numéro de CACHE. */
const CACHE = '1pb-v2-1';
const CORE = ['./', './index.html', './style.css', './store.js', './script.js', './goals.js', './schedule.js', './schedule-data.js', './schedule.css',
    './vendor/chart.umd.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
const put = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; };

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
    const r = e.request;
    if (r.method !== 'GET') return;
    if (new URL(r.url).origin === location.origin) {
        e.respondWith(fetch(r).then(res => put(r, res)).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
    } else {                                   // polices Google : cache d'abord
        e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => put(r, res))));
    }
});