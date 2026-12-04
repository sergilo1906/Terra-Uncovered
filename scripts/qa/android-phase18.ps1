# Prova un mapa regional a l'emulador amb una base sintètica. El perfil principal queda intacte.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Fixture,
    [Parameter(Mandatory)][string]$Output,
    [switch]$VerifyRemoval,
    [string]$Serial = 'emulator-5558'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
$AuditUiPath = '/data/local/tmp/terra-phase18-ui.xml'
Confirm-AuditDevice
$lab = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraPhase16QA:'
if (!$lab) { throw 'Cal el perfil secundari TerraPhase16QA.' }
$user = [int]$lab.Matches[0].Groups[1].Value
if ($user -le 0) { throw 'Cal un perfil secundari.' }
$prior = (Invoke-AuditAdb shell am get-current-user) -join ''
$rooted = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$data = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$homeDir = "/data/user/$user/$AuditPackage"
$db = "$homeDir/files/SQLite/terra-uncovered.db"
$maps = "$homeDir/files/terra-maps"
$backup = "/data/local/tmp/terra-phase18-db-$user.db"
$sample = "/data/local/tmp/terra-phase18-input-$user.db"
$inserted = $false
$part = $null
$archive = $null
$report = [ordered]@{}
New-Item -ItemType Directory -Force -Path $Output | Out-Null

function Sql([string]$statement) { (Invoke-AuditAdb shell "sqlite3 -separator , -cmd '.timeout 4000' $db '$statement'") -join '' }
function Counts {
    Sql 'SELECT (SELECT count(*) FROM cells),(SELECT count(*) FROM trips),(SELECT count(*) FROM territory_strokes),(SELECT count(*) FROM unlock_awards);'
}
function Open([string]$route) {
    Invoke-AuditAdb shell "am start --user $user -W -a android.intent.action.VIEW -d 'terra-uncovered://$route' -n '$AuditPackage/.MainActivity'" | Out-Null
}
function Tap([string]$label, [switch]$Scroll) {
    for ($attempt=0; $attempt -lt 7; $attempt++) {
        $node = (Get-AuditUi).SelectNodes('//*[@clickable="true"]') | Where-Object {
            $_.GetAttribute('text') -match $label -or $_.GetAttribute('content-desc') -match $label -or
                @($_.SelectNodes('.//*[@text!=""]') | Where-Object { $_.GetAttribute('text') -match $label }).Count -gt 0
        } | Select-Object -Last 1
        if ($node) { Invoke-AuditNode $node; return }
        if ($Scroll) { Audit-Swipe 530 1900 530 890 320 }
        else { Start-Sleep -Milliseconds 450 }
    }
    throw "Control no localitzat $label"
}
function Find-Label([string]$label, [switch]$Scroll) {
    for ($attempt = 0; $attempt -lt 14; $attempt++) {
        $match = Get-AuditLabels | Where-Object { $_ -match $label }
        if ($match) { return $match }
        if ($Scroll -and $attempt -in 2, 5, 8) { Invoke-AuditAdb shell input swipe 420 760 420 330 420 }
        Start-Sleep -Milliseconds 600
    }
    Save-AuditScreen (Join-Path $Output 'fallo.png')
    throw "Text no localitzat $label"
}
function Screen([string]$name, [string]$label, [switch]$Scroll) {
    Find-Label $label -Scroll:$Scroll | Out-Null
    Save-AuditScreen (Join-Path $Output "$name.png")
}
function Map-Files {
    Invoke-AuditAdb shell "if [ -d '$maps' ]; then find '$maps' -maxdepth 1 -name '*.mbtiles*'; fi" |
        Where-Object { $_ -match '/[0-9a-f-]{36}\.mbtiles(\.part)?$' }
}

try {
    if (!$rooted) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    Invoke-AuditAdb shell am start-user -w $user | Out-Null
    Invoke-AuditAdb shell am switch-user $user | Out-Null
    Start-Sleep -Seconds 4
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $Apk).Path | Out-Null
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    $owner = (Invoke-AuditAdb shell "stat -c '%u:%g' $homeDir") -join ''
    Assert-Audit ($owner -match '^\d+:\d+$') 'Perfil secundari de proves.'
    Invoke-AuditAdb shell "sqlite3 $db '.backup $backup'"
    Invoke-AuditAdb push (Resolve-Path -LiteralPath $Fixture).Path $sample | Out-Null
    Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp $sample $db && chown $owner $db && chmod 600 $db && restorecon $db"
    $inserted = $true
    $report.before = Counts
    $originalMaps = @(Map-Files)
    if ($VerifyRemoval -and $originalMaps.Count) { throw 'Per provar l’eliminació cal que el perfil de laboratori comenci sense mapes locals.' }
    $area = [Uri]::EscapeDataString('{"west":-8.508,"east":-8.440,"south":51.877,"north":51.919}')
    Open "settings?section=offlineMaps&area=$area"
    Screen '01-zona' 'Planned tiles'
    Tap '^Measure a sample tile$' -Scroll
    Screen '02-estimacion' 'Estimate from a sample tile'
    Tap '^Download region$' -Scroll
    Tap '^Continue$'
    $deadline = (Get-Date).AddSeconds(30)
    do {
        $part = Map-Files | Where-Object { $_ -notin $originalMaps -and $_.EndsWith('.part') } | Select-Object -First 1
        if ($part) {
            $tileCount = (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 3000' '$part' 'SELECT count(*) FROM tiles;' 2>/dev/null || echo 0") -join ''
            if ([int]$tileCount -gt 0) { break }
        }
        Start-Sleep -Milliseconds 150
    } while ((Get-Date) -lt $deadline)
    if ($part -and [int]$tileCount -gt 0) {
        $report.tilesBeforeClose = [int]$tileCount
        Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
        Open 'settings?section=offlineMaps'
        if ((Find-Label 'Download pending|Region saved on this device' -Scroll | Out-String) -match 'Download pending') {
            Save-AuditScreen (Join-Path $Output '03-parcial.png')
            Tap '^Resume download$' -Scroll
            $report.resumed = $true
        }
    }
    Screen '04-instalada' 'Region saved on this device' -Scroll
    $archive = Map-Files | Where-Object { $_ -notin $originalMaps -and $_.EndsWith('.mbtiles') } | Select-Object -First 1
    Assert-Audit ([bool]$archive) 'El paquet acabat porta una extensió pròpia.'
    $report.tiles = (Invoke-AuditAdb shell "sqlite3 -separator , '$archive' 'SELECT count(*),sum(received) FROM tiles;'") -join ''
    $report.integrity = (Invoke-AuditAdb shell "sqlite3 '$archive' 'PRAGMA quick_check;'") -join ''
    Assert-Audit ($report.integrity -eq 'ok') 'El fitxer MBTiles és íntegre.'
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    Tap '^Open on the map$' -Scroll
    Find-Label 'Region saved on this device' | Out-Null
    Start-Sleep -Seconds 7
    Screen '05-mapa-sin-red' 'Region saved on this device'
    Open 'settings?section=storage'
    Screen '06-almacenamiento' 'Map cache|Progress database' -Scroll
    Tap '^Clear map cache$' -Scroll
    Tap '^Clear map cache$'
    Start-Sleep -Seconds 2
    Assert-Audit ((Counts) -eq $report.before) 'La memòria cau no canvia les dades personals.'
    Assert-Audit ((Map-Files) -contains $archive) 'El mapa desat es manté després de netejar la memòria cau.'
    if ($VerifyRemoval) {
        Open 'settings?section=offlineMaps'
        Find-Label 'Region saved on this device' -Scroll | Out-Null
        Tap '^Remove region$' -Scroll
        Tap '^(Erase|Delete)$'
        Start-Sleep -Seconds 1
        Assert-Audit ((Map-Files) -notcontains $archive) 'Eliminar la regió treu el seu mapa local.'
        $report.removed = $true
    }
    $report.after = Counts
    Assert-Audit ($report.after -eq $report.before) 'El progrés de prova coincideix amb l’original.'
    $report | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Output 'result.json')
} finally {
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    if ($inserted) { Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp $backup $db && chown $owner $db && chmod 600 $db && restorecon $db" }
    foreach ($file in @($part,$archive)) { if ($file -and $file -notin $originalMaps) { Invoke-AuditAdb shell "rm -f '$file'" } }
    Invoke-AuditAdb shell "rm -f $backup $sample $AuditUiPath"
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') {'enable'} else {'disable'})
    Invoke-AuditAdb shell svc data $(if ($data -eq '1') {'enable'} else {'disable'})
    Invoke-AuditAdb shell am switch-user $prior | Out-Null
    if (!$rooted) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
}
