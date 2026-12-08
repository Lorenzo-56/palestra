import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datiVuoti, migra, MIGRAZIONI, SCHEMA_VERSION, validaDati, importaJSON } from '../js/dati/schema.js';

// ---- Migrazione ------------------------------------------------------------
test('dati senza versione (v0) → ultima versione, riempiendo i campi mancanti e mantenendo quelli presenti', () => {
  const vecchi = { profilo: { peso: 70, obiettivi: { kcal: 2500 } }, diario: [] };
  const r = migra(vecchi);
  assert.equal(r.ok, true);
  assert.equal(r.dati.schemaVersion, SCHEMA_VERSION);
  assert.equal(r.dati.profilo.peso, 70);
  assert.equal(r.dati.profilo.obiettivi.kcal, 2500);     // tenuto
  assert.equal(r.dati.profilo.obiettivi.gPerKgMin, 1.4); // riempito col predefinito
  assert.deepEqual(r.dati.pastiSalvati, []);             // collezione mancante creata
  assert.equal(vecchi.schemaVersion, undefined);         // l'originale non è stato toccato
});

test('i dati già all\'ultima versione restano uguali', () => {
  const d = datiVuoti();
  assert.deepEqual(migra(d).dati, d);
});

test('più migrazioni vengono applicate in ordine (1 → 2 → 3)', () => {
  const fittizie = {
    1: d => ({ ...d, passo1: true }),
    2: d => ({ ...d, passo2: d.passo1 === true }),   // dimostra che il passo 1 è già stato fatto
  };
  const r = migra({ schemaVersion: 1 }, fittizie, 3);
  assert.deepEqual(r.dati, { schemaVersion: 3, passo1: true, passo2: true });
});

test('dati di una versione più recente: errore chiaro, nessuna perdita silenziosa', () => {
  const r = migra({ schemaVersion: SCHEMA_VERSION + 1 });
  assert.equal(r.ok, false);
  assert.match(r.errore, /più recente/);
});

test('migrazione mancante o versione assurda: errore', () => {
  assert.equal(migra({ schemaVersion: 1 }, {}, 2).ok, false);
  assert.equal(migra({ schemaVersion: 'uno' }).ok, false);
  assert.equal(migra({ schemaVersion: -1 }).ok, false);
  assert.equal(migra([1, 2]).ok, false);
  assert.equal(migra(null).ok, false);
});

// ---- Validazione e import ----------------------------------------------------
const valido = () => {
  const d = datiVuoti();
  d.profilo.peso = 70;
  d.diario.push({ id: 'v1', data: '2026-12-08', pasto: 'pranzo', alimentoId: 'petto-di-pollo-crudo', grammi: 150 });
  d.pastiSalvati.push({ id: 'p1', nome: 'Pollo', voci: [{ alimentoId: 'petto-di-pollo-crudo', grammi: 150 }] });
  d.piano.push({ data: '2026-12-09', pastoId: 'p1', fattore: 1 });
  d.pesate.push({ data: '2026-12-08', peso: 70.4 });
  return d;
};
const importa = d => importaJSON(JSON.stringify(d));

test('dati vuoti e dati validi: l\'import riesce e restituisce gli stessi dati', () => {
  assert.equal(validaDati(datiVuoti()).errori.length, 0);
  const d = valido();
  const r = importa(d);
  assert.equal(r.ok, true);
  assert.deepEqual(r.dati, d);
});

test('file che non è JSON → errore chiaro, nessun dato', () => {
  const r = importaJSON('questo non è json {{{');
  assert.equal(r.ok, false);
  assert.match(r.errori[0], /non è un JSON valido/);
  assert.equal('dati' in r, false);
});

test('JSON ma non un oggetto (elenco, numero, null) → errore', () => {
  for (const t of ['[1,2,3]', '42', 'null', '"ciao"']) assert.equal(importaJSON(t).ok, false, t);
});

test('JSON di un\'altra app (senza schemaVersion) → rifiutato, non riempito di valori predefiniti', () => {
  const r = importaJSON(JSON.stringify({ schede: { lunedi: [] }, allenamenti: [] }));
  assert.equal(r.ok, false);
  assert.match(r.errori[0], /schemaVersion/);
});

test('versione dal futuro → errore', () => {
  assert.equal(importa({ ...valido(), schemaVersion: 99 }).ok, false);
});

test('errori nei campi: messaggio con il percorso del campo sbagliato', () => {
  const d = valido();
  d.diario[0].grammi = -5;
  d.diario[0].pasto = 'merenda';
  d.diario[0].data = '2026-02-30';
  d.pesate[0].peso = 'tanto';
  const r = importa(d);
  assert.equal(r.ok, false);
  const testo = r.errori.join('\n');
  assert.match(testo, /diario\[0\]\.grammi/);
  assert.match(testo, /diario\[0\]\.pasto/);
  assert.match(testo, /diario\[0\]\.data/);
  assert.match(testo, /pesate\[0\]\.peso/);
});

test('troppi errori: se ne mostrano pochi e si dice quanti altri ce ne sono', () => {
  const d = valido();
  d.diario = Array.from({ length: 30 }, (_, i) => ({ id: 'x' + i, data: 'ieri', pasto: 'pranzo', alimentoId: 'a', grammi: 10 }));
  const r = importa(d);
  assert.equal(r.ok, false);
  assert.ok(r.errori.length <= 9);
  assert.match(r.errori.at(-1), /altri \d+ errori/);
});

test('profilo fuori scala (peso 5 kg, sesso "x") → errore', () => {
  const d = valido();
  d.profilo.peso = 5; d.profilo.sesso = 'x';
  const t = importa(d).errori.join('\n');
  assert.match(t, /profilo\.peso/); assert.match(t, /profilo\.sesso/);
});

test('id doppi e collezioni che non sono elenchi → errore', () => {
  const d = valido();
  d.diario.push({ ...d.diario[0] });
  assert.match(importa(d).errori.join('\n'), /id duplicato/);
  const e = valido(); e.diario = 'niente';
  assert.match(importa(e).errori.join('\n'), /diario: deve essere un elenco/);
});

test('alimenti miei: id senza "mio-" o macro oltre 100 g → errore; kcal che non tornano → solo avviso', () => {
  const mio = { id: 'mio-skyr', nome: 'Skyr', categoria: 'Latticini', stato: 'confezionato', kcal: 63, proteine: 11, carboidrati: 4, grassi: 0.2 };
  const buono = valido(); buono.alimentiMiei.push(mio);
  assert.equal(importa(buono).ok, true);

  const senzaPrefisso = valido(); senzaPrefisso.alimentiMiei.push({ ...mio, id: 'skyr' });
  assert.match(importa(senzaPrefisso).errori.join('\n'), /mio-/);

  const troppo = valido(); troppo.alimentiMiei.push({ ...mio, proteine: 70, carboidrati: 50 });
  assert.match(importa(troppo).errori.join('\n'), /superano 100 g/);

  const kcalStrane = valido(); kcalStrane.alimentiMiei.push({ ...mio, kcal: 400 });
  const r = importa(kcalStrane);
  assert.equal(r.ok, true);
  assert.match(r.avvisi.join('\n'), /kcal non tornano/);
});

test('riferimenti a alimenti o pasti inesistenti: avviso (non errore)', () => {
  const d = valido();
  d.diario[0].alimentoId = 'non-esiste';
  d.piano[0].pastoId = 'fantasma';
  const r = importaJSON(JSON.stringify(d), { idUfficiali: ['petto-di-pollo-crudo'] });
  assert.equal(r.ok, true);
  assert.equal(r.avvisi.length, 2);
});

test('MIGRAZIONI ha una funzione per ogni versione precedente all\'ultima', () => {
  for (let v = 0; v < SCHEMA_VERSION; v++) assert.equal(typeof MIGRAZIONI[v], 'function', `manca ${v}→${v + 1}`);
});
