# Proteine – diario alimentare per chi si allena

Un'app web per tracciare le proteine (e calorie e macro) di chi fa allenamento di forza.
Scritta in HTML, CSS e JavaScript puro (moduli ES): **nessun framework, nessun server, nessuna build**.
L'unica libreria esterna è [Chart.js](https://www.chartjs.org/) (da CDN, solo per i grafici).

> **Nota importante.** È uno strumento di monitoraggio e le cifre sono stime. Per un piano personalizzato,
> patologie o allergie parla con un medico o un dietista. L'app non propone mai deficit calorici né obiettivi
> di dimagrimento. Sotto i 18 anni non calcola nessun obiettivo calorico.

## Come si usa

### Provarla sul tuo computer
Serve un server statico (i moduli ES non funzionano aprendo `index.html` con il doppio clic). Dalla cartella `proteine/`:

```bash
python3 -m http.server 8080      # oppure:  npx serve -l 8080
```

poi apri <http://localhost:8080>. Per vederla come sul telefono: F12 → modalità dispositivo.

> I dati stanno nel `localStorage` del browser, che è **separato per indirizzo e porta**: se cambi `8080` in `8081`
> trovi l'app vuota (i dati non sono persi: tornano usando di nuovo la porta di prima).

### Le schermate
| Scheda | A cosa serve |
|---|---|
| **Oggi** | Progressi di proteine, calorie e macro; idee per le proteine che mancano; diario per pasto. Frecce per cambiare giorno. |
| **Alimenti** | Ricerca, filtro per categoria, preferiti ★, scheda con la fonte; creazione dei **tuoi** alimenti. |
| **Pasti** | Pasti salvati: crea, modifica, aggiungi al diario anche in quantità diverse (½×, 1×, 2× o un numero tuo). |
| **Statistiche** | Grafici di 7 e 30 giorni (proteine, calorie, peso), medie, giorni in cui hai raggiunto il minimo proteico, giorni senza dati. Registra qui il peso. |
| **Piano** | I pasti dei prossimi 7 giorni e la lista della spesa con le quantità sommate, spuntabile. |
| **Profilo** | Peso, altezza, età, sesso, attività, obiettivi modificabili; da qui si apre **Dati e backup** (export, import, cancella tutto). |

### Installarla sul telefono (PWA) e usarla offline
1. Pubblicala (vedi sotto: serve `https://`) e aprila dal telefono.
2. Dal menu del browser scegli **Aggiungi a schermata Home** / **Installa app**.
3. Dopo la prima apertura funziona anche **senza rete**: il service worker salva i file dell'app.
   I grafici funzionano offline se hai già aperto una volta la scheda Statistiche con la rete.

I dati restano **su quel dispositivo**. Per passarli su un altro (o per sicurezza) usa **Profilo → Dati e backup**:
*Scarica il backup* crea un file JSON, *Importa* lo rimette (dopo aver controllato che sia valido: se il file è sbagliato
l'app mostra l'errore e non cambia nulla).

## Come pubblicarla gratis con GitHub Pages
1. Metti il repository su GitHub (la cartella `proteine/` può restare dentro il repository).
2. Nel repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, scegli il ramo
   (per esempio `main`) e la cartella `/ (root)`. Il ramo può essere uno qualsiasi, la cartella solo la radice o `/docs`
   ([documentazione ufficiale](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)).
3. Dopo un minuto l'app è su `https://<tuo-utente>.github.io/<repository>/proteine/` (viene servito tutto il repository,
   quindi la sottocartella è raggiungibile).
4. Per i repository privati la disponibilità di Pages dipende dal piano GitHub: controlla la
   [pagina ufficiale](https://docs.github.com/en/pages) prima di contarci.

Cose da sapere:
- **Aggiornare l'app:** quando modifichi un file, aumenta `VERSIONE` in `sw.js` (per esempio `proteine-v2`), altrimenti i
  telefoni continuano a usare la copia salvata. Se aggiungi o togli un file, aggiorna anche `FILE_APP`: un test te lo ricorda.
- **Stesso sito di altre app:** su `github.io/<repository>/` più app condividono lo stesso "dominio" per il browser. Qui
  i nomi dei dati (`proteine-v1`) e della cache (`proteine-…`) sono diversi da quelli dell'app allenamenti, ma l'app
  allenamenti, quando si aggiorna, cancella tutte le cache che non sono sue. Per questo il service worker di Proteine
  **ricostruisce da solo la propria cache** a ogni apertura (con la rete). Se vuoi eliminare il problema alla radice, nel
  `sw.js` dell'app allenamenti filtra la cancellazione per prefisso (`n.startsWith('palestra-')`).
- **Chart.js** è caricato da `cdn.jsdelivr.net` alla versione fissa 4.4.1. Non uso l'attributo di integrità (SRI) perché non
  ho potuto verificare l'hash del file servito dal CDN.

## Struttura dei file
```
proteine/
  index.html            la pagina (una sola; le schermate cambiano con l'indirizzo #/oggi, #/pasti, …)
  manifest.json, sw.js  PWA: nome e icone dell'app; service worker per l'uso offline
  icons/                icone (SVG + PNG)
  css/style.css         tema scuro, mobile-first
  data/alimenti.json    database alimenti (sola lettura): 146 alimenti con la fonte esatta (CREA)
  js/calcoli/           FUNZIONI PURE (nessun DOM, nessun localStorage): macro, obiettivi, suggerimenti, statistiche, spesa…
  js/dati/              forma dei dati: schema, migrazioni, validazione/import (schema.js), localStorage (storage.js), catalogo
  js/ui/                INTERFACCIA: una schermata per file + stato, aiuti DOM, finestre di conferma
  test/                 test con node:test
  tools/                strumenti per costruire e controllare il database alimenti
  DA_VERIFICARE.md      alimenti non inseriti (non verificabili o incoerenti) con il motivo
```
Perché tre cartelle: i **calcoli** si possono provare con Node senza browser (i test); i **dati** sanno come sono salvati
e come migrare; l'**interfaccia** sa solo disegnare e chiamare le altre due. Le schermate non scrivono mai in `localStorage`:
chiamano `modifica()`, che applica la modifica, salva e ridisegna.

### I dati salvati
Un solo oggetto in `localStorage` (chiave `proteine-v1`):
`{ schemaVersion, profilo, preferiti, diario[], pastiSalvati[], alimentiMiei[], pesate[], piano, spesa }`.
Nel diario si salvano **solo id dell'alimento e grammi**, non i macro: i macro si ricalcolano, quindi correggere un
alimento corregge anche la storia. Per cambiare il formato in futuro: aumenta `SCHEMA_VERSION` e aggiungi una funzione
in `MIGRAZIONI` (da versione N a N+1) in `js/dati/schema.js`.

## Test e controlli
Servono solo Node (nessuna installazione). Dalla cartella `proteine/`:
```bash
node --test                    # tutti i test
node tools/verifica-db.js      # controllo di coerenza del database alimenti (kcal ≈ 4P + 4C + 9G + 2·fibre, P+C+G ≤ 100 g)
```

## Regole di calcolo, in breve
- Macro di una voce = valore per 100 g × grammi / 100. Si arrotonda **solo** quando si mostra.
- Crudo e cotto sono alimenti diversi: lo stato è sempre accanto al nome ("Petto di pollo, crudo").
- Proteine: intervallo in g/kg di peso (predefinito 1,4–2,0, International Society of Sports Nutrition, 2017), modificabile.
  Oltre circa 2 g/kg non ci sono benefici aggiuntivi dimostrati, e le proteine non sono il solo fattore.
- Calorie: solo maggiorenni, **stima** di mantenimento (Mifflin-St Jeor × attività), modificabile. Sotto i 18 anni niente target.
- I giorni senza voci sono "senza dati", non zero: non entrano nelle medie.

## Fonti
- Valori nutrizionali: [Tabelle di composizione degli alimenti, CREA](https://www.crea.gov.it/) (ogni alimento ha il link alla sua scheda).
- Proteine: Jäger et al., ISSN position stand, 2017; Morton et al., Br J Sports Med, 2018. Calorie: Mifflin et al., 1990.
  I link sono nell'app (Profilo → Fonti e limiti).
