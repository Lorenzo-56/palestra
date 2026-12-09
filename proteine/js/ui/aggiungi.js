// =====================================================================
// aggiungi.js — il foglio per aggiungere (o modificare) una voce del diario.
//
// Due passi:  1) cerca l'alimento (preferiti e recenti in cima)
//             2) scegli la quantità: grammi, oppure la porzione tipica.
//
// Usiamo l'elemento HTML <dialog>: il browser gestisce da solo il tasto Esc,
// lo sfondo che blocca i clic e il focus "intrappolato" dentro il foglio
// (importante per chi usa la tastiera o uno screen reader).
// =====================================================================
import { h, mostra } from './dom.js';
import { stato, modifica, oggi } from './stato.js';
import { cercaAlimenti } from '../calcoli/ricerca.js';
import { alimentiRecenti } from '../calcoli/suggerimenti.js';
import { macroVoce } from '../calcoli/macro.js';
import { etichettaAlimento, AVVISO_STATO, grammi1, grammiPesati, kcal0, numero1, leggiNumero } from '../calcoli/formato.js';
import { PASTI, ETICHETTE_PASTI } from '../dati/schema.js';
import { nuovoId } from '../dati/storage.js';

const GRAMMI_MAX = 10000;

/**
 * Apre il foglio.
 * @param {object} p
 * @param {string} p.pasto        pasto preselezionato
 * @param {object} [p.alimento]   se già noto (es. da un suggerimento) si salta la ricerca
 * @param {number} [p.grammi]     quantità precompilata
 * @param {object} [p.voce]       voce del diario da MODIFICARE (anziché crearne una)
 * @param {Function} [p.alSalva]  MODO "SCEGLI SOLO": invece di scrivere nel diario chiama alSalva(alimento, grammi).
 *                                Serve a chi costruisce un pasto salvato: stesso foglio, destinazione diversa.
 * @param {Function} [p.alElimina] in modo "scegli solo", se presente mostra "Rimuovi" per togliere l'alimento dall'elenco
 */
export function apriVoce({ pasto = 'pranzo', alimento = null, grammi = null, voce = null, alSalva = null, alElimina = null, testoPulsante = null }) {
  const dialogo = h('dialog', { class: 'foglio', 'aria-labelledby': 'titolo-foglio' });
  document.body.append(dialogo);
  dialogo.addEventListener('close', () => dialogo.remove());                   // anche con il tasto Esc
  dialogo.addEventListener('click', e => { if (e.target === dialogo) dialogo.close(); }); // clic sullo sfondo scuro

  // Un elemento si può focalizzare solo se è visibile: prima di showModal() il foglio non lo è.
  // Perciò marchiamo l'elemento con data-focus e lo focalizziamo quando il foglio è aperto.
  const focalizza = () => dialogo.querySelector('[data-focus]')?.focus();

  const testa = (titolo, indietro = null) => h('div', { class: 'foglio-testa' },
    indietro,
    h('h2', { id: 'titolo-foglio' }, titolo),
    h('button', { type: 'button', class: 'btn btn-testo', 'aria-label': 'Chiudi', onclick: () => dialogo.close() }, '✕'));

  // ---- passo 1: ricerca -------------------------------------------------
  function mostraRicerca(pastoCorrente, testoIniziale = '') {
    const preferiti = () => stato.dati.preferiti;
    const recenti = () => alimentiRecenti(stato.dati.diario, oggi(), 14);
    const elenco = h('ul', { class: 'elenco-alimenti' });
    const campo = h('input', { id: 'cerca', type: 'search', autocomplete: 'off', value: testoIniziale, placeholder: 'es. pollo, riso, uova…' });

    function aggiorna(focusId = null) {
      const testo = campo.value;
      const trovati = cercaAlimenti({ alimenti: stato.catalogo.tutti, testo, preferiti: preferiti(), recenti: recenti(), limite: testo ? 60 : 30 });
      const pref = new Set(preferiti());
      const rec = new Set(recenti());
      mostra(elenco, ...(trovati.length === 0
        ? [h('li', { class: 'vuoto' }, 'Nessun alimento trovato.')]
        : trovati.map(a => h('li', { class: 'alimento-riga' },
          h('button', { type: 'button', class: 'alimento-scelta', onclick: () => mostraQuantita(a, { pasto: pastoCorrente, daRicerca: true, testo: campo.value }) },
            h('span', { class: 'voce-nome' }, etichettaAlimento(a),
              pref.has(a.id) ? h('span', { class: 'etichetta-uso' }, 'preferito') : rec.has(a.id) ? h('span', { class: 'etichetta-uso' }, 'recente') : null),
            h('span', { class: 'voce-dettaglio' }, `${numero1(a.proteine)} g proteine · ${kcal0(a.kcal)} per 100 g`)),
          h('button', {
            type: 'button', class: 'stella', 'data-id': a.id, 'aria-pressed': String(pref.has(a.id)),
            'aria-label': `${pref.has(a.id) ? 'Togli dai' : 'Aggiungi ai'} preferiti: ${etichettaAlimento(a)}`,
            onclick: () => { alternaPreferito(a.id); aggiorna(a.id); },
          }, pref.has(a.id) ? '★' : '☆')))));
      if (focusId) elenco.querySelector(`.stella[data-id="${CSS.escape(focusId)}"]`)?.focus();   // dopo il ridisegno il focus tornerebbe all'inizio
    }
    campo.addEventListener('input', () => aggiorna());

    mostra(dialogo,
      testa(alSalva ? 'Scegli un alimento' : `Aggiungi a ${ETICHETTE_PASTI[pastoCorrente].toLowerCase()}`),
      h('div', { class: 'campo' }, h('label', { for: 'cerca' }, 'Cerca alimento'), campo,
        h('p', { class: 'aiuto' }, 'In cima i tuoi preferiti (★) e gli alimenti mangiati di recente.')),
      elenco);
    campo.setAttribute('data-focus', '');
    aggiorna();
    focalizza();
  }

  // ---- passo 2: quantità -----------------------------------------------------
  function mostraQuantita(a, { pasto: pastoIniziale, grammi: grammiIniziali = null, voce = null, daRicerca = false, testo = '' }) {
    if (!a) {   // l'alimento non esiste più nel database (ad es. importato da un vecchio file)
      mostra(dialogo, testa('Alimento non disponibile'),
        h('p', {}, 'Questo alimento non è più nel database, quindi non posso calcolarne i valori. Puoi eliminare la voce.'),
        h('div', { class: 'azioni' },
          voce && h('button', { type: 'button', class: 'btn btn-pericolo', onclick: () => { elimina(voce); dialogo.close(); } }, 'Elimina voce'),
          h('button', { type: 'button', class: 'btn', onclick: () => dialogo.close() }, 'Chiudi')));
      return;
    }
    const campoGrammi = h('input', {
      id: 'grammi', type: 'text', inputmode: 'decimal', autocomplete: 'off', required: true,
      value: grammiIniziali === null ? '' : String(grammiIniziali).replace('.', ','), 'aria-describedby': 'errore-grammi anteprima',
    });
    // In modo "scegli solo" (pasto salvato) non c'è nessun pasto del giorno da scegliere.
    const selezionePasto = alSalva ? null : h('select', { id: 'pasto' },
      PASTI.map(p => h('option', { value: p, selected: p === pastoIniziale }, ETICHETTE_PASTI[p])));
    const pastoScelto = () => selezionePasto ? selezionePasto.value : pastoIniziale;
    const errore = h('p', { class: 'errore', id: 'errore-grammi', role: 'alert' });
    const anteprima = h('div', { class: 'anteprima', id: 'anteprima', 'aria-live': 'polite' });

    function leggiGrammi() {
      const g = leggiNumero(campoGrammi.value);
      return Number.isFinite(g) && g > 0 && g <= GRAMMI_MAX ? g : null;
    }
    function aggiornaAnteprima() {
      const g = leggiGrammi();
      if (g === null) { anteprima.textContent = 'Inserisci una quantità per vedere i valori.'; return; }
      const m = macroVoce(a, g);
      anteprima.textContent = `${grammiPesati(g)}: ${grammi1(m.proteine)} di proteine · ${kcal0(m.kcal)} · carboidrati ${grammi1(m.carboidrati)} · grassi ${grammi1(m.grassi)}`;
    }
    campoGrammi.addEventListener('input', () => { errore.textContent = ''; campoGrammi.removeAttribute('aria-invalid'); aggiornaAnteprima(); });

    const porzione = a.porzione;
    const parteEdibile = a.parteEdibile;
    const indietro = daRicerca
      ? h('button', { type: 'button', class: 'btn btn-testo', 'aria-label': 'Torna alla ricerca', onclick: () => mostraRicerca(pastoScelto(), testo) }, '‹')
      : null;

    const modulo = h('form', { novalidate: true, onsubmit: e => {
      e.preventDefault();
      const g = leggiGrammi();
      if (g === null) {
        errore.textContent = `Inserisci un numero di grammi maggiore di 0 (al massimo ${GRAMMI_MAX.toLocaleString('it-IT')}).`;
        campoGrammi.setAttribute('aria-invalid', 'true');
        campoGrammi.focus();
        return;
      }
      if (alSalva) alSalva(a, g); else salva(a, g, pastoScelto(), voce);
      dialogo.close();
    } },
      h('div', { class: 'avviso-stato' }, AVVISO_STATO),
      parteEdibile < 100 && h('p', { class: 'piccolo' },
        `I valori sono riferiti alla parte edibile (circa il ${numero1(parteEdibile).replace(',0', '')}% dell'alimento intero: il resto è scarto, come buccia, ossa o guscio).`),
      selezionePasto && h('div', { class: 'campo' }, h('label', { for: 'pasto' }, 'Pasto'), selezionePasto),
      h('div', { class: 'campo' },
        h('label', { for: 'grammi' }, 'Quantità in grammi'), campoGrammi, errore,
        porzione && h('div', { class: 'chips' },
          h('button', { type: 'button', class: 'btn', onclick: () => { campoGrammi.value = String(porzione.grammi).replace('.', ','); campoGrammi.dispatchEvent(new Event('input')); campoGrammi.focus(); } },
            `${porzione.nome === 'porzione CREA' ? 'Porzione tipica' : porzione.nome} (${grammiPesati(porzione.grammi)})`))),
      anteprima,
      h('div', { class: 'azioni' },
        h('button', { type: 'submit', class: 'btn btn-primario' }, testoPulsante ?? (voce ? 'Salva modifiche' : alSalva ? 'Aggiungi' : 'Aggiungi al diario')),
        voce && h('button', { type: 'button', class: 'btn btn-pericolo', onclick: () => { elimina(voce); dialogo.close(); } }, 'Elimina'),
        alElimina && h('button', { type: 'button', class: 'btn btn-pericolo', onclick: () => { alElimina(); dialogo.close(); } }, 'Rimuovi'),
        h('button', { type: 'button', class: 'btn', onclick: () => dialogo.close() }, 'Annulla')));

    mostra(dialogo, testa(etichettaAlimento(a), indietro),
      h('p', { class: 'piccolo' }, `Per 100 g: ${numero1(a.proteine)} g proteine · ${kcal0(a.kcal)} · carboidrati ${numero1(a.carboidrati)} g · grassi ${numero1(a.grassi)} g`),
      modulo);
    aggiornaAnteprima();
    (grammiIniziali === null ? campoGrammi : modulo.querySelector('button[type=submit]')).setAttribute('data-focus', '');
    focalizza();
  }

  // Si parte SOLO ora: le funzioni e le costanti qui sopra devono già esistere
  // (le "const" non si possono usare prima della riga in cui sono definite).
  if (voce) mostraQuantita(stato.catalogo.trova(voce.alimentoId), { pasto: voce.pasto, grammi: voce.grammi, voce });
  else if (alimento) mostraQuantita(alimento, { pasto, grammi });
  else mostraRicerca(pasto);
  dialogo.showModal();
  focalizza();
}

// ---- modifiche ai dati (passano sempre da modifica(): salva e ridisegna) ----
function salva(alimento, grammi, pasto, voce) {
  modifica(d => {
    if (voce) {
      const v = d.diario.find(x => x.id === voce.id);
      if (v) { v.grammi = grammi; v.pasto = pasto; }
    } else {
      d.diario.push({ id: nuovoId(), data: stato.data, pasto, alimentoId: alimento.id, grammi });
    }
  });
}
function elimina(voce) {
  modifica(d => { d.diario = d.diario.filter(x => x.id !== voce.id); });
}
function alternaPreferito(id) {
  modifica(d => { d.preferiti = d.preferiti.includes(id) ? d.preferiti.filter(x => x !== id) : [...d.preferiti, id]; });
}
