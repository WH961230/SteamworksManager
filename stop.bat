@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

echo Stopping Steamline services (ports 8787 & 5173)...

for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":8787 .*LISTENING"') do (
  echo Killing PID %%p (port 8787)
  taskkill /f /pid %%p >nul 2>&1
)

for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":5173 .*LISTENING"') do (
  echo Killing PID %%p (port 5173)
  taskkill /f /pid %%p >nul 2>&1
)

echo Done.
pause
