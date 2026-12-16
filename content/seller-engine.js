/**
 * POE2 Nexus Trade - Duplicate Seller Finder (inspired by poe2lens)
 * Features:
 *  - Real-time aggregation of sellers from captured /api/trade2/fetch/ items
 *  - Detects duplicate sellers (listing >= 2 matching items in current search)
 *  - Rate-limit-safe Batch Preloader (scans next N search result IDs at 10/batch with backoff)
 *  - Sort by listing count or lowest price
 *  - One-click "Filter this seller" via Vuex bridge & highlight/scroll to seller cards
 */
(() => {
  'use strict';

  const CURRENCY_SCORE = {
    mirror: 50000, divine: 100, annul: 12, chaos: 3, exalted: 1, regal: 0.4, alchemy: 0.3
  };

  class SellerEngine {
    constructor() {
      this.searchId = '';
      this.allResultIds = [];
      this.fetchedIds = new Set();
      this.sellers = new Map(); // accountName -> { account, ign, items: Map<id, info>, minPriceScore, minPriceText }
      this.sortBy = 'count';    // 'count' | 'price'
      this.scanning = false;
      this.scanAbort = false;
      this.onUpdate = null;
    }

    onSearchCaptured({ id, result }) {
      this.searchId = id || '';
      this.allResultIds = Array.isArray(result) ? result.slice() : [];
      this.fetchedIds.clear();
      this.sellers.clear();
      this.scanAbort = true;
      this.scanning = false;
      this._notify();
    }

    ingestItems(entries) {
      if (!Array.isArray(entries) || entries.length === 0) return;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry || !entry.id || !entry.listing) continue;
        this.fetchedIds.add(entry.id);

        const acct = entry.listing.account?.name || entry.listing.account?.lastCharacterName;
        if (!acct) continue;

        let rec = this.sellers.get(acct);
        if (!rec) {
          rec = {
            account: acct,
            ign: entry.listing.account?.lastCharacterName || acct,
            online: Boolean(entry.listing.account?.online),
            items: new Map(),
            minPriceScore: Number.MAX_SAFE_INTEGER,
            minPriceText: '-'
          };
          this.sellers.set(acct, rec);
        }

        const price = entry.listing.price;
        const pScore = price && typeof price.amount === 'number'
          ? price.amount * (CURRENCY_SCORE[price.currency] || 1)
          : Number.MAX_SAFE_INTEGER;
        const pText = price ? `${price.amount} ${price.currency}` : '-';

        if (pScore < rec.minPriceScore) {
          rec.minPriceScore = pScore;
          rec.minPriceText = pText;
        }

        const itemName = [entry.item?.name, entry.item?.typeLine].filter(Boolean).join(' ').trim();
        rec.items.set(entry.id, {
          id: entry.id,
          name: itemName || 'Unknown Item',
          priceText: pText,
          priceScore: pScore,
          icon: entry.item?.icon || ''
        });
      }
      this._notify();
    }

    getDuplicateSellers(minCount = 2) {
      const list = [];
      for (const rec of this.sellers.values()) {
        if (rec.items.size >= minCount) {
          list.push({
            account: rec.account,
            ign: rec.ign,
            online: rec.online,
            count: rec.items.size,
            minPriceScore: rec.minPriceScore,
            minPriceText: rec.minPriceText,
            items: Array.from(rec.items.values())
          });
        }
      }
      if (this.sortBy === 'price') {
        list.sort((a, b) => a.minPriceScore - b.minPriceScore || b.count - a.count);
      } else {
        list.sort((a, b) => b.count - a.count || a.minPriceScore - b.minPriceScore);
      }
      return list;
    }

    getStats() {
      let dupCount = 0;
      for (const rec of this.sellers.values()) {
        if (rec.items.size >= 2) dupCount++;
      }
      return {
        totalResults: this.allResultIds.length,
        scannedCount: this.fetchedIds.size,
        uniqueSellers: this.sellers.size,
        duplicateSellers: dupCount,
        scanning: this.scanning
      };
    }

    getSellerCountForItem(itemId) {
      for (const rec of this.sellers.values()) {
        if (rec.items.has(itemId)) {
          return { account: rec.account, count: rec.items.size };
        }
      }
      return null;
    }

    /**
     * Rate-limit-safe batch scan of un-fetched search result IDs (10 IDs per request)
     */
    async startBatchScan({ maxTotal = 60, delayMs = 1500, onProgress } = {}) {
      if (this.scanning || !this.searchId || this.allResultIds.length === 0) return;
      this.scanning = true;
      this.scanAbort = false;
      this._notify();

      const pending = this.allResultIds
        .slice(0, Math.min(maxTotal, this.allResultIds.length))
        .filter((id) => !this.fetchedIds.has(id));

      for (let i = 0; i < pending.length; i += 10) {
        if (this.scanAbort) break;
        const batch = pending.slice(i, i + 10);
        const url = `${window.location.origin}/api/trade2/fetch/${batch.join(',')}?query=${encodeURIComponent(this.searchId)}&realm=poe2`;
        try {
          const resp = await fetch(url, { credentials: 'include' });
          if (resp.status === 429) {
            const retryAfter = parseInt(resp.headers.get('Retry-After') || '5', 10);
            if (onProgress) onProgress(`触发限流，等待 ${retryAfter}s...`);
            await new Promise((r) => setTimeout(r, retryAfter * 1000));
            i -= 10; // retry batch
            continue;
          }
          if (resp.ok) {
            const data = await resp.json();
            if (data && Array.isArray(data.result)) {
              this.ingestItems(data.result);
              if (window.NexusCalcEngine) {
                data.result.forEach((e) => window.NexusCalcEngine.evaluateEntry(e));
              }
            }
          }
        } catch (err) {
          console.warn('[Nexus SellerEngine] Batch scan error:', err);
          break;
        }
        if (onProgress) onProgress(`已扫描 ${this.fetchedIds.size} / ${Math.min(maxTotal, this.allResultIds.length)}`);
        if (i + 10 < pending.length && !this.scanAbort) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }

      this.scanning = false;
      this._notify();
    }

    stopBatchScan() {
      this.scanAbort = true;
      this.scanning = false;
      this._notify();
    }

    highlightSellerOnPage(accountName) {
      const rec = this.sellers.get(accountName);
      if (!rec) return 0;
      // Clear previous highlights
      document.querySelectorAll('.nexus-seller-hl').forEach((el) => el.classList.remove('nexus-seller-hl'));
      let firstEl = null;
      let count = 0;
      for (const itemId of rec.items.keys()) {
        const row = document.querySelector(`.resultset .row[data-id="${CSS.escape(itemId)}"]`);
        if (row) {
          row.classList.add('nexus-seller-hl');
          if (!firstEl) firstEl = row;
          count++;
        }
      }
      if (firstEl) {
        firstEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return count;
    }

    _notify() {
      if (typeof this.onUpdate === 'function') this.onUpdate(this.getStats());
    }
  }

  window.NexusSellerEngine = new SellerEngine();
})();
