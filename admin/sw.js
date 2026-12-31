/* Zamcarlist Admin — service worker: guarda la cáscara del panel para abrirlo sin conexión.
   Solo guarda archivos del propio panel (mismo origen). Los datos de Supabase siempre van por red. */
var CACHE = 'zamcarlist-admin-v3';
var SHELL = ['./', './index.html', './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-512-maskable.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  // Solo el propio panel (mismo origen). Supabase, CDN y fotos van siempre por red.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/admin') !== 0) return;
  // Primero la red, para no abrir una versión vieja; lo guardado solo si no hay conexión.
  event.respondWith(
    fetch(event.request).then(function (resp) {
      if (resp && resp.ok) {
        var copy = resp.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      }
      return resp;
    }).catch(function () { return caches.match(event.request, { ignoreSearch: true }); })
  );
});
