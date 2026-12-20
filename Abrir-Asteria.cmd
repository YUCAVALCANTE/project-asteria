@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" goto setup
if not exist "web\dist\index.html" goto setup
".venv\Scripts\python.exe" -m asteria serve --monitor --open
if errorlevel 1 pause
exit /b
:setup
echo Consulte a instalacao no README.md
pause

