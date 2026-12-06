param(
  [int]$Port = 8085,
  [switch]$NoOpen,
  [switch]$Lan
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Prefix = if ($Lan) { "http://+:$Port/" } else { "http://localhost:$Port/" }

$Listener = New-Object System.Net.HttpListener
try {
  $Listener.Prefixes.Add($Prefix)
  $Listener.Start()
} catch {
  Write-Host "Note: Binding all LAN interfaces requires Run as Administrator. Falling back to localhost:$Port..." -ForegroundColor Yellow
  $Listener = New-Object System.Net.HttpListener
  $Prefix = "http://localhost:$Port/"
  $Listener.Prefixes.Add($Prefix)
  $Listener.Start()
}

$LanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.PrefixOrigin -ne "WellKnown" } |
  Select-Object -First 1 -ExpandProperty IPAddress)

Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host "  AETHELGARD: CHRONICLES OF THE MITHRIL VALE (WebGL2 + PWA)" -ForegroundColor Cyan
Write-Host "  Local PC URL:   http://localhost:$Port/" -ForegroundColor Green
if ($Lan -and $LanIp) {
  Write-Host "  Pixel Wi-Fi:    http://${LanIp}:$Port/" -ForegroundColor Magenta
}
Write-Host "  Pixel USB PWA:  adb reverse tcp:$Port tcp:$Port -> open http://localhost:$Port/ on Pixel!" -ForegroundColor DarkCyan
Write-Host "  Press Ctrl+C in this window to stop the server." -ForegroundColor Gray
Write-Host "==========================================================" -ForegroundColor Yellow

if (-not $NoOpen) {
  Start-Process "http://localhost:$Port/"
}

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".mjs"  = "application/javascript; charset=utf-8"
  ".json" = "application/manifest+json; charset=utf-8"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".svg"  = "image/svg+xml"
  ".ico"  = "image/x-icon"
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Request = $Context.Request
    $Response = $Context.Response

    $RelPath = $Request.Url.LocalPath.TrimStart('/')
    if ([string]::IsNullOrWhiteSpace($RelPath)) { $RelPath = "index.html" }
    $FullPath = Join-Path $Root ($RelPath -replace '/', '\')

    if ((Test-Path $FullPath) -and -not (Get-Item $FullPath).PSIsContainer) {
      $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
      $Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Response.Headers.Add("Cache-Control", "no-cache")
      $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
      $Response.ContentLength64 = $Bytes.Length
      $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    } else {
      $Response.StatusCode = 404
      $Msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $RelPath")
      $Response.OutputStream.Write($Msg, 0, $Msg.Length)
    }
    $Response.OutputStream.Close()
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
