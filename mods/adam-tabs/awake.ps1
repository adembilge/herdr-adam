# ADAM keep-awake: holds Windows awake (no idle sleep, screen stays on) for as long as this runs.
# Ends when the stop file appears, when Herdr is gone, or after -Seconds (the mod starts a new one).
param([string]$Dir, [int]$Seconds = 540)
New-Item -ItemType Directory -Force $Dir | Out-Null
$stop = Join-Path $Dir 'stop'
Remove-Item $stop -ErrorAction SilentlyContinue
Add-Type -Namespace A -Name P -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
# ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED
[A.P]::SetThreadExecutionState([uint32]2147483651) | Out-Null
$end = (Get-Date).AddSeconds($Seconds)
while ((Get-Date) -lt $end -and -not (Test-Path $stop)) {
  Start-Sleep -Seconds 1
  if (-not (Get-Process herdr-app -ErrorAction SilentlyContinue)) { break }
}
[A.P]::SetThreadExecutionState([uint32]2147483648) | Out-Null
