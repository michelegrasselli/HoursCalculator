# Rimuove "HoursCalculator by MG" installato per l'utente corrente.
# I progetti salvati nel browser restano: esportali prima in JSON se vuoi conservarli.
$ErrorActionPreference = 'Stop'
$desktop  = [Environment]::GetFolderPath('Desktop')
$programs = [Environment]::GetFolderPath('Programs')
$targets = @(
  (Join-Path $desktop 'HoursCalculator by MG V0.lnk'),
  (Join-Path $programs 'HoursCalculator by MG V0.lnk'),
  (Join-Path $programs 'HoursCalculator - Costi orari.lnk'),
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\HoursCalculatorByMG'
)
foreach ($t in $targets) { if (Test-Path $t) { Remove-Item -Recurse -Force $t } }
$dest = Join-Path $env:LOCALAPPDATA 'HoursCalculator'
if (Test-Path $dest) {
  # Se lo script gira dalla cartella installata, la rimozione avviene dopo la chiusura.
  if ($PSScriptRoot -and ($PSScriptRoot.TrimEnd('\') -ieq $dest.TrimEnd('\'))) {
    Start-Process -WindowStyle Hidden -FilePath 'cmd.exe' -ArgumentList "/c timeout /t 2 /nobreak >nul & rmdir /s /q `"$dest`""
  } else {
    Remove-Item -Recurse -Force $dest
  }
}
Write-Host 'HoursCalculator by MG disinstallato.'
