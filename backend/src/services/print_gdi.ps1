param(
  [Parameter(Mandatory=$true)][string]$PrinterName,
  [string]$FilePath = '',
  [int]$Copies = 1,
  [ValidateSet('print', 'calibrate')][string]$Mode = 'print',
  [string]$FontName = 'Consolas',
  [double]$FontSize = 9,
  [string]$AdjustAuto = 'true'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# P/Invoke para obtener un DC de la impresora y medir su área real.
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class PosGdi {
  [DllImport("gdi32.dll", CharSet=CharSet.Auto, SetLastError=true)]
  public static extern IntPtr CreateDC(string driver, string device, string output, IntPtr initData);
  [DllImport("gdi32.dll", SetLastError=true)]
  public static extern bool DeleteDC(IntPtr hdc);
  [DllImport("gdi32.dll", SetLastError=true)]
  public static extern int GetDeviceCaps(IntPtr hdc, int index);
}
"@

function Get-Calibracion {
  param(
    [string]$Printer,
    [string]$Fuente,
    [double]$Tamano
  )

  $doc = New-Object System.Drawing.Printing.PrintDocument
  $doc.PrinterSettings.PrinterName = $Printer
  $areaW = 0.0
  try { $areaW = [double]$doc.DefaultPageSettings.PrintableArea.Width } catch { $areaW = 0 }

  $hdc = [PosGdi]::CreateDC('WINSPOOL', $Printer, $null, [IntPtr]::Zero)
  if ($hdc -eq [IntPtr]::Zero) {
    throw "No se pudo abrir la impresora '$Printer'."
  }

  try {
    $g = [System.Drawing.Graphics]::FromHdc($hdc)
    try {
      $g.PageUnit = [System.Drawing.GraphicsUnit]::Pixel
      $horz = [PosGdi]::GetDeviceCaps($hdc, 8)   # HORZRES
      $vert = [PosGdi]::GetDeviceCaps($hdc, 10)  # VERTRES

      $font = New-Object System.Drawing.Font($Fuente, [float]$Tamano, [System.Drawing.FontStyle]::Regular)
      try {
        $sf = [System.Drawing.StringFormat]::GenericTypographic
        $charW = $g.MeasureString('W', $font, [System.Drawing.PointF]::Empty, $sf).Width
        if ($charW -le 0) { throw 'El ancho de carácter medido es 0.' }

        $max = [Math]::Floor($horz / $charW)
        $dpi = if ($areaW -gt 0) { [Math]::Round($horz * 100 / $areaW, 2) } else { 0 }

        return [PSCustomObject]@{
          maxChars                  = [int]$max
          charWidthPx               = [Math]::Round($charW, 2)
          printableWidthPx          = [int]$horz
          printableHeightPx         = [int]$vert
          printableWidthHundredths  = [Math]::Round($areaW, 2)
          dpi                       = $dpi
          fontName                  = $Fuente
          fontSize                  = $Tamano
        }
      } finally {
        $font.Dispose()
      }
    } finally {
      $g.Dispose()
    }
  } finally {
    [void][PosGdi]::DeleteDC($hdc)
  }
}

# ==================== Modo calibración ====================
if ($Mode -eq 'calibrate') {
  try {
    $cal = Get-Calibracion -Printer $PrinterName -Fuente $FontName -Tamano $FontSize
    $cal | ConvertTo-Json -Compress
    exit 0
  } catch {
    [PSCustomObject]@{ error = $_.Exception.Message } | ConvertTo-Json -Compress
    exit 1
  }
}

# ==================== Modo impresión ====================
if (-not $FilePath -or -not (Test-Path -LiteralPath $FilePath)) {
  Write-Error "No se encontró el archivo del ticket: $FilePath"
  exit 1
}

$text = Get-Content -Path $FilePath -Raw -Encoding UTF8
$script:lines = @($text -split "`r?`n")
if ($script:lines.Count -eq 0) { $script:lines = @('') }

# Las líneas que empiezan con el carácter de control 0x01 van en negrita.
$cleanLines = @($script:lines | ForEach-Object { $_.TrimStart([char]1) })
$maxLen = ($cleanLines | ForEach-Object { $_.Length } | Measure-Object -Maximum).Maximum
if (-not $maxLen -or $maxLen -lt 1) { $maxLen = 32 }

$doc = New-Object System.Drawing.Printing.PrintDocument
$doc.PrinterSettings.PrinterName = $PrinterName
$doc.DocumentName = 'POS Ticket'
$doc.PrintController = New-Object System.Drawing.Printing.StandardPrintController
if ($Copies -gt 1) {
  $doc.PrinterSettings.Copies = $Copies
}

$script:lineIndex = 0
$autoAjuste = ($AdjustAuto -ne 'false')

$doc.add_PrintPage({
  param($sender, $e)

  $g = $e.Graphics
  $area = $e.MarginBounds
  if ($area.Width -le 0 -or $area.Height -le 0) { $area = $e.PageBounds }
  $sf = [System.Drawing.StringFormat]::GenericTypographic

  # Fuente base configurada por el usuario.
  $fontSize = [double]$FontSize
  $font = New-Object System.Drawing.Font($FontName, [float]$fontSize, [System.Drawing.FontStyle]::Regular)

  # Ajuste automático: achica solo si la línea más larga no entra.
  if ($autoAjuste) {
    while ($fontSize -gt 5) {
      $w = $g.MeasureString(('W' * $maxLen), $font, [System.Drawing.PointF]::Empty, $sf).Width
      if ($w -le $area.Width) { break }
      $fontSize -= 0.5
      $font.Dispose()
      $font = New-Object System.Drawing.Font($FontName, [float]$fontSize, [System.Drawing.FontStyle]::Regular)
    }
  }

  $fontBold = New-Object System.Drawing.Font($FontName, [float]$fontSize, [System.Drawing.FontStyle]::Bold)
  $lineHeight = [Math]::Ceiling($g.MeasureString('Wg', $font).Height)
  $y = $area.Top

  while ($script:lineIndex -lt $script:lines.Count) {
    if ($y + $lineHeight -gt $area.Bottom) {
      $e.HasMorePages = $true
      break
    }

    $raw = $script:lines[$script:lineIndex]
    $isBold = $raw.StartsWith([char]1)
    if ($isBold) { $raw = $raw.Substring(1) }

    $useFont = if ($isBold) { $fontBold } else { $font }
    $g.DrawString($raw, $useFont, [System.Drawing.Brushes]::Black, $area.Left, $y, $sf)
    $y += $lineHeight
    $script:lineIndex++
  }

  $font.Dispose()
  $fontBold.Dispose()
})

$doc.Print()
$doc.Dispose()
