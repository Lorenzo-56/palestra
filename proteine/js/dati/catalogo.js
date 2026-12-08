// =====================================================================
// catalogo.js — l'insieme degli alimenti disponibili: quelli ufficiali
// (data/alimenti.json, in sola lettura) + quelli creati dall'utente.
//
// Nel diario salviamo SOLO l'id dell'alimento e i grammi, non i macro:
// così se un valore del database viene corretto, la storia si aggiorna da sola.
// =====================================================================

/** Costruisce il catalogo. `trova(id)` restituisce l'alimento oppure undefined. */
export function creaCatalogo(ufficiali, miei = []) {
  const tutti = [...ufficiali, ...miei];
  const perId = new Map(tutti.map(a => [a.id, a]));
  return {
    tutti,
    trova: id => perId.get(id),
    idUfficiali: new Set(ufficiali.map(a => a.id)),
  };
}

/** Scarica il database ufficiale. Lancia un errore con un messaggio comprensibile se non ci riesce. */
export async function caricaUfficiali(url) {
  let risposta;
  try { risposta = await fetch(url); }
  catch { throw new Error('Non riesco a leggere il database degli alimenti (sei offline e non è ancora in memoria?).'); }
  if (!risposta.ok) throw new Error(`Database degli alimenti non raggiungibile (errore ${risposta.status}).`);
  const json = await risposta.json();
  if (!Array.isArray(json.alimenti) || json.alimenti.length === 0) throw new Error('Il database degli alimenti è vuoto o in un formato sconosciuto.');
  return json.alimenti;
}
