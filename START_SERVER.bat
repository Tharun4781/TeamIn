@echo off
title ClassLink Local Server (Port 5173)
cd /d "%~dp0"
echo ================================================================
echo   ClassLink Classroom Network Server
echo ================================================================
echo   * Localhost:    http://localhost:5173/
echo   * Wi-Fi URL:    http://10.202.189.13:5173/
echo   * Ngrok URL:    https://varnish-pediatric-engraver.ngrok-free.dev
echo.
echo   [!] This runs independently of Antigravity.
echo   You can safely close Antigravity and the server will stay alive!
echo   To stop the server, close this window.
echo ================================================================
echo.

:: Check if ngrok is already running; if not, launch it
tasklist /fi "imagename eq ngrok.exe" | findstr /i "ngrok.exe" >nul
if errorlevel 1 (
    echo Starting ngrok tunnel on static domain...
    start "" ngrok http --url=varnish-pediatric-engraver.ngrok-free.dev 5173
) else (
    echo ngrok tunnel is already active.
)

call npm run dev -- --host --port 5173
pause
