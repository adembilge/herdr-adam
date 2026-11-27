# Keeps a Herdr desktop terminal's agent status aligned with Cursor's own
# window title. Cursor sets that title to Ready while it waits for input and
# to Working while a turn is running. Always exits 0.
param(
    [Parameter(Position = 0)]
    [string]$State,
    [switch]$Start,
    [switch]$Watch
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

if ([string]::IsNullOrWhiteSpace($env:HC_TERMINAL_ID)) { exit 0 }

$script:Hc = Join-Path $env:LOCALAPPDATA 'Programs\herdr-core\hc.exe'

function Get-WantedState([string]$Title) {
    if ($Title -match 'Waiting for confirmation') { return 'blocked' }
    if ($Title -match 'Waiting for you') { return 'idle' }
    if ($Title -match 'Ready') { return 'idle' }
    if ($Title -match 'Working|Planning|Running shell|Summarizing|Queued|Reconnecting|Moving to cloud|Loading conversation|Reviewing') { return 'working' }
    return $null
}

# Herdr notifies on blocked and done, the same states Claude reports. A turn that
# finishes lands on Ready, so working -> Ready is done and stays done until the
# next real state. Herdr turns done into idle once the person looks.
function Resolve-ReportState([string]$Want, [string]$Previous) {
    if ($Want -eq 'idle' -and $Previous -eq 'working') { return 'done' }
    if ($Want -eq 'idle' -and $Previous -eq 'done') { return '' }
    return $Want
}

function Send-HerdrState([string]$TargetState, [uint32[]]$Pids) {
    $allowed = @('idle', 'working', 'done', 'blocked', 'error', 'clear')
    if ($allowed -notcontains $TargetState) { return }
    $tail = [Text.Encoding]::ASCII.GetBytes("]7501;state=${TargetState}:app=cursor-agent")
    $bytes = New-Object byte[] (1 + $tail.Length + 2)
    $bytes[0] = 27
    [Buffer]::BlockCopy($tail, 0, $bytes, 1, $tail.Length)
    $bytes[$bytes.Length - 2] = 27
    $bytes[$bytes.Length - 1] = 92
    $csharp = @'
using System;
using System.Runtime.InteropServices;
public static class HerdrStatusOsc2 {
    const uint GENERIC_READ = 0x80000000;
    const uint GENERIC_WRITE = 0x40000000;
    const uint FILE_SHARE_RW = 3;
    const uint OPEN_EXISTING = 3;
    const uint ENABLE_VIRTUAL_TERMINAL_PROCESSING = 4;
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool FreeConsole();
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool AttachConsole(uint dwProcessId);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr CreateFile(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool GetConsoleMode(IntPtr handle, out uint mode);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetConsoleMode(IntPtr handle, uint mode);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool WriteFile(IntPtr handle, byte[] buffer, uint count, out uint written, IntPtr overlapped);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool CloseHandle(IntPtr handle);
    static bool WriteTo(uint pid, byte[] payload) {
        if (pid == 0) return false;
        FreeConsole();
        if (!AttachConsole(pid)) return false;
        IntPtr con = IntPtr.Zero;
        try {
            con = CreateFile("CONOUT$", GENERIC_READ | GENERIC_WRITE, FILE_SHARE_RW, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero);
            if (con == IntPtr.Zero || con == new IntPtr(-1)) return false;
            uint mode;
            if (GetConsoleMode(con, out mode)) SetConsoleMode(con, mode | ENABLE_VIRTUAL_TERMINAL_PROCESSING);
            uint written;
            return WriteFile(con, payload, (uint)payload.Length, out written, IntPtr.Zero) && written == (uint)payload.Length;
        } finally {
            if (con != IntPtr.Zero && con != new IntPtr(-1)) CloseHandle(con);
            FreeConsole();
        }
    }
    public static void Emit(byte[] payload, uint[] pids) {
        if (pids == null) return;
        foreach (uint pid in pids) WriteTo(pid, payload);
    }
}
'@
    if (-not ('HerdrStatusOsc2' -as [type])) {
        Add-Type -TypeDefinition $csharp -Language CSharp | Out-Null
    }
    [HerdrStatusOsc2]::Emit($bytes, $Pids)
}

function Get-TerminalSnapshot {
    if (-not (Test-Path $script:Hc)) { return $null }
    $raw = & $script:Hc get $env:HC_TERMINAL_ID --json 2>$null | Out-String
    if (-not $raw) { return $null }
    return $raw | ConvertFrom-Json
}

if ($Start) {
    $id = $env:HC_TERMINAL_ID
    $lock = Join-Path $env:TEMP "herdr-cursor-status-$id.pid"
    if (Test-Path $lock) {
        $oldId = 0
        [void][int]::TryParse((Get-Content -LiteralPath $lock -ErrorAction SilentlyContinue | Select-Object -First 1), [ref]$oldId)
        if ($oldId -and (Get-Process -Id $oldId -ErrorAction SilentlyContinue)) { exit 0 }
    }
    Start-Process -FilePath powershell.exe -WindowStyle Hidden -ArgumentList @(
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-File', $PSCommandPath, '-Watch'
    ) | Out-Null
    exit 0
}

if ($Watch) {
    $lock = Join-Path $env:TEMP "herdr-cursor-status-$($env:HC_TERMINAL_ID).pid"
    Set-Content -LiteralPath $lock -Value $PID
    $previous = ''
    $sawAgent = $false
    $misses = 0
    while ($true) {
        try {
            $terminal = Get-TerminalSnapshot
            if (-not $terminal -or $terminal.state -eq 'finished') {
                if ($sawAgent) {
                    $pids = @()
                    if ($terminal.pid) { $pids += [uint32]$terminal.pid }
                    if ($pids.Count -gt 0) { Send-HerdrState 'clear' ([uint32[]]$pids) }
                }
                break
            }
            $misses = 0
            $pids = New-Object System.Collections.Generic.List[uint32]
            if ($terminal.pid) { $pids.Add([uint32]$terminal.pid) }
            if ($terminal.foreground.pid) { $pids.Add([uint32]$terminal.foreground.pid) }
            $raw = Get-WantedState ([string]$terminal.title)
            if ($raw) { $sawAgent = $true }
            $want = Resolve-ReportState $raw $previous
            if (-not $raw -and $sawAgent) { $want = 'clear' }
            if ($want -and $want -ne $previous -and $pids.Count -gt 0) {
                Send-HerdrState $want ($pids.ToArray())
                $previous = $want
            }
        } catch {
            $misses++
            if ($misses -ge 8) { break }
        }
        Start-Sleep -Milliseconds 400
    }
    Remove-Item -LiteralPath $lock -ErrorAction SilentlyContinue
    exit 0
}

if ($State) {
    try {
        $terminal = Get-TerminalSnapshot
        $pids = New-Object System.Collections.Generic.List[uint32]
        if ($terminal.pid) { $pids.Add([uint32]$terminal.pid) }
        if ($terminal.foreground.pid) { $pids.Add([uint32]$terminal.foreground.pid) }
        if ($pids.Count -gt 0) { Send-HerdrState $State ($pids.ToArray()) }
    } catch {}
}

exit 0
