# ADAM: answers a press on a Windows notification (the adam-herdr: link in its `launch`). Brings Herdr forward
# and goes where the notification points: adam-herdr://go?space=..&tab=..&pane=.. (an agent), or
# adam-herdr://do?name=..&args=<json> (a Herdr command from a short list). Runs once and exits.
param([string]$Uri = '')
# What the last press was (to see that a press reached this script).
try { [IO.File]::WriteAllText((Join-Path (Join-Path $env:USERPROFILE '.config/herdr-app') 'data/adam-toast/last-click.txt'), ('{0} {1}' -f [DateTime]::Now.ToString('HH:mm:ss'), $Uri)) } catch {}
Add-Type -Namespace W -Name N -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid); [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId(); [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool attach); [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h); [DllImport("user32.dll")] public static extern void SwitchToThisWindow(IntPtr h, bool alt);'
Add-Type -AssemblyName System.Web

$p = Get-Process herdr-app -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($p) {
  # Restore only a minimized window (it comes back at its last size); never un-maximize one.
  if ([W.N]::IsIconic($p.MainWindowHandle)) { [W.N]::ShowWindow($p.MainWindowHandle, 9) | Out-Null }
  elseif (-not [W.N]::IsWindowVisible($p.MainWindowHandle)) { [W.N]::ShowWindow($p.MainWindowHandle, 5) | Out-Null }
  # Windows keeps a background process from taking focus. Three well-known ways around it, in turn: a tap of Alt,
  # sharing the front window's input queue, and SwitchToThisWindow (a press on a notification is a person asking).
  $h = $p.MainWindowHandle
  [W.N]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [W.N]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
  $front = [W.N]::GetForegroundWindow(); $frontPid = [uint32]0
  $frontThread = [W.N]::GetWindowThreadProcessId($front, [ref]$frontPid); $me = [W.N]::GetCurrentThreadId()
  if ($frontThread -ne 0 -and $frontThread -ne $me) { [W.N]::AttachThreadInput($me, $frontThread, $true) | Out-Null }
  [W.N]::BringWindowToTop($h) | Out-Null
  [W.N]::SetForegroundWindow($h) | Out-Null
  if ($frontThread -ne 0 -and $frontThread -ne $me) { [W.N]::AttachThreadInput($me, $frontThread, $false) | Out-Null }
  [W.N]::SwitchToThisWindow($h, $true)
}

# Any web page can open an adam-herdr: link, so this only ever moves focus: ids are plain tokens, and the
# commands a notification may ask for are a short list (nothing that types, closes or runs anything).
$allowed = @('space.select', 'tab.select', 'pane.focus', 'agent.focus', 'mod.open', 'layout.show', 'layout.select')
$token = '^[A-Za-z0-9_.:-]{1,80}$'
# Windows PowerShell 5.1 drops the double quotes of an argument it passes on, so they are escaped for herdr-app.
function Invoke-Herdr([string]$name, [string]$json) { & herdr-app do $name ($json -replace '"', '\"') | Out-Null }
try { $u = [Uri]$Uri } catch { exit }
$q = [Web.HttpUtility]::ParseQueryString($u.Query)
if ($u.Host -eq 'go') {
  foreach ($step in @(@('space.select', 'space'), @('tab.select', 'tab'), @('pane.focus', 'pane'))) {
    $id = [string]$q[$step[1]]
    if ($id -and $id -match $token) { Invoke-Herdr $step[0] ('{"' + $(if ($step[1] -eq 'pane') { 'pane' } else { 'id' }) + '":"' + $id + '"}') }
  }
}
elseif ($u.Host -eq 'do') {
  $name = [string]$q['name']
  if ($allowed -contains $name) {
    $json = '{}'
    if ($q['args']) { try { $json = ([string]$q['args'] | ConvertFrom-Json | ConvertTo-Json -Compress -Depth 6) } catch { $json = '{}' } }
    Invoke-Herdr $name $json
  }
}
