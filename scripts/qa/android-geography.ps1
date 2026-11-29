# Comprova la migració i el catàleg GPS amb un perfil de laboratori aïllat.
param(
    [Parameter(Mandatory)][string]$Report,
    [Parameter(Mandatory)][string]$Apk,
    [string]$Serial = 'emulator-5558'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
$AuditUiPath = '/data/local/tmp/terra-geography-qa.xml'
Confirm-AuditDevice
$lab = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraOptimizationQA:'
if (!$lab) { throw 'Cal el perfil secundari TerraOptimizationQA.' }
$labId = [int]$lab.Matches[0].Groups[1].Value
if ($labId -le 0) { throw 'Identificador de laboratori invàlid.' }
$previous = [int]((Invoke-AuditAdb shell am get-current-user) -join '')
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$data = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$db = "/data/user/$labId/$AuditPackage/files/SQLite/terra-uncovered.db"
$result = [ordered]@{}
$wasRoot = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'

function Read-QASql([string]$Sql) {
    return (Invoke-AuditAdb shell "sqlite3 $db '$Sql'") -join "`n"
}

function Read-QAProgress {
    Read-QASql 'SELECT cells, (SELECT COUNT(*) FROM route_points), (SELECT COUNT(*) FROM achievements),
        (SELECT COUNT(*) FROM markers), (SELECT COUNT(*) FROM territory_strokes) FROM statistics WHERE id = 1;'
}

function Wait-Territory([string]$Identifier) {
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        $territories = Read-QASql 'SELECT territory_id FROM geography_visits ORDER BY territory_id;'
        if (($territories -split "`n") -contains $Identifier) { return $territories }
        Start-Sleep -Seconds 1
    }
    throw "No s'ha registrat el territori: $Identifier"
}

function Wake-QAScreen {
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
}

try {
    if (!$wasRoot) {
        Invoke-AuditAdb root | Out-Null
        Invoke-AuditAdb wait-for-device
    }
    Assert-Audit (((Invoke-AuditAdb shell id -u) -join '') -eq '0') 'ADB root al dispositiu de laboratori.'
    $before = Read-QAProgress
    $result.before = $before
    $result.schemaBefore = Read-QASql 'PRAGMA user_version;'
    Invoke-AuditAdb install -r --user $labId (Resolve-Path -LiteralPath $Apk).Path
    Invoke-AuditAdb shell am switch-user $labId | Out-Null
    Start-Sleep -Seconds 4
    Wake-QAScreen
    foreach ($permission in @('ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION')) {
        Invoke-AuditAdb shell pm grant --user $labId $AuditPackage "android.permission.$permission"
    }
    Invoke-AuditAdb shell cmd location set-location-enabled true --user $labId
    Invoke-AuditAdb shell am start --user $labId -W -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Exploration map' 20 | Out-Null
    $result.schemaAfter = Read-QASql 'PRAGMA user_version;'
    $result.afterUpgrade = Read-QAProgress
    Assert-Audit ($result.schemaAfter -eq '8' -and $result.afterUpgrade -eq $before) 'La v8 conserva cel·les, rutes, fites, marcadors i petjades.'
    Tap-AuditLabel 'Profile and settings'
    Wait-AuditLabel 'Balanced' | Out-Null
    Tap-AuditLabel 'Balanced'
    Invoke-AuditAdb shell input keyevent 4
    Wait-AuditLabel 'Start expedition' | Out-Null
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    Audit-Gps '-8.47560' '51.89850'
    Tap-AuditLabel 'Start expedition'
    Wait-AuditLabel 'Finish expedition' 16 | Out-Null
    Invoke-AuditAdb shell input keyevent 223
    foreach ($longitude in '-8.47535','-8.47510','-8.47480') {
        Audit-Gps $longitude '51.89850'
        Start-Sleep -Seconds 4
    }
    $cork = Wait-Territory 'city:IRL:CO-CITY'
    Assert-Audit ($cork -match 'zone:IRL:MUNSTER' -and $cork -match 'group:IRL:CORK') 'Cork es detecta sense xarxa amb la pantalla apagada.'
    $result.cork = $cork -split "`n"
    $result.offlineProgress = Read-QAProgress
    Wake-QAScreen
    Wait-AuditLabel 'Finish expedition' | Out-Null
    Tap-AuditLabel 'Finish expedition'
    Wait-AuditLabel 'Expedition complete' | Out-Null
    Invoke-AuditAdb shell input keyevent 4
    Wait-AuditLabel 'Start expedition' | Out-Null
    Audit-Gps '1.10870' '41.1498'
    Tap-AuditLabel 'Start expedition'
    Wait-AuditLabel 'Finish expedition' 16 | Out-Null
    foreach ($longitude in '1.10895','1.10920','1.10945') {
        Audit-Gps $longitude '41.1498'
        Start-Sleep -Seconds 4
    }
    $reus = Wait-Territory 'municipality:ESP:43123'
    Assert-Audit ($reus -match 'comarca:ESP:08' -and $reus -match 'province:ESP:43' -and $reus -match 'region:ESP:CT') 'Reus, el Baix Camp, Tarragona i Catalunya apareixen al mateix punt.'
    $result.reus = $reus -split "`n"
    Tap-AuditLabel 'Finish expedition'
    Wait-AuditLabel 'Expedition complete' | Out-Null
    Invoke-AuditAdb shell input keyevent 4
    Wait-AuditLabel 'Start expedition' | Out-Null
    Audit-Gps '-77.03690' '38.90720'
    Tap-AuditLabel 'Start expedition'
    Wait-AuditLabel 'Finish expedition' 16 | Out-Null
    foreach ($longitude in '-77.03660','-77.03635','-77.03610') {
        Audit-Gps $longitude '38.90720'
        Start-Sleep -Seconds 4
    }
    Wait-Territory 'country:USA' | Out-Null
    $pending = Read-QASql 'SELECT country, COUNT(*) FROM geography_pending WHERE country IS NOT NULL GROUP BY country;'
    Assert-Audit ($pending -match 'USA\|[1-9]') 'Sense paquet, el país queda identificat i la ruta pendent es conserva.'
    $result.pending = $pending -split "`n"
    Tap-AuditLabel 'Finish expedition'
    Wait-AuditLabel 'Expedition complete' | Out-Null
    $result.integrity = Read-QASql 'PRAGMA quick_check;'
    $result.progress = Read-QAProgress
    Assert-Audit ($result.integrity -eq 'ok') 'SQLite conserva la integritat després de les tres rutes.'
} finally {
    ConvertTo-Json $result -Depth 5 | Set-Content -LiteralPath $Report -Encoding UTF8
    Wake-QAScreen
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    if ($wifi -eq '1') { Invoke-AuditAdb shell svc wifi enable }
    if ($data -eq '1') { Invoke-AuditAdb shell svc data enable }
    if ($previous -ne $labId) { Invoke-AuditAdb shell am switch-user $previous | Out-Null }
    if (!$wasRoot) { Invoke-AuditAdb unroot | Out-Null }
}
