// =====================================================================
// formato.js — numeri e date "all'italiana" SOLO per la visualizzazione.
//
// Regola 1 della specifica: si arrotonda soltanto qui, quando si mostra un
// numero. I calcoli (macro.js ecc.) lavorano sempre coi valori non arrotondati,
// altrimenti gli errori si sommano (es. 10 voci arrotondate dànno un totale
// sbagliato).
// =====================================================================
import { daISO } from './date.js';

// useGrouping:'always' serve perché in italiano il separatore delle migliaia
// NON compare nei numeri a 4 cifre ("1234,5"); noi vogliamo sempre "1.234,5".
function formatter(min, max) {
  return new Intl.NumberFormat('it-IT', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: 'always' });
}
const F0 = formatter(0, 0);
const F1 = formatter(1, 1);

/** 1234.5 → "1.234,5" */
export const numero1 = x => F1.format(x);
/** 1234.4 → "1.234" */
export const numero0 = x => F0.format(x);

/** Grammi con 1 decimale: "1.234,5 g" (usato per proteine, carboidrati, grassi). */
export const grammi1 = x => `${F1.format(x)} g`;
/** Grammi interi (quantità pesate dall'utente, es. porzioni): "150 g"; mostra il decimale solo se c'è. */
export function grammiPesati(x) {
  return `${Number.isInteger(x) ? F0.format(x) : F1.format(x)} g`;
}
/** Calorie intere: "1.234 kcal". */
export const kcal0 = x => `${F0.format(x)} kcal`;

/**
 * Da testo scritto dall'utente a numero. Accetta "12,5", "1.234,5", "12.5", "150".
 * Restituisce NaN se non è un numero (il chiamante deve controllarlo).
 * Regola: se c'è la virgola, è lei il decimale e i punti sono migliaia.
 * Senza virgola, "1.234" è mille-duecento-trentaquattro solo se i punti separano gruppi di 3 cifre.
 */
export function leggiNumero(testo) {
  if (typeof testo !== 'string') return NaN;
  let t = testo.trim().replace(/\s/g, '');
  if (t === '') return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}

const DATA_LUNGA = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const DATA_BREVE = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' });
/** "2026-12-08" → "martedì 8 dicembre" */
export const dataLunga = iso => DATA_LUNGA.format(daISO(iso));
/** "2026-12-08" → "8 dic" */
export const dataBreve = iso => DATA_BREVE.format(daISO(iso));

/**
 * Nome dell'alimento CON lo stato, sempre insieme: "Petto di pollo, crudo".
 * Crudo e cotto sono alimenti diversi (100 g di pasta cruda ≠ 100 g di pasta cotta):
 * l'interfaccia non deve mai mostrare il nome senza lo stato.
 */
export const etichettaAlimento = a => `${a.nome}, ${a.stato}`;

/** Avviso breve da mostrare quando si inserisce una quantità. */
export const AVVISO_STATO = "Pesa l'alimento nello stato indicato (crudo = prima della cottura, cotto = dopo).";
