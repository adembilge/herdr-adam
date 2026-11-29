# ADAM: the toast window, kept running so a toast shows the moment it is asked for (starting
# PowerShell and WPF per toast took 2-3 s). It watches data\adam-toast\ for request files
# (*.json: title, body, dot, bg, border, fg, muted, pane, seconds), shows each as a Herdr-style
# toast in its own small topmost window and deletes the file. A click goes to the agent and brings
# Herdr forward. It writes data\adam-toast\alive about once a second so the mod knows it is up.
# One copy only (a mutex); a second launch exits.
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
Add-Type -Namespace W -Name N -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);'
$script:dir = Join-Path $env:USERPROFILE '.config\herdr-app\data\adam-toast'
New-Item -ItemType Directory -Force $script:dir | Out-Null
$script:mutex = New-Object Threading.Mutex($false, 'adam-toast-host')
if (-not $script:mutex.WaitOne(0)) { exit }

function Brush($hex) { [Windows.Media.BrushConverter]::new().ConvertFromString($hex.Substring(0, [Math]::Min(7, $hex.Length))) }
function Pick($value, $fallback) { if ($value) { $value } else { $fallback } }
$script:current = $null

# An agent's SVG icon as a WPF element: its <path>s become geometries (WPF reads the same path
# language), filled with the file's own colours; a one-colour glyph (tint) or no colour takes the
# text colour; a gradient takes its first stop. Circles and rects aren't drawn. Null if nothing drew.
function New-IconElement($file, $tint, $fgHex) {
  try {
    if (-not $file -or -not (Test-Path -LiteralPath $file)) { return $null }
    $svg = [IO.File]::ReadAllText($file)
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
      if ($tint -or -not $fill -or $fill -eq 'currentColor') { $color = $fgHex }
      elseif ($fill -like 'url(*') { $color = if ($stop) { $stop } else { $fgHex } }
      else { $color = $fill }
      $p = New-Object Windows.Shapes.Path
      $p.Data = [Windows.Media.Geometry]::Parse($(if ($rule -eq 'evenodd') { 'F0 ' + $d } else { $d }))
      $p.Fill = Brush $color
      $canvas.Children.Add($p) | Out-Null
      $drawn++
    }
    if (-not $drawn) { return $null }
    $box = New-Object Windows.Controls.Viewbox
    $box.Width = 22; $box.Height = 22; $box.Stretch = 'Uniform'; $box.Child = $canvas
    $box.Margin = [Windows.Thickness]::new(0, 0, 11, 0); $box.VerticalAlignment = 'Center'
    return $box
  } catch { return $null }
}

function Show-Toast($r) {
  if ($script:current) { try { $script:current.Close() } catch {} }
  $dot = Pick $r.dot '#98ad8f'; $bg = Pick $r.bg '#222220'; $border = Pick $r.border '#272725'
  $fg = Pick $r.fg '#d8d4cb'; $muted = Pick $r.muted '#b3afa5'; $seconds = [int](Pick $r.seconds 7)
  $pane = [string]$r.pane
  $action = $r.action
  $go = $r.go

  $w = New-Object Windows.Window
  $w.WindowStyle = 'None'; $w.AllowsTransparency = $true; $w.Background = [Windows.Media.Brushes]::Transparent
  $w.Topmost = $true; $w.ShowInTaskbar = $false; $w.ResizeMode = 'NoResize'; $w.SizeToContent = 'Height'; $w.Width = 384
  $w.ShowActivated = $false

  $card = New-Object Windows.Controls.Border
  $card.Margin = 1; $card.CornerRadius = 9; $card.Padding = [Windows.Thickness]::new(18, 13, 18, 13)
  $card.Background = Brush $bg; $card.BorderBrush = Brush $border; $card.BorderThickness = 1; $card.Cursor = 'Hand'
  $shadow = New-Object Windows.Media.Effects.DropShadowEffect
  $shadow.BlurRadius = 18; $shadow.ShadowDepth = 4; $shadow.Opacity = 0.45; $shadow.Direction = 270

  $row = New-Object Windows.Controls.DockPanel
  $circle = New-Object Windows.Shapes.Ellipse
  $circle.Width = 8; $circle.Height = 8; $circle.Fill = Brush $dot; $circle.Margin = [Windows.Thickness]::new(0, 0, 12, 0); $circle.VerticalAlignment = 'Center'
  [Windows.Controls.DockPanel]::SetDock($circle, 'Left')
  $row.Children.Add($circle) | Out-Null
  $glyph = New-IconElement ([string]$r.icon) ([bool]$r.tint) $fg
  if ($glyph) { [Windows.Controls.DockPanel]::SetDock($glyph, 'Left'); $row.Children.Add($glyph) | Out-Null }

  $col = New-Object Windows.Controls.StackPanel
  $font = New-Object Windows.Media.FontFamily('Geist, Segoe UI Variable Text, Segoe UI')
  $t1 = New-Object Windows.Controls.TextBlock
  $t1.Text = [string]$r.title; $t1.FontFamily = $font; $t1.FontSize = 13; $t1.FontWeight = 'SemiBold'; $t1.Foreground = Brush $fg; $t1.TextTrimming = 'CharacterEllipsis'
  $col.Children.Add($t1) | Out-Null
  if ($r.body) {
    $t2 = New-Object Windows.Controls.TextBlock
    $t2.Text = [string]$r.body; $t2.FontFamily = $font; $t2.FontSize = 12; $t2.Foreground = Brush $muted; $t2.TextTrimming = 'CharacterEllipsis'; $t2.Margin = [Windows.Thickness]::new(0, 2, 0, 0)
    $col.Children.Add($t2) | Out-Null
  }
  $row.Children.Add($col) | Out-Null
  $card.Child = $row
  $w.Content = $card

  $w.Add_Loaded({
    $wa = [Windows.SystemParameters]::WorkArea
    $w.Left = $wa.Right - $w.ActualWidth - 20
    $w.Top = $wa.Bottom - $w.ActualHeight - 20
  }.GetNewClosure())
  $card.Add_MouseLeftButtonUp({
    $p = Get-Process herdr-app -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
    if ($p) {
      # Restore only a minimized window (it comes back at its last size); never un-maximize one.
      if ([W.N]::IsIconic($p.MainWindowHandle)) { [W.N]::ShowWindow($p.MainWindowHandle, 9) | Out-Null }
      elseif (-not [W.N]::IsWindowVisible($p.MainWindowHandle)) { [W.N]::ShowWindow($p.MainWindowHandle, 5) | Out-Null }
      [W.N]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
    }
    if ($go) {
      foreach ($step in @(@('space.select', 'space'), @('tab.select', 'tab'), @('pane.focus', 'pane'))) {
        $id = [string]$go.($step[1])
        if ($id) { & herdr-app do $step[0] ('{"' + $(if ($step[1] -eq 'pane') { 'pane' } else { 'id' }) + '":"' + $id + '"}') | Out-Null }
      }
    }
    elseif ($action -and $action.name) { & herdr-app do ([string]$action.name) (ConvertTo-Json -InputObject $action.args -Compress -Depth 8) | Out-Null }
    elseif ($pane) { & herdr-app do pane.focus ('{"pane":"' + $pane + '"}') | Out-Null }
    $w.Close()
  }.GetNewClosure())
  $timer = New-Object Windows.Threading.DispatcherTimer
  $timer.Interval = [TimeSpan]::FromSeconds($seconds)
  $timer.Add_Tick({ $timer.Stop(); $w.Close() }.GetNewClosure())
  $w.Add_Closed({ $timer.Stop() }.GetNewClosure())
  $timer.Start()
  $script:current = $w
  $w.Show()
}

$app = New-Object Windows.Application
$app.ShutdownMode = 'OnExplicitShutdown'
$script:beat = 0
$poll = New-Object Windows.Threading.DispatcherTimer
$poll.Interval = [TimeSpan]::FromMilliseconds(100)
$poll.Add_Tick({
  if ($script:beat -le 0) {
    $script:beat = 10
    [IO.File]::WriteAllText((Join-Path $script:dir 'alive'), [string][DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
  }
  $script:beat--
  foreach ($f in (Get-ChildItem $script:dir -Filter '*.json' -ErrorAction SilentlyContinue | Sort-Object Name)) {
    try { $r = Get-Content $f.FullName -Raw | ConvertFrom-Json; Remove-Item $f.FullName -ErrorAction SilentlyContinue; Show-Toast $r }
    catch { Remove-Item $f.FullName -ErrorAction SilentlyContinue }
  }
})
$poll.Start()
$app.Run() | Out-Null
