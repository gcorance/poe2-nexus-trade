/**
 * POE2 Nexus Trade - Hot Update Engine (v1.1.3)
 * Supports:
 *  1. Zero-Reload Data Dictionary Hot-Patch from GitHub repo or Custom URL
 *  2. Extension Package Version Auto-Check & One-Click Download
 *  3. Auto-Update Interception Diagnostics & User-Consented Registry Policy Script Deployment
 */
(() => {
  'use strict';

  function swMessage(payload) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(payload, (resp) => {
        resolve(resp || { ok: false, error: 'Service worker unavailable' });
      });
    });
  }

  class HotUpdateManager {
    constructor() {
      this.status = null;
      this.diag = null;
      this.updating = false;
    }

    async loadCachedStatus() {
      const { nexusUpdateStatus } = await chrome.storage.local.get(['nexusUpdateStatus']);
      this.status = nexusUpdateStatus || null;
      if (this.status?.autoUpdateDiag) {
        this.diag = this.status.autoUpdateDiag;
      } else {
        await this.getAutoUpdateDiag().catch(() => null);
      }
      return this.status;
    }

    async checkUpdates() {
      const resp = await swMessage({ action: 'NEXUS_CHECK_UPDATE' });
      if (resp.ok && resp.status) {
        this.status = resp.status;
        if (resp.status.autoUpdateDiag) this.diag = resp.status.autoUpdateDiag;
        return this.status;
      }
      throw new Error(resp.error || '检查更新失败');
    }

    async getAutoUpdateDiag() {
      const resp = await swMessage({ action: 'NEXUS_GET_AUTO_UPDATE_DIAG' });
      if (resp.ok && resp.diag) {
        this.diag = resp.diag;
        return this.diag;
      }
      return this.diag;
    }

    async triggerNativeUpdate() {
      const resp = await swMessage({ action: 'NEXUS_TRIGGER_NATIVE_UPDATE' });
      if (resp.ok && resp.diag) {
        this.diag = resp.diag;
        return this.diag;
      }
      throw new Error(resp.error || '触发原生更新失败');
    }

    async applyPolicyScript(format = 'bat', target = 'both') {
      const resp = await swMessage({
        action: 'NEXUS_APPLY_POLICY_SCRIPT',
        format,
        target
      });
      if (!resp.ok) {
        throw new Error(resp.error || '生成注册表策略脚本失败');
      }
      return resp;
    }

    /**
     * Download updated dictionary JSON files and hot-swap them into IndexedDB + Memory
     */
    async applyDataHotUpdate(onProgress) {
      if (this.updating) return;
      this.updating = true;
      try {
        const status = this.status || await this.checkUpdates();
        if (!status || status.error) {
          throw new Error(status?.error || '无法获取远程更新清单');
        }
        const files = status.files || {};
        const fileNames = Object.keys(files);
        if (fileNames.length === 0) {
          throw new Error('远程清单未包含可热更新的词库文件');
        }

        const baseUrl = (status.dataBaseUrl || '').replace(/\/+$/, '');
        let updatedCount = 0;

        for (let i = 0; i < fileNames.length; i++) {
          const fn = fileNames[i];
          const meta = files[fn];
          const fileUrl = typeof meta === 'string'
            ? meta
            : (meta.url || (baseUrl ? `${baseUrl}/${fn}` : ''));
          if (!fileUrl) continue;

          if (onProgress) onProgress(`正在热更新 ${fn} (${i + 1}/${fileNames.length})...`);
          const resp = await swMessage({
            action: 'NEXUS_FETCH',
            url: fileUrl,
            method: 'GET',
            responseType: 'json'
          });
          if (!resp.ok || typeof resp.data !== 'object') {
            throw new Error(`下载 ${fn} 失败 (HTTP ${resp.status})`);
          }
          await window.NexusI18nEngine.saveHotPatch(fn, resp.data);
          updatedCount++;
        }

        if (status.remoteDataVersion) {
          await chrome.storage.local.set({ nexusDataVersion: status.remoteDataVersion });
        }

        if (onProgress) onProgress('正在热重载词库索引...');
        const { nexusSettings } = await chrome.storage.local.get(['nexusSettings']);
        await window.NexusI18nEngine.init(nexusSettings || {});
        if (window.NexusMain) {
          window.NexusMain.pushDictionaryToBridge(true);
        }

        return { ok: true, updatedCount, version: status.remoteDataVersion };
      } finally {
        this.updating = false;
      }
    }

    async downloadExtensionPackage() {
      const status = this.status || await this.checkUpdates();
      if (!status || !status.downloadUrl) {
        throw new Error('远程清单未配置扩展安装包下载链接 (downloadUrl)');
      }
      const filename = `poe2-nexus-trade-v${status.remoteExtVersion || 'latest'}.zip`;
      const resp = await swMessage({
        action: 'NEXUS_DOWNLOAD_UPDATE',
        url: status.downloadUrl,
        filename
      });
      if (!resp.ok) throw new Error(resp.error || '下载失败');
      return resp;
    }

    async rollbackDataPatches() {
      await window.NexusI18nEngine.clearHotPatches();
      await chrome.storage.local.remove(['nexusDataVersion']);
      const { nexusSettings } = await chrome.storage.local.get(['nexusSettings']);
      await window.NexusI18nEngine.init(nexusSettings || {});
      if (window.NexusMain) {
        window.NexusMain.pushDictionaryToBridge(true);
      }
      return true;
    }
  }

  window.NexusHotUpdate = new HotUpdateManager();
})();
