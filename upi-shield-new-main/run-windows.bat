@echo off
setlocal
cd /d "%~dp0"
title UPI Shield

echo ============================================================
echo                    UPI SHIELD
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 goto node_missing

node -e "const [major, minor] = process.versions.node.split('.').map(Number); const ok = (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22; if (!ok) process.exit(1);"
if errorlevel 1 goto node_old

if not exist "node_modules\.bin\vite.cmd" goto install_packages
goto start_app

:install_packages
echo [INFO] Installing app packages for first run...
where pnpm >nul 2>nul
if errorlevel 1 goto install_with_npm

call pnpm install --frozen-lockfile --allow-build=@swc/core --allow-build=esbuild
if not errorlevel 1 goto start_app

echo [WARN] pnpm install failed. Trying npm instead...

:install_with_npm
call npm install --no-audit --no-fund --no-package-lock
if errorlevel 1 goto install_failed

:start_app
echo.
echo [INFO] Starting UPI Shield. Your browser will open when the server is ready.
echo [INFO] Keep this window open. Press Ctrl+C to stop the app.
echo.
call npm run dev -- --open
exit /b %errorlevel%

:node_missing
echo [ERROR] Node.js is not installed or is not on PATH.
echo Install Node.js 20.19+ or 22.12+ from https://nodejs.org/
goto failed

:node_old
echo [ERROR] This app requires Node.js 20.19+ or 22.12+.
echo Update Node.js from https://nodejs.org/ and run this file again.
goto failed

:install_failed
echo [ERROR] Could not install app packages. Check your internet connection and try again.

:failed
echo.
pause
exit /b 1
