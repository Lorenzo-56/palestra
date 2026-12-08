// =====================================================================
// costruisci-db.js — da tools/candidati.json a data/alimenti.json + DA_VERIFICARE.md
//
// Uso (dalla cartella proteine/):   node tools/costruisci-db.js
//
// candidati.json contiene i valori LETTI dalle schede CREA (non scritti a
// memoria). Questo script è il "filtro": tiene nel database ufficiale solo
// gli alimenti che superano il controllo di coerenza e manda gli altri in
// DA_VERIFICARE.md insieme al motivo.
// =====================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { controllaCoerenza, controllaScheda, kcalAttese } from '../js/calcoli/coerenza.js';

const leggi = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const candidati = leggi('./candidati.json');
const nonTrovati = leggi('./non-trovati.json');

const CATEGORIE = [...new Set(candidati.alimenti.map(a => a.categoria))];
const ok = [];
const scartati = [];

for (const c of candidati.alimenti) {
  const { letto, ...alimento } = c;              // "letto" serve solo al report, non al database
  const esito = controllaCoerenza(alimento);
  const errScheda = controllaScheda(alimento, CATEGORIE);
  const errori = [...esito.errori, ...errScheda];
  if (errori.length === 0) ok.push({ ...alimento, verificato: true });
  else scartati.push({ c, errori });
}

// ids unici (un id doppio romperebbe il diario)
const visti = new Set();
for (const a of ok) { if (visti.has(a.id)) throw new Error('id duplicato: ' + a.id); visti.add(a.id); }

const db = {
  schemaVersion: 1,
  consultazione: candidati.consultazione,
  fonteGenerale: 'CREA – Tabelle di composizione degli alimenti (https://www.alimentinutrizione.it/tabelle-nutrizionali/)',
  nota: 'Valori per 100 g di parte edibile. "verificato" = valori letti dalla scheda della fonte indicata e coerenti con 4P+4C+9G (±10%) e P+C+G ≤ 100 g.',
  alimenti: ok,
};
writeFileSync(new URL('../data/alimenti.json', import.meta.url), JSON.stringify(db, null, 1) + '\n');

// ---- DA_VERIFICARE.md ------------------------------------------------
const righe = [];
righe.push('# Alimenti da verificare', '');
righe.push('Questi alimenti **non** sono nel database ufficiale (`data/alimenti.json`).');
righe.push('Il file è generato da `node tools/costruisci-db.js`: non modificare a mano la parte automatica.', '');
righe.push(`## 1. Scartati dal controllo di coerenza (${scartati.length})`, '');
righe.push('Valori letti dalla fonte, ma kcal ≈ 4P+4C+9G (±10%) o P+C+G ≤ 100 g non tornano. ' +
  'Non li ho "aggiustati": finché non si capisce da dove viene lo scostamento restano fuori.', '');
if (scartati.length === 0) righe.push('_Nessuno._', '');
else {
  righe.push('| Codice CREA | Alimento | P / C / G / kcal letti | Fibra (g) | kcal "in più" per g di fibra | Motivo |', '|---|---|---|---|---|---|');
  for (const { c, errori } of scartati) {
    const l = c.letto;
    // Quante kcal mancano alla formula 4P+4C+9G, divise per i grammi di fibra:
    // se il numero è simile per tutti (~1,5-2), la causa è la fibra.
    const fibra = Number(l.fibra);
    const extra = Number.isFinite(fibra) && fibra > 0 ? ((c.kcal - kcalAttese(c)) / fibra).toFixed(2).replace('.', ',') : 'n/d';
    righe.push(`| [${l.codice}](${c.fonte.link}) | ${l.nomeFonte} | ${l.proteine} / ${l.carboidrati} / ${l.grassi} / ${l.kcal} | ${l.fibra ?? 'n/d'} | ${extra} | ${errori.join('; ')} |`);
  }
  righe.push('');
  righe.push('**Probabile causa (osservata sui numeri, non una stima mia):** le Tabelle CREA calcolano le kcal includendo l\'energia della fibra (circa 1,5-2 kcal per grammo), mentre la formula 4P+4C+9G non la conta. ' +
    'Negli alimenti con molta fibra e poche calorie (verdure, legumi cotti) la differenza supera il 10%. ' +
    'Il valore sulla fonte probabilmente è corretto; è il controllo che per questi alimenti è troppo rigido. Decisione da prendere insieme: tenerli fuori, oppure estendere la formula a 4P+4C+9G+2·fibra.', '');
}
righe.push(`## 2. Non trovati o non verificabili (${nonTrovati.length})`, '');
righe.push('Alimenti utili a chi si allena che non ho potuto verificare su una fonte autorevole.', '');
righe.push('| Alimento | Motivo |', '|---|---|');
for (const n of nonTrovati) righe.push(`| ${n.nome} | ${n.motivo} |`);
righe.push('');
writeFileSync(new URL('../DA_VERIFICARE.md', import.meta.url), righe.join('\n'));

console.log(`Candidati: ${candidati.alimenti.length} | nel database: ${ok.length} | scartati: ${scartati.length}`);
for (const { c, errori } of scartati) console.log(` - ${c.letto.codice} ${c.letto.nomeFonte}: ${errori.join('; ')}`);
