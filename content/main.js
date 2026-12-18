/**
 * POE2 Nexus Trade - Main Orchestrator (v1.1.2)
 */
(() => {
  'use strict';

  const BRIDGE_SRC = 'NEXUS_BRIDGE';
  const CMD_SRC = 'NEXUS_CMD';

  class NexusMainController {
    constructor() {
      this.settings = {
        lang: 'zh-CN',
        bilingualSearch: true,
        showCardTelemetry: true,
        normalizeQuality20: true,
        uniqueAutoSearch: false,
        updateConfig: {
          autoCheck: true,
          updateBoth: false,
          intervalHours: 6,
          sourceType: 'github',
          githubRepo: 'gcorance/poe2-nexus-trade',
          githubBranch: 'main',
          customManifestUrl: ''
        }
      };
      this.rawEntriesById = new Map();
      this.renderedRows = new WeakSet();
      this.pendingRaf = false;
      this.reqSeq = 1;
      this.pendingBridgeReqs = new Map();
    }

    async boot() {
      const stored = await chrome.storage.local.get(['nexusSettings']);
      if (stored.nexusSettings) {
        this.settings = {
          ...this.settings,
          ...stored.nexusSettings,
          updateConfig: {
            ...this.settings.updateConfig,
            ...(stored.nexusSettings.updateConfig || {})
          }
        };
      }

      this._listenBridge();

      await Promise.all([
        window.NexusI18nEngine.init(this.settings),
        window.NexusSyncEngine.init(),
        window.NexusHotUpdate.loadCachedStatus()
      ]);

      this.pushDictionaryToBridge(false);
      if (window.NexusDomTranslator) window.NexusDomTranslator.start();

      window.NexusSellerEngine.onUpdate = (stats) => {
        window.NexusHudUI.updateDupCounter(stats.duplicateSellers);
      };

      window.NexusHudUI.mount(this.settings);
      this._observeResults();

    }

    async saveSettings() {
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
          await chrome.storage.local.set({ nexusSettings: this.settings });
        }
      } catch (_) {}
    }

    sendBridge(type, payload) {
      const reqId = this.reqSeq++;
      window.postMessage({ source: CMD_SRC, type, payload, reqId }, '*');
      return reqId;
    }

    requestBridge(type, payload = {}, timeoutMs = 1500) {
      return new Promise((resolve) => {
        const reqId = this.reqSeq++;
        const timer = setTimeout(() => {
          this.pendingBridgeReqs.delete(reqId);
          resolve(null);
        }, timeoutMs);
        this.pendingBridgeReqs.set(reqId, (data) => {
          clearTimeout(timer);
          resolve(data);
        });
        window.postMessage({ source: CMD_SRC, type, payload, reqId }, '*');
      });
    }

    pushDictionaryToBridge(clearCache = false) {
      if (!window.NexusI18nEngine.loaded) return;
      this.sendBridge('PUSH_DICT', window.NexusI18nEngine.buildBridgePayload(clearCache));
    }

    async changeLanguage(lang) {
      this.settings.lang = lang;
      await this.saveSettings();
      window.NexusI18nEngine.setLanguage(lang, this.settings.bilingualSearch);
      this.pushDictionaryToBridge(true);
      if (window.NexusDomTranslator) window.NexusDomTranslator.onLanguageChanged();
      window.NexusHudUI.showToast(`已实时切换为 ${lang}（物品卡与页面已即时生效）`);
      if (window.NexusHudUI.drawerOpen) window.NexusHudUI.renderTab();
    }

    rerenderAllCards() {
      this.renderedRows = new WeakSet();
      this._renderVisibleCards();
    }

    _listenBridge() {
      window.addEventListener('message', (ev) => {
        if (ev.source !== window || !ev.data || ev.data.source !== BRIDGE_SRC) return;
        const { type, payload } = ev.data;

        if (type === 'CMD_RES' || type === 'CMD_ACK') {
          const rid = payload?.reqId;
          if (rid != null && this.pendingBridgeReqs.has(rid)) {
            const fn = this.pendingBridgeReqs.get(rid);
            this.pendingBridgeReqs.delete(rid);
            fn(payload);
          }
          return;
        }

        if (type === 'CATEGORIES_CAPTURED') {
          window.NexusI18nEngine.setLiveCategories(payload?.categories || []);
          return;
        }

        if (type === 'BRIDGE_READY') {
          this.pushDictionaryToBridge(false);
          setTimeout(() => this.sendBridge('FETCH_FILTERS_DATA', {}), 600);
          if (!window.NexusI18nEngine.liveUniqueSynced) {
            setTimeout(() => this.sendBridge('FETCH_ITEMS_DATA', {}), 1500);
          }
          return;
        }

        if (type === 'ITEMS_DATA_CAPTURED') {
          const added = window.NexusI18nEngine.mergeLiveTradeItems(payload?.uniques || []);
          if (added > 0 && window.NexusHudUI.drawerOpen && window.NexusHudUI.activeTab === 'unique') {
            window.NexusHudUI.renderTab();
          }
          return;
        }

        if (type === 'SEARCH_CAPTURED') {
          this.rawEntriesById.clear();
          window.NexusCalcEngine.onSearchCaptured(payload);
          window.NexusSellerEngine.onSearchCaptured(payload);
          window.NexusHudUI.refreshQuickSortOptions();
          return;
        }

        if (type === 'FETCH_CAPTURED') {
          const entries = payload.result || [];
          for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            if (!entry || !entry.id) continue;
            this.rawEntriesById.set(entry.id, entry);
            window.NexusCalcEngine.evaluateEntry(entry);
          }
          window.NexusSellerEngine.ingestItems(entries);
          window.NexusHudUI.refreshQuickSortOptions();
          this._scheduleCardRender();
          if (window.NexusDomTranslator) window.NexusDomTranslator.schedule(true);
          if (window.NexusCalcEngine.activeSort !== 'default') {
            setTimeout(() => window.NexusCalcEngine.sortResultDom(window.NexusCalcEngine.activeSort), 120);
          }
        }
      });

      chrome.runtime.onMessage.addListener((msg) => {
        if (msg?.action === 'NEXUS_SET_LANG' && msg.lang) this.changeLanguage(msg.lang);
        else if (msg?.action === 'NEXUS_OPEN_DRAWER') window.NexusHudUI.openDrawer(msg.tab || 'affix');
      });
    }

    _observeResults() {
      const observer = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].addedNodes.length > 0) {
            this._scheduleCardRender();
            break;
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }

    _scheduleCardRender() {
      if (this.pendingRaf) return;
      this.pendingRaf = true;
      requestAnimationFrame(() => {
        this.pendingRaf = false;
        this._renderVisibleCards();
      });
    }

    _renderVisibleCards() {
      if (!this.settings.showCardTelemetry) return;
      const rows = document.querySelectorAll('.results .resultset > .row[data-id]');
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const id = row.getAttribute('data-id');
        if (!id || !this.rawEntriesById.has(id)) continue;

        const entry = this.rawEntriesById.get(id);
        const view = window.NexusCalcEngine.getActiveView(id);
        const sellerInfo = window.NexusSellerEngine.getSellerCountForItem(id);

        const prevSellerCnt = row.dataset.nexusSellerCnt;
        const curSellerCnt = String(sellerInfo?.count || 0);
        if (this.renderedRows.has(row) && prevSellerCnt === curSellerCnt) continue;

        row.dataset.nexusSellerCnt = curSellerCnt;
        this.renderedRows.add(row);
        window.NexusHudUI.renderItemCardBar(row, entry, view, sellerInfo);
      }
    }
  }

  window.NexusMain = new NexusMainController();
  window.NexusMain.boot().catch((err) => console.error('[POE2 Nexus] Boot error:', err));
})();
