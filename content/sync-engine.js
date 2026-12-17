/**
 * POE2 Nexus Trade - Favorites & Remote Sync Engine
 * Supports:
 *  - Organizing saved search links & bookmarked items into folders
 *  - Remote Sync via GitHub Gist (PAT + Gist ID) OR WebDAV (Jianguoyun / Nextcloud / Alist)
 *  - 3-way timestamp-based conflict-safe merge
 *  - Local JSON export / import
 */
(() => {
  'use strict';

  const STORAGE_KEY_DATA = 'nexusBookmarksData';
  const STORAGE_KEY_SYNC = 'nexusSyncConfig';

  const DEFAULT_DATA = {
    version: 1,
    updatedAt: 0,
    folders: [{ id: 'default', name: '默认收藏夹', updatedAt: 1 }],
    searches: [], // { id, title, url, folderId, note, createdAt, updatedAt }
    items: []     // { id, name, baseType, priceText, url, metrics, folderId, createdAt, updatedAt }
  };

  const DEFAULT_SYNC = {
    provider: 'gist', // 'gist' | 'webdav'
    gistToken: '',
    gistId: '',
    gistFilename: 'poe2-nexus-bookmarks.json',
    webdavUrl: '',
    webdavUser: '',
    webdavPass: '',
    webdavPath: 'poe2-nexus-bookmarks.json',
    autoSync: false,
    lastSyncAt: 0
  };

  function isExtAlive() {
    try { return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id); } catch (_) { return false; }
  }

  function swFetch(opts) {
    return new Promise((resolve) => {
      if (!isExtAlive()) {
        resolve({ ok: false, error: '扩展已重载，请按 F5 刷新页面' });
        return;
      }
      try {
        chrome.runtime.sendMessage({ action: 'NEXUS_FETCH', ...opts }, (resp) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, status: 0, error: chrome.runtime.lastError.message || '后台网络请求失败' });
            return;
          }
          resolve(resp || { ok: false, error: 'No response from service worker' });
        });
      } catch (_) {
        resolve({ ok: false, error: '扩展已重载，请按 F5 刷新页面' });
      }
    });
  }

  function genId(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizeData(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return structuredClone(DEFAULT_DATA);
    const data = { ...structuredClone(DEFAULT_DATA), ...structuredClone(raw) };
    data.version = Number(data.version) || 1;
    data.updatedAt = Number(data.updatedAt) || 0;
    data.folders = Array.isArray(data.folders) ? data.folders.filter((x) => x && typeof x === 'object' && x.id) : [];
    data.searches = Array.isArray(data.searches) ? data.searches.filter((x) => x && typeof x === 'object' && x.id) : [];
    data.items = Array.isArray(data.items) ? data.items.filter((x) => x && typeof x === 'object' && x.id) : [];
    if (!data.folders.some((f) => f.id === 'default')) {
      data.folders.unshift(structuredClone(DEFAULT_DATA.folders[0]));
    }
    return data;
  }

  function encodeBasicAuth(user, pass) {
    const bytes = new TextEncoder().encode(`${user || ''}:${pass || ''}`);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function responseDetail(resp) {
    if (!resp) return '';
    let text = resp.error || '';
    if (!text && typeof resp.data === 'string') text = resp.data;
    if (!text && resp.data && typeof resp.data === 'object') text = resp.data.message || resp.data.error || '';
    return String(text || '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
  }

  function webDavError(action, resp) {
    const status = Number(resp?.status) || 0;
    if (!status) {
      const detail = resp?.error || '网络请求无响应';
      return new Error(`无法连接 WebDAV：${detail}（请检查地址、服务状态、证书和代理）`);
    }
    if (status === 401 || status === 403) {
      return new Error(`WebDAV 认证失败 (HTTP ${status})，请检查用户名、应用密码和访问权限`);
    }
    const detail = responseDetail(resp);
    return new Error(`WebDAV ${action}失败 (HTTP ${status})${detail ? `：${detail}` : ''}`);
  }

  function parseRemoteBookmarks(raw) {
    if (raw === null || raw === undefined) return null;
    let parsed = raw;
    if (typeof raw === 'string') {
      const text = raw.replace(/^\uFEFF/, '').trim();
      if (!text) return null;
      try {
        parsed = JSON.parse(text);
      } catch (_) {
        throw new Error('远端返回的内容不是有效的收藏 JSON，请检查 WebDAV 地址和文件路径');
      }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
        !['folders', 'searches', 'items'].some((key) => Array.isArray(parsed[key]))) {
      throw new Error('远端收藏文件格式不正确（缺少 folders / searches / items），已停止写入以避免覆盖');
    }
    return normalizeData(parsed);
  }

  class SyncEngine {
    constructor() {
      this.data = structuredClone(DEFAULT_DATA);
      this.syncConfig = { ...DEFAULT_SYNC };
      this._storageListenerBound = false;
    }

    async init() {
      this._bindStorageSync();
      const res = await chrome.storage.local.get([STORAGE_KEY_DATA, STORAGE_KEY_SYNC]);
      if (res[STORAGE_KEY_DATA]) this.data = normalizeData(res[STORAGE_KEY_DATA]);
      if (res[STORAGE_KEY_SYNC]) {
        this.syncConfig = { ...DEFAULT_SYNC, ...res[STORAGE_KEY_SYNC] };
      }
    }

    _bindStorageSync() {
      if (this._storageListenerBound || !isExtAlive() || !chrome.storage?.onChanged) return;
      this._storageListenerBound = true;
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        let dataChanged = false;
        let configChanged = false;
        const dataChange = changes[STORAGE_KEY_DATA];
        if (dataChange) {
          const incoming = normalizeData(dataChange.newValue);
          if (JSON.stringify(incoming) !== JSON.stringify(this.data)) {
            this.data = incoming;
            dataChanged = true;
          }
        }
        const configChange = changes[STORAGE_KEY_SYNC];
        if (configChange) {
          const incoming = { ...DEFAULT_SYNC, ...(configChange.newValue || {}) };
          if (JSON.stringify(incoming) !== JSON.stringify(this.syncConfig)) {
            this.syncConfig = incoming;
            configChanged = true;
          }
        }
        if (dataChanged) {
          const ui = window.NexusHudUI;
          if (ui && typeof ui.onBookmarksChanged === 'function') ui.onBookmarksChanged();
        }
        if (configChanged) {
          const ui = window.NexusHudUI;
          if (ui && typeof ui.onSyncConfigChanged === 'function') ui.onSyncConfigChanged();
        }
      });
    }

    async saveLocal() {
      this.data.updatedAt = Date.now();
      try {
        if (isExtAlive()) await chrome.storage.local.set({ [STORAGE_KEY_DATA]: this.data });
        else window.NexusHudUI?.showToast?.('扩展已重载，请按 F5 刷新页面后再保存');
      } catch (_) {
        window.NexusHudUI?.showToast?.('扩展已重载，请按 F5 刷新页面后再保存');
      }
      if (window.NexusHudUI && typeof window.NexusHudUI.refreshFavPanel === 'function') {
        window.NexusHudUI.refreshFavPanel();
      }
    }

    async saveSyncConfig(cfg) {
      this.syncConfig = { ...this.syncConfig, ...cfg };
      try {
        if (isExtAlive()) await chrome.storage.local.set({ [STORAGE_KEY_SYNC]: this.syncConfig });
      } catch (_) {
        window.NexusHudUI?.showToast?.('扩展已重载，请按 F5 刷新页面后再保存');
      }
    }

    async addFolder(name, parentId = null) {
      const folder = {
        id: genId('fld'),
        name: String(name || '').trim() || '新建文件夹',
        parentId: parentId || null,
        updatedAt: Date.now()
      };
      this.data.folders.push(folder);
      await this.saveLocal();
      return folder;
    }

    async renameFolder(id, newName) {
      if (!id || id === 'default') return;
      const f = this.data.folders.find((x) => x.id === id);
      if (!f) return;
      f.name = String(newName || '').trim() || f.name;
      f.updatedAt = Date.now();
      await this.saveLocal();
    }

    _collectDescendantFolderIds(rootId) {
      const ids = new Set([rootId]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const f of this.data.folders) {
          if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
            ids.add(f.id);
            changed = true;
          }
        }
      }
      return ids;
    }

    async deleteFolder(id) {
      if (!id || id === 'default') return;
      const toRemove = this._collectDescendantFolderIds(id);
      this.data.folders = this.data.folders.filter((f) => !toRemove.has(f.id));
      // Move orphaned links/items safely back to default folder
      const now = Date.now();
      for (const s of this.data.searches) {
        if (toRemove.has(s.folderId)) { s.folderId = 'default'; s.updatedAt = now; }
      }
      for (const it of this.data.items) {
        if (toRemove.has(it.folderId)) { it.folderId = 'default'; it.updatedAt = now; }
      }
      await this.saveLocal();
    }

    async moveFolder(folderId, targetParentId) {
      if (!folderId || folderId === 'default') return false;
      const nextParent = targetParentId || null;
      if (nextParent === folderId) return false;
      if (nextParent && this._collectDescendantFolderIds(folderId).has(nextParent)) return false;
      const f = this.data.folders.find((x) => x.id === folderId);
      if (!f) return false;
      f.parentId = nextParent;
      f.updatedAt = Date.now();
      await this.saveLocal();
      return true;
    }

    async updateSearch(id, patch = {}) {
      const s = this.data.searches.find((x) => x.id === id);
      if (!s) return null;
      if (patch.title !== undefined) s.title = String(patch.title).trim() || s.title;
      if (patch.url !== undefined) s.url = patch.url;
      if (patch.note !== undefined) s.note = patch.note;
      if (patch.folderId !== undefined) s.folderId = patch.folderId || 'default';
      s.updatedAt = Date.now();
      await this.saveLocal();
      return s;
    }

    async deleteSearches(idSet) {
      const set = idSet instanceof Set ? idSet : new Set(idSet);
      this.data.searches = this.data.searches.filter((s) => !set.has(s.id));
      await this.saveLocal();
    }

    async moveSearch(id, targetFolderId = 'default') {
      const s = this.data.searches.find((x) => x.id === id);
      if (!s) return;
      s.folderId = targetFolderId || 'default';
      s.updatedAt = Date.now();
      await this.saveLocal();
    }

    async reorderSearch(sourceId, targetId) {
      if (!sourceId || !targetId || sourceId === targetId) return;
      const srcIdx = this.data.searches.findIndex((x) => x.id === sourceId);
      const tgtIdx = this.data.searches.findIndex((x) => x.id === targetId);
      if (srcIdx < 0 || tgtIdx < 0) return;
      const [moved] = this.data.searches.splice(srcIdx, 1);
      moved.folderId = this.data.searches[tgtIdx >= srcIdx ? tgtIdx - 1 : tgtIdx]?.folderId || moved.folderId;
      const insertAt = this.data.searches.findIndex((x) => x.id === targetId);
      this.data.searches.splice(insertAt >= 0 ? insertAt : tgtIdx, 0, moved);
      moved.updatedAt = Date.now();
      await this.saveLocal();
    }

    async renameItem(id, newName) {
      const it = this.data.items.find((x) => x.id === id);
      if (!it) return;
      it.name = String(newName || '').trim() || it.name;
      it.updatedAt = Date.now();
      await this.saveLocal();
    }

    async deleteItems(idSet) {
      const set = idSet instanceof Set ? idSet : new Set(idSet);
      this.data.items = this.data.items.filter((x) => !set.has(x.id));
      await this.saveLocal();
    }

    async clearItems() {
      this.data.items = [];
      await this.saveLocal();
    }

    async moveItem(id, targetFolderId = 'default') {
      const it = this.data.items.find((x) => x.id === id);
      if (!it) return;
      it.folderId = targetFolderId || 'default';
      it.updatedAt = Date.now();
      await this.saveLocal();
    }

    async saveSearch({ title, url, folderId = 'default', note = '' }) {
      const existing = this.data.searches.find((s) => s.url === url);
      const now = Date.now();
      if (existing) {
        existing.title = title || existing.title;
        existing.folderId = folderId;
        existing.note = note;
        existing.updatedAt = now;
      } else {
        this.data.searches.unshift({
          id: genId('srch'),
          title: title || document.title || 'POE2 搜索',
          url,
          folderId,
          note,
          createdAt: now,
          updatedAt: now
        });
      }
      await this.saveLocal();
      if (this.syncConfig.autoSync) this.syncNow().catch(() => {});
      return this.data.searches[0];
    }

    async deleteSearch(id) {
      this.data.searches = this.data.searches.filter((s) => s.id !== id);
      await this.saveLocal();
    }

    async saveItem({ itemId, name, priceText, url, metrics, folderId = 'default' }) {
      const now = Date.now();
      const idx = this.data.items.findIndex((x) => x.itemId === itemId);
      const rec = {
        id: idx >= 0 ? this.data.items[idx].id : genId('itm'),
        itemId,
        name,
        priceText,
        url: url || window.location.href,
        metrics: metrics || null,
        folderId,
        createdAt: idx >= 0 ? this.data.items[idx].createdAt : now,
        updatedAt: now
      };
      if (idx >= 0) this.data.items[idx] = rec;
      else this.data.items.unshift(rec);
      await this.saveLocal();
      return rec;
    }

    async deleteItem(id) {
      this.data.items = this.data.items.filter((x) => x.id !== id);
      await this.saveLocal();
    }

    /**
     * Timestamp-based merge between local and remote bookmark datasets
     */
    mergeData(local, remote) {
      if (!remote || typeof remote !== 'object') return local;
      const mergeArr = (a = [], b = []) => {
        const map = new Map();
        a.forEach((x) => map.set(x.id, x));
        b.forEach((x) => {
          const cur = map.get(x.id);
          if (!cur || (x.updatedAt || 0) > (cur.updatedAt || 0)) {
            map.set(x.id, x);
          }
        });
        return Array.from(map.values()).sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0));
      };
      return {
        version: 1,
        updatedAt: Date.now(),
        folders: mergeArr(local.folders, remote.folders),
        searches: mergeArr(local.searches, remote.searches),
        items: mergeArr(local.items, remote.items)
      };
    }

    async syncNow() {
      const cfg = this.syncConfig;
      if (cfg.provider === 'gist') return this._syncGitHubGist(cfg);
      if (cfg.provider === 'webdav') return this._syncWebDav(cfg);
      throw new Error(`不支持的同步方式：${cfg.provider || '未设置'}`);
    }

    async _syncGitHubGist(cfg) {
      if (!cfg.gistToken) throw new Error('请先填写 GitHub Personal Access Token (gist 权限)');
      const headers = {
        'Authorization': `Bearer ${cfg.gistToken.trim()}`,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json'
      };
      const filename = cfg.gistFilename || 'poe2-nexus-bookmarks.json';

      // 1. Pull if gistId exists
      let remoteData = null;
      if (cfg.gistId && cfg.gistId.trim()) {
        const getResp = await swFetch({
          url: `https://api.github.com/gists/${cfg.gistId.trim()}`,
          method: 'GET',
          headers
        });
        if (getResp.ok && getResp.data?.files?.[filename]?.content) {
          try { remoteData = JSON.parse(getResp.data.files[filename].content); } catch (_) {}
        }
      }

      // 2. Merge
      if (remoteData) {
        this.data = this.mergeData(this.data, remoteData);
        await this.saveLocal();
      }

      // 3. Push (Create or Patch Gist)
      const body = {
        description: 'POE2 Nexus Trade Bookmarks Sync',
        public: false,
        files: {
          [filename]: { content: JSON.stringify(this.data, null, 2) }
        }
      };

      const isCreate = !cfg.gistId || !cfg.gistId.trim();
      const pushResp = await swFetch({
        url: isCreate ? 'https://api.github.com/gists' : `https://api.github.com/gists/${cfg.gistId.trim()}`,
        method: isCreate ? 'POST' : 'PATCH',
        headers,
        body
      });

      if (!pushResp.ok) {
        throw new Error(`GitHub Gist 同步失败 (HTTP ${pushResp.status}): ${pushResp.error || ''}`);
      }
      const newGistId = pushResp.data?.id || cfg.gistId;
      await this.saveSyncConfig({ gistId: newGistId, lastSyncAt: Date.now() });
      return { ok: true, provider: 'gist', gistId: newGistId, count: this.data.searches.length + this.data.items.length };
    }

    _buildWebDavContext(cfg = this.syncConfig) {
      const rawUrl = String(cfg.webdavUrl || '').trim();
      if (!rawUrl) throw new Error('请先填写 WebDAV 服务器地址');
      let base;
      try {
        base = new URL(rawUrl);
      } catch (_) {
        throw new Error('WebDAV 地址格式无效，请填写完整的 http:// 或 https:// 地址');
      }
      if (base.protocol !== 'http:' && base.protocol !== 'https:') {
        throw new Error('WebDAV 地址仅支持 http:// 或 https://');
      }
      base.hash = '';

      // Keep credentials out of the URL passed to fetch; fetch rejects URLs that
      // embed a username/password. Explicit form fields take precedence.
      let embeddedUser = '';
      let embeddedPass = '';
      try {
        embeddedUser = decodeURIComponent(base.username || '');
        embeddedPass = decodeURIComponent(base.password || '');
      } catch (_) {}
      base.username = '';
      base.password = '';

      const basePath = base.pathname.replace(/\/+$/, '');
      let relPath = String(cfg.webdavPath || 'poe2-nexus-bookmarks.json').trim().replace(/\\/g, '/').replace(/^\/+/, '');
      if (!relPath) relPath = 'poe2-nexus-bookmarks.json';
      let targetUrl;
      if (/\.json$/i.test(basePath)) {
        // A pasted full file URL is used as-is instead of appending the
        // filename a second time.
        targetUrl = base.href;
      } else {
        const encodedPath = relPath.split('/').filter(Boolean).map(encodeURIComponent).join('/');
        base.pathname = `${basePath}/${encodedPath}`.replace(/\/{2,}/g, '/');
        targetUrl = base.href;
      }

      const user = cfg.webdavUser !== undefined && cfg.webdavUser !== '' ? String(cfg.webdavUser) : embeddedUser;
      const pass = cfg.webdavPass !== undefined && cfg.webdavPass !== '' ? String(cfg.webdavPass) : embeddedPass;
      const headers = {};
      if (user || pass) headers.Authorization = `Basic ${encodeBasicAuth(user, pass)}`;
      const collection = new URL(targetUrl);
      collection.pathname = collection.pathname.replace(/[^/]*$/, '');
      return { targetUrl, collectionUrl: collection.href, headers };
    }

    async _webDavFetch(url, opts) {
      let resp = await swFetch({ url, ...opts });
      // A server may redirect http -> https (or add a missing slash) and the
      // browser drops Authorization across origins. Retry once at the final
      // redirected URL with the same credentials.
      if ((resp.status === 401 || resp.status === 403) && resp.url && resp.url !== url) {
        resp = await swFetch({ url: resp.url, ...opts });
      }
      return resp;
    }

    async testWebDav() {
      const { targetUrl, collectionUrl, headers } = this._buildWebDavContext(this.syncConfig);
      const propPayload = '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>';
      const propResp = await this._webDavFetch(collectionUrl, {
        method: 'PROPFIND',
        headers: { ...headers, 'Depth': '0', 'Content-Type': 'application/xml; charset=utf-8' },
        body: propPayload,
        responseType: 'text'
      });
      if (!propResp.status) throw webDavError('连接', propResp);
      if (propResp.status === 401 || propResp.status === 403) throw webDavError('连接', propResp);
      if (propResp.status === 404) {
        throw new Error('WebDAV 目标文件夹不存在 (HTTP 404)，请先在服务器上创建该文件夹，或检查地址和文件路径');
      }
      if (propResp.status === 405 || propResp.status === 501) {
        // Some minimal WebDAV gateways only allow GET/PUT. Fall back to
        // checking whether the target file can be read.
        return this._testWebDavFile(targetUrl, headers);
      }
      if (!propResp.ok) throw webDavError('连接', propResp);
      return { ok: true, message: '连接成功，WebDAV 服务与目标文件夹可访问' };
    }

    async _testWebDavFile(targetUrl, headers) {
      const resp = await this._webDavFetch(targetUrl, { method: 'GET', headers, responseType: 'text' });
      if (!resp.status) throw webDavError('读取', resp);
      if (resp.status === 401 || resp.status === 403) throw webDavError('读取', resp);
      if (resp.status === 404) {
        return { ok: true, exists: false, count: 0, message: '连接成功，远端文件尚不存在，首次同步将创建它' };
      }
      if (!resp.ok) throw webDavError('读取', resp);
      const remote = parseRemoteBookmarks(resp.data);
      if (!remote) return { ok: true, exists: true, count: 0, message: '连接成功，远端文件目前为空' };
      const count = remote.searches.length + remote.items.length;
      return { ok: true, exists: true, count, message: `连接成功，远端已有 ${count} 条收藏` };
    }

    async _syncWebDav(cfg) {
      const { targetUrl, headers } = this._buildWebDavContext(cfg);

      // 1. Pull remote
      const getResp = await this._webDavFetch(targetUrl, { method: 'GET', headers, responseType: 'text' });
      let remoteData = null;
      if (getResp.status === 404) {
        // The file does not exist yet; the first PUT below creates it.
      } else if (!getResp.ok) {
        throw webDavError('读取', getResp);
      } else {
        remoteData = parseRemoteBookmarks(getResp.data);
      }
      if (remoteData) {
        this.data = this.mergeData(this.data, remoteData);
        await this.saveLocal();
      }

      // 2. Push merged
      const writeUrl = getResp.url || targetUrl;
      const putResp = await this._webDavFetch(writeUrl, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(this.data, null, 2),
        responseType: 'text'
      });
      if (!putResp.ok) {
        if (putResp.status === 404 || putResp.status === 409) {
          throw new Error(`WebDAV 写入失败 (HTTP ${putResp.status})：目标文件夹不存在或无权访问，请先在 WebDAV 中创建对应文件夹`);
        }
        throw webDavError('写入', putResp);
      }
      await this.saveSyncConfig({ lastSyncAt: Date.now() });
      return { ok: true, provider: 'webdav', count: this.data.searches.length + this.data.items.length };
    }

    exportJson() {
      return JSON.stringify(this.data, null, 2);
    }

    async importJson(str) {
      const parsed = JSON.parse(str);
      this.data = this.mergeData(this.data, parsed);
      await this.saveLocal();
      return this.data;
    }
  }

  window.NexusSyncEngine = new SyncEngine();
})();
