/* Offline cache for the app shell. Bump VERSION when files change. */
const VERSION = 'swarajya-v7.2';
const SHELL = ['./', './index.html', './css/style.css', './js/engine.js', './js/events.js', './js/ui.js', './js/main.js', './js/tutorial.js', './js/battle.js', './js/config.js', './js/economy.js', './js/scenarios/tuning.js', './js/rivals.js', './js/audio.js', './js/intro.js', './js/counterspy.js', './js/perspective.js', './js/bots.js', './js/mp.js', './js/fortview.js', './js/terrain.js', './js/account.js', './js/backend-mock.js', './js/backend-firebase.js',
  './js/scenarios/marathas.js', './js/scenarios/mewar.js', './js/scenarios/cholas.js', './js/scenarios/india1707.js', './js/scenarios/asia1526.js', './js/scenarios/world1750.js', './legal/privacy.html', './legal/terms.html', './legal/refund.html', './legal/contact.html', './legal/legal.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); if (new URL(e.request.url).origin === location.origin) caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
