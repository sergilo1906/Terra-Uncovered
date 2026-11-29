# Prova el passaport sobre una instal·lació Android de laboratori i guarda les captures.
param([string]$Serial = 'emulator-5558', [string]$Apk = 'android/app/build/outputs/apk/release/app-release.apk',
    [string]$Captures = "$env:LOCALAPPDATA/TerraUncoveredToolchain/passport/captures")

. (Join-Path $PSScriptRoot 'android-ui.ps1') $Serial -Standalone
$ErrorActionPreference = 'Stop'
if ($Serial -notmatch '^emulator-\d+$' -or (Invoke-AuditAdb emu avd name) -notcontains 'Terra_Uncovered_Visual_20261127') {
    throw "Cal l'emulador separat de proves Terra_Uncovered_Visual_20261127."
}
New-Item -ItemType Directory -Force -Path $Captures | Out-Null

function Touch-Label([string]$Pattern, [int]$Attempts = 1) {
    for ($index = 0; $index -lt $Attempts; $index++) {
        $node = (Get-AuditUi).SelectNodes('//*[@clickable="true" and (@text!="" or @content-desc!="")]') |
            Where-Object { $_.GetAttribute('content-desc') -match $Pattern -or $_.GetAttribute('text') -match $Pattern } |
            Select-Object -First 1
        if ($node) { Invoke-AuditNode $node; return }
        if ($index + 1 -lt $Attempts) { Start-Sleep -Seconds 1 }
    }
    throw "No s'ha trobat el control $Pattern"
}

function Open-ExpeditionPanel {
    if ((Get-AuditLabels) -match '^\s*Ampliar panel de expedici') { Touch-Label '^Ampliar panel de expedici' }
    Wait-AuditLabel 'Precisi.n GPS' | Out-Null
}

Invoke-AuditAdb install -r $Apk
Start-AuditApp
Wait-AuditLabel 'Terra Uncovered' 18 | Out-Null
Assert-Audit ((Get-AuditLabels) -match '654,27|654,28') 'La nova compilació manté la superfície anterior'
Open-ExpeditionPanel
Touch-Label '^Pasaporte del mundo$'
Wait-AuditLabel 'Pa.ses' | Out-Null
Save-AuditScreen (Join-Path $Captures '01-pasaporte.png')
Touch-Label '^Espa.a'
Wait-AuditLabel 'Primer descubrimiento' | Out-Null
Wait-AuditLabel 'Historial de visitas' | Out-Null
Wait-AuditLabel 'l.mites y el porcentaje' 16 | Out-Null
Save-AuditScreen (Join-Path $Captures '02-sello.png')
Touch-Label '^Volver$'
Touch-Label '^Regiones'
Wait-AuditLabel 'Regiones' | Out-Null
Save-AuditScreen (Join-Path $Captures '03-regiones.png')
Touch-Label '^Volver$'
Touch-Label '^Mapa hist.rico$'
Wait-AuditLabel 'Mapa hist.rico' | Out-Null
Touch-Label '^Mapa hist.rico$'
Touch-Label '^A.o$'
Touch-Label '^Per.odo anterior$'
Wait-AuditLabel '2025' | Out-Null
Save-AuditScreen (Join-Path $Captures '04-mapa-historico.png')
Touch-Label '^Todo el historial$'
Start-Sleep -Seconds 3
Save-AuditScreen (Join-Path $Captures '04-mapa-historico-actual.png')
Invoke-AuditAdb shell input keyevent 4
Wait-AuditLabel '654,27|654,28' | Out-Null
Open-ExpeditionPanel
Touch-Label '^Compartir imagen del mapa$'
Wait-AuditLabel 'Solo pa.ses visitados' | Out-Null
Touch-Label '^Solo pa.ses visitados$'
Wait-AuditLabel 'image/png|atlas.png|Bluetooth|Nearby Share|Quick Share|Compartir con' 12 | Out-Null
Save-AuditScreen (Join-Path $Captures '05-compartir-mapa.png')
Invoke-AuditAdb shell input keyevent 4
Touch-Label '^Logros$'
Wait-AuditLabel '/ 52' | Out-Null
Save-AuditScreen (Join-Path $Captures '06-logros.png')
Touch-Label '^Diario$'
Wait-AuditLabel 'Filtrar expediciones' | Out-Null
Touch-Label '^Filtrar expediciones$'
Touch-Label '^Todos los pa.ses$'
Touch-Label '^Espa.a$'
Wait-AuditLabel 'viaje de exploraci' | Out-Null
Save-AuditScreen (Join-Path $Captures '07-diario-filtro.png')
