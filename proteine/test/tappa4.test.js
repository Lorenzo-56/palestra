// Test della tappa 4: alimenti miei, pasti salvati, pesate, export/import, cancellazione, e il service worker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { costruisciAlimentoMio, linkSicuro, usiAlimento } from '../js/calcoli/alimenti.js';
import { vociDaPastoSalvato, totaliPasto, validaPastoSalvato } from '../js/calcoli/pasti.js';
import { conPesata } from '../js/calcoli/statistiche.js';
import { listaSpesa } from '../js/calcoli/spesa.js';
import { esportaJSON, importaJSON, datiVuoti, validaDati } from '../js/dati/schema.js';
import { cancellaTutto, salvaDati, caricaDati, CHIAVE, CHIAVE_COPIA } from '../js/dati/storage.js';
import { vicino, pollo, riso, trova } from './aiuti.js';

const campiOk = { nome: 'Barretta proteica', categoria: 'Dolci e snack', stato: 'confezionato', kcal: '370', proteine: '33', carboidrati: '30', grassi: '12', fibra: '', porzioneNome: '1 barretta', porzioneGrammi: '60', fonteTesto: '', fonteLink: '' };

// ---- alimenti miei -----------------------------------------------------------
test('alimento mio: legge i numeri all\'italiana e compila i campi del modello', () => {
  const r = costruisciAlimentoMio({ ...campiOk, kcal: '370,5', proteine: '33,0' }, { id: 'mio-1' });
  assert.ok(r.ok);
  assert.equal(r.alimento.kcal, 370.5);
  assert.equal(r.alimento.proteine, 33);
  assert.deepEqual(r.alimento.porzione, { nome: '1 barretta', grammi: 60 });
  assert.equal(r.alimento.verificato, false);
  assert.equal(r.alimento.fonte.testo, 'Inserito da me');
  assert.equal(r.alimento.id, 'mio-1');
  assert.equal('fibra' in r.alimento, false);   // fibra vuota: non si salva
});

test('alimento mio: errori per campo (nome mancante, numero non valido, stato sbagliato)', () => {
  const r = costruisciAlimentoMio({ ...campiOk, nome: ' ', proteine: 'abc', stato: 'fritto' });
  assert.equal(r.ok, false);
  assert.ok(r.errori.nome && r.errori.proteine && r.errori.stato);
  assert.equal(r.errori.kcal, undefined);
});

test('alimento mio: proteine + carboidrati + grassi oltre 100 g sono un errore', () => {
  const r = costruisciAlimentoMio({ ...campiOk, proteine: '60', carboidrati: '30', grassi: '20' });
  assert.equal(r.ok, false);
  assert.match(r.errori.proteine, /100 g/);
});

test('alimento mio: kcal che non tornano sono solo un AVVISO (si può salvare); 0 è un valore valido', () => {
  const r = costruisciAlimentoMio({ ...campiOk, kcal: '100' });   // attese ~ 4·33+4·30+9·12 = 360
  assert.ok(r.ok);
  assert.equal(r.avvisi.length, 1);
  const acqua = costruisciAlimentoMio({ nome: 'Acqua', categoria: 'Bevande', stato: 'confezionato', kcal: '0', proteine: '0', carboidrati: '0', grassi: '0' });
  assert.ok(acqua.ok); assert.deepEqual(acqua.avvisi, []);
});

test('alimento mio: la porzione vuole nome E grammi; il link solo http(s)', () => {
  assert.equal(costruisciAlimentoMio({ ...campiOk, porzioneNome: '', porzioneGrammi: '60' }).errori.porzioneNome !== undefined, true);
  assert.equal(costruisciAlimentoMio({ ...campiOk, porzioneNome: 'x', porzioneGrammi: '0' }).errori.porzioneGrammi !== undefined, true);
  assert.equal(costruisciAlimentoMio({ ...campiOk, fonteLink: 'javascript:alert(1)' }).errori.fonteLink !== undefined, true);
  assert.equal(costruisciAlimentoMio({ ...campiOk, fonteLink: 'https://esempio.it/p' }).alimento.fonte.link, 'https://esempio.it/p');
  assert.equal(linkSicuro('javascript:alert(1)'), null);
  assert.equal(linkSicuro('data:text/html,<b>'), null);
  assert.equal(linkSicuro('non è un link'), null);
});

test('usiAlimento conta voci di diario e pasti che usano l\'alimento', () => {
  const u = usiAlimento('pollo', {
    diario: [{ alimentoId: 'pollo' }, { alimentoId: 'riso' }, { alimentoId: 'pollo' }],
    pastiSalvati: [{ voci: [{ alimentoId: 'pollo' }, { alimentoId: 'riso' }] }, { voci: [{ alimentoId: 'riso' }] }],
  });
  assert.deepEqual(u, { voci: 2, pasti: 1 });
});

// ---- pasti salvati ----------------------------------------------------------------
const pasto = { id: 'p1', nome: 'Pollo e riso', voci: [{ alimentoId: 'pollo', grammi: 150 }, { alimentoId: 'riso', grammi: 80 }] };

test('aggiungere un pasto al diario: una voce per alimento, quantità scalate dal fattore', () => {
  let n = 0;
  const voci = vociDaPastoSalvato(pasto, { data: '2026-12-09', pasto: 'pranzo', fattore: 1.5, nuovoId: () => `id${++n}` });
  assert.deepEqual(voci, [
    { id: 'id1', data: '2026-12-09', pasto: 'pranzo', alimentoId: 'pollo', grammi: 225 },
    { id: 'id2', data: '2026-12-09', pasto: 'pranzo', alimentoId: 'riso', grammi: 120 },
  ]);
  assert.equal(pasto.voci[0].grammi, 150);   // il pasto salvato non cambia
});

test('totali di un pasto: 150 g di pollo + 80 g di riso, e con fattore 2', () => {
  const t = totaliPasto(pasto, trova).totali;
  vicino(t.proteine, 23.3 * 1.5 + 6.7 * 0.8);                  // 34,95 + 5,36 = 40,31
  vicino(totaliPasto(pasto, trova, 2).totali.proteine, 2 * (23.3 * 1.5 + 6.7 * 0.8));
  assert.deepEqual(totaliPasto({ voci: [{ alimentoId: 'fantasma', grammi: 100 }] }, trova).sconosciuti, ['fantasma']);
});

test('validaPastoSalvato: nome obbligatorio e non duplicato, almeno una voce', () => {
  assert.equal(validaPastoSalvato('  ', pasto.voci).campo, 'nome');
  assert.equal(validaPastoSalvato('pollo E riso', pasto.voci, ['Pollo e riso']).ok, false);
  assert.equal(validaPastoSalvato('Nuovo', []).campo, 'voci');
  const ok = validaPastoSalvato('  Nuovo ', pasto.voci);
  assert.ok(ok.ok); assert.equal(ok.pasto.nome, 'Nuovo');
});

// ---- pesate ----------------------------------------------------------------------------
test('una pesata per giorno: la nuova sostituisce la vecchia e la lista resta ordinata', () => {
  const a = conPesata([{ data: '2026-12-05', peso: 70 }], '2026-12-03', 71);
  assert.deepEqual(a.map(p => p.data), ['2026-12-03', '2026-12-05']);
  const b = conPesata(a, '2026-12-05', 69.5);
  assert.deepEqual(b, [{ data: '2026-12-03', peso: 71 }, { data: '2026-12-05', peso: 69.5 }]);
  assert.throws(() => conPesata([], '2026-12-05', 5), RangeError);
  assert.equal(a.length, 2);   // l'originale non è stato modificato
});

// ---- piano e lista della spesa con un caso concreto -----------------------------------------
test('spesa: due pasti pianificati con l\'ingrediente in comune si sommano (150·1 + 150·2 = 450 g)', () => {
  const piano = [{ data: '2026-12-09', pastoId: 'p1', fattore: 1 }, { data: '2026-12-11', pastoId: 'p1', fattore: 2 }];
  const { voci } = listaSpesa(piano, [pasto], '2026-12-09');
  assert.deepEqual(voci, [{ alimentoId: 'pollo', grammi: 450 }, { alimentoId: 'riso', grammi: 240 }]);
});

// ---- export / import --------------------------------------------------------------------------
function datiConTutto() {
  const d = datiVuoti();
  d.profilo.peso = 70; d.profilo.eta = 25;
  d.preferiti = ['pollo'];
  d.diario = [{ id: 'v1', data: '2026-12-08', pasto: 'pranzo', alimentoId: 'pollo', grammi: 150 }];
  d.pastiSalvati = [pasto];
  d.alimentiMiei = [{ ...costruisciAlimentoMio(campiOk, { id: 'mio-1' }).alimento }];
  d.pesate = [{ data: '2026-12-08', peso: 70.5 }];
  d.piano = [{ data: '2026-12-09', pastoId: 'p1', fattore: 1 }];
  d.spesa = { spuntati: ['pollo'] };
  return d;
}

test('export → import restituisce gli stessi dati (andata e ritorno)', () => {
  const d = datiConTutto();
  assert.deepEqual(validaDati(d).errori, []);
  const r = importaJSON(esportaJSON(d), { idUfficiali: ['pollo', 'riso'] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.deepEqual(r.dati, d);
});

test('l\'export contiene schemaVersion ed è leggibile (indentato)', () => {
  const testo = esportaJSON(datiVuoti());
  assert.match(testo, /"schemaVersion": 1/);
  assert.match(testo, /\n  "profilo"/);
});

test('import di file sbagliati: errore chiaro, nessun dato in uscita', () => {
  const casi = {
    'non è JSON': 'ciao {',
    'è una lista': '[1,2]',
    'senza schemaVersion (es. app allenamenti)': JSON.stringify({ schede: [], storico: [] }),
    'versione futura': JSON.stringify({ ...datiVuoti(), schemaVersion: 99 }),
  };
  for (const [nome, testo] of Object.entries(casi)) {
    const r = importaJSON(testo);
    assert.equal(r.ok, false, nome);
    assert.ok(r.errori.length >= 1 && r.errori.every(e => typeof e === 'string' && e.length > 5), nome);
    assert.equal('dati' in r, false, nome);
  }
  const d = datiConTutto(); d.diario[0].grammi = -5; d.pesate[0].data = '2026-13-45';
  const r = importaJSON(JSON.stringify(d));
  assert.equal(r.ok, false);
  assert.ok(r.errori.some(e => e.startsWith('diario[0].grammi')) && r.errori.some(e => e.startsWith('pesate[0].data')));
});

test('import: un alimento mio con link "javascript:" viene rifiutato', () => {
  const d = datiConTutto(); d.alimentiMiei[0].fonte.link = 'javascript:alert(1)';
  const r = importaJSON(JSON.stringify(d));
  assert.equal(r.ok, false);
  assert.ok(r.errori.some(e => e.includes('fonte.link')));
});

// ---- cancellare tutto ------------------------------------------------------------------------------
function archivioFinto() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m };
}

test('cancellaTutto rimuove i dati E la copia di sicurezza; poi si riparte da vuoto', () => {
  const arc = archivioFinto();
  salvaDati(datiConTutto(), arc);
  arc.setItem(CHIAVE_COPIA, 'vecchia copia');
  assert.ok(cancellaTutto(arc).ok);
  assert.equal(arc.getItem(CHIAVE), null);
  assert.equal(arc.getItem(CHIAVE_COPIA), null);
  const r = caricaDati(arc);
  assert.deepEqual(r.dati, datiVuoti());
  assert.equal(r.avviso, null);
});

// ---- PWA: il service worker deve conoscere TUTTI i file dell'app --------------------------------------
test('sw.js: la lista dei file da salvare offline coincide con i file veri', () => {
  const radice = new URL('..', import.meta.url);
  const sw = readFileSync(new URL('sw.js', radice), 'utf8');
  const blocco = sw.match(/const FILE_APP = \[([\s\S]*?)\];/);
  assert.ok(blocco, 'non trovo FILE_APP in sw.js');
  const senzaCommenti = blocco[1].replace(/^\s*\/\/.*$/gm, '');   // le righe di commento possono contenere apostrofi
  const elencati = [...senzaCommenti.matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => !f.startsWith('http') && f !== './');
  const ls = (dir, est) => readdirSync(new URL(dir, radice), { recursive: true }).filter(f => est.some(e => f.endsWith(e))).map(f => dir + f.replaceAll('\\', '/'));
  const veri = [...ls('js/', ['.js']), ...ls('css/', ['.css']), ...ls('icons/', ['.png', '.svg']), 'data/alimenti.json', 'index.html', 'manifest.json'];
  for (const f of veri) assert.ok(elencati.includes(f), `manca in sw.js: ${f}`);
  for (const f of elencati) assert.ok(existsSync(new URL(f, radice)), `sw.js elenca un file che non esiste: ${f}`);
});

test('manifest.json: icone esistenti e campi essenziali', () => {
  const radice = new URL('..', import.meta.url);
  const m = JSON.parse(readFileSync(new URL('manifest.json', radice), 'utf8'));
  assert.equal(m.lang, 'it');
  assert.equal(m.display, 'standalone');
  assert.ok(m.icons.some(i => i.sizes === '192x192') && m.icons.some(i => i.sizes === '512x512'));
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src, radice)), `icona mancante: ${i.src}`);
});
