# Rigenera le icone (assets/icon.png e assets/icon.ico) e la cartella
# "HoursCalculator-Installazione" con i file aggiornati dell'app.
# Uso:  powershell -ExecutionPolicy Bypass -File .\crea-pacchetto.ps1
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root   = Split-Path -Parent $MyInvocation.MyCommand.Path
$pkg    = Join-Path $root 'HoursCalculator-Installazione'
$app    = Join-Path $pkg 'app'
$assets = Join-Path $root 'assets'

# --- disegno dell'icona (da icon.webp): orologio con anello azzurro petrolio,
#     quadrante bianco, lancette alle 7; sfondo trasparente.
function New-IconBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $c = $size / 2.0
  $R = $size * 0.49
  $teal  = [System.Drawing.Color]::FromArgb(255, 2, 137, 172)
  $brush = New-Object System.Drawing.SolidBrush $teal
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)

  # anello
  $g.FillEllipse($brush, [single]($c - $R), [single]($c - $R), [single](2 * $R), [single](2 * $R))
  $ri = $R * 0.734
  $g.FillEllipse($white, [single]($c - $ri), [single]($c - $ri), [single](2 * $ri), [single](2 * $ri))

  # lancette (spessore minimo leggibile nelle icone piccole)
  $w = [Math]::Max($R * 0.094, 1.3)
  $pen = New-Object System.Drawing.Pen $teal, ([single]$w)
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawLine($pen, [single]$c, [single]($c - 0.5625 * $R), [single]$c, [single]($c - 0.151 * $R))
  $g.DrawLine($pen, [single]($c - 0.106 * $R), [single]($c + 0.099 * $R), [single]($c - 0.316 * $R), [single]($c + 0.309 * $R))
  $dr = [Math]::Max($R * 0.076, 0.9)
  $g.FillEllipse($brush, [single]($c - $dr), [single]($c - $dr), [single](2 * $dr), [single](2 * $dr))
  $g.Dispose()
  return $bmp
}
function Get-PngBytes([int]$size) {
  $bmp = New-IconBitmap $size
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  return ,$ms.ToArray()
}

New-Item -ItemType Directory -Force $assets | Out-Null
[System.IO.File]::WriteAllBytes((Join-Path $assets 'icon.png'), (Get-PngBytes 256))
$sizes = 16, 24, 32, 48, 64, 128, 256
$pngs = @(); foreach ($sz in $sizes) { $pngs += ,(Get-PngBytes $sz) }
$ms = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $ms
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $sz = $sizes[$i]; $len = $pngs[$i].Length
  $dim = if ($sz -ge 256) { 0 } else { $sz }
  $bw.Write([byte]$dim); $bw.Write([byte]$dim); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$len); $bw.Write([UInt32]$offset)
  $offset += $len
}
foreach ($p in $pngs) { $bw.Write($p) }
$bw.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $assets 'icon.ico'), $ms.ToArray())
$bw.Dispose()
Write-Host 'Icone rigenerate in assets\'

# --- copia dell'app nel pacchetto
if (Test-Path $app) { Remove-Item -Recurse -Force $app }
New-Item -ItemType Directory -Force $app | Out-Null
Copy-Item (Join-Path $root 'index.html') $app
Copy-Item (Join-Path $root 'LICENSE')    $app
foreach ($d in 'css', 'js', 'assets') {
  Copy-Item -Recurse (Join-Path $root $d) (Join-Path $app $d)
}
# il file dei costi orari sta nella radice del pacchetto, ben visibile e modificabile
Copy-Item (Join-Path $root 'costi-orari.txt') (Join-Path $pkg 'costi-orari.txt') -Force
Write-Host "Pacchetto aggiornato in: $pkg"
