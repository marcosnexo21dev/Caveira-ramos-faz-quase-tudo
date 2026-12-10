@echo off
cd /d "%~dp0"
node preview.mjs --abrir
if errorlevel 1 pause
