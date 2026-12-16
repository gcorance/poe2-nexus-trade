@echo off
chcp 65001 >nul
reg delete "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.poe2nexus.updater" /f >nul 2>&1
reg delete "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.poe2nexus.updater" /f >nul 2>&1
if exist "%~dp0com.poe2nexus.updater.json" del /f /q "%~dp0com.poe2nexus.updater.json"
echo [OK] 已卸载 POE2 Nexus Trade 本地自更新助手注册项。
pause
