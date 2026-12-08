// Test della funzione di coerenza. Si lanciano con:  node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controllaCoerenza, kcalAttese } from '../js/calcoli/coerenza.js';

// Petto di pollo crudo (CREA 106500): 100 kcal, P 23,3, C 0, G 0,8
const pollo = { kcal: 100, proteine: 23.3, carboidrati: 0, grassi: 0.8 };

test('kcalAttese usa 4/4/9', () => {
  assert.equal(kcalAttese({ proteine: 10, carboidrati: 20, grassi: 5 }), 4 * 10 + 4 * 20 + 9 * 5);
});

test('un alimento coerente passa', () => {
  const r = controllaCoerenza(pollo);
  assert.equal(r.ok, true);
  assert.deepEqual(r.errori, []);
});

test('kcal troppo diverse dai macro: errore', () => {
  const r = controllaCoerenza({ ...pollo, kcal: 200 });
  assert.equal(r.ok, false);
  assert.match(r.errori[0], /kcal dichiarate 200/);
});

test('la tolleranza è il 10%: 9% passa, 11% no', () => {
  const attese = kcalAttese(pollo); // 100,4
  assert.equal(controllaCoerenza({ ...pollo, kcal: attese * 1.09 }).ok, true);
  assert.equal(controllaCoerenza({ ...pollo, kcal: attese * 1.11 }).ok, false);
});

test('proteine + carboidrati + grassi oltre 100 g: errore', () => {
  const r = controllaCoerenza({ kcal: 600, proteine: 60, carboidrati: 30, grassi: 20 });
  assert.equal(r.ok, false);
  assert.ok(r.errori.some(e => /più di 100 g/.test(e)));
});

test('esattamente 100 g di macro va bene', () => {
  assert.equal(controllaCoerenza({ kcal: 400, proteine: 100, carboidrati: 0, grassi: 0 }).ok, true);
});

test('valori mancanti o non numerici: errore, senza eccezioni', () => {
  assert.equal(controllaCoerenza({ kcal: null, proteine: 1, carboidrati: 1, grassi: 1 }).ok, false);
  assert.equal(controllaCoerenza({ kcal: 10, proteine: NaN, carboidrati: 1, grassi: 1 }).ok, false);
  assert.equal(controllaCoerenza({ kcal: 10, proteine: -1, carboidrati: 1, grassi: 1 }).ok, false);
});

test('alimento a zero macro (acqua): ok solo con 0 kcal', () => {
  assert.equal(controllaCoerenza({ kcal: 0, proteine: 0, carboidrati: 0, grassi: 0 }).ok, true);
  assert.equal(controllaCoerenza({ kcal: 5, proteine: 0, carboidrati: 0, grassi: 0 }).ok, false);
});
