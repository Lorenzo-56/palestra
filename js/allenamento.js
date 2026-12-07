/* =========================================================
   allenamento.js — la schermata "Oggi".
   - Se non c'è un allenamento in corso: scegli il giorno, vedi/modifica
     la scheda e premi "Inizia".
   - Se c'è: registri le serie (ripetizioni e kg) e le segni come fatte.
   Un allenamento: { id, data, giorno, esercizi: [{ esercizioId, nome, serie: [{reps, kg, fatta}] }] }
   ========================================================= */

const Allenamento = {
  giorno: null,
  modificaScheda: false,

  corrente() {
    return Store.data.allenamenti.find(a => a.id === Store.data.correnteId) || null;
  },

  /** Giorno della scheda suggerito in base a oggi (lun→lunedi, gio→giovedi, sab→sabato). */
  giornoSuggerito() {
    return { 1: 'lunedi', 4: 'giovedi', 6: 'sabato' }[new Date().getDay()] || 'lunedi';
  },

  disegna() {
    const vista = document.getElementById('vista-oggi');
    const a = this.corrente();
    if (a) this.disegnaAllenamento(vista, a);
    else this.disegnaInizio(vista);
    App.aggiornaWakeLock();
  },

  /* ---------- Nessun allenamento in corso ---------- */
  disegnaInizio(vista) {
    if (!this.giorno) this.giorno = this.giornoSuggerito();
    const scheda = Store.data.schede[this.giorno];

    vista.innerHTML = `
      <div class="segmenti">
        ${GIORNI.map(g => `<button data-giorno="${g}" class="${g === this.giorno ? 'attivo' : ''}">${NOMI_GIORNI[g]}</button>`).join('')}
      </div>
      <h2>Scheda del ${NOMI_GIORNI[this.giorno].toLowerCase()}</h2>
      <div id="area-scheda"></div>`;

    vista.querySelectorAll('[data-giorno]').forEach(b => b.onclick = () => { this.giorno = b.dataset.giorno; this.disegna(); });
    const area = vista.querySelector('#area-scheda');

    if (this.modificaScheda) {
      Schede.disegna(area, this.giorno);
      area.insertAdjacentHTML('beforeend', '<button class="btn btn-blocco" id="fine-scheda">✓ Fatto</button>');
      area.querySelector('#fine-scheda').onclick = () => { this.modificaScheda = false; this.disegna(); };
      return;
    }

    area.innerHTML = `
      ${scheda.length ? `<div class="card">${scheda.map(e => {
        const u = Store.ultimaVolta(e.id);
        return `<div class="riga" style="padding:6px 0"><div class="cresci"><b>${esc(e.nome)}</b>
          <div class="piccolo">${ATTREZZI[e.attrezzo]} · ${u ? 'ultima: ' + u.serie.map(s => `${s.reps}×${s.kg}kg`).join(', ') : 'mai fatto'}</div></div></div>`;
      }).join('')}</div>` : '<p class="vuoto">La scheda è vuota. Premi “Modifica scheda” per aggiungere esercizi.</p>'}
      <button class="btn btn-primario btn-blocco" id="inizia" ${scheda.length ? '' : 'disabled'}>▶ Inizia allenamento</button>
      <button class="btn btn-blocco" id="modifica-scheda" style="margin-top:10px">✎ Modifica scheda</button>`;

    area.querySelector('#modifica-scheda').onclick = () => { this.modificaScheda = true; this.disegna(); };
    area.querySelector('#inizia').onclick = () => this.inizia();
  },

  inizia() {
    const scheda = Store.data.schede[this.giorno];
    const nuovo = {
      id: Store.nuovoId(),
      data: Store.oggi(),
      giorno: this.giorno,
      esercizi: scheda.map(e => {
        // precompiliamo con i valori dell'ultima volta: di solito basta confermare o aumentare
        const u = Store.ultimaVolta(e.id);
        const serie = u ? u.serie.map(s => ({ reps: s.reps, kg: s.kg, fatta: false }))
                        : [1, 2, 3].map(() => ({ reps: 10, kg: 0, fatta: false }));
        return { esercizioId: e.id, nome: e.nome, serie };
      })
    };
    Store.data.allenamenti.push(nuovo);
    Store.data.correnteId = nuovo.id;
    Store.data.inModifica = false;
    Store.salva();
    this.disegna();
    window.scrollTo(0, 0);
  },

  /* ---------- Allenamento in corso (o in modifica dallo storico) ---------- */
  disegnaAllenamento(vista, a) {
    const inModifica = Store.data.inModifica;
    vista.innerHTML = `
      <div class="card">
        <div class="riga"><div class="cresci">
          <h3>${inModifica ? 'Modifica allenamento' : 'Allenamento in corso'} · ${NOMI_GIORNI[a.giorno]}</h3>
          ${inModifica ? '' : `<div class="piccolo">${Store.formattaData(a.data)}</div>`}
        </div></div>
        ${inModifica ? `<label>Data</label><input type="date" id="data-allenamento" value="${a.data}">` : ''}
      </div>
      ${a.esercizi.map((e, ie) => this.htmlEsercizio(a, e, ie)).join('')}
      <button class="btn btn-primario btn-blocco" id="termina">${inModifica ? '✓ Salva modifiche' : '✓ Termina allenamento'}</button>
      ${inModifica ? '' : '<button class="btn btn-pericolo btn-blocco" id="annulla" style="margin-top:10px">Annulla allenamento</button>'}`;

    const dataInput = vista.querySelector('#data-allenamento');
    if (dataInput) dataInput.onchange = () => { if (dataInput.value) { a.data = dataInput.value; Store.salva(); } };

    // Campi reps / kg: aggiorniamo i dati a ogni modifica
    vista.querySelectorAll('.serie input').forEach(inp => {
      inp.oninput = () => {
        const s = this.serieDa(inp, a);
        s[inp.dataset.campo] = Math.max(0, parseFloat(inp.value.replace(',', '.')) || 0);
        Store.salva();
      };
    });

    vista.querySelectorAll('.check').forEach(btn => btn.onclick = () => this.segnaSerie(btn, a));

    vista.querySelectorAll('.elimina-serie').forEach(btn => btn.onclick = () => {
      const { ie, is } = btn.closest('.serie').dataset;
      a.esercizi[ie].serie.splice(is, 1);
      Store.salva(); this.disegna();
    });

    vista.querySelectorAll('.aggiungi-serie').forEach(btn => btn.onclick = () => {
      const serie = a.esercizi[btn.dataset.ie].serie;
      const ultima = serie[serie.length - 1] || { reps: 10, kg: 0 };
      serie.push({ reps: ultima.reps, kg: ultima.kg, fatta: false }); // copia la serie precedente
      Store.salva(); this.disegna();
    });

    vista.querySelector('#termina').onclick = () => this.termina();
    const annulla = vista.querySelector('#annulla');
    if (annulla) annulla.onclick = () => {
      if (!confirm('Cancellare questo allenamento?')) return;
      Store.data.allenamenti = Store.data.allenamenti.filter(x => x.id !== a.id);
      Store.data.correnteId = null;
      Store.salva(); Timer.ferma(); this.disegna();
    };
  },

  htmlEsercizio(a, e, ie) {
    const info = Store.esercizio(e.esercizioId);
    const u = Store.ultimaVolta(e.esercizioId, a.id);
    const maxPrima = Store.massimo(e.esercizioId, a.id);
    return `
      <div class="card">
        <div class="esercizio-testa">
          <div><h3>${esc(e.nome)}</h3>
            <span class="tag">${info ? ATTREZZI[info.attrezzo] : 'Esercizio rimosso'}</span>
            <span class="tag">⏱ ${info ? info.recupero : RECUPERO_DEFAULT}s</span></div>
        </div>
        <div class="ultima">${u ? `Ultima volta (${Store.formattaData(u.data)}): <b>${u.serie.map(s => `${s.reps}×${s.kg}`).join(' · ')}</b>` : 'Prima volta: nessun riferimento'}
          ${maxPrima ? ` · PR <b>${maxPrima} kg</b>` : ''}</div>
        <div class="serie serie-intestazione"><span>#</span><span>Ripetizioni</span><span>Kg</span><span></span><span></span></div>
        ${e.serie.map((s, is) => `
          <div class="serie ${s.fatta ? 'fatta' : ''}" data-ie="${ie}" data-is="${is}">
            <span class="num">${s.fatta && maxPrima && s.kg > maxPrima ? '<span class="pr-stella">★</span>' : is + 1}</span>
            <input type="number" inputmode="numeric" min="0" data-campo="reps" value="${s.reps}" aria-label="Ripetizioni">
            <input type="number" inputmode="decimal" min="0" step="0.5" data-campo="kg" value="${s.kg}" aria-label="Kg">
            <button class="check" aria-label="Serie completata">✓</button>
            <button class="elimina-serie" aria-label="Elimina serie">✕</button>
          </div>`).join('')}
        <button class="btn btn-blocco aggiungi-serie" data-ie="${ie}">+ Serie</button>
      </div>`;
  },

  serieDa(el, a) {
    const { ie, is } = el.closest('.serie').dataset;
    return a.esercizi[ie].serie[is];
  },

  /** Premi ✓: la serie diventa "fatta", controlliamo il record e parte il timer. */
  segnaSerie(btn, a) {
    const { ie } = btn.closest('.serie').dataset;
    const e = a.esercizi[ie];
    const s = this.serieDa(btn, a);
    s.fatta = !s.fatta;
    Store.salva();

    if (s.fatta) {
      // Record: più del massimo degli altri allenamenti E delle altre serie di oggi
      const maxPrima = Store.massimo(e.esercizioId, a.id);
      const maxOggi = Math.max(0, ...e.serie.filter(x => x !== s && x.fatta).map(x => x.kg));
      if (maxPrima > 0 && s.kg > maxPrima && s.kg > maxOggi) App.toast(`🏆 Nuovo record su ${e.nome}: ${s.kg} kg!`);

      if (!Store.data.inModifica) {
        const info = Store.esercizio(e.esercizioId);
        Timer.avvia(info ? info.recupero : RECUPERO_DEFAULT, e.nome);
      }
    }
    this.disegna();
  },

  termina() {
    const a = this.corrente();
    const modifica = Store.data.inModifica;
    // togliamo le serie non completate: nello storico teniamo solo quello che hai fatto davvero
    a.esercizi.forEach(e => e.serie = e.serie.filter(s => s.fatta));
    a.esercizi = a.esercizi.filter(e => e.serie.length);
    if (!a.esercizi.length) Store.data.allenamenti = Store.data.allenamenti.filter(x => x.id !== a.id);
    Store.data.correnteId = null;
    Store.data.inModifica = false;
    Store.salva();
    Timer.ferma();
    App.toast(modifica ? 'Modifiche salvate' : 'Allenamento salvato 💪');
    App.vai(modifica ? 'storico' : 'oggi');
  }
};
