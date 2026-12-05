# Comprova la configuració i prepara el paquet Hermes local sense iniciar EAS Build.
param([string]$Output = 'dist/ios', [switch]$Beta)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows-env.ps1')
if (!(Get-Command npx.cmd -ErrorAction SilentlyContinue)) { throw 'Instala Node.js y npm.' }
$standalone = $env:TERRA_STANDALONE
$previousBeta = $env:TERRA_BETA
Push-Location (Join-Path $PSScriptRoot '..')
try {
    & node.exe scripts/check-release.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Configuración de distribución incorrecta.' }
    if (!(Test-Path 'node_modules/expo/package.json')) { throw 'Instala las dependencias con npm ci.' }
    $env:TERRA_STANDALONE = '1'
    # Fem servir el mateix indicador que el perfil preview quan preparem una beta.
    $env:TERRA_BETA = if ($Beta) { '1' } else { '0' }
    $raw = & npx.cmd expo config --type introspect --json
    if ($LASTEXITCODE -ne 0) { throw 'Expo no pudo comprobar la configuración iOS.' }
    $config = ($raw -join [Environment]::NewLine) | ConvertFrom-Json
    if ($config.ios.bundleIdentifier -ne 'app.terrauncovered.mobile' -or
        $config.ios.infoPlist.UIBackgroundModes -notcontains 'location' -or
        $config.extra.betaMetrics -ne $Beta.IsPresent) {
        throw 'Comprueba el identificador iOS, el modo location de segundo plano y el perfil beta.'
    }
    & npx.cmd expo export --platform ios --output-dir $Output
    if ($LASTEXITCODE -ne 0) { throw 'Metro no pudo generar el bundle iOS.' }
    Write-Output "Bundle Hermes en $((Resolve-Path -LiteralPath $Output).Path)."
    Write-Output 'La instalación en iPhone requiere una compilación nativa firmada. Consulta docs/INSTALAR_IPHONE_WINDOWS.md.'
} finally {
    $env:TERRA_STANDALONE = $standalone
    $env:TERRA_BETA = $previousBeta
    Pop-Location
}
