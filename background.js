'use strict';

/**
 * POE2 Nexus Trade - Background Service Worker (v1.1.3)
 * Handles:
 *  1. CORS-free network proxy (GitHub Raw/API/Gist, WebDAV, poe2db.tw, Custom Update URLs)
 *  2. Smart 3-tier Hot-Update checker:
 *     update-manifest.json -> updates.xml -> GitHub Releases API
 *  3. Auto-Update Interception Diagnostics (chrome.management + requestUpdateCheck)
 *     & User-Consented Windows Registry Policy Script Generator (.bat UAC / .reg / uninstall)
 */

const ALARM_HOT_UPDATE = 'nexus-hot-update-check';
const DEFAULT_REPO = 'gcorance/poe2-nexus-trade';

const DEFAULT_SETTINGS = {
  lang: 'zh-CN',
  bilingualSearch: true,
  showCardTelemetry: true,
  normalizeQuality20: true,
  hudPosition: { right: 20, top: 82 },
  updateConfig: {
    autoCheck: true,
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
    await checkRemoteUpdatesBackground();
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

function isValidExtId(id) {
  return typeof id === 'string' && /^[a-p]{32}$/.test(id.trim());
}

function buildDefaultFilesMap(repo, branch) {
  const base = `https://raw.githubusercontent.com/${repo}/${branch}/data`;
  const names = [
    'poe2-names.json',
    'poe2-names-tw.json',
    'poe2-stat-cn.json',
    'poe2-tw.json',
    'poe2-classes.json',
    'poe2-pools.json',
    'poe2tiers.json',
    'poe2-site-cn.json',
    'poe2-uniques.json'
  ];
  const files = {};
  for (const fn of names) files[fn] = { url: `${base}/${fn}` };
  return { base, files };
}

async function fetchUpdatesXmlMeta(repo, branch) {
  if (!repo || !repo.includes('/')) return null;
  const xmlUrl = `https://raw.githubusercontent.com/${repo}/${branch}/updates.xml`;
  try {
    const resp = await fetch(xmlUrl, { cache: 'no-store' });
    if (!resp.ok) return null;
    const xml = await resp.text();
    const appidMatch = xml.match(/appid=['"]([^'"]+)['"]/i);
    const verMatch = xml.match(/version=['"]([^'"]+)['"]/i);
    const urlMatch = xml.match(/codebase=['"]([^'"]+)['"]/i);
    const rawId = appidMatch ? appidMatch[1].trim().toLowerCase() : '';
    return {
      xmlUrl,
      appId: isValidExtId(rawId) ? rawId : '',
      version: verMatch ? verMatch[1].trim() : '',
      codebase: urlMatch ? urlMatch[1].trim() : ''
    };
  } catch (_) {
    return null;
  }
}

async function fetchRemoteManifestSmart(cfg) {
  // Custom direct URL mode
  if (cfg.sourceType === 'custom' && cfg.customManifestUrl) {
    const resp = await fetch(cfg.customManifestUrl.trim(), { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} (${cfg.customManifestUrl.trim()})`);
    const data = await resp.json();
    return { source: 'custom', data, xmlMeta: null };
  }

  // GitHub mode with 3-tier resilient fallback
  const repo = normalizeGithubRepo(cfg.githubRepo);
  const branch = (cfg.githubBranch || 'main').trim();
  if (!repo || !repo.includes('/')) {
    throw new Error('请输入有效的 GitHub 仓库（如 gcorance/poe2-nexus-trade）');
  }

  const xmlMetaPromise = fetchUpdatesXmlMeta(repo, branch);

  // Tier 1: update-manifest.json on branch
  const manifestUrl = `https://raw.githubusercontent.com/${repo}/${branch}/update-manifest.json`;
  const r1 = await fetch(manifestUrl, { cache: 'no-store' });
  if (r1.ok) {
    const data = await r1.json();
    const xmlMeta = await xmlMetaPromise;
    return { source: 'update-manifest.json', data, xmlMeta };
  }

  // Tier 2: updates.xml (Chrome CRX gupdate XML) on branch
  const xmlMeta = await xmlMetaPromise;
  if (xmlMeta && (xmlMeta.version || xmlMeta.codebase)) {
    const { base, files } = buildDefaultFilesMap(repo, branch);
    return {
      source: 'updates.xml',
      xmlMeta,
      data: {
        extensionVersion: xmlMeta.version || '',
        dataVersion: '',
        downloadUrl: xmlMeta.codebase || `https://github.com/${repo}/releases/latest`,
        changelog: '从 updates.xml 检测到最新版本',
        dataBaseUrl: base,
        files
      }
    };
  }

  // Tier 3: GitHub Releases Latest API
  const relUrl = `https://api.github.com/repos/${repo}/releases/latest`;
  const r3 = await fetch(relUrl, {
    headers: { 'Accept': 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (r3.ok) {
    const rel = await r3.json();
    const tag = String(rel.tag_name || '').replace(/^v/i, '');
    const asset = (rel.assets || []).find((a) => /\.(crx|zip)$/i.test(a.name || ''));
    const { base, files } = buildDefaultFilesMap(repo, branch);
    return {
      source: 'github-releases',
      xmlMeta,
      data: {
        extensionVersion: tag,
        dataVersion: tag,
        downloadUrl: asset?.browser_download_url || rel.zipball_url || rel.html_url || '',
        changelog: (rel.body || rel.name || '').slice(0, 240),
        dataBaseUrl: base,
        files
      }
    };
  }

  throw new Error(`HTTP 404：仓库 ${repo} (${branch}) 中未找到 update-manifest.json、updates.xml 或 GitHub Release（请确认仓库为 Public 且已推送文件或 Release）`);
}

function getSelfExtensionInfo() {
  return new Promise((resolve) => {
    if (!chrome.management || !chrome.management.getSelf) {
      resolve({ installType: 'unknown', updateUrl: chrome.runtime.getManifest().update_url || '' });
      return;
    }
    try {
      chrome.management.getSelf((info) => {
        if (chrome.runtime.lastError || !info) {
          resolve({ installType: 'unknown', updateUrl: chrome.runtime.getManifest().update_url || '' });
        } else {
          resolve(info);
        }
      });
    } catch (_) {
      resolve({ installType: 'unknown', updateUrl: chrome.runtime.getManifest().update_url || '' });
    }
  });
}

function runNativeUpdateCheck() {
  return new Promise((resolve) => {
    if (!chrome.runtime || !chrome.runtime.requestUpdateCheck) {
      resolve({ status: 'unsupported', version: '', error: 'requestUpdateCheck unavailable' });
      return;
    }
    try {
      chrome.runtime.requestUpdateCheck((status, details) => {
        if (chrome.runtime.lastError) {
          resolve({ status: 'error', version: '', error: chrome.runtime.lastError.message });
        } else {
          resolve({ status: status || 'no_update', version: details?.version || '', error: null });
        }
      });
    } catch (err) {
      resolve({ status: 'error', version: '', error: String(err.message || err) });
    }
  });
}

async function diagnoseAutoUpdateStatus(cfg, options = {}) {
  const repo = normalizeGithubRepo(cfg?.githubRepo || DEFAULT_REPO) || DEFAULT_REPO;
  const branch = (cfg?.githubBranch || 'main').trim() || 'main';
  const manifest = chrome.runtime.getManifest();
  const updateXmlUrl = manifest.update_url || `https://raw.githubusercontent.com/${repo}/${branch}/updates.xml`;

  const selfInfo = await getSelfExtensionInfo();
  const installType = selfInfo.installType || 'unknown';
  const currentExtId = chrome.runtime.id || '';
  const expectedAppId = isValidExtId(options.expectedAppId) ? options.expectedAppId : currentExtId;
  const appIdMatches = !options.expectedAppId || !isValidExtId(options.expectedAppId) || options.expectedAppId === currentExtId;

  const isEdge = /Edg\//i.test(self.navigator?.userAgent || '');
  const browserBrand = isEdge ? 'edge' : 'chrome';

  let nativeCheck = null;
  if (options.runNativeCheck) {
    nativeCheck = await runNativeUpdateCheck();
  }

  const isPolicyManaged = installType === 'admin' && appIdMatches;
  let isBlocked = false;
  let blockReason = null;
  let blockMessage = '已由浏览器注册表策略托管，整包自动更新正常生效。';

  if (installType === 'development') {
    isBlocked = true;
    blockReason = 'unpacked_dev_mode';
    blockMessage = '当前为「开发者解压模式」，Chrome/Edge 会直接拦截 update_url 整包自动更新。';
  } else if (installType !== 'admin') {
    isBlocked = true;
    blockReason = 'missing_windows_policy';
    blockMessage = '未检测到 Windows 浏览器企业策略（ExtensionInstallForcelist），非商店 CRX 自动更新会被浏览器拦截。';
  } else if (!appIdMatches) {
    isBlocked = true;
    blockReason = 'appid_mismatch';
    blockMessage = `当前已安装扩展 ID (${currentExtId}) 与仓库签名 CRX (${expectedAppId}) 不一致，需写入注册表策略以切换至签名自动更新版。`;
  } else if (nativeCheck && (nativeCheck.status === 'error' || (options.hasExtUpdate && nativeCheck.status === 'no_update'))) {
    isBlocked = true;
    blockReason = 'update_check_blocked';
    blockMessage = `浏览器原生更新检查未获取到新版本（${nativeCheck.error || nativeCheck.status}），可能被策略或网络拦截。`;
  }

  return {
    installType,
    isPolicyManaged,
    isBlocked,
    blockReason,
    blockMessage,
    browserBrand,
    currentExtId,
    expectedAppId,
    hasSignedAppId: isValidExtId(options.expectedAppId),
    updateXmlUrl,
    repo,
    branch,
    nativeCheck
  };
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function encodeUtf8Base64(str) {
  const bytes = new TextEncoder().encode(str);
  return bytesToBase64(bytes);
}

function encodeUtf16LeBomBase64(str) {
  const crlf = str.replace(/\r?\n/g, '\r\n');
  const bytes = new Uint8Array(2 + crlf.length * 2);
  bytes[0] = 0xff;
  bytes[1] = 0xfe;
  for (let i = 0; i < crlf.length; i++) {
    const code = crlf.charCodeAt(i);
    bytes[2 + i * 2] = code & 0xff;
    bytes[2 + i * 2 + 1] = (code >> 8) & 0xff;
  }
  return bytesToBase64(bytes);
}

function buildPolicyScriptPayload({ format = 'bat', target = 'both', appid, repo, updateXmlUrl }) {
  const safeRepo = normalizeGithubRepo(repo || DEFAULT_REPO) || DEFAULT_REPO;
  const safeAppId = isValidExtId(appid) ? appid : (chrome.runtime.id || 'REPLACE_WITH_YOUR_32_CHAR_EXTENSION_ID');
  const safeXmlUrl = updateXmlUrl || `https://raw.githubusercontent.com/${safeRepo}/main/updates.xml`;
  const forceVal = `${safeAppId};${safeXmlUrl}`;

  const doChrome = target === 'both' || target === 'chrome';
  const doEdge = target === 'both' || target === 'edge';

  if (format === 'uninstall') {
    const lines = ['Windows Registry Editor Version 5.00', ''];
    if (doChrome) {
      lines.push(
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallForcelist]',
        '"9902"=-',
        ''
      );
    }
    if (doEdge) {
      lines.push(
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallForcelist]',
        '"9902"=-',
        ''
      );
    }
    const content = lines.join('\n');
    return {
      filename: 'poe2-nexus-uninstall-policy.reg',
      dataUrl: `data:application/octet-stream;base64,${encodeUtf16LeBomBase64(content)}`,
      appid: safeAppId,
      updateXmlUrl: safeXmlUrl
    };
  }

  if (format === 'reg') {
    const lines = ['Windows Registry Editor Version 5.00', ''];
    if (doChrome) {
      lines.push(
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallForcelist]',
        `"9902"="${forceVal}"`,
        '',
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallSources]',
        `"9901"="https://github.com/${safeRepo}/*"`,
        `"9902"="https://raw.githubusercontent.com/${safeRepo}/*"`,
        ''
      );
    }
    if (doEdge) {
      lines.push(
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallForcelist]',
        `"9902"="${forceVal}"`,
        '',
        '[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallSources]',
        `"9901"="https://github.com/${safeRepo}/*"`,
        `"9902"="https://raw.githubusercontent.com/${safeRepo}/*"`,
        ''
      );
    }
    const content = lines.join('\n');
    return {
      filename: 'poe2-nexus-enable-autoupdate.reg',
      dataUrl: `data:application/octet-stream;base64,${encodeUtf16LeBomBase64(content)}`,
      appid: safeAppId,
      updateXmlUrl: safeXmlUrl
    };
  }

  // Default: Self-elevating Windows UAC .bat script (zero manual editing)
  const batLines = [
    '@echo off',
    'chcp 65001 >nul',
    'title POE2 Nexus Trade - Auto-Update Policy Installer',
    'net session >nul 2>&1',
    'if %errorlevel% neq 0 (',
    '  echo [Nexus] Requesting Administrator privileges via UAC...',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"',
    '  exit /b',
    ')',
    'echo ============================================================',
    'echo   POE2 Nexus Trade - Windows Auto-Update Policy Enabler',
    'echo ============================================================',
    `echo   Repo   : ${safeRepo}`,
    `echo   App ID : ${safeAppId}`,
    `echo   XML    : ${safeXmlUrl}`,
    'echo.',
    ''
  ];

  if (doChrome) {
    batLines.push(
      'echo [1/2] Applying Google Chrome auto-update policy...',
      `reg add "HKLM\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallForcelist" /v "9902" /t REG_SZ /d "${forceVal}" /f >nul`,
      `reg add "HKLM\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallSources" /v "9901" /t REG_SZ /d "https://github.com/${safeRepo}/*" /f >nul`,
      `reg add "HKLM\\SOFTWARE\\Policies\\Google\\Chrome\\ExtensionInstallSources" /v "9902" /t REG_SZ /d "https://raw.githubusercontent.com/${safeRepo}/*" /f >nul`,
      'if %errorlevel% equ 0 (echo   [OK] Chrome policy written.) else (echo   [WARN] Chrome policy write failed.)',
      ''
    );
  }

  if (doEdge) {
    batLines.push(
      'echo [2/2] Applying Microsoft Edge auto-update policy...',
      `reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallForcelist" /v "9902" /t REG_SZ /d "${forceVal}" /f >nul`,
      `reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallSources" /v "9901" /t REG_SZ /d "https://github.com/${safeRepo}/*" /f >nul`,
      `reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge\\ExtensionInstallSources" /v "9902" /t REG_SZ /d "https://raw.githubusercontent.com/${safeRepo}/*" /f >nul`,
      'if %errorlevel% equ 0 (echo   [OK] Edge policy written.) else (echo   [WARN] Edge policy write failed.)',
      ''
    );
  }

  batLines.push(
    'echo.',
    'echo ============================================================',
    'echo   DONE! Please restart Chrome/Edge (or open chrome://policy',
    'echo   and click "Reload policies") to activate auto-updates.',
    'echo ============================================================',
    'pause'
  );

  const content = batLines.join('\r\n') + '\r\n';
  return {
    filename: 'poe2-nexus-enable-autoupdate.bat',
    dataUrl: `data:application/octet-stream;base64,${encodeUtf8Base64(content)}`,
    appid: safeAppId,
    updateXmlUrl: safeXmlUrl
  };
}

function downloadAndReveal(url, filename, saveAs = false) {
  return new Promise((resolve) => {
    chrome.downloads.download({
      url,
      filename,
      saveAs,
      conflictAction: 'overwrite'
    }, (downloadId) => {
      if (chrome.runtime.lastError || !downloadId) {
        resolve({ ok: false, error: chrome.runtime.lastError?.message || 'Download failed' });
        return;
      }
      // Reveal in Explorer as soon as download completes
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
      resolve({ ok: true, downloadId, filename });
    });
  });
}

async function checkRemoteUpdatesBackground() {
  const { nexusSettings } = await chrome.storage.local.get(['nexusSettings']);
  const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;

  try {
    const { source, data: remote, xmlMeta } = await fetchRemoteManifestSmart(cfg);
    const localExtVer = chrome.runtime.getManifest().version;
    const { nexusDataVersion = '2026.12.15.3' } = await chrome.storage.local.get(['nexusDataVersion']);

    const remoteExtVer = remote.extensionVersion || localExtVer;
    const remoteDataVer = remote.dataVersion || nexusDataVersion;
    const hasExtUpdate = compareSemver(remoteExtVer, localExtVer) > 0;

    const autoUpdateDiag = await diagnoseAutoUpdateStatus(cfg, {
      expectedAppId: remote.appId || xmlMeta?.appId || '',
      hasExtUpdate,
      runNativeCheck: hasExtUpdate
    });

    const status = {
      checkedAt: Date.now(),
      resolvedFrom: source,
      remoteExtVersion: remoteExtVer,
      localExtVersion: localExtVer,
      hasExtUpdate,
      remoteDataVersion: remoteDataVer,
      localDataVersion: nexusDataVersion,
      hasDataUpdate: Boolean(remote.dataVersion && remote.dataVersion !== nexusDataVersion),
      downloadUrl: remote.downloadUrl || '',
      changelog: remote.changelog || '',
      dataBaseUrl: remote.dataBaseUrl || '',
      files: remote.files || {},
      autoUpdateDiag,
      error: null
    };
    await chrome.storage.local.set({ nexusUpdateStatus: status });

    if (status.hasExtUpdate || status.hasDataUpdate) {
      chrome.action.setBadgeText({ text: 'NEW' });
      chrome.action.setBadgeBackgroundColor({ color: autoUpdateDiag.isBlocked ? '#f59e0b' : '#00d2ff' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
    return status;
  } catch (err) {
    const autoUpdateDiag = await diagnoseAutoUpdateStatus(cfg, {});
    const errStatus = { checkedAt: Date.now(), autoUpdateDiag, error: String(err.message || err) };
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
        sendResponse({ ok: resp.ok, status: resp.status, statusText: resp.statusText, data });
      })
      .catch((err) => {
        sendResponse({ ok: false, status: 0, error: String(err.message || err) });
      });
    return true;
  }

  if (msg.action === 'NEXUS_CHECK_UPDATE') {
    checkRemoteUpdatesBackground()
      .then((status) => sendResponse({ ok: true, status }))
      .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }

  if (msg.action === 'NEXUS_GET_AUTO_UPDATE_DIAG') {
    (async () => {
      const { nexusSettings, nexusUpdateStatus } = await chrome.storage.local.get(['nexusSettings', 'nexusUpdateStatus']);
      const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;
      const expectedAppId = nexusUpdateStatus?.autoUpdateDiag?.hasSignedAppId
        ? nexusUpdateStatus.autoUpdateDiag.expectedAppId
        : '';
      const diag = await diagnoseAutoUpdateStatus(cfg, {
        expectedAppId,
        hasExtUpdate: Boolean(nexusUpdateStatus?.hasExtUpdate)
      });
      sendResponse({ ok: true, diag });
    })().catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }

  if (msg.action === 'NEXUS_TRIGGER_NATIVE_UPDATE') {
    (async () => {
      const { nexusSettings, nexusUpdateStatus } = await chrome.storage.local.get(['nexusSettings', 'nexusUpdateStatus']);
      const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;
      const expectedAppId = nexusUpdateStatus?.autoUpdateDiag?.hasSignedAppId
        ? nexusUpdateStatus.autoUpdateDiag.expectedAppId
        : '';
      const diag = await diagnoseAutoUpdateStatus(cfg, {
        expectedAppId,
        hasExtUpdate: Boolean(nexusUpdateStatus?.hasExtUpdate),
        runNativeCheck: true
      });
      sendResponse({ ok: true, diag });
    })().catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }

  if (msg.action === 'NEXUS_APPLY_POLICY_SCRIPT') {
    (async () => {
      const { nexusSettings, nexusUpdateStatus } = await chrome.storage.local.get(['nexusSettings', 'nexusUpdateStatus']);
      const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;
      const repo = normalizeGithubRepo(cfg.githubRepo || DEFAULT_REPO) || DEFAULT_REPO;
      const branch = (cfg.githubBranch || 'main').trim() || 'main';
      const xmlMeta = await fetchUpdatesXmlMeta(repo, branch);
      const appid = msg.appid || xmlMeta?.appId || nexusUpdateStatus?.autoUpdateDiag?.expectedAppId || chrome.runtime.id;
      const updateXmlUrl = `https://raw.githubusercontent.com/${repo}/${branch}/updates.xml`;

      const payload = buildPolicyScriptPayload({
        format: msg.format || 'bat',
        target: msg.target || 'both',
        appid,
        repo,
        updateXmlUrl
      });

      const dl = await downloadAndReveal(payload.dataUrl, payload.filename, false);
      sendResponse({
        ...dl,
        appid: payload.appid,
        updateXmlUrl: payload.updateXmlUrl,
        format: msg.format || 'bat',
        target: msg.target || 'both'
      });
    })().catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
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
