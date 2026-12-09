/* =====================================================================
   sw.js — service worker: un piccolo programma che il browser tiene "in mezzo"
   tra l'app e internet. Salva i file dell'app in una cache e, quando non c'è
   rete, li restituisce da lì: così l'app funziona offline dopo la prima apertura.

   QUANDO CAMBI QUALCHE FILE DELL'APP: aumenta VERSIONE qui sotto.
   È l'unico modo per far scaricare ai telefoni la versione nuova
   (il browser aggiorna il service worker solo se sw.js cambia).
   Se aggiungi o togli un file, aggiorna anche FILE_APP: il test
   "sw.js: la lista dei file…" ti avvisa se te ne dimentichi.
   ===================================================================== */

const VERSIONE = 'proteine-v1';
const PREFISSO = 'proteine-';   // cancelliamo SOLO le nostre cache vecchie, mai quelle di altre app dello stesso sito

const FILE_APP = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'data/alimenti.json',
  'js/calcoli/alimenti.js',
  'js/calcoli/coerenza.js',
  'js/calcoli/date.js',
  'js/calcoli/formato.js',
  'js/calcoli/macro.js',
  'js/calcoli/obiettivi.js',
  'js/calcoli/pasti.js',
  'js/calcoli/ricerca.js',
  'js/calcoli/spesa.js',
  'js/calcoli/statistiche.js',
  'js/calcoli/suggerimenti.js',
  'js/dati/catalogo.js',
  'js/dati/schema.js',
  'js/dati/storage.js',
  'js/ui/aggiungi.js',
  'js/ui/alimenti.js',
  'js/ui/app.js',
  'js/ui/campi.js',
  'js/ui/conferma.js',
  'js/ui/dati.js',
  'js/ui/dom.js',
  'js/ui/oggi.js',
  'js/ui/pasti.js',
  'js/ui/piano.js',
  'js/ui/profilo.js',
  'js/ui/statistiche.js',
  'js/ui/stato.js',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/icon.svg',
  // Chart.js (l'unica libreria esterna): se la rete non c'è al momento dell'installazione non è un dramma, si salva alla prima visita alle Statistiche.
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
];
const eEsterno = url => url.startsWith('http');

// 1) INSTALLAZIONE: scarichiamo e salviamo i file dell'app.
//    Se manca un file nostro l'installazione fallisce (meglio che un'app a metà); per Chart.js invece si tollera l'errore.
self.addEventListener('install', ev => {
  ev.waitUntil((async () => {
    const cache = await caches.open(VERSIONE);
    await cache.addAll(FILE_APP.filter(f => !eEsterno(f)));
    await Promise.all(FILE_APP.filter(eEsterno).map(f => cache.add(f).catch(() => {})));
    await self.skipWaiting();
  })());
});

// 2) ATTIVAZIONE: togliamo le nostre cache di versioni vecchie e prendiamo il controllo delle pagine aperte.
self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    const nomi = await caches.keys();
    await Promise.all(nomi.filter(n => n.startsWith(PREFISSO) && n !== VERSIONE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

// 3) Se qualcuno (un'altra app dello stesso sito, o il browser a corto di spazio) ha cancellato la nostra cache,
//    a ogni apertura dell'app rimettiamo i file mancanti. Costa una lettura della cache quando è tutto a posto.
async function riempiSeManca() {
  const cache = await caches.open(VERSIONE);
  await Promise.all(FILE_APP.map(async f => {
    if (await cache.match(f)) return;
    try { await cache.add(f); } catch { /* offline: ci riproviamo alla prossima apertura */ }
  }));
}

// 4) OGNI RICHIESTA: prima la cache, poi la rete (e ciò che arriva dalla rete si salva per la prossima volta).
self.addEventListener('fetch', ev => {
  const richiesta = ev.request;
  if (richiesta.method !== 'GET') return;
  const url = new URL(richiesta.url);
  const nostro = url.origin === self.location.origin;
  if (!nostro && !FILE_APP.includes(richiesta.url)) return;   // non ci occupiamo di altri siti (a parte Chart.js)

  if (richiesta.mode === 'navigate') ev.waitUntil(riempiSeManca());

  ev.respondWith((async () => {
    const cache = await caches.open(VERSIONE);
    const salvata = await cache.match(richiesta, { ignoreSearch: true });
    if (salvata) return salvata;
    try {
      const risposta = await fetch(richiesta);
      if (risposta.ok) cache.put(richiesta, risposta.clone());
      return risposta;
    } catch (errore) {
      // Offline e file mai salvato: per l'apertura dell'app si ripiega sulla pagina principale.
      if (richiesta.mode === 'navigate') { const pagina = await cache.match('index.html'); if (pagina) return pagina; }
      throw errore;
    }
  })());
});
