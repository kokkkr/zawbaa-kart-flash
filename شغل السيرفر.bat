@echo off
cd /d "%~dp0"
if not exist node_modules\ws call npm install --omit=dev
start "" http://localhost:8090
node server\server.js
pause
