// Drone Flight Simulator service worker (site root scope).
// v3 (v102 speed pass): precache paths fixed to the real assets/ locations
// (v2 listed /manifest.json and /icon-*.png, which 404 — cache.addAll
// rejected and the worker never installed, so repeat launches got no
// cache at all). Navigations stay network-first so the newest version
// always opens when online; engine/icons are stale-while-revalidate so
// repeat launches are instant and still refresh in the background.
var CACHE = 'drone-sim-v3';
var CORE = [
  '/index.html',
  '/assets/manifest.json',
  '/assets/three.min.js',
  '/assets/icon-192.png',
  '/assets/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  // Page loads: always try the network first so updates reach the phone.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match('/index.html', { ignoreSearch: true });
      })
    );
    return;
  }

  // Engine, icons, manifest: serve cache instantly, refresh behind it.
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (hit) {
      var refresh = fetch(event.request).then(function (res) {
        if (res && res.ok && new URL(event.request.url).origin === self.location.origin) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return res;
      }).catch(function () { return hit || Response.error(); });
      return hit || refresh;
    })
  );
});
