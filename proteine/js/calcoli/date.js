// =====================================================================
// date.js — date come testo "AAAA-MM-GG" (esempio "2026-12-08").
//
// Perché testo e non oggetti Date? Il testo ISO si salva così com'è in
// localStorage/JSON, si confronta con < e > e non ha ore né fusi orari.
//
// TRAPPOLA CLASSICA: new Date().toISOString() dà la data in UTC. Alle 00:30
// italiane è ancora "ieri" in UTC, e il diario finirebbe nel giorno sbagliato.
// Per questo qui leggiamo sempre giorno/mese/anno LOCALI.
// =====================================================================

const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Da Date a "AAAA-MM-GG" usando il fuso orario locale. */
export function aISO(data) {
  const a = String(data.getFullYear()).padStart(4, '0');
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const g = String(data.getDate()).padStart(2, '0');
  return `${a}-${m}-${g}`;
}

/** true solo per date che esistono davvero: "2026-02-30" NON è valida. */
export function dataValida(testo) {
  if (typeof testo !== 'string') return false;
  const m = RE_ISO.exec(testo);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // Se il giorno non esiste JavaScript "scorre" al mese dopo: rifacendo il giro lo scopriamo.
  return aISO(d) === testo;
}

/** Da "AAAA-MM-GG" a Date (mezzanotte locale). Lancia errore se la data non è valida. */
export function daISO(testo) {
  if (!dataValida(testo)) throw new RangeError(`Data non valida: ${testo}`);
  const m = RE_ISO.exec(testo);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Somma (o sottrae, se n è negativo) n giorni. Costruire la data coi suoi pezzi evita i guai dell'ora legale. */
export function aggiungiGiorni(testo, n) {
  const d = daISO(testo);
  return aISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

/** Gli ultimi `n` giorni che finiscono in `finoA` (compreso), dal più vecchio al più recente. */
export function ultimiGiorni(finoA, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(aggiungiGiorni(finoA, -i));
  return out;
}

/** I prossimi `n` giorni a partire da `da` (compreso). */
export function prossimiGiorni(da, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(aggiungiGiorni(da, i));
  return out;
}
