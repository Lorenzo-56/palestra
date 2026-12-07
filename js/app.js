/* =========================================================
   app.js — avvio dell'app: navigazione, Wake Lock, service worker.
   ========================================================= */

const App = {
  vista: 'oggi',
  wakeLock: null,

  vai(nome) {
    this.vista = nome;
    document.querySelectorAll('.vista').forEach(v => v.classList.toggle('attiva', v.id === 'vista-' + nome));
    document.querySelectorAll('.navbar button').forEach(b => b.classList.toggle('attivo', b.dataset.vista === nome));
    document.getElementById('titolo').textContent = { oggi: 'Oggi', progressi: 'Progressi', storico: 'Storico' }[nome];
    ({ oggi: Allenamento, progressi: Progressi, storico: Storico })[nome].disegna();
    window.scrollTo(0, 0);
  },

  toast(testo) {
    const t = document.getElementById('toast');
    t.textContent = testo;
    t.classList.remove('nascosto');
    clearTimeout(this._toast);
    this._toast = setTimeout(() => t.classList.add('nascosto'), 2800);
  },

  /* ----- Wake Lock: lo schermo resta acceso durante l'allenamento -----
     Il browser rilascia il blocco quando cambi app: per questo lo
     richiediamo di nuovo quando la pagina torna visibile. */
  async aggiornaWakeLock() {
    const serve = !!Store.data.correnteId && !Store.data.inModifica;
    if (!('wakeLock' in navigator)) return;
    try {
      if (serve && !this.wakeLock && document.visibilityState === 'visible') {
        this.wakeLock = await navigator.wakeLock.request('screen');
        this.wakeLock.addEventListener('release', () => { this.wakeLock = null; this.badge(); });
      } else if (!serve && this.wakeLock) {
        await this.wakeLock.release();
        this.wakeLock = null;
      }
    } catch (e) { /* es. batteria scarica: il browser può rifiutare */ }
    this.badge();
  },

  badge() {
    document.getElementById('wakelock-stato').classList.toggle('nascosto', !this.wakeLock);
  },

  init() {
    document.querySelectorAll('.navbar button').forEach(b => b.onclick = () => this.vai(b.dataset.vista));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.aggiornaWakeLock();
    });
    Timer.init();
    this.vai('oggi');

    // Il service worker funziona solo su http(s), non aprendo il file con doppio clic
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker non registrato:', err));
    }
  }
};

App.init();
