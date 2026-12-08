// =====================================================================
// ricerca.js — ricerca e ordinamento degli alimenti (funzione pura).
//
// Ordine dei risultati: prima i PREFERITI, poi i RECENTI (il più recente per
// primo), poi tutti gli altri in ordine alfabetico. Con il testo di ricerca,
// dentro ogni gruppo vengono prima i nomi che INIZIANO con la parola cercata.
// =====================================================================

/** Minuscolo e senza accenti: "Pâté" e "pate" devono combaciare, come "caffè" e "caffe". */
export function normalizza(testo) {
  return testo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * @param {object} p
 * @param {object[]} p.alimenti
 * @param {string} [p.testo]       parole separate da spazi: devono comparire TUTTE (in nome, stato o categoria)
 * @param {string|null} [p.categoria]  se indicata, solo quella categoria
 * @param {string[]} [p.preferiti]
 * @param {string[]} [p.recenti]   id, dal più recente
 * @param {number} [p.limite]
 */
export function cercaAlimenti({ alimenti, testo = '', categoria = null, preferiti = [], recenti = [], limite = Infinity }) {
  const parole = normalizza(testo).split(/\s+/).filter(Boolean);
  const pref = new Set(preferiti);
  const posRecente = new Map(recenti.map((id, i) => [id, i]));

  const trovati = [];
  for (const a of alimenti) {
    if (categoria && a.categoria !== categoria) continue;
    const nome = normalizza(a.nome);
    const pagliaio = `${nome} ${a.stato} ${normalizza(a.categoria)}`;
    if (!parole.every(p => pagliaio.includes(p))) continue;
    trovati.push({
      a, nome,
      tier: pref.has(a.id) ? 0 : posRecente.has(a.id) ? 1 : 2,
      pos: posRecente.get(a.id) ?? 0,
      iniziaCon: parole.length > 0 && nome.startsWith(parole[0]) ? 0 : 1,
    });
  }
  trovati.sort((x, y) =>
    x.tier - y.tier ||
    (x.tier === 1 ? x.pos - y.pos : 0) ||
    x.iniziaCon - y.iniziaCon ||
    x.nome.localeCompare(y.nome, 'it') ||
    x.a.stato.localeCompare(y.a.stato, 'it') ||
    x.a.id.localeCompare(y.a.id));
  return trovati.slice(0, limite).map(t => t.a);
}
