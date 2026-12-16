'use strict';

/**
 * POE2 Nexus Trade - Background Service Worker
 * Handles:
 *  1. CORS-free network requests (GitHub Raw/API/Gist, WebDAV, poe2db.tw, Custom Update URLs)
 *  2. Periodic background hot-update checks via chrome.alarms
 *  3. One-click extension release package download via chrome.downloads
 */

const ALARM_HOT_UPDATE = 'nexus-hot-update-check';
const DEFAULT_SETTINGS = {
  lang: 'zh-CN',           // 'zh-CN' | 'zh-TW' | 'en'
  bilingualSearch: true,   // Allow both Chinese & English search in dropdowns
  showCardTelemetry: true, // Inject no-socket DPS/DPH/Res/Def chips on item cards
  normalizeQuality20: true,// Show @20% quality projection alongside current quality
  hudPosition: { right: 20, top: 82 },
  updateConfig: {
    autoCheck: true,
    intervalHours: 6,
    sourceType: 'github',  // 'github' | 'custom'
    githubRepo: '',        // e.g. 'username/poe2-nexus-trade'
    githubBranch: 'main',
    customManifestUrl: '', // e.g. 'https://example.com/poe2-nexus/update-manifest.json'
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

async function checkRemoteUpdatesBackground() {
  const { nexusSettings } = await chrome.storage.local.get(['nexusSettings']);
  const cfg = nexusSettings?.updateConfig || DEFAULT_SETTINGS.updateConfig;
  const manifestUrl = resolveManifestUrl(cfg);
  if (!manifestUrl) return null;

  try {
    const resp = await fetch(manifestUrl, { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const remote = await resp.json();
    const localExtVer = chrome.runtime.getManifest().version;
    const { nexusDataVersion = '2026.12.15.1' } = await chrome.storage.local.get(['nexusDataVersion']);

    const status = {
      checkedAt: Date.now(),
      remoteExtVersion: remote.extensionVersion || localExtVer,
      localExtVersion: localExtVer,
      hasExtUpdate: compareSemver(remote.extensionVersion || localExtVer, localExtVer) > 0,
      remoteDataVersion: remote.dataVersion || nexusDataVersion,
      localDataVersion: nexusDataVersion,
      hasDataUpdate: Boolean(remote.dataVersion && remote.dataVersion !== nexusDataVersion),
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
    return status;
  } catch (err) {
    const errStatus = { checkedAt: Date.now(), error: String(err.message || err) };
    await chrome.storage.local.set({ nexusUpdateStatus: errStatus });
    return errStatus;
  }
}

function resolveManifestUrl(cfg) {
  if (!cfg) return '';
  if (cfg.sourceType === 'custom' && cfg.customManifestUrl) {
    return cfg.customManifestUrl.trim();
  }
  if (cfg.sourceType === 'github' && cfg.githubRepo) {
    const repo = cfg.githubRepo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
    const branch = (cfg.githubBranch || 'main').trim();
    if (repo.includes('/')) {
      return `https://raw.githubusercontent.com/${repo}/${branch}/update-manifest.json`;
    }
  }
  return '';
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
          try { data = JSON.parse(text); } catch (_) { /* keep text */ }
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
