// =====================================================================
// verifica-db.js — controllo di coerenza automatico su data/alimenti.json
//
// Uso (dalla cartella proteine/):   node tools/verifica-db.js
// Esce con codice 1 se trova anche un solo errore (utile da lanciare
// prima di pubblicare). Non modifica nessun file.
// =====================================================================
import { readFileSync } from 'node:fs';
import { controllaCoerenza, controllaScheda } from '../js/calcoli/coerenza.js';

const db = JSON.parse(readFileSync(new URL('../data/alimenti.json', import.meta.url), 'utf8'));
const categorie = [...new Set(db.alimenti.map(a => a.categoria))];
let errori = 0;
const ids = new Set();

for (const a of db.alimenti) {
  const problemi = [...controllaCoerenza(a).errori, ...controllaScheda(a, categorie)];
  if (ids.has(a.id)) problemi.push('id duplicato');
  ids.add(a.id);
  if (!a.verificato) problemi.push('nel database ufficiale ci devono essere solo alimenti verificati');
  if (a.fonte && !/^https:\/\//.test(a.fonte.link)) problemi.push('il link della fonte deve iniziare con https://');
  if (problemi.length) { errori += problemi.length; console.error(`✗ ${a.id}: ${problemi.join('; ')}`); }
}

console.log(`${db.alimenti.length} alimenti controllati, ${categorie.length} categorie, ${errori} errori.`);
process.exit(errori ? 1 : 0);
