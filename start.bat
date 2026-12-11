@echo off
rem Career Forge: double-click this file. It installs, seeds, starts everything and opens the browser.
title Career Forge
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org ^(version 20 or newer^), then run this again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing packages. This only happens the first time...
  call npm install
  if errorlevel 1 ( echo Install failed. & pause & exit /b 1 )
)

echo.
echo  Starting Career Forge...
echo  First run only: MongoDB downloads itself ^(about 800 MB^) and demo data is created. Please wait.
echo  Then open http://localhost:5173 ^(it opens automatically^).
echo  Demo logins are in DEMO-CREDENTIALS.md. Press Ctrl+C in this window to stop everything.
echo.

rem open the browser once the site answers
start "" /b powershell -NoProfile -Command "$u='http://localhost:5173'; for($i=0;$i -lt 240;$i++){ try{ Invoke-WebRequest $u -UseBasicParsing -TimeoutSec 2 | Out-Null; Start-Process $u; break }catch{ Start-Sleep 2 } }"

call npm run dev
pause
