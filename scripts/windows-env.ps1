# Carrega les eines d'Android, Java i Node.js que calen per treballar des de Windows.
$terraTools = Join-Path $env:LOCALAPPDATA 'TerraUncoveredToolchain'
if (Test-Path -LiteralPath $terraTools -PathType Container) {
    $terraNode = Get-ChildItem -LiteralPath $terraTools -Directory -Filter 'node-v*-win-x64' |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $terraJava = Get-ChildItem -LiteralPath $terraTools -Directory -Filter 'zulu*win_x64' |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($terraNode -and -not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
        $env:Path = "$($terraNode.FullName);$env:Path"
    }
    if ($terraJava -and !$env:JAVA_HOME) { $env:JAVA_HOME = $terraJava.FullName }
    if (!$env:ANDROID_HOME -and (Test-Path (Join-Path $terraTools 'android-sdk'))) {
        $env:ANDROID_HOME = Join-Path $terraTools 'android-sdk'
        if (Test-Path (Join-Path $terraTools 'avd')) { $env:ANDROID_AVD_HOME = Join-Path $terraTools 'avd' }
    }
}
if (!$env:ANDROID_HOME -and (Test-Path (Join-Path $env:LOCALAPPDATA 'Android/Sdk'))) {
    $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android/Sdk'
}
$terraPaths = @()
if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) {
    $terraPaths += Join-Path $terraTools 'mingit/cmd'
}
if ($env:JAVA_HOME) { $terraPaths += Join-Path $env:JAVA_HOME 'bin' }
if ($env:ANDROID_HOME) {
    $terraPaths += Join-Path $env:ANDROID_HOME 'platform-tools'
    $terraPaths += Join-Path $env:ANDROID_HOME 'emulator'
}
foreach ($terraPath in $terraPaths) {
    if ((Test-Path -LiteralPath $terraPath) -and ($env:Path -split ';' -notcontains $terraPath)) {
        $env:Path = "$terraPath;$env:Path"
    }
}
