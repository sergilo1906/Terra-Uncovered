# Mesura els mateixos gestos sobre les quatre mostres en un usuari Android de laboratori.
param(
    [Parameter(Mandatory)][string]$DatasetDirectory,
    [Parameter(Mandatory)][string]$Report,
    [string]$Serial = 'emulator-5558',
    [int[]]$Counts = @(1000, 10000, 100000, 1000000)
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-ui.ps1') $Serial -Standalone
$AuditUiPath = '/data/local/tmp/terra-optimization-ui.xml'
$lab = Invoke-AuditAdb shell pm list users | Select-String 'UserInfo\{(\d+):TerraOptimizationQA:'
if ($Serial -notmatch '^emulator-\d+$' -or (Invoke-AuditAdb emu avd name) -notcontains 'Terra_Uncovered_Visual_20261127' -or !$lab) {
    throw "Cal crear TerraOptimizationQA a l'AVD de laboratori per importar les mostres."
}
$labId = [int]$lab.Matches[0].Groups[1].Value
if ($labId -le 0) { throw "L'usuari de proves ha de ser secundari." }
$previous = [int]((Invoke-AuditAdb shell am get-current-user) -join '')
$wifi = (Invoke-AuditAdb shell settings get global wifi_on) -join ''
$data = (Invoke-AuditAdb shell settings get global mobile_data) -join ''
$airplane = (Invoke-AuditAdb shell settings get global airplane_mode_on) -join ''
$deviceDir = "/data/user/$labId/$AuditPackage"
$entries = @()

function Number-From([string]$Text, [string]$Pattern) {
    $match = [regex]::Match($Text, $Pattern)
    if ($match.Success) { return [int]$match.Groups[1].Value }
    return $null
}

try {
    if (((Invoke-AuditAdb shell id -u) -join '') -ne '0') { throw "Cal ADB root a l'AVD de proves." }
    Invoke-AuditAdb shell cmd package install-existing --user $labId $AuditPackage | Out-Null
    Invoke-AuditAdb shell settings --user $labId put secure user_setup_complete 1
    if ($previous -ne $labId) {
        Invoke-AuditAdb shell am switch-user $labId | Out-Null
        Start-Sleep -Seconds 3
    }
    Invoke-AuditAdb shell wm dismiss-keyguard
    # Android crea el directori xifrat quan l'aplicació s'obre per primera vegada en aquest usuari.
    Invoke-AuditAdb shell am start --user $labId -W -n "$AuditPackage/.MainActivity" | Out-Null
    Start-Sleep -Seconds 3
    Invoke-AuditAdb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-AuditAdb shell svc wifi disable
    Invoke-AuditAdb shell svc data disable
    foreach ($count in $Counts) {
        if (([int]((Invoke-AuditAdb shell am get-current-user) -join '')) -ne $labId) { throw 'Usuari de proves inactiu.' }
        $file = Join-Path $DatasetDirectory "fog-$count.sqlite"
        if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Falta $file" }
        Invoke-AuditAdb shell am force-stop --user $labId $AuditPackage | Out-Null
        $mode = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            Invoke-AuditAdb push $file /data/local/tmp/terra-optimization.sqlite 2>$null | Out-Null
        } finally { $ErrorActionPreference = $mode }
        $uid = ((Invoke-AuditAdb shell stat -c '%u' $deviceDir) -join '')
        if ($uid -notmatch '^\d+$') { throw 'No es pot identificar el propietari de la base.' }
        Invoke-AuditAdb shell mkdir -p "$deviceDir/files/SQLite"
        # Només es canvia la base sintètica de l'usuari de laboratori verificat.
        Invoke-AuditAdb shell rm -f "$deviceDir/files/SQLite/terra-uncovered.db-wal" "$deviceDir/files/SQLite/terra-uncovered.db-shm"
        Invoke-AuditAdb shell cp /data/local/tmp/terra-optimization.sqlite "$deviceDir/files/SQLite/terra-uncovered.db"
        Invoke-AuditAdb shell "sqlite3 $deviceDir/files/SQLite/terra-uncovered.db 'INSERT OR REPLACE INTO preferences VALUES(char(119,101,108,99,111,109,101,100),char(116,114,117,101)),(char(108,97,110,103,117,97,103,101),char(101,110)),(char(97,116,108,97,115,86,105,101,119,112,111,114,116), json_array(-15.43675,28.12611,12,0));'"
        Invoke-AuditAdb shell chown -R "${uid}:${uid}" "$deviceDir/files"
        try {
            $ErrorActionPreference = 'Continue'
            Invoke-AuditAdb shell restorecon -R "$deviceDir/files" 2>$null | Out-Null
        } finally { $ErrorActionPreference = $mode }
        $timer = [Diagnostics.Stopwatch]::StartNew()
        Invoke-AuditAdb shell am start --user $labId -W -n "$AuditPackage/.MainActivity" | Out-Null
        Wait-AuditLabel 'Exploration map|Mapa de exploraci' 14 | Out-Null
        $loadMs = $timer.ElapsedMilliseconds
        Start-Sleep -Seconds 2
        Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage reset | Out-Null
        for ($i = 0; $i -lt 4; $i++) {
            Audit-Swipe 342 1070 660 1120 350
            Audit-Swipe 660 1120 342 1070 350
        }
        Start-Sleep -Milliseconds 850
        $frames = (Invoke-AuditAdb shell dumpsys gfxinfo $AuditPackage) -join ' '
        $process = Invoke-AuditAdb shell ps -A -o 'USER,PID,NAME' |
            Select-String "^\s*u${labId}_a\d+\s+(\d+)\s+$([regex]::Escape($AuditPackage))\s*$" | Select-Object -First 1
        $mem = if ($process) {
            $appPid = $process.Matches[0].Groups[1].Value
            (Invoke-AuditAdb shell cat "/proc/$appPid/smaps_rollup") -join ' '
        } else { '' }
        $entries += [pscustomobject]@{ cells = $count; loadMs = $loadMs;
            pssKiB = (Number-From $mem '\bPss:\s+(\d+)');
            frames = (Number-From $frames 'Total frames rendered:\s+(\d+)');
            slowFrames = (Number-From $frames 'Janky frames:\s+(\d+)');
            frameP95Ms = (Number-From $frames '95th percentile:\s+(\d+)') }
        $entries | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $Report -Encoding UTF8
        Write-Output $entries[-1]
    }
} finally {
    Invoke-AuditAdb shell am force-stop --user $labId $AuditPackage | Out-Null
    if ($previous -ne $labId) { Invoke-AuditAdb shell am switch-user $previous | Out-Null }
    if ($airplane -ne '1') { Invoke-AuditAdb shell cmd connectivity airplane-mode disable | Out-Null }
    if ($wifi -eq '1') { Invoke-AuditAdb shell svc wifi enable }
    if ($data -eq '1') { Invoke-AuditAdb shell svc data enable }
}
