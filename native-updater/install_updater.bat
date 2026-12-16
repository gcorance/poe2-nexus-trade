@echo off
chcp 65001 >nul
title POE2 Nexus Trade - Register Dev-Mode Auto-Updater (No Admin Needed)
echo ============================================================
echo   POE2 Nexus Trade - 开发者模式本地自更新助手注册 (免管理员)
echo ============================================================
echo.

set "EXT_ID=%~1"
if "%EXT_ID%"=="" (
  echo 请在插件控制台「热更新」页点击「复制当前扩展 ID」，粘贴后回车:
  set /p "EXT_ID=Extension ID (32 chars): "
)

if "%EXT_ID%"=="" (
  echo [ERROR] 未输入扩展 ID，已取消。
  pause
  exit /b 1
)

set "HOST_DIR=%~dp0"
set "HOST_CMD=%HOST_DIR%nexus_updater_host.cmd"
set "HOST_JSON=%HOST_DIR%com.poe2nexus.updater.json"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$obj = @{ name='com.poe2nexus.updater'; description='POE2 Nexus Trade Dev Auto-Updater'; path=$env:HOST_CMD; type='stdio'; allowed_origins=@('chrome-extension://' + $env:EXT_ID.Trim().ToLower() + '/') };" ^
  "$obj | ConvertTo-Json -Depth 4 | Set-Content -Path $env:HOST_JSON -Encoding UTF8"

reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.poe2nexus.updater" /ve /t REG_SZ /d "%HOST_JSON%" /f >nul
reg add "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.poe2nexus.updater" /ve /t REG_SZ /d "%HOST_JSON%" /f >nul

echo.
echo [OK] 注册成功！(仅写入当前用户 HKCU，无管理员权限要求)
echo   Host JSON : %HOST_JSON%
echo   Allowed ID: %EXT_ID%
echo.
echo 现在回到市集页面，在「热更新」页点击「重新检测连接」即可启用一键/自动整包更新！
pause
