// Piccoli aiuti condivisi dai test (non è un test: il nome non finisce in .test.js).
import assert from 'node:assert/strict';

/** I numeri decimali in JavaScript hanno minuscoli errori (0,1+0,2 = 0,30000000000000004): si confronta con una tolleranza. */
export function vicino(reale, atteso, eps = 1e-9) {
  assert.ok(Math.abs(reale - atteso) <= eps, `atteso ${atteso}, ottenuto ${reale}`);
}

/** Alimenti di prova con valori per 100 g (presi dal database CREA: Petto di pollo crudo, Riso brillato crudo, Uovo). */
export const pollo = { id: 'pollo', nome: 'Petto di pollo', categoria: 'Carne', stato: 'crudo', kcal: 100, proteine: 23.3, carboidrati: 0, grassi: 0.8, porzione: { nome: 'porzione CREA', grammi: 100 } };
export const riso = { id: 'riso', nome: 'Riso brillato', categoria: 'Cereali, pasta e pane', stato: 'crudo', kcal: 334, proteine: 6.7, carboidrati: 80.4, grassi: 0.4, porzione: { nome: 'porzione CREA', grammi: 80 } };
export const uovo = { id: 'uovo', nome: 'Uovo di gallina, intero', categoria: 'Uova', stato: 'crudo', kcal: 128, proteine: 12.4, carboidrati: 0, grassi: 8.7, porzione: { nome: '1 uovo', grammi: 50 } };
export const trova = id => ({ pollo, riso, uovo })[id];
