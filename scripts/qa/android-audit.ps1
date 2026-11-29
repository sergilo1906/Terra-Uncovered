# Executa casos funcionals a l'AVD de l'auditoria amb Metro o amb l'APK autònom.
param(
    [ValidateSet('map', 'routes', 'background', 'screens', 'backup')][string]$Phase,
    [string]$Serial = 'emulator-5556',
    [string]$Output = (Join-Path $env:TEMP 'TerraAndroidAudit'),
    [switch]$Standalone
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') $Serial -Standalone:$Standalone
Confirm-AuditDevice
[void](New-Item -ItemType Directory -Force -Path $Output)

function Get-Area {
    $line = (Get-AuditLabels | Where-Object { $_ -match 'Area uncovered' } | Select-Object -First 1)
    if ($line -notmatch '([0-9,.]+) (km|m)') { throw 'No hi ha una superfície llegible al mapa.' }
    $area = [double]::Parse($Matches[1].Replace(',', ''), [Globalization.CultureInfo]::InvariantCulture)
    if ($Matches[2] -eq 'km') { return $area * 1e6 }
    return $area
}

function Wait-AreaAbove([double]$Area) {
    # La transacció de GPS pot continuar uns segons després d'encendre la pantalla.
    for ($attempt = 0; $attempt -lt 10; $attempt++) {
        $current = Get-Area
        if ($current -gt $Area) { return $current }
        Start-Sleep -Seconds 2
    }
    return $current
}

function Start-Trip {
    Tap-AuditLabel 'Start expedition'
    $labels = Wait-AuditLabel 'Finish expedition|While using the app|precise location|All the time|CONTINUE'
    if ($labels -match 'While using the app') { Tap-AuditLabel 'While using the app' }
}

function Open-ExpeditionPanel {
    $expand = (Get-AuditUi).SelectSingleNode('//*[contains(@content-desc,"Expand expedition panel")]')
    if ($expand) { Invoke-AuditNode $expand }
}

function Tap-Visible([string]$Label) {
    for ($attempt = 0; $attempt -lt 6; $attempt++) {
        if ((Get-AuditLabels) -match [regex]::Escape($Label)) { Tap-AuditLabel $Label; return }
        Audit-Swipe 510 1850 510 950
    }
    throw "Control no visible: $Label"
}

function Send-Gesture([string]$Angle, [string]$Scale) {
    $dex = Join-Path $Output 'classes.dex'
    if (-not (Test-Path $dex)) {
        $platform = Get-ChildItem (Join-Path $env:ANDROID_HOME 'platforms') -Directory |
            Sort-Object Name -Descending | Select-Object -First 1
        $buildTools = Get-ChildItem (Join-Path $env:ANDROID_HOME 'build-tools') -Directory |
            Sort-Object Name -Descending | Select-Object -First 1
        & (Join-Path $env:JAVA_HOME 'bin/javac.exe') '-cp' (Join-Path $platform.FullName 'android.jar') '-d' $Output (Join-Path $PSScriptRoot 'AtlasGesture.java')
        if ($LASTEXITCODE -ne 0) { throw 'No es pot compilar el gest de dos dits.' }
        & (Join-Path $buildTools.FullName 'd8.bat') '--min-api' '29' '--output' $Output (Join-Path $Output 'AtlasGesture.class') | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'No es pot preparar el gest per a Android.' }
        Invoke-AuditAdb push $dex /data/local/tmp/terra-atlas-gesture.dex | Out-Null
    }
    Invoke-AuditAdb shell 'CLASSPATH=/data/local/tmp/terra-atlas-gesture.dex app_process /system/bin AtlasGesture' 540 1000 $Angle $Scale
    Start-Sleep -Milliseconds 800
}

function Reopen-Atlas {
    Invoke-AuditAdb shell am force-stop $AuditPackage
    Start-AuditApp
    Open-AuditAtlas
}

switch ($Phase) {
    'map' {
        Start-AuditApp
        Open-AuditAtlas
        Assert-Audit ((Get-Area) -eq 0) 'Primer inici, mapa mundial i superfície zero'
        Save-AuditScreen (Join-Path $Output 'world.png')
        $scale = (Get-AuditLabels | Where-Object { $_ -match 'Map scale' } | Select-Object -First 1)
        Tap-AuditLabel 'Zoom in'
        for ($attempt = 0; $attempt -lt 4; $attempt++) {
            $now = (Get-AuditLabels | Where-Object { $_ -match 'Map scale' } | Select-Object -First 1)
            if ($now -and $scale -ne $now) { break }
            if ($attempt -eq 1) { Tap-AuditLabel 'Zoom in' }
            Start-Sleep -Milliseconds 750
        }
        Assert-Audit ($now -and $scale -ne $now) 'El zoom canvia l escala'
        Tap-AuditLabel 'Zoom out'
        Tap-AuditLabel 'Full screen'
        Assert-Audit (-not ((Get-AuditLabels) -match 'Start expedition')) 'La pantalla completa amaga els controls de viatge inactiu'
        Tap-AuditLabel 'Exit full screen'
        Invoke-AuditAdb shell input swipe 330 1080 740 1080 350
        Assert-Audit ((Get-Area) -eq 0) 'Moure el mapa no descobreix territori'
        Tap-AuditLabel 'Start expedition'
        Wait-AuditLabel 'While using the app' | Out-Null
        $deny = (Get-AuditUi).SelectSingleNode('//*[contains(@resource-id,"permission_deny_button")]')
        Invoke-AuditNode $deny
        Wait-AuditLabel 'Allow precise location' | Out-Null
        Assert-Audit ((Get-Area) -eq 0) 'Permís denegat, avís i cap escriptura'
        Tap-AuditLabel 'Dismiss'
    }
    'routes' {
        Audit-Gps '-15.43675' '28.12611'
        Start-Trip
        Wait-AuditLabel 'Finish expedition' | Out-Null
        Audit-Gps '-15.43675' '28.12611'
        Wait-AuditLabel 'Area uncovered.+[1-9][0-9.,]* (km|m)' 20 | Out-Null
        $first = Get-Area
        Assert-Audit ($first -gt 0) 'La primera posició fiable obre la boira'
        Audit-Gps '-15.43664' '28.12611'
        Start-Sleep -Seconds 6
        Audit-Gps '-15.43653' '28.12611'
        Start-Sleep -Seconds 6
        Audit-Gps '-15.43642' '28.12611'
        Start-Sleep -Seconds 3
        Assert-Audit ((Get-Area) -gt $first) 'Caminar obre cel·les noves'
        # Aproximadament 108 m en quatre segons dins del límit d'interpolació.
        Audit-Gps '-15.43532' '28.12611'
        Start-Sleep -Seconds 4
        Audit-Gps '-15.43422' '28.12611'
        Start-Sleep -Seconds 3
        $vehicle = Get-Area
        Assert-Audit ($vehicle -gt $first) 'Vehicle amb mostres pròximes'
        Start-Sleep -Seconds 22
        Audit-Gps '-15.4297' '28.1254'
        Start-Sleep -Seconds 3
        Assert-Audit ((Get-Area) -gt $vehicle) 'Retorn de la ubicació després del tall de senyal'
        Open-ExpeditionPanel
        Tap-AuditLabel 'Pause tracking'
        Wait-AuditLabel 'Resume tracking' | Out-Null
        Tap-AuditLabel 'Resume tracking'
        Wait-AuditLabel 'Finish expedition' | Out-Null
        Tap-AuditLabel 'Finish expedition'
        Wait-AuditLabel 'Start expedition' | Out-Null
        $stored = Get-Area
        Reopen-Atlas
        Assert-Audit ((Get-Area) -eq $stored) 'El territori persisteix després del reinici'
        Tap-AuditLabel 'Center on my location'
        Send-Gesture '0' '1.8'
        Send-Gesture '67' '1'
        $bearing = (Get-AuditUi).SelectSingleNode('//*[contains(@resource-id,"atlas-bearing")]')
        Assert-Audit ($bearing -and $bearing.GetAttribute('text') -notmatch '^0\D') 'El mapa gira amb dos dits'
        Tap-AuditLabel 'Return to north'
        $bearing = (Get-AuditUi).SelectSingleNode('//*[contains(@resource-id,"atlas-bearing")]')
        Assert-Audit ($bearing.GetAttribute('text') -match '^0\D') 'La brúixola torna al nord'
        Save-AuditScreen (Join-Path $Output 'walk.png')
        Audit-Gps '13.399603' '52.523764'
        Start-Trip
        Wait-AuditLabel 'Finish expedition' | Out-Null
        Audit-Gps '13.399603' '52.523764'
        Start-Sleep -Seconds 3
        Tap-AuditLabel 'Finish expedition'
        Tap-AuditLabel 'Stats'
        Tap-Visible 'More statistics'
        Tap-Visible 'Show places'
        $places = Get-AuditLabels
        Assert-Audit (($places -match 'Spain') -and ($places -match 'Germany')) 'Canvi de país identificat amb polígons locals'
    }
    'background' {
        Tap-AuditLabel 'Profile and settings'
        Tap-AuditLabel 'Background exploration'
        Tap-AuditLabel 'Map'
        Audit-Gps '-3.685297' '40.401972'
        Start-Trip
        $labels = Get-AuditLabels
        if ($labels -match 'CONTINUE') {
            Tap-AuditLabel 'CONTINUE'
            Wait-AuditLabel 'Allow all the time' | Out-Null
            Tap-AuditLabel 'Allow all the time'
            Invoke-AuditAdb shell input keyevent KEYCODE_BACK
        }
        Open-ExpeditionPanel
        Wait-AuditLabel 'Pause tracking' | Out-Null
        Assert-Audit ((Invoke-AuditAdb shell dumpsys activity services $AuditPackage) -match 'isForeground=true') 'Servei d ubicació registrat'
        Audit-Gps '-3.685297' '40.401972'
        Start-Sleep -Seconds 4
        $before = Get-Area
        try {
            Invoke-AuditAdb shell cmd connectivity airplane-mode enable
            Invoke-AuditAdb shell svc wifi disable
            Invoke-AuditAdb shell svc data disable
            Invoke-AuditAdb shell input keyevent KEYCODE_SLEEP
            Start-Sleep -Seconds 3
            $power = Invoke-AuditAdb shell dumpsys power
            Assert-Audit ($power -match 'mWakefulness=(Asleep|Dozing)') 'Pantalla apagada durant el registre'
            Audit-Gps '-3.68475' '40.40214'
            Start-Sleep -Seconds 5
            Audit-Gps '-3.68422' '40.40244'
            Start-Sleep -Seconds 5
            Audit-Gps '-3.68373' '40.40272'
            Start-Sleep -Seconds 5
            Invoke-AuditAdb shell input keyevent KEYCODE_WAKEUP
            Invoke-AuditAdb shell wm dismiss-keyguard
            Wait-AuditLabel 'Offline' | Out-Null
            Assert-Audit ((Wait-AreaAbove $before) -gt $before) 'El GPS en segon pla desa cel·les sense xarxa i amb la pantalla bloquejada'
            Save-AuditScreen (Join-Path $Output 'offline.png')
        } finally {
            Invoke-AuditAdb shell input keyevent KEYCODE_WAKEUP
            Invoke-AuditAdb shell wm dismiss-keyguard
            Invoke-AuditAdb shell cmd connectivity airplane-mode disable
            Invoke-AuditAdb shell svc wifi enable
            Invoke-AuditAdb shell svc data enable
        }
        Open-ExpeditionPanel
        Tap-AuditLabel 'Pause tracking'
        Wait-AuditLabel 'Resume tracking' | Out-Null
        Assert-Audit (-not ((Invoke-AuditAdb shell dumpsys activity services $AuditPackage) -match 'isForeground=true')) 'Pausar atura el servei'
        Tap-AuditLabel 'Finish expedition'
    }
    'screens' {
        Tap-AuditLabel 'Stats'
        Wait-AuditLabel 'Discovery over time' | Out-Null
        Assert-Audit ((Get-AuditLabels) -match 'Area uncovered') 'Superfície i gràfic'
        Audit-Swipe 510 1990 510 950
        Tap-AuditLabel 'Week'
        Tap-AuditLabel 'Month'
        Tap-AuditLabel 'Year'
        Tap-AuditLabel 'Previous period'
        Tap-AuditLabel 'Next period'
        Tap-AuditLabel 'Day'
        Tap-AuditLabel 'Badges'
        Tap-Visible 'Achievement category'
        Tap-Visible 'Countries visited'
        Tap-AuditLabel 'Unlocked'
        Assert-Audit ((Get-AuditLabels) -match 'Country of departure') 'Filtres de fites'
        Tap-AuditLabel 'To earn'
        Tap-AuditLabel 'Journal'
        $entry = (Get-AuditUi).SelectSingleNode('//*[@clickable="true" and contains(@content-desc,"Exploration trip")]')
        Invoke-AuditNode $entry
        Wait-AuditLabel 'Journey route' | Out-Null
        Save-AuditScreen (Join-Path $Output 'journal.png')
        Tap-AuditLabel 'Go back'
        Tap-AuditLabel 'Profile and settings'
        Tap-AuditLabel ('Espa' + [char]0x00f1 + 'ol')
        Wait-AuditLabel 'Ajustes' | Out-Null
        Tap-AuditLabel 'English'
        Wait-AuditLabel 'Profile and settings' | Out-Null
        Tap-AuditLabel 'Map'
        Tap-AuditLabel 'Markers'
        Tap-AuditLabel 'Mark map center'
        Tap-AuditLabel 'Marker name'
        Invoke-AuditAdb shell input text 'AUDIT%sMarker'
        Tap-AuditLabel 'Viewpoint'
        Tap-AuditLabel 'Save'
        Wait-AuditLabel 'AUDIT Marker' | Out-Null
        Tap-AuditLabel 'Show on map'
        Assert-Audit ((Get-AuditLabels) -match 'Exploration map') 'Marcador creat i ràpid accés al mapa'
    }
    'backup' {
        Tap-AuditLabel 'Profile and settings'
        $null = Get-AuditUi
        Audit-Swipe 500 2030 500 560
        Invoke-AuditAdb shell mkdir -p /sdcard/Documents/TerraAudit
        Tap-AuditLabel 'Export local backup'
        Wait-AuditLabel 'Documents' | Out-Null
        Tap-AuditLabel 'Documents'
        Tap-AuditLabel 'TerraAudit'
        Tap-AuditLabel 'USE THIS FOLDER'
        Tap-AuditLabel 'ALLOW'
        Wait-AuditLabel 'Backup saved' | Out-Null
        Tap-AuditLabel 'OK'
        $name = Invoke-AuditAdb shell ls /sdcard/Documents/TerraAudit | Where-Object { $_ -match '^Terra-Uncovered-.+\.sqlite$' } | Select-Object -Last 1
        Assert-Audit $name 'Còpia SQLite desada al directori escollit'
        Invoke-AuditAdb pull "/sdcard/Documents/TerraAudit/$name" (Join-Path $Output 'backup.sqlite') | Out-Null
        Tap-AuditLabel 'Erase all personal data'
        Tap-AuditLabel 'CANCEL'
        Assert-Audit ((Get-AuditLabels) -match 'Erase all personal data') 'Es pot cancel·lar l esborrament'
        Confirm-AuditDevice
        Tap-AuditLabel 'Erase all personal data'
        Tap-AuditLabel 'ERASE'
        Wait-AuditLabel 'Open the map' | Out-Null
        Tap-AuditLabel 'Open the map'
        Assert-Audit ((Get-Area) -eq 0) 'Esborrament confirmat i reinici del territori'
        Assert-Audit ((Invoke-AuditAdb shell ls /sdcard/Documents/TerraAudit) -contains $name) 'La còpia externa continua disponible'
    }
}
