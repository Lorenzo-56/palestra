// =====================================================================
// oggi.js — la schermata "Oggi": progressi, idee per le proteine e diario per pasto.
//
// Tono: sempre neutro. Nessun "bravo", nessun rosso, nessuna serie di giorni:
// i numeri dicono dov'è l'utente rispetto all'obiettivo, e basta.
// =====================================================================
import { h, mostra } from './dom.js';
import { stato, notifica, oggi } from './stato.js';
import { macroVoce, macroVoci, vociDelGiorno } from '../calcoli/macro.js';
import { obiettiviGiornalieri, proteineMancanti, FONTI } from '../calcoli/obiettivi.js';
import { suggerisci, alimentiRecenti } from '../calcoli/suggerimenti.js';
import { grammi1, kcal0, grammiPesati, dataLunga, etichettaAlimento } from '../calcoli/formato.js';
import { aggiungiGiorni } from '../calcoli/date.js';
import { pastoSuggerito } from '../calcoli/pasti.js';
import { PASTI, ETICHETTE_PASTI } from '../dati/schema.js';
import { apriVoce } from './aggiungi.js';

const num = x => grammiPesati(x).replace(' g', '');          // 98 → "98", 112,5 → "112,5"
const percento = (valore, scala) => `${Math.max(0, Math.min(100, (valore / scala) * 100))}%`;

/**
 * Barra di avanzamento accessibile: role="progressbar" + valori letti dallo screen reader.
 * `fascia` (facoltativa) colora l'intervallo obiettivo {da, a}.
 */
function barra({ nome, valore, scala, fascia = null, testoAria }) {
  return h('div', {
    class: 'barra', role: 'progressbar', 'aria-label': nome,
    'aria-valuemin': 0, 'aria-valuemax': Math.round(scala), 'aria-valuenow': Math.round(Math.min(valore, scala)), 'aria-valuetext': testoAria,
  },
  fascia && h('div', { class: 'barra-fascia', style: { left: percento(fascia.da, scala), width: percento(fascia.a - fascia.da, scala) } }),
  h('div', { class: 'barra-riempimento', style: { width: percento(valore, scala) } }));
}

// ---- carta delle proteine ---------------------------------------------------
function cartaProteine(totali, obiettivo) {
  if (!obiettivo) {
    return h('section', { class: 'card', 'aria-labelledby': 'tit-proteine' },
      h('h2', { id: 'tit-proteine' }, 'Proteine'),
      h('p', { class: 'grande' }, grammi1(totali.proteine)),
      h('p', { class: 'piccolo' }, 'Inserisci il tuo peso nel ', h('a', { href: '#/profilo' }, 'Profilo'), ' per vedere l\'intervallo di proteine di riferimento (oppure impostalo tu in grammi).'));
  }
  const { min, max, centro } = obiettivo;
  const assunte = totali.proteine;
  const scala = Math.max(max * 1.1, assunte);
  const stato_ = assunte < min ? `Mancano ${grammi1(min - assunte)} per arrivare al minimo dell'intervallo.`
    : assunte <= max ? 'Sei dentro l\'intervallo obiettivo.'
      : 'Sei sopra l\'intervallo. In generale oltre circa 2 g/kg non ci sono benefici aggiuntivi dimostrati.';

  return h('section', { class: 'card', 'aria-labelledby': 'tit-proteine' },
    h('div', { class: 'riga' }, h('h2', { id: 'tit-proteine' }, 'Proteine'), h('span', { class: 'piccolo' }, `obiettivo ${num(min)}–${num(max)} g`)),
    h('p', { class: 'grande' }, grammi1(assunte)),
    barra({ nome: 'Proteine assunte', valore: assunte, scala, fascia: { da: min, a: max }, testoAria: `${grammi1(assunte)}, intervallo obiettivo da ${num(min)} a ${num(max)} grammi` }),
    h('div', { class: 'legenda-barra' }, h('span', {}, '0'), h('span', {}, `fascia chiara: ${num(min)}–${num(max)} g (centro ${num(centro)} g)`)),
    h('p', { style: { marginTop: '8px' } }, stato_),
    h('details', {},
      h('summary', {}, 'Come leggere questo obiettivo'),
      h('p', { class: 'piccolo' },
        obiettivo.origine === 'manuale'
          ? 'Hai fissato tu l\'intervallo in grammi (puoi cambiarlo nel Profilo). '
          : `L'intervallo è ${String(obiettivo.gPerKgMin).replace('.', ',')}–${String(obiettivo.gPerKgMax).replace('.', ',')} g di proteine per kg di peso corporeo (valori modificabili nel Profilo): è l'indicazione dell'International Society of Sports Nutrition per chi fa allenamento di forza. `,
        h('a', { href: FONTI.issn.link, target: '_blank', rel: 'noopener' }, 'Fonte (ISSN, 2017)'), '.'),
      h('p', { class: 'piccolo' }, 'Oltre circa 2 g/kg non ci sono benefici aggiuntivi dimostrati ', h('a', { href: FONTI.morton.link, target: '_blank', rel: 'noopener' }, '(meta-analisi, 2018)'),
        '. Le proteine non sono il solo fattore: contano anche l\'allenamento, l\'apporto energetico complessivo e il riposo.')));
}

// ---- carta di energia e macro ------------------------------------------------
function cartaEnergia(totali, obiettivi) {
  const cal = obiettivi.calorie;
  const righe = [];
  if (cal) {
    const scala = Math.max(cal.kcal * 1.1, totali.kcal);
    righe.push(
      barra({ nome: 'Calorie', valore: totali.kcal, scala, testoAria: `${kcal0(totali.kcal)} su ${kcal0(cal.kcal)}` }),
      h('p', { class: 'piccolo' }, cal.origine === 'stima'
        ? `Riferimento: ${kcal0(cal.kcal)}. È una STIMA delle calorie di mantenimento (formula di Mifflin-St Jeor × livello di attività), non un obiettivo: si modifica nel Profilo.`
        : `Riferimento impostato da te: ${kcal0(cal.kcal)}.`));
  } else if (obiettivi.minorenne) {
    righe.push(h('p', { class: 'piccolo' }, 'Per chi ha meno di 18 anni l\'app non calcola nessun obiettivo calorico: conta solo le calorie mangiate. Se vuoi, puoi inserirne uno a mano nel ', h('a', { href: '#/profilo' }, 'Profilo'), '.'));
  } else {
    righe.push(h('p', { class: 'piccolo' }, 'Completa il ', h('a', { href: '#/profilo' }, 'Profilo'), ' (peso, altezza, età, sesso, attività) per vedere una stima delle calorie di mantenimento.'));
  }
  const macro = (nome, valore, target) => h('div', { class: 'macro-riga' }, h('span', {}, nome), h('strong', {}, grammi1(valore), target ? h('span', { class: 'piccolo' }, ` / ${num(target)} g`) : null));
  return h('section', { class: 'card', 'aria-labelledby': 'tit-energia' },
    h('div', { class: 'riga' }, h('h2', { id: 'tit-energia' }, 'Calorie e macro'), h('span', { class: 'grande', style: { fontSize: '1.4rem' } }, kcal0(totali.kcal))),
    ...righe,
    h('div', { style: { marginTop: '8px' } },
      macro('Carboidrati', totali.carboidrati, obiettivi.carboidrati),
      macro('Grassi', totali.grassi, obiettivi.grassi)));
}

// ---- idee per colmare le proteine -------------------------------------------
function cartaIdee(totali, obiettivi) {
  if (!obiettivi.proteine) return null;
  const mancanti = proteineMancanti(obiettivi.proteine, totali.proteine);
  const idee = suggerisci({
    mancanti, alimenti: stato.catalogo.tutti, preferiti: stato.dati.preferiti,
    recenti: alimentiRecenti(stato.dati.diario, oggi(), 14),
  });
  if (idee.length === 0) return null;   // meno di 5 g mancanti (o niente di adatto): nessun suggerimento
  const pasto = pastoSuggerito(new Date().getHours());
  return h('section', { class: 'card', 'aria-labelledby': 'tit-idee' },
    h('h2', { id: 'tit-idee' }, 'Idee per le proteine che mancano'),
    h('p', { class: 'piccolo' }, `Mancano circa ${grammi1(mancanti)} al minimo. Sono solo spunti presi dal database (preferiti e alimenti recenti per primi), non un piano alimentare. Tocca un'idea per aggiungerla.`),
    h('ul', { class: 'idee' }, idee.map(i => h('li', {},
      h('button', { type: 'button', class: 'btn idea', onclick: () => apriVoce({ pasto, alimento: i.alimento, grammi: i.grammi }) },
        h('strong', {}, `${etichettaAlimento(i.alimento)} · ${grammiPesati(i.grammi)}`),
        h('span', { class: 'piccolo' }, `circa ${grammi1(i.proteine)} di proteine${i.copre ? '' : ' (copre solo una parte)'}${i.motivo === 'preferito' ? ' · tuo preferito' : i.motivo === 'recente' ? ' · mangiato di recente' : ''}`))))));
}

// ---- diario per pasto ----------------------------------------------------------
function sezionePasto(pasto) {
  const voci = vociDelGiorno(stato.dati.diario, stato.data).filter(v => v.pasto === pasto);
  const { totali } = macroVoci(voci, stato.catalogo.trova);
  const titolo = ETICHETTE_PASTI[pasto];
  return h('section', { class: 'card', 'aria-labelledby': `tit-${pasto}` },
    h('div', { class: 'pasto-testa' },
      h('div', {}, h('h3', { id: `tit-${pasto}` }, titolo),
        voci.length > 0 && h('span', { class: 'tot' }, `${grammi1(totali.proteine)} di proteine · ${kcal0(totali.kcal)}`)),
      h('button', { type: 'button', class: 'btn', 'aria-label': `Aggiungi a ${titolo.toLowerCase()}`, onclick: () => apriVoce({ pasto }) }, '+ Aggiungi')),
    voci.length === 0
      ? h('p', { class: 'vuoto' }, 'Niente ancora.')
      : h('ul', { class: 'voci' }, voci.map(v => {
        const a = stato.catalogo.trova(v.alimentoId);
        const m = a ? macroVoce(a, v.grammi) : null;
        return h('li', {}, h('button', { type: 'button', class: 'voce', 'aria-label': a ? `Modifica ${etichettaAlimento(a)}, ${grammiPesati(v.grammi)}` : 'Modifica voce con alimento non disponibile', onclick: () => apriVoce({ pasto, voce: v }) },
          h('span', { class: 'voce-nome' }, a ? etichettaAlimento(a) : 'Alimento non più disponibile'),
          h('span', { class: 'voce-dettaglio' }, m ? `${grammiPesati(v.grammi)} · ${grammi1(m.proteine)} proteine · ${kcal0(m.kcal)}` : grammiPesati(v.grammi))));
      })));
}

// ---- schermata completa ------------------------------------------------------------
export function renderOggi(contenitore) {
  const oggiReale = oggi();
  const { totali, sconosciuti } = macroVoci(vociDelGiorno(stato.dati.diario, stato.data), stato.catalogo.trova);
  const obiettivi = obiettiviGiornalieri(stato.dati.profilo);
  const spostaGiorno = n => { stato.data = aggiungiGiorni(stato.data, n); notifica(); };

  mostra(contenitore,
    h('div', { class: 'giorno' },
      h('button', { type: 'button', class: 'btn', 'aria-label': 'Giorno precedente', onclick: () => spostaGiorno(-1) }, '‹'),
      h('h2', { 'aria-live': 'polite' }, stato.data === oggiReale ? `Oggi, ${dataLunga(stato.data)}` : dataLunga(stato.data)),
      h('button', { type: 'button', class: 'btn', 'aria-label': 'Giorno successivo', onclick: () => spostaGiorno(1) }, '›')),
    stato.data !== oggiReale && h('p', { class: 'oggi-link' }, h('button', { type: 'button', class: 'btn btn-testo', onclick: () => { stato.data = oggiReale; notifica(); } }, 'Torna a oggi')),
    sconosciuti.length > 0 && h('p', { class: 'avviso-stato' }, `${sconosciuti.length} voce/i usano alimenti che non sono più nel database e non sono contate nei totali.`),
    cartaProteine(totali, obiettivi.proteine),
    cartaEnergia(totali, obiettivi),
    cartaIdee(totali, obiettivi),
    h('h2', { class: 'solo-lettori' }, 'Diario del giorno'),
    PASTI.map(sezionePasto));
}
