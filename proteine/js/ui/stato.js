// =====================================================================
// stato.js — lo "stato" dell'app: l'unico posto dove vivono i dati mentre l'app è aperta.
//
// Schema: quando qualcosa cambia chiamiamo modifica(), che
//   1) applica la modifica ai dati,
//   2) li salva in localStorage,
//   3) avvisa tutte le schermate ("notifica") che si ridisegnano.
// Le schermate non scrivono mai direttamente in localStorage.
// =====================================================================
import { aISO } from '../calcoli/date.js';
import { salvaDati } from '../dati/storage.js';
import { toast } from './dom.js';

/** La data di oggi (locale) in formato AAAA-MM-GG. */
export const oggi = () => aISO(new Date());

export const stato = {
  dati: null,        // i dati dell'utente (vedi datiVuoti() in schema.js)
  catalogo: null,    // alimenti ufficiali + miei (vedi catalogo.js)
  data: oggi(),      // il giorno mostrato nella schermata Oggi
  avviso: null,      // messaggio mostrato all'avvio (es. dati rovinati)
  persistente: true, // false se localStorage non è disponibile
};

const ascoltatori = new Set();
export const iscrivi = fn => { ascoltatori.add(fn); return () => ascoltatori.delete(fn); };
export const notifica = () => ascoltatori.forEach(fn => fn());

/** Applica `fn(dati)`, salva e ridisegna. Se il salvataggio fallisce lo dice (i dati restano in memoria). */
export function modifica(fn) {
  fn(stato.dati);
  const esito = salvaDati(stato.dati);
  if (!esito.ok) toast(esito.errore);
  notifica();
}
