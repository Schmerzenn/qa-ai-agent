@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22.12+ first. & pause & exit /b 1)
if not exist dashboard\dist-local\local.html (
  call npm run workspace:setup
  if errorlevel 1 (pause & exit /b 1)
)
call npm run workspace
pause
