/* Serves the app from cache so it works offline, and refreshes the cache in the background.
   Updates therefore appear on the second load after a deploy. */
importScripts('js/version.js');
const CACHE = 'yz-scorecard-' + APP_VERSION;
const FILES = ['./', 'index.html', 'styles.css', 'js/version.js', 'js/store.js', 'js/ui.js', 'js/yahtzee-rules.js', 'js/yahtzee.js',
  'js/sushi-rules.js', 'js/sushi.js', 'js/qwirkle-rules.js', 'js/qwirkle.js', 'js/hearts-rules.js',
  'js/hearts.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  /* 'reload' skips the browser's own cache, so old and new files are never mixed. */
  const requests = FILES.map((f) => new Request(f, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(requests)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('yz-scorecard-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const fresh = fetch(request.url, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(request.url, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then((c) => c.match(request, { ignoreSearch: true })).then((hit) => hit || fresh));
});
