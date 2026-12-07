# Installa "HoursCalculator by MG" per l'utente corrente (nessun permesso di amministratore richiesto).
# - copia l'app e il file costi-orari.txt in %LOCALAPPDATA%\HoursCalculator
# - crea i collegamenti "HoursCalculator by MG V0" sul Desktop e nel menu Start, con l'icona dell'app
# - crea nel menu Start il collegamento "HoursCalculator - Costi orari" per modificare i costi di default
# - registra la voce in "App installate" di Windows, da cui si può anche disinstallare
$ErrorActionPreference = 'Stop'
$appName      = 'HoursCalculator by MG'
$shortcutName = 'HoursCalculator by MG V0'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$src  = Join-Path $here 'app'
$dest = Join-Path $env:LOCALAPPDATA 'HoursCalculator'
$rates = Join-Path $here 'costi-orari.txt'

if (-not (Test-Path (Join-Path $src 'index.html'))) {
  throw "Cartella 'app' non trovata accanto a questo script: $src"
}

$desktop  = [Environment]::GetFolderPath('Desktop')
$programs = [Environment]::GetFolderPath('Programs')

Write-Host "Copia dei file in $dest ..."
# Svuota la cartella e copia il contenuto di 'app' al suo interno (funziona anche con l'app aperta).
New-Item -ItemType Directory -Force $dest | Out-Null
Get-ChildItem -Force $dest | Remove-Item -Recurse -Force
Copy-Item -Path (Join-Path $src '*') -Destination $dest -Recurse -Force
Copy-Item (Join-Path $here 'disinstalla.ps1') (Join-Path $dest 'disinstalla.ps1') -Force
if (Test-Path $rates) {
  Copy-Item $rates (Join-Path $dest 'costi-orari.txt') -Force
} else {
  Write-Warning "File costi-orari.txt non trovato accanto a questo script: l'app usera' i costi interni."
}

$index = Join-Path $dest 'index.html'
$icon  = Join-Path $dest 'assets\icon.ico'
$url   = ([System.Uri]$index).AbsoluteUri

# Microsoft Edge (presente su Windows 10/11) apre l'app in una finestra dedicata.
$edge = @(
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

$shell = New-Object -ComObject WScript.Shell
foreach ($lnkPath in @((Join-Path $desktop "$shortcutName.lnk"), (Join-Path $programs "$shortcutName.lnk"))) {
  $lnk = $shell.CreateShortcut($lnkPath)
  if ($edge) {
    $lnk.TargetPath = $edge
    $lnk.Arguments  = "--app=`"$url`""
  } else {
    $lnk.TargetPath = $index
  }
  if (Test-Path $icon) { $lnk.IconLocation = "$icon,0" }
  $lnk.WorkingDirectory = $dest
  $lnk.Description      = "$appName - calcolo ore di manodopera"
  $lnk.Save()
}

# Collegamento per modificare i costi orari di default con il Blocco note
$lnk = $shell.CreateShortcut((Join-Path $programs 'HoursCalculator - Costi orari.lnk'))
$lnk.TargetPath  = Join-Path $env:WINDIR 'notepad.exe'
$lnk.Arguments   = "`"$(Join-Path $dest 'costi-orari.txt')`""
$lnk.WorkingDirectory = $dest
$lnk.Description = 'Modifica i costi orari di default di HoursCalculator'
$lnk.Save()

# Voce in Impostazioni > App > App installate (solo utente corrente)
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\HoursCalculatorByMG'
New-Item -Path $key -Force | Out-Null
$uninst = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $dest 'disinstalla.ps1') + '"'
Set-ItemProperty -Path $key -Name DisplayName     -Value $shortcutName
Set-ItemProperty -Path $key -Name DisplayVersion  -Value '0'
Set-ItemProperty -Path $key -Name Publisher       -Value 'Michele Grasselli'
Set-ItemProperty -Path $key -Name DisplayIcon     -Value $icon
Set-ItemProperty -Path $key -Name InstallLocation -Value $dest
Set-ItemProperty -Path $key -Name UninstallString -Value $uninst
Set-ItemProperty -Path $key -Name NoModify -Value 1 -Type DWord
Set-ItemProperty -Path $key -Name NoRepair -Value 1 -Type DWord

Write-Host ''
Write-Host "Installazione di $appName completata."
Write-Host "Avvialo dal collegamento '$shortcutName' sul Desktop o dal menu Start."
Write-Host "Costi orari di default: $(Join-Path $dest 'costi-orari.txt')"
Write-Host "(dal menu Start: 'HoursCalculator - Costi orari')"
