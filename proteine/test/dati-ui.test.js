// Test delle parti "senza interfaccia" usate dalla schermata Oggi: ricerca, catalogo, salvataggio, pasto suggerito.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cercaAlimenti, normalizza } from '../js/calcoli/ricerca.js';
import { creaCatalogo } from '../js/dati/catalogo.js';
import { caricaDati, salvaDati, CHIAVE, CHIAVE_COPIA, nuovoId } from '../js/dati/storage.js';
import { datiVuoti } from '../js/dati/schema.js';
import { pastoSuggerito } from '../js/calcoli/pasti.js';
import { etichettaAlimento } from '../js/calcoli/formato.js';

const a = (id, nome, stato = 'crudo', categoria = 'Carne') => ({ id, nome, stato, categoria });
const LISTA = [
  a('riso-c', 'Riso brillato', 'cotto', 'Cereali, pasta e pane'), a('riso-r', 'Riso brillato', 'crudo', 'Cereali, pasta e pane'),
  a('pollo-r', 'Petto di pollo'), a('pollo-c', 'Petto di pollo', 'cotto'), a('caffe', 'Caffè', 'confezionato', 'Bevande'),
  a('pasta', 'Pasta di semola', 'crudo', 'Cereali, pasta e pane'),
];
const ids = l => l.map(x => x.id);

// ---- ricerca ----------------------------------------------------------------
test('normalizza toglie accenti e maiuscole', () => assert.equal(normalizza('  Caffè PÂTÉ '), 'caffe pate'));

test('cerca per nome senza badare ad accenti e maiuscole; tutte le parole devono comparire', () => {
  assert.deepEqual(ids(cercaAlimenti({ alimenti: LISTA, testo: 'CAFFE' })), ['caffe']);
  assert.deepEqual(ids(cercaAlimenti({ alimenti: LISTA, testo: 'riso cotto' })), ['riso-c']);   // la parola "cotto" è nello stato
  assert.deepEqual(ids(cercaAlimenti({ alimenti: LISTA, testo: 'xyz' })), []);
});

test('senza testo: preferiti, poi recenti (il più recente per primo), poi alfabetico', () => {
  const r = cercaAlimenti({ alimenti: LISTA, preferiti: ['pasta'], recenti: ['caffe', 'riso-r'] });
  assert.deepEqual(ids(r).slice(0, 3), ['pasta', 'caffe', 'riso-r']);
  assert.deepEqual(ids(r).slice(3), ['pollo-c', 'pollo-r', 'riso-c']);   // alfabetico: stesso nome → cotto prima di crudo
});

test('un preferito che è anche recente conta come preferito', () => {
  const r = cercaAlimenti({ alimenti: LISTA, preferiti: ['riso-r'], recenti: ['riso-r', 'caffe'] });
  assert.deepEqual(ids(r).slice(0, 2), ['riso-r', 'caffe']);
});

test('con il testo, i nomi che iniziano con la parola vengono prima', () => {
  const lista = [a('x1', 'Tonno sott\'olio'), a('x2', 'Pasta al tonno'), a('x3', 'Tonno')];
  assert.deepEqual(ids(cercaAlimenti({ alimenti: lista, testo: 'tonno' })), ['x3', 'x1', 'x2']);
});

test('filtro per categoria e limite', () => {
  assert.deepEqual(ids(cercaAlimenti({ alimenti: LISTA, categoria: 'Bevande' })), ['caffe']);
  assert.equal(cercaAlimenti({ alimenti: LISTA, limite: 2 }).length, 2);
});

test('con il database vero: "pollo" trova il petto crudo e cotto', () => {
  const db = JSON.parse(readFileSync(new URL('../data/alimenti.json', import.meta.url), 'utf8')).alimenti;
  const r = cercaAlimenti({ alimenti: db, testo: 'petto pollo' });
  assert.ok(r.some(x => x.id === 'petto-di-pollo-crudo') && r.some(x => x.id === 'petto-di-pollo-cotto'));
});

// ---- catalogo -------------------------------------------------------------------
test('catalogo: trova per id in ufficiali e miei', () => {
  const c = creaCatalogo([{ id: 'u1' }], [{ id: 'mio-1' }]);
  assert.equal(c.trova('u1').id, 'u1');
  assert.equal(c.trova('mio-1').id, 'mio-1');
  assert.equal(c.trova('boh'), undefined);
  assert.equal(c.tutti.length, 2);
  assert.deepEqual([...c.idUfficiali], ['u1']);
});

// ---- salvataggio (con un archivio finto in memoria) ---------------------------------
function archivioFinto(iniziale = {}) {
  const m = new Map(Object.entries(iniziale));
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}

test('prima apertura: dati vuoti, nessun avviso', () => {
  const r = caricaDati(archivioFinto());
  assert.equal(r.avviso, null);
  assert.deepEqual(r.dati, datiVuoti());
});

test('salva e ricarica: i dati tornano identici', () => {
  const arch = archivioFinto();
  const d = datiVuoti();
  d.profilo.peso = 70;
  d.diario.push({ id: 'v1', data: '2026-12-08', pasto: 'pranzo', alimentoId: 'petto-di-pollo-crudo', grammi: 150 });
  assert.deepEqual(salvaDati(d, arch), { ok: true });
  assert.deepEqual(caricaDati(arch).dati, d);
});

test('dati rovinati: avviso chiaro, copia di sicurezza del testo originale, diario vuoto', () => {
  const arch = archivioFinto({ [CHIAVE]: '{non è json' });
  const r = caricaDati(arch);
  assert.match(r.avviso, /copia di sicurezza/);
  assert.deepEqual(r.dati, datiVuoti());
  assert.equal(arch._m.get(CHIAVE_COPIA), '{non è json');
});

test('dati con valori impossibili (grammi negativi): trattati come rovinati, non caricati', () => {
  const d = datiVuoti();
  d.diario.push({ id: 'v1', data: '2026-12-08', pasto: 'pranzo', alimentoId: 'x', grammi: -5 });
  const arch = archivioFinto({ [CHIAVE]: JSON.stringify(d) });
  const r = caricaDati(arch);
  assert.match(r.avviso, /non erano leggibili/);
  assert.equal(r.dati.diario.length, 0);
});

test('dati di una versione futura: non vengono sovrascritti, si fa la copia', () => {
  const testo = JSON.stringify({ ...datiVuoti(), schemaVersion: 99 });
  const arch = archivioFinto({ [CHIAVE]: testo });
  assert.match(caricaDati(arch).avviso, /più recente/);
  assert.equal(arch._m.get(CHIAVE_COPIA), testo);
});

test('localStorage assente o pieno: nessuna eccezione, solo un messaggio', () => {
  assert.equal(caricaDati(null).persistente, false);
  assert.equal(salvaDati(datiVuoti(), null).ok, false);
  const pieno = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  const r = salvaDati(datiVuoti(), pieno);
  assert.equal(r.ok, false);
  assert.match(r.errore, /memoria/);
});

test('nuovoId: univoci', () => {
  const s = new Set(Array.from({ length: 1000 }, nuovoId));
  assert.equal(s.size, 1000);
});

// ---- piccole regole -------------------------------------------------------------------
test('pasto suggerito dall\'ora', () => {
  assert.deepEqual([7, 12, 16, 21, 0].map(pastoSuggerito), ['colazione', 'pranzo', 'spuntino', 'cena', 'colazione']);
});

test('etichetta: il nome ha sempre lo stato accanto', () => {
  assert.equal(etichettaAlimento({ nome: 'Petto di pollo', stato: 'crudo' }), 'Petto di pollo, crudo');
});
