// =====================================================================
// obiettivi.js — obiettivo proteico e stima delle calorie (funzioni pure).
//
// Il "profilo" è { peso, altezza, eta, sesso, attivita, obiettivi: {...} }.
// Tutto ciò che l'utente non ha compilato è null, e le funzioni qui sotto
// rispondono null invece di inventare un numero.
// =====================================================================

// ---- Fonti (le mostra l'app, vedi la scheda "Obiettivi") -----------------
export const FONTI = {
  issn: {
    testo: 'International Society of Sports Nutrition, Position Stand: protein and exercise (Jäger et al., 2017). ' +
      'Per la maggior parte di chi si allena con i pesi basta un apporto di 1,4–2,0 g di proteine per kg di peso corporeo al giorno.',
    link: 'https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0177-8',
  },
  morton: {
    testo: 'Morton et al., Br J Sports Med 2018 (meta-analisi di 49 studi): oltre circa 1,6 g/kg/giorno non si osservano ulteriori aumenti di massa magra.',
    link: 'https://pubmed.ncbi.nlm.nih.gov/28698222/',
  },
  mifflin: {
    testo: 'Mifflin MD, St Jeor ST et al., Am J Clin Nutr 1990;51:241-7: equazione per il metabolismo a riposo.',
    link: 'https://doi.org/10.1093/ajcn/51.2.241',
  },
};

/** Valori predefiniti: 1,4–2,0 g/kg (ISSN). L'utente può cambiarli. */
export const G_PER_KG_PREDEFINITI = { min: 1.4, max: 2.0 };

/**
 * Livelli di attività: moltiplicatori classici applicati al metabolismo a riposo.
 * Sono stime di popolazione: contano più della scelta del livello che dei decimali.
 */
export const ATTIVITA = {
  sedentario: { fattore: 1.2, etichetta: 'Sedentario (poco o nessun esercizio)' },
  leggero: { fattore: 1.375, etichetta: 'Leggero (allenamento 1–3 giorni a settimana)' },
  moderato: { fattore: 1.55, etichetta: 'Moderato (3–5 giorni a settimana)' },
  intenso: { fattore: 1.725, etichetta: 'Intenso (6–7 giorni a settimana)' },
  molto_intenso: { fattore: 1.9, etichetta: 'Molto intenso (due allenamenti al giorno o lavoro pesante)' },
};

const positivo = x => typeof x === 'number' && Number.isFinite(x) && x > 0;
const presente = x => typeof x === 'number' && Number.isFinite(x);

/** Minorenne = età nota e < 18. Se l'età manca NON è "maggiorenne" (vedi stimaCalorie). */
export const eMinorenne = eta => presente(eta) && eta < 18;

/**
 * Obiettivo proteico giornaliero in grammi, come intervallo + valore centrale.
 * Vale per ogni età: i g/kg li decide l'utente (default 1,4–2,0).
 * Se l'utente ha fissato a mano un intervallo in grammi (proteineMin/Max), vince quello.
 * Senza peso → null (non si può calcolare).
 */
export function obiettivoProteico(profilo) {
  const ob = profilo.obiettivi ?? {};
  // 1) intervallo scritto a mano, in grammi
  if (positivo(ob.proteineMin) && positivo(ob.proteineMax) && ob.proteineMin <= ob.proteineMax) {
    return { min: ob.proteineMin, max: ob.proteineMax, centro: (ob.proteineMin + ob.proteineMax) / 2, origine: 'manuale' };
  }
  // 2) g/kg × peso
  if (!positivo(profilo.peso)) return null;
  const gMin = positivo(ob.gPerKgMin) ? ob.gPerKgMin : G_PER_KG_PREDEFINITI.min;
  const gMax = positivo(ob.gPerKgMax) ? ob.gPerKgMax : G_PER_KG_PREDEFINITI.max;
  if (gMin > gMax) return null; // intervallo incoerente: meglio nessun obiettivo che uno sbagliato
  const min = gMin * profilo.peso;
  const max = gMax * profilo.peso;
  return { min, max, centro: (min + max) / 2, origine: 'g/kg', gPerKgMin: gMin, gPerKgMax: gMax };
}

/** Mifflin-St Jeor: kcal a riposo. Uomo +5, donna −161. */
export function metabolismoBasale({ peso, altezza, eta, sesso }) {
  if (!positivo(peso) || !positivo(altezza) || !positivo(eta)) return null;
  if (sesso !== 'maschio' && sesso !== 'femmina') return null;
  return 10 * peso + 6.25 * altezza - 5 * eta + (sesso === 'maschio' ? 5 : -161);
}

/**
 * STIMA delle calorie di mantenimento = metabolismo a riposo × livello di attività.
 * Per i minorenni (e se l'età manca) NON si calcola: le formule per gli adolescenti
 * non sono affidabili. Restituisce null in tutti i casi in cui non si può/deve calcolare.
 * Non c'è nessun "deficit" né "obiettivo di dimagrimento": è solo il mantenimento stimato.
 */
export function stimaCalorie(profilo) {
  if (!presente(profilo.eta) || eMinorenne(profilo.eta)) return null;
  const bmr = metabolismoBasale(profilo);
  const attivita = ATTIVITA[profilo.attivita];
  if (bmr === null || !attivita) return null;
  return { bmr, fattore: attivita.fattore, kcal: bmr * attivita.fattore };
}

/**
 * Target calorico da mostrare:
 *  - se l'utente ne ha scritto uno a mano (obiettivi.kcal) vale quello, a ogni età;
 *  - altrimenti la stima (solo maggiorenni);
 *  - altrimenti nessuno (null): per i minorenni il campo resta vuoto.
 */
export function targetCalorico(profilo) {
  const manuale = profilo.obiettivi?.kcal;
  if (positivo(manuale)) return { kcal: manuale, origine: 'manuale' };
  const stima = stimaCalorie(profilo);
  if (stima) return { kcal: stima.kcal, origine: 'stima' };
  return null;
}

/** Tutti gli obiettivi del giorno in un colpo solo, per l'interfaccia. */
export function obiettiviGiornalieri(profilo) {
  const ob = profilo.obiettivi ?? {};
  return {
    minorenne: eMinorenne(profilo.eta),
    proteine: obiettivoProteico(profilo),
    calorie: targetCalorico(profilo),
    carboidrati: positivo(ob.carboidrati) ? ob.carboidrati : null,
    grassi: positivo(ob.grassi) ? ob.grassi : null,
  };
}

/** Quanto manca per arrivare al MINIMO dell'intervallo proteico (mai negativo). */
export function proteineMancanti(obiettivo, assunte) {
  if (!obiettivo) return null;
  return Math.max(0, obiettivo.min - assunte);
}
