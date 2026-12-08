// =====================================================================
// suggerimenti.js — "cosa mangiare per colmare le proteine mancanti".
//
// REGOLA DETERMINISTICA (stesso input → stessi suggerimenti, nessun caso):
//  1. Se mancano meno di 5 g di proteine → nessun suggerimento.
//  2. Candidati: alimenti con almeno 10 g di proteine per 100 g, esclusi
//     condimenti e dolci (non ha senso "mangia 30 g di burro per le proteine").
//  3. Per ogni candidato: grammi = proteine mancanti / proteine per g, arrotondati a 5 g.
//     Per restare realistici la quantità sta tra ¼ e 1,5 volte la porzione tipica
//     dell'alimento. Se servirebbe di più (es. 700 g di tonno) si propone il
//     massimo realistico e si segna `copre: false` ("copre solo una parte").
//  4. Ordine: prima i preferiti, poi quelli mangiati di recente (il più recente
//     per primo), poi gli altri. Dentro ogni gruppo vengono prima gli alimenti che
//     coprono TUTTO il fabbisogno con una porzione realistica (tra questi, quelli la
//     cui quantità è più vicina alla porzione tipica); poi quelli che coprono solo
//     in parte (tra questi, quelli che portano PIÙ proteine); infine l'id
//     (ordine alfabetico: serve a rendere il risultato sempre uguale).
//     (Ordinare solo per densità proteica premierebbe i concentrati, es. 20 g di
//     isolato di soia che coprono poco: l'abbiamo provato e dava suggerimenti strani.)
//  5. Al massimo un suggerimento per categoria (così non ricevi tre formaggi).
// =====================================================================

import { aggiungiGiorni } from './date.js';

export const SOGLIA_MANCANTI_G = 5;
export const DENSITA_MIN_G_100G = 10;
export const CATEGORIE_ESCLUSE = ['Condimenti', 'Dolci e snack'];
export const PASSO_G = 5;
const MAX_PORZIONI = 1.5;
const MIN_PORZIONI = 0.25;

const arrotonda5 = g => Math.round(g / PASSO_G) * PASSO_G;
// Il LIMITE massimo va arrotondato per difetto: arrotondando al più vicino, 1,5 × 85 g = 127,5 g diventerebbe 130 g e supererebbe il limite.
const difetto5 = g => Math.floor(g / PASSO_G) * PASSO_G;

/**
 * Id degli alimenti mangiati negli ultimi `giorni` giorni (oggi compreso),
 * dal più recente al meno recente, senza doppioni.
 * Le date sono testi "AAAA-MM-GG": confrontarli con < > funziona perché
 * l'ordine alfabetico coincide con l'ordine cronologico.
 */
export function alimentiRecenti(diario, oggi, giorni = 14) {
  return ordinaRecenti(diario, aggiungiGiorni(oggi, -(giorni - 1)), oggi);
}

function ordinaRecenti(diario, limite, oggi) {
  const ultimaVolta = new Map();
  for (const v of diario) {
    if (v.data < limite || v.data > oggi) continue;
    if (!ultimaVolta.has(v.alimentoId) || ultimaVolta.get(v.alimentoId) < v.data) ultimaVolta.set(v.alimentoId, v.data);
  }
  return [...ultimaVolta.entries()]
    .sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : a[0].localeCompare(b[0])))
    .map(([id]) => id);
}

/**
 * Suggerimenti per colmare `mancanti` g di proteine.
 * @param {object} p
 * @param {number} p.mancanti   grammi di proteine che mancano
 * @param {object[]} p.alimenti database (ufficiale + miei)
 * @param {string[]} [p.preferiti]  id dei preferiti
 * @param {string[]} [p.recenti]    id mangiati di recente, dal più recente
 * @param {number} [p.max=3]
 * @returns {{alimento: object, grammi: number, proteine: number, copre: boolean, motivo: string}[]}
 */
export function suggerisci({ mancanti, alimenti, preferiti = [], recenti = [], max = 3 }) {
  if (!Number.isFinite(mancanti) || mancanti < SOGLIA_MANCANTI_G) return [];

  const preferitiSet = new Set(preferiti);
  const posRecente = new Map(recenti.map((id, i) => [id, i]));

  const candidati = [];
  for (const a of alimenti) {
    if (a.proteine < DENSITA_MIN_G_100G || CATEGORIE_ESCLUSE.includes(a.categoria)) continue;
    const porzione = a.porzione?.grammi;
    if (!(porzione > 0)) continue; // senza porzione tipica non sappiamo cos'è "realistico"

    const minG = Math.max(PASSO_G, arrotonda5(porzione * MIN_PORZIONI));
    const maxG = Math.max(minG, difetto5(porzione * MAX_PORZIONI));
    const servono = (mancanti * 100) / a.proteine; // grammi che coprirebbero tutto
    const copre = servono <= maxG;
    const grammi = Math.min(maxG, Math.max(minG, arrotonda5(servono)));

    const tier = preferitiSet.has(a.id) ? 0 : posRecente.has(a.id) ? 1 : 2;
    candidati.push({
      alimento: a, grammi, copre, tier,
      proteine: (a.proteine * grammi) / 100,
      motivo: tier === 0 ? 'preferito' : tier === 1 ? 'recente' : 'database',
      pos: posRecente.get(a.id) ?? Number.MAX_SAFE_INTEGER, // niente Infinity: Infinity - Infinity = NaN
    });
  }

  candidati.sort((x, y) =>
    x.tier - y.tier ||
    x.pos - y.pos ||
    Number(y.copre) - Number(x.copre) ||
    (x.copre
      ? Math.abs(x.grammi - x.alimento.porzione.grammi) - Math.abs(y.grammi - y.alimento.porzione.grammi)
      : y.proteine - x.proteine) ||
    y.alimento.proteine - x.alimento.proteine ||
    x.alimento.id.localeCompare(y.alimento.id));

  const out = [];
  const categorieUsate = new Set();
  for (const c of candidati) {
    if (categorieUsate.has(c.alimento.categoria)) continue;
    categorieUsate.add(c.alimento.categoria);
    const { tier, pos, ...pulito } = c;
    out.push(pulito);
    if (out.length === max) break;
  }
  return out;
}
