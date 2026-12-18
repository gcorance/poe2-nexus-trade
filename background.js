'use strict';

/**
 * POE2 Nexus Trade - Background Service Worker (v1.2.0)
 * Handles:
 *  1. CORS-free network proxy (GitHub Raw/API/Gist, WebDAV, poe2db.tw, Custom Update URLs)
 *  2. Remote update checker (update-manifest.json -> GitHub Releases API)
 *  3. Developer-Mode Native Messaging Self-Updater (HKCU, no Admin/UAC) + chrome.runtime.reload()
 */

const ALARM_HOT_UPDATE = 'nexus-hot-update-check';
const DEFAULT_REPO = 'gcorance/poe2-nexus-trade';
const NATIVE_HOST_NAME = 'com.poe2nexus.updater';

const DEFAULT_SETTINGS = {
  lang: 'zh-CN',
  bilingualSearch: true,
  showCardTelemetry: true,
  normalizeQuality20: true,
  hudPosition: { right: 20, top: 82 },
  updateConfig: {
    autoCheck: true,
    autoSelfUpdate: false,
    updateBoth: false,
    intervalHours: 6,
    sourceType: 'github',
    githubRepo: DEFAULT_REPO,
    githubBranch: 'main',
    customManifestUrl: '',
    poe2dbMirror: 'https://poe2db.tw'
  }
};

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(['nexusSettings']);
  if (!existing.nexusSettings) {
    await chrome.storage.local.set({ nexusSettings: DEFAULT_SETTINGS });
  }
  setupUpdateAlarm();
});

chrome.runtime.onStartup.addListener(() => {
  setupUpdateAlarm();
});

async function setupUpdateAlarm() {
  try {
    const { nexusSettings } = await chrome.storage.local.get(['nexusSettings']);
    const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;
    await chrome.alarms.clear(ALARM_HOT_UPDATE);
    if (cfg.autoCheck) {
      const periodInMinutes = Math.max(30, (Number(cfg.intervalHours) || 6) * 60);
      chrome.alarms.create(ALARM_HOT_UPDATE, { periodInMinutes });
    }
  } catch (err) {
    console.warn('[Nexus SW] Failed to configure alarm:', err);
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_HOT_UPDATE) {
    await checkRemoteUpdatesBackground(true);
  }
});

function normalizeGithubRepo(raw) {
  if (!raw) return '';
  return String(raw)
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '')
    .split('/')
    .slice(0, 2)
    .join('/');
}

function buildDefaultFilesMap(repo, branch) {
  const base = `https://raw.githubusercontent.com/${repo}/${branch}/data`;
  const names = [
    'poe2-site-cn.json',
    'poe2-uniques.json',
    'poe2-names.json',
    'poe2-names-tw.json',
    'poe2-stat-cn.json',
    'poe2-tw.json',
    'poe2-classes.json',
    'poe2-pools.json',
    'poe2tiers.json'
  ];
  const files = {};
  for (const fn of names) files[fn] = { url: `${base}/${fn}` };
  return { base, files };
}

async function fetchRemoteManifestSmart(cfg) {
  if (cfg.sourceType === 'custom' && cfg.customManifestUrl) {
    const resp = await fetch(cfg.customManifestUrl.trim(), { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} (${cfg.customManifestUrl.trim()})`);
    return { source: 'custom', data: await resp.json() };
  }

  const repo = normalizeGithubRepo(cfg.githubRepo);
  const branch = (cfg.githubBranch || 'main').trim() || 'main';
  if (!repo || !repo.includes('/')) {
    throw new Error('请输入有效的 GitHub 仓库（如 gcorance/poe2-nexus-trade）');
  }

  // Tier 1: update-manifest.json on branch
  const manifestUrl = `https://raw.githubusercontent.com/${repo}/${branch}/update-manifest.json`;
  const r1 = await fetch(manifestUrl, { cache: 'no-store' });
  if (r1.ok) {
    return { source: 'update-manifest.json', data: await r1.json() };
  }

  // Tier 2: GitHub Releases Latest API
  const relUrl = `https://api.github.com/repos/${repo}/releases/latest`;
  const r2 = await fetch(relUrl, {
    headers: { 'Accept': 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (r2.ok) {
    const rel = await r2.json();
    const tag = String(rel.tag_name || '').replace(/^v/i, '');
    const asset = (rel.assets || []).find((a) => /\.zip$/i.test(a.name || ''));
    const { base, files } = buildDefaultFilesMap(repo, branch);
    return {
      source: 'github-releases',
      data: {
        extensionVersion: tag,
        dataVersion: tag,
        downloadUrl: asset?.browser_download_url || rel.zipball_url || `https://github.com/${repo}/archive/refs/heads/${branch}.zip`,
        changelog: (rel.body || rel.name || '').slice(0, 240),
        dataBaseUrl: base,
        files
      }
    };
  }

  throw new Error(`HTTP 404：仓库 ${repo} (${branch}) 中未找到 update-manifest.json 或 GitHub Release`);
}

function sendNative(payload) {
  return new Promise((resolve) => {
    if (!chrome.runtime || !chrome.runtime.sendNativeMessage) {
      resolve({ ok: false, error: 'nativeMessaging 权限不可用' });
      return;
    }
    try {
      chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, payload, (resp) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, error: chrome.runtime.lastError.message });
        } else {
          resolve(resp || { ok: false, error: '本地助手未返回响应' });
        }
      });
    } catch (err) {
      resolve({ ok: false, error: String(err.message || err) });
    }
  });
}

async function pingNativeUpdater() {
  const res = await sendNative({ action: 'ping' });
  return {
    connected: Boolean(res && res.ok),
    hostVersion: res?.hostVersion || '',
    extDir: res?.extDir || '',
    hasGit: Boolean(res?.hasGit),
    extId: chrome.runtime.id || '',
    error: res?.ok ? null : (res?.error || '未注册本地自更新助手')
  };
}

async function runNativeSelfUpdate(overrideStatus = null) {
  const { nexusSettings, nexusUpdateStatus } = await chrome.storage.local.get(['nexusSettings', 'nexusUpdateStatus']);
  const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;
  const st = overrideStatus || nexusUpdateStatus || await checkRemoteUpdatesBackground(false);
  const repo = normalizeGithubRepo(cfg.githubRepo || DEFAULT_REPO) || DEFAULT_REPO;
  const branch = (cfg.githubBranch || 'main').trim() || 'main';
  const downloadUrl = st?.downloadUrl || `https://github.com/${repo}/archive/refs/heads/${branch}.zip`;

  const res = await sendNative({
    action: 'update',
    downloadUrl,
    repo,
    branch,
    version: st?.remoteExtVersion || ''
  });

  if (!res || !res.ok) {
    return { ok: false, error: res?.error || '本地助手更新失败' };
  }

  chrome.action.setBadgeText({ text: '' });
  await chrome.storage.local.set({
    nexusLastAutoUpdate: {
      version: st?.remoteExtVersion || 'latest',
      method: res.method || 'zip',
      at: Date.now()
    }
  });

  // Schedule extension reload so the newly written files on disk take effect immediately
  setTimeout(() => {
    try { chrome.runtime.reload(); } catch (_) {}
  }, 600);

  return { ok: true, reloading: true, version: st?.remoteExtVersion || 'latest', method: res.method || 'zip' };
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function buildPrefilledUpdaterSetupBat() {
  const extId = (chrome.runtime.id || '').trim().toLowerCase();
  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    'title POE2 Nexus Trade - Register Dev-Mode Auto-Updater (No Admin)',
    `set "EXT_ID=${extId}"`,
    'set "BAT_DIR=%~dp0"',
    'set "TMP_PS1=%TEMP%\\poe2_nexus_reg_%RANDOM%.ps1"',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "$c = [System.IO.File]::ReadAllText(\'%~f0\', [System.Text.Encoding]::UTF8); $m = \'#===PS_\' + \'START===\'; $i = $c.IndexOf($m); [System.IO.File]::WriteAllText($env:TMP_PS1, $c.Substring($i), (New-Object System.Text.UTF8Encoding($true)))"',
    'if "%BAT_DIR:~-1%"=="\\" set "BAT_DIR=%BAT_DIR:~0,-1%"',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%TMP_PS1%"',
    'del /f /q "%TMP_PS1%" >nul 2>&1',
    'pause',
    'exit /b',
    '#===PS_START===',
    '$ExtId = if ($env:EXT_ID) { $env:EXT_ID.Trim() } else { "" }',
    '$BatDir = if ($env:BAT_DIR) { $env:BAT_DIR.Replace([string][char]34, "").Trim().TrimEnd("\\") } else { "" }',
    '$ErrorActionPreference = "Stop"',
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    'Write-Host "============================================================" -ForegroundColor Cyan',
    'Write-Host "  POE2 Nexus Trade - 开发者模式本地自更新助手一键注册" -ForegroundColor Cyan',
    'Write-Host "  (仅写入当前用户 HKCU，无需管理员权限)" -ForegroundColor Cyan',
    'Write-Host "============================================================" -ForegroundColor Cyan',
    'Write-Host "  已自动填入当前扩展 ID: $ExtId"',
    'Write-Host ""',
    'function Find-ExtDirById([string]$id) {',
    '  $roots = @(',
    '    (Join-Path $env:LOCALAPPDATA "Google\\Chrome\\User Data"),',
    '    (Join-Path $env:LOCALAPPDATA "Google\\Chrome Beta\\User Data"),',
    '    (Join-Path $env:LOCALAPPDATA "Google\\Chrome SxS\\User Data"),',
    '    (Join-Path $env:LOCALAPPDATA "Microsoft\\Edge\\User Data"),',
    '    (Join-Path $env:LOCALAPPDATA "Microsoft\\Edge Beta\\User Data"),',
    '    (Join-Path $env:LOCALAPPDATA "Chromium\\User Data"),',
    '    (Join-Path $env:LOCALAPPDATA "BraveSoftware\\Brave-Browser\\User Data")',
    '  )',
    '  foreach ($r in $roots) {',
    '    if (-not (Test-Path -LiteralPath $r)) { continue }',
    '    $dirs = Get-ChildItem -LiteralPath $r -Directory -ErrorAction SilentlyContinue',
    '    foreach ($d in $dirs) {',
    '      foreach ($name in @("Secure Preferences", "Preferences")) {',
    '        $fp = Join-Path $d.FullName $name',
    '        if (-not (Test-Path -LiteralPath $fp)) { continue }',
    '        try {',
    '          $raw = [System.IO.File]::ReadAllText($fp, [System.Text.Encoding]::UTF8)',
    '          if ($raw.IndexOf($id, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }',
    '          $cand = $null',
    '          try {',
    '            $obj = $raw | ConvertFrom-Json',
    '            if ($obj -and $obj.extensions -and $obj.extensions.settings -and $obj.extensions.settings.$id -and $obj.extensions.settings.$id.path) {',
    '              $cand = [string]$obj.extensions.settings.$id.path',
    '            }',
    '          } catch {}',
    '          if (-not $cand) {',
    '            $m = [regex]::Match($raw, \'"\' + [regex]::Escape($id) + \'"\\s*:\\s*\\{\')',
    '            if ($m.Success) {',
    '              $slice = $raw.Substring($m.Index, [Math]::Min(6000, $raw.Length - $m.Index))',
    '              $pm = [regex]::Match($slice, \'"path"\\s*:\\s*"((?:\\\\.|[^"\\\\])+)"\')',
    '              if ($pm.Success) { $cand = [regex]::Unescape($pm.Groups[1].Value) }',
    '            }',
    '          }',
    '          if ($cand -and (Test-Path -LiteralPath (Join-Path $cand "native-updater\\nexus_updater_host.cmd"))) {',
    '            return $cand',
    '          }',
    '        } catch {}',
    '      }',
    '    }',
    '  }',
    '  return $null',
    '}',
    '$extDir = $null',
    'if ($BatDir -and (Test-Path -LiteralPath (Join-Path $BatDir "native-updater\\nexus_updater_host.cmd"))) {',
    '  $extDir = $BatDir.TrimEnd("\\")',
    '}',
    'if (-not $extDir -and $ExtId) {',
    '  Write-Host "  正在自动从 Chrome / Edge 配置读取插件本地目录..." -ForegroundColor Yellow',
    '  $extDir = Find-ExtDirById $ExtId',
    '  if ($extDir) { Write-Host "  [OK] 已自动识别插件目录: $extDir" -ForegroundColor Green }',
    '}',
    'if (-not $extDir) {',
    '  Write-Host "  [提示] 未在默认 Chrome/Edge 配置中定位到目录（如使用便携版浏览器请手动指定）。" -ForegroundColor Yellow',
    '  $extDir = Read-Host "  请将解压加载插件的文件夹拖入本窗口（或粘贴路径）后回车"',
    '}',
    '$extDir = ($extDir -replace \'"\', "").Trim().TrimEnd("\\")',
    '$hostCmd = Join-Path $extDir "native-updater\\nexus_updater_host.cmd"',
    '$hostJson = Join-Path $extDir "native-updater\\com.poe2nexus.updater.json"',
    'if (-not (Test-Path -LiteralPath $hostCmd)) {',
    '  Write-Host "[ERROR] 未找到 $hostCmd ，请确认目录是否为新版插件根目录。" -ForegroundColor Red',
    '  exit 1',
    '}',
    '$obj = [ordered]@{ name="com.poe2nexus.updater"; description="POE2 Nexus Trade Dev Auto-Updater"; path=$hostCmd; type="stdio"; allowed_origins=@("chrome-extension://" + $ExtId.Trim().ToLower() + "/") }',
    '$jsonText = $obj | ConvertTo-Json -Depth 4',
    '[System.IO.File]::WriteAllText($hostJson, $jsonText, (New-Object System.Text.UTF8Encoding($false)))',
    '& reg add "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\com.poe2nexus.updater" /ve /t REG_SZ /d "$hostJson" /f | Out-Null',
    '& reg add "HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\com.poe2nexus.updater" /ve /t REG_SZ /d "$hostJson" /f | Out-Null',
    'Write-Host ""',
    'Write-Host "[OK] 注册完成！回到市集页面点击「重新检测」即可启用一键/自动整包更新。" -ForegroundColor Green',
    'Write-Host "  本地目录 : $extDir"',
    'Write-Host "  Host JSON: $hostJson"'
  ];
  const content = lines.join('\r\n') + '\r\n';
  const bytes = new TextEncoder().encode(content);
  return {
    filename: 'register-poe2-nexus-updater.bat',
    dataUrl: `data:application/octet-stream;base64,${bytesToBase64(bytes)}`
  };
}

async function checkRemoteUpdatesBackground(allowAutoApply = false) {
  const { nexusSettings } = await chrome.storage.local.get(['nexusSettings']);
  const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;

  try {
    const { source, data: remote } = await fetchRemoteManifestSmart(cfg);
    const localExtVer = chrome.runtime.getManifest().version;
    let { nexusDataVersion: localDataVer } = await chrome.storage.local.get(['nexusDataVersion']);
    if (!localDataVer) {
      try {
        const manifestResp = await fetch(chrome.runtime.getURL('data/manifest-data.json'), { cache: 'no-store' });
        if (manifestResp.ok) localDataVer = String((await manifestResp.json()).dataVersion || '');
      } catch (_) {}
    }
    if (!localDataVer) localDataVer = '2026.12.16.4';

    const remoteExtVer = remote.extensionVersion || localExtVer;
    const remoteDataVer = remote.dataVersion || localDataVer;
    const hasExtUpdate = compareSemver(remoteExtVer, localExtVer) > 0;
    const hasDataUpdate = Boolean(remote.dataVersion && compareSemver(remote.dataVersion, localDataVer) > 0);

    const status = {
      checkedAt: Date.now(),
      resolvedFrom: source,
      remoteExtVersion: remoteExtVer,
      localExtVersion: localExtVer,
      hasExtUpdate,
      remoteDataVersion: remoteDataVer,
      localDataVersion: localDataVer,
      hasDataUpdate,
      downloadUrl: remote.downloadUrl || '',
      changelog: remote.changelog || '',
      dataBaseUrl: remote.dataBaseUrl || '',
      files: remote.files || {},
      error: null
    };
    await chrome.storage.local.set({ nexusUpdateStatus: status });

    if (status.hasExtUpdate || status.hasDataUpdate) {
      chrome.action.setBadgeText({ text: 'NEW' });
      chrome.action.setBadgeBackgroundColor({ color: '#00d2ff' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }

    // If user enabled automatic background self-update in Developer Mode & host is connected
    if (allowAutoApply && hasExtUpdate && cfg.autoSelfUpdate) {
      const ping = await pingNativeUpdater();
      if (ping.connected) {
        await runNativeSelfUpdate(status);
      }
    }

    return status;
  } catch (err) {
    const errStatus = { checkedAt: Date.now(), error: String(err.message || err) };
    await chrome.storage.local.set({ nexusUpdateStatus: errStatus });
    return errStatus;
  }
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.action) return false;

  if (msg.action === 'NEXUS_FETCH') {
    const { url, method = 'GET', headers = {}, body = undefined, responseType = 'json' } = msg;
    fetch(url, {
      method,
      headers,
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
      cache: 'no-store'
    })
      .then(async (resp) => {
        const text = await resp.text();
        let data = text;
        if (responseType === 'json' && text) {
          try { data = JSON.parse(text); } catch (_) {}
        }
        sendResponse({
          ok: resp.ok,
          status: resp.status,
          statusText: resp.statusText,
          data,
          url: resp.url || url,
          redirected: Boolean(resp.redirected)
        });
      })
      .catch((err) => {
        sendResponse({ ok: false, status: 0, error: String(err.message || err) });
      });
    return true;
  }

  if (msg.action === 'NEXUS_CHECK_UPDATE') {
    checkRemoteUpdatesBackground(false)
      .then((status) => sendResponse({ ok: true, status }))
      .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }

  if (msg.action === 'NEXUS_PING_NATIVE_UPDATER') {
    pingNativeUpdater()
      .then((info) => sendResponse({ ok: true, info }))
      .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }

  if (msg.action === 'NEXUS_RUN_NATIVE_UPDATE') {
    runNativeSelfUpdate()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }

  if (msg.action === 'NEXUS_DOWNLOAD_UPDATER_SETUP') {
    const { filename, dataUrl } = buildPrefilledUpdaterSetupBat();
    chrome.downloads.download({
      url: dataUrl,
      filename,
      saveAs: false,
      conflictAction: 'overwrite'
    }, (downloadId) => {
      if (chrome.runtime.lastError || !downloadId) {
        sendResponse({ ok: false, error: chrome.runtime.lastError?.message || '下载失败' });
        return;
      }
      const onChanged = (delta) => {
        if (delta.id !== downloadId) return;
        if (delta.state && (delta.state.current === 'complete' || delta.state.current === 'interrupted')) {
          chrome.downloads.onChanged.removeListener(onChanged);
          if (delta.state.current === 'complete') {
            try { chrome.downloads.show(downloadId); } catch (_) {}
          }
        }
      };
      chrome.downloads.onChanged.addListener(onChanged);
      sendResponse({ ok: true, downloadId, filename });
    });
    return true;
  }

  if (msg.action === 'NEXUS_REFRESH_ALARM') {
    setupUpdateAlarm().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.action === 'NEXUS_DOWNLOAD_UPDATE') {
    const { url, filename } = msg;
    if (!url) {
      sendResponse({ ok: false, error: 'Missing download URL' });
      return false;
    }
    chrome.downloads.download({
      url,
      filename: filename || 'poe2-nexus-trade-update.zip',
      saveAs: true
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        sendResponse({ ok: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ ok: true, downloadId });
      }
    });
    return true;
  }

  return false;
});
