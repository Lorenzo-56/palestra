// =====================================================================
// statistiche.js — serie e riepiloghi per i grafici (funzioni pure).
//
// PUNTO CHIAVE: un giorno senza nessuna voce nel diario è un giorno SENZA DATI,
// non un giorno da 0 g di proteine. Se lo contassimo come zero la media si
// abbasserebbe per colpa dei giorni in cui semplicemente non hai registrato.
// Per questo `proteine` e `kcal` valgono null nei giorni senza dati.
// =====================================================================
import { ultimiGiorni } from './date.js';
import { macroGiorno } from './macro.js';

/**
 * Una riga per ciascuno degli ultimi `giorni` giorni (dal più vecchio):
 * { data, haDati, kcal, proteine, carboidrati, grassi, obiettivoRaggiunto }
 * `obiettivoRaggiunto` = proteine ≥ minimo dell'intervallo; null se manca il dato o l'obiettivo.
 */
export function serieGiornaliera({ diario, trova, finoA, giorni, proteineMin = null }) {
  const conDati = new Set(diario.map(v => v.data));
  return ultimiGiorni(finoA, giorni).map(data => {
    if (!conDati.has(data)) {
      return { data, haDati: false, kcal: null, proteine: null, carboidrati: null, grassi: null, obiettivoRaggiunto: null };
    }
    const { totali } = macroGiorno(diario, data, trova);
    return {
      data, haDati: true, ...totali,
      obiettivoRaggiunto: proteineMin == null ? null : totali.proteine >= proteineMin,
    };
  });
}

const media = valori => (valori.length ? valori.reduce((s, x) => s + x, 0) / valori.length : null);

/** Riepilogo di una serie: medie SOLO sui giorni con dati. */
export function riepilogoSerie(serie) {
  const con = serie.filter(g => g.haDati);
  return {
    giorniTotali: serie.length,
    giorniConDati: con.length,
    giorniSenzaDati: serie.length - con.length,
    mediaProteine: media(con.map(g => g.proteine)),
    mediaKcal: media(con.map(g => g.kcal)),
    giorniObiettivo: con.filter(g => g.obiettivoRaggiunto === true).length,
  };
}

/** Serie del peso: una riga per giorno, `peso` null se quel giorno non ti sei pesato. Se ci sono più pesate nello stesso giorno vale l'ultima inserita. */
export function seriePeso({ pesate, finoA, giorni }) {
  const perData = new Map();
  for (const p of pesate) perData.set(p.data, p.peso);
  return ultimiGiorni(finoA, giorni).map(data => ({ data, peso: perData.get(data) ?? null }));
}

/** Media dei pesi presenti nella serie (null se nessuna pesata). */
export const mediaPeso = serie => media(serie.filter(r => r.peso !== null).map(r => r.peso));

/**
 * Aggiunge (o sostituisce) la pesata di un giorno. Restituisce una NUOVA lista ordinata per data:
 * una sola pesata per giorno (come richiede la validazione dell'import).
 * Il peso deve essere nei limiti del profilo (20–400 kg).
 */
export function conPesata(pesate, data, peso) {
  if (!(Number.isFinite(peso) && peso >= 20 && peso <= 400)) throw new RangeError(`Peso non valido: ${peso}`);
  return [...pesate.filter(p => p.data !== data), { data, peso }].sort((a, b) => a.data.localeCompare(b.data));
}
