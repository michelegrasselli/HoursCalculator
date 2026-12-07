# HoursCalculator by MG — istruzioni di lavoro

App web statica senza dipendenze (stile GanttCT / TravelCalculator), interfaccia in italiano.

## Dopo ogni modifica all'app

1. Rigenera icone e pacchetto: `powershell -NoProfile -ExecutionPolicy Bypass -File .\crea-pacchetto.ps1`
2. Disinstalla e reinstalla l'app su questo PC:
   - `powershell -NoProfile -ExecutionPolicy Bypass -File .\HoursCalculator-Installazione\disinstalla.ps1`
   - `powershell -NoProfile -ExecutionPolicy Bypass -File .\HoursCalculator-Installazione\installa.ps1`
3. Commit e push su `origin main` (https://github.com/michelegrasselli/HoursCalculator).

## Requisiti fissi

- Sempre presenti gli export **PDF**, **Excel (.xlsx)** e **JSON**; il JSON deve restare
  reimportabile con "Importa" (`HCCalc.normalize` deve accettare ogni campo nuovo del progetto).
- La label "HoursCalculator by Michele Grasselli" resta nell'intestazione.
- I costi orari di default vengono da `costi-orari.txt`; la prima e l'ultima riga del file
  (il richiamo `HC_COSTI(...)`) servono per leggerlo anche via `file://` e vanno mantenute.
