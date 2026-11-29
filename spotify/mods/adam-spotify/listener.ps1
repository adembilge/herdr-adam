# ADAM Spotify: catches the one redirect Spotify sends after login (http://127.0.0.1:<port>/callback?code=...).
# Prints the request path + query, answers with a small page. Exit 0 = got it, 2 = port busy, 3 = timed out.
param([int]$Port = 43821, [int]$Timeout = 180)
$ErrorActionPreference = 'Stop'
try {
  $l = New-Object System.Net.Sockets.TcpListener([Net.IPAddress]::Parse('127.0.0.1'), $Port)
  $l.Start()
} catch { exit 2 }
try {
  $end = (Get-Date).AddSeconds($Timeout)
  while ((Get-Date) -lt $end) {
    if (-not $l.Pending()) { Start-Sleep -Milliseconds 150; continue }
    $c = $l.AcceptTcpClient()
    $s = $c.GetStream()
    $buf = New-Object byte[] 8192
    $n = $s.Read($buf, 0, $buf.Length)
    $req = [Text.Encoding]::ASCII.GetString($buf, 0, $n)
    $path = ($req -split "`r?`n")[0] -replace '^GET\s+', '' -replace '\s+HTTP/.*$', ''
    if ($path -notlike '/callback*') {
      $body = [Text.Encoding]::UTF8.GetBytes('not found')
      $h = [Text.Encoding]::ASCII.GetBytes("HTTP/1.1 404 Not Found`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n")
      $s.Write($h, 0, $h.Length); $s.Write($body, 0, $body.Length); $c.Close(); continue
    }
    $html = '<!doctype html><meta charset=utf-8><title>Spotify</title><body style="font:16px system-ui;background:#121212;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><div>Signed in. You can close this tab and go back to Herdr.</div>'
    $body = [Text.Encoding]::UTF8.GetBytes($html)
    $h = [Text.Encoding]::ASCII.GetBytes("HTTP/1.1 200 OK`r`nContent-Type: text/html; charset=utf-8`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n")
    $s.Write($h, 0, $h.Length); $s.Write($body, 0, $body.Length); $s.Flush(); $c.Close()
    Write-Output $path
    exit 0
  }
  exit 3
} finally { $l.Stop() }
