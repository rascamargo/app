'use strict';

const home = new URL('./', self.registration.scope);
const cachePrefix = 'julinho-guia-docente:' + home.pathname + ':';
const cacheName = cachePrefix + 'v5';
const shell = new URL('index.html', home).href;
const manifest = new URL('manifest.webmanifest', home).href;
const guideAssets = new Set([
  'julinho-avatar.js',
  'julinho-voice.js',
  'icons/julinho-192.png',
  'icons/julinho-512.png',
  'icons/apple-touch.png',
].map(name => new URL(name, home).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([shell, manifest, ...guideAssets].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function loadGuide(request) {
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.status >= 500) throw new Error('Guide temporarily unavailable');
    if (response.ok) {
      try {
        const cache = await caches.open(cacheName);
        await cache.put(shell, response.clone());
      } catch {
        // An online response is still usable if storage is full or disabled.
      }
    }
    return response;
  } catch {
    const cache = await caches.open(cacheName);
    const available = await cache.match(shell);
    return available || Response.error();
  }
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (guideAssets.has(event.request.url)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(event.request)) || fetch(event.request)));
    return;
  }
  if (event.request.mode !== 'navigate') return;
  const requested = new URL(event.request.url);
  if (requested.origin === home.origin && (requested.pathname === home.pathname || requested.href.split(/[?#]/, 1)[0] === shell)) {
    event.respondWith(loadGuide(event.request));
  }
});
