// =====================================================================
// spesa.js — dal piano dei prossimi giorni alla lista della spesa (funzione pura).
//
// Il piano è una lista di { data, pastoId, fattore }: "il giorno X mangio il
// pasto salvato Y, in quantità × fattore". La lista della spesa somma i grammi
// dello stesso alimento in tutti i pasti pianificati nella finestra di giorni.
// =====================================================================
import { prossimiGiorni } from './date.js';

/**
 * @returns {{voci: {alimentoId: string, grammi: number}[], ignorati: string[]}}
 *  voci: un elemento per alimento, con i grammi sommati (NON arrotondati), in ordine di id.
 *  ignorati: id di pasti pianificati che non esistono più (l'interfaccia può avvisare).
 */
export function listaSpesa(piano, pastiSalvati, dataInizio, giorni = 7) {
  const finestra = new Set(prossimiGiorni(dataInizio, giorni));
  const pasti = new Map(pastiSalvati.map(p => [p.id, p]));
  const somme = new Map();
  const ignorati = [];
  for (const p of piano) {
    if (!finestra.has(p.data)) continue;
    const pasto = pasti.get(p.pastoId);
    if (!pasto) { ignorati.push(p.pastoId); continue; }
    const fattore = p.fattore ?? 1;
    for (const v of pasto.voci) {
      somme.set(v.alimentoId, (somme.get(v.alimentoId) ?? 0) + v.grammi * fattore);
    }
  }
  const voci = [...somme.entries()]
    .map(([alimentoId, grammi]) => ({ alimentoId, grammi }))
    .sort((a, b) => a.alimentoId.localeCompare(b.alimentoId));
  return { voci, ignorati: [...new Set(ignorati)] };
}
