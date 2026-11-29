# ADAM Sessions: the earlier Claude Code and Cursor sessions of one folder, newest first, as one JSON array.
#   pwsh -File list-sessions.ps1 -Folder <folder> -Limit <per program>
# Each item: { program: "claude" | "cursor", id, title, updated (ms), branch }.
# Claude Code: ~/.claude/projects/<folder, every non-letter/digit turned into "-">/<id>.jsonl; the title is the
# last custom title, else the AI title, else the last prompt (found in the file's end, else its start).
# Cursor: ~/.cursor/chats/<project>/<id>/meta.json whose cwd is the folder, with its title.
# Read-only; touches nothing.
param([string]$Folder = '', [int]$Limit = 20)
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
if (-not $Folder) { '[]'; exit }
$slash = [string][char]92
function Norm($p) { ([string]$p).Replace($slash, '/').TrimEnd('/').ToLowerInvariant() }
function Unesc($s) { try { ('"' + $s + '"') | ConvertFrom-Json } catch { $s } }
function Last($text, $name) {
  $m = [regex]::Matches($text, '"' + $name + '":"((?:[^"\\]|\\.)*)"')
  if ($m.Count) { Unesc $m[$m.Count - 1].Groups[1].Value } else { $null }
}
function Slice($path, $bytes, $fromEnd) {
  $fs = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
  try {
    $n = [int][Math]::Min($bytes, $fs.Length)
    if ($fromEnd) { [void]$fs.Seek(-$n, 'End') }
    $b = New-Object byte[] $n
    [void]$fs.Read($b, 0, $n)
    [Text.Encoding]::UTF8.GetString($b)
  } finally { $fs.Close() }
}
$out = @()

# Claude Code
$base = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$dir = Join-Path $base ('projects' + $slash + ($Folder -replace '[^A-Za-z0-9]', '-'))
if (Test-Path $dir) {
  foreach ($f in (Get-ChildItem $dir -Filter *.jsonl -File | Sort-Object LastWriteTime -Descending | Select-Object -First $Limit)) {
    $tail = Slice $f.FullName 1000000 $true
    $title = Last $tail 'customTitle'
    if (-not $title) { $title = Last $tail 'aiTitle' }
    if (-not $title -and $f.Length -gt 1000000) {
      $head = Slice $f.FullName 150000 $false
      $title = Last $head 'customTitle'
      if (-not $title) { $title = Last $head 'aiTitle' }
    }
    if (-not $title) { $title = Last $tail 'lastPrompt' }
    if (-not $title) { continue } # no conversation in it
    $title = ($title -replace '\s+', ' ').Trim()
    if ($title.Length -gt 120) { $title = $title.Substring(0, 120) }
    $branch = Last $tail 'gitBranch'
    if ($branch -eq 'HEAD') { $branch = $null }
    $out += [pscustomobject]@{ program = 'claude'; id = $f.BaseName; title = $title; updated = [DateTimeOffset]::new($f.LastWriteTimeUtc).ToUnixTimeMilliseconds(); branch = $branch }
  }
}

# Cursor
$root = Join-Path $HOME ('.cursor' + $slash + 'chats')
$want = Norm $Folder
if (Test-Path $root) {
  foreach ($meta in (Get-ChildItem $root -Directory | ForEach-Object { Get-ChildItem $_.FullName -Directory } | ForEach-Object { Join-Path $_.FullName 'meta.json' } | Where-Object { Test-Path $_ })) {
    $j = $null
    try { $j = Get-Content $meta -Raw | ConvertFrom-Json } catch { continue }
    if (-not $j.cwd -or -not $j.title -or ((Norm $j.cwd) -ne $want)) { continue }
    $out += [pscustomobject]@{ program = 'cursor'; id = (Split-Path (Split-Path $meta) -Leaf); title = ([string]$j.title).Trim(); updated = [long]$j.updatedAtMs; branch = $null }
  }
}
$sorted = @($out | Sort-Object { [long]$_.updated } -Descending | Select-Object -First ($Limit * 2))
ConvertTo-Json -InputObject $sorted -Compress
