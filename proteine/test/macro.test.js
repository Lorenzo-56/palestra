import { test } from 'node:test';
import assert from 'node:assert/strict';
import { macroVoce, sommaMacro, macroVoci, macroGiorno, macroPerPasto, scalaPasto, macroZero } from '../js/calcoli/macro.js';
import { vicino, pollo, riso, trova } from './aiuti.js';

// ---- Macro di una voce: valore per 100 g × grammi / 100 ----------------
test('macro di una voce: 150 g di petto di pollo (calcolati a mano)', () => {
  // proteine 23,3 × 150 / 100 = 34,95 | grassi 0,8 × 1,5 = 1,2 | kcal 100 × 1,5 = 150
  const m = macroVoce(pollo, 150);
  vicino(m.kcal, 150);
  vicino(m.proteine, 34.95);
  vicino(m.carboidrati, 0);
  vicino(m.grassi, 1.2);
});

test('macroVoce NON arrotonda (l\'arrotondamento è solo per la visualizzazione)', () => {
  const a = { kcal: 1, proteine: 1, carboidrati: 1, grassi: 1 };
  vicino(macroVoce(a, 33.3).proteine, 0.333);   // se arrotondasse sarebbe 0,3
});

test('0 g dà tutto zero; grammi negativi o non numerici sono un errore', () => {
  assert.deepEqual(macroVoce(pollo, 0), macroZero());
  assert.throws(() => macroVoce(pollo, -1), RangeError);
  assert.throws(() => macroVoce(pollo, NaN), RangeError);
});

// ---- Somma di un pasto --------------------------------------------------
test('somma di un pasto: 150 g di pollo + 80 g di riso', () => {
  // proteine 34,95 + 6,7×0,8 (=5,36) = 40,31 | carboidrati 0 + 80,4×0,8 (=64,32) = 64,32
  // grassi 1,2 + 0,4×0,8 (=0,32) = 1,52      | kcal 150 + 334×0,8 (=267,2) = 417,2
  const { totali, sconosciuti } = macroVoci([{ alimentoId: 'pollo', grammi: 150 }, { alimentoId: 'riso', grammi: 80 }], trova);
  vicino(totali.proteine, 40.31);
  vicino(totali.carboidrati, 64.32);
  vicino(totali.grassi, 1.52);
  vicino(totali.kcal, 417.2);
  assert.deepEqual(sconosciuti, []);
});

test('un pasto vuoto somma zero; un alimento sconosciuto si segnala senza rompere il totale', () => {
  assert.deepEqual(sommaMacro([]), macroZero());
  const { totali, sconosciuti } = macroVoci([{ alimentoId: 'pollo', grammi: 100 }, { alimentoId: 'boh', grammi: 50 }], trova);
  vicino(totali.proteine, 23.3);
  assert.deepEqual(sconosciuti, ['boh']);
});

test('totali di un giorno e per pasto', () => {
  const diario = [
    { id: '1', data: '2026-12-08', pasto: 'pranzo', alimentoId: 'pollo', grammi: 100 },
    { id: '2', data: '2026-12-08', pasto: 'cena', alimentoId: 'pollo', grammi: 200 },
    { id: '3', data: '2026-12-07', pasto: 'cena', alimentoId: 'pollo', grammi: 999 },   // altro giorno: ignorato
  ];
  vicino(macroGiorno(diario, '2026-12-08', trova).totali.proteine, 69.9);   // 23,3 × 3
  const perPasto = macroPerPasto(diario, '2026-12-08', trova);
  vicino(perPasto.pranzo.proteine, 23.3);
  vicino(perPasto.cena.proteine, 46.6);
  assert.equal(perPasto.colazione, undefined);
});

// ---- Scalatura di un pasto salvato ---------------------------------------
const pasto = { id: 'p1', nome: 'Pollo e riso', voci: [{ alimentoId: 'pollo', grammi: 150 }, { alimentoId: 'riso', grammi: 80 }] };

test('scalare un pasto: ×1,5 → 225 g e 120 g; ×0,5 → 75 g e 40 g', () => {
  assert.deepEqual(scalaPasto(pasto, 1.5).voci.map(v => v.grammi), [225, 120]);
  assert.deepEqual(scalaPasto(pasto, 0.5).voci.map(v => v.grammi), [75, 40]);
});

test('scalare arrotonda i grammi a 0,1 g e non modifica il pasto originale', () => {
  const terzo = scalaPasto({ ...pasto, voci: [{ alimentoId: 'pollo', grammi: 100 }] }, 1 / 3);
  assert.equal(terzo.voci[0].grammi, 33.3);
  scalaPasto(pasto, 2);
  assert.deepEqual(pasto.voci.map(v => v.grammi), [150, 80]);
});

test('i macro del pasto scalato sono i macro originali per il fattore', () => {
  const originale = macroVoci(pasto.voci, trova).totali;
  const doppio = macroVoci(scalaPasto(pasto, 2).voci, trova).totali;
  vicino(doppio.proteine, originale.proteine * 2);
  vicino(doppio.kcal, originale.kcal * 2);
});

test('fattore zero o negativo: errore', () => {
  assert.throws(() => scalaPasto(pasto, 0), RangeError);
  assert.throws(() => scalaPasto(pasto, -2), RangeError);
});
