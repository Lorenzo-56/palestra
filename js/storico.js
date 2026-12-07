/* =========================================================
   storico.js — elenco degli allenamenti passati,
   con modifica, cancellazione e backup (export/import JSON).
   ========================================================= */

const Storico = {
  disegna() {
    const vista = document.getElementById('vista-storico');
    const lista = Store.allenamentiOrdinati().filter(a => a.id !== Store.data.correnteId);

    vista.innerHTML = `
      ${lista.length ? '' : '<p class="vuoto">Nessun allenamento salvato.</p>'}
      ${lista.map(a => {
        const serie = a.esercizi.reduce((t, e) => t + e.serie.length, 0);
        const volume = a.esercizi.reduce((t, e) => t + e.serie.reduce((v, s) => v + s.reps * s.kg, 0), 0);
        return `
        <div class="card" data-id="${a.id}">
          <div class="riga"><div class="cresci">
            <h3>${Store.formattaData(a.data)}</h3>
            <div class="piccolo">${NOMI_GIORNI[a.giorno]} · ${a.esercizi.length} esercizi · ${serie} serie · ${Math.round(volume).toLocaleString('it-IT')} kg di volume</div>
          </div></div>
          <div class="piccolo" style="margin:8px 0">${a.esercizi.map(e => `${esc(e.nome)}: ${e.serie.map(s => `${s.reps}×${s.kg}`).join(', ')}`).join('<br>')}</div>
          <div class="riga">
            <button class="btn cresci" data-azione="modifica">✎ Modifica</button>
            <button class="btn btn-pericolo" data-azione="elimina">Elimina</button>
          </div>
        </div>`;
      }).join('')}

      <h2>💾 Backup</h2>
      <div class="card">
        <p class="piccolo" style="margin-top:0">I dati stanno solo su questo telefono. Esporta ogni tanto un backup.</p>
        <div class="riga">
          <button class="btn cresci" id="esporta">⬇ Esporta JSON</button>
          <button class="btn cresci" id="importa">⬆ Importa JSON</button>
        </div>
        <input type="file" id="file-import" accept="application/json,.json" class="nascosto">
      </div>`;

    vista.querySelectorAll('[data-azione]').forEach(btn => btn.onclick = () => {
      const id = btn.closest('[data-id]').dataset.id;
      if (btn.dataset.azione === 'elimina') {
        if (!confirm('Eliminare definitivamente questo allenamento?')) return;
        Store.data.allenamenti = Store.data.allenamenti.filter(a => a.id !== id);
        Store.salva();
        this.disegna();
      } else {
        // per modificare riusiamo la schermata "Oggi" in modalità modifica
        if (Allenamento.corrente()) return alert('Prima termina l\'allenamento in corso.');
        Store.data.correnteId = id;
        Store.data.inModifica = true;
        Store.salva();
        App.vai('oggi');
      }
    });

    vista.querySelector('#esporta').onclick = () => Store.esporta();
    const file = vista.querySelector('#file-import');
    vista.querySelector('#importa').onclick = () => file.click();
    file.onchange = () => {
      if (!file.files[0]) return;
      if (!confirm('L\'import SOSTITUISCE tutti i dati attuali. Continuare?')) return (file.value = '');
      Store.importa(file.files[0])
        .then(() => { App.toast('Dati importati ✔'); this.disegna(); })
        .catch(err => alert('Import non riuscito: ' + err.message));
    };
  }
};
