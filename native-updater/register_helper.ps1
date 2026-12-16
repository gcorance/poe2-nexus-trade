# POE2 Nexus Trade - Dev-Mode Auto-Updater Registration Helper (HKCU, No Admin)
param(
  [string]$ExtId = ''
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$hostDir = $PSScriptRoot
$extDir  = Split-Path -Parent $hostDir
$hostCmd = Join-Path $hostDir 'nexus_updater_host.cmd'
$hostJson = Join-Path $hostDir 'com.poe2nexus.updater.json'

function Normalize-PathKey([string]$p) {
  if (-not $p) { return '' }
  try {
    return [System.IO.Path]::GetFullPath($p.Trim().Trim('"')).TrimEnd('\', '/').ToLowerInvariant()
  } catch {
    return $p.Trim().Trim('"').Replace('/', '\').TrimEnd('\').ToLowerInvariant()
  }
}

function Get-BrowserPrefFiles {
  $roots = @(
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome\User Data'),
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome Beta\User Data'),
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome SxS\User Data'),
    (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\User Data'),
    (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge Beta\User Data'),
    (Join-Path $env:LOCALAPPDATA 'Chromium\User Data'),
    (Join-Path $env:LOCALAPPDATA 'BraveSoftware\Brave-Browser\User Data')
  )
  $files = New-Object System.Collections.Generic.List[string]
  foreach ($r in $roots) {
    if (-not (Test-Path -LiteralPath $r)) { continue }
    $dirs = Get-ChildItem -LiteralPath $r -Directory -ErrorAction SilentlyContinue
    foreach ($d in $dirs) {
      foreach ($name in @('Secure Preferences', 'Preferences')) {
        $fp = Join-Path $d.FullName $name
        if (Test-Path -LiteralPath $fp) { $files.Add($fp) }
      }
    }
  }
  return $files
}

function Find-ExtIdsByDir([string]$targetDir) {
  $normTarget = Normalize-PathKey $targetDir
  $found = New-Object System.Collections.Generic.HashSet[string]
  foreach ($fp in (Get-BrowserPrefFiles)) {
    try {
      $raw = [System.IO.File]::ReadAllText($fp, [System.Text.Encoding]::UTF8)
      if ($raw.IndexOf('extensions', [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }
      $parsed = $false
      try {
        $obj = $raw | ConvertFrom-Json
        if ($obj -and $obj.extensions -and $obj.extensions.settings) {
          $parsed = $true
          foreach ($prop in $obj.extensions.settings.PSObject.Properties) {
            $id = [string]$prop.Name
            $val = $prop.Value
            if ($id -match '^[a-p]{32}$' -and $val -and $val.path) {
              if ((Normalize-PathKey ([string]$val.path)) -eq $normTarget) {
                [void]$found.Add($id.ToLowerInvariant())
              }
            }
          }
        }
      } catch {
        $parsed = $false
      }
      if (-not $parsed) {
        $escapedTarget = $targetDir.Replace('\', '\\')
        if ($raw.IndexOf($escapedTarget, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
          $matches = [regex]::Matches($raw, '"([a-p]{32})"\s*:\s*\{')
          foreach ($m in $matches) {
            $start = $m.Index
            $len = [Math]::Min(6000, $raw.Length - $start)
            $slice = $raw.Substring($start, $len)
            $pm = [regex]::Match($slice, '"path"\s*:\s*"((?:\\.|[^"\\])+)"')
            if ($pm.Success) {
              $candPath = [regex]::Unescape($pm.Groups[1].Value)
              if ((Normalize-PathKey $candPath) -eq $normTarget) {
                [void]$found.Add($m.Groups[1].Value.ToLowerInvariant())
              }
            }
          }
        }
      }
    } catch {}
  }
  return @($found)
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  POE2 Nexus Trade - 开发者模式本地自更新助手注册 (免管理员)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  当前插件目录: $extDir"

$ids = New-Object System.Collections.Generic.List[string]
if ($ExtId -and $ExtId.Trim()) {
  $ids.Add($ExtId.Trim().ToLowerInvariant())
} else {
  Write-Host "  正在自动从 Chrome / Edge 配置读取当前扩展 ID..." -ForegroundColor Yellow
  $detected = Find-ExtIdsByDir $extDir
  foreach ($d in $detected) { $ids.Add($d) }
  if ($ids.Count -gt 0) {
    Write-Host ("  [OK] 已自动识别扩展 ID: " + ($ids -join ', ')) -ForegroundColor Green
  } else {
    Write-Host "  [提示] 未在默认 Chrome/Edge 配置中找到该目录（如使用便携版浏览器请手动粘贴）。" -ForegroundColor Yellow
    $manual = Read-Host "  请在插件控制台「热更新」页复制扩展 ID 粘贴后回车"
    if (-not $manual -or -not $manual.Trim()) {
      Write-Host "  [ERROR] 未输入扩展 ID，已取消。" -ForegroundColor Red
      exit 1
    }
    $ids.Add($manual.Trim().ToLowerInvariant())
  }
}

$origins = @($ids | Sort-Object -Unique | ForEach-Object { "chrome-extension://$_/" })
$manifestObj = [ordered]@{
  name            = 'com.poe2nexus.updater'
  description     = 'POE2 Nexus Trade Dev Auto-Updater'
  path            = $hostCmd
  type            = 'stdio'
  allowed_origins = $origins
}
$jsonText = $manifestObj | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($hostJson, $jsonText, (New-Object System.Text.UTF8Encoding($false)))

& reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.poe2nexus.updater" /ve /t REG_SZ /d "$hostJson" /f | Out-Null
& reg add "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.poe2nexus.updater" /ve /t REG_SZ /d "$hostJson" /f | Out-Null

Write-Host ""
Write-Host "[OK] 注册成功！(仅写入当前用户 HKCU，无需管理员权限)" -ForegroundColor Green
Write-Host "  Host JSON : $hostJson"
Write-Host ("  Allowed ID: " + ($ids -join ', '))
Write-Host ""
Write-Host "现在回到市集页面，在「热更新」页点击「重新检测」即可启用一键/自动整包更新！" -ForegroundColor Cyan
