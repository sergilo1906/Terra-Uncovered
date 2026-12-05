# Prova l'actualització i l'arrencada release sense xarxa amb dades sintètiques.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$PreviousApk,
    [Parameter(Mandatory)][string]$Fixture,
    [string]$Benchmarks,
    [Parameter(Mandatory)][string]$Output,
    [string]$Serial = 'emulator-5564',
    [ValidateSet('TerraPhase19QA', 'TerraPhase19UpdateQA', 'TerraPhase32QA')][string]$Avd = 'TerraPhase19QA',
    [int]$PreviousVersionCode = 1,
    [switch]$UpgradeOnly,
    [switch]$Resume
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = $Avd
$AuditUiPath = '/data/local/tmp/terra-phase19-ui.xml'
Confirm-AuditDevice
if ((Invoke-AuditAdb shell am get-current-user) -ne '0') { throw "Esta prueba requiere el perfil limpio del emulador $Avd." }
$rooted = (Invoke-AuditAdb shell id -u) -eq '0'
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$mobile = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$fontScale = (Invoke-AuditAdb shell settings get system font_scale) -join ''
$database = "/data/user/0/$AuditPackage/files/SQLite/terra-uncovered.db"
$sample = '/data/local/tmp/terra-phase19-fixture.sqlite'
$tables = @('cells','territory_strokes','route_points','trips','trip_photos','expedition_archive','statistics',
    'unlock_distance','unlock_awards','geography_visits','poi_visits','achievements','markers','geography_pending','poi_evidence')
if ($UpgradeOnly) {
    # La còpia de fase 32 també conté les taules afegides després de la fase 19.
    $tables += 'visited_places','place_visits','daily_exploration','personal_goals'
}
$report = [ordered]@{}
New-Item -ItemType Directory -Path $Output -Force | Out-Null
$resultFile = Join-Path $Output 'android-release.json'
if ($Resume) {
    # Reprenem després d'una desconnexió d'ADB sense reinstal·lar cap versió anterior.
    $saved = Get-Content -LiteralPath $resultFile -Raw | ConvertFrom-Json
    foreach ($property in $saved.PSObject.Properties) { $report[$property.Name] = $property.Value }
    $report.before = [ordered]@{}
    foreach ($property in $saved.before.PSObject.Properties) { $report.before[$property.Name] = $property.Value }
}

function Select-Data([string]$Sql) { (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 4000' $database '$Sql'") -join '' }
function Save-Result {
    $report | ConvertTo-Json -Depth 6 | Set-Content -Encoding utf8 $resultFile
}
function Version-Code {
    $info = Invoke-AuditAdb shell dumpsys package $AuditPackage
    $line = $info | Select-String 'versionCode=(\d+)' | Select-Object -First 1
    if ($line) { return [int]$line.Matches[0].Groups[1].Value }
}
function Seed-Data([string]$File) {
    Invoke-AuditAdb shell am force-stop $AuditPackage
    $owner = (Invoke-AuditAdb shell "stat -c '%u:%g' $database") -join ''
    if ($owner -notmatch '^\d+:\d+$') { throw 'No se pudo comprobar el propietario de la base sintética.' }
    Invoke-AuditAdb push (Resolve-Path -LiteralPath $File).Path $sample | Out-Null
    Invoke-AuditAdb shell "rm -f ${database}-wal ${database}-shm && cp $sample $database && chown $owner $database && chmod 600 $database && restorecon $database"
    @"
INSERT OR REPLACE INTO preferences VALUES ('welcomed','true'),('language','en'),('localAtlasOnly','true'),
    ('automaticExploration','false'),('catalogDownloadPolicy','off'),('localGpsNoticesSince','0'),
    ('limitMotion','true'),('units','metric'),('trackingProfile','background'),('gpsPower','saving');
UPDATE gps_runtime SET paused=1 WHERE id=1;
"@ | & adb.exe -s $Serial shell "sqlite3 $database"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar la base sintética.' }
}
function Progress-Signature {
    $result = [ordered]@{}
    foreach ($table in $tables) {
        $sha = ((Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 4000' $database '.dump $table' | sha256sum") -join '').Split(' ')[0]
        if ($sha -notmatch '^[a-f0-9]{64}$') { throw "No se pudo comprobar $table." }
        $result[$table] = @{ rows = [int](Select-Data "SELECT COUNT(*) FROM $table;"); sha256 = $sha }
    }
    return $result
}
function Read-Preferences {
    # El registre de l'última obertura s'actualitza cada cop que mostrem l'atles.
    $values = "SELECT key, quote(value) FROM preferences WHERE key<>'lastAtlasVisitAt' ORDER BY key;" |
        & adb.exe -s $Serial shell "sqlite3 -cmd '.timeout 4000' $database"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudieron leer las preferencias sintéticas.' }
    return @($values)
}
function Open-Route([string]$Route) {
    Invoke-AuditAdb shell "am start -W -a android.intent.action.VIEW -d 'terra-uncovered://$Route' -n '$AuditPackage/.MainActivity'"
}
function Measure-Startup([string]$Route = '', [string]$Label = 'Exploration map') {
    # TotalTime el calcula Android. La lectura accessible es guarda a part perquè també inclou uiautomator.
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $times = if ($Route) { Open-Route $Route } else { Invoke-AuditAdb shell am start -W -n "$AuditPackage/.MainActivity" }
    Wait-AuditLabel $Label 14 | Out-Null
    $clock.Stop()
    $measure = [ordered]@{ accessibleSampleMs = [int]$clock.ElapsedMilliseconds }
    foreach ($key in 'LaunchState','TotalTime','WaitTime') {
        $value = $times | Select-String "^$($key):\s*(\w+)" | Select-Object -First 1
        if ($value) { $measure[$key] = $value.Matches[0].Groups[1].Value }
    }
    $memory = Invoke-AuditAdb shell dumpsys meminfo $AuditPackage | Select-String '\bTOTAL PSS:\s*(\d+)' | Select-Object -First 1
    if ($memory) { $measure.pssKiB = [int]$memory.Matches[0].Groups[1].Value }
    return $measure
}

try {
    if (!$rooted) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    Invoke-AuditAdb reverse --remove-all
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    if ($Resume) {
        Assert-Audit ($report.currentVersion -gt $report.oldVersion -and (Version-Code) -eq $report.currentVersion) 'Es reprèn la compilació ja actualitzada.'
        Open-Route 'explore' | Out-Null
        Wait-AuditLabel 'Exploration map' 14 | Out-Null
    } else {
        if ((Version-Code) -gt $PreviousVersionCode) { throw 'El emulador ya contiene una versión posterior. La prueba de actualización no instala una versión anterior.' }
        Invoke-AuditAdb install -r (Resolve-Path -LiteralPath $PreviousApk).Path | Out-Null
        Start-AuditApp
        Wait-AuditLabel 'Skip introduction|Open the map|Exploration map' 14 | Out-Null
        Seed-Data $Fixture
        Open-Route 'explore' | Out-Null
        Wait-AuditLabel 'Exploration map' 10 | Out-Null
        $report.oldVersion = Version-Code
        Assert-Audit ($report.oldVersion -eq $PreviousVersionCode) 'El codi de la versió de partida coincideix.'
        if ($UpgradeOnly) {
            # Esperem que acabi el processament local per comparar el mateix progrés.
            $deadline = (Get-Date).AddSeconds(65)
            do {
                $pending = Select-Data 'SELECT (SELECT count(*) FROM geography_pending WHERE country IS NULL)+(SELECT count(*) FROM poi_evidence WHERE country IS NULL);'
                if ($pending -eq '0') { break }
                Start-Sleep -Seconds 2
            } while ((Get-Date) -lt $deadline)
            Assert-Audit ($pending -eq '0') 'Les cues locals han acabat abans de comparar les dues compilacions.'
            Start-Sleep -Seconds 3
        }
        $report.before = Progress-Signature
        $report.preferencesBefore = @(Read-Preferences)
        $report.schemaBefore = Select-Data 'PRAGMA user_version;'
        $report.offline = (Invoke-AuditAdb shell settings get global airplane_mode_on) -eq '1'
        Save-Result

        Invoke-AuditAdb shell am force-stop $AuditPackage
        Invoke-AuditAdb install -r (Resolve-Path -LiteralPath $Apk).Path | Out-Null
        $report.currentVersion = Version-Code
        Assert-Audit ($report.currentVersion -gt $report.oldVersion) 'La versió de l APK puja sense desinstal lar.'
        $report.cold = Measure-Startup 'explore'
    }
    $report.after = Progress-Signature
    $report.preferencesAfter = @(Read-Preferences)
    Save-Result
    foreach ($table in $tables) {
        Assert-Audit ($report.before[$table].sha256 -eq $report.after[$table].sha256) "Es conserven les files de $table."
    }
    Assert-Audit (-not (Compare-Object $report.preferencesBefore $report.preferencesAfter)) 'Es conserven les preferències de la persona.'
    $report.schemaAfter = Select-Data 'PRAGMA user_version;'
    $report.integrity = Select-Data 'PRAGMA quick_check;'
    Assert-Audit ($report.integrity -eq 'ok') 'SQLite conserva la integritat.'
    Save-Result
    Save-AuditScreen (Join-Path $Output '01-android-mapa-offline.png')
    Invoke-AuditAdb shell input keyevent 3
    $report.warm = Measure-Startup
    $install = (Invoke-AuditAdb shell pm path $AuditPackage | Select-Object -First 1) -replace '^package:',''
    $installDir = $install -replace '/[^/]+$',''
    $report.installedCodeKiB = [long](((Invoke-AuditAdb shell "du -sk $installDir") -join '') -split '\s+')[0]
    $report.privateFilesKiB = [long](((Invoke-AuditAdb shell "du -sk /data/user/0/$AuditPackage") -join '') -split '\s+')[0]
    Save-Result

    if ($UpgradeOnly) { return }

    $cellsBeforeGesture = Select-Data 'SELECT COUNT(*) FROM cells;'
    $beforeScale = Get-AuditLabels | Where-Object { $_ -match 'Map scale' } | Select-Object -First 1
    Tap-AuditLabel 'Zoom in'
    Start-Sleep -Milliseconds 850
    $afterScale = Get-AuditLabels | Where-Object { $_ -match 'Map scale' } | Select-Object -First 1
    Audit-Swipe 540 1140 380 1060
    Wait-AuditLabel 'Exploration map' 6 | Out-Null
    Assert-Audit ($cellsBeforeGesture -eq (Select-Data 'SELECT COUNT(*) FROM cells;')) 'Els gestos conserven el progrés.'
    $report.mapControls = @{ zoomChangedScale = [bool]($beforeScale -and $afterScale -and $beforeScale -ne $afterScale)
        panPreservedCells = $true }
    Save-Result

    Invoke-AuditAdb shell wm size 720x1520
    Invoke-AuditAdb shell wm density 320
    Invoke-AuditAdb shell settings put system font_scale 1.25
    Wait-AuditLabel 'Exploration map' 8 | Out-Null
    Save-AuditScreen (Join-Path $Output '02-android-pantalla-estrecha.png')
    Invoke-AuditAdb shell wm size reset
    Invoke-AuditAdb shell wm density reset
    if (!$fontScale -or $fontScale -eq 'null') { Invoke-AuditAdb shell settings delete system font_scale }
    else { Invoke-AuditAdb shell settings put system font_scale $fontScale }

    $report.screens = [ordered]@{}
    foreach ($item in @(
        @('discover','Discover|Explore'), @('passport','Passport'), @('progress','Progress'),
        @('journal','Journal'), @('stats','Statistics|Progress'), @('history','History|Historical'),
        @('achievements','Achievements|Medals'),
        @('settings','Settings'), @('settings?section=offlineMaps','Offline maps'),
        @('settings?section=backups','Latest generated backup'), @('settings?section=storage','Data and storage')
    )) {
        try {
            Open-Route $item[0] | Out-Null
            Wait-AuditLabel $item[1] 5 | Out-Null
            $name = $item[0] -replace '[?=]','-'
            Save-AuditScreen (Join-Path $Output "$name.png")
            $report.screens[$item[0]] = 'visible'
        } catch {
            $report.screens[$item[0]] = 'pendiente'
            Write-Warning "La pantalla $($item[0]) requiere otra comprobación."
        }
    }
    Save-Result

    if ($Benchmarks) {
        $report.progressCases = [ordered]@{}
        foreach ($count in 1000,10000,100000,1000000) {
            $path = Join-Path $Benchmarks "fog-$count.sqlite"
            if (!(Test-Path -LiteralPath $path)) { throw "Falta la muestra sintética $count." }
            Seed-Data $path
            $measure = Measure-Startup 'explore'
            $measure.cells = [int](Select-Data 'SELECT COUNT(*) FROM cells;')
            $measure.integrity = Select-Data 'PRAGMA quick_check;'
            Assert-Audit ($measure.cells -eq $count -and $measure.integrity -eq 'ok') "Progrés sintètic comprovat per $count cel·les."
            $report.progressCases["$count"] = $measure
            Save-Result
        }
        Seed-Data $Fixture
    }
} finally {
    Invoke-AuditAdb shell wm size reset
    Invoke-AuditAdb shell wm density reset
    if (!$fontScale -or $fontScale -eq 'null') { Invoke-AuditAdb shell settings delete system font_scale }
    else { Invoke-AuditAdb shell settings put system font_scale $fontScale }
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') {'enable'} else {'disable'})
    Invoke-AuditAdb shell svc data $(if ($mobile -eq '1') {'enable'} else {'disable'})
    Invoke-AuditAdb shell "rm -f $sample $AuditUiPath"
}
