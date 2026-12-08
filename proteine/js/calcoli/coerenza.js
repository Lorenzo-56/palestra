// =====================================================================
// coerenza.js — controllo di coerenza di un alimento (funzione PURA).
//
// "Pura" = dato lo stesso input restituisce sempre lo stesso output e non
// tocca niente fuori da sé (niente DOM, niente localStorage, niente rete).
// Per questo si testa facilmente con `node --test`.
//
// Perché serve? I valori nutrizionali sono numeri copiati da una fonte:
// un errore di battitura o una colonna sbagliata si nota subito perché i
// macro devono "tornare" con le calorie. Usiamo i fattori di Atwater:
//     1 g proteine = 4 kcal, 1 g carboidrati = 4 kcal, 1 g grassi = 9 kcal
// + 2 kcal per ogni g di fibra. Le Tabelle CREA calcolano le kcal contando
// anche l'energia della fibra (nelle verdure e nei legumi cotti la differenza
// supera il 10%): lo abbiamo misurato sui dati, vedi DA_VERIFICARE.md.
// I carboidrati delle tabelle sono "disponibili", cioè NON includono la fibra,
// quindi non la contiamo due volte.
// =====================================================================

export const TOLLERANZA_KCAL = 0.10; // 10%: le tabelle usano fattori un po' diversi (es. Southgate)
export const KCAL_PER_G_FIBRA = 2;
export const STATI = ['crudo', 'cotto', 'confezionato'];

/** Calorie "attese" dai macro per 100 g. La fibra è facoltativa (se manca vale 0). */
export function kcalAttese(a) {
  return 4 * a.proteine + 4 * a.carboidrati + 9 * a.grassi + KCAL_PER_G_FIBRA * (a.fibra ?? 0);
}

/**
 * Controlla un alimento. Restituisce { ok, errori, kcalAttese, scostamento }.
 * `scostamento` è la differenza relativa (0,05 = 5%) tra kcal dichiarate e attese.
 * Non lancia eccezioni: raccoglie TUTTI i problemi in `errori` (testi in italiano),
 * così il report può spiegare all'utente perché un alimento è stato scartato.
 */
export function controllaCoerenza(a) {
  const errori = [];
  const campi = ['kcal', 'proteine', 'carboidrati', 'grassi'];

  // 1) i numeri devono esistere ed essere >= 0 (NaN e null vanno intercettati
  //    prima di fare qualunque conto, altrimenti i confronti sotto sarebbero falsi)
  for (const c of campi) {
    if (typeof a[c] !== 'number' || !Number.isFinite(a[c]) || a[c] < 0) {
      errori.push(`${c} mancante o non valido (${a[c]})`);
    }
  }
  if (errori.length) return { ok: false, errori, kcalAttese: null, scostamento: null };

  // 2) in 100 g di alimento i macro non possono pesare più di 100 g.
  //    1e-9 evita falsi errori dovuti all'aritmetica in virgola mobile.
  const somma = a.proteine + a.carboidrati + a.grassi;
  if (somma > 100 + 1e-9) {
    errori.push(`proteine + carboidrati + grassi = ${somma.toFixed(1)} g, più di 100 g`);
  }

  if (a.fibra !== undefined && (typeof a.fibra !== 'number' || !Number.isFinite(a.fibra) || a.fibra < 0)) {
    errori.push(`fibra non valida (${a.fibra})`);
  }

  // 3) le kcal devono essere vicine a 4P + 4C + 9G + 2F (tolleranza 10%)
  const attese = kcalAttese(a);
  let scostamento;
  if (attese === 0) {
    scostamento = a.kcal === 0 ? 0 : Infinity;
  } else {
    scostamento = (a.kcal - attese) / attese;
  }
  if (Math.abs(scostamento) > TOLLERANZA_KCAL) {
    const pct = Number.isFinite(scostamento) ? `${(scostamento * 100).toFixed(1)}%` : 'non confrontabile';
    errori.push(`kcal dichiarate ${a.kcal} ma 4P+4C+9G+2F = ${attese.toFixed(1)} (scostamento ${pct}, tolleranza ${TOLLERANZA_KCAL * 100}%)`);
  }
  return { ok: errori.length === 0, errori, kcalAttese: attese, scostamento };
}

/**
 * Controlli sui campi "descrittivi" di un alimento verificato:
 * deve avere una fonte con testo e link, e uno stato ammesso.
 */
export function controllaScheda(a, categorieAmmesse) {
  const errori = [];
  if (!a.id || typeof a.id !== 'string') errori.push('id mancante');
  if (!a.nome) errori.push('nome mancante');
  if (!STATI.includes(a.stato)) errori.push(`stato non valido (${a.stato})`);
  if (categorieAmmesse && !categorieAmmesse.includes(a.categoria)) errori.push(`categoria sconosciuta (${a.categoria})`);
  if (a.verificato) {
    if (!a.fonte || !a.fonte.testo || !a.fonte.link) errori.push('alimento verificato senza fonte (testo + link)');
  }
  if (a.porzione && !(a.porzione.grammi > 0)) errori.push('porzione tipica non valida');
  return errori;
}
