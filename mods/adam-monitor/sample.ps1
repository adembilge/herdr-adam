# ADAM monitor: one reading of this computer, as one JSON object. Read-only.
#   { cpu: %, mem: { used, total }  (bytes), gpu: % or null, disk: { name, free, total } (bytes), battery: % or null }
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

$cpu = (Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'").PercentProcessorTime
if ($null -eq $cpu) { $cpu = (Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average }

$os = Get-CimInstance Win32_OperatingSystem
$memTotal = [double]$os.TotalVisibleMemorySize * 1024
$memUsed = $memTotal - [double]$os.FreePhysicalMemory * 1024

# The GPU: the busiest adapter's 3D engines (what Task Manager calls "GPU"), summed and capped at 100.
$gpu = $null
$engines = Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine
if ($engines) {
  $byAdapter = @{}
  foreach ($e in $engines) {
    if ($e.Name -notmatch 'engtype_3D') { continue }
    $key = if ($e.Name -match 'phys_(\d+)') { $Matches[1] } else { '0' }
    $byAdapter[$key] = [double]$byAdapter[$key] + [double]$e.UtilizationPercentage
  }
  $gpu = if ($byAdapter.Count) { [Math]::Min(100, ($byAdapter.Values | Measure-Object -Maximum).Maximum) } else { 0 }
}

# The disk Windows lives on.
$drive = (Get-Item $env:SystemDrive).PSDrive
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$($env:SystemDrive)'"

$battery = (Get-CimInstance Win32_Battery | Select-Object -First 1).EstimatedChargeRemaining

[pscustomobject]@{
  cpu = [Math]::Round([double]$cpu)
  mem = @{ used = $memUsed; total = $memTotal }
  gpu = if ($null -ne $gpu) { [Math]::Round($gpu) } else { $null }
  disk = @{ name = $env:SystemDrive; free = [double]$disk.FreeSpace; total = [double]$disk.Size }
  battery = $battery
} | ConvertTo-Json -Compress -Depth 4
