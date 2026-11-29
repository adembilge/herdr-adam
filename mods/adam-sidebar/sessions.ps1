# ADAM: reads Claude Code's live sessions (name, last prompt, current task) for the sidebar.
# Prints one JSON array. Read-only; touches nothing.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$base = Join-Path $HOME '.claude'
$out = @()
foreach ($f in Get-ChildItem (Join-Path $base 'sessions') -Filter *.json) {
  $s = $null
  try { $s = Get-Content $f.FullName -Raw | ConvertFrom-Json } catch { continue }
  if (-not $s.pid -or -not (Get-Process -Id $s.pid)) { continue }
  $tf = Join-Path $base ("projects\" + ($s.cwd -replace '[^A-Za-z0-9]', '-') + "\" + $s.sessionId + ".jsonl")
  $prompt = $null; $task = $null; $title = $null; $custom = $null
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
      if (-not $l.StartsWith('{')) { continue }
      # Cheap filters first: tool results and most assistant lines are never needed.
      $isTitle = $l.Contains('"type":"ai-title"')
      # A name given by /rename, or by the Sessions panel: Claude Code writes it to the transcript as a
      # custom-title line; the newest one is the name.
      $isCustom = $l.Contains('"type":"custom-title"')
      $isTodo = $l.Contains('"name":"TodoWrite"')
      $isUser = $l.Contains('"type":"user"') -and -not $l.Contains('"tool_result"') -and -not $l.Contains('"isMeta":true')
      if (-not ($isTitle -or $isCustom -or $isTodo -or $isUser)) { continue }
      if ($isTodo -and ($task -or $prompt)) { continue }
      if ($isUser -and $prompt) { continue }
      if ($isTitle -and $title) { continue }
      if ($isCustom -and $custom) { continue }
      $e = $null
      try { $e = $l | ConvertFrom-Json } catch { continue }
      if ($e.type -eq 'ai-title' -and $e.aiTitle -and -not $title) { $title = $e.aiTitle }
      if ($e.type -eq 'custom-title' -and $e.customTitle -and -not $custom) { $custom = $e.customTitle }
      if ($e.type -eq 'assistant' -and -not $task -and -not $prompt) {
        foreach ($c in @($e.message.content)) {
          if ($c.type -eq 'tool_use' -and $c.name -eq 'TodoWrite') {
            $cur = @($c.input.todos) | Where-Object { $_.status -eq 'in_progress' } | Select-Object -First 1
            if ($cur) { $task = if ($cur.activeForm) { $cur.activeForm } else { $cur.content } }
          }
        }
      }
      if ($e.type -eq 'user' -and -not $e.isMeta -and -not $e.isSidechain -and -not $prompt) {
        $c = $e.message.content
        $text = $null
        if ($c -is [string]) { $text = $c }
        elseif ($c -is [array] -and -not ($c | Where-Object { $_.type -eq 'tool_result' })) {
          $text = (($c | Where-Object { $_.type -eq 'text' } | ForEach-Object { $_.text }) -join ' ')
        }
        if ($text) {
          $text = ($text -replace '\s+', ' ').Trim()
          if ($text -and $text -notmatch '^(<|/|# AGENTS\.md|Caveat:|\[Request interrupted|This session is being continued)') { $prompt = $text }
        }
      }
      # Done once all three are found; a session never renamed has no custom title, so stop looking
      # for one after the last few thousand lines (a name is written again every turn).
      if ($prompt -and $title -and ($custom -or ($lines.Length - $i) -gt 3000)) { break }
    }
  }
  if ($prompt -and $prompt.Length -gt 200) { $prompt = $prompt.Substring(0, 200) }
  $out += [pscustomobject]@{ pid = $s.pid; cwd = $s.cwd; name = $(if ($custom) { $custom } elseif ($s.nameSource -ne 'derived') { $s.name } else { $null }); status = $s.status; updatedAt = $s.updatedAt; title = $title; prompt = $prompt; task = $task }
}
ConvertTo-Json -InputObject @($out) -Compress -Depth 4
