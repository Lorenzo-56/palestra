// pasti.js — piccole regole sui pasti della giornata (funzioni pure).

/** Pasto da proporre in base all'ora (0-23): serve solo a precompilare il campo, l'utente può cambiarlo. */
export function pastoSuggerito(ora) {
  if (ora < 11) return 'colazione';
  if (ora < 15) return 'pranzo';
  if (ora < 18) return 'spuntino';
  return 'cena';
}
