# Compara el mateix gest i prova els controls amb una base de dades sintètica en un perfil aïllat.
param(
    [Parameter(Mandatory)][string]$Fixture,
    [Parameter(Mandatory)][string]$Output,
    [string]$Serial = 'emulator-5558',
    [switch]$PerformanceOnly,
    [switch]$SkipModes,
    [switch]$OnlyMarkers
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
Confirm-AuditDevice
$profile = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraPhase16QA:'
if (!$profile) { throw 'Cal el perfil de proves TerraPhase16QA.' }
$user = [int]$profile.Matches[0].Groups[1].Value
Assert-Audit ($user -gt 0) 'Les mostres només es poden instal·lar en el perfil secundari.'
$former = (Invoke-AuditAdb shell am get-current-user) -join ''
$wasRoot = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$homeDir = "/data/user/$user/$AuditPackage"
$db = "$homeDir/files/SQLite/terra-uncovered.db"
$sample = "/data/local/tmp/terra-phase25-$user.db"
$size = (Invoke-AuditAdb shell wm size | Select-Object -Last 1) -join ''
if ($size -notmatch '(\d+)x(\d+)') { throw 'No es pot llegir la mida de la pantalla.' }
$width, $height = [int]$Matches[1], [int]$Matches[2]
New-Item -ItemType Directory -Force $Output | Out-Null

function Capture([string]$Name) {
    Save-AuditScreen (Join-Path $Output "$Name.png")
}

function TapPattern([string]$Pattern, [int]$Scrolls = 0) {
    for ($i = 0; $i -le $Scrolls; $i++) {
        $node = (Get-AuditUi).SelectNodes('//*[@enabled="true" and @clickable="true"]') | Where-Object {
            $bounds = [regex]::Matches($_.GetAttribute('bounds'), '\d+')
            ($_.GetAttribute('text') -match $Pattern -or $_.GetAttribute('content-desc') -match $Pattern) -and
                $bounds.Count -eq 4 -and ([int]$bounds[3].Value - [int]$bounds[1].Value) -ge 35
        } | Select-Object -First 1
        if ($node) { Invoke-AuditNode $node; Start-Sleep -Milliseconds 400; return }
        if ($i -lt $Scrolls) {
            Audit-Swipe ([int]($width * .71)) ([int]($height * .76)) ([int]($width * .71)) ([int]($height * .38))
            Start-Sleep -Milliseconds 450
        }
    }
    throw "No s'ha trobat el control $Pattern."
}

function ToggleAtlasBorders {
    for ($i = 0; $i -lt 6; $i++) {
        $toggle = (Get-AuditUi).SelectSingleNode('//*[@checkable="true" and @content-desc="Borders and zones"]')
        if ($toggle) {
            $wasChecked = $toggle.GetAttribute('checked')
            Invoke-AuditNode $toggle
            Start-Sleep -Milliseconds 400
            $next = (Get-AuditUi).SelectSingleNode('//*[@checkable="true" and @content-desc="Borders and zones"]')
            Assert-Audit ($next -and $next.GetAttribute('checked') -ne $wasChecked) 'El filtre de fronteres canvia el seu estat.'
            return
        }
        Audit-Swipe ([int]($width * .71)) ([int]($height * .76)) ([int]($width * .71)) ([int]($height * .38))
    }
    throw "No s'ha trobat l'interruptor de fronteres."
}

function MapOptions { TapPattern 'Views and filters . (Exploration|Territories|GPS tracks)' }
function ReadData([string]$Sql) { (Invoke-AuditAdb shell "sqlite3 $db '$Sql'") -join '' }
function Coordinates { ReadData 'SELECT value FROM preferences WHERE key=char(97,116,108,97,115,86,105,101,119,112,111,114,116);' }
function Progress {
    ReadData 'SELECT (SELECT count(*) FROM cells),(SELECT count(*) FROM territory_strokes),(SELECT count(*) FROM unlock_awards),(SELECT count(*) FROM poi_visits),(SELECT count(*) FROM trips),(SELECT count(*) FROM route_points);'
}
function AssertMarkerCount([int]$Expected, [string]$Message) {
    for ($i = 0; $i -lt 8; $i++) {
        if ((ReadData 'SELECT count(*) FROM markers;') -eq [string]$Expected) { Assert-Audit $true $Message; return }
        Start-Sleep -Milliseconds 250
    }
    Capture 'marker-count-error'
    Assert-Audit $false $Message
}

try {
    if (!$wasRoot) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    Invoke-AuditAdb shell am start-user -w $user | Out-Null
    Invoke-AuditAdb shell pm install-existing --user $user $AuditPackage | Out-Null
    Invoke-AuditAdb shell am switch-user $user | Out-Null
    Start-Sleep -Seconds 4
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    $owner = (Invoke-AuditAdb shell "stat -c '%u:%g' $homeDir") -join ''
    Assert-Audit ($owner -match '^\d+:\d+$') 'El paquet està instal·lat al perfil de proves.'
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    Invoke-AuditAdb push (Resolve-Path -LiteralPath $Fixture).Path $sample | Out-Null
    Invoke-AuditAdb shell "mkdir -p $homeDir/files/SQLite && rm -f ${db}-wal ${db}-shm && cp $sample $db && chmod 600 $db && chown $owner $homeDir/files $homeDir/files/SQLite $db && restorecon -RF $homeDir/files"
    $progressBefore = Progress
    Invoke-AuditAdb shell am start --user $user -W -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Exploration map' 12 | Out-Null
    Start-Sleep -Seconds 6
    Capture 'start'
    if (!$PerformanceOnly -and !$SkipModes -and !$OnlyMarkers) {
        $center = Coordinates
        MapOptions
        TapPattern '^Show legend$'
        Wait-AuditLabel 'Official boundary|Exploration zone' | Out-Null
        Capture 'legend'
        TapPattern '^Hide legend$'
        ToggleAtlasBorders
        Invoke-AuditAdb shell input keyevent 4
        Start-Sleep -Seconds 2
        Capture 'no-boundaries'
        Assert-Audit ((Coordinates) -eq $center) 'El filtre de fronteres conserva la càmera.'

        MapOptions
        ToggleAtlasBorders
        Invoke-AuditAdb shell input keyevent 4
        MapOptions
        TapPattern '^GPS tracks$'
        Invoke-AuditAdb shell input keyevent 4
        Wait-AuditLabel 'Views and filters . GPS tracks' | Out-Null
        Start-Sleep -Seconds 2
        Capture 'physical'
        MapOptions
        TapPattern '^Territories$'
        Invoke-AuditAdb shell input keyevent 4
        Wait-AuditLabel 'Views and filters . Territories' | Out-Null
        Start-Sleep -Seconds 2
        Capture 'territories'
        Assert-Audit ((Coordinates) -eq $center) 'Els modes visuals conserven la càmera.'
    }
    if (!$PerformanceOnly -and !$OnlyMarkers) {
        $center = Coordinates
        MapOptions
        TapPattern '^Full screen$' 5
        Capture 'fullscreen-request'
        Wait-AuditLabel 'Exit full screen' | Out-Null
        Wait-AuditLabel 'Return to north|Zoom in' | Out-Null
        Capture 'fullscreen'
        TapPattern '^Zoom in$'
        Start-Sleep -Seconds 2
        Assert-Audit ((Coordinates) -ne $center) 'El zoom de pantalla completa desa una vista nova.'
        TapPattern '^Zoom out$'
        $gesture = Join-Path (Resolve-Path -LiteralPath $Output).Path 'gesture'
        New-Item -ItemType Directory -Force $gesture | Out-Null
        Send-AuditMapGesture $gesture '38' '1.22' ([int]($width / 2)) ([int]($height * .4))
        Start-Sleep -Seconds 2
        $rotated = (Coordinates) | ConvertFrom-Json
        Assert-Audit ([Math]::Abs($rotated[3]) -gt 3) 'El gest combinat gira la brúixola.'
        TapPattern '^Return to north'
        Start-Sleep -Seconds 2
        $north = (Coordinates) | ConvertFrom-Json
        Assert-Audit ([Math]::Abs($north[3]) -lt 1 -and [Math]::Abs($north[2] - $rotated[2]) -lt .02) 'La brúixola recupera el nord i manté el zoom.'
        Invoke-AuditAdb shell input keyevent 4
        Wait-AuditLabel 'Views and filters . (Exploration|Territories)' | Out-Null
    }
    if (!$PerformanceOnly) {
        MapOptions
        TapPattern '^Markers$' 5
        Capture 'markers-request'
        Wait-AuditLabel 'River archive|Harbour lookout|Old quay' | Out-Null
        Capture 'marker-book'
        TapPattern '^Mark this spot|^Save map center|^Mark map center|^Save this spot' 2
        Wait-AuditLabel 'Marker name|Name' | Out-Null
        Capture 'marker-editor'
        TapPattern '^Marker name$'
        Invoke-AuditAdb shell input text 'QA%sRiverside'
        Invoke-AuditAdb shell input keyevent 4
        Wait-AuditLabel 'QA Riverside' | Out-Null
        TapPattern '^Save$' 5
        AssertMarkerCount 4 'Crear un marcador escriu una fila.'
        TapPattern '^Search markers$'
        Invoke-AuditAdb shell input text 'Riverside'
        Invoke-AuditAdb shell input keyevent 4
        Wait-AuditLabel 'QA Riverside' | Out-Null
        TapPattern '^Edit marker$' 5
        TapPattern '^Favorite place$' 5
        TapPattern '^Save$' 5
        Assert-Audit ((ReadData 'SELECT count(*) FROM markers WHERE id=(SELECT MAX(id) FROM markers) AND category=char(102,97,118,111,114,105,116,101);') -eq '1') 'Editar un marcador conserva la seva clau i canvia la categoria.'
        TapPattern '^Delete marker$' 5
        TapPattern '^Erase$'
        AssertMarkerCount 3 'La confirmació elimina només el marcador de proves.'
        Invoke-AuditAdb shell input keyevent 4
    }

    Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage reset | Out-Null
    $start = [int]($width * .78)
    $end = [int]($width * .26)
    $y = [int]($height * .41)
    for ($i = 0; $i -lt 3; $i++) {
        Audit-Swipe $start $y $end ($y + 15) 190
        Audit-Swipe $end ($y + 15) $start $y 190
    }
    Start-Sleep -Seconds 2
    Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage | Set-Content -Encoding utf8 (Join-Path $Output 'gfxinfo.txt')
    $appProcess = Invoke-AuditAdb shell ps -A -o USER,PID,NAME |
        Select-String "^u${user}_a\d+\s+(\d+)\s+$([regex]::Escape($AuditPackage))$" | Select-Object -First 1
    if ($appProcess) {
        $profileProcess = $appProcess.Matches[0].Groups[1].Value
        Invoke-AuditAdb shell dumpsys meminfo $profileProcess | Set-Content -Encoding utf8 (Join-Path $Output 'meminfo.txt')
    }
    Invoke-AuditAdb shell input keyevent 3
    Start-Sleep -Seconds 1
    Invoke-AuditAdb shell am start --user $user -W -n "$AuditPackage/.MainActivity" | Out-Null
    $resumed = $true
    try { Wait-AuditLabel 'Exploration map' | Out-Null }
    catch {
        $resumed = $false
        Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
        Invoke-AuditAdb shell am start --user $user -W -n "$AuditPackage/.MainActivity" | Out-Null
        Wait-AuditLabel 'Exploration map' | Out-Null
    }
    Capture 'resume'
    $progressAfter = Progress
    Assert-Audit ($progressAfter -eq $progressBefore) 'Les accions del mapa mantenen cel·les, visites, rutes i premis.'
    [ordered]@{ before = $progressBefore; after = $progressAfter; resumed = $resumed; performanceOnly = [bool]$PerformanceOnly; viewport = Coordinates } |
        ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Output 'controls.json')
} finally {
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    Invoke-AuditAdb shell "rm -f $sample"
    Invoke-AuditAdb shell am switch-user $former | Out-Null
    if (!$wasRoot) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
}
