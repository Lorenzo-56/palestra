/* =========================================================
   schede.js — creazione e modifica delle schede (una per giorno).
   Ogni esercizio: { id, nome, attrezzo, recupero }.
   ========================================================= */

/** Piccolo aiuto: evita che un nome come "<b>" rompa l'HTML. */
function esc(t) {
  return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const Schede = {
  /** Disegna l'editor della scheda del giorno scelto dentro "contenitore". */
  disegna(contenitore, giorno) {
    const lista = Store.data.schede[giorno];
    const opzioni = Object.entries(ATTREZZI).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');

    contenitore.innerHTML = `
      ${lista.length ? '' : '<p class="vuoto">Nessun esercizio. Aggiungine uno qui sotto 👇</p>'}
      ${lista.map((e, i) => `
        <div class="card" data-id="${e.id}">
          <div class="riga">
            <input class="cresci" data-campo="nome" value="${esc(e.nome)}" aria-label="Nome">
            <button class="btn btn-icona" data-azione="su" ${i === 0 ? 'disabled' : ''}>↑</button>
            <button class="btn btn-icona btn-pericolo" data-azione="elimina">✕</button>
          </div>
          <div class="riga">
            <div class="cresci"><label>Attrezzo</label>
              <select data-campo="attrezzo">${opzioni.replace(`value="${e.attrezzo}"`, `value="${e.attrezzo}" selected`)}</select></div>
            <div style="width:120px"><label>Recupero (s)</label>
              <input type="number" inputmode="numeric" min="0" step="5" data-campo="recupero" value="${e.recupero}"></div>
          </div>
        </div>`).join('')}
      <div class="card">
        <h3>Nuovo esercizio</h3>
        <label>Nome</label>
        <input id="nuovo-nome" placeholder="es. Leg press">
        <label>Attrezzo</label>
        <select id="nuovo-attrezzo">${opzioni}</select>
        <button class="btn btn-primario btn-blocco" id="nuovo-aggiungi" style="margin-top:12px">+ Aggiungi</button>
      </div>`;

    // Modifiche ai campi: salviamo appena cambiano
    contenitore.querySelectorAll('[data-campo]').forEach(campo => {
      campo.onchange = () => {
        const es = lista.find(x => x.id === campo.closest('[data-id]').dataset.id);
        const v = campo.value.trim();
        if (campo.dataset.campo === 'recupero') es.recupero = Math.max(0, parseInt(v) || RECUPERO_DEFAULT);
        else if (v) es[campo.dataset.campo] = v;
        Store.salva();
      };
    });

    contenitore.querySelectorAll('[data-azione]').forEach(btn => {
      btn.onclick = () => {
        const i = lista.findIndex(x => x.id === btn.closest('[data-id]').dataset.id);
        if (btn.dataset.azione === 'elimina') {
          if (!confirm(`Togliere "${lista[i].nome}" dalla scheda? Lo storico resta.`)) return;
          lista.splice(i, 1);
        } else if (i > 0) {
          [lista[i - 1], lista[i]] = [lista[i], lista[i - 1]]; // scambio di posto
        }
        Store.salva();
        this.disegna(contenitore, giorno);
      };
    });

    contenitore.querySelector('#nuovo-aggiungi').onclick = () => {
      const nome = contenitore.querySelector('#nuovo-nome').value.trim();
      if (!nome) return contenitore.querySelector('#nuovo-nome').focus();
      lista.push({ id: Store.nuovoId(), nome, attrezzo: contenitore.querySelector('#nuovo-attrezzo').value, recupero: RECUPERO_DEFAULT });
      Store.salva();
      this.disegna(contenitore, giorno);
    };
  }
};
