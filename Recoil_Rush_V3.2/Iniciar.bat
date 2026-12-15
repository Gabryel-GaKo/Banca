@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto setup
where py >nul 2>&1
if errorlevel 1 (
 python -m venv .venv
) else (
 py -3 -m venv .venv
)
if errorlevel 1 goto erro
:setup
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -r requirements.txt
if errorlevel 1 goto erro
".venv\Scripts\python.exe" iniciar.py
if errorlevel 1 goto erro
exit /b
:erro
echo Confira o Python, a internet na primeira instalacao e se a porta 8000 esta livre.
pause
