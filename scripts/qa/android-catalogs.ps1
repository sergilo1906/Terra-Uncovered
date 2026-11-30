# Prova el consentiment i el paquet públic dins el perfil amb dades sintètiques.
param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Fixture,
    [Parameter(Mandatory)][string]$Output,
    [string]$Serial = 'emulator-5558',
    [ValidateSet('TerraPhase16QA','TerraInterfaceQA')][string]$Profile = 'TerraPhase16QA',
    [switch]$CleanEmulator
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') -AuditSerial $Serial -Standalone
$AuditAvd = if ($CleanEmulator) { 'TerraPhase18CleanQA' } else { 'Terra_Uncovered_Visual_20261127' }
$AuditUiPath = '/data/local/tmp/terra-catalogs-ui.xml'
Confirm-AuditDevice
if ($CleanEmulator) { $user = 0 }
else {
    $lab = Invoke-AuditAdb shell pm list users | Select-String "UserInfo\{(\d+):${Profile}:"
    if (!$lab) { throw 'Cal un perfil secundari de proves.' }
    $user = [int]$lab.Matches[0].Groups[1].Value
    Assert-Audit ($user -gt 0) 'Les dades de prova han de quedar al perfil secundari.'
}
$prior = (Invoke-AuditAdb shell am get-current-user) -join ''
$rooted = ((Invoke-AuditAdb shell id -u) -join '') -eq '0'
$homeDir = "/data/user/$user/$AuditPackage"
$db = "$homeDir/files/SQLite/terra-uncovered.db"
$catalog = "$homeDir/files/terra-geography"
$backup = "/data/local/tmp/terra-catalog-qa-previous-$user.db"
$fixturePath = "/data/local/tmp/terra-catalog-qa-input-$user.db"
$report = [ordered]@{}
$replaced = $false
$noPriorPackages = $false
New-Item -ItemType Directory -Force -Path $Output | Out-Null

function Read-Db([string]$Sql) { (Invoke-AuditAdb shell "sqlite3 -cmd '.timeout 3000' $db '$Sql'") -join '' }
function Old-Progress {
    $counts = foreach ($table in @('cells', 'territory_strokes', 'trips')) { Read-Db "SELECT count(*) FROM $table;" }
    return (@($counts) + @(Read-Db 'SELECT area,meters FROM statistics WHERE id=1;')) -join ','
}
function Packages {
    (Invoke-AuditAdb shell "if [ -d $catalog ]; then find $catalog -name '*USA-*.db'; fi")
}
function Open-Map {
    Invoke-AuditAdb shell am start --user $user -W -n "$AuditPackage/.MainActivity" | Out-Null
    Wait-AuditLabel 'Exploration map' 12 | Out-Null
}

try {
    if (!$rooted) { Invoke-AuditAdb root | Out-Null; Invoke-AuditAdb wait-for-device }
    Invoke-AuditAdb shell am start-user -w $user | Out-Null
    Invoke-AuditAdb shell am switch-user $user | Out-Null
    Start-Sleep -Seconds 4
    Invoke-AuditAdb shell input keyevent 224
    Invoke-AuditAdb shell wm dismiss-keyguard
    Assert-Audit (!(Packages)) 'El test requereix un perfil que encara no tingui els paquets dels EUA.'
    $noPriorPackages = $true
    Invoke-AuditAdb install -r --user $user (Resolve-Path -LiteralPath $Apk).Path | Out-Null
    $dbExists = Invoke-AuditAdb shell "if [ -f $db ]; then echo yes; fi"
    if (!$dbExists) {
        Invoke-AuditAdb shell am start --user $user -W -n "$AuditPackage/.MainActivity" | Out-Null
        Wait-AuditLabel 'Skip introduction|Open the map|Exploration map' 15 | Out-Null
    }
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    $owner = (Invoke-AuditAdb shell "stat -c '%u:%g' $homeDir") -join ''
    Assert-Audit ($owner -match '^\d+:\d+$') 'El directori pertany a la còpia de proves.'
    Invoke-AuditAdb shell "sqlite3 $db '.backup $backup'"
    Invoke-AuditAdb push (Resolve-Path -LiteralPath $Fixture).Path $fixturePath | Out-Null
    Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp $fixturePath $db && chown $owner $db && chmod 600 $db && restorecon $db"
    $replaced = $true
    $report.before = Old-Progress
    $report.geographyBefore = Read-Db 'SELECT COUNT(*) FROM geography_visits;'
    $report.visitsBefore = Read-Db 'SELECT COUNT(*) FROM poi_visits;'
    Open-Map
    Start-Sleep -Seconds 4
    Assert-Audit (!(Packages)) 'Sense autorització es mantenen pendents.'
    $report.pendingBefore = Read-Db 'SELECT (SELECT count(*) FROM geography_pending) + (SELECT count(*) FROM poi_evidence);'
    Assert-Audit ([int]$report.pendingBefore -gt 0) 'La mostra té observacions pendents.'
    Save-AuditScreen (Join-Path $Output '01-pending.png')
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    # Activem la mateixa preferència que escriu el selector des d'Ajustos.
    "INSERT OR REPLACE INTO preferences VALUES ('catalogDownloadPolicy', 'wifi');" | & adb -s $Serial shell "sqlite3 $db"
    if ($LASTEXITCODE -ne 0) { throw "No s’ha pogut activar la preferència de prova." }
    Open-Map
    $deadline = (Get-Date).AddSeconds(70)
    do {
        $files = @(Packages)
        $count = Read-Db 'SELECT (SELECT count(*) FROM geography_pending) + (SELECT count(*) FROM poi_evidence);'
        if ($files.Count -eq 2 -and $count -eq '0') { break }
        Start-Sleep -Seconds 3
    } while ((Get-Date) -lt $deadline)
    Assert-Audit ($files.Count -eq 2 -and $count -eq '0') "La descàrrega autoritzada i la revisió s’han completat."
    $report.sha256 = foreach ($file in $files) { Invoke-AuditAdb shell "sha256sum $file" }
    foreach ($kind in @('geography','landmarks')) {
        $manifest = Get-Content -Raw -Encoding utf8 (Join-Path $PSScriptRoot "../../assets/$kind/manifest.json") | ConvertFrom-Json
        Assert-Audit ([bool]($report.sha256 -match $manifest.packs.USA.sha256)) "Hash de $kind verificat."
    }
    $report.after = Old-Progress
    $report.geographyAfter = Read-Db 'SELECT COUNT(*) FROM geography_visits;'
    $report.visitsAfter = Read-Db 'SELECT COUNT(*) FROM poi_visits;'
    Assert-Audit ($report.before -eq $report.after) 'Es conserva el progrés físic després de classificar-lo.'
    Save-AuditScreen (Join-Path $Output '02-installed.png')
    $report | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Output android-catalogs.json)
} finally {
    Invoke-AuditAdb shell am force-stop --user $user $AuditPackage
    if ($replaced) {
        Invoke-AuditAdb shell "rm -f ${db}-wal ${db}-shm && cp $backup $db && chown $owner $db && chmod 600 $db && restorecon $db"
    }
    if ($noPriorPackages) {
        foreach ($file in @(Packages)) {
            if ($file -match "^$([regex]::Escape($catalog))/(?:places-)?USA-\d+-[a-f0-9]{16}\.db$") { Invoke-AuditAdb shell "rm -f $file" }
        }
    }
    Invoke-AuditAdb shell "rm -f $backup $fixturePath $AuditUiPath"
    Invoke-AuditAdb shell am switch-user $prior | Out-Null
    if (!$rooted) { Invoke-AuditAdb unroot | Out-Null; Invoke-AuditAdb wait-for-device }
}
