param(
  [switch]$Install
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js belum terpasang atau belum masuk PATH."
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
  throw "npm belum tersedia. Instal Node.js LTS lalu buka PowerShell baru."
}
if (-not (Test-Path ".env")) {
  throw "File .env belum ada. Salin .env.example menjadi .env dan isi konfigurasi database."
}
if ($Install -or -not (Test-Path "node_modules")) {
  Write-Host "Memasang dependensi..."
  & npm.cmd install
  if ($LASTEXITCODE -ne 0) { throw "npm install gagal." }
}

Write-Host "Menjalankan Receipt of Invoice..."
Write-Host "Browser: http://127.0.0.1:5173/"
Write-Host "API:     http://127.0.0.1:3000/api/health"
Write-Host "Hentikan dengan Ctrl+C."
& npm.cmd run dev
