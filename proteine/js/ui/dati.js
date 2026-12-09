// =====================================================================
// dati.js — backup, ripristino e cancellazione dei dati.
//
// Regola d'oro dell'import: i dati attuali si toccano SOLO se il file è valido E l'utente
// conferma. Qualunque errore → messaggio chiaro e nessuna modifica.
// =====================================================================
import { h, mostra, toast } from './dom.js';
import { stato, sostituisciDati } from './stato.js';
import { chiediConferma } from './conferma.js';
import { esportaJSON, importaJSON, datiVuoti } from '../dati/schema.js';
import { cancellaTutto } from '../dati/storage.js';
import { oggi } from './stato.js';

const MAX_BYTE = 5 * 1024 * 1024;   // un backup vero pesa poche decine di KB: oltre 5 MB non è un nostro file

/** Scarica un testo come file. Si crea un indirizzo temporaneo per il Blob, si "clicca" un link invisibile, poi lo si libera. */
function scarica(nomeFile, testo) {
  const url = URL.createObjectURL(new Blob([testo], { type: 'application/json' }));
  const a = h('a', { href: url, download: nomeFile });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const riassunto = d => `${d.diario.length} voci di diario, ${d.pastiSalvati.length} pasti salvati, ${d.alimentiMiei.length} alimenti miei, ${d.pesate.length} pesate`;

export function renderDati(contenitore) {
  const esito = h('div', { 'aria-live': 'polite', id: 'esito-import' });

  async function importa(file) {
    mostra(esito);
    if (!file) return;
    if (file.size > MAX_BYTE) { mostraErrori(['Il file è troppo grande per essere un backup di questa app.']); return; }
    let testo;
    try { testo = await file.text(); } catch { mostraErrori(['Non riesco a leggere il file.']); return; }
    const r = importaJSON(testo, { idUfficiali: stato.catalogo.idUfficiali });
    if (!r.ok) { mostraErrori(r.errori); return; }
    const si = await chiediConferma({
      titolo: 'Sostituire i dati attuali?', conferma: 'Sostituisci', pericolo: true,
      messaggio: [
        h('p', {}, `Il file contiene: ${riassunto(r.dati)}.`),
        h('p', {}, `Adesso nell'app ci sono: ${riassunto(stato.dati)}. Importando, i dati attuali vengono sostituiti (non uniti).`),
        r.avvisi.length > 0 && h('p', { class: 'piccolo' }, `Nota: ${r.avvisi.length} avvisi, per esempio "${r.avvisi[0]}"`),
      ],
    });
    if (!si) { mostra(esito, h('p', { class: 'piccolo' }, 'Import annullato: nessun dato è stato modificato.')); return; }
    sostituisciDati(r.dati);
    toast('Dati importati.');
  }

  function mostraErrori(errori) {
    mostra(esito, h('div', { class: 'errore-blocco', role: 'alert' },
      h('p', {}, h('strong', {}, 'Non ho importato nulla: ') , 'il file non è valido e i tuoi dati non sono stati toccati.'),
      h('ul', {}, errori.map(e => h('li', {}, e)))));
  }

  const inputFile = h('input', { id: 'file-import', type: 'file', accept: '.json,application/json', onchange: async e => { await importa(e.target.files[0]); e.target.value = ''; } });

  async function azzera() {
    const si = await chiediConferma({
      titolo: 'Cancellare tutti i dati?', conferma: 'Cancella tutto', pericolo: true,
      messaggio: [h('p', {}, `Verranno eliminati: ${riassunto(stato.dati)}, il profilo e i preferiti. Non si può annullare.`),
        h('p', {}, 'Se non hai ancora fatto un backup, annulla e premi prima "Scarica il backup".')],
    });
    if (!si) return;
    cancellaTutto();
    sostituisciDati(datiVuoti());
    toast('Tutti i dati sono stati cancellati.');
  }

  mostra(contenitore,
    h('h2', { style: { margin: '6px 0 4px' } }, 'Dati e backup'),
    !stato.persistente && h('p', { class: 'avviso-stato' }, 'Il browser non permette di salvare i dati qui: quello che inserisci andrà perso alla chiusura. Scarica un backup per non perderlo.'),
    h('section', { class: 'card', 'aria-labelledby': 'tit-export' },
      h('h3', { id: 'tit-export' }, 'Scarica il backup'),
      h('p', { class: 'piccolo' }, 'I tuoi dati stanno solo in questo browser, su questo dispositivo. Il backup è un file JSON: serve per non perderli o per portarli su un altro dispositivo (con "Importa").'),
      h('p', { class: 'piccolo' }, `Ora: ${riassunto(stato.dati)}.`),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: () => { scarica(`proteine-${oggi()}.json`, esportaJSON(stato.dati)); toast('Backup scaricato.'); } }, 'Scarica il backup')),
    h('section', { class: 'card', 'aria-labelledby': 'tit-import' },
      h('h3', { id: 'tit-import' }, 'Importa un backup'),
      h('p', { class: 'piccolo' }, 'Scegli un file creato da questa app. Prima controllo che sia valido; se non lo è, non cambia niente.'),
      h('div', { class: 'campo' }, h('label', { for: 'file-import' }, 'File di backup (.json)'), inputFile),
      esito),
    h('section', { class: 'card', 'aria-labelledby': 'tit-azzera' },
      h('h3', { id: 'tit-azzera' }, 'Cancella tutti i dati'),
      h('p', { class: 'piccolo' }, 'Elimina diario, pasti, alimenti miei, pesate, piano e profilo da questo dispositivo. Il database degli alimenti dell\'app non viene toccato.'),
      h('button', { type: 'button', class: 'btn btn-pericolo', onclick: azzera }, 'Cancella tutto…')),
    h('p', { class: 'piccolo' }, h('a', { href: '#/profilo' }, '‹ Torna al Profilo')));
}
