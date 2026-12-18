/**
 * POE2 Nexus Trade - MAIN World Bridge (document_start)
 *  1. Intercepts /api/trade2/data/(stats|items|static|filters) for bilingual dropdown search.
 *  2. Captures /api/trade2/search & /api/trade2/fetch JSON responses.
 *  3. Direct Vue 3 / Vuex store bridge:
 *     - ADD_STAT (必中 AND group)
 *     - ADD_NOT_STAT (排除 NOT group)
 *     - REMOVE_STAT
 *     - SET_CATEGORY (装备分类)
 *     - SET_BASE_TYPE (指定底材)
 *     - SET_SELLER (卖家筛选)
 *     - TRIGGER_SEARCH
 */
(() => {
  'use strict';

  if (window.__NEXUS_BRIDGE_INSTALLED__) return;
  window.__NEXUS_BRIDGE_INSTALLED__ = true;

  const BRIDGE_SRC = 'NEXUS_BRIDGE';
  const CMD_SRC = 'NEXUS_CMD';

  let dictState = {
    ready: false,
    lang: 'zh-CN',
    bilingualSearch: true,
    statById: new Map(),
    statByEn: new Map(),
    nameMap: new Map(),
    uiMap: new Map()
  };

  let dictReadyResolve = null;
  const dictReadyPromise = new Promise((resolve) => { dictReadyResolve = resolve; });
  setTimeout(() => { if (!dictState.ready && dictReadyResolve) dictReadyResolve(); }, 1800);

  function emit(type, payload) {
    window.postMessage({ source: BRIDGE_SRC, type, payload }, '*');
  }

  function formatBilingual(translated, original) {
    if (!translated || translated === original) return original;
    if (!dictState.bilingualSearch) return translated;
    return `${translated} (${original})`;
  }

  function translateStatsData(json) {
    if (!dictState.ready || dictState.lang === 'en' || !json || !Array.isArray(json.result)) return json;
    const { statById, statByEn, uiMap } = dictState;
    for (let i = 0; i < json.result.length; i++) {
      const group = json.result[i];
      if (group.label && uiMap.has(group.label)) group.label = uiMap.get(group.label);
      const entries = group.entries;
      if (!Array.isArray(entries)) continue;
      for (let j = 0; j < entries.length; j++) {
        const entry = entries[j];
        const orig = entry.text;
        if (!orig) continue;
        const zh = statById.get(entry.id) || statByEn.get(orig.toLowerCase());
        if (zh && zh !== orig) entry.text = formatBilingual(zh, orig);
        if (entry.option && Array.isArray(entry.option.options)) {
          const opts = entry.option.options;
          for (let k = 0; k < opts.length; k++) {
            const o = opts[k];
            if (o && o.text) {
              const oz = dictState.nameMap.get(o.text) || uiMap.get(o.text);
              if (oz) o.text = formatBilingual(oz, o.text);
            }
          }
        }
      }
    }
    return json;
  }

  function translateItemsData(json) {
    if (!dictState.ready || dictState.lang === 'en' || !json || !Array.isArray(json.result)) return json;
    const { nameMap, uiMap } = dictState;
    for (let i = 0; i < json.result.length; i++) {
      const cat = json.result[i];
      if (cat.label && uiMap.has(cat.label)) cat.label = uiMap.get(cat.label);
      const entries = cat.entries;
      if (!Array.isArray(entries)) continue;
      for (let j = 0; j < entries.length; j++) {
        const entry = entries[j];
        if (entry.name) {
          const zn = nameMap.get(entry.name);
          if (zn) {
            entry.text = formatBilingual(
              zn + (entry.type ? ' ' + (nameMap.get(entry.type) || entry.type) : ''),
              entry.text || entry.name
            );
          }
        } else if (entry.type) {
          const zt = nameMap.get(entry.type);
          if (zt) entry.text = formatBilingual(zt, entry.text || entry.type);
        }
      }
    }
    return json;
  }

  let liveCategoriesCache = [];

  function extractCategoriesFromFiltersData(json) {
    if (!json || !Array.isArray(json.result)) return [];
    const tf = json.result.find((g) => g && g.id === 'type_filters');
    const cat = tf && Array.isArray(tf.filters) && tf.filters.find((f) => f && f.id === 'category');
    const opts = (cat && cat.option && Array.isArray(cat.option.options)) ? cat.option.options : [];
    const out = [];
    for (let i = 0; i < opts.length; i++) {
      const o = opts[i];
      if (!o || !o.id) continue;
      out.push({ id: String(o.id), en: String(o.text || o.id) });
    }
    if (out.length) liveCategoriesCache = out;
    return out;
  }

  function translateFiltersData(json) {
    if (!dictState.ready || dictState.lang === 'en' || !json || !Array.isArray(json.result)) return json;
    const { uiMap } = dictState;
    for (let i = 0; i < json.result.length; i++) {
      const grp = json.result[i];
      if (grp.title && uiMap.has(grp.title)) grp.title = uiMap.get(grp.title);
      if (!Array.isArray(grp.filters)) continue;
      for (let j = 0; j < grp.filters.length; j++) {
        const f = grp.filters[j];
        if (f.text && uiMap.has(f.text)) f.text = uiMap.get(f.text);
        if (f.option && Array.isArray(f.option.options)) {
          const opts = f.option.options;
          for (let k = 0; k < opts.length; k++) {
            const o = opts[k];
            if (o && o.text && uiMap.has(o.text)) {
              o.text = formatBilingual(uiMap.get(o.text), o.text);
            }
          }
        }
      }
    }
    return json;
  }

  function translateStaticData(json) {
    if (!dictState.ready || dictState.lang === 'en' || !json || !Array.isArray(json.result)) return json;
    const { nameMap, uiMap } = dictState;
    for (let i = 0; i < json.result.length; i++) {
      const grp = json.result[i];
      if (grp.label && uiMap.has(grp.label)) grp.label = uiMap.get(grp.label);
      if (!Array.isArray(grp.entries)) continue;
      for (let j = 0; j < grp.entries.length; j++) {
        const e = grp.entries[j];
        if (e && e.text) {
          const z = nameMap.get(e.text) || uiMap.get(e.text);
          if (z) e.text = formatBilingual(z, e.text);
        }
      }
    }
    return json;
  }

  function clearTrade2LsCache() {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('lscache-trade2')) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    } catch (_) {}
  }

  // ---------- Intercept window.fetch ----------
  const origFetch = window.fetch.bind(window);
  window.fetch = async function nexusFetch(input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const isDataEndpoint = /\/api\/trade2\/data\/(stats|items|filters|static)/.test(url);
    const isSearchEndpoint = /\/api\/trade2\/search\//.test(url);
    const isFetchEndpoint = /\/api\/trade2\/fetch\//.test(url);

    let reqBody = null;
    if (isSearchEndpoint && init && typeof init.body === 'string') {
      try { reqBody = JSON.parse(init.body); } catch (_) {}
    }

    const resp = await origFetch(input, init);
    if (!resp || !resp.ok) return resp;

    if (isDataEndpoint) {
      try {
        await dictReadyPromise;
        if (dictState.ready && dictState.lang !== 'en') {
          const data = await resp.clone().json();
          if (url.includes('/data/stats')) translateStatsData(data);
          else if (url.includes('/data/items')) { const uq = extractUniquesFromItemsData(data); if (uq.length) emit('ITEMS_DATA_CAPTURED', { uniques: uq }); translateItemsData(data); }
          else if (url.includes('/data/filters')) { const cats = extractCategoriesFromFiltersData(data); if (cats.length) emit('CATEGORIES_CAPTURED', { categories: cats }); translateFiltersData(data); }
          else if (url.includes('/data/static')) translateStaticData(data);
          const headers = new Headers(resp.headers);
          headers.delete('content-length');
          return new Response(JSON.stringify(data), {
            status: resp.status,
            statusText: resp.statusText,
            headers
          });
        }
      } catch (err) {
        console.warn('[Nexus Bridge] Data translate error:', err);
      }
      return resp;
    }

    if (isSearchEndpoint) {
      resp.clone().json().then((data) => {
        if (data && Array.isArray(data.result)) {
          emit('SEARCH_CAPTURED', {
            url,
            id: data.id || '',
            total: data.total || 0,
            result: data.result,
            query: data.query || reqBody?.query || null,
            sort: data.sort || reqBody?.sort || null
          });
        }
      }).catch(() => {});
    } else if (isFetchEndpoint) {
      resp.clone().json().then((data) => {
        if (data && Array.isArray(data.result)) {
          emit('FETCH_CAPTURED', { url, result: data.result });
        }
      }).catch(() => {});
    }
    return resp;
  };

  // ---------- Intercept XMLHttpRequest ----------
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url) {
    this.__nexusMethod = String(method || 'GET').toUpperCase();
    this.__nexusUrl = typeof url === 'string' ? url : String(url || '');
    return origOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function (body) {
    const url = this.__nexusUrl || '';
    const isSearch = /\/api\/trade2\/search\//.test(url);
    const isFetch = /\/api\/trade2\/fetch\//.test(url);
    const isData = /\/api\/trade2\/data\/(stats|items|filters|static)/.test(url);

    let parsedReq = null;
    if (isSearch && typeof body === 'string') {
      try { parsedReq = JSON.parse(body); } catch (_) {}
    }

    if (isSearch || isFetch) {
      this.addEventListener('load', () => {
        if (this.status >= 200 && this.status < 300) {
          try {
            const data = typeof this.response === 'object' && this.response !== null
              ? this.response
              : JSON.parse(this.responseText);
            if (isSearch && data && Array.isArray(data.result)) {
              emit('SEARCH_CAPTURED', {
                url,
                id: data.id || '',
                total: data.total || 0,
                result: data.result,
                query: data.query || parsedReq?.query || null,
                sort: data.sort || parsedReq?.sort || null
              });
            } else if (isFetch && data && Array.isArray(data.result)) {
              emit('FETCH_CAPTURED', { url, result: data.result });
            }
          } catch (_) {}
        }
      });
    } else if (isData) {
      const xhr = this;
      const origDesc = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText');
      if (origDesc && origDesc.get) {
        let cachedTranslated = null;
        Object.defineProperty(xhr, 'responseText', {
          configurable: true,
          get() {
            const raw = origDesc.get.call(xhr);
            if (!dictState.ready || dictState.lang === 'en' || xhr.readyState !== 4 || xhr.status !== 200) return raw;
            if (cachedTranslated !== null) return cachedTranslated;
            try {
              const data = JSON.parse(raw);
              if (url.includes('/data/stats')) translateStatsData(data);
              else if (url.includes('/data/items')) { const uq = extractUniquesFromItemsData(data); if (uq.length) emit('ITEMS_DATA_CAPTURED', { uniques: uq }); translateItemsData(data); }
              else if (url.includes('/data/filters')) { const cats = extractCategoriesFromFiltersData(data); if (cats.length) emit('CATEGORIES_CAPTURED', { categories: cats }); translateFiltersData(data); }
              else if (url.includes('/data/static')) translateStaticData(data);
              cachedTranslated = JSON.stringify(data);
              return cachedTranslated;
            } catch (_) {
              return raw;
            }
          }
        });
      }
    }
    return origSend.apply(this, arguments);
  };

  // ---------- Vue 3 / Vuex Store Direct Bridge ----------
  function getVuexStore() {
    try {
      if (window.app && window.app.$store) return window.app.$store;
    } catch (_) {}
    const host = document.querySelector('#trade') || document.querySelector('#app');
    const comp = host && host._vnode && host._vnode.component;
    const gp = comp && comp.appContext && comp.appContext.config && comp.appContext.config.globalProperties;
    return (gp && gp.$store) || (host && host.__vue__ && host.__vue__.$store) || null;
  }

  function getPersistentQuery() {
    const store = getVuexStore();
    if (!store) return null;
    const st = store._state ? store._state.data : store.state;
    return (st && st.persistent) || null;
  }

  function findGroupByType(q, wantType = 'and') {
    const list = q && q.stats;
    if (!Array.isArray(list)) return -1;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (g && String(g.type || 'and').toLowerCase() === wantType && !g.disabled) return i;
    }
    return -1;
  }

  function addStatToStore({ statId, min, max, groupIndex = null, groupType = 'and', countMin = 1 }) {
    const store = getVuexStore();
    const q = getPersistentQuery();
    if (!store || !q) return { ok: false, error: 'Vue store not ready' };

    const gType = String(groupType || 'and').toLowerCase();
    let gi = (Number.isInteger(groupIndex) && groupIndex >= 0 && Array.isArray(q.stats) && q.stats[groupIndex])
      ? groupIndex
      : findGroupByType(q, gType);
    if (gi === -1) {
      const newGroup = gType === 'count'
        ? { type: 'count', value: { min: Number(countMin) || 1 }, filters: [], disabled: false }
        : { type: gType, filters: [], disabled: false };
      if (Array.isArray(q.stats)) {
        try {
          store.commit('addStatGroup', newGroup);
          gi = findGroupByType(q, gType);
        } catch (_) {
          q.stats.push(newGroup);
          gi = q.stats.length - 1;
        }
      } else {
        gi = 0;
      }
    }

    // Embedded-option pseudo stats (e.g. pseudo.pseudo_temple_apex|1) use baseId + value.option,
    // whereas Trade2 unique jewel variant stats (explicit.stat_3418580811|21 etc.) are standalone entry IDs.
    const templeOpt = /^(pseudo\.pseudo_temple_.+)\|(\d+)$/.exec(String(statId || ''));
    const commitId = templeOpt ? templeOpt[1] : statId;
    const commitOpt = templeOpt ? Number(templeOpt[2]) : null;

    const filters = (q.stats && q.stats[gi] && q.stats[gi].filters) || [];
    let idx = filters.findIndex((f) => {
      if (!f || f.id !== commitId) return false;
      if (commitOpt !== null) return f.value && Number(f.value.option) === commitOpt;
      return true;
    });
    if (idx === -1) idx = filters.length;

    const valObj = {};
    if (commitOpt !== null) valObj.option = commitOpt;
    if (min !== '' && min !== undefined && min !== null && !Number.isNaN(Number(min))) {
      valObj.min = Number(min);
    }
    if (max !== '' && max !== undefined && max !== null && !Number.isNaN(Number(max))) {
      valObj.max = Number(max);
    }

    store.commit('setStatFilter', {
      group: gi,
      index: idx,
      value: { id: commitId, value: valObj, disabled: false }
    });
    return { ok: true, group: gi, index: idx };
  }

  function removeStatFromStore({ statId, groupType }) {
    const store = getVuexStore();
    const q = getPersistentQuery();
    if (!store || !q || !Array.isArray(q.stats)) return { ok: false };
    const wantType = groupType ? String(groupType).toLowerCase() : '';
    const templeOpt = /^(pseudo\.pseudo_temple_.+)\|(\d+)$/.exec(String(statId || ''));
    const matchId = templeOpt ? templeOpt[1] : statId;
    const matchOpt = templeOpt ? Number(templeOpt[2]) : null;
    for (let gi = 0; gi < q.stats.length; gi++) {
      if (wantType && String(q.stats[gi]?.type || 'and').toLowerCase() !== wantType) continue;
      const filters = q.stats[gi]?.filters || [];
      for (let idx = filters.length - 1; idx >= 0; idx--) {
        const f = filters[idx];
        if (!f || f.id !== matchId) continue;
        if (matchOpt !== null && !(f.value && Number(f.value.option) === matchOpt)) continue;
        store.commit('removeStatFilter', { group: gi, index: idx });
      }
    }
    return { ok: true };
  }

  function setCategoryInStore({ category }) {
    const store = getVuexStore();
    if (!store) return { ok: false };
    store.commit('setPropertyFilter', {
      group: 'type_filters',
      index: 'category',
      value: category ? { option: category } : {}
    });
    return { ok: true };
  }

  function extractUniquesFromItemsData(data) {
    if (!data || !Array.isArray(data.result)) return [];
    const out = [];
    for (let i = 0; i < data.result.length; i++) {
      const grp = data.result[i];
      if (!grp || !Array.isArray(grp.entries)) continue;
      const catId = String(grp.id || '').toLowerCase();
      for (let j = 0; j < grp.entries.length; j++) {
        const it = grp.entries[j];
        if (!it || !it.flags || !it.flags.unique || !it.name) continue;
        out.push({
          en: String(it.name),
          base: String(it.type || ''),
          catId
        });
      }
    }
    return out;
  }

  function setUniqueInStore({ nameEn, baseEn, autoSearch = false }) {
    const store = getVuexStore();
    const q = getPersistentQuery();
    if (!store || !q) return { ok: false };
    const itemPayload = {
      name: nameEn || null,
      type: baseEn || null,
      disc: null,
      term: null
    };
    // Trade2 persists name/type through the combined `setItem` mutation.
    // `setName`/`setType` do not exist on current Trade2 and Vuex ignores
    // unknown mutation names, which previously left only the unique rarity
    // filter and returned unrelated unique items.
    const hasMutation = (name) => !store._mutations || Object.prototype.hasOwnProperty.call(store._mutations, name);
    let itemApplied = false;
    if (hasMutation('setItem')) {
      try {
        store.commit('setItem', itemPayload);
        itemApplied = (q.name || null) === itemPayload.name && (q.type || null) === itemPayload.type;
      } catch (_) {}
    }
    if (!itemApplied) {
      q.name = itemPayload.name;
      q.type = itemPayload.type;
      q.disc = null;
      q.term = null;
    }
    const rarityValue = { option: 'unique' };
    let rarityApplied = false;
    try {
      store.commit('setPropertyFilter', {
        group: 'type_filters',
        index: 'rarity',
        value: rarityValue
      });
      rarityApplied = Boolean(q.filters?.type_filters?.filters?.rarity?.option === 'unique');
    } catch (_) {}
    if (!rarityApplied) {
      if (!q.filters || typeof q.filters !== 'object') q.filters = {};
      if (!q.filters.type_filters || typeof q.filters.type_filters !== 'object') q.filters.type_filters = {};
      if (!q.filters.type_filters.filters || typeof q.filters.type_filters.filters !== 'object') {
        q.filters.type_filters.filters = {};
      }
      q.filters.type_filters.filters.rarity = rarityValue;
    }
    if (autoSearch) {
      setTimeout(() => triggerSearchClick(), 80);
    }
    return { ok: true };
  }

  function setBaseTypeInStore({ baseEn }) {
    const store = getVuexStore();
    const q = getPersistentQuery();
    if (!store || !q) return { ok: false };
    try {
      store.commit('setType', baseEn || null);
      return { ok: true };
    } catch (_) {
      q.type = baseEn || undefined;
      return { ok: true };
    }
  }

  function setSellerInStore({ accountName }) {
    const store = getVuexStore();
    if (!store) return { ok: false };
    store.commit('setPropertyFilter', {
      group: 'trade_filters',
      index: 'account',
      value: accountName ? { input: accountName } : {}
    });
    return { ok: true };
  }

  function triggerSearchClick() {
    const btn = document.querySelector('.controls-center .search-btn, button.btn.search-btn');
    if (btn) { btn.click(); return { ok: true }; }
    return { ok: false };
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || ev.data.source !== CMD_SRC) return;
    const { type, payload, reqId } = ev.data;

    if (type === 'PUSH_DICT') {
      dictState.lang = payload.lang || 'zh-CN';
      dictState.bilingualSearch = payload.bilingualSearch !== false;
      dictState.statById = new Map(payload.statByIdEntries || []);
      dictState.statByEn = new Map(payload.statByEnEntries || []);
      dictState.nameMap = new Map(payload.nameEntries || []);
      dictState.uiMap = new Map(payload.uiEntries || []);
      dictState.ready = true;
      if (dictReadyResolve) { dictReadyResolve(); dictReadyResolve = null; }
      if (payload.clearCache) clearTrade2LsCache();
      emit('DICT_ACK', { reqId, ready: true, statsCount: dictState.statById.size });
      return;
    }

    if (type === 'SET_UNIQUE_QUERY') {
      const res = setUniqueInStore(payload || {});
      emit('CMD_ACK', { reqId, ...res });
      return;
    }

    if (type === 'FETCH_ITEMS_DATA') {
      origFetch('/api/trade2/data/items', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const uq = extractUniquesFromItemsData(data);
          if (uq.length) emit('ITEMS_DATA_CAPTURED', { uniques: uq });
          emit('CMD_ACK', { reqId, ok: true, count: uq.length });
        })
        .catch(() => emit('CMD_ACK', { reqId, ok: false }));
      return;
    }

    if (type === 'ADD_STAT') {
      emit('CMD_RES', { reqId, ...addStatToStore(payload) });
      return;
    }
    if (type === 'ADD_NOT_STAT') {
      emit('CMD_RES', { reqId, ...addStatToStore({ ...payload, groupType: 'not' }) });
      return;
    }
    if (type === 'ADD_STATS_BATCH') {
      const results = (payload.stats || []).map((s) => addStatToStore(s));
      emit('CMD_RES', { reqId, ok: true, results });
      return;
    }
    if (type === 'REMOVE_STAT') {
      emit('CMD_RES', { reqId, ...removeStatFromStore(payload) });
      return;
    }
    if (type === 'FETCH_FILTERS_DATA') {
      origFetch('/api/trade2/data/filters', { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const cats = extractCategoriesFromFiltersData(data);
          if (cats.length) emit('CATEGORIES_CAPTURED', { categories: cats });
          emit('CMD_ACK', { reqId, ok: true, count: cats.length });
        })
        .catch(() => emit('CMD_ACK', { reqId, ok: false }));
      return;
    }

    if (type === 'GET_ACTIVE_CATEGORY') {
      const q = getPersistentQuery();
      const tf = q && q.filters && q.filters.type_filters && q.filters.type_filters.filters;
      const catObj = tf && tf.category;
      let category = typeof catObj === 'string' ? catObj : (catObj && catObj.option) || '';
      let categoryText = '';
      try {
        const bluePane = document.querySelector('.search-advanced-pane.blue, .search-advanced-pane[class*="blue"]');
        let catMs = null;
        if (bluePane) {
          const filterRows = bluePane.querySelectorAll('.filter-group .filter');
          for (let i = 0; i < filterRows.length; i++) {
            const titleEl = filterRows[i].querySelector('.filter-title');
            const tText = String((titleEl && titleEl.textContent) || '').trim().toLowerCase();
            if (/item category|物品分类|物品分類|道具分类|道具分類/.test(tText)) {
              catMs = filterRows[i].querySelector('.multiselect');
              break;
            }
          }
          if (!catMs) catMs = bluePane.querySelector('.filter-group .filter .multiselect');
        }
        const single = catMs && catMs.querySelector('.multiselect__single');
        const inp = catMs && catMs.querySelector('input.multiselect__input');
        categoryText = String((single && single.textContent) || (inp && inp.value) || '').trim();
        if (!category && categoryText && !/^(any|任意|任何)$/i.test(categoryText) && liveCategoriesCache.length) {
          const low = categoryText.toLowerCase();
          const parenM = /\(([^()]+)\)\s*$/.exec(categoryText);
          const enHint = parenM ? parenM[1].trim().toLowerCase() : low;
          const stripAny = (s) => s.replace(/^any\s+/i, '').trim();
          const hit = liveCategoriesCache.find((c) => {
            const cen = c.en.toLowerCase();
            return cen === enHint || cen === low || stripAny(cen) === stripAny(enHint) || c.id.toLowerCase() === low;
          });
          if (hit) category = hit.id;
        }
      } catch (_) {}
      emit('CMD_RES', { reqId, ok: true, category: String(category || ''), categoryText });
      return;
    }
    if (type === 'SET_CATEGORY') {
      emit('CMD_RES', { reqId, ...setCategoryInStore(payload) });
      return;
    }
    if (type === 'SET_BASE_TYPE') {
      emit('CMD_RES', { reqId, ...setBaseTypeInStore(payload) });
      return;
    }
    if (type === 'SET_SELLER') {
      const res = setSellerInStore(payload);
      if (payload.autoSearch) setTimeout(triggerSearchClick, 80);
      emit('CMD_RES', { reqId, ...res });
      return;
    }
    if (type === 'GET_QUERY') {
      const q = getPersistentQuery();
      let cloned = null;
      try { cloned = q ? JSON.parse(JSON.stringify(q)) : null; } catch (_) {}
      emit('CMD_RES', { reqId, ok: Boolean(cloned), query: cloned });
      return;
    }
    if (type === 'TRIGGER_SEARCH') {
      emit('CMD_RES', { reqId, ...triggerSearchClick() });
    }
  });

  emit('BRIDGE_READY', { ts: Date.now() });
})();
