# Copies the ADAM layout, themes and every mod into the Herdr home. Herdr hot-reloads them.
# Each folder of the repository holds its own `mods/<name>` (the folder to install); the layout and the
# theme files are in layout/. The theme the person picked in the layout (its root "theme") is kept across a sync.
$repo = Split-Path $PSScriptRoot -Parent
$home_ = Join-Path $env:USERPROFILE ".config\herdr-app"
$layout = "$home_\layouts\adam.json"
$before = Join-Path $env:TEMP "adam-layout-before.json"
if (Test-Path $layout) { Copy-Item $layout $before -Force } elseif (Test-Path $before) { Remove-Item $before }
New-Item -ItemType Directory -Force "$home_\layouts" | Out-Null
Copy-Item "$repo\layout\layouts\*" "$home_\layouts" -Force
if (Test-Path $before) { & node "$PSScriptRoot\keep-theme.js" $before $layout }
if (Test-Path "$repo\layout\themes") {
  New-Item -ItemType Directory -Force "$home_\themes" | Out-Null
  Copy-Item "$repo\layout\themes\*" "$home_\themes" -Force
}
New-Item -ItemType Directory -Force "$($home_)\data\adam-toast" | Out-Null
foreach ($m in Get-ChildItem "$repo\*\mods\*" -Directory) {
  $to = Join-Path "$home_\mods" $m.Name
  # Mirrored in place, not deleted and copied again: the app can hold a file of a loaded mod open, and a
  # half-deleted mod (no main.js) breaks it. Caches the mods keep in their folders are left alone.
  robocopy $m.FullName $to /MIR /XD .cache .pdf /R:3 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { Write-Warning "could not copy $($m.Name) (robocopy $LASTEXITCODE)" }
}
$global:LASTEXITCODE = 0
Write-Host "synced ->" $home_
