@echo off
title Stop ClassLink Server
echo Searching for processes on port 5173...
set found=0
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    echo Stopping PID %%a...
    taskkill /F /PID %%a 2>nul
    set found=1
)
if %found%==0 (
    echo No process was running on port 5173.
) else (
    echo ClassLink server on port 5173 stopped successfully.
)
taskkill /F /IM ngrok.exe 2>nul
echo Ngrok tunnel stopped.
timeout /t 3
