// =====================================================================
// macro.js — calcolo dei macronutrienti (funzioni pure, nessun arrotondamento).
//
// Regola 1:  macro di una voce = valore per 100 g × grammi / 100
//
// Un "alimento" ha kcal, proteine, carboidrati, grassi PER 100 g.
// Una "voce" (del diario o di un pasto) è { alimentoId, grammi }.
// =====================================================================

export const CAMPI_MACRO = ['kcal', 'proteine', 'carboidrati', 'grassi'];

/** Un oggetto macro tutto a zero (elemento neutro della somma). */
export const macroZero = () => ({ kcal: 0, proteine: 0, carboidrati: 0, grassi: 0 });

/** Macro di `grammi` grammi di `alimento`. NON arrotonda. */
export function macroVoce(alimento, grammi) {
  if (!Number.isFinite(grammi) || grammi < 0) {
    throw new RangeError(`Grammi non validi: ${grammi}`);
  }
  const r = {};
  for (const c of CAMPI_MACRO) r[c] = (alimento[c] * grammi) / 100;
  return r;
}

/** Somma una lista di oggetti macro. Lista vuota → tutto zero. */
export function sommaMacro(lista) {
  const tot = macroZero();
  for (const m of lista) for (const c of CAMPI_MACRO) tot[c] += m[c];
  return tot;
}

/**
 * Macro totali di un elenco di voci { alimentoId, grammi } (un pasto, un giorno...).
 * `trova(id)` restituisce l'alimento o undefined: lo passiamo come funzione così
 * questo file non deve sapere DOVE sono gli alimenti (database ufficiale? alimenti miei?).
 * Le voci con alimento sconosciuto non si contano, ma le restituiamo in `sconosciuti`
 * perché l'interfaccia possa dirlo all'utente invece di sbagliare in silenzio.
 */
export function macroVoci(voci, trova) {
  const parziali = [];
  const sconosciuti = [];
  for (const v of voci) {
    const a = trova(v.alimentoId);
    if (!a) { sconosciuti.push(v.alimentoId); continue; }
    parziali.push(macroVoce(a, v.grammi));
  }
  return { totali: sommaMacro(parziali), sconosciuti };
}

/** Voci del diario di un certo giorno. */
export const vociDelGiorno = (diario, data) => diario.filter(v => v.data === data);

/** Totali di un giorno intero. */
export function macroGiorno(diario, data, trova) {
  return macroVoci(vociDelGiorno(diario, data), trova);
}

/** Totali di un giorno divisi per pasto: { colazione: {...}, pranzo: {...} } (solo pasti con voci). */
export function macroPerPasto(diario, data, trova) {
  const perPasto = {};
  for (const v of vociDelGiorno(diario, data)) (perPasto[v.pasto] ??= []).push(v);
  const out = {};
  for (const [pasto, voci] of Object.entries(perPasto)) out[pasto] = macroVoci(voci, trova).totali;
  return out;
}

/**
 * Scala le quantità di un pasto salvato: fattore 2 = doppia porzione, 0,5 = metà.
 * Restituisce un NUOVO pasto (non modifica quello originale).
 * I grammi risultanti si arrotondano a 0,1 g: sono quantità "da pesare" che
 * l'utente vedrà e potrà correggere; i macro si calcoleranno poi da quei grammi.
 */
export function scalaPasto(pasto, fattore) {
  if (!Number.isFinite(fattore) || fattore <= 0) throw new RangeError(`Fattore non valido: ${fattore}`);
  return {
    ...pasto,
    voci: pasto.voci.map(v => ({ ...v, grammi: Math.round(v.grammi * fattore * 10) / 10 })),
  };
}
