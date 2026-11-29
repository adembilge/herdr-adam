# ADAM: the last thing a Claude Code agent said, for "Add last reply to Notes".
#   pwsh -File last-reply.ps1 <pid of the agent's process, or empty> <its folder>
# Prints {"text":"..."} (or {"text":""} when there is none). Read-only; touches nothing.
param([string]$AgentPid = '', [string]$Cwd = '')
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$base = Join-Path $HOME '.claude'
function Norm($p) { ([string]$p -replace '\', '/').TrimEnd('/').ToLower() }
$found = $null
foreach ($f in Get-ChildItem (Join-Path $base 'sessions') -Filter *.json) {
  $s = $null
  try { $s = Get-Content $f.FullName -Raw | ConvertFrom-Json } catch { continue }
  if (-not $s.pid -or -not (Get-Process -Id $s.pid)) { continue }
  if ($AgentPid -and [string]$s.pid -eq $AgentPid) { $found = $s; break }
  if (-not $found -and $Cwd -and (Norm $s.cwd) -eq (Norm $Cwd)) { $found = $s }
}
$text = ''
if ($found) {
  $tf = Join-Path $base ("projects\" + ($found.cwd -replace '[^A-Za-z0-9]', '-') + "\" + $found.sessionId + ".jsonl")
  if (Test-Path $tf) {
    $fs = [IO.File]::Open($tf, 'Open', 'Read', 'ReadWrite')
    $n = [Math]::Min(4000000, $fs.Length)
    [void]$fs.Seek(-$n, 'End')
    $b = New-Object byte[] $n
    [void]$fs.Read($b, 0, $n)
    $fs.Close()
    $lines = [Text.Encoding]::UTF8.GetString($b) -split "`n"
    for ($i = $lines.Length - 1; $i -ge 0; $i--) {
      $l = $lines[$i].Trim()
      if (-not $l.StartsWith('{') -or -not $l.Contains('"type":"assistant"') -or -not $l.Contains('"type":"text"')) { continue }
      $e = $null
      try { $e = $l | ConvertFrom-Json } catch { continue }
      if ($e.isSidechain) { continue }
      $parts = @($e.message.content) | Where-Object { $_.type -eq 'text' -and $_.text } | ForEach-Object { $_.text }
      if ($parts) { $text = ($parts -join "`n`n").Trim(); break }
    }
  }
}
if ($text.Length -gt 20000) { $text = $text.Substring(0, 20000) }
@{ text = $text } | ConvertTo-Json -Compress
