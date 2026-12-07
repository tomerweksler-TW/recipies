var SHELL = 'shell-v2';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== SHELL && k !== 'share-inbox'; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  var url = new URL(req.url);

  // Receive content sent from the Android Share menu
  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith((async function () {
      var form = await req.formData();
      var cache = await caches.open('share-inbox');
      await cache.put('shared-meta', new Response(JSON.stringify({
        title: form.get('title') || '',
        text: form.get('text') || '',
        url: form.get('url') || ''
      }), { headers: { 'Content-Type': 'application/json' } }));
      var file = form.get('media');
      if (file && file.size) {
        var key = (file.type || '').indexOf('video/') === 0 ? 'shared-video' : 'shared-image';
        await cache.put(key, new Response(file, { headers: { 'Content-Type': file.type || 'image/jpeg' } }));
      }
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }

  if (req.method !== 'GET') return;
  // Anthropic API calls and fonts go straight to the network
  if (url.origin !== location.origin) return;

  e.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(SHELL).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req, { ignoreSearch: true }); })
  );
});
