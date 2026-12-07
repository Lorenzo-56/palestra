/* =========================================================
   progressi.js — grafici (Chart.js) e lista dei record personali.
   Per ogni allenamento e per ogni esercizio calcoliamo:
   - peso massimo = il kg più alto tra le serie
   - volume = somma di (ripetizioni × kg) di tutte le serie
   ========================================================= */

const Progressi = {
  scelto: null,
  grafico: null,

  /** Tutti gli esercizi che compaiono nello storico (anche se tolti dalle schede). */
  eserciziConDati() {
    const mappa = new Map();
    for (const a of Store.data.allenamenti) {
      if (a.id === Store.data.correnteId) continue;
      for (const e of a.esercizi) if (e.serie.some(s => s.fatta)) mappa.set(e.esercizioId, (Store.esercizio(e.esercizioId) || e).nome);
    }
    return [...mappa].map(([id, nome]) => ({ id, nome })).sort((x, y) => x.nome.localeCompare(y.nome));
  },

  /** Un punto per allenamento: { data, max, volume }, dal più vecchio. */
  serieStorica(esId) {
    const punti = [];
    for (const a of [...Store.allenamentiOrdinati()].reverse()) {
      if (a.id === Store.data.correnteId) continue;
      const e = a.esercizi.find(x => x.esercizioId === esId);
      const fatte = e ? e.serie.filter(s => s.fatta) : [];
      if (!fatte.length) continue;
      punti.push({
        data: a.data,
        max: Math.max(...fatte.map(s => s.kg)),
        volume: fatte.reduce((tot, s) => tot + s.reps * s.kg, 0)
      });
    }
    return punti;
  },

  /** Record di ogni esercizio: peso più alto (con le ripetizioni e la data). */
  record() {
    return this.eserciziConDati().map(({ id, nome }) => {
      let best = null;
      for (const a of Store.allenamentiOrdinati().reverse()) {
        if (a.id === Store.data.correnteId) continue;
        const e = a.esercizi.find(x => x.esercizioId === id);
        if (!e) continue;
        for (const s of e.serie) {
          if (s.fatta && (!best || s.kg > best.kg || (s.kg === best.kg && s.reps > best.reps))) best = { kg: s.kg, reps: s.reps, data: a.data };
        }
      }
      return { nome, ...best };
    }).sort((x, y) => y.data.localeCompare(x.data));
  },

  disegna() {
    const vista = document.getElementById('vista-progressi');
    const esercizi = this.eserciziConDati();
    if (!esercizi.length) {
      vista.innerHTML = '<p class="vuoto">Ancora nessun dato. Completa un allenamento, oppure importa <b>esempio-dati.json</b> dallo Storico.</p>';
      return;
    }
    if (!esercizi.some(e => e.id === this.scelto)) this.scelto = esercizi[0].id;

    vista.innerHTML = `
      <label>Esercizio</label>
      <select id="scegli-esercizio">${esercizi.map(e => `<option value="${e.id}" ${e.id === this.scelto ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select>
      <div class="card" style="margin-top:12px"><div class="grafico"><canvas id="canvas-grafico"></canvas></div></div>
      <h2>🏆 Record personali</h2>
      <div class="card pr-lista">${this.record().map(r => `
        <div class="riga"><div class="cresci"><b>${esc(r.nome)}</b><div class="piccolo">${Store.formattaData(r.data)}</div></div>
        <span class="pr-valore">${r.kg} kg × ${r.reps}</span></div>`).join('')}</div>`;

    vista.querySelector('#scegli-esercizio').onchange = ev => { this.scelto = ev.target.value; this.disegna(); };
    this.disegnaGrafico();
  },

  disegnaGrafico() {
    const canvas = document.getElementById('canvas-grafico');
    if (typeof Chart === 'undefined') {
      canvas.parentElement.innerHTML = '<p class="vuoto">Grafico non disponibile: Chart.js non è stato caricato (serve internet la prima volta).</p>';
      return;
    }
    const punti = this.serieStorica(this.scelto);
    if (this.grafico) this.grafico.destroy(); // un nuovo grafico sullo stesso canvas richiede di distruggere il vecchio

    Chart.defaults.color = '#9aa1b2';
    Chart.defaults.borderColor = '#2e3340';
    this.grafico = new Chart(canvas, {
      type: 'line',
      data: {
        labels: punti.map(p => { const [, m, g] = p.data.split('-'); return `${g}/${m}`; }),
        datasets: [
          { label: 'Peso max (kg)', data: punti.map(p => p.max), borderColor: '#4ade80', backgroundColor: '#4ade80', yAxisID: 'kg', tension: .25 },
          { label: 'Volume (kg)', data: punti.map(p => p.volume), borderColor: '#60a5fa', backgroundColor: '#60a5fa', yAxisID: 'vol', tension: .25, borderDash: [5, 4] }
        ]
      },
      options: {
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { labels: { boxWidth: 12 } } },
        // due assi Y: il volume è molto più grande del peso, quindi ha la sua scala a destra
        scales: {
          kg: { position: 'left', title: { display: true, text: 'kg' } },
          vol: { position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'volume' } }
        }
      }
    });
  }
};
