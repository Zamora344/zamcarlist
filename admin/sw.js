/* Zamcarlist Admin — service worker: guarda la cáscara del panel para abrirlo con internet lento o sin conexión.
   Solo guarda archivos del propio panel (mismo origen). Los datos de Supabase siempre van por red. */
var CACHE = 'zamcarlist-admin-v4';
var LIB = './supabase-2.121.0.min.js';
var BASE = ['./', LIB];
var EXTRA = ['./manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-512-maskable.png'];
var ESPERA_MS = 3500; /* si la red no contesta en este tiempo, se abre lo guardado */

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(BASE).then(function () {
        return Promise.all(EXTRA.map(function (u) { return cache.add(u).catch(function () {}); }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('zamcarlist-admin-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  // Solo el propio panel (mismo origen). Supabase y fotos van siempre por red.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/admin') !== 0) return;
  var esPagina = event.request.mode === 'navigate';
  var clave = esPagina ? './' : event.request;

  // La pieza principal lleva la versión en el nombre: nunca cambia, se usa la guardada.
  if (url.pathname.slice(-LIB.length + 1) === LIB.slice(1)) {
    event.respondWith(caches.match(LIB).then(function (g) { return g || fetch(event.request); }));
    return;
  }

  // Primero la red, para no abrir una versión vieja; si tarda o falla, lo guardado.
  var red = fetch(event.request).then(function (resp) {
    if (!resp || !resp.ok) return resp;
    var copia = resp.clone();
    return caches.open(CACHE).then(function (cache) { return cache.put(clave, copia); }).catch(function () {}).then(function () { return resp; });
  });
  event.waitUntil(red.catch(function () {}));
  event.respondWith(
    caches.match(clave, { ignoreSearch: true }).then(function (guardado) {
      if (!guardado) return red;
      var tarde = new Promise(function (ok) { setTimeout(function () { ok(guardado); }, ESPERA_MS); });
      var buena = red.then(function (r) { return r && r.status < 500 ? r : guardado; }, function () { return guardado; });
      return Promise.race([buena, tarde]);
    })
  );
});
