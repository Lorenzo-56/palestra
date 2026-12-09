// =====================================================================
// piano.js — pianificazione dei prossimi 7 giorni e lista della spesa.
//
// Si pianificano PASTI SALVATI (non singoli alimenti). La lista della spesa somma
// le quantità dello stesso alimento in tutti i pasti pianificati (listaSpesa()).
// =====================================================================
import { h, mostra, toast } from './dom.js';
import { stato, modifica, oggi } from './stato.js';
import { nuovoFoglio, testaFoglio, controlloFattore, riepilogoVoci } from './pasti.js';
import { listaSpesa } from '../calcoli/spesa.js';
import { prossimiGiorni } from '../calcoli/date.js';
import { totaliPasto } from '../calcoli/pasti.js';
import { etichettaAlimento, grammi1, kcal0, grammiPesati, dataLunga } from '../calcoli/formato.js';

const GIORNI = 7;
const testoFattore = f => `${String(f).replace('.', ',')}×`;

function apriPianifica(data) {
  const dialogo = nuovoFoglio('titolo-pianifica');
  const pasti = stato.dati.pastiSalvati;
  const sel = h('select', { id: 'pasto-piano' }, pasti.map(p => h('option', { value: p.id }, p.nome)));
  const anteprima = h('div', { 'aria-live': 'polite' });
  const aggiorna = () => {
    const f = fattore.leggi();
    const pasto = pasti.find(p => p.id === sel.value);
    mostra(anteprima, f === null ? h('p', { class: 'piccolo' }, 'Inserisci un moltiplicatore valido per vedere le quantità.') : riepilogoVoci(pasto, f));
  };
  const fattore = controlloFattore(aggiorna);
  sel.addEventListener('change', aggiorna);

  const modulo = h('form', { novalidate: true, onsubmit: e => {
    e.preventDefault();
    const f = fattore.leggi();
    if (f === null) { fattore.segnala(); fattore.campo.input.focus(); return; }
    modifica(d => { d.piano.push({ data, pastoId: sel.value, fattore: f }); });
    dialogo.close();
    toast(`Pianificato per ${dataLunga(data)}.`);
  } },
  h('div', { class: 'campo' }, h('label', { for: 'pasto-piano' }, 'Pasto salvato'), sel),
  fattore.riga, anteprima,
  h('div', { class: 'azioni' }, h('button', { type: 'submit', class: 'btn btn-primario' }, 'Aggiungi al piano'),
    h('button', { type: 'button', class: 'btn', onclick: () => dialogo.close() }, 'Annulla')));

  mostra(dialogo, testaFoglio('titolo-pianifica', `Pianifica per ${dataLunga(data)}`, dialogo), modulo);
  aggiorna();
  dialogo.showModal();
  sel.focus();
}

function cartaGiorno(data, oggiReale) {
  const voci = stato.dati.piano.filter(p => p.data === data);
  return h('section', { class: 'card', 'aria-label': dataLunga(data) },
    h('h3', {}, data === oggiReale ? `Oggi, ${dataLunga(data)}` : dataLunga(data)),
    voci.length === 0 ? h('p', { class: 'vuoto' }, 'Niente di pianificato.') : h('ul', { class: 'voci' }, voci.map(v => {
      const pasto = stato.dati.pastiSalvati.find(p => p.id === v.pastoId);
      const t = pasto ? totaliPasto(pasto, stato.catalogo.trova, v.fattore).totali : null;
      return h('li', { class: 'riga-semplice' },
        h('span', {}, h('span', { class: 'voce-nome' }, `${pasto ? pasto.nome : 'Pasto non più disponibile'} (${testoFattore(v.fattore)})`),
          t && h('span', { class: 'voce-dettaglio' }, `${grammi1(t.proteine)} di proteine · ${kcal0(t.kcal)}`)),
        h('button', { type: 'button', class: 'btn btn-testo', 'aria-label': `Togli dal piano: ${pasto ? pasto.nome : 'pasto'}, ${dataLunga(data)}`,
          onclick: () => modifica(d => { const i = d.piano.indexOf(v); if (i >= 0) d.piano.splice(i, 1); }) }, 'Togli'));
    })),
    h('button', { type: 'button', class: 'btn', style: { marginTop: '6px' }, onclick: () => apriPianifica(data) }, '+ Pianifica un pasto'));
}

function cartaSpesa(inizio) {
  const { voci, ignorati } = listaSpesa(stato.dati.piano, stato.dati.pastiSalvati, inizio, GIORNI);
  const spuntati = new Set(stato.dati.spesa.spuntati);
  const righe = voci.map(v => ({ ...v, a: stato.catalogo.trova(v.alimentoId) }))
    .sort((x, y) => (x.a?.categoria ?? 'zzz').localeCompare(y.a?.categoria ?? 'zzz', 'it') || (x.a ? etichettaAlimento(x.a) : '').localeCompare(y.a ? etichettaAlimento(y.a) : '', 'it'));
  const quanti = righe.filter(r => spuntati.has(r.alimentoId)).length;

  const alterna = id => modifica(d => {
    const s = new Set(d.spesa.spuntati);
    if (s.has(id)) s.delete(id); else s.add(id);
    d.spesa.spuntati = [...s];
  });

  return h('section', { class: 'card', 'aria-labelledby': 'tit-spesa' },
    h('h2', { id: 'tit-spesa' }, 'Lista della spesa'),
    h('p', { class: 'piccolo' }, `Alimenti dei pasti pianificati nei prossimi ${GIORNI} giorni, con le quantità sommate. Le quantità sono nello stato indicato (crudo o cotto).`),
    ignorati.length > 0 && h('p', { class: 'avviso-stato' }, 'Alcuni pasti pianificati non esistono più e non sono nella lista.'),
    righe.length === 0
      ? h('p', { class: 'vuoto' }, 'La lista è vuota: pianifica un pasto salvato e comparirà qui.')
      : h('ul', { class: 'spesa' }, righe.map(r => {
        const id = `spesa-${r.alimentoId}`;
        const nome = r.a ? etichettaAlimento(r.a) : 'Alimento non più disponibile';
        return h('li', {}, h('label', { class: 'spunta', for: id },
          h('input', { type: 'checkbox', id, checked: spuntati.has(r.alimentoId), onchange: () => alterna(r.alimentoId) }),
          h('span', {}, h('span', { class: 'voce-nome' }, nome), h('span', { class: 'voce-dettaglio' }, grammiPesati(r.grammi)))));
      })),
    quanti > 0 && h('button', { type: 'button', class: 'btn', style: { marginTop: '8px' }, onclick: () => modifica(d => { d.spesa.spuntati = []; }) }, 'Deseleziona tutto'));
}

export function renderPiano(contenitore) {
  const inizio = oggi();
  mostra(contenitore,
    h('h2', { style: { margin: '6px 0 4px' } }, 'Piano e spesa'),
    stato.dati.pastiSalvati.length === 0
      ? h('div', { class: 'card' }, h('p', {}, 'Per pianificare servono dei pasti salvati.'), h('a', { class: 'btn btn-primario', href: '#/pasti' }, 'Crea il primo pasto'))
      : prossimiGiorni(inizio, GIORNI).map(d => cartaGiorno(d, inizio)),
    cartaSpesa(inizio));
}
