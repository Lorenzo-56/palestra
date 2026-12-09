// =====================================================================
// alimenti.js — la schermata "Alimenti": ricerca, filtri, preferiti, dettagli e
// creazione/modifica dei MIEI alimenti.
// =====================================================================
import { h, mostra, toast } from './dom.js';
import { stato, modifica, oggi } from './stato.js';
import { campoModulo, testoNumero } from './campi.js';
import { chiediConferma } from './conferma.js';
import { apriVoce } from './aggiungi.js';
import { cercaAlimenti } from '../calcoli/ricerca.js';
import { alimentiRecenti } from '../calcoli/suggerimenti.js';
import { costruisciAlimentoMio, linkSicuro, usiAlimento } from '../calcoli/alimenti.js';
import { pastoSuggerito } from '../calcoli/pasti.js';
import { etichettaAlimento, AVVISO_STATO, numero1, kcal0, grammi1, grammiPesati } from '../calcoli/formato.js';
import { STATI } from '../calcoli/coerenza.js';
import { nuovoId } from '../dati/storage.js';

// I filtri restano in memoria anche se si cambia schermata e si torna.
const filtri = { testo: '', categoria: '', soloPreferiti: false, soloMiei: false };
let focusDopo = null;   // dopo un ridisegno, a quale elemento restituire il focus

const eMio = a => a.id.startsWith('mio-');
const categorie = () => [...new Set(stato.catalogo.tutti.map(a => a.categoria))].sort((x, y) => x.localeCompare(y, 'it'));

function alternaPreferito(id) {
  focusDopo = `.stella[data-id="${CSS.escape(id)}"]`;
  modifica(d => { d.preferiti = d.preferiti.includes(id) ? d.preferiti.filter(x => x !== id) : [...d.preferiti, id]; });
}

// ---- dettaglio di un alimento -------------------------------------------------------
function apriDettaglio(a) {
  const dialogo = h('dialog', { class: 'foglio', 'aria-labelledby': 'titolo-dettaglio' });
  document.body.append(dialogo);
  dialogo.addEventListener('close', () => dialogo.remove());
  dialogo.addEventListener('click', e => { if (e.target === dialogo) dialogo.close(); });

  const link = linkSicuro(a.fonte?.link);
  const riga = (nome, valore) => h('tr', {}, h('th', { scope: 'row' }, nome), h('td', {}, valore));
  const preferito = stato.dati.preferiti.includes(a.id);

  mostra(dialogo,
    h('div', { class: 'foglio-testa' },
      h('h2', { id: 'titolo-dettaglio' }, etichettaAlimento(a)),
      h('button', { type: 'button', class: 'btn btn-testo', 'aria-label': 'Chiudi', onclick: () => dialogo.close() }, '✕')),
    h('div', { class: 'avviso-stato' }, AVVISO_STATO),
    h('table', { class: 'tabella' },
      h('caption', {}, 'Valori per 100 g'),
      h('tbody', {},
        riga('Calorie', kcal0(a.kcal)), riga('Proteine', grammi1(a.proteine)),
        riga('Carboidrati', grammi1(a.carboidrati)), riga('Grassi', grammi1(a.grassi)),
        a.fibra ? riga('Fibre', grammi1(a.fibra)) : null,
        a.porzione ? riga('Porzione tipica', `${a.porzione.nome} = ${grammiPesati(a.porzione.grammi)}`) : null)),
    a.parteEdibile && a.parteEdibile < 100 && h('p', { class: 'piccolo' }, `I valori sono riferiti alla parte edibile (circa il ${numero1(a.parteEdibile).replace(',0', '')}% dell'alimento intero).`),
    h('p', { class: 'piccolo' }, h('strong', {}, a.verificato ? 'Verificato. ' : 'Non verificato (inserito da te). '), 'Fonte: ', a.fonte?.testo ?? 'non indicata', ' ',
      link && h('a', { href: link, target: '_blank', rel: 'noopener' }, 'Apri la fonte')),
    a.nota && h('p', { class: 'piccolo' }, a.nota),
    h('div', { class: 'azioni' },
      h('button', { type: 'button', class: 'btn btn-primario', onclick: () => { dialogo.close(); apriVoce({ pasto: pastoSuggerito(new Date().getHours()), alimento: a, grammi: a.porzione?.grammi ?? null }); } }, 'Aggiungi al diario'),
      h('button', { type: 'button', class: 'btn', 'aria-pressed': String(preferito), onclick: () => { alternaPreferito(a.id); dialogo.close(); } }, preferito ? '★ Togli dai preferiti' : '☆ Aggiungi ai preferiti'),
      eMio(a) && h('button', { type: 'button', class: 'btn', onclick: () => { dialogo.close(); apriForm(a); } }, 'Modifica'),
      eMio(a) && h('button', { type: 'button', class: 'btn btn-pericolo', onclick: async () => { dialogo.close(); await eliminaMio(a); } }, 'Elimina')));
  dialogo.showModal();
  dialogo.querySelector('.btn-primario').focus();
}

async function eliminaMio(a) {
  const uso = usiAlimento(a.id, stato.dati);
  const avviso = uso.voci + uso.pasti > 0
    ? `È usato in ${uso.voci} voci del diario e in ${uso.pasti} pasti salvati: quelle voci non verranno più contate nei totali.`
    : 'Non è usato in nessuna voce del diario né in pasti salvati.';
  const si = await chiediConferma({ titolo: `Eliminare "${etichettaAlimento(a)}"?`, messaggio: avviso, conferma: 'Elimina', pericolo: true });
  if (!si) return;
  modifica(d => {
    d.alimentiMiei = d.alimentiMiei.filter(x => x.id !== a.id);
    d.preferiti = d.preferiti.filter(x => x !== a.id);
  });
  toast('Alimento eliminato.');
}

// ---- modulo di creazione / modifica --------------------------------------------------
function apriForm(esistente = null) {
  const dialogo = h('dialog', { class: 'foglio', 'aria-labelledby': 'titolo-form' });
  document.body.append(dialogo);
  dialogo.addEventListener('close', () => dialogo.remove());

  const e = esistente;
  const f = {
    nome: campoModulo({ etichetta: 'Nome', valore: e?.nome ?? '', maxlength: 80, placeholder: 'es. Barretta proteica' }),
    categoria: campoModulo({ etichetta: 'Categoria', tipo: 'scelta', valore: e?.categoria ?? '', opzioni: [['', '— scegli —'], ...categorie().map(c => [c, c])] }),
    stato: campoModulo({ etichetta: 'Stato', tipo: 'scelta', valore: e?.stato ?? '', opzioni: [['', '— scegli —'], ...STATI.map(s => [s, s])],
      aiuto: 'Crudo e cotto sono alimenti diversi: scegli lo stato in cui lo peserai.' }),
    kcal: campoModulo({ etichetta: 'Calorie (kcal)', tipo: 'numero', valore: testoNumero(e?.kcal) }),
    proteine: campoModulo({ etichetta: 'Proteine (g)', tipo: 'numero', valore: testoNumero(e?.proteine) }),
    carboidrati: campoModulo({ etichetta: 'Carboidrati (g)', tipo: 'numero', valore: testoNumero(e?.carboidrati) }),
    grassi: campoModulo({ etichetta: 'Grassi (g)', tipo: 'numero', valore: testoNumero(e?.grassi) }),
    fibra: campoModulo({ etichetta: 'Fibre (g), facoltativo', tipo: 'numero', valore: testoNumero(e?.fibra) }),
    porzioneNome: campoModulo({ etichetta: 'Porzione tipica: nome', valore: e?.porzione?.nome ?? '', placeholder: 'es. 1 barretta' }),
    porzioneGrammi: campoModulo({ etichetta: 'Porzione tipica: grammi', tipo: 'numero', valore: testoNumero(e?.porzione?.grammi) }),
    fonteTesto: campoModulo({ etichetta: 'Fonte (facoltativo)', valore: e?.fonte?.testo && e.fonte.testo !== 'Inserito da me' ? e.fonte.testo : '', placeholder: 'es. etichetta del prodotto' }),
    fonteLink: campoModulo({ etichetta: 'Link alla fonte (facoltativo)', valore: e?.fonte?.link ?? '', placeholder: 'https://…' }),
  };
  const leggi = () => Object.fromEntries(Object.entries(f).map(([k, c]) => [k, c.input.value]));

  const avviso = h('p', { class: 'avviso-stato nascosto', 'aria-live': 'polite' });
  // Mentre si scrive, controlliamo la coerenza kcal/macro e lo diciamo subito (senza bloccare nulla).
  const aggiornaAvviso = () => {
    const r = costruisciAlimentoMio(leggi(), { id: 'mio-prova' });
    avviso.textContent = r.ok ? r.avvisi.join(' ') : '';
    avviso.classList.toggle('nascosto', !(r.ok && r.avvisi.length));
  };
  for (const k of ['kcal', 'proteine', 'carboidrati', 'grassi', 'fibra']) f[k].input.addEventListener('input', aggiornaAvviso);

  const modulo = h('form', { novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    const r = costruisciAlimentoMio(leggi(), { id: e?.id ?? `mio-${nuovoId()}` });
    for (const [k, c] of Object.entries(f)) c.errore(r.ok ? null : r.errori[k] ?? null);
    if (!r.ok) {
      const primo = Object.keys(f).find(k => r.errori[k]);
      f[primo].input.focus();
      return;
    }
    modifica(d => {
      const i = d.alimentiMiei.findIndex(x => x.id === r.alimento.id);
      if (i >= 0) d.alimentiMiei[i] = r.alimento; else d.alimentiMiei.push(r.alimento);
    });
    dialogo.close();
    toast(e ? 'Alimento aggiornato.' : 'Alimento aggiunto.');
  } },
  f.nome.riga, h('div', { class: 'coppia' }, f.categoria.riga, f.stato.riga),
  h('h3', { style: { marginTop: '12px' } }, 'Valori per 100 g'),
  h('p', { class: 'piccolo' }, 'Copiali dall\'etichetta: sono sempre riferiti a 100 g, non alla porzione.'),
  h('div', { class: 'coppia' }, f.kcal.riga, f.proteine.riga),
  h('div', { class: 'coppia' }, f.carboidrati.riga, f.grassi.riga),
  f.fibra.riga, avviso,
  h('h3', { style: { marginTop: '12px' } }, 'Facoltativi'),
  h('div', { class: 'coppia' }, f.porzioneNome.riga, f.porzioneGrammi.riga),
  f.fonteTesto.riga, f.fonteLink.riga,
  h('div', { class: 'azioni' },
    h('button', { type: 'submit', class: 'btn btn-primario' }, e ? 'Salva modifiche' : 'Salva alimento'),
    h('button', { type: 'button', class: 'btn', onclick: () => dialogo.close() }, 'Annulla')));

  mostra(dialogo,
    h('div', { class: 'foglio-testa' }, h('h2', { id: 'titolo-form' }, e ? 'Modifica alimento' : 'Nuovo alimento'),
      h('button', { type: 'button', class: 'btn btn-testo', 'aria-label': 'Chiudi', onclick: () => dialogo.close() }, '✕')),
    modulo);
  dialogo.showModal();
  f.nome.input.focus();
}

// ---- schermata -----------------------------------------------------------------------------
export function renderAlimenti(contenitore) {
  const elenco = h('ul', { class: 'elenco-alimenti', 'aria-live': 'polite' });
  const conteggio = h('p', { class: 'piccolo' });

  const campoCerca = h('input', { id: 'cerca-alimenti', type: 'search', autocomplete: 'off', value: filtri.testo, placeholder: 'es. tonno, yogurt…' });
  const selCategoria = h('select', { id: 'filtro-categoria' },
    h('option', { value: '' }, 'Tutte le categorie'), categorie().map(c => h('option', { value: c, selected: c === filtri.categoria }, c)));

  function aggiornaElenco() {
    const pref = new Set(stato.dati.preferiti);
    const recenti = alimentiRecenti(stato.dati.diario, oggi(), 14);
    let trovati = cercaAlimenti({ alimenti: stato.catalogo.tutti, testo: filtri.testo, categoria: filtri.categoria || null, preferiti: [...pref], recenti });
    if (filtri.soloPreferiti) trovati = trovati.filter(a => pref.has(a.id));
    if (filtri.soloMiei) trovati = trovati.filter(eMio);
    conteggio.textContent = `${trovati.length} alimenti`;
    mostra(elenco, ...(trovati.length === 0
      ? [h('li', { class: 'vuoto' }, filtri.soloMiei && !filtri.testo && !filtri.categoria ? 'Non hai ancora creato nessun alimento: usa "+ Nuovo alimento".' : 'Nessun alimento trovato.')]
      : trovati.map(a => h('li', { class: 'alimento-riga' },
        h('button', { type: 'button', class: 'alimento-scelta', onclick: () => apriDettaglio(a) },
          h('span', { class: 'voce-nome' }, etichettaAlimento(a), eMio(a) ? h('span', { class: 'etichetta-uso' }, 'mio') : null),
          h('span', { class: 'voce-dettaglio' }, `${a.categoria} · ${numero1(a.proteine)} g proteine · ${kcal0(a.kcal)} per 100 g`)),
        h('button', { type: 'button', class: 'stella', 'data-id': a.id, 'aria-pressed': String(pref.has(a.id)),
          'aria-label': `${pref.has(a.id) ? 'Togli dai' : 'Aggiungi ai'} preferiti: ${etichettaAlimento(a)}`, onclick: () => alternaPreferito(a.id) }, pref.has(a.id) ? '★' : '☆')))));
  }
  campoCerca.addEventListener('input', () => { filtri.testo = campoCerca.value; aggiornaElenco(); });
  selCategoria.addEventListener('change', () => { filtri.categoria = selCategoria.value; aggiornaElenco(); });

  const chip = (testo, chiave) => h('button', { type: 'button', class: 'btn chip', 'aria-pressed': String(filtri[chiave]),
    onclick: ev => { filtri[chiave] = !filtri[chiave]; ev.currentTarget.setAttribute('aria-pressed', String(filtri[chiave])); aggiornaElenco(); } }, testo);

  mostra(contenitore,
    h('div', { class: 'riga', style: { margin: '6px 0' } }, h('h2', {}, 'Alimenti'),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: () => apriForm() }, '+ Nuovo alimento')),
    h('div', { class: 'campo' }, h('label', { for: 'cerca-alimenti' }, 'Cerca'), campoCerca),
    h('div', { class: 'campo' }, h('label', { for: 'filtro-categoria' }, 'Categoria'), selCategoria),
    h('div', { class: 'chips' }, chip('★ Solo preferiti', 'soloPreferiti'), chip('Solo i miei', 'soloMiei')),
    conteggio, elenco,
    h('p', { class: 'piccolo' }, 'Valori per 100 g, dalle Tabelle di composizione degli alimenti del CREA. Apri un alimento per vedere la fonte esatta.'));
  aggiornaElenco();
  if (focusDopo) { contenitore.querySelector(focusDopo)?.focus(); focusDopo = null; }
}
