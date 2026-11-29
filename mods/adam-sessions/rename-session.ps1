# ADAM Sessions: renames one Claude Code session, the way Claude Code itself does.
#   pwsh -File rename-session.ps1 -Program claude -Id <session id> -Folder <its folder> -Title <new name>
# Prints {"ok":true} or {"error":"..."}.
# Claude Code: /rename appends two lines to the session's transcript, a custom-title and an agent-name; so does this.
#   The file's modification time is put back, so the session keeps its place in the list.
# Cursor is renamed by rename-cursor.mjs (its name lives in the chat's sqlite store, which PowerShell can't open).
param([string]$Program = '', [string]$Id = '', [string]$Folder = '', [string]$Title = '')
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$slash = [string][char]92
function Done($o) { ($o | ConvertTo-Json -Compress); exit }
try {
  $Title = ($Title -replace '\s+', ' ').Trim()
  if (-not $Title) { Done @{ error = 'The name is empty.' } }
  if ($Id -notmatch '^[0-9A-Za-z-]+$') { Done @{ error = 'Not a session id.' } }
  $utf8 = New-Object Text.UTF8Encoding($false)

  if ($Program -eq 'claude') {
    $base = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
    $file = Join-Path $base ('projects' + $slash + ($Folder -replace '[^A-Za-z0-9]', '-') + $slash + $Id + '.jsonl')
    if (-not (Test-Path -LiteralPath $file)) { Done @{ error = 'The session file is gone.' } }
    $when = (Get-Item -LiteralPath $file).LastWriteTimeUtc
    $name = ConvertTo-Json -InputObject $Title -Compress
    $sid = ConvertTo-Json -InputObject $Id -Compress
    $text = '{"type":"custom-title","customTitle":' + $name + ',"sessionId":' + $sid + '}' + "`n" + '{"type":"agent-name","agentName":' + $name + ',"sessionId":' + $sid + '}' + "`n"
    $fs = [IO.File]::Open($file, 'Open', 'ReadWrite', 'ReadWrite')
    try {
      if ($fs.Length -gt 0) {
        [void]$fs.Seek(-1, 'End')
        if ($fs.ReadByte() -ne 10) { $text = "`n" + $text }
      }
      [void]$fs.Seek(0, 'End')
      $bytes = $utf8.GetBytes($text)
      $fs.Write($bytes, 0, $bytes.Length)
    } finally { $fs.Close() }
    (Get-Item -LiteralPath $file).LastWriteTimeUtc = $when
    Done @{ ok = $true }
  }

  Done @{ error = 'Unknown program.' }
} catch {
  Done @{ error = $_.Exception.Message }
}
