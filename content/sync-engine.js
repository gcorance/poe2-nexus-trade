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

  class SyncEngine {
    constructor() {
      this.data = structuredClone(DEFAULT_DATA);
      this.syncConfig = { ...DEFAULT_SYNC };
    }

    async init() {
      const res = await chrome.storage.local.get([STORAGE_KEY_DATA, STORAGE_KEY_SYNC]);
      if (res[STORAGE_KEY_DATA]) {
        this.data = { ...structuredClone(DEFAULT_DATA), ...res[STORAGE_KEY_DATA] };
      }
      if (res[STORAGE_KEY_SYNC]) {
        this.syncConfig = { ...DEFAULT_SYNC, ...res[STORAGE_KEY_SYNC] };
      }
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
      if (cfg.provider === 'gist') {
        return this._syncGitHubGist(cfg);
      }
      return this._syncWebDav(cfg);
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

    async _syncWebDav(cfg) {
      if (!cfg.webdavUrl) throw new Error('请先填写 WebDAV 服务器地址');
      const baseUrl = cfg.webdavUrl.trim().replace(/\/+$/, '');
      const relPath = (cfg.webdavPath || 'poe2-nexus-bookmarks.json').replace(/^\/+/, '');
      const targetUrl = `${baseUrl}/${relPath}`;
      const auth = btoa(unescape(encodeURIComponent(`${cfg.webdavUser || ''}:${cfg.webdavPass || ''}`)));
      const headers = { 'Authorization': `Basic ${auth}` };

      // 1. Pull remote
      const getResp = await swFetch({ url: targetUrl, method: 'GET', headers, responseType: 'json' });
      if (getResp.ok && getResp.data && typeof getResp.data === 'object') {
        this.data = this.mergeData(this.data, getResp.data);
        await this.saveLocal();
      }

      // 2. Push merged
      const putResp = await swFetch({
        url: targetUrl,
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(this.data, null, 2),
        responseType: 'text'
      });
      if (!putResp.ok && putResp.status !== 201 && putResp.status !== 204) {
        throw new Error(`WebDAV 推送失败 (HTTP ${putResp.status})`);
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
