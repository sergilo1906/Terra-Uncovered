# Funcions compartides per provar l'aplicació en un emulador separat.
param([string]$AuditSerial = 'emulator-5556', [switch]$Standalone)

. (Join-Path $PSScriptRoot '../windows-env.ps1')
$AuditPackage = 'app.terrauncovered.mobile'
$AuditAvd = 'Terra_Uncovered_Audit_API_36'
$AuditUiPath = '/sdcard/terra-audit-ui.xml'

function Invoke-AuditAdb {
    & adb.exe -s $AuditSerial @args
    if ($LASTEXITCODE -ne 0) { throw "ADB ha fallat amb codi $LASTEXITCODE." }
}

function Assert-Audit($Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
    Write-Host "OK  $Message"
}

function Confirm-AuditDevice {
    $name = Invoke-AuditAdb emu avd name
    if ($AuditSerial -notmatch '^emulator-\d+$' -or $name -notcontains $AuditAvd) {
        throw "Cal l'emulador de proves $AuditAvd. No es canvia cap dada d'altres dispositius."
    }
}

function Start-AuditApp {
    if ($Standalone) {
        Invoke-AuditAdb shell am start -W -n "$AuditPackage/.MainActivity" | Out-Null
        return
    }
    Invoke-AuditAdb reverse tcp:8082 tcp:8082 | Out-Null
    Invoke-AuditAdb shell am start -W -a android.intent.action.VIEW -d 'exp+terra-uncovered://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8082' $AuditPackage | Out-Null
}

function Get-AuditUi {
    for ($attempt = 0; $attempt -lt 4; $attempt++) {
        try {
            $dump = Invoke-AuditAdb shell uiautomator dump $AuditUiPath
            if ($dump -match 'dumped to') {
                return [xml] ((Invoke-AuditAdb shell cat $AuditUiPath) -join '')
            }
        } catch {
            if ($attempt -eq 3) { throw }
        }
        Start-Sleep -Milliseconds 625
    }
    throw "No s'ha pogut llegir la pantalla."
}

function Get-AuditLabels {
    (Get-AuditUi).SelectNodes('//*[@text!="" or @content-desc!=""]') | ForEach-Object {
        '{0} {1}' -f $_.GetAttribute('text'), $_.GetAttribute('content-desc')
    }
}

function Wait-AuditLabel([string]$Pattern, [int]$Tries = 8) {
    for ($attempt = 0; $attempt -lt $Tries; $attempt++) {
        $labels = Get-AuditLabels
        if ($labels -match $Pattern) { return $labels }
        Start-Sleep -Milliseconds 500
    }
    throw "No s'ha trobat el text esperat: $Pattern"
}

function Open-AuditAtlas {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        $labels = Get-AuditLabels
        if ($labels -match 'Exploration map') { return }
        if ($labels -match 'This is the developer menu') { Tap-AuditLabel 'Continue' }
        elseif ($labels -match 'Toggle performance monitor') { Tap-AuditLabel 'Close' }
        elseif ($labels -match 'Open the map') { Tap-AuditLabel 'Open the map' }
        Start-Sleep -Milliseconds 500
    }
    throw "No s'ha pogut obrir l'atles."
}

function Invoke-AuditNode($Node) {
    if (-not $Node) { throw "No s'ha trobat el control." }
    $bounds = [regex]::Matches($Node.GetAttribute('bounds'), '\d+') | ForEach-Object { [int]$_.Value }
    Invoke-AuditAdb shell input tap ([int](($bounds[0] + $bounds[2]) / 2)) ([int](($bounds[1] + $bounds[3]) / 2))
}

function Tap-AuditLabel([string]$Label) {
    $node = (Get-AuditUi).SelectNodes('//*[@text!="" or @content-desc!=""]') | Where-Object {
        $_.GetAttribute('text') -eq $Label -or $_.GetAttribute('content-desc') -eq $Label
    } | Select-Object -First 1
    if (-not $node) { throw "El control no és visible: $Label" }
    Invoke-AuditNode $node
}

function Audit-Swipe([int]$X1, [int]$Y1, [int]$X2, [int]$Y2, [int]$Milliseconds = 330) {
    Invoke-AuditAdb shell input swipe $X1 $Y1 $X2 $Y2 $Milliseconds
}

function Audit-Gps([string]$Longitude, [string]$Latitude) {
    Invoke-AuditAdb emu geo fix $Longitude $Latitude | Out-Null
}

function Save-AuditScreen([string]$Path) {
    Invoke-AuditAdb shell screencap -p /sdcard/terra-audit.png
    $previous = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        Invoke-AuditAdb pull /sdcard/terra-audit.png $Path 2>$null | Out-Null
    } finally { $ErrorActionPreference = $previous }
}
