@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js belum tersedia. Instal Node.js LTS dan coba lagi.
  goto gagal
)
if not exist ".env" (
  echo Konfigurasi .env tidak ditemukan. Periksa RUN_GUIDE.md.
  goto gagal
)
if not exist "node_modules\dotenv\package.json" (
  echo Dependensi belum lengkap. Periksa RUN_GUIDE.md.
  goto gagal
)
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto gagal
)
node.exe scripts/launch-windows.js %*
if not errorlevel 1 exit /b 0
:gagal
echo Aplikasi gagal dijalankan. Periksa pesan di atas.
pause
exit /b 1
