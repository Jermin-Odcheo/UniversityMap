# Render real bundled university coordinates as an equirectangular dot map.
Add-Type -AssemblyName System.Drawing
$bitmap = [System.Drawing.Bitmap]::new(1200, 630)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$background = [System.Drawing.ColorTranslator]::FromHtml('#0f172a')
$graphics.Clear($background)
$grid = [System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml('#24324b'), 1)
$points = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(160, 56, 189, 248))
$white = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
$muted = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#cbd5e1'))
$heading = [System.Drawing.Font]::new('Arial', 42, [System.Drawing.FontStyle]::Bold)
$subheading = [System.Drawing.Font]::new('Arial', 22)
$small = [System.Drawing.Font]::new('Arial', 14)
foreach ($longitude in -180..180 | Where-Object { $_ % 30 -eq 0 }) {
  $x = 60 + ($longitude + 180) / 360 * 1080
  $graphics.DrawLine($grid, [single]$x, 210, [single]$x, 550)
}
foreach ($latitude in -60..90 | Where-Object { $_ % 30 -eq 0 }) {
  $y = 210 + (90 - $latitude) / 180 * 340
  $graphics.DrawLine($grid, 60, [single]$y, 1140, [single]$y)
}
$records = Get-Content -LiteralPath (Join-Path $PSScriptRoot '../src/data/universities_enriched.json') -Raw | ConvertFrom-Json
foreach ($record in $records) {
  $location = $record.location
  if ($null -ne $location.latitude -and $null -ne $location.longitude -and [Math]::Abs($location.latitude) -le 90 -and [Math]::Abs($location.longitude) -le 180) {
    $x = 60 + ($location.longitude + 180) / 360 * 1080
    $y = 210 + (90 - $location.latitude) / 180 * 340
    $graphics.FillEllipse($points, [single]$x, [single]$y, 3, 3)
  }
}
$graphics.DrawString('UniMap', $heading, $white, 55, 30)
$graphics.DrawString('Explore universities around the world', $subheading, $muted, 60, 112)
$graphics.DrawString('Global university map | uni-map.dev', $small, $muted, 60, 580)
$graphics.DrawString('Locations from the UniMap dataset', $small, $muted, 810, 580)
$destination = Join-Path $PSScriptRoot '../public/social'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$bitmap.Save((Join-Path $destination 'unimap.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
foreach ($resource in @($grid, $points, $white, $muted, $heading, $subheading, $small)) { $resource.Dispose() }
