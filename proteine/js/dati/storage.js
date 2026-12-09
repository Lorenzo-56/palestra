// =====================================================================
// storage.js — legge e scrive i dati in localStorage.
//
// localStorage salva solo TESTO: per questo usiamo JSON.stringify / JSON.parse.
// Le funzioni ricevono l'archivio come parametro (di default localStorage)
// così nei test possiamo usarne uno finto in memoria.
//
// Tre cose possono andare storte e le gestiamo tutte:
//  1) localStorage non disponibile (navigazione privata, blocco dei cookie);
//  2) dati salvati rovinati o di un formato che non capiamo;
//  3) memoria piena al momento di salvare.
// In nessun caso cancelliamo in silenzio i dati vecchi.
// =====================================================================
import { datiVuoti, migra, validaDati } from './schema.js';

export const CHIAVE = 'proteine-v1';              // il formato è dentro i dati (schemaVersion), non nel nome
export const CHIAVE_COPIA = 'proteine-v1-copia-di-sicurezza';

function archivioPredefinito() {
  try { return globalThis.localStorage ?? null; } catch { return null; } // alcuni browser lanciano un errore già solo a nominarlo
}

/**
 * @returns {{dati: object, avviso: string|null, persistente: boolean}}
 *  persistente=false: i dati non verranno ricordati alla chiusura (localStorage non disponibile).
 */
export function caricaDati(archivio = archivioPredefinito()) {
  if (!archivio) {
    return { dati: datiVuoti(), avviso: 'Il browser non permette di salvare i dati su questo dispositivo: quello che inserisci andrà perso alla chiusura.', persistente: false };
  }
  let testo;
  try { testo = archivio.getItem(CHIAVE); }
  catch { return { dati: datiVuoti(), avviso: 'Non riesco a leggere i dati salvati.', persistente: false }; }
  if (testo === null || testo === undefined) return { dati: datiVuoti(), avviso: null, persistente: true };

  const problema = motivo => {
    // Mettiamo da parte il testo originale prima di ripartire da zero: nulla va perso.
    try { archivio.setItem(CHIAVE_COPIA, testo); } catch { /* memoria piena: pazienza */ }
    return { dati: datiVuoti(), avviso: `I dati salvati non erano leggibili (${motivo}). Ne ho conservato una copia di sicurezza e riparto da un diario vuoto.`, persistente: true };
  };
  let grezzo;
  try { grezzo = JSON.parse(testo); } catch { return problema('file rovinato'); }
  const m = migra(grezzo);
  if (!m.ok) return problema(m.errore);
  const { errori } = validaDati(m.dati);
  if (errori.length) return problema(errori[0]);
  return { dati: m.dati, avviso: null, persistente: true };
}

/** @returns {{ok: true} | {ok: false, errore: string}} */
export function salvaDati(dati, archivio = archivioPredefinito()) {
  if (!archivio) return { ok: false, errore: 'Salvataggio non disponibile in questo browser.' };
  try { archivio.setItem(CHIAVE, JSON.stringify(dati)); return { ok: true }; }
  catch { return { ok: false, errore: 'Non sono riuscito a salvare (memoria del browser piena?). Esporta i dati per non perderli.' }; }
}

/** Un id univoco per le nuove voci. crypto.randomUUID esiste solo su pagine "sicure" (https/localhost): ripieghiamo su un id casuale. */
export function nuovoId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Cancella TUTTO ciò che l'app ha salvato, copia di sicurezza compresa. Il database ufficiale (un file dell'app) non c'entra. */
export function cancellaTutto(archivio = archivioPredefinito()) {
  if (!archivio) return { ok: false, errore: 'Archivio non disponibile.' };
  try { archivio.removeItem(CHIAVE); archivio.removeItem(CHIAVE_COPIA); return { ok: true }; }
  catch { return { ok: false, errore: 'Non sono riuscito a cancellare i dati.' }; }
}
