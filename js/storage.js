/* =========================================================
   storage.js — l'unico file che legge e scrive in localStorage.
   localStorage salva solo testo, quindi trasformiamo i dati
   in JSON (JSON.stringify) e poi di nuovo in oggetti (JSON.parse).
   ========================================================= */

const CHIAVE_DB = 'gymtracker-v1';
const GIORNI = ['lunedi', 'giovedi', 'sabato'];
const NOMI_GIORNI = { lunedi: 'Lunedì', giovedi: 'Giovedì', sabato: 'Sabato' };
const ATTREZZI = { macchina: 'Macchina', manubri: 'Manubri', bilanciere: 'Bilanciere', corpo: 'Corpo libero' };
const RECUPERO_DEFAULT = 90;

const Store = {
  data: null,

  /** Legge i dati salvati, o crea una struttura vuota la prima volta. */
  carica() {
    try { this.data = JSON.parse(localStorage.getItem(CHIAVE_DB)); } catch (e) { this.data = null; }
    if (!this.valido(this.data)) {
      this.data = { schede: { lunedi: [], giovedi: [], sabato: [] }, allenamenti: [], correnteId: null };
    }
    return this.data;
  },

  salva() {
    localStorage.setItem(CHIAVE_DB, JSON.stringify(this.data));
  },

  /** Controllo minimo che un oggetto abbia la forma giusta (usato anche per l'import). */
  valido(d) {
    return d && d.schede && Array.isArray(d.allenamenti) && GIORNI.every(g => Array.isArray(d.schede[g]));
  },

  /** Genera un id unico, per esempio "lq3k9x2ab". */
  nuovoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  },

  /** Data di oggi nel formato "2026-12-07" (ora locale, non UTC). */
  oggi() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  formattaData(iso) {
    const [a, m, g] = iso.split('-').map(Number);
    return new Date(a, m - 1, g).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  },

  /** Cerca un esercizio in tutte le schede. */
  esercizio(id) {
    for (const g of GIORNI) {
      const e = this.data.schede[g].find(x => x.id === id);
      if (e) return e;
    }
    return null;
  },

  /** Allenamenti ordinati dal più recente al più vecchio. */
  allenamentiOrdinati() {
    return [...this.data.allenamenti].sort((a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id));
  },

  /** Serie completate di un esercizio nell'ultimo allenamento (escluso quello indicato). */
  ultimaVolta(esercizioId, escludiId) {
    for (const a of this.allenamentiOrdinati()) {
      if (a.id === escludiId) continue;
      const e = a.esercizi.find(x => x.esercizioId === esercizioId);
      const fatte = e ? e.serie.filter(s => s.fatta) : [];
      if (fatte.length) return { data: a.data, serie: fatte };
    }
    return null;
  },

  /** Peso massimo mai sollevato in un esercizio (escluso un allenamento). */
  massimo(esercizioId, escludiId) {
    let max = 0;
    for (const a of this.data.allenamenti) {
      if (a.id === escludiId) continue;
      for (const e of a.esercizi) {
        if (e.esercizioId !== esercizioId) continue;
        for (const s of e.serie) if (s.fatta && s.kg > max) max = s.kg;
      }
    }
    return max;
  },

  /* ----- Export / Import ----- */

  esporta() {
    const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `palestra-backup-${this.oggi()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },

  /** Legge un file JSON scelto dall'utente. Restituisce una Promise. */
  importa(file) {
    return file.text().then(testo => {
      const d = JSON.parse(testo);
      if (!this.valido(d)) throw new Error('Il file non contiene dati validi');
      d.correnteId = null;
      this.data = d;
      this.salva();
    });
  }
};

Store.carica();
