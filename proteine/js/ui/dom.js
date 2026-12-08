// =====================================================================
// dom.js — un piccolo aiuto per creare elementi HTML dal JavaScript.
//
// PERCHÉ NON usiamo element.innerHTML = `<li>${nome}</li>`?
// Perché se `nome` contiene del codice HTML (per esempio un alimento chiamato
// "<img src=x onerror=...>"), il browser lo ESEGUIREBBE: è la vulnerabilità XSS.
// Creando gli elementi uno a uno e mettendo il testo come testo (createTextNode)
// il browser non lo interpreta mai come HTML: è sicuro per costruzione.
//
// Uso:  h('button', { class: 'btn', onclick: fn }, 'Salva')
// =====================================================================

const PROPRIETA = new Set(['value', 'checked', 'disabled', 'selected', 'hidden', 'open']);

export function h(tag, proprieta = {}, ...figli) {
  const el = document.createElement(tag);
  for (const [nome, valore] of Object.entries(proprieta)) {
    if (valore === null || valore === undefined || valore === false) continue;
    if (nome === 'class') el.className = valore;
    else if (nome === 'style' && typeof valore === 'object') Object.assign(el.style, valore);
    else if (/^on[a-z]+$/.test(nome)) el.addEventListener(nome.slice(2), valore);
    else if (PROPRIETA.has(nome)) el[nome] = valore;
    else el.setAttribute(nome, valore === true ? '' : valore);
  }
  aggiungi(el, figli);
  return el;
}

function aggiungi(el, figli) {
  for (const f of figli) {
    if (f === null || f === undefined || f === false) continue;
    if (Array.isArray(f)) aggiungi(el, f);
    else el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

/**
 * Sostituisce il contenuto di `contenitore` con i `figli`, scartando null/false/undefined.
 * (element.replaceChildren(false) scriverebbe il testo "false" nella pagina: per questo non lo usiamo direttamente.)
 */
export function mostra(contenitore, ...figli) {
  const frammento = document.createDocumentFragment();
  aggiungi(frammento, figli);
  contenitore.replaceChildren(frammento);
}

/** Mostra un breve messaggio in basso (si nasconde da solo). */
let timer;
export function toast(messaggio) {
  const el = document.getElementById('toast');
  el.textContent = messaggio;
  el.classList.remove('nascosto');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.add('nascosto'), 3500);
}
