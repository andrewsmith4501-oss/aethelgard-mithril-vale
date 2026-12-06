@echo off
title Aethelgard Pixel 10 Pro LAN Server
echo Right-click and "Run as administrator" for Wi-Fi LAN hosting, or connect Pixel via USB and run: adb reverse tcp:8085 tcp:8085
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch.ps1" -Lan -NoOpen
pause
