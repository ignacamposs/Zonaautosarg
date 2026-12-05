@echo off
cd /d "%~dp0"
if exist "C:\Users\jumps\AppData\Local\Python\pythoncore-3.14-64\python.exe" (
    start "Servidor Zona Autos" cmd /k ""C:\Users\jumps\AppData\Local\Python\pythoncore-3.14-64\python.exe" panel_admin.py"
) else (
    start "Servidor Zona Autos" cmd /k "python panel_admin.py"
)
timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:5000"