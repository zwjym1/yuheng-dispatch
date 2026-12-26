@echo off
setlocal
set STUDIO_CLOUD_BRIEF=1
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js 22+ is required.
 pause
 exit /b 1
)
if not exist "dist\work.js" (
 call npm ci
 if errorlevel 1 exit /b 1
 call npm run build:work
 if errorlevel 1 exit /b 1
)
node -e "fetch('http://127.0.0.1:4199/',{signal:AbortSignal.timeout(1200)}).then(r=>r.text()).then(s=>process.exit(s.includes('/work.js')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
 start "" "http://127.0.0.1:4199/"
 exit /b 0
)
start "" /b node open-when-ready.mjs 4199
node server.mjs 4199
pause



