# Copies the ADAM layout and mods into the Herdr home. Herdr hot-reloads them.
$repo = Split-Path $PSScriptRoot -Parent
$home_ = Join-Path $env:USERPROFILE ".config\herdr-app"
Copy-Item "$repo\layouts\*" "$home_\layouts" -Force
foreach ($m in Get-ChildItem "$repo\mods" -Directory) {
  $to = Join-Path "$home_\mods" $m.Name
  if (Test-Path $to) { Remove-Item $to -Recurse -Force }
  Copy-Item $m.FullName $to -Recurse -Force
}
Write-Host "synced ->" $home_
