// =====================================================================
// conferma.js — una finestra "Sei sicuro?" accessibile (al posto di window.confirm).
// Restituisce una Promise: true se l'utente conferma, false se annulla (anche con Esc).
//
// Il pulsante che si focalizza all'apertura è "Annulla": se l'utente preme
// Invio per distrazione, non cancella nulla.
// =====================================================================
import { h } from './dom.js';

/**
 * @param {object} o
 * @param {string} o.titolo
 * @param {string|Node[]} o.messaggio
 * @param {string} o.conferma   testo del pulsante di conferma (es. "Elimina")
 * @param {boolean} [o.pericolo]  colora il pulsante di conferma come azione distruttiva
 */
export function chiediConferma({ titolo, messaggio, conferma, pericolo = false }) {
  return new Promise(risolvi => {
    let esito = false;
    const dialogo = h('dialog', { class: 'foglio', 'aria-labelledby': 'titolo-conferma', role: 'alertdialog' },
      h('h2', { id: 'titolo-conferma', style: { marginBottom: '8px' } }, titolo),
      h('div', {}, ...(Array.isArray(messaggio) ? messaggio : [h('p', {}, messaggio)])),
      h('div', { class: 'azioni' },
        h('button', { type: 'button', class: 'btn', id: 'conferma-annulla', onclick: () => dialogo.close() }, 'Annulla'),
        h('button', { type: 'button', class: pericolo ? 'btn btn-pericolo' : 'btn btn-primario', onclick: () => { esito = true; dialogo.close(); } }, conferma)));
    dialogo.addEventListener('close', () => { dialogo.remove(); risolvi(esito); });
    document.body.append(dialogo);
    dialogo.showModal();
    dialogo.querySelector('#conferma-annulla').focus();   // dopo showModal(): prima il foglio non è visibile
  });
}
