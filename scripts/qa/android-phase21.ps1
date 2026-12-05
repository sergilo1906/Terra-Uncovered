# Comprova l'APK beta en un emulador aïllat amb progrés sintètic de la fase 19.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Output,
    [string]$Serial = 'emulator-5566',
    [ValidateSet('TerraPhase19UpdateQA','TerraPhase32QA')][string]$Avd = 'TerraPhase19UpdateQA',
    [int]$PreviousVersionCode = 2,
    [int]$ExpectedVersionCode = 3,
    [switch]$Resume
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = $Avd
$AuditUiPath = '/data/local/tmp/terra-phase21-ui.xml'
Confirm-AuditDevice
if ((Invoke-AuditAdb shell am get-current-user) -ne '0') { throw 'Cal el perfil de laboratori.' }
if ((Invoke-AuditAdb shell id -u) -ne '0') { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
$appDir = "/data/user/0/$AuditPackage"
$db = "$appDir/files/SQLite/terra-uncovered.db"
$metrics = "$appDir/files/SQLite/terra-beta-metrics.db"
$tables = @('cells','territory_strokes','trips','route_points','geography_visits','poi_visits','unlock_awards','markers','statistics')
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$mobile = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$report = [ordered]@{}
New-Item -ItemType Directory -Force -Path $Output | Out-Null
$resultFile = Join-Path $Output 'android-beta.json'
if ($Resume) {
    # Recuperem la comprovació encara que ADB o la interfície del sistema hagin parat l'assaig.
    $saved = Get-Content -Raw -LiteralPath $resultFile | ConvertFrom-Json
    foreach ($property in $saved.PSObject.Properties) { $report[$property.Name] = $property.Value }
    $report.before = [ordered]@{}
    foreach ($property in $saved.before.PSObject.Properties) { $report.before[$property.Name] = $property.Value }
    $tables = @($report.before.Keys)
    if (!$tables.Count -or $report.oldVersion -ne $PreviousVersionCode) { throw 'Falta la comparació inicial amb la versió anterior.' }
}

function Save-Result {
    $report | ConvertTo-Json -Depth 7 | Set-Content -Encoding utf8 -LiteralPath $resultFile
}
function Version-Code {
    $line = Invoke-AuditAdb shell dumpsys package $AuditPackage | Select-String 'versionCode=(\d+)' | Select-Object -First 1
    if ($line) { [int]$line.Matches[0].Groups[1].Value }
}
function Read-Metrics([string]$query) {
    (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 4000' $metrics '$query'") -join ''
}
function Read-Progress {
    $result = [ordered]@{}
    foreach ($table in $tables) {
        $digest = ((Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 4000' $db '.dump $table' | sha256sum") -join '').Split(' ')[0]
        if ($digest -notmatch '^[a-f0-9]{64}$') { throw "No s'ha pogut llegir $table." }
        $result[$table] = $digest
    }
    return $result
}
function Open-Route([string]$route) {
    Invoke-AuditAdb shell "am start -W -a android.intent.action.VIEW -d 'terra-uncovered://$route' -n '$AuditPackage/.MainActivity'" | Out-Null
}
function Tap-Scrolling([string]$label) {
    for ($i = 0; $i -lt 6; $i++) {
        $node = (Get-AuditUi).SelectNodes('//*[@text!="" or @content-desc!=""]') | Where-Object {
            $_.GetAttribute('text') -eq $label -or $_.GetAttribute('content-desc') -eq $label
        } | Select-Object -First 1
        if ($node) { Invoke-AuditNode $node; return }
        Audit-Swipe 540 1900 540 920
    }
    throw "Control de prova no localitzat: $label"
}
function Read-Preview {
    Tap-Scrolling 'Review report before sharing'
    Tap-Scrolling 'Share this report'
    Start-Sleep -Milliseconds 750
    $path = "$appDir/cache/terra-share/Terra-Uncovered-beta.json"
    $contents = (Invoke-AuditAdb shell "cat '$path'") -join ''
    $preview = $contents | ConvertFrom-Json
    Assert-Audit ($preview.schema -eq 1 -and $preview.platform -eq 'android' -and $preview.build -eq "$ExpectedVersionCode") 'El JSON identifica la compilació.'
    Assert-Audit ($contents -notmatch 'latitude|longitude|timestamp|trackId|photo|marker|started_at|deviceId') 'L informe només exporta comptadors.'
    Invoke-AuditAdb shell input keyevent 4
    return $preview
}

try {
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    Invoke-AuditAdb reverse --remove-all
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    if (!$Resume) {
        $report.oldVersion = Version-Code
        Assert-Audit ($report.oldVersion -eq $PreviousVersionCode) 'El codi de la versió anterior coincideix.'
        Invoke-AuditAdb shell am force-stop $AuditPackage
        $report.before = Read-Progress
        Save-Result
        Invoke-AuditAdb install -r (Resolve-Path -LiteralPath $Apk).Path | Out-Null
    }
    $report.newVersion = Version-Code
    Assert-Audit ($report.newVersion -eq $ExpectedVersionCode) 'L actualització instal·la el codi esperat.'
    Open-Route 'explore'
    Wait-AuditLabel 'Exploration map' 14 | Out-Null
    $report.after = Read-Progress
    foreach ($table in $tables) { Assert-Audit ($report.before[$table] -eq $report.after[$table]) "Es manté $table." }
    $report.integrity = (Invoke-AuditAdb shell "sqlite3 $db 'PRAGMA quick_check;'") -join ''
    Assert-Audit ($report.integrity -eq 'ok') 'SQLite conserva la integritat.'
    $report.offline = (Invoke-AuditAdb shell settings get global airplane_mode_on) -eq '1'
    Save-Result

    $report.storageBeforeConsent = (Invoke-AuditAdb shell "if [ -f $metrics ]; then echo yes; else echo no; fi") -join ''
    Assert-Audit ($report.storageBeforeConsent -eq 'no') 'El diagnòstic comença sense fitxer.'
    Open-Route 'settings?section=privacy'
    Tap-Scrolling 'Agree and enable diagnostics'
    Wait-AuditLabel 'Diagnostics are enabled on this phone' 10 | Out-Null
    $report.firstReport = Read-Preview
    Assert-Audit ($report.firstReport.totals.opens -eq 1 -and $report.firstReport.totals.receivedLocations -eq 0) 'El consentiment obre un estudi net.'
    Save-Result
    Save-AuditScreen (Join-Path $Output 'diagnostico-beta.png')

    # El GPS es prova amb ubicacions sintètiques rebudes pel proveïdor natiu de l'emulador.
    foreach ($permission in 'ACCESS_COARSE_LOCATION','ACCESS_FINE_LOCATION','ACCESS_BACKGROUND_LOCATION') {
        Invoke-AuditAdb shell pm grant --user 0 $AuditPackage "android.permission.$permission"
    }
    Open-Route 'settings?section=exploration'
    Wait-AuditLabel 'Automatic exploration' 10 | Out-Null
    $toggle = (Get-AuditUi).SelectSingleNode('//*[@class="android.widget.Switch" and @content-desc="Automatic exploration"]')
    if ($toggle -and $toggle.GetAttribute('checked') -eq 'false') { Invoke-AuditNode $toggle }
    if ((Get-AuditLabels) -match 'Resume tracking') { Tap-AuditLabel 'Resume tracking' }
    Open-Route 'explore'
    Wait-AuditLabel 'Exploration map' 10 | Out-Null
    for ($i = 0; $i -lt 5; $i++) {
        Audit-Gps ((-8.503 + .00033 * $i).ToString([cultureinfo]::InvariantCulture)) '51.9011'
        Start-Sleep -Seconds 4
    }
    Invoke-AuditAdb shell input keyevent 3
    Invoke-AuditAdb shell input keyevent 223
    for ($i = 5; $i -lt 11; $i++) {
        Audit-Gps ((-8.503 + .00033 * $i).ToString([cultureinfo]::InvariantCulture)) '51.9011'
        Start-Sleep -Seconds 4
    }
    $report.gpsRows = Read-Metrics 'SELECT event||char(58)||SUM(count)||char(44) FROM beta_counts GROUP BY event;'
    Assert-Audit ($report.gpsRows -match 'received:[1-9]' -and $report.gpsRows -match 'fix:[1-9]' -and $report.gpsRows -match 'movement:[1-9]') 'El lot GPS confirma activitat, no només permisos.'
    Save-Result
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    Open-Route 'settings?section=exploration'
    if ((Get-AuditLabels) -match 'Pause tracking') { Tap-AuditLabel 'Pause tracking' }
    Open-Route 'settings?section=privacy'
    Tap-Scrolling 'Turn off and erase diagnostics'
    Wait-AuditLabel 'Agree and enable diagnostics' 10 | Out-Null
    $report.countersAfterErasing = [int](Read-Metrics 'SELECT COUNT(*) FROM beta_counts;')
    Assert-Audit ($report.countersAfterErasing -eq 0) 'Revocar buida els comptadors.'
    Save-Result
} finally {
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') {'enable'} else {'disable'})
    Invoke-AuditAdb shell svc data $(if ($mobile -eq '1') {'enable'} else {'disable'})
}
