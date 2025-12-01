@echo off
REM Quick Start Script for Backend Server

echo ========================================
echo GTA AUTOS Backend Server
echo ========================================
echo.

REM Navigate to backend directory
cd /d "%~dp0"

echo [1/4] Checking Node.js...
node --version
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)
echo.

echo [2/4] Installing dependencies...
call npm install
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Failed to install dependencies!
    pause
    exit /b 1
)
echo.

echo [3/4] Creating upload directories...
if not exist "uploads" mkdir uploads
if not exist "uploads\cars" mkdir uploads\cars
if not exist "uploads\products" mkdir uploads\products
if not exist "uploads\blogs" mkdir uploads\blogs
if not exist "uploads\forum" mkdir uploads\forum
if not exist "uploads\profile" mkdir uploads\profile
if not exist "uploads\general" mkdir uploads\general
echo.

echo [4/4] Starting server...
echo.
echo ========================================
echo Server starting on http://localhost:5000
echo Press Ctrl+C to stop the server
echo ========================================
echo.

call npm run dev

pause

