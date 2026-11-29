# ADAM: Ctrl + mouse wheel changes the terminals' text size while Herdr is the window in front, as it
# does in an ordinary terminal. Herdr has no wheel zoom of its own (its Ctrl +/-/0 zoom the whole app),
# so this is a small process kept running: a low-level mouse hook sees Ctrl + wheel over Herdr, takes
# the wheel away from it, and moves "font_size" in settings.json one step per notch (8 to 40), which
# Herdr applies live. The hook only counts notches; the file is written from a timer, off the hook.
# data\adam-zoom\enabled holds 1 or 0 (the "Ctrl + wheel resizes terminal text" setting; the mod writes
# it) and data\adam-zoom\alive is written about once a second so the mod knows this is up.
# One copy only (a mutex); a second launch exits.
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
public static class WheelHook {
  delegate IntPtr Proc(int code, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, Proc proc, IntPtr module, uint thread);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] static extern short GetKeyState(int key);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string name);
  static IntPtr hook;
  static Proc keep;
  static int pending;
  public static volatile bool Enabled = true;
  public static volatile int[] Pids = new int[0];
  static IntPtr Callback(int code, IntPtr wParam, IntPtr lParam) {
    if (code >= 0 && wParam.ToInt32() == 0x020A && Enabled && (GetKeyState(0x11) & 0x8000) != 0) {
      uint pid;
      GetWindowThreadProcessId(GetForegroundWindow(), out pid);
      foreach (int p in Pids) {
        if (p == (int)pid) {
          int delta = (short)(Marshal.ReadInt32(lParam, 8) >> 16);
          if (delta != 0) Interlocked.Add(ref pending, delta > 0 ? 1 : -1);
          return (IntPtr)1;
        }
      }
    }
    return CallNextHookEx(hook, code, wParam, lParam);
  }
  public static void Start() {
    keep = Callback;
    hook = SetWindowsHookEx(14, keep, GetModuleHandle(Process.GetCurrentProcess().MainModule.ModuleName), 0);
  }
  public static int Take() { return Interlocked.Exchange(ref pending, 0); }
}
'@

$dir = Join-Path $env:USERPROFILE '.config\herdr-app\data\adam-zoom'
$settingsFile = Join-Path $env:USERPROFILE '.config\herdr-app\settings.json'
New-Item -ItemType Directory -Force $dir | Out-Null
$mutex = New-Object Threading.Mutex($false, 'adam-wheel-zoom')
if (-not $mutex.WaitOne(0)) { exit }

function Step-FontSize([int]$steps) {
  try {
    $json = if (Test-Path $settingsFile) { Get-Content $settingsFile -Raw | ConvertFrom-Json } else { [pscustomobject]@{} }
    $now = if ($json.PSObject.Properties['font_size']) { [double]$json.font_size } else { 14 }
    $next = [Math]::Max(8, [Math]::Min(40, $now + $steps))
    if ($next -eq $now) { return }
    $json | Add-Member -NotePropertyName font_size -NotePropertyValue $next -Force
    [IO.File]::WriteAllText($settingsFile, ($json | ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding($false)))
  } catch {}
}

[WheelHook]::Start()
$app = New-Object Windows.Application
$app.ShutdownMode = 'OnExplicitShutdown'
$script:beat = 0
$script:slow = 0
$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(60)
$timer.Add_Tick({
  $steps = [WheelHook]::Take()
  if ($steps -ne 0) { Step-FontSize $steps }
  if ($script:slow -le 0) {
    $script:slow = 16
    [WheelHook]::Pids = [int[]]@(Get-Process herdr-app -ErrorAction SilentlyContinue | ForEach-Object { $_.Id })
    $flag = Join-Path $dir 'enabled'
    [WheelHook]::Enabled = -not ((Test-Path $flag) -and ((Get-Content $flag -Raw).Trim() -eq '0'))
    [IO.File]::WriteAllText((Join-Path $dir 'alive'), [string][DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
  }
  $script:slow--
})
$timer.Start()
$app.Run() | Out-Null
