# Captures i recorreguts sobre dades sintètiques. Al final restaurem el perfil de laboratori.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Fixtures,
    [Parameter(Mandatory)][string]$Output,
    [string]$ReferenceApk,
    [string]$Serial = 'emulator-5558',
    [string[]]$Only = @(),
    [switch]$ScreensOnly,
    [switch]$DesignEvidence,
    [switch]$ExpectRadioChecked,
    [switch]$NavigationEvidence,
    [switch]$DiscoveryEvidence,
    [switch]$ReferenceDiscovery,
    [switch]$ExpeditionEvidence,
    [switch]$StorageEvidence,
    [switch]$ProgressEvidence,
    [switch]$ReferenceProgress
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
$AuditUiPath = '/data/local/tmp/terra-phase17-ui.xml'
Confirm-AuditDevice
$lab = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraPhase16QA:'
if (!$lab) { throw 'Cal un perfil secundari TerraPhase16QA.' }
$user = [int]$lab.Matches[0].Groups[1].Value
if ($user -le 0) { throw 'El perfil principal queda fora de la prova.' }
$previousUser = (Invoke-AuditAdb shell am get-current-user) -join ''
$rooted = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$data = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$font = (Invoke-AuditAdb shell settings --user $user get system font_scale) -join ''
$homeDir = "/data/user/$user/$AuditPackage"
$db = "$homeDir/files/SQLite/terra-uncovered.db"
$saved = "/data/local/tmp/terra-ui-phase17-db-$user.db"
$incoming = "/data/local/tmp/terra-ui-phase17-fixture-$user.db"
$name = "$AuditPackage/.MainActivity"
$results = @()
$replaced = $false
$changedNetwork = $false
$changedFont = $false
$changedSize = $false
$changedPermissions = $false
$downloaded = $null
$exported = $null
$finalInstalled = $false
New-Item -ItemType Directory -Force -Path $Output | Out-Null

function Sql([string]$statement) { (Invoke-AuditAdb shell "sqlite3 -separator , -cmd '.timeout 4000' $db '$statement'") -join '' }
function Counts {
    Sql "SELECT (SELECT count(*) FROM cells),(SELECT count(*) FROM trips),(SELECT count(*) FROM territory_strokes),(SELECT count(*) FROM unlock_awards),(SELECT count(*) FROM poi_visits);"
}
function Location-Permissions {
    $permissions = @(Invoke-AuditAdb shell dumpsys package $AuditPackage)
    for ($i = 0; $i -lt $permissions.Count; $i++) {
        if ($permissions[$i] -match "^\s+User ${user}: ceDataInode=") {
            return $permissions[$i..($i+23)] | Where-Object { $_ -match 'ACCESS_(FINE|COARSE|BACKGROUND)_LOCATION:' }
        }
    }
    throw 'No es troba l’estat original dels permisos.'
}
function Prepare-LocationPermissions {
    if ($changedPermissions) { return }
    $locationPermissions = @(Location-Permissions)
    if ($locationPermissions.Count -ne 3 -or ($locationPermissions -match 'granted=true|USER_SET|USER_FIXED')) {
        throw 'Aquesta prova de permisos necessita el perfil secundari sense permisos assignats.'
    }
    $script:changedPermissions = $true
}
function Reset-LocationPermissions {
    foreach ($permission in 'ACCESS_BACKGROUND_LOCATION', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION') {
        Invoke-AuditAdb shell pm revoke --user $user $AuditPackage "android.permission.$permission"
        Invoke-AuditAdb shell pm clear-permission-flags --user $user $AuditPackage "android.permission.$permission" user-set user-fixed
    }
}
function Set-Fixture([string]$file) {
    $source = (Resolve-Path -LiteralPath (Join-Path $Fixtures $file)).Path
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    Invoke-AuditAdb push $source $incoming | Out-Null
    Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp $incoming $db && chown $owner $db && chmod 600 $db && restorecon $db"
    $script:replaced = $true
}
function Open-Route([string]$route = '') {
    if ($route) {
        Invoke-AuditAdb shell "am start --user $user -W -a android.intent.action.VIEW -d 'terra-uncovered://$route' -n '$name'"
    } else { Invoke-AuditAdb shell am start --user $user -W -n $name }
}
function Measure-ColdStart {
    for ($run = 1; $run -le 3; $run++) {
        Set-Fixture '05-cork-local.db'
        "INSERT OR REPLACE INTO preferences VALUES ('localAtlasOnly','true');" | & adb.exe -s $Serial shell "sqlite3 $db"
        if ($LASTEXITCODE) { throw 'No es pot preparar l’atles local per mesurar l’arrencada.' }
        $launch = (Open-Route 'explore') -join "`n"
        if ($launch -notmatch 'LaunchState: COLD' -or $launch -notmatch 'TotalTime: (\d+)') { throw 'Falta el temps d’arrencada en fred.' }
        $elapsed = [int]$Matches[1]
        Start-Sleep -Seconds 5
        $processLine = Invoke-AuditAdb shell 'ps -A -o USER,PID,NAME' | Select-String "^u${user}_a\d+\s+(\d+)\s+$([regex]::Escape($AuditPackage))$"
        if (!$processLine) { throw 'No es troba el procés del perfil de prova.' }
        $processId = $processLine.Matches[0].Groups[1].Value
        $memory = Invoke-AuditAdb shell cat "/proc/$processId/status" | Select-String '^VmRSS:\s+(\d+) kB'
        if (!$memory) { throw 'No es pot llegir la memòria del procés.' }
        [pscustomobject]@{ run = $run; activityMs = $elapsed; rssKiB = [int]$memory.Matches[0].Groups[1].Value }
    }
}
function Capture([string]$label, [string]$file) {
    Wait-AuditLabel $label 8 | Out-Null
    Start-Sleep -Milliseconds 500
    Save-AuditScreen (Join-Path $Output "$file.png")
}
function Visit([string]$route, [string]$label, [string]$file) {
    Open-Route $route | Out-Null
    Capture $label $file
}
function Tap([string]$label, [switch]$Scroll) {
    for ($attempt = 0; $attempt -lt 6; $attempt++) {
        $node = (Get-AuditUi).SelectNodes('//*[@clickable="true"]') | Where-Object {
            $_.GetAttribute('text') -match $label -or $_.GetAttribute('content-desc') -match $label -or
                @($_.SelectNodes('.//*[@text!=""]') | Where-Object { $_.GetAttribute('text') -match $label }).Count -gt 0
        } | Select-Object -First 1
        if ($node) { Invoke-AuditNode $node; return }
        if ($Scroll) { Audit-Swipe 530 1880 530 870 295 }
        else { Start-Sleep -Milliseconds 350 }
    }
    throw "Control no localitzat $label"
}
function Check([string]$case, [scriptblock]$action, [switch]$Private) {
    if ($Only.Count -and $case -notin $Only) { return }
    try { & $action; $script:results += [pscustomobject]@{ case = $case; passed = $true }; Write-Host "OK  $case" }
    catch {
        $script:results += [pscustomobject]@{ case = $case; passed = $false; error = $_.Exception.Message }
        Write-Host "FAIL  $case $($_.Exception.Message)"
        if (!$Private) { try { Save-AuditScreen (Join-Path $Output ('failed-' + ($case -replace '\W+', '-') + '.png')) } catch { } }
    }
}

function Search-Discovery([string]$term) {
    Open-Route 'discover' | Out-Null
    Wait-AuditLabel 'Search the atlas' | Out-Null
    $input = (Get-AuditUi).SelectSingleNode('//*[@class="android.widget.EditText"]')
    Invoke-AuditNode $input
    Invoke-AuditAdb shell input keyevent 123
    for ($i=0; $i -lt $input.GetAttribute('text').Length; $i++) {
        if ($input.GetAttribute('text') -eq 'Search the atlas') { break }
        Invoke-AuditAdb shell input keyevent 67
    }
    Invoke-AuditAdb shell input text ($term -replace ' ', '%s')
    Invoke-AuditAdb shell input keyevent 4
}

function Tap-DiscoveryResult([string]$label) {
    for ($i=0; $i -lt 6; $i++) {
        $node = (Get-AuditUi).SelectNodes('//*[@clickable="true" and @class!="android.widget.EditText"]') | Where-Object {
            $_.GetAttribute('content-desc') -match $label -or $_.GetAttribute('text') -match $label -or
                @($_.SelectNodes('.//*[@text!=""]') | Where-Object { $_.GetAttribute('text') -match $label }).Count -gt 0
        } | Select-Object -First 1
        if ($node) { Invoke-AuditNode $node; return }
        Audit-Swipe 530 1730 530 900 280
    }
    throw "No s'ha trobat un resultat per $label"
}

function Set-DiscoveryPosition([double]$latitude, [double]$longitude) {
    $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    $lat = $latitude.ToString([Globalization.CultureInfo]::InvariantCulture)
    $lon = $longitude.ToString([Globalization.CultureInfo]::InvariantCulture)
    Sql "UPDATE trips SET last_lat=$lat,last_lng=$lon,last_time=$now,last_accuracy=8 WHERE id=(SELECT id FROM trips ORDER BY last_time DESC LIMIT 1);"
}

function Progress-Sql([string]$statement) {
    $result = $statement | & adb.exe -s $Serial shell "sqlite3 $db"
    if ($LASTEXITCODE) { throw 'Ha fallat el canvi del fitxer sintètic de progrés.' }
    $result
}

function Capture-Scrolled([string]$label, [string]$file) {
    for ($i=0; $i -lt 6; $i++) {
        if ((Get-AuditLabels) -match $label) { Capture $label $file; return }
        Audit-Swipe 530 1880 530 890 310
    }
    throw "No s'ha trobat $label en desplaçar la pantalla."
}

try {
    if (!$rooted) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    Invoke-AuditAdb shell am start-user -w $user | Out-Null
    Invoke-AuditAdb shell am switch-user $user | Out-Null
    Start-Sleep -Seconds 4
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    $owner = (Invoke-AuditAdb shell "stat -c '%u:%g' $homeDir") -join ''
    if ($owner -notmatch '^\d+:\d+$') { throw 'El directori de prova no pertany al perfil esperat.' }
    Invoke-AuditAdb shell "sqlite3 $db '.backup $saved'"
    if ($ReferenceApk) {
        Check 'Cold startup on the reference build' {
            Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $ReferenceApk).Path | Out-Null
            $script:referenceTimes = @(Measure-ColdStart)
        }
    }
    Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $Apk).Path | Out-Null
    $finalInstalled = $true
    if ($ReferenceApk) {
        Check 'Cold startup on the current build' {
            $currentTimes = @(Measure-ColdStart)
            @{ before = $referenceTimes; after = $currentTimes } | ConvertTo-Json -Depth 4 |
                Set-Content -Encoding utf8 (Join-Path $Output 'performance.json')
        }
    }

    if (!$ScreensOnly) {
        Check 'Onboarding and contextual permissions' {
            Prepare-LocationPermissions
            Set-Fixture '17-welcome.db'
            Open-Route | Out-Null
            Capture 'The world awaits|The map of your life' '01-bienvenida'
            Tap '^Continue$'
            Capture 'Every journey leaves a trace' '01b-huella'
            if ($NavigationEvidence) {
                Invoke-AuditAdb shell input keyevent 4
                Wait-AuditLabel 'The world awaits|The map of your life' | Out-Null
                Tap '^Continue$'
            }
            Tap '^Continue$'
            Capture 'Find places' '01c-lugares'
            Tap '^Continue$'
            Capture 'Explore automatically' '02-onboarding-gps'
            Tap '^Allow automatic exploration$'
            Capture 'Allow background tracking|Precise location reveals' '03-permisos'
            Tap '^Continue$'
            Capture "While using the app|Only this time" '03b-permiso-del-sistema'
            $deny = (Get-AuditUi).SelectSingleNode('//*[contains(@resource-id,"permission_deny_button")]')
            Invoke-AuditNode $deny
            Capture 'Allow precise location in system settings' '03c-permiso-denegado'
            Assert-Audit (-not ((Location-Permissions) -match 'granted=true')) 'Android manté els permisos de localització denegats.'
            Tap '^Open the map$' -Scroll
            Capture 'Exploration map' '04-mapa-desconocido'
            Assert-Audit ((Counts) -eq '0,0,0,0,0') 'Obrir sense permisos no crea progrés.'
            Assert-Audit ((Sql 'SELECT value FROM preferences WHERE key=char(97,117,116,111,109,97,116,105,99,69,120,112,108,111,114,97,116,105,111,110);') -eq 'false') 'El GPS automàtic segueix desactivat.'
        }
    }
    if ($NavigationEvidence) {
        Check 'Navigation skip and reopen' {
            Set-Fixture '17-welcome.db'
            Open-Route | Out-Null
            Capture 'The world awaits|The map of your life' '60-primera-apertura'
            Tap '^Skip introduction$'
            Capture 'Exploration map' '61-omitir-introduccion'
            Assert-Audit ((Sql 'SELECT value FROM preferences WHERE key=char(119,101,108,99,111,109,101,100);') -eq 'true') 'La benvinguda queda completada.'
            Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
            Open-Route | Out-Null
            Wait-AuditLabel 'Exploration map' | Out-Null
            Assert-Audit ((Counts) -eq '0,0,0,0,0') 'La introducció i el reinici no inventen descobriments.'
        }
        Check 'Navigation first GPS trace' {
            Prepare-LocationPermissions
            Reset-LocationPermissions
            Set-Fixture '17-welcome.db'
            # Provem el permís durant l'ús. Les coordenades es lliuren al proveïdor natiu de l'emulador.
            "INSERT OR REPLACE INTO preferences VALUES ('trackingProfile','foreground');" | & adb.exe -s $Serial shell "sqlite3 $db"
            if ($LASTEXITCODE) { throw 'No es pot configurar el perfil GPS de prova.' }
            Open-Route | Out-Null
            Tap '^Skip introduction$'
            Wait-AuditLabel 'Exploration map' | Out-Null
            Audit-Gps '-8.4748' '51.8984'
            Tap '^Start expedition$'
            Capture 'Only this time|While using the app' '71-ubicacion-voluntaria'
            $allow = (Get-AuditUi).SelectSingleNode('//*[contains(@resource-id,"permission_allow_foreground_only_button")]')
            Invoke-AuditNode $allow
            Wait-AuditLabel 'Finish expedition' | Out-Null
            Assert-Audit ((Location-Permissions) -match 'ACCESS_FINE_LOCATION: granted=true') 'El permís de localització precisa és actiu.'
            $firstCells = 0
            for ($i = 0; $i -lt 9 -and $firstCells -eq 0; $i++) {
                $longitude = (-8.4748 + $i * 0.00019).ToString([Globalization.CultureInfo]::InvariantCulture)
                Audit-Gps $longitude '51.8984'
                Start-Sleep -Seconds 4
                $firstCells = [int](Sql 'SELECT count(*) FROM cells;')
            }
            Assert-Audit ($firstCells -gt 0) 'El proveïdor de GPS d’Android ha escrit una petjada real a SQLite.'
            Capture 'Your first trace' '72-primera-huella'
            Tap '^Close$'
            Assert-Audit ((Sql 'SELECT count(*) FROM trips WHERE ended_at IS NULL;') -eq '1') 'Només hi ha una expedició activa.'
            # Revoquem el permís i comprovem que es pot tornar al mapa amb la petjada anterior.
            Invoke-AuditAdb shell pm revoke --user $user $AuditPackage android.permission.ACCESS_FINE_LOCATION
            Invoke-AuditAdb shell pm revoke --user $user $AuditPackage android.permission.ACCESS_COARSE_LOCATION
            Visit 'explore' 'Exploration map' '73-permiso-revocado'
            Assert-Audit ([int](Sql 'SELECT count(*) FROM cells;') -eq $firstCells) 'Revocar la ubicació conserva la petjada desada.'
        }
        Check 'Navigation startup retries unreadable database' {
            Set-Fixture '05-cork-local.db'
            $correctCounts = Counts
            Invoke-AuditAdb shell "printf terra-test-not-a-database > '$db'"
            Open-Route | Out-Null
            Capture 'local database could not be read|Could not open or update' '62-arranque-error'
            Assert-Audit (((Invoke-AuditAdb shell "cat '$db'") -join '') -eq 'terra-test-not-a-database') "L'atles conserva el fitxer que no pot obrir."
            # La connexió fallida ja està tancada. Restituïm el fitxer sintètic abans de provar Reintentar.
            Invoke-AuditAdb shell "cp $incoming $db && chown $owner $db && chmod 600 $db && restorecon $db"
            Tap '^Try again$|^Retry$'
            Capture 'Exploration map' '63-arranque-recuperado'
            Assert-Audit ((Counts) -eq $correctCounts) 'El reintent conserva els recomptes del fitxer de prova.'
        }
        Check 'Navigation welcome wide screen' {
            $size = ((Invoke-AuditAdb shell wm size) -join '') -replace '^.*Override size: ', ''
            if ($size -notmatch '^[0-9]+x[0-9]+$') { $size = 'reset' }
            try {
                Invoke-AuditAdb shell wm size 2048x2400
                Set-Fixture '17-welcome.db'
                Open-Route | Out-Null
                Capture 'The map of your life' '74-bienvenida-pantalla-grande'
                Tap '^Skip introduction$'
                Capture 'Exploration map' '75-mapa-pantalla-grande'
            } finally { Invoke-AuditAdb shell wm size $size }
        }
        Check 'Navigation welcome small screen' {
            $size = ((Invoke-AuditAdb shell wm size) -join '') -replace '^.*Override size: ', ''
            if ($size -notmatch '^[0-9]+x[0-9]+$') { $size = 'reset' }
            try {
                Invoke-AuditAdb shell wm size 720x1280
                Set-Fixture '17-welcome.db'
                Open-Route | Out-Null
                Capture 'The map of your life' '82-bienvenida-pantalla-pequena'
                Audit-Swipe 350 1100 350 475 300
                Tap '^Skip introduction$'
                Capture 'Exploration map' '83-mapa-pantalla-pequena'
            } finally { Invoke-AuditAdb shell wm size $size }
        }
        Check 'Navigation automatic via welcome and settings' {
            Prepare-LocationPermissions
            Reset-LocationPermissions
            Set-Fixture '17-welcome.db'
            "INSERT OR REPLACE INTO preferences VALUES ('trackingProfile','foreground');" | & adb.exe -s $Serial shell "sqlite3 $db"
            if ($LASTEXITCODE) { throw 'No es pot configurar el permís durant l’ús.' }
            Open-Route | Out-Null
            Wait-AuditLabel 'The map of your life' | Out-Null
            foreach ($i in 1..3) { Tap '^Continue$' }
            Tap '^Allow automatic exploration$' -Scroll
            Wait-AuditLabel 'While using the app' | Out-Null
            $allow = (Get-AuditUi).SelectSingleNode('//*[contains(@resource-id,"permission_allow_foreground_only_button")]')
            Invoke-AuditNode $allow
            Capture 'Exploration map' '79-bienvenida-con-permiso'
            $automatic = 'SELECT value FROM preferences WHERE key=char(97,117,116,111,109,97,116,105,99,69,120,112,108,111,114,97,116,105,111,110);'
            Assert-Audit ((Sql $automatic) -eq 'true') 'La benvinguda activa l’exploració durant l’ús amb el permís concedit.'
            Visit 'settings?section=exploration' 'Automatic exploration' '80-automatico-en-ajustes'
            $toggle = (Get-AuditUi).SelectSingleNode('//*[@class="android.widget.Switch" and @content-desc="Automatic exploration"]')
            Invoke-AuditNode $toggle
            Start-Sleep -Seconds 2
            Assert-Audit ((Sql $automatic) -eq 'false') 'Els ajustos poden desactivar l’exploració automàtica.'
            Invoke-AuditNode $toggle
            Start-Sleep -Seconds 2
            Assert-Audit ((Sql $automatic) -eq 'true') 'Els ajustos poden tornar a activar-la amb el permís existent.'
            Audit-Gps '-8.4738' '51.8991'
            Open-Route 'progress' | Out-Null
            Wait-AuditLabel 'Ground explored' | Out-Null
            $cellsBefore = [int](Sql 'SELECT count(*) FROM cells;')
            for ($i = 1; $i -le 8 -and [int](Sql 'SELECT count(*) FROM cells;') -le $cellsBefore; $i++) {
                $longitude = (-8.4738 + $i * 0.00022).ToString([Globalization.CultureInfo]::InvariantCulture)
                Audit-Gps $longitude '51.8991'
                Start-Sleep -Seconds 4
            }
            Assert-Audit ([int](Sql 'SELECT count(*) FROM cells;') -gt $cellsBefore) 'L’exploració continua amb la pestanya Progrés oberta.'
            Capture 'Ground explored' '81-gps-con-otra-pestana'
        }
    }
    Set-Fixture '00-world-unknown.db'
    Check 'Empty passport' { Visit 'passport' 'Your story is still unwritten|Passport' '05-pasaporte-vacio' }
    Set-Fixture '05-cork-local.db'
    $before = Counts
    $launch = Open-Route 'explore'
    $launch | Set-Content -Encoding utf8 (Join-Path $Output 'cold-start.txt')
    Check 'Map and restored progress' { Capture 'Exploration map' '06-mapa-parcial' }
    Check 'Explore tab and local search' {
        Tap '^Explore(?:, tab)?(?:, [0-9].*)?$'
        Capture 'Near you|Search the atlas' '07-explorar'
        Tap '^Search the atlas$'
        Invoke-AuditAdb shell input text 'Cork'
        Invoke-AuditAdb shell input keyevent 4
        Capture 'Counts toward an objective|Information only|^Territories\s*$' '08-busqueda-cork'
    }
    Check 'Territory objectives' { Visit 'territories?id=group%3AIRL%3ACORK' 'Cork' '09-ficha-territorio' }
    Check 'Country geometry and zones' { Visit 'territories?id=country%3AIRL' 'Ireland' '10-ficha-pais' }
    Check 'Landmark record' { Visit 'places?placeId=poi%3AQ3054294&country=IRL' 'English Market' '11-lugar' }
    if ($NavigationEvidence) {
        Check 'Navigation search territory and frame on map' {
            Open-Route 'discover' | Out-Null
            Tap '^Search the atlas$'
            Invoke-AuditAdb shell input text 'Cork'
            Invoke-AuditAdb shell input keyevent 4
            Wait-AuditLabel 'County Cork' | Out-Null
            Tap-DiscoveryResult '^County Cork'
            Capture 'County Cork' '84-territorio-desde-busqueda'
            Tap '^Frame territory$' -Scroll
            Wait-AuditLabel 'Back to record' | Out-Null
            Start-Sleep -Seconds 2
            Capture 'Back to record' '85-territorio-encuadrado'
            Tap '^Back to record$'
            Wait-AuditLabel 'County Cork' | Out-Null
            Assert-Audit ((Counts) -eq $before) 'Enquadrar un territori no canvia el progrés.'
        }
        Check 'Navigation landmark to map and back' {
            Visit 'places?placeId=poi%3AQ3054294&country=IRL' 'English Market' '64-ficha-enlazada'
            Tap '^Locate on map$' -Scroll
            Wait-AuditLabel 'Back to record' | Out-Null
            Start-Sleep -Seconds 2
            Capture 'Back to record' '65-mapa-enlazado'
            Invoke-AuditAdb shell input keyevent 4
            Capture 'English Market' '66-volver-a-la-ficha'
            Assert-Audit ((Counts) -eq $before) 'Mirar un lloc al mapa no compta com a visita.'
        }
        Check 'Navigation unavailable routes' {
            Visit 'summary/9007199254740993' 'This expedition could not be found' '67-expedicion-no-valida'
            Visit 'journal?openTrip=99999999' 'This expedition could not be found' '68-diario-enlace-no-valido'
            Tap '^Back to journal$'
            Wait-AuditLabel 'Filters|Exploration trip' | Out-Null
            Visit 'explore?placeLat=&placeLon=8&placeFocus=invalid' 'Exploration map' '69-mapa-coordenada-no-valida'
            Visit 'route-not-in-the-atlas' 'This page or record is unavailable' '76-ruta-desconocida'
            Tap '^Open the map$'
            Wait-AuditLabel 'Exploration map' | Out-Null
            Assert-Audit ((Counts) -eq $before) 'Els enllaços malmesos no modifiquen la base.'
        }
        Check 'Navigation keeps search when switching tabs' {
            Open-Route 'discover' | Out-Null
            Tap '^Search the atlas$'
            Invoke-AuditAdb shell input text 'Cork'
            Invoke-AuditAdb shell input keyevent 4
            Wait-AuditLabel 'Cork' | Out-Null
            Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage reset | Out-Null
            $timer = [Diagnostics.Stopwatch]::StartNew()
            foreach ($target in 'Passport', 'Progress', 'Map', 'Explore') {
                Tap "^${target}(?:, tab)?(?:, [0-9].*)?$"
            }
            $timer.Stop()
            Capture 'Cork' '70-busqueda-conservada'
            $timer.ElapsedMilliseconds | Set-Content -Encoding utf8 (Join-Path $Output 'cambio-pestanas-automatizado-ms.txt')
            Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage | Set-Content -Encoding utf8 (Join-Path $Output 'cambio-pestanas-gfxinfo.txt')
            Invoke-AuditAdb shell dumpsys cpuinfo | Select-String -SimpleMatch $AuditPackage |
                Set-Content -Encoding utf8 (Join-Path $Output 'cambio-pestanas-cpu.txt')
            Assert-Audit ((Counts) -eq $before) 'Canviar de pestanya no concedeix progrés.'
        }
    }
    Check 'Filled passport and collections' {
        Visit 'passport' 'Passport' '12-pasaporte'
        Tap '^Collections$' -Scroll
        Tap '^Irish castles' -Scroll
        Capture 'verifiable objectives|first confirmed visit' '13-colecciones'
    }
    Check 'Progress dashboard and period filter' {
        Visit 'progress' 'Ground explored' '14-progreso'
        Tap '^Week$' -Scroll
        Capture 'First visits and unlocks in this period|Statistics' '15-estadisticas'
    }
    Check 'Expedition notebook and a journal entry' {
        Visit 'journal' 'Journal' '16-diario'
        Tap 'Exploration trip|Automatic expedition|Cork' -Scroll
        Capture 'Journey route|Journey map|Expedition map|Rename|Notes' '17-expedicion'
        Invoke-AuditAdb shell input keyevent 4
    }
    Check 'Finished expedition' { Visit 'summary/1' 'Expedition complete' '18-resumen-expedicion' }
    if ($ExpeditionEvidence) {
        Check 'Complete route files open native sharing' {
            Visit 'journal' 'Journal' '16-diario'
            Tap 'Exploration trip|Automatic expedition|Cork' -Scroll
            Wait-AuditLabel 'Journey route|Journey map|Expedition map' | Out-Null
            for ($i = 0; $i -lt 3; $i++) { Audit-Swipe 27 2060 27 900; Start-Sleep -Milliseconds 375 }
            foreach ($format in @('gpx','geojson')) {
                Tap "^$format$" -Scroll
                Wait-AuditLabel 'route coordinates|precise route|Export route' | Out-Null
                Tap '^Continue$'
                Wait-AuditLabel 'Sharing file|Quick Share|Bluetooth|Save to' 16 | Out-Null
                Save-AuditScreen (Join-Path $Output "share-route-$format.png")
                $file = (Invoke-AuditAdb shell "ls -1t '$homeDir/cache/terra-share'/Terra-Uncovered-*-ruta.$format | head -1") -join ''
                Assert-Audit ($file -like "$homeDir/cache/terra-share/Terra-Uncovered-*-ruta.$format") "El fitxer $format és al directori temporal."
                Invoke-AuditAdb pull $file (Join-Path $Output "ruta.$format") | Out-Null
                Invoke-AuditAdb shell input keyevent 4
                Invoke-AuditAdb shell "rm -f '$file'"
            }
            Assert-Audit ((Counts) -eq $before) 'Exportar la ruta conserva el progrés.'
            Invoke-AuditAdb shell input keyevent 4
        }
        Check 'Journal photo picker and local deletion' {
            # La foto sintètica només s'afegeix al perfil de laboratori i es comprova també el camí de cancel·lació.
            Add-Type -AssemblyName System.Drawing
            $bitmap = [Drawing.Bitmap]::new(12, 12)
            $bytes = [IO.MemoryStream]::new()
            try {
                for ($i = 0; $i -lt 12; $i++) {
                    for ($j = 0; $j -lt 12; $j++) { $bitmap.SetPixel($i, $j, [Drawing.Color]::DarkGoldenrod) }
                }
                $bitmap.Save($bytes, [Drawing.Imaging.ImageFormat]::Png)
                $base64 = [Convert]::ToBase64String($bytes.ToArray())
            } finally { $bitmap.Dispose(); $bytes.Dispose() }
            $tripId = Sql 'SELECT id FROM trips ORDER BY started_at DESC,id DESC LIMIT 1;'
            $encoded = ([regex]::Matches($base64, '.{1,60}') | ForEach-Object {
                'char(' + ([int[]]([char[]]$_.Value) -join ',') + ')'
            }) -join '||'
            Sql "INSERT INTO trip_photos(trip_id,base64) VALUES($tripId,$encoded);" | Out-Null
            Visit 'journal' 'Journal' '16-diario'
            Tap 'Exploration trip|Automatic expedition|Cork' -Scroll
            Wait-AuditLabel 'Journey route' | Out-Null
            for ($i = 0; $i -lt 3; $i++) { Audit-Swipe 27 2060 27 900; Start-Sleep -Milliseconds 375 }
            Capture 'Photographs|Add photo' 'journey-photo'
            Tap '^Add photo$' -Scroll
            Capture 'No photos yet|Photo picker|Albums' 'journey-photo-picker'
            Invoke-AuditAdb shell input keyevent 4
            Wait-AuditLabel 'Delete photo' | Out-Null
            Assert-Audit ((Sql "SELECT count(*) FROM trip_photos WHERE trip_id=$tripId;") -eq '1') 'Cancel·lar el selector conserva la foto.'
            Tap '^Delete photo( 1)?$' -Scroll
            Tap '^Delete$|^Erase$'
            Start-Sleep -Milliseconds 500
            Assert-Audit ((Sql "SELECT count(*) FROM trip_photos WHERE trip_id=$tripId;") -eq '0') 'La foto s’elimina de SQLite.'
            Assert-Audit ((Counts) -eq $before) 'Eliminar una fotografia conserva el progrés.'
            Capture 'There are no photos yet' 'journey-photo-deleted'
            Invoke-AuditAdb shell input keyevent 4
        }
    }
    Check 'Achievements collection' { Visit 'achievements' 'Achievements' '19-logros' }
    if ($DesignEvidence) {
        Check 'Design map returns from background' {
            Visit 'explore' 'Map scale' '57-mapa-antes-de-suspender'
            for ($i = 0; $i -lt 3; $i++) {
                Invoke-AuditAdb shell input keyevent 3
                Start-Sleep -Seconds 1
                Open-Route 'explore' | Out-Null
                Wait-AuditLabel 'Map scale' | Out-Null
            }
            Save-AuditScreen (Join-Path $Output '58-mapa-despues-de-suspender.png')
            Assert-Audit ((Counts) -eq $before) 'Tornar al mapa després de suspendre l’app conserva el progrés.'
        }
        Check 'Design journal form' {
            Visit 'journal' 'Journal' '16-diario'
            Tap 'Exploration trip|Automatic expedition|Cork' -Scroll
            Capture 'Journey route|Edit journal entry|Notes' '17-expedicion'
            # La previsualització del mapa es queda els gestos. Desplacem el full pel marge.
            for ($i = 0; $i -lt 3; $i++) { Audit-Swipe 27 2060 27 900; Start-Sleep -Milliseconds 375 }
            Tap '^Edit journal entry$|^Edit journey$|^Edit notes$|^Rename' -Scroll
            Capture 'Journey name|Expedition name|Title|Notes' '46-formulario'
            $fields = (Get-AuditUi).SelectNodes('//*[@class="android.widget.EditText"]')
            Assert-Audit ($fields.Count -ge 2) 'Android presenta el títol i les notes com a camps editables.'
            Invoke-AuditNode $fields[1]
            Invoke-AuditAdb shell input text 'Atlas%sreview'
            Capture 'Atlas review' '55-formulario-foco'
            Invoke-AuditAdb shell input keyevent 4
            Tap '^Save$' -Scroll
            Wait-AuditLabel 'Edit journal entry' | Out-Null
            Assert-Audit ((Sql 'SELECT count(*) FROM trips WHERE notes=char(65,116,108,97,115,32,114,101,118,105,101,119);') -eq '1') 'Les notes queden desades al quadern de prova.'
        }
        Check 'Design selectors and chart' {
            Visit 'stats' 'Progress|Ground explored' '47-estadisticas'
            Tap '^Week$' -Scroll
            Wait-AuditLabel 'First visits and unlocks in this period' | Out-Null
            $selector = Get-AuditUi
            $selector.Save((Join-Path (Resolve-Path -LiteralPath $Output).Path '48-selector.xml'))
            Capture '^Week' '48-selector'
            Tap '^All history$|^All time$' -Scroll
            for ($i = 0; $i -lt 2; $i++) { Audit-Swipe 530 1910 530 870; Start-Sleep -Milliseconds 375 }
            Capture 'Ground explored over time|Discovery over time|New territory by period' '49-grafico'
            if ($ExpectRadioChecked) {
                Tap '^September [0-9]{4}.+km'
                Capture '^September [0-9]{4} *$' '56-grafico-seleccionado'
            }
            $week = $selector.SelectSingleNode('//*[@class="android.widget.RadioButton" and (@text="Week" or @content-desc="Week")]')
            $state = if ($ExpectRadioChecked) { 'checked' } else { 'selected' }
            Assert-Audit ($week -and $week.GetAttribute($state) -eq 'true') "El selector setmanal comunica $state a Android."
        }
        Check 'Design font scaling' {
            $script:changedFont = $true
            $display = (Invoke-AuditAdb shell wm size) -join ''
            if ($display -notmatch 'Override size') {
                $script:changedSize = $true
                Invoke-AuditAdb shell wm size 840x1600
            }
            try {
                foreach ($entry in @(@('1.0', '100'), @('1.25', '125'), @('1.5', '150'), @('2.0', '200'))) {
                    Invoke-AuditAdb shell settings --user $user put system font_scale $entry[0]
                    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
                    Visit 'settings?section=preferences' 'Preferences|Language|Units' "$($entry[1])-texto-ajustes"
                    $labels = Get-AuditLabels
                    $labels | Set-Content -Encoding utf8 (Join-Path $Output "$($entry[1])-texto-etiquetas.txt")
                }
            } finally {
                if ($changedSize) { Invoke-AuditAdb shell wm size reset; $script:changedSize = $false }
                if ($font -eq 'null') { Invoke-AuditAdb shell settings --user $user delete system font_scale | Out-Null }
                else { Invoke-AuditAdb shell settings --user $user put system font_scale $font }
                $script:changedFont = $false
            }
        }
        Check 'Design launch and application icon' {
            Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
            Invoke-AuditAdb shell input keyevent 3
            Start-Sleep -Seconds 1
            Audit-Swipe 540 2250 540 430
            try { Capture 'Terra Uncovered' '50-icono-android' }
            catch {
                Invoke-AuditAdb shell am start --user $user -W -a android.settings.APPLICATION_DETAILS_SETTINGS -d "package:$AuditPackage" | Out-Null
                Capture 'Terra Uncovered' '50-icono-android'
            }
            Invoke-AuditAdb shell "am start --user $user -n '$name' >/dev/null & sleep 0.25; screencap -p /data/local/tmp/terra-phase26-splash.png"
            try {
                Invoke-AuditAdb pull /data/local/tmp/terra-phase26-splash.png (Join-Path $Output '51-arranque-android.png') | Out-Null
            } finally { Invoke-AuditAdb shell rm -f /data/local/tmp/terra-phase26-splash.png }
        }
        Check 'Navigation records consecutive startup frames' {
            $frames = '/data/local/tmp/terra-startup-frames'
            Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
            Invoke-AuditAdb shell mkdir -p $frames
            try {
                # Fem les captures seguides sense alentir l'arrencada ni tocar la base.
                Invoke-AuditAdb shell ('am start --user {0} -n {1} >/dev/null & for i in $(seq -w 1 16); do screencap -p {2}/$i.png; sleep 0.06; done' -f $user, $name, $frames)
                Invoke-AuditAdb pull $frames $Output | Out-Null
                Wait-AuditLabel 'Exploration map' | Out-Null
            } finally { Invoke-AuditAdb shell "rm -f $frames/*.png; rmdir $frames" }
        }
        Check 'Design motion and haptic preferences' {
            $scale = (Invoke-AuditAdb shell settings get global transition_animation_scale) -join ''
            try {
                Visit 'settings?section=map' 'Reduce motion in the app' '52-movimiento'
                $initial = Sql "SELECT value FROM preferences WHERE key=char(108,105,109,105,116,77,111,116,105,111,110);"
                Tap '^Reduce motion in the app$' -Scroll
                Start-Sleep -Milliseconds 650
                $changed = Sql "SELECT value FROM preferences WHERE key=char(108,105,109,105,116,77,111,116,105,111,110);"
                Assert-Audit ($changed -eq $(if ($initial -eq 'true') { 'false' } else { 'true' })) 'Es desa la preferència de moviment.'
                Invoke-AuditAdb shell settings put global transition_animation_scale 0
                Visit 'settings?section=preferences' 'Haptic feedback' '53-haptica'
                Tap '^Haptic feedback$' -Scroll
                Start-Sleep -Milliseconds 650
                Assert-Audit ((Sql "SELECT value FROM preferences WHERE key=char(104,97,112,116,105,99,70,101,101,100,98,97,99,107);") -eq 'true') 'La vibració és optativa i es desa.'
                Tap '^Haptic feedback$' -Scroll
            } finally {
                if ($scale -eq 'null') { Invoke-AuditAdb shell settings delete global transition_animation_scale | Out-Null }
                else { Invoke-AuditAdb shell settings put global transition_animation_scale $scale }
            }
        }
        Check 'Design TalkBack service' {
            $service = 'com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService'
            $services = (Invoke-AuditAdb shell settings --user $user get secure enabled_accessibility_services) -join ''
            $access = (Invoke-AuditAdb shell settings --user $user get secure accessibility_enabled) -join ''
            if ($services -notin @('null', '')) { throw 'Cal un perfil de proves sense altres serveis actius.' }
            try {
                Open-Route 'settings?section=preferences' | Out-Null
                Invoke-AuditAdb shell settings --user $user put secure enabled_accessibility_services $service
                Invoke-AuditAdb shell settings --user $user put secure accessibility_enabled 1
                $bound = $false
                for ($i = 0; $i -lt 7 -and !$bound; $i++) {
                    Start-Sleep -Seconds 2
                    # El permís d'avisos d'Android Accessibility Suite és aliè a l'atles.
                    $prompt = Invoke-AuditAdb shell dumpsys window | Select-String 'mCurrentFocus=.*GrantPermissionsActivity'
                    if ($prompt) { Invoke-AuditAdb shell input keyevent 4 }
                    $servicesState = Invoke-AuditAdb shell dumpsys accessibility | Select-String 'Bound services|Binding services'
                    $bound = $servicesState -match 'Bound services.*TalkBack'
                }
                $servicesState | Set-Content -Encoding utf8 (Join-Path $Output '54-talkback-servicio.txt')
                Assert-Audit $bound 'El servei TalkBack està connectat.'
                Audit-Swipe 250 1450 760 1450 180
                Save-AuditScreen (Join-Path $Output '54-talkback.png')
            } finally {
                if ($services -eq 'null') { Invoke-AuditAdb shell settings --user $user delete secure enabled_accessibility_services | Out-Null }
                else { Invoke-AuditAdb shell settings --user $user put secure enabled_accessibility_services $services }
                if ($access -eq 'null') { Invoke-AuditAdb shell settings --user $user delete secure accessibility_enabled | Out-Null }
                else { Invoke-AuditAdb shell settings --user $user put secure accessibility_enabled $access }
                $prompt = Invoke-AuditAdb shell dumpsys window | Select-String 'mCurrentFocus=.*GrantPermissionsActivity'
                if ($prompt) { Invoke-AuditAdb shell input keyevent 4 }
            }
        }
    }
    Check 'History opens read-only' {
        Open-Route 'progress' | Out-Null
        Tap '^Map history' -Scroll
        Capture 'Historical map' '20a-carga-historica'
        Tap '^Historical map$'
        Tap '^My first month$'
        Tap '^Close$' -Scroll
        Capture 'My first month.*|Compare with today' '20-historial'
        Tap '^Compare with today$'
        Capture 'Return to the selected date' '20b-comparacion-historica'
        Assert-Audit ((Counts) -eq $before) 'La vista històrica conserva tot el progrés.'
    }
    if ($NavigationEvidence) {
        Check 'Navigation closes history filter before leaving' {
            Open-Route 'history' | Out-Null
            Tap '^Historical map$'
            Capture 'Last 7 days|My first month' '77-filtros-historial'
            Invoke-AuditAdb shell input keyevent 4
            $labels = Wait-AuditLabel 'Historical map'
            Assert-Audit (-not ($labels -match '^Last 7 days|^My first month')) 'Enrere tanca el calendari i manté el mapa històric.'
            Save-AuditScreen (Join-Path $Output '78-historial-despues-de-atras.png')
        }
    }
    Check 'Settings groups' { Visit 'settings' 'Privacy and data' '21-ajustes' }
    if ($StorageEvidence) {
        Check 'Storage measurements and cleanup' {
            # Només deixem un fitxer artificial al directori temporal del perfil de proves.
            $work = "$homeDir/cache/terra-uncovered-export"
            $sample = "$work/phase31-test.txt"
            Visit 'settings?section=storage' 'Measured Terra Uncovered space' 'storage-overview'
            $context = (((Invoke-AuditAdb shell "ls -Zd $homeDir/cache") -join '').Trim() -split '\s+')[0]
            Assert-Audit ($context -match '^u:object_r:app_data_file:s0(:c\d+(,c\d+)*)?$') 'Context de fitxers del perfil de proves confirmat.'
            Invoke-AuditAdb shell "mkdir -p $work && echo 'phase31' > $sample && chown $owner $work $sample && chcon $context $work $sample"
            $present = (Invoke-AuditAdb shell "test -e $sample && echo present || echo removed") -join ''
            Assert-Audit ($present -eq 'present') 'Hi ha un fitxer temporal abans de netejar.'
            Audit-Swipe 27 2060 27 1030 340
            Tap '^Clear temporary files$' -Scroll
            Wait-AuditLabel 'working files that are no longer in use' | Out-Null
            Tap '^Continue$'
            Start-Sleep -Milliseconds 750
            $test = (Invoke-AuditAdb shell "test -e $sample && echo present || echo removed") -join ''
            Assert-Audit ($test -eq 'removed') 'La neteja només treu el fitxer temporal de prova.'
            Assert-Audit ((Counts) -eq $before) 'Netejar el cau conserva el progrés.'
            Capture 'Refresh measurements' 'storage-cleaned'
        }
        Check 'Manual encrypted backup to a local folder' {
            # La carpeta i el fitxer són de laboratori. No capturem el diàleg que conté la clau.
            $folder = 'TerraPhase31-' + ([guid]::NewGuid().ToString('n')).Substring(0,8)
            $destination = "/data/media/$user/Download/$folder"
            $preferences = "$homeDir/shared_prefs/SecureStore.xml"
            $previous = "/data/local/tmp/$folder.xml"
            $hadPreferences = ((Invoke-AuditAdb shell "if [ -f $preferences ]; then cp -p $preferences $previous && echo yes; fi") -join '') -eq 'yes'
            Invoke-AuditAdb shell "mkdir -p $destination && chown 1023:1023 $destination && chmod 775 $destination && restorecon $destination"
            try {
                Open-Route 'settings?section=backups' | Out-Null
                Wait-AuditLabel 'Latest generated backup' | Out-Null
                Tap '^Export encrypted backup$'
                Wait-AuditLabel 'I saved the key' | Out-Null
                Tap '^I saved the key$'
                Wait-AuditLabel 'Use this folder' | Out-Null
                Save-AuditScreen (Join-Path $Output 'manual-backup-picker.png')
                if (!((Get-AuditLabels) -match $folder)) {
                    if (!((Get-AuditLabels) -match '^Downloads?$')) {
                        $drawer = (Get-AuditUi).SelectSingleNode('//*[@content-desc="Show roots" or @content-desc="Show locations"]')
                        if ($drawer) { Invoke-AuditNode $drawer }
                    }
                    Tap '^Downloads?$'
                }
                Tap "^$folder$" -Scroll
                Tap '^Use this folder$'
                Tap '^Allow$'
                Wait-AuditLabel 'Backup saved' 20 | Out-Null
                $bytes = (Invoke-AuditAdb shell "stat -c '%s' $destination/Terra-Uncovered-*.terra") -join ''
                Assert-Audit ([long]$bytes -gt 29) 'El selector manual ha desat una còpia .terra.'
                Assert-Audit ((Counts) -eq $before) 'Exportar una còpia conserva el progrés.'
                Save-AuditScreen (Join-Path $Output 'manual-backup-saved.png')
                Invoke-AuditAdb shell input keyevent 4
            } finally {
                Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
                if ($hadPreferences) { Invoke-AuditAdb shell "cp -p $previous $preferences && restorecon $preferences" }
                else { Invoke-AuditAdb shell "rm -f $preferences" }
                Invoke-AuditAdb shell "rm -f $destination/Terra-Uncovered-*.terra && rmdir $destination"
                Invoke-AuditAdb shell "rm -f $AuditUiPath $previous"
            }
        } -Private
    }
    Check 'Privacy controls' { Visit 'settings?section=privacy' 'Encrypted|Import local backup|Personal data|Export' '22-privacidad' }
    Check 'GPS diagnostics' {
        Visit 'settings?gps=1' 'Automatic exploration' '23-seguimiento'
        for ($i=0; $i -lt 2; $i++) { Audit-Swipe 530 1880 530 950 310 }
        Capture 'Tracking status|Last valid location|Background location task|diagnostics' '24-diagnostico-gps'
    }
    Check 'Catalogs and installed storage' { Visit 'settings?section=catalogs&country=JPN' 'Wi-Fi only|Catalogs and downloads' '25-catalogos' }
    Check 'Missing place recovery' { Visit 'places?placeId=missing' 'Details for this place' '26-estado-error' }
    if (!$ScreensOnly) {
        Check 'Map controls and legend' {
            Open-Route 'explore' | Out-Null
            Wait-AuditLabel 'Map scale' | Out-Null
            $initial = Get-AuditLabels | Where-Object { $_ -match 'Map scale' } | Select-Object -First 1
            Tap '^Zoom in$'
            $zoomed = Get-AuditLabels | Where-Object { $_ -match 'Map scale' } | Select-Object -First 1
            Assert-Audit ($zoomed -and $zoomed -ne $initial) 'El zoom canvia l’escala visible.'
            Tap '^Zoom out$'
            Send-AuditMapGesture $Output '58' '1.60'
            Capture 'Return to north\D+[1-9]\d*' '32a-rotacion-mapa'
            Tap '^Return to north'
            Wait-AuditLabel 'Return to north\D+0' | Out-Null
            Tap '^Views and filters'
            Tap '^Show legend$'
            Capture 'Physically explored|Uncharted' '32-leyenda'
            Tap '^GPS tracks$'
            Tap '^Full screen$' -Scroll
            Capture 'Exit full screen' '33-pantalla-completa'
            Tap '^Exit full screen$'
            Wait-AuditLabel 'Views and filters' | Out-Null
            Assert-Audit ((Counts) -eq $before) 'La càmera i els filtres no modifiquen el progrés.'
        }
        Check 'Offline atlas preserves exploration' {
            $script:changedNetwork = $true
            Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
            Invoke-AuditAdb shell svc wifi disable
            Invoke-AuditAdb shell svc data disable
            Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
            Visit 'explore' 'Offline.*World overview' '27-sin-conexion'
            Assert-Audit ((Counts) -eq $before) 'Canviar la connexió no elimina dades.'
            if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
            Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') { 'enable' } else { 'disable' })
            Invoke-AuditAdb shell svc data $(if ($data -eq '1') { 'enable' } else { 'disable' })
        }
        Check 'Large type on a small screen' {
            $script:changedFont = $true
            Invoke-AuditAdb shell settings --user $user put system font_scale 1.6
            if (!((Invoke-AuditAdb shell wm size) -match 'Override size')) {
                $script:changedSize = $true
                Invoke-AuditAdb shell wm size 720x1280
            }
            Visit 'settings' 'Privacy and data|Settings' '28-tipografia-ampliada'
            Visit 'progress' 'Progress|Ground explored' '29-progreso-pantalla-pequena'
            if ($changedSize) { Invoke-AuditAdb shell wm size reset; $script:changedSize = $false }
            if ($font -eq 'null') { Invoke-AuditAdb shell settings --user $user delete system font_scale | Out-Null }
            else { Invoke-AuditAdb shell settings --user $user put system font_scale $font }
            $script:changedFont = $false
        }
        Check 'Current position and certified places without recording' {
            Prepare-LocationPermissions
            Audit-Gps '-8.474' '51.898'
            Open-Route 'explore' | Out-Null
            Tap '^Center on my location$'
            Wait-AuditLabel 'While using the app' | Out-Null
            $allow = (Get-AuditUi).SelectSingleNode('//*[contains(@resource-id,"permission_allow_foreground_only_button")]')
            Invoke-AuditNode $allow
            foreach ($longitude in '-8.4741', '-8.4742', '-8.4743') {
                Audit-Gps $longitude '51.8981'
                Start-Sleep -Seconds 2
            }
            Assert-Audit ((Location-Permissions) -match 'ACCESS_FINE_LOCATION: granted=true') 'Android concedeix ubicació precisa durant l’ús.'
            Capture 'Your GPS location' '34-ubicacion-actual'
            Open-Route 'discover' | Out-Null
            Tap '^Your GPS location$'
            foreach ($longitude in '-8.4743', '-8.4742', '-8.4741') {
                Audit-Gps $longitude '51.8982'
                Start-Sleep -Seconds 2
            }
            Capture 'in a straight line' '35-lugares-cercanos'
            Assert-Audit ((Counts) -eq $before) 'Consultar el GPS i els llocs propers no desa cap descoberta.'
        }
        Check 'Catalog download after confirmation' {
            $manifest = Get-Content -Raw -Encoding utf8 -LiteralPath "$PSScriptRoot/../../assets/geography/manifest.json" | ConvertFrom-Json
            $pack = $manifest.packs.JPN
            $file = "$homeDir/files/terra-geography/JPN-$($manifest.version)-$($pack.sha256.Substring(0,16)).db"
            if ((Invoke-AuditAdb shell "test -f '$file' && echo present || echo absent") -contains 'present') {
                throw 'El catàleg japonès ja estava instal·lat al perfil de prova.'
            }
            $script:downloaded = $file
            Open-Route 'settings?section=catalogs&country=JPN' | Out-Null
            Tap '^Download catalog$' -Scroll
            Capture 'This public file' '36-confirmar-catalogo'
            Tap '^Continue$'
            Capture 'Detailed data is available|Japan.*Installed' '37-catalogo-instalado'
            $checksum = (Invoke-AuditAdb shell "sha256sum '$file'") -join ''
            Assert-Audit ($checksum -like "$($pack.sha256)*") 'El fitxer instal·lat té el SHA-256 del manifest.'
        }
        Check 'Private postcard opens native sharing' {
            Open-Route 'explore' | Out-Null
            Tap '^Expand expedition panel'
            Tap '^Share map image$' -Scroll
            Capture 'Territories only|Area in detail' '38-opciones-postal'
            Tap '^Territories only\.'
            Wait-AuditLabel 'Sharing image|Quick Share|Bluetooth' 16 | Out-Null
            Save-AuditScreen (Join-Path $Output '39-postal-nativa.png')
            $file = (Invoke-AuditAdb shell "ls -1t '$homeDir/cache/terra-share'/Terra-Uncovered-*-atlas.png | head -1") -join ''
            if ($file -notmatch ('^' + [regex]::Escape($homeDir) + '/cache/terra-share/Terra-Uncovered-(\d+|[a-f0-9-]{36})-atlas\.png$')) {
                throw 'No es troba la postal temporal esperada.'
            }
            $script:exported = $file
            $header = ((Invoke-AuditAdb shell "od -An -tx1 -N8 '$file'") -join '').Trim()
            Assert-Audit ($header -eq '89 50 4e 47 0d 0a 1a 0a') 'La compartició nativa rep un fitxer PNG.'
            Invoke-AuditAdb pull $file (Join-Path $Output '39b-postal-mundial.png') | Out-Null
            Invoke-AuditAdb shell input keyevent 4
            Assert-Audit ((Counts) -eq $before) 'La postal no afegeix visites ni descobriments.'
        }
        Check 'Landscape safe layout' {
            $previousAuto = (Invoke-AuditAdb shell settings --user $user get system accelerometer_rotation) -join ''
            $previousRotation = (Invoke-AuditAdb shell settings --user $user get system user_rotation) -join ''
            try {
                Invoke-AuditAdb shell settings --user $user put system accelerometer_rotation 0
                Invoke-AuditAdb shell settings --user $user put system user_rotation 1
                Start-Sleep -Seconds 2
                Visit 'explore' 'Map scale' '44-mapa-apaisado'
                Add-Type -AssemblyName System.Drawing
                $display = [Drawing.Image]::FromFile((Join-Path $Output '44-mapa-apaisado.png'))
                try { Assert-Audit ($display.Width -gt $display.Height) 'El mapa respon a canvis d’orientació en Android.' }
                finally { $display.Dispose() }
            } finally {
                if ($previousRotation -eq 'null') { Invoke-AuditAdb shell settings --user $user delete system user_rotation | Out-Null }
                else { Invoke-AuditAdb shell settings --user $user put system user_rotation $previousRotation }
                if ($previousAuto -eq 'null') { Invoke-AuditAdb shell settings --user $user delete system accelerometer_rotation | Out-Null }
                else { Invoke-AuditAdb shell settings --user $user put system accelerometer_rotation $previousAuto }
            }
        }
        Check 'Spanish UI and imperial units' {
            Open-Route 'settings?section=preferences' | Out-Null
            Tap '^Espa.+ol$'
            Wait-AuditLabel 'Preferencias|Unidades' | Out-Null
            Tap '^Imperiales$' -Scroll
            Visit 'progress' '\d\s*(mi|ft)\b' '45-progreso-castellano'
            Wait-AuditLabel 'Progreso|Terreno recorrido' | Out-Null
        }
    }
    Check 'Native upgrade preserves the old progress' {
        $schemaSource = Get-Content -Raw (Join-Path $PSScriptRoot '../../src/database/schema.ts')
        $schemaVersion = [regex]::Match($schemaSource, 'currentSchemaVersion = (\d+)').Groups[1].Value
        Assert-Audit (((Sql 'PRAGMA user_version;') -eq $schemaVersion) -and ((Counts) -eq $before)) 'Els recomptes originals coincideixen després de la migració.'
        Assert-Audit ((Sql 'PRAGMA quick_check;') -eq 'ok') 'SQLite conserva la integritat.'
    }
    if (Test-Path -LiteralPath (Join-Path $Fixtures '17-return.db')) {
        Check 'Return brief uses stored discoveries' {
            Set-Fixture '17-return.db'
            Visit 'explore' 'Since you last opened the atlas' '40-resumen-al-volver'
            Tap '^See discoveries$'
            Wait-AuditLabel 'Ground explored|Statistics' | Out-Null
            Assert-Audit ((Counts) -eq $before) 'Consultar el resum no torna a concedir el progrés.'
        }
    }
    Set-Fixture '07-ireland.db'
    Check 'Unlocked country plate' { Visit 'territories?id=country%3AIRL' 'Unlocked through objectives' '30-pais-desbloqueado' }
    Check 'Unlocked region plate' { Visit 'territories?id=zone%3AIRL%3AMUNSTER' 'Unlocked through objectives' '31-region-desbloqueada' }
    if ($ProgressEvidence) {
        Check 'Progress opening measurements' {
            Set-Fixture '05-cork-local.db'
            $measurements = @()
            foreach ($run in 1..3) {
                foreach ($target in @(
                    @{ route='passport'; label='First discovery|Collection'; name='passport' },
                    @{ route='progress'; label='Ground explored'; name='progress' },
                    @{ route='achievements'; label='Achievements'; name='achievements' }
                )) {
                    $watch = [Diagnostics.Stopwatch]::StartNew()
                    Open-Route $target.route | Out-Null
                    Wait-AuditLabel $target.label | Out-Null
                    $watch.Stop()
                    $measurements += [pscustomobject]@{ view=$target.name; run=$run; elapsedMs=$watch.ElapsedMilliseconds }
                }
            }
            $measurements | ConvertTo-Json | Set-Content -Encoding UTF8 (Join-Path $Output 'apertura.json')
        }
        if (!$ReferenceProgress) {
            Check 'Progress passport seals and collection coverage' {
                Set-Fixture '07-ireland.db'
                $snapshot = Counts
                Visit 'passport' 'Passport' '40-pasaporte-con-sellos'
                Tap '^Unlocks$' -Scroll
                Capture-Scrolled 'Munster|Ireland' '41-sellos-desbloqueos'
                Tap-DiscoveryResult '^Munster'
                Capture 'National zone completed' '42-sello-regional'
                Tap '^View record$' -Scroll
                Capture 'Unlocked through objectives' '43-ficha-desde-sello'
                Invoke-AuditAdb shell input keyevent 4
                Wait-AuditLabel 'National zone completed' | Out-Null
                Invoke-AuditAdb shell input keyevent 4
                Capture 'Collections' '44-pasaporte-regreso'
                Tap-DiscoveryResult '^Ireland'
                Capture 'Unlocked through objectives' '66-sello-nacional'
                Invoke-AuditAdb shell input keyevent 4
                Tap '^Capitals and landmarks$' -Scroll
                Tap-DiscoveryResult '^English Market'
                Capture 'Landmark discovered' '67-sello-monumento'
                Invoke-AuditAdb shell input keyevent 4
                Tap '^Collections$' -Scroll
                Tap '^European capitals' -Scroll
                Capture 'Partial catalog coverage' '45-coleccion-parcial'
                Assert-Audit ((Counts) -eq $snapshot) 'Consultar els segells i les col·leccions no concedeix progressos.'
            }
            Check 'Progress rank boundaries and calendar charts' {
                Set-Fixture '00-world-unknown.db'
                Visit 'progress' 'Ground explored' '46-progreso-vacio'
                Capture-Scrolled 'Beginner' '47-rango-inicial'
                Set-Fixture '05-cork-local.db'
                $today = (Invoke-AuditAdb shell date +%F) -join ''
                if ($today -notmatch '^\d{4}-\d{2}-\d{2}$') { throw 'No es pot llegir el dia local del dispositiu.' }
                Progress-Sql "UPDATE daily_exploration SET day='$today' WHERE day=(SELECT MAX(day) FROM daily_exploration) AND NOT EXISTS(SELECT 1 FROM daily_exploration WHERE day='$today');"
                Visit 'progress' 'Ground explored' '48-progreso-con-datos'
                Tap '^Day$' -Scroll
                Capture 'First visits and unlocks in this period' '49-dia'
                Tap '^Month$' -Scroll
                Capture 'First visits and unlocks in this period' '50-mes'
                Tap '^Year$' -Scroll
                Capture 'First visits and unlocks in this period' '51-ano'
                Capture-Scrolled 'Explorer rank' '52-rango-intermedio'
                Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
                Progress-Sql 'UPDATE statistics SET area=2100000000 WHERE id=1;'
                Visit 'progress' 'Ground explored' '53-progreso-sintetico'
                Capture-Scrolled 'Legendary explorer' '54-rango-maximo-sintetico'
            }
            Check 'Progress imperial goals preserve exact stored target' {
                Set-Fixture '05-cork-local.db'
                $snapshot = Counts
                $today = (Invoke-AuditAdb shell date +%F) -join ''
                if ($today -notmatch '^\d{4}-\d{2}-\d{2}$') { throw 'No es pot llegir el dia local del dispositiu.' }
                Progress-Sql "UPDATE daily_exploration SET day='$today' WHERE day=(SELECT MAX(day) FROM daily_exploration) AND NOT EXISTS(SELECT 1 FROM daily_exploration WHERE day='$today');"
                Progress-Sql "INSERT OR REPLACE INTO preferences VALUES('units','imperial'); INSERT OR REPLACE INTO personal_goals VALUES('day','area',50000.000123);"
                $expected = Progress-Sql "SELECT printf('%!.17g',target) FROM personal_goals WHERE period='day';"
                Visit 'progress' 'Ground explored' '55-progreso-imperial'
                Tap '^Personal goals$' -Scroll
                Capture-Scrolled '^Goal reached' '62-meta-cumplida'
                Tap '^Edit goal$' -Scroll
                Capture 'New territory \(mi' '56-edicion-imperial'
                Tap '^Save$' -Scroll
                Wait-AuditLabel 'Edit goal' | Out-Null
                Assert-Audit ((Progress-Sql "SELECT printf('%!.17g',target) FROM personal_goals WHERE period='day';") -eq $expected) 'Obrir i desar el formulari conserva exactament l’objectiu.'
                Tap '^Edit goal$' -Scroll
                $field = (Get-AuditUi).SelectSingleNode('//*[@class="android.widget.EditText"]')
                Invoke-AuditNode $field
                Invoke-AuditAdb shell input keyevent 123
                for ($i=0; $i -lt $field.GetAttribute('text').Length; $i++) { Invoke-AuditAdb shell input keyevent 67 }
                Invoke-AuditAdb shell input text '0,025'
                Invoke-AuditAdb shell input keyevent 4
                Tap '^Save$' -Scroll
                Wait-AuditLabel 'Edit goal' | Out-Null
                Assert-Audit ((Progress-Sql "SELECT round(target,3) FROM personal_goals WHERE period='day';") -eq '64749.703') 'Una meta decimal imperial es desa en metres quadrats.'
                Tap '^Edit goal$' -Scroll
                Tap '^Remove goal$' -Scroll
                Start-Sleep -Milliseconds 400
                Assert-Audit ((Progress-Sql 'SELECT count(*) FROM personal_goals;') -eq '0') 'Podem eliminar una meta sense perdre descobriments.'
                Tap 'New territory.*mi' -Scroll
                Start-Sleep -Milliseconds 400
                Assert-Audit ((Progress-Sql "SELECT target FROM personal_goals WHERE period='day';") -eq '50000.0') 'El suggeriment imperial manté el llindar de 50.000 m².'
                Assert-Audit ((Counts) -eq $snapshot) 'Els objectius no alteren els registres geogràfics.'
            }
            Check 'Progress expanded text and motion preference' {
                Set-Fixture '05-cork-local.db'
                Progress-Sql "INSERT OR REPLACE INTO preferences VALUES('limitMotion','true');"
                $changedFont = $true
                try {
                    Invoke-AuditAdb shell settings --user $user put system font_scale 2.0
                    Start-Sleep -Seconds 2
                    Visit 'progress' 'Ground explored' '63-progreso-texto-ampliado'
                    Visit 'achievements' 'Achievements' '64-logros-texto-ampliado'
                    Tap '^To earn$' -Scroll
                    Capture 'To earn' '65-logros-filtro-ampliado'
                } finally {
                    if ($font -eq 'null') { Invoke-AuditAdb shell settings --user $user delete system font_scale | Out-Null }
                    else { Invoke-AuditAdb shell settings --user $user put system font_scale $font | Out-Null }
                    $changedFont = $false
                }
            }
            Check 'Progress offline badges and passport' {
                Set-Fixture '05-cork-local.db'
                $snapshot = Counts
                $changedNetwork = $true
                Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
                Invoke-AuditAdb shell svc wifi disable
                Invoke-AuditAdb shell svc data disable
                try {
                    Visit 'achievements' 'Achievements' '57-logros-sin-conexion'
                    Tap '^Unlocked$' -Scroll
                    Capture 'Unlocked' '58-logros-obtenidos'
                    Tap '^To earn$' -Scroll
                    Capture 'To earn' '59-logros-pendientes'
                    Visit 'passport' 'First discovery' '60-pasaporte-sin-conexion'
                    Tap '^Collections$' -Scroll
                    Tap '^Places in Catalonia' -Scroll
                    Capture 'Catalog collection' '61-coleccion-local-sin-conexion'
                    Assert-Audit ((Counts) -eq $snapshot) 'Les pantalles de progrés sense xarxa no canvien les dades.'
                } finally {
                    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
                    Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') { 'enable' } else { 'disable' })
                    Invoke-AuditAdb shell svc data $(if ($data -eq '1') { 'enable' } else { 'disable' })
                    $changedNetwork = $false
                }
            }
        }
    }
    if ($DiscoveryEvidence) {
        Check 'Discovery empty and existing progress' {
            Set-Fixture '00-world-unknown.db'
            Visit 'discover' 'Check your location' '01-descubrir-sin-ubicacion'
            Assert-Audit ((Counts) -eq '0,0,0,0,0') 'Entrar a Descobrir no crea activitat.'
        }
        Check 'Discovery performance reference and current' {
            Set-Fixture '05-cork-local.db'
            $measurements = @()
            for ($run=1; $run -le 3; $run++) {
                foreach ($target in @(
                    @{ route='discover'; label='Search the atlas'; name='discover' },
                    @{ route='territories'; label='Find a territory'; name='directory' },
                    @{ route='territories?id=group%3AIRL%3ACORK'; label='New distance'; name='territory' },
                    @{ route='places?placeId=poi%3AQ3054294&country=IRL'; label='How to confirm a visit'; name='place' }
                )) {
                    $watch = [Diagnostics.Stopwatch]::StartNew()
                    Open-Route $target.route | Out-Null
                    Wait-AuditLabel $target.label | Out-Null
                    $watch.Stop()
                    $measurements += [pscustomobject]@{ view=$target.name; run=$run; elapsedMs=$watch.ElapsedMilliseconds }
                }
                Open-Route 'discover' | Out-Null
                $watch = [Diagnostics.Stopwatch]::StartNew()
                Search-Discovery $(if ($run % 2) { 'Barcelona' } else { 'Tarragona' })
                Wait-AuditLabel 'Capitals and cities|Landmarks|Province' | Out-Null
                $watch.Stop()
                $measurements += [pscustomobject]@{ view='search-plus-keyboard'; run=$run; elapsedMs=$watch.ElapsedMilliseconds }
                $measurements | ConvertTo-Json | Set-Content -Encoding UTF8 (Join-Path $Output 'discovery-performance.json')
            }
        }
        Check 'Discovery Cork and linked records' {
            Set-Fixture '05-cork-local.db'
            Set-DiscoveryPosition 51.8985 -8.4756
            $snapshot = Counts
            Visit 'discover' 'Near you' '02-descubrir-con-ubicacion'
            Save-AuditScreen (Join-Path $Output '03-objetivo-y-cercania.png')
            Search-Discovery 'Blarney Castle'
            Capture 'Blarney Castle' '04-busqueda-blarney'
            Tap-DiscoveryResult '^Blarney Castle'
            Capture 'How to confirm a visit' '05-blarney-informativo'
            Visit 'places?placeId=poi%3AQ3054294&country=IRL' 'How to confirm a visit' '06-mercado-cork'
            Wait-AuditLabel 'First discovery|Latest discovery' | Out-Null
            Tap '^Locate on map$' -Scroll
            Capture 'Back to record' '07-lugar-mapa'
            Visit 'territories?id=county%3AIRL%3ACO' 'County Cork' '08-condado-cork'
            Tap '^Frame territory$' -Scroll
            Wait-AuditLabel 'Back to record' | Out-Null
            Start-Sleep -Seconds 2
            Capture 'Back to record' '09-condado-encuadrado'
            Visit 'places?placeId=poi%3AQ2339141&country=IRL' 'To visit' '25-lugar-pendiente'
            Assert-Audit ((Counts) -eq $snapshot) 'Les cerques i les fitxes mantenen la petjada, les visites i els premis.'
        }
        Check 'Discovery Spain and Catalan administrative records' {
            Set-Fixture '05-cork-local.db'
            Set-DiscoveryPosition 41.1498 1.1087
            $snapshot = Counts
            Visit 'territories' 'Find a territory' '10-directorio-mundial'
            if (!$ReferenceDiscovery) {
                Tap '^Europe$'
                Capture 'Countries and territories' '11-directorio-europa'
                Visit 'territories?divisions=country%3AESP' 'Divisions and zones' '12-divisiones-espana'
                Visit 'territories?divisions=region%3AESP%3ACT' 'Divisions and zones' '13-divisiones-cataluna'
            }
            Visit 'territories?id=country%3AESP' 'Spain' '14-ficha-espana'
            Visit 'territories?id=region%3AESP%3ACT' 'Catalonia' '15-ficha-cataluna'
            Audit-Swipe 530 1880 530 1040
            Capture 'Adventurer|Explorer|Traveler' '16-metodos-cataluna'
            Visit 'territories?id=municipality%3AESP%3A43123' 'Reus' '17-ficha-reus'
            Visit 'territories?id=comarca%3AESP%3A08' 'Baix Camp' '18-ficha-baix-camp'
            Search-Discovery 'Barcelona'
            Capture 'Barcelona' '19-resultados-ambiguos'
            Search-Discovery 'Japan'
            Capture 'View catalogs' '20-catalogo-japon'
            Search-Discovery 'zzzz atlas'
            Capture 'No matches in the available catalogs' '21-busqueda-vacia'
            Assert-Audit ((Counts) -eq $snapshot) 'Les fitxes catalanes es poden consultar sense concedir cap progrés.'
        }
        if (!$ReferenceDiscovery) {
            Check 'Discovery city can be credited from the atlas' {
                Set-Fixture '00-world-unknown.db'
                Visit 'places?placeId=place%3AESP%3AQ1492&country=ESP' '10 min of valid GPS presence' '34-ciudad-acreditable'
                Assert-Audit ((Counts) -eq '0,0,0,0,0') 'Llegir els requisits urbans no confirma cap visita.'
            }
            Check 'Discovery personal marker' {
                Set-Fixture '05-cork-local.db'
                $snapshot = Counts
                $statement = "INSERT INTO markers(name,created_at,latitude,longitude,category) VALUES('Field note',1790000200000,51.8985,-8.4756,'favorite');"
                $statement | & adb.exe -s $Serial shell "sqlite3 $db"
                if ($LASTEXITCODE) { throw 'No es pot preparar el marcador sintètic.' }
                Search-Discovery 'Field note'
                Capture 'Favorite|Personal markers' '30-marcador-personal'
                Tap-DiscoveryResult '^Field note'
                Capture 'Field note' '31-marcador-en-mapa'
                Assert-Audit ((Counts) -eq $snapshot) 'Obrir un marcador en una cerca no crea visites.'
            }
            Check 'Discovery enlarged text' {
                Set-Fixture '05-cork-local.db'
                $changedFont = $true
                try {
                    Invoke-AuditAdb shell settings --user $user put system font_scale 2.0
                    Start-Sleep -Seconds 2
                    Visit 'discover' 'Search the atlas' '35-descubrir-texto-ampliado'
                    Visit 'territories' 'Find a territory' '32-directorio-texto-ampliado'
                    Wait-AuditLabel 'Europe' | Out-Null
                    Audit-Swipe 530 1650 530 760 340
                    Capture 'Afghanistan|Albania|Andorra' '36-lista-texto-ampliado'
                    Visit 'territories?id=county%3AIRL%3ACO' 'Frame territory' '33-ficha-texto-ampliado'
                } finally {
                    if ($font -eq 'null') { Invoke-AuditAdb shell settings --user $user delete system font_scale | Out-Null }
                    else { Invoke-AuditAdb shell settings --user $user put system font_scale $font | Out-Null }
                    $changedFont = $false
                }
            }
            Check 'Discovery unlocked territory and antimeridian' {
                Set-Fixture '07-ireland.db'
                $snapshot = Counts
                Visit 'territories?id=zone%3AIRL%3AMUNSTER' 'Unlocked through objectives' '26-zona-desbloqueada'
                Tap '^Browse divisions and zones$' -Scroll
                Capture 'Divisions and zones' '27-divisiones-munster'
                Visit 'territories?id=country%3AFJI' 'Fiji' '28-fiji'
                Tap '^Frame territory$' -Scroll
                Wait-AuditLabel 'Back to record' | Out-Null
                Start-Sleep -Seconds 2
                Capture 'Back to record' '29-fiji-encuadrada'
                Assert-Audit ((Counts) -eq $snapshot) 'Una zona desbloquejada conserva els premis i les visites en consultar-la.'
            }
            Check 'Discovery country places and offline filters' {
                $changedNetwork = $true
                Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
                Invoke-AuditAdb shell svc wifi disable
                Invoke-AuditAdb shell svc data disable
                try {
                    Set-Fixture '05-cork-local.db'
                    $snapshot = Counts
                    Visit 'places?country=IRL' 'Ireland' '22-lugares-irlanda-offline'
                    Tap '^Reference only$' -Scroll
                    Wait-AuditLabel 'Reference only' | Out-Null
                    Search-Discovery 'English Market'
                    Capture 'English Market' '23-busqueda-offline'
                    Tap-DiscoveryResult '^English Market'
                    Capture 'How to confirm a visit' '24-ficha-offline'
                    Assert-Audit ((Counts) -eq $snapshot) 'El cercador i les fitxes fora de línia no escriuen progrés.'
                } finally {
                    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
                    Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') { 'enable' } else { 'disable' })
                    Invoke-AuditAdb shell svc data $(if ($data -eq '1') { 'enable' } else { 'disable' })
                    $changedNetwork = $false
                }
            }
        }
    }
    Invoke-AuditAdb shell dumpsys meminfo $AuditPackage | Set-Content -Encoding utf8 (Join-Path $Output 'meminfo.txt')
} finally {
    if ($changedSize) { Invoke-AuditAdb shell wm size reset }
    if ($changedFont) {
        if ($font -eq 'null') { Invoke-AuditAdb shell settings --user $user delete system font_scale | Out-Null }
        else { Invoke-AuditAdb shell settings --user $user put system font_scale $font }
    }
    if ($changedNetwork) {
        if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
        Invoke-AuditAdb shell svc wifi $(if ($wifi -eq '1') { 'enable' } else { 'disable' })
        Invoke-AuditAdb shell svc data $(if ($data -eq '1') { 'enable' } else { 'disable' })
    }
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    if ($ReferenceApk -and !$finalInstalled) {
        Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $Apk).Path | Out-Null
    }
    if ($changedPermissions) { Reset-LocationPermissions }
    if ($downloaded) { Invoke-AuditAdb shell "rm -f '$downloaded'" }
    if ($exported) { Invoke-AuditAdb shell "rm -f '$exported'" }
    if ($replaced) { Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp $saved $db && chown $owner $db && chmod 600 $db && restorecon $db" }
    Invoke-AuditAdb shell "rm -f $saved $incoming $AuditUiPath"
    Invoke-AuditAdb shell am switch-user $previousUser | Out-Null
    if (!$rooted) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
    $results | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $Output 'result.json')
}
if (!$results.Count -or ($results | Where-Object { !$_.passed })) { exit 1 }
