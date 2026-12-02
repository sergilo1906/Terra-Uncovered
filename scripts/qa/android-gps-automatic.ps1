# Prova el GPS automàtic en un perfil d'emulador separat. No toca el perfil de propietari.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Output,
    [string]$Serial = 'emulator-5558',
    [switch]$SkipNotices
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
$AuditUiPath = '/data/local/tmp/terra-auto-gps.xml'
Confirm-AuditDevice
$qa = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraOptimizationQA:'
if (!$qa) { throw 'Cal el perfil secundari TerraOptimizationQA.' }
$user = [int]$qa.Matches[0].Groups[1].Value
Assert-Audit ($user -gt 0) 'El perfil de prova queda separat del principal.'
$oldUser = (Invoke-AuditAdb shell am get-current-user) -join ''
$wasRoot = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$data = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$db = "/data/user/$user/$AuditPackage/files/SQLite/terra-uncovered.db"
$report = [ordered]@{}
$started = $false
New-Item -ItemType Directory -Force -Path $Output | Out-Null

function Query([string]$sql) { (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 5000' $db '$sql'") -join "`n" }
function Counts {
    Query 'SELECT (SELECT count(*) FROM cells),(SELECT count(*) FROM route_points),(SELECT count(*) FROM territory_strokes),
      (SELECT count(*) FROM poi_visits),(SELECT count(*) FROM achievements),(SELECT count(*) FROM markers),(SELECT count(*) FROM unlock_awards);'
}
function OpenQA([string]$route) {
    Invoke-AuditAdb shell "am start --user $user -W -a android.intent.action.VIEW -d 'terra-uncovered://$route' -n '$AuditPackage/.MainActivity'" | Out-Null
}
function WakeQA {
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
}
function ScrollTo([string]$label, [switch]$OnlySwitch) {
    for ($i=0; $i -lt 8; $i++) {
        $node = (Get-AuditUi).SelectNodes('//*[@text!="" or @content-desc!=""]') | Where-Object {
            ($_.GetAttribute('text') -eq $label -or $_.GetAttribute('content-desc') -eq $label) -and
            (!$OnlySwitch -or $_.GetAttribute('class') -eq 'android.widget.Switch')
        } | Select-Object -First 1
        if ($node) { return $node }
        Audit-Swipe 528 1910 528 1140
    }
    throw "No s'ha trobat el control $label"
}

try {
    if (!$wasRoot) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    $report.schemaBefore = Query 'PRAGMA user_version;'
    $report.before = Counts
    Assert-Audit ((Query 'SELECT count(*) FROM trips WHERE ended_at IS NULL;') -eq '0') 'El perfil inicia la prova sense cap expedició oberta.'
    Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $Apk).Path | Out-Null
    Invoke-AuditAdb shell am switch-user $user | Out-Null
    Start-Sleep -Seconds 4
    WakeQA
    OpenQA 'explore'
    Wait-AuditLabel 'Exploration map' 24 | Out-Null
    $report.after = Counts
    $report.schemaAfter = Query 'PRAGMA user_version;'
    Assert-Audit ($report.schemaAfter -eq '13' -and $report.before -eq $report.after) 'L actualització conserva el progrés i l esquema 13.'

    if (!$SkipNotices) {
        OpenQA 'settings?gps=1'
        Wait-AuditLabel 'Automatic exploration' 15 | Out-Null
        $notice = ScrollTo 'Local discovery notices' -OnlySwitch
        if ($notice.GetAttribute('checked') -ne 'true') {
            Invoke-AuditNode $notice
            Start-Sleep -Seconds 2
            $accept = (Get-AuditUi).SelectSingleNode('//*[@resource-id="com.android.permissioncontroller:id/permission_allow_button"]')
            if ($accept) { Invoke-AuditNode $accept }
        }
    }
    $report.noticeTested = !$SkipNotices
    OpenQA 'settings?section=exploration'
    Wait-AuditLabel 'Automatic exploration' 15 | Out-Null
    $auto = ScrollTo 'Automatic exploration' -OnlySwitch
    Assert-Audit ($auto.GetAttribute('checked') -ne 'true') 'La captura automàtica necessita l’activació explícita.'
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    # L'AVD pot conservar una coordenada d'una prova anterior en un altre continent.
    Audit-Gps '-8.5008' '51.89898'
    Start-Sleep -Seconds 3
    $started = $true
    Invoke-AuditNode $auto
    Start-Sleep -Seconds 3
    Invoke-AuditAdb shell am start --user $user -a android.settings.SETTINGS | Out-Null
    for ($i=0;$i -lt 7;$i++) {
        $lon = (-8.5008 + $i * .00031).ToString([Globalization.CultureInfo]::InvariantCulture)
        Audit-Gps $lon '51.89898'
        Start-Sleep -Seconds 4
    }
    $report.automaticTrip = Query 'SELECT count(*) FROM trips WHERE automatic=1 AND ended_at IS NULL AND meters>20;'
    Assert-Audit ($report.automaticTrip -eq '1') 'El GPS crea una expedició mentre els ajustos d’Android són visibles i sense prémer Inicia.'
    $report.beforeLockPoints = Query 'SELECT count(*) FROM route_points;'
    Invoke-AuditAdb shell input keyevent 223
    for ($i=0;$i -lt 29;$i++) {
        $lon = @('-8.49894','-8.49888','-8.49899')[$i%3]
        Audit-Gps $lon '51.89898'
        Start-Sleep -Seconds 8
        if ((Query 'SELECT count(*) FROM poi_visits WHERE place=char(112,111,105,58,71,78,49,49,56,50,50,54,53,54);') -eq '1') {break}
    }
    Start-Sleep -Seconds 3
    $report.visit = Query 'SELECT count(*) FROM poi_visits WHERE place=char(112,111,105,58,71,78,49,49,56,50,50,54,53,54);'
    $report.award = Query 'SELECT method FROM unlock_awards WHERE territory=char(103,114,111,117,112,58,73,82,76,58,67,79,82,75);'
    $report.noticeEvents = Query 'SELECT count(*) FROM gps_notices;'
    $report.noticeConfigured = (Query 'SELECT count(*) FROM preferences WHERE key=char(108,111,99,97,108,71,112,115,78,111,116,105,99,101,115,83,105,110,99,101) AND CAST(value AS INTEGER)>0;') -eq '1'
    $report.inbox = Query 'SELECT pending FROM gps_runtime WHERE id=1;'
    Assert-Audit ($report.visit -eq '1') 'La permanència al lloc es confirma amb el telèfon bloquejat i sense xarxa.'
    Assert-Audit ($report.award -eq 'adventurer') 'El premi de Cork es desa amb la pantalla apagada.'
    if ($report.noticeTested -and $report.noticeConfigured) { Assert-Audit ([int]$report.noticeEvents -ge 1) 'El motor agrupa i marca l’avís local.' }

    WakeQA
    OpenQA 'explore'
    Wait-AuditLabel 'Exploration map' 20 | Out-Null
    Save-AuditScreen (Join-Path $Output 'map-after-background.png')
    OpenQA 'settings?gps=1'
    Invoke-AuditNode (ScrollTo 'Pause tracking')
    Wait-AuditLabel 'Resume tracking' 16 | Out-Null
    $report.paused = Query 'SELECT paused FROM gps_runtime WHERE id=1;'
    Assert-Audit ($report.paused -eq '1') 'La pausa queda desada.'
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    OpenQA 'settings?gps=1'
    Wait-AuditLabel 'Automatic exploration' 16 | Out-Null
    ScrollTo 'Resume tracking' | Out-Null
    Save-AuditScreen (Join-Path $Output 'paused-after-restart.png')
    $report.afterRestart = Query 'SELECT paused FROM gps_runtime WHERE id=1;'
    $report.integrity = Query 'PRAGMA quick_check;'
    $report | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Output 'result.json')
} finally {
    if ($started) { Invoke-AuditAdb shell am force-stop --user $user $AuditPackage }
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') {'enable'} else {'disable'})
    Invoke-AuditAdb shell svc data $(if ($data -eq '1') {'enable'} else {'disable'})
    Invoke-AuditAdb shell am switch-user $oldUser | Out-Null
    if (!$wasRoot) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
}
