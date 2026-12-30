/* Service worker Al-Kalam — cache shell agar bisa dibuka offline.
   Data Qur'an tetap dari jaringan (dan cache localStorage aplikasi). */
const CACHE = 'alkalam-v55';
const SHELL = [
  './',
  './index.html',
  './css/styles.css',
  './js/app.js',
  './js/api.js',
  './js/player.js',
  './js/render.js',
  './js/lyric.js',
  './js/lyricdock.js',
  './js/lyricpanel.js',
  './js/hafalan.js',
  './js/audiocache.js',
  './js/agenda.js',
  './js/ulang.js',
  './js/mushaf.js',
  './data/layout.json.gz',
  './js/downloader.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API & audio: langsung ke jaringan

  const shell = req.mode === 'navigate' || /\.(?:js|css|html|webmanifest)$/.test(url.pathname);

  // Shell (HTML/JS/CSS): network-first -> versi baru selalu dipakai saat online,
  // cache hanya dipakai bila jaringan gagal (mode offline).
  if(shell){
    e.respondWith(
      fetch(req).then(res => {
        if(res && res.ok){
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }

  // Aset statis lain (ikon): cache-first, perbarui di latar.
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if(res && res.ok){
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
