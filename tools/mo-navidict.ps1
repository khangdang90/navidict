# Mở NaviDict trên máy tính: bật máy chủ nhỏ chỉ máy này truy cập được (127.0.0.1), rồi mở cửa sổ app bằng Edge.
$root = Split-Path $PSScriptRoot
$busy = Get-NetTCPConnection -LocalPort 8123 -State Listen -ErrorAction SilentlyContinue
if (-not $busy) {
  Start-Process python -ArgumentList '-m', 'http.server', '8123', '--bind', '127.0.0.1' -WorkingDirectory $root -WindowStyle Hidden
  foreach ($i in 1..20) { if (Get-NetTCPConnection -LocalPort 8123 -State Listen -ErrorAction SilentlyContinue) { break }; Start-Sleep -Milliseconds 250 }
}
Start-Process msedge -ArgumentList '--app=http://localhost:8123/'
