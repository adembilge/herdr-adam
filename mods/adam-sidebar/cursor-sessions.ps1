# ADAM: reads Cursor's recent chats (title, folder, last update) so the sidebar can name a Cursor
# agent after its chat. Prints one JSON array. Read-only; touches nothing.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Join-Path $HOME '.cursor\chats'
$since = (Get-Date).AddDays(-14)
$out = @()
foreach ($project in Get-ChildItem $root -Directory) {
  foreach ($chat in Get-ChildItem $project.FullName -Directory) {
    $meta = Join-Path $chat.FullName 'meta.json'
    $file = Get-Item $meta
    if (-not $file -or $file.LastWriteTime -lt $since) { continue }
    try { $j = Get-Content $meta -Raw | ConvertFrom-Json } catch { continue }
    if ($j.title -and $j.cwd) { $out += [pscustomobject]@{ id = $chat.Name; cwd = $j.cwd; title = $j.title; updatedAt = $j.updatedAtMs } }
  }
}
ConvertTo-Json -InputObject @($out) -Compress
