// =====================================================================
// app.js — punto di ingresso: carica i dati, sceglie la schermata, tiene la nota di sicurezza.
// =====================================================================
import { h, mostra } from './dom.js';
import { stato, iscrivi, oggi, notifica } from './stato.js';
import { caricaDati } from '../dati/storage.js';
import { caricaUfficiali, creaCatalogo } from '../dati/catalogo.js';
import { eMinorenne } from '../calcoli/obiettivi.js';
import { renderOggi } from './oggi.js';
import { renderProfilo } from './profilo.js';
import { renderAlimenti } from './alimenti.js';
import { renderPasti } from './pasti.js';
import { renderStatistiche } from './statistiche.js';
import { renderPiano } from './piano.js';
import { renderDati } from './dati.js';

const VISTE = { oggi: renderOggi, alimenti: renderAlimenti, pasti: renderPasti, statistiche: renderStatistiche, piano: renderPiano, profilo: renderProfilo, dati: renderDati };
// "Dati e backup" si raggiunge dal Profilo: nella barra in basso resta evidenziato "Profilo".
const VOCE_BARRA = { dati: 'profilo' };
const vistaDaIndirizzo = () => {
  const nome = location.hash.replace('#/', '');
  return nome in VISTE ? nome : 'oggi';
};

const elVista = document.getElementById('vista');
const elNota = document.getElementById('nota');
const elAvviso = document.getElementById('avviso');

/** La nota è breve e sempre visibile. Sotto i 18 anni diventa più evidente. */
function disegnaNota() {
  const minorenne = eMinorenne(stato.dati?.profilo.eta);
  elNota.className = minorenne ? 'nota nota-minorenne' : 'nota';
  mostra(elNota, ...(minorenne
    ? [h('strong', {}, 'Importante: '), 'hai meno di 18 anni. Questa app è solo uno strumento di monitoraggio e le cifre sono stime. Per l\'alimentazione durante la crescita e l\'allenamento chiedi a un medico o a un dietista, e parlane con un adulto di fiducia.']
    : ['Strumento di monitoraggio: le cifre sono stime. Per un piano personalizzato, patologie o allergie parla con un medico o un dietista.']));
}

function disegna({ spostaFocus = false } = {}) {
  const vista = vistaDaIndirizzo();
  disegnaNota();
  for (const link of document.querySelectorAll('.navbar a')) {
    if (link.dataset.vista === (VOCE_BARRA[vista] ?? vista)) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  VISTE[vista](elVista);
  if (spostaFocus) { elVista.focus({ preventScroll: true }); window.scrollTo(0, 0); }
}

function mostraAvviso(testo) {
  mostra(elAvviso, testo, ' ', h('button', { type: 'button', class: 'btn', onclick: () => elAvviso.classList.add('nascosto') }, 'Ho capito'));
  elAvviso.classList.remove('nascosto');
}

async function avvia() {
  const { dati, avviso, persistente } = caricaDati();
  stato.dati = dati;
  stato.persistente = persistente;
  if (avviso) mostraAvviso(avviso);
  try {
    const ufficiali = await caricaUfficiali(new URL('../../data/alimenti.json', import.meta.url));
    stato.ufficiali = ufficiali;
    stato.catalogo = creaCatalogo(ufficiali, dati.alimentiMiei);
  } catch (errore) {
    disegnaNota();
    mostra(elVista, h('div', { class: 'card' }, h('h2', {}, 'Non riesco ad aprire il database degli alimenti'), h('p', {}, errore.message),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: () => location.reload() }, 'Riprova')));
    return;
  }
  iscrivi(() => disegna());
  window.addEventListener('hashchange', () => disegna({ spostaFocus: true }));
  // Se l'app resta aperta oltre la mezzanotte, "Oggi" deve diventare il giorno nuovo.
  let ultimoGiorno = oggi();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || oggi() === ultimoGiorno) return;
    if (stato.data === ultimoGiorno) stato.data = oggi();
    ultimoGiorno = oggi();
    notifica();
  });
  disegna();
  registraServiceWorker();
}

/**
 * Il service worker salva i file dell'app in una cache: dopo la prima apertura l'app parte anche senza rete.
 * Funziona solo su https:// o su localhost (non aprendo il file con doppio clic).
 */
function registraServiceWorker() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  navigator.serviceWorker.register('sw.js').catch(errore => console.warn('Service worker non registrato:', errore));
}

avvia();
