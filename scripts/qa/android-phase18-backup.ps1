# Compara una còpia xifrada entre dos perfils sintètics. Mai mostra ni captura la clau.
param(
    [Parameter(Mandatory)][string]$SourceFixture,
    [Parameter(Mandatory)][string]$ReceiverFixture,
    [Parameter(Mandatory)][string]$Output,
    [string]$TestCopy,
    [string]$TestKey,
    [string]$FreshTestApk,
    [switch]$VerifyManualKey,
    [string]$Serial = 'emulator-5558'
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = if ($FreshTestApk) { 'TerraPhase18CleanQA' } else { 'Terra_Uncovered_Visual_20261127' }
$AuditUiPath = '/data/local/tmp/terra-phase18-backup-ui.xml'
Confirm-AuditDevice
$users = Invoke-AuditAdb shell pm list users
$prior = (Invoke-AuditAdb shell am get-current-user) -join ''
$rooted = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$saved = @{}
$job = [guid]::NewGuid().ToString('n')
$remote = "/data/local/tmp/terra-qa-$job"
$comparison = [ordered]@{}
New-Item -ItemType Directory -Force -Path $Output | Out-Null

function Select-Profile([string]$name) {
    $entry = $users | Select-String "UserInfo\{(\d+):${name}:"
    if (!$entry) { throw 'Calen els dos perfils de laboratori.' }
    $id = [int]$entry.Matches[0].Groups[1].Value
    if ($id -le 0) { throw 'Cal un perfil secundari.' }
    return $id
}
function Activate([int]$id) {
    Invoke-AuditAdb shell am start-user -w $id | Out-Null
    Invoke-AuditAdb shell am switch-user $id | Out-Null
    Start-Sleep -Seconds 5
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
}
function Seed([int]$id, [string]$fixture) {
    Invoke-AuditAdb shell am force-stop --user $id $AuditPackage
    $homeDir = "/data/user/$id/$AuditPackage"
    $db = "$homeDir/files/SQLite/terra-uncovered.db"
    $owner = (Invoke-AuditAdb shell "stat -c '%u:%g' $homeDir") -join ''
    Assert-Audit ($owner -match '^\d+:\d+$') 'Identitat del perfil de proves confirmada.'
    Invoke-AuditAdb shell "sqlite3 $db '.backup ${remote}-${id}.db'"
    $saved[$id] = @{ db=$db; owner=$owner }
    Invoke-AuditAdb push (Resolve-Path -LiteralPath $fixture).Path "${remote}-${id}-input.db" | Out-Null
    Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp ${remote}-${id}-input.db $db && chown $owner $db && chmod 600 $db && restorecon $db"
}
function Open-Backups([int]$id) {
    Invoke-AuditAdb shell "am start --user $id -W -a android.intent.action.VIEW -d 'terra-uncovered://settings?section=backups' -n '$AuditPackage/.MainActivity'" | Out-Null
    Read-Ui 'Latest generated backup' | Out-Null
}
function Db([int]$id, [string]$query) {
    $path = $saved[$id].db
    (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 4000' $path '$query'") -join ''
}
function Signature([int]$id, [string]$table) {
    $path = $saved[$id].db
    ((Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 4000' $path '.dump $table' | sha256sum") -join '').Split(' ')[0]
}
function Button([string]$name) {
    $node = (Get-AuditUi).SelectNodes('//*[@clickable="true" and @enabled="true"]') | Where-Object {
        $_.GetAttribute('text') -eq $name -or $_.GetAttribute('content-desc') -eq $name -or
        @($_.SelectNodes('.//*[@text!=""]') | Where-Object { $_.GetAttribute('text') -eq $name }).Count -gt 0
    } | Select-Object -Last 1
    Invoke-AuditNode $node
}
function Read-Ui([string]$label, [int]$tries = 12, [switch]$Scroll) {
    for ($attempt = 0; $attempt -lt $tries; $attempt++) {
        try {
            $result = Get-AuditLabels
            if ($result -match $label) { return $result }
            if ($Scroll) {
                $view = (Get-AuditUi).SelectSingleNode('//*[@scrollable="true"]')
                if ($view -and $view.GetAttribute('bounds') -match '\[(\d+),(\d+)\]\[(\d+),(\d+)\]') {
                    $x = ([int]$Matches[1] + [int]$Matches[3]) / 2
                    $height = [int]$Matches[4] - [int]$Matches[2]
                    $from = [int]([int]$Matches[2] + $height * 0.78)
                    $to = [int]([int]$Matches[2] + $height * 0.39)
                    Invoke-AuditAdb shell input swipe ([int]$x) $from ([int]$x) $to 360
                }
            }
        } catch {
            # El selector del sistema pot trigar a donar una finestra accessible.
        }
        Start-Sleep -Milliseconds 750
    }
    throw "No se pudo localizar el control: $label"
}
function Wait-Transport {
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        try { if ((& adb.exe -s $Serial get-state 2>$null) -eq 'device') { return } } catch { }
        Start-Sleep -Milliseconds 500
    }
    throw 'ADB no ha recuperat la connexio amb l emulador de proves.'
}
function Install-TestApp {
    # La reinstal·lació només es fa a l'AVD efímer que acabem de crear per a la prova.
    Invoke-AuditAdb install -r (Resolve-Path -LiteralPath $FreshTestApk).Path | Out-Null
    Invoke-AuditAdb shell am force-stop $AuditPackage
    Invoke-AuditAdb shell am start -W -n "$AuditPackage/.MainActivity" | Out-Null
    Read-Ui 'Skip introduction|Open the map|Exploration map' | Out-Null
}

$sender = if ($FreshTestApk) { 0 } else { Select-Profile 'TerraPhase16QA' }
$receiver = if ($FreshTestApk) { 0 } else { Select-Profile 'TerraOptimizationQA' }
$backups = "/data/user/$sender/$AuditPackage/files/terra-backups"
$sourceSettings = "/data/user/$sender/$AuditPackage/shared_prefs/SecureStore.xml"
$download = "Terra-$($job.Substring(0, 8)).terra"
$document = "/data/media/$receiver/Download/$download"
$tables = @('cells','territory_strokes','route_points','trips','trip_photos','geography_visits','poi_visits','unlock_awards',
    'expedition_archive','markers','achievements','statistics','unlock_distance','geography_pending','poi_evidence',
    'visited_places','place_visits','personal_goals','daily_exploration')
$copy = $null
$savedSettings = $false
$trackedSettings = $false
$importErrors = 'Could not import the backup|Could not read the selected file|incompatible backup format|not enough free space'
try {
    if (!$rooted) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    if ($FreshTestApk) { Install-TestApp } else { Activate $sender }
    Seed $sender $SourceFixture
    if ($TestCopy) {
        if ($TestKey -notmatch '^[a-f0-9]{64}$') { throw 'Cal la clau de la mostra de prova.' }
        $key = $TestKey
        $copy = "$remote.terra"
        Invoke-AuditAdb push (Resolve-Path -LiteralPath $TestCopy).Path $copy | Out-Null
    } else {
        $entries = @(Invoke-AuditAdb shell "if [ -d $backups ]; then find $backups -maxdepth 1 -name '*.terra'; fi" | Where-Object { $_ })
        Assert-Audit (!$entries.Count) 'El perfil emissor encara no té còpies programades.'
        $savedSettings = ((Invoke-AuditAdb shell "if [ -f $sourceSettings ]; then cp -p $sourceSettings $remote-prefs.xml && echo saved; fi") -join '') -eq 'saved'
        $trackedSettings = $true
        Open-Backups $sender
        if ($VerifyManualKey) {
            # Deixem que l'app resolgui les mostres amb catàleg local abans de comparar instantànies.
            $deadline = (Get-Date).AddSeconds(65)
            do {
                $pending = Db $sender 'SELECT (SELECT count(*) FROM geography_pending WHERE country IS NULL)+(SELECT count(*) FROM poi_evidence WHERE country IS NULL);'
                if ($pending -eq '0') { break }
                Start-Sleep -Seconds 2
            } while ((Get-Date) -lt $deadline)
            Assert-Audit ($pending -eq '0') 'Les cues que es poden resoldre en local han acabat abans de la còpia.'
            Start-Sleep -Seconds 3
        }
        Read-Ui 'Weekly' 7 -Scroll | Out-Null
        Button 'Weekly'
        $labels = Read-Ui 'I saved the key' 9
        $key = [regex]::Match(($labels -join ' '), '(?i)\b[a-f0-9]{8}(?:-[a-f0-9]{8}){7}\b').Value
        Assert-Audit ($key.Length -eq 71) 'El magatzem segur ha generat una clau de prova.'
        Button 'I saved the key'
        $labels = $null
        Invoke-AuditAdb shell "rm -f $AuditUiPath"
        $deadline = (Get-Date).AddSeconds(80)
        do {
            $copy = Invoke-AuditAdb shell "if [ -d $backups ]; then find $backups -name 'automatic-*.terra'; fi" | Where-Object { $_ -match '/automatic-\d+\.terra$' } | Select-Object -First 1
            if ($copy) { break }
            Start-Sleep -Seconds 2
        } while ((Get-Date) -lt $deadline)
        Assert-Audit ([bool]$copy) 'La còpia periòdica xifrada és al contenidor de proves.'
        if ($VerifyManualKey) {
            # Comparem les claus només en memòria. No fem cap captura del diàleg.
            Read-Ui 'Export scheduled backup' 12 -Scroll | Out-Null
            Read-Ui 'Manual' | Out-Null
            Button 'Manual'
            Read-Ui 'Recovery key' 12 -Scroll | Out-Null
            Button 'Recovery key'
            $labels = Read-Ui 'I saved the key'
            $retained = [regex]::Match(($labels -join ' '), '(?i)\b[a-f0-9]{8}(?:-[a-f0-9]{8}){7}\b').Value
            Assert-Audit ($retained -eq $key) 'Desactivar la programació conserva la clau anterior.'
            Button 'I saved the key'
            $retained = $null
            $labels = $null
            Invoke-AuditAdb shell "rm -f $AuditUiPath"
        }
    }
    $copyBytes = [long]((Invoke-AuditAdb shell "stat -c '%s' $copy") -join '')
    foreach ($table in $tables) { $comparison[$table] = @{ count = Db $sender "SELECT COUNT(*) FROM $table;"; hash = Signature $sender $table } }
    Invoke-AuditAdb shell am force-stop --user $sender $AuditPackage

    if (!$FreshTestApk) { Activate $receiver }
    Invoke-AuditAdb shell "mkdir -p /data/media/$receiver/Download && cp $copy $document && chown 1023:1023 $document && chmod 664 $document && restorecon $document"
    $digests = Invoke-AuditAdb shell "sha256sum $copy $document" | ForEach-Object { ($_ -split '\s+')[0] }
    Assert-Audit ($digests.Count -eq 2 -and $digests[0] -eq $digests[1]) 'El fitxer lliurat al receptor conserva tots els bytes.'
    if ($FreshTestApk) {
        Invoke-AuditAdb uninstall $AuditPackage | Out-Null
        Install-TestApp
    }
    Invoke-AuditAdb shell am force-stop --user $receiver com.google.android.documentsui
    Seed $receiver $ReceiverFixture
    Assert-Audit ((Db $receiver 'SELECT COUNT(*) FROM cells;') -ne $comparison.cells.count) 'El receptor comença amb un progrés diferent.'
    Open-Backups $receiver
    Button 'Import progress'
    $files = Read-Ui 'Recent|Downloads' 8
    Write-Host 'Selector de documents obert.'
    if (!($files | Where-Object { $_.Contains($download) })) {
        $drawer = (Get-AuditUi).SelectNodes('//*[@content-desc="Show roots"]') | Select-Object -First 1
        if ($drawer) { Invoke-AuditNode $drawer }
        Read-Ui 'Downloads' 7 | Out-Null
        Tap-AuditLabel 'Downloads'
    }
    Read-Ui ([regex]::Escape($download)) 12 | Out-Null
    Tap-AuditLabel $download
    $choice = Read-Ui "Enter the recovery key|$importErrors" 12
    if (-not ($choice -match 'Enter the recovery key')) {
        Save-AuditScreen (Join-Path $Output 'error-selector.png')
        throw (($choice | Where-Object { $_ -match $importErrors }) -join ' ')
    }
    Write-Host 'Fitxer lliurat per Android a la pantalla de la clau.'
    Wait-Transport
    $input = (Get-AuditUi).SelectNodes('//*[@class="android.widget.EditText"]') | Select-Object -First 1
    Invoke-AuditNode $input
    Invoke-AuditAdb shell input text $key.Replace('-','')
    $key = $null
    Start-Sleep -Milliseconds 650
    if ((Invoke-AuditAdb shell dumpsys input_method) -match '^\s*(mInputShown=true|mIsInputViewShown=true)\s*$') {
        Invoke-AuditAdb shell input keyevent 4
    }
    Button 'Continue'
    Write-Host 'Clau entrada. Comprovant la resposta de la validacio.'
    $preview = Read-Ui "Replace progress|$importErrors" 15
    if (-not ($preview -match 'Replace progress')) {
        Save-AuditScreen (Join-Path $Output 'error-validacion.png')
        throw (($preview | Where-Object { $_ -match $importErrors }) -join ' ')
    }
    Save-AuditScreen (Join-Path $Output 'resumen-validado.png')
    Button 'REPLACE PROGRESS'
    Read-Ui 'Progress imported' 15 | Out-Null
    Save-AuditScreen (Join-Path $Output 'restaurada.png')
    foreach ($table in $tables) {
        $count = Db $receiver "SELECT COUNT(*) FROM $table;"
        $same = $count -eq $comparison[$table].count -and (Signature $receiver $table) -eq $comparison[$table].hash
        Assert-Audit $same "Mateixos registres i valors de $table ($($comparison[$table].count) → $count)."
    }
    Assert-Audit ((Db $receiver 'SELECT paused FROM gps_runtime WHERE id=1;') -eq '1') 'GPS aturat després de la importació.'
    Assert-Audit ((Db $receiver 'PRAGMA quick_check;') -eq 'ok') 'Integritat SQLite confirmada.'
    [ordered]@{ encryptedBytes=$copyBytes; source=$(if ($TestCopy) {'reference-fixture'} else {'android-scheduled'});
        freshInstallation=[bool]$FreshTestApk;
        recoveryKeyRetained=[bool]($VerifyManualKey -and !$TestCopy);
        paused=$true; tables=$comparison } | ConvertTo-Json -Depth 3 |
        Set-Content -Encoding utf8 (Join-Path $Output 'result.json')
} finally {
    $key = $null
    Wait-Transport
    Invoke-AuditAdb shell am force-stop --user $receiver com.google.android.documentsui
    foreach ($id in $saved.Keys) {
        Invoke-AuditAdb shell am force-stop --user $id $AuditPackage
        $info = $saved[$id]
        $db = $info.db
        Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp ${remote}-${id}.db $db && chown $($info.owner) $db && chmod 600 $db && restorecon $db"
        Invoke-AuditAdb shell "rm -f ${remote}-${id}.db ${remote}-${id}-input.db"
    }
    if ($copy) { Invoke-AuditAdb shell "rm -f $copy" }
    if ($trackedSettings) {
        if ($savedSettings) { Invoke-AuditAdb shell "cp -p $remote-prefs.xml $sourceSettings && restorecon $sourceSettings" }
        else { Invoke-AuditAdb shell "rm -f $sourceSettings" }
    }
    Invoke-AuditAdb shell "rm -f $document $remote-prefs.xml $AuditUiPath"
    Invoke-AuditAdb shell am switch-user $prior | Out-Null
    if (!$rooted) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
}
