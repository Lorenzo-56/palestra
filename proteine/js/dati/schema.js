// =====================================================================
// schema.js — forma dei dati salvati, migrazione tra versioni e validazione
// dell'import. Nessun accesso a localStorage o al DOM: sono funzioni pure.
//
// PERCHÉ "schemaVersion"?
// Tra un mese potresti voler cambiare il formato (es. aggiungere un campo).
// Se i dati salvati dicono in che versione sono, il codice sa come aggiornarli
// senza buttarli via. Ogni cambio di formato = una nuova funzione in MIGRAZIONI.
// =====================================================================
import { dataValida } from '../calcoli/date.js';
import { ATTIVITA } from '../calcoli/obiettivi.js';
import { STATI, kcalAttese, TOLLERANZA_KCAL } from '../calcoli/coerenza.js';
import { linkSicuro } from '../calcoli/alimenti.js';

export const SCHEMA_VERSION = 1;
export const PASTI = ['colazione', 'pranzo', 'cena', 'spuntino'];
export const SESSI = ['maschio', 'femmina'];
export const ETICHETTE_PASTI = { colazione: 'Colazione', pranzo: 'Pranzo', cena: 'Cena', spuntino: 'Spuntino' };

/** Limiti accettati per il profilo: li usano sia la validazione dell'import sia il modulo del profilo. */
export const LIMITI_PROFILO = {
  peso: { min: 20, max: 400, unita: 'kg', etichetta: 'Peso' },
  altezza: { min: 100, max: 250, unita: 'cm', etichetta: 'Altezza' },
  eta: { min: 10, max: 110, unita: 'anni', etichetta: 'Età' },
};

/** Dati di un'installazione nuova. Tutto ciò che non si sa è null: mai numeri inventati. */
export function datiVuoti() {
  return {
    schemaVersion: SCHEMA_VERSION,
    profilo: {
      peso: null, altezza: null, eta: null, sesso: null, attivita: null,
      obiettivi: { gPerKgMin: 1.4, gPerKgMax: 2.0, proteineMin: null, proteineMax: null, kcal: null, carboidrati: null, grassi: null },
    },
    preferiti: [],        // id alimenti
    diario: [],           // { id, data, pasto, alimentoId, grammi }
    pastiSalvati: [],     // { id, nome, voci: [{ alimentoId, grammi }] }
    alimentiMiei: [],     // come gli alimenti ufficiali, ma con id "mio-..." e verificato: false
    pesate: [],           // { data, peso }
    piano: [],            // { data, pastoId, fattore }
    spesa: { spuntati: [] }, // id alimenti già spuntati nella lista
  };
}

// ---------------------------------------------------------------------
// MIGRAZIONI. La chiave è la versione di PARTENZA: MIGRAZIONI[0] porta 0 → 1.
// Ogni funzione riceve i dati vecchi e restituisce quelli nuovi
// (non occorre toccare schemaVersion: lo fa migra()).
// ---------------------------------------------------------------------
export const MIGRAZIONI = {
  // 0 → 1: dati senza versione (o incompleti). Riempiamo ciò che manca con i valori
  // predefiniti, mantenendo quello che c'è. Il profilo si unisce un livello più in giù
  // (e anche "obiettivi") perché è un oggetto dentro un oggetto.
  0(d) {
    const base = datiVuoti();
    return {
      ...base, ...d,
      profilo: { ...base.profilo, ...(d.profilo ?? {}), obiettivi: { ...base.profilo.obiettivi, ...(d.profilo?.obiettivi ?? {}) } },
      spesa: { ...base.spesa, ...(d.spesa ?? {}) },
    };
  },
};

/**
 * Porta `dati` all'ultima versione applicando le migrazioni in sequenza.
 * Non modifica l'oggetto in ingresso (lavora su una copia).
 * I parametri `migrazioni` e `versioneFinale` si possono sostituire: serve ai test.
 * @returns {{ok: true, dati: object} | {ok: false, errore: string}}
 */
export function migra(dati, migrazioni = MIGRAZIONI, versioneFinale = SCHEMA_VERSION) {
  if (dati === null || typeof dati !== 'object' || Array.isArray(dati)) {
    return { ok: false, errore: 'I dati non sono un oggetto.' };
  }
  let versione = dati.schemaVersion ?? 0;
  if (!Number.isInteger(versione) || versione < 0) {
    return { ok: false, errore: `schemaVersion non valido: ${JSON.stringify(dati.schemaVersion)}.` };
  }
  if (versione > versioneFinale) {
    return { ok: false, errore: `Questi dati sono della versione ${versione}, più recente di quella che questa app capisce (${versioneFinale}). Aggiorna l'app prima di importarli.` };
  }
  let corrente = structuredClone(dati);
  while (versione < versioneFinale) {
    const passo = migrazioni[versione];
    if (typeof passo !== 'function') return { ok: false, errore: `Manca la migrazione dalla versione ${versione}.` };
    corrente = passo(corrente);
    versione += 1;
    corrente.schemaVersion = versione;
  }
  return { ok: true, dati: corrente };
}

// ---------------------------------------------------------------------
// VALIDAZIONE (per l'import). Raccoglie TUTTI gli errori con il loro percorso
// ("diario[3].grammi: ...") per dire all'utente cosa non va, invece di fermarsi al primo.
// ---------------------------------------------------------------------
const eNum = x => typeof x === 'number' && Number.isFinite(x);
const eTesto = x => typeof x === 'string' && x.trim() !== '';
const eNumONull = x => x === null || eNum(x);

/**
 * @param {object} d  dati già migrati
 * @param {{idUfficiali?: Iterable<string>}} [opzioni]  per segnalare (come avviso) voci che puntano ad alimenti sconosciuti
 * @returns {{errori: string[], avvisi: string[]}}
 */
export function validaDati(d, { idUfficiali = [] } = {}) {
  const errori = [];
  const avvisi = [];
  const err = (percorso, msg) => errori.push(`${percorso}: ${msg}`);

  // --- profilo
  const p = d.profilo;
  if (!p || typeof p !== 'object') err('profilo', 'manca o non è un oggetto');
  else {
    const intervallo = (nome, v, min, max) => { if (!(v === null || (eNum(v) && v >= min && v <= max))) err(`profilo.${nome}`, `deve essere vuoto oppure un numero tra ${min} e ${max}`); };
    for (const [k, l] of Object.entries(LIMITI_PROFILO)) intervallo(k, p[k], l.min, l.max);
    if (!(p.sesso === null || SESSI.includes(p.sesso))) err('profilo.sesso', `deve essere vuoto o uno tra: ${SESSI.join(', ')}`);
    if (!(p.attivita === null || p.attivita in ATTIVITA)) err('profilo.attivita', `deve essere vuoto o uno tra: ${Object.keys(ATTIVITA).join(', ')}`);
    const o = p.obiettivi;
    if (!o || typeof o !== 'object') err('profilo.obiettivi', 'manca o non è un oggetto');
    else {
      for (const k of ['gPerKgMin', 'gPerKgMax']) if (!(eNum(o[k]) && o[k] > 0 && o[k] <= 6)) err(`profilo.obiettivi.${k}`, 'deve essere un numero maggiore di 0 (e al massimo 6)');
      if (eNum(o.gPerKgMin) && eNum(o.gPerKgMax) && o.gPerKgMin > o.gPerKgMax) err('profilo.obiettivi', 'gPerKgMin non può superare gPerKgMax');
      for (const k of ['proteineMin', 'proteineMax', 'kcal', 'carboidrati', 'grassi']) {
        if (!(o[k] === null || (eNum(o[k]) && o[k] > 0 && o[k] <= 20000))) err(`profilo.obiettivi.${k}`, 'deve essere vuoto oppure un numero maggiore di 0');
      }
      if (eNum(o.proteineMin) && eNum(o.proteineMax) && o.proteineMin > o.proteineMax) err('profilo.obiettivi', 'proteineMin non può superare proteineMax');
    }
  }

  // --- elenchi: ognuno deve essere un array
  const elenco = (nome, controllaElemento) => {
    const lista = d[nome];
    if (!Array.isArray(lista)) { err(nome, 'deve essere un elenco'); return []; }
    lista.forEach((el, i) => {
      if (el === null || typeof el !== 'object') err(`${nome}[${i}]`, 'deve essere un oggetto');
      else controllaElemento(el, `${nome}[${i}]`);
    });
    return lista;
  };

  if (!Array.isArray(d.preferiti) || !d.preferiti.every(eTesto)) err('preferiti', 'deve essere un elenco di id (testi)');

  const idMiei = new Set();
  elenco('alimentiMiei', (a, q) => {
    if (!eTesto(a.id) || !a.id.startsWith('mio-')) err(`${q}.id`, 'deve essere un testo che inizia con "mio-"');
    else if (idMiei.has(a.id)) err(`${q}.id`, `id duplicato (${a.id})`);
    else idMiei.add(a.id);
    if (!eTesto(a.nome)) err(`${q}.nome`, 'manca il nome');
    if (!eTesto(a.categoria)) err(`${q}.categoria`, 'manca la categoria');
    if (!STATI.includes(a.stato)) err(`${q}.stato`, `deve essere uno tra: ${STATI.join(', ')}`);
    for (const k of ['kcal', 'proteine', 'carboidrati', 'grassi']) if (!(eNum(a[k]) && a[k] >= 0)) err(`${q}.${k}`, 'deve essere un numero maggiore o uguale a 0');
    if (['proteine', 'carboidrati', 'grassi'].every(k => eNum(a[k]) && a[k] >= 0)) {
      if (a.proteine + a.carboidrati + a.grassi > 100 + 1e-9) err(q, 'proteine + carboidrati + grassi superano 100 g');
      else if (eNum(a.kcal)) {
        const attese = kcalAttese(a);
        if (attese > 0 && Math.abs(a.kcal - attese) / attese > TOLLERANZA_KCAL) avvisi.push(`${q} (${a.nome}): le kcal non tornano con i macro (attese circa ${Math.round(attese)}).`);
      }
    }
    // Il link della fonte finisce in un <a href>: accettiamo solo http(s), mai "javascript:...".
    if (a.fonte != null) {
      if (typeof a.fonte !== 'object' || (a.fonte.testo != null && typeof a.fonte.testo !== 'string')) err(`${q}.fonte`, 'deve avere un testo');
      else if (a.fonte.link != null && !linkSicuro(a.fonte.link)) err(`${q}.fonte.link`, 'il link deve iniziare con http:// o https://');
    }
    if (a.porzione != null && !(eTesto(a.porzione.nome) && eNum(a.porzione.grammi) && a.porzione.grammi > 0)) err(`${q}.porzione`, 'deve avere nome e grammi maggiori di 0');
  });

  const id = new Set([...idUfficiali, ...idMiei]);
  const controllaGrammi = (v, q) => {
    if (!eTesto(v.alimentoId)) err(`${q}.alimentoId`, 'manca l\'alimento');
    else if (id.size > 0 && !id.has(v.alimentoId)) avvisi.push(`${q}: alimento sconosciuto (${v.alimentoId}).`);
    if (!(eNum(v.grammi) && v.grammi > 0 && v.grammi <= 10000)) err(`${q}.grammi`, 'deve essere un numero maggiore di 0 (e al massimo 10000)');
  };

  const idDiario = new Set();
  elenco('diario', (v, q) => {
    if (!eTesto(v.id)) err(`${q}.id`, 'manca l\'id'); else if (idDiario.has(v.id)) err(`${q}.id`, `id duplicato (${v.id})`); else idDiario.add(v.id);
    if (!dataValida(v.data)) err(`${q}.data`, `data non valida (${JSON.stringify(v.data)}), serve AAAA-MM-GG`);
    if (!PASTI.includes(v.pasto)) err(`${q}.pasto`, `deve essere uno tra: ${PASTI.join(', ')}`);
    controllaGrammi(v, q);
  });

  const idPasti = new Set();
  elenco('pastiSalvati', (ps, q) => {
    if (!eTesto(ps.id)) err(`${q}.id`, 'manca l\'id'); else if (idPasti.has(ps.id)) err(`${q}.id`, `id duplicato (${ps.id})`); else idPasti.add(ps.id);
    if (!eTesto(ps.nome)) err(`${q}.nome`, 'manca il nome');
    if (!Array.isArray(ps.voci) || ps.voci.length === 0) err(`${q}.voci`, 'deve essere un elenco con almeno una voce');
    else ps.voci.forEach((v, j) => { if (v === null || typeof v !== 'object') err(`${q}.voci[${j}]`, 'deve essere un oggetto'); else controllaGrammi(v, `${q}.voci[${j}]`); });
  });

  const dateViste = new Set();
  elenco('pesate', (w, q) => {
    if (!dataValida(w.data)) err(`${q}.data`, `data non valida (${JSON.stringify(w.data)})`);
    else if (dateViste.has(w.data)) err(`${q}.data`, `due pesate nello stesso giorno (${w.data})`); else dateViste.add(w.data);
    if (!(eNum(w.peso) && w.peso >= 20 && w.peso <= 400)) err(`${q}.peso`, 'deve essere un numero tra 20 e 400');
  });

  elenco('piano', (v, q) => {
    if (!dataValida(v.data)) err(`${q}.data`, `data non valida (${JSON.stringify(v.data)})`);
    if (!eTesto(v.pastoId)) err(`${q}.pastoId`, 'manca il pasto');
    else if (!idPasti.has(v.pastoId)) avvisi.push(`${q}: il pasto salvato ${v.pastoId} non esiste.`);
    if (!(eNum(v.fattore) && v.fattore > 0 && v.fattore <= 20)) err(`${q}.fattore`, 'deve essere un numero maggiore di 0 (e al massimo 20)');
  });

  if (!d.spesa || !Array.isArray(d.spesa.spuntati) || !d.spesa.spuntati.every(eTesto)) err('spesa.spuntati', 'deve essere un elenco di id (testi)');

  return { errori, avvisi };
}

const MAX_ERRORI_MOSTRATI = 8;

/**
 * Legge il testo di un file JSON scelto dall'utente. NON tocca nessun dato salvato:
 * restituisce o i dati pronti da salvare, o l'elenco degli errori. Sta al chiamante
 * sostituire i dati esistenti SOLO se `ok` è true.
 * @returns {{ok: true, dati: object, avvisi: string[]} | {ok: false, errori: string[]}}
 */
export function importaJSON(testo, opzioni = {}) {
  let grezzo;
  try { grezzo = JSON.parse(testo); }
  catch { return { ok: false, errori: ['Il file non è un JSON valido (non riesco a leggerlo).'] }; }

  if (grezzo === null || typeof grezzo !== 'object' || Array.isArray(grezzo)) {
    return { ok: false, errori: ['Il file non contiene i dati di questa app (era atteso un oggetto JSON).'] };
  }
  // Un export di questa app ha SEMPRE schemaVersion. Senza, potrebbe essere un file qualunque
  // (per esempio l'export dell'app allenamenti): non lo riempiamo di valori predefiniti fingendo che vada bene.
  if (!('schemaVersion' in grezzo)) {
    return { ok: false, errori: ['Il file non sembra un export di questa app: manca "schemaVersion".'] };
  }
  const m = migra(grezzo);
  if (!m.ok) return { ok: false, errori: [m.errore] };

  const { errori, avvisi } = validaDati(m.dati, opzioni);
  if (errori.length) {
    const mostrati = errori.slice(0, MAX_ERRORI_MOSTRATI);
    if (errori.length > MAX_ERRORI_MOSTRATI) mostrati.push(`… e altri ${errori.length - MAX_ERRORI_MOSTRATI} errori.`);
    return { ok: false, errori: mostrati };
  }
  return { ok: true, dati: m.dati, avvisi };
}

/**
 * Il testo del file di backup: gli stessi dati salvati nel browser, scritti in modo leggibile.
 * Contiene schemaVersion, quindi importaJSON() lo riconosce e, se un giorno il formato cambia, lo migra.
 */
export const esportaJSON = dati => JSON.stringify(dati, null, 2);
