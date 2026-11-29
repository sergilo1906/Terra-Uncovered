# Comprova una visita sencera sense xarxa en un perfil d'emulador dedicat.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Report,
    [string]$Serial = 'emulator-5558'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
$AuditUiPath = '/data/local/tmp/terra-landmarks-qa.xml'
Confirm-AuditDevice
$lab = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraOptimizationQA:'
if (!$lab) { throw 'Cal el perfil de proves TerraOptimizationQA.' }
$user = [int]$lab.Matches[0].Groups[1].Value
Assert-Audit ($user -gt 0) 'S’utilitza un perfil de proves secundari.'
$path = "/data/user/$user/$AuditPackage/files/SQLite/terra-uncovered.db"
$previous = (Invoke-AuditAdb shell am get-current-user) -join ''
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$data = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$wasRoot = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$result = [ordered]@{}

function Query([string]$Sql) { (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 2500' $path '$Sql'") -join "`n" }
function Wake-LabScreen {
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
}
function Progress-Counts {
    Query 'SELECT cells, (SELECT count(*) FROM route_points), (SELECT count(*) FROM achievements),
        (SELECT count(*) FROM markers), (SELECT count(*) FROM territory_strokes) FROM statistics WHERE id=1;'
}

try {
    if (!$wasRoot) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    $result.schemaBefore = Query 'PRAGMA user_version;'
    $result.progressBefore = Progress-Counts
    Assert-Audit ((Query 'SELECT COUNT(*) FROM trips WHERE ended_at IS NULL;') -eq '0') 'No hi ha cap expedició de prova oberta.'
    Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $Apk).Path
    Invoke-AuditAdb shell am switch-user $user | Out-Null
    Start-Sleep -Seconds 4
    Wake-LabScreen
    foreach ($permission in @('ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION')) {
        Invoke-AuditAdb shell pm grant --user $user $AuditPackage "android.permission.$permission"
    }
    Invoke-AuditAdb shell cmd location set-location-enabled true --user $user
    Invoke-AuditAdb shell am start --user $user -W -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Exploration map' 20 | Out-Null
    $result.schemaAfter = Query 'PRAGMA user_version;'
    $result.progressAfterUpgrade = Progress-Counts
    Assert-Audit ($result.schemaAfter -eq '9' -and $result.progressBefore -eq $result.progressAfterUpgrade) 'L’actualització conserva la ruta, la boira, les fites i els marcadors.'

    Tap-AuditLabel 'Profile and settings'
    Wait-AuditLabel 'Balanced' | Out-Null
    Tap-AuditLabel 'Balanced'
    Invoke-AuditAdb shell input keyevent 4
    Wait-AuditLabel 'Start expedition' | Out-Null
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    Audit-Gps '-8.47400' '51.89800'
    Tap-AuditLabel 'Start expedition'
    Wait-AuditLabel 'Finish expedition' 16 | Out-Null
    Invoke-AuditAdb shell input keyevent 223
    for ($index = 0; $index -lt 27; $index++) {
        $lon = @('-8.47400', '-8.47390', '-8.47410')[$index % 3]
        Audit-Gps $lon '51.89800'
        Start-Sleep -Seconds 8
        if ($index -eq 5) {
            $result.beforeDwell = Query 'SELECT COUNT(*) FROM poi_events WHERE place=char(112,111,105,58,81,51,48,53,52,50,57,52);'
            Assert-Audit ($result.beforeDwell -eq '0') 'El pas breu no confirma el lloc.'
        }
    }
    $result.visit = Query 'SELECT visits,dwell,territories FROM poi_visits WHERE place=char(112,111,105,58,81,51,48,53,52,50,57,52);'
    $result.events = Query 'SELECT COUNT(*) FROM poi_events WHERE place=char(112,111,105,58,81,51,48,53,52,50,57,52);'
    Assert-Audit ($result.visit -match '^1\|\d+\|.*country:IRL' -and $result.events -eq '1') 'English Market s’ha registrat una vegada amb la pantalla apagada i sense Internet.'
    $result.integrity = Query 'PRAGMA quick_check;'
    Assert-Audit ($result.integrity -eq 'ok') 'SQLite conserva la integritat.'
    Wake-LabScreen
    Wait-AuditLabel 'Finish expedition' | Out-Null
    Save-AuditScreen (Join-Path (Split-Path $Report -Parent) 'landmarks-map.png')
    Tap-AuditLabel 'Finish expedition'
    Wait-AuditLabel 'Expedition complete' | Out-Null
    Invoke-AuditAdb shell input keyevent 4
    Wait-AuditLabel 'Expand expedition panel' | Out-Null
    $expand = (Get-AuditUi).SelectNodes('//*[@content-desc]') | Where-Object {
        $_.GetAttribute('content-desc') -like 'Expand expedition panel*'
    } | Select-Object -First 1
    Invoke-AuditNode $expand
    Tap-AuditLabel 'Places to discover'
    Wait-AuditLabel 'Places to discover' | Out-Null
    Save-AuditScreen (Join-Path (Split-Path $Report -Parent) 'landmarks-list.png')
    $result.placesScreen = $true
} finally {
    ConvertTo-Json $result -Depth 4 | Set-Content -LiteralPath $Report -Encoding UTF8
    Wake-LabScreen
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    if ($wifi -eq '1') { Invoke-AuditAdb shell svc wifi enable }
    if ($data -eq '1') { Invoke-AuditAdb shell svc data enable }
    if ($previous -ne "$user") { Invoke-AuditAdb shell am switch-user $previous | Out-Null }
    if (!$wasRoot) { Invoke-AuditAdb unroot | Out-Null }
}
