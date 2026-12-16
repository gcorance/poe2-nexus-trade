/**
 * POE2 Nexus Trade - High-Performance I18n, Equipment Pool & Affix Dictionary Engine
 * Features:
 *  - zh-CN / zh-TW / en switching with poe2db.tw datasets + zh-hant.json S2T fallback
 *  - IndexedDB hot-patch overlay
 *  - DianJiangTai-style Equipment Grid -> Base Types -> Sectioned Affix Pools (Base/Essence/Desecrated/Corrupted/Augment/Bonded)
 *  - Exact data-field statId lookup + numeric placeholder backfill for item card DOM translation
 */
(() => {
  'use strict';

  const IDB_NAME = 'POE2_NEXUS_DB';
  const IDB_STORE = 'dicts';
  const IDB_VER = 1;

  const UI_ZH_CN = {
    'Pseudo': '综合 (Pseudo)',
    'Explicit': '外延词缀 (Explicit)',
    'Implicit': '基底词缀 (Implicit)',
    'Enchant': '附魔词缀 (Enchant)',
    'Rune': '符文/灵魂核心 (Rune)',
    'Fractured': '分裂词缀 (Fractured)',
    'Desecrated': '渎灵词缀 (Desecrated)',
    'Sanctum': '圣所词缀 (Sanctum)',
    'Skill': '技能词缀 (Skill)',
    'Type Filters': '物品类型筛选',
    'Equipment Filters': '装备属性筛选',
    'Requirements': '需求筛选',
    'Endgame Filters': '终局内容筛选',
    'Miscellaneous': '杂项筛选',
    'Trade Filters': '交易筛选',
    'Item Category': '物品分类',
    'Item Rarity': '物品稀有度',
    'Damage': '伤害',
    'Attacks per Second': '每秒攻击次数',
    'Critical Chance': '暴击率',
    'Damage per Second': '每秒伤害 (DPS)',
    'Physical DPS': '物理 DPS',
    'Elemental DPS': '元素 DPS',
    'Armour': '护甲',
    'Evasion': '闪避值',
    'Energy Shield': '能量护盾',
    'Block': '格挡几率',
    'Spirit': '精魂',
    'Rune Sockets': '符文插槽',
    'Quality': '品质',
    'Item Level': '物品等级',
    'Corrupted': '已腐化',
    'Mirrored': '已复制',
    'Identified': '已鉴定',
    'Seller Account': '卖家账号',
    'Buyout Price': '一口价',
    'Instant Buyout and In Person': '即刻购买与面对面交易',
    'Instant Buyout': '即刻购买',
    'In Person (Online in League)': '面对面交易 (赛季在线)',
    'In Person (Online)': '面对面交易 (在线)',
    'Any': '任意',
    'Yes': '是',
    'No': '否'
  };

  // DianJiangTai-style Visual Equipment Grid Groups
  const EQUIPMENT_GROUPS = [
    {
      id: 'armour',
      labelCn: '防具与副手',
      labelTw: '防具與副手',
      labelEn: 'Armour & Offhand',
      items: [
        { id: 'armour.helmet', cn: '头盔', tw: '頭盔', en: 'Helmet' },
        { id: 'armour.chest', cn: '胸甲', tw: '胸甲', en: 'Body Armour' },
        { id: 'armour.gloves', cn: '手套', tw: '手套', en: 'Gloves' },
        { id: 'armour.boots', cn: '鞋子', tw: '鞋子', en: 'Boots' },
        { id: 'armour.shield', cn: '盾牌', tw: '盾牌', en: 'Shield' },
        { id: 'armour.buckler', cn: '轻盾', tw: '輕盾', en: 'Buckler' },
        { id: 'armour.focus', cn: '法器', tw: '法器', en: 'Focus' },
        { id: 'armour.quiver', cn: '箭袋', tw: '箭袋', en: 'Quiver' }
      ]
    },
    {
      id: 'weapon_1h',
      labelCn: '单手与远程武器',
      labelTw: '單手與遠程武器',
      labelEn: '1H & Ranged',
      items: [
        { id: 'weapon.bow', cn: '弓', tw: '弓', en: 'Bow' },
        { id: 'weapon.crossbow', cn: '弩', tw: '弩', en: 'Crossbow' },
        { id: 'weapon.wand', cn: '法杖', tw: '法杖', en: 'Wand' },
        { id: 'weapon.sceptre', cn: '短杖', tw: '權杖', en: 'Sceptre' },
        { id: 'weapon.spear', cn: '长矛', tw: '長矛', en: 'Spear' },
        { id: 'weapon.claw', cn: '爪', tw: '爪', en: 'Claw' },
        { id: 'weapon.dagger', cn: '匕首', tw: '匕首', en: 'Dagger' },
        { id: 'weapon.onesword', cn: '单手剑', tw: '單手劍', en: '1H Sword' },
        { id: 'weapon.oneaxe', cn: '单手斧', tw: '單手斧', en: '1H Axe' },
        { id: 'weapon.onemace', cn: '单手锤', tw: '單手錘', en: '1H Mace' },
        { id: 'weapon.flail', cn: '链枷', tw: '連枷', en: 'Flail' }
      ]
    },
    {
      id: 'weapon_2h',
      labelCn: '双手武器',
      labelTw: '雙手武器',
      labelEn: 'Two-Handed',
      items: [
        { id: 'weapon.warstaff', cn: '细杖', tw: '細杖', en: 'Quarterstaff' },
        { id: 'weapon.staff', cn: '长杖', tw: '長杖', en: 'Staff' },
        { id: 'weapon.twosword', cn: '双手剑', tw: '雙手劍', en: '2H Sword' },
        { id: 'weapon.twoaxe', cn: '双手斧', tw: '雙手斧', en: '2H Axe' },
        { id: 'weapon.twomace', cn: '双手锤', tw: '雙手錘', en: '2H Mace' }
      ]
    },
    {
      id: 'acc_endgame',
      labelCn: '饰品 / 珠宝 / 终局',
      labelTw: '飾品 / 珠寶 / 終局',
      labelEn: 'Accessories & Endgame',
      items: [
        { id: 'accessory.amulet', cn: '项链', tw: '項鍊', en: 'Amulet' },
        { id: 'accessory.ring', cn: '戒指', tw: '戒指', en: 'Ring' },
        { id: 'accessory.belt', cn: '腰带', tw: '腰帶', en: 'Belt' },
        { id: 'jewel', cn: '珠宝', tw: '珠寶', en: 'Jewel' },
        { id: 'flask.charm', cn: '护符', tw: '護符', en: 'Charm' },
        { id: 'flask.life', cn: '生命药剂', tw: '生命藥劑', en: 'Life Flask' },
        { id: 'flask.mana', cn: '魔力药剂', tw: '魔力藥劑', en: 'Mana Flask' },
        { id: 'map.waystone', cn: '换界石', tw: '換界石', en: 'Waystone' },
        { id: 'map.tablet', cn: '碑牌', tw: '碑牌', en: 'Tablet' }
      ]
    }
  ];

  const TW_TERM_FIXES = [
    ['搜索', '搜尋'], ['设置', '設定'], ['默认', '預設'], ['筛选', '篩選'],
    ['保存', '儲存'], ['加载', '載入'], ['护甲', '護甲'], ['闪避', '閃避'],
    ['能量护盾', '能量護盾'], ['冰霜', '冰冷'], ['闪电', '閃電'], ['暴击', '暴擊'],
    ['品质', '品質'], ['词缀', '詞綴'], ['词条', '詞條'], ['镶嵌', '鑲嵌'],
    ['换界石', '換界石'], ['项链', '項鍊'], ['腰带', '腰帶'], ['珠宝', '珠寶'],
    ['药剂', '藥劑'], ['精魂', '精魂'], ['亵渎', '瀆靈'], ['渎灵', '瀆靈']
  ];

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, IDB_VER);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch (_) { return null; }
  }

  async function idbSet(key, val) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const req = tx.objectStore(IDB_STORE).put(val, key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } catch (_) { return false; }
  }

  async function idbClear() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const req = tx.objectStore(IDB_STORE).clear();
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } catch (_) { return false; }
  }

  async function loadJsonAsset(filename) {
    const patched = await idbGet(`patch:${filename}`);
    if (patched) return patched;
    const url = chrome.runtime.getURL(`data/${filename}`);
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Failed to load ${filename}: ${resp.status}`);
    return resp.json();
  }

  class I18nEngine {
    constructor() {
      this.lang = 'zh-CN';
      this.bilingualSearch = true;
      this.loaded = false;
      this.dataVersion = '2026.12.15.2';

      this.namesCn = {};
      this.namesTw = {};
      this.statCnRows = [];
      this.twData = null;
      this.classesData = {};
      this.poolsData = { sect: [], pool: {} };
      this.baseBank = {};
      this.tiersData = {};
      this.s2tMap = {};

      // O(1) Lookup Maps
      this.statCnById = new Map();
      this.statTwById = new Map();
      this.statEnById = new Map();
      this.statCnByBare = new Map();
      this.statTwByBare = new Map();
      this.statIdByNormEn = new Map();
      this.statIdByLooseEn = new Map();
      this.statLineCnByNorm = new Map();
      this.statLineTwByNorm = new Map();
      this.siteCnByNorm = new Map();
      this.namesCnNorm = new Map();
      this.namesTwNorm = new Map();
      this.allStatsIndex = [];
      this.statObjByBare = new Map();
      this.statObjById = new Map();
      this.uniquesList = [];
      this.uniquesByEn = new Map();
      this.liveUniqueSynced = false;
    }

    async init(settings = {}) {
      this.lang = settings.lang || 'zh-CN';
      this.bilingualSearch = settings.bilingualSearch !== false;

      const t0 = performance.now();
      const [namesCn, namesTw, statCn, twData, classesData, poolsData, baseBank, tiersData, s2t, siteCn, uniquesData, manifest] = await Promise.all([
        loadJsonAsset('poe2-names.json'),
        loadJsonAsset('poe2-names-tw.json'),
        loadJsonAsset('poe2-stat-cn.json'),
        loadJsonAsset('poe2-tw.json'),
        loadJsonAsset('poe2-classes.json'),
        loadJsonAsset('poe2-pools.json').catch(() => ({ sect: [], pool: {} })),
        loadJsonAsset('poe2-base-bank.json').catch(() => ({ cats: {} })),
        loadJsonAsset('poe2tiers.json'),
        loadJsonAsset('zh-hant.json').catch(() => ({})),
        loadJsonAsset('poe2-site-cn.json').catch(() => ({ m: {} })),
        loadJsonAsset('poe2-uniques.json').catch(() => ({ items: [] })),
        loadJsonAsset('manifest-data.json').catch(() => ({ dataVersion: '2026.12.15.5' }))
      ]);
      this.uniquesRaw = uniquesData.items || [];

      this.namesCn = namesCn.m || namesCn || {};
      this.namesTw = namesTw.m || namesTw || {};
      this.statCnRows = statCn.rows || [];
      this.twData = twData || {};
      this.classesData = classesData.classes || {};
      this.poolsData = poolsData || { sect: [], pool: {} };
      this.baseBank = baseBank.cats || {};
      this.tiersData = tiersData.ids || {};
      this.s2tMap = s2t.map || s2t.m || s2t || {};
      this.siteCnRaw = siteCn.m || siteCn || {};
      this.dataVersion = manifest.dataVersion || '2026.12.15.2';

      this._buildIndices();
      this._initUniquesIndex();
      this.loaded = true;
      console.log(`[POE2 Nexus] Indexed ${this.allStatsIndex.length} stats & ${Object.keys(this.poolsData.pool || {}).length} equipment pools in ${(performance.now() - t0).toFixed(1)}ms`);
    }

    toTraditional(str) {
      if (!str || this.lang !== 'zh-TW') return str;
      let out = str;
      for (let i = 0; i < TW_TERM_FIXES.length; i++) {
        const [s, t] = TW_TERM_FIXES[i];
        if (out.includes(s)) out = out.split(s).join(t);
      }
      const m = this.s2tMap;
      if (!m || typeof m !== 'object') return out;
      let res = '';
      for (let i = 0; i < out.length; i++) {
        const ch = out[i];
        res += m[ch] || ch;
      }
      return res;
    }

    _normalizeModTemplate(text) {
      return String(text || '')
        .toLowerCase()
        .replace(/[+-]?\d+(?:\.\d+)?/g, '#')
        .replace(/\s+/g, ' ')
        .trim();
    }

    _looseModKey(text) {
      return String(text || '')
        .toLowerCase()
        .replace(/\s*\(local\)/g, '')
        .replace(/[+-]?\d+(?:\.\d+)?%?/g, ' ')
        .replace(/\b(?:a|an|one)\b/g, ' ')
        .replace(/\b([a-z]{3,})ies\b/g, '$1y')
        .replace(/\b([a-z]{3,})s\b/g, '$1')
        .replace(/[^a-z\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    _buildIndices() {
      this.statCnById.clear();
      this.statTwById.clear();
      this.statEnById.clear();
      this.statCnByBare.clear();
      this.statTwByBare.clear();
      this.statIdByNormEn.clear();
      this.statIdByLooseEn.clear();
      this.statLineCnByNorm.clear();
      this.statLineTwByNorm.clear();
      this.siteCnByNorm.clear();
      this.namesCnNorm.clear();
      this.namesTwNorm.clear();
      this.statObjByBare.clear();
      this.statObjById.clear();
      this.allStatsIndex = [];

      // Case-insensitive site UI map (1315+ official POE2 terms)
      for (const [k, v] of Object.entries(this.siteCnRaw || {})) {
        if (typeof v === 'string' && v) {
          this.siteCnByNorm.set(k.trim().toLowerCase(), v);
        }
      }
      for (const [k, v] of Object.entries(UI_ZH_CN)) {
        const nk = k.trim().toLowerCase();
        if (!this.siteCnByNorm.has(nk)) this.siteCnByNorm.set(nk, v);
      }

      // Case-insensitive item name maps
      for (const [k, v] of Object.entries(this.namesCn || {})) {
        if (typeof v === 'string' && v) this.namesCnNorm.set(k.trim().toLowerCase(), v);
      }
      for (const [k, v] of Object.entries(this.namesTw || {})) {
        if (typeof v === 'string' && v) this.namesTwNorm.set(k.trim().toLowerCase(), v);
      }

      const twTexts = this.twData.texts || [];
      const twById = this.twData.byId || {};
      for (const [id, idx] of Object.entries(twById)) {
        if (twTexts[idx]) {
          this.statTwById.set(id, twTexts[idx]);
          const bare = id.includes('.') ? id.split('.')[1] : id;
          if (!this.statTwByBare.has(bare) || id.startsWith('explicit.')) {
            this.statTwByBare.set(bare, twTexts[idx]);
          }
        }
      }

      const seen = new Set();
      for (let i = 0; i < this.statCnRows.length; i++) {
        const row = this.statCnRows[i];
        if (!Array.isArray(row) || row.length < 3) continue;
        const [id, en, cn] = row;
        const bareId = id.includes('.') ? id.split('.')[1] : id;

        this.statEnById.set(id, en);
        this.statCnById.set(id, cn);
        if (!this.statCnByBare.has(bareId) || id.startsWith('explicit.')) {
          this.statCnByBare.set(bareId, cn);
        }

        const norm = this._normalizeModTemplate(en);
        if (!this.statIdByNormEn.has(norm) || id.startsWith('explicit.')) {
          this.statIdByNormEn.set(norm, id);
        }
        if (norm.includes('(local)')) {
          const noLocal = norm.replace(/\s*\(local\)/g, '').trim();
          if (!this.statIdByNormEn.has(noLocal)) {
            this.statIdByNormEn.set(noLocal, id);
          }
        }

        const loose = this._looseModKey(en);
        if (loose && (!this.statIdByLooseEn.has(loose) || id.startsWith('explicit.'))) {
          this.statIdByLooseEn.set(loose, id);
        }

        const tw = this.statTwById.get(id) || '';

        // Split multiline stats (e.g., Tablets: "Adds a Kalguuran Expedition to a Map \n# use remaining")
        if (en.includes('\n') && cn.includes('\n')) {
          const enLines = en.split('\n').map((s) => s.trim()).filter(Boolean);
          const cnLines = cn.split('\n').map((s) => s.trim()).filter(Boolean);
          const twLines = tw && tw.includes('\n') ? tw.split('\n').map((s) => s.trim()).filter(Boolean) : null;
          if (enLines.length === cnLines.length) {
            for (let li = 0; li < enLines.length; li++) {
              const ln = this._normalizeModTemplate(enLines[li]);
              const ll = this._looseModKey(enLines[li]);
              if (ln && !this.statLineCnByNorm.has(ln)) this.statLineCnByNorm.set(ln, cnLines[li]);
              if (ll && !this.statLineCnByNorm.has(ll)) this.statLineCnByNorm.set(ll, cnLines[li]);
              if (twLines && twLines.length === enLines.length) {
                if (ln && !this.statLineTwByNorm.has(ln)) this.statLineTwByNorm.set(ln, twLines[li]);
                if (ll && !this.statLineTwByNorm.has(ll)) this.statLineTwByNorm.set(ll, twLines[li]);
              }
            }
          }
        }

        if (!seen.has(id)) {
          seen.add(id);
          const obj = {
            id,
            bareId,
            en,
            cn,
            tw: tw || cn,
            searchKey: `${cn}|${tw || cn}|${en}|${id}`.toLowerCase()
          };
          this.allStatsIndex.push(obj);
          this.statObjById.set(id, obj);
          if (!this.statObjByBare.has(bareId) || id.startsWith('explicit.')) {
            this.statObjByBare.set(bareId, obj);
          }
        }
      }
    }

    setLanguage(lang, bilingualSearch = this.bilingualSearch) {
      this.lang = lang;
      this.bilingualSearch = bilingualSearch;
    }

    buildBridgePayload(clearCache = false) {
      const isTw = this.lang === 'zh-TW';
      const statByIdEntries = [];
      const statByEnEntries = [];
      for (let i = 0; i < this.allStatsIndex.length; i++) {
        const item = this.allStatsIndex[i];
        const localized = isTw ? (this.statTwById.get(item.id) || this.toTraditional(item.cn)) : item.cn;
        if (localized) {
          statByIdEntries.push([item.id, localized]);
          if (item.en) statByEnEntries.push([item.en.toLowerCase(), localized]);
        }
      }
      const nameEntries = Object.entries(isTw ? this.namesTw : this.namesCn);
      const uiEntries = Object.entries(isTw ? (this.twData.en2tw || UI_ZH_CN) : UI_ZH_CN);
      return {
        lang: this.lang,
        bilingualSearch: this.bilingualSearch,
        clearCache,
        statByIdEntries,
        statByEnEntries,
        nameEntries,
        uiEntries
      };
    }

    translateSiteLabel(enText) {
      if (!enText || this.lang === 'en') return null;
      const trimmed = String(enText).trim();
      const lower = trimmed.toLowerCase();
      const noColon = lower.endsWith(':') ? lower.slice(0, -1).trim() : '';

      if (this.lang === 'zh-TW' && this.twData?.en2tw?.[trimmed]) {
        return this.twData.en2tw[trimmed];
      }
      let cn = this.siteCnByNorm.get(lower);
      if (!cn && noColon) {
        const base = this.siteCnByNorm.get(noColon);
        if (base) cn = base.endsWith(':') || base.endsWith('：') ? base : base + ':';
      }
      if (!cn && lower.endsWith('...')) {
        const base = this.siteCnByNorm.get(lower.slice(0, -3).trim());
        if (base) cn = base + '...';
      }
      if (!cn) return null;
      return this.lang === 'zh-TW' ? this.toTraditional(cn) : cn;
    }

    _lookupNameExact(normLower) {
      if (this.lang === 'zh-TW') {
        const tw = this.namesTwNorm.get(normLower);
        if (tw) return tw;
        const cn = this.namesCnNorm.get(normLower);
        return cn ? this.toTraditional(cn) : null;
      }
      return this.namesCnNorm.get(normLower) || null;
    }

    translateName(enName) {
      if (!enName || this.lang === 'en') return null;
      const trimmed = String(enName).trim();
      if (!trimmed || /\d/.test(trimmed)) return null;
      const lower = trimmed.toLowerCase();

      // 1. Exact match (case-insensitive)
      const exact = this._lookupNameExact(lower);
      if (exact) return exact;

      const words = trimmed.split(/\s+/);
      if (words.length < 2 || words.length > 9) return null;

      // 2. Full DP segmentation for "UniqueName BaseType" (e.g. "Heatshiver Velvet Cap", "Undying Hate Timeless Jewel")
      if (words.length <= 7) {
        const dp = new Array(words.length + 1).fill(null);
        dp[0] = [];
        for (let i = 0; i < words.length; i++) {
          if (!dp[i]) continue;
          for (let j = i + 1; j <= words.length; j++) {
            const sub = words.slice(i, j).join(' ').toLowerCase();
            const hit = this._lookupNameExact(sub);
            if (hit && (!dp[j] || dp[j].length > dp[i].length + 1)) {
              dp[j] = dp[i].concat(hit);
            }
          }
        }
        if (dp[words.length] && dp[words.length].length <= 3) {
          return dp[words.length].join(' ');
        }
      }

      // 3. Partial base match for magic/rare items (e.g. "Expedition Tablet of Ancient Evil", "Damnation Loop Topaz Ring")
      let best = null;
      for (let i = 0; i < words.length; i++) {
        for (let j = i + 2; j <= words.length; j++) {
          const sub = words.slice(i, j).join(' ').toLowerCase();
          const zh = this._lookupNameExact(sub);
          if (zh && (!best || (j - i) > best.len)) {
            best = { i, j, zh, len: j - i };
          }
        }
      }
      if (best) {
        // Also check if the prefix before the matched base is a known Unique name (e.g. "Beetlebite" + "Threaded Shoes")
        const prefixWords = words.slice(0, best.i);
        let prefixOut = prefixWords;
        if (prefixWords.length > 0) {
          const pHit = this._lookupNameExact(prefixWords.join(' ').toLowerCase());
          if (pHit) prefixOut = [pHit];
        }
        return prefixOut.concat([best.zh], words.slice(best.j)).join(' ');
      }
      return null;
    }

    translateStatById(statId, fallbackEn = '') {
      if (!statId) return fallbackEn;
      const cleanId = statId.startsWith('stat.') ? statId.slice(5) : statId;
      const statNumMatch = /stat_\d+/.exec(cleanId);
      const bare = statNumMatch ? statNumMatch[0] : (cleanId.includes('.') ? cleanId.split('.')[1] : cleanId);

      if (this.lang === 'en') {
        return this.statEnById.get(cleanId) || fallbackEn || cleanId;
      }
      if (this.lang === 'zh-TW') {
        const tw = this.statTwById.get(cleanId) || this.statTwByBare.get(bare);
        if (tw) return tw;
        const cn = this.statCnById.get(cleanId) || this.statCnByBare.get(bare);
        return cn ? this.toTraditional(cn) : (fallbackEn || cleanId);
      }
      return this.statCnById.get(cleanId) || this.statCnByBare.get(bare) || fallbackEn || cleanId;
    }

    /**
     * Translate an actual rolled English mod line on an item card (preserving numbers!)
     * Priority: 1) data-field statId -> 2) exact normalized skeleton -> 3) multiline line table -> 4) loose singular/plural skeleton
     */
    translateModLine(enText, dataField = '') {
      if (!enText || this.lang === 'en') return null;
      const raw = String(enText).trim();
      if (!raw) return null;

      const nums = [];
      const norm = raw
        .replace(/([+-]?\d+(?:\.\d+)?)/g, (m) => {
          nums.push(m);
          return '#';
        })
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

      const loose = this._looseModKey(raw);
      let tpl = null;

      // 1. Direct multiline line match first (prevents full multiline template from dumping 2 lines into 1 text node!)
      if (this.lang === 'zh-TW') {
        tpl = this.statLineTwByNorm.get(norm) || this.statLineTwByNorm.get(loose)
          || (this.statLineCnByNorm.get(norm) ? this.toTraditional(this.statLineCnByNorm.get(norm)) : null)
          || (this.statLineCnByNorm.get(loose) ? this.toTraditional(this.statLineCnByNorm.get(loose)) : null);
      } else {
        tpl = this.statLineCnByNorm.get(norm) || this.statLineCnByNorm.get(loose);
      }

      // 2. data-field statId lookup (skip if template is multiline while text node is single line)
      if (!tpl && dataField) {
        const cleanId = dataField.startsWith('stat.') ? dataField.slice(5) : dataField;
        const candidate = this.translateStatById(cleanId, '');
        if (candidate && candidate !== cleanId && (!candidate.includes('\n') || raw.includes('\n'))) {
          tpl = candidate;
        }
      }

      // 3. Exact normalized skeleton + (local) / + sign variants
      if (!tpl) {
        const sid = this.statIdByNormEn.get(norm)
          || this.statIdByNormEn.get(norm + ' (local)')
          || (norm.startsWith('#') ? this.statIdByNormEn.get('+' + norm) : null)
          || (norm.startsWith('+#') ? this.statIdByNormEn.get(norm.slice(1)) : null)
          || this.statIdByLooseEn.get(loose);
        if (sid) {
          const candidate = this.translateStatById(sid, '');
          if (candidate && (!candidate.includes('\n') || raw.includes('\n'))) {
            tpl = candidate;
          }
        }
      }

      if (!tpl) return null;

      let idx = 0;
      let filled = tpl.replace(/\+#|#/g, (tok) => {
        if (idx >= nums.length) return tok;
        const n = nums[idx++];
        if (tok === '+#') {
          if (n.startsWith('-') || n.startsWith('+')) return n;
          return '+' + n;
        }
        return n.startsWith('+') ? n.slice(1) : n;
      });
      filled = filled.replace(/\s*\(局部\)|\s*\(区域\)|\s*\(區域\)|\s*\(Local\)/gi, '').trim();
      return filled;
    }

    matchRolledMod(enModText) {
      const nums = [];
      const norm = String(enModText || '')
        .replace(/[+-]?\d+(?:\.\d+)?/g, (m) => {
          nums.push(parseFloat(m));
          return '#';
        })
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

      let statId = this.statIdByNormEn.get(norm)
        || this.statIdByNormEn.get(norm + ' (local)')
        || (norm.startsWith('+#') ? this.statIdByNormEn.get(norm.slice(1)) : null)
        || (norm.startsWith('#') ? this.statIdByNormEn.get('+' + norm) : null);

      const avgVal = nums.length === 2
        ? Math.floor((nums[0] + nums[1]) / 2)
        : (nums.length === 1 ? nums[0] : '');

      return {
        statId: statId || null,
        en: enModText,
        localized: statId ? this.translateStatById(statId, enModText) : enModText,
        value: avgVal,
        numbers: nums
      };
    }

    // ---------- DianJiangTai-style Equipment Grid & Sectioned Pool APIs ----------
    getEquipmentGroups() {
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      return EQUIPMENT_GROUPS.map((g) => ({
        id: g.id,
        label: isEn ? g.labelEn : (isTw ? g.labelTw : g.labelCn),
        items: g.items.map((it) => {
          const cnt = (this.classesData[it.id]?.all || []).length;
          return {
            id: it.id,
            label: isEn ? it.en : (isTw ? it.tw : it.cn),
            count: cnt
          };
        })
      }));
    }

    getSectionsForCategory(catId) {
      if (!catId) return [];
      const catPool = this.poolsData.pool?.[catId];
      if (!catPool) return [];
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const sects = this.poolsData.sect || [];
      const out = [];
      for (let i = 0; i < sects.length; i++) {
        const s = sects[i];
        const arr = catPool[s.id];
        if (Array.isArray(arr) && arr.length > 0) {
          out.push({
            id: s.id,
            src: s.src || 'explicit',
            label: isEn ? s.en : (isTw ? this.toTraditional(s.label) : s.label),
            count: arr.length
          });
        }
      }
      return out;
    }

    getBasesForCategory(catId) {
      const arr = this.baseBank?.[catId];
      if (!Array.isArray(arr)) return [];
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      return arr.map((b) => ({
        en: b.en,
        label: isEn ? b.en : (isTw ? (this.namesTw[b.en] || this.toTraditional(b.n || b.en)) : (b.n || b.en))
      }));
    }

    searchAffixes({ category = '', section = '', query = '', limit = 60 } = {}) {
      const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';

      // Build ordered candidate list: if category+section chosen, use exact section pool!
      let candidates = null;
      if (category && section && this.poolsData.pool?.[category]?.[section]) {
        const bareList = this.poolsData.pool[category][section];
        const sectMeta = (this.poolsData.sect || []).find((s) => s.id === section);
        const prefSrc = sectMeta?.src || 'explicit';
        candidates = [];
        const seen = new Set();
        for (let i = 0; i < bareList.length; i++) {
          const bare = bareList[i];
          const obj = this.statObjById.get(`${prefSrc}.${bare}`)
            || this.statObjById.get(`explicit.${bare}`)
            || this.statObjByBare.get(bare);
          if (obj && !seen.has(obj.id)) {
            seen.add(obj.id);
            candidates.push(obj);
          }
        }
      } else if (category && this.classesData[category]?.all) {
        const bareList = this.classesData[category].all;
        candidates = [];
        const seen = new Set();
        for (let i = 0; i < bareList.length; i++) {
          const bare = bareList[i];
          const obj = this.statObjById.get(`explicit.${bare}`) || this.statObjByBare.get(bare);
          if (obj && !seen.has(obj.id)) {
            seen.add(obj.id);
            candidates.push(obj);
          }
        }
      } else {
        candidates = this.allStatsIndex;
      }

      const results = [];
      for (let i = 0; i < candidates.length; i++) {
        const item = candidates[i];
        if (tokens.length > 0) {
          let matched = true;
          for (let t = 0; t < tokens.length; t++) {
            if (!item.searchKey.includes(tokens[t])) { matched = false; break; }
          }
          if (!matched) continue;
        }
        const tierInfo = this.tiersData[item.id]?.t || null;
        results.push({
          id: item.id,
          label: isEn ? item.en : (isTw ? (this.statTwById.get(item.id) || this.toTraditional(item.cn)) : item.cn),
          en: item.en,
          tierMax: tierInfo && tierInfo[0] ? `${tierInfo[0][2]}–${tierInfo[0][3]}` : null,
          tiersCount: tierInfo ? tierInfo.length : 0
        });
        if (results.length >= limit) break;
      }
      return results;
    }

    async saveHotPatch(filename, jsonObj) { return idbSet(`patch:${filename}`, jsonObj); }
    async clearHotPatches() { return idbClear(); }

    // ---------- Unique Items Library (Offline Curated + Live /api/trade2/data/items) ----------
    _mapTradeCatToUniqueCat(catId) {
      const c = String(catId || '').toLowerCase();
      if (c.includes('armour') || c.includes('armor')) return 'armour';
      if (c.includes('weapon')) return 'weapon';
      if (c.includes('accessory') || c.includes('ring') || c.includes('amulet') || c.includes('belt')) return 'accessory';
      if (c.includes('jewel')) return 'jewel';
      if (c.includes('flask') || c.includes('charm')) return 'flask';
      return 'endgame';
    }

    _initUniquesIndex() {
      this.uniquesList = [];
      this.uniquesByEn.clear();
      const raw = this.uniquesRaw || [];
      for (let i = 0; i < raw.length; i++) {
        const it = raw[i];
        if (!it || !it.en) continue;
        const key = it.en.toLowerCase();
        const rec = {
          en: it.en,
          cn: it.cn || this.namesCnNorm.get(key) || it.en,
          tw: it.tw || this.namesTwNorm.get(key) || this.toTraditional(it.cn || it.en),
          base: it.base || '',
          cat: it.cat || 'endgame',
          slot: it.slot || '',
          note: it.note || '',
          slug: it.slug || it.en.replace(/\s+/g, '_').replace(/'/g, ''),
          curated: true
        };
        rec.searchKey = `${rec.cn}|${rec.tw}|${rec.en}|${rec.base}|${rec.slot}|${rec.note}`.toLowerCase();
        this.uniquesByEn.set(key, rec);
        this.uniquesList.push(rec);
      }
    }

    mergeLiveTradeItems(liveUniques = []) {
      if (!Array.isArray(liveUniques) || liveUniques.length === 0) return 0;
      let added = 0;
      for (let i = 0; i < liveUniques.length; i++) {
        const u = liveUniques[i];
        if (!u || !u.en) continue;
        const key = u.en.toLowerCase();
        const existing = this.uniquesByEn.get(key);
        if (existing) {
          if (!existing.base && u.base) existing.base = u.base;
          continue;
        }
        const cn = this.namesCnNorm.get(key) || u.en;
        const tw = this.namesTwNorm.get(key) || (cn !== u.en ? this.toTraditional(cn) : u.en);
        const baseCn = u.base ? (this.namesCnNorm.get(u.base.toLowerCase()) || u.base) : '';
        const rec = {
          en: u.en,
          cn,
          tw,
          base: u.base || '',
          cat: this._mapTradeCatToUniqueCat(u.catId),
          slot: baseCn,
          note: '',
          slug: u.en.replace(/\s+/g, '_').replace(/'/g, ''),
          curated: false
        };
        rec.searchKey = `${rec.cn}|${rec.tw}|${rec.en}|${rec.base}|${baseCn}`.toLowerCase();
        this.uniquesByEn.set(key, rec);
        this.uniquesList.push(rec);
        added++;
      }
      this.liveUniqueSynced = true;
      return added;
    }

    getUniqueCategoryCounts() {
      const counts = { all: this.uniquesList.length, armour: 0, weapon: 0, accessory: 0, jewel: 0, flask: 0, endgame: 0 };
      for (let i = 0; i < this.uniquesList.length; i++) {
        const c = this.uniquesList[i].cat || 'endgame';
        counts[c] = (counts[c] || 0) + 1;
      }
      return counts;
    }

    searchUniques(query = '', cat = 'all', limit = 60) {
      const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const out = [];
      for (let i = 0; i < this.uniquesList.length; i++) {
        const u = this.uniquesList[i];
        if (cat && cat !== 'all' && u.cat !== cat) continue;
        if (tokens.length > 0) {
          let ok = true;
          for (let t = 0; t < tokens.length; t++) {
            if (!u.searchKey.includes(tokens[t])) { ok = false; break; }
          }
          if (!ok) continue;
        }
        const baseLoc = u.base ? (this.translateName(u.base) || u.base) : '';
        const langPath = isEn ? 'us' : (isTw ? 'tw' : 'cn');
        out.push({
          ...u,
          displayName: isEn ? u.en : (isTw ? (u.tw || this.toTraditional(u.cn)) : u.cn),
          displayBase: isEn ? u.base : (baseLoc && baseLoc !== u.base ? `${baseLoc} · ${u.base}` : u.base),
          displayNote: isTw && u.note ? this.toTraditional(u.note) : u.note,
          poe2dbUrl: `https://poe2db.tw/${langPath}/${encodeURIComponent(u.slug)}`
        });
        if (out.length >= limit) break;
      }
      return out;
    }

  }

  window.NexusI18nEngine = new I18nEngine();
})();
