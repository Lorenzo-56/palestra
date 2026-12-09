// =====================================================================
// campi.js — pezzi di modulo riutilizzabili: etichetta + campo + messaggio d'errore.
// Ogni campo ha SEMPRE un'etichetta collegata (for/id): serve a chi usa lo screen reader
// e allarga l'area toccabile.
// =====================================================================
import { h } from './dom.js';

let contatore = 0;

/**
 * @returns {{riga: HTMLElement, input: HTMLElement, errore: (msg: string|null) => void}}
 *  `riga` è da mettere nel modulo; `errore('testo')` mostra l'errore e segna il campo, `errore(null)` lo toglie.
 */
export function campoModulo({ etichetta, tipo = 'testo', valore = '', aiuto = null, opzioni = null, maxlength = null, placeholder = null }) {
  const id = `campo-${++contatore}`;
  const idErrore = `${id}-e`;
  const idAiuto = `${id}-a`;
  const descritto = `${aiuto ? idAiuto + ' ' : ''}${idErrore}`;   // l'aiuto entra nella descrizione solo se esiste
  const input = tipo === 'scelta'
    ? h('select', { id, 'aria-describedby': descritto }, opzioni.map(([v, t]) => h('option', { value: v, selected: v === valore }, t)))
    : h('input', { id, type: 'text', inputmode: tipo === 'numero' ? 'decimal' : 'text', autocomplete: 'off', value: valore, maxlength, placeholder, 'aria-describedby': descritto });
  const pErrore = h('p', { class: 'errore', id: idErrore, role: 'alert' });
  input.addEventListener('input', () => { pErrore.textContent = ''; input.removeAttribute('aria-invalid'); });
  return {
    input,
    riga: h('div', { class: 'campo' }, h('label', { for: id }, etichetta), input, aiuto && h('p', { class: 'aiuto', id: idAiuto }, aiuto), pErrore),
    errore: msg => {
      pErrore.textContent = msg ?? '';
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    },
  };
}

/** Il numero → testo per un campo ("70.5" → "70,5"). */
export const testoNumero = x => (x === null || x === undefined ? '' : String(x).replace('.', ','));
