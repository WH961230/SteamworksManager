@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

cd /d "%~dp0"

:: Check Node.js
where node >nul 2>&1 || (
  echo ERROR: Node.js not found.
  echo Please install Node.js from https://nodejs.org/
  pause
  exit /b 1
)

:: Install dependencies if missing (first run only)
if not exist "node_modules\package.json" (
  echo Installing dependencies (first run only)...
  call npm install >nul 2>&1 || (
    echo ERROR: npm install failed
    pause
    exit /b 1
  )
)

echo.
echo ==========================================
echo   Steamline Launcher
echo ==========================================
echo.

echo Starting backend: http://127.0.0.1:8787
start "Steamline-Backend" cmd /k "npm run server"

echo Starting frontend dev server: http://127.0.0.1:5173
start "Steamline-Frontend" cmd /k "npm run dev"

echo Waiting for frontend to be ready...
:wait
curl -s http://127.0.0.1:5173 >nul 2>&1
if errorlevel 1 (
  timeout /t 2 >nul
  goto wait
)

echo Opening http://127.0.0.1:5173
start "" "http://127.0.0.1:5173"

echo.
echo Both services are running.
echo Keep these command windows open while using the app.
echo Close a window to stop that service.
echo.
pause
