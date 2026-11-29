# Imprimeix els topònims generals amb una font lliure perquè l'atles local també tingui rètols.
param(
    [Parameter(Mandatory)][string]$Regular,
    [Parameter(Mandatory)][string]$Italic
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$folder = Join-Path $PSScriptRoot '../assets/atlas-world-labels'
$labels = Get-Content -Encoding utf8 -LiteralPath (Join-Path $folder 'positions.json') -Raw | ConvertFrom-Json
$fonts = [System.Drawing.Text.PrivateFontCollection]::new()
$fonts.AddFontFile((Resolve-Path -LiteralPath $Regular).Path)
$fonts.AddFontFile((Resolve-Path -LiteralPath $Italic).Path)
$family = $fonts.Families[0]

foreach ($label in $labels) {
    foreach ($lang in @('es', 'en')) {
        $text = $label.$lang.ToUpperInvariant()
        $ocean = $label.kind -eq 'ocean'
        $style = if ($ocean) { [System.Drawing.FontStyle]::Italic } else { [System.Drawing.FontStyle]::Regular }
        $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
        $path.AddString($text, $family, [int]$style, 28, [System.Drawing.PointF]::new(0,0), [System.Drawing.StringFormat]::GenericTypographic)
        $bounds = $path.GetBounds()
        $move = [System.Drawing.Drawing2D.Matrix]::new()
        $move.Translate(5 - $bounds.Left, 5 - $bounds.Top)
        $path.Transform($move)
        $bmp = [System.Drawing.Bitmap]::new([int][Math]::Ceiling($bounds.Width + 10), [int][Math]::Ceiling($bounds.Height + 10))
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $halo = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(125, 241, 225, 194), 2.4)
        $halo.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
        $color = if ($ocean) { '#344B4D' } else { '#3B3328' }
        $ink = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml($color))
        try {
            $g.DrawPath($halo, $path)
            $g.FillPath($ink, $path)
            $bmp.Save((Join-Path $folder "$lang-$($label.id).png"), [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
            $ink.Dispose(); $halo.Dispose(); $g.Dispose(); $bmp.Dispose(); $move.Dispose(); $path.Dispose()
        }
    }
}
$fonts.Dispose()
