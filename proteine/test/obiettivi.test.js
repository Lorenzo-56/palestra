import { test } from 'node:test';
import assert from 'node:assert/strict';
import { obiettivoProteico, stimaCalorie, targetCalorico, obiettiviGiornalieri, metabolismoBasale, proteineMancanti, eMinorenne } from '../js/calcoli/obiettivi.js';
import { datiVuoti } from '../js/dati/schema.js';
import { vicino } from './aiuti.js';

const profilo = (extra = {}) => ({ ...datiVuoti().profilo, peso: 70, altezza: 175, eta: 25, sesso: 'maschio', attivita: 'moderato', ...extra });

// ---- Obiettivo proteico: 70 kg × 1,4–2,0 g/kg ------------------------------
test('obiettivo proteico con 70 kg: 98–140 g, centro 119 g', () => {
  const o = obiettivoProteico(profilo());
  vicino(o.min, 98); vicino(o.max, 140); vicino(o.centro, 119);
  assert.equal(o.origine, 'g/kg');
});

test('obiettivo proteico a 17 anni: stesso intervallo (l\'età non lo cambia)', () => {
  const o = obiettivoProteico(profilo({ eta: 17 }));
  vicino(o.min, 98); vicino(o.max, 140);
});

test('i g/kg si possono cambiare a mano; un intervallo in grammi vince sui g/kg', () => {
  const a = obiettivoProteico(profilo({ obiettivi: { ...datiVuoti().profilo.obiettivi, gPerKgMin: 1.6, gPerKgMax: 1.8 } }));
  vicino(a.min, 112); vicino(a.max, 126);
  const b = obiettivoProteico(profilo({ obiettivi: { ...datiVuoti().profilo.obiettivi, proteineMin: 100, proteineMax: 130 } }));
  assert.equal(b.origine, 'manuale'); vicino(b.centro, 115);
});

test('senza peso o con intervallo incoerente: nessun obiettivo (null), non un numero inventato', () => {
  assert.equal(obiettivoProteico(profilo({ peso: null })), null);
  assert.equal(obiettivoProteico(profilo({ obiettivi: { ...datiVuoti().profilo.obiettivi, gPerKgMin: 2.5, gPerKgMax: 1.5 } })), null);
});

// ---- Calorie: Mifflin-St Jeor × attività, solo maggiorenni -------------------
test('25 anni, uomo, 70 kg, 175 cm, attività moderata: stima calorie', () => {
  // BMR = 10×70 + 6,25×175 − 5×25 + 5 = 700 + 1093,75 − 125 + 5 = 1673,75
  // kcal = 1673,75 × 1,55 = 2594,3125
  const s = stimaCalorie(profilo());
  vicino(s.bmr, 1673.75); vicino(s.kcal, 2594.3125);
  assert.deepEqual(targetCalorico(profilo()), { kcal: s.kcal, origine: 'stima' });
});

test('stessa persona ma donna: costante −161 invece di +5', () => {
  // BMR = 700 + 1093,75 − 125 − 161 = 1507,75  →  × 1,55 = 2337,0125  (1507,75 + 0,55 × 1507,75)
  vicino(metabolismoBasale(profilo({ sesso: 'femmina' })), 1507.75);
  vicino(stimaCalorie(profilo({ sesso: 'femmina' })).kcal, 2337.0125);
});

test('17 anni: NESSUN target calorico calcolato, ma l\'intervallo proteico c\'è', () => {
  const p = profilo({ eta: 17 });
  assert.equal(stimaCalorie(p), null);
  assert.equal(targetCalorico(p), null);
  const g = obiettiviGiornalieri(p);
  assert.equal(g.minorenne, true);
  assert.equal(g.calorie, null);
  vicino(g.proteine.min, 98);
});

test('18 anni è maggiorenne, 17 no; età mancante: niente stima', () => {
  assert.equal(eMinorenne(17), true);
  assert.equal(eMinorenne(18), false);
  assert.notEqual(stimaCalorie(profilo({ eta: 18 })), null);
  assert.equal(stimaCalorie(profilo({ eta: null })), null);
});

test('il target calorico si può scrivere a mano, anche da minorenni', () => {
  const ob = { ...datiVuoti().profilo.obiettivi, kcal: 2800 };
  assert.deepEqual(targetCalorico(profilo({ eta: 17, obiettivi: ob })), { kcal: 2800, origine: 'manuale' });
  assert.deepEqual(targetCalorico(profilo({ obiettivi: ob })), { kcal: 2800, origine: 'manuale' });
});

test('dati del profilo mancanti: la stima è null', () => {
  for (const campo of ['peso', 'altezza', 'sesso', 'attivita']) assert.equal(stimaCalorie(profilo({ [campo]: null })), null, campo);
});

test('proteine mancanti: rispetto al minimo, mai negative', () => {
  const o = obiettivoProteico(profilo());
  vicino(proteineMancanti(o, 60), 38);
  assert.equal(proteineMancanti(o, 150), 0);
  assert.equal(proteineMancanti(null, 50), null);
});
