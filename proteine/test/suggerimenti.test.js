import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suggerisci, alimentiRecenti, CATEGORIE_ESCLUSE } from '../js/calcoli/suggerimenti.js';
import { vicino } from './aiuti.js';

const alim = (id, categoria, proteine, porzioneG) => ({ id, nome: id, categoria, stato: 'crudo', kcal: 100, proteine, carboidrati: 0, grassi: 0, porzione: { nome: 'porzione', grammi: porzioneG } });
const DB = [
  alim('pollo', 'Carne', 23.3, 100),
  alim('tonno', 'Pesce e frutti di mare', 25.1, 50),
  alim('parmigiano', 'Formaggi', 32.4, 50),
  alim('scamorza', 'Formaggi', 25.0, 50),
  alim('lenticchie', 'Legumi', 22.7, 50),
  alim('ricotta', 'Formaggi', 8.8, 100),        // < 10 g/100 g: non è una fonte di proteine
  alim('olio', 'Condimenti', 0, 10),             // categoria esclusa
  alim('cioccolato', 'Dolci e snack', 12, 30),   // categoria esclusa
];

test('mancano meno di 5 g: nessun suggerimento', () => {
  assert.deepEqual(suggerisci({ mancanti: 4.9, alimenti: DB }), []);
  assert.deepEqual(suggerisci({ mancanti: 0, alimenti: DB }), []);
  assert.deepEqual(suggerisci({ mancanti: -3, alimenti: DB }), []);
  assert.deepEqual(suggerisci({ mancanti: NaN, alimenti: DB }), []);
});

test('mancano esattamente 5 g: si suggerisce (la soglia è "meno di 5")', () => {
  assert.ok(suggerisci({ mancanti: 5, alimenti: DB }).length > 0);
});

test('i grammi sono arrotondati a 5 g: 30 g di proteine con pollo = 128,8 g → 130 g', () => {
  const s = suggerisci({ mancanti: 30, alimenti: DB, preferiti: ['pollo'] });
  assert.equal(s[0].alimento.id, 'pollo');
  assert.equal(s[0].grammi, 130);
  assert.equal(s[0].copre, true);
  vicino(s[0].proteine, 23.3 * 1.3);   // proteine calcolate dai grammi arrotondati
});

test('niente porzioni assurde: 175 g di proteine con il tonno servirebbero ~700 g → massimo 75 g (1,5 porzioni) e "copre: false"', () => {
  const s = suggerisci({ mancanti: 175, alimenti: DB, preferiti: ['tonno'] });
  assert.equal(s[0].alimento.id, 'tonno');
  assert.equal(s[0].grammi, 75);
  assert.equal(s[0].copre, false);
  for (const x of s) {
    assert.equal(x.grammi % 5, 0);
    assert.ok(x.grammi <= 1.5 * x.alimento.porzione.grammi);
  }
});

test('il massimo si arrotonda per difetto: porzione 85 g → al massimo 125 g, non 130 g', () => {
  const fuso = alim('fuso', 'Carne', 18.5, 85);
  const s = suggerisci({ mancanti: 100, alimenti: [fuso] });
  assert.equal(s[0].grammi, 125);
  assert.ok(s[0].grammi <= 1.5 * 85);
});

test('esclude alimenti poco proteici, condimenti e dolci', () => {
  const ids = suggerisci({ mancanti: 20, alimenti: DB, max: 10 }).map(s => s.alimento.id);
  for (const escluso of ['ricotta', 'olio', 'cioccolato']) assert.ok(!ids.includes(escluso), escluso);
});

test('ordine: preferiti prima dei recenti, recenti prima degli altri', () => {
  const base = { mancanti: 20, alimenti: DB, max: 4 };
  assert.equal(suggerisci({ ...base, recenti: ['lenticchie'] })[0].alimento.id, 'lenticchie');
  const s = suggerisci({ ...base, recenti: ['lenticchie'], preferiti: ['tonno'] });
  assert.deepEqual(s.slice(0, 2).map(x => x.alimento.id), ['tonno', 'lenticchie']);
  assert.deepEqual(s.slice(0, 2).map(x => x.motivo), ['preferito', 'recente']);
});

test('senza preferenze: prima chi copre tutto con una porzione realistica, poi chi copre solo in parte', () => {
  // mancano 30 g: il pollo (130 g) copre tutto; tonno, parmigiano, scamorza e lenticchie arriverebbero a 75 g e non basterebbero
  const s = suggerisci({ mancanti: 30, alimenti: DB, max: 3 });
  assert.equal(s[0].alimento.id, 'pollo');
  assert.equal(s[0].copre, true);
  assert.ok(s.slice(1).every(x => x.copre === false));
});

test('tra quelli che coprono solo in parte vengono prima quelli che portano più proteine', () => {
  // 175 g mancanti: nessuno copre. Con 75 g di tonno si portano 18,8 g; con 75 g di pollo (max 150 g) ne arrivano 35.
  const s = suggerisci({ mancanti: 175, alimenti: DB, max: 4 });
  assert.ok(s.every(x => !x.copre));
  for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].proteine >= s[i].proteine, `${s[i - 1].alimento.id} prima di ${s[i].alimento.id}`);
});

test('al massimo un suggerimento per categoria (non tre formaggi)', () => {
  const s = suggerisci({ mancanti: 20, alimenti: DB, max: 10 });
  const categorie = s.map(x => x.alimento.categoria);
  assert.equal(new Set(categorie).size, categorie.length);
});

test('è deterministico: stesso input (anche con alimenti in ordine diverso) → stesso risultato', () => {
  const a = suggerisci({ mancanti: 37, alimenti: DB, recenti: ['scamorza'] });
  const b = suggerisci({ mancanti: 37, alimenti: [...DB].reverse(), recenti: ['scamorza'] });
  assert.deepEqual(a, b);
});

test('alimentiRecenti: ultimi 14 giorni, il più recente per primo, senza doppioni', () => {
  const diario = [
    { data: '2026-12-08', alimentoId: 'a' }, { data: '2026-12-01', alimentoId: 'b' },
    { data: '2026-12-05', alimentoId: 'a' }, { data: '2026-11-24', alimentoId: 'c' },   // 24/11 è il primo giorno fuori dalla finestra (25/11–08/12 sono 14 giorni)
    { data: '2026-12-03', alimentoId: 'd' }, { data: '2026-12-09', alimentoId: 'e' },   // domani: ignorato
  ];
  assert.deepEqual(alimentiRecenti(diario, '2026-12-08', 14), ['a', 'd', 'b']);
});

test('con il database vero: tutti i suggerimenti rispettano le regole', () => {
  const db = JSON.parse(readFileSync(new URL('../data/alimenti.json', import.meta.url), 'utf8')).alimenti;
  for (const mancanti of [5, 12, 25, 40, 60, 90, 150]) {
    const s = suggerisci({ mancanti, alimenti: db });
    assert.ok(s.length > 0, `mancanti ${mancanti}`);
    for (const x of s) {
      assert.equal(x.grammi % 5, 0);
      assert.ok(x.grammi >= 5 && x.grammi <= 1.5 * x.alimento.porzione.grammi, `${x.alimento.id} ${x.grammi} g`);
      assert.ok(x.alimento.proteine >= 10);
      assert.ok(!CATEGORIE_ESCLUSE.includes(x.alimento.categoria));
    }
  }
});
