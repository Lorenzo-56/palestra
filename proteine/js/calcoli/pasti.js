// pasti.js — regole sui pasti (funzioni pure, senza DOM).
import { scalaPasto, macroVoci } from './macro.js';

/** Pasto da proporre in base all'ora (0-23): serve solo a precompilare il campo, l'utente può cambiarlo. */
export function pastoSuggerito(ora) {
  if (ora < 11) return 'colazione';
  if (ora < 15) return 'pranzo';
  if (ora < 18) return 'spuntino';
  return 'cena';
}

/**
 * Le voci del diario che nascono "aggiungendo un pasto salvato" in un certo giorno.
 * Le quantità sono scalate dal `fattore` (2 = doppia porzione). Ogni voce diventa una voce
 * normale del diario: dopo, si può modificare o eliminare come tutte le altre.
 * @param {{voci: {alimentoId: string, grammi: number}[]}} pastoSalvato
 * @param {{data: string, pasto: string, fattore?: number, nuovoId: () => string}} o
 */
export function vociDaPastoSalvato(pastoSalvato, { data, pasto, fattore = 1, nuovoId }) {
  return scalaPasto(pastoSalvato, fattore).voci.map(v => ({ id: nuovoId(), data, pasto, alimentoId: v.alimentoId, grammi: v.grammi }));
}

/** Totali di un pasto salvato (opzionalmente scalato). Come macroVoci: gli alimenti sconosciuti si segnalano, non si contano. */
export function totaliPasto(pastoSalvato, trova, fattore = 1) {
  return macroVoci(scalaPasto(pastoSalvato, fattore).voci, trova);
}

/**
 * Prepara un pasto salvato da nome e voci. Il nome è obbligatorio, le voci almeno una.
 * @returns {{ok: true, pasto: {nome: string, voci: object[]}} | {ok: false, errore: string}}
 */
export function validaPastoSalvato(nome, voci, nomiEsistenti = []) {
  const pulito = (nome ?? '').trim();
  if (!pulito) return { ok: false, campo: 'nome', errore: 'Scrivi un nome per il pasto.' };
  if (pulito.length > 60) return { ok: false, campo: 'nome', errore: 'Il nome è troppo lungo (al massimo 60 caratteri).' };
  if (nomiEsistenti.some(n => n.trim().toLowerCase() === pulito.toLowerCase())) return { ok: false, campo: 'nome', errore: 'Esiste già un pasto con questo nome.' };
  if (!Array.isArray(voci) || voci.length === 0) return { ok: false, campo: 'voci', errore: 'Aggiungi almeno un alimento.' };
  return { ok: true, pasto: { nome: pulito, voci: voci.map(v => ({ alimentoId: v.alimentoId, grammi: v.grammi })) } };
}
