// =====================================================================
// alimenti.js — controlli e costruzione di un ALIMENTO MIO (funzioni pure).
//
// L'utente scrive tutto come testo ("12,5"): qui lo trasformiamo in numeri,
// controlliamo che abbia senso e restituiamo o l'alimento pronto o gli errori
// (uno per campo, così l'interfaccia li mostra accanto al campo giusto).
// =====================================================================
import { leggiNumero } from './formato.js';
import { STATI, kcalAttese, TOLLERANZA_KCAL } from './coerenza.js';

/** Un link è "sicuro" solo se è http(s): un link "javascript:..." eseguirebbe codice quando lo si tocca. */
export function linkSicuro(testo) {
  if (typeof testo !== 'string') return null;
  try {
    const u = new URL(testo.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch { return null; }
}

const CAMPI_NUMERICI = [
  ['kcal', 'Calorie'], ['proteine', 'Proteine'], ['carboidrati', 'Carboidrati'], ['grassi', 'Grassi'],
];

/**
 * @param {object} c  i campi come testo: nome, categoria, stato, kcal, proteine, carboidrati, grassi,
 *                    fibra (facoltativo), porzioneNome + porzioneGrammi (facoltativi), fonteTesto, fonteLink (facoltativi)
 * @param {{id?: string}} [opzioni]  id da usare (in modifica si conserva quello vecchio)
 * @returns {{ok: true, alimento: object, avvisi: string[]} | {ok: false, errori: Object<string,string>}}
 *   gli `avvisi` NON bloccano il salvataggio (es. kcal che non tornano con i macro).
 */
export function costruisciAlimentoMio(c, { id } = {}) {
  const errori = {};
  const nome = (c.nome ?? '').trim();
  if (!nome) errori.nome = 'Scrivi il nome dell\'alimento.';
  if (nome.length > 80) errori.nome = 'Il nome è troppo lungo (al massimo 80 caratteri).';
  const categoria = (c.categoria ?? '').trim();
  if (!categoria) errori.categoria = 'Scegli una categoria.';
  if (!STATI.includes(c.stato)) errori.stato = 'Scegli lo stato: crudo, cotto o confezionato.';

  const n = {};
  for (const [k, etichetta] of CAMPI_NUMERICI) {
    const v = leggiNumero(String(c[k] ?? ''));
    if (!(v >= 0 && v <= 1000)) errori[k] = `${etichetta}: inserisci un numero (anche 0) per 100 g.`;
    else n[k] = v;
  }
  // La fibra è facoltativa: vuota = 0 e non viene salvata.
  let fibra = 0;
  if ((c.fibra ?? '').toString().trim() !== '') {
    fibra = leggiNumero(String(c.fibra));
    if (!(fibra >= 0 && fibra <= 100)) errori.fibra = 'Fibre: inserisci un numero tra 0 e 100.';
  }
  if (!errori.proteine && !errori.carboidrati && !errori.grassi && n.proteine + n.carboidrati + n.grassi > 100 + 1e-9) {
    errori.proteine = 'Proteine + carboidrati + grassi non possono superare 100 g su 100 g di alimento.';
  }

  let porzione = null;
  const pNome = (c.porzioneNome ?? '').trim();
  const pGrammiTesto = (c.porzioneGrammi ?? '').toString().trim();
  if (pNome || pGrammiTesto) {
    const g = leggiNumero(pGrammiTesto);
    if (!pNome) errori.porzioneNome = 'Dai un nome alla porzione (es. "1 scatoletta") oppure lascia vuoti entrambi i campi.';
    if (!(g > 0 && g <= 5000)) errori.porzioneGrammi = 'I grammi della porzione devono essere un numero maggiore di 0.';
    else porzione = { nome: pNome, grammi: g };
  }

  const link = (c.fonteLink ?? '').trim();
  let fonteLink = null;
  if (link) {
    fonteLink = linkSicuro(link);
    if (!fonteLink) errori.fonteLink = 'Il link deve iniziare con http:// o https://.';
  }

  if (Object.keys(errori).length > 0) return { ok: false, errori };

  const alimento = {
    id, nome, categoria, stato: c.stato,
    kcal: n.kcal, proteine: n.proteine, carboidrati: n.carboidrati, grassi: n.grassi,
    ...(fibra > 0 ? { fibra } : {}),
    porzione,
    fonte: { testo: (c.fonteTesto ?? '').trim() || 'Inserito da me', link: fonteLink },
    verificato: false,   // gli alimenti miei non sono mai "verificati": non hanno una fonte controllata
  };
  const avvisi = [];
  const attese = kcalAttese(alimento);
  if (attese > 0 && Math.abs(alimento.kcal - attese) / attese > TOLLERANZA_KCAL) {
    avvisi.push(`Le calorie (${Math.round(alimento.kcal)}) non tornano con i macro: dovrebbero essere circa ${Math.round(attese)}. Controlla i valori sull'etichetta; puoi salvare comunque.`);
  }
  return { ok: true, alimento, avvisi };
}

/** Come usare un alimento: quante voci del diario e quanti pasti salvati lo contengono (serve ad avvisare prima di eliminarlo). */
export function usiAlimento(id, { diario = [], pastiSalvati = [] }) {
  return {
    voci: diario.filter(v => v.alimentoId === id).length,
    pasti: pastiSalvati.filter(p => p.voci.some(v => v.alimentoId === id)).length,
  };
}
