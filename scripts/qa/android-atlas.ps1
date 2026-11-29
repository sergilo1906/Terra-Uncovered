# Renderitza les mostres de SQLite en un perfil d'emulador dedicat i guarda les captures reals.
param(
    [Parameter(Mandatory)][string]$Fixtures,
    [Parameter(Mandatory)][string]$Output,
    [string]$Serial = 'emulator-5558',
    [string]$Filter = '*.db',
    [string[]]$Only,
    [switch]$Controls
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = 'Terra_Uncovered_Visual_20261127'
Confirm-AuditDevice
$profile = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraPhase16QA:'
if (!$profile) { throw 'Cal el perfil dedicat TerraPhase16QA.' }
$user = [int]$profile.Matches[0].Groups[1].Value
Assert-Audit ($user -gt 0) 'El perfil de l’atles ha de ser secundari.'
$previousUser = (Invoke-AuditAdb shell am get-current-user) -join ''
$wasRoot = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$homeDir = "/data/user/$user/$AuditPackage"
$db = "$homeDir/files/SQLite/terra-uncovered.db"
$staged = "/data/local/tmp/terra-atlas-fixture-$user.db"
$prefix = "$AuditPackage/.MainActivity"
$viewLabel = "Atlas view $([char]0xB7)"
$samples = Get-ChildItem -LiteralPath $Fixtures -Filter $Filter -File | Sort-Object Name
if ($Only) { $samples = $samples | Where-Object { $_.BaseName -in $Only } }
Assert-Audit ([bool]$samples) 'No hi ha mostres.'
New-Item -ItemType Directory -Force -Path $Output | Out-Null

function AtlasCounts {
    $counts = foreach ($table in @('cells', 'territory_strokes', 'unlock_awards', 'trips')) {
        Invoke-AuditAdb shell "sqlite3 $db 'SELECT count(*) FROM $table;'"
    }
    $counts -join ','
}

function Wait-AtlasReady {
    Wait-AuditLabel 'Exploration map' 12 | Out-Null
    for ($i = 0; $i -lt 7; $i++) {
        if (-not ((Get-AuditLabels) -match 'Loading atlas')) { break }
        Start-Sleep -Seconds 1
    }
    Start-Sleep -Seconds 2
}

function Save-AtlasScreen([string]$Path) {
    # En canviar de perfil l'emulador pot donar un fotograma negre durant la transició.
    for ($attempt = 0; $attempt -lt 4; $attempt++) {
        Save-AuditScreen $Path
        if ((Get-Item -LiteralPath $Path).Length -gt 40000) { return }
        Start-Sleep -Seconds 2
    }
    throw "La captura no mostra l'atles: $Path"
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
    Assert-Audit ($owner -match '^\d+:\d+$') 'El directori de proves ha de pertànyer a l’aplicació instal·lada.'
    $report = foreach ($sample in $samples) {
        Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
        Invoke-AuditAdb push $sample.FullName $staged | Out-Null
        Invoke-AuditAdb shell "mkdir -p $homeDir/files/SQLite && rm -f ${db}-wal ${db}-shm && cp $staged $db && chmod 600 $db && chown $owner $homeDir/files $homeDir/files/SQLite $db && restorecon -RF $homeDir/files"
        $before = AtlasCounts
        Invoke-AuditAdb shell am start --user $user -W -n $prefix | Out-Null
        Wait-AtlasReady
        Save-AtlasScreen (Join-Path $Output ($sample.BaseName + '.png'))
        $labels = (Get-AuditLabels) -join ' '
        if ($Controls -and $sample.BaseName -eq '05-cork-local') {
            Tap-AuditLabel "$viewLabel Exploration"
            Wait-AuditLabel 'GPS tracks' | Out-Null
            Save-AtlasScreen (Join-Path $Output '14-atlas-controls.png')
            Tap-AuditLabel 'GPS tracks'
            Tap-AuditLabel 'Close'
            Wait-AuditLabel "$viewLabel GPS tracks" | Out-Null
            Start-Sleep -Seconds 2
            Save-AtlasScreen (Join-Path $Output '15-physical.png')
            Tap-AuditLabel "$viewLabel GPS tracks"
            Tap-AuditLabel 'Territories'
            Tap-AuditLabel 'Include pending'
            Tap-AuditLabel 'Close'
            Wait-AuditLabel "$viewLabel Territories" | Out-Null
            Start-Sleep -Seconds 2
            Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage reset | Out-Null
            Audit-Swipe 780 1000 380 1020 210
            Audit-Swipe 380 1020 780 1000 210
            Save-AtlasScreen (Join-Path $Output '16-territories.png')
            Invoke-AuditAdb shell 'input tap 520 970'
            Wait-AuditLabel 'View objectives' 7 | Out-Null
            Save-AtlasScreen (Join-Path $Output '17-territory-sheet.png')
            Tap-AuditLabel 'Close'
            Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage | Set-Content -Encoding utf8 (Join-Path $Output 'gfxinfo.txt')
            Invoke-AuditAdb shell dumpsys meminfo $AuditPackage | Set-Content -Encoding utf8 (Join-Path $Output 'meminfo.txt')
            Invoke-AuditAdb shell input keyevent 3
            Start-Sleep -Seconds 2
            Invoke-AuditAdb shell am start --user $user -W -n $prefix | Out-Null
            Wait-AtlasReady
            Save-AtlasScreen (Join-Path $Output '18-resume.png')
            $wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
            $airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
            try {
                Invoke-AuditAdb shell cmd connectivity airplane-mode enable
                Invoke-AuditAdb shell svc wifi disable
                Wait-AuditLabel 'Offline|No internet|Without internet' 10 | Out-Null
                Save-AtlasScreen (Join-Path $Output '19-offline.png')
            } finally {
                if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable }
                if ($wifi -eq '1') { Invoke-AuditAdb shell svc wifi enable }
            }
            if (!((Invoke-AuditAdb shell wm size) -match 'Override size') -and !((Invoke-AuditAdb shell wm density) -match 'Override density')) {
                try {
                    Invoke-AuditAdb shell wm size 720x1280
                    Wait-AtlasReady
                    Wait-AuditLabel 'Start expedition' | Out-Null
                    Save-AtlasScreen (Join-Path $Output '20-small.png')
                    Invoke-AuditAdb shell wm size 1280x1920
                    Invoke-AuditAdb shell wm density 240
                    Wait-AtlasReady
                    Save-AtlasScreen (Join-Path $Output '21-large.png')
                } finally {
                    Invoke-AuditAdb shell wm size reset
                    Invoke-AuditAdb shell wm density reset
                }
            }
        }
        $after = AtlasCounts
        Assert-Audit ($before -eq $after) "$($sample.Name): les consultes del mapa han de mantenir el progrés."
        Write-Host "$($sample.BaseName) $after"
        [pscustomobject]@{ fixture = $sample.BaseName; before = $before; after = $after; labels = $labels }
    }
    $report | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $Output 'android-atlas.json')
} finally {
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    Invoke-AuditAdb shell "rm -f $staged"
    Invoke-AuditAdb shell am switch-user $previousUser | Out-Null
    if (!$wasRoot) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
}
