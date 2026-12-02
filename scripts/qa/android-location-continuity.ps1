# Comprova el servei Expo amb la pantalla apagada, sense Internet i amb restriccions reals de l'AVD.
param([Parameter(Mandatory)][string]$Report, [string]$Serial = 'emulator-5558')
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') $Serial -Standalone
$AuditUiPath = '/data/local/tmp/terra-optimization-ui.xml'
$lab = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraOptimizationQA:'
if ($Serial -notmatch '^emulator-\d+$' -or (Invoke-AuditAdb emu avd name) -notcontains 'Terra_Uncovered_Visual_20261127' -or !$lab) {
    throw "Cal el perfil TerraOptimizationQA de l'AVD separat."
}
$labId = [int]$lab.Matches[0].Groups[1].Value
if ($labId -le 0 -or ((Invoke-AuditAdb shell id -u) -join '') -ne '0') { throw 'Cal ADB root en un usuari secundari de proves.' }
$previous = [int]((Invoke-AuditAdb shell am get-current-user) -join '')
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$data = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$power = (Invoke-AuditAdb shell settings get global low_power) -join ''
$dbFile = "/data/user/$labId/$AuditPackage/files/SQLite/terra-uncovered.db"
$results = @()
$location = 2.295

function Get-AuditTripData {
    $line = Invoke-AuditAdb shell "sqlite3 $dbFile 'SELECT (SELECT COUNT(*) FROM route_points), (SELECT cells FROM statistics), COALESCE((SELECT MAX(segment) FROM route_points),0);'"
    $values = $line.Trim() -split '\|'
    return @{ fixes = [int]$values[0]; cells = [int]$values[1]; segment = [int]$values[2] }
}

function Record-Case([string]$Name, $Before, [bool]$Grows) {
    $after = Get-AuditTripData
    $script:results += [pscustomobject]@{ case = $Name; before = $Before; after = $after;
        passed = $(if ($Grows) { $after.fixes -gt $Before.fixes -and $after.cells -gt $Before.cells }
                   else { $after.fixes -eq $Before.fixes -and $after.cells -eq $Before.cells }) }
    $results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $Report -Encoding UTF8
    Write-Output $results[-1]
}

function Move-TestRoute([int]$Count = 5) {
    for ($i = 0; $i -lt $Count; $i++) {
        $script:location += 0.00042
        Audit-Gps ($location.ToString('F5', [cultureinfo]::InvariantCulture)) '48.8566'
        Start-Sleep -Seconds 4
    }
}

function Wake-TestScreen {
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
}

try {
    if ($previous -ne $labId) {
        Invoke-AuditAdb shell am switch-user $labId | Out-Null
        Start-Sleep -Seconds 3
    }
    Wake-TestScreen
    foreach ($permission in @('ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION')) {
        Invoke-AuditAdb shell pm grant --user $labId $AuditPackage "android.permission.$permission"
    }
    Invoke-AuditAdb shell cmd location set-location-enabled true --user $labId
    Invoke-AuditAdb shell am start --user $labId -W -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Exploration map' | Out-Null
    Invoke-AuditAdb shell "am start --user $labId -W -a android.intent.action.VIEW -d 'terra-uncovered://settings?section=exploration' -n '$AuditPackage/.MainActivity'" | Out-Null
    Wait-AuditLabel 'Battery saver' | Out-Null
    Tap-AuditLabel 'Battery saver'
    Invoke-AuditAdb shell "am start --user $labId -W -a android.intent.action.VIEW -d 'terra-uncovered://explore' -n '$AuditPackage/.MainActivity'" | Out-Null
    Wait-AuditLabel 'Exploration map' | Out-Null
    Audit-Gps '2.295' '48.8566'
    Tap-AuditLabel 'Start expedition'
    Wait-AuditLabel 'Finish expedition' 12 | Out-Null

    $before = Get-AuditTripData
    Invoke-AuditAdb shell input keyevent 223
    Move-TestRoute
    Record-Case 'screen-off' $before $true
    Wake-TestScreen

    $before = Get-AuditTripData
    Invoke-AuditAdb shell am start --user $labId -a android.settings.SETTINGS | Out-Null
    Move-TestRoute
    Record-Case 'another-app' $before $true

    $before = Get-AuditTripData
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    Move-TestRoute
    Record-Case 'offline' $before $true

    $before = Get-AuditTripData
    Invoke-AuditAdb shell dumpsys battery unplug | Out-Null
    Invoke-AuditAdb shell cmd power set-mode 1 | Out-Null
    Move-TestRoute
    Record-Case 'os-battery-saver-and-offline' $before $true

    Invoke-AuditAdb shell cmd location set-location-enabled false --user $labId
    Start-Sleep -Seconds 14
    $before = Get-AuditTripData
    Move-TestRoute 9
    Record-Case 'gps-disabled' $before $false
    Invoke-AuditAdb shell cmd location set-location-enabled true --user $labId
    Move-TestRoute
    Record-Case 'gps-recovered' $before $true
    Write-Output ("Segment després de la pèrdua de senyal: " + (Get-AuditTripData).segment)

    Invoke-AuditAdb shell am force-stop --user $labId $AuditPackage
    $before = Get-AuditTripData
    Move-TestRoute 3
    Record-Case 'force-stopped' $before $false
    Wake-TestScreen
    Invoke-AuditAdb shell am start --user $labId -W -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Finish expedition' 24 | Out-Null
    Move-TestRoute
    Record-Case 'reopened' $before $true
    Tap-AuditLabel 'Finish expedition'
} finally {
    Wake-TestScreen
    Invoke-AuditAdb shell cmd location set-location-enabled true --user $labId
    if ($power -ne '1') { Invoke-AuditAdb shell cmd power set-mode 0 | Out-Null }
    Invoke-AuditAdb shell dumpsys battery reset | Out-Null
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    if ($wifi -eq '1') { Invoke-AuditAdb shell svc wifi enable }
    if ($data -eq '1') { Invoke-AuditAdb shell svc data enable }
    if ($previous -ne $labId) { Invoke-AuditAdb shell am switch-user $previous | Out-Null }
}
