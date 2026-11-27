# ADAM: a Herdr-style toast in its own small topmost window, for when the Herdr window is hidden.
# Same look as Herdr's toast (popover surface, status dot, semibold title, muted body); click goes
# to the agent and brings Herdr forward. Not a Windows notification.
param(
  [string]$Title, [string]$Body, [string]$Dot = '#98ad8f', [string]$Bg = '#222220', [string]$Border = '#272725',
  [string]$Fg = '#d8d4cb', [string]$Muted = '#b3afa5', [string]$Pane = '', [int]$Seconds = 7
)
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
Add-Type -Namespace W -Name N -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);'
$pidFile = Join-Path $env:TEMP 'adam-toast.pid'
if (Test-Path $pidFile) { $old = 0; [int]::TryParse((Get-Content $pidFile -Raw).Trim(), [ref]$old) | Out-Null; if ($old -and $old -ne $PID) { Stop-Process -Id $old -ErrorAction SilentlyContinue } }
$PID | Set-Content $pidFile
function Brush($hex) { [Windows.Media.BrushConverter]::new().ConvertFromString($hex.Substring(0, [Math]::Min(7, $hex.Length))) }

$w = New-Object Windows.Window
$w.WindowStyle = 'None'; $w.AllowsTransparency = $true; $w.Background = [Windows.Media.Brushes]::Transparent
$w.Topmost = $true; $w.ShowInTaskbar = $false; $w.ResizeMode = 'NoResize'; $w.SizeToContent = 'Height'; $w.Width = 384
$w.ShowActivated = $false

$card = New-Object Windows.Controls.Border
$card.Margin = 12; $card.CornerRadius = 9; $card.Padding = [Windows.Thickness]::new(18, 13, 18, 13)
$card.Background = Brush $Bg; $card.BorderBrush = Brush $Border; $card.BorderThickness = 1; $card.Cursor = 'Hand'
$shadow = New-Object Windows.Media.Effects.DropShadowEffect
$shadow.BlurRadius = 18; $shadow.ShadowDepth = 4; $shadow.Opacity = 0.45; $shadow.Direction = 270
$card.Effect = $shadow

$row = New-Object Windows.Controls.DockPanel
$circle = New-Object Windows.Shapes.Ellipse
$circle.Width = 8; $circle.Height = 8; $circle.Fill = Brush $Dot; $circle.Margin = [Windows.Thickness]::new(0, 0, 12, 0); $circle.VerticalAlignment = 'Center'
[Windows.Controls.DockPanel]::SetDock($circle, 'Left')
$row.Children.Add($circle) | Out-Null

$col = New-Object Windows.Controls.StackPanel
$font = New-Object Windows.Media.FontFamily('Geist, Segoe UI Variable Text, Segoe UI')
$t1 = New-Object Windows.Controls.TextBlock
$t1.Text = $Title; $t1.FontFamily = $font; $t1.FontSize = 13; $t1.FontWeight = 'SemiBold'; $t1.Foreground = Brush $Fg; $t1.TextTrimming = 'CharacterEllipsis'
$col.Children.Add($t1) | Out-Null
if ($Body) {
  $t2 = New-Object Windows.Controls.TextBlock
  $t2.Text = $Body; $t2.FontFamily = $font; $t2.FontSize = 12; $t2.Foreground = Brush $Muted; $t2.TextTrimming = 'CharacterEllipsis'; $t2.Margin = [Windows.Thickness]::new(0, 2, 0, 0)
  $col.Children.Add($t2) | Out-Null
}
$row.Children.Add($col) | Out-Null
$card.Child = $row
$w.Content = $card

$w.Add_Loaded({
  $wa = [Windows.SystemParameters]::WorkArea
  $w.Left = $wa.Right - $w.ActualWidth - 8
  $w.Top = $wa.Bottom - $w.ActualHeight - 8
})
$card.Add_MouseLeftButtonUp({
  $p = Get-Process herdr-app -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
  if ($p) {
    # Restore only a minimized window (it returns to its last size, maximized or not); SW_RESTORE
    # on a window that is merely behind others would un-maximize it.
    if ([W.N]::IsIconic($p.MainWindowHandle)) { [W.N]::ShowWindow($p.MainWindowHandle, 9) | Out-Null }
    elseif (-not [W.N]::IsWindowVisible($p.MainWindowHandle)) { [W.N]::ShowWindow($p.MainWindowHandle, 5) | Out-Null }
    [W.N]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
  }
  if ($Pane) { & herdr-app do pane.focus ('{"pane":"' + $Pane + '"}') | Out-Null }
  $w.Close()
})
$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromSeconds($Seconds)
$timer.Add_Tick({ $timer.Stop(); $w.Close() })
$timer.Start()
$w.ShowDialog() | Out-Null
