@echo off
title Student Management System (SMS) - Launcher
echo ========================================================
echo   Student Management System - Enterprise Edition
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] Checking dependencies...
if not exist "node_modules\" (
    echo Installing npm packages...
    call npm.cmd install
) else (
    echo Node modules detected.
)

echo.
echo [2/3] Initializing / verifying PostgreSQL database...
call npm.cmd run init-db

echo.
echo [3/3] Launching web application on http://localhost:5000...
start http://localhost:5000
call npm.cmd start

pause
