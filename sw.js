/* =========================================================
   sw.js — service worker: un piccolo programma che il browser
   tiene "in mezzo" tra l'app e internet. Salva i file in una cache
   e, se non c'è rete, li restituisce da lì.
   Quando cambi i file dell'app, aumenta VERSIONE: così il telefono
   scarica la versione nuova.
   ========================================================= */

const VERSIONE = 'palestra-v1';
const FILE_APP = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'js/storage.js', 'js/timer.js', 'js/schede.js', 'js/allenamento.js',
  'js/progressi.js', 'js/storico.js', 'js/app.js',
  'icons/icon-192.png', 'icons/icon-512.png',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'
];

// 1) Installazione: scarichiamo e salviamo tutti i file
self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE_APP)).then(() => self.skipWaiting()));
});

// 2) Attivazione: cancelliamo le cache delle versioni vecchie
self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys()
      .then(nomi => Promise.all(nomi.filter(n => n !== VERSIONE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// 3) Ogni richiesta: prima proviamo la rete (così hai sempre l'ultima versione),
//    se fallisce (offline) usiamo la copia in cache.
self.addEventListener('fetch', ev => {
  if (ev.request.method !== 'GET') return;
  ev.respondWith(
    fetch(ev.request)
      .then(risposta => {
        const copia = risposta.clone();
        caches.open(VERSIONE).then(c => c.put(ev.request, copia));
        return risposta;
      })
      .catch(() => caches.match(ev.request, { ignoreSearch: true }))
  );
});
