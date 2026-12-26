/* Open Mic Songbook service worker: keeps the app working offline. Bump VERSION on every release. */
var VERSION = 'songbook-2.4.0';
var SHELL = ['./', 'index.html', 'app.js', 'songs.js', 'riffs.js','chords.js', 'caged.js', 'follow.js', 'timing.js', 'guide.html', 'fretboard.html', 'guitar3d.js', 'stage3d.js', 'space3d.js', 'piano.js', 'piano3d.js', 'pro.js', 'pro.css', 'look.css', 'learn.js', 'coach.js', 'stage.js', 'studio.js', 'stems.js', 'splitter.js', 'analyze.js', 'addsong.js', 'lesson.js', 'home.js', 'tabscribe.js', 'clip.js', 'vendor/three.module.min.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
var FONT_CACHE = 'songbook-fonts';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); })); }));   // skip the browser's own cache, or an update can store the old files again
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== FONT_CACHE && k !== 'songbook-notes-1' && k !== 'songbook-split-1'; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // Google Fonts: cache first, so the app keeps its type offline.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { c.put(req, res.clone()); return res; });
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  // The splitter is large, so like the note reader it is only kept once someone uses it.
  if (url.pathname.indexOf('/vendor/split/') >= 0) {
    e.respondWith(caches.open('songbook-split-1').then(function (c) { return c.match(req).then(function (hit) { return hit || fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()).catch(function () {}); return res; }); }); }));
    return;
  }

  // The note reader is 3 MB and only some people need it, so it is kept from its first use rather than fetched at install.
  if (url.pathname.indexOf('/vendor/notes/') >= 0) {
    e.respondWith(caches.open('songbook-notes-1').then(function (c) { return c.match(req).then(function (hit) { return hit || fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; }); }); }));
    return;
  }

  // App files: serve from the cache straight away; a new version arrives through the update prompt.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      if (res.ok && req.mode === 'navigate') {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put('index.html', copy); });
      }
      return res;
    }).catch(function () {
      return req.mode === 'navigate' ? caches.match('index.html') : Response.error();
    });
  }));
});
