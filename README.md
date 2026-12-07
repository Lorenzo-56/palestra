# Palestra – diario allenamenti (PWA)

App in HTML, CSS e JavaScript puri. I dati restano solo nel browser (localStorage).

## Provarla sul computer
- **Veloce:** fai doppio clic su `index.html`. Funziona tutto tranne l'installazione e l'uso offline, perché il service worker richiede `http://`.
- **Completa:** dalla cartella che contiene `server.js`, esegui `node server.js` e apri http://localhost:8765.

## Dati di esempio
Vai su Storico → Importa JSON → scegli `esempio-dati.json`: 10 settimane di schede e allenamenti con una progressione. Poi apri Progressi.
L'import **sostituisce** i dati presenti: fai prima un export se hai dati veri.

## Pubblicarla gratis su GitHub Pages
1. Crea un account su github.com e un nuovo repository pubblico (per esempio `palestra`).
2. Premi "uploading an existing file" e trascina **il contenuto** di questa cartella (index.html, css, js, icons, manifest.json, sw.js…). Poi premi Commit.
3. Apri Settings → Pages → Source: "Deploy from a branch", Branch: `main` / `(root)` → Save.
4. Dopo 1–2 minuti l'app è su `https://TUONOME.github.io/palestra/`.
5. Sul telefono apri quel link:
   - **Android (Chrome):** menu ⋮ → "Installa app" (o "Aggiungi a schermata Home").
   - **iPhone (Safari):** pulsante Condividi → "Aggiungi alla schermata Home".

Quando modifichi i file, aumenta `VERSIONE` in `sw.js` (per esempio `palestra-v2`) così i telefoni scaricano la versione nuova.

## Limiti da conoscere
- Con lo schermo bloccato il browser mette in pausa JavaScript. Il conto del timer resta giusto perché è calcolato dall'orario di fine, ma suono e vibrazione partono quando torni nell'app. Mentre l'allenamento è in corso, la Wake Lock tiene comunque lo schermo acceso.
- iPhone non supporta la vibrazione dal browser.
- Se cancelli i dati del browser perdi tutto: esporta un backup ogni tanto.
