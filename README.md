# HoursCalculator by MG V0

Applicazione web per il **calcolo delle ore di manodopera di un progetto a partire dal planning**,
by Michele Grasselli. Stesso stile di GanttCT e TravelCalculator.
Funziona offline, senza installazione né dipendenze: basta aprire `index.html` nel browser.
Può anche essere installata su Windows con la cartella `HoursCalculator-Installazione`.

## Funzioni

- **Costo orario risorse** in alto, compatto e comprimibile: un campo €/h per categoria.
  I valori di default vengono letti dal file di testo modificabile **`costi-orari.txt`**.
  Un'etichetta segnala i costi diversi dal file; **Ripristina da file** li riallinea,
  **Carica file…** permette di scegliere un altro file di costi.
- **Fasi del progetto** (di default: Progettazione, Procurement, Assemblaggio, Messa a punto, FAT,
  Disassemblaggio, Spedizione, Installazione, SAT): si possono aggiungere, rinominare, duplicare,
  spostare ed eliminare (con annullamento).
- Per ogni fase la **durata in giorni o in settimane**, tradotta in ore con
  **1 giorno = 8 h** e **1 settimana = 5 giorni = 40 h**.
- Per ogni fase le **risorse per categoria**, anche **frazionarie** (es. 1,5): di base valgono per
  tutta la durata della fase.
- **+ Ore secche**: per ogni risorsa di una fase si può aggiungere un numero fisso di ore che si
  somma al totale di quella risorsa nell'attività, senza essere moltiplicato per giorni o settimane
  (funziona anche in una fase senza durata e con 0 risorse).
- **Dettaglio settimane**: la fase viene divisa in settimane da 5 giorni (l'ultima può essere
  parziale, es. 3,5 settimane → S4 da 2,5 giorni) e ogni settimana ha le sue risorse.
  Disattivando il dettaglio si torna al numero medio di risorse che dà le stesse ore.
- **Switch Ore / Euro** nella barra in alto: tutte le cifre (fasi, riepilogo, matrice) passano
  da ore a euro usando i costi orari definiti in alto.
- **Riepilogo** laterale (totale, giorni-uomo, settimane-uomo, costo medio orario, ripartizione
  per attività e per risorsa) e **matrice fasi × risorse** con i totali.
- **Export**: JSON (reimportabile), PDF (A4 orizzontale), Excel (.xlsx). Salvataggio automatico nel browser.

## Il file `costi-orari.txt`

```
HC_COSTI(`
# commenti con #
Acquisti = 30,5
Laboratorio meccatronico = 31
...
`);
```

Una riga per categoria, `Nome = costo €/h` (virgola o punto per i decimali). Si possono aggiungere
o togliere categorie. La prima e l'ultima riga non vanno toccate: servono perché il browser possa
leggere il file anche aprendo l'app con doppio clic (`file://`), senza server.
Se il file manca o non è valido l'app usa i costi interni e lo segnala.

L'app cerca il file accanto a `index.html` e, se non lo trova, nella cartella superiore
(così nel pacchetto il file sta nella radice di `HoursCalculator-Installazione`, ben visibile).

## Struttura

```
index.html                  interfaccia
costi-orari.txt             costi orari di default (modificabile)
css/styles.css              stile (come GanttCT)
js/calc.js                  modello dati e motore di calcolo (window.HCCalc)
js/app.js                   interfaccia, eventi, import/export
js/pdf.js                   generatore PDF senza librerie (window.HCPdf)
js/xlsx.js                  generatore Excel .xlsx senza librerie (window.HCXlsx)
assets/                     icone (generate da crea-pacchetto.ps1 partendo da icon.webp)
crea-pacchetto.ps1          rigenera icone e cartella di installazione
HoursCalculator-Installazione/   cartella da copiare su un altro PC
```

Dopo ogni modifica all'app: `powershell -ExecutionPolicy Bypass -File .\crea-pacchetto.ps1`.

## Installazione su un altro PC

Copia la cartella `HoursCalculator-Installazione` e fai doppio clic su
`Installa HoursCalculator.bat` (nessun permesso di amministratore), oppure usa
`Avvia senza installare.bat`. Dettagli in `HoursCalculator-Installazione/LEGGIMI.txt`.

## Licenza

MIT — vedi `LICENSE`.
