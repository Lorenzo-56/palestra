/* =========================================================
   timer.js — timer di recupero.
   IDEA CHIAVE: non contiamo "un secondo alla volta" (se il telefono
   si blocca, il contatore si ferma). Salviamo invece l'ORARIO DI FINE
   e ogni volta calcoliamo: secondi rimasti = fine − adesso.
   Così il conto è giusto anche dopo aver bloccato lo schermo.
   ========================================================= */

const CHIAVE_TIMER = 'gymtracker-timer';

const Timer = {
  fine: 0,        // orario di fine in millisecondi (Date.now())
  durata: 0,      // durata totale, per la barra di avanzamento
  nome: '',
  intervallo: null,
  suonato: false,
  audio: null,

  avvia(secondi, nome) {
    this.preparaAudio();
    this.durata = secondi * 1000;
    this.fine = Date.now() + this.durata;
    this.nome = nome;
    this.suonato = false;
    this.salva();
    this.mostra();
  },

  aggiungi(secondi) {
    if (!this.fine) return;
    // se il timer era già finito, ripartiamo da adesso
    if (this.fine < Date.now()) { this.fine = Date.now(); this.suonato = false; }
    this.fine += secondi * 1000;
    this.durata = Math.max(this.durata + secondi * 1000, 1000);
    if (this.fine <= Date.now()) this.fine = Date.now();
    this.salva();
    this.aggiorna();
  },

  ferma() {
    this.fine = 0;
    clearInterval(this.intervallo);
    this.intervallo = null;
    localStorage.removeItem(CHIAVE_TIMER);
    document.getElementById('timer').classList.add('nascosto');
    document.body.classList.remove('con-timer');
  },

  /* Salviamo il timer: se ricarichi la pagina, riprende da dov'era. */
  salva() {
    localStorage.setItem(CHIAVE_TIMER, JSON.stringify({ fine: this.fine, durata: this.durata, nome: this.nome, suonato: this.suonato }));
  },

  ripristina() {
    try {
      const t = JSON.parse(localStorage.getItem(CHIAVE_TIMER));
      // ignoriamo timer finiti da più di 1 minuto
      if (t && t.fine > Date.now() - 60000) { Object.assign(this, t); this.mostra(); }
    } catch (e) { /* niente da ripristinare */ }
  },

  mostra() {
    document.getElementById('timer').classList.remove('nascosto');
    document.body.classList.add('con-timer');
    document.getElementById('timer-nome').textContent = 'Recupero · ' + this.nome;
    clearInterval(this.intervallo);
    this.intervallo = setInterval(() => this.aggiorna(), 250);
    this.aggiorna();
  },

  aggiorna() {
    if (!this.fine) return;
    const restanti = Math.max(0, this.fine - Date.now());
    const s = Math.ceil(restanti / 1000);
    document.getElementById('timer-cifre').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    document.getElementById('timer-progresso').style.width = (restanti / this.durata * 100) + '%';
    const box = document.getElementById('timer');
    box.classList.toggle('finito', restanti === 0);

    if (restanti === 0 && !this.suonato) {
      this.suonato = true;
      this.salva();
      this.avvisa();
    }
    // dopo 30 secondi dalla fine nascondiamo il pannello da soli
    if (Date.now() - this.fine > 30000) this.ferma();
  },

  /* ----- Suono e vibrazione ----- */

  /* I browser permettono l'audio solo dopo un tocco dell'utente:
     per questo creiamo l'AudioContext quando premi ✓ sulla serie. */
  preparaAudio() {
    try {
      if (!this.audio) this.audio = new (window.AudioContext || window.webkitAudioContext)();
      if (this.audio.state === 'suspended') this.audio.resume();
    } catch (e) { /* audio non supportato */ }
  },

  avvisa() {
    if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
    if (!this.audio) return;
    // tre "bip" generati al volo con un oscillatore: niente file audio da scaricare
    const t0 = this.audio.currentTime;
    [0, 0.3, 0.6].forEach((dt, i) => {
      const osc = this.audio.createOscillator();
      const vol = this.audio.createGain();
      osc.frequency.value = i === 2 ? 1320 : 880;
      vol.gain.setValueAtTime(0.0001, t0 + dt);
      vol.gain.exponentialRampToValueAtTime(0.5, t0 + dt + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.25);
      osc.connect(vol).connect(this.audio.destination);
      osc.start(t0 + dt);
      osc.stop(t0 + dt + 0.26);
    });
  },

  init() {
    document.getElementById('timer-meno').onclick = () => this.aggiungi(-15);
    document.getElementById('timer-piu').onclick = () => this.aggiungi(15);
    document.getElementById('timer-salta').onclick = () => this.ferma();
    // quando torni nell'app (dopo blocco schermo o cambio app) ricalcoliamo subito
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { this.preparaAudio(); this.aggiorna(); }
    });
    this.ripristina();
  }
};
