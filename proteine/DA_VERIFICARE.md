# Alimenti da verificare

Questi alimenti **non** sono nel database ufficiale (`data/alimenti.json`).
Il file è generato da `node tools/costruisci-db.js`: non modificare a mano la parte automatica.

## 1. Scartati dal controllo di coerenza (15)

Valori letti dalla fonte, ma kcal ≈ 4P+4C+9G (±10%) o P+C+G ≤ 100 g non tornano. Non li ho "aggiustati": finché non si capisce da dove viene lo scostamento restano fuori.

| Codice CREA | Alimento | P / C / G / kcal letti | Fibra (g) | kcal "in più" per g di fibra | Motivo |
|---|---|---|---|---|---|
| [004505](https://www.alimentinutrizione.it/tabelle-nutrizionali/004505) | Lenticchie, secche, cotte, bollite | 6.9 / 16.3 / 0.4 / 109 | 8.3 | 1,52 | kcal dichiarate 109 ma 4P+4C+9G = 96.4 (scostamento 13.1%, tolleranza 10%) |
| [004205](https://www.alimentinutrizione.it/tabelle-nutrizionali/004205) | Fagioli, Cannellini, secchi, cotti, bolliti | 8.0 / 14.9 / 0.4 / 107 | 7.8 | 1,51 | kcal dichiarate 107 ma 4P+4C+9G = 95.2 (scostamento 12.4%, tolleranza 10%) |
| [004700](https://www.alimentinutrizione.it/tabelle-nutrizionali/004700) | Piselli, freschi | 5.5 / 6.5 / 0.6 / 64 | 6.3 | 1,68 | kcal dichiarate 64 ma 4P+4C+9G = 53.4 (scostamento 19.9%, tolleranza 10%) |
| [004730](https://www.alimentinutrizione.it/tabelle-nutrizionali/004730) | Piselli, surgelati | 5.4 / 6.5 / 0.3 / 61 | 6.3 | 1,70 | kcal dichiarate 61 ma 4P+4C+9G = 50.3 (scostamento 21.3%, tolleranza 10%) |
| [005110](https://www.alimentinutrizione.it/tabelle-nutrizionali/005110) | Broccolo a testa, crudo | 3.0 / 3.1 / 0.4 / 33 | 3.1 | 1,61 | kcal dichiarate 33 ma 4P+4C+9G = 28.0 (scostamento 17.9%, tolleranza 10%) |
| [005700](https://www.alimentinutrizione.it/tabelle-nutrizionali/005700) | Spinaci, crudi | 3.4 / 2.9 / 0.7 / 35 | 1.9 | 1,84 | kcal dichiarate 35 ma 4P+4C+9G = 31.5 (scostamento 11.1%, tolleranza 10%) |
| [005705](https://www.alimentinutrizione.it/tabelle-nutrizionali/005705) | Spinaci, cotti, bolliti | 4 / 3.5 / 0.8 / 41 | 2.3 | 1,65 | kcal dichiarate 41 ma 4P+4C+9G = 37.2 (scostamento 10.2%, tolleranza 10%) |
| [005730](https://www.alimentinutrizione.it/tabelle-nutrizionali/005730) | Zucchine, crude | 1.5 / 1.7 / 0.1 / 16 | 1.2 | 1,92 | kcal dichiarate 16 ma 4P+4C+9G = 13.7 (scostamento 16.8%, tolleranza 10%) |
| [005410](https://www.alimentinutrizione.it/tabelle-nutrizionali/005410) | Lattuga, fresca | 1.8 / 2.2 / 0.4 / 22 | 1.5 | 1,60 | kcal dichiarate 22 ma 4P+4C+9G = 19.6 (scostamento 12.2%, tolleranza 10%) |
| [005150](https://www.alimentinutrizione.it/tabelle-nutrizionali/005150) | Carote, crude | 1.1 / 7.6 / 0.2 / 41 | 3.1 | 1,42 | kcal dichiarate 41 ma 4P+4C+9G = 36.6 (scostamento 12.0%, tolleranza 10%) |
| [005220](https://www.alimentinutrizione.it/tabelle-nutrizionali/005220) | Cetrioli, freschi | 0.7 / 1.8 / 0.5 / 16 | 0.8 | 1,88 | kcal dichiarate 16 ma 4P+4C+9G = 14.5 (scostamento 10.3%, tolleranza 10%) |
| [005500](https://www.alimentinutrizione.it/tabelle-nutrizionali/005500) | Melanzane, crude | 1.0 / 2.6 / 0.4 / 23 | 2.6 | 1,92 | kcal dichiarate 23 ma 4P+4C+9G = 18.0 (scostamento 27.8%, tolleranza 10%) |
| [005160](https://www.alimentinutrizione.it/tabelle-nutrizionali/005160) | Cavolfiore, crudo | 3.2 / 2.7 / 0.2 / 30 | 2.4 | 1,92 | kcal dichiarate 30 ma 4P+4C+9G = 25.4 (scostamento 18.1%, tolleranza 10%) |
| [006000](https://www.alimentinutrizione.it/tabelle-nutrizionali/006000) | Funghi coltivati, prataioli, crudi | 3.7 / 0.8 / 0.2 / 24 | 2.3 | 1,83 | kcal dichiarate 24 ma 4P+4C+9G = 19.8 (scostamento 21.2%, tolleranza 10%) |
| [007260](https://www.alimentinutrizione.it/tabelle-nutrizionali/007260) | Pere, fresche, senza buccia | 0.3 / 8.8 / 0.1 / 43 | 3.8 | 1,50 | kcal dichiarate 43 ma 4P+4C+9G = 37.3 (scostamento 15.3%, tolleranza 10%) |

**Probabile causa (osservata sui numeri, non una stima mia):** le Tabelle CREA calcolano le kcal includendo l'energia della fibra (circa 1,5-2 kcal per grammo), mentre la formula 4P+4C+9G non la conta. Negli alimenti con molta fibra e poche calorie (verdure, legumi cotti) la differenza supera il 10%. Il valore sulla fonte probabilmente è corretto; è il controllo che per questi alimenti è troppo rigido. Decisione da prendere insieme: tenerli fuori, oppure estendere la formula a 4P+4C+9G+2·fibra.

## 2. Non trovati o non verificabili (8)

Alimenti utili a chi si allena che non ho potuto verificare su una fonte autorevole.

| Alimento | Motivo |
|---|---|
| Tofu | Assente dalle Tabelle CREA (cercato per nome nell'indice di 832 alimenti). Servirebbe una fonte alternativa (USDA FoodData Central) e per ora non l'ho consultata. |
| Seitan | Assente dalle Tabelle CREA. Il valore dipende molto dalla ricetta/marca: serve il prodotto preciso (Open Food Facts) o la tabella USDA. |
| Tempeh, edamame | Assenti dalle Tabelle CREA; non verificati su altre fonti. |
| Skyr | Assente dalle Tabelle CREA. Il valore varia per marca: da inserire come alimento "mio" leggendo l'etichetta, oppure da Open Food Facts con un prodotto preciso. |
| Proteine in polvere (whey, caseine, vegetali) | Non esiste un valore generico: ogni prodotto ha la sua etichetta. Va inserita come alimento "mio" (stato: confezionato) copiando i valori dalla confezione. |
| Semi di chia, lino, zucca, sesamo, girasole | Assenti dalle Tabelle CREA (c'è solo l'olio di sesamo e di girasole); non verificati su altre fonti. |
| Hummus, fiocchi di latte "cottage" di marca | Assenti dalle Tabelle CREA con questi nomi (c'è "Fiocchi di formaggio magro", già nel database). |
| USDA FoodData Central come seconda fonte | Con la chiave pubblica DEMO_KEY il servizio ha risposto 429 (limite di richieste superato) al primo tentativo, quindi non l'ho usato. Si può riprovare con una chiave personale gratuita. |
