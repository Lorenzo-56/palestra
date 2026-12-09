// =====================================================================
// pasti.js — "Pasti salvati": crea, modifica, aggiungi al diario (anche in quantità diverse).
//
// Un pasto salvato è solo { nome, voci: [{alimentoId, grammi}] }: i macro si ricalcolano
// ogni volta dai valori attuali degli alimenti.
// =====================================================================
import { h, mostra, toast } from './dom.js';
import { stato, modifica } from './stato.js';
import { campoModulo } from './campi.js';
import { chiediConferma } from './conferma.js';
import { apriVoce } from './aggiungi.js';
import { totaliPasto, vociDaPastoSalvato, validaPastoSalvato, pastoSuggerito } from '../calcoli/pasti.js';
import { scalaPasto } from '../calcoli/macro.js';
import { dataValida } from '../calcoli/date.js';
import { etichettaAlimento, grammi1, kcal0, grammiPesati, leggiNumero, dataLunga } from '../calcoli/formato.js';
import { PASTI, ETICHETTE_PASTI } from '../dati/schema.js';
import { nuovoId } from '../dati/storage.js';

export const FATTORE_MAX = 20;
const PRESET_FATTORE = [0.5, 1, 1.5, 2];

/** Crea un foglio (<dialog>) già collegato: si chiude con Esc, con il clic sullo sfondo e si toglie dalla pagina. */
export function nuovoFoglio(idTitolo) {
  const dialogo = h('dialog', { class: 'foglio', 'aria-labelledby': idTitolo });
  document.body.append(dialogo);
  dialogo.addEventListener('close', () => dialogo.remove());
  dialogo.addEventListener('click', e => { if (e.target === dialogo) dialogo.close(); });
  return dialogo;
}
export const testaFoglio = (idTitolo, titolo, dialogo) => h('div', { class: 'foglio-testa' }, h('h2', { id: idTitolo }, titolo),
  h('button', { type: 'button', class: 'btn btn-testo', 'aria-label': 'Chiudi', onclick: () => dialogo.close() }, '✕'));

/** Il selettore del moltiplicatore (½×, 1×, 1,5×, 2× oppure un numero a scelta). `alCambio` riceve il fattore valido o null. */
export function controlloFattore(alCambio, iniziale = 1) {
  const campo = campoModulo({ etichetta: 'Quantità rispetto al pasto salvato (moltiplicatore)', tipo: 'numero', valore: String(iniziale).replace('.', ','),
    aiuto: '1 = come salvato, 2 = doppia porzione, 0,5 = metà.' });
  const leggi = () => { const n = leggiNumero(campo.input.value); return n > 0 && n <= FATTORE_MAX ? n : null; };
  const segnala = () => { const n = leggi(); if (n === null) campo.errore(`Inserisci un numero maggiore di 0 (al massimo ${FATTORE_MAX}).`); alCambio(n); };
  campo.input.addEventListener('input', () => alCambio(leggi()));
  const chips = h('div', { class: 'chips' }, PRESET_FATTORE.map(f => h('button', { type: 'button', class: 'btn',
    onclick: () => { campo.input.value = String(f).replace('.', ','); campo.errore(null); alCambio(f); } }, `${String(f).replace('.', ',')}×`)));
  return { riga: h('div', {}, campo.riga, chips), leggi, segnala, campo };
}

/** Elenco delle voci di un pasto con i grammi, e i totali sotto. */
export function riepilogoVoci(pasto, fattore) {
  const scalato = scalaPasto(pasto, fattore);
  const { totali, sconosciuti } = totaliPasto(pasto, stato.catalogo.trova, fattore);
  return h('div', {},
    h('ul', { class: 'voci-semplici' }, scalato.voci.map(v => {
      const a = stato.catalogo.trova(v.alimentoId);
      return h('li', {}, a ? `${etichettaAlimento(a)} · ${grammiPesati(v.grammi)}` : 'Alimento non più disponibile');
    })),
    h('p', { class: 'anteprima' }, `${grammi1(totali.proteine)} di proteine · ${kcal0(totali.kcal)} · carboidrati ${grammi1(totali.carboidrati)} · grassi ${grammi1(totali.grassi)}`),
    sconosciuti.length > 0 && h('p', { class: 'piccolo' }, 'Alcuni alimenti non sono più nel database e non sono contati nei totali.'));
}

// ---- aggiungere un pasto salvato al diario ----------------------------------------------------
function apriAggiungiAlDiario(pasto) {
  const dialogo = nuovoFoglio('titolo-aggiungi-pasto');
  const selPasto = h('select', { id: 'pasto-destinazione' }, PASTI.map(p => h('option', { value: p, selected: p === pastoSuggerito(new Date().getHours()) }, ETICHETTE_PASTI[p])));
  const campoData = h('input', { id: 'data-destinazione', type: 'date', value: stato.data, required: true });
  const errData = h('p', { class: 'errore', role: 'alert' });
  const anteprima = h('div', { 'aria-live': 'polite' });
  const aggiorna = f => mostra(anteprima, f === null ? h('p', { class: 'piccolo' }, 'Inserisci un moltiplicatore valido per vedere le quantità.') : riepilogoVoci(pasto, f));
  const fattore = controlloFattore(aggiorna);

  const modulo = h('form', { novalidate: true, onsubmit: e => {
    e.preventDefault();
    const f = fattore.leggi();
    errData.textContent = '';
    if (!dataValida(campoData.value)) { errData.textContent = 'Scegli una data valida.'; campoData.focus(); return; }
    if (f === null) { fattore.segnala(); fattore.campo.input.focus(); return; }
    const voci = vociDaPastoSalvato(pasto, { data: campoData.value, pasto: selPasto.value, fattore: f, nuovoId });
    modifica(d => { d.diario.push(...voci); });
    stato.data = campoData.value;   // così, aprendo "Oggi", si vede subito dove sono finite le voci
    dialogo.close();
    toast(`Aggiunto a ${ETICHETTE_PASTI[selPasto.value].toLowerCase()} di ${dataLunga(campoData.value)}.`);
  } },
  h('div', { class: 'coppia' },
    h('div', { class: 'campo' }, h('label', { for: 'data-destinazione' }, 'Giorno'), campoData, errData),
    h('div', { class: 'campo' }, h('label', { for: 'pasto-destinazione' }, 'Pasto'), selPasto)),
  fattore.riga, anteprima,
  h('div', { class: 'azioni' }, h('button', { type: 'submit', class: 'btn btn-primario' }, 'Aggiungi al diario'),
    h('button', { type: 'button', class: 'btn', onclick: () => dialogo.close() }, 'Annulla')));

  mostra(dialogo, testaFoglio('titolo-aggiungi-pasto', `Aggiungi "${pasto.nome}"`, dialogo),
    h('div', { class: 'avviso-stato' }, 'Le quantità sono nello stato indicato per ogni alimento (crudo o cotto): pesa l\'alimento in quello stato.'), modulo);
  aggiorna(1);
  dialogo.showModal();
  modulo.querySelector('button[type=submit]').focus();
}

// ---- crea / modifica un pasto salvato ---------------------------------------------------------------
function apriEditor(esistente = null) {
  const dialogo = nuovoFoglio('titolo-editor-pasto');
  let voci = esistente ? structuredClone(esistente.voci) : [];
  let nome = esistente?.nome ?? '';
  let messaggio = { campo: null, testo: '' };
  const altriNomi = () => stato.dati.pastiSalvati.filter(p => p.id !== esistente?.id).map(p => p.nome);

  function disegna(focus = null) {
    const campoNome = h('input', { id: 'nome-pasto', type: 'text', value: nome, maxlength: 60, autocomplete: 'off', placeholder: 'es. Pollo e riso',
      'aria-describedby': 'errore-nome-pasto', 'aria-invalid': messaggio.campo === 'nome' ? 'true' : null });
    campoNome.addEventListener('input', () => { nome = campoNome.value; });
    const totali = voci.length ? riepilogoVoci({ voci }, 1) : h('p', { class: 'vuoto' }, 'Nessun alimento ancora.');

    const righe = voci.map((v, i) => {
      const a = stato.catalogo.trova(v.alimentoId);
      return h('li', {}, h('button', { type: 'button', class: 'voce', 'aria-label': a ? `Modifica ${etichettaAlimento(a)}, ${grammiPesati(v.grammi)}` : 'Voce con alimento non disponibile: rimuovila',
        onclick: () => a
          ? apriVoce({ alimento: a, grammi: v.grammi, testoPulsante: 'Salva', alSalva: (_, g) => { voci[i] = { ...v, grammi: g }; disegna(); }, alElimina: () => { voci.splice(i, 1); disegna(); } })
          : (voci.splice(i, 1), disegna()) },
      h('span', { class: 'voce-nome' }, a ? etichettaAlimento(a) : 'Alimento non più disponibile (tocca per rimuoverlo)'),
      h('span', { class: 'voce-dettaglio' }, grammiPesati(v.grammi))));
    });

    mostra(dialogo, testaFoglio('titolo-editor-pasto', esistente ? 'Modifica pasto' : 'Nuovo pasto', dialogo),
      h('div', { class: 'campo' }, h('label', { for: 'nome-pasto' }, 'Nome del pasto'), campoNome,
        h('p', { class: 'errore', id: 'errore-nome-pasto', role: 'alert' }, messaggio.campo === 'nome' ? messaggio.testo : '')),
      h('h3', {}, 'Alimenti'),
      h('div', { class: 'avviso-stato' }, 'Le quantità sono nello stato indicato per ogni alimento (crudo o cotto).'),
      voci.length > 0 && h('ul', { class: 'voci' }, righe),
      messaggio.campo === 'voci' && h('p', { class: 'errore', role: 'alert' }, messaggio.testo),
      h('button', { type: 'button', class: 'btn', id: 'aggiungi-alimento-al-pasto', style: { marginTop: '8px' },
        onclick: () => apriVoce({ testoPulsante: 'Aggiungi al pasto', alSalva: (a, g) => { voci.push({ alimentoId: a.id, grammi: g }); disegna('aggiungi-alimento-al-pasto'); } }) }, '+ Aggiungi alimento'),
      totali,
      h('div', { class: 'azioni' },
        h('button', { type: 'button', class: 'btn btn-primario', onclick: salva }, 'Salva pasto'),
        esistente && h('button', { type: 'button', class: 'btn btn-pericolo', onclick: elimina }, 'Elimina pasto'),
        h('button', { type: 'button', class: 'btn', onclick: () => dialogo.close() }, 'Annulla')));
    if (messaggio.campo === 'nome') campoNome.focus();
    else if (focus) dialogo.querySelector(`#${focus}`)?.focus();
    messaggio = { campo: null, testo: '' };
  }

  function salva() {
    const r = validaPastoSalvato(nome, voci, altriNomi());
    if (!r.ok) { messaggio = { campo: r.campo, testo: r.errore }; disegna(r.campo === 'voci' ? 'aggiungi-alimento-al-pasto' : null); return; }
    modifica(d => {
      if (esistente) { const p = d.pastiSalvati.find(x => x.id === esistente.id); if (p) Object.assign(p, r.pasto); }
      else d.pastiSalvati.push({ id: nuovoId(), ...r.pasto });
    });
    dialogo.close();
    toast('Pasto salvato.');
  }

  async function elimina() {
    const inPiano = stato.dati.piano.filter(p => p.pastoId === esistente.id).length;
    const si = await chiediConferma({ titolo: `Eliminare "${esistente.nome}"?`, pericolo: true, conferma: 'Elimina',
      messaggio: inPiano ? `È usato ${inPiano} volte nel piano: quei pasti pianificati verranno tolti. Le voci già nel diario restano.` : 'Le voci già aggiunte al diario restano.' });
    if (!si) return;
    modifica(d => {
      d.pastiSalvati = d.pastiSalvati.filter(p => p.id !== esistente.id);
      d.piano = d.piano.filter(p => p.pastoId !== esistente.id);   // niente voci di piano che puntano a un pasto sparito
    });
    dialogo.close();
    toast('Pasto eliminato.');
  }

  disegna();
  dialogo.showModal();
  dialogo.querySelector('#nome-pasto').focus();
}

// ---- schermata --------------------------------------------------------------------------------------
export function renderPasti(contenitore) {
  const pasti = stato.dati.pastiSalvati;
  mostra(contenitore,
    h('div', { class: 'riga', style: { margin: '6px 0' } }, h('h2', {}, 'Pasti salvati'),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: () => apriEditor() }, '+ Nuovo pasto')),
    h('p', { class: 'piccolo' }, 'Un pasto salvato è un elenco di alimenti con le quantità: lo aggiungi al diario con pochi tocchi, anche in quantità diverse.'),
    pasti.length === 0
      ? h('p', { class: 'vuoto' }, 'Non hai ancora salvato nessun pasto.')
      : pasti.map(p => {
        const { totali } = totaliPasto(p, stato.catalogo.trova);
        return h('section', { class: 'card', 'aria-label': p.nome },
          h('h3', {}, p.nome),
          h('p', { class: 'piccolo' }, `${p.voci.length} alimenti · ${grammi1(totali.proteine)} di proteine · ${kcal0(totali.kcal)}`),
          h('p', { class: 'piccolo' }, p.voci.map(v => { const a = stato.catalogo.trova(v.alimentoId); return a ? `${etichettaAlimento(a)} ${grammiPesati(v.grammi)}` : 'alimento non disponibile'; }).join(' · ')),
          h('div', { class: 'azioni' },
            h('button', { type: 'button', class: 'btn btn-primario', onclick: () => apriAggiungiAlDiario(p) }, 'Aggiungi al diario'),
            h('button', { type: 'button', class: 'btn', 'aria-label': `Modifica il pasto ${p.nome}`, onclick: () => apriEditor(p) }, 'Modifica')));
      }));
}
