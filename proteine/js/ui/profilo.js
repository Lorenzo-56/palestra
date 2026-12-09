// =====================================================================
// profilo.js — peso, altezza, età, sesso, attività e obiettivi modificabili.
//
// I numeri si scrivono "all'italiana" (70,5): li leggiamo con leggiNumero().
// Un campo lasciato vuoto vale null = "non lo so / usa il valore automatico".
// =====================================================================
import { h, toast, mostra } from './dom.js';
import { stato, modifica } from './stato.js';
import { obiettiviGiornalieri, ATTIVITA, FONTI, G_PER_KG_PREDEFINITI } from '../calcoli/obiettivi.js';
import { leggiNumero, kcal0, grammiPesati, numero1 } from '../calcoli/formato.js';
import { LIMITI_PROFILO, SESSI } from '../dati/schema.js';

const testoNumero = x => (x === null || x === undefined ? '' : String(x).replace('.', ','));
const num = x => grammiPesati(x).replace(' g', '');

/** Riepilogo di ciò che l'app ha calcolato dal profilo salvato. */
function riepilogo() {
  const o = obiettiviGiornalieri(stato.dati.profilo);
  const righe = [];
  if (o.proteine) {
    righe.push(h('p', {}, h('strong', {}, 'Proteine: '), `${num(o.proteine.min)}–${num(o.proteine.max)} g al giorno (valore centrale ${num(o.proteine.centro)} g).`));
  } else {
    righe.push(h('p', {}, h('strong', {}, 'Proteine: '), 'inserisci il peso per vedere l\'intervallo.'));
  }
  if (o.calorie) {
    righe.push(h('p', {}, h('strong', {}, o.calorie.origine === 'stima' ? 'Calorie (stima di mantenimento): ' : 'Calorie (impostate da te): '), kcal0(o.calorie.kcal),
      o.calorie.origine === 'stima' ? '. È una stima, non un obiettivo: puoi sostituirla con un valore tuo qui sotto.' : '.'));
  } else if (o.minorenne) {
    righe.push(h('p', {}, h('strong', {}, 'Calorie: '), 'nessun obiettivo calcolato (meno di 18 anni). L\'app conta solo le calorie mangiate.'));
  } else {
    righe.push(h('p', {}, h('strong', {}, 'Calorie: '), 'compila peso, altezza, età, sesso e attività per vedere una stima.'));
  }
  return h('section', { class: 'card', 'aria-labelledby': 'tit-riepilogo' }, h('h2', { id: 'tit-riepilogo' }, 'Cosa risulta dal tuo profilo'), ...righe);
}

export function renderProfilo(contenitore) {
  const p = stato.dati.profilo;
  const o = p.obiettivi;
  const campi = {};     // nome → elemento <input> o <select>
  const errori = {};    // nome → elemento <p> dell'errore

  function campo({ nome, etichetta, valore, aiuto, tipo = 'numero', opzioni = null, testo = null }) {
    const idc = `c-${nome}`;
    errori[nome] = h('p', { class: 'errore', id: `e-${nome}`, role: 'alert' });
    campi[nome] = tipo === 'scelta'
      ? h('select', { id: idc, 'aria-describedby': `a-${nome} e-${nome}` }, opzioni.map(([v, t]) => h('option', { value: v, selected: v === (valore ?? '') }, t)))
      : h('input', { id: idc, type: 'text', inputmode: 'decimal', autocomplete: 'off', value: testo ?? testoNumero(valore), 'aria-describedby': `a-${nome} e-${nome}` });
    return h('div', { class: 'campo' }, h('label', { for: idc }, etichetta), campi[nome], aiuto && h('p', { class: 'aiuto', id: `a-${nome}` }, aiuto), errori[nome]);
  }

  /** Legge un campo numerico: vuoto → null; non valido → undefined (+ messaggio). */
  function leggi(nome, { min, max, etichetta, obbligatorio = false, unita = '' }) {
    const testo = campi[nome].value.trim();
    errori[nome].textContent = ''; campi[nome].removeAttribute('aria-invalid');
    if (testo === '') {
      if (!obbligatorio) return null;
    }
    const n = leggiNumero(testo);
    if (!(n >= min && n <= max)) {
      errori[nome].textContent = `${etichetta}: inserisci un numero tra ${num(min)} e ${num(max)}${unita ? ' ' + unita : ''}, oppure lascia il campo vuoto.`;
      campi[nome].setAttribute('aria-invalid', 'true');
      return undefined;
    }
    return n;
  }

  const modulo = h('form', { novalidate: true, onsubmit: e => {
    e.preventDefault();
    const nuovo = { ...p, obiettivi: { ...o } };
    let ok = true;
    for (const [k, l] of Object.entries(LIMITI_PROFILO)) {
      const v = leggi(k, { min: l.min, max: l.max, etichetta: l.etichetta, unita: l.unita });
      if (v === undefined) ok = false; else nuovo[k] = v;
    }
    nuovo.sesso = campi.sesso.value || null;
    nuovo.attivita = campi.attivita.value || null;
    const g = (nome, etichetta, max = 20000) => leggi(nome, { min: 0.1, max, etichetta });
    const gMin = leggi('gPerKgMin', { min: 0.1, max: 6, etichetta: 'g/kg minimo', obbligatorio: true });
    const gMax = leggi('gPerKgMax', { min: 0.1, max: 6, etichetta: 'g/kg massimo', obbligatorio: true });
    const pMin = g('proteineMin', 'Proteine minime (g)');
    const pMax = g('proteineMax', 'Proteine massime (g)');
    const kcal = g('kcal', 'Calorie');
    const carb = g('carboidrati', 'Carboidrati (g)');
    const gras = g('grassi', 'Grassi (g)');
    if ([gMin, gMax, pMin, pMax, kcal, carb, gras].includes(undefined)) ok = false;
    if (ok && gMin > gMax) { errori.gPerKgMin.textContent = 'Il minimo non può essere maggiore del massimo.'; campi.gPerKgMin.setAttribute('aria-invalid', 'true'); ok = false; }
    if (ok && (pMin === null) !== (pMax === null)) {
      const quale = pMin === null ? 'proteineMin' : 'proteineMax';
      errori[quale].textContent = 'Per fissare l\'intervallo in grammi servono sia il minimo sia il massimo (oppure lascia vuoti entrambi).';
      campi[quale].setAttribute('aria-invalid', 'true'); ok = false;
    }
    if (ok && pMin !== null && pMin > pMax) { errori.proteineMin.textContent = 'Il minimo non può essere maggiore del massimo.'; campi.proteineMin.setAttribute('aria-invalid', 'true'); ok = false; }
    if (!ok) {
      modulo.querySelector('[aria-invalid="true"]')?.focus();
      toast('Controlla i campi evidenziati.');
      return;
    }
    Object.assign(nuovo.obiettivi, { gPerKgMin: gMin, gPerKgMax: gMax, proteineMin: pMin, proteineMax: pMax, kcal, carboidrati: carb, grassi: gras });
    modifica(d => { d.profilo = nuovo; });
    toast('Profilo salvato.');
  } },
  h('div', { class: 'coppia' },
    campo({ nome: 'peso', etichetta: 'Peso (kg)', valore: p.peso }),
    campo({ nome: 'altezza', etichetta: 'Altezza (cm)', valore: p.altezza })),
  h('div', { class: 'coppia' },
    campo({ nome: 'eta', etichetta: 'Età (anni)', valore: p.eta }),
    campo({ nome: 'sesso', etichetta: 'Sesso', tipo: 'scelta', valore: p.sesso, opzioni: [['', '— scegli —'], ...SESSI.map(s => [s, s[0].toUpperCase() + s.slice(1)])] })),
  campo({ nome: 'attivita', etichetta: 'Livello di attività', tipo: 'scelta', valore: p.attivita,
    aiuto: 'Serve solo alla stima delle calorie (maggiorenni). Il sesso serve alla stessa formula.',
    opzioni: [['', '— scegli —'], ...Object.entries(ATTIVITA).map(([k, v]) => [k, v.etichetta])] }),

  h('h2', { style: { marginTop: '18px' } }, 'Obiettivo proteico'),
  h('div', { class: 'coppia' },
    campo({ nome: 'gPerKgMin', etichetta: 'g/kg minimo', valore: o.gPerKgMin, testo: numero1(o.gPerKgMin) }),
    campo({ nome: 'gPerKgMax', etichetta: 'g/kg massimo', valore: o.gPerKgMax, testo: numero1(o.gPerKgMax) })),
  h('p', { class: 'aiuto' }, `Predefinito ${numero1(G_PER_KG_PREDEFINITI.min)}–${numero1(G_PER_KG_PREDEFINITI.max)} g per kg di peso (ISSN). `,
    h('button', { type: 'button', class: 'btn btn-testo', onclick: () => { campi.gPerKgMin.value = numero1(G_PER_KG_PREDEFINITI.min); campi.gPerKgMax.value = numero1(G_PER_KG_PREDEFINITI.max); } }, 'Ripristina')),
  h('p', { class: 'piccolo' }, 'Se preferisci, fissa tu l\'intervallo direttamente in grammi: in quel caso i g/kg vengono ignorati.'),
  h('div', { class: 'coppia' },
    campo({ nome: 'proteineMin', etichetta: 'Proteine minime (g)', valore: o.proteineMin }),
    campo({ nome: 'proteineMax', etichetta: 'Proteine massime (g)', valore: o.proteineMax })),

  h('h2', { style: { marginTop: '18px' } }, 'Altri obiettivi (facoltativi)'),
  campo({ nome: 'kcal', etichetta: 'Calorie al giorno', valore: o.kcal,
    aiuto: 'Lascia vuoto per usare la stima di mantenimento (solo maggiorenni). Sotto i 18 anni non viene calcolato nessun obiettivo: puoi scriverne uno tu.' }),
  h('div', { class: 'coppia' },
    campo({ nome: 'carboidrati', etichetta: 'Carboidrati (g)', valore: o.carboidrati }),
    campo({ nome: 'grassi', etichetta: 'Grassi (g)', valore: o.grassi })),
  h('div', { class: 'azioni' }, h('button', { type: 'submit', class: 'btn btn-primario' }, 'Salva profilo')));

  mostra(contenitore,
    h('h2', { style: { margin: '6px 0 4px' } }, 'Profilo'),
    riepilogo(),
    h('section', { class: 'card' }, modulo),
    h('section', { class: 'card', 'aria-labelledby': 'tit-dati' },
      h('h2', { id: 'tit-dati' }, 'Dati e backup'),
      h('p', { class: 'piccolo' }, 'I dati restano su questo dispositivo. Qui puoi scaricarne un backup, ripristinarlo o cancellarli.'),
      h('a', { class: 'btn', href: '#/dati' }, 'Apri Dati e backup')),
    h('section', { class: 'card', 'aria-labelledby': 'tit-fonti' },
      h('h2', { id: 'tit-fonti' }, 'Fonti e limiti'),
      h('ul', { class: 'fonti' }, Object.values(FONTI).map(f => h('li', {}, f.testo, ' ', h('a', { href: f.link, target: '_blank', rel: 'noopener' }, 'Apri la fonte')))),
      h('p', { class: 'piccolo' }, 'I valori nutrizionali degli alimenti vengono dalle Tabelle di composizione degli alimenti del CREA (ogni alimento riporta il link alla sua scheda). Le cifre sono stime: usa quest\'app come strumento di monitoraggio.')));
}
