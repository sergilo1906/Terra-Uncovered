# Comprova la migració i la fitxa en un perfil secundari que ja té progrés de prova.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Output,
    [string]$Serial = 'emulator-5558'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
$AuditUiPath = '/data/local/tmp/terra-unlock-qa.xml'
Confirm-AuditDevice
$lab = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraOptimizationQA:'
if (!$lab) { throw 'Cal el perfil secundari TerraOptimizationQA.' }
$user = [int]$lab.Matches[0].Groups[1].Value
Assert-Audit ($user -gt 0) 'El perfil de prova queda separat del perfil principal.'
$path = "/data/user/$user/$AuditPackage/files/SQLite/terra-uncovered.db"
$previous = (Invoke-AuditAdb shell am get-current-user) -join ''
$wasRoot = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$report = [ordered]@{}
New-Item -ItemType Directory -Force -Path $Output | Out-Null

function Query([string]$Sql) { (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 3000' $path '$Sql'") -join "`n" }
function ProgressCounts {
    Query 'SELECT (SELECT count(*) FROM cells),(SELECT count(*) FROM route_points),(SELECT count(*) FROM achievements),
        (SELECT count(*) FROM markers),(SELECT count(*) FROM poi_visits),(SELECT count(*) FROM territory_strokes);'
}

try {
    if (!$wasRoot) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    $report.schemaBefore = Query 'PRAGMA user_version;'
    $report.before = ProgressCounts
    Assert-Audit ((Query 'SELECT COUNT(*) FROM trips WHERE ended_at IS NULL;') -eq '0') 'No hi ha cap expedició de prova oberta.'
    Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $Apk).Path | Out-Null
    Invoke-AuditAdb shell am switch-user $user | Out-Null
    Start-Sleep -Seconds 4
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    Invoke-AuditAdb shell am start --user $user -W -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Exploration map' 25 | Out-Null
    $report.schemaAfter = Query 'PRAGMA user_version;'
    $report.after = ProgressCounts
    Assert-Audit ($report.schemaAfter -eq '10' -and $report.before -eq $report.after) 'La migració conserva el progrés de la fase 13.'

    $deadline = (Get-Date).AddSeconds(55)
    do {
        $report.newMillimeters = Query 'SELECT millimeters FROM unlock_distance WHERE id=1;'
        if ([long]$report.newMillimeters -gt 0) { break }
        Start-Sleep -Seconds 2
    } while ((Get-Date) -lt $deadline)
    Assert-Audit ([long]$report.newMillimeters -gt 0) 'El motor recupera distància nova a partir de les petjades verificades.'
    $report.integrity = Query 'PRAGMA quick_check;'
    Assert-Audit ($report.integrity -eq 'ok') 'SQLite conserva la integritat.'

    Invoke-AuditAdb shell am start --user $user -W -a android.intent.action.VIEW -d 'terra-uncovered://territories?id=group%3AIRL%3ACORK' -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Territories' 25 | Out-Null
    Wait-AuditLabel 'Cork' 20 | Out-Null
    Save-AuditScreen (Join-Path $Output 'cork.png')
    $report.detail = 'Cork'
    $report | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Output 'android.json')
} finally {
    Invoke-AuditAdb shell am switch-user $previous | Out-Null
    if (!$wasRoot) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
}
