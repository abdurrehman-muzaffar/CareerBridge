@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 LTS from https://nodejs.org and try again. & pause & exit /b 1)
if not exist node_modules\.installed (
  call npm ci || goto fail
  echo ok>node_modules\.installed
)
call npm run setup || goto fail
echo Open http://localhost:3000 in Chrome or Edge. Keep this window open.
call npm start
:fail
pause
