# ADAM: shows one Windows notification for Herdr, then exits (nothing stays running). Run with
# `powershell.exe -STA` (Windows PowerShell 5.1: only it can reach the Windows notification API).
# Pressing the notification opens -Launch, an adam-herdr: link that toast-go.ps1 answers (it brings Herdr
# forward and goes to the agent). The first run also registers, for this user only (HKCU), the app name
# "Herdr" for notifications and the adam-herdr: link.
param(
  [string]$Title = '',
  [string]$Body = '',
  [string]$Detail = '',
  [string]$Launch = '',
  [string]$Icon = '',        # an agent's .svg (drawn once into a .png) or a .png/.jpg path
  [switch]$Tint,             # a one-colour glyph: take the colour that reads on Windows' toast
  [string]$Tag = ''          # a newer toast with the same tag replaces the older one
)
$ErrorActionPreference = 'Stop'
$aumid = 'Herdr.ADAM'
$home_ = Join-Path $env:USERPROFILE '.config\herdr-app'
$dataDir = Join-Path $home_ 'data\adam-toast'
New-Item -ItemType Directory -Force (Join-Path $dataDir 'icons') | Out-Null

# --- one-time registration (HKCU, no admin) -------------------------------------------------------
$appKey = "HKCU:\Software\Classes\AppUserModelId\$aumid"
$logo = Join-Path $home_ 'frame\welcome\herdr.png'
if (-not (Test-Path $appKey)) {
  New-Item -Path $appKey -Force | Out-Null
  New-ItemProperty -Path $appKey -Name DisplayName -Value 'Herdr' -PropertyType String -Force | Out-Null
  if (Test-Path $logo) { New-ItemProperty -Path $appKey -Name IconUri -Value $logo -PropertyType String -Force | Out-Null }
}
$protoKey = 'HKCU:\Software\Classes\adam-herdr'
$goScript = Join-Path $PSScriptRoot 'toast-go.ps1'
$command = "conhost.exe --headless powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$goScript`" `"%1`""
$current = (Get-ItemProperty "$protoKey\shell\open\command" -ErrorAction SilentlyContinue).'(default)'
if ($current -ne $command) {
  New-Item -Path "$protoKey\shell\open\command" -Force | Out-Null
  Set-ItemProperty -Path $protoKey -Name '(default)' -Value 'URL:Herdr ADAM'
  New-ItemProperty -Path $protoKey -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null
  Set-ItemProperty -Path "$protoKey\shell\open\command" -Name '(default)' -Value $command
}

# --- an agent's SVG icon as a PNG (drawn once with WPF, then kept) --------------------------------------
function Get-IconPng([string]$svgFile, [bool]$tint, [string]$ink) {
  if (-not $svgFile -or -not (Test-Path -LiteralPath $svgFile)) { return $null }
  $key = [BitConverter]::ToString([Security.Cryptography.SHA1]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes("$svgFile|$tint|$ink"))).Replace('-', '').Substring(0, 16)
  $png = Join-Path $dataDir "icons\$key.png"
  if (Test-Path $png) { return $png }
  Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
  $svg = [IO.File]::ReadAllText($svgFile)
  $root = [regex]::Match($svg, '<svg\b[^>]*>').Value
  $size = 24.0
  $vb = [regex]::Match($root, 'viewBox="[\d.\-]+[ ,]+[\d.\-]+[ ,]+([\d.]+)[ ,]+([\d.]+)"')
  if ($vb.Success) { $size = [Math]::Max([double]$vb.Groups[1].Value, [double]$vb.Groups[2].Value) }
  $rootFill = [regex]::Match($root, '\sfill="([^"]*)"').Groups[1].Value
  $rootRule = [regex]::Match($root, 'fill-rule="([^"]*)"').Groups[1].Value
  $stop = [regex]::Match($svg, 'stop-color="([^"]*)"').Groups[1].Value
  $canvas = New-Object Windows.Controls.Canvas
  $canvas.Width = $size; $canvas.Height = $size
  $drawn = 0
  foreach ($m in [regex]::Matches($svg, '<path\b[^>]*>')) {
    $tag = $m.Value
    $d = [regex]::Match($tag, '\sd="([^"]*)"').Groups[1].Value
    if (-not $d) { continue }
    $fill = [regex]::Match($tag, '\sfill="([^"]*)"').Groups[1].Value
    if (-not $fill) { $fill = $rootFill }
    $rule = [regex]::Match($tag, 'fill-rule="([^"]*)"').Groups[1].Value
    if (-not $rule) { $rule = $rootRule }
    if ($fill -eq 'none') { continue }
    if ($tint -or -not $fill -or $fill -eq 'currentColor') { $color = $ink }
    elseif ($fill -like 'url(*') { $color = if ($stop) { $stop } else { $ink } }
    else { $color = $fill }
    $p = New-Object Windows.Shapes.Path
    $p.Data = [Windows.Media.Geometry]::Parse($(if ($rule -eq 'evenodd') { 'F0 ' + $d } else { $d }))
    $p.Fill = [Windows.Media.BrushConverter]::new().ConvertFromString($color.Substring(0, [Math]::Min(7, $color.Length)))
    $canvas.Children.Add($p) | Out-Null
    $drawn++
  }
  if (-not $drawn) { return $null }
  $box = New-Object Windows.Controls.Viewbox
  $box.Width = 64; $box.Height = 64; $box.Stretch = 'Uniform'; $box.Child = $canvas
  $box.Measure([Windows.Size]::new(64, 64)); $box.Arrange([Windows.Rect]::new(0, 0, 64, 64)); $box.UpdateLayout()
  $bmp = New-Object Windows.Media.Imaging.RenderTargetBitmap 64, 64, 96, 96, ([Windows.Media.PixelFormats]::Pbgra32)
  $bmp.Render($box)
  $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder
  $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
  $stream = [IO.File]::Create($png); $enc.Save($stream); $stream.Close()
  return $png
}

$light = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' -ErrorAction SilentlyContinue).AppsUseLightTheme
$ink = if ($light -eq 1) { '#202020' } else { '#EDEDED' }
$picture = $null
if ($Icon) {
  try { $picture = if ($Icon -match '\.svg$') { Get-IconPng $Icon ([bool]$Tint) $ink } elseif (Test-Path -LiteralPath $Icon) { $Icon } else { $null } } catch { $picture = $null }
}

# --- the notification --------------------------------------------------------------------------
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
[void][Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime]
$esc = { param($s) [Security.SecurityElement]::Escape([string]$s) }
$xml = '<toast'
if ($Launch) { $xml += " activationType=`"protocol`" launch=`"$(& $esc $Launch)`"" }
$xml += '><visual><binding template="ToastGeneric">'
if ($picture) { $xml += "<image placement=`"appLogoOverride`" src=`"file:///$(($picture -replace '\\', '/'))`"/>" }
$xml += "<text>$(& $esc $Title)</text>"
if ($Body) { $xml += "<text>$(& $esc $Body)</text>" }
if ($Detail) { $xml += "<text placement=`"attribution`">$(& $esc $Detail)</text>" }
$xml += '</binding></visual><audio silent="true"/></toast>'   # Herdr plays its own sound
$doc = New-Object Windows.Data.Xml.Dom.XmlDocument
$doc.LoadXml($xml)
$toast = [Windows.UI.Notifications.ToastNotification]::new($doc)
if ($Tag) { $toast.Tag = $Tag.Substring(0, [Math]::Min(60, $Tag.Length)); $toast.Group = 'herdr' }
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($aumid).Show($toast)
