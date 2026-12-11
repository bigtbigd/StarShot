@echo off
title STARSHOT server
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node server.js
) else if exist "%USERPROFILE%\Downloads\node-v26.15.0-win-x64\node.exe" (
  "%USERPROFILE%\Downloads\node-v26.15.0-win-x64\node.exe" server.js
) else (
  echo Node.js was not found. Install it from https://nodejs.org and run this again.
)
pause
