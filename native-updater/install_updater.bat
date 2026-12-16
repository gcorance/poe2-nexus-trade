@echo off
chcp 65001 >nul
title POE2 Nexus Trade - Register Dev-Mode Auto-Updater (No Admin Needed)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0register_helper.ps1" -ExtId "%~1"
pause
