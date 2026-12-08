import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serieGiornaliera, riepilogoSerie, seriePeso, mediaPeso } from '../js/calcoli/statistiche.js';
import { listaSpesa } from '../js/calcoli/spesa.js';
import { vicino, pollo, riso, trova } from './aiuti.js';

// Diario di 7 giorni (dal 2 all'8 dicembre) con dati solo il 3, il 5 e l'8.
const diario = [
  { id: '1', data: '2026-12-03', pasto: 'pranzo', alimentoId: 'pollo', grammi: 100 },   // 23,3 g di proteine
  { id: '2', data: '2026-12-05', pasto: 'pranzo', alimentoId: 'pollo', grammi: 300 },   // 69,9 g
  { id: '3', data: '2026-12-08', pasto: 'cena', alimentoId: 'pollo', grammi: 400 },     // 93,2 g
];

test('giorni senza dati: proteine null (NON zero) e haDati false', () => {
  const s = serieGiornaliera({ diario, trova, finoA: '2026-12-08', giorni: 7, proteineMin: 60 });
  assert.equal(s.length, 7);
  assert.deepEqual(s.map(g => g.haDati), [false, true, false, true, false, false, true]);
  assert.equal(s[0].proteine, null);
  assert.equal(s[0].obiettivoRaggiunto, null);
  vicino(s[1].proteine, 23.3);
});

test('media sui soli giorni con dati: (23,3 + 69,9 + 93,2) / 3, non diviso 7', () => {
  const r = riepilogoSerie(serieGiornaliera({ diario, trova, finoA: '2026-12-08', giorni: 7, proteineMin: 60 }));
  assert.equal(r.giorniConDati, 3);
  assert.equal(r.giorniSenzaDati, 4);
  vicino(r.mediaProteine, (23.3 + 69.9 + 93.2) / 3);   // 62,1333…, non 26,6 (che verrebbe contando 4 zeri)
  assert.equal(r.giorniObiettivo, 2);                   // 69,9 e 93,2 ≥ 60; 23,3 no
});

test('nessun dato: le medie sono null, non zero', () => {
  const r = riepilogoSerie(serieGiornaliera({ diario: [], trova, finoA: '2026-12-08', giorni: 30, proteineMin: 98 }));
  assert.equal(r.giorniConDati, 0);
  assert.equal(r.giorniSenzaDati, 30);
  assert.equal(r.mediaProteine, null);
  assert.equal(r.mediaKcal, null);
});

test('senza obiettivo proteico: nessun giorno è "raggiunto" né "mancato"', () => {
  const s = serieGiornaliera({ diario, trova, finoA: '2026-12-08', giorni: 7 });
  assert.ok(s.every(g => g.obiettivoRaggiunto === null));
});

test('serie del peso: null nei giorni senza pesata, media solo sulle pesate', () => {
  const s = seriePeso({ pesate: [{ data: '2026-12-06', peso: 70 }, { data: '2026-12-08', peso: 71 }], finoA: '2026-12-08', giorni: 4 });
  assert.deepEqual(s.map(r => r.peso), [null, 70, null, 71]);
  vicino(mediaPeso(s), 70.5);
  assert.equal(mediaPeso(seriePeso({ pesate: [], finoA: '2026-12-08', giorni: 7 })), null);
});

// ---- Lista della spesa -----------------------------------------------------
const pasti = [
  { id: 'p1', nome: 'Pollo e riso', voci: [{ alimentoId: 'pollo', grammi: 150 }, { alimentoId: 'riso', grammi: 80 }] },
  { id: 'p2', nome: 'Pollo', voci: [{ alimentoId: 'pollo', grammi: 100 }] },
];

test('lista della spesa: i grammi dello stesso alimento si sommano (con il fattore)', () => {
  const piano = [
    { data: '2026-12-09', pastoId: 'p1', fattore: 1 },    // pollo 150, riso 80
    { data: '2026-12-10', pastoId: 'p1', fattore: 2 },    // pollo 300, riso 160
    { data: '2026-12-10', pastoId: 'p2', fattore: 1 },    // pollo 100
  ];
  const { voci, ignorati } = listaSpesa(piano, pasti, '2026-12-09', 7);
  assert.deepEqual(voci, [{ alimentoId: 'pollo', grammi: 550 }, { alimentoId: 'riso', grammi: 240 }]);
  assert.deepEqual(ignorati, []);
});

test('lista della spesa: conta solo i 7 giorni dalla data di inizio; segnala pasti che non esistono più', () => {
  const piano = [
    { data: '2026-12-08', pastoId: 'p2', fattore: 1 },    // il giorno prima: fuori
    { data: '2026-12-15', pastoId: 'p2', fattore: 1 },    // 7° giorno: dentro
    { data: '2026-12-16', pastoId: 'p2', fattore: 1 },    // 8° giorno: fuori
    { data: '2026-12-10', pastoId: 'cancellato', fattore: 1 },
  ];
  const { voci, ignorati } = listaSpesa(piano, pasti, '2026-12-09', 7);
  assert.deepEqual(voci, [{ alimentoId: 'pollo', grammi: 100 }]);
  assert.deepEqual(ignorati, ['cancellato']);
});

test('lista della spesa con piano vuoto: nessuna voce', () => {
  assert.deepEqual(listaSpesa([], pasti, '2026-12-09').voci, []);
});
