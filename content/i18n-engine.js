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

  // POE2 Official Trade2 Category Aliases (synced with /api/trade2/data/filters)
  const CATEGORY_ALIASES = {
    'armour': ['armour.helmet', 'armour.chest', 'armour.gloves', 'armour.boots', 'armour.shield', 'armour.buckler', 'armour.focus', 'armour.quiver'],
    'weapon': ['weapon.bow', 'weapon.crossbow', 'weapon.wand', 'weapon.sceptre', 'weapon.spear', 'weapon.claw', 'weapon.dagger', 'weapon.onesword', 'weapon.oneaxe', 'weapon.onemace', 'weapon.flail', 'weapon.warstaff', 'weapon.staff', 'weapon.twosword', 'weapon.twoaxe', 'weapon.twomace', 'weapon.talisman'],
    'weapon.one': ['weapon.spear', 'weapon.claw', 'weapon.dagger', 'weapon.onesword', 'weapon.oneaxe', 'weapon.onemace', 'weapon.flail', 'weapon.wand', 'weapon.sceptre'],
    'weapon.two': ['weapon.bow', 'weapon.crossbow', 'weapon.warstaff', 'weapon.staff', 'weapon.twosword', 'weapon.twoaxe', 'weapon.twomace', 'weapon.talisman'],
    'weapon.onemelee': ['weapon.spear', 'weapon.claw', 'weapon.dagger', 'weapon.onesword', 'weapon.oneaxe', 'weapon.onemace', 'weapon.flail'],
    'weapon.twomelee': ['weapon.warstaff', 'weapon.twosword', 'weapon.twoaxe', 'weapon.twomace'],
    'weapon.ranged': ['weapon.bow', 'weapon.crossbow'],
    'weapon.caster': ['weapon.wand', 'weapon.sceptre', 'weapon.staff'],
    'weapon.martial': ['weapon.bow', 'weapon.crossbow', 'weapon.spear', 'weapon.claw', 'weapon.dagger', 'weapon.onesword', 'weapon.oneaxe', 'weapon.onemace', 'weapon.flail', 'weapon.warstaff', 'weapon.twosword', 'weapon.twoaxe', 'weapon.twomace', 'weapon.talisman'],
    'weapon.quarterstaff': ['weapon.warstaff'],
    'accessory': ['accessory.amulet', 'accessory.ring', 'accessory.belt'],
    'accessory.charm': ['flask.charm'],
    'flask': ['flask.life', 'flask.mana', 'flask.charm'],
    'charm': ['flask.charm'],
    'map': ['map.waystone'],
    'waystone': ['map.waystone'],
    'map.waystones': ['map.waystone'],
    'tablet': ['map.tablet'],
    'map.tablets': ['map.tablet'],
    'quiver': ['armour.quiver'],
    'focus': ['armour.focus'],
    'buckler': ['armour.buckler'],
    'shield': ['armour.shield'],
    'jewel.base': ['jewel'],
    'jewel.abyss': ['jewel'],
    'jewel.radius': ['jewel'],
    'jewel.timeless': ['jewel'],
    'jewel.timelost': ['jewel'],
    'jewel.cluster': ['jewel']
  };

  // Multi-locale (CN / TW / EN) category text synonyms for native Trade2 dropdown resolution
  const CATEGORY_TEXT_SYNONYMS = {
    '换界石': 'map.waystone', '換界石': 'map.waystone', '引路石': 'map.waystone',
    'waystone': 'map.waystone', 'waystones': 'map.waystone', '地图': 'map.waystone', '地圖': 'map.waystone', 'map': 'map.waystone',
    '碑牌': 'map.tablet', '石板': 'map.tablet', '先驱石板': 'map.tablet', '先驅石板': 'map.tablet',
    'tablet': 'map.tablet', 'tablets': 'map.tablet', 'precursor tablet': 'map.tablet',
    '珠宝': 'jewel', '珠寶': 'jewel', '基础珠宝': 'jewel', '基礎珠寶': 'jewel',
    '失落珠宝': 'jewel', '失落珠寶': 'jewel', '永恒珠宝': 'jewel', '永恆珠寶': 'jewel',
    'jewel': 'jewel', 'jewels': 'jewel', 'base jewel': 'jewel', 'radius jewel': 'jewel',
    'time-lost jewel': 'jewel', 'timeless jewel': 'jewel', 'abyss jewel': 'jewel',
    '护符': 'flask.charm', '護符': 'flask.charm', '咒符': 'flask.charm', 'charm': 'flask.charm', 'charms': 'flask.charm',
    '生命药剂': 'flask.life', '生命藥劑': 'flask.life', 'life flask': 'flask.life',
    '魔力药剂': 'flask.mana', '魔力藥劑': 'flask.mana', 'mana flask': 'flask.mana',
    '药剂': 'flask', '藥劑': 'flask', 'flask': 'flask',
    '身体护甲': 'armour.chest', '身體護甲': 'armour.chest', '胸甲': 'armour.chest', '衣服': 'armour.chest', 'body armour': 'armour.chest',
    '头盔': 'armour.helmet', '頭盔': 'armour.helmet', 'helmet': 'armour.helmet',
    '手套': 'armour.gloves', 'gloves': 'armour.gloves',
    '鞋子': 'armour.boots', '靴子': 'armour.boots', 'boots': 'armour.boots',
    '盾牌': 'armour.shield', 'shield': 'armour.shield',
    '轻盾': 'armour.buckler', '輕盾': 'armour.buckler', '圆盾': 'armour.buckler', '圓盾': 'armour.buckler', 'buckler': 'armour.buckler',
    '法器': 'armour.focus', '聚能器': 'armour.focus', 'focus': 'armour.focus',
    '箭袋': 'armour.quiver', 'quiver': 'armour.quiver',
    '权杖': 'weapon.sceptre', '權杖': 'weapon.sceptre', '短杖': 'weapon.sceptre', 'sceptre': 'weapon.sceptre',
    '细杖': 'weapon.warstaff', '細杖': 'weapon.warstaff', '战杖': 'weapon.warstaff', '戰杖': 'weapon.warstaff', 'quarterstaff': 'weapon.warstaff', 'warstaff': 'weapon.warstaff',
    '长杖': 'weapon.staff', '長杖': 'weapon.staff', 'staff': 'weapon.staff',
    '法杖': 'weapon.wand', 'wand': 'weapon.wand',
    '魔符': 'weapon.talisman', 'talisman': 'weapon.talisman',
    '项链': 'accessory.amulet', '項鍊': 'accessory.amulet', '护身符': 'accessory.amulet', 'amulet': 'accessory.amulet',
    '戒指': 'accessory.ring', 'ring': 'accessory.ring',
    '腰带': 'accessory.belt', '腰帶': 'accessory.belt', 'belt': 'accessory.belt'
  };

  function statPrefixRank(id) {
    if (!id) return 99;
    if (id.startsWith('explicit.')) return 1;
    if (id.startsWith('desecrated.')) return 2;
    if (id.startsWith('enchant.')) return 3;
    if (id.startsWith('rune.')) return 4;
    if (id.startsWith('implicit.')) return 5;
    if (id.startsWith('crafted.')) return 6;
    if (id.startsWith('fractured.')) return 7;
    if (id.startsWith('skill.')) return 8;
    if (id.startsWith('sanctum.')) return 9;
    if (id.startsWith('pseudo.')) return 10;
    return 11;
  }

  const EQUIPMENT_GROUPS = [
    {
      id: 'armour',
      labelCn: '防具与副手',
      labelTw: '防具與副手',
      labelEn: 'Armour & Offhand',
      items: [
        { id: 'armour', cn: '任意防具', tw: '任意防具', en: 'Any Armour', isParent: true },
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
        { id: 'weapon', cn: '任意武器', tw: '任意武器', en: 'Any Weapon', isParent: true },
        { id: 'weapon.onemelee', cn: '单手近战', tw: '單手近戰', en: 'Any One-Handed Melee Weapon', isParent: true },
        { id: 'weapon.ranged', cn: '远程武器', tw: '遠程武器', en: 'Any Ranged Weapon', isParent: true },
        { id: 'weapon.caster', cn: '施法武器', tw: '施法武器', en: 'Any Caster Weapon', isParent: true, liveOnly: true },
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
        { id: 'weapon.twomelee', cn: '双手近战', tw: '雙手近戰', en: 'Any Two-Handed Melee Weapon', isParent: true },
        { id: 'weapon.warstaff', cn: '细杖', tw: '細杖', en: 'Quarterstaff' },
        { id: 'weapon.staff', cn: '长杖', tw: '長杖', en: 'Staff' },
        { id: 'weapon.twosword', cn: '双手剑', tw: '雙手劍', en: '2H Sword' },
        { id: 'weapon.twoaxe', cn: '双手斧', tw: '雙手斧', en: '2H Axe' },
        { id: 'weapon.twomace', cn: '双手锤', tw: '雙手錘', en: '2H Mace' },
        { id: 'weapon.talisman', cn: '魔符', tw: '魔符', en: 'Talisman' }
      ]
    },
    {
      id: 'acc_endgame',
      labelCn: '饰品 / 珠宝 / 终局',
      labelTw: '飾品 / 珠寶 / 終局',
      labelEn: 'Accessories & Endgame',
      items: [
        { id: 'accessory', cn: '任意饰品', tw: '任意飾品', en: 'Any Accessory', isParent: true },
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

  const ARMOUR_ATTR_ORDER = ['str', 'dex', 'int', 'str_dex', 'str_int', 'dex_int', 'str_dex_int'];
  const ARMOUR_ATTR_LABELS = {
    str: { cn: '纯力', tw: '純力', en: 'Str' },
    dex: { cn: '纯敏', tw: '純敏', en: 'Dex' },
    int: { cn: '纯智', tw: '純智', en: 'Int' },
    str_dex: { cn: '力敏', tw: '力敏', en: 'Str/Dex' },
    str_int: { cn: '力智', tw: '力智', en: 'Str/Int' },
    dex_int: { cn: '敏智', tw: '敏智', en: 'Dex/Int' },
    str_dex_int: { cn: '力敏智', tw: '力敏智', en: 'Str/Dex/Int' }
  };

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
      this.baseCategories = {};
      this.baseAttrs = {};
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
      this.liveCategoryIds = new Set();
      this.liveCategories = [];
      this.skillStats = [];
      this._baseImplicitCache = new Map();
    }

    async init(settings = {}) {
      this.lang = settings.lang || 'zh-CN';
      this.bilingualSearch = settings.bilingualSearch !== false;

      const t0 = performance.now();
      // Auto-clear stale IndexedDB hot-patches whenever the extension bundle version changes
      let clearedStalePatches = false;
      try {
        const extVer = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
          ? chrome.runtime.getManifest().version
          : '';
        if (extVer) {
          const cachedVer = await idbGet('meta:extVersion');
          if (cachedVer !== extVer) {
            const preserveFor = await idbGet('meta:preserveForExtVersion');
            if (preserveFor === extVer) {
              // A combined update prepared fresh data patches for this exact extension version.
              await idbSet('meta:extVersion', extVer);
            } else {
              await idbClear();
              await idbSet('meta:extVersion', extVer);
              clearedStalePatches = true;
              try { await chrome.storage.local.remove(['nexusDataVersion']); } catch (_) {}
            }
          }
        }
      } catch (_) {}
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
      this.baseCategories = baseBank.baseCategories || {};
      this.baseAttrs = baseBank.baseAttrs || {};
      this.tiersData = tiersData.ids || {};
      this.s2tMap = s2t.map || s2t.m || s2t || {};
      this.siteCnRaw = siteCn.m || siteCn || {};
      const bundledDataVersion = manifest.dataVersion || '2026.12.15.2';
      let activePatchVersion = '';
      if (!clearedStalePatches) {
        try { activePatchVersion = String((await idbGet('meta:dataVersion')) || ''); } catch (_) {}
      }
      this.dataVersion = activePatchVersion || bundledDataVersion;
      try {
        if (activePatchVersion) await chrome.storage.local.set({ nexusDataVersion: activePatchVersion });
        else await chrome.storage.local.remove(['nexusDataVersion']);
      } catch (_) {}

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
      this.skillStats = [];
      this._baseImplicitCache.clear();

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
          let sourceAlias = '';
          if (id.startsWith('implicit.')) {
            sourceAlias = '|基底|基底词缀|基底詞綴|固有|implicit';
          } else if (id.startsWith('skill.')) {
            sourceAlias = '|赋予技能|授予技能|获得技能|技能词缀|技能詞綴|基底技能|grants skill|grant skill|skill';
          }
          const obj = {
            id,
            bareId,
            en,
            cn,
            tw: tw || cn,
            searchKey: `${cn}|${tw || cn}|${en}|${id}${sourceAlias}`.toLowerCase()
          };
          this.allStatsIndex.push(obj);
          this.statObjById.set(id, obj);
          if (id.startsWith('skill.')) this.skillStats.push(obj);
          const prevBare = this.statObjByBare.get(bareId);
          if (!prevBare || statPrefixRank(id) < statPrefixRank(prevBare.id)) {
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
    setLiveCategories(list = []) {
      if (!Array.isArray(list) || !list.length) return;
      this.liveCategories = list;
      this.liveCategoryIds = new Set(list.map((c) => c && c.id).filter(Boolean));
    }

    resolveCategoryByText(text) {
      const raw = String(text || '').trim();
      if (!raw || /^(any|任意|任何|不限)$/i.test(raw)) return '';
      const low = raw.toLowerCase();
      const parenM = /\(([^()]+)\)\s*$/.exec(raw);
      const enHint = parenM ? parenM[1].trim().toLowerCase() : low;
      const cnHint = parenM ? raw.slice(0, parenM.index).trim().toLowerCase() : low;
      const stripAny = (s) => s.replace(/^(?:any\s+|任意|任何)/i, '').trim();
      const enClean = stripAny(enHint);
      const cnClean = stripAny(cnHint);

      // 1. Check live official categories from /api/trade2/data/filters
      for (const c of this.liveCategories) {
        const cen = String(c.en || '').toLowerCase();
        const cenClean = stripAny(cen);
        if (c.id.toLowerCase() === low || cen === enHint || cen === low || (enClean && cenClean === enClean)) {
          return c.id;
        }
      }
      // 2. Check explicit multi-locale synonyms (CN / TW / EN)
      if (CATEGORY_TEXT_SYNONYMS[cnHint]) return CATEGORY_TEXT_SYNONYMS[cnHint];
      if (CATEGORY_TEXT_SYNONYMS[cnClean]) return CATEGORY_TEXT_SYNONYMS[cnClean];
      if (CATEGORY_TEXT_SYNONYMS[enHint]) return CATEGORY_TEXT_SYNONYMS[enHint];
      if (CATEGORY_TEXT_SYNONYMS[enClean]) return CATEGORY_TEXT_SYNONYMS[enClean];
      // 3. Check EQUIPMENT_GROUPS (cn/tw/en/id)
      for (const g of EQUIPMENT_GROUPS) {
        for (const it of g.items) {
          const itEn = it.en.toLowerCase();
          if (
            it.id.toLowerCase() === low ||
            itEn === enHint ||
            itEn === low ||
            (enClean && stripAny(itEn) === enClean) ||
            it.cn.toLowerCase() === cnHint ||
            it.cn.toLowerCase() === cnClean ||
            it.tw.toLowerCase() === cnHint ||
            it.tw.toLowerCase() === cnClean
          ) {
            return it.id;
          }
        }
      }
      return '';
    }

    _expandCategoryIds(catId) {
      if (!catId) return [];
      const raw = String(catId).trim().toLowerCase();
      if (CATEGORY_ALIASES[raw]) {
        const list = [...CATEGORY_ALIASES[raw]];
        if (this.classesData[raw]?.all?.length && !list.includes(raw)) list.unshift(raw);
        return list;
      }
      if (this.classesData[raw]?.all?.length) return [raw];
      if (this.poolsData?.pool?.[raw]) return [raw];
      const allKeys = Array.from(new Set([
        ...Object.keys(this.classesData || {}),
        ...Object.keys(this.poolsData?.pool || {})
      ]));
      // Prefix match (e.g. 'weapon' -> weapon.*)
      const pref = `${raw}.`;
      const prefMatched = allKeys.filter((k) => k.startsWith(pref));
      if (prefMatched.length) return prefMatched;
      // Suffix / last-segment match (e.g. 'tablet' or 'endgame.tablet' -> 'map.tablet')
      const leaf = raw.includes('.') ? raw.split('.').pop() : raw;
      const suffMatched = allKeys.filter((k) => k === leaf || k.endsWith(`.${leaf}`));
      if (suffMatched.length) return suffMatched;
      // Parent-root fallback (e.g. 'jewel.radius' / 'jewel.timeless' -> 'jewel')
      if (raw.includes('.')) {
        const root = raw.split('.')[0];
        if (this.classesData[root]?.all?.length || this.poolsData?.pool?.[root]) return [root];
        if (CATEGORY_ALIASES[root]) return [...CATEGORY_ALIASES[root]];
      }
      return [raw];
    }

    _getBarePoolForCategory(catId) {
      const ids = this._expandCategoryIds(catId);
      const seen = new Set();
      const out = [];
      for (const cid of ids) {
        const list = this.classesData[cid]?.all || [];
        for (let i = 0; i < list.length; i++) {
          if (!seen.has(list[i])) { seen.add(list[i]); out.push(list[i]); }
        }
        const poolObj = this.poolsData?.pool?.[cid];
        if (poolObj && typeof poolObj === 'object') {
          for (const arr of Object.values(poolObj)) {
            if (!Array.isArray(arr)) continue;
            for (let i = 0; i < arr.length; i++) {
              if (!seen.has(arr[i])) { seen.add(arr[i]); out.push(arr[i]); }
            }
          }
        }
      }
      return out;
    }

    getCategoryForBase(baseEn) {
      const key = String(baseEn || '').trim().toLowerCase();
      if (!key) return '';
      const mapped = this.baseCategories?.[key];
      if (mapped) return mapped;
      for (const [cid, bases] of Object.entries(this.baseBank || {})) {
        if (!Array.isArray(bases)) continue;
        if (bases.some((base) => String(base?.en || '').toLowerCase() === key)) return cid;
      }
      return '';
    }

    getArmourAttrLabel(attrId) {
      const label = ARMOUR_ATTR_LABELS[String(attrId || '').toLowerCase()];
      if (!label) return String(attrId || '');
      if (this.lang === 'en') return label.en;
      return this.lang === 'zh-TW' ? label.tw : label.cn;
    }

    getArmourAttrs(catId) {
      const maps = this.poolsData?.armourAttrs?.[String(catId || '').trim().toLowerCase()];
      if (!maps) return [];
      return ARMOUR_ATTR_ORDER
        .filter((attr) => Array.isArray(maps[attr]?.normal) && maps[attr].normal.length > 0)
        .map((attr) => ({
          id: attr,
          label: this.getArmourAttrLabel(attr),
          count: maps[attr].normal.length
        }));
    }

    getArmourAttrForBase(baseEn, category = '') {
      const key = String(baseEn || '').trim().toLowerCase();
      if (!key) return '';
      const candidates = [
        String(category || '').trim().toLowerCase(),
        String(this.getCategoryForBase(baseEn) || '').trim().toLowerCase()
      ].filter(Boolean);
      for (const cid of candidates) {
        const attr = this.baseAttrs?.[cid]?.[key] || '';
        if (attr && Array.isArray(this.poolsData?.armourAttrs?.[cid]?.[attr]?.normal)) return attr;
      }
      return '';
    }

    /**
     * Base/implicit modifiers available to a category or one exact base type.
     * Granted skills come from base-bank `skills`, which is built from
     * base_items.skills_granted + skill_gems rather than every skill stat.
     */
    getBaseImplicitStats(catId, baseEn = '') {
      const raw = String(catId || '').trim().toLowerCase();
      if (!raw) return [];
      const wantedBase = String(baseEn || '').trim().toLowerCase();
      const cacheKey = `${raw}|${wantedBase}`;
      if (this._baseImplicitCache.has(cacheKey)) return this._baseImplicitCache.get(cacheKey);
      const ids = new Set();
      let foundBase = false;
      for (const cid of this._expandCategoryIds(raw)) {
        const bases = this.baseBank?.[cid];
        if (Array.isArray(bases)) {
          for (const base of bases) {
            if (wantedBase && String(base?.en || '').trim().toLowerCase() !== wantedBase) continue;
            foundBase = true;
            const imps = Array.isArray(base?.imp) ? base.imp : [];
            for (const imp of imps) {
              if (!imp) continue;
              if (imp.id && this.statObjById.has(imp.id)) ids.add(imp.id);
            }
            const grantedSkills = Array.isArray(base?.skills) ? base.skills : [];
            for (const sid of grantedSkills) {
              if (this.statObjById.has(sid)) ids.add(sid);
            }
          }
        }
      }
      const out = Array.from(ids).map((id) => this.statObjById.get(id)).filter(Boolean);
      this._baseImplicitCache.set(cacheKey, foundBase ? out : []);
      return out;
    }

    getCategoryAffixCount(catId, baseEn = '') {
      if (!catId) return 0;
      return this._getBarePoolForCategory(catId).length + this.getBaseImplicitStats(catId, baseEn).length;
    }

    getCategoryLabel(catId) {
      if (!catId) return this._localizeText('全部装备 (未限定部位)', 'All Equipment');
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const raw = String(catId).trim().toLowerCase();
      for (const g of EQUIPMENT_GROUPS) {
        const hit = g.items.find((x) => x.id === raw);
        if (hit) return isEn ? hit.en : (isTw ? hit.tw : hit.cn);
      }
      const liveHit = this.liveCategories.find((c) => c.id === raw);
      if (liveHit) return isEn ? liveHit.en : (this.translateSiteLabel(liveHit.en) || liveHit.en);
      const expanded = this._expandCategoryIds(raw);
      if (expanded.length === 1 && expanded[0] !== raw) {
        for (const g of EQUIPMENT_GROUPS) {
          const hit = g.items.find((x) => x.id === expanded[0]);
          if (hit) return isEn ? hit.en : (isTw ? hit.tw : hit.cn);
        }
      }
      return catId;
    }

    getEquipmentGroups() {
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const hasLive = this.liveCategoryIds && this.liveCategoryIds.size > 0;
      return EQUIPMENT_GROUPS.map((g) => ({
        id: g.id,
        label: isEn ? g.labelEn : (isTw ? g.labelTw : g.labelCn),
        items: g.items
          .map((it) => {
            let effId = it.id;
            if (hasLive && !this.liveCategoryIds.has(effId)) {
              const leaf = effId.includes('.') ? effId.split('.').pop() : effId;
              const liveArr = Array.from(this.liveCategoryIds);
              const alt = liveArr.find((lid) => lid === leaf || lid.endsWith(`.${leaf}`))
                || liveArr.find((lid) => lid === `${effId}.base`)
                || liveArr.find((lid) => lid.startsWith(`${effId}.`));
              if (alt) effId = alt;
            }
            return { ...it, effId };
          })
          .filter((it) => {
            if (hasLive) return this.liveCategoryIds.has(it.effId);
            return !it.liveOnly;
          })
          .map((it) => {
              const cnt = this.getCategoryAffixCount(it.effId);
              return {
              id: it.effId,
              label: isEn ? it.en : (isTw ? it.tw : it.cn),
              en: it.en,
              isParent: Boolean(it.isParent),
              count: cnt
            };
          })
      })).filter((g) => g.items.length > 0);
    }

    getSectionsForCategory(catId, baseEn = '', armourAttr = '') {
      if (!catId) return [];
      const ids = this._expandCategoryIds(catId);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const sects = this.poolsData.sect || [];
      const attrPool = armourAttr
        ? this.poolsData?.armourAttrs?.[String(catId).trim().toLowerCase()]?.[armourAttr]
        : null;
      const out = [];
      for (let i = 0; i < sects.length; i++) {
        const s = sects[i];
        const seen = new Set();
        for (const cid of ids) {
          const arr = this.poolsData.pool?.[cid]?.[s.id];
          if (Array.isArray(arr)) {
            for (let j = 0; j < arr.length; j++) seen.add(arr[j]);
          }
        }
        let count = seen.size;
        if (s.id === 'normal' && Array.isArray(attrPool?.normal)) {
          const allowed = new Set(attrPool.normal);
          count = 0;
          for (const id of seen) {
            if (allowed.has(id)) count++;
          }
        }
        if (count > 0) {
          out.push({
            id: s.id,
            src: s.src || 'explicit',
            label: isEn ? s.en : (isTw ? this.toTraditional(s.label) : s.label),
            count
          });
        }
      }
      const baseCount = this.getBaseImplicitStats(catId, baseEn).length;
      if (baseCount > 0) {
        out.push({
          id: 'base',
          src: 'implicit',
          label: isEn ? 'Base / Granted Skill' : (isTw ? '基底詞綴 / 賦予技能' : '基底词缀 / 赋予技能'),
          count: baseCount
        });
      }
      return out;
    }

    getBasesForCategory(catId) {
      const ids = this._expandCategoryIds(catId);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const seen = new Set();
      const out = [];
      for (const cid of ids) {
        const arr = this.baseBank?.[cid];
        if (!Array.isArray(arr)) continue;
        for (const b of arr) {
          if (!b?.en || seen.has(b.en)) continue;
          seen.add(b.en);
          out.push({
            en: b.en,
            label: isEn ? b.en : (isTw ? (this.namesTw[b.en] || this.toTraditional(b.n || b.en)) : (b.n || b.en))
          });
        }
      }
      return out;
    }

    _normalizeTierRow(t) {
      const tier = t[0];
      const ilvl = t[1] != null ? t[1] : '';
      const rawMin = t[2];
      const rawMax = t[3];

      // Case 1: Dual-range array (e.g. Adds # to # Damage -> [[72,81], [110,123]])
      if (Array.isArray(rawMin) && Array.isArray(rawMax)) {
        const a0 = Number(rawMin[0]), a1 = Number(rawMin[1]);
        const b0 = Number(rawMax[0]), b1 = Number(rawMax[1]);
        if (!Number.isNaN(a0) && !Number.isNaN(b0)) {
          const avgMin = Math.floor((a0 + b0) / 2);
          const avgMax = (!Number.isNaN(a1) && !Number.isNaN(b1)) ? Math.ceil((a1 + b1) / 2) : avgMin;
          return {
            tier,
            ilvl,
            min: avgMin,
            max: avgMax,
            hasRange: true,
            label: avgMin === avgMax ? `均${avgMin}` : `均${avgMin}–${avgMax}`,
            detail: `(${a0}–${Number.isNaN(a1) ? a0 : a1}) 至 (${b0}–${Number.isNaN(b1) ? b0 : b1}) · 均值 ${avgMin}–${avgMax}`
          };
        }
      }

      // Case 2: Both numeric bounds present
      const hasMin = rawMin !== null && rawMin !== undefined && rawMin !== '' && !Number.isNaN(Number(rawMin));
      const hasMax = rawMax !== null && rawMax !== undefined && rawMax !== '' && !Number.isNaN(Number(rawMax));
      if (hasMin && hasMax) {
        const mn = Number(rawMin);
        const mx = Number(rawMax);
        const lbl = mn === mx ? `${mn}` : `${mn}–${mx}`;
        return { tier, ilvl, min: mn, max: mx, hasRange: true, label: lbl, detail: lbl };
      }
      if (hasMin) {
        const mn = Number(rawMin);
        return { tier, ilvl, min: mn, max: '', hasRange: true, label: `≥${mn}`, detail: `≥${mn}` };
      }
      if (hasMax) {
        const mx = Number(rawMax);
        return { tier, ilvl, min: '', max: mx, hasRange: true, label: `≤${mx}`, detail: `≤${mx}` };
      }

      // Case 3: No numeric bounds (null/null in poe2tiers.json) -> show ilvl cleanly, never "null"
      return {
        tier,
        ilvl,
        min: '',
        max: '',
        hasRange: false,
        label: ilvl !== '' ? `物等${ilvl}` : '',
        detail: ilvl !== '' ? `需求物等 ${ilvl}（无固定数值区间）` : '无固定数值区间'
      };
    }

    searchAffixes({ category = '', section = '', query = '', limit = 60, sideFilter = '', baseEn = '', includeBase = false, armourAttr = '' } = {}) {
      const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const rawCategory = String(category || '').trim().toLowerCase();
      const attrPool = armourAttr && rawCategory
        ? this.poolsData?.armourAttrs?.[rawCategory]?.[armourAttr]
        : null;
      // poe2db attribute pages are matched here for ordinary affixes (normal pool).
      // The other pools (corrupted, essence, desecrated, ...) remain unfiltered.
      const attrNormal = section === 'normal' && Array.isArray(attrPool?.normal)
        ? new Set(attrPool.normal)
        : null;
      const useAttr = Boolean(attrNormal && attrNormal.size > 0);
      const attrTierKey = useAttr ? `${rawCategory}|${armourAttr}` : '';

      const isSanctumCat = String(category || '').toLowerCase().startsWith('sanctum');
      const allowStatObj = (obj) => {
        if (!obj) return false;
        if (!isSanctumCat && (obj.id.startsWith('sanctum.') || obj.id.startsWith('pseudo.'))) return false;
        return true;
      };
      const baseObjects = category && !isSanctumCat ? this.getBaseImplicitStats(category, baseEn) : [];

      let candidates = null;
      if (category && section === 'base') {
        candidates = baseObjects.slice();
      } else if (category && section) {
        const ids = this._expandCategoryIds(category);
        const sectMeta = (this.poolsData.sect || []).find((s) => s.id === section);
        const prefSrc = sectMeta?.src || 'explicit';
        candidates = [];
        const seen = new Set();
        for (const cid of ids) {
          let bareList = this.poolsData.pool?.[cid]?.[section];
          if (!Array.isArray(bareList)) continue;
          if (useAttr) bareList = bareList.filter((bare) => attrNormal.has(bare));
          for (let i = 0; i < bareList.length; i++) {
            const bare = bareList[i];
            const obj = this.statObjById.get(`${prefSrc}.${bare}`)
              || this.statObjById.get(`explicit.${bare}`)
              || this.statObjByBare.get(bare);
            if (allowStatObj(obj) && !seen.has(obj.id)) {
              seen.add(obj.id);
              candidates.push(obj);
            }
          }
        }
        if (includeBase && !isSanctumCat) {
          for (let i = 0; i < baseObjects.length; i++) {
            const obj = baseObjects[i];
            if (allowStatObj(obj) && !seen.has(obj.id)) {
              seen.add(obj.id);
              candidates.push(obj);
            }
          }
        }
      } else if (category) {
        const bareList = this._getBarePoolForCategory(category);
        if (bareList.length > 0 || baseObjects.length > 0) {
          candidates = [];
          const seen = new Set();
          for (let i = 0; i < bareList.length; i++) {
            const bare = bareList[i];
            const obj = this.statObjById.get(`explicit.${bare}`) || this.statObjByBare.get(bare);
            if (allowStatObj(obj) && !seen.has(obj.id)) {
              seen.add(obj.id);
              candidates.push(obj);
            }
          }
          for (let i = 0; i < baseObjects.length; i++) {
            const obj = baseObjects[i];
            if (allowStatObj(obj) && !seen.has(obj.id)) {
              seen.add(obj.id);
              candidates.push(obj);
            }
          }
        } else {
          candidates = this.allStatsIndex;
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
        const tierRec = this.tiersData[item.id] || null;
        const itemSide = tierRec?.sd || '';
        if (sideFilter && sideFilter !== 'all' && itemSide !== sideFilter) continue;
        let rawTiers = null;
        if (tierRec && tierRec.lt && category) {
          if (attrTierKey && Array.isArray(tierRec.lt[attrTierKey])) {
            rawTiers = tierRec.lt[attrTierKey];
          } else if (Array.isArray(tierRec.lt[category])) {
            rawTiers = tierRec.lt[category];
          } else {
            const expanded = this._expandCategoryIds(category);
            for (let ei = 0; ei < expanded.length; ei++) {
              if (Array.isArray(tierRec.lt[expanded[ei]])) {
                rawTiers = tierRec.lt[expanded[ei]];
                break;
              }
            }
          }
          if (!rawTiers && Array.isArray(tierRec.lt['*'])) rawTiers = tierRec.lt['*'];
        }
        if (!Array.isArray(rawTiers)) rawTiers = Array.isArray(tierRec?.t) ? tierRec.t : [];
        const tiers = rawTiers
          .filter((t) => Array.isArray(t) && t[0] != null)
          .map((t) => this._normalizeTierRow(t));
        results.push({
          id: item.id,
          label: isEn ? item.en : (isTw ? (this.statTwById.get(item.id) || this.toTraditional(item.cn)) : item.cn),
          en: item.en,
          source: item.id.startsWith('skill.') ? 'skill' : (item.id.startsWith('implicit.') ? 'implicit' : ''),
          side: itemSide,
          tiers,
          tierMax: tiers[0]?.label || null,
          tiersCount: tiers.length
        });
        if (results.length >= limit) break;
      }
      return results;
    }

    async saveHotPatch(filename, jsonObj) { return idbSet(`patch:${filename}`, jsonObj); }
    async markHotDataVersion(version) {
      if (!version) return false;
      const v = String(version);
      const ok = await idbSet('meta:dataVersion', v);
      if (ok) this.dataVersion = v;
      return ok;
    }
    async preservePatchesForExtension(version) {
      if (!version) return false;
      return idbSet('meta:preserveForExtVersion', String(version));
    }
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
          equipCat: it.equipCat || '',
          mods: Array.isArray(it.mods) ? it.mods : [],
          specialType: it.specialType || '',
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


    getUniqueMods(u) {
      if (!u || !Array.isArray(u.mods) || u.mods.length === 0) return [];
      const out = [];
      for (let i = 0; i < u.mods.length; i++) {
        const sid = u.mods[i];
        const obj = this.statObjById.get(sid);
        const label = this.translateStatById(sid, obj?.en || sid);
        out.push({
          id: sid,
          label,
          en: obj?.en || sid
        });
      }
      return out;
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
        const slotLoc = isEn ? (u.base || u.slot) : (isTw && u.slot ? this.toTraditional(u.slot) : u.slot);
        out.push({
          ...u,
          displayName: isEn ? u.en : (isTw ? (u.tw || this.toTraditional(u.cn)) : u.cn),
          displayBase: isEn ? u.base : (baseLoc && baseLoc !== u.base ? `${baseLoc} · ${u.base}` : u.base),
          displaySlot: slotLoc,
          displayNote: isTw && u.note ? this.toTraditional(u.note) : u.note,
          poe2dbUrl: `https://poe2db.tw/${langPath}/${encodeURIComponent(u.slug)}`
        });
        if (out.length >= limit) break;
      }
      return out;
    }

    // ---------- Special Unique Jewels Filter Helpers ----------
    _localizeText(cn, en) {
      if (this.lang === 'en') return en || cn;
      if (this.lang === 'zh-TW') return this.toTraditional(cn || en);
      return cn || en;
    }

    getStatsByPrefix(prefix, query = '', limit = 60, shortKind = '') {
      const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const out = [];
      for (let i = 0; i < this.allStatsIndex.length; i++) {
        const it = this.allStatsIndex[i];
        if (!it.id.startsWith(prefix)) continue;
        if (tokens.length > 0) {
          let ok = true;
          for (let t = 0; t < tokens.length; t++) {
            if (!it.searchKey.includes(tokens[t])) { ok = false; break; }
          }
          if (!ok) continue;
        }
        const fullLabel = isEn ? it.en : (isTw ? (this.statTwById.get(it.id) || this.toTraditional(it.cn)) : it.cn);
        let shortLabel = fullLabel;
        if (shortKind === 'keystone') {
          // e.g. "Passives in Radius of Giant's Blood can be Allocated..." / "巨人之血 范围内的天赋无需..."
          const mEn = /Radius of (.+?) can be Allocated/i.exec(it.en);
          const mCn = /^(.+?)\s*范围内的天赋/.exec(fullLabel) || /位于\s*(.+?)\s*范围/.exec(fullLabel);
          shortLabel = isEn ? (mEn ? mEn[1] : fullLabel) : (mCn ? mCn[1] : fullLabel);
        } else if (shortKind === 'skill') {
          const mEn = /Level of all (.+?) Skills/i.exec(it.en);
          const mCn = /所有\s*(.+?)\s*技能等级/.exec(fullLabel) || /使所有\s*(.+?)\s*技能/.exec(fullLabel);
          shortLabel = isEn ? (mEn ? mEn[1] : fullLabel) : (mCn ? mCn[1] : fullLabel);
        } else if (shortKind === 'notable') {
          const mEn = /^Allocates (.+)$/i.exec(it.en);
          const mCn = /^配置\s*(.+)$/.exec(fullLabel);
          shortLabel = isEn ? (mEn ? mEn[1] : fullLabel) : (mCn ? mCn[1] : fullLabel);
        }
        out.push({ id: it.id, label: fullLabel, shortLabel, en: it.en });
        if (out.length >= limit) break;
      }
      return out;
    }

    getRadiusPassiveStats(kind = 'all', query = '', limit = 60) {
      const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const out = [];
      for (let i = 0; i < this.allStatsIndex.length; i++) {
        const it = this.allStatsIndex[i];
        const isSmall = it.en.startsWith('Small Passive Skills in Radius also grant ');
        const isNotable = it.en.startsWith('Notable Passive Skills in Radius also grant ');
        if (!isSmall && !isNotable) continue;
        if (kind === 'small' && !isSmall) continue;
        if (kind === 'notable' && !isNotable) continue;
        if (tokens.length > 0) {
          let ok = true;
          for (let t = 0; t < tokens.length; t++) {
            if (!it.searchKey.includes(tokens[t])) { ok = false; break; }
          }
          if (!ok) continue;
        }
        const fullLabel = isEn ? it.en : (isTw ? (this.statTwById.get(it.id) || this.toTraditional(it.cn)) : it.cn);
        const tag = isSmall ? this._localizeText('小点', 'Small') : this._localizeText('大点', 'Notable');
        const shortLabel = fullLabel
          .replace(/^范围内的(?:小型|核心)天赋同时提供\s*/, '')
          .replace(/^範圍內的(?:小型|核心)天賦同時提供\s*/, '')
          .replace(/^(?:Small|Notable) Passive Skills in Radius also grant\s*/i, '');
        out.push({ id: it.id, kind: isSmall ? 'small' : 'notable', tag, label: fullLabel, shortLabel, en: it.en });
        if (out.length >= limit) break;
      }
      return out;
    }

    getAbyssConqueredStats(query = '', limit = 40) {
      const ABYSS_IDS = [
        'explicit.stat_1119086588', 'explicit.stat_2552484522', 'explicit.stat_3871530702',
        'explicit.stat_1938221597', 'explicit.stat_3116427713', 'explicit.stat_4240116297',
        'explicit.stat_3038857426', 'explicit.stat_2780670304', 'explicit.stat_8816597',
        'explicit.stat_3343033032', 'explicit.stat_1829333149', 'explicit.stat_2601021356',
        'explicit.stat_4264952559', 'explicit.stat_1818915622', 'explicit.stat_468694293',
        'explicit.stat_1283490138', 'explicit.stat_970480050', 'explicit.stat_2475870935'
      ];
      const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const isTw = this.lang === 'zh-TW';
      const isEn = this.lang === 'en';
      const out = [];
      for (let i = 0; i < ABYSS_IDS.length; i++) {
        const it = this.statObjById.get(ABYSS_IDS[i]);
        if (!it) continue;
        if (tokens.length > 0) {
          let ok = true;
          for (let t = 0; t < tokens.length; t++) {
            if (!it.searchKey.includes(tokens[t])) { ok = false; break; }
          }
          if (!ok) continue;
        }
        const label = isEn ? it.en : (isTw ? (this.statTwById.get(it.id) || this.toTraditional(it.cn)) : it.cn);
        out.push({ id: it.id, label, shortLabel: label, en: it.en });
        if (out.length >= limit) break;
      }
      return out;
    }

    getSpecialJewelConfig(u) {
      if (!u) return null;
      let st = u.specialType || '';
      if (!st) {
        const enLow = String(u.en || '').toLowerCase();
        if (enLow === 'heroic tragedy') st = 'heroic_tragedy';
        else if (enLow === 'undying hate') st = 'undying_hate';
        else if (enLow === 'controlled metamorphosis') st = 'controlled_metamorphosis';
        else if (enLow === 'from nothing') st = 'from_nothing';
        else if (enLow === 'prism of belief') st = 'prism_of_belief';
        else if (enLow === 'megalomaniac') st = 'megalomaniac';
        else if (enLow === 'against the darkness') st = 'against_the_darkness';
        else if (enLow === 'grand spectrum') st = 'grand_spectrum';
        else if (enLow === 'the adorned') st = 'the_adorned';
      }
      if (!st) return null;

      if (st === 'heroic_tragedy') {
        return {
          type: st,
          mode: 'pills_with_range',
          title: this._localizeText('卡古兰世系 / 关键天赋与编号筛选', 'Kalguuran Lineage & Seed Filter'),
          hint: this._localizeText('点击世系切换（默认单选替换；勾选「任一多选」可同时匹配多个世系），可填编号 100–8000。', 'Click lineage (single-select by default, or enable OR multi-select) and optional seed 100–8000.'),
          rangeLabel: this._localizeText('事迹编号 (Seed)', 'Seed Range'),
          minPlaceholder: '100',
          maxPlaceholder: '8000',
          allowOrMode: true,
          options: [
            { id: 'explicit.stat_3418580811|21', label: this._localizeText('沃拉娜 · 黑镰的训练', 'Vorana · Black Scythe Training'), sub: 'Vorana' },
            { id: 'explicit.stat_3418580811|22', label: this._localizeText('梅德维德 · 循证的训诫', 'Medved · Circular Teaching'), sub: 'Medved' },
            { id: 'explicit.stat_3418580811|23', label: this._localizeText('欧罗什 · 骑士信条', 'Olroth · Knightly Tenets'), sub: 'Olroth' }
          ]
        };
      }
      if (st === 'undying_hate') {
        return {
          type: st,
          mode: 'pills_with_range_and_picker',
          title: this._localizeText('深渊神名 / 灵魂编号与征服词条', 'Abyssal Leader, Seed & Conquered Mods'),
          hint: this._localizeText('先选深渊神名（可填灵魂编号范围），下方可追加筛选深渊征服词条。', 'Pick Abyssal leader + optional seed range, then optionally pick conquered passive mods below.'),
          rangeLabel: this._localizeText('灵魂编号 (Seed)', 'Soul Seed'),
          minPlaceholder: '最小',
          maxPlaceholder: '最大',
          allowOrMode: true,
          options: [
            { id: 'explicit.stat_3418580811|24', label: this._localizeText('阿曼娜姆 · 血肉牺牲', 'Amanamu · Sacrifice of Flesh'), sub: 'Amanamu' },
            { id: 'explicit.stat_3418580811|25', label: this._localizeText('库勒马克 · 忠诚牺牲', 'Kulemak · Sacrifice of Loyalty'), sub: 'Kulemak' },
            { id: 'explicit.stat_3418580811|26', label: this._localizeText('古加尔 · 心智牺牲', 'Kurgal · Sacrifice of Mind'), sub: 'Kurgal' },
            { id: 'explicit.stat_3418580811|27', label: this._localizeText('特克罗 · 鲜血牺牲', 'Tecrod · Sacrifice of Blood'), sub: 'Tecrod' },
            { id: 'explicit.stat_3418580811|28', label: this._localizeText('乌拉曼 · 视觉牺牲', 'Ulaman · Sacrifice of Sight'), sub: 'Ulaman' }
          ],
          pickerTitle: this._localizeText('深渊征服词条（可选）', 'Abyssal Conquered Mods (Optional)'),
          pickerSource: 'abyss'
        };
      }
      if (st === 'controlled_metamorphosis') {
        return {
          type: st,
          mode: 'pills_only',
          title: this._localizeText('环形范围大小筛选（8 档）', 'Ring Radius Size (8 Tiers)'),
          hint: this._localizeText('默认单选替换；勾选「任一多选」可同时搜多个环形大小。下方可继续勾选全抗惩罚范围。', 'Single-select by default, or enable OR multi-select for multiple ring sizes.'),
          allowOrMode: true,
          options: [
            { id: 'explicit.stat_3642528642|1', label: this._localizeText('极小环形', 'Very Small') },
            { id: 'explicit.stat_3642528642|2', label: this._localizeText('小型环形', 'Small') },
            { id: 'explicit.stat_3642528642|3', label: this._localizeText('中小环形', 'Medium-Small') },
            { id: 'explicit.stat_3642528642|4', label: this._localizeText('中型环形', 'Medium') },
            { id: 'explicit.stat_3642528642|5', label: this._localizeText('中大环形', 'Medium-Large') },
            { id: 'explicit.stat_3642528642|6', label: this._localizeText('大型环形', 'Large') },
            { id: 'explicit.stat_3642528642|7', label: this._localizeText('极大环形', 'Very Large') },
            { id: 'explicit.stat_3642528642|8', label: this._localizeText('巨大环形', 'Massive') }
          ]
        };
      }
      if (st === 'from_nothing') {
        return {
          type: st,
          mode: 'searchable_picker',
          title: this._localizeText('核心天赋范围筛选（36 种核心天赋）', 'Keystone Radius Picker (36 Keystones)'),
          hint: this._localizeText('搜索中/繁/英文核心天赋名，点「+必中」或「非」排除。', 'Search Keystone in CN/TW/EN, click +AND or NOT.'),
          placeholder: this._localizeText('搜索核心天赋，如：巨人之血 / 瓦尔契约 / 空明之掌 / CI...', 'Search keystone...'),
          pickerSource: 'prefix',
          prefix: 'explicit.stat_2422708892|',
          shortKind: 'keystone',
          hasRange: false
        };
      }
      if (st === 'prism_of_belief') {
        return {
          type: st,
          mode: 'searchable_picker',
          title: this._localizeText('技能等级筛选（244 种技能 · +1~+3）', 'Skill Level Picker (244 Skills · +1~+3)'),
          hint: this._localizeText('搜索技能名并填最低/最高等级（1–3），点击「+必中」写入市集。', 'Search skill name, optional min/max level (1–3), click +AND.'),
          placeholder: this._localizeText('搜索技能名，如：电球 / 闪电箭 / 彗星 / Spark...', 'Search skill...'),
          pickerSource: 'prefix',
          prefix: 'explicit.stat_448592698|',
          shortKind: 'skill',
          hasRange: true,
          minPlaceholder: '1',
          maxPlaceholder: '3'
        };
      }
      if (st === 'megalomaniac') {
        return {
          type: st,
          mode: 'searchable_picker',
          title: this._localizeText('天赋核心大点筛选（884 种大点 · 支持多选）', 'Notable Passives Picker (884 Notables)'),
          hint: this._localizeText('妄想症可同时附带 2–3 个大点，可连续点击多个大点加入「必中」或「任选 (Count)」。', 'Pick multiple notables into AND, Count (OR), or NOT groups.'),
          placeholder: this._localizeText('搜索天赋大点名（中/繁/英）...', 'Search notable...'),
          pickerSource: 'prefix',
          prefix: 'explicit.stat_2954116742|',
          shortKind: 'notable',
          hasRange: false,
          showCountBtn: true
        };
      }
      if (st === 'against_the_darkness') {
        return {
          type: st,
          mode: 'radius_picker',
          title: this._localizeText('范围内小点 / 核心大点附加词条（581 条）', 'Radius Small / Notable Passive Mods'),
          hint: this._localizeText('按小点/大点分类或关键词搜索，填最小/最大值后加入必中或排除。', 'Filter Small/Notable radius mods with optional Min/Max.'),
          placeholder: this._localizeText('搜索附加属性，如：精魂 / 额外火焰 / 智慧 / 护盾 / 力量...', 'Search radius mod...'),
          hasRange: true,
          showCountBtn: true
        };
      }
      if (st === 'grand_spectrum') {
        return {
          type: st,
          mode: 'pills_with_range',
          title: this._localizeText('聚光之石 / 巨光谱基底词条筛选', 'Grand Spectrum Variant Filter'),
          hint: this._localizeText('选择对应的红玉(生命)/蓝玉(精魂)/翡翠(全抗)词条，可填数值范围。', 'Pick Ruby (Life), Sapphire (Spirit), or Emerald (All Ele Res).'),
          rangeLabel: this._localizeText('每颗加成数值', 'Value per Jewel'),
          minPlaceholder: '最小',
          maxPlaceholder: '最大',
          allowOrMode: true,
          options: [
            { id: 'explicit.stat_332217711', label: this._localizeText('红玉 · 生命上限 +%', 'Ruby · % Max Life') },
            { id: 'explicit.stat_1430165758', label: this._localizeText('蓝玉 · 精魂 +%', 'Sapphire · % Spirit') },
            { id: 'explicit.stat_242161915', label: this._localizeText('翡翠 · 全元素抗性 +%', 'Emerald · % All Ele Res') }
          ]
        };
      }
      if (st === 'the_adorned') {
        return {
          type: st,
          mode: 'pills_with_range',
          title: this._localizeText('腐化魔法珠宝增幅百分比（0–100%）', 'Corrupted Magic Jewel Effect (0–100%)'),
          hint: this._localizeText('勾选增幅词条并输入最低/最高百分比。', 'Enable effect filter and enter Min/Max %.'),
          rangeLabel: this._localizeText('增幅百分比 (%)', 'Effect (%)'),
          minPlaceholder: '70',
          maxPlaceholder: '100',
          allowOrMode: false,
          options: [
            { id: 'explicit.stat_461663422', label: this._localizeText('腐化魔法珠宝效果提高 #%', 'Corrupted Magic Jewel Effect #%') }
          ]
        };
      }
      return null;
    }

  }

  window.NexusI18nEngine = new I18nEngine();
})();
