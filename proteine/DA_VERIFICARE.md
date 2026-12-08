# Alimenti da verificare

Questi alimenti **non** sono nel database ufficiale (`data/alimenti.json`).
Il file è generato da `node tools/costruisci-db.js`: non modificare a mano la parte automatica.

## 1. Scartati dal controllo di coerenza (0)

Valori letti dalla fonte, ma kcal ≈ 4P+4C+9G+2·fibra (±10%) o P+C+G ≤ 100 g non tornano. Non li ho "aggiustati": finché non si capisce da dove viene lo scostamento restano fuori.

_Nessuno._

**Nota sulla fibra:** in una prima versione il controllo era solo 4P+4C+9G e scartava 15 alimenti ricchi di fibra (verdure, legumi cotti, pere). Sui numeri la differenza risultava sempre di circa 1,4-1,9 kcal per grammo di fibra: le Tabelle CREA contano l'energia della fibra. Su decisione concordata il controllo ora usa 4P+4C+9G+2·fibra e quei 15 alimenti sono rientrati nel database.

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
