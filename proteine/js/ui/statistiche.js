// =====================================================================
// statistiche.js — grafici e riepilogo di 7 o 30 giorni: proteine, calorie, peso.
//
// Regole di tono:
//  - un giorno senza voci è "senza dati", non "0 g": non entra nelle medie e nel grafico è un vuoto;
//  - nessun giudizio ("bravo", "peccato"), nessuna serie di giorni, nessun confronto con altri periodi.
// =====================================================================
import { h, mostra, toast } from './dom.js';
import { stato, modifica, oggi } from './stato.js';
import { campoModulo } from './campi.js';
import { serieGiornaliera, riepilogoSerie, seriePeso, mediaPeso, conPesata } from '../calcoli/statistiche.js';
import { obiettiviGiornalieri } from '../calcoli/obiettivi.js';
import { dataValida } from '../calcoli/date.js';
import { numero0, numero1, grammi1, kcal0, dataBreve, dataLunga, leggiNumero } from '../calcoli/formato.js';
import { LIMITI_PROFILO } from '../dati/schema.js';

// Chart.js è l'UNICA libreria esterna dell'app. Versione fissata (la stessa dell'app allenamenti),
// così un aggiornamento della libreria non può rompere i grafici senza che io lo sappia.
export const URL_CHART = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';

let promessaChart = null;
/** Carica Chart.js solo quando serve (la schermata Statistiche). Restituisce il costruttore Chart oppure null se non è raggiungibile. */
function caricaChart() {
  if (globalThis.Chart) return Promise.resolve(globalThis.Chart);
  promessaChart ??= new Promise(risolvi => {
    const s = document.createElement('script');
    s.src = URL_CHART;
    s.onload = () => risolvi(globalThis.Chart ?? null);
    s.onerror = () => { promessaChart = null; s.remove(); risolvi(null); };   // si potrà riprovare
    document.head.append(s);
  });
  return promessaChart;
}

let intervallo = 7;       // giorni mostrati (7 o 30), ricordato tra una visita e l'altra
let grafici = [];         // i grafici attivi, da distruggere prima di ridisegnare

const COLORE = { proteine: '#4cc38a', kcal: '#8ab4ff', peso: '#f2c879', guida: '#aab1bf', griglia: '#3a4256' };

function schedaGrafico(titolo, descrizione) {
  const canvas = h('canvas', { role: 'img', 'aria-label': descrizione });
  return { canvas, el: h('section', { class: 'card', 'aria-label': titolo }, h('h3', {}, titolo), h('div', { class: 'grafico' }, canvas)) };
}

function tabella(serie, pesi) {
  const cella = (v, f) => (v === null || v === undefined ? '—' : f(v));
  const righe = serie.map((g, i) => h('tr', {}, h('th', { scope: 'row' }, dataBreve(g.data)),
    h('td', {}, cella(g.proteine, grammi1)), h('td', {}, cella(g.kcal, kcal0)), h('td', {}, cella(pesi[i].peso, p => `${numero1(p)} kg`))));
  return h('details', {}, h('summary', {}, 'Mostra i dati in tabella'),
    h('div', { class: 'scorri' }, h('table', { class: 'tabella' },
      h('caption', { class: 'solo-lettori' }, 'Dati giornalieri'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Giorno'), h('th', { scope: 'col' }, 'Proteine'), h('th', { scope: 'col' }, 'Calorie'), h('th', { scope: 'col' }, 'Peso'))),
      h('tbody', {}, righe))),
    h('p', { class: 'piccolo' }, '"—" significa nessun dato registrato quel giorno (non zero).'));
}

function disegnaGrafici(Chart, serie, pesi, obiettivi, canvas) {
  for (const g of grafici) g.destroy();
  grafici = [];
  Chart.defaults.color = '#aab1bf';
  Chart.defaults.borderColor = COLORE.griglia;
  Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const etichette = serie.map(g => dataBreve(g.data));
  const comuni = (formatoValore) => ({
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { labels: { boxWidth: 14 } }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${formatoValore(c.parsed.y)}` } } },
    scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: intervallo === 7 ? 7 : 8 } }, y: { beginAtZero: false, ticks: { callback: v => numero0(v) } } },
  });
  const linea = (etichetta, valore, colore) => ({ type: 'line', label: etichetta, data: serie.map(() => valore), borderColor: colore, borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: false });

  // null = giorno senza dati: Chart.js lascia un vuoto (non disegna una barra a 0)
  const proteine = [{ type: 'bar', label: 'Proteine (g)', data: serie.map(g => g.proteine), backgroundColor: COLORE.proteine, borderRadius: 4 }];
  if (obiettivi.proteine) proteine.push(linea('Minimo dell\'intervallo (g)', obiettivi.proteine.min, COLORE.guida));
  const optProteine = comuni(grammi1); optProteine.scales.y.beginAtZero = true;
  grafici.push(new Chart(canvas.proteine, { data: { labels: etichette, datasets: proteine }, options: optProteine }));

  const calorie = [{ type: 'bar', label: 'Calorie (kcal)', data: serie.map(g => g.kcal), backgroundColor: COLORE.kcal, borderRadius: 4 }];
  if (obiettivi.calorie) calorie.push(linea(obiettivi.calorie.origine === 'stima' ? 'Stima di mantenimento (kcal)' : 'Riferimento (kcal)', obiettivi.calorie.kcal, COLORE.guida));
  const optCalorie = comuni(kcal0); optCalorie.scales.y.beginAtZero = true;
  grafici.push(new Chart(canvas.kcal, { data: { labels: etichette, datasets: calorie }, options: optCalorie }));

  // Per il peso uniamo i punti anche attraverso i giorni senza pesata (il peso è una grandezza continua), ma non inventiamo valori.
  const optPeso = comuni(p => `${numero1(p)} kg`);
  grafici.push(new Chart(canvas.peso, { type: 'line', data: { labels: etichette, datasets: [{ label: 'Peso (kg)', data: pesi.map(p => p.peso), borderColor: COLORE.peso, backgroundColor: COLORE.peso, spanGaps: true, pointRadius: 4, tension: 0 }] }, options: optPeso }));
}

export function renderStatistiche(contenitore) {
  for (const g of grafici) g.destroy();   // i grafici della visita precedente non servono più
  grafici = [];
  const finoA = oggi();
  const obiettivi = obiettiviGiornalieri(stato.dati.profilo);
  const serie = serieGiornaliera({ diario: stato.dati.diario, trova: stato.catalogo.trova, finoA, giorni: intervallo, proteineMin: obiettivi.proteine?.min ?? null });
  const pesi = seriePeso({ pesate: stato.dati.pesate, finoA, giorni: intervallo });
  const r = riepilogoSerie(serie);
  const mPeso = mediaPeso(pesi);
  const nPesate = pesi.filter(p => p.peso !== null).length;

  const scelta = n => h('button', { type: 'button', class: 'btn chip', 'aria-pressed': String(intervallo === n), onclick: () => { intervallo = n; renderStatistiche(contenitore); } }, `${n} giorni`);

  const canvas = {};
  const gP = schedaGrafico('Proteine al giorno', `Grafico a barre delle proteine degli ultimi ${intervallo} giorni. I dati sono anche nella tabella sotto.`);
  const gK = schedaGrafico('Calorie al giorno', `Grafico a barre delle calorie degli ultimi ${intervallo} giorni. I dati sono anche nella tabella sotto.`);
  const gW = schedaGrafico('Peso', `Grafico del peso degli ultimi ${intervallo} giorni. I dati sono anche nella tabella sotto.`);
  canvas.proteine = gP.canvas; canvas.kcal = gK.canvas; canvas.peso = gW.canvas;
  const messaggioGrafici = h('p', { class: 'avviso-stato nascosto' }, 'I grafici non sono disponibili: Chart.js non si è caricato (probabilmente sei offline e non è ancora stato salvato). I numeri e la tabella qui sotto restano validi.');

  // ---- modulo per registrare il peso
  const campoPeso = campoModulo({ etichetta: 'Peso (kg)', tipo: 'numero', placeholder: 'es. 70,5' });
  const campoData = h('input', { id: 'data-peso', type: 'date', value: finoA, max: finoA, required: true });
  const errData = h('p', { class: 'errore', role: 'alert' });
  const moduloPeso = h('form', { novalidate: true, onsubmit: e => {
    e.preventDefault();
    const peso = leggiNumero(campoPeso.input.value);
    errData.textContent = '';
    campoPeso.errore(null);
    if (!dataValida(campoData.value)) { errData.textContent = 'Scegli una data valida.'; campoData.focus(); return; }
    if (!(peso >= LIMITI_PROFILO.peso.min && peso <= LIMITI_PROFILO.peso.max)) {
      campoPeso.errore(`Inserisci un peso tra ${LIMITI_PROFILO.peso.min} e ${LIMITI_PROFILO.peso.max} kg.`); campoPeso.input.focus(); return;
    }
    modifica(d => { d.pesate = conPesata(d.pesate, campoData.value, peso); });
    toast(`Peso del ${dataLunga(campoData.value)} salvato.`);
  } },
  h('div', { class: 'coppia' }, campoPeso.riga, h('div', { class: 'campo' }, h('label', { for: 'data-peso' }, 'Giorno'), campoData, errData)),
  h('div', { class: 'azioni' }, h('button', { type: 'submit', class: 'btn btn-primario' }, 'Salva peso')));

  const ultime = [...stato.dati.pesate].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5);

  mostra(contenitore,
    h('h2', { style: { margin: '6px 0 4px' } }, 'Statistiche'),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Periodo' }, scelta(7), scelta(30)),
    h('section', { class: 'card', 'aria-labelledby': 'tit-riepilogo-stat' },
      h('h3', { id: 'tit-riepilogo-stat' }, `Riepilogo degli ultimi ${intervallo} giorni`),
      h('p', {}, `Giorni con dati: ${r.giorniConDati} su ${r.giorniTotali}. Giorni senza dati: ${r.giorniSenzaDati}.`),
      r.giorniConDati === 0
        ? h('p', { class: 'piccolo' }, 'Nessuna voce in questo periodo: appena registri qualcosa nel diario comparirà qui.')
        : [
          h('p', {}, h('strong', {}, 'Proteine, media: '), grammi1(r.mediaProteine), ' al giorno'),
          h('p', {}, h('strong', {}, 'Calorie, media: '), kcal0(r.mediaKcal), ' al giorno'),
          obiettivi.proteine
            ? h('p', {}, h('strong', {}, 'Giorni in cui hai raggiunto il minimo proteico: '), `${r.giorniObiettivo} su ${r.giorniConDati} con dati`, h('span', { class: 'piccolo' }, ` (minimo ${numero0(obiettivi.proteine.min)} g)`))
            : h('p', { class: 'piccolo' }, 'Inserisci il peso nel Profilo per vedere in quanti giorni hai raggiunto il minimo proteico.'),
        ],
      h('p', { class: 'piccolo' }, 'Le medie contano solo i giorni con almeno una voce: un giorno senza dati non vale zero.'),
      mPeso !== null && h('p', {}, h('strong', {}, 'Peso, media: '), `${numero1(mPeso)} kg`, h('span', { class: 'piccolo' }, ` (${nPesate} ${nPesate === 1 ? 'pesata' : 'pesate'})`))),
    messaggioGrafici, gP.el, gK.el, gW.el,
    tabella(serie, pesi),
    h('section', { class: 'card', 'aria-labelledby': 'tit-peso' },
      h('h3', { id: 'tit-peso' }, 'Registra il peso'),
      h('p', { class: 'piccolo' }, 'Una sola pesata per giorno: se ne salvi un\'altra nello stesso giorno sostituisce la precedente. Il peso del Profilo, che serve a calcolare l\'obiettivo proteico, si cambia solo da lì.'),
      moduloPeso,
      ultime.length > 0 && h('ul', { class: 'voci' }, ultime.map(p => h('li', { class: 'riga-semplice' },
        h('span', {}, `${dataLunga(p.data)}: ${numero1(p.peso)} kg`),
        h('button', { type: 'button', class: 'btn btn-testo', 'aria-label': `Elimina la pesata del ${dataLunga(p.data)}`,
          onclick: () => { modifica(d => { d.pesate = d.pesate.filter(x => x.data !== p.data); }); toast('Pesata eliminata.'); } }, 'Elimina'))))));

  caricaChart().then(Chart => {
    if (!canvas.proteine.isConnected) return;   // nel frattempo l'utente ha cambiato schermata o periodo
    if (!Chart) { messaggioGrafici.classList.remove('nascosto'); for (const g of [gP, gK, gW]) g.el.classList.add('nascosto'); return; }
    disegnaGrafici(Chart, serie, pesi, obiettivi, canvas);
  });
}
