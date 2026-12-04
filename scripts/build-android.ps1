# Genera l'APK de proves i l'AAB de validació des de Windows.
param(
    [ValidateSet('Apk', 'Aab', 'Both')][string]$Target = 'Apk',
    [switch]$Offline,
    [string]$PreviousApk,
    [switch]$Beta
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'windows-env.ps1')
if ((Get-Command npx.cmd, java.exe -ErrorAction SilentlyContinue | Measure-Object).Count -ne 2 -or !$env:ANDROID_HOME) {
    throw 'Se necesitan Node.js, el JDK y ANDROID_HOME. Consulta docs/INSTALAR_ANDROID.md.'
}
$buildTools = Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME 'build-tools') -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' -and (Test-Path (Join-Path $_.FullName 'apksigner.bat')) } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
if (!$buildTools) { throw 'Instala las herramientas de compilación de Android que incluyen apksigner.' }
$apksigner = Join-Path $buildTools.FullName 'apksigner.bat'

function Read-Certificate([string]$File) {
    $report = & $apksigner verify --print-certs $File
    $line = $report | Select-String 'certificate SHA-256 digest: ([a-fA-F0-9]{64})' | Select-Object -First 1
    if ($LASTEXITCODE -ne 0 -or !$line) { throw "No se pudo verificar la firma de $File." }
    return $line.Matches[0].Groups[1].Value
}

function Invoke-AndroidBuild([string]$Task) {
    # PowerShell 5 pot convertir les advertències de Java en errors quan es redirigeix el registre.
    $ErrorActionPreference = 'Continue'
    & .\android\gradlew.bat @gradleOptions $Task
    if ($LASTEXITCODE -ne 0) { throw "Gradle falló en $Task con código $LASTEXITCODE." }
}

$prior = if ($PreviousApk) { (Resolve-Path -LiteralPath $PreviousApk).Path }
$priorCertificate = if ($prior) { Read-Certificate $prior }
$previousStandalone = $env:TERRA_STANDALONE
$previousSigning = $env:TERRA_ANDROID_TEST_SIGNING
$previousBeta = $env:TERRA_BETA
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $env:TERRA_STANDALONE = '1'
    # El paquet de prova activa els diagnòstics voluntaris. L'AAB de validació fa servir el perfil públic.
    $env:TERRA_BETA = if ($Beta -and $Target -ne 'Aab') { '1' } else { '0' }
    & node.exe scripts/check-release.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Configuración de distribución incorrecta.' }
    if (!(Test-Path 'node_modules/expo/package.json')) { throw 'Instala las dependencias con npm ci.' }
    & npx.cmd expo prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'Expo no pudo preparar el proyecto Android.' }
    $version = (Get-Content -Raw -Encoding UTF8 app.json | ConvertFrom-Json).expo.version
    $output = New-Item -ItemType Directory -Force -Path 'dist'
    $gradleOptions = @('-p', 'android', '-PreactNativeArchitectures=arm64-v8a,x86_64', '--max-workers', '2', '--console=plain')
    if ($Offline) { $gradleOptions += '--offline' }

    if ($Target -ne 'Aab') {
        # Fem servir el mateix certificat de proves que a la fase anterior.
        $env:TERRA_ANDROID_TEST_SIGNING = '1'
        Invoke-AndroidBuild ':app:assembleRelease'
        $apk = 'android/app/build/outputs/apk/release/app-release.apk'
        $certificate = Read-Certificate $apk
        if ($priorCertificate -and $certificate -ne $priorCertificate) {
            throw 'El APK tiene otro certificado. Conserva la instalación anterior y usa una copia cifrada antes de trasladar los datos.'
        }
        $suffix = if ($Beta) { '-beta' } else { '' }
        $name = Join-Path $output.FullName "Terra-Uncovered-Android-$version$suffix.apk"
        Copy-Item -LiteralPath $apk -Destination $name -Force
        Get-FileHash -Algorithm SHA256 -LiteralPath $name
    }

    if ($Target -ne 'Apk') {
        # El paquet de validació queda sense signar. El perfil de botiga utilitza la clau de distribució.
        $env:TERRA_ANDROID_TEST_SIGNING = '0'
        if ($Beta -and $Target -eq 'Both') {
            $env:TERRA_BETA = '0'
            & npx.cmd expo prebuild --platform android --no-install
            if ($LASTEXITCODE -ne 0) { throw 'Expo no pudo preparar el perfil de distribución.' }
        }
        Invoke-AndroidBuild ':app:bundleRelease'
        $name = Join-Path $output.FullName "Terra-Uncovered-Android-$version-validacion.aab"
        Copy-Item -LiteralPath 'android/app/build/outputs/bundle/release/app-release.aab' -Destination $name -Force
        Get-FileHash -Algorithm SHA256 -LiteralPath $name
    }
} finally {
    $env:TERRA_ANDROID_TEST_SIGNING = $previousSigning
    $env:TERRA_STANDALONE = $previousStandalone
    $env:TERRA_BETA = $previousBeta
    Pop-Location
}
