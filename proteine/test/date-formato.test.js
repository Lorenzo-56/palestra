import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aISO, dataValida, daISO, aggiungiGiorni, ultimiGiorni, prossimiGiorni } from '../js/calcoli/date.js';
import { grammi1, kcal0, numero1, grammiPesati, leggiNumero, dataLunga, dataBreve } from '../js/calcoli/formato.js';

test('aISO usa la data LOCALE, non UTC (mezzanotte e mezza resta nello stesso giorno)', () => {
  assert.equal(aISO(new Date(2026, 11, 8, 0, 30)), '2026-12-08');
  assert.equal(aISO(new Date(2026, 11, 8, 23, 59)), '2026-12-08');
});

test('dataValida: rifiuta date che non esistono e formati sbagliati', () => {
  assert.equal(dataValida('2026-12-08'), true);
  assert.equal(dataValida('2028-02-29'), true);    // 2028 è bisestile
  for (const x of ['2026-02-30', '2027-02-29', '2026-13-01', '08/12/2026', '2026-1-1', '', null, 20261208]) assert.equal(dataValida(x), false, String(x));
  assert.throws(() => daISO('2026-02-30'), RangeError);
});

test('aggiungiGiorni: cambio mese, cambio anno, ora legale (29 marzo 2026)', () => {
  assert.equal(aggiungiGiorni('2026-01-31', 1), '2026-02-01');
  assert.equal(aggiungiGiorni('2026-12-31', 1), '2027-01-01');
  assert.equal(aggiungiGiorni('2026-03-28', 1), '2026-03-29');
  assert.equal(aggiungiGiorni('2026-03-28', 2), '2026-03-30');
  assert.equal(aggiungiGiorni('2026-03-01', -1), '2026-02-28');
});

test('ultimiGiorni e prossimiGiorni', () => {
  assert.deepEqual(ultimiGiorni('2026-12-08', 3), ['2026-12-06', '2026-12-07', '2026-12-08']);
  assert.deepEqual(prossimiGiorni('2026-12-30', 3), ['2026-12-30', '2026-12-31', '2027-01-01']);
  assert.equal(ultimiGiorni('2026-12-08', 30).length, 30);
});

test('formato italiano: 1.234,5 g — anche con 4 cifre (dove Intl da solo non mette il punto)', () => {
  assert.equal(grammi1(1234.5), '1.234,5 g');
  assert.equal(grammi1(34.94), '34,9 g');   // 1 decimale per proteine e macro
  assert.equal(grammi1(34.96), '35,0 g');
  assert.equal(grammi1(0), '0,0 g');
  assert.equal(kcal0(2594.3125), '2.594 kcal');
  assert.equal(kcal0(417.2), '417 kcal');
  assert.equal(numero1(1234567.89), '1.234.567,9');
});

test('grammiPesati: niente decimale inutile', () => {
  assert.equal(grammiPesati(150), '150 g');
  assert.equal(grammiPesati(33.3), '33,3 g');
  assert.equal(grammiPesati(1500), '1.500 g');
});

test('leggiNumero: virgola o punto decimale, punto delle migliaia', () => {
  assert.equal(leggiNumero('12,5'), 12.5);
  assert.equal(leggiNumero('12.5'), 12.5);
  assert.equal(leggiNumero('1.234,5'), 1234.5);
  assert.equal(leggiNumero('1.234'), 1234);
  assert.equal(leggiNumero(' 150 '), 150);
  for (const x of ['', 'abc', '1,2,3', '12,5g', '-3', null, undefined]) assert.ok(Number.isNaN(leggiNumero(x)), String(x));
});

test('date in italiano', () => {
  assert.equal(dataLunga('2026-12-08'), 'martedì 8 dicembre');
  assert.equal(dataBreve('2026-12-08'), '8 dic');
});
