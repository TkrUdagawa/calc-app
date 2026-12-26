// Service Worker: 静的ファイルを事前キャッシュし、オフラインでも起動できるようにする。
// バージョンを上げると古いキャッシュを破棄して更新される。
const CACHE_PREFIX = 'tashizan-densha-v';
const CACHE = CACHE_PREFIX + '6';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './js/main.js',
  './js/ui.js',
  './js/bonus.js',
  './js/celebrate.js',
  './js/game.js',
  './js/board.js',
  './js/problem.js',
  './js/speech.js',
  './js/sound.js',
  './sounds/roll.wav',
  './sounds/link.wav',
  './sounds/whoosh.wav',
  './sounds/whistle.wav',
  './sounds/pop.wav',
  './js/lines.js',
  './js/challenge.js',
  './js/numwords.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/express.svg',
];

self.addEventListener('install', (e) => {
  // 更新時に HTTP キャッシュの旧版 HTML / JS が混ざらないよう、全ファイルを取り直す。
  const requests = ASSETS.map((url) => new Request(url, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// キャッシュ優先(オフラインで確実に動かす)。なければネットワークへ。
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => caches.match('./index.html')))
  );
});
