# Снимает скриншот для карточки RuStore в полном размере 1080×1920 (PNG).
# Нужен запущенный dev-сервер: npm run dev (порт 5173).
# Ждёт, пока макет выставит document.body.dataset.ready = '1', и только потом снимает.
# Пример: powershell -File store-screens\capture.ps1 -Shot 1
#         powershell -File store-screens\capture.ps1 -Shot 1 -Query "view=tiles" -Suffix tiles
#         (эталонные экраны дизайн-системы, 390×868 с плотностью 2):
#         powershell -File store-screens\capture.ps1 -Page design-system/ref.html -Query "screen=lists&theme=light" -Width 390 -Height 868 -Scale 2 -OutFile design-system\screens\lists-light.png
param([int]$Shot = 1, [string]$Query = "", [string]$Suffix = "", [int]$TimeoutSec = 240,
      [string]$Page = "", [int]$Width = 1080, [int]$Height = 1920, [double]$Scale = 1, [string]$OutFile = "")

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = Join-Path $root "out"
New-Item -ItemType Directory -Force $out | Out-Null

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

$name = if ($Suffix) { "screen-$Shot-$Suffix.png" } else { "screen-$Shot.png" }
$file = if ($OutFile) { [IO.Path]::GetFullPath((Join-Path (Get-Location) $OutFile)) } else { Join-Path $out $name }
New-Item -ItemType Directory -Force (Split-Path -Parent $file) | Out-Null
$url = if ($Page) { "http://localhost:5173/$Page" } else { "http://localhost:5173/store-screens/shot-$Shot.html" }
if ($Query) { $url = "$url`?$Query" }

# Отдельный пустой профиль — чтобы демо-данные не смешивались с чем-то ещё.
$profileDir = Join-Path $env:TEMP "lists-store-screens-profile"
$port = 9333
$proc = Start-Process -FilePath $browser -PassThru -ArgumentList @(
  '--headless=new', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=`"$profileDir`"",
  "--remote-debugging-port=$port", "--window-size=,", '--force-device-scale-factor=1', $url
)

try {
  # Подключаемся к вкладке по DevTools Protocol
  $ws = $null
  for ($i = 0; $i -lt 60 -and -not $ws; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $targets = Invoke-RestMethod "http://127.0.0.1:$port/json" -TimeoutSec 2
      $ws = ($targets | Where-Object { $_.type -eq 'page' } | Select-Object -First 1).webSocketDebuggerUrl
    } catch {}
  }
  if (-not $ws) { throw "Не удалось подключиться к браузеру" }

  $client = New-Object System.Net.WebSockets.ClientWebSocket
  $client.Options.KeepAliveInterval = [TimeSpan]::FromSeconds(10)
  $client.ConnectAsync([Uri]$ws, [Threading.CancellationToken]::None).Wait()
  $script:msgId = 0

  function Send-Cdp([string]$method, [hashtable]$params = @{}) {
    $script:msgId++
    $id = $script:msgId
    $json = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 10 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($json)
    $client.SendAsync([ArraySegment[byte]]::new($bytes), 'Text', $true, [Threading.CancellationToken]::None).Wait()
    $buf = New-Object byte[] 1048576
    while ($true) {
      $ms = New-Object IO.MemoryStream
      do {
        $r = $client.ReceiveAsync([ArraySegment[byte]]::new($buf), [Threading.CancellationToken]::None).Result
        $ms.Write($buf, 0, $r.Count)
      } while (-not $r.EndOfMessage)
      $msg = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
      if ($msg.id -eq $id) { return $msg }
    }
  }

  Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = $Width; height = $Height; deviceScaleFactor = $Scale; mobile = $false } | Out-Null

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  $ready = $false
  while ((Get-Date) -lt $deadline) {
    $res = Send-Cdp 'Runtime.evaluate' @{ expression = "document.body && document.body.dataset.ready"; returnByValue = $true }
    if ($res.result.result.value -eq '1') { $ready = $true; break }
    Start-Sleep -Milliseconds 700
  }
  if (-not $ready) { Write-Warning "Макет не сообщил о готовности за $TimeoutSec с — снимаю как есть" }
  Start-Sleep -Milliseconds 500

  $captured = Send-Cdp 'Page.captureScreenshot' @{ format = 'png'; clip = @{ x = 0; y = 0; width = $Width; height = $Height; scale = 1 } }
  [IO.File]::WriteAllBytes($file, [Convert]::FromBase64String($captured.result.data))
  Write-Output $file
}
finally {
  if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
}
