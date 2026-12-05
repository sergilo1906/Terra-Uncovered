# Comprova el codi i les versions d'Expo abans de generar una compilació.
param([switch]$Benchmarks)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows-env.ps1')
if ((Get-Command npm.cmd, npx.cmd -ErrorAction SilentlyContinue | Measure-Object).Count -ne 2) {
    throw 'Instala Node.js y npm antes de ejecutar las comprobaciones.'
}

function Invoke-Check([string]$Failure, [string]$Command, [string[]]$Arguments) {
    # Jest escriu resultats i avisos a stderr. Comprovem si falla amb el codi de sortida.
    $ErrorActionPreference = 'Continue'
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw $Failure }
}

$previousGps = $env:TERRA_GPS_BENCHMARK
$previousUnlocks = $env:TERRA_UNLOCK_BENCHMARK
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if ($Benchmarks) { $env:TERRA_GPS_BENCHMARK = '1'; $env:TERRA_UNLOCK_BENCHMARK = '1' }
    Invoke-Check 'Configuración de distribución incorrecta.' node.exe @('scripts/check-release.cjs')
    Invoke-Check 'Falló la comprobación de tipos.' npm.cmd @('run', 'typecheck')
    Invoke-Check 'Falló ESLint.' npm.cmd @('run', 'lint')
    Invoke-Check 'Fallaron las pruebas de Jest.' npm.cmd @('test', '--', '--runInBand')
    Invoke-Check 'Hay dependencias incompatibles con Expo.' npx.cmd @('expo', 'install', '--check')
    Invoke-Check 'Expo Doctor detectó problemas.' npx.cmd @('expo-doctor')
} finally {
    $env:TERRA_GPS_BENCHMARK = $previousGps
    $env:TERRA_UNLOCK_BENCHMARK = $previousUnlocks
    Pop-Location
}
