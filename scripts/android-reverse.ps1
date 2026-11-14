<#
  Keeps `adb reverse tcp:3333 tcp:3333` alive on every connected Android device or emulator.

  Why this exists: the app is built against http://localhost:3333 (release builds refuse plain http to
  anything else), so on Android "localhost" only reaches the API while an `adb reverse` rule is in
  place. That rule lives in the connection between adb and the device, and it disappears whenever the
  connection is re-established — an emulator rebooting, adb restarting, the PC waking from sleep.
  Symptom: the app says "Sem conexão com o servidor" while the API is fine.

  Leave this running in a terminal while you demo. It checks every few seconds and restores the rule
  where it is missing, on as many devices as are attached. Stop it with Ctrl+C.

    powershell -ExecutionPolicy Bypass -File scripts\android-reverse.ps1
    powershell -ExecutionPolicy Bypass -File scripts\android-reverse.ps1 -Port 3333 -IntervalSeconds 5

  Only the loopback port is forwarded. Nothing is exposed to the network: the rule maps the device's own
  localhost to the same port on this PC.
#>
param(
  [int]$Port = 3333,
  [int]$IntervalSeconds = 5
)

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$adb = Join-Path $sdk 'platform-tools\adb.exe'

if (-not (Test-Path $adb)) {
  Write-Error "adb.exe not found at $adb. Install the Android SDK platform-tools or set ANDROID_HOME."
  exit 1
}

Write-Host "Keeping 'adb reverse tcp:$Port tcp:$Port' alive (every $IntervalSeconds s). Ctrl+C to stop."

while ($true) {
  $devices = & $adb devices |
    Select-Object -Skip 1 |
    Where-Object { $_ -match '\sdevice$' } |
    ForEach-Object { ($_ -split '\s+')[0] }

  foreach ($device in $devices) {
    $rules = (& $adb -s $device reverse --list 2>$null) -join ' '

    if ($rules -notmatch "tcp:$Port") {
      & $adb -s $device reverse "tcp:$Port" "tcp:$Port" | Out-Null
      Write-Host ("{0}  {1}: reverse restored" -f (Get-Date -Format 'HH:mm:ss'), $device)
    }
  }

  Start-Sleep -Seconds $IntervalSeconds
}
