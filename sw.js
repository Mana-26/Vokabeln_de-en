'use strict';
/* Offline-Funktion: legt die Programmdateien auf dem Gerät ab.
   Mit Internet kommt immer die neueste Fassung, ohne Internet die abgelegte.
   Vokabeln und Lernstand liegen nicht hier, sondern im Speicher des Browsers. */
const ABLAGE = 'vokabeltrainer-1';
const DATEIEN = ['vokabeltrainer.html', 'app.webmanifest', 'symbol-180.png', 'symbol-192.png', 'symbol-512.png'];
const ADRESSEN = DATEIEN.map(d => new URL(d, self.location).href);
const GEDULD = 3000;         // Millisekunden, bis bei langsamem Netz die abgelegte Fassung startet

self.addEventListener('install', e => {
  e.waitUntil(caches.open(ABLAGE)
    .then(c => c.addAll(ADRESSEN.map(a => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(alle => Promise.all(alle.filter(n => n.startsWith('vokabeltrainer-') && n !== ABLAGE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const adresse = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !ADRESSEN.includes(adresse)) return;
  const ausNetz = caches.open(ABLAGE).then(async c => {
    const antwort = await fetch(adresse, { cache: 'no-cache' });
    if (!antwort.ok || antwort.redirected) throw new Error('Keine brauchbare Antwort');
    await c.put(adresse, antwort.clone());
    return antwort;
  });
  e.waitUntil(ausNetz.catch(() => {}));
  e.respondWith((async () => {
    const abgelegt = await (await caches.open(ABLAGE)).match(adresse);
    if (!abgelegt) return ausNetz;
    return Promise.race([ausNetz.catch(() => abgelegt), new Promise(r => setTimeout(() => r(abgelegt), GEDULD))]);
  })());
});
