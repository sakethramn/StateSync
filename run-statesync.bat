@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   StateSync Web - One-Click Windows Runner
echo ============================================

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Please install Node.js 20+ from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/2] Installing dependencies, building shared package, and seeding database...
  call npm.cmd run setup
  if errorlevel 1 (
    echo [ERROR] Setup failed.
    pause
    exit /b 1
  )
) else if not exist "shared\dist" (
  echo [1/2] Building shared package and seeding database...
  call npm.cmd run build --workspace=shared
  call npm.cmd run seed
) else if not exist "server\data\statesync.db" (
  echo [1/2] Seeding SQLite database...
  call npm.cmd run seed
)

echo [2/2] Starting StateSync Web server (port 3001) and client (port 5173)...
echo Open http://localhost:5173 in your browser. Press Ctrl+C to stop.
start "" "http://localhost:5173"
call npm.cmd run dev

if errorlevel 1 (
  echo [ERROR] Application exited unexpectedly.
  pause
  exit /b 1
)
