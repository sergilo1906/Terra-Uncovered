# Compara memòria, CPU i fotogrames durant els mateixos gestos amb tres bases sintètiques.
param(
    [Parameter(Mandatory)][string]$DatasetDirectory,
    [string]$Serial = 'emulator-5556',
    [string]$Report = (Join-Path $env:TEMP 'terra-android-benchmark.json')
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') $Serial
Confirm-AuditDevice

function Get-CpuTicks {
    $appProcess = ((Invoke-AuditAdb shell pidof $AuditPackage) -join '').Trim()
    $stat = (Invoke-AuditAdb shell run-as $AuditPackage cat "/proc/$appProcess/stat") -join ''
    $fields = ($stat.Substring($stat.LastIndexOf(')') + 1).Trim() -split '\s+')
    return [long]$fields[11] + [long]$fields[12]
}

function Read-Number([string]$Text, [string]$Pattern) {
    $match = [regex]::Match($Text, $Pattern)
    if (!$match.Success) { throw "No s'ha pogut llegir la mètrica: $Pattern" }
    return [int]$match.Groups[1].Value
}

function Measure-Gestures([int]$TicksPerSecond) {
    Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage reset | Out-Null
    $before = Get-CpuTicks
    $timer = [Diagnostics.Stopwatch]::StartNew()
    for ($index = 0; $index -lt 7; $index++) {
        Audit-Swipe 338 1090 628 1125 380
        Audit-Swipe 628 1125 338 1090 380
    }
    Start-Sleep -Milliseconds 750
    $timer.Stop()
    $cpuSeconds = ((Get-CpuTicks) - $before) / $TicksPerSecond
    $mem = (Invoke-AuditAdb shell dumpsys meminfo $AuditPackage) -join ' '
    $frames = (Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage) -join " "
    $data = @{
        seconds = [Math]::Round($timer.Elapsed.TotalSeconds, 2)
        appCpuSeconds = [Math]::Round($cpuSeconds, 2)
        appCpuOneCorePercent = [Math]::Round(100 * $cpuSeconds / $timer.Elapsed.TotalSeconds, 1)
        pssKiB = Read-Number $mem 'TOTAL PSS:\s+(\d+)'
        frames = Read-Number $frames 'Total frames rendered:\s+(\d+)'
        slowFrames = Read-Number $frames 'Janky frames:\s+(\d+)'
        frameP50Ms = Read-Number $frames '50th percentile:\s+(\d+)'
        frameP95Ms = Read-Number $frames '95th percentile:\s+(\d+)'
    }
    return $data
}

$ticks = [int]((Invoke-AuditAdb shell getconf CLK_TCK) -join '')
$entries = @()
foreach ($cells in @(1000, 10000, 100000)) {
    # Les mostres s'importen només a l'AVD d'auditoria amb un APK de depuració.
    $dataset = Join-Path $DatasetDirectory "fog-$cells.sqlite"
    if (-not (Test-Path -LiteralPath $dataset -PathType Leaf)) { throw "Falta el fitxer $dataset" }
    Confirm-AuditDevice
    Invoke-AuditAdb shell pm clear $AuditPackage | Out-Null
    Invoke-AuditAdb push $dataset /data/local/tmp/terra-audit-fog.sqlite | Out-Null
    Invoke-AuditAdb shell run-as $AuditPackage mkdir -p files/SQLite
    Invoke-AuditAdb shell run-as $AuditPackage cp /data/local/tmp/terra-audit-fog.sqlite files/SQLite/terra-uncovered.db
    Start-AuditApp
    Open-AuditAtlas
    Wait-AuditLabel 'Area uncovered' | Out-Null
    $start = Get-AuditUi
    $area = $start.SelectNodes('//*[@content-desc!=""]') | Where-Object { $_.GetAttribute('content-desc') -match '^Area uncovered' } | Select-Object -First 1
    if (!$area -or $area.GetAttribute('content-desc') -match '\D0 m') { throw 'La mostra de boira no s ha carregat.' }
    Start-Sleep -Seconds 4
    $street = Measure-Gestures $ticks
    for ($index = 0; $index -lt 4; $index++) { Tap-AuditLabel 'Zoom out' }
    Start-Sleep -Seconds 3
    $city = Measure-Gestures $ticks
    $entries += [pscustomobject]@{ cells = $cells; street = $street; city = $city }
}
$entries | ConvertTo-Json -Depth 4 | Tee-Object -FilePath $Report
