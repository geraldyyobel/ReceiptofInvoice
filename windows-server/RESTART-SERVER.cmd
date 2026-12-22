@echo off
setlocal
cd /d "%~dp0.." || exit /b 1
node.exe windows-server/manage.cjs restart
set "result=%errorlevel%"
if /i not "%~1"=="--quiet" pause
exit /b %result%
